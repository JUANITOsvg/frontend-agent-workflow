# Frontend agent workflow

Agents that build a webapp from scratch, or improve one you already have, in [Claude Code](https://claude.com/claude-code). You describe what you want in an interview, approve a written spec, pick a design direction and its themes, and a team of specialists builds, reviews and tests the result.

The design skills are included, so a clone is enough to start.

## Quick start

```bash
git clone https://github.com/JUANITOsvg/frontend-agent-workflow.git
cd frontend-agent-workflow
./scripts/setup.sh
claude
```

You need Node.js 22 or later, Google Chrome and a Claude plan that includes Claude Code. Accept the folder trust prompt: the reviewing agents cannot start their browsers without it.

Then type one of these:

```
/frontend new a booking site for a family dental clinic in Austin
/frontend improve ~/code/my-app
/frontend resume dental-clinic
/frontend theme dental-clinic add a dark theme
/frontend review dental-clinic
```

For an app outside this folder, run `/add-dir <path>` first.

## How it works

```mermaid
flowchart TB
    user([You]) <-->|interview, approvals, feedback| hub{{Hub: main session}}
    hub <--> scout[scout]
    hub <--> auditor[auditor]
    hub <--> art[art-director]
    hub <--> system[system-designer]
    hub <--> builder[builder]
    hub <--> reviewer[design-reviewer]
    hub <--> motion[motion-specialist]
    hub <--> qa[qa-tester]
    hub <--> finisher[finisher]
```

The hub is the only one that talks to you and the only one that starts agents. Spokes never call each other. They pass work through files in `projects/<slug>/`, so you can read every step and resume later.

| Spoke | Job | Changes the app |
|---|---|---|
| `scout` | Opens inspiration and competitor sites, measures type, color, spacing and motion | no |
| `auditor` | Maps an existing app and records how it looked and worked before | no |
| `art-director` | Proposes three directions, details the one you pick | no |
| `system-designer` | Builds the design system and themes as checked tokens | no |
| `builder` | Writes the code and applies fixes | yes |
| `design-reviewer` | Critiques the rendered pages like a senior designer | no |
| `motion-specialist` | Checks every animation | no |
| `qa-tester` | Clicks everything at desktop and phone size, with worst-case content | no |
| `finisher` | SEO, real images, launch checklist | yes |

### The pipeline

1. **Look.** `auditor` maps the current app; `scout` studies the sites you name.
2. **Interview.** Purpose, pages, which sites to borrow from and exactly what to take, design system, themes, content, limits. **You approve the spec.**
3. **Direction.** Three options. **You pick one.**
4. **Design system and themes.** **You see a preview of every theme.**
5. **Build.** One complete page first, then the rest.
6. **Review.** Design and motion in parallel, then fixes.
7. **Finish.** SEO, images and launch checklist.
8. **Test.** Repeats until a full pass finds nothing. After three rounds the hub stops and shows you what is left.

Say "autopilot" to skip the stops after the spec approval.

Nothing is deployed or pushed unless you ask for it.

## The spec gate

`spec.json` holds your answers. `spec.mjs check` lists each open question, and that list drives the interview. Approving stores a fingerprint, so any later edit to the spec needs a new approval. The agents that change code are told to stop unless the status is `approved`.

```bash
node scripts/spec.mjs status
node scripts/spec.mjs check dental-clinic
```

## Design systems and themes

A design system is a folder of JSON: palette, scales, component rules and one file per theme. The compiler checks it and writes CSS variables, a Tailwind v4 bridge, a `DESIGN.md` for the agents and an HTML preview.

```bash
node scripts/ds.mjs list
node scripts/ds.mjs new acme
node scripts/ds.mjs preview design-systems/acme --out previews/acme.html
```

It rejects a theme with unreadable contrast (WCAG AA), a missing color role or an interface animation over 300ms. `foundation` is included as a starting point with four themes: daylight, midnight, grove and signal. See [design-systems/README.md](design-systems/README.md).

## Bundled skills

| Skill | Used for |
|---|---|
| [Taste Skill](https://github.com/Leonxlnx/taste-skill) | Direction and page composition |
| [Impeccable](https://github.com/pbakaus/impeccable) | Critique, layout, type and accessibility checklists |
| [Emil Kowalski's skills](https://github.com/emilkowalski/skills) | Motion rules, animation review, worst-case content |

They are unmodified and pinned to exact commits. Versions and licenses: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Agents read them by path, so they use these versions even if you have others installed globally.

- The Taste Skill's 65 MB stock photo library is left out. `./scripts/setup.sh --photos` adds it.
- Impeccable's detector downloads its engine on first use and verifies the checksum. The review works without it.
- Figma is optional and not connected. Export the values or frames you want matched and give them to the hub.

## Development

```bash
npm test
```

The tests cover the spec gate, the design-system compiler and the agent wiring: tools, separate browsers and the files each agent reads.

## License

[MIT](LICENSE) for the code in this repository. Bundled skills keep their own licenses.
