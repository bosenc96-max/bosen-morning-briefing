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
          var spacer = document.createElement('div');
          spacer.className = 'secnav-pin-spacer';
          spacer.setAttribute('aria-hidden', 'true');
          nav.parentNode.insertBefore(spacer, nav);
          items.push({ nav: nav, spacer: spacer, pinned: false });
        }
        window.__pinSecnav = pinSecnav;
        /* R2-O150: idempotent unregister for hydration rollback and
           future panel eviction (O149) — drop pin items owned by
           the panel so update() stops traversing detached bars. */
        window.__unpinSecnav = function (panel) {
          if (!panel || !panel.contains) { return; }
          items = items.filter(function (it) {
            return !panel.contains(it.nav) && !panel.contains(it.spacer);
          });
        };
        for (var i = 0; i < navs.length; i++) {
          pinSecnav(navs[i]);
        }
        function getTabsH() {
          var v = window.getComputedStyle(document.documentElement).getPropertyValue('--tabs-h');
          var n = parseFloat(v);
          return isNaN(n) ? 0 : n;
        }
        function update() {
          var tabsH = getTabsH();
          for (var i = 0; i < items.length; i++) {
            var it = items[i];
            if (it.spacer.getClientRects().length === 0) {
              if (it.pinned) {
                it.nav.classList.remove('pinned');
                it.nav.style.left = '';
                it.nav.style.width = '';
                it.spacer.style.height = '0px';
                it.pinned = false;
              }
              continue;
            }
            var top = it.spacer.getBoundingClientRect().top;
            if (top <= tabsH + 0.5) {
              if (!it.pinned) {
                var cs = window.getComputedStyle(it.nav);
                var h = it.nav.offsetHeight + (parseFloat(cs.marginTop) || 0) + (parseFloat(cs.marginBottom) || 0);
                it.spacer.style.height = h + 'px';
                it.nav.classList.add('pinned');
                it.pinned = true;
              }
              var rect = it.spacer.getBoundingClientRect();
              it.nav.style.left = rect.left + 'px';
              it.nav.style.width = rect.width + 'px';
            } else if (it.pinned) {
              it.nav.classList.remove('pinned');
              it.nav.style.left = '';
              it.nav.style.width = '';
              it.spacer.style.height = '0px';
              it.pinned = false;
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
        window.addEventListener('resize', update);
        update();
      })();
