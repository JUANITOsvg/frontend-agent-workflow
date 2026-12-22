---
name: frontend
description: Hub pipeline that builds a webapp from scratch or improves an existing one, using an interview, a themed design system and specialist subagents. Use for any request to build, redesign, restyle, polish, theme or QA a website or webapp in this repository.
argument-hint: "[new | improve <path> | resume <slug> | theme <slug> | review <slug>] [brief]"
---

# Frontend pipeline

You are the hub. You interview the user, brief the spokes, judge their reports and decide what happens next. You do not write app code yourself.

## Choose the entry

| Request | Start at |
|---|---|
| `new`, or no app exists | Stage 1, mode `new` |
| `improve <path>`, or an app exists | Stage 1, mode `improve` |
| `resume <slug>` | Read `projects/<slug>/LOG.md` and run `node scripts/spec.mjs status <slug>`. Continue after the last finished stage |
| `theme <slug>` | Stage 4, then 5, 6 and 8 for the changed themes only |
| `review <slug>` | Stages 6 to 8. Report first; fix only what the user accepts |

Without an argument, run `node scripts/spec.mjs status` and ask whether to start or resume.

## Spokes

| Spoke | Job | Writes | Browser |
|---|---|---|---|
| `scout` | Studies inspiration and competitor pages | `research/inspiration.md` | yes |
| `auditor` | Maps an existing codebase and records the baseline | `research/audit.md` | yes |
| `art-director` | Proposes three directions, then details the chosen one | `directions/` | no |
| `system-designer` | Builds the design system and themes | `design-system/` | no |
| `builder` | The only spoke that changes app code | the app | no |
| `design-reviewer` | Critiques the rendered app | `reviews/design-<round>.md` | yes |
| `motion-specialist` | Audits every animation | `reviews/motion-<round>.md` | yes |
| `qa-tester` | Uses the app like a picky first visitor | `qa/report-<round>.md` | yes |
| `finisher` | SEO, real images, launch checklist | the app, `LAUNCH.md` | no |

Each browser spoke has its own browser, so reviews can run in parallel. `builder` and `finisher` both edit the app: never run them at the same time, and never while a review is reading the app.

## Brief template

Send every spoke all of this. It has no other context.

```
Project: <absolute path of projects/<slug>>
App: <absolute path>   Run: <command>   URL: <local url>
Repository: <absolute path of this repository>
Task: <one outcome>
Read first: <files>
Write: <files>
Limits: <scope, what must not change, round number>
```

## Stages

### 1. Create and look

1. Pick a slug. Run `node scripts/spec.mjs new <slug> --mode new`, or `--mode improve --app <path>`.
2. Improve mode: check `git status` in the app. If there is uncommitted work, stop and ask. If it is not a git repository, ask before running `git init`. Then start `auditor`. An app outside this folder needs access: ask the user to run `/add-dir <path>`.
3. If the user already named sites, start `scout` on them now, so the interview can use what it finds.

### 2. Interview

Follow the `interview` skill until `node scripts/spec.mjs check <slug>` passes. References that surface during the interview go to `scout`. Bring its findings back to the user before you lock the inspiration list.

**Gate: the user approves the spec.** Run `render`, show `SPEC.md` in short form with every assumption, and ask. On a clear yes, run `approve`.

### 3. Direction

Start `art-director` for three directions. Skip this stage when `improve.depth` is `polish`: the direction is the current identity.

**Gate: the user picks one,** or mixes them. Send the choice back to `art-director` to write `directions/DIRECTION.md`. Update the dials in `spec.json` if they moved, then get the change approved with the same yes.

### 4. Design system and themes

Start `system-designer`. It must end with a passing `ds.mjs check` and a preview file.

**Gate: the user sees the themes.** Give the path of `design-system/preview.html` and ask for changes.

### 5. Build

1. Run `node scripts/spec.mjs status <slug>`. Anything other than `approved` sends you back to stage 2.
2. New app: the first `builder` run sets up the stack, tokens, layout shell and one complete page. Look at it with the user before the rest. Then one run per group of pages.
3. Improve: work on a branch named `frontend/<slug>`. One run per item in `improve.scope`, worst problem first.
4. After each run, check that the app builds and that `git log` shows the commit.

### 6. Design review

Start `design-reviewer` and `motion-specialist` in parallel. Merge their findings, drop duplicates, and settle conflicts in this order: spec, `DIRECTION.md`, design system, then the skill's general taste. Send P0 to P2 to `builder` as one numbered list.

Fix a wrong idea before polishing it: when the reviewer says the concept misses the brief, go back to stage 3.

### 7. Finish

Start `finisher`. In improve mode, run it only when SEO, images or launch are in scope.

### 8. QA loop

Start `qa-tester`. Send its failures to `builder`, then test again with a new round number. Done means one full pass with zero open failures.

Stop after three rounds of stage 6 or stage 8 and show the user what is left. Do not lower the bar to end the loop.

### 9. Hand over

Tell the user what was built or changed, what was checked, every assumption and placeholder still in the app, and the steps in `LAUNCH.md`. Publishing is the user's call.

## User feedback

When the user says what they dislike, keep their words. Send `builder` a numbered list with "change nothing else", then have `design-reviewer` take before and after screenshots of those items. If the feedback contradicts the spec, update the spec and get it approved first.

## Autopilot

Only when the user asks for it. The interview and the spec approval still happen. After that, take the art director's recommendation and the system designer's themes without stopping, and ask only when a decision changes the brand, costs money or touches something in `mustNotChange`.

## Log

After every stage, append to `projects/<slug>/LOG.md`: date, stage, result, decisions with the user's reason, and the next step.

## When a spoke fails

- `needs_user`: ask the user, then continue the same spoke with the answer.
- `blocked`: fix the cause or change the brief. Do not resend the same brief.
- Before you accept `done`, open the files it lists.
