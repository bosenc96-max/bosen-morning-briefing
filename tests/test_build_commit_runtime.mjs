// R2-O304/O305/O306/O307 build-commit tests (node --test).
// build.mjs runs main() on import, so the pure helper is
// extracted verbatim (same pattern as test_search_runtime.mjs)
// and the lock/commit machinery is pinned statically; live
// lock refusal / stale takeover / double-build version
// stability are acceptance-run against the real build.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const buildMjs = readFileSync(join(root, 'scripts/build.mjs'), 'utf8');
const part05 = readFileSync(join(root, 'assets/js/parts/part-05.js'), 'utf8');

function extractFn(src, name) {
  const start = src.indexOf('function ' + name + '(');
  assert.notEqual(start, -1, name + ' not found');
  let i = src.indexOf('{', start);
  let depth = 0;
  for (let j = i; j < src.length; j++) {
    if (src[j] === '{') depth++;
    else if (src[j] === '}') {
      depth--;
      if (depth === 0) return src.slice(start, j + 1);
    }
  }
  throw new Error('unbalanced ' + name);
}

test('O306 normalizeStandaloneForHash: stamp value cannot move the hash', () => {
  const normalize = eval('(' +
    extractFn(buildMjs, 'normalizeStandaloneForHash') + ')');
  const page = (stamp) =>
    `<script src="assets/js/update-notice.js?v=${stamp}"></script><p>x</p>`;
  assert.equal(normalize(page('be29e6e1')), normalize(page('2e09a4f1')));
  assert.equal(normalize(page('be29e6e1')),
    '<script src="assets/js/update-notice.js?v=STAMP"></script><p>x</p>');
  // Non-stamp content still differs (real edits keep moving it).
  assert.notEqual(normalize(page('be29e6e1')),
    normalize(page('be29e6e1').replace('<p>x</p>', '<p>y</p>')));
  // Applied to every standalone hash input.
  assert.ok(buildMjs.includes(
    '.map((rel) => normalizeStandaloneForHash(readUtf8(rel)))'));
});

test('O305 build lock: wx create, live refusal, stale takeover, owned release', () => {
  assert.ok(buildMjs.includes("fs.openSync(BUILD_LOCK_PATH, 'wx')"));
  assert.ok(buildMjs.includes('process.kill(pid, 0)'));
  assert.ok(buildMjs.includes("ke.code === 'EPERM'"));
  assert.ok(buildMjs.includes('cur.pid === process.pid'));
  assert.ok(buildMjs.includes("process.on('exit', releaseBuildLock)"));
  assert.ok(buildMjs.includes('acquireBuildLock();'));
  // Unique per-process tmp dir; fixed .build-tmp is gone.
  assert.ok(buildMjs.includes('`.build-tmp-${process.pid}-'));
  assert.ok(!buildMjs.includes("path.join(ROOT, '.build-tmp')"));
});

test('O304 commit: backup before rename, reverse rollback, no atomic claim', () => {
  assert.ok(buildMjs.includes("path.join(tmpDir, '.backup')"));
  assert.ok(buildMjs.includes('fs.copyFileSync(dest, bak)'));
  assert.ok(buildMjs.includes('committed.slice().reverse()'));
  assert.ok(buildMjs.includes('fs.copyFileSync(path.join(backupDir, rel), dest)'));
  assert.ok(buildMjs.includes('fs.rmSync(dest, { force: true })'));
  assert.ok(buildMjs.includes('throw commitErr'));
  // Wording no longer overclaims whole-batch atomicity.
  assert.ok(!buildMjs.includes('原子提交'));
  assert.ok(!buildMjs.includes('原子写入'));
  assert.ok(!buildMjs.includes('原子流程'));
});

test('O307 part-05 whitelist tables are null-prototype', () => {
  assert.ok(part05.includes('var ALLOWED = Object.create(null);'));
  assert.ok(part05.includes('var DROP = Object.create(null);'));
  assert.ok(!part05.includes('var ALLOWED = {};'));
  assert.ok(!part05.includes('var DROP = {};'));
});
