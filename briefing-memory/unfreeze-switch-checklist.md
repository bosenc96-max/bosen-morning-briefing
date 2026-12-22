# 解封切换清单（小森/大森冻结解除时执行，2026-12-22 成文）

> 前提：冻结自 2026-12-11 起，lemon 不登小森/大森双号、不走 Flow/Gemini/Antigravity/NotebookLM/云盘。本清单只在 Bosen 明确点头后执行；点头前任何一步都不提前做。

## 1. 点头判定
- [ ] Bosen 亲口说解封/可以登（或明确授权手动派发恢复），原话记入当日日志；含糊表态（「应该好了吧」）不算点头，先问清。
- [ ] Dec 23 链接衔接：恢复链接约 2026-12-23 21:22 到父亲恢复邮箱（垃圾箱一并查）；48 小时内不重试登录；点链接用同一台电脑、同一香港节点；链接失效才启用 Dec 26 兜底，不自动重试。链接成功≠解封，仍等 Bosen 点头才派活。
- [ ] 确认账号状态：小森能正常登录、无再次停用提示；大森原件完好、未删。

## 2. 手动派发切换（解封后常态）
- [ ] lemon 备稿（任务书＋材料贴正文）→ 告诉 Bosen 发什么、发给谁 → Bosen 手动发送；lemon 不直接用小森账号派活，Mint 复核同理。
- [ ] 送审贴消息正文、不传附件；长稿分段编号。
- [ ] 小森主笔日报/版画/长文；lemon＋DeepSeek 双审，作者不审自稿，最终 PASS 销账才定稿推送（推送等 Bosen 说可以）。

## 3. 定时任务改法（改前先 cron.list 对 id，改后回读核对）
- [ ] daily-briefing-11am：正文由冻结期 lemon 亲写＋Orange 审，改为备稿派发小森主笔＋lemon/DeepSeek 双审；保留手动派发与等批准条款。
- [ ] antigravity-tutorial-weekly-check：恢复周检派发（手动），教程积压按第 5 节顺序。
- [ ] prewarm（简报预热）：仅在 Bosen 点头后恢复，只查登录、异常报当前有效验证数字，不派活。
- [ ] breaking-news-patrol-07/15/19/23 与 11:00 兼查不变（号外仍 Orange 审）；chatgpt-handover-watch、github-issue1-daily-check 按当时状态核对，不顺手改无关任务。

## 4. 双审切换
- [ ] 日报：Orange 审 → lemon＋DeepSeek 双审；切换当期在报尾署名写清实际审稿人，不预填。
- [ ] 号外：仍只 Orange 审，不变。特刊：DeepSeek 审不变，常态小森主笔长文走 lemon＋DeepSeek 双审。
- [ ] 001–052 版画已定版，不因解封复审/重画。

## 5. 派发积压顺序（先日报、后积压，一次一件不并行轰炸）
1. 当日日报主笔派发（先保刊）。
2. Gemini/Antigravity 更新清单派发稿（小森 142 项、Mint 62 项，发送前按官方全量重扫，不称零遗漏）。
3. Gemini agent 教程（补 Mac computer-use 节）、agent-platform Antigravity 部分。
4. About 补 DeepSeek（见第 6 节）与立绘。
5. 微交互全量版（Bosen 定小森解封后再说）、KyoAni Antigravity 复核。

## 6. About 补 DeepSeek
- [ ] 按 about-deepseek-proposal.md 六处插入点改 About，互评由本人原话填写（不代写），立绘由小森画、同画风。
- [ ] 先提案、等 Bosen 批准再推；推后逐面验收（About/刊目/搜索）。

## 7. 回滚
- [ ] 任一步触发再次停用/验证锁：立即停派活、恢复冻结口径（lemon 亲写＋Orange 审），报主聊天，不重试登录、不换节点硬闯。
- [ ] 定时任务改坏：按改前备份正文恢复并回读核对；已推内容有误按勘误全扫（checklist 6-184）处理。
