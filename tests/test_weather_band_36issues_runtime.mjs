import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = process.cwd();
const P22_SRC = fs.readFileSync(path.join(ROOT, 'assets/js/parts/part-22.js'), 'utf8');
const P19_SRC = fs.readFileSync(path.join(ROOT, 'assets/js/parts/part-19.js'), 'utf8');

// Extract production parseWxBandEntry & wxBandTone from part-22.js
function loadWxParser() {
  const start = P22_SRC.indexOf('var WX_CITY_ORDER =');
  const end = P22_SRC.indexOf('function buildWeatherRangeBand(');
  assert.ok(start > 0 && end > start, 'parseWxBandEntry block found in part-22.js');
  const snippet = P22_SRC.slice(start, end) + '\n;({ WX_CITY_ORDER, parseWxBandEntry, wxBandTone })';
  return vm.runInNewContext(snippet, {});
}

function stripTags(html) {
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function makeCard(city, tempText, condText) {
  return {
    querySelector(sel) {
      if (sel === 'h3') return city != null ? { textContent: city } : null;
      if (sel === '.wx-temp') return tempText != null ? { textContent: tempText } : null;
      if (sel === '.wx-cond') return condText != null ? { textContent: condText } : null;
      return null;
    }
  };
}

test('36 issues batch audit: parseWxBandEntry parses every real weather card safely', () => {
  const { WX_CITY_ORDER, parseWxBandEntry } = loadWxParser();
  const dir = path.join(ROOT, 'data/issues');
  const files = fs.readdirSync(dir).filter(f => /^\d{3}\.html$/.test(f)).sort();
  assert.ok(files.length >= 36, `expected >= 36 issues, got ${files.length}`);

  let totalCards = 0;
  let validCards = 0;
  let missingCards = 0;
  let saw036Hays = false;

  for (const file of files) {
    const html = fs.readFileSync(path.join(dir, file), 'utf8');
    const cardRe = /<article\s+class="wx"[^>]*>([\s\S]*?)<\/article>/g;
    let m;
    const citiesInIssue = [];
    while ((m = cardRe.exec(html)) !== null) {
      totalCards++;
      const block = m[1];
      const h3m = block.match(/<h3>([\s\S]*?)<\/h3>/);
      const tm = block.match(/<(?:p|div)\s+class="wx-temp"[^>]*>([\s\S]*?)<\/(?:p|div)>/);
      const cm = block.match(/<p\s+class="wx-cond"[^>]*>([\s\S]*?)<\/p>/);
      const city = h3m ? stripTags(h3m[1]).replace(/\s+/g, '') : '';
      const tempText = tm ? stripTags(tm[1]) : '';
      const condText = cm ? stripTags(cm[1]) : '';
      const entry = parseWxBandEntry(makeCard(city, tempText, condText));
      citiesInIssue.push(entry.city);

      if (entry.missing) {
        missingCards++;
        assert.ok(typeof entry.note === 'string' && entry.note.length > 0, `${file} ${city}: missing note must be non-empty`);
      } else {
        validCards++;
        assert.ok(Number.isFinite(entry.lo) && Number.isFinite(entry.hi), `${file} ${city}: finite bounds`);
        assert.ok(entry.lo <= entry.hi, `${file} ${city}: lo (${entry.lo}) <= hi (${entry.hi})`);
        assert.ok(entry.lo >= -60 && entry.hi <= 60, `${file} ${city}: sane Earth temperature`);
      }

      if (file === '036.html' && city === '海斯') {
        saw036Hays = true;
        assert.equal(entry.missing, true, '036 海斯 must be flagged missing (当日最高未查到)');
        assert.ok(entry.note.includes('最高未查到'), `036 海斯 note should state 最高未查到, got: ${entry.note}`);
        assert.ok(entry.note.includes('2°C'), `036 海斯 note should keep known low 2°C, got: ${entry.note}`);
      }
    }
    // Check known 5-city fixed order subset when all 5 are present
    const known = citiesInIssue.filter(c => WX_CITY_ORDER.includes(c));
    if (known.length === 5) {
      assert.deepEqual(known, Array.from(WX_CITY_ORDER), `${file}: 5 cities must follow fixed order`);
    }
  }

  assert.ok(totalCards >= 150, `expected >= 150 weather cards across 36 issues, got ${totalCards}`);
  assert.ok(validCards >= 140, `expected >= 140 valid cards, got ${validCards}`);
  assert.ok(saw036Hays, '036.html 海斯 verified');
});

test('parseWxBandEntry extreme & edge-case temperature formats', () => {
  const { parseWxBandEntry, wxBandTone } = loadWxParser();

  // Unicode minus + decimal
  const uMinus = parseWxBandEntry(makeCard('沈阳', '−15.5°C / −22.0°C', '晴冷'));
  assert.equal(uMinus.missing, false);
  assert.equal(uMinus.lo, -22.0);
  assert.equal(uMinus.hi, -15.5);
  assert.equal(wxBandTone(uMinus.lo, uMinus.hi), 'tone-cold');

  // Approximate values preserved
  const approx = parseWxBandEntry(makeCard('卡尔加里', '约 4°C / 约 -5°C', '晴'));
  assert.equal(approx.missing, false);
  assert.equal(approx.lo, -5);
  assert.equal(approx.hi, 4);
  assert.equal(approx.loApprox, true);
  assert.equal(approx.hiApprox, true);

  // Equal min and max
  const eq = parseWxBandEntry(makeCard('鞍山', '0°C / 0°C', '阴'));
  assert.equal(eq.missing, false);
  assert.equal(eq.lo, 0);
  assert.equal(eq.hi, 0);

  // Missing low
  const missLo = parseWxBandEntry(makeCard('海斯', '12°C / 未查到', '最高 12°C，夜间最低未查到'));
  assert.equal(missLo.missing, true);
  assert.ok(missLo.note.includes('最低未查到'));
  assert.ok(missLo.note.includes('12°C'));

  // Both missing
  const missBoth = parseWxBandEntry(makeCard('海斯', '未查到', '当日气温未查到'));
  assert.equal(missBoth.missing, true);
  assert.equal(missBoth.note, '气温未查到');

  // Reversed low/high order still normalized to lo <= hi
  const rev = parseWxBandEntry(makeCard('京都', '14°C / 20°C', '雨'));
  assert.equal(rev.missing, false);
  assert.equal(rev.lo, 14);
  assert.equal(rev.hi, 20);
  assert.equal(wxBandTone(rev.lo, rev.hi), 'tone-mild');
});

test('part-19.js dual-edge fade handles 6px tolerance and iOS Safari rubber-band overscroll', () => {
  const classes = new Set();
  const listeners = {};
  const strip = {
    scrollLeft: 0,
    clientWidth: 300,
    scrollWidth: 900,
    classList: {
      toggle(name, force) {
        if (force) classes.add(name);
        else classes.delete(name);
      }
    },
    addEventListener(ev, fn) { listeners[ev] = fn; },
    removeEventListener(ev) { delete listeners[ev]; }
  };
  const win = {
    addEventListener() {},
    setTimeout(fn) { fn(); return 1; },
    clearTimeout() {}
  };
  const doc = {
    readyState: 'complete',
    querySelectorAll() { return [strip]; },
    addEventListener() {}
  };
  vm.runInNewContext(P19_SRC, { window: win, document: doc, setTimeout: win.setTimeout, clearTimeout: win.clearTimeout, WeakMap });

  // Initial at-start
  assert.equal(classes.has('at-start'), true);
  assert.equal(classes.has('at-end'), false);

  // iOS Safari negative rubber-band overscroll at left edge
  strip.scrollLeft = -12;
  win.__refreshSecnavFade(strip);
  assert.equal(classes.has('at-start'), true);
  assert.equal(classes.has('at-end'), false);

  // Middle
  strip.scrollLeft = 200;
  win.__refreshSecnavFade(strip);
  assert.equal(classes.has('at-start'), false);
  assert.equal(classes.has('at-end'), false);

  // Within 6px of right end -> at-end must engage
  strip.scrollLeft = 595; // 595 + 300 = 895 >= 900 - 6
  win.__refreshSecnavFade(strip);
  assert.equal(classes.has('at-end'), true);
  assert.equal(classes.has('at-start'), false);

  // iOS Safari overscroll past right end
  strip.scrollLeft = 615;
  win.__refreshSecnavFade(strip);
  assert.equal(classes.has('at-end'), true);
});

test('36-issue structural coverage: every section suffix (001-036) maps to 4 languages & 5 pillars', () => {
  const p21 = fs.readFileSync(path.join(ROOT, 'assets/js/parts/part-21.js'), 'utf8');
  const lm = p21.match(/var EDITORIAL_LANG_MAP = (\{[\s\S]*?\});/);
  assert.ok(lm, 'EDITORIAL_LANG_MAP present in part-21.js');
  const langMap = vm.runInNewContext('(' + lm[1] + ')', {});

  const pm = P22_SRC.match(/var ED_PILLARS = (\[[\s\S]*?\]);/);
  assert.ok(pm, 'ED_PILLARS present in part-22.js');
  const pillars = vm.runInNewContext('(' + pm[1] + ')', {});
  const pillarSufs = new Set();
  for (const p of pillars) {
    for (const s of p.sufs) pillarSufs.add(s);
  }

  const dir = path.join(ROOT, 'data/issues');
  const files = fs.readdirSync(dir).filter(f => /^\d{3}\.html$/.test(f)).sort();
  const seenSufs = new Set();
  for (const file of files) {
    const html = fs.readFileSync(path.join(dir, file), 'utf8');
    const re = /<section[^>]*class="blk"[^>]*id="[^"]*-([a-z0-9]+)"/g;
    let m;
    while ((m = re.exec(html)) !== null) {
      seenSufs.add(m[1]);
    }
  }
  assert.ok(seenSufs.size >= 24, `expected >= 24 suffixes across 36 issues, got ${seenSufs.size}`);
  for (const suf of seenSufs) {
    assert.ok(langMap[suf], `suffix "${suf}" missing from EDITORIAL_LANG_MAP`);
    assert.ok(pillarSufs.has(suf), `suffix "${suf}" missing from ED_PILLARS`);
  }

  /* Strict monotonicity: walking LOGICAL_CHAPTERS top-to-bottom must never jump backwards in ED_PILLARS */
  const cm = p21.match(/var LOGICAL_CHAPTERS = (\[[\s\S]*?\]);/);
  assert.ok(cm, 'LOGICAL_CHAPTERS present in part-21.js');
  const chapters = vm.runInNewContext('(' + cm[1] + ')', {});
  const sufToIdx = {};
  pillars.forEach((p, idx) => p.sufs.forEach(s => { sufToIdx[s] = idx; }));
  let maxIdx = -1;
  for (const ch of chapters) {
    for (const raw of ch.suffixes) {
      const suf = raw.replace(/^-/, '');
      const pIdx = sufToIdx[suf];
      assert.ok(typeof pIdx === 'number', `chapter suffix "${suf}" must map to a pillar`);
      assert.ok(pIdx >= maxIdx, `pillar index jumped backwards at "${suf}": ${pIdx} < ${maxIdx}`);
      maxIdx = pIdx;
    }
  }
  assert.equal(maxIdx, pillars.length - 1, 'all 5 pillars reached in monotonic order');
});
