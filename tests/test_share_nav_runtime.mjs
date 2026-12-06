// R2-O256..O260 runtime assertions: real issueShareText /
// panelBelongsToDate (part-08) and setActive (part-06) extracted
// and executed against stubs; O257/O258/O260 pinned statically.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const root = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');
const part06 = read('assets/js/parts/part-06.js');
const part08 = read('assets/js/parts/part-08.js');
const part09 = read('assets/js/parts/part-09.js');
const part10 = read('assets/js/parts/part-10.js');
const part11 = read('assets/js/parts/part-11.js');

function extract(src, startMark, endMark) {
  const s = src.indexOf(startMark);
  assert.notEqual(s, -1, startMark);
  const e = src.indexOf(endMark, s);
  assert.notEqual(e, -1, endMark);
  return src.slice(s, e);
}

/* ---- O256: share text never mixes dates ---- */
{
  const seg = extract(part08, 'function panelOfIssue(btn) {',
    'window.__issueShareText = issueShareText;');

  function btnEl(attrs) {
    return {
      parentNode: null,
      getAttribute(k) {
        return Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null;
      },
    };
  }
  function panelEl(id, date, no, head) {
    const copy = btnEl({ 'data-copy-date': date });
    const share = btnEl({ 'data-share-date': date });
    const panel = {
      id,
      classList: { contains: (c) => c === 'issue-panel' },
      parentNode: null,
      querySelectorAll(sel) {
        return sel.includes('data-copy-date') ? [copy, share] : [];
      },
      querySelector(sel) {
        if (sel === '.colophon') return { textContent: '第 ' + no + ' 期 · x' };
        if (sel.includes('headlines')) return { textContent: head };
        return null;
      },
    };
    copy.parentNode = panel;
    share.parentNode = panel;
    return { panel, copy, share };
  }
  const latest = panelEl('view-latest', '2026-12-06', 36, '最新头条');
  const archive = panelEl('view-2026-11-01', '2026-11-01', 1, '首期头条');
  const byId = { 'view-latest': latest.panel, 'view-2026-11-01': archive.panel };
  const documentStub = {
    body: {},
    querySelector(sel) {
      if (sel.includes('2026-12-06')) return latest.copy;
      if (sel.includes('2026-11-01')) return archive.copy;
      return null; // target date button absent (not loaded)
    },
    getElementById(id) { return byId[id] || null; },
  };
  const issueShareText = new Function('document', 'window',
    seg + '\nreturn issueShareText;')(documentStub, {});

  // Matching latest and archive panels lend number + headline.
  assert.equal(issueShareText('2026-12-06'),
    '雨梦 · 朝间读物 · 第 36 期 · 2026 年 12 月 6 日 · 最新头条');
  assert.equal(issueShareText('2026-11-01'),
    '雨梦 · 朝间读物 · 第 1 期 · 2026 年 11 月 1 日 · 首期头条');
  // Absent historical date: degrade to date only, never borrow latest.
  assert.equal(issueShareText('2026-10-01'),
    '雨梦 · 朝间读物 · 2026 年 10 月 1 日');
}

/* ---- O259: setActive syncs aria-current in the same frame ---- */
{
  const seg = extract(part06, 'function setActive(state, link, animate) {',
    'var states = [];');
  const setActive = new Function('placePill',
    seg + '\nreturn setActive;')(() => {});
  function linkEl() {
    const classes = new Set();
    return {
      attrs: {},
      classList: {
        add: (c) => classes.add(c),
        remove: (c) => classes.delete(c),
        contains: (c) => classes.has(c),
      },
      setAttribute(k, v) { this.attrs[k] = v; },
      removeAttribute(k) { delete this.attrs[k]; },
    };
  }
  const a = linkEl(); const b = linkEl();
  const state = { links: [a, b], activeLink: null, placed: true, pill: null };
  assert.equal(setActive(state, a), true);
  assert.equal(a.attrs['aria-current'], 'location');
  assert.equal(b.attrs['aria-current'], undefined);
  assert.equal(setActive(state, b), true);
  assert.equal(a.attrs['aria-current'], undefined);
  assert.equal(b.attrs['aria-current'], 'location');
  assert.equal(setActive(state, b), false); // unchanged: no-op
  assert.equal(b.attrs['aria-current'], 'location');
  // refresh clears stale aria-current alongside active (static pin).
  assert.ok(part06.includes(
    "links[i].removeAttribute('aria-current'); /* R2-O259 */"));
}

/* ---- O257/O258/O260 static pins ---- */
for (const [name, src] of [['part-08', part08], ['part-10', part10]]) {
  assert.ok(src.includes(
    'var opSeq = String((Number(btn.dataset.opSeq) || 0) + 1);'),
    name + ' opSeq bump');
  assert.ok(src.includes('if (btn.dataset.opSeq !== opSeq) { return; }'),
    name + ' opSeq guard');
}
assert.ok(part09.includes('window.__hideSearchPanel = hidePanel;'));
assert.ok(part11.includes(
  "if (typeof window.__hideSearchPanel === 'function')"));
assert.ok(!part11.includes('if (sp) { sp.hidden = true; } /* never stack'),
  'direct hide no longer the primary path');
assert.ok(part11.includes(
  'var insideWrap = open.wrap.contains(document.activeElement);'));
assert.ok(part11.includes('if (insideWrap) { open.btn.focus(); }'));

console.log('test_share_nav_runtime: ok');
