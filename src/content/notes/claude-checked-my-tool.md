---
title: Claude checked Tobler's work and found two mistakes
date: 2026-12-05
summary: >-
  Rob gave Claude a wind farm boundary and asked it to screen the site with Tobler. Using its own code
  alongside Tobler's tools, it found that his boundary wasn't the published one, and that Tobler's copy of the
  published one was 11% too small.
kind: field note
draft: true
evidence:
  - "pushpingeo/tobler/docs/decisions.md#5 Dec 2026 (~15:20)"
  - "pushpingeo/tobler/docs/decisions.md#5 Dec 2026 (~16:30)"
  - /images/notes/garvary-boundary-comparison.png
  - /images/notes/garvary-constraints-vs-boundaries.png
---
On a Saturday in December, Rob asked Claude for a GIS analysis of the Garvary wind farm in Sutherland, the kind that supports an environmental impact assessment. Tobler, the screening tool he's building, was connected to claude.ai as an MCP server (Model Context Protocol, a standard way to plug a tool into an AI app), so Claude could find the site, run Tobler's constraints screen and read back the results.

Before the screen ran, Claude pointed out two things. The boundary Rob had uploaded wasn't the outline NatureScot publishes for the scheme. And Tobler's own copy of NatureScot's outline wasn't the outline NatureScot publishes either.

## What happened

Tobler found the scheme first, in NatureScot's Onshore Windfarm Proposals layer, and built a site from it: 14.2 km². Rob then gave Claude his own red line, a GeoJSON file, and asked how the two compared. Claude had Tobler read the file, but it also downloaded NatureScot's outline itself and worked out the overlap in British National Grid with its own code.

| | Area |
|---|---|
| Rob's red line | 18.4 km² |
| NatureScot's outline, from the source | 16.0 km² |
| Tobler's copy of NatureScot's outline | 14.2 km² |
| Shared by the red line and NatureScot's | 15.3 km² |

![Rob's red line against NatureScot's outline](/images/notes/garvary-boundary-comparison.png)

The main difference was a strip along the eastern side, about 2.6 km², which Claude judged too big and too regular to be a digitising error. It also mentioned, in passing, that Tobler's copy of the outline was simplified.

Then it ran the screen on Rob's boundary. The screen found the Strath Carnaig and Strath Fleet Moors Special Protection Area (SPA), which is also a Site of Special Scientific Interest (SSSI), on 2% of the site. Rob asked whether that overlap fell inside the eastern strip. Tobler can't answer that, so Claude fetched the SPA and SSSI layers, and the Scottish Environment Protection Agency's flood maps, itself and found that all 41.9 ha of the SPA overlap was in the strip, and so was about half the flood zone. It suggested the published outline had been pulled back from the SPA on purpose, and that the red line might be an earlier or wider boundary. Rob checked in QGIS. NatureScot's outline is as Claude found it, and the red line is the odd one out.

![Where the SPA/SSSI and flood zones fall](/images/notes/garvary-constraints-vs-boundaries.png)

## What was wrong with Tobler

Tobler doesn't fetch NatureScot's data directly. It goes through a catalogue of public map services, which asks each service for features inside a search box. For ArcGIS services the catalogue sets `maxAllowableOffset` to a thousandth of the box's width. That's sensible for drawing: over a box the size of Scotland nobody needs every vertex. But Garvary had been found by searching all of Scotland, so its outline came back with 5 vertices, and Tobler built the site from that.

The catalogue does say geometry is "simplified to suit the area". Tobler never allowed for it. Any GIS person knows this one: generalisation belongs to the scale you asked at, and a shape generalised for display isn't fit for measuring. A display decision had leaked into a measurement, and nothing in the site record said so.

When Tobler builds a site from a catalogue result, it now asks for that one feature again over its own extent. Garvary comes back with 43 vertices and 15.94 km², against NatureScot's 16.02, and the site record keeps the vertex count and area before and after.

The same rule was simplifying the constraint layers too, because each check asks for its layer over the site plus however far that check looks. The SPA check looks out to 20 km and the SSSI check to 5 km, so the same Strath Carnaig boundary was measured twice in one run: 2.42% of the site as an SPA and 2.29% as an SSSI. Both rounded to "2%", so nobody would have noticed. Tobler now fetches anything within 2 km of the site again over a small box. Both checks now say 2.28%, which matches Claude's own 41.9 ha of 18.4 km².

On the eight sites Tobler is evaluated against, the same fix moved near distances by 10 to 90 m, and one boundary that is an SPA, a Special Area of Conservation and a Ramsar site at once, measured at 1.08% as one and 0.80% as the others, is now 0.80% throughout. Nothing the evaluation checks for was lost.

## Why it was a surprise

Rob had been treating the host model as a front end. Tobler does the geometry in code, and its instructions tell the model never to work out distances or areas itself, for good reason: models are unreliable at geometry done in their heads.

This time the host had its own code and its own access to the source, and it used them to check Tobler's inputs. It was right on both counts, and it said plainly which figures were its own and which were Tobler's. What stays with a tool like Tobler, then, is the part one session can't give: checks that run the same way every time, provenance written down with every figure, and a record someone else can audit later. Claude's overlap figures were correct, but nothing records how they were made.

## The limits

This was one site and one conversation. Claude's own figures came from a script in that session, with no saved record of the method or the data, and only the two outlines have been checked by hand, not the flood or SPA areas. A model with code and web access won't always reach for the source, and there's no measure yet of how often it does.

## For the engineers

- **Tool descriptions are part of the contract.** The catalogue's tool said its geometry was simplified. The calling code didn't act on it. When one agent's tool feeds another's, read the small print as if a person wrote it, because it's the only spec there is.
- **Record the parameters that change answers.** The fix stores vertex counts and areas before and after the refetch. That's provenance at the level where a bug would show.
- **A host with code execution can be your tester.** Giving the model a sandbox and source access turned it from a reader of Tobler's output into an independent check on it, for one session at least.

## Worth knowing: MCP

The Model Context Protocol is a standard way to plug a tool into an AI app, so the same Tobler server works in claude.ai, in Claude's API and in other hosts without rewriting. The host model decides when to call the tool and what to do with the answer, which is why it can also decide to go and check. Think of it like the Open Geospatial Consortium's web map standards: publish once to a standard, and any compliant client can use it. Anthropic's MCP documentation has a quickstart for building a small server.
