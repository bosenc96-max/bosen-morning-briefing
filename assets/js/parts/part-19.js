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
        if (document.readyState === 'loading') {
          document.addEventListener('DOMContentLoaded', init);
        } else { init(); }
      })();
