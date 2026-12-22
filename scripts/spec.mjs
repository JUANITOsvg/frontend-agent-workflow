#!/usr/bin/env node
// Project spec: the contract between the interview and the build. No dependencies.
//   spec.mjs new <slug> --mode new|improve [--app <path>]
//   spec.mjs check <slug>      lists every unanswered question; exit 1 while any remain
//   spec.mjs render <slug>     writes SPEC.md and PRODUCT.md from spec.json
//   spec.mjs approve <slug>    records the user's approval of the current spec
//   spec.mjs status [<slug>]   exit 0 only when the current spec is approved
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PROJECTS = process.env.FRONTEND_PROJECTS_DIR ?? path.join(ROOT, 'projects');
const SUBFOLDERS = ['research', 'directions', 'design-system', 'reviews', 'qa'];

const filled = (value) => (Array.isArray(value) ? value.length > 0 : typeof value === 'string' ? value.trim() !== '' : value !== null && value !== undefined);
const get = (object, dotted) => dotted.split('.').reduce((value, key) => value?.[key], object);
const isDial = (value) => Number.isInteger(value) && value >= 1 && value <= 10;

// [field, question for the user, modes it applies to (default: both)]
const REQUIRED = [
  ['business.what', 'What does the business or product do, in one sentence?'],
  ['business.audience', 'Who is it for, and what situation are they in when they arrive?'],
  ['business.primaryAction', 'What is the one thing a visitor or user should do?'],
  ['business.differentiator', 'What is true of this product that a competitor could not claim?'],
  ['business.success', 'How will you know the result works?'],
  ['app.path', 'Where is the app, or where should it be created?'],
  ['app.stack', 'Which stack should it use? (improve: keep the current one unless you say otherwise)'],
  ['improve.problems', 'What bothers you about the current app? Plain words are fine.', ['improve']],
  ['improve.scope', 'Which pages or flows may change?', ['improve']],
  ['improve.mustNotChange', 'What must stay exactly as it is? (write "nothing" if everything may change)', ['improve']],
  ['improve.depth', 'How far should it go: "polish" (same identity), "restyle" (new look, same structure) or "redesign" (structure too)?', ['improve']],
  ['pages', 'Which pages or screens do you need, and what is each one for?'],
  ['inspiration', 'Which 2 to 5 sites or pages have a look you want to borrow from?'],
  ['avoid', 'What look or feel do you want to avoid?'],
  ['brand.voice', 'How should the copy sound? Name a brand or person that talks this way.'],
  ['brand.assets', 'Which brand assets exist (logo, colors, fonts, photos), and where are they? (write "none" if there are none)'],
  ['designSystem.source', 'Design system: "existing" (extract from the app or Figma), "library" (one from design-systems/) or "new"?'],
  ['designSystem.themes', 'Which themes should it have (light, dark, seasonal, per client)?'],
  ['designSystem.defaultTheme', 'Which theme is the default?'],
  ['designSystem.switching', 'How is the theme chosen: "fixed", "system" (follows the device) or "user" (a visible switch)?'],
  ['content.copy', 'Who writes the copy: "provided", "write" (we draft it) or "mixed"?'],
  ['content.images', 'Which images should be used: "provided", "licensed" (stock stand-ins) or "placeholder"?'],
  ['content.language', 'Which language or languages should it be in?'],
  ['quality.accessibility', 'Which accessibility level should it meet? (default: WCAG 2.2 AA)'],
];

const ENUMS = {
  mode: ['new', 'improve'],
  'improve.depth': ['polish', 'restyle', 'redesign'],
  'designSystem.source': ['existing', 'library', 'new'],
  'designSystem.switching': ['fixed', 'system', 'user'],
  'content.copy': ['provided', 'write', 'mixed'],
  'content.images': ['provided', 'licensed', 'placeholder'],
};

export function template(slug, mode, appPath) {
  return {
    slug,
    mode,
    app: { path: appPath ?? '', stack: '', runCommand: '', url: '' },
    business: { what: '', audience: '', primaryAction: '', differentiator: '', success: '', facts: [] },
    improve: { problems: [], scope: [], mustNotChange: [], depth: '' },
    pages: [],
    inspiration: [],
    competitors: [],
    avoid: [],
    brand: { voice: '', assets: [], commitments: [] },
    designSystem: { source: '', reference: '', themes: [], defaultTheme: '', switching: '' },
    dials: { variance: null, motion: null, density: null },
    content: { copy: '', images: '', language: '' },
    features: { forms: [], seo: true, integrations: [] },
    quality: { accessibility: 'WCAG 2.2 AA', viewports: [1440, 768, 375] },
    assumptions: [],
    openQuestions: [],
  };
}

export function checkSpec(spec) {
  const missing = [];
  const ask = (field, question) => missing.push({ field, question });

  for (const [field, question, modes] of REQUIRED) {
    if ((!modes || modes.includes(spec.mode)) && !filled(get(spec, field))) ask(field, question);
  }
  for (const [field, allowed] of Object.entries(ENUMS)) {
    const value = get(spec, field);
    if (filled(value) && !allowed.includes(value)) ask(field, `"${value}" is not valid. Use one of: ${allowed.join(', ')}.`);
  }

  const list = (field) => (Array.isArray(get(spec, field)) ? get(spec, field) : []);
  for (const [index, page] of list('pages').entries()) {
    const name = page.name || `page ${index + 1}`;
    if (!filled(page.name) || !filled(page.route)) ask(`pages[${index}]`, `What are the name and route of ${name}?`);
    if (!filled(page.purpose)) ask(`pages[${index}].purpose`, `What should a visitor get from ${name}?`);
    if (!filled(page.sections)) ask(`pages[${index}].sections`, `What must ${name} contain, in order of importance?`);
  }
  for (const [index, source] of list('inspiration').entries()) {
    const name = source.url || `reference ${index + 1}`;
    if (!/^https?:\/\//.test(source.url ?? '')) ask(`inspiration[${index}].url`, `What is the full URL of ${name}?`);
    if (!filled(source.take)) ask(`inspiration[${index}].take`, `What exactly do you like about ${name}: layout, type, color, motion, density, tone?`);
    if (!filled(source.appliesTo)) ask(`inspiration[${index}].appliesTo`, `Which of your pages should ${name} influence?`);
  }

  const { themes, defaultTheme, source, reference } = spec.designSystem ?? {};
  if (filled(themes) && filled(defaultTheme) && !themes.includes(defaultTheme)) {
    ask('designSystem.defaultTheme', `"${defaultTheme}" is not in the theme list (${themes.join(', ')}). Which one is the default?`);
  }
  if (['existing', 'library'].includes(source) && !filled(reference)) {
    ask('designSystem.reference', 'Which design system: the library name, the folder, or the Figma link?');
  }
  const dialQuestions = {
    variance: 'Layout, 1 (conventional) to 10 (experimental)?',
    motion: 'Motion, 1 (almost none) to 10 (cinematic)?',
    density: 'Density, 1 (airy) to 10 (packed)?',
  };
  for (const [dial, question] of Object.entries(dialQuestions)) {
    if (!isDial(spec.dials?.[dial])) ask(`dials.${dial}`, question);
  }
  if (filled(spec.openQuestions)) for (const question of spec.openQuestions) ask('openQuestions', question);
  return missing;
}

const canonical = (value) => {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') return `{${Object.keys(value).sort().map((k) => `${JSON.stringify(k)}:${canonical(value[k])}`).join(',')}}`;
  return JSON.stringify(value);
};
export const fingerprint = (spec) => crypto.createHash('sha256').update(canonical(spec)).digest('hex');

const bullets = (items, format = (x) => x) => (filled(items) ? items.map((item) => `- ${format(item)}`).join('\n') : '- None');
const join = (value) => (Array.isArray(value) ? value.join(', ') : value ?? '');

export function renderSpec(spec) {
  const improve = spec.mode !== 'improve' ? '' : `
## Current app

Depth: **${spec.improve.depth}**

**Problems**

${bullets(spec.improve.problems)}

**In scope**

${bullets(spec.improve.scope)}

**Must not change**

${bullets(spec.improve.mustNotChange)}
`;
  const pages = (spec.pages ?? []).map((page) => `### ${page.name} (\`${page.route}\`)

${page.purpose}

${page.primaryAction ? `Main action: ${page.primaryAction}\n\n` : ''}${bullets(page.sections)}${filled(page.states) ? `\n\nStates: ${join(page.states)}` : ''}`).join('\n\n');
  return `# Spec: ${spec.slug}

<!-- Generated by scripts/spec.mjs from spec.json. -->

| | |
|---|---|
| Mode | ${spec.mode} |
| App | \`${spec.app.path}\` |
| Stack | ${spec.app.stack} |
| Main action | ${spec.business.primaryAction} |
| Success | ${spec.business.success} |

## Business

${spec.business.what}

- For: ${spec.business.audience}
- Different because: ${spec.business.differentiator}
${filled(spec.business.facts) ? bullets(spec.business.facts, (fact) => `Fact: ${fact}`) : '- Facts: none given. Do not invent any.'}
${improve}
## Pages

${pages}

## Inspiration

${bullets(spec.inspiration, (s) => `${s.url}: take ${join(s.take)}. For: ${join(s.appliesTo)}.${filled(s.avoid) ? ` Leave out: ${join(s.avoid)}.` : ''}`)}

Competitors: ${join(spec.competitors) || 'none given'}

Avoid: ${join(spec.avoid)}

## Look

- Design system: ${spec.designSystem.source}${spec.designSystem.reference ? ` (${spec.designSystem.reference})` : ''}
- Themes: ${join(spec.designSystem.themes)}. Default: ${spec.designSystem.defaultTheme}. Switching: ${spec.designSystem.switching}.
- Dials: variance ${spec.dials.variance}, motion ${spec.dials.motion}, density ${spec.dials.density}
- Voice: ${spec.brand.voice}
- Brand assets: ${join(spec.brand.assets)}
- Commitments: ${join(spec.brand.commitments) || 'none'}

## Content and quality

- Copy: ${spec.content.copy}. Images: ${spec.content.images}. Language: ${spec.content.language}.
- Forms: ${join(spec.features?.forms) || 'none'}. SEO: ${spec.features?.seo ? 'yes' : 'no'}. Integrations: ${join(spec.features?.integrations) || 'none'}.
- Accessibility: ${spec.quality.accessibility}. Viewports: ${join(spec.quality.viewports)}.

## Assumptions

${bullets(spec.assumptions)}
`;
}

// PRODUCT.md follows the schema the Impeccable skill reads.
export function renderProduct(spec) {
  return `# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack
${spec.app.stack}

## Users
${spec.business.audience}

## Product Purpose
${spec.business.what} Main action: ${spec.business.primaryAction}. Success: ${spec.business.success}

## Positioning
${spec.business.differentiator}

## Brand Commitments
- Voice: ${spec.brand.voice}
- Assets: ${join(spec.brand.assets)}
${filled(spec.brand.commitments) ? bullets(spec.brand.commitments) : ''}
- Avoid: ${join(spec.avoid)}

## Evidence on Hand
${filled(spec.business.facts) ? bullets(spec.business.facts) : 'None given. Do not fabricate testimonials, customers, metrics or awards.'}

## Accessibility & Inclusion
${spec.quality.accessibility}
`;
}

const projectDir = (slug) => {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(slug ?? '')) throw new Error('slug must use a-z, 0-9 and -');
  return path.join(PROJECTS, slug);
};

function load(slug) {
  const file = path.join(projectDir(slug), 'spec.json');
  if (!fs.existsSync(file)) throw new Error(`${file} does not exist; run: node scripts/spec.mjs new ${slug} --mode new|improve`);
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    throw new Error(`${file}: ${error.message}`);
  }
}

export function approvalState(slug) {
  const file = path.join(projectDir(slug), 'approval.json');
  if (!fs.existsSync(file)) return 'not approved';
  return JSON.parse(fs.readFileSync(file, 'utf8')).fingerprint === fingerprint(load(slug)) ? 'approved' : 'changed since approval';
}

function reportMissing(slug, missing) {
  console.log(`${slug}: ${missing.length} question(s) open`);
  for (const { field, question } of missing) console.log(`  - [${field}] ${question}`);
}

const COMMANDS = {
  new(slug, option) {
    const dir = projectDir(slug);
    const mode = option('mode');
    if (!ENUMS.mode.includes(mode)) throw new Error('--mode must be new or improve');
    if (fs.existsSync(path.join(dir, 'spec.json'))) throw new Error(`${slug} already exists`);
    const app = option('app') ?? (mode === 'new' ? path.join(dir, 'app') : undefined);
    if (mode === 'improve' && (!app || !fs.existsSync(app))) throw new Error('--mode improve needs --app <path of the existing app>');
    for (const folder of SUBFOLDERS) fs.mkdirSync(path.join(dir, folder), { recursive: true });
    fs.writeFileSync(path.join(dir, 'spec.json'), `${JSON.stringify(template(slug, mode, path.resolve(app)), null, 2)}\n`);
    fs.writeFileSync(path.join(dir, 'LOG.md'), `# ${slug}\n\nStage log, newest last. The hub writes it so a later session can resume.\n`);
    console.log(`created ${dir}`);
    return 0;
  },
  check(slug) {
    const missing = checkSpec(load(slug));
    if (!missing.length) {
      console.log(`${slug}: spec is complete`);
      return 0;
    }
    reportMissing(slug, missing);
    return 1;
  },
  render(slug) {
    const spec = load(slug);
    const missing = checkSpec(spec);
    if (missing.length) {
      reportMissing(slug, missing);
      return 1;
    }
    for (const [name, text] of [['SPEC.md', renderSpec(spec)], ['PRODUCT.md', renderProduct(spec)]]) {
      fs.writeFileSync(path.join(projectDir(slug), name), text);
      console.log(`wrote ${path.join(projectDir(slug), name)}`);
    }
    return 0;
  },
  approve(slug) {
    const code = COMMANDS.render(slug);
    if (code) return code;
    const approval = { fingerprint: fingerprint(load(slug)), approvedAt: new Date().toISOString() };
    fs.writeFileSync(path.join(projectDir(slug), 'approval.json'), `${JSON.stringify(approval, null, 2)}\n`);
    console.log(`${slug}: approved`);
    return 0;
  },
  status(slug) {
    if (!slug) {
      const slugs = fs.existsSync(PROJECTS) ? fs.readdirSync(PROJECTS).filter((s) => fs.existsSync(path.join(PROJECTS, s, 'spec.json'))) : [];
      for (const s of slugs) console.log(`${s}: ${load(s).mode}, ${checkSpec(load(s)).length} open, ${approvalState(s)}`);
      if (!slugs.length) console.log('no projects yet');
      return 0;
    }
    const state = approvalState(slug);
    console.log(`${slug}: ${state}`);
    return state === 'approved' ? 0 : 1;
  },
};

function main(argv) {
  const [command, slug] = argv;
  const option = (name) => {
    const index = argv.indexOf(`--${name}`);
    return index === -1 ? undefined : argv[index + 1];
  };
  if (!Object.hasOwn(COMMANDS, command ?? '')) {
    console.error('usage: spec.mjs new <slug> --mode new|improve [--app <path>] | check <slug> | render <slug> | approve <slug> | status [<slug>]');
    return 2;
  }
  return COMMANDS[command](slug, option);
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
