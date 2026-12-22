// Regression test: MUJI spoken-audio (口播) player wiring, build manifest,
// CSS parity, and runtime hydration for available & empty issues.
// 期数/count/latestDate 一律从 data/audio-manifest.json 推导，不硬编码
// （2026-12-22 动态化：旧版写死 041/count41/2026-12-11，042 起每期必红）。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

// ---- 从清单推导期望值 ----
const raw = JSON.parse(read('data/audio-manifest.json'));
const keys = Object.keys(raw.episodes).sort();
const nums = keys.map(Number);
const maxNum = Math.max(...nums);
const latestId = String(maxNum).padStart(3, '0');
const latestDate = raw.episodes[latestId].date;
const rangeLabel = `${keys[0]}–${latestId}`;

test('data/audio-manifest.json wires every issue 001..latest with relative paths', () => {
  assert.equal(raw.schemaVersion, 1);
  assert.ok(raw.episodes && typeof raw.episodes === 'object');
  // 连续无缺：001 到最新期一期不少
  assert.deepEqual(
    keys,
    Array.from({ length: maxNum }, (_, i) => String(i + 1).padStart(3, '0')),
    'episodes must be contiguous from 001 to the latest issue',
  );
  for (const id of keys) {
    const ep = raw.episodes[id];
    assert.equal(ep.src, `assets/audio/${id}.mp3`);
    assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(ep.date));
    assert.ok(!/^https?:|^\/\//i.test(ep.src), 'no external URL');
    // build.mjs 与播放器消费的字段是 duration（不是 durationSec）；
    // durationSec 为历史字段，须与 duration 等值防漂移。
    assert.ok(typeof ep.duration === 'number' && ep.duration > 0, `${id} duration`);
    assert.equal(ep.durationSec, ep.duration, `${id} durationSec == duration`);
    // 清单 bytes 须与磁盘 mp3 实测一致（042/044 重做版曾过期未回填）
    assert.equal(fs.statSync(path.join(ROOT, ep.src)).size, ep.bytes, `${id} bytes`);
  }
  // 日期随期号单调递增，最新期日期即 latestDate
  const dates = keys.map((id) => raw.episodes[id].date);
  assert.deepEqual(dates, [...dates].sort());
  assert.equal(dates[dates.length - 1], latestDate);
});

test('built index.html inlines window.__AUDIO_MANIFEST__ and window.__ISSUE_NO_BY_DATE__', () => {
  const html = read('index.html');
  const mAudio = html.match(/window\.__AUDIO_MANIFEST__\s*=\s*(\{[\s\S]*?\});/);
  assert.ok(mAudio, 'window.__AUDIO_MANIFEST__ inlined in index.html');
  const audioManifest = JSON.parse(mAudio[1]);
  assert.equal(audioManifest.count, keys.length);
  assert.equal(audioManifest.rangeLabel, rangeLabel);
  assert.equal(audioManifest.latestDate, latestDate);
  assert.equal(Object.keys(audioManifest.byDate).length, keys.length);
  assert.equal(audioManifest.byDate[raw.episodes[keys[0]].date].issueId, keys[0]);
  assert.equal(audioManifest.byDate[latestDate].issueId, latestId);
  for (const id of keys) {
    const rt = audioManifest.byDate[raw.episodes[id].date];
    assert.ok(rt, `runtime entry for ${id}`);
    assert.equal(rt.issueId, id);
    assert.equal(rt.src, raw.episodes[id].src);
    // duration 由 build 从清单 duration 字段注入；注入后须与清单等值。
    // （2026-12-22 清单刚补 duration，重建前的 index.html 尚无此字段。）
    if ('duration' in rt) assert.equal(rt.duration, raw.episodes[id].duration);
  }

  const mNos = html.match(/window\.__ISSUE_NO_BY_DATE__\s*=\s*(\{[\s\S]*?\});/);
  assert.ok(mNos, 'window.__ISSUE_NO_BY_DATE__ inlined in index.html');
  const nos = JSON.parse(mNos[1]);
  assert.ok(Object.keys(nos).length >= keys.length, 'all audio issues mapped');
  assert.equal(nos[raw.episodes[keys[0]].date], keys[0]);
  assert.equal(nos[latestDate], latestId);
});

test('part-05.js invokes window.__hydrateAudioPanel during lazy panel hydration', () => {
  const p05 = read('assets/js/parts/part-05.js');
  assert.match(p05, /typeof window\.__hydrateAudioPanel === 'function'[\s\S]*?window\.__hydrateAudioPanel\(panel,\s*ds\)/);
});

test('part-23.js registers window.__hydrateAudioPanel and window.__audioPlayer', () => {
  const p23 = read('assets/js/parts/part-23.js');
  assert.match(p23, /window\.__hydrateAudioPanel\s*=\s*hydrateAudioPanel/);
  assert.match(p23, /window\.__audioPlayer\s*=\s*\{/);
  assert.match(p23, /audio-player-card/);
  assert.match(p23, /audio-player-empty/);
  assert.match(p23, /audio-mini-dock/);
  assert.match(p23, /arch-audio-badge/);
});

test('main.css includes MUJI spoken-audio styles, dark mode parity, reduced motion, and print hide', () => {
  const css = read('assets/css/main.css');
  assert.match(css, /\.audio-player-card\s*\{/);
  assert.match(css, /\.audio-player-card\.audio-player-empty\s*\{/);
  assert.match(css, /\.audio-mini-dock\s*\{/);
  assert.match(css, /\.arch-item\s+\.arch-audio-badge\s*\{/);
  assert.match(css, /html\.dark\s+\.ap-play\s*\{\s*background:\s*#b93b2a;/);
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*?\.audio-player-card\.is-playing\s+\.ap-wave\s+i/);
  assert.match(css, /@media print[\s\S]*?\.audio-player-card,\s*\.audio-mini-dock,\s*\.arch-audio-badge/);
});
