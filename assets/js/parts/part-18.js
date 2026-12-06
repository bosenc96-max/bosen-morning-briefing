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
        /* [95+ P3-I1] 首屏 IIFE 抽成可重入函数：拆分后号外面板按需加载，
           解析时可能只有占位 div（无 #breaking-list），绑定改由 hydrateExtra
           在面板就位后调 window.__wireBreakingPanel(panel) 重建；
           dataset.brkBound 守卫防重复绑定（与 dataset.navBound 同款）。
           解析时仍立即调一次，内联/monolith 树行为不变。 */
        function wireBreakingPanel(panel) {
          var view = panel || document.getElementById('view-breaking');
          if (!view) { return; }
          var list = view.querySelector('#breaking-list');
          var detail = view.querySelector('#breaking-detail');
          if (!list || !detail) { return; }
          if (view.dataset.brkBound) { return; }
          view.dataset.brkBound = '1';
          var items = detail.querySelectorAll('.brk-item');
          function showList() {
            if (typeof window.__userNav === 'function') { window.__userNav(); } /* R2-O008 (route tab click is __routeDriving-exempt) */
            detail.hidden = true;
            list.hidden = false;
          }
          function openItem(id) {
            /* [R2-O268] 先验目标存在再改状态：无效 id 零状态变更。 */
            var target = null;
            for (var i = 0; i < items.length; i++) {
              if (items[i].id === id) { target = items[i]; break; }
            }
            if (!target) {
              if (typeof window.__showLoadStatus === 'function') {
                window.__showLoadStatus('error', '未找到对应号外正文。');
              }
              return;
            }
            for (var j = 0; j < items.length; j++) {
              items[j].hidden = items[j] !== target;
            }
            if (typeof window.__userNav === 'function') { window.__userNav(); } /* R2-O008: 号外 detail switch is user navigation */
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
                /* [95+ P3-patch F1] 站内返回回列表不得新增历史记录：单篇是站内从
                   列表点开的（前一条记录就是列表），直接 history.back()，随后
                   popstate 路由切回列表，前进仍可逐级回到单篇；直达进来的单篇
                   （前一条不是站内列表），用 replaceState 把当前条目换成
                   #breaking。两种路径都不再触发 mo 的 scheduleHistorySync 补推
                   （history.back() 时 URL 已是 #breaking；replaceState 后
                   nextHash === lastRecordedHash，直接返回）。 */
                if (typeof window.__brkCanHistoryBack === 'function' && window.__brkCanHistoryBack()) {
                  window.history.back();
                } else {
                  showList();
                  if (typeof window.__replaceHistoryHash === 'function') { window.__replaceHistoryHash('#breaking'); }
                  settleScroll('view-breaking');
                }
                return;
              }
              var openId = (t.getAttribute && t.getAttribute('data-brk-open')) || null;
              if (openId) { openItem(openId); return; }
              t = t.parentNode;
            }
          });
          /* [R2-O269] tab 监听全局只绑一次，回调动态定位当前面板，
             水合回滚重试不再叠加旧闭包监听器。 */
          var tab = document.getElementById('tab-breaking');
          if (tab && !tab.dataset.brkTabWired) {
            tab.dataset.brkTabWired = '1';
            tab.addEventListener('click', function () {
              var cur = document.getElementById('view-breaking');
              if (!cur) { return; }
              var curList = cur.querySelector('#breaking-list');
              var curDetail = cur.querySelector('#breaking-detail');
              if (!curList || !curDetail) { return; }
              if (typeof window.__userNav === 'function') { window.__userNav(); }
              curDetail.hidden = true;
              curList.hidden = false;
            });
          }
        }
        window.__wireBreakingPanel = wireBreakingPanel;
        wireBreakingPanel(document.getElementById('view-breaking'));
      })();
