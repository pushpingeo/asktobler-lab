---
title: Two reservoirs counted as one
date: 2026-12-07
summary: >-
  A small mismatch on a map led to a bigger finding: Tobler had six different
  ways of deciding when two features are the same thing. What vibe coding
  speeds up, and what it doesn't.
kind: field note
draft: false
evidence:
  - "pushpingeo/tobler/docs/decisions.md#4 Dec: one reservoir on the map, another on the card"
  - "pushpingeo/tobler/docs/decisions.md#5 Dec 2026 (~11:20): two parallel lines are two things; \"in all\"; the non-commercial reason as a fact (faults 56, 59, 57; Claude, gated)"
  - "pushpingeo/tobler/js/checks.js"
  - "When are two features the same thing? Tobler stand-down review, 7 Dec 2026 (not public)"
  - "pushpingeo/tobler/docs/conceptual-model.md"
  - "pushpingeo/tobler/docs/decisions.md#7 Dec 2026 (~08:00): configuration step (b), machine-made NL and AU drafts"
---
On 4 December Rob noticed that a Tobler map and the card beside it disagreed about the nearest pond: 90 m on the map, 110 m on the card. Claude traced it to a rule that counted two features as one if they shared a name and sat at a similar distance from the site. In OpenStreetMap an unnamed pond is simply called "Pond", so separate ponds were being merged. The rule was fixed.

The next day the same thing happened in Sutherland. Two unnamed 132 kV power lines, both called "Power line (132 kV)", were joined into one by a different piece of code. That was fixed too. On 7 December a test run near Nieuwkoop in the Netherlands reported "16 within 5 km" for a nature network, a number that was neither a count of parcels nor a count of sites. The same fault, a third time.

## The stand-down

Rob stopped building and asked for a review. Instead of a third fix, Claude read the code, not the decision log, and asked one question everywhere: where does Tobler decide that two features are one thing?

It found six places, each deciding in its own way, three of them by name. The two earlier fixes had each patched one place for one source. The rule doing most of the damage still treated a layer's title as a feature's name when it had none, and compared ID codes from different registers as if they belonged to one numbering scheme. A throwaway test showed it going wrong in both directions: five separate parcels counted as two, and one designated site in two parts counted as two sites.

Below that was a question the code never asked: is this layer a list of things at all? A nature network is a web of parcels, and residential land is a coverage. Count them and the number means nothing, however carefully duplicates are removed.

None of this showed up as an error. Tobler's replay gate, which re-runs eight test sites before a change goes live, passed throughout, because it checks that the important facts surface, not that the counts are right.

## Fast code, slow thinking

Tobler is vibe coded, in Andrej Karpathy's sense of the term: Rob describes what he wants and judges what comes back, and Claude writes the code. In three weeks that has produced about 18,000 lines of JavaScript and a decision log of 233 entries. Each decision was reasonable when it was made. The one nobody made was the decision underneath them: what counts as the same thing in Tobler. So each part of the code answered it locally, as the need came up.

GIS people know this question well. It is what data models, feature identifiers and topology rules are for, and it is usually settled early, because everything downstream depends on it. Vibe coding did not remove the need for that thinking. It let the code run three weeks ahead of it. Each fix was small; seeing that they were all fixes for one missing decision took a stop and a deliberate read.

Rob has since agreed a single identity module, with four rules for when two features are one thing, and each layer will say whether it holds things to count, a network or lines. None of it is built yet.

## What's next

Rob's answer to missing architecture has been to ask for it. A conceptual model of Tobler was agreed in outline on 23 November, and on 6 December he asked for a figure mapping each part onto classic GIS operations. A check is mostly a select by location within a distance; the distance bands are a multiple ring buffer; the developable area is buffer and erase. The figure also marks where Tobler departs from the classic model on purpose: a search reach is not a protection buffer, and a service that fails is "not checked", not an empty selection.

That is the tension Rob sees. In his words, Tobler is smashing together the best part of fifty years of GIS theory, a model for spatial data with solid foundations, with checks and rules, and now with layers that declare whether their features should be counted at all. He thinks the checks are powerful. Whether they hold up as Tobler starts drafting its own configuration (the first machine-made drafts for the Netherlands and Australia were written on 7 December) he doesn't know. The risk he names is drift: the code moving away from the model faster than anyone notices, as it did here.

## The limits

Three faults, all in counts. Only one concept, identity, has been reviewed this way, and other parts of Tobler may have the same problem. Whether a conceptual model and one identity module are enough to stop the drift is untested.

## Worth knowing: programming as theory building

In 1985 the computer scientist Peter Naur argued that a program's real design lives in the heads of the people who built it: why each part is the way it is, and what it assumes. Code and documents hold only some of that, which is why software decays when its builders move on. Vibe coding starts where Naur's warning ends. The author of the code is a model that begins each chat without memory of the last, so the theory has to be written down, and here one piece of it, identity, had never been written anywhere. It is the same reason a geodatabase handed over without its data steward is harder to trust than its schema suggests. Naur's essay, "Programming as Theory Building", is short and worth reading.
