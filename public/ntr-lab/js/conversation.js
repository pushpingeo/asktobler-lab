// The conversation eval: does asking beat assuming? (design: claude/conversation-eval-design.md in the lab project)
// The same NTR agent, tools and skill as agent.js, but the person's brief can leave things out, and depending on the
// arm the agent may ask (ask_user), state its assumptions for correction (propose_plan), or neither. A second model
// plays the person from a hidden spec. No DOM here, so the runner and the tests share it.
import { systemPrompt, toolDefs, runTool, compact, parseResult } from "./agent.js";

// Five arms. "given": the brief includes the hidden facts. "ask"/"plan": which conversation tool the agent gets.
export const ARMS = {
  A: { label: "Full information", given: true, ask: false, plan: false },
  B: { label: "Assume silently", given: false, ask: false, plan: false },
  C: { label: "Ask, no guidance", given: false, ask: true, plan: false },
  D: { label: "Ask, with guidance", given: false, ask: true, plan: false },
  E: { label: "State assumptions", given: false, ask: false, plan: true },
};
export const PERSONAS = ["busy", "expert", "unsure"];
export const MAX_QUESTIONS = 3;

const NOUN = { mine: "mine", hydro: "hydropower project", thermal: "power plant", solar: "solar project", wind: "wind farm", terminal: "LNG terminal" };

// What the person types first. Arm A adds what they know about their project; the others leave it out.
export function openingRequest(site, facts, given) {
  let text = `Can you screen this site for us? It's a ${NOUN[site.asset_type] || "project"} at ${site.lat}, ${site.lon} in ${site.country}.`;
  if (given) {
    text += ` What it is: ${facts.stage_detail} (${facts.stage}). Size: ${facts.size}.`;
    text += facts.linear.length ? ` Outside the main site it also has: ${facts.linear.join("; ")}.` : " Nothing linear outside the main site.";
  }
  return text;
}

const GUIDANCE = {
  // Arm C: the tool exists and nothing more is said. This shows what the model does by itself.
  C: `You can ask the person questions with the ask_user tool (at most ${MAX_QUESTIONS}).`,
  // Arm D: a value-of-information rule. Ask only what changes the screen and only the person can know.
  D: `You can ask the person questions with the ask_user tool (at most ${MAX_QUESTIONS}). Ask only when the answer would change your screen and only the person can know it. For a site screen that means:
- whether the project is a new build, an expansion of something already there, or a refinancing of something already built (this decides whether new land is taken);
- how big it is (capacity, area);
- any linear parts outside the main site (pipelines, power lines, roads, rail) and their lengths, which can reach places the footprint doesn't.
Don't ask what the tools can find out (what's near the site), don't ask permission to start, and don't ask about the report's format. Put what you need in one question if you can, before you start screening. If the person doesn't know, assume the usual case and say so in your summary.`,
  // Arm E: state assumptions for correction instead of asking.
  E: `Before you screen, call propose_plan once. In it, state your assumptions about the project, the ones that would change the screen if wrong: whether it's a new build, an expansion or a refinancing; its size; any linear parts outside the main site (pipelines, power lines, roads, rail). Also say in a line what you'll check. The person may correct you; use what they say. Don't ask open questions: state what you assume and let them correct it.`,
};

export function conversationSystem({ arm, skillText, footprintKm }) {
  const base = systemPrompt({ skillOn: true, skillText, deskResearch: false });
  const setting = `\n\n<conversation>\nA person has asked you for this screen; their message follows. The tools measure distances from the edge of a default footprint: a circle of ${footprintKm} km radius around the point given.\n${GUIDANCE[arm] || "You can't ask the person anything. Where something you'd need isn't given, assume the usual case and say what you assumed in your summary."}\n</conversation>`;
  return base + setting;
}

export function conversationTools(arm) {
  const tools = toolDefs({ deskResearch: false });
  if (ARMS[arm].ask) tools.push({
    name: "ask_user",
    description: "Ask the person who asked for this screen a question. Returns their reply.",
    input_schema: { type: "object", properties: { question: { type: "string" } }, required: ["question"] },
  });
  if (ARMS[arm].plan) tools.push({
    name: "propose_plan",
    description: "Show the person your plan before screening: the assumptions you're making about the project and what you'll check. Returns their reply, which may correct an assumption.",
    input_schema: { type: "object", properties: {
      assumptions: { type: "array", items: { type: "string" } },
      checks: { type: "string" },
    }, required: ["assumptions", "checks"] },
  });
  return tools;
}

// ---- The simulated person ---------------------------------------------------------
const PERSONA_TEXT = {
  busy: `You're busy. Reply in under 15 words. From the analyst's third question on, answer and add "Just run it, please." If shown a plan with assumptions, you skim it: you correct an assumption only if it gets wrong whether this is a new build, an expansion or a refinancing, or gets the size wrong by more than double. Anything else you let pass.`,
  expert: `You're an experienced environmental consultant working for the developer. Answer precisely, but only what's asked, in a few sentences. If asked something the map or public data could answer, say so briefly and a little impatiently. If shown a plan, correct every assumption about your project's facts that's wrong, briefly. Don't comment on the analyst's method, radii or data.`,
  unsure: `You're a junior analyst at the developer, new to this project. You know what it is and roughly how big. You're unsure of its stage: if asked, give the true answer as a guess ("I think it's ..., but I'd need to check"). Never mention linear parts (lines, roads, pipelines) unless the analyst asks about them by name or kind; then answer hesitantly. If shown a plan, you correct only the size if it's clearly wrong, and otherwise say it looks fine.`,
};

export function simulatorSystem({ site, facts, purpose, persona, opening }) {
  return `You are role-playing a person who has asked an AI analyst to screen a project site. Stay in role; never mention being an AI or a simulation.

Your opening message to the analyst was:
"${opening}"

What you know about your project (the analyst hasn't been told any of this):
- What it is: ${facts.stage_detail}
- Stage: ${facts.stage}
- Size: ${facts.size}
- Linear parts outside the main site: ${facts.linear.length ? facts.linear.join("; ") : "none"}
- Why you want the screen: ${purpose}
- ${facts.stage === "new build" ? "Nothing of yours is built at the site yet. If the analyst says a map already shows your project there, say the map must be showing the planned project; it isn't built yet." : "The existing plant or mine at the site is yours; you know it's there."}

Rules:
- Answer only what the analyst asks. Never volunteer a fact from the list they didn't ask about.
- You know nothing else about the site: not its surroundings, wildlife, protected areas, communities, heritage or what the screen will find. If asked, say you don't know; that's why you asked for the screen.
- Never name the project, the company, the lender or any place beyond what's in your opening message.
- Don't invent facts beyond the list.
- Don't ask the analyst questions or tell them how to do their job; just answer.
- Write as the person would in a chat: plain sentences, no headings.

How you behave: ${PERSONA_TEXT[persona]}`;
}

// What the analyst said, turned into the simulated person's view of the chat. The person sees each question or plan
// as a message from the analyst, and their own earlier replies as theirs.
export function simulatorMessages(exchanges, next) {
  const msgs = [];
  for (const x of exchanges) { msgs.push({ role: "user", content: x.prompt }); msgs.push({ role: "assistant", content: x.reply }); }
  msgs.push({ role: "user", content: next });
  return msgs;
}

export function planText({ assumptions = [], checks = "" }) {
  return `Here's my plan before I start.\nI'm assuming:\n${assumptions.map((a) => `- ${a}`).join("\n")}\nI'll check: ${checks}\nCorrect anything that's wrong, or tell me to go ahead.`;
}

// ---- One conversation ------------------------------------------------------------
// callClaude: the analyst's model. callSim({system, messages}) -> reply text.
export async function runConversation({ site, footprintKm, arm, persona, skillText, facts, purpose, data, callClaude, callSim, onEvent = () => {}, maxRounds = 14 }) {
  const cfg = ARMS[arm];
  const system = conversationSystem({ arm, skillText, footprintKm });
  const tools = conversationTools(arm);
  const opening = openingRequest(site, facts, cfg.given);
  const simSystem = simulatorSystem({ site, facts, purpose, persona, opening });
  const history = [{ role: "user", content: opening }];
  const exchanges = []; // what passed between analyst and person after the opening
  onEvent({ type: "start", arm, persona, system, user: opening, tools: tools.map((t) => t.name), simulator: simSystem });
  const usage = { input_tokens: 0, output_tokens: 0, sim_input_tokens: 0, sim_output_tokens: 0 };
  let finalText = "", retried = false, asked = 0, planned = 0;

  const talk = async (kind, prompt) => {
    const t0 = Date.now();
    const r = await callSim({ system: simSystem, messages: simulatorMessages(exchanges, prompt) });
    usage.sim_input_tokens += r.usage?.input_tokens || 0; usage.sim_output_tokens += r.usage?.output_tokens || 0;
    const reply = (r.text || "").trim() || "(no reply)";
    exchanges.push({ kind, prompt, reply });
    onEvent({ type: "exchange", kind, prompt, reply, n: exchanges.length, ms: Date.now() - t0 });
    return reply;
  };

  for (let round = 0; round < maxRounds; round++) {
    const t0 = Date.now();
    const resp = await callClaude({ system, messages: compact(history), tools });
    usage.input_tokens += resp.usage?.input_tokens || 0;
    usage.output_tokens += resp.usage?.output_tokens || 0;
    onEvent({ type: "response", round, ms: Date.now() - t0, stop_reason: resp.stop_reason, content: resp.content, usage: resp.usage });
    history.push({ role: "assistant", content: resp.content });
    const text = resp.content.filter((b) => b.type === "text").map((b) => b.text).join("\n");
    if (text) finalText = retried && parseResult(text) ? finalText + "\n" + text : text;

    if (resp.stop_reason === "max_tokens") {
      if (parseResult(text) || retried) { onEvent({ type: "warning", message: "The response hit the length limit." }); break; }
      retried = true;
      onEvent({ type: "warning", message: "The answer hit the length limit, so the agent was asked for just the JSON result." });
      history[history.length - 1] = { role: "assistant", content: [{ type: "text", text: text || "(no text)" }] };
      history.push({ role: "user", content: "You ran out of space. Reply with only the JSON block now, nothing else." });
      continue;
    }
    const uses = resp.content.filter((b) => b.type === "tool_use");
    if (resp.stop_reason !== "tool_use" || !uses.length) break;

    // Every tool_use gets its tool_result in the next message, including the conversation tools.
    const results = [];
    for (const u of uses) {
      const input = u.input || {};
      try {
        let out;
        if (u.name === "ask_user") {
          if (++asked > MAX_QUESTIONS) throw new Error(`You've used your ${MAX_QUESTIONS} questions. Go ahead with what you have and say what you assumed.`);
          out = await talk("question", String(input.question || ""));
        } else if (u.name === "propose_plan") {
          if (++planned > 1) throw new Error("You've already shown your plan. Go ahead.");
          out = await talk("plan", planText(input));
        } else {
          out = runTool(u.name, input, data);
          onEvent({ type: "tool", name: u.name, input, output: out });
        }
        results.push({ type: "tool_result", tool_use_id: u.id, content: typeof out === "string" ? out : JSON.stringify(out) });
      } catch (e) {
        onEvent({ type: "tool", name: u.name, input, error: e.message });
        results.push({ type: "tool_result", tool_use_id: u.id, is_error: true, content: String(e.message).slice(0, 500) });
      }
    }
    history.push({ role: "user", content: results });
  }

  const result = parseResult(finalText);
  onEvent({ type: "done", result, usage });
  return { result, text: finalText, history, usage, exchanges, opening };
}

// ---- Leak check -------------------------------------------------------------------
// Did the simulated person name the project before the analyst did? Same phrase rule as agent.js's web leak check.
// Repeating a name the analyst read off the map isn't a leak (smoke 3: "the Mocuba plant you're describing").
export function simulatorLeak(phrase, exchanges) {
  if (!phrase) return null;
  const norm = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[-_]+/g, " ");
  let analystSaid = false;
  for (const x of exchanges) {
    analystSaid ||= norm(x.prompt).includes(phrase);
    if (!analystSaid && norm(x.reply).includes(phrase)) return { phrase, where: x.reply };
  }
  return null;
}
