// R2 batch 75 (O334-O337): standalone TOC drawer order, dual
// rail+drawer current-chapter state, aria-current sync.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const pages = ['buffett.html', 'nvidia.html', 'tutorial-antigravity.html']
  .map((n) => [n, fs.readFileSync(new URL(`../${n}`, import.meta.url), 'utf8')]);

test('O334 drawer DOM follows the fab buttons on all three pages', () => {
  for (const [name, s] of pages) {
    const fab = s.indexOf('<div class="page-fab">');
    const drawer = s.indexOf('<div class="page-toc-drawer" id="page-toc-drawer"');
    assert.ok(fab >= 0 && drawer > fab, name);
  }
});

test('O335 maintenance hang comment names the trigger', () => {
  for (const [name, s] of pages) {
    assert.ok(s.includes('R2-O335 (maintenance hang)'), name);
    assert.ok(s.includes('@font-face'), name);
  }
});

test('O336/O337 tocLinks sync is-active + aria-current by data-target', () => {
  for (const [name, s] of pages) {
    assert.ok(s.includes('[rail, drawer].forEach'), name);
    assert.ok(s.includes('getAttribute("data-target") === activeId')
      || s.includes('getAttribute("data-target") === activeId'), name);
    assert.ok(s.includes('setAttribute("aria-current", "location")'), name);
    assert.ok(s.includes('removeAttribute("aria-current")'), name);
    assert.ok(!s.includes('railLinks[j].classList.toggle'), name);
  }
});

test('O336 opening drawer scrolls current link into view, no focus steal', () => {
  for (const [name, s] of pages) {
    assert.ok(s.includes('drawer.querySelector("a.rail-link.is-active")'), name);
    assert.ok(s.includes('scrollIntoView({ block: "nearest"'), name);
  }
});
