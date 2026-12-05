---
title: Checking every figure Claude quoted
date: 2026-12-05
summary: >-
  Sixteen scripted conversations, 941 figures, each one looked up in what my
  tool actually said. Claude invented none. The mistakes it found were mine, and
  the automatic judge I built to check it was the least reliable part.
kind: experiment
draft: true
---
In sixteen scripted conversations, Claude quoted 941 figures from Tobler's screening results. I checked every one against what Tobler had actually returned. None was invented and none was misread. The two genuine mistakes in those conversations were in Tobler, and Claude was the one that spotted them.

## Why check at all

Tobler now runs through MCP, so a consultant can screen a site from inside Claude rather than on Tobler's own page. That puts a general-purpose model between my tool and the person reading the answer. Tobler records where every figure comes from: the layer, the publisher, the licence, the distance worked out in code. That lineage stops at the chat window. If Claude rounds 161 m to "about 200 m", or pins a distance on the wrong designation, the person has no way of knowing.

My first two sessions through Claude looked good. In the second, every one of the 22 figures Claude quoted from the screen matched the stored run [Rob: link the earlier note once it's published]. Two sessions of me reading carefully isn't a measurement, though. I wanted a number I could rerun after every change.

## How the check works

A script plays a consultant. For each of the eight development sites in Tobler's evaluation set (five wind farms, a solar farm and two battery sites, all in Britain) it has the same three-turn conversation with Claude Opus 5.5, with Tobler attached through the API's MCP connector, the same protocol claude.ai uses. First, "I'm scoping the EIA for this, here's my red line", with the boundary attached as a GeoJSON file. Then "Yes, go ahead". Then a follow-up asking which findings are actually on the site and how far the nearest protected site is.

Each site runs twice: once with Tobler's tools only, and once with a code sandbox as well, so Claude can do its own sums. The sandbox has no internet, so it can't fetch layers of its own.

Code then pulls every figure out of Claude's replies (numbers with units, percentages, counts) and looks each one up in the tool results Claude read and in the stored run, allowing for rounding. Anything code can't match goes to a second model, which sorts it as invented, misread, Tobler's own error, or Claude's own working.

## The judge got it wrong first

I trialled it on two sites before the full run. The judge, Claude Haiku at that point, flagged 7 of 228 figures as invented or misread. I read all seven against the transcripts and every one was wrong.

Five came from Claude reading the boundary file itself. The file had two separate polygons, and Claude said so, and said the small one sat "roughly 4–5 km to the east (going by its coordinates)". The centres are 5.0 km apart. The judge only saw Tobler's output, which just says "MultiPolygon", so it decided Claude had made it up. The other two were correct figures it called misreads.

So the judge was the least reliable part of the check, and it would have reported a 3% invention rate that didn't exist. I told it what the person's file held, tightened what counts as a misread, and moved it to Claude Sonnet. Re-scored, the same transcripts came out at none of 225. It's the same lesson as checking a digitiser's work: you don't trust the QC until you've QC'd it.

## What happened

Across the full run, 941 figures were scored. None was invented or misread. Matching was mostly mechanical: code matched 768 and the judge passed 144, mostly table cells with no words around them to match on.

29 figures were Claude's own working, and they were good working. Most compared the area written in the person's file with the area Tobler measured, and pointed out gaps of about half a percent, suggesting the red line be checked against the CAD master. That's what I'd want a junior analyst to notice.

12 findings were left out. Ten of them were radon and farmland grade, background classes that cover every site and weren't flagged. The other two were distant protected sites. Nothing on a site from the protected-site, watercourse or flood checks went unmentioned.

Giving Claude a code sandbox made little difference: a few more figures of its own working (16 against 13) and a few more omissions (8 against 4). The run cost $8.17.

## The mistakes were mine

On one wind farm, Tobler had quietly filled a 9 ha hole in the person's red line before screening, because its map can't edit holes yet. It does say so in its reply. Claude read that and pointed out the hole might well be a goose loch left out on purpose, so anything Tobler called "on the site" could really be inside the excluded area. Fair point, and one I hadn't thought about.

On the solar farm, Claude noticed the farmland grades added up to more than the whole site: Grade 3 across 100% and Grade 2 across 8.5%. It told the person to treat both as something to check. The stored run confirms the 108.5%. The judge missed this one, because Claude described the problem without quoting the percentages, so there was no figure to score.

Both changed answers, and both are now on Tobler's fault list.

## Limits

It scores Claude against Tobler's own results, not against the truth; whether Tobler finds the right constraints is a separate evaluation. A short neutral system prompt stands in for claude.ai's own, and thinking was off. It's one run of each conversation, on eight British energy sites. The judge can still be wrong, which is why every flagged line gets read by hand.

[Rob: a line of your own on what this means for where a specialist tool sits, now that the general model is a careful reader of its output?]
