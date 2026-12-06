// R2-O226..O230 search runtime tests (node --test).
// part-09.js / build.mjs SEARCH_HOOK are browser code with no DOM
// harness, so the pure functions are extracted verbatim from source
// and exercised directly; the tutorial fetch lifecycle (DOM-bound)
// is pinned statically.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const part09 = readFileSync(join(root, 'assets/js/parts/part-09.js'), 'utf8');
const buildMjs = readFileSync(join(root, 'scripts/build.mjs'), 'utf8');

function extractFn(src, name) {
  const start = src.indexOf('function ' + name + '(');
  assert.notEqual(start, -1, name + ' not found');
  let i = src.indexOf('{', start);
  let depth = 0;
  for (let j = i; j < src.length; j++) {
    if (src[j] === '{') depth++;
    else if (src[j] === '}') {
      depth--;
      if (depth === 0) return src.slice(start, j + 1);
    }
  }
  throw new Error('unbalanced ' + name);
}

const entry = (type, extra) => Object.assign({
  type, date: '2026-12-06', anchorId: 'a1', title: 'T', text: 'body',
}, extra || {});

for (const [label, src] of [['part-09', part09], ['build.mjs SEARCH_HOOK', buildMjs]]) {
  const validSearchIndex = eval('(' + extractFn(src, 'validSearchIndex') + ')');

  test(`O228/O229 validSearchIndex (${label}): empty and unknown-type rejected`, () => {
    assert.equal(validSearchIndex({ totalEntries: 0, entries: [] }), false);
    assert.equal(validSearchIndex({ entries: [] }), false);
    assert.equal(validSearchIndex({ totalEntries: 1, entries: [entry('bogus')] }), false);
    // R2-O307: Object.prototype property names must not pass
    // the type whitelist via inheritance.
    for (const t of ['constructor', 'toString', '__proto__',
                     'hasOwnProperty', 'valueOf']) {
      assert.equal(validSearchIndex(
        { totalEntries: 1, entries: [entry(t)] }), false, t);
    }
    assert.equal(validSearchIndex({ totalEntries: 1, entries: [entry('')] }), false);
    assert.equal(validSearchIndex({ totalEntries: 1, entries: [entry('Issue')] }), false);
    for (const t of ['issue', 'issue-section', 'breaking', 'collection',
                     'anime', 'agent', 'extra']) {
      assert.equal(validSearchIndex({ totalEntries: 1, entries: [entry(t)] }), true, t);
    }
    // Optional fields: absent is fine, present-but-wrong-type is not.
    assert.equal(validSearchIndex({ entries: [entry('collection')] }), true);
    assert.equal(validSearchIndex(
      { entries: [entry('collection', { moreBtnId: 'm1' })] }), true);
    assert.equal(validSearchIndex(
      { entries: [entry('collection', { moreBtnId: 7 })] }), false);
    assert.equal(validSearchIndex({ totalEntries: 2, entries: [entry('issue')] }), false);
    assert.equal(validSearchIndex(null), false);
  });
}

test('O230 snippetHtml drops length-shifting Unicode spans, marks normal hits', () => {
  const esc = eval('(' + extractFn(part09, 'esc') + ')');
  const mergeTokSpans = eval('(' + extractFn(part09, 'mergeTokSpans') + ')');
  const snippetHtml = eval('(' + extractFn(part09, 'snippetHtml') + ')');
  // 'İ'.toLowerCase() is 2 code units: offsets on the lowered
  // string shift by one; the span must be dropped, not mis-marked.
  const text = 'aİbc TARGET here';
  const pos = text.toLowerCase().indexOf('target');
  const html = snippetHtml({ text }, ['target'], pos);
  assert.ok(!html.includes('<mark>'), html);
  assert.ok(html.includes('TARGET'), html);
  const ok = snippetHtml({ text: 'hello TARGET here' }, ['target'], 6);
  assert.ok(ok.includes('<mark>TARGET</mark>'), ok);
});

test('O226/O227 tutorial fetch lifecycle pins (part-09)', () => {
  for (const pin of [
    'var tutFetchInFlight = false;',
    'var tutLastFailAt = 0;',
    'var TUT_RETRY_COOLDOWN_MS = 45000;',
    '(Date.now() - tutLastFailAt) < TUT_RETRY_COOLDOWN_MS',
    'window.__fetchWithTimeout(u, null, 15000)',
    'tutFetchInFlight = false;\n              tutLastFailAt = Date.now();',
    'loadExternalTutorialIndex();\n            return true;',
  ]) assert.ok(part09.includes(pin), pin);
  assert.ok(!part09.includes('tutFetchStarted'), 'old lock name gone');
});
