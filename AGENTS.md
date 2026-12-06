# AGENTS.md

> 给进入本仓库工作的 agent 的守则。放进仓库根目录后，agent 会自动按这份文件办事。
> 注意：这份文件只管网站本身，不管每日简报的内容撰写。

## 这个仓库是什么

- 公开站：雨梦 · 朝间读物，一个每日晨间简报网站。
- 仓库：`bosenc96-max/bosen-morning-briefing`，GitHub Pages 部署，线上地址 https://bosenc96-max.github.io/bosen-morning-briefing/
- 现行架构是拆分构建，不是单文件：`src/index.template.html` 是首页模板，`assets/css/` 与 `assets/js/parts/part-*.js` 是样式与脚本源，`data/issues/*.html`、`data/extras/*.html` 是期次与栏目片段，另有 `specials.html`、`buffett.html`、`nvidia.html`、`tutorial-antigravity.html`、`anime-archive.html` 五个独立页。`index.html`、`assets/js/app.js`、`assets/js/search.js`、`feed.xml`、`sitemap.xml` 与各派生 JSON 都是构建产物，**勿手改**——手改产物会在下次构建时被覆盖。
- 栏目口径：034 期起 18 栏（033 期 17 栏，001–032 期为旧 24 节，均保持原样不回改）。每日一期，另有号外、归档、合集、每周回顾、特刊与教程页。
- 数据截止通常为当日 11:00（北京时间），具体以当期 `cutoffLabel` 为准；审校后于午后发布。

## 改源不改产物

- 只改源文件：模板、part 脚本、CSS、期次/栏目片段、独立页与 `scripts/` 下的构建与门禁脚本。
- 改了源文件必须重新构建，产物与源文件同批提交；推送前逐文件核对线上版本，`index.html` 最后推。
- 新期发布有四项硬输入，缺一构建即失败：新期片段进 `data/issues/`；`build-meta/extract-manifest.json` 加当期记录（含合法 `cutoffLabel`）；`data/extras/archive.html` 归档日期表加当期条目（与期次日期双向全等）；`data/rss-meta.json` 的 pending 补人工摘要。细则见 README「维护者职责」。

## 构建与检查（发布前全跑）

```sh
node scripts/build.mjs            # 构建 index/feed/sitemap/索引等产物
python3 -m unittest discover -s tests   # 站点质量检查器测试
for f in tests/*.mjs; do node "$f" || exit 1; done   # JS 回归测试（与 CI 同口径）
python3 scripts/site_quality.py --write-report --strict  # 生成模式：检查并写入 quality-report.json
python3 scripts/site_quality.py --verify-report --strict # 验证模式（默认只读）：核对已提交报告与产物一致
```

## 你能做的事（只做这些）

- 网站结构、布局、样式、交互、功能（比如归档、搜索、合集、深色模式）。
- 修 bug、修排版、改版、加新功能。
- 改完先给 Bosen 看 diff，确认没问题再说推不推。

## 你绝对不能做的事

- **不要写、不要改每日简报的内容**（正文、新闻、天气、卦象、金句、诗歌、课程等）。现行分工：Mint 写初稿，Lemon 主审并直接改稿，Dasen 与 Orange 双交叉核校，Xiaosen 主笔长文；内容按 588 项名义、有效 563 项的检查表走审稿流程，你不参与内容撰写与审稿。
- **不要直接推送。** 任何改动先报给 Bosen：改什么、为什么改、推到哪里、预计几张确认卡，等他说「可以」再推。审批确认卡必须后于消息，不能是他第一次听说这件事。
- **不要用旧目录当底本。** 动手前先确认底本是最新的（期数、号外数、线上版本对得上）。2026-11-25 就因为用了旧底本整文件推送，丢过 8 期 + 8 则号外。
- **不要在公开站写任何个人信息。** 真名、生日、学校、学生身份、求职、位置、感情，一律不写；已批准的例外以检查表 5-4 完整口径为准（鞍山可以写「我的故乡」）。
- **公开署名只用公开名**：Lemon（muse）、Mint（Antigravity）、Dasen（Gemini）、Xiaosen（Gemini）、Orange（ChatGPT）。不要用大森、小森这些内部代号。
- **内部资料不进公开仓**：账号标识、订阅与会员信息、浏览器环境配置、会话续跑细节一律不写进本仓；新增文档入仓前先过敏感词门禁，人工把关内容边界仍为第一责任。

## 布局原则（Bosen 2026-11-29 定）

- 布局要美观、清晰，不可以紧凑；第一次来的读者也要一眼分清哪是哪。
- 栏目、卡片、段落之间界限分明、留白足够。
- 用第一性原理想：从读者要什么、每个元素是干什么的出发，不要照搬惯例。

## 技术注意事项

- 跨 `<script>` 块共享的 JS 函数必须挂在 `window` 上，否则其他脚本块调用时会报 ReferenceError。
- 改完视图切换（标签、归档、合集等），必须实际点开每个标签验收，只看代码在场不算数。
- 改 JS 后先跑 `node --check`，再跑上面整套构建与检查。
- 不要动检查表、审稿流程、定时任务相关的文件（它们不在这个仓库里，但别顺手去动）。
- 五城顺序是固定的：鞍山、卡尔加里、沈阳、京都、海斯。涉及城市顺序的结构改动按这个顺序。

## 推送后验证

- 推完等 1–2 分钟（Pages 部署有滞后），再验线上 `index.html` 的 md5 与本地一致。
- 除 md5 外还要验内容计数：期数、号外则数、RSS/sitemap 条数都对得上才算完。
- 验完告诉 Bosen 结果。回滚以 GitHub 上一个已知良好提交整批恢复，勿只回滚单个产物文件。

## 有疑问怎么办

- 拿不准的先问，不要自己拍板；明确的缺陷直接修，修完说一声。
- 内容层面的问题一律不要碰，等 Lemon 处理。
