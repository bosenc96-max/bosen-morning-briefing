      /* Cross-reference links 2026-11-09b (additive): turns plain-text
         「详见“某节”第 X 条」 references inside each issue into real
         links to that section of the same issue (or, for 「详见昨日
         简报」/「详见 11 月 X 日那期」, a link that opens that issue).
         [95+ fix G46/G47] 另覆盖两种无「详见」前缀的写法：「见昨日简报」
         （010 期）与「11 月 12 日那期」（013 期）。
         注意：日期触发特意只写 013 期的「11 月 12 日那期」——同形
         「11 月 X 日那期」在 006（11 月 8 日）、014（11 月 13 日）也
         出现，且 030 有两处「11月24日那期」指发改委周报而非简报；
         放宽成通用「11 月 X 日那期」会多出 4 处链接（含 2 处错链），
         与本次“全站只增加这两处”的验收不符。如需扩到 006/014，
         把下面 RE 里的 12 改成 \d+ 即可。 */
      (function () {
        /* O-672/O-675: 034+ 18-column order; old 23 kept for 001-032 panels. */
        var KEYBYNO18 = ['weather', 'news', 'headlines', 'events', 'finance', 'sports',
          'gossip', 'astro', 'wellness', 'meal', 'english', 'quote', 'reading', 'ai',
          'astronomy', 'song', 'anime', 'flashnews'];
        var KEYBYNO = ['weather', 'news', 'headlines', 'highlights', 'events',
          'finance', 'sports', 'gossip', 'astro', 'tarot', 'history',
          'wellness', 'meal', 'english', 'quote', 'poem', 'reading', 'ai', 'astronomy', 'campus', 'song', 'anime', 'flashnews'];
        /* R2-O271 ride-along: 019-032 panels carry a 24th 'agent'
           section after 'ai'; numeric references from section 19 on
           were off by one against the 23-entry table. 001-018 keep
           the 23-entry table (no agent section). Maintenance note:
           if the column structure changes again (merged columns or
           tarot returns), update the is18 test below and KEYBYNO18
           in the same wave. */
        var KEYBYNO24 = ['weather', 'news', 'headlines', 'highlights', 'events',
          'finance', 'sports', 'gossip', 'astro', 'tarot', 'history',
          'wellness', 'meal', 'english', 'quote', 'poem', 'reading', 'ai', 'agent', 'astronomy', 'campus', 'song', 'anime', 'flashnews'];
        var DIG = { '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9 };
        function cnNum(t) { /* O-674: 二十一..二十九 etc. */
          var i = t.indexOf('十');
          if (i === -1) { return DIG[t] || 0; }
          var tens = i === 0 ? 1 : (DIG[t.charAt(i - 1)] || 0);
          var ones = i === t.length - 1 ? 0 : (DIG[t.charAt(i + 1)] || 0);
          return tens * 10 + ones;
        }
        function keyFor(text, box) {
          if (/娱乐圈八卦/.test(text)) { return 'gossip'; }
          if (/体育速递/.test(text)) { return 'sports'; }
          if (/金融市场/.test(text)) { return 'finance'; }
          if (/今日要闻/.test(text)) { return 'headlines'; }
          if (/今日看点/.test(text)) { return 'highlights'; }
          if (/新闻速览/.test(text)) { return 'headlines'; }
          if (/今日活动预告/.test(text)) { return 'events'; }
          if (/五城近期新闻|五城新闻|卡尔加里新闻/.test(text)) { return 'news'; }
          if (/全球 AI 热点资讯/.test(text)) { return 'highlights'; }
          if (/民生/.test(text)) { return 'news'; }
          /* O-673 new column names */
          if (/文娱动态/.test(text)) { return 'gossip'; }
          if (/星象与占卜|月相与当日一卦/.test(text)) { return 'astro'; }
          if (/要闻与热议/.test(text)) { return 'headlines'; }
          if (/活动与日历/.test(text)) { return 'events'; }
          if (/健身减脂餐/.test(text)) { return 'meal'; }
          if (/金句|一诗/.test(text)) { return 'quote'; }
          if (/AI|Agent/.test(text)) { return 'ai'; }
          if (/天文知识/.test(text)) { return 'astronomy'; }
          if (/番讯与业界|业界纪事|新番小讯|新番快讯/.test(text)) { return 'flashnews'; }
          if (/一漫/.test(text)) { return 'anime'; }
          if (/耳畔晨曲|一曲/.test(text)) { return 'song'; }
          var m = text.match(/第([一二三四五六七八九十]+)节/);
          if (m) {
            var n = cnNum(m[1]);
            var is18 = box && box.querySelector('section.blk[id$="-flashnews"]') && !box.querySelector('section.blk[id$="-tarot"]');
            var hasAgent = box && box.querySelector('section.blk[id$="-agent"], section.blk[id="s-agent"]');
            var table = is18 ? KEYBYNO18 : (hasAgent ? KEYBYNO24 : KEYBYNO);
            if (n >= 1 && n <= table.length) { return table[n - 1]; }
          }
          return null;
        }
        var RE = /详见[^。；，、：]{0,20}|详情见“[^”]{2,26}”[^。；，、]{0,10}|见“(今日活动预告|民生|体育速递[^”]*)”[^。；，、]{0,10}|(?:详见|见)\s*\d{1,2}\s*月\s*\d{1,2}\s*日那期|见昨日简报|11\s*月\s*12\s*日那期/g;
        function issueBox(node) {
          var b = node.parentNode;
          while (b && b !== document.body) {
            if (b.id === 'view-latest' || (b.classList && b.classList.contains('issue-panel'))) { return b; }
            b = b.parentNode;
          }
          return null;
        }
        function issueDate(box) {
          var btn = box.querySelector('.copy-link-btn[data-copy-date]');
          return btn ? btn.getAttribute('data-copy-date') : null;
        }
        function sectionId(box, key) {
          var secs = box.querySelectorAll('section.blk[id]');
          for (var i = 0; i < secs.length; i++) {
            var id = secs[i].id;
            if (id === 's-' + key || id.slice(id.length - key.length - 1) === '-' + key) { return id; }
          }
          return null;
        }
        function makeLink(text, href, gotoDate) {
          var a = document.createElement('a');
          a.className = 'xref';
          a.href = href;
          a.textContent = text;
          if (gotoDate) {
            a.setAttribute('data-goto-date', gotoDate);
            a.addEventListener('click', function (e) {
              /* R2-O273: only intercept a plain primary-button click;
                 Ctrl/Cmd/Shift/Alt or non-primary clicks keep the
                 browser's native new-tab/window behaviour on the
                 canonical #YYYY-MM-DD href. */
              if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) { return; }
              e.preventDefault();
              var item = document.querySelector('.arch-item[data-open-date="' + gotoDate + '"]');
              if (item) { item.click(); }
              else if (typeof window.__showLoadStatus === 'function') { /* O-687 */
                window.__showLoadStatus('error', '未找到 ' + gotoDate + ' 的简报。');
              }
            });
          }
          return a;
        }
        function linkify(node) {
          var text = node.nodeValue;
          RE.lastIndex = 0;
          var m, last = 0, frag = null;
          while ((m = RE.exec(text)) !== null) {
            var raw = m[0];
            var trail = '';
            var tm = raw.match(/[。）]+$/);
            if (tm) { trail = tm[0]; raw = raw.slice(0, raw.length - trail.length); }
            if (!raw) { continue; }
            var box = issueBox(node);
            if (!box) { return; }
            var link = null;
            var dm = raw.match(/(\d{1,2})\s*月\s*(\d{1,2})\s*日那期/);
            if (/昨日简报/.test(raw)) {
              var d0 = issueDate(box);
              if (d0) {
                var dt = new Date(Number(d0.slice(0, 4)), Number(d0.slice(5, 7)) - 1, Number(d0.slice(8, 10)) - 1);
                var gd = dt.getFullYear() + '-' + ('0' + (dt.getMonth() + 1)).slice(-2) + '-' + ('0' + dt.getDate()).slice(-2);
                if (document.querySelector('.arch-item[data-open-date="' + gd + '"]')) { link = makeLink(raw, '#' + gd, gd); } /* O-679 */
              }
            } else if (dm) {
              /* O-676/O-677/O-678/O-679: any month, year from this issue, real calendar + archive check. */
              var d1 = issueDate(box);
              var yr = d1 ? Number(d1.slice(0, 4)) : new Date().getFullYear();
              /* R2-O272: full month-day comparison; a same-month
                 future day also belongs to last year. Equal month-day
                 keeps this year (same-day reference, archive check
                 remains the backstop). */
              if (d1 && Number(dm[1]) * 100 + Number(dm[2]) >
                  Number(d1.slice(5, 7)) * 100 + Number(d1.slice(8, 10))) { yr -= 1; }
              var cand = new Date(yr, Number(dm[1]) - 1, Number(dm[2]));
              var gd2 = yr + '-' + ('0' + dm[1]).slice(-2) + '-' + ('0' + dm[2]).slice(-2);
              if (cand.getMonth() === Number(dm[1]) - 1 && cand.getDate() === Number(dm[2]) &&
                  document.querySelector('.arch-item[data-open-date="' + gd2 + '"]')) {
                link = makeLink(raw, '#' + gd2, gd2);
              } else { continue; }
            } else {
              var key = keyFor(raw, box);
              if (!key) { continue; }
              var id = sectionId(box, key);
              if (!id) { continue; }
              link = makeLink(raw, '#' + id, null);
            }
            if (!link) { continue; }
            if (!frag) { frag = document.createDocumentFragment(); }
            frag.appendChild(document.createTextNode(text.slice(last, m.index)));
            frag.appendChild(link);
            if (trail) { frag.appendChild(document.createTextNode(trail)); }
            last = m.index + m[0].length;
          }
          if (frag) {
            frag.appendChild(document.createTextNode(text.slice(last)));
            node.parentNode.replaceChild(frag, node);
          }
        }
        var boxes = [];
        var latest = document.getElementById('view-latest');
        if (latest) { boxes.push(latest); }
        var panels = document.querySelectorAll('.issue-panel');
        for (var p = 0; p < panels.length; p++) { boxes.push(panels[p]); }
        /* [95+ L2] 单面板 linkify：ensurePanel 水合新加载的期面板时复用同一逻辑。
           已 linkify 的文本进了 <a>，acceptNode 会拒掉，重复调用无副作用。
           生成的 data-goto-date 链接点的是 .arch-item（走 part-05 异步 showIssue）。 */
        function linkifyPanel(box) {
          var walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT, {
            acceptNode: function (n) {
              if (!/详见|详情见|见“|昨日简报|\d{1,2}\s*月\s*\d{1,2}\s*日那期/.test(n.nodeValue)) { return NodeFilter.FILTER_REJECT; }
              var el = n.parentNode;
              while (el && el !== box) {
                if (el.tagName === 'A' || el.tagName === 'SCRIPT' || el.tagName === 'BUTTON' || el.tagName === 'CODE' || el.tagName === 'PRE') /* O-689 */ { return NodeFilter.FILTER_REJECT; }
                el = el.parentNode;
              }
              return NodeFilter.FILTER_ACCEPT;
            }
          });
          var nodes = [];
          while (walker.nextNode()) { nodes.push(walker.currentNode); }
          for (var t = 0; t < nodes.length; t++) { linkify(nodes[t]); }
        }
        window.__linkifyPanel = linkifyPanel;
        for (var b = 0; b < boxes.length; b++) {
          linkifyPanel(boxes[b]);
        }
      })();
