---
title: Having the skill wasn't enough
date: 2026-11-28
summary: >-
  Tobler's first printed map went out with the wrong grid labels, two days after
  I'd built its geodetic skills and tooling. Why the skills missed it, and where
  the rules that must never break should live instead.
kind: field note
draft: false
---
Geodetic integrity was meant to be the one thing Tobler got right.

On 28 November Tobler drew its first printed map sheet. An A3 heritage map for a battery storage site near Culham, south of Oxford. It had a title block, scale bar, north arrow, legend and balance. It looked like the real thing. But the coordinates were wrong...

I'd spent the last two days building a pair of geodetic integrity skills and a whole host of tooling for working with coordinates, so why did this bug creep in now? Rather than calling the error out, I asked Claude to use its own skills and mark its own homework. Could it tell if anything was wrong? It found the problem, and then it was my turn to learn.

So the skill worked. It just hadn't been used when the map was made. Why not?

## What was wrong

Not the positions. Historic England publishes listed buildings in British National Grid and will hand them back in WGS 84. If the server skips the datum shift, everything moves about 100 metres and nothing looks wrong. Claude checked one building, Thame Lane Bridge, three ways: Historic England's own WGS 84, EPSG's standard transformation, and no shift at all. The first two agreed within a metre or two. The third was 115 m out. So the bridge was where it should be. (That 115 m is a handy test in Great Britain: a metre or two is two good transformations disagreeing, about a hundred means someone skipped the shift.)

The labels were the problem. The sheet was in UTM, with ticks reading "5724.5": kilometres with a decimal, which no map I know uses. And even tidied up, UTM numbers match nothing a UK consultant works with. Historic England gives that bridge as 452 824, 196 055 in British National Grid, and so does every planning application. UTM everywhere had been my choice, because one rule for the whole world appealed to me. On a UK planning map it's foreign.

## Why the skill didn't catch it

All the geodesy tooling we'd built faced one way: coordinates coming in. Choosing the right transformation from the EPSG registry, recording which one and how accurate it is. The coordinate skill was written the same way. It doesn't hold answers. It tells the model how to use those tools to query the registry, so the answer comes from EPSG rather than from the model's memory.

Nothing faced the other way. Labelling a map never felt like a geodesy job, so the coordinate skill was never asked to look. The printed map had its own rules, written down that morning in a cartography skill, and they carried my UTM-and-kilometres choice. The skill that could have caught it wasn't in the loop, and the rules that were in the loop were wrong.

The cartography skill was fixed by mid-morning. But the bigger lesson is that a rule which must never break can't live only in a skill. A skill is advice the model takes when it thinks to. An invariant is a condition the code checks every time. Geodatabase people know this already: a topology rule doesn't trust the editor to remember, it refuses the edit.

## Where the invariants live

It turns out they need to live in more than one place.

- **At the input.** The model never touches a coordinate. It sees names, distances and areas. Every number with a datum attached is computed by code.
- **At the decision.** Each run picks one coordinate system, once, in code: the country's own grid where it has one, UTM where it doesn't. It's written into the run record with the transformation used and its accuracy.
- **At the output.** The report, the map series and the data download all read that record. None picks its own. This was the half we'd missed.
- **Against the outside world.** Points published in both systems become unit tests, and a service's own conversion can be compared with ours at run time. That should happen every run, not only when I'm suspicious.
- **In the skills.** They still matter. They explain the choices and when to ask the person. They just aren't what stands between a bad label and a client.

## Finding them before they bite

I don't have a full answer to how you find these rules before something goes wrong. Most of ours came from something breaking, and every incident should leave a new invariant behind. Industry standards help, because they're other people's incidents written down, and geodesy has good ones. So does a pre-mortem (Gary Klein's idea: imagine it has failed, then ask why).

None of this is new to anyone who has managed survey data. Record the operation, check it against an independent source, write down what you don't know. In data management it's called lineage and reconciliation. What's new is a model in the loop that sounds confident about everything. That makes the discipline matter more.
