---
title: One question, three engines
date: 2026-11-22
summary: Ask a spatial question once and three different engines answer it. When AI writes the analysis, the software underneath becomes a choice rather than a commitment.
kind: experiment
draft: false
map: engines
mapCaption: Central North Sea fields and pipelines. The demo's Compare view draws each engine's answer as a ring, one inside the other.
evidence:
  - pushpingeo/north-sea-geo-demo/README.md
  - pushpingeo/north-sea-geo-demo/js/app.js
watch:
  - title: The New Code
    channel: AI Engineer (talk by Sean Grove, OpenAI)
    url: https://www.youtube.com/watch?v=8rABwKRsec4
    start: 202
    why: An OpenAI researcher argues that the written spec, not the code, is the thing worth keeping, because code is a lossy translation of what was meant. The same idea as this note, made for software in general.
---

In GIS, the software has usually come first. An organisation picks a platform, its people learn the tools, and years of scripts, models and habits build up around it. Changing vendor means redoing much of that work, which is why few organisations do it.

This experiment asked what happens to that if AI writes the analysis instead. If you ask a question in plain English and get working code back, does it still matter which engine runs it?

## The experiment

[One question, three engines](https://pushpingeo.github.io/north-sea-geo-demo/) is a map of UK North Sea data: wells, fields, platforms, pipelines, licences and offshore wind sites, all open data from the North Sea Transition Authority and the Crown Estate.

You type a question, such as *Which offshore wind sites have legacy oil and gas wells inside them?* Then:

1. Claude writes a short **spec** in plain English: which layers, which filters, what "near" means in metres, what to return.
2. Claude writes code for that spec three times, for three quite different engines: **Turf.js**, a JavaScript library; **DuckDB**, a database you query in SQL; and **GeoPandas**, the Python tool many analysts use. All three run in your browser.
3. A **Compare** view puts the three answers on the map and lists anywhere they disagree.

With Claude's smallest model doing the work, a question costs around a penny.

## What happened

On the five example questions, the three engines gave the same answers: the same features, the same counts. Where numbers differed, it was by small margins, and the reasons came down to how each engine had been set up to measure. That's a choice with trade-offs, such as speed against precision, and it's the same choice any GIS team already makes. The difference here is that it's out in the open, side by side, rather than buried in whichever product you happen to own.

## Why it matters

The useful thing to keep is the spec, not the code. The spec says what the analysis is; the code is just one way of carrying it out, and Claude can write that again for whichever engine you point it at. Adding a fourth engine to the demo is one file and a couple of lines.

That changes the conversation with vendors. If the analysis can move, you can pick the engine for what it's good at: speed, cost, the size of the job, or where your data already lives. You don't have to pick it because it's the one your team learnt ten years ago, or because moving would mean rewriting everything. The platform becomes a supplier rather than a commitment.

## The limits

This was five questions on modest open data, with three open-source engines. It wasn't tested against the big commercial GIS platforms, and a real migration involves more than code: data stores, permissions, support, and people's skills. AI-written code still needs checking, which is why the demo shows its spec and its code. And the engines still differ at the edges, so someone has to know which method a job needs.

[Try it](https://pushpingeo.github.io/north-sea-geo-demo/), or read [the code](https://github.com/pushpingeo/north-sea-geo-demo). There are five example questions if you'd rather not type.

## For the engineers

- **Spec first, then implement.** One Claude call with no tools writes the spec. Each engine then runs its own conversation with a single tool, `run_analysis(code)`. Separating "what to compute" from "how" is what makes the three answers comparable, and it gives a person something short to approve before any code runs.
- **The spec step is told to stay neutral.** Its prompt says not to name a projection, library or measuring method. Each engine's own system prompt says how that engine likes to work, so any defaults live there, in one place per engine.
- **One output shape.** Every engine returns features for the map, a table or a single value, so Compare can match results without knowing which engine made them.
- **Keep the key off the page.** A small Cloudflare Worker holds the API key, pins the model and caps the length of each answer. Visitors can paste their own key instead.

## Worth knowing: the spec as the contract

In software, an interface is a promise about what goes in and what comes out, separate from how the work is done. Here the plain-English spec plays that role, and each engine is one way of keeping the promise. GIS people know the idea from open standards: a Web Map Service request works against any server that follows the standard, so you can change the server without changing every map that uses it. To try it, write a spec for a question you answer often at work, ask a model to implement it in two tools you know, and compare the results.
