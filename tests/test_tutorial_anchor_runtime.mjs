// R2 batch 65 (O292-O296): tutorial frozen chapter anchors,
// aria-label sync, rAF scroll guards, dead-anchor normalisation
// and modifier-key guard. Static pins plus a real audit of the
// shipped tutorial headings (ids frozen verbatim from the old
// positional scheme, so existing links do not move).
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tut = fs.readFileSync(path.join(root, 'tutorial-antigravity.html'), 'utf8');
const part09 = fs.readFileSync(path.join(root, 'assets/js/parts/part-09.js'), 'utf8');

// O292: every h2/h3 inside the three version bodies carries a
// frozen explicit id, unique page-wide, in the legacy shape.
const bounds = ['a', 'b', 'c'].map(v => tut.indexOf(`<div id="tut-${v}"`));
const sourcesAt = tut.indexOf('<div class="brief-card tut-sources">');
assert.ok(bounds.every(i => i >= 0) && sourcesAt > bounds[2], 'version bodies present');
let total = 0;
const seen = new Set();
['a', 'b', 'c'].forEach((ver, i) => {
  const seg = tut.slice(bounds[i], i < 2 ? bounds[i + 1] : sourcesAt);
  const heads = [...seg.matchAll(/<(h2|h3)\b([^>]*)>/g)];
  assert.ok(heads.length > 0, `tut-${ver} has headings`);
  let hi = -1, sub = 0;
  for (const m of heads) {
    const idm = m[2].match(/\bid="([^"]+)"/);
    assert.ok(idm, `tut-${ver} ${m[1]} carries an explicit id: ${m[0].slice(0, 60)}`);
    if (m[1] === 'h2') { hi++; sub = 0; assert.strictEqual(idm[1], `tut-sec-${ver}-${hi}`); }
    else { assert.strictEqual(idm[1], `tut-sec-${ver}-${hi}-${sub}`); sub++; }
    assert.ok(!seen.has(idm[1]), 'heading id unique: ' + idm[1]);
    seen.add(idm[1]);
    total++;
  }
});
// 155 headings live in the three bodies (32 h2 + 123 h3); the page
// title and 主要来源 h2 sit outside the bodies and never had
// positional ids.
assert.strictEqual(total, 155, 'frozen heading count');
// Spot-check frozen mapping against chapter text (zero link drift).
assert.ok(tut.includes('<h2 id="tut-sec-a-0" class="tut-version-title">'), 'a version title frozen');
assert.ok(tut.includes('<h2 id="tut-sec-a-2">第 1 章'), 'a chapter 1 frozen');
assert.ok(tut.includes('<h3 id="tut-sec-a-2-0">1.1'), 'a 1.1 frozen');
// Runtime fallback retained, and part-09 search index prefers the
// explicit id so it stays in sync automatically.
assert.ok(tut.includes('R2-O292: heading ids are frozen explicitly'), 'O292 comment');
assert.ok(part09.includes("hEl.id || ('tut-sec-'"), 'part-09 prefers explicit id');

// O293: aria-label follows expanded state in the shared setter.
assert.ok(tut.includes('btn.setAttribute("aria-label", open ? "收起子目录" : "展开子目录")'),
  'O293 aria-label sync');

// O294: both rAF scrolls bail out when superseded/hidden.
assert.ok(tut.includes('if (activePanel !== target || !target.body || target.body.hidden) { return; }'),
  'O294 showPanel guard');
assert.ok(tut.includes('if (!targetEl.isConnected || targetEl.closest("[hidden]")) { return; }'),
  'O294 openFromHash guard');

// O295: dead tutorial-shaped anchors normalise to the version entry.
assert.ok(tut.includes('R2-O295 (with O236)'), 'O295 landed');
assert.ok(tut.includes("history.replaceState(null, '', '#tut-' + matchedPanel.ver)"),
  'O295 replaceState normalisation');
assert.ok(tut.includes('if (!targetEl && vm)'), 'O295 only for tutorial-shaped hashes');

// O296: modifier / non-primary clicks are never intercepted.
assert.ok(tut.includes('if (ev.button !== 0 || ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.altKey) { return; }'),
  'O296 modifier guard at handler entry');

console.log('tutorial-anchor runtime ok');
