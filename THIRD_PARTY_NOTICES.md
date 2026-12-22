# Third-party notices

The design skills are vendored so a clone works on its own. They keep their original licenses, and their files are unmodified.

| Skill | Source | Pinned commit | License |
|---|---|---|---|
| `design-taste-frontend` (Taste Skill 2.6) | https://github.com/Leonxlnx/taste-skill | `bada7b70eb0c0f0d59ebfeac5c3022d54646b0eb` | [MIT](third_party/licenses/taste-skill-MIT.txt), Copyright (c) 2026 Leonxlnx |
| `impeccable` 4.13.20 | https://github.com/pbakaus/impeccable | `e5dff61ece40654c2c8e7eb0b8149eab3c3b25f7` | [Apache-2.0](third_party/licenses/impeccable-Apache-2.0.txt), [notices](third_party/licenses/impeccable-NOTICE.md) |
| `emil-design-eng`, `animate`, `review-animations`, `improve-animations`, `break-ui` | https://github.com/emilkowalski/skills | `82d613b20ae1ef6e8c1951232d8f8edabf784f95` | [MIT](third_party/licenses/emilkowalski-skills-MIT.txt), Copyright (c) 2026 Emil Kowalski |

## Left out

`design-taste-frontend/assets/photos/img` (65 MB of stock photographs) is not in this repository. `scripts/setup.sh --photos` fetches it from the pinned commit.

Fonts, icons and photographs inside the Taste Skill keep their own licenses (OFL, ISC, Unsplash License, CC0). The license files and `credits*.json` files sit beside them.

## Used at runtime, not vendored

- [Playwright MCP](https://github.com/microsoft/playwright-mcp) (Apache-2.0), started through `npx`.
- The Impeccable engine binary, which the skill's launcher downloads on first use and verifies against `engine-checksums.txt`.
