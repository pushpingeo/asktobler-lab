---
title: Having the skill wasn't enough
date: 2026-11-28
summary: >-
  Tobler's first printed map went out with the wrong grid labels, two days after
  I'd built its geodetic skills and tooling. Why the skills missed it, and where
  the rules that must never break should live instead.
kind: field note
draft: false
---
Geodetic integrity was meant to be the one thing Tobler got right.

On 28 November Tobler drew its first printed map sheet. An A3 heritage map for a battery storage site near Culham, south of Oxford. It had a title block, scale bar, north arrow, legend and balance. It looked like the real thing. But the coordinates were wrong...

I'd spent the last week building a pair of geodetic integrity skills and a whole host of tooling for working with coordinates, so why did this bug creep in now? Rather than calling the error out, I asked Claude to use its own skills and mark its own homework. Could it tell if anything was wrong? It found the problem, and then it was my turn to learn.

So the skill worked. It just hadn't been used when the map was made. Why not?

## What was wrong

The labels were the problem. The sheet was in UTM, with ticks reading "5724.5": kilometres with a decimal rather than metres. A simple mistake, but why had it happened with all of the rules we had established around geodetic integrity?

## Why the skill didn't catch it

All the geodesy tooling we'd built faced one way: coordinates coming in. Choosing the right transformation from the EPSG registry, recording which one and how accurate it is. The coordinate skill was written the same way. It doesn't hold answers. It tells the model how to use those tools to query the registry, so the answer comes from EPSG rather than from the model's memory.

Nothing faced the other way. Labelling a map (outputting coordinates) never felt like a geodesy job to the model, so the coordinate skill was never asked to look. The printed map had its own rules, written down in a cartography skill, and they carried my UTM and kilometres (for a unit of measure) choice. The skill that could have caught it wasn't in the loop, and the rules that were in the loop were wrong.

The cartography skill was an easy fix. But the bigger lesson is that a rule which must never break can't live only in a skill. A skill is advice the model takes when it thinks to. An invariant is a condition the code checks every time. The GIS analogy would be the topology rule that doesn't trust the editor to remember, it refuses the edit (a handy tip is asking the model to teach you in your own lingo as you build together).

## Where the invariants live

It turns out they need to live in more than one place.

- **At the input.** The model never touches a coordinate. It sees names, distances and areas. Every number with a datum attached is computed by code with tools.
- **At the decision.** Each run picks one coordinate system, once, in code: the country's own grid where it's defined, UTM elsewhere. It's written into the run record with the transformation used and its accuracy.
- **At the output.** The report, the map series and the data download all read that record. None picks its own. This was the half we'd missed.

- **In the skills.** They still matter. They explain the choices and when to ask the person. They just aren't what stands between a bad label and a client.

The fix here was to capture output in the CRS skill, but also to use the harness (and the CLAUDE.md) to ensure it was captured by the model during the build.

## Finding them before they bite

I don't have a full answer to how you find these rules before something goes wrong. Most of ours came from something breaking, and every incident should leave a new invariant behind. Industry standards help, because they're other people's incidents written down, and geodesy has good ones. claude informs me 'pre-mortem' are also a good idea (Gary Klein's idea: imagine it has failed, then ask why).

The models continue to improve, but as it stands, there is a big role for humans to play in mapping their domain knowledge to the rules and tools used by the models.