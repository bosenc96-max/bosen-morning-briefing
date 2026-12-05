/* 雨梦 · 朝间读物 — 不定期更新站内提醒（第一阶段，方案 v2.2.1，2026-12-05）
 *
 * 覆盖号外（extra）/ 特刊（special）/ 教程（tutorial）三类不定期更新，
 * 不含每日简报。数据源：data/updates-manifest.json（构建派生，勿手改）。
 *
 * 规则（Bosen 已批准裁决）：
 * - 首页横幅 / 导航红点 / 列表未读标识：发布时间后 [0, 336h) 半开区间；
 * - NEW 标签：[0, 168h) 半开区间，仅按发布时间；
 * - 关闭横幅（dismissed）不等同于已读（visited）：关掉横幅后红点与
 *   列表未读仍保留；正文前台停留累计 >= 3 秒才记 visited；
 * - 多篇并行时首页只展最新 1 篇横幅，附「查看其他新更新」入口；
 * - 状态存 localStorage 单键 bosen_update_notice_state_v1
 *   {visited:[], dismissed:[]}；50 条为软性管理阈值——有效期内记录
 *   全部保留绝不裁剪，只清理已满 336h 的过期记录；
 * - localStorage 不可用（无痕等）时退化为本页内存状态；清单加载失败
 *   静默降级，不展示错误横幅、不阻断页面。
 * 状态仅在同一设备、同一常规浏览器、同一域名下有效。
 */
(function () {
  'use strict';

  var HOUR = 3600 * 1000;
  var WINDOW_MS = 336 * HOUR; /* 横幅 / 红点 / 未读：14 天 */
  var NEW_MS = 168 * HOUR;    /* NEW 标签：7 天 */
  var READ_MS = 3000;         /* 前台停留满 3 秒记 visited */
  var STATE_KEY = 'bosen_update_notice_state_v1';
  var TYPE_LABEL = { extra: '号外', special: '特刊', tutorial: '教程' };

  /* ---------- 纯逻辑（可单测） ---------- */

  function ageMs(item, now) {
    return now - Date.parse(item.publishedAt);
  }
  function inWindow(item, now) {
    var age = ageMs(item, now);
    return age >= 0 && age < WINDOW_MS;
  }
  function isNew(item, now) {
    var age = ageMs(item, now);
    return age >= 0 && age < NEW_MS;
  }
  /* 清理：只移除清单中已满 336h 的过期记录；有效期内记录全部保留
     （49/50/51 条乃至更多都不裁剪）；清单外的 id 无法证明过期，保留。 */
  function pruneState(state, items, now) {
    var byId = {};
    items.forEach(function (it) { byId[it.id] = it; });
    function keep(id) {
      var it = byId[id];
      if (!it) return true;
      return ageMs(it, now) < WINDOW_MS;
    }
    return {
      visited: state.visited.filter(keep),
      dismissed: state.dismissed.filter(keep),
    };
  }
  function classify(items, state, now) {
    var visited = {};
    var dismissed = {};
    state.visited.forEach(function (id) { visited[id] = true; });
    state.dismissed.forEach(function (id) { dismissed[id] = true; });
    var banner = [];
    var unreadExtra = 0;
    var unreadSpecial = 0; /* special + tutorial 共用精选特刊入口 */
    var marks = {};
    items.forEach(function (it) {
      if (it.status !== 'published') return;
      var fresh = isNew(it, now);
      var unread = inWindow(it, now) && !visited[it.id];
      marks[it.id] = { isNew: fresh, unread: unread };
      if (unread) {
        if (it.type === 'extra') unreadExtra++;
        else unreadSpecial++;
        if (!dismissed[it.id]) banner.push(it);
      }
    });
    banner.sort(function (a, b) { return Date.parse(b.publishedAt) - Date.parse(a.publishedAt); });
    return { banner: banner, unreadExtra: unreadExtra, unreadSpecial: unreadSpecial, marks: marks };
  }

  var api = {
    WINDOW_MS: WINDOW_MS, NEW_MS: NEW_MS, READ_MS: READ_MS, STATE_KEY: STATE_KEY,
    ageMs: ageMs, inWindow: inWindow, isNew: isNew,
    pruneState: pruneState, classify: classify,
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

  function loadState() {
    if (!storageOk) return memoryState || { visited: [], dismissed: [] };
    try {
      var raw = window.localStorage.getItem(STATE_KEY);
      if (!raw) return { visited: [], dismissed: [] };
      var parsed = JSON.parse(raw);
      return {
        visited: Array.isArray(parsed.visited) ? parsed.visited.filter(function (x) { return typeof x === 'string'; }) : [],
        dismissed: Array.isArray(parsed.dismissed) ? parsed.dismissed.filter(function (x) { return typeof x === 'string'; }) : [],
      };
    } catch (e) {
      return memoryState || { visited: [], dismissed: [] };
    }
  }
  function saveState(state) {
    memoryState = state;
    if (!storageOk) return;
    try {
      window.localStorage.setItem(STATE_KEY, JSON.stringify(state));
    } catch (e) {
      /* QuotaExceededError 等异常：降级为内存状态，不阻断阅读 */
      storageOk = false;
    }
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
      '.update-banner-close{flex:0 0 auto;width:32px;height:32px;min-width:32px;border:0;background:transparent;color:var(--ink-2,#484b52);font-size:18px;line-height:1;cursor:pointer;border-radius:8px;padding:0}',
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
      if (!el.getAttribute('data-update-base-label')) {
        el.setAttribute('data-update-base-label', el.textContent.trim());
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
      var srText = '（有 ' + count + ' 篇未读' + label + '）';
      if (sr.textContent !== srText) sr.textContent = srText;
      el.setAttribute('aria-label', (el.getAttribute('data-update-base-label') || el.textContent.trim()) + '，有 ' + count + ' 篇未读' + label);
    } else {
      if (dot) dot.remove();
      if (sr) sr.remove();
      var base = el.getAttribute('data-update-base-label');
      if (base) el.setAttribute('aria-label', base);
      else el.removeAttribute('aria-label');
    }
  }

  function markRow(el, mark) {
    if (!el || !mark) return;
    var tag = el.querySelector('.update-new-tag');
    var dot = el.querySelector('.update-unread-dot');
    if (mark.isNew && !tag) {
      tag = document.createElement('span');
      tag.className = 'update-new-tag';
      tag.textContent = 'NEW';
      el.appendChild(tag);
    } else if (!mark.isNew && tag) tag.remove();
    if (mark.unread && !dot) {
      dot = document.createElement('span');
      dot.className = 'update-unread-dot';
      dot.setAttribute('aria-hidden', 'true');
      el.appendChild(dot);
    } else if (!mark.unread && dot) dot.remove();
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
      if (!host.hidden || host.innerHTML) { host.hidden = true; host.innerHTML = ''; }
      lastBannerKey = '';
      return;
    }
    var item = current.banner[0];
    var restItems = current.banner.slice(1);
    var key = item.id + '|' + restItems.map(function (i) { return i.id; }).join(',');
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
      saveState(state);
      refresh();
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
        markRow(row.querySelector('.coll-title') || row, current.marks[row.getAttribute('data-brk-open')]);
      });
      /* 精选特刊下拉条目 */
      var drops = document.querySelectorAll('.special-item[href]');
      drops.forEach(function (a) {
        var it = itemByHref(a.getAttribute('href'));
        if (it) markRow(a.querySelector('.special-item-title') || a, current.marks[it.id]);
      });
    }
    if (isSpecials) {
      var cards = document.querySelectorAll('.special-card[href]');
      cards.forEach(function (a) {
        var it = itemByHref(a.getAttribute('href'));
        if (it) markRow(a.querySelector('.special-card-title') || a, current.marks[it.id]);
      });
    }
  }

  var boundaryHandle = null;
  function scheduleBoundaryRefresh() {
    if (boundaryHandle) { window.clearTimeout(boundaryHandle); boundaryHandle = null; }
    var now = Date.now();
    var next = Infinity;
    items.forEach(function (it) {
      var t = Date.parse(it.publishedAt);
      [t + NEW_MS, t + WINDOW_MS].forEach(function (edge) {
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
      || state.dismissed.length !== loaded.dismissed.length) {
      saveState(state); /* 到期清理同步写回存储（S-04） */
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
  }
  function startTimer(id) {
    if (!id || timer.id === id) return;
    stopTimer();
    if (state.visited.indexOf(id) !== -1) return;
    timer.id = id;
    timer.acc = 0;
    timer.last = nowMs();
    timer.handle = window.setInterval(function () {
      var now = nowMs();
      if (document.visibilityState === 'visible') {
        timer.acc += now - timer.last; /* 前台真实区间全额结算（S-02） */
        if (timer.acc >= READ_MS) {
          var doneId = timer.id;
          stopTimer();
          if (state.visited.indexOf(doneId) === -1) state.visited.push(doneId);
          state = pruneState(state, items, Date.now());
          saveState(state);
          refresh();
          return;
        }
      }
      timer.last = now;
    }, 250);
  }
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') {
      /* 进后台先结算已累计的前台时间，再暂停（S-02） */
      if (timer.id) { timer.acc += nowMs() - timer.last; }
    } else if (document.visibilityState === 'visible') {
      timer.last = nowMs(); /* 恢复前台重设计时基点，后台时长不计 */
      refresh(); /* S-04：恢复前台重算窗口分类 */
    }
  });

  function markListSeen(types) {
    var changed = false;
    items.forEach(function (it) {
      if (types.indexOf(it.type) !== -1 && inWindow(it, Date.now()) && state.visited.indexOf(it.id) === -1) {
        state.visited.push(it.id); changed = true;
      }
    });
    if (changed) { state = pruneState(state, items, Date.now()); saveState(state); refresh(); }
  }
  function syncReadingTarget() {
    if (isSpecials) markListSeen(['special', 'tutorial']);
    if (isHome) {
      var tabB = document.getElementById('tab-breaking');
      if (tabB && tabB.getAttribute('aria-selected') === 'true') markListSeen(['extra']);
      var hash = (window.location.hash || '').replace(/^#/, '');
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
          if (++tries < 20) window.setTimeout(waitVisible, 250);
        })();
      } else stopTimer();
    } else if (!isSpecials) {
      var it = itemByHref(pageFile);
      if (it) startTimer(it.id);
    }
  }

  /* ---------- 启动 ---------- */

  function boot() {
    var manifestUrl = 'data/updates-manifest.json';
    fetch(manifestUrl, { credentials: 'same-origin' })
      .then(function (res) { if (!res.ok) throw new Error('manifest ' + res.status); return res.json(); })
      .then(function (data) {
        if (!data || !Array.isArray(data.items)) return;
        items = data.items.filter(function (it) {
          return it && it.id && it.type && it.title && it.url && it.publishedAt && !Number.isNaN(Date.parse(it.publishedAt));
        });
        state = pruneState(loadState(), items, Date.now());
        saveState(state);
        current = classify(items, state, Date.now());
        render();
        scheduleBoundaryRefresh();
        syncReadingTarget();
      })
      .catch(function () { /* 静默降级：不展示错误横幅、不阻断核心页面 */ });
  }

  window.addEventListener('hashchange', function () { pendingOpenToken++; refresh(); syncReadingTarget(); });
  window.addEventListener('popstate', function () { pendingOpenToken++; refresh(); syncReadingTarget(); });
  window.addEventListener('storage', function (e) {
    if (e.key === STATE_KEY || e.key === null) refresh();
  });
  var pendingOpenToken = 0;
  document.addEventListener('click', function (e) {
    var t = e.target;
    while (t && t !== document) {
      if (t.classList && t.classList.contains('tab-btn')) {
        pendingOpenToken++;
        stopTimer();
        window.setTimeout(function () { syncReadingTarget(); renderBanner(); }, 0);
        break;
      }
      var openId = t.getAttribute && t.getAttribute('data-brk-open');
      if (openId) {
        var token = ++pendingOpenToken;
        var tries = 0;
        (function waitVisible() {
          if (token !== pendingOpenToken) return; /* 已切换，过期回调取消（S-03） */
          var detail = document.getElementById(openId);
          if (detail && detail.offsetParent !== null) { startTimer(openId); return; }
          if (++tries < 20) { window.setTimeout(waitVisible, 250); return; } /* 慢加载等正文显示 */
          syncReadingTarget();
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
      moTimer = window.setTimeout(function () { moTimer = null; render(); syncReadingTarget(); }, 300);
    });
    var breakingPanel = document.getElementById('view-breaking');
    if (breakingPanel) mo.observe(breakingPanel, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
