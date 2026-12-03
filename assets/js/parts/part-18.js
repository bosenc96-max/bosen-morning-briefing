      /* 号外合集列表式 2026-11-12 (additive): the 号外合集 view
         opens on the list (#breaking-list, one row per extra:
         badge + title + date + one-line summary). Tapping a row
         swaps the list for that extra's full text
         (#breaking-detail, only the tapped .brk-item shown);
         the 「← 返回号外合集」 buttons above and below the
         article swap back. Re-clicking the 号外合集 tab (top tabs
         or the floating menu, which clicks the same tab) always
         lands back on the list.
         2026-11-13 hardening: all clicks inside the view are
         handled by ONE delegated listener on #view-breaking, so
         the rows and both back buttons (and any future extra's)
         can never end up unwired; and the top back button sits in
         a sticky bar (.brk-backbar) that stays pinned to the top
         of the viewport for the whole article, so the way back to
         the list is on screen at every scroll depth. */
      (function () {
        var view = document.getElementById('view-breaking');
        var list = document.getElementById('breaking-list');
        var detail = document.getElementById('breaking-detail');
        if (!view || !list || !detail) { return; }
        var items = detail.querySelectorAll('.brk-item');
        function showList() {
          detail.hidden = true;
          list.hidden = false;
        }
        function openItem(id) {
          var found = false;
          for (var i = 0; i < items.length; i++) {
            var on = items[i].id === id;
            items[i].hidden = !on;
            if (on) { found = true; }
          }
          if (!found) { return; }
          rememberScroll();
          list.hidden = true;
          detail.hidden = false;
          settleScroll('brk-detail:' + id);
        }
        view.addEventListener('click', function (e) {
          var t = e.target;
          while (t && t !== view) {
            if (t.classList && t.classList.contains('brk-back')) {
              rememberScroll();
              showList();
              settleScroll('view-breaking');
              return;
            }
            var openId = (t.getAttribute && t.getAttribute('data-brk-open')) || null;
            if (openId) { openItem(openId); return; }
            t = t.parentNode;
          }
        });
        var tab = document.getElementById('tab-breaking');
        if (tab) { tab.addEventListener('click', showList); }
      })();
