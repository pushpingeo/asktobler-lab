---
title: Having the skill wasn't enough
date: 2026-11-28
summary: >-
  Tobler's first printed map sheet went out with the wrong grid labels, after a week
  spent building its geodetic skills and tooling. Why the skills missed it, and where
  the rules that must never break should live instead.
kind: field note
draft: false
evidence:
  - "pushpingeo/tobler/docs/decisions.md#3 Dec 2026 (afternoon, later): invariant 11"
  - "pushpingeo/tobler/docs/decisions.md#28 Nov 2026, mid-morning: outputs designed, cartography skill, geodetic integrity"
watch:
  - title: Don't Build Agents, Build Skills Instead
    channel: AI Engineer (talk by Barry Zhang and Mahesh Murag, Anthropic)
    url: https://www.youtube.com/watch?v=CEvIs9y1uog
    start: 288
    why: Two Anthropic engineers explain what a skill is, a folder of instructions, scripts and other files an agent loads when it needs them. Useful background on why the rules that must never break went into scripts rather than instructions.
---
Geodetic integrity was meant to be the one thing Tobler got right.

On 28 November the first A3 map sheet for Tobler was drawn: a heritage map for a battery storage site near Culham, south of Oxford, built from a real screening run. It had a title block, scale bar, north arrow and legend. It looked like the real thing. The grid labels were wrong.

The week before had gone on a pair of geodetic integrity skills and a lot of tooling for working with coordinates, and that day the work had moved on to cartography. Rather than pointing the error out, Rob asked Claude to use its own skills to check the sheet, to see whether it could tell anything was wrong. It found the problem. The skill worked when asked to look. Nothing had asked it to look while the map was being made.

## What was wrong

The sheet was in Universal Transverse Mercator (UTM), with ticks reading "5724.5": kilometres with a decimal, rather than metres. A simple mistake, and not a convention found on real maps.

## Why the skill didn't catch it

All the geodesy tooling faced one way: coordinates coming in. Choosing the right transformation from the EPSG registry (the industry's standard list of coordinate systems and transformations), and recording which one and how accurate it is. The coordinate skill was written the same way. It doesn't hold answers; it tells the model how to query the registry, so the answer comes from EPSG rather than from the model's memory.

Nothing faced the other way. A model decides which skill to read from its name and a short description, and the coordinate skill's description was all about coordinates coming in. Labelling a map didn't match, so the skill was never loaded. The printed map had its own rules in a cartography skill, and an early draft of those said UTM labelled in kilometres. The skill that could have caught it wasn't in the loop, and the rules that were in the loop were wrong.

Fixing the cartography skill was easy. The bigger lesson is that a rule which must never break can't live only in a skill. A skill is advice the model takes when it thinks to. An invariant is a condition the code checks every time. The GIS equivalent is an attribute domain: it doesn't trust the editor to remember, it rejects the value.

## Where the invariants live now

They turn out to need more than one home.

- **At the input.** At runtime, Tobler's model never touches a coordinate. It sees names, distances and areas. Every number with a datum attached is computed by code.
- **At the decision.** Each run picks one coordinate system, once, in code: the country's own grid where one is defined, UTM elsewhere. It goes into the run record with the transformation used, its accuracy and, since this incident, its units, read from the EPSG record rather than assumed.
- **At the output.** The report, the map series and the data download all read that record and use one shared function to write grid labels. This was the half that had been missing.
- **A separate checker.** A second piece of code, written apart from the one that draws the labels, reads them back off a finished sheet and fails if they don't fit the frame. Labels in whole kilometres come out a thousand times outside the map, so they can't slip through again.
- **In the skills.** They still explain the choices and when to ask the person. They just aren't what stands between a bad label and a client.

Two smaller rules came out of the same review. Whole metres without separators pass, and comma grouping fails, because "5,724" reads as a decimal in Dutch and much of Europe.

## Finding them before they bite

There's no complete answer to finding these rules before something goes wrong. Most of Tobler's came from something breaking, and every incident should leave a new invariant behind. Industry standards help, because they're other people's incidents written down, and geodesy has good ones, such as the International Association of Oil & Gas Producers' (IOGP) guidance on using the EPSG dataset. A pre-mortem helps too: imagine the thing has failed, then ask why.

## For the engineers

- **Skill triggering is a retrieval problem.** The model sees each skill's name and description up front and loads the body only when it judges the task needs it. That's progressive disclosure, and it keeps the context small. The cost is that a skill whose description doesn't match the task in hand is invisible, however good its contents.
- **Don't let the formatter mark its own work.** The checker was written separately from the label formatter, so a bug in one isn't copied into the other. The old test passed because it matched the text "mE", which "5724.5 mE" also contains.
- **Record units, don't assume them.** The run record now carries the grid's units from the EPSG record. A grid the registry doesn't describe in metres falls back to UTM, with the reason written down.

## Worth knowing: invariants

An invariant is something that must be true every time, checked by code rather than left to judgement. In agent systems the useful split is that skills hold conventions and judgement, and invariants make the must-never-break rules true by construction. Topology rules and attribute domains in a geodatabase are invariants; so are database constraints like NOT NULL. To go further, Bertrand Meyer's "design by contract" is the classic idea, and Gary Klein's short Harvard Business Review piece "Performing a Project Premortem" is a good way to find them early.
