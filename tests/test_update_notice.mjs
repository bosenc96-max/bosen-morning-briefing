// R2-O145/O148 pure-logic tests for update-notice.js (node --test).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const api = require('../assets/js/update-notice.js');
const BASE = api.SITE_BASE_URL;
const item = (type, url) => ({ id: 'x', type, title: 'T', url,
  publishedAt: '2026-12-06T11:00:00+08:00', status: 'published' });

test('O145 validUpdateItem accepts only site-base type-matched urls', () => {
  assert.equal(api.validUpdateItem(item('extra', BASE + '#brk-2026-12-02-x')), true);
  assert.equal(api.validUpdateItem(item('special', BASE + 'buffett.html')), true);
  assert.equal(api.validUpdateItem(item('tutorial', BASE + 'tutorial-antigravity.html#tut-a')), true);
  for (const bad of [
    item('extra', 'javascript:void(0)'),
    item('extra', '//evil.example/#brk-x'),
    item('extra', 'https://evil.example/#brk-x'),
    item('extra', BASE + 'buffett.html'),
    item('special', BASE + '#brk-x'),
    item('tutorial', BASE + '../secret.html'),
    item('bogus', BASE + '#brk-x'),
    item('tutorial', BASE + 'buffett.html'),
    item('special', BASE + 'tutorial-antigravity.html'),
    item('special', BASE + 'anime-archive.html'),
    item('extra', 123), item('extra', {}), null, undefined,
  ]) assert.equal(api.validUpdateItem(bad), false, JSON.stringify(bad));
});

test('O207 publishedAt must be timezone-bearing real ISO 8601', () => {
  for (const ok of ['2026-12-06T11:00:00+08:00', '2026-12-06T03:00:00Z',
                    '2026-12-06T11:00:00.500+08:00'])
    assert.equal(api.validPublishedAt(ok), true, ok);
  for (const bad of ['2026-12-06T11:00:00', '2026-12-06', 'Dec 6 2026',
                     '2026-02-30T11:00:00+08:00', '2026-13-01T11:00:00Z',
                     123, null])
    assert.equal(api.validPublishedAt(bad), false, String(bad));
});

test('O148 body-hung manifest fetch aborts at timeout and settles', async () => {
  let timerFn = null, cleared = false, seenSignal = null;
  const env = {
    setTimeout: (fn) => { timerFn = fn; return 1; },
    clearTimeout: () => { cleared = true; },
  };
  // Headers arrive, res.json() never settles on its own; only the
  // abort signal ends it (as a real hung body read would).
  const fetchImpl = (url, opts) => {
    seenSignal = opts.signal;
    return Promise.resolve({ ok: true, json: () => new Promise((_, reject) => {
      opts.signal.addEventListener('abort', () => reject(new Error('aborted')));
    }) });
  };
  let inFlight = true;
  const p = api.fetchManifestJson(fetchImpl, 'data/updates-manifest.json', {}, 15000, env)
    .then(() => 'resolved', (e) => 'rejected:' + e.message)
    .then((r) => { inFlight = false; return r; }); // loadManifest finally
  await new Promise((r) => setImmediate(r));
  assert.equal(seenSignal.aborted, false);
  assert.equal(cleared, false, 'timer must stay armed during body read');
  timerFn(); // 15s elapses
  assert.equal(seenSignal.aborted, true);
  assert.equal(await p, 'rejected:aborted');
  assert.equal(inFlight, false, 'in-flight flag resets after timeout');
  assert.equal(cleared, true, 'timer cleared in finally');
});
