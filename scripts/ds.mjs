#!/usr/bin/env node
// Design-system compiler. No dependencies.
//   ds.mjs list
//   ds.mjs new <name> [--from foundation] [--dir <target folder>]
//   ds.mjs check <system folder>
//   ds.mjs build <system folder> --out <folder> [--tailwind]
//   ds.mjs preview <system folder> --out <file.html>
// Format: design-systems/README.md
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const LIBRARY = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'design-systems');

export const REQUIRED_SCALES = ['space', 'radius', 'font', 'text', 'leading', 'weight', 'shadow', 'duration', 'ease', 'container'];
export const REQUIRED_COLORS = [
  'bg', 'surface', 'surface-raised', 'text', 'text-muted', 'border', 'border-strong',
  'accent', 'accent-hover', 'on-accent', 'focus', 'success', 'warning', 'danger',
];
// [foreground, background, minimum WCAG contrast ratio]
export const CONTRAST_PAIRS = [
  ['text', 'bg', 4.5], ['text', 'surface', 4.5], ['text', 'surface-raised', 4.5],
  ['text-muted', 'bg', 4.5], ['text-muted', 'surface', 4.5], ['text-muted', 'surface-raised', 4.5],
  ['on-accent', 'accent', 4.5], ['on-accent', 'accent-hover', 4.5],
  ['accent', 'bg', 3], ['focus', 'bg', 3], ['focus', 'surface', 3], ['border-strong', 'bg', 3],
  ['success', 'bg', 4.5], ['warning', 'bg', 4.5], ['danger', 'bg', 4.5],
];
const MAX_UI_DURATION_MS = 300;

const NAME = /^[a-z0-9][a-z0-9-]*$/;

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    throw new Error(`${file}: ${error.message}`);
  }
}

export function loadSystem(dir) {
  const system = readJson(path.join(dir, 'system.json'));
  const themesDir = path.join(dir, 'themes');
  const files = fs.existsSync(themesDir) ? fs.readdirSync(themesDir).filter((f) => f.endsWith('.json')).sort() : [];
  const themes = files.map((file) => ({ file, ...readJson(path.join(themesDir, file)) }));
  return { system, themes };
}

// "{sand.50}" looks up palette.sand["50"]; anything else is a literal.
export function resolveColor(value, palette) {
  const ref = /^\{([a-z0-9-]+)\.([a-z0-9-]+)\}$/.exec(value ?? '');
  if (!ref) return value;
  const found = palette?.[ref[1]]?.[ref[2]];
  if (found === undefined) throw new Error(`unknown palette reference ${value}`);
  return found;
}

const linear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const clamp = (c) => Math.min(1, Math.max(0, c));

function toLinearRgb(color) {
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color ?? '');
  if (hex) {
    const full = hex[1].length === 3 ? [...hex[1]].map((c) => c + c).join('') : hex[1];
    return [0, 2, 4].map((i) => linear(parseInt(full.slice(i, i + 2), 16) / 255));
  }
  const ok = /^oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)(?:deg)?\s*\)$/i.exec(color ?? '');
  if (ok) {
    const L = Number(ok[1]) / (ok[2] ? 100 : 1);
    const hue = (Number(ok[4]) * Math.PI) / 180;
    const a = Number(ok[3]) * Math.cos(hue);
    const b = Number(ok[3]) * Math.sin(hue);
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    return [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ].map(clamp);
  }
  throw new Error(`cannot measure color "${color}"; use an opaque #rgb, #rrggbb or oklch(L C H)`);
}

export function contrast(foreground, background) {
  const luminance = (color) => {
    const [r, g, b] = toLinearRgb(color);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [light, dark] = [luminance(foreground), luminance(background)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

function durationMs(value) {
  const match = /^([\d.]+)(ms|s)$/.exec(value);
  return match ? Number(match[1]) * (match[2] === 's' ? 1000 : 1) : NaN;
}

function checkScales(system, errors) {
  for (const scale of REQUIRED_SCALES) {
    if (!system.scales?.[scale] || !Object.keys(system.scales[scale]).length) errors.push(`scales.${scale} is missing or empty`);
  }
  for (const [scale, entries] of Object.entries(system.scales ?? {})) {
    if (!NAME.test(scale)) errors.push(`scales.${scale}: names use a-z, 0-9 and -`);
    for (const [key, value] of Object.entries(entries)) checkEntry(scale, key, value, `scales.${scale}.${key}`, errors);
  }
}

function checkEntry(scale, key, value, where, errors) {
  if (!NAME.test(key)) errors.push(`${where}: names use a-z, 0-9 and -`);
  if (!['string', 'number'].includes(typeof value) || /[;{}<]/.test(String(value))) errors.push(`${where}: not a plain CSS value`);
  if (scale === 'duration' && !(durationMs(String(value)) <= MAX_UI_DURATION_MS)) {
    errors.push(`${where}: ${value} must be a time of ${MAX_UI_DURATION_MS}ms or less`);
  }
}

function checkTheme(theme, system, errors) {
  const where = `themes/${theme.file}`;
  if (!NAME.test(theme.name ?? '')) errors.push(`${where}: name must use a-z, 0-9 and -`);
  if (!['light', 'dark'].includes(theme.scheme)) errors.push(`${where}: scheme must be "light" or "dark"`);

  const colors = {};
  for (const [role, value] of Object.entries(theme.colors ?? {})) {
    if (!NAME.test(role)) errors.push(`${where}: colors.${role}: names use a-z, 0-9 and -`);
    try {
      colors[role] = resolveColor(value, system.palette);
      toLinearRgb(colors[role]);
    } catch (error) {
      errors.push(`${where}: colors.${role}: ${error.message}`);
      delete colors[role];
    }
  }
  for (const role of REQUIRED_COLORS) {
    if (!(role in (theme.colors ?? {}))) errors.push(`${where}: colors.${role} is missing`);
  }
  for (const [fg, bg, minimum] of CONTRAST_PAIRS) {
    if (!colors[fg] || !colors[bg]) continue;
    const ratio = contrast(colors[fg], colors[bg]);
    if (ratio < minimum) errors.push(`${where}: ${fg} on ${bg} is ${ratio.toFixed(2)}:1, needs ${minimum}:1`);
  }
  for (const [key, value] of Object.entries(theme.overrides ?? {})) {
    const [scale, entry] = key.split('.');
    if (system.scales?.[scale]?.[entry] === undefined) errors.push(`${where}: overrides.${key} does not exist in scales`);
    else checkEntry(scale, entry, value, `${where}: overrides.${key}`, errors);
  }
}

export function checkSystem({ system, themes }) {
  const errors = [];
  if (!NAME.test(system.name ?? '')) errors.push('name must use a-z, 0-9 and -');
  checkScales(system, errors);
  if (!themes.length) errors.push('themes/ needs at least one theme');
  const names = themes.map((t) => t.name);
  for (const name of new Set(names.filter((n, i) => names.indexOf(n) !== i))) errors.push(`theme name "${name}" is used twice`);
  if (!names.includes(system.defaultTheme)) errors.push(`defaultTheme "${system.defaultTheme}" is not in themes/`);
  if (system.darkTheme) {
    const dark = themes.find((t) => t.name === system.darkTheme);
    if (dark?.scheme !== 'dark') errors.push(`darkTheme "${system.darkTheme}" must name a theme with scheme "dark"`);
  }
  for (const theme of themes) checkTheme(theme, system, errors);
  return errors;
}

function themeDeclarations(theme, system) {
  return [
    `color-scheme: ${theme.scheme};`,
    ...Object.entries(theme.colors).map(([role, value]) => `--ds-color-${role}: ${resolveColor(value, system.palette)};`),
    ...Object.entries(theme.overrides ?? {}).map(([key, value]) => `--ds-${key.replace('.', '-')}: ${value};`),
  ];
}

// A theme without an override must fall back to the base scale, also when nested in a theme that has one.
function withResets(theme, themes, system) {
  const overridden = new Set(themes.flatMap((t) => Object.keys(t.overrides ?? {})));
  const base = Object.fromEntries([...overridden].map((key) => {
    const [scale, entry] = key.split('.');
    return [key, system.scales[scale][entry]];
  }));
  return { ...theme, overrides: { ...base, ...theme.overrides } };
}

const block = (selector, lines, indent = '') => `${indent}${selector} {\n${lines.map((l) => `${indent}  ${l}`).join('\n')}\n${indent}}\n`;

export function toCss({ system, themes }) {
  const complete = themes.map((t) => withResets(t, themes, system));
  const byName = (name) => complete.find((t) => t.name === name);
  const scales = Object.entries(system.scales).flatMap(([scale, entries]) =>
    Object.entries(entries).map(([key, value]) => `--ds-${scale}-${key}: ${value};`));

  const parts = [
    `/* Generated from design system "${system.name}" by scripts/ds.mjs. Edit the JSON, not this file. */\n`,
    block(':root', [...scales, ...themeDeclarations(byName(system.defaultTheme), system)]),
  ];
  if (system.darkTheme) {
    parts.push(`@media (prefers-color-scheme: dark) {\n${block(':root:not([data-theme])', themeDeclarations(byName(system.darkTheme), system), '  ')}}\n`);
  }
  for (const theme of complete) parts.push(block(`[data-theme="${theme.name}"]`, themeDeclarations(theme, system)));
  parts.push(`@media (prefers-reduced-motion: reduce) {\n${block(':root', Object.keys(system.scales.duration).map((key) => `--ds-duration-${key}: 0.01ms;`), '  ')}}\n`);
  return parts.join('\n');
}

const TAILWIND_NAMESPACES = {
  space: 'spacing', radius: 'radius', font: 'font', text: 'text', leading: 'leading',
  weight: 'font-weight', shadow: 'shadow', ease: 'ease', container: 'container',
};

export function toTailwind({ system, themes }) {
  const roles = [...new Set(themes.flatMap((t) => Object.keys(t.colors)))];
  const lines = roles.map((role) => `--color-${role}: var(--ds-color-${role});`);
  for (const [scale, namespace] of Object.entries(TAILWIND_NAMESPACES)) {
    for (const key of Object.keys(system.scales[scale])) lines.push(`--${namespace}-${key}: var(--ds-${scale}-${key});`);
  }
  return `/* Tailwind v4 bridge. Import after tailwindcss and tokens.css. */\n${block('@theme inline', ['--color-*: initial;', ...lines])}`;
}

export function toDesignMd({ system, themes }) {
  const list = (items) => (items ?? []).map((item) => `- ${item}`).join('\n');
  const table = (scale) => Object.entries(system.scales[scale]).map(([key, value]) => `| \`--ds-${scale}-${key}\` | ${value} |`).join('\n');
  const roles = [...new Set(themes.flatMap((t) => Object.keys(t.colors)))];
  const colorRows = roles.map((role) => `| \`--ds-color-${role}\` | ${themes.map((t) => (t.colors[role] ? resolveColor(t.colors[role], system.palette) : '')).join(' | ')} |`);
  return `# Design System: ${system.name}

<!-- Generated by scripts/ds.mjs. Edit system.json and themes/, then rebuild. -->

## Overview

${system.description ?? ''}

${list(system.principles)}

Components use only the \`--ds-*\` tokens. A raw color, size, easing or duration in a component is a defect.

## Colors

Default theme: \`${system.defaultTheme}\`.${system.darkTheme ? ` Automatic dark theme: \`${system.darkTheme}\`.` : ''} Select a theme with \`data-theme="<name>"\` on \`<html>\` or on any section.

| Token | ${themes.map((t) => `${t.name} (${t.scheme})`).join(' | ')} |
|---|${themes.map(() => '---').join('|')}|
${colorRows.join('\n')}

## Typography

| Token | Value |
|---|---|
${['font', 'text', 'leading', 'weight'].map(table).join('\n')}

## Layout

| Token | Value |
|---|---|
${['space', 'container'].map(table).join('\n')}

## Elevation & Depth

| Token | Value |
|---|---|
${table('shadow')}

## Shapes

| Token | Value |
|---|---|
${table('radius')}

## Motion

| Token | Value |
|---|---|
${['duration', 'ease'].map(table).join('\n')}

## Components

${Object.entries(system.components ?? {}).map(([name, rule]) => `### ${name}\n\n${rule}`).join('\n\n')}

## Do's and Don'ts

**Do**

${list(system.do)}

**Don't**

${list(system.dont)}
`;
}

const escapeHtml = (text) => String(text ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function toPreview(loaded) {
  const { system, themes } = loaded;
  const panel = (theme) => `
<section data-theme="${theme.name}">
  <header><h2>${escapeHtml(theme.label ?? theme.name)}</h2><p>${escapeHtml(theme.mood)}</p></header>
  <div class="swatches">${Object.keys(theme.colors).map((role) => `<div><i style="background:var(--ds-color-${role})"></i>${role}</div>`).join('')}</div>
  <div class="type">${Object.keys(system.scales.text).reverse().map((size) => `<p style="font-size:var(--ds-text-${size})">${size}: The quick brown fox</p>`).join('')}</div>
  <div class="card">
    <h3>Card on a raised surface</h3>
    <p>Muted supporting text, at reading size.</p>
    <label>Email <input type="email" value="name@example.com"></label>
    <div class="row"><button class="primary">Primary action</button><button>Secondary</button></div>
    <p class="row"><b class="success">Success</b><b class="warning">Warning</b><b class="danger">Danger</b></p>
  </div>
</section>`;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(system.name)}: themes</title>
<style>
${toCss(loaded)}
* { box-sizing: border-box; margin: 0; }
body { font-family: var(--ds-font-body); line-height: var(--ds-leading-body, 1.5); }
section { background: var(--ds-color-bg); color: var(--ds-color-text); padding: 48px clamp(16px, 5vw, 80px); display: grid; gap: 32px; }
h2, h3 { font-family: var(--ds-font-display); }
header p, .card > p { color: var(--ds-color-text-muted); }
.swatches { display: grid; grid-template-columns: repeat(auto-fill, minmax(112px, 1fr)); gap: 12px; font-size: 13px; }
.swatches i { display: block; height: 48px; border: 1px solid var(--ds-color-border); border-radius: var(--ds-radius-md, 0); margin-bottom: 4px; }
.type { overflow: hidden; } .type p { font-family: var(--ds-font-display); line-height: 1.15; white-space: nowrap; }
.card { background: var(--ds-color-surface-raised); border: 1px solid var(--ds-color-border); border-radius: var(--ds-radius-lg, 0); padding: 24px; display: grid; gap: 16px; max-width: 480px; }
input { display: block; width: 100%; font: inherit; color: inherit; background: var(--ds-color-bg); border: 1px solid var(--ds-color-border-strong); border-radius: var(--ds-radius-md, 0); padding: 10px 12px; }
.row { display: flex; flex-wrap: wrap; gap: 12px; }
button { font: inherit; min-height: 44px; padding: 0 20px; cursor: pointer; color: var(--ds-color-text); background: transparent; border: 1px solid var(--ds-color-border-strong); border-radius: var(--ds-radius-md, 0); transition: transform var(--ds-duration-fast, 150ms) var(--ds-ease-out, ease-out); }
button:active { transform: scale(0.97); }
.primary { background: var(--ds-color-accent); color: var(--ds-color-on-accent); border-color: transparent; }
@media (hover: hover) { .primary:hover { background: var(--ds-color-accent-hover); } }
:focus-visible { outline: 2px solid var(--ds-color-focus); outline-offset: 2px; }
.success { color: var(--ds-color-success); } .warning { color: var(--ds-color-warning); } .danger { color: var(--ds-color-danger); }
.card .success, .card .warning, .card .danger { background: var(--ds-color-bg); padding: 2px 8px; }
</style></head><body>${themes.map(panel).join('')}
</body></html>
`;
}

function write(file, text) {
  fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  fs.writeFileSync(file, text);
  console.log(`wrote ${file}`);
}

function createSystem(name, from, targetDir) {
  if (!NAME.test(name ?? '')) throw new Error('name must use a-z, 0-9 and -');
  const source = path.join(LIBRARY, from);
  const target = targetDir ?? path.join(LIBRARY, name);
  if (!fs.existsSync(path.join(source, 'system.json'))) throw new Error(`no design system "${from}" in design-systems/`);
  if (fs.existsSync(target)) throw new Error(`${target} already exists`);
  fs.cpSync(source, target, { recursive: true });
  const file = path.join(target, 'system.json');
  fs.writeFileSync(file, `${JSON.stringify({ ...readJson(file), name }, null, 2)}\n`);
  console.log(`created ${target}`);
}

function main(argv) {
  const option = (name) => {
    const index = argv.indexOf(`--${name}`);
    if (index === -1) return undefined;
    const value = argv[index + 1];
    if (!value || value.startsWith('--')) throw new Error(`--${name} needs a value`);
    return value;
  };
  const [command, target] = argv;
  if (command === 'list') {
    for (const name of fs.readdirSync(LIBRARY).filter((d) => fs.existsSync(path.join(LIBRARY, d, 'system.json')))) {
      const { system, themes } = loadSystem(path.join(LIBRARY, name));
      console.log(`${name}: ${system.description}\n  themes: ${themes.map((t) => `${t.name} (${t.scheme})`).join(', ')}`);
    }
    return 0;
  }
  if (command === 'new') {
    createSystem(target, option('from') ?? 'foundation', option('dir'));
    return 0;
  }
  if (!['check', 'build', 'preview'].includes(command) || !target) {
    console.error('usage: ds.mjs list | new <name> [--from <system>] [--dir <folder>] | check <dir> | build <dir> --out <dir> [--tailwind] | preview <dir> --out <file>');
    return 2;
  }
  const loaded = loadSystem(target);
  const errors = checkSystem(loaded);
  if (errors.length) {
    console.error(`${errors.length} problem(s) in ${target}:\n${errors.map((e) => `  - ${e}`).join('\n')}`);
    return 1;
  }
  console.log(`${loaded.system.name}: valid, ${loaded.themes.length} theme(s), contrast passes`);
  if (command === 'check') return 0;
  const out = option('out');
  if (!out) throw new Error(`${command} needs --out`);
  if (command === 'preview') {
    write(out, toPreview(loaded));
    return 0;
  }
  write(path.join(out, 'tokens.css'), toCss(loaded));
  write(path.join(out, 'DESIGN.md'), toDesignMd(loaded));
  if (argv.includes('--tailwind')) write(path.join(out, 'tailwind-theme.css'), toTailwind(loaded));
  return 0;
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
