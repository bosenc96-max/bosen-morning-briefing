// R2 batch 70 (O313-O317) runtime/static tests.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const build = fs.readFileSync(new URL('../scripts/build.mjs', import.meta.url), 'utf8');
const rssMeta = JSON.parse(fs.readFileSync(
  new URL('../data/rss-meta.json', import.meta.url), 'utf8'));

// Extract the pure validator; fail() is stubbed to throw so the
// rejection paths are observable without exiting the test process.
function loadValidator() {
  const m = build.match(/function assertValidRfc2822Plus0800[\s\S]*?\n}/);
  assert.ok(m, 'validator present');
  const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const fail = (msg) => { throw new Error(msg); };
  return eval(`(() => { const WEEKDAYS = ${JSON.stringify(WEEKDAYS)};
    const MONTHS = ${JSON.stringify(MONTHS)};
    const fail = ${fail.toString()};
    ${m[0]}
    return assertValidRfc2822Plus0800; })()`);
}

test('O314 validator accepts only real RFC2822 +0800 dates', () => {
  const v = loadValidator();
  assert.equal(v('Sun, 08 Nov 2026 17:00:00 +0800', 'x'),
    Date.parse('2026-11-08T17:00:00+08:00'));
  for (const bad of [
    'Sun, 08 Nov 2026 17:00:00 +0000', // wrong offset
    'Sun, 08 Nov 2026 17:00:00', // naive
    '2026-11-08T17:00:00+08:00', // ISO, not RFC2822
    'Mon, 08 Nov 2026 17:00:00 +0800', // weekday mismatch
    'Sun, 30 Feb 2026 17:00:00 +0800', // unreal calendar date
    'Sun, 08 Nov 2026 24:00:00 +0800', // unreal time
    '', null, undefined,
  ]) {
    assert.throws(() => v(bad, 'ctx-link'), /ctx-link/, String(bad));
  }
  // Every stock item passes the same contract the build enforces.
  for (const [link, item] of Object.entries(rssMeta.items)) {
    v(item.pubDate, link);
  }
  assert.ok(build.includes('pubMsByLink'));
  assert.ok(!build.includes('Date.parse(feedItems.get'));
});

test('O313 new issues derive pubDate from cutoffByDate', () => {
  assert.ok(build.includes('const cutoffLabel = cutoffByDate[it.date];'));
  assert.ok(build.includes("rfc2822(it.date, `${cm[1].padStart(2, '0')}:${cm[2]}:00`)"));
  assert.ok(!build.includes("rfc2822(it.date, '11:00:00')"));
  assert.ok(build.includes('无当日截稿时刻'));
  // Stock: 11-08 aligned to its real 17:00 cutoff; the other early
  // archive entries keep their initial-entry 08:10 untouched.
  const base = 'https://bosenc96-max.github.io/bosen-morning-briefing/#';
  assert.equal(rssMeta.items[`${base}2026-11-08`].pubDate,
    'Sun, 08 Nov 2026 17:00:00 +0800');
  assert.ok(rssMeta.items[`${base}2026-11-08`].raw
    .includes('<pubDate>Sun, 08 Nov 2026 17:00:00 +0800</pubDate>'));
  for (const d of ['01', '02', '03', '04', '05', '06', '07', '09']) {
    assert.ok(rssMeta.items[`${base}2026-11-${d}`].pubDate
      .endsWith('08:10:00 +0800'), d);
  }
  assert.ok(build.includes('2026-11-01 至 11-09 早期归档条目沿用初始录入时刻'));
});

test('O315 standalone lastmod overwrites, home max untouched', () => {
  assert.ok(build.includes('const merged = lastmod;'));
  assert.ok(!build.includes("const merged = lastmod > (u.lastmod || '')"));
  assert.ok(build.includes('const homeLastmod = [latestIssueDate,'));
});

test('O316/O317 no latestIssueDate fallback for standalone dates', () => {
  assert.ok(!build.includes('|| latestIssueDate'));
  assert.ok(!build.includes(': latestIssueDate'));
  assert.ok(build.includes('拒绝以最新期日期伪造'));
  assert.ok(build.includes('animeDate > beijingDateStr()'));
});
