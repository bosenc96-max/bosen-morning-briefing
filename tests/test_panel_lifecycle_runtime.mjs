// R2-O186 (partial): runtime assertion for the O150 unregister
// contract. The real unregisterPanel function text is extracted
// from part-05.js and executed against stub hooks/caches, proving
// every hook runs, a throwing hook does not skip the rest, both
// caches release the panel, and null is safe. This does NOT cover
// O151 hidden-panel filtering, O152 focus restore, or O153 scroll
// behaviour in a real browser; those stay on the T41-03..06
// post-push acceptance list (tests/runtime-acceptance-T41.md).
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const part05 = readFileSync(
  new URL('../assets/js/parts/part-05.js', import.meta.url), 'utf8');
const start = part05.indexOf('function unregisterPanel(panel) {');
assert.notEqual(start, -1, 'unregisterPanel not found in part-05.js');
const end = part05.indexOf('window.__unregisterPanel = unregisterPanel;', start);
assert.notEqual(end, -1, 'unregisterPanel export not found');
const fnText = part05.slice(start, end);

const panel = { id: 'view-2026-12-06' };
const other = { id: 'view-2026-12-05' };
const calls = [];
const window = {};
const hooks = [
  '__unregisterTocWrap', '__unpinSecnav', '__unbindSecnav',
  '__unregisterSecnavStrip', '__part13UnobservePanel',
  '__part21UnobservePanel', '__part17UnobservePanel',
];
for (const k of hooks) {
  window[k] = (p) => {
    calls.push([k, p]);
    if (k === '__unbindSecnav') throw new Error('hook boom');
  };
}
const panelCache = { '2026-12-06': panel, '2026-12-05': other };
const extraCache = { breaking: panel };

const unregisterPanel = new Function(
  'window', 'panelCache', 'extraCache',
  `${fnText}\nreturn unregisterPanel;`)(window, panelCache, extraCache);

unregisterPanel(null); // must not throw
unregisterPanel(panel);
assert.deepEqual(calls.map(([k]) => k), hooks,
  'every hook runs in order despite one throwing');
assert.ok(calls.every(([, p]) => p === panel));
assert.deepEqual(panelCache, { '2026-12-05': other });
assert.deepEqual(extraCache, {});
unregisterPanel(panel); // idempotent second run
assert.equal(calls.length, hooks.length * 2);

console.log('test_panel_lifecycle_runtime: ok (O150 runtime; O151-O153 pending T41)');
