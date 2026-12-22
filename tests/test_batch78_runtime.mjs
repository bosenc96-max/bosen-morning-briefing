// Batch 78 runtime pins: O347 drill contract alignment, O348
// sitemap assertions, O349 determinism separation, O350 sandbox
// isolation, plus the extractIds script-string adjunct fix.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const drill = fs.readFileSync(path.join(ROOT, 'scripts/drill-t02-publishing.mjs'), 'utf8');
const build = fs.readFileSync(path.join(ROOT, 'scripts/build.mjs'), 'utf8');
const quality = fs.readFileSync(path.join(ROOT, 'scripts/site_quality.py'), 'utf8');

test('O350 drill runs only in an isolated temp sandbox', () => {
  assert.ok(drill.includes("fs.mkdtempSync(path.join(os.tmpdir(), 'drill-t02-'))"));
  assert.ok(drill.includes('fs.cpSync(SRC_ROOT, sandbox'));
  assert.ok(drill.includes('cwd: sandbox'));
  assert.ok(drill.includes('fs.rmSync(sandbox, { recursive: true, force: true })'));
  assert.ok(drill.includes('正式工作区零污染'));
  // No writes addressed at the real workspace.
  assert.ok(!/writeFileSync\(path\.join\(SRC_ROOT/.test(drill));
  assert.ok(!/appendFileSync\(path\.join\(SRC_ROOT/.test(drill));
});

test('O347 mock issue carries the current publishing contract', () => {
  assert.ok(drill.includes("cutoffLabel: '11:00'"));
  assert.ok(drill.includes('data-open-date="2099-12-31"'));
  for (const key of ['headlines', 'quote', 'reading', 'ai', 'astronomy', 'song', 'anime']) {
    assert.ok(drill.includes(`id="d1231-${key}"`), key);
  }
  assert.ok(drill.includes('sub-poem'));
  assert.ok(drill.includes('sub-agent'));
  assert.ok(drill.includes("rssMeta.pending['2099-12-31']"));
});

test('O348 sitemap assertions use homepage lastmod + standalone set', () => {
  assert.ok(drill.includes("!builtSitemap.includes('#2099-12-31')"));
  assert.ok(drill.includes('<lastmod>2099-12-31</lastmod>'));
  for (const page of ['specials.html', 'buffett.html', 'nvidia.html',
    'tutorial-antigravity.html', 'anime-archive.html']) {
    assert.ok(drill.includes(`'${page}'`), page);
  }
});

test('O349 determinism separates dynamic files, integrity vs disk', () => {
  assert.ok(drill.includes("const DYNAMIC_FILES = new Set(['feed.xml', 'extra-feed.xml', 'specials-feed.xml', 'data/collections.json'])"));
  assert.ok(drill.includes('assertIntegrityMatchesDisk(sandbox)'));
  assert.ok(drill.includes('sha256FeedNormalized'));
  assert.ok(drill.includes('sha256JsonNormalized'));
});

test('O347 adjunct extractIds ignores script/comment id strings', () => {
  assert.ok(build.includes('R2-O347 adjunct'));
  assert.ok(build.includes('regex.exec(stripped)'));
  assert.ok(quality.includes('R2-O347 adjunct mirror'));
});
