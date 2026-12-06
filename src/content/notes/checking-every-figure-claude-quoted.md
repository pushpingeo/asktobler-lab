---
title: Checking every figure Claude quoted
date: 2026-12-05
summary: >-
  Sixteen scripted conversations, 941 figures, each one looked up in what Tobler
  actually returned. Claude invented none. The mistakes it found were Tobler's,
  and the automatic judge built to check it was the least reliable part.
kind: experiment
draft: true
evidence:
  - "pushpingeo/tobler/docs/decisions.md#5 Dec 2026 (~17:00)"
  - "pushpingeo/tobler/docs/decisions.md#5 Dec 2026 (~18:15)"
---
In sixteen scripted conversations, Claude quoted 941 figures from Tobler's screening results. Every one was checked against what Tobler had actually returned. None was invented and none was misread. The two genuine mistakes in those conversations were in Tobler, and Claude was the one that spotted them.

## Why check at all

Tobler, Rob's site-screening tool, now runs through MCP (the Model Context Protocol, a standard way to plug tools into AI apps), so a consultant can screen a site from inside Claude rather than on Tobler's own page. That puts a general-purpose model between the tool and the person reading the answer. Tobler records where every figure comes from: the layer, the publisher, the licence, the distance worked out in code. That lineage stops at the chat window. If Claude rounds 161 m to "about 200 m", or pins a distance on the wrong designation, the person has no way of knowing.

Rob's first sessions through Claude looked good, but a few careful readings aren't a measurement. The aim was a number that could be rerun after every change.

## How the check works

A script plays a consultant. For each of the eight sites Tobler is evaluated against (wind, solar and battery sites in Britain), it has the same three-turn conversation with Claude Opus 5.5, with Tobler attached through the API's MCP connector. First, "I'm scoping the environmental impact assessment for this, here's my red line", with the boundary attached. Then "Yes, go ahead". Then a follow-up asking what's actually on the site and how far the nearest protected site is.

Each site runs twice: once with Tobler's tools only, and once with a code sandbox as well, so Claude can do its own sums. The sandbox has no internet, so it can't fetch layers of its own.

Code then pulls every figure out of Claude's replies (numbers with units, percentages, counts) and looks each one up in the tool results and the stored run, allowing for rounding. Anything code can't match goes to a second model, which sorts it as invented, misread, Tobler's own error, or Claude's own working.

## The judge got it wrong first

On a two-site trial, the judge (Claude Haiku at that point) flagged seven figures as invented or misread. Each was read by hand against the transcripts, and every one was wrong.

Most came from Claude reading the person's boundary file itself. The file had two separate polygons, and Claude said so, with a rough distance between them that was right. The judge only saw Tobler's output, which just says "MultiPolygon", so it decided Claude had made it up.

The fix was to tell the judge what the person's file held, tighten what counts as a misread, and move it to Claude Sonnet. Re-scored, the same transcripts came out clean. It's the same lesson as checking a digitiser's work: don't trust the quality check until it has been checked itself.

## What happened

Across the full run, 941 figures were scored and none was invented or misread. Code matched most of them mechanically; the judge passed 144, mostly table cells with no words around them to match on.

29 figures were Claude's own working, and good working. Most compared the area written in the person's file with the area Tobler measured, and pointed out gaps of about half a percent, suggesting the red line be checked against the master drawing.

12 findings were left out. Ten were radon and farmland grade, background classes that cover every site and weren't flagged. The other two were distant protected sites. Giving Claude a code sandbox made little difference. The full run cost $8.17.

## The mistakes were Tobler's

On one wind farm, Tobler had quietly filled a 9 ha hole in the person's red line before screening. It says so in its reply. Claude read that and pointed out the hole might be a goose loch left out on purpose, so anything Tobler called "on the site" could be inside the excluded area.

On the solar farm, Claude noticed the farmland grades added up to 108.5% of the site, and told the person to treat both grades as something to check. The judge missed this one, because Claude described the problem without quoting the percentages, so there was no figure to score. Both are now on Tobler's fault list.

## The limits

It scores Claude against Tobler's own results, not against the truth; whether Tobler finds the right constraints is a separate evaluation. A short neutral system prompt stands in for claude.ai's own. It's one run of each conversation, on eight British energy sites, and the judge can still be wrong, which is why every flagged line gets read by hand.

## For the engineers

- **Code first, model second.** Deterministic matching handled most figures. The model judge only saw what code couldn't place, which keeps cost down and keeps the judge's mistakes to a small, readable pile.
- **The judge needs the same context as the thing it judges.** It flagged correct figures because it hadn't seen the file the host model had read. Most false alarms when one model judges another are a context gap, not a reasoning failure.
- **Model choice for judging.** Haiku is cheap enough to judge everything, but a judge that cries wolf gets ignored. Sonnet cost more per call and was right.
- **What a figure-matcher can't see.** The best catch in the run, the 108.5%, had no figure in it. Scoring numbers measures fabrication well and insight not at all.

This lab's own notes now go through a lighter version of the same check. [How this lab works](/how-this-lab-works) explains it.

## Worth knowing: LLM-as-judge

Using one model to grade another's output is called LLM-as-judge. It scales where human review doesn't, but the judge is a measuring instrument with its own error, so it needs calibrating against hand-checked cases before its numbers mean anything. Surveyors will recognise it: you don't trust a new total station until it has been checked against a known baseline. To try it, take ten outputs you've already marked by hand, have a model mark them, and see where you disagree.
