---
title: A screening skill that made the model worse
date: 2026-12-02
summary: Big projects are more often held up by land, people and wildlife than by engineering, and much of that risk shows on a map. Rob wrote down how a GIS analyst screens for it, gave the method to Claude and tested it on 45 real IFC projects. Version one made Claude worse. Version two halved the risks it missed.
kind: experiment
map: ntr
draft: false
evidence:
  - https://pmc.ncbi.nlm.nih.gov/articles/PMC4040549/
  - https://www.clarku.edu/news/?p=16491
  - /ntr-lab/lab-writeup.md
  - /ntr-lab/skills/ntr-screening-ifc/SKILL.md
  - /ntr-lab/README.md
  - /ntr-lab/eval/runs/v2-test/summary.json
watch:
  - title: Carrying Out Error Analysis
    channel: DeepLearningAI (Andrew Ng)
    url: https://www.youtube.com/watch?v=JoAxZsdw_3w
    why: Andrew Ng on sorting a model's mistakes by type and counting them before deciding what to fix. It predates large language models, but it is the same habit that traced most of version one's misses to two rules.
---

When a big mine or dam runs late, the cause is often outside the engineering. A study of 50 mining projects, published in the Proceedings of the National Academy of Sciences in 2014, found that the most common cost of conflict with local communities was lost production from delays. For a world-class mine with a capital budget of $3bn–5bn, interviewees put it at roughly $20m a week.

The energy industry calls these non-technical risks (NTR): land, livelihoods, wildlife, Indigenous rights and heritage. Much of it shows on a map before anything is built: homes inside the planned footprint, a protected wetland downstream, graves inside the fence line. Screening for it is everyday GIS work. An analyst pulls the layers together, measures distances and gives the opportunity manager a list of things to worry about while changing course is still cheap.

That makes it a good test for AI. Rob wrote down how an analyst does the job, gave it to Claude, and measured whether it helped. The first version made Claude worse.

## Why AI needs a method

Given tools that query OpenStreetMap, Claude will find the villages and rivers near a point and say something sensible about them. What it lacks is the analyst's method: which footprint to assume for a hydro scheme, which distances matter, and when a blank map means nothing at all. In Claude's terms a skill is that method, written in plain English and loaded alongside the tools when the task calls for it. The question was whether it earned its place.

## The test

The International Finance Corporation (IFC), the World Bank Group's private-sector lender, publishes an environmental and social review for each project it finances, saying which of its eight Performance Standards (PS) apply. Rob picked 45 projects (12 mines, 10 thermal plants, 8 hydro, 8 solar, 6 wind and a terminal) and checked every location against satellite imagery. Four standards depend mostly on location, and those were scored: land and resettlement (PS5), biodiversity (PS6), Indigenous Peoples (PS7) and cultural heritage (PS8).

Claude got the coordinates, country, asset type and a rough footprint, never the project name. Its tools looked up OpenStreetMap, threatened species records and Wikidata, all frozen as snapshots so every run saw the same data. The model was Haiku, Anthropic's small, cheap one. There were four set-ups: distance rules in code with no AI, Claude with the tools but no skill, Claude with the skill, and the skill plus web search.

## What went wrong

Version one turned the method into distance rules. Settlement on site meant high land risk. Within a kilometre, medium. Site inside industrial land, low.

On land, the standard IFC applied to 28 of the 45 projects, agreement with IFC fell from 62% without the skill to 51% with it. And Claude without the skill had reached 62% by saying yes on every site. Version one did worse than a blanket yes.

Two of the rules caused most of it. The first was hindsight. Today's OpenStreetMap shows many of these projects as built, so at Thar, Riau and Elengy the plant itself was mapped as industrial land. The rule saw "site inside industrial land" and called the risk low. The map was describing the answer.

The second was the rule doing exactly what it was told. At Mocuba, Manatuto, Mazar and Rincon, Claude wrote that grazing and customary land use couldn't be ruled out, then rated land risk low anyway, because nothing was settled within a kilometre. IFC applied the land standard to all four. The model had the right instinct and the rule overrode it.

Claude already had reasonable instincts about these sites. Hard thresholds replaced them with cruder ones.

## What went into version two

The fix started with the job rather than the scores. A GIS analyst doing screening isn't trying to predict what a lender will decide. They flag anything that might be a risk, a concern or a cause of delay, and the opportunity manager decides what to do about it. Missing a risk costs far more than flagging one that turns out not to matter. "When in doubt, flag it and say the evidence is weak" went into the skill almost word for word.

The rest reads like an analyst's notes:

- **Footprints.** Given only a point, assume one by asset type: 0.5 km for a thermal plant, 1 km for solar, 3 km for wind or a mine, 5 km for hydro, because a reservoir and the dried-out reach below a dam run along the river.
- **Distances.** Measured from the footprint edge, in bands that follow how impacts travel: within 1 km for construction, 1–5 km for noise, dust, traffic and incoming workers, 5–20 km for context.
- **Blank maps.** A layer that wasn't checked is a data gap, not an absence. Dry or forested land with nothing mapped gets a low-confidence flag for grazing or customary use, since maps rarely show it.
- **Industrial land.** It may be the project itself, already built. It lowers the risk only inside an established estate or port with other occupiers, or for an expansion or refinancing.
- **Graves.** Graves, cemeteries or shrines inside the footprint are flagged on their own, because they usually mean relocation, which is very sensitive.
- **Neighbours.** Schools, hospitals and clinics count as sensitive receptors.
- **Known gaps.** Key Biodiversity Areas are always listed as not checked, because their boundaries are only available commercially.

Each flag carries its evidence (feature, distance, source) and a confidence level. Each rule gives a one-line reason from IFC guidance or field practice, and none was added to fix a particular site. The measure changed too: for each standard IFC applied, did at least one flag point to it, and how much of the evidence Claude cited traced back to what the tools returned?

## Version two on unseen sites

The sites were split: 25 for developing the skill, 20 held back and scored once at the end. Across those 20, with two runs each, there were 76 IFC "yes" calls to catch.

- Without the skill, Claude missed 13. With it, 6.
- With the skill it caught every Indigenous Peoples case and 90% of the heritage ones, against 75% and 70% without.
- 92% of the evidence it cited traced to what the tools returned, against 84%.

The price was about one more flag per site. On plain agreement with IFC's yes or no calls, the two were level; had that been the only number, the skill would have looked pointless. The whole study cost about $8 in API fees, and a site screened without web search costs under a cent.

Web search found the project anyway. IFC and other development-finance sites were blocked, but news stories and company pages gave the game away in 54 of 90 runs. A blind test with web search isn't blind.

## The limits

Forty-five sites is a small set, and only two held-back sites had an Indigenous Peoples case, so "every case" there means little. IFC's decisions rest on field surveys and project design as well as location, so matching them was never the aim. A point and a radius misses linear assets: one site's Indigenous Peoples case came from a 40 km pipeline. And this was Haiku only; a bigger model might need the skill less, or use it better.

## For the engineers

- **Rules in a skill can override a good prior.** Version two gives the model reasons rather than thresholds, asks for evidence, and leaves the judgement with it.
- **Agreement hid the difference.** Cohen's kappa, which corrects for agreeing by chance, showed the no-skill arm's blanket "yes" for what it was. Recall of the risks the analyst must not miss, plus evidence traceability, showed what the skill added.
- **Freeze the inputs, save every trace.** Every run can be rescored without calling the API again, which is how the measure could change after the fact.
- **Leakage.** Web search turned a blind test into an open-book one, the same problem as test data leaking into training.

The [results](/ntr-lab/lab-results.html), the [agent with the skill switchable on and off](/ntr-lab/lab.html), the [skill itself](/ntr-lab/skills/ntr-screening-ifc/SKILL.md) and the [full write-up](/ntr-lab/lab-writeup.md) are all here, with every run's trace.

## Worth knowing: evals

An eval is a fixed test set with a score, so a change to a prompt, a skill or a model becomes a measured decision rather than a feeling. The hard part is choosing what to score, because the metric decides the conclusion. In GIS terms it's accuracy assessment: a land-cover map with 90% overall accuracy can still miss most of the wetlands, and if wetlands are what you care about, overall accuracy is the wrong number. To go further, Hamel Husain's essay "Your AI Product Needs Evals" is a good practical start.
