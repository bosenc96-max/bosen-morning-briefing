// R2 batch 67 residuals: O278-R1 (wx-face reuse), O283-R1
// (half-group repair), O280-R1 (storageArea guard), O294-R1
// (tutNavSeq). Static pins on the shipped sources.
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const p01 = fs.readFileSync(path.join(root, 'assets/js/parts/part-01.js'), 'utf8');
const p22 = fs.readFileSync(path.join(root, 'assets/js/parts/part-22.js'), 'utf8');
const tut = fs.readFileSync(path.join(root, 'tutorial-antigravity.html'), 'utf8');

// O278-R1: existing face reused as anchor, actions still added.
assert.ok(p22.includes("var existingFace = card.querySelector('.wx-face');"), 'O278-R1 face lookup');
assert.ok(p22.includes('if (existingFace) { anchor = existingFace; }'), 'O278-R1 face reuse');
assert.ok(p22.includes("if (card.querySelector('.wx-actions')) { return; }"), 'O278 actions early-out kept');

// O283-R1: completeness criterion + repair by data-cat-name.
assert.ok(p01.includes('if (directGroups === CATS.length && !loose.length) { return; }'), 'O283-R1 completeness');
assert.ok(p01.includes("child.getAttribute('data-cat-name')"), 'O283-R1 reuse map');
assert.ok(p01.includes('if (existing[cat.name]) {'), 'O283-R1 shell reuse');
assert.ok(p01.includes("!groups[g].body.querySelector('.news-bigtitle')"), 'O283-R1 no duplicate bigtitle');
assert.ok(!p01.includes("classList.contains('cat-group')) { return; }"), 'O283 old presence guard gone');

// O280-R1: sessionStorage events cannot clear the home city.
assert.ok(p22.includes('if (e && e.storageArea && e.storageArea !== window.localStorage) { return; }'),
  'O280-R1 storageArea guard');

// O294-R1: shared monotonic sequence, both callbacks check it.
assert.ok(tut.includes('var tutNavSeq = 0;'), 'O294-R1 counter');
assert.ok(tut.includes('var seq = ++tutNavSeq;'), 'O294-R1 showPanel bumps');
assert.strictEqual((tut.match(/seq !== tutNavSeq/g) || []).length, 2, 'O294-R1 both rAF guards');
console.log('batch67 residuals runtime ok');
