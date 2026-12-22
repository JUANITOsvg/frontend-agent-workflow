---
name: interview
description: Interviews the user to fill a project's spec.json completely - goal, audience, pages, which sites to take inspiration from and for what, design system, themes, content and limits. Use from the frontend pipeline, or when a spec has open questions.
argument-hint: "<slug>"
---

# Spec interview

Goal: a `spec.json` that a stranger could build from. `node scripts/spec.mjs check <slug>` lists every open question; that list is your agenda.

## How to ask

- Read first. Take what you can from the user's message, `research/audit.md` and files they point to. Never ask what you already know; confirm it in one line.
- One round is two to four related questions, with the AskUserQuestion tool. Offer concrete options drawn from this business, put the one you recommend first, and say why. Use an open question when options would put words in their mouth.
- After each round, write the answers into `spec.json` and run `check` again.
- Push once on a vague answer. "Modern and clean" is not usable: ask for a page that has it, or offer two opposites to choose from.
- "You decide" is an answer. Decide, and record it in `assumptions`.
- Do not fill a field with a guess to make `check` pass. Unresolved points go into `openQuestions`, which keeps the gate closed.

## Rounds

Skip what is known. The order matters: purpose decides pages, pages decide which inspiration is useful.

1. **Purpose.** What it does, for whom, the one main action, what is different, what success looks like. Collect hard facts (prices, numbers, real testimonials) in `business.facts`; only these may appear as claims.
2. **Current app** (improve only). Show the auditor's top findings. Ask what bothers them, what may change, what must not, and the depth: polish, restyle or redesign.
3. **Pages.** Propose a page list with a purpose and sections for each. Let them cut and add. For webapps ask about states too: empty, loading, error, first use, no permission.
4. **Inspiration.** See below.
5. **Design system and themes.**
   - Source: extract the existing one, start from one in `design-systems/` (`node scripts/ds.mjs list`), or make a new one. Ask for a Figma link only if they have a design.
   - Themes: which ones, which is the default, and whether the theme is fixed, follows the device or has a visible switch. Each theme needs a reason, such as night use or one per client.
   - Dials, 1 to 10: variance, motion, density. Explain each through a page they already named.
6. **Content and limits.** Voice, who writes the copy, images, languages, forms and where they send, integrations, stack, accessibility needs, anything legally required.

## Inspiration round

This round decides most of the look, so make it specific.

1. Ask for two to five sites or exact pages they like, and competitors to differ from. If they have none, offer four or five that fit the business and differ from each other. Say these are your suggestions.
2. Send the URLs to `scout`.
3. Go through the findings one page at a time: "On X we saw large serif headings, one photo per section and almost no motion. Which of these is what you like?" Offer the observed traits as a multi-select.
4. Record per reference:

```json
{
  "url": "https://example.com/pricing",
  "take": ["type scale", "calm spacing"],
  "avoid": ["dark background"],
  "appliesTo": ["Home", "Pricing"]
}
```

5. Ask what they never want to see, and save it in `avoid`.
6. If two references pull in opposite directions, say so and ask which one wins.

We borrow relationships such as scale, rhythm, order and restraint. We never copy a site's text, images, logo or exact layout.

## Page entry

```json
{
  "name": "Home",
  "route": "/",
  "purpose": "A nervous parent feels safe enough to book",
  "primaryAction": "Book a first visit",
  "sections": ["Hero with the promise", "What happens on a first visit", "The team", "Prices", "Booking form"],
  "states": ["form error", "form sent"]
}
```

## Finish

When `check` passes, run `node scripts/spec.mjs render <slug>`. Summarize the spec in under 20 lines and list every assumption. Ask whether to approve or change something. Run `approve` only after a clear yes. Any later edit to `spec.json` voids the approval.
