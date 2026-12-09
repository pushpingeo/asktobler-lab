---
title: Going back to the problems that were too hard
date: 2026-12-09
summary: >-
  The UK regulator publishes every offshore consent in a spreadsheet with no
  map. Rob had been caught out by that before. With AI writing the code, turning
  it into a map and timeline of likely clashes became light work.
seed: >-
  What were the problems that previously we found too hard? And our opportunity
  is to revisit them with AI.
kind: field note
draft: true
map: simops
mapCaption: UK North Sea licence blocks. SIMOPS Radar places each consent in its block and pairs it with work in the same or a touching block.
evidence:
  - pushpingeo/simops-radar/README.md
  - pushpingeo/simops-radar/scripts/build_data.py
  - pushpingeo/simops-radar/scripts/fetch_pets.py
  - pushpingeo/simops-radar/js/app.js
  - pushpingeo/simops-radar/raw/pets/pets_2023.csv
  - pushpingeo/simops-radar/raw/pets/pets_2024.csv
  - pushpingeo/simops-radar/raw/pets/pets_2025.csv
  - pushpingeo/simops-radar/raw/pets/pets_2026.csv
  - pushpingeo/simops-radar/.github/workflows/daily-update.yml
  - https://github.com/pushpingeo/simops-radar/commits/main
  - https://github.com/pushpingeo/simops-radar/actions/workflows/daily-update.yml
---

In 2019 Rob was managing an offshore survey when it ran into another operator's work nearby. Two jobs in the same patch of sea at the same time is known in the industry as simultaneous operations (SIMOPS). That time it was only an inconvenience. But a seismic vessel costs around $250,000 a day and a rig around $500,000, so a clash doesn't have to last long to be expensive.

Nearly every survey, rig, well intervention and pipeline job on the UK shelf needs an environmental consent from the Offshore Petroleum Regulator for Environment and Decommissioning (OPRED). OPRED publishes them all. The trouble is the form they come in: one spreadsheet a year, with no map, no direct download link, and a licence block number standing in for a location. Rob's view of the survey operations manager's job is that it is mostly joining up streams of information like this one. This stream was public all along. It was just too awkward to use.

## What was built

[SIMOPS Radar](https://simopsradar.com) turns that spreadsheet into a map and a timeline. It reads every consent since 2019, about 23,300 rows across eight yearly files, and turns them into 2,603 activities, each with a licence block and a date window. It then pairs up activities in the same or a touching block whose windows overlap or nearly overlap. That gives 10,806 candidate pairs, which the page scores and filters as you watch.

You pick an operator and a sensitivity. On the quiet setting, most operators get between none and a handful of alerts a year. One of Shell's six alerts for 2019 is a 3D seismic survey in block 21/29 that overlapped with the Well Enhancer intervention vessel, consented to work at Gannet F in the next block from 1 August. Each alert says which rules flagged it.

The timeline is the part a planner would actually use. Each clash is a bar on a Gantt-style chart, coloured by how serious it is and linked to the map. A chart like this is how people in the business want to see the data, and getting one to feel smooth has usually been fiddly.

The first commit went in on the evening of 13 November 2026. By the next afternoon the site had tunable rules, a timeline, alert sign-up and a daily update. Rob built it with Claude, which wrote the code. The data has been refreshed automatically since, and the git history shows what changed and when.

## What didn't go to plan

The site says the data is checked every morning. It isn't, quite. The update is scheduled on GitHub for 05:40, just after the regulator's data refreshes. In the 25 days from 15 November it ran 24 times and never failed, but it never started at 05:40. The closest was 37 minutes late, most runs started between 13:00 and 19:30, and one day was missed altogether. GitHub does not promise when a scheduled job will start. One fix is to have a Cloudflare Worker, whose scheduled jobs run on time, start the update instead.

## The limits

Locations are licence blocks, not positions, and a survey that crosses several blocks is listed under only one. Dates are consent windows, which are usually wider than the work. Survey notices have no end date, so 30 days is assumed and marked. The tool can also warn only as far ahead as operators apply. Across 1,059 survey applications from 2023 to 2026, the median gap between applying and starting was 12 days, and nine in ten were within 42 days. It is a demonstration, and its alerts are advisory.

## Why it matters

Most GIS people know of a dataset like this: public, useful, and left alone because the work to make it usable never got to the top of the list. Spatialising a spreadsheet, joining it to block geometry and building a usable front end was always possible. It just cost more than it seemed worth. That cost has fallen a long way, so the list of problems worth going back to has grown.

## For the engineers

- **No model at run time.** AI built SIMOPS Radar, but no model is involved when it runs. Every alert comes from rules that can be read and tuned on the page. For a warning that someone might act on, a rule that explains itself was a better fit than a model's judgement. The alternative was asking a model to rate each pair, which would be slower, cost money on every visit and be harder to trust.
- **No download link.** The regulator's portal chooses the year with a dropdown that reloads the page. The fetch script drives a headless browser to pick the year and click download, and it saves a screenshot when that fails.
- **Git as the change log.** The build gives the same output from the same input, so a day with no new consents makes no commit. A fingerprint of each activity records when it was first seen and when it last changed, which is how the page can show what is new.
- **Neighbours in metres.** The block outlines come in latitude and longitude. To find touching blocks, the build moves them to British National Grid and buffers each one by 10 metres in that grid, so blocks that meet along a shared edge still count as neighbours.

## Worth knowing: build-time AI

Much of the talk about AI is about putting a model inside a product so it answers questions as they come in. This is the other use, where AI does the building and then gets out of the way. The result is ordinary code that runs every day for nothing and gives the same answer each time. GIS people know the pattern from geoprocessing: you put the effort into building and checking a model once, then run it on a schedule. To try it, pick a dataset you have always meant to map, and ask Claude to write the script that cleans it, not to clean it for you. Then read the script.
