      /* Batch 3 package 1 (2026-12-01): weather card face + collapse.
         Consensus (Xiaosen): no card expanded by default, not even the
         first; the face shows 降水概率/AQI, derived from the card's own
         text (no new data invented — a missing figure simply stays off
         the face); a per-issue 全部展开/收起 switch; localStorage
         remembers the reader's home city, whose cards open on load.
         Cards ship fully visible and JS collapses them, so without JS
         the page is unchanged. */
      (function () {
        var HOME_KEY = 'bosen-wx-home';
        var home = null;
        try { home = localStorage.getItem(HOME_KEY); } catch (e) { home = null; }
        function parentWx(el) {
          while (el && !(el.classList && el.classList.contains('wx'))) { el = el.parentNode; }
          return el;
        }
        function aqiOf(card) {
          var dts = card.querySelectorAll('dt');
          for (var i = 0; i < dts.length; i++) {
            if (dts[i].textContent.replace(/\s/g, '') === '空气质量') {
              var dd = dts[i].parentNode.querySelector('dd');
              if (!dd) { return null; }
              var txt = dd.textContent;
              var m = txt.match(/AQI\s*(约\s*)?(\d+(?:\s*[\u2013\u2014\-~\uff5e]\s*\d+)?)/);
              if (m) { return 'AQI ' + (m[1] ? '约 ' : '') + m[2].replace(/\s+/g, ''); }
              m = txt.match(/约\s*(\d+)\s*美标\s*AQI/);
              if (m) { return 'AQI 约 ' + m[1]; }
              m = txt.match(/AQI\s*峰值\s*(\d+)/);
              if (m) { return 'AQI 峰值 ' + m[1]; }
              m = txt.match(/美标\s*AQI\s*报\s*(\d+)/);
              if (m) { return 'AQI ' + m[1]; }
              return null;
            }
          }
          return null;
        }
        function rainOf(cond) {
          if (!cond) { return null; }
          var m = cond.match(/(降水概率|降雪概率)\s*(约\s*)?[0-9]+(?:[\u2013\u2014\-~\uff5e][0-9]+)?\s*%/);
          if (m) { return m[0].replace(/\s+/g, ' '); }
          m = cond.match(/全天降水量\s*(约\s*)?[0-9]+(?:\.[0-9]+)?\s*毫米/);
          if (m) { return '降水' + m[0].replace('全天降水量', '').replace(/\s+/g, ' '); }
          if (/无降水/.test(cond)) { return '无降水'; }
          if (/小雨|中雨|大雨|暴雨|阵雨|毛毛雨|雨夹雪|降雪|大雪|小雪|有雨/.test(cond)) { return '有降水'; }
          return null;
        }
        function setCard(card, open) {
          var t = card.querySelector('.wx-toggle');
          var more = card.querySelector('.wx-more');
          if (open) { card.classList.remove('wx-collapsed'); }
          else { card.classList.add('wx-collapsed'); }
          if (more) { more.open = !!open; }
          if (t) {
            t.textContent = open ? '收起详情' : '展开详情';
            t.setAttribute('aria-expanded', open ? 'true' : 'false');
          }
        }
        function markHome(name) {
          var cards = document.querySelectorAll('.wx-grid > .wx');
          for (var i = 0; i < cards.length; i++) {
            var card = cards[i];
            var h3 = card.querySelector('h3');
            var city = h3 ? h3.textContent.replace(/\s/g, '') : '';
            var isHome = !!name && city === name;
            var hb = card.querySelector('.wx-home');
            if (hb) {
              hb.textContent = isHome ? '★ 常驻' : '☆ 设为常驻';
              hb.setAttribute('aria-pressed', isHome ? 'true' : 'false');
            }
            if (isHome) { card.classList.add('wx-home-card'); }
            else { card.classList.remove('wx-home-card'); }
            setCard(card, isHome);
          }
        }
        var cards = document.querySelectorAll('.wx-grid > .wx');
        for (var i = 0; i < cards.length; i++) {
          var card = cards[i];
          var condEl = card.querySelector('.wx-cond');
          var cond = condEl ? condEl.textContent : '';
          var parts = [];
          var rain = rainOf(cond);
          if (rain) { parts.push(rain); }
          var aqi = aqiOf(card);
          if (aqi) { parts.push(aqi); }
          var anchor = condEl;
          if (parts.length && condEl) {
            var face = document.createElement('p');
            face.className = 'wx-face';
            face.textContent = parts.join(' · ');
            condEl.parentNode.insertBefore(face, condEl.nextSibling);
            anchor = face;
          }
          var actions = document.createElement('div');
          actions.className = 'wx-actions';
          var toggle = document.createElement('button');
          toggle.type = 'button';
          toggle.className = 'wx-toggle';
          toggle.textContent = '展开详情';
          toggle.setAttribute('aria-expanded', 'false');
          toggle.addEventListener('click', function () {
            var c = parentWx(this);
            if (c) { setCard(c, c.classList.contains('wx-collapsed')); }
          });
          actions.appendChild(toggle);
          var homeBtn = document.createElement('button');
          homeBtn.type = 'button';
          homeBtn.className = 'wx-home';
          homeBtn.textContent = '☆ 设为常驻';
          homeBtn.setAttribute('aria-pressed', 'false');
          homeBtn.addEventListener('click', function () {
            var c = parentWx(this);
            if (!c) { return; }
            var h3 = c.querySelector('h3');
            var name = h3 ? h3.textContent.replace(/\s/g, '') : '';
            if (!name) { return; }
            try {
              if (localStorage.getItem(HOME_KEY) === name) { localStorage.removeItem(HOME_KEY); markHome(null); }
              else { localStorage.setItem(HOME_KEY, name); markHome(name); }
            } catch (e) { /* private mode: buttons still work for this visit */ }
          });
          actions.appendChild(homeBtn);
          if (anchor) { anchor.parentNode.insertBefore(actions, anchor.nextSibling); }
          else { card.insertBefore(actions, card.firstChild); }
        }
        var sections = document.querySelectorAll('.blk[id$="-weather"]');
        for (var j = 0; j < sections.length; j++) {
          var sec = sections[j];
          var head = sec.querySelector('.blk-head');
          if (!head) { continue; }
          var allBtn = document.createElement('button');
          allBtn.type = 'button';
          allBtn.className = 'wx-all-toggle';
          allBtn.textContent = '全部展开';
          allBtn.addEventListener('click', (function (section) {
            return function () {
              var cs = section.querySelectorAll('.wx');
            var anyClosed = false;
            for (var k = 0; k < cs.length; k++) {
              if (cs[k].classList.contains('wx-collapsed')) { anyClosed = true; break; }
            }
              for (var k2 = 0; k2 < cs.length; k2++) { setCard(cs[k2], anyClosed); }
              this.textContent = anyClosed ? '全部收起' : '全部展开';
            };
          })(sec));
          head.appendChild(allBtn);
        }
        markHome(home);
        /* Per-issue 时区与数据口径 note: collapse on narrow screens so
           the first weather card reaches the first screen; desktop
           keeps it open. Text is untouched, one tap to read. */
        var notes = document.querySelectorAll('.sec-note');
        var wide = window.matchMedia ? window.matchMedia('(min-width: 861px)').matches : true;
        for (var n = 0; n < notes.length; n++) {
          var note = notes[n];
          if (note.closest('details')) { continue; } /* already inside a <details> (e.g. §24 筛选口径): do not double-wrap */
          var det = document.createElement('details');
          det.className = 'sec-note-details';
          if (wide) { det.open = true; }
          var sum = document.createElement('summary');
          sum.textContent = '时区与数据口径';
          det.appendChild(sum);
          note.parentNode.insertBefore(det, note);
          det.appendChild(note);
        }
      })();

      /* ---------- masthead special issues dropdown (S-03/S-04/S-05) ---------- */
      (function () {
        var menu = document.getElementById('special-menu');
        var trigger = document.getElementById('special-trigger');
        var dropdown = document.getElementById('special-dropdown');
        if (!menu || !trigger || !dropdown) return;
        var items = Array.prototype.slice.call(dropdown.querySelectorAll('a.special-item'));
        var hoverMq = window.matchMedia ? window.matchMedia('(hover: hover) and (pointer: fine)') : null;
        var openTimer = null;
        var closeTimer = null;

        function canHover() {
          return !!(hoverMq && hoverMq.matches);
        }
        function clearTimers() {
          if (openTimer) { window.clearTimeout(openTimer); openTimer = null; }
          if (closeTimer) { window.clearTimeout(closeTimer); closeTimer = null; }
        }
        function isOpen() {
          return !dropdown.hidden;
        }
        function setOpen(open) {
          clearTimers();
          trigger.setAttribute('aria-expanded', open ? 'true' : 'false');
          trigger.setAttribute('aria-label', open ? '收起精选特刊清单' : '展开精选特刊清单');
          trigger.title = open ? '收起精选特刊清单' : '展开精选特刊清单';
          dropdown.hidden = !open;
        }
        function focusItem(idx) {
          if (!items.length) return;
          var next = (idx + items.length) % items.length;
          items[next].focus();
        }

        trigger.addEventListener('click', function (e) {
          e.stopPropagation();
          setOpen(!isOpen());
        });
        trigger.addEventListener('keydown', function (e) {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            if (!isOpen()) setOpen(true);
            focusItem(0);
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            if (!isOpen()) setOpen(true);
            focusItem(items.length - 1);
          } else if (e.key === 'Escape' && isOpen()) {
            e.preventDefault();
            e.stopPropagation();
            setOpen(false);
            trigger.focus();
          }
        });

        dropdown.addEventListener('click', function (e) {
          if (e.target.closest('a.special-item')) {
            setOpen(false);
          }
        });
        dropdown.addEventListener('keydown', function (e) {
          var idx = items.indexOf(document.activeElement);
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            focusItem(idx < 0 ? 0 : idx + 1);
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            focusItem(idx < 0 ? items.length - 1 : idx - 1);
          } else if (e.key === 'Home') {
            e.preventDefault();
            focusItem(0);
          } else if (e.key === 'End') {
            e.preventDefault();
            focusItem(items.length - 1);
          } else if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            setOpen(false);
            trigger.focus();
          }
        });

        menu.addEventListener('mouseenter', function () {
          if (!canHover()) return;
          clearTimers();
          if (!isOpen()) {
            openTimer = window.setTimeout(function () { setOpen(true); }, 120);
          }
        });
        menu.addEventListener('mouseleave', function () {
          if (!canHover()) return;
          clearTimers();
          closeTimer = window.setTimeout(function () {
            if (!menu.contains(document.activeElement)) {
              setOpen(false);
            }
          }, 220);
        });
        menu.addEventListener('focusout', function (e) {
          if (!isOpen()) return;
          var next = e.relatedTarget;
          if (!next || !menu.contains(next)) {
            setOpen(false);
          }
        });

        document.addEventListener('click', function (e) {
          if (isOpen() && !menu.contains(e.target)) {
            setOpen(false);
          }
        });
        document.addEventListener('keydown', function (e) {
          if (e.key === 'Escape' && isOpen()) {
            e.preventDefault();
            setOpen(false);
            trigger.focus();
          }
        });
        window.addEventListener('pageshow', function () {
          setOpen(false);
        });
      })();
      /* ---------- About gallery evaluator filter ---------- */
      (function () {
        var viewAbout = document.getElementById('view-about');
        if (!viewAbout) return;
        var bar = viewAbout.querySelector('.gallery-filter');
        if (!bar) return;
        var pills = bar.querySelectorAll('.gallery-pill');
        var sections = viewAbout.querySelectorAll('.gallery-section[data-evaluator]');
        bar.addEventListener('click', function (e) {
          var btn = e.target.closest('.gallery-pill');
          if (!btn) return;
          var key = btn.getAttribute('data-filter');
          for (var i = 0; i < pills.length; i++) {
            var active = pills[i] === btn;
            pills[i].classList.toggle('is-active', active);
            pills[i].setAttribute('aria-pressed', active ? 'true' : 'false');
          }
          for (var j = 0; j < sections.length; j++) {
            var ev = sections[j].getAttribute('data-evaluator');
            sections[j].hidden = (key !== 'all' && ev !== key);
          }
        });
      })();
