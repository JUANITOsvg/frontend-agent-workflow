# Design systems

One folder per design system. `scripts/ds.mjs` validates it and compiles it to CSS variables, a `DESIGN.md` for the agents, a Tailwind v4 bridge and an HTML preview.

```
design-systems/<name>/
  system.json        palette, scales, component rules, do and don't
  themes/<theme>.json   color roles for one theme, plus optional scale overrides
```

## system.json

| Key | Meaning |
|---|---|
| `principles` | Two to five rules that decide arguments |
| `palette` | Raw colors by family and step. Components never use them |
| `scales` | `space`, `radius`, `font`, `text`, `leading`, `weight`, `shadow`, `duration`, `ease`, `container` |
| `components` | One rule per component: size, states, behavior |
| `do`, `dont` | Short lists the reviewer checks against |
| `defaultTheme` | Theme on `:root` |
| `darkTheme` | Optional. Used when the device prefers dark and no `data-theme` is set. Leave it out for a fixed theme |

## themes/&lt;theme&gt;.json

`colors` maps roles to a palette reference (`"{slate.50}"`) or a literal hex or `oklch()` value. Every theme defines all 14 required roles: `bg`, `surface`, `surface-raised`, `text`, `text-muted`, `border`, `border-strong`, `accent`, `accent-hover`, `on-accent`, `focus`, `success`, `warning`, `danger`. Extra roles are allowed; add them to every theme.

`overrides` changes scale values for that theme only, for example `{ "radius.md": "0px" }`.

## What `check` enforces

- Every required scale and color role exists, and every reference resolves.
- Text roles reach 4.5:1 and interface roles reach 3:1 (WCAG AA) in every theme.
- Interface durations are 300ms or less.

## Commands

```bash
node scripts/ds.mjs list
node scripts/ds.mjs new acme                                  # copy foundation into design-systems/acme
node scripts/ds.mjs new acme --dir projects/acme/design-system/acme   # or into one project
node scripts/ds.mjs check design-systems/acme
node scripts/ds.mjs preview design-systems/acme --out previews/acme.html
node scripts/ds.mjs build design-systems/acme --out projects/acme/app/styles --tailwind
```
