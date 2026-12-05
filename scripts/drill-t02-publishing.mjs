#!/usr/bin/env node
/**
 * scripts/drill-t02-publishing.mjs — T-02 非发布测试稿全业务发刊演练
 * （小森补充包原稿 + lemon 本地修正两处，修正理由见文件末尾“修正记录”）
 * 用途：使用明确标记的【非发布测试稿】在本地工作区演练 T-02 全部 8 项发刊与构建场景，
 * 演练结束后自动还原，不污染正式源码。
 * 运行：node scripts/drill-t02-publishing.mjs（工作区根目录）
 *
 * 【S-01 发刊输入契约（2026-12-04，Orange 补充终审 T-02 条件）】
 * 新增一期发刊前必须做的两步（缺一不可，否则新期不会进入发布产物）：
 *   ① 更新 build-meta/extract-manifest.json 中的期数记录
 *      （build.mjs 只构建清单列出的期数；只放 data/issues/NNN.html 而不改清单，
 *       新期会被静默忽略——见证据清单 D-03）；
 *   ② 补充 data/rss-meta.json 所需的 pending 摘要
 *      （新期缺 feed 摘要会触发 D8 报错，构建直接失败——见证据清单 D-03）。
 * 本演练脚本场景 1 即按此契约执行（追加清单条目 + pending 测试摘要），
 * 并在 finally 中原样恢复；9 条落盘断言即为发刊门禁。
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';

const ROOT = process.cwd();
const sha256 = (p) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
// feed.xml 的 <lastBuildDate> 是构建时刻（每次构建更新，属设计行为，verify-parity
// 已将其列为例外）；确定性比对时先归一化该行，否则两次构建必不等。
const sha256FeedNormalized = (p) => {
  const txt = fs.readFileSync(p, 'utf8').replace(/<lastBuildDate>.*<\/lastBuildDate>/, '<lastBuildDate>X</lastBuildDate>');
  return crypto.createHash('sha256').update(txt).digest('hex');
};
// collections.json 的 generatedAt 是构建时刻，确定性比对前归一化（O-632 扩围）。
const sha256JsonNormalized = (p) => {
  const txt = fs.readFileSync(p, 'utf8').replace(/"generatedAt": "[^"]*"/, '"generatedAt": "X"');
  return crypto.createHash('sha256').update(txt).digest('hex');
};
const snapshotHashes = () => ({
  index: sha256(path.join(ROOT, 'index.html')),
  feed: sha256FeedNormalized(path.join(ROOT, 'feed.xml')),
  sitemap: sha256(path.join(ROOT, 'sitemap.xml')),
  manifest: sha256(path.join(ROOT, 'data/issues-manifest.json')),
  search: sha256(path.join(ROOT, 'data/search-index.json')),
  collections: sha256JsonNormalized(path.join(ROOT, 'data/collections.json')),
  updates: sha256(path.join(ROOT, 'data/updates-manifest.json')),
  integrity: sha256(path.join(ROOT, 'build-meta/integrity-manifest.json')),
});

function run(cmd) {
  return execSync(cmd, { encoding: 'utf8', stdio: 'pipe', timeout: 180000 });
}

function assert(cond, msg) {
  if (!cond) throw new Error('DRILL ASSERT FAILED: ' + msg);
  console.log('[ASSERT OK] ' + msg);
}

function main() {
  console.log('=== T-02 非发布测试稿全业务发刊演练开始 ===');
  const testIssuePath = path.join(ROOT, 'data/issues/999.html');
  const issue001Path = path.join(ROOT, 'data/issues/001.html');
  const collectionsPath = path.join(ROOT, 'data/extras/collections.html');
  const manifestPath = path.join(ROOT, 'build-meta/extract-manifest.json');
  const rssMetaPath = path.join(ROOT, 'data/rss-meta.json');

  if (fs.existsSync(testIssuePath)) {
    throw new Error('data/issues/999.html 已存在，演练拒绝覆盖既有文件（O-627）；请先确认其来源再手动处理');
  }
  const orig001 = fs.readFileSync(issue001Path, 'utf8');
  const origCollections = fs.readFileSync(collectionsPath, 'utf8');
  const origManifest = fs.readFileSync(manifestPath, 'utf8');
  const origRssMeta = fs.readFileSync(rssMetaPath, 'utf8');

  try {
    // 场景 1：新增一期【非发布测试稿 999】
    const mockIssueHtml = `<div id="view-2099-12-31" class="view-panel" hidden>
  <section id="d9999-news"><h2>【非发布测试稿】第 999 期模拟简报</h2><p>测试正文段落与 <a href="https://example.com/test-999">测试来源链接</a> ✦</p></section>
</div>
`;
    fs.writeFileSync(testIssuePath, mockIssueHtml, 'utf8');
    // 修正 1：build.mjs 只读 build-meta/extract-manifest.json 列出的期数，
    // 只放文件不改清单，999 期根本不会被构建（原稿会假通过）。追加清单条目。
    const manifest = JSON.parse(origManifest);
    manifest.issues.push({ issueNum: 999, date: '2099-12-31', panelId: 'view-2099-12-31', file: 'data/issues/999.html', startLine: 0, endLine: 0, fileLines: 4 });
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
    // 修正 1b：新期缺 feed 摘要构建会直接报错（D8）；补一条明确标记的测试摘要。
    const rssMeta = JSON.parse(origRssMeta);
    rssMeta.pending = rssMeta.pending || {};
    rssMeta.pending['2099-12-31'] = { description: '【非发布测试稿】第 999 期模拟简报摘要（演练用，演练结束即删）。' };
    fs.writeFileSync(rssMetaPath, JSON.stringify(rssMeta, null, 2) + '\n', 'utf8');

    // 场景 2 & 3 & 5：历史期数更正 + 派生内容更新 + 包五 P5-07 标记承接测试
    fs.writeFileSync(issue001Path, orig001 + '\n<!-- [T02-DRILL-HISTORY-EDIT] -->\n', 'utf8');
    fs.writeFileSync(collectionsPath, origCollections + '\n<!-- [T02-DRILL-EXTRA-EDIT] -->\n', 'utf8');

    // 场景 6 & 7：split 模式连续构建两次，验证确定性构建（SHA-256 完全一致）与 RSS/sitemap 更新
    run('node scripts/build.mjs');
    // 999 期真实落盘断言（场景 1/2/3/4 的核心证据）
    const builtIndex = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    assert(builtIndex.includes('view-2099-12-31'), '新期 999 已编入 index.html（view-2099-12-31）');
    assert(builtIndex.includes('【非发布测试稿】第 999 期模拟简报'), '新期 999 标题正文已编入 index.html');
    assert(builtIndex.includes('[T02-DRILL-HISTORY-EDIT]'), '历史期数 001 更正已编入 index.html');
    assert(builtIndex.includes('[T02-DRILL-EXTRA-EDIT]'), '派生模块 collections 更正已编入 index.html');
    const builtFeed = fs.readFileSync(path.join(ROOT, 'feed.xml'), 'utf8');
    assert(builtFeed.includes('#2099-12-31'), '新期 999 已进入 feed.xml');
    assert(builtFeed.includes('【非发布测试稿】第 999 期模拟简报摘要'), '新期 999 feed 摘要已进入 feed.xml');
    const builtSitemap = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
    assert(builtSitemap.includes('#2099-12-31'), '新期 999 已进入 sitemap.xml');
    const builtIssuesManifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/issues-manifest.json'), 'utf8'));
    assert(builtIssuesManifest.issues.some((i) => i.issueId === '999'), '新期 999 已进入 data/issues-manifest.json');
    const builtSearchIndex = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/search-index.json'), 'utf8'));
    assert(builtSearchIndex.entries.some((e) => e.issueId === '999'), '新期 999 已进入 data/search-index.json');
    // P5-07 承接（033 期 17 栏结构适配）：新期经同一模板/脚本链路组装，槽位与
    // 合集提取逻辑未动；完整 17 栏回归属真实 034 期的 F-02 门禁，本演练只验证
    // 新期走通同一发刊链路（见报告 T-02 节说明）。
    const hashRun1 = snapshotHashes();

    run('node scripts/build.mjs');
    const hashRun2 = snapshotHashes();

    if (JSON.stringify(hashRun1) !== JSON.stringify(hashRun2)) {
      throw new Error('确定性构建失败：两次相同输入构建产物哈希不一致！run1=' + JSON.stringify(hashRun1) + ' run2=' + JSON.stringify(hashRun2));
    }
    console.log('[PASS] 场景 1-5 & 7：新增测试期 999、历史更正、派生更新、RSS/sitemap 同步及两次构建确定性哈希 100% 一致');
    console.log('[HASHES] run1=' + JSON.stringify(hashRun1));

    // 验证 monolith 双模式构建
    run('node scripts/build.mjs --monolith');
    const monoIntegrity = JSON.parse(fs.readFileSync(path.join(ROOT, 'build-meta/integrity-manifest.json'), 'utf8'));
    if (monoIntegrity.deployMode !== 'monolith') {
      throw new Error('monolith 模式完整性清单 deployMode 未切换为 monolith');
    }
    const monoIndex = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    assert(monoIndex.includes('view-2099-12-31'), 'monolith 产物同样保留新期 999');
    assert(monoIndex.includes('__INLINE_SEARCH_INDEX__'), 'monolith 产物含内联搜索索引标记');
    assert(monoIndex.includes('__MONOLITH_MODE__ = true'), 'monolith 产物含单文件模式标记');
    console.log(`[PASS] 场景 6：--monolith 单文件应急模式构建成功，version=${monoIntegrity.buildVersion}`);

    // 场景 8：失败保护演练（构造重复锚点 ID 触发构建失败，验证正式产物未被半成品覆盖）
    run('node scripts/build.mjs'); // 先回到 split 正式产物
    const beforeFailIndexHash = sha256(path.join(ROOT, 'index.html'));
    const beforeFailFeedHash = sha256FeedNormalized(path.join(ROOT, 'feed.xml'));
    fs.writeFileSync(testIssuePath, mockIssueHtml + mockIssueHtml, 'utf8'); // 故意制造重复 id="view-2099-12-31"
    let failedAsExpected = false;
    let failMsg = '';
    try {
      run('node scripts/build.mjs');
    } catch (e) {
      failedAsExpected = true;
      failMsg = (e.stdout || '') + (e.stderr || '');
    }
    const afterFailIndexHash = sha256(path.join(ROOT, 'index.html'));
    const afterFailFeedHash = sha256FeedNormalized(path.join(ROOT, 'feed.xml'));
    assert(failedAsExpected, '重复 ID 构建应失败（实际未失败）');
    assert(failMsg.includes('重复锚点 ID'), '失败原因应为重复锚点 ID 拦截，实得：' + failMsg.slice(0, 200));
    if (beforeFailIndexHash !== afterFailIndexHash || beforeFailFeedHash !== afterFailFeedHash) {
      throw new Error('失败保护验证未通过：构建异常污染了现有正式产物！');
    }
    console.log('[PASS] 场景 8：构建中途失败原子保护验证通过（正式 index.html 与 feed.xml 零污染）');
  } finally {
    // 清理非发布测试稿并恢复正式基线产物
    fs.rmSync(testIssuePath, { force: true });
    fs.writeFileSync(issue001Path, orig001, 'utf8');
    fs.writeFileSync(collectionsPath, origCollections, 'utf8');
    fs.writeFileSync(manifestPath, origManifest, 'utf8');
    fs.writeFileSync(rssMetaPath, origRssMeta, 'utf8');
    run('node scripts/build.mjs');
    console.log('[CLEANUP] 已清理非发布测试稿并还原正式 split-static 构建产物');
  }
}

main();

/**
 * 修正记录（lemon，2026-12-04）：
 * 1. 小森原稿只写 data/issues/999.html，不改 build-meta/extract-manifest.json——
 *    但 build.mjs 只构建清单列出的期数，999 期会被静默忽略，原稿“新增一期”断言
 *    实际是假通过；且新期缺 pending 摘要会触发 D8 报错。修正：演练内追加清单条目
 *    与 pending 测试摘要，finally 中原样恢复；并加 6 条落盘断言（index/feed/
 *    sitemap/issues-manifest/search-index 均含 999）。
 * 2. 小森原稿对 feed.xml 做整体 SHA-256 两次比对——但 feed.xml 的
 *    <lastBuildDate> 是构建时刻（每次构建更新，属设计行为），两次构建跨秒即不
 *    等，原稿必失败。修正：比对前归一化 lastBuildDate 行（与 verify-parity 的
 *    feed 例外口径一致）；其余 4 个产物仍整体比对。
 * 3. 场景 8 增加失败原因断言（须含“重复锚点 ID”）与 feed.xml 零污染断言。
 */
