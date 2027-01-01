# Agent 每日一课 · 课程表（§19）

- 周期：滚动周期制，永不断档。第一周期入门篇 30 天（2026-11-19–12-18，五款各 5 天＋工作台 5 天）；第二周期进阶篇 25 天（2026-12-19–2027-01-12）；第三周期起实战项目篇（2027-01-13 起，5 天一个项目，滚动续写）。
- 第一周期顺序：Claude（11/19–23）→ Muse（11/24–28）→ Codex（11/29–12/3）→ Antigravity（12/4–8）→ DeepSeek Harness（12/9–13）→ 多 Agent 工作台（12/14–18）。
- 第二周期顺序：Claude 进阶（12/19–23）→ Codex 进阶（12/24–28）→ Antigravity 进阶（12/29–1/2）→ DeepSeek Harness 进阶（1/3–7）→ 多 Agent 工作台进阶（1/8–12）。
- 滚动续写规则：每周期结束前 3 天定下一周期主题并写入本表；新工具进表前须单独调研（官方页打开核实＋大陆可用性）；课程表永不断档，每课仍须按检查表 2-19-x 逐项核对。
- 每课结构：一课＋一个小技巧，字数不限，以讲透为准（Bosen 2026-11-19 14:22 定：这版的目的是真教会 agent 小白，篇幅不是问题，再多都能接受）；验收：一个没用过 agent 的新手照着步骤能做出来、能说出每步为什么；每课至少 1 个打开核实过的官方来源链接。
- 循序渐进（Bosen 2026-11-19 14:33 定：小白跟着这个板块也能一点点学明白）：每课只用前面课里讲过的概念和命令，新概念出现时先解释再用；每课开头一句话回扣前一课；难度只升不跳，不许跳课预设。
- 独家写法＋双师（Bosen 2026-11-19 16:00 定：lemon 和 Gemini 一起当老师）：每课尽量用 lemon 自己的真实工作当例子——翻车现场（真实失误与检查表怎么防住）、工作流拆解（抓取→核对→写稿→互审→发布）、反向排雷（同一条指令模糊版 vs 明确版，讲 lemon 收到时是怎么跑偏的）；不得只讲功能清单。Gemini 不只审稿，也出教学想法：每周期开始前 3 天定下一周期主题时，问一次 Gemini 有什么要补的（2026-11-19 改进意见存 hidden_files/gemini-ideas-section19-2026-11-19.md）。
- 可用性（Bosen 2026-11-19 14:20 定：不用管大陆能不能用，只管教）：五款都按正常实操课写，不因大陆可用性改讲法；价格与可用性事实仍以官方来源为准（见检查表 6-89）。
- 写稿铁律：每课的命令与价格都在写稿当天重开官方页复核一次，不直接沿用本表数字（五款迭代都很快，DSH 官方自称“将会有不兼容的改动”）。
- 调研底本：2026-11-19 调研报告（子代理完成，官方页当日打开核实；未直接打开的页已注明“转述自某日读数”）。DSH 官方文档站当日打开超时，DSH 周的课以产品页＋仓库 README＋桌面 App 实测为准。Muse Code 2026-11-19 搜索核实（第三方指南转述官方文档，写课前重开 developer.meta.com/ai/products/muse-code/ 官方页复核）。

## 进度（2026-12-22）

已发至 052 期，第二周期进阶篇 Claude Code 进阶周按表推进无偏差：049 期（12/19）AGENTS.md＋MCP、050 期（12/20）Hooks、051 期（12/21）自定义子代理、052 期（12/22）Skills 编写；053 期（12/23）权限精细化，12/24 起 Codex 进阶周。当周课表见 syllabus-this-week.md（12/21–12/27）。冻结期课程由 lemon 亲写＋Orange 只审，解封后手动派发恢复；检查表 613 名义/583 有效/30 作废。

## 第一周：Claude Code（Anthropic）

| 日期 | 星期 | 阶段 | 课名 | 要点 | 官方来源 |
|---|---|---|---|---|---|
| 11-19 | 四 | 入门 | Claude Code 是什么 | 终端里的 agent 式编程工具：在代码仓库里读代码、改文件、跑命令、跑测试，按自然语言指令完成多步骤任务；另有桌面 App 与 VS Code / JetBrains 插件。官方政策：Anthropic Supported Regions Policy 未列出中国大陆、香港、澳门。价格：Free $0；Pro $20/月（年付 $17/月）；Max $100/月；Ultra $200/月，Claude Code 包含在全部付费套餐中。 | https://code.claude.com/docs/en/quickstart ； https://claude.com/pricing ； https://anthropic.com/supported-countries |
| 11-20 | 五 | 上手 | 装上它，跑第一个任务 | 安装：macOS / Linux / WSL 先下载官方脚本审阅再执行：`curl -fsSL https://claude.ai/install.sh -o install.sh`，核对来源与内容（必要时校验完整性）后 `bash install.sh`；Windows PowerShell 同理先 `irm https://claude.ai/install.ps1 -OutFile install.ps1` 审阅后再运行（远程脚本不得无校验直执行，检查表 6-187）；另有 npm（`npm install -g @anthropic-ai/claude-code`，需 Node.js 22+）。验证：`claude --version`。账号：首次运行提示浏览器登录，需 Claude 订阅、Console API 账号，或经 Bedrock / Google Cloud / Microsoft Foundry。首个 10 分钟任务：`cd` 进项目文件夹运行 `claude`，先问“这个项目是做什么的？”，再给一个小改动任务，确认后按 Yes 批准。 | https://code.claude.com/docs/en/quickstart |
| 11-21 | 六 | 日常使用 | 每天用的那几个命令 | 交互命令：`claude`（交互）、`claude "任务"`（带初始提示启动）、`claude -p "问题"`（一次性问答后退出）、`claude -c`（继续最近一次对话）、`claude -r`（恢复历史对话）。会话内命令：`/help`、`/clear`（新开对话）、`/resume`（恢复）、`/exit` 或连按两次 `Ctrl+D`。权限模式：`Shift+Tab` 切换，决定哪些操作无需事先询问即可执行。上下文腐烂：同一个窗口连续聊十几个不相关需求，agent 越往后越健忘、幻觉越多；感觉它开始答非所问，就果断 `/clear`，先让它写一句交接摘要再开新局。 | https://code.claude.com/docs/en/quickstart |
| 11-22 | 日 | 精通 | 让它记住你的项目：CLAUDE.md | `/init` 生成 CLAUDE.md：把项目说明、构建命令、测试方法、约定写进去，每轮会话自动读取，解决“新会话上下文清零”问题。扩展项：Skills / Hooks / MCP（官方文档单列 “Extend Claude Code” 章节）。 | https://code.claude.com/docs/en/quickstart |
| 11-23 | 一 | 小技巧 | Git 快照：改坏了一键回退 | 小技巧：动手前先拍快照——`git commit` 把当前代码存一版，改坏了 `git checkout` / `git restore` 一键回退；先有“后悔药”再放手让它改文件。另：Claude Academy 的 Claude Code 101 免费自定进度课程（academy.claude.com），从官方课入门最稳。预告：子代理（subagent）有独立上下文窗口与工具权限，主会话委派任务、子代理只返回摘要，省主会话上下文；工作台周细讲。 | https://code.claude.com/docs/en/quickstart ； https://code.claude.com/docs/en/sub-agents ； https://git-scm.com/doc |

## 第二周：Meta Muse Code

| 日期 | 星期 | 阶段 | 课名 | 要点 | 官方来源 |
|---|---|---|---|---|---|
| 11-24 | 二 | 入门 | Muse Code 是什么 | Meta 的终端 agent：2026 年 8 月 5 日以测试版发布，8 月 31 日走出测试版，命令是 `muse`，在项目文件夹里读代码、改文件、跑命令、跑测试，按自然语言指令完成多步骤任务；背后是 Muse 模型家族（与 lemon 同一模型家族）：10 月 12 日发布的 Wonder 系列是当前旗舰（Wonder 四档都能用，Wonder Full 只在 Power、Maximum 两档），Spark 1.3 定位轻量低价，产品页上 1.3 排在前面、1.2 也在列。登录两种：浏览器登录 Muse 订阅，或 Meta Model API key（`META_API_KEY`）。价格：订阅 Everyday $5/月、High $15/月、Power $50/月、Maximum $200/月，也可按 token 用量付费；写稿当天重开官方页复核。 | https://developer.meta.com/ai/products/muse-code/ |
| 11-25 | 三 | 上手 | 装上它，跑第一个任务 | 安装：macOS / Linux 先下载官方脚本审阅再执行：`curl -fsSL https://dev.meta.ai/install.sh -o install.sh`，核对来源与内容后 `bash install.sh`；Windows PowerShell 同理先下载 install.ps1 审阅后再运行（远程脚本不得无校验直执行，检查表 6-187）。验证：`muse --version`。账号：首次运行浏览器登录（订阅）或粘贴 API key。首个 10 分钟任务：`cd` 进项目文件夹运行 `muse`，先问“这个项目是做什么的？”，再给一个小改动任务，按提示批准。 | https://developer.meta.com/ai/products/muse-code/ |
| 11-26 | 四 | 日常使用 | 每天用的那几个命令 | 交互：`muse` 进终端界面；`muse exec "任务"` 单次非交互跑完即走，适合脚本与 CI；`/models` 切换模型。审批与沙箱默认开启，危险操作先问你。`muse replay` 回看事件日志，按步骤复盘每一次改动与工具调用。 | https://developer.meta.com/ai/products/muse-code/ |
| 11-27 | 五 | 精通 | 让它记住你的项目：AGENTS.md | AGENTS.md 是项目说明文件，Muse Code 每次会话都读：项目说明、构建命令、测试方法、约定写进去。扩展项：子代理（独立上下文与工具权限）、MCP 接外部工具、Skills、Hooks；写课时以当日官方文档为准。 | https://developer.meta.com/ai/products/muse-code/ |
| 11-28 | 六 | 小技巧 | 订阅怎么选，muse exec 批量跑 | 小技巧：先拿 Everyday（$5/月）练手，用量大了再往上加档；也可以只用 API key 按量付费，不订阅。批量任务用 `muse exec` 非交互跑，适合脚本与 CI；每个任务前后都做 Git 提交，方便回滚。 | https://developer.meta.com/ai/products/muse-code/ |

## 第三周：OpenAI Codex

| 日期 | 星期 | 阶段 | 课名 | 要点 | 官方来源 |
|---|---|---|---|---|---|
| 11-29 | 日 | 入门 | Codex 是什么：四种形态 | 终端 CLI、IDE 插件、桌面 App、云端 agent（Codex Web）四种形态；CLI 版“运行在你自己的电脑上”，在项目文件夹里读代码、改文件、跑命令、跑测试。官方支持国家列表无中国大陆、香港、澳门（页首警告在未列出地区访问可能导致账号被封或停用）。价格：无单独订阅，包含在 ChatGPT 套餐里；Free $0（仅桌面 App）；Go $8/月；Plus $20/月（CLI 全开）；Pro $100 / $200 / $500/月；写稿当天重开价目页复核。 | https://github.com/openai/codex ； https://platform.openai.com/docs/supported-countries ； https://learn.chatgpt.com/docs/pricing |
| 11-30 | 一 | 上手 | 装上 Codex，十分钟认识你的项目 | 安装：macOS / Linux 先下载官方脚本审阅再执行：`curl -fsSL https://chatgpt.com/codex/install.sh -o install.sh`，核对来源与内容后 `sh install.sh`；Windows PowerShell 同款 install.ps1 先下载审阅再运行（远程脚本不得无校验直执行，检查表 6-187）；另可用 npm（`npm install -g @openai/codex`）或 Homebrew。装完在项目文件夹运行 `codex`，首次选 Sign in with ChatGPT（浏览器登录）或用 API key（`codex login`）。注意：Windows 仍属实验性，官方建议在 WSL2 里运行。首任务：先让它解释项目（`Tell me about this project`），只读不改，确认理解正确。 | https://github.com/openai/codex |
| 12-01 | 二 | 日常使用 | 斜杠命令与沙箱：先学规矩再放权 | 官方斜杠命令：`/feedback`、`/goal`、`/init`、`/mcp`、`/plan`、`/review`、`/status`。沙箱与审批模式：默认只能在工作区内写文件、默认关闭网络；每次越界操作前会询问。先学 `/permissions` 再放权。 | https://developers.openai.com/codex/cli/reference |
| 12-02 | 三 | 精通 | AGENTS.md：Codex 的记忆文件 | `/init` 生成 AGENTS.md，项目规则的持久存放处，Codex 每次会话都会读。配置：`~/.codex/config.toml`，命令行 `-c key=value` 可单次覆盖。MCP 服务器接入：通过 `/mcp` 管理，可接外部工具。云端任务（Codex Web）：在 chatgpt.com/codex 上把任务交给云端跑，不占本地电脑；Free / Go 套餐不含云端功能，需 Plus 及以上。 | https://github.com/openai/codex ； https://developers.openai.com/codex/cli/reference |
| 12-03 | 四 | 小技巧 | 并行与回滚：两个保命习惯 | 小技巧一：Git 检查点——官方建议每个任务前后都做 Git 提交，方便回滚。小技巧二：Codex 没有像 Claude Code 那样的内置子代理系统，并行靠多个终端窗口各跑一个 `codex` 会话（不同文件夹/不同分支），或把任务发到云端并行跑；`codex exec` 非交互模式可用于脚本与自动化。 | https://github.com/openai/codex |

## 第四周：Google Antigravity

| 日期 | 星期 | 阶段 | 课名 | 要点 | 官方来源 |
|---|---|---|---|---|---|
| 12-04 | 五 | 入门 | Antigravity 是什么：agent 先行的开发平台 | 不是“编辑器加 AI”，而是把目标交给 agent，它在编辑器、终端、浏览器里规划并执行，再通过 Artifacts（实施计划、代码 diff、架构图、截图、浏览器录像）向你汇报，你负责验证。四种形态：桌面 App（指挥中心）、`agy` CLI、IDE 插件、Python SDK。官方 FAQ：地理列表 222 个国家和地区，无中国大陆、香港、澳门；仅限 18 岁以上。价格：本身不单独收费，额度来自 Google AI 订阅；免费档 $0/月；Pro $19.99/月；Ultra 5x $99.99/月、20x $199.99/月；写稿当天重开价目页复核。 | https://antigravity.google/docs/getting-started ； https://antigravity.google/docs/faq ； https://antigravity.google/pricing |
| 12-05 | 六 | 上手 | 装上 Antigravity，十分钟跑通第一个任务 | 桌面 App：从 https://antigravity.google/download 下载安装包（macOS .dmg、Windows .exe、Linux 解压后运行 `./Antigravity`）。CLI：先下载官方脚本审阅再执行 `curl -fsSL https://antigravity.google/cli/install.sh -o install.sh`，核对来源与内容后 `bash install.sh`（远程脚本不得无校验直执行，检查表 6-187），默认装到 `~/.local/bin/agy`，验证用 `agy --version`。账号：个人 Google 账号或 Gemini Enterprise 账号登录；首次启动会问工作类型。首个 10 分钟任务（官方 CLI 教程原样）：`mkdir agy-demo && cd agy-demo`，运行 `agy`，输入 `Write a simple python script to fetch web page text`，按 `Y` 批准创建文件；再输入 `Run the python script and show me the output`，按 `Y` 确认运行，看输出。 | https://antigravity.google/docs/getting-started |
| 12-06 | 日 | 日常使用 | 执行模式与核心斜杠命令 | 执行模式：`auto` / `plan` / `default` / `accept-edits`，`Shift+Tab` 切换。核心斜杠命令：`/goal`（自主执行到底）、`/grill-me`（开工前先反问、澄清需求）、`/schedule`（一次性延时或定时 cron 任务）、`/browser`（实时 UI 测试、截图、网页检查交给浏览器子代理）、`/plugin`（管理 Marketplace 插件）。常用 CLI 命令：`agy`、`agy -i "提示"`、`agy -p "提示"`（单次非交互，适合脚本与 CI）、`/agents`、`/usage`、`/exit`。 | https://antigravity.google/docs/getting-started |
| 12-07 | 一 | 精通 | 别读日志，看 Artifacts | Artifacts 验证流：不读日志，改看 Artifacts——实施计划、diff、截图、浏览器录像；`Ctrl+R` 打开 Artifact Review，随时按 `/diff` 打开交互式 diff 查看器检查改动。Projects：agent 在 Project 边界内工作，定义仓库范围、文件范围与安全权限；新建项目时选 Add Folder 加入本地 Git 仓库。工作区模式：Local mode（当前文件夹）与 New worktree mode（隔离 Git worktree）。 | https://antigravity.google/docs/getting-started |
| 12-08 | 二 | 小技巧 | 一键搬家：从 Claude Code / Codex 导入配置 | 小技巧：选“软件工程”布局时，提供 Bring over my setup from other Agentic Developer Tools，可从 Claude Code、Codex、Cursor、Gemini CLI 一键导入 MCP 服务器、skills、规则与指令。自定义：`.agents/` 目录下用纯文件配置 rules、skills、custom agents、`mcp_config.json`、`hooks.json`；读 AGENTS.md。注意：FAQ 明确禁止用第三方软件套用 Antigravity 登录，违者可停号。 | https://antigravity.google/docs/getting-started ； https://antigravity.google/docs/faq |

## 第五周：DeepSeek Harness（DSH）

| 日期 | 星期 | 阶段 | 课名 | 要点 | 官方来源 |
|---|---|---|---|---|---|
| 12-09 | 三 | 入门 | DeepSeek Harness 是什么 | DeepSeek 官方的开源 agent harness，2026 年 8 月开发者预览发布，MIT 协议开源；定位不是聊天机器人，而是“一切皆插件”的 agent 底座：模型连接、工具、技能、会话、界面本身都是插件，可自由组合。与聊天/App 的区别：聊天是面向个人的对话产品，Harness 是让 agent 在本地工作区里干活的开发框架——读写本地文件、运行脚本、批量处理文件、后台执行长任务、装插件。与 API 的区别：API 是按 token 计费的模型调用接口，Harness 是调用模型去执行任务的 agent 外壳，也可接别的厂商模型。Harness 本身免费；模型按 DeepSeek 开放平台计价（写稿当天重开价目页复核）。提醒：开发者预览、迭代迅速、“将会有不兼容的改动”，先读安全须知 SAFETY.md。 | https://deepseek.com/harness ； https://github.com/deepseek-ai/deepseek-harness ； https://platform.deepseek.com/api-docs/pricing |
| 12-10 | 四 | 上手 | 打开你电脑上那个鲸鱼图标 | 桌面 App（Bosen 已装）：官方自 2026 年 9 月 24 日起在 download.deepseek.com 提供安装包，Windows x64 与 Apple silicon Mac；它是 Electron 外壳，内含完整 Web UI 与 Node.js、pnpm、Python 运行时，装完即用，无需另装 Node。账号：Harness 本身免费开源，无需订阅；用模型时需配 API key——默认接 DeepSeek 开放平台（需预付费充值），也可接其他厂商模型。无桌面版的平台：装 Node.js 后运行 `npx @deepseek-ai/dsh web`，默认在 http://127.0.0.1:3080 启动并打开浏览器。首任务：让它整理一个真实文件夹（例如“把下载文件夹里的 PDF 按主题分到子文件夹，并列一张清单”），在 Trajectory（执行轨迹）视图里看它每一步调用了什么工具。写稿前以桌面 App 实测为准。 | https://deepseek.com/harness ； https://github.com/deepseek-ai/deepseek-harness |
| 12-11 | 五 | 日常使用 | @文件、/指令与 Trajectory | 输入框里 `@文件` 或 `@对话`、`/指令`，指定工作区内修改。Trajectory 执行轨迹视图：查看每一步工具调用与运行细节，用于排错。默认模型为 DeepSeek-V4.1-Flash High，也可接其他厂商模型。 | https://deepseek.com/harness |
| 12-12 | 六 | 精通 | 一切皆插件：创造模式 | 一切皆插件：模型、工具、技能、会话、界面都由插件组成；可装现有插件，也可在“创造模式”里通过对话创建自己的插件。底层是 Cordis 架构（设计见论文《A Programming Paradigm for Spatiotemporal Composability》）。 | https://github.com/deepseek-ai/deepseek-harness ； https://deepseek.com/harness |
| 12-13 | 日 | 小技巧 | 后台任务：关掉窗口，活还在干 | 小技巧：耗时任务后台执行、随时查看进度；桌面 App 关掉主窗口后活动任务仍在后台跑。另有 CLI 与 Python 入口。注意：DSH 的子代理/并行多 agent 功能在能打开的官方材料里没有明确说明，写课时不要凭空写 DSH 有子代理；工作台周只讲已核实的后台任务＋插件架构。 | https://deepseek.com/harness |

## 第六周：多 Agent 工作台（12/14–18）

| 日期 | 星期 | 阶段 | 课名 | 要点 | 官方来源 |
|---|---|---|---|---|---|
| 12-14 | 一 | 工作台 Day 1 | 先学会验：怎么验收 agent 的活 | 验收三招：①任务里写清完成标准；②逼它先写验证脚本、跑出真实结果日志再汇报，不看结果不点头；③对照 AGENTS.md 里的规则一条一条对。AGENTS.md 是五款的共同语言（Claude Code 用 CLAUDE.md、Codex 用 AGENTS.md、Antigravity 读 AGENTS.md、Muse Code 读 AGENTS.md、DSH 仓库自带 AGENTS.md，也软链为 CLAUDE.md）：项目说明、构建命令、测试方法、约定，一份规则、五处通用——完成标准就写在这里，验收时照着它对。验收在先、分工在后：Day 2–4 再学多 agent 调度。 | https://code.claude.com/docs/en/sub-agents ； https://github.com/deepseek-ai/deepseek-harness ； https://antigravity.google/docs/getting-started |
| 12-15 | 二 | 工作台 Day 2 | Claude Code：子代理＋worktree 隔离 | 子代理：每个子代理有独立上下文窗口、自定义系统提示、独立工具权限与用量；主会话委派任务，子代理只返回摘要，省主会话上下文。存放位置决定作用域：`.claude/agents/`（本项目）、`~/.claude/agents/`（全部项目）。内置子代理 Explore（快速只读搜索）、Plan、General-purpose；可用 `model: haiku` 把探索类任务路由到更便宜的模型。隔离：子代理可设 `isolation: worktree`，在独立 Git worktree 里运行，避免动主分支。Agent teams：可把子代理定义复用为团队成员。 | https://code.claude.com/docs/en/sub-agents |
| 12-16 | 三 | 工作台 Day 3 | Antigravity：桌面指挥中心 | Agent Manager 与后台子代理：`/agents` 在活跃的后台子代理之间切换；`/browser` 把浏览器操作交给内置浏览器子代理。定时任务：`/schedule` 可把指令设为一次性延时任务或周期 cron。跨工具导入：首次设置可从 Claude Code、Codex、Cursor、Gemini CLI 导入 MCP、skills、规则。Headless CI：`agy -p` 非交互模式用于脚本与 CI。 | https://antigravity.google/docs/getting-started |
| 12-17 | 四 | 工作台 Day 4 | Codex＋DSH：多终端、云端与后台任务 | Codex 的并行方式：多个终端窗口各跑一个 `codex` 会话（不同文件夹/不同分支），或把任务发到云端（Codex Web）并行跑；`codex exec` 非交互模式可用于脚本与自动化。DSH：后台任务（多个长任务可并行挂起、随时查看进度）＋插件架构。分工建议：Claude Code 适合“主会话拆任务、多子代理并行探索”；Muse Code 适合“和 Claude Code 同形的终端 agent，子代理拆任务、muse exec 批量跑”；Antigravity 适合“桌面指挥中心”；Codex 适合“本地一个、云端几个”；DSH 适合“挂着长任务、随时看进度”。 | https://github.com/openai/codex ； https://deepseek.com/harness |
| 12-18 | 五 | 工作台 Day 5 | 成本对照与怎么选 | 怎么选：按任务选工具——Claude Code 子代理＋worktree 适合拆任务并行探索；Muse Code 终端 agent、子代理拆任务、muse exec 批量跑；Antigravity 适合桌面指挥中心；Codex 适合本地一个、云端几个；DSH 适合挂长任务、看进度。成本对照（月付起点，写稿当天复核）：Claude Pro $20/月起（含 Claude Code）；Muse Code 订阅 $5/月起（Everyday）；Codex 需 ChatGPT Plus $20/月起（CLI 全开）；Antigravity 免费起步，Pro $19.99/月起；DSH 本身免费，只付模型 token 费（Flash 约 $0.15–$0.30/百万输入 token）。收尾：入门篇 30 天学完，五款的定位、分工与边界都清楚了；明天起进阶篇，同一批工具往深里学，课程表一直写下去，不停。 | https://claude.com/pricing ； https://learn.chatgpt.com/docs/pricing ； https://antigravity.google/pricing ； https://platform.deepseek.com/api-docs/pricing |

## 第二周期：进阶篇（2026-12-19–2027-01-12）

- 同一批工具往深里学（Muse 的进阶内容并入工作台进阶周：子代理/MCP/Hooks/Skills 的跨工具对照），每款 5 天＋工作台进阶 5 天，共 25 天。
- 进阶篇各课的具体命令与配置写法以写稿当天打开的官方文档为准，本表只定主题与方向（入门篇调研时已核实各工具的核心功能，进阶细节写课时逐条复核）。

## 第七周：Claude Code 进阶

| 日期 | 星期 | 阶段 | 课名 | 要点 | 官方来源 |
|---|---|---|---|---|---|
| 12-19 | 六 | 入门 | AGENTS.md＋MCP：规矩与工具一次配齐 | AGENTS.md 进阶写法：分层规则、条件指令、团队共享一份；完成标准写进 AGENTS.md（验收课的延续）。MCP：服务器怎么配、接上之后 agent 能调什么外部工具；以当日官方文档为准。 | https://code.claude.com/docs/en/quickstart |
| 12-20 | 日 | 上手 | Hooks：让 agent 在关键时刻自动干活 | 官方文档 Hooks 章节：什么事件能触发 hook、能自动做什么；写课时以当日官方文档为准，不凭旧知识写配置。 | https://code.claude.com/docs/en/quickstart |
| 12-21 | 一 | 日常使用 | 自定义子代理：给 agent 写人设 | 子代理是带 YAML frontmatter 的 Markdown 文件，自定义系统提示、工具权限与用量；存放位置决定作用域：`.claude/agents/`（本项目）、`~/.claude/agents/`（全部项目）。 | https://code.claude.com/docs/en/sub-agents |
| 12-22 | 二 | 精通 | Skills 编写：把你的工作流写成可复用的技能 | skill 是什么、什么场景值得写成 skill、怎么写；以当日官方文档为准。 | https://code.claude.com/docs/en/quickstart |
| 12-23 | 三 | 小技巧 | 权限精细化：settings 与允许清单 | 哪些操作放行、哪些必须问、怎么按项目配；Shift+Tab 切换权限模式之外更细的管法，以当日官方文档为准。 | https://code.claude.com/docs/en/quickstart |

## 第八周：OpenAI Codex 进阶

| 日期 | 星期 | 阶段 | 课名 | 要点 | 官方来源 |
|---|---|---|---|---|---|
| 12-24 | 四 | 入门 | AGENTS.md 进阶写法 | 分层规则、条件指令、团队共享一份 AGENTS.md；写课时以当日官方文档为准。 | https://github.com/openai/codex ； https://developers.openai.com/codex/cli/reference |
| 12-25 | 五 | 上手 | MCP 深度：接数据库、接浏览器、接本地服务 | `/mcp` 管理 MCP 服务器，配好后 Codex 能调哪些外部工具。 | https://developers.openai.com/codex/cli/reference |
| 12-26 | 六 | 日常使用 | 云端任务编排：Codex Web 并行跑多个任务 | 在 chatgpt.com/codex 上把任务交给云端跑、不占本地电脑；多个任务并行、看结果、合代码；需 Plus 及以上。 | https://github.com/openai/codex |
| 12-27 | 日 | 精通 | codex exec 自动化：写脚本批量跑任务 | 非交互模式接脚本与 CI；每个任务前后 Git 提交的习惯。 | https://github.com/openai/codex |
| 12-28 | 一 | 小技巧 | 沙箱策略：工作区、网络、审批三档怎么配 | 默认工作区内写、默认关网络；什么场景放宽、什么场景收紧；写课时重开官方文档复核。 | https://developers.openai.com/codex/cli/reference |

## 第九周：Google Antigravity 进阶

| 日期 | 星期 | 阶段 | 课名 | 要点 | 官方来源 |
|---|---|---|---|---|---|
| 12-29 | 二 | 入门 | .agents/ 自定义：rules、skills、custom agents | 纯文件配置，`mcp_config.json`、`hooks.json`；读 AGENTS.md。 | https://antigravity.google/docs/getting-started |
| 12-30 | 三 | 上手 | Artifacts 深度验证 | 实施计划、diff、截图、浏览器录像怎么审；`Ctrl+R` 打开 Artifact Review，`/diff` 打开交互式 diff 查看器。 | https://antigravity.google/docs/getting-started |
| 12-31 | 四 | 日常使用 | /schedule 自动化：一次性延时与周期 cron | 把指令设为定时任务；适合定时巡查、定时汇总。 | https://antigravity.google/docs/getting-started |
| 01-01 | 五 | 精通 | 浏览器子代理深度：/browser 做 UI 测试 | 实时 UI 测试、截图、网页检查交给浏览器子代理；什么时候该用人眼复核。 | https://antigravity.google/docs/getting-started |
| 01-02 | 六 | 小技巧 | 多项目管理：Projects 边界与模式切换 | Project 定义仓库范围、文件范围与安全权限；Local mode 与 New worktree mode 怎么选；agent 运行时会阻止电脑休眠。 | https://antigravity.google/docs/getting-started ； https://antigravity.google/docs/faq |

## 第十周：DeepSeek Harness 进阶

| 日期 | 星期 | 阶段 | 课名 | 要点 | 官方来源 |
|---|---|---|---|---|---|
| 01-03 | 日 | 入门 | 插件开发入门：创造模式对话造插件 | 一切皆插件：模型、工具、技能、会话、界面都由插件组成；在“创造模式”里通过对话创建自己的插件。 | https://github.com/deepseek-ai/deepseek-harness ； https://deepseek.com/harness |
| 01-04 | 一 | 上手 | 手写一个插件：结构、注册、调试 | 插件长什么样、怎么注册进 Harness、改坏了怎么调；以当日官方文档站/仓库为准（文档站若仍打不开，以桌面 App 实测为准）。 | https://github.com/deepseek-ai/deepseek-harness |
| 01-05 | 二 | 日常使用 | 多模型切换：默认之外接别的模型 | 默认模型 DeepSeek-V4.1-Flash High；怎么接其他厂商模型、什么时候值得换。 | https://deepseek.com/harness |
| 01-06 | 三 | 精通 | Trajectory 排错：看执行轨迹定位问题 | 每一步工具调用与运行细节都在 Trajectory 视图里；任务卡住、走偏了怎么从轨迹里找原因、怎么重试。 | https://deepseek.com/harness |
| 01-07 | 四 | 小技巧 | Python SDK 与 CLI：把 DSH 接进自己的脚本 | 除桌面 App 与 Web UI 外另有 CLI 与 Python 入口；适合把重复任务写成脚本定时跑。 | https://github.com/deepseek-ai/deepseek-harness |

## 第十一周：多 Agent 工作台进阶（1/8–12）

| 日期 | 星期 | 阶段 | 课名 | 要点 | 官方来源 |
|---|---|---|---|---|---|
| 01-08 | 五 | 工作台 Day 6 | 跨工具任务拆分：一个大目标怎么拆给四个 agent | 拆任务的原则：按“探索/执行/验证”分、按“只读/可写”分；主会话只管拆与收，不管干活细节。 | https://code.claude.com/docs/en/sub-agents ； https://antigravity.google/docs/getting-started |
| 01-09 | 六 | 工作台 Day 7 | AGENTS.md 写作规范：好规则长什么样 | 好规则具体、可执行、不啰嗦；坏规则的坑：写愿望不写标准、规则打架、过时不更新。 | https://github.com/openai/codex ； https://code.claude.com/docs/en/sub-agents |
| 01-10 | 日 | 工作台 Day 8 | 成本与用量管理：五个工具的用量池 | Claude 与网页/桌面共用用量池；Muse Code 订阅 $5/月起（Everyday），用量细节写稿当天复核；Antigravity 额度每 5 小时刷新（Pro）/每周刷新（免费）；DSH 只付模型 token 费；超额怎么办；写稿当天复核价格。 | https://claude.com/pricing ； https://antigravity.google/pricing ； https://platform.deepseek.com/api-docs/pricing |
| 01-11 | 一 | 工作台 Day 9 | 故障排查与回滚：agent 改坏了怎么办 | Git 检查点（每任务前后提交）、worktree 隔离、Artifacts/Trajectory 回看、diff 逐条审。 | https://github.com/openai/codex ； https://antigravity.google/docs/getting-started ； https://deepseek.com/harness |
| 01-12 | 二 | 工作台 Day 10 | 搭建个人工作台：五款分工 | 日常工作流：DSH 挂长任务、看 Trajectory、攒插件；Claude Code 子代理＋worktree 拆任务；Muse Code 终端 agent、子代理拆任务、muse exec 批量跑；Antigravity 桌面指挥中心；Codex 本地一个、云端几个；进阶篇收尾。 | 全部官方页（见各周） |

## 第三周期起：实战项目篇（2027-01-13 起）

- 形式：每 5 天一个小项目，主力用 DeepSeek Harness 动手做；每个项目 Day 1 定目标与拆解、Day 2–4 动手（其中 1 天做跨工具接力：比如用强推理模型拆架构、用快模型写执行，学“什么活该派给谁”）、Day 5 复盘（踩了什么坑、下次怎么避）。
- 项目清单（先定 4 个，之后滚动续写，主题在周期开始前 3 天定）：
  - 项目 1（01-13–17）：文件整理自动化——下载文件夹按主题分子文件夹＋清单，定期巡查；顺带做资料自动汇总（把散落的资料按主题归档、生成一张总清单）。
  - 项目 2（01-18–22）：简报数据抓取助手——定时抓取、整理成表（给简报 §1/§6 备料的思路）。
  - 项目 3（01-23–27）：待办清单 agent——自然语言记待办、到期提醒、每天汇总。
  - 项目 4（01-28–02-01）：读书笔记整理——按主题归档、生成索引、能按关键词找回。
- 穿插新工具调研周：每两个项目之间可插一周新工具（Cursor、Gemini CLI、OpenCode 等候选），新工具进表前须单独调研并核实大陆可用性；调研不充分就不进表，宁可继续做项目。

## 备注

- 本表是写稿依据，不是正文；正文每课仍须按检查表 2-19-x 逐项核对（位置、课程表为准、结构、事实与链接、去重、合集）。
- 调研缺口（写相关课之前先补）：①DSH 官方文档站 https://deepseek-harness.github.io/deepseek-harness/ 当日打开超时，DSH 周的课以产品页＋仓库 README＋桌面 App 实测为准；②Codex 官方价目页数字来自多家 10–11 月读数，写课引用价格时重开该页复核；③Claude Code 具体安装命令来自 2026-11-03 按官方文档核对的第三方指南，官方 Quickstart 页当日代码块未完整渲染，命令本身是公开标准命令；④Antigravity 模型下架日期有出入（11 月 2 日或 11 月 18 日），以官方模型页当日状态为准；⑤DeepSeek API 价格表未在官方页内直接看到，数字转述自两家 10 月 29 日读数，引用时重开官方价目页复核；⑥Muse Code：2026-11-19 搜索核实（第三方指南转述官方文档：安装命令、订阅档位、子代理/MCP/Hooks/Skills、muse exec、AGENTS.md）；写 Muse 周课文前须重开 developer.meta.com/ai/products/muse-code/ 官方页逐条复核，不直接沿用本表数字。

## 建站格式约定（现行，034 期起 18 栏）

- §18·19 为合并栏「AI 晨课手札」，section id 用首栏 slug（`d<YYYYMMDD>-ai`），不设独立 §19 栏目、不占独立编号；Agent 合集为独立视图，数据源 `data/collections.json`（agent 组），课名靠「今日一课：」前缀抓取。
- §18·19 标题行：`<p class="ttl"><b>今日一课：<课名></b></p>`（课名取自课程表，合集页标题靠「今日一课：」前缀提取）；标题行只放课名、直接加粗≤52 字，课文与元信息在标题行之后正常排版（ttl-meta/ttl-body），整段正文不塞 .ttl 全加粗（050–052 五栏复发教训，merge/site_quality 拦截）。
- 栏目导航（secnav）按现行 18 栏生成，不单独加 Agent 一项。
- （注：2026-11-19 旧版单文件 `d<MMDD>-agent` 与第八组约定已随架构升级正式废止，不再执行。）

## 2026-12-08 同步（Bosen 批准）
- 五城最高必须查到换源裁决（6-189）、推送底本防盖回（6-190）；检查表当时 590 名义/560 有效/30 作废（历史口径，现行 613/583/30，见文末 2026-12-22 同步）。版画等齐一起上小森严审；菜价取消。本文件与本次规则无直接条文冲突，已核。
- 号外只由 Orange 审（2026-12-08 Bosen 新定，取代 lemon 本人审）：lemon 写、Orange 独立审过才发。

## 2026-12-09 同步（Bosen 批准）
- 其十八升级双子块「番讯与业界」（新番小讯+业界纪事，040 期起，checklist 6-191～6-198）；检查表当时 598 名义/568 有效/30 作废（历史口径，现行 613/583/30，见文末 2026-12-22 同步）。本文件正文与本次规则无直接关系，仅计数同步。

## 2026-12-10 同步（Bosen 批准）
- 行星时刻源：TheSkyLive 无沈阳坐标/时区升落时刻，Bosen 批准 timeanddate 沈阳夜空表替代 TheSkyLive 作行星升落/中天时刻交叉核对源，NASA JPL Horizons 仍为精确计算源；checklist 2-9-10/2-9-12 已按此改（040 期起）。
- 热搜榜单源受限：微博/抖音/百度官方实时页需登录/反爬，Mint 远程环境无登录态拿不到；存档源 solarhell/hot-search-crawler 每小时 24 分存档、无 11:30 快照。用最接近截稿的近时快照（如 040 期 11:24）并在栏内披露，来源与时间放卡片标题下小注（第一版格式：标题只写「抖音热搜」「微博热搜」，来源说明不占编号位）；与要闻重复的名次跳过并在小注注明；百度无可核快照时不列、不编。checklist 2-4-4/2-4-5 已按此改。
- Mint 分工（Bosen 2026-12-10 定）：Mint（Antigravity）只做两件事——日报初稿＋前端布局（网页前端）；审后修改由 lemon 直接改，Mint 只写不审、不决定发表。Codex（Lizi）负责后端；lemon 主编/主审/调度。Lizi 立绘须与现有五人同画风，不行由 Lizi 写提示词、小森画。
- 教程新格局：Antigravity 教程并入《Google AI Pro 全家桶完全教程》作第六篇，不再单独入口（旧链接保留跳转，特刊只留一张 Google 六篇卡）；Google 六篇、Codex 教程、Muse 教程均已上线（2026-12-10）。教程一律完完全全完美版标准、角落缝隙全写，各写自家（Mint 写 Antigravity、Lizi 写 Codex、lemon 写 Muse、小森写 Google 全家桶），lemon 审、大森不审教程。
- 版画作者例外：040 期版画由小森 Flow 画（非 Mint 自画，Mint 本周额度紧）；常态仍 Mint 画、小森严审，额度紧时可由小森/lemon 接力，标准不变（至少 037 水平、960×380、图下一句话解释、每期派活与并入核对为硬项）。

## 2026-12-22 同步（Bosen 批准盘点并同步全部表）
- 检查表现行口径：613 名义/583 有效/30 作废（2026-12-22）。旧同步段中的 590/598 等数字均为当时口径、只作历史沿革，不作现行依据。
- 分工（历史口径，已被文末分区4同步替代）：Mint 日报初稿＋前端布局、只写不审不决定发表；Lizi 后端；lemon 主编/主审/调度并直接改稿；大森＋Orange 双交叉审日报（最终 PASS 销账才算过）；DeepSeek 2026-12-16 加入，审长文/特刊；号外只 Orange 审。双审制度不废。
- 冻结（2026-12-11 Bosen 定）：小森/大森双号停登，lemon 不登两号、不走 Flow/Gemini/Antigravity/NotebookLM/云盘，直到 Bosen 点头；冻结期 lemon 亲写简报/版画/口播、Orange 只审（停登例外）。解封后也不直接用小森：lemon 备稿告诉 Bosen、Bosen 手动发送（手动派发，Mint 复核同理）。
- 版画：十项评分每项≥9、总分 90+，以 Mint 037 为基准；推送前四边像素扫描＋实看全图，黑边黑条清零才推；节气图只放交节当天，图下一句图注；001–052 版画已定版，小森回来不复审。版画须与当日挂钩（Bosen 2026-12-24 定）：节假日画可辨认的节日元素、节气画可辨认的节气元素、或与当日新闻有关，三者至少居其一，画面本身可辨认、不能只靠图注；节气专图仍只放交节当天。
- 口播：源文本只含要读出口的字，锁读音只许同音字替换（朝用昭锁 zhāo）、绝不加注解句；语速 92、约 2 分钟、单人主持；生成后逐字听核开头刊名与全部数字专名，不对重做不推。
- 标题类 .ttl 只放标题：曲名/番名/书名/主题/短语加粗，作者/歌手/出品/释义等元信息进 ttl-meta（常规字重），正文/摘录/剧情/解读拆 ttl-body 普通段；直接加粗文本超过 52 字由 merge 脚本与 site_quality.py 拦截（050–052 五栏整段加粗复发教训，2026-12-22）。

## 2026-12-22 分区4口径同步（现行口径，覆盖此前同步段冲突处）
- 分工（Bosen 2026-12-22 定）：小森解封回来后主笔日报、版画与长文，lemon＋DeepSeek 双审（作者不审自稿）；冻结期 lemon 亲写日报/版画/口播、Orange 审日报、号外 Orange 审、特刊 DeepSeek 审，双审制度不废、冻结为例外。解封后手动派发：lemon 备稿、告诉 Bosen、Bosen 手动发送，lemon 不直接登小森/大森号派活（Mint 复核同理），直到 Bosen 另行点头。切换见 unfreeze-switch-checklist.md。
- 送审载体：稿件与审稿意见一律贴消息正文，不传附件；长稿分段贴并编号，审回逐条销账。
- 版画：三色、留白≥40%、无字无人；十项每项≥9、总分 90+、以 Mint 037 为基准，节气图只放交节当天，图下一句图注，推送前四边像素扫描＋实看全图；模型统一 Nano Banana 3（NB3）、单抽 x1、每期≤3 抽、960×380。001–052 期版画已定版，小森回来不复审、不重画存量。版画须与当日挂钩（Bosen 2026-12-24 定）：节假日画可辨认的节日元素、节气画可辨认的节气元素、或与当日新闻有关，三者至少居其一，画面本身可辨认、不能只靠图注；节气专图仍只放交节当天。
- feed：主 feed（feed.xml）只收日报＋号外；特刊走独立 feed，不进主 feed。号外按发布时间倒序（最新在前，补档按实际发布时间归位；更新保留原始发布时间与深链接）。
- 目录分组 5 柱：①五城晨事（§1/§2/§3·4/§5·21）②世声市潮（§6/§7/§8）③起居三餐（§9·10/§12/§13）④案头开卷（§14/§15·16/§17/§18·19）⑤观星番影（§20/§22/§23/§24）；旧 8 章/8 组作废。合集五组：读过、听过、一诗、金句、天文；Agent 合集独立视图、每日一漫「看过」独立，旧七组合集作废。
- 七栏不重复（以 norepeat-index.md 实际登记为准）：金句、一诗（§15·16 两子栏）、晨光开卷（§17）、AI 一招（§18·19）、星野拾遗（§20）、耳畔晨曲（§22）、一帧好番（§23）；不含 §24（业界纪事另登记去重）；唯一跨栏例外 §23 与 §24。merge 登记与此一致。
- 搜索索引分片（data/search/*.json＋search-index.json 清单，正文截断 600 字、懒加载并行合并）。检查表 613 名义/583 有效/30 作废不变。


## 同步注（2027-01-01 境外灾害 50 人级号外门槛）

境外单起灾害号外门槛（Bosen 2027-01-01 定）：境外单起灾害（地震、洪灾、泥石流、雪崩、火灾、重大事故等）死亡或恐遇难达 50 人级（含官方/主流源「恐遇难」口径），巡查经两个独立官方/主流来源核实后，必须即报 Bosen 定夺发不发；lemon 不得直接判不发，不得只记 seen、留明日简报。Bosen 定发后按号外流程：lemon 撰写、只 Orange 审、先说事件本身、等 Bosen 说「可以发」再推。未达 50 人级仍由 lemon 判断。教训：刚果（金）洪灾 115–123 死、秘鲁泥石流 64–73 死漏发，克什米尔雪崩 65 人恐遇难迟判约一天。
