# Security policy

## Reporting a vulnerability

Please report privately rather than in a public issue, using GitHub's
[private vulnerability reporting](https://github.com/DuvInc/search-console-wrapped/security/advisories/new)
on this repository.

This is a one-person project. You should get an acknowledgement within a few
days; if a week passes with no reply, feel free to nudge by opening a public
issue that says only that you are waiting on a private report, with no details.

## What is in scope

This tool reads a site's Search Console data and draws it in a browser. The
surface that matters:

- **Token handling.** Anything that causes `GSC_ACCESS_TOKEN` to be written to a
  file, printed, or sent anywhere other than `searchconsole.googleapis.com`.
  `lib/sources/gsc-api.mjs` is the only file that should read it, and only
  through the argument the CLI passes.
- **Untrusted text in the page.** Searches, page paths and release labels are
  written by strangers or by an agent, and the film puts them in HTML. They go
  through `esc()` in `film/film.js`; a way around that is in scope, because the
  page runs with file access in a local Chrome.
- **What leaves the machine.** The source, plus two image requests at render
  time: your site's `/apple-touch-icon.png` (else Google's favicon service, with
  your domain) and the Search Console logo from `gstatic.com`. Nothing else, and
  nothing with `--offline`. A change that sends more is in scope.
- **The export reader.** A ZIP is unpacked with the system `unzip` (or `tar`)
  into a temporary folder. A path outside that folder being written is in scope.

## What is out of scope

- Google Search Console, Crawl82 and Chrome themselves. Report those to their
  operators.
- A wrong number or name in the film. That is a bug, not a vulnerability.
- A vulnerability that requires the attacker to already have commit access, or
  to already be able to run code as you.

## If you run this on your site

- **Your data stays yours.** `data.json` and `wrapped.json` hold your traffic.
  `wrapped-*/` is gitignored here; keep it out of public repositories.
- **A film is public once posted.** It shows your clicks, best searches and top
  pages. Look at `sheet.jpg` before sharing, and cut what you would not publish.

## If you forked this tool

Replace the link above with your own repository. This file arrived with the
code and points at somebody else's advisories.
