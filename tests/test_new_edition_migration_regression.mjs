import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = process.cwd();
const P21 = fs.readFileSync(path.join(ROOT, 'assets/js/parts/part-21.js'), 'utf8');
const P22 = fs.readFileSync(path.join(ROOT, 'assets/js/parts/part-22.js'), 'utf8');
const CSS = fs.readFileSync(path.join(ROOT, 'assets/css/main.css'), 'utf8');

test('S-03/S-04/I-40: 001-036 all 36 issues suffix coverage & strict pillar monotonicity', () => {
  const chs = vm.runInNewContext('(' + P21.match(/var LOGICAL_CHAPTERS = (\[[\s\S]*?\]);/)[1] + ')', {});
  const langMap = vm.runInNewContext('(' + P21.match(/var EDITORIAL_LANG_MAP = (\{[\s\S]*?\});/)[1] + ')', {});
  const pillars = vm.runInNewContext('(' + P22.match(/var ED_PILLARS = (\[[\s\S]*?\]);/)[1] + ')', {});

  const chOrder = chs.flatMap(c => c.suffixes.map(s => s.replace(/^-/, '')));
  const sufToP = {};
  pillars.forEach((p, i) => p.sufs.forEach(s => { sufToP[s] = i; }));

  const dir = path.join(ROOT, 'data/issues');
  const files = fs.readdirSync(dir).filter(f => /^\d{3}\.html$/.test(f)).sort();
  assert.ok(files.length >= 37, `all >=37 issues present (got ${files.length})`);

  const allSufs = new Set();
  for (const f of files) {
    const html = fs.readFileSync(path.join(dir, f), 'utf8');
    const rawSufs = [...html.matchAll(/<section[^>]*class="blk"[^>]*id="[^"]*-([a-z0-9]+)"/g)].map(m => m[1]);
    assert.ok(rawSufs.length >= 17, `${f} has sections`);
    rawSufs.forEach(s => allSufs.add(s));
    const extra = rawSufs.filter(s => !chOrder.includes(s));
    assert.deepEqual(extra, [], `${f} has no leftover unmapped sections`);

    const reordered = chOrder.filter(s => rawSufs.includes(s));
    let prev = -1;
    for (const s of reordered) {
      assert.ok(langMap[s], `${f}: suffix ${s} mapped in EDITORIAL_LANG_MAP`);
      assert.ok(typeof sufToP[s] === 'number', `${f}: suffix ${s} mapped in ED_PILLARS`);
      assert.ok(sufToP[s] >= prev, `${f}: pillar jumped backwards at ${s}`);
      prev = sufToP[s];
    }
  }
  assert.ok(allSufs.size >= 24, `covered >=24 unique suffixes across ${files.length} issues (got ${allSufs.size})`);
  assert.deepEqual(Array.from(pillars, p => p.short), ['五城', '世声', '起居', '开卷', '星影'], 'finalized 5 pillar short names');
  assert.deepEqual(Array.from(pillars, p => p.full), ['五城晨事', '世声市潮', '起居三餐', '案头开卷', '观星番影'], 'finalized 5 pillar full names');
  assert.match(P22, /firstByPillar\[dPid\] = domSecs\[d\]/, 'S-04: pillar target resolves in DOM order');
});

test('S-05/S-07/I-08/I-14/I-22/I-23/I-25/I-31: scroll lock race safety, modal semantics, and theme-color', () => {
  const P08 = fs.readFileSync(path.join(ROOT, 'assets/js/parts/part-08.js'), 'utf8');
  const P11 = fs.readFileSync(path.join(ROOT, 'assets/js/parts/part-11.js'), 'utf8');
  assert.match(P22, /var pillarNavSeq = 0;/, 'S-05: monotonic navigation sequence');
  assert.match(P22, /window\.clearTimeout\(pillarLockTimer\)/, 'S-05: cancellable lock timer');
  assert.match(P22, /getPillarScrollOffset/, 'S-05: exact offset scroll');
  assert.match(P22, /_pillarWrapped/, 'S-05: __userNav cross-nav lock cancel');
  assert.match(P11, /history\.replaceState\(null, '', '#' \+ sec\.id\)/, 'S-05: jumpTo syncs URL');
  assert.match(P22, /drawer\.setAttribute\('role', 'dialog'\)/, 'S-07: catalog dialog role');
  assert.match(P22, /drawer\.setAttribute\('aria-modal', 'true'\)/, 'S-07: catalog aria-modal');
  assert.match(P22, /savedBgState/, 'S-07: saves & restores all body direct children');
  assert.match(P22, /isFocusableCandidate/, 'S-07: excludes closed details/hidden/inert');
  assert.match(P22, /syncHiddenSecnavA11y/, 'I-08: hidden secnav-scroll isolated on mobile');
  assert.match(P22, /tabs\.querySelectorAll\('\.tab-btn\[id\]'\)/, 'I-14: catalog single-source from .tabs');
  assert.match(P22, /dets\[i\]\.dataset\.userToggled === '1'/, 'I-25: user toggle preserved across 860px');
  assert.match(P22, /a\.search-result, button\.search-result/, 'I-22: precise search result click check');
  assert.match(P08, /getPropertyValue\('--bg'\)/, 'I-31: theme-color reads --bg token');
});

test('S-01/I-17/I-18/I-24/vegetable-price cleanup: CSS invariants', () => {
  assert.ok(!/\.prices\s*\{/.test(CSS.replace(/\.issue-panel\s+\.prices/g, '')), 'no bare .prices rule');
  assert.ok(!/(^|,\s*)\.price-city\b/m.test(CSS), 'no bare .price-city rule');
  assert.match(CSS, /#site-search-input\s*\{\s*font-size:\s*16px;/, 'I-24: mobile search input 16px');
  assert.match(CSS, /\.ed-cat-close\s*\{[^}]*min-width:\s*44px;[^}]*min-height:\s*44px;/, 'I-17: 44x44 close button');
  for (const m of CSS.matchAll(/([^{}/]+)\{([^{}]+)\}/g)) {
    const sel = m[1].trim();
    const body = m[2];
    if (/color\s*:\s*var\(--accent\)/.test(body)) {
      assert.ok(!/(^|[\s,+>~])a(\b|\.|:|#|$)/.test(sel), `red link leak in selector: ${sel}`);
    }
  }
});
