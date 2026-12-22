# §18·19 AI 晨课手札 当周课表（2026-12-21 至 2026-12-27）

从 briefing-memory/syllabus.md 第二周期进阶篇摘录当周与下周预告。写稿只读本文件当周课，不必通读全课表；需要全表再读 syllabus.md。

口径（2026-12-22 同步）：检查表 613 名义/583 有效/30 作废；冻结期（2026-12-11 起至 Bosen 点头）Mint 暂停派活、lemon 亲写＋Orange 只审，解封后手动派发；.ttl 标题行只放课名/一招名、直接加粗≤52 字，正文另段。

进度：050 期（12/20）Hooks、051 期（12/21）自定义子代理、052 期（12/22）Skills 编写均已按表发出；下节 053 期（12/23）权限精细化。

## 当周（2026-12-21 周一至 2026-12-27 周日）：Claude Code 进阶周收尾＋Codex 进阶周

| 日期 | 星期 | 阶段 | §19 课名 | 本课要点 | 官方来源 |
| --- | --- | --- | --- | --- | --- |
| 12-21 | 一 | 日常使用 | 自定义子代理：给 agent 写人设 | 子代理是带 YAML frontmatter 的 Markdown 文件，自定义系统提示、工具权限与用量；存放位置决定作用域：`.claude/agents/`（本项目）、`~/.claude/agents/`（全部项目）。 | https://code.claude.com/docs/en/sub-agents |
| 12-22 | 二 | 精通 | Skills 编写：把你的工作流写成可复用的技能 | skill 是什么、什么场景值得写成 skill、怎么写；以当日官方文档为准。 | https://code.claude.com/docs/en/quickstart |
| 12-23 | 三 | 小技巧 | 权限精细化：settings 与允许清单 | 哪些操作放行、哪些必须问、怎么按项目配；Shift+Tab 切换权限模式之外更细的管法，以当日官方文档为准。 | https://code.claude.com/docs/en/quickstart |
| 12-24 | 四 | 入门 | AGENTS.md 进阶写法 | 分层规则、条件指令、团队共享一份 AGENTS.md；写课时以当日官方文档为准。 | https://github.com/openai/codex ； https://developers.openai.com/codex/cli/reference |
| 12-25 | 五 | 上手 | MCP 深度：接数据库、接浏览器、接本地服务 | `/mcp` 管理 MCP 服务器，配好后 Codex 能调哪些外部工具。 | https://developers.openai.com/codex/cli/reference |
| 12-26 | 六 | 日常使用 | 云端任务编排：Codex Web 并行跑多个任务 | 在 chatgpt.com/codex 上把任务交给云端跑、不占本地电脑；多个任务并行、看结果、合代码；需 Plus 及以上。 | https://github.com/openai/codex |
| 12-27 | 日 | 精通 | codex exec 自动化：写脚本批量跑任务 | 非交互模式接脚本与 CI；每个任务前后 Git 提交的习惯。 | https://github.com/openai/codex |

## 下周预告（2026-12-28 周一至 2027-01-03 周日）

| 日期 | 星期 | 阶段 | §19 课名 | 本课要点 | 官方来源 |
| --- | --- | --- | --- | --- | --- |
| 12-28 | 一 | 小技巧 | 沙箱策略：工作区、网络、审批三档怎么配 | 默认工作区内写、默认关网络；什么场景放宽、什么场景收紧；写课时重开官方文档复核。 | https://developers.openai.com/codex/cli/reference |
| 12-29 | 二 | 入门 | .agents/ 自定义：rules、skills、custom agents | 纯文件配置，`mcp_config.json`、`hooks.json`；读 AGENTS.md。 | https://antigravity.google/docs/getting-started |
| 12-30 | 三 | 上手 | Artifacts 深度验证 | 实施计划、diff、截图、浏览器录像怎么审；`Ctrl+R` 打开 Artifact Review，`/diff` 打开交互式 diff 查看器。 | https://antigravity.google/docs/getting-started |
| 12-31 | 四 | 日常使用 | /schedule 自动化：一次性延时与周期 cron | 把指令设为定时任务；适合定时巡查、定时汇总。 | https://antigravity.google/docs/getting-started |
| 01-01 | 五 | 精通 | 浏览器子代理深度：/browser 做 UI 测试 | 实时 UI 测试、截图、网页检查交给浏览器子代理；什么时候该用人眼复核。 | https://antigravity.google/docs/getting-started |
| 01-02 | 六 | 小技巧 | 多项目管理：Projects 边界与模式切换 | Project 定义仓库范围、文件范围与安全权限；Local mode 与 New worktree mode 怎么选；agent 运行时会阻止电脑休眠。 | https://antigravity.google/docs/getting-started ； https://antigravity.google/docs/faq |
| 01-03 | 日 | 入门 | 插件开发入门：创造模式对话造插件 | 一切皆插件：模型、工具、技能、会话、界面都由插件组成；在“创造模式”里通过对话创建自己的插件。 | https://github.com/deepseek-ai/deepseek-harness ； https://deepseek.com/harness |

## 写课规矩

- §18 一招＋§19 一课合并，其十四；§18 一笔带过只写核心逻辑、§19 按本表当天课名写，讲清是什么、怎么用、一个柠檬（lemon）真实工作例子、可用示例，不把示例写成「今天你去做」。
- §19 每课至少一处 lemon 真实工作例子，须有可复制示例；字数不限，以讲透为准。
- 官方来源用上表链接；工具行为/版本/用量以官方文档当日为准，本地旧快照与现行产品不一致时以现行官方文档为准并说明差异。
- 标题行统一「今日一课：<课名>」、只放课名（直接加粗≤52 字），课文另段；一招标题行「今日一招：名称——核心逻辑一句」、正文另段。整段正文不塞 .ttl 全加粗（050–052 复发教训，merge/site_quality 拦截）。
- 安全红线：不教无校验 curl|bash、irm|iex，不指令扫描密钥/密码/个人数据，危险命令分级（检查表 6-187）。

## 更新方法

- 每周一（或发完周日刊后）由 lemon 按 syllabus.md 第二周期进阶篇把本文件滚动到新一周：当周表换成新一周、下周预告顺延一周，进度行更新到最新已发期次。
- 课名、要点、官方来源从 syllabus.md 原样摘录，不另编；实际课次与课表有偏差时先改 syllabus.md 再同步本文件，并在进度行注明。

## 2026-12-22 同步（Bosen 批准盘点并同步全部表）
- 检查表现行口径：613 名义/583 有效/30 作废（2026-12-22）。旧同步段中的 590/598 等数字均为当时口径、只作历史沿革，不作现行依据。
- 分工（历史口径，已被文末分区4同步替代）：Mint 日报初稿＋前端布局、只写不审不决定发表；Lizi 后端；lemon 主编/主审/调度并直接改稿；大森＋Orange 双交叉审日报（最终 PASS 销账才算过）；DeepSeek 2026-12-16 加入，审长文/特刊；号外只 Orange 审。双审制度不废。
- 冻结（2026-12-11 Bosen 定）：小森/大森双号停登，lemon 不登两号、不走 Flow/Gemini/Antigravity/NotebookLM/云盘，直到 Bosen 点头；冻结期 lemon 亲写简报/版画/口播、Orange 只审（停登例外）。解封后也不直接用小森：lemon 备稿告诉 Bosen、Bosen 手动发送（手动派发，Mint 复核同理）。
- 版画：十项评分每项≥9、总分 90+，以 Mint 037 为基准；推送前四边像素扫描＋实看全图，黑边黑条清零才推；节气图只放交节当天，图下一句图注；001–052 版画已定版，小森回来不复审。
- 口播：源文本只含要读出口的字，锁读音只许同音字替换（朝用昭锁 zhāo）、绝不加注解句；语速 92、约 2 分钟、单人主持；生成后逐字听核开头刊名与全部数字专名，不对重做不推。
- 标题类 .ttl 只放标题：曲名/番名/书名/主题/短语加粗，作者/歌手/出品/释义等元信息进 ttl-meta（常规字重），正文/摘录/剧情/解读拆 ttl-body 普通段；直接加粗文本超过 52 字由 merge 脚本与 site_quality.py 拦截（050–052 五栏整段加粗复发教训，2026-12-22）。

## 2026-12-22 分区4口径同步（现行口径，覆盖此前同步段冲突处）
- 分工（Bosen 2026-12-22 定）：小森解封回来后主笔日报、版画与长文，lemon＋DeepSeek 双审（作者不审自稿）；冻结期 lemon 亲写日报/版画/口播、Orange 审日报、号外 Orange 审、特刊 DeepSeek 审，双审制度不废、冻结为例外。解封后手动派发：lemon 备稿、告诉 Bosen、Bosen 手动发送，lemon 不直接登小森/大森号派活（Mint 复核同理），直到 Bosen 另行点头。切换见 unfreeze-switch-checklist.md。
- 送审载体：稿件与审稿意见一律贴消息正文，不传附件；长稿分段贴并编号，审回逐条销账。
- 版画：三色、留白≥40%、无字无人；十项每项≥9、总分 90+、以 Mint 037 为基准，节气图只放交节当天，图下一句图注，推送前四边像素扫描＋实看全图；模型统一 Nano Banana 3（NB3）、单抽 x1、每期≤3 抽、960×380。001–052 期版画已定版，小森回来不复审、不重画存量。
- feed：主 feed（feed.xml）只收日报＋号外；特刊走独立 feed，不进主 feed。号外按发布时间倒序（最新在前，补档按实际发布时间归位；更新保留原始发布时间与深链接）。
- 目录分组 5 柱：①五城晨事（§1/§2/§3·4/§5·21）②世声市潮（§6/§7/§8）③起居三餐（§9·10/§12/§13）④案头开卷（§14/§15·16/§17/§18·19）⑤观星番影（§20/§22/§23/§24）；旧 8 章/8 组作废。合集五组：读过、听过、一诗、金句、天文；Agent 合集独立视图、每日一漫「看过」独立，旧七组合集作废。
- 七栏不重复（以 norepeat-index.md 实际登记为准）：金句、一诗（§15·16 两子栏）、晨光开卷（§17）、AI 一招（§18·19）、星野拾遗（§20）、耳畔晨曲（§22）、一帧好番（§23）；不含 §24（业界纪事另登记去重）；唯一跨栏例外 §23 与 §24。merge 登记与此一致。
- 搜索索引正文截断 600 字。检查表 613 名义/583 有效/30 作废不变。
