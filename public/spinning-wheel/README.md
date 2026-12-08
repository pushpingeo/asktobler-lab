# Where a Tobler screen spends its time: the record

Measurements behind the lab note "Where the 46 seconds went" (8 Dec 2026). Taken by Claude in the lab chat, with one screen run by Rob.

## How the evening went (Claude's account of the lab chat)

1. The question was whether Tobler's hosted copy of OpenStreetMap (FlatGeobuf files in Cloudflare R2, served through Cloudflare; see Tobler's decisions of 7 Dec) could be queried much faster. Asked where a slow dense read spends its time, Rob guessed round trips: the reader fetches a file's header, then its spatial index, then the features, each request waiting on the one before.
2. Claude profiled the reader (section 1) and DuckDB (section 2), and began a work package for the atlas and Tobler chats on moving the query next to the data. That plan was written before any real screen had been timed.
3. Claude then found that its test query (every kind to 15 km) is one Tobler never makes, because each kind is read only to its own check's reach (`js/osmchecks.js`).
4. Rob ran a real screen with the browser recording (section 3). It showed the OpenStreetMap read was 2.1 s of a 46 s screen, and the plan was dropped in favour of looking at the final model call.

## 1. Tobler's OpenStreetMap reader on its own

`profile-a.mjs` runs Tobler's own reader (`pushpingeo/tobler/js/osmsnapshot.js`) in Node 22 against the live copy (UK release 2026-11-29), logging every HTTP request. It asks for **every kind** (all 14) within one square reaching 15 km either side of the site point. The square is built in WGS 84 degrees with a spherical approximation (111.32 km per degree of latitude, scaled by the cosine of latitude for longitude). **A real Tobler screen never makes this query**: each kind is read only as far out as its own check needs (`js/osmchecks.js`, 25 Nov), so buildings are read close to the site. Run from a cloud server outside the UK. Results: `reader-timings.jsonl`.

| Site (WGS 84) | Cache | Time | Requests | Downloaded | Not waiting on network | Buildings |
|---|---|---|---|---|---|---|
| Almondvale, Livingston (55.886, -3.52) | cold | 4.85 s | 62 | 49.8 MB (buildings 42.1) | 0.16 s | stopped at the 20,000 cap |
| Almondvale | warm | 3.99 s | 62 | 49.8 MB | 0.16 s | capped |
| Whitelee (55.68, -4.27) | cold | 7.07 s | 68 | 61.9 MB (buildings 52.8) | 0.15 s | capped |
| Whitelee | warm | 5.18 s | 68 | 61.9 MB | 0.09 s | capped |

Median request time from the server: 227 to 287 ms.

## 2. DuckDB on the GeoParquet copy of the same files

`profile-b.py` (DuckDB 2.0.1 with httpfs and spatial; `SET geometry_always_xy = true`, since DuckDB 2.0 won't assume an axis order) filters each group's GeoParquet on its bbox column to the same square. "Within 15 km" here is the great-circle distance on a sphere from the site point to each feature's centroid, so it counts features, it doesn't measure them.

| Site | Buildings in the square | Buildings within 15 km | Other groups in the square |
|---|---|---|---|
| Almondvale | 126,336 | 93,640 | 8,291 rows |
| Whitelee | 152,639 | 92,849 | 9,231 rows |

The reader saw 20,000 of 126,336 buildings at Almondvale (16%) and 20,000 of 152,639 at Whitelee (13%), for this query.

**Same answer check** (`ids-a.mjs`, Almondvale, every kind except buildings): the reader returned 8,290 features and DuckDB 8,291 rows. The extra row is `way/78172835`, stored twice in `scotland/water.parquet`. Counted once, both paths return the same 8,290 features, id for id.

**A full buildings download** (Almondvale, all 93,640 within 15 km): fetched by DuckDB in 3.1 s from the same server; 26.3 MB as GeoPackage, 29.0 MB as FlatGeobuf, 7.1 MB as GeoParquet (zstd).

## 3. One real screen, from Rob's browser

Rob screened "a proposed onshore wind farm at 55.68, -4.27 (Whitelee, south of Glasgow), 30 turbines" on asktobler.com at 21:12 on 8 Dec, from home in Linlithgow, with Chrome's cache disabled, and saved the network log as a sanitized HAR. The site's outline wasn't found, so Tobler screened a default 3 km footprint round the point (28.2 km²); the widest check reached 45 km. `har-summary.py` reduced the HAR to `whitelee-run-summary.json`: wall time per source (overlapping requests counted once) and each model call's settings and token use. No prompts, replies, headers or cookies are kept; the HAR itself isn't published.

| Seconds from the first message | What happened |
|---|---|
| 0 to 23 | finding the site and planning: model calls of 3.4 s and 6.5 s, atlas lookups (one took 10.0 s), map tiles |
| 23 to 51 | Rob reading the plan card; no requests after 26.2 s |
| 51 to 58 | two model calls after approval: 4.9 s and 1.6 s |
| 58 to 69 | most of the data fetching: ~50 atlas calls, other services; coordinate lookups ran on to 73 s |
| 66.0 to 68.0 | Tobler's OpenStreetMap copy: 26 requests, 5.47 MB, 2.1 s of wall time; request median 225 ms (fastest 87 ms) |
| 69.1 to 97.0 | the final model call: 27.9 s |

**The final call:** `claude-haiku-5-5`, no tools, not streamed, `max_tokens` 16,000. Its one message (read by Claude from the HAR, not kept here) was a brief written by code: the site and how it was found, the search distance of each check, then one line per check with its figures, evidence ids (E519 and so on) and sources, grouped by theme. Input 5,551 tokens plus 7,409 written to the prompt cache (about 13,000 in all). All 7,409 went to the five-minute cache: the response's usage gives `ephemeral_5m_input_tokens: 7409` and `ephemeral_1h_input_tokens: 0`. Output 6,550 tokens, of which 2,591 thinking. The reply was 10,721 characters: a 2,229-character summary, then an 8,492-character JSON block (13 flags, 10 data gaps, 3 "look for" suggestions). Each flag has the fields what, concern, topic, evidence (evidence ids), why and next_step. 6,550 tokens in 27.9 s is about 235 tokens a second.

**For comparison:** the fourth call read 22,264 tokens (883 new, 21,381 from the cache), wrote 199 and took 1.6 s.

## Files

- `profile-a.mjs`: Tobler's reader with every request logged (set TOBLER to a checkout of pushpingeo/tobler)
- `profile-b.py`: DuckDB counts per group
- `ids-a.mjs`: feature ids from the reader, for the same-answer check
- `har-summary.py`: HAR to timings and token counts
- `reader-timings.jsonl`, `whitelee-run-summary.json`: the results above
