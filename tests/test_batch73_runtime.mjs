// R2 batch 73 (O326-O329) runtime tests: entity decoding, id
// attribute extraction, balanced scan skipping comment/script/style.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const build = fs.readFileSync(new URL('../scripts/build.mjs', import.meta.url), 'utf8');
const gate = fs.readFileSync(new URL('../scripts/site_quality.py', import.meta.url), 'utf8');

function extract(name) {
  const m = build.match(new RegExp(`function ${name}[\\s\\S]*?\\n}`));
  assert.ok(m, `${name} present`);
  return m[0];
}
const preamble = build.slice(build.indexOf('const HTML_ENTITY_TABLE'),
  build.indexOf('function readUtf8'));
const api = eval(`(() => { ${preamble}
  ${extract('scanSections')}
  ${extract('pregenText')}
  ${extract('pregenBalancedInner')}
  ${extract('pregenSections')}
  return { HTML_ENTITY_TABLE, decodeHtmlEntities, stripHtmlToText,
    pregenText, extractIds, matchIdAttr, scanSections, pregenSections,
    pregenBalancedInner };
})()`);

test('O326 named + numeric entities decode, unknown stays literal', () => {
  assert.equal(api.decodeHtmlEntities(
    '&apos; &#65; &#x41; &#X42; &middot; &hellip; &mdash; &alpha;'),
    "' A A B · … — α");
  assert.equal(api.decodeHtmlEntities('&nosuchentity; &constructor;'),
    '&nosuchentity; &constructor;');
  assert.equal(api.decodeHtmlEntities('&#0; &#xD800; &#x110000;'),
    '� � �');
  assert.equal(api.decodeHtmlEntities('&#128; &#159;'), '€ Ÿ');
  assert.equal(api.stripHtmlToText('<p>a&nbsp;&hellip;b</p>'), 'a …b');
  assert.equal(api.pregenText('<p>a&nbsp;&hellip;b</p>'), 'a …b');
  // Gate mirror carries the identical named table (keys compared).
  const gateBlock = gate.slice(gate.indexOf('_X_ENTITY_TABLE = {'),
    gate.indexOf('\n}\n', gate.indexOf('_X_ENTITY_TABLE = {')));
  const gateKeys = [...gateBlock.matchAll(/'([A-Za-z]+)':/g)].map((m) => m[1]);
  assert.deepEqual(gateKeys.sort(), Object.keys(api.HTML_ENTITY_TABLE).sort());
  assert.ok(gate.includes("title = _x_entities(title)"));
});

test('O327 single pass: decoded & is not re-decoded', () => {
  assert.equal(api.decodeHtmlEntities('&amp;lt;'), '&lt;');
  assert.equal(api.decodeHtmlEntities('&amp;amp;'), '&amp;');
  assert.equal(api.decodeHtmlEntities('&amp;#65;'), '&#65;');
  assert.equal(api.stripHtmlToText('<p>&amp;lt;</p>'), '&lt;');
});

test('O328 id extraction ignores data-id/xml:id, accepts single quotes', () => {
  const html = '<div data-id="example" id="real"></div>'
    + "<span id='single'></span><p xml:id=\"ns\"></p>"
    + '<b id = "spaced"></b><i data-id="real"></i>';
  assert.deepEqual(api.extractIds(html),
    { ids: ['real', 'single', 'spaced'], duplicates: [] });
  // True duplicates still caught, across quote styles.
  assert.deepEqual(api.extractIds('<a id="x"></a><b id=\'x\'></b>').duplicates,
    ['x']);
  assert.equal(api.matchIdAttr('<section data-id="no" id=\'yes\'>'), 'yes');
  const secs = api.scanSections(
    "<section data-id='no' id='s-one'>body</section>");
  assert.equal(secs.sections[0].id, 's-one');
  const pre = api.pregenSections(
    '<section class="blk" data-id="no" id=\'s-two\'>body</section>');
  assert.equal(pre[0].id, 's-two');
  // No stale bare \bid= extraction remains in builder or gate.
  assert.ok(!build.includes('\\bid="'));
  assert.ok(!gate.includes('\\bid="'));
  assert.ok(build.includes('ID_ATTR_RE_SOURCE'));
  assert.ok(gate.includes('_ID_ATTR_RE'));
});

test('O329 balanced scan skips comment/script/style pseudo tags', () => {
  const bal = (inner, tag = 'div') =>
    api.pregenBalancedInner(`<${tag}>${inner}</${tag}>tail`, tag.length + 2, tag);
  assert.equal(bal('a<!-- </div> -->b'), 'a<!-- </div> -->b');
  assert.equal(bal('a<!-- <div> -->b'), 'a<!-- <div> -->b');
  assert.equal(bal('a<script>var s = "</div>";</script>b'),
    'a<script>var s = "</div>";</script>b');
  assert.equal(bal('a<style>.x{content:"</div>"}</style>b'),
    'a<style>.x{content:"</div>"}</style>b');
  assert.equal(bal('a<div>inner</div>b'), 'a<div>inner</div>b');
  assert.equal(api.pregenBalancedInner('<div>a', 5, 'div'), null);
  assert.ok(gate.includes('R2-O329 mirror'));
});
