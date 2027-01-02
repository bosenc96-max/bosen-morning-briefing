window.__APP_JS_VERSION__ = "v6-a-4fa75fcd";
      /* Category group dividers (additive): runs before the view-tab,
         section-nav and search scripts below, so those pick up the grouped
         structure. Each issue's sections are wrapped, in their existing
         order, into seven groups (24 from Nov 19, when Agent 每日一课
         joined 每日学习; earlier issues have 23). The nav is not touched: it keeps its 25
         per-section links and the section-nav scrollspy tracks the 25
         sections; the groups serve as page dividers and as the 目录
         panel's grouping only. No section, heading
         or line of briefing text is changed — sections are only moved into
         group wrappers. Groups are plain visual dividers: every section
         stays visible and the page reads as one continuous scroll. */
      (function () {
        /* CATS 分组键名表（包二补审补齐，2026-12-03；大森包二补审第 1、5 条要求）。
           033 期起 6 个合并栏沿用首栏 slug 作 section id（§3·4=headlines、§5·21=events、
           §9·10=astro、§15·16=quote、§18·19=ai、§22·24=song），首栏键均已在表中。
           数字键为防御性兜底：若合并栏 id 改用双号组合（如 d1203-3-4），keyOf 取末段
           数字，仍能落入正确分组、不成孤儿栏。旧期（001–032）一律用 slug id，数字键
           不影响旧期分组。§5·21 必须用 events 作 id（campus 在「每日学习」组，误用
           会错组），见 6-160。 */
        var CATS = [
          { name: '天气新闻', keys: ['weather', 'news'] },
          { name: '新闻速览', keys: ['headlines', 'highlights', 'events', '4', '21'], big: '新闻速览' },
          { name: '财经娱乐', keys: ['finance', 'sports', 'gossip'] },
          { name: '运势', keys: ['astro', 'tarot', 'history', '10'] },
          { name: '健康生活', keys: ['wellness', 'meal'] },
          { name: '每日学习', keys: ['english', 'quote', 'poem', 'reading', 'ai', 'agent', 'astronomy', 'campus', '16', '19'] },
          { name: '曲漫新番', keys: ['song', 'anime', 'flashnews', '24'] }
        ];
        function keyOf(sec) {
          var i = sec.id.lastIndexOf('-');
          return i === -1 ? sec.id : sec.id.slice(i + 1);
        }
        function prefixOf(sec) {
          var i = sec.id.lastIndexOf('-');
          return i === -1 ? sec.id : sec.id.slice(0, i);
        }
        var containers = [];
        var latest = document.getElementById('view-latest');
        if (latest) { containers.push(latest); }
        var panels = document.querySelectorAll('.issue-panel');
        for (var p = 0; p < panels.length; p++) { containers.push(panels[p]); }

        /* [95+ L2] 单面板分组：ensurePanel 水合新加载的期面板时复用同一逻辑。
           注意：groupPanel 在水合时调用，面板里的 section 尚未进 .cat-group，
           与首屏解析时状态一致。R2-O283: 水合降级重试（O231）会保留
           面板再调 hydrateIssue，data-hydrated 未置位，故入口自带幂等
           守卫——完整分组直接返回（O283），半分组按 data-cat-name
           复用补齐（O283-R1），防嵌套分组与重复 id。 */
        function groupPanel(box) {
            /* R2-O283-R1: completeness, not mere presence, is the
               idempotence criterion -- a half-grouped panel left by a
               throw mid-move must be repaired on retry, not mistaken
               for done. Complete = exactly CATS.length direct groups
               and no direct (ungrouped) section.blk[id] left. */
            var existing = {};
            var directGroups = 0;
            var loose = [];
            for (var gi = 0; gi < box.children.length; gi++) {
              var child = box.children[gi];
              if (!child.classList) { continue; }
              if (child.classList.contains('cat-group')) {
                directGroups++;
                var cname = child.getAttribute('data-cat-name');
                if (cname && !existing[cname]) { existing[cname] = child; }
              } else if (child.tagName === 'SECTION' && child.classList.contains('blk') && child.id) {
                loose.push(child);
              }
            }
            if (directGroups === CATS.length && !loose.length) { return; }
            var sections = box.querySelectorAll('section.blk[id]');
            if (!sections.length) { return; }
            var byKey = {};
            for (var s = 0; s < sections.length; s++) { byKey[keyOf(sections[s])] = sections[s]; }
            var prefix = prefixOf(sections[0]);
            /* Repair anchor: first loose section, else first section. */
            var marker = loose.length ? loose[0] : sections[0];
            var parent = marker.parentNode;
            var groups = [];
            var g, cat, group, head, body, name, range;
            /* Reuse surviving group shells by data-cat-name; insert
               only the missing shells (before the marker, in category
               order), then move the sections into them. */
            for (g = 0; g < CATS.length; g++) {
              cat = CATS[g];
              if (existing[cat.name]) {
                group = existing[cat.name];
                body = group.querySelector('.cat-body');
                if (!body) {
                  body = document.createElement('div');
                  body.className = 'cat-body';
                  body.id = prefix + '-cat-body-' + g;
                  group.appendChild(body);
                }
                groups.push({ group: group, head: null, body: body, cat: cat, reused: true });
                continue;
              }
              group = document.createElement('div');
              group.className = 'cat-group';
              group.id = prefix + '-cat-' + g;
              group.setAttribute('data-cat-name', cat.name);
              head = document.createElement('div');
              head.className = 'cat-head';
              name = document.createElement('span');
              name.className = 'cat-name';
              name.textContent = cat.name;
              range = document.createElement('span');
              range.className = 'cat-range';
              range.textContent = cat.range || '';
              head.appendChild(name);
              if (cat.range) { head.appendChild(range); }
              body = document.createElement('div');
              body.className = 'cat-body';
              body.id = prefix + '-cat-body-' + g;
              /* The 新闻速览 group carries the unnumbered .news-bigtitle
                 inside its body, so its .cat-head divider is omitted —
                 otherwise “新闻速览” would print twice in a row. The
                 group keeps its name via data-cat-name (read by the
                 目录 panel). Every other group keeps its .cat-head. */
              if (!cat.big) { group.appendChild(head); }
              group.appendChild(body);
              parent.insertBefore(group, marker);
              groups.push({ group: group, head: head, body: body, cat: cat });
            }
            for (g = 0; g < groups.length; g++) {
              if (groups[g].cat.big && !groups[g].body.querySelector('.news-bigtitle')) {
                var bt = document.createElement('div');
                bt.className = 'news-bigtitle';
                bt.textContent = groups[g].cat.big;
                groups[g].body.appendChild(bt);
              }
              var keys = groups[g].cat.keys;
              for (var k = 0; k < keys.length; k++) {
                var sec = byKey[keys[k]];
                if (sec) { groups[g].body.appendChild(sec); }
              }
            }
            /* The issue's nav keeps its per-section links exactly as
               authored in the HTML; the groups are only visual dividers
               on the page and the grouping used by the 目录 panel. */
        }
        window.__groupPanel = groupPanel;
        for (var c = 0; c < containers.length; c++) {
          groupPanel(containers[c]);
        }

      })();

      /* Sticky-bar layout (additive): wrap each issue nav's 23 section
         links in a horizontally scrolling strip and pin a 「目录」
         control at the bar's right end, outside the strip. The bar is
         sticky, so the 目录 button stays at the top of the screen for
         the whole read — no scrolling back up to reach it. Runs before
         the section-nav script below, which then wires the strip. */
      (function () {
        var ICON = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="2.4" cy="3.4" r="1" fill="currentColor" stroke="none" /><circle cx="2.4" cy="8" r="1" fill="currentColor" stroke="none" /><circle cx="2.4" cy="12.6" r="1" fill="currentColor" stroke="none" /><path d="M6 3.4h7.6M6 8h7.6M6 12.6h7.6" /></svg>目录';
        /* [95+ L2] 单个 nav 包装：ensurePanel 水合新加载的期面板时复用同一逻辑。
           注意：水合时 nav 里的链接尚未被 part-06 绑定，顺序与首屏解析一致。 */
        function wrapSecnav(nav) {
          /* R2-O284: 水合降级重试幂等——完整结构直接复用；半残件先
             还原链接、清残件再干净重建，不做半套复用。 */
          var oldScroll = nav.querySelector('.secnav-scroll');
          var oldWrap = nav.querySelector('.toc-wrap');
          if (oldScroll && oldWrap && oldWrap.querySelector('.toc-btn') && oldWrap.querySelector('.toc-panel')) { return; }
          if (oldScroll || oldWrap || nav.querySelector('.secnav-tools')) {
            if (oldScroll) {
              var kept = oldScroll.querySelectorAll('a');
              for (var kj = 0; kj < kept.length; kj++) { nav.insertBefore(kept[kj], oldScroll); }
              oldScroll.remove();
            }
            var stale = nav.querySelectorAll('.toc-wrap, .secnav-tools');
            for (var sj = 0; sj < stale.length; sj++) { stale[sj].remove(); }
          }
          var scroller = document.createElement('div');
          scroller.className = 'secnav-scroll';
          var links = nav.querySelectorAll('a');
          nav.insertBefore(scroller, nav.firstChild);
          for (var j = 0; j < links.length; j++) { scroller.appendChild(links[j]); }
          var wrap = document.createElement('div');
          wrap.className = 'toc-wrap';
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'toc-btn';
          /* O039: disclosure panel, no menu semantics */
          btn.setAttribute('aria-expanded', 'false');
          btn.setAttribute('aria-label', '打开本期目录');
          btn.innerHTML = ICON;
          var panel = document.createElement('div');
          panel.className = 'toc-panel';
          panel.setAttribute('role', 'menu');
          panel.setAttribute('aria-label', '本期目录');
          panel.hidden = true;
          wrap.appendChild(btn);
          wrap.appendChild(panel);
          nav.appendChild(wrap);
          /* No ◀ ▶ paging buttons (removed in the 2026-11-09 review
             pass): however they were placed they ended up covering
             section names. The strip is swipe/scroll only, and the
             「目录」 control sits in its own fixed cluster outside
             the strip, so nothing ever overlaps a section name. */
          var tools = document.createElement('div');
          tools.className = 'secnav-tools';
          nav.appendChild(tools);
          tools.appendChild(wrap);
        }
        window.__wrapSecnav = wrapSecnav;
        var navs = document.querySelectorAll('.secnav');
        for (var i = 0; i < navs.length; i++) {
          wrapSecnav(navs[i]);
        }
        /* Secnav/quickread anchor correction (2026-12-26, 056 acceptance):
           plain anchors land short for late sections because
           section.blk uses content-visibility:auto with placeholder
           heights; the directory panel got this fix on 2026-12-25,
           secnav links did not (星野拾遗 first click stopped ~1530px
           short). Same remedy: render all sections at real height,
           scroll, then correct once after layout settles. */
        document.addEventListener('click', function (ev) {
          var a = ev.target && ev.target.closest
            ? ev.target.closest('.secnav-scroll a[href^="#"], .quickread a[href^="#"], a.mint-rail-link[href^="#"]')
            : null;
          if (!a) { return; }
          var id = (a.getAttribute('href') || '').slice(1);
          var sec = id && document.getElementById(id);
          if (!sec) { return; }
          ev.preventDefault();
          if (typeof window.__userNav === 'function') { window.__userNav(); }
          if (typeof window.__expandSectionIfFolded === 'function') {
            window.__expandSectionIfFolded(sec);
          }
          var box = sec.closest
            ? (sec.closest('#view-latest, .issue-panel') || document)
            : document;
          var allSecs = box.querySelectorAll
            ? box.querySelectorAll('section.blk') : [];
          for (var ai = 0; ai < allSecs.length; ai++) {
            allSecs[ai].style.contentVisibility = 'visible';
          }
          var doScroll = function (beh) {
            sec.scrollIntoView({ behavior: beh, block: 'start' });
          };
          var beh0 = (window.__scrollBehavior
            ? window.__scrollBehavior() : 'smooth');
          if (typeof window.requestAnimationFrame === 'function') {
            window.requestAnimationFrame(function () {
              window.requestAnimationFrame(function () { doScroll(beh0); });
            });
          } else { doScroll(beh0); }
          var cancelled = false;
          var cancelFix = function () { cancelled = true; };
          window.addEventListener('touchstart', cancelFix,
            { passive: true, once: true });
          window.addEventListener('wheel', cancelFix,
            { passive: true, once: true });
          window.setTimeout(function () {
            window.removeEventListener('touchstart', cancelFix);
            window.removeEventListener('wheel', cancelFix);
            if (cancelled || !sec.isConnected) { return; }
            var margin = 0;
            try {
              margin = parseFloat(
                window.getComputedStyle(sec).scrollMarginTop) || 0;
            } catch (_) {}
            var delta = sec.getBoundingClientRect().top - margin;
            if (Math.abs(delta) > 12) { doScroll('auto'); }
          }, 900);
          if (window.history &&
              typeof window.history.replaceState === 'function') {
            try {
              window.history.replaceState(null, '', '#' + id);
            } catch (_) {}
          }
        });
      })();

      /* Section-nav pinning (batch-13, 2026-11-10): the bar is
         sticky in the flow, but on the reader's phone the sticky
         bar disappeared while scrolling down through this very
         long page and only reappeared on the way up. So once the
         reader reaches the point where the bar would stick, this
         script pins it with position: fixed instead — measured
         from an in-flow spacer inserted just before each bar,
         which takes over the bar's exact footprint (52px + its
         10px/16px margins = 78px) while pinned, so nothing in the
         page moves by a pixel. Scroll back above that point and
         the bar returns to the flow, seamlessly. Only the visible
         issue's bar can pin: bars inside hidden panels have no
         layout and are unpinned/skipped. If anything here fails,
         the bar simply stays sticky as before. */
      (function () {
        var navs = document.querySelectorAll('.secnav');
        if (!navs.length) { return; }
        var items = [];
        /* [95+ L2] 单个 nav 的 pin spacer：ensurePanel 水合新加载的期面板时复用；
           update() 遍历 items，含水合后新加入的项。 */
        function pinSecnav(nav) {
          if (!nav || !nav.parentNode) { return; }
          /* R2-O275: idempotent — hydration degrade/retry (O231)
             may call this again for the same nav; reuse the
             existing record instead of stacking a second spacer
             (which would double the pinned placeholder height). */
          for (var k = 0; k < items.length; k++) {
            if (items[k].nav === nav) {
              if (items[k].spacer && items[k].spacer.parentNode) { return; }
              items.splice(k, 1);
              break;
            }
          }
          var spacer = document.createElement('div');
          spacer.className = 'secnav-pin-spacer';
          spacer.setAttribute('aria-hidden', 'true');
          nav.parentNode.insertBefore(spacer, nav);
          items.push({ nav: nav, spacer: spacer, pinned: false, lastLeft: '', lastWidth: '' });
        }
        window.__pinSecnav = pinSecnav;
        /* R2-O150/O276: idempotent unregister for hydration
           rollback and future panel eviction (O149) — drop pin
           items owned by the panel AND restore the DOM to its
           pre-pin state (remove the spacer, clear the pinned
           class and inline left/width), so a retained/reused
           panel re-hydrates cleanly with no stale spacer. */
        window.__unpinSecnav = function (panel) {
          if (!panel || !panel.contains) { return; }
          items = items.filter(function (it) {
            if (!panel.contains(it.nav) && !panel.contains(it.spacer)) {
              return true;
            }
            if (it.spacer && it.spacer.parentNode) {
              it.spacer.parentNode.removeChild(it.spacer);
            }
            if (it.nav && it.nav.classList) {
              it.nav.classList.remove('pinned');
            }
            if (it.nav && it.nav.style) {
              it.nav.style.left = '';
              it.nav.style.width = '';
            }
            it.pinned = false;
            it.lastLeft = '';
            it.lastWidth = '';
            return false;
          });
        };
        for (var i = 0; i < navs.length; i++) {
          pinSecnav(navs[i]);
        }
        var cachedTabsH = 0;
        function refreshTabsH() {
          var v = window.getComputedStyle(document.documentElement).getPropertyValue('--tabs-h');
          var n = parseFloat(v);
          cachedTabsH = isNaN(n) ? 0 : n;
        }
        refreshTabsH();
        function update() {
          var tabsH = cachedTabsH;
          for (var i = 0; i < items.length; i++) {
            var it = items[i];
            if (it.spacer.getClientRects().length === 0) {
              if (it.pinned) {
                it.nav.classList.remove('pinned');
                it.nav.style.left = '';
                it.nav.style.width = '';
                it.spacer.style.height = '0px';
                it.pinned = false;
                it.lastLeft = '';
                it.lastWidth = '';
              }
              continue;
            }
            var rect = it.spacer.getBoundingClientRect();
            if (rect.top <= tabsH + 0.5) {
              if (!it.pinned) {
                var cs = window.getComputedStyle(it.nav);
                /* R2-O277 maintenance note: .secnav height/margins
                   are fixed in CSS (56px + 10/16px), so this
                   footprint is constant across resize/rotate and
                   needs no recompute. If .secnav ever becomes
                   auto-height, recompute on resize from the
                   pre-pin footprint — pinned-state offsetHeight
                   alone undercounts (margins are zeroed). */
                var h = it.nav.offsetHeight + (parseFloat(cs.marginTop) || 0) + (parseFloat(cs.marginBottom) || 0);
                it.spacer.style.height = h + 'px';
                it.nav.classList.add('pinned');
                it.pinned = true;
              }
              var leftPx = rect.left + 'px';
              var widthPx = rect.width + 'px';
              if (leftPx !== it.lastLeft) { it.nav.style.left = leftPx; it.lastLeft = leftPx; }
              if (widthPx !== it.lastWidth) { it.nav.style.width = widthPx; it.lastWidth = widthPx; }
            } else if (it.pinned) {
              it.nav.classList.remove('pinned');
              it.nav.style.left = '';
              it.nav.style.width = '';
              it.spacer.style.height = '0px';
              it.pinned = false;
              it.lastLeft = '';
              it.lastWidth = '';
            }
          }
        }
        var queued = false;
        window.addEventListener('scroll', function () {
          if (!queued) {
            queued = true;
            window.requestAnimationFrame(function () { queued = false; update(); });
          }
        }, { passive: true });
        window.addEventListener('resize', function () {
          refreshTabsH();
          update();
        });
        update();
      })();

      /* Issue-head back button (batch 1, 2026-12-01, X13): the
         always-visible "← 返回归档" head button is gone — it duplicated
         the bottom prev/next nav's 返回归档 and the archive tab. What
         stays is the origin-return button: a HIDDEN button in every
         issue head (latest included), shown only when the reader
         arrived from a collection / weekly review / anime / agent tab,
         relabelled by applyBackLabels() to "← 返回合集" etc. and wired
         to goBack() by the view switcher below. This guard runs before
         that switcher: it removes any top back button found in
         #view-latest's head (e.g. reintroduced by a future build's
         markup), plants the hidden origin button there, and plants
         one in every archived panel head that lacks it. The bottom
         返回归档 button in each issue's prev/next nav is removed from
         #view-latest too (2026-11-26: the newest issue is the
         landing page, so a 'back to archive' link under it reads
         as a stray); dated issues keep theirs. */
      (function () {
        var latestBox = document.getElementById('view-latest');
        if (latestBox) {
          var latestHead = latestBox.querySelector('.issue-head');
          var stray = latestHead ? latestHead.querySelector('.tab-btn.back-archive') : null;
          if (stray && stray.parentNode) { stray.parentNode.removeChild(stray); }
          if (latestHead) {
            var origBtn = document.createElement('button');
            origBtn.className = 'tab-btn back-archive latest-origin-back';
            origBtn.setAttribute('type', 'button');
            origBtn.textContent = '← 返回清赏雅集';
            origBtn.hidden = true;
            var latestTools = latestHead.querySelector('.issue-tools');
            if (latestTools) { latestHead.insertBefore(origBtn, latestTools); }
            else { latestHead.appendChild(origBtn); }
          }
          var latestNav = latestBox.querySelector('.issue-nav');
          var navBack = latestNav ? latestNav.querySelector('.issue-nav-btn.to-archive.back-archive') : null;
          if (navBack && navBack.parentNode) { navBack.parentNode.removeChild(navBack); }
        }
        var boxes = [];
        var panelBoxes = document.querySelectorAll('.issue-panel');
        for (var i = 0; i < panelBoxes.length; i++) { boxes.push(panelBoxes[i]); }
        /* [95+ L2] 归档面板头部的返回按钮：ensurePanel 水合新加载的期面板时复用；
           含 .tab-btn.back-archive 守卫，重复调用不重复种按钮。
           注意：view-latest 的特殊处理（latest-origin-back、删底部返回归档）
           只在首屏解析时跑一次，水合的面板一律是归档面板，不走那条分支。 */
        function plantBackButton(box) {
          var head = box.querySelector('.issue-head');
          if (!head || head.querySelector('.tab-btn.back-archive')) { return; }
          var btn = document.createElement('button');
          btn.className = 'tab-btn back-archive';
          btn.setAttribute('type', 'button');
          btn.textContent = '← 返回往期藏卷';
          var tools = head.querySelector('.issue-tools');
          if (tools) { head.insertBefore(btn, tools); }
          else { head.appendChild(btn); }
        }
        window.__plantBackButton = plantBackButton;
        for (var j = 0; j < boxes.length; j++) {
          plantBackButton(boxes[j]);
        }
      })();

      (function () {
        /* R2-O044/O008 shared helpers (app.js loads before search.js, so
           search parts can use these at interaction time; callers still
           guard with typeof / ternary fallbacks). */
        window.__scrollBehavior = window.__scrollBehavior || function () {
          return (window.matchMedia &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches) ? 'auto' : 'smooth';
        };
        /* R2-O008: a user-initiated navigation cancels any in-flight
           deep-link route; route-synthesised clicks set __routeDriving
           (part-21) and are exempt so the router cannot kill itself. */
        /* R2-O126: read-only navigation epoch. Every real user view
           switch (the __userNav funnels) bumps it; route/search
           synthesised clicks under __routeDriving are exempt so a
           driver cannot invalidate itself. Async continuations
           (search goTo) snapshot it after their own synchronous
           clicks and abandon if it moved meanwhile. */
        var navEpoch = 0;
        window.__getNavEpoch = window.__getNavEpoch || function () { return navEpoch; };
        window.__userNav = window.__userNav || function () {
          if (!window.__routeDriving) {
            navEpoch++;
            if (typeof window.__invalidateRoute === 'function') {
              window.__invalidateRoute();
            }
          }
        };
        /* R2-O040: move keyboard/reader focus to a jump target without
           disturbing the (possibly smooth) scroll. */
        window.__focusSection = window.__focusSection || function (el) {
          if (!el) { return; }
          if (!el.hasAttribute('tabindex')) { el.setAttribute('tabindex', '-1'); }
          try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); }
        };
        /* R2-O110: every part-05 fetch gets a hard timeout so a hung
           request cannot be reused forever via the inflight maps;
           aborting also interrupts a stalled body read. Without
           AbortController (very old engines) it degrades to fetch. */
        function fetchWithTimeout(url, options, timeoutMs) {
          var opts = {};
          if (options) { for (var k in options) { opts[k] = options[k]; } }
          if (typeof AbortController !== 'function') {
            return window.fetch(url, opts);
          }
          var ctrl = new AbortController();
          opts.signal = ctrl.signal;
          var timer = setTimeout(function () { ctrl.abort(); },
                                 timeoutMs || 15000);
          return window.fetch(url, opts).then(function (res) {
            /* R2-O235: keep the timer armed while the body is being
               consumed (a stalled text()/json() must still abort),
               but release it the moment the body settles instead of
               retaining timer + AbortController for the full 15s.
               Methods are bound to the original Response (illegal
               invocation otherwise); a body never read keeps the
               timer, which is the timeout doing its job. */
            ['text', 'json', 'arrayBuffer', 'blob'].forEach(function (m) {
              if (!res || typeof res[m] !== 'function') { return; }
              var orig = res[m].bind(res);
              try {
                res[m] = function () {
                  var pr;
                  try { pr = orig.apply(null, arguments); }
                  catch (e) { clearTimeout(timer); throw e; }
                  return Promise.resolve(pr).then(
                    function (v) { clearTimeout(timer); return v; },
                    function (e) { clearTimeout(timer); throw e; });
                };
              } catch (e) { /* read-only method: timer expiry stays a no-op */ }
            });
            return res;
          }, function (err) { clearTimeout(timer); throw err; });
        }
        window.__fetchWithTimeout = fetchWithTimeout;
        /* R2-O109: verify a fetched fragment against the sha256 in
           its same-build issues-manifest record. A missing/malformed
           record hash rejects (same contract as O118/O127: a formal
           build always carries one, so absence means a broken or
           stale manifest); only a missing SubtleCrypto/TextEncoder
           (file://, old engine) degrades, resolving 'unverified':
           the caller then inserts the fragment with every <script>
           and inline event handler stripped (R2-O146 scheme B), so
           unverified code never executes while the text stays
           readable offline. A mismatch or digest error resolves
           false and the caller treats it as a load failure (no
           caching, retry offered). Note the trust boundary: hash
           and fragment are same-origin, so this guards against
           build drift / version mismatch, not a compromised repo
           or server (both could be altered together). */
        function verifyFragmentHash(html, expected) {
          if (typeof expected !== 'string' || !/^[0-9a-f]{64}$/.test(expected)) {
            return Promise.resolve(false);
          }
          if (!window.crypto || !window.crypto.subtle ||
              typeof TextEncoder !== 'function') {
            return Promise.resolve('unverified'); /* R2-O146 */
          }
          return window.crypto.subtle.digest(
            'SHA-256', new TextEncoder().encode(html)
          ).then(function (buf) {
            var bytes = new Uint8Array(buf), hex = '';
            for (var i = 0; i < bytes.length; i++) {
              hex += ('0' + bytes[i].toString(16)).slice(-2);
            }
            return hex === expected;
          }).catch(function () { return false; }); /* R2-O109: digest error = untrusted */
        }
        window.__verifyFragmentHash = verifyFragmentHash; /* R2-O242: part-17 fallback shares the contract */
        /* R2-O146: build a fragment from fetched HTML. Verified
           fragments keep the executable path (createContextualFragment,
           or script re-creation where unavailable) so the 036
           calculator / breaking empty-state script run. Unverified
           fragments (no SubtleCrypto degrade) are parsed inertly and
           passed through a strict static-reading element/attribute
           whitelist (active/navigation elements dropped) before
           insertion. */
        function makeFragment(html, unverified) {
          if (unverified) {
            /* R2-O146 residual: strict static-reading whitelist.
               Dangerous/active elements are removed with contents;
               other non-whitelisted elements are unwrapped so text
               stays readable; on-event/style/srcdoc/formaction and
               non-whitelisted URL schemes are stripped. */
            /* R2-O307: null-prototype tables, so tags like
               'constructor' cannot hit Object.prototype. */
            var ALLOWED = Object.create(null);
            ('div span p a img section article aside header footer nav main ' +
             'figure figcaption table thead tbody tfoot tr td th caption ' +
             'ul ol li dl dt dd h1 h2 h3 h4 h5 h6 blockquote pre code ' +
             'em strong small sub sup br hr details summary time address ' +
             'cite q abbr mark i b u s').split(' ').forEach(function (t) {
              ALLOWED[t] = true;
            });
            var DROP = Object.create(null);
            ('script iframe object embed form meta base link style title ' +
             'noscript template frame frameset applet audio video source ' +
             'track canvas svg math input button select textarea label ' +
             'option optgroup fieldset legend output progress meter dialog')
              .split(' ').forEach(function (t) { DROP[t] = true; });
            var holder = document.createElement('div');
            holder.innerHTML = html; /* scripts inserted this way never run */
            var all = holder.querySelectorAll('*');
            for (var j = all.length - 1; j >= 0; j--) {
              var el = all[j], tag = el.tagName.toLowerCase();
              if (DROP[tag]) { el.remove(); continue; }
              if (!ALLOWED[tag]) {
                var parent = el.parentNode;
                if (parent) {
                  while (el.firstChild) parent.insertBefore(el.firstChild, el);
                  el.remove();
                }
                continue;
              }
              var attrs = el.attributes;
              for (var a = attrs.length - 1; a >= 0; a--) {
                var name = attrs[a].name.toLowerCase();
                var val = attrs[a].value.replace(/[\t\r\n]/g, '').trim().toLowerCase();
                var urlAttr = (name === 'href' || name === 'src' ||
                               name === 'action' || name === 'poster' ||
                               name === 'cite' || name === 'background' ||
                               name === 'data' || name === 'xlink:href');
                var scheme = /^([a-z][a-z0-9+.-]*):/.exec(val);
                if (name.indexOf('on') === 0 || name === 'style' ||
                    name === 'srcdoc' || name === 'formaction' ||
                    name === 'srcset' ||
                    (urlAttr && scheme &&
                     !/^(https?|mailto|tel)$/.test(scheme[1]) &&
                     !(scheme[1] === 'data' && val.indexOf('data:image/') === 0))) {
                  el.removeAttribute(attrs[a].name);
                }
              }
            }
            var fragU = document.createDocumentFragment();
            while (holder.firstChild) fragU.appendChild(holder.firstChild);
            return fragU;
          }
          if (document.createRange && document.createRange().createContextualFragment) {
            return document.createRange().createContextualFragment(html);
          }
          var tmp = document.createElement('div');
          tmp.innerHTML = html;
          /* O-552: innerHTML scripts don't run; re-create them so they do. */
          var dead = tmp.querySelectorAll('script');
          for (var si = 0; si < dead.length; si++) {
            var live = document.createElement('script');
            for (var ai = 0; ai < dead[si].attributes.length; ai++) { live.setAttribute(dead[si].attributes[ai].name, dead[si].attributes[ai].value); }
            live.textContent = dead[si].textContent;
            dead[si].parentNode.replaceChild(live, dead[si]);
          }
          var frag = document.createDocumentFragment();
          while (tmp.firstChild) { frag.appendChild(tmp.firstChild); }
          return frag;
        }
        window.__makeFragment = makeFragment; /* R2-O242: O146 whitelist strip for part-17 fallback */
        var tabLatest = document.getElementById('tab-latest');
        var tabArchive = document.getElementById('tab-archive');
        var viewLatest = document.getElementById('view-latest');
        var viewArchive = document.getElementById('view-archive');
        var panels = document.querySelectorAll('.issue-panel');

        /* [95+ L2] 藏全部视图：每次现取（静态 NodeList 会漏掉按需加载的新面板，
           见 pregen part-17 showMine 的同款修正）；连 extras 视图一起藏——
           深链/搜索结果从 extras 标签页进期数时，旧 hideAll 会漏藏 extras，
           导致两个面板同时可见。 */
        function hideAll() {
          var all = document.querySelectorAll('main.wrap > [role="tabpanel"]');
          for (var i = 0; i < all.length; i++) { all[i].hidden = true; }
        }
        function setTabs(latestActive) {
          tabLatest.setAttribute('aria-selected', latestActive ? 'true' : 'false');
          tabArchive.setAttribute('aria-selected', latestActive ? 'false' : 'true');
        }
        /* Scroll memory 2026-11-17 (additive): remember each view's scroll
           position; returning to a view restores it, first visit goes to
           top. Shared on window so the collections/breaking scripts use
           the same map. The landing view is view-latest (a #date deep
           link re-keys it via showIssue on load). */
        window.__scrollMemory = window.__scrollMemory || {};
        window.__scrollView = window.__scrollView || 'view-latest';
        window.rememberScroll = function () {
          if (window.__scrollView) { window.__scrollMemory[window.__scrollView] = window.scrollY; }
        };
        /* R2-O234: monotonic settle sequence (closure, not per-call):
           an A->B->A same-frame navigation re-matches the view name,
           so the view guard alone lets a stale rAF repaint an old
           position; the captured sequence must still be latest. */
        var settleSeq = 0;
        window.settleScroll = function (key) {
          var seq = ++settleSeq;
          window.__scrollView = key;
          /* R2-O237: consume only a skip bound to the current nav
             epoch; a stale skip (its switch failed, then the user
             navigated) is dropped and restore proceeds. Legacy
             boolean true still skips. */
          var _skip = window.__skipNextSettleScroll;
          if (_skip) {
            window.__skipNextSettleScroll = false;
            var _skipEpoch = (typeof _skip === 'object') ? _skip.epoch : undefined;
            if (_skipEpoch === undefined ||
                typeof window.__getNavEpoch !== 'function' ||
                _skipEpoch === window.__getNavEpoch()) { return; }
          }
          /* [95+ fix B10/C19/H53/H54/H57] 恢复本视图上次离开时的滚动位置；
             首次进入（无记忆）仍回顶。rememberScroll 在每次切走前已记下
             旧视图的 scrollY；回退/前进（popstate）与点按走同一路径。
             注意：history.scrollRestoration 保持 'auto'（模板 head），
             浏览器在 popstate 后恢复的是 pushState 时存下的位置——
             入口创建时页面已在顶部，故存值恒为 0；本函数在 popstate
             处理中同步执行、随后用一帧后重涂把它盖回去（见下），
             两者不打架；bfcache（pageshow persisted）不走这里，
             仍由浏览器恢复（part-07 / 模板 head 的守卫不变）。 */
          var mem = window.__scrollMemory || {};
          var y = (typeof mem[key] === 'number') ? mem[key] : 0;
          /* D037-18: browser back/forward restores that entry's own
             position, not the view's latest. */
          var pend = window.__pendingEntryScroll;
          if (pend && pend.view === key && typeof pend.y === 'number') {
            y = pend.y; window.__pendingEntryScroll = null;
          }
          function apply() {
            try { window.scrollTo({ top: y, left: 0, behavior: 'instant' }); }
            catch (e) { window.scrollTo(0, y); }
          }
          apply();
          /* popstate 后浏览器的 'auto' 恢复若在 handler 之后才落下，
             会把刚恢复的位置顶回 0；下一帧再涂一次，确保我方恢复胜出。
             非 popstate 的点按路径下浏览器不做恢复，重涂同值，无闪烁。 */
          if (y !== 0) {
            window.requestAnimationFrame(function () {
              if (seq !== settleSeq) { return; } /* R2-O234: superseded settle */
              if (window.__scrollView !== key) { return; } /* R2-O013: view changed since */
              apply();
            });
          }
        };

        /* ---------- [95+ L2] 期面板加载状态 ---------- */
        /* 运行时创建的状态条（#issue-load-status，role=status），插在 .tabs 之后；
           加载中（200ms 后才显示，缓存命中不闪）与加载失败（含重试按钮）共用。
           不复用 #stale-banner：part-16 每分钟会把它重新隐藏。 */
        var loadStatusEl = null;
        var loadStatusTimer = null;
        function getLoadStatusEl() {
          if (loadStatusEl) { return loadStatusEl; }
          var el = document.createElement('div');
          el.id = 'issue-load-status';
          el.setAttribute('role', 'status');
          el.hidden = true;
          el.style.cssText = 'text-align:center;padding:10px 16px;font-size:14px;';
          var tabs = document.querySelector('.tabs');
          if (tabs && tabs.parentNode) { tabs.parentNode.insertBefore(el, tabs.nextSibling); }
          else if (document.body) { document.body.insertBefore(el, document.body.firstChild); }
          loadStatusEl = el;
          return el;
        }
        function showLoadStatus(kind, text, retry) {
          var el = getLoadStatusEl();
          el.hidden = false;
          el.textContent = '';
          if (kind === 'error') { el.setAttribute('data-load-error', ''); }
          else { el.removeAttribute('data-load-error'); }
          var span = document.createElement('span');
          span.textContent = text;
          el.appendChild(span);
          if (kind === 'error' && retry) {
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.textContent = '重试';
            btn.style.marginLeft = '12px';
            btn.addEventListener('click', function () {
              /* [95+ P3-I1] 重试参数泛化：函数直接调（号外/关于走 ensureExtra），
                 字符串仍按旧口径调 showIssue（期数调用兼容不变）。 */
              if (typeof retry === 'function') { retry(); }
              else { showIssue(retry); }
            });
            el.appendChild(btn);
          }
        }
        function hideLoadStatus(tok) {
          if (tok !== undefined && tok !== navToken) { return; }
          if (loadStatusTimer) { clearTimeout(loadStatusTimer); loadStatusTimer = null; }
          if (loadStatusEl) { loadStatusEl.hidden = true; loadStatusEl.removeAttribute('data-load-error'); }
        }
        /* [95+ L2] 供 part-09 goTo 的失败提示复用同一条状态条。 */
        window.__showLoadStatus = showLoadStatus;
        function showLoadingSoon(text) {
          /* [95+ P3-I1] 参数改为完整加载文案（期数调用方拼 '正在加载 <date> 的简报…'，
             号外/关于调用方拼设计 §4 文案）；200ms 规则与令牌作废逻辑不变。 */
          if (loadStatusTimer) { clearTimeout(loadStatusTimer); }
          var tok = navToken;
          loadStatusTimer = setTimeout(function () {
            loadStatusTimer = null;
            if (tok !== navToken) { return; }
            showLoadStatus('loading', text);
          }, 200);
        }
        /* [95+ P3-I1] 供 part-17 extras 异步切换复用同一条状态条与令牌：
           __showLoadingSoon（200ms 延迟显示）、__hideLoadStatus（带令牌守卫）。 */
        window.__showLoadingSoon = showLoadingSoon;
        window.__hideLoadStatus = hideLoadStatus;
        /* R2-O231/O232: a panel already in the DOM whose (re)hydration
           threw or hit coreMissing/extraMissing is returned readable
           but unhydrated and uncached; surface that instead of
           silently succeeding. The bar sits at the panel top with an
           in-place retry that re-runs hydration; success removes it
           (hydration itself writes the cache). Monolith panels are
           hydrated at parse time and never carry the attribute, so
           they are exempt. data-hydrated value is '1' site-wide. */
        function showHydrateDegraded(panel, retry) {
          if (!panel || window.__MONOLITH_MODE__) { return; }
          var bar = null;
          for (var i = 0; i < panel.children.length; i++) {
            if (panel.children[i].className === 'hydrate-degraded-bar') {
              bar = panel.children[i]; break;
            }
          }
          if (panel.getAttribute('data-hydrated')) {
            if (bar) { bar.remove(); }
            return;
          }
          if (bar) { return; }
          bar = document.createElement('div');
          bar.className = 'hydrate-degraded-bar';
          bar.setAttribute('role', 'status');
          bar.style.cssText = 'text-align:center;padding:10px 16px;font-size:14px;';
          var span = document.createElement('span');
          span.textContent = '正文已就绪，部分交互功能暂未完成初始化。';
          bar.appendChild(span);
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.textContent = '重试初始化';
          btn.style.marginLeft = '12px';
          btn.addEventListener('click', function () {
            try { retry(); } catch (e) { /* stay degraded, bar remains */ }
            if (panel.getAttribute('data-hydrated')) { bar.remove(); }
          });
          bar.appendChild(btn);
          panel.insertBefore(bar, panel.firstChild);
        }
        window.__showHydrateDegraded = showHydrateDegraded;

        /* ---------- [95+ L2] manifest 共享读取 ---------- */
        /* APP_T04_GUARD 已在 app.js 末尾把首屏校验请求存进 window.__MANIFEST_PROMISE__；
           这里复用它（同一页面只发一次请求）；若守护未建（如 file://、monolith），
           按需自建；monolith 下直接用内联 __INLINE_MANIFEST__。
           解析期调用（初始深链）时 guard 尚未执行：推迟一个微任务再读，
           微任务执行时同一脚本的同步执行已完成、guard 一定已创建，
           避免自建与 guard 各发一次请求；guard 因条件未创建时再走自建分支。 */
        function getManifest() {
          if (window.__MONOLITH_MODE__ && window.__INLINE_MANIFEST__) {
            return Promise.resolve(window.__INLINE_MANIFEST__);
          }
          if (window.__VERIFIED_MANIFEST__) return Promise.resolve(window.__VERIFIED_MANIFEST__);
          if (window.__MANIFEST_PROMISE__) return window.__MANIFEST_PROMISE__;
          if (window.location.protocol === 'file:' || typeof window.fetch !== 'function') {
            return Promise.resolve(null);
          }
          return Promise.resolve().then(function () {
            if (window.__VERIFIED_MANIFEST__) return window.__VERIFIED_MANIFEST__;
            if (window.__MANIFEST_PROMISE__) return window.__MANIFEST_PROMISE__;
            if (window.location.protocol === 'file:' || typeof window.fetch !== 'function') {
              return null;
            }
            var metaEl = document.querySelector('meta[name="build-version"]');
            var v = metaEl ? metaEl.getAttribute('content') : (window.__BUILD_VERSION__ || '');
            window.__MANIFEST_PROMISE__ = fetchWithTimeout('./data/issues-manifest.json?v=' + encodeURIComponent(v), {cache:'no-store'}, 15000)
              .then(function (res) { if (!res.ok) throw new Error('HTTP ' + res.status); return res.json(); })
              .then(function (m) {
                if (!m || typeof m.buildVersion !== 'string' || !v || m.buildVersion !== v) { /* R2-O109: missing version rejects, never verified */
                  window.__MANIFEST_PROMISE__ = null;
                  window.__MANIFEST_DEGRADED__ = true;
                  return null;
                }
                window.__VERIFIED_MANIFEST__ = m; window.__MANIFEST_DEGRADED__ = false;
                return m;
              })
              .catch(function () { window.__MANIFEST_PROMISE__ = null; return null; }); /* O-549 retryable */
            return window.__MANIFEST_PROMISE__;
          });
        }

        window.__getIssuesManifest = getManifest; /* R2-O242: part-17 fallback reads the same manifest */

        /* ---------- [95+ L2] 按需加载：ensurePanel + hydrateIssue ---------- */
        /* R2-O149 (architecture candidate, no cap yet): panelCache
           grows with every issue read. Revisit with an LRU cap when
           published issues reach 100 or continuous reading shows a
           >50ms main-thread long task; eviction must reuse the
           R2-O150 unregisterPanel contract below. */
        var panelCache = {};
        var panelInflight = {};
        function panelRecord(manifest, date) {
          if (!manifest || !manifest.issues) return null;
          for (var i = 0; i < manifest.issues.length; i++) {
            if (manifest.issues[i].date === date) return manifest.issues[i];
          }
          return null;
        }
        /* 新面板按日期顺序插入：日期升序、view-latest 保持最后；extras 面板不受影响。 */
        function insertPanelInOrder(panel) {
          var wrap = document.querySelector('main.wrap');
          if (!wrap) { document.body.appendChild(panel); return; }
          var m = panel.id.match(/^view-(\d{4}-\d{2}-\d{2})$/);
          var ds = m ? m[1] : '';
          var siblings = wrap.querySelectorAll(':scope > [role="tabpanel"]');
          for (var i = 0; i < siblings.length; i++) {
            var s = siblings[i];
            if (s.id === 'view-latest') { wrap.insertBefore(panel, s); return; }
            var sm = s.id.match(/^view-(\d{4}-\d{2}-\d{2})$/);
            if (sm && ds && sm[1] > ds) { wrap.insertBefore(panel, s); return; }
          }
          wrap.appendChild(panel);
        }
        function hydrateIssue(panel) {
          if (!panel || panel.getAttribute('data-hydrated')) return;
          var ds = panel.id === 'view-latest'
            ? latestDate
            : (panel.id.match(/^view-(\d{4}-\d{2}-\d{2})$/) || [])[1] || '';
          /* §5.3 顺序 a–p：与首屏解析时各 part 的执行顺序一致。 */
          var nav = panel.querySelector('.secnav');
          if (typeof window.__groupPanel === 'function') window.__groupPanel(panel); // a part-01
          if (nav && typeof window.__wrapSecnav === 'function') window.__wrapSecnav(nav); // b part-02
          if (nav && typeof window.__registerTocWrap === 'function') { // b2 part-11 补注册
            var tw = nav.querySelector('.toc-wrap');
            if (tw) window.__registerTocWrap(tw);
          }
          if (nav && typeof window.__pinSecnav === 'function') window.__pinSecnav(nav); // c part-03
          if (nav && typeof window.__bindSecnav === 'function') window.__bindSecnav(nav); // d part-06
          if (typeof window.__reorderPanel === 'function') window.__reorderPanel(panel); // e part-21
          if (typeof window.__enhancePanel === 'function') window.__enhancePanel(panel); // f part-21 scannability
          if (typeof window.__injectPanelHints === 'function') window.__injectPanelHints(panel); // f part-21 hints
          if (typeof window.__renderPanelMoon === 'function') window.__renderPanelMoon(panel); // f part-21 moon
          if (typeof window.__plantBackButton === 'function') window.__plantBackButton(panel); // g part-04
          if (typeof window.__wirePanelButtons === 'function') window.__wirePanelButtons(panel); // h part-05
          if (typeof window.__wireCopyButtons === 'function') window.__wireCopyButtons(panel); // i part-08
          if (typeof window.__wireShareButtons === 'function') window.__wireShareButtons(panel); // i part-10
          if (typeof window.__linkifyPanel === 'function') window.__linkifyPanel(panel); // j part-12
          if (typeof window.__fixPanel === 'function') window.__fixPanel(panel, ds); // k part-15
          if (nav && typeof window.__registerSecnavStrip === 'function') { // l part-19
            var strip = nav.querySelector('.secnav-scroll');
            if (strip) window.__registerSecnavStrip(strip);
          }
          if (typeof window.__hydrateWeatherPanel === 'function') window.__hydrateWeatherPanel(panel); // m part-22
          if (typeof window.__hydrateAudioPanel === 'function') window.__hydrateAudioPanel(panel, ds); // m2 part-23
          if (typeof window.refreshSecnavSpy === 'function') window.refreshSecnavSpy(); // n
          if (window.__mintShell && typeof window.__mintShell.rebuild === 'function') window.__mintShell.rebuild(); // n
          if (typeof window.__part13ObservePanel === 'function') window.__part13ObservePanel(panel); // o fmo
          if (typeof window.__part21ObservePanel === 'function') window.__part21ObservePanel(panel); // o mo/moChild
          if (typeof window.__part17ObservePanel === 'function') window.__part17ObservePanel(panel); // o part-17 mo
          var coreMissing = ['__groupPanel','__reorderPanel','__linkifyPanel','__fixPanel','__hydrateWeatherPanel']
            .some(function (k) { return typeof window[k] !== 'function'; });
          if (!coreMissing) { panel.setAttribute('data-hydrated', '1'); } /* O-555 */
          /* R2-O111: an unhydrated panel must not enter the success
             cache, or later hits bypass re-hydration forever. */
          if (ds && !coreMissing) { panelCache[ds] = panel; }
          applyBackLabels(); /* R2-O011: newly planted back button inherits origin label */
        }
        /* 同一日期只加载一份：内存缓存＋在途 Promise 去重；view-latest 与
           view-YYYY-MM-DD 互斥（最新日期永远走 view-latest，不取期文件）。
           失败时解析为 null（永不 reject，避免未处理 rejection 进 console）。 */
        function ensurePanel(date) {
          if (!date) return Promise.resolve(null);
          if (date === latestDate) return Promise.resolve(viewLatest);
          if (panelCache[date]) {
            var cached = panelCache[date];
            if (cached.isConnected && cached.dataset.hydrated === '1') {
              return Promise.resolve(cached);
            }
            delete panelCache[date]; /* R2-O111: evict unhealthy cache */
          }
          var existing = document.getElementById('view-' + date);
          if (existing) {
            if (!window.__MONOLITH_MODE__ && !existing.getAttribute('data-hydrated')) {
              try { hydrateIssue(existing); } catch (e) { /* 已在 DOM 里的面板：水合失败仍返回面板本身 */ }
            }
            return Promise.resolve(existing);
          }
          if (panelInflight[date]) return panelInflight[date];
          if (window.__MONOLITH_MODE__) return Promise.resolve(null);
          var p = getManifest().then(function (manifest) {
            var rec = panelRecord(manifest, date);
            if (!rec || !rec.sourcePath) return null;
            var ver5 = (manifest && manifest.buildVersion) ? ('?v=' + encodeURIComponent(manifest.buildVersion)) : '';
            return fetchWithTimeout('./' + rec.sourcePath + ver5, null, 15000).then(function (res) { /* O-550 */
              if (!res.ok) throw new Error('HTTP ' + res.status);
              return res.text();
            }).then(function (html) {
              return verifyFragmentHash(html, rec.sha256).then(function (ok) {
                if (!ok) throw new Error('fragment version mismatch');
                return { html: html, unverified: ok === 'unverified' };
              });
            }).then(function (loaded) {
              var dup = document.getElementById('view-' + date);
              if (dup) {
                /* R2-O231: dup path also attempts (re)hydration. */
                if (!window.__MONOLITH_MODE__ && !dup.getAttribute('data-hydrated')) {
                  try { hydrateIssue(dup); } catch (e) { /* readable, degraded bar on show */ }
                }
                return dup;
              }
              /* 已验证片段行内 <script> 随插入执行（减脂计算器靠此）；
                 未验证降级片段剥离脚本后插入（R2-O146）。 */
              var frag = makeFragment(loaded.html, loaded.unverified);
              var panel = frag.querySelector ? frag.querySelector('#view-' + date) : frag.firstElementChild;
              if (!panel) return null;
              panel.hidden = true;
              insertPanelInOrder(panel);
              try {
                hydrateIssue(panel);
              } catch (e) {
                unregisterPanel(panel); /* R2-O150 */
                panel.remove(); /* 水合失败：撤掉半成品面板，下次重试从干净状态重来 */
                throw e;
              }
              return panel;
            });
          }).catch(function () { return null; });
          panelInflight[date] = p;
          p.then(function () { delete panelInflight[date]; }, function () { delete panelInflight[date]; });
          return p;
        }
        window.__ensureIssuePanel = ensurePanel;

        /* ---------- [95+ P3-I1] 按需加载 extras：ensureExtra + hydrateExtra ----------
           与 ensurePanel 同构（manifest 查源路径 → fetch → createContextualFragment
           插入 → 水合 → 缓存），只认 'breaking' | 'about' 两个 key，永不 reject。
           占位 div 由片段根原位 replaceWith（位置由壳保证，不用日期排序）。
           file:// 下默认走失败路径（与期数一致）：getManifest() 返回 null → null，
           不做 data-lazy-src 兜底（设计 §8 待定项 5，默认口径）。 */
        var extraCache = {};
        var extraInflight = {};
        /* R2-O150: single unregister contract for hydration
           rollback and future O149 eviction — every long-lived
           registry/observer a panel joined during hydration is
           released before the node leaves the DOM. Each hook is
           idempotent and isolated so one failure cannot mask the
           original hydration error or skip the rest. */
        function unregisterPanel(panel) {
          if (!panel) { return; }
          ['__unregisterTocWrap', '__unpinSecnav', '__unbindSecnav',
           '__unregisterSecnavStrip', '__part13UnobservePanel',
           '__part21UnobservePanel', '__part17UnobservePanel']
            .forEach(function (k) {
              if (typeof window[k] === 'function') {
                try { window[k](panel); } catch (e) { /* keep releasing */ }
              }
            });
          for (var ds in panelCache) {
            if (panelCache[ds] === panel) { delete panelCache[ds]; }
          }
          for (var key in extraCache) {
            if (extraCache[key] === panel) { delete extraCache[key]; }
          }
        }
        window.__unregisterPanel = unregisterPanel;
        function extraRecord(manifest, key) {
          if (!manifest || !manifest.extras) return null;
          for (var i = 0; i < manifest.extras.length; i++) {
            if (manifest.extras[i].moduleId === key) return manifest.extras[i];
          }
          return null;
        }
        function hydrateExtra(panel, key) {
          if (!panel || panel.getAttribute('data-hydrated')) return;
          if (key === 'breaking') {
            if (typeof window.__wireBreakingPanel === 'function') window.__wireBreakingPanel(panel);
            /* 目录轨/history 观察：面板本身（hidden 变化；与 hydrateIssue 的 o 步
               同款——否则号外↔关于直切时 rail/hash 不刷新，见实现报告 §待定项外记）＋
               #breaking-detail 与各 .brk-item（#breaking ↔ #brk-<id> 同步）。 */
            if (typeof window.__part21ObservePanel === 'function') window.__part21ObservePanel(panel);
            if (typeof window.__part21ObserveBreaking === 'function') window.__part21ObserveBreaking(panel);
          } else if (key === 'about') {
            if (typeof window.__wireAboutGallery === 'function') window.__wireAboutGallery(panel);
            if (typeof window.__wireAboutBirthdays === 'function') window.__wireAboutBirthdays(panel);
            if (typeof window.__part21ObservePanel === 'function') window.__part21ObservePanel(panel);
          }
          if (typeof window.refreshSecnavSpy === 'function') window.refreshSecnavSpy();
          if (window.__mintShell && typeof window.__mintShell.rebuild === 'function') window.__mintShell.rebuild();
          /* R2-O233: birthdays is core for about (visible ages, the
             static placeholder would otherwise stick forever via the
             success cache); observe hooks stay enhancement-layer. */
          var extraMissing = key === 'breaking'
            ? typeof window.__wireBreakingPanel !== 'function'
            : (typeof window.__wireAboutGallery !== 'function' ||
               typeof window.__wireAboutBirthdays !== 'function');
          if (!extraMissing) { panel.setAttribute('data-hydrated', '1'); } /* O-555 */
          if (!extraMissing) { extraCache[key] = panel; } /* R2-O111 */
        }
        window.__hydrateExtraPanel = hydrateExtra;
        function ensureExtra(key) {
          if (key !== 'breaking' && key !== 'about') return Promise.resolve(null);
          if (extraCache[key]) {
            var cachedExtra = extraCache[key];
            if (cachedExtra.isConnected &&
                cachedExtra.dataset.hydrated === '1') {
              return Promise.resolve(cachedExtra);
            }
            delete extraCache[key]; /* R2-O111: evict unhealthy cache */
          }
          var existing = document.getElementById('view-' + key);
          if (existing && !existing.hasAttribute('data-lazy-src')) {
            /* 面板已在 DOM 里（monolith 内联，或 split-static 拆分前内联）：
               直接返回现存面板；非 monolith 下未水合过则补水合（失败仍返回面板本身，
               与 ensurePanel 的已在 DOM 分支一致）。 */
            if (!window.__MONOLITH_MODE__ && !existing.getAttribute('data-hydrated')) {
              try { hydrateExtra(existing, key); } catch (e) { /* 已在 DOM 里的面板：水合失败仍返回面板本身 */ }
            }
            return Promise.resolve(existing);
          }
          if (extraInflight[key]) return extraInflight[key];
          if (window.__MONOLITH_MODE__) return Promise.resolve(null);
          var p = getManifest().then(function (manifest) {
            var rec = extraRecord(manifest, key);
            if (!rec || !rec.sourcePath) return null;
            var ver = (manifest && manifest.buildVersion) ? ('?v=' + encodeURIComponent(manifest.buildVersion)) : '';
            return fetchWithTimeout('./' + rec.sourcePath + ver, null, 15000).then(function (res) {
              if (!res.ok) throw new Error('HTTP ' + res.status);
              return res.text();
            }).then(function (html) {
              return verifyFragmentHash(html, rec.sha256).then(function (ok) {
                if (!ok) throw new Error('fragment version mismatch');
                return { html: html, unverified: ok === 'unverified' };
              });
            }).then(function (loaded) {
              var dup = document.getElementById('view-' + key);
              if (dup && !dup.hasAttribute('data-lazy-src')) {
                /* R2-O232: dup path also attempts (re)hydration. */
                if (!window.__MONOLITH_MODE__ && !dup.getAttribute('data-hydrated')) {
                  try { hydrateExtra(dup, key); } catch (e) { /* readable, degraded bar on show */ }
                }
                return dup;
              }
              /* 已验证片段行内 <script> 随插入执行（breaking 空状态
                 脚本靠此）；未验证降级剥离脚本（R2-O146）。 */
              var frag = makeFragment(loaded.html, loaded.unverified);
              var panel = frag.querySelector ? frag.querySelector('#view-' + key) : frag.firstElementChild;
              if (!panel) return null;
              panel.hidden = true;
              /* 占位 div 原位替换；记下父节点与下一兄弟，供水合失败时原位恢复占位。 */
              var placeholder = document.getElementById('view-' + key);
              var phParent = placeholder ? placeholder.parentNode : null;
              var phNext = placeholder ? placeholder.nextSibling : null;
              var lazySrc = placeholder ? placeholder.getAttribute('data-lazy-src') : null;
              if (placeholder) { placeholder.replaceWith(panel); }
              else {
                var wrap = document.querySelector('main.wrap');
                if (wrap) { wrap.appendChild(panel); } else { document.body.appendChild(panel); }
              }
              try {
                hydrateExtra(panel, key);
              } catch (e) {
                unregisterPanel(panel); /* R2-O150 */
                panel.remove(); /* 水合失败：撤掉半成品面板，下次重试从干净状态重来 */
                if (phParent) {
                  var ph = document.createElement('div');
                  ph.id = 'view-' + key;
                  ph.setAttribute('role', 'tabpanel');
                  ph.setAttribute('aria-labelledby', 'tab-' + key);
                  ph.hidden = true;
                  if (lazySrc) { ph.setAttribute('data-lazy-src', lazySrc); }
                  phParent.insertBefore(ph, phNext);
                }
                throw e;
              }
              return panel;
            });
          }).catch(function () { return null; });
          extraInflight[key] = p;
          p.then(function () { delete extraInflight[key]; }, function () { delete extraInflight[key]; });
          return p;
        }
        window.__ensureExtraPanel = ensureExtra;

        var latestDateBtn = viewLatest ? viewLatest.querySelector('.copy-link-btn[data-copy-date]') : null;
        var archFirst = document.querySelector('.arch-item[data-open-date]');
        var latestDate = latestDateBtn ? latestDateBtn.getAttribute('data-copy-date')
          : (archFirst ? archFirst.getAttribute('data-open-date') : ''); /* O-559 no hardcode */
        /* [95+ L2] 导航令牌：加载期间锁住重复路由。每次视图切换（最新/归档/期数/
           extras 标签页）都递增；在途的异步 showIssue 回来时若令牌已变，说明
           用户已去了别处，本次切换直接作废，不再改 hidden。 */
        var navToken = 0;
        window.__bumpNavToken = function () { navToken++; };
        /* [95+ P3-I1] 读当前令牌，供 part-17 extras 异步切换完成时判 stale。 */
        window.__getNavToken = function () { return navToken; };
        function showLatest(fromOrigin) {
          if (typeof window.__userNav === 'function') { window.__userNav(); }
          hideLoadStatus(); /* R2-O010: abandon any stale loading/error bar */
          navToken++;
          if (!fromOrigin) {
            issueOrigin = 'archive';
            applyBackLabels();
          }
          rememberScroll();
          hideAll(); viewLatest.hidden = false; setTabs(true);
          settleScroll('view-latest');
        }
        function showArchive() {
          if (typeof window.__userNav === 'function') { window.__userNav(); }
          hideLoadStatus(); /* R2-O010 */
          navToken++;
          rememberScroll();
          hideAll(); viewArchive.hidden = false; setTabs(false);
          settleScroll('view-archive');
        }
        /* [95+ L2] 异步化：先 await ensurePanel 再改 hidden；返回 Promise<面板|null>。
           同一日期只加载一份（ensurePanel 内去重）；view-latest 与 view-YYYY-MM-DD 互斥。 */
        function showIssue(date) {
          if (typeof window.__userNav === 'function') { window.__userNav(); }
          hideLoadStatus(); /* R2-O010: clear old bar before (re)loading */
          navToken++;
          var tok = navToken;
          if (date === latestDate) { showLatest(issueOrigin !== 'archive'); return Promise.resolve(viewLatest); }
          var p = document.getElementById('view-' + date);
          if (p && p.getAttribute('data-hydrated')) {
            rememberScroll();
            hideAll(); p.hidden = false; setTabs(false);
            settleScroll('view-' + date);
            return Promise.resolve(p);
          }
          showLoadingSoon('正在加载 ' + date + ' 的简报…');
          return ensurePanel(date).then(function (panel) {
            hideLoadStatus(tok);
            if (tok !== navToken) { return null; }
            if (!panel) {
              /* 未知日期（不在 manifest 里）：沿用旧行为回归档；
                 已知日期但取文件失败：留原视图，状态条给重试。 */
              var m = window.__VERIFIED_MANIFEST__;
              var known = !!document.querySelector('.arch-item[data-open-date="' + date + '"]') ||
                !!(m && m.issues && m.issues.some(function (it) { return it.date === date; }));
              if (known) {
                window.__skipNextSettleScroll = false; /* R2-O237: no settle coming */
                showLoadStatus('error', '加载失败：' + date + ' 的简报无法加载，请重试。', date);
              } else {
                /* Internal continuation, not fresh user navigation: do not
                   invalidate a route that started after this load (R2-O008). */
                var _prevDriving = window.__routeDriving;
                window.__routeDriving = true;
                try { showArchive(); } finally { window.__routeDriving = _prevDriving; }
                showLoadStatus('error', '未找到 ' + date + ' 的简报，已回到往期藏卷。'); /* O-565 */
              }
              return null;
            }
            rememberScroll();
            hideAll(); panel.hidden = false; setTabs(false);
            showHydrateDegraded(panel, function () { hydrateIssue(panel); }); /* R2-O231 */
            settleScroll('view-' + date);
            return panel;
          });
        }
        window.__showIssue = showIssue;
        tabLatest.addEventListener('click', function () { showLatest(false); });
        tabArchive.addEventListener('click', showArchive);

        /* Keyboard navigation on the tab list (batch 1, 2026-12-01, O3):
           ArrowRight/ArrowLeft move focus and activate the next/previous
           tab (wrapping), Home/End jump to the first/last tab. */
        (function () {
          var tabOrder = ['tab-latest', 'tab-breaking', 'tab-weekly', 'tab-archive', 'tab-collections', 'tab-anime', 'tab-agent', 'tab-about'];
          var tablist = document.querySelector('.tabs-scroll[role="tablist"]');
          if (!tablist) { return; }
          /* R2-O131: roving tabindex, single sync point. aria-selected is set
             from several places (part-05 setTabs, part-17 view
             switches, history restore); observing it keeps the
             selected tab the sole Tab entry and rolls back with
             any aria-selected rollback. Fallback: first tab. */
          function syncTabIndex() {
            var tabs = tablist.querySelectorAll('[role="tab"]');
            var any = false;
            for (var i = 0; i < tabs.length; i++) {
              var sel = tabs[i].getAttribute('aria-selected') === 'true';
              if (sel) { any = true; }
              tabs[i].tabIndex = sel ? 0 : -1;
            }
            if (!any && tabs.length) { tabs[0].tabIndex = 0; }
          }
          syncTabIndex();
          if (typeof MutationObserver !== 'undefined') {
            new MutationObserver(syncTabIndex).observe(tablist, {
              subtree: true, attributes: true, attributeFilter: ['aria-selected']
            });
          }
          tablist.addEventListener('keydown', function (e) {
            var cur = document.activeElement;
            if (!cur || cur.getAttribute('role') !== 'tab') { return; }
            var idx = tabOrder.indexOf(cur.id);
            if (idx === -1) { return; }
            var next = -1;
            if (e.key === 'ArrowRight') { next = (idx + 1) % tabOrder.length; }
            else if (e.key === 'ArrowLeft') { next = (idx - 1 + tabOrder.length) % tabOrder.length; }
            else if (e.key === 'Home') { next = 0; }
            else if (e.key === 'End') { next = tabOrder.length - 1; }
            else { return; }
            e.preventDefault();
            var el = document.getElementById(tabOrder[next]);
            if (el) { el.focus(); el.click(); }
          });
        })();

        var archItems = document.querySelectorAll('.arch-item');
        for (var i = 0; i < archItems.length; i++) {
          archItems[i].addEventListener('click', function () {
            if (window.__originNavFlag) {
              window.__originNavFlag = false; /* this click IS the collections / weekly entry's own navigation */
            } else if (window.__routeDriving) {
              /* R2-O114: route restore (openDate) already restored the
                 origin from this history entry's state; do not reset. */
            } else {
              issueOrigin = 'archive';
              applyBackLabels();
            }
            showIssue(this.getAttribute('data-open-date'));
          });
        }
        /* Ensure every archived issue panel has a top 「← 返回往期归档」 button inside .issue-head,
           and #view-latest has a hidden origin-back button for returning to collections/anime/agent/weekly. */
        (function () {
          for (var p = 0; p < panels.length; p++) {
            var head = panels[p].querySelector('.issue-head');
            if (head && !head.querySelector('.tab-btn.back-archive')) {
              var b = document.createElement('button');
              b.type = 'button';
              b.className = 'tab-btn back-archive';
              b.textContent = '← 返回往期藏卷';
              head.appendChild(b);
            }
          }
          if (viewLatest) {
            var lhead = viewLatest.querySelector('.issue-head');
            if (lhead && !lhead.querySelector('.tab-btn.back-archive')) {
              var lb = document.createElement('button');
              lb.type = 'button';
              lb.className = 'tab-btn back-archive latest-origin-back';
              lb.hidden = true;
              lb.textContent = '← 返回往期藏卷';
              lhead.appendChild(lb);
            }
          }
        })();
        var issueOrigin = 'archive';
        var backLabels = { archive: '← 返回往期藏卷', collections: '← 返回清赏雅集', weekly: '← 返回七日回望', anime: '← 返回番影留帧', agent: '← 返回 Agent 课札' };
        function applyBackLabels() {
          var tops = document.querySelectorAll('.tab-btn.back-archive');
          for (var b = 0; b < tops.length; b++) {
            tops[b].textContent = backLabels[issueOrigin];
            if (tops[b].classList.contains('latest-origin-back')) {
              tops[b].hidden = (issueOrigin === 'archive');
            }
          }
        }
        window.__setIssueOrigin = function (src) {
          issueOrigin = (src === 'collections' || src === 'weekly' || src === 'anime' || src === 'agent') ? src : 'archive';
          window.__originNavFlag = true;
          applyBackLabels();
        };
        /* R2-O114: history entries carry their own issueOrigin; part-21
           reads it when pushing and restores it on route replay. */
        window.__getIssueOrigin = function () { return issueOrigin; };
        window.__restoreIssueOrigin = function (src) {
          issueOrigin = (src === 'collections' || src === 'weekly' || src === 'anime' || src === 'agent') ? src : 'archive';
          applyBackLabels();
        };
        function goBack() {
          if (issueOrigin === 'collections') {
            var tc = document.getElementById('tab-collections');
            if (tc) { tc.click(); return; }
          }
          if (issueOrigin === 'weekly') {
            var tw = document.getElementById('tab-weekly');
            if (tw) { tw.click(); return; }
          }
          if (issueOrigin === 'anime') {
            var ta = document.getElementById('tab-anime');
            if (ta) { ta.click(); return; }
          }
          if (issueOrigin === 'agent') {
            var tg = document.getElementById('tab-agent');
            if (tg) { tg.click(); return; }
          }
          showArchive();
        }
        /* [95+ L2] 单面板按钮绑定：ensurePanel 水合新加载的期面板时复用同一逻辑。
           dataset.navBound 守卫使绑定幂等；issue-nav 的 data-nav-date 点击走异步 showIssue。 */
        function wirePanelButtons(panel) {
          var backBtns = panel.querySelectorAll('.back-archive');
          for (var j = 0; j < backBtns.length; j++) {
            if (backBtns[j].dataset.navBound) { continue; }
            backBtns[j].dataset.navBound = '1';
            backBtns[j].addEventListener('click', function () {
              if (this.classList.contains('tab-btn')) { goBack(); } else { showArchive(); }
            });
          }
          var issueNavBtns = panel.querySelectorAll('.issue-nav-btn[data-nav-date]');
          for (var k = 0; k < issueNavBtns.length; k++) {
            if (issueNavBtns[k].dataset.navBound) { continue; }
            issueNavBtns[k].dataset.navBound = '1';
            issueNavBtns[k].addEventListener('click', function () {
              showIssue(this.getAttribute('data-nav-date'));
            });
          }
        }
        window.__wirePanelButtons = wirePanelButtons;
        wirePanelButtons(document);
      })();

      /* Section nav: single-row sticky bar — highlight the tapped link, scroll it
         into view (onto a snap target near the middle of the bar, batch-10), and show a right-edge fade while more links
         remain off-screen. Anchor jumps use the sections' scroll-margin-top,
         calibrated to this bar's fixed 52px height.
         Scrollspy: while the reader scrolls the page, the highlight follows the
         section currently under the reading line (just below the sticky bar)
         and the bar scrolls sideways so the active link stays in view. The
         highlight is a pill that glides between links, so it never snaps.
         Wheel/touch scrolling of the strip itself is settled by a script
         snap (see snapNow below): CSS scroll-snap alone did not engage
         for wheel scrolling, leaving names cut mid-character at the
         strip's left edge. */
      (function () {
        var navs = document.querySelectorAll('.secnav');
        /* Reading line: just below the sticky bar, measured from the
           bar being spied on — never from the first bar in the document.
           The old code measured the first .secnav (the latest issue's);
           with an archive issue open that bar is display:none, its
           offsetHeight is 0, and the line dropped to 30px — above the
           68px point where an anchored section lands and even above
           the bottom of the 52px bar — so the section at the top of
           the viewport never crossed the line and the highlight stayed
           exactly one section behind. 52px bar + 26 = 78px: below the
           bar, above the 68px anchor landing, so a jumped-to or
           scrolled-to section registers the moment its heading sits
           under the bar. */
        /* 2026-12-02: the bar now sticks below the sticky tabs bar, so the
           line sits below tabs + bar (47+52+26=125px on phones,
           59+52+26=137px on tablets) and stays above the anchor landing
           (107px / 119px). Hidden bar (desktop rail) keeps the old 78px. */
        function readLine(nav) {
          var navH = (nav && nav.offsetHeight) || 0;
          var topH = 0;
          if (navH) {
            if (typeof window !== 'undefined' && window.getComputedStyle) {
              var cssH = parseFloat(window.getComputedStyle(document.documentElement).getPropertyValue('--tabs-h'));
              if (!isNaN(cssH) && cssH > 0) { topH = cssH; }
            }
            if (!topH) {
              var tabs = document.querySelector('.tabs');
              topH = (tabs && tabs.offsetHeight) || 0;
            }
          }
          return (navH || 52) + topH + 20;
        }
        var PAD_L = 10; /* the strip's left padding (CSS). Snap targets no longer derive from it — see snapTargets (batch-6). */
        /* Batch-7: the strip's end position is the TRUE maximum
           scrollLeft (scrollWidth - clientWidth), full stop. The old
           fitEndPadding grew/shrank the right padding so the maximum
           would land on a link start, but every settle pass first
           reset the padding — which shrank scrollWidth and let the
           browser clamp a strip resting at the end back down — and
           the settler then chose an earlier clean target, so the
           last link （每日一漫） flashed fully visible at the end and
           was bounced back to half-shown. No padding fitting is
           needed for the last link to be fully visible at the true
           maximum: with the strip's CSS right padding (10px) the
           maximum is always >= the smallest scrollLeft that shows
           the last link whole, so at the maximum it rests fully in
           view (the left edge may cut a name there — that is the
           end of the strip and is accepted). Kept as a no-op so the
           existing call sites stay valid. */
        function fitEndPadding(scroller, links) {
          return;
        }
        /* Every scrollLeft at which a link's first character sits
           flush at the strip's left edge (plus the end position). */
        function snapTargets(scroller, links, max) {
          var list = [];
          for (var i = 0; i < links.length; i++) {
            /* Snap position for a link: its start sits 3px inside the
               strip's left edge. The old origin (offsetLeft minus the
               10px left padding) is only correct for the first link —
               between links there is just the 4px flex gap, so every
               later snap point landed 10px before the link's start
               and left a ~6px tail of the PREVIOUS section name
               showing at the left edge. offsetLeft - 3 puts the
               viewport edge inside the gap: the previous name is
               fully hidden, this name is fully shown. */
            var t = i === 0 ? 0 : links[i].offsetLeft - 3;
            if (t < 0) { t = 0; }
            if (t > max) { t = max; }
            if (list.indexOf(t) === -1) { list.push(t); }
          }
          if (list.indexOf(max) === -1) { list.push(max); }
          list.sort(function (a, b) { return a - b; });
          return list;
        }
        /* The link straddling the strip's right edge at scroll
           position pos, or null. Top-level (batch-10) so both the
           settler and centerLink judge positions by the same rules. */
        function straddleLink(links, pos, cw) {
          var edge = pos + cw;
          for (var j = 0; j < links.length; j++) {
            var ls = links[j].offsetLeft, le = ls + links[j].offsetWidth;
            if (ls < edge && edge < le) { return links[j]; }
          }
          return null;
        }
        /* A resting position's right edge is bad when the link
           straddling it shows less than half its width. The end
           position is exempt: the last link is fully visible there. */
        function rightEdgeBadAt(links, pos, max, cw) {
          if (pos >= max - 0.5) { return false; }
          var s = straddleLink(links, pos, cw);
          if (!s) { return false; }
          return (pos + cw - s.offsetLeft) < s.offsetWidth / 2;
        }
        /* Batch-8's end correction, top-level: a target that would
           leave the LAST link cut by the right edge becomes the end
           position instead (see the settler's copy of this logic). */
        function endIfLastCutAt(links, t, max, cw) {
          if (t >= max || !links.length) { return t; }
          var last = links[links.length - 1];
          var viewR = t + cw;
          if (last.offsetLeft < viewR &&
              viewR < last.offsetLeft + last.offsetWidth) { return max; }
          return t;
        }
        function updateFade(nav) {
          var more = nav.scrollWidth - nav.clientWidth > 4 &&
            nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 4;
          nav.classList.toggle('more', more);
        }
        function centerLink(nav, link) {
          fitEndPadding(nav, nav.querySelectorAll('a'));
          var max = nav.scrollWidth - nav.clientWidth;
          if (max < 0) { max = 0; }
          var ideal = link.offsetLeft - (nav.clientWidth - link.offsetWidth) / 2;
          if (ideal < 0) { ideal = 0; }
          if (ideal > max) { ideal = max; }
          /* Batch-10: land on a SNAP TARGET, not on the strip's
             geometric centre. Centring put the resting position
             between snap targets, so the scroll-end settler then
             dragged the strip a second time (~130–750ms after every
             link tap and every scrollspy reveal) — the bar visibly
             moved twice after arriving at a section, and on a slow
             device the settler could fire mid-centring (once the
             old 900ms in-flight window expired), cancel the glide
             and strand the strip wherever it had got to. Now the
             programmatic landing IS a settle target: the one that
             keeps the link fully in view and sits closest to the
             ideal centred position, so the settler's verdict on
             arrival is "already home" and the strip moves exactly
             once. (For the last link the end position qualifies —
             it shows that link whole, per batch-7/8.) */
          var linksHere = nav.querySelectorAll('a');
          var targets = snapTargets(nav, linksHere, max);
          var target = -1, bestD = Infinity;   /* settler-clean landings */
          var target2 = -1, bestD2 = Infinity; /* any landing showing the link whole */
          for (var i = 0; i < targets.length; i++) {
            var t = targets[i];
            if (link.offsetLeft < t - 1) { continue; }
            if (link.offsetLeft + link.offsetWidth > t + nav.clientWidth + 1) { continue; }
            var d = Math.abs(t - ideal);
            if (d < bestD2) { bestD2 = d; target2 = t; }
            /* Prefer a landing the settler itself accepts: apply
               the end correction, then require a clean right edge
               and the link still fully in view at the corrected
               position. At some widths NO target qualifies for a
               given link (e.g. 金融市场 at 390px: every target that
               shows it whole leaves the right edge straddling a
               link at under half width) — the fallback above is
               used then, and snapNow's programmatic-landing rule
               (batch-10) protects it from being overturned. */
            var tc = endIfLastCutAt(linksHere, t, max, nav.clientWidth);
            if (link.offsetLeft >= tc - 1 &&
                link.offsetLeft + link.offsetWidth <= tc + nav.clientWidth + 1 &&
                !rightEdgeBadAt(linksHere, tc, max, nav.clientWidth) &&
                d < bestD) { bestD = d; target = tc; }
          }
          if (target < 0) { target = target2; }
          if (target < 0) { target = ideal; }
          /* Record where this programmatic scroll is heading: the
             scroll-end snap below leaves a strip that landed on its
             programmatic target exactly where it was put. A wheel or
             touch on the strip clears the record (the reader took
             over), and any later resting place is snapped instead. */
          nav._progTarget = target;
          nav._progAt = Date.now();
          nav._userDriven = false; /* a programmatic landing, even right after the reader's pointer touched the strip */
          /* Instant, not smooth (2026-11-10 smoothness fix): a smooth
             strip scroll on every scrollspy change made the bar chase
             the reading position and arrive late; landing immediately
             keeps the active link in view exactly when its section
             reaches the top — the pill's own glide still softens the
             highlight change itself. */
          nav.scrollTo({ left: target, behavior: 'auto' });
          updateFade(nav);
          if (typeof window.__refreshSecnavFade === 'function') {
            window.__refreshSecnavFade(nav);
            window.setTimeout(function () { window.__refreshSecnavFade(nav); }, 80);
          }
        }
        /* Scroll the bar only when the active link is (partly) out of view. */
        function revealLink(nav, link) {
          var left = link.offsetLeft;
          var right = left + link.offsetWidth;
          var viewL = nav.scrollLeft;
          var viewR = viewL + nav.clientWidth;
          if (left < viewL + 4 || right > viewR - 4) { centerLink(nav, link); }
        }
        /* Glide the highlight pill under the given link. The first placement
           for a bar snaps into place so it never sweeps in from the left
           edge; later placements animate for the gradual effect. Vertically
           the pill is centered on the bar's midline (top: 50% in CSS, the
           -50% in the transform) instead of copying the link's offsetTop,
           so it always keeps equal breathing room above and below. */
        function placePill(state, link, animate) {
          var pill = state.pill;
          if (!animate) { pill.classList.add('no-anim'); }
          pill.style.width = link.offsetWidth + 'px';
          pill.style.height = link.offsetHeight + 'px';
          pill.style.transform = 'translate3d(' + link.offsetLeft + 'px, ' + link.offsetTop + 'px, 0)';
          pill.style.opacity = '1';
          if (!animate) {
            void pill.offsetWidth; /* commit the snap before transitions resume */
            pill.classList.remove('no-anim');
          }
          state.placed = true;
        }
        function setActive(state, link, animate) {
          if (link === state.activeLink) { return false; }
          for (var k = 0; k < state.links.length; k++) {
            state.links[k].classList.remove('active');
            state.links[k].removeAttribute('aria-current'); /* R2-O259 */
          }
          link.classList.add('active');
          link.setAttribute('aria-current', 'location'); /* R2-O259 */
          state.activeLink = link;
          if (!state.scroller || state.scroller.offsetWidth > 2) {
            placePill(state, link, animate === undefined ? state.placed : animate);
          }
          if (typeof window !== 'undefined' && typeof window.__syncActivePillar === 'function') {
            window.__syncActivePillar(state.nav, link);
          }
          return true;
        }
        var states = [];
        /* [95+ L2] 单个 nav 绑定：ensurePanel 水合新加载的期面板时复用同一逻辑。
           state 进 states[]，spy()/refreshSecnavSpy() 遍历含新项；refs 在 bindLinks()
           里按绑定时 DOM 解析，与首屏解析时一致（水合顺序先于 part-21 reorder）。 */
        function bindSecnav(nav) {
            var scroller = nav.querySelector('.secnav-scroll') || nav;
            var links = scroller.querySelectorAll('a');
            var pill = document.createElement('span');
            pill.className = 'pill no-anim';
            pill.setAttribute('aria-hidden', 'true');
            scroller.insertBefore(pill, scroller.firstChild);
            var state = { nav: nav, scroller: scroller, links: links, targets: [], refs: [], clickedAt: 0, pill: pill, placed: false, activeLink: null };
            function resolveRef(target) {
              var ref = target;
              if (target && target.parentNode &&
                  target.parentNode.classList &&
                  target.parentNode.classList.contains('cat-body')) {
                var firstSec = target.parentNode.querySelector('section.blk');
                if (firstSec === target && target.parentNode.parentNode) {
                  ref = target.parentNode.parentNode;
                }
              }
              return ref;
            }
            function bindLinks() {
              for (var i = 0; i < links.length; i++) {
                (function (link) {
                  var id = (link.getAttribute('href') || '').slice(1);
                  var target = id ? document.getElementById(id) : null;
                  state.targets.push(target);
                  state.refs.push(resolveRef(target));
                  link.addEventListener('click', function () {
                    if (typeof window.__userNav === 'function') { window.__userNav(); } /* R2-O008: in-page jump supersedes pending deep link */
                    if (target && typeof window.__expandSectionIfFolded === 'function') { window.__expandSectionIfFolded(target); }
                    state.clickedAt = Date.now();
                    setActive(state, link);
                    centerLink(scroller, link);
                  });
                })(links[i]);
              }
            }
            bindLinks();
            state.refresh = function () {
              links = scroller.querySelectorAll('a');
              state.links = links;
              state.targets = [];
              state.refs = [];
              for (var i = 0; i < links.length; i++) {
                links[i].classList.remove('active');
                links[i].removeAttribute('aria-current'); /* R2-O259 */
                var id = (links[i].getAttribute('href') || '').slice(1);
                var target = id ? document.getElementById(id) : null;
                state.targets.push(target);
                state.refs.push(resolveRef(target));
              }
              state.activeLink = null;
              state.placed = false;
              scroller.scrollLeft = 0;
              fitEndPadding(scroller, links);
              updateFade(scroller);
            };
            /* Scroll-end snap: when the strip stops scrolling (~130ms
               with no scroll event), settle it on the nearest link
               start, so the left edge always shows a complete section
               name however the reader scrolled — wheel, trackpad,
               touch or scrollbar. CSS scroll-snap alone did not engage
               for wheel scrolling. A strip that landed exactly on a
               programmatic target (link tap centering, scrollspy
               reveal, or a previous snap) is left alone; wheel/touch
               input clears that record, so a reader's own scroll
               always ends snapped.
               Both edges are policed, not just the left: a resting
               position is only accepted when the link straddling the
               RIGHT edge shows at least half its width — never a
               single stranded character, as readers reported for
               「每日金句」/「每日阅读」. The settle target is the
               nearest snap point with a clean right edge (see
               nearestCleanTarget below): the previous advance-only
               rule teleported the strip to its end from most
               positions, and where the browser's mandatory CSS
               scroll-snap fought that long scroll the strip was
               left stranded on the dirty position, so the failure
               looked intermittent. CSS snap is therefore disabled
               for the strip (batch-6 CSS) and this script is the
               only settler. A later settle pass (~750ms after the
               last scroll event) re-runs the same check; scroll
               events fired by an in-flight smooth scroll no longer
               reset that pass.
               Batch-7 exception: the true end position (maximum
               scrollLeft) is always accepted as-is — see
               nearestCleanTarget — so the last link can rest fully
               visible there even though its left edge is cut. */
            var snapTimer = null;
            var settleTimer = null;
            var snapFlight = null; /* {target, at}: a settle scroll this script started */
            function straddleAt(pos) {
              return straddleLink(links, pos, scroller.clientWidth);
            }
            function rightEdgeBad(pos, max) {
              return rightEdgeBadAt(links, pos, max, scroller.clientWidth);
            }
            /* Choose where the strip settles: the snap target nearest
               the resting position whose RIGHT edge is clean (the
               link straddling it shows at least half, or none
               straddles, or it is the end position). The old rule
               only ever ADVANCED toward the straddling link's own
               start — and when that start lay beyond the maximum
               scroll (true for every link in the second half of the
               strip at desktop widths) it gave up and returned max,
               teleporting the reader to the very end of the strip
               after a small scroll; in browsers where the native
               mandatory scroll-snap fought that long smooth scroll,
               the strip ended up back on the dirty position instead,
               which is why the failure looked intermittent. Now the
               search runs over ALL targets by distance, preferring
               clean targets that keep the reader's current left-edge
               link on screen, so a settle never moves the strip more
               than a link or two and never strands a single character
               at the right edge when a clean position exists. */
            /* Batch-8: end correction for the winning target. When
               the position the search below would settle on leaves
               the LAST link cut by the right edge — even by the
               "at least half" rule's lights, e.g. the 月相·卦象
               target, where 每日一漫 shows 44 of its 78px — the end
               position wins instead: the maximum is never more than
               the last link's width plus the strip's right padding
               beyond such a target (geometrically, a position can
               only straddle the last link from within that range),
               so this never teleports, and the reader who scrolled
               to the end of the strip gets the last section name in
               full. Batch-7's short-circuit below only fired when
               the decisive settle pass happened to read a position
               within 2px of the maximum; a pass that judged the
               strip mid-glide, or after any nudge back into the end
               basin (within ~one link pitch of the end), still
               chose the earlier target — and that target is a fixed
               point of the search, so no later pass ever corrected
               it. Correcting the WINNER, not just the current
               position, closes every path into that basin. */
            function endIfLastCut(t, max) {
              return endIfLastCutAt(links, t, max, scroller.clientWidth);
            }
            function nearestCleanTarget(cur, max) {
              /* Batch-7: a strip that has reached the true end
                 STAYS at the end. The maximum is a legal resting
                 position even though its left edge may cut a section
                 name — the reader scrolled there for the last link
                 （每日一漫）, which is fully visible at the maximum.
                 Without this short-circuit the anchor preference
                 below (keep the current left-edge link on screen)
                 rejects the maximum and the settle bounces the strip
                 back to an earlier target, stranding the last link
                 at half width. Positions short of the end keep the
                 existing behaviour unchanged. */
              if (cur >= max - 2) { return max; }
              var targets = snapTargets(scroller, links, max);
              var anchor = null; /* first link not cut at the left edge */
              for (var a = 0; a < links.length; a++) {
                if (links[a].offsetLeft >= cur + 2) {
                  anchor = links[a];
                  break;
                }
              }
              var byDist = targets.slice().sort(function (x, y) {
                return Math.abs(x - cur) - Math.abs(y - cur);
              });
              var i, t;
              if (anchor) {
                for (i = 0; i < byDist.length; i++) {
                  t = byDist[i];
                  if (t > anchor.offsetLeft) { continue; } /* would push the anchor off-screen */
                  if (anchor.offsetLeft + anchor.offsetWidth > t + scroller.clientWidth) { continue; }
                  if (!rightEdgeBad(t, max)) { return endIfLastCut(t, max); }
                }
              }
              for (i = 0; i < byDist.length; i++) {
                if (!rightEdgeBad(byDist[i], max)) { return endIfLastCut(byDist[i], max); }
              }
              return endIfLastCut(byDist[0], max); /* no clean position exists at this width */
            }
            function inFlight(cur) {
              /* A smooth scroll (this script's own settle, or a
                 programmatic centering from a link tap / scrollspy
                 reveal) is still travelling toward its target: do
                 not judge the position yet, and do not let its
                 continuous scroll events keep pushing the settle
                 re-check back — that reset loop was one way the old
                 snap silently never ran. */
              if (snapFlight && Math.abs(cur - snapFlight.target) > 2 &&
                  Date.now() - snapFlight.at < 1600) { return true; }
              if (scroller._progAt && Math.abs(cur - scroller._progTarget) > 2 &&
                  Date.now() - scroller._progAt < 1600) { return true; }
              return false;
            }
            function snapNow() {
              snapTimer = null;
              /* 2026-11-10 smoothness fix: DISABLED. This settler was
                 the "不跟手" the reader reported — after every swipe
                 or wheel scroll of the strip it waited 130–750ms and
                 then smooth-scrolled the strip again to its own
                 chosen target, fighting the reader's momentum and
                 making the bar visibly move twice. The strip now
                 settles natively via CSS scroll-snap proximity
                 (batch-6 CSS above): the browser eases it onto a
                 link boundary only when a scroll ends near one, and
                 never takes the scroll over. Every caller below
                 (scroll handler, gesture-end arm, ResizeObserver /
                 font settle) is kept and simply lands here. */
              return;
              if (gesturing && Date.now() - gestureAt < 3000) {
                /* Batch-10: the reader's finger is still on the
                   strip, so the gesture — not this script — owns
                   the scroll position: a programmatic scroll now
                   would be clobbered by the gesture's next update,
                   and the pass would be spent. Defer to a watchdog
                   and let the gesture-end handler (below) arm the
                   real check once the reader lets go. */
                snapTimer = setTimeout(snapNow, 350);
                return;
              }
              fitEndPadding(scroller, links);
              var max = scroller.scrollWidth - scroller.clientWidth;
              if (max <= 0) { return; }
              var cur = scroller.scrollLeft;
              if (inFlight(cur)) {
                /* Still travelling: one watchdog re-check, not a
                   fresh debounce chain. */
                if (snapTimer) { clearTimeout(snapTimer); }
                snapTimer = setTimeout(snapNow, 350);
                return;
              }
              snapFlight = null;
              if (Date.now() - state.clickedAt < 350) { return; }
              /* Batch-10: a programmatic landing is a legal rest.
                 When the strip is sitting on the target centerLink
                 recorded for it, the reader has not taken over
                 since, and the active link is fully in view there,
                 accept the position as-is — even when the
                 right-edge rule alone would move on. Without this,
                 a tap that centred a link the settler could not
                 centre "cleanly" (金融市场 at phone widths) was
                 overturned a second later and the strip came to
                 rest with the just-tapped section scrolled out of
                 view: the two systems fought over the resting
                 position. A reader's own scroll marks the strip
                 user-driven and re-arms the normal rules below. */
              if (!scroller._userDriven &&
                  scroller._progTarget != null &&
                  Math.abs(cur - scroller._progTarget) < 1 &&
                  state.activeLink &&
                  state.activeLink.offsetLeft >= cur - 1 &&
                  state.activeLink.offsetLeft + state.activeLink.offsetWidth <= cur + scroller.clientWidth + 1) {
                return;
              }
              /* Every resting position — the reader's own scroll or
                 a programmatic landing alike — settles on the
                 nearest target whose right edge is clean. A centred
                 programmatic landing is at most ~half a link pitch
                 from such a target, so the nudge never throws the
                 scrollspy's active link out of view. */
              var best = nearestCleanTarget(cur, max);
              if (Math.abs(best - cur) < 1) {
                scroller._progTarget = cur;
                scroller._progAt = Date.now();
                return;
              }
              snapFlight = { target: best, at: Date.now() };
              scroller._progTarget = best;
              scroller._progAt = Date.now();
              scroller._userDriven = false;
              scroller.scrollTo({ left: best, behavior: (window.__scrollBehavior ? window.__scrollBehavior() : 'smooth') }); /* R2-O044 */
            }
            scroller.addEventListener('scroll', function () {
              updateFade(scroller);
              if (snapTimer) { clearTimeout(snapTimer); }
              if (inFlight(scroller.scrollLeft)) {
                /* Our own settle / a programmatic centering is
                   still moving: arm only the watchdog. Crucially the
                   750ms settle re-check is NOT re-armed here — the
                   old handler reset it on every scroll event, so a
                   smooth scroll (or the native snap fighting one)
                   could postpone the re-check indefinitely and the
                   strip came to rest wherever the fight left it. */
                snapTimer = setTimeout(snapNow, 350);
                return;
              }
              snapTimer = setTimeout(snapNow, 130);
              if (settleTimer) { clearTimeout(settleTimer); }
              settleTimer = setTimeout(snapNow, 750);
            }, { passive: true });
            /* Batch-10: track whether a touch gesture currently
               owns the strip (see snapNow). Only TOUCH events can
               track this: pointercancel fires the moment a touch is
               recognised as a pan, so a pointer-based "gesture over"
               signal ends the watch at the very start of every real
               drag (found in browser testing — the settler still
               fired mid-hold). Touch events are not cancelled by
               panning, and e.touches says exactly how many fingers
               remain down. The gesture-end arm is the other half of
               the fix: if the reader drags the strip to a stop and
               lets go without the position changing afterwards, no
               further scroll event fires — previously every settle
               pass had already been consumed during the drag (or
               clobbered by it), so the strip could rest on a
               half-cut name indefinitely and the next small drag
               fell into the same trap. Arming the usual 130ms/750ms
               checks at gesture end guarantees a post-gesture
               judgement whatever happened mid-drag. */
            var gesturing = false;
            var gestureAt = 0; /* stale-gesture guard: a lost touchend must not suspend the settler forever (see snapNow's 3s cap) */
            function markUser() { scroller._userDriven = true; scroller._progAt = 0; snapFlight = null; state.lastStripAt = Date.now(); }
            function gestureStart(e) {
              if (e.touches && e.touches.length) { gesturing = true; gestureAt = Date.now(); }
              markUser();
            }
            function gestureEnd(e) {
              if (e.touches && e.touches.length) { return; } /* other fingers still down */
              gesturing = false;
              if (snapTimer) { clearTimeout(snapTimer); }
              snapTimer = setTimeout(snapNow, 130);
              if (settleTimer) { clearTimeout(settleTimer); }
              settleTimer = setTimeout(snapNow, 750);
            }
            scroller.addEventListener('wheel', markUser, { passive: true });
            scroller.addEventListener('touchstart', gestureStart, { passive: true });
            scroller.addEventListener('pointerdown', markUser, { passive: true });
            scroller.addEventListener('touchend', gestureEnd, { passive: true });
            scroller.addEventListener('touchcancel', gestureEnd, { passive: true });
            /* Batch-9: the settler above only ever runs off the
               strip's own scroll events, so a geometry change while
               the strip is at rest silently invalidates the resting
               position and the snap "intermittently" never triggers:
               a late font swap (this page uses system fonts only,
               so no webfont is ever fetched; the guard stays as a
               safety net) widens every link,
               and a viewport resize or zoom changes the strip's
               clientWidth — neither fires a scroll event on the
               strip, so the strip stayed on a half-cut name
               indefinitely (reproduced in Chromium: rest at a clean
               target, swap the nav font / narrow the window, and
               5s later the left edge still cut a name mid-character).
               Re-run the very same settle check when the geometry
               changes — a font load finishing, or the scroller's
               own box resizing (a ResizeObserver also fires when a
               hidden issue panel is shown). The guard below keeps
               this repair-only: it runs the settle ONLY when the
               left edge actually cuts a name. A strip resting with
               a whole left edge is never moved by a geometry change
               — in particular the strip still rests at 0 on load,
               even though the scroll-driven settle (which also
               polices the right edge) would prefer a later target
               once the reader scrolls. A spurious call is harmless:
               it arms the same timers a scroll event arms, so the
               in-flight and watchdog logic above applies unchanged. */
            function leftEdgeCut() {
              var max = scroller.scrollWidth - scroller.clientWidth;
              var cur = scroller.scrollLeft;
              if (cur <= 0 || cur >= max - 0.5) { return false; }
              for (var i = 0; i < links.length; i++) {
                var ls = links[i].offsetLeft;
                if (ls + 4 < cur && cur < ls + links[i].offsetWidth - 4) { return true; }
                if (ls >= cur) { break; }
              }
              return false;
            }
            function requestSettle() {
              if (!leftEdgeCut()) { return; }
              if (snapTimer) { clearTimeout(snapTimer); }
              snapTimer = setTimeout(snapNow, 130);
              if (settleTimer) { clearTimeout(settleTimer); }
              settleTimer = setTimeout(snapNow, 750);
            }
            /* Scrollspy follow (batch-13, 2026-11-10): when the
               current section changes, bring its link fully into
               the strip's view — the reader asked for the bar to
               follow the reading position （读到 §6 时条带还停在
               开头）. Minimal, conditional, smooth: no move at all
               when the link is already fully visible; otherwise
               the shortest smooth scroll that leaves it whole with
               a small inset. It never runs while a touch gesture
               owns the strip, within ~600ms of the reader's own
               strip input (momentum included), or within ~700ms
               of a link tap (the tap's own centerLink landing
               governs that arrival). */
            function followLink(link) {
              if (gesturing) { return; }
              if (Date.now() - (state.lastStripAt || 0) < 600) { return; }
              if (Date.now() - state.clickedAt < 700) { return; }
              var max = scroller.scrollWidth - scroller.clientWidth;
              if (max <= 0) { return; }
              var target = link.offsetLeft - (scroller.clientWidth - link.offsetWidth) / 2;
              if (target < 0) { target = 0; }
              if (target > max) { target = max; }
              if (Math.abs(target - scroller.scrollLeft) < 6) { return; }
              scroller._progTarget = target;
              scroller._progAt = Date.now();
              scroller._userDriven = false;
              scroller.scrollTo({ left: target, behavior: (window.__scrollBehavior ? window.__scrollBehavior() : 'smooth') }); /* R2-O044 */
              if (typeof window.__refreshSecnavFade === 'function') {
                window.__refreshSecnavFade(scroller);
                window.setTimeout(function () { window.__refreshSecnavFade(scroller); }, 340);
              }
            }
            state.followLink = followLink;
            state.requestSettle = requestSettle;
            /* R2-O150: release timers + ResizeObserver on rollback /
               O149 eviction; dispose is idempotent. */
            state.dispose = function () {
              if (snapTimer) { clearTimeout(snapTimer); snapTimer = null; }
              if (settleTimer) { clearTimeout(settleTimer); settleTimer = null; }
              if (state.ro) { state.ro.disconnect(); state.ro = null; }
            };
            if (window.ResizeObserver) {
              state.ro = new ResizeObserver(function () { requestSettle(); });
              state.ro.observe(scroller);
            }
            fitEndPadding(scroller, links);
            updateFade(scroller);
            states.push(state);
        }
        window.__bindSecnav = bindSecnav;
        /* R2-O150: idempotent unregister (rollback / O149 eviction). */
        window.__unbindSecnav = function (panel) {
          if (!panel || !panel.contains) { return; }
          states = states.filter(function (st) {
            if (!panel.contains(st.nav)) { return true; }
            if (st.dispose) { st.dispose(); }
            return false;
          });
        };
        for (var n = 0; n < navs.length; n++) {
          bindSecnav(navs[n]);
        }
        /* Scrollspy, computed straight from the scroll position:
           the current section is the last one whose top has passed
           the reading line just below the sticky bar, worked out
           synchronously inside the scroll handler below — no
           observer thresholds and no animation-frame deferral, so
           the highlight is never a section behind. The pill is
           placed without its glide on scroll-driven changes (a tap
           still glides): while the page is moving, the black
           background sits exactly on the link for the section at
           the top, never in transit toward it. There is also no
           post-tap grace period: a jumped-to section lands with
           its top at the 68px scroll-margin, above the 78px line,
           so it registers as current the moment it lands. */
        function spy() {
          var atBottom = null;
          for (var s = 0; s < states.length; s++) {
            var st = states[s];
            if (st.nav.getClientRects().length === 0) { continue; } /* hidden issue panel / desktop rail */
            if (atBottom === null) {
              var doc = document.documentElement;
              atBottom = window.innerHeight + window.scrollY >= doc.scrollHeight - 4;
            }
            var current = 0;
            var line = readLine(st.nav);
            for (var i = 0; i < st.refs.length; i++) {
              var t = st.refs[i];
              if (t && t.isConnected && t.getClientRects().length && t.getBoundingClientRect().top <= line) { current = i; }
            }
            if (atBottom) { current = st.links.length - 1; }
            var link = st.links[current];
            /* 2026-11-10 follow-up (revised later the same day, at
               the reader's request): the scrollspy moves the pill
               AND follows with the strip — when the current section
               changes, state.followLink smooth-scrolls the strip
               just far enough to bring the newly active link fully
               into view. It moves only on a change, only when the
               link is actually out of view, and it stands down
               while the reader's own hand is on the strip (and just
               after a link tap, whose centerLink landing governs),
               so it never fights a drag. No snap or alignment is
               involved — the strip still rests wherever it stops. */
            if (link && setActive(st, link, false) && st.followLink && (!st.scroller || st.scroller.offsetWidth > 2)) { st.followLink(link); }
          }
        }
        var endTimer = null;
        var spyQueued = false;
        window.addEventListener('scroll', function () {
          /* rAF-throttled (2026-11-10 smoothness fix): spy() measures
             every section top with getBoundingClientRect, and the old
             handler ran it synchronously on EVERY scroll event —
             dozens of forced layouts per flick — which made the whole
             page stutter while scrolling, nav included. At most one
             computation per animation frame keeps the highlight
             within a frame (~16ms) of the reading line, which no eye
             can separate from "immediate", without the jank. */
          if (!spyQueued) {
            spyQueued = true;
            window.requestAnimationFrame(function () { spyQueued = false; spy(); });
          }
          /* Scroll-end re-check: a smooth jump's last frame, or a
             late layout shift (webfont landing), can move a section
             across the line after the final scroll event; one
             re-evaluation once the page has been still ~160ms keeps
             the resting highlight exact. */
          if (endTimer) { clearTimeout(endTimer); }
          endTimer = setTimeout(function () { endTimer = null; spy(); }, 160);
        }, { passive: true });
        /* Re-seat each visible bar's pill on its active link without animating
           (link geometry shifts when the viewport or the webfont settles). */
        function reseatPills() {
          for (var s = 0; s < states.length; s++) {
            var st = states[s];
            if (st.activeLink && st.nav.getClientRects().length) { placePill(st, st.activeLink, false); }
          }
        }
        window.addEventListener('resize', function () {
          for (var n = 0; n < states.length; n++) { updateFade(states[n].scroller); states[n].requestSettle(); }
          spy();
          reseatPills();
        });
        /* Batch-9 (see requestSettle above): a font load finishing
           changes every link's width without firing a scroll event;
           re-settle every bar when one lands, including the initial
           display=swap landing that may complete after this script
           ran (fonts.ready covers that in-flight case). */
        function settleAllBars() {
          for (var s = 0; s < states.length; s++) { states[s].requestSettle(); }
        }
        if (document.fonts && document.fonts.addEventListener) {
          document.fonts.addEventListener('loadingdone', settleAllBars);
          if (document.fonts.ready && document.fonts.ready.then) { document.fonts.ready.then(settleAllBars); }
        }
        window.refreshSecnavSpy = function () {
          for (var s = 0; s < states.length; s++) {
            if (states[s].refresh) { states[s].refresh(); }
          }
          spy();
          reseatPills();
          if (typeof window.__syncActivePillar === 'function') { window.__syncActivePillar(); }
        };
        window.syncSecnavSpy = function () {
          spy();
          reseatPills();
          if (typeof window.__syncActivePillar === 'function') { window.__syncActivePillar(); }
        };
        /* Re-sync scrollspy whenever any <details> expands/collapses and changes page height */
        var toggleSpyQueued = false;
        document.addEventListener('toggle', function () {
          if (toggleSpyQueued) { return; }
          toggleSpyQueued = true;
          var run = function () {
            toggleSpyQueued = false;
            spy();
            if (typeof window.__syncActivePillar === 'function') { window.__syncActivePillar(); }
          };
          if (typeof window.requestAnimationFrame === 'function') { window.requestAnimationFrame(run); }
          else { run(); }
        }, true);
        if ('onscrollend' in window) {
          window.addEventListener('scrollend', function () {
            spy();
            if (typeof window.__syncActivePillar === 'function') { window.__syncActivePillar(); }
          }, { passive: true });
        }
        window.addEventListener('load', reseatPills);
        spy();
      })();

      /* Fresh loads start at the top: the load event fires only on a
         full load (never on a back/forward-cache restore), so settling
         at scroll position 0 there is safe. On a bfcache restore
         (pageshow with persisted === true) do nothing, so the browser
         restores the reader's previous scroll position instead of
         forcing the page back to the top. */
      (function () {
        window.addEventListener('load', function () {
          if (!window.location.hash) { window.scrollTo(0, 0); }
        });
        window.addEventListener('pageshow', function (e) {
          if (e.persisted) { return; }
          if (!window.location.hash) { window.scrollTo(0, 0); }
        });
      })();

      /* UX additions 2026-11-09: reading progress bar, back-to-top button,
         dark-mode toggle, per-issue copy link, archive date quick-jump,
         and #YYYY-MM-DD deep links (so a copied issue link opens that
         issue). All additive; the scroll-restoration handling above is
         untouched — a deep link only acts on a fresh load, never on a
         bfcache restore, where the browser keeps the reader's position. */
      (function () {
        var root = document.documentElement;

        /* ---------- dark mode toggle ---------- */
        /* One toggle only, in the header tabs row (batch 1, 2026-12-01:
           the per-issue toggles were removed); it drives the page theme,
           and the fab menu's theme item calls the same toggleSiteTheme. */
        var themeBtns = document.querySelectorAll('.theme-toggle');
        function effectiveTheme() { return root.classList.contains('dark') ? 'dark' : 'light'; }
        /* Line icons (lucide style, 16px, 1.5 stroke, currentColor):
           moon in light mode, sun in dark mode. */
        var ICON_MOON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" style="display:block"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';
        var ICON_SUN = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" style="display:block"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>';
        function paintThemeBtn() {
          var dark = effectiveTheme() === 'dark';
          for (var t = 0; t < themeBtns.length; t++) {
            themeBtns[t].innerHTML = dark ? ICON_SUN : ICON_MOON;
            themeBtns[t].setAttribute('aria-label', dark ? '切换到浅色模式' : '切换到深色模式');
            themeBtns[t].title = dark ? '切换到浅色模式' : '切换到深色模式';
          }
          var fabLbl = document.getElementById('fab-theme-label');
          if (fabLbl) { fabLbl.textContent = dark ? '浅色模式' : '深色模式'; }
          var metas = document.querySelectorAll('meta[name="theme-color"]');
          var bgColor = '';
          try { bgColor = window.getComputedStyle(root).getPropertyValue('--bg').trim(); } catch (_) {}
          if (!bgColor) { bgColor = dark ? '#16181d' : '#f7f3ea'; }
          for (var mi = 0; mi < metas.length; mi++) { metas[mi].setAttribute('content', bgColor); }
          if (typeof window.__syncMobThemeIcon === 'function') { window.__syncMobThemeIcon(); }
        }
        function syncSiteTheme() {
          var saved = null;
          try { saved = localStorage.getItem('briefing-theme'); } catch (e) {}
          var dark = (saved === 'dark' || saved === 'light') ? saved === 'dark'
            : (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
          root.classList.toggle('dark', dark);
          root.classList.toggle('light', !dark);
          paintThemeBtn();
        }
        function toggleSiteTheme() {
          var dark = effectiveTheme() !== 'dark';
          root.classList.toggle('dark', dark);
          root.classList.toggle('light', !dark);
          try { localStorage.setItem('briefing-theme', dark ? 'dark' : 'light'); } catch (e) {}
          paintThemeBtn();
        }
        window.toggleSiteTheme = toggleSiteTheme;
        window.syncSiteTheme = syncSiteTheme;
        for (var t = 0; t < themeBtns.length; t++) {
          themeBtns[t].addEventListener('click', toggleSiteTheme);
        }
        window.addEventListener('pageshow', syncSiteTheme);
        /* R2-O045: follow live system theme changes only while the
           reader has no saved manual choice (syncSiteTheme re-checks
           localStorage, so a manual choice always wins). */
        if (window.matchMedia) {
          var schemeMq = window.matchMedia('(prefers-color-scheme: dark)');
          var onSchemeChange = function () { syncSiteTheme(); };
          if (schemeMq.addEventListener) { schemeMq.addEventListener('change', onSchemeChange); }
          else if (schemeMq.addListener) { schemeMq.addListener(onSchemeChange); }
        }
        window.addEventListener('storage', function (e) {
          if (!e || e.key === null || e.key === 'briefing-theme') {
            syncSiteTheme();
          }
        });
        paintThemeBtn();

        /* ---------- reading progress + back-to-top (one rAF-throttled listener) ---------- */
        var bar = document.getElementById('read-progress');
        var topBtn = document.getElementById('back-to-top');
        var ticking = false;
        var lastBarPct = '';
        var lastTopVis = null;
        function onScroll() {
          var doc = document.documentElement;
          var max = doc.scrollHeight - window.innerHeight;
          var p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
          var pctStr = (p * 100).toFixed(1) + '%';
          if (bar && pctStr !== lastBarPct) {
            lastBarPct = pctStr;
            bar.style.width = pctStr;
          }
          /* Back-to-top (2026-11-10, revised the same day at the
             reader's request): once the reader is ~400px down the
             button appears and STAYS — visible and tappable for as
             long as they remain below that line, however long they
             stop scrolling; the old ~2.5s idle fade-out is gone
             (the reader stopped mid-issue to find it missing). It
             hides again only when they scroll back within ~400px
             of the top. Idle opacity stays the quiet 0.55 from the
             batch-11 CSS, full opacity on hover/touch. */
          var topVis = window.scrollY > 400;
          if (topBtn && topVis !== lastTopVis) {
            lastTopVis = topVis;
            if (topVis) { topBtn.classList.add('visible'); }
            else { topBtn.classList.remove('visible'); }
          }
          ticking = false;
        }
        window.addEventListener('scroll', function () {
          if (!ticking) { ticking = true; window.requestAnimationFrame(onScroll); }
        }, { passive: true });
        window.addEventListener('resize', function () {
          if (!ticking) { ticking = true; window.requestAnimationFrame(onScroll); }
        });
        onScroll();
        /* The circle's own click no longer scrolls directly: it now
           toggles the floating function menu (see the FAB script at
           the end of the body), whose first item — 回到顶部 — does
           the scrolling, exactly as this button used to. The scroll
           listener above still owns the .visible show/hide. */

        /* ---------- copy issue link ---------- */
        /* Always copy the canonical public-site URL (the same base the
           share script and the Weibo links use) — never the address of
           whatever frame the page happens to be viewed in, so the
           copied link opens this issue on the public site. */
        function issueUrl(date) {
          return 'https://bosenc96-max.github.io/bosen-morning-briefing/' + '#' + date;
        }
        function fallbackCopy(text) {
          var ta = document.createElement('textarea');
          ta.value = text;
          ta.setAttribute('readonly', '');
          ta.style.position = 'fixed'; ta.style.top = '0'; ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          var ok = false;
          try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
          document.body.removeChild(ta);
          return ok;
        }
        /* Share/copy text (batch 1, 2026-12-01, X12): "雨梦 · 朝间读物 ·
           第 XXX 期 · 日期 · 头条" + link. The headline is the first
           item of the issue's 今日要闻 at click time; the issue number
           comes from the panel's colophon. Shared with the share script
           below via window.__issueShareText. */
        function panelOfIssue(btn) {
          var el = btn;
          while (el && el !== document.body) {
            if (el.id === 'view-latest' || (el.classList && el.classList.contains('issue-panel'))) { return el; }
            el = el.parentNode;
          }
          return null; /* R2-O256: no view-latest fallback — a button
             outside any issue panel has no panel to borrow from. */
        }
        /* R2-O256: a panel may only lend its issue number/headline to
           `date` when it provably belongs to that date: either it is
           the dated archive panel, or it is view-latest and its own
           copy/share button carries that exact date. */
        function panelBelongsToDate(panel, date) {
          if (!panel) { return false; }
          if (panel.id === 'view-' + date) { return true; }
          if (panel.id !== 'view-latest') { return false; }
          var btns = panel.querySelectorAll('[data-copy-date], [data-share-date]');
          for (var i = 0; i < btns.length; i++) {
            if (btns[i].getAttribute('data-copy-date') === date ||
                btns[i].getAttribute('data-share-date') === date) { return true; }
          }
          return false;
        }
        function fmtDateCn(ds) {
          var pp = ds.split('-');
          return pp[0] + ' 年 ' + Number(pp[1]) + ' 月 ' + Number(pp[2]) + ' 日';
        }
        function issueShareText(date) {
          var btn = document.querySelector('.copy-link-btn[data-copy-date="' + date + '"], .share-btn[data-share-date="' + date + '"]');
          var candidate = btn ? panelOfIssue(btn)
            : (document.getElementById('view-' + date) ||
               document.getElementById('view-latest'));
          /* R2-O256: unmatched panel -> degrade to date + link only,
             never mix a historical date with the latest issue. */
          var panel = panelBelongsToDate(candidate, date) ? candidate : null;
          var no = '';
          var head = '';
          if (panel) {
            var col = panel.querySelector('.colophon');
            var cm = col ? col.textContent.match(/第\s*(\d+)\s*期/) : null;
            if (cm) { no = '第 ' + cm[1] + ' 期'; }
            var hb = panel.querySelector('[data-mod="headlines"] .hl li b');
            if (hb) { head = hb.textContent.replace(/\s+/g, ' ').trim(); }
          }
          var line = '雨梦 · 朝间读物' + (no ? ' · ' + no : '') + ' · ' + fmtDateCn(date);
          if (head) { line += ' · ' + head; }
          return line;
        }
        window.__issueShareText = issueShareText;

        /* [95+ L2] 复制按钮绑定（root 内）：ensurePanel 水合新加载的期面板时复用同一逻辑。
           dataset.copyBound 守卫使绑定幂等：水合时只绑新面板的按钮，已绑过的不重复绑。 */
        function wireCopyButtons(root) {
          var copyBtns = root.querySelectorAll('.copy-link-btn');
          for (var i = 0; i < copyBtns.length; i++) {
            if (copyBtns[i].dataset.copyBound) { continue; }
            copyBtns[i].dataset.copyBound = '1';
            copyBtns[i].addEventListener('click', function () {
            var btn = this;
            /* R2-O257: monotonic op sequence; only the latest click's
               async callback may write feedback (stale completions
               must not overwrite a newer result). */
            var opSeq = String((Number(btn.dataset.opSeq) || 0) + 1);
            btn.dataset.opSeq = opSeq;
            var date = btn.getAttribute('data-copy-date');
            var url = issueUrl(date);
            var text = (window.__issueShareText ? window.__issueShareText(date) : '雨梦 · 朝间读物') + '\n' + url;
            var done = function (ok) {
              if (btn.dataset.opSeq !== opSeq) { return; } /* R2-O257 */
              if (btn.dataset.timer) { clearTimeout(Number(btn.dataset.timer)); }
              btn.textContent = ok ? '已复制' : '复制失败';
              btn.classList.toggle('copied', ok);
              btn.dataset.timer = String(setTimeout(function () {
                if (btn.dataset.opSeq !== opSeq) { return; } /* R2-O257 */
                btn.textContent = '复制链接';
                btn.classList.remove('copied');
              }, 2000));
            };
            if (navigator.clipboard && navigator.clipboard.writeText) {
              navigator.clipboard.writeText(text).then(function () { done(true); },
                function () { done(fallbackCopy(text)); });
            } else {
              done(fallbackCopy(text));
            }
          });
          }
        }
        window.__wireCopyButtons = wireCopyButtons;
        wireCopyButtons(document);

        /* Archive date quick-jump lives in part-14 (year/month/day
           selects derived from actual issues). The old native
           native date-input block was dead code and is removed
           (R2-O046); no such element exists in the page. */

        /* ---------- deep links & history routing ---------- */
        /* Handled by the unified router in #mint-arch-shell (supports
           #YYYY-MM-DD, section anchors, #brk-*, #tutorial/#about/etc.
           and browser Back/Forward via pushState + popstate). */
      })();

      /* Share button 2026-11-09 (additive): Web Share API on mobile opens the
         system share sheet (WeChat, Weibo, ...); where navigator.share is
         unavailable it falls back to copying the issue link, like the
         copy-link button. No login, no third-party SDK. */
      (function () {
        var SITE = 'https://bosenc96-max.github.io/bosen-morning-briefing/';
        function issueUrl(date) { return SITE + '#' + date; }
        function fallbackCopy(text) {
          var ta = document.createElement('textarea');
          ta.value = text;
          ta.setAttribute('readonly', '');
          ta.style.position = 'fixed'; ta.style.top = '0'; ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          var ok = false;
          try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
          document.body.removeChild(ta);
          return ok;
        }
        /* [95+ L2] 分享按钮绑定（root 内）：ensurePanel 水合新加载的期面板时复用同一逻辑。
           dataset.shareBound 守卫使绑定幂等。 */
        function wireShareButtons(root) {
          var btns = root.querySelectorAll('.share-btn');
          for (var i = 0; i < btns.length; i++) {
            if (btns[i].dataset.shareBound) { continue; }
            btns[i].dataset.shareBound = '1';
            btns[i].addEventListener('click', function () {
            var btn = this;
            /* R2-O257: monotonic op sequence (parity with part-08);
               only the latest click's async callback may flash. */
            var opSeq = String((Number(btn.dataset.opSeq) || 0) + 1);
            btn.dataset.opSeq = opSeq;
            var date = btn.getAttribute('data-share-date');
            var title = btn.getAttribute('data-share-title');
            var url = issueUrl(date);
            var text = window.__issueShareText ? window.__issueShareText(date) : title;
            /* R2-O020: failure must not enter the success state —
               .shared is the green success style; failure gets
               .share-failed instead. */
            function flash(label, ok) {
              if (btn.dataset.opSeq !== opSeq) { return; } /* R2-O257 */
              if (btn.dataset.timer) { clearTimeout(Number(btn.dataset.timer)); }
              btn.textContent = label;
              btn.classList.toggle('shared', !!ok);
              btn.classList.toggle('share-failed', !ok);
              btn.dataset.timer = String(setTimeout(function () {
                if (btn.dataset.opSeq !== opSeq) { return; } /* R2-O257 */
                btn.textContent = '\u2197 \u5206\u4eab';
                btn.classList.remove('shared');
                btn.classList.remove('share-failed');
              }, 2000));
            }
            function copyFallback() {
              var done = function (ok) { flash(ok ? '\u5df2\u590d\u5236' : '\u590d\u5236\u5931\u8d25', ok); };
              var full = text + '\n' + url;
              if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(full).then(function () { done(true); },
                  function () { done(fallbackCopy(full)); });
              } else { done(fallbackCopy(full)); }
            }
            if (navigator.share) {
              navigator.share({ title: title, text: text, url: url }).then(
                function () { flash('\u5df2\u5206\u4eab', true); },
                function (err) {
                  if (err && err.name === 'AbortError') { return; }
                  copyFallback();
                });
            } else {
              copyFallback();
            }
          });
          }
        }
        window.__wireShareButtons = wireShareButtons;
        wireShareButtons(document);
      })();

      /* Cross-reference links 2026-11-09b (additive): turns plain-text
         「详见“某节”第 X 条」 references inside each issue into real
         links to that section of the same issue (or, for 「详见昨日
         简报」/「详见 11 月 X 日那期」, a link that opens that issue).
         [95+ fix G46/G47] 另覆盖两种无「详见」前缀的写法：「见昨日简报」
         （010 期）与「11 月 12 日那期」（013 期）。
         注意：日期触发特意只写 013 期的「11 月 12 日那期」——同形
         「11 月 X 日那期」在 006（11 月 8 日）、014（11 月 13 日）也
         出现，且 030 有两处「11月24日那期」指发改委周报而非简报；
         放宽成通用「11 月 X 日那期」会多出 4 处链接（含 2 处错链），
         与本次“全站只增加这两处”的验收不符。如需扩到 006/014，
         把下面 RE 里的 12 改成 \d+ 即可。 */
      (function () {
        /* O-672/O-675: 034+ 18-column order; old 23 kept for 001-032 panels. */
        var KEYBYNO18 = ['weather', 'news', 'headlines', 'events', 'finance', 'sports',
          'gossip', 'astro', 'wellness', 'meal', 'english', 'quote', 'reading', 'ai',
          'astronomy', 'song', 'anime', 'flashnews'];
        var KEYBYNO = ['weather', 'news', 'headlines', 'highlights', 'events',
          'finance', 'sports', 'gossip', 'astro', 'tarot', 'history',
          'wellness', 'meal', 'english', 'quote', 'poem', 'reading', 'ai', 'astronomy', 'campus', 'song', 'anime', 'flashnews'];
        /* R2-O271 ride-along: 019-032 panels carry a 24th 'agent'
           section after 'ai'; numeric references from section 19 on
           were off by one against the 23-entry table. 001-018 keep
           the 23-entry table (no agent section). Maintenance note:
           if the column structure changes again (merged columns or
           tarot returns), update the is18 test below and KEYBYNO18
           in the same wave. */
        var KEYBYNO24 = ['weather', 'news', 'headlines', 'highlights', 'events',
          'finance', 'sports', 'gossip', 'astro', 'tarot', 'history',
          'wellness', 'meal', 'english', 'quote', 'poem', 'reading', 'ai', 'agent', 'astronomy', 'campus', 'song', 'anime', 'flashnews'];
        var DIG = { '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9 };
        function cnNum(t) { /* O-674: 二十一..二十九 etc. */
          var i = t.indexOf('十');
          if (i === -1) { return DIG[t] || 0; }
          var tens = i === 0 ? 1 : (DIG[t.charAt(i - 1)] || 0);
          var ones = i === t.length - 1 ? 0 : (DIG[t.charAt(i + 1)] || 0);
          return tens * 10 + ones;
        }
        function keyFor(text, box) {
          if (/娱乐圈八卦/.test(text)) { return 'gossip'; }
          if (/体育速递/.test(text)) { return 'sports'; }
          if (/金融市场/.test(text)) { return 'finance'; }
          if (/今日要闻/.test(text)) { return 'headlines'; }
          if (/今日看点/.test(text)) { return 'highlights'; }
          if (/新闻速览/.test(text)) { return 'headlines'; }
          if (/今日活动预告/.test(text)) { return 'events'; }
          if (/五城近期新闻|五城新闻|卡尔加里新闻/.test(text)) { return 'news'; }
          if (/全球 AI 热点资讯/.test(text)) { return 'highlights'; }
          if (/民生/.test(text)) { return 'news'; }
          /* O-673 new column names */
          if (/文娱动态/.test(text)) { return 'gossip'; }
          if (/星象与占卜|月相与当日一卦/.test(text)) { return 'astro'; }
          if (/要闻与热议/.test(text)) { return 'headlines'; }
          if (/活动与日历/.test(text)) { return 'events'; }
          if (/健身减脂餐/.test(text)) { return 'meal'; }
          if (/金句|一诗/.test(text)) { return 'quote'; }
          if (/AI|Agent/.test(text)) { return 'ai'; }
          if (/天文知识/.test(text)) { return 'astronomy'; }
          if (/番讯与业界|业界纪事|新番小讯|新番快讯/.test(text)) { return 'flashnews'; }
          if (/一漫/.test(text)) { return 'anime'; }
          if (/耳畔晨曲|一曲/.test(text)) { return 'song'; }
          var m = text.match(/第([一二三四五六七八九十]+)节/);
          if (m) {
            var n = cnNum(m[1]);
            var is18 = box && box.querySelector('section.blk[id$="-flashnews"]') && !box.querySelector('section.blk[id$="-tarot"]');
            var hasAgent = box && box.querySelector('section.blk[id$="-agent"], section.blk[id="s-agent"]');
            var table = is18 ? KEYBYNO18 : (hasAgent ? KEYBYNO24 : KEYBYNO);
            if (n >= 1 && n <= table.length) { return table[n - 1]; }
          }
          return null;
        }
        var RE = /详见[^。；，、：]{0,20}|详情见“[^”]{2,26}”[^。；，、]{0,10}|见“(今日活动预告|民生|体育速递[^”]*)”[^。；，、]{0,10}|(?:详见|见)\s*\d{1,2}\s*月\s*\d{1,2}\s*日那期|见昨日简报|11\s*月\s*12\s*日那期/g;
        function issueBox(node) {
          var b = node.parentNode;
          while (b && b !== document.body) {
            if (b.id === 'view-latest' || (b.classList && b.classList.contains('issue-panel'))) { return b; }
            b = b.parentNode;
          }
          return null;
        }
        function issueDate(box) {
          var btn = box.querySelector('.copy-link-btn[data-copy-date]');
          return btn ? btn.getAttribute('data-copy-date') : null;
        }
        function sectionId(box, key) {
          var secs = box.querySelectorAll('section.blk[id]');
          for (var i = 0; i < secs.length; i++) {
            var id = secs[i].id;
            if (id === 's-' + key || id.slice(id.length - key.length - 1) === '-' + key) { return id; }
          }
          return null;
        }
        function makeLink(text, href, gotoDate) {
          var a = document.createElement('a');
          a.className = 'xref';
          a.href = href;
          a.textContent = text;
          if (gotoDate) {
            a.setAttribute('data-goto-date', gotoDate);
            a.addEventListener('click', function (e) {
              /* R2-O273: only intercept a plain primary-button click;
                 Ctrl/Cmd/Shift/Alt or non-primary clicks keep the
                 browser's native new-tab/window behaviour on the
                 canonical #YYYY-MM-DD href. */
              if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) { return; }
              e.preventDefault();
              var item = document.querySelector('.arch-item[data-open-date="' + gotoDate + '"]');
              if (item) { item.click(); }
              else if (typeof window.__showLoadStatus === 'function') { /* O-687 */
                window.__showLoadStatus('error', '未找到 ' + gotoDate + ' 的简报。');
              }
            });
          }
          return a;
        }
        function linkify(node) {
          var text = node.nodeValue;
          RE.lastIndex = 0;
          var m, last = 0, frag = null;
          while ((m = RE.exec(text)) !== null) {
            var raw = m[0];
            var trail = '';
            var tm = raw.match(/[。）]+$/);
            if (tm) { trail = tm[0]; raw = raw.slice(0, raw.length - trail.length); }
            if (!raw) { continue; }
            var box = issueBox(node);
            if (!box) { return; }
            var link = null;
            var dm = raw.match(/(\d{1,2})\s*月\s*(\d{1,2})\s*日那期/);
            if (/昨日简报/.test(raw)) {
              var d0 = issueDate(box);
              if (d0) {
                var dt = new Date(Number(d0.slice(0, 4)), Number(d0.slice(5, 7)) - 1, Number(d0.slice(8, 10)) - 1);
                var gd = dt.getFullYear() + '-' + ('0' + (dt.getMonth() + 1)).slice(-2) + '-' + ('0' + dt.getDate()).slice(-2);
                if (document.querySelector('.arch-item[data-open-date="' + gd + '"]')) { link = makeLink(raw, '#' + gd, gd); } /* O-679 */
              }
            } else if (dm) {
              /* O-676/O-677/O-678/O-679: any month, year from this issue, real calendar + archive check. */
              var d1 = issueDate(box);
              var yr = d1 ? Number(d1.slice(0, 4)) : new Date().getFullYear();
              /* R2-O272: full month-day comparison; a same-month
                 future day also belongs to last year. Equal month-day
                 keeps this year (same-day reference, archive check
                 remains the backstop). */
              if (d1 && Number(dm[1]) * 100 + Number(dm[2]) >
                  Number(d1.slice(5, 7)) * 100 + Number(d1.slice(8, 10))) { yr -= 1; }
              var cand = new Date(yr, Number(dm[1]) - 1, Number(dm[2]));
              var gd2 = yr + '-' + ('0' + dm[1]).slice(-2) + '-' + ('0' + dm[2]).slice(-2);
              if (cand.getMonth() === Number(dm[1]) - 1 && cand.getDate() === Number(dm[2]) &&
                  document.querySelector('.arch-item[data-open-date="' + gd2 + '"]')) {
                link = makeLink(raw, '#' + gd2, gd2);
              } else { continue; }
            } else {
              var key = keyFor(raw, box);
              if (!key) { continue; }
              var id = sectionId(box, key);
              if (!id) { continue; }
              link = makeLink(raw, '#' + id, null);
            }
            if (!link) { continue; }
            if (!frag) { frag = document.createDocumentFragment(); }
            frag.appendChild(document.createTextNode(text.slice(last, m.index)));
            frag.appendChild(link);
            if (trail) { frag.appendChild(document.createTextNode(trail)); }
            last = m.index + m[0].length;
          }
          if (frag) {
            frag.appendChild(document.createTextNode(text.slice(last)));
            node.parentNode.replaceChild(frag, node);
          }
        }
        var boxes = [];
        var latest = document.getElementById('view-latest');
        if (latest) { boxes.push(latest); }
        var panels = document.querySelectorAll('.issue-panel');
        for (var p = 0; p < panels.length; p++) { boxes.push(panels[p]); }
        /* [95+ L2] 单面板 linkify：ensurePanel 水合新加载的期面板时复用同一逻辑。
           已 linkify 的文本进了 <a>，acceptNode 会拒掉，重复调用无副作用。
           生成的 data-goto-date 链接点的是 .arch-item（走 part-05 异步 showIssue）。 */
        function linkifyPanel(box) {
          var walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT, {
            acceptNode: function (n) {
              if (!/详见|详情见|见“|昨日简报|\d{1,2}\s*月\s*\d{1,2}\s*日那期/.test(n.nodeValue)) { return NodeFilter.FILTER_REJECT; }
              var el = n.parentNode;
              while (el && el !== box) {
                if (el.tagName === 'A' || el.tagName === 'SCRIPT' || el.tagName === 'BUTTON' || el.tagName === 'CODE' || el.tagName === 'PRE') /* O-689 */ { return NodeFilter.FILTER_REJECT; }
                el = el.parentNode;
              }
              return NodeFilter.FILTER_ACCEPT;
            }
          });
          var nodes = [];
          while (walker.nextNode()) { nodes.push(walker.currentNode); }
          for (var t = 0; t < nodes.length; t++) { linkify(nodes[t]); }
        }
        window.__linkifyPanel = linkifyPanel;
        for (var b = 0; b < boxes.length; b++) {
          linkifyPanel(boxes[b]);
        }
      })();

      /* Archive date quick-jump, Chinese selects 2026-11-09c (additive):
         replaces the native <input type="date">, whose placeholder and
         display follow the browser/OS locale (it kept rendering as
         mm/dd/yyyy). Three plain selects — 年 / 月 / 日 — always display
         in Chinese on every browser. Year/month only update options and text (R2-O261);
         picking a day (or the 打开这一期 button) writes it out in
         Chinese （如 2026年11月2日） beside the selects, then opens that
         issue through the same .arch-item click the archive list uses;
         a date with no issue shows the existing 这一天没有简报 note. */
      (function () {
        var ySel = document.getElementById('dj-year');
        var mSel = document.getElementById('dj-month');
        var dSel = document.getElementById('dj-day');
        var cur = document.getElementById('date-jump-cur');
        var note = document.getElementById('date-jump-note');
        var openBtn = document.getElementById('dj-open');
        if (!ySel || !mSel || !dSel) { return; }
        function addOpt(sel, val, label) {
          var o = document.createElement('option');
          o.value = val; o.textContent = label;
          sel.appendChild(o);
        }
        /* Batch 1 (2026-12-01, D19): options come from the issues
           actually on the page — no empty year/month/day combos. */
        var archDates = [];
        var archItems = document.querySelectorAll('.arch-item[data-open-date]');
        for (var ai = 0; ai < archItems.length; ai++) { archDates.push(archItems[ai].getAttribute('data-open-date')); }
        archDates.sort();
        var byYear = {};
        for (var aj = 0; aj < archDates.length; aj++) {
          var pp = archDates[aj].split('-');
          var yy = pp[0], mm = Number(pp[1]), dd = Number(pp[2]);
          if (!byYear[yy]) { byYear[yy] = {}; }
          if (!byYear[yy][mm]) { byYear[yy][mm] = []; }
          byYear[yy][mm].push(dd);
        }
        function fillMonths(y) {
          mSel.innerHTML = '';
          var months = byYear[y] ? Object.keys(byYear[y]).map(Number).sort(function (a, b) { return a - b; }) : [];
          for (var mi = 0; mi < months.length; mi++) { addOpt(mSel, String(months[mi]), months[mi] + '月'); }
        }
        function fillDays(y, m) {
          dSel.innerHTML = '';
          var days = (byYear[y] && byYear[y][m]) ? byYear[y][m] : [];
          for (var di = 0; di < days.length; di++) { addOpt(dSel, String(days[di]), days[di] + '日'); }
        }
        function pad(n) { return ('0' + n).slice(-2); }
        /* R2-O261/O262: text sync split from navigation. */
        function updateCur() {
          if (!cur) { return; }
          if (!ySel.value || !mSel.value || !dSel.value) { cur.textContent = ''; return; }
          cur.textContent = Number(ySel.value) + '年' + Number(mSel.value) + '月' + Number(dSel.value) + '日';
        }
        var latestDs = archDates.length ? archDates[archDates.length - 1] : new Date().toISOString().slice(0,10);
        var lp2 = latestDs.split('-');
        ySel.innerHTML = '';
        for (var yk in byYear) { addOpt(ySel, yk, yk + '年'); }
        ySel.value = lp2[0];
        fillMonths(lp2[0]);
        mSel.value = String(Number(lp2[1]));
        fillDays(lp2[0], Number(lp2[1]));
        dSel.value = String(Number(lp2[2]));
        updateCur();
        function onPick() {
          if (!ySel.value || !mSel.value || !dSel.value) {
            if (cur) { cur.textContent = ''; }
            if (note) { note.hidden = true; }
            return;
          }
          var ds = ySel.value + '-' + pad(Number(mSel.value)) + '-' + pad(Number(dSel.value));
          updateCur();
          var target = document.querySelector('.arch-item[data-open-date="' + ds + '"]');
          if (target) {
            if (note) { note.hidden = true; }
            target.click();
          } else if (note) {
            note.hidden = false;
          }
        }
        ySel.addEventListener('change', function () {
          fillMonths(ySel.value);
          if (mSel.options.length) { mSel.value = mSel.options[0].value; }
          fillDays(ySel.value, Number(mSel.value));
          if (dSel.options.length) { dSel.value = dSel.options[0].value; }
          if (note) { note.hidden = true; }
          updateCur();
        });
        mSel.addEventListener('change', function () {
          fillDays(ySel.value, Number(mSel.value));
          if (dSel.options.length) { dSel.value = dSel.options[0].value; }
          if (note) { note.hidden = true; }
          updateCur();
        });
        dSel.addEventListener('change', function () { updateCur(); onPick(); });
        if (openBtn) { openBtn.addEventListener('click', onPick); }
      })();

      /* Issue title line (additive): every issue — the latest one
         included — opens with one prominent title line in the form
         “2026年11月10日 · 星期二 · 农历十月初二”: Gregorian date,
         weekday, lunar date, and no site name (the masthead already
         carries it). The same format heads the archive entries, the
         collections rows and the weekly-review day heads. The ten
         issues on this page ship with the line already in their
         markup; this pass derives the identical line for any panel
         that lacks it — date from the panel id / data-copy-date,
         weekday computed from that date, lunar date read from the
         issue's own text (its §10 阴历 line or sub-line) or from its
         archive entry — so an issue added later in the same markup
         pattern gets the line automatically. Idempotent and
         conservative: a title that already carries “· 星期 · 农历”
         is left untouched, and when no lunar date can be found on
         the page the panel is left exactly as it is. */
      (function () {
        var WD = ['日', '一', '二', '三', '四', '五', '六'];
        function lunarOf(text) {
          if (!text) { return null; }
          var m = text.match(/农历[^年（）]*年([^（）·，；]+)/);
          if (m && /月/.test(m[1])) { return m[1].replace(/\s+/g, ''); }
          m = text.match(/农历([^ —·，；]+)/);
          return m ? m[1] : null;
        }
        function titleHTML(ds, lunar) {
          var p = ds.split('-');
          var dt = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
          /* O-667: reject overflow dates like 2026-02-31. */
          if (isNaN(dt.getTime()) || !lunar || dt.getFullYear() !== Number(p[0]) || dt.getMonth() !== Number(p[1]) - 1 || dt.getDate() !== Number(p[2])) { return null; }
          lunar = String(lunar).replace(/[<>&"']/g, ''); /* O-671 */
          return '<span class="nw">' + p[0] + '年' + Number(p[1]) + '月' + Number(p[2]) + '日</span>' +
            ' · <span class="nw">星期' + WD[dt.getDay()] + '</span>' +
            ' · <span class="nw">农历' + lunar + '</span>';
        }
        /* Archive entries first: the entry title takes the same
           format, and the lunar days found there serve as the
           fallback source for the panels below. */
        var archLunar = {};
        var items = document.querySelectorAll('.arch-item[data-open-date]');
        for (var i = 0; i < items.length; i++) {
          var dsA = items[i].getAttribute('data-open-date');
          var dEl = items[i].querySelector('.d');
          var sumEl = items[i].querySelector('.sum');
          var lun = lunarOf(dEl ? dEl.textContent : '') || lunarOf(sumEl ? sumEl.textContent : '');
          if (lun) { archLunar[dsA] = lun; }
          if (dEl && lun && dEl.textContent.indexOf('农历') === -1) {
            var hA = titleHTML(dsA, lun);
            if (hA) { dEl.innerHTML = hA; }
            if (sumEl) {
              sumEl.textContent = sumEl.textContent.replace(/^\d{4} 年 · 星期. · 农历\S+ —— /, '');
            }
          }
        }
        function fixPanel(box, ds) {
          if (!box || !ds) { return; }
          var dateEl = box.querySelector('.issue-date');
          if (dateEl && dateEl.textContent.indexOf('农历') !== -1 && dateEl.textContent.indexOf('·') !== -1) { return; }
          var subEl = box.querySelector('.issue-sub');
          var astroEl = box.querySelector('section.blk[id$="-astro"], section.blk[id$="-tarot"]');
          var lun = lunarOf(subEl ? subEl.textContent : '') || lunarOf(astroEl ? astroEl.textContent : '') || archLunar[ds]; /* O-668 scoped */
          var h = titleHTML(ds, lun);
          if (!h) { return; }
          var head = box.querySelector('.issue-head');
          if (!head) {
            head = document.createElement('div');
            head.className = 'issue-head';
            var wrap = document.createElement('div');
            dateEl = document.createElement('div');
            dateEl.className = 'issue-date serif';
            wrap.appendChild(dateEl);
            head.appendChild(wrap);
            box.insertBefore(head, box.firstChild);
          }
          if (!dateEl) { /* O-670: head exists but no .issue-date */
            dateEl = document.createElement('div');
            dateEl.className = 'issue-date serif';
            head.insertBefore(dateEl, head.firstChild);
          }
          dateEl.innerHTML = h;
          var sub = box.querySelector('.issue-sub');
          if (sub && sub.textContent.indexOf('农历') === 0) {
            var rest = sub.textContent.replace(/^农历[^·]*·\s*/, '');
            if (rest) { sub.textContent = rest; }
            else if (sub.parentNode) { sub.parentNode.removeChild(sub); }
          }
        }
        /* [95+ L2] fixPanel 已是单面板函数：直接挂 window 供 ensurePanel 水合时复用。 */
        window.__fixPanel = fixPanel;
        var latest = document.getElementById('view-latest');
        var lb = latest ? latest.querySelector('[data-copy-date]') : null;
        fixPanel(latest, lb ? lb.getAttribute('data-copy-date') : null);
        var panels = document.querySelectorAll('.issue-panel[id^="view-"]');
        for (var j = 0; j < panels.length; j++) {
          fixPanel(panels[j], panels[j].id.slice(5));
        }
      })();

      /* Masthead follows the open issue 2026-11-09c (additive): the
         masthead date line and the tabs-row cutoff line name the issue
         currently open — the same behaviour the footer already has —
         instead of always naming the latest issue. Returning to the
         latest issue restores the original masthead line verbatim.
         [R2-O014] 页眉按实际可见面板同步（学 part-13 页脚 MutationObserver
         范式），删点击/深链乐观更新：往期加载失败或未知日期回归档时正文
         停在原期，页眉也停在原期，不再与正文/页脚三处矛盾。观察 main
         子树 hidden 变化，新水合面板插入后 unhide 同样被观察到。
         [R2-O015] 截稿文案读构建内联映射 __ISSUE_CUTOFF_LABELS__（权威源
         extract-manifest 每期 cutoffLabel），删三段式日期硬编码——旧版把
         11 月 1-7、9 日补档期误标 08:10；补档型不写时刻，映射缺失不显示
         时刻（构建已强校验齐全，运行时只作防御）。 */
      (function () {
        var sub = document.getElementById('mast-sub');
        var upd = document.getElementById('mast-upd');
        if (!sub || !upd) { return; }
        var latestBtn16 = document.querySelector('#view-latest .copy-link-btn[data-copy-date]');
        var LATEST = latestBtn16 ? latestBtn16.getAttribute('data-copy-date') : '';
        var origSub = sub.innerHTML;
        var origUpd = upd.textContent;
        var WD = ['日', '一', '二', '三', '四', '五', '六'];
        function cutoffText(ds) {
          var map = window.__ISSUE_CUTOFF_LABELS__ || {};
          var label = map[ds];
          var p = ds.split('-');
          if (!label) { return '本期数据截至时刻未标注'; }
          if (/^([01]?\d|2[0-3]):[0-5]\d$/.test(label)) {
            return '本期数据截至 ' + Number(p[1]) + ' 月 ' + Number(p[2]) + ' 日 ' + label + ' 前后';
          }
          if (label === '历史补录') { return '本期为历史补录（事后整理），无当日截稿时刻'; }
          if (label === '事后整理') { return '本期为事后整理版，无当日截稿时刻'; }
          return '本期为' + label + '，无当日截稿时刻';
        }
        function setIssue(ds) {
          if (!ds) { return; }
          if (ds === LATEST) {
            sub.innerHTML = origSub;
            var map = window.__ISSUE_CUTOFF_LABELS__ || {};
            /* 模板原文与映射一致时保留原文（零填充格式），不一致以映射为准。 */
            /* [R2-O265] 映射缺失统一降级未标注，不保留未经映射确认的模板原文。 */
            var _pp = ds.split('-');
            var _dateMark = Number(_pp[1]) + ' 月 ' + Number(_pp[2]) + ' 日';
            upd.textContent = !map[ds] ? cutoffText(ds)
              : ((origUpd.indexOf(map[ds]) === -1 || origUpd.indexOf(_dateMark) === -1) ? cutoffText(ds) : origUpd);
            return;
          }
          var p = ds.split('-');
          var dt = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
          if (isNaN(dt.getTime())) { return; }
          var label = p[0] + ' 年 ' + Number(p[1]) + ' 月 ' + Number(p[2]) + ' 日（星期' + WD[dt.getDay()] + '）';
          sub.innerHTML = '<span>本期：<b class="nw">' + label + '</b></span>';
          upd.textContent = cutoffText(ds);
        }
        /* [R2-O266] 快照键缓存：期次未变的 hidden 变化（展开折叠/号外
           切换等）直接跳过刊头重写；观察范围保留子树不变（O014）。 */
        var lastSyncedKey = '';
        function syncMasthead() {
          var panels = document.querySelectorAll('main.wrap > [role="tabpanel"]');
          var active = null;
          for (var i = 0; i < panels.length; i++) {
            if (!panels[i].hidden) { active = panels[i]; break; }
          }
          if (!active) { return; }
          var m = active.id.match(/^view-(\d{4}-\d{2}-\d{2})$/);
          /* 非期数视图（合集/号外等）按最新一期，与旧 tab 点击口径一致。 */
          var ds = (active.id === 'view-latest' || !m) ? LATEST : m[1];
          var key = active.id + '|' + ds + '|' + (ds === LATEST ? 'latest' : 'archive');
          if (key === lastSyncedKey && sub.isConnected && upd.isConnected) { return; }
          lastSyncedKey = key;
          setIssue(ds);
        }
        window.__syncMastheadDate = syncMasthead;
        if (window.MutationObserver) {
          var mmo = new MutationObserver(syncMasthead);
          var main = document.querySelector('main.wrap') || document.querySelector('main');
          if (main) {
            mmo.observe(main, { attributes: true, attributeFilter: ['hidden'], subtree: true });
          }
        }
        syncMasthead();
      })();
      /* Stale-issue banner (batch 1, 2026-12-01, D1): when the newest
         issue on the page is older than today (Beijing), say so above
         the tabs instead of silently showing yesterday's issue. The
         issue number is read from the latest issue's colophon; the
         copy is the agreed line, with the date shown when the gap is
         more than one day so "昨日" never goes stale. */
      (function () {
        var banner = document.getElementById('stale-banner');
        if (!banner) { return; }
        var latestBtn = document.querySelector('#view-latest .copy-link-btn[data-copy-date]');
        if (!latestBtn) { return; }
        var LATEST = latestBtn.getAttribute('data-copy-date');
        var col = document.querySelector('#view-latest .colophon');
        var cm = col ? col.textContent.match(/第\s*(\d+)\s*期/) : null;
        var label = cm ? '第 ' + cm[1] + ' 期' : '最新一期';
        function dsOf(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
        /* 包一补审 B1-03：横幅状态必须跟着北京时间走——旧版只在加载时
           算一次，页面开着跨了午夜就显示过期状态。每分钟重算一次，
           回到前台时也立刻重算（visibilitychange 单独不够，后台标签页
           的定时器会被节流；两者合用才覆盖“开着跨日”和“切回前台”）。 */
        function updateStaleBanner() {
          var now = new Date();
          var bj = new Date(now.getTime() + (now.getTimezoneOffset() + 480) * 60000);
          var today = dsOf(bj);
          if (LATEST >= today) { banner.hidden = true; return; }
          var lp = LATEST.split('-');
          var tp = today.split('-');
          var gap = Math.round((new Date(Number(tp[0]), Number(tp[1]) - 1, Number(tp[2])) - new Date(Number(lp[0]), Number(lp[1]) - 1, Number(lp[2]))) / 86400000);
          if (gap === 1) {
            banner.textContent = '今日刊尚未发布，当前展示昨日' + label + '｜每日 11:00 截稿后更新';
          } else {
            banner.textContent = '今日刊尚未发布，当前展示' + label + '（' + Number(lp[1]) + ' 月 ' + Number(lp[2]) + ' 日）｜每日 11:00 截稿后更新';
          }
          banner.hidden = false;
        }
        updateStaleBanner();
        window.setInterval(updateStaleBanner, 60000);
        document.addEventListener('visibilitychange', function () {
          if (!document.hidden) { updateStaleBanner(); }
        });
      })();

      /* 合集 / 本周回顾 / 每日一漫 / 随便看看 2026-11-09 (additive):
         The eight collections （读过 / 听过 / 英语 / 一诗 / AI 一招 · Agent 课 / 金句 / 天文 / Agent 合集）, the weekly
         review and the 每日一漫 tab (§23's own collection,
         added 2026-11-12, replacing the 合集's old 看过 group) are
         generated at runtime from the issue sections
         already on this page — every issue's 每日阅读 / 每日一曲 /
         每日一漫 / 每日金句 / 今日要闻， the latest issue included —
         so an issue added by the daily update appears in both
         automatically; nothing is copied or maintained by hand.
         The weekly review lists every Monday–Sunday week with
         issues on this page — complete weeks, plus the first partial
         week (from the first issue) and the current week in progress
         — newest week shown by default, with a picker at the top of
         the view to switch to any earlier week; a newly published
         issue joins the current week automatically. Opening an entry reuses the
         archive mechanism —
         it clicks that issue's .arch-item, then scrolls to the
         section — so the masthead / footer / search scripts follow
         along exactly as they do for archive navigation.
         [95+ L3, 2026-12-04: the rows/counts/weeks above are now
         pre-generated at build time into data/collections.json
         (scripts/build.mjs); this script reads the JSON and no longer
         scans the issue DOM at parse time. The inline expansion still
         clones the live section DOM on demand (getSectionNode).] */
      (function () {
        var WD = ['日', '一', '二', '三', '四', '五', '六'];
        function parseDate(ds) {
          var p = ds.split('-');
          return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
        }
        function fmtDay(ds) {
          var p = ds.split('-');
          return Number(p[1]) + ' 月 ' + Number(p[2]) + ' 日';
        }
        function fmtDayW(ds) {
          return fmtDay(ds) + '（周' + WD[parseDate(ds).getDay()] + '）';
        }
        /* Issue titles in the same format as the title line at the
           top of every issue: 公历日期 · 星期 · 农历日期. The lunar
           day comes from data/collections.json (built from the archive
           list, which already carries it in every entry's title line);
           nothing is invented here. */
        var lunarByDate = {}; /* ds -> 农历日（如“十月廿五”），来自 collections.json */
        var dates = []; /* 归档日期，升序；来自 collections.json（与旧版读 .arch-item 的口径一致：最新一期不在归档里时不含它） */
        var latestDate = null;
        var data = {}; /* ds -> { reading, song, anime, poem, agent, astronomy, quote, quoteColl, headlines, flashnews, quickread } */
        var COLL = null; /* data/collections.json 的 payload（或 monolith 下的 window.__COLLECTIONS_DATA__） */
        function fmtTitle(ds) {
          var p = ds.split('-');
          var s = p[0] + '年' + Number(p[1]) + '月' + Number(p[2]) + '日 · 星期' + WD[parseDate(ds).getDay()];
          if (lunarByDate[ds]) { s += ' · 农历' + lunarByDate[ds]; }
          return s;
        }

        /* ---------- data: build-time pregen (95+ L3, 2026-12-04) ----------
           （旧版：解析时扫全部 34 期 DOM 现采 data[ds]，见本文件旧 :56-265。）
           现在：构建时由 scripts/build.mjs 产出 data/collections.json
           （标题元数据 only；全文展开仍走运行时克隆，见 getSectionNode），
           运行时只读 JSON，不再全局扫描期数 DOM。english / ai 两字段
           没有任何视图渲染，故 JSON 里没有，data 里也不重建。 */
        var latestBox = document.getElementById('view-latest');
        function buildDataFromCollections(c) {
          dates = (c.dates || []).slice().sort();
          latestDate = c.latestDate || (dates.length ? dates[dates.length - 1] : null);
          lunarByDate = c.lunarByDate || {};
          var byKey = {};
          function put(ds, key, v) {
            if (!byKey[ds]) { byKey[ds] = {}; }
            byKey[ds][key] = v;
          }
          (c.groups || []).forEach(function (g) {
            (g.rows || []).forEach(function (r) {
              put(r.ds, g.key, { title: r.title, sub: r.sub || '' });
            });
          });
          ((c.anime && c.anime.rows) || []).forEach(function (r) {
            var v = { title: r.title, sub: r.sub || '' };
            if (r.syn) { v.syn = r.syn; }
            put(r.ds, 'anime', v);
          });
          ((c.agent && c.agent.rows) || []).forEach(function (r) {
            var v2 = { title: r.title, sub: r.sub || '' };
            if (r.tool) { v2.tool = r.tool; }
            put(r.ds, 'agent', v2);
          });
          data = {};
          for (var i = 0; i < dates.length; i++) {
            var ds = dates[i];
            var e = byKey[ds] || {};
            var rec = {};
            if (e.reading) { rec.reading = e.reading; }
            if (e.song) { rec.song = e.song; }
            if (e.anime) { rec.anime = e.anime; }
            if (e.poem) { rec.poem = e.poem; }
            if (e.agent) { rec.agent = e.agent; }
            if (e.astronomy) { rec.astronomy = e.astronomy; }
            if (e.quoteColl) {
              rec.quote = { q: e.quoteColl.title, from: e.quoteColl.sub };
              rec.quoteColl = e.quoteColl;
            }
            var bd = (c.byDate && c.byDate[ds]) || {};
            if (bd.headlines) { rec.headlines = bd.headlines; }
            if (bd.flashnews) { rec.flashnews = bd.flashnews; }
            if (bd.quickread) { rec.quickread = bd.quickread; }
            data[ds] = rec;
          }
        }
        /* ---------- section lookup (panel-scoped, no global scan) ----------
           详情展开的克隆源：先找本期已在页上的面板（split-static 现状：
           全部期数都内联在页上）；不在页上时，若 L1 的面板加载器已挂
           window.__ensureIssuePanel 就用它，否则按需取期文件、离线解析
           （不插进页面，不与加载器将来的插入冲突）。 */
        function panelEl(ds) {
          if (ds === latestDate) { return latestBox; }
          return document.getElementById('view-' + ds);
        }
        function findSectionIn(root, key) {
          var secs = root.querySelectorAll('section.blk[id]');
          for (var i = 0; i < secs.length; i++) {
            var id = secs[i].id;
            if (id === 's-' + key || id.slice(id.length - key.length - 1) === '-' + key) { return secs[i]; }
          }
          return null;
        }
        function findDetailNode(root, key) {
          var sec = findSectionIn(root, key);
          if (sec) { return { node: sec, jumpKey: key }; }
          /* 033 期起的合并栏（包二 P2-01）：后并入的栏没有独立 section，
             内容在前栏的子块里（.sub-poem / .sub-agent / .sub-flashnews）。
             只展开子块本身、不展开整栏；「在当期查看」跳父栏。旧期仍走独立栏，不变。 */
          var subMap = { poem: ['quote', '.sub-poem'], agent: ['ai', '.sub-agent'], flashnews: ['song', '.sub-flashnews'] };
          var sm = subMap[key];
          if (sm) {
            var parent = findSectionIn(root, sm[0]);
            if (parent) {
              var sub = parent.querySelector(sm[1]);
              if (sub) { return { node: sub, jumpKey: sm[0] }; }
            }
          }
          return null;
        }
        /* R2-O242: the direct-fetch fallback (only reachable when
           part-05's loader is missing) must honour the same
           contract as the normal path: build-version query param
           plus SHA-256 verification against the issues-manifest
           record. A missing record/hash or a mismatch resolves
           null (failure note + retry), never an unverified body.
           Only when the verifier itself is gone (part-05 failed
           to load) does it degrade to the R2-O146 static-reading
           strip before parsing, so active content never lands. */
        function stripActiveContent(root) {
          var kill = root.querySelectorAll(
            'script, iframe, object, embed, form, meta, base, link, style, ' +
            'title, noscript, template, frame, frameset, applet');
          for (var i = 0; i < kill.length; i++) {
            if (kill[i].remove) { kill[i].remove(); }
            else if (kill[i].parentNode) { kill[i].parentNode.removeChild(kill[i]); }
          }
          var all = root.querySelectorAll('*');
          for (var j = 0; j < all.length; j++) {
            var attrs = all[j].attributes;
            if (!attrs) { continue; }
            for (var a = attrs.length - 1; a >= 0; a--) {
              var name = attrs[a].name.toLowerCase();
              var val = attrs[a].value.replace(/[\t\r\n]/g, '').trim().toLowerCase();
              var urlAttr = (name === 'href' || name === 'src' ||
                             name === 'action' || name === 'poster' ||
                             name === 'cite' || name === 'background' ||
                             name === 'data' || name === 'xlink:href');
              var scheme = /^([a-z][a-z0-9+.-]*):/.exec(val);
              if (name.indexOf('on') === 0 || name === 'style' ||
                  name === 'srcdoc' || name === 'formaction' ||
                  name === 'srcset' ||
                  (urlAttr && scheme &&
                   !/^(https?|mailto|tel)$/.test(scheme[1]) &&
                   !(scheme[1] === 'data' && val.indexOf('data:image/') === 0))) {
                all[j].removeAttribute(attrs[a].name);
              }
            }
          }
        }
        function parseFallbackSection(html, key, unverified) {
          if (unverified && typeof window.__makeFragment === 'function') {
            return findDetailNode(window.__makeFragment(html, true), key);
          }
          var doc = new window.DOMParser().parseFromString(html, 'text/html');
          if (unverified) { stripActiveContent(doc); }
          return findDetailNode(doc, key);
        }
        function getSectionNode(ds, key) {
          var panel = panelEl(ds);
          if (panel) { return Promise.resolve(findDetailNode(panel, key)); }
          if (typeof window.__ensureIssuePanel === 'function') {
            return Promise.resolve(window.__ensureIssuePanel(ds)).then(function (p) {
              return p ? findDetailNode(p, key) : null;
            }).catch(function () { return null; });
          }
          var url = (COLL && COLL.files) ? COLL.files[ds] : null;
          if (!url || typeof window.DOMParser === 'undefined' || typeof window.fetch !== 'function') {
            return Promise.resolve(null);
          }
          var ver = (typeof window.__BUILD_VERSION__ === 'string' && window.__BUILD_VERSION__)
            ? ((url.indexOf('?') === -1 ? '?' : '&') + 'v=' +
               encodeURIComponent(window.__BUILD_VERSION__)) : '';
          var fetcher = (typeof window.__fetchWithTimeout === 'function')
            ? window.__fetchWithTimeout : window.fetch; /* R2-O110 */
          return fetcher(url + ver).then(function (res) {
            if (!res.ok) { throw new Error('HTTP ' + res.status); }
            return res.text();
          }).then(function (html) {
            if (typeof window.__verifyFragmentHash !== 'function') {
              return parseFallbackSection(html, key, true);
            }
            var manifestP;
            if (typeof window.__getIssuesManifest === 'function') {
              manifestP = Promise.resolve(window.__getIssuesManifest());
            } else if (window.__VERIFIED_MANIFEST__) {
              manifestP = Promise.resolve(window.__VERIFIED_MANIFEST__);
            } else if (window.__MANIFEST_PROMISE__) {
              manifestP = Promise.resolve(window.__MANIFEST_PROMISE__);
            } else {
              manifestP = Promise.resolve(null);
            }
            return manifestP.then(function (manifest) {
              var rec = null;
              if (manifest && Array.isArray(manifest.issues)) {
                for (var i = 0; i < manifest.issues.length; i++) {
                  if (manifest.issues[i] && manifest.issues[i].date === ds) {
                    rec = manifest.issues[i]; break;
                  }
                }
              }
              if (!rec || typeof rec.sha256 !== 'string' || !rec.sha256) {
                return null; /* no record/hash: reject, never display */
              }
              return window.__verifyFragmentHash(html, rec.sha256)
                .then(function (ok) {
                  if (!ok) { return null; }
                  return parseFallbackSection(html, key, ok === 'unverified');
                });
            });
          }).catch(function () { return null; });
        }
        function sectionIdFor(ds, key) {
          var panel = panelEl(ds);
          if (!panel) { return null; }
          var sec = findSectionIn(panel, key);
          return sec ? sec.id : null;
        }
        /* ---------- pregen render entry ---------- */
        function setLoadingNotes() {
          var notes = [
            ['coll-root', '正在加载清赏雅集…'],
            ['anime-root', '正在加载番影留帧…'],
            ['industry-root', '正在加载业界纪事…'],
            ['agent-root', '正在加载 Agent 课札…'],
            ['wk-root', '正在加载七日回望…']
          ];
          for (var i = 0; i < notes.length; i++) {
            var root = document.getElementById(notes[i][0]);
            if (root) {
              while (root.firstChild) { root.removeChild(root.firstChild); } /* R2-O119: retry clears the error note */
              var p = document.createElement('p');
              p.className = 'note';
              p.textContent = notes[i][1];
              root.appendChild(p);
            }
          }
        }
        function setLoadErrorNotes() {
          /* R2-O119: reader-facing copy (no backend path) + local retry
             instead of forcing a whole-page refresh. file:// cannot
             fetch at all, so no retry button there. */
          var msg = '合集数据暂时未能加载，请检查网络后重试。';
          var ids = ['coll-root', 'anime-root', 'industry-root', 'agent-root', 'wk-root'];
          for (var i = 0; i < ids.length; i++) {
            var root = document.getElementById(ids[i]);
            if (!root) { continue; }
            while (root.firstChild) { root.removeChild(root.firstChild); }
            var p = document.createElement('p');
            p.className = 'note';
            p.textContent = msg;
            root.appendChild(p);
            if (window.location.protocol !== 'file:') {
              var retryBtn = document.createElement('button');
              retryBtn.type = 'button';
              retryBtn.className = 'coll-more-btn';
              retryBtn.textContent = '重试';
              retryBtn.addEventListener('click', function () { loadCollections(); });
              root.appendChild(retryBtn);
            }
          }
        }
        /* R2-O118/O119: idempotent, re-callable collections load.
           In-flight lock prevents duplicate renders/listeners on
           repeated retry clicks; a loaded payload is never refetched.
           The response must self-certify its build version (same
           contract as issues-manifest / search-index): a missing or
           mismatched buildVersion is a load failure, never rendered,
           so a stale collections.json cannot mix into a new shell.
           Monolith inline data is same-build by construction and
           bypasses this path entirely. */
        var collLoading = false;
        var collLoaded = false;
        function loadCollections(attempt) {
          window.__loadCollections = loadCollections;
          var tries = typeof attempt === 'number' ? attempt : 0;
          if (collLoading || collLoaded) { return; }
          if (typeof window.fetch !== 'function') { window.__collState = 'failed'; setLoadErrorNotes(); return; }
          collLoading = true; window.__collState = 'loading';
          if (tries === 0) { setLoadingNotes(); }
          var _ver = (typeof window.__BUILD_VERSION__ === 'string' && window.__BUILD_VERSION__)
            ? ('?v=' + encodeURIComponent(window.__BUILD_VERSION__)) : '';
          var fetchUrl = './data/collections.json' + _ver;
          var req = (typeof window.__fetchWithTimeout === 'function')
            ? window.__fetchWithTimeout(fetchUrl, { cache: 'default' }, 25000)
            : window.fetch(fetchUrl, { cache: 'default' }); /* R2-O110 */
          req.then(function (res) {
            if (!res.ok) { throw new Error('HTTP ' + res.status); }
            return res.json();
          }).then(function (c) {
            collLoading = false;
            if (!c || typeof c.buildVersion !== 'string' ||
                c.buildVersion !== window.__BUILD_VERSION__) {
              window.__collState = 'failed'; setLoadErrorNotes(); /* R2-O118: version conflict = failure */
              return;
            }
            renderFromCollections(c); /* R2-O119: throws -> catch, retry stays live */
            collLoaded = true; window.__collState = 'loaded';
          }).catch(function (err) {
            collLoading = false;
            collLoaded = false;
            var isStructural = err && err.message === 'collections structure invalid';
            if (!isStructural && tries < 1) {
              window.setTimeout(function () {
                if (!collLoaded && !collLoading) { loadCollections(tries + 1); }
              }, 600);
              return;
            }
            window.__collState = 'failed';
            setLoadErrorNotes();
          });
        }
        /* R2-O243: light deep structure validation, run before any
           DOM mutation. The top-level guard alone let malformed
           inner rows/spans throw mid-render (fetch path recovered
           via catch, but only after a transient half-render; the
           monolith inline call had no catch at all). Every field
           the renderers dereference is type-checked here; unknown
           extra fields stay allowed. */
        function validateCollectionsDeep(c) {
          function bad() { throw new Error('collections structure invalid'); }
          function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
          function isDs(v) { return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v); }
          function optStr(v) { return v === undefined || typeof v === 'string'; }
          function checkRows(rows) {
            if (!Array.isArray(rows)) { bad(); }
            for (var i = 0; i < rows.length; i++) {
              var r = rows[i];
              if (!isObj(r) || !isDs(r.ds) || typeof r.title !== 'string' ||
                  !optStr(r.sub) || !optStr(r.syn) || !optStr(r.tool)) { bad(); }
            }
          }
          var i, j;
          for (i = 0; i < c.dates.length; i++) {
            if (!isDs(c.dates[i])) { bad(); }
          }
          if (c.latestDate !== undefined && c.latestDate !== null &&
              !isDs(c.latestDate)) { bad(); }
          for (i = 0; i < c.groups.length; i++) {
            if (!isObj(c.groups[i]) || typeof c.groups[i].key !== 'string' ||
                !c.groups[i].key) { bad(); }
            checkRows(c.groups[i].rows);
          }
          checkRows(c.anime.rows);
          checkRows(c.agent.rows);
          if (!Array.isArray(c.weeks.spans)) { bad(); }
          for (i = 0; i < c.weeks.spans.length; i++) {
            var span = c.weeks.spans[i];
            if (!isObj(span) || !Array.isArray(span.days) ||
                span.days.length === 0) { bad(); }
            for (j = 0; j < span.days.length; j++) {
              if (!isDs(span.days[j])) { bad(); }
            }
            if (span.keyItems !== undefined) {
              if (!Array.isArray(span.keyItems)) { bad(); }
              for (j = 0; j < span.keyItems.length; j++) {
                var it = span.keyItems[j];
                if (!isObj(it) || typeof it.t !== 'string' ||
                    !isDs(it.ds) || !optStr(it.href)) { bad(); }
              }
            }
          }
          if (c.byDate !== undefined) {
            if (!isObj(c.byDate)) { bad(); }
            for (var ds in c.byDate) {
              var bd = c.byDate[ds];
              if (!isObj(bd)) { bad(); }
              if (bd.headlines !== undefined) {
                if (!Array.isArray(bd.headlines)) { bad(); }
                for (i = 0; i < bd.headlines.length; i++) {
                  var h = bd.headlines[i];
                  if (!isObj(h) || typeof h.cat !== 'string' ||
                      !Array.isArray(h.titles)) { bad(); }
                  for (j = 0; j < h.titles.length; j++) {
                    if (typeof h.titles[j] !== 'string') { bad(); }
                  }
                }
              }
              if (bd.flashnews !== undefined) {
                if (!Array.isArray(bd.flashnews)) { bad(); }
                for (i = 0; i < bd.flashnews.length; i++) {
                  if (typeof bd.flashnews[i] !== 'string') { bad(); }
                }
              }
              if (bd.quickread !== undefined) {
                if (!Array.isArray(bd.quickread)) { bad(); }
                for (i = 0; i < bd.quickread.length; i++) {
                  var q = bd.quickread[i];
                  if (!isObj(q) || typeof q.t !== 'string' ||
                      !optStr(q.href)) { bad(); }
                }
              }
            }
          }
          if (c.industry !== undefined) {
            if (!isObj(c.industry) || !Array.isArray(c.industry.items)) { bad(); }
            for (i = 0; i < c.industry.items.length; i++) {
              var ind = c.industry.items[i];
              if (!isObj(ind) || typeof ind.id !== 'string' || !ind.id ||
                  typeof ind.date !== 'string' || typeof ind.kind !== 'string' ||
                  typeof ind.title !== 'string' || !optStr(ind.summary) ||
                  !optStr(ind.dateLabel) || !optStr(ind.kindLabel) ||
                  !optStr(ind.issueDs) || !optStr(ind.issueNo) ||
                  !optStr(ind.sectionId) || !optStr(ind.origin)) { bad(); }
              if (ind.sources !== undefined) {
                if (!Array.isArray(ind.sources)) { bad(); }
                for (j = 0; j < ind.sources.length; j++) {
                  var s = ind.sources[j];
                  if (!isObj(s) || typeof s.label !== 'string' || !optStr(s.url)) { bad(); }
                }
              }
            }
          }
          if (c.lunarByDate !== undefined && !isObj(c.lunarByDate)) { bad(); }
          if (c.files !== undefined && !isObj(c.files)) { bad(); }
        }
        function renderFromCollections(c) {
          /* R2-O119 minimal structure guard (O108/O127 contract): a
             version-correct but malformed payload must fail into the
             retry path, not half-render. Types per build output:
             dates/groups arrays; anime/agent/weeks objects. */
          if (!c || typeof c !== 'object' || Array.isArray(c) ||
              !Array.isArray(c.dates) || !Array.isArray(c.groups) ||
              !c.anime || typeof c.anime !== 'object' || Array.isArray(c.anime) ||
              !c.agent || typeof c.agent !== 'object' || Array.isArray(c.agent) ||
              !c.weeks || typeof c.weeks !== 'object' || Array.isArray(c.weeks)) {
            throw new Error('collections structure invalid');
          }
          validateCollectionsDeep(c); /* R2-O243: before any DOM change */
          closeCollDetail(); /* R2-O115/O116: re-render kills any open/pending detail */
          COLL = c;
          renderedViews = { coll: false, anime: false, agent: false, weekly: false };
          idleRenderScheduled = false;
          buildDataFromCollections(c);
          if (window.__COLLECTIONS_DATA__) {
            renderOneCollectionsView('coll');
            renderOneCollectionsView('anime');
            renderOneCollectionsView('agent');
            renderOneCollectionsView('weekly');
            return;
          }
          var vColl = document.getElementById('view-collections');
          var vAnime = document.getElementById('view-anime');
          var vAgent = document.getElementById('view-agent');
          var vWk = document.getElementById('view-weekly');
          if (vColl && !vColl.hidden) { renderOneCollectionsView('coll'); }
          if (vAnime && !vAnime.hidden) { renderOneCollectionsView('anime'); }
          if (vAgent && !vAgent.hidden) { renderOneCollectionsView('agent'); }
          if (vWk && !vWk.hidden) { renderOneCollectionsView('weekly'); }
          scheduleIdleCollectionsRender();
        }
        var renderedViews = { coll: false, anime: false, agent: false, weekly: false };
        var idleRenderScheduled = false;
        function renderOneCollectionsView(kind) {
          if (!COLL || renderedViews[kind]) { return; }
          if (kind === 'coll') { renderedViews.coll = true; renderCollections(); }
          else if (kind === 'anime') { renderedViews.anime = true; renderAnime(); }
          else if (kind === 'agent') { renderedViews.agent = true; renderAgent(); }
          else if (kind === 'weekly') { renderedViews.weekly = true; renderWeekly(); }
        }
        window.__ensureCollectionsView = renderOneCollectionsView;
        function scheduleIdleCollectionsRender() {
          if (idleRenderScheduled || !COLL) { return; }
          idleRenderScheduled = true;
          var kinds = ['weekly', 'coll', 'anime', 'agent'];
          var idx = 0;
          function step() {
            while (idx < kinds.length && renderedViews[kinds[idx]]) { idx++; }
            if (idx >= kinds.length) { idleRenderScheduled = false; return; }
            renderOneCollectionsView(kinds[idx++]);
            if (idx < kinds.length) {
              if (typeof window.requestIdleCallback === 'function') {
                window.requestIdleCallback(step, { timeout: 2500 });
              } else {
                window.setTimeout(step, 80);
              }
            } else {
              idleRenderScheduled = false;
            }
          }
          if (typeof window.requestIdleCallback === 'function') {
            window.requestIdleCallback(step, { timeout: 2500 });
          } else {
            window.setTimeout(step, 400);
          }
        }

        /* ---------- open an issue at a section (archive mechanism) ---------- */
        function openIssue(ds, secId, origin) {
          if (origin && window.__setIssueOrigin) { window.__setIssueOrigin(origin); }
          var item = document.querySelector('.arch-item[data-open-date="' + ds + '"]');
          if (item) { item.click(); }
          /* R2-O013: capture the nav token after the synthetic click
             (showIssue bumps it synchronously); if the reader moves
             on before the delayed scroll fires, abandon it instead
             of dragging focus into a hidden panel. */
          var navTok = (typeof window.__getNavToken === 'function')
            ? window.__getNavToken() : undefined;
          function doScroll() {
            if (!secId) { return; }
            if (navTok !== undefined && typeof window.__getNavToken === 'function' &&
                navTok !== window.__getNavToken()) { return; }
            var el = document.getElementById(secId);
            if (el && !(el.closest && el.closest('[hidden]'))) {
              el.scrollIntoView({ behavior: (window.__scrollBehavior ? window.__scrollBehavior() : 'smooth'), block: 'start' }); /* R2-O044 */
              if (typeof window.__focusSection === 'function') { window.__focusSection(el); } /* R2-O040 */
            }
          }
          /* [95+ L3] 面板按需加载后，滚动须等面板就位；加载器未挂时沿用旧 480ms。 */
          if (typeof window.__ensureIssuePanel === 'function') {
            Promise.resolve(window.__ensureIssuePanel(ds)).then(function () { window.setTimeout(doScroll, 60); });
          } else {
            window.setTimeout(doScroll, 480);
          }
        }
        /* ---------- collections: inline full text (2026-11-19) ----------
           Same interaction as the 号外合集 (tap a row, read the full
           text right here), but the text expands in place under the
           row instead of swapping the whole view: the source section
           is cloned (ids stripped so the page never has two of them),
           a footer offers 「在当期查看 →」 (the old jump) and 收起.
           One open detail per list; tapping the row again collapses
           it. If the section is somehow missing, fall back to the
           old jump so the row never goes dead. Weekly day blocks
           (2026-11-27) reuse this for their 「阅读全文 →」 buttons,
           passing the day div as anchor so the detail lands below
           the whole day block instead of inside its header row. */
        var openCollDetail = null; /* { btn, box } currently open, if any */
        /* R2-O241: cloning a section for inline expansion must not
           duplicate ids, but stripping every inner id (the old
           approach) orphaned any aria-labelledby/describedby/
           controls, label[for] or href="#..." pointing inside the
           clone. Remap inner ids under a per-clone prefix and
           rewrite same-subtree references to match; references to
           the clone root (whose id is removed) or to elements
           outside the clone are dropped for aria/for-style
           bindings (they would bind to the hidden original),
           while href="#..." to outside targets stays as ordinary
           navigation. Duplicate source ids get suffixed copies;
           references resolve to the first. */
        var collCloneSeq = 0;
        function remapCloneIds(clone) {
          collCloneSeq++;
          var prefix = 'coll-clone-' + collCloneSeq + '-';
          var els = [];
          (function walk(el) {
            els.push(el);
            var ch = el.children || [];
            for (var i = 0; i < ch.length; i++) { walk(ch[i]); }
          })(clone);
          var rootId = clone.getAttribute('id');
          clone.removeAttribute('id');
          var map = {};
          var counts = {};
          for (var i = 1; i < els.length; i++) {
            var oldId = els[i].getAttribute('id');
            if (!oldId) { continue; }
            counts[oldId] = (counts[oldId] || 0) + 1;
            var newId = prefix + oldId +
              (counts[oldId] > 1 ? '-' + counts[oldId] : '');
            if (counts[oldId] === 1) { map[oldId] = newId; }
            els[i].setAttribute('id', newId);
          }
          function mapToken(tok) {
            return Object.prototype.hasOwnProperty.call(map, tok)
              ? map[tok] : null;
          }
          var tokenAttrs = ['aria-labelledby', 'aria-describedby',
                            'aria-controls', 'aria-owns', 'headers'];
          var singleAttrs = ['for', 'list'];
          for (var j = 0; j < els.length; j++) {
            var el = els[j];
            for (var t = 0; t < tokenAttrs.length; t++) {
              var raw = el.getAttribute(tokenAttrs[t]);
              if (raw === null) { continue; }
              var kept = [];
              var toks = raw.split(/\s+/);
              for (var k = 0; k < toks.length; k++) {
                if (!toks[k]) { continue; }
                var mapped = mapToken(toks[k]);
                if (mapped) { kept.push(mapped); }
              }
              if (kept.length) { el.setAttribute(tokenAttrs[t], kept.join(' ')); }
              else { el.removeAttribute(tokenAttrs[t]); }
            }
            for (var u = 0; u < singleAttrs.length; u++) {
              var single = el.getAttribute(singleAttrs[u]);
              if (single === null) { continue; }
              var singleMapped = mapToken(single);
              if (singleMapped) { el.setAttribute(singleAttrs[u], singleMapped); }
              else { el.removeAttribute(singleAttrs[u]); }
            }
            var href = el.getAttribute('href');
            if (href && href.charAt(0) === '#' && href.length > 1) {
              var target = href.slice(1);
              try { target = decodeURIComponent(target); } catch (e) { /* keep raw */ }
              var hrefMapped = mapToken(target);
              if (hrefMapped) { el.setAttribute('href', '#' + hrefMapped); }
              else if (target === rootId) { el.removeAttribute('href'); }
              /* outside targets: ordinary navigation, keep as-is */
            }
          }
        }
        /* R2-O115/O116/O117: async detail lifecycle token. Every new
           expansion, collapse, list fold, week switch, view switch
           and re-render bumps detailToken, so a late callback from a
           superseded request can never insert an orphan panel, land
           in a folded/hidden list, crash on a detached host, or
           hijack navigation the reader has already moved away from.
           pendingDetail tracks the one in-flight request (if any);
           re-tapping its row cancels it. */
        var detailToken = 0;
        var pendingDetail = null; /* { btn, token } in flight, if any */
        function invalidateCollDetail() {
          detailToken++;
          if (pendingDetail) {
            pendingDetail.btn.removeAttribute('aria-busy');
            pendingDetail = null;
          }
        }
        function closeCollDetail() {
          invalidateCollDetail();
          if (!openCollDetail) { return; }
          if (openCollDetail.box.parentNode) { openCollDetail.box.parentNode.removeChild(openCollDetail.box); }
          openCollDetail.btn.setAttribute('aria-expanded', 'false');
          openCollDetail = null;
        }
        function collHostAlive(btn, host) {
          return !!(host && host.isConnected && host.parentNode && !btn.hidden &&
            !(btn.closest && btn.closest('[hidden]')));
        }
        function insertCollDetail(btn, host, box) {
          host.parentNode.insertBefore(box, host.nextSibling);
          btn.setAttribute('aria-expanded', 'true');
          openCollDetail = { btn: btn, box: box };
        }
        function toggleCollDetail(btn, ds, key, origin, anchor) {
          if (typeof window.__userNav === 'function') { window.__userNav(); } /* R2-O008: reader's latest action wins over pending deep link */
          if (openCollDetail && openCollDetail.btn === btn) { closeCollDetail(); return; }
          if (pendingDetail && pendingDetail.btn === btn) { invalidateCollDetail(); return; } /* R2-O115: re-tap cancels the in-flight load */
          closeCollDetail();
          var tok = ++detailToken;
          pendingDetail = { btn: btn, token: tok };
          btn.setAttribute('aria-busy', 'true');
          var host = anchor || btn; /* weekly day blocks pass their day div */
          /* [95+ L3] 详情源异步取（见 getSectionNode）：面板在页上时同步命中；
             不在页上时取期文件再克隆；取不到时行内提示＋手动跳转/重试
             （R2-O117：绝不自动 openIssue 抢夺导航）。 */
          function onFound(found) {
            if (tok !== detailToken) { return; } /* superseded: silent drop */
            pendingDetail = null;
            btn.removeAttribute('aria-busy');
            if (!collHostAlive(btn, host)) { return; } /* R2-O116: folded/detached/hidden */
            if (!found) {
              var failBox = document.createElement('div');
              failBox.className = 'coll-detail';
              var failNote = document.createElement('p');
              failNote.className = 'note';
              failNote.textContent = '这一条的原文暂时没能加载出来。';
              failBox.appendChild(failNote);
              var failFoot = document.createElement('div');
              failFoot.className = 'coll-detail-foot';
              var failClose = document.createElement('button');
              failClose.type = 'button';
              failClose.className = 'coll-detail-close';
              failClose.textContent = '收起 ↑';
              failClose.addEventListener('click', function (ev) { ev.stopPropagation(); closeCollDetail(); });
              failFoot.appendChild(failClose);
              var failRetry = document.createElement('button');
              failRetry.type = 'button';
              failRetry.className = 'coll-detail-jump';
              failRetry.textContent = '重试';
              failRetry.addEventListener('click', function (ev) {
                ev.stopPropagation();
                closeCollDetail();
                toggleCollDetail(btn, ds, key, origin, anchor);
              });
              failFoot.appendChild(failRetry);
              var failJump = document.createElement('button');
              failJump.type = 'button';
              failJump.className = 'coll-detail-jump';
              failJump.textContent = '打开该期日报 →';
              failJump.addEventListener('click', function (ev) {
                ev.stopPropagation();
                openIssue(ds, sectionIdFor(ds, key), origin);
              });
              failFoot.appendChild(failJump);
              failBox.appendChild(failFoot);
              insertCollDetail(btn, host, failBox);
              return;
            }
            var sec = found.node;
            var jumpKey = found.jumpKey;
            var box = document.createElement('div');
            box.className = 'coll-detail';
            var clone = sec.cloneNode(true);
            /* 包一至包三补审 R01（P2-01 反向隔离）：父栏行（金句 / 每日一曲 /
               AI 一招）克隆整栏时会把合并子块（一诗 / 新番 / Agent 课）一并
               带出来。父栏只展开自己的内容，子块从克隆里剥掉；旧期独立栏
               本来就没有子块，不受影响。子块行仍走 subBlk，只含子块。 */
            var childSel = { quote: '.sub-poem', ai: '.sub-agent', song: '.sub-flashnews' }[key];
            if (childSel) { var stray = clone.querySelector(childSel); if (stray) { stray.remove(); } }
            remapCloneIds(clone); /* R2-O241: prefix inner ids + rewrite refs */
            box.appendChild(clone);
            var foot = document.createElement('div');
            foot.className = 'coll-detail-foot';
            var back = document.createElement('button');
            back.type = 'button';
            back.className = 'coll-detail-close';
            back.textContent = '收起 ↑';
            back.addEventListener('click', function (ev) { ev.stopPropagation(); closeCollDetail(); });
            foot.appendChild(back);
            var jump = document.createElement('button');
            jump.type = 'button';
            jump.className = 'coll-detail-jump';
            jump.textContent = '在当期查看 →';
            jump.addEventListener('click', function (ev) {
              ev.stopPropagation();
              openIssue(ds, sectionIdFor(ds, jumpKey), origin);
            });
            foot.appendChild(jump);
            box.appendChild(foot);
            insertCollDetail(btn, host, box);
          }
          getSectionNode(ds, key).then(onFound, function () { onFound(null); });
        }
        function makeRow(ds, key, title, sub, origin, syn) {
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'coll-item';
          /* [95+ L2] 合集/一漫/Agent 三个标签页的行给确定性 id（与
             data/search-index.json 里同类条目的 anchorId 同一规则：
             coll-<栏 key>-<日期>；金句行 key 为 'quote'，见调用处
             grp.sec），搜索结果跳转靠它定位行；每周回顾行（origin
             'weekly'）不给 id，避免与合集页同 (key, ds) 的行重复 id。 */
          if (origin === 'collections' || origin === 'anime' || origin === 'agent') {
            btn.id = 'coll-' + key + '-' + ds;
          }
          var main = document.createElement('span');
          main.className = 'coll-main';
          var line = document.createElement('span');
          line.className = 'coll-line';
          var t = document.createElement('span');
          t.className = 'coll-title';
          t.textContent = title;
          line.appendChild(t);
          if (sub) {
            var s = document.createElement('span');
            s.className = 'coll-sub';
            s.textContent = sub;
            line.appendChild(s);
          }
          main.appendChild(line);
          if (syn) {
            var sy = document.createElement('span');
            sy.className = 'coll-syn';
            sy.textContent = syn;
            main.appendChild(sy);
          }
          var dt = document.createElement('span');
          dt.className = 'coll-date';
          dt.textContent = fmtTitle(ds);
          main.appendChild(dt);
          btn.appendChild(main);
          var go = document.createElement('span');
          go.className = 'coll-go';
          go.textContent = '阅读全文 →';
          btn.appendChild(go);
          btn.setAttribute('aria-expanded', 'false');
          btn.addEventListener('click', function () { toggleCollDetail(btn, ds, key, origin); });
          return btn;
        }
        function subHead(parent, title, note) {
          var head = document.createElement('div');
          head.className = 'coll-h';
          var h3 = document.createElement('h3');
          h3.textContent = title;
          head.appendChild(h3);
          if (note) {
            var n = document.createElement('span');
            n.className = 'note';
            n.textContent = note;
            head.appendChild(n);
          }
          parent.appendChild(head);
        }

        /* ---------- collections: 读过 / 听过 / 一诗 / 金句 / 天文（共 5 组）----------
           （每日一漫与 Agent 合集各有独立标签页，见下方「每日一漫」「Agent 合集」
           两节，分别渲染自同一 entry.anime、entry.agent 字段。） */
        function renderCollections() {
        var collRoot = document.getElementById('coll-root');
        if (collRoot) {
          while (collRoot.firstChild) { collRoot.removeChild(collRoot.firstChild); } /* 清掉“正在加载…”占位 */
          var groups = [
            { key: 'reading', h: '读过', note: '每日阅读推荐过的书' },
            { key: 'song', h: '听过', note: '每日一曲推荐过的歌' },
            { key: 'poem', h: '一诗', note: '每日一诗读过的诗' },
            { key: 'quoteColl', sec: 'quote', h: '金句', note: '每日金句收录的句子' },
            { key: 'astronomy', h: '天文', note: '天文知识讲过的主题' }
          ];
          for (var g = 0; g < groups.length; g++) {
            (function (grp) {
              var rows = [];
              for (var i = dates.length - 1; i >= 0; i--) {
                var e = data[dates[i]];
                if (e && e[grp.key]) { rows.push({ ds: dates[i], v: e[grp.key] }); }
              }
              subHead(collRoot, grp.h, grp.note + ' · 共 ' + rows.length + ' 条');
              var list = document.createElement('div');
              list.className = 'coll-list';
              var LIMIT_SHOW = 5;
              var extras = [];
              for (var r = 0; r < rows.length; r++) {
                var rowEl = makeRow(rows[r].ds, grp.sec || grp.key, rows[r].v.title, rows[r].v.sub, 'collections');
                if (r >= LIMIT_SHOW) {
                  rowEl.hidden = true;
                  rowEl.classList.add('coll-extra-row');
                  extras.push(rowEl);
                }
                list.appendChild(rowEl);
              }
              collRoot.appendChild(list);
              if (extras.length) {
                var moreBtn = document.createElement('button');
                moreBtn.type = 'button';
                moreBtn.className = 'coll-more-btn';
                /* [95+ L2] 确定性 id，与 search-index.json 里该组条目的
                   moreBtnId 同一规则，供搜索结果跳转时先展开隐藏行。 */
                moreBtn.id = 'coll-more-' + (grp.sec || grp.key);
                moreBtn.setAttribute('aria-expanded', 'false');
                var expandTxt = '展开其余 ' + extras.length + ' 条（共 ' + rows.length + ' 条） ↓';
                var collapseTxt = '收起至前 ' + LIMIT_SHOW + ' 条 ↑';
                moreBtn.textContent = expandTxt;
                moreBtn.addEventListener('click', function () {
                  var expanded = moreBtn.getAttribute('aria-expanded') === 'true';
                  if (expanded) {
                    /* [95+ fix C16] 收起时：只要打开的详情属于本组
                       （首 5 行＋extras，即其按钮仍在本组 .coll-list 内），
                       一律先关详情再隐藏 extras；旧条件只覆盖 extras 行，
                       首 5 行的详情收起后会残留在已收起的列表里。 */
                    if (openCollDetail && list.contains(openCollDetail.btn)) { closeCollDetail(); }
                    if (pendingDetail && list.contains(pendingDetail.btn)) { invalidateCollDetail(); } /* R2-O116 */
                    for (var k = 0; k < extras.length; k++) { extras[k].hidden = true; }
                    moreBtn.setAttribute('aria-expanded', 'false');
                    moreBtn.textContent = expandTxt;
                  } else {
                    for (var k = 0; k < extras.length; k++) { extras[k].hidden = false; }
                    moreBtn.setAttribute('aria-expanded', 'true');
                    moreBtn.textContent = collapseTxt;
                  }
                });
                collRoot.appendChild(moreBtn);
              }
            })(groups[g]);
          }
        }
        }

        /* ---------- 每日一漫：§23 的独立合集 ----------
           One row per issue, newest first, in the collections'
           row style, rendered from the same entry.anime field
           the 合集's old 看过 group used (the group was removed
           2026-11-12 so the picks live only here): the anime
           title as the title, its 出品/原作 credit line as the
           sub, the issue date under it, and the right-aligned
           “阅读全文 →” opening the §23 text right under the row
           (2026-11-19: inline expansion, 号外 logic) — with
           origin 'anime', so the footer's 「在当期查看 →」 jump
           lands back with 「← 返回每日一漫」. The header count
           is written from the same rows, so it always matches
           the list. §24 新番快讯 is news and stays out of
           this tab. */
        var INDUSTRY_KINDS = [
          { key: 'all', label: '全部' },
          { key: 'obituary', label: '讣告' },
          { key: 'company', label: '公司' },
          { key: 'policy', label: '政策' },
          { key: 'ending', label: '完结' }
        ];
        var INDUSTRY_KIND_LABEL = { obituary: '讣告', company: '公司', policy: '政策', ending: '完结' };
        var industryFilter = 'all';

        function industryMonthKey(item) {
          var s = String(item.sortDate || item.date || '');
          var m = s.match(/^(\d{4})-(\d{2})/);
          return m ? (m[1] + '-' + m[2]) : 'other';
        }
        function industryMonthTitle(mk) {
          var m = mk.match(/^(\d{4})-(\d{2})$/);
          return m ? (m[1] + ' 年 ' + Number(m[2]) + ' 月') : '其他时间';
        }
        function buildIndustryCard(item) {
          var card = document.createElement('article');
          card.className = 'industry-card';
          var kind = INDUSTRY_KIND_LABEL[item.kind] ? item.kind : 'obituary';
          card.setAttribute('data-kind', kind);
          if (item.id) { card.setAttribute('data-event-id', item.id); }

          var meta = document.createElement('div');
          meta.className = 'industry-meta';

          var left = document.createElement('div');
          left.className = 'industry-meta-left';

          var badge = document.createElement('span');
          badge.className = 'industry-kind industry-kind--' + kind;
          badge.textContent = item.kindLabel || INDUSTRY_KIND_LABEL[kind];
          left.appendChild(badge);

          var dt = document.createElement('span');
          dt.className = 'industry-date';
          dt.textContent = item.dateLabel || item.date || '';
          left.appendChild(dt);
          meta.appendChild(left);

          var originWrap = document.createElement('div');
          originWrap.className = 'industry-origin';
          if (item.issueDs) {
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'industry-issue-btn';
            btn.textContent = (item.issueNo ? ('第 ' + item.issueNo + ' 期') : item.issueDs) + ' →';
            btn.setAttribute('aria-label', '前往 ' + (item.issueNo ? ('第 ' + item.issueNo + ' 期') : item.issueDs) + ' 番讯与业界');
            (function (ds, secId) {
              btn.addEventListener('click', function () {
                openIssue(ds, secId || sectionIdFor(ds, 'flashnews'), 'anime');
              });
            })(item.issueDs, item.sectionId || '');
            originWrap.appendChild(btn);
          } else {
            var seedTag = document.createElement('span');
            seedTag.className = 'industry-seed-tag';
            seedTag.textContent = '历史补录';
            originWrap.appendChild(seedTag);
          }
          meta.appendChild(originWrap);
          card.appendChild(meta);

          var h3 = document.createElement('h3');
          h3.className = 'industry-title';
          h3.textContent = item.title || '';
          card.appendChild(h3);

          if (item.summary) {
            var p = document.createElement('p');
            p.className = 'industry-body';
            p.textContent = item.summary;
            card.appendChild(p);
          }

          var sources = Array.isArray(item.sources) ? item.sources : [];
          if (sources.length) {
            var srcRow = document.createElement('div');
            srcRow.className = 'industry-sources';
            var lbl = document.createElement('span');
            lbl.className = 'industry-sources-label';
            lbl.textContent = '双源核验';
            srcRow.appendChild(lbl);
            for (var si = 0; si < sources.length; si++) {
              if (si > 0) {
                var sep = document.createElement('span');
                sep.className = 'industry-source-sep';
                sep.setAttribute('aria-hidden', 'true');
                sep.textContent = '·';
                srcRow.appendChild(sep);
              }
              var src = sources[si];
              var srcUrl = (src && typeof src.url === 'string') ? src.url.trim() : '';
              var colonIdx = srcUrl.indexOf(':');
              var srcProto = colonIdx > 0 ? srcUrl.slice(0, colonIdx).toLowerCase() : '';
              var isHttpUrl = (srcProto === 'https' || srcProto === 'http') &&
                srcUrl.charAt(colonIdx + 1) === '/' && srcUrl.charAt(colonIdx + 2) === '/';
              if (isHttpUrl) {
                var a = document.createElement('a');
                a.href = srcUrl;
                a.target = '_blank';
                a.rel = 'noopener noreferrer';
                a.textContent = src.label || srcUrl;
                srcRow.appendChild(a);
              } else {
                var sp = document.createElement('span');
                sp.className = 'industry-source-pending';
                sp.textContent = (src && src.label) ? src.label : ('来源 ' + (si + 1) + '（待补）');
                srcRow.appendChild(sp);
              }
            }
            card.appendChild(srcRow);
          }
          return card;
        }

        var animeSubpanel = 'picks';
        var animeSubtabsBound = false;

        function setAnimeSubpanel(mode, opts) {
          var next = (mode === 'industry') ? 'industry' : 'picks';
          animeSubpanel = next;
          var picksSec = document.getElementById('anime-picks-section');
          var indSec = document.getElementById('anime-industry-section');
          var picksBtn = document.getElementById('anime-subtab-picks');
          var indBtn = document.getElementById('anime-subtab-industry');
          if (picksSec) { picksSec.hidden = (next !== 'picks'); }
          if (indSec) { indSec.hidden = (next !== 'industry'); }
          if (picksBtn) {
            picksBtn.classList.toggle('is-active', next === 'picks');
            picksBtn.setAttribute('aria-pressed', next === 'picks' ? 'true' : 'false');
          }
          if (indBtn) {
            indBtn.classList.toggle('is-active', next === 'industry');
            indBtn.setAttribute('aria-pressed', next === 'industry' ? 'true' : 'false');
          }
          if (!(opts && opts.noScroll)) {
            var bar = document.getElementById('anime-subtabs-bar');
            var view = document.getElementById('view-anime');
            if (view && !view.hidden && bar) {
              var tabsH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--tabs-h')) || 59;
              var viewTop = Math.max(0, Math.floor(view.getBoundingClientRect().top + window.scrollY - tabsH - 12));
              if (window.scrollY > viewTop + 8) {
                window.scrollTo({ top: viewTop, left: 0, behavior: 'instant' });
              }
            }
          }
          if (window.__mintShell && typeof window.__mintShell.rebuild === 'function') {
            window.__mintShell.rebuild();
          }
        }
        window.setAnimeSubpanel = setAnimeSubpanel;

        function bindAnimeSubtabs() {
          if (animeSubtabsBound) { return; }
          var picksBtn = document.getElementById('anime-subtab-picks');
          var indBtn = document.getElementById('anime-subtab-industry');
          if (!picksBtn || !indBtn) { return; }
          animeSubtabsBound = true;
          picksBtn.addEventListener('click', function () { setAnimeSubpanel('picks'); });
          indBtn.addEventListener('click', function () { setAnimeSubpanel('industry'); });
          var btns = [picksBtn, indBtn];
          for (var bi = 0; bi < btns.length; bi++) {
            (function (idx) {
              btns[idx].addEventListener('keydown', function (e) {
                var target = -1;
                if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { target = (idx === 0) ? 1 : 0; }
                else if (e.key === 'Home') { target = 0; }
                else if (e.key === 'End') { target = 1; }
                if (target >= 0) {
                  e.preventDefault();
                  btns[target].focus();
                  setAnimeSubpanel(target === 1 ? 'industry' : 'picks');
                }
              });
            })(bi);
          }
        }

        function renderIndustryArchive() {
          var root = document.getElementById('industry-root');
          if (!root) { return; }
          while (root.firstChild) { root.removeChild(root.firstChild); }
          var allItems = (COLL && COLL.industry && Array.isArray(COLL.industry.items))
            ? COLL.industry.items : [];
          var cntEl = document.getElementById('industry-count');
          if (cntEl) { cntEl.textContent = '共 ' + allItems.length + ' 条'; }
          var tabIndCnt = document.getElementById('anime-subtab-industry-count');
          if (tabIndCnt) { tabIndCnt.textContent = String(allItems.length); }

          var counts = { all: allItems.length, obituary: 0, company: 0, policy: 0, ending: 0 };
          for (var ci = 0; ci < allItems.length; ci++) {
            var k = allItems[ci].kind;
            if (Object.prototype.hasOwnProperty.call(counts, k)) { counts[k]++; }
          }
          var filtersEl = document.getElementById('industry-filters');
          if (filtersEl) {
            while (filtersEl.firstChild) { filtersEl.removeChild(filtersEl.firstChild); }
            for (var fi = 0; fi < INDUSTRY_KINDS.length; fi++) {
              (function (kf) {
                var b = document.createElement('button');
                b.type = 'button';
                b.className = 'industry-filter-btn' + (industryFilter === kf.key ? ' is-active' : '');
                b.setAttribute('aria-pressed', industryFilter === kf.key ? 'true' : 'false');
                var txt = document.createElement('span');
                txt.textContent = kf.label;
                b.appendChild(txt);
                var num = document.createElement('span');
                num.className = 'industry-filter-count';
                num.textContent = String(counts[kf.key] || 0);
                b.appendChild(num);
                b.addEventListener('click', function () {
                  industryFilter = kf.key;
                  renderIndustryArchive();
                  if (window.__mintShell && typeof window.__mintShell.rebuild === 'function') {
                    window.__mintShell.rebuild();
                  }
                });
                filtersEl.appendChild(b);
              })(INDUSTRY_KINDS[fi]);
            }
          }

          var filtered = [];
          for (var i = 0; i < allItems.length; i++) {
            if (industryFilter === 'all' || allItems[i].kind === industryFilter) {
              filtered.push(allItems[i]);
            }
          }
          if (!filtered.length) {
            var empty = document.createElement('p');
            empty.className = 'industry-empty';
            empty.textContent = '该类别暂无归档条目。';
            root.appendChild(empty);
            return;
          }

          var monthOrder = [];
          var byMonth = {};
          for (var j = 0; j < filtered.length; j++) {
            var mk = industryMonthKey(filtered[j]);
            if (!byMonth[mk]) {
              byMonth[mk] = [];
              monthOrder.push(mk);
            }
            byMonth[mk].push(filtered[j]);
          }
          for (var m = 0; m < monthOrder.length; m++) {
            var grp = document.createElement('div');
            grp.className = 'industry-month-group';
            var mhead = document.createElement('div');
            mhead.className = 'industry-month-head';
            var mt = document.createElement('h3');
            mt.className = 'industry-month-title';
            mt.textContent = industryMonthTitle(monthOrder[m]);
            var mc = document.createElement('span');
            mc.className = 'industry-month-count';
            mc.textContent = byMonth[monthOrder[m]].length + ' 条';
            mhead.appendChild(mt);
            mhead.appendChild(mc);
            grp.appendChild(mhead);

            var list = document.createElement('div');
            list.className = 'industry-list';
            for (var r = 0; r < byMonth[monthOrder[m]].length; r++) {
              list.appendChild(buildIndustryCard(byMonth[monthOrder[m]][r]));
            }
            grp.appendChild(list);
            root.appendChild(grp);
          }
        }

        function renderAnime() {
        bindAnimeSubtabs();
        var animeRoot = document.getElementById('anime-root');
        if (animeRoot) {
          while (animeRoot.firstChild) { animeRoot.removeChild(animeRoot.firstChild); } /* 清掉“正在加载…”占位 */
          var arows = [];
          for (var ai2 = dates.length - 1; ai2 >= 0; ai2--) {
            var ae = data[dates[ai2]];
            if (ae && ae.anime) { arows.push({ ds: dates[ai2], v: ae.anime }); }
          }
          var acount = document.getElementById('anime-count');
          if (acount) { acount.textContent = '共 ' + arows.length + ' 条'; }
          var tabPicksCnt = document.getElementById('anime-subtab-picks-count');
          if (tabPicksCnt) { tabPicksCnt.textContent = String(arows.length); }
          var alist = document.createElement('div');
          alist.className = 'coll-list';
          for (var ar = 0; ar < arows.length; ar++) {
            alist.appendChild(makeRow(arows[ar].ds, 'anime', arows[ar].v.title, arows[ar].v.sub, 'anime', arows[ar].v.syn || ''));
          }
          animeRoot.appendChild(alist);
        }
        renderIndustryArchive();
        setAnimeSubpanel(animeSubpanel, { noScroll: true });
        }

        /* ---------- Agent 课札：按主题批次分组，默认最新在前 ----------
           Chronological runs sharing the same entry.agent.tool form a
           themed batch (e.g. Claude Code / Muse Code / Codex /
           Antigravity / DeepSeek Harness). Batches and lessons inside
           each batch default to newest-first so the latest lesson sits
           at the very top; a quiet sort button lets readers flip to
           第 1 课 → 第 N 课 for sequential study, and filter chips let
           readers focus on any single batch. Every row keeps
           .coll-item + #coll-agent-<ds> for search, TOC rail, and
           inline expansion compatibility. */
        var agentBatchFilter = 'all';
        var agentSortOrder = 'desc';
        function renderAgent() {
        var agentRoot = document.getElementById('agent-root');
        if (!agentRoot) { return; }
        while (agentRoot.firstChild) { agentRoot.removeChild(agentRoot.firstChild); } /* 清掉“正在加载…”占位 */
        var grows = [];
        for (var gi2 = 0; gi2 < dates.length; gi2++) {
          var ge = data[dates[gi2]];
          if (ge && ge.agent) { grows.push({ ds: dates[gi2], v: ge.agent }); }
        }
        var latestDs = grows.length ? grows[grows.length - 1].ds : '';
        var batches = [];
        for (var gr = 0; gr < grows.length; gr++) {
          var item = grows[gr];
          var tool = (item.v && item.v.tool) ? String(item.v.tool).trim() : '其他专题';
          var cur = batches.length ? batches[batches.length - 1] : null;
          if (!cur || cur.tool !== tool) {
            cur = {
              id: 'batch-' + (batches.length + 1),
              batchNo: batches.length + 1,
              tool: tool,
              startDs: item.ds,
              endDs: item.ds,
              items: []
            };
            batches.push(cur);
          }
          cur.endDs = item.ds;
          cur.items.push({
            ds: item.ds,
            v: item.v,
            lessonIdx: cur.items.length + 1,
            isLatestOverall: item.ds === latestDs
          });
        }
        var totalBatches = batches.length;
        var gcount = document.getElementById('agent-count');
        if (gcount) {
          gcount.textContent = '共 ' + grows.length + ' 课 · ' + totalBatches + ' 个主题批次';
        }
        function pad2(n) { return n < 10 ? ('0' + n) : String(n); }
        function fmtBatchDates(a, b) {
          if (!a) { return ''; }
          if (a === b) { return a.replace(/-/g, '.') + ' 起'; }
          if (a.slice(0, 4) === b.slice(0, 4)) {
            return a.replace(/-/g, '.') + ' — ' + b.slice(5).replace(/-/g, '.');
          }
          return a.replace(/-/g, '.') + ' — ' + b.replace(/-/g, '.');
        }
        var filterStillValid = (agentBatchFilter === 'all');
        for (var bv = 0; bv < batches.length; bv++) {
          if (batches[bv].id === agentBatchFilter) { filterStillValid = true; break; }
        }
        if (!filterStillValid) { agentBatchFilter = 'all'; }

        /* Top toolbar: themed batch filter chips (newest first) + sort toggle */
        var toolbar = document.createElement('div');
        toolbar.className = 'agent-toolbar';

        var filterBar = document.createElement('div');
        filterBar.className = 'agent-filter-bar';
        filterBar.setAttribute('role', 'group');
        filterBar.setAttribute('aria-label', '按主题批次筛选');

        var chipEls = [];
        function makeChip(id, label, count, isLive) {
          var chip = document.createElement('button');
          chip.type = 'button';
          chip.className = 'agent-chip' + (agentBatchFilter === id ? ' is-active' : '');
          chip.setAttribute('data-batch-filter', id);
          chip.setAttribute('aria-pressed', agentBatchFilter === id ? 'true' : 'false');
          if (isLive) {
            var dot = document.createElement('span');
            dot.className = 'agent-chip-dot';
            dot.setAttribute('aria-hidden', 'true');
            chip.appendChild(dot);
          }
          var lbl = document.createElement('span');
          lbl.className = 'agent-chip-label';
          lbl.textContent = label;
          chip.appendChild(lbl);
          var num = document.createElement('span');
          num.className = 'agent-chip-n';
          num.textContent = String(count);
          chip.appendChild(num);
          chip.addEventListener('click', function () { applyAgentFilter(id); });
          chipEls.push(chip);
          filterBar.appendChild(chip);
        }
        makeChip('all', '全部专题', grows.length, false);
        for (var fb = batches.length - 1; fb >= 0; fb--) {
          var fBatch = batches[fb];
          makeChip(fBatch.id, fBatch.tool, fBatch.items.length, fb === batches.length - 1);
        }
        toolbar.appendChild(filterBar);

        var sortBtn = document.createElement('button');
        sortBtn.type = 'button';
        sortBtn.className = 'agent-sort-btn';
        sortBtn.textContent = agentSortOrder === 'desc' ? '↓ 最新在前' : '↑ 正序学习';
        sortBtn.setAttribute('aria-label', agentSortOrder === 'desc' ? '当前最新在前，点击切换为正序学习' : '当前正序学习，点击切换为最新在前');
        sortBtn.addEventListener('click', function () {
          if (openCollDetail && agentRoot.contains(openCollDetail.btn)) { closeCollDetail(); }
          if (pendingDetail && agentRoot.contains(pendingDetail.btn)) { invalidateCollDetail(); }
          agentSortOrder = (agentSortOrder === 'desc') ? 'asc' : 'desc';
          renderAgent();
          if (window.__mintShell && typeof window.__mintShell.rebuild === 'function') {
            window.__mintShell.rebuild();
          }
        });
        toolbar.appendChild(sortBtn);
        agentRoot.appendChild(toolbar);

        var batchesWrap = document.createElement('div');
        batchesWrap.className = 'agent-batches';
        var orderedBatches = agentSortOrder === 'desc' ? batches.slice().reverse() : batches.slice();
        var batchEls = [];

        for (var bi = 0; bi < orderedBatches.length; bi++) {
          var batch = orderedBatches[bi];
          var isLatestBatch = (batch.batchNo === totalBatches);
          var sec = document.createElement('section');
          sec.className = 'agent-batch' + (isLatestBatch ? ' is-latest' : '');
          sec.id = 'agent-' + batch.id;
          sec.setAttribute('data-batch-id', batch.id);
          sec.setAttribute('data-tool', batch.tool);
          if (agentBatchFilter !== 'all' && agentBatchFilter !== batch.id) {
            sec.hidden = true;
          }

          var head = document.createElement('header');
          head.className = 'agent-batch-head';

          var titleWrap = document.createElement('div');
          titleWrap.className = 'agent-batch-title-wrap';

          var eyebrow = document.createElement('div');
          eyebrow.className = 'agent-batch-eyebrow';

          var bNo = document.createElement('span');
          bNo.className = 'agent-batch-no';
          bNo.textContent = '第 ' + pad2(batch.batchNo) + ' 批';
          eyebrow.appendChild(bNo);

          var bStatus = document.createElement('span');
          bStatus.className = 'agent-batch-status' + (isLatestBatch ? ' is-live' : '');
          if (isLatestBatch && batch.items.length < 5) {
            bStatus.textContent = '连载中';
          } else if (isLatestBatch) {
            bStatus.textContent = '最新专题';
          } else {
            bStatus.textContent = '已完结';
          }
          eyebrow.appendChild(bStatus);
          titleWrap.appendChild(eyebrow);

          var h3 = document.createElement('h3');
          h3.className = 'agent-batch-title';
          h3.textContent = batch.tool;
          titleWrap.appendChild(h3);
          head.appendChild(titleWrap);

          var meta = document.createElement('div');
          meta.className = 'agent-batch-meta';

          var dRange = document.createElement('span');
          dRange.className = 'agent-batch-dates';
          dRange.textContent = fmtBatchDates(batch.startDs, batch.endDs);
          meta.appendChild(dRange);

          var bCount = document.createElement('span');
          bCount.className = 'agent-batch-count';
          bCount.textContent = '共 ' + batch.items.length + ' 课';
          meta.appendChild(bCount);

          head.appendChild(meta);
          sec.appendChild(head);

          var glist = document.createElement('div');
          glist.className = 'coll-list agent-batch-list';
          var orderedItems = agentSortOrder === 'desc' ? batch.items.slice().reverse() : batch.items.slice();
          for (var li = 0; li < orderedItems.length; li++) {
            var lesson = orderedItems[li];
            var rowEl = makeRow(lesson.ds, 'agent', lesson.v.title, lesson.v.sub, 'agent');
            rowEl.classList.add('agent-row');
            if (lesson.isLatestOverall) { rowEl.classList.add('is-latest-lesson'); }
            rowEl.setAttribute('data-tool', batch.tool);

            var seq = document.createElement('span');
            seq.className = 'agent-seq';
            seq.textContent = '第 ' + lesson.lessonIdx + ' 课';
            rowEl.insertBefore(seq, rowEl.firstChild);

            if (lesson.isLatestOverall) {
              var lineEl = rowEl.querySelector('.coll-line');
              if (lineEl) {
                var newBadge = document.createElement('span');
                newBadge.className = 'agent-new-badge';
                newBadge.textContent = '最新';
                lineEl.insertBefore(newBadge, lineEl.firstChild);
              }
            }
            glist.appendChild(rowEl);
          }
          sec.appendChild(glist);
          batchesWrap.appendChild(sec);
          batchEls.push(sec);
        }
        agentRoot.appendChild(batchesWrap);

        function applyAgentFilter(nextId) {
          agentBatchFilter = nextId;
          if (openCollDetail && agentRoot.contains(openCollDetail.btn)) { closeCollDetail(); }
          if (pendingDetail && agentRoot.contains(pendingDetail.btn)) { invalidateCollDetail(); }
          for (var ci = 0; ci < chipEls.length; ci++) {
            var active = chipEls[ci].getAttribute('data-batch-filter') === nextId;
            chipEls[ci].classList.toggle('is-active', active);
            chipEls[ci].setAttribute('aria-pressed', active ? 'true' : 'false');
          }
          for (var bi2 = 0; bi2 < batchEls.length; bi2++) {
            var show = (nextId === 'all') || (batchEls[bi2].getAttribute('data-batch-id') === nextId);
            batchEls[bi2].hidden = !show;
          }
          if (window.__mintShell && typeof window.__mintShell.rebuild === 'function') {
            window.__mintShell.rebuild();
          }
        }
        window.__ensureAgentRowVisible = function (el) {
          if (!el || !agentRoot.contains(el)) { return; }
          var parentBatch = el.closest ? el.closest('.agent-batch') : null;
          if (parentBatch && parentBatch.hidden) {
            applyAgentFilter('all');
          }
        };
        }

        /* ---------- weekly review ---------- */
        /* Every Monday–Sunday week with issues on this page, oldest
           first: start from the Monday of the newest issue's week and
           step back whole weeks. A week counts when every day inside
           the archive span has an issue — so the first partial week
           (from the first issue, 2026-11-01) and the current week in
           progress both appear, and a newly published issue joins the
           current week automatically on the next daily update. */
        function renderWeekly() {
        function dsOf(dt) {
          return dt.getFullYear() + '-' + ('0' + (dt.getMonth() + 1)).slice(-2) + '-' + ('0' + dt.getDate()).slice(-2);
        }
        /* allWindows() 已删：周跨度改由构建时算好、随 collections.json
           的 weeks.spans 下发（见 build.mjs 的 pregenAllWindows，与旧
           版同一算法）；渲染只读 spans。 */
        /* "11 月 2–8 日" within one month; full dates across a
           month or year boundary. */
        /* 包一至包三补审 R04（B1-10/P3-04）：周的自然起止——span 里只有已发
           期的日子，周一或周日缺期时起止会被缩短。按 span 首日的星期推回
           自然周一，周日 = 周一 + 6 天；标签与状态都按自然周算。 */
        function weekBounds(span) {
          var d0 = parseDate(span[0]);
          var dow = (d0.getDay() + 6) % 7; /* Monday = 0 */
          var mon = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() - dow);
          var sun = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 6);
          return { mon: dsOf(mon), sun: dsOf(sun) };
        }
        /* 北京时间今天（与 updateStaleBanner 同一套换算）。 */
        function bjTodayDs() {
          var now = new Date();
          var bj = new Date(now.getTime() + (now.getTimezoneOffset() + 480) * 60000);
          return dsOf(bj);
        }
        function weekLabel(span) {
          var wb = weekBounds(span);
          var a = wb.mon.split('-');
          var b = wb.sun.split('-');
          if (a[0] === b[0] && a[1] === b[1]) {
            return Number(a[1]) + ' 月 ' + Number(a[2]) + '–' + Number(b[2]) + ' 日';
          }
          if (a[0] === b[0]) {
            return Number(a[1]) + ' 月 ' + Number(a[2]) + ' 日 – ' + Number(b[1]) + ' 月 ' + Number(b[2]) + ' 日';
          }
          return a[0] + ' 年 ' + Number(a[1]) + ' 月 ' + Number(a[2]) + ' 日 – ' + b[0] + ' 年 ' + Number(b[1]) + ' 月 ' + Number(b[2]) + ' 日';
        }
        var wkRoot = document.getElementById('wk-root');
        var wkRange = document.getElementById('wk-range');
        var wkPicker = document.getElementById('wk-picker');
        var allWks = (COLL.weeks && COLL.weeks.spans) || [];
        if (wkRoot) { while (wkRoot.firstChild) { wkRoot.removeChild(wkRoot.firstChild); } } /* 清掉“正在加载…”占位 */
        function weekStatus(span, isLatest) {
          var week = span.days || [];
          var wb = weekBounds(week);
          var today = bjTodayDs();
          if (isLatest && today >= wb.mon && today <= wb.sun) {
            return {
              isLive: true,
              badgeText: '本周进行中',
              metaText: '已发布 ' + week.length + ' / 7 期 · 新一期发布后自动更新',
              shortMeta: '进行中 · ' + week.length + ' 期'
            };
          }
          if (isLatest && week.length === 7) {
            return {
              isLive: false,
              badgeText: '最近完整周',
              metaText: '完整 7 期 · 新一期发布后切换到本周',
              shortMeta: '7 期'
            };
          }
          if (week.length === 7) {
            return {
              isLive: false,
              badgeText: '往期回顾',
              metaText: '完整 7 期',
              shortMeta: '7 期'
            };
          }
          return {
            isLive: false,
            badgeText: '往期回顾',
            metaText: '已结束 · 实发 ' + week.length + ' 期',
            shortMeta: week.length + ' 期'
          };
        }
        function weekAnchorYm(span) {
          var wb = weekBounds(span.days || []);
          var dMon = parseDate(wb.mon);
          var dThu = new Date(dMon.getFullYear(), dMon.getMonth(), dMon.getDate() + 3);
          var y = String(dThu.getFullYear());
          var m = dThu.getMonth() + 1;
          return { y: y, m: m, ym: y + '-' + ('0' + m).slice(-2) };
        }
        function weekLabelFull(days) {
          var wb = weekBounds(days);
          var a = wb.mon.split('-');
          var b = wb.sun.split('-');
          var curY = bjTodayDs().slice(0, 4);
          var base = weekLabel(days);
          if (a[0] === b[0] && a[0] !== curY) {
            return a[0] + ' 年 ' + base;
          }
          return base;
        }
        function renderWeek(span, isLatest) {
          var week = span.days || [];
          closeCollDetail(); /* a detail opened under the old week dies with its rows; drop the stale reference */
          while (wkRoot.firstChild) { wkRoot.removeChild(wkRoot.firstChild); }
          /* 03-06 关键条目摘编（最多 3–5 条）：构建时已按同一取法算好
             （见 build.mjs 的 pregenKeyItems），这里只读 span.keyItems。 */
          (function () {
            var items = (span.keyItems || []).slice();
            if (items.length) {
              subHead(wkRoot, '关键条目摘编', '本周最值得读的 ' + items.length + ' 条（取自各期「3 分钟快读」或头条）');
              var dl = document.createElement('div');
              dl.className = 'coll-list';
              for (var ii = 0; ii < items.length; ii++) {
                (function (it) {
                  var btn = document.createElement('button');
                  btn.type = 'button';
                  btn.className = 'coll-item';
                  var main = document.createElement('span');
                  main.className = 'coll-main';
                  var line = document.createElement('span');
                  line.className = 'coll-line';
                  var t = document.createElement('span');
                  t.className = 'coll-title';
                  t.textContent = it.t;
                  line.appendChild(t);
                  main.appendChild(line);
                  var dt = document.createElement('span');
                  dt.className = 'coll-date';
                  dt.textContent = fmtTitle(it.ds);
                  main.appendChild(dt);
                  btn.appendChild(main);
                  var go = document.createElement('span');
                  go.className = 'coll-go';
                  go.textContent = '阅读全文 →';
                  btn.appendChild(go);
                  btn.addEventListener('click', function () {
                    var secId = '';
                    if (it.href && it.href.charAt(0) === '#') { secId = it.href.slice(1); }
                    openIssue(it.ds, secId, 'weekly');
                  });
                  dl.appendChild(btn);
                })(items[ii]);
              }
              wkRoot.appendChild(dl);
            }
          })();
          subHead(wkRoot, '本周大新闻', '各期「今日要闻」标题汇总');
          for (var w = 0; w < week.length; w++) {
            (function (wds) {
              var we = data[wds];
              if (!we || !we.headlines || !we.headlines.length) { return; }
              var day = document.createElement('div');
              day.className = 'wk-day';
              var dh = document.createElement('div');
              dh.className = 'wk-day-head';
              var dsp = document.createElement('span');
              dsp.className = 'd';
              dsp.textContent = fmtTitle(wds);
              dh.appendChild(dsp);
              var ob = document.createElement('button');
              ob.type = 'button';
              ob.className = 'wk-open';
              ob.textContent = '阅读全文 →';
              ob.setAttribute('aria-expanded', 'false');
              ob.addEventListener('click', function () { toggleCollDetail(ob, wds, 'headlines', 'weekly', day); });
              dh.appendChild(ob);
              day.appendChild(dh);
              for (var c = 0; c < we.headlines.length; c++) {
                var line = document.createElement('p');
                line.className = 'wk-line';
                var cb = document.createElement('b');
                cb.textContent = we.headlines[c].cat;
                line.appendChild(cb);
                line.appendChild(document.createTextNode(' · ' + we.headlines[c].titles.join('；')));
                day.appendChild(line);
              }
              wkRoot.appendChild(day);
            })(week[w]);
          }
          subHead(wkRoot, week.length + ' 金句', '各期「每日金句」');
          var qlist = document.createElement('div');
          qlist.className = 'coll-list';
          for (var qi = week.length - 1; qi >= 0; qi--) {
            var qe = data[week[qi]];
            if (qe && qe.quote) { qlist.appendChild(makeRow(week[qi], 'quote', qe.quote.q, qe.quote.from, 'weekly')); }
          }
          wkRoot.appendChild(qlist);
          subHead(wkRoot, week.length + ' 一诗', '各期「每日一诗」');
          var plist = document.createElement('div');
          plist.className = 'coll-list';
          for (var pli = week.length - 1; pli >= 0; pli--) {
            var ple = data[week[pli]];
            if (ple && ple.poem) { plist.appendChild(makeRow(week[pli], 'poem', ple.poem.title, ple.poem.sub, 'weekly')); }
          }
          wkRoot.appendChild(plist);
          var kinds = [
            { key: 'song', h: week.length + ' 一曲' },
            { key: 'anime', h: week.length + ' 一漫' }
          ];
          for (var kg = 0; kg < kinds.length; kg++) {
            (function (k2) {
              subHead(wkRoot, k2.h, null);
              var ll = document.createElement('div');
              ll.className = 'coll-list';
              for (var i2 = week.length - 1; i2 >= 0; i2--) {
                var ee = data[week[i2]];
                if (ee && ee[k2.key]) { ll.appendChild(makeRow(week[i2], k2.key, ee[k2.key].title, ee[k2.key].sub, 'weekly')); }
              }
              wkRoot.appendChild(ll);
            })(kinds[kg]);
          }
          /* 本周新番快讯：各期 §24 的标题汇总，按天分组，跟「本周大新闻」
             一个格式；无消息的日子跳过；整周都没有就不出这块。 */
          var hasFlash = false;
          for (var fw = 0; fw < week.length; fw++) {
            var fwe = data[week[fw]];
            if (fwe && fwe.flashnews && fwe.flashnews.length) { hasFlash = true; break; }
          }
          if (hasFlash) {
            subHead(wkRoot, '本周新番快讯', '各期「新番快讯」标题汇总');
            for (var fd = 0; fd < week.length; fd++) {
              (function (wds) {
                var we = data[wds];
                if (!we || !we.flashnews || !we.flashnews.length) { return; }
                var day = document.createElement('div');
                day.className = 'wk-day';
                var dh = document.createElement('div');
                dh.className = 'wk-day-head';
                var dsp = document.createElement('span');
                dsp.className = 'd';
                dsp.textContent = fmtTitle(wds);
                dh.appendChild(dsp);
                var ob = document.createElement('button');
                ob.type = 'button';
                ob.className = 'wk-open';
                ob.textContent = '阅读全文 →';
                ob.setAttribute('aria-expanded', 'false');
                ob.addEventListener('click', function () { toggleCollDetail(ob, wds, 'flashnews', 'weekly', day); });
                dh.appendChild(ob);
                day.appendChild(dh);
                for (var fc = 0; fc < we.flashnews.length; fc++) {
                  var line = document.createElement('p');
                  line.className = 'wk-line';
                  line.textContent = we.flashnews[fc];
                  day.appendChild(line);
                }
                wkRoot.appendChild(day);
              })(week[fd]);
            }
          }
        }

        /* Week switcher bar + expandable year/month-grouped panel:
           fixed height regardless of total week count (6 / 52 / 104+). */
        if (wkRange && allWks.length) {
          wkRange.textContent = '共 ' + allWks.length + ' 周 · 每周一至周日';
        }
        if (wkPicker && allWks.length) {
          while (wkPicker.firstChild) { wkPicker.removeChild(wkPicker.firstChild); }
        }
        if (wkRoot && allWks.length) {
          var curIdx = allWks.length - 1;
          var panelOpen = false;
          var wkMeta = [];
          var yearList = [];
          var yearSeen = {};
          for (var mi = 0; mi < allWks.length; mi++) {
            var ymInfo = weekAnchorYm(allWks[mi]);
            wkMeta.push(ymInfo);
            if (!yearSeen[ymInfo.y]) {
              yearSeen[ymInfo.y] = true;
              yearList.push(ymInfo.y);
            }
          }
          yearList.reverse(); /* newest year first */
          var activeYear = wkMeta[curIdx].y;

          var bar = document.createElement('div');
          bar.className = 'wk-bar';

          var prevBtn = document.createElement('button');
          prevBtn.type = 'button';
          prevBtn.className = 'wk-step wk-prev';
          prevBtn.textContent = '← 上一周';
          prevBtn.setAttribute('aria-label', '查看更早一周');

          var triggerBtn = document.createElement('button');
          triggerBtn.type = 'button';
          triggerBtn.className = 'wk-trigger';
          triggerBtn.setAttribute('aria-expanded', 'false');
          triggerBtn.setAttribute('aria-controls', 'wk-panel');
          triggerBtn.setAttribute('aria-label', '展开全部周次目录');

          var curRow = document.createElement('span');
          curRow.className = 'wk-cur-row';
          var curLabel = document.createElement('span');
          curLabel.className = 'wk-cur-label serif';
          var caret = document.createElement('span');
          caret.className = 'wk-caret';
          caret.setAttribute('aria-hidden', 'true');
          caret.textContent = '▾';
          curRow.appendChild(curLabel);
          curRow.appendChild(caret);

          var statusRow = document.createElement('span');
          statusRow.className = 'wk-status-row';
          var badgeEl = document.createElement('span');
          badgeEl.className = 'wk-badge';
          var metaEl = document.createElement('span');
          metaEl.className = 'wk-meta';
          statusRow.appendChild(badgeEl);
          statusRow.appendChild(metaEl);

          triggerBtn.appendChild(curRow);
          triggerBtn.appendChild(statusRow);

          var homeBtn = document.createElement('button');
          homeBtn.type = 'button';
          homeBtn.className = 'wk-home';
          homeBtn.textContent = '回到本周';
          homeBtn.hidden = true;

          var nextBtn = document.createElement('button');
          nextBtn.type = 'button';
          nextBtn.className = 'wk-step wk-next';
          nextBtn.textContent = '下一周 →';
          nextBtn.setAttribute('aria-label', '查看更新一周');

          bar.appendChild(prevBtn);
          bar.appendChild(triggerBtn);
          bar.appendChild(homeBtn);
          bar.appendChild(nextBtn);

          var panel = document.createElement('div');
          panel.className = 'wk-panel';
          panel.id = 'wk-panel';
          panel.setAttribute('role', 'region');
          panel.setAttribute('aria-label', '全部周次目录');
          panel.hidden = true;

          var panelHead = document.createElement('div');
          panelHead.className = 'wk-panel-head';
          var panelTitle = document.createElement('span');
          panelTitle.className = 'wk-panel-title';
          panelTitle.textContent = '选择周次（共 ' + allWks.length + ' 周）';
          panelHead.appendChild(panelTitle);

          var yearsWrap = null;
          if (yearList.length >= 2) {
            yearsWrap = document.createElement('div');
            yearsWrap.className = 'wk-years';
            yearsWrap.setAttribute('role', 'group');
            yearsWrap.setAttribute('aria-label', '按年份筛选');
            panelHead.appendChild(yearsWrap);
          }

          var closeBtn = document.createElement('button');
          closeBtn.type = 'button';
          closeBtn.className = 'wk-panel-close';
          closeBtn.textContent = '收起';
          panelHead.appendChild(closeBtn);

          var panelBody = document.createElement('div');
          panelBody.className = 'wk-panel-body';

          panel.appendChild(panelHead);
          panel.appendChild(panelBody);

          if (wkPicker) {
            wkPicker.appendChild(bar);
            wkPicker.appendChild(panel);
          }

          function renderPanel() {
            /* R2-O244: rebuilding the year/week buttons destroys the
               focused node; remember an in-panel focus target and
               restore it to the same year/week button afterwards.
               Focus outside the panel is never stolen. */
            var ae = document.activeElement;
            var focusYear = null;
            var focusWeek = null;
            if (ae && panel.contains(ae)) {
              focusYear = ae.getAttribute('data-year');
              focusWeek = ae.getAttribute('data-week-idx');
            }
            if (yearsWrap) {
              while (yearsWrap.firstChild) { yearsWrap.removeChild(yearsWrap.firstChild); }
              for (var yi = 0; yi < yearList.length; yi++) {
                (function (yr) {
                  var yb = document.createElement('button');
                  yb.type = 'button';
                  yb.className = 'wk-year-btn';
                  yb.setAttribute('data-year', yr); /* R2-O244 */
                  yb.textContent = yr + ' 年';
                  yb.setAttribute('aria-pressed', yr === activeYear ? 'true' : 'false');
                  yb.addEventListener('click', function () {
                    activeYear = yr;
                    renderPanel();
                  });
                  yearsWrap.appendChild(yb);
                })(yearList[yi]);
              }
            }
            while (panelBody.firstChild) { panelBody.removeChild(panelBody.firstChild); }
            var groups = [];
            var groupMap = {};
            for (var gi = allWks.length - 1; gi >= 0; gi--) {
              var info = wkMeta[gi];
              if (yearList.length >= 2 && info.y !== activeYear) { continue; }
              if (!groupMap[info.ym]) {
                groupMap[info.ym] = { y: info.y, m: info.m, indices: [] };
                groups.push(groupMap[info.ym]);
              }
              groupMap[info.ym].indices.push(gi);
            }
            for (var g = 0; g < groups.length; g++) {
              var grp = groups[g];
              var sec = document.createElement('div');
              sec.className = 'wk-month-group';
              var mh = document.createElement('div');
              mh.className = 'wk-month-head';
              var mt = document.createElement('span');
              mt.textContent = grp.y + ' 年 ' + grp.m + ' 月';
              var mc = document.createElement('span');
              mc.className = 'wk-month-cnt';
              mc.textContent = grp.indices.length + ' 周';
              mh.appendChild(mt);
              mh.appendChild(mc);
              sec.appendChild(mh);

              var grid = document.createElement('div');
              grid.className = 'wk-month-grid';
              for (var k = 0; k < grp.indices.length; k++) {
                (function (idx) {
                  var sp = allWks[idx];
                  var st = weekStatus(sp, idx === allWks.length - 1);
                  var item = document.createElement('button');
                  item.type = 'button';
                  item.className = 'wk-item';
                  item.setAttribute('data-week-idx', String(idx)); /* R2-O244 */
                  if (idx === curIdx) { item.setAttribute('aria-current', 'true'); }
                  var lb = document.createElement('span');
                  lb.className = 'wk-item-label';
                  lb.textContent = weekLabel(sp.days);
                  var mt2 = document.createElement('span');
                  mt2.className = 'wk-item-meta' + (st.isLive ? ' is-live' : '');
                  mt2.textContent = (idx === curIdx ? '✓ ' : '') + st.shortMeta;
                  item.appendChild(lb);
                  item.appendChild(mt2);
                  item.addEventListener('click', function () {
                    selectWeek(idx);
                    setPanelOpen(false);
                    triggerBtn.focus();
                  });
                  grid.appendChild(item);
                })(grp.indices[k]);
              }
              sec.appendChild(grid);
              panelBody.appendChild(sec);
            }
            if (focusYear !== null || focusWeek !== null) {
              var restore = null;
              if (focusYear !== null && yearsWrap) {
                restore = yearsWrap.querySelector(
                  'button[data-year="' + focusYear + '"]');
              } else if (focusWeek !== null) {
                restore = panelBody.querySelector(
                  'button[data-week-idx="' + focusWeek + '"]');
              }
              if (!restore && yearsWrap) {
                restore = yearsWrap.querySelector(
                  'button[data-year="' + activeYear + '"]');
              }
              if (restore) { restore.focus(); }
            }
          }

          function setPanelOpen(open) {
            panelOpen = !!open;
            panel.hidden = !panelOpen;
            triggerBtn.setAttribute('aria-expanded', panelOpen ? 'true' : 'false');
            if (panelOpen) {
              activeYear = wkMeta[curIdx].y;
              renderPanel();
            }
          }

          function selectWeek(idx) {
            if (idx < 0) { idx = 0; }
            if (idx >= allWks.length) { idx = allWks.length - 1; }
            curIdx = idx;
            activeYear = wkMeta[curIdx].y;
            var sp = allWks[curIdx];
            var isLatest = curIdx === allWks.length - 1;
            var st = weekStatus(sp, isLatest);
            curLabel.textContent = weekLabelFull(sp.days);
            badgeEl.className = 'wk-badge' + (st.isLive ? ' is-live' : '');
            while (badgeEl.firstChild) { badgeEl.removeChild(badgeEl.firstChild); }
            if (st.isLive) {
              var dot = document.createElement('span');
              dot.className = 'wk-dot';
              dot.setAttribute('aria-hidden', 'true');
              badgeEl.appendChild(dot);
            }
            badgeEl.appendChild(document.createTextNode(st.badgeText));
            metaEl.textContent = st.metaText;
            prevBtn.disabled = curIdx <= 0;
            nextBtn.disabled = curIdx >= allWks.length - 1;
            homeBtn.hidden = isLatest;
            if (panelOpen) { renderPanel(); }
            renderWeek(sp, isLatest);
          }

          prevBtn.addEventListener('click', function () { selectWeek(curIdx - 1); });
          nextBtn.addEventListener('click', function () { selectWeek(curIdx + 1); });
          homeBtn.addEventListener('click', function () {
            selectWeek(allWks.length - 1);
            if (panelOpen) { setPanelOpen(false); }
          });
          triggerBtn.addEventListener('click', function () { setPanelOpen(!panelOpen); });
          closeBtn.addEventListener('click', function () {
            setPanelOpen(false);
            triggerBtn.focus();
          });
          document.addEventListener('click', function (ev) {
            if (panelOpen && wkPicker && !wkPicker.contains(ev.target)) {
              setPanelOpen(false);
            }
          });
          document.addEventListener('keydown', function (ev) {
            if (panelOpen && ev.key === 'Escape') {
              /* R2-O245 (same contract as R2-O224): only return
                 focus to the trigger when focus was inside the
                 panel; a reader who has moved elsewhere just
                 closes it, focus is never yanked back. */
              var insidePanel = panel.contains(document.activeElement);
              setPanelOpen(false);
              if (insidePanel) { triggerBtn.focus(); }
            }
          });

          selectWeek(allWks.length - 1);
        }
        }

        /* ---------- the new views join the tab switching ---------- */
        var tabColl = document.getElementById('tab-collections');
        var tabWk = document.getElementById('tab-weekly');
        var tabBreaking = document.getElementById('tab-breaking');
        var tabAnime = document.getElementById('tab-anime');
        var tabAgent = document.getElementById('tab-agent');
        var tabAbout = document.getElementById('tab-about');
        var tabTutorial = document.getElementById('tab-tutorial');
        var viewColl = document.getElementById('view-collections');
        var viewWk = document.getElementById('view-weekly');
        var viewAnime = document.getElementById('view-anime');
        var viewAgent = document.getElementById('view-agent');
        var viewTutorial = document.getElementById('view-tutorial');
        var viewLatest = document.getElementById('view-latest');
        var viewArchive = document.getElementById('view-archive');
        var tabLatest = document.getElementById('tab-latest');
        var tabArchive = document.getElementById('tab-archive');
        /* [95+ L3] 旧版这里存静态 NodeList；按需加载后新面板不在快照里，
           showMine 会漏藏。改为每次现取（预研 §1 共性第 2 点）。 */
        function allPanels() { return document.querySelectorAll('.issue-panel'); }
        function hideMine() {
          invalidateCollDetail(); /* R2-O116: leaving the view kills in-flight detail */
          if (viewColl) { viewColl.hidden = true; }
          if (viewWk) { viewWk.hidden = true; }
          /* [95+ P3-I1] 号外/关于现取：懒加载后占位 div 被片段根 replaceWith，
             静态引用会指向已离树的空 div（设计 §2.4“按 id 查，加载前后都命中”）；
             其余 5 个视图常驻壳内，仍用静态引用；函数职责与调用点不变。 */
          var vb = document.getElementById('view-breaking');
          if (vb) { vb.hidden = true; }
          if (viewAnime) { viewAnime.hidden = true; }
          if (viewAgent) { viewAgent.hidden = true; }
          var va = document.getElementById('view-about');
          if (va) { va.hidden = true; }
          if (viewTutorial) { viewTutorial.hidden = true; }
          if (tabColl) { tabColl.setAttribute('aria-selected', 'false'); }
          if (tabWk) { tabWk.setAttribute('aria-selected', 'false'); }
          if (tabBreaking) { tabBreaking.setAttribute('aria-selected', 'false'); }
          if (tabAnime) { tabAnime.setAttribute('aria-selected', 'false'); }
          if (tabAgent) { tabAgent.setAttribute('aria-selected', 'false'); }
          if (tabAbout) { tabAbout.setAttribute('aria-selected', 'false'); }
          if (tabTutorial) { tabTutorial.setAttribute('aria-selected', 'false'); }
        }
        function showMine(view, tab) {
          /* [95+ P3-I1] 号外/关于异步化：view 传 'breaking' | 'about' 时先 await
             ensureExtra 取面板，成功才 hideMine＋显示，失败停在原视图＋状态条
             （设计 §2.4/§4）；其余 5 个常驻视图仍走同步分支。 */
          if (view === 'breaking' || view === 'about') { return showExtraMine(view, tab); }
          invalidateCollDetail(); /* R2-O116 */
          if (typeof window.__userNav === 'function') { window.__userNav(); } /* R2-O008 */
          if (typeof window.__hideLoadStatus === 'function') { window.__hideLoadStatus(); } /* R2-O010 */
          /* [95+ L2] extras 标签切换也是导航：在途的异步 showIssue 须作废。 */
          if (typeof window.__bumpNavToken === 'function') { window.__bumpNavToken(); }
          rememberScroll();
          hideMine();
          viewLatest.hidden = true;
          viewArchive.hidden = true;
          var _ps = allPanels();
          for (var i = 0; i < _ps.length; i++) { _ps[i].hidden = true; }
          tabLatest.setAttribute('aria-selected', 'false');
          tabArchive.setAttribute('aria-selected', 'false');
          var collKind = view === viewColl ? 'coll' : (view === viewWk ? 'weekly' : (view === viewAnime ? 'anime' : (view === viewAgent ? 'agent' : '')));
          if (collKind) {
            if (COLL) { renderOneCollectionsView(collKind); }
            else if (!collLoaded && !collLoading && window.location.protocol !== 'file:' && typeof window.fetch === 'function') { loadCollections(0); }
          }
          view.hidden = false;
          tab.setAttribute('aria-selected', 'true');
          settleScroll(view.id);
        }
        /* [95+ P3-I1] extras 异步切换：加载中 200ms 后出状态条（与 showIssue 同款
           规则，文案见设计 §4）；成功才切视图，失败留原视图＋失败条＋重试按钮
           （重试重新跑 ensureExtra，不是 showIssue）。 */
        function showExtraMine(key, tab) {
          invalidateCollDetail(); /* R2-O116 */
          if (typeof window.__userNav === 'function') { window.__userNav(); } /* R2-O008 */
          if (typeof window.__hideLoadStatus === 'function') { window.__hideLoadStatus(); } /* R2-O010: clear old bar first */
          if (typeof window.__bumpNavToken === 'function') { window.__bumpNavToken(); }
          var tok = (typeof window.__getNavToken === 'function') ? window.__getNavToken() : undefined;
          rememberScroll();
          var label = key === 'breaking' ? '号外急笺' : '刊记与人';
          if (typeof window.__showLoadingSoon === 'function') {
            window.__showLoadingSoon('正在加载 ' + label + '…');
          }
          var loader = (typeof window.__ensureExtraPanel === 'function') ? window.__ensureExtraPanel : null;
          var p = loader ? Promise.resolve(loader(key)) : Promise.resolve(null);
          return p.then(function (panel) {
            if (typeof window.__hideLoadStatus === 'function') { window.__hideLoadStatus(tok); }
            if (typeof window.__getNavToken === 'function' && tok !== window.__getNavToken()) { return null; }
            if (!panel) {
              window.__skipNextSettleScroll = false; /* R2-O237: no settle coming */
              if (typeof window.__showLoadStatus === 'function') {
                window.__showLoadStatus('error', '加载失败：' + label + '无法加载，请重试。', function () { showMine(key, tab); });
              }
              return null;
            }
            hideMine();
            viewLatest.hidden = true;
            viewArchive.hidden = true;
            var _ps = allPanels();
            for (var i = 0; i < _ps.length; i++) { _ps[i].hidden = true; }
            tabLatest.setAttribute('aria-selected', 'false');
            tabArchive.setAttribute('aria-selected', 'false');
            panel.hidden = false;
            tab.setAttribute('aria-selected', 'true');
            /* R2-O232: same degraded contract as issues. */
            if (typeof window.__showHydrateDegraded === 'function' &&
                typeof window.__hydrateExtraPanel === 'function') {
              window.__showHydrateDegraded(panel, function () {
                window.__hydrateExtraPanel(panel, key);
              });
            }
            settleScroll(panel.id);
            return panel;
          });
        }
        if (tabColl && viewColl) {
          tabColl.addEventListener('click', function () { showMine(viewColl, tabColl); });
        }
        if (tabWk && viewWk) {
          tabWk.addEventListener('click', function () { showMine(viewWk, tabWk); });
        }
        if (tabBreaking) {
          tabBreaking.addEventListener('click', function () { showMine('breaking', tabBreaking); });
        }
        if (tabAnime && viewAnime) {
          tabAnime.addEventListener('click', function () { showMine(viewAnime, tabAnime); });
        }
        if (tabAgent && viewAgent) {
          tabAgent.addEventListener('click', function () { showMine(viewAgent, tabAgent); });
        }
        if (tabAbout) {
          tabAbout.addEventListener('click', function () { showMine('about', tabAbout); });
        }
        if (tabTutorial && viewTutorial) {
          tabTutorial.addEventListener('click', function () { showMine(viewTutorial, tabTutorial); });
        }
        /* Every standard navigation path (tabs, archive entries,
           prev/next, search results, deep links) ends with a standard
           view's hidden attribute being lifted; when that happens the
           two new views close and their tabs deselect. */
        if (window.MutationObserver) {
          var mo = new MutationObserver(function (recs) {
            for (var i = 0; i < recs.length; i++) {
              if (!recs[i].target.hidden) { hideMine(); return; }
            }
          });
          /* R2-O285: MutationObserver 无 unobserve——被观察集 +
             disconnect 后对剩余目标重新 observe。 */
          var moTargets = new Set();
          function moWatch(panel) {
            if (!panel) { return; }
            moTargets.add(panel);
            mo.observe(panel, { attributes: true, attributeFilter: ['hidden'] });
          }
          var watched = [viewLatest, viewArchive];
          var _ap = allPanels();
          for (var p = 0; p < _ap.length; p++) { watched.push(_ap[p]); }
          for (var wv = 0; wv < watched.length; wv++) { moWatch(watched[wv]); }
          window.__part17ObservePanel = moWatch;
          window.__part17UnobservePanel = function (panel) {
            if (!panel || !moTargets.has(panel)) { return; }
            moTargets.delete(panel);
            mo.disconnect();
            moTargets.forEach(function (t) {
              mo.observe(t, { attributes: true, attributeFilter: ['hidden'] });
            });
          };
        }

        /* ---------- archive: 随便看看 ---------- */
        var rnd = document.getElementById('arch-random');
        if (rnd) {
          rnd.addEventListener('click', function () {
            if (!dates.length) { /* R2-O119: never a silent no-op */
              if (typeof window.__showLoadStatus === 'function') {
                window.__showLoadStatus('error', '往期索引暂未就绪，请稍后重试。');
              }
              return;
            }
            var pick = dates[Math.floor(Math.random() * dates.length)];
            var item = document.querySelector('.arch-item[data-open-date="' + pick + '"]');
            if (item) { item.click(); }
          });
        }

        /* ---------- pregen data load (95+ L3) ---------- */
        setLoadingNotes();
        if (window.__COLLECTIONS_DATA__) {
          /* monolith：数据已内联进页面，同步渲染。R2-O243: a
             malformed inline payload must land on the friendly
             error note, not abort the rest of this IIFE. */
          try {
            renderFromCollections(window.__COLLECTIONS_DATA__);
            collLoaded = true; window.__collState = 'loaded';
          } catch (e) {
            window.__collState = 'failed';
            setLoadErrorNotes();
          }
        } else if (window.location.protocol === 'file:') {
          /* file:// 下 fetch 不支持 file: 协议（会报控制台错误），与
             manifest / search-index 的守护一致：不发请求，直接显示提示。 */
          window.__collState = 'failed'; setLoadErrorNotes();
        } else if (typeof window.fetch === 'function') {
          loadCollections(); /* R2-O118/O119 */
        } else {
          window.__collState = 'failed'; setLoadErrorNotes();
        }

      })();

      /* 号外合集列表式 2026-11-12 (additive): the 号外合集 view
         opens on the list (#breaking-list, one row per extra:
         badge + title + date + one-line summary). Tapping a row
         swaps the list for that extra's full text
         (#breaking-detail, only the tapped .brk-item shown);
         the 「← 返回号外合集」 buttons above and below the
         article swap back. Re-clicking the 号外合集 tab (top tabs
         or the floating menu, which clicks the same tab) always
         lands back on the list.
         2026-11-13 hardening: all clicks inside the view are
         handled by ONE delegated listener on #view-breaking, so
         the rows and both back buttons (and any future extra's)
         can never end up unwired; and the top back button sits in
         a sticky bar (.brk-backbar) that stays pinned to the top
         of the viewport for the whole article, so the way back to
         the list is on screen at every scroll depth. */
      (function () {
        /* [95+ P3-I1] 首屏 IIFE 抽成可重入函数：拆分后号外面板按需加载，
           解析时可能只有占位 div（无 #breaking-list），绑定改由 hydrateExtra
           在面板就位后调 window.__wireBreakingPanel(panel) 重建；
           dataset.brkBound 守卫防重复绑定（与 dataset.navBound 同款）。
           解析时仍立即调一次，内联/monolith 树行为不变。 */
        function wireBreakingPanel(panel) {
          var view = panel || document.getElementById('view-breaking');
          if (!view) { return; }
          var list = view.querySelector('#breaking-list');
          var detail = view.querySelector('#breaking-detail');
          if (!list || !detail) { return; }
          if (view.dataset.brkBound) { return; }
          view.dataset.brkBound = '1';
          var items = detail.querySelectorAll('.brk-item');
          function showList() {
            if (typeof window.__userNav === 'function') { window.__userNav(); } /* R2-O008 (route tab click is __routeDriving-exempt) */
            detail.hidden = true;
            list.hidden = false;
          }
          function openItem(id) {
            /* [R2-O268] 先验目标存在再改状态：无效 id 零状态变更。 */
            var target = null;
            for (var i = 0; i < items.length; i++) {
              if (items[i].id === id) { target = items[i]; break; }
            }
            if (!target) {
              if (typeof window.__showLoadStatus === 'function') {
                window.__showLoadStatus('error', '未找到对应号外正文。');
              }
              return;
            }
            for (var j = 0; j < items.length; j++) {
              items[j].hidden = items[j] !== target;
            }
            if (typeof window.__userNav === 'function') { window.__userNav(); } /* R2-O008: 号外 detail switch is user navigation */
            rememberScroll();
            list.hidden = true;
            detail.hidden = false;
            settleScroll('brk-detail:' + id);
          }
          view.addEventListener('click', function (e) {
            var t = e.target;
            while (t && t !== view) {
              if (t.classList && t.classList.contains('brk-back')) {
                rememberScroll();
                /* [95+ P3-patch F1] 站内返回回列表不得新增历史记录：单篇是站内从
                   列表点开的（前一条记录就是列表），直接 history.back()，随后
                   popstate 路由切回列表，前进仍可逐级回到单篇；直达进来的单篇
                   （前一条不是站内列表），用 replaceState 把当前条目换成
                   #breaking。两种路径都不再触发 mo 的 scheduleHistorySync 补推
                   （history.back() 时 URL 已是 #breaking；replaceState 后
                   nextHash === lastRecordedHash，直接返回）。 */
                if (typeof window.__brkCanHistoryBack === 'function' && window.__brkCanHistoryBack()) {
                  window.history.back();
                } else {
                  showList();
                  if (typeof window.__replaceHistoryHash === 'function') { window.__replaceHistoryHash('#breaking'); }
                  settleScroll('view-breaking');
                }
                return;
              }
              var openId = (t.getAttribute && t.getAttribute('data-brk-open')) || null;
              if (openId) { openItem(openId); return; }
              t = t.parentNode;
            }
          });
          /* [R2-O269] tab 监听全局只绑一次，回调动态定位当前面板，
             水合回滚重试不再叠加旧闭包监听器。 */
          var tab = document.getElementById('tab-breaking');
          if (tab && !tab.dataset.brkTabWired) {
            tab.dataset.brkTabWired = '1';
            tab.addEventListener('click', function () {
              var cur = document.getElementById('view-breaking');
              if (!cur) { return; }
              var curList = cur.querySelector('#breaking-list');
              var curDetail = cur.querySelector('#breaking-detail');
              if (!curList || !curDetail) { return; }
              if (typeof window.__userNav === 'function') { window.__userNav(); }
              curDetail.hidden = true;
              curList.hidden = false;
            });
          }
        }
        window.__wireBreakingPanel = wireBreakingPanel;
        wireBreakingPanel(document.getElementById('view-breaking'));
      })();

      /* Section-nav right-edge fade state (additive): the strip's fade
         mask (see .secnav-scroll in the stylesheet) is lifted as soon
         as the strip is scrolled to its end — or does not overflow at
         all — so the final section name is never faded. Re-checked on
         scroll, on resize, and after view switches (a hidden view's
         strip measures 0 wide until it is shown). */
      (function () {
        var strips = [];
        /* R2-O274: keep each strip's scroll handler so unregister
           can removeEventListener symmetrically; re-registering the
           same node must not stack duplicate listeners. */
        var handlers = (typeof WeakMap === 'function') ? new WeakMap() : null;
        function bindStrip(s) {
          if (handlers && handlers.has(s)) { return; }
          var settle = null;
          var h = function () {
            upd(s);
            if (settle) { window.clearTimeout(settle); }
            settle = window.setTimeout(function () { settle = null; upd(s); }, 180);
          };
          h._clear = function () { if (settle) { window.clearTimeout(settle); settle = null; } };
          if (handlers) { handlers.set(s, h); }
          s.addEventListener('scroll', h, { passive: true });
          s.addEventListener('scrollend', h, { passive: true });
        }
        function unbindStrip(s) {
          if (!handlers) { return; }
          var h = handlers.get(s);
          if (h) {
            if (h._clear) { h._clear(); }
            s.removeEventListener('scroll', h);
            s.removeEventListener('scrollend', h);
            handlers.delete(s);
          }
        }
        function upd(s) {
          var noOverflow = s.scrollWidth <= s.clientWidth + 4;
          var start = noOverflow || s.scrollLeft <= 6;
          var end = noOverflow || s.scrollLeft + s.clientWidth >= s.scrollWidth - 6;
          s.classList.toggle('no-overflow', noOverflow);
          s.classList.toggle('at-start', start);
          s.classList.toggle('at-end', end);
        }
        function refresh() {
          for (var i = 0; i < strips.length; i++) { upd(strips[i]); }
        }
        window.__refreshSecnavFade = function (strip) {
          if (strip) { upd(strip); } else { refresh(); }
        };
        function init() {
          strips = Array.prototype.slice.call(document.querySelectorAll('.secnav-scroll'));
          for (var i = 0; i < strips.length; i++) { bindStrip(strips[i]); }
          refresh();
          window.addEventListener('resize', refresh);
          document.addEventListener('click', function () { setTimeout(refresh, 60); });
        }
        /* [95+ L2] 单条 strip 补注册：ensurePanel 水合新加载的期面板时复用；
           推入 strips、绑 scroll 监听、立即 upd 一次（已注册过的 strip 不重复推）。 */
        window.__registerSecnavStrip = function (strip) {
          if (!strip) { return; }
          if (strips.indexOf(strip) === -1) { strips.push(strip); }
          bindStrip(strip);
          upd(strip);
        };
        /* R2-O150: idempotent unregister (rollback / O149 eviction).
           R2-O274: also unbind the scroll listener. */
        window.__unregisterSecnavStrip = function (panel) {
          if (!panel || !panel.contains) { return; }
          var kept = [];
          for (var i = 0; i < strips.length; i++) {
            if (panel.contains(strips[i])) { unbindStrip(strips[i]); }
            else { kept.push(strips[i]); }
          }
          strips = kept;
        };
        if (document.readyState === 'loading') {
          document.addEventListener('DOMContentLoaded', init);
        } else { init(); }
      })();

      /* Mint 100-Point Architectural Shell (2026-11-30):
         1) Logical 7-Chapter Reordering of all 24 sections across all 30 issues
            (syncing DOM sections, mobile .secnav links, TOC, and Desktop Left Rail)
         2) Anti-Text-Wall Scannability Layer:
            - §1 Weather cards: core temp/condition/clothing upfront, 7 spec rows in clean <details>
            - §3/§4/§5/§8/§11/§21 list items: Title -> Body -> Mint Commentary -> Quiet Source
            - §7 Sports: bold scoreline promoted to its own header line
         3) Plain-Chinese micro-hints for first-time readers
         4) Desktop (>=1280px) Left Sticky Directory Rail with live scrollspy & reading progress
         5) Monthly Newspaper Archive Timeline for #view-archive */
      (function () {
        var wrap = document.querySelector('main.wrap');
        if (!wrap) return;

        /* Bosen 2026-12-07: desktop rail unified with mobile 5 pillars */
        var LOGICAL_CHAPTERS = [
          { name: '五城晨事', suffixes: ['-weather', '-news', '-events', '-campus'] },
          { name: '世声市潮', suffixes: ['-headlines', '-highlights', '-finance', '-sports', '-gossip'] },
          { name: '起居三餐', suffixes: ['-wellness', '-meal'] },
          { name: '案头开卷', suffixes: ['-english', '-ai', '-agent', '-history', '-quote', '-poem', '-reading'] },
          { name: '观星番影', suffixes: ['-astronomy', '-astro', '-tarot', '-song', '-anime', '-flashnews'] }
        ];

        var HINTS = {
          '-weather': 'AQI 越低空气越好（≤50 优，51–100 良）。',
          '-finance': '1 基点 = 0.01%；涨跌按中文习惯红涨绿跌标注；国际金价按当日中间价折算人民币。',
          '-astro': '按年内天数推演《周易》一卦（文化参考）；行星「视星等」数值越小越亮（负数最亮，肉眼极限约 6 等）。',
          '-tarot': '按年内天数 mod 22 轮抽大阿卡纳正位，作每日灵感提醒。',
          '-meal': '按周一至周日碳水循环配餐，蛋白锚点约 150 克（仅计必吃项）。',
          '-agent': '手把手讲清 AI 智能体怎么用，零基础也能看懂。',
          '-campus': '只收官方公布的辽宁及全国重要考试、招录与校园时间节点。',
          '-flashnews': '新番小讯收 48 小时内官方确认的新动画动态；有业界大事时同栏置顶 72 小时内「业界纪事」（讣告 / 公司 / 政策 / 完结）。'
        };

        var CN_NUM = ['一','二','三','四','五','六','七','八','九','十','十一','十二','十三','十四','十五','十六','十七','十八','十九','二十','二十一','二十二','二十三','二十四'];

        function getSuffix(id) {
          var idx = id.indexOf('-');
          return idx >= 0 ? id.slice(idx) : id;
        }

        /* 1) Reorder issue panels into the unified 5 pillars */
        /* [95+ L2] 单面板重排：ensurePanel 水合新加载的期面板时复用同一逻辑；
           data-reordered 守卫使重复调用无副作用。 */
        function reorderPanel(panel) {
          if (!(panel.id === 'view-latest' || /^view-\d{4}-\d{2}-\d{2}$/.test(panel.id))) return;
          if (panel.getAttribute('data-reordered')) return;
          panel.setAttribute('data-reordered', '1');

            var allSecs = Array.prototype.slice.call(panel.querySelectorAll('section.blk[id]'));
            if (!allSecs.length) return;

            // Map sections by suffix
            var bySuf = {};
            var leftovers = [];
            allSecs.forEach(function (sec) {
              var suf = getSuffix(sec.id);
              if (!bySuf[suf]) bySuf[suf] = sec;
              else leftovers.push(sec);
            });

            // Find insertion anchor (where first .cat-group or first section.blk sits)
            var firstAnchor = panel.querySelector('.cat-group') || allSecs[0];
            var insertParent = firstAnchor.parentNode;
            var marker = document.createComment('mint-logical-start');
            insertParent.insertBefore(marker, firstAnchor);

            // Remove old .cat-group wrappers and standalone .news-bigtitle
            var oldGroups = Array.prototype.slice.call(panel.querySelectorAll('.cat-group'));
            oldGroups.forEach(function (g) {
              while (g.firstChild) g.removeChild(g.firstChild);
              if (g.parentNode) g.parentNode.removeChild(g);
            });

            var orderedSecs = [];
            var secCounter = 0;

            LOGICAL_CHAPTERS.forEach(function (ch) {
              var chSecs = [];
              ch.suffixes.forEach(function (suf) {
                if (bySuf[suf]) {
                  chSecs.push(bySuf[suf]);
                  delete bySuf[suf];
                }
              });
              if (!chSecs.length) return;

              var grp = document.createElement('div');
              grp.className = 'cat-group';
              var head = document.createElement('div');
              head.className = 'cat-head';
              var startNo = secCounter + 1;
              var endNo = secCounter + chSecs.length;
              var rangeStr = (startNo < 10 ? '0' + startNo : startNo) + '–' + (endNo < 10 ? '0' + endNo : endNo);
              head.innerHTML = '<span class="cat-name">' + ch.name + '</span><span class="cat-range">' + rangeStr + '</span>';
              grp.appendChild(head);

              chSecs.forEach(function (sec) {
                secCounter++;
                var noEl = sec.querySelector(':scope > .blk-head .no');
                if (noEl) noEl.textContent = secCounter <= CN_NUM.length ? ('其' + CN_NUM[secCounter - 1]) : String(secCounter);
                grp.appendChild(sec);
                orderedSecs.push(sec);
              });

              insertParent.insertBefore(grp, marker);
            });

            // Append any unexpected extra sections so nothing is ever lost
            Object.keys(bySuf).forEach(function (k) { leftovers.push(bySuf[k]); });
            leftovers.forEach(function (sec) {
              insertParent.insertBefore(sec, marker);
              orderedSecs.push(sec);
            });
            insertParent.removeChild(marker);

            // Sync .secnav link order to match new logical order
            var navStrip = panel.querySelector('.secnav-scroll') || panel.querySelector('.secnav');
            if (navStrip) {
              var linkMap = {};
              Array.prototype.slice.call(navStrip.querySelectorAll('a[href^="#"]')).forEach(function (a) {
                linkMap[a.getAttribute('href').slice(1)] = a;
              });
              orderedSecs.forEach(function (sec) {
                if (linkMap[sec.id]) navStrip.appendChild(linkMap[sec.id]);
              });
            }
        }
        function reorderAllIssues() {
          var panels = wrap.querySelectorAll(':scope > [role="tabpanel"]');
          for (var p = 0; p < panels.length; p++) {
            reorderPanel(panels[p]);
          }
        }
        window.__reorderPanel = reorderPanel;

        /* 2) Scannability transforms (zero lost words/links) */
        /* [95+ L2] 单面板版：panel 为 Document（首屏解析）或期面板（水合）；
           三段子 pass 均有 data-*-clean 守卫，重复调用无副作用。 */
        function enhanceScannability(panel) {
          // A) §1 Weather: wrap <dl> + .wx-src into clean collapsible <details class="wx-more">
          var wxCards = panel.querySelectorAll('article.wx');
          for (var i = 0; i < wxCards.length; i++) {
            var card = wxCards[i];
            if (card.getAttribute('data-wx-clean')) continue;
            var dl = card.querySelector(':scope > dl');
            var tip = card.querySelector(':scope > .tip');
            var warn = card.querySelector(':scope > .warn');
            var src = card.querySelector(':scope > .wx-src');
            if (!dl) {
              /* Plain-paragraph cards (041 期起 lemon 亲笔期): no
                 .wx-cond/<dl>/.wx-src anatomy, just detail <p>s after
                 .wx-temp. Wrap those paragraphs (source line included)
                 into the same collapsible .wx-more, or the toggle
                 button flips its label while nothing folds. Face
                 elements (h3/.wx-date/.wx-temp/.wx-cond) and .tip/.warn
                 stay outside, mirroring the <dl> branch. */
              var plain = [];
              for (var q = 0; q < card.children.length; q++) {
                var ch = card.children[q];
                if (ch.tagName !== 'P') continue;
                if (ch.classList.contains('wx-date') ||
                    ch.classList.contains('wx-temp') ||
                    ch.classList.contains('wx-cond') ||
                    ch.classList.contains('wx-face') ||
                    ch.classList.contains('tip') ||
                    ch.classList.contains('warn')) continue;
                plain.push(ch);
              }
              if (!plain.length) continue;
              card.setAttribute('data-wx-clean', '1');
              var pdet = document.createElement('details');
              pdet.className = 'wx-more';
              var psum = document.createElement('summary');
              psum.textContent = '展开逐时 · 风力 · 湿度 · 空气质量 · 明日详情';
              pdet.appendChild(psum);
              for (var r = 0; r < plain.length; r++) { pdet.appendChild(plain[r]); }
              if (warn) card.appendChild(warn);
              if (tip) card.appendChild(tip);
              card.appendChild(pdet);
              continue;
            }
            card.setAttribute('data-wx-clean', '1');
            var det = document.createElement('details');
            det.className = 'wx-more';
            var sum = document.createElement('summary');
            sum.textContent = '展开逐时 · 风力 · 湿度 · 空气质量 · 明日详情';
            det.appendChild(sum);
            /* wx-cond cap 120 (2026-12-26): overflow detail folds with dl */
            var wxDetail = card.querySelector(':scope > .wx-detail');
            if (wxDetail) det.appendChild(wxDetail);
            det.appendChild(dl);
            if (src) det.appendChild(src);
            if (warn) card.appendChild(warn);
            if (tip) card.appendChild(tip);
            card.appendChild(det);
          }

          // B) Structured list anatomy for §3, §4, §5, §8, §11, §21 (Title -> Body -> Commentary -> Source)
          var items = panel.querySelectorAll('.hl ol > li, .mod[data-mod="events"] ol > li, .mod[data-mod="gossip"] ol > li, .hist ol > li');
          for (var j = 0; j < items.length; j++) {
            var li = items[j];
            if (li.getAttribute('data-li-clean')) continue;
            var firstEl = li.firstElementChild;
            if (!firstEl || firstEl.tagName !== 'B') continue;
            li.setAttribute('data-li-clean', '1');

            firstEl.classList.add('li-head');
            // Clean leading colon or em-dash right after <b>title</b>
            var nextNode = firstEl.nextSibling;
            if (nextNode && nextNode.nodeType === 3) {
              nextNode.nodeValue = nextNode.nodeValue.replace(/^(?:[：:]|——)\s*/, '');
            }

            // Separate trailing （来源：...） and ——commentary cleanly via innerHTML safe split
            var restHtml = li.innerHTML.slice(firstEl.outerHTML.length).replace(/^\s*(?:[：:]|——)\s*/, '');
            var srcPart = '';
            var takePart = '';

            // Extract trailing source block （来源：...） or (来源：...)
            var srcMatch = restHtml.match(/([（(]\s*来源[：:][\s\S]*[）)])\s*$/);
            if (srcMatch) {
              srcPart = srcMatch[1];
              restHtml = restHtml.slice(0, srcMatch.index).trim();
            }

            // Extract leading source parenthetical right after <b>title</b> (e.g. §5 headlines)
            if (!srcPart && /^[（(]/.test(restHtml)) {
              var depth = 0, endIdx = -1, inTag = false;
              for (var ci = 0; ci < restHtml.length; ci++) {
                var ch = restHtml.charAt(ci);
                if (ch === '<') { inTag = true; continue; }
                if (ch === '>') { inTag = false; continue; }
                if (inTag) continue;
                if (ch === '（' || ch === '(') depth++;
                else if (ch === '）' || ch === ')') {
                  depth--;
                  if (depth === 0) { endIdx = ci; break; }
                }
              }
              if (endIdx > 0) {
                var leadParen = restHtml.slice(0, endIdx + 1);
                if (leadParen.indexOf('<a ') !== -1) {
                  srcPart = leadParen;
                  restHtml = restHtml.slice(endIdx + 1).replace(/^\s*(?:[：:]|——)\s*/, '').trim();
                }
              }
            }

            // Extract ——commentary line (in §4 highlights; match first —— after sentence end)
            var takeMatch = restHtml.match(/([。！？!?\n])\s*(——[\s\S]*)$/);
            if (takeMatch) {
              takePart = takeMatch[2].trim();
              restHtml = (restHtml.slice(0, takeMatch.index) + takeMatch[1]).trim();
            } else {
              var takeIdx = restHtml.lastIndexOf('——');
              if (takeIdx > 10) {
                takePart = restHtml.slice(takeIdx).trim();
                restHtml = restHtml.slice(0, takeIdx).trim();
              }
            }

            restHtml = restHtml.replace(/^\s*(?:[：:]|——)\s*/, '').trim();
            var out = firstEl.outerHTML;
            if (restHtml.replace(/<[^>]+>/g, '').trim()) {
              out += '<span class="li-body">' + restHtml + '</span>';
            }
            if (takePart) out += '<span class="li-take">' + takePart + '</span>';
            if (srcPart) out += '<span class="li-src">' + srcPart + '</span>';
            li.innerHTML = out;
          }

          // C) §7 Sports: promote bold scoreline to its own clean header line
          var sportPs = panel.querySelectorAll('.sport > p');
          for (var k = 0; k < sportPs.length; k++) {
            var sp = sportPs[k];
            if (sp.getAttribute('data-sp-clean')) continue;
            var sb = sp.firstElementChild;
            if (sb && sb.tagName === 'B') {
              sp.setAttribute('data-sp-clean', '1');
              sb.classList.add('sport-score-head');
              var sn = sb.nextSibling;
              if (sn && sn.nodeType === 3) sn.nodeValue = sn.nodeValue.replace(/^[：:]\s*/, '');
            }
          }

          // D) Mobile stacked key-value cards: stamp data-label from thead th onto every tbody td
          var tables = panel.querySelectorAll('table.price-table');
          for (var ti = 0; ti < tables.length; ti++) {
            var tbl = tables[ti];
            if (tbl.getAttribute('data-table-labeled')) continue;
            var ths = tbl.querySelectorAll('thead tr th');
            if (!ths || !ths.length) continue;
            tbl.setAttribute('data-table-labeled', '1');
            var headers = [];
            for (var hi = 0; hi < ths.length; hi++) {
              headers.push(ths[hi].textContent.replace(/\s+/g, ' ').trim());
            }
            var rows = tbl.querySelectorAll('tbody tr');
            for (var ri = 0; ri < rows.length; ri++) {
              var cells = rows[ri].children;
              for (var ci = 0; ci < cells.length; ci++) {
                if (cells[ci].tagName === 'TD' && headers[ci]) {
                  cells[ci].setAttribute('data-label', headers[ci]);
                }
              }
            }
          }

          // E) Long-section folding with strictly synchronized top/bottom labels
          wireLongSectionFolds(panel);

          // F) Express jump from 3-minute Quickread tags to matching sections (zero copy changed)
          wireQuickreadJumps(panel);

          // G) Batch 1 New Edition: 4 editorial layout languages across all 36 issues (001-032 24-sec, 033 17-sec, 034+ 18-sec)
          applyEditorialLanguages(panel);
        }

        var EDITORIAL_LANG_MAP = {
          news: 'lang-broadsheet', headlines: 'lang-broadsheet', highlights: 'lang-broadsheet',
          events: 'lang-broadsheet', campus: 'lang-broadsheet', history: 'lang-broadsheet',
          sports: 'lang-broadsheet', gossip: 'lang-broadsheet', flashnews: 'lang-broadsheet',
          weather: 'lang-ledger', finance: 'lang-ledger', astro: 'lang-ledger', tarot: 'lang-ledger',
          wellness: 'lang-supplement', english: 'lang-supplement', quote: 'lang-supplement',
          poem: 'lang-supplement', reading: 'lang-supplement', astronomy: 'lang-supplement',
          song: 'lang-supplement', anime: 'lang-supplement',
          meal: 'lang-notebook', ai: 'lang-notebook', agent: 'lang-notebook'
        };

        function applyEditorialLanguages(panel) {
          var secs = panel.querySelectorAll('section.blk[id]');
          for (var i = 0; i < secs.length; i++) {
            var sec = secs[i];
            if (sec.getAttribute('data-ed-lang')) continue;
            var suf = (getSuffix(sec.id) || '').replace(/^-/, '');
            var lang = EDITORIAL_LANG_MAP[suf] || 'lang-broadsheet';
            sec.setAttribute('data-ed-lang', lang);
            sec.classList.add(lang);
          }
        }

        var QUICKREAD_TAG_MAP = {
          '天气': 'weather',
          '国内': 'headlines',
          '国际': 'headlines',
          '科技': 'headlines',
          '要闻': 'headlines',
          '热搜': 'headlines',
          '城事': 'events',
          '活动': 'events',
          '日程': 'events',
          '金融': 'finance',
          '早市': 'finance',
          '市场': 'finance',
          '体育': 'sports',
          '赛场': 'sports',
          '娱乐': 'gossip',
          '艺闻': 'gossip',
          '天文': 'astro',
          '月相': 'astro',
          '观星': 'astro',
          'AI': 'ai',
          '番剧': 'anime'
        };

        function wireQuickreadJumps(panel) {
          var tags = panel.querySelectorAll('.quickread-item > .quickread-tag');
          for (var i = 0; i < tags.length; i++) {
            var tag = tags[i];
            if (tag.getAttribute('data-qr-jump')) continue;
            var label = (tag.textContent || '').replace(/\s+/g, '').trim();
            var suf = QUICKREAD_TAG_MAP[label];
            if (!suf) continue;
            var scope = tag.closest ? (tag.closest('.issue-panel, #view-latest') || panel) : panel;
            var target = scope.querySelector('section.blk[id$="-' + suf + '"]');
            if (!target) continue;
            tag.setAttribute('data-qr-jump', target.id);
            tag.classList.add('is-jumpable');
            tag.setAttribute('role', 'button');
            tag.setAttribute('tabindex', '0');
            tag.setAttribute('title', '点击直达对应栏目');
            var jump = (function (sec) {
              return function () {
                if (typeof window.__userNav === 'function') { window.__userNav(); }
                expandSectionIfFolded(sec);
                sec.scrollIntoView({
                  behavior: (window.__scrollBehavior ? window.__scrollBehavior() : 'smooth'),
                  block: 'start'
                });
                if (typeof window.__focusSection === 'function') { window.__focusSection(sec); }
              };
            })(target);
            tag.addEventListener('click', jump);
            tag.addEventListener('keydown', (function (fn) {
              return function (e) {
                if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
                  e.preventDefault();
                  fn();
                }
              };
            })(jump));
          }
        }

        function setSectionFolded(sec, folded) {
          if (!sec || !sec.classList) return;
          var isFolded = !!folded;
          sec.classList.toggle('is-folded', isFolded);
          var h2 = sec.querySelector(':scope > .blk-head h2');
          var title = h2 ? h2.textContent.replace(/\s+/g, ' ').trim() : '本栏';
          var topBtn = sec.querySelector(':scope > .blk-head > .blk-fold-btn');
          if (topBtn) {
            topBtn.textContent = isFolded ? '展开' : '收起';
            topBtn.setAttribute('aria-expanded', isFolded ? 'false' : 'true');
            topBtn.setAttribute('aria-label', title + (isFolded ? '：展开全文' : '：收起长栏'));
          }
          var moreBtn = sec.querySelector(':scope > .blk-fold-more');
          if (moreBtn) {
            moreBtn.hidden = !isFolded;
            moreBtn.setAttribute('aria-expanded', isFolded ? 'false' : 'true');
            moreBtn.textContent = '已收起「' + title + '」· 点击展开';
          }
          if (typeof window.syncSecnavSpy === 'function') {
            if (typeof window.requestAnimationFrame === 'function') {
              window.requestAnimationFrame(function () { window.syncSecnavSpy(); });
            } else {
              window.syncSecnavSpy();
            }
          }
        }

        function expandSectionIfFolded(target) {
          if (!target) return;
          var sec = (target.matches && target.matches('section.blk'))
            ? target
            : (target.closest ? target.closest('section.blk') : null);
          if (sec && sec.classList && sec.classList.contains('is-folded')) {
            setSectionFolded(sec, false);
          }
        }

        function cleanSectionCharCount(sec) {
          var total = 0;
          function walk(node) {
            if (!node) return;
            var nt = node.nodeType;
            if (nt === 3) {
              var s = node.nodeValue;
              if (s) total += s.replace(/\s+/g, '').length;
              return;
            }
            if (nt !== 1) return;
            var tag = node.tagName;
            if (tag === 'SCRIPT' || tag === 'STYLE') return;
            if (node !== sec && node.classList &&
                (node.classList.contains('blk-head') ||
                 node.classList.contains('blk-hint') ||
                 node.classList.contains('blk-fold-more'))) {
              return;
            }
            for (var c = node.firstChild; c; c = c.nextSibling) {
              walk(c);
            }
          }
          walk(sec);
          return total;
        }

        function wireLongSectionFolds(panel) {
          var secs = panel.querySelectorAll('section.blk[id]');
          for (var i = 0; i < secs.length; i++) {
            var sec = secs[i];
            if (sec.getAttribute('data-fold-wired')) continue;
            if (/-weather$/.test(sec.id)) continue; /* Weather has its own 5-city expand/collapse */
            var head = sec.querySelector(':scope > .blk-head');
            if (!head) continue;
            var chars = cleanSectionCharCount(sec);
            if (chars < 1200) continue;

            sec.setAttribute('data-fold-wired', '1');
            var h2 = head.querySelector('h2');
            var title = h2 ? h2.textContent.replace(/\s+/g, ' ').trim() : '本栏';
            var body = document.createElement('div');
            body.className = 'blk-fold-body';
            var bodyId = sec.id + '-fold-body';
            body.id = bodyId;

            var child = head.nextSibling;
            while (child) {
              var next = child.nextSibling;
              if (child.nodeType === 1 && child.classList && child.classList.contains('blk-hint')) {
                child = next;
                continue;
              }
              body.appendChild(child);
              child = next;
            }
            sec.appendChild(body);

            var topBtn = document.createElement('button');
            topBtn.type = 'button';
            topBtn.className = 'blk-fold-btn';
            topBtn.setAttribute('aria-controls', bodyId);
            topBtn.addEventListener('click', (function (s) {
              return function () {
                setSectionFolded(s, !s.classList.contains('is-folded'));
              };
            })(sec));
            head.appendChild(topBtn);

            var moreBtn = document.createElement('button');
            moreBtn.type = 'button';
            moreBtn.className = 'blk-fold-more';
            moreBtn.setAttribute('aria-controls', bodyId);
            moreBtn.textContent = '已收起「' + title + '」· 点击展开';
            moreBtn.addEventListener('click', (function (s) {
              return function () {
                setSectionFolded(s, false);
              };
            })(sec));
            sec.appendChild(moreBtn);

            /* All long sections start expanded on both desktop and mobile
               (zero extra clicks, zero mid-paragraph truncation); readers who
               want to skip a long section tap the header "收起" button. */
            setSectionFolded(sec, false);
          }
        }

        window.__setSectionFolded = setSectionFolded;
        window.__expandSectionIfFolded = expandSectionIfFolded;
        window.__enhancePanel = enhanceScannability;

        /* Auto-expand folded section on hash jump or in-page anchor click */
        window.addEventListener('hashchange', function () {
          var h = (window.location.hash || '').slice(1);
          if (!h) return;
          var t = document.getElementById(h);
          if (t) expandSectionIfFolded(t);
        });
        document.addEventListener('click', function (e) {
          var a = e.target && e.target.closest ? e.target.closest('a[href^="#"]') : null;
          if (!a) return;
          var h = (a.getAttribute('href') || '').slice(1);
          if (!h) return;
          var t = document.getElementById(h);
          if (t) expandSectionIfFolded(t);
        });

        /* 3) Plain-Chinese micro-hints for first-time readers */
        /* [95+ L2] 单面板版：panel 为 Document（首屏解析）或期面板（水合）；
           已插 .blk-hint 的节跳过，重复调用无副作用。 */
        function injectReaderHints(panel) {
          var secs = panel.querySelectorAll('section.blk[id]');
          for (var i = 0; i < secs.length; i++) {
            var sid = secs[i].id;
            var head = secs[i].querySelector(':scope > .blk-head');
            if (!head || secs[i].querySelector(':scope > .blk-hint')) continue;
            var suf = getSuffix(sid);
            if (HINTS[suf]) {
              var p = document.createElement('p');
              p.className = 'blk-hint';
              p.textContent = HINTS[suf];
              head.parentNode.insertBefore(p, head.nextSibling);
            }
          }
        }
        window.__injectPanelHints = injectReaderHints;

        /* 4) Desktop Left Sticky Directory Rail */
        var rail = document.createElement('aside');
        rail.className = 'mint-rail';
        rail.setAttribute('aria-label', '本期目录轨');
        wrap.insertBefore(rail, wrap.firstChild);

        var activeLinks = [];
        var activeSecs = [];
        var pctEl = null;
        var barEl = null;
        var lastRailSig = ''; /* R2-O152 */
        var prevCur = -1; /* R2-O153 */
        var prevPct = -1; /* R2-O153 */

        function getVisiblePanel() {
          var panels = wrap.querySelectorAll(':scope > [role="tabpanel"]');
          for (var i = 0; i < panels.length; i++) {
            if (!panels[i].hidden && panels[i].offsetParent !== null) return panels[i];
          }
          return null;
        }

        /* Assign a stable anchor id to an element that lacks one, so the
           rail can link to it. Ids are deterministic per view + index. */
        function ensureAnchorId(el, prefix, idx) {
          if (!el) return null;
          if (!el.id) el.id = prefix + '-' + idx;
          return el.id;
        }

        function extractIssueAnchors(panel) {
          var groups = panel.querySelectorAll('.cat-group');
          var out = [];
          var total = 0;
          for (var g = 0; g < groups.length; g++) {
            var gTitle = groups[g].querySelector('.cat-name');
            var gName = gTitle ? gTitle.textContent.trim() : '';
            var secs = groups[g].querySelectorAll('section.blk[id]');
            if (!secs.length) continue;
            var items = [];
            for (var s = 0; s < secs.length; s++) {
              var h2 = secs[s].querySelector('.blk-head h2');
              items.push({ id: secs[s].id, label: h2 ? h2.textContent.trim() : secs[s].id, level: 1 });
            }
            total += items.length;
            out.push({ name: gName, items: items });
          }
          return total ? { title: '本期目录', groups: out, total: total } : null;
        }

        function extractArchiveAnchors(panel) {
          var heads = panel.querySelectorAll('.arch-month-head');
          if (!heads.length) return null;
          var items = [];
          for (var i = 0; i < heads.length; i++) {
            var id = ensureAnchorId(heads[i], 'arch-month', i);
            items.push({ id: id, label: heads[i].textContent.trim().replace(/\s+/g, ' '), level: 1 });
          }
          return { title: '往期藏卷', groups: [{ name: '', items: items }], total: items.length };
        }

        function escRail(s) {
          return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
        }

        function extractBreakingAnchors(panel) {
          var list = panel.querySelector('#breaking-list');
          var detail = panel.querySelector('#breaking-detail');
          if (detail && !detail.hidden) {
            var activeArt = detail.querySelector('.brk-item:not([hidden])');
            if (activeArt) {
              var h3 = activeArt.querySelector('h3');
              var id = ensureAnchorId(activeArt, 'brk-art', 0);
              return { title: '号外正文', groups: [{ name: '', items: [{ id: id, label: h3 ? h3.textContent.trim() : id, level: 1 }] }], total: 1 };
            }
          }
          if (list && !list.hidden) {
            var rows = list.querySelectorAll('.brk-row[data-brk-open]');
            if (rows.length) {
              var items = [];
              for (var i = 0; i < rows.length; i++) {
                var id = ensureAnchorId(rows[i], 'brk-row', i);
                var t = rows[i].querySelector('.coll-title');
                items.push({ id: id, label: t ? t.textContent.trim() : rows[i].textContent.trim(), level: 1 });
              }
              return { title: '号外急笺', groups: [{ name: '', items: items }], total: items.length };
            }
          }
          var arts = panel.querySelectorAll('.brk-item[id]');
          if (!arts.length) return null;
          var items = [];
          for (var j = 0; j < arts.length; j++) {
            var h3b = arts[j].querySelector('h3');
            items.push({ id: arts[j].id, label: h3b ? h3b.textContent.trim() : arts[j].id, level: 1 });
          }
          return { title: '号外急笺', groups: [{ name: '', items: items }], total: items.length };
        }

        function extractAboutAnchors(panel) {
          var h2s = panel.querySelectorAll('h2.brief-title');
          if (!h2s.length) return null;
          var items = [];
          for (var i = 0; i < h2s.length; i++) {
            var id = ensureAnchorId(h2s[i], 'about-h2', i);
            items.push({ id: id, label: h2s[i].textContent.trim(), level: 1 });
          }
          return { title: '刊记与人', groups: [{ name: '', items: items }], total: items.length };
        }

        function extractTutorialAnchors(panel) {
          var heads = panel.querySelectorAll('.tut-body h2, .tut-body h3');
          var items = [];
          var n = 0;
          for (var i = 0; i < heads.length; i++) {
            var h = heads[i];
            if (h.offsetParent === null) continue;
            var id = ensureAnchorId(h, 'tut-h', n);
            items.push({ id: id, label: h.textContent.trim(), level: h.tagName === 'H3' ? 2 : 1 });
            n++;
          }
          if (!items.length) return null;
          return { title: 'Antigravity 教程', groups: [{ name: '', items: items }], total: items.length };
        }

        function extractCollectionsAnchors(panel) {
          var heads = panel.querySelectorAll('#coll-root .coll-h h3');
          if (!heads.length) return null;
          var items = [];
          for (var i = 0; i < heads.length; i++) {
            var id = ensureAnchorId(heads[i], 'coll-h', i);
            items.push({ id: id, label: heads[i].textContent.trim(), level: 1 });
          }
          return { title: '清赏雅集', groups: [{ name: '', items: items }], total: items.length };
        }

        function extractWeeklyAnchors(panel) {
          var root = panel.querySelector('#wk-root');
          if (!root) return null;
          var items = [];
          var children = root.children;
          var dIdx = 0, hIdx = 0;
          for (var i = 0; i < children.length; i++) {
            var el = children[i];
            if (el.classList && el.classList.contains('coll-h')) {
              var h3 = el.querySelector('h3');
              if (h3) {
                var hid = ensureAnchorId(h3, 'weekly-h', hIdx++);
                items.push({ id: hid, label: h3.textContent.trim(), level: 1 });
              }
            } else if (el.classList && el.classList.contains('wk-day')) {
              var dEl = el.querySelector('.wk-day-head .d');
              if (dEl) {
                var did = ensureAnchorId(el, 'weekly-day', dIdx++);
                items.push({ id: did, label: dEl.textContent.trim(), level: 2 });
              }
            }
          }
          if (!items.length) return null;
          return { title: '七日回望', groups: [{ name: '', items: items }], total: items.length };
        }

        function extractListItemsAnchors(panel, rootSelector, title, prefix) {
          var rows = panel.querySelectorAll(rootSelector + ' .coll-list > .coll-item');
          if (!rows.length) return null;
          var items = [];
          for (var i = 0; i < rows.length; i++) {
            var id = ensureAnchorId(rows[i], prefix, i);
            var t = rows[i].querySelector('.coll-title');
            items.push({ id: id, label: t ? t.textContent.trim() : rows[i].textContent.trim(), level: 1 });
          }
          return { title: title, groups: [{ name: '', items: items }], total: items.length };
        }

        function extractAnimeAnchors(panel) {
          var groups = [];
          var total = 0;
          var picksSec = panel.querySelector('#anime-picks-section');
          var indSec = panel.querySelector('#anime-industry-section');
          var showIndustry = !!(indSec && !indSec.hidden);
          if (!showIndustry && (!picksSec || !picksSec.hidden)) {
            var picksRows = panel.querySelectorAll('#anime-root .coll-list > .coll-item');
            if (picksRows.length) {
              var pItems = [];
              for (var i = 0; i < picksRows.length; i++) {
                var pid = ensureAnchorId(picksRows[i], 'anime-item', i);
                var pt = picksRows[i].querySelector('.coll-title');
                pItems.push({ id: pid, label: pt ? pt.textContent.trim() : picksRows[i].textContent.trim(), level: 1 });
              }
              groups.push({ name: '一帧好番', items: pItems });
              total += pItems.length;
            }
          }
          if (showIndustry && indSec) {
            var iItems = [];
            var cards = indSec.querySelectorAll('#industry-root .industry-card');
            for (var j = 0; j < cards.length; j++) {
              var cid = ensureAnchorId(cards[j], 'industry-item', j);
              var ct = cards[j].querySelector('.industry-title');
              iItems.push({ id: cid, label: ct ? ct.textContent.trim() : cards[j].textContent.trim(), level: 1 });
            }
            if (!iItems.length) {
              iItems.push({ id: 'anime-industry-section', label: '业界纪事归档', level: 1 });
            }
            groups.push({ name: '业界纪事', items: iItems });
            total += iItems.length;
          }
          if (!total) return null;
          return { title: showIndustry ? '番影留帧 · 业界纪事' : '番影留帧 · 一帧好番', groups: groups, total: total };
        }

        function extractHeadingsAnchors(panel, title, prefix) {
          var heads = panel.querySelectorAll('h2, h3');
          var items = [];
          var n = 0;
          for (var i = 0; i < heads.length; i++) {
            var h = heads[i];
            if (h.offsetParent === null) continue;
            var id = ensureAnchorId(h, prefix, n);
            items.push({ id: id, label: h.textContent.trim(), level: h.tagName === 'H3' ? 2 : 1 });
            n++;
          }
          if (!items.length) return null;
          return { title: title, groups: [{ name: '', items: items }], total: items.length };
        }

        var railData = null;
        var railViewId = '';

        function clearRail() {
          /* R2-O152: never drop keyboard focus to body when the
             rail that held it is torn down in the background. */
          var focusWasInRail = rail.contains(document.activeElement);
          wrap.classList.remove('has-rail');
          rail.classList.remove('mint-rail-short');
          rail.innerHTML = '';
          activeLinks = [];
          activeSecs = [];
          pctEl = null;
          barEl = null;
          railData = null;
          railViewId = '';
          lastRailSig = '';
          prevCur = -1;
          prevPct = -1;
          syncTocFab();
          if (focusWasInRail && typeof window.__focusSection === 'function') {
            window.__focusSection(document.getElementById('main'));
          }
        }

        function extractAgentAnchors(panel) {
          var batches = panel.querySelectorAll('#agent-root .agent-batch');
          if (!batches.length) {
            return extractListItemsAnchors(panel, '#agent-root', 'Agent 课札', 'agent-lesson');
          }
          var groups = [];
          var total = 0;
          var idx = 0;
          for (var b = 0; b < batches.length; b++) {
            var batch = batches[b];
            if (batch.hidden) continue;
            var h = batch.querySelector('.agent-batch-title');
            var gName = h ? h.textContent.trim() : '';
            var rows = batch.querySelectorAll('.coll-list > .coll-item');
            var items = [];
            for (var r = 0; r < rows.length; r++) {
              var id = ensureAnchorId(rows[r], 'agent-lesson', idx++);
              var t = rows[r].querySelector('.coll-title');
              items.push({ id: id, label: t ? t.textContent.trim() : rows[r].textContent.trim(), level: 1 });
            }
            if (items.length) {
              groups.push({ name: gName, items: items });
              total += items.length;
            }
          }
          if (!total) return null;
          return { title: 'Agent 课札', groups: groups, total: total };
        }

        function rebuildMintRail() {
          var panel = getVisiblePanel();
          if (!panel) { clearRail(); return; }
          var id = panel.id;
          railViewId = id;
          var data = null;
          if (id === 'view-latest' || /^view-\d{4}-\d{2}-\d{2}$/.test(id)) data = extractIssueAnchors(panel);
          else if (id === 'view-archive') data = extractArchiveAnchors(panel);
          else if (id === 'view-breaking') data = extractBreakingAnchors(panel);
          else if (id === 'view-about') data = extractAboutAnchors(panel);
          else if (id === 'view-tutorial') data = extractTutorialAnchors(panel);
          else if (id === 'view-collections') data = extractCollectionsAnchors(panel);
          else if (id === 'view-weekly') data = extractWeeklyAnchors(panel);
          else if (id === 'view-anime') data = extractAnimeAnchors(panel);
          else if (id === 'view-agent') data = extractAgentAnchors(panel);
          railData = data;
          syncTocFab();
          if (!data || !data.total) { clearRail(); return; }
          rail.classList.remove('mint-rail-short');
          wrap.classList.add('has-rail');
          /* R2-O152: identical structure keeps the existing DOM,
             so a background rebuild cannot destroy the focused
             rail link; only the scroll highlight refreshes. */
          var sigParts = [id, data.title || ''];
          data.groups.forEach(function (grp) {
            sigParts.push('#' + grp.name);
            grp.items.forEach(function (it) {
              sigParts.push(it.id + '=' + it.label + ':' + it.level);
            });
          });
          var sig = sigParts.join('|');
          if (sig === lastRailSig && activeLinks.length) { updateScroll(); return; }
          var isIssue = id === 'view-latest' || /^view-\d{4}-\d{2}-\d{2}$/.test(id);
          var out = '<div class="mint-rail-head"><span>INDEX · 目录</span><span class="mint-rail-pct" id="mint-rail-pct">0%</span></div>' +
                    '<div class="mint-rail-bar"><i id="mint-rail-fill"></i></div>';
          if (!isIssue && data.title) {
            out += '<div class="mint-rail-subhead"><span>' + escRail(data.title) + '</span><small>' + data.total + ' 项</small></div>';
          }
          var idx = 0;
          for (var g = 0; g < data.groups.length; g++) {
            var grp = data.groups[g];
            if (!grp.items.length) continue;
            out += '<div class="mint-rail-grp">';
            if (grp.name) out += '<div class="mint-rail-grp-title">' + escRail(grp.name) + '</div>';
            for (var s = 0; s < grp.items.length; s++) {
              idx++;
              var it = grp.items[s];
              var no = idx < 10 ? '0' + idx : String(idx);
              var sub = it.level === 2 ? ' mint-rail-link-sub' : '';
              out += '<a class="mint-rail-link' + sub + '" href="#' + escRail(it.id) + '" data-sec="' + escRail(it.id) + '" title="' + escRail(it.label) + '">' +
                     '<span class="mint-rail-no">' + no + '</span><span>' + escRail(it.label) + '</span></a>';
            }
            out += '</div>';
          }
          out += '<div class="mint-rail-foot"><a class="mint-rail-link" href="#" data-rail-top="1"><span class="mint-rail-no">↑</span><span>回到顶部</span></a></div>';
          /* R2-O152: remember rail focus across the DOM replace;
             focus outside the rail is never touched. */
          var focusSec = null;
          var focusTop = false;
          if (rail.contains(document.activeElement)) {
            focusSec = document.activeElement.getAttribute('data-sec');
            focusTop = !!document.activeElement.getAttribute('data-rail-top');
          }
          rail.innerHTML = out;
          var topLink = rail.querySelector('[data-rail-top]');
          if (topLink) topLink.addEventListener('click', function (e) {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: (window.__scrollBehavior ? window.__scrollBehavior() : 'smooth') }); /* R2-O044 */
            if (typeof window.__focusSection === 'function') {
              window.__focusSection(document.getElementById('main')); /* R2-O040 */
            }
          });
          pctEl = document.getElementById('mint-rail-pct');
          barEl = document.getElementById('mint-rail-fill');
          activeLinks = Array.prototype.slice.call(rail.querySelectorAll('.mint-rail-link[data-sec]'));
          activeSecs = activeLinks.map(function (a) { return document.getElementById(a.getAttribute('data-sec')); });
          lastRailSig = sig;
          prevCur = -1;
          prevPct = -1;
          if (focusSec || focusTop) {
            var restore = focusTop ? rail.querySelector('[data-rail-top]') : null;
            for (var fi = 0; !restore && fi < activeLinks.length; fi++) {
              if (activeLinks[fi].getAttribute('data-sec') === focusSec) { restore = activeLinks[fi]; }
            }
            if (!restore) { restore = activeLinks[0] || null; }
            if (restore) {
              try { restore.focus({ preventScroll: true }); }
              catch (e) { restore.focus(); }
            }
          }
          updateScroll();
        }

        /* Mobile: the 目录 entry in the fab menu. Issue views already have
           their per-secnav 目录 button, so the fab entry only shows for
           non-issue views with 3+ anchors. */
        function syncTocFab() {
          var btn = document.querySelector('.fab-item[data-fab="toc"]');
          if (!btn) return;
          var isIssue = railViewId === 'view-latest' || /^view-\d{4}-\d{2}-\d{2}$/.test(railViewId);
          var show = !!(railData && railData.total >= 3 && !isIssue);
          btn.hidden = !show;
          if (!show) {
            var p = document.getElementById('rail-toc-panel');
            if (p) p.hidden = true;
          }
        }

        window.openRailTocPanel = function () {
          var p = document.getElementById('rail-toc-panel');
          if (!p) return;
          if (!p.hidden) { p.hidden = true; return; }
          if (!railData || !railData.total) { p.hidden = true; return; }
          var out = '<div class="mint-rail-head"><span>' + escRail(railData.title) + '</span><span class="mint-rail-pct">' + railData.total + ' 项</span></div>';
          var idx = 0;
          for (var g = 0; g < railData.groups.length; g++) {
            var grp = railData.groups[g];
            if (!grp.items.length) continue;
            out += '<div class="mint-rail-grp">';
            if (grp.name) out += '<div class="mint-rail-grp-title">' + escRail(grp.name) + '</div>';
            for (var s = 0; s < grp.items.length; s++) {
              idx++;
              var it = grp.items[s];
              var sub = it.level === 2 ? ' mint-rail-link-sub' : '';
              out += '<a class="mint-rail-link' + sub + '" href="#' + escRail(it.id) + '" data-toc-sec="' + escRail(it.id) + '">' +
                     '<span class="mint-rail-no">' + (idx < 10 ? '0' + idx : String(idx)) + '</span><span>' + escRail(it.label) + '</span></a>';
            }
            out += '</div>';
          }
          p.innerHTML = out;
          p.hidden = false;
          var links = p.querySelectorAll('[data-toc-sec]');
          /* R2-O043: opening from the FAB lands focus in the panel. */
          if (links.length) { links[0].focus(); }
          for (var i = 0; i < links.length; i++) {
            links[i].addEventListener('click', function (e) {
              e.preventDefault();
              var t = document.getElementById(this.getAttribute('data-toc-sec'));
              p.hidden = true;
              if (typeof window.__userNav === 'function') { window.__userNav(); } /* R2-O008 */
              if (t) {
                window.setTimeout(function () {
                  if (typeof window.__expandSectionIfFolded === 'function') { window.__expandSectionIfFolded(t); }
                  t.scrollIntoView({ behavior: (window.__scrollBehavior ? window.__scrollBehavior() : 'smooth'), block: 'start' }); /* R2-O044 */
                  if (typeof window.__focusSection === 'function') { window.__focusSection(t); } /* R2-O040 */
                }, 40);
              }
            });
          }
        };

        document.addEventListener('click', function (e) {
          var p = document.getElementById('rail-toc-panel');
          if (p && !p.hidden && !p.contains(e.target)) { p.hidden = true; }
        });
        document.addEventListener('keydown', function (e) {
          var p = document.getElementById('rail-toc-panel');
          if (e.key === 'Escape' && p && !p.hidden) {
            p.hidden = true;
            var fab = document.getElementById('back-to-top');
            if (fab) { fab.focus(); } /* R2-O043 */
          }
        });

        function updateScroll() {
          if (!activeSecs.length) return;
          if (!rail || rail.offsetParent === null) return;
          var docH = document.documentElement.scrollHeight - window.innerHeight;
          var scrollY = window.scrollY;
          var pct = docH > 0 ? Math.max(0, Math.min(100, Math.round((scrollY / docH) * 100))) : 0;

          var cur = 0;
          var offset = 120;
          if (docH > 0 && scrollY >= docH - 60) {
            cur = activeSecs.length - 1;
          } else {
            for (var i = 0; i < activeSecs.length; i++) {
              if (!activeSecs[i]) continue;
              var r = activeSecs[i].getBoundingClientRect();
              /* R2-O153: anchors are in document order; the first
                 one below the reading line ends the scan. */
              if (r.top > offset) break;
              cur = i;
            }
          }

          var nextScrollDelta = 0;
          if (cur !== prevCur) {
            var activeLink = activeLinks[cur];
            if (activeLink && rail.scrollHeight > rail.clientHeight + 2) {
              var rRect = rail.getBoundingClientRect();
              var lRect = activeLink.getBoundingClientRect();
              var pad = 44;
              if (lRect.top < rRect.top + pad) {
                nextScrollDelta = lRect.top - (rRect.top + pad);
              } else if (lRect.bottom > rRect.bottom - pad) {
                nextScrollDelta = lRect.bottom - (rRect.bottom - pad);
              }
            }
          }

          if (pct !== prevPct) { /* R2-O153: no redundant DOM writes */
            prevPct = pct;
            if (pctEl) pctEl.textContent = pct + '%';
            if (barEl) barEl.style.width = pct + '%';
          }
          if (cur !== prevCur) { /* R2-O153: toggle only the pair */
            if (activeLinks[prevCur]) activeLinks[prevCur].classList.remove('is-active');
            if (activeLinks[cur]) activeLinks[cur].classList.add('is-active');
            prevCur = cur;
            if (nextScrollDelta) { rail.scrollTop += nextScrollDelta; }
          }
        }

        /* 5) Monthly Newspaper Archive Timeline */
        function enhanceArchive() {
          var archList = document.querySelector('#view-archive .arch-list');
          if (!archList || archList.getAttribute('data-timeline-built')) return;
          archList.setAttribute('data-timeline-built', '1');
          var items = Array.prototype.slice.call(archList.querySelectorAll('.arch-item[data-open-date]'));
          var counts = {};
          items.forEach(function (btn) {
            var ym = (btn.getAttribute('data-open-date') || '').slice(0, 7);
            counts[ym] = (counts[ym] || 0) + 1;
          });
          var lastYm = '';
          items.forEach(function (btn) {
            var ds = btn.getAttribute('data-open-date') || '';
            var ym = ds.slice(0, 7);
            if (!btn.querySelector('.arch-no')) {
              var m = ds.match(/^(\d{4})-(\d{2})-(\d{2})$/);
              if (m) {
                var dnum = Math.round((Date.UTC(+m[1], +m[2] - 1, +m[3]) - Date.UTC(2026, 10, 1)) / 86400000) + 1;
                if (dnum > 0) {
                  var noEl = document.createElement('span');
                  noEl.className = 'arch-no';
                  noEl.textContent = '第 ' + String(dnum).padStart(3, '0') + ' 期';
                  var goEl = btn.querySelector('.go');
                  if (goEl) btn.insertBefore(noEl, goEl);
                  else btn.appendChild(noEl);
                }
              }
            }
            if (ym && ym !== lastYm) {
              lastYm = ym;
              var parts = ym.split('-');
              var hdr = document.createElement('div');
              hdr.className = 'arch-month-head';
              hdr.innerHTML = '<span>' + parts[0] + ' 年 ' + parseInt(parts[1], 10) + ' 月</span>' +
                              '<span class="arch-month-count">共 ' + counts[ym] + ' 期</span>';
              archList.insertBefore(hdr, btn);
            }
          });
        }

        /* 6) Creative Editorial Moon Phase Renderer (pure SVG, non-watch-dial) */
        var moonUid = 0;
        function buildMoonSvg(illum, trend, uid) {
          var f = Math.max(0, Math.min(1, illum / 100));
          var isFull = trend === 'full' || f >= 0.995;
          var isNew = trend === 'new' || f <= 0.005;
          var waxing = trend === 'waxing';
          var cx = 50, cy = 50, R = 34;
          var topY = cy - R, botY = cy + R;
          var rx = +(R * Math.abs(1 - 2 * f)).toFixed(3);
          var litPath = '';
          var termArc = '';

          if (isFull) {
            litPath = 'M ' + cx + ',' + topY + ' A ' + R + ',' + R + ' 0 1 1 ' + cx + ',' + botY + ' A ' + R + ',' + R + ' 0 1 1 ' + cx + ',' + topY + ' Z';
          } else if (!isNew) {
            var outerSweep = waxing ? 1 : 0;
            var isQuarter = Math.abs(f - 0.5) < 0.003;
            if (isQuarter) {
              litPath = 'M ' + cx + ',' + topY + ' A ' + R + ',' + R + ' 0 0 ' + outerSweep + ' ' + cx + ',' + botY + ' L ' + cx + ',' + topY + ' Z';
              termArc = 'M ' + cx + ',' + topY + ' L ' + cx + ',' + botY;
            } else {
              var termSweep = waxing ? (f < 0.5 ? 0 : 1) : (f < 0.5 ? 1 : 0);
              litPath = 'M ' + cx + ',' + topY + ' A ' + R + ',' + R + ' 0 0 ' + outerSweep + ' ' + cx + ',' + botY + ' A ' + rx + ',' + R + ' 0 0 ' + termSweep + ' ' + cx + ',' + topY + ' Z';
              termArc = 'M ' + cx + ',' + botY + ' A ' + rx + ',' + R + ' 0 0 ' + termSweep + ' ' + cx + ',' + topY;
            }
          }

          var gLit = 'moon-lit-g-' + uid;
          var gDark = 'moon-dark-g-' + uid;
          var cLit = 'moon-lit-c-' + uid;

          var svg = '<svg viewBox="0 0 100 100" role="img" aria-label="月相示意：照亮 ' + illum + '%">' +
            '<defs>' +
              '<radialGradient id="' + gLit + '" cx="38%" cy="34%" r="68%">' +
                '<stop offset="0%" stop-color="#FFFDF7"/>' +
                '<stop offset="68%" stop-color="#F2E9D4"/>' +
                '<stop offset="100%" stop-color="#DDD0B3"/>' +
              '</radialGradient>' +
              '<radialGradient id="' + gDark + '" cx="60%" cy="62%" r="72%">' +
                '<stop offset="0%" stop-color="#2B313D"/>' +
                '<stop offset="100%" stop-color="#191D26"/>' +
              '</radialGradient>' +
              (litPath ? '<clipPath id="' + cLit + '"><path d="' + litPath + '"/></clipPath>' : '') +
            '</defs>' +
            /* Minimal astronomical coordinate frame (hairline compass ring + axis ticks) */
            '<circle cx="50" cy="50" r="46" fill="none" stroke="currentColor" stroke-opacity="0.18" stroke-width="0.7" stroke-dasharray="2 3"/>' +
            '<circle cx="50" cy="50" r="40.5" fill="none" stroke="currentColor" stroke-opacity="0.1" stroke-width="0.6"/>' +
            '<line x1="50" y1="1.5" x2="50" y2="6.5" stroke="currentColor" stroke-opacity="0.32" stroke-width="0.8"/>' +
            '<line x1="50" y1="93.5" x2="50" y2="98.5" stroke="currentColor" stroke-opacity="0.32" stroke-width="0.8"/>' +
            '<line x1="1.5" y1="50" x2="6.5" y2="50" stroke="currentColor" stroke-opacity="0.32" stroke-width="0.8"/>' +
            '<line x1="93.5" y1="50" x2="98.5" y2="50" stroke="currentColor" stroke-opacity="0.32" stroke-width="0.8"/>' +
            /* Unlit lunar sphere with subtle earthshine */
            '<circle cx="50" cy="50" r="' + R + '" fill="url(#' + gDark + ')"/>' +
            /* Subtle earthshine limb */
            '<circle cx="50" cy="50" r="' + (R - 0.5) + '" fill="none" stroke="#9A742B" stroke-opacity="0.22" stroke-width="0.6"/>';

          if (litPath) {
            svg += '<path d="' + litPath + '" fill="url(#' + gLit + ')"/>' +
              /* Delicate ink-wash lunar maria clipped strictly to lit region */
              '<g clip-path="url(#' + cLit + ')" opacity="0.11" fill="#6F6554">' +
                '<path d="M 33,38 C 35,30 46,28 51,34 C 54,38 50,45 43,46 C 36,47 31,44 33,38 Z"/>' +
                '<path d="M 52,37 C 56,33 64,36 65,43 C 66,48 61,51 56,49 C 51,47 49,41 52,37 Z"/>' +
                '<path d="M 56,52 C 61,50 68,53 67,59 C 66,64 60,65 56,61 C 53,58 53,53 56,52 Z"/>' +
                '<path d="M 29,48 C 33,46 39,50 39,58 C 39,64 34,67 30,63 C 26,59 26,50 29,48 Z"/>' +
                '<circle cx="48" cy="66" r="3.6" opacity="0.65"/>' +
              '</g>';
          }
          if (termArc) {
            svg += '<path d="' + termArc + '" fill="none" stroke="#9A742B" stroke-opacity="0.55" stroke-width="0.85"/>';
          }
          /* Crisp final rim */
          svg += '<circle cx="50" cy="50" r="' + R + '" fill="none" stroke="#9A742B" stroke-opacity="0.38" stroke-width="0.8"/>' +
            '</svg>';
          return svg;
        }

        function microMoonGlyph(kind) {
          var s = '<svg width="11" height="11" viewBox="0 0 12 12" aria-hidden="true">';
          if (kind === 'new') {
            s += '<circle cx="6" cy="6" r="4.6" fill="#232833" stroke="#9A742B" stroke-opacity="0.55" stroke-width="0.9"/>';
          } else if (kind === 'first') {
            s += '<circle cx="6" cy="6" r="4.6" fill="#232833" stroke="#9A742B" stroke-opacity="0.55" stroke-width="0.9"/>' +
                 '<path d="M 6,1.4 A 4.6,4.6 0 0 1 6,10.6 Z" fill="#F2E9D4"/>';
          } else if (kind === 'full') {
            s += '<circle cx="6" cy="6" r="4.6" fill="#F2E9D4" stroke="#9A742B" stroke-opacity="0.65" stroke-width="0.9"/>';
          } else {
            s += '<circle cx="6" cy="6" r="4.6" fill="#232833" stroke="#9A742B" stroke-opacity="0.55" stroke-width="0.9"/>' +
                 '<path d="M 6,1.4 A 4.6,4.6 0 0 0 6,10.6 Z" fill="#F2E9D4"/>';
          }
          return s + '</svg>';
        }

        function inferTrend(phase, illum, age, explicit) {
          if (explicit === 'waxing' || explicit === 'waning' || explicit === 'full' || explicit === 'new') return explicit;
          var p = phase || '';
          if (illum <= 0.8 || /新月|朔/.test(p)) return 'new';
          if (illum >= 99.2 || /满月|望月/.test(p)) return 'full';
          if (/盈|上弦|娥眉|峨眉/.test(p)) return 'waxing';
          if (/亏|下弦|残月|晦/.test(p)) return 'waning';
          if (!isNaN(age)) return age <= 14.8 ? 'waxing' : 'waning';
          return 'waxing';
        }

        function computeCyclePct(illum, trend, age) {
          if (!isNaN(age) && age >= 0 && age <= 30) {
            return Math.max(0, Math.min(100, (age / 29.53) * 100));
          }
          var f = Math.max(0, Math.min(1, illum / 100));
          if (trend === 'new') return f < 0.01 ? 0 : 2;
          if (trend === 'full') return 50;
          var alpha = Math.acos(Math.max(-1, Math.min(1, 1 - 2 * f))) / Math.PI;
          var p = trend === 'waxing' ? (0.5 * alpha) : (1 - 0.5 * alpha);
          return Math.max(0, Math.min(100, p * 100));
        }

        function populateMoonPlate(el) {
          if (!el || el.getAttribute('data-moon-rendered')) return;
          var illumRaw = (el.getAttribute('data-illum') || '').trim();
          if (!/^\d+(?:\.\d+)?$/.test(illumRaw)) return;
          var illum = parseFloat(illumRaw);
          if (illum < 0 || illum > 100) return;
          var illumApprox = el.getAttribute('data-illum-approx') === '1';
          var phase = ((el.getAttribute('data-phase') || '').trim() || '月相').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
          var ageRaw = (el.getAttribute('data-age') || '').trim();
          var age = /^\d+(?:\.\d+)?$/.test(ageRaw) ? parseFloat(ageRaw) : NaN;
          if (!isNaN(age) && (age < 0 || age > 29.53)) age = NaN;
          var ageApprox = el.getAttribute('data-age-approx') === '1';
          var trend = inferTrend(phase, illum, age, (el.getAttribute('data-trend') || '').trim().toLowerCase());
          var validTime = function (v) { var m = /^(次日 |昨夜 |约 )?(\d{1,2}):(\d{2})$/.exec(v); return m && +m[2] < 24 && +m[3] < 60 ? v : ''; };
          var rise = validTime((el.getAttribute('data-rise') || '').trim());
          var transit = validTime((el.getAttribute('data-transit') || '').trim());
          var mset = validTime((el.getAttribute('data-set') || '').trim());
          var cyclePct = computeCyclePct(illum, trend, age);
          var trendLabel = trend === 'waxing' ? '盈 · 渐盈' : (trend === 'waning' ? '亏 · 渐亏' : (trend === 'full' ? '望 · 满月' : '朔 · 新月'));

          var icoRise = '<svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-1.5px;margin-right:2px"><path d="M1.5 9.5h9"/><path d="M6 8V2.5"/><path d="M3.5 5 6 2.5 8.5 5"/></svg>';
          var icoTop = '<svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" aria-hidden="true" style="vertical-align:-1.5px;margin-right:2px"><path d="M1.5 9.5a4.5 4.5 0 0 1 9 0"/><circle cx="6" cy="3" r="1.2" fill="currentColor" stroke="none"/></svg>';
          var icoSet = '<svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-1.5px;margin-right:2px"><path d="M1.5 9.5h9"/><path d="M6 2.5V8"/><path d="M3.5 5.5 6 8l2.5-2.5"/></svg>';
          var timesHtml = '';
          if (rise) timesHtml += '<span class="moon-time-item"><span class="moon-time-lbl">' + icoRise + '月出</span><span class="moon-time-val">' + rise + '</span></span>';
          if (transit) timesHtml += '<span class="moon-time-item"><span class="moon-time-lbl">' + icoTop + '上中天</span><span class="moon-time-val">' + transit + '</span></span>';
          if (mset) timesHtml += '<span class="moon-time-item"><span class="moon-time-lbl">' + icoSet + '月落</span><span class="moon-time-val">' + mset + '</span></span>';

          var uid = ++moonUid;
          el.setAttribute('data-moon-rendered', '1');
          el.innerHTML =
            '<div class="moon-stage">' +
              '<div class="moon-visual">' + buildMoonSvg(illum, trend, uid) + '</div>' +
              '<div class="moon-meta">' +
                '<div class="moon-eyebrow">' +
                  '<span class="moon-trend">' + trendLabel + '</span>' +
                  (!isNaN(age) ? '<span class="moon-age">月龄 ' + (ageApprox ? '约 ' : '') + age + ' 天</span>' : '') +
                '</div>' +
                '<div class="moon-headline">' +
                  '<span class="moon-phase-name">' + phase + '</span>' +
                  '<span class="moon-illum-wrap"><span class="moon-illum-val">' + (illumApprox ? '约 ' : '') + illum + '%</span><span class="moon-illum-lbl">照亮</span></span>' +
                '</div>' +
                (timesHtml ? '<div class="moon-times">' + timesHtml + '</div>' : '') +
              '</div>' +
            '</div>' +
            '<div class="moon-cycle" aria-label="朔望月周期位置">' +
              '<div class="moon-cycle-track">' +
                '<div class="moon-cycle-rail"><div class="moon-cycle-fill" style="width:' + cyclePct.toFixed(1) + '%"></div></div>' +
                '<div class="moon-cycle-stops">' +
                  '<span class="moon-stop-dot" title="朔（新月）">' + microMoonGlyph('new') + '</span>' +
                  '<span class="moon-stop-dot" title="上弦月">' + microMoonGlyph('first') + '</span>' +
                  '<span class="moon-stop-dot" title="望（满月）">' + microMoonGlyph('full') + '</span>' +
                  '<span class="moon-stop-dot" title="下弦月">' + microMoonGlyph('last') + '</span>' +
                  '<span class="moon-stop-dot" title="晦">' + microMoonGlyph('new') + '</span>' +
                '</div>' +
                '<span class="moon-cycle-beacon" style="left:calc(7px + (100% - 14px) * ' + (cyclePct / 100).toFixed(4) + ')" title="今日月相位置"></span>' +
              '</div>' +
              '<div class="moon-cycle-labels"><span>朔</span><span>上弦</span><span>望</span><span>下弦</span><span>晦</span></div>' +
            '</div>';
        }

        /* [95+ L2] 单面板版：panel 为 Document（首屏解析）或期面板（水合）。
           已有 .moon-plate 的 astro 卡跳过新建，重复调用无副作用。 */
        function renderMoonPlates(panel) {
          /* First render any explicit declarative .moon-plate (030 template & 031+ issues) */
          var plates = panel.querySelectorAll('.moon-plate');
          for (var i = 0; i < plates.length; i++) {
            populateMoonPlate(plates[i]);
          }
          /* Auto-enhance existing issues (001-029) & fallback if an issue omits .moon-plate */
          var astroSecs = panel.querySelectorAll('section[id$="-astro"]');
          for (var j = 0; j < astroSecs.length; j++) {
            var card = astroSecs[j].querySelector('.astro-grid > article.astro');
            if (!card || card.querySelector('.moon-plate')) continue;
            var h3 = card.querySelector('h3');
            var raw = (card.textContent || '').replace(/\s+/g, ' ');
            var rawNoHead = h3 ? raw.replace(h3.textContent || '', '') : raw;
            var illumM = rawNoHead.match(/(?:月照|照亮)(?:比例)?(约)?\s*(\d+(?:\.\d+)?)%/);
            if (!illumM) continue;
            var phaseM = rawNoHead.match(/(?:月相[：:\s]+)([^，。；\s（(]+)/) ||
                         rawNoHead.match(/(新月|娥眉月|峨眉月|上弦月|盈凸月|满月|亏凸月|下弦月|残月)/);
            var ageM = rawNoHead.match(/月龄(约)?\s*(\d+(?:\.\d+)?)\s*天/);
            var riseM = rawNoHead.match(/次日(?:（[^）]*）)?月出\s*(\d{1,2}:\d{2})/);
            if (riseM) { riseM = [riseM[0], '次日', riseM[1]]; } else { riseM = rawNoHead.match(/月出\s*(次日|昨夜|约)?\s*(\d{1,2}:\d{2})/); if (riseM && riseM[1] === '昨夜') riseM = null; }
            var setM = rawNoHead.match(/月落\s*(次日|昨夜|约)?\s*(\d{1,2}:\d{2})/);
            var transM = rawNoHead.match(/本日无月上中天（次日\s*(\d{1,2}:\d{2})/);
            if (transM) { transM = [transM[0], '次日', transM[1]]; } else { transM = rawNoHead.match(/上中天\s*(次日|昨夜|约)?\s*(\d{1,2}:\d{2})/); }

            var plate = document.createElement('div');
            plate.className = 'moon-plate';
            plate.setAttribute('data-illum', illumM[2]);
            if (illumM[1]) plate.setAttribute('data-illum-approx', '1');
            plate.setAttribute('data-phase', phaseM ? phaseM[1] : '月相');
            if (ageM) { plate.setAttribute('data-age', ageM[2]); if (ageM[1]) plate.setAttribute('data-age-approx', '1'); }
            if (riseM) plate.setAttribute('data-rise', (riseM[1] ? riseM[1] + ' ' : '') + riseM[2]);
            if (transM) plate.setAttribute('data-transit', (transM[1] ? transM[1] + ' ' : '') + transM[2]);
            if (setM) plate.setAttribute('data-set', (setM[1] ? setM[1] + ' ' : '') + setM[2]);
            if (h3 && h3.parentNode === card) {
              card.insertBefore(plate, h3.nextSibling);
            } else {
              card.insertBefore(plate, card.firstChild);
            }
            populateMoonPlate(plate);
          }
        }
        window.renderMoonPlates = renderMoonPlates;
        window.__renderPanelMoon = renderMoonPlates;

        /* 7) Top Tabs Strip: auto-center active pill & lift right fade at end */
        function initTabsStrip() {
          var tabsScroll = document.querySelector('.tabs-scroll');
          if (!tabsScroll) return;
          function updateEnd() {
            var end = tabsScroll.scrollLeft + tabsScroll.clientWidth >= tabsScroll.scrollWidth - 4;
            tabsScroll.classList.toggle('at-end', end);
          }
          function centerActive(instant) {
            var active = tabsScroll.querySelector('.tab-btn[aria-selected="true"]');
            if (!active) { updateEnd(); return; }
            var maxScroll = Math.max(0, tabsScroll.scrollWidth - tabsScroll.clientWidth);
            if (maxScroll <= 2) { updateEnd(); return; }
            var target = Math.max(0, Math.min(maxScroll, active.offsetLeft - (tabsScroll.clientWidth - active.offsetWidth) / 2));
            if (instant) {
              tabsScroll.scrollLeft = target;
              updateEnd();
            } else {
              try { tabsScroll.scrollTo({ left: target, behavior: (window.__scrollBehavior ? window.__scrollBehavior() : 'smooth') }); } /* R2-O044 */
              catch (e) { tabsScroll.scrollLeft = target; }
              updateEnd();
              setTimeout(updateEnd, 280);
            }
          }
          tabsScroll.addEventListener('scroll', updateEnd, { passive: true });
          window.addEventListener('resize', updateEnd);
          var btns = tabsScroll.querySelectorAll('.tab-btn');
          var tmo = new MutationObserver(function () { centerActive(false); });
          for (var i = 0; i < btns.length; i++) {
            tmo.observe(btns[i], { attributes: true, attributeFilter: ['aria-selected'] });
          }
          centerActive(true);
          window.syncTabsStrip = function () { centerActive(false); };
        }

        /* 8) Unified History pushState + popstate/hashchange + Deep-Link Router */
        var suppressHistory = false;
        var lastRecordedHash = '';
        var pushTimer = null;
        var TAB_HASH_MAP = {
          latest: 'tab-latest',
          archive: 'tab-archive',
          collections: 'tab-collections',
          weekly: 'tab-weekly',
          breaking: 'tab-breaking',
          anime: 'tab-anime',
          agent: 'tab-agent',
          about: 'tab-about'
        };

        function getCurrentCanonicalHash() {
          var panel = getVisiblePanel();
          if (!panel || !panel.id) return '#latest';
          if (panel.id === 'view-latest') return '#latest';
          if (panel.id === 'view-breaking') {
            var bd = document.getElementById('breaking-detail');
            if (bd && !bd.hidden) {
              var openBrk = bd.querySelector('.brk-item:not([hidden])');
              if (openBrk && openBrk.id) return '#' + openBrk.id;
            }
            return '#breaking';
          }
          var mDate = panel.id.match(/^view-(\d{4}-\d{2}-\d{2})$/);
          if (mDate) return '#' + mDate[1];
          var slug = panel.id.replace(/^view-/, '');
          return '#' + slug;
        }

        /* [95+ P3-patch F1] 单篇是否由站内列表点开：只在 scheduleHistorySync 真正
           push 一条 #brk-<slug> 且上一条记录是 #breaking 时为真；直达/地址栏改
           hash/浏览器前进后退打开的单篇不满足（applyRouteHash 的 #brk- 分支会
           按 history.state 把它清零）。返回按钮据此决定用 history.back()
           （前进仍可逐级回到单篇）还是 replaceState（不新增记录）。 */
                function anchorOwnerHash(hash) {
          if (!hash) return null;
          if (/^#coll-anime-/.test(hash)) return '#anime';
          if (/^#coll-agent-/.test(hash)) return '#agent';
          if (/^#coll-/.test(hash)) return '#collections';
          var latestBtn = (typeof document !== 'undefined') ? document.querySelector('#view-latest .copy-link-btn[data-copy-date]') : null;
          var latestDate = latestBtn ? latestBtn.getAttribute('data-copy-date') : null;
          var m = hash.match(/^#d(\d{4})(\d{2})(\d{2})-/);
          if (m) {
            var full = m[1] + '-' + m[2] + '-' + m[3];
            return full === latestDate ? '#latest' : '#' + full;
          }
          var m2 = hash.match(/^#d(\d{2})(\d{2})-/);
          if (m2) {
            var oldDate = '2026-' + m2[1] + '-' + m2[2];
            return oldDate === latestDate ? '#latest' : '#' + oldDate;
          }
          return null;
        }
        var entrySeq = 0;
        var currentEntryId = null;
        window.__entryScroll = window.__entryScroll || {};
        function newEntryId() {
          try { if (window.crypto && window.crypto.randomUUID) return window.crypto.randomUUID(); } catch (e) {}
          return 'e' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10) + '-' + (++entrySeq);
        }
        function saveEntryScroll() {
          if (!currentEntryId || !window.__scrollView) return;
          /* D037-18: during a view switch the canonical hash no longer
             matches the recorded entry; never let the new view's scroll
             overwrite the outgoing entry. */
          if (typeof getCurrentCanonicalHash === 'function') {
            var canon = getCurrentCanonicalHash();
            if (canon !== lastRecordedHash && anchorOwnerHash(lastRecordedHash) !== canon) return;
          }
          var prev = window.__entryScroll[currentEntryId];
          if (prev && prev.view !== window.__scrollView) return;
          window.__entryScroll[currentEntryId] = { view: window.__scrollView, y: window.scrollY };
        }
        var brkPrevIsList = false;
        window.__brkCanHistoryBack = function () { return brkPrevIsList; };
        /* R2-O240: a failed history write (file://, sandboxed iframe,
           opaque origin) must not be recorded as committed, or later
           syncs skip the correction forever. State commits only after
           the write succeeds; failures cool down 2s so the mutation
           observer cannot storm retries. */
        var lastHistoryErrAt = 0;
        function historyWriteCooling() {
          return !!lastHistoryErrAt && (Date.now() - lastHistoryErrAt < 2000);
        }
        /* [95+ P3-patch F1/F2] 把当前历史记录的 hash 换掉，不新增记录：供站内
           返回按钮（单篇 → 列表）与未知 slug 归一化（→ #breaking）共用。
           同步改 lastRecordedHash，使随后 mo 触发的 scheduleHistorySync 因
           nextHash === lastRecordedHash 直接返回，不再补推一条。 */
        window.__replaceHistoryHash = function (hash) {
          /* R2-O112: replaced entry keeps its own return-source fields;
             leaving a #brk- entry for the list clears brkFromList.
             R2-O240: explicit replaces always attempt (return button /
             normalisation are user-visible, low-frequency); only the
             state commit waits for success. */
          if (!currentEntryId) { currentEntryId = newEntryId(); }
          var st = { viewHash: hash, entryId: currentEntryId };
          if (hash.indexOf('#brk-') === 0) { st.brkFromList = !!brkPrevIsList; }
          if (typeof window.__getIssueOrigin === 'function') { st.issueOrigin = window.__getIssueOrigin(); }
          try {
            window.history.replaceState(st, '', hash);
            lastRecordedHash = hash;
            if (hash.indexOf('#brk-') !== 0) { brkPrevIsList = false; }
            lastHistoryErrAt = 0;
          } catch (e) { lastHistoryErrAt = Date.now(); }
        };

        function scheduleHistorySync() {
          if (suppressHistory) return;
          if (pushTimer) clearTimeout(pushTimer);
          pushTimer = setTimeout(function () {
            pushTimer = null;
            if (suppressHistory) return;
            var nextHash = getCurrentCanonicalHash();
            if (nextHash === lastRecordedHash) return;
            if (anchorOwnerHash(lastRecordedHash) === nextHash &&
                window.location.hash === lastRecordedHash) return;
            if (historyWriteCooling()) return; /* R2-O240: no MO storm */
            var prevHash = lastRecordedHash;
            if (window.location.hash === nextHash) {
              lastRecordedHash = nextHash; /* already there: nothing to write */
              return;
            }
            /* R2-O112/O114: bind return sources to this history entry,
               not to globals a later visit can overwrite. */
            var nid = newEntryId();
            var st = { viewHash: nextHash, entryId: nid };
            var nextBrkPrevIsList = brkPrevIsList;
            if (nextHash.indexOf('#brk-') === 0) {
              nextBrkPrevIsList = (prevHash === '#breaking');
              st.brkFromList = nextBrkPrevIsList;
            }
            if (typeof window.__getIssueOrigin === 'function') { st.issueOrigin = window.__getIssueOrigin(); }
            try {
              window.history.pushState(st, '', nextHash);
              currentEntryId = nid;
              /* R2-O240: commit only after the write succeeds. */
              lastRecordedHash = nextHash;
              brkPrevIsList = nextBrkPrevIsList;
              lastHistoryErrAt = 0;
            } catch (e) { lastHistoryErrAt = Date.now(); }
          }, 0);
        }

        /* [95+ L2] 异步路由：期面板按需加载，路由须 await ensurePanel 完成再改 hidden；
           单调 routeToken 让被超车的导航在每个 await 后自行中止；suppressHistory
           只由最新一次导航在 finish() 里清除（旧的 60ms 固定窗口太短，异步加载必超时）。
           固定延时补涂（80/40ms）改成切换完成后的确定性一次＋requestAnimationFrame 后一次。 */
        var routeToken = 0;
        /* R2-O008: user navigation (via window.__userNav in the nav
           funnels) cancels an in-flight deep-link route and releases
           history suppression so the user's own switch is recorded.
           pushTimer is left alone: a pending sync firing after this
           records the user's current view, which is what we want. */
        window.__invalidateRoute = function () {
          routeToken++;
          suppressHistory = false;
          window.__pendingEntryScroll = null;
        };
        /* Route-synthesised clicks run under __routeDriving so the nav
           funnels do not invalidate the route driving them. */
        function drive(fn) {
          var prev = window.__routeDriving;
          window.__routeDriving = true;
          try { return fn(); } finally { window.__routeDriving = prev; }
        }
        function applyRouteHash(rawHash, isInitial) {
          var token = ++routeToken;
          var h = (rawHash || '').trim();
          var id = h.replace(/^#/, '');
          suppressHistory = true;
          function isStale() { return token !== routeToken; }
          function finish() {
            if (isStale()) return;
            lastRecordedHash = getCurrentCanonicalHash();
            suppressHistory = false;
          }
          function showLatest() {
            var vp = getVisiblePanel();
            if (!vp || vp.id !== 'view-latest') {
              var tl = document.getElementById('tab-latest');
              if (tl) drive(function () { tl.click(); });
            }
          }
          function openDate(ds) {
            /* R2-O114: restore this entry's origin (direct links and
               address-bar edits have no matching state -> archive). */
            if (typeof window.__restoreIssueOrigin === 'function') {
              var ost = window.history.state;
              window.__restoreIssueOrigin(ost && ost.viewHash === '#' + ds ? ost.issueOrigin : 'archive');
            }
            var archBtn = document.querySelector('.arch-item[data-open-date="' + ds + '"]');
            if (archBtn) { drive(function () { archBtn.click(); }); return true; }
            return false;
          }
          function scrollToEl(el) {
            el.scrollIntoView({ behavior: 'instant', block: 'start' });
            updateScroll();
            if (typeof window.syncSecnavSpy === 'function') window.syncSecnavSpy();
          }
          /* 目标 section 不在 DOM 里时，从 dMMDD- 前缀反推归档日期并加载该期面板。
             明确区分三种结果：missing=锚点确实不存在，可静默清理；
             unavailable=归档条目存在但暂时加载失败，必须保留原锚点供重试；
             loaded=该期面板已加载，再由调用方确认 section 是否存在。 */
          function revealCollTarget(el) {
            if (!el) return;
            if (el.closest) {
              if (el.id === 'anime-industry-section' || el.closest('#anime-industry-section')) {
                if (typeof window.setAnimeSubpanel === 'function') {
                  window.setAnimeSubpanel('industry', { noScroll: true });
                }
              } else if (el.id === 'anime-picks-section' || el.closest('#anime-picks-section')) {
                if (typeof window.setAnimeSubpanel === 'function') {
                  window.setAnimeSubpanel('picks', { noScroll: true });
                }
              }
            }
            if (!el.hidden) return;
            var m = el.id.match(/^coll-([a-z]+)-/);
            var more = m ? document.getElementById('coll-more-' + m[1]) : null;
            if (more && more.getAttribute('aria-expanded') !== 'true') { more.click(); }
            if (el.hidden) { el.hidden = false; }
          }
          function ensureOwnerPanel(secId) {
            /* R2-O009 dual-format: new dYYYYMMDD- anchors match the exact
               date; legacy dMMDD- anchors always mean the 2026 issue, so
               they can never collide with a future year's same MMDD. */
            var dsExact = null;
            var mNew = secId.match(/^d(\d{4})(\d{2})(\d{2})-/);
            var mOld = mNew ? null : secId.match(/^d(\d{2})(\d{2})-/);
            if (mNew) { dsExact = mNew[1] + '-' + mNew[2] + '-' + mNew[3]; }
            else if (mOld) { dsExact = '2026-' + mOld[1] + '-' + mOld[2]; }
            else {
              /* D037-19: collection/anime/agent anchors cold-start */
              var collTab = (/^coll-anime-/.test(secId) || /^anime-(?:picks|industry)-section$/.test(secId) || /^industry-item-/.test(secId)) ? 'tab-anime'
                : /^coll-agent-/.test(secId) ? 'tab-agent'
                : /^coll-/.test(secId) ? 'tab-collections' : null;
              if (!collTab) return Promise.resolve({ status: 'missing' });
              var ctb = document.getElementById(collTab);
              if (ctb) drive(function () { ctb.click(); });
              if (typeof window.__loadCollections === 'function') { window.__loadCollections(); }
              var myToken = routeToken;
              return new Promise(function (resolve) {
                var start = Date.now();
                (function poll() {
                  if (routeToken !== myToken) { resolve({ status: 'stale' }); return; }
                  var el = document.getElementById(secId);
                  if (el) {
                    revealCollTarget(el);
                    resolve({ status: 'loaded' }); return;
                  }
                  if (window.__collState === 'loaded') { resolve({ status: 'missing' }); return; }
                  if (window.__collState === 'failed') { resolve({ status: 'unavailable' }); return; }
                  if (Date.now() - start > 16000) { resolve({ status: 'unavailable' }); return; }
                  window.requestAnimationFrame(poll);
                })();
              });
            }
            var item = document.querySelector('.arch-item[data-open-date="' + dsExact + '"]');
            if (!item) return Promise.resolve({ status: 'missing' });
            var ds = item.getAttribute('data-open-date');
            if (typeof window.__ensureIssuePanel !== 'function') {
              return Promise.resolve({ status: 'unavailable', date: ds });
            }
            return Promise.resolve(window.__ensureIssuePanel(ds)).then(function (panel) {
              return panel ? { status: 'loaded', date: ds } : { status: 'unavailable', date: ds };
            }).catch(function () { return { status: 'unavailable', date: ds }; });
          }
          function routeToSection(targetEl) {
            revealCollTarget(targetEl);
            var ownerPanel = targetEl.closest ? targetEl.closest('[role="tabpanel"]') : null;
            if (ownerPanel && ownerPanel.hidden) {
              /* R2-O237: bind the skip to the current nav epoch. Route-
                 driven switches are __userNav-exempt, so the epoch is
                 unchanged when their settleScroll consumes it; any real
                 user navigation bumps the epoch and the stale skip can
                 no longer eat that switch's scroll restore. */
              var skipFlag = {
                active: true,
                epoch: (typeof window.__getNavEpoch === 'function')
                  ? window.__getNavEpoch() : undefined
              };
              window.__skipNextSettleScroll = skipFlag;
              var clearSkip = function () {
                if (window.__skipNextSettleScroll === skipFlag) {
                  window.__skipNextSettleScroll = false;
                }
              };
              var dm = ownerPanel.id.match(/^view-(\d{4}-\d{2}-\d{2})$/);
              if (dm) {
                if (typeof window.__showIssue === 'function') {
                  var showP = drive(function () { return window.__showIssue(dm[1]); });
                  Promise.resolve(showP).then(function (panel) {
                    if (isStale()) return;
                    /* Only scroll when the switch actually landed
                       (panel visible); on failure the load-status bar
                       already explains, scrolling a hidden panel is
                       the old O-564 inconsistency. */
                    if (!panel || ownerPanel.hidden) { clearSkip(); finish(); return; } /* R2-O237 */
                    var pend1 = window.__pendingEntryScroll;
                    if (pend1 && typeof pend1.y === 'number') { window.__pendingEntryScroll = null; window.scrollTo({top:pend1.y,left:0,behavior:'instant'}); } else { scrollToEl(targetEl); }
                    finish();
                  });
                  return;
                }
                if (!openDate(dm[1])) { clearSkip(); finish(); return; } /* R2-O237 */
              } else if (ownerPanel.id === 'view-latest') {
                var tl3 = document.getElementById('tab-latest');
                if (tl3) drive(function () { tl3.click(); });
              } else {
                var pSlug = ownerPanel.id.replace(/^view-/, '');
                if (TAB_HASH_MAP[pSlug]) {
                  var tb2 = document.getElementById(TAB_HASH_MAP[pSlug]);
                  if (tb2) drive(function () { tb2.click(); });
                }
              }
            }
            /* 确定性一次重绘：切换完成后＋一帧后各涂一次，替代固定 80/40ms 延时。 */
            window.requestAnimationFrame(function () {
              if (isStale()) return;
              if (ownerPanel && ownerPanel.hidden) {
                /* R2-O237: cold-load extra panels may still be loading;
                   only clear when no async switch is in flight to
                   consume the skip later (breaking/about settle on
                   arrival). Other owners settle synchronously above,
                   so a still-hidden panel means the switch failed. */
                var opId = ownerPanel.id;
                if (opId !== 'view-breaking' && opId !== 'view-about' &&
                    !/^view-\d{4}-\d{2}-\d{2}$/.test(opId)) { clearSkip(); }
                finish(); return;
              }
              var pend2 = window.__pendingEntryScroll;
              if (pend2 && typeof pend2.y === 'number') { window.__pendingEntryScroll = null; window.scrollTo({top:pend2.y,left:0,behavior:'instant'}); } else { scrollToEl(targetEl); }
              finish();
            });
          }
          var skipBeforeRoute = window.__skipNextSettleScroll;
          try {
            if (!id || id === 'latest') {
              showLatest();
              /* R2-O114: restore after the tab click (which resets the
                 origin), so this entry's own origin wins. */
              if (typeof window.__restoreIssueOrigin === 'function') {
                var lst = window.history.state;
                window.__restoreIssueOrigin(lst && lst.viewHash === '#latest' ? lst.issueOrigin : 'archive');
              }
              finish();
            } else if (/^tutorial$/i.test(id)) {
              window.location.replace('tutorial-antigravity.html');
              return;
            } else if (TAB_HASH_MAP[id]) {
              var tb = document.getElementById(TAB_HASH_MAP[id]);
              if (tb) drive(function () { tb.click(); });
              /* [95+ P3-I2] finish() 须等切换完成：I1 的 showMine 先 await 同一个
                 ensureExtra 请求才取消隐藏面板；路由这里 await 同一 in-flight
                 Promise（本回调注册在 showMine 的 await 续后），故 finish() 时
                 面板已可见，getCurrentCanonicalHash() 读到新视图而非旧视图。
                 选设计 §3.2 的 (a) 的等价实现——路由直接 await loader 而非依赖
                 tab 处理返回值：part-17 的 click 监听不返回 Promise（且 part-17
                 归 I1，I2 不动它）。失败时停在旧视图（I1 的 showMine 已出失败
                 条＋重试），这里只 finish()，不重复出失败条、不清重试按钮。 */
              if ((id === 'breaking' || id === 'about') && typeof window.__ensureExtraPanel === 'function') {
                Promise.resolve(window.__ensureExtraPanel(id)).then(function () {
                  if (isStale()) return;
                  finish();
                }).catch(function () { if (!isStale()) finish(); });
              } else {
                finish();
              }
            } else if (/^\d{4}-\d{2}-\d{2}$/.test(id)) {
              if (typeof window.__ensureIssuePanel === 'function') {
                Promise.resolve(window.__ensureIssuePanel(id)).then(function (panel) {
                  if (isStale()) return;
                  if (!panel) {
                    /* 已知日期（归档有此条）但取文件失败：留原视图，状态条给重试，
                       不静默跳最新；未知日期（归档无此条）：沿用旧行为回最新。 */
                    if (document.querySelector('.arch-item[data-open-date="' + id + '"]')) {
                      if (typeof window.__showLoadStatus === 'function') {
                        window.__showLoadStatus('error', '加载失败：' + id + ' 的简报无法加载，请重试。', id);
                      }
                      finish(); return;
                    }
                    showLatest();
                    /* R2-O236: normalise the invalid date out of the
                       address bar (unknown-slug precedent), or finish()
                       records #latest and no later sync ever fixes it. */
                    if (typeof window.__replaceHistoryHash === 'function') {
                      window.__replaceHistoryHash('#latest');
                    }
                    if (typeof window.__showLoadStatus === 'function') {
                      window.__showLoadStatus('error', '未找到 ' + id + ' 的简报，已回到最新一期。'); /* O-565 */
                    }
                    finish(); return;
                  }
                  openDate(id);
                  finish();
                }).catch(function () {
                  if (isStale()) return;
                  /* R2-O236: known date load failure keeps its hash for
                     refresh/retry (mirrors the panel-null branch);
                     unknown date falls back to latest + normalise. */
                  if (document.querySelector('.arch-item[data-open-date="' + id + '"]')) {
                    if (typeof window.__showLoadStatus === 'function') {
                      window.__showLoadStatus('error', '加载失败：' + id + ' 的简报无法加载，请重试。', id);
                    }
                    finish(); return;
                  }
                  showLatest();
                  if (typeof window.__replaceHistoryHash === 'function') {
                    window.__replaceHistoryHash('#latest');
                  }
                  if (typeof window.__showLoadStatus === 'function') {
                    window.__showLoadStatus('error', '未找到 ' + id + ' 的简报，已回到最新一期。'); /* O-565 */
                  }
                  finish();
                });
              } else if (!openDate(id)) {
                showLatest();
                if (typeof window.__replaceHistoryHash === 'function') {
                  window.__replaceHistoryHash('#latest'); /* R2-O236 */
                }
                finish();
              } else {
                finish();
              }
            } else if (/^brk-[a-z0-9-]+$/i.test(id)) {
              /* [95+ P3-patch F1] 路由打开的单篇不满足“前一条是列表”：直达与地址栏
                 改 hash 时新记录的 history.state 为 null；只有 popstate 回到旧单
                 篇时 state.viewHash 与路由 id 一致，才保留站内点行时记下的标志位。 */
              /* R2-O112: read the flag from this entry's own state;
                 legacy/direct entries without it count as not-from-list. */
              brkPrevIsList = !!(window.history.state && window.history.state.viewHash === '#' + id && window.history.state.brkFromList);
              var tBrk = document.getElementById('tab-breaking');
              if (tBrk) drive(function () { tBrk.click(); });
              if (typeof window.__ensureExtraPanel === 'function') {
                /* [95+ P3-I2] 点行须等号外面板加载完成：与 tab 点击的 showMine
                   await 的是同一个 in-flight ensureExtra 请求；本回调注册在后，
                   故查行时面板已在 DOM 里且已可见。加载失败 → 不点行、不切视图，
                   出失败条并 finish()（停在旧视图）；行不存在（未知 slug）→ 停在
                   列表并 finish()（与拆分前行不存在时的行为一致）。
                   重试回调依赖 I1 把 showLoadStatus 第三个参数泛化为可传函数
                   （设计 §4）；若 I1 的签名不是这个形式，合并时改这一处传参。 */
                Promise.resolve(window.__ensureExtraPanel('breaking')).then(function (panel) {
                  if (isStale()) return;
                  if (!panel) {
                    if (typeof window.__showLoadStatus === 'function') {
                      window.__showLoadStatus('error', '加载失败：号外急笺无法加载，请重试。', function () { applyRouteHash('#' + id, false); });
                    }
                    finish(); return;
                  }
                  var brkRow = document.querySelector('#breaking-list .brk-row[data-brk-open="' + id + '"]');
                  if (brkRow) drive(function () { brkRow.click(); });
                  else if (typeof window.__replaceHistoryHash === 'function') {
                    /* [95+ P3-patch F2] 未知 slug：行不存在时停在列表（行为不变），
                       但把 hash 归一化为 #breaking；用替换不新增记录，避免再多
                       推一条。finish() 随后把 lastRecordedHash 记为 #breaking。 */
                    window.__replaceHistoryHash('#breaking');
                    if (typeof window.__showLoadStatus === 'function') {
                      window.__showLoadStatus('error', '未找到这则号外，已回到号外列表。'); /* O-566 */
                    }
                  }
                  finish();
                }).catch(function () { if (!isStale()) finish(); });
              } else {
                var brkRow0 = document.querySelector('#breaking-list .brk-row[data-brk-open="' + id + '"]');
                if (brkRow0) drive(function () { brkRow0.click(); });
                finish();
              }
            } else if (/^tut-(?:[abc]|sec-[abc]-\d+)$/i.test(id)) {
              window.location.replace('tutorial-antigravity.html#' + encodeURIComponent(id));
              return;
            } else {
              var targetEl = document.getElementById(id);
              if (targetEl) {
                routeToSection(targetEl);
              } else {
                ensureOwnerPanel(id).then(function (result) {
                  if (isStale()) return;
                  if (!result || result.status === 'missing') {
                    history.replaceState(window.history.state,'',location.pathname+location.search); lastRecordedHash = getCurrentCanonicalHash(); /* 旧锚点静默清理 */
                    finish(); return;
                  }
                  if (result.status === 'unavailable') {
                    /* 有效锚点暂时加载失败：保留 hash，状态条提供原地重试。 */
                    if (typeof window.__showLoadStatus === 'function') {
                      window.__showLoadStatus('error', result.date ? ('加载失败：' + result.date + ' 的简报无法加载，请重试。') : '目标内容加载失败，链接已保留，请重试。', function () {
                        applyRouteHash('#' + id, false);
                      });
                    }
                    finish(); return;
                  }
                  var el2 = document.getElementById(id);
                  if (el2) { routeToSection(el2); }
                  else {
                    history.replaceState(window.history.state,'',location.pathname+location.search); lastRecordedHash = getCurrentCanonicalHash(); /* 旧锚点静默清理 */
                    finish();
                  }
                });
              }
            }
          } catch (e) {
            /* R2-O237: clear only a skip this route set before throwing;
               an older pending skip is epoch-guarded at consumption. */
            if (window.__skipNextSettleScroll !== skipBeforeRoute) {
              window.__skipNextSettleScroll = false;
            }
            finish();
          }
        }
        window.applyRouteHash = applyRouteHash;

        var ticking = false;
        var railEndTimer = null;
        window.addEventListener('scroll', function () {
          if (!ticking) {
            ticking = true;
            window.requestAnimationFrame(function () { ticking = false; updateScroll(); saveEntryScroll(); });
          }
          /* Scroll-end re-check (batch 1, 2026-12-01, D12): a smooth
             anchor jump's last frame can move a section across the
             120px line after the final scroll event, leaving the rail
             highlight one section behind; one re-evaluation once the
             page has been still ~160ms keeps the resting highlight
             exact (mirrors the section-nav spy's endTimer). */
          if (railEndTimer) { clearTimeout(railEndTimer); }
          railEndTimer = setTimeout(function () { railEndTimer = null; updateScroll(); }, 160);
        }, { passive: true });

        var mo = new MutationObserver(function () {
          rebuildMintRail();
          if (typeof window.syncSecnavSpy === 'function') window.syncSecnavSpy();
          scheduleHistorySync();
        });
        /* JS-generated views (collections / weekly / anime / agent) build
           their content after the tab switch; re-run the rail build when
           a panel gains children, debounced. */
        var railChildTimer = null;
        var moChild = new MutationObserver(function (recs) {
          /* R2-O151: hidden-panel churn (hydration, preload) must
             not rebuild the visible panel's rail; when that panel
             is shown, mo's hidden-attribute branch rebuilds once. */
          var visibleChange = false;
          for (var ri = 0; ri < recs.length; ri++) {
            var t = recs[ri].target;
            var owner = t && t.closest ? t.closest('[role="tabpanel"]') : null;
            if (owner && !owner.hidden) { visibleChange = true; break; }
          }
          if (!visibleChange) { return; }
          if (railChildTimer) { clearTimeout(railChildTimer); }
          railChildTimer = setTimeout(function () { railChildTimer = null; rebuildMintRail(); }, 120);
        });
        /* R2-O285: MutationObserver 无 unobserve——mo/moChild 各维护
           被观察集，注销时删目标后 disconnect 再重新 observe 剩余。 */
        var moTargets = new Set();
        var moChildTargets = new Set();
        function moWatch(t) {
          if (!t) { return; }
          moTargets.add(t);
          mo.observe(t, { attributes: true, attributeFilter: ['hidden'] });
        }
        function moChildWatch(t) {
          if (!t) { return; }
          moChildTargets.add(t);
          moChild.observe(t, { childList: true, subtree: true });
        }
        var railPanels = wrap.querySelectorAll(':scope > [role="tabpanel"]');
        for (var ci = 0; ci < railPanels.length; ci++) { moChildWatch(railPanels[ci]); }
        var panels = wrap.querySelectorAll(':scope > [role="tabpanel"]');
        for (var i = 0; i < panels.length; i++) { moWatch(panels[i]); }
        var tutBodies = document.querySelectorAll('.tut-body');
        for (var ti = 0; ti < tutBodies.length; ti++) { moWatch(tutBodies[ti]); }
        /* [95+ P3-I1] 号外观察补注册：首屏解析时调一次（与旧内联块同款）；
           hydrateExtra('breaking') 在懒加载面板就位后复用同一函数。
           mo 管 #breaking-detail 与各 .brk-item 的 hidden 变化（rail 重建＋
           spy 同步＋history 同步 #breaking ↔ #brk-<id>）。 */
        window.__part21ObserveBreaking = function (panel) {
          if (!panel || !panel.querySelector) { return; }
          var brkDetail = panel.querySelector('#breaking-detail');
          if (brkDetail) {
            moWatch(brkDetail);
            var brkArticles = brkDetail.querySelectorAll('.brk-item');
            for (var b = 0; b < brkArticles.length; b++) { moWatch(brkArticles[b]); }
          }
        };
        window.__part21ObserveBreaking(document);
        /* [95+ L2] observer 补注册：ensurePanel 水合新加载的期面板时复用；
           mo 管 hidden 变化（rail 重建＋spy 同步＋history 同步），
           moChild 管面板内子节点变化（合集等 JS 生成内容，防抖重建 rail）。 */
        window.__part21ObservePanel = function (panel) {
          moWatch(panel);
          moChildWatch(panel);
        };
        window.__part21UnobservePanel = function (panel) {
          if (!panel) { return; }
          var changed = moTargets.delete(panel);
          if (panel.querySelectorAll) {
            var watched = panel.querySelectorAll('#breaking-detail, .brk-item, .tut-body');
            for (var wi = 0; wi < watched.length; wi++) {
              if (moTargets.delete(watched[wi])) { changed = true; }
            }
          }
          if (changed) {
            mo.disconnect();
            moTargets.forEach(function (t) {
              mo.observe(t, { attributes: true, attributeFilter: ['hidden'] });
            });
          }
          if (moChildTargets.delete(panel)) {
            moChild.disconnect();
            moChildTargets.forEach(function (t) {
              moChild.observe(t, { childList: true, subtree: true });
            });
          }
          if (panel.contains && activeSecs.some(function (sec) {
            return sec && panel.contains(sec);
          })) { clearRail(); }
        };

        reorderAllIssues();
        if (typeof window.refreshSecnavSpy === 'function') window.refreshSecnavSpy();
        enhanceScannability(document);
        injectReaderHints(document);
        enhanceArchive();
        renderMoonPlates(document);
        initTabsStrip();
        rebuildMintRail();

        lastRecordedHash = getCurrentCanonicalHash();
        if (window.location.hash && window.location.hash !== '#') {
          if (!(window.history.state && window.history.state.entryId)) {
            currentEntryId = newEntryId();
            try { window.history.replaceState({ viewHash: window.location.hash, entryId: currentEntryId }, '', window.location.hash); } catch (e) {}
          } else { currentEntryId = window.history.state.entryId; }
          applyRouteHash(window.location.hash, true);
        } else if (!window.location.hash) {
          /* [95+ P3-patch F1] 入口无 hash 时把首条记录归一化为 #latest：否则“后退
             两级回最新”会落在空 hash '' 而非设计 §3.2 要求的 #latest。
             replaceState 不新增记录、不触发 popstate/hashchange。 */
          if (!currentEntryId) { currentEntryId = newEntryId(); }
          try { window.history.replaceState({ viewHash: '#latest', entryId: currentEntryId }, '', '#latest'); } catch (e) {}
        }
        /* R2-O113: one history traversal fires both popstate and
           hashchange; merge the companion hashchange (same hash within
           50ms of the popstate). Address-bar edits fire hashchange only
           and still route; genuine repeat navigation passes through an
           intermediate hash or a later window, so it is never swallowed. */
        var pendingPopHash = null;
        var pendingPopEntryId = null;
        function ensureEntryId() {
          if (!(window.history.state && window.history.state.entryId)) {
            currentEntryId = newEntryId();
            try { window.history.replaceState({ viewHash: window.location.hash, entryId: currentEntryId }, '', window.location.hash || '#latest'); } catch (e) {}
          } else { currentEntryId = window.history.state.entryId; }
        }
        window.addEventListener('popstate', function () {
          saveEntryScroll();
          ensureEntryId();
          var pst = window.history.state || {};
          currentEntryId = pst.entryId || null;
          var saved = currentEntryId ? window.__entryScroll[currentEntryId] : null;
          window.__pendingEntryScroll = saved || null;
          pendingPopHash = window.location.hash;
          pendingPopEntryId = currentEntryId;
          applyRouteHash(window.location.hash, false);
        });
        window.addEventListener('hashchange', function () {
          ensureEntryId();
          if (pendingPopHash !== null && window.location.hash === pendingPopHash &&
              pendingPopEntryId && pendingPopEntryId === currentEntryId) {
            pendingPopHash = null; pendingPopEntryId = null;
            return;
          }
          pendingPopHash = null; pendingPopEntryId = null;
          /* D037-24: native hash navigation entry gets its own id */
          if (!(window.history.state && window.history.state.entryId)) {
            currentEntryId = newEntryId();
            try { window.history.replaceState({ viewHash: window.location.hash, entryId: currentEntryId }, '', window.location.hash); } catch (e) {}
          } else { currentEntryId = window.history.state.entryId; }
          applyRouteHash(window.location.hash, false);
        });

        window.__mintShell = { rebuild: rebuildMintRail, update: updateScroll };
      })();

      /* Batch 3 package 1 (2026-12-01): weather card face + collapse.
         Consensus (Xiaosen): no card expanded by default, not even the
         first; the face shows 降水概率/AQI, derived from the card's own
         text (no new data invented — a missing figure simply stays off
         the face); a per-issue 全部展开/收起 switch; localStorage
         remembers the reader's home city, whose cards open on load.
         Cards ship fully visible and JS collapses them, so without JS
         the page is unchanged. */
      (function () {
        var HOME_KEY = 'bosen-wx-home';
        var home = null;
        try { home = localStorage.getItem(HOME_KEY); } catch (e) { home = null; }
        function parentWx(el) {
          while (el && !(el.classList && el.classList.contains('wx'))) { el = el.parentNode; }
          return el;
        }
        function aqiOf(card) {
          var dts = card.querySelectorAll('dt');
          for (var i = 0; i < dts.length; i++) {
            if (dts[i].textContent.replace(/\s/g, '') === '空气质量') {
              var dd = dts[i].parentNode.querySelector('dd');
              if (!dd) { return null; }
              /* O-650/R3-06: drop historical clauses so yesterday's AQI never
                 poses as current. Split on commas too: "昨日 AQI 150，今日
                 AQI 80" must not surface 150 just because no ； separates them. */
              var txt = dd.textContent.split(/[；;，。]/).filter(function (c) {
                return !/昨日|昨天|前日|上周|历史/.test(c);
              }).join('；');
              if (/AQI[^。；，]{0,6}未查到|未查到[^。；，]{0,6}AQI/.test(txt)) { return null; }
              /* R2-O017: keep the evaluation standard the text states
                 （美标/中标/国标） on the face — a bare number silently
                 invites cross-standard comparison; never infer a standard
                 the text does not state. A second value under a different
                 stated standard is kept as an 附注 instead of being
                 dropped (dual-口径 cards). */
              var STD = '(美标|中标|国标)';
              var m = txt.match(/AQI\s*(约\s*)?(\d+(?:\.\d+)?(?:\s*[\u2013\u2014\-~\uff5e至]\s*\d+(?:\.\d+)?)?)/);
              var label = 'AQI', std = null, approx = '', value = null, end = -1;
              if (m) {
                approx = m[1] ? '约 ' : ''; value = m[2]; end = m.index + m[0].length;
                var before = txt.slice(Math.max(0, m.index - 8), m.index);
                var bm = before.match(new RegExp(STD + '\\s*$'));
                if (bm) { std = bm[1]; }
                if (!std) {
                  /* standard stated in the parenthetical right after the
                     value: "AQI 157（美标 aqicn…）",
                     "AQI 72（weather.com 实况，美标，…）",
                     "AQI 约 162（CAMS…按美标换算）". A standard word that
                     introduces a second value inside the parenthetical
                     （美标 AQI 约 72 on dual cards) belongs to that value,
                     not this one, and must not relabel the first. */
                  var pm2 = txt.slice(end).match(/^\s*[（(]([^）)]*)/);
                  if (pm2) {
                    var sm = pm2[1].match(new RegExp(STD +
                      '(?!\\s*AQI\\s*(?:报\\s*)?(?:约\\s*)?\\d)'));
                    if (sm) { std = sm[1]; }
                  }
                }
              }
              if (!m) {
                m = txt.match(new RegExp('约\\s*(\\d+(?:\\.\\d+)?)\\s*' + STD + '\\s*AQI'));
                if (m) { approx = '约 '; value = m[1]; std = m[2]; end = m.index + m[0].length; }
              }
              if (!m) {
                m = txt.match(/AQI\s*(峰值|最高值|最大值)\s*(\d+(?:\.\d+)?)/);
                if (m) { label = 'AQI ' + m[1]; value = m[2]; end = m.index + m[0].length; }
              }
              if (!m) {
                m = txt.match(new RegExp(STD + '\\s*AQI\\s*报\\s*(\\d+(?:\\.\\d+)?)'));
                if (m) { std = m[1]; value = m[2]; end = m.index + m[0].length; }
              }
              if (!m) { return null; }
              var nums = value.match(/\d+(?:\.\d+)?/g) || [];
              for (var k = 0; k < nums.length; k++) { if (!validAqi(nums[k])) { return null; } } /* O-652 */
              var face = (std ? std + ' ' : '') + label + ' ' + approx +
                value.replace(/\s+/g, ''); /* O-651/O-653 keep decimal/range */
              /* Dual-口径附注： first later value stated under a different
                 standard than the face value's (or any stated standard
                 when the face value states none). Same-standard second
                 sources keep the existing first-value-only behaviour. */
              var qualM = (txt.slice(Math.max(0, m.index - 16), m.index) + ' ' + txt.slice(end, end + 32)).match(/(过去24小时|24小时|日均|均值|最大值|截至\d{1,2}:\d{2}|\d{1,2}:\d{2}\s*时刻值|今晨|午后)/);
              if (qualM && label.indexOf('峰值') < 0) { face += '（' + qualM[1].replace(/\s+/g, '') + '）'; }
              var rest = txt.slice(end);
              var alt = rest.match(new RegExp(STD + '\\s*AQI\\s*(?:报\\s*)?(约\\s*)?(\\d+(?:\\.\\d+)?)')) ||
                        rest.match(new RegExp(STD + '\\s*(约\\s*)(\\d+(?:\\.\\d+)?)')) ||
                        rest.match(new RegExp('约\\s*(\\d+(?:\\.\\d+)?)\\s*' + STD + '\\s*AQI'));
              if (alt) {
                var aStd = alt[1], aApprox = alt[2] ? '约 ' : '', aVal = alt[3];
                if (/^\d/.test(alt[1])) { aStd = alt[2]; aApprox = '约 '; aVal = alt[1]; }
                if (aStd !== std && validAqi(aVal)) {
                  face += '（另' + aStd + ' AQI ' + aApprox + aVal + '）';
                }
              }
              return face;
            }
          }
          return null;
        }
        function validAqi(v) { var n = Number(v); return isFinite(n) && n >= 0 && n <= 500; }
        function rainOf(cond) {
          if (!cond) { return null; }
          /* O-647/O-645/R3-05: probabilities grouped by type (降水 and 降雪
             never merge into one range); each entry validated as a whole —
             an out-of-range endpoint or a reversed interval (80–20%) rejects
             that entry instead of silently keeping the valid-looking end. */
          var byLabel = {}, approxByLabel = {}, labelOrder = [], pm, pre = /(降水概率|降雪概率)\s*(约\s*)?(\d+(?:\.\d+)?)(?:\s*[\u2013\u2014\-~\uff5e至]\s*(\d+(?:\.\d+)?))?\s*%/g;
          var sawProb = false;
          while ((pm = pre.exec(cond)) !== null) {
            sawProb = true;
            var lo = Number(pm[3]);
            var hi = pm[4] !== undefined ? Number(pm[4]) : lo;
            if (!(lo >= 0 && lo <= 100 && hi >= 0 && hi <= 100 && lo <= hi)) { continue; }
            if (!byLabel[pm[1]]) { byLabel[pm[1]] = []; labelOrder.push(pm[1]); }
            byLabel[pm[1]].push(lo, hi);
            /* R2-O018: keep 约 — an approximate probability must not
               harden into an exact figure on the face. Any contributing
               entry stated with 约 marks the merged range. */
            if (pm[2]) { approxByLabel[pm[1]] = true; }
          }
          {
            var clauseRe = /(降水概率|降雪概率)((?:(?!降水概率|降雪概率)[^。；，,）)])*)/g, cm, invalidLabels = {};
            while ((cm = clauseRe.exec(cond)) !== null) {
              sawProb = true;
              var rest = cm[2].split(/降水概率|降雪概率/)[0];
              var vals = [], invalid = false, seg;
              var segRe = /^\s*(约|仅)?\s*(?:\d{1,2}:\d{2}\s*起?|\d+\s*[–—\-~～]\s*\d+\s*时\s*起?|\d+\s*时\s*起?)?\s*(\d+(?:\.\d+)?)\s*%(?:\s*[–—\-~～至]\s*(\d+(?:\.\d+)?)\s*%?)?|^\s*(约|仅)?\s*(?:\d{1,2}:\d{2}\s*起?|\d+\s*[–—\-~～]\s*\d+\s*时\s*起?|\d+\s*时\s*起?)?\s*(\d+(?:\.\d+)?)\s*[–—\-~～至]\s*(\d+(?:\.\d+)?)\s*%/;
              while ((seg = segRe.exec(rest)) !== null) {
                var a = Number(seg[2] !== undefined ? seg[2] : seg[5]);
                var b = Number(seg[3] !== undefined ? seg[3] : (seg[6] !== undefined ? seg[6] : a));
                if (a >= 0 && a <= 100 && b >= 0 && b <= 100 && a <= b) { vals.push(a, b); } else { invalid = true; }
                if (seg[1] === '约' || seg[4] === '约') { approxByLabel[cm[1]] = true; }
                rest = rest.slice(seg[0].length);
                var sep = /^\s*[、；;]\s*/.exec(rest);
                if (!sep) { break; }
                rest = rest.slice(sep[0].length);
                if (/^(降水概率|降雪概率)/.test(rest)) { break; }
              }
              if (invalid) { invalidLabels[cm[1]] = true; }
              else if (vals.length && !invalidLabels[cm[1]]) { if (!byLabel[cm[1]]) { byLabel[cm[1]] = []; labelOrder.push(cm[1]); } byLabel[cm[1]] = byLabel[cm[1]].concat(vals); }
            }
            for (var il in invalidLabels) { delete byLabel[il]; }
            labelOrder = labelOrder.filter(function (l) { return byLabel[l] && byLabel[l].length; });
          }
          if (labelOrder.length) {
            return labelOrder.map(function (label) {
              var ps = byLabel[label];
              var mn = Math.min.apply(null, ps), mx = Math.max.apply(null, ps);
              return label + (approxByLabel[label] ? '约 ' : ' ') +
                (mn === mx ? mn : mn + '–' + mx) + '%';
            }).join('，');
          }
          if (sawProb) { return null; } /* every probability entry was illegal */
          var m = cond.match(/全天降水量\s*(约\s*)?[0-9]+(?:\.[0-9]+)?\s*毫米/);
          if (m) { return '降水' + m[0].replace('全天降水量', '').replace(/\s+/g, ' '); }
          /* O-642/O-643/O-646/O-648: clause-level negation + qualifiers + day/night. */
          var clauses = cond.split(/[，。；;、]/);
          var pos = [], neg = false;
          clauses.forEach(function (c) {
            var has = /小雨|中雨|大雨|暴雨|阵雨|毛毛雨|雨夹雪|降雪|大雪|中雪|小雪|有雨|降水/.test(c);
            if (!has) { return; }
            /* R3-05: 未查到/不详 is unknown, not precipitation and not
               "no precipitation" — the clause contributes nothing. */
            if (/未查到|未查|不详|未知/.test(c)) { return; }
            /* R2-O019: negation counts only when it directly binds a
               precipitation word （无降水/无明显降雪/不会出现小雨）.
               A bare 无/不会 elsewhere in the clause （无大风但有小雨、
               小雨不会持续太久） must not flip the clause to 无降水. */
            if (/(无|没有|未见|不下|不会有|不会出现|不会下|基本无|无明显|无持续|没有明显)\s*(明显|持续)?\s*(降水|降雪|小雨|中雨|大雨|暴雨|阵雨|毛毛雨|雨夹雪|大雪|中雪|小雪)/.test(c)) { neg = true; return; }
            var when = /夜间|夜里|晚上|今晚/.test(c) ? '夜间' : (/白天|上午|下午|午后/.test(c) ? '白天' : '');
            /* R3-05: keep both qualifiers — 附近可能有阵雨 stays 附近可能. */
            var qual = (/附近|局地|局部|周边/.test(c) ? '附近' : '') +
                       (/可能|或有|也许/.test(c) ? '可能' : '');
            pos.push(when + qual + '有降水');
          });
          if (pos.length) { return pos.filter(function (v, i) { return pos.indexOf(v) === i; }).join('，'); }
          /* R2-O279: only the clause-level negation counts. A bare
             /无降水/ scan of the whole text would turn unknown clauses
             （是否无降水尚未知） into a definite 无降水 conclusion;
             legitimate 无降水 clauses already set neg above. */
          if (neg) { return '无降水'; }
          return null;
        }
        function setCard(card, open) {
          var t = card.querySelector('.wx-toggle');
          var more = card.querySelector('.wx-more');
          if (open) { card.classList.remove('wx-collapsed'); }
          else { card.classList.add('wx-collapsed'); }
          if (more) { more.open = !!open; }
          if (t) {
            t.textContent = open ? '收起详情' : '展开详情';
            t.setAttribute('aria-expanded', open ? 'true' : 'false');
            var h3s = card.querySelector('h3');
            var cityS = h3s ? h3s.textContent.replace(/\s/g, '') : '';
            if (cityS) { t.setAttribute('aria-label', cityS + (open ? '收起详情' : '展开详情')); } /* O-662 */
          }
          syncAllToggle(card); /* O-660 */
          if (typeof window !== 'undefined' && typeof window.syncSecnavSpy === 'function') {
            if (typeof window.requestAnimationFrame === 'function') {
              window.requestAnimationFrame(function () { window.syncSecnavSpy(); });
            } else {
              window.syncSecnavSpy();
            }
          }
        }
        function syncAllToggle(card) {
          var sec = card.closest ? card.closest('.blk') : null;
          if (!sec) { return; }
          var btn = sec.querySelector('.wx-all-toggle');
          if (!btn) { return; }
          var cs = sec.querySelectorAll('.wx'), anyClosed = false;
          for (var i = 0; i < cs.length; i++) { if (cs[i].classList.contains('wx-collapsed')) { anyClosed = true; break; } }
          btn.textContent = anyClosed ? '全部展开' : '全部收起';
          btn.setAttribute('aria-expanded', anyClosed ? 'false' : 'true');
        }
        function markHome(name, scope) {
          var cards = document.querySelectorAll('.wx-grid > .wx');
          for (var i = 0; i < cards.length; i++) {
            var card = cards[i];
            var h3 = card.querySelector('h3');
            var city = h3 ? h3.textContent.replace(/\s/g, '') : '';
            var isHome = !!name && city === name;
            var hb = card.querySelector('.wx-home');
            if (hb) {
              hb.textContent = isHome ? '★ 常驻' : '☆ 设为常驻';
              hb.setAttribute('aria-pressed', isHome ? 'true' : 'false');
            }
            if (isHome) { card.classList.add('wx-home-card'); }
            else { card.classList.remove('wx-home-card'); }
            if (hb && city) { hb.setAttribute('aria-label', city + (isHome ? '已设为常驻，点击取消' : '设为常驻')); }
            /* O-657/O-658: only (un)fold cards inside the given scope. */
            if (!scope || scope === document || (scope.contains && scope.contains(card))) { setCard(card, isHome); }
          }
        }
        /* [95+ L2] 单张天气卡水合：ensurePanel 水合新加载的期面板时复用同一逻辑
           （插 .wx-face、绑展开/常驻按钮）。
           R2-O278: node-level idempotence — hydrate retry after a
           later step threw (or coreMissing) re-runs this on cards
           already wired; a second .wx-face/.wx-actions pair would
           never be updated by setCard/markHome (they query the
           first match), so bail out when actions already exist. */
        function wxCard(card) {
          if (card.querySelector('.wx-actions')) { return; }
          var condEl = card.querySelector('.wx-cond');
          var cond = condEl ? condEl.textContent : '';
          /* cond capped at 120 chars (2026-12-26): precipitation/AQI
             facts may sit in .wx-detail; face extraction reads both. */
          var detailEl = card.querySelector('.wx-detail');
          var condFull = detailEl ? cond + detailEl.textContent : cond;
          if (!condEl) {
            /* Plain-paragraph card (041 期起): the detail text lives in
               .wx-more <p>s. Derive the face line from that own text —
               same no-invented-data rule as the .wx-cond path. */
            var moreP = card.querySelector('.wx-more > p');
            cond = moreP ? moreP.textContent : '';
          }
          var parts = [];
          /* cond first; detail only as fallback, else precipitation
             clauses repeat with different qualifiers on the face. */
          var rain = rainOf(cond);
          if (!rain) {
            rain = rainOf(condFull);
            if (rain && rain.indexOf('有降水') !== -1) {
              /* detail fallback can yield 有降水/白天有降水/可能有降水
                 for one fact; keep the most qualified single variant. */
              var rp = rain.split('，'), variants = rp.filter(function (x) {
                return /有降水$/.test(x);
              });
              if (variants.length > 1) {
                var keep = variants.filter(function (x) { return /可能|附近/.test(x); })[0] ||
                           variants.filter(function (x) { return /白天|夜间/.test(x); })[0] ||
                           variants[0];
                rain = rp.filter(function (x) {
                  return !/有降水$/.test(x) || x === keep;
                }).join('，');
              }
            }
          }
          if (rain) { parts.push(rain); }
          var aqi = aqiOf(card);
          if (!aqi && !condEl && cond) {
            var am = cond.match(/AQI\s*(约\s*)?(\d+(?:\.\d+)?)/);
            if (am && validAqi(am[2])) { aqi = 'AQI ' + (am[1] ? '约 ' : '') + am[2]; }
          }
          if (aqi) { parts.push(aqi); }
          /* No .wx-cond: anchor after .wx-temp, never at the card top
             (041 期按钮曾被顶到城市名上方）。 */
          var anchor = condEl || card.querySelector('.wx-temp');
          /* R2-O278-R1: a retry after throwing between the face and
             actions inserts must reuse the existing .wx-face as the
             anchor (never insert a second summary) yet still add the
             missing actions below. */
          var existingFace = card.querySelector('.wx-face');
          if (existingFace) { anchor = existingFace; }
          else if (parts.length && anchor) {
            var face = document.createElement('p');
            face.className = 'wx-face';
            face.textContent = parts.join(' · ');
            anchor.parentNode.insertBefore(face, anchor.nextSibling);
            anchor = face;
          }
          var actions = document.createElement('div');
          actions.className = 'wx-actions';
          var toggle = document.createElement('button');
          toggle.type = 'button';
          toggle.className = 'wx-toggle';
          toggle.textContent = '展开详情';
          toggle.setAttribute('aria-expanded', 'false');
          var moreEl = card.querySelector('.wx-more');
          if (moreEl) {
            if (!moreEl.id) { moreEl.id = 'wx-more-' + Math.random().toString(36).slice(2, 9); }
            toggle.setAttribute('aria-controls', moreEl.id); /* O-663 */
            if (!moreEl.dataset.wxSync) {
              moreEl.dataset.wxSync = '1';
              moreEl.addEventListener('toggle', function () { /* O-664 */
                var c2 = parentWx(this);
                if (c2 && c2.classList.contains('wx-collapsed') === this.open) { setCard(c2, this.open); }
              });
            }
          }
          toggle.addEventListener('click', function () {
            var c = parentWx(this);
            if (c) { setCard(c, c.classList.contains('wx-collapsed')); }
          });
          actions.appendChild(toggle);
          var homeBtn = document.createElement('button');
          homeBtn.type = 'button';
          homeBtn.className = 'wx-home';
          homeBtn.textContent = '☆ 设为常驻';
          homeBtn.setAttribute('aria-pressed', 'false');
          homeBtn.addEventListener('click', function () {
            var c = parentWx(this);
            if (!c) { return; }
            var h3 = c.querySelector('h3');
            var name = h3 ? h3.textContent.replace(/\s/g, '') : '';
            if (!name) { return; }
            var next = (home === name) ? null : name;
            home = next; /* O-656 keep in-memory copy in sync */
            try {
              if (next) { localStorage.setItem(HOME_KEY, next); } else { localStorage.removeItem(HOME_KEY); }
            } catch (e) { /* O-659 storage denied: still apply for this visit */ }
            markHome(next, c.closest ? c.closest('.issue-panel, #view-latest') || document : document);
            syncWxBandHome(next);
          });
          actions.appendChild(homeBtn);
          if (anchor) { anchor.parentNode.insertBefore(actions, anchor.nextSibling); }
          else { card.insertBefore(actions, card.firstChild); }
        }
        var cards = document.querySelectorAll('.wx-grid > .wx');
        for (var i = 0; i < cards.length; i++) { wxCard(cards[i]); }
        function wxAllToggle(sec) {
          /* R2-O278: same retry idempotence at section level. */
          if (sec.querySelector('.wx-all-toggle')) { return; }
          var head = sec.querySelector('.blk-head');
          if (!head) { return; }
          var allBtn = document.createElement('button');
          allBtn.type = 'button';
          allBtn.className = 'wx-all-toggle';
          allBtn.textContent = '全部展开';
          allBtn.addEventListener('click', (function (section) {
            return function () {
              var cs = section.querySelectorAll('.wx');
            var anyClosed = false;
            for (var k = 0; k < cs.length; k++) {
              if (cs[k].classList.contains('wx-collapsed')) { anyClosed = true; break; }
            }
              for (var k2 = 0; k2 < cs.length; k2++) { setCard(cs[k2], anyClosed); }
              this.textContent = anyClosed ? '全部收起' : '全部展开';
            };
          })(sec));
          head.appendChild(allBtn);
        }
        var WX_CITY_ORDER = ['鞍山', '卡尔加里', '沈阳', '京都', '海斯'];
        function parseWxBandEntry(card) {
          var h3 = card.querySelector('h3');
          var city = h3 ? h3.textContent.replace(/\s+/g, '') : '';
          var tempEl = card.querySelector('.wx-temp');
          var condEl = card.querySelector('.wx-cond');
          var tempText = tempEl ? tempEl.textContent.replace(/\s+/g, ' ').trim() : '';
          var condText = condEl ? condEl.textContent.replace(/\s+/g, ' ').trim() : '';
          var detailEl2 = card.querySelector('.wx-detail');
          if (detailEl2) { condText += ' ' + detailEl2.textContent.replace(/\s+/g, ' ').trim(); }
          var hiMissing = /(?:当日|今日)?最高[^，。；]{0,6}(?:未查到|未查|不详|未知)/.test(condText) ||
                          /最高[^，。；]{0,6}(?:未查到|未查|不详|未知)/.test(tempText);
          var loMissing = /(?:当日|今日|夜间)?最低[^，。；]{0,6}(?:未查到|未查|不详|未知)/.test(condText) ||
                          /最低[^，。；]{0,6}(?:未查到|未查|不详|未知)/.test(tempText);
          var bothMissing = /(?:气温|温度)[^，。；]{0,6}(?:未查到|未查|不详|未知)/.test(condText + ' ' + tempText);
          var wxSide = '(约\\s*)?([+\\-−]?\\d+(?:\\.\\d+)?)(?:\\s*至\\s*([+\\-−]?\\d+(?:\\.\\d+)?))?\\s*°\\s*C?';
          var m = tempText.match(new RegExp(wxSide + '\\s*/\\s*' + wxSide, 'i'));
          var lo = null, hi = null, loApprox = false, hiApprox = false;
          if (m) {
            var vals = [m[2], m[3], m[5], m[6]].filter(Boolean).map(function (v) {
              return parseFloat(v.replace('−', '-'));
            }).filter(isFinite);
            if (vals.length >= 2) {
              lo = Math.min.apply(null, vals);
              hi = Math.max.apply(null, vals);
              loApprox = hiApprox = !!(m[1] || m[3] || m[4] || m[6]);
            }
          }
          /* 057: cond 里「白天实测最高未查到」指实测值缺失, 温度行已有
             预报最高/最低时不判缺失; 真缺失时温度行本身解析不出 lo/hi,
             仍走下面的缺失分支. */
          if (lo === null || hi === null) {
            var note = '气温未查到';
            if (hiMissing && !loMissing) {
              var lm = condText.match(/最低\s*(约\s*)?([+\-−]?\d+(?:\.\d+)?)\s*°\s*C?/i);
              if (lm) {
                note = '最低' + (lm[1] ? '约 ' : '') + lm[2].replace('−', '-') + '°C · 最高未查到';
              } else if (lo !== null) {
                note = '最低' + (loApprox ? '约 ' : '') + lo + '°C · 最高未查到';
              } else {
                note = '最高未查到';
              }
            } else if (loMissing && !hiMissing) {
              var hm = condText.match(/最高\s*(约\s*)?([+\-−]?\d+(?:\.\d+)?)\s*°\s*C?/i);
              if (hm) {
                note = '最高' + (hm[1] ? '约 ' : '') + hm[2].replace('−', '-') + '°C · 最低未查到';
              } else if (hi !== null) {
                note = '最高' + (hiApprox ? '约 ' : '') + hi + '°C · 最低未查到';
              } else {
                note = '最低未查到';
              }
            }
            return { city: city, card: card, missing: true, note: note };
          }
          return {
            city: city, card: card, missing: false,
            lo: lo, hi: hi, loApprox: loApprox, hiApprox: hiApprox
          };
        }
        function wxBandTone(lo, hi) {
          var mid = (lo + hi) / 2;
          if (mid <= 0) return 'tone-cold';
          if (mid <= 10) return 'tone-cool';
          if (mid <= 20) return 'tone-mild';
          return 'tone-warm';
        }
        function buildWeatherRangeBand(sec) {
          if (!sec || sec.querySelector('.wx-band-plate')) { return; }
          var grid = sec.querySelector('.wx-grid');
          if (!grid) { return; }
          var cardList = grid.querySelectorAll(':scope > .wx');
          if (!cardList.length) { return; }
          var byCity = {};
          var extras = [];
          for (var i = 0; i < cardList.length; i++) {
            var entry = parseWxBandEntry(cardList[i]);
            if (!entry.city) continue;
            if (WX_CITY_ORDER.indexOf(entry.city) !== -1 && !byCity[entry.city]) {
              byCity[entry.city] = entry;
            } else {
              extras.push(entry);
            }
          }
          var entries = [];
          for (var c = 0; c < WX_CITY_ORDER.length; c++) {
            if (byCity[WX_CITY_ORDER[c]]) { entries.push(byCity[WX_CITY_ORDER[c]]); }
          }
          for (var e = 0; e < extras.length; e++) { entries.push(extras[e]); }
          var gMin = Infinity, gMax = -Infinity, validCount = 0;
          for (var v = 0; v < entries.length; v++) {
            if (!entries[v].missing) {
              validCount++;
              if (entries[v].lo < gMin) gMin = entries[v].lo;
              if (entries[v].hi > gMax) gMax = entries[v].hi;
            }
          }
          if (validCount < 2 || !isFinite(gMin) || !isFinite(gMax)) { return; }
          var span = Math.max(gMax - gMin, 1);
          var hasZero = gMin < 0 && gMax > 0;
          var zeroPct = hasZero ? ((0 - gMin) / span) * 100 : -1;

          var plate = document.createElement('div');
          plate.className = 'wx-band-plate' + (hasZero ? ' has-zero' : '');
          plate.setAttribute('role', 'region');
          plate.setAttribute('aria-label', '五城今日温差带对照');

          var head = document.createElement('div');
          head.className = 'wx-band-head';
          var titleEl = document.createElement('span');
          titleEl.className = 'wx-band-title';
          titleEl.textContent = '五城温差带';
          var metaEl = document.createElement('span');
          metaEl.className = 'wx-band-meta';
          metaEl.textContent = '同尺 ' + gMin + '°C ～ ' + gMax + '°C' + (hasZero ? ' · 虚线 0°C' : '') + ' · 点城市看详情';
          head.appendChild(titleEl);
          head.appendChild(metaEl);
          plate.appendChild(head);

          var rowsWrap = document.createElement('div');
          rowsWrap.className = 'wx-band-rows';

          for (var r = 0; r < entries.length; r++) {
            var it = entries[r];
            var row = document.createElement('button');
            row.type = 'button';
            row.className = 'wx-band-row' + (it.missing ? ' is-missing' : '');
            row.setAttribute('data-wx-city', it.city);

            var citySpan = document.createElement('span');
            citySpan.className = 'wx-band-city';
            citySpan.textContent = it.city;
            row.appendChild(citySpan);

            var lane = document.createElement('span');
            lane.className = 'wx-band-lane';

            if (it.missing) {
              row.setAttribute('aria-label', it.city + '：' + it.note + '，点击查看详情');
              var miss = document.createElement('span');
              miss.className = 'wx-band-missing-note';
              miss.textContent = it.note;
              lane.appendChild(miss);
            } else {
              var loPct = ((it.lo - gMin) / span) * 100;
              var hiPct = ((it.hi - gMin) / span) * 100;
              var loTxt = (it.loApprox ? '约' : '') + it.lo + '°';
              var hiTxt = (it.hiApprox ? '约' : '') + it.hi + '°';
              row.setAttribute('aria-label', it.city + '：最低 ' + loTxt + 'C，最高 ' + hiTxt + 'C，点击查看详情');

              var rail = document.createElement('span');
              rail.className = 'wx-band-rail';

              if (hasZero) {
                var z = document.createElement('span');
                z.className = 'wx-band-zero';
                z.style.left = zeroPct.toFixed(2) + '%';
                z.setAttribute('aria-hidden', 'true');
                if (r === 0) {
                  var zl = document.createElement('span');
                  zl.className = 'wx-band-zero-lbl';
                  zl.textContent = '0°';
                  z.appendChild(zl);
                }
                rail.appendChild(z);
              }

              var bar = document.createElement('span');
              bar.className = 'wx-band-bar ' + wxBandTone(it.lo, it.hi);
              bar.style.left = loPct.toFixed(2) + '%';
              bar.style.width = Math.max(hiPct - loPct, 1.5).toFixed(2) + '%';
              bar.setAttribute('aria-hidden', 'true');
              rail.appendChild(bar);

              var loEl = document.createElement('span');
              loEl.className = 'wx-band-end wx-band-end--lo';
              loEl.style.left = loPct.toFixed(2) + '%';
              loEl.textContent = loTxt;
              rail.appendChild(loEl);

              var hiEl = document.createElement('span');
              hiEl.className = 'wx-band-end wx-band-end--hi';
              hiEl.style.left = Math.max(hiPct, loPct + 1.5).toFixed(2) + '%';
              hiEl.textContent = hiTxt;
              rail.appendChild(hiEl);

              lane.appendChild(rail);
            }

            row.appendChild(lane);
            if (!it.card.id) {
              it.card.id = (sec.id || 'wx') + '-city-' + r;
            }
            row.setAttribute('aria-controls', it.card.id);
            row.addEventListener('click', (function (targetCard, secId) {
              return function () {
                if (secId && window.history && typeof window.history.replaceState === 'function') {
                  try { window.history.replaceState(null, '', '#' + secId); } catch (_) {}
                }
                setCard(targetCard, true);
                targetCard.classList.remove('wx-band-flash');
                void targetCard.offsetWidth;
                targetCard.classList.add('wx-band-flash');
                window.setTimeout(function () { targetCard.classList.remove('wx-band-flash'); }, 900);
                if (targetCard.scrollIntoView) {
                  targetCard.scrollIntoView({
                    behavior: (window.__scrollBehavior ? window.__scrollBehavior() : 'smooth'),
                    block: 'nearest'
                  });
                }
              };
            })(it.card, sec.id));
            rowsWrap.appendChild(row);
          }

          plate.appendChild(rowsWrap);
          grid.parentNode.insertBefore(plate, grid);
        }
        function syncWxBandHome(name) {
          var rows = document.querySelectorAll('.wx-band-row[data-wx-city]');
          for (var i = 0; i < rows.length; i++) {
            var isHome = !!name && rows[i].getAttribute('data-wx-city') === name;
            rows[i].classList.toggle('is-home', isHome);
            var cityEl = rows[i].querySelector('.wx-band-city');
            if (!cityEl) continue;
            var star = cityEl.querySelector('.wx-band-home-star');
            if (isHome && !star) {
              star = document.createElement('span');
              star.className = 'wx-band-home-star';
              star.setAttribute('aria-hidden', 'true');
              star.textContent = '★';
              cityEl.appendChild(star);
            } else if (!isHome && star) {
              star.parentNode.removeChild(star);
            }
          }
        }
        var sections = document.querySelectorAll('.blk[id$="-weather"]');
        for (var j = 0; j < sections.length; j++) {
          wxAllToggle(sections[j]);
          buildWeatherRangeBand(sections[j]);
        }
        markHome(home, document.getElementById('view-latest') || document);
        syncWxBandHome(home);
        window.addEventListener('storage', function (e) { /* O-661 */
          /* R2-O280-R1: sessionStorage.clear() in another tab also
             fires key===null; only localStorage events may clear the
             home city. */
          try { if (e && e.storageArea && e.storageArea !== window.localStorage) { return; } } catch (_) {}
          if (!e || (e.key !== HOME_KEY && e.key !== null)) { return; }
          /* R2-O280: key===null means another tab called
             localStorage.clear() — the home city is gone too;
             reset directly instead of re-reading storage. */
          home = (e.key === null) ? null : e.newValue;
          markHome(home, document);
          syncWxBandHome(home);
        });
        if (window.matchMedia) { /* O-666 + I-25: preserve user-toggled state across 860px */
          var mqWide = window.matchMedia('(min-width: 861px)');
          var onMq = function () {
            var dets = document.querySelectorAll('.sec-note-details');
            for (var i = 0; i < dets.length; i++) {
              if (dets[i].dataset.userToggled === '1') { continue; }
              dets[i].open = mqWide.matches;
            }
          };
          if (mqWide.addEventListener) { mqWide.addEventListener('change', onMq); }
        }
        /* Per-issue 时区与数据口径 note: collapse on narrow screens, preserve user toggle state (I-25). */
        function wrapSecNote(note, wide) {
          if (note.closest('details')) { return; } /* already inside a <details> (e.g. §24 筛选口径): do not double-wrap */
          var det = document.createElement('details');
          det.className = 'sec-note-details';
          if (wide) { det.open = true; }
          var sum = document.createElement('summary');
          var blk = note.closest ? note.closest('.blk') : null;
          var txt = note.textContent || '';
          var label = '栏目说明';
          if ((blk && /-weather$/.test(blk.id)) || (!blk && /北京时间|时区|截稿/.test(txt))) {
            label = '时区与数据口径';
          } else if (blk && /-finance$/.test(blk.id)) {
            label = /休市/.test(txt) ? '休市与数据口径' : '市场数据口径';
          } else if (blk) {
            var h2 = blk.querySelector(':scope > .blk-head h2');
            var bt = h2 ? h2.textContent.replace(/\s+/g, ' ').trim() : '';
            if (bt) { label = bt + '说明'; }
          }
          sum.textContent = label; /* O-665 + I-26 */
          det.appendChild(sum);
          sum.addEventListener('click', function () { det.dataset.userToggled = '1'; });
          note.parentNode.insertBefore(det, note);
          det.appendChild(note);
        }
        /* =================================================================
           Front-Page Overview (.fp-grid):
           DOM order === Visual order on both Desktop (2-col) and Mobile (1-col):
           Lead-in + Almanac sub-anchor chips -> 5-City Temp Band -> Quickread.
           Gracefully skips empty shell on historical issues without lead-in/band.
           ================================================================= */
        function buildFrontPageOverview(panel) {
          if (!panel || !panel.querySelector || panel.querySelector('.fp-grid')) { return; }
          var leadIn = panel.querySelector('.lead-in');
          var quickread = panel.querySelector('details.quickread');
          var bandPlate = panel.querySelector('.wx-band-plate');
          if (!leadIn && !bandPlate) { return; } /* I-39: never render empty front-page shell */
          var anchor = leadIn || quickread || panel.querySelector('.cat-group, section.blk');
          if (!anchor || !anchor.parentNode) { return; }

          var fp = document.createElement('div');
          fp.className = 'fp-grid' + (bandPlate ? '' : ' fp-single-col');
          fp.setAttribute('role', 'region');
          fp.setAttribute('aria-label', '本期头版总览');

          var left = document.createElement('div');
          left.className = 'fp-col-left';
          var right = document.createElement('div');
          right.className = 'fp-col-right';

          /* Daily Minimalist Visual Plate (1 bespoke MUJI print per issue, deterministic SVG seal fallback) */
          var BESPOKE_COVERS = {
            '001': { src: './images/covers/001.webp', caption: '11月1日辽宁正式开栓供热，窗外降温刮风，屋里第一次暖起来。', alt: '第 001 期版画' },
            '002': { src: './images/covers/002.webp', caption: '11月2日京都小雨，秋雨落在寺院檐前的红枫上。', alt: '第 002 期版画' },
            '003': { src: './images/covers/003.webp', caption: '11月3日鞍山晴天回暖，候鸟向南，风筝也飞起来了。', alt: '第 003 期版画' },
            '004': { src: './images/covers/004.webp', caption: '11月4日沈阳回暖到18°C，南风把落叶卷上了天，明天就要降温了。', alt: '第 004 期版画' },
            '005': { src: './images/covers/005.webp', caption: '11月5日冷锋过境，沈阳一天从13°C跌到零下，围巾该戴上了。', alt: '第 005 期版画' },
            '006': { src: './images/covers/006.webp', caption: '11月6日霜降最后一天，沈阳晴天也只有2°C，窗角结了霜花，手套该戴上了。', alt: '第 006 期版画' },
            '007': { src: './images/covers/007.webp', caption: '11月7日立冬，沈阳全天零度上下，吃碗热饺子暖暖身子。', alt: '第 007 期版画' },
            '008': { src: './images/covers/008.webp', caption: '11月8日中国空间站将迎来首位外籍航天员，神舟二十四号任务有了新面孔。', alt: '第 008 期版画' },
            '009': { src: './images/covers/009.webp', caption: '11月9日是全国消防日，灭火器放在哪儿、怎么用，今天都确认一遍。', alt: '第 009 期版画' },
            '010': { src: './images/covers/010.webp', caption: '11月10日晚金鸡奖颁奖典礼举行，今晚的舞台属于中国电影。', alt: '第 010 期版画' },
            '011': { src: './images/covers/011.webp', caption: '11月11日双十一，沈阳晴天回暖到17°C，包裹和暖阳一起到了。', alt: '第 011 期版画' },
            '012': { src: './images/covers/012.webp', caption: '11月12日纪念孙中山先生诞辰160周年大会在京举行。', alt: '第 012 期版画' },
            '013': { src: './images/covers/013.webp', caption: '11月13日沈阳鞍山晨间大雾转晴，雾散了就暖和了。', alt: '第 013 期版画' },
            '014': { src: './images/covers/014.webp', caption: '11月14日晚舞剧《牡丹亭》在沈阳盛京大剧院上演第二场。', alt: '第 014 期版画' },
            '015': { src: './images/covers/015.webp', caption: '11月15日狮子座流星雨进入活跃期，今晚抬头也许能看见。', alt: '第 015 期版画' },
            '016': { src: './images/covers/016.webp', caption: '11月16日冷空气南下，沈阳鞍山跌进零下，厚冬装该翻出来了。', alt: '第 016 期版画' },
            '017': { src: './images/covers/017.webp', caption: '11月17日APEC工商峰会在深圳开幕。', alt: '第 017 期版画' },
            '018': { src: './images/covers/018.webp', caption: '11月18日神舟二十四号转运待发。', alt: '第 018 期版画' },
            '019': { src: './images/covers/019.webp', caption: '11月19日沈阳鞍山最高约0°C，卡尔加里大雪初停。', alt: '第 019 期版画' },
            '020': { src: './images/covers/020.webp', caption: '11月20日中俄美元首会晤发表《和平宣言》。', alt: '第 020 期版画' },
            '021': { src: './images/covers/021.webp', caption: '11月21日黎曼猜想证明主张待验证。', alt: '第 021 期版画' },
            '022': { src: './images/covers/022.webp', caption: '11月22日沈阳鞍山回暖近10°C，夜间有小雨。', alt: '第 022 期版画' },
            '023': { src: './images/covers/023.webp', caption: '11月23日卡尔加里冰雾里只有-6°C。', alt: '第 023 期版画' },
            '024': { src: './images/covers/024.webp', caption: '11月24日京都雨中12°C。', alt: '第 024 期版画' },
            '025': { src: './images/covers/025.webp', caption: '11月25日神舟二十四号发射成功。', alt: '第 025 期版画' },
            '026': { src: './images/covers/026.webp', caption: '11月26日神舟二十四号乘组进驻天宫，首次中外太空握手。', alt: '第 026 期版画' },
            '027': { src: './images/covers/027.webp', caption: '11月27日沈阳西风4~5级，京都傍晚转雨。', alt: '第 027 期版画' },
            '028': { src: './images/covers/028.webp', caption: '11月28日沈阳最高仅约2°C、最低约-8°C，断崖式降温。', alt: '第 028 期版画' },
            '029': { src: './images/covers/029.webp', caption: '11月29日沈阳最高约8°C，大幅回暖。', alt: '第 029 期版画' },
            '030': { src: './images/covers/030.webp', caption: '11月30日神舟二十三号凌晨平安回家。', alt: '第 030 期版画' },
            '031': { src: './images/covers/031.webp', caption: '12月1日，十二月第一天。', alt: '第 031 期版画' },
            '032': { src: './images/covers/032.webp', caption: '12月2日冬雪落前，先备好防滑的鞋。', alt: '第 032 期版画' },
            '033': { src: './images/covers/033.webp', caption: '12月3日陪朱诺号走完十年木星之旅的收官一程。', alt: '第 033 期版画' },
            '034': { src: './images/covers/034.webp', caption: '12月4日第十三个国家宪法日。', alt: '第 034 期版画' },
            '035': { src: './images/covers/035.webp', caption: '12月5日世界最快高铁CR450完成设计定型。', alt: '第 035 期版画' },
            '036': { src: './images/covers/036.webp', caption: '12月6日天问二号首次成功对小行星采样。', alt: '第 036 期版画' },
            '037': { src: './images/covers/037.webp', caption: '大雪 · 五城冬晨版画', alt: '第 037 期 大雪五城冬晨极简版画' },
            '038': { src: './images/covers/038.webp', caption: '12月8日，大雪次日，仲冬初晨。', alt: '第 038 期版画' },
            '039': { src: './images/covers/039.webp', caption: '12月9日，商业核聚变「洪荒70」稳态运行突破万秒，冬夜里点起一圈人造太阳。', alt: '第 039 期版画' },
            '040': { src: './images/covers/040.webp', caption: '12月10日，雪落晴窗，空椅旁两杯茶，一杯还冒着热气——四季走完，最后一页合上。', alt: '第 040 期版画' },
            '041': { src: './images/covers/041.webp', caption: '12月11日，双子座流星划过辽沈雪夜，村庄暖窗亮着。', alt: '第 041 期版画' },
            '042': { src: './images/covers/042.webp', caption: '12月12日，雪山之下粮仓蓄满，朱砂门与冬阳相望。', alt: '第 042 期版画' },
            '043': { src: './images/covers/043.webp', caption: '12月13日，雪山之上流星划过，朱砂小门与蛾眉月相望。', alt: '第 043 期版画' },
            '044': { src: './images/covers/044.webp', caption: '12月14日，流星划过雪山，微弯木梁下朱砂灯笼守望。', alt: '第 044 期版画' },
            '045': { src: './images/covers/045.webp', caption: '冰河裂开一道深蓝水道，朱红日轮贴着远山，流星雨极大后夜的余光划过冬空。', alt: '第 045 期版画' },
            '046': { src: './images/covers/046.webp', caption: '12月16日，蛾眉月旁土星微光，云层横贯雪原，山脚朱砂灯笼守着离火。', alt: '第 046 期版画' },
            '047': { src: './images/covers/047.webp', caption: '12月17日，上弦月高悬，土星微光在左下方，烟带横过雪山，山脚湖面映着月光。', alt: '第 047 期版画' },
            '048': { src: './images/covers/048.webp', caption: '12月18日，渐盈凸月高悬，土星在月下，风纹横过雪原，远山一轮朱砂小日。', alt: '第 048 期版画' },
            '049': { src: './images/covers/049.webp', caption: '12月19日，天下有山，雪原退向远山，渐盈凸月与土星高悬，远处一轮朱砂小日。', alt: '第 049 期版画' },
            '050': { src: './images/covers/050.webp', caption: '12月20日，雷在天上，雪岭层层，渐盈凸月近毕宿五，远处一轮朱砂小日。', alt: '第 050 期版画' },
            '051': { src: './images/covers/051.webp', caption: '12月21日，冬至前夜，明出地上，朱砂小日初升，渐盈凸月高悬，松岭覆雪。', alt: '第 051 期版画' },
            '052': { src: './images/covers/052.webp', caption: '12月22日，冬至正日，明入地中，朱砂小日沉入雪岭，渐盈凸月高悬，松岭覆雪。', alt: '第 052 期版画' },
            '053': { src: './images/covers/053.webp', caption: '12月23日，冬至后一日，朱砂小日沉雪岭，雾锁辽沈，松岭覆雪。', alt: '第 053 期版画' },
            '054': { src: './images/covers/054.webp', caption: '12月24日，平安夜，冷月沉雪原，松枝覆雪，远处一点红灯。', alt: '第 054 期版画' },
            '055': { src: './images/covers/055.webp', caption: '12月25日，圣诞节，雪原一棵圣诞树，红星红果，亏凸月高悬。', alt: '第 055 期版画' },
            '056': { src: './images/covers/056.webp', caption: '12月26日，节礼日，雪地礼盒红丝带松开，亏凸月高悬，松枝在侧。', alt: '第 056 期版画' },
            '057': { src: './images/covers/057.webp', caption: '12月27日，寒潮退场，冰湖裂纹，亏凸月高悬，雪松枝与远岸红亭。', alt: '第 057 期版画' },
            '058': { src: './images/covers/058.webp', caption: '12月28日，岁末回温，冰湖裂纹，亏凸月近火星，雪松枝与远岸红亭。', alt: '第 058 期版画' },
            '059': { src: './images/covers/059.webp', caption: '12月29日，岁末红灯笼，冰河裂纹，晚升亏凸月，明日雪意。', alt: '第 059 期版画' },
            '060': { src: './images/covers/060.webp', caption: '12月30日，红灯笼，冰河裂纹，晚升亏凸月，寒潮将至。', alt: '第 060 期版画' },
            '061': { src: './images/covers/061.webp', caption: '12月31日，红灯笼，寒梅映雪，亏残月，远处烟花。', alt: '第 061 期版画' },
            '062': { src: './images/covers/062.webp', caption: '1月1日，元旦日出，雪原红梅，远处鸟居。', alt: '第 062 期版画' },
            '063': { src: './images/covers/063.webp', caption: '1月2日，雪松红灯笼，雪原远山，夜空流星。', alt: '第 063 期版画' }
          };
          var issueDateEl = panel.querySelector('.issue-date');
          var issueDateTxt = issueDateEl ? issueDateEl.textContent.replace(/\s+/g, ' ').trim() : '';
          var numMatch = issueDateTxt.match(/第\s*(\d{2,3})\s*期/);
          var dateMatch = issueDateTxt.match(/(\d{4})年(\d{1,2})月(\d{1,2})日/);
          var issueNo = numMatch ? numMatch[1].padStart(3, '0') : '';
          if (!issueNo && dateMatch) { var dnum = Math.round((Date.UTC(+dateMatch[1], +dateMatch[2] - 1, +dateMatch[3]) - Date.UTC(2026, 10, 1)) / 86400000) + 1; if (dnum > 0) { issueNo = String(dnum).padStart(3, '0'); } }
          var dateShort = (issueDateTxt.match(/\d{4}[-年]\d{1,2}[-月]\d{1,2}/) || [''])[0];
          if (issueNo && !fp.querySelector('.ed-issue-plate')) {
            var plate = document.createElement('figure');
            plate.className = 'ed-issue-plate';
            var bespoke = BESPOKE_COVERS[issueNo];
            if (bespoke) {
              var img = document.createElement('img');
              img.className = 'ed-plate-img';
              img.src = bespoke.src;
              img.width = 960;
              img.height = 380;
              img.alt = bespoke.alt;
              img.loading = 'lazy';
              img.decoding = 'async';
              img.onerror = function () { img.remove(); plate.classList.add('ed-plate-noimg'); var fb = document.createElement('div'); fb.className = 'ed-plate-svg-wrap'; fb.setAttribute('aria-hidden', 'true'); fb.innerHTML = '<svg class="ed-plate-svg" viewBox="0 0 640 160" width="640" height="160" preserveAspectRatio="xMidYMid slice"><rect x="0" y="0" width="640" height="160" class="ed-plate-bg"></rect><circle cx="320" cy="48" r="15" class="ed-plate-sun"></circle><path d="M 36 134 L 220 78 L 316 112 L 430 64 L 604 134" fill="none" class="ed-plate-ink" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"></path><line x1="36" y1="134" x2="604" y2="134" class="ed-plate-rule" stroke-width="1"></line></svg>'; plate.insertBefore(fb, plate.firstChild); };
              plate.appendChild(img);
            } else {
              /* Deterministic pure-MUJI geometric woodblock seal (zero external assets) */
              var seed = parseInt(issueNo, 10) || 1;
              var sunX = 110 + ((seed * 73) % 420);
              var peak1 = 150 + ((seed * 37) % 140);
              var peak2 = 340 + ((seed * 53) % 180);
              var svgBox = document.createElement('div');
              svgBox.className = 'ed-plate-svg-wrap';
              svgBox.setAttribute('aria-hidden', 'true');
              svgBox.innerHTML =
                '<svg class="ed-plate-svg" viewBox="0 0 640 160" width="640" height="160" preserveAspectRatio="xMidYMid slice">' +
                  '<rect x="0" y="0" width="640" height="160" class="ed-plate-bg"></rect>' +
                  '<circle cx="' + sunX + '" cy="48" r="15" class="ed-plate-sun"></circle>' +
                  '<path d="M 36 134 L ' + peak1 + ' 78 L ' + (peak1 + 96) + ' 112 L ' + peak2 + ' 64 L 604 134" fill="none" class="ed-plate-ink" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"></path>' +
                  '<line x1="36" y1="134" x2="604" y2="134" class="ed-plate-rule" stroke-width="1"></line>' +
                '</svg>';
              plate.appendChild(svgBox);
            }
            var cap = document.createElement('figcaption');
            cap.className = 'ed-plate-cap';
            cap.innerHTML = '<span>版画 · 第 ' + issueNo + ' 期</span><span>' + (bespoke ? bespoke.caption : (dateShort || '朝间印记')) + '</span>';
            plate.appendChild(cap);
            fp.appendChild(plate);
          }

          var prevNote = anchor.previousElementSibling;
          anchor.parentNode.insertBefore(fp, anchor);
          if (prevNote && prevNote.classList && prevNote.classList.contains('sec-note-details')) {
            fp.parentNode.insertBefore(prevNote, fp.nextSibling);
          }
          if (leadIn) { left.appendChild(leadIn); }

          /* Extract up to 2 live Almanac micro-chips with direct sub-anchors (I-16, N-05, N-10, I-29) */
          var astroSec = panel.querySelector('section.blk[id$="-astro"]');
          if (astroSec) {
            var chips = [];
            var skyCard = astroSec.querySelector('.sky-card');
            var skyEl = skyCard ? skyCard.querySelector('.sky') : null;
            if (skyEl) {
              var sm = (skyEl.textContent || '').match(/综合评级[：:]\s*([^\s（(，。]+)/) || (skyEl.textContent || '').match(/今晚观星[：:]\s*(适合|一般|不适合)/);
              if (sm) {
                var cloudM = (skyEl.textContent || '').match(/云量\s*(均值|最差值|最高|最低|峰值)?\s*(约|近|高达)?\s*(\d+(?:\.\d+)?%(?:\s*[–—\-~～]\s*\d+(?:\.\d+)?%?)?)/);
                chips.push({
                  dot: 'is-mint',
                  text: '当晚观星：' + sm[1] + (cloudM ? '（云量' + (cloudM[1] || '') + (cloudM[2] || '') + ' ' + cloudM[3] + '）' : '') + ' ↓',
                  target: skyCard || astroSec
                });
              }
            }
            var guaEl = astroSec.querySelector('.astro--gua') || astroSec.querySelector('.astro');
            var guaH3 = guaEl ? guaEl.querySelector('h3') : null;
            var moonEl = astroSec.querySelector('.moon-plate');
            var guaName = '';
            if (guaH3) {
              var gm = (guaH3.textContent || '').match(/(?:今日|当日)一卦[：:]\s*(第\s*\d+\s*卦\s*[^（(，。\s]+|[^（(，。\s]+)/);
              if (gm) { guaName = gm[1]; }
            }
            var moonTxt = '';
            if (moonEl && moonEl.getAttribute) {
              var ph = moonEl.getAttribute('data-phase') || '';
              var il = moonEl.getAttribute('data-illum') || '';
              if (ph) { moonTxt = ph + (il ? ' ' + il + '%' : ''); }
            }
            if (guaName || moonTxt) {
              chips.push({
                dot: '',
                text: (guaName ? guaName : '') + (guaName && moonTxt ? ' · ' : '') + moonTxt + ' ↓',
                target: guaEl || moonEl || astroSec
              });
            }
            if (chips.length) {
              var chipWrap = document.createElement('div');
              chipWrap.className = 'fp-almanac-chips';
              for (var ci = 0; ci < chips.length; ci++) {
                var cb = document.createElement('button');
                cb.type = 'button';
                cb.className = 'fp-chip';
                var dotSp = document.createElement('span');
                dotSp.className = 'fp-chip-dot' + (chips[ci].dot ? ' ' + chips[ci].dot : '');
                dotSp.setAttribute('aria-hidden', 'true');
                var txtSp = document.createElement('span');
                txtSp.textContent = chips[ci].text;
                cb.appendChild(dotSp);
                cb.appendChild(txtSp);
                cb.addEventListener('click', (function (sec, subTarget) {
                  return function () {
                    if (typeof window.__userNav === 'function') { window.__userNav(); }
                    if (typeof window.__expandSectionIfFolded === 'function') { window.__expandSectionIfFolded(sec); }
                    var dest = subTarget || sec;
                    if (dest.scrollIntoView) {
                      dest.scrollIntoView({ behavior: (window.__scrollBehavior ? window.__scrollBehavior() : 'smooth'), block: 'start' });
                    }
                  };
                })(astroSec, chips[ci].target));
                chipWrap.appendChild(cb);
              }
              left.appendChild(chipWrap);
            }
          }

          fp.appendChild(left);
          if (bandPlate) {
            right.appendChild(bandPlate);
            fp.appendChild(right);
          }
          /* I-28: quickread sits after right in DOM so mobile & desktop Tab/visual order match 100% */
          if (quickread) { fp.appendChild(quickread); }
        }

        /* =================================================================
           Mobile 5-Pillar Sticky Nav & MUJI Catalog Modal (001-036 compatible)
           ================================================================= */
        var ED_PILLARS = [
          { id: 'cities', full: '五城晨事', short: '五城', sufs: ['weather', 'news', 'events', 'campus'] },
          { id: 'news_market', full: '世声市潮', short: '世声', sufs: ['headlines', 'highlights', 'finance', 'sports', 'gossip'] },
          { id: 'life', full: '起居三餐', short: '起居', sufs: ['wellness', 'meal'] },
          { id: 'study', full: '案头开卷', short: '开卷', sufs: ['english', 'ai', 'agent', 'history', 'quote', 'poem', 'reading'] },
          { id: 'astro_art', full: '观星番影', short: '星影', sufs: ['astronomy', 'astro', 'tarot', 'song', 'anime', 'flashnews'] }
        ];
        var SUF_TO_PILLAR = {};
        for (var pi = 0; pi < ED_PILLARS.length; pi++) {
          for (var si = 0; si < ED_PILLARS[pi].sufs.length; si++) {
            SUF_TO_PILLAR[ED_PILLARS[pi].sufs[si]] = ED_PILLARS[pi].id;
          }
        }
        window.__ED_PILLARS = ED_PILLARS;
        window.__SUF_TO_PILLAR = SUF_TO_PILLAR;

        /* S-05: Exact-offset scroll + arrival verification + highlight lock until reader scrolls or cross-navigates */
        var pillarJumpLock = null;
        var pillarLockTimer = null;
        var pillarNavSeq = 0;
        function clearPillarLock() {
          pillarJumpLock = null;
          if (pillarLockTimer) {
            window.clearTimeout(pillarLockTimer);
            pillarLockTimer = null;
          }
        }
        window.__clearPillarLock = clearPillarLock;
        /* Hook window.__userNav so any cross-navigation immediately cancels an active pillar lock */
        if (typeof window.__userNav === 'function' && !window.__userNav._pillarWrapped) {
          var origUserNav = window.__userNav;
          var wrappedUserNav = function () {
            pillarNavSeq++;
            clearPillarLock();
            return origUserNav.apply(this, arguments);
          };
          wrappedUserNav._pillarWrapped = true;
          window.__userNav = wrappedUserNav;
        }
        if (typeof window.addEventListener === 'function') {
          window.addEventListener('touchstart', clearPillarLock, { passive: true });
          window.addEventListener('wheel', clearPillarLock, { passive: true });
          window.addEventListener('keydown', function (e) {
            if (e && (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'PageDown' || e.key === 'PageUp' || e.key === 'Home' || e.key === 'End' || e.key === ' ')) {
              clearPillarLock();
            }
          }, { passive: true });
          document.addEventListener('click', function (e) {
            if (e && e.target && e.target.closest && e.target.closest('a[href^="#"]')) {
              clearPillarLock();
            }
          }, true);
        }

        function getPillarScrollOffset(navEl) {
          var topH = 0;
          try { topH = parseFloat(window.getComputedStyle(document.documentElement).getPropertyValue('--tabs-h')) || 0; } catch (_) {}
          var navH = (navEl && navEl.offsetHeight) || 42;
          return topH + navH + 8;
        }

        /* I-08: Isolate hidden .secnav-scroll from keyboard/SR focus on <=860px */
        function syncHiddenSecnavA11y() {
          var isMob = window.matchMedia ? window.matchMedia('(max-width: 860px)').matches : false;
          var scrollers = document.querySelectorAll('.secnav .secnav-scroll');
          for (var i = 0; i < scrollers.length; i++) {
            var sc = scrollers[i];
            if (isMob) {
              sc.setAttribute('aria-hidden', 'true');
              try { sc.inert = true; } catch (_) {}
            } else {
              sc.removeAttribute('aria-hidden');
              try { sc.inert = false; } catch (_) {}
            }
            var links = sc.querySelectorAll('a');
            for (var k = 0; k < links.length; k++) {
              if (isMob) { links[k].setAttribute('tabindex', '-1'); }
              else { links[k].removeAttribute('tabindex'); }
            }
          }
        }
        if (window.matchMedia) {
          var mobNavMq = window.matchMedia('(max-width: 860px)');
          if (mobNavMq.addEventListener) { mobNavMq.addEventListener('change', syncHiddenSecnavA11y); }
        }

        function setPillarActiveState(strip, activePid) {
          var btns = strip.querySelectorAll('.ed-pillar-btn');
          for (var b = 0; b < btns.length; b++) {
            var isAct = !!activePid && btns[b].getAttribute('data-pillar') === activePid;
            btns[b].classList.toggle('is-active', isAct);
            if (isAct) { btns[b].setAttribute('aria-current', 'location'); }
            else { btns[b].removeAttribute('aria-current'); }
          }
        }

        function wireMobilePillarNav(panel) {
          if (!panel || !panel.querySelector) { return; }
          var nav = panel.querySelector('.secnav');
          if (!nav || nav.querySelector('.ed-pillar-strip')) { return; }
          var strip = document.createElement('div');
          strip.className = 'ed-pillar-strip';
          strip.setAttribute('aria-label', '五大板块导航');
          var domSecs = panel.querySelectorAll('section.blk[id]');
          var secCount = domSecs.length;

          /* S-04: Resolve each pillar's FIRST target strictly in actual DOM order */
          var firstByPillar = {};
          for (var d = 0; d < domSecs.length; d++) {
            var dm = (domSecs[d].id || '').match(/-([a-z0-9]+)$/);
            var dPid = dm ? SUF_TO_PILLAR[dm[1]] : null;
            if (dPid && !firstByPillar[dPid]) {
              firstByPillar[dPid] = domSecs[d];
            }
          }

          for (var i = 0; i < ED_PILLARS.length; i++) {
            var p = ED_PILLARS[i];
            var target = firstByPillar[p.id] || null;
            if (!target) { continue; }
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'ed-pillar-btn' + (i === 0 ? ' is-active' : '');
            btn.setAttribute('data-pillar', p.id);
            if (i === 0) { btn.setAttribute('aria-current', 'location'); }
            var fullSp = document.createElement('span');
            fullSp.className = 'ed-pillar-full';
            fullSp.textContent = p.full;
            var shortSp = document.createElement('span');
            shortSp.className = 'ed-pillar-short';
            shortSp.textContent = p.short;
            btn.appendChild(fullSp);
            btn.appendChild(shortSp);
            btn.addEventListener('click', (function (sec, navEl, pillarId, targetPanel) {
              return function () {
                var curFocus = targetPanel.getAttribute('data-ed-focus') || 'all';
                if (curFocus !== 'all') {
                  /* Already in focus mode: switch focus cleanly to tapped pillar */
                  if (typeof window.__applyPillarFocus === 'function') {
                    window.__applyPillarFocus(targetPanel, pillarId, true);
                  }
                  setPillarActiveState(strip, pillarId);
                  return;
                }
                if (typeof window.__userNav === 'function') { window.__userNav(); }
                if (typeof window.__expandSectionIfFolded === 'function') { window.__expandSectionIfFolded(sec); }
                clearPillarLock();
                var seq = ++pillarNavSeq;
                pillarJumpLock = { pid: pillarId, seq: seq, holdUntilUserScroll: true };
                setPillarActiveState(strip, pillarId);
                var offset = getPillarScrollOffset(navEl);
                var targetTop = Math.max(0, Math.round(window.scrollY + sec.getBoundingClientRect().top - offset));
                var beh = window.__scrollBehavior ? window.__scrollBehavior() : 'smooth';
                if (window.scrollTo) {
                  window.scrollTo({ top: targetTop, behavior: beh });
                } else if (sec.scrollIntoView) {
                  sec.scrollIntoView({ behavior: beh, block: 'start' });
                }
                /* I-10: Move keyboard/SR focus to jumped section without visual jump */
                if (!sec.hasAttribute('tabindex')) { sec.setAttribute('tabindex', '-1'); }
                try { sec.focus({ preventScroll: true }); } catch (_) {}
                /* I-11: Keep URL anchor aligned with section without polluting Back stack */
                if (sec.id && window.history && typeof window.history.replaceState === 'function') {
                  try { window.history.replaceState(null, '', '#' + sec.id); } catch (_) {}
                }
                /* Arrival verification: if layout shifted mid-flight, snap cleanly once */
                pillarLockTimer = window.setTimeout(function () {
                  if (pillarNavSeq !== seq || !pillarJumpLock) { return; }
                  var curDelta = sec.getBoundingClientRect().top - getPillarScrollOffset(navEl);
                  if (Math.abs(curDelta) > 12 && window.scrollTo) {
                    var fixTop = Math.max(0, Math.round(window.scrollY + curDelta));
                    window.scrollTo({ top: fixTop, behavior: 'auto' });
                  }
                  setPillarActiveState(strip, pillarId);
                }, 520);
              };
            })(target, nav, p.id, panel));
            strip.appendChild(btn);
          }

          var tools = nav.querySelector('.secnav-tools');
          if (tools) {
            nav.insertBefore(strip, tools);
          }
          else { nav.appendChild(strip); }

          /* N-09: Dynamic section count & issue date on TOC button */
          var tocBtn = nav.querySelector('.toc-btn');
          if (tocBtn && secCount > 0 && !tocBtn.getAttribute('data-ed-count')) {
            tocBtn.setAttribute('data-ed-count', String(secCount));
            var dateNode = panel.querySelector('.issue-date');
            var datePrefix = dateNode ? dateNode.textContent.replace(/\s+/g, ' ').trim().split('·')[0].trim() + ' ' : '本期 ';
            tocBtn.setAttribute('aria-label', '展开' + datePrefix + secCount + ' 栏完整目录');
          }
          syncHiddenSecnavA11y();
        }

        function syncActivePillar(targetNav, activeLink) {
          if (pillarJumpLock && pillarJumpLock.holdUntilUserScroll) { return; }
          var navs = targetNav ? [targetNav] : document.querySelectorAll('.secnav');
          for (var i = 0; i < navs.length; i++) {
            var nav = navs[i];
            var strip = nav.querySelector('.ed-pillar-strip');
            if (!strip) { continue; }
            var activeA = activeLink || nav.querySelector('.secnav-scroll a.active');
            if (!activeA) {
              setPillarActiveState(strip, null); /* I-13: clear stale highlight */
              continue;
            }
            var href = activeA.getAttribute('href') || '';
            var m = href.match(/-([a-z0-9]+)$/);
            var pid = m ? SUF_TO_PILLAR[m[1]] : null;
            setPillarActiveState(strip, pid); /* I-09 + I-13 + I-27 */
          }
        }
        window.__syncActivePillar = syncActivePillar;

        function wireMobileEditionChrome() {
          if (typeof document.querySelector !== 'function') { return; }
          var mast = document.querySelector('.masthead');
          var mastRow = mast ? mast.querySelector('.mast-row') : null;
          var tabs = document.querySelector('.tabs');
          if (!mastRow || !tabs || mastRow.querySelector('.ed-mob-icons')) { return; }

          /* I-01: Keep --tabs-h synced if mobile masthead grows under font zoom */
          var syncMobHeaderH = function () {
            if (window.matchMedia && window.matchMedia('(max-width: 860px)').matches) {
              var h = Math.max(48, Math.ceil(mast.getBoundingClientRect().height || 48));
              document.documentElement.style.setProperty('--tabs-h', h + 'px');
            } else {
              document.documentElement.style.removeProperty('--tabs-h');
            }
          };
          syncMobHeaderH();
          if (typeof window.ResizeObserver === 'function') {
            var mastRo = new window.ResizeObserver(syncMobHeaderH);
            mastRo.observe(mast);
          }
          window.addEventListener('resize', syncMobHeaderH);

          /* I-14: Single-source view catalog derived directly from .tabs .tab-btn[id] */
          var VIEW_SUBS = {
            'tab-latest': '当期完整简报',
            'tab-breaking': '突发与追踪快报',
            'tab-weekly': '每周精选回顾',
            'tab-archive': '全部归档期次',
            'tab-collections': '金句 · 诗 · 开卷 · 好番',
            'tab-anime': '追番与动画记录',
            'tab-agent': 'AI 与工具手札',
            'tab-about': '关于本站与编辑部'
          };

          var ICON_MOON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';
          var ICON_SUN = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';

          var icons = document.createElement('div');
          icons.className = 'ed-mob-icons';

          var sBtn = document.createElement('button');
          sBtn.type = 'button';
          sBtn.id = 'ed-mob-search-toggle';
          sBtn.className = 'ed-mob-icon-btn';
          sBtn.setAttribute('aria-label', '打开站内搜索');
          sBtn.setAttribute('aria-expanded', 'false');
          sBtn.setAttribute('aria-controls', 'site-search-input');
          sBtn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>';

          var thBtn = document.createElement('button');
          thBtn.type = 'button';
          thBtn.id = 'ed-mob-theme-toggle';
          thBtn.className = 'ed-mob-icon-btn';
          var paintMobTheme = function () {
            var isDark = document.documentElement.classList.contains('dark');
            thBtn.innerHTML = isDark ? ICON_SUN : ICON_MOON;
            thBtn.setAttribute('aria-label', isDark ? '切换到浅色模式' : '切换到深色模式');
          };
          window.__syncMobThemeIcon = paintMobTheme;
          paintMobTheme();

          var mBtn = document.createElement('button');
          mBtn.type = 'button';
          mBtn.id = 'ed-mob-menu-toggle';
          mBtn.className = 'ed-mob-icon-btn ed-mob-cat-btn';
          mBtn.setAttribute('aria-label', '打开全站刊目');
          mBtn.setAttribute('aria-expanded', 'false');
          mBtn.setAttribute('aria-controls', 'ed-mob-catalog');
          var mLbl = document.createElement('span');
          mLbl.textContent = '刊目';
          mBtn.appendChild(mLbl);
          mBtn.insertAdjacentHTML('beforeend', '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>');

          /* S-07: Full WCAG modal catalog drawer + scrim (zero page reflow, pure DOM construction) */
          var scrim = document.createElement('div');
          scrim.id = 'ed-mob-scrim';
          scrim.className = 'ed-mob-scrim';
          scrim.hidden = true;

          var drawer = document.createElement('div');
          drawer.id = 'ed-mob-catalog';
          drawer.className = 'ed-mob-catalog';
          drawer.setAttribute('role', 'dialog');
          drawer.setAttribute('aria-modal', 'true');
          drawer.setAttribute('aria-labelledby', 'ed-cat-dialog-title');
          drawer.hidden = true;

          var head = document.createElement('div');
          head.className = 'ed-cat-head';
          var headMeta = document.createElement('div');
          headMeta.className = 'ed-cat-head-meta';
          var kicker = document.createElement('span');
          kicker.id = 'ed-cat-dialog-title';
          kicker.className = 'ed-cat-kicker';
          kicker.textContent = '全站刊目'; /* N-04: no redundant English */
          var dateEl = document.createElement('span');
          dateEl.className = 'ed-cat-date';
          headMeta.appendChild(kicker);
          headMeta.appendChild(dateEl);
          head.appendChild(headMeta);
          var closeBtn = document.createElement('button');
          closeBtn.type = 'button';
          closeBtn.className = 'ed-cat-close';
          closeBtn.setAttribute('aria-label', '关闭全站刊目');
          closeBtn.textContent = '×';
          head.appendChild(closeBtn);
          drawer.appendChild(head);

          var mkSpan = function (cls, txt, ariaHidden) {
            var sp = document.createElement('span');
            sp.className = cls;
            sp.textContent = txt;
            if (ariaHidden) { sp.setAttribute('aria-hidden', 'true'); }
            return sp;
          };

          /* Chapter 1: All site views cloned dynamically from .tabs .tab-btn[id] (I-14) */
          var secViews = document.createElement('div');
          secViews.className = 'ed-cat-group';
          var secViewsTitle = document.createElement('div');
          secViewsTitle.className = 'ed-cat-group-title';
          secViewsTitle.textContent = '壹 · 刊物视图';
          secViews.appendChild(secViewsTitle);
          var viewList = document.createElement('ul');
          viewList.className = 'ed-cat-list';
          var catRowBtns = [];

          var tabBtns = tabs.querySelectorAll('.tab-btn[id]');
          for (var vi = 0; vi < tabBtns.length; vi++) {
            var realTab = tabBtns[vi];
            var tabId = realTab.id;
            var numStr = (vi + 1 < 10 ? '0' : '') + (vi + 1);
            var subStr = VIEW_SUBS[tabId] || '';
            var li = document.createElement('li');
            var rb = document.createElement('button');
            rb.type = 'button';
            rb.className = 'ed-cat-row';
            rb.setAttribute('data-target-tab', tabId);
            rb.appendChild(mkSpan('ed-cat-num', numStr, false));
            rb.appendChild(mkSpan('ed-cat-name', realTab.textContent.replace(/\s+/g, ' ').trim(), false));
            if (subStr) {
              var subSp = mkSpan('ed-cat-sub', subStr, false);
              subSp.title = subStr;
              rb.appendChild(subSp);
            }
            rb.appendChild(mkSpan('ed-cat-arr', '›', true));
            rb.addEventListener('click', (function (tid) {
              return function () {
                closeMobDrawers(false);
                var t = document.getElementById(tid);
                if (t) { t.click(); }
              };
            })(tabId));
            catRowBtns.push(rb);
            li.appendChild(rb);
            viewList.appendChild(li);
          }
          secViews.appendChild(viewList);
          drawer.appendChild(secViews);

          /* Chapter 2: Special Issues directory cloned from #special-dropdown */
          var spItems = document.querySelectorAll('#special-dropdown a.special-item');
          var secSp = document.createElement('div');
          secSp.className = 'ed-cat-group';
          var secSpTitle = document.createElement('div');
          secSpTitle.className = 'ed-cat-group-title';
          secSpTitle.appendChild(mkSpan('', '贰 · 精选特刊', false));
          var spAllA = document.createElement('a');
          spAllA.className = 'ed-cat-all';
          spAllA.href = 'specials.html';
          spAllA.textContent = '特刊总览 ›';
          secSpTitle.appendChild(spAllA);
          secSp.appendChild(secSpTitle);
          var spList = document.createElement('ul');
          spList.className = 'ed-cat-list';
          for (var si = 0; si < spItems.length; si++) {
            var spHref = spItems[si].getAttribute('href') || 'specials.html';
            var spTitleEl = spItems[si].querySelector('.special-item-title');
            var spTagEl = spItems[si].querySelector('.special-tag');
            var spTitle = spTitleEl ? spTitleEl.textContent.trim() : spItems[si].textContent.trim();
            var spTag = spTagEl ? spTagEl.textContent.trim() : '特刊';
            var sli = document.createElement('li');
            var sa = document.createElement('a');
            sa.className = 'ed-cat-row ed-cat-row--link';
            sa.href = spHref;
            sa.title = spTitle;
            sa.appendChild(mkSpan('ed-cat-num', '特' + (si + 1), false));
            var spBody = document.createElement('span');
            spBody.className = 'ed-cat-sp-body';
            spBody.appendChild(mkSpan('ed-cat-name', spTitle, false));
            spBody.appendChild(mkSpan('ed-cat-sp-tag', spTag, false));
            sa.appendChild(spBody);
            sa.appendChild(mkSpan('ed-cat-arr', '↗', true));
            sli.appendChild(sa);
            spList.appendChild(sli);
          }
          secSp.appendChild(spList);
          drawer.appendChild(secSp);

          /* Chapter 3: Colophon & RSS with accurate cutoff wording (N-15) */
          var secNote = document.createElement('div');
          secNote.className = 'ed-cat-group ed-cat-group--foot';
          var updEl = document.getElementById('mast-upd');
          var updTxt = updEl ? updEl.textContent.trim() : '数据通常截至当日 11:00（北京时间），具体以当期标注为准';
          var colDet = document.createElement('details');
          colDet.className = 'ed-cat-colophon';
          var colSum = document.createElement('summary');
          colSum.textContent = '叁 · 五城说明与阅读指南';
          var colP = document.createElement('p');
          colP.textContent = '覆盖鞍山（我的故乡）、卡尔加里、沈阳、京都、海斯五城。正文带「（需翻墙）」为境外来源。' + updTxt + '。';
          var footLinks = document.createElement('div');
          footLinks.className = 'ed-cat-foot-links';
          var rssA = document.createElement('a');
          rssA.href = 'feed.xml';
          rssA.textContent = 'RSS 订阅';
          var spFootA = document.createElement('a');
          spFootA.href = 'specials.html';
          spFootA.textContent = '特刊专页';
          footLinks.appendChild(rssA);
          footLinks.appendChild(spFootA);
          colDet.appendChild(colSum);
          colDet.appendChild(colP);
          colDet.appendChild(footLinks);
          secNote.appendChild(colDet);
          drawer.appendChild(secNote);

          /* Chapter 4: Zero-Backend Lightweight Sync Code (YM1-...) */
          function toB64Url(str) {
            var bytes = encodeURIComponent(str).replace(/%([0-9A-F]{2})/g, function (_, p1) {
              return String.fromCharCode(parseInt(p1, 16));
            });
            return btoa(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
          }
          function fromB64Url(b64) {
            var s = String(b64 || '').replace(/-/g, '+').replace(/_/g, '/');
            while (s.length % 4) { s += '='; }
            var bin = atob(s);
            var out = '';
            for (var i = 0; i < bin.length; i++) {
              out += '%' + ('00' + bin.charCodeAt(i).toString(16)).slice(-2);
            }
            return decodeURIComponent(out);
          }
          function exportSyncCode() {
            var payload = { v: 1 };
            try {
              var th = localStorage.getItem('briefing-theme');
              if (th === 'dark' || th === 'light') { payload.t = th; }
              var hm = localStorage.getItem('bosen-wx-home');
              if (hm) { payload.h = hm; }
              var tcRaw = localStorage.getItem('bosen-tut-check-v1');
              if (tcRaw) {
                var tcObj = JSON.parse(tcRaw);
                var doneIdx = [];
                for (var k in tcObj) {
                  if (tcObj[k]) {
                    var km = /^tc-(\d+)$/.exec(k);
                    if (km) { doneIdx.push(parseInt(km[1], 10)); }
                  }
                }
                payload.c = doneIdx;
              }
              /* Keep the single most recent reading position */
              var posKeys = [];
              for (var li = 0; li < localStorage.length; li++) {
                var lk = localStorage.key(li);
                if (lk && lk.indexOf('bosen-read-pos:') === 0) { posKeys.push(lk); }
              }
              posKeys.sort(function (a, b) { var da = (a.match(/\d{4}-\d{2}-\d{2}/) || [''])[0], db = (b.match(/\d{4}-\d{2}-\d{2}/) || [''])[0]; return da < db ? -1 : (da > db ? 1 : (a < b ? -1 : 1)); });
              try { var rl = JSON.parse(localStorage.getItem('bosen-read-last') || 'null'); if (rl && rl.k) { payload.p = [rl.k, rl.s || '']; } } catch (_) {}
              if (!payload.p && posKeys.length) {
                var lastK = posKeys[posKeys.length - 1];
                payload.p = [lastK.slice('bosen-read-pos:'.length), localStorage.getItem(lastK) || ''];
              }
            } catch (_) { return null; }
            return 'YM1-' + toB64Url(JSON.stringify(payload));
          }
          function importSyncCode(raw) {
            var clean = String(raw || '').trim();
            if (clean.indexOf('YM1-') !== 0) { return { ok: false, msg: '格式不正确：同步码应以 YM1- 开头。' }; }
            var data = null;
            try { data = JSON.parse(fromB64Url(clean.slice(4))); } catch (_) { data = null; }
            if (!data || typeof data !== 'object' || data.v !== 1) { return { ok: false, msg: '同步码解析失败，请检查是否完整复制。' }; }
            var writes = []; var applied = []; var effects = []; var skipped = []; if ('t' in data && data.t !== 'dark' && data.t !== 'light') skipped.push('主题无效'); if ('h' in data && ['鞍山','卡尔加里','沈阳','京都','海斯'].indexOf(data.h) < 0) skipped.push('常驻城市无效'); if ('c' in data && !(Array.isArray(data.c) && data.c.every(function (v) { return Number.isInteger(v) && v >= 0 && v < 198; }))) skipped.push('教程进度无效'); if ('p' in data && !applied.length && writes.length === 0) {}
            if (data.t === 'dark' || data.t === 'light') { writes.push(['briefing-theme', data.t]); applied.push(data.t === 'dark' ? '深色主题' : '浅色主题'); effects.push(function () { document.documentElement.classList.toggle('dark', data.t === 'dark'); document.documentElement.classList.toggle('light', data.t !== 'dark'); paintMobTheme(); }); }
            if (['鞍山','卡尔加里','沈阳','京都','海斯'].indexOf(data.h) >= 0) { writes.push(['bosen-wx-home', data.h]); applied.push('常驻城市「' + data.h + '」'); effects.push(function () { home = data.h; markHome(home, document); syncWxBandHome(home); }); }
            if (Array.isArray(data.c) && data.c.every(function (v) { return Number.isInteger(v) && v >= 0 && v < 198; })) { var tcMap = {}; for (var ci = 0; ci < data.c.length; ci++) { tcMap['tc-' + data.c[ci]] = true; } writes.push(['bosen-tut-check-v1', JSON.stringify(tcMap)]); applied.push('教程进度 ' + Object.keys(tcMap).length + ' 项'); }
            if (Array.isArray(data.p) && data.p.length === 2 && typeof data.p[0] === 'string' && /^(view-|issue-)?(\d{4})[-年](\d{1,2})[-月](\d{1,2})日?$/.test(data.p[0]) && typeof data.p[1] === 'string' && /^[\w-]{1,80}$/.test(data.p[1])) {
              var pm = String(data.p[0]).match(/(\d{4})[-年](\d{1,2})[-月](\d{1,2})/); var pKey = pm[1] + '-' + ('0' + pm[2]).slice(-2) + '-' + ('0' + pm[3]).slice(-2);
              var pDate = new Date(pKey + 'T00:00:00Z'); var anchorOk = String(data.p[1]).indexOf('d' + pm[2].padStart(2,'0') + pm[3].padStart(2,'0') + '-') === 0;
              var latestOk = (function(){var b=document.querySelector('#view-latest .copy-link-btn[data-copy-date]');var ld=b?b.getAttribute('data-copy-date'):'';return !!ld && pKey <= ld;})();
              if (!isNaN(pDate.getTime()) && pDate.toISOString().slice(0,10) === pKey && anchorOk && pKey >= '2026-11-01' && latestOk) { writes.push(['bosen-read-pos:' + pKey, String(data.p[1])]); writes.push(['bosen-read-last', JSON.stringify({k:pKey,s:String(data.p[1]),t:Date.now()})]); applied.push('上次阅读位置'); }
            }
            if ('p' in data && applied.indexOf('上次阅读位置') < 0) skipped.push('阅读位置无效');
            if (!writes.length) { return { ok: false, msg: '同步码中无可同步的有效项' + (skipped.length ? '（已跳过：' + skipped.join('、') + '）' : '') + '。' }; }
            var snapshot = [];
            try { for (var wi = 0; wi < writes.length; wi++) { snapshot.push(localStorage.getItem(writes[wi][0])); } } catch (_) { return { ok: false, msg: '同步码有效，但未能保存到本机（存储不可用）。' }; }
            try { for (var wj = 0; wj < writes.length; wj++) { localStorage.setItem(writes[wj][0], writes[wj][1]); } }
            catch (_) { var rbFail = false; for (var wk = writes.length - 1; wk >= 0; wk--) { try { if (snapshot[wk] === null) { localStorage.removeItem(writes[wk][0]); } else { localStorage.setItem(writes[wk][0], snapshot[wk]); } } catch (_) { rbFail = true; } } return { ok: false, msg: rbFail ? '保存失败，部分数据未能恢复。' : '保存失败，已恢复原数据。' }; }
            for (var ei = 0; ei < effects.length; ei++) { effects[ei](); }
            return { ok: true, msg: '已同步：' + applied.join(' · ') + (skipped.length ? '；已跳过：' + skipped.join('、') : '') };
          }
          function buildSyncPanelEl() {
            var det = document.createElement('details');
            det.className = 'ed-sync-panel';
            var sum = document.createElement('summary');
            sum.textContent = '肆 · 跨设备轻量同步（零账号）';
            var body = document.createElement('div');
            body.className = 'ed-sync-body';
            body.innerHTML =
              '<p class="ed-sync-desc">纯本地编码，不上传任何服务器。可同步深浅主题、常驻城市、阅读位置与教程勾选进度。</p>' +
              '<div class="ed-sync-row">' +
                '<button type="button" class="ed-sync-btn ed-sync-export">生成并复制同步码</button>' +
              '</div>' +
              '<input type="text" class="ed-sync-code-out" readonly aria-label="当前设备同步码" placeholder="点击上方按钮生成 YM1-... 同步码" />' +
              '<div class="ed-sync-row">' +
                '<input type="text" class="ed-sync-code-in" aria-label="粘贴其他设备的同步码" placeholder="粘贴 YM1-... 同步码" />' +
                '<button type="button" class="ed-sync-btn ed-sync-import">应用</button>' +
              '</div>' +
              '<div class="ed-sync-status" aria-live="polite"></div>';
            var outInp = body.querySelector('.ed-sync-code-out');
            var inInp = body.querySelector('.ed-sync-code-in');
            var statEl = body.querySelector('.ed-sync-status');
            body.querySelector('.ed-sync-export').addEventListener('click', function () {
              var code = exportSyncCode();
              if (!code) { statEl.textContent = '读取本机数据失败，未生成同步码。'; statEl.className = 'ed-sync-status is-err'; return; }
              outInp.value = code;
              outInp.select();
              var done = function () { statEl.textContent = '已生成并复制同步码（' + code.length + ' 字符）'; statEl.className = 'ed-sync-status is-ok'; };
              var copyFail = function () { statEl.textContent = '已生成同步码，自动复制失败，请手动复制上方同步码。'; statEl.className = 'ed-sync-status is-err'; };
              if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(code).then(done, copyFail);
              } else { copyFail(); }
            });
            body.querySelector('.ed-sync-import').addEventListener('click', function () {
              var res = importSyncCode(inInp.value);
              if (res.ok) { window.dispatchEvent(new CustomEvent('bosen-sync-imported')); }
              statEl.textContent = res.msg;
              statEl.className = 'ed-sync-status ' + (res.ok ? 'is-ok' : 'is-err');
            });
            det.appendChild(sum);
            det.appendChild(body);
            return det;
          }
          window.__bosenSyncCode = { exportCode: exportSyncCode, importCode: importSyncCode, buildUI: buildSyncPanelEl };
          var secSync = document.createElement('div');
          secSync.className = 'ed-cat-group ed-cat-group--foot';
          secSync.appendChild(buildSyncPanelEl());
          drawer.appendChild(secSync);

          document.body.appendChild(scrim);
          document.body.appendChild(drawer);

          /* I-15: Distinguish current reading issue vs latest issue in catalog header */
          var syncCatalogHeaderDate = function () {
            var mastSub = document.getElementById('mast-sub');
            var latestTxt = mastSub ? mastSub.textContent.replace(/\s+/g, ' ').trim() : '雨梦 · 朝间读物';
            var activeHist = document.querySelector('.issue-panel:not([hidden]) .issue-date');
            var txt = activeHist
              ? ('当前阅读：' + activeHist.textContent.replace(/\s+/g, ' ').trim().split('·')[0].trim() + ' · ' + latestTxt)
              : latestTxt;
            dateEl.textContent = txt;
            dateEl.title = txt;
          };

          /* S-07 + I-23: Isolate ALL document.body direct children (save/restore original aria-hidden & inert) + focus trap */
          var savedBgState = [];
          var setBgIsolated = function (isolated, activeEl) {
            if (isolated) {
              if (savedBgState.length) { return; }
              var kids = document.body ? document.body.children : [];
              for (var ti = 0; ti < kids.length; ti++) {
                var el = kids[ti];
                if (!el || el === scrim || el === drawer || el === activeEl) { continue; }
                savedBgState.push({
                  el: el,
                  hadAria: el.hasAttribute('aria-hidden'),
                  ariaVal: el.getAttribute('aria-hidden'),
                  inertVal: !!el.inert
                });
                el.setAttribute('aria-hidden', 'true');
                try { el.inert = true; } catch (_) {}
              }
            } else {
              for (var ri = 0; ri < savedBgState.length; ri++) {
                var rec = savedBgState[ri];
                if (rec.hadAria) { rec.el.setAttribute('aria-hidden', rec.ariaVal); }
                else { rec.el.removeAttribute('aria-hidden'); }
                try { rec.el.inert = rec.inertVal; } catch (_) {}
              }
              savedBgState = [];
            }
          };

          var isFocusableCandidate = function (node, rootEl) {
            if (!node || node.offsetParent === null) { return false; }
            var cur = node;
            while (cur && cur !== rootEl) {
              if (cur.hidden || cur.inert || cur.getAttribute('aria-hidden') === 'true') { return false; }
              if (cur.parentNode && cur.parentNode.tagName === 'DETAILS' && !cur.parentNode.open && cur.tagName !== 'SUMMARY') {
                return false;
              }
              cur = cur.parentNode;
            }
            return true;
          };

          var trapFocusIn = function (container, e) {
            if (e.key !== 'Tab') { return; }
            var nodes = container.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), summary, [tabindex]:not([tabindex="-1"])');
            var visible = [];
            for (var i = 0; i < nodes.length; i++) {
              if (isFocusableCandidate(nodes[i], container)) { visible.push(nodes[i]); }
            }
            if (!visible.length) { return; }
            var first = visible[0];
            var last = visible[visible.length - 1];
            if (e.shiftKey && document.activeElement === first) {
              e.preventDefault();
              last.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
              e.preventDefault();
              first.focus();
            }
          };

          var lastTrigger = null;
          var syncCatalogActive = function () {
            syncCatalogHeaderDate();
            var anySelected = false;
            for (var ci = 0; ci < catRowBtns.length; ci++) {
              var tid = catRowBtns[ci].getAttribute('data-target-tab');
              var realT = document.getElementById(tid);
              var sel = !!(realT && realT.getAttribute('aria-selected') === 'true');
              if (sel) { anySelected = true; }
              catRowBtns[ci].classList.toggle('is-active', sel);
              if (sel) { catRowBtns[ci].setAttribute('aria-current', 'page'); }
              else { catRowBtns[ci].removeAttribute('aria-current'); }
            }
            if (!anySelected) {
              for (var cj = 0; cj < catRowBtns.length; cj++) {
                if (catRowBtns[cj].getAttribute('data-target-tab') === 'tab-archive') {
                  catRowBtns[cj].classList.add('is-active');
                  catRowBtns[cj].setAttribute('aria-current', 'page');
                }
              }
            }
          };

          var closeMobDrawers = function (restoreFocus) {
            var wasOpen = !drawer.hidden || tabs.classList.contains('mob-search-open');
            tabs.classList.remove('mob-search-open');
            tabs.removeAttribute('role');
            tabs.removeAttribute('aria-modal');
            drawer.hidden = true;
            scrim.hidden = true;
            document.body.classList.remove('ed-mob-lock');
            setBgIsolated(false);
            sBtn.setAttribute('aria-expanded', 'false');
            mBtn.setAttribute('aria-expanded', 'false');
            if (restoreFocus && wasOpen && lastTrigger && typeof lastTrigger.focus === 'function') {
              lastTrigger.focus();
            }
            if (wasOpen) { lastTrigger = null; }
          };

          sBtn.addEventListener('click', function () {
            var open = !tabs.classList.contains('mob-search-open');
            closeMobDrawers(false);
            if (open) {
              lastTrigger = sBtn;
              tabs.classList.add('mob-search-open');
              tabs.setAttribute('role', 'dialog');
              tabs.setAttribute('aria-modal', 'true');
              tabs.setAttribute('aria-label', '站内搜索');
              scrim.hidden = false;
              document.body.classList.add('ed-mob-lock'); /* I-23: isolate background scroll */
              setBgIsolated(true, tabs);
              sBtn.setAttribute('aria-expanded', 'true');
              var inp = document.getElementById('site-search-input');
              if (inp && inp.focus) { inp.focus(); }
            }
          });
          thBtn.addEventListener('click', function () {
            var g = document.getElementById('global-theme-toggle');
            if (g) { g.click(); }
            paintMobTheme();
          });
          mBtn.addEventListener('click', function () {
            var open = drawer.hidden;
            closeMobDrawers(false);
            if (open) {
              lastTrigger = mBtn;
              syncCatalogActive();
              drawer.hidden = false;
              scrim.hidden = false;
              document.body.classList.add('ed-mob-lock');
              setBgIsolated(true, drawer);
              mBtn.setAttribute('aria-expanded', 'true');
              if (closeBtn && closeBtn.focus) { closeBtn.focus(); } /* S-07: move focus into modal */
            }
          });
          closeBtn.addEventListener('click', function () { closeMobDrawers(true); });
          scrim.addEventListener('click', function () { closeMobDrawers(true); });
          /* I-22: Only auto-close floating search overlay when clicking an actual navigable result */
          var searchPanelEl = document.getElementById('site-search-panel');
          if (searchPanelEl) {
            searchPanelEl.addEventListener('click', function (e) {
              if (tabs.classList.contains('mob-search-open') &&
                  e.target && e.target.closest &&
                  e.target.closest('a.search-result, button.search-result, .sr-item a, [data-search-nav]')) {
                closeMobDrawers(false);
              }
            });
          }
          document.addEventListener('keydown', function (e) {
            if (!drawer.hidden) {
              if (e.key === 'Escape') { closeMobDrawers(true); return; }
              trapFocusIn(drawer, e);
            } else if (tabs.classList.contains('mob-search-open')) {
              if (e.key === 'Escape') { closeMobDrawers(true); return; }
              trapFocusIn(tabs, e);
            }
          });
          if (window.matchMedia) {
            var deskMq = window.matchMedia('(min-width: 861px)');
            var onDesk = function () { if (deskMq.matches) { closeMobDrawers(false); } };
            if (deskMq.addEventListener) { deskMq.addEventListener('change', onDesk); }
          }

          icons.appendChild(sBtn);
          icons.appendChild(thBtn);
          icons.appendChild(mBtn);
          mastRow.appendChild(icons);
        }

        /* =================================================================
           MUJI 93-Point Full-Site Architecture Engine
           1. Pillar Focus Mode (全部 | 五城 | 世声 | 起居 | 开卷 | 星影)
           2. Non-Destructive Structural Enhancement (Financial SVG Micro-Viz + Broadsheet Lead)
           3. Reading Continuity (per-issue localStorage resume + 2px top progress bar)
           4. Desktop 3-Zone Broadsheet Margin Rail (>=1400px)
           5. Unified MUJI Command Palette (Cmd/Ctrl+K) with Facet Filters
           Zero content mutation; full WCAG/S-07 modal isolation; safe in headless tests.
           ================================================================= */
        var activeFocusByPanel = {};
        var syncMarginRailFn = null;

        function getPanelIssueKey(panel) {
          if (!panel) { return ''; }
          var idm = String(panel.id || '').match(/(\d{4})-(\d{2})-(\d{2})/);
          if (idm) { return idm[1] + '-' + idm[2] + '-' + idm[3]; }
          var dEl = panel.querySelector('.issue-date');
          if (dEl) {
            var m = (dEl.textContent || '').match(/(\d{4})[-年](\d{1,2})[-月](\d{1,2})/);
            if (m) { return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2); }
          }
          return '';
        }

        function getSectionPillarId(sec) {
          if (!sec || !sec.id) { return null; }
          var m = sec.id.match(/-([a-z0-9]+)$/);
          return m ? (SUF_TO_PILLAR[m[1]] || null) : null;
        }

        var FOLD_A_SET = { cities: true, news_market: true, life: true };
        var FOLD_B_SET = { study: true, astro_art: true };

        function matchesFocusTarget(secPid, focusId) {
          if (!focusId || focusId === 'all') { return true; }
          if (focusId === 'fold-a') { return !!FOLD_A_SET[secPid]; }
          if (focusId === 'fold-b') { return !!FOLD_B_SET[secPid]; }
          return secPid === focusId;
        }

        function applyPillarFocus(panel, pid, scrollToFirst) {
          if (!panel || !panel.querySelectorAll) { return; }
          var key = panel.id || 'view-latest';
          var nextPid = (!pid || pid === 'all') ? 'all' : pid;
          activeFocusByPanel[key] = nextPid;
          panel.setAttribute('data-ed-focus', nextPid);

          var secs = panel.querySelectorAll('section.blk[id]');
          var firstShown = null;
          for (var i = 0; i < secs.length; i++) {
            var sec = secs[i];
            var secPid = getSectionPillarId(sec);
            var show = matchesFocusTarget(secPid, nextPid);
            sec.classList.toggle('ed-focus-hidden', !show);
            if (show) {
              sec.removeAttribute('aria-hidden');
              if (!firstShown) { firstShown = sec; }
            } else {
              sec.setAttribute('aria-hidden', 'true');
            }
          }

          /* Sync chapter dividers (.cat-head) so only active pillar/fold dividers remain visible */
          var cats = panel.querySelectorAll('.cat-head');
          for (var c = 0; c < cats.length; c++) {
            if (nextPid === 'all') {
              cats[c].classList.remove('ed-focus-hidden');
              cats[c].removeAttribute('aria-hidden');
              continue;
            }
            var sib = cats[c].nextElementSibling;
            var hasVisible = false;
            while (sib && !(sib.classList && sib.classList.contains('cat-head'))) {
              if (sib.tagName === 'SECTION' && sib.classList && sib.classList.contains('blk') && !sib.classList.contains('ed-focus-hidden')) {
                hasVisible = true;
                break;
              }
              sib = sib.nextElementSibling;
            }
            cats[c].classList.toggle('ed-focus-hidden', !hasVisible);
            if (hasVisible) { cats[c].removeAttribute('aria-hidden'); }
            else { cats[c].setAttribute('aria-hidden', 'true'); }
          }

          /* Update A/B fold switcher & turn-page card */
          var foldBar = panel.querySelector('.ed-fold-switch');
          if (foldBar) {
            var fBtns = foldBar.querySelectorAll('.ed-fold-btn');
            for (var fb = 0; fb < fBtns.length; fb++) {
              var fAct = fBtns[fb].getAttribute('data-fold') === nextPid;
              fBtns[fb].classList.toggle('is-active', fAct);
              fBtns[fb].setAttribute('aria-pressed', fAct ? 'true' : 'false');
            }
          }
          var turnCard = panel.querySelector('.ed-fold-turn');
          if (turnCard) {
            if (nextPid === 'fold-a' || nextPid === 'fold-b') {
              turnCard.hidden = false;
              var tMsg = turnCard.querySelector('.ed-fold-turn-msg');
              var tNext = turnCard.querySelector('.ed-fold-turn-next');
              if (nextPid === 'fold-a') {
                if (tMsg) { tMsg.textContent = 'A 叠 · 晨间主刊（五城 / 世声 / 起居）已阅完'; }
                if (tNext) { tNext.textContent = '翻至 B 叠 · 午后副刊 →'; tNext.setAttribute('data-next-fold', 'fold-b'); }
              } else {
                if (tMsg) { tMsg.textContent = 'B 叠 · 午后副刊（开卷 / 星影）已阅完'; }
                if (tNext) { tNext.textContent = '← 回到 A 叠 · 晨间主刊'; tNext.setAttribute('data-next-fold', 'fold-a'); }
              }
            } else {
              turnCard.hidden = true;
            }
          }

          /* Update focus bar buttons & mobile 1-tap focus button inside panel */
          var bar = panel.querySelector('.ed-focus-bar');
          if (bar) {
            var btns = bar.querySelectorAll('.ed-focus-btn');
            for (var b = 0; b < btns.length; b++) {
              var isAct = btns[b].getAttribute('data-focus') === nextPid;
              btns[b].classList.toggle('is-active', isAct);
              btns[b].setAttribute('aria-pressed', isAct ? 'true' : 'false');
            }
          }
          if (typeof syncMarginRailFn === 'function') { syncMarginRailFn(); }
          if (typeof window.refreshSecnavSpy === 'function') { window.refreshSecnavSpy(); }

          if (scrollToFirst && nextPid !== 'all' && firstShown) {
            var topH = 0;
            try { topH = parseFloat(window.getComputedStyle(document.documentElement).getPropertyValue('--tabs-h')) || 0; } catch (_) {}
            var navEl = panel.querySelector('.secnav');
            var navH = (navEl && navEl.offsetParent !== null && navEl.offsetHeight) ? navEl.offsetHeight : 0;
            var y = Math.max(0, Math.round(window.scrollY + firstShown.getBoundingClientRect().top - (topH + navH + 16)));
            if (window.scrollTo) {
              window.scrollTo({ top: y, behavior: (window.__scrollBehavior ? window.__scrollBehavior() : 'smooth') });
            }
          }
        }

        function clearAllPillarFocus() {
          var panels = document.querySelectorAll('.issue-panel[data-ed-focus], #view-latest[data-ed-focus]');
          for (var i = 0; i < panels.length; i++) {
            if (panels[i].getAttribute('data-ed-focus') && panels[i].getAttribute('data-ed-focus') !== 'all') {
              applyPillarFocus(panels[i], 'all', false);
            }
          }
        }
        window.__clearPillarFocus = clearAllPillarFocus;
        window.__applyPillarFocus = applyPillarFocus;

        /* Native TOC/hash anchors do not call __userNav; reveal target before jump. */
        document.addEventListener('click', function (e) {
          var a = e.target && e.target.closest ? e.target.closest('a[href^="#"]') : null;
          if (!a) { return; }
          var id = decodeURIComponent((a.getAttribute('href') || '').slice(1));
          var sec = id && document.getElementById(id);
          if (!sec || !sec.classList || !sec.classList.contains('ed-focus-hidden')) { return; }
          var panel = sec.closest ? sec.closest('.issue-panel, #view-latest') : null;
          var pid = getSectionPillarId(sec);
          if (panel && pid) { applyPillarFocus(panel, pid, false); }
          else { clearAllPillarFocus(); }
        }, true);

        /* Ensure cross-navigation or hash jumps never land on a focus-hidden section */
        if (typeof window.__userNav === 'function' && !window.__userNav._focusWrapped) {
          var prevUserNav = window.__userNav;
          var focusWrappedNav = function () {
            clearAllPillarFocus();
            return prevUserNav.apply(this, arguments);
          };
          focusWrappedNav._focusWrapped = true;
          focusWrappedNav._pillarWrapped = true;
          window.__userNav = focusWrappedNav;
        }

        function wirePillarFocusBar(panel) {
          if (!panel || !panel.querySelector || panel.querySelector('.ed-focus-bar')) { return; }
          var secs = panel.querySelectorAll('section.blk[id]');
          if (secs.length < 4) { return; }

          var counts = { all: secs.length, 'fold-a': 0, 'fold-b': 0 };
          for (var i = 0; i < secs.length; i++) {
            var pid = getSectionPillarId(secs[i]);
            if (pid) {
              counts[pid] = (counts[pid] || 0) + 1;
              if (FOLD_A_SET[pid]) { counts['fold-a']++; }
              if (FOLD_B_SET[pid]) { counts['fold-b']++; }
            }
          }

          /* A/B Fold Newspaper Switcher (全刊 | A 叠 · 晨间主刊 | B 叠 · 午后副刊) */
          if (!panel.querySelector('.ed-fold-switch') && counts['fold-a'] > 0 && counts['fold-b'] > 0) {
            var foldSw = document.createElement('div');
            foldSw.className = 'ed-fold-switch';
            foldSw.setAttribute('role', 'group');
            foldSw.setAttribute('aria-label', '主副刊分叠阅读');
            var foldDefs = [
              { id: 'all', label: '全刊', sub: counts.all + '栏' },
              { id: 'fold-a', label: 'A 叠 · 晨间主刊', sub: '五城·世声·起居' },
              { id: 'fold-b', label: 'B 叠 · 午后副刊', sub: '开卷·星影' }
            ];
            for (var fd = 0; fd < foldDefs.length; fd++) {
              var fBtn = document.createElement('button');
              fBtn.type = 'button';
              fBtn.className = 'ed-fold-btn' + (foldDefs[fd].id === 'all' ? ' is-active' : '');
              fBtn.setAttribute('data-fold', foldDefs[fd].id);
              fBtn.setAttribute('aria-pressed', foldDefs[fd].id === 'all' ? 'true' : 'false');
              fBtn.innerHTML = '<span class="ed-fold-name">' + foldDefs[fd].label + '</span><span class="ed-fold-sub">' + foldDefs[fd].sub + '</span>';
              fBtn.addEventListener('click', (function (targetPanel, fid) {
                return function () {
                  applyPillarFocus(targetPanel, fid, fid !== 'all');
                };
              })(panel, foldDefs[fd].id));
              foldSw.appendChild(fBtn);
            }
            var fpAnchor = panel.querySelector('.fp-grid');
            if (fpAnchor && fpAnchor.parentNode) {
              fpAnchor.parentNode.insertBefore(foldSw, fpAnchor.nextSibling);
            }

            /* Editorial Turn-Page Card at bottom of panel when in A/B fold mode */
            if (!panel.querySelector('.ed-fold-turn')) {
              var turnEl = document.createElement('div');
              turnEl.className = 'ed-fold-turn';
              turnEl.hidden = true;
              turnEl.innerHTML =
                '<span class="ed-fold-turn-msg"></span>' +
                '<div class="ed-fold-turn-actions">' +
                  '<button type="button" class="ed-fold-turn-next" data-next-fold="fold-b">翻至 B 叠 · 午后副刊 →</button>' +
                  '<button type="button" class="ed-fold-turn-all">查看全刊</button>' +
                '</div>';
              turnEl.querySelector('.ed-fold-turn-next').addEventListener('click', function () {
                var nf = this.getAttribute('data-next-fold') || 'fold-b';
                applyPillarFocus(panel, nf, true);
              });
              turnEl.querySelector('.ed-fold-turn-all').addEventListener('click', function () {
                applyPillarFocus(panel, 'all', false);
              });
              var lastSec = secs[secs.length - 1];
              if (lastSec && lastSec.parentNode) {
                lastSec.parentNode.insertBefore(turnEl, lastSec.nextSibling);
              }
            }
          }

          var bar = document.createElement('div');
          bar.className = 'ed-focus-bar';
          bar.setAttribute('role', 'group');
          bar.setAttribute('aria-label', '板块聚焦阅读');

          var lbl = document.createElement('span');
          lbl.className = 'ed-focus-label';
          lbl.textContent = '聚焦';
          bar.appendChild(lbl);

          var items = [{ id: 'all', label: '全部', count: counts.all }];
          for (var p = 0; p < ED_PILLARS.length; p++) {
            var c = counts[ED_PILLARS[p].id] || 0;
            if (c > 0) {
              items.push({ id: ED_PILLARS[p].id, label: ED_PILLARS[p].short, full: ED_PILLARS[p].full, count: c });
            }
          }

          var track = document.createElement('div');
          track.className = 'ed-focus-track';
          for (var k = 0; k < items.length; k++) {
            var it = items[k];
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'ed-focus-btn' + (it.id === 'all' ? ' is-active' : '');
            btn.setAttribute('data-focus', it.id);
            btn.setAttribute('aria-pressed', it.id === 'all' ? 'true' : 'false');
            if (it.full) { btn.title = '只看「' + it.full + '」（' + it.count + ' 栏）'; }
            var nameSp = document.createElement('span');
            nameSp.textContent = it.label;
            var cntSp = document.createElement('span');
            cntSp.className = 'ed-focus-cnt';
            cntSp.textContent = String(it.count);
            btn.appendChild(nameSp);
            btn.appendChild(cntSp);
            btn.addEventListener('click', (function (targetPanel, targetId) {
              return function () {
                var cur = targetPanel.getAttribute('data-ed-focus') || 'all';
                var next = (cur === targetId && targetId !== 'all') ? 'all' : targetId;
                applyPillarFocus(targetPanel, next, next !== 'all');
              };
            })(panel, it.id));
            track.appendChild(btn);
          }
          bar.appendChild(track);

          var anchorAfter = panel.querySelector('.ed-fold-switch') || panel.querySelector('.fp-grid');
          if (anchorAfter && anchorAfter.parentNode) {
            anchorAfter.parentNode.insertBefore(bar, anchorAfter.nextSibling);
          } else {
            var firstCat = panel.querySelector('.cat-head, section.blk');
            if (firstCat && firstCat.parentNode) {
              firstCat.parentNode.insertBefore(bar, firstCat);
            }
          }
        }

        /* Non-Destructive Structural Enhancement: Tufte Inline SVG Financial Micro-Bars + Broadsheet Lead */
        function enhanceEditorialStructure(panel) {
          if (!panel || !panel.querySelectorAll) { return; }

          /* 1. Financial ledger cards (.fin-chg) & tables (.fin table): inline SVG magnitude bar */
          function parseSignedPct(raw) {
            var txt = String(raw || '').replace(/\s+/g, '').trim();
            if (!txt) { return null; }
            var m = txt.match(/([+\-\u2212])(\d+(?:\.\d+)?)%/);
            if (m) {
              var v = parseFloat(m[2]);
              return isFinite(v) ? (m[1] === '+' ? v : -v) : null;
            }
            var cn = txt.match(/(涨|升|上行|跌|降|下行)(\d+(?:\.\d+)?)%/);
            if (cn) {
              var v2 = parseFloat(cn[2]);
              if (!isFinite(v2)) { return null; }
              return /涨|升|上行/.test(cn[1]) ? v2 : -v2;
            }
            return null;
          }
          function appendSpark(el, val, scaleMax) {
            var ratio = Math.min(1, Math.abs(val) / scaleMax);
            var barW = Math.max(2, Math.round(ratio * 26));
            var dirClass = val > 0 ? 'is-up' : (val < 0 ? 'is-down' : 'is-flat');
            var wrapSp = document.createElement('span');
            wrapSp.className = 'ed-fin-spark-wrap';
            wrapSp.setAttribute('aria-hidden', 'true');
            wrapSp.innerHTML =
              '<svg class="ed-fin-spark ' + dirClass + '" width="28" height="8" viewBox="0 0 28 8" aria-hidden="true" focusable="false">' +
                '<rect x="0" y="3" width="28" height="2" class="ed-fin-spark-track"></rect>' +
                '<rect x="0" y="2" width="' + barW + '" height="4" rx="1" class="ed-fin-spark-fill"></rect>' +
              '</svg>';
            el.classList.add('ed-has-spark');
            el.appendChild(wrapSp);
          }

          var finCards = panel.querySelectorAll('.fin');
          for (var fc = 0; fc < finCards.length; fc++) {
            var card = finCards[fc];
            if (card.getAttribute('data-ed-spark') === '1') { continue; }
            card.setAttribute('data-ed-spark', '1');
            var targets = card.querySelectorAll('.fin-chg, tbody td');
            var parsed = [];
            var maxAbs = 0;
            for (var c = 0; c < targets.length; c++) {
              var val = parseSignedPct(targets[c].textContent);
              if (val === null) { continue; }
              var absV = Math.abs(val);
              if (absV > maxAbs) { maxAbs = absV; }
              parsed.push({ cell: targets[c], val: val });
            }
            if (parsed.length && maxAbs > 0) {
              var scaleMax = Math.max(maxAbs, 1.5);
              for (var p = 0; p < parsed.length; p++) {
                appendSpark(parsed[p].cell, parsed[p].val, scaleMax);
              }
            }
          }

          /* 2. Broadsheet lead-story hierarchy (first li in news-col / hl gets lead emphasis) */
          var newsLists = panel.querySelectorAll('section.blk.lang-broadsheet .news-col ul, section.blk.lang-broadsheet .hl ul');
          for (var nl = 0; nl < newsLists.length; nl++) {
            var firstLi = newsLists[nl].querySelector('li');
            if (firstLi) { firstLi.classList.add('ed-lead-item'); }
          }
        }

        /* Reading Continuity: whisper-quiet Resume Pill per issue via localStorage */
        function wireReadingContinuity(panel) {
          if (!panel || !panel.querySelector || panel.querySelector('.ed-resume-pill')) { return; }
          var issueKey = getPanelIssueKey(panel);
          if (!issueKey) { return; }
          var candidates = [];
          try {
            var stdVal = localStorage.getItem('bosen-read-pos:' + issueKey);
            if (stdVal) { candidates.push(stdVal); }
            var legacyKeys = ['view-' + issueKey, 'issue-' + issueKey, 'issue-' + issueKey.replace(/-(\d{2})-(\d{2})$/, '年$1月$2')];
            for (var lk = 0; lk < legacyKeys.length; lk++) { var lv = localStorage.getItem('bosen-read-pos:' + legacyKeys[lk]); if (lv) { candidates.push(lv); } }
          } catch (_) {}
          var saved = null; var target = null;
          for (var ci2 = 0; ci2 < candidates.length; ci2++) { var ct = document.getElementById(candidates[ci2]); if (ct && panel.contains(ct)) { saved = candidates[ci2]; target = ct; break; } }
          try {
            if (saved) { localStorage.setItem('bosen-read-pos:' + issueKey, saved); for (var li = 0; li < legacyKeys.length; li++) { localStorage.removeItem('bosen-read-pos:' + legacyKeys[li]); } } else { localStorage.removeItem('bosen-read-pos:' + issueKey); for (var li2 = 0; li2 < legacyKeys.length; li2++) { localStorage.removeItem('bosen-read-pos:' + legacyKeys[li2]); } }
            var rlM = JSON.parse(localStorage.getItem('bosen-read-last') || 'null');
            if (rlM && rlM.k) {
              var rm = String(rlM.k).match(/(\d{4})[-年](\d{1,2})[-月](\d{1,2})/);
              var rk = rm ? rm[1] + '-' + ('0' + rm[2]).slice(-2) + '-' + ('0' + rm[3]).slice(-2) : '';
              if (rk === issueKey) {
                if (saved && rlM.s === saved) { rlM.k = issueKey; localStorage.setItem('bosen-read-last', JSON.stringify(rlM)); }
                else { localStorage.removeItem('bosen-read-last'); }
              }
            }
          } catch (_) {}
          if (!saved || !target) { return; }
          var secs = panel.querySelectorAll('section.blk[id]');
          var idx = -1;
          for (var i = 0; i < secs.length; i++) {
            if (secs[i] === target) { idx = i; break; }
          }
          if (idx < 2) { return; } /* Only offer resume if reader was past section 02 */
          var h2 = target.querySelector('.blk-head h2, h2');
          var secTitle = h2 ? h2.textContent.replace(/\s+/g, ' ').trim() : '上次位置';
          if (secTitle.length > 18) { secTitle = secTitle.slice(0, 18) + '…'; }

          var pill = document.createElement('div');
          pill.className = 'ed-resume-pill';
          var goBtn = document.createElement('button');
          goBtn.type = 'button';
          goBtn.className = 'ed-resume-go';
          goBtn.innerHTML = '<span class="ed-resume-dot" aria-hidden="true"></span><span>上次读到「</span><strong></strong><span>」 · 继续阅读 ›</span>';
          goBtn.querySelector('strong').textContent = secTitle;
          goBtn.addEventListener('click', function () {
            clearAllPillarFocus();
            if (typeof window.__expandSectionIfFolded === 'function') { window.__expandSectionIfFolded(target); }
            var topH = 0;
            try { topH = parseFloat(window.getComputedStyle(document.documentElement).getPropertyValue('--tabs-h')) || 0; } catch (_) {}
            var y = Math.max(0, Math.round(window.scrollY + target.getBoundingClientRect().top - (topH + 54)));
            if (window.scrollTo) {
              window.scrollTo({ top: y, behavior: (window.__scrollBehavior ? window.__scrollBehavior() : 'smooth') });
            }
            pill.hidden = true;
            if (!target.hasAttribute('tabindex')) { target.setAttribute('tabindex', '-1'); }
            try { target.focus({ preventScroll: true }); } catch (_) {}
          });
          var dismiss = document.createElement('button');
          dismiss.type = 'button';
          dismiss.className = 'ed-resume-dismiss';
          dismiss.setAttribute('aria-label', '关闭续读提示');
          dismiss.textContent = '×';
          dismiss.addEventListener('click', function () {
            pill.hidden = true;
            var fbs = document.querySelectorAll('.ed-mob-search-toggle, #special-link');
            for (var fbi = 0; fbi < fbs.length; fbi++) { if (fbs[fbi].offsetParent !== null) { try { fbs[fbi].focus(); } catch (_) {} break; } }
            try { if (localStorage.getItem('bosen-read-pos:' + issueKey) === saved) { localStorage.removeItem('bosen-read-pos:' + issueKey); } try { var rl2 = JSON.parse(localStorage.getItem('bosen-read-last') || 'null'); if (rl2 && (rl2.k === issueKey || (function(k){var m=String(k).match(/(\d{4})[-年](\d{1,2})[-月](\d{1,2})/);return m?m[1]+'-'+('0'+m[2]).slice(-2)+'-'+('0'+m[3]).slice(-2):'';})(rl2.k) === issueKey) && rl2.s === saved) { localStorage.removeItem('bosen-read-last'); } } catch (_) {} } catch (_) {}
          });
          pill.appendChild(goBtn);
          pill.appendChild(dismiss);

          var fp = panel.querySelector('.fp-grid');
          if (fp && fp.parentNode) {
            fp.parentNode.insertBefore(pill, fp);
          }
        }

        window.addEventListener('bosen-sync-imported', function () {
          var pills = document.querySelectorAll('.ed-resume-pill');
          for (var pi = 0; pi < pills.length; pi++) { pills[pi].remove(); }
          var panels = document.querySelectorAll('.issue-panel, [id^="view-"]');
          for (var pj = 0; pj < panels.length; pj++) { if (panels[pj].querySelector && panels[pj].querySelector('.fp-grid')) { wireReadingContinuity(panels[pj]); } }
        });
        /* Global Broadsheet Chrome: Top Progress Bar + Desktop Right Margin Rail + Cmd/Ctrl+K Palette */
        var broadsheetChromeWired = false;
        function wireBroadsheetChrome() {
          if (broadsheetChromeWired || typeof document.querySelector !== 'function') { return; }
          broadsheetChromeWired = true;

          /* A. 2px Cinnabar Hairline Reading Progress Bar */
          var readBar = document.createElement('div');
          readBar.id = 'ed-read-bar';
          readBar.className = 'ed-read-bar';
          readBar.setAttribute('aria-hidden', 'true');
          var readFill = document.createElement('i');
          readBar.appendChild(readFill);
          document.body.appendChild(readBar);

          /* B. Unified MUJI Command Palette (Cmd/Ctrl + K) */
          var cmdkScrim = document.createElement('div');
          cmdkScrim.id = 'ed-cmdk-scrim';
          cmdkScrim.className = 'ed-cmdk-scrim';
          cmdkScrim.hidden = true;

          var cmdkDlg = document.createElement('div');
          cmdkDlg.id = 'ed-cmdk-dialog';
          cmdkDlg.className = 'ed-cmdk-dialog';
          cmdkDlg.setAttribute('role', 'dialog');
          cmdkDlg.setAttribute('aria-modal', 'true');
          cmdkDlg.setAttribute('aria-label', '全站快捷检索');
          cmdkDlg.hidden = true;

          cmdkDlg.innerHTML =
            '<div class="ed-cmdk-head">' +
              '<svg class="ed-cmdk-ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>' +
              '<input id="ed-cmdk-input" class="ed-cmdk-input" type="search" autocomplete="off" spellcheck="false" placeholder="检索全部期数与号外：关键词、城市、日期、诗句…" aria-label="输入关键词检索全站" role="combobox" aria-expanded="true" aria-controls="ed-cmdk-list" aria-autocomplete="list" />' +
              '<button type="button" class="ed-cmdk-close" aria-label="关闭快捷检索">Esc</button>' +
            '</div>' +
            '<div class="ed-cmdk-facets" role="group" aria-label="按板块筛选">' +
              '<button type="button" class="ed-cmdk-facet is-active" data-facet="all" aria-pressed="true">全部</button>' +
              '<button type="button" class="ed-cmdk-facet" data-facet="cities" aria-pressed="false">五城</button>' +
              '<button type="button" class="ed-cmdk-facet" data-facet="news_market" aria-pressed="false">世声</button>' +
              '<button type="button" class="ed-cmdk-facet" data-facet="life" aria-pressed="false">起居</button>' +
              '<button type="button" class="ed-cmdk-facet" data-facet="study" aria-pressed="false">开卷</button>' +
              '<button type="button" class="ed-cmdk-facet" data-facet="astro_art" aria-pressed="false">星影</button>' +
              '<button type="button" class="ed-cmdk-facet" data-facet="breaking" aria-pressed="false">号外</button>' +
            '</div>' +
            '<div class="ed-cmdk-meta" id="ed-cmdk-meta" aria-live="polite">输入关键词开始检索（支持 ↑ ↓ 选择，Enter 跳转）</div>' +
            '<ul class="ed-cmdk-list" id="ed-cmdk-list" role="listbox" aria-label="检索结果"></ul>' +
            '<div class="ed-cmdk-foot"><span>↑↓ 移动</span><span>Enter 打开</span><span>Esc 关闭</span></div>';

          document.body.appendChild(cmdkScrim);
          document.body.appendChild(cmdkDlg);

          var cmdkInput = cmdkDlg.querySelector('#ed-cmdk-input');
          var cmdkClose = cmdkDlg.querySelector('.ed-cmdk-close');
          var cmdkMeta = cmdkDlg.querySelector('#ed-cmdk-meta');
          var cmdkList = cmdkDlg.querySelector('#ed-cmdk-list');
          var cmdkFacets = cmdkDlg.querySelectorAll('.ed-cmdk-facet');
          var cmdkIndex = null;
          var cmdkLoading = false;
          var cmdkFailed = false;
          var cmdkFacet = 'all';
          var cmdkMatches = [];
          var cmdkCursor = -1;
          var cmdkSavedBg = [];
          var cmdkReturnFocus = null;

          function isolateCmdkBg(on) {
            if (on) {
              if (cmdkSavedBg.length) { return; }
              var kids = document.body.children;
              for (var i = 0; i < kids.length; i++) {
                var el = kids[i];
                if (!el || el === cmdkScrim || el === cmdkDlg) { continue; }
                cmdkSavedBg.push({ el: el, hadAria: el.hasAttribute('aria-hidden'), ariaVal: el.getAttribute('aria-hidden'), inertVal: !!el.inert });
                el.setAttribute('aria-hidden', 'true');
                try { el.inert = true; } catch (_) {}
              }
            } else {
              for (var j = 0; j < cmdkSavedBg.length; j++) {
                var r = cmdkSavedBg[j];
                if (r.hadAria) { r.el.setAttribute('aria-hidden', r.ariaVal); } else { r.el.removeAttribute('aria-hidden'); }
                try { r.el.inert = r.inertVal; } catch (_) {}
              }
              cmdkSavedBg = [];
            }
          }

          function itemFacetOf(entry) {
            if (!entry) { return 'other'; }
            if (entry.type === 'breaking') { return 'breaking'; }
            var aid = entry.anchorId || '';
            var m = aid.match(/-([a-z0-9]+)$/);
            return m ? (SUF_TO_PILLAR[m[1]] || 'other') : 'other';
          }

          function facetLabelOf(fid) {
            if (fid === 'breaking') { return '号外'; }
            for (var i = 0; i < ED_PILLARS.length; i++) {
              if (ED_PILLARS[i].id === fid) { return ED_PILLARS[i].short; }
            }
            return '刊物';
          }

          function ensureCmdkIndex() {
            if (cmdkIndex || cmdkLoading || cmdkFailed) { return; }
            if (typeof window.fetch !== 'function') { cmdkMeta.textContent = '当前浏览器不支持快捷检索，请用站内搜索。'; return; }
            cmdkLoading = true;
            cmdkMeta.textContent = '正在载入全站索引…';
            var to = null;
            /* [2026-12-26 拆索引] 清单+分片由 ensureSearchIndex 并行
               拉取合并（版本/结构校验同顶栏搜索），CmdK 只消费合并
               结果；monolith 用内联索引。 */
            var indexPromise = (window.__MONOLITH_MODE__ && window.__INLINE_SEARCH_INDEX__)
              ? Promise.resolve(window.__INLINE_SEARCH_INDEX__)
              : (typeof window.ensureSearchIndex === 'function'
                  ? window.ensureSearchIndex() : Promise.resolve(null));
            indexPromise
              .then(function (data) {
                if (to) { window.clearTimeout(to); }
                cmdkLoading = false;
                if (!data || !Array.isArray(data.entries) || !data.entries.length ||
                    ('totalEntries' in data && data.totalEntries !== data.entries.length) ||
                    data.entries.some(function (e) { var types = Object.assign(Object.create(null),{issue:1,'issue-section':1,breaking:1,collection:1,anime:1,agent:1,extra:1,tutorial:1}); if (!e || !Object.prototype.hasOwnProperty.call(types,e.type) || typeof e.date !== 'string' || typeof e.anchorId !== 'string' || typeof e.title !== 'string' || typeof e.text !== 'string') { return true; } var opt=['ds','group','moreBtnId','moduleId','viewId','issueId']; for (var oi=0; oi<opt.length; oi++) { if (opt[oi] in e && typeof e[opt[oi]] !== 'string') { return true; } } return false; }) ||
                    (window.__BUILD_VERSION__ && data.buildVersion !== window.__BUILD_VERSION__)) {
                  cmdkIndex = null; cmdkFailed = true;
                  cmdkMeta.textContent = '索引版本不匹配，请刷新后重试。';
                  return;
                }
                cmdkIndex = data.entries;
                runCmdkSearch();
              })
              .catch(function () {
                if (to) { window.clearTimeout(to); }
                cmdkLoading = false; cmdkIndex = null; cmdkFailed = true;
                cmdkMeta.textContent = '索引加载失败，请关闭后重新打开重试，或使用顶栏搜索。';
              });
          }

          function escHtml(s) {
            return String(s || '').replace(/[&<>"']/g, function (ch) {
              return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch];
            });
          }

          function buildSnippet(text, terms) {
            var clean = String(text || '').replace(/\s+/g, ' ').trim();
            if (!clean) { return ''; }
            var low = clean.toLowerCase();
            var pos = -1;
            for (var i = 0; i < terms.length; i++) {
              var idx = low.indexOf(terms[i]);
              if (idx >= 0 && (pos < 0 || idx < pos)) { pos = idx; }
            }
            var start = Math.max(0, pos - 28);
            var end = Math.min(clean.length, start + 110);
            var seg = (start > 0 ? '…' : '') + clean.slice(start, end) + (end < clean.length ? '…' : '');
            var ranges = [];
            var lowSeg = seg.toLowerCase();
            for (var k = 0; k < terms.length; k++) {
              if (!terms[k]) { continue; }
              var from = 0, hit;
              while ((hit = lowSeg.indexOf(terms[k], from)) >= 0) { ranges.push([hit, hit + terms[k].length]); from = hit + terms[k].length; }
            }
            ranges.sort(function (a, b) { return a[0] - b[0]; });
            var outHtml = '', cursor = 0;
            var merged = [];
            for (var mi = 0; mi < ranges.length; mi++) {
              if (merged.length && ranges[mi][0] <= merged[merged.length - 1][1]) { merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], ranges[mi][1]); }
              else { merged.push([ranges[mi][0], ranges[mi][1]]); }
            }
            ranges = merged;
            for (var r = 0; r < ranges.length; r++) {
              if (ranges[r][0] < cursor) { continue; }
              outHtml += escHtml(seg.slice(cursor, ranges[r][0])) + '<mark>' + escHtml(seg.slice(ranges[r][0], ranges[r][1])) + '</mark>';
              cursor = ranges[r][1];
            }
            outHtml += escHtml(seg.slice(cursor));
            return outHtml;
          }

          var cmdkNavToken = 0;
          function jumpCmdkItem(entry) {
            var myToken = ++cmdkNavToken; var startEpoch = undefined; var captureEpoch = function () { startEpoch = (typeof window.__getNavEpoch === 'function') ? window.__getNavEpoch() : undefined; }; var staleNav = function () { return myToken !== cmdkNavToken || (startEpoch !== undefined && typeof window.__getNavEpoch === 'function' && window.__getNavEpoch() !== startEpoch); };
            closeCmdk(false);
            clearAllPillarFocus();
            if (!entry) { return; }
            if (entry.type === 'breaking') {
              captureEpoch();
              var brkId = entry.id || entry.anchorId || '';
              var brkP2 = (typeof window.__ensureExtraPanel === 'function') ? Promise.resolve(window.__ensureExtraPanel('breaking')) : Promise.resolve(null);
              brkP2.then(function (panel) {
                if (staleNav()) { return; }
                if (!panel) { if (typeof window.__showLoadStatus === 'function') { window.__showLoadStatus('error', '号外加载失败，请检查网络后重试。', function () { jumpCmdkItem(entry); }); } return; }
                var bt = document.getElementById('tab-breaking');
                window.__routeDriving = true;
                try { if (bt) { bt.click(); } } finally { window.__routeDriving = false; }
                var brkTries = 0;
                var waitRow = function () {
                  if (staleNav()) { return; }
                  var row = document.querySelector('[data-brk-open="' + brkId + '"]');
                  var detail = document.getElementById('breaking-detail');
                  if (row) {
                    window.__routeDriving = true;
                    try { row.click(); } finally { window.__routeDriving = false; }
                    window.setTimeout(function () {
                      if (staleNav()) { return; }
                      var el = entry.anchorId ? document.getElementById(entry.anchorId) : null;
                      if (el && detail && !detail.hidden && !el.hidden && el.getBoundingClientRect().height > 0 && el.scrollIntoView) { el.scrollIntoView({ block: 'start' }); }
                      else if (typeof window.__showLoadStatus === 'function') { window.__showLoadStatus('error', '号外正文未能打开，请重试。', function () { jumpCmdkItem(entry); }); }
                    }, 160);
                    return;
                  }
                  if (++brkTries < 30) { window.setTimeout(waitRow, 150); }
                  else if (typeof window.__showLoadStatus === 'function') { window.__showLoadStatus('error', '未找到该号外，请重试。', function () { jumpCmdkItem(entry); }); }
                };
                waitRow();
              }, function () { if (!staleNav() && typeof window.__showLoadStatus === 'function') { window.__showLoadStatus('error', '号外加载失败，请检查网络后重试。', function () { jumpCmdkItem(entry); }); } });
              return;
            }
            if (!/^\d{4}-\d{2}-\d{2}$/.test(entry.date || '')) {
              var tabId = entry.type === 'anime' ? 'tab-anime' : (entry.type === 'agent' ? 'tab-agent' :
                (entry.type === 'extra' ? ('tab-' + String(entry.viewId || '').replace(/^view-/, '')) : 'tab-collections'));
              var tb = document.getElementById(tabId);
              if (tb) { tb.click(); } captureEpoch();
              if ((entry.type === 'collection' || entry.type === 'anime' || entry.type === 'agent' || entry.viewId === 'view-weekly') && typeof window.__loadCollections === 'function') { try { window.__loadCollections(); } catch (_) {} }
              var tries = 0;
              var waitEl = function () {
                if (staleNav()) { return; }
                var el2 = entry.anchorId ? document.getElementById(entry.anchorId) : null;
                if (el2) {
                  var more = el2.closest ? el2.closest('[hidden]') : null;
                  if (more && entry.moreBtnId) { var mb = document.getElementById(entry.moreBtnId); if (mb) { mb.click(); } }
                  if (el2.scrollIntoView) { el2.scrollIntoView({ block: 'start' }); }
                  return;
                }
                if (window.__collState === 'failed') { if (typeof window.__showLoadStatus === 'function') { window.__showLoadStatus('error', '合集数据加载失败，请检查网络后重试。', function () { jumpCmdkItem(entry); }); } return; } if (window.__collState === 'loaded') { if (typeof window.__showLoadStatus === 'function') { window.__showLoadStatus('error', '未找到目标，请重试。'); } return; }
                if (++tries < 50) { window.setTimeout(waitEl, 300); } else if (typeof window.__showLoadStatus === 'function') { window.__showLoadStatus('error', '加载超时，请重试。', function () { jumpCmdkItem(entry); }); }
              };
              window.setTimeout(waitEl, 300);
              return;
            }
            if (entry.date && typeof window.__showIssue === 'function') {
              var showP = window.__showIssue(entry.date); captureEpoch(); Promise.resolve(showP).then(function (panel) { if (panel === null) { return; }
                window.setTimeout(function () {
                  if (staleNav()) { return; }
                  var el = entry.anchorId ? ((panel && panel.querySelector) ? panel.querySelector('#' + CSS.escape(entry.anchorId)) : document.getElementById(entry.anchorId)) : null;
                  if (el) {
                    if (typeof window.__expandSectionIfFolded === 'function') { window.__expandSectionIfFolded(el); }
                    var topH = 0;
                    try { topH = parseFloat(window.getComputedStyle(document.documentElement).getPropertyValue('--tabs-h')) || 0; } catch (_) {}
                    var y = Math.max(0, Math.round(window.scrollY + el.getBoundingClientRect().top - (topH + 56)));
                    if (window.scrollTo) { window.scrollTo({ top: y, behavior: (window.__scrollBehavior ? window.__scrollBehavior() : 'smooth') }); }
                    if (!el.hasAttribute('tabindex')) { el.setAttribute('tabindex', '-1'); }
                    try { el.focus({ preventScroll: true }); } catch (_) {}
                  }
                }, 90);
              });
            }
          }

          function renderCmdkCursor() {
            var rows = cmdkList.querySelectorAll('.ed-cmdk-row');
            for (var i = 0; i < rows.length; i++) {
              var act = i === cmdkCursor;
              rows[i].classList.toggle('is-active', act);
              rows[i].setAttribute('aria-selected', act ? 'true' : 'false');
              if (act && rows[i].scrollIntoView) { rows[i].scrollIntoView({ block: 'nearest' }); }
              if (act) { if (!rows[i].id) { rows[i].id = 'ed-cmdk-row-' + i; } cmdkInput.setAttribute('aria-activedescendant', rows[i].id); }
            }
          }

          function runCmdkSearch() {
            if (!cmdkIndex) {
              ensureCmdkIndex();
              if (cmdkLoading) { cmdkMeta.textContent = '正在载入全站索引…'; }
              return;
            }
            var q = (cmdkInput.value || '').trim().toLowerCase();
            var terms = q ? q.split(/\s+/).filter(Boolean) : [];
            if (!terms.length) {
              cmdkMatches = []; cmdkCursor = -1; cmdkInput.removeAttribute('aria-activedescendant');
              cmdkMeta.textContent = '已就绪 · 共索引 ' + cmdkIndex.length + ' 条内容，输入关键词即时筛选';
              cmdkList.innerHTML = '<li class="ed-cmdk-empty">输入关键词开始搜索。</li>';
              return;
            }
            var out = [];
            for (var i = 0; i < cmdkIndex.length; i++) {
              var it = cmdkIndex[i];
              var fac = itemFacetOf(it);
              if (cmdkFacet !== 'all' && fac !== cmdkFacet) { continue; }
              var hayTitle = String(it.title || '').toLowerCase();
              var hayDate = String(it.date || '').toLowerCase();
              var hayText = String(it.text || '').toLowerCase();
              var ok = true;
              var score = 0;
              for (var t = 0; t < terms.length; t++) {
                var term = terms[t];
                var inT = hayTitle.indexOf(term) >= 0;
                var inD = hayDate.indexOf(term) >= 0;
                var inB = hayText.indexOf(term) >= 0;
                if (!inT && !inD && !inB) { ok = false; break; }
                score += (inT ? 10 : 0) + (inD ? 6 : 0) + (inB ? 2 : 0);
              }
              if (ok) { out.push({ item: it, score: score, fac: fac }); }
            }
            out.sort(function (a, b) {
              if (terms.length && b.score !== a.score) { return b.score - a.score; }
              return String(b.item.date || '').localeCompare(String(a.item.date || ''));
            });
            var total = out.length;
            cmdkMatches = out.slice(0, 24);
            cmdkCursor = cmdkMatches.length ? 0 : -1; if (!cmdkMatches.length) { cmdkInput.removeAttribute('aria-activedescendant'); }
            cmdkMeta.textContent = terms.length
              ? ('找到 ' + total + ' 条相关内容' + (total > 24 ? '（显示前 24 条）' : ''))
              : ('已就绪 · 共索引 ' + cmdkIndex.length + ' 条内容，输入关键词即时筛选');

            cmdkList.innerHTML = '';
            if (!cmdkMatches.length) {
              var empty = document.createElement('li');
              empty.className = 'ed-cmdk-empty';
              empty.textContent = terms.length ? '未找到匹配内容，可切换上方板块筛选或换个关键词试试。' : '输入关键词开始搜索。';
              cmdkList.appendChild(empty);
              return;
            }
            for (var r = 0; r < cmdkMatches.length; r++) {
              var rec = cmdkMatches[r];
              var li = document.createElement('li');
              var btn = document.createElement('button');
              btn.type = 'button';
              btn.className = 'ed-cmdk-row' + (r === 0 ? ' is-active' : '');
              btn.setAttribute('role', 'option');
              btn.setAttribute('aria-selected', r === 0 ? 'true' : 'false');
              var badge = facetLabelOf(rec.fac);
              var dateStr = rec.item.date || (rec.item.issueId ? ('第 ' + rec.item.issueId + ' 期') : '');
              btn.innerHTML =
                '<span class="ed-cmdk-row-top">' +
                  '<span class="ed-cmdk-tag">' + escHtml(badge) + '</span>' +
                  '<span class="ed-cmdk-title">' + escHtml(rec.item.title || '无题') + '</span>' +
                  '<span class="ed-cmdk-date">' + escHtml(dateStr) + '</span>' +
                '</span>' +
                '<span class="ed-cmdk-snip">' + buildSnippet(rec.item.text, terms) + '</span>';
              btn.addEventListener('click', (function (entry) {
                return function () { jumpCmdkItem(entry); };
              })(rec.item));
              li.appendChild(btn);
              cmdkList.appendChild(li);
            }
            renderCmdkCursor();
          }

          function openCmdk(triggerEl) {
            if (!cmdkDlg.hidden) { return; }
            cmdkReturnFocus = triggerEl || document.activeElement;
            cmdkScrim.hidden = false;
            cmdkDlg.hidden = false;
            document.body.classList.add('ed-mob-lock');
            isolateCmdkBg(true);
            cmdkFailed = false;
            ensureCmdkIndex();
            if (cmdkIndex) { runCmdkSearch(); }
            window.setTimeout(function () { if (cmdkInput && cmdkInput.focus) { cmdkInput.focus(); cmdkInput.select(); } }, 20);
          }

          function closeCmdk(restore) {
            if (cmdkDlg.hidden) { return; }
            cmdkDlg.hidden = true;
            cmdkScrim.hidden = true;
            document.body.classList.remove('ed-mob-lock');
            isolateCmdkBg(false);
            if (restore && cmdkReturnFocus && typeof cmdkReturnFocus.focus === 'function') {
              try { cmdkReturnFocus.focus(); } catch (_) {}
            }
            cmdkReturnFocus = null;
          }
          window.__openCommandPalette = openCmdk;

          var cmdkTimer = null;
          cmdkInput.addEventListener('input', function () {
            if (cmdkTimer) { window.clearTimeout(cmdkTimer); }
            cmdkTimer = window.setTimeout(runCmdkSearch, 80);
          });
          for (var f = 0; f < cmdkFacets.length; f++) {
            cmdkFacets[f].addEventListener('click', function () {
              cmdkFacet = this.getAttribute('data-facet') || 'all';
              for (var j = 0; j < cmdkFacets.length; j++) {
                var act = cmdkFacets[j] === this;
                cmdkFacets[j].classList.toggle('is-active', act);
                cmdkFacets[j].setAttribute('aria-pressed', act ? 'true' : 'false');
              }
              runCmdkSearch();
              if (cmdkInput && cmdkInput.focus) { cmdkInput.focus(); }
            });
          }
          cmdkClose.addEventListener('click', function () { closeCmdk(true); });
          cmdkScrim.addEventListener('click', function () { closeCmdk(true); });
          document.addEventListener('keydown', function (e) {
            if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) {
              e.preventDefault();
              if (cmdkDlg.hidden) { openCmdk(document.activeElement); }
              else { closeCmdk(true); }
              return;
            }
            if (cmdkDlg.hidden) { return; }
            if (e.key === 'Escape') { e.preventDefault(); closeCmdk(true); return; }
            if (e.key === 'Tab') {
              var foc = cmdkDlg.querySelectorAll('button:not([disabled]), input:not([disabled])');
              var vis = [];
              for (var fi = 0; fi < foc.length; fi++) { if (foc[fi].offsetParent !== null) { vis.push(foc[fi]); } }
              if (vis.length) {
                var first = vis[0], last = vis[vis.length - 1];
                if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
                else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
              }
              return;
            }
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              if (cmdkMatches.length) { cmdkCursor = (cmdkCursor + 1) % cmdkMatches.length; renderCmdkCursor(); }
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              if (cmdkMatches.length) { cmdkCursor = (cmdkCursor - 1 + cmdkMatches.length) % cmdkMatches.length; renderCmdkCursor(); }
            } else if (e.key === 'Enter' && cmdkCursor >= 0 && cmdkMatches[cmdkCursor]) {
              if (document.activeElement === cmdkInput) {
                e.preventDefault();
                jumpCmdkItem(cmdkMatches[cmdkCursor].item);
              }
            }
          });

          /* C. Desktop 3-Zone Broadsheet Right Margin Rail (>=1280px)
             Left rail = Global Index & Progress %; Right rail = Live Micro Context (zero duplication) */
          var wrapEl = document.querySelector('main.wrap');
          var marginRail = null;
          if (wrapEl && !wrapEl.querySelector('.ed-margin-rail')) {
            marginRail = document.createElement('aside');
            marginRail.className = 'ed-margin-rail';
            marginRail.setAttribute('aria-label', '晨报边栏');
            marginRail.innerHTML =
              '<div class="ed-mr-card">' +
                '<div class="ed-mr-kicker"><span>CURRENT · 本栏快跳</span></div>' +
                '<div class="ed-mr-cur" id="ed-mr-cur">今朝头版</div>' +
                '<ul class="ed-mr-sublist" id="ed-mr-sublist" hidden></ul>' +
              '</div>' +
              '<div class="ed-mr-card">' +
                '<div class="ed-mr-kicker"><span>FOCUS · 板块聚焦</span></div>' +
                '<div class="ed-mr-focus" id="ed-mr-focus"></div>' +
              '</div>' +
              '<button type="button" class="ed-mr-cmdk" id="ed-mr-cmdk"><span>分面快捷检索</span><kbd>⌘K</kbd></button>';
            wrapEl.appendChild(marginRail);
            var mrCmdk = marginRail.querySelector('#ed-mr-cmdk');
            if (mrCmdk) { mrCmdk.addEventListener('click', function () { openCmdk(mrCmdk); }); }
          }

          function getActiveIssuePanel() {
            var p = document.querySelector('.issue-panel:not([hidden]), #view-latest:not([hidden])');
            return p || null;
          }

          syncMarginRailFn = function () {
            if (!marginRail) { return; }
            var panel = getActiveIssuePanel();
            var otherView = document.querySelector('#view-breaking:not([hidden]), #view-weekly:not([hidden]), #view-archive:not([hidden]), #view-collections:not([hidden]), #view-anime:not([hidden]), #view-agent:not([hidden]), #view-about:not([hidden])');
            if (otherView || !panel || !panel.querySelector('section.blk[id]')) {
              marginRail.hidden = true;
              return;
            }
            marginRail.hidden = false;

            /* Sync focus pills */
            var fBox = marginRail.querySelector('#ed-mr-focus');
            if (fBox) {
              var curF = panel.getAttribute('data-ed-focus') || 'all';
              var hadFocusInBox = fBox.contains(document.activeElement);
              fBox.innerHTML = '';
              var opts = [{ id: 'all', label: '全部' }];
              for (var p = 0; p < ED_PILLARS.length; p++) {
                opts.push({ id: ED_PILLARS[p].id, label: ED_PILLARS[p].short });
              }
              for (var i = 0; i < opts.length; i++) {
                var b = document.createElement('button');
                b.type = 'button';
                b.className = 'ed-mr-fbtn' + (curF === opts[i].id ? ' is-active' : '');
                b.textContent = opts[i].label;
                b.setAttribute('aria-pressed', curF === opts[i].id ? 'true' : 'false');
                b.addEventListener('click', (function (targetPanel, fid) {
                  return function () {
                    var now = targetPanel.getAttribute('data-ed-focus') || 'all';
                    var next = (now === fid && fid !== 'all') ? 'all' : fid;
                    applyPillarFocus(targetPanel, next, next !== 'all');
                  };
                })(panel, opts[i].id));
                fBox.appendChild(b);
              }
              if (hadFocusInBox) {
                var nb = fBox.querySelector('.is-active') || fBox.querySelector('button');
                if (nb) { try { nb.focus(); } catch (_) {} }
              }
            }

          };

          function renderSectionMicroOutline(activeSec) {
            if (!marginRail) { return; }
            var subEl = marginRail.querySelector('#ed-mr-sublist');
            if (!subEl) { return; }
            if (!activeSec) {
              subEl.innerHTML = '';
              subEl.hidden = true;
              return;
            }
            var subNodes = activeSec.querySelectorAll('h3, .fin-title, .sub-head');
            if (!subNodes.length) { subNodes = activeSec.querySelectorAll('.ttl, .card-kicker, .flash li > b, .flash > li > b'); }
            if (!subNodes.length) { subNodes = activeSec.querySelectorAll('.mod ol > li > b, .mod ul > li > b, ol > li > b'); }
            if (!subNodes.length) { subNodes = activeSec.querySelectorAll('p > b, p > strong'); }
            var items = [];
            for (var s = 0; s < subNodes.length && items.length < 5; s++) {
              if (subNodes[s].closest && subNodes[s].closest('.sec-note, .sec-note-details')) { continue; }
              var txt = (subNodes[s].textContent || '').replace(/\s+/g, ' ').trim();
              if (!txt || txt.length > 26) { txt = txt.slice(0, 22) + (txt.length > 22 ? '…' : ''); }
              if (txt) { items.push({ label: txt, el: subNodes[s] }); }
            }
            if (!items.length) {
              subEl.innerHTML = '';
              subEl.hidden = true;
              return;
            }
            subEl.innerHTML = '';
            for (var k = 0; k < items.length; k++) {
              var li = document.createElement('li');
              var btn = document.createElement('button');
              btn.type = 'button';
              btn.className = 'ed-mr-subbtn';
              btn.textContent = items[k].label;
              btn.addEventListener('click', (function (dest) {
                return function () {
                  var topH = 0;
                  try { topH = parseFloat(window.getComputedStyle(document.documentElement).getPropertyValue('--tabs-h')) || 52; } catch (_) {}
                  var y = Math.max(0, Math.round(window.scrollY + dest.getBoundingClientRect().top - (topH + 20)));
                  if (window.scrollTo) { window.scrollTo({ top: y, behavior: (window.__scrollBehavior ? window.__scrollBehavior() : 'smooth') }); }
                };
              })(items[k].el));
              li.appendChild(btn);
              subEl.appendChild(li);
            }
            subEl.hidden = false;
          }

          /* Scroll progress + live active section micro-outline + localStorage reading position */
          var rafPending = false;
          var lastSavedSec = '';
          var lastMicroSecId = '';
          var lastReadPct = -1;
          var cachedBroadsheetTabsH = 52;
          function refreshBroadsheetTabsH() {
            try {
              var v = parseFloat(window.getComputedStyle(document.documentElement).getPropertyValue('--tabs-h'));
              cachedBroadsheetTabsH = isNaN(v) ? 52 : v;
            } catch (_) { cachedBroadsheetTabsH = 52; }
          }
          refreshBroadsheetTabsH();

          function onBroadsheetScroll() {
            rafPending = false;
            var scrollY = window.scrollY;
            var docH = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
            var pct = Math.max(0, Math.min(100, Math.round((scrollY / docH) * 100)));

            var panel = getActiveIssuePanel();
            var activeSec = null;
            var railVisible = !!(marginRail && !marginRail.hidden && marginRail.offsetParent !== null);
            if (panel && (railVisible || scrollY > 360)) {
              var secs = panel.querySelectorAll('section.blk[id]:not(.ed-focus-hidden)');
              var line = cachedBroadsheetTabsH + 80;
              for (var i = 0; i < secs.length; i++) {
                var r = secs[i].getBoundingClientRect();
                if (!r.height) { continue; }
                if (r.top > line) { break; }
                activeSec = secs[i];
              }
            }

            if (pct !== lastReadPct) {
              lastReadPct = pct;
              readFill.style.width = pct + '%';
            }

            if (!panel) { return; }
            var curEl = railVisible ? marginRail.querySelector('#ed-mr-cur') : null;
            if (activeSec) {
              if (activeSec.id !== lastMicroSecId) {
                lastMicroSecId = activeSec.id;
                if (curEl) {
                  var h2 = activeSec.querySelector('.blk-head h2, h2');
                  var t = h2 ? h2.textContent.replace(/\s+/g, ' ').trim() : '';
                  if (t) { curEl.textContent = t; }
                }
                if (railVisible) { renderSectionMicroOutline(activeSec); }
              }
              if (activeSec.id !== lastSavedSec) {
                var ikey = getPanelIssueKey(panel);
                if (ikey && scrollY > 360) {
                  try { localStorage.setItem('bosen-read-pos:' + ikey, activeSec.id); localStorage.setItem('bosen-read-last', JSON.stringify({k:ikey,s:activeSec.id,t:Date.now()})); lastSavedSec = activeSec.id; } catch (_) {}
                }
              }
            } else if (lastMicroSecId !== '') {
              lastMicroSecId = '';
              if (curEl) { curEl.textContent = '今朝头版'; }
              if (railVisible) { renderSectionMicroOutline(null); }
            }
          }

          window.addEventListener('scroll', function () {
            if (!rafPending) {
              rafPending = true;
              if (typeof window.requestAnimationFrame === 'function') { window.requestAnimationFrame(onBroadsheetScroll); }
              else { onBroadsheetScroll(); }
            }
          }, { passive: true });
          window.addEventListener('resize', function () {
            refreshBroadsheetTabsH();
            if (typeof syncMarginRailFn === 'function') { syncMarginRailFn(); }
          }, { passive: true });


          syncMarginRailFn();
          if (typeof MutationObserver === 'function') {
            var viewObs = new MutationObserver(function () { syncMarginRailFn(); });
            var viewIds = ['view-latest','view-breaking','view-weekly','view-archive','view-collections','view-anime','view-agent','view-about'];
            for (var vi = 0; vi < viewIds.length; vi++) { var vv = document.getElementById(viewIds[vi]); if (vv) { viewObs.observe(vv, { attributes: true, attributeFilter: ['hidden'] }); } }
          }
          onBroadsheetScroll();
        }

        /* [95+ L2] 单面板天气水合：ensurePanel 水合新加载的期面板时复用；
           卡片＋全部展开/收起＋五城温差带＋头版总览＋五大板块导航＋sec-note 折叠；最后 markHome 让新面板的常驻城市卡展开。 */
        function hydrateWeatherPanel(panel) {
          var pCards = panel.querySelectorAll('.wx-grid > .wx');
          for (var i = 0; i < pCards.length; i++) { wxCard(pCards[i]); }
          var pSecs = panel.querySelectorAll('.blk[id$="-weather"]');
          for (var j = 0; j < pSecs.length; j++) {
            wxAllToggle(pSecs[j]);
            buildWeatherRangeBand(pSecs[j]);
          }
          var pNotes = panel.querySelectorAll('.sec-note');
          var wide = window.matchMedia ? window.matchMedia('(min-width: 861px)').matches : true;
          for (var n = 0; n < pNotes.length; n++) { wrapSecNote(pNotes[n], wide); }
          buildFrontPageOverview(panel);
          wireMobilePillarNav(panel);
          wirePillarFocusBar(panel);
          enhanceEditorialStructure(panel);
          wireReadingContinuity(panel);
          markHome(home, panel); /* O-658 scope to new panel */
          syncWxBandHome(home);
          syncActivePillar();
          if (typeof syncMarginRailFn === 'function') { syncMarginRailFn(); }
        }
        window.__hydrateWeatherPanel = hydrateWeatherPanel;
        var notes = document.querySelectorAll('.sec-note');
        var wide = window.matchMedia ? window.matchMedia('(min-width: 861px)').matches : true;
        for (var n = 0; n < notes.length; n++) {
          wrapSecNote(notes[n], wide);
        }
        var latestPanel = document.getElementById ? document.getElementById('view-latest') : null;
        if (latestPanel) {
          buildFrontPageOverview(latestPanel);
          wireMobilePillarNav(latestPanel);
          wirePillarFocusBar(latestPanel);
          enhanceEditorialStructure(latestPanel);
          wireReadingContinuity(latestPanel);
        }
        wireMobileEditionChrome();
        wireBroadsheetChrome();
        syncActivePillar();
      })();

      /* ---------- masthead special issues dropdown (S-03/S-04/S-05) ---------- */
      (function () {
        var menu = document.getElementById('special-menu');
        var trigger = document.getElementById('special-trigger');
        var dropdown = document.getElementById('special-dropdown');
        if (!menu || !trigger || !dropdown) return;
        var items = Array.prototype.slice.call(dropdown.querySelectorAll('a.special-item'));
        /* R2-O225: dropdown head count derives from rendered items;
           the static HTML number stays as the no-JS fallback and is
           pinned against the items by the site_quality gate. */
        var countEl = dropdown.querySelector(
          '.special-dropdown-head span:last-child');
        if (countEl) {
          countEl.textContent = '共 ' + items.length + ' 篇';
        }
        var hoverMq = window.matchMedia ? window.matchMedia('(hover: hover) and (pointer: fine)') : null;
        var openTimer = null;
        var closeTimer = null;
        /* V-S03 状态模型：pinned 表示用户用点击/键盘明确打开。
           hover 打开后点箭头 = 钉住保持打开（不再被点击关掉）；
           钉住后再点箭头才关闭。mouseleave/外部点击/Escape 仍关闭。 */
        var pinned = false;

        function canHover() {
          return !!(hoverMq && hoverMq.matches);
        }
        function clearTimers() {
          if (openTimer) { window.clearTimeout(openTimer); openTimer = null; }
          if (closeTimer) { window.clearTimeout(closeTimer); closeTimer = null; }
        }
        function isOpen() {
          return !dropdown.hidden;
        }
        function setOpen(open, pin) {
          clearTimers();
          pinned = !!(open && pin);
          trigger.setAttribute('aria-expanded', open ? 'true' : 'false');
          trigger.setAttribute('aria-label', open ? '收起精选特刊清单' : '展开精选特刊清单');
          trigger.title = open ? '收起精选特刊清单' : '展开精选特刊清单';
          dropdown.hidden = !open;
        }
        function focusItem(idx) {
          if (!items.length) return;
          var next = (idx + items.length) % items.length;
          items[next].focus();
        }

        trigger.addEventListener('click', function (e) {
          e.stopPropagation();
          if (!isOpen()) {
            setOpen(true, true);
          } else if (!pinned) {
            /* hover 已打开：点击是确认/钉住，不是关闭 */
            setOpen(true, true);
          } else {
            setOpen(false);
          }
        });
        trigger.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
            /* R2-O221: same three-state toggle as mouse click, so the
               '收起' aria-label never lies: closed -> pin open + focus
               first item; hover-open -> pin (focus stays on trigger);
               pinned -> close (focus stays on trigger). */
            e.preventDefault();
            if (!isOpen()) {
              setOpen(true, true);
              focusItem(0);
            } else if (!pinned) {
              setOpen(true, true);
            } else {
              setOpen(false);
            }
          } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            setOpen(true, true);
            focusItem(0);
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setOpen(true, true);
            focusItem(items.length - 1);
          } else if (e.key === 'Escape' && isOpen()) {
            e.preventDefault();
            e.stopPropagation();
            setOpen(false);
            trigger.focus();
          }
        });

        dropdown.addEventListener('click', function (e) {
          if (e.target.closest('a.special-item')) {
            setOpen(false);
          }
        });
        dropdown.addEventListener('keydown', function (e) {
          var idx = items.indexOf(document.activeElement);
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            focusItem(idx < 0 ? 0 : idx + 1);
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            focusItem(idx < 0 ? items.length - 1 : idx - 1);
          } else if (e.key === 'Home') {
            e.preventDefault();
            focusItem(0);
          } else if (e.key === 'End') {
            e.preventDefault();
            focusItem(items.length - 1);
          } else if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            setOpen(false);
            trigger.focus();
          }
        });

        menu.addEventListener('mouseenter', function () {
          if (!canHover()) return;
          clearTimers();
          if (!isOpen()) {
            openTimer = window.setTimeout(function () { setOpen(true); }, 120);
          }
        });
        menu.addEventListener('mouseleave', function () {
          if (!canHover()) return;
          clearTimers();
          closeTimer = window.setTimeout(function () {
            /* 焦点在下拉项内（键盘导航中）时不因鼠标移开关闭；
               焦点只在触发器/主链接上时 mouseleave 照常关闭（含钉住态）。 */
            if (items.indexOf(document.activeElement) === -1) {
              setOpen(false);
            }
          }, 220);
        });
        menu.addEventListener('focusout', function (e) {
          var next = e.relatedTarget;
          if (!next || !menu.contains(next)) {
            /* R2-O223: cancel a queued hover-open even when the menu
               is not open yet, so Tabbing away inside the 120ms
               window cannot pop it open after focus has left. */
            clearTimers();
            if (isOpen()) {
              setOpen(false);
            }
          }
        });

        document.addEventListener('click', function (e) {
          if (!menu.contains(e.target)) {
            /* R2-O222: unconditional timer cancel first (mixed input:
               hover-queued open + touch/programmatic outside click). */
            clearTimers();
            if (isOpen()) {
              setOpen(false);
            }
          }
        });
        document.addEventListener('keydown', function (e) {
          if (e.key === 'Escape' && isOpen()) {
            /* R2-O224: only steal the key + return focus when focus is
               inside the menu; hover-open with focus elsewhere just
               closes, leaving focus and other Escape handlers alone. */
            var insideMenu = menu.contains(document.activeElement);
            if (insideMenu) {
              e.preventDefault();
            }
            setOpen(false);
            if (insideMenu) {
              trigger.focus();
            }
          }
        });
        window.addEventListener('pageshow', function () {
          setOpen(false);
        });
      })();
      /* ---------- About gallery evaluator filter ---------- */
      (function () {
        /* [95+ P3-I1] 首屏 IIFE 抽成可重入函数：拆分后关于面板按需加载，
           解析时可能只有占位 div（无 .gallery-filter），绑定改由 hydrateExtra
           在面板就位后调 window.__wireAboutGallery(panel) 重建；
           dataset.galleryBound 守卫防重复绑定（与 dataset.navBound 同款）。
           解析时仍立即调一次，内联/monolith 树行为不变。 */
        function wireAboutGallery(panel) {
          var viewAbout = panel || document.getElementById('view-about');
          if (!viewAbout) { return; }
          var bar = viewAbout.querySelector('.gallery-filter');
          if (!bar) { return; }
          if (viewAbout.dataset.galleryBound) { return; }
          viewAbout.dataset.galleryBound = '1';
          var pills = bar.querySelectorAll('.gallery-pill');
          var sections = viewAbout.querySelectorAll('.gallery-section[data-evaluator]');
          bar.addEventListener('click', function (e) {
            var btn = e.target.closest('.gallery-pill');
            if (!btn) return;
            var key = btn.getAttribute('data-filter');
            for (var i = 0; i < pills.length; i++) {
              var active = pills[i] === btn;
              pills[i].classList.toggle('is-active', active);
              pills[i].setAttribute('aria-pressed', active ? 'true' : 'false');
            }
            for (var j = 0; j < sections.length; j++) {
              var ev = sections[j].getAttribute('data-evaluator');
              sections[j].hidden = (key !== 'all' && ev !== key);
            }
          });
        }
        window.__wireAboutGallery = wireAboutGallery;
        wireAboutGallery(document.getElementById('view-about'));
      })();
      /* ---------- About birthdays auto age & today badge ---------- */
      (function () {
        function calcBirthdayStatus(birthStr, refDate) {
          /* R2-O281: strict shape + real calendar date + no future
             births. Anything else returns null so the 计算中…
             placeholder stays instead of a fabricated age. */
          var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(birthStr || ''));
          if (!m) return null;
          var by = parseInt(m[1], 10);
          var bm = parseInt(m[2], 10);
          var bd = parseInt(m[3], 10);
          if (bm < 1 || bm > 12 || bd < 1) return null;
          var leap = (by % 4 === 0 && by % 100 !== 0) || by % 400 === 0;
          var daysInMonth = [31, leap ? 29 : 28, 31, 30, 31, 30,
                             31, 31, 30, 31, 30, 31][bm - 1];
          if (bd > daysInMonth) return null;
          var now = (refDate && typeof refDate.getFullYear === 'function') ? refDate : new Date();
          var ny = now.getFullYear();
          var nm = now.getMonth() + 1;
          var nd = now.getDate();
          if (by > ny || (by === ny && (bm > nm || (bm === nm && bd > nd)))) {
            return null; /* future birth date is invalid, not 0 岁 */
          }
          var age = ny - by;
          if (nm < bm || (nm === bm && nd < bd)) {
            age -= 1;
          }
          var isToday = (nm === bm && nd === bd);
          var label = age < 1 ? '0 岁 · 未满 1 岁' : (age + ' 岁');
          return { age: age, isToday: isToday, label: label };
        }
        function wireAboutBirthdays(panel, refDate) {
          var viewAbout = panel || document.getElementById('view-about');
          if (!viewAbout) return;
          var cards = viewAbout.querySelectorAll('.bday-card[data-birth]');
          if (!cards || !cards.length) return;
          for (var i = 0; i < cards.length; i++) {
            var card = cards[i];
            var st = calcBirthdayStatus(card.getAttribute('data-birth'), refDate);
            if (!st) continue;
            var ageEl = card.querySelector('[data-bday-age]');
            if (ageEl) ageEl.textContent = st.label;
            var todayEl = card.querySelector('.bday-today');
            if (todayEl) todayEl.hidden = !st.isToday;
            card.classList.toggle('is-today', st.isToday);
          }
        }
        /* R2-O282: age / 今天 badge follow the visitor's local date
           (per the About copy), so a page left open across local
           midnight — or restored from BFCache days later — must
           recompute instead of freezing at init time. Same trio as
           part-16's banner refresh; registration is idempotent and
           the panel is located fresh each time (it may not be
           hydrated yet, in which case this round is skipped). */
        function refreshAboutBirthdays() {
          wireAboutBirthdays(document.getElementById('view-about'));
        }
        var bdayRefreshWired = false;
        function ensureBirthdayRefresh() {
          if (bdayRefreshWired) { return; }
          bdayRefreshWired = true;
          window.setInterval(refreshAboutBirthdays, 60000);
          document.addEventListener('visibilitychange', function () {
            if (document.visibilityState === 'visible') {
              refreshAboutBirthdays();
            }
          });
          window.addEventListener('pageshow', function (ev) {
            if (ev && ev.persisted) { refreshAboutBirthdays(); }
          });
        }
        window.__calcBirthdayStatus = calcBirthdayStatus;
        window.__wireAboutBirthdays = function (panel, refDate) {
          ensureBirthdayRefresh();
          wireAboutBirthdays(panel, refDate);
        };
        window.__refreshAboutBirthdays = refreshAboutBirthdays;
        ensureBirthdayRefresh();
        wireAboutBirthdays(document.getElementById('view-about'));
      })();

      /* R2-O339 print expand start */
      /* Full-briefing print: content-type <details> that ship closed
         (planet table, section notes, weather detail) are opened for
         printing and restored afterwards. Quickread (duplicates the
         body) and the calculator (interactive) are hidden by the
         print CSS instead, never opened here. Only details this hook
         opened are closed again, so a reader's own open state and a
         repeated beforeprint both survive. */
      (function () {
        var openedForPrint = [];
        var unfoldedForPrint = [];
        function expandForPrint() {
          var list = document.querySelectorAll(
            'details.planet-details, details.sec-note-details, details.wx-more');
          for (var i = 0; i < list.length; i++) {
            if (!list[i].open) { list[i].open = true; openedForPrint.push(list[i]); }
          }
          if (typeof window.__setSectionFolded === 'function') {
            var folded = document.querySelectorAll('section.blk.is-folded');
            for (var j = 0; j < folded.length; j++) {
              window.__setSectionFolded(folded[j], false);
              unfoldedForPrint.push(folded[j]);
            }
          }
        }
        function restoreAfterPrint() {
          for (var i = 0; i < openedForPrint.length; i++) {
            openedForPrint[i].open = false;
          }
          openedForPrint = [];
          if (typeof window.__setSectionFolded === 'function') {
            for (var j = 0; j < unfoldedForPrint.length; j++) {
              window.__setSectionFolded(unfoldedForPrint[j], true);
            }
          }
          unfoldedForPrint = [];
        }
        window.addEventListener('beforeprint', expandForPrint);
        window.addEventListener('afterprint', restoreAfterPrint);
        window.__printExpandDetails = expandForPrint;
        window.__printRestoreDetails = restoreAfterPrint;
      })();
      /* R2-O339 print expand end */

      /* MUJI Spoken-Audio (口播) Player 2026-12-10 (additive):
         Data-driven from window.__AUDIO_MANIFEST__ (compiled from
         data/audio-manifest.json at build time; same-origin relative paths only).
         - Every issue panel receives a consistent entry point right below
           .lead-in (before .quickread / first section.blk).
         - Issues with audio (001–009, extensible to any future issue) render
           a calm MUJI paper player card (play/pause, -15s/+15s, hairline
           scrubber, tabular-nums timer, speed cycle, resume memory, Media
           Session API) plus an on-demand floating mini-dock once playback
           starts and the inline card scrolls out of view.
         - Issues without audio yet render a single-line, low-ink quiet bar
           with a one-tap jump to the latest available audio issue.
         - Archive rows with audio receive a subtle 「口播」 badge. */
      (function () {
        var MANIFEST = window.__AUDIO_MANIFEST__ || { count: 0, rangeLabel: '', latestDate: '', byDate: {} };
        var BY_DATE = (MANIFEST && MANIFEST.byDate) || {};
        var ISSUE_NO_BY_DATE = window.__ISSUE_NO_BY_DATE__ || {};
        var RATES = [0.75, 1, 1.25, 1.5, 1.75, 2];
        var RATE_KEY = 'bosen-audio-rate';
        var POS_PREFIX = 'bosen-audio-pos-';

        var audio = null;
        var currentDate = '';
        var currentEp = null;
        var currentCard = null;
        var isPlaying = false;
        var isLoading = false;
        var hasStarted = false;
        var dockDismissed = false;
        var cardInView = true;
        var cardObserver = null;
        var dockEl = null;
        var cardsByDate = Object.create(null);

        function loadSavedRate() {
          try {
            var v = parseFloat(localStorage.getItem(RATE_KEY));
            if (RATES.indexOf(v) !== -1) return v;
          } catch (e) {}
          return 1;
        }
        var currentRate = loadSavedRate();

        function saveRate(r) {
          try { localStorage.setItem(RATE_KEY, String(r)); } catch (e) {}
        }

        function loadSavedPos(ds) {
          try {
            var v = parseFloat(sessionStorage.getItem(POS_PREFIX + ds));
            return (isFinite(v) && v > 2) ? v : 0;
          } catch (e) { return 0; }
        }

        function savePos(ds, sec) {
          if (!ds) return;
          try {
            if (!isFinite(sec) || sec <= 2) sessionStorage.removeItem(POS_PREFIX + ds);
            else sessionStorage.setItem(POS_PREFIX + ds, String(Math.floor(sec)));
          } catch (e) {}
        }

        function formatTime(sec) {
          if (!isFinite(sec) || sec < 0) return '--:--';
          var s = Math.floor(sec);
          var h = Math.floor(s / 3600);
          var m = Math.floor((s % 3600) / 60);
          var r = s % 60;
          var mm = (h > 0 && m < 10) ? ('0' + m) : String(m).padStart(2, '0');
          var ss = String(r).padStart(2, '0');
          return h > 0 ? (h + ':' + mm + ':' + ss) : (mm + ':' + ss);
        }

        function formatRate(r) {
          return (r === Math.floor(r) ? String(r) : String(r)) + '×';
        }

        function formatDateShort(ds) {
          var m = String(ds || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
          if (!m) return ds || '';
          return Number(m[2]) + '月' + Number(m[3]) + '日';
        }

        function getPanelDate(panel, dsHint) {
          if (dsHint && /^\d{4}-\d{2}-\d{2}$/.test(dsHint)) return dsHint;
          if (!panel) return '';
          var m = (panel.id || '').match(/^view-(\d{4}-\d{2}-\d{2})$/);
          if (m) return m[1];
          var copyBtn = panel.querySelector('.copy-link-btn[data-copy-date]');
          if (copyBtn) {
            var d = copyBtn.getAttribute('data-copy-date') || '';
            if (/^\d{4}-\d{2}-\d{2}$/.test(d)) return d;
          }
          return '';
        }

        var SVG_PLAY = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M7.5 5.25a1 1 0 0 1 1.52-.85l10.2 6.75a1 1 0 0 1 0 1.7l-10.2 6.75A1 1 0 0 1 7.5 18.75V5.25z"/></svg>';
        var SVG_PAUSE = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><rect x="6" y="4.5" width="4.2" height="15" rx="1.2"/><rect x="13.8" y="4.5" width="4.2" height="15" rx="1.2"/></svg>';
        var SVG_BACK15 = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>';
        var SVG_FWD15 = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>';
        var SVG_HEADPHONES = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/></svg>';
        var SVG_CLOSE = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M18 6 6 18M6 6l12 12"/></svg>';

        function ensureAudio() {
          if (audio) return audio;
          audio = new Audio();
          audio.preload = 'none';
          audio.playbackRate = currentRate;

          audio.addEventListener('loadstart', function () {
            isLoading = true;
            setCardStatus(currentCard, '正在加载口播音频…', false);
            syncUI();
          });

          audio.addEventListener('loadedmetadata', function () {
            isLoading = false;
            var saved = loadSavedPos(currentDate);
            if (saved > 0 && isFinite(audio.duration) && saved < audio.duration - 3) {
              try { audio.currentTime = saved; } catch (e) {}
            }
            setCardStatus(currentCard, '', false);
            syncUI();
          });

          audio.addEventListener('canplay', function () {
            isLoading = false;
            setCardStatus(currentCard, '', false);
            syncUI();
          });

          audio.addEventListener('play', function () {
            isPlaying = true;
            hasStarted = true;
            dockDismissed = false;
            updateMediaSession();
            syncUI();
            updateDockVisibility();
          });

          audio.addEventListener('pause', function () {
            isPlaying = false;
            if (currentDate && audio && isFinite(audio.currentTime)) {
              savePos(currentDate, audio.currentTime);
            }
            syncUI();
          });

          audio.addEventListener('timeupdate', function () {
            if (currentDate && audio && isFinite(audio.currentTime) && Math.floor(audio.currentTime) % 5 === 0) {
              savePos(currentDate, audio.currentTime);
            }
            syncProgressOnly();
          });

          audio.addEventListener('ended', function () {
            isPlaying = false;
            savePos(currentDate, 0);
            syncUI();
          });

          audio.addEventListener('error', function () {
            isPlaying = false;
            isLoading = false;
            if (!audio || !isFinite(audio.duration) || audio.duration <= 0) {
              hasStarted = false;
            }
            var srcHint = currentEp ? currentEp.src : '';
            setCardStatus(
              currentCard,
              srcHint
                ? ('音频文件尚未就位或无法加载（' + srcHint + '）')
                : '音频暂无法加载，请稍后重试',
              true
            );
            syncUI();
            updateDockVisibility();
          });

          return audio;
        }

        function updateMediaSession() {
          if (!('mediaSession' in navigator) || !currentEp) return;
          try {
            if (typeof MediaMetadata === 'function') {
              navigator.mediaSession.metadata = new MediaMetadata({
                title: currentEp.title || ('第 ' + currentEp.issueId + ' 期 · 晨间口播'),
                artist: '雨梦 · 朝间读物',
                album: formatDateShort(currentEp.date) + ' 晨间简报'
              });
            }
            navigator.mediaSession.setActionHandler('play', function () {
              if (audio) audio.play().catch(function () {});
            });
            navigator.mediaSession.setActionHandler('pause', function () {
              if (audio) audio.pause();
            });
            navigator.mediaSession.setActionHandler('seekbackward', function () {
              seekBy(-15);
            });
            navigator.mediaSession.setActionHandler('seekforward', function () {
              seekBy(15);
            });
          } catch (e) {}
        }

        function setCardStatus(card, msg, isErr) {
          if (!card) return;
          var st = card.querySelector('.ap-status');
          if (!st) return;
          if (!msg) {
            st.textContent = '';
            st.hidden = true;
            st.classList.remove('is-error');
          } else {
            st.textContent = msg;
            st.hidden = false;
            st.classList.toggle('is-error', !!isErr);
          }
        }

        function setRangeFill(rangeEl, pct) {
          if (!rangeEl) return;
          var clamped = Math.max(0, Math.min(100, pct || 0));
          rangeEl.style.setProperty('--ap-pct', clamped.toFixed(2) + '%');
        }

        function observeActiveCard(card) {
          if (cardObserver) {
            cardObserver.disconnect();
            cardObserver = null;
          }
          if (!card) { cardInView = false; updateDockVisibility(); return; }
          if (typeof IntersectionObserver === 'function') {
            cardObserver = new IntersectionObserver(function (entries) {
              if (!entries || !entries.length) return;
              cardInView = entries[0].isIntersecting;
              updateDockVisibility();
            }, { threshold: 0.1 });
            cardObserver.observe(card);
          } else {
            cardInView = true;
            updateDockVisibility();
          }
        }

        function isCardPanelVisible(card) {
          if (!card) return false;
          var panel = card.closest ? card.closest('.issue-panel, #view-latest') : null;
          if (!panel) return false;
          return !panel.hidden;
        }

        function ensureDock() {
          if (dockEl) return dockEl;
          var el = document.createElement('aside');
          el.className = 'audio-mini-dock';
          el.id = 'audio-mini-dock';
          el.setAttribute('aria-label', '正在播放的晨间口播');
          el.hidden = true;
          el.innerHTML =
            '<div class="amd-progress" aria-hidden="true"><div class="amd-progress-fill"></div></div>' +
            '<div class="amd-inner">' +
              '<button type="button" class="amd-play" aria-label="播放或暂停口播">' + SVG_PLAY + '</button>' +
              '<button type="button" class="amd-meta" title="回到正在播放的期次">' +
                '<span class="amd-title">晨间口播</span>' +
                '<span class="amd-time"><span class="amd-cur">00:00</span><span class="ap-sep">/</span><span class="amd-dur">--:--</span></span>' +
              '</button>' +
              '<button type="button" class="amd-rate" aria-label="切换播放倍速" title="切换播放倍速">' + formatRate(currentRate) + '</button>' +
              '<button type="button" class="amd-close" aria-label="关闭迷你播放器" title="暂停并收起">' + SVG_CLOSE + '</button>' +
            '</div>';

          el.querySelector('.amd-play').addEventListener('click', function () {
            if (!currentDate) return;
            togglePlayForDate(currentDate, currentCard);
          });
          el.querySelector('.amd-meta').addEventListener('click', function () {
            if (!currentDate) return;
            jumpToIssueDate(currentDate, true);
          });
          el.querySelector('.amd-rate').addEventListener('click', function () {
            cycleRate();
          });
          el.querySelector('.amd-close').addEventListener('click', function () {
            dockDismissed = true;
            if (audio && !audio.paused) audio.pause();
            updateDockVisibility();
          });

          document.body.appendChild(el);
          dockEl = el;
          return el;
        }

        function updateDockVisibility() {
          if (!dockEl && !(hasStarted && !dockDismissed)) return;
          var shouldShow = !!(hasStarted && !dockDismissed && currentEp &&
            (!isCardPanelVisible(currentCard) || !cardInView));
          var d = ensureDock();
          d.hidden = !shouldShow;
          d.classList.toggle('is-playing', isPlaying);
        }

        function syncProgressOnly() {
          var cur = (audio && isFinite(audio.currentTime)) ? audio.currentTime : 0;
          var dur = (audio && isFinite(audio.duration) && audio.duration > 0)
            ? audio.duration
            : (currentEp && currentEp.duration ? currentEp.duration : NaN);
          var pct = (isFinite(dur) && dur > 0) ? (cur / dur) * 100 : 0;

          if (currentCard) {
            var curEl = currentCard.querySelector('.ap-cur');
            var durEl = currentCard.querySelector('.ap-dur');
            var rangeEl = currentCard.querySelector('.ap-range');
            if (curEl) curEl.textContent = formatTime(cur);
            if (durEl) durEl.textContent = isFinite(dur) ? formatTime(dur) : '--:--';
            if (rangeEl && !rangeEl._dragging) {
              rangeEl.value = String(Math.round(pct * 10));
              rangeEl.setAttribute('aria-valuetext', formatTime(cur) + ' / ' + (isFinite(dur) ? formatTime(dur) : '未知时长'));
              setRangeFill(rangeEl, pct);
            }
          }
          if (dockEl) {
            var fill = dockEl.querySelector('.amd-progress-fill');
            var dCur = dockEl.querySelector('.amd-cur');
            var dDur = dockEl.querySelector('.amd-dur');
            if (fill) fill.style.width = Math.max(0, Math.min(100, pct)).toFixed(2) + '%';
            if (dCur) dCur.textContent = formatTime(cur);
            if (dDur) dDur.textContent = isFinite(dur) ? formatTime(dur) : '--:--';
          }
        }

        function syncUI() {
          // Reset all hydrated cards first
          var keys = Object.keys(cardsByDate);
          for (var i = 0; i < keys.length; i++) {
            var ds = keys[i];
            var card = cardsByDate[ds];
            if (!card) continue;
            var active = (ds === currentDate);
            var playingHere = active && isPlaying;
            card.classList.toggle('is-active', active);
            card.classList.toggle('is-playing', playingHere);
            card.classList.toggle('is-loading', active && isLoading);
            var playBtn = card.querySelector('.ap-play');
            if (playBtn) {
              playBtn.innerHTML = playingHere ? SVG_PAUSE : SVG_PLAY;
              playBtn.setAttribute('aria-pressed', playingHere ? 'true' : 'false');
              playBtn.setAttribute('aria-label', playingHere ? '暂停本期口播' : '播放本期口播');
            }
            var rateBtn = card.querySelector('.ap-rate');
            if (rateBtn) {
              rateBtn.textContent = formatRate(currentRate);
              rateBtn.classList.toggle('is-boosted', currentRate !== 1);
            }
            if (!active) {
              var saved = loadSavedPos(ds);
              var ep = BY_DATE[ds];
              var curEl = card.querySelector('.ap-cur');
              var durEl = card.querySelector('.ap-dur');
              var rangeEl = card.querySelector('.ap-range');
              if (curEl) curEl.textContent = saved > 0 ? formatTime(saved) : '00:00';
              if (durEl) durEl.textContent = (ep && ep.duration) ? formatTime(ep.duration) : '--:--';
              if (rangeEl && !rangeEl._dragging) {
                var p0 = (saved > 0 && ep && ep.duration) ? (saved / ep.duration) * 100 : 0;
                rangeEl.value = String(Math.round(p0 * 10));
                setRangeFill(rangeEl, p0);
              }
            }
          }

          if (dockEl && currentEp) {
            var dPlay = dockEl.querySelector('.amd-play');
            var dTitle = dockEl.querySelector('.amd-title');
            var dRate = dockEl.querySelector('.amd-rate');
            if (dPlay) {
              dPlay.innerHTML = isPlaying ? SVG_PAUSE : SVG_PLAY;
              dPlay.setAttribute('aria-label', isPlaying ? '暂停口播' : '继续播放口播');
            }
            if (dTitle) {
              dTitle.textContent = '第 ' + currentEp.issueId + ' 期 · ' + formatDateShort(currentEp.date) + ' 口播';
            }
            if (dRate) {
              dRate.textContent = formatRate(currentRate);
              dRate.classList.toggle('is-boosted', currentRate !== 1);
            }
            dockEl.classList.toggle('is-playing', isPlaying);
          }

          syncProgressOnly();
        }

        function cycleRate() {
          var idx = RATES.indexOf(currentRate);
          currentRate = RATES[(idx + 1) % RATES.length];
          saveRate(currentRate);
          if (audio) audio.playbackRate = currentRate;
          syncUI();
        }

        function seekBy(deltaSec) {
          if (!audio || !currentDate) return;
          var dur = isFinite(audio.duration) ? audio.duration : 0;
          var next = Math.max(0, (audio.currentTime || 0) + deltaSec);
          if (dur > 0) next = Math.min(dur, next);
          try { audio.currentTime = next; } catch (e) {}
          syncProgressOnly();
        }

        function togglePlayForDate(ds, card) {
          var ep = BY_DATE[ds];
          if (!ep) return;
          var el = ensureAudio();
          var targetCard = card || cardsByDate[ds] || null;

          if (currentDate === ds && el.src) {
            if (el.paused) {
              setCardStatus(targetCard, '', false);
              var p = el.play();
              if (p && typeof p.catch === 'function') {
                p.catch(function () {
                  setCardStatus(targetCard, '音频文件尚未就位或无法加载（' + ep.src + '）', true);
                });
              }
            } else {
              el.pause();
            }
            return;
          }

          // Switch to a different episode
          if (currentDate && !el.paused) {
            savePos(currentDate, el.currentTime);
            el.pause();
          }
          if (currentCard && currentCard !== targetCard) {
            setCardStatus(currentCard, '', false);
          }

          currentDate = ds;
          currentEp = ep;
          currentCard = targetCard;
          observeActiveCard(currentCard);
          setCardStatus(currentCard, '正在加载口播音频…', false);
          el.src = ep.src;
          el.playbackRate = currentRate;
          el.load();
          syncUI();

          var playPromise = el.play();
          if (playPromise && typeof playPromise.catch === 'function') {
            playPromise.catch(function () {
              isPlaying = false;
              isLoading = false;
              setCardStatus(currentCard, '音频文件尚未就位或无法加载（' + ep.src + '）', true);
              syncUI();
            });
          }
        }

        function jumpToIssueDate(ds, scrollToPlayer) {
          if (!ds) return;
          var doScroll = function () {
            if (!scrollToPlayer) return;
            setTimeout(function () {
              var c = cardsByDate[ds];
              if (c && typeof c.scrollIntoView === 'function') {
                c.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }
            }, 120);
          };
          if (typeof window.__showIssue === 'function') {
            var r = window.__showIssue(ds);
            if (r && typeof r.then === 'function') r.then(doScroll);
            else doScroll();
            return;
          }
          var archBtn = document.querySelector('#view-archive .arch-item[data-open-date="' + ds + '"]');
          if (archBtn) {
            archBtn.click();
            doScroll();
          }
        }

        function buildAvailableCard(ds, ep) {
          var card = document.createElement('section');
          card.className = 'audio-player-card';
          card.setAttribute('role', 'region');
          card.setAttribute('aria-label', '第 ' + ep.issueId + ' 期晨间口播');
          card.setAttribute('data-audio-date', ds);
          card.setAttribute('data-audio-issue', ep.issueId);

          var saved = loadSavedPos(ds);
          var initCur = saved > 0 ? formatTime(saved) : '00:00';
          var initDur = ep.duration ? formatTime(ep.duration) : '--:--';
          var subText = formatDateShort(ds) + ' · ' + (ep.note || '可边听边读');

          card.innerHTML =
            '<div class="ap-head">' +
              '<div class="ap-title-group">' +
                '<span class="ap-wave" aria-hidden="true"><i></i><i></i><i></i></span>' +
                '<span class="ap-title">晨间口播</span>' +
                '<span class="ap-badge">第 ' + ep.issueId + ' 期</span>' +
                '<span class="ap-sub">' + subText + '</span>' +
              '</div>' +
              '<div class="ap-time" aria-live="off"><span class="ap-cur">' + initCur + '</span><span class="ap-sep">/</span><span class="ap-dur">' + initDur + '</span></div>' +
            '</div>' +
            '<div class="ap-body">' +
              '<div class="ap-transport">' +
                '<button type="button" class="ap-btn ap-skip" data-skip="-15" aria-label="后退 15 秒" title="后退 15 秒">' + SVG_BACK15 + '<span class="ap-skip-num">15</span></button>' +
                '<button type="button" class="ap-play" aria-label="播放本期口播" aria-pressed="false">' + SVG_PLAY + '</button>' +
                '<button type="button" class="ap-btn ap-skip" data-skip="15" aria-label="前进 15 秒" title="前进 15 秒">' + SVG_FWD15 + '<span class="ap-skip-num">15</span></button>' +
              '</div>' +
              '<div class="ap-scrubber">' +
                '<input type="range" class="ap-range" min="0" max="1000" value="0" step="1" aria-label="播放进度" aria-valuetext="00:00" />' +
              '</div>' +
              '<div class="ap-extras">' +
                '<button type="button" class="ap-rate" aria-label="切换播放倍速" title="切换播放倍速">' + formatRate(currentRate) + '</button>' +
              '</div>' +
            '</div>' +
            /* Quiet meta row: hidden by default; only revealed by the desktop
               two-column front-page rule, where it fills the card to the band height. */
            '<div class="ap-foot" aria-hidden="true">' +
              '<span class="ap-foot-l">' + subText + '</span>' +
              '<span class="ap-foot-r">倍速 ' + formatRate(RATES[0]) + '–' + formatRate(RATES[RATES.length - 1]) + ' · 自动续听</span>' +
            '</div>' +
            '<p class="ap-status" role="status" aria-live="polite" hidden></p>';

          var playBtn = card.querySelector('.ap-play');
          var skipBtns = card.querySelectorAll('.ap-skip');
          var rangeEl = card.querySelector('.ap-range');
          var rateBtn = card.querySelector('.ap-rate');

          playBtn.addEventListener('click', function () {
            togglePlayForDate(ds, card);
          });

          for (var i = 0; i < skipBtns.length; i++) {
            (function (btn) {
              btn.addEventListener('click', function () {
                var delta = parseInt(btn.getAttribute('data-skip'), 10) || 0;
                if (currentDate !== ds) {
                  togglePlayForDate(ds, card);
                  return;
                }
                seekBy(delta);
              });
            })(skipBtns[i]);
          }

          rangeEl.addEventListener('pointerdown', function () { rangeEl._dragging = true; });
          rangeEl.addEventListener('pointerup', function () { rangeEl._dragging = false; });
          rangeEl.addEventListener('change', function () { rangeEl._dragging = false; });
          rangeEl.addEventListener('input', function () {
            var pct = Number(rangeEl.value) / 10;
            setRangeFill(rangeEl, pct);
            if (currentDate === ds && audio && isFinite(audio.duration) && audio.duration > 0) {
              try { audio.currentTime = (pct / 100) * audio.duration; } catch (e) {}
              syncProgressOnly();
            }
          });

          rateBtn.addEventListener('click', function () {
            cycleRate();
          });

          cardsByDate[ds] = card;
          return card;
        }

        function buildEmptyCard(ds, issueNo) {
          var card = document.createElement('aside');
          card.className = 'audio-player-card audio-player-empty';
          card.setAttribute('aria-label', '本期晨间口播状态');
          card.setAttribute('data-audio-date', ds || '');
          if (issueNo) card.setAttribute('data-audio-issue', issueNo);

          var ctaHtml = '';
          if (MANIFEST && MANIFEST.count > 0 && MANIFEST.latestDate) {
            var label = MANIFEST.rangeLabel ? ('已上线 ' + MANIFEST.rangeLabel + ' 期') : '去听已上线期次';
            ctaHtml = '<button type="button" class="ap-empty-cta" data-audio-jump="' + MANIFEST.latestDate + '">' + label + ' →</button>';
          }

          card.innerHTML =
            '<div class="ap-empty-row">' +
              '<div class="ap-empty-main">' +
                '<span class="ap-empty-icon" aria-hidden="true">' + SVG_HEADPHONES + '</span>' +
                '<span class="ap-empty-title">晨间口播</span>' +
                '<span class="ap-empty-sep" aria-hidden="true">·</span>' +
                '<span class="ap-empty-note">本期暂未上线口播音频</span>' +
              '</div>' +
              ctaHtml +
            '</div>';

          var jumpBtn = card.querySelector('.ap-empty-cta');
          if (jumpBtn) {
            jumpBtn.addEventListener('click', function () {
              var targetDate = jumpBtn.getAttribute('data-audio-jump');
              if (targetDate) jumpToIssueDate(targetDate, true);
            });
          }
          return card;
        }

        function insertCardIntoPanel(panel, card) {
          var lead = panel.querySelector('.lead-in');
          if (lead && lead.parentNode) {
            lead.insertAdjacentElement('afterend', card);
            return;
          }
          var quickread = panel.querySelector('.quickread');
          if (quickread && quickread.parentNode) {
            quickread.insertAdjacentElement('beforebegin', card);
            return;
          }
          var firstBlk = panel.querySelector('section.blk');
          if (firstBlk && firstBlk.parentNode) {
            firstBlk.insertAdjacentElement('beforebegin', card);
            return;
          }
          var secnav = panel.querySelector('.secnav');
          if (secnav && secnav.parentNode) {
            secnav.insertAdjacentElement('afterend', card);
            return;
          }
          panel.appendChild(card);
        }

        function hydrateAudioPanel(panel, dsHint) {
          if (!panel || panel.querySelector('.audio-player-card')) return;
          if (!(panel.id === 'view-latest' || /^view-\d{4}-\d{2}-\d{2}$/.test(panel.id))) return;
          var ds = getPanelDate(panel, dsHint);
          if (!ds) return;
          var ep = BY_DATE[ds];
          var issueNo = ISSUE_NO_BY_DATE[ds] || (ep && ep.issueId) || '';
          var card = ep ? buildAvailableCard(ds, ep) : buildEmptyCard(ds, issueNo);
          insertCardIntoPanel(panel, card);
          if (ds === currentDate && ep) {
            currentCard = card;
            observeActiveCard(card);
            syncUI();
          }
        }

        function decorateArchiveAudioBadges() {
          var arch = document.getElementById('view-archive');
          if (!arch) return;
          var items = arch.querySelectorAll('.arch-item[data-open-date]');
          for (var i = 0; i < items.length; i++) {
            var btn = items[i];
            var ds = btn.getAttribute('data-open-date');
            if (!ds || !BY_DATE[ds]) continue;
            if (btn.querySelector('.arch-audio-badge')) continue;
            var badge = document.createElement('span');
            badge.className = 'arch-audio-badge';
            badge.textContent = '口播';
            badge.setAttribute('title', '本期提供晨间口播音频');
            var go = btn.querySelector('.go');
            if (go && go.parentNode === btn) {
              btn.insertBefore(badge, go);
            } else {
              btn.appendChild(badge);
            }
          }
        }

        // Watch panel visibility switches so the mini-dock appears/hides accurately
        function observePanelVisibility() {
          var main = document.getElementById('main');
          if (!main || typeof MutationObserver !== 'function') return;
          var mo = new MutationObserver(function () {
            if (hasStarted) updateDockVisibility();
          });
          mo.observe(main, { attributes: true, attributeFilter: ['hidden'], subtree: true });
        }

        // Boot: hydrate all issue panels currently in DOM + decorate archive
        function init() {
          var latest = document.getElementById('view-latest');
          if (latest) hydrateAudioPanel(latest);
          var panels = document.querySelectorAll('.issue-panel');
          for (var i = 0; i < panels.length; i++) {
            hydrateAudioPanel(panels[i]);
          }
          decorateArchiveAudioBadges();
          observePanelVisibility();
        }

        window.__hydrateAudioPanel = hydrateAudioPanel;
        window.__audioPlayer = {
          playDate: function (ds) { togglePlayForDate(ds, cardsByDate[ds] || null); },
          pause: function () { if (audio && !audio.paused) audio.pause(); },
          getState: function () {
            return {
              currentDate: currentDate,
              isPlaying: isPlaying,
              rate: currentRate,
              manifestCount: MANIFEST.count || 0,
              rangeLabel: MANIFEST.rangeLabel || ''
            };
          }
        };

        if (document.readyState === 'complete') {
          init();
        } else {
          document.addEventListener('DOMContentLoaded', init);
        }
      })();

/* === [P6-T04] Build Version & Manifest Consistency Guard === */
(function () {
  var metaEl = document.querySelector('meta[name="build-version"]');
  var pageVersion = metaEl ? metaEl.getAttribute('content') : (window.__BUILD_VERSION__ || '');
  var appJsVersion = typeof window.__APP_JS_VERSION__ === 'string' ? window.__APP_JS_VERSION__ : pageVersion;

  function markVersionMismatchDegraded(detail) {
    /* 刷新后仍不一致或无法安全记录刷新状态时静默降级：最新一期继续可读，
       受版本冲突影响的历史索引不再被当作已验证数据使用，也不弹横幅。 */
    window.__VERSION_MISMATCH_DEGRADED__ = detail;
    window.__MANIFEST_DEGRADED__ = true;
    if (document.documentElement) document.documentElement.setAttribute('data-version-mismatch', '1');
  }
  function handleVersionMismatch(detail) {
    /* 版本不一致多为缓存；同一 HTML 版本只自动刷新一次，避免不同
       detail 组合造成反复刷新。sessionStorage 不可用时不冒险刷新，
       直接静默降级，防止无记录的刷新循环。 */
    try {
      var k = 'bosen_ver_reload_' + (pageVersion || detail);
      if (!sessionStorage.getItem(k)) {
        sessionStorage.setItem(k, '1');
        location.reload();
        return true;
      }
    } catch (e) {}
    markVersionMismatchDegraded(detail);
    return false;
  }

  // 1. 校验关键 JS (app.js) 与宿主 index.html 版本是否一致
  if (pageVersion && appJsVersion && pageVersion !== appJsVersion) {
    handleVersionMismatch('HTML=' + pageVersion + ' / app.js=' + appJsVersion);
  }

  // 2. 校验业务导航索引 (data/issues-manifest.json) 版本一致性（仅在 split-static 模式下异步核验）
  // file:// 下 fetch 不支持 file: 协议（会报控制台错误），直接静默降级为原生静态 DOM 导航（与 search.js 守护一致）。
  // [95+ L2] manifest 请求由 window.__MANIFEST_PROMISE__ 共享：ensurePanel 取期文件
  // 前先读同一份 manifest，同一页面只发一次请求。
  if (window.location.protocol === 'file:') {
    window.__MANIFEST_DEGRADED__ = true;
  } else if (!window.__MONOLITH_MODE__ && pageVersion && typeof window.fetch === 'function') {
    /* R2-O110: same 15s timeout as part-05 (defined earlier in
       app.js); fall back to plain fetch if it is unavailable. */
    window.__MANIFEST_PROMISE__ = (window.__fetchWithTimeout
      ? window.__fetchWithTimeout('./data/issues-manifest.json?v=' + encodeURIComponent(pageVersion), {cache:'no-store'}, 15000)
      : window.fetch('./data/issues-manifest.json?v=' + encodeURIComponent(pageVersion), {cache:'no-store'}))
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (manifest) {
        if (!manifest || typeof manifest.buildVersion !== 'string' || manifest.buildVersion !== pageVersion) {
          /* R2-O109: a manifest without buildVersion is not verified
             either (same contract as collections/search-index). */
          handleVersionMismatch('HTML=' + pageVersion + ' / manifest=' + (manifest && manifest.buildVersion));
          /* 无论正在刷新还是已降级，都不把版本不一致的 manifest
             暴露为已验证索引；最新一期仍可直接阅读。 */
          window.__MANIFEST_PROMISE__ = null;
          return null;
        }
        window.__VERIFIED_MANIFEST__ = manifest; window.__MANIFEST_DEGRADED__ = false; 
        return manifest;
      })
      .catch(function () {
        // 降级边界：manifest 校验请求失败（如 file:// 跨域或断网）时静默降级，
        // ensurePanel 无法取期文件路径，只读已内联的最新一期与静态导航，不阻断阅读。
        window.__MANIFEST_DEGRADED__ = true;
        window.__MANIFEST_PROMISE__ = null;
        return null;
      });
  }

  window.YumengApp = Object.freeze({
    getBuildVersion: function () { return pageVersion; },
    getAppJsVersion: function () { return appJsVersion; },
    getDeployMode: function () { return document.documentElement.getAttribute('data-deploy-mode') || 'split-static'; },
    isMonolith: function () { return Boolean(window.__MONOLITH_MODE__); }
  });
})();
