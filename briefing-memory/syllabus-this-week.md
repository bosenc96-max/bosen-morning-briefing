# §19 Agent 每日一课 · 本周课表（12/8–12/14）

- 本文件是本周的课表，只含本周 7 天的课。写 §19 只读本文件，不用读 syllabus.md 总表（总表 34KB，只在定下一周期主题、查以后几周时才读）。
- 每周一：lemon 把本文件换成当周 7 天的课（从 syllabus.md 总表抄当周课＋下周预告）。
- 每课结构：一课＋一个小技巧，字数不限，以讲透为准；验收：一个没用过 agent 的新手照着步骤能做出来、能说出每步为什么；每课至少 1 个打开核实过的官方来源链接。
- 循序渐进：每课只用前面课里讲过的概念和命令，新概念出现时先解释再用；每课开头一句话回扣前一课；难度只升不跳，不许跳课预设。
- 独家写法：每课尽量用 lemon 自己的真实工作当例子（翻车现场、工作流拆解、反向排雷），不得只讲功能清单。
- 写稿铁律：每课的命令与价格都在写稿当天重开官方页复核一次，不直接沿用本表数字。
- 可用性：五款都按正常实操课写，不因大陆可用性改讲法；价格与可用性事实仍以官方来源为准。

## 本周：Antigravity 收尾 ＋ DeepSeek Harness 周 ＋ 工作台开篇（12/8–12/14）

| 日期 | 星期 | 阶段 | 课名 | 要点 | 官方来源 |
|---|---|---|---|---|---|
| 12-08 | 二 | 小技巧 | 一键搬家：从 Claude Code / Codex 导入配置 | 小技巧：选“软件工程”布局时，提供 Bring over my setup from other Agentic Developer Tools，可从 Claude Code、Codex、Cursor、Gemini CLI 一键导入 MCP 服务器、skills、规则与指令。自定义：`.agents/` 目录下用纯文件配置 rules、skills、custom agents、`mcp_config.json`、`hooks.json`；读 AGENTS.md。注意：FAQ 明确禁止用第三方软件套用 Antigravity 登录，违者可停号。 | https://antigravity.google/docs/getting-started ； https://antigravity.google/docs/faq |
| 12-09 | 三 | 入门 | DeepSeek Harness 是什么 | DeepSeek 官方的开源 agent harness，2026 年 8 月开发者预览发布，MIT 协议开源；定位不是聊天机器人，而是“一切皆插件”的 agent 底座：模型连接、工具、技能、会话、界面本身都是插件，可自由组合。与聊天/App 的区别：聊天是面向个人的对话产品，Harness 是让 agent 在本地工作区里干活的开发框架——读写本地文件、运行脚本、批量处理文件、后台执行长任务、装插件。与 API 的区别：API 是按 token 计费的模型调用接口，Harness 是调用模型去执行任务的 agent 外壳，也可接别的厂商模型。Harness 本身免费；模型按 DeepSeek 开放平台计价（写稿当天重开价目页复核）。提醒：开发者预览、迭代迅速、“将会有不兼容的改动”，先读安全须知 SAFETY.md。 | https://deepseek.com/harness ； https://github.com/deepseek-ai/deepseek-harness ； https://platform.deepseek.com/api-docs/pricing |
| 12-10 | 四 | 上手 | 打开你电脑上那个鲸鱼图标 | 桌面 App（Bosen 已装）：官方自 2026 年 9 月 24 日起在 download.deepseek.com 提供安装包，Windows x64 与 Apple silicon Mac；它是 Electron 外壳，内含完整 Web UI 与 Node.js、pnpm、Python 运行时，装完即用，无需另装 Node。账号：Harness 本身免费开源，无需订阅；用模型时需配 API key——默认接 DeepSeek 开放平台（需预付费充值），也可接其他厂商模型。无桌面版的平台：装 Node.js 后运行 `npx @deepseek-ai/dsh web`，默认在 http://127.0.0.1:3080 启动并打开浏览器。首任务：让它整理一个真实文件夹（例如“把下载文件夹里的 PDF 按主题分到子文件夹，并列一张清单”），在 Trajectory（执行轨迹）视图里看它每一步调用了什么工具。写稿前以桌面 App 实测为准。 | https://deepseek.com/harness ； https://github.com/deepseek-ai/deepseek-harness |
| 12-11 | 五 | 日常使用 | @文件、/指令与 Trajectory | 输入框里 `@文件` 或 `@对话`、`/指令`，指定工作区内修改。Trajectory 执行轨迹视图：查看每一步工具调用与运行细节，用于排错。默认模型为 DeepSeek-V4.1-Flash High，也可接其他厂商模型。 | https://deepseek.com/harness |
| 12-12 | 六 | 精通 | 一切皆插件：创造模式 | 一切皆插件：模型、工具、技能、会话、界面都由插件组成；可装现有插件，也可在“创造模式”里通过对话创建自己的插件。底层是 Cordis 架构（设计见论文《A Programming Paradigm for Spatiotemporal Composability》）。 | https://github.com/deepseek-ai/deepseek-harness ； https://deepseek.com/harness |
| 12-13 | 日 | 小技巧 | 后台任务：关掉窗口，活还在干 | 小技巧：耗时任务后台执行、随时查看进度；桌面 App 关掉主窗口后活动任务仍在后台跑。另有 CLI 与 Python 入口。注意：DSH 的子代理/并行多 agent 功能在能打开的官方材料里没有明确说明，写课时不要凭空写 DSH 有子代理；工作台周只讲已核实的后台任务＋插件架构。 | https://deepseek.com/harness |
| 12-14 | 一 | 工作台 Day 1 | 先学会验：怎么验收 agent 的活 | 验收三招：①任务里写清完成标准；②逼它先写验证脚本、跑出真实结果日志再汇报，不看结果不点头；③对照 AGENTS.md 里的规则一条一条对。AGENTS.md 是五款的共同语言（Claude Code 用 CLAUDE.md、Codex 用 AGENTS.md、Antigravity 读 AGENTS.md、Muse Code 读 AGENTS.md、DSH 仓库自带 AGENTS.md，也软链为 CLAUDE.md）：项目说明、构建命令、测试方法、约定，一份规则、五处通用——完成标准就写在这里，验收时照着它对。验收在先、分工在后：Day 2–4 再学多 agent 调度。 | https://code.claude.com/docs/en/sub-agents ； https://github.com/deepseek-ai/deepseek-harness ； https://antigravity.google/docs/getting-started |

## 下周预告（12/15–12/21）

| 日期 | 星期 | 阶段 | 课名 | 要点 | 官方来源 |
|---|---|---|---|---|---|
| 12-15 | 二 | 工作台 Day 2 | Claude Code：子代理＋worktree 隔离 | 子代理：每个子代理有独立上下文窗口、自定义系统提示、独立工具权限与用量；主会话委派任务，子代理只返回摘要，省主会话上下文。存放位置决定作用域：`.claude/agents/`（本项目）、`~/.claude/agents/`（全部项目）。内置子代理 Explore（快速只读搜索）、Plan、General-purpose；可用 `model: haiku` 把探索类任务路由到更便宜的模型。隔离：子代理可设 `isolation: worktree`，在独立 Git worktree 里运行，避免动主分支。Agent teams：可把子代理定义复用为团队成员。 | https://code.claude.com/docs/en/sub-agents |
| 12-16 | 三 | 工作台 Day 3 | Antigravity：桌面指挥中心 | Agent Manager 与后台子代理：`/agents` 在活跃的后台子代理之间切换；`/browser` 把浏览器操作交给内置浏览器子代理。定时任务：`/schedule` 可把指令设为一次性延时任务或周期 cron。跨工具导入：首次设置可从 Claude Code、Codex、Cursor、Gemini CLI 导入 MCP、skills、规则。Headless CI：`agy -p` 非交互模式用于脚本与 CI。 | https://antigravity.google/docs/getting-started |
| 12-17 | 四 | 工作台 Day 4 | Codex＋DSH：多终端、云端与后台任务 | Codex 的并行方式：多个终端窗口各跑一个 `codex` 会话（不同文件夹/不同分支），或把任务发到云端（Codex Web）并行跑；`codex exec` 非交互模式可用于脚本与自动化。DSH：后台任务（多个长任务可并行挂起、随时查看进度）＋插件架构。分工建议：Claude Code 适合“主会话拆任务、多子代理并行探索”；Muse Code 适合“和 Claude Code 同形的终端 agent，子代理拆任务、muse exec 批量跑”；Antigravity 适合“桌面指挥中心”；Codex 适合“本地一个、云端几个”；DSH 适合“挂着长任务、随时看进度”。 | https://github.com/openai/codex ； https://deepseek.com/harness |
| 12-18 | 五 | 工作台 Day 5 | 成本对照与怎么选 | 怎么选：按任务选工具——Claude Code 子代理＋worktree 适合拆任务并行探索；Muse Code 终端 agent、子代理拆任务、muse exec 批量跑；Antigravity 适合桌面指挥中心；Codex 适合本地一个、云端几个；DSH 适合挂长任务、看进度。成本对照（月付起点，写稿当天复核）：Claude Pro $20/月起（含 Claude Code）；Muse Code 订阅 $5/月起（Everyday）；Codex 需 ChatGPT Plus $20/月起（CLI 全开）；Antigravity 免费起步，Pro $19.99/月起；DSH 本身免费，只付模型 token 费（Flash 约 $0.15–$0.30/百万输入 token）。收尾：入门篇 30 天学完，五款的定位、分工与边界都清楚了；明天起进阶篇，同一批工具往深里学，课程表一直写下去，不停。 | https://claude.com/pricing ； https://learn.chatgpt.com/docs/pricing ； https://antigravity.google/pricing ； https://platform.deepseek.com/api-docs/pricing |
| 12-19 | 六 | 入门 | AGENTS.md＋MCP：规矩与工具一次配齐 | AGENTS.md 进阶写法：分层规则、条件指令、团队共享一份；完成标准写进 AGENTS.md（验收课的延续）。MCP：服务器怎么配、接上之后 agent 能调什么外部工具；以当日官方文档为准。 | https://code.claude.com/docs/en/quickstart |
| 12-20 | 日 | 上手 | Hooks：让 agent 在关键时刻自动干活 | 官方文档 Hooks 章节：什么事件能触发 hook、能自动做什么；写课时以当日官方文档为准，不凭旧知识写配置。 | https://code.claude.com/docs/en/quickstart |
| 12-21 | 一 | 日常使用 | 自定义子代理：给 agent 写人设 | 子代理是带 YAML frontmatter 的 Markdown 文件，自定义系统提示、工具权限与用量；存放位置决定作用域：`.claude/agents/`（本项目）、`~/.claude/agents/`（全部项目）。 | https://code.claude.com/docs/en/sub-agents |

## 2026-12-08 同步（Bosen 批准）
- 五城最高必须查到换源裁决（6-189）、推送底本防盖回（6-190）；检查表 590 名义/560 有效/30 作废。版画等齐一起上小森严审；菜价取消。本文件与本次规则无直接条文冲突，已核。
- 号外只由 Orange 审（2026-12-08 Bosen 新定，取代 lemon 本人审）：lemon 写、Orange 独立审过才发。

## 2026-12-09 同步（Bosen 批准）
- 其十八升级双子块「番讯与业界」（新番小讯+业界纪事，040 期起，checklist 6-191～6-198）；检查表 598 名义/568 有效/30 作废。本文件正文与本次规则无直接关系，仅计数同步。

## 2026-12-10 同步（Bosen 批准）
- 行星时刻源：TheSkyLive 无沈阳坐标/时区升落时刻，Bosen 批准 timeanddate 沈阳夜空表替代 TheSkyLive 作行星升落/中天时刻交叉核对源，NASA JPL Horizons 仍为精确计算源；checklist 2-9-10/2-9-12 已按此改（040 期起）。
- 热搜榜单源受限：微博/抖音/百度官方实时页需登录/反爬，Mint 远程环境无登录态拿不到；存档源 solarhell/hot-search-crawler 每小时 24 分存档、无 11:30 快照。用最接近截稿的近时快照（如 040 期 11:24）并在栏内披露，来源与时间放卡片标题下小注（第一版格式：标题只写「抖音热搜」「微博热搜」，来源说明不占编号位）；与要闻重复的名次跳过并在小注注明；百度无可核快照时不列、不编。checklist 2-4-4/2-4-5 已按此改。
- Mint 分工（Bosen 2026-12-10 定）：Mint（Antigravity）只做两件事——日报初稿＋前端布局（网页前端）；审后修改由 lemon 直接改，Mint 只写不审、不决定发表。Codex（Lizi）负责后端；lemon 主编/主审/调度。Lizi 立绘须与现有五人同画风，不行由 Lizi 写提示词、小森画。
- 教程新格局：Antigravity 教程并入《Google AI Pro 全家桶完全教程》作第六篇，不再单独入口（旧链接保留跳转，特刊只留一张 Google 六篇卡）；Google 六篇、Codex 教程、Muse 教程均已上线（2026-12-10）。教程一律完完全全完美版标准、角落缝隙全写，各写自家（Mint 写 Antigravity、Lizi 写 Codex、lemon 写 Muse、小森写 Google 全家桶），lemon 审、大森不审教程。
- 版画作者例外：040 期版画由小森 Flow 画（非 Mint 自画，Mint 本周额度紧）；常态仍 Mint 画、小森严审，额度紧时可由小森/lemon 接力，标准不变（至少 037 水平、960×380、图下一句话解释、每期派活与并入核对为硬项）。
