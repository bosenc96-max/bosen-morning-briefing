// Regression test: archive list (.arch-item) carries three-digit zero-padded
// issue numbers (001-NNN) in built index.html, with idempotent runtime fallback
// in part-21.js and nowrap/tabular-nums CSS rules in main.css.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('index.html archive list renders 001..NNN issue numbers on every entry including latest', () => {
  const manifest = JSON.parse(read('build-meta/extract-manifest.json'));
  const html = read('index.html');
  const start = html.indexOf('<div id="view-archive"');
  assert.ok(start !== -1, '#view-archive exists in index.html');
  const end = html.indexOf('</section>', start);
  assert.ok(end > start, '#view-archive section closes');
  const archHtml = html.slice(start, end);

  const expectedByDate = new Map(
    manifest.issues.map((it) => [it.date, String(it.issueNum).padStart(3, '0')])
  );

  const itemRe = /<button\b[^>]*\bclass="[^"]*\barch-item\b[^"]*"[^>]*\bdata-open-date="([^"]+)"[^>]*>([\s\S]*?)<\/button>/gi;
  const seen = new Map();
  let m;
  while ((m = itemRe.exec(archHtml)) !== null) {
    const [, ds, inner] = m;
    assert.ok(!seen.has(ds), `no duplicate archive date: ${ds}`);
    const noMatches = [...inner.matchAll(/<span\b[^>]*\bclass="[^"]*\barch-no\b[^"]*"[^>]*>([^<]+)<\/span>/gi)];
    assert.equal(noMatches.length, 1, `${ds} has exactly one .arch-no`);
    const expectedNo = expectedByDate.get(ds);
    assert.ok(expectedNo, `${ds} exists in extract-manifest`);
    assert.equal(noMatches[0][1].trim(), `第 ${expectedNo} 期`, `${ds} issue number text matches`);
    const sumIdx = inner.indexOf('class="sum"');
    const noIdx = inner.indexOf('class="arch-no"');
    const goIdx = inner.indexOf('class="go"');
    assert.ok(sumIdx !== -1 && noIdx > sumIdx && goIdx > noIdx, `${ds} order: .sum -> .arch-no -> .go`);
    seen.set(ds, expectedNo);
  }

  assert.equal(seen.size, manifest.issues.length, `all ${manifest.issues.length} issues present`);
  const sortedNos = [...seen.values()].sort();
  assert.equal(sortedNos[0], '001', 'starts at 001');
  assert.equal(sortedNos[sortedNos.length - 1], String(manifest.issues.length).padStart(3, '0'), 'ends at latest issue number');
  const latestDate = [...expectedByDate.keys()].sort().pop();
  assert.ok(seen.has(latestDate), `latest issue ${latestDate} is included in archive list`);
});

test('main.css styles .arch-no with tabular-nums, nowrap, and mobile wrap safety', () => {
  const css = read('assets/css/main.css');
  const noBlock = css.match(/\.arch-item\s+\.arch-no\s*\{[^}]+\}/);
  assert.ok(noBlock, '.arch-item .arch-no rule exists');
  assert.match(noBlock[0], /font-variant-numeric:\s*tabular-nums/);
  assert.match(noBlock[0], /white-space:\s*nowrap/);
  assert.match(css, /@media\s*\(max-width:\s*860px\)[\s\S]*?\.arch-item\s+\.sum\s*\{\s*flex:\s*1\s+1\s+100%;\s*\}/);
});

test('part-21.js enhanceArchive includes idempotent .arch-no fallback', () => {
  const js = read('assets/js/parts/part-21.js');
  assert.match(js, /function enhanceArchive\(\)[\s\S]*?!btn\.querySelector\('\.arch-no'\)[\s\S]*?padStart\(3,\s*'0'\)/);
});
