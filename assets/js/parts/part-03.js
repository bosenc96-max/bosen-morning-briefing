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
