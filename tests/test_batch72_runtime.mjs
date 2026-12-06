// R2 batch 72 (O304-R1/O305-R1/O319-R1/O322-R1/O323-O325) tests.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const api = require('../assets/js/update-notice.js');
const build = fs.readFileSync(new URL('../scripts/build.mjs', import.meta.url), 'utf8');
const gate = fs.readFileSync(new URL('../scripts/site_quality.py', import.meta.url), 'utf8');
const gitignore = fs.readFileSync(new URL('../.gitignore', import.meta.url), 'utf8');
// Beijing wall time -> epoch ms
const bj = (y, mo, d, h = 0, mi = 0) => Date.UTC(y, mo - 1, d, h - 8, mi);
const dayItem = { id: 'x', type: 'extra', title: 'T',
  url: api.SITE_BASE_URL + '#brk-2026-12-06-x',
  publishedAt: '2026-12-06', precision: 'date', status: 'published' };

test('O323 day precision uses Beijing natural-day difference', () => {
  assert.equal(api.beijingDayDiff(dayItem, bj(2026, 12, 5, 23, 59)), -1);
  assert.equal(api.inWindow(dayItem, bj(2026, 12, 5, 23, 59)), false);
  assert.equal(api.beijingDayDiff(dayItem, bj(2026, 12, 6, 0, 1)), 0);
  assert.equal(api.isNew(dayItem, bj(2026, 12, 6, 23, 59)), true);
  // 7th natural day still NEW late in the day (no early cutoff)
  assert.equal(api.isNew(dayItem, bj(2026, 12, 12, 23, 59)), true);
  assert.equal(api.isNew(dayItem, bj(2026, 12, 13, 0, 1)), false);
  assert.equal(api.inWindow(dayItem, bj(2026, 12, 19, 23, 59)), true);
  assert.equal(api.inWindow(dayItem, bj(2026, 12, 20, 0, 1)), false);
  assert.deepEqual(api.boundaryEdges(dayItem),
    [bj(2026, 12, 6), bj(2026, 12, 13), bj(2026, 12, 20)]);
  // prune keeps through day 13, drops on day 14
  const st = { visited: ['x'], dismissed: [], listSeen: ['x'] };
  assert.deepEqual(api.pruneState(st, [dayItem], bj(2026, 12, 19, 12)).visited, ['x']);
  assert.deepEqual(api.pruneState(st, [dayItem], bj(2026, 12, 20, 12)).visited, []);
});

test('O324 offset range matches the Python gate', () => {
  for (const bad of ['+99:99', '+24:00', '+08:60', '-24:00'])
    assert.equal(api.validPublishedAt('2026-12-06T11:00:00' + bad), false, bad);
  for (const ok of ['+08:00', '+23:59', '-12:00', 'Z'])
    assert.equal(api.validPublishedAt('2026-12-06T11:00:00' + ok), true, ok);
  assert.ok(gate.includes('int(m.group(7)) > 23'));
  assert.ok(gate.includes('int(m.group(8)) > 59'));
});

test('O325 explicit null precision is invalid on both sides', () => {
  assert.equal(api.validPublishedAt('2026-12-06T11:00:00+08:00', undefined), true);
  assert.equal(api.validPublishedAt('2026-12-06T11:00:00+08:00', null), false);
  assert.equal(api.validPublishedAt('2026-12-06', 'date'), true);
  assert.equal(api.validPublishedAt('2026-12-06', null), false);
  assert.ok(gate.includes("it.get('precision', _MISSING)"));
  assert.ok(gate.includes('precision is not _MISSING'));
});

test('O305-R1 stale-lock reclaim is atomic rename, never rmSync', () => {
  assert.ok(build.includes("'.reclaim-' + process.pid"));
  assert.ok(build.includes('fs.renameSync(BUILD_LOCK_PATH, trashPath)'));
  assert.ok(build.includes("re.code === 'ENOENT'"));
  assert.ok(build.includes('fs.linkSync(trashPath, BUILD_LOCK_PATH)'));
  assert.ok(build.includes('grabbed.startedAt !== holder.startedAt'));
  assert.ok(!build.includes('fs.rmSync(BUILD_LOCK_PATH, { force: true });\n          continue'));
  // Race simulation: two reclaimers, one rename wins, loser ENOENT;
  // a grabbed fresh lock links back without overwriting.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lock72-'));
  try {
    const lock = path.join(dir, '.build.lock');
    fs.writeFileSync(lock, JSON.stringify({ pid: 999999, startedAt: 'old' }));
    fs.renameSync(lock, path.join(dir, 'trash-a'));
    assert.throws(() => fs.renameSync(lock, path.join(dir, 'trash-b')),
      (e) => e.code === 'ENOENT');
    fs.writeFileSync(lock, JSON.stringify({ pid: 4242, startedAt: 'new' }));
    fs.renameSync(lock, path.join(dir, 'trash-c')); // grabbed fresh lock
    fs.linkSync(path.join(dir, 'trash-c'), lock);    // put it back
    fs.rmSync(path.join(dir, 'trash-c'));
    assert.equal(JSON.parse(fs.readFileSync(lock, 'utf8')).pid, 4242);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('O304-R1 rollback failure preserves the backup directory', () => {
  assert.ok(build.includes('rollbackFailures.push(rel)'));
  assert.ok(build.includes('`.build-backup-${process.pid}-'));
  assert.ok(build.includes('fs.renameSync(backupDir, preserved)'));
  assert.ok(build.includes('备份已保留在'));
  assert.ok(gitignore.includes('.build-backup-*/'));
});

test('O319-R1/O322-R1 contracts are written, algorithms unchanged', () => {
  assert.ok(build.includes('优先覆盖当周前 5 个有刊日（完整周为周一至周五）'));
  assert.ok(!build.includes('避免周初垄断、周末恒 0'));
  assert.ok(gate.includes('weekday-first contract'));
  assert.ok(build.includes('data-tool contract is deferred'));
  assert.ok(gate.includes('data-tool contract deferred'));
});
