# merge-053 硬编码核对表（2026-12-22 分区2）

正本声明：`merge-052.py`（仓库根）为 merge 正本，publish 目录里的副本均为历史；
053 从正本复制为 `merge-053.py`，按下表逐处改硬编码、逐项打勾后再跑。
公共守卫在 `scripts/merge_guards.py`（053 原样继承，不复制粘贴改写）；
`.ttl` assert 在 merge 文件内，复制时确认在位。复制后先全文搜
`052`、`051`、`2026-12-22`、`2026-12-21`、`12月22`、`d1222`，残留逐处判定：
历史注释可留，运行路径上的残留必须清零或改成 053/052 对应值。

## 一、文件头与输入

- [ ] 文件头 docstring：期号 053、降级对象 052、底本说明更新、正本声明保留并指向本表。
- [ ] `assert_base(ROOT, expect_latest_issue=52, expect_specials=13)`：
      期号改为 52；特刊数以并入当天的实际篇数为准（新增特刊则同步改，
      且模板与 specials.html 两处「共 N 篇」须先一致，断言才会过）。
- [ ] `DRAFT` 路径：053 稿文件名与日期；`PRINT_SRC`：053 版画源文件。
- [ ] `CAPTION`：053 图注一句（日期、节气/月相与图面一致，图下只放这一句）。
- [ ] 稿件格式锚点：新闻速览标题行、刊首签 lead 正则（星期与卦名是 053 当天的，
      052 写的是周二明夷，不许照抄）、3 分钟快读块、18 栏 `## 其X` 标题与
      `SECS` 的 mdhead 逐字对齐、sec-note 两行（口径行加来源行）。

## 二、天气 WX_META 与三份数据源交叉断言

- [ ] `WX_META` 五城键名与稿件 `###` 标题逐字一致（含卡尔加里/京都/海斯的
      当地时间括注日期与星期）；每城日期行、最高、最低三元组换成 053 数据；
      区间写法保留「约 X 至 Y°C」形态，温差带解析器认区间。
- [ ] 三份数据源交叉断言（跑 merge 前人工核对并在送审说明里留数）：
      ① WX_META 的五城最高/最低；② 稿件天气正文与第二来源段的五城最高/最低；
      ③ archive 摘要行「五城最高」五个数。三处逐城相等才许并入；
      并入后渲染门禁温差带五行数值再与 WX_META 对一次（render-gate 只验
      完整性，数值对齐靠这一步）。任一处对不上，先查原始来源，不许改数凑齐。
- [ ] 五城顺序固定：鞍山、卡尔加里、沈阳、京都、海斯；`len(WX_META) == 5`
      断言与天气卡 5 张断言在位。

## 三、栏目内硬编码

- [ ] 月相 plate：`data-phase`、`data-illum`、`data-trend`、`data-rise`、
      `data-set` 五个属性换 053 当晚数值，与稿件月相段文字一致。
- [ ] 塔罗：牌名、英文名、编号、正逆位 span 换 053 当日牌，与稿件一致。
- [ ] 卦象：宜/忌正则能吃下 053 稿写法；刊首签卦名与 §9·10 卦名同一卦。
- [ ] 业界纪事 data 属性：`data-kind`、`data-date`、`data-date-label`、
      `data-event-id` 换 053 事件（日期是事件日期不是并入日期，id 全站唯一）；
      无业界条目时走 flash_html 的空分支，确认第二来源段不丢。
- [ ] 清言/一诗拆分正则对 053 稿实测：清言引文与解读分开、诗题与诗句分开，
      解读不丢（.note-text 在位）。
- [ ] 计算器：`old041` 变量名是历史残留，实际读上一期片段取 flcalc 块；
      053 改读 `data/issues/052.html`，`must_count` 标签同步改 052；
      上一期降级时删计算器块的逻辑确认仍对 052 生效。
- [ ] SECS 表：18 栏 slug/legacy 节号/其X/栏名/parts 与 053 稿一致；
      section id 前缀 `d1222-` 改 053 日期 `dMMDD-`，secnav 锚点同步。

## 四、期首期尾与署名

- [ ] issue-head：公历日期、星期、农历日期三处换 053（星期用 date 命令核）。
- [ ] 顶部与底部 issue-tools：`data-copy-date`、`data-share-date`、
      `data-share-title` 日期三处乘二。
- [ ] 报尾两行 colophon：期号 053、日期、数据截止时刻；署名行按当天实际
      分工写（撰写/交叉核校人选与冻结状态一致，公开名不用内部代号）。
      期号标识在片段内只出现一次（guard_issue_html 断言）。
- [ ] issue-nav：上一期指向 052 的日期与星期；下一期保持禁用态文案；
      052 降级时其 next 按钮改指 053（日期、星期、aria-label 三处）。
- [ ] 052 降级：view-latest 改 `view-2026-12-22`（053 并入日的前一天，
      以 052 实际日期为准），must_replace 计数断言在位。

## 五、四项硬输入与登记

- [ ] extract-manifest：052 记录 panelId 改 view-日期；新增 053 记录
      （issueNum 53、date、cutoffLabel、panelId view-latest、file、
      contentModifiedAt）；issuesOrder 插入 053 并确认顺序。
- [ ] archive.html：最新徽章从 052 条目移到 053 条目；053 条目日期、星期、
      农历、摘要（五城最高加当日要点，见第二节交叉断言）齐全。
- [ ] rss-meta pending：053 日期键加人工摘要（当日要点加 18 栏名串，
      栏名与 SECS 一致，不照抄 052 摘要改日期）。
- [ ] 模板日期滚动：`src/index.template.html` 旧日期串改 053 日期与星期，
      must_replace 计数为 1；改前先确认模板里现行串的实际形态。
- [ ] 版画：复制到 `images/covers/053.webp`；part-22.js 封面条目锚在
      052 条目后插入 053（src、caption、alt 期号三处）；四边像素扫描
      在推送前另行完成，不在本脚本内。
- [ ] 口播：053.mp3 复制与 audio-manifest 登记（date、title 期号、
      durationSec 实测秒数、bytes 自动取）；源文本只含读出口的字。
- [ ] norepeat 登记：标题日期与期号、七栏条目换 053 实际选题
      （英语、清言、一诗、开卷、AI 一招与一课、星野、晨曲、一帧好番、
      业界），逐条与稿件对齐，不照抄 052 登记改日期。

## 六、审稿对象含配置

- [ ] 送审包 = 053 稿全文 + merge-053.py 全文 + 本表打勾结果 +
      天气三份数据源对照数 + 配置面：assert_base 期望值、WX_META、
      月相/塔罗/业界 data、SECS、署名行。审稿人核配置与稿件是否同源，
      不只审正文。
- [ ] 并入后验收顺序：site_quality strict、python unit tests、
      render-gate、push-manifest 生成并绑定审批；推送等 Bosen 说可以，
      审批卡后于消息，index.html 最后批。
