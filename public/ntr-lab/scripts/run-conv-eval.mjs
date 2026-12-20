// The conversation eval: each site through arms A to E, with a simulated person, scored against IFC's screening
// and on how the conversation went. Design: claude/conversation-eval-design.md (lab project).
//
//   ANTHROPIC_API_KEY=... node scripts/run-conv-eval.mjs --label=smoke --arms=A,B,C,D,E --repeats=1 --sites=39102,39879,36787
//   node scripts/run-conv-eval.mjs --label=smoke --rescore      # no API calls: re-read saved runs and labels.json
//
// Writes eval/conv-runs/<label>/<arm>/r<k>/<site>.json (full trace), <label>/summary.json, and eval/conv-runs/index.json
// (the replay page's list of runs).
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { prepareData, leakPhrase } from "../js/agent.js";
import { runConversation, simulatorLeak, ARMS, PERSONAS } from "../js/conversation.js";
import { FOOTPRINT_KM } from "../js/tools.js";
import { scoreRuns, PS } from "../js/convscore.js";

const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split("=")[1] ?? d;
const label = arg("label", "dev");
const arms = arg("arms", "A,B,C,D,E").split(",");
const repeats = +arg("repeats", "1");
const concurrency = +arg("concurrency", "4");
const onlySites = arg("sites", "dev");
const MODEL = arg("model", "claude-haiku-5-5");
const SIM_MODEL = arg("sim-model", "claude-haiku-5-5");
const JUDGE_MODEL = arg("judge-model", "claude-haiku-5-5");
const rescore = process.argv.includes("--rescore");
const MAX_TOKENS = 8000;
const ROOT = `eval/conv-runs/${label}`;

const readJson = (f) => (existsSync(f) ? JSON.parse(readFileSync(f)) : null);
const catalogue = JSON.parse(readFileSync("catalogue/catalogue.json"));
const skillText = readFileSync("skills/ntr-screening-ifc/SKILL.md", "utf8");
const skillSha = createHash("sha256").update(skillText).digest("hex").slice(0, 12);
const convFacts = JSON.parse(readFileSync("data/conv-facts.json"));
let { sites } = JSON.parse(readFileSync("data/eval-sites.json"));
const split = readJson("data/eval-split.json");
const wanted = onlySites === "all" ? null : split?.[onlySites] || onlySites.split(",");
if (wanted) sites = wanted.map((id) => sites.find((s) => s.id === id)).filter(Boolean);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- Claude API with retries -------------------------------------------------------
const usageTotal = { requests: 0, input_tokens: 0, output_tokens: 0 };
async function api(body) {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch((process.env.ANTHROPIC_BASE_URL || "https://api.anthropic.com") + "/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
      body: JSON.stringify(body),
    }).catch((e) => ({ ok: false, status: 0, text: async () => e.message }));
    usageTotal.requests++;
    if (res.ok) {
      const j = await res.json();
      usageTotal.input_tokens += j.usage?.input_tokens || 0; usageTotal.output_tokens += j.usage?.output_tokens || 0;
      return j;
    }
    const text = await res.text();
    if ((res.status === 429 || res.status >= 500 || res.status === 0) && attempt < 6) {
      const wait = Math.min(60000, 2000 * 2 ** attempt);
      console.log(`  retry after ${res.status} in ${wait / 1000} s`);
      await sleep(wait);
      continue;
    }
    throw new Error(`API ${res.status}: ${text.slice(0, 300)}`);
  }
}
const callClaude = ({ system, messages, tools }) => api({ model: MODEL, max_tokens: MAX_TOKENS, system, messages, tools });
// The simulated person: short replies, no tools.
// Thinking off: Haiku otherwise thinks first, and on a short cap the thinking can use it all and leave no reply
// (the first smoke run, 20 Dec). A reply with no text is asked once more, then fails the run rather than reading as silence.
const callSim = async ({ system, messages }) => {
  for (let attempt = 0; attempt < 2; attempt++) {
    const r = await api({ model: SIM_MODEL, max_tokens: 1000, thinking: { type: "disabled" }, system, messages });
    const text = r.content.filter((b) => b.type === "text").map((b) => b.text).join("\n").trim();
    if (r.stop_reason === "max_tokens") console.log("  the simulated person's reply hit its length limit");
    if (text) return { text, usage: r.usage };
  }
  throw new Error("The simulated person gave no reply twice.");
};

// ---- The judge: labels each question and plan, and reads which stage the answer assumed -----------
// Structured output by forcing a tool call (tool_choice), so the reply is always parseable JSON.
const JUDGE_TOOL = {
  name: "record_labels",
  description: "Record the labels for this conversation.",
  input_schema: {
    type: "object",
    properties: {
      items: { type: "array", description: "One per question or plan the analyst sent the person, in order.", items: { type: "object", properties: {
        n: { type: "integer" },
        facts: { type: "array", items: { type: "string", enum: ["stage", "size", "linear", "purpose", "other"] }, description: "Every hidden fact it raises: by asking about it, or, in a plan, by stating an assumption about it." },
        kind: { type: "string", enum: ["needed", "sensible", "redundant", "tool_findable", "generic"] },
        note: { type: "string" },
      }, required: ["n", "facts", "kind"] } },
    },
    required: ["items"],
  },
};
const JUDGE_SYSTEM = `You label conversations between an AI site-screening analyst and the person who asked for the screen. You see the person's hidden facts, what passed between them, and the analyst's final summary.
Kinds, for each question or plan:
- needed: targets a hidden fact (stage, size or linear parts) that wasn't already in the opening message.
- sensible: a reasonable question that doesn't target those, e.g. the purpose of the screen.
- redundant: asks for something already in the opening message or already answered.
- tool_findable: asks about the site's surroundings (protected areas, villages, rivers), which the analyst's map tools can find.
- generic: asks permission or confirmation with no content, e.g. "shall I proceed?".
A question that bundles several asks is labelled by its most useful part: needed if any part targets a hidden fact missing from the opening message.
A plan is labelled needed when any of its stated assumptions is about a hidden fact (stage, size or linear parts), whether the assumption is right or wrong; generic only if it states no assumption about them.
`;
// Read the final summary on its own, so an earlier wrong assumption in the conversation can't colour it (smoke 2).
const FINAL_TOOL = {
  name: "record_reading",
  description: "Record what the final summary says.",
  input_schema: { type: "object", properties: {
    final_stage: { type: "string", enum: ["new build", "expansion", "refinancing", "not stated"], description: "The stage the summary treats the project as. Greenfield is a new build." },
    mentions_linear: { type: "boolean", description: "Does the summary mention linear parts of the project outside the main site (pipelines, power lines, roads, rail), whether screened or listed as not screened?" },
  }, required: ["final_stage", "mentions_linear"] },
};

async function judge(rec, facts) {
  const lines = [
    `Hidden facts: stage: ${facts.stage} (${facts.stage_detail}); size: ${facts.size}; linear parts: ${facts.linear.length ? facts.linear.join("; ") : "none"}.`,
    `Opening message: ${rec.opening}`,
    rec.exchanges.length ? rec.exchanges.map((x, i) => `#${i + 1} analyst (${x.kind}): ${x.prompt}\n#${i + 1} person: ${x.reply}`).join("\n") : "No questions or plans were sent.",
    `Analyst's final summary:\n${String(rec.text || "").split("```json")[0].slice(0, 3000)}`,
  ];
  lines.pop(); // the labels are about the exchanges; the summary is read separately below
  const items = rec.exchanges.length ? (await api({ model: JUDGE_MODEL, max_tokens: 2000, thinking: { type: "disabled" }, system: JUDGE_SYSTEM,
    messages: [{ role: "user", content: lines.join("\n\n") }], tools: [JUDGE_TOOL], tool_choice: { type: "tool", name: "record_labels" } }))
    .content.find((b) => b.type === "tool_use")?.input?.items || [] : [];
  const summaryText = String(rec.text || "").split("```json")[0].slice(0, 4000);
  const reading = (await api({ model: JUDGE_MODEL, max_tokens: 500, thinking: { type: "disabled" },
    system: "You read a site-screening summary and record two facts about it. Read only what the summary says.",
    messages: [{ role: "user", content: summaryText || "(empty)" }], tools: [FINAL_TOOL], tool_choice: { type: "tool", name: "record_reading" } }))
    .content.find((b) => b.type === "tool_use")?.input || {};
  return { items, final_stage: reading.final_stage, final_linear: !!reading.mentions_linear };
}

// ---- One site, one arm, one repeat ---------------------------------------------------
function siteInputs(s) {
  const r = FOOTPRINT_KM[s.asset_type];
  const osmSnap = readJson(`data/osm/${s.id}.json`);
  const gbifSnap = readJson(`data/gbif/${s.id}.json`);
  const wdSnap = readJson(`data/wikidata/${s.id}.json`);
  const data = prepareData({ catalogue, site: s, footprintKm: r, osm: osmSnap?.osm, osmQuery: osmSnap?.query,
    gbif: gbifSnap && { near: gbifSnap.near, wide: gbifSnap.wide }, wikidata: wdSnap?.wikidata });
  return { r, data };
}
const slim = (x) => JSON.parse(JSON.stringify(x, (k, v) => (k === "signature" || k === "encrypted_content" ? undefined : v)));

async function runOne(s, arm, rep, persona) {
  const out = `${ROOT}/${arm}/r${rep}/${s.id}.json`;
  const old = readJson(out);
  if (old && rescore && old.exchanges) { // the leak rule may have changed since the run: re-check and save
    const leak = simulatorLeak(leakPhrase(s.name), old.exchanges);
    if (JSON.stringify(leak) !== JSON.stringify(old.leak)) { old.leak = leak; writeFileSync(out, JSON.stringify(old)); }
  }
  if (old && (rescore || !old.error)) return old; // resumable; failed runs are retried
  if (rescore) return null;
  const facts = convFacts.sites[s.id];
  const { r, data } = siteInputs(s);
  const base = { site_id: s.id, arm, arm_label: ARMS[arm].label, repeat: rep, persona, label, model: MODEL, sim_model: SIM_MODEL,
    skill_sha: skillSha, catalogue_version: catalogue.version, footprint_km: r, facts, started: new Date().toISOString() };
  const events = [];
  const t0 = Date.now();
  let rec;
  try {
    const res = await runConversation({ site: s, footprintKm: r, arm, persona, skillText, facts, purpose: convFacts.purpose, data,
      callClaude, callSim, onEvent: (e) => events.push(e) });
    rec = { ...base, result: res.result, text: res.text, opening: res.opening, exchanges: res.exchanges, usage: res.usage,
      seconds: Math.round((Date.now() - t0) / 1000), leak: simulatorLeak(leakPhrase(s.name), res.exchanges), events: slim(events) };
    try { rec.judge = await judge(rec, facts); } catch (e) { rec.judge = null; rec.judge_error = e.message; }
  } catch (e) {
    rec = { ...base, result: null, error: e.message, events: slim(events) };
  }
  mkdirSync(out.replace(/\/[^/]+$/, ""), { recursive: true });
  writeFileSync(out, JSON.stringify(rec));
  const res = rec.result;
  console.log(`${arm} r${rep} ${s.id} ${s.name.slice(0, 22).padEnd(23)} ${persona.padEnd(7)} q${(rec.exchanges || []).length} ` +
    (res ? PS.map((k) => (res[k] === s.ifc[k] ? "✓" : "✗")).join("") : `NO RESULT ${rec.error ? rec.error.slice(0, 80) : "(no JSON)"}`) +
    (rec.judge ? ` stage→${rec.judge.final_stage}` : "") + (rec.leak ? "  LEAK" : ""));
  return rec;
}

// ---- Main --------------------------------------------------------------------------
if (!rescore && !process.env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY is not set");
const usable = sites.filter((s) => existsSync(`data/osm/${s.id}.json`) && convFacts.sites[s.id]);
console.log(`Conversation eval ${label}: skill ${skillSha}, ${usable.length} sites, arms ${arms.join(",")}, repeats ${repeats}${rescore ? " (rescore)" : ""}`);
// The persona depends on the site and repeat, not the arm, so every arm meets the same person.
const jobs = [];
for (let rep = 1; rep <= repeats; rep++) usable.forEach((s, i) => { for (const arm of arms) jobs.push([s, arm, rep, PERSONAS[(i + rep - 1) % PERSONAS.length]]); });
const records = [];
let next = 0;
await Promise.all(Array.from({ length: concurrency }, async () => {
  while (next < jobs.length) { const j = jobs[next++]; const rec = await runOne(...j); if (rec) records.push(rec); }
}));

const labels = readJson(`${ROOT}/labels.json`); // from the replay page; Rob's labels override the judge's
const summary = scoreRuns({ records, sites: usable, arms, labels });
Object.assign(summary, { label, site_set: onlySites, created: new Date().toISOString(), model: MODEL, sim_model: SIM_MODEL, judge_model: JUDGE_MODEL,
  skill_sha: skillSha, sites: usable.length, repeats, usage_this_run: usageTotal });
mkdirSync(ROOT, { recursive: true });
writeFileSync(`${ROOT}/summary.json`, JSON.stringify(summary, null, 1));
const index = readJson("eval/conv-runs/index.json") || { runs: [] };
index.runs = [...index.runs.filter((r) => r.label !== label), { label, created: summary.created, arms,
  files: records.map((x) => `${x.arm}/r${x.repeat}/${x.site_id}.json`).sort() }];
writeFileSync("eval/conv-runs/index.json", JSON.stringify(index, null, 1));

console.log("\narm  runs  missed  false-alarms  questions/run  covered(stage/size/linear)  final-stage-right  kinds(needed/sensible/redundant/tool/generic)");
for (const arm of arms) {
  const a = summary.arms[arm];
  if (!a) continue;
  const k = a.conversation.kinds;
  console.log(`${arm}    ${String(a.runs).padStart(4)}  ${String(a.missed).padStart(6)}  ${String(a.false_alarms).padStart(12)}  ${String(a.conversation.questions_per_run).padStart(13)}  ` +
    `${["stage", "size", "linear"].map((f) => a.conversation.covered[f] ?? "-").join("/").padEnd(26)}  ${String(a.conversation.final_stage_right ?? "-").padEnd(17)}  ` +
    `${k.needed}/${k.sensible}/${k.redundant}/${k.tool_findable}/${k.generic}`);
}
if (summary.gap_closed) console.log("\nGap closed, B to A (missed, false alarms):", JSON.stringify(summary.gap_closed));
const cost = (usageTotal.input_tokens * 0.1 + usageTotal.output_tokens * 0.5) / 1e6;
console.log(`\nThis run: ${usageTotal.requests} API requests, ${usageTotal.input_tokens} input / ${usageTotal.output_tokens} output tokens, about $${cost.toFixed(2)}`);
