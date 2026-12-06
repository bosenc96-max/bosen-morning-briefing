      /* Archive date quick-jump, Chinese selects 2026-11-09c (additive):
         replaces the native <input type="date">, whose placeholder and
         display follow the browser/OS locale (it kept rendering as
         mm/dd/yyyy). Three plain selects — 年 / 月 / 日 — always display
         in Chinese on every browser. Year/month only update options and text (R2-O261);
         picking a day (or the 打开这一期 button) writes it out in
         Chinese （如 2026年11月2日） beside the selects, then opens that
         issue through the same .arch-item click the archive list uses;
         a date with no issue shows the existing 这一天没有简报 note. */
      (function () {
        var ySel = document.getElementById('dj-year');
        var mSel = document.getElementById('dj-month');
        var dSel = document.getElementById('dj-day');
        var cur = document.getElementById('date-jump-cur');
        var note = document.getElementById('date-jump-note');
        var openBtn = document.getElementById('dj-open');
        if (!ySel || !mSel || !dSel) { return; }
        function addOpt(sel, val, label) {
          var o = document.createElement('option');
          o.value = val; o.textContent = label;
          sel.appendChild(o);
        }
        /* Batch 1 (2026-12-01, D19): options come from the issues
           actually on the page — no empty year/month/day combos. */
        var archDates = [];
        var archItems = document.querySelectorAll('.arch-item[data-open-date]');
        for (var ai = 0; ai < archItems.length; ai++) { archDates.push(archItems[ai].getAttribute('data-open-date')); }
        archDates.sort();
        var byYear = {};
        for (var aj = 0; aj < archDates.length; aj++) {
          var pp = archDates[aj].split('-');
          var yy = pp[0], mm = Number(pp[1]), dd = Number(pp[2]);
          if (!byYear[yy]) { byYear[yy] = {}; }
          if (!byYear[yy][mm]) { byYear[yy][mm] = []; }
          byYear[yy][mm].push(dd);
        }
        function fillMonths(y) {
          mSel.innerHTML = '';
          var months = byYear[y] ? Object.keys(byYear[y]).map(Number).sort(function (a, b) { return a - b; }) : [];
          for (var mi = 0; mi < months.length; mi++) { addOpt(mSel, String(months[mi]), months[mi] + '月'); }
        }
        function fillDays(y, m) {
          dSel.innerHTML = '';
          var days = (byYear[y] && byYear[y][m]) ? byYear[y][m] : [];
          for (var di = 0; di < days.length; di++) { addOpt(dSel, String(days[di]), days[di] + '日'); }
        }
        function pad(n) { return ('0' + n).slice(-2); }
        /* R2-O261/O262: text sync split from navigation. */
        function updateCur() {
          if (!cur) { return; }
          if (!ySel.value || !mSel.value || !dSel.value) { cur.textContent = ''; return; }
          cur.textContent = Number(ySel.value) + '年' + Number(mSel.value) + '月' + Number(dSel.value) + '日';
        }
        var latestDs = archDates.length ? archDates[archDates.length - 1] : new Date().toISOString().slice(0,10);
        var lp2 = latestDs.split('-');
        ySel.innerHTML = '';
        for (var yk in byYear) { addOpt(ySel, yk, yk + '年'); }
        ySel.value = lp2[0];
        fillMonths(lp2[0]);
        mSel.value = String(Number(lp2[1]));
        fillDays(lp2[0], Number(lp2[1]));
        dSel.value = String(Number(lp2[2]));
        updateCur();
        function onPick() {
          if (!ySel.value || !mSel.value || !dSel.value) {
            if (cur) { cur.textContent = ''; }
            if (note) { note.hidden = true; }
            return;
          }
          var ds = ySel.value + '-' + pad(Number(mSel.value)) + '-' + pad(Number(dSel.value));
          updateCur();
          var target = document.querySelector('.arch-item[data-open-date="' + ds + '"]');
          if (target) {
            if (note) { note.hidden = true; }
            target.click();
          } else if (note) {
            note.hidden = false;
          }
        }
        ySel.addEventListener('change', function () {
          fillMonths(ySel.value);
          if (mSel.options.length) { mSel.value = mSel.options[0].value; }
          fillDays(ySel.value, Number(mSel.value));
          if (dSel.options.length) { dSel.value = dSel.options[0].value; }
          if (note) { note.hidden = true; }
          updateCur();
        });
        mSel.addEventListener('change', function () {
          fillDays(ySel.value, Number(mSel.value));
          if (dSel.options.length) { dSel.value = dSel.options[0].value; }
          if (note) { note.hidden = true; }
          updateCur();
        });
        dSel.addEventListener('change', function () { updateCur(); onPick(); });
        if (openBtn) { openBtn.addEventListener('click', onPick); }
      })();
