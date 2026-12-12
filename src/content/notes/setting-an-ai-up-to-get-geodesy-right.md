---
title: Setting an AI up to get the geodesy right
date: 2026-12-12
summary: >-
  What we'd write down before the first line of code if we were getting an AI to
  build a GIS's coordinate handling again, as a brief you can download and a prompt
  you can copy.
seed: >-
  A quest for geodetic integrity, perhaps LLM's find geodesy as confusing as humans?
kind: essay
draft: false
evidence:
  - "pushpingeo/tobler/CLAUDE.md#Invariants"
  - "pushpingeo/tobler/test/invariants.test.mjs"
  - "pushpingeo/tobler/test/measure.test.mjs"
  - "pushpingeo/tobler/test/nativefeatures.test.mjs"
  - "pushpingeo/tobler/docs/decisions.md#12 Dec 2026 (~18:45): phase B, fetched layers read in their own coordinates (Rob, 17:10–18:36)"
  - "pushpingeo/tobler/docs/decisions.md#12 Dec 2026 (~14:40): Australia's two datums line up (practice rows; Rob: \"yes to AU practice rows now\")"
  - "Geodetic integrity design, Tobler project, 12 Dec 2026 (not public)"
  - "Standing reviewers, Tobler project, 8–12 Dec 2026 (not public)"
  - "pushpingeo/tobler-skills/skills/coordinate-reference/SKILL.md (not public)"
---
The [companion note](/notes/geodetic-integrity-with-an-ai-writing-the-code) tells how Tobler's coordinate handling went from a sphere and servers' shifts to something that can be defended. Most of the fixes were not new geodesy. They were decisions a geomatics person makes without noticing, written down late, after the code had made them differently. This note is what we'd write down first if we did it again.

[Download the brief](/downloads/geodesy-brief-for-ai-builds.md) (Markdown, about 1,100 words). Put it in a repo and point the agent's standing instructions at it.

## A skill isn't enough

Tobler had a good coordinate skill from November: ISO 19111's terms, a table of which transformation to use where, and a firm line that the model never does coordinate maths itself. The model followed it in conversation. The code it wrote still measured on a sphere until 12 December, because a skill tells a model how to talk and decide, and nothing checks the code against it.

What did hold was a rule with a test behind it. A rule says one module owns a question, and a test reads every other file and fails if any of them answers it. Tobler now has five of those for coordinates: who chooses and applies a transformation, who measures, who fetches features, who picks the output grid, and that the model never sees a coordinate list. The ones for measuring and fetching arrived only after something had gone wrong. The brief lists them up front.

## Write the decisions down, especially the one the model won't ask about

The brief has a table of decisions to fill in before any code: the storage CRS, the display CRS, the output CRS, how measures are made, what a line between two vertices is, who transforms data fetched from a server, what accuracy to assume, and what to say when it isn't known.

One row matters more than the rest: what a transformation is chosen for. Claude's designs for Tobler worked point by point and feature by feature, and the architect reviewer agreed. That is how PROJ, the library under most GIS software, works: each coordinate gets the best operation available where it is. Rob's answer was the layer: one operation for the whole dataset, chosen at the site, because a boundary moved by two operations tears where they meet. Nothing in the code or the skill would have raised the question. The model's habits come from libraries, and the product needs the analyst's habit.

## Prove it against someone else's answer

Self-consistent tests passed while Tobler measured on a sphere, because one author wrote the code and the test. What caught errors was always an independent source: pyproj for geodesics and transformations, Ordnance Survey's published test points for OSTN15, Historic England's listed buildings published in both systems, and the same Australian point given in two datums, which showed two EPSG operations whose parameters don't match their names. The brief asks for each of these as committed fixtures, with the script that made them.

## Reviewers with questions, not personalities

Tobler uses three reviewers, each started fresh with no history: an architect, a geodesist and a practising consultant. Their briefs are questions they must answer, with evidence. Every fault one claims is reproduced before anything is changed. The geodesist found that edges drawn straight in British National Grid aren't straight in WGS 84; the consultant found that a good conversion was being allowed to make a council boundary look more accurate than it was drawn. Neither would have come from the model reviewing its own work.

## The prompt

The brief ends with a kickoff prompt. This is it:

```text
Read docs/geodesy.md before writing any code that reads, transforms, measures or shows a coordinate. Use its words. The decisions in section 2 are fixed: if one doesn't fit something you find, stop and ask me rather than choosing. Never do coordinate maths yourself or in a prompt; write code that calls the owners named in section 3, and add a test for each owner before moving any call site to it. Prove each computation against an independent implementation (section 4) before relying on it, and tell me what you proved and what you only assumed. Record how every position was reached (section 5). When you're unsure whether something works point by point or for a whole dataset, ask.
```

## The limits

The brief is written from one product, built for environmental screening in Great Britain, the Netherlands and Australia. Survey and engineering work would need epochs, heights and tighter tolerances, which it leaves out. It hasn't yet been used to start a project from scratch.

This note and the brief aren't affiliated with or endorsed by ISO, IOGP or OGC, and nothing in them is their content.

## For the engineers

- **Standing instructions carry rules; skills carry judgement.** A rule the code must keep goes where the agent reads it on every task, with a test. A skill is for how to decide and explain.
- **Write invariants as allow-lists where you can.** Tobler's measuring test refuses a list of named measuring functions outside the owner; the architect reviewer recommended listing what is allowed instead, because a refused list misses what nobody thought of. Tobler hasn't made that change yet.
- **Ask the model to say what it proved and what it assumed.** Most of Tobler's errors were claims that had never been measured, including a reviewer's "about 0.3%".

## Worth knowing: the unit of decision

Every rule in a system applies to something: a coordinate, a feature, a layer, a project. GIS people know this from edit sessions and topology rules, which work on a whole dataset, while a library function works on whatever it's handed. An AI model writing code will pick the unit its examples use, usually the smallest. Saying which unit each decision is made for is the cheapest line in any brief. To try: for one rule in your own system, write down what it applies to, then check the code does the same.
