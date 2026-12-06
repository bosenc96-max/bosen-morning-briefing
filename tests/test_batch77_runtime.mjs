// Batch 77 runtime pins: O305-R1 lock manual cleanup, O342 44px
// touch targets, O343 expand indicator, O344 manifest wording.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const build = fs.readFileSync(path.join(ROOT, 'scripts/build.mjs'), 'utf8');
const flcalc = fs.readFileSync(path.join(ROOT, 'assets/css/flcalc.css'), 'utf8');
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8'));

test('O305-R1 existing lock hard-fails, no auto reclaim', () => {
  assert.ok(build.includes("fs.openSync(BUILD_LOCK_PATH, 'wx')"));
  assert.ok(!build.includes('.reclaim-'));
  assert.ok(!build.includes('process.kill(pid, 0)'));
  assert.ok(build.includes('请手动删除 .build.lock'));
  assert.ok(build.includes('cur.pid === process.pid')); // owned release kept
});

test('O342 calculator controls meet 44px touch target', () => {
  for (const sel of ['.fl-deficitrow button', '.fl-tabs button',
                     'button.fl-calcbtn', '.fl-sexrow']) {
    const re = new RegExp(sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' \\{[^}]*min-height: 44px');
    assert.ok(re.test(flcalc), sel);
  }
});

test('O343 calculator summary has +/- expand indicator', () => {
  assert.ok(flcalc.includes('#flcalc-details > summary::before { content: "+";'));
  assert.ok(flcalc.includes('#flcalc-details[open] > summary::before { content: "−"; }'));
});

test('O344 manifest cutoff wording softened', () => {
  assert.ok(manifest.description.includes('通常数据截至当日 11:00'));
});
