import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const AGENTS = path.join(ROOT, '.claude', 'agents');
const read = (...parts) => fs.readFileSync(path.join(ROOT, ...parts), 'utf8');
const agents = fs.readdirSync(AGENTS).map((file) => {
  const text = fs.readFileSync(path.join(AGENTS, file), 'utf8');
  const [, front, body] = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text);
  const field = (name) => new RegExp(`^${name}: (.+)$`, 'm').exec(front)?.[1];
  return { file, front, body, name: field('name'), tools: field('tools').split(', '), description: field('description') };
});
const byName = Object.fromEntries(agents.map((a) => [a.name, a]));

test('every spoke is named after its file, described and bound to the contract', () => {
  for (const agent of agents) {
    assert.equal(agent.file, `${agent.name}.md`);
    assert.ok(agent.description.length > 60, agent.name);
    assert.ok(!agent.description.includes(': '), `${agent.name}: ": " breaks YAML`);
    assert.match(agent.front, /skills:\n {2}- spoke-contract/);
  }
});

test('no spoke can start other agents', () => {
  for (const agent of agents) assert.ok(!agent.tools.some((t) => t.startsWith('Agent')), agent.name);
  assert.equal(JSON.parse(read('.claude', 'settings.json')).env.CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH, '1');
});

test('reviewing spokes have no Edit tool', () => {
  for (const name of ['scout', 'auditor', 'design-reviewer', 'motion-specialist', 'qa-tester']) assert.ok(!byName[name].tools.includes('Edit'), name);
});

test('each browser spoke owns a separate browser', () => {
  for (const agent of agents) {
    const granted = agent.tools.find((t) => t.startsWith('mcp__'));
    const server = /mcpServers:\n {2}- ([a-z-]+):/.exec(agent.front)?.[1];
    assert.equal(granted, server && `mcp__${server}__*`, agent.name);
  }
  const servers = agents.flatMap((a) => /mcpServers:\n {2}- ([a-z-]+):/.exec(a.front)?.[1] ?? []);
  assert.equal(new Set(servers).size, servers.length);
});

test('the hub lists exactly the spokes that exist', () => {
  const table = read('.claude', 'skills', 'frontend', 'SKILL.md').split('## Spokes')[1].split('## Brief template')[0];
  const listed = [...table.matchAll(/^\| `([a-z-]+)` \|/gm)].map((m) => m[1]);
  assert.deepEqual(listed.sort(), agents.map((a) => a.name).sort());
});

test('every bundled skill file a spoke reads exists', () => {
  for (const agent of agents) {
    const bases = [...agent.body.matchAll(/`<repository>\/([^`\s]+)/g)].map((m) => m[1]);
    for (const target of bases) assert.ok(fs.existsSync(path.join(ROOT, target)), `${agent.name}: ${target}`);
  }
  const reviewer = ['critique-rubric.md', 'audit.md', 'layout.md', 'typeset.md', 'clarify.md'];
  for (const file of reviewer) assert.ok(fs.existsSync(path.join(ROOT, '.claude/skills/impeccable/reference', file)), file);
  for (const file of ['improve-animations/AUDIT.md', 'review-animations/STANDARDS.md', 'emil-design-eng/SKILL.md', 'break-ui/CATALOG.md']) {
    assert.ok(fs.existsSync(path.join(ROOT, '.claude/skills', file)), file);
  }
});
