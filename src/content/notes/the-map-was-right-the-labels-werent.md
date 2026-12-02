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

So the skill worked. It just hadn't been used when the map was made. Why not, and what we changed, turned out to be the useful part.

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

## Why the skill didn't catch it

We'd built a fair bit of tooling for geodesy, but all of it faced the same way: coordinates coming in. Picking the right transformation from the EPSG registry, recording which one was used and how accurate it is. The coordinate skill was written the same way. It doesn't hold answers. It tells the model how to use those tools to ask the registry, so the answer comes from EPSG rather than from the model's memory.

Nothing faced the other way. Labelling a map sheet never felt like a geodesy job, so the coordinate skill was never asked to look at it. The printed map had its own rules, first written down that morning in a cartography skill, and they carried my own choice: UTM everywhere, grid labelled in kilometres.

So the skill that could have caught it wasn't in the loop, and the rules that were in the loop were wrong. When I did ask, the coordinate skill went to the registry, checked the positions, and found the problem.

The cartography skill was fixed by mid-morning. But the better lesson is that a rule which must never break can't live only in a skill. A skill is advice. The model takes it when it thinks to. An invariant is a condition the code checks every time, whether anyone thinks to or not. Geodatabase people already know this one: a topology rule or an attribute domain doesn't trust the editor to remember, it refuses the edit.

## Where the invariants live

Geodetic integrity isn't something you can ask a language model to have. It has to come from how the system is put together, and it turns out the rules need to live in more than one place.

**At the input. The model never touches a coordinate.** It sees names, distances and areas. Every number with a datum attached is computed by code.

**At the decision. Every geodetic choice is made once, in one place.** One module chooses transformations from the EPSG registry. Another chooses the coordinate system a map is shown in, from a small table of national grids. Both write what they did into the run record. "One coordinate system per run" is now enforced there.

**At the output. Nothing picks its own.** The report, the map series and the data download all read that one record. This is the half we'd missed.

**Against the outside world.** Known points published in both systems become unit tests. At run time, a service's own conversion can be compared with ours, and anything far apart gets flagged. That's how the Culham check started, and it should run every time, not only when I happen to be suspicious.

**In the skill.** The skill still matters. It explains the choices: when to ask the person, which grid a country uses, why there are no grid lines. It just isn't the thing standing between a bad label and a client.

## Finding them before they bite

The awkward question is how you find these rules before a map goes out wrong. I don't have a full answer. Most of the ones we have came from something breaking, and I suspect that's normal: every incident should leave a new invariant behind, so the same mistake can't happen twice.

A few things seem to help get ahead of it. Industry standards are other people's incidents written down, and geodesy has good ones. A pre-mortem (Gary Klein's idea: imagine the project has failed, then ask why) turns up failures nobody raises in a planning meeting. And stating rules as properties rather than examples, such as "a point transformed there and back lands within a metre", lets tests try thousands of cases you'd never pick by hand.

None of this is new to anyone who has managed survey data. Record the operation, check it against an independent source, write down what you don't know. In data management it's called lineage and reconciliation. What's new is having a model in the loop that sounds confident about everything. That makes the discipline matter more.
