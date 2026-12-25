# search-console-wrapped

![search-console-wrapped: a dithered banner with the project name and its one-line summary](docs/hero.png)

**Your site had a year on Google. Search Console shows it as a table. This turns it into a 45-second film you can post.**

```bash
node bin/wrapped.mjs all --site example.com
# 1/4 reading Search Console data
# 2/4 stats
#   example.com, Jan 1 to Dec 13 2026: 10,285 clicks, 435,691 impressions
#   best month November (3,120, 25× January), best day Dec 5 (188)
#   top search "example" (702)
#   shipped (detected): You launched 134 new pages. [Site in 3 more languages] [31 new /blog/ pages] [65 new /templates/ pages]
# 3/4 layout check
# 4/4 render
# ok wrapped-example.com/gsc-2026-wrapped-example.com.mp4 (50 s)
```

A vertical 1080x1920 film, 45 seconds, with its soundtrack: your first click of the year, your clicks month by month, your best month and best day, the searches that found you, your top pages, and what you launched. Every word and number on screen comes from your data by a rule. No model writes anything, so the same data always gives the same film.

Measured on four real sites (December 2026, Apple M6): reading the year through Crawl82 takes 4 s for a site with 1,600 pages on Google and 12 s for one with 22,000. Rendering takes 50 s. The MP4 weighs about 12 MB, at -14 LUFS, which LinkedIn, X and Instagram take as is.

![Nine stills of the example film: the title, the first click, the clicks by month, the best month, the best day, the searches, the top pages, the launches, and the card to share](docs/example-sheet.jpg)

The stills above are the invented example in `examples/`, drawn without network (no site icon, no Search Console logo).

## How it works

```text
 source                      data.json            wrapped.json          film/index.html          MP4
 Crawl82 / API / export ──▶  what Google  ──▶     every word and ──▶    drawn by Chrome,  ──▶    ffmpeg, with the
 lib/sources/*.mjs           said (raw)           number on screen      one frame at a time      score and the sounds
                                                  lib/stats.mjs         (seek, screenshot)       lib/render/*.mjs
```

Three steps, three files you can read and edit between them:

1. **fetch** reads the year from Search Console into `data.json`: every day, the top pages, the top searches, and (when the source has it) the month each page first showed on Google.
2. **stats** turns it into `wrapped.json`, the film's script. The rules live in `lib/stats.mjs`, `lib/names.mjs` and `lib/launches.mjs`. "31× January" is the best month over the first month with at least 10 clicks. "Your own name" means every word of the top search is a word of your domain. "65 new /templates/ pages" means 65 pages of that folder got their first impression the same month.
3. **render** opens `film/index.html` in headless Chrome, seeks its timeline frame by frame, and encodes the frames with the soundtrack. The film's cuts sit on the beats of the score, so the timing is fixed and only the words change. Headlines shrink until they fit, and `wrapped check` measures every text box against the screen and its card before you share anything.

**Guessing launches, not asking for them.** A site rarely keeps a list of what it shipped, but Search Console remembers when each URL first got an impression. A batch of URLs in one folder that all appear the same month is a launch; a batch in a new language folder is a translation. This needs the history to start before the year, so it works with Crawl82 or the API (16 months), not with a CSV export. With an export, the film shows how many times Google showed your site instead. You, or your agent, can also hand it the real list (`--releases`, below).

**Why a web page and not a video library.** The film is HTML, CSS and GSAP, so a designer can change it with the tools they know, and a contributor can open it in a browser. The renderer talks to Chrome over the DevTools Protocol with Node's own WebSocket, in under 100 lines: no Puppeteer, no Playwright, nothing to install with npm.

## With your coding agent

The repository carries a skill (`skills/search-console-wrapped/SKILL.md`). Your agent asks where your data is, reads the numbers back to you, can write your launches from your changelog, checks every scene and renders the film.

```bash
git clone https://github.com/DuvInc/search-console-wrapped.git
mkdir -p ~/.claude/skills && cp -r search-console-wrapped/skills/search-console-wrapped ~/.claude/skills/
```

Then ask Claude Code: "Make my Google Search Console Wrapped for yoursite.com". Another agent: point it at the `SKILL.md` file.

## Try it locally

Node 22.18 or newer, Google Chrome (or Chromium, set `CHROME_PATH`), and ffmpeg.

```bash
git clone https://github.com/DuvInc/search-console-wrapped.git
cd search-console-wrapped
npm install                                              # installs nothing
npm test                                                 # no network, no key
node bin/wrapped.mjs check examples/wrapped.json         # stills of the example, in sheet.jpg
node bin/wrapped.mjs render examples/wrapped.json        # the example film
```

Then your own site. You need its Search Console data, three ways:

| Source | What you need | What the film can say |
| :--- | :--- | :--- |
| [Crawl82](https://crawl82.com) (`--source crawl82`, the default) | the site in Crawl82 with Search Console connected, and the CLI: `npm install --global @crawl82/cli`, then `crawl82 auth login` | everything, launches included. Searches cover the last 90 days |
| Search Console API (`--source gsc-api`) | an OAuth access token with the `webmasters.readonly` scope in `GSC_ACCESS_TOKEN` | everything, launches included, searches for the whole year, your very first search |
| The export (`--source export --export file.zip`) | Search Console > Performance > Export > Download ZIP, with a range that covers the year | days, top 1,000 pages and searches. No launches: impressions, or your `--releases` |

```bash
node bin/wrapped.mjs all --site yoursite.com                                   # Crawl82
GSC_ACCESS_TOKEN=... node bin/wrapped.mjs all --site yoursite.com --source gsc-api
node bin/wrapped.mjs all --export ~/Downloads/yoursite.com-Performance-on-Search-2026-12-16.zip
```

For the API, one way to get a token is the Google Cloud CLI: `gcloud auth application-default login --scopes=https://www.googleapis.com/auth/webmasters.readonly,https://www.googleapis.com/auth/cloud-platform`, then `export GSC_ACCESS_TOKEN=$(gcloud auth application-default print-access-token)`. If Google asks for a quota project, set `GSC_QUOTA_PROJECT` to one of yours. Without the Google Cloud CLI: in the [OAuth Playground](https://developers.google.com/oauthplayground/), pick Search Console API v3 > `webmasters.readonly`, authorize with the Google account that sees the site, exchange the code, and copy the access token. It lasts one hour, the film needs under a minute.

Everything lands in `wrapped-<site>/`: `data.json`, `wrapped.json`, `sheet.jpg` and the MP4. If a text runs off the screen or out of its card, `all` stops before rendering and says where (`--force` renders anyway). Look at `sheet.jpg` before you post.

### Your own launches

The guess names folders ("65 new /templates/ pages"). If you know what you shipped, say it:

```json
{ "total": 41, "items": [
  { "date": "2026-03-04", "label": "Recurring invoices" },
  { "date": "2026-09-03", "label": "64 free templates" }
] }
```

```bash
node bin/wrapped.mjs stats wrapped-yoursite.com/data.json --releases releases.json --out wrapped-yoursite.com/wrapped.json
node bin/wrapped.mjs render wrapped-yoursite.com/wrapped.json
```

At most six items, one a month (the film has a row a month), each label 32 characters at most. `total` is the number in the headline ("You shipped 41 updates."). A coding agent can write this file from your changelog or your git history; the skill in `skills/search-console-wrapped/` says how.

## Putting it in your product

The library is `lib/`. It reads no environment variable and opens no socket, except the three sources, which take their transport as an argument.

```js
import { readCrawl82, cliRunner } from './lib/sources/crawl82.mjs';
import { buildWrapped } from './lib/stats.mjs';
import { loadAssets, render } from './lib/render/render.mjs';

const data = await readCrawl82({ site: 'example.com', year: 2026, run: cliRunner() });
const wrapped = buildWrapped(data, { releases });          // pure: same data, same film
const out = await render(wrapped, await loadAssets(wrapped.site), 'film.mp4');
```

`data.json`, the contract every source writes (`readExport` and `readGscApi` return the same shape):

```text
site            "example.com"
year            2026
historyStart    "2025-08-30" | null      first day the source has; launches need it before December of the year before
daily           [["2026-01-01", clicks, impressions], ...]
pages           [{ url, clicks, impressions?, firstSeen? }]          the top pages of the year
firstSeen?      { groups: [{ month: "2026-06", lang: "es" | null, sec: "blog" | "", pages, clicks }],
                  singles: [{ path, firstSeen, clicks }] }           every page grouped, for the launch guess
queries         { window: "year" | "last 90 days" | ..., rows: [[query, clicks, impressions]], distinct, distinctIsFloor }
firstClick?     { date, query }
```

To change the look, edit `film/film.js` (the scenes) and `film/film.css`. Keep the times in `film/timing.js`: the score was written on them.

## What it costs

| Step | Cost |
| :--- | :--- |
| Reading with Crawl82 | no credits (SQL reads are not billed); a Crawl82 plan is needed to have the site and its history there |
| Reading with the API or an export | free |
| Stats, check, render | free, on your machine |
| Network during render | two pictures: your site's icon (the one its home page declares, else Google's favicon service) and the Search Console logo. `--offline` skips both |

## What this is not

- **Not affiliated with Google.** Search Console is Google's product and its logo is Google's. The logo is fetched at render time and never stored in this repository.
- **Not an analytics tool.** It tells a story with your best numbers. For what to fix, read Search Console itself.
- **Not exact on launches.** A page "launched" the month Google first showed it, which can be weeks after you published it. A redesign that moved every URL looks like a launch.
- **Not every search.** Google hides rare searches for privacy, the API returns the top 25,000, Crawl82 the top 5,000 of the last 90 days, an export the top 1,000. A "+" after the count says it is a floor.
- **Not a design tool.** One template, fixed timing. Forks with other templates are welcome.

## Credits

- Data: [Google Search Console](https://search.google.com/search-console), read through [Crawl82](https://crawl82.com), the Search Console API, or its export.
- Animation: [GSAP](https://gsap.com) (included, under its [standard license](https://gsap.com/standard-license)).
- Fonts: [Archivo](https://github.com/Omnibus-Type/Archivo) and [IBM Plex Mono](https://github.com/IBM/plex), both under the SIL Open Font License (`film/assets/fonts/`).
- Score and sounds: written in code for this film, MIT like the rest.
- License: [MIT](LICENSE). Contributing: [CONTRIBUTING.md](CONTRIBUTING.md). Working on it with an agent: [AGENTS.md](AGENTS.md).
