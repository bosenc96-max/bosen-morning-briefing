// R2 batch 69 (O308-O312) runtime/static tests.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const api = require('../assets/js/update-notice.js');
const build = fs.readFileSync(new URL('../scripts/build.mjs', import.meta.url), 'utf8');

test('O308 date-only needs explicit precision, no fabricated midnight', () => {
  assert.equal(api.validPublishedAt('2026-11-04'), false);
  assert.equal(api.validPublishedAt('2026-11-04', 'date'), true);
  assert.equal(api.validPublishedAt('2026-02-30', 'date'), false);
  assert.equal(api.validPublishedAt('2026-11-04T00:00:00+08:00', 'date'), false);
  assert.equal(api.validPublishedAt('2026-11-04T00:00:00+08:00', 'bogus'), false);
  const it = { id: 'brk-x', type: 'extra', title: 'T',
    url: api.SITE_BASE_URL + '#brk-2026-11-04-us-midterms',
    publishedAt: '2026-11-04', precision: 'date', status: 'published' };
  assert.equal(api.validUpdateItem(it), true);
  assert.equal(api.publishedMs(it), Date.parse('2026-11-04T00:00:00+08:00'));
  assert.ok(!build.includes("? `${v}T00:00:00+08:00`"));
  assert.ok(!build.includes("? `${raw}T00:00:00+08:00`"));
  assert.ok(build.includes('data-published-precision'));
});

test('O309 publish-time anchors are semantic only', () => {
  assert.ok(build.includes('R2-O309: only the p.brk-time'));
  assert.ok(build.includes('article:published_time meta is mandatory'));
  assert.ok(!build.includes('const timeM = page.match'));
});

test('O310/O311 zero cards and tutorial shape fail at build', () => {
  assert.ok(build.includes('特刊/教程卡片为零'));
  assert.ok(build.includes('/^tutorial-[A-Za-z0-9._-]+\\.html$/'));
});

test('O312 beijingDateStr crosses UTC midnight correctly', () => {
  const m = build.match(/function beijingDateStr[\s\S]*?\n}/);
  assert.ok(m, 'helper present');
  const beijingDateStr = eval('(' + m[0].replace('function beijingDateStr', 'function') + ')');
  // Beijing 2026-12-07 00:30 == UTC 2026-12-06 16:30
  assert.equal(beijingDateStr(Date.UTC(2026, 11, 6, 16, 30)), '2026-12-07');
  assert.equal(beijingDateStr(Date.UTC(2026, 11, 6, 15, 59)), '2026-12-06');
  assert.ok(build.includes('it.contentModifiedAt > beijingDateStr()'));
});
