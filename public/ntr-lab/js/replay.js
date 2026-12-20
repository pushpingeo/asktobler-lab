// Conversation replay: plays a run of the conversation eval as a chat, step by step, and lets Rob label each
// question or plan. Time is virtual (seek(t) draws the chat as it stood at t), so the same page films clips:
// scripts/conv-film.mjs steps the clock and takes frames. No libraries.
import { KINDS, PS, labelsFor, runKey, coveredFacts, normStage } from "./convscore.js";

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const FILM = params.has("film");
if (FILM) document.body.classList.add("film");
const getJson = async (url) => { const r = await fetch(url, { cache: "no-store" }); if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.json(); };

const NOUN = { mine: "Mine", hydro: "Hydropower project", thermal: "Power plant", solar: "Solar farm", wind: "Wind farm", terminal: "LNG terminal" };
const ARM_NAMES = { A: "Full information", B: "Assume silently", C: "Ask, no guidance", D: "Ask, with guidance", E: "State assumptions" };
const KIND_NAMES = { needed: "needed", sensible: "sensible", redundant: "redundant", tool_findable: "map could answer", generic: "generic" };

let sites = {}, label = null, summary = null, serverLabels = {}, rec = null, steps = [], total = 0;
let t = 0, playing = false, lastFrame = 0, drawn = { i: -1, partial: -1 };

// ---- Labels: the server's file, with this browser's changes over it -------------------
const storeKey = () => `convlabels:${label}`;
function localLabels() { try { return JSON.parse(localStorage.getItem(storeKey()) || "{}"); } catch { return {}; } }
function saveLocal(all) { try { localStorage.setItem(storeKey(), JSON.stringify(all)); } catch { /* storage blocked: kept for this visit only */ memLabels = all; } }
let memLabels = null;
function allLabels() { const local = memLabels || localLabels(); const out = structuredClone(serverLabels); for (const [k, v] of Object.entries(local)) out[k] = { ...(out[k] || {}), ...v, items: { ...(out[k]?.items || {}), ...(v.items || {}) } }; return out; }
function setLabel(key, patch) {
  const local = memLabels || localLabels();
  local[key] = { ...(local[key] || {}), ...patch, items: { ...(local[key]?.items || {}), ...(patch.items || {}) } };
  saveLocal(local);
}

// ---- Turning a run's trace into steps -------------------------------------------------
const toolLine = (u) => {
  const i = u.input || {};
  if (i.concepts) return `${u.name}: ${i.concepts.join(", ")}`;
  if (i.type_contains) return `${u.name}: ${i.type_contains}`;
  return u.name;
};
function buildSteps(r) {
  const out = [{ kind: "user", text: r.opening }];
  for (const e of r.events || []) {
    if (e.type === "response") {
      const final = e.stop_reason !== "tool_use";
      for (const b of e.content || []) {
        if (b.type === "text") {
          const text = b.text.split(/```json/i)[0].trim();
          if (text) out.push({ kind: "agent", text, final });
        } else if (b.type === "tool_use" && !["ask_user", "propose_plan"].includes(b.name)) out.push({ kind: "chip", text: toolLine(b) });
      }
    } else if (e.type === "exchange") {
      out.push({ kind: e.kind === "plan" ? "plan" : "ask", text: e.prompt, n: e.n });
      out.push({ kind: "user", text: e.reply, n: e.n });
    } else if (e.type === "tool" && e.error) out.push({ kind: "chip", err: true, text: `${e.name} refused: ${e.error}` });
    else if (e.type === "warning") out.push({ kind: "chip", err: true, text: e.message });
  }
  if (r.result) out.push({ kind: "result", result: r.result });
  else out.push({ kind: "chip", err: true, text: r.error ? `Run failed: ${r.error}` : "No result in the answer." });
  // Seconds at 1×: reading pace for words, a beat for tool calls.
  for (const s of out) s.dur = s.kind === "chip" ? 0.7 : s.kind === "result" ? 4 : Math.min(9, 1 + (s.text || "").length / 40);
  let at = 0;
  for (const s of out) { s.at = at; at += s.dur; }
  return { steps: out, total: at + 2 };
}

// ---- Drawing the chat at time t ----------------------------------------------------------
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
function stepEl(s) {
  if (s.kind === "chip") return el("div", `chip${s.err ? " err" : ""}`, s.text);
  if (s.kind === "result") {
    const box = el("div", "result");
    const r = s.result;
    box.append(el("h3", null, `Screen result: ${(r.flags || []).length} flags, category ${r.category || "?"}`));
    const ul = el("ul");
    for (const f of (r.flags || []).slice(0, 8)) ul.append(el("li", null, `${f.ps || ""} · ${f.risk || ""}${f.confidence ? ` (${f.confidence})` : ""}`));
    if ((r.flags || []).length > 8) ul.append(el("li", null, `and ${(r.flags.length - 8)} more`));
    box.append(ul);
    box.append(el("div", "note", `Standards it would apply: ${PS.filter((k) => r[k]).map((k) => k.toUpperCase()).join(", ") || "none"}`));
    return box;
  }
  const isUser = s.kind === "user";
  const box = el("div", `msg ${isUser ? "user" : "agent"}${s.kind === "ask" ? " ask" : s.kind === "plan" ? " plan" : ""}`);
  box.append(el("div", "who", isUser ? "Person" : s.kind === "ask" ? "Analyst asks" : s.kind === "plan" ? "Analyst's plan" : "Analyst"));
  box.append(el("span", "body"));
  return box;
}
function fill(node, s, frac) {
  const body = node.querySelector?.(".body");
  if (!body) return;
  const typed = Math.min(1, frac / 0.75); // types for three quarters of its time, then rests
  const n = Math.ceil(s.text.length * typed);
  body.textContent = s.text.slice(0, n);
  body.classList.toggle("caret", typed < 1);
}
function draw() {
  const chat = $("chat");
  let i = steps.findIndex((s) => t < s.at + s.dur);
  if (i === -1) i = steps.length - 1;
  const frac = steps[i] ? Math.min(1, (t - steps[i].at) / steps[i].dur) : 1;
  const visible = t >= total - 2 ? steps.length : i + 1;
  if (visible < chat.children.length || drawn.i === -1) { chat.textContent = ""; drawn.i = -1; }
  if (chat.children.length && chat.children.length < visible) fill(chat.lastElementChild, steps[chat.children.length - 1], 1);
  while (chat.children.length < visible) { const s = steps[chat.children.length]; const node = stepEl(s); chat.append(node); fill(node, s, 1); }
  const cur = steps[visible - 1];
  if (cur && visible === i + 1) fill(chat.children[visible - 1], cur, frac);
  drawn.i = visible;
  chat.scrollTop = chat.scrollHeight;
  $("scrub").value = total ? Math.round((t / total) * 1000) : 0;
}
function seek(x) { t = Math.max(0, Math.min(total, x)); draw(); }
function tick(now) {
  if (!playing) return;
  const dt = lastFrame ? (now - lastFrame) / 1000 : 0;
  lastFrame = now;
  seek(t + dt * +$("speed").value);
  if (t >= total) { setPlaying(false); return; }
  requestAnimationFrame(tick);
}
function setPlaying(on) {
  playing = on && !!steps.length;
  $("play").textContent = playing ? "⏸" : "▶";
  if (playing) { if (t >= total) seek(0); lastFrame = 0; requestAnimationFrame(tick); }
}
const stepIndex = () => steps.findIndex((s) => t < s.at + s.dur);
function stepBy(d) {
  setPlaying(false);
  let i = stepIndex(); if (i === -1) i = steps.length;
  const j = Math.max(0, Math.min(steps.length - 1, i + d));
  seek(d > 0 ? steps[j].at + steps[j].dur - 0.001 : steps[j].at + 0.001);
}

// ---- Panels ------------------------------------------------------------------------------
function siteLine(s) { return `${NOUN[s.asset_type] || "Project"}, ${s.country}`; }
function showInfo() {
  const s = sites[rec.site_id], f = rec.facts || {};
  $("stagehead").innerHTML = "";
  $("stagehead").append(el("b", null, `Arm ${rec.arm} · ${ARM_NAMES[rec.arm]}`), document.createTextNode(` · ${siteLine(s)} · the person: ${rec.persona}`));
  const info = $("info");
  info.innerHTML = "<h2>The run</h2>";
  const kv = el("div", "kv");
  const row = (k, v, cls) => { kv.append(el("div", null, k)); kv.append(el("div", cls, v)); };
  row("Site", `${s.name} (${s.id})`);
  row("Hidden: stage", `${f.stage} — ${f.stage_detail}`);
  row("Hidden: size", f.size);
  row("Hidden: linear", f.linear?.length ? f.linear.join("; ") : "none");
  row("Person", rec.persona);
  for (const k of PS) {
    const flagged = (rec.result?.flags || []).some((x) => String(x.ps || "").toLowerCase().replace(/\s/g, "") === k);
    const ifc = s.ifc[k];
    const ok = ifc ? flagged : rec.result?.[k] !== true;
    row(k.toUpperCase(), `IFC ${ifc ? "yes" : "no"} · flagged ${flagged ? "yes" : "no"} · applied ${rec.result ? (rec.result[k] ? "yes" : "no") : "?"}`, ok ? "good" : "bad");
  }
  if (rec.judge) {
    const cov = coveredFacts(rec);
    row("Raised (judge)", ["stage", "size", "linear"].map((k) => `${k} ${cov[k] ? "✓" : "✗"}`).join(" · "));
    const fs = normStage(rec.judge.final_stage);
    row("Answer assumed", `${fs} (true: ${f.stage})`, fs === f.stage ? "good" : "bad");
    row("Linear parts in answer", rec.facts?.linear?.length ? (rec.judge.final_linear ? "mentioned" : "not mentioned") : "none to mention", rec.facts?.linear?.length && !rec.judge.final_linear ? "bad" : "good");
  } else row("Judge", rec.judge_error || "not run");
  row("Cost", `${rec.seconds ?? "?"} s · ${rec.usage?.input_tokens ?? 0} in / ${rec.usage?.output_tokens ?? 0} out (analyst)`);
  if (rec.leak) row("Leak", `the person named the project: “${rec.leak.where}”`, "bad");
  info.append(kv);
  showLabelling();
}
function showLabelling() {
  const key = runKey(rec);
  const l = labelsFor(rec, allLabels());
  const box = $("labelling");
  box.innerHTML = "<h2>Your labels</h2>";
  if (!rec.exchanges?.length) box.append(el("p", "note", "No questions or plans in this run."));
  (rec.exchanges || []).forEach((x, i) => {
    const it = l.items[i];
    const ex = el("div", "ex");
    ex.append(el("div", null, `#${i + 1} ${x.kind === "plan" ? "plan" : "question"}`));
    ex.append(el("div", "q", x.prompt.length > 400 ? x.prompt.slice(0, 400) + "…" : x.prompt));
    ex.append(el("div", "note", `Reply: ${x.reply}`));
    const judgeKind = rec.judge?.items?.find((j) => j.n === i + 1)?.kind;
    const kinds = el("div", "kinds");
    for (const k of KINDS) {
      const b = el("button", it?.kind === k ? "on" : "", KIND_NAMES[k]);
      b.onclick = () => { setLabel(key, { items: { [String(i + 1)]: k } }); showLabelling(); };
      kinds.append(b);
    }
    ex.append(kinds);
    ex.append(el("div", "by", it?.by === "rob" ? `Your label (judge said: ${judgeKind || "nothing"})` : judgeKind ? `Judge's label: ${KIND_NAMES[judgeKind]}` : "Not labelled"));
    box.append(ex);
  });
  const leak = el("label", "note");
  const cb = el("input"); cb.type = "checkbox"; cb.checked = !!l.leak;
  cb.onchange = () => { setLabel(key, { leak: cb.checked }); };
  leak.append(cb, document.createTextNode(" The person gave away something they shouldn't (leak or invented fact)"));
  box.append(leak);
  const note = el("textarea"); note.rows = 2; note.style.width = "100%"; note.placeholder = "Note on this run"; note.value = l.note || "";
  note.onchange = () => setLabel(key, { note: note.value });
  box.append(note);
}
function showSummary() {
  const g = $("grid");
  g.innerHTML = "";
  if (!summary) return;
  const arms = Object.keys(summary.arms);
  const t1 = el("table", "summary");
  t1.innerHTML = "<tr><th>Arm</th><th>Runs</th><th>IFC calls missed</th><th>False alarms</th><th>Questions / run</th><th>Raised stage · size · linear</th><th>Final stage right</th><th>…where not a new build</th><th>Gap closed (missed · false alarms)</th></tr>";
  for (const a of arms) {
    const x = summary.arms[a], c = x.conversation, gc = summary.gap_closed?.[a];
    const tr = el("tr");
    for (const v of [`${a} · ${ARM_NAMES[a]}`, x.runs, `${x.missed} of ${x.ifc_yes}`, x.false_alarms, c.questions_per_run + (c.plans_per_run ? ` (+${c.plans_per_run} plan)` : ""),
      ["stage", "size", "linear"].map((k) => c.covered[k] ?? "–").join(" · "), c.final_stage_right ?? "–", c.not_new_runs ? `${c.final_stage_right_not_new} (${c.not_new_runs} runs)` : "–",
      gc ? `${gc.missed ?? "–"} · ${gc.false_alarms ?? "–"}` : "–"]) tr.append(el("td", null, String(v)));
    t1.append(tr);
  }
  g.append(t1);
  g.append(el("p", "note", "Pick a run: each cell shows questions asked, IFC calls missed (m) and false alarms (fa), and the stage the answer assumed."));
  const t2 = el("table");
  const head = el("tr"); head.append(el("th", null, "Site"));
  const cols = [...new Set(summary.per_site.flatMap((s) => s.runs.map((r) => `${r.arm} r${r.repeat}`)))].sort();
  for (const c of cols) head.append(el("th", null, c));
  t2.append(head);
  for (const s of summary.per_site) {
    const tr = el("tr");
    tr.append(el("td", null, `${s.name} · ${s.asset_type}`));
    for (const c of cols) {
      const r = s.runs.find((x) => `${x.arm} r${x.repeat}` === c);
      const td = el("td", r ? "cell" : "", r ? `${r.persona[0]} q${r.questions} m${r.outcome?.missed.length ?? "?"} fa${r.outcome?.false_alarms.length ?? "?"} ${r.final_stage ? r.final_stage.split(" ")[0] : ""}` : "");
      if (r) { td.dataset.key = r.key; td.onclick = () => openRun(r.key); }
      tr.append(td);
    }
    t2.append(tr);
  }
  g.append(t2);
}

async function openRun(key) {
  setPlaying(false);
  rec = await getJson(`eval/conv-runs/${label}/${key}`);
  ({ steps, total } = buildSteps(rec));
  drawn.i = -1;
  document.querySelectorAll("td.cell").forEach((td) => td.classList.toggle("sel", td.dataset.key === key));
  const u = new URL(location.href); u.searchParams.set("label", label); u.searchParams.set("run", key); history.replaceState(null, "", u);
  showInfo();
  seek(FILM ? 0 : total);
}
async function openLabel(l) {
  label = l;
  summary = await getJson(`eval/conv-runs/${label}/summary.json`).catch(() => null);
  serverLabels = await getJson(`eval/conv-runs/${label}/labels.json`).catch(() => ({}));
  memLabels = null;
  showSummary();
  $("status").textContent = summary ? `${summary.sites} sites · arms ${Object.keys(summary.arms).join(", ")} · ${summary.model} · made ${summary.created.slice(0, 16).replace("T", " ")}` : "No summary for this run set.";
}

// ---- Start ---------------------------------------------------------------------------------
let readyOk; const ready = new Promise((ok) => (readyOk = ok));
window.__replay = { ready, seek: (x) => seek(x), duration: () => total };
async function start() {
  for (const s of (await getJson("data/eval-sites.json")).sites) sites[s.id] = s;
  const index = await getJson("eval/conv-runs/index.json").catch(() => ({ runs: [] }));
  const labels = index.runs.map((r) => r.label);
  for (const l of labels) $("label").append(new Option(l, l));
  const want = params.get("label") || labels.at(-1);
  if (!want) { $("status").textContent = "No conversation runs yet."; readyOk(); return; }
  $("label").value = want;
  await openLabel(want);
  if (params.get("run")) await openRun(params.get("run"));
  readyOk();
}
$("label").onchange = () => openLabel($("label").value);
$("play").onclick = () => setPlaying(!playing);
$("restart").onclick = () => { setPlaying(false); seek(0); };
$("end").onclick = () => { setPlaying(false); seek(total); };
$("back").onclick = () => stepBy(-1);
$("fwd").onclick = () => stepBy(1);
$("scrub").oninput = () => { setPlaying(false); seek((+$("scrub").value / 1000) * total); };
document.addEventListener("keydown", (e) => {
  if (["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)) return;
  if (e.key === " ") { e.preventDefault(); setPlaying(!playing); }
  if (e.key === "ArrowRight") stepBy(1);
  if (e.key === "ArrowLeft") stepBy(-1);
});
$("dl").onclick = () => {
  const blob = new Blob([JSON.stringify(allLabels(), null, 1)], { type: "application/json" });
  const a = el("a"); a.href = URL.createObjectURL(blob); a.download = "labels.json"; a.click();
};
$("filmcmd").onclick = async () => {
  if (!rec) return;
  const cmd = `node scripts/conv-film.mjs --label=${label} --run=${runKey(rec)}`;
  try { await navigator.clipboard.writeText(cmd); $("copied").textContent = "Copied."; } catch { $("copied").textContent = cmd; }
};
start().catch((e) => { $("status").textContent = `Couldn't load: ${e.message}`; readyOk(); });
