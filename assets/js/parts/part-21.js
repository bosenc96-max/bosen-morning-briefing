      /* Mint 100-Point Architectural Shell (2026-11-30):
         1) Logical 7-Chapter Reordering of all 24 sections across all 30 issues
            (syncing DOM sections, mobile .secnav links, TOC, and Desktop Left Rail)
         2) Anti-Text-Wall Scannability Layer:
            - §1 Weather cards: core temp/condition/clothing upfront, 7 spec rows in clean <details>
            - §3/§4/§5/§8/§11/§21 list items: Title -> Body -> Mint Commentary -> Quiet Source
            - §7 Sports: bold scoreline promoted to its own header line
         3) Plain-Chinese micro-hints for first-time readers
         4) Desktop (>=1280px) Left Sticky Directory Rail with live scrollspy & reading progress
         5) Monthly Newspaper Archive Timeline for #view-archive */
      (function () {
        var wrap = document.querySelector('main.wrap');
        if (!wrap) return;

        /* Bosen 2026-12-07: desktop rail unified with mobile 5 pillars */
        var LOGICAL_CHAPTERS = [
          { name: '五城晨事', suffixes: ['-weather', '-news', '-events', '-campus'] },
          { name: '世声市潮', suffixes: ['-headlines', '-highlights', '-finance', '-sports', '-gossip'] },
          { name: '起居三餐', suffixes: ['-wellness', '-meal'] },
          { name: '案头开卷', suffixes: ['-english', '-ai', '-agent', '-history', '-quote', '-poem', '-reading'] },
          { name: '观星番影', suffixes: ['-astronomy', '-astro', '-tarot', '-song', '-anime', '-flashnews'] }
        ];

        var HINTS = {
          '-weather': 'AQI 越低空气越好（≤50 优，51–100 良）。',
          '-finance': '1 基点 = 0.01%；涨跌按中文习惯红涨绿跌标注；国际金价按当日中间价折算人民币。',
          '-astro': '按年内天数推演《周易》一卦（文化参考）；行星「视星等」数值越小越亮（负数最亮，肉眼极限约 6 等）。',
          '-tarot': '按年内天数 mod 22 轮抽大阿卡纳正位，作每日灵感提醒。',
          '-meal': '按周一至周日碳水循环配餐，蛋白锚点约 150 克（仅计必吃项）。',
          '-agent': '手把手讲清 AI 智能体怎么用，零基础也能看懂。',
          '-campus': '只收官方公布的辽宁及全国重要考试、招录与校园时间节点。',
          '-flashnews': '新番小讯收 48 小时内官方确认的新动画动态；有业界大事时同栏置顶 72 小时内「业界纪事」（讣告 / 公司 / 政策 / 完结）。'
        };

        var CN_NUM = ['一','二','三','四','五','六','七','八','九','十','十一','十二','十三','十四','十五','十六','十七','十八','十九','二十','二十一','二十二','二十三','二十四'];

        function getSuffix(id) {
          var idx = id.indexOf('-');
          return idx >= 0 ? id.slice(idx) : id;
        }

        /* 1) Reorder issue panels into the unified 5 pillars */
        /* [95+ L2] 单面板重排：ensurePanel 水合新加载的期面板时复用同一逻辑；
           data-reordered 守卫使重复调用无副作用。 */
        function reorderPanel(panel) {
          if (!(panel.id === 'view-latest' || /^view-\d{4}-\d{2}-\d{2}$/.test(panel.id))) return;
          if (panel.getAttribute('data-reordered')) return;
          panel.setAttribute('data-reordered', '1');

            var allSecs = Array.prototype.slice.call(panel.querySelectorAll('section.blk[id]'));
            if (!allSecs.length) return;

            // Map sections by suffix
            var bySuf = {};
            var leftovers = [];
            allSecs.forEach(function (sec) {
              var suf = getSuffix(sec.id);
              if (!bySuf[suf]) bySuf[suf] = sec;
              else leftovers.push(sec);
            });

            // Find insertion anchor (where first .cat-group or first section.blk sits)
            var firstAnchor = panel.querySelector('.cat-group') || allSecs[0];
            var insertParent = firstAnchor.parentNode;
            var marker = document.createComment('mint-logical-start');
            insertParent.insertBefore(marker, firstAnchor);

            // Remove old .cat-group wrappers and standalone .news-bigtitle
            var oldGroups = Array.prototype.slice.call(panel.querySelectorAll('.cat-group'));
            oldGroups.forEach(function (g) {
              while (g.firstChild) g.removeChild(g.firstChild);
              if (g.parentNode) g.parentNode.removeChild(g);
            });

            var orderedSecs = [];
            var secCounter = 0;

            LOGICAL_CHAPTERS.forEach(function (ch) {
              var chSecs = [];
              ch.suffixes.forEach(function (suf) {
                if (bySuf[suf]) {
                  chSecs.push(bySuf[suf]);
                  delete bySuf[suf];
                }
              });
              if (!chSecs.length) return;

              var grp = document.createElement('div');
              grp.className = 'cat-group';
              var head = document.createElement('div');
              head.className = 'cat-head';
              var startNo = secCounter + 1;
              var endNo = secCounter + chSecs.length;
              var rangeStr = (startNo < 10 ? '0' + startNo : startNo) + '–' + (endNo < 10 ? '0' + endNo : endNo);
              head.innerHTML = '<span class="cat-name">' + ch.name + '</span><span class="cat-range">' + rangeStr + '</span>';
              grp.appendChild(head);

              chSecs.forEach(function (sec) {
                secCounter++;
                var noEl = sec.querySelector(':scope > .blk-head .no');
                if (noEl) noEl.textContent = secCounter <= CN_NUM.length ? ('其' + CN_NUM[secCounter - 1]) : String(secCounter);
                grp.appendChild(sec);
                orderedSecs.push(sec);
              });

              insertParent.insertBefore(grp, marker);
            });

            // Append any unexpected extra sections so nothing is ever lost
            Object.keys(bySuf).forEach(function (k) { leftovers.push(bySuf[k]); });
            leftovers.forEach(function (sec) {
              insertParent.insertBefore(sec, marker);
              orderedSecs.push(sec);
            });
            insertParent.removeChild(marker);

            // Sync .secnav link order to match new logical order
            var navStrip = panel.querySelector('.secnav-scroll') || panel.querySelector('.secnav');
            if (navStrip) {
              var linkMap = {};
              Array.prototype.slice.call(navStrip.querySelectorAll('a[href^="#"]')).forEach(function (a) {
                linkMap[a.getAttribute('href').slice(1)] = a;
              });
              orderedSecs.forEach(function (sec) {
                if (linkMap[sec.id]) navStrip.appendChild(linkMap[sec.id]);
              });
            }
        }
        function reorderAllIssues() {
          var panels = wrap.querySelectorAll(':scope > [role="tabpanel"]');
          for (var p = 0; p < panels.length; p++) {
            reorderPanel(panels[p]);
          }
        }
        window.__reorderPanel = reorderPanel;

        /* 2) Scannability transforms (zero lost words/links) */
        /* [95+ L2] 单面板版：panel 为 Document（首屏解析）或期面板（水合）；
           三段子 pass 均有 data-*-clean 守卫，重复调用无副作用。 */
        function enhanceScannability(panel) {
          // A) §1 Weather: wrap <dl> + .wx-src into clean collapsible <details class="wx-more">
          var wxCards = panel.querySelectorAll('article.wx');
          for (var i = 0; i < wxCards.length; i++) {
            var card = wxCards[i];
            if (card.getAttribute('data-wx-clean')) continue;
            var dl = card.querySelector(':scope > dl');
            var tip = card.querySelector(':scope > .tip');
            var warn = card.querySelector(':scope > .warn');
            var src = card.querySelector(':scope > .wx-src');
            if (!dl) {
              /* Plain-paragraph cards (041 期起 lemon 亲笔期): no
                 .wx-cond/<dl>/.wx-src anatomy, just detail <p>s after
                 .wx-temp. Wrap those paragraphs (source line included)
                 into the same collapsible .wx-more, or the toggle
                 button flips its label while nothing folds. Face
                 elements (h3/.wx-date/.wx-temp/.wx-cond) and .tip/.warn
                 stay outside, mirroring the <dl> branch. */
              var plain = [];
              for (var q = 0; q < card.children.length; q++) {
                var ch = card.children[q];
                if (ch.tagName !== 'P') continue;
                if (ch.classList.contains('wx-date') ||
                    ch.classList.contains('wx-temp') ||
                    ch.classList.contains('wx-cond') ||
                    ch.classList.contains('wx-face') ||
                    ch.classList.contains('tip') ||
                    ch.classList.contains('warn')) continue;
                plain.push(ch);
              }
              if (!plain.length) continue;
              card.setAttribute('data-wx-clean', '1');
              var pdet = document.createElement('details');
              pdet.className = 'wx-more';
              var psum = document.createElement('summary');
              psum.textContent = '展开逐时 · 风力 · 湿度 · 空气质量 · 明日详情';
              pdet.appendChild(psum);
              for (var r = 0; r < plain.length; r++) { pdet.appendChild(plain[r]); }
              if (warn) card.appendChild(warn);
              if (tip) card.appendChild(tip);
              card.appendChild(pdet);
              continue;
            }
            card.setAttribute('data-wx-clean', '1');
            var det = document.createElement('details');
            det.className = 'wx-more';
            var sum = document.createElement('summary');
            sum.textContent = '展开逐时 · 风力 · 湿度 · 空气质量 · 明日详情';
            det.appendChild(sum);
            /* wx-cond cap 120 (2026-12-26): overflow detail folds with dl */
            var wxDetail = card.querySelector(':scope > .wx-detail');
            if (wxDetail) det.appendChild(wxDetail);
            det.appendChild(dl);
            if (src) det.appendChild(src);
            if (warn) card.appendChild(warn);
            if (tip) card.appendChild(tip);
            card.appendChild(det);
          }

          // B) Structured list anatomy for §3, §4, §5, §8, §11, §21 (Title -> Body -> Commentary -> Source)
          var items = panel.querySelectorAll('.hl ol > li, .mod[data-mod="events"] ol > li, .mod[data-mod="gossip"] ol > li, .hist ol > li');
          for (var j = 0; j < items.length; j++) {
            var li = items[j];
            if (li.getAttribute('data-li-clean')) continue;
            var firstEl = li.firstElementChild;
            if (!firstEl || firstEl.tagName !== 'B') continue;
            li.setAttribute('data-li-clean', '1');

            firstEl.classList.add('li-head');
            // Clean leading colon or em-dash right after <b>title</b>
            var nextNode = firstEl.nextSibling;
            if (nextNode && nextNode.nodeType === 3) {
              nextNode.nodeValue = nextNode.nodeValue.replace(/^(?:[：:]|——)\s*/, '');
            }

            // Separate trailing （来源：...） and ——commentary cleanly via innerHTML safe split
            var restHtml = li.innerHTML.slice(firstEl.outerHTML.length).replace(/^\s*(?:[：:]|——)\s*/, '');
            var srcPart = '';
            var takePart = '';

            // Extract trailing source block （来源：...） or (来源：...)
            var srcMatch = restHtml.match(/([（(]\s*来源[：:][\s\S]*[）)])\s*$/);
            if (srcMatch) {
              srcPart = srcMatch[1];
              restHtml = restHtml.slice(0, srcMatch.index).trim();
            }

            // Extract leading source parenthetical right after <b>title</b> (e.g. §5 headlines)
            if (!srcPart && /^[（(]/.test(restHtml)) {
              var depth = 0, endIdx = -1, inTag = false;
              for (var ci = 0; ci < restHtml.length; ci++) {
                var ch = restHtml.charAt(ci);
                if (ch === '<') { inTag = true; continue; }
                if (ch === '>') { inTag = false; continue; }
                if (inTag) continue;
                if (ch === '（' || ch === '(') depth++;
                else if (ch === '）' || ch === ')') {
                  depth--;
                  if (depth === 0) { endIdx = ci; break; }
                }
              }
              if (endIdx > 0) {
                var leadParen = restHtml.slice(0, endIdx + 1);
                if (leadParen.indexOf('<a ') !== -1) {
                  srcPart = leadParen;
                  restHtml = restHtml.slice(endIdx + 1).replace(/^\s*(?:[：:]|——)\s*/, '').trim();
                }
              }
            }

            // Extract ——commentary line (in §4 highlights; match first —— after sentence end)
            var takeMatch = restHtml.match(/([。！？!?\n])\s*(——[\s\S]*)$/);
            if (takeMatch) {
              takePart = takeMatch[2].trim();
              restHtml = (restHtml.slice(0, takeMatch.index) + takeMatch[1]).trim();
            } else {
              var takeIdx = restHtml.lastIndexOf('——');
              if (takeIdx > 10) {
                takePart = restHtml.slice(takeIdx).trim();
                restHtml = restHtml.slice(0, takeIdx).trim();
              }
            }

            restHtml = restHtml.replace(/^\s*(?:[：:]|——)\s*/, '').trim();
            var out = firstEl.outerHTML;
            if (restHtml.replace(/<[^>]+>/g, '').trim()) {
              out += '<span class="li-body">' + restHtml + '</span>';
            }
            if (takePart) out += '<span class="li-take">' + takePart + '</span>';
            if (srcPart) out += '<span class="li-src">' + srcPart + '</span>';
            li.innerHTML = out;
          }

          // C) §7 Sports: promote bold scoreline to its own clean header line
          var sportPs = panel.querySelectorAll('.sport > p');
          for (var k = 0; k < sportPs.length; k++) {
            var sp = sportPs[k];
            if (sp.getAttribute('data-sp-clean')) continue;
            var sb = sp.firstElementChild;
            if (sb && sb.tagName === 'B') {
              sp.setAttribute('data-sp-clean', '1');
              sb.classList.add('sport-score-head');
              var sn = sb.nextSibling;
              if (sn && sn.nodeType === 3) sn.nodeValue = sn.nodeValue.replace(/^[：:]\s*/, '');
            }
          }

          // D) Mobile stacked key-value cards: stamp data-label from thead th onto every tbody td
          var tables = panel.querySelectorAll('table.price-table');
          for (var ti = 0; ti < tables.length; ti++) {
            var tbl = tables[ti];
            if (tbl.getAttribute('data-table-labeled')) continue;
            var ths = tbl.querySelectorAll('thead tr th');
            if (!ths || !ths.length) continue;
            tbl.setAttribute('data-table-labeled', '1');
            var headers = [];
            for (var hi = 0; hi < ths.length; hi++) {
              headers.push(ths[hi].textContent.replace(/\s+/g, ' ').trim());
            }
            var rows = tbl.querySelectorAll('tbody tr');
            for (var ri = 0; ri < rows.length; ri++) {
              var cells = rows[ri].children;
              for (var ci = 0; ci < cells.length; ci++) {
                if (cells[ci].tagName === 'TD' && headers[ci]) {
                  cells[ci].setAttribute('data-label', headers[ci]);
                }
              }
            }
          }

          // E) Long-section folding with strictly synchronized top/bottom labels
          wireLongSectionFolds(panel);

          // F) Express jump from 3-minute Quickread tags to matching sections (zero copy changed)
          wireQuickreadJumps(panel);

          // G) Batch 1 New Edition: 4 editorial layout languages across all 36 issues (001-032 24-sec, 033 17-sec, 034+ 18-sec)
          applyEditorialLanguages(panel);
        }

        var EDITORIAL_LANG_MAP = {
          news: 'lang-broadsheet', headlines: 'lang-broadsheet', highlights: 'lang-broadsheet',
          events: 'lang-broadsheet', campus: 'lang-broadsheet', history: 'lang-broadsheet',
          sports: 'lang-broadsheet', gossip: 'lang-broadsheet', flashnews: 'lang-broadsheet',
          weather: 'lang-ledger', finance: 'lang-ledger', astro: 'lang-ledger', tarot: 'lang-ledger',
          wellness: 'lang-supplement', english: 'lang-supplement', quote: 'lang-supplement',
          poem: 'lang-supplement', reading: 'lang-supplement', astronomy: 'lang-supplement',
          song: 'lang-supplement', anime: 'lang-supplement',
          meal: 'lang-notebook', ai: 'lang-notebook', agent: 'lang-notebook'
        };

        function applyEditorialLanguages(panel) {
          var secs = panel.querySelectorAll('section.blk[id]');
          for (var i = 0; i < secs.length; i++) {
            var sec = secs[i];
            if (sec.getAttribute('data-ed-lang')) continue;
            var suf = (getSuffix(sec.id) || '').replace(/^-/, '');
            var lang = EDITORIAL_LANG_MAP[suf] || 'lang-broadsheet';
            sec.setAttribute('data-ed-lang', lang);
            sec.classList.add(lang);
          }
        }

        var QUICKREAD_TAG_MAP = {
          '天气': 'weather',
          '国内': 'headlines',
          '国际': 'headlines',
          '科技': 'headlines',
          '要闻': 'headlines',
          '热搜': 'headlines',
          '城事': 'events',
          '活动': 'events',
          '日程': 'events',
          '金融': 'finance',
          '早市': 'finance',
          '市场': 'finance',
          '体育': 'sports',
          '赛场': 'sports',
          '娱乐': 'gossip',
          '艺闻': 'gossip',
          '天文': 'astro',
          '月相': 'astro',
          '观星': 'astro',
          'AI': 'ai',
          '番剧': 'anime'
        };

        function wireQuickreadJumps(panel) {
          var tags = panel.querySelectorAll('.quickread-item > .quickread-tag');
          for (var i = 0; i < tags.length; i++) {
            var tag = tags[i];
            if (tag.getAttribute('data-qr-jump')) continue;
            var label = (tag.textContent || '').replace(/\s+/g, '').trim();
            var suf = QUICKREAD_TAG_MAP[label];
            if (!suf) continue;
            var scope = tag.closest ? (tag.closest('.issue-panel, #view-latest') || panel) : panel;
            var target = scope.querySelector('section.blk[id$="-' + suf + '"]');
            if (!target) continue;
            tag.setAttribute('data-qr-jump', target.id);
            tag.classList.add('is-jumpable');
            tag.setAttribute('role', 'button');
            tag.setAttribute('tabindex', '0');
            tag.setAttribute('title', '点击直达对应栏目');
            var jump = (function (sec) {
              return function () {
                if (typeof window.__userNav === 'function') { window.__userNav(); }
                expandSectionIfFolded(sec);
                sec.scrollIntoView({
                  behavior: (window.__scrollBehavior ? window.__scrollBehavior() : 'smooth'),
                  block: 'start'
                });
                if (typeof window.__focusSection === 'function') { window.__focusSection(sec); }
              };
            })(target);
            tag.addEventListener('click', jump);
            tag.addEventListener('keydown', (function (fn) {
              return function (e) {
                if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
                  e.preventDefault();
                  fn();
                }
              };
            })(jump));
          }
        }

        function setSectionFolded(sec, folded) {
          if (!sec || !sec.classList) return;
          var isFolded = !!folded;
          sec.classList.toggle('is-folded', isFolded);
          var h2 = sec.querySelector(':scope > .blk-head h2');
          var title = h2 ? h2.textContent.replace(/\s+/g, ' ').trim() : '本栏';
          var topBtn = sec.querySelector(':scope > .blk-head > .blk-fold-btn');
          if (topBtn) {
            topBtn.textContent = isFolded ? '展开' : '收起';
            topBtn.setAttribute('aria-expanded', isFolded ? 'false' : 'true');
            topBtn.setAttribute('aria-label', title + (isFolded ? '：展开全文' : '：收起长栏'));
          }
          var moreBtn = sec.querySelector(':scope > .blk-fold-more');
          if (moreBtn) {
            moreBtn.hidden = !isFolded;
            moreBtn.setAttribute('aria-expanded', isFolded ? 'false' : 'true');
            moreBtn.textContent = '已收起「' + title + '」· 点击展开';
          }
          if (typeof window.syncSecnavSpy === 'function') {
            if (typeof window.requestAnimationFrame === 'function') {
              window.requestAnimationFrame(function () { window.syncSecnavSpy(); });
            } else {
              window.syncSecnavSpy();
            }
          }
        }

        function expandSectionIfFolded(target) {
          if (!target) return;
          var sec = (target.matches && target.matches('section.blk'))
            ? target
            : (target.closest ? target.closest('section.blk') : null);
          if (sec && sec.classList && sec.classList.contains('is-folded')) {
            setSectionFolded(sec, false);
          }
        }

        function cleanSectionCharCount(sec) {
          var total = 0;
          function walk(node) {
            if (!node) return;
            var nt = node.nodeType;
            if (nt === 3) {
              var s = node.nodeValue;
              if (s) total += s.replace(/\s+/g, '').length;
              return;
            }
            if (nt !== 1) return;
            var tag = node.tagName;
            if (tag === 'SCRIPT' || tag === 'STYLE') return;
            if (node !== sec && node.classList &&
                (node.classList.contains('blk-head') ||
                 node.classList.contains('blk-hint') ||
                 node.classList.contains('blk-fold-more'))) {
              return;
            }
            for (var c = node.firstChild; c; c = c.nextSibling) {
              walk(c);
            }
          }
          walk(sec);
          return total;
        }

        function wireLongSectionFolds(panel) {
          var secs = panel.querySelectorAll('section.blk[id]');
          for (var i = 0; i < secs.length; i++) {
            var sec = secs[i];
            if (sec.getAttribute('data-fold-wired')) continue;
            if (/-weather$/.test(sec.id)) continue; /* Weather has its own 5-city expand/collapse */
            var head = sec.querySelector(':scope > .blk-head');
            if (!head) continue;
            var chars = cleanSectionCharCount(sec);
            if (chars < 1200) continue;

            sec.setAttribute('data-fold-wired', '1');
            var h2 = head.querySelector('h2');
            var title = h2 ? h2.textContent.replace(/\s+/g, ' ').trim() : '本栏';
            var body = document.createElement('div');
            body.className = 'blk-fold-body';
            var bodyId = sec.id + '-fold-body';
            body.id = bodyId;

            var child = head.nextSibling;
            while (child) {
              var next = child.nextSibling;
              if (child.nodeType === 1 && child.classList && child.classList.contains('blk-hint')) {
                child = next;
                continue;
              }
              body.appendChild(child);
              child = next;
            }
            sec.appendChild(body);

            var topBtn = document.createElement('button');
            topBtn.type = 'button';
            topBtn.className = 'blk-fold-btn';
            topBtn.setAttribute('aria-controls', bodyId);
            topBtn.addEventListener('click', (function (s) {
              return function () {
                setSectionFolded(s, !s.classList.contains('is-folded'));
              };
            })(sec));
            head.appendChild(topBtn);

            var moreBtn = document.createElement('button');
            moreBtn.type = 'button';
            moreBtn.className = 'blk-fold-more';
            moreBtn.setAttribute('aria-controls', bodyId);
            moreBtn.textContent = '已收起「' + title + '」· 点击展开';
            moreBtn.addEventListener('click', (function (s) {
              return function () {
                setSectionFolded(s, false);
              };
            })(sec));
            sec.appendChild(moreBtn);

            /* All long sections start expanded on both desktop and mobile
               (zero extra clicks, zero mid-paragraph truncation); readers who
               want to skip a long section tap the header "收起" button. */
            setSectionFolded(sec, false);
          }
        }

        window.__setSectionFolded = setSectionFolded;
        window.__expandSectionIfFolded = expandSectionIfFolded;
        window.__enhancePanel = enhanceScannability;

        /* Auto-expand folded section on hash jump or in-page anchor click */
        window.addEventListener('hashchange', function () {
          var h = (window.location.hash || '').slice(1);
          if (!h) return;
          var t = document.getElementById(h);
          if (t) expandSectionIfFolded(t);
        });
        document.addEventListener('click', function (e) {
          var a = e.target && e.target.closest ? e.target.closest('a[href^="#"]') : null;
          if (!a) return;
          var h = (a.getAttribute('href') || '').slice(1);
          if (!h) return;
          var t = document.getElementById(h);
          if (t) expandSectionIfFolded(t);
        });

        /* 3) Plain-Chinese micro-hints for first-time readers */
        /* [95+ L2] 单面板版：panel 为 Document（首屏解析）或期面板（水合）；
           已插 .blk-hint 的节跳过，重复调用无副作用。 */
        function injectReaderHints(panel) {
          var secs = panel.querySelectorAll('section.blk[id]');
          for (var i = 0; i < secs.length; i++) {
            var sid = secs[i].id;
            var head = secs[i].querySelector(':scope > .blk-head');
            if (!head || secs[i].querySelector(':scope > .blk-hint')) continue;
            var suf = getSuffix(sid);
            if (HINTS[suf]) {
              var p = document.createElement('p');
              p.className = 'blk-hint';
              p.textContent = HINTS[suf];
              head.parentNode.insertBefore(p, head.nextSibling);
            }
          }
        }
        window.__injectPanelHints = injectReaderHints;

        /* 4) Desktop Left Sticky Directory Rail */
        var rail = document.createElement('aside');
        rail.className = 'mint-rail';
        rail.setAttribute('aria-label', '本期目录轨');
        wrap.insertBefore(rail, wrap.firstChild);

        var activeLinks = [];
        var activeSecs = [];
        var pctEl = null;
        var barEl = null;
        var lastRailSig = ''; /* R2-O152 */
        var prevCur = -1; /* R2-O153 */
        var prevPct = -1; /* R2-O153 */

        function getVisiblePanel() {
          var panels = wrap.querySelectorAll(':scope > [role="tabpanel"]');
          for (var i = 0; i < panels.length; i++) {
            if (!panels[i].hidden && panels[i].offsetParent !== null) return panels[i];
          }
          return null;
        }

        /* Assign a stable anchor id to an element that lacks one, so the
           rail can link to it. Ids are deterministic per view + index. */
        function ensureAnchorId(el, prefix, idx) {
          if (!el) return null;
          if (!el.id) el.id = prefix + '-' + idx;
          return el.id;
        }

        function extractIssueAnchors(panel) {
          var groups = panel.querySelectorAll('.cat-group');
          var out = [];
          var total = 0;
          for (var g = 0; g < groups.length; g++) {
            var gTitle = groups[g].querySelector('.cat-name');
            var gName = gTitle ? gTitle.textContent.trim() : '';
            var secs = groups[g].querySelectorAll('section.blk[id]');
            if (!secs.length) continue;
            var items = [];
            for (var s = 0; s < secs.length; s++) {
              var h2 = secs[s].querySelector('.blk-head h2');
              items.push({ id: secs[s].id, label: h2 ? h2.textContent.trim() : secs[s].id, level: 1 });
            }
            total += items.length;
            out.push({ name: gName, items: items });
          }
          return total ? { title: '本期目录', groups: out, total: total } : null;
        }

        function extractArchiveAnchors(panel) {
          var heads = panel.querySelectorAll('.arch-month-head');
          if (!heads.length) return null;
          var items = [];
          for (var i = 0; i < heads.length; i++) {
            var id = ensureAnchorId(heads[i], 'arch-month', i);
            items.push({ id: id, label: heads[i].textContent.trim().replace(/\s+/g, ' '), level: 1 });
          }
          return { title: '往期藏卷', groups: [{ name: '', items: items }], total: items.length };
        }

        function escRail(s) {
          return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
        }

        function extractBreakingAnchors(panel) {
          var list = panel.querySelector('#breaking-list');
          var detail = panel.querySelector('#breaking-detail');
          if (detail && !detail.hidden) {
            var activeArt = detail.querySelector('.brk-item:not([hidden])');
            if (activeArt) {
              var h3 = activeArt.querySelector('h3');
              var id = ensureAnchorId(activeArt, 'brk-art', 0);
              return { title: '号外正文', groups: [{ name: '', items: [{ id: id, label: h3 ? h3.textContent.trim() : id, level: 1 }] }], total: 1 };
            }
          }
          if (list && !list.hidden) {
            var rows = list.querySelectorAll('.brk-row[data-brk-open]');
            if (rows.length) {
              var items = [];
              for (var i = 0; i < rows.length; i++) {
                var id = ensureAnchorId(rows[i], 'brk-row', i);
                var t = rows[i].querySelector('.coll-title');
                items.push({ id: id, label: t ? t.textContent.trim() : rows[i].textContent.trim(), level: 1 });
              }
              return { title: '号外急笺', groups: [{ name: '', items: items }], total: items.length };
            }
          }
          var arts = panel.querySelectorAll('.brk-item[id]');
          if (!arts.length) return null;
          var items = [];
          for (var j = 0; j < arts.length; j++) {
            var h3b = arts[j].querySelector('h3');
            items.push({ id: arts[j].id, label: h3b ? h3b.textContent.trim() : arts[j].id, level: 1 });
          }
          return { title: '号外急笺', groups: [{ name: '', items: items }], total: items.length };
        }

        function extractAboutAnchors(panel) {
          var h2s = panel.querySelectorAll('h2.brief-title');
          if (!h2s.length) return null;
          var items = [];
          for (var i = 0; i < h2s.length; i++) {
            var id = ensureAnchorId(h2s[i], 'about-h2', i);
            items.push({ id: id, label: h2s[i].textContent.trim(), level: 1 });
          }
          return { title: '刊记与人', groups: [{ name: '', items: items }], total: items.length };
        }

        function extractTutorialAnchors(panel) {
          var heads = panel.querySelectorAll('.tut-body h2, .tut-body h3');
          var items = [];
          var n = 0;
          for (var i = 0; i < heads.length; i++) {
            var h = heads[i];
            if (h.offsetParent === null) continue;
            var id = ensureAnchorId(h, 'tut-h', n);
            items.push({ id: id, label: h.textContent.trim(), level: h.tagName === 'H3' ? 2 : 1 });
            n++;
          }
          if (!items.length) return null;
          return { title: 'Antigravity 教程', groups: [{ name: '', items: items }], total: items.length };
        }

        function extractCollectionsAnchors(panel) {
          var heads = panel.querySelectorAll('#coll-root .coll-h h3');
          if (!heads.length) return null;
          var items = [];
          for (var i = 0; i < heads.length; i++) {
            var id = ensureAnchorId(heads[i], 'coll-h', i);
            items.push({ id: id, label: heads[i].textContent.trim(), level: 1 });
          }
          return { title: '清赏雅集', groups: [{ name: '', items: items }], total: items.length };
        }

        function extractWeeklyAnchors(panel) {
          var root = panel.querySelector('#wk-root');
          if (!root) return null;
          var items = [];
          var children = root.children;
          var dIdx = 0, hIdx = 0;
          for (var i = 0; i < children.length; i++) {
            var el = children[i];
            if (el.classList && el.classList.contains('coll-h')) {
              var h3 = el.querySelector('h3');
              if (h3) {
                var hid = ensureAnchorId(h3, 'weekly-h', hIdx++);
                items.push({ id: hid, label: h3.textContent.trim(), level: 1 });
              }
            } else if (el.classList && el.classList.contains('wk-day')) {
              var dEl = el.querySelector('.wk-day-head .d');
              if (dEl) {
                var did = ensureAnchorId(el, 'weekly-day', dIdx++);
                items.push({ id: did, label: dEl.textContent.trim(), level: 2 });
              }
            }
          }
          if (!items.length) return null;
          return { title: '七日回望', groups: [{ name: '', items: items }], total: items.length };
        }

        function extractListItemsAnchors(panel, rootSelector, title, prefix) {
          var rows = panel.querySelectorAll(rootSelector + ' .coll-list > .coll-item');
          if (!rows.length) return null;
          var items = [];
          for (var i = 0; i < rows.length; i++) {
            var id = ensureAnchorId(rows[i], prefix, i);
            var t = rows[i].querySelector('.coll-title');
            items.push({ id: id, label: t ? t.textContent.trim() : rows[i].textContent.trim(), level: 1 });
          }
          return { title: title, groups: [{ name: '', items: items }], total: items.length };
        }

        function extractAnimeAnchors(panel) {
          var groups = [];
          var total = 0;
          var picksSec = panel.querySelector('#anime-picks-section');
          var indSec = panel.querySelector('#anime-industry-section');
          var showIndustry = !!(indSec && !indSec.hidden);
          if (!showIndustry && (!picksSec || !picksSec.hidden)) {
            var picksRows = panel.querySelectorAll('#anime-root .coll-list > .coll-item');
            if (picksRows.length) {
              var pItems = [];
              for (var i = 0; i < picksRows.length; i++) {
                var pid = ensureAnchorId(picksRows[i], 'anime-item', i);
                var pt = picksRows[i].querySelector('.coll-title');
                pItems.push({ id: pid, label: pt ? pt.textContent.trim() : picksRows[i].textContent.trim(), level: 1 });
              }
              groups.push({ name: '一帧好番', items: pItems });
              total += pItems.length;
            }
          }
          if (showIndustry && indSec) {
            var iItems = [];
            var cards = indSec.querySelectorAll('#industry-root .industry-card');
            for (var j = 0; j < cards.length; j++) {
              var cid = ensureAnchorId(cards[j], 'industry-item', j);
              var ct = cards[j].querySelector('.industry-title');
              iItems.push({ id: cid, label: ct ? ct.textContent.trim() : cards[j].textContent.trim(), level: 1 });
            }
            if (!iItems.length) {
              iItems.push({ id: 'anime-industry-section', label: '业界纪事归档', level: 1 });
            }
            groups.push({ name: '业界纪事', items: iItems });
            total += iItems.length;
          }
          if (!total) return null;
          return { title: showIndustry ? '番影留帧 · 业界纪事' : '番影留帧 · 一帧好番', groups: groups, total: total };
        }

        function extractHeadingsAnchors(panel, title, prefix) {
          var heads = panel.querySelectorAll('h2, h3');
          var items = [];
          var n = 0;
          for (var i = 0; i < heads.length; i++) {
            var h = heads[i];
            if (h.offsetParent === null) continue;
            var id = ensureAnchorId(h, prefix, n);
            items.push({ id: id, label: h.textContent.trim(), level: h.tagName === 'H3' ? 2 : 1 });
            n++;
          }
          if (!items.length) return null;
          return { title: title, groups: [{ name: '', items: items }], total: items.length };
        }

        var railData = null;
        var railViewId = '';

        function clearRail() {
          /* R2-O152: never drop keyboard focus to body when the
             rail that held it is torn down in the background. */
          var focusWasInRail = rail.contains(document.activeElement);
          wrap.classList.remove('has-rail');
          rail.classList.remove('mint-rail-short');
          rail.innerHTML = '';
          activeLinks = [];
          activeSecs = [];
          pctEl = null;
          barEl = null;
          railData = null;
          railViewId = '';
          lastRailSig = '';
          prevCur = -1;
          prevPct = -1;
          syncTocFab();
          if (focusWasInRail && typeof window.__focusSection === 'function') {
            window.__focusSection(document.getElementById('main'));
          }
        }

        function extractAgentAnchors(panel) {
          var batches = panel.querySelectorAll('#agent-root .agent-batch');
          if (!batches.length) {
            return extractListItemsAnchors(panel, '#agent-root', 'Agent 课札', 'agent-lesson');
          }
          var groups = [];
          var total = 0;
          var idx = 0;
          for (var b = 0; b < batches.length; b++) {
            var batch = batches[b];
            if (batch.hidden) continue;
            var h = batch.querySelector('.agent-batch-title');
            var gName = h ? h.textContent.trim() : '';
            var rows = batch.querySelectorAll('.coll-list > .coll-item');
            var items = [];
            for (var r = 0; r < rows.length; r++) {
              var id = ensureAnchorId(rows[r], 'agent-lesson', idx++);
              var t = rows[r].querySelector('.coll-title');
              items.push({ id: id, label: t ? t.textContent.trim() : rows[r].textContent.trim(), level: 1 });
            }
            if (items.length) {
              groups.push({ name: gName, items: items });
              total += items.length;
            }
          }
          if (!total) return null;
          return { title: 'Agent 课札', groups: groups, total: total };
        }

        function rebuildMintRail() {
          var panel = getVisiblePanel();
          if (!panel) { clearRail(); return; }
          var id = panel.id;
          railViewId = id;
          var data = null;
          if (id === 'view-latest' || /^view-\d{4}-\d{2}-\d{2}$/.test(id)) data = extractIssueAnchors(panel);
          else if (id === 'view-archive') data = extractArchiveAnchors(panel);
          else if (id === 'view-breaking') data = extractBreakingAnchors(panel);
          else if (id === 'view-about') data = extractAboutAnchors(panel);
          else if (id === 'view-tutorial') data = extractTutorialAnchors(panel);
          else if (id === 'view-collections') data = extractCollectionsAnchors(panel);
          else if (id === 'view-weekly') data = extractWeeklyAnchors(panel);
          else if (id === 'view-anime') data = extractAnimeAnchors(panel);
          else if (id === 'view-agent') data = extractAgentAnchors(panel);
          railData = data;
          syncTocFab();
          if (!data || !data.total) { clearRail(); return; }
          rail.classList.remove('mint-rail-short');
          wrap.classList.add('has-rail');
          /* R2-O152: identical structure keeps the existing DOM,
             so a background rebuild cannot destroy the focused
             rail link; only the scroll highlight refreshes. */
          var sigParts = [id, data.title || ''];
          data.groups.forEach(function (grp) {
            sigParts.push('#' + grp.name);
            grp.items.forEach(function (it) {
              sigParts.push(it.id + '=' + it.label + ':' + it.level);
            });
          });
          var sig = sigParts.join('|');
          if (sig === lastRailSig && activeLinks.length) { updateScroll(); return; }
          var isIssue = id === 'view-latest' || /^view-\d{4}-\d{2}-\d{2}$/.test(id);
          var out = '<div class="mint-rail-head"><span>INDEX · 目录</span><span class="mint-rail-pct" id="mint-rail-pct">0%</span></div>' +
                    '<div class="mint-rail-bar"><i id="mint-rail-fill"></i></div>';
          if (!isIssue && data.title) {
            out += '<div class="mint-rail-subhead"><span>' + escRail(data.title) + '</span><small>' + data.total + ' 项</small></div>';
          }
          var idx = 0;
          for (var g = 0; g < data.groups.length; g++) {
            var grp = data.groups[g];
            if (!grp.items.length) continue;
            out += '<div class="mint-rail-grp">';
            if (grp.name) out += '<div class="mint-rail-grp-title">' + escRail(grp.name) + '</div>';
            for (var s = 0; s < grp.items.length; s++) {
              idx++;
              var it = grp.items[s];
              var no = idx < 10 ? '0' + idx : String(idx);
              var sub = it.level === 2 ? ' mint-rail-link-sub' : '';
              out += '<a class="mint-rail-link' + sub + '" href="#' + escRail(it.id) + '" data-sec="' + escRail(it.id) + '" title="' + escRail(it.label) + '">' +
                     '<span class="mint-rail-no">' + no + '</span><span>' + escRail(it.label) + '</span></a>';
            }
            out += '</div>';
          }
          out += '<div class="mint-rail-foot"><a class="mint-rail-link" href="#" data-rail-top="1"><span class="mint-rail-no">↑</span><span>回到顶部</span></a></div>';
          /* R2-O152: remember rail focus across the DOM replace;
             focus outside the rail is never touched. */
          var focusSec = null;
          var focusTop = false;
          if (rail.contains(document.activeElement)) {
            focusSec = document.activeElement.getAttribute('data-sec');
            focusTop = !!document.activeElement.getAttribute('data-rail-top');
          }
          rail.innerHTML = out;
          var topLink = rail.querySelector('[data-rail-top]');
          if (topLink) topLink.addEventListener('click', function (e) {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: (window.__scrollBehavior ? window.__scrollBehavior() : 'smooth') }); /* R2-O044 */
            if (typeof window.__focusSection === 'function') {
              window.__focusSection(document.getElementById('main')); /* R2-O040 */
            }
          });
          pctEl = document.getElementById('mint-rail-pct');
          barEl = document.getElementById('mint-rail-fill');
          activeLinks = Array.prototype.slice.call(rail.querySelectorAll('.mint-rail-link[data-sec]'));
          activeSecs = activeLinks.map(function (a) { return document.getElementById(a.getAttribute('data-sec')); });
          lastRailSig = sig;
          prevCur = -1;
          prevPct = -1;
          if (focusSec || focusTop) {
            var restore = focusTop ? rail.querySelector('[data-rail-top]') : null;
            for (var fi = 0; !restore && fi < activeLinks.length; fi++) {
              if (activeLinks[fi].getAttribute('data-sec') === focusSec) { restore = activeLinks[fi]; }
            }
            if (!restore) { restore = activeLinks[0] || null; }
            if (restore) {
              try { restore.focus({ preventScroll: true }); }
              catch (e) { restore.focus(); }
            }
          }
          updateScroll();
        }

        /* Mobile: the 目录 entry in the fab menu. Issue views already have
           their per-secnav 目录 button, so the fab entry only shows for
           non-issue views with 3+ anchors. */
        function syncTocFab() {
          var btn = document.querySelector('.fab-item[data-fab="toc"]');
          if (!btn) return;
          var isIssue = railViewId === 'view-latest' || /^view-\d{4}-\d{2}-\d{2}$/.test(railViewId);
          var show = !!(railData && railData.total >= 3 && !isIssue);
          btn.hidden = !show;
          if (!show) {
            var p = document.getElementById('rail-toc-panel');
            if (p) p.hidden = true;
          }
        }

        window.openRailTocPanel = function () {
          var p = document.getElementById('rail-toc-panel');
          if (!p) return;
          if (!p.hidden) { p.hidden = true; return; }
          if (!railData || !railData.total) { p.hidden = true; return; }
          var out = '<div class="mint-rail-head"><span>' + escRail(railData.title) + '</span><span class="mint-rail-pct">' + railData.total + ' 项</span></div>';
          var idx = 0;
          for (var g = 0; g < railData.groups.length; g++) {
            var grp = railData.groups[g];
            if (!grp.items.length) continue;
            out += '<div class="mint-rail-grp">';
            if (grp.name) out += '<div class="mint-rail-grp-title">' + escRail(grp.name) + '</div>';
            for (var s = 0; s < grp.items.length; s++) {
              idx++;
              var it = grp.items[s];
              var sub = it.level === 2 ? ' mint-rail-link-sub' : '';
              out += '<a class="mint-rail-link' + sub + '" href="#' + escRail(it.id) + '" data-toc-sec="' + escRail(it.id) + '">' +
                     '<span class="mint-rail-no">' + (idx < 10 ? '0' + idx : String(idx)) + '</span><span>' + escRail(it.label) + '</span></a>';
            }
            out += '</div>';
          }
          p.innerHTML = out;
          p.hidden = false;
          var links = p.querySelectorAll('[data-toc-sec]');
          /* R2-O043: opening from the FAB lands focus in the panel. */
          if (links.length) { links[0].focus(); }
          for (var i = 0; i < links.length; i++) {
            links[i].addEventListener('click', function (e) {
              e.preventDefault();
              var t = document.getElementById(this.getAttribute('data-toc-sec'));
              p.hidden = true;
              if (typeof window.__userNav === 'function') { window.__userNav(); } /* R2-O008 */
              if (t) {
                window.setTimeout(function () {
                  if (typeof window.__expandSectionIfFolded === 'function') { window.__expandSectionIfFolded(t); }
                  t.scrollIntoView({ behavior: (window.__scrollBehavior ? window.__scrollBehavior() : 'smooth'), block: 'start' }); /* R2-O044 */
                  if (typeof window.__focusSection === 'function') { window.__focusSection(t); } /* R2-O040 */
                }, 40);
              }
            });
          }
        };

        document.addEventListener('click', function (e) {
          var p = document.getElementById('rail-toc-panel');
          if (p && !p.hidden && !p.contains(e.target)) { p.hidden = true; }
        });
        document.addEventListener('keydown', function (e) {
          var p = document.getElementById('rail-toc-panel');
          if (e.key === 'Escape' && p && !p.hidden) {
            p.hidden = true;
            var fab = document.getElementById('back-to-top');
            if (fab) { fab.focus(); } /* R2-O043 */
          }
        });

        function updateScroll() {
          if (!activeSecs.length) return;
          if (!rail || rail.offsetParent === null) return;
          var docH = document.documentElement.scrollHeight - window.innerHeight;
          var scrollY = window.scrollY;
          var pct = docH > 0 ? Math.max(0, Math.min(100, Math.round((scrollY / docH) * 100))) : 0;

          var cur = 0;
          var offset = 120;
          if (docH > 0 && scrollY >= docH - 60) {
            cur = activeSecs.length - 1;
          } else {
            for (var i = 0; i < activeSecs.length; i++) {
              if (!activeSecs[i]) continue;
              var r = activeSecs[i].getBoundingClientRect();
              /* R2-O153: anchors are in document order; the first
                 one below the reading line ends the scan. */
              if (r.top > offset) break;
              cur = i;
            }
          }

          var nextScrollDelta = 0;
          if (cur !== prevCur) {
            var activeLink = activeLinks[cur];
            if (activeLink && rail.scrollHeight > rail.clientHeight + 2) {
              var rRect = rail.getBoundingClientRect();
              var lRect = activeLink.getBoundingClientRect();
              var pad = 44;
              if (lRect.top < rRect.top + pad) {
                nextScrollDelta = lRect.top - (rRect.top + pad);
              } else if (lRect.bottom > rRect.bottom - pad) {
                nextScrollDelta = lRect.bottom - (rRect.bottom - pad);
              }
            }
          }

          if (pct !== prevPct) { /* R2-O153: no redundant DOM writes */
            prevPct = pct;
            if (pctEl) pctEl.textContent = pct + '%';
            if (barEl) barEl.style.width = pct + '%';
          }
          if (cur !== prevCur) { /* R2-O153: toggle only the pair */
            if (activeLinks[prevCur]) activeLinks[prevCur].classList.remove('is-active');
            if (activeLinks[cur]) activeLinks[cur].classList.add('is-active');
            prevCur = cur;
            if (nextScrollDelta) { rail.scrollTop += nextScrollDelta; }
          }
        }

        /* 5) Monthly Newspaper Archive Timeline */
        function enhanceArchive() {
          var archList = document.querySelector('#view-archive .arch-list');
          if (!archList || archList.getAttribute('data-timeline-built')) return;
          archList.setAttribute('data-timeline-built', '1');
          var items = Array.prototype.slice.call(archList.querySelectorAll('.arch-item[data-open-date]'));
          var counts = {};
          items.forEach(function (btn) {
            var ym = (btn.getAttribute('data-open-date') || '').slice(0, 7);
            counts[ym] = (counts[ym] || 0) + 1;
          });
          var lastYm = '';
          items.forEach(function (btn) {
            var ds = btn.getAttribute('data-open-date') || '';
            var ym = ds.slice(0, 7);
            if (!btn.querySelector('.arch-no')) {
              var m = ds.match(/^(\d{4})-(\d{2})-(\d{2})$/);
              if (m) {
                var dnum = Math.round((Date.UTC(+m[1], +m[2] - 1, +m[3]) - Date.UTC(2026, 10, 1)) / 86400000) + 1;
                if (dnum > 0) {
                  var noEl = document.createElement('span');
                  noEl.className = 'arch-no';
                  noEl.textContent = '第 ' + String(dnum).padStart(3, '0') + ' 期';
                  var goEl = btn.querySelector('.go');
                  if (goEl) btn.insertBefore(noEl, goEl);
                  else btn.appendChild(noEl);
                }
              }
            }
            if (ym && ym !== lastYm) {
              lastYm = ym;
              var parts = ym.split('-');
              var hdr = document.createElement('div');
              hdr.className = 'arch-month-head';
              hdr.innerHTML = '<span>' + parts[0] + ' 年 ' + parseInt(parts[1], 10) + ' 月</span>' +
                              '<span class="arch-month-count">共 ' + counts[ym] + ' 期</span>';
              archList.insertBefore(hdr, btn);
            }
          });
        }

        /* 6) Creative Editorial Moon Phase Renderer (pure SVG, non-watch-dial) */
        var moonUid = 0;
        function buildMoonSvg(illum, trend, uid) {
          var f = Math.max(0, Math.min(1, illum / 100));
          var isFull = trend === 'full' || f >= 0.995;
          var isNew = trend === 'new' || f <= 0.005;
          var waxing = trend === 'waxing';
          var cx = 50, cy = 50, R = 34;
          var topY = cy - R, botY = cy + R;
          var rx = +(R * Math.abs(1 - 2 * f)).toFixed(3);
          var litPath = '';
          var termArc = '';

          if (isFull) {
            litPath = 'M ' + cx + ',' + topY + ' A ' + R + ',' + R + ' 0 1 1 ' + cx + ',' + botY + ' A ' + R + ',' + R + ' 0 1 1 ' + cx + ',' + topY + ' Z';
          } else if (!isNew) {
            var outerSweep = waxing ? 1 : 0;
            var isQuarter = Math.abs(f - 0.5) < 0.003;
            if (isQuarter) {
              litPath = 'M ' + cx + ',' + topY + ' A ' + R + ',' + R + ' 0 0 ' + outerSweep + ' ' + cx + ',' + botY + ' L ' + cx + ',' + topY + ' Z';
              termArc = 'M ' + cx + ',' + topY + ' L ' + cx + ',' + botY;
            } else {
              var termSweep = waxing ? (f < 0.5 ? 0 : 1) : (f < 0.5 ? 1 : 0);
              litPath = 'M ' + cx + ',' + topY + ' A ' + R + ',' + R + ' 0 0 ' + outerSweep + ' ' + cx + ',' + botY + ' A ' + rx + ',' + R + ' 0 0 ' + termSweep + ' ' + cx + ',' + topY + ' Z';
              termArc = 'M ' + cx + ',' + botY + ' A ' + rx + ',' + R + ' 0 0 ' + termSweep + ' ' + cx + ',' + topY;
            }
          }

          var gLit = 'moon-lit-g-' + uid;
          var gDark = 'moon-dark-g-' + uid;
          var cLit = 'moon-lit-c-' + uid;

          var svg = '<svg viewBox="0 0 100 100" role="img" aria-label="月相示意：照亮 ' + illum + '%">' +
            '<defs>' +
              '<radialGradient id="' + gLit + '" cx="38%" cy="34%" r="68%">' +
                '<stop offset="0%" stop-color="#FFFDF7"/>' +
                '<stop offset="68%" stop-color="#F2E9D4"/>' +
                '<stop offset="100%" stop-color="#DDD0B3"/>' +
              '</radialGradient>' +
              '<radialGradient id="' + gDark + '" cx="60%" cy="62%" r="72%">' +
                '<stop offset="0%" stop-color="#2B313D"/>' +
                '<stop offset="100%" stop-color="#191D26"/>' +
              '</radialGradient>' +
              (litPath ? '<clipPath id="' + cLit + '"><path d="' + litPath + '"/></clipPath>' : '') +
            '</defs>' +
            /* Minimal astronomical coordinate frame (hairline compass ring + axis ticks) */
            '<circle cx="50" cy="50" r="46" fill="none" stroke="currentColor" stroke-opacity="0.18" stroke-width="0.7" stroke-dasharray="2 3"/>' +
            '<circle cx="50" cy="50" r="40.5" fill="none" stroke="currentColor" stroke-opacity="0.1" stroke-width="0.6"/>' +
            '<line x1="50" y1="1.5" x2="50" y2="6.5" stroke="currentColor" stroke-opacity="0.32" stroke-width="0.8"/>' +
            '<line x1="50" y1="93.5" x2="50" y2="98.5" stroke="currentColor" stroke-opacity="0.32" stroke-width="0.8"/>' +
            '<line x1="1.5" y1="50" x2="6.5" y2="50" stroke="currentColor" stroke-opacity="0.32" stroke-width="0.8"/>' +
            '<line x1="93.5" y1="50" x2="98.5" y2="50" stroke="currentColor" stroke-opacity="0.32" stroke-width="0.8"/>' +
            /* Unlit lunar sphere with subtle earthshine */
            '<circle cx="50" cy="50" r="' + R + '" fill="url(#' + gDark + ')"/>' +
            /* Subtle earthshine limb */
            '<circle cx="50" cy="50" r="' + (R - 0.5) + '" fill="none" stroke="#9A742B" stroke-opacity="0.22" stroke-width="0.6"/>';

          if (litPath) {
            svg += '<path d="' + litPath + '" fill="url(#' + gLit + ')"/>' +
              /* Delicate ink-wash lunar maria clipped strictly to lit region */
              '<g clip-path="url(#' + cLit + ')" opacity="0.11" fill="#6F6554">' +
                '<path d="M 33,38 C 35,30 46,28 51,34 C 54,38 50,45 43,46 C 36,47 31,44 33,38 Z"/>' +
                '<path d="M 52,37 C 56,33 64,36 65,43 C 66,48 61,51 56,49 C 51,47 49,41 52,37 Z"/>' +
                '<path d="M 56,52 C 61,50 68,53 67,59 C 66,64 60,65 56,61 C 53,58 53,53 56,52 Z"/>' +
                '<path d="M 29,48 C 33,46 39,50 39,58 C 39,64 34,67 30,63 C 26,59 26,50 29,48 Z"/>' +
                '<circle cx="48" cy="66" r="3.6" opacity="0.65"/>' +
              '</g>';
          }
          if (termArc) {
            svg += '<path d="' + termArc + '" fill="none" stroke="#9A742B" stroke-opacity="0.55" stroke-width="0.85"/>';
          }
          /* Crisp final rim */
          svg += '<circle cx="50" cy="50" r="' + R + '" fill="none" stroke="#9A742B" stroke-opacity="0.38" stroke-width="0.8"/>' +
            '</svg>';
          return svg;
        }

        function microMoonGlyph(kind) {
          var s = '<svg width="11" height="11" viewBox="0 0 12 12" aria-hidden="true">';
          if (kind === 'new') {
            s += '<circle cx="6" cy="6" r="4.6" fill="#232833" stroke="#9A742B" stroke-opacity="0.55" stroke-width="0.9"/>';
          } else if (kind === 'first') {
            s += '<circle cx="6" cy="6" r="4.6" fill="#232833" stroke="#9A742B" stroke-opacity="0.55" stroke-width="0.9"/>' +
                 '<path d="M 6,1.4 A 4.6,4.6 0 0 1 6,10.6 Z" fill="#F2E9D4"/>';
          } else if (kind === 'full') {
            s += '<circle cx="6" cy="6" r="4.6" fill="#F2E9D4" stroke="#9A742B" stroke-opacity="0.65" stroke-width="0.9"/>';
          } else {
            s += '<circle cx="6" cy="6" r="4.6" fill="#232833" stroke="#9A742B" stroke-opacity="0.55" stroke-width="0.9"/>' +
                 '<path d="M 6,1.4 A 4.6,4.6 0 0 0 6,10.6 Z" fill="#F2E9D4"/>';
          }
          return s + '</svg>';
        }

        function inferTrend(phase, illum, age, explicit) {
          if (explicit === 'waxing' || explicit === 'waning' || explicit === 'full' || explicit === 'new') return explicit;
          var p = phase || '';
          if (illum <= 0.8 || /新月|朔/.test(p)) return 'new';
          if (illum >= 99.2 || /满月|望月/.test(p)) return 'full';
          if (/盈|上弦|娥眉|峨眉/.test(p)) return 'waxing';
          if (/亏|下弦|残月|晦/.test(p)) return 'waning';
          if (!isNaN(age)) return age <= 14.8 ? 'waxing' : 'waning';
          return 'waxing';
        }

        function computeCyclePct(illum, trend, age) {
          if (!isNaN(age) && age >= 0 && age <= 30) {
            return Math.max(0, Math.min(100, (age / 29.53) * 100));
          }
          var f = Math.max(0, Math.min(1, illum / 100));
          if (trend === 'new') return f < 0.01 ? 0 : 2;
          if (trend === 'full') return 50;
          var alpha = Math.acos(Math.max(-1, Math.min(1, 1 - 2 * f))) / Math.PI;
          var p = trend === 'waxing' ? (0.5 * alpha) : (1 - 0.5 * alpha);
          return Math.max(0, Math.min(100, p * 100));
        }

        function populateMoonPlate(el) {
          if (!el || el.getAttribute('data-moon-rendered')) return;
          var illumRaw = (el.getAttribute('data-illum') || '').trim();
          if (!/^\d+(?:\.\d+)?$/.test(illumRaw)) return;
          var illum = parseFloat(illumRaw);
          if (illum < 0 || illum > 100) return;
          var illumApprox = el.getAttribute('data-illum-approx') === '1';
          var phase = ((el.getAttribute('data-phase') || '').trim() || '月相').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
          var ageRaw = (el.getAttribute('data-age') || '').trim();
          var age = /^\d+(?:\.\d+)?$/.test(ageRaw) ? parseFloat(ageRaw) : NaN;
          if (!isNaN(age) && (age < 0 || age > 29.53)) age = NaN;
          var ageApprox = el.getAttribute('data-age-approx') === '1';
          var trend = inferTrend(phase, illum, age, (el.getAttribute('data-trend') || '').trim().toLowerCase());
          var validTime = function (v) { var m = /^(次日 |昨夜 |约 )?(\d{1,2}):(\d{2})$/.exec(v); return m && +m[2] < 24 && +m[3] < 60 ? v : ''; };
          var rise = validTime((el.getAttribute('data-rise') || '').trim());
          var transit = validTime((el.getAttribute('data-transit') || '').trim());
          var mset = validTime((el.getAttribute('data-set') || '').trim());
          var cyclePct = computeCyclePct(illum, trend, age);
          var trendLabel = trend === 'waxing' ? '盈 · 渐盈' : (trend === 'waning' ? '亏 · 渐亏' : (trend === 'full' ? '望 · 满月' : '朔 · 新月'));

          var icoRise = '<svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-1.5px;margin-right:2px"><path d="M1.5 9.5h9"/><path d="M6 8V2.5"/><path d="M3.5 5 6 2.5 8.5 5"/></svg>';
          var icoTop = '<svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" aria-hidden="true" style="vertical-align:-1.5px;margin-right:2px"><path d="M1.5 9.5a4.5 4.5 0 0 1 9 0"/><circle cx="6" cy="3" r="1.2" fill="currentColor" stroke="none"/></svg>';
          var icoSet = '<svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-1.5px;margin-right:2px"><path d="M1.5 9.5h9"/><path d="M6 2.5V8"/><path d="M3.5 5.5 6 8l2.5-2.5"/></svg>';
          var timesHtml = '';
          if (rise) timesHtml += '<span class="moon-time-item"><span class="moon-time-lbl">' + icoRise + '月出</span><span class="moon-time-val">' + rise + '</span></span>';
          if (transit) timesHtml += '<span class="moon-time-item"><span class="moon-time-lbl">' + icoTop + '上中天</span><span class="moon-time-val">' + transit + '</span></span>';
          if (mset) timesHtml += '<span class="moon-time-item"><span class="moon-time-lbl">' + icoSet + '月落</span><span class="moon-time-val">' + mset + '</span></span>';

          var uid = ++moonUid;
          el.setAttribute('data-moon-rendered', '1');
          el.innerHTML =
            '<div class="moon-stage">' +
              '<div class="moon-visual">' + buildMoonSvg(illum, trend, uid) + '</div>' +
              '<div class="moon-meta">' +
                '<div class="moon-eyebrow">' +
                  '<span class="moon-trend">' + trendLabel + '</span>' +
                  (!isNaN(age) ? '<span class="moon-age">月龄 ' + (ageApprox ? '约 ' : '') + age + ' 天</span>' : '') +
                '</div>' +
                '<div class="moon-headline">' +
                  '<span class="moon-phase-name">' + phase + '</span>' +
                  '<span class="moon-illum-wrap"><span class="moon-illum-val">' + (illumApprox ? '约 ' : '') + illum + '%</span><span class="moon-illum-lbl">照亮</span></span>' +
                '</div>' +
                (timesHtml ? '<div class="moon-times">' + timesHtml + '</div>' : '') +
              '</div>' +
            '</div>' +
            '<div class="moon-cycle" aria-label="朔望月周期位置">' +
              '<div class="moon-cycle-track">' +
                '<div class="moon-cycle-rail"><div class="moon-cycle-fill" style="width:' + cyclePct.toFixed(1) + '%"></div></div>' +
                '<div class="moon-cycle-stops">' +
                  '<span class="moon-stop-dot" title="朔（新月）">' + microMoonGlyph('new') + '</span>' +
                  '<span class="moon-stop-dot" title="上弦月">' + microMoonGlyph('first') + '</span>' +
                  '<span class="moon-stop-dot" title="望（满月）">' + microMoonGlyph('full') + '</span>' +
                  '<span class="moon-stop-dot" title="下弦月">' + microMoonGlyph('last') + '</span>' +
                  '<span class="moon-stop-dot" title="晦">' + microMoonGlyph('new') + '</span>' +
                '</div>' +
                '<span class="moon-cycle-beacon" style="left:calc(7px + (100% - 14px) * ' + (cyclePct / 100).toFixed(4) + ')" title="今日月相位置"></span>' +
              '</div>' +
              '<div class="moon-cycle-labels"><span>朔</span><span>上弦</span><span>望</span><span>下弦</span><span>晦</span></div>' +
            '</div>';
        }

        /* [95+ L2] 单面板版：panel 为 Document（首屏解析）或期面板（水合）。
           已有 .moon-plate 的 astro 卡跳过新建，重复调用无副作用。 */
        function renderMoonPlates(panel) {
          /* First render any explicit declarative .moon-plate (030 template & 031+ issues) */
          var plates = panel.querySelectorAll('.moon-plate');
          for (var i = 0; i < plates.length; i++) {
            populateMoonPlate(plates[i]);
          }
          /* Auto-enhance existing issues (001-029) & fallback if an issue omits .moon-plate */
          var astroSecs = panel.querySelectorAll('section[id$="-astro"]');
          for (var j = 0; j < astroSecs.length; j++) {
            var card = astroSecs[j].querySelector('.astro-grid > article.astro');
            if (!card || card.querySelector('.moon-plate')) continue;
            var h3 = card.querySelector('h3');
            var raw = (card.textContent || '').replace(/\s+/g, ' ');
            var rawNoHead = h3 ? raw.replace(h3.textContent || '', '') : raw;
            var illumM = rawNoHead.match(/(?:月照|照亮)(?:比例)?(约)?\s*(\d+(?:\.\d+)?)%/);
            if (!illumM) continue;
            var phaseM = rawNoHead.match(/(?:月相[：:\s]+)([^，。；\s（(]+)/) ||
                         rawNoHead.match(/(新月|娥眉月|峨眉月|上弦月|盈凸月|满月|亏凸月|下弦月|残月)/);
            var ageM = rawNoHead.match(/月龄(约)?\s*(\d+(?:\.\d+)?)\s*天/);
            var riseM = rawNoHead.match(/次日(?:（[^）]*）)?月出\s*(\d{1,2}:\d{2})/);
            if (riseM) { riseM = [riseM[0], '次日', riseM[1]]; } else { riseM = rawNoHead.match(/月出\s*(次日|昨夜|约)?\s*(\d{1,2}:\d{2})/); if (riseM && riseM[1] === '昨夜') riseM = null; }
            var setM = rawNoHead.match(/月落\s*(次日|昨夜|约)?\s*(\d{1,2}:\d{2})/);
            var transM = rawNoHead.match(/本日无月上中天（次日\s*(\d{1,2}:\d{2})/);
            if (transM) { transM = [transM[0], '次日', transM[1]]; } else { transM = rawNoHead.match(/上中天\s*(次日|昨夜|约)?\s*(\d{1,2}:\d{2})/); }

            var plate = document.createElement('div');
            plate.className = 'moon-plate';
            plate.setAttribute('data-illum', illumM[2]);
            if (illumM[1]) plate.setAttribute('data-illum-approx', '1');
            plate.setAttribute('data-phase', phaseM ? phaseM[1] : '月相');
            if (ageM) { plate.setAttribute('data-age', ageM[2]); if (ageM[1]) plate.setAttribute('data-age-approx', '1'); }
            if (riseM) plate.setAttribute('data-rise', (riseM[1] ? riseM[1] + ' ' : '') + riseM[2]);
            if (transM) plate.setAttribute('data-transit', (transM[1] ? transM[1] + ' ' : '') + transM[2]);
            if (setM) plate.setAttribute('data-set', (setM[1] ? setM[1] + ' ' : '') + setM[2]);
            if (h3 && h3.parentNode === card) {
              card.insertBefore(plate, h3.nextSibling);
            } else {
              card.insertBefore(plate, card.firstChild);
            }
            populateMoonPlate(plate);
          }
        }
        window.renderMoonPlates = renderMoonPlates;
        window.__renderPanelMoon = renderMoonPlates;

        /* 7) Top Tabs Strip: auto-center active pill & lift right fade at end */
        function initTabsStrip() {
          var tabsScroll = document.querySelector('.tabs-scroll');
          if (!tabsScroll) return;
          function updateEnd() {
            var end = tabsScroll.scrollLeft + tabsScroll.clientWidth >= tabsScroll.scrollWidth - 4;
            tabsScroll.classList.toggle('at-end', end);
          }
          function centerActive(instant) {
            var active = tabsScroll.querySelector('.tab-btn[aria-selected="true"]');
            if (!active) { updateEnd(); return; }
            var maxScroll = Math.max(0, tabsScroll.scrollWidth - tabsScroll.clientWidth);
            if (maxScroll <= 2) { updateEnd(); return; }
            var target = Math.max(0, Math.min(maxScroll, active.offsetLeft - (tabsScroll.clientWidth - active.offsetWidth) / 2));
            if (instant) {
              tabsScroll.scrollLeft = target;
              updateEnd();
            } else {
              try { tabsScroll.scrollTo({ left: target, behavior: (window.__scrollBehavior ? window.__scrollBehavior() : 'smooth') }); } /* R2-O044 */
              catch (e) { tabsScroll.scrollLeft = target; }
              updateEnd();
              setTimeout(updateEnd, 280);
            }
          }
          tabsScroll.addEventListener('scroll', updateEnd, { passive: true });
          window.addEventListener('resize', updateEnd);
          var btns = tabsScroll.querySelectorAll('.tab-btn');
          var tmo = new MutationObserver(function () { centerActive(false); });
          for (var i = 0; i < btns.length; i++) {
            tmo.observe(btns[i], { attributes: true, attributeFilter: ['aria-selected'] });
          }
          centerActive(true);
          window.syncTabsStrip = function () { centerActive(false); };
        }

        /* 8) Unified History pushState + popstate/hashchange + Deep-Link Router */
        var suppressHistory = false;
        var lastRecordedHash = '';
        var pushTimer = null;
        var TAB_HASH_MAP = {
          latest: 'tab-latest',
          archive: 'tab-archive',
          collections: 'tab-collections',
          weekly: 'tab-weekly',
          breaking: 'tab-breaking',
          anime: 'tab-anime',
          agent: 'tab-agent',
          about: 'tab-about'
        };

        function getCurrentCanonicalHash() {
          var panel = getVisiblePanel();
          if (!panel || !panel.id) return '#latest';
          if (panel.id === 'view-latest') return '#latest';
          if (panel.id === 'view-breaking') {
            var bd = document.getElementById('breaking-detail');
            if (bd && !bd.hidden) {
              var openBrk = bd.querySelector('.brk-item:not([hidden])');
              if (openBrk && openBrk.id) return '#' + openBrk.id;
            }
            return '#breaking';
          }
          var mDate = panel.id.match(/^view-(\d{4}-\d{2}-\d{2})$/);
          if (mDate) return '#' + mDate[1];
          var slug = panel.id.replace(/^view-/, '');
          return '#' + slug;
        }

        /* [95+ P3-patch F1] 单篇是否由站内列表点开：只在 scheduleHistorySync 真正
           push 一条 #brk-<slug> 且上一条记录是 #breaking 时为真；直达/地址栏改
           hash/浏览器前进后退打开的单篇不满足（applyRouteHash 的 #brk- 分支会
           按 history.state 把它清零）。返回按钮据此决定用 history.back()
           （前进仍可逐级回到单篇）还是 replaceState（不新增记录）。 */
                function anchorOwnerHash(hash) {
          if (!hash) return null;
          if (/^#coll-anime-/.test(hash)) return '#anime';
          if (/^#coll-agent-/.test(hash)) return '#agent';
          if (/^#coll-/.test(hash)) return '#collections';
          var latestBtn = (typeof document !== 'undefined') ? document.querySelector('#view-latest .copy-link-btn[data-copy-date]') : null;
          var latestDate = latestBtn ? latestBtn.getAttribute('data-copy-date') : null;
          var m = hash.match(/^#d(\d{4})(\d{2})(\d{2})-/);
          if (m) {
            var full = m[1] + '-' + m[2] + '-' + m[3];
            return full === latestDate ? '#latest' : '#' + full;
          }
          var m2 = hash.match(/^#d(\d{2})(\d{2})-/);
          if (m2) {
            var oldDate = '2026-' + m2[1] + '-' + m2[2];
            return oldDate === latestDate ? '#latest' : '#' + oldDate;
          }
          return null;
        }
        var entrySeq = 0;
        var currentEntryId = null;
        window.__entryScroll = window.__entryScroll || {};
        function newEntryId() {
          try { if (window.crypto && window.crypto.randomUUID) return window.crypto.randomUUID(); } catch (e) {}
          return 'e' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10) + '-' + (++entrySeq);
        }
        function saveEntryScroll() {
          if (!currentEntryId || !window.__scrollView) return;
          /* D037-18: during a view switch the canonical hash no longer
             matches the recorded entry; never let the new view's scroll
             overwrite the outgoing entry. */
          if (typeof getCurrentCanonicalHash === 'function') {
            var canon = getCurrentCanonicalHash();
            if (canon !== lastRecordedHash && anchorOwnerHash(lastRecordedHash) !== canon) return;
          }
          var prev = window.__entryScroll[currentEntryId];
          if (prev && prev.view !== window.__scrollView) return;
          window.__entryScroll[currentEntryId] = { view: window.__scrollView, y: window.scrollY };
        }
        var brkPrevIsList = false;
        window.__brkCanHistoryBack = function () { return brkPrevIsList; };
        /* R2-O240: a failed history write (file://, sandboxed iframe,
           opaque origin) must not be recorded as committed, or later
           syncs skip the correction forever. State commits only after
           the write succeeds; failures cool down 2s so the mutation
           observer cannot storm retries. */
        var lastHistoryErrAt = 0;
        function historyWriteCooling() {
          return !!lastHistoryErrAt && (Date.now() - lastHistoryErrAt < 2000);
        }
        /* [95+ P3-patch F1/F2] 把当前历史记录的 hash 换掉，不新增记录：供站内
           返回按钮（单篇 → 列表）与未知 slug 归一化（→ #breaking）共用。
           同步改 lastRecordedHash，使随后 mo 触发的 scheduleHistorySync 因
           nextHash === lastRecordedHash 直接返回，不再补推一条。 */
        window.__replaceHistoryHash = function (hash) {
          /* R2-O112: replaced entry keeps its own return-source fields;
             leaving a #brk- entry for the list clears brkFromList.
             R2-O240: explicit replaces always attempt (return button /
             normalisation are user-visible, low-frequency); only the
             state commit waits for success. */
          if (!currentEntryId) { currentEntryId = newEntryId(); }
          var st = { viewHash: hash, entryId: currentEntryId };
          if (hash.indexOf('#brk-') === 0) { st.brkFromList = !!brkPrevIsList; }
          if (typeof window.__getIssueOrigin === 'function') { st.issueOrigin = window.__getIssueOrigin(); }
          try {
            window.history.replaceState(st, '', hash);
            lastRecordedHash = hash;
            if (hash.indexOf('#brk-') !== 0) { brkPrevIsList = false; }
            lastHistoryErrAt = 0;
          } catch (e) { lastHistoryErrAt = Date.now(); }
        };

        function scheduleHistorySync() {
          if (suppressHistory) return;
          if (pushTimer) clearTimeout(pushTimer);
          pushTimer = setTimeout(function () {
            pushTimer = null;
            if (suppressHistory) return;
            var nextHash = getCurrentCanonicalHash();
            if (nextHash === lastRecordedHash) return;
            if (anchorOwnerHash(lastRecordedHash) === nextHash &&
                window.location.hash === lastRecordedHash) return;
            if (historyWriteCooling()) return; /* R2-O240: no MO storm */
            var prevHash = lastRecordedHash;
            if (window.location.hash === nextHash) {
              lastRecordedHash = nextHash; /* already there: nothing to write */
              return;
            }
            /* R2-O112/O114: bind return sources to this history entry,
               not to globals a later visit can overwrite. */
            var nid = newEntryId();
            var st = { viewHash: nextHash, entryId: nid };
            var nextBrkPrevIsList = brkPrevIsList;
            if (nextHash.indexOf('#brk-') === 0) {
              nextBrkPrevIsList = (prevHash === '#breaking');
              st.brkFromList = nextBrkPrevIsList;
            }
            if (typeof window.__getIssueOrigin === 'function') { st.issueOrigin = window.__getIssueOrigin(); }
            try {
              window.history.pushState(st, '', nextHash);
              currentEntryId = nid;
              /* R2-O240: commit only after the write succeeds. */
              lastRecordedHash = nextHash;
              brkPrevIsList = nextBrkPrevIsList;
              lastHistoryErrAt = 0;
            } catch (e) { lastHistoryErrAt = Date.now(); }
          }, 0);
        }

        /* [95+ L2] 异步路由：期面板按需加载，路由须 await ensurePanel 完成再改 hidden；
           单调 routeToken 让被超车的导航在每个 await 后自行中止；suppressHistory
           只由最新一次导航在 finish() 里清除（旧的 60ms 固定窗口太短，异步加载必超时）。
           固定延时补涂（80/40ms）改成切换完成后的确定性一次＋requestAnimationFrame 后一次。 */
        var routeToken = 0;
        /* R2-O008: user navigation (via window.__userNav in the nav
           funnels) cancels an in-flight deep-link route and releases
           history suppression so the user's own switch is recorded.
           pushTimer is left alone: a pending sync firing after this
           records the user's current view, which is what we want. */
        window.__invalidateRoute = function () {
          routeToken++;
          suppressHistory = false;
          window.__pendingEntryScroll = null;
        };
        /* Route-synthesised clicks run under __routeDriving so the nav
           funnels do not invalidate the route driving them. */
        function drive(fn) {
          var prev = window.__routeDriving;
          window.__routeDriving = true;
          try { return fn(); } finally { window.__routeDriving = prev; }
        }
        function applyRouteHash(rawHash, isInitial) {
          var token = ++routeToken;
          var h = (rawHash || '').trim();
          var id = h.replace(/^#/, '');
          suppressHistory = true;
          function isStale() { return token !== routeToken; }
          function finish() {
            if (isStale()) return;
            lastRecordedHash = getCurrentCanonicalHash();
            suppressHistory = false;
          }
          function showLatest() {
            var vp = getVisiblePanel();
            if (!vp || vp.id !== 'view-latest') {
              var tl = document.getElementById('tab-latest');
              if (tl) drive(function () { tl.click(); });
            }
          }
          function openDate(ds) {
            /* R2-O114: restore this entry's origin (direct links and
               address-bar edits have no matching state -> archive). */
            if (typeof window.__restoreIssueOrigin === 'function') {
              var ost = window.history.state;
              window.__restoreIssueOrigin(ost && ost.viewHash === '#' + ds ? ost.issueOrigin : 'archive');
            }
            var archBtn = document.querySelector('.arch-item[data-open-date="' + ds + '"]');
            if (archBtn) { drive(function () { archBtn.click(); }); return true; }
            return false;
          }
          function scrollToEl(el) {
            el.scrollIntoView({ behavior: 'instant', block: 'start' });
            updateScroll();
            if (typeof window.syncSecnavSpy === 'function') window.syncSecnavSpy();
          }
          /* 目标 section 不在 DOM 里时，从 dMMDD- 前缀反推归档日期并加载该期面板。
             明确区分三种结果：missing=锚点确实不存在，可静默清理；
             unavailable=归档条目存在但暂时加载失败，必须保留原锚点供重试；
             loaded=该期面板已加载，再由调用方确认 section 是否存在。 */
          function revealCollTarget(el) {
            if (!el) return;
            if (el.closest) {
              if (el.id === 'anime-industry-section' || el.closest('#anime-industry-section')) {
                if (typeof window.setAnimeSubpanel === 'function') {
                  window.setAnimeSubpanel('industry', { noScroll: true });
                }
              } else if (el.id === 'anime-picks-section' || el.closest('#anime-picks-section')) {
                if (typeof window.setAnimeSubpanel === 'function') {
                  window.setAnimeSubpanel('picks', { noScroll: true });
                }
              }
            }
            if (!el.hidden) return;
            var m = el.id.match(/^coll-([a-z]+)-/);
            var more = m ? document.getElementById('coll-more-' + m[1]) : null;
            if (more && more.getAttribute('aria-expanded') !== 'true') { more.click(); }
            if (el.hidden) { el.hidden = false; }
          }
          function ensureOwnerPanel(secId) {
            /* R2-O009 dual-format: new dYYYYMMDD- anchors match the exact
               date; legacy dMMDD- anchors always mean the 2026 issue, so
               they can never collide with a future year's same MMDD. */
            var dsExact = null;
            var mNew = secId.match(/^d(\d{4})(\d{2})(\d{2})-/);
            var mOld = mNew ? null : secId.match(/^d(\d{2})(\d{2})-/);
            if (mNew) { dsExact = mNew[1] + '-' + mNew[2] + '-' + mNew[3]; }
            else if (mOld) { dsExact = '2026-' + mOld[1] + '-' + mOld[2]; }
            else {
              /* D037-19: collection/anime/agent anchors cold-start */
              var collTab = (/^coll-anime-/.test(secId) || /^anime-(?:picks|industry)-section$/.test(secId) || /^industry-item-/.test(secId)) ? 'tab-anime'
                : /^coll-agent-/.test(secId) ? 'tab-agent'
                : /^coll-/.test(secId) ? 'tab-collections' : null;
              if (!collTab) return Promise.resolve({ status: 'missing' });
              var ctb = document.getElementById(collTab);
              if (ctb) drive(function () { ctb.click(); });
              if (typeof window.__loadCollections === 'function') { window.__loadCollections(); }
              var myToken = routeToken;
              return new Promise(function (resolve) {
                var start = Date.now();
                (function poll() {
                  if (routeToken !== myToken) { resolve({ status: 'stale' }); return; }
                  var el = document.getElementById(secId);
                  if (el) {
                    revealCollTarget(el);
                    resolve({ status: 'loaded' }); return;
                  }
                  if (window.__collState === 'loaded') { resolve({ status: 'missing' }); return; }
                  if (window.__collState === 'failed') { resolve({ status: 'unavailable' }); return; }
                  if (Date.now() - start > 16000) { resolve({ status: 'unavailable' }); return; }
                  window.requestAnimationFrame(poll);
                })();
              });
            }
            var item = document.querySelector('.arch-item[data-open-date="' + dsExact + '"]');
            if (!item) return Promise.resolve({ status: 'missing' });
            var ds = item.getAttribute('data-open-date');
            if (typeof window.__ensureIssuePanel !== 'function') {
              return Promise.resolve({ status: 'unavailable', date: ds });
            }
            return Promise.resolve(window.__ensureIssuePanel(ds)).then(function (panel) {
              return panel ? { status: 'loaded', date: ds } : { status: 'unavailable', date: ds };
            }).catch(function () { return { status: 'unavailable', date: ds }; });
          }
          function routeToSection(targetEl) {
            revealCollTarget(targetEl);
            var ownerPanel = targetEl.closest ? targetEl.closest('[role="tabpanel"]') : null;
            if (ownerPanel && ownerPanel.hidden) {
              /* R2-O237: bind the skip to the current nav epoch. Route-
                 driven switches are __userNav-exempt, so the epoch is
                 unchanged when their settleScroll consumes it; any real
                 user navigation bumps the epoch and the stale skip can
                 no longer eat that switch's scroll restore. */
              var skipFlag = {
                active: true,
                epoch: (typeof window.__getNavEpoch === 'function')
                  ? window.__getNavEpoch() : undefined
              };
              window.__skipNextSettleScroll = skipFlag;
              var clearSkip = function () {
                if (window.__skipNextSettleScroll === skipFlag) {
                  window.__skipNextSettleScroll = false;
                }
              };
              var dm = ownerPanel.id.match(/^view-(\d{4}-\d{2}-\d{2})$/);
              if (dm) {
                if (typeof window.__showIssue === 'function') {
                  var showP = drive(function () { return window.__showIssue(dm[1]); });
                  Promise.resolve(showP).then(function (panel) {
                    if (isStale()) return;
                    /* Only scroll when the switch actually landed
                       (panel visible); on failure the load-status bar
                       already explains, scrolling a hidden panel is
                       the old O-564 inconsistency. */
                    if (!panel || ownerPanel.hidden) { clearSkip(); finish(); return; } /* R2-O237 */
                    var pend1 = window.__pendingEntryScroll;
                    if (pend1 && typeof pend1.y === 'number') { window.__pendingEntryScroll = null; window.scrollTo({top:pend1.y,left:0,behavior:'instant'}); } else { scrollToEl(targetEl); }
                    finish();
                  });
                  return;
                }
                if (!openDate(dm[1])) { clearSkip(); finish(); return; } /* R2-O237 */
              } else if (ownerPanel.id === 'view-latest') {
                var tl3 = document.getElementById('tab-latest');
                if (tl3) drive(function () { tl3.click(); });
              } else {
                var pSlug = ownerPanel.id.replace(/^view-/, '');
                if (TAB_HASH_MAP[pSlug]) {
                  var tb2 = document.getElementById(TAB_HASH_MAP[pSlug]);
                  if (tb2) drive(function () { tb2.click(); });
                }
              }
            }
            /* 确定性一次重绘：切换完成后＋一帧后各涂一次，替代固定 80/40ms 延时。 */
            window.requestAnimationFrame(function () {
              if (isStale()) return;
              if (ownerPanel && ownerPanel.hidden) {
                /* R2-O237: cold-load extra panels may still be loading;
                   only clear when no async switch is in flight to
                   consume the skip later (breaking/about settle on
                   arrival). Other owners settle synchronously above,
                   so a still-hidden panel means the switch failed. */
                var opId = ownerPanel.id;
                if (opId !== 'view-breaking' && opId !== 'view-about' &&
                    !/^view-\d{4}-\d{2}-\d{2}$/.test(opId)) { clearSkip(); }
                finish(); return;
              }
              var pend2 = window.__pendingEntryScroll;
              if (pend2 && typeof pend2.y === 'number') { window.__pendingEntryScroll = null; window.scrollTo({top:pend2.y,left:0,behavior:'instant'}); } else { scrollToEl(targetEl); }
              finish();
            });
          }
          var skipBeforeRoute = window.__skipNextSettleScroll;
          try {
            if (!id || id === 'latest') {
              showLatest();
              /* R2-O114: restore after the tab click (which resets the
                 origin), so this entry's own origin wins. */
              if (typeof window.__restoreIssueOrigin === 'function') {
                var lst = window.history.state;
                window.__restoreIssueOrigin(lst && lst.viewHash === '#latest' ? lst.issueOrigin : 'archive');
              }
              finish();
            } else if (/^tutorial$/i.test(id)) {
              window.location.replace('tutorial-antigravity.html');
              return;
            } else if (TAB_HASH_MAP[id]) {
              var tb = document.getElementById(TAB_HASH_MAP[id]);
              if (tb) drive(function () { tb.click(); });
              /* [95+ P3-I2] finish() 须等切换完成：I1 的 showMine 先 await 同一个
                 ensureExtra 请求才取消隐藏面板；路由这里 await 同一 in-flight
                 Promise（本回调注册在 showMine 的 await 续后），故 finish() 时
                 面板已可见，getCurrentCanonicalHash() 读到新视图而非旧视图。
                 选设计 §3.2 的 (a) 的等价实现——路由直接 await loader 而非依赖
                 tab 处理返回值：part-17 的 click 监听不返回 Promise（且 part-17
                 归 I1，I2 不动它）。失败时停在旧视图（I1 的 showMine 已出失败
                 条＋重试），这里只 finish()，不重复出失败条、不清重试按钮。 */
              if ((id === 'breaking' || id === 'about') && typeof window.__ensureExtraPanel === 'function') {
                Promise.resolve(window.__ensureExtraPanel(id)).then(function () {
                  if (isStale()) return;
                  finish();
                }).catch(function () { if (!isStale()) finish(); });
              } else {
                finish();
              }
            } else if (/^\d{4}-\d{2}-\d{2}$/.test(id)) {
              if (typeof window.__ensureIssuePanel === 'function') {
                Promise.resolve(window.__ensureIssuePanel(id)).then(function (panel) {
                  if (isStale()) return;
                  if (!panel) {
                    /* 已知日期（归档有此条）但取文件失败：留原视图，状态条给重试，
                       不静默跳最新；未知日期（归档无此条）：沿用旧行为回最新。 */
                    if (document.querySelector('.arch-item[data-open-date="' + id + '"]')) {
                      if (typeof window.__showLoadStatus === 'function') {
                        window.__showLoadStatus('error', '加载失败：' + id + ' 的简报无法加载，请重试。', id);
                      }
                      finish(); return;
                    }
                    showLatest();
                    /* R2-O236: normalise the invalid date out of the
                       address bar (unknown-slug precedent), or finish()
                       records #latest and no later sync ever fixes it. */
                    if (typeof window.__replaceHistoryHash === 'function') {
                      window.__replaceHistoryHash('#latest');
                    }
                    if (typeof window.__showLoadStatus === 'function') {
                      window.__showLoadStatus('error', '未找到 ' + id + ' 的简报，已回到最新一期。'); /* O-565 */
                    }
                    finish(); return;
                  }
                  openDate(id);
                  finish();
                }).catch(function () {
                  if (isStale()) return;
                  /* R2-O236: known date load failure keeps its hash for
                     refresh/retry (mirrors the panel-null branch);
                     unknown date falls back to latest + normalise. */
                  if (document.querySelector('.arch-item[data-open-date="' + id + '"]')) {
                    if (typeof window.__showLoadStatus === 'function') {
                      window.__showLoadStatus('error', '加载失败：' + id + ' 的简报无法加载，请重试。', id);
                    }
                    finish(); return;
                  }
                  showLatest();
                  if (typeof window.__replaceHistoryHash === 'function') {
                    window.__replaceHistoryHash('#latest');
                  }
                  if (typeof window.__showLoadStatus === 'function') {
                    window.__showLoadStatus('error', '未找到 ' + id + ' 的简报，已回到最新一期。'); /* O-565 */
                  }
                  finish();
                });
              } else if (!openDate(id)) {
                showLatest();
                if (typeof window.__replaceHistoryHash === 'function') {
                  window.__replaceHistoryHash('#latest'); /* R2-O236 */
                }
                finish();
              } else {
                finish();
              }
            } else if (/^brk-[a-z0-9-]+$/i.test(id)) {
              /* [95+ P3-patch F1] 路由打开的单篇不满足“前一条是列表”：直达与地址栏
                 改 hash 时新记录的 history.state 为 null；只有 popstate 回到旧单
                 篇时 state.viewHash 与路由 id 一致，才保留站内点行时记下的标志位。 */
              /* R2-O112: read the flag from this entry's own state;
                 legacy/direct entries without it count as not-from-list. */
              brkPrevIsList = !!(window.history.state && window.history.state.viewHash === '#' + id && window.history.state.brkFromList);
              var tBrk = document.getElementById('tab-breaking');
              if (tBrk) drive(function () { tBrk.click(); });
              if (typeof window.__ensureExtraPanel === 'function') {
                /* [95+ P3-I2] 点行须等号外面板加载完成：与 tab 点击的 showMine
                   await 的是同一个 in-flight ensureExtra 请求；本回调注册在后，
                   故查行时面板已在 DOM 里且已可见。加载失败 → 不点行、不切视图，
                   出失败条并 finish()（停在旧视图）；行不存在（未知 slug）→ 停在
                   列表并 finish()（与拆分前行不存在时的行为一致）。
                   重试回调依赖 I1 把 showLoadStatus 第三个参数泛化为可传函数
                   （设计 §4）；若 I1 的签名不是这个形式，合并时改这一处传参。 */
                Promise.resolve(window.__ensureExtraPanel('breaking')).then(function (panel) {
                  if (isStale()) return;
                  if (!panel) {
                    if (typeof window.__showLoadStatus === 'function') {
                      window.__showLoadStatus('error', '加载失败：号外急笺无法加载，请重试。', function () { applyRouteHash('#' + id, false); });
                    }
                    finish(); return;
                  }
                  var brkRow = document.querySelector('#breaking-list .brk-row[data-brk-open="' + id + '"]');
                  if (brkRow) drive(function () { brkRow.click(); });
                  else if (typeof window.__replaceHistoryHash === 'function') {
                    /* [95+ P3-patch F2] 未知 slug：行不存在时停在列表（行为不变），
                       但把 hash 归一化为 #breaking；用替换不新增记录，避免再多
                       推一条。finish() 随后把 lastRecordedHash 记为 #breaking。 */
                    window.__replaceHistoryHash('#breaking');
                    if (typeof window.__showLoadStatus === 'function') {
                      window.__showLoadStatus('error', '未找到这则号外，已回到号外列表。'); /* O-566 */
                    }
                  }
                  finish();
                }).catch(function () { if (!isStale()) finish(); });
              } else {
                var brkRow0 = document.querySelector('#breaking-list .brk-row[data-brk-open="' + id + '"]');
                if (brkRow0) drive(function () { brkRow0.click(); });
                finish();
              }
            } else if (/^tut-(?:[abc]|sec-[abc]-\d+)$/i.test(id)) {
              window.location.replace('tutorial-antigravity.html#' + encodeURIComponent(id));
              return;
            } else {
              var targetEl = document.getElementById(id);
              if (targetEl) {
                routeToSection(targetEl);
              } else {
                ensureOwnerPanel(id).then(function (result) {
                  if (isStale()) return;
                  if (!result || result.status === 'missing') {
                    history.replaceState(window.history.state,'',location.pathname+location.search); lastRecordedHash = getCurrentCanonicalHash(); /* 旧锚点静默清理 */
                    finish(); return;
                  }
                  if (result.status === 'unavailable') {
                    /* 有效锚点暂时加载失败：保留 hash，状态条提供原地重试。 */
                    if (typeof window.__showLoadStatus === 'function') {
                      window.__showLoadStatus('error', result.date ? ('加载失败：' + result.date + ' 的简报无法加载，请重试。') : '目标内容加载失败，链接已保留，请重试。', function () {
                        applyRouteHash('#' + id, false);
                      });
                    }
                    finish(); return;
                  }
                  var el2 = document.getElementById(id);
                  if (el2) { routeToSection(el2); }
                  else {
                    history.replaceState(window.history.state,'',location.pathname+location.search); lastRecordedHash = getCurrentCanonicalHash(); /* 旧锚点静默清理 */
                    finish();
                  }
                });
              }
            }
          } catch (e) {
            /* R2-O237: clear only a skip this route set before throwing;
               an older pending skip is epoch-guarded at consumption. */
            if (window.__skipNextSettleScroll !== skipBeforeRoute) {
              window.__skipNextSettleScroll = false;
            }
            finish();
          }
        }
        window.applyRouteHash = applyRouteHash;

        var ticking = false;
        var railEndTimer = null;
        window.addEventListener('scroll', function () {
          if (!ticking) {
            ticking = true;
            window.requestAnimationFrame(function () { ticking = false; updateScroll(); saveEntryScroll(); });
          }
          /* Scroll-end re-check (batch 1, 2026-12-01, D12): a smooth
             anchor jump's last frame can move a section across the
             120px line after the final scroll event, leaving the rail
             highlight one section behind; one re-evaluation once the
             page has been still ~160ms keeps the resting highlight
             exact (mirrors the section-nav spy's endTimer). */
          if (railEndTimer) { clearTimeout(railEndTimer); }
          railEndTimer = setTimeout(function () { railEndTimer = null; updateScroll(); }, 160);
        }, { passive: true });

        var mo = new MutationObserver(function () {
          rebuildMintRail();
          if (typeof window.syncSecnavSpy === 'function') window.syncSecnavSpy();
          scheduleHistorySync();
        });
        /* JS-generated views (collections / weekly / anime / agent) build
           their content after the tab switch; re-run the rail build when
           a panel gains children, debounced. */
        var railChildTimer = null;
        var moChild = new MutationObserver(function (recs) {
          /* R2-O151: hidden-panel churn (hydration, preload) must
             not rebuild the visible panel's rail; when that panel
             is shown, mo's hidden-attribute branch rebuilds once. */
          var visibleChange = false;
          for (var ri = 0; ri < recs.length; ri++) {
            var t = recs[ri].target;
            var owner = t && t.closest ? t.closest('[role="tabpanel"]') : null;
            if (owner && !owner.hidden) { visibleChange = true; break; }
          }
          if (!visibleChange) { return; }
          if (railChildTimer) { clearTimeout(railChildTimer); }
          railChildTimer = setTimeout(function () { railChildTimer = null; rebuildMintRail(); }, 120);
        });
        /* R2-O285: MutationObserver 无 unobserve——mo/moChild 各维护
           被观察集，注销时删目标后 disconnect 再重新 observe 剩余。 */
        var moTargets = new Set();
        var moChildTargets = new Set();
        function moWatch(t) {
          if (!t) { return; }
          moTargets.add(t);
          mo.observe(t, { attributes: true, attributeFilter: ['hidden'] });
        }
        function moChildWatch(t) {
          if (!t) { return; }
          moChildTargets.add(t);
          moChild.observe(t, { childList: true, subtree: true });
        }
        var railPanels = wrap.querySelectorAll(':scope > [role="tabpanel"]');
        for (var ci = 0; ci < railPanels.length; ci++) { moChildWatch(railPanels[ci]); }
        var panels = wrap.querySelectorAll(':scope > [role="tabpanel"]');
        for (var i = 0; i < panels.length; i++) { moWatch(panels[i]); }
        var tutBodies = document.querySelectorAll('.tut-body');
        for (var ti = 0; ti < tutBodies.length; ti++) { moWatch(tutBodies[ti]); }
        /* [95+ P3-I1] 号外观察补注册：首屏解析时调一次（与旧内联块同款）；
           hydrateExtra('breaking') 在懒加载面板就位后复用同一函数。
           mo 管 #breaking-detail 与各 .brk-item 的 hidden 变化（rail 重建＋
           spy 同步＋history 同步 #breaking ↔ #brk-<id>）。 */
        window.__part21ObserveBreaking = function (panel) {
          if (!panel || !panel.querySelector) { return; }
          var brkDetail = panel.querySelector('#breaking-detail');
          if (brkDetail) {
            moWatch(brkDetail);
            var brkArticles = brkDetail.querySelectorAll('.brk-item');
            for (var b = 0; b < brkArticles.length; b++) { moWatch(brkArticles[b]); }
          }
        };
        window.__part21ObserveBreaking(document);
        /* [95+ L2] observer 补注册：ensurePanel 水合新加载的期面板时复用；
           mo 管 hidden 变化（rail 重建＋spy 同步＋history 同步），
           moChild 管面板内子节点变化（合集等 JS 生成内容，防抖重建 rail）。 */
        window.__part21ObservePanel = function (panel) {
          moWatch(panel);
          moChildWatch(panel);
        };
        window.__part21UnobservePanel = function (panel) {
          if (!panel) { return; }
          var changed = moTargets.delete(panel);
          if (panel.querySelectorAll) {
            var watched = panel.querySelectorAll('#breaking-detail, .brk-item, .tut-body');
            for (var wi = 0; wi < watched.length; wi++) {
              if (moTargets.delete(watched[wi])) { changed = true; }
            }
          }
          if (changed) {
            mo.disconnect();
            moTargets.forEach(function (t) {
              mo.observe(t, { attributes: true, attributeFilter: ['hidden'] });
            });
          }
          if (moChildTargets.delete(panel)) {
            moChild.disconnect();
            moChildTargets.forEach(function (t) {
              moChild.observe(t, { childList: true, subtree: true });
            });
          }
          if (panel.contains && activeSecs.some(function (sec) {
            return sec && panel.contains(sec);
          })) { clearRail(); }
        };

        reorderAllIssues();
        if (typeof window.refreshSecnavSpy === 'function') window.refreshSecnavSpy();
        enhanceScannability(document);
        injectReaderHints(document);
        enhanceArchive();
        renderMoonPlates(document);
        initTabsStrip();
        rebuildMintRail();

        lastRecordedHash = getCurrentCanonicalHash();
        if (window.location.hash && window.location.hash !== '#') {
          if (!(window.history.state && window.history.state.entryId)) {
            currentEntryId = newEntryId();
            try { window.history.replaceState({ viewHash: window.location.hash, entryId: currentEntryId }, '', window.location.hash); } catch (e) {}
          } else { currentEntryId = window.history.state.entryId; }
          applyRouteHash(window.location.hash, true);
        } else if (!window.location.hash) {
          /* [95+ P3-patch F1] 入口无 hash 时把首条记录归一化为 #latest：否则“后退
             两级回最新”会落在空 hash '' 而非设计 §3.2 要求的 #latest。
             replaceState 不新增记录、不触发 popstate/hashchange。 */
          if (!currentEntryId) { currentEntryId = newEntryId(); }
          try { window.history.replaceState({ viewHash: '#latest', entryId: currentEntryId }, '', '#latest'); } catch (e) {}
        }
        /* R2-O113: one history traversal fires both popstate and
           hashchange; merge the companion hashchange (same hash within
           50ms of the popstate). Address-bar edits fire hashchange only
           and still route; genuine repeat navigation passes through an
           intermediate hash or a later window, so it is never swallowed. */
        var pendingPopHash = null;
        var pendingPopEntryId = null;
        function ensureEntryId() {
          if (!(window.history.state && window.history.state.entryId)) {
            currentEntryId = newEntryId();
            try { window.history.replaceState({ viewHash: window.location.hash, entryId: currentEntryId }, '', window.location.hash || '#latest'); } catch (e) {}
          } else { currentEntryId = window.history.state.entryId; }
        }
        window.addEventListener('popstate', function () {
          saveEntryScroll();
          ensureEntryId();
          var pst = window.history.state || {};
          currentEntryId = pst.entryId || null;
          var saved = currentEntryId ? window.__entryScroll[currentEntryId] : null;
          window.__pendingEntryScroll = saved || null;
          pendingPopHash = window.location.hash;
          pendingPopEntryId = currentEntryId;
          applyRouteHash(window.location.hash, false);
        });
        window.addEventListener('hashchange', function () {
          ensureEntryId();
          if (pendingPopHash !== null && window.location.hash === pendingPopHash &&
              pendingPopEntryId && pendingPopEntryId === currentEntryId) {
            pendingPopHash = null; pendingPopEntryId = null;
            return;
          }
          pendingPopHash = null; pendingPopEntryId = null;
          /* D037-24: native hash navigation entry gets its own id */
          if (!(window.history.state && window.history.state.entryId)) {
            currentEntryId = newEntryId();
            try { window.history.replaceState({ viewHash: window.location.hash, entryId: currentEntryId }, '', window.location.hash); } catch (e) {}
          } else { currentEntryId = window.history.state.entryId; }
          applyRouteHash(window.location.hash, false);
        });

        window.__mintShell = { rebuild: rebuildMintRail, update: updateScroll };
      })();
