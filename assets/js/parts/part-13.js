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
        /* [R2-O015] 截稿文案读构建内联映射 __ISSUE_CUTOFF_LABELS__（权威源
           extract-manifest 每期 cutoffLabel），删三段式日期硬编码——旧版把
           11 月 1-7、9 日补档期误标 08:10；补档型不写时刻，映射缺失不显示
           时刻（构建已强校验齐全，运行时只作防御）。 */
        function cutoffSuffix(ds) {
          var map = window.__ISSUE_CUTOFF_LABELS__ || {};
          var label = map[ds];
          if (!label) { return '，数据截至时刻未标注。'; }
          if (/^([01]?\d|2[0-3]):[0-5]\d$/.test(label)) { /* R2-O286: 与刊头 part-16 同口径 */
            return '，天气与榜单数据截至当日 <span id="footer-cutoff">' + label + '</span> 前后。';
          }
          if (label === '历史补录') { return '，本期为历史补录（事后整理），无当日截稿时刻。'; }
          if (label === '事后整理') { return '，本期为事后整理版，无当日截稿时刻。'; }
          /* R2-O287: 未知标签转义后拼 innerHTML（深度防御）。 */
          var esc = label.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
          return '，本期为' + esc + '，无当日截稿时刻。';
        }
        function fmt(ds) {
          var p = ds.split('-');
          var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
          if (isNaN(d.getTime())) { return; }
          var dateText = p[0] + ' 年 ' + Number(p[1]) + ' 月 ' + Number(p[2]) + ' 日（星期' + WD[d.getDay()] + '）';
          if (line) {
            /* 整行重拼后 el/cut 引用失效，每次重查。 */
            line.innerHTML = '<br />本期 <span id="footer-issue-date">' + dateText + '</span>' + cutoffSuffix(ds);
            el = document.getElementById('footer-issue-date');
            cut = document.getElementById('footer-cutoff');
          } else if (el) {
            el.textContent = dateText;
          }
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
        /* R2-O285: MutationObserver 无 unobserve——维护被观察集，
           注销时删目标后 disconnect 再对剩余目标重新 observe。 */
        var fmoTargets = new Set();
        var fmo = null;
        function fmoWatch(panel) {
          if (!fmo || !panel) { return; }
          fmoTargets.add(panel);
          fmo.observe(panel, { attributes: true, attributeFilter: ['hidden'] });
        }
        if (window.MutationObserver) {
          fmo = new MutationObserver(syncFooter);
          var panels = document.querySelectorAll('main.wrap > [role="tabpanel"]');
          for (var i = 0; i < panels.length; i++) { fmoWatch(panels[i]); }
        }
        window.__part13ObservePanel = fmoWatch;
        window.__part13UnobservePanel = function (panel) {
          if (!panel || !fmo || !fmoTargets.has(panel)) { return; }
          fmoTargets.delete(panel);
          fmo.disconnect();
          fmoTargets.forEach(function (t) {
            fmo.observe(t, { attributes: true, attributeFilter: ['hidden'] });
          });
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
            window.scrollTo({ top: 0, behavior: (window.__scrollBehavior?window.__scrollBehavior():'smooth') });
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
            window.scrollTo({ top: 0, behavior: (window.__scrollBehavior?window.__scrollBehavior():'smooth') });
          });
        }
      })();
