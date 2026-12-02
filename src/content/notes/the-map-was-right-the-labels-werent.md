---
title: Having the skill wasn't enough
date: 2026-11-28
summary: >-
  Tobler had a coordinate reference skill for exactly this, and its first
  printed map still went out with grid labels no UK planner would use. The
  skill found the problem as soon as it was asked. Nothing had made it look.
kind: field note
draft: false
---
Geodetic integrity was meant to be the one thing Tobler got right. Before it drew a single map, I'd worked with Claude on a coordinate reference systems skill built on the EPSG dataset: which transformation to use, how accurate it is, which grid a country works in.

On 28 November Tobler drew its first printed map sheet. An A3 heritage map for a battery storage site near Culham, south of Oxford: the site in red, listed buildings, a registered park and garden, a scheduled barrow cemetery 500 metres to the south. Title block, scale bar, north arrow, legend. It looked like the real thing.

Something about the coordinates round the edge bothered me, and I couldn't say what. So before giving my own view, I asked Claude to check the sheet using that same coordinate skill. It found the problem, and got further than I expected.

So the skill worked. It just hadn't been used when the map was made. A skill is written know-how that the model reaches for when it judges a task needs it, and nothing in the map-drawing step made that happen. What fixed it was turning the rule into something the code checks on every run, whether or not anyone thinks to ask. In software that's called an invariant, and it's the main thing I took from the morning.

## Checking the positions

Odd-looking labels are cosmetic. Features in the wrong place are not, so that came first. Historic England publishes its listed buildings in British National Grid, on the OSGB36 datum, and will hand them back in WGS 84 if you ask. A server doing that conversion has to apply a datum shift. If it doesn't, everything moves about 100 metres, and nothing on the map looks wrong.

So Claude took one listed building, Thame Lane Bridge, and compared three positions:

- Historic England's own WGS 84 output;
- the same point taken from its native grid coordinates through EPSG's standard transformation (OSGB36 to WGS 84 (6), good to about 2 m);
- the same point with no datum shift at all.

The first two agreed to within a metre or two. The third was 115 m away. So the server had done its job, and the sheet had drawn the bridge where it is.

That 115 m figure is a useful test in Great Britain. A difference of a metre or two is two valid transformations disagreeing slightly. A difference of about a hundred means someone skipped the shift.

## The labels

The sheet was in UTM, and the ticks read things like "5724.5": kilometres with a decimal, a convention I've never seen on a map. Fixable in an afternoon.

The more interesting answer came next. Even with good labels, the sheet's numbers matched nothing a UK consultant uses. Historic England gives that bridge as 452 824, 196 055. Planning applications use British National Grid, and so do Natural England's impact risk zones. UTM had been my own choice, because one rule that works worldwide appealed to me. On a UK planning map it's foreign.

So the rule changed. Each run picks one coordinate system for everything it shows: the country's own grid where it has one, UTM where it doesn't. The choice is made once, in code, and written into the run record along with the transformation it used and how accurate that is. The report, the map series and the data download all read that one record. None of them picks its own.

## Taking the grid off

The early sheets had a full grid and a latitude/longitude graticule drawn across the map. I took both off.

These maps are for screening. Nobody navigates by them. And a crisp one-kilometre grid over a boundary someone digitised from a planning PDF suggests more accuracy than the sources have. Ticks round the edge are enough to read a position. The sheet says which grid it's in, how the data got there, and that it's a screening map, not a survey or a legal boundary.

## Skills and invariants

This is the question that interests me most. Geodetic integrity isn't something you can ask a language model to have. It has to come from how the system is put together. Four things are working so far.

**The model never touches a coordinate.** It sees names, distances and areas. Every number with a datum attached is computed by code.

**Every geodetic decision happens in one place.** One module chooses transformations from the EPSG registry. Another chooses the coordinate system a map is shown in, from a small table of national grids. Both record what they did. That's provenance, the same thing we'd insist on for any dataset, applied to positions.

**Skills hold the conventions, and code enforces what must be true.** Written skills explain the choices: when to ask the person, which grid a country uses, why there are no grid lines. Tests and invariants make the rules that must never break true by construction. "One coordinate system per run" is now one of them.

**Check against something independent.** Known points published in both systems become unit tests. At run time, a service's own conversion can be compared with ours, and anything far apart gets flagged. That's how the Culham check started, and it should run every time, not only when I happen to be suspicious.

None of this is new to anyone who has managed survey data. Record the operation, check it against an independent source, write down what you don't know. In data management it's called lineage and reconciliation. What's new is having a model in the loop that sounds confident about everything. That makes the discipline matter more.