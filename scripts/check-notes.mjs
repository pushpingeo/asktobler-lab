#!/usr/bin/env node
// Reference check for lab notes. Every link, image and evidence entry must exist.
// It warns, it never fails the build: run `npm run build` first so site paths can be checked.
//
//   node scripts/check-notes.mjs                 all notes
//   node scripts/check-notes.mjs some-note.md    just these
import { appendFileSync } from "node:fs";
import { readNotes, linksIn, resolveEvidence, sitePathExists, fetchText, section } from "./lib/notes.mjs";

const notes = readNotes();
const targets = readNotes(process.argv.slice(2));
const seen = new Map(); // url -> status, so each address is fetched once
const lines = ["## Reference check", ""];
let warnings = 0;

async function urlStatus(url) {
  if (!seen.has(url)) {
    try {
      const r = await fetch(url, { method: "GET", redirect: "follow", signal: AbortSignal.timeout(20000), headers: { "user-agent": "tobler-lab-checks" } });
      seen.set(url, r.status);
    } catch (e) {
      seen.set(url, `unreachable (${e.name})`);
    }
  }
  return seen.get(url);
}

for (const note of targets) {
  const problems = [];
  for (const link of linksIn(note.body)) {
    if (link.startsWith("#") || link.startsWith("mailto:")) continue;
    if (link.startsWith("/")) {
      if (!sitePathExists(link, notes)) problems.push(`link \`${link}\`: not on the site`);
    } else if (/^https?:\/\//.test(link)) {
      const s = await urlStatus(link);
      if (s !== 200) problems.push(`link ${link}: ${s}`);
    }
  }
  const evidence = note.data.evidence ?? [];
  if (!note.data.draft && evidence.length === 0) problems.push("no evidence listed, so the fabrication check can't run on it");
  for (const entry of evidence) {
    const ev = resolveEvidence(entry);
    if (ev.kind === "site") {
      if (!sitePathExists(ev.path, notes)) problems.push(`evidence \`${entry}\`: not on the site`);
      continue;
    }
    if (ev.kind === "unknown") { problems.push(`evidence \`${entry}\`: can't tell what this points to`); continue; }
    if (ev.heading) {
      try {
        const r = await fetchText(ev.url);
        if (!r.ok) problems.push(`evidence \`${entry}\`: ${r.status}`);
        else if (section(r.text, ev.heading) == null) problems.push(`evidence \`${entry}\`: file found, heading not found`);
      } catch (e) { problems.push(`evidence \`${entry}\`: unreachable (${e.name})`); }
    } else {
      const s = await urlStatus(ev.url);
      if (s !== 200) problems.push(`evidence \`${entry}\`: ${s}${s === 404 ? " (or a private repo)" : ""}`);
    }
  }
  warnings += problems.length;
  lines.push(`**${note.slug}**${note.data.draft ? " (draft)" : ""}: ${problems.length ? `${problems.length} to look at` : "all references found"}`);
  for (const p of problems) lines.push(`- ${p}`);
  lines.push("");
}

lines.push(warnings ? `${warnings} warning(s). These don't stop anything being published.` : "Nothing to look at.");
const report = lines.join("\n");
console.log(report);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, report + "\n");
