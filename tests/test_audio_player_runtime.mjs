// Regression test: MUJI spoken-audio (口播) player wiring, build manifest,
// CSS parity, and runtime hydration for available (19 issues) & empty issues.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('data/audio-manifest.json wires 19 issues with relative paths', () => {
  const raw = JSON.parse(read('data/audio-manifest.json'));
  assert.equal(raw.schemaVersion, 1);
  assert.ok(raw.episodes && typeof raw.episodes === 'object');
  const keys = Object.keys(raw.episodes).sort();
  assert.deepEqual(keys, ['001','002','003','004','005','006','007','008','009','010','011','012','013','014','015','016','017','018','019','020','021','022','023','024','025','026','027','028','029','030','031','032','033','034','035','036','037','038','039','040','041']);
  for (const i of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41]) {
    const id = String(i).padStart(3, '0');
    const ep = raw.episodes[id];
    assert.equal(ep.src, `assets/audio/${id}.mp3`);
    assert.ok(/^2026-1[12]-\d\d$/.test(ep.date));
    assert.ok(!/^https?:|^\/\//i.test(ep.src), 'no external URL');
  }
});

test('built index.html inlines window.__AUDIO_MANIFEST__ and window.__ISSUE_NO_BY_DATE__', () => {
  const html = read('index.html');
  const mAudio = html.match(/window\.__AUDIO_MANIFEST__\s*=\s*(\{[\s\S]*?\});/);
  assert.ok(mAudio, 'window.__AUDIO_MANIFEST__ inlined in index.html');
  const audioManifest = JSON.parse(mAudio[1]);
  assert.equal(audioManifest.count, 41);
  assert.equal(audioManifest.rangeLabel, '001–041');
  assert.equal(audioManifest.latestDate, '2026-12-11');
  assert.equal(Object.keys(audioManifest.byDate).length, 41);
  assert.equal(audioManifest.byDate['2026-11-01'].issueId, '001');
  assert.equal(audioManifest.byDate['2026-12-11'].issueId, '041');

  const mNos = html.match(/window\.__ISSUE_NO_BY_DATE__\s*=\s*(\{[\s\S]*?\});/);
  assert.ok(mNos, 'window.__ISSUE_NO_BY_DATE__ inlined in index.html');
  const nos = JSON.parse(mNos[1]);
  assert.ok(Object.keys(nos).length >= 40, 'all 40+ issues mapped');
  assert.equal(nos['2026-11-01'], '001');
  assert.equal(nos['2026-12-10'], '040');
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
