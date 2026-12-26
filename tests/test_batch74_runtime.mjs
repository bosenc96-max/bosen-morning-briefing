// R2 batch 74 (O330-O333): top-level section id hard fail, Agent
// tool in search text, breaking ds = published Beijing date.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
function loadSearchEntries() {
  const manifest = JSON.parse(fs.readFileSync(
    new URL('../data/search-index.json', import.meta.url), 'utf8'));
  return manifest.shards.flatMap((sh) => JSON.parse(fs.readFileSync(
    new URL('../' + sh.file, import.meta.url), 'utf8')).entries);
}


const build = fs.readFileSync(new URL('../scripts/build.mjs', import.meta.url), 'utf8');
function extract(name) {
  const m = build.match(new RegExp(`function ${name}[\\s\\S]*?\\n}`));
  assert.ok(m, `${name} present`);
  return m[0];
}
const preamble = build.slice(build.indexOf('const HTML_ENTITY_TABLE'),
  build.indexOf('function readUtf8'));
const api = eval(`(() => { ${preamble}
  ${extract('scanSections')}
  ${extract('publishedBeijingDate')}
  return { scanSections, publishedBeijingDate };
})()`);

test('O330 scanSections records depth; nested id-less stays legal', () => {
  const secs = api.scanSections(
    '<section id="d1206-a"><section><p>x</p></section></section>'
    + '<section><h2>no id</h2></section>').sections;
  const top = secs.filter((s) => s.depth === 0);
  assert.equal(top.length, 2);
  assert.equal(top.filter((s) => !(s.id && s.id.trim())).length, 1);
  assert.ok(build.includes('有顶层 <section> 缺非空 id'));
});

test('O331 hang comment names the trigger', () => {
  assert.ok(build.includes('R2-O331 (maintenance hang)'));
  assert.ok(build.includes('hyphenated'));
});

test('O332 agent search text includes row.tool', () => {
  assert.ok(build.includes(
    'collText(row.title, row.sub, row.ds, row.tool)'));
  const idx = { entries: loadSearchEntries() };
  const coll = JSON.parse(fs.readFileSync(
    new URL('../data/collections.json', import.meta.url), 'utf8'));
  for (const row of coll.agent.rows) {
    const e = idx.entries.find(
      (x) => x.anchorId === `coll-agent-${row.ds}`);
    assert.ok(e && e.text.includes(row.tool), row.ds);
  }
});

test('O333 breaking ds is published Beijing date, not slug date', () => {
  assert.equal(api.publishedBeijingDate(
    { publishedAt: '2026-12-01T20:30:00+00:00' }), '2026-12-02');
  assert.equal(api.publishedBeijingDate(
    { publishedAt: '2026-11-04', precision: 'date' }), '2026-11-04');
  const idx = { entries: loadSearchEntries() };
  const um = JSON.parse(fs.readFileSync(
    new URL('../data/updates-manifest.json', import.meta.url), 'utf8'));
  const byId = new Map(um.items.filter((i) => i.type === 'extra')
    .map((i) => [i.id, api.publishedBeijingDate(i)]));
  for (const e of idx.entries.filter((x) => x.type === 'breaking')) {
    assert.equal(e.ds, byId.get(e.anchorId), e.anchorId);
    assert.equal(e.date, `号外 · ${e.ds.slice(5)}`);
  }
  // The four known cross-day extras moved to publication day.
  assert.equal(byId.get('brk-2026-12-01-buffett'), '2026-12-02');
});
