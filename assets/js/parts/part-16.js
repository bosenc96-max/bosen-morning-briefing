      /* Masthead follows the open issue 2026-11-09c (additive): the
         masthead date line and the tabs-row "数据截至" line name the
         issue currently open — the same behaviour the footer already
         has — instead of always naming the latest issue. Follows the
         same clicks the view switcher uses (archive entries, prev/next
         buttons, the 最新简报 tab, search results, #YYYY-MM-DD deep
         links). The lunar day for each issue is read from that issue's
         archive-list title line, which is already on the page; nothing is
         invented here. Returning to the latest issue restores the
         original masthead line verbatim. */
      (function () {
        var sub = document.getElementById('mast-sub');
        var upd = document.getElementById('mast-upd');
        if (!sub || !upd) { return; }
        var latestBtn16 = document.querySelector('#view-latest .copy-link-btn[data-copy-date]');
        var LATEST = latestBtn16 ? latestBtn16.getAttribute('data-copy-date') : '';
        var origSub = sub.innerHTML;
        var origUpd = upd.textContent;
        var WD = ['日', '一', '二', '三', '四', '五', '六'];
        function setIssue(ds) {
          if (!ds) { return; }
          if (ds === LATEST) {
            sub.innerHTML = origSub;
            upd.textContent = origUpd;
            return;
          }
          var p = ds.split('-');
          var dt = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
          if (isNaN(dt.getTime())) { return; }
          var label = p[0] + ' 年 ' + Number(p[1]) + ' 月 ' + Number(p[2]) + ' 日（星期' + WD[dt.getDay()] + '）';
          sub.innerHTML = '<span>本期：<b class="nw">' + label + '</b></span>';
          upd.textContent = '本期数据截至 ' + Number(p[1]) + ' 月 ' + Number(p[2]) + ' 日 ' + (ds >= '2026-11-11' ? '11:00' : ds === '2026-11-08' ? '17:00' : '08:10') + ' 前后';
        }
        document.addEventListener('click', function (e) {
          var t = e.target;
          if (!t.closest) { return; }
          var item = t.closest('[data-open-date]') || t.closest('[data-nav-date]');
          if (item) {
            setIssue(item.getAttribute('data-open-date') || item.getAttribute('data-nav-date'));
            return;
          }
          if (t.closest('#tab-latest')) { setIssue(LATEST); }
          else if (t.closest('.tab-btn')) { setIssue(LATEST); }
        });
        var m = window.location.hash.match(/^#(\d{4}-\d{2}-\d{2})$/);
        if (m) { setIssue(m[1]); }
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
