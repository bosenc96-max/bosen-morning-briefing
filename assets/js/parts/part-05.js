      (function () {
        var tabLatest = document.getElementById('tab-latest');
        var tabArchive = document.getElementById('tab-archive');
        var viewLatest = document.getElementById('view-latest');
        var viewArchive = document.getElementById('view-archive');
        var panels = document.querySelectorAll('.issue-panel');

        function hideAll() {
          viewLatest.hidden = true;
          viewArchive.hidden = true;
          for (var i = 0; i < panels.length; i++) { panels[i].hidden = true; }
        }
        function setTabs(latestActive) {
          tabLatest.setAttribute('aria-selected', latestActive ? 'true' : 'false');
          tabArchive.setAttribute('aria-selected', latestActive ? 'false' : 'true');
        }
        /* Scroll memory 2026-11-17 (additive): remember each view's scroll
           position; returning to a view restores it, first visit goes to
           top. Shared on window so the collections/breaking scripts use
           the same map. The landing view is view-latest (a #date deep
           link re-keys it via showIssue on load). */
        window.__scrollMemory = window.__scrollMemory || {};
        window.__scrollView = window.__scrollView || 'view-latest';
        window.rememberScroll = function () {
          if (window.__scrollView) { window.__scrollMemory[window.__scrollView] = window.scrollY; }
        };
        window.settleScroll = function (key) {
          var y = window.__scrollMemory[key];
          window.__scrollView = key;
          if (window.__skipNextSettleScroll) { window.__skipNextSettleScroll = false; return; }
          if (typeof y === 'number') { window.scrollTo(0, y); }
          else { window.scrollTo({ top: 0, behavior: 'smooth' }); }
        };
        function showLatest(fromOrigin) {
          if (!fromOrigin) {
            issueOrigin = 'archive';
            applyBackLabels();
          }
          rememberScroll();
          hideAll(); viewLatest.hidden = false; setTabs(true);
          settleScroll('view-latest');
        }
        function showArchive() {
          rememberScroll();
          hideAll(); viewArchive.hidden = false; setTabs(false);
          settleScroll('view-archive');
        }
        function showIssue(date) {
          if (date === '2026-12-04') { showLatest(issueOrigin !== 'archive'); return; }
          var p = document.getElementById('view-' + date);
          if (!p) { showArchive(); return; }
          rememberScroll();
          hideAll(); p.hidden = false; setTabs(false);
          settleScroll('view-' + date);
        }
        tabLatest.addEventListener('click', function () { showLatest(false); });
        tabArchive.addEventListener('click', showArchive);

        /* Keyboard navigation on the tab list (batch 1, 2026-12-01, O3):
           ArrowRight/ArrowLeft move focus and activate the next/previous
           tab (wrapping), Home/End jump to the first/last tab. */
        (function () {
          var tabOrder = ['tab-latest', 'tab-archive', 'tab-collections', 'tab-weekly', 'tab-breaking', 'tab-about'];
          var tablist = document.querySelector('.tabs-scroll[role="tablist"]');
          if (!tablist) { return; }
          tablist.addEventListener('keydown', function (e) {
            var cur = document.activeElement;
            if (!cur || cur.getAttribute('role') !== 'tab') { return; }
            var idx = tabOrder.indexOf(cur.id);
            if (idx === -1) { return; }
            var next = -1;
            if (e.key === 'ArrowRight') { next = (idx + 1) % tabOrder.length; }
            else if (e.key === 'ArrowLeft') { next = (idx - 1 + tabOrder.length) % tabOrder.length; }
            else if (e.key === 'Home') { next = 0; }
            else if (e.key === 'End') { next = tabOrder.length - 1; }
            else { return; }
            e.preventDefault();
            var el = document.getElementById(tabOrder[next]);
            if (el) { el.focus(); el.click(); }
          });
        })();

        var archItems = document.querySelectorAll('.arch-item');
        for (var i = 0; i < archItems.length; i++) {
          archItems[i].addEventListener('click', function () {
            if (window.__originNavFlag) {
              window.__originNavFlag = false; /* this click IS the collections / weekly entry's own navigation */
            } else {
              issueOrigin = 'archive';
              applyBackLabels();
            }
            showIssue(this.getAttribute('data-open-date'));
          });
        }
        var issueOrigin = 'archive';
        var backLabels = { archive: '← 返回归档', collections: '← 返回合集', weekly: '← 返回本周回顾', anime: '← 返回每日一漫', agent: '← 返回 Agent 合集' };
        function applyBackLabels() {
          var tops = document.querySelectorAll('.tab-btn.back-archive');
          for (var b = 0; b < tops.length; b++) {
            tops[b].textContent = backLabels[issueOrigin];
            if (tops[b].classList.contains('latest-origin-back')) {
              tops[b].hidden = (issueOrigin === 'archive');
            }
          }
        }
        window.__setIssueOrigin = function (src) {
          issueOrigin = (src === 'collections' || src === 'weekly' || src === 'anime' || src === 'agent') ? src : 'archive';
          window.__originNavFlag = true;
          applyBackLabels();
        };
        function goBack() {
          if (issueOrigin === 'collections') {
            var tc = document.getElementById('tab-collections');
            if (tc) { tc.click(); return; }
          }
          if (issueOrigin === 'weekly') {
            var tw = document.getElementById('tab-weekly');
            if (tw) { tw.click(); return; }
          }
          if (issueOrigin === 'anime') {
            var ta = document.getElementById('tab-anime');
            if (ta) { ta.click(); return; }
          }
          if (issueOrigin === 'agent') {
            var tg = document.getElementById('tab-agent');
            if (tg) { tg.click(); return; }
          }
          showArchive();
        }
        var backBtns = document.querySelectorAll('.back-archive');
        for (var j = 0; j < backBtns.length; j++) {
          backBtns[j].addEventListener('click', function () {
            if (this.classList.contains('tab-btn')) { goBack(); } else { showArchive(); }
          });
        }
        var issueNavBtns = document.querySelectorAll('.issue-nav-btn[data-nav-date]');
        for (var k = 0; k < issueNavBtns.length; k++) {
          issueNavBtns[k].addEventListener('click', function () {
            showIssue(this.getAttribute('data-nav-date'));
          });
        }
      })();
