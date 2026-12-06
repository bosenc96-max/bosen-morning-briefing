// R2 batch 76 (O338-O341): forced-colors focus outlines, full-briefing
// print contract (weather/details expansion, light variables, paging).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (n) => fs.readFileSync(new URL(`../${n}`, import.meta.url), 'utf8');
const main = read('assets/css/main.css');
const flcalc = read('assets/css/flcalc.css');
const anime = read('anime-archive.html');
const part22 = read('assets/js/parts/part-22.js');

test('O338 same-specificity focus-visible + forced-colors at three sites', () => {
  assert.ok(main.includes('.site-search input[type="search"]:focus-visible { outline: 2px solid var(--mint);'));
  assert.ok(flcalc.includes('#flcalc input[type=number]:focus-visible, #flcalc select:focus-visible'));
  assert.ok(anime.includes('.search-input:focus-visible, .filter-select:focus-visible'));
  for (const [name, s] of [['main', main], ['flcalc', flcalc], ['anime', anime]]) {
    assert.ok(s.includes('@media (forced-colors: active)'), name);
    assert.ok(s.includes('outline: 2px solid Highlight'), name);
  }
});

test('O339 print restores weather detail and hides duplicate/interactive', () => {
  const print = main.slice(main.indexOf('@media print'));
  assert.ok(print.includes('.wx.wx-collapsed dl'));
  assert.ok(print.includes('.wx.wx-collapsed .wx-more'));
  assert.ok(print.includes('display: block !important'));
  assert.ok(print.includes('details.quickread'));
  assert.ok(print.includes('details.flcalc-details'));
  assert.ok(print.includes('.fl-swap'));
});

test('O340 print forces light variables beating html.dark specificity', () => {
  const print = main.slice(main.indexOf('@media print'));
  assert.ok(print.includes(':root, html.dark, html.light {'));
  assert.ok(print.includes('color-scheme: light;'));
  assert.ok(print.includes('--ink: #1c1e21;'));
  assert.ok(print.includes('--bg: #ffffff;'));
  assert.ok(print.includes('--shadow: none;'));
  assert.ok(!print.includes('--ink: #eae6de'));
});

test('O341 whole sections flow across pages, short cards keep avoid', () => {
  const print = main.slice(main.indexOf('@media print'));
  assert.ok(print.includes('section.blk, .brk-item { break-inside: auto;'));
  assert.ok(!/section\.blk,[^{]*\{\s*break-inside: avoid/.test(print));
  assert.ok(print.includes('figure {'));
  assert.ok(print.includes('break-inside: avoid; page-break-inside: avoid;'));
});

test('O339 beforeprint opens content details, afterprint restores only its own', () => {
  const start = part22.indexOf('/* R2-O339 print expand start */');
  const end = part22.indexOf('/* R2-O339 print expand end */');
  assert.ok(start >= 0 && end > start);
  const code = part22.slice(start, end);
  const closed = { open: false };
  const alreadyOpen = { open: true };
  const listeners = {};
  const fakeWindow = { addEventListener: (t, fn) => { listeners[t] = fn; } };
  const fakeDocument = { querySelectorAll: (sel) => {
    assert.ok(sel.includes('details.planet-details'));
    assert.ok(sel.includes('details.sec-note-details'));
    assert.ok(sel.includes('details.wx-more'));
    assert.ok(!sel.includes('quickread'));
    assert.ok(!sel.includes('flcalc'));
    return [closed, alreadyOpen];
  } };
  new Function('window', 'document', code)(fakeWindow, fakeDocument);
  assert.equal(typeof listeners.beforeprint, 'function');
  assert.equal(typeof listeners.afterprint, 'function');
  listeners.beforeprint();
  assert.equal(closed.open, true);
  assert.equal(alreadyOpen.open, true);
  listeners.beforeprint(); // repeated beforeprint must not lose track
  listeners.afterprint();
  assert.equal(closed.open, false);
  assert.equal(alreadyOpen.open, true); // reader's own state untouched
});
