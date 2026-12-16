## What this changes

<!-- One or two sentences. If it fixes an issue, write "Fixes #123". -->

## Why

<!-- What the film said wrong, what did not fit, or what could not be done before. -->

## Checklist

- [ ] `npm test` passes locally
- [ ] `node bin/wrapped.mjs check examples/wrapped.json --offline` finds no layout problem, and I looked at the sheet
- [ ] Commits are signed off (`git commit -s`); see CONTRIBUTING.md
- [ ] If a rule in `lib/` changed (a name, a launch, a label): a test shows the new output
- [ ] Every word on screen still comes from wrapped.json by a rule: no model, no clock, no random
- [ ] `lib/sources/*` are still the only files that talk to a service, and take their transport as an argument
- [ ] No new dependency, or it was discussed in an issue first
- [ ] No real Search Console data, token or site that is not mine is in this diff
