      /* Masthead follows the open issue 2026-11-09c (additive): the
         masthead date line and the tabs-row cutoff line name the issue
         currently open — the same behaviour the footer already has —
         instead of always naming the latest issue. Returning to the
         latest issue restores the original masthead line verbatim.
         [R2-O014] 页眉按实际可见面板同步（学 part-13 页脚 MutationObserver
         范式），删点击/深链乐观更新：往期加载失败或未知日期回归档时正文
         停在原期，页眉也停在原期，不再与正文/页脚三处矛盾。观察 main
         子树 hidden 变化，新水合面板插入后 unhide 同样被观察到。
         [R2-O015] 截稿文案读构建内联映射 __ISSUE_CUTOFF_LABELS__（权威源
         extract-manifest 每期 cutoffLabel），删三段式日期硬编码——旧版把
         11 月 1-7、9 日补档期误标 08:10；补档型不写时刻，映射缺失不显示
         时刻（构建已强校验齐全，运行时只作防御）。 */
      (function () {
        var sub = document.getElementById('mast-sub');
        var upd = document.getElementById('mast-upd');
        if (!sub || !upd) { return; }
        var latestBtn16 = document.querySelector('#view-latest .copy-link-btn[data-copy-date]');
        var LATEST = latestBtn16 ? latestBtn16.getAttribute('data-copy-date') : '';
        var origSub = sub.innerHTML;
        var origUpd = upd.textContent;
        var WD = ['日', '一', '二', '三', '四', '五', '六'];
        function cutoffText(ds) {
          var map = window.__ISSUE_CUTOFF_LABELS__ || {};
          var label = map[ds];
          var p = ds.split('-');
          if (!label) { return '本期数据截至时刻未标注'; }
          if (/^([01]?\d|2[0-3]):[0-5]\d$/.test(label)) {
            return '本期数据截至 ' + Number(p[1]) + ' 月 ' + Number(p[2]) + ' 日 ' + label + ' 前后';
          }
          if (label === '历史补录') { return '本期为历史补录（事后整理），无当日截稿时刻'; }
          if (label === '事后整理') { return '本期为事后整理版，无当日截稿时刻'; }
          return '本期为' + label + '，无当日截稿时刻';
        }
        function setIssue(ds) {
          if (!ds) { return; }
          if (ds === LATEST) {
            sub.innerHTML = origSub;
            var map = window.__ISSUE_CUTOFF_LABELS__ || {};
            /* 模板原文与映射一致时保留原文（零填充格式），不一致以映射为准。 */
            /* [R2-O265] 映射缺失统一降级未标注，不保留未经映射确认的模板原文。 */
            var _pp = ds.split('-');
            var _dateMark = Number(_pp[1]) + ' 月 ' + Number(_pp[2]) + ' 日';
            upd.textContent = !map[ds] ? cutoffText(ds)
              : ((origUpd.indexOf(map[ds]) === -1 || origUpd.indexOf(_dateMark) === -1) ? cutoffText(ds) : origUpd);
            return;
          }
          var p = ds.split('-');
          var dt = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
          if (isNaN(dt.getTime())) { return; }
          var label = p[0] + ' 年 ' + Number(p[1]) + ' 月 ' + Number(p[2]) + ' 日（星期' + WD[dt.getDay()] + '）';
          sub.innerHTML = '<span>本期：<b class="nw">' + label + '</b></span>';
          upd.textContent = cutoffText(ds);
        }
        /* [R2-O266] 快照键缓存：期次未变的 hidden 变化（展开折叠/号外
           切换等）直接跳过刊头重写；观察范围保留子树不变（O014）。 */
        var lastSyncedKey = '';
        function syncMasthead() {
          var panels = document.querySelectorAll('main.wrap > [role="tabpanel"]');
          var active = null;
          for (var i = 0; i < panels.length; i++) {
            if (!panels[i].hidden) { active = panels[i]; break; }
          }
          if (!active) { return; }
          var m = active.id.match(/^view-(\d{4}-\d{2}-\d{2})$/);
          /* 非期数视图（合集/号外等）按最新一期，与旧 tab 点击口径一致。 */
          var ds = (active.id === 'view-latest' || !m) ? LATEST : m[1];
          var key = active.id + '|' + ds + '|' + (ds === LATEST ? 'latest' : 'archive');
          if (key === lastSyncedKey && sub.isConnected && upd.isConnected) { return; }
          lastSyncedKey = key;
          setIssue(ds);
        }
        window.__syncMastheadDate = syncMasthead;
        if (window.MutationObserver) {
          var mmo = new MutationObserver(syncMasthead);
          var main = document.querySelector('main.wrap') || document.querySelector('main');
          if (main) {
            mmo.observe(main, { attributes: true, attributeFilter: ['hidden'], subtree: true });
          }
        }
        syncMasthead();
      })();
      /* Stale-issue banner (batch 1, 2026-12-01, D1): when the newest
         issue on the page is older than today (Beijing), say so above
         the tabs instead of silently showing yesterday's issue. The
         issue number is read from the latest issue's colophon; the
         copy is the agreed line, with the date shown when the gap is
         more than one day so "昨日" never goes stale. */
      (function () {
        var banner = document.getElementById('stale-banner');
        if (!banner) { return; }
        var latestBtn = document.querySelector('#view-latest .copy-link-btn[data-copy-date]');
        if (!latestBtn) { return; }
        var LATEST = latestBtn.getAttribute('data-copy-date');
        var col = document.querySelector('#view-latest .colophon');
        var cm = col ? col.textContent.match(/第\s*(\d+)\s*期/) : null;
        var label = cm ? '第 ' + cm[1] + ' 期' : '最新一期';
        function dsOf(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
        /* 包一补审 B1-03：横幅状态必须跟着北京时间走——旧版只在加载时
           算一次，页面开着跨了午夜就显示过期状态。每分钟重算一次，
           回到前台时也立刻重算（visibilitychange 单独不够，后台标签页
           的定时器会被节流；两者合用才覆盖“开着跨日”和“切回前台”）。 */
        function updateStaleBanner() {
          var now = new Date();
          var bj = new Date(now.getTime() + (now.getTimezoneOffset() + 480) * 60000);
          var today = dsOf(bj);
          if (LATEST >= today) { banner.hidden = true; return; }
          var lp = LATEST.split('-');
          var tp = today.split('-');
          var gap = Math.round((new Date(Number(tp[0]), Number(tp[1]) - 1, Number(tp[2])) - new Date(Number(lp[0]), Number(lp[1]) - 1, Number(lp[2]))) / 86400000);
          if (gap === 1) {
            banner.textContent = '今日刊尚未发布，当前展示昨日' + label + '｜每日 11:00 截稿后更新';
          } else {
            banner.textContent = '今日刊尚未发布，当前展示' + label + '（' + Number(lp[1]) + ' 月 ' + Number(lp[2]) + ' 日）｜每日 11:00 截稿后更新';
          }
          banner.hidden = false;
        }
        updateStaleBanner();
        window.setInterval(updateStaleBanner, 60000);
        document.addEventListener('visibilitychange', function () {
          if (!document.hidden) { updateStaleBanner(); }
        });
      })();
