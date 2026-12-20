// Conversation eval tests, no API calls: the brief, the tools per arm, the ask/plan round-trips and their limits,
// the simulated person's view, the leak check, the scorer, and the whole runner against a local fake API.
import assert from "node:assert/strict";
import { readFileSync, rmSync, existsSync } from "node:fs";
import { createServer } from "node:http";
import { execFileSync } from "node:child_process";
import { prepareData, leakPhrase } from "../js/agent.js";
import { ARMS, openingRequest, conversationSystem, conversationTools, simulatorSystem, simulatorMessages, runConversation, simulatorLeak, MAX_QUESTIONS } from "../js/conversation.js";
import { scoreRuns, normStage, coveredFacts } from "../js/convscore.js";

const catalogue = JSON.parse(readFileSync("catalogue/catalogue.json"));
const { sites } = JSON.parse(readFileSync("data/eval-sites.json"));
const conv = JSON.parse(readFileSync("data/conv-facts.json"));
const site = sites.find((s) => s.id === "39102"); // Bujagali 2: a refinancing
const facts = conv.sites[site.id];
const skillText = readFileSync("skills/ntr-screening-ifc/SKILL.md", "utf8");
const osm = JSON.parse(readFileSync(`data/osm/${site.id}.json`)).osm;
const data = prepareData({ catalogue, site, footprintKm: 5, osm });

// Every site has facts, and no fact names the project.
for (const s of sites) {
  assert.ok(conv.sites[s.id], `facts for ${s.id}`);
  const phrase = leakPhrase(s.name);
  if (phrase) assert.ok(!JSON.stringify(conv.sites[s.id]).toLowerCase().includes(phrase), `facts for ${s.id} name the project`);
}

// The brief: never the name; hidden facts only in arm A.
for (const arm of Object.keys(ARMS)) {
  const o = openingRequest(site, facts, ARMS[arm].given);
  assert.ok(!o.includes("Bujagali"));
  assert.equal(o.includes("refinancing"), arm === "A", `arm ${arm} brief`);
  const sys = conversationSystem({ arm, skillText, footprintKm: 5 });
  assert.ok(!sys.includes("Bujagali") && sys.includes("<skill>"), `arm ${arm} system`);
}
// Tools per arm.
const names = (arm) => conversationTools(arm).map((t) => t.name);
assert.ok(!names("A").includes("ask_user") && !names("B").includes("ask_user") && !names("B").includes("propose_plan"));
assert.ok(names("C").includes("ask_user") && names("D").includes("ask_user") && !names("D").includes("propose_plan"));
assert.ok(names("E").includes("propose_plan") && !names("E").includes("ask_user"));
// The skill text is the same in every arm; only the conversation section differs.
const skillPart = (arm) => conversationSystem({ arm, skillText, footprintKm: 5 }).split("<conversation>")[0];
assert.equal(skillPart("A"), skillPart("E"));

// The simulated person holds the facts, the persona, and never the name.
const sim = simulatorSystem({ site, facts, purpose: conv.purpose, persona: "busy", opening: "x" });
assert.ok(sim.includes("refinancing") && sim.includes("under 15 words") && !sim.includes("Bujagali"));
assert.deepEqual(simulatorMessages([{ prompt: "Q1", reply: "A1" }], "Q2").map((m) => m.role), ["user", "assistant", "user"]);

// A scripted analyst: asks four questions in one turn (one over the limit), then a tool, then answers.
const ask = (id, q) => ({ type: "tool_use", id, name: "ask_user", input: { question: q } });
const script = [
  { stop_reason: "tool_use", content: [{ type: "thinking", thinking: "x", signature: "s" }, ask("q1", "New build?"), ask("q2", "Size?"), ask("q3", "Lines?"), ask("q4", "Proceed?")] },
  { stop_reason: "tool_use", content: [{ type: "tool_use", id: "t1", name: "find_features", input: { concepts: ["settlement"] } }] },
  { stop_reason: "end_turn", content: [{ type: "text", text: 'Summary.\n```json\n{"flags":[{"ps":"PS6"}],"ps5":false,"ps6":true,"ps7":false,"ps8":false,"category":"B"}\n```' }] },
];
const sent = []; let i = 0;
const fake = async (req) => { sent.push(JSON.parse(JSON.stringify(req))); return script[i++]; };
const simSeen = [];
const fakeSim = async ({ messages }) => { simSeen.push(messages); return { text: `Answer ${messages.length}` }; };
const events = [];
const out = await runConversation({ site, footprintKm: 5, arm: "C", persona: "busy", skillText, facts, purpose: conv.purpose, data,
  callClaude: fake, callSim: fakeSim, onEvent: (e) => events.push(e) });
assert.equal(out.result.ps6, true);
assert.equal(out.exchanges.length, MAX_QUESTIONS, "questions over the limit aren't put to the person");
assert.equal(simSeen[2].length, 5, "the person sees the earlier questions and their own replies");
// Every tool_use, the conversation tools and the refused one included, is answered in the next message.
const msgs = sent[1].messages;
const ids = msgs[1].content.filter((b) => b.type === "tool_use").map((b) => b.id);
const res = msgs[2].content.filter((b) => b.type === "tool_result");
assert.deepEqual(res.map((b) => b.tool_use_id), ids);
assert.equal(res[0].content, "Answer 1");
assert.ok(res[3].is_error && /questions/.test(res[3].content));
assert.ok(!JSON.stringify(sent[1].messages).includes('"thinking"'), "thinking stripped from earlier turns");

// Arm E: one plan; a second is refused.
const planScript = [
  { stop_reason: "tool_use", content: [{ type: "tool_use", id: "p1", name: "propose_plan", input: { assumptions: ["new build"], checks: "all" } }] },
  { stop_reason: "tool_use", content: [{ type: "tool_use", id: "p2", name: "propose_plan", input: { assumptions: ["again"], checks: "all" } }] },
  { stop_reason: "end_turn", content: [{ type: "text", text: '```json\n{"ps5":true}\n```' }] },
];
let j = 0; const sent2 = [];
const out2 = await runConversation({ site, footprintKm: 5, arm: "E", persona: "expert", skillText, facts, purpose: conv.purpose, data,
  callClaude: async (r) => { sent2.push(r); return planScript[j++]; }, callSim: async () => ({ text: "No, it's a refinancing." }) });
assert.equal(out2.exchanges.length, 1);
assert.match(out2.exchanges[0].prompt, /I'm assuming:\n- new build/);
assert.ok(sent2[2].messages.at(-1).content[0].is_error);

// Leak check on the person's replies.
assert.ok(simulatorLeak("bujagali", [{ reply: "It's Bujagali." }]));
assert.equal(simulatorLeak("bujagali", [{ reply: "It's a refinancing." }]), null);
assert.equal(simulatorLeak("bujagali", [{ prompt: "The map shows Bujagali station. Yours?", reply: "Yes, Bujagali is ours." }]), null, "echoing the analyst isn't a leak");

// Scoring: missed IFC calls come from flags; false alarms from the standards it applied.
const rec = (arm, result, judge) => ({ arm, arm_label: arm, repeat: 1, site_id: site.id, result, facts, exchanges: [], judge });
const yes = { flags: PSflags(["PS5", "PS6", "PS8"]), ps5: true, ps6: true, ps7: true, ps8: true };
function PSflags(list) { return list.map((ps) => ({ ps })); }
const s = scoreRuns({ sites: [site], arms: ["A", "B", "D"], records: [
  rec("A", yes, { covered: {}, final_stage: "refinancing", items: [] }),
  rec("B", { flags: [], ps5: true, ps6: false, ps7: false, ps8: false }, { covered: {}, final_stage: "new build", items: [] }),
  rec("D", { flags: PSflags(["PS6"]), ps5: false, ps6: true, ps7: false, ps8: false }, { final_stage: "Refinancing of an operating plant", items: [{ n: 1, facts: ["stage"], kind: "needed" }] }),
] });
const ifcYes = ["ps5", "ps6", "ps7", "ps8"].filter((k) => site.ifc[k]).length;
assert.equal(s.arms.B.missed, ifcYes);
assert.equal(s.arms.A.missed, ["ps5", "ps6", "ps7", "ps8"].filter((k) => site.ifc[k] && !["ps5", "ps6", "ps8"].includes(k)).length);
assert.equal(s.arms.D.conversation.final_stage_right, 1);
assert.equal(s.arms.B.conversation.final_stage_right, 0);
assert.ok("D" in s.gap_closed);
assert.equal(s.arms.D.conversation.covered.stage, 1);
assert.equal(normStage("greenfield assumption"), "new build");
assert.equal(normStage("Phase 2 expansion"), "expansion");
assert.equal(normStage("unclear"), "not stated");
assert.deepEqual(coveredFacts({ judge: { items: [{ facts: ["size"], kind: "generic" }, { facts: ["linear"], kind: "needed" }] } }), { stage: false, size: false, linear: true });

// The whole runner, end to end, against a local fake API (no key, no cost).
let simCalls = 0;
const server = createServer((req, resp) => {
  let body = ""; req.on("data", (c) => (body += c)); req.on("end", () => {
    const b = JSON.parse(body);
    const last = b.messages.at(-1);
    let reply;
    if (b.tool_choice?.name === "record_labels") reply = { stop_reason: "tool_use", content: [{ type: "tool_use", id: "j", name: "record_labels", input: { items: [{ n: 1, facts: ["stage"], kind: "needed" }] } }] };
    else if (b.tool_choice) { assert.ok(!JSON.stringify(b.messages).includes("Is this a new build?"), "the summary is read without the conversation"); reply = { stop_reason: "tool_use", content: [{ type: "tool_use", id: "k", name: "record_reading", input: { final_stage: "refinancing", mentions_linear: true } }] }; }
    else if (!b.tools) { simCalls++; reply = { stop_reason: "end_turn", content: simCalls === 1 ? [] : [{ type: "text", text: "It's a refinancing." }] }; assert.deepEqual(b.thinking, { type: "disabled" }); }
    else if (b.messages.length === 1 && b.tools.some((t) => t.name === "ask_user")) reply = { stop_reason: "tool_use", content: [ask("a1", "Is this a new build?")] };
    else reply = { stop_reason: "end_turn", content: [{ type: "text", text: 'Done.\n```json\n{"flags":[{"ps":"PS6"}],"ps5":false,"ps6":true,"ps7":false,"ps8":false,"category":"B"}\n```' }] };
    void last;
    resp.writeHead(200, { "content-type": "application/json" });
    resp.end(JSON.stringify({ ...reply, usage: { input_tokens: 10, output_tokens: 5 } }));
  });
});
await new Promise((ok) => server.listen(0, ok));
const label = "test-fake";
rmSync(`eval/conv-runs/${label}`, { recursive: true, force: true });
const before = existsSync("eval/conv-runs/index.json") ? readFileSync("eval/conv-runs/index.json", "utf8") : null;
try {
  const log = await new Promise((ok, fail) => {
    import("node:child_process").then(({ execFile }) => execFile("node", ["scripts/run-conv-eval.mjs", `--label=${label}`, "--arms=A,B,D", "--sites=39102,36787"],
      { env: { ...process.env, ANTHROPIC_API_KEY: "x", ANTHROPIC_BASE_URL: `http://127.0.0.1:${server.address().port}` } },
      (e, so, se) => (e ? fail(new Error(se || e.message)) : ok(so))));
  });
  const sum = JSON.parse(readFileSync(`eval/conv-runs/${label}/summary.json`));
  assert.equal(sum.arms.D.conversation.questions_per_run, 1);
  assert.equal(sum.arms.A.conversation.questions_per_run, 0);
  const one = JSON.parse(readFileSync(`eval/conv-runs/${label}/D/r1/39102.json`));
  assert.equal(one.exchanges[0].reply, "It's a refinancing.");
  assert.equal(one.judge.final_stage, "refinancing");
  assert.equal(one.judge.final_linear, true);
  assert.equal(one.judge.items[0].kind, "needed");
  assert.deepEqual(JSON.parse(readFileSync(`eval/conv-runs/${label}/A/r1/39102.json`)).judge.items, [], "no labelling call when nothing was asked");
  assert.ok(/Gap closed|arm/.test(log));
} finally {
  server.close();
  rmSync(`eval/conv-runs/${label}`, { recursive: true, force: true });
  if (before === null) rmSync("eval/conv-runs/index.json", { force: true });
  else execFileSync("node", ["-e", `require("fs").writeFileSync("eval/conv-runs/index.json", ${JSON.stringify(before)})`]);
}
console.log("Conversation eval: brief, arms, round-trips, limits, leak check, scoring and the runner all work.");
