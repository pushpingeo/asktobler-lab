---
title: Where the 46 seconds went
date: 2026-12-08
summary: >-
  A Tobler screen felt slow, so the hunt started with the data. Reading
  OpenStreetMap took 2.1 seconds. Claude writing up the findings took 27.9.
seed: >-
  Performance underpins user experience; Input/Output often underpins
  performance, and whether that is bytes to disk or prefill and decode for an
  LLM, it's the same story.
kind: experiment
watch:
  - title: "Mastering LLM Inference Optimization: From Theory to Cost-Effective Deployment"
    channel: "AI Engineer (Mark Moyou, NVIDIA)"
    url: "https://www.youtube.com/watch?v=9tvJ_GYJA-o"
    start: 378
    why: "A 34-minute talk from an NVIDIA solutions architect. Prefill and decode are defined here; at 12:51 he compares the work each does for a single request."
draft: false
evidence:
  - /spinning-wheel/README.md
  - /spinning-wheel/whitelee-run-summary.json
  - /spinning-wheel/reader-timings.jsonl
  - pushpingeo/tobler/js/osmsnapshot.js
  - pushpingeo/tobler/js/osmchecks.js
  - pushpingeo/tobler/CLAUDE.md
  - >-
    pushpingeo/tobler/docs/decisions.md#7 Dec 2026 (~15:00): the OpenStreetMap
    copy in runs: a longer wait, edge caching (from the 7 Dec digest)
  - pushpingeo/ai-living-world-atlas/osm/build.py
  - https://platform.claude.com/docs/en/about-claude/pricing
discuss: true
---
After the plan was approved, a Tobler screen of a wind farm site at Whitelee, south of Glasgow, took about 46 seconds. Reading OpenStreetMap took 2.1 of them. Claude writing up the findings took 27.9.

In desktop GIS the spinning wheel is often input and output: a big layer coming off disk, a slow server, a network share or broken link. So the search for Tobler's slow seconds started with its data, and took two wrong turns before a log of every request showed where the time went.

## Two wrong turns

Tobler reads OpenStreetMap from its own copy, kept on Cloudflare as FlatGeobuf files with a spatial index, so a browser fetches only the part of a file near a site. The guess was round trips: the browser asks for a file's header, then its index, then the features, each request waiting for the last.

Timed from a test server, Tobler's reader took 7.1 seconds at Whitelee with an empty cache, over 68 requests and 62 MB, and all but 0.15 seconds of it was waiting on the network. It also stopped early. Buildings hit Tobler's cap of 20,000 per group, while DuckDB counted 152,639 in the same area, so the reader had seen 13% of them.

That was the first wrong turn. The test asked for every kind of feature within 15 km of the site, but Tobler reads each kind only as far out as the check that uses it needs. No real screen asks for every building within 15 km. The second was a plan to speed up the OpenStreetMap read, written before anyone had timed a real screen.

## A real screen

A real screen of Whitelee, recorded by the browser's developer tools as a HAR file (a log of every request with its timings), went like this:

| Seconds | What was happening |
| -------- | ---------------------------------------------------- |
| 0 to 23 | Finding the site and planning the screen |
| 23 to 51 | The user reading the plan |
| 51 to 58 | Two short Claude turns after approval |
| 58 to 69 | Most of the data fetching, from every source |
| 66 to 68 | of which the OpenStreetMap copy: 26 requests, 5.5 MB |
| 69 to 97 | Claude writing up the findings |

Even made instant, the OpenStreetMap read would save about one second in twenty.

## What the last turn was doing

When the checks have run, Tobler makes one last call to Claude (Haiku 5.5, with no tools). Code hands it a brief of about 13,000 tokens: the site, how far each check looked, and a line per check with its figures and sources. Claude returns a short summary and a block of structured data: 13 flags, each with a concern, evidence and a next step, and 10 gaps in the data.

It wrote 6,550 tokens, 2,591 of them thinking, and about four-fifths of the visible reply was the structured block. That works out at about 235 tokens a second. The call isn't streamed, so nothing appeared until it had finished. Reading costs far less: earlier in the same screen, a call that read 22,264 tokens and wrote 199 took 1.6 seconds.

So the input and output that mattered here was the model's own. It reads quickly and writes slowly.

## What it changes

Streaming the reply leaves the answer alone and lets the summary appear as it is written. Having code write what it already holds (names, distances, sources), with Claude writing only the judgement and pointing at evidence ids, should cut what it writes; Tobler's video briefings are already written entirely by code. Cutting the thinking is riskier, since that may be where the judgement comes from. The last two change the answer, so each would have to be scored against Tobler's existing tests first.

This is one screen, from one connection. Whitelee's outline wasn't found, so Tobler screened a default 3 km footprint round the point. Other sites will have their own mix.

## For the engineers

- **Time the whole path before optimising a part.** A HAR from the user's browser, grouped by source with overlapping requests counted once, overturned a plan that had been written before a real screen was timed.
- **Test with the product's real query.** Asking for every kind to one distance produced a convincing 13% that no screen would hit.
- **Check a faster path gives the same answer.** DuckDB on the GeoParquet copy and Tobler's reader returned the same 8,290 non-building features at Almondvale in Livingston, id for id, once one way stored twice was counted once.
- **Mind one-off cache writes.** The final call writes 7,409 tokens to the prompt cache at 1.25 times the price of ordinary input. Unless another screen reuses them within five minutes, that is a small loss on every run.

## Worth knowing: prefill and decode

A call to a language model has two phases. Prefill reads the whole input in one go, in parallel. Decode writes the output one token at a time, each depending on the last. In GIS terms, prefill is loading a layer and decode is digitising one, vertex by vertex. When a model step is slow, count the tokens it writes first. To try it: every Claude API response reports its input and output tokens, so divide a few calls' times by their output tokens and see how steady the rate is.