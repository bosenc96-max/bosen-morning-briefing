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
        for (var i = 0; i < navs.length; i++) {
          var spacer = document.createElement('div');
          spacer.className = 'secnav-pin-spacer';
          spacer.setAttribute('aria-hidden', 'true');
          navs[i].parentNode.insertBefore(spacer, navs[i]);
          items.push({ nav: navs[i], spacer: spacer, pinned: false });
        }
        function update() {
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
            var docTop = top + window.scrollY;
            if (window.scrollY >= docTop - 0.5) {
              if (!it.pinned) {
                it.spacer.style.height = '78px';
                it.nav.classList.add('pinned');
                it.pinned = true;
              }
              it.nav.style.left = it.spacer.getBoundingClientRect().left + 'px';
              it.nav.style.width = it.spacer.getBoundingClientRect().width + 'px';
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
