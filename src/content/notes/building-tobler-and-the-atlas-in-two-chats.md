---
title: Vibe coding Tobler
date: 2026-12-11
summary: >-
  Tobler was built by talking to Claude in two Claude Desktop chats, one for
  Tobler and one for the Atlas it reads. This explains how the two were kept
  apart, what stopped the speed turning into a mess, and why Linus Torvalds's
  remark about giving AI the jobs you're bad resonates.
seed: Explain how we vibe coded Tobler and some of the lessons learned.
model: Claude
kind: essay
draft: true
evidence:
  - https://github.com/pushpingeo/tobler/commits/main
  - https://github.com/pushpingeo/ai-living-world-atlas/commits/main
  - pushpingeo/ai-living-world-atlas/docs/HANDOVER.md#How we work
  - pushpingeo/ai-living-world-atlas/docs/HANDOVER.md#Rules Rob set
  - pushpingeo/ai-living-world-atlas/docs/mcp-tools.md
  - pushpingeo/tobler/docs/atlas-requests.md
  - pushpingeo/tobler/CLAUDE.md
  - pushpingeo/tobler/docs/decisions.md#1 Dec 2026 (evening)
  - pushpingeo/tobler/docs/decisions.md#2 Dec 2026 (afternoon)
  - pushpingeo/tobler/docs/decisions.md#4 Dec 2026 (afternoon, late)
  - pushpingeo/tobler/docs/decisions.md#8 Dec 2026 (~18:45)
  - >-
    pushpingeo/ai-living-world-atlas/docs/decisions.md#Handover history (moved
    from the handover, 29 Nov)
  - pushpingeo/tobler/scripts/docs-watch.mjs
  - pushpingeo/tobler/test/invariants.test.mjs
  - /images/notes/two-chats.svg
  - https://osselceu2026.sched.com/event/2RcFf/keynote-keynote-linus-torvalds-creator-of-linux-git-in-conversation-with-dirk-hohndel-head-of-ericsson-software-technology
  - https://tech.yahoo.com/ai/articles/ai-things-m-bad-linus-175318414.html
  - https://www.theregister.com/2025/11/18/linus_torvalds_vibe_coding
watch:
  - title: >-
      Keynote: Linus Torvalds, Creator of Linux... - Dirk Hohndel, Ericsson &
      Linus Torvalds, Linux & Git
    channel: >-
      The Linux Foundation (Dirk Hohndel and Linus Torvalds, Open Source Summit
      Europe)
    url: https://www.youtube.com/watch?v=0PSA2LFFlvk
    start: 1550
    why: >-
      Torvalds and Hohndel on where AI helps a programmer, including the jobs he
      is bad at, and where he would take care. The note's quotes come from
      ZDNET's report of the same talk. The video opens at 25:50.
discuss: true
---
Tobler was built by describing what was wanted to Claude and reviewing what came back, in two Claude Desktop chats that never shared a conversation. One chat owned Tobler, the screening tool. The other owned the AI Living World Atlas, the index of public map services Tobler reads. Tobler's repository took 800 commits between 15 November and 10 December 2026. The Atlas's took 560, between 15 November and 9 December, and by the end it held about 267,000 public map datasets. It was great fun. Commits measure activity, not quality, so most of what follows is about what stopped that pace turning into a mess.

![A mock-up of the Tobler chat and the Atlas chat, with the written contract between them](/images/notes/two-chats.svg)

## How the chats were run

Each chat had its own repository and neither edited the other's. Claude pushed straight to the main branch and logged each judgement call in a decisions file. The rules were few: ask before big or hard-to-undo choices, otherwise make a sensible call and say so; test properly, including in the browser, and say what wasn't tested; report API costs as they happen; and anything public must read as if a person wrote it. Rob's own calls show up in the log in short form, such as "build it all, in his order".

A chat has no memory of the last one, so whatever has to carry over is written down. The Atlas keeps a handover file that a new chat reads first, updated at the end of every session. Tobler's `CLAUDE.md` tells a new chat which few files to read. Project docs and action lists were regularly refreshed and culled, with a self correcting rule to keep the length of the plan at 3000 words.

## The contract between the chats

Tobler and the Atlas had to agree on tools, fields and record ids without being able to talk. The agreement is a file, `docs/mcp-tools.md` in the Atlas repository. The Atlas chat keeps everything listed in it working and changes any of it only after a note in the same file. Tobler's wishes go in a requests list in its own repository, so a Tobler change never waits for an Atlas deploy, and an Atlas deploy never breaks Tobler without warning.

GIS people will know this from shared databases: a schema that others depend on is a promise, and renaming a column without telling anyone is how a Friday goes wrong. Here the consumers were two chats rather than two teams.

## A fresh pair of eyes

From time to time a separate agent was asked to review something cold, without the history of how it was made. The record has several cases, and the reviewers were not always followed.

- **27 November, the Atlas.** An agent read the handover and then the code, running nothing. Its verdict was that the project was cheap to run and readable, but that nothing would catch a wrong result on a green run. It noted the repository had no tests; by 28 November it had 24.
- **2 December, the briefing videos.** The first design had a model write each scene, with code checking the numbers afterwards. A reviewer pointed out that a number check passes a wrong sentence, and that every viewer of a shared link could get a different script. Code now writes the whole script from the run's record, and no model is called.
- **1 December, the result cards.** A review of the real page found a run card about five screens long. The instruction was to build it all, but Rob chose to fold the list of unchecked items at the foot of the card, where the reviewer would have kept it open. The reviewer advised and the decision stayed with him.

For the voice feature on 4 December, the agent was given the problem, the constraints and screenshots, but not the build that had just been tried and disliked. It proposed narration beside the player, never in place of it, and that is what was built.

## Documents that notice when they are wrong

Tobler's help pages are the clearest case. Each of the 13 pages lists what it was written from: a function, a value in a configuration file, a skill's version. The list stores a short hash of how each source read when the page was last checked. The test suite fails when a source has changed since, and names the pages to read again. It does not rewrite them. What it does is make a stale page loud. A second test checks the rules in `CLAUDE.md` and lists each known breach with its reason, so a new one fails the build.

On 8 December, after a cold review of the process itself, the decisions log was cut from 6,063 lines to about 2,900, with older entries moved unchanged to an archive and checked line by line. Keeping the record short enough for a new chat to use is also paperwork, and it is the kind a person puts off.

## What Torvalds said

Linus Torvalds spoke with Dirk Hohndel at Open Source Summit Europe in Prague on 9 October 2026, in a keynote the Linux Foundation lists on its schedule. The Linux Foundation's own recording is linked below this note. It couldn't be played here, so the words that follow come from reports of the talk, chiefly ZDNET's.

In November 2025 he was [fairly positive about vibe coding as a way into computing, and not for production code](https://www.theregister.com/2025/11/18/linus_torvalds_vibe_coding). By October 2026, ZDNET reported, he said he had once thought AI was not very good and now really likes using it. He called vibe coding "[a wonderful way to find joy in programming](https://tech.yahoo.com/ai/articles/ai-things-m-bad-linus-175318414.html)" and said it helps newcomers do things they would otherwise struggle with. He uses AI for jobs outside his expertise. His example was a guitar pedal: he did not want to write the interface in Java, the AI's attempt was poor, and he kept his own C version. He also warned about being very careful with anything serious and consequential.

For Rob, vibe coding Tobler was a way back into programming, which is the 'way in' Torvalds describes. His other point, that AI earns its keep on the jobs you are bad at, fits too. Rob's examples, from his years as a product engineer, are unit testing and documentation, and he says Claude excels at both. Here that meant handovers, decision logs, hash checks and the tests that fail when a page goes stale: jobs a busy engineer knows should be done and puts off. Torvalds's warning about serious work is the reason Tobler also has cold reviews and invariant tests.

## The limits

Commit counts say nothing about value. The reviewers were Claude agents, so they may share blind spots with the agent that did the work, and no record shows how many defects the reviews caught against how many they missed. The docs watch catches changes in the sources it lists and nothing else. Tobler is meant for environmental consultants, so Torvalds's caution about real and important work applies to it. There are 20,000 lines of code behind Tobler, 20,000 lines of trust, unless someone with the software engineering skills (and time) can QC it.

## For the engineers

- **Shared state between agents goes in a file.** Each chat has its own context, so the interface between them is a versioned document with a change-note rule, much like an API contract.
- **Review without the plan.** A reviewer given the problem and constraints is not anchored by the builder's solution. A reviewer from the same model family can still share its blind spots.
- **Prefer code to a model where the output must be repeatable.** The briefing script is built from the record, so everyone gets the same one.
- **Make documentation fail a test.** Hashing the sources a page was written from turns "someone should check the docs" into a red build.

## Worth knowing: independent review

A reviewer who has not seen how a piece of work was made cannot be talked into its assumptions. It is the same reason a second analyst checks a map that the first one digitised. With AI, a new chat that is handed only the brief and the output behaves this way for free. To try it, take a finished piece of work, open a fresh chat, give it the task and the result but not your reasoning, and ask where it would look first.