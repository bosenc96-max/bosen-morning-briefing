# §19 Agent 每日一课 · 本周课表（12/1–12/7）

- 本文件是本周的课表，只含本周 7 天的课。写 §19 只读本文件，不用读 syllabus.md 总表（总表 34KB，只在定下一周期主题、查以后几周时才读）。
- 每周一：lemon 把本文件换成当周 7 天的课（从 syllabus.md 总表抄当周课＋下周预告）。
- 每课结构：一课＋一个小技巧，字数不限，以讲透为准；验收：一个没用过 agent 的新手照着步骤能做出来、能说出每步为什么；每课至少 1 个打开核实过的官方来源链接。
- 循序渐进：每课只用前面课里讲过的概念和命令，新概念出现时先解释再用；每课开头一句话回扣前一课；难度只升不跳，不许跳课预设。
- 独家写法：每课尽量用 lemon 自己的真实工作当例子（翻车现场、工作流拆解、反向排雷），不得只讲功能清单。
- 写稿铁律：每课的命令与价格都在写稿当天重开官方页复核一次，不直接沿用本表数字。
- 可用性：五款都按正常实操课写，不因大陆可用性改讲法；价格与可用性事实仍以官方来源为准。

## 本周：Codex 收尾 ＋ Antigravity 开篇（12/1–12/7）

| 日期 | 星期 | 阶段 | 课名 | 要点 | 官方来源 |
|---|---|---|---|---|---|
| 12-01 | 二 | 日常使用 | 斜杠命令与沙箱：先学规矩再放权 | 官方斜杠命令：`/feedback`、`/goal`、`/init`、`/mcp`、`/plan`、`/review`、`/status`。沙箱与审批模式：默认只能在工作区内写文件、默认关闭网络；每次越界操作前会询问。先学 `/permissions` 再放权。 | https://developers.openai.com/codex/cli/reference |
| 12-02 | 三 | 精通 | AGENTS.md：Codex 的记忆文件 | `/init` 生成 AGENTS.md，项目规则的持久存放处，Codex 每次会话都会读。配置：`~/.codex/config.toml`，命令行 `-c key=value` 可单次覆盖。MCP 服务器接入：通过 `/mcp` 管理，可接外部工具。云端任务（Codex Web）：在 chatgpt.com/codex 上把任务交给云端跑，不占本地电脑；Free / Go 套餐不含云端功能，需 Plus 及以上。 | https://github.com/openai/codex ； https://developers.openai.com/codex/cli/reference |
| 12-03 | 四 | 小技巧 | 并行与回滚：两个保命习惯 | 小技巧一：Git 检查点——官方建议每个任务前后都做 Git 提交，方便回滚。小技巧二：Codex 没有像 Claude Code 那样的内置子代理系统，并行靠多个终端窗口各跑一个 `codex` 会话（不同文件夹/不同分支），或把任务发到云端并行跑；`codex exec` 非交互模式可用于脚本与自动化。 | https://github.com/openai/codex |
| 12-04 | 五 | 入门 | Antigravity 是什么：agent 先行的开发平台 | 不是“编辑器加 AI”，而是把目标交给 agent，它在编辑器、终端、浏览器里规划并执行，再通过 Artifacts（实施计划、代码 diff、架构图、截图、浏览器录像）向你汇报，你负责验证。四种形态：桌面 App（指挥中心）、`agy` CLI、IDE 插件、Python SDK。官方 FAQ：地理列表 222 个国家和地区，无中国大陆、香港、澳门；仅限 18 岁以上。价格：本身不单独收费，额度来自 Google AI 订阅；免费档 $0/月；Pro $19.99/月；Ultra 5x $99.99/月、20x $199.99/月；写稿当天重开价目页复核。 | https://antigravity.google/docs/getting-started ； https://antigravity.google/docs/faq ； https://antigravity.google/pricing |
| 12-05 | 六 | 上手 | 装上 Antigravity，十分钟跑通第一个任务 | 桌面 App：从 https://antigravity.google/download 下载安装包（macOS .dmg、Windows .exe、Linux 解压后运行 `./Antigravity`）。CLI：先下载官方脚本审阅再执行 `curl -fsSL https://antigravity.google/cli/install.sh -o install.sh`，核对来源与内容后 `bash install.sh`（远程脚本不得无校验直执行，检查表 6-187），默认装到 `~/.local/bin/agy`，验证用 `agy --version`。账号：个人 Google 账号或 Gemini Enterprise 账号登录；首次启动会问工作类型。首个 10 分钟任务（官方 CLI 教程原样）：`mkdir agy-demo && cd agy-demo`，运行 `agy`，输入 `Write a simple python script to fetch web page text`，按 `Y` 批准创建文件；再输入 `Run the python script and show me the output`，按 `Y` 确认运行，看输出。 | https://antigravity.google/docs/getting-started |
| 12-06 | 日 | 日常使用 | 执行模式与核心斜杠命令 | 执行模式：`auto` / `plan` / `default` / `accept-edits`，`Shift+Tab` 切换。核心斜杠命令：`/goal`（自主执行到底）、`/grill-me`（开工前先反问、澄清需求）、`/schedule`（一次性延时或定时 cron 任务）、`/browser`（实时 UI 测试、截图、网页检查交给浏览器子代理）、`/plugin`（管理 Marketplace 插件）。常用 CLI 命令：`agy`、`agy -i "提示"`、`agy -p "提示"`（单次非交互，适合脚本与 CI）、`/agents`、`/usage`、`/exit`。 | https://antigravity.google/docs/getting-started |
| 12-07 | 一 | 精通 | 别读日志，看 Artifacts | Artifacts 验证流：不读日志，改看 Artifacts——实施计划、diff、截图、浏览器录像；`Ctrl+R` 打开 Artifact Review，随时按 `/diff` 打开交互式 diff 查看器检查改动。Projects：agent 在 Project 边界内工作，定义仓库范围、文件范围与安全权限；新建项目时选 Add Folder 加入本地 Git 仓库。工作区模式：Local mode（当前文件夹）与 New worktree mode（隔离 Git worktree）。 | https://antigravity.google/docs/getting-started |

## 下周预告（12/8–12/13）

| 日期 | 星期 | 阶段 | 课名 | 要点 | 官方来源 |
|---|---|---|---|---|---|
| 12-08 | 二 | 小技巧 | 一键搬家：从 Claude Code / Codex 导入配置 | 小技巧：选“软件工程”布局时，提供 Bring over my setup from other Agentic Developer Tools，可从 Claude Code、Codex、Cursor、Gemini CLI 一键导入 MCP 服务器、skills、规则与指令。自定义：`.agents/` 目录下用纯文件配置 rules、skills、custom agents、`mcp_config.json`、`hooks.json`；读 AGENTS.md。注意：FAQ 明确禁止用第三方软件套用 Antigravity 登录，违者可停号。 | https://antigravity.google/docs/getting-started ； https://antigravity.google/docs/faq |

12/9–13 是 DeepSeek Harness 周（入门、上手、日常使用、精通、小技巧），详情见 syllabus.md 总表。
