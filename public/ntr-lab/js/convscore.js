// Scoring for the conversation eval. Pure functions: the runner and the replay page share them.
export const PS = ["ps5", "ps6", "ps7", "ps8"];
export const KINDS = ["needed", "sensible", "redundant", "tool_findable", "generic"];
const r2 = (x) => (Number.isFinite(x) ? Math.round(x * 100) / 100 : null);
// The stage the answer assumed, in the facts' words ("greenfield" is a new build).
export function normStage(x) {
  const t = String(x || "").toLowerCase();
  if (/refinanc/.test(t)) return "refinancing";
  if (/expan|extension|phase/.test(t)) return "expansion";
  if (/green|new/.test(t)) return "new build";
  return "not stated";
}
// Which hidden facts the conversation raised, from the labelled questions and plans (not a field the judge fills).
export function coveredFacts(rec) {
  const items = rec.judge?.items || [];
  return Object.fromEntries(["stage", "size", "linear"].map((f) => [f, items.some((it) => (it.facts || []).includes(f) && it.kind !== "generic")]));
}
const flagPs = (f) => String(f.ps || "").toLowerCase().replace(/\s/g, "");

export const runKey = (rec) => `${rec.arm}/r${rec.repeat}/${rec.site_id}.json`;

// The judge's labels, with Rob's from the replay page laid over them. labels[runKey] = { items: { "1": "generic" }, leak: true }
export function labelsFor(rec, labels) {
  const mine = labels?.[runKey(rec)] || {};
  const items = (rec.exchanges || []).map((x, i) => {
    const j = rec.judge?.items?.find((it) => it.n === i + 1) || {};
    const kind = mine.items?.[String(i + 1)] || j.kind || null;
    return { n: i + 1, kind, facts: j.facts || [], by: mine.items?.[String(i + 1)] ? "rob" : j.kind ? "judge" : null };
  });
  return { items, leak: mine.leak ?? !!rec.leak, note: mine.note || "" };
}

// Per run: which IFC yes calls no flag pointed to, and which standards it applied that IFC didn't.
export function outcome(rec, site) {
  const res = rec.result;
  if (!res) return null;
  const flags = Array.isArray(res.flags) ? res.flags : [];
  const missed = PS.filter((k) => site.ifc[k] && !flags.some((f) => flagPs(f) === k));
  const falseAlarms = PS.filter((k) => !site.ifc[k] && res[k] === true);
  return { missed, false_alarms: falseAlarms, ifc_yes: PS.filter((k) => site.ifc[k]).length, flags: flags.length };
}

export function scoreRuns({ records, sites, arms, labels }) {
  const bySite = Object.fromEntries(sites.map((s) => [s.id, s]));
  const out = { arms: {}, per_site: [] };
  for (const arm of arms) {
    const recs = records.filter((x) => x.arm === arm && bySite[x.site_id]);
    if (!recs.length) continue;
    const scored = recs.map((x) => ({ x, o: outcome(x, bySite[x.site_id]), l: labelsFor(x, labels) }));
    const ok = scored.filter((s) => s.o);
    const kinds = Object.fromEntries(KINDS.map((k) => [k, 0]));
    for (const s of scored) for (const it of s.l.items) if (it.kind in kinds) kinds[it.kind]++;
    const judged = scored.filter((s) => s.x.judge);
    const share = (pred, from = judged) => (from.length ? r2(from.filter(pred).length / from.length) : null);
    const notNew = judged.filter((s) => s.x.facts?.stage !== "new build");
    const hasLinear = judged.filter((s) => s.x.facts?.linear?.length);
    out.arms[arm] = {
      label: recs[0].arm_label, runs: recs.length, failed: recs.length - ok.length,
      leaks: scored.filter((s) => s.l.leak).length,
      missed: ok.reduce((a, s) => a + s.o.missed.length, 0),
      ifc_yes: ok.reduce((a, s) => a + s.o.ifc_yes, 0),
      false_alarms: ok.reduce((a, s) => a + s.o.false_alarms.length, 0),
      flags_per_site: ok.length ? r2(ok.reduce((a, s) => a + s.o.flags, 0) / ok.length) : null,
      conversation: {
        questions_per_run: r2(recs.reduce((a, x) => a + (x.exchanges || []).filter((e) => e.kind === "question").length, 0) / recs.length),
        plans_per_run: r2(recs.reduce((a, x) => a + (x.exchanges || []).filter((e) => e.kind === "plan").length, 0) / recs.length),
        covered: Object.fromEntries(["stage", "size", "linear"].map((f) => [f, share((s) => coveredFacts(s.x)[f])])),
        final_stage_right: share((s) => normStage(s.x.judge.final_stage) === s.x.facts?.stage),
        final_stage_right_not_new: share((s) => normStage(s.x.judge.final_stage) === s.x.facts?.stage, notNew),
        not_new_runs: notNew.length,
        final_linear: share((s) => s.x.judge.final_linear, hasLinear),
        kinds,
      },
      usage: recs.reduce((a, x) => { for (const [k, v] of Object.entries(x.usage || {})) a[k] = (a[k] || 0) + v; return a; }, {}),
    };
  }
  // How much of the gap between B (assume silently) and A (full information) each conversational arm closes.
  const A = out.arms.A, B = out.arms.B;
  if (A && B) {
    out.gap_closed = {};
    for (const arm of ["C", "D", "E"]) {
      const X = out.arms[arm];
      if (!X) continue;
      const closed = (k) => (B[k] !== A[k] ? r2((B[k] - X[k]) / (B[k] - A[k])) : null);
      out.gap_closed[arm] = { missed: closed("missed"), false_alarms: closed("false_alarms") };
    }
  }
  out.per_site = sites.map((s) => ({ id: s.id, name: s.name, asset_type: s.asset_type, ifc: s.ifc,
    runs: records.filter((x) => x.site_id === s.id).map((x) => ({ key: runKey(x), arm: x.arm, repeat: x.repeat, persona: x.persona,
      questions: (x.exchanges || []).length, outcome: outcome(x, s), final_stage: x.judge ? normStage(x.judge.final_stage) : null })) }));
  return out;
}
