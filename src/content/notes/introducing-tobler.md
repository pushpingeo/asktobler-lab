---
title: Introducing Tobler
date: 2026-12-10
summary: >-
  Tobler is a site-screening tool you talk to. Describe a site and what's planned,
  and it checks the site against public data and hands back flags, a report, a map
  series and a narrated briefing. It was built to test what AI does to the work of a
  GIS analyst.
seed: How will AI impact the work of a GIS Analyst?
kind: essay
draft: false
evidence:
  - "pushpingeo/tobler/README.md"
  - "pushpingeo/tobler/CLAUDE.md#Invariants"
  - "pushpingeo/tobler/js/mapsheet.js"
  - "pushpingeo/tobler/js/briefing.js"
  - "pushpingeo/tobler/js/report.js"
  - "pushpingeo/tobler/js/basemapwarp.js"
  - "pushpingeo/asktobler-lab/src/content/notes/where-the-46-seconds-went.md"
  - "pushpingeo/tobler/js/kokoro.js"
  - "pushpingeo/tobler/skills/video-briefing/SKILL.md"
  - "pushpingeo/tobler/docs/decisions.md#6 Dec 2026 (~12:30): ChatGPT shows the map; the map 1.4 hides earlier sites when drawing"
  - "pushpingeo/tobler/docs/decisions.md#8 Dec 2026: QGIS connection files in the data pack (enhancement of 2 Dec; Rob's go, 08:01)"
  - "pushpingeo/tobler/docs/decisions.md#5 Dec 2026 (~20:40): keys for four testers (Rob, 20:33)"
  - "pushpingeo/tobler/docs/decisions.md#5 Dec 2026 (~21:15): two more tester keys; the contact address (Rob, 21:07)"
  - "pushpingeo/asktobler-lab/src/content/notes/the-map-was-right-the-labels-werent.md"
  - "pushpingeo/asktobler-lab/src/content/notes/checking-every-figure-claude-quoted.md"
  - "pushpingeo/asktobler-lab/src/content/notes/my-first-screening-skill-made-the-model-worse.md"
  - /images/notes/tobler-not-checked.jpg
  - /images/notes/tobler-report.jpg
  - /images/notes/tobler-map-sheet.jpg
---
Type "Screen a 10 km² area 6 km south-east of Gifford, East Lothian, for the proposed Newlands Hill wind farm" into [Tobler](https://asktobler.com). It finds the place, says what it plans to check and asks before it starts. Once you agree, it runs 51 checks against public data. Back come six kinds of constraint on or right beside the site, from ancient woodland to local landscape designations, a scheduled monument 410 m away, a nationally designated site 1.05 km away, and 8 checks that couldn't be answered, with notes on who to ask instead.

The name comes from Waldo Tobler, whose first law of geography says near things are more related than distant things. That covers most of site screening.

## Why build it

Site screening is a common GIS job: take a proposed site, find what's on it and around it, and tell the project what could cause trouble before money is spent. It needs software, data and know-how, which GIS has always sold, published and taught separately.

Tobler was built to explore a question: how will AI change the work of a GIS analyst? Will it replace the role, or make the analyst quicker and the work better? Rather than argue about it, the lab took one real workflow and rebuilt it with AI as the interface, to see what gets easier, what can be trusted to a model and what new things become possible.

## What it does

You say where, in whatever form you have it: a place name, a description, coordinates, a grid reference, a shape drawn on the map, or a site file such as a shapefile or KML. Tobler builds the site and tells you how it worked out the shape and how confident it is.

Then it screens. Each check asks one published source one question, such as "which scheduled monuments are within 5 km of the site's edge?", and looks out as far as that check needs. Results come back as flags, each with the evidence it rests on, picked out on the map. Every finding keeps its publisher, licence and date.

What Tobler couldn't look at matters as much as what it found. A source that failed or has no data is "not checked", never "none found", and the list says why and where to go next.

![The checks list, the map and "What still needs checking": each gap says why it couldn't be checked and who to ask](/images/notes/tobler-not-checked.jpg)

## What comes out

A screen leaves the chat in the forms a consultant would hand on:

- **A report,** with the headline first, a map of numbered findings, a row per finding, the gaps, the method and every source and licence.
- **A map series** of A3 sheets, mostly one per theme, with a title block, legend, north arrow, scale bar and grid.
- **A narrated briefing,** a short video that walks through the findings.
- **A data pack** with the findings and connection files to open the sources in QGIS.

![The report's first page: the headline, then the findings numbered on the map](/images/notes/tobler-report.jpg)

![One of nine A3 sheets from the same screen, gridded in British National Grid](/images/notes/tobler-map-sheet.jpg)

Tobler also works inside Claude and ChatGPT through MCP (the Model Context Protocol, a standard way to plug tools into AI apps), so a consultant can screen a site in the middle of writing about it. It has a handful of testers so far.

## How much of it is AI?

Less than it looks. Claude Haiku 5.5 reads the request, finds the place and judges which findings deserve a flag. The geometry, the measuring and the coordinate work are done by code, and the model never sees a list of coordinates.

The outputs are the surprise. The map sheets aren't drawn by a model or by a standard GIS print engine. The basemap comes from MapLibre, an open web map library, and is bent into the national grid. Everything on top is laid out by Tobler's own map code, which picks the scale, places the grid ticks and decides which features get a label, following a cartography skill written as rules. The briefing's script is written by code from the screen's record, and only its voice comes from an AI model, a small text-to-speech model that runs in the browser. Claude wrote most of that code. None of it calls a model when it runs.

## Coming next

Building Tobler has thrown up more than one note's worth, so these are follow-ups:

- **A skill wasn't enough for coordinates.** Rob found that getting coordinate systems right took a lot of tooling, so that the answer comes out the same every time rather than depending on what the model remembers. [Having the skill wasn't enough](/notes/the-map-was-right-the-labels-werent) tells part of it.
- **Maps, report and briefing that agree.** For a GIS analyst, the interesting part may be keeping every output consistent, and how far AI is really involved in making them.
- **Checking what the model says.** [Checking every figure Claude quoted](/notes/checking-every-figure-claude-quoted) looked up each of 941 figures Claude quoted from Tobler.
- **Writing the method down.** [A screening skill that made the model worse](/notes/my-first-screening-skill-made-the-model-worse) is where Tobler started.

Tobler is early, has been built and tested mostly on British sites, and says on every screen that it is an indicative desk screening from public data, not an impact assessment.

## For the engineers

- **One model, used sparingly.** Haiku 5.5 behind a Cloudflare Worker that holds the key and caps use. Anything that must be right every time goes in code.
- **The model never does geometry.** It sees names, sizes and at most a centre point. Tools compute distances and areas geodesically, and this is tested in code.
- **A screen is a sealed run,** separate from the chat, so a long conversation can't drift into it.
- **Outputs are built from one record.** Report, sheets, briefing and data pack read the same stored run, so a share link reopens them all.

## Worth knowing: tool use

Tool use (also called function calling) lets a model ask the program around it to run a named function, such as "find features near this site", and read the result before carrying on. The model chooses which tool and what to pass; code does the work and returns facts. For a GIS person, it is like a model driving the QGIS processing toolbox: each geoprocessing step is the same tested operation it always was, and the model decides which to run and explains the output. The design question becomes what to leave to the model and what to put in a tool. To go deeper, read Anthropic's documentation on tool use, then write one tool that wraps a buffer and a count and watch which questions the model sends to it.
