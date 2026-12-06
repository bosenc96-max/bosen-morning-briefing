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
              /* O-650/R3-06: drop historical clauses so yesterday's AQI never
                 poses as current. Split on commas too: "昨日 AQI 150，今日
                 AQI 80" must not surface 150 just because no ； separates them. */
              var txt = dd.textContent.split(/[；;，。]/).filter(function (c) {
                return !/昨日|昨天|前日|上周|历史/.test(c);
              }).join('；');
              if (/AQI[^。；，]{0,6}未查到|未查到[^。；，]{0,6}AQI/.test(txt)) { return null; }
              /* R2-O017: keep the evaluation standard the text states
                 （美标/中标/国标） on the face — a bare number silently
                 invites cross-standard comparison; never infer a standard
                 the text does not state. A second value under a different
                 stated standard is kept as an 附注 instead of being
                 dropped (dual-口径 cards). */
              var STD = '(美标|中标|国标)';
              var m = txt.match(/AQI\s*(约\s*)?(\d+(?:\.\d+)?(?:\s*[\u2013\u2014\-~\uff5e至]\s*\d+(?:\.\d+)?)?)/);
              var label = 'AQI', std = null, approx = '', value = null, end = -1;
              if (m) {
                approx = m[1] ? '约 ' : ''; value = m[2]; end = m.index + m[0].length;
                var before = txt.slice(Math.max(0, m.index - 8), m.index);
                var bm = before.match(new RegExp(STD + '\\s*$'));
                if (bm) { std = bm[1]; }
                if (!std) {
                  /* standard stated in the parenthetical right after the
                     value: "AQI 157（美标 aqicn…）",
                     "AQI 72（weather.com 实况，美标，…）",
                     "AQI 约 162（CAMS…按美标换算）". A standard word that
                     introduces a second value inside the parenthetical
                     （美标 AQI 约 72 on dual cards) belongs to that value,
                     not this one, and must not relabel the first. */
                  var pm2 = txt.slice(end).match(/^\s*[（(]([^）)]*)/);
                  if (pm2) {
                    var sm = pm2[1].match(new RegExp(STD +
                      '(?!\\s*AQI\\s*(?:报\\s*)?(?:约\\s*)?\\d)'));
                    if (sm) { std = sm[1]; }
                  }
                }
              }
              if (!m) {
                m = txt.match(new RegExp('约\\s*(\\d+(?:\\.\\d+)?)\\s*' + STD + '\\s*AQI'));
                if (m) { approx = '约 '; value = m[1]; std = m[2]; end = m.index + m[0].length; }
              }
              if (!m) {
                m = txt.match(/AQI\s*峰值\s*(\d+(?:\.\d+)?)/);
                if (m) { label = 'AQI 峰值'; value = m[1]; end = m.index + m[0].length; }
              }
              if (!m) {
                m = txt.match(new RegExp(STD + '\\s*AQI\\s*报\\s*(\\d+(?:\\.\\d+)?)'));
                if (m) { std = m[1]; value = m[2]; end = m.index + m[0].length; }
              }
              if (!m) { return null; }
              var nums = value.match(/\d+(?:\.\d+)?/g) || [];
              for (var k = 0; k < nums.length; k++) { if (!validAqi(nums[k])) { return null; } } /* O-652 */
              var face = (std ? std + ' ' : '') + label + ' ' + approx +
                value.replace(/\s+/g, ''); /* O-651/O-653 keep decimal/range */
              /* Dual-口径附注： first later value stated under a different
                 standard than the face value's (or any stated standard
                 when the face value states none). Same-standard second
                 sources keep the existing first-value-only behaviour. */
              var rest = txt.slice(end);
              var alt = rest.match(new RegExp(STD + '\\s*AQI\\s*(?:报\\s*)?(约\\s*)?(\\d+(?:\\.\\d+)?)')) ||
                        rest.match(new RegExp(STD + '\\s*(约\\s*)(\\d+(?:\\.\\d+)?)')) ||
                        rest.match(new RegExp('约\\s*(\\d+(?:\\.\\d+)?)\\s*' + STD + '\\s*AQI'));
              if (alt) {
                var aStd = alt[1], aApprox = alt[2] ? '约 ' : '', aVal = alt[3];
                if (/^\d/.test(alt[1])) { aStd = alt[2]; aApprox = '约 '; aVal = alt[1]; }
                if (aStd !== std && validAqi(aVal)) {
                  face += '（另' + aStd + ' AQI ' + aApprox + aVal + '）';
                }
              }
              return face;
            }
          }
          return null;
        }
        function validAqi(v) { var n = Number(v); return isFinite(n) && n >= 0 && n <= 500; }
        function rainOf(cond) {
          if (!cond) { return null; }
          /* O-647/O-645/R3-05: probabilities grouped by type (降水 and 降雪
             never merge into one range); each entry validated as a whole —
             an out-of-range endpoint or a reversed interval (80–20%) rejects
             that entry instead of silently keeping the valid-looking end. */
          var byLabel = {}, approxByLabel = {}, labelOrder = [], pm, pre = /(降水概率|降雪概率)\s*(约\s*)?(\d+(?:\.\d+)?)(?:\s*[\u2013\u2014\-~\uff5e至]\s*(\d+(?:\.\d+)?))?\s*%/g;
          var sawProb = false;
          while ((pm = pre.exec(cond)) !== null) {
            sawProb = true;
            var lo = Number(pm[3]);
            var hi = pm[4] !== undefined ? Number(pm[4]) : lo;
            if (!(lo >= 0 && lo <= 100 && hi >= 0 && hi <= 100 && lo <= hi)) { continue; }
            if (!byLabel[pm[1]]) { byLabel[pm[1]] = []; labelOrder.push(pm[1]); }
            byLabel[pm[1]].push(lo, hi);
            /* R2-O018: keep 约 — an approximate probability must not
               harden into an exact figure on the face. Any contributing
               entry stated with 约 marks the merged range. */
            if (pm[2]) { approxByLabel[pm[1]] = true; }
          }
          if (labelOrder.length) {
            return labelOrder.map(function (label) {
              var ps = byLabel[label];
              var mn = Math.min.apply(null, ps), mx = Math.max.apply(null, ps);
              return label + (approxByLabel[label] ? '约 ' : ' ') +
                (mn === mx ? mn : mn + '–' + mx) + '%';
            }).join('，');
          }
          if (sawProb) { return null; } /* every probability entry was illegal */
          var m = cond.match(/全天降水量\s*(约\s*)?[0-9]+(?:\.[0-9]+)?\s*毫米/);
          if (m) { return '降水' + m[0].replace('全天降水量', '').replace(/\s+/g, ' '); }
          /* O-642/O-643/O-646/O-648: clause-level negation + qualifiers + day/night. */
          var clauses = cond.split(/[，。；;、]/);
          var pos = [], neg = false;
          clauses.forEach(function (c) {
            var has = /小雨|中雨|大雨|暴雨|阵雨|毛毛雨|雨夹雪|降雪|大雪|中雪|小雪|有雨|降水/.test(c);
            if (!has) { return; }
            /* R3-05: 未查到/不详 is unknown, not precipitation and not
               "no precipitation" — the clause contributes nothing. */
            if (/未查到|未查|不详|未知/.test(c)) { return; }
            /* R2-O019: negation counts only when it directly binds a
               precipitation word （无降水/无明显降雪/不会出现小雨）.
               A bare 无/不会 elsewhere in the clause （无大风但有小雨、
               小雨不会持续太久） must not flip the clause to 无降水. */
            if (/(无|没有|未见|不下|不会有|不会出现|不会下|基本无|无明显|无持续|没有明显)\s*(明显|持续)?\s*(降水|降雪|小雨|中雨|大雨|暴雨|阵雨|毛毛雨|雨夹雪|大雪|中雪|小雪)/.test(c)) { neg = true; return; }
            var when = /夜间|夜里|晚上|今晚/.test(c) ? '夜间' : (/白天|上午|下午|午后/.test(c) ? '白天' : '');
            /* R3-05: keep both qualifiers — 附近可能有阵雨 stays 附近可能. */
            var qual = (/附近|局地|局部|周边/.test(c) ? '附近' : '') +
                       (/可能|或有|也许/.test(c) ? '可能' : '');
            pos.push(when + qual + '有降水');
          });
          if (pos.length) { return pos.filter(function (v, i) { return pos.indexOf(v) === i; }).join('，'); }
          /* R2-O279: only the clause-level negation counts. A bare
             /无降水/ scan of the whole text would turn unknown clauses
             （是否无降水尚未知） into a definite 无降水 conclusion;
             legitimate 无降水 clauses already set neg above. */
          if (neg) { return '无降水'; }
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
            var h3s = card.querySelector('h3');
            var cityS = h3s ? h3s.textContent.replace(/\s/g, '') : '';
            if (cityS) { t.setAttribute('aria-label', cityS + (open ? '收起详情' : '展开详情')); } /* O-662 */
          }
          syncAllToggle(card); /* O-660 */
        }
        function syncAllToggle(card) {
          var sec = card.closest ? card.closest('.blk') : null;
          if (!sec) { return; }
          var btn = sec.querySelector('.wx-all-toggle');
          if (!btn) { return; }
          var cs = sec.querySelectorAll('.wx'), anyClosed = false;
          for (var i = 0; i < cs.length; i++) { if (cs[i].classList.contains('wx-collapsed')) { anyClosed = true; break; } }
          btn.textContent = anyClosed ? '全部展开' : '全部收起';
          btn.setAttribute('aria-expanded', anyClosed ? 'false' : 'true');
        }
        function markHome(name, scope) {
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
            if (hb && city) { hb.setAttribute('aria-label', city + (isHome ? '已设为常驻，点击取消' : '设为常驻')); }
            /* O-657/O-658: only (un)fold cards inside the given scope. */
            if (!scope || scope === document || (scope.contains && scope.contains(card))) { setCard(card, isHome); }
          }
        }
        /* [95+ L2] 单张天气卡水合：ensurePanel 水合新加载的期面板时复用同一逻辑
           （插 .wx-face、绑展开/常驻按钮）。
           R2-O278: node-level idempotence — hydrate retry after a
           later step threw (or coreMissing) re-runs this on cards
           already wired; a second .wx-face/.wx-actions pair would
           never be updated by setCard/markHome (they query the
           first match), so bail out when actions already exist. */
        function wxCard(card) {
          if (card.querySelector('.wx-actions')) { return; }
          var condEl = card.querySelector('.wx-cond');
          var cond = condEl ? condEl.textContent : '';
          var parts = [];
          var rain = rainOf(cond);
          if (rain) { parts.push(rain); }
          var aqi = aqiOf(card);
          if (aqi) { parts.push(aqi); }
          var anchor = condEl;
          /* R2-O278-R1: a retry after throwing between the face and
             actions inserts must reuse the existing .wx-face as the
             anchor (never insert a second summary) yet still add the
             missing actions below. */
          var existingFace = card.querySelector('.wx-face');
          if (existingFace) { anchor = existingFace; }
          else if (parts.length && condEl) {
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
          var moreEl = card.querySelector('.wx-more');
          if (moreEl) {
            if (!moreEl.id) { moreEl.id = 'wx-more-' + Math.random().toString(36).slice(2, 9); }
            toggle.setAttribute('aria-controls', moreEl.id); /* O-663 */
            if (!moreEl.dataset.wxSync) {
              moreEl.dataset.wxSync = '1';
              moreEl.addEventListener('toggle', function () { /* O-664 */
                var c2 = parentWx(this);
                if (c2 && c2.classList.contains('wx-collapsed') === this.open) { setCard(c2, this.open); }
              });
            }
          }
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
            var next = (home === name) ? null : name;
            home = next; /* O-656 keep in-memory copy in sync */
            try {
              if (next) { localStorage.setItem(HOME_KEY, next); } else { localStorage.removeItem(HOME_KEY); }
            } catch (e) { /* O-659 storage denied: still apply for this visit */ }
            markHome(next, c.closest ? c.closest('.issue-panel, #view-latest') || document : document);
          });
          actions.appendChild(homeBtn);
          if (anchor) { anchor.parentNode.insertBefore(actions, anchor.nextSibling); }
          else { card.insertBefore(actions, card.firstChild); }
        }
        var cards = document.querySelectorAll('.wx-grid > .wx');
        for (var i = 0; i < cards.length; i++) { wxCard(cards[i]); }
        function wxAllToggle(sec) {
          /* R2-O278: same retry idempotence at section level. */
          if (sec.querySelector('.wx-all-toggle')) { return; }
          var head = sec.querySelector('.blk-head');
          if (!head) { return; }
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
        var sections = document.querySelectorAll('.blk[id$="-weather"]');
        for (var j = 0; j < sections.length; j++) { wxAllToggle(sections[j]); }
        markHome(home, document.getElementById('view-latest') || document);
        window.addEventListener('storage', function (e) { /* O-661 */
          /* R2-O280-R1: sessionStorage.clear() in another tab also
             fires key===null; only localStorage events may clear the
             home city. */
          try { if (e && e.storageArea && e.storageArea !== window.localStorage) { return; } } catch (_) {}
          if (!e || (e.key !== HOME_KEY && e.key !== null)) { return; }
          /* R2-O280: key===null means another tab called
             localStorage.clear() — the home city is gone too;
             reset directly instead of re-reading storage. */
          home = (e.key === null) ? null : e.newValue;
          markHome(home, document);
        });
        if (window.matchMedia) { /* O-666 */
          var mqWide = window.matchMedia('(min-width: 861px)');
          var onMq = function () {
            var dets = document.querySelectorAll('.sec-note-details');
            for (var i = 0; i < dets.length; i++) { dets[i].open = mqWide.matches; }
          };
          if (mqWide.addEventListener) { mqWide.addEventListener('change', onMq); }
        }
        /* Per-issue 时区与数据口径 note: collapse on narrow screens so
           the first weather card reaches the first screen; desktop
           keeps it open. Text is untouched, one tap to read. */
        function wrapSecNote(note, wide) {
          if (note.closest('details')) { return; } /* already inside a <details> (e.g. §24 筛选口径): do not double-wrap */
          var det = document.createElement('details');
          det.className = 'sec-note-details';
          if (wide) { det.open = true; }
          var sum = document.createElement('summary');
          var blk = note.closest ? note.closest('.blk') : null;
          sum.textContent = (blk && /-weather$/.test(blk.id)) ? '时区与数据口径' : '栏目说明'; /* O-665 */
          det.appendChild(sum);
          note.parentNode.insertBefore(det, note);
          det.appendChild(note);
        }
        /* [95+ L2] 单面板天气水合：ensurePanel 水合新加载的期面板时复用；
           卡片＋全部展开/收起＋sec-note 折叠；最后 markHome 让新面板的常驻城市卡展开。 */
        function hydrateWeatherPanel(panel) {
          var pCards = panel.querySelectorAll('.wx-grid > .wx');
          for (var i = 0; i < pCards.length; i++) { wxCard(pCards[i]); }
          var pSecs = panel.querySelectorAll('.blk[id$="-weather"]');
          for (var j = 0; j < pSecs.length; j++) { wxAllToggle(pSecs[j]); }
          var pNotes = panel.querySelectorAll('.sec-note');
          var wide = window.matchMedia ? window.matchMedia('(min-width: 861px)').matches : true;
          for (var n = 0; n < pNotes.length; n++) { wrapSecNote(pNotes[n], wide); }
          markHome(home, panel); /* O-658 scope to new panel */
        }
        window.__hydrateWeatherPanel = hydrateWeatherPanel;
        var notes = document.querySelectorAll('.sec-note');
        var wide = window.matchMedia ? window.matchMedia('(min-width: 861px)').matches : true;
        for (var n = 0; n < notes.length; n++) {
          wrapSecNote(notes[n], wide);
        }
      })();

      /* ---------- masthead special issues dropdown (S-03/S-04/S-05) ---------- */
      (function () {
        var menu = document.getElementById('special-menu');
        var trigger = document.getElementById('special-trigger');
        var dropdown = document.getElementById('special-dropdown');
        if (!menu || !trigger || !dropdown) return;
        var items = Array.prototype.slice.call(dropdown.querySelectorAll('a.special-item'));
        /* R2-O225: dropdown head count derives from rendered items;
           the static HTML number stays as the no-JS fallback and is
           pinned against the items by the site_quality gate. */
        var countEl = dropdown.querySelector(
          '.special-dropdown-head span:last-child');
        if (countEl) {
          countEl.textContent = '共 ' + items.length + ' 篇';
        }
        var hoverMq = window.matchMedia ? window.matchMedia('(hover: hover) and (pointer: fine)') : null;
        var openTimer = null;
        var closeTimer = null;
        /* V-S03 状态模型：pinned 表示用户用点击/键盘明确打开。
           hover 打开后点箭头 = 钉住保持打开（不再被点击关掉）；
           钉住后再点箭头才关闭。mouseleave/外部点击/Escape 仍关闭。 */
        var pinned = false;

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
        function setOpen(open, pin) {
          clearTimers();
          pinned = !!(open && pin);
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
          if (!isOpen()) {
            setOpen(true, true);
          } else if (!pinned) {
            /* hover 已打开：点击是确认/钉住，不是关闭 */
            setOpen(true, true);
          } else {
            setOpen(false);
          }
        });
        trigger.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
            /* R2-O221: same three-state toggle as mouse click, so the
               '收起' aria-label never lies: closed -> pin open + focus
               first item; hover-open -> pin (focus stays on trigger);
               pinned -> close (focus stays on trigger). */
            e.preventDefault();
            if (!isOpen()) {
              setOpen(true, true);
              focusItem(0);
            } else if (!pinned) {
              setOpen(true, true);
            } else {
              setOpen(false);
            }
          } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            setOpen(true, true);
            focusItem(0);
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setOpen(true, true);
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
            /* 焦点在下拉项内（键盘导航中）时不因鼠标移开关闭；
               焦点只在触发器/主链接上时 mouseleave 照常关闭（含钉住态）。 */
            if (items.indexOf(document.activeElement) === -1) {
              setOpen(false);
            }
          }, 220);
        });
        menu.addEventListener('focusout', function (e) {
          var next = e.relatedTarget;
          if (!next || !menu.contains(next)) {
            /* R2-O223: cancel a queued hover-open even when the menu
               is not open yet, so Tabbing away inside the 120ms
               window cannot pop it open after focus has left. */
            clearTimers();
            if (isOpen()) {
              setOpen(false);
            }
          }
        });

        document.addEventListener('click', function (e) {
          if (!menu.contains(e.target)) {
            /* R2-O222: unconditional timer cancel first (mixed input:
               hover-queued open + touch/programmatic outside click). */
            clearTimers();
            if (isOpen()) {
              setOpen(false);
            }
          }
        });
        document.addEventListener('keydown', function (e) {
          if (e.key === 'Escape' && isOpen()) {
            /* R2-O224: only steal the key + return focus when focus is
               inside the menu; hover-open with focus elsewhere just
               closes, leaving focus and other Escape handlers alone. */
            var insideMenu = menu.contains(document.activeElement);
            if (insideMenu) {
              e.preventDefault();
            }
            setOpen(false);
            if (insideMenu) {
              trigger.focus();
            }
          }
        });
        window.addEventListener('pageshow', function () {
          setOpen(false);
        });
      })();
      /* ---------- About gallery evaluator filter ---------- */
      (function () {
        /* [95+ P3-I1] 首屏 IIFE 抽成可重入函数：拆分后关于面板按需加载，
           解析时可能只有占位 div（无 .gallery-filter），绑定改由 hydrateExtra
           在面板就位后调 window.__wireAboutGallery(panel) 重建；
           dataset.galleryBound 守卫防重复绑定（与 dataset.navBound 同款）。
           解析时仍立即调一次，内联/monolith 树行为不变。 */
        function wireAboutGallery(panel) {
          var viewAbout = panel || document.getElementById('view-about');
          if (!viewAbout) { return; }
          var bar = viewAbout.querySelector('.gallery-filter');
          if (!bar) { return; }
          if (viewAbout.dataset.galleryBound) { return; }
          viewAbout.dataset.galleryBound = '1';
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
        }
        window.__wireAboutGallery = wireAboutGallery;
        wireAboutGallery(document.getElementById('view-about'));
      })();
      /* ---------- About birthdays auto age & today badge ---------- */
      (function () {
        function calcBirthdayStatus(birthStr, refDate) {
          /* R2-O281: strict shape + real calendar date + no future
             births. Anything else returns null so the 计算中…
             placeholder stays instead of a fabricated age. */
          var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(birthStr || ''));
          if (!m) return null;
          var by = parseInt(m[1], 10);
          var bm = parseInt(m[2], 10);
          var bd = parseInt(m[3], 10);
          if (bm < 1 || bm > 12 || bd < 1) return null;
          var leap = (by % 4 === 0 && by % 100 !== 0) || by % 400 === 0;
          var daysInMonth = [31, leap ? 29 : 28, 31, 30, 31, 30,
                             31, 31, 30, 31, 30, 31][bm - 1];
          if (bd > daysInMonth) return null;
          var now = (refDate && typeof refDate.getFullYear === 'function') ? refDate : new Date();
          var ny = now.getFullYear();
          var nm = now.getMonth() + 1;
          var nd = now.getDate();
          if (by > ny || (by === ny && (bm > nm || (bm === nm && bd > nd)))) {
            return null; /* future birth date is invalid, not 0 岁 */
          }
          var age = ny - by;
          if (nm < bm || (nm === bm && nd < bd)) {
            age -= 1;
          }
          var isToday = (nm === bm && nd === bd);
          var label = age < 1 ? '0 岁 · 未满 1 岁' : (age + ' 岁');
          return { age: age, isToday: isToday, label: label };
        }
        function wireAboutBirthdays(panel, refDate) {
          var viewAbout = panel || document.getElementById('view-about');
          if (!viewAbout) return;
          var cards = viewAbout.querySelectorAll('.bday-card[data-birth]');
          if (!cards || !cards.length) return;
          for (var i = 0; i < cards.length; i++) {
            var card = cards[i];
            var st = calcBirthdayStatus(card.getAttribute('data-birth'), refDate);
            if (!st) continue;
            var ageEl = card.querySelector('[data-bday-age]');
            if (ageEl) ageEl.textContent = st.label;
            var todayEl = card.querySelector('.bday-today');
            if (todayEl) todayEl.hidden = !st.isToday;
            card.classList.toggle('is-today', st.isToday);
          }
        }
        /* R2-O282: age / 今天 badge follow the visitor's local date
           (per the About copy), so a page left open across local
           midnight — or restored from BFCache days later — must
           recompute instead of freezing at init time. Same trio as
           part-16's banner refresh; registration is idempotent and
           the panel is located fresh each time (it may not be
           hydrated yet, in which case this round is skipped). */
        function refreshAboutBirthdays() {
          wireAboutBirthdays(document.getElementById('view-about'));
        }
        var bdayRefreshWired = false;
        function ensureBirthdayRefresh() {
          if (bdayRefreshWired) { return; }
          bdayRefreshWired = true;
          window.setInterval(refreshAboutBirthdays, 60000);
          document.addEventListener('visibilitychange', function () {
            if (document.visibilityState === 'visible') {
              refreshAboutBirthdays();
            }
          });
          window.addEventListener('pageshow', function (ev) {
            if (ev && ev.persisted) { refreshAboutBirthdays(); }
          });
        }
        window.__calcBirthdayStatus = calcBirthdayStatus;
        window.__wireAboutBirthdays = function (panel, refDate) {
          ensureBirthdayRefresh();
          wireAboutBirthdays(panel, refDate);
        };
        window.__refreshAboutBirthdays = refreshAboutBirthdays;
        ensureBirthdayRefresh();
        wireAboutBirthdays(document.getElementById('view-about'));
      })();

      /* R2-O339 print expand start */
      /* Full-briefing print: content-type <details> that ship closed
         (planet table, section notes, weather detail) are opened for
         printing and restored afterwards. Quickread (duplicates the
         body) and the calculator (interactive) are hidden by the
         print CSS instead, never opened here. Only details this hook
         opened are closed again, so a reader's own open state and a
         repeated beforeprint both survive. */
      (function () {
        var openedForPrint = [];
        function expandForPrint() {
          var list = document.querySelectorAll(
            'details.planet-details, details.sec-note-details, details.wx-more');
          for (var i = 0; i < list.length; i++) {
            if (!list[i].open) { list[i].open = true; openedForPrint.push(list[i]); }
          }
        }
        function restoreAfterPrint() {
          for (var i = 0; i < openedForPrint.length; i++) {
            openedForPrint[i].open = false;
          }
          openedForPrint = [];
        }
        window.addEventListener('beforeprint', expandForPrint);
        window.addEventListener('afterprint', restoreAfterPrint);
        window.__printExpandDetails = expandForPrint;
        window.__printRestoreDetails = restoreAfterPrint;
      })();
      /* R2-O339 print expand end */
