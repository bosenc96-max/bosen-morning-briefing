// R2-O241..O245 runtime assertions: real remapCloneIds,
// validateCollectionsDeep and getSectionNode fallback extracted
// from part-17.js and executed against stubs; O244/O245 focus
// behaviour is pinned statically (no DOM in this harness).
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const root = new URL('../', import.meta.url);
const part17 = readFileSync(new URL('assets/js/parts/part-17.js', root), 'utf8');
const part05 = readFileSync(new URL('assets/js/parts/part-05.js', root), 'utf8');

function extract(src, startMark, endMark) {
  const s = src.indexOf(startMark);
  assert.notEqual(s, -1, startMark);
  const e = src.indexOf(endMark, s);
  assert.notEqual(e, -1, endMark);
  return src.slice(s, e);
}

/* ---- O241: clone id remap + reference rewrite ---- */
{
  const seg = extract(part17, 'var collCloneSeq = 0;',
    '/* R2-O115/O116/O117');
  const remapCloneIds = new Function(seg + '\nreturn remapCloneIds;')();

  function el(attrs, children) {
    return {
      attrs: Object.assign({}, attrs || {}),
      children: children || [],
      getAttribute(k) {
        return Object.prototype.hasOwnProperty.call(this.attrs, k)
          ? this.attrs[k] : null;
      },
      setAttribute(k, v) { this.attrs[k] = String(v); },
      removeAttribute(k) { delete this.attrs[k]; },
    };
  }
  const title = el({ id: 't1' });
  const input = el({ id: 'in1' });
  const label = el({ 'for': 'in1' });
  const dupA = el({ id: 'dup' });
  const dupB = el({ id: 'dup' });
  const box = el({
    'aria-labelledby': 't1 outside-id sec-root',
    'aria-controls': 'dup',
    'aria-describedby': 'gone',
  });
  const linkIn = el({ href: '#t1' });
  const linkRoot = el({ href: '#sec-root' });
  const linkOut = el({ href: '#other-section' });
  const labelOut = el({ 'for': 'outside-input' });
  const clone = el({ id: 'sec-root' },
    [title, input, label, dupA, dupB, box, linkIn, linkRoot, linkOut, labelOut]);
  remapCloneIds(clone);
  assert.equal(clone.getAttribute('id'), null, 'root id removed');
  assert.equal(title.getAttribute('id'), 'coll-clone-1-t1');
  assert.equal(label.getAttribute('for'), 'coll-clone-1-in1');
  assert.equal(dupA.getAttribute('id'), 'coll-clone-1-dup');
  assert.equal(dupB.getAttribute('id'), 'coll-clone-1-dup-2');
  assert.equal(box.getAttribute('aria-labelledby'), 'coll-clone-1-t1',
    'outside + root tokens dropped');
  assert.equal(box.getAttribute('aria-controls'), 'coll-clone-1-dup');
  assert.equal(box.getAttribute('aria-describedby'), null,
    'all-dropped attribute removed');
  assert.equal(linkIn.getAttribute('href'), '#coll-clone-1-t1');
  assert.equal(linkRoot.getAttribute('href'), null, 'root href dropped');
  assert.equal(linkOut.getAttribute('href'), '#other-section',
    'outside href kept as navigation');
  assert.equal(labelOut.getAttribute('for'), null, 'outside for dropped');
  // second clone gets a fresh prefix (no cross-clone collision)
  const clone2 = el({ id: 'sec-root' }, [el({ id: 't1' })]);
  remapCloneIds(clone2);
  assert.equal(clone2.children[0].getAttribute('id'), 'coll-clone-2-t1');
}

/* ---- O243: deep structure validation ---- */
{
  const seg = extract(part17, 'function validateCollectionsDeep(c) {',
    'function renderFromCollections(c) {');
  const validate = new Function(seg + '\nreturn validateCollectionsDeep;')();
  const good = () => ({
    dates: ['2026-12-06'],
    latestDate: '2026-12-06',
    groups: [{ key: 'reading', rows: [{ ds: '2026-12-06', title: 'T', sub: '' }] }],
    anime: { rows: [{ ds: '2026-12-06', title: 'A', syn: 's' }] },
    agent: { rows: [{ ds: '2026-12-06', title: 'G', tool: 'x' }] },
    weeks: { spans: [{ days: ['2026-12-06'],
      keyItems: [{ t: 'k', ds: '2026-12-06', href: '' }] }] },
    byDate: { '2026-12-06': {
      headlines: [{ cat: 'c', titles: ['t'] }],
      flashnews: ['f'],
      quickread: [{ t: 'q', href: '' }],
    } },
    lunarByDate: {},
    files: { '2026-12-06': 'data/issues/036.html' },
  });
  validate(good()); // must not throw
  const badCases = [
    (c) => { c.groups = [null]; },
    (c) => { c.groups[0].rows = [{ ds: '2026-12-06', title: 3 }]; },
    (c) => { c.groups[0].rows = [{ title: 'no ds' }]; },
    (c) => { c.anime.rows = 'nope'; },
    (c) => { c.agent.rows[0].ds = '12/06'; },
    (c) => { c.weeks.spans = [null]; },
    (c) => { c.weeks.spans[0].days = []; },
    (c) => { c.weeks.spans[0].days = [20261206]; },
    (c) => { c.weeks.spans[0].keyItems = [{ t: 'k' }]; },
    (c) => { c.dates = [null]; },
    (c) => { c.byDate['2026-12-06'].headlines = [{ cat: 'c', titles: 'x' }]; },
    (c) => { c.byDate['2026-12-06'].flashnews = [1]; },
    (c) => { c.byDate['2026-12-06'].quickread = [{ href: '' }]; },
  ];
  for (const mutate of badCases) {
    const c = good();
    mutate(c);
    assert.throws(() => validate(c), /collections structure invalid/);
  }
  // real payload passes
  const real = JSON.parse(readFileSync(
    new URL('data/collections.json', root), 'utf8'));
  validate(real);
}

/* ---- O242: fallback fetch version + hash contract ---- */
{
  const seg = extract(part17, 'function stripActiveContent(root) {',
    'function sectionIdFor(ds, key) {');
  async function run(win, fetchImpl) {
    const calls = [];
    win.fetch = fetchImpl(calls);
    win.DOMParser = class {
      parseFromString(html) { return { html, parsed: true }; }
    };
    const fn = new Function('window', 'panelEl', 'findDetailNode', 'COLL',
      seg + '\nreturn getSectionNode;');
    const getSectionNode = fn(win, () => null,
      (docRoot, key) => ({ docRoot, key }),
      { files: { '2026-12-06': 'data/issues/036.html' } });
    const out = await getSectionNode('2026-12-06', 'reading');
    return { out, calls };
  }
  const okFetch = (calls) => async (url) => {
    calls.push(url);
    return { ok: true, text: async () => '<section>body</section>' };
  };
  // verified: version param appended, hash checked against manifest
  {
    let seenHash = null;
    const win = {
      __BUILD_VERSION__: 'v6-a-test',
      __verifyFragmentHash: async (html, expected) => {
        seenHash = expected; return true;
      },
      __getIssuesManifest: async () => ({
        issues: [{ date: '2026-12-06', sha256: 'abc123' }],
      }),
    };
    const { out, calls } = await run(win, okFetch);
    assert.equal(calls[0], 'data/issues/036.html?v=v6-a-test');
    assert.equal(seenHash, 'abc123');
    assert.equal(out.key, 'reading');
    assert.equal(out.docRoot.parsed, true);
  }
  // mismatch: rejected, never displayed
  {
    const win = {
      __BUILD_VERSION__: 'v6-a-test',
      __verifyFragmentHash: async () => false,
      __getIssuesManifest: async () => ({
        issues: [{ date: '2026-12-06', sha256: 'abc123' }],
      }),
    };
    const { out } = await run(win, okFetch);
    assert.equal(out, null);
  }
  // missing manifest record: rejected even though verifier exists
  {
    const win = {
      __BUILD_VERSION__: 'v6-a-test',
      __verifyFragmentHash: async () => true,
      __getIssuesManifest: async () => ({ issues: [] }),
    };
    const { out } = await run(win, okFetch);
    assert.equal(out, null);
  }
  // unverified (no SubtleCrypto): O146 strip via __makeFragment
  {
    let stripped = false;
    const win = {
      __BUILD_VERSION__: 'v6-a-test',
      __verifyFragmentHash: async () => 'unverified',
      __getIssuesManifest: async () => ({
        issues: [{ date: '2026-12-06', sha256: 'abc123' }],
      }),
      __makeFragment: (html, unverified) => {
        stripped = unverified === true;
        return { html, fragment: true };
      },
    };
    const { out } = await run(win, okFetch);
    assert.equal(stripped, true);
    assert.equal(out.docRoot.fragment, true);
  }
  // verifier gone (part-05 failed): local strip before parse
  {
    const win = { __BUILD_VERSION__: 'v6-a-test' };
    const calls = [];
    win.fetch = okFetch(calls);
    let strippedDoc = null;
    win.DOMParser = class {
      parseFromString(html) {
        const script = {
          removed: false,
          remove() { this.removed = true; },
          attributes: [],
        };
        const div = {
          attributes: [
            { name: 'onclick', value: 'evil()' },
            { name: 'href', value: 'javascript:evil()' },
            { name: 'class', value: 'keep' },
          ],
          removeAttribute(k) {
            this.attributes = this.attributes.filter((a) => a.name !== k);
          },
        };
        strippedDoc = { script, div };
        return {
          html,
          querySelectorAll(sel) {
            return sel === '*' ? [div] : [script];
          },
        };
      }
    };
    const fn = new Function('window', 'panelEl', 'findDetailNode', 'COLL',
      seg + '\nreturn getSectionNode;');
    const getSectionNode = fn(win, () => null,
      (docRoot, key) => ({ docRoot, key }),
      { files: { '2026-12-06': 'data/issues/036.html' } });
    const out = await getSectionNode('2026-12-06', 'reading');
    assert.equal(calls[0], 'data/issues/036.html?v=v6-a-test');
    assert.equal(strippedDoc.script.removed, true);
    assert.deepEqual(
      strippedDoc.div.attributes.map((a) => a.name), ['class']);
    assert.equal(out.key, 'reading');
  }
}

/* ---- O244/O245 + wiring: static pins ---- */
assert.match(part17, /data-year/, 'O244 year button key');
assert.match(part17, /data-week-idx/, 'O244 week button key');
assert.match(part17, /panel\.contains\(ae\)/, 'O244 in-panel focus capture');
assert.match(part17, /restore\.focus\(\)/, 'O244 focus restore');
assert.match(part17, /var insidePanel = panel\.contains\(document\.activeElement\)/,
  'O245 inside check');
assert.match(part17, /if \(insidePanel\) \{ triggerBtn\.focus\(\); \}/,
  'O245 conditional focus return');
assert.match(part17, /validateCollectionsDeep\(c\); \/\* R2-O243/,
  'O243 wired before DOM');
assert.match(part17, /__collState = 'failed';\s*setLoadErrorNotes\(\);/,
  'O243 monolith catch');
assert.match(part05, /window\.__verifyFragmentHash = verifyFragmentHash/,
  'O242 verifier exposed');
assert.match(part05, /window\.__makeFragment = makeFragment/,
  'O242 strip exposed');
assert.match(part05, /window\.__getIssuesManifest = getManifest/,
  'O242 manifest exposed');

console.log('test_collections_runtime: all assertions passed');
