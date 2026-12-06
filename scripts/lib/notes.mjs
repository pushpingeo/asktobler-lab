// Shared helpers for the note checks: read notes, resolve evidence, fetch text.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";

export const NOTES_DIR = "src/content/notes";

export function readNotes(only = []) {
  return readdirSync(NOTES_DIR)
    .filter((f) => f.endsWith(".md"))
    .filter((f) => only.length === 0 || only.some((o) => o.endsWith(f) || o === f.replace(/\.md$/, "")))
    .map((f) => {
      const raw = readFileSync(join(NOTES_DIR, f), "utf8");
      const m = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
      const data = m ? parse(m[1]) ?? {} : {};
      return { file: join(NOTES_DIR, f), slug: f.replace(/\.md$/, ""), data, body: m ? m[2] : raw };
    });
}

/** Markdown links and images in a note body, as written. */
export function linksIn(body) {
  const out = new Set();
  for (const m of body.matchAll(/!?\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) out.add(m[1]);
  for (const m of body.matchAll(/<(https?:\/\/[^>\s]+)>/g)) out.add(m[1]);
  return [...out];
}

/**
 * An evidence entry is a URL, a site path ("/ntr-lab/lab-results.html"),
 * or "owner/repo/path/in/repo", optionally followed by "#Heading" to take one section.
 * Returns { kind, url, heading, label }.
 */
export function resolveEvidence(entry) {
  const [target, heading] = splitHeading(entry.trim());
  if (/^https?:\/\//.test(target)) return { kind: "url", url: target, heading, label: entry };
  if (target.startsWith("/")) return { kind: "site", path: target, heading, label: entry };
  const parts = target.split("/");
  if (parts.length >= 2) {
    const [owner, repo, ...rest] = parts;
    const path = rest.join("/");
    return {
      kind: "repo",
      url: path
        ? `https://raw.githubusercontent.com/${owner}/${repo}/HEAD/${path}`
        : `https://raw.githubusercontent.com/${owner}/${repo}/HEAD/README.md`,
      page: `https://github.com/${owner}/${repo}${path ? `/blob/HEAD/${path}` : ""}`,
      heading,
      label: entry,
    };
  }
  return { kind: "unknown", heading, label: entry };
}

function splitHeading(s) {
  // In a URL a "#" is the page's own fragment, so headings only apply to repo files.
  const i = s.indexOf("#");
  if (i < 0 || /^https?:\/\//.test(s)) return [s, null];
  return [s.slice(0, i), s.slice(i + 1).trim() || null];
}

/** Is a site-relative path served? Checks the build output first, then public/. */
export function sitePathExists(path, notes) {
  const clean = decodeURI(path.split("#")[0].split("?")[0]).replace(/\/$/, "");
  if (clean === "") return true;
  const slugs = new Set(notes.map((n) => n.slug));
  const noteMatch = clean.match(/^\/notes\/([^/]+)$/);
  if (noteMatch) return slugs.has(noteMatch[1]);
  const candidates = [
    join("dist", clean), join("dist", clean, "index.html"), join("dist", clean + ".html"),
    join("public", clean),
  ];
  return candidates.some((c) => existsSync(c));
}

export async function fetchText(url, timeoutMs = 20000) {
  const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs), headers: { "user-agent": "tobler-lab-checks" } });
  return { status: res.status, ok: res.ok, text: res.ok ? await res.text() : "" };
}

/** The section under a Markdown heading that starts with `heading`, down to the next heading of the same or higher level. */
export function section(text, heading) {
  if (!heading) return text;
  const lines = text.split("\n");
  const start = lines.findIndex((l) => /^#{1,6}\s/.test(l) && l.replace(/^#+\s*/, "").startsWith(heading));
  if (start < 0) return null;
  const level = lines[start].match(/^#+/)[0].length;
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i++) {
    const m = lines[i].match(/^(#+)\s/);
    if (m && m[1].length <= level) { end = i; break; }
  }
  return lines.slice(start, end).join("\n");
}
