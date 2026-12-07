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
          if (typeof window !== 'undefined' && typeof window.syncSecnavSpy === 'function') {
            if (typeof window.requestAnimationFrame === 'function') {
              window.requestAnimationFrame(function () { window.syncSecnavSpy(); });
            } else {
              window.syncSecnavSpy();
            }
          }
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
            syncWxBandHome(next);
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
        var WX_CITY_ORDER = ['鞍山', '卡尔加里', '沈阳', '京都', '海斯'];
        function parseWxBandEntry(card) {
          var h3 = card.querySelector('h3');
          var city = h3 ? h3.textContent.replace(/\s+/g, '') : '';
          var tempEl = card.querySelector('.wx-temp');
          var condEl = card.querySelector('.wx-cond');
          var tempText = tempEl ? tempEl.textContent.replace(/\s+/g, ' ').trim() : '';
          var condText = condEl ? condEl.textContent.replace(/\s+/g, ' ').trim() : '';
          var hiMissing = /(?:当日|今日)?最高[^，。；]{0,6}(?:未查到|未查|不详|未知)/.test(condText) ||
                          /最高[^，。；]{0,6}(?:未查到|未查|不详|未知)/.test(tempText);
          var loMissing = /(?:当日|今日|夜间)?最低[^，。；]{0,6}(?:未查到|未查|不详|未知)/.test(condText) ||
                          /最低[^，。；]{0,6}(?:未查到|未查|不详|未知)/.test(tempText);
          var bothMissing = /(?:气温|温度)[^，。；]{0,6}(?:未查到|未查|不详|未知)/.test(condText + ' ' + tempText);
          var m = tempText.match(/(约\s*)?([+\-−]?\d+(?:\.\d+)?)\s*°\s*C?\s*\/\s*(约\s*)?([+\-−]?\d+(?:\.\d+)?)\s*°\s*C?/i);
          var lo = null, hi = null, loApprox = false, hiApprox = false;
          if (m) {
            var a = parseFloat(m[2].replace('−', '-'));
            var b = parseFloat(m[4].replace('−', '-'));
            if (isFinite(a) && isFinite(b)) {
              if (a <= b) { lo = a; hi = b; loApprox = !!m[1]; hiApprox = !!m[3]; }
              else { lo = b; hi = a; loApprox = !!m[3]; hiApprox = !!m[1]; }
            }
          }
          if (bothMissing || hiMissing || loMissing || lo === null || hi === null) {
            var note = '气温未查到';
            if (hiMissing && !loMissing) {
              var lm = condText.match(/最低\s*(约\s*)?([+\-−]?\d+(?:\.\d+)?)\s*°\s*C?/i);
              if (lm) {
                note = '最低' + (lm[1] ? '约 ' : '') + lm[2].replace('−', '-') + '°C · 最高未查到';
              } else if (lo !== null) {
                note = '最低' + (loApprox ? '约 ' : '') + lo + '°C · 最高未查到';
              } else {
                note = '最高未查到';
              }
            } else if (loMissing && !hiMissing) {
              var hm = condText.match(/最高\s*(约\s*)?([+\-−]?\d+(?:\.\d+)?)\s*°\s*C?/i);
              if (hm) {
                note = '最高' + (hm[1] ? '约 ' : '') + hm[2].replace('−', '-') + '°C · 最低未查到';
              } else if (hi !== null) {
                note = '最高' + (hiApprox ? '约 ' : '') + hi + '°C · 最低未查到';
              } else {
                note = '最低未查到';
              }
            }
            return { city: city, card: card, missing: true, note: note };
          }
          return {
            city: city, card: card, missing: false,
            lo: lo, hi: hi, loApprox: loApprox, hiApprox: hiApprox
          };
        }
        function wxBandTone(lo, hi) {
          var mid = (lo + hi) / 2;
          if (mid <= 0) return 'tone-cold';
          if (mid <= 10) return 'tone-cool';
          if (mid <= 20) return 'tone-mild';
          return 'tone-warm';
        }
        function buildWeatherRangeBand(sec) {
          if (!sec || sec.querySelector('.wx-band-plate')) { return; }
          var grid = sec.querySelector('.wx-grid');
          if (!grid) { return; }
          var cardList = grid.querySelectorAll(':scope > .wx');
          if (!cardList.length) { return; }
          var byCity = {};
          var extras = [];
          for (var i = 0; i < cardList.length; i++) {
            var entry = parseWxBandEntry(cardList[i]);
            if (!entry.city) continue;
            if (WX_CITY_ORDER.indexOf(entry.city) !== -1 && !byCity[entry.city]) {
              byCity[entry.city] = entry;
            } else {
              extras.push(entry);
            }
          }
          var entries = [];
          for (var c = 0; c < WX_CITY_ORDER.length; c++) {
            if (byCity[WX_CITY_ORDER[c]]) { entries.push(byCity[WX_CITY_ORDER[c]]); }
          }
          for (var e = 0; e < extras.length; e++) { entries.push(extras[e]); }
          var gMin = Infinity, gMax = -Infinity, validCount = 0;
          for (var v = 0; v < entries.length; v++) {
            if (!entries[v].missing) {
              validCount++;
              if (entries[v].lo < gMin) gMin = entries[v].lo;
              if (entries[v].hi > gMax) gMax = entries[v].hi;
            }
          }
          if (validCount < 2 || !isFinite(gMin) || !isFinite(gMax)) { return; }
          var span = Math.max(gMax - gMin, 1);
          var hasZero = gMin < 0 && gMax > 0;
          var zeroPct = hasZero ? ((0 - gMin) / span) * 100 : -1;

          var plate = document.createElement('div');
          plate.className = 'wx-band-plate' + (hasZero ? ' has-zero' : '');
          plate.setAttribute('role', 'region');
          plate.setAttribute('aria-label', '五城今日温差带对照');

          var head = document.createElement('div');
          head.className = 'wx-band-head';
          var titleEl = document.createElement('span');
          titleEl.className = 'wx-band-title';
          titleEl.textContent = '五城温差带';
          var metaEl = document.createElement('span');
          metaEl.className = 'wx-band-meta';
          metaEl.textContent = '同尺 ' + gMin + '°C ～ ' + gMax + '°C' + (hasZero ? ' · 虚线 0°C' : '') + ' · 点城市看详情';
          head.appendChild(titleEl);
          head.appendChild(metaEl);
          plate.appendChild(head);

          var rowsWrap = document.createElement('div');
          rowsWrap.className = 'wx-band-rows';

          for (var r = 0; r < entries.length; r++) {
            var it = entries[r];
            var row = document.createElement('button');
            row.type = 'button';
            row.className = 'wx-band-row' + (it.missing ? ' is-missing' : '');
            row.setAttribute('data-wx-city', it.city);

            var citySpan = document.createElement('span');
            citySpan.className = 'wx-band-city';
            citySpan.textContent = it.city;
            row.appendChild(citySpan);

            var lane = document.createElement('span');
            lane.className = 'wx-band-lane';

            if (it.missing) {
              row.setAttribute('aria-label', it.city + '：' + it.note + '，点击查看详情');
              var miss = document.createElement('span');
              miss.className = 'wx-band-missing-note';
              miss.textContent = it.note;
              lane.appendChild(miss);
            } else {
              var loPct = ((it.lo - gMin) / span) * 100;
              var hiPct = ((it.hi - gMin) / span) * 100;
              var loTxt = (it.loApprox ? '约' : '') + it.lo + '°';
              var hiTxt = (it.hiApprox ? '约' : '') + it.hi + '°';
              row.setAttribute('aria-label', it.city + '：最低 ' + loTxt + 'C，最高 ' + hiTxt + 'C，点击查看详情');

              var rail = document.createElement('span');
              rail.className = 'wx-band-rail';

              if (hasZero) {
                var z = document.createElement('span');
                z.className = 'wx-band-zero';
                z.style.left = zeroPct.toFixed(2) + '%';
                z.setAttribute('aria-hidden', 'true');
                if (r === 0) {
                  var zl = document.createElement('span');
                  zl.className = 'wx-band-zero-lbl';
                  zl.textContent = '0°';
                  z.appendChild(zl);
                }
                rail.appendChild(z);
              }

              var bar = document.createElement('span');
              bar.className = 'wx-band-bar ' + wxBandTone(it.lo, it.hi);
              bar.style.left = loPct.toFixed(2) + '%';
              bar.style.width = Math.max(hiPct - loPct, 1.5).toFixed(2) + '%';
              bar.setAttribute('aria-hidden', 'true');
              rail.appendChild(bar);

              var loEl = document.createElement('span');
              loEl.className = 'wx-band-end wx-band-end--lo';
              loEl.style.left = loPct.toFixed(2) + '%';
              loEl.textContent = loTxt;
              rail.appendChild(loEl);

              var hiEl = document.createElement('span');
              hiEl.className = 'wx-band-end wx-band-end--hi';
              hiEl.style.left = Math.max(hiPct, loPct + 1.5).toFixed(2) + '%';
              hiEl.textContent = hiTxt;
              rail.appendChild(hiEl);

              lane.appendChild(rail);
            }

            row.appendChild(lane);
            if (!it.card.id) {
              it.card.id = (sec.id || 'wx') + '-city-' + r;
            }
            row.setAttribute('aria-controls', it.card.id);
            row.addEventListener('click', (function (targetCard) {
              return function () {
                setCard(targetCard, true);
                targetCard.classList.remove('wx-band-flash');
                void targetCard.offsetWidth;
                targetCard.classList.add('wx-band-flash');
                window.setTimeout(function () { targetCard.classList.remove('wx-band-flash'); }, 900);
                if (targetCard.scrollIntoView) {
                  targetCard.scrollIntoView({
                    behavior: (window.__scrollBehavior ? window.__scrollBehavior() : 'smooth'),
                    block: 'nearest'
                  });
                }
              };
            })(it.card));
            rowsWrap.appendChild(row);
          }

          plate.appendChild(rowsWrap);
          grid.parentNode.insertBefore(plate, grid);
        }
        function syncWxBandHome(name) {
          var rows = document.querySelectorAll('.wx-band-row[data-wx-city]');
          for (var i = 0; i < rows.length; i++) {
            var isHome = !!name && rows[i].getAttribute('data-wx-city') === name;
            rows[i].classList.toggle('is-home', isHome);
            var cityEl = rows[i].querySelector('.wx-band-city');
            if (!cityEl) continue;
            var star = cityEl.querySelector('.wx-band-home-star');
            if (isHome && !star) {
              star = document.createElement('span');
              star.className = 'wx-band-home-star';
              star.setAttribute('aria-hidden', 'true');
              star.textContent = '★';
              cityEl.appendChild(star);
            } else if (!isHome && star) {
              star.parentNode.removeChild(star);
            }
          }
        }
        var sections = document.querySelectorAll('.blk[id$="-weather"]');
        for (var j = 0; j < sections.length; j++) {
          wxAllToggle(sections[j]);
          buildWeatherRangeBand(sections[j]);
        }
        markHome(home, document.getElementById('view-latest') || document);
        syncWxBandHome(home);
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
          syncWxBandHome(home);
        });
        if (window.matchMedia) { /* O-666 + I-25: preserve user-toggled state across 860px */
          var mqWide = window.matchMedia('(min-width: 861px)');
          var onMq = function () {
            var dets = document.querySelectorAll('.sec-note-details');
            for (var i = 0; i < dets.length; i++) {
              if (dets[i].dataset.userToggled === '1') { continue; }
              dets[i].open = mqWide.matches;
            }
          };
          if (mqWide.addEventListener) { mqWide.addEventListener('change', onMq); }
        }
        /* Per-issue 时区与数据口径 note: collapse on narrow screens, preserve user toggle state (I-25). */
        function wrapSecNote(note, wide) {
          if (note.closest('details')) { return; } /* already inside a <details> (e.g. §24 筛选口径): do not double-wrap */
          var det = document.createElement('details');
          det.className = 'sec-note-details';
          if (wide) { det.open = true; }
          var sum = document.createElement('summary');
          var blk = note.closest ? note.closest('.blk') : null;
          var txt = note.textContent || '';
          var label = '栏目说明';
          if ((blk && /-weather$/.test(blk.id)) || (!blk && /北京时间|时区|截稿/.test(txt))) {
            label = '时区与数据口径';
          } else if (blk && /-finance$/.test(blk.id)) {
            label = /休市/.test(txt) ? '休市与数据口径' : '市场数据口径';
          } else if (blk) {
            var h2 = blk.querySelector(':scope > .blk-head h2');
            var bt = h2 ? h2.textContent.replace(/\s+/g, ' ').trim() : '';
            if (bt) { label = bt + '说明'; }
          }
          sum.textContent = label; /* O-665 + I-26 */
          det.appendChild(sum);
          sum.addEventListener('click', function () { det.dataset.userToggled = '1'; });
          note.parentNode.insertBefore(det, note);
          det.appendChild(note);
        }
        /* =================================================================
           Front-Page Overview (.fp-grid):
           DOM order === Visual order on both Desktop (2-col) and Mobile (1-col):
           Lead-in + Almanac sub-anchor chips -> 5-City Temp Band -> Quickread.
           Gracefully skips empty shell on historical issues without lead-in/band.
           ================================================================= */
        function buildFrontPageOverview(panel) {
          if (!panel || !panel.querySelector || panel.querySelector('.fp-grid')) { return; }
          var leadIn = panel.querySelector('.lead-in');
          var quickread = panel.querySelector('details.quickread');
          var bandPlate = panel.querySelector('.wx-band-plate');
          if (!leadIn && !bandPlate) { return; } /* I-39: never render empty front-page shell */
          var anchor = leadIn || quickread || panel.querySelector('.cat-group, section.blk');
          if (!anchor || !anchor.parentNode) { return; }

          var fp = document.createElement('div');
          fp.className = 'fp-grid' + (bandPlate ? '' : ' fp-single-col');
          fp.setAttribute('role', 'region');
          fp.setAttribute('aria-label', '本期头版总览');

          var left = document.createElement('div');
          left.className = 'fp-col-left';
          var right = document.createElement('div');
          right.className = 'fp-col-right';

          var prevNote = anchor.previousElementSibling;
          anchor.parentNode.insertBefore(fp, anchor);
          if (prevNote && prevNote.classList && prevNote.classList.contains('sec-note-details')) {
            fp.parentNode.insertBefore(prevNote, fp.nextSibling);
          }
          if (leadIn) { left.appendChild(leadIn); }

          /* Extract up to 2 live Almanac micro-chips with direct sub-anchors (I-16, N-05, N-10, I-29) */
          var astroSec = panel.querySelector('section.blk[id$="-astro"]');
          if (astroSec) {
            var chips = [];
            var skyCard = astroSec.querySelector('.sky-card');
            var skyEl = skyCard ? skyCard.querySelector('.sky') : null;
            if (skyEl) {
              var sm = (skyEl.textContent || '').match(/综合评级[：:]\s*([^\s（(，。]+)/);
              if (sm) {
                var cloudM = (skyEl.textContent || '').match(/云量[^\d]{0,4}(\d+%)/);
                chips.push({
                  dot: 'is-mint',
                  text: '当晚观星：' + sm[1] + (cloudM ? '（云量 ' + cloudM[1] + '）' : '') + ' ↓',
                  target: skyCard || astroSec
                });
              }
            }
            var guaEl = astroSec.querySelector('.astro--gua, .astro');
            var guaH3 = guaEl ? guaEl.querySelector('h3') : null;
            var moonEl = astroSec.querySelector('.moon-plate');
            var guaName = '';
            if (guaH3) {
              var gm = (guaH3.textContent || '').match(/今日一卦[：:]\s*([^（(，。\s]+)/);
              if (gm) { guaName = gm[1]; }
            }
            var moonTxt = '';
            if (moonEl && moonEl.getAttribute) {
              var ph = moonEl.getAttribute('data-phase') || '';
              var il = moonEl.getAttribute('data-illum') || '';
              if (ph) { moonTxt = ph + (il ? ' ' + il + '%' : ''); }
            }
            if (guaName || moonTxt) {
              chips.push({
                dot: '',
                text: (guaName ? guaName : '') + (guaName && moonTxt ? ' · ' : '') + moonTxt + ' ↓',
                target: guaEl || moonEl || astroSec
              });
            }
            if (chips.length) {
              var chipWrap = document.createElement('div');
              chipWrap.className = 'fp-almanac-chips';
              for (var ci = 0; ci < chips.length; ci++) {
                var cb = document.createElement('button');
                cb.type = 'button';
                cb.className = 'fp-chip';
                var dotSp = document.createElement('span');
                dotSp.className = 'fp-chip-dot' + (chips[ci].dot ? ' ' + chips[ci].dot : '');
                dotSp.setAttribute('aria-hidden', 'true');
                var txtSp = document.createElement('span');
                txtSp.textContent = chips[ci].text;
                cb.appendChild(dotSp);
                cb.appendChild(txtSp);
                cb.addEventListener('click', (function (sec, subTarget) {
                  return function () {
                    if (typeof window.__userNav === 'function') { window.__userNav(); }
                    if (typeof window.__expandSectionIfFolded === 'function') { window.__expandSectionIfFolded(sec); }
                    var dest = subTarget || sec;
                    if (dest.scrollIntoView) {
                      dest.scrollIntoView({ behavior: (window.__scrollBehavior ? window.__scrollBehavior() : 'smooth'), block: 'start' });
                    }
                  };
                })(astroSec, chips[ci].target));
                chipWrap.appendChild(cb);
              }
              left.appendChild(chipWrap);
            }
          }

          fp.appendChild(left);
          if (bandPlate) {
            right.appendChild(bandPlate);
            fp.appendChild(right);
          }
          /* I-28: quickread sits after right in DOM so mobile & desktop Tab/visual order match 100% */
          if (quickread) { fp.appendChild(quickread); }
        }

        /* =================================================================
           Mobile 5-Pillar Sticky Nav & MUJI Catalog Modal (001-036 compatible)
           ================================================================= */
        var ED_PILLARS = [
          { id: 'cities', full: '五城晨事', short: '五城', sufs: ['weather', 'news', 'events', 'campus'] },
          { id: 'news_market', full: '世声市潮', short: '世声', sufs: ['headlines', 'highlights', 'finance', 'sports', 'gossip'] },
          { id: 'life', full: '起居三餐', short: '起居', sufs: ['wellness', 'meal'] },
          { id: 'study', full: '案头开卷', short: '开卷', sufs: ['english', 'ai', 'agent', 'history', 'quote', 'poem', 'reading'] },
          { id: 'astro_art', full: '观星番影', short: '星影', sufs: ['astronomy', 'astro', 'tarot', 'song', 'anime', 'flashnews'] }
        ];
        var SUF_TO_PILLAR = {};
        for (var pi = 0; pi < ED_PILLARS.length; pi++) {
          for (var si = 0; si < ED_PILLARS[pi].sufs.length; si++) {
            SUF_TO_PILLAR[ED_PILLARS[pi].sufs[si]] = ED_PILLARS[pi].id;
          }
        }
        window.__ED_PILLARS = ED_PILLARS;
        window.__SUF_TO_PILLAR = SUF_TO_PILLAR;

        /* S-05: Exact-offset scroll + arrival verification + highlight lock until reader scrolls or cross-navigates */
        var pillarJumpLock = null;
        var pillarLockTimer = null;
        var pillarNavSeq = 0;
        function clearPillarLock() {
          pillarJumpLock = null;
          if (pillarLockTimer) {
            window.clearTimeout(pillarLockTimer);
            pillarLockTimer = null;
          }
        }
        window.__clearPillarLock = clearPillarLock;
        /* Hook window.__userNav so any cross-navigation immediately cancels an active pillar lock */
        if (typeof window.__userNav === 'function' && !window.__userNav._pillarWrapped) {
          var origUserNav = window.__userNav;
          var wrappedUserNav = function () {
            pillarNavSeq++;
            clearPillarLock();
            return origUserNav.apply(this, arguments);
          };
          wrappedUserNav._pillarWrapped = true;
          window.__userNav = wrappedUserNav;
        }
        if (typeof window.addEventListener === 'function') {
          window.addEventListener('touchstart', clearPillarLock, { passive: true });
          window.addEventListener('wheel', clearPillarLock, { passive: true });
          window.addEventListener('keydown', function (e) {
            if (e && (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'PageDown' || e.key === 'PageUp' || e.key === 'Home' || e.key === 'End' || e.key === ' ')) {
              clearPillarLock();
            }
          }, { passive: true });
          document.addEventListener('click', function (e) {
            if (e && e.target && e.target.closest && e.target.closest('a[href^="#"]')) {
              clearPillarLock();
            }
          }, true);
        }

        function getPillarScrollOffset(navEl) {
          var topH = 0;
          try { topH = parseFloat(window.getComputedStyle(document.documentElement).getPropertyValue('--tabs-h')) || 0; } catch (_) {}
          var navH = (navEl && navEl.offsetHeight) || 42;
          return topH + navH + 8;
        }

        /* I-08: Isolate hidden .secnav-scroll from keyboard/SR focus on <=860px */
        function syncHiddenSecnavA11y() {
          var isMob = window.matchMedia ? window.matchMedia('(max-width: 860px)').matches : false;
          var scrollers = document.querySelectorAll('.secnav .secnav-scroll');
          for (var i = 0; i < scrollers.length; i++) {
            var sc = scrollers[i];
            if (isMob) {
              sc.setAttribute('aria-hidden', 'true');
              try { sc.inert = true; } catch (_) {}
            } else {
              sc.removeAttribute('aria-hidden');
              try { sc.inert = false; } catch (_) {}
            }
            var links = sc.querySelectorAll('a');
            for (var k = 0; k < links.length; k++) {
              if (isMob) { links[k].setAttribute('tabindex', '-1'); }
              else { links[k].removeAttribute('tabindex'); }
            }
          }
        }
        if (window.matchMedia) {
          var mobNavMq = window.matchMedia('(max-width: 860px)');
          if (mobNavMq.addEventListener) { mobNavMq.addEventListener('change', syncHiddenSecnavA11y); }
        }

        function setPillarActiveState(strip, activePid) {
          var btns = strip.querySelectorAll('.ed-pillar-btn');
          for (var b = 0; b < btns.length; b++) {
            var isAct = !!activePid && btns[b].getAttribute('data-pillar') === activePid;
            btns[b].classList.toggle('is-active', isAct);
            if (isAct) { btns[b].setAttribute('aria-current', 'location'); }
            else { btns[b].removeAttribute('aria-current'); }
          }
        }

        function wireMobilePillarNav(panel) {
          if (!panel || !panel.querySelector) { return; }
          var nav = panel.querySelector('.secnav');
          if (!nav || nav.querySelector('.ed-pillar-strip')) { return; }
          var strip = document.createElement('div');
          strip.className = 'ed-pillar-strip';
          strip.setAttribute('aria-label', '五大板块导航');
          var domSecs = panel.querySelectorAll('section.blk[id]');
          var secCount = domSecs.length;

          /* S-04: Resolve each pillar's FIRST target strictly in actual DOM order */
          var firstByPillar = {};
          for (var d = 0; d < domSecs.length; d++) {
            var dm = (domSecs[d].id || '').match(/-([a-z0-9]+)$/);
            var dPid = dm ? SUF_TO_PILLAR[dm[1]] : null;
            if (dPid && !firstByPillar[dPid]) {
              firstByPillar[dPid] = domSecs[d];
            }
          }

          for (var i = 0; i < ED_PILLARS.length; i++) {
            var p = ED_PILLARS[i];
            var target = firstByPillar[p.id] || null;
            if (!target) { continue; }
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'ed-pillar-btn' + (i === 0 ? ' is-active' : '');
            btn.setAttribute('data-pillar', p.id);
            if (i === 0) { btn.setAttribute('aria-current', 'location'); }
            var fullSp = document.createElement('span');
            fullSp.className = 'ed-pillar-full';
            fullSp.textContent = p.full;
            var shortSp = document.createElement('span');
            shortSp.className = 'ed-pillar-short';
            shortSp.textContent = p.short;
            btn.appendChild(fullSp);
            btn.appendChild(shortSp);
            btn.addEventListener('click', (function (sec, navEl, pillarId) {
              return function () {
                if (typeof window.__userNav === 'function') { window.__userNav(); }
                if (typeof window.__expandSectionIfFolded === 'function') { window.__expandSectionIfFolded(sec); }
                clearPillarLock();
                var seq = ++pillarNavSeq;
                pillarJumpLock = { pid: pillarId, seq: seq, holdUntilUserScroll: true };
                setPillarActiveState(strip, pillarId);
                var offset = getPillarScrollOffset(navEl);
                var targetTop = Math.max(0, Math.round(window.scrollY + sec.getBoundingClientRect().top - offset));
                var beh = window.__scrollBehavior ? window.__scrollBehavior() : 'smooth';
                if (window.scrollTo) {
                  window.scrollTo({ top: targetTop, behavior: beh });
                } else if (sec.scrollIntoView) {
                  sec.scrollIntoView({ behavior: beh, block: 'start' });
                }
                /* I-10: Move keyboard/SR focus to jumped section without visual jump */
                if (!sec.hasAttribute('tabindex')) { sec.setAttribute('tabindex', '-1'); }
                try { sec.focus({ preventScroll: true }); } catch (_) {}
                /* I-11: Keep URL anchor aligned with section without polluting Back stack */
                if (sec.id && window.history && typeof window.history.replaceState === 'function') {
                  try { window.history.replaceState(null, '', '#' + sec.id); } catch (_) {}
                }
                /* Arrival verification: if layout shifted mid-flight, snap cleanly once */
                pillarLockTimer = window.setTimeout(function () {
                  if (pillarNavSeq !== seq || !pillarJumpLock) { return; }
                  var curDelta = sec.getBoundingClientRect().top - getPillarScrollOffset(navEl);
                  if (Math.abs(curDelta) > 12 && window.scrollTo) {
                    var fixTop = Math.max(0, Math.round(window.scrollY + curDelta));
                    window.scrollTo({ top: fixTop, behavior: 'auto' });
                  }
                  setPillarActiveState(strip, pillarId);
                }, 520);
              };
            })(target, nav, p.id));
            strip.appendChild(btn);
          }

          var tools = nav.querySelector('.secnav-tools');
          if (tools) { nav.insertBefore(strip, tools); }
          else { nav.appendChild(strip); }

          /* N-09: Dynamic section count & issue date on TOC button */
          var tocBtn = nav.querySelector('.toc-btn');
          if (tocBtn && secCount > 0 && !tocBtn.getAttribute('data-ed-count')) {
            tocBtn.setAttribute('data-ed-count', String(secCount));
            var dateNode = panel.querySelector('.issue-date');
            var datePrefix = dateNode ? dateNode.textContent.replace(/\s+/g, ' ').trim().split('·')[0].trim() + ' ' : '本期 ';
            tocBtn.setAttribute('aria-label', '展开' + datePrefix + secCount + ' 栏完整目录');
          }
          syncHiddenSecnavA11y();
        }

        function syncActivePillar(targetNav, activeLink) {
          if (pillarJumpLock && pillarJumpLock.holdUntilUserScroll) { return; }
          var navs = targetNav ? [targetNav] : document.querySelectorAll('.secnav');
          for (var i = 0; i < navs.length; i++) {
            var nav = navs[i];
            var strip = nav.querySelector('.ed-pillar-strip');
            if (!strip) { continue; }
            var activeA = activeLink || nav.querySelector('.secnav-scroll a.active');
            if (!activeA) {
              setPillarActiveState(strip, null); /* I-13: clear stale highlight */
              continue;
            }
            var href = activeA.getAttribute('href') || '';
            var m = href.match(/-([a-z0-9]+)$/);
            var pid = m ? SUF_TO_PILLAR[m[1]] : null;
            setPillarActiveState(strip, pid); /* I-09 + I-13 + I-27 */
          }
        }
        window.__syncActivePillar = syncActivePillar;

        function wireMobileEditionChrome() {
          if (typeof document.querySelector !== 'function') { return; }
          var mast = document.querySelector('.masthead');
          var mastRow = mast ? mast.querySelector('.mast-row') : null;
          var tabs = document.querySelector('.tabs');
          if (!mastRow || !tabs || mastRow.querySelector('.ed-mob-icons')) { return; }

          /* I-01: Keep --tabs-h synced if mobile masthead grows under font zoom */
          var syncMobHeaderH = function () {
            if (window.matchMedia && window.matchMedia('(max-width: 860px)').matches) {
              var h = Math.max(48, Math.ceil(mast.getBoundingClientRect().height || 48));
              document.documentElement.style.setProperty('--tabs-h', h + 'px');
            } else {
              document.documentElement.style.removeProperty('--tabs-h');
            }
          };
          syncMobHeaderH();
          if (typeof window.ResizeObserver === 'function') {
            var mastRo = new window.ResizeObserver(syncMobHeaderH);
            mastRo.observe(mast);
          }
          window.addEventListener('resize', syncMobHeaderH);

          /* I-14: Single-source view catalog derived directly from .tabs .tab-btn[id] */
          var VIEW_SUBS = {
            'tab-latest': '当期完整简报',
            'tab-breaking': '突发与追踪快报',
            'tab-weekly': '每周精选回顾',
            'tab-archive': '全部归档期次',
            'tab-collections': '金句 · 诗 · 开卷 · 好番',
            'tab-anime': '追番与动画记录',
            'tab-agent': 'AI 与工具手札',
            'tab-about': '关于本站与编辑部'
          };

          var ICON_MOON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';
          var ICON_SUN = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';

          var icons = document.createElement('div');
          icons.className = 'ed-mob-icons';

          var sBtn = document.createElement('button');
          sBtn.type = 'button';
          sBtn.id = 'ed-mob-search-toggle';
          sBtn.className = 'ed-mob-icon-btn';
          sBtn.setAttribute('aria-label', '打开站内搜索');
          sBtn.setAttribute('aria-expanded', 'false');
          sBtn.setAttribute('aria-controls', 'site-search-input');
          sBtn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>';

          var thBtn = document.createElement('button');
          thBtn.type = 'button';
          thBtn.id = 'ed-mob-theme-toggle';
          thBtn.className = 'ed-mob-icon-btn';
          var paintMobTheme = function () {
            var isDark = document.documentElement.classList.contains('dark');
            thBtn.innerHTML = isDark ? ICON_SUN : ICON_MOON;
            thBtn.setAttribute('aria-label', isDark ? '切换到浅色模式' : '切换到深色模式');
          };
          window.__syncMobThemeIcon = paintMobTheme;
          paintMobTheme();

          var mBtn = document.createElement('button');
          mBtn.type = 'button';
          mBtn.id = 'ed-mob-menu-toggle';
          mBtn.className = 'ed-mob-icon-btn ed-mob-cat-btn';
          mBtn.setAttribute('aria-label', '打开全站刊目');
          mBtn.setAttribute('aria-expanded', 'false');
          mBtn.setAttribute('aria-controls', 'ed-mob-catalog');
          var mLbl = document.createElement('span');
          mLbl.textContent = '刊目';
          mBtn.appendChild(mLbl);
          mBtn.insertAdjacentHTML('beforeend', '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>');

          /* S-07: Full WCAG modal catalog drawer + scrim (zero page reflow, pure DOM construction) */
          var scrim = document.createElement('div');
          scrim.id = 'ed-mob-scrim';
          scrim.className = 'ed-mob-scrim';
          scrim.hidden = true;

          var drawer = document.createElement('div');
          drawer.id = 'ed-mob-catalog';
          drawer.className = 'ed-mob-catalog';
          drawer.setAttribute('role', 'dialog');
          drawer.setAttribute('aria-modal', 'true');
          drawer.setAttribute('aria-labelledby', 'ed-cat-dialog-title');
          drawer.hidden = true;

          var head = document.createElement('div');
          head.className = 'ed-cat-head';
          var headMeta = document.createElement('div');
          headMeta.className = 'ed-cat-head-meta';
          var kicker = document.createElement('span');
          kicker.id = 'ed-cat-dialog-title';
          kicker.className = 'ed-cat-kicker';
          kicker.textContent = '全站刊目'; /* N-04: no redundant English */
          var dateEl = document.createElement('span');
          dateEl.className = 'ed-cat-date';
          headMeta.appendChild(kicker);
          headMeta.appendChild(dateEl);
          head.appendChild(headMeta);
          var closeBtn = document.createElement('button');
          closeBtn.type = 'button';
          closeBtn.className = 'ed-cat-close';
          closeBtn.setAttribute('aria-label', '关闭全站刊目');
          closeBtn.textContent = '×';
          head.appendChild(closeBtn);
          drawer.appendChild(head);

          var mkSpan = function (cls, txt, ariaHidden) {
            var sp = document.createElement('span');
            sp.className = cls;
            sp.textContent = txt;
            if (ariaHidden) { sp.setAttribute('aria-hidden', 'true'); }
            return sp;
          };

          /* Chapter 1: All site views cloned dynamically from .tabs .tab-btn[id] (I-14) */
          var secViews = document.createElement('div');
          secViews.className = 'ed-cat-group';
          var secViewsTitle = document.createElement('div');
          secViewsTitle.className = 'ed-cat-group-title';
          secViewsTitle.textContent = '壹 · 刊物视图';
          secViews.appendChild(secViewsTitle);
          var viewList = document.createElement('ul');
          viewList.className = 'ed-cat-list';
          var catRowBtns = [];

          var tabBtns = tabs.querySelectorAll('.tab-btn[id]');
          for (var vi = 0; vi < tabBtns.length; vi++) {
            var realTab = tabBtns[vi];
            var tabId = realTab.id;
            var numStr = (vi + 1 < 10 ? '0' : '') + (vi + 1);
            var subStr = VIEW_SUBS[tabId] || '';
            var li = document.createElement('li');
            var rb = document.createElement('button');
            rb.type = 'button';
            rb.className = 'ed-cat-row';
            rb.setAttribute('data-target-tab', tabId);
            rb.appendChild(mkSpan('ed-cat-num', numStr, false));
            rb.appendChild(mkSpan('ed-cat-name', realTab.textContent.replace(/\s+/g, ' ').trim(), false));
            if (subStr) {
              var subSp = mkSpan('ed-cat-sub', subStr, false);
              subSp.title = subStr;
              rb.appendChild(subSp);
            }
            rb.appendChild(mkSpan('ed-cat-arr', '›', true));
            rb.addEventListener('click', (function (tid) {
              return function () {
                closeMobDrawers(false);
                var t = document.getElementById(tid);
                if (t) { t.click(); }
              };
            })(tabId));
            catRowBtns.push(rb);
            li.appendChild(rb);
            viewList.appendChild(li);
          }
          secViews.appendChild(viewList);
          drawer.appendChild(secViews);

          /* Chapter 2: Special Issues directory cloned from #special-dropdown */
          var spItems = document.querySelectorAll('#special-dropdown a.special-item');
          var secSp = document.createElement('div');
          secSp.className = 'ed-cat-group';
          var secSpTitle = document.createElement('div');
          secSpTitle.className = 'ed-cat-group-title';
          secSpTitle.appendChild(mkSpan('', '贰 · 精选特刊', false));
          var spAllA = document.createElement('a');
          spAllA.className = 'ed-cat-all';
          spAllA.href = 'specials.html';
          spAllA.textContent = '特刊总览 ›';
          secSpTitle.appendChild(spAllA);
          secSp.appendChild(secSpTitle);
          var spList = document.createElement('ul');
          spList.className = 'ed-cat-list';
          for (var si = 0; si < spItems.length; si++) {
            var spHref = spItems[si].getAttribute('href') || 'specials.html';
            var spTitleEl = spItems[si].querySelector('.special-item-title');
            var spTagEl = spItems[si].querySelector('.special-tag');
            var spTitle = spTitleEl ? spTitleEl.textContent.trim() : spItems[si].textContent.trim();
            var spTag = spTagEl ? spTagEl.textContent.trim() : '特刊';
            var sli = document.createElement('li');
            var sa = document.createElement('a');
            sa.className = 'ed-cat-row ed-cat-row--link';
            sa.href = spHref;
            sa.title = spTitle;
            sa.appendChild(mkSpan('ed-cat-num', '特' + (si + 1), false));
            var spBody = document.createElement('span');
            spBody.className = 'ed-cat-sp-body';
            spBody.appendChild(mkSpan('ed-cat-name', spTitle, false));
            spBody.appendChild(mkSpan('ed-cat-sp-tag', spTag, false));
            sa.appendChild(spBody);
            sa.appendChild(mkSpan('ed-cat-arr', '↗', true));
            sli.appendChild(sa);
            spList.appendChild(sli);
          }
          secSp.appendChild(spList);
          drawer.appendChild(secSp);

          /* Chapter 3: Colophon & RSS with accurate cutoff wording (N-15) */
          var secNote = document.createElement('div');
          secNote.className = 'ed-cat-group ed-cat-group--foot';
          var updEl = document.getElementById('mast-upd');
          var updTxt = updEl ? updEl.textContent.trim() : '数据通常截至当日 11:00（北京时间），具体以当期标注为准';
          var colDet = document.createElement('details');
          colDet.className = 'ed-cat-colophon';
          var colSum = document.createElement('summary');
          colSum.textContent = '叁 · 五城说明与阅读指南';
          var colP = document.createElement('p');
          colP.textContent = '覆盖鞍山（我的故乡）、卡尔加里、沈阳、京都、海斯五城。正文带「（需翻墙）」为境外来源。' + updTxt + '。';
          var footLinks = document.createElement('div');
          footLinks.className = 'ed-cat-foot-links';
          var rssA = document.createElement('a');
          rssA.href = 'feed.xml';
          rssA.textContent = 'RSS 订阅';
          var spFootA = document.createElement('a');
          spFootA.href = 'specials.html';
          spFootA.textContent = '特刊专页';
          footLinks.appendChild(rssA);
          footLinks.appendChild(spFootA);
          colDet.appendChild(colSum);
          colDet.appendChild(colP);
          colDet.appendChild(footLinks);
          secNote.appendChild(colDet);
          drawer.appendChild(secNote);

          document.body.appendChild(scrim);
          document.body.appendChild(drawer);

          /* I-15: Distinguish current reading issue vs latest issue in catalog header */
          var syncCatalogHeaderDate = function () {
            var mastSub = document.getElementById('mast-sub');
            var latestTxt = mastSub ? mastSub.textContent.replace(/\s+/g, ' ').trim() : '雨梦 · 朝间读物';
            var activeHist = document.querySelector('.issue-panel:not([hidden]) .issue-date');
            var txt = activeHist
              ? ('当前阅读：' + activeHist.textContent.replace(/\s+/g, ' ').trim().split('·')[0].trim() + ' · ' + latestTxt)
              : latestTxt;
            dateEl.textContent = txt;
            dateEl.title = txt;
          };

          /* S-07 + I-23: Isolate ALL document.body direct children (save/restore original aria-hidden & inert) + focus trap */
          var savedBgState = [];
          var setBgIsolated = function (isolated, activeEl) {
            if (isolated) {
              if (savedBgState.length) { return; }
              var kids = document.body ? document.body.children : [];
              for (var ti = 0; ti < kids.length; ti++) {
                var el = kids[ti];
                if (!el || el === scrim || el === drawer || el === activeEl) { continue; }
                savedBgState.push({
                  el: el,
                  hadAria: el.hasAttribute('aria-hidden'),
                  ariaVal: el.getAttribute('aria-hidden'),
                  inertVal: !!el.inert
                });
                el.setAttribute('aria-hidden', 'true');
                try { el.inert = true; } catch (_) {}
              }
            } else {
              for (var ri = 0; ri < savedBgState.length; ri++) {
                var rec = savedBgState[ri];
                if (rec.hadAria) { rec.el.setAttribute('aria-hidden', rec.ariaVal); }
                else { rec.el.removeAttribute('aria-hidden'); }
                try { rec.el.inert = rec.inertVal; } catch (_) {}
              }
              savedBgState = [];
            }
          };

          var isFocusableCandidate = function (node, rootEl) {
            if (!node || node.offsetParent === null) { return false; }
            var cur = node;
            while (cur && cur !== rootEl) {
              if (cur.hidden || cur.inert || cur.getAttribute('aria-hidden') === 'true') { return false; }
              if (cur.parentNode && cur.parentNode.tagName === 'DETAILS' && !cur.parentNode.open && cur.tagName !== 'SUMMARY') {
                return false;
              }
              cur = cur.parentNode;
            }
            return true;
          };

          var trapFocusIn = function (container, e) {
            if (e.key !== 'Tab') { return; }
            var nodes = container.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), summary, [tabindex]:not([tabindex="-1"])');
            var visible = [];
            for (var i = 0; i < nodes.length; i++) {
              if (isFocusableCandidate(nodes[i], container)) { visible.push(nodes[i]); }
            }
            if (!visible.length) { return; }
            var first = visible[0];
            var last = visible[visible.length - 1];
            if (e.shiftKey && document.activeElement === first) {
              e.preventDefault();
              last.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
              e.preventDefault();
              first.focus();
            }
          };

          var lastTrigger = null;
          var syncCatalogActive = function () {
            syncCatalogHeaderDate();
            var anySelected = false;
            for (var ci = 0; ci < catRowBtns.length; ci++) {
              var tid = catRowBtns[ci].getAttribute('data-target-tab');
              var realT = document.getElementById(tid);
              var sel = !!(realT && realT.getAttribute('aria-selected') === 'true');
              if (sel) { anySelected = true; }
              catRowBtns[ci].classList.toggle('is-active', sel);
              if (sel) { catRowBtns[ci].setAttribute('aria-current', 'page'); }
              else { catRowBtns[ci].removeAttribute('aria-current'); }
            }
            if (!anySelected) {
              for (var cj = 0; cj < catRowBtns.length; cj++) {
                if (catRowBtns[cj].getAttribute('data-target-tab') === 'tab-archive') {
                  catRowBtns[cj].classList.add('is-active');
                  catRowBtns[cj].setAttribute('aria-current', 'page');
                }
              }
            }
          };

          var closeMobDrawers = function (restoreFocus) {
            var wasOpen = !drawer.hidden || tabs.classList.contains('mob-search-open');
            tabs.classList.remove('mob-search-open');
            tabs.removeAttribute('role');
            tabs.removeAttribute('aria-modal');
            drawer.hidden = true;
            scrim.hidden = true;
            document.body.classList.remove('ed-mob-lock');
            setBgIsolated(false);
            sBtn.setAttribute('aria-expanded', 'false');
            mBtn.setAttribute('aria-expanded', 'false');
            if (restoreFocus && wasOpen && lastTrigger && typeof lastTrigger.focus === 'function') {
              lastTrigger.focus();
            }
            if (wasOpen) { lastTrigger = null; }
          };

          sBtn.addEventListener('click', function () {
            var open = !tabs.classList.contains('mob-search-open');
            closeMobDrawers(false);
            if (open) {
              lastTrigger = sBtn;
              tabs.classList.add('mob-search-open');
              tabs.setAttribute('role', 'dialog');
              tabs.setAttribute('aria-modal', 'true');
              tabs.setAttribute('aria-label', '站内搜索');
              scrim.hidden = false;
              document.body.classList.add('ed-mob-lock'); /* I-23: isolate background scroll */
              setBgIsolated(true, tabs);
              sBtn.setAttribute('aria-expanded', 'true');
              var inp = document.getElementById('site-search-input');
              if (inp && inp.focus) { inp.focus(); }
            }
          });
          thBtn.addEventListener('click', function () {
            var g = document.getElementById('global-theme-toggle');
            if (g) { g.click(); }
            paintMobTheme();
          });
          mBtn.addEventListener('click', function () {
            var open = drawer.hidden;
            closeMobDrawers(false);
            if (open) {
              lastTrigger = mBtn;
              syncCatalogActive();
              drawer.hidden = false;
              scrim.hidden = false;
              document.body.classList.add('ed-mob-lock');
              setBgIsolated(true, drawer);
              mBtn.setAttribute('aria-expanded', 'true');
              if (closeBtn && closeBtn.focus) { closeBtn.focus(); } /* S-07: move focus into modal */
            }
          });
          closeBtn.addEventListener('click', function () { closeMobDrawers(true); });
          scrim.addEventListener('click', function () { closeMobDrawers(true); });
          /* I-22: Only auto-close floating search overlay when clicking an actual navigable result */
          var searchPanelEl = document.getElementById('site-search-panel');
          if (searchPanelEl) {
            searchPanelEl.addEventListener('click', function (e) {
              if (tabs.classList.contains('mob-search-open') &&
                  e.target && e.target.closest &&
                  e.target.closest('a.search-result, button.search-result, .sr-item a, [data-search-nav]')) {
                closeMobDrawers(false);
              }
            });
          }
          document.addEventListener('keydown', function (e) {
            if (!drawer.hidden) {
              if (e.key === 'Escape') { closeMobDrawers(true); return; }
              trapFocusIn(drawer, e);
            } else if (tabs.classList.contains('mob-search-open')) {
              if (e.key === 'Escape') { closeMobDrawers(true); return; }
              trapFocusIn(tabs, e);
            }
          });
          if (window.matchMedia) {
            var deskMq = window.matchMedia('(min-width: 861px)');
            var onDesk = function () { if (deskMq.matches) { closeMobDrawers(false); } };
            if (deskMq.addEventListener) { deskMq.addEventListener('change', onDesk); }
          }

          icons.appendChild(sBtn);
          icons.appendChild(thBtn);
          icons.appendChild(mBtn);
          mastRow.appendChild(icons);
        }

        /* [95+ L2] 单面板天气水合：ensurePanel 水合新加载的期面板时复用；
           卡片＋全部展开/收起＋五城温差带＋头版总览＋五大板块导航＋sec-note 折叠；最后 markHome 让新面板的常驻城市卡展开。 */
        function hydrateWeatherPanel(panel) {
          var pCards = panel.querySelectorAll('.wx-grid > .wx');
          for (var i = 0; i < pCards.length; i++) { wxCard(pCards[i]); }
          var pSecs = panel.querySelectorAll('.blk[id$="-weather"]');
          for (var j = 0; j < pSecs.length; j++) {
            wxAllToggle(pSecs[j]);
            buildWeatherRangeBand(pSecs[j]);
          }
          var pNotes = panel.querySelectorAll('.sec-note');
          var wide = window.matchMedia ? window.matchMedia('(min-width: 861px)').matches : true;
          for (var n = 0; n < pNotes.length; n++) { wrapSecNote(pNotes[n], wide); }
          buildFrontPageOverview(panel);
          wireMobilePillarNav(panel);
          markHome(home, panel); /* O-658 scope to new panel */
          syncWxBandHome(home);
          syncActivePillar();
        }
        window.__hydrateWeatherPanel = hydrateWeatherPanel;
        var notes = document.querySelectorAll('.sec-note');
        var wide = window.matchMedia ? window.matchMedia('(min-width: 861px)').matches : true;
        for (var n = 0; n < notes.length; n++) {
          wrapSecNote(notes[n], wide);
        }
        var latestPanel = document.getElementById ? document.getElementById('view-latest') : null;
        if (latestPanel) {
          buildFrontPageOverview(latestPanel);
          wireMobilePillarNav(latestPanel);
        }
        wireMobileEditionChrome();
        syncActivePillar();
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
        var unfoldedForPrint = [];
        function expandForPrint() {
          var list = document.querySelectorAll(
            'details.planet-details, details.sec-note-details, details.wx-more');
          for (var i = 0; i < list.length; i++) {
            if (!list[i].open) { list[i].open = true; openedForPrint.push(list[i]); }
          }
          if (typeof window.__setSectionFolded === 'function') {
            var folded = document.querySelectorAll('section.blk.is-folded');
            for (var j = 0; j < folded.length; j++) {
              window.__setSectionFolded(folded[j], false);
              unfoldedForPrint.push(folded[j]);
            }
          }
        }
        function restoreAfterPrint() {
          for (var i = 0; i < openedForPrint.length; i++) {
            openedForPrint[i].open = false;
          }
          openedForPrint = [];
          if (typeof window.__setSectionFolded === 'function') {
            for (var j = 0; j < unfoldedForPrint.length; j++) {
              window.__setSectionFolded(unfoldedForPrint[j], true);
            }
          }
          unfoldedForPrint = [];
        }
        window.addEventListener('beforeprint', expandForPrint);
        window.addEventListener('afterprint', restoreAfterPrint);
        window.__printExpandDetails = expandForPrint;
        window.__printRestoreDetails = restoreAfterPrint;
      })();
      /* R2-O339 print expand end */
