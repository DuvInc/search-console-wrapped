# Contributing

Thanks for looking. This is a one-person project maintained on a best-effort
basis, so the most useful thing you can do before writing code is open an issue.
A small fix is always welcome; a large one is worth agreeing on first.

## Getting set up

Node 22.18 or newer, Google Chrome (or Chromium with `CHROME_PATH`), ffmpeg.
There are no npm dependencies.

```bash
npm install     # installs nothing, and that is the point
npm test        # no network, no token, no cost
node bin/wrapped.mjs check examples/wrapped.json --offline
```

`npm test` passes on a fresh clone with nothing configured. If it does not, that
is a bug worth reporting on its own.

## Sign your commits off

Every commit needs a `Signed-off-by` line, which certifies that you wrote the
patch or otherwise have the right to submit it under the MIT licence. This is
the [Developer Certificate of Origin](https://developercertificate.org): one
line, no paperwork, no copyright assignment.

```bash
git commit -s -m "Your message"
```

## What makes a change likely to be merged

**A rule change comes with a test.** A page name, a launch, a label on screen:
each is a rule in `lib/`, and each rule that exists was written because a real
site read wrongly ("R" for a `/r/` folder, "3× November" on 3 clicks). Show the
old output and the new one in a test, on invented data.

**The film still fits.** Run `wrapped check` on the example and on a site of
your own, and look at the sheet. Attach the sheet of the example to the PR when
the film changes.

**The film stays deterministic.** No model, no clock, no unseeded random. Two
renders of the same `wrapped.json` give the same frames.

**Sources stay at the edge.** `lib/sources/*.mjs` are the only files that talk
to a service, and they take their transport as an argument.

**No new dependency.** A dependency needs an argument in an issue first.

**Comments explain why, not what.** The existing ones record what went wrong
before.

**No em dashes**, anywhere.

## Reporting a bug

Include the commit, the command, the source, and the part of `wrapped.json`
that is wrong. For a layout problem, the contact sheet from `wrapped check`.

For anything with security or privacy implications, read
[SECURITY.md](./SECURITY.md) instead of opening a public issue.
