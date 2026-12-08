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
