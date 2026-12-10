---
title: Rebuilding site screening with AI as the interface
date: 2026-12-10
summary: >-
  Tobler asks what happens to the GIS analyst's job when you can describe a site in
  plain words and get a screen back in a minute or two. Building it pushed
  almost every step back into classic GIS operations run by code, and left the model
  two jobs: understanding the request and judging what matters.
kind: essay
draft: true
evidence:
  - "pushpingeo/tobler/README.md"
  - "pushpingeo/tobler/docs/conceptual-model.md#In classic GIS terms"
  - "pushpingeo/tobler/CLAUDE.md#Invariants"
  - "pushpingeo/tobler/docs/decisions.md#6 Dec 2026 (~18:30): the model in classic GIS terms (a figure in docs/conceptual-model.md)"
  - "pushpingeo/tobler/docs/decisions.md#9 Dec 2026 (~12:30): the analyst on or off; the OpenStreetMap Great Britain copy timed; UK bindings on a branch (Rob, 11:23)"
  - "pushpingeo/tobler/docs/decisions.md#9 Dec 2026 (~11:00): the gap count; the thinking trial; browser checks stay out of the session logs (Rob, 09:04)"
  - "pushpingeo/tobler/docs/decisions.md#5 Dec 2026 (~18:15): the grounding check's first full run (Claude, Rob's go 17:17)"
  - "pushpingeo/tobler/docs/decisions.md#3 Dec 2026 (afternoon, later): invariant 11, grid labels follow the run's CRS (Rob: \"make the change\")"
  - "pushpingeo/tobler/docs/decisions-archive.md#20 Nov 2026 (late night, later): datum transformations simple and largely hidden (Rob)"
  - "pushpingeo/tobler/docs/decisions-archive.md#20 Nov (night): datum transformations chosen from the EPSG registry, by where the site is (Rob: \"yes please\")"
  - "pushpingeo/tobler/docs/decisions.md#6 Dec 2026 (~12:30): ChatGPT shows the map; the map 1.4 hides earlier sites when drawing"
  - "pushpingeo/tobler/docs/decisions.md#4 Dec 2026 (evening): one \"Play with voice\" button"
  - "pushpingeo/tobler/docs/decisions.md#5 Dec 2026 (~20:40): keys for four testers (Rob, 20:33)"
  - "pushpingeo/tobler/docs/decisions.md#5 Dec 2026 (~21:15): two more tester keys; the contact address (Rob, 21:07)"
  - "pushpingeo/asktobler-lab/src/content/notes/my-first-screening-skill-made-the-model-worse.md"
  - "pushpingeo/asktobler-lab/src/content/notes/the-map-was-right-the-labels-werent.md"
  - /images/notes/tobler-checks-then-analyst.jpg
  - /images/notes/tobler-not-checked.jpg
  - /images/notes/tobler-map-sheet.jpg
  - /images/notes/tobler-model-in-classic-gis.svg
---
Type "Screen a 10 km² area 6 km south-east of Gifford, East Lothian, for the proposed Newlands Hill wind farm" into [Tobler](https://asktobler.com) and once you've agreed the plan, a minute or two later there is a constraints screen: 51 checks against public data, sites of special scientific interest, scheduled monuments and ancient woodland flagged on or beside the site, a report with maps, and a list of what couldn't be checked and who to ask instead.

Site screening is a common GIS job. Tobler exists to ask what AI does to that job. Does it replace the analyst, or make the analyst faster and better? The way to find out was to rebuild the workflow with a model as the front door and see where each piece ended up. Rob made the calls; Claude wrote most of the code.

## Where the pieces ended up

The surprise is how classic it all turned out. When Claude was asked to map Tobler back onto ordinary GIS operations, nearly every box had a familiar name. A check is a select by location within a distance. The reporting bands are a multiple ring buffer. The developable area is buffer and erase. Topics are a theme field.

![Tobler's model drawn as classic GIS operations](/images/notes/tobler-model-in-classic-gis.svg)

Only one box has no classic equivalent: the step where the model reads what the checks found and picks what deserves a flag, saying what each one is and why it might matter. Everything else is code. The model never sees a coordinate list, never measures a distance and never chooses a datum transformation. It reads names, sizes and distances that tools have already worked out.

That split shows in the app. The checks run first and land on the map, counted: in this screen, 29 found something, 14 found nothing and 8 couldn't be answered. Then the analyst starts work.

![A screen in progress: the checks are done and counted, and the analyst is judging what they found](/images/notes/tobler-checks-then-analyst.jpg)

In a timing trial on 9 December the judging call took about 32 seconds. Settings now include a switch to turn the analyst off. The screen then shows the checks alone and says plainly that no flags were judged, which makes it easy to see what the model adds.

## Taking out the pain

Three slow parts of screening were tackled in code rather than left to the model.

**Finding the data.** GIS has always come in three parts bought, found and learnt separately: the software, the data and the know-how. Tobler keeps them together. Much of the data comes from an index of published map services, and every feature keeps its publisher, licence and date.

**Saying what wasn't looked at.** A failed or missing source is reported as "not checked", never "none found". The list tells you where to go next. For this site there is no national layer of aerodrome safeguarding: each aerodrome lodges its map with the council, so the screen says that and who to ask.

![The "What still needs checking" list: each gap says why, and who to ask](/images/notes/tobler-not-checked.jpg)

**Getting coordinates right without fuss.** Datum transformations are chosen from the EPSG registry (the industry's standard list of coordinate systems and transformations) by where the site is, then applied by code. On 20 November Rob decided they should be simple and mostly out of sight: the analyst says it in one line, such as "Read as ED50; moved to WGS 84, about 118 m (EPSG:1311)", and asks only when the best option available is worse than 25 m.

## Trusting it with the craft

Geodetic integrity and cartography were where trust mattered most, and they produced the most useful mistake. The first A3 map sheet labelled its Universal Transverse Mercator grid in decimal kilometres ("5724.5") because an early draft of the cartography skill said so. The geodesy skill would have caught it, but nothing asked it to look. The fix was to move the rule out of advice and into code: grid labels follow the run's coordinate system, and a checker written apart from the code that draws the labels reads every sheet back. [Having the skill wasn't enough](/notes/the-map-was-right-the-labels-werent) tells that story.

![One of nine A3 sheets from the screen, gridded in British National Grid and labelled in whole metres](/images/notes/tobler-map-sheet.jpg)

The words get the same treatment. In 16 scripted conversations where Claude used Tobler through MCP (the Model Context Protocol, a standard way to plug tools into AI apps), each of the 941 figures Claude quoted was looked up in what Tobler had returned. None was invented or misread. The two genuine mistakes found were Tobler's, and Claude spotted them. [Checking every figure Claude quoted](/notes/checking-every-figure-claude-quoted) has the detail.

## What it opens up

Once the work is a set of tools with a model in front, the front can move. Tobler runs on its own page, and inside Claude and ChatGPT through MCP. A screen comes out as a report, a map series, a narrated briefing or a data pack with QGIS connection files. And the method can be measured: a written screening method, tested against 45 real projects, [halved the risks the model missed](/notes/my-first-screening-skill-made-the-model-worse) on sites it hadn't seen.

## Replace or improve

On this evidence, the analyst's tools change more than the job goes away. Most of what an analyst does by hand, the finding, fetching, measuring and map-making, became code that a model drives on request. What stayed with the model is judgement, and that judgement is checked against evidence rather than taken on trust. Someone still has to decide whether the default checks and distances fit the project, chase the gaps and take the flags to a specialist. Every screen says it is an indicative desk screening from public data, not an impact assessment.

The limits are real. Tobler is one workflow, built and tested mostly on British sites. It has a handful of testers so far, and this note doesn't compare it with an analyst doing the same screen by hand. Better tools could yet take on more of the judgement.

## For the engineers

- **The model never does geometry.** It sees names, sizes and at most a centre point. The alternative, letting the model reason over coordinates, is quicker to build and fails quietly. This rule is tested in code.
- **Checks run as code; one model call judges.** The screen is a sealed run, separate from the chat, so a long conversation can't drift into it. The trade-off is less flexibility mid-screen.
- **Rules that must never break live in code, not skills.** A skill is loaded when the model thinks to. The grid-label rule is enforced by a separate checker.
- **Grounding is measured.** A script plays a consultant and code matches every quoted figure to tool output; a second model sorts what code can't match. Its first run cost $8.17.

## Worth knowing: tool use

Tool use (also called function calling) lets a model ask the program around it to run a named function, such as "find features near this site", and then read the result before it carries on. The model chooses which tool and what to pass; the code does the work and returns facts. For a GIS person it is like a model that can drive ModelBuilder or the QGIS processing toolbox: the geoprocessing is the same tested operation it always was, and the model decides which ones to run and explains the output. The design question becomes what to leave to the model and what to put in a tool. To go deeper, read Anthropic's documentation on tool use and try writing one tool that wraps a buffer and count, then watch which questions the model sends to it.
