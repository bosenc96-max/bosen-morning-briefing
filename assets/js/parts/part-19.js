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
