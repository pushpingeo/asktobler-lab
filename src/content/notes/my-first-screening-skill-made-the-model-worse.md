---
title: My first screening skill made the model worse
date: 2026-12-02
summary: I gave Claude a written method for screening project sites and tested it on 45 real IFC projects. Version one made it worse. Version two halved the risks it missed, once I changed what I was measuring.
kind: experiment
map: ntr
draft: true
---

The first version of my site-screening skill made Claude worse at its job.

Not by much, and not everywhere. But on land and resettlement, the risk that comes up on most projects, Claude following my carefully written method did worse than Claude left to its own judgement. It took reading the traces to see why, and fixing it changed how I think about what a skill is for.

## The test

A skill, in Claude's terms, is a written method. Here's how a GIS analyst screens a site, what to look for, how close is too close. I wanted to know whether it earned its place.

That needed answers to mark against. The IFC, the World Bank Group's private-sector lender, publishes an environmental and social review for each project it finances, including which of its Performance Standards apply. I picked 45 projects (mines, thermal plants, hydro, solar and wind) and checked every location against satellite imagery. I scored the four standards driven mostly by location: land and resettlement (PS5), biodiversity (PS6), Indigenous Peoples (PS7) and cultural heritage (PS8).

Claude got the coordinates, country, asset type and a rough footprint. Never the project name. It had tools to look up OpenStreetMap features, threatened species records from GBIF and named places from Wikidata, all frozen as snapshots so every run saw the same data. The model was Haiku, the small, cheap one. Four set-ups:

- distance rules in code, no AI;
- Claude with the tools, no skill;
- Claude with the skill;
- the skill plus web search.

Each AI set-up ran twice per site. The whole thing cost about $8.

## What went wrong

Version one turned the method into distance rules. Settlement on site: high land risk. Within a kilometre: medium. Site inside industrial land: low.

Two of those rules backfired.

The first was hindsight. Today's OpenStreetMap shows many of these projects as built. At three sites the plant itself was mapped as industrial land, so the rule saw "site inside industrial land" and called the risk low. The map was describing the answer.

The second was the rule doing exactly what I'd told it to. At four sites, Claude wrote that grazing and customary land use couldn't be ruled out, then rated land risk low anyway, because nothing was settled within a kilometre. IFC applied PS5 to all four. The model had the right instinct and my rule overrode it.

Meanwhile, Claude without the skill said yes to land and biodiversity on every single site. That scores well on agreement, because IFC applies both to most projects, but it isn't judgement. Kappa, which corrects for agreeing by chance, was zero.

[Rob: what had you expected going in? A line here in your own words would help.]

## Measuring the wrong thing

The fix started with the job rather than the scores. A GIS analyst doing screening isn't trying to predict what a lender will decide. They flag anything that might be a risk, a concern or a cause of delay, and the opportunity manager decides what to do about it. Missing a risk costs far more than flagging one that turns out not to matter.

So version two produces a list of flags. Each one gives the evidence (feature, distance, source), why it matters and a confidence level. When in doubt, flag it and say the evidence is weak. Every rule carries a one-line reason from IFC guidance or field practice, and none was added to fix a particular site.

The measure changed with it. For each standard IFC applied, did at least one flag point to it? And how much of the evidence Claude cites actually traces back to what the tools returned?

## The held-back sites

I'd split the sites: 25 for developing the skill, 20 held back and scored once at the end. Across those 20, with two runs each, there were 76 IFC "yes" calls to catch.

- Without the skill, Claude missed 13. With it, 6.
- With the skill it caught every Indigenous Peoples case and 90% of the heritage ones, against 75% and 70% without.
- 92% of the evidence it cited matched what the tools had returned, against 84%.
- The price was about one extra flag per site.

On plain agreement with IFC's yes/no calls, the two were level, within noise. If that had been the only number I looked at, I'd have decided the skill was pointless.

## Two other things

Web search found the project anyway. I blocked IFC and the other development-finance sites, but news stories and company pages gave the game away in 54 of 90 runs. A blind test with web search isn't blind.

And a strong general model is a high bar. It already has decent instincts about environmental screening, and a skill that swaps those instincts for crude thresholds makes it worse. Where the skill helped was with what the model doesn't do by itself: chasing the less obvious risks, tying every claim to evidence, and saying what it couldn't check. Anyone from data management will recognise that last part as lineage.

## The limits

Forty-five sites is a small set, and only two held-back sites had an Indigenous Peoples case, so "every case" there means little. IFC's decisions rest on field surveys and project design as well as location, so matching them perfectly was never the aim. A point and a radius misses linear assets: one site's Indigenous Peoples issue came from a 40 km pipeline. And this was Haiku only. A bigger model might need the skill less, or use it better.

The [results](/ntr-lab/lab-results.html), the [agent with the skill switchable on and off](/ntr-lab/lab.html) and the [full write-up](/ntr-lab/lab-writeup.md) are all in the lab, along with every run's trace.
