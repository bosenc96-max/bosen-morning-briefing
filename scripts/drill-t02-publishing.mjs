#!/usr/bin/env node
/**
 * scripts/drill-t02-publishing.mjs — T-02 非发布测试稿全业务发刊演练
 * 用途：使用明确标记的[非发布测试稿]演练发刊与构建场景。
 * 运行：node scripts/drill-t02-publishing.mjs（工作区根目录）
 *
 * R2-O350：演练全程在 os.tmpdir() 下的唯一临时沙箱里执行——先把
 * 工作区复制进沙箱，模拟期、清单、归档、构建产物只写沙箱，正式
 * 工作区只读（演练前后哈希比对钉住零污染）；沙箱 finally 清理。
 * 强杀/并发最多留一个临时目录，绝不污染正式源码与产物。
 *
 * 发刊输入契约（现行，缺一构建硬失败）：
 *   ① build-meta/extract-manifest.json 追加期数记录，含合法
 *      cutoffLabel（R2-O015/O059）；
 *   ② data/extras/archive.html 追加归档条目，归档日期与期数清单
 *      双向全等（R2-O193）；
 *   ③ data/rss-meta.json pending 补新期摘要（pubDate 取
 *      cutoffLabel 口径，R2-O313）；
 *   ④ 模拟稿含合集必备栏目提取结构（reading/song/poem/quote/
 *      astronomy/anime 每期必填，agent 自 2026-11-19 起必填，
 *      R2-O197），顶层 section 均带 id（R2-O330）。
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';

const SRC_ROOT = process.cwd();
const sha256File = (p) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const md5File = (p) => crypto.createHash('md5').update(fs.readFileSync(p)).digest('hex');

// 含构建时刻的产物：确定性比对前归一化动态字段（R2-O349）。
// feed.xml 的 lastBuildDate 与 collections.json 的 generatedAt 是
// 构建时刻属设计行为；integrity 清单里这两文件的哈希随之而变，
// 故完整性清单的确定性比对剔除动态文件条目，改为每轮单独校验
// 清单条目与沙箱实物哈希一致（业务确定性与清单一致性分离）。
const DYNAMIC_FILES = new Set(['feed.xml', 'extra-feed.xml', 'specials-feed.xml', 'data/collections.json']);
const sha256FeedNormalized = (p) => {
  const txt = fs.readFileSync(p, 'utf8').replace(/<lastBuildDate>.*<\/lastBuildDate>/, '<lastBuildDate>X</lastBuildDate>');
  return crypto.createHash('sha256').update(txt).digest('hex');
};
const sha256JsonNormalized = (p) => {
  const txt = fs.readFileSync(p, 'utf8').replace(/"generatedAt": "[^"]*"/, '"generatedAt": "X"');
  return crypto.createHash('sha256').update(txt).digest('hex');
};
function snapshotHashes(root) {
  const integrity = JSON.parse(fs.readFileSync(path.join(root, 'build-meta/integrity-manifest.json'), 'utf8'));
  const deterministicIntegrity = {
    buildVersion: integrity.buildVersion,
    deployMode: integrity.deployMode,
    authoritativeLogicalCounts: integrity.authoritativeLogicalCounts,
    files: integrity.files.filter((f) => !DYNAMIC_FILES.has(f.path)),
  };
  return {
    index: sha256File(path.join(root, 'index.html')),
    feed: sha256FeedNormalized(path.join(root, 'feed.xml')),
    sitemap: sha256File(path.join(root, 'sitemap.xml')),
    manifest: sha256File(path.join(root, 'data/issues-manifest.json')),
    search: sha256File(path.join(root, 'data/search-index.json')),
    collections: sha256JsonNormalized(path.join(root, 'data/collections.json')),
    updates: sha256File(path.join(root, 'data/updates-manifest.json')),
    integrity: crypto.createHash('sha256').update(JSON.stringify(deterministicIntegrity)).digest('hex'),
  };
}
// R2-O349：完整性清单一致性单独校验——每条 files 记录的
// bytes/md5/sha256 必须与沙箱实物逐字一致（含动态文件）。
function assertIntegrityMatchesDisk(root) {
  const integrity = JSON.parse(fs.readFileSync(path.join(root, 'build-meta/integrity-manifest.json'), 'utf8'));
  for (const f of integrity.files) {
    const fp = path.join(root, f.path);
    assert(fs.existsSync(fp), `integrity 清单文件存在：${f.path}`);
    assert(fs.statSync(fp).size === f.bytes, `integrity bytes 一致：${f.path}`);
    assert(md5File(fp) === f.md5, `integrity md5 一致：${f.path}`);
    assert(sha256File(fp) === f.sha256, `integrity sha256 一致：${f.path}`);
  }
  console.log(`[ASSERT OK] integrity 清单 ${integrity.files.length} 条与沙箱实物哈希全一致`);
}

function assert(cond, msg) {
  if (!cond) throw new Error('DRILL ASSERT FAILED: ' + msg);
  console.log('[ASSERT OK] ' + msg);
}

const MOCK_ISSUE_HTML = `<div id="view-2099-12-31" class="view-panel" hidden>
<div class="issue-head"><div><div class="issue-date serif"><span class="nw">2099年12月31日</span> · <span class="nw">星期四</span> · <span class="nw">农历演练日</span></div></div></div>
<details class="quickread"><summary class="quickread-summary"><span class="quickread-title">3 分钟快读</span></summary>
<ul><li><a href="#d1231-headlines">[非发布测试稿]演练要闻</a></li></ul>
</details>
<section class="blk" id="d1231-headlines"><h2>[非发布测试稿]第 999 期模拟简报</h2>
<div data-mod="headlines"><article class="hl"><h3>演练</h3><ul><li><b>[非发布测试稿]演练要闻</b> 测试正文与 <a href="https://example.com/test-999">测试来源链接</a> ✦</li></ul></article></div>
</section>
<section class="blk" id="d1231-quote"><h2>清言与诗</h2>
<div class="quote-card"><p class="q">「演练金句，知行合一。」</p><p class="from">—— 演练作者</p></div>
<div class="sub-poem poem-card"><p class="ttl"><b>《演练诗》 · 演练作者</b></p><p class="poem">演练诗句一行。</p></div>
</section>
<section class="blk" id="d1231-reading"><h2>晨光开卷</h2>
<p class="ttl"><b>今日书目</b>：《演练书》—— 演练作者</p>
</section>
<section class="blk" id="d1231-ai"><h2>AI 晨课手札</h2>
<p class="ttl"><b>今日一招：演练一招</b></p>
<div class="sub-band sub-agent"><p class="ttl"><b>今日一课：Codex 演练课</b></p><p>演练正文。</p></div>
</section>
<section class="blk" id="d1231-astronomy"><h2>星野拾遗</h2>
<p class="ttl"><b>今日主题：演练天文主题</b></p>
</section>
<section class="blk" id="d1231-song"><h2>耳畔晨曲</h2>
<p class="ttl"><b>今日推荐：《演练曲》—— 演练歌手</b></p>
</section>
<section class="blk" id="d1231-anime"><h2>一帧好番</h2>
<p class="ttl"><b>今日推荐：《演练番》</b></p>
<p>出品 · 演练社 ｜ 原创</p>
<p>推荐理由：演练用。</p>
</section>
</div>
`;

function main() {
  console.log('=== T-02 非发布测试稿全业务发刊演练开始（沙箱隔离） ===');
  for (const marker of ['scripts/build.mjs', 'build-meta/extract-manifest.json', 'data/extras/archive.html']) {
    if (!fs.existsSync(path.join(SRC_ROOT, marker))) {
      throw new Error(`当前目录不是工作区根（缺 ${marker}），演练拒绝运行`);
    }
  }
  const realTestIssue = path.join(SRC_ROOT, 'data/issues/999.html');
  if (fs.existsSync(realTestIssue)) {
    throw new Error('正式工作区 data/issues/999.html 已存在，演练拒绝运行；请先确认其来源再手动处理');
  }
  // 正式工作区只读钉子：演练前后哈希必须全等（R2-O350）。
  const realPinned = [
    'index.html', 'feed.xml', 'sitemap.xml',
    'build-meta/extract-manifest.json', 'data/rss-meta.json',
    'data/extras/archive.html', 'data/extras/collections.html',
    'data/issues/001.html',
  ];
  const realBefore = Object.fromEntries(realPinned.map((rel) => [rel, sha256File(path.join(SRC_ROOT, rel))]));

  const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), 'drill-t02-'));
  console.log('[SANDBOX] ' + sandbox);
  const run = (cmd) => execSync(cmd, { cwd: sandbox, encoding: 'utf8', stdio: 'pipe', timeout: 180000 });
  try {
    fs.cpSync(SRC_ROOT, sandbox, {
      recursive: true,
      filter: (src) => {
        const rel = path.relative(SRC_ROOT, src);
        if (!rel) return true;
        const top = rel.split(path.sep)[0];
        if (top === '.git' || top === '__pycache__') return false;
        const base = path.basename(src);
        if (base === '__pycache__' || base === '.build.lock') return false;
        if (base.startsWith('.build-tmp') || base.startsWith('.build-backup-')) return false;
        return true;
      },
    });

    const testIssuePath = path.join(sandbox, 'data/issues/999.html');
    const issue001Path = path.join(sandbox, 'data/issues/001.html');
    const collectionsPath = path.join(sandbox, 'data/extras/collections.html');
    const archivePath = path.join(sandbox, 'data/extras/archive.html');
    const manifestPath = path.join(sandbox, 'build-meta/extract-manifest.json');
    const rssMetaPath = path.join(sandbox, 'data/rss-meta.json');

    // 场景 1：新增一期[非发布测试稿 999]，按现行契约四步齐备。
    fs.writeFileSync(testIssuePath, MOCK_ISSUE_HTML, 'utf8');
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    manifest.issues.push({
      issueNum: 999, date: '2099-12-31', cutoffLabel: '11:00',
      panelId: 'view-2099-12-31', file: 'data/issues/999.html',
      startLine: 0, endLine: 0,
      fileLines: MOCK_ISSUE_HTML.split('\n').length,
    });
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
    const archiveHtml = fs.readFileSync(archivePath, 'utf8');
    const archBtn = '<button class="arch-item" data-open-date="2099-12-31">\n'
      + '              <span class="d"><span class="nw">2099年12月31日</span> · <span class="nw">星期四</span> · <span class="nw">农历演练日</span></span>\n'
      + '              <span class="sum">[非发布测试稿]第 999 期模拟简报（演练用）。</span>\n'
      + '              <span class="go">打开 →</span>\n'
      + '            </button>\n            ';
    assert(archiveHtml.includes('<button class="arch-item"'), '沙箱归档页含 arch-item 锚点');
    fs.writeFileSync(archivePath,
      archiveHtml.replace('<button class="arch-item"', archBtn + '<button class="arch-item"'), 'utf8');
    const rssMeta = JSON.parse(fs.readFileSync(rssMetaPath, 'utf8'));
    rssMeta.pending = rssMeta.pending || {};
    rssMeta.pending['2099-12-31'] = { description: '[非发布测试稿]第 999 期模拟简报摘要（演练用，演练结束即删）。' };
    fs.writeFileSync(rssMetaPath, JSON.stringify(rssMeta, null, 2) + '\n', 'utf8');

    // 场景 2 & 3 & 5：历史期数更正 + 派生内容更新标记（仅沙箱）。
    fs.appendFileSync(issue001Path, '\n<!-- [T02-DRILL-HISTORY-EDIT] -->\n', 'utf8');
    fs.appendFileSync(collectionsPath, '\n<!-- [T02-DRILL-EXTRA-EDIT] -->\n', 'utf8');

    // 场景 6 & 7：split 模式连续构建两次，验证确定性与派生同步。
    run('node scripts/build.mjs');
    // split 模式首屏只内联 view-latest 一期，其余期按需加载片段；
    // 新期 999 的落盘证据在 issues-manifest（片段哈希）/搜索/合集，
    // index 内只应出现截稿映射与归档条目（monolith 才整站内联）。
    const builtIndex = fs.readFileSync(path.join(sandbox, 'index.html'), 'utf8');
    assert(builtIndex.includes('"2099-12-31":"11:00"'), '新期 999 截稿映射已内联 index.html');
    assert(builtIndex.includes('data-open-date="2099-12-31"'), '新期 999 归档条目已编入 index.html');
    assert(builtIndex.includes('[T02-DRILL-EXTRA-EDIT]'), '派生模块 collections 更正已编入 index.html');
    const builtFeed = fs.readFileSync(path.join(sandbox, 'feed.xml'), 'utf8');
    assert(builtFeed.includes('#2099-12-31'), '新期 999 已进入 feed.xml');
    assert(builtFeed.includes('[非发布测试稿]第 999 期模拟简报摘要'), '新期 999 feed 摘要已进入 feed.xml');
    // R2-O348：sitemap 只含首页 + 5 独立页，无逐期锚点；
    // 首页 lastmod 随最新期日期推进到 2099-12-31。
    const builtSitemap = fs.readFileSync(path.join(sandbox, 'sitemap.xml'), 'utf8');
    assert(!builtSitemap.includes('#2099-12-31'), 'sitemap 无逐期锚点（#2099-12-31 不应出现）');
    assert(builtSitemap.includes('<loc>https://bosenc96-max.github.io/bosen-morning-briefing/</loc>'),
      'sitemap 含首页条目');
    assert(builtSitemap.includes('<lastmod>2099-12-31</lastmod>'),
      'sitemap 首页 lastmod 推进到最新期 2099-12-31');
    for (const page of ['specials.html', 'buffett.html', 'nvidia.html',
      'tutorial-antigravity.html', 'anime-archive.html']) {
      assert(builtSitemap.includes('/' + page + '</loc>'), `sitemap 含独立页 ${page}`);
    }
    const builtIssuesManifest = JSON.parse(fs.readFileSync(path.join(sandbox, 'data/issues-manifest.json'), 'utf8'));
    const mockSha = crypto.createHash('sha256').update(MOCK_ISSUE_HTML).digest('hex');
    assert(builtIssuesManifest.issues.some((i) => i.issueId === '999' && i.sha256 === mockSha),
      '新期 999 已进入 data/issues-manifest.json 且片段哈希一致');
    const hist001 = builtIssuesManifest.issues.find((i) => i.issueId === '001');
    assert(hist001 && hist001.sha256 === sha256File(issue001Path),
      '历史期数 001 更正已反映到 issues-manifest 片段哈希');
    const builtSearchManifest = JSON.parse(fs.readFileSync(path.join(sandbox, 'data/search-index.json'), 'utf8'));
    const builtSearchEntries = builtSearchManifest.shards.flatMap((sh) =>
      JSON.parse(fs.readFileSync(path.join(sandbox, sh.file), 'utf8')).entries);
    assert(builtSearchEntries.some((e) => e.issueId === '999'), '新期 999 已进入搜索分片');
    const builtCollections = JSON.parse(fs.readFileSync(path.join(sandbox, 'data/collections.json'), 'utf8'));
    assert(builtCollections.dates.includes('2099-12-31'), '新期 999 已进入 collections.json 日期表');
    assert(builtCollections.groups.every((g) => g.rows.some((r) => r.ds === '2099-12-31')),
      '新期 999 必备合集五组提取全命中');
    assert(builtCollections.anime.rows.some((r) => r.ds === '2099-12-31'), '新期 999 一漫提取命中');
    assert(builtCollections.agent.rows.some((r) => r.ds === '2099-12-31' && r.tool === 'Codex'),
      '新期 999 Agent 提取命中且工具分类为 Codex');
    assertIntegrityMatchesDisk(sandbox);
    const hashRun1 = snapshotHashes(sandbox);

    run('node scripts/build.mjs');
    assertIntegrityMatchesDisk(sandbox);
    const hashRun2 = snapshotHashes(sandbox);
    if (JSON.stringify(hashRun1) !== JSON.stringify(hashRun2)) {
      throw new Error('确定性构建失败：两次相同输入构建产物哈希不一致！run1=' + JSON.stringify(hashRun1) + ' run2=' + JSON.stringify(hashRun2));
    }
    console.log('[PASS] 场景 1-5 & 7：新增测试期 999、历史更正、派生更新、RSS/sitemap 同步及两次构建确定性哈希一致（动态时间字段已归一化，R2-O349）');
    console.log('[HASHES] run1=' + JSON.stringify(hashRun1));

    // 验证 monolith 双模式构建（沙箱内）。
    run('node scripts/build.mjs --monolith');
    const monoIntegrity = JSON.parse(fs.readFileSync(path.join(sandbox, 'build-meta/integrity-manifest.json'), 'utf8'));
    if (monoIntegrity.deployMode !== 'monolith') {
      throw new Error('monolith 模式完整性清单 deployMode 未切换为 monolith');
    }
    const monoIndex = fs.readFileSync(path.join(sandbox, 'index.html'), 'utf8');
    assert(monoIndex.includes('view-2099-12-31'), 'monolith 产物同样保留新期 999');
    assert(monoIndex.includes('__INLINE_SEARCH_INDEX__'), 'monolith 产物含内联搜索索引标记');
    assert(monoIndex.includes('__MONOLITH_MODE__ = true'), 'monolith 产物含单文件模式标记');
    console.log(`[PASS] 场景 6：--monolith 单文件应急模式构建成功，version=${monoIntegrity.buildVersion}`);

    // 场景 8：失败保护演练（重复锚点 ID 触发构建失败，沙箱产物零污染）。
    run('node scripts/build.mjs'); // 先回到 split 产物
    const beforeFailIndexHash = sha256File(path.join(sandbox, 'index.html'));
    const beforeFailFeedHash = sha256FeedNormalized(path.join(sandbox, 'feed.xml'));
    fs.writeFileSync(testIssuePath, MOCK_ISSUE_HTML + MOCK_ISSUE_HTML, 'utf8');
    let failedAsExpected = false;
    let failMsg = '';
    try {
      run('node scripts/build.mjs');
    } catch (e) {
      failedAsExpected = true;
      failMsg = String(e.stdout || '') + String(e.stderr || '');
    }
    assert(failedAsExpected, '重复 ID 构建应失败（实际未失败）');
    assert(failMsg.includes('重复锚点 ID'), '失败原因应为重复锚点 ID 拦截，实得：' + failMsg.slice(0, 200));
    assert(sha256File(path.join(sandbox, 'index.html')) === beforeFailIndexHash
      && sha256FeedNormalized(path.join(sandbox, 'feed.xml')) === beforeFailFeedHash,
      '失败保护：沙箱 index.html 与 feed.xml 零污染');
    console.log('[PASS] 场景 8：构建中途失败保护验证通过');
  } finally {
    fs.rmSync(sandbox, { recursive: true, force: true });
    console.log('[CLEANUP] 沙箱已删除');
  }

  // 正式工作区零污染终验（R2-O350）。
  assert(!fs.existsSync(realTestIssue), '正式工作区无 data/issues/999.html 残留');
  for (const rel of realPinned) {
    assert(sha256File(path.join(SRC_ROOT, rel)) === realBefore[rel],
      `正式工作区零污染：${rel}`);
  }
  console.log('[PASS] T-02 演练全场景通过，正式工作区零污染');
}

main();
