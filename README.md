# bosen-morning-briefing

雨梦 · 朝间读物：五城（鞍山 · 卡尔加里 · 沈阳 · 京都 · 海斯）晨间简报。
通常数据截至当日 11:00（北京时间），具体以当期 `cutoffLabel` 为准；审校后于午后发布，并非 11:00 上线。

线上：https://bosenc96-max.github.io/bosen-morning-briefing/

## 结构

- `src/index.template.html` — 首页模板（`index.html` 为构建产物，勿手改）
- `assets/css/main.css`、`assets/css/flcalc.css`、`assets/js/parts/part-*.js`、`assets/js/update-notice.js` — 样式与脚本源文件（`assets/js/app.js`、`search.js` 为构建产物，勿手改；改 part 源文件后由构建重新组装）
- `data/issues/*.html`、`data/extras/*.html` — 期次与栏目片段（权威源，构建时组装/按需加载；减脂计算器脚本在最新一期片段内，随新期迁移，旧期不留副本）
- `data/` 其余文件 — 合集、搜索索引、更新清单、RSS/sitemap 元数据（多为构建派生；`rss-meta.json` 的 pending 摘要须人工填写）
- 独立页全清单：specials.html、buffett.html、nvidia.html、huining.html、kyoani.html、harbin-pork.html、skills-sh.html、declaude.html、maeda.html、anime-archive.html、tutorial-muse.html、tutorial-codex.html、tutorial-google.html、tutorial-antigravity.html、tutorial-six-platforms.html、tutorial-agent-platform.html、404.html（特刊、教程、动漫归档与 404）
- `favicon-32.png`、`icon-192.png`、`icon-512.png`、`icon-maskable-512.png`、`apple-touch-icon.png`、`manifest.webmanifest` — 站点图标与 PWA 清单（五图标均在 integrity 清单覆盖内）
- `scripts/build.mjs` — 唯一正式构建入口；`scripts/site_quality.py` — 离线结构检查（含片段覆盖）
- `briefing-memory/` — 检查表与工作流文档（公开版仅保留质量标准与职责分工；账号、订阅、环境标识等内部资料不进公开仓，见下「公开仓边界」）。检查表现行口径 613 名义/583 有效/30 作废（2026-12-22）；分工 Mint 日报初稿＋前端、Lizi 后端、Lemon 主编主审直接改稿、大森＋Orange 双交叉、DeepSeek 审长文/特刊、号外只 Orange 审；冻结期（2026-12-11 起）双号停登、Lemon 亲写＋Orange 只审，解封后手动派发。标题类 .ttl 只放标题、直接加粗≤52 字（元信息 ttl-meta、正文 ttl-body），merge 与 site_quality 硬拦截。

## 构建与检查

```sh
node scripts/build.mjs            # 构建 index/feed/sitemap/索引等产物
python3 -m unittest discover -s tests   # 站点质量检查器测试
for f in tests/*.mjs; do node "$f" || exit 1; done   # JS 回归测试（与 CI 同口径，任一失败即停）
python3 scripts/site_quality.py --write-report --strict  # 生成模式：检查并写入 quality-report.json
python3 scripts/site_quality.py --verify-report --strict # 验证模式（默认只读）：核对已提交报告与产物一致
```

构建产物与源文件须同批提交；推送前逐文件核对线上版本，`index.html` 最后推。
回滚：以 GitHub 上一个已知良好提交为准整批恢复，勿只回滚单个产物文件（版本参数会不一致）。

RSS 口径：各期 `pubDate` 默认取当期 `cutoffLabel` 标注的数据截止时刻（通常为当日 11:00），那是数据截止时刻、不是实际发布时间（实际发布于审校后的午后），频道 description 已明文标注；`data/rss-meta.json` 的 `pending.pubDate` 填真实上线时刻时以其为准。无当日截稿时刻的特殊口径期次必须填真实上线时刻，构建拒绝伪造截稿时刻。

## 公开仓边界

本仓为公开仓：只放站点源文件、构建产物与面向读者的质量标准文档。账号标识、订阅与会员信息、浏览器环境配置、会话续跑细节等内部资料一律不进本仓，存私有资料；新增文档入仓前先过 `site_quality.py` 敏感词门禁（扫描全仓 12 类文本与代码文件（.md/.html/.json/.js/.mjs/.xml/.css/.yml/.yaml/.txt/.webmanifest/.py）；自动门禁为兜底辅助，人工把关内容边界仍为第一责任）。

## 维护者职责

- **改源不改产物**：只改模板、part 脚本、CSS、片段与独立页等源文件；`index.html`、`assets/js/app.js`、`search.js`、feed/sitemap 与各派生 JSON 一律由 `node scripts/build.mjs` 生成，不手改。改了源文件必须重新构建，产物与源文件同批提交。
- **发布前核验**：构建后跑 Python 单元测试、JS 回归测试（`for f in tests/*.mjs; do node "$f" || exit 1; done`）与两阶段门禁（先 `site_quality.py --write-report --strict` 生成、再 `--verify-report --strict` 验证）；推送前逐文件核对线上版本与内容计数（期数、号外数、RSS/sitemap 条数），确认底本为最新，`index.html` 最后推；推送后验线上文件与本地一致，不只看构建成功。
- **新期发布**：四项硬输入缺一构建即失败——①新期片段进 `data/issues/`；②在 `build-meta/extract-manifest.json` 的 `issues` 中加当期记录（`issueNum`/`date`/`cutoffLabel`/`panelId`/`file`，`cutoffLabel` 须为合法 00:00–23:59 时刻或批准的特殊口径，通常为 `11:00`，缺失或不合法构建硬失败、绝不按日期推断）；③在 `data/extras/archive.html` 归档日期表中加当期条目（`arch-item` 的 `data-open-date` 须与期次日期双向全等，无缺期、无幽灵日期、无重复）；④在 `data/rss-meta.json` 的 pending 中补人工摘要（缺失构建会报错，不许用正文截断代替）。计算器等只保留一份的模块随最新期迁移，旧期不留副本，避免 id 重复。
- **内容与隐私**：简报内容按检查表与审稿流程走，维护者不绕过审稿直接发布；公开版个人信息按检查表 5-4 完整口径执行（含已批准例外），署名只用公开名。
- **图标与清单**：更换任一站点图标或 `manifest.webmanifest` 后必须重新构建，让 `build-meta/integrity-manifest.json` 的哈希覆盖到新文件；integrity 清单本身勿手改。
- **回滚**：出问题时以 GitHub 上一个已知良好提交整批恢复（含产物与源文件），勿只回滚单个产物文件；回滚后同样逐文件核对线上版本与计数。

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
