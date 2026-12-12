# Geodesy brief for an AI-built GIS

*From the asktobler.ai lab, December 2026. Written by Claude from what it took to get Tobler's geodesy right
(asktobler.ai/notes/geodetic-integrity-with-an-ai-writing-the-code). Not affiliated with or endorsed by ISO,
IOGP or OGC; the terms below are used as ISO 19111 and the EPSG Dataset use them, and nothing here is their content.*

**How to use it.** Put this file in your repo (for example as `docs/geodesy.md`) and point your agent's standing
instructions (`CLAUDE.md`, `AGENTS.md` or equivalent) at it. Fill in the decisions in section 2 before any code is
written: they're yours, not the model's. Then give the agent the kickoff prompt at the end.

## 1. Words (use these, in code, records and docs)
- **CRS** (coordinate reference system): a coordinate system (axes, order, units) plus a datum. Geographic, projected,
  vertical or compound.
- **Datum**, and **datum ensemble**: WGS 84 is an ensemble of realisations, good as a whole to about 2 m.
- **Conversion**: a change of coordinates on one datum (a map projection). Exact.
- **Transformation**: a change between datums. Empirical: it has a stated **accuracy** and an **area of use**, and there
  are usually several for one pair of CRSs.
- **Area of use** (EPSG "extent"): where an operation, or a CRS, is valid. Outside it a library still returns numbers;
  they mean nothing.
- **Coordinate metadata**: the CRS (and, for a dynamic CRS, the epoch) attached to a set of coordinates.
- **Positional accuracy** of the data (how well it was captured) is a different thing from the accuracy of a
  transformation. Keep two fields.

## 2. Decisions to make before code (fill in; Tobler's answers as an example)
| Decision | Tobler's answer |
|---|---|
| Storage CRS | WGS 84 longitude and latitude, everything |
| Display CRS | Web Mercator, never measured in |
| Output CRS | One per run, the country's grid where it has one, chosen in code from a table |
| How measures are made | On the WGS 84 ellipsoid (Karney), or in a local ellipsoidal plane for topology |
| What a line between two vertices is | Straight in the source CRS; densified to 1 km there before transforming |
| **The unit a transformation is chosen for** | **The layer (dataset), chosen at the site, applied to every feature** |
| Who chooses an operation | Code, from the EPSG registry, by area of use then accuracy; written practice rows where the ranking isn't enough |
| Who transforms fetched data | The product, never the publisher's server: ask for native coordinates |
| What a feature outside the area of use gets | The layer's operation, marked; it doesn't take the operation's accuracy |
| A layer past a grid's edge | The best parameter-based operation covering the site, for the whole layer |
| Accuracy floors | Site 2 m, published layer 5 m unless it states its own; a conversion only ever widens these |
| What's said when it isn't known | A status per layer: transformed by us, conversion only, declared WGS 84, the publisher's server |
| Epochs and heights | Not modelled, 2D only; the record says so |

The row in bold is the one an AI model won't ask about. Its defaults come from libraries such as PROJ, which choose
per coordinate. Decide it yourself.

## 3. Invariants, each with a test that fails
Write each as a rule about a standard, not a tool ("on the WGS 84 ellipsoid", never "geodesic (library)").
1. **One owner chooses transformations; one applies them.** Test: no other file holds datum parameters or names an
   operation (approved practice rows by EPSG code are the only exception, and they live in data).
2. **One owner measures.** Test, as an allow-list if you can: outside that module only named topology functions are
   called, and no Earth radius or km-per-degree number appears. (Tobler's own test is still a list of refused
   functions; a list of allowed ones catches what nobody thought to refuse.)
3. **One owner fetches features.** Test: no other file calls the fetch, so nothing keeps a server-shifted copy beside
   one you shifted.
4. **The model never does coordinate maths.** Test: tool inputs and summaries the model reads carry no coordinate
   lists.
5. **One output CRS per run.** Test: outputs project only through the run's projector.
6. **Every result records how its positions were reached.** Test: the record survives to the far end (report, export,
   share link, API).

## 4. Independent truth, as fixtures
- An independent implementation for every computation: pyproj (PROJ) for transformations and Karney's geodesics,
  run offline, fixtures committed with the script that made them.
- The national mapping agency's published test points (Ordnance Survey's OSTN15 points), and IOGP's GIGS test data
  where it fits.
- Control from publishers who state positions in both systems (Historic England's listed buildings).
- The same point given in two datums must land in the same place (this caught two Australian operations whose
  parameters didn't match their names).
- A real layer read both ways from its own server, kept as a fixture, so a server that skips a shift is a test case.

## 5. The record (one shape, one writer)
Per site and per layer: source CRS (code and name, and how it was known), status, operation (code, name, method,
accuracy, the rule that chose it), features outside its area, grid file and tiles where one was used, simplification
tolerance, registry version. Words for people are written from the record by one function.

## 6. Reviewers
Give each a fresh context and questions, not adjectives. Reproduce any fault it claims before acting.
- **Architect:** correctness, paths missed, invariants bent, a second way of doing something, cost on a phone.
- **Geodesist:** which frame "WGS 84" means here, what a line between vertices is, what accuracy to claim end to end,
  the transformation path and its fallbacks.
- **Practitioner:** would you trust and defend each line, and what would you still redo by hand.

## 7. Kickoff prompt
```
Read docs/geodesy.md before writing any code that reads, transforms, measures or shows a coordinate. Use its words.
The decisions in section 2 are fixed: if one doesn't fit something you find, stop and ask me rather than choosing.
Never do coordinate maths yourself or in a prompt; write code that calls the owners named in section 3, and add a test
for each owner before moving any call site to it. Prove each computation against an independent implementation
(section 4) before relying on it, and tell me what you proved and what you only assumed. Record how every position
was reached (section 5). When you're unsure whether something works point by point or for a whole dataset, ask.
```
