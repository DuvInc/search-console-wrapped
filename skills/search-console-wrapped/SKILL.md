---
name: search-console-wrapped
description: Make someone's "Google Search Console Wrapped", a 45-second vertical film of a site's year on Google (first click, clicks by month, best month and day, top searches and pages, what the site launched), from its Search Console data, with this repository's CLI. Use when a person asks for their Search Console Wrapped, a year-in-review video of their SEO or Google traffic, or a shareable film of their clicks. Not for an SEO audit or for advice on what to fix.
---

# Search Console Wrapped

The film is made on the person's machine. Nothing is posted anywhere: you hand them an MP4 and a contact sheet, they
decide what to share. Reading through the API or an export is free. Reading through Crawl82 needs their Crawl82
account; it spends no credits.

## 0. Work from a clone

Every command runs from a clone of the repository. If the current folder is not one, look for a
`search-console-wrapped` folder nearby, else clone it: `git clone https://github.com/DuvInc/search-console-wrapped.git`.
It needs Node 22.18 or newer, Google Chrome (or `CHROME_PATH`) and ffmpeg; `npm test` checks the setup without network.

## 1. Get the data: ask which of three they have

The film needs the site's Search Console data. Ask once, in this order of what the film can then say:

| They have | Command | The film can say |
| :--- | :--- | :--- |
| the site in [Crawl82](https://crawl82.com), Search Console connected | `node bin/wrapped.mjs fetch --site <domain> --out wrapped-<domain>/data.json` | everything, launches included (searches: last 90 days) |
| a Google Cloud CLI, or any way to an OAuth token with `webmasters.readonly` (the README gives two) | `GSC_ACCESS_TOKEN=... node bin/wrapped.mjs fetch --source gsc-api --site <domain> --out ...` | everything, searches for the whole year, the first search |
| only Search Console in a browser | they export Performance > Export > Download ZIP, with a range from January 1 (or "Last 12 months"); `node bin/wrapped.mjs fetch --source export --export <zip> --out ...` | days, top searches and pages, no launches |

Crawl82 needs its CLI signed in: `npm install --global @crawl82/cli`, then `crawl82 auth login`. If `fetch` says the
site is not there or has no Search Console, say what it printed; it names the fix.

Never ask for a token in the chat. The person sets `GSC_ACCESS_TOKEN` in their shell or in a `.env` here.

## 2. Stats, then read them back

```bash
node bin/wrapped.mjs stats wrapped-<domain>/data.json --out wrapped-<domain>/wrapped.json
```

It prints five lines: totals, best month and day, top search, top pages, and what shipped. Read them to the person
in two sentences before rendering. Check what a rule cannot know:

- **A top search that is someone's name or something private.** Ask before it goes on screen.
- **Launches named after folders** ("65 new /templates/ pages"). If the person can say what they really shipped,
  write `releases.json` (section 3).

## 3. Their releases (optional, often the best part)

If they have a changelog, release notes or a git history, write `wrapped-<domain>/releases.json` from it:

```json
{ "total": 41, "items": [ { "date": "2026-03-04", "label": "Recurring invoices" } ] }
```

- `total`: how many things they shipped in the year (changelog entries, releases, merged features). Count, do not
  guess. Without a count, leave `total` out: it becomes the number of items.
- `items`: at most six, one a month, the ones a visitor would recognise. Each label 32 characters at most, a noun
  phrase, no version numbers ("Mobile app", not "v2.3.0 release").
- Dates are days of the year of the film.

Then `stats` again with `--releases wrapped-<domain>/releases.json`. It refuses a bad file and says why.

## 4. Check, look, render

```bash
node bin/wrapped.mjs check wrapped-<domain>/wrapped.json --sheet wrapped-<domain>/sheet.jpg
node bin/wrapped.mjs render wrapped-<domain>/wrapped.json --out wrapped-<domain>/gsc-<year>-wrapped-<domain>.mp4
```

`check` exits 1 when a text runs off the screen or out of its card, and lists where. Open the sheet and look at
it: nine stills, one a scene. Render takes about a minute. `node bin/wrapped.mjs all ...` does the four steps in
one go once you know the data is right.

## Pitfalls

- **The year.** By default, this year, or last year in the first two weeks of January. Pass `--year` otherwise.
- **An export that starts after January 1** counts from its first day; `fetch` prints a note. Ask for a new export.
- **A site younger than the year**: the film starts at its first day ("Jun 13 to Dec 13"), the ratio stamp stays
  off under 10 clicks in the first month. That is right, not a bug.
- **No launches with an export or a short history**: the shipped scene shows impressions. Offer `releases.json`.
- **Chrome not found**: set `CHROME_PATH`. **ffmpeg not found**: `brew install ffmpeg` or `apt install ffmpeg`.
- **Offline or behind a proxy**: `--offline` draws a letter tile for the site and no Search Console logo.

## Checklist before handing over

- [ ] `check` found no layout problem, and you looked at the sheet
- [ ] The person agreed with the top search and the top pages shown (privacy)
- [ ] Launches are theirs (`releases.json`) or they are fine with the folder names
- [ ] You gave them the MP4 path and the sheet path, and said nothing was posted
