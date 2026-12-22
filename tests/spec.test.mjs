import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { checkSpec, fingerprint, renderProduct, renderSpec, template } from '../scripts/spec.mjs';

const SCRIPT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'scripts', 'spec.mjs');
const fields = (spec) => checkSpec(spec).map((m) => m.field);

function complete(mode = 'new') {
  const spec = template('clinic', mode, '/tmp/clinic');
  spec.app.stack = 'static HTML/CSS';
  Object.assign(spec.business, {
    what: 'Family dental clinic.', audience: 'Nervous parents', primaryAction: 'Book a first visit',
    differentiator: 'Sedation on site', success: 'More first visits booked online',
  });
  if (mode === 'improve') spec.improve = { problems: ['Feels cold'], scope: ['/'], mustNotChange: ['booking API'], depth: 'restyle' };
  spec.pages = [{ name: 'Home', route: '/', purpose: 'Calm the visitor', sections: ['Hero', 'Team'] }];
  spec.inspiration = [{ url: 'https://aesop.com', take: ['type'], appliesTo: ['Home'] }];
  spec.avoid = ['clinical blue'];
  spec.brand = { voice: 'Warm and plain', assets: ['none'], commitments: [] };
  spec.designSystem = { source: 'new', reference: '', themes: ['light'], defaultTheme: 'light', switching: 'fixed' };
  spec.dials = { variance: 5, motion: 3, density: 3 };
  spec.content = { copy: 'write', images: 'placeholder', language: 'en' };
  return spec;
}

test('complete specs have no open questions', () => {
  assert.deepEqual(checkSpec(complete()), []);
  assert.deepEqual(checkSpec(complete('improve')), []);
});

test('an empty spec asks about improve fields only in improve mode', () => {
  assert.ok(!fields(template('a', 'new', '/x')).some((f) => f.startsWith('improve.')));
  assert.ok(fields(template('a', 'improve', '/x')).includes('improve.problems'));
});

test('a reference needs a URL, what to take and where it applies', () => {
  const spec = complete();
  spec.inspiration = [{ url: 'stripe.com' }];
  assert.deepEqual(fields(spec), ['inspiration[0].url', 'inspiration[0].take', 'inspiration[0].appliesTo']);
});

test('invalid values and contradictions are caught', () => {
  const spec = complete();
  spec.designSystem = { ...spec.designSystem, source: 'library', defaultTheme: 'dark' };
  spec.content.copy = 'maybe';
  spec.dials.motion = 11;
  spec.openQuestions = ['Is there a second location?'];
  assert.deepEqual(new Set(fields(spec)), new Set(['content.copy', 'designSystem.defaultTheme', 'designSystem.reference', 'dials.motion', 'openQuestions']));
});

test('fingerprint ignores key order and notices changes', () => {
  const spec = complete();
  const reordered = Object.fromEntries(Object.entries(spec).reverse());
  assert.equal(fingerprint(spec), fingerprint(reordered));
  reordered.avoid = ['beige'];
  assert.notEqual(fingerprint(spec), fingerprint(reordered));
});

test('rendered files forbid invented facts when none were given', () => {
  assert.match(renderSpec(complete()), /Do not invent any/);
  assert.match(renderProduct(complete()), /impeccable:product-schema 1/);
  assert.match(renderProduct(complete()), /Do not fabricate/);
});

test('command line: new, check, approve, then a change voids the approval', () => {
  const projects = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-test-'));
  const run = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8', env: { ...process.env, FRONTEND_PROJECTS_DIR: projects } });
  try {
    assert.equal(run('new', 'clinic', '--mode', 'new').status, 0);
    assert.equal(run('new', 'clinic', '--mode', 'new').status, 1);
    assert.equal(run('new', '../escape', '--mode', 'new').status, 1);
    assert.equal(run('new', 'old', '--mode', 'improve').status, 1);
    assert.equal(run('check', 'clinic').status, 1);
    assert.equal(run('approve', 'clinic').status, 1);
    assert.equal(run('status', 'clinic').status, 1);
    const file = path.join(projects, 'clinic', 'spec.json');
    fs.writeFileSync(file, JSON.stringify(complete()));
    assert.equal(run('approve', 'clinic').status, 0);
    assert.equal(run('status', 'clinic').status, 0);
    fs.writeFileSync(file, JSON.stringify({ ...complete(), avoid: ['beige'] }));
    const changed = run('status', 'clinic');
    assert.equal(changed.status, 1);
    assert.match(changed.stdout, /changed since approval/);
  } finally {
    fs.rmSync(projects, { recursive: true, force: true });
  }
});
