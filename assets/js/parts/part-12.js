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
        var KEYBYNO = ['weather', 'news', 'headlines', 'highlights', 'events',
          'finance', 'sports', 'gossip', 'astro', 'tarot', 'history',
          'wellness', 'meal', 'english', 'quote', 'poem', 'reading', 'ai', 'astronomy', 'campus', 'song', 'anime', 'flashnews'];
        var DIG = { '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9 };
        function cnNum(t) {
          if (t === '十') { return 10; }
          if (t.charAt(0) === '十') { return 10 + (DIG[t.charAt(1)] || 0); }
          if (t.charAt(t.length - 1) === '十') { return (DIG[t.charAt(0)] || 0) * 10; }
          return DIG[t] || 0;
        }
        function keyFor(text) {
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
          var m = text.match(/第([一二三四五六七八九十]+)节/);
          if (m) { var n = cnNum(m[1]); if (n >= 1 && n <= 23) { return KEYBYNO[n - 1]; } }
          return null;
        }
        var RE = /详见[^。；]{0,36}|详情见“[^”]{2,26}”[^。；]{0,10}|见“(今日活动预告|民生|体育速递[^”]*)”[^。；]{0,10}|见昨日简报|11\s*月\s*12\s*日那期/g;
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
              e.preventDefault();
              var item = document.querySelector('.arch-item[data-open-date="' + gotoDate + '"]');
              if (item) { item.click(); }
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
            var dm = raw.match(/11\s*月\s*(\d+)\s*日那期/);
            if (/昨日简报/.test(raw)) {
              var d0 = issueDate(box);
              if (d0) {
                var dt = new Date(Number(d0.slice(0, 4)), Number(d0.slice(5, 7)) - 1, Number(d0.slice(8, 10)) - 1);
                var gd = dt.getFullYear() + '-' + ('0' + (dt.getMonth() + 1)).slice(-2) + '-' + ('0' + dt.getDate()).slice(-2);
                link = makeLink(raw, '#' + gd, gd);
              }
            } else if (dm) {
              var gd2 = '2026-11-' + ('0' + dm[1]).slice(-2);
              link = makeLink(raw, '#' + gd2, gd2);
            } else {
              var key = keyFor(raw);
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
              if (!/详见|详情见|见“|昨日简报|11\s*月\s*12\s*日那期/.test(n.nodeValue)) { return NodeFilter.FILTER_REJECT; }
              var el = n.parentNode;
              while (el && el !== box) {
                if (el.tagName === 'A' || el.tagName === 'SCRIPT' || el.tagName === 'BUTTON') { return NodeFilter.FILTER_REJECT; }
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
