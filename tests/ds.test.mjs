import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { checkSystem, contrast, loadSystem, resolveColor, toCss, toPreview, toTailwind } from '../scripts/ds.mjs';

const FOUNDATION = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'design-systems', 'foundation');
const load = () => structuredClone(loadSystem(FOUNDATION));

test('foundation is valid', () => assert.deepEqual(checkSystem(load()), []));

test('contrast matches the WCAG reference values', () => {
  assert.equal(contrast('#000', '#ffffff').toFixed(2), '21.00');
  assert.equal(contrast('#777777', '#ffffff').toFixed(2), '4.48');
});

test('oklch is measured like its hex equivalent', () => {
  assert.ok(Math.abs(contrast('oklch(1 0 0)', '#000000') - 21) < 0.01);
  assert.ok(Math.abs(contrast('oklch(62.8% 0.2577 29.23)', '#ffffff') - contrast('#ff0000', '#ffffff')) < 0.05);
});

test('an unknown palette reference is reported', () => {
  assert.throws(() => resolveColor('{slate.42}', { slate: {} }), /unknown palette reference/);
  const loaded = load();
  loaded.themes[0].colors.accent = '{nope.1}';
  assert.match(checkSystem(loaded).join('\n'), /colors\.accent: unknown palette reference/);
});

test('low contrast fails', () => {
  const loaded = load();
  loaded.themes[0].colors['text-muted'] = '#cccccc';
  assert.match(checkSystem(loaded).join('\n'), /text-muted on bg is 1\.61:1, needs 4\.5:1/);
});

test('a missing role, a slow duration and CSS injection fail', () => {
  const loaded = load();
  delete loaded.themes[0].colors.focus;
  loaded.system.scales.duration.slow = '0.8s';
  loaded.system.scales.space['4'] = '1rem; } body { display: none';
  const errors = checkSystem(loaded).join('\n');
  assert.match(errors, /colors\.focus is missing/);
  assert.match(errors, /duration\.slow: 0\.8s must be a time of 300ms or less/);
  assert.match(errors, /space\.4: not a plain CSS value/);
});

test('darkTheme must be dark', () => {
  const loaded = load();
  loaded.system.darkTheme = 'grove';
  assert.match(checkSystem(loaded).join('\n'), /must name a theme with scheme "dark"/);
});

test('CSS has every theme, and themes reset overrides of other themes', () => {
  const css = toCss(load());
  for (const name of ['daylight', 'midnight', 'grove', 'signal']) assert.ok(css.includes(`[data-theme="${name}"]`));
  const rule = (name) => css.split(`[data-theme="${name}"] {`)[1].split('}')[0];
  assert.match(rule('signal'), /--ds-radius-md: 0px;/);
  assert.match(rule('daylight'), /--ds-radius-md: 8px;/);
  assert.match(css, /prefers-reduced-motion/);
});

test('Tailwind bridge points at variables that exist', () => {
  const loaded = load();
  const css = toCss(loaded);
  for (const [, name] of toTailwind(loaded).matchAll(/var\((--ds-[a-z0-9-]+)\)/g)) assert.ok(css.includes(`${name}:`), name);
});

test('preview escapes theme text', () => {
  const loaded = load();
  loaded.themes[0].mood = '<script>x</script>';
  assert.ok(!toPreview(loaded).includes('<script>'));
});
