---
title: Having the skill wasn't enough
date: 2026-11-28
summary: >-
  Tobler's first printed map went out with the wrong grid labels, after a week
  spent building its geodetic skills and tooling. Why the skills missed it, and where
  the rules that must never break should live instead.
kind: field note
draft: false
---
Geodetic integrity was meant to be the one thing Tobler got right.

On 28 November Tobler drew its first printed map sheet. An A3 heritage map for a battery storage site near Culham, south of Oxford. It had a title block, scale bar, north arrow, legend and balance. It looked like the real thing. But the grid labels were wrong.

I'd spent the previous week building a pair of geodetic integrity skills and a whole host of tooling for working with coordinates, and that day we'd moved on to cartography. Rather than calling the error out, I asked Claude to use its own skills and mark its own homework, to see if it could tell anything was wrong. It found the problem, and then it was my turn to learn.

The skill worked when I asked it to look, but nothing had asked it to look while the map was being made.

## What was wrong

The labels were the problem. The sheet was in UTM, with ticks reading "5724.5": kilometres with a decimal rather than metres. A simple mistake, and not a convention I've seen on any map.

## Why the skill didn't catch it

All the geodesy tooling we'd built faced one way: coordinates coming in. Choosing the right transformation from the EPSG registry, recording which one and how accurate it is. The coordinate skill was written the same way. It doesn't hold answers. It tells the model how to use those tools to query the registry, so the answer comes from EPSG rather than from the model's memory.

Nothing faced the other way. A model decides which skill to read from its name and a short description, and the coordinate skill's description was all about coordinates coming in. Labelling a map (outputting coordinates) didn't match, so the skill was never loaded. The printed map had its own rules, written down in a cartography skill, and they carried my choice of UTM, labelled in kilometres. The skill that could have caught it wasn't in the loop, and the rules that were in the loop were wrong.

The cartography skill was an easy fix. But the bigger lesson is that a rule which must never break can't live only in a skill. A skill is advice the model takes when it thinks to. An invariant is a condition the code checks every time. The GIS analogy would be an attribute domain: it doesn't trust the editor to remember, it rejects the value.

## Where the invariants live

It turns out they need to live in more than one place.

- **At the input.** At runtime, Tobler's model never touches a coordinate. It sees names, distances and areas. Every number with a datum attached is computed by code.
- **At the decision.** Each run picks one coordinate system, once, in code: the country's own grid where it's defined, UTM elsewhere. It's written into the run record with the transformation used and its accuracy.
- **At the output.** The report, the map series and the data download all read that record. None picks its own. This was the half we'd missed.
- **In the skills.** They still matter. They explain the choices and when to ask the person. They just aren't what stands between a bad label and a client.

The fix so far has been to cover output in the CRS skill, and to use the harness (and the CLAUDE.md) so the model picks it up during the build. That's still advice, though. The invariant, a test that fails if a grid label comes out in decimal kilometres, is the next job.

## Finding them before they bite

I don't have a full answer to how you find these rules before something goes wrong. Most of ours came from something breaking, and every incident should leave a new invariant behind. Industry standards help, because they're other people's incidents written down, and geodesy has good ones, such as IOGP's guidance on using the EPSG dataset. Claude also pointed me to the pre-mortem (Gary Klein's idea: imagine it has failed, then ask why).

The models keep improving, but for now that work falls to people who know the domain: turning what they know into checks the code runs, rather than advice the model may or may not read. One tip that has helped me: ask the model to explain what it's building in your own lingo as you go.