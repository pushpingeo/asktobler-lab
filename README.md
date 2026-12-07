# Tobler Lab (asktobler.ai)

Rob Dunfey's open lab: small, working experiments in what happens when AI becomes the interface to geography. Static site built with [Astro](https://astro.build), hosted on Cloudflare Pages.

Every note is written by Claude, from the records the experiments left, and says so on the page. See `src/content/pages/how-this-lab-works.md`.

## Checking notes

Each note lists its `evidence` in the front matter (a URL, a site path, or `owner/repo/path`, optionally `#Heading` for one section). Two checks run in GitHub Actions whenever a note changes, including saves from Pages CMS. Both warn; neither blocks a deploy. Results are in the run's summary.

```bash
npm run build && node scripts/check-notes.mjs        # every link and evidence entry exists
node scripts/fabrication-review.mjs                  # Claude reads each note against its evidence
```

The second needs an `ANTHROPIC_API_KEY` repository secret (or environment variable locally). Without it, it says it skipped.

The old archive (Spatial Miscellany and LinkedIn pieces) was removed from the site in December 2026. It's kept in git on the `archive` branch.

## Writing a note

Write in the browser with [Pages CMS](https://app.pagescms.org) (sign in with GitHub, open `asktobler-lab`). Choose **Notes → New note**, fill in the fields and write the article in the editor. Links and pictures work as they would on LinkedIn. **Save** commits the change and Cloudflare rebuilds the site in about a minute.

New notes start as drafts. A draft has its own page at `/notes/<name>` so you can read it exactly as it will look, on any device, but it isn't in any list or the RSS feed and search engines are told to ignore it. Anyone with the exact address can still open it. Untick **Draft** and save to publish.

The editor's setup lives in `.pages.yml`. Pictures go to `public/images/`.

If you'd rather edit the Markdown directly, notes are files in `src/content/notes/` with front matter like this:

```yaml
---
title: One question, three engines
date: 2026-11-22
summary: One or two sentences for lists, RSS and link previews.
kind: experiment        # experiment, essay or field note
map: engines            # optional: a map from src/maps to lead the piece
mapCaption: Optional caption under the map.
draft: false            # true = unlisted preview page, not in lists or RSS
---
```

## Projects and pages

The project cards and the Home, About and How this lab works pages are edited in Pages CMS too (**Projects**, **Home page**, **About page**, **How this lab works**).

- Projects are files in `src/content/projects/`. Each has one point it makes, a status (Live, Building, Write-up coming), a map, links, an optional note it links to, and a short description as the body. **Order** sets the order; the home page shows the first three.
- The pages are files in `src/content/pages/`. Page layout (the map, buttons and nav) stays in `src/pages/`.

With `?edit=1` on any page, an edit link appears that opens that content in the editor.

## Maps

The maps are SVGs drawn from real open data by `scripts/make_maps.py` (NSTA and Crown Estate layers from `pushpingeo/north-sea-geo-demo`, licence blocks from `pushpingeo/simops-radar`, coastline from Natural Earth). They're inlined into pages so they use the site's fonts and colours (`src/styles/maps.css`). Run the script's docstring command to redraw them.

## Settings

`src/site.config.ts` holds the name, tagline, links, and the `launched` switch. While `launched` is false, every page tells search engines not to index it and `robots.txt` blocks crawlers. The site is still public, just not promoted.

## Run it locally

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # output in dist/
```

## Hosting on Cloudflare

The site is a Cloudflare Worker with static assets, deployed by Workers Builds on every push to `main` (`npm run build`, then `npx wrangler deploy`, which reads `wrangler.jsonc`). Pages are served straight from `dist/`; only `/api/*` runs Worker code (`worker/`). The steps below are how it was first connected.

1. Cloudflare dashboard: Workers & Pages, Create, Connect to Git, pick `pushpingeo/asktobler-lab`.
2. Framework preset: Astro. Build command `npm run build`, output directory `dist`.
3. Custom domains: add `asktobler.ai` (and `www.asktobler.ai` if you want it).
4. Optional: Web Analytics on the project, which is cookie-free.

Every pull request then gets its own preview URL.

## Seed, videos and "Talk to this note"

Three optional parts of a note, all set in Pages CMS:

- **Seed**: a sentence or two in Rob's own words on the point of the note. Shown under the title as a message to Claude, labelled with `seedLabel` in `src/site.config.ts`.
- **Worth watching**: one or two videos from an authoritative source, each with a start time and a line on why. Nothing loads from YouTube until the reader clicks. Every link is checked to exist (title and channel) before it goes in; start times come from a transcript or chapter list, never a guess.
- **Talk to this note** (on by default, untick "Ask and argue panel" to hide): "Ask this note" and "Argue the other side", answered by Claude Haiku from the note alone. The browser sends only the note id, the mode and the reader's words; `worker/discuss.ts` adds the instructions and the note text from `/discuss/<id>.json`, which is built with the site. Nothing is stored. One visitor can ask at most 6 questions a minute (`DISCUSS_LIMIT` in `wrangler.jsonc`).

The panel stays hidden until the Worker has an API key. In the Cloudflare dashboard: Workers & Pages, `asktobler-lab`, Settings, Variables and secrets, add `ANTHROPIC_API_KEY` as a **Secret**. It takes effect straight away. Also set a monthly spend limit on that key in the Claude Console.

To test locally: put `ANTHROPIC_API_KEY=...` in `.dev.vars`, `npm run build`, then `npx wrangler dev`.

## Editing an article in the browser

1. Open the live site once with `?edit=1` on the end of any address (e.g. `https://asktobler.ai/notes/one-question-three-engines/?edit=1`). That browser now shows an **Edit this page** link under each note. Nobody else sees it. Use `?edit=0` to hide it again.
2. The link opens the article in Pages CMS. Change it, click **Save**, and Cloudflare rebuilds the site in about a minute.
