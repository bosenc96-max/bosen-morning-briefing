#!/usr/bin/env node
/**
 * scripts/build.mjs — FIXED (2026-12-03, lemon)
 * 修复小森 v1 的 D3/D6/D7/D8/D9/D10/D11/D13/D14：
 *   D3: 行数按 wc -l 口径（见 countLines）。
 *   D6: 期数按 extract-manifest 记录的基线文件顺序组装，禁止 reverse()；
 *       基线实际顺序为 11-21→12-02 升序、view-latest、11-20→11-01 降序。
 *   D7: feed 标题不再取每期首个 h2（会取到“五城天气”之类栏目标题），
 *       改用 data/rss-meta.json 的原 feed 标题；新期用固定格式
 *       “雨梦 · 朝间读物 · YYYY年MM月DD日”。
 *   D8: feed 与原 feed-033.xml 逐字段一致：链接/guid 为 #YYYY-MM-DD
 *       （无 view- 前缀）；新期 pubDate 取当期 cutoffLabel 数据截止口径
 *       +0800（R2-O313，不再写死 11:00）、不是实际发布时间（实际为审校
 *       后午后），频道 description 明文标注此口径，pending.pubDate 填
 *       真实上线时刻时以其为准；历史补录/事后整理无当日截稿时刻，
 *       必须填 pending.pubDate，缺失硬失败；
 *       用原文长描述；保留 <lastBuildDate>（更新为构建时刻）；无 atom
 *       命名空间与自链；description 用人工摘要（旧 feed 原文复用），
 *       新期摘要必须由 data/rss-meta.json 的 pending 提供，缺失即报错。
 *   D9: 三 feed 分工（2026-12-22）：主 feed.xml 只收日报，号外走
 *       extra-feed.xml、特刊/教程走 specials-feed.xml，后两者的条目与
 *       发布时间取 updatesItems 派生（breaking.html / specials.html
 *       卡片），data/rss-extras-meta.json 仅作存量号外人工摘要的
 *       优先来源并与派生条目逐字段核对，不再并入主 feed。
 *   D10: 生成 sitemap.xml（首页 lastmod=max(最新期日期, 全部 contentModifiedAt)，
 *       另含 specials/buffett/nvidia/tutorial/anime-archive 五个独立页）。
 *   D11: 6 处模板占位符强校验——缺失/重复即报错；替换后残留 {{...}} 即报错；
 *       替换一律用函数式 replacer，避免内容中的 $& 等被误解释。
 *   D13: 搜索索引的 section 切分改用深度感知扫描（跳过注释/script/style，
 *       游离 </section> 只记警告不截断条目）；结果与旧正则在基线上逐项比对。
 *   D14: 完整性清单进入提交流程——全部产物先写临时目录、校验前不直写，
 *       提交失败回滚（R2-O304：逐文件 rename 非整批原子，不再称原子）。
 * 脚本处理（包六终版拆分方案，2026-12-03）：extract 已切 22 块内联脚本为
 *   assets/js/parts/part-NN.js；本脚本在构建时将其组装为双文件——
 *   命中 site-search-input/site-search-panel 的 part（09/11/13/20）进
 *   assets/js/search.js（原 DOM 扫描逻辑不动，末尾加 A-04 版本校验钩子），
 *   其余 18 个 part 按序进 assets/js/app.js（末尾加 A-01 frozen YumengApp）。
 *   split 模式外链 app.js + search.js（app 在前，均 defer）；
 *   monolith 模式仍按 manifest 原样拼回 22 块（与 v1 一致，diff 仅 6 行内联数据）。
 * T-04（2026-12-04，补充包）：app.js 末尾改用小森版本校验守护片段（含 4 getter
 *   YumengApp：新增 getAppJsVersion；另校验 data/issues-manifest.json 版本），
 *   search.js 末尾改用版本校验与 DOM 降级守护片段（__SEARCH_INDEX_STATUS__，
 *   校验 data/search-index.json 版本）；app 守护版本不一致只刷新一次、仍不
 *   一致静默降级，search 守护横幅走独立 #search-banner（R2-O016，不与
 *   part-16 每分钟更新的 #stale-banner 争用），file:// 不发请求（search.js）。
 *   版本号以字面量写入
 *   两文件头（window.__APP_JS_VERSION__ / __SEARCH_JS_VERSION__），哈希覆盖
 *   “核”（不含版本戳本身）。本文件即原 build-appjs.mjs（7ae226f5）+ T-04。
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const ROOT = process.cwd();
const IS_MONOLITH = process.argv.includes('--monolith');
const SITE_BASE_URL = 'https://bosenc96-max.github.io/bosen-morning-briefing/';

function sha256(bufOrStr) {
  return crypto.createHash('sha256').update(bufOrStr).digest('hex');
}

function md5(bufOrStr) {
  return crypto.createHash('md5').update(bufOrStr).digest('hex');
}

// R2-O306: standalone pages carry a build-stamped
// update-notice.js?v=<hash> that this build itself re-stamps
// (see the pendingWrites section below). Hashing the raw page
// made buildVersion change once more on the next build with no
// input change. Normalize the stamp before hashing so repeated
// builds are deterministic; update-notice.js content itself
// stays in the hash inputs, so real changes still move it.
function normalizeStandaloneForHash(text) {
  return text.replace(/update-notice\.js\?v=[a-f0-9]+/g,
      'update-notice.js?v=STAMP')
    .replace(/standalone-edition\.(js|css)\?v=[a-f0-9]+/g,
      'standalone-edition.$1?v=STAMP');
}

// D3：wc -l 口径。
function countLines(text) {
  if (text === '') return 0;
  const nl = (text.match(/\n/g) || []).length;
  return text.endsWith('\n') ? nl : nl + 1;
}

function fail(msg) {
  console.error(`[BUILD ERROR] ${msg}`);
  process.exit(1);
}

// R2-O305: build mutex. Concurrent builds in one tree shared the
// fixed .build-tmp and could clear/overwrite each other's outputs
// (reproduced: 1 of 3 dual-build rounds exited 1). Take an
// exclusive .build.lock (wx create, {pid, startedAt}). R2-O305-R1
// (batch 77, scheme reversal): automatic stale-lock reclamation is
// cancelled -- atomic rename + after-the-fact identity check still
// left a three-process window where two builds could both believe
// they held the lock. Any existing lock (live, dead, or unparseable)
// now hard-fails with holder pid/startedAt; a human confirms no
// build is running and deletes .build.lock manually. Released on
// exit after verifying ownership.
const BUILD_LOCK_PATH = path.join(ROOT, '.build.lock');
let buildLockHeld = false;
function releaseBuildLock() {
  if (!buildLockHeld) return;
  buildLockHeld = false;
  try {
    const cur = JSON.parse(fs.readFileSync(BUILD_LOCK_PATH, 'utf8'));
    if (cur && cur.pid === process.pid) {
      fs.rmSync(BUILD_LOCK_PATH, { force: true });
    }
  } catch { /* already gone or replaced: nothing to release */ }
}
function acquireBuildLock() {
  try {
    const fd = fs.openSync(BUILD_LOCK_PATH, 'wx');
    fs.writeFileSync(fd, JSON.stringify(
      { pid: process.pid, startedAt: new Date().toISOString() }) + '\n');
    fs.closeSync(fd);
    buildLockHeld = true;
    process.on('exit', releaseBuildLock);
  } catch (e) {
    if (e.code !== 'EEXIST') throw e;
    let holder = null;
    try {
      holder = JSON.parse(fs.readFileSync(BUILD_LOCK_PATH, 'utf8'));
    } catch { /* unparseable lock: still refuse, never steal */ }
    const pid = holder && Number.isInteger(holder.pid) ? holder.pid : null;
    fail(`.build.lock 已存在（持锁 pid=${pid ?? '未知'}`
      + ` startedAt=${(holder && holder.startedAt) || '未知'}），`
      + '拒绝并发构建；确认无构建在跑后请手动删除 .build.lock 再重试'
      + '（R2-O305-R1：已取消失效锁自动回收）');
  }
}

// R2-O326/O327: single-pass entity decoding (option a, common named
// table + decimal/hex numeric references; unknown named entities stay
// literal, as in a browser). One regex scan with a lookup callback,
// so a decoded '&' is never re-decoded in the same pass ('&amp;lt;'
// stays the literal text '&lt;'). nbsp maps to a plain space, keeping
// the historical whitespace-folding contract. The Python gate mirror
// (_x_entities in scripts/site_quality.py) carries the identical
// table; tests/test_batch73_runtime.mjs pins both sides.
const HTML_ENTITY_TABLE = Object.freeze(Object.assign(Object.create(null), {
  nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: '\'',
  middot: '·', bull: '•', hellip: '…', mdash: '—', ndash: '–', lsquo: '‘',
  rsquo: '’', sbquo: '‚', ldquo: '“', rdquo: '”', bdquo: '„', laquo: '«',
  raquo: '»', larr: '←', uarr: '↑', rarr: '→', darr: '↓', harr: '↔',
  crarr: '↵', copy: '©', reg: '®', trade: '™', deg: '°', plusmn: '±',
  times: '×', divide: '÷', minus: '−', infin: '∞', approx: '≈', ne: '≠',
  le: '≤', ge: '≥', equiv: '≡', prop: '∝', part: '∂', int: '∫',
  sum: '∑', prod: '∏', radic: '√', alpha: 'α', beta: 'β', gamma: 'γ',
  delta: 'δ', epsilon: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ', iota: 'ι',
  kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π',
  rho: 'ρ', sigma: 'σ', tau: 'τ', upsilon: 'υ', phi: 'φ', chi: 'χ',
  psi: 'ψ', omega: 'ω', Alpha: 'Α', Beta: 'Β', Gamma: 'Γ', Delta: 'Δ',
  Theta: 'Θ', Lambda: 'Λ', Pi: 'Π', Sigma: 'Σ', Phi: 'Φ', Omega: 'Ω',
  sect: '§', para: '¶', permil: '‰', prime: '′', Prime: '″', oline: '‾',
  frasl: '⁄', euro: '€', pound: '£', yen: '¥', cent: '¢', curren: '¤',
  iexcl: '¡', iquest: '¿', szlig: 'ß', agrave: 'à', aacute: 'á', acirc: 'â',
  atilde: 'ã', auml: 'ä', aring: 'å', aelig: 'æ', ccedil: 'ç', egrave: 'è',
  eacute: 'é', ecirc: 'ê', euml: 'ë', igrave: 'ì', iacute: 'í', icirc: 'î',
  iuml: 'ï', ntilde: 'ñ', ograve: 'ò', oacute: 'ó', ocirc: 'ô', otilde: 'õ',
  ouml: 'ö', oslash: 'ø', ugrave: 'ù', uacute: 'ú', ucirc: 'û', uuml: 'ü',
  yacute: 'ý', yuml: 'ÿ', Agrave: 'À', Aacute: 'Á', Acirc: 'Â', Atilde: 'Ã',
  Auml: 'Ä', Aring: 'Å', AElig: 'Æ', Ccedil: 'Ç', Egrave: 'È', Eacute: 'É',
  Ecirc: 'Ê', Euml: 'Ë', Igrave: 'Ì', Iacute: 'Í', Icirc: 'Î', Iuml: 'Ï',
  Ntilde: 'Ñ', Ograve: 'Ò', Oacute: 'Ó', Ocirc: 'Ô', Otilde: 'Õ', Ouml: 'Ö',
  Oslash: 'Ø', Ugrave: 'Ù', Uacute: 'Ú', Ucirc: 'Û', Uuml: 'Ü', Yacute: 'Ý',
  check: '✓', cross: '✗', starf: '★', hearts: '♥', spades: '♠', clubs: '♣',
  diams: '♦',
}));
// HTML spec numeric-reference remap for C1 controls 0x80-0x9F.
const HTML_C1_REMAP = Object.freeze([
  '€', '', '‚', 'ƒ', '„', '…', '†', '‡', 'ˆ', '‰', 'Š', '‹', 'Œ', '', 'Ž', '', '', '‘', '’', '“', '”', '•', '–', '—', '˜', '™', 'š', '›', 'œ', '', 'ž', 'Ÿ'
]);
function htmlCodePoint(cp) {
  if (!cp || cp > 0x10FFFF || (cp >= 0xD800 && cp <= 0xDFFF)) return '\uFFFD';
  if (cp >= 0x80 && cp <= 0x9F) return HTML_C1_REMAP[cp - 0x80];
  return String.fromCodePoint(cp);
}
function decodeHtmlEntities(s) {
  return s.replace(/&(#(?:x|X)[0-9a-fA-F]+|#\d+|[a-zA-Z][a-zA-Z0-9]*);/g,
    (whole, body) => {
      if (body[0] === '#') {
        const hex = body[1] === 'x' || body[1] === 'X';
        return htmlCodePoint(parseInt(body.slice(hex ? 2 : 1), hex ? 16 : 10));
      }
      return Object.prototype.hasOwnProperty.call(HTML_ENTITY_TABLE, body)
        ? HTML_ENTITY_TABLE[body] : whole;
    });
}
// R2-O328: an id attribute is the bare name 'id', never the tail of
// data-id / xml:id; both quote styles count. Groups: 1=double, 2=single.
const ID_ATTR_RE_SOURCE = String.raw`(?<![-\w:])id\s*=\s*(?:"([^"]+)"|'([^']+)')`;
function matchIdAttr(tok) {
  const m = tok.match(new RegExp(ID_ATTR_RE_SOURCE));
  return m ? (m[1] !== undefined ? m[1] : m[2]) : null;
}
function stripHtmlToText(html) {
  return decodeHtmlEntities(html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function extractIds(html) {
  const ids = [];
  const seen = new Set();
  const duplicates = [];
  // R2-O347 adjunct: id-shaped strings inside comments/script/style
  // are not anchors. Monolith inlines the JS parts, whose innerHTML
  // templates legitimately contain id="footer-cutoff" etc.; scanning
  // raw text misjudged them as duplicate anchors and broke the
  // monolith build. Strip those regions first (same token rule as
  // scanSections / pregenBalancedInner, R2-O329).
  const stripped = html.replace(
    /<!--[\s\S]*?-->|<script\b[^>]*>[\s\S]*?<\/script>|<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ');
  const regex = new RegExp(ID_ATTR_RE_SOURCE, 'g');
  let m;
  while ((m = regex.exec(stripped)) !== null) {
    const id = m[1] !== undefined ? m[1] : m[2];
    if (seen.has(id)) duplicates.push(id);
    else { seen.add(id); ids.push(id); }
  }
  return { ids, duplicates };
}

function readUtf8(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function readJson(relPath) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, relPath), 'utf8'));
}

// D13：深度感知 section 扫描——跳过注释与 script/style 内容；
// 游离 </section>（基线有 5 处，均为某栏末尾重复闭标签）只记警告，不截断条目。
function scanSections(html) {
  const sections = [];
  const strays = [];
  const stack = [];
  const tokenRe = /<!--[\s\S]*?-->|<script\b[^>]*>[\s\S]*?<\/script>|<style\b[^>]*>[\s\S]*?<\/style>|<section\b[^>]*>|<\/section>/g;
  let m;
  while ((m = tokenRe.exec(html)) !== null) {
    const tok = m[0];
    if (tok.startsWith('<!--') || tok.startsWith('<script') || tok.startsWith('<style')) continue;
    if (tok === '</section>') {
      if (stack.length > 0) {
        const open = stack.pop();
        sections.push({ id: open.id, depth: open.depth, html: html.slice(open.contentStart, m.index) });
      } else {
        strays.push(m.index);
      }
      continue;
    }
    // <section ...>
    stack.push({ id: matchIdAttr(tok), depth: stack.length, contentStart: m.index + tok.length });
  }
  const unclosed = stack.map((s) => s.id);
  return { sections, strays, unclosed };
}

// =====================================================================
// [95+ L3] 合集 / 每周回顾 / 每日一漫 / Agent 合集：构建时预生成
// （2026-12-04，预研报告 §3.2 的接口：data/collections.json，标题元数据 only）
// 目的：part-17.js 运行时不再全局扫描 34 期 DOM，改为读本文件。
// 忠实口径：本段逐字复现 part-17.js :56-265 的采集逻辑（parseTtl /
// stripOuterParens / ttlOf / ttlTextOf / subBlk / quickread / headlines /
// flashnews / anime syn / agent tool），只是把 DOM 查询换成等价的
// 正则 / 平衡标签扫描。日期表与农历与运行时一致，取自归档条目
// （.arch-item[data-open-date]），不取期数清单——实测基线：归档
// 34 条（2026-11-01–12-04，含 034 期；034 归档行由 035 修复补进），
// 故合集各组实测 34 条、一漫 34 条、Agent 16 条。
// 全文展开仍走运行时克隆（见 part-17.js 的 getSectionNode）：本 JSON
// 只含标题元数据，绝不塞整栏 HTML。english / ai 两字段运行时没有任何
// 视图渲染，故不进 JSON（将来有视图要用时再加）。
// 文本口径：浏览器 textContent 在标签边界不插空格（如“原文（需翻墙）”），
// 而本文件既有的 stripHtmlToText 会把每个标签换成一个空格（搜索索引用，
// 不动它）；预生成必须用下述 pregenText 才能与运行时逐字一致。
function pregenText(html) {
  return decodeHtmlEntities(html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, ''))
    .replace(/\s+/g, ' ')
    .trim();
}
// =====================================================================
// 平衡标签扫描：从 start（开标签之后）起数同名标签嵌套深度，返回 inner HTML；未闭合返回 null。
function pregenBalancedInner(html, start, tag) {
  // R2-O329: skip comment / script / style tokens whole (same token
  // rule as scanSections) so a pseudo close/open tag inside them
  // cannot truncate or inflate the depth count. When the target tag
  // itself is script/style, its own tokens must still be counted.
  const lower = tag.toLowerCase();
  const skip = ['<!--[\\s\\S]*?-->']
    .concat(lower === 'script' ? [] : ['<script\\b[^>]*>[\\s\\S]*?</script\\s*>'])
    .concat(lower === 'style' ? [] : ['<style\\b[^>]*>[\\s\\S]*?</style\\s*>'])
    .join('|');
  const re = new RegExp(skip + '|<' + tag + '\\b[^>]*>|</' + tag + '\\s*>', 'gi');
  re.lastIndex = start;
  let depth = 1;
  let m;
  while ((m = re.exec(html)) !== null) {
    const tok = m[0].toLowerCase();
    if (tok.startsWith('<!--') || tok.startsWith('<script')
        || (tok.startsWith('<style') && lower !== 'style')) {
      if (lower === 'script' && tok.startsWith('<script')) depth++;
      continue;
    }
    if (m[0].startsWith('</')) {
      depth--;
      if (depth === 0) return html.slice(start, m.index);
    } else if (!/\/>$/.test(m[0])) {
      depth++;
    }
  }
  return null;
}
// 找第一个 <tag ... class="... cls ...">...</tag>，返回 inner HTML（平衡匹配）；找不到返回 null。
function pregenElByClass(html, tag, cls) {
  if (!html) return null;
  const re = new RegExp('<' + tag + '\\b[^>]*>', 'gi');
  let m;
  while ((m = re.exec(html)) !== null) {
    const cm = m[0].match(/\bclass="([^"]*)"/);
    if (!cm || !cm[1].split(/\s+/).includes(cls)) continue;
    return pregenBalancedInner(html, m.index + m[0].length, tag);
  }
  return null;
}
// 全部 <tag ... class="... cls ...">...</tag> 的 inner HTML 数组（平衡匹配）。
function pregenAllByClass(html, tag, cls) {
  const out = [];
  if (!html) return out;
  const re = new RegExp('<' + tag + '\\b[^>]*>', 'gi');
  let m;
  while ((m = re.exec(html)) !== null) {
    const cm = m[0].match(/\bclass="([^"]*)"/);
    if (!cm || !cm[1].split(/\s+/).includes(cls)) continue;
    const inner = pregenBalancedInner(html, m.index + m[0].length, tag);
    if (inner !== null) out.push(inner);
    re.lastIndex = m.index + m[0].length + (inner === null ? 0 : inner.length);
  }
  return out;
}
// 找第一个带 attr="value" 的元素，返回 { tag, inner }；找不到返回 null。
function pregenElByAttr(html, attr, value) {
  if (!html) return null;
  const esc = value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp('<([a-zA-Z][a-zA-Z0-9]*)\\b[^>]*\\b' + attr + '="' + esc + '"[^>]*>', 'gi');
  let m;
  while ((m = re.exec(html)) !== null) {
    return { tag: m[1], inner: pregenBalancedInner(html, m.index + m[0].length, m[1]) };
  }
  return null;
}
// 全部 <p ...>...</p>：返回 [{ cls（class 属性原文或 ''）, inner }]（p 不可嵌套，非贪婪匹配即可）。
function pregenAllP(html) {
  const out = [];
  if (!html) return out;
  const re = /<p\b([^>]*)>([\s\S]*?)<\/p>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    const cm = m[1].match(/\bclass="([^"]*)"/);
    out.push({ cls: cm ? cm[1] : '', inner: m[2] });
  }
  return out;
}
// 全部 <li ...>...</li> 的 inner HTML（li 不可嵌套）。
function pregenAllLi(html) {
  const out = [];
  if (!html) return out;
  const re = /<li\b[^>]*>([\s\S]*?)<\/li>/gi;
  let m;
  while ((m = re.exec(html)) !== null) out.push(m[1]);
  return out;
}
// 深度感知 section 扫描（与 scanSections 同一套 token 规则），另记 class，
// 只保留 class 含 blk 且有 id 的 section（与 part-17 的 section.blk[id] 同口径）。
function pregenSections(html) {
  const sections = [];
  const stack = [];
  const tokenRe = /<!--[\s\S]*?-->|<script\b[^>]*>[\s\S]*?<\/script>|<style\b[^>]*>[\s\S]*?<\/style>|<section\b[^>]*>|<\/section>/g;
  let m;
  while ((m = tokenRe.exec(html)) !== null) {
    const tok = m[0];
    if (tok.startsWith('<!--') || tok.startsWith('<script') || tok.startsWith('<style')) continue;
    if (tok === '</section>') {
      if (stack.length > 0) {
        const open = stack.pop();
        if (open.id && open.cls.split(/\s+/).includes('blk')) {
          sections.push({ id: open.id, html: html.slice(open.contentStart, m.index) });
        }
      }
      continue;
    }
    const clsM = tok.match(/\bclass="([^"]*)"/);
    stack.push({ id: matchIdAttr(tok), cls: clsM ? clsM[1] : '', contentStart: m.index + tok.length });
  }
  return sections;
}
// 以下两函数逐字移植自 part-17.js（parseTtl / stripOuterParens）。
function pregenStripOuterParens(s) {
  if (!s) { return s; }
  const open = s.charAt(0);
  const close = open === '（' ? '）' : (open === '(' ? ')' : '');
  if (!close || s.charAt(s.length - 1) !== close) { return s; }
  let depth = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s.charAt(i);
    if (ch === '（' || ch === '(') { depth++; }
    else if (ch === '）' || ch === ')') {
      depth--;
      if (depth === 0 && i < s.length - 1) { return s; }
    }
  }
  return depth === 0 ? s.slice(1, -1).trim() : s;
}
function pregenParseTtl(raw) {
  const t = raw.replace(/^今日推荐：/, '').replace(/^今日书目：/, '').trim();
  const m = t.match(/《([^》]+)》([\s\S]*)$/);
  if (!m) { return { title: t, sub: '' }; }
  const rest = m[2].trim();
  // R2-O321: a second 《...》 in the rest means a joint
  // recommendation; keep the full title instead of demoting the
  // second work into the subtitle.
  if (/《[^》]+》/.test(rest)) { return { title: t, sub: '' }; }
  let sub = '';
  if (rest.indexOf('——') === 0) { sub = rest.slice(2).trim(); }
  else if (rest) {
    sub = rest.replace(/^[·・]\s*/, '');
    sub = pregenStripOuterParens(sub);
  }
  return { title: '《' + m[1] + '》', sub };
}
// 单期采集：逐字复现 part-17.js :56-265 对一期的抓取（DOM 查询换成上列扫描函数）。
function pregenExtractIssue(html) {
  const secs = pregenSections(html);
  const sectionFor = (key) => {
    for (const s of secs) {
      if (s.id === 's-' + key || s.id.slice(s.id.length - key.length - 1) === '-' + key) return s.html;
    }
    return null;
  };
  const subBlk = (key, cls) => {
    const sec = sectionFor(key);
    return sec ? pregenElByClass(sec, 'div', cls) : null;
  };
  const ttlOf = (secHtml) => {
    if (!secHtml) return null;
    const p = pregenElByClass(secHtml, 'p', 'ttl');
    return p ? pregenParseTtl(pregenText(p)) : null;
  };
  const ttlTextOf = (secHtml, lead) => {
    if (!secHtml) return null;
    const p = pregenElByClass(secHtml, 'p', 'ttl');
    if (!p) return null;
    let t = pregenText(p);
    if (lead && t.indexOf(lead) === 0) t = t.slice(lead.length);
    return t ? { title: t, sub: '' } : null;
  };
  const entry = {};
  entry.reading = ttlOf(sectionFor('reading'));
  entry.song = ttlOf(sectionFor('song'));
  entry.anime = ttlOf(sectionFor('anime'));
  if (entry.anime) {
    const aText = pregenText(sectionFor('anime'));
    const um = aText.match(/出品 · ([^｜，。；]+) ｜ 原作 · ([^，。；]+)/);
    const uo = aText.match(/出品 · ([^｜，。；]+) ｜ 原创/);
    if (um) { entry.anime.sub = '出品 · ' + um[1].replace(/\s+/g, ' ').trim() + ' ｜ 原作 · ' + um[2].replace(/\s+/g, ''); }
    else if (uo) { entry.anime.sub = '出品 · ' + uo[1].replace(/\s+/g, ' ').trim() + ' ｜ 原创'; }
    else { entry.anime.sub = ''; }
    const aps = pregenAllP(sectionFor('anime')).filter((p) => {
      const toks = p.cls.split(/\s+/);
      return !toks.includes('ttl') && !toks.includes('ttl-link');
    });
    let syn = '';
    for (const p of aps) {
      const pt = pregenText(p.inner);
      if (!pt) { continue; }
      if (pt.indexOf('推荐理由') === 0) { syn = pt.replace(/^推荐理由[：:]\s*/, ''); break; }
    }
    if (!syn) {
      for (const p of aps) {
        const pt2 = pregenText(p.inner);
        if (!pt2) { continue; }
        if (pt2.indexOf('本周主题') === 0 || pt2.indexOf('圣地巡礼') === 0 || pt2.indexOf('出品 ·') !== -1) { continue; }
        syn = pt2;
        break;
      }
    }
    if (syn) { entry.anime.syn = syn.replace(/^(推荐理由|理由)[：:]\s*/, ''); }
  }
  entry.poem = ttlOf(sectionFor('poem')) || ttlOf(subBlk('quote', 'sub-poem'));
  entry.ai = ttlTextOf(sectionFor('ai'), '今日一招：');
  const agentEl = sectionFor('agent') || subBlk('ai', 'sub-agent');
  entry.agent = ttlTextOf(agentEl, '今日一课：');
  if (entry.agent) {
    const agentTxt = agentEl ? pregenText(agentEl) : '';
    const agentTools = ['Muse Code', 'Claude Code', 'Codex', 'Antigravity', 'Gemini CLI', 'DeepSeek Harness'];
    const agentLeadAliases = { Claude: 'Claude Code', Muse: 'Muse Code' };
    const agentPs = agentEl ? pregenAllP(agentEl).filter((p) => !p.cls.split(/\s+/).includes('ttl')) : [];
    const agentLead = agentPs.length ? pregenText(agentPs[0].inner) : '';
    // Lead-line series tag ("Antigravity 周第 5 课…" / "Claude 第 1 课…") wins
    // over title/body so contrast or migration titles (e.g. 2026-12-08
    // "一键搬家：从 Claude Code / Codex 导入配置") stay in their real batch.
    const pickLeadTool = (lead) => {
      if (!lead) return '';
      const m = lead.match(/^(.+?)\s*(?:周\s*·?\s*)?第\s*\d+\s*课/);
      if (!m) return '';
      const raw = m[1].trim();
      const tool = agentLeadAliases[raw] || raw;
      return agentTools.includes(tool) ? tool : '';
    };
    const pickTool = (hay) => {
      let best = -1, bestTool = '';
      for (const tool of agentTools) {
        const atp = hay.indexOf(tool);
        if (atp !== -1 && (best === -1 || atp < best)) { best = atp; bestTool = tool; }
      }
      return bestTool;
    };
    const agentTool = pickLeadTool(agentLead) || pickTool(entry.agent.title || '') || pickTool(agentTxt);
    if (agentTool) { entry.agent.tool = agentTool; }
  }
  entry.astronomy = ttlTextOf(sectionFor('astronomy'), '今日主题：');
  const qsec = sectionFor('quote');
  if (qsec) {
    const card = pregenElByClass(qsec, 'div', 'quote-card');
    if (card) {
      const q = pregenElByClass(card, 'p', 'q');
      const f = pregenElByClass(card, 'p', 'from');
      if (q) { entry.quote = { q: pregenText(q), from: pregenText(f || '').replace(/^——\s*/, '') }; }
    }
  }
  if (entry.quote) { entry.quoteColl = { title: entry.quote.q, sub: entry.quote.from }; }
  const nsec = sectionFor('headlines');
  const hmod = nsec ? pregenElByAttr(nsec, 'data-mod', 'headlines') : null;
  if (hmod) {
    entry.headlines = [];
    const arts = pregenAllByClass(hmod.inner, 'article', 'hl');
    for (const art of arts) {
      const h3 = art.match(/<h3\b[^>]*>([\s\S]*?)<\/h3>/i);
      const titles = [];
      for (const li of pregenAllLi(art)) {
        for (const b of li.matchAll(/<b\b[^>]*>([\s\S]*?)<\/b>/gi)) titles.push(pregenText(b[1]));
      }
      if (titles.length) { entry.headlines.push({ cat: pregenText(h3 ? h3[1] : ''), titles }); }
    }
  }
  const fsecObj = secs.find((s) => s.id === 's-flashnews' || s.id.endsWith('-flashnews')) || null;
  const fsec = (fsecObj ? fsecObj.html : null) || subBlk('song', 'sub-flashnews');
  if (fsec) {
    const ul = pregenElByClass(fsec, 'ul', 'flash');
    const ftitles = [];
    if (ul) {
      for (const li of pregenAllLi(ul)) {
        const fb = li.match(/<b\b[^>]*>([\s\S]*?)<\/b>/i);
        let ft = fb ? pregenText(fb[1]) : pregenText(li);
        if (!fb) { const cut = ft.indexOf('——'); if (cut >= 0) { ft = ft.slice(0, cut); } }
        ft = ft.replace(/\s+/g, ' ').trim();
        if (ft) { ftitles.push(ft); }
      }
    }
    if (ftitles.length) { entry.flashnews = ftitles; }

    // 业界纪事卡片提取（040+ 双子块，按需出现；自动汇入番影留帧长期归档区）
    const indCards = [];
    const cardRe = /<article\b([^>]*\bclass="[^"]*\bindustry-card\b[^"]*"[^>]*)>([\s\S]*?)<\/article>/gi;
    const KIND_LABELS = { obituary: '讣告', company: '公司', policy: '政策', ending: '完结' };
    let cm;
    let cidx = 0;
    while ((cm = cardRe.exec(fsec)) !== null) {
      const attrs = cm[1];
      const inner = cm[2];
      const attrOf = (name) => {
        const am = attrs.match(new RegExp('\\b' + name + '="([^"]*)"', 'i'));
        return am ? decodeHtmlEntities(am[1]).trim() : '';
      };
      const kindRaw = attrOf('data-kind') || 'obituary';
      const kind = KIND_LABELS[kindRaw] ? kindRaw : 'obituary';
      const evDate = attrOf('data-date');
      const evDateLabel = attrOf('data-date-label');
      const evId = attrOf('data-event-id');
      const titleM = inner.match(/<h[34]\b[^>]*\bclass="[^"]*\bindustry-title\b[^"]*"[^>]*>([\s\S]*?)<\/h[34]>/i);
      const title = titleM ? pregenText(titleM[1]).replace(/\s+/g, ' ').trim() : '';
      const bodyParts = [];
      for (const p of pregenAllP(inner)) {
        if (/\bindustry-body\b/.test(p.cls)) {
          const bt = pregenText(p.inner).replace(/\s+/g, ' ').trim();
          if (bt) bodyParts.push(bt);
        }
      }
      const sources = [];
      const srcBox = pregenElByClass(inner, 'div', 'industry-sources');
      if (srcBox) {
        const tokRe = /<a\b[^>]*\bhref="([^"]*)"[^>]*>([\s\S]*?)<\/a>|<span\b[^>]*\bclass="[^"]*\bindustry-source-pending\b[^"]*"[^>]*>([\s\S]*?)<\/span>/gi;
        let sm;
        while ((sm = tokRe.exec(srcBox)) !== null) {
          if (sm[1] !== undefined) {
            const label = pregenText(sm[2]).replace(/\s+/g, ' ').trim();
            const url = decodeHtmlEntities(sm[1]).trim();
            if (label || url) sources.push({ label: label || url, url });
          } else if (sm[3] !== undefined) {
            const label = pregenText(sm[3]).replace(/\s+/g, ' ').trim();
            if (label) sources.push({ label, url: '' });
          }
        }
      }
      if (title) {
        indCards.push({
          id: evId,
          date: evDate,
          dateLabel: evDateLabel || evDate,
          kind,
          kindLabel: KIND_LABELS[kind],
          title,
          summary: bodyParts.join(' '),
          sources,
          sectionId: fsecObj ? fsecObj.id : '',
          _idx: cidx++,
        });
      }
    }
    if (indCards.length) { entry.industry = indCards; }
  }
  const qrEl = pregenElByClass(html, 'details', 'quickread');
  if (qrEl) {
    const qitems = [];
    for (const li of pregenAllLi(qrEl)) {
      const qa = li.match(/<a\b[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/i);
      const qt0 = qa ? pregenText(qa[2]) : pregenText(li);
      const qh = qa ? qa[1] : '';
      const qt = qt0.replace(/\s+/g, ' ').trim();
      if (qt) { qitems.push({ t: qt, href: qh }); }
    }
    if (qitems.length) { entry.quickread = qitems; }
  }
  return entry;
}
// 周跨度 / 周标签：逐字移植自 part-17.js（allWindows / weekBounds / weekLabel）。
function pregenParseDate(ds) {
  const p = ds.split('-');
  return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
}
function pregenDsOf(dt) {
  return dt.getFullYear() + '-' + ('0' + (dt.getMonth() + 1)).slice(-2) + '-' + ('0' + dt.getDate()).slice(-2);
}
function pregenAllWindows(dates) {
  if (!dates.length) { return []; }
  const have = {};
  for (let i = 0; i < dates.length; i++) { have[dates[i]] = true; }
  const out = [];
  const first = pregenParseDate(dates[0]);
  const latest = pregenParseDate(dates[dates.length - 1]);
  const dow = (latest.getDay() + 6) % 7;
  const monday = new Date(latest.getFullYear(), latest.getMonth(), latest.getDate() - dow);
  // R2-O318: bound derived from the actual date span, no fixed
  // ~10-year ceiling (the weeks-union gate still hard-fails if a
  // week ever goes missing).
  const maxBack = Math.ceil((latest - first) / (7 * 86400000)) + 2;
  for (let back = 0; back < maxBack; back++) {
    const start = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() - back * 7);
    const sundayDs = pregenDsOf(new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6));
    if (sundayDs < dates[0]) { break; }
    const span = [];
    for (let k = 0; k < 7; k++) {
      const day = new Date(start.getFullYear(), start.getMonth(), start.getDate() + k);
      if (day < first || day > latest) { continue; }
      const dayDs = pregenDsOf(day);
      if (!have[dayDs]) { continue; }
      span.push(dayDs);
    }
    if (span.length) { out.unshift(span); }
  }
  return out;
}
function pregenWeekBounds(span) {
  const d0 = pregenParseDate(span[0]);
  const dow = (d0.getDay() + 6) % 7;
  const mon = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() - dow);
  const sun = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 6);
  return { mon: pregenDsOf(mon), sun: pregenDsOf(sun) };
}
function pregenWeekLabel(span) {
  const wb = pregenWeekBounds(span);
  const a = wb.mon.split('-');
  const b = wb.sun.split('-');
  if (a[0] === b[0] && a[1] === b[1]) {
    return Number(a[1]) + ' 月 ' + Number(a[2]) + '–' + Number(b[2]) + ' 日';
  }
  if (a[0] === b[0]) {
    return Number(a[1]) + ' 月 ' + Number(a[2]) + ' 日 – ' + Number(b[1]) + ' 月 ' + Number(b[2]) + ' 日';
  }
  return a[0] + ' 年 ' + Number(a[1]) + ' 月 ' + Number(a[2]) + ' 日 – ' + b[0] + ' 年 ' + Number(b[1]) + ' 月 ' + Number(b[2]) + ' 日';
}
// 关键条目摘编：每期候选池为 quickread 前 2 条（无 quickread 则首条
// 头条）。R2-O319 日期均衡轮转：先按日期升序逐日取第 1 条，再逐日
// 取第 2 条，去重（标题删空白精确去重，R2-O320 事件标识挂账）后
// 最多 5 条，优先覆盖当周前 5 个有刊日（完整周为周一至周五），
// 单日不垄断（R2-O319-R1 工作日优先明文契约；主编重要度权重
// 字段与 R2-O320 事件标识一并挂账，待 Bosen 提出新契约时立项）。
function pregenKeyItems(week, data) {
  const perDay = [];
  for (let di = 0; di < week.length; di++) {
    const de = data[week[di]];
    const cands = [];
    if (de && de.quickread && de.quickread.length) {
      for (let qj = 0; qj < de.quickread.length && cands.length < 2; qj++) {
        cands.push({ t: de.quickread[qj].t, href: de.quickread[qj].href, ds: week[di] });
      }
    } else if (de && de.headlines && de.headlines.length && de.headlines[0].titles && de.headlines[0].titles.length) {
      cands.push({ t: de.headlines[0].titles[0], href: '', ds: week[di] });
    }
    perDay.push(cands);
  }
  const seen = {};
  const items = [];
  for (let round = 0; round < 2 && items.length < 5; round++) {
    for (let di = 0; di < perDay.length && items.length < 5; di++) {
      const cand = perDay[di][round];
      if (!cand) { continue; }
      const key = cand.t.replace(/\s+/g, '');
      if (seen[key]) { continue; }
      seen[key] = true;
      items.push(cand);
    }
  }
  return items;
}
// 组装 data/collections.json（不含 buildVersion / deployMode / generatedAt，由 main() 盖戳）。
function buildCollectionsData(issuesData, extrasData) {
  const archive = extrasData.find((e) => e.key === 'archive');
  if (!archive) fail('预生成合集：缺少 archive extra，无法取归档日期表');
  const archRe = /<button\b[^>]*\bclass="[^"]*\barch-item\b[^"]*"[^>]*\bdata-open-date="([^"]+)"[^>]*>([\s\S]*?)<\/button>/gi;
  const lunarByDate = {};
  const dates = [];
  let am;
  while ((am = archRe.exec(archive.html)) !== null) {
    dates.push(am[1]);
    const lm = pregenText(am[2]).match(/农历([^ —·]+)/);
    if (lm) { lunarByDate[am[1]] = lm[1]; }
  }
  if (!dates.length) fail('预生成合集：归档条目为 0');
  dates.sort();
  // R2-O193: archive dates and issue dates must reconcile exactly
  // both ways (no missing issue, no ghost date, no duplicates), so
  // totalIssues/totalDates can never describe different sets.
  if (new Set(dates).size !== dates.length) fail('预生成合集：归档日期有重复');
  const issueDates = issuesData.map((i) => i.date);
  if (new Set(issueDates).size !== issueDates.length) fail('预生成合集：期数清单日期有重复');
  const dateSet = new Set(dates);
  const issueDateSet = new Set(issueDates);
  const missingDates = issueDates.filter((d) => !dateSet.has(d));
  const ghostDates = dates.filter((d) => !issueDateSet.has(d));
  if (missingDates.length || ghostDates.length) {
    fail(`预生成合集：归档日期与期数清单不一致（缺 ${missingDates.join(',') || '无'}；多 ${ghostDates.join(',') || '无'}）`);
  }
  const byDateIssue = Object.fromEntries(issuesData.map((i) => [i.date, i]));
  const latestDate = issuesData.map((i) => i.date).sort().pop();
  const data = {};
  for (const ds of dates) {
    const it = byDateIssue[ds];
    if (!it) fail(`预生成合集：归档日期 ${ds} 在期数清单里没有对应期文件`);
    data[ds] = pregenExtractIssue(it.html);
  }
  const files = {};
  for (const ds of dates) { files[ds] = byDateIssue[ds].file; }
  const groupsDef = [
    { key: 'reading', title: '读过', note: '每日阅读推荐过的书' },
    { key: 'song', title: '听过', note: '每日一曲推荐过的歌' },
    { key: 'poem', title: '一诗', note: '每日一诗读过的诗' },
    { key: 'quoteColl', title: '金句', note: '每日金句收录的句子' },
    { key: 'astronomy', title: '天文', note: '天文知识讲过的主题' },
  ];
  const groups = groupsDef.map((g) => {
    const rows = [];
    for (let i = dates.length - 1; i >= 0; i--) {
      const e = data[dates[i]];
      if (e && e[g.key]) { rows.push({ ds: dates[i], title: e[g.key].title, sub: e[g.key].sub || '' }); }
    }
    return { key: g.key, title: g.title, note: g.note, total: rows.length, rows };
  });
  const animeRows = [];
  for (let i = dates.length - 1; i >= 0; i--) {
    const e = data[dates[i]];
    if (e && e.anime) { animeRows.push({ ds: dates[i], title: e.anime.title, sub: e.anime.sub || '', syn: e.anime.syn || '' }); }
  }
  const agentRows = [];
  for (let i = 0; i < dates.length; i++) {
    const e = data[dates[i]];
    if (e && e.agent) { agentRows.push({ ds: dates[i], title: e.agent.title, sub: e.agent.sub || '', tool: e.agent.tool || '' }); }
  }
  // R2-O197: declarative extraction contract. The five collection
  // groups and anime are mandatory every issue; Agent is mandatory
  // from its first column issue (019, 2026-11-19) onward, earlier
  // issues legitimately have no Agent column. A null extraction
  // inside the mandatory range is a format failure, never a silent
  // skip. Any future one-off exception must be registered here with
  // a reason; unregistered absence blocks the build.
  const AGENT_FIRST_DATE = '2026-11-19';
  const EXTRACTION_EXCEPTIONS = new Set([
    // 'YYYY-MM-DD:key' entries only, each with a comment giving the reason.
  ]);
  const mandatory = [
    ['reading', () => true], ['song', () => true], ['poem', () => true],
    ['quoteColl', () => true], ['astronomy', () => true], ['anime', () => true],
    ['agent', (ds) => ds >= AGENT_FIRST_DATE],
  ];
  for (const ds of dates) {
    for (const [key, required] of mandatory) {
      if (!required(ds) || EXTRACTION_EXCEPTIONS.has(`${ds}:${key}`)) continue;
      const v = data[ds] && data[ds][key];
      if (!v || !String(v.title || '').trim()) {
        fail(`预生成合集：${ds} 的 ${key} 提取为空（必备栏目缺失或格式失效，拒绝静默跳过）`);
      }
    }
  }
  const spans = pregenAllWindows(dates);
  const weeks = {
    total: spans.length,
    spans: spans.map((span, idx) => {
      const wb = pregenWeekBounds(span);
      return { mon: wb.mon, sun: wb.sun, label: pregenWeekLabel(span), days: span, isLatest: idx === spans.length - 1, keyItems: pregenKeyItems(span, data) };
    }),
  };
  const byDate = {};
  for (const ds of dates) {
    const e = data[ds];
    const rec = {};
    if (e.headlines) { rec.headlines = e.headlines; }
    if (e.flashnews) { rec.flashnews = e.flashnews; }
    if (e.quickread) { rec.quickread = e.quickread; }
    byDate[ds] = rec;
  }
  // 业界纪事长期归档：合并历史种子（data/industry-archive-seed.json）与各期日刊自动提取条目；
  // 同 id 时日刊条目优先覆盖种子（如 040 期麻枝准发刊后自动接管并附期次跳转，绝不重复）。
  const KIND_LABELS = { obituary: '讣告', company: '公司', policy: '政策', ending: '完结' };
  const industryById = new Map();
  const seedPath = path.join(ROOT, 'data/industry-archive-seed.json');
  if (fs.existsSync(seedPath)) {
    const seedJson = readJson('data/industry-archive-seed.json');
    if (!seedJson || !Array.isArray(seedJson.items)) {
      fail('业界纪事种子：data/industry-archive-seed.json 必须包含 items 数组');
    }
    for (const raw of seedJson.items) {
      if (!raw || typeof raw.id !== 'string' || !raw.id || typeof raw.title !== 'string' || !raw.title) {
        fail('业界纪事种子：每条必须包含非空字符串 id 与 title');
      }
      const kind = KIND_LABELS[raw.kind] ? raw.kind : 'obituary';
      industryById.set(raw.id, {
        id: raw.id,
        date: String(raw.date || ''),
        sortDate: String(raw.sortDate || raw.date || ''),
        dateLabel: String(raw.dateLabel || raw.date || ''),
        kind,
        kindLabel: String(raw.kindLabel || KIND_LABELS[kind]),
        title: raw.title,
        summary: String(raw.summary || ''),
        sources: Array.isArray(raw.sources) ? raw.sources.map((s) => ({
          label: String((s && s.label) || ''),
          url: String((s && s.url) || ''),
        })) : [],
        origin: 'seed',
      });
    }
  }
  for (const ds of dates) {
    const e = data[ds];
    if (!e || !Array.isArray(e.industry) || !e.industry.length) continue;
    const issueMeta = byDateIssue[ds];
    const issueNo = issueMeta && issueMeta.file ? path.basename(issueMeta.file, '.html') : '';
    for (const card of e.industry) {
      const id = card.id || (`issue-${ds}-${card._idx || 0}`);
      const evDate = card.date || ds;
      industryById.set(id, {
        id,
        date: evDate,
        sortDate: evDate,
        dateLabel: card.dateLabel || evDate,
        kind: card.kind,
        kindLabel: card.kindLabel,
        title: card.title,
        summary: card.summary || '',
        sources: Array.isArray(card.sources) ? card.sources : [],
        issueDs: ds,
        issueNo,
        sectionId: card.sectionId || '',
        origin: 'issue',
      });
    }
  }
  const industryItems = Array.from(industryById.values()).sort((a, b) => {
    const da = a.sortDate || a.date || '';
    const db = b.sortDate || b.date || '';
    if (da !== db) return db.localeCompare(da);
    return a.id.localeCompare(b.id);
  });
  return {
    totalIssues: issuesData.length, totalDates: dates.length, latestDate,
    dates, lunarByDate, files,
    groups, anime: { total: animeRows.length, rows: animeRows },
    industry: { total: industryItems.length, items: industryItems },
    agent: { total: agentRows.length, rows: agentRows },
    weeks, byDate,
  };
}

// RFC 2822（+0800）日期格式：'Thu, 03 Dec 2026 11:00:00 +0800'
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function rfc2822(dateStr, timeStr) {
  const [y, mo, d] = dateStr.split('-').map(Number);
  const wd = WEEKDAYS[new Date(Date.UTC(y, mo - 1, d)).getUTCDay()];
  return `${wd}, ${String(d).padStart(2, '0')} ${MONTHS[mo - 1]} ${y} ${timeStr} +0800`;
}
/* R2-O314: one strict pubDate contract for every feed item (stock,
   pending new issues, extras), checked before sorting. Date.parse
   alone accepts naive/non-RFC2822 shapes and NaN silently fell back
   to the original index in the comparator; site_quality enforces
   the same +0800 contract, so fail here first with the item link. */
function assertValidRfc2822Plus0800(pubDate, contextLabel) {
  const m = typeof pubDate === 'string' && pubDate.match(
    /^(Sun|Mon|Tue|Wed|Thu|Fri|Sat), (\d{2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d{4}) (\d{2}):(\d{2}):(\d{2}) \+0800$/);
  if (!m) {
    fail(`feed pubDate 必须是 RFC2822 且偏移恰为 +0800（${contextLabel}）：${pubDate}`);
  }
  const [, wd, dd, mon, yyyy, hh, mm, ss] = m;
  const y = +yyyy, mo = MONTHS.indexOf(mon) + 1, d = +dd;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  const real = dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1
    && dt.getUTCDate() === d && WEEKDAYS[dt.getUTCDay()] === wd
    && +hh <= 23 && +mm <= 59 && +ss <= 59;
  if (!real) {
    fail(`feed pubDate 不是真实日历日期/时刻（${contextLabel}）：${pubDate}`);
  }
  return Date.UTC(y, mo - 1, d, +hh - 8, +mm, +ss);
}
/* R2-O312: Beijing calendar date (UTC+8) for a timestamp; the
   contentModifiedAt future check must use this, not the UTC date,
   or Beijing 00:00-07:59 builds reject a real same-day edit. */
function beijingDateStr(nowMs = Date.now()) {
  return new Date(nowMs + 8 * 3600000).toISOString().slice(0, 10);
}
function rfc2822Now() {
  const now = new Date(Date.now() + 8 * 3600000);
  const wd = WEEKDAYS[now.getUTCDay()];
  const hh = String(now.getUTCHours()).padStart(2, '0');
  const mm = String(now.getUTCMinutes()).padStart(2, '0');
  const ss = String(now.getUTCSeconds()).padStart(2, '0');
  return `${wd}, ${String(now.getUTCDate()).padStart(2, '0')} ${MONTHS[now.getUTCMonth()]} ${now.getUTCFullYear()} ${hh}:${mm}:${ss} +0800`;
}

function escapeXml(s) {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

// D11：占位符必须恰好出现 1 次；用函数式 replacer，避免内容中的 $ 被误解释。
function replaceInline(template, placeholder, content, label) {
  const count = template.split(placeholder).length - 1;
  if (count !== 1) fail(`模板占位符 ${label}（${placeholder}）应恰好出现 1 次，实测 ${count} 次`);
  return template.replace(placeholder, () => content);
}
// 槽位占位符独占一整行：整行替换为内容行，内容自带换行结构。
// 关键：不能只替换占位符文本而留下该行换行符——那样会在每个槽位边界
// 多出一个空行（实测：issues/extras 交界与 </main> 前各多 1 个空行）。
function replaceSlotLine(template, placeholder, content, label) {
  const lines = template.split('\n');
  let idx = -1, count = 0;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].trim() === placeholder) { idx = i; count++; }
  }
  if (count !== 1) fail(`模板占位符 ${label}（${placeholder}）应恰好出现 1 次，实测 ${count} 次`);
  const contentLines = content.split('\n');
  if (contentLines.length > 0 && contentLines[contentLines.length - 1] === '') contentLines.pop();
  lines.splice(idx, 1, ...contentLines);
  return lines.join('\n');
}

/* ---- 不定期更新提醒清单派生（方案 v2.2.1 第一阶段，2026-12-05）----
   data/updates-manifest.json 由构建从三类内容的权威源文件派生，绝不手写：
   - 号外 extra：data/extras/breaking.html 的 article.brk-item
     （id 全串 / h3.brk-title / p.brk-time 中文时间或 time[datetime]）；
   - 特刊 special / 教程 tutorial：specials.html 三栏卡片定 id/标题/链接/类型，
     publishedAt 只读目标页的 article:published_time meta（必备）。
   R2-O308: date-only 绝不补 T00:00:00+08:00 伪造午夜；仅源文件
   显式标 data-published-precision="date" 的历史条目可走日级精度
   （publishedAt 保持 YYYY-MM-DD + precision:'date'），其余硬失败。
   publishedAt 解析不出来直接构建失败，拒绝静默默认值（S-09 P2-1）；
   严禁取文件 mtime 或构建时间伪造发布时间。 */
function deriveUpdatesManifest() {
  const items = [];
  const pad = (n) => String(n).padStart(2, '0');
  function isoFromParts(y, mo, d, h, mi) {
    return `${y}-${pad(mo)}-${pad(d)}T${pad(h)}:${pad(mi)}:00+08:00`;
  }
  function checkIso(id, iso) {
    const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})[+-]\d{2}:\d{2}$/);
    if (!m || Number.isNaN(Date.parse(iso))) {
      fail(`updates-manifest：${id} 的 publishedAt 不合法：${iso}`);
    }
    const [y, mo, d, h, mi, sec] = m.slice(1).map(Number);
    const dt = new Date(Date.UTC(y, mo - 1, d, h, mi, sec));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d
      || dt.getUTCHours() !== h || dt.getUTCMinutes() !== mi || dt.getUTCSeconds() !== sec) {
      fail(`updates-manifest：${id} 的 publishedAt 不是真实日历日期：${iso}`);
    }
    return iso;
  }
  // R2-O308: resolve a raw published value; date-only needs the
  // explicit source precision marker, never a fabricated midnight.
  function resolvePublished(id, raw, precisionMarker) {
    const v = String(raw).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) {
      if (precisionMarker !== 'date') {
        fail(`updates-manifest：${id} 的发布时间只有日期（${v}），拒绝补 T00:00:00+08:00 伪造午夜；请补真实时刻，或在源文件显式标 data-published-precision="date" 走日级精度`);
      }
      const [y, mo, d] = v.split('-').map(Number);
      const dt = new Date(Date.UTC(y, mo - 1, d));
      if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) {
        fail(`updates-manifest：${id} 的 publishedAt 不是真实日历日期：${v}`);
      }
      return { publishedAt: v, precision: 'date' };
    }
    if (precisionMarker) {
      fail(`updates-manifest：${id} 已有完整发布时间却标了 precision=${precisionMarker}，口径冲突`);
    }
    return { publishedAt: checkIso(id, v) };
  }
  // 号外
  const breaking = readUtf8('data/extras/breaking.html');
  const artRe = /<article class="brk-item" id="(brk-[^"]+)">([\s\S]*?)<\/article>/g;
  let m;
  let extraCount = 0;
  while ((m = artRe.exec(breaking)) !== null) {
    const id = m[1];
    const body = m[2];
    const titleM = body.match(/<h3 class="brk-title">([\s\S]*?)<\/h3>/);
    if (!titleM) fail(`updates-manifest：号外 ${id} 缺 h3.brk-title`);
    const title = stripHtmlToText(titleM[1]).trim();
    // R2-O309: only the p.brk-time meta line anchors publish time;
    // a <time> elsewhere in the article body is never publish time.
    const brkTimeM = body.match(/<p class="brk-time">([\s\S]*?)<\/p>/);
    let resolved = null;
    if (brkTimeM) {
      const timeTagM = brkTimeM[1].match(/<time\b[^>]*\bdatetime="([^"]+)"[^>]*>/);
      if (timeTagM) {
        const precM = timeTagM[0].match(/\bdata-published-precision="([^"]+)"/);
        resolved = resolvePublished(id, timeTagM[1], precM && precM[1]);
      } else {
        const t = stripHtmlToText(brkTimeM[1]);
        const tm = t.match(/(\d{4}) 年 (\d{1,2}) 月 (\d{1,2}) 日 (\d{1,2}):(\d{2})/);
        if (tm) resolved = resolvePublished(id, isoFromParts(+tm[1], +tm[2], +tm[3], +tm[4], +tm[5]), null);
      }
    }
    if (!resolved) fail(`updates-manifest：号外 ${id} 的 brk-time 解析不出发布时间，拒绝静默默认值`);
    items.push({
      id, type: 'extra', title,
      url: `${SITE_BASE_URL}#${id}`,
      ...resolved, status: 'published',
    });
    extraCount++;
  }
  const countClassToken = (html, token) => [...html.matchAll(/(?<![-\w])class\s*=\s*["']([^"']*)["']/g)]
    .filter((m) => m[1].split(/\s+/).includes(token)).length;
  const sourceExtraCount = countClassToken(breaking, 'brk-item');
  if (!sourceExtraCount || !extraCount) fail('updates-manifest：号外源条目或解析结果为零，拒绝通过');
  if (extraCount !== sourceExtraCount) {
    fail(`updates-manifest：号外源条目 ${sourceExtraCount} 篇只解析出 ${extraCount} 篇，拒绝静默漏收`);
  }
  // 特刊 / 教程（specials.html 三栏卡片）
  {
    if (!fs.existsSync(path.join(ROOT, 'specials.html'))) {
      fail('updates-manifest：specials.html 不存在，特刊/教程派生无源，拒绝静默跳过');
    }
    const TYPE_MAP = { biography: 'special', events: 'special', tutorial: 'tutorial' };
    const specials = readUtf8('specials.html');
    const sourceCardCount = countClassToken(specials, 'special-card');
    for (const cm of specials.matchAll(/aria-labelledby\s*=\s*["']cat-([a-z-]+)["']/g)) {
      if (!TYPE_MAP[cm[1]]) fail(`updates-manifest：specials.html 未知栏目 cat-${cm[1]}，类型映射未收敛`);
    }
    let cardCount = 0;
    const colRe = /<section class="special-col" aria-labelledby="cat-(biography|tutorial|events)">([\s\S]*?)(?=<section class="special-col"|<\/main>)/g;
    let c;
    while ((c = colRe.exec(specials)) !== null) {
      const type = TYPE_MAP[c[1]];
      if (!type) fail(`updates-manifest：specials.html 未知栏目 cat-${c[1]}，类型映射未收敛`);
      const cardRe = /<a class="special-card" href="([^"]+\.html)">([\s\S]*?)<\/a>/g;
      let k;
      while ((k = cardRe.exec(c[2])) !== null) {
        const href = k[1];
        /* R2-O206 (plan b): explicit special-page whitelist stays the
           controlled boundary; a new special page must sync it in
           update-notice.js + site_quality.py or the build fails here. */
        if (type === 'special' &&
            !['specials.html', 'buffett.html', 'nvidia.html', 'maeda.html', 'huining.html', 'kyoani.html', 'harbin-pork.html', 'skills-sh.html', 'declaude.html', 'google-blackfriday.html'].includes(href)) {
          fail(`updates-manifest：特刊页 ${href} 不在白名单内，新增特刊须同步 assets/js/update-notice.js 与 scripts/site_quality.py 两处白名单`);
        }
        // R2-O311: tutorial href shape, same calibre as
        // site_quality.py / update-notice.js, checked at build time.
        if (type === 'tutorial' &&
            !/^tutorial-[A-Za-z0-9._-]+\.html$/.test(href)) {
          fail(`updates-manifest：教程页 ${href} 不符合 tutorial-*.html 模式，须与 assets/js/update-notice.js 与 scripts/site_quality.py 两处判据同步`);
        }
        const titleM = k[2].match(/<h3 class="special-card-title">([\s\S]*?)<\/h3>/);
        if (!titleM) fail(`updates-manifest：specials.html 卡片 ${href} 缺标题`);
        const slug = href.replace(/\.html$/, '').replace(/[^a-z0-9-]/gi, '-');
        const id = slug.startsWith(`${type}-`) ? `${slug}-v1` : `${type}-${slug}-v1`;
        const page = readUtf8(href);
        // R2-O309: article:published_time meta is mandatory; no
        // whole-page first-<time> fallback (body times mislead).
        const metaM = page.match(/<meta (?:name|property)="article:published_time" content="([^"]+)"/);
        if (!metaM) fail(`updates-manifest：${href} 缺 article:published_time meta，拒绝用构建时间或正文 time 伪造发布时间`);
        const resolved = resolvePublished(id, metaM[1], null);
        const modM = page.match(/<meta (?:name|property)="article:modified_time" content="([^"]+)"/);
        const modDate = modM && /^(\d{4}-\d{2}-\d{2})/.exec(modM[1]);
        const pubDate = String(resolved.publishedAt).slice(0, 10);
        const updated = modDate && modDate[1] > pubDate
          ? { updatedAt: modDate[1] } : {};
        items.push({
          id, type, title: stripHtmlToText(titleM[1]).trim(),
          url: `${SITE_BASE_URL}${href}`,
          ...resolved, ...updated, status: 'published',
        });
        cardCount++;
      }
    }
    // R2-O310: zero cards must fail here, not only downstream.
    if (!sourceCardCount || !cardCount) fail('updates-manifest：specials.html 特刊/教程卡片为零，拒绝通过');
    if (cardCount !== sourceCardCount) {
      fail(`updates-manifest：specials.html 卡片 ${sourceCardCount} 张只解析出 ${cardCount} 张，拒绝静默漏收`);
    }
  }
  const seen = new Set();
  for (const it of items) {
    if (seen.has(it.id)) fail(`updates-manifest：id 重复 ${it.id}`);
    seen.add(it.id);
  }
  const sortMs = (it) => Date.parse(it.precision === 'date'
    ? `${it.publishedAt}T00:00:00+08:00` : it.publishedAt);
  items.sort((a, b) => sortMs(b) - sortMs(a));
  return items;
}

// R2-O333: Beijing calendar date of an authoritative publishedAt.
// Date-precision items keep their explicit date; offset-bearing
// instants convert to UTC+8 (never the slug/event date).
function publishedBeijingDate(item) {
  if (item.precision === 'date') return item.publishedAt;
  const d = new Date(Date.parse(item.publishedAt) + 8 * 3600 * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

function main() {
  const manifestPath = 'build-meta/extract-manifest.json';
  if (!fs.existsSync(path.join(ROOT, manifestPath))) {
    fail('缺少 build-meta/extract-manifest.json：extract-source.mjs 已归档至 scripts/legacy/ 且带硬 Guard 拒绝运行，请从 Git 历史/备份恢复该文件，勿运行归档脚本');
  }
  const manifest = readJson(manifestPath);

  const templatePath = 'src/index.template.html';
  if (!fs.existsSync(path.join(ROOT, templatePath))) fail('缺少权威模板 src/index.template.html');
  const templateHtml = readUtf8(templatePath);

  // D11：6 处占位符逐一校验存在性（replaceSlot 内再校验恰好 1 次）。
  const PLACEHOLDERS = [
    ['{{BUILD_VERSION}}', '版本号'], ['{{DEPLOY_MODE}}', '部署模式'],
    ['<!-- {{ISSUES_SLOT}} -->', '期数槽'], ['<!-- {{EXTRAS_SLOT}} -->', '常青模块槽'],
    ['<!-- {{STYLES_SLOT}} -->', '样式槽'], ['<!-- {{SCRIPTS_SLOT}} -->', '脚本槽'],
  ];
  for (const [ph, label] of PLACEHOLDERS) {
    if (!templateHtml.includes(ph)) fail(`模板缺少占位符 ${label}（${ph}）`);
  }

  // ---- 读入权威源码 ----
  const themesCss = fs.existsSync(path.join(ROOT, 'assets/css/themes.css'))
    ? readUtf8('assets/css/themes.css') : '';
  const mainCss = readUtf8('assets/css/main.css');
  const flcalcCss = readUtf8('assets/css/flcalc.css');

  // D6：期数按 manifest 记录的基线文件顺序组装（禁止 reverse）。
  const issuesData = manifest.issues.map((entry) => {
    const html = readUtf8(entry.file);
    const { ids, duplicates } = extractIds(html);
    if (duplicates.length > 0) {
      throw new Error(`[BUILD ERROR] ${entry.file} 存在重复锚点 ID: ${duplicates.join(', ')}`);
    }
    return { ...entry, html, anchors: ids };
  });

  // R2-O015：截稿口径以 extract-manifest 每期 cutoffLabel 为权威源
  // （时刻型如 11:00 / 17:00 / 08:10，补档型如 历史补录 / 事后整理），
  // 缺失或为空即构建失败，绝不按日期推断默认值（旧三段式硬编码曾把
  // 11 月 1-7、9 日共 8 期补档误标 08:10）。新期并入时须写入当期真实口径。
  // contentModifiedAt 为可选的真实正文修改日（R2-O022 sitemap lastmod 用），
  // 有则必须为 YYYY-MM-DD，严禁用构建时间/mtime 伪造。
  const cutoffByDate = {};
  for (const it of issuesData) {
    // R2-O059：cutoffLabel 须为合法 24 小时时刻或批准的特殊口径白名单
    const CUTOFF_SPECIAL = ['历史补录', '事后整理'];
    const cm = typeof it.cutoffLabel === 'string'
      && it.cutoffLabel.match(/^(\d{1,2}):(\d{2})$/);
    const cutoffOk = CUTOFF_SPECIAL.includes(it.cutoffLabel)
      || (cm && +cm[1] <= 23 && +cm[2] <= 59);
    if (!cutoffOk) {
      fail(`期次 ${it.date}（${it.file}）cutoffLabel 不合法：${it.cutoffLabel}（须为 00:00–23:59 合法时刻或特殊口径 ${CUTOFF_SPECIAL.join('/')}）`);
    }
    if (cutoffByDate[it.date] !== undefined) fail(`期次日期重复，cutoffLabel 映射冲突：${it.date}`);
    cutoffByDate[it.date] = it.cutoffLabel;
    if (it.contentModifiedAt !== undefined) {
      const dm = String(it.contentModifiedAt).match(/^(\d{4})-(\d{2})-(\d{2})$/);
      const d = dm && new Date(Date.UTC(+dm[1], +dm[2] - 1, +dm[3]));
      const real = d && d.getUTCFullYear() === +dm[1]
        && d.getUTCMonth() === +dm[2] - 1 && d.getUTCDate() === +dm[3];
      if (!real || it.contentModifiedAt > beijingDateStr()) {
        fail(`期次 ${it.date} 的 contentModifiedAt 必须是真实存在且不晚于今日的 YYYY-MM-DD 修改日，实得：${it.contentModifiedAt}`);
      }
    }
  }

  const extrasData = manifest.extras.map((entry) => {
    const html = readUtf8(entry.file);
    const { ids, duplicates } = extractIds(html);
    if (duplicates.length > 0) {
      throw new Error(`[BUILD ERROR] ${entry.file} 存在重复锚点 ID: ${duplicates.join(', ')}`);
    }
    return { ...entry, html, anchors: ids };
  });
  // [95+ L3] 构建会复活已删的 tutorial 条目（教训）：extras 里出现 tutorial 即拒绝构建。
  if (extrasData.some((e) => e.key === 'tutorial')) {
    fail('extras 里出现已剥离的 tutorial 条目（构建会复活已删条目）：请先核对 build-meta/extract-manifest.json 的 extras / extrasAssembly');
  }

  const extrasByKey = Object.fromEntries(extrasData.map((e) => [e.key, e]));

  // 脚本 parts（extract 已切分；缺失即报错，不静默跳过）
  const parts = manifest.scriptParts.map((p) => {
    const js = readUtf8(p.file);
    return { ...p, js, jsHash: sha256(js).slice(0, 8) };
  });

  // ---- app.js / search.js 组装（包六终版拆分方案）----
  // 搜索 part 判定：命中 site-search-input / site-search-panel 者进 search.js
  // （实测：part-09 搜索主逻辑、part-11 目录面板、part-13 页脚搜索入口、
  // part-20 FAB 搜索动作；四段均为自包含 IIFE，无跨 part 全局依赖，
  //  仅在事件触发时查 DOM，移入 search.js 不改变执行语义）。
  const SEARCH_MARKERS = ['site-search-input', 'site-search-panel'];
  const searchParts = parts.filter((p) => SEARCH_MARKERS.some((m) => p.js.includes(m)));
  const appParts = parts.filter((p) => !searchParts.includes(p));
  if (searchParts.length === 0) fail('未找到命中 site-search-input/site-search-panel 的搜索 part');
  if (!searchParts.some((p) => p.file.endsWith('part-09.js'))) fail('搜索主逻辑 part-09.js 未归入 search.js');
  console.log(`[SCRIPTS] search.js ← ${searchParts.map((x) => x.file).join(', ')}；app.js ← 其余 ${appParts.length} 个 part`);
  // A-01：app.js 末尾轻量只读配置入口（小森方案原文）。
  const APP_T04_GUARD = `
/* === [P6-T04] Build Version & Manifest Consistency Guard === */
(function () {
  var metaEl = document.querySelector('meta[name="build-version"]');
  var pageVersion = metaEl ? metaEl.getAttribute('content') : (window.__BUILD_VERSION__ || '');
  var appJsVersion = typeof window.__APP_JS_VERSION__ === 'string' ? window.__APP_JS_VERSION__ : pageVersion;

  function markVersionMismatchDegraded(detail) {
    /* 刷新后仍不一致或无法安全记录刷新状态时静默降级：最新一期继续可读，
       受版本冲突影响的历史索引不再被当作已验证数据使用，也不弹横幅。 */
    window.__VERSION_MISMATCH_DEGRADED__ = detail;
    window.__MANIFEST_DEGRADED__ = true;
    if (document.documentElement) document.documentElement.setAttribute('data-version-mismatch', '1');
  }
  function handleVersionMismatch(detail) {
    /* 版本不一致多为缓存；同一 HTML 版本只自动刷新一次，避免不同
       detail 组合造成反复刷新。sessionStorage 不可用时不冒险刷新，
       直接静默降级，防止无记录的刷新循环。 */
    try {
      var k = 'bosen_ver_reload_' + (pageVersion || detail);
      if (!sessionStorage.getItem(k)) {
        sessionStorage.setItem(k, '1');
        location.reload();
        return true;
      }
    } catch (e) {}
    markVersionMismatchDegraded(detail);
    return false;
  }

  // 1. 校验关键 JS (app.js) 与宿主 index.html 版本是否一致
  if (pageVersion && appJsVersion && pageVersion !== appJsVersion) {
    handleVersionMismatch('HTML=' + pageVersion + ' / app.js=' + appJsVersion);
  }

  // 2. 校验业务导航索引 (data/issues-manifest.json) 版本一致性（仅在 split-static 模式下异步核验）
  // file:// 下 fetch 不支持 file: 协议（会报控制台错误），直接静默降级为原生静态 DOM 导航（与 search.js 守护一致）。
  // [95+ L2] manifest 请求由 window.__MANIFEST_PROMISE__ 共享：ensurePanel 取期文件
  // 前先读同一份 manifest，同一页面只发一次请求。
  if (window.location.protocol === 'file:') {
    window.__MANIFEST_DEGRADED__ = true;
  } else if (!window.__MONOLITH_MODE__ && pageVersion && typeof window.fetch === 'function') {
    /* R2-O110: same 15s timeout as part-05 (defined earlier in
       app.js); fall back to plain fetch if it is unavailable. */
    window.__MANIFEST_PROMISE__ = (window.__fetchWithTimeout
      ? window.__fetchWithTimeout('./data/issues-manifest.json?v=' + encodeURIComponent(pageVersion), {cache:'no-store'}, 15000)
      : window.fetch('./data/issues-manifest.json?v=' + encodeURIComponent(pageVersion), {cache:'no-store'}))
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (manifest) {
        if (!manifest || typeof manifest.buildVersion !== 'string' || manifest.buildVersion !== pageVersion) {
          /* R2-O109: a manifest without buildVersion is not verified
             either (same contract as collections/search-index). */
          handleVersionMismatch('HTML=' + pageVersion + ' / manifest=' + (manifest && manifest.buildVersion));
          /* 无论正在刷新还是已降级，都不把版本不一致的 manifest
             暴露为已验证索引；最新一期仍可直接阅读。 */
          window.__MANIFEST_PROMISE__ = null;
          return null;
        }
        window.__VERIFIED_MANIFEST__ = manifest; window.__MANIFEST_DEGRADED__ = false; 
        return manifest;
      })
      .catch(function () {
        // 降级边界：manifest 校验请求失败（如 file:// 跨域或断网）时静默降级，
        // ensurePanel 无法取期文件路径，只读已内联的最新一期与静态导航，不阻断阅读。
        window.__MANIFEST_DEGRADED__ = true;
        window.__MANIFEST_PROMISE__ = null;
        return null;
      });
  }

  window.YumengApp = Object.freeze({
    getBuildVersion: function () { return pageVersion; },
    getAppJsVersion: function () { return appJsVersion; },
    getDeployMode: function () { return document.documentElement.getAttribute('data-deploy-mode') || 'split-static'; },
    isMonolith: function () { return Boolean(window.__MONOLITH_MODE__); }
  });
})();
`;
  // A-04：search.js 末尾搜索索引版本一致性校验钩子（原 DOM 扫描逻辑不动）。
  const SEARCH_T04_GUARD = `
/* === [P6-T04] Search Index Lazy Load & Version Check Guard === */
/* [95+ L2] 搜索索引改为懒加载：首屏不拉 search-index.json，只在用户第一次
   触发搜索（输入框 focus/input、FAB、页脚入口）时由 ensureSearchIndex() 发起
   一次请求；同一份 Promise 防重复；JSON 不可用（file://、断网、版本不一致）
   时降级为原版静态 DOM 全文检索，不报错、不展示虚假零结果。
   [R2-O001/O002/O003/O016] 版本不一致清 Promise 并有界冷却重试（请求
   cache:'no-store'）；脚本/索引版本状态拆字段，脚本不匹配与 app 守护同口径
   只刷新一次、仍不一致则 DOM 降级不拉索引；索引缺 buildVersion 不算已验证；
   成功复位 degradedToDom；搜索横幅走独立 #search-banner，不与 part-16 的
   #stale-banner 争用（样式由 main.css 与 #stale-banner 共用选择器）。
   注意：本模板内禁止反引号与美元花括号，verify-parity 靠抽取本模板比对。 */
(function () {
  var metaEl = document.querySelector('meta[name="build-version"]');
  var pageVersion = metaEl ? metaEl.getAttribute('content') : (window.__BUILD_VERSION__ || '');
  var searchJsVersion = typeof window.__SEARCH_JS_VERSION__ === 'string' ? window.__SEARCH_JS_VERSION__ : pageVersion;
  var scriptMatched = !(pageVersion && searchJsVersion && pageVersion !== searchJsVersion);

  window.__SEARCH_INDEX_STATUS__ = {
    source: window.__MONOLITH_MODE__ ? 'inline-monolith' : 'pending',
    scriptVersionMatched: scriptMatched,
    indexVersionMatched: false,
    versionMatched: scriptMatched,
    degradedToDom: false
  };
  var status = window.__SEARCH_INDEX_STATUS__;
  function syncVersionMatched() {
    status.versionMatched = Boolean(status.scriptVersionMatched && status.indexVersionMatched);
  }

  /* [R2-O016] 搜索横幅独立容器：运行时自建 #search-banner（仿 part-05 的
     #issue-load-status），插在 .tabs 之后；show/clear 只动自己的元素，
     part-16 每分钟更新 #stale-banner 不再隐藏/覆盖搜索提示。 */
  function searchBannerEl() {
    var el = document.getElementById('search-banner');
    if (el) { return el; }
    el = document.createElement('div');
    el.id = 'search-banner';
    el.setAttribute('role', 'status');
    el.hidden = true;
    var tabs = document.querySelector('.tabs');
    if (tabs && tabs.parentNode) {
      tabs.parentNode.insertBefore(el, tabs.nextSibling);
    } else if (document.body) {
      document.body.insertBefore(el, document.body.firstChild);
    }
    return el;
  }
  function showSearchBanner(text) {
    var banner = searchBannerEl();
    banner.hidden = false;
    banner.textContent = text;
  }
  function hideSearchBanner() {
    var banner = document.getElementById('search-banner');
    if (banner) { banner.hidden = true; }
  }

  /* [95+ fix F44/I60] 索引拉取失败降级时给可见提示。只显示一次；
     网络恢复后下次搜索成功时清掉横幅（只清自己的 #search-banner）。 */
  var fetchFailBannerText = '搜索索引加载失败，已切换为本页静态正文检索。';
  var fetchFailBannerShown = false;
  function showFetchFailBannerOnce() {
    if (fetchFailBannerShown) { return; }
    fetchFailBannerShown = true;
    showSearchBanner(fetchFailBannerText);
  }
  function clearFetchFailBanner() {
    if (!fetchFailBannerShown) { return; }
    fetchFailBannerShown = false;
    hideSearchBanner();
  }

  /* monolith：索引已内联，part-09 直接用 __INLINE_SEARCH_INDEX__，不发请求。 */
  if (window.__MONOLITH_MODE__) {
    status.indexVersionMatched = true;
    syncVersionMatched();
    return;
  }
  /* file:// 下无服务端版本可比对：不发请求，避免控制台报错，DOM 检索即全部。 */
  if (window.location.protocol === 'file:') {
    status.source = 'dom-fallback-network-or-file';
    status.degradedToDom = true;
    return;
  }

  /* [R2-O002] 脚本版本不匹配：与 app 守护同口径——同一 HTML 版本只自动
     刷新一次（共用 bosen_ver_reload_ 记账键，防两守护各刷一次）；刷新后
     仍不一致则 DOM 降级，ensureSearchIndex 直接 resolve null、不拉索引，
     旧脚本不按旧结构解析新索引。 */
  var scriptDegraded = false;
  if (!scriptMatched) {
    var reloaded = false;
    try {
      var rk = 'bosen_ver_reload_' + pageVersion;
      if (!sessionStorage.getItem(rk)) {
        sessionStorage.setItem(rk, '1');
        reloaded = true;
        location.reload();
      }
    } catch (e) {}
    if (!reloaded) {
      scriptDegraded = true;
      status.source = 'dom-fallback-script-version-mismatch';
      status.degradedToDom = true;
    }
  }

  /* 懒加载入口：返回 Promise<索引对象|null>；同一份 Promise 防重复发起；
     网络失败清 promise 以便下次触发重试；[R2-O001] 版本不一致同样清
     promise，但有界冷却重试：本会话最多 3 次、两次间隔至少 45 秒，
     请求 cache:'no-store'，避免反复拿到同一份缓存旧索引。 */
  function validSearchIndex(idx) {
    if (!idx || typeof idx !== 'object' || !Array.isArray(idx.entries)) { return false; }
    /* R2-O229: an empty index is never legitimate here; reject it
       before it can enter the verified cache and suppress the DOM
       fallback for the whole session. */
    if (idx.entries.length === 0) { return false; }
    if ('totalEntries' in idx && idx.totalEntries !== idx.entries.length) { return false; }
    var req = ['type', 'date', 'anchorId', 'title', 'text'];
    var opt = ['ds', 'group', 'moreBtnId', 'moduleId', 'viewId', 'issueId'];
    /* R2-O228: entry.type must hit the known enum (kept in sync
       with the part-09.js copy); unknown/empty types are silently
       skipped downstream, so they invalidate the index here.
       Optional fields stay type-guarded only when present. */
    /* R2-O307: null-prototype table + hasOwnProperty, so
       'constructor'/'toString'/'__proto__' cannot pass the
       whitelist via Object.prototype inheritance. */
    var types = Object.assign(Object.create(null),
      { 'issue': 1, 'issue-section': 1, 'breaking': 1,
        'collection': 1, 'anime': 1, 'agent': 1, 'extra': 1, 'tutorial': 1 });
    for (var i = 0; i < idx.entries.length; i++) {
      var e = idx.entries[i];
      if (!e || typeof e !== 'object' || Array.isArray(e)) { return false; }
      if (!Object.prototype.hasOwnProperty.call(types, e.type)) { return false; }
      for (var r = 0; r < req.length; r++) {
        if (typeof e[req[r]] !== 'string') { return false; }
      }
      for (var o = 0; o < opt.length; o++) {
        if (opt[o] in e && typeof e[opt[o]] !== 'string') { return false; }
      }
    }
    return true;
  }
  var searchIndexPromise = null;
  var mismatchCount = 0;
  var lastMismatchAt = 0;
  var MISMATCH_MAX = 3;
  var MISMATCH_COOLDOWN_MS = 45000;
  window.ensureSearchIndex = function () {
    if (window.__VERIFIED_SEARCH_INDEX__) return Promise.resolve(window.__VERIFIED_SEARCH_INDEX__);
    if (searchIndexPromise) return searchIndexPromise;
    if (scriptDegraded) return Promise.resolve(null);
    if (!pageVersion || typeof window.fetch !== 'function') return Promise.resolve(null);
    if (mismatchCount >= MISMATCH_MAX) return Promise.resolve(null);
    if (lastMismatchAt && (Date.now() - lastMismatchAt) < MISMATCH_COOLDOWN_MS) {
      return Promise.resolve(null);
    }
    /* R2-O130: hard 15s timeout (covers headers and res.json()
       body read) so a hung request rejects into the catch below,
       clearing the promise for a later retry instead of pinning
       search in its loading state. Prefer part-05's shared
       __fetchWithTimeout (app.js loads first); local
       AbortController fallback if it is absent. */
    var fetchIdx = (typeof window.__fetchWithTimeout === 'function')
      ? function (u, o) { return window.__fetchWithTimeout(u, o, 15000); }
      : function (u, o) {
          if (typeof AbortController !== 'function') { return window.fetch(u, o); }
          var ctrl = new AbortController();
          var opts = { cache: o.cache, signal: ctrl.signal };
          var timer = setTimeout(function () { ctrl.abort(); }, 15000);
          /* R2-O235: same body-settle timer release as part-05. */
          return window.fetch(u, opts).then(function (res) {
            ['text', 'json', 'arrayBuffer', 'blob'].forEach(function (m) {
              if (!res || typeof res[m] !== 'function') { return; }
              var orig = res[m].bind(res);
              try {
                res[m] = function () {
                  var pr;
                  try { pr = orig.apply(null, arguments); }
                  catch (e) { clearTimeout(timer); throw e; }
                  return Promise.resolve(pr).then(
                    function (v) { clearTimeout(timer); return v; },
                    function (e) { clearTimeout(timer); throw e; });
                };
              } catch (e) { /* read-only: expiry stays a no-op */ }
            });
            return res;
          }, function (err) { clearTimeout(timer); throw err; });
        };
    /* [2026-12-26 拆索引] search-index.json 现为分片清单：先拉清单，
       再并行拉 data/search/*.json 分片，按清单顺序合并 entries
       （顺序与拆分前整文件一致，排序/首条不变）。任一分片版本或
       结构不对按版本不一致同路降级；网络失败走 catch 横幅降级。 */
    function fetchJsonChecked(url) {
      return fetchIdx(url, {cache:'no-store'}).then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      });
    }
    var mismatchSentinel = { __searchMismatch: true };
    searchIndexPromise = fetchJsonChecked('./data/search-index.json?v=' + encodeURIComponent(pageVersion))
      .then(function (manifest) {
        if (!manifest || manifest.buildVersion !== pageVersion
            || !Array.isArray(manifest.shards) || manifest.shards.length === 0
            || typeof manifest.totalEntries !== 'number') {
          return mismatchSentinel;
        }
        var sum = 0;
        for (var si = 0; si < manifest.shards.length; si++) {
          var sh = manifest.shards[si];
          if (!sh || typeof sh.file !== 'string'
              || !/^data\\/search\\/[a-z0-9-]+\\.json$/.test(sh.file)
              || typeof sh.totalEntries !== 'number' || sh.totalEntries <= 0) {
            return mismatchSentinel;
          }
          sum += sh.totalEntries;
        }
        if (sum !== manifest.totalEntries) return mismatchSentinel;
        return Promise.all(manifest.shards.map(function (sh) {
          return fetchJsonChecked('./' + sh.file + '?v=' + encodeURIComponent(pageVersion))
            .then(function (part) {
              if (!part || part.buildVersion !== pageVersion
                  || !Array.isArray(part.entries)
                  || part.totalEntries !== sh.totalEntries
                  || part.entries.length !== sh.totalEntries) {
                return mismatchSentinel;
              }
              return part.entries;
            });
        })).then(function (parts) {
          var merged = [];
          for (var pi = 0; pi < parts.length; pi++) {
            if (parts[pi] === mismatchSentinel) return mismatchSentinel;
            merged = merged.concat(parts[pi]);
          }
          for (var qi = 0; qi < merged.length; qi++) {
            if (!merged[qi] || typeof merged[qi]._seq !== 'number') {
              return mismatchSentinel;
            }
          }
          merged.sort(function (a, b) { return a._seq - b._seq; });
          return { buildVersion: pageVersion,
                   totalEntries: manifest.totalEntries, entries: merged };
        });
      })
      .then(function (idx) {
        if (idx === mismatchSentinel) idx = null;
        /* [R2-O002] 索引 buildVersion 必须恰等于页面版本才算已验证，
           缺字段同样不通过。 [R2-O127] 版本对上还不够：写入已验证
           缓存前全量逐条验结构（entries 数组、必填/可选字段类型、
           totalEntries 对账），坏索引按版本不一致同路处理（清
           promise、冷却、DOM 降级），绝不进 __VERIFIED_SEARCH_INDEX__，
           否则每次重试都拿同一份坏索引抛错、降级进不去。 */
        if (!idx || idx.buildVersion !== pageVersion || !validSearchIndex(idx)) {
          searchIndexPromise = null;
          mismatchCount++;
          lastMismatchAt = Date.now();
          status.source = 'dom-fallback-version-mismatch';
          status.indexVersionMatched = false;
          syncVersionMatched();
          status.degradedToDom = true;
          return null;
        }
        window.__VERIFIED_SEARCH_INDEX__ = idx;
        status.source = 'json-verified';
        status.indexVersionMatched = true;
        syncVersionMatched();
        /* [R2-O003] 恢复成功复位降级标志（脚本不匹配时走不到这里，
           scriptDegraded 已在入口拦截，不会误报未降级）。 */
        status.degradedToDom = false;
        clearFetchFailBanner();
        return idx;
      })
      .catch(function () {
        searchIndexPromise = null;
        status.source = 'dom-fallback-network-or-file';
        status.indexVersionMatched = false;
        syncVersionMatched();
        status.degradedToDom = true;
        showFetchFailBannerOnce();
        return null;
      });
    return searchIndexPromise;
  };
})();
`;
  const joinParts = (list) => list.map((x) => x.js).join('\n');
  // T-04：先拼“核”（parts + 守护尾），版本号在 buildVersion 算出后再以字面量
  // 写入文件头。buildVersion 的哈希覆盖“核”而不覆盖版本戳本身——版本戳是
  // buildVersion 的确定性函数，相同输入必得相同戳，确定性不受影响；且版本戳
  // 必须以字面量 baked 进文件，运行时校验才有意义（若写成
  // window.__APP_JS_VERSION__ = window.__BUILD_VERSION__，过期缓存的 app.js
  // 会读到新页面的版本号，校验恒为通过，等于没校验）。
  const appJsCore = joinParts(appParts) + APP_T04_GUARD;
  const searchJsCore = joinParts(searchParts) + SEARCH_T04_GUARD;

  // ---- 确定性 buildVersion ----
  // v2：版本号哈希覆盖实际交付的 JS（app.js + search.js，含 YumengApp 尾与
  // 版本校验钩子），而非 22 个原始 part；两模式共用同一哈希，版本仍确定。
  // R2-O029：能改变派生数据的权威业务输入必须进版本哈希——rss-meta 决定
  // issues-manifest/feed 标题与摘要、extract-manifest 决定期号/面板/截稿
  // 口径映射、sitemap-meta 决定 sitemap 存量条目、rss-extras-meta 决定号外
  // feed 项；只改这些文件时派生数据变而 buildVersion 不变，运行态版本守护
  // 无从区分。规范化：递归剔除 generatedAt/lastBuildDate 类时间字段、键排序，
  // 保证同输入同哈希。改哈希口径使 buildVersion 一次性跳变，属预期。
  const canonicalBusinessJson = (rel) => {
    const fp = path.join(ROOT, rel);
    if (!fs.existsSync(fp)) return rel + ':missing';
    const strip = (v) => {
      if (Array.isArray(v)) return v.map(strip);
      if (v && typeof v === 'object') {
        const out = {};
        for (const k of Object.keys(v).sort()) {
          if (k === 'generatedAt' || k === 'lastBuildDate') continue;
          out[k] = strip(v[k]);
        }
        return out;
      }
      return v;
    };
    return rel + ':' + JSON.stringify(strip(JSON.parse(fs.readFileSync(fp, 'utf8'))));
  };
  const businessInputsForHash = [
    'data/rss-meta.json', 'data/rss-extras-meta.json',
    'build-meta/extract-manifest.json', 'data/sitemap-meta.json',
    'data/audio-manifest.json',
  ].map(canonicalBusinessJson);
  const standaloneForHash = ['specials.html', 'buffett.html', 'nvidia.html', 'maeda.html', 'huining.html', 'kyoani.html', 'harbin-pork.html', 'skills-sh.html', 'declaude.html', 'google-blackfriday.html',
    'tutorial-antigravity.html', 'tutorial-codex.html', 'tutorial-google.html', 'tutorial-muse.html', 'tutorial-six-platforms.html', 'tutorial-agent-platform.html', 'anime-archive.html', '404.html', 'data/anime-archive.json',
    'assets/js/update-notice.js', 'assets/js/standalone-edition.js', 'assets/css/standalone-edition.css']
    .filter((rel) => fs.existsSync(path.join(ROOT, rel)))
    .map((rel) => normalizeStandaloneForHash(readUtf8(rel)));
  const hashInputs = [
    // R2-O319 adjunct (O029 group): the derivation algorithm
    // itself changes derived data (collections keyItems/agent
    // tool) without touching any hashed input; hashing this
    // script keeps buildVersion (and the ?v= cache key) honest.
    readUtf8('scripts/build.mjs'),
    templateHtml, themesCss, mainCss, flcalcCss,
    appJsCore, searchJsCore,
    ...issuesData.map((i) => i.html),
    ...extrasData.map((e) => e.html),
    ...standaloneForHash,
    ...businessInputsForHash,
    // D037-109: fonts, PWA manifest and icons move buildVersion
    // too -- changing them must bust caches like any other asset.
    ...['assets/fonts/yumeng-serif-400.woff2',
      'assets/fonts/yumeng-serif-700.woff2', 'manifest.webmanifest',
      'favicon-32.png', 'icon-192.png', 'icon-512.png',
      'icon-maskable-512.png', 'apple-touch-icon.png']
      .map((rel) => rel + ':' + (fs.existsSync(path.join(ROOT, rel))
        ? sha256(fs.readFileSync(path.join(ROOT, rel))) : 'missing')),
  ].join('\n---BOUNDARY---\n');
  const buildHash = sha256(hashInputs).slice(0, 8);
  const deployMode = IS_MONOLITH ? 'monolith' : 'split-static';
  const buildVersion = `v6-${IS_MONOLITH ? 'mono' : 'a'}-${buildHash}`;

  // T-04：版本戳以字面量写入 app.js / search.js 文件头（见上文注释）。
  const appJs = 'window.__APP_JS_VERSION__ = ' + JSON.stringify(buildVersion) + ';\n' + appJsCore;
  const searchJs = 'window.__SEARCH_JS_VERSION__ = ' + JSON.stringify(buildVersion) + ';\n' + searchJsCore;
  // R2-O028：app.js/search.js 不再校验完成前直写正式产物——先收集到
  // pendingWrites，与全部 outputs 一起经唯一临时目录提交（校验前不直写＋
  // 提交失败回滚，R2-O304）；后续任一
  // 校验失败（RSS 摘要、sitemap-meta、cutoffLabel 等）时工作区保持原样，
  // 不进混合状态。standalone 四页版本戳同理（见下）。
  const pendingWrites = [
    { rel: 'assets/js/app.js', content: appJs },
    { rel: 'assets/js/search.js', content: searchJs },
  ];
  const appHash = sha256(appJs).slice(0, 8);
  const searchHash = sha256(searchJs).slice(0, 8);
  console.log(`[SCRIPTS] app.js ${countLines(appJs)} 行 md5=${md5(appJs)}；search.js ${countLines(searchJs)} 行 md5=${md5(searchJs)}`);

  // ---- 1. issues-manifest.json 用到的标题元数据（manifest 本体在第 2 节之后组装，
  //        以便带上每期的 keys 字段；rssMeta 只读一次）----
  let rssMeta = null;
  if (fs.existsSync(path.join(ROOT, 'data/rss-meta.json'))) rssMeta = readJson('data/rss-meta.json');
  const issueTitle = (it) => {
    const link = `${SITE_BASE_URL}#${it.date}`;
    if (rssMeta && rssMeta.items[link]) return rssMeta.items[link].title;
    return `第 ${String(it.issueNum).padStart(3, '0')} 期`;
  };

  // ---- 1b. collections.json（[95+ L3] 合集 / 每周回顾 / 一漫 / Agent 预生成）----
  // 放在搜索索引组装之前：搜索 (a) 类条目（合集/一漫/Agent/号外单篇）从同一份
  // 中间数据派生，不让两个构建步骤各算一遍。
  const collectionsObj = {
    buildVersion, deployMode, generatedAt: new Date().toISOString(),
    ...buildCollectionsData(issuesData, extrasData),
  };
  // 断言（预研 §7.3.8＋任务第 4 条）：期数一致、最新周含最新归档日期、各组计数与行数一致；
  // 断言失败则构建失败，不出包。
  if (collectionsObj.totalIssues !== issuesData.length) fail('预生成合集：totalIssues 与期数不一致');
  if (!collectionsObj.weeks.spans.length) fail('预生成合集：周跨度为 0');
  const _lastSpan = collectionsObj.weeks.spans[collectionsObj.weeks.spans.length - 1];
  if (_lastSpan.days[_lastSpan.days.length - 1] !== collectionsObj.dates[collectionsObj.dates.length - 1]) {
    fail('预生成合集：最新周不含最新归档日期');
  }
  for (const _g of collectionsObj.groups) {
    if (_g.total !== _g.rows.length) fail(`预生成合集：${_g.key} 组计数与行数不一致`);
  }
  if (collectionsObj.anime.total !== collectionsObj.anime.rows.length) fail('预生成合集：一漫计数与行数不一致');
  if (collectionsObj.agent.total !== collectionsObj.agent.rows.length) fail('预生成合集：Agent 计数与行数不一致');
  console.log(`[PREGEN] collections.json：归档 ${collectionsObj.totalDates} 期（含最新 ${collectionsObj.latestDate}）| 5 组各 ${collectionsObj.groups.map((g) => g.total).join('/')} 条 | 一漫 ${collectionsObj.anime.total} | 业界纪事 ${collectionsObj.industry.total} | Agent ${collectionsObj.agent.total} | 周 ${collectionsObj.weeks.total} 个`);

  // R2-O333: derive updates manifest before the search index so
  // breaking entries use authoritative publishedAt (Beijing date),
  // not the slug event date. Sitemap below reuses the same items.
  const updatesItems = deriveUpdatesManifest();
  const brkPublishedById = new Map(updatesItems
    .filter((i) => i.type === 'extra')
    .map((i) => [i.id, publishedBeijingDate(i)]));

  // ---- 2. search-index.json（D13：深度感知 section 切分）----
  const searchEntries = [];
  let totalStrays = 0;
  // 每期 section 键（[95+ L2] issues-manifest.json 的 keys 字段：section id 末段，
  // 与 part-01 的 keyOf 同一规则，供 ensurePanel 跳转/归档定位用）。
  const keysByDate = {};
  // R2-O331 (maintenance hang): sectionKey and the two runtime
  // keyOf copies take the last hyphen segment. A future hyphenated
  // column slug (e.g. local-news) would collide; when one is added,
  // refactor all three plus CATS/SHORT to strip the date prefix in
  // the same wave (recheck the numeric defence keys too).
  const sectionKey = (id) => {
    const i = id.lastIndexOf('-');
    return i >= 0 ? id.slice(i + 1) : id;
  };
  for (const item of issuesData) {
    const { sections, strays, unclosed } = scanSections(item.html);
    totalStrays += strays.length;
    if (unclosed.length > 0) {
      throw new Error(`[BUILD ERROR] ${item.file} 有未闭合 <section>：${unclosed.join(', ')}`);
    }
    // R2-O330 (plan a): a top-level section without a non-empty id
    // is invisible to search, keys and grouping; fail at build time
    // naming the issue and heading instead of silently dropping it.
    // Nested id-less sections stay legal (text rides the parent).
    for (const sec of sections) {
      if (sec.depth === 0 && !(sec.id && sec.id.trim())) {
        const h = sec.html.match(/<h[234][^>]*>([\s\S]*?)<\/h[234]>/i);
        fail(`搜索索引：${item.file}（${item.date}）有顶层 <section> 缺非空 id`
          + `（标题：${h ? stripHtmlToText(h[1]) : '无标题'}），拒绝静默漏收`);
      }
    }
    const keys = [];
    for (const sec of sections) {
      if (!sec.id) continue;
      const k = sectionKey(sec.id);
      if (!keys.includes(k)) keys.push(k);
    }
    keysByDate[item.date] = keys;
    if (sections.length === 0) {
      searchEntries.push({
        type: 'issue', issueId: String(item.issueNum).padStart(3, '0'),
        viewId: item.panelId, date: item.date, anchorId: item.panelId,
        title: issueTitle(item), text: stripHtmlToText(item.html),
      });
      continue;
    }
    // Search ordinal must match runtime 5-pillar reorder (part-21
    // LOGICAL_CHAPTERS renumbers .no), not source order.
    const PILLAR_SUFS = ['weather','news','events','campus','headlines','highlights','finance','sports','gossip','wellness','meal','english','ai','agent','history','quote','poem','reading','astronomy','astro','tarot','song','anime','flashnews'];
    const CN_ORD = ['一','二','三','四','五','六','七','八','九','十','十一','十二','十三','十四','十五','十六','十七','十八','十九','二十','二十一','二十二','二十三','二十四'];
    const presentKeys = sections.filter((x) => x.id).map((x) => sectionKey(x.id));
    const ordOf = {};
    let ordN = 0;
    for (const suf of PILLAR_SUFS) {
      if (presentKeys.includes(suf) && !(suf in ordOf)) { ordN++; ordOf[suf] = ordN; }
    }
    for (const sec of sections) {
      if (!sec.id) continue; // 嵌套无 id section 不单独建条目，文本含于父条目（顶层无 id 已硬失败，O330）
      const hMatch = sec.html.match(/<h[234][^>]*>([\s\S]*?)<\/h[234]>/i);
      const secTitle = hMatch ? stripHtmlToText(hMatch[1]) : issueTitle(item);
      let secText = stripHtmlToText(sec.html);
      const ord = ordOf[sectionKey(sec.id)];
      if (ord && CN_ORD[ord - 1]) {
        secText = secText.replace(/^其[一二三四五六七八九十]+\s+/, '其' + CN_ORD[ord - 1] + ' ');
      }
      searchEntries.push({
        type: 'issue-section',
        issueId: String(item.issueNum).padStart(3, '0'),
        viewId: item.panelId, date: item.date, anchorId: sec.id,
        title: secTitle, text: secText,
      });
    }
  }
  for (const extra of extrasData) {
    searchEntries.push({
      type: 'extra', moduleId: extra.key, viewId: `view-${extra.key}`,
      date: '', anchorId: extra.anchors[0] || `view-${extra.key}`,
      title: extra.key, text: stripHtmlToText(extra.html),
    });
  }
  // ---- 2c. 搜索补齐 (a)（[95+ L2]）：合集/一漫/Agent/号外单篇类条目，
  // 从与 collections.json 同一份中间数据（collectionsObj）＋ breaking extra 派生，
  // 不让两个构建步骤各算一遍。anchorId 与 part-17 行 id 同一规则
  // （coll-<栏 key>-<日期>；金句行 key 为 'quote'）。
  const baseEntries = searchEntries.length;
  const COLL_SEC = { quoteColl: 'quote' };
  const collSec = (gkey) => COLL_SEC[gkey] || gkey;
  const collText = (title, sub, ds, syn) =>
    [title, sub || '', cnDate(ds), syn || ''].filter(Boolean).join(' ');
  for (const g of collectionsObj.groups) {
    const sec = collSec(g.key);
    for (const row of g.rows) {
      searchEntries.push({
        type: 'collection', group: g.key, ds: row.ds,
        date: `清赏雅集 · ${g.title}`, anchorId: `coll-${sec}-${row.ds}`,
        title: row.title, text: collText(row.title, row.sub, row.ds),
        moreBtnId: `coll-more-${sec}`,
      });
    }
  }
  for (const row of collectionsObj.anime.rows) {
    searchEntries.push({
      type: 'anime', ds: row.ds, date: '番影留帧', anchorId: `coll-anime-${row.ds}`,
      title: row.title, text: collText(row.title, row.sub, row.ds, row.syn),
    });
  }
  for (const row of collectionsObj.agent.rows) {
    searchEntries.push({
      type: 'agent', ds: row.ds, date: 'Agent 课札', anchorId: `coll-agent-${row.ds}`,
      // R2-O332: tool name must be searchable on the Agent entry.
      title: row.title, text: collText(row.title, row.sub, row.ds, row.tool),
    });
  }
  const breakingExtra = extrasData.find((e) => e.key === 'breaking');
  if (breakingExtra) {
    const artRe = new RegExp('<article\\b[^>]*\\bclass="[^"]*\\bbrk-item(?![-\\w])[^"]*"[^>]*'
      + ID_ATTR_RE_SOURCE + '[^>]*>([\\s\\S]*?)</article>', 'gi');
    let bm;
    while ((bm = artRe.exec(breakingExtra.html)) !== null) {
      const brkId = bm[1] !== undefined ? bm[1] : bm[2];
      const ds = brkPublishedById.get(brkId);
      if (!ds) fail(`搜索索引：号外 ${brkId} 在 updates-manifest 无权威发布时间，拒绝用 slug 事件日冒充发布日`);
      const hMatch = bm[3].match(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/i);
      const brkTitle = hMatch ? stripHtmlToText(hMatch[1]) : brkId;
      searchEntries.push({
        type: 'breaking', ds, date: `号外 · ${ds.slice(5)}`, anchorId: brkId,
        title: brkTitle, text: stripHtmlToText(bm[3]),
      });
    }
  }
  // ---- 2d. 搜索补齐 (b)：Google 全家桶 / Codex 教程页条目。
  // Antigravity 教程由运行时 loadExternalTutorialIndex() 按需抓取，
  // 不进 JSON，避免重复；这两页此前不在索引内，站内搜不到。
  // Google 页按带 id 的 h2 切分（锚点 g{篇}-{序}），Codex 页按
  // 带 id 的 section 切分；moduleId 为目标页文件名，供运行时跳转。
  const TUTORIAL_PAGES = [
    { file: 'tutorial-google.html', label: '教程 · Google 全家桶' },
    { file: 'tutorial-codex.html', label: '教程 · Codex' },
    { file: 'tutorial-muse.html', label: '教程 · Muse', splitTag: 'h3' },
    { file: 'tutorial-six-platforms.html', label: '教程 · 六平台', splitTag: 'h3' },
    { file: 'tutorial-agent-platform.html', label: '教程 · Agent 平台', splitTag: 'h3' },
  ];
  let tutorialEntryCount = 0;
  for (const tp of TUTORIAL_PAGES) {
    const pageHtml = readUtf8(tp.file);
    const mainMatch = pageHtml.match(/<main[\s\S]*?<\/main>/i);
    const mainHtml = mainMatch ? mainMatch[0] : pageHtml;
    const { sections: tutSections, unclosed: tutUnclosed } = scanSections(mainHtml);
    if (tutUnclosed.length > 0) {
      fail(`搜索索引：${tp.file} 有未闭合 <section>：${tutUnclosed.join(', ')}`);
    }
    let pageEntries = 0;
    for (const sec of tutSections) {
      if (!sec.id) continue;
      // 带 id 的 h2 存在时按 h2 切分，否则整 section 一条；
      // 六平台页章节为带 id 的 h3（splitTag），按章切分避免巨型条目。
      const h2Re = new RegExp('<' + (tp.splitTag || 'h2') + '\\b[^>]*>', 'gi');
      const h2s = [];
      let hm;
      while ((hm = h2Re.exec(sec.html)) !== null) {
        const hid = matchIdAttr(hm[0]);
        if (hid) h2s.push({ id: hid, start: hm.index });
      }
      const chunks = h2s.length > 0
        ? [
            ...(tp.splitTag && h2s[0].start > 0
              ? [{ anchorId: sec.id, html: sec.html.slice(0, h2s[0].start) }] : []),
            ...h2s.map((h, i) => ({ anchorId: h.id, html: sec.html.slice(h.start, i + 1 < h2s.length ? h2s[i + 1].start : sec.html.length) })),
          ]
        : [{ anchorId: sec.id, html: sec.html }];
      for (const chunk of chunks) {
        const text = stripHtmlToText(chunk.html);
        if (!text) continue;
        const hMatch = chunk.html.match(/<h[234][^>]*>([\s\S]*?)<\/h[234]>/i);
        searchEntries.push({
          type: 'tutorial', moduleId: tp.file,
          date: tp.label, anchorId: chunk.anchorId,
          title: hMatch ? stripHtmlToText(hMatch[1]) : tp.label,
          text,
        });
        pageEntries++;
      }
    }
    if (pageEntries === 0) fail(`搜索索引：${tp.file} 未解析出任何教程条目，拒绝静默漏收`);
    tutorialEntryCount += pageEntries;
  }
  // ---- 2e. 搜索补齐 (c)：京都动画特刊页。无 <section>，按带 id 的
  // h2（序言/卷/章/结语/附录）切分；复用 tutorial 类型与 moduleId
  // 跳转（运行时按 moduleId+anchorId 打开独立页），label 标明特刊。
  {
    const file = 'kyoani.html';
    const label = '特刊 · 京都动画';
    const pageHtml = readUtf8(file);
    const mainMatch = pageHtml.match(/<main[\s\S]*?<\/main>/i);
    const mainHtml = mainMatch ? mainMatch[0] : pageHtml;
    const h2Re = /<h2\b[^>]*>/gi;
    const h2s = [];
    let hm;
    while ((hm = h2Re.exec(mainHtml)) !== null) {
      const hid = matchIdAttr(hm[0]);
      if (hid) h2s.push({ id: hid, start: hm.index });
    }
    let pageEntries = 0;
    for (let i = 0; i < h2s.length; i++) {
      const chunkHtml = mainHtml.slice(h2s[i].start, i + 1 < h2s.length ? h2s[i + 1].start : mainHtml.length);
      const text = stripHtmlToText(chunkHtml);
      if (!text) continue;
      const hMatch = chunkHtml.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i);
      searchEntries.push({
        type: 'tutorial', moduleId: file,
        date: label, anchorId: h2s[i].id,
        title: hMatch ? stripHtmlToText(hMatch[1]) : label,
        text: '京都动画特刊 京阿尼 ' + text,
      });
      pageEntries++;
    }
    if (pageEntries === 0) fail(`搜索索引：${file} 未解析出任何特刊条目，拒绝静默漏收`);
    tutorialEntryCount += pageEntries;
    console.log(`[SEARCH] ${file} 特刊条目 ${pageEntries} 条`);
  }
  // ---- 2f. 搜索补齐 (d)：哈尔滨猪肉特刊页（2026-12-21 上线）。
  // 与京阿尼同法：按带 id 的 h2 切分，复用 tutorial 类型与 moduleId 跳转。
  {
    const file = 'harbin-pork.html';
    const label = '特刊 · 哈尔滨猪肉';
    const pageHtml = readUtf8(file);
    const mainMatch = pageHtml.match(/<main[\s\S]*?<\/main>/i);
    const mainHtml = mainMatch ? mainMatch[0] : pageHtml;
    const h2Re = /<h2\b[^>]*>/gi;
    const h2s = [];
    let hm;
    while ((hm = h2Re.exec(mainHtml)) !== null) {
      const hid = matchIdAttr(hm[0]);
      if (hid) h2s.push({ id: hid, start: hm.index });
    }
    let pageEntries = 0;
    for (let i = 0; i < h2s.length; i++) {
      const chunkHtml = mainHtml.slice(h2s[i].start, i + 1 < h2s.length ? h2s[i + 1].start : mainHtml.length);
      const text = stripHtmlToText(chunkHtml);
      if (!text) continue;
      const hMatch = chunkHtml.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i);
      searchEntries.push({
        type: 'tutorial', moduleId: file,
        date: label, anchorId: h2s[i].id,
        title: hMatch ? stripHtmlToText(hMatch[1]) : label,
        text: '哈尔滨猪肉特刊 残猪 ' + text,
      });
      pageEntries++;
    }
    if (pageEntries === 0) fail(`搜索索引：${file} 未解析出任何特刊条目，拒绝静默漏收`);
    tutorialEntryCount += pageEntries;
    console.log(`[SEARCH] ${file} 特刊条目 ${pageEntries} 条`);
  }
  // ---- 2f. 搜索补齐 (e)：skills.sh 投毒特刊页（2026-12-22 上线）。
  // 与京阿尼同法：按带 id 的 h2 切分，复用 tutorial 类型与 moduleId 跳转。
  {
    const file = 'skills-sh.html';
    const label = '特刊 · skills.sh投毒';
    const pageHtml = readUtf8(file);
    const mainMatch = pageHtml.match(/<main[\s\S]*?<\/main>/i);
    const mainHtml = mainMatch ? mainMatch[0] : pageHtml;
    const h2Re = /<h2\b[^>]*>/gi;
    const h2s = [];
    let hm;
    while ((hm = h2Re.exec(mainHtml)) !== null) {
      const hid = matchIdAttr(hm[0]);
      if (hid) h2s.push({ id: hid, start: hm.index });
    }
    let pageEntries = 0;
    for (let i = 0; i < h2s.length; i++) {
      const chunkHtml = mainHtml.slice(h2s[i].start, i + 1 < h2s.length ? h2s[i + 1].start : mainHtml.length);
      const text = stripHtmlToText(chunkHtml);
      if (!text) continue;
      const hMatch = chunkHtml.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i);
      searchEntries.push({
        type: 'tutorial', moduleId: file,
        date: label, anchorId: h2s[i].id,
        title: hMatch ? stripHtmlToText(hMatch[1]) : label,
        text: 'skills.sh投毒特刊 LeaderboardCoup ' + text,
      });
      pageEntries++;
    }
    if (pageEntries === 0) fail(`搜索索引：${file} 未解析出任何特刊条目，拒绝静默漏收`);
    tutorialEntryCount += pageEntries;
    console.log(`[SEARCH] ${file} 特刊条目 ${pageEntries} 条`);
  }
  // ---- 2g. 搜索补齐 (f)：DeClaude 特刊页（2026-12-22 上线）。
  // 与京阿尼同法：按带 id 的 h2 切分，复用 tutorial 类型与 moduleId 跳转。
  {
    const file = 'declaude.html';
    const label = '特刊 · DeClaude';
    const pageHtml = readUtf8(file);
    const mainMatch = pageHtml.match(/<main[\s\S]*?<\/main>/i);
    const mainHtml = mainMatch ? mainMatch[0] : pageHtml;
    const h2Re = /<h2\b[^>]*>/gi;
    const h2s = [];
    let hm;
    while ((hm = h2Re.exec(mainHtml)) !== null) {
      const hid = matchIdAttr(hm[0]);
      if (hid) h2s.push({ id: hid, start: hm.index });
    }
    let pageEntries = 0;
    for (let i = 0; i < h2s.length; i++) {
      const chunkHtml = mainHtml.slice(h2s[i].start, i + 1 < h2s.length ? h2s[i + 1].start : mainHtml.length);
      const text = stripHtmlToText(chunkHtml);
      if (!text) continue;
      const hMatch = chunkHtml.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i);
      searchEntries.push({
        type: 'tutorial', moduleId: file,
        date: label, anchorId: h2s[i].id,
        title: hMatch ? stripHtmlToText(hMatch[1]) : label,
        text: 'DeClaude特刊 Anthropic预训练拦截 ' + text,
      });
      pageEntries++;
    }
    if (pageEntries === 0) fail(`搜索索引：${file} 未解析出任何特刊条目，拒绝静默漏收`);
    tutorialEntryCount += pageEntries;
    console.log(`[SEARCH] ${file} 特刊条目 ${pageEntries} 条`);
  }
  // ---- 2h. 搜索补齐 (g)：谷歌黑五清退特刊页（2026-12-22 上线）。
  // 与京阿尼同法：按带 id 的 h2 切分，复用 tutorial 类型与 moduleId 跳转。
  {
    const file = 'google-blackfriday.html';
    const label = '特刊 · 谷歌黑五清退';
    const pageHtml = readUtf8(file);
    const mainMatch = pageHtml.match(/<main[\s\S]*?<\/main>/i);
    const mainHtml = mainMatch ? mainMatch[0] : pageHtml;
    const h2Re = /<h2\b[^>]*>/gi;
    const h2s = [];
    let hm;
    while ((hm = h2Re.exec(mainHtml)) !== null) {
      const hid = matchIdAttr(hm[0]);
      if (hid) h2s.push({ id: hid, start: hm.index });
    }
    let pageEntries = 0;
    for (let i = 0; i < h2s.length; i++) {
      const chunkHtml = mainHtml.slice(h2s[i].start, i + 1 < h2s.length ? h2s[i + 1].start : mainHtml.length);
      const text = stripHtmlToText(chunkHtml);
      if (!text) continue;
      const hMatch = chunkHtml.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i);
      searchEntries.push({
        type: 'tutorial', moduleId: file,
        date: label, anchorId: h2s[i].id,
        title: hMatch ? stripHtmlToText(hMatch[1]) : label,
        text: '谷歌黑五AI Pro清退特刊 Google AI Pro退款 ' + text,
      });
      pageEntries++;
    }
    if (pageEntries === 0) fail(`搜索索引：${file} 未解析出任何特刊条目，拒绝静默漏收`);
    tutorialEntryCount += pageEntries;
    console.log(`[SEARCH] ${file} 特刊条目 ${pageEntries} 条`);
  }
  // 搜索索引瘦身：正文 text 每条截断至 1500 字（按 Unicode 码点计，
  // 与 site_quality.py 的 [:1500] 同口径），标题与锚点/跳转字段
  // （title/anchorId/viewId/moduleId 等）原样保留。全文索引曾达
  // 6.04MB，push-files 单批 413；截断后须 <3.9MB，下方硬校验。
  const SEARCH_TEXT_MAX_CHARS = 580; // 2026-12-26: 600->580, index hit 3.91MB push cap at 056
  const SEARCH_INDEX_MAX_BYTES = 3_900_000;
  for (const entry of searchEntries) {
    const chars = [...entry.text];
    if (chars.length > SEARCH_TEXT_MAX_CHARS) {
      entry.text = chars.slice(0, SEARCH_TEXT_MAX_CHARS).join('');
    }
  }
  const searchIndexObj = { buildVersion, deployMode, totalEntries: searchEntries.length, entries: searchEntries };
  // [2026-12-26 拆索引] 整文件 3.84MB 贴近 push 单批安全线，拆为
  // data/search/*.json 分片 + search-index.json 清单。分片键按条目
  // 来源：期按月、合集/号外/extra 一片、教程按页、特刊一片。
  // 每条带 _seq 原序号，前端合并后按序排序，与拆分前逐条一致。
  const SEARCH_SPECIAL_PAGES = new Set(['kyoani.html', 'harbin-pork.html',
    'skills-sh.html', 'declaude.html', 'google-blackfriday.html']);
  const searchShardKey = (e) => {
    if (e.type === 'issue' || e.type === 'issue-section') {
      return 'issues-' + String(e.date).slice(0, 7);
    }
    if (e.type === 'tutorial') {
      return SEARCH_SPECIAL_PAGES.has(e.moduleId)
        ? 'specials' : String(e.moduleId).replace(/\.html$/, '');
    }
    return 'collections';
  };
  // 期条目原序并非按月连续（11-21 起、12 月、再回 11-01），故每条
  // 带 _seq 原序号，前端合并后按 _seq 排序，顺序与拆分前逐条一致。
  const searchShards = [];
  const shardByKey = new Map();
  searchEntries.forEach((entry, seq) => {
    const key = searchShardKey(entry);
    if (!shardByKey.has(key)) {
      const sh = { key, entries: [] };
      shardByKey.set(key, sh);
      searchShards.push(sh);
    }
    shardByKey.get(key).entries.push({ ...entry, _seq: seq });
  });
  const searchShardOutputs = searchShards.map((sh) => {
    const content = JSON.stringify({ buildVersion, shard: sh.key,
      totalEntries: sh.entries.length, entries: sh.entries }) + '\n';
    const bytes = Buffer.byteLength(content, 'utf8');
    if (bytes >= SEARCH_INDEX_MAX_BYTES) {
      fail(`搜索索引分片 ${sh.key} ${bytes} 字节，达到/超过 ${SEARCH_INDEX_MAX_BYTES} 字节上限（push-files 单批安全线），请再拆分片或调低 SEARCH_TEXT_MAX_CHARS`);
    }
    return { rel: `data/search/${sh.key}.json`, content,
             totalEntries: sh.entries.length, bytes };
  });
  const searchIndexJson = JSON.stringify({ buildVersion, deployMode,
    totalEntries: searchEntries.length,
    shards: searchShardOutputs.map((o) => ({ file: o.rel,
      totalEntries: o.totalEntries, bytes: o.bytes })) }) + '\n';
  const searchIndexBytes = Buffer.byteLength(searchIndexJson, 'utf8');
  console.log(`[SEARCH] search-index.json 清单 ${searchIndexBytes} 字节 + ${searchShardOutputs.length} 分片共 ${searchShardOutputs.reduce((a, o) => a + o.bytes, 0)} 字节（单片上限 ${SEARCH_INDEX_MAX_BYTES}，正文每条 ≤${SEARCH_TEXT_MAX_CHARS} 字）：`
    + searchShardOutputs.map((o) => `${o.rel}=${o.bytes}B/${o.totalEntries}条`).join(' '));
  if (totalStrays > 0) {
    console.log(`[WARN] 搜索索引切分：共遇到 ${totalStrays} 处游离 </section>（历史遗留，已忽略，未截断任何条目）`);
  }
  console.log(`[SEARCH] 索引 ${searchIndexObj.totalEntries} 条（基础 ${baseEntries} 条＋合集/一漫/Agent/号外单篇 ${searchIndexObj.totalEntries - baseEntries - tutorialEntryCount} 条＋教程页 ${tutorialEntryCount} 条）`);

  // ---- 1c. issues-manifest.json（纯业务导航与锚点映射，不含文件 MD5）----
  const issuesManifest = {
    buildVersion, deployMode,
    totalIssues: issuesData.length,
    issues: issuesData.map((it) => ({
      issueId: String(it.issueNum).padStart(3, '0'),
      viewId: it.panelId, date: it.date, title: issueTitle(it),
      cutoffLabel: it.cutoffLabel,
      ...(it.contentModifiedAt ? { contentModifiedAt: it.contentModifiedAt } : {}),
      sourcePath: it.file, anchors: it.anchors, keys: keysByDate[it.date] || [],
      /* R2-O109: fragment content hash; the loader verifies the
         fetched fragment against this same-build manifest record,
         so a stale same-id fragment cannot enter a new homepage. */
      sha256: sha256(it.html),
    })),
    extras: extrasData.map((e) => ({ moduleId: e.key, sourcePath: e.file, anchors: e.anchors, sha256: sha256(e.html) })),
  };
  // 断言（任务第 4 条）：collections.json 的 totalIssues 与 issues-manifest.json 一致、
  // buildVersion 在 collections.json / search-index.json / issues-manifest.json 三文件一致。
  if (collectionsObj.totalIssues !== issuesManifest.totalIssues) fail('预生成合集：collections.json totalIssues 与 issues-manifest.json 不一致');
  if (collectionsObj.buildVersion !== buildVersion || searchIndexObj.buildVersion !== buildVersion || issuesManifest.buildVersion !== buildVersion) {
    fail('构建版本不一致：collections.json / search-index.json / issues-manifest.json 的 buildVersion 必须相同');
  }

  // ---- 3. 组装 index.html ----
  // [95+ L2] 首屏只内联最新一期；其余 33 期按需加载（ensurePanel 取 data/issues/NNN.html）。
  // monolith 模式保持整站内联（单文件离线包）。
  const latestIssues = issuesData.filter((i) => i.panelId === 'view-latest');
  if (latestIssues.length !== 1) fail(`首屏内联：view-latest 必须恰好 1 期，实得 ${latestIssues.length} 期`);
  const issuesContent = IS_MONOLITH
    ? issuesData.map((i) => i.html).join('')
    : latestIssues.map((i) => i.html).join('');
  // [95+ P3-D1 §2.2] split-static 下 breaking/about 只留占位 div（按需加载由 I1 实现）；
  // 其余 5 个 extras 继续内联；monolith 分支全量内联不动。占位 div 的缩进与壳内原 view 开标签一致。
  const LAZY_EXTRAS = {
    breaking: '      <div id="view-breaking" role="tabpanel" aria-labelledby="tab-breaking" hidden data-lazy-src="./data/extras/breaking.html"></div>\n',
    about: '            <div id="view-about" role="tabpanel" aria-labelledby="tab-about" hidden data-lazy-src="./data/extras/about.html"></div>\n',
  };
  const issueNoByDate = {};
  const dateByIssueNo = {};
  const seenIssueNos = new Set();
  for (const it of issuesData) {
    const n = Number(it.issueNum);
    if (!Number.isInteger(n) || n <= 0) {
      fail(`往期期号：期次 ${it.date}（${it.file}）issueNum 不合法：${it.issueNum}`);
    }
    const padded = String(n).padStart(3, '0');
    if (seenIssueNos.has(padded)) fail(`往期期号：issueNum 重复：${padded}`);
    seenIssueNos.add(padded);
    issueNoByDate[it.date] = padded;
    dateByIssueNo[padded] = it.date;
  }

  // ---- 口播音频清单（data/audio-manifest.json）----
  // 零 CDN 门禁：仅允许仓内相对路径，禁止外链与目录穿越；
  // 未来新增一期只需在 data/audio-manifest.json 的 episodes 中补一条（date/title 可省略，自动由 extract-manifest 补齐）。
  const buildAudioRuntimeManifest = () => {
    const fp = path.join(ROOT, 'data/audio-manifest.json');
    if (!fs.existsSync(fp)) {
      return { count: 0, rangeLabel: '', latestDate: '', byDate: {} };
    }
    const raw = JSON.parse(fs.readFileSync(fp, 'utf8'));
    const episodes = raw && typeof raw === 'object' && raw.episodes && typeof raw.episodes === 'object'
      ? raw.episodes : {};
    const byDate = {};
    const nums = [];
    for (const [rawKey, entry] of Object.entries(episodes)) {
      if (!entry || typeof entry !== 'object') continue;
      const issueId = String(rawKey).padStart(3, '0');
      const issueDate = dateByIssueNo[issueId];
      if (!issueDate) {
        fail(`口播清单：期号 ${issueId} 在 build-meta/extract-manifest.json 中不存在`);
      }
      if (entry.date && entry.date !== issueDate) {
        fail(`口播清单：期号 ${issueId} 的 date=${entry.date} 与 extract-manifest 的 ${issueDate} 不一致`);
      }
      const src = typeof entry.src === 'string' ? entry.src.trim() : '';
      if (!src) fail(`口播清单：期号 ${issueId} 缺少 src`);
      if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|\/)/i.test(src) || src.includes('..')) {
        fail(`口播清单：期号 ${issueId} 的 src 必须是仓内相对路径（零 CDN 门禁），实得：${src}`);
      }
      byDate[issueDate] = {
        issueId,
        date: issueDate,
        src,
        title: (typeof entry.title === 'string' && entry.title.trim())
          ? entry.title.trim()
          : `第 ${issueId} 期 · 晨间口播`,
        ...(typeof entry.duration === 'number' && entry.duration > 0 ? { duration: entry.duration } : {}),
        ...(typeof entry.note === 'string' && entry.note.trim() ? { note: entry.note.trim() } : {}),
      };
      nums.push(Number(issueId));
    }
    nums.sort((a, b) => a - b);
    const runs = [];
    for (const n of nums) {
      if (runs.length === 0 || n !== runs[runs.length - 1][1] + 1) {
        runs.push([n, n]);
      } else {
        runs[runs.length - 1][1] = n;
      }
    }
    const pad3 = (n) => String(n).padStart(3, '0');
    const rangeLabel = runs.map(([a, b]) => (a === b ? pad3(a) : `${pad3(a)}–${pad3(b)}`)).join('、');
    const latestDate = nums.length > 0 ? dateByIssueNo[pad3(nums[nums.length - 1])] : '';
    return { count: nums.length, rangeLabel, latestDate, byDate };
  };
  const audioManifestRuntime = buildAudioRuntimeManifest();

  const injectArchiveIssueNumbers = (html) => {
    let injected = 0;
    const out = html.replace(
      /(<button\b[^>]*\bclass="[^"]*\barch-item\b[^"]*"[^>]*\bdata-open-date="([^"]+)"[^>]*>)([\s\S]*?)(<\/button>)/gi,
      (full, openTag, ds, inner, closeTag) => {
        const no = issueNoByDate[ds];
        if (!no) fail(`往期期号：归档条目 ${ds} 在 extract-manifest 中找不到对应 issueNum`);
        injected += 1;
        if (/\bclass="[^"]*\barch-no\b[^"]*"/i.test(inner)) return full;
        const badge = `<span class="arch-no">第 ${no} 期</span>`;
        if (/<span\b[^>]*\bclass="[^"]*\bgo\b[^"]*"[^>]*>/i.test(inner)) {
          return openTag + inner.replace(/([ \t]*)(<span\b[^>]*\bclass="[^"]*\bgo\b[^"]*"[^>]*>)/i, `$1${badge}\n$1$2`) + closeTag;
        }
        return openTag + inner + badge + closeTag;
      }
    );
    if (injected !== issuesData.length) {
      fail(`往期期号：注入条数 ${injected} 与期数清单 ${issuesData.length} 不一致`);
    }
    return out;
  };

  let extrasContent = '';
  for (const seg of manifest.extrasAssembly) {
    if (seg.type === 'view') {
      if (!IS_MONOLITH && Object.prototype.hasOwnProperty.call(LAZY_EXTRAS, seg.key)) {
        extrasContent += LAZY_EXTRAS[seg.key];
      } else if (seg.key === 'archive') {
        extrasContent += injectArchiveIssueNumbers(extrasByKey[seg.key].html);
      } else {
        extrasContent += extrasByKey[seg.key].html;
      }
    } else {
      extrasContent += seg.lines.join('\n') + '\n';
    }
  }

  const cssLines = (content) => {
    const ls = content.split('\n');
    if (ls.length > 0 && ls[ls.length - 1] === '') ls.pop();
    return ls;
  };
  const styles = manifest.styles;
  let stylesContent;
  if (IS_MONOLITH) {
    // 原样重建两块 <style>（首尾标签取自 manifest 记录的原文）
    const rebuildStyle = (st, css) => [st.openTagLine, ...cssLines(css), st.closeTagLine].join('\n');
    stylesContent = rebuildStyle(styles[0], mainCss) + '\n' + rebuildStyle(styles[1], flcalcCss);
  } else {
    const links = [];
    if (themesCss) links.push(`<link rel="stylesheet" href="./assets/css/themes.css?v=${sha256(themesCss).slice(0, 8)}">`);
    links.push(`<link rel="stylesheet" href="./assets/css/main.css?v=${sha256(mainCss).slice(0, 8)}">`);
    links.push(`<link rel="stylesheet" href="./assets/css/flcalc.css?v=${sha256(flcalcCss).slice(0, 8)}">`);
    stylesContent = links.join('\n');
  }

  const safeJson = (v) => JSON.stringify(v).replace(/</g, '\\u003c');
  let scriptsContent;
  if (IS_MONOLITH) {
    const inlineData = `<script>\nwindow.__MONOLITH_MODE__ = true;\nwindow.__BUILD_VERSION__ = ${JSON.stringify(buildVersion)};\nwindow.__ISSUE_CUTOFF_LABELS__ = ${safeJson(cutoffByDate)};\nwindow.__ISSUE_NO_BY_DATE__ = ${safeJson(issueNoByDate)};\nwindow.__AUDIO_MANIFEST__ = ${safeJson(audioManifestRuntime)};\nwindow.__INLINE_MANIFEST__ = ${JSON.stringify(issuesManifest)};\nwindow.__INLINE_SEARCH_INDEX__ = ${JSON.stringify(searchIndexObj)};\nwindow.__COLLECTIONS_DATA__ = ${safeJson(collectionsObj)};\n</script>`;
    const blocks = parts.map((p) => [p.openTagLine, ...cssLines(p.js), p.closeTagLine].join('\n'));
    let rebuilt = '';
    for (let idx = 0; idx < blocks.length; idx++) {
      rebuilt += blocks[idx];
      if (idx + 1 < blocks.length) {
        // 块间间隔行原文逐行拼回（可能含空格，不可只按行数补换行）。
        rebuilt += '\n';
        for (const g of (parts[idx].gapAfterLines || [])) rebuilt += g + '\n';
      }
    }
    scriptsContent = inlineData + '\n' + rebuilt;
  } else {
    // R2-O015：日期到 cutoffLabel 小映射内联进 index，part-13/part-16 同步
    // 可读、免多一次 fetch；权威源为 extract-manifest，构建已强校验齐全。
    const bootstrap = `<script>\nwindow.__MONOLITH_MODE__ = false;\nwindow.__BUILD_VERSION__ = ${JSON.stringify(buildVersion)};\nwindow.__ISSUE_CUTOFF_LABELS__ = ${safeJson(cutoffByDate)};\nwindow.__ISSUE_NO_BY_DATE__ = ${safeJson(issueNoByDate)};\nwindow.__AUDIO_MANIFEST__ = ${safeJson(audioManifestRuntime)};\n</script>`;
    const srcTags = [
      `<script src="./assets/js/app.js?v=${appHash}" defer></script>`,
      `<script src="./assets/js/search.js?v=${searchHash}" defer></script>`,
    ];
    scriptsContent = [bootstrap, ...srcTags].join('\n');
  }

  let compiledHtml = templateHtml;
  compiledHtml = replaceInline(compiledHtml, '{{BUILD_VERSION}}', buildVersion, '版本号');
  compiledHtml = replaceInline(compiledHtml, '{{DEPLOY_MODE}}', deployMode, '部署模式');
  compiledHtml = replaceSlotLine(compiledHtml, '<!-- {{ISSUES_SLOT}} -->', issuesContent, '期数槽');
  compiledHtml = replaceSlotLine(compiledHtml, '<!-- {{EXTRAS_SLOT}} -->', extrasContent, '常青模块槽');
  compiledHtml = replaceSlotLine(compiledHtml, '<!-- {{STYLES_SLOT}} -->', stylesContent, '样式槽');
  compiledHtml = replaceSlotLine(compiledHtml, '<!-- {{SCRIPTS_SLOT}} -->', scriptsContent, '脚本槽');
  // update-notice.js 版本参数（与 main.css/app.js 同口径 sha256 前 8 位）：
  // 模板里只写裸路径，构建时盖戳，避免浏览器缓存旧提醒脚本（O-092~094）。
  // 独立页（buffett/nvidia/specials/tutorial）引用处同一戳由本构建统一重盖，
  // 与 index 同批经唯一临时目录提交（R2-O028/O304：校验前不直写＋
  // 提交失败回滚），不再校验前直写。
  const updateNoticeHash = sha256(readUtf8('assets/js/update-notice.js')).slice(0, 8);
  const updateNoticeTag = 'src="assets/js/update-notice.js"';
  if (compiledHtml.split(updateNoticeTag).length !== 2) {
    fail('模板中 update-notice.js 引用必须恰好出现 1 次（裸路径，版本戳由构建盖）');
  }
  compiledHtml = compiledHtml.replace(updateNoticeTag,
    `src="assets/js/update-notice.js?v=${updateNoticeHash}"`);
  for (const page of ['buffett.html','nvidia.html','maeda.html','huining.html','kyoani.html','harbin-pork.html','skills-sh.html','declaude.html','google-blackfriday.html','specials.html','tutorial-antigravity.html','tutorial-codex.html', 'tutorial-google.html', 'tutorial-muse.html', 'tutorial-six-platforms.html', 'tutorial-agent-platform.html']) {
    const fp = path.join(ROOT, page);
    if (!fs.existsSync(fp)) continue;
    const txt = fs.readFileSync(fp, 'utf8');
    const re = /update-notice\.js\?v=[a-f0-9]+/g;
    if ((txt.match(re) || []).length !== 1) fail(page + ' update-notice 版本戳必须恰好 1 处');
    const next = txt.replace(re, 'update-notice.js?v=' + updateNoticeHash);
    if (next !== txt) pendingWrites.push({ rel: page, content: next });
  }
  // D037-109: shared standalone js/css carry content-hash stamps
  // on all six standalone pages (404 uses absolute paths), same
  // pendingWrites commit; normalizeStandaloneForHash keeps the
  // build deterministic across re-stamps.
  const standaloneHashes = {
    js: sha256(readUtf8('assets/js/standalone-edition.js')).slice(0, 8),
    css: sha256(readUtf8('assets/css/standalone-edition.css')).slice(0, 8),
  };
  for (const page of ['buffett.html','nvidia.html','maeda.html','huining.html','kyoani.html','harbin-pork.html','skills-sh.html','declaude.html','google-blackfriday.html','specials.html',
      'tutorial-antigravity.html','tutorial-codex.html', 'tutorial-google.html', 'tutorial-muse.html', 'tutorial-six-platforms.html', 'tutorial-agent-platform.html','anime-archive.html','404.html']) {
    const fp = path.join(ROOT, page);
    if (!fs.existsSync(fp)) continue;
    let txt = fs.readFileSync(fp, 'utf8');
    const prior = pendingWrites.findIndex((w) => w.rel === page);
    if (prior >= 0) txt = pendingWrites[prior].content;
    let next = txt;
    for (const ext of ['js', 'css']) {
      const re = new RegExp('standalone-edition\\.' + ext + '(\\?v=[a-f0-9]+)?', 'g');
      if ((next.match(re) || []).length !== 1) {
        fail(page + ' standalone-edition.' + ext + ' 引用必须恰好 1 处');
      }
      next = next.replace(re,
        'standalone-edition.' + ext + '?v=' + standaloneHashes[ext]);
    }
    if (next !== txt) {
      if (prior >= 0) pendingWrites[prior].content = next;
      else pendingWrites.push({ rel: page, content: next });
    }
  }
  // D11：替换后不得残留任何 {{...}} 占位符。
  if (compiledHtml.includes('{{')) {
    const m = compiledHtml.match(/{{[^}]{0,40}}/);
    fail(`模板替换后仍残留占位符：${m ? m[0] : '{{...}}'}`);
  }

  const globalIdsCheck = extractIds(compiledHtml);
  if (globalIdsCheck.duplicates.length > 0) {
    throw new Error(`[BUILD ERROR] 编译后 index.html 存在跨模块重复锚点 ID: ${globalIdsCheck.duplicates.join(', ')}`);
  }

  // [95+ P3-D1 §2.2] split-static 构建断言：breaking/about 本体已出壳，只留占位 div。
  // 断言失败则构建失败（fail 退出码 1）。monolith 分支全量内联，不适用此断言。
  if (!IS_MONOLITH) {
    if (compiledHtml.includes('id="breaking-list"')) fail('拆分断言失败：split-static 的 index.html 仍含 id="breaking-list"（号外本体未出壳）');
    if (compiledHtml.includes('class="gallery-filter"')) fail('拆分断言失败：split-static 的 index.html 仍含 class="gallery-filter"（关于本体未出壳）');
    if (!compiledHtml.includes('data-lazy-src="./data/extras/breaking.html"')) fail('拆分断言失败：split-static 的 index.html 缺少 view-breaking 占位 div 的 data-lazy-src');
    if (!compiledHtml.includes('data-lazy-src="./data/extras/about.html"')) fail('拆分断言失败：split-static 的 index.html 缺少 view-about 占位 div 的 data-lazy-src');
  }

  // ---- 4. 三 feed（D7/D8/D9：主 feed 只收日报，号外/特刊独立）----
  if (!rssMeta) {
    fail('缺少 data/rss-meta.json：无法原样复用旧 feed（人工摘要不可再生）。extract-source.mjs 已归档至 scripts/legacy/ 且带硬 Guard 拒绝运行，请从 Git 历史/备份恢复该文件，勿运行归档脚本，或手工补入 data/rss-meta.json。');
  }
  function makeFeedItem({ title, link, guid, isPermaLink, pubDate, description }) {
    // pubDate 为 null 时整行省略：仅日级精度条目（precision:'date'）
    // 允许，守 R2-O308 不补 T00:00 伪造午夜；日报与完整时刻条目
    // 在下方逐项断言 pubDate 必备。
    const pubLine = pubDate ? `\n      <pubDate>${escapeXml(pubDate)}</pubDate>` : '';
    return `    <item>\n      <title>${escapeXml(title)}</title>\n      <link>${escapeXml(link)}</link>\n      <guid isPermaLink="${isPermaLink ? 'true' : 'false'}">${escapeXml(guid)}</guid>${pubLine}\n      <description>${escapeXml(description)}</description>\n    </item>`;
  }
  function makeFeedXml({ title, link, description, language }, items) {
    return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0">\n  <channel>\n    <title>${escapeXml(title)}</title>\n    <link>${escapeXml(link)}</link>\n    <description>${escapeXml(description)}</description>\n    <language>${escapeXml(language)}</language>\n    <lastBuildDate>${rfc2822Now()}</lastBuildDate>\n${items.map((it) => makeFeedItem(it)).join('\n')}\n  </channel>\n</rss>\n`;
  }
  function cnDate(dateStr) {
    const [y, mo, d] = dateStr.split('-').map(Number);
    return `${y}年${mo}月${d}日`;
  }
  let feedOrder = [...rssMeta.order];
  // R2-O141：结构化字段是 feed 唯一事实来源，全部条目统一经
  // makeFeedItem 序列化；存量 raw 仅作迁移等价断言，改了结构化
  // 字段却没同步 raw（或反之）直接硬失败，杜绝双重事实来源分叉。
  const feedItems = new Map(Object.entries(rssMeta.items).map(([link, item]) => {
    const generated = makeFeedItem(item);
    if (item.raw !== undefined && item.raw !== generated) {
      fail(`data/rss-meta.json 条目 raw 与结构化字段序列化不一致（请改结构化字段并同步 raw）：${link}`);
    }
    return [link, { ...item, raw: generated }];
  }));
  // feedOrder 与 feedItems 必须一一对应，缺项/多项/重复直接失败（O-578/O-579）。
  {
    const seenLinks = new Set();
    for (const l of feedOrder) {
      if (seenLinks.has(l)) fail(`data/rss-meta.json order 中链接重复：${l}`);
      seenLinks.add(l);
      if (!feedItems.has(l)) fail(`data/rss-meta.json order 含 items 中不存在的链接：${l}`);
    }
    for (const l of feedItems.keys()) {
      if (!seenLinks.has(l)) fail(`data/rss-meta.json items 含 order 中不存在的链接（不会输出）：${l}`);
    }
    // 三 feed 分工：主 feed 只收日报，号外（#brk-）一律走
    // extra-feed.xml；rss-meta 再混入号外直接硬失败，防回归。
    for (const l of feedOrder) {
      if (l.includes('#brk-')) {
        fail(`data/rss-meta.json 含号外条目（主 feed 只收日报，号外走 extra-feed.xml）：${l}`);
      }
    }
  }
  let newIssueCount = 0;
  const newIssueLinks = [];
  const newIssues = issuesData
    .filter((it) => !feedItems.has(`${SITE_BASE_URL}#${it.date}`))
    .sort((a, b) => (a.date < b.date ? 1 : -1)); // 新期按日期倒序置顶（与合并脚本惯例一致）
  for (const it of newIssues) {
    const pending = (rssMeta.pending || {})[it.date];
    if (!pending || !pending.description) {
      fail(`新期 ${it.date} 缺少 feed 摘要：请在 data/rss-meta.json 的 pending["${it.date}"] 中补入 description（人工摘要），构建拒绝用正文截断代替。`);
    }
    const link = `${SITE_BASE_URL}#${it.date}`;
    // R2-O313: derive from the authoritative cutoffByDate map, never
    // hardcode 11:00. A time-shaped cutoffLabel is the data-cutoff
    // convention (not the real publish time; channel description
    // says so). Historical backfill / after-the-fact issues have no
    // same-day cutoff, so pending.pubDate must carry the real
    // go-live moment; fabricating one is a hard failure.
    const cutoffLabel = cutoffByDate[it.date];
    let pubDate = pending.pubDate;
    if (!pubDate) {
      const cm = typeof cutoffLabel === 'string'
        && cutoffLabel.match(/^(\d{1,2}):(\d{2})$/);
      if (!cm) {
        fail(`新期 ${it.date} 的 cutoffLabel 为「${cutoffLabel}」（无当日截稿时刻），必须在 data/rss-meta.json 的 pending["${it.date}"] 中填入真实上线时刻 pubDate，构建拒绝伪造截稿时刻。`);
      }
      pubDate = rfc2822(it.date, `${cm[1].padStart(2, '0')}:${cm[2]}:00`);
    }
    assertValidRfc2822Plus0800(pubDate, link);
    const item = {
      title: `雨梦 · 朝间读物 · ${cnDate(it.date)}`,
      link, guid: link, isPermaLink: true,
      pubDate,
      description: pending.description,
    };
    feedItems.set(link, { ...item, raw: makeFeedItem(item) });
    newIssueLinks.push(link);
    newIssueCount++;
  }
  // newIssues 已按日期倒序，整段置顶；逐个 unshift 会把多期补刊顺序反转（O-570）。
  feedOrder = [...newIssueLinks, ...feedOrder];
  // 号外不再并入主 feed（走 extra-feed.xml，见 4b）；rss-extras-meta
  // 仅作存量号外人工摘要的优先来源，在 4b 与派生条目逐字段核对。
  let rssExtrasMeta = [];
  if (fs.existsSync(path.join(ROOT, 'data/rss-extras-meta.json'))) {
    rssExtrasMeta = readJson('data/rss-extras-meta.json');
  }
  // R2-O314: validate every item (stock included) before sorting;
  // the comparator only ever sees validated timestamps.
  const pubMsByLink = new Map(feedOrder.map((l) => [
    l, assertValidRfc2822Plus0800(feedItems.get(l).pubDate, l)]));
  // 全表按 pubDate 倒序稳定排序（同刻保持原相对序），纠正历史错位（O-617）。
  feedOrder = feedOrder
    .map((l, i) => [l, i])
    .sort((x, y) => (pubMsByLink.get(y[0]) - pubMsByLink.get(x[0])) || (x[1] - y[1]))
    .map(([l]) => l);
  // RSS pubDate 口径标注（R2-O313）：各期取当期 cutoffLabel 数据截止
  // 时刻、不是实际发布时间（实际发布于审校后的午后）；pending.pubDate
  // 填真实上线时刻的期次除外。2026-11-01 至 11-09 早期归档条目沿用
  // 初始录入时刻（11-08 已按 17:00 截稿口径更正），不伪造新时刻。
  const channelDescription = rssMeta.channel.description
    + '各期 pubDate 取当期数据截止时刻口径，并非实际发布时间，实际发布于审校后的午后；2026-11-01 至 11-09 早期归档条目沿用初始录入时刻。';
  if (feedOrder.length !== issuesData.length) {
    fail(`主 feed 条数 ${feedOrder.length} 与日报期数 ${issuesData.length} 不一致（主 feed 只收日报）`);
  }
  const feedXml = makeFeedXml(
    { ...rssMeta.channel, description: channelDescription },
    feedOrder.map((l) => feedItems.get(l)));

  // ---- 4b. extra-feed.xml / specials-feed.xml ----
  // 条目、标题、链接、发布时间一律取 updatesItems（已由
  // deriveUpdatesManifest 从 breaking.html / specials.html 卡片派生
  // 并按 publishedAt 倒序），此处不另算一份，避免两处口径分叉。
  // description：号外取正文首个实质段落（跳过更新注/事件日期行），
  // rss-extras-meta 存量人工摘要优先；特刊/教程取卡片
  // special-card-desc。任一缺失硬失败，不静默漏收。
  const isoToRfc2822Beijing = (iso, label) => {
    const ms = Date.parse(iso);
    if (Number.isNaN(ms)) fail(`feed：${label} 的 publishedAt 解析失败：${iso}`);
    const d = new Date(ms + 8 * 3600000);
    const pad = (n) => String(n).padStart(2, '0');
    return rfc2822(
      `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`,
      `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`);
  };
  const brkDescById = new Map();
  for (const m of readUtf8('data/extras/breaking.html')
    .matchAll(/<article class="brk-item" id="(brk-[^"]+)">([\s\S]*?)<\/article>/g)) {
    if (brkDescById.has(m[1])) fail(`extra-feed：号外 id 重复：${m[1]}`);
    const paras = [...m[2].matchAll(/<p class="brk-body">([\s\S]*?)<\/p>/g)]
      .map((x) => stripHtmlToText(x[1]))
      .filter((t) => t && !t.startsWith('更新注') && !t.startsWith('事件日期'));
    if (!paras.length) fail(`extra-feed：号外 ${m[1]} 正文无可用 description 段落`);
    brkDescById.set(m[1], paras[0]);
  }
  const extraUpdates = updatesItems.filter((i) => i.type === 'extra');
  const extraFeedItems = extraUpdates.map((u) => {
    const description = brkDescById.get(u.id);
    if (!description) fail(`extra-feed：号外 ${u.id} 在 breaking.html 无正文段落`);
    // 日级精度（precision:'date'）不填 pubDate：真实发布时刻未知，
    // 不补午夜、也不拿事件判定时刻冒充发布时间（R2-O308）。
    const pubDate = u.precision === 'date'
      ? null : isoToRfc2822Beijing(u.publishedAt, u.id);
    if (pubDate) assertValidRfc2822Plus0800(pubDate, u.url);
    return {
      title: `号外｜${u.title}`, link: u.url, guid: u.url, isPermaLink: true,
      pubDate,
      description: u.precision === 'date'
        ? `${description}（本条发布时间仅知日期 ${u.publishedAt}，为日级精度，故不填 pubDate 时刻。）`
        : description,
    };
  });
  // rss-extras-meta 存量条目必须能在派生号外中找到且逐字段一致，
  // 一致才以其人工摘要覆盖正文首段；找不到或不一致硬失败，
  // 严禁静默吞掉号外更正（原 R2-O142 口径，迁移至 extra feed）。
  for (const ext of rssExtrasMeta) {
    const idx = extraFeedItems.findIndex((it) => it.link === ext.link);
    if (idx < 0) {
      fail(`rss-extras-meta 条目在 breaking.html 派生号外中不存在：${ext.link}`);
    }
    const cur = extraFeedItems[idx];
    for (const f of ['title', 'pubDate', 'guid', 'isPermaLink']) {
      if (cur[f] !== ext[f]) {
        fail(`号外 feed 存量条目字段不一致（${f}）：${ext.link}；请同步 breaking.html 与 data/rss-extras-meta.json`);
      }
    }
    extraFeedItems[idx] = { ...cur, description: ext.description };
  }
  if (extraFeedItems.length !== brkDescById.size) {
    fail(`extra-feed 条数 ${extraFeedItems.length} 与 breaking.html 号外数 ${brkDescById.size} 不一致`);
  }
  const extraFeedXml = makeFeedXml({
    title: '雨梦 · 朝间读物 · 号外',
    link: SITE_BASE_URL,
    description: '《雨梦 · 朝间读物》号外：重大突发事件的不定期快讯，只收号外，日报见 feed.xml、特刊与教程见 specials-feed.xml。各条 pubDate 为号外实际发布时间（北京时间）；个别早期条目发布时间仅知日期（日级精度），不填 pubDate 时刻并在摘要中注明。',
    language: rssMeta.channel.language,
  }, extraFeedItems);

  const specialDescByHref = new Map();
  for (const m of readUtf8('specials.html')
    .matchAll(/<a class="special-card" href="([^"]+\.html)">([\s\S]*?)<\/a>/g)) {
    if (specialDescByHref.has(m[1])) fail(`specials-feed：specials.html 卡片 href 重复：${m[1]}`);
    const descM = m[2].match(/<p class="special-card-desc">([\s\S]*?)<\/p>/);
    if (!descM || !stripHtmlToText(descM[1])) {
      fail(`specials-feed：specials.html 卡片 ${m[1]} 缺 special-card-desc`);
    }
    specialDescByHref.set(m[1], stripHtmlToText(descM[1]));
  }
  const specialUpdates = updatesItems
    .filter((i) => i.type === 'special' || i.type === 'tutorial');
  const specialsFeedItems = specialUpdates.map((u) => {
    const href = u.url.slice(SITE_BASE_URL.length);
    const description = specialDescByHref.get(href);
    if (!description) fail(`specials-feed：${u.id}（${href}）在 specials.html 无卡片摘要`);
    if (u.precision === 'date') {
      fail(`specials-feed：${u.id} 发布时间为日级精度，无 pubDate 时刻口径，须先定口径再入 feed`);
    }
    const pubDate = isoToRfc2822Beijing(u.publishedAt, u.id);
    assertValidRfc2822Plus0800(pubDate, u.url);
    return {
      title: u.title, link: u.url, guid: u.url, isPermaLink: true,
      pubDate, description,
    };
  });
  if (specialsFeedItems.length !== specialDescByHref.size) {
    fail(`specials-feed 条数 ${specialsFeedItems.length} 与 specials.html 卡片数 ${specialDescByHref.size} 不一致`);
  }
  const specialsFeedXml = makeFeedXml({
    title: '雨梦 · 朝间读物 · 特刊与教程',
    link: `${SITE_BASE_URL}specials.html`,
    description: '《雨梦 · 朝间读物》特刊与教程：specials.html 三栏（人物、事件、教程）的独立长文，只收特刊与教程，日报见 feed.xml、号外见 extra-feed.xml。各条 pubDate 为首发时间（北京时间），后续更新见各篇页面标注。',
    language: rssMeta.channel.language,
  }, specialsFeedItems);

  // ---- 5b. updates-manifest.json 已在搜索段前派生（R2-O333）----

  // ---- 5. sitemap.xml（首页 lastmod 见 R2-O191；含五个独立页）----
  if (!fs.existsSync(path.join(ROOT, 'data/sitemap-meta.json'))) {
    fail('缺少 data/sitemap-meta.json：extract-source.mjs 已归档至 scripts/legacy/ 且带硬 Guard 拒绝运行，请从 Git 历史/备份恢复该文件，勿运行归档脚本。');
  }
  const sitemapMeta = readJson('data/sitemap-meta.json');
  const latestIssueDate = issuesData.map((i) => i.date).sort().at(-1);
  const smRaw = (loc, lastmod, changefreq, priority) =>
    `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>\n  </url>`;
  // R2-O022/R2-O191：有真实正文修改记录（extract-manifest 可选字段
  // contentModifiedAt）才后移，严禁用构建时间/mtime 伪造；存量回填只填
  // 有整改记录的期次，查不到不编。方案 A 后逐期 hash 条目不再发射，
  // 首页承载全部期次内容，其 lastmod = max(最新期发布日, 全部期次
  // contentModifiedAt 最大值)——只更正历史期、不发新刊时首页 lastmod
  // 也随之推进（旧 issueByLoc/issueLastmod 分支因过滤 # 后不可达，已删）。
  const homeLastmod = [latestIssueDate,
    ...issuesData.map((it) => it.contentModifiedAt).filter(Boolean),
  ].sort().at(-1);
  // R2-O143 方案A（Mint/Bosen 2026-12-06）：搜索引擎忽略 sitemap 中
  // 的 #fragment，36 条 #日期 与首页重复提交无收益；只输出首页与
  // 独立页真实 URL。sitemap-meta 存量保留作历史记录，不再发射 hash 条目，
  // 新期也不再追加 hash 条目（真独立页 SEO 另立项时再恢复逐期 URL）。
  const smUrls = sitemapMeta.urls.filter((u) => !u.loc.includes('#')).map((u) => {
    if (u.loc === SITE_BASE_URL) {
      return { ...u, lastmod: homeLastmod, raw: smRaw(u.loc, homeLastmod, u.changefreq || 'daily', u.priority || '1.0') };
    }
    return u;
  });
  const haveLoc = new Set(smUrls.map((u) => u.loc));
  let newSmCount = 0;
  // R2-O143 方案A：新期不再追加 #日期 hash 条目（见上）。
  // 独立页 lastmod 只取页面/数据自带的真实日期，严禁构建时间/mtime 伪造。
  // R2-O023：优先级写死 article:modified_time > article:published_time >
  // time datetime，分开提取——旧版一条正则取文档中最先出现者，published
  // 写在 modified 前面时会误取发布日。独立页实质改版须同步写/更新
  // article:modified_time（真实改版日），否则 lastmod 停在首发日。
  const pageDate = (rel) => {
    const html = readUtf8(rel);
    const m = html.match(/<meta (?:name|property)="article:modified_time" content="(\d{4}-\d{2}-\d{2})/)
      || html.match(/<meta (?:name|property)="article:published_time" content="(\d{4}-\d{2}-\d{2})/)
      || html.match(/<time datetime="(\d{4}-\d{2}-\d{2})/);
    return m ? m[1] : null;
  };
  // R2-O316/O317: no fallback to latestIssueDate. A missing real
  // modified date is a hard failure on every standalone page;
  // borrowing the newest issue date fabricates an update record.
  const specialsDate = [pageDate('specials.html'), ...updatesItems
    .filter((i) => i.type === 'special' || i.type === 'tutorial')
    .map((i) => i.publishedAt.slice(0, 10))].filter(Boolean).sort().at(-1);
  if (!specialsDate) {
    fail('sitemap：specials.html 与特刊/教程卡片均解析不出真实日期，拒绝以最新期日期伪造 lastmod');
  }
  if (!fs.existsSync(path.join(ROOT, 'data/anime-archive.json'))) {
    fail('sitemap：缺少 data/anime-archive.json，拒绝以最新期日期伪造 anime-archive.html 的 lastmod');
  }
  const animeDate = readJson('data/anime-archive.json').updatedAt;
  {
    const dm = typeof animeDate === 'string'
      && animeDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    const d = dm && new Date(Date.UTC(+dm[1], +dm[2] - 1, +dm[3]));
    const real = d && d.getUTCFullYear() === +dm[1]
      && d.getUTCMonth() === +dm[2] - 1 && d.getUTCDate() === +dm[3];
    if (!real || animeDate > beijingDateStr()) {
      fail(`sitemap：data/anime-archive.json 的 updatedAt 必须是真实存在且不晚于北京今日的 YYYY-MM-DD 修改日，实得：${animeDate}`);
    }
  }
  const standalonePages = [
    ['specials.html', specialsDate, 'weekly', '0.7'],
    ['buffett.html', pageDate('buffett.html'), 'monthly', '0.7'],
    ['nvidia.html', pageDate('nvidia.html'), 'weekly', '0.7'],
    ['tutorial-antigravity.html', pageDate('tutorial-antigravity.html'), 'monthly', '0.7'],
    ['maeda.html', pageDate('maeda.html'), 'monthly', '0.7'],
    ['huining.html', pageDate('huining.html'), 'weekly', '0.7'],
    ['kyoani.html', pageDate('kyoani.html'), 'weekly', '0.7'],
    ['harbin-pork.html', pageDate('harbin-pork.html'), 'weekly', '0.7'],
    ['skills-sh.html', pageDate('skills-sh.html'), 'weekly', '0.7'],
    ['declaude.html', pageDate('declaude.html'), 'weekly', '0.7'],
    ['google-blackfriday.html', pageDate('google-blackfriday.html'), 'weekly', '0.7'],
    ['tutorial-codex.html', pageDate('tutorial-codex.html'), 'monthly', '0.7'],
    ['tutorial-google.html', pageDate('tutorial-google.html'), 'monthly', '0.7'],
    ['tutorial-muse.html', pageDate('tutorial-muse.html'), 'monthly', '0.7'],
    ['tutorial-six-platforms.html', pageDate('tutorial-six-platforms.html'), 'monthly', '0.7'],
    ['tutorial-agent-platform.html', pageDate('tutorial-agent-platform.html'), 'monthly', '0.7'],
    ['anime-archive.html', animeDate, 'monthly', '0.6'],
  ];
  for (const [rel, lastmod, changefreq, priority] of standalonePages) {
    if (!fs.existsSync(path.join(ROOT, rel))) continue;
    if (!lastmod) fail(`sitemap：${rel} 解析不出真实日期（article:modified_time/published_time/time），拒绝伪造 lastmod`);
    const loc = `${SITE_BASE_URL}${rel}`;
    if (haveLoc.has(loc)) {
      // R2-O023/R2-O315: the freshly extracted pageDate is the sole
      // authority and overwrites stock verbatim. The old max() merge
      // only moved forward, so a wrong late date could never be
      // corrected back. (Home homeLastmod max() is O191, untouched.)
      const idx = smUrls.findIndex((u) => u.loc === loc);
      const u = smUrls[idx];
      const merged = lastmod;
      smUrls[idx] = { ...u, lastmod: merged, raw: smRaw(loc, merged, u.changefreq || changefreq, u.priority || priority) };
      continue;
    }
    smUrls.push({ loc, lastmod, changefreq, priority, raw: smRaw(loc, lastmod, changefreq, priority) });
    haveLoc.add(loc);
    newSmCount++;
  }
  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${smUrls.map((u) => u.raw).join('\n')}\n</urlset>\n`;

  const updatesManifestJson = JSON.stringify({
    buildVersion,
    note: '由 scripts/build.mjs 从 breaking.html 与 specials.html 卡片派生，勿手改；publishedAt 为实际发布时间。',
    items: updatesItems,
  }, null, 2) + '\n';

  // ---- 6. 提交写入（D14/R2-O304：完整性清单同样先进临时目录；
  //        校验前不直写＋提交失败回滚，逐文件 rename 非整批原子）----
  const outputs = [
    { rel: 'index.html', content: compiledHtml },
    { rel: 'feed.xml', content: feedXml },
    { rel: 'extra-feed.xml', content: extraFeedXml },
    { rel: 'specials-feed.xml', content: specialsFeedXml },
    { rel: 'sitemap.xml', content: sitemapXml },
    { rel: 'data/issues-manifest.json', content: JSON.stringify(issuesManifest, null, 2) + '\n' },
    { rel: 'data/search-index.json', content: searchIndexJson },
    ...searchShardOutputs.map((o) => ({ rel: o.rel, content: o.content })),
    { rel: 'data/collections.json', content: JSON.stringify(collectionsObj, null, 2) + '\n' },
    { rel: 'data/updates-manifest.json', content: updatesManifestJson },
  ];
  // R2-O028：app.js/search.js 与 standalone 版本戳并入同一提交；
  // integrity 清单经 contentMap 取新内容记账，与落盘文件一致。
  for (const pw of pendingWrites) {
    if (outputs.some((o) => o.rel === pw.rel)) fail(`提交清单重复：${pw.rel}`);
    outputs.push(pw);
  }
  const trackedFiles = [
    'index.html', 'feed.xml', 'extra-feed.xml', 'specials-feed.xml',
    'sitemap.xml', 'src/index.template.html',
    ...(themesCss ? ['assets/css/themes.css'] : []),
    'assets/css/main.css', 'assets/css/flcalc.css',
    ...(fs.existsSync(path.join(ROOT, 'assets/css/standalone-edition.css')) ? ['assets/css/standalone-edition.css'] : []),
    ...(fs.existsSync(path.join(ROOT, 'assets/js/standalone-edition.js')) ? ['assets/js/standalone-edition.js'] : []),
    ...parts.map((p) => p.file),
    'assets/js/app.js', 'assets/js/search.js',
    'data/issues-manifest.json', 'data/search-index.json',
    ...searchShardOutputs.map((o) => o.rel), 'data/collections.json',
    'data/updates-manifest.json', 'assets/js/update-notice.js',
    /* R2-O105: rss/sitemap meta join integrity coverage; the quality
       gate's core coverage set requires every required JSON listed. */
    ...(fs.existsSync(path.join(ROOT, 'data/rss-meta.json')) ? ['data/rss-meta.json'] : []),
    ...(fs.existsSync(path.join(ROOT, 'data/sitemap-meta.json')) ? ['data/sitemap-meta.json'] : []),
    /* R2-O190: the other two authoritative business inputs that feed
       the buildVersion hash (rss-extras-meta decides extra feed
       items, extract-manifest decides issue/panel/cutoff mapping)
       join integrity coverage, same existence gate as rss-meta. */
    ...(fs.existsSync(path.join(ROOT, 'data/rss-extras-meta.json')) ? ['data/rss-extras-meta.json'] : []),
    ...(fs.existsSync(path.join(ROOT, 'build-meta/extract-manifest.json')) ? ['build-meta/extract-manifest.json'] : []),
    ...issuesData.map((i) => i.file),
    ...extrasData.map((e) => e.file),
    ...(fs.existsSync(path.join(ROOT, 'buffett.html')) ? ['buffett.html'] : []),
    ...(fs.existsSync(path.join(ROOT, 'maeda.html')) ? ['maeda.html'] : []),
    ...(fs.existsSync(path.join(ROOT, 'huining.html')) ? ['huining.html'] : []),
    ...(fs.existsSync(path.join(ROOT, 'kyoani.html')) ? ['kyoani.html'] : []),
    ...(fs.existsSync(path.join(ROOT, 'harbin-pork.html')) ? ['harbin-pork.html'] : []),
    ...(fs.existsSync(path.join(ROOT, 'skills-sh.html')) ? ['skills-sh.html'] : []),
    ...(fs.existsSync(path.join(ROOT, 'declaude.html')) ? ['declaude.html'] : []),
    ...(fs.existsSync(path.join(ROOT, 'google-blackfriday.html')) ? ['google-blackfriday.html'] : []),
    ...(fs.existsSync(path.join(ROOT, 'tutorial-codex.html')) ? ['tutorial-codex.html'] : []),
    ...(fs.existsSync(path.join(ROOT, 'tutorial-google.html')) ? ['tutorial-google.html'] : []),
    ...(fs.existsSync(path.join(ROOT, 'tutorial-muse.html')) ? ['tutorial-muse.html'] : []),
    ...(fs.existsSync(path.join(ROOT, 'tutorial-six-platforms.html')) ? ['tutorial-six-platforms.html'] : []),
    ...(fs.existsSync(path.join(ROOT, 'tutorial-agent-platform.html')) ? ['tutorial-agent-platform.html'] : []),
    ...(fs.existsSync(path.join(ROOT, 'tutorial-antigravity.html')) ? ['tutorial-antigravity.html'] : []),
    /* R2-O303: the shared tutorial anchor baseline is a gate input;
       integrity coverage makes silent baseline edits visible. */
    ...(fs.existsSync(path.join(ROOT, 'tests/fixtures/tutorial-anchor-baseline.json')) ? ['tests/fixtures/tutorial-anchor-baseline.json'] : []),
    ...(fs.existsSync(path.join(ROOT, 'manifest.webmanifest')) ? ['manifest.webmanifest'] : []),
    /* R3-07: 五个站点图标进 integrity 覆盖（此前只有 moments-header.png，
       图标被换/损坏时清单无从发现）。 */
    ...['favicon-32.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png']
      .filter((f) => fs.existsSync(path.join(ROOT, f))),
    ...(fs.existsSync(path.join(ROOT, 'specials.html')) ? ['specials.html'] : []),
    ...(fs.existsSync(path.join(ROOT, 'nvidia.html')) ? ['nvidia.html'] : []),
    ...(fs.existsSync(path.join(ROOT, 'anime-archive.html')) ? ['anime-archive.html'] : []),
    ...(fs.existsSync(path.join(ROOT, 'data/anime-archive.json')) ? ['data/anime-archive.json'] : []),
     ...(fs.existsSync(path.join(ROOT, 'robots.txt')) ? ['robots.txt'] : []),
    ...(fs.existsSync(path.join(ROOT, '404.html')) ? ['404.html'] : []),
    ...(fs.existsSync(path.join(ROOT, 'moments-header.png')) ? ['moments-header.png'] : []),
    /* R2-O213: recurse images/ so nested assets join integrity
       coverage, matching site_quality.py rglob. */
    ...(fs.existsSync(path.join(ROOT, 'images'))
      ? fs.readdirSync(path.join(ROOT, 'images'),
          { recursive: true }).sort()
        .filter((f) => fs.statSync(path.join(ROOT, 'images', f)).isFile())
        .map((f) => `images/${f.split(path.sep).join('/')}`) : []),
    ...(fs.existsSync(path.join(ROOT, 'assets/audio'))
      ? fs.readdirSync(path.join(ROOT, 'assets/audio')).sort()
        .filter((f) => f.endsWith('.mp3')).map((f) => `assets/audio/${f}`) : []),
    ...(fs.existsSync(path.join(ROOT, 'data/audio-manifest.json')) ? ['data/audio-manifest.json'] : []),
    ...(fs.existsSync(path.join(ROOT, 'data/audio-src'))
      ? fs.readdirSync(path.join(ROOT, 'data/audio-src')).sort()
        .filter((f) => fs.statSync(path.join(ROOT, 'data/audio-src', f)).isFile())
        .map((f) => `data/audio-src/${f}`) : []),
    ...(fs.existsSync(path.join(ROOT, 'assets/fonts'))
      ? fs.readdirSync(path.join(ROOT, 'assets/fonts'),
          { recursive: true }).sort()
        .filter((f) => fs.statSync(path.join(ROOT, 'assets/fonts', f)).isFile() && /\.(woff2?|ttf|otf)$/i.test(f))
        .map((f) => `assets/fonts/${f.split(path.sep).join('/')}`) : []),
  ];
  const contentMap = new Map(outputs.map((o) => [o.rel, o.content]));
  const fileRecords = trackedFiles.map((rel) => {
    const buf = contentMap.has(rel)
      ? Buffer.from(contentMap.get(rel), 'utf8')
      : fs.readFileSync(path.join(ROOT, rel));
    const text = buf.toString('utf8');
    const isBinary = /\.(png|jpe?g|webp|gif|ico|woff2?|ttf|otf|mp3)$/i.test(rel);
    return { path: rel, lines: isBinary ? null : countLines(text), bytes: buf.length, md5: md5(buf), sha256: sha256(buf) };
  });
  let logicalLines = 0, totalLinks = 0, totalAnchors = 0, totalBylines = 0;
  const authoritativeSources = [
    ...issuesData.map((i) => i.file),
    ...extrasData.map((e) => e.file),
    ...(fs.existsSync(path.join(ROOT, 'buffett.html')) ? ['buffett.html'] : []),
    ...(fs.existsSync(path.join(ROOT, 'tutorial-antigravity.html')) ? ['tutorial-antigravity.html'] : []),
    ...(fs.existsSync(path.join(ROOT, 'specials.html')) ? ['specials.html'] : []),
    ...(fs.existsSync(path.join(ROOT, 'nvidia.html')) ? ['nvidia.html'] : []),
    ...(fs.existsSync(path.join(ROOT, 'anime-archive.html')) ? ['anime-archive.html'] : []),
  ];
  for (const rel of authoritativeSources) {
    const txt = readUtf8(rel);
    logicalLines += countLines(txt);
    totalLinks += (txt.match(/\bhref=/g) || []).length;
    totalAnchors += (txt.match(new RegExp(ID_ATTR_RE_SOURCE, 'g')) || []).length;
    totalBylines += (txt.match(/✦/g) || []).length;
  }
  const integrityManifest = {
    buildVersion, deployMode,
    authoritativeLogicalCounts: {
      totalIssues: issuesData.length, totalExtraModules: extrasData.length,
      logicalContentLines: logicalLines, totalHrefLinks: totalLinks,
      totalAnchorIds: totalAnchors, totalBylineStamps: totalBylines,
    },
    files: fileRecords,
  };
  const integrityJson = JSON.stringify(integrityManifest, null, 2) + '\n';
  outputs.push({ rel: 'build-meta/integrity-manifest.json', content: integrityJson });

  // R2-O305: per-process unique tmp dir (second line of defence
  // behind .build.lock). R2-O304: back up every pre-existing
  // target under .backup/ before committing; on any rename
  // failure restore committed files in reverse order and delete
  // newly created ones, then rethrow. Not whole-batch atomic:
  // a hard kill mid-commit can still leave a mixed tree, which
  // the pre-push strict gate catches via the integrity manifest.
  const tmpDir = path.join(ROOT,
    `.build-tmp-${process.pid}-${crypto.randomBytes(4).toString('hex')}`);
  const backupDir = path.join(tmpDir, '.backup');
  try {
    fs.mkdirSync(path.join(tmpDir, 'data'), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, 'build-meta'), { recursive: true });
    for (const out of outputs) {
      const abs = path.join(tmpDir, out.rel);
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      fs.writeFileSync(abs, out.content, 'utf8');
    }
    const preExisting = new Set();
    for (const out of outputs) {
      const dest = path.join(ROOT, out.rel);
      if (fs.existsSync(dest)) {
        preExisting.add(out.rel);
        const bak = path.join(backupDir, out.rel);
        fs.mkdirSync(path.dirname(bak), { recursive: true });
        fs.copyFileSync(dest, bak);
      }
    }
    const committed = [];
    try {
      for (const out of outputs) {
        const dest = path.join(ROOT, out.rel);
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.renameSync(path.join(tmpDir, out.rel), dest);
        committed.push(out.rel);
      }
    } catch (commitErr) {
      const rollbackFailures = [];
      for (const rel of committed.slice().reverse()) {
        const dest = path.join(ROOT, rel);
        try {
          if (preExisting.has(rel)) {
            fs.copyFileSync(path.join(backupDir, rel), dest);
          } else {
            fs.rmSync(dest, { force: true });
          }
        } catch (rbErr) {
          rollbackFailures.push(rel);
          console.error(`[BUILD ROLLBACK ERROR] ${rel}: ${rbErr.message}`);
        }
      }
      if (rollbackFailures.length) {
        // R2-O304-R1: never delete the last recovery copy. Move the
        // backup out of tmpDir (the finally below removes tmpDir)
        // to a unique preserved directory for manual recovery.
        const preserved = path.join(ROOT,
          `.build-backup-${process.pid}-${crypto.randomBytes(4).toString('hex')}`);
        try {
          fs.renameSync(backupDir, preserved);
          console.error('[BUILD ROLLBACK INCOMPLETE] 受影响文件: '
            + rollbackFailures.join(', ')
            + `；备份已保留在 ${preserved}，人工核查恢复后手动清理`);
        } catch (keepErr) {
          console.error('[BUILD ROLLBACK INCOMPLETE] 受影响文件: '
            + rollbackFailures.join(', ')
            + `；备份保留失败 (${keepErr.message})，原备份在 ${backupDir}`);
        }
      }
      throw commitErr;
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  console.log(`[BUILD SUCCESS] 模式=${deployMode} | 版本=${buildVersion}`);
  console.log(`[COUNTS] 期数=${issuesData.length} | 逻辑行数=${logicalLines} | href=${totalLinks} | id=${totalAnchors} | ✦=${totalBylines}`);
  console.log(`[FEED] 主 feed ${feedOrder.length} 项日报（旧 ${rssMeta.order.length} + 新期 ${newIssueCount}）；extra-feed ${extraFeedItems.length} 则号外；specials-feed ${specialsFeedItems.length} 篇特刊/教程；sitemap ${smUrls.length} 个 URL（新 ${newSmCount}）`);
  console.log(`[SEARCH] ${searchIndexObj.totalEntries} 条索引`);
  console.log(`[UPDATES] updates-manifest ${updatesItems.length} 条（号外 ${updatesItems.filter((i) => i.type === 'extra').length} / 特刊 ${updatesItems.filter((i) => i.type === 'special').length} / 教程 ${updatesItems.filter((i) => i.type === 'tutorial').length}）`);
  console.log(`[INTEGRITY] build-meta/integrity-manifest.json 独立 SHA-256 = ${sha256(integrityJson)}`);
}

acquireBuildLock();
try {
  main();
} finally {
  releaseBuildLock();
}
