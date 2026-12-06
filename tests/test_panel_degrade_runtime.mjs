// R2-O231-O235 runtime assertions: real function text extracted
// from part-05.js and executed against stubs. Browser-only paths
// (real Response binding, real rAF timing) remain static-pin +
// branch logic here; no live-browser sequence was run.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const root = new URL('../', import.meta.url);
const part05 = readFileSync(new URL('assets/js/parts/part-05.js', root), 'utf8');
const part17 = readFileSync(new URL('assets/js/parts/part-17.js', root), 'utf8');
const part09 = readFileSync(new URL('assets/js/parts/part-09.js', root), 'utf8');
const build = readFileSync(new URL('scripts/build.mjs', root), 'utf8');

function extract(src, startMark, endMark) {
  const s = src.indexOf(startMark);
  assert.notEqual(s, -1, startMark);
  const e = src.indexOf(endMark, s);
  assert.notEqual(e, -1, endMark);
  return src.slice(s, e);
}

/* O235: timer released when body settles, not before. */
{
  const fnText = extract(part05, 'function fetchWithTimeout', 'window.__fetchWithTimeout');
  const cleared = [];
  let timerSeq = 0;
  const fakeSet = () => ++timerSeq;
  const fakeClear = (t) => cleared.push(t);
  class FakeRes {
    constructor(body) { this.body = body; }
    text() { assert.equal(this.body, 'hello', 'bound this'); return Promise.resolve(this.body); }
    json() { return Promise.reject(new Error('bad json')); }
  }
  const win = { fetch: () => Promise.resolve(new FakeRes('hello')) };
  const fetchWithTimeout = new Function('window', 'setTimeout', 'clearTimeout',
    `${fnText}\nreturn fetchWithTimeout;`)(win, fakeSet, fakeClear);
  const res = await fetchWithTimeout('./x', null, 15000);
  assert.deepEqual(cleared, [], 'timer still armed before body read');
  assert.equal(await res.text(), 'hello');
  assert.deepEqual(cleared, [1], 'timer released after text settles');
  const res2 = await fetchWithTimeout('./x', null, 15000);
  await assert.rejects(res2.json(), /bad json/);
  assert.deepEqual(cleared, [1, 2], 'timer released after json rejects');
  win.fetch = () => Promise.reject(new Error('net'));
  await assert.rejects(fetchWithTimeout('./x', null, 15000), /net/);
  assert.deepEqual(cleared, [1, 2, 3], 'timer released on fetch reject');
  // fallbacks carry the same release semantics (static pin)
  for (const [name, src] of [['part-09', part09], ['build.mjs', build]]) {
    assert.ok(src.includes('R2-O235'), `${name} O235 pin`);
    assert.ok(src.includes('clearTimeout(timer)'), `${name} clears timer`);
  }
}

/* O234: stale rAF from A must not repaint after A->B->A(y=0). */
{
  const seg = extract(part05, 'var settleSeq = 0;', '/* ---------- [95+ L2] 期面板加载状态');
  const rafQueue = [];
  const scrolls = [];
  const win = {
    __scrollMemory: { 'view-a': 100, 'view-b': 0 },
    __scrollView: 'view-a',
    scrollY: 0,
    scrollTo: (o) => scrolls.push(o.top),
    requestAnimationFrame: (cb) => rafQueue.push(cb),
  };
  new Function('window', seg)(win);
  win.settleScroll('view-a');            // y=100, queues rAF1
  win.__scrollMemory['view-a'] = 0;      // left A at top meanwhile
  win.settleScroll('view-b');            // y=0, no rAF
  win.settleScroll('view-a');            // y=0 sync top, no rAF
  rafQueue.splice(0).forEach((cb) => cb());
  assert.equal(scrolls[scrolls.length - 1], 0, 'stale rAF must not drag back to 100');
  assert.ok(!scrolls.slice(1).includes(100), 'no repaint of stale position');
  // normal path still repaints
  win.__scrollMemory['view-a'] = 50;
  win.settleScroll('view-a');
  rafQueue.splice(0).forEach((cb) => cb());
  assert.equal(scrolls[scrolls.length - 1], 50, 'latest settle repaints');
}

/* O231/O232: degraded bar lifecycle. */
{
  const fnText = extract(part05, 'function showHydrateDegraded', 'window.__showHydrateDegraded');
  function makeEl(tag) {
    return {
      tag, className: '', style: {}, children: [], attrs: {}, listeners: {},
      textContent: '', type: '',
      setAttribute(k, v) { this.attrs[k] = v; },
      appendChild(c) { this.children.push(c); c.parent = this; return c; },
      addEventListener(ev, fn) { this.listeners[ev] = fn; },
      remove() {
        if (this.parent) {
          const i = this.parent.children.indexOf(this);
          if (i >= 0) this.parent.children.splice(i, 1);
        }
      },
    };
  }
  const document = { createElement: makeEl };
  const win = {};
  const showHydrateDegraded = new Function('window', 'document',
    `${fnText}\nreturn showHydrateDegraded;`)(win, document);
  const panel = makeEl('div');
  panel.attrs = {};
  panel.getAttribute = (k) => panel.attrs[k] || null;
  panel.firstChild = null;
  panel.insertBefore = (node) => { panel.children.unshift(node); node.parent = panel; };

  let attempts = 0;
  const retry = () => { attempts++; if (attempts >= 2) panel.attrs['data-hydrated'] = '1'; };
  showHydrateDegraded(panel, retry);
  showHydrateDegraded(panel, retry); // no duplicate
  assert.equal(panel.children.length, 1, 'single degraded bar');
  const bar = panel.children[0];
  assert.equal(bar.className, 'hydrate-degraded-bar');
  const btn = bar.children[1];
  btn.listeners.click(); // first retry still unhydrated
  assert.equal(panel.children.length, 1, 'bar remains while unhydrated');
  btn.listeners.click(); // second retry hydrates
  assert.equal(panel.children.length, 0, 'bar removed after successful retry');
  showHydrateDegraded(panel, retry); // hydrated: no bar
  assert.equal(panel.children.length, 0);
  // monolith exempt
  win.__MONOLITH_MODE__ = true;
  const p2 = makeEl('div'); p2.attrs = {}; p2.getAttribute = () => null;
  p2.insertBefore = (n) => p2.children.unshift(n);
  showHydrateDegraded(p2, retry);
  assert.equal(p2.children.length, 0, 'monolith exempt');
}

/* Static pins: O231/O232 dup + show paths, O233 core hook. */
assert.ok(part05.includes("typeof window.__wireAboutBirthdays !== 'function'"), 'O233 pin');
assert.ok((part05.match(/R2-O231/g) || []).length >= 2, 'O231 pins');
assert.ok((part05.match(/R2-O232/g) || []).length >= 1, 'O232 pin');
assert.ok(part17.includes('__showHydrateDegraded'), 'part-17 degraded call');

console.log('test_panel_degrade_runtime: ok (O231-O235)');
