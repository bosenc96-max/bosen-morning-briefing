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
