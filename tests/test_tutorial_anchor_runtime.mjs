// R2 batch 65+67 (O292-O296, O301-O303, O294-R1): tutorial anchors,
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

// O292/O301-O303: frozen anchors are verified against the shared
// historical baseline (id -> normalised title), NOT against current
// position -- inserting a chapter must not force renumbering, and
// swapping/retitling baseline anchors must fail. New headings with
// fresh unique ids are allowed (no hard-coded total).
const baseline = JSON.parse(fs.readFileSync(
  path.join(root, 'tests/fixtures/tutorial-anchor-baseline.json'), 'utf8'));
const bounds = ['a', 'b', 'c'].map(v => tut.indexOf(`<div id="tut-${v}"`));
const sourcesAt = tut.indexOf('<div class="brief-card tut-sources">');
assert.ok(bounds.every(i => i >= 0) && sourcesAt > bounds[2], 'version bodies present');
const decode = t => t.replace(/&amp;/g, '&').replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'");
const norm = t => decode(t.replace(/<[^>]+>/g, '')).split(/\s+/).filter(Boolean).join(' ');
const found = new Map();
['a', 'b', 'c'].forEach((ver, i) => {
  const seg = tut.slice(bounds[i], i < 2 ? bounds[i + 1] : sourcesAt);
  const heads = [...seg.matchAll(/<(h2|h3)\b([^>]*)>([\s\S]*?)<\/\1>/g)];
  assert.ok(heads.length > 0, `tut-${ver} has headings`);
  for (const m of heads) {
    const idm = m[2].match(/\bid="([^"]+)"/);
    assert.ok(idm && idm[1].trim(), `tut-${ver} ${m[1]} carries an explicit id`);
    assert.ok(!found.has(idm[1]), 'heading id unique: ' + idm[1]);
    found.set(idm[1], norm(m[3]));
  }
});
for (const [id, title] of Object.entries(baseline)) {
  assert.strictEqual(found.get(id), title,
    `baseline anchor ${id} present with unchanged title`);
}
assert.ok(found.size >= Object.keys(baseline).length,
  'heading count never drops below baseline (growth allowed)');
// Runtime fallback retained, and part-09 search index prefers the
// explicit id so it stays in sync automatically.
assert.ok(tut.includes('R2-O292: heading ids are frozen explicitly'), 'O292 comment');
assert.ok(part09.includes("hEl.id || ('tut-sec-'"), 'part-09 prefers explicit id');

// O293: aria-label follows expanded state in the shared setter.
assert.ok(tut.includes('btn.setAttribute("aria-label", open ? "收起子目录" : "展开子目录")'),
  'O293 aria-label sync');

// O294: both rAF scrolls bail out when superseded/hidden.
assert.ok(tut.includes('if (seq !== tutNavSeq || activePanel !== target || !target.body || target.body.hidden) { return; }'),
  'O294 showPanel guard');
assert.ok(tut.includes('if (seq !== tutNavSeq || !targetEl.isConnected || targetEl.closest("[hidden]")) { return; }'),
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
