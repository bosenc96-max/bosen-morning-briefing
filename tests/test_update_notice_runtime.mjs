// R2-O246..O250 runtime assertions: real reading-timer segment
// extracted from update-notice.js and executed against stubs;
// O247/O248/O249 pinned statically.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const root = new URL('../', import.meta.url);
const src = readFileSync(new URL('assets/js/update-notice.js', root), 'utf8');

function extract(startMark, endMark) {
  const s = src.indexOf(startMark);
  assert.notEqual(s, -1, startMark);
  const e = src.indexOf(endMark, s);
  assert.notEqual(e, -1, endMark);
  return src.slice(s, e);
}

function harness(isHome) {
  let now = 1000;
  let tick = null;
  const handlers = {};
  const detail = { offsetParent: {}, closest: () => null };
  const window = {
    performance: { now: () => now },
    location: { hash: '#brk-x' },
    setInterval: (fn) => { tick = fn; return 1; },
    clearInterval: () => { tick = null; },
    addEventListener: (ev, fn) => { handlers[ev] = fn; },
  };
  const document = {
    visibilityState: 'visible',
    getElementById: (id) => (id === 'brk-x' ? detail : null),
    addEventListener: (ev, fn) => { handlers[ev] = fn; },
  };
  const state = { visited: [], dismissed: [], listSeen: [] };
  const seg = extract('  var timer = { id: null', '/* 进列表只记 listSeen');
  const factory = new Function(
    'window', 'document', 'isHome', 'state', 'items', 'pruneState',
    'saveState', 'refresh', 'maybeRefetchManifest', 'READ_MS', 'performance',
    seg + '\nreturn { startTimer, stopTimer, timer, getState: () => state };');
  const api = factory(window, document, isHome, state, [],
    (s) => s, (s) => s, () => {}, () => {}, 3000, window.performance);
  return {
    api, handlers, detail, window,
    advance(ms) { now += ms; },
    tick() { const t = tick; assert.ok(t, 'interval armed'); t(); },
    hasTick: () => !!tick,
  };
}

/* O246: home extra timer stops when detail no longer shown */
{
  const h = harness(true);
  h.api.startTimer('brk-x');
  h.advance(1000); h.tick();
  assert.equal(h.api.timer.acc, 1000);
  h.window.location.hash = '#breaking'; // returned to list, no hashchange path
  h.advance(250); h.tick();
  assert.equal(h.api.timer.id, null, 'timer stopped on hidden detail');
  assert.deepEqual(h.api.getState().visited, [], 'not marked visited');
}

/* O246: independent page timer id is not a DOM id, still accrues */
{
  const h = harness(false);
  h.api.startTimer('special-buffett');
  h.advance(3000); h.tick();
  assert.deepEqual(h.api.getState().visited, ['special-buffett']);
}

/* O250: BFCache freeze duration never counts as reading */
{
  const h = harness(false);
  h.api.startTimer('special-buffett');
  h.advance(1000); h.tick();
  h.handlers.pagehide();
  assert.equal(h.api.timer.acc, 1000, 'pagehide settles foreground part');
  assert.equal(h.api.timer.last, 0, 'baseline cleared');
  h.advance(10 * 60 * 1000); // frozen 10 minutes
  h.handlers.pageshow({ persisted: true });
  h.advance(250); h.tick();
  assert.deepEqual(h.api.getState().visited, [], 'freeze not counted');
  h.advance(1750); h.tick();
  assert.deepEqual(h.api.getState().visited, ['special-buffett'],
    'real foreground total 3s marks visited');
}

/* O247/O248/O249 static pins */
assert.ok(src.includes("if (timer.id && timer.id !== openId) stopTimer();"),
  'O247 switch stops old timer first');
assert.ok(src.includes("t.classList.contains('brk-back')"),
  'O246 back button stops timer');
assert.ok(src.includes('if (!validItems.length) return;'),
  'O248 all-filtered manifest treated as anomaly');
assert.ok(src.indexOf('if (!validItems.length) return;') <
  src.indexOf('lastManifestSuccessAt = Date.now();'),
  'O248 anomaly does not update success time');
assert.equal((src.match(/state = saveState\(state\);/g) || []).length, 5,
  'O249 all saveState callers reassign merged state');
assert.ok(src.includes('return merged;'), 'O249 saveState returns merged');

console.log('test_update_notice_runtime: all assertions passed');
