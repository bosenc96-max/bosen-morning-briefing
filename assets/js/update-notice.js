/* 雨梦 · 朝间读物 — 不定期更新站内提醒（第一阶段，方案 v2.2.1，2026-12-05）
 *
 * 覆盖号外（extra）/ 特刊（special）/ 教程（tutorial）三类不定期更新，
 * 不含每日简报。数据源：data/updates-manifest.json（构建派生，勿手改）。
 *
 * 规则（Bosen 已批准裁决）：
 * - 首页横幅 / 导航红点 / 列表未读标识：发布时间后 [0, 336h) 半开区间；
 * - NEW 标签：[0, 168h) 半开区间，仅按发布时间；
 * - 进列表只消入口红点（listSeen，R2-O004 裁决 A，2026-12-06）：
 *   进入号外列表 / specials.html 只记 listSeen，不记 visited；列表
 *   单篇未读点与首页横幅仍按 visited，逐篇正文前台停留累计 >= 3 秒
 *   才记 visited 并消该篇未读点/横幅。入口红点计数 = 有效期内既未
 *   进过列表（listSeen）又未读满 3 秒（visited）的条目；
 * - 关闭横幅（dismissed）不等同于已读（visited）：关掉横幅后红点与
 *   列表未读仍保留；
 * - 多篇并行时首页只展最新 1 篇横幅，附「查看其他新更新」入口；
 * - 回前台时距上次成功拉取清单超过 5 分钟则节流重拉（R2-O006），
 *   不做定时轮询；重拉先刷新 items 并 pruneState，再判 listSeen，
 *   且只标记「基线集」内的条目（启动/主动进列表时在有效窗口内的
 *   条目，重拉永不更新基线）——重拉新发现的条目不在当前列表 DOM
 *   里，绝不因「人正停在列表页」被顺带吞掉入口红点，第二次重拉
 *   亦然；主动重新进列表才标记并更新基线；
 * - 状态存 localStorage 单键 bosen_update_notice_state_v1
 *   {visited:[], dismissed:[], listSeen:[]}（旧状态缺 listSeen 时
 *   按空集兼容；存量已被旧逻辑误写进 visited 的条目无法与真读满
 *   3 秒区分、不可逆，只能靠新条目恢复语义）；50 条为软性管理
 *   阈值——有效期内记录全部保留绝不裁剪，只清理已满 336h 的
 *   过期记录；
 * - localStorage 不可用（无痕等）时退化为本页内存状态；清单加载失败
 *   静默降级，不展示错误横幅、不阻断页面。
 * - R2-O120~O125（2026-12-06）：主动进号外列表以 pendingListEntry
 *   意图标记＋列表真实可见双判据记 listSeen，直达正文不误清；
 *   MutationObserver 观察稳定祖先容器（占位节点会被 replaceWith）；
 *   saveState 写前重读三数组并集合并（大幅收窄多标签页并发窗口，
 *   非绝对原子锁）；清单拉取 15s 超时；条目删除/撤回后清旧标识。
 * 状态仅在同一设备、同一常规浏览器、同一域名下有效。
 */
(function () {
  'use strict';

  var HOUR = 3600 * 1000;
  var WINDOW_MS = 336 * HOUR; /* 横幅 / 红点 / 未读：14 天 */
  var NEW_MS = 168 * HOUR;    /* NEW 标签：7 天 */
  var READ_MS = 3000;         /* 前台停留满 3 秒记 visited */
  var REFETCH_MS = 5 * 60 * 1000; /* 回前台重拉清单节流：5 分钟（R2-O006） */
  var STATE_KEY = 'bosen_update_notice_state_v1';
  var TYPE_LABEL = { extra: '号外', special: '特刊', tutorial: '教程' };
  /* R2-O145: 清单条目只接受本站部署地址，type 与路径形态对应
     （extra -> /#brk- 片段，special/tutorial -> 站内 .html 页）；
     与 site_quality.py 门禁同口径，畸形条目运行态静默丢弃。 */
  var SITE_BASE_URL = 'https://bosenc96-max.github.io/bosen-morning-briefing/';

  /* ---------- 纯逻辑（可单测） ---------- */

  /* R2-O308: precision:'date' items carry a real YYYY-MM-DD only;
     day-start is used internally for ordering, never presented as
     a known publish moment. R2-O323: window/NEW for day-precision
     items use Beijing natural-day difference (publish day = day 0,
     NEW covers 7 natural days, window 14), switching at Beijing
     midnight -- never ending up to 24h early on a fabricated
     midnight. Full-timestamp items keep exact millisecond ages. */
  function effectiveDate(item) {
    return (typeof item.updatedAt === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(item.updatedAt) &&
      item.updatedAt > String(item.publishedAt).slice(0, 10))
      ? item.updatedAt : null;
  }
  function publishedMs(item) {
    var upd = effectiveDate(item);
    if (upd) return Date.parse(upd + 'T00:00:00+08:00');
    return Date.parse(item.precision === 'date'
      ? item.publishedAt + 'T00:00:00+08:00' : item.publishedAt);
  }
  function beijingDayDiff(item, now) {
    var p = String(effectiveDate(item) || item.publishedAt).split('-');
    var pubDay = Date.UTC(+p[0], +p[1] - 1, +p[2]);
    var bj = new Date(now + 8 * HOUR);
    var today = Date.UTC(bj.getUTCFullYear(), bj.getUTCMonth(),
      bj.getUTCDate());
    return Math.round((today - pubDay) / (24 * HOUR));
  }
  function ageMs(item, now) {
    if (item.precision === 'date' || effectiveDate(item)) {
      return beijingDayDiff(item, now) * 24 * HOUR;
    }
    return now - publishedMs(item);
  }
  function inWindow(item, now) {
    if (item.precision === 'date' || effectiveDate(item)) {
      var d = beijingDayDiff(item, now);
      return d >= 0 && d < 14;
    }
    var age = ageMs(item, now);
    return age >= 0 && age < WINDOW_MS;
  }
  function isNew(item, now) {
    if (item.precision === 'date' || effectiveDate(item)) {
      var d = beijingDayDiff(item, now);
      return d >= 0 && d < 7;
    }
    var age = ageMs(item, now);
    return age >= 0 && age < NEW_MS;
  }
  /* 状态字段统一取法：旧状态（R2-O004 前）没有 listSeen，按空集兼容，
     纯逻辑各入口都走这里，调用方传旧形状也不会崩。 */
  function stateList(state, key) {
    return (state && Array.isArray(state[key])) ? state[key] : [];
  }
  /* 清理：只移除清单中已满 336h 的过期记录；有效期内记录全部保留
     （49/50/51 条乃至更多都不裁剪）；清单外的 id 无法证明过期，保留。
     listSeen 与 visited/dismissed 同口径清理（R2-O004）。 */
  function pruneState(state, items, now) {
    var byId = {};
    items.forEach(function (it) { byId[it.id] = it; });
    function keep(id) {
      var it = byId[id];
      if (!it) return true;
      return ageMs(it, now) < WINDOW_MS;
    }
    return {
      visited: stateList(state, 'visited').filter(keep),
      dismissed: stateList(state, 'dismissed').filter(keep),
      listSeen: stateList(state, 'listSeen').filter(keep),
    };
  }
  /* 分类（R2-O004 裁决 A 拆状态）：
     - marks.unread（列表单篇未读点）与 banner（首页横幅）只看 visited：
       进过列表不消，逐篇读满 3 秒才消；
     - 入口红点计数（entryExtra/entrySpecial）看 listSeen 且未 visited：
       进列表即消入口红点，直接读满 3 秒（没进过列表）同样消。
     unreadExtra/unreadSpecial 保留为入口计数的兼容别名（渲染层在用），
     语义已是「入口待查看数」，不再是「未读数」。 */
  function classify(items, state, now) {
    var visited = {};
    var dismissed = {};
    var listSeen = {};
    stateList(state, 'visited').forEach(function (id) { visited[id] = true; });
    stateList(state, 'dismissed').forEach(function (id) { dismissed[id] = true; });
    stateList(state, 'listSeen').forEach(function (id) { listSeen[id] = true; });
    var banner = [];
    var entryExtra = 0;
    var entrySpecial = 0; /* special + tutorial 共用精选特刊入口 */
    var marks = {};
    items.forEach(function (it) {
      if (it.status !== 'published') return;
      var fresh = isNew(it, now);
      var inWin = inWindow(it, now);
      var unread = inWin && !visited[it.id];
      marks[it.id] = { isNew: fresh, unread: unread };
      if (inWin && !listSeen[it.id] && !visited[it.id]) {
        if (it.type === 'extra') entryExtra++;
        else entrySpecial++;
      }
      if (unread && !dismissed[it.id]) banner.push(it);
    });
    banner.sort(function (a, b) { return publishedMs(b) - publishedMs(a); });
    return {
      banner: banner,
      entryExtra: entryExtra, entrySpecial: entrySpecial,
      unreadExtra: entryExtra, unreadSpecial: entrySpecial,
      marks: marks,
    };
  }
  /* 进列表记 listSeen（纯逻辑，R2-O004）：只写 listSeen，绝不碰
     visited/dismissed。eligibleIds 为可选白名单（对象 id->true）：
     回前台重拉后只标记基线集内的条目，新发现条目不在当前列表
     DOM 里，不得顺带标记、吞掉入口红点（R2-O006 微调）。
     返回 {state: 新状态对象, changed: 是否有新增}，不改入参。 */
  function addListSeen(state, items, types, now, eligibleIds) {
    var listSeen = stateList(state, 'listSeen').slice();
    var changed = false;
    items.forEach(function (it) {
      if (it.status !== 'published') return;
      if (types.indexOf(it.type) === -1) return;
      if (!inWindow(it, now)) return;
      if (eligibleIds && !eligibleIds[it.id]) return;
      if (listSeen.indexOf(it.id) === -1) { listSeen.push(it.id); changed = true; }
    });
    return {
      state: {
        visited: stateList(state, 'visited').slice(),
        dismissed: stateList(state, 'dismissed').slice(),
        listSeen: listSeen,
      },
      changed: changed,
    };
  }
  /* 边界时刻（R2-O005）：含发布时间 t 本身，未来条目到点自动激活，
     不必等回前台等偶然事件；另含 NEW 到期与 336h 窗口到期。
     R2-O323：日级精度条目的 t 为北京日始，三边恰为发布日/第 7 日/
     第 14 日的北京午夜，与自然日口径一致。 */
  function boundaryEdges(item) {
    var t = publishedMs(item);
    return [t, t + NEW_MS, t + WINDOW_MS];
  }
  /* 回前台是否重拉清单（R2-O006）：距上次成功拉取超过节流阈值才拉；
     从未成功过（lastSuccessAt 为 0/空）视为可拉；在途请求不重复发。 */
  function shouldRefetch(lastSuccessAt, now, inFlight) {
    if (inFlight) return false;
    if (!lastSuccessAt) return true;
    return now - lastSuccessAt > REFETCH_MS;
  }
  /* 列表行/卡片可访问名（R2-O007，大森改方案）：不插 sr-only span
     （免污染站内搜索 DOM 索引），改动态维护交互元素的 aria-label：
     未读时在缓存的 base label 后缀「（未读）」，NEW 亦保留后缀
     （aria-label 会覆盖子文本，NEW 标签文字否则读不到）；都无则
     返回 base 本身，调用方据此恢复原 aria-label 或移除。 */
  function rowAriaLabel(baseLabel, mark) {
    var suffix = '';
    if (mark && mark.unread) suffix += '（未读）';
    if (mark && mark.isNew) suffix += '（NEW）';
    return (baseLabel || '') + suffix;
  }

  /* R2-O207: publishedAt must be timezone-bearing ISO 8601 naming a
     real calendar date/time (Z or ±HH:MM); Date.parse alone accepts
     naive/pure-date/non-ISO strings and rolls Feb 30 into March. */
  function validPublishedAt(v, precision) {
    if (typeof v !== 'string') return false;
    if (precision === 'date') {
      var dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
      if (!dm) return false;
      var dd = new Date(Date.UTC(+dm[1], +dm[2] - 1, +dm[3]));
      return dd.getUTCFullYear() === +dm[1] &&
        dd.getUTCMonth() === +dm[2] - 1 && dd.getUTCDate() === +dm[3];
    }
    if (precision !== undefined) return false;
    var m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(\.\d{1,3})?(Z|([+-])(\d{2}):(\d{2}))$/.exec(v);
    if (!m) return false;
    /* R2-O324: offset range explicit, same calibre as the Python
       gate (hour 00-23, minute 00-59). */
    if (m[8] && (+m[9] > 23 || +m[10] > 59)) return false;
    var y = +m[1], mo = +m[2], d = +m[3], h = +m[4], mi = +m[5], s = +m[6];
    var dt = new Date(Date.UTC(y, mo - 1, d, h, mi, s));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 ||
        dt.getUTCDate() !== d || dt.getUTCHours() !== h ||
        dt.getUTCMinutes() !== mi || dt.getUTCSeconds() !== s) return false;
    return !Number.isNaN(Date.parse(v));
  }

  function validUpdateItem(it) {
    if (!it || typeof it.id !== 'string' || !it.id ||
        typeof it.title !== 'string' || !it.title ||
        typeof it.url !== 'string' ||
        !validPublishedAt(it.publishedAt, it.precision)) return false;
    if (it.type !== 'extra' && it.type !== 'special' &&
        it.type !== 'tutorial') return false;
    if (it.url.indexOf(SITE_BASE_URL) !== 0) return false;
    var rest = it.url.slice(SITE_BASE_URL.length);
    if (it.type === 'extra') {
      return rest.indexOf('#brk-') === 0 && rest.length > 5;
    }
    if (!/^[A-Za-z0-9._-]+(\/[A-Za-z0-9._-]+)*\.html(#[^\s]*)?$/.test(rest)) {
      return false;
    }
    if (rest.split('#')[0].split('/').indexOf('..') !== -1) return false;
    /* R2-O145 residual: type must match target page. */
    var page = rest.split('#')[0];
    if (it.type === 'tutorial') {
      return /^tutorial-[A-Za-z0-9._-]+\.html$/.test(page);
    }
    return page === 'specials.html' || page === 'buffett.html' ||
           page === 'nvidia.html' || page === 'maeda.html' || page === 'huining.html' || page === 'kyoani.html' || page === 'harbin-pork.html' || page === 'skills-sh.html' || page === 'declaude.html' || page === 'google-blackfriday.html' || page === 'horse-goat.html' || page === 'hongmao.html' || page === 'year2026.html';

  }
  /* R2-O148（重开 O124）：独立页兜底拉取的 15s 计时器必须覆盖
     响应体读取——响应头到达不清计时器，res.json() 悬挂时 abort
     生效，计时器在 json 完成/失败后的 finally 才清，与主站
     __fetchWithTimeout 同口径。env 仅供单测注入。 */
  function fetchManifestJson(fetchImpl, url, opts, timeoutMs, env) {
    env = env || {};
    var AC = env.AbortController ||
      (typeof AbortController !== 'undefined' ? AbortController : null);
    var setT = env.setTimeout || setTimeout;
    var clearT = env.clearTimeout || clearTimeout;
    var oo = {}; for (var k in opts) oo[k] = opts[k];
    var timer = null;
    if (AC) {
      var ctrl = new AC();
      oo.signal = ctrl.signal;
      timer = setT(function () { ctrl.abort(); }, timeoutMs || 15000);
    }
    function done() { if (timer !== null) clearT(timer); }
    return fetchImpl(url, oo).then(function (res) {
      if (!res.ok) throw new Error('manifest ' + res.status);
      return res.json();
    }).then(function (data) { done(); return data; },
            function (err) { done(); throw err; });
  }

  var api = {
    WINDOW_MS: WINDOW_MS, NEW_MS: NEW_MS, READ_MS: READ_MS,
    REFETCH_MS: REFETCH_MS, STATE_KEY: STATE_KEY,
    ageMs: ageMs, publishedMs: publishedMs, beijingDayDiff: beijingDayDiff,
    inWindow: inWindow, isNew: isNew,
    pruneState: pruneState, classify: classify,
    addListSeen: addListSeen, boundaryEdges: boundaryEdges,
    shouldRefetch: shouldRefetch, rowAriaLabel: rowAriaLabel,
    validUpdateItem: validUpdateItem, validPublishedAt: validPublishedAt,
    fetchManifestJson: fetchManifestJson,
    SITE_BASE_URL: SITE_BASE_URL,
  };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; }
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  window.BosenUpdateNotice = api;

  /* ---------- 状态存储（探针 + 内存降级） ---------- */

  var memoryState = null;
  var storageOk = (function () {
    try {
      var probe = '__bosen_update_probe__';
      window.localStorage.setItem(probe, '1');
      window.localStorage.removeItem(probe);
      return true;
    } catch (e) { return false; }
  })();

  function emptyState() { return { visited: [], dismissed: [], listSeen: [] }; }
  function loadState() {
    if (!storageOk) return memoryState || emptyState();
    try {
      var raw = window.localStorage.getItem(STATE_KEY);
      if (!raw) return emptyState();
      var parsed = JSON.parse(raw);
      function strings(v) {
        return Array.isArray(v) ? v.filter(function (x) { return typeof x === 'string'; }) : [];
      }
      return {
        visited: strings(parsed.visited),
        dismissed: strings(parsed.dismissed),
        /* 旧状态无 listSeen 字段：补空集兼容（R2-O004） */
        listSeen: strings(parsed.listSeen),
      };
    } catch (e) {
      return memoryState || emptyState();
    }
  }
  function saveState(state) {
    /* R2-O123：写前重读存储，三数组与待写状态并集去重再写，
       大幅收窄多标签页并发覆盖窗口（读-合并-写非原子，非绝对
       硬件原子锁）；状态只增不删，合并后按 pruneState 收口过期
       记录，不会误杀有效期内记录。 */
    var merged = state;
    if (storageOk) {
      var stored = loadState();
      merged = {};
      ['visited', 'dismissed', 'listSeen'].forEach(function (key) {
        var seen = {};
        merged[key] = [];
        stateList(stored, key).concat(stateList(state, key)).forEach(function (id) {
          if (!seen[id]) { seen[id] = true; merged[key].push(id); }
        });
      });
      if (items.length) merged = pruneState(merged, items, Date.now());
    }
    memoryState = merged;
    if (storageOk) {
      try {
        window.localStorage.setItem(STATE_KEY, JSON.stringify(merged));
      } catch (e) {
        /* QuotaExceededError 等异常：降级为内存状态，不阻断阅读 */
        storageOk = false;
      }
    }
    /* R2-O249：返回合并结果，调用方回灌 state 后再 classify，
       消除他标签页刚写入的记录在本轮渲染仍显旧提醒的回闪。 */
    return merged;
  }

  /* ---------- 样式（注入一次；三张独立页与首页共用，无共享样式表） ---------- */

  function injectStyle() {
    if (document.getElementById('update-notice-style')) return;
    var style = document.createElement('style');
    style.id = 'update-notice-style';
    style.textContent = [
      '.update-banner{max-width:var(--shell-w,1160px);margin:14px auto 0;padding:0 16px;box-sizing:border-box}',
      '.update-banner-inner{display:flex;align-items:center;gap:10px;background:var(--accent-soft,#f7eae7);border:1px solid var(--accent,#a63223);border-radius:var(--radius,10px);padding:10px 12px 10px 14px}',
      '.update-banner-tag{flex:0 0 auto;background:var(--accent,#a63223);color:#fff;font-size:12px;line-height:1;padding:4px 8px;border-radius:999px;letter-spacing:.08em}',
      '.update-banner-main{flex:1 1 auto;min-width:0;display:flex;align-items:baseline;gap:10px}',
      '.update-banner-link{color:var(--ink,#1c1e21);text-decoration:none;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.update-banner-link:hover{text-decoration:underline}',
      '.update-banner-more{flex:0 0 auto;color:var(--accent,#a63223);text-decoration:none;font-size:13px;white-space:nowrap}',
      '.update-banner-more:hover{text-decoration:underline}',
      '.update-banner-close{flex:0 0 auto;width:44px;height:44px;min-width:44px;min-height:44px;border:0;background:transparent;color:var(--ink-2,#484b52);font-size:18px;line-height:1;cursor:pointer;border-radius:8px;padding:0}',
      '.update-banner-close:hover{background:rgba(0,0,0,.06)}',
      '.update-banner-close:focus-visible{outline:2px solid var(--mint,#2c6b5b);outline-offset:2px}',
      '.update-dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--accent,#a63223);margin-left:6px;vertical-align:super}',
      '.update-new-tag{display:inline-block;background:var(--accent,#a63223);color:#fff;font-size:11px;font-weight:700;line-height:1;padding:3px 6px;border-radius:4px;margin-left:8px;vertical-align:middle;letter-spacing:.06em}',
      '.update-unread-dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--accent,#a63223);margin-left:8px;vertical-align:middle}',
      '.update-sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}',
      '@media (max-width:640px){.update-banner{padding:0 10px}.update-banner-inner{gap:8px;padding:8px 8px 8px 10px;align-items:flex-start}.update-banner-main{flex-wrap:wrap;row-gap:2px}.update-banner-link{flex:1 1 100%}.update-banner-more{font-size:12px}}',
    ].join('\n');
    document.head.appendChild(style);
  }

  /* ---------- 页面识别 ---------- */

  var path = window.location.pathname || '';
  var pageFile = path.substring(path.lastIndexOf('/') + 1);
  var isHome = pageFile === '' || pageFile === 'index.html';
  var isSpecials = pageFile === 'specials.html';

  var items = [];
  var state = loadState();
  var current = null; /* classify 结果 */
  var lastManifestSuccessAt = 0; /* 上次成功拉取清单时刻（R2-O006 节流基点） */
  var manifestInFlight = false;
  /* listSeen 基线集（R2-O006 防吞）：启动/主动进列表时在有效窗口内
     的条目 id 集；回前台重拉只标记基线内条目且永不更新基线，
     重拉新发现条目（不在当前列表 DOM 里）入口红点保留到主动
     重新进列表或刷新页面为止。null = 尚未成功启动拉取。 */
  var listBaselineIds = null;
  /* R2-O120：主动进号外列表意图标记。点击号外入口时置位，待面板
     真实插入且列表可见后消费并全量 markListSeen；被动同步不置位、
     走基线集防吞红点。生命周期绑定（消费/切往其他视图/详情直达
     时清除）＋20s 兜底——须长于片段 15s 网络超时，慢网 6–14s
     冷加载返回时意图不能先过期（原 5s 固定失效的残留）。 */
  var pendingListEntry = false;
  var pendingListTimer = null;
  function armPendingListEntry() {
    pendingListEntry = true;
    if (pendingListTimer) window.clearTimeout(pendingListTimer);
    pendingListTimer = window.setTimeout(function () {
      pendingListEntry = false; pendingListTimer = null;
    }, 20000);
  }
  function consumePendingListEntry() {
    pendingListEntry = false;
    if (pendingListTimer) { window.clearTimeout(pendingListTimer); pendingListTimer = null; }
  }
  /* R2-O122：号外列表真实可见判据（非详情 hash 且列表容器可见） */
  function breakingListVisible() {
    var hash = (window.location.hash || '').replace(/^#/, '');
    if (hash.indexOf('brk-') === 0) return false;
    var list = document.getElementById('breaking-list');
    return !!(list && list.offsetParent !== null && !list.closest('[hidden]'));
  }

  function itemById(id) {
    for (var i = 0; i < items.length; i++) if (items[i].id === id) return items[i];
    return null;
  }
  function itemByHref(href) {
    if (!href) return null;
    var clean = href.split('#')[0].split('?')[0];
    var file = clean.substring(clean.lastIndexOf('/') + 1);
    for (var i = 0; i < items.length; i++) {
      var u = items[i].url;
      var uFile = u.substring(u.lastIndexOf('/') + 1).split('#')[0];
      if (uFile && uFile === file && items[i].type !== 'extra') return items[i];
    }
    return null;
  }

  /* ---------- 渲染 ---------- */

  function setDot(el, count, label) {
    if (!el) return;
    var dot = el.querySelector('.update-dot');
    var sr = el.querySelector('.update-sr-only');
    if (count > 0) {
      /* R2-O205: align with markRow — record whether an original
         aria-label existed and its value before first dot render. */
      if (!el.getAttribute('data-dot-base-label')) {
        var origDotLabel = el.getAttribute('aria-label');
        el.setAttribute('data-dot-had-label', origDotLabel ? '1' : '0');
        el.setAttribute('data-dot-base-label',
          origDotLabel || el.textContent.trim());
      }
      if (!dot) {
        dot = document.createElement('span');
        dot.className = 'update-dot';
        dot.setAttribute('aria-hidden', 'true');
        el.appendChild(dot);
      }
      if (!sr) {
        sr = document.createElement('span');
        sr.className = 'update-sr-only';
        el.appendChild(sr);
      }
      var srText = '（有 ' + count + ' 篇新的' + label + '待查看）';
      if (sr.textContent !== srText) sr.textContent = srText;
      el.setAttribute('aria-label', (el.getAttribute('data-dot-base-label') || el.textContent.trim()) + '，有 ' + count + ' 篇新的' + label + '待查看');
    } else {
      if (dot) dot.remove();
      if (sr) sr.remove();
      var base = el.getAttribute('data-dot-base-label');
      if (el.getAttribute('data-dot-had-label') === '1' && base) {
        el.setAttribute('aria-label', base);
      } else {
        el.removeAttribute('aria-label');
      }
    }
  }

  /* el = 标题元素（挂 NEW 标签/未读点），labelEl = 交互元素本身
     （号外行 button / 特刊卡与下拉条目 a），aria-label 维护在它身上。
     R2-O007（大森改方案）：不插 sr-only span，改动态维护 aria-label，
     base label 首次计算后缓存 data-base-label——必须在注入 NEW/未读点
     之前取，且之后永不重算，否则后缀会层层叠加、NEW 字样混进 base。
     原本就有 aria-label 的元素，base 取原值、恢复时写回原值；原本
     没有的，base 取规范化 textContent，恢复时移除 aria-label 还原
     自然可访问名（data-update-had-label 区分两种情形）。 */
  function markRow(el, mark, labelEl) {
    if (!el) return;
    if (!mark) mark = { isNew: false, unread: false }; /* R2-O125：条目删除/撤回/不在清单，清旧标识 */
    var host = labelEl || el;
    if (!host.getAttribute('data-base-label')) {
      var origLabel = host.getAttribute('aria-label');
      host.setAttribute('data-update-had-label', origLabel ? '1' : '0');
      host.setAttribute('data-base-label',
        origLabel || (host.textContent || '').replace(/\s+/g, ' ').trim());
    }
    var tag = el.querySelector('.update-new-tag');
    var dot = el.querySelector('.update-unread-dot');
    if (mark.isNew && !tag) {
      tag = document.createElement('span');
      tag.className = 'update-new-tag';
      tag.textContent = 'NEW';
      tag.setAttribute('aria-hidden', 'true'); /* NEW 已进 aria-label 后缀，避免重复读 */
      el.appendChild(tag);
    } else if (!mark.isNew && tag) tag.remove();
    if (mark.unread && !dot) {
      dot = document.createElement('span');
      dot.className = 'update-unread-dot';
      dot.setAttribute('aria-hidden', 'true');
      el.appendChild(dot);
    } else if (!mark.unread && dot) dot.remove();
    var base = host.getAttribute('data-base-label');
    var label = rowAriaLabel(base, mark);
    if (label !== base) {
      if (host.getAttribute('aria-label') !== label) host.setAttribute('aria-label', label);
    } else if (host.getAttribute('data-update-had-label') === '1') {
      if (host.getAttribute('aria-label') !== base) host.setAttribute('aria-label', base);
    } else if (host.hasAttribute('aria-label')) {
      host.removeAttribute('aria-label');
    }
  }

  function homeLatestActive() {
    var tab = document.getElementById('tab-latest');
    if (!tab) return true;
    return tab.getAttribute('aria-selected') === 'true';
  }

  var lastBannerKey = '';
  function renderBanner() {
    var host = document.getElementById('update-banner');
    if (!host) return;
    var show = isHome && homeLatestActive() && current && current.banner.length > 0;
    if (!show) {
      var hadFocus = host.contains(document.activeElement);
      if (!host.hidden || host.innerHTML) { host.hidden = true; host.innerHTML = ''; }
      if (hadFocus) { var fc = document.querySelectorAll('.masthead button, .masthead a, header button, header a'); for (var fi = 0; fi < fc.length; fi++) { if (fc[fi].offsetParent !== null) { fc[fi].focus(); break; } } } /* D037-55 自动过期不丢焦点 */
      lastBannerKey = '';
      return;
    }
    var item = current.banner[0];
    var restItems = current.banner.slice(1);
    /* R2-O204: key covers every rendered field — same id with a
       corrected title/url/type (or rest type counts) must rebuild. */
    var key = [item.id, item.type, item.title, item.url].join('|') + '||' +
      restItems.map(function (i) { return i.id + ':' + i.type; }).join(',');
    if (key === lastBannerKey && !host.hidden) return; /* 幂等：不变不重建 */
    lastBannerKey = key;
    host.innerHTML = '';
    var inner = document.createElement('div');
    inner.className = 'update-banner-inner';
    var tag = document.createElement('span');
    tag.className = 'update-banner-tag';
    tag.textContent = TYPE_LABEL[item.type] || '更新';
    var main = document.createElement('span');
    main.className = 'update-banner-main';
    var link = document.createElement('a');
    link.className = 'update-banner-link';
    link.href = item.url;
    link.textContent = item.title;
    link.title = item.title;
    main.appendChild(link);
    /* 剩余更新按类型分别给入口，数量与目标页内容一致（S-05） */
    var restExtra = restItems.filter(function (i) { return i.type === 'extra'; }).length;
    var restSpecial = restItems.length - restExtra;
    if (restExtra > 0) {
      var moreE = document.createElement('a');
      moreE.className = 'update-banner-more';
      moreE.href = '#breaking';
      moreE.textContent = '还有 ' + restExtra + ' 篇号外';
      main.appendChild(moreE);
    }
    if (restSpecial > 0) {
      var moreS = document.createElement('a');
      moreS.className = 'update-banner-more';
      moreS.href = 'specials.html';
      moreS.textContent = '还有 ' + restSpecial + ' 篇特刊/教程';
      main.appendChild(moreS);
    }
    var close = document.createElement('button');
    close.type = 'button';
    close.className = 'update-banner-close';
    close.setAttribute('aria-label', '关闭本条更新提醒');
    close.textContent = '×';
    close.addEventListener('click', function (e) {
      e.stopPropagation();
      e.preventDefault();
      if (state.dismissed.indexOf(item.id) === -1) state.dismissed.push(item.id);
      state = pruneState(state, items, Date.now());
      state = saveState(state);
      refresh();
      /* D037-52: 关闭后焦点落到下一条关闭按钮，无则刊头入口 */
      var nb = document.querySelector('#update-banner .update-banner-close');
      if (nb) nb.focus();
      else { var cands = document.querySelectorAll('.masthead button, .masthead a, header button, header a'); for (var ci = 0; ci < cands.length; ci++) { if (cands[ci].offsetParent !== null) { cands[ci].focus(); break; } } } /* 只落可见目标 */
    });
    inner.appendChild(tag);
    inner.appendChild(main);
    inner.appendChild(close);
    host.appendChild(inner);
    host.hidden = false;
  }

  function render() {
    if (!current) return;
    injectStyle();
    renderBanner();
    if (isHome) {
      setDot(document.getElementById('tab-breaking'), current.unreadExtra, '号外');
      setDot(document.getElementById('special-link'), current.unreadSpecial, '特刊或教程');
      /* 号外列表行（面板懒加载，行出现后由 MutationObserver 再触发） */
      var rows = document.querySelectorAll('[data-brk-open]');
      rows.forEach(function (row) {
        markRow(row.querySelector('.coll-title') || row, current.marks[row.getAttribute('data-brk-open')], row);
      });
      /* 精选特刊下拉条目 */
      var drops = document.querySelectorAll('.special-item[href]');
      drops.forEach(function (a) {
        var it = itemByHref(a.getAttribute('href'));
        markRow(a.querySelector('.special-item-title') || a, it ? current.marks[it.id] : undefined, a); /* R2-O125 */
      });
    }
    if (isSpecials) {
      var cards = document.querySelectorAll('.special-card[href]');
      cards.forEach(function (a) {
        var it = itemByHref(a.getAttribute('href'));
        markRow(a.querySelector('.special-card-title') || a, it ? current.marks[it.id] : undefined, a); /* R2-O125 */
      });
    }
  }

  var boundaryHandle = null;
  function scheduleBoundaryRefresh() {
    if (boundaryHandle) { window.clearTimeout(boundaryHandle); boundaryHandle = null; }
    var now = Date.now();
    var next = Infinity;
    items.forEach(function (it) {
      /* 含 t 本身（R2-O005）：未来条目到点自动激活 */
      boundaryEdges(it).forEach(function (edge) {
        if (edge > now && edge < next) next = edge;
      });
    });
    if (next !== Infinity) {
      boundaryHandle = window.setTimeout(refresh, Math.min(next - now + 50, 2147483647));
    }
  }
  function refresh() {
    var loaded = loadState();
    state = pruneState(loaded, items, Date.now());
    if (state.visited.length !== loaded.visited.length
      || state.dismissed.length !== loaded.dismissed.length
      || state.listSeen.length !== loaded.listSeen.length) {
      state = saveState(state); /* 到期清理同步写回存储（S-04） */
    }
    current = classify(items, state, Date.now());
    render();
    scheduleBoundaryRefresh();
  }

  /* ---------- 3 秒有效阅读计时 ---------- */

  var timer = { id: null, acc: 0, last: 0, handle: null };
  function nowMs() {
    return (window.performance && performance.now) ? performance.now() : Date.now();
  }
  function stopTimer() {
    if (timer.handle) { window.clearInterval(timer.handle); timer.handle = null; }
    timer.id = null;
    timer.acc = 0;
    timer.last = 0;
  }
  /* R2-O246：计时对象正文是否仍在实际展示。首页号外（extra）须
     hash 仍指向该篇且详情容器可见；独立页（special/tutorial）
     timer.id 非 DOM id，页面可见即正文可见，不误用 getElementById。 */
  function timerTargetVisible() {
    if (!isHome) return true;
    var hash = (window.location.hash || '').replace(/^#/, '');
    if (hash !== timer.id) return false;
    var detail = document.getElementById(timer.id);
    return !!(detail && detail.offsetParent !== null && !detail.closest('[hidden]'));
  }
  function finishRead() {
    var doneId = timer.id;
    stopTimer();
    if (state.visited.indexOf(doneId) === -1) state.visited.push(doneId);
    state = pruneState(state, items, Date.now());
    state = saveState(state);
    refresh();
  }
  /* 结算已累计的前台区间（进后台/pagehide 共用）；满 3 秒落盘，
     未满暂停并清基点，恢复时由 visible/pageshow 重设，冻结/后台
     时长永不计入（R2-O250）。 */
  function settleTimer() {
    if (!timer.id || !timer.last) return;
    timer.acc += nowMs() - timer.last;
    timer.last = 0;
    if (timer.acc >= READ_MS) finishRead();
  }
  function startTimer(id) {
    if (!id || timer.id === id) return;
    stopTimer();
    if (state.visited.indexOf(id) !== -1) return;
    timer.id = id;
    timer.acc = 0;
    timer.last = document.hidden ? 0 : nowMs(); /* 后台启动不建基点 (D037-51) */
    timer.handle = window.setInterval(function () {
      var now = nowMs();
      if (!timer.last) { if (!document.hidden) timer.last = now; return; } /* 暂停中不重建基点，后台不计时 (D037-51) */
      if (document.visibilityState === 'visible') {
        /* R2-O246：每 250ms 复查正文仍展示，返回列表等无
           hashchange 的隐藏路径不再继续累计。 */
        if (!timerTargetVisible()) { stopTimer(); return; }
        timer.acc += now - timer.last; /* 前台真实区间全额结算（S-02） */
        if (timer.acc >= READ_MS) { finishRead(); return; }
      }
      timer.last = now;
    }, 250);
  }
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') {
      settleTimer(); /* 进后台先结算已累计的前台时间，再暂停（S-02） */
    } else if (document.visibilityState === 'visible') {
      if (timer.id) timer.last = nowMs(); /* 恢复前台重设计时基点，后台时长不计 */
      refresh(); /* S-04：恢复前台重算窗口分类 */
      maybeRefetchManifest(); /* R2-O006：超节流阈值才重拉清单 */
    }
  });
  /* R2-O250：BFCache 生命周期。pagehide 先按 hidden 结算（满 3 秒
     落盘、未满清基点）；pageshow persisted 恢复时重置基点，严禁
     把冻结时长计入阅读，并刷新分类与节流重拉清单。 */
  window.addEventListener('pagehide', function () { settleTimer(); });
  window.addEventListener('pageshow', function (ev) {
    if (!ev.persisted && !(timer.id && !timer.last)) return;
    if (timer.id) timer.last = document.hidden ? 0 : nowMs(); /* D037-51 pageshow 守卫 */
    refresh();
    maybeRefetchManifest();
  });

  /* 进列表只记 listSeen（R2-O004 裁决 A）：入口红点消，未读点/横幅
     不动。eligibleIds 仅回前台重拉后传入（基线集），防吞新条目
     红点（见 addListSeen 注释）；正常进列表不传，标记全部有效期
     内条目。 */
  function markListSeen(types, eligibleIds) {
    var result = addListSeen(state, items, types, Date.now(), eligibleIds);
    if (result.changed) {
      state = pruneState(result.state, items, Date.now());
      state = saveState(state);
      refresh();
    }
  }
  function syncReadingTarget(eligibleIds) {
    if (!eligibleIds) {
      /* 启动/主动导航（点标签、hash/popstate）：
         以当前有效窗口内条目为新基线；重拉/被动同步传入基线集时
         不更新，否则第二次重拉就会把新条目吞掉。 */
      listBaselineIds = {};
      var baseNow = Date.now();
      items.forEach(function (it) { if (inWindow(it, baseNow)) listBaselineIds[it.id] = true; });
    }
    if (isSpecials) markListSeen(['special', 'tutorial'], eligibleIds);
    if (isHome) {
      var tabB = document.getElementById('tab-breaking');
      var hash = (window.location.hash || '').replace(/^#/, '');
      /* R2-O120/O122：全量标记须列表真实可见，且具备主动意图
         （pendingListEntry）或真实停留在列表视图（hash=#breaking）；
         直达正文/深链闪现列表不算进列表，只走单篇计时。被动
         同步（eligibleIds 基线集）仍只标记基线内条目。 */
      if (tabB && tabB.getAttribute('aria-selected') === 'true' && breakingListVisible()) {
        if (eligibleIds) markListSeen(['extra'], eligibleIds);
        else if (pendingListEntry || hash === 'breaking') {
          consumePendingListEntry();
          markListSeen(['extra']);
        }
      } else if (hash.indexOf('brk-') === 0) {
        consumePendingListEntry(); /* 直达正文：意图标记不留给后续误清 */
      }
      var detail = hash ? document.getElementById(hash) : null;
      if (hash.indexOf('brk-') === 0 && itemById(hash) && detail && detail.offsetParent !== null) startTimer(hash);
      else if (hash.indexOf('brk-') === 0 && itemById(hash)) {
        /* 正文慢加载未显示：轮询等显示后计时，hash 变化即作废（S-03） */
        stopTimer();
        var token = ++pendingOpenToken;
        var tries = 0;
        (function waitVisible() {
          if (token !== pendingOpenToken) return;
          var d = document.getElementById(hash);
          if (d && d.offsetParent !== null) { startTimer(hash); return; }
          if (++tries < 80) window.setTimeout(waitVisible, 250); /* 20s > 15s 网络期限 (D037-50) */
        })();
      } else stopTimer();
    } else if (!isSpecials) {
      var it = itemByHref(pageFile);
      if (it) startTimer(it.id);
    }
  }

  /* ---------- 启动 ---------- */

  /* 拉取清单（boot 与回前台重拉共用，R2-O006）。
     重拉成功后先刷新 items + pruneState 并渲染，再以基线集判
     listSeen（大森微调）：新发现条目不在当前列表 DOM 里，若按
     「人正停在列表页」全量标记，入口红点会被吞掉、读者无从知晓；
     基线集不随重拉更新，第二次重拉同样吞不掉。
     失败静默保留旧清单与旧状态，不展示错误横幅、不阻断页面。 */
  function loadManifest(isRefetch) {
    if (manifestInFlight) return;
    manifestInFlight = true;
    var eligibleIds = isRefetch ? (listBaselineIds || {}) : null;
    var opts = { credentials: 'same-origin' };
    if (isRefetch) opts.cache = 'no-cache'; /* 重拉绕过托管层短缓存 */
    /* R2-O124（并 O110）：清单拉取 15s 超时，悬挂不再阻断重拉；
       独立页无 part-05 时本地 AbortController 兜底。 */
    /* R2-O148: 两条路径计时器都覆盖到 res.json() 完成，悬挂的
       响应体会被 abort，manifestInFlight 随 finally 复位。 */
    var dataPromise = (typeof window.__fetchWithTimeout === 'function')
      ? window.__fetchWithTimeout('data/updates-manifest.json', opts, 15000)
          .then(function (res) {
            if (!res.ok) throw new Error('manifest ' + res.status);
            return res.json();
          })
      : fetchManifestJson(fetch, 'data/updates-manifest.json', opts, 15000,
          { setTimeout: window.setTimeout, clearTimeout: window.clearTimeout });
    dataPromise
      .then(function (data) {
        if (!data || !Array.isArray(data.items)) return;
        var validItems = data.items.filter(validUpdateItem); /* R2-O145 */
        /* R2-O248：过滤后为零一律按异常清单处理（构建契约下合法
           清单恒非空）——保留旧 items、不更新成功时间、不进
           5 分钟节流；部分合法时静默丢弃非法条目不变。 */
        if (!validItems.length) return;
        items = validItems;
        lastManifestSuccessAt = Date.now();
        state = pruneState(loadState(), items, Date.now());
        state = saveState(state);
        current = classify(items, state, Date.now());
        render();
        scheduleBoundaryRefresh();
        syncReadingTarget(eligibleIds);
      })
      .catch(function () {
        /* 静默降级：保留旧清单，不展示错误横幅、不阻断核心页面 */
      })
      .then(function () { manifestInFlight = false; }); /* finally 语义：强制复位（R2-O124） */
  }
  function maybeRefetchManifest() {
    if (shouldRefetch(lastManifestSuccessAt, Date.now(), manifestInFlight)) {
      loadManifest(true);
    }
  }
  function boot() { loadManifest(false); }

  function onHistoryNav() {
    pendingOpenToken++;
    /* R2-O120: navigating to any view other than the breaking list
       (or a detail, which sync clears) ends the list-entry intent. */
    var h = (window.location.hash || '').replace(/^#/, '');
    if (h !== 'breaking' && h.indexOf('brk-') !== 0) consumePendingListEntry();
    refresh(); syncReadingTarget();
  }
  window.addEventListener('hashchange', onHistoryNav);
  window.addEventListener('popstate', onHistoryNav);
  window.addEventListener('storage', function (e) {
    if (e.key === STATE_KEY || e.key === null) refresh();
  });
  var pendingOpenToken = 0;
  document.addEventListener('click', function (e) {
    var t = e.target;
    while (t && t !== document) {
      if (t.classList && t.classList.contains('tab-btn')) {
        if (t.id === 'tab-breaking') armPendingListEntry(); /* R2-O120 */
        else consumePendingListEntry(); /* R2-O120: switched away, intent dies */
        pendingOpenToken++;
        stopTimer();
        window.setTimeout(function () { syncReadingTarget(); renderBanner(); }, 0);
        break;
      }
      if (t.getAttribute && t.getAttribute('href') === '#breaking') armPendingListEntry(); /* 横幅「还有 N 篇号外」入口 */
      var openId = t.getAttribute && t.getAttribute('data-brk-open');
      if (t.classList && t.classList.contains('brk-back')) {
        stopTimer(); /* R2-O246：点返回立即停表，不等可见性复查 */
      }
      if (openId) {
        consumePendingListEntry(); /* R2-O120: detail direct, not list entry */
        /* R2-O247：切换目标先停旧表，异步等待期旧篇不继续累计 */
        if (timer.id && timer.id !== openId) stopTimer();
        var token = ++pendingOpenToken;
        var tries = 0;
        (function waitVisible() {
          if (token !== pendingOpenToken) return; /* 已切换，过期回调取消（S-03） */
          var detail = document.getElementById(openId);
          if (detail && detail.offsetParent !== null) { startTimer(openId); return; }
          if (++tries < 80) { window.setTimeout(waitVisible, 250); return; } /* 慢加载等正文显示 */
          syncReadingTarget(listBaselineIds || {}); /* 非主动进列表，不更新基线防吞红点 */
        })();
        break;
      }
      t = t.parentNode;
    }
  }, true);
  if (isHome && typeof MutationObserver !== 'undefined') {
    var moTimer = null;
    var mo = new MutationObserver(function (mutations) {
      var relevant = mutations.some(function (mu) {
        return Array.prototype.some.call(mu.addedNodes, function (node) {
          return node.nodeType === 1 && ((node.hasAttribute && node.hasAttribute('data-brk-open'))
            || (node.querySelector && node.querySelector('[data-brk-open]')));
        });
      });
      if (!relevant || moTimer) return;
      /* 面板/行出现：有主动进列表意图时确定性全量同步（R2-O120，
         sync 内双判据把关）；否则属被动同步，传基线集防吞红点 */
      moTimer = window.setTimeout(function () {
        moTimer = null; render();
        if (pendingListEntry) syncReadingTarget();
        else syncReadingTarget(listBaselineIds || {});
      }, 300);
    });
    /* R2-O121：观察稳定常驻祖先容器——#view-breaking 占位节点会被
       ensureExtra replaceWith 换掉，绑它观察器即脱钩。render 注入的
       NEW/未读点不含 data-brk-open，不会自触发循环。 */
    var moHost = document.querySelector('main.wrap') || document.body;
    if (moHost) mo.observe(moHost, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
