// R2 batch 71 (O318-O322) runtime/static tests.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const build = fs.readFileSync(new URL('../scripts/build.mjs', import.meta.url), 'utf8');
const gate = fs.readFileSync(new URL('../scripts/site_quality.py', import.meta.url), 'utf8');

function extract(name) {
  const m = build.match(new RegExp(`function ${name}[\\s\\S]*?\\n}`));
  assert.ok(m, `${name} present`);
  return m[0];
}
function load(...names) {
  const src = names.map(extract).join('\n');
  return eval(`(() => { ${src}\n return { ${names.join(', ')} }; })()`);
}

test('O319 keyItems round-robin covers five dates before seconds', () => {
  const { pregenKeyItems } = load('pregenKeyItems');
  const week = ['2026-11-30', '2026-12-01', '2026-12-02',
    '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'];
  const data = {};
  for (const ds of week) {
    data[ds] = { quickread: [{ t: `A-${ds}`, href: '#a' }, { t: `B-${ds}`, href: '#b' }] };
  }
  const items = pregenKeyItems(week, data);
  assert.deepEqual(items.map((i) => i.ds), week.slice(0, 5));
  assert.ok(items.every((i) => i.t.startsWith('A-')));
  // Short week: seconds fill only after every first is taken.
  const short = pregenKeyItems(week.slice(0, 3), data);
  assert.deepEqual(short.map((i) => i.t),
    ['A-2026-11-30', 'A-2026-12-01', 'A-2026-12-02',
     'B-2026-11-30', 'B-2026-12-01']);
  // Exact-title dedup still applies across rounds (O320 group).
  data['2026-12-01'].quickread[0].t = 'A-2026-11-30';
  const dedup = pregenKeyItems(week.slice(0, 3), data);
  assert.equal(dedup.filter((i) => i.t === 'A-2026-11-30').length, 1);
  // Headlines fallback unchanged (one candidate per day).
  const hl = {};
  for (const ds of week) hl[ds] = { headlines: [{ titles: [`H-${ds}`] }] };
  assert.deepEqual(pregenKeyItems(week, hl).map((i) => i.ds), week.slice(0, 5));
  // Derivation algorithm is a hashed input (O029 group), so a
  // keyItems-only change still bumps buildVersion / ?v= cache key.
  assert.ok(build.includes("readUtf8('scripts/build.mjs'),"));
  // Gate mirror carries the same round-robin.
  assert.ok(gate.includes('for rnd in range(2):'));
  assert.ok(gate.includes('R2-O319 mirror'));
});

test('O318 week windows bound derives from date span', () => {
  assert.ok(!build.includes('back < 520'));
  assert.ok(build.includes('const maxBack = Math.ceil((latest - first) / (7 * 86400000)) + 2;'));
  const { pregenParseDate, pregenDsOf, pregenAllWindows } =
    load('pregenParseDate', 'pregenDsOf', 'pregenAllWindows');
  // >10 years apart: both ends still land in generated windows.
  const spans = pregenAllWindows(['2015-01-05', '2026-12-06']);
  assert.equal(spans[0][0], '2015-01-05');
  assert.equal(spans[spans.length - 1][0], '2026-12-06');
});

test('O321 joint recommendation keeps full title', () => {
  const { pregenStripOuterParens, pregenParseTtl } =
    load('pregenStripOuterParens', 'pregenParseTtl');
  assert.deepEqual(pregenParseTtl('今日推荐：《甲》与《乙》——双书联读'),
    { title: '《甲》与《乙》——双书联读', sub: '' });
  assert.deepEqual(pregenParseTtl('《甲》——作者'),
    { title: '《甲》', sub: '作者' });
  assert.ok(gate.includes('R2-O321 mirror'));
});

test('O322 agent tool lead-first, title/body fallback, else unclassified', () => {
  assert.ok(build.includes("pickLeadTool(agentLead) || pickTool(entry.agent.title || '') || pickTool(agentTxt)"));
  assert.ok(gate.includes("tool=_pick_lead(agent_lead) or _pick(e['agent'].get('title') or '') or _pick(txt)"));
  // Stock agent rows keep a known tool after the switch, and 2026-12-08 stays in Antigravity.
  const coll = JSON.parse(fs.readFileSync(
    new URL('../data/collections.json', import.meta.url), 'utf8'));
  const tools = new Set(['Muse Code', 'Claude Code', 'Codex',
    'Antigravity', 'Gemini CLI', 'DeepSeek Harness']);
  assert.ok(coll.agent.rows.length > 0);
  for (const r of coll.agent.rows) assert.ok(tools.has(r.tool), JSON.stringify(r));
  const dec08 = coll.agent.rows.find((r) => r.ds === '2026-12-08');
  assert.equal(dec08 && dec08.tool, 'Antigravity');
});
