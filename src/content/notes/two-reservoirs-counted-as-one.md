---
title: Two reservoirs counted as one
date: 2026-12-04
summary: >-
  A 20 m disagreement between a map label and a side panel led back to a
  de-duplication rule written ten days earlier for a different job. What it
  says about building fast with AI when data decisions are buried in the code.
kind: field note
draft: true
evidence:
  - "pushpingeo/tobler/docs/decisions.md#4 Dec: one reservoir on the map, another on the card"
  - "pushpingeo/tobler/docs/decisions.md#24 Nov 2026: checks against the UK atlas records, first push"
  - "pushpingeo/tobler/docs/decisions.md#29 Nov, late night: steps 2 and 3"
---
Rob was watching a video briefing of a Tobler screen near Shieldhill, just south of Falkirk, when he noticed the map and the side panel disagreed. The map labelled the nearest lakes, ponds and reservoirs at 90 m from the site. The card beside it said 110 m.

Twenty metres on a screening map is nothing. Both numbers were measured properly from the site's edge. But they couldn't both be the nearest, so Claude was asked to find out why.

## What was wrong

There were two small reservoirs, unnamed in OpenStreetMap, about 11 m apart. One sits 87 m from the site, the other 106 m. The map was labelling one and the card was describing the other. Behind that were three separate faults.

**The count merged them.** On 24 November, Tobler gained checks that read several sources at once. A site near Berwick needs both England's and Scotland's designated sites, and the same site can appear in both. Most layers carry a site code, so duplicates are easy to spot. The world database of protected areas doesn't, so a fallback went in: the same name within half a kilometre is the same site. For a Special Area of Conservation that's a sensible rule.

OpenStreetMap became a source too, and checks for ponds and streams were switched on later. The rule came along and nobody looked at it again. In OpenStreetMap an unnamed reservoir carries a stock name, "Reservoir", so two separate ponds 11 m apart had the same name and counted as one. The same thing happened to two wind turbines 170 m apart.

**The panel picked the wrong one.** Because the second pond had been folded into the first, it wasn't on the check's list and lost its link to the check. Tobler ranks each finding with a relevance class set in code. Water only reaches a site through drainage, so the nearer pond was rated "pathway". The orphaned one fell through to the default, "in range", which ranks higher. The card's "nearest" was the further pond.

**The two figures were rounded differently.** Distances behind the map labels were stored to 10 m and the check's to 1 m. Here it made no visible difference, but it could have.

The fixes were small. A stock name now never counts as a match, a feature off the check's list is linked back through its dataset, and everything is stored to the metre. Before the change went live, Tobler's replay gate re-ran its evaluation sites, because a fix like this changes counts elsewhere. Every must-have fact with a check was still found, and 13 counts moved, some of them a long way.

## Why it was invisible

Nothing in the run looked broken. There were no errors and the numbers were plausible. It was only spotted because a video put the label and the card on screen at the same moment.

Anyone who has run a dissolve on a NAME field knows this one. If half the rows say "Unnamed", you get one enormous unnamed polygon. Matching records on a name only works when the name identifies something. The textbook term is record linkage.

The rule wasn't wrong. It was written for one kind of data, with reasons, and recorded in the decision log. What changed was the data flowing through it, and the rule didn't know.

## Building fast with AI

Rob and Claude have built a lot of Tobler since the middle of November. Most of it is plumbing nobody would have time to write by hand. But every piece carries a small data-management decision: what counts as a duplicate, which distance wins, how much to round. Each is reasonable on the day it's made, and the consequences turn up later, in a different context, usually somewhere the person reading the report can't see.

In a traditional GIS team those decisions would live in a data model, a schema review or the head of whoever looks after the data. Here they were a line of JavaScript in a function called `fromSources`. They were logged and the tests passed, but no test asked whether a rule written for protected sites still held for ponds.

Slowing down isn't the answer. Knowing where these decisions sit is: write down the assumptions each rule makes about its data, check them again whenever a new source arrives, and look at outputs side by side, the way the video happened to.

## The limits

This was one site and a 20 m difference that wouldn't have changed a screening decision. But a miscount of unnamed features is the kind of number a consultant would quote without a second look, and on other sites the counts moved a lot.

## For the engineers

- **Assumptions outlive their context.** The rule assumed names identify things. True for protected sites, false for OpenStreetMap's stock names. A useful habit is to write each data rule's assumption next to it in code, so whoever adds a new source can see what it relies on.
- **Two outputs from one run are a free test.** The label and the card should always agree. A check that compares them costs nothing and would have caught this on day one.
- **A replay gate before release.** Re-running the evaluation sites on every change that can move an answer is what turned "13 counts moved" from a surprise into a reviewed decision.

## Worth knowing: regression testing with a gate

A regression test re-runs known cases to make sure a change hasn't broken what used to work. With AI systems the cases are whole runs, and a fix in one place often changes answers somewhere else, so the gate reports what moved rather than just pass or fail. It's the same idea as re-running a quality-control suite after a schema change in a geodatabase. To try it, keep five real inputs and their outputs, and diff them after every change.
