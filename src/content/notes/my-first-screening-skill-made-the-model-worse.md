---
title: A screening skill that made the model worse
date: 2026-12-02
summary: Rob gave Claude a written method for screening project sites and tested it on 45 real IFC projects. Version one made it worse. Version two halved the risks it missed, once the measure changed to fit the job.
kind: experiment
map: ntr
draft: true
evidence:
  - /ntr-lab/lab-writeup.md
  - /ntr-lab/README.md
  - /ntr-lab/eval/runs/v2-test/summary.json
---

The first version of Rob's site-screening skill made Claude worse at its job.

Not by much, and not everywhere. But on land and resettlement, the risk that comes up on most projects, Claude following the written method did worse than Claude left to its own judgement. It took reading the traces to see why, and the fix changed what the skill was for.

## The test

A skill, in Claude's terms, is a written method: how a GIS analyst screens a site, what to look for, how close is too close. The question was whether it earned its place.

That needed answers to mark against. The IFC, the World Bank Group's private-sector lender, publishes an environmental and social review for each project it finances, including which of its Performance Standards apply. Rob picked 45 projects (12 mines, 10 thermal plants, 8 hydro, 8 solar, 6 wind and a terminal) and checked every location against satellite imagery. Four standards are driven mostly by location, and those were scored: land and resettlement (PS5), biodiversity (PS6), Indigenous Peoples (PS7) and cultural heritage (PS8).

Claude got the coordinates, country, asset type and a rough footprint, never the project name. It had tools to look up OpenStreetMap features, threatened species records from the Global Biodiversity Information Facility (GBIF) and named places from Wikidata, all frozen as snapshots so every run saw the same data. The model was Haiku, the small, cheap one. There were four set-ups: distance rules in code with no AI, Claude with the tools but no skill, Claude with the skill, and the skill plus web search.

## What went wrong

Version one turned the method into distance rules. Settlement on site meant high land risk. Within a kilometre, medium. Site inside industrial land, low.

Two of those rules backfired. The first was hindsight. Today's OpenStreetMap shows many of these projects as built, so at some sites the plant itself was mapped as industrial land. The rule saw "site inside industrial land" and called the risk low. The map was describing the answer.

The second was the rule doing exactly what it was told. At several sites Claude wrote that grazing and customary land use couldn't be ruled out, then rated land risk low anyway, because nothing was settled within a kilometre. The model had the right instinct and the rule overrode it.

Meanwhile, Claude without the skill said yes to land and biodiversity on every site. That scores well on agreement, because IFC applies both to most projects, but it isn't judgement.

## Changing what was measured

The fix started with the job rather than the scores. A GIS analyst doing screening isn't trying to predict what a lender will decide. They flag anything that might be a risk, a concern or a cause of delay, and the opportunity manager decides what to do about it. Missing a risk costs far more than flagging one that turns out not to matter.

So version two produces a list of flags, each with its evidence (feature, distance, source), why it matters and a confidence level. Every rule carries a one-line reason from IFC guidance or field practice, and none was added to fix a particular site. The measure changed with it: for each standard IFC applied, did at least one flag point to it, and how much of the evidence Claude cites traces back to what the tools returned?

## The held-back sites

The sites were split: 25 for developing the skill, 20 held back and scored once at the end. Across those 20, with two runs each, there were 76 IFC "yes" calls to catch.

- Without the skill, Claude missed 13. With it, 6.
- With the skill it caught every Indigenous Peoples case and 90% of the heritage ones, against 75% and 70% without.
- 92% of the evidence it cited traced to what the tools returned, against 84%.

On plain agreement with IFC's yes or no calls, the two were level. Had that been the only number, the skill would have looked pointless.

Web search found the project anyway. IFC and the other development-finance sites were blocked, but news stories and company pages gave the game away in 54 of 90 runs. A blind test with web search isn't blind.

## The limits

Forty-five sites is a small set, and only two held-back sites had an Indigenous Peoples case, so "every case" there means little. IFC's decisions rest on field surveys and project design as well as location, so matching them was never the aim. A point and a radius misses linear assets. And this was Haiku only; a bigger model might need the skill less, or use it better.

## For the engineers

- **Rules in a skill can override a good prior.** A general model already has decent instincts about environmental screening. Turning the method into hard thresholds replaced those instincts with cruder ones. Version two gives the model reasons and asks for evidence, and leaves the judgement with it.
- **Agreement hid the difference.** Cohen's kappa, which corrects for agreeing by chance, showed the no-skill arm's blanket "yes" for what it was. Recall of the risks the analyst must not miss, plus evidence traceability, showed what the skill added.
- **Freeze the inputs, save every trace.** The data snapshots and full traces mean every run can be rescored without calling the API again, which is how the measure could change after the fact without re-running anything.
- **Leakage.** Web search turned a blind test into an open-book one. It's the same problem as test data leaking into training.

The [results](/ntr-lab/lab-results.html), the [agent with the skill switchable on and off](/ntr-lab/lab.html) and the [full write-up](/ntr-lab/lab-writeup.md) are all here, with every run's trace.

## Worth knowing: evals

An eval is a fixed test set with a score, so a change to a prompt, a skill or a model becomes a measured decision rather than a feeling. The hard part isn't running it. It's choosing what to score, because the metric decides the conclusion. In GIS terms it's accuracy assessment: a land-cover map with 90% overall accuracy can still miss most of the wetlands, and if wetlands are what you care about, overall accuracy is the wrong number. To go further, Hamel Husain's essay "Your AI Product Needs Evals" is a good practical start.
