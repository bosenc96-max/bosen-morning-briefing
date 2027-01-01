# AGENTS.md

> 给进入本仓库工作的 agent 的守则。放进仓库根目录后，agent 会自动按这份文件办事。
> 注意：这份文件只管网站本身，不管每日简报的内容撰写。

## 这个仓库是什么

- 公开站：雨梦 · 朝间读物，一个每日晨间简报网站。
- 仓库：`bosenc96-max/bosen-morning-briefing`，GitHub Pages 部署，线上地址 https://bosenc96-max.github.io/bosen-morning-briefing/
- 现行架构是拆分构建，不是单文件：`src/index.template.html` 是首页模板，`assets/css/` 与 `assets/js/parts/part-*.js` 是样式与脚本源，`data/issues/*.html`、`data/extras/*.html` 是期次与栏目片段，另有独立页：specials.html、buffett.html、nvidia.html、huining.html、kyoani.html、harbin-pork.html、skills-sh.html、declaude.html、maeda.html、anime-archive.html、tutorial-muse.html、tutorial-codex.html、tutorial-google.html、tutorial-antigravity.html、tutorial-six-platforms.html、tutorial-agent-platform.html、404.html。`index.html`、`assets/js/app.js`、`assets/js/search.js`、`feed.xml`、`sitemap.xml` 与各派生 JSON 都是构建产物，**勿手改**——手改产物会在下次构建时被覆盖。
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

- **不要写、不要改每日简报的内容**（正文、新闻、天气、卦象、金句、诗歌、课程等）。现行分工（2026-12-22 口径）：Mint 写日报初稿＋前端布局，Lizi 后端，Lemon 主编主审并直接改稿，Dasen 与 Orange 双交叉核校，DeepSeek 审长文/特刊（2026-12-16 加入），Xiaosen 主笔长文，号外只 Orange 审；冻结期（2026-12-11 起至 Bosen 点头）小森/大森双号停登、Lemon 亲写＋Orange 只审（双审不废、停登例外），解封后手动派发（Lemon 备稿、Bosen 手动发送）；内容按 613 项名义、有效 583 项、作废 30 项的检查表走审稿流程，你不参与内容撰写与审稿。
- **不要直接推送。** 任何改动先报给 Bosen：改什么、为什么改、推到哪里、预计几张确认卡，等他说「可以」再推。审批确认卡必须后于消息，不能是他第一次听说这件事。
- **不要用旧目录当底本。** 动手前先确认底本是最新的（期数、号外数、线上版本对得上）。2026-11-25 就因为用了旧底本整文件推送，丢过 8 期 + 8 则号外。
- **不要在公开站写任何个人信息。** 真名、生日、学校、学生身份、求职、位置、感情，一律不写；已批准的例外以检查表 5-4 完整口径为准（鞍山可以写「我的故乡」）。
- **公开署名只用公开名**：Lemon（muse）、Mint（Antigravity）、Dasen（Gemini）、Xiaosen（Gemini）、Orange（ChatGPT）。不要用大森、小森这些内部代号。
- **内部资料不进公开仓**：账号标识、订阅与会员信息、浏览器环境配置、会话续跑细节一律不写进本仓；新增文档入仓前先过敏感词门禁，人工把关内容边界仍为第一责任。

## 布局原则（Bosen 2026-11-29 定）

- 布局要美观、清晰，不可以紧凑；第一次来的读者也要一眼分清哪是哪。
- 标题加粗与正文常规字重分明：标题类 .ttl 只放标题、直接加粗文本不得超过 52 字，元信息用 ttl-meta、正文用 ttl-body，merge 脚本与 site_quality.py 硬拦截（050–052 五栏整段加粗复发教训）。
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

## 2026-12-22 同步（Bosen 批准盘点并同步全部表）
- 检查表现行口径：613 名义/583 有效/30 作废（2026-12-22）。旧同步段中的 590/598 等数字均为当时口径、只作历史沿革，不作现行依据。
- 分工（历史口径，已被文末分区4同步替代）：Mint 日报初稿＋前端布局、只写不审不决定发表；Lizi 后端；lemon 主编/主审/调度并直接改稿；大森＋Orange 双交叉审日报（最终 PASS 销账才算过）；DeepSeek 2026-12-16 加入，审长文/特刊；号外只 Orange 审。双审制度不废。
- 冻结（2026-12-11 Bosen 定）：小森/大森双号停登，lemon 不登两号、不走 Flow/Gemini/Antigravity/NotebookLM/云盘，直到 Bosen 点头；冻结期 lemon 亲写简报/版画/口播、Orange 只审（停登例外）。解封后也不直接用小森：lemon 备稿告诉 Bosen、Bosen 手动发送（手动派发，Mint 复核同理）。
- 版画：十项评分每项≥9、总分 90+，以 Mint 037 为基准；推送前四边像素扫描＋实看全图，黑边黑条清零才推；节气图只放交节当天，图下一句图注；001–052 版画已定版，小森回来不复审。
- 口播：源文本只含要读出口的字，锁读音只许同音字替换（朝用昭锁 zhāo）、绝不加注解句；语速 92、约 2 分钟、单人主持；生成后逐字听核开头刊名与全部数字专名，不对重做不推。
- 标题类 .ttl 只放标题：曲名/番名/书名/主题/短语加粗，作者/歌手/出品/释义等元信息进 ttl-meta（常规字重），正文/摘录/剧情/解读拆 ttl-body 普通段；直接加粗文本超过 52 字由 merge 脚本与 site_quality.py 拦截（050–052 五栏整段加粗复发教训，2026-12-22）。

## 2026-12-22 分区4口径同步（现行，覆盖上文冲突处）
- 分工：小森解封回来主笔日报/版画/长文，lemon＋DeepSeek 双审；冻结期 lemon 亲写、Orange 审日报、号外 Orange 审、特刊 DeepSeek 审。解封后手动派发（lemon 备稿、Bosen 手动发送），lemon 不直接登小森/大森号。
- 送审贴消息正文、不传附件。版画三色、留白≥40%、无字无人、NB3 统一，001–052 已定版不复审。
- 主 feed 只日报，号外与特刊各独立 feed；号外按发布时间倒序；目录 5 柱、合集五组（读过/听过/一诗/金句/天文，Agent 与每日一漫独立）；七栏不含 §24；搜索索引分片（data/search/，正文截断 600 字）。检查表 613/583/30。


## 同步注（2027-01-01 境外灾害 50 人级号外门槛）

境外单起灾害号外门槛（Bosen 2027-01-01 定）：境外单起灾害（地震、洪灾、泥石流、雪崩、火灾、重大事故等）死亡或恐遇难达 50 人级（含官方/主流源「恐遇难」口径），巡查经两个独立官方/主流来源核实后，必须即报 Bosen 定夺发不发；lemon 不得直接判不发，不得只记 seen、留明日简报。Bosen 定发后按号外流程：lemon 撰写、只 Orange 审、先说事件本身、等 Bosen 说「可以发」再推。未达 50 人级仍由 lemon 判断。教训：刚果（金）洪灾 115–123 死、秘鲁泥石流 64–73 死漏发，克什米尔雪崩 65 人恐遇难迟判约一天。
