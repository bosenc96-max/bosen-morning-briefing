// R2-O236/O237/O240 runtime assertions: real history-sync segment
// extracted from part-21.js and real settleScroll segment from
// part-05.js, executed against stubs. O238/O239 were ruled not
// established (maintenance candidates), so no code pins for them.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const root = new URL('../', import.meta.url);
const part21 = readFileSync(new URL('assets/js/parts/part-21.js', root), 'utf8');
const part05 = readFileSync(new URL('assets/js/parts/part-05.js', root), 'utf8');
const part17 = readFileSync(new URL('assets/js/parts/part-17.js', root), 'utf8');

function extract(src, startMark, endMark) {
  const s = src.indexOf(startMark);
  assert.notEqual(s, -1, startMark);
  const e = src.indexOf(endMark, s);
  assert.notEqual(e, -1, endMark);
  return src.slice(s, e);
}

/* O240: state commits only after a successful history write;
   failures keep the old state and cool down 2s. */
{
  const seg = extract(part21, 'function anchorOwnerHash(hash) {',
    '/* [95+ L2] 异步路由');
  let now = 100000;
  const FakeDate = { now: () => now };
  const timers = [];
  const fakeSet = (cb) => { timers.push(cb); return timers.length; };
  const fakeClear = () => {};
  function flushTimers() { timers.splice(0).forEach((cb) => cb()); }

  let canonical = '#breaking';
  let failWrites = false;
  const writes = [];
  const win = {
    location: { hash: '#breaking' },
    history: {
      pushState(st, _t, hash) {
        writes.push(['push', hash, st && st.entryId]);
        if (failWrites) throw new Error('SecurityError');
        win.location.hash = hash;
      },
      replaceState(st, _t, hash) {
        writes.push(['replace', hash, st && st.entryId]);
        if (failWrites) throw new Error('SecurityError');
        win.location.hash = hash;
      },
    },
  };
  const harness = `
    var suppressHistory = false;
    var lastRecordedHash = '#breaking';
    var pushTimer = null;
    function getCurrentCanonicalHash() { return canonicalRef.value; }
    ${seg}
    return { scheduleHistorySync, replace: window.__replaceHistoryHash,
             canBack: window.__brkCanHistoryBack,
             recorded: () => lastRecordedHash };
  `;
  const canonicalRef = { value: canonical };
  const api = new Function('window', 'setTimeout', 'clearTimeout', 'Date', 'canonicalRef',
    harness)(win, fakeSet, fakeClear, FakeDate, canonicalRef);

  // successful push to a breaking article commits brkPrevIsList
  canonicalRef.value = '#brk-demo';
  api.scheduleHistorySync(); flushTimers();
  assert.equal(api.recorded(), '#brk-demo');
  assert.equal(api.canBack(), true, 'prev was list');
  assert.equal(win.location.hash, '#brk-demo');
  assert.ok(writes.some((w) => w[0] === 'push' && w[2]), 'push carries entryId');

  // failed replace keeps recorded hash and brkPrevIsList
  failWrites = true;
  api.replace('#breaking');
  assert.equal(api.recorded(), '#brk-demo', 'failed replace not committed');
  assert.equal(api.canBack(), true, 'failed replace keeps brk flag');
  assert.equal(win.location.hash, '#brk-demo');

  // schedule sync inside the 2s cooldown does not storm
  canonicalRef.value = '#latest';
  const writesBefore = writes.length;
  api.scheduleHistorySync(); flushTimers();
  assert.equal(writes.length, writesBefore, 'cooldown skips retry');
  assert.equal(api.recorded(), '#brk-demo');

  // after cooldown the retry goes through and commits
  now += 2001;
  failWrites = false;
  api.scheduleHistorySync(); flushTimers();
  assert.equal(api.recorded(), '#latest', 'retry after cooldown commits');
  assert.equal(win.location.hash, '#latest');
  assert.equal(api.canBack(), true, 'push to non-brk leaves flag (route branch owns it)');

  // failed push does not commit; same-hash sync does not re-push
  failWrites = true;
  canonicalRef.value = '#archive';
  api.scheduleHistorySync(); flushTimers();
  assert.equal(api.recorded(), '#latest', 'failed push not committed');
  now += 2001;
  failWrites = false;
  api.scheduleHistorySync(); flushTimers();
  assert.equal(api.recorded(), '#archive');
  const n = writes.length;
  api.scheduleHistorySync(); flushTimers();
  assert.equal(writes.length, n, 'recorded hash sync is a no-op');

  // successful explicit replace commits and clears brk flag
  api.replace('#breaking');
  assert.equal(api.recorded(), '#breaking');
  assert.equal(api.canBack(), false);
}

/* O237: epoch-bound skip consumed only in its own epoch. */
{
  const seg = extract(part05, 'var settleSeq = 0;',
    '/* ---------- [95+ L2] 期面板加载状态');
  const scrolls = [];
  let epoch = 5;
  const win = {
    __scrollMemory: { 'view-a': 100 },
    __scrollView: 'view-a',
    scrollY: 0,
    scrollTo: (o) => scrolls.push(o.top),
    requestAnimationFrame: () => {},
    __getNavEpoch: () => epoch,
  };
  new Function('window', seg)(win);

  // same-epoch skip: restore suppressed once, then normal
  win.__skipNextSettleScroll = { active: true, epoch: 5 };
  win.settleScroll('view-a');
  assert.deepEqual(scrolls, [], 'same-epoch skip suppresses restore');
  assert.equal(win.__skipNextSettleScroll, false);
  win.settleScroll('view-a');
  assert.deepEqual(scrolls, [100], 'next settle restores');

  // stale skip (user navigated meanwhile): restore proceeds
  win.__skipNextSettleScroll = { active: true, epoch: 5 };
  epoch = 6;
  win.settleScroll('view-a');
  assert.deepEqual(scrolls, [100, 100], 'stale skip does not eat restore');
  assert.equal(win.__skipNextSettleScroll, false);

  // legacy boolean still skips
  win.__skipNextSettleScroll = true;
  win.settleScroll('view-a');
  assert.deepEqual(scrolls, [100, 100], 'legacy boolean skips');
}

/* Static pins: O236 normalisation sites + known-date retention,
   O237 setter/clears, O240 commit-after-write. */
assert.ok((part21.match(/__replaceHistoryHash\('#latest'\)/g) || []).length >= 3,
  'O236 unknown-date normalisation (null/catch/no-ensure)');
assert.ok(part21.includes("epoch: (typeof window.__getNavEpoch === 'function')"),
  'O237 epoch-bound setter');
assert.ok((part21.match(/clearSkip\(\)/g) || []).length >= 3, 'O237 failure clears');
assert.ok(part21.includes('historyWriteCooling'), 'O240 cooldown');
assert.ok(part05.includes('R2-O237: no settle coming'), 'O237 showIssue clear');
assert.ok(part17.includes('R2-O237: no settle coming'), 'O237 showExtraMine clear');
// O238/O239: no defensive routing added
assert.ok(!part21.includes('R2-O238') && !part21.includes('R2-O239'),
  'O238/O239 maintenance candidates untouched');

console.log('test_route_history_runtime: ok (O236/O237/O240)');
