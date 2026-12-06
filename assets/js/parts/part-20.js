      /* Floating function menu 2026-11-11 (additive): the back-to-top
         circle is now an expandable function button. Tapping it opens
         the menu above it; tapping it again, tapping anywhere else,
         or pressing Escape closes the menu. The menu holds seven
         items; every item reuses the site's existing controls,
         so behaviour is identical to the top tabs / search box:
           - the 往期归档 / 合集 / 本周回顾 / 号外合集 / 每日一漫 items
             click the matching top tab buttons;
           - 回到顶部 scrolls to the top, as the old button did;
           - 搜索简报 scrolls to the top and focuses the search box.
         (The site's own dark-mode toggle and per-issue share
         controls live in the issue toolbars, not in this menu.)
         The circle keeps the old show/hide rule (the UX script adds
         .visible past ~400px and it then stays); when the reader
         returns near the top the menu closes with the button. */
      (function () {
        var btn = document.getElementById('back-to-top');
        var menu = document.getElementById('fab-menu');
        if (!btn || !menu) { return; }
        var ICON_UP = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m5 12 7-7 7 7"/><path d="M12 19V5"/></svg>';
        var ICON_X = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';

        function isOpen() { return !menu.hidden; }
        /* 包三 P3-01：只换按钮里的 SVG 图标，绝不动后面的
           <span class="fab-label">菜单</span>——旧版用 innerHTML
           整段替换，第一次开关菜单就把「菜单」两个字永久删掉了。 */
        function setBtnIcon(html) {
          var svg = btn.querySelector('svg');
          if (svg) { svg.outerHTML = html; return; }
          btn.insertAdjacentHTML('afterbegin', html);
        }
        function openMenu() {
          menu.hidden = false;
          btn.setAttribute('aria-expanded', 'true');
          btn.setAttribute('aria-label', '关闭快捷功能菜单');
          btn.title = '关闭菜单';
          setBtnIcon(ICON_X);
          /* R2-O042: menu items precede the trigger in DOM order, so
             forward Tab from the trigger would leave the document;
             move focus to the first visible item on open. */
          var first = menu.querySelector('.fab-item:not([hidden])');
          if (first) { first.focus(); }
        }
        function closeMenu() {
          if (menu.hidden) { return; }
          /* R2-O134: if keyboard focus sits inside the menu, hiding
             it would drop focus to body. Return it to the trigger
             while the trigger is visible; near the top the trigger
             hides too, so land on #main instead. Focus outside the
             menu (mouse dismissal) is never touched. Item actions
             that move focus themselves run after this and win. */
          var hadFocus = menu.contains(document.activeElement);
          menu.hidden = true;
          btn.setAttribute('aria-expanded', 'false');
          btn.setAttribute('aria-label', '打开快捷功能菜单');
          btn.title = '快捷功能';
          setBtnIcon(ICON_UP);
          if (hadFocus) {
            if (btn.classList.contains('visible') && btn.offsetParent !== null) {
              btn.focus();
            } else if (typeof window.__focusSection === 'function') {
              window.__focusSection(document.getElementById('main'));
            }
          }
        }
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          if (isOpen()) { closeMenu(); } else { openMenu(); }
        });
        menu.addEventListener('click', function (e) { e.stopPropagation(); });
        document.addEventListener('click', function () { closeMenu(); });
        document.addEventListener('keydown', function (e) {
          if (e.key !== 'Escape' || !isOpen()) { return; }
          /* R2-O270: focus destination is closeMenu()'s job alone
             (O134 guard); never force btn.focus() afterwards.
             preventDefault only when focus was inside the menu or
             on the trigger, so Escape elsewhere keeps its meaning
             (same contract as O224/O245/O260). */
          var insideMenuOrBtn = menu.contains(document.activeElement) ||
            document.activeElement === btn;
          if (insideMenuOrBtn) { e.preventDefault(); }
          closeMenu();
        });
        /* Back near the top the button itself hides — the menu goes
           with it, so it can never float open over the masthead. */
        window.addEventListener('scroll', function () {
          if (window.scrollY <= 400) { closeMenu(); }
        }, { passive: true });
        function clickTab(id) {
          var t = document.getElementById(id);
          if (t) { t.click(); t.focus(); } /* R2-O043: focus follows the switch */
        }
        window.clickTab = clickTab; /* 03-01: About 页「栏目与专题」入口用 inline onclick 调用 */
        var actions = {
          top: function () {
            window.scrollTo({ top: 0, behavior: (window.__scrollBehavior ? window.__scrollBehavior() : 'smooth') }); /* R2-O044 */
            /* R2-O043: trigger hides at the top; land focus on #main. */
            if (typeof window.__focusSection === 'function') {
              window.__focusSection(document.getElementById('main'));
            }
          },
          latest: function () { clickTab('tab-latest'); },
          archive: function () { clickTab('tab-archive'); },
          collections: function () { clickTab('tab-collections'); },
          weekly: function () { clickTab('tab-weekly'); },
          breaking: function () { clickTab('tab-breaking'); },
          anime: function () { clickTab('tab-anime'); },
          agent: function () { clickTab('tab-agent'); },
          about: function () { clickTab('tab-about'); },
          tutorial: function () { window.location.href = 'tutorial-antigravity.html'; },
          theme: function () {
            if (typeof window.toggleSiteTheme === 'function') { window.toggleSiteTheme(); }
            btn.focus(); /* R2-O043: return focus to the trigger */
          },
          toc: function () { if (typeof window.openRailTocPanel === 'function') { window.openRailTocPanel(); } },
          search: function () {
            var input = document.getElementById('site-search-input');
            window.scrollTo({ top: 0, behavior: (window.__scrollBehavior ? window.__scrollBehavior() : 'smooth') }); /* R2-O044 */
            /* [95+ L2] FAB 搜索动作是四处懒加载触发之一：点它即预拉索引
               （随后聚焦输入框也会触发 part-09 的 focus 监听，同一份 Promise 防重复）。 */
            if (typeof window.ensureSearchIndex === 'function') { window.ensureSearchIndex(); }
            if (input) {
              input.focus();
              /* R2-O133 residual: the 420ms re-focus must not steal
                 focus back (or re-pop the soft keyboard) after the
                 reader deliberately blurred (focus back on body):
                 only re-focus while focus is still on the input,
                 same nav epoch, input visible; blur cancels outright. */
              var startEpoch = (typeof window.__getNavEpoch === 'function')
                ? window.__getNavEpoch() : undefined;
              var refocusTimer = window.setTimeout(function () {
                if (startEpoch !== undefined && typeof window.__getNavEpoch === 'function' &&
                    window.__getNavEpoch() !== startEpoch) { return; }
                if (input.closest && input.closest('[hidden]')) { return; }
                if (document.activeElement !== input) { return; }
                input.scrollIntoView({ behavior: (window.__scrollBehavior ? window.__scrollBehavior() : 'smooth'), block: 'center', inline: 'nearest' }); /* R2-O044 */
                input.focus();
              }, 420);
              input.addEventListener('blur', function () {
                window.clearTimeout(refocusTimer);
              }, { once: true });
            }
          }
        };
        var items = menu.querySelectorAll('.fab-item');
        for (var i = 0; i < items.length; i++) {
          items[i].addEventListener('click', function () {
            var fn = actions[this.getAttribute('data-fab')];
            closeMenu();
            if (fn) { fn(); }
          });
        }
      })();
