---
title: Claude checked my tool's work and found two mistakes
date: 2026-12-05
summary: >-
  I gave Claude a wind farm boundary and asked it to screen the site with Tobler. Working with its own code
  alongside Tobler's tools, it found that my boundary wasn't the published one, and that Tobler's copy of the
  published one was 11% too small.
kind: field note
draft: true
---
On Saturday I asked Claude for a GIS analysis of the Garvary wind farm in Sutherland, to support an EIA. I'd connected Tobler, the screening tool I've been building, to claude.ai as an MCP server, so Claude could find the site, run Tobler's constraints screen and read back the results. [Rob: which Claude model were you using?]

Before the screen ran, Claude told me two things I didn't know. The boundary I'd uploaded wasn't the outline NatureScot publishes for the scheme. And Tobler's own copy of NatureScot's outline wasn't the outline NatureScot publishes either.

## What happened

Tobler found the scheme first, in NatureScot's Onshore Windfarm Proposals layer, and built a site from it: 14.2 km². I then gave Claude my own red line, a GeoJSON, and asked how the two compared. Claude had Tobler read my file, but it also downloaded NatureScot's outline itself and worked out the overlap in British National Grid with its own code.

| | Area |
|---|---|
| My red line | 18.4 km² |
| NatureScot's outline, from the source | 16.0 km² |
| Tobler's copy of NatureScot's outline | 14.2 km² |
| Shared by my red line and NatureScot's | 15.3 km² |

![My red line against NatureScot's outline](/images/notes/garvary-boundary-comparison.png)

It said the main difference was a strip along the eastern side, about 2.6 km², "too big and too consistent to be a digitising error". It also said, in passing, that Tobler's copy of the NatureScot outline was simplified and came out at 14.2 km² rather than 16.0.

Then it ran the screen on my boundary. Every figure it quoted from Tobler matched the stored run: 22 out of 22. The screen found the Strath Carnaig and Strath Fleet Moors SPA, which is also an SSSI, on 2% of the site. I asked whether that overlap fell inside the eastern strip. Tobler can't answer that. Claude fetched the SPA, SSSI and SEPA flood layers itself and found that all 41.9 ha of the SPA overlap was in the strip, and so was about half the flood zone. NatureScot's outline stops 174 m short of the SPA. Claude suggested the published outline had been pulled back from it on purpose, and that my red line might be an earlier or wider boundary.

![Where the SPA/SSSI and flood zones fall](/images/notes/garvary-constraints-vs-boundaries.png)

I checked in QGIS. NatureScot's outline is as Claude found it, and mine is the odd one out. [Rob: where did your red line come from? The file says it was digitised by AI from a scanned sheet.]

## What was wrong with Tobler

Tobler doesn't fetch NatureScot's data directly. It goes through a catalogue of public map services, which asks each service for features inside a search box. For ArcGIS services the catalogue sets the `maxAllowableOffset` parameter to a thousandth of the box's width. That's sensible for drawing a map: over a box the size of Scotland you don't need every vertex. But Claude had found Garvary by searching all of Scotland, so the outline came back with 5 vertices, and Tobler built the site from it.

The catalogue's tool description does say geometry is "simplified to suit the area". Tobler never took that into account. Any GIS person knows this one: generalisation is a property of the scale you asked at, and a shape generalised for display isn't fit for measuring. Here a display decision had leaked into a measurement, and nothing in the site record said so.

The fix was small. When Tobler builds a site from a catalogue result, it now asks for that one feature again over its own extent. Garvary comes back with 43 vertices and 15.94 km², against NatureScot's 16.02. The site record keeps the vertex count and area before and after. The same rule was also simplifying the constraint layers in each screen, because each check asks for its layer over the site plus however far that check looks. For the SPA, which Tobler looks for out to 20 km, that meant shapes simplified by up to about 90 m. The SSSI check only looks 5 km out, so it got finer shapes. Strath Carnaig is both, on the same boundary, and the same run measured it twice: 2.42% of my site as an SPA and 2.29% as an SSSI. Both rounded to "2%", so nobody would have noticed. Tobler now fetches anything within 2 km of the site again over a small box. Both checks now say 2.28%, and so does Claude's own figure: 41.9 ha of 18.4 km².

The same thing turned up on the eight sites we evaluate against. One boundary that is an SPA, a SAC and a Ramsar site at once was measured at 1.08% of a site as one and 0.80% as the other two. It's 0.80%. Elsewhere, near distances moved by 10 to 90 m, and two goose sites went from 60 m outside a site boundary to 40 m, which Tobler counts as next to it. Nothing the evaluation checks for was lost.

## Why it surprised me

I've been treating the host model as a front end. Tobler does the geometry in code, and the instructions tell the model never to work out distances or areas itself. That rule is there for good reason: in an earlier session Claude got a grid reference wrong and took a radius for a diameter.

This time the host had its own code and its own access to the source, and it used them to check Tobler's inputs. It was right on both counts, and it said plainly which figures were its own and which were Tobler's. [Rob: in your words, "Claude was ahead of the game". What do you make of it? Where does that leave a specialist tool?]

[A possible line, if it fits what you think: the work that stays with a tool like Tobler is the part a model can't do from one session, which is checks it runs the same way every time, provenance written down with every figure, and a record someone else can audit later. Claude's overlap figures were correct, but nothing records how they were made.]

## The limits

This was one site and one conversation. Claude's own figures came from a script in that session, with no saved record of the method or the data, and I've only checked the two outlines, not its flood or SPA areas. A model with code and web access won't always reach for the source. I don't know how often it would.
