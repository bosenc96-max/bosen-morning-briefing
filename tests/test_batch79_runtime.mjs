// Batch 79 runtime pins: O351 historical-tool declaration,
// O352 URL-parsed site ownership, O353 scope-limited §7 claim,
// O354 current id contract in verify-parity.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const parity = fs.readFileSync(path.join(ROOT, 'scripts/verify-parity.mjs'), 'utf8');
const quality = fs.readFileSync(path.join(ROOT, 'scripts/site_quality.py'), 'utf8');

function extractFunction(name, nextMarker) {
  const start = parity.indexOf(`function ${name}(`);
  const end = parity.indexOf(nextMarker, start);
  assert.ok(start !== -1 && end > start, name);
  return parity.slice(start, end);
}

test('O351 verify-parity declares itself historical, not a gate', () => {
  assert.ok(parity.includes('历史只读工具（R2-O351）'));
  assert.ok(parity.includes('绝不能用作日常发刊门禁'));
  assert.ok(parity.includes('python3 scripts/site_quality.py --strict'));
  assert.ok(parity.includes('历史只读比对（V5 拆分等价性），不是日常发刊门禁'));
  assert.ok(parity.includes('sitemap 6 条契约必然不同于 V5 基线'));
});

test('O352 site ownership is parsed, never prefix-matched', () => {
  assert.ok(!parity.includes('u.startsWith(SITE_ORIGIN)'));
  const src = extractFunction('isOwnSiteUrl', '\nfunction fail(');
  const isOwnSiteUrl = new Function(
    'SITE_ORIGIN', 'SITE_BASE_PATH',
    `${src}; return isOwnSiteUrl;`)(
    'https://bosenc96-max.github.io', '/bosen-morning-briefing/');
  assert.equal(isOwnSiteUrl(
    'https://bosenc96-max.github.io/bosen-morning-briefing/'), true);
  assert.equal(isOwnSiteUrl(
    '//bosenc96-max.github.io/bosen-morning-briefing/app.js'), true);
  // Prefix spoofs that the old startsWith check let through.
  assert.equal(isOwnSiteUrl(
    'https://bosenc96-max.github.io.evil.com/x.js'), false);
  assert.equal(isOwnSiteUrl(
    'https://bosenc96-max.github.io@evil.com/x.js'), false);
  assert.equal(isOwnSiteUrl(
    'https://bosenc96-max.github.io/other-project/x.js'), false);
  assert.equal(isOwnSiteUrl(
    'http://bosenc96-max.github.io/bosen-morning-briefing/'), false);
});

test('O353 section 7 claim is scope-limited, gate scans inline', () => {
  assert.ok(parity.includes('零外部 CDN 检查通过（范围：index.html'));
  assert.ok(parity.includes('独立页与 404 由正式门禁覆盖'));
  assert.ok(!parity.includes('零外部 CDN 硬约束检查通过（0 违规）'));
  assert.ok(quality.includes('def _inline_script_external_refs(html):'));
  assert.ok(quality.includes("stats['inline_script_external_refs']"));
});

test('O354 getIds follows the current id contract', () => {
  const src = extractFunction('getIds', '\nfunction extractAllLinks(');
  const getIds = new Function(`${src}; return getIds;`)();
  const html = '<div data-id="example" id="real"></div>'
    + "<span id='single'></span><p xml:id=\"ns\"></p>"
    + '<!-- <i id="comment"></i> -->'
    + '<script>var s = \'<b id="script"></b>\';</script>'
    + '<style>.x{content:"<b id=\\"style\\">"}</style>'
    + '<em id="real"></em>';
  // data-id/xml:id rejected, single quotes kept, comment/script/
  // style strings ignored, duplicates preserved for the check.
  assert.deepEqual(getIds(html), ['real', 'single', 'real']);
});
