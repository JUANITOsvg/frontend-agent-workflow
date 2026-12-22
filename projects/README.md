# Projects

One folder per webapp, created by `node scripts/spec.mjs new <slug>`. Everything here except this file is ignored by git.

```
projects/<slug>/
  spec.json        answers from the interview (source of truth)
  SPEC.md          readable version, generated
  PRODUCT.md       product context for the skills, generated
  approval.json    fingerprint of the spec you approved
  LOG.md           stage log, used to resume
  research/        scout notes and screenshots, codebase audit
  directions/      the design directions, and DIRECTION.md once you pick one
  design-system/   system.json and themes for this project
  reviews/         design and motion reviews, one file per round
  qa/              test reports and screenshots
  app/             the webapp, with its own git history (new builds only)
```
