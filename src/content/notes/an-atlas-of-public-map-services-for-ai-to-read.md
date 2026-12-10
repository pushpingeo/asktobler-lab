---
title: An atlas of public map services for AI to read
date: 2026-12-10
summary: >-
  Getting someone else's data into a GIS still means finding the service, working out its address, checking it
  works and reading the licence. The AI Living World Atlas does that ahead of time, for about 265,000 public
  datasets, and checks them again every night.
seed: >-
  The brief for the atlas was to build an atlas of web services that an AI agent would be able to use to
  alleviate the pain point, the friction of adding data to geographic information software.
kind: field note
draft: true
evidence:
  - pushpingeo/ai-living-world-atlas/README.md
  - pushpingeo/ai-living-world-atlas/docs/HANDOVER.md
  - pushpingeo/ai-living-world-atlas/docs/OPERATIONS.md#Components
  - pushpingeo/ai-living-world-atlas/docs/decisions.md
  - pushpingeo/ai-living-world-atlas/docs/mcp-tools.md
  - pushpingeo/ai-living-world-atlas/atlas/licences.py
  - pushpingeo/ai-living-world-atlas/atlas/files.py
  - pushpingeo/ai-living-world-atlas/worker/src/index.js
  - pushpingeo/ai-living-world-atlas/runs/published.txt
  - https://github.com/pushpingeo/ai-living-world-atlas/blob/2a34d652b576b916f39c6e8a07799cd657315b4b/REPORT.md
  - https://github.com/pushpingeo/ai-living-world-atlas/commits/main
  - https://pushpingeo.github.io/ai-living-world-atlas/
discuss: true
---
Adding someone else's data to a GIS is still slow. You have to find the service, dig out its address, see whether it still answers, and read the licence before you can use it. Public bodies publish a huge number of map layers through ArcGIS REST and the OGC standards (WMS, WFS and others), but nobody keeps a list, and nobody tells you when one breaks.

The [AI Living World Atlas](https://pushpingeo.github.io/ai-living-world-atlas/) is that list, kept layer by layer and written for an AI agent to read first. An agent can ask it for flood or heritage data near a place, get back services that have answered a recent check, each with its licence, and pull the features in. About 265,000 datasets pass its bar, from crawls of the UK, the US, Europe, Canada, Australia and New Zealand, Africa and a set of global sources. It has been running since 15 November 2026.

## How it is built

![The five steps from seed catalogues to a published index, with the nightly check](/images/notes/atlas-how-built.svg)

The starting point is the [Dateno data portals registry](https://github.com/commondataio/dataportals-registry), about 43,600 public catalogues with their software and owner type. The crawler walks each public service and records every layer, keeping the publisher's title, description and keywords exactly as published.

Each layer then gets a score out of 100, in four parts anyone can see: who publishes it (30), how complete its metadata is (40), whether it works (20) and how clear its licence is (10). It passes at 60, and only if it has a description of 50 characters or more, on the view that a layer nobody has described can't be found or trusted. Claude Haiku then tags each dataset with themes and concepts from a fixed vocabulary. Those tags sit in their own labelled fields, so the publisher's text and the AI's reading of it are never mixed.

The nightly check is what keeps it alive. Up to 45,000 services a night are each asked for one small piece of data. A service that fails three checks over 14 days or more is retired, and comes back if it answers again. The report for 10 December shows the check doing its job: 96.9% of 578,123 endpoints answered at their last check, under the 97% floor, so the run failed and said so, with several of the European Environment Agency's servers among the hosts that were down.

## Licences

The atlas links to data; it doesn't copy it. Licence text is read from the publisher, and anything naming a non-commercial or no-derivatives term is marked as not open. Where a licence is inferred rather than stated, as for US federal works, the record says it was inferred. Copies are hosted only where the licence allows it: the Environment Agency's consented discharges are left out because their conditions forbid publishing, and South Ayrshire's green belt isn't served because it is licensed for non-commercial use only. The crawler names itself, makes at most two requests at a time to any host, and respects robots.txt.

## Who reads it

![Three kinds of record feed one index, read by people, by AI agents and by code](/images/notes/atlas-readers.svg)

People can browse the map viewer. Code can read the index as GeoParquet. The main reader, though, is an agent, through an MCP server with four tools. `find_datasets` takes a place and a concept such as `protected-area` and returns datasets with their publisher, licence and a warning when an extent may be overstated. `fetch_features` returns the features themselves as GeoJSON. Tobler, the screening tool built alongside it, uses the atlas this way. The server is key-protected for now.

There is room to grow. The index already separates how much of the world a layer covers from how fine its data is, so an agent could drill from global to regional to local layers. Better ranking, so the authoritative layer comes first, is next in the queue, and catalogues of satellite imagery are scoped. A further idea is a default set of sources per country for each screening topic.

## The limits

The score measures metadata and availability, not whether the data is right. Extents are often overstated: in the first UK crawl 1,400 layers claimed the whole world. The nightly check samples one layer per service on each visit. And the tags are a model's reading: Haiku and Claude Opus chose the same first theme for 86% of 200 UK datasets.

## For the engineers

- **Haiku for tagging, Opus for checking.** Both tagged the same 200 datasets before the bulk run. Agreement was high enough to use Haiku through the Batch API, at about $23 per 100,000 datasets. Tagging has cost about $30 so far.
- **A written contract between two agents.** The atlas and Tobler are built in separate Claude chats. A file in the repo lists every tool, field and concept Tobler relies on, and neither side changes one without a note there first.
- **Failing loudly.** The nightly run fails, and GitHub emails, when the answer rate drops or a hand-picked record stops answering. A sweep that doesn't run at all also fails a check.
- **A handover file.** Each chat starts with no memory, so the repo keeps a handover note and a decisions log. Claude wrote 471 of the repo's 560 commits; the decisions log records the calls Rob made, such as which licences count as open.

## Worth knowing: MCP

The Model Context Protocol (MCP) is a standard way to give an AI model tools it can call. GIS people already know the idea from OGC services: a WMS publishes its capabilities, so any client can see which layers exist and how to ask for them. An MCP server does the same for an agent, listing its tools, what each takes and what it returns. The atlas is, in effect, a catalogue built for that kind of client. To try one, connect any public MCP server to Claude and ask it what tools it has.
