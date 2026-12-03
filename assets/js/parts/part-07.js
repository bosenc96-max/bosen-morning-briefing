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
