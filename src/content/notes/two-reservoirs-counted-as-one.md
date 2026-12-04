---
title: Two reservoirs counted as one
date: 2026-12-04
summary: >-
  A 20 m disagreement between a map label and a side panel led back to a
  de-duplication rule written ten days earlier for a different job. What it
  says about building fast with AI when the data decisions are buried in the code.
kind: field note
draft: true
---
I was watching a video briefing of a screen near Shieldhill, just south of Falkirk, when I noticed the map and the side panel disagreed. The map labelled the nearest lakes, ponds and reservoirs at 90 m from the site. The card beside it said 110 m.

Twenty metres on a screening map is nothing. Both numbers were measured properly, geodesically, from the site's edge. But they couldn't both be the nearest, so I asked Claude to find out why.

## What was wrong

There were two small reservoirs, unnamed in OpenStreetMap, about 11 m apart. One sits 87 m from the site, the other about 106 m. The map was labelling one and the card was describing the other. Behind that were three separate faults.

**The count merged them.** On 24 November we built checks that read several sources at once. A site near Berwick needs both England's and Scotland's designated sites, and the same site can appear in both layers. Most layers carry a site code, so duplicates are easy. The world database of protected areas doesn't, so we added a fallback: the same name within half a kilometre is the same site. For a Special Area of Conservation that's a sensible rule.

That same night OpenStreetMap became a source too, and on 29 November we switched on checks for ponds and streams. The rule came with them, and nobody looked at it again. In OpenStreetMap an unnamed reservoir is given a stock name, "Reservoir", so two separate ponds 11 m apart had the same name and counted as one. The check said one water body within 250 m. It was two. The same run had three wind turbines at 0.74, 0.91 and 1.6 km, and the check reported two within 2 km for the same reason.

**The panel picked the wrong one.** Because the second pond had been folded into the first, it wasn't on the check's list, and so it lost its link to the check. Tobler rates each finding with a relevance class set in code. Water only reaches a site through drainage, so the nearer pond was rated "pathway". The orphaned one fell through to the default, "in range", which ranks higher. The card's "nearest" was the further pond.

**The two figures were rounded differently.** Distances behind the map labels were stored to 10 m and the check's to 1 m. In this case it made no visible difference, but it could have, and it's the sort of thing that makes two honest numbers disagree.

The fixes were small. A stock name now never counts as a match, a feature off the check's list is linked back through its dataset, and everything is stored to the metre. The replay gate re-ran the evaluation sites before the change went live, because a fix like this changes counts on other sites too.

On the eight sites we evaluate against, nothing that matters was lost: every must-have fact we have a check for was still found. But 13 counts changed. A solar park site in Nottinghamshire went from 4 water bodies within reach to 43, 42 of them unnamed. Whitelee went from 340 wind turbines to 1,395. I checked the water bodies again from the source to make sure we hadn't swung the other way and counted ponds mapped twice. We hadn't.

## Why it was invisible

Nothing in the run looked broken. There were no errors, the numbers were plausible, and the analyst's write-up even said "two reservoirs within 250 m", because the model had been shown both features. Its sentence and the count beside it disagreed, and nobody checked one against the other. I only spotted it because a video put the label and the card on screen at the same moment.

Anyone who has run a dissolve on a NAME field knows this one. If half the rows say "Unnamed", you get one enormous unnamed polygon. Matching records on a name only works when the name identifies something. The textbook term is record linkage, and it's been studied since the 1950s.

The rule wasn't wrong. It was written for one kind of data, with reasons, and recorded in the decision log. What changed was the data flowing through it, and the rule didn't know.

## What this says about building with AI

Claude and I have built a lot of Tobler since the middle of November. That speed is real. Most of what it produces is plumbing that I'd never have time to write by hand. But every one of those pieces carries a small data-management decision: what counts as a duplicate, which distance wins, how much to round. Each one is reasonable on the day it's made. The consequences only turn up later, in a different context, and usually somewhere the person reading the report can't see.

In a traditional GIS team those decisions would live in a data model, a schema review or the head of whoever looks after the data. Here they're a line of JavaScript in a function called `fromSources`. They're logged, and the tests pass, but no test asked whether a rule written for protected sites still holds for ponds.

I don't think the answer is to slow down. I think it's knowing where these decisions sit, writing down the assumptions each rule makes about its data, and checking those again whenever a new source arrives. It also helps to look at outputs side by side, the way the video happened to.

## The limits

This was one site and a 20 m difference. A wrong count of ponds near a screening site wouldn't have changed a decision here. But the counts on other sites were out by a factor of ten in places, and an undercount like that is the kind a consultant would quote without a second look. I couldn't re-check the turbine counts for doubles, because the turbines come from a live service I can't reach from here.

[Rob: anything you want to add from your own data management days? This is where a real example would land well.]
