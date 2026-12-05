      /* Issue title line (additive): every issue — the latest one
         included — opens with one prominent title line in the form
         “2026年11月10日 · 星期二 · 农历十月初二”: Gregorian date,
         weekday, lunar date, and no site name (the masthead already
         carries it). The same format heads the archive entries, the
         collections rows and the weekly-review day heads. The ten
         issues on this page ship with the line already in their
         markup; this pass derives the identical line for any panel
         that lacks it — date from the panel id / data-copy-date,
         weekday computed from that date, lunar date read from the
         issue's own text (its §10 阴历 line or sub-line) or from its
         archive entry — so an issue added later in the same markup
         pattern gets the line automatically. Idempotent and
         conservative: a title that already carries “· 星期 · 农历”
         is left untouched, and when no lunar date can be found on
         the page the panel is left exactly as it is. */
      (function () {
        var WD = ['日', '一', '二', '三', '四', '五', '六'];
        function lunarOf(text) {
          if (!text) { return null; }
          var m = text.match(/农历[^年（）]*年([^（）·，；]+)/);
          if (m && /月/.test(m[1])) { return m[1].replace(/\s+/g, ''); }
          m = text.match(/农历([^ —·，；]+)/);
          return m ? m[1] : null;
        }
        function titleHTML(ds, lunar) {
          var p = ds.split('-');
          var dt = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
          /* O-667: reject overflow dates like 2026-02-31. */
          if (isNaN(dt.getTime()) || !lunar || dt.getFullYear() !== Number(p[0]) || dt.getMonth() !== Number(p[1]) - 1 || dt.getDate() !== Number(p[2])) { return null; }
          lunar = String(lunar).replace(/[<>&"']/g, ''); /* O-671 */
          return '<span class="nw">' + p[0] + '年' + Number(p[1]) + '月' + Number(p[2]) + '日</span>' +
            ' · <span class="nw">星期' + WD[dt.getDay()] + '</span>' +
            ' · <span class="nw">农历' + lunar + '</span>';
        }
        /* Archive entries first: the entry title takes the same
           format, and the lunar days found there serve as the
           fallback source for the panels below. */
        var archLunar = {};
        var items = document.querySelectorAll('.arch-item[data-open-date]');
        for (var i = 0; i < items.length; i++) {
          var dsA = items[i].getAttribute('data-open-date');
          var dEl = items[i].querySelector('.d');
          var sumEl = items[i].querySelector('.sum');
          var lun = lunarOf(dEl ? dEl.textContent : '') || lunarOf(sumEl ? sumEl.textContent : '');
          if (lun) { archLunar[dsA] = lun; }
          if (dEl && lun && dEl.textContent.indexOf('农历') === -1) {
            var hA = titleHTML(dsA, lun);
            if (hA) { dEl.innerHTML = hA; }
            if (sumEl) {
              sumEl.textContent = sumEl.textContent.replace(/^\d{4} 年 · 星期. · 农历\S+ —— /, '');
            }
          }
        }
        function fixPanel(box, ds) {
          if (!box || !ds) { return; }
          var dateEl = box.querySelector('.issue-date');
          if (dateEl && dateEl.textContent.indexOf('农历') !== -1 && dateEl.textContent.indexOf('·') !== -1) { return; }
          var subEl = box.querySelector('.issue-sub');
          var astroEl = box.querySelector('section.blk[id$="-astro"], section.blk[id$="-tarot"]');
          var lun = lunarOf(subEl ? subEl.textContent : '') || lunarOf(astroEl ? astroEl.textContent : '') || archLunar[ds]; /* O-668 scoped */
          var h = titleHTML(ds, lun);
          if (!h) { return; }
          var head = box.querySelector('.issue-head');
          if (!head) {
            head = document.createElement('div');
            head.className = 'issue-head';
            var wrap = document.createElement('div');
            dateEl = document.createElement('div');
            dateEl.className = 'issue-date serif';
            wrap.appendChild(dateEl);
            head.appendChild(wrap);
            box.insertBefore(head, box.firstChild);
          }
          if (!dateEl) { /* O-670: head exists but no .issue-date */
            dateEl = document.createElement('div');
            dateEl.className = 'issue-date serif';
            head.insertBefore(dateEl, head.firstChild);
          }
          dateEl.innerHTML = h;
          var sub = box.querySelector('.issue-sub');
          if (sub && sub.textContent.indexOf('农历') === 0) {
            var rest = sub.textContent.replace(/^农历[^·]*·\s*/, '');
            if (rest) { sub.textContent = rest; }
            else if (sub.parentNode) { sub.parentNode.removeChild(sub); }
          }
        }
        /* [95+ L2] fixPanel 已是单面板函数：直接挂 window 供 ensurePanel 水合时复用。 */
        window.__fixPanel = fixPanel;
        var latest = document.getElementById('view-latest');
        var lb = latest ? latest.querySelector('[data-copy-date]') : null;
        fixPanel(latest, lb ? lb.getAttribute('data-copy-date') : null);
        var panels = document.querySelectorAll('.issue-panel[id^="view-"]');
        for (var j = 0; j < panels.length; j++) {
          fixPanel(panels[j], panels[j].id.slice(5));
        }
      })();
