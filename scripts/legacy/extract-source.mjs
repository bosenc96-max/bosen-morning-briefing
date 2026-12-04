#!/usr/bin/env node
/**
 * scripts/extract-source.mjs — FIXED (2026-12-03, lemon)
 * 修复小森 v1 的 D1–D5：
 *   D1: 真正按视图边界写出 data/issues/001..033.html 与 data/extras/*.html
 *       （v1 只 mkdir 不写文件）。
 *   D2: 逐块原样提取骨架内联 <script> 到 assets/js/parts/part-NN.js
 *       （v1 完全没有 script 提取逻辑）。
 *   D3: 行数按 wc -l 口径（文件以换行结尾时 split 会多算 1 行）。
 *   D4: 锁定完整 40 位 commit SHA（v1 只锁 8 位短 SHA）。
 *   D5: view 开标签多行时直接报错，不静默漏扫。
 *
 * 提取口径（与 verify-parity.mjs 的独立重算保持一致）：
 *   - 期数文件：从 view 开标签行起，延至下一 view 开标签行之前（含其间空行），
 *     文件名 NNN.html（NNN = 期号，001=2026-11-01 … 033=2026-12-03）。
 *   - 常青模块文件：仅含 view 开标签行至其匹配闭标签行；视图之间的注释段
 *     以原文存入 build-meta/extract-manifest.json 的 extrasAssembly，供
 *     build.mjs 按序原样拼回。
 *   - 样式：主 <style> → assets/css/main.css；flcalc → assets/css/flcalc.css
 *     （各含纯 CSS 内容，首尾标签原文记入 manifest，供 monolith 原样重建）。
 *   - 脚本：骨架尾部脚本（view 之外、head 之外，共 22 块）→ assets/js/parts/
 *     part-NN.js（纯 JS 内容）；首尾标签原文与块间空行记入 manifest。
 *     head 内 2 块脚本留在模板 head 中（须在首屏前执行，不可外链 defer）；
 *     view 内 3 块脚本留在所属期数/模块文件内（属于内容本身）。
 *   - feed/sitemap：若 ROOT/feed.xml、ROOT/sitemap.xml 存在，解析为
 *     data/rss-meta.json、data/rss-extras-meta.json、data/sitemap-meta.json，
 *     供 build.mjs 逐字段原样复用（D7/D8/D9/D10 的数据基础）。
 * 不篡改任何文本、链接、属性与换行；重建自检（样式/脚本原样拼回）失败即退出。
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';

const ROOT = process.cwd();
const SOURCE_HTML = path.join(ROOT, 'index.html');
const BACKUP_BASELINE = path.join(ROOT, 'build-meta', 'baseline-v5-index.html');
const SITE_BASE_URL = 'https://bosenc96-max.github.io/bosen-morning-briefing/';
const FIRST_ISSUE_DATE = '2026-11-01';

function hashBuffer(buf, algo = 'md5') {
  return crypto.createHash(algo).update(buf).digest('hex');
}

// D3：wc -l 口径——行数 = 换行符个数（文件以换行结尾时）；否则换行符个数 + 1。
function countLines(text) {
  if (text === '') return 0;
  const nl = (text.match(/\n/g) || []).length;
  return text.endsWith('\n') ? nl : nl + 1;
}

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function fail(msg) {
  console.error(`[EXTRACT ERROR] ${msg}`);
  process.exit(1);
}

// D4：完整 40 位 SHA；非 git 目录时为 'unknown'（由调用方在流水线外核对）。
function getGitHead() {
  try {
    return execSync('git rev-parse HEAD', { encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
}

function dateToIssueNum(dateStr) {
  const d0 = new Date(`${FIRST_ISSUE_DATE}T00:00:00Z`);
  const d1 = new Date(`${dateStr}T00:00:00Z`);
  return Math.round((d1 - d0) / 86400000) + 1;
}

function parseColophon(panelText) {
  const m = panelText.match(/第\s*(\d+)\s*期\s*·\s*(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日/);
  if (!m) return null;
  const mm = String(m[3]).padStart(2, '0');
  const dd = String(m[4]).padStart(2, '0');
  return { issueNum: Number(m[1]), date: `${m[2]}-${mm}-${dd}` };
}

// ---- 0. 硬 Guard（2026-12-05，Bosen 定；小森 C 方案）----
// 分拆架构下绝对禁止运行本工具：它会把懒加载占位当成真实内容，
// 静默覆盖 data/extras/breaking.html / about.html（135/132 字节），
// 且组装自检只查存在不查体积、查不出来。检测到分拆结构即硬拒绝，
// 不修改任何文件。无条件拒绝，不留 --force / 环境变量绕过口。
function splitStaticGuard() {
  const templatePath = path.join(ROOT, 'src', 'index.template.html');
  if (fs.existsSync(templatePath)) {
    console.error('[EXTRACT FATAL GUARD] 检测到分拆结构（src/index.template.html 存在）：本工具禁止在分拆版上运行，已拒绝，未修改任何文件。');
    process.exit(1);
  }
  if (!fs.existsSync(SOURCE_HTML)) return; // 让后续 main() 的 fail 正常报错
  const stat = fs.statSync(SOURCE_HTML);
  if (stat.size < 300 * 1024) {
    console.error(`[EXTRACT FATAL GUARD] 检测到分拆结构（index.html 仅 ${stat.size} 字节，小于 300KB）：本工具禁止在分拆版上运行，已拒绝，未修改任何文件。`);
    process.exit(1);
  }
  const text = fs.readFileSync(SOURCE_HTML, 'utf8');
  if (/data-lazy-src/i.test(text)) {
    console.error('[EXTRACT FATAL GUARD] 检测到分拆结构（index.html 含 data-lazy-src 懒加载占位）：本工具禁止在分拆版上运行，已拒绝，未修改任何文件。');
    process.exit(1);
  }
}

function main() {
  splitStaticGuard();
  if (!fs.existsSync(SOURCE_HTML)) fail('未找到根目录 index.html');

  const rawBuf = fs.readFileSync(SOURCE_HTML);
  const rawText = rawBuf.toString('utf8');
  const lines = rawText.split('\n');
  // split('\n') 在文件以换行结尾时末尾多一个空元素；去掉它，使 lines[i] 对应第 i+1 行。
  if (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();
  const totalLines = countLines(rawText);
  if (lines.length !== totalLines) fail(`行数口径不一致：lines.length=${lines.length}，countLines=${totalLines}`);
  const md5 = hashBuffer(rawBuf, 'md5');
  const sha256 = hashBuffer(rawBuf, 'sha256');
  const commitSha = getGitHead();

  // ---- 1. 扫描 <style> / <script> 块（行号均为 1-based，含首尾标签行）----
  function findBlocks(tag) {
    const spans = [];
    let i = 0;
    while (i < lines.length) {
      const openIdx = lines[i].search(new RegExp(`<${tag}\\b`));
      if (openIdx === -1) { i++; continue; }
      const openLine = lines[i];
      if (!openLine.includes('>')) fail(`<${tag}> 开标签跨行（L${i + 1}），无法按行切分`);
      let k = i;
      let found = false;
      while (k < lines.length) {
        if (lines[k].includes(`</${tag}>`)) { found = true; break; }
        k++;
      }
      if (!found) fail(`<${tag}> 自 L${i + 1} 起无闭标签`);
      spans.push({ startLine: i + 1, endLine: k + 1, openTagLine: openLine, closeTagLine: lines[k] });
      i = k + 1;
    }
    return spans;
  }
  const styleSpans = findBlocks('style');
  const scriptSpans = findBlocks('script');
  if (styleSpans.length !== 2) fail(`样式块应为 2 个，实测 ${styleSpans.length} 个`);

  // 块内行掩码（扫描 view 与 section 时跳过脚本/样式内容）
  const masked = new Array(lines.length).fill(false);
  for (const s of [...styleSpans, ...scriptSpans]) {
    for (let k = s.startLine - 1; k <= s.endLine - 1; k++) masked[k] = true;
  }

  // ---- 2. 扫描 view 容器 ----
  const viewMarkerRe = /^(\s*)<(div|section)\b[^>]*\bid="(view-[^"]+)"/;
  const views = [];
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].includes('id="view-') && !viewMarkerRe.test(lines[i])) {
      fail(`view 开标签疑似跨行（L${i + 1}），无法按行切分：${lines[i].trim().slice(0, 100)}`);
    }
    const m = lines[i].match(viewMarkerRe);
    if (m) views.push({ startLine: i + 1, id: m[3], tag: m[2] });
  }
  if (views.length === 0) fail('未扫描到任何 view 容器');

  // div 深度匹配闭标签（跳过脚本/样式行与 HTML 注释）
  function matchingClose(startLine) {
    let depth = 0;
    let inComment = false;
    for (let i = startLine - 1; i < lines.length; i++) {
      if (masked[i]) continue;
      let ln = lines[i];
      if (inComment) {
        const end = ln.indexOf('-->');
        if (end === -1) continue;
        ln = ln.slice(end + 3);
        inComment = false;
      }
      // 去掉行内注释（多行注释起则进入 inComment 状态）
      let out = '';
      let j = 0;
      while (j < ln.length) {
        const c = ln.indexOf('<!--', j);
        if (c === -1) { out += ln.slice(j); break; }
        out += ln.slice(j, c);
        const e = ln.indexOf('-->', c + 4);
        if (e === -1) { inComment = true; break; }
        j = e + 3;
      }
      ln = out;
      const tags = ln.match(/<\/?div\b[^>]*>/g) || [];
      for (const t of tags) {
        if (t.startsWith('</')) {
          depth -= 1;
          if (depth === 0) return i + 1;
        } else if (!/\/\s*>$/.test(t)) {
          depth += 1;
        }
      }
    }
    return null;
  }
  for (const v of views) {
    v.endLine = matchingClose(v.startLine);
    if (!v.endLine) fail(`view #${v.id}（L${v.startLine}）无匹配闭标签`);
  }

  // ---- 3. 分类：期数 / 常青模块 ----
  const EXTRA_KEYS = ['archive', 'collections', 'weekly', 'breaking', 'anime', 'agent', 'about'];
  const issues = []; // 按文件出现顺序
  const extras = [];
  for (const v of views) {
    if (v.id === 'view-latest') {
      const panelText = lines.slice(v.startLine - 1, v.endLine).join('\n');
      const col = parseColophon(panelText);
      if (!col) fail('view-latest 面板内未找到刊首/报尾期号日期（第 NNN 期 · YYYY 年 MM 月 DD 日）');
      issues.push({ ...v, kind: 'issue', issueNum: col.issueNum, date: col.date, panelId: 'view-latest' });
    } else {
      const dm = v.id.match(/^view-(\d{4}-\d{2}-\d{2})$/);
      if (dm) {
        const issueNum = dateToIssueNum(dm[1]);
        const panelText = lines.slice(v.startLine - 1, v.endLine).join('\n');
        const col = parseColophon(panelText);
        if (col && col.issueNum !== issueNum) {
          fail(`面板 #${v.id} 期号不一致：日期推算第 ${issueNum} 期，报尾写第 ${col.issueNum} 期`);
        }
        if (col && col.date !== dm[1]) {
          fail(`面板 #${v.id} 日期不一致：view id 为 ${dm[1]}，报尾为 ${col.date}`);
        }
        issues.push({ ...v, kind: 'issue', issueNum, date: dm[1], panelId: v.id });
      } else {
        const key = v.id.replace(/^view-/, '');
        if (!EXTRA_KEYS.includes(key)) fail(`未知常青模块 view id：${v.id}`);
        extras.push({ ...v, kind: 'extra', key });
      }
    }
  }
  // 期号连续性
  const nums = issues.map((x) => x.issueNum).sort((a, b) => a - b);
  for (let n = 1; n <= nums.length; n++) {
    if (nums[n - 1] !== n) fail(`期号不连续：缺第 ${n} 期（现有 ${nums.join(', ')}）`);
  }

  // ---- 4. 落盘目录 ----
  const dirs = ['src', 'assets/css', 'assets/js', 'assets/js/parts', 'data/issues', 'data/extras', 'build-meta', 'scripts'];
  dirs.forEach((d) => ensureDir(path.join(ROOT, d)));

  // 锁定基线快照
  ensureDir(path.dirname(BACKUP_BASELINE));
  if (!fs.existsSync(BACKUP_BASELINE)) fs.writeFileSync(BACKUP_BASELINE, rawBuf);

  // ---- 5. 样式（D2 相关：记录首尾标签原文，供 monolith 原样重建）----
  function writeStyle(span, file) {
    const contentLines = lines.slice(span.startLine, span.endLine - 1); // 开标签行之后、闭标签行之前
    const css = contentLines.join('\n') + '\n';
    fs.writeFileSync(path.join(ROOT, file), css, 'utf8');
    return { file, startLine: span.startLine, endLine: span.endLine, openTagLine: span.openTagLine, closeTagLine: span.closeTagLine, lines: contentLines.length };
  }
  const mainStyle = writeStyle(styleSpans[0], 'assets/css/main.css');
  const flcalcStyle = writeStyle(styleSpans[1], 'assets/css/flcalc.css');

  // ---- 6. 期数文件（D1）----
  const issuesManifest = [];
  for (let idx = 0; idx < issues.length; idx++) {
    const v = issues[idx];
    // 期数文件延至全局文件顺序中下一个 view 的开标签行之前（其间空行一并收入），
    // 最后一个 view 则取自身闭标签行之后一行。
    const gIdx = views.findIndex((x) => x.startLine === v.startLine);
    const nextStart = gIdx + 1 < views.length ? views[gIdx + 1].startLine : v.endLine + 1;
    const fileLines = lines.slice(v.startLine - 1, nextStart - 1);
    const fileName = `${String(v.issueNum).padStart(3, '0')}.html`;
    fs.writeFileSync(path.join(ROOT, 'data/issues', fileName), fileLines.join('\n') + '\n', 'utf8');
    issuesManifest.push({
      issueNum: v.issueNum, date: v.date, panelId: v.panelId, file: `data/issues/${fileName}`,
      startLine: v.startLine, endLine: v.endLine, fileLines: fileLines.length,
    });
  }

  // ---- 7. 常青模块文件 + 组装序列（D1）----
  const extrasManifest = [];
  const extrasAssembly = [];
  for (let idx = 0; idx < extras.length; idx++) {
    const v = extras[idx];
    if (idx > 0) {
      const prev = extras[idx - 1];
      const rawLines = lines.slice(prev.endLine, v.startLine - 1); // 上一模块闭标签行之后、本模块开标签行之前
      extrasAssembly.push({ type: 'raw', lines: rawLines });
    }
    const fileLines = lines.slice(v.startLine - 1, v.endLine);
    const fileName = `${v.key}.html`;
    fs.writeFileSync(path.join(ROOT, 'data/extras', fileName), fileLines.join('\n') + '\n', 'utf8');
    extrasAssembly.push({ type: 'view', key: v.key, file: `data/extras/${fileName}` });
    extrasManifest.push({
      key: v.key, file: `data/extras/${fileName}`,
      startLine: v.startLine, endLine: v.endLine, fileLines: fileLines.length,
    });
  }
  // 校验：extras 组装序列拼回 == 基线 L<firstExtra.start>-L<lastExtra.end>
  const extrasRegionStart = extras[0].startLine;
  const extrasRegionEnd = extras[extras.length - 1].endLine;
  {
    const rebuilt = [];
    for (const seg of extrasAssembly) {
      if (seg.type === 'view') {
        rebuilt.push(...fs.readFileSync(path.join(ROOT, seg.file), 'utf8').split('\n').slice(0, -1));
      } else {
        rebuilt.push(...seg.lines);
      }
    }
    const orig = lines.slice(extrasRegionStart - 1, extrasRegionEnd);
    if (rebuilt.join('\n') !== orig.join('\n')) fail('常青模块组装自检失败：拼回内容与基线 extras 区域不一致');
  }

  // ---- 8. 脚本 parts（D2）----
  // 骨架脚本 = 不在任何 view 内、且不在 head（L1–45）内的 script 块。
  const headEndLine = 45;
  const inView = (s) => views.some((v) => s.startLine >= v.startLine && s.endLine <= v.endLine);
  const tailScripts = scriptSpans.filter((s) => !inView(s) && s.startLine > headEndLine);
  const headScripts = scriptSpans.filter((s) => !inView(s) && s.startLine <= headEndLine);
  const inViewScripts = scriptSpans.filter((s) => inView(s));
  const partsManifest = [];
  for (let idx = 0; idx < tailScripts.length; idx++) {
    const s = tailScripts[idx];
    const jsLines = lines.slice(s.startLine, s.endLine - 1); // 开标签行之后、闭标签行之前
    const fileName = `part-${String(idx + 1).padStart(2, '0')}.js`;
    fs.writeFileSync(path.join(ROOT, 'assets/js/parts', fileName), jsLines.join('\n') + '\n', 'utf8');
    // 下一块之前的间隔行原文逐行记录（注意：间隔行可能含空格，如 L26521 为 2 个空格，
    // 不能只记行数——只记行数会把 '  ' 重建成 ''，字节不等价）。
    const gapAfterLines = idx + 1 < tailScripts.length
      ? lines.slice(s.endLine, tailScripts[idx + 1].startLine - 1) : [];
    partsManifest.push({
      file: `assets/js/parts/${fileName}`, startLine: s.startLine, endLine: s.endLine,
      openTagLine: s.openTagLine, closeTagLine: s.closeTagLine, jsLines: jsLines.length,
      gapAfter: gapAfterLines.length, gapAfterLines,
    });
  }
  // 重建自检：parts + 间隔空行拼回 == 基线尾部脚本区原文
  {
    const rebuilt = [];
    for (let idx = 0; idx < partsManifest.length; idx++) {
      const p = partsManifest[idx];
      rebuilt.push(p.openTagLine);
      rebuilt.push(...fs.readFileSync(path.join(ROOT, p.file), 'utf8').split('\n').slice(0, -1));
      rebuilt.push(p.closeTagLine);
      rebuilt.push(...(p.gapAfterLines || []));
    }
    const orig = lines.slice(tailScripts[0].startLine - 1, tailScripts[tailScripts.length - 1].endLine);
    if (rebuilt.join('\n') !== orig.join('\n')) fail('脚本 parts 重建自检失败：拼回内容与基线尾部脚本区不一致');
  }
  // 样式重建自检
  for (const st of [mainStyle, flcalcStyle]) {
    const cssLines = fs.readFileSync(path.join(ROOT, st.file), 'utf8').split('\n').slice(0, -1);
    const rebuilt = [st.openTagLine, ...cssLines, st.closeTagLine].join('\n');
    const orig = lines.slice(st.startLine - 1, st.endLine).join('\n');
    if (rebuilt !== orig) fail(`样式 ${st.file} 重建自检失败`);
  }

  // ---- 9. feed / sitemap 元数据（D9/D10 的数据基础）----
  function parseFeedItems(feedText) {
    const channel = {};
    for (const f of ['title', 'link', 'description', 'language']) {
      const m = feedText.match(new RegExp(`<${f}>([\\s\\S]*?)</${f}>`));
      if (m) channel[f] = m[1];
    }
    const itemRe = /    <item>\n([\s\S]*?)\n    <\/item>/g;
    const items = [];
    let m;
    while ((m = itemRe.exec(feedText)) !== null) {
      const body = m[1];
      const get = (tag) => {
        const mm = body.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`));
        return mm ? mm[1] : '';
      };
      const guidM = body.match(/<guid isPermaLink="(true|false)">([\s\S]*?)<\/guid>/);
      items.push({
        title: get('title'), link: get('link'),
        guid: guidM ? guidM[2] : get('guid'),
        isPermaLink: guidM ? guidM[1] === 'true' : true,
        pubDate: get('pubDate'), description: get('description'),
        raw: `    <item>\n${body}\n    </item>`,
      });
    }
    return { channel, items };
  }
  let rssMeta = null;
  const feedPath = path.join(ROOT, 'feed.xml');
  if (fs.existsSync(feedPath)) {
    // 供 verify-parity 对比：旧 feed/sitemap 原文快照（构建产物不得擅自改动旧条目）。
    fs.copyFileSync(feedPath, path.join(ROOT, 'build-meta', 'baseline-feed.xml'));
    const feedText = fs.readFileSync(feedPath, 'utf8');
    const { channel, items } = parseFeedItems(feedText);
    rssMeta = {
      channel,
      order: items.map((it) => it.link),
      items: Object.fromEntries(items.map((it) => [it.link, it])),
      pending: {},
    };
    const extrasFeed = items.filter((it) => it.link.includes('#brk-'));
    fs.writeFileSync(path.join(ROOT, 'data/rss-extras-meta.json'),
      JSON.stringify(extrasFeed.map(({ title, link, guid, isPermaLink, pubDate, description }) =>
        ({ title, link, guid, isPermaLink, pubDate, description })), null, 2) + '\n', 'utf8');
    fs.writeFileSync(path.join(ROOT, 'data/rss-meta.json'), JSON.stringify(rssMeta, null, 2) + '\n', 'utf8');
  }
  let sitemapMeta = null;
  const sitemapPath = path.join(ROOT, 'sitemap.xml');
  if (fs.existsSync(sitemapPath)) {
    fs.copyFileSync(sitemapPath, path.join(ROOT, 'build-meta', 'baseline-sitemap.xml'));
    const smText = fs.readFileSync(sitemapPath, 'utf8');
    const urlRe = /  <url>\n([\s\S]*?)\n  <\/url>/g;
    const urls = [];
    let m;
    while ((m = urlRe.exec(smText)) !== null) {
      const body = m[1];
      const get = (tag) => {
        const mm = body.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`));
        return mm ? mm[1] : '';
      };
      urls.push({
        loc: get('loc'), lastmod: get('lastmod'),
        changefreq: get('changefreq'), priority: get('priority'),
        raw: `  <url>\n${body}\n  </url>`,
      });
    }
    sitemapMeta = { home: urls[0] || null, urls };
    fs.writeFileSync(path.join(ROOT, 'data/sitemap-meta.json'), JSON.stringify(sitemapMeta, null, 2) + '\n', 'utf8');
  }

  // ---- 10. 锁定基线报告 ----
  const baselineMeta = {
    lockedAt: new Date().toISOString(),
    commitSha, // D4：完整 40 位 SHA
    md5, sha256,
    totalLines, // D3：wc -l 口径
    hrefCount: (rawText.match(/\bhref=/g) || []).length,
    flcalcCount: (rawText.match(/flcalc/g) || []).length,
    styleBlocks: [mainStyle, flcalcStyle],
    issues: issuesManifest,
    extras: extrasManifest,
    extrasAssembly,
    scriptParts: partsManifest,
    headScripts: headScripts.map((s) => ({ startLine: s.startLine, endLine: s.endLine, note: '留在模板 head 中，不外链' })),
    inViewScripts: inViewScripts.map((s) => ({ startLine: s.startLine, endLine: s.endLine, note: '留在所属期数/模块文件内' })),
    totalViews: views.length,
    rssMeta: rssMeta ? { items: rssMeta.order.length, extras: rssMeta.order.filter((l) => l.includes('#brk-')).length } : null,
    sitemapMeta: sitemapMeta ? { urls: sitemapMeta.urls.length } : null,
  };
  fs.writeFileSync(
    path.join(ROOT, 'build-meta/locked-baseline.json'),
    JSON.stringify(baselineMeta, null, 2) + '\n',
    'utf8'
  );
  fs.writeFileSync(
    path.join(ROOT, 'build-meta/extract-manifest.json'),
    JSON.stringify({
      baselineMd5: md5, baselineSha256: sha256, commitSha, totalLines,
      issuesOrder: issuesManifest.map((x) => x.file),
      issues: issuesManifest, extras: extrasManifest, extrasAssembly,
      styles: [mainStyle, flcalcStyle], scriptParts: partsManifest,
    }, null, 2) + '\n',
    'utf8'
  );

  console.log('=== 锁定基线信息 ===');
  console.log(`Commit SHA : ${commitSha}`);
  console.log(`index.html : MD5=${md5} | SHA256=${sha256.slice(0, 16)}... | 总行数=${totalLines}`);
  console.log(`期数文件   : ${issuesManifest.length} 个（001–${String(nums.length).padStart(3, '0')}，文件顺序与基线一致）`);
  console.log(`常青模块   : ${extrasManifest.length} 个（${extrasManifest.map((x) => x.key).join(', ')}）`);
  console.log(`样式       : main.css（${mainStyle.lines} 行）+ flcalc.css（${flcalcStyle.lines} 行）`);
  console.log(`脚本 parts : ${partsManifest.length} 个（head 内 ${headScripts.length} 块留模板；view 内 ${inViewScripts.length} 块留内容文件）`);
  if (rssMeta) console.log(`RSS 元数据 : ${rssMeta.order.length} 项（含号外 ${rssMeta.order.filter((l) => l.includes('#brk-')).length} 项）`);
  if (sitemapMeta) console.log(`Sitemap 元数据 : ${sitemapMeta.urls.length} 个 URL`);
  console.log('[OK] extract-source 完成（样式/脚本/模块组装三项重建自检均通过）');
}

main();
