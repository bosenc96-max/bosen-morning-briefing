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
 *       （无 view- 前缀）；pubDate 为当日 11:00 +0800；频道 description
 *       用原文长描述；保留 <lastBuildDate>（更新为构建时刻）；无 atom
 *       命名空间与自链；description 用人工摘要（旧 feed 原文复用），
 *       新期摘要必须由 data/rss-meta.json 的 pending 提供，缺失即报错。
 *   D9: 号外 feed 项来自 data/rss-extras-meta.json（extract 自旧 feed 生成），
 *       不再依赖不存在即静默丢弃的文件；新号外按“同日 issue 项之后”插入。
 *   D10: 生成 sitemap.xml（首页 lastmod 原样保留，期数 URL 升序追加）。
 *   D11: 6 处模板占位符强校验——缺失/重复即报错；替换后残留 {{...}} 即报错；
 *       替换一律用函数式 replacer，避免内容中的 $& 等被误解释。
 *   D13: 搜索索引的 section 切分改用深度感知扫描（跳过注释/script/style，
 *       游离 </section> 只记警告不截断条目）；结果与旧正则在基线上逐项比对。
 *   D14: 完整性清单进入原子流程——全部产物先写临时目录再统一改名入位。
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
 *   校验 data/search-index.json 版本）；两处均保留 30 秒横幅重提示（part-16
 *   每分钟重隐藏横幅）与 file:// 不发请求（search.js）。版本号以字面量写入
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

function stripHtmlToText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function extractIds(html) {
  const ids = [];
  const seen = new Set();
  const duplicates = [];
  const regex = /\bid="([^"]+)"/g;
  let m;
  while ((m = regex.exec(html)) !== null) {
    const id = m[1];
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
        sections.push({ id: open.id, html: html.slice(open.contentStart, m.index) });
      } else {
        strays.push(m.index);
      }
      continue;
    }
    // <section ...>
    const idM = tok.match(/\bid="([^"]+)"/);
    stack.push({ id: idM ? idM[1] : null, contentStart: m.index + tok.length });
  }
  const unclosed = stack.map((s) => s.id);
  return { sections, strays, unclosed };
}

// RFC 2822（+0800）日期格式：'Thu, 03 Dec 2026 11:00:00 +0800'
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function rfc2822(dateStr, timeStr) {
  const [y, mo, d] = dateStr.split('-').map(Number);
  const wd = WEEKDAYS[new Date(Date.UTC(y, mo - 1, d)).getUTCDay()];
  return `${wd}, ${String(d).padStart(2, '0')} ${MONTHS[mo - 1]} ${y} ${timeStr} +0800`;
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

function main() {
  const manifestPath = 'build-meta/extract-manifest.json';
  if (!fs.existsSync(path.join(ROOT, manifestPath))) {
    fail('缺少 build-meta/extract-manifest.json：请先运行 node scripts/extract-source.mjs');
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

  const extrasData = manifest.extras.map((entry) => {
    const html = readUtf8(entry.file);
    const { ids, duplicates } = extractIds(html);
    if (duplicates.length > 0) {
      throw new Error(`[BUILD ERROR] ${entry.file} 存在重复锚点 ID: ${duplicates.join(', ')}`);
    }
    return { ...entry, html, anchors: ids };
  });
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

  function showVersionMismatchBanner(detail) {
    var banner = document.getElementById('stale-banner');
    if (!banner) return;
    banner.hidden = false;
    banner.textContent = '检测到站点资源版本更新（' + detail + '），请刷新页面以获取最新完整内容。';
  }

  // 1. 校验关键 JS (app.js) 与宿主 index.html 版本是否一致
  if (pageVersion && appJsVersion && pageVersion !== appJsVersion) {
    showVersionMismatchBanner('HTML=' + pageVersion + ' / app.js=' + appJsVersion);
    /* #stale-banner 会被 part-16 的每分钟更新重新隐藏，故不匹配时每 30 秒重新提示一次（沿用 A-04 钩子已有行为）。 */
    window.setInterval(function () { showVersionMismatchBanner('HTML=' + pageVersion + ' / app.js=' + appJsVersion); }, 30000);
  }

  // 2. 校验业务导航索引 (data/issues-manifest.json) 版本一致性（仅在 split-static 模式下异步核验）
  // file:// 下 fetch 不支持 file: 协议（会报控制台错误），直接静默降级为原生静态 DOM 导航（与 search.js 守护一致）。
  if (window.location.protocol === 'file:') {
    window.__MANIFEST_DEGRADED__ = true;
  } else if (!window.__MONOLITH_MODE__ && pageVersion && typeof window.fetch === 'function') {
    window.fetch('./data/issues-manifest.json?v=' + encodeURIComponent(pageVersion))
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (manifest) {
        window.__VERIFIED_MANIFEST__ = manifest;
        if (manifest && manifest.buildVersion && manifest.buildVersion !== pageVersion) {
          showVersionMismatchBanner('HTML=' + pageVersion + ' / manifest=' + manifest.buildVersion);
          window.setInterval(function () { showVersionMismatchBanner('HTML=' + pageVersion + ' / manifest=' + manifest.buildVersion); }, 30000);
        }
      })
      .catch(function () {
        // 降级边界：split-static 下全部期数与导航 DOM 已静态内联在 index.html 中，
        // manifest 校验请求失败（如 file:// 跨域或断网）时静默降级为原生静态 DOM 导航，不阻断阅读。
        window.__MANIFEST_DEGRADED__ = true;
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
/* === [P6-T04] Search Index Version Check & DOM Fallback Guard === */
(function () {
  var metaEl = document.querySelector('meta[name="build-version"]');
  var pageVersion = metaEl ? metaEl.getAttribute('content') : (window.__BUILD_VERSION__ || '');
  var searchJsVersion = typeof window.__SEARCH_JS_VERSION__ === 'string' ? window.__SEARCH_JS_VERSION__ : pageVersion;

  window.__SEARCH_INDEX_STATUS__ = {
    source: window.__MONOLITH_MODE__ ? 'inline-monolith' : 'pending',
    versionMatched: true,
    degradedToDom: false
  };

  /* file:// 下无服务端版本可比对：不发请求，避免控制台报错，DOM 检索即全部（沿用 A-04 钩子已有行为）。 */
  if (window.__MONOLITH_MODE__) { return; }
  if (window.location.protocol === 'file:') {
    window.__SEARCH_INDEX_STATUS__.source = 'dom-fallback-network-or-file';
    window.__SEARCH_INDEX_STATUS__.degradedToDom = true;
    return;
  }

  function showSearchBanner(text) {
    var banner = document.getElementById('stale-banner');
    if (!banner) { return; }
    banner.hidden = false;
    banner.textContent = text;
  }

  if (pageVersion && searchJsVersion && pageVersion !== searchJsVersion) {
    window.__SEARCH_INDEX_STATUS__.versionMatched = false;
    showSearchBanner('检测到搜索脚本版本不一致，已自动切换至本页静态正文检索模式。');
    /* #stale-banner 会被 part-16 的每分钟更新重新隐藏，故不匹配时每 30 秒重新提示一次（沿用 A-04 钩子已有行为）。 */
    window.setInterval(function () { showSearchBanner('检测到搜索脚本版本不一致，已自动切换至本页静态正文检索模式。'); }, 30000);
  }

  if (!window.__MONOLITH_MODE__ && pageVersion && typeof window.fetch === 'function') {
    window.fetch('./data/search-index.json?v=' + encodeURIComponent(pageVersion))
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (idx) {
        if (idx && idx.buildVersion && idx.buildVersion !== pageVersion) {
          window.__SEARCH_INDEX_STATUS__.source = 'dom-fallback-version-mismatch';
          window.__SEARCH_INDEX_STATUS__.versionMatched = false;
          window.__SEARCH_INDEX_STATUS__.degradedToDom = true;
          showSearchBanner('搜索索引版本与当前页面不一致，已自动降级为本页静态正文检索。');
          window.setInterval(function () { showSearchBanner('搜索索引版本与当前页面不一致，已自动降级为本页静态正文检索。'); }, 30000);
          return;
        }
        window.__VERIFIED_SEARCH_INDEX__ = idx;
        window.__SEARCH_INDEX_STATUS__.source = 'json-verified';
        window.__SEARCH_INDEX_STATUS__.versionMatched = true;
      })
      .catch(function () {
        // 正确降级：file:// 协议跨域或网络异常时，静默降级为原版静态 DOM 全文检索，不报错、不展示虚假零结果
        window.__SEARCH_INDEX_STATUS__.source = 'dom-fallback-network-or-file';
        window.__SEARCH_INDEX_STATUS__.degradedToDom = true;
      });
  }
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
  const hashInputs = [
    templateHtml, themesCss, mainCss, flcalcCss,
    appJsCore, searchJsCore,
    ...issuesData.map((i) => i.html),
    ...extrasData.map((e) => e.html),
  ].join('\n---BOUNDARY---\n');
  const buildHash = sha256(hashInputs).slice(0, 8);
  const deployMode = IS_MONOLITH ? 'monolith' : 'split-static';
  const buildVersion = `v6-${IS_MONOLITH ? 'mono' : 'a'}-${buildHash}`;

  // T-04：版本戳以字面量写入 app.js / search.js 文件头（见上文注释）。
  const appJs = 'window.__APP_JS_VERSION__ = ' + JSON.stringify(buildVersion) + ';\n' + appJsCore;
  const searchJs = 'window.__SEARCH_JS_VERSION__ = ' + JSON.stringify(buildVersion) + ';\n' + searchJsCore;
  fs.writeFileSync(path.join(ROOT, 'assets/js/app.js'), appJs, 'utf8');
  fs.writeFileSync(path.join(ROOT, 'assets/js/search.js'), searchJs, 'utf8');
  const appHash = sha256(appJs).slice(0, 8);
  const searchHash = sha256(searchJs).slice(0, 8);
  console.log(`[SCRIPTS] app.js ${countLines(appJs)} 行 md5=${md5(appJs)}；search.js ${countLines(searchJs)} 行 md5=${md5(searchJs)}`);

  // ---- 1. issues-manifest.json（纯业务导航与锚点映射，不含文件 MD5）----
  let rssMeta = null;
  if (fs.existsSync(path.join(ROOT, 'data/rss-meta.json'))) rssMeta = readJson('data/rss-meta.json');
  const issueTitle = (it) => {
    const link = `${SITE_BASE_URL}#${it.date}`;
    if (rssMeta && rssMeta.items[link]) return rssMeta.items[link].title;
    return `第 ${String(it.issueNum).padStart(3, '0')} 期`;
  };
  const issuesManifest = {
    buildVersion, deployMode,
    totalIssues: issuesData.length,
    issues: issuesData.map((it) => ({
      issueId: String(it.issueNum).padStart(3, '0'),
      viewId: it.panelId, date: it.date, title: issueTitle(it),
      sourcePath: it.file, anchors: it.anchors,
    })),
    extras: extrasData.map((e) => ({ moduleId: e.key, sourcePath: e.file, anchors: e.anchors })),
  };

  // ---- 2. search-index.json（D13：深度感知 section 切分）----
  const searchEntries = [];
  let totalStrays = 0;
  for (const item of issuesData) {
    const { sections, strays, unclosed } = scanSections(item.html);
    totalStrays += strays.length;
    if (unclosed.length > 0) {
      throw new Error(`[BUILD ERROR] ${item.file} 有未闭合 <section>：${unclosed.join(', ')}`);
    }
    if (sections.length === 0) {
      searchEntries.push({
        type: 'issue', issueId: String(item.issueNum).padStart(3, '0'),
        viewId: item.panelId, date: item.date, anchorId: item.panelId,
        title: issueTitle(item), text: stripHtmlToText(item.html),
      });
      continue;
    }
    for (const sec of sections) {
      if (!sec.id) continue; // 无 id 的 section 不单独建条目，其文本已含于所属条目
      const hMatch = sec.html.match(/<h[234][^>]*>([\s\S]*?)<\/h[234]>/i);
      const secTitle = hMatch ? stripHtmlToText(hMatch[1]) : issueTitle(item);
      searchEntries.push({
        type: 'issue-section',
        issueId: String(item.issueNum).padStart(3, '0'),
        viewId: item.panelId, date: item.date, anchorId: sec.id,
        title: secTitle, text: stripHtmlToText(sec.html),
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
  const searchIndexObj = { buildVersion, deployMode, totalEntries: searchEntries.length, entries: searchEntries };
  if (totalStrays > 0) {
    console.log(`[WARN] 搜索索引切分：共遇到 ${totalStrays} 处游离 </section>（历史遗留，已忽略，未截断任何条目）`);
  }

  // ---- 3. 组装 index.html ----
  const issuesContent = issuesData.map((i) => i.html).join('');
  let extrasContent = '';
  for (const seg of manifest.extrasAssembly) {
    if (seg.type === 'view') {
      extrasContent += extrasByKey[seg.key].html;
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

  let scriptsContent;
  if (IS_MONOLITH) {
    const inlineData = `<script>\nwindow.__MONOLITH_MODE__ = true;\nwindow.__BUILD_VERSION__ = ${JSON.stringify(buildVersion)};\nwindow.__INLINE_MANIFEST__ = ${JSON.stringify(issuesManifest)};\nwindow.__INLINE_SEARCH_INDEX__ = ${JSON.stringify(searchIndexObj)};\n</script>`;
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
    const bootstrap = `<script>\nwindow.__MONOLITH_MODE__ = false;\nwindow.__BUILD_VERSION__ = ${JSON.stringify(buildVersion)};\n</script>`;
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
  // D11：替换后不得残留任何 {{...}} 占位符。
  if (compiledHtml.includes('{{')) {
    const m = compiledHtml.match(/{{[^}]{0,40}}/);
    fail(`模板替换后仍残留占位符：${m ? m[0] : '{{...}}'}`);
  }

  const globalIdsCheck = extractIds(compiledHtml);
  if (globalIdsCheck.duplicates.length > 0) {
    throw new Error(`[BUILD ERROR] 编译后 index.html 存在跨模块重复锚点 ID: ${globalIdsCheck.duplicates.join(', ')}`);
  }

  // ---- 4. feed.xml（D7/D8/D9：旧 feed 原文复用 + 新项按原格式生成）----
  if (!rssMeta) {
    fail('缺少 data/rss-meta.json：无法原样复用旧 feed（人工摘要不可再生）。请先运行 node scripts/extract-source.mjs（需 ROOT/feed.xml 在位），或手工补入 data/rss-meta.json。');
  }
  function makeFeedItem({ title, link, guid, isPermaLink, pubDate, description }) {
    return `    <item>\n      <title>${escapeXml(title)}</title>\n      <link>${escapeXml(link)}</link>\n      <guid isPermaLink="${isPermaLink ? 'true' : 'false'}">${escapeXml(guid)}</guid>\n      <pubDate>${escapeXml(pubDate)}</pubDate>\n      <description>${escapeXml(description)}</description>\n    </item>`;
  }
  function cnDate(dateStr) {
    const [y, mo, d] = dateStr.split('-').map(Number);
    return `${y}年${mo}月${d}日`;
  }
  const feedOrder = [...rssMeta.order];
  const feedItems = new Map(Object.entries(rssMeta.items));
  let newIssueCount = 0;
  const newIssues = issuesData
    .filter((it) => !feedItems.has(`${SITE_BASE_URL}#${it.date}`))
    .sort((a, b) => (a.date < b.date ? 1 : -1)); // 新期按日期倒序置顶（与合并脚本惯例一致）
  for (const it of newIssues) {
    const pending = (rssMeta.pending || {})[it.date];
    if (!pending || !pending.description) {
      fail(`新期 ${it.date} 缺少 feed 摘要：请在 data/rss-meta.json 的 pending["${it.date}"] 中补入 description（人工摘要），构建拒绝用正文截断代替。`);
    }
    const link = `${SITE_BASE_URL}#${it.date}`;
    const item = {
      title: `雨梦 · 朝间读物 · ${cnDate(it.date)}`,
      link, guid: link, isPermaLink: true,
      pubDate: rfc2822(it.date, '11:00:00'),
      description: pending.description,
    };
    feedItems.set(link, { ...item, raw: makeFeedItem(item) });
    feedOrder.unshift(link);
    newIssueCount++;
  }
  // 号外：新号外插入同日 issue 项之后（与原 feed 中 11-16 号外的位置惯例一致）
  let rssExtrasMeta = [];
  if (fs.existsSync(path.join(ROOT, 'data/rss-extras-meta.json'))) {
    rssExtrasMeta = readJson('data/rss-extras-meta.json');
  }
  let newExtraCount = 0;
  for (const ext of rssExtrasMeta) {
    if (feedItems.has(ext.link)) continue;
    const item = { ...ext, raw: makeFeedItem(ext) };
    feedItems.set(ext.link, item);
    const dateM = ext.link.match(/#brk-(\d{4}-\d{2}-\d{2})/);
    let at = -1;
    if (dateM) at = feedOrder.findIndex((l) => l === `${SITE_BASE_URL}#${dateM[1]}`);
    if (at !== -1) feedOrder.splice(at + 1, 0, ext.link);
    else {
      // 无同日期数：按 pubDate 倒序插入
      const t = Date.parse(ext.pubDate);
      let pos = feedOrder.length;
      for (let i = 0; i < feedOrder.length; i++) {
        const cur = feedItems.get(feedOrder[i]);
        if (cur && Date.parse(cur.pubDate) < t) { pos = i; break; }
      }
      feedOrder.splice(pos, 0, ext.link);
    }
    newExtraCount++;
  }
  const feedXml = `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0">\n  <channel>\n    <title>${escapeXml(rssMeta.channel.title)}</title>\n    <link>${escapeXml(rssMeta.channel.link)}</link>\n    <description>${escapeXml(rssMeta.channel.description)}</description>\n    <language>${escapeXml(rssMeta.channel.language)}</language>\n    <lastBuildDate>${rfc2822Now()}</lastBuildDate>\n${feedOrder.map((l) => feedItems.get(l).raw).join('\n')}\n  </channel>\n</rss>\n`;

  // ---- 5. sitemap.xml（D10：首页 lastmod 原样保留，期数 URL 升序追加）----
  if (!fs.existsSync(path.join(ROOT, 'data/sitemap-meta.json'))) {
    fail('缺少 data/sitemap-meta.json：请先运行 node scripts/extract-source.mjs（需 ROOT/sitemap.xml 在位）。');
  }
  const sitemapMeta = readJson('data/sitemap-meta.json');
  const smUrls = [...sitemapMeta.urls];
  const haveLoc = new Set(smUrls.map((u) => u.loc));
  let newSmCount = 0;
  for (const it of issuesData) {
    const loc = `${SITE_BASE_URL}#${it.date}`;
    if (haveLoc.has(loc)) continue;
    smUrls.push({
      loc, lastmod: it.date, changefreq: 'weekly', priority: '0.8',
      raw: `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${it.date}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>`,
    });
    newSmCount++;
  }
  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${smUrls.map((u) => u.raw).join('\n')}\n</urlset>\n`;

  // ---- 6. 原子写入（D14：完整性清单同样先进临时目录）----
  const outputs = [
    { rel: 'index.html', content: compiledHtml },
    { rel: 'feed.xml', content: feedXml },
    { rel: 'sitemap.xml', content: sitemapXml },
    { rel: 'data/issues-manifest.json', content: JSON.stringify(issuesManifest, null, 2) + '\n' },
    { rel: 'data/search-index.json', content: JSON.stringify(searchIndexObj, null, 2) + '\n' },
  ];
  const trackedFiles = [
    'index.html', 'feed.xml', 'sitemap.xml', 'src/index.template.html',
    ...(themesCss ? ['assets/css/themes.css'] : []),
    'assets/css/main.css', 'assets/css/flcalc.css',
    ...parts.map((p) => p.file),
    'assets/js/app.js', 'assets/js/search.js',
    'data/issues-manifest.json', 'data/search-index.json',
    ...issuesData.map((i) => i.file),
    ...extrasData.map((e) => e.file),
    ...(fs.existsSync(path.join(ROOT, 'buffett.html')) ? ['buffett.html'] : []),
    ...(fs.existsSync(path.join(ROOT, 'tutorial-antigravity.html')) ? ['tutorial-antigravity.html'] : []),
    ...(fs.existsSync(path.join(ROOT, 'specials.html')) ? ['specials.html'] : []),
  ];
  const contentMap = new Map(outputs.map((o) => [o.rel, o.content]));
  const fileRecords = trackedFiles.map((rel) => {
    const buf = contentMap.has(rel)
      ? Buffer.from(contentMap.get(rel), 'utf8')
      : fs.readFileSync(path.join(ROOT, rel));
    const text = buf.toString('utf8');
    return { path: rel, lines: countLines(text), bytes: buf.length, md5: md5(buf), sha256: sha256(buf) };
  });
  let logicalLines = 0, totalLinks = 0, totalAnchors = 0, totalBylines = 0;
  const authoritativeSources = [
    ...issuesData.map((i) => i.file),
    ...extrasData.map((e) => e.file),
    ...(fs.existsSync(path.join(ROOT, 'buffett.html')) ? ['buffett.html'] : []),
    ...(fs.existsSync(path.join(ROOT, 'tutorial-antigravity.html')) ? ['tutorial-antigravity.html'] : []),
    ...(fs.existsSync(path.join(ROOT, 'specials.html')) ? ['specials.html'] : []),
  ];
  for (const rel of authoritativeSources) {
    const txt = readUtf8(rel);
    logicalLines += countLines(txt);
    totalLinks += (txt.match(/\bhref=/g) || []).length;
    totalAnchors += (txt.match(/\bid="/g) || []).length;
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

  const tmpDir = path.join(ROOT, '.build-tmp');
  fs.rmSync(tmpDir, { recursive: true, force: true });
  fs.mkdirSync(path.join(tmpDir, 'data'), { recursive: true });
  fs.mkdirSync(path.join(tmpDir, 'build-meta'), { recursive: true });
  for (const out of outputs) {
    const abs = path.join(tmpDir, out.rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, out.content, 'utf8');
  }
  for (const out of outputs) {
    fs.renameSync(path.join(tmpDir, out.rel), path.join(ROOT, out.rel));
  }
  fs.rmSync(tmpDir, { recursive: true, force: true });

  console.log(`[BUILD SUCCESS] 模式=${deployMode} | 版本=${buildVersion}`);
  console.log(`[COUNTS] 期数=${issuesData.length} | 逻辑行数=${logicalLines} | href=${totalLinks} | id=${totalAnchors} | ✦=${totalBylines}`);
  console.log(`[FEED] ${feedOrder.length} 项（旧 ${rssMeta.order.length} + 新期 ${newIssueCount} + 新号外 ${newExtraCount}）；sitemap ${smUrls.length} 个 URL（新 ${newSmCount}）`);
  console.log(`[SEARCH] ${searchIndexObj.totalEntries} 条索引`);
  console.log(`[INTEGRITY] build-meta/integrity-manifest.json 独立 SHA-256 = ${sha256(integrityJson)}`);
}

main();
