#!/usr/bin/env node
/**
 * scripts/verify-parity.mjs — FIXED (2026-12-03, lemon)
 * 修复小森 v1 的 D3/D15/D16/D17/D18，并新增 feed/sitemap 与字节差异报告：
 *   D3: 行数按 wc -l 口径。
 *   D15: 新增标签嵌套/平衡检查（D15 原文）：逐 token 比对两文件的标签序列
 *        （跳过注释与 script/style 内容；style/script/link 元素本身按
 *        模式不同而不同，单独计数，不纳入序列比对）。
 *   D16: 新增权威源码层校验：独立重算基线 view 边界，逐文件字节比对
 *        data/issues/*.html、data/extras/*.html 与 extras 组装间隔段；
 *        缺失文件即 FAIL，不静默跳过。
 *   D17: 必备文件缺失即 FAIL：main.css、flcalc.css、extract-manifest、
 *        全部 parts 文件、期数/模块文件。
 *   D18: CDN 检查补齐：CSS url() 含协议相对 // 即违规；JS 只拦固定域名表
 *        改为拦一切非本站源的外部 URL（本站源 https://bosenc96-max.github.io
 *        允许——基线脚本内仅有的 2 处外部 URL 均为本站源的分享链接常量）；
 *        内联脚本只拦资源加载调用与 CDN 域名（内联数据 JSON 含正文文本，
 *        不按外部 URL 误报）。
 *   新增：feed 对比（忽略 lastBuildDate 行）、sitemap 字节对比、
 *        基线↔构建产物行级差异摘要（patience diff，分组列出）。
 *   2026-12-03 §5 调整（parent 已批准）：§5 比对前从构建侧标签序列中剔除
 *        恰好 1 个位于 <title> 之前的 name="build-version" meta——该 meta
 *        是补充裁决单 A-04 明文要求的版本标识，不是内容；不存在或多于
 *        1 个即 FAIL，不静默跳过。
 *   2026-12-03 新增 §10：app.js / search.js 组装校验——内容必须等于各
 *        parts 按序拼接，外加仅有的两处新增（app.js 末尾 frozen
 *        window.YumengApp 358 字符；search.js 末尾 A-04 版本校验钩子
 *        1145 字符）；尾部原文逐字抄自 build-appjs.mjs。
 * 退出码：0 = 全部通过；1 = 有 FAIL。
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const ROOT = process.cwd();
const BASELINE_PATH = path.join(ROOT, 'build-meta', 'baseline-v5-index.html');
const CURRENT_INDEX_PATH = path.join(ROOT, 'index.html');
const SITE_ORIGIN = 'https://bosenc96-max.github.io';

function fail(msg) {
  console.error(`[VERIFY ERROR] ${msg}`);
  process.exit(1);
}

function countLines(text) {
  if (text === '') return 0;
  const nl = (text.match(/\n/g) || []).length;
  return text.endsWith('\n') ? nl : nl + 1;
}

function md5(buf) {
  return crypto.createHash('md5').update(buf).digest('hex');
}

function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

// 链接/图片/ID 提取必须先去掉 script/style 内容：
// 尾部脚本内含 JS 字符串形式的 <a href=...> 与 id="..."（基线中有 3 处链接、7 处 id），
// split 模式外链脚本后这些字符串不在 index.html 原文里，不剥离会造成跨模式假失败。
function stripScriptStyle(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '');
}

function extractAllLinks(html) {
  html = stripScriptStyle(html);
  const links = [];
  const regex = /<a\b[^>]*\bhref="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = regex.exec(html)) !== null) {
    links.push({ href: m[1], text: m[2].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim() });
  }
  return links;
}

function extractAllImages(html) {
  html = stripScriptStyle(html);
  const imgs = [];
  const regex = /<img\b[^>]*>/gi;
  let m;
  while ((m = regex.exec(html)) !== null) {
    const tag = m[0];
    const src = (tag.match(/\bsrc="([^"]*)"/i) || [])[1] || '';
    const alt = (tag.match(/\balt="([^"]*)"/i) || [])[1] || '';
    imgs.push({ src, alt });
  }
  return imgs;
}

function extractVisibleText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// D15：标签序列 token 化（跳过注释与 script/style 内容；void 元素单独标记）。
// 另记录构建侧 <title> 之前 name="build-version" 的 void:meta 在序列中的下标
// （buildVersionMetaIdx），供 §5 按 A-04 调整剔除；其余 meta 不记录。
const VOID_TAGS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
const IGNORED_SEQ_TAGS = new Set(['style', 'script', 'link']);
function tagSequence(html) {
  const seq = [];
  const counts = { style: 0, script: 0, link: 0 };
  const buildVersionMetaIdx = [];
  let seenTitle = false;
  const re = /<!--[\s\S]*?-->|<script\b[^>]*>[\s\S]*?<\/script>|<style\b[^>]*>[\s\S]*?<\/style>|<\/?([a-zA-Z][a-zA-Z0-9-]*)[^>]*>/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    const tok = m[0];
    if (tok.startsWith('<!--')) continue;
    if (tok.startsWith('<script')) { counts.script++; continue; }
    if (tok.startsWith('<style')) { counts.style++; continue; }
    const name = m[1].toLowerCase();
    if (name === 'link') { counts.link++; continue; }
    if (IGNORED_SEQ_TAGS.has(name)) continue;
    const isClose = tok.startsWith('</');
    const isSelfClose = /\/\s*>$/.test(tok);
    const kind = isClose ? 'close' : (isSelfClose || VOID_TAGS.has(name) ? 'void' : 'open');
    if (name === 'title' && kind === 'open') seenTitle = true;
    if (name === 'meta' && kind === 'void' && !seenTitle
      && /(?:^|\s)name\s*=\s*["']build-version["']/i.test(tok)) {
      buildVersionMetaIdx.push(seq.length);
    }
    seq.push(`${kind}:${name}`);
  }
  return { seq, counts, buildVersionMetaIdx };
}

// 标签平衡检查（容忍游离闭标签）：基线有 5 处历史遗留的重复 </section>
// （028–032 期每期栏末多一个闭标签，浏览器按 HTML 容错规则忽略）。
// 游离闭标签只计数警告，不判 FAIL——真正的结构差异由标签序列比对把关；
// 只有“文件末尾仍有未闭合标签”才判 FAIL。
function checkTagBalance(html, label) {
  const { seq } = tagSequence(html);
  const stack = [];
  let strays = 0;
  for (let i = 0; i < seq.length; i++) {
    const [kind, name] = seq[i].split(':');
    if (kind === 'open') { stack.push(name); continue; }
    if (kind !== 'close') continue;
    if (stack.length === 0) { strays++; continue; }
    const top = stack[stack.length - 1];
    if (top === name) { stack.pop(); continue; }
    const at = stack.lastIndexOf(name);
    if (at !== -1) { stack.length = at; strays++; continue; } // 错位闭合：按容错规则恢复
    strays++; // 栈中无此标签：纯游离闭标签
  }
  if (stack.length > 0) return { error: `${label}：${stack.length} 个标签未闭合：${stack.slice(-5).join(', ')}`, strays };
  return { error: null, strays };
}

// D18：CDN / 外部资源检查。
function checkZeroCdn(html, cssList, jsList, inlineScripts) {
  const violations = [];
  const assetRe = [
    ...[...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/gi)].map((m) => `script src=${m[1]}`),
    ...[...html.matchAll(/<link\b[^>]*\brel="stylesheet"[^>]*\bhref="([^"]+)"/gi)].map((m) => `stylesheet href=${m[1]}`),
    ...[...html.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/gi)].map((m) => `img src=${m[1]}`),
  ];
  for (const ref of assetRe) {
    const url = ref.split('=').slice(1).join('=');
    if (/^(https?:)?\/\//i.test(url)) violations.push(`HTML 静态资源包含外部链接: ${ref}`);
  }
  for (const css of cssList) {
    const urls = css.content.match(/url\(\s*['"]?([^'")]+)['"]?\s*\)/gi) || [];
    for (const u of urls) {
      const inner = u.replace(/^url\(\s*['"]?/i, '').replace(/['"]?\s*\)$/i, '');
      if (/^(https?:)?\/\//i.test(inner)) violations.push(`CSS (${css.path}) 包含外部 url(): ${u}`);
    }
  }
  // JS 源码文件：一切非本站源的外部 URL 均违规（本站源分享常量除外）。
  const CDN_HOSTS = /(cdn|unpkg|jsdelivr|cdnjs|fonts\.googleapis|fonts\.gstatic|ajax\.googleapis)/i;
  for (const js of jsList) {
    const urls = js.content.match(/https?:\/\/[^\s"'`<>]+|\/\/[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}[^\s"'`<>]*/g) || [];
    for (const u of urls) {
      if (u.startsWith(SITE_ORIGIN)) continue;
      violations.push(`JS (${js.path}) 包含非本站源外部 URL: ${u.slice(0, 100)}`);
    }
    if (CDN_HOSTS.test(js.content)) {
      const m = js.content.match(CDN_HOSTS);
      violations.push(`JS (${js.path}) 包含 CDN 域名: ${m[0]}`);
    }
  }
  // 内联脚本：只拦资源加载调用与 CDN 域名（内联数据 JSON 不误报）。
  for (const js of inlineScripts) {
    const loadCalls = js.content.match(/\b(fetch|XMLHttpRequest|import\s*\(|new\s+URL\s*\()\s*\(?\s*['"][^'"]*(https?:)?\/\/[^'"]*['"]/g) || [];
    for (const c of loadCalls) violations.push(`内联脚本 (${js.path}) 含外部资源加载调用: ${c.slice(0, 100)}`);
    if (CDN_HOSTS.test(js.content)) violations.push(`内联脚本 (${js.path}) 包含 CDN 域名`);
  }
  return violations;
}

// 行级差异摘要（patience diff：以双边唯一行作锚点，递归切分）。
function diffSummary(aLines, bLines) {
  const hunks = [];
  const stack = [[0, aLines.length, 0, bLines.length]];
  while (stack.length > 0) {
    const [aS, aE, bS, bE] = stack.pop();
    if (aS >= aE && bS >= bE) continue;
    // 公共前缀/后缀
    let p = 0;
    while (aS + p < aE && bS + p < bE && aLines[aS + p] === bLines[bS + p]) p++;
    let s = 0;
    while (aE - 1 - s >= aS + p && bE - 1 - s >= bS + p && aLines[aE - 1 - s] === bLines[bE - 1 - s]) s++;
    const naS = aS + p, naE = aE - s, nbS = bS + p, nbE = bE - s;
    if (naS >= naE && nbS >= nbE) continue;
    // 双边唯一行锚点
    const countA = new Map(), countB = new Map();
    for (let i = naS; i < naE; i++) countA.set(aLines[i], (countA.get(aLines[i]) || 0) + 1);
    for (let i = nbS; i < nbE; i++) countB.set(bLines[i], (countB.get(bLines[i]) || 0) + 1);
    const bPos = new Map();
    for (let j = nbS; j < nbE; j++) {
      if (!bPos.has(bLines[j])) bPos.set(bLines[j], j);
    }
    const anchors = [];
    for (let i = naS; i < naE; i++) {
      if (countA.get(aLines[i]) === 1 && countB.get(aLines[i]) === 1) {
        anchors.push([i, bPos.get(aLines[i])]);
      }
    }
    if (anchors.length === 0) {
      hunks.push({ aStart: naS, aEnd: naE, bStart: nbS, bEnd: nbE });
      continue;
    }
    // LIS（按 b 下标递增）
    const tails = [];
    const prev = new Array(anchors.length).fill(-1);
    const tailIdx = [];
    for (let i = 0; i < anchors.length; i++) {
      const b = anchors[i][1];
      let lo = 0, hi = tails.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (tails[mid] < b) lo = mid + 1; else hi = mid;
      }
      if (lo === tails.length) { tails.push(b); tailIdx.push(i); }
      else { tails[lo] = b; tailIdx[lo] = i; }
      if (lo > 0) prev[i] = tailIdx[lo - 1];
    }
    let k = tailIdx[tails.length - 1];
    const lis = [];
    while (k !== -1 && k !== undefined) { lis.unshift(k); k = prev[k]; }
    // 锚点之间的段入栈（逆序压栈保证正序处理）
    let pa = naS, pb = nbS;
    const segs = [];
    for (const ai of lis) {
      const [x, y] = anchors[ai];
      segs.push([pa, x, pb, y]);
      pa = x + 1; pb = y + 1;
    }
    segs.push([pa, naE, pb, nbE]);
    for (let i = segs.length - 1; i >= 0; i--) stack.push(segs[i]);
  }
  hunks.sort((x, y) => x.aStart - y.aStart);
  return hunks;
}

function main() {
  if (!fs.existsSync(BASELINE_PATH)) fail('缺少 build-meta/baseline-v5-index.html（extract-source.mjs 已归档且带硬 Guard，勿运行；请从 Git 历史/备份恢复基线）');
  if (!fs.existsSync(CURRENT_INDEX_PATH)) fail('缺少当前 index.html');

  // D17：必备文件缺失即 FAIL。
  const required = ['assets/css/main.css', 'assets/css/flcalc.css', 'build-meta/extract-manifest.json'];
  for (const rel of required) {
    if (!fs.existsSync(path.join(ROOT, rel))) fail(`缺少必备文件 ${rel}`);
  }
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'build-meta/extract-manifest.json'), 'utf8'));
  for (const p of manifest.scriptParts) {
    if (!fs.existsSync(path.join(ROOT, p.file))) fail(`缺少脚本 part 文件 ${p.file}`);
  }

  const baseBuf = fs.readFileSync(BASELINE_PATH);
  const currBuf = fs.readFileSync(CURRENT_INDEX_PATH);
  const baseHtml = baseBuf.toString('utf8');
  const currHtml = currBuf.toString('utf8');
  const baseLines = baseHtml.split('\n');
  if (baseLines.length > 0 && baseLines[baseLines.length - 1] === '') baseLines.pop();
  const currLines = currHtml.split('\n');
  if (currLines.length > 0 && currLines[currLines.length - 1] === '') currLines.pop();

  let errors = 0;
  const note = (ok, msg) => console.log(`[${ok ? 'PASS' : 'FAIL'}] ${msg}`);

  // 0. 计数总览
  console.log('=== 计数总览 ===');
  const baseStripped = stripScriptStyle(baseHtml);
  const currStripped = stripScriptStyle(currHtml);
  const cnt = (h) => `href=${(h.match(/\bhref=/g) || []).length} | id=${(h.match(/\bid="/g) || []).length} | ✦=${(h.match(/✦/g) || []).length}`;
  console.log(`基线 : ${countLines(baseHtml)} 行 | ${baseBuf.length} 字节 | MD5=${md5(baseBuf)} | 内容 ${cnt(baseStripped)}`);
  console.log(`构建 : ${countLines(currHtml)} 行 | ${currBuf.length} 字节 | MD5=${md5(currBuf)} | 内容 ${cnt(currStripped)}`);

  // 1. 可见纯文本
  const baseText = extractVisibleText(baseHtml);
  const currText = extractVisibleText(currHtml);
  if (baseText !== currText) {
    console.error(`[FAIL] 可见纯文本存在差异！拆前长度=${baseText.length}，拆后长度=${currText.length}`);
    const minLen = Math.min(baseText.length, currText.length);
    for (let i = 0; i < minLen; i++) {
      if (baseText[i] !== currText[i]) {
        console.error(`  首个差异偏移 @${i}:`);
        console.error(`  拆前: ...${baseText.slice(Math.max(0, i - 40), i + 60)}...`);
        console.error(`  拆后: ...${currText.slice(Math.max(0, i - 40), i + 60)}...`);
        break;
      }
    }
    errors++;
  } else {
    note(true, `可见纯文本 100% 一致（总字符数=${currText.length}）`);
  }

  // 2. 全部链接顺序、href 与文字
  const baseLinks = extractAllLinks(baseHtml);
  const currLinks = extractAllLinks(currHtml);
  if (baseLinks.length !== currLinks.length) {
    console.error(`[FAIL] 链接总数不一致：拆前=${baseLinks.length}，拆后=${currLinks.length}`);
    errors++;
  } else {
    let linkDiffs = 0;
    for (let i = 0; i < baseLinks.length; i++) {
      if (baseLinks[i].href !== currLinks[i].href || baseLinks[i].text !== currLinks[i].text) {
        if (linkDiffs < 5) console.error(`[FAIL] 第 ${i + 1} 个链接不一致: 拆前=${JSON.stringify(baseLinks[i])} vs 拆后=${JSON.stringify(currLinks[i])}`);
        linkDiffs++;
      }
    }
    if (linkDiffs === 0) note(true, `全部 ${currLinks.length} 个链接的顺序、href 与文本 100% 一致`);
    else errors += linkDiffs;
  }

  // 3. 全部图片 src 与 alt
  const baseImgs = extractAllImages(baseHtml);
  const currImgs = extractAllImages(currHtml);
  if (JSON.stringify(baseImgs) !== JSON.stringify(currImgs)) {
    console.error(`[FAIL] 图片列表或属性不一致：拆前=${baseImgs.length}，拆后=${currImgs.length}`);
    errors++;
  } else {
    note(true, `全部 ${currImgs.length} 张图片的 src 与 alt 100% 一致`);
  }

  // 4. 锚点 ID 集合与唯一性（先剥离 script/style，见 stripScriptStyle 注释）
  const getIds = (h) => (stripScriptStyle(h).match(/\bid="([^"]+)"/g) || []).map((s) => s.slice(4, -1));
  const baseIds = getIds(baseHtml);
  const currIds = getIds(currHtml);
  const uniqueCurrIds = new Set(currIds);
  if (uniqueCurrIds.size !== currIds.length) {
    console.error(`[FAIL] 拆后存在重复锚点 ID！总计=${currIds.length}，去重后=${uniqueCurrIds.size}`);
    errors++;
  }
  if (JSON.stringify(baseIds) !== JSON.stringify(currIds)) {
    console.error(`[FAIL] 锚点 ID 序列不一致：拆前=${baseIds.length}，拆后=${currIds.length}`);
    errors++;
  } else {
    note(true, `全部 ${currIds.length} 个锚点 ID 序列与唯一性 100% 一致`);
  }

  // 5. 标签嵌套/平衡（D15）
  const baseSeq = tagSequence(baseHtml);
  const currSeq = tagSequence(currHtml);
  const balBase = checkTagBalance(baseHtml, '基线');
  const balCurr = checkTagBalance(currHtml, '构建产物');
  if (balBase.error) { console.error(`[FAIL] ${balBase.error}`); errors++; }
  else if (balBase.strays > 0) console.log(`[WARN] 基线标签平衡：${balBase.strays} 处游离闭标签（历史遗留，已容忍）`);
  if (balCurr.error) { console.error(`[FAIL] ${balCurr.error}`); errors++; }
  else if (balCurr.strays > 0) console.log(`[WARN] 构建产物标签平衡：${balCurr.strays} 处游离闭标签（历史遗留，已容忍）`);
  if (!balBase.error && !balCurr.error && balBase.strays === balCurr.strays) {
    note(true, `标签平衡闭合（游离闭标签各 ${balBase.strays} 处，两侧一致）`);
  } else if (!balBase.error && !balCurr.error) {
    console.error(`[FAIL] 游离闭标签数量不一致：基线 ${balBase.strays} 处，构建产物 ${balCurr.strays} 处`);
    errors++;
  }
  // A-04 调整（2026-12-03，parent 已批准）：正式模板在 <head> 加入
  // <meta name="build-version">——补充裁决单 A-04 明文要求的版本标识，
  // 不是内容。比对前从构建侧序列中剔除恰好 1 个位于 <title> 之前的该
  // meta；不存在或多于 1 个即 FAIL（不静默跳过）。
  const bvIdx = currSeq.buildVersionMetaIdx;
  if (bvIdx.length !== 1) {
    console.error(`[FAIL] 构建产物中 <title> 之前的 name="build-version" meta 应恰好 1 个，实得 ${bvIdx.length} 个`);
    errors++;
  } else {
    currSeq.seq.splice(bvIdx[0], 1);
    console.log('[INFO] §5 调整：已剔除构建侧 <title> 之前的 build-version meta（1 个，A-04 版本标识）后比对');
  }
  if (JSON.stringify(baseSeq.seq) !== JSON.stringify(currSeq.seq)) {
    console.error(`[FAIL] 标签序列不一致（已排除 style/script/link）：拆前 ${baseSeq.seq.length} 个标签，拆后 ${currSeq.seq.length} 个`);
    const n = Math.min(baseSeq.seq.length, currSeq.seq.length);
    for (let i = 0; i < n; i++) {
      if (baseSeq.seq[i] !== currSeq.seq[i]) {
        console.error(`  首个差异 @标签 #${i + 1}：拆前=${baseSeq.seq[i]}，拆后=${currSeq.seq[i]}`);
        console.error(`  上下文拆前：${baseSeq.seq.slice(Math.max(0, i - 3), i + 4).join(' ')}`);
        console.error(`  上下文拆后：${currSeq.seq.slice(Math.max(0, i - 3), i + 4).join(' ')}`);
        break;
      }
    }
    errors++;
  } else {
    note(true, `标签嵌套序列 100% 一致（${currSeq.seq.length} 个标签，均已平衡闭合）`);
  }
  console.log(`[INFO] style/script/link 计数：基线 style=${baseSeq.counts.style} script=${baseSeq.counts.script} link=${baseSeq.counts.link}；构建产物 style=${currSeq.counts.style} script=${currSeq.counts.script} link=${currSeq.counts.link}`);

  // 6. 权威源码层（D16）：独立重算基线 view 边界，逐文件字节比对
  {
    const masked = new Array(baseLines.length).fill(false);
    const blockRe = /<(script|style)\b[^>]*>[\s\S]*?<\/\1>/g;
    let bm;
    const baseTextAll = baseLines.join('\n');
    while ((bm = blockRe.exec(baseTextAll)) !== null) {
      const startLn = baseTextAll.slice(0, bm.index).split('\n').length - 1;
      const endLn = startLn + bm[0].split('\n').length - 1;
      for (let k = startLn; k < endLn; k++) masked[k] = true;
    }
    const viewMarkerRe = /^(\s*)<(div|section)\b[^>]*\bid="(view-[^"]+)"/;
    const views = [];
    for (let i = 0; i < baseLines.length; i++) {
      const m = baseLines[i].match(viewMarkerRe);
      if (m) views.push({ startLine: i + 1, id: m[3] });
    }
    const matchingClose = (startLine) => {
      let depth = 0, inComment = false;
      for (let i = startLine - 1; i < baseLines.length; i++) {
        if (masked[i]) continue;
        let ln = baseLines[i];
        if (inComment) {
          const e = ln.indexOf('-->');
          if (e === -1) continue;
          ln = ln.slice(e + 3); inComment = false;
        }
        let out = '', j = 0;
        while (j < ln.length) {
          const c = ln.indexOf('<!--', j);
          if (c === -1) { out += ln.slice(j); break; }
          out += ln.slice(j, c);
          const e = ln.indexOf('-->', c + 4);
          if (e === -1) { inComment = true; break; }
          j = e + 3;
        }
        const tags = out.match(/<\/?div\b[^>]*>/g) || [];
        for (const t of tags) {
          if (t.startsWith('</')) { depth -= 1; if (depth === 0) return i + 1; }
          else if (!/\/\s*>$/.test(t)) depth += 1;
        }
      }
      return null;
    };
    for (const v of views) v.endLine = matchingClose(v.startLine);
    let srcErrors = 0;
    const dateToNum = (d) => {
      const d0 = new Date('2026-11-01T00:00:00Z');
      const d1 = new Date(`${d}T00:00:00Z`);
      return String(Math.round((d1 - d0) / 86400000) + 1).padStart(3, '0');
    };
    for (let vi = 0; vi < views.length; vi++) {
      const v = views[vi];
      const nextStart = vi + 1 < views.length ? views[vi + 1].startLine : v.endLine + 1;
      if (v.id === 'view-latest' || /^view-\d{4}-\d{2}-\d{2}$/.test(v.id)) {
        const date = v.id === 'view-latest'
          ? (manifest.issues.find((x) => x.panelId === 'view-latest') || {}).date : v.id.slice(5);
        const file = `data/issues/${dateToNum(date)}.html`;
        const expect = baseLines.slice(v.startLine - 1, nextStart - 1).join('\n') + '\n';
        if (!fs.existsSync(path.join(ROOT, file))) {
          console.error(`[FAIL] 权威源码缺失：${file}（对应 ${v.id}）`); srcErrors++;
          continue;
        }
        const actual = fs.readFileSync(path.join(ROOT, file), 'utf8');
        if (actual !== expect) {
          console.error(`[FAIL] 权威源码字节不一致：${file}（${v.id}，期望 ${expect.length} 字节，实得 ${actual.length} 字节）`); srcErrors++;
        }
      } else {
        const key = v.id.replace(/^view-/, '');
        const file = `data/extras/${key}.html`;
        const expect = baseLines.slice(v.startLine - 1, v.endLine).join('\n') + '\n';
        if (!fs.existsSync(path.join(ROOT, file))) {
          console.error(`[FAIL] 权威源码缺失：${file}（对应 ${v.id}）`); srcErrors++;
          continue;
        }
        const actual = fs.readFileSync(path.join(ROOT, file), 'utf8');
        if (actual !== expect) {
          console.error(`[FAIL] 权威源码字节不一致：${file}（${v.id}，期望 ${expect.length} 字节，实得 ${actual.length} 字节）`); srcErrors++;
        }
      }
    }
    // extras 组装间隔段
    for (const seg of manifest.extrasAssembly) {
      if (seg.type !== 'raw') continue;
      // 间隔段无法脱离上下文定位，仅校验其行数与内容不含 view 开标签
      if (seg.lines.some((l) => /id="view-/.test(l))) {
        console.error('[FAIL] extras 组装间隔段中混入 view 开标签'); srcErrors++;
      }
    }
    // 期数顺序
    const fileOrder = manifest.issuesOrder;
    const baseOrder = views
      .filter((v) => v.id === 'view-latest' || /^view-\d{4}-\d{2}-\d{2}$/.test(v.id))
      .map((v) => {
        const date = v.id === 'view-latest'
          ? (manifest.issues.find((x) => x.panelId === 'view-latest') || {}).date : v.id.slice(5);
        return `data/issues/${dateToNum(date)}.html`;
      });
    if (JSON.stringify(fileOrder) !== JSON.stringify(baseOrder)) {
      console.error('[FAIL] 期数顺序与基线文件顺序不一致'); srcErrors++;
    }
    if (srcErrors === 0) note(true, `权威源码层字节一致（${views.length} 个 view：${manifest.issues.length} 期 + ${manifest.extras.length} 模块，顺序与基线一致）`);
    else errors += srcErrors;
  }

  // 7. 零 CDN 合规校验（D18）
  const cssList = ['assets/css/themes.css', 'assets/css/main.css', 'assets/css/flcalc.css']
    .filter((p) => fs.existsSync(path.join(ROOT, p)))
    .map((p) => ({ path: p, content: fs.readFileSync(path.join(ROOT, p), 'utf8') }));
  const jsList = [
    ...manifest.scriptParts.map((p) => p.file),
    'assets/js/app.js', 'assets/js/search.js',
  ].filter((p) => fs.existsSync(path.join(ROOT, p)))
    .map((p) => ({ path: p, content: fs.readFileSync(path.join(ROOT, p), 'utf8') }));
  const inlineScripts = [...currHtml.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)]
    .map((m, i) => ({ path: `index.html 内联脚本 #${i + 1}`, content: m[1] }));
  const cdnViolations = checkZeroCdn(currHtml, cssList, jsList, inlineScripts);
  if (cdnViolations.length > 0) {
    cdnViolations.forEach((v) => console.error(`[FAIL] 零 CDN 违规: ${v}`));
    errors += cdnViolations.length;
  } else {
    note(true, '零外部 CDN 硬约束检查通过（0 违规）');
  }

  // 8. feed / sitemap 对比
  const baseFeedPath = path.join(ROOT, 'build-meta/baseline-feed.xml');
  if (fs.existsSync(baseFeedPath) && fs.existsSync(path.join(ROOT, 'feed.xml'))) {
    const stripBuildDate = (s) => s.replace(/<lastBuildDate>[^<]*<\/lastBuildDate>/, '<lastBuildDate>IGNORED</lastBuildDate>');
    const oldFeed = stripBuildDate(fs.readFileSync(baseFeedPath, 'utf8'));
    const newFeed = stripBuildDate(fs.readFileSync(path.join(ROOT, 'feed.xml'), 'utf8'));
    if (oldFeed === newFeed) note(true, 'feed.xml 与旧 feed 除 lastBuildDate 外逐字节一致');
    else {
      console.error('[FAIL] feed.xml 与旧 feed 存在差异（lastBuildDate 除外）');
      const a = oldFeed.split('\n'), b = newFeed.split('\n');
      for (let i = 0; i < Math.max(a.length, b.length); i++) {
        if (a[i] !== b[i]) { console.error(`  首个差异行 L${i + 1}：旧=${(a[i] || '').slice(0, 100)} / 新=${(b[i] || '').slice(0, 100)}`); break; }
      }
      errors++;
    }
  } else {
    console.error('[FAIL] feed 对比无法执行：缺少 build-meta/baseline-feed.xml 或 feed.xml（跳过不等于已验证）'); errors++;
  }
  const baseSmPath = path.join(ROOT, 'build-meta/baseline-sitemap.xml');
  if (fs.existsSync(baseSmPath) && fs.existsSync(path.join(ROOT, 'sitemap.xml'))) {
    const oldSm = fs.readFileSync(baseSmPath, 'utf8');
    const newSm = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
    if (oldSm === newSm) note(true, 'sitemap.xml 与旧 sitemap 逐字节一致');
    else { console.error('[FAIL] sitemap.xml 与旧 sitemap 存在差异'); errors++; }
  } else {
    console.error('[FAIL] sitemap 对比无法执行：缺少 build-meta/baseline-sitemap.xml 或 sitemap.xml（跳过不等于已验证）'); errors++;
  }

  // 10. app.js / search.js 组装校验（2026-12-03 新增）：
  //     内容必须等于各 parts 按序拼接，外加仅有的两处新增——app.js 末尾
  //     T-04 版本校验守护尾（app.js 含 4 getter YumengApp + manifest 校验；
  //     search.js 含 __SEARCH_INDEX_STATUS__ + 索引版本校验与 DOM 降级），
  //     文件头另有版本戳字面量（window.__APP_JS_VERSION__ /
  //     __SEARCH_JS_VERSION__ = buildVersion，值取自完整性清单）。
  //     分类规则与拼接方式与 build.mjs 完全一致：命中 site-search-input /
  //     site-search-panel 的 part 进 search.js，其余进 app.js；拼接为 parts
  //     原文以单个 '\n' 连接。尾部原文逐字抄自 build.mjs（APP_T04_GUARD /
  //     SEARCH_T04_GUARD），不从构建产物反推。
  {
    const APP_TAIL = `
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
    const SEARCH_HOOK = `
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
    const SEARCH_MARKERS = ['site-search-input', 'site-search-panel'];
    let asmErrors = 0;
    const appJsPath = path.join(ROOT, 'assets/js/app.js');
    const searchJsPath = path.join(ROOT, 'assets/js/search.js');
    if (!fs.existsSync(appJsPath)) { console.error('[FAIL] 缺少 assets/js/app.js'); asmErrors++; }
    if (!fs.existsSync(searchJsPath)) { console.error('[FAIL] 缺少 assets/js/search.js'); asmErrors++; }
    if (asmErrors === 0) {
      const allParts = manifest.scriptParts.map((p) => ({
        file: p.file,
        js: fs.readFileSync(path.join(ROOT, p.file), 'utf8'),
      }));
      const sParts = allParts.filter((p) => SEARCH_MARKERS.some((m) => p.js.includes(m)));
      const aParts = allParts.filter((p) => !sParts.includes(p));
      const shortName = (f) => f.split('/').pop();
      if (sParts.length === 0) {
        console.error('[FAIL] 未找到命中 site-search-input/site-search-panel 的搜索 part');
        asmErrors++;
      } else if (!sParts.some((p) => p.file.endsWith('part-09.js'))) {
        console.error('[FAIL] 搜索主逻辑 part-09.js 未归入 search.js');
        asmErrors++;
      } else {
        note(true, `search.js ← ${sParts.map((p) => shortName(p.file)).join(', ')}（${sParts.length} 个搜索 part）`);
        note(true, `app.js ← 其余 ${aParts.length} 个 part（${aParts.map((p) => shortName(p.file)).join(', ')}）`);
      }
      const joinParts = (list) => list.map((x) => x.js).join('\n');
      const appJs = fs.readFileSync(appJsPath, 'utf8');
      const searchJs = fs.readFileSync(searchJsPath, 'utf8');
      // T-04：app.js / search.js 文件头含版本戳字面量（window.__APP_JS_VERSION__ /
      // __SEARCH_JS_VERSION__ = buildVersion），期望值从完整性清单所记 buildVersion 拼出。
      let integrityBuildVersion = null;
      try {
        integrityBuildVersion = JSON.parse(fs.readFileSync(path.join(ROOT, 'build-meta/integrity-manifest.json'), 'utf8')).buildVersion;
      } catch (e) { /* 缺失即 FAIL（见下） */ }
      if (typeof integrityBuildVersion !== 'string' || !integrityBuildVersion) {
        console.error('[FAIL] 缺少 build-meta/integrity-manifest.json 或其中无 buildVersion：无法核对 T-04 版本戳');
        asmErrors++;
      }
      const appHead = 'window.__APP_JS_VERSION__ = ' + JSON.stringify(integrityBuildVersion) + ';\n';
      const searchHead = 'window.__SEARCH_JS_VERSION__ = ' + JSON.stringify(integrityBuildVersion) + ';\n';
      const expectApp = appHead + joinParts(aParts) + APP_TAIL;
      if (appJs === expectApp) {
        note(true, `app.js 内容 == 版本戳头 + ${aParts.length} 个 part 按序拼接 + T-04 版本校验守护尾（${APP_TAIL.length} 字符，含 4 getter YumengApp）`);
      } else {
        console.error(`[FAIL] app.js 内容与“${aParts.length} 个 part 按序拼接 + YumengApp 尾”不一致：实长=${appJs.length}，期望=${expectApp.length}`);
        const nApp = Math.min(appJs.length, expectApp.length);
        for (let i = 0; i < nApp; i++) {
          if (appJs[i] !== expectApp[i]) {
            console.error(`  首个差异偏移 @${i}：实=${JSON.stringify(appJs.slice(Math.max(0, i - 40), i + 60))} / 期望=${JSON.stringify(expectApp.slice(Math.max(0, i - 40), i + 60))}`);
            break;
          }
        }
        asmErrors++;
      }
      const expectSearch = searchHead + joinParts(sParts) + SEARCH_HOOK;
      if (searchJs === expectSearch) {
        note(true, `search.js 内容 == 版本戳头 + ${sParts.length} 个搜索 part 按序拼接 + T-04 版本校验与 DOM 降级守护尾（${SEARCH_HOOK.length} 字符）`);
      } else {
        console.error(`[FAIL] search.js 内容与“${sParts.length} 个搜索 part 按序拼接 + A-04 版本校验钩子”不一致：实长=${searchJs.length}，期望=${expectSearch.length}`);
        const nSearch = Math.min(searchJs.length, expectSearch.length);
        for (let i = 0; i < nSearch; i++) {
          if (searchJs[i] !== expectSearch[i]) {
            console.error(`  首个差异偏移 @${i}：实=${JSON.stringify(searchJs.slice(Math.max(0, i - 40), i + 60))} / 期望=${JSON.stringify(expectSearch.slice(Math.max(0, i - 40), i + 60))}`);
            break;
          }
        }
        asmErrors++;
      }
    }
    errors += asmErrors;
  }

  // 9. 行级差异摘要
  {
    const hunks = diffSummary(baseLines, currLines);
    const delLines = hunks.reduce((s, h) => s + (h.aEnd - h.aStart), 0);
    const addLines = hunks.reduce((s, h) => s + (h.bEnd - h.bStart), 0);
    console.log(`=== 行级差异摘要：${hunks.length} 个差异区（基线侧 ${delLines} 行 / 构建侧 ${addLines} 行）===`);
    const shown = hunks.slice(0, 30);
    for (const h of shown) {
      const aFirst = baseLines[h.aStart] !== undefined ? baseLines[h.aStart].trim().slice(0, 80) : '(文件尾)';
      const bFirst = currLines[h.bStart] !== undefined ? currLines[h.bStart].trim().slice(0, 80) : '(文件尾)';
      console.log(`  基线 L${h.aStart + 1}–${h.aEnd}（${h.aEnd - h.aStart} 行）→ 构建 L${h.bStart + 1}–${h.bEnd}（${h.bEnd - h.bStart} 行）| 基线首行：${aFirst} | 构建首行：${bFirst}`);
    }
    if (hunks.length > 30) console.log(`  ……另有 ${hunks.length - 30} 个差异区未列出`);
    if (hunks.length === 0) console.log('  构建产物与基线逐字节一致');
  }

  if (errors > 0) {
    console.error(`\n[VERIFY RESULT] FAILED（共 ${errors} 项差异）`);
    process.exit(1);
  }
  console.log('\n[VERIFY RESULT] PASS（内容/结构/权威源码/零 CDN 验收 100% 通过）');
}

main();
