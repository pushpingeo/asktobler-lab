---
title: Two reservoirs counted as one
date: 2026-12-07
summary: >-
  A 20 m disagreement between a map label and a side panel led to a rule
  nobody remembered, in 18,000 lines of AI-written code. The same mistake
  came back the next day. How do you get your head around what you have
  vibe coded?
kind: field note
draft: false
evidence:
  - "pushpingeo/tobler/docs/decisions.md#4 Dec: one reservoir on the map, another on the card"
  - "pushpingeo/tobler/docs/decisions.md#24 Nov 2026: checks against the UK atlas records, first push"
  - "pushpingeo/tobler/docs/decisions.md#29 Nov, late night: steps 2 and 3, code writes the place words; 12 flags; the water checks on for the screen"
  - "pushpingeo/tobler/docs/decisions.md#5 Dec 2026 (~11:20): two parallel lines are two things; \"in all\"; the non-commercial reason as a fact (faults 56, 59, 57; Claude, gated)"
  - "pushpingeo/tobler/docs/decisions.md#6 Dec 2026 (~18:30): the model in classic GIS terms (a figure in docs/conceptual-model.md)"
  - "pushpingeo/tobler/js/checks.js"
  - "pushpingeo/tobler-skills/eval/replay/runs/gate-2026-12-07-osm-copy/R17.json"
---
Rob was watching a video briefing of a Tobler screen near Shieldhill, just south of Falkirk. The map labelled the nearest pond 90 m from the site. The card beside it said 110 m. Both claimed to be the nearest, so he asked Claude why.

The answer went back ten days. On 24 November Claude had written a rule to stop a protected site being counted twice when it appears in both England's and Scotland's data. Where a layer has no site code, two features with the same name count as one if their distances from the site are within 500 m of each other. Special Areas of Conservation have names, so for them it works.

Then OpenStreetMap became a source and the rule came with it. In OpenStreetMap an unnamed pond carries a stock name such as "Pond" or "Reservoir", so every unnamed reservoir at a similar distance from a site was the same reservoir. The two at Shieldhill, 87 m and 106 m from the site, became one. The one left over lost its link to the check and ended up on the card.

The fix was a few lines. Its effect was not. Water bodies within 500 m of one solar site went from 4 to 43: under the old rule, every unnamed "Pond" in reach had been the same pond, and every unnamed "Water body" the same water body. Tobler's replay gate, which re-runs eight test sites before a change goes live, had run several times since the water checks were switched on and passed every time. Nothing was wrong by any test Tobler had. Rob called it a proper wtf moment.

## It came back the next day

On 5 December Rob screened a site in Sutherland. Tobler said a 132 kV power line ran for 8.71 km inside a circle 4.84 km across. Two separate unnamed lines crossed it, both called "Power line (132 kV)", and a different piece of code had joined them by name and added up their lengths. The same assumption, in a different function. Fixing the first had done nothing for the second.

As this note was being written, Rob was in another Tobler chat working through what he describes as the same problem again.

## The monster

Tobler is vibe coded, in Andrej Karpathy's sense of the term: Rob describes what he wants and judges what comes back, and Claude writes the code. In three weeks it has grown to about 18,000 lines of JavaScript in 91 files, with 69 test files and a decision log of 233 entries.

Everything Rob can use to understand it is a description someone wrote, and each had drifted. The decision log recorded the rule as "the same name within half a kilometre", which reads as features near each other; the code compares distances from the site. The tests check what someone thought to check. On 6 December Rob asked for a figure mapping Tobler onto classic GIS operations. It had to be drawn from the code rather than from an earlier chat's account, and four status lines in Tobler's own model document turned out to be out of date.

Rob's question is how to get his head around what has been built, well enough to keep it going. This note doesn't have the answer. Claude, which wrote the code, can explain any part of it fluently, and that is part of the problem: an explanation that sounds right has not necessarily been checked. The decision log's line about the rule sounded right.

## What to look for

For whoever reads this next, including the Tobler chat Rob is about to point at it: the pattern is a name treated as an identity. Anywhere Tobler matches, merges, joins or de-duplicates by name, ask what happens when the name is a stock one ("Pond", "Wind turbine", "Power line (132 kV)"), or when two different things share one. Then ask what the result would look like if it were wrong. Both times, it looked fine.

## The limits

A 20 m difference at one site would not have changed a screening decision. The counts that moved come from eight test sites, and the higher water counts were checked afterwards: no feature was mapped twice.

## Worth knowing: programming as theory building

In 1985 the computer scientist Peter Naur argued that a program's real design lives in the heads of the people who built it: why each part is the way it is, and what it assumes. Code and documents hold only some of that, which is why software decays when its builders move on. Vibe coding starts where Naur's warning ends. The author of the code is a model that begins each chat without memory of the last, so the theory has to live in the log, and the log drifts. It is the same reason a geodatabase handed over without its data steward is harder to trust than its schema suggests. Naur's essay, "Programming as Theory Building", is short and worth reading.
