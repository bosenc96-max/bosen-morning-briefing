// Batch 80 runtime pins: O355 README JS tests, O356 publishing
// hard inputs, O357 cutoff wording, O358 AGENTS rewrite,
// O359/O360 removed public files stay removed.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
const agents = fs.readFileSync(path.join(ROOT, 'AGENTS.md'), 'utf8');
const manifest = fs.readFileSync(
  path.join(ROOT, 'manifest.webmanifest'), 'utf8');

test('O355 README runs the JS regression tests like CI', () => {
  const cmd = 'for f in tests/*.mjs; do node "$f" || exit 1; done';
  assert.ok(readme.split(cmd).length - 1 >= 2);
});

test('O356 README lists every publishing hard input', () => {
  for (const needle of [
    'build-meta/extract-manifest.json', 'cutoffLabel',
    'data/extras/archive.html', 'data-open-date', '双向全等',
    'data/rss-meta.json',
  ]) assert.ok(readme.includes(needle), needle);
});

test('O357 cutoff wording is usual-11:00, per-issue label wins', () => {
  assert.ok(readme.includes('通常数据截至当日 11:00'));
  assert.ok(readme.includes('具体以当期 `cutoffLabel` 为准'));
  assert.ok(!readme.includes('数据截至当日 11:00（北京时间），审校后'));
  assert.ok(!readme.includes('默认取当日 11:00'));
  assert.ok(manifest.includes('通常数据截至当日 11:00'));
});

test('O358 AGENTS matches the split-build architecture', () => {
  for (const stale of [
    '没有构建步骤', '单文件，约 210 万字符', '网站分 24 节',
    '642 项检查表', '改完直接推就是新版',
  ]) assert.ok(!agents.includes(stale), stale);
  for (const needle of [
    '拆分构建', '勿手改', '18 栏', '613 项名义、有效 583 项、作废 30 项',
    'node scripts/build.mjs', 'tests/*.mjs',
    'site_quality.py --verify-report --strict',
    '小森解封回来主笔日报/版画/长文', 'lemon＋DeepSeek 双审',
    '等他说「可以」再推',
  ]) assert.ok(agents.includes(needle), needle);
});

test('O359/O360 abolished files are out of the public tree', () => {
  assert.equal(fs.existsSync(path.join(ROOT, 'CODEX_AUTOMATIONS.md')), false);
  assert.equal(
    fs.existsSync(path.join(ROOT, 'layout-redesign-draft.html')), false);
});
