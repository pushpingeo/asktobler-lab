#!/usr/bin/env node
// Fabrication check for lab notes. A separate Claude call, which didn't write the note,
// reads it next to its evidence and lists factual claims it can't find support for.
// It warns, it never fails anything. Needs ANTHROPIC_API_KEY.
//
//   node scripts/fabrication-review.mjs                  all notes with evidence
//   node scripts/fabrication-review.mjs some-note.md     just these
//   node scripts/fabrication-review.mjs --dry-run        show what would be sent, no API call
import { readFileSync, existsSync, appendFileSync } from "node:fs";
import { join } from "node:path";
import { readNotes, resolveEvidence, fetchText, section } from "./lib/notes.mjs";

// Sonnet, not Haiku: in Tobler's grounding check a Haiku judge flagged 7 figures as
// invented and all 7 were wrong. A judge that cries wolf gets ignored.
const MODEL = process.env.REVIEW_MODEL || "claude-sonnet-5-5";
const PER_SOURCE = 40_000; // characters kept from any one evidence source
const TOTAL = 160_000;     // characters of evidence per note, roughly 40k tokens

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const notes = readNotes(args.filter((a) => !a.startsWith("--"))).filter((n) => (n.data.evidence ?? []).length);

const SYSTEM = `You check notes for a public lab website before they're published. Another model wrote each note from the evidence you're given. Your only job is to catch fabrication: specific factual claims about the work that nothing in the evidence supports, or that the evidence contradicts.

Count as claims: numbers and measurements, results of tests or evaluations, things said to have happened (a run, a bug, a fix, a decision, a date), what a tool or model did or said, quotes, and named datasets, sites, people or organisations involved in the work.

Do not flag:
- general knowledge that doesn't depend on this work (what Tobler's first law says, what a dissolve does, what IFC is);
- opinion, interpretation, framing or advice, as long as it doesn't smuggle in a new fact;
- rounding or paraphrase that keeps the meaning ("about 8 dollars" for $8.17);
- wording, style or anything you'd simply have written differently.

A claim is supported if any evidence source states it or it follows by simple arithmetic from what they state. If evidence for a claim may exist but wasn't provided, still flag it as no_evidence: the author can add the source. Be precise and sparing. Most notes should come back with few or no findings.`;

async function gatherEvidence(note) {
  const parts = [];
  const missing = [];
  let used = 0;
  for (const entry of note.data.evidence) {
    const ev = resolveEvidence(entry);
    if (/\.(png|jpe?g|gif|webp|svg|pdf)$/i.test(ev.path ?? ev.url ?? "")) {
      parts.push(`<evidence source="${entry}">(an image or PDF: not read here; the reference check confirms it exists)</evidence>`);
      continue;
    }
    let text = null;
    try {
      if (ev.kind === "site") {
        const p = [join("public", ev.path), join("dist", ev.path), join("dist", ev.path, "index.html")].find((f) => existsSync(f) && !f.endsWith("/"));
        if (p) text = readFileSync(p, "utf8");
      } else if (ev.url) {
        const r = await fetchText(ev.url);
        if (r.ok) text = r.text;
      }
    } catch { /* treated as missing below */ }
    if (text != null && /<html/i.test(text)) text = text.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    if (text != null && ev.heading) text = section(text, ev.heading);
    if (text == null) { missing.push(entry); continue; }
    const room = Math.max(0, Math.min(PER_SOURCE, TOTAL - used));
    const kept = text.slice(0, room);
    used += kept.length;
    parts.push(`<evidence source="${entry}"${kept.length < text.length ? ' truncated="true"' : ""}>\n${kept}\n</evidence>`);
  }
  return { parts, missing, used };
}

const tool = {
  name: "report_findings",
  description: "Report factual claims in the note that the evidence doesn't support or contradicts. An empty list means nothing was found.",
  input_schema: {
    type: "object",
    properties: {
      findings: {
        type: "array",
        items: {
          type: "object",
          properties: {
            quote: { type: "string", description: "The claim, quoted exactly from the note, as short as possible." },
            problem: { type: "string", enum: ["no_evidence", "contradicted"] },
            explanation: { type: "string", description: "One sentence. For contradicted, what the evidence says instead and which source." },
          },
          required: ["quote", "problem", "explanation"],
        },
      },
    },
    required: ["findings"],
  },
};

async function review(note, evidence) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 4000,
      system: SYSTEM,
      tools: [tool],
      // Sonnet 5.5 refuses a forced tool_choice ("tool" or "any"), so the tool is offered
      // and the prompt asks for it; a reply without the call is reported as a failure.
      tool_choice: { type: "auto" },
      messages: [{
        role: "user",
        content: `${evidence.parts.join("\n\n")}\n\n<note title="${note.data.title}">\n${note.body}\n</note>\n\nCheck the note against the evidence, then call report_findings once with what you found (an empty list if nothing).`,
      }],
    }),
  });
  if (!res.ok) throw new Error(`API ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const body = await res.json();
  const call = body.content.find((b) => b.type === "tool_use");
  if (!call) throw new Error("the reviewer replied without calling report_findings, so there's no result");
  return { findings: call.input?.findings ?? [], usage: body.usage, stop: body.stop_reason };
}

const lines = ["## Fabrication check", ""];
if (!dryRun && !process.env.ANTHROPIC_API_KEY) {
  lines.push("Skipped: no ANTHROPIC_API_KEY. Add it as a repository secret to switch this check on.");
} else {
  for (const note of notes) {
    const evidence = await gatherEvidence(note);
    lines.push(`**${note.slug}**${note.data.draft ? " (draft)" : ""}`);
    if (evidence.missing.length) lines.push(`- couldn't read evidence: ${evidence.missing.map((m) => `\`${m}\``).join(", ")}, so claims resting on it may be flagged`);
    if (dryRun) {
      lines.push(`- would send ${evidence.parts.length} source(s), ${evidence.used.toLocaleString()} characters of evidence, and a ${note.body.length.toLocaleString()}-character note`, "");
      continue;
    }
    try {
      const { findings, usage, stop } = await review(note, evidence);
      if (stop === "max_tokens") lines.push("- the review ran out of room, so this list may be incomplete");
      if (findings.length === 0) lines.push("- nothing without evidence");
      for (const f of findings) lines.push(`- ${f.problem === "contradicted" ? "**contradicted**" : "no evidence"}: “${f.quote}”. ${f.explanation}`);
      lines.push(`- (${usage.input_tokens.toLocaleString()} tokens in, ${usage.output_tokens.toLocaleString()} out)`);
    } catch (e) {
      lines.push(`- review failed: ${e.message}`);
    }
    lines.push("");
  }
  lines.push("These are warnings for Rob to glance at. They don't stop anything being published.");
}
const report = lines.join("\n");
console.log(report);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, report + "\n");
