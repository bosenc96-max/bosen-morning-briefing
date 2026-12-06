      /* Section-nav right-edge fade state (additive): the strip's fade
         mask (see .secnav-scroll in the stylesheet) is lifted as soon
         as the strip is scrolled to its end — or does not overflow at
         all — so the final section name is never faded. Re-checked on
         scroll, on resize, and after view switches (a hidden view's
         strip measures 0 wide until it is shown). */
      (function () {
        var strips = [];
        function upd(s) {
          var end = s.scrollLeft + s.clientWidth >= s.scrollWidth - 2;
          s.classList.toggle('at-end', end);
        }
        function refresh() {
          for (var i = 0; i < strips.length; i++) { upd(strips[i]); }
        }
        function init() {
          strips = Array.prototype.slice.call(document.querySelectorAll('.secnav-scroll'));
          for (var i = 0; i < strips.length; i++) {
            (function (s) {
              s.addEventListener('scroll', function () { upd(s); }, { passive: true });
            })(strips[i]);
          }
          refresh();
          window.addEventListener('resize', refresh);
          document.addEventListener('click', function () { setTimeout(refresh, 60); });
        }
        /* [95+ L2] 单条 strip 补注册：ensurePanel 水合新加载的期面板时复用；
           推入 strips、绑 scroll 监听、立即 upd 一次（已注册过的 strip 不重复推）。 */
        window.__registerSecnavStrip = function (strip) {
          if (!strip || strips.indexOf(strip) !== -1) { return; }
          strips.push(strip);
          strip.addEventListener('scroll', function () { upd(strip); }, { passive: true });
          upd(strip);
        };
        /* R2-O150: idempotent unregister (rollback / O149 eviction). */
        window.__unregisterSecnavStrip = function (panel) {
          if (!panel || !panel.contains) { return; }
          strips = strips.filter(function (s) { return !panel.contains(s); });
        };
        if (document.readyState === 'loading') {
          document.addEventListener('DOMContentLoaded', init);
        } else { init(); }
      })();
