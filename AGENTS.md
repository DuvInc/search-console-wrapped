# AGENTS.md

How to work in this repository. One file for every coding agent (Claude Code, Cursor, Codex).

## What this is

A CLI and a library that turn a site's Search Console data into a 45-second vertical film, the way Spotify Wrapped
turns a year of listening into stories. Three steps, three files a person can read between them:

```text
fetch   lib/sources/*.mjs      -> data.json      what Google said (raw)
stats   lib/stats.mjs          -> wrapped.json   every word and number on screen
render  lib/render/*.mjs       -> film.mp4       film/index.html drawn by Chrome, encoded by ffmpeg
```

## Layout

```text
bin/wrapped.mjs           the CLI: fetch, stats, check, render, all
lib/stats.mjs             data.json -> wrapped.json. Pure, deterministic, no clock
lib/names.mjs             names of pages, languages, "is this search the site's own name"
lib/launches.mjs          what a site launched, guessed from the month each page first showed on Google
lib/sources/crawl82.mjs   the only file that talks to Crawl82 (through its CLI, injectable `run`)
lib/sources/gsc-api.mjs   the only file that talks to the Search Console API (injectable `fetchImpl`)
lib/sources/gsc-export.mjs the only file that reads a Performance report export (CSV, ZIP)
lib/render/chrome.mjs     headless Chrome over the DevTools Protocol, Node's own WebSocket
lib/render/audio.mjs      the sounds of the cues, synthesized and seeded, mixed over the score
lib/render/render.mjs     frames, layout check, contact sheet, MP4
film/                     the film: index.html, film.js (scenes), film.css, timing.js (the clock), kit.js, pxl.js, fin.js, icon.js (crops and centres the site's icon)
examples/                 an invented site, example.com: data.json, wrapped.json, wrapped.js, releases.json
test/                     node:test, no network, no key, no cost
skills/search-console-wrapped/SKILL.md   the procedure, for an agent making someone's film
```

## Commands

```bash
npm test                                                   # all tests, offline
node bin/wrapped.mjs check examples/wrapped.json --offline # layout check + contact sheet of the example
node bin/wrapped.mjs render examples/wrapped.json          # the example film (about 50 s)
node examples/make-example.mjs                             # regenerate the example after a change in lib/stats.mjs
npm run check                                              # regenerate docs/example-sheet.jpg (the README picture)
```

## Rules

1. **Every word on screen comes from wrapped.json by a rule.** No model, no clock, no unseeded random, in `lib/` or
   in `film/`. The same data gives the same film, frame for frame and sample for sample.
2. **A missing fact drops an element, never a scene.** The cuts sit on the beats of the score (`film/timing.js`).
   No first search: no search bar. No ratio: no stamp. No launches: impressions. The scene stays its length.
3. **Data decides the words, so every headline that shows data goes through `fit()`** in `film/film.js`, and
   `wrapped check` must find no layout problem on the example and on any real site you try.
4. **Escape data before it reaches `innerHTML`** (`esc()` in film.js). A search can contain `<`.
5. **Sources are the only files that talk to a service, and take their transport as an argument.** Their contract is
   the `data.json` shape in the README. A new source writes that shape and nothing else.
6. **Thresholds are rules with a reason in a comment** (`LAUNCH_DEFAULTS`, the 10-click floor of a ratio, the 20 %
   floor of a bar label). Change one with a test that shows why.
7. **Tests use invented data** (`example.com`, `examples/make-example.mjs`, `test/fixtures/`). Never a real export.
8. **English only. No em dashes.** No new npm dependency without an issue first.

## Things that bite

- **Crawl82's history SQL refuses a `WITH` placed inside a subquery** (`SELECT * FROM (WITH ...)`), the shape you
  write to page a CTE. The source writes plain nested subqueries, and its test fails on any `WITH`.
- **`Runtime.evaluate` with `returnByValue` on a GSAP timeline hangs**: the timeline is a huge circular object.
  Evaluate an expression that returns a plain value (`seek(t); 0`).
- **`Browser.close` may never answer**: the browser is gone before it replies. `close()` races it with a timer and
  kills the process after.
- **Fonts must be loaded before `fit()` measures**: `film/index.html` waits for `document.fonts.load` of each face.
- **x264 at CRF 23 encodes the film grain**: 50 MB for 45 s. CRF 26 gives 12 MB with no visible loss.
- **Crawl82 searches cover the last 90 days and stop at 5,000**: `distinctIsFloor` puts a "+" after the count, and
  the film writes the window under the headline.
- **/ca/ and /uk/ are country folders more often than languages** (`COUNTRY_LIKE` in lib/names.mjs): alone they are
  folders, with a region (/ca-es/) languages. The Crawl82 SQL builds its language list from the same map.
- **Images from the network go into the page**: only an exact image MIME type becomes a data URL (render.mjs), and the
  film checks the data URL again before it writes it into an attribute.
- **A failed layout check stops `render` and `all`** before the frames: `--force` renders anyway.
- **The partial month**: December is drawn hatched with "Dec: to the 13th", and it is the best month only if it
  already beats every full month.
- **Record ids in URLs** (`/r/recFuRMoWVJvYxCVE`, Airtable): a mixed-case token cut into short pieces is an id
  (`mixedCaseId` in lib/names.mjs), so the card takes the slug before it. CamelCase words keep their case.
- **The layout check also looks for overlaps** between two texts of one card, row or stamp, measured in the card's
  own frame (offsets, not screen boxes: the cards behind are rotated). A card path holds two lines; a third covered
  the clicks label.
