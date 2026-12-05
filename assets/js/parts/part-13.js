      /* Per-issue footer date 2026-11-09b (additive): the page footer
         names the issue currently open, so an archive issue no longer
         carries the latest issue's date. Follows the same clicks the
         view switcher uses (archive entries, prev/next buttons, the
         最新简报 tab, and #YYYY-MM-DD deep links). */
      (function () {
        var el = document.getElementById('footer-issue-date');
        var line = document.getElementById('footer-issue-line');
        if (!el) { return; }
        var cut = document.getElementById('footer-cutoff');
        var WD = ['日', '一', '二', '三', '四', '五', '六'];
        var latestBtn = document.querySelector('#view-latest .copy-link-btn[data-copy-date]');
        var LATEST = latestBtn ? latestBtn.getAttribute('data-copy-date') : ((document.querySelector('.arch-item[data-open-date]')||{}).getAttribute ? document.querySelector('.arch-item[data-open-date]').getAttribute('data-open-date') : '');
        function fmt(ds) {
          var p = ds.split('-');
          var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
          if (isNaN(d.getTime())) { return; }
          el.textContent = p[0] + ' 年 ' + Number(p[1]) + ' 月 ' + Number(p[2]) + ' 日（星期' + WD[d.getDay()] + '）';
          if (cut) { cut.textContent = ds >= '2026-11-11' ? '11:00' : (ds === '2026-11-08' ? '17:00' : '08:10'); }
        }
        function syncFooter() {
          var panels = document.querySelectorAll('main.wrap > [role="tabpanel"]');
          var active = null;
          for (var i = 0; i < panels.length; i++) {
            if (!panels[i].hidden) { active = panels[i]; break; }
          }
          if (!active) { return; }
          if (active.id === 'view-latest') {
            if (line) { line.hidden = false; }
            fmt(LATEST);
          } else {
            var m = active.id.match(/^view-(\d{4}-\d{2}-\d{2})$/);
            if (m) {
              if (line) { line.hidden = false; }
              fmt(m[1]);
            } else {
              if (line) { line.hidden = false; }
              fmt(LATEST);
            }
          }
        }
        window.syncFooterDate = syncFooter;
        if (window.MutationObserver) {
          var fmo = new MutationObserver(syncFooter);
          var panels = document.querySelectorAll('main.wrap > [role="tabpanel"]');
          for (var i = 0; i < panels.length; i++) {
            fmo.observe(panels[i], { attributes: true, attributeFilter: ['hidden'] });
          }
        }
        /* [95+ L2] fmo 补注册：ensurePanel 水合新加载的期面板时复用，页脚日期跟随新面板。 */
        window.__part13ObservePanel = function (panel) {
          if (window.MutationObserver && typeof fmo !== 'undefined' && fmo) {
            fmo.observe(panel, { attributes: true, attributeFilter: ['hidden'] });
          }
        };
        syncFooter();
      })();
      /* Footer quick links (batch 1, 2026-12-01, D45): search focuses
         the header search box, archive opens the archive tab, RSS is
         a plain link to feed.xml. */
      (function () {
        var s = document.getElementById('footer-search-link');
        if (s) {
          s.addEventListener('click', function () {
            window.scrollTo({ top: 0, behavior: 'smooth' });
            var inp = document.getElementById('site-search-input');
            if (inp) { inp.focus(); }
            /* [95+ L2] 页脚搜索入口是四处懒加载触发之一：点它即预拉索引
               （聚焦输入框本身也会触发 part-09 的 focus 监听，同一份 Promise 防重复）。 */
            if (typeof window.ensureSearchIndex === 'function') { window.ensureSearchIndex(); }
          });
        }
        var a = document.getElementById('footer-archive-link');
        if (a) {
          a.addEventListener('click', function () {
            var t = document.getElementById('tab-archive');
            if (t) { t.click(); }
            window.scrollTo({ top: 0, behavior: 'smooth' });
          });
        }
      })();
