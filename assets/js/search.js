window.__SEARCH_JS_VERSION__ = "v6-a-2636b77a";
      /* Site search 2026-11-09 (additive): fully client-side, no external
         library or index is loaded. The index is built at runtime from the
         briefing text already on this page — every issue panel (#view-latest
         plus each .issue-panel) and every section inside it — so issues the
         daily update adds later are searchable automatically with no extra
         step. Results reuse the existing navigation: clicking a result
         clicks the matching .arch-item (the same mechanism the archive and
         the date quick-jump use), then scrolls that section into view. */
      (function () {
        var input = document.getElementById('site-search-input');
        var panel = document.getElementById('site-search-panel');
        if (!input || !panel) { return; }

        function norm(s) { return (s || '').replace(/\s+/g, ' ').trim(); }

        /* ---------- build the index from the DOM ---------- */
        /* Batch 1 (2026-12-01, O1): built lazily on the first search,
           not at parse time — the collections / anime / agent rows and
           the About sections it now also indexes are rendered by
           scripts that run after this one, so an eager build would
           miss them. */
        var index = [];
        var indexBuilt = false;
        function buildIndex() {
          if (indexBuilt) { return; }
          indexBuilt = true;
        var containers = [];
        var latest = document.getElementById('view-latest');
        if (latest) { containers.push(latest); }
        var issuePanels = document.querySelectorAll('.issue-panel');
        for (var c = 0; c < issuePanels.length; c++) { containers.push(issuePanels[c]); }
        for (var i = 0; i < containers.length; i++) {
          var box = containers[i];
          var copyBtn = box.querySelector('.copy-link-btn[data-copy-date]');
          if (!copyBtn) { continue; }
          var date = copyBtn.getAttribute('data-copy-date');
          var sections = box.querySelectorAll('section.blk[id]');
          for (var j = 0; j < sections.length; j++) {
            var sec = sections[j];
            var h2 = sec.querySelector('.blk-head h2');
            var name = h2 ? norm(h2.textContent) : '';
            var text = norm(sec.textContent);
            if (!text) { continue; }
            index.push({
              type: 'issue', sortKey: date,
              date: date, name: name, id: sec.id,
              text: text, lower: text.toLowerCase()
            });
          }
        }
        /* Index all Breaking News articles (#breaking-detail .brk-item[id]) */
        var brkItems = document.querySelectorAll('#breaking-detail .brk-item[id]');
        for (var bi = 0; bi < brkItems.length; bi++) {
          var brk = brkItems[bi];
          var bh = brk.querySelector('h2, h3, .brk-title');
          var bname = bh ? norm(bh.textContent) : brk.id;
          var bdm = brk.id.match(/(\d{4}-\d{2}-\d{2})/);
          var bdate = bdm ? bdm[1] : '2026-11-01';
          var btext = norm(brk.textContent);
          if (!btext) { continue; }
          index.push({
            type: 'breaking', sortKey: bdate,
            date: '号外 · ' + bdate.slice(5), name: bname, id: brk.id,
            text: btext, lower: btext.toLowerCase()
          });
        }
        /* Index Antigravity Tutorial A / B / C sections (DOM or standalone tutorial-antigravity.html) */
        var tutVers = [
          { ver: 'a', id: 'tut-a', label: '教程 A 版' },
          { ver: 'b', id: 'tut-b', label: '教程 B 版' },
          { ver: 'c', id: 'tut-c', label: '教程 C 版' }
        ];
        var tutIndexed = false;
        var tutFetchStarted = false;
        function indexTutorialFromDoc(doc) {
          if (tutIndexed || !doc) { return 0; }
          var added = 0;
          for (var tv = 0; tv < tutVers.length; tv++) {
            var tBox = doc.getElementById ? doc.getElementById(tutVers[tv].id) : doc.querySelector('#' + tutVers[tv].id);
            if (!tBox) { continue; }
            var tHeads = tBox.querySelectorAll('h2');
            for (var th = 0; th < tHeads.length; th++) {
              var hEl = tHeads[th];
              var hId = hEl.id || ('tut-sec-' + tutVers[tv].ver + '-' + th);
              if (!hEl.id && doc === document) { hEl.id = hId; }
              var chunks = [norm(hEl.textContent)];
              var sib = hEl.nextElementSibling;
              while (sib && sib.tagName !== 'H2') {
                chunks.push(norm(sib.textContent));
                sib = sib.nextElementSibling;
              }
              var tText = chunks.join(' ').trim();
              if (!tText) { continue; }
              index.push({
                type: 'tutorial', sortKey: '0000-tut-' + tutVers[tv].ver,
                date: tutVers[tv].label, name: norm(hEl.textContent), id: hId,
                tutVer: tutVers[tv].ver, tutBoxId: tutVers[tv].id,
                text: tText, lower: tText.toLowerCase()
              });
              added++;
            }
          }
          if (added > 0) { tutIndexed = true; }
          return added;
        }
        function loadExternalTutorialIndex() {
          if (tutIndexed || tutFetchStarted) { return; }
          if (typeof window.fetch !== 'function' || typeof window.DOMParser !== 'function') { return; }
          if (window.location.protocol === 'file:') { return; }
          tutFetchStarted = true;
          window.fetch('./tutorial-antigravity.html')
            .then(function (res) {
              if (!res.ok) { throw new Error('HTTP ' + res.status); }
              return res.text();
            })
            .then(function (html) {
              var doc = new window.DOMParser().parseFromString(html, 'text/html');
              if (indexTutorialFromDoc(doc) > 0 && input.value.trim()) {
                runSearch();
              }
            })
            .catch(function () {});
        }
        if (indexTutorialFromDoc(document) === 0) {
          loadExternalTutorialIndex();
        }
        /* Batch 1 (2026-12-01, O1): also index the About page, the
           seven 合集 groups, the 每日一漫 tab and the Agent 合集 tab.
           These are rendered at runtime by the collections script, so
           they are only readable now (first search), not at parse time.
           Rows and cards without an id get one here so a result can
           scroll back to them; each 合集 group remembers its
           "展开其余" button so a hidden row can be revealed first. */
        var srN = 0;
        function srId(el, prefix) {
          if (!el.id) { el.id = prefix + '-' + (srN++); }
          return el.id;
        }
        var aboutBox = document.getElementById('view-about');
        if (aboutBox) {
          var aboutSecs = aboutBox.querySelectorAll('section.about, section.brief');
          for (var ab = 0; ab < aboutSecs.length; ab++) {
            var aSec = aboutSecs[ab];
            var aH = aSec.querySelector('h2');
            var aName = aH ? norm(aH.textContent) : '关于';
            var aText = norm(aSec.textContent);
            if (!aText) { continue; }
            index.push({
              type: 'about', sortKey: '0000-about-' + ab,
              date: '关于', name: aName, id: srId(aSec, 'sr-about'),
              text: aText, lower: aText.toLowerCase()
            });
          }
        }
        var collRoot = document.getElementById('coll-root');
        if (collRoot) {
          var collGroups = [];
          var curGroup2 = '', lastList = null;
          var kids = collRoot.children;
          for (var ck = 0; ck < kids.length; ck++) {
            var kEl = kids[ck];
            if (kEl.classList && kEl.classList.contains('coll-h')) {
              var gh = kEl.querySelector('h3');
              curGroup2 = gh ? norm(gh.textContent) : '';
              lastList = null;
            } else if (kEl.classList && kEl.classList.contains('coll-list')) {
              lastList = { el: kEl, group: curGroup2, more: null };
              collGroups.push(lastList);
            } else if (kEl.classList && kEl.classList.contains('coll-more-btn')) {
              if (lastList) { lastList.more = kEl; }
            }
          }
          for (var cg = 0; cg < collGroups.length; cg++) {
            var grp = collGroups[cg];
            var cRows = grp.el.querySelectorAll('.coll-item');
            for (var cr = 0; cr < cRows.length; cr++) {
              var cRow = cRows[cr];
              var cT = cRow.querySelector('.coll-title');
              var cName = cT ? norm(cT.textContent) : norm(cRow.textContent);
              var cText = norm(cRow.textContent);
              if (!cText) { continue; }
              var cEntry = {
                type: 'collection', sortKey: '0000-coll',
                date: '合集' + (grp.group ? ' · ' + grp.group : ''), name: cName, id: srId(cRow, 'sr-coll'),
                text: cText, lower: cText.toLowerCase()
              };
              if (grp.more) { cEntry.moreBtnId = srId(grp.more, 'sr-more'); }
              index.push(cEntry);
            }
          }
        }
        var animeRoot = document.getElementById('anime-root');
        if (animeRoot) {
          var aRows = animeRoot.querySelectorAll('.coll-item');
          for (var ar2 = 0; ar2 < aRows.length; ar2++) {
            var aRow = aRows[ar2];
            var aT = aRow.querySelector('.coll-title');
            var aName2 = aT ? norm(aT.textContent) : norm(aRow.textContent);
            var aText2 = norm(aRow.textContent);
            if (!aText2) { continue; }
            index.push({
              type: 'anime', sortKey: '0000-anime',
              date: '每日一漫', name: aName2, id: srId(aRow, 'sr-anime'),
              text: aText2, lower: aText2.toLowerCase()
            });
          }
        }
        var agentRoot = document.getElementById('agent-root');
        if (agentRoot) {
          var gRows = agentRoot.querySelectorAll('.coll-item');
          for (var gr2 = 0; gr2 < gRows.length; gr2++) {
            var gRow = gRows[gr2];
            var gT = gRow.querySelector('.coll-title');
            var gName = gT ? norm(gT.textContent) : norm(gRow.textContent);
            var gText = norm(gRow.textContent);
            if (!gText) { continue; }
            index.push({
              type: 'agent', sortKey: '0000-agent',
              date: 'Agent 合集', name: gName, id: srId(gRow, 'sr-agent'),
              text: gText, lower: gText.toLowerCase()
            });
          }
        }
        /* newest issue/breaking first, then tutorial sections */
        index.sort(function (a, b) {
          if (a.sortKey === b.sortKey) { return 0; }
          return a.sortKey < b.sortKey ? 1 : -1;
        });
        }

        function esc(s) {
          return s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
            .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
        }

        /* snippet: the text around the first hit, keyword wrapped in <mark> */
        /* 包一补审 B1-04：摘要高亮与匹配口径统一——匹配是按分词（全部
           关键词分别存在），旧版摘要却按整串查询高亮，两个不连续的词
           会标错一段。现在按每个分词分别标出（重叠取最长者）。 */
        /* 包一至包三补审 R03（B1-04）：摘要与正文共用同一套重叠区间合并口径——
           收集全部命中区间，按起点升序、同起点长度降序排，重叠的合并成一个
           区间。查询 "abc bcd" 在 "abcd" 上两边都标成一个完整的 "abcd"。 */
        function mergeTokSpans(spans) {
          spans.sort(function (a, b) { return a[0] - b[0] || (b[1] - b[0]) - (a[1] - a[0]); });
          var merged = [];
          for (var si = 0; si < spans.length; si++) {
            var sp = spans[si];
            if (merged.length && sp[0] < merged[merged.length - 1][1]) {
              if (sp[1] > merged[merged.length - 1][1]) { merged[merged.length - 1][1] = sp[1]; }
              continue;
            }
            merged.push(sp);
          }
          return merged;
        }
        function snippetHtml(entry, toks, pos) {
          var firstLen = toks.length ? toks[0].length : 0;
          var start = Math.max(0, pos - 26);
          var end = Math.min(entry.text.length, pos + firstLen + 46);
          var win = entry.text.slice(start, end);
          var lowerWin = win.toLowerCase();
          var spans = [];
          for (var t = 0; t < toks.length; t++) {
            var tk = toks[t];
            if (!tk) { continue; }
            var from = 0, ix;
            while ((ix = lowerWin.indexOf(tk, from)) !== -1) {
              spans.push([ix, ix + tk.length]);
              from = ix + tk.length;
            }
          }
          var merged = mergeTokSpans(spans);
          var html = '', last = 0;
          for (var mi = 0; mi < merged.length; mi++) {
            html += esc(win.slice(last, merged[mi][0])) + '<mark>' + esc(win.slice(merged[mi][0], merged[mi][1])) + '</mark>';
            last = merged[mi][1];
          }
          html += esc(win.slice(last));
          return (start > 0 ? '…' : '') + html + (end < entry.text.length ? '…' : '');
        }

        function hidePanel() { panel.hidden = true; panel.innerHTML = ''; }

        /* ---------- in-page highlights ---------- */
        /* The query whose result was last chosen; its occurrences in
           the section the reader jumps to are wrapped in
           <mark class="sr-hit"> so the found text is visibly
           highlighted in the page, not only in the result snippet. */
        var lastQuery = '';
        /* Generation counter for in-page highlights: every clear or
           new query bumps it, and a result jump's delayed
           re-applications (see goTo) only run while their captured
           generation is still current — so a late re-apply can never
           resurrect highlights the reader has already moved on from,
           and a clear that lands after the jump cannot leave the
           section permanently unmarked either. */
        var hitToken = 0;
        function clearHits() {
          var marks = document.querySelectorAll('mark.sr-hit');
          for (var i = marks.length - 1; i >= 0; i--) {
            var m = marks[i];
            var p = m.parentNode;
            if (!p) { continue; }
            p.replaceChild(document.createTextNode(m.textContent), m);
            p.normalize();
          }
        }
        function applyHits(entry, q) {
          clearHits();
          if (!q) { q = lastQuery; }
          if (!q) { return; }
          var sec = document.getElementById(entry.id);
          if (!sec) { return; }
          /* 包一补审 B1-04：正文高亮与匹配口径统一——旧版按整串查询
             找文本，两个不连续的词拼出的整串在正文里根本不存在，
             跳过去一个高亮都没有。现在按每个分词分别标出。 */
          var toks = q.toLowerCase().split(/\s+/).filter(function (t) { return t; });
          if (!toks.length) { return; }
          function hasTok(s) {
            for (var hi = 0; hi < toks.length; hi++) { if (s.indexOf(toks[hi]) !== -1) { return true; } }
            return false;
          }
          var walker = document.createTreeWalker(sec, NodeFilter.SHOW_TEXT, {
            acceptNode: function (n) {
              if (!n.nodeValue || !hasTok(n.nodeValue.toLowerCase())) { return NodeFilter.FILTER_REJECT; }
              var el = n.parentNode;
              while (el && el !== sec) {
                var tag = el.tagName;
                if (tag === 'A' || tag === 'SCRIPT' || tag === 'STYLE' || tag === 'BUTTON' || tag === 'MARK') { return NodeFilter.FILTER_REJECT; }
                el = el.parentNode;
              }
              return NodeFilter.FILTER_ACCEPT;
            }
          });
          var nodes = [];
          while (walker.nextNode()) { nodes.push(walker.currentNode); }
          for (var i = 0; i < nodes.length; i++) {
            var node = nodes[i];
            var text = node.nodeValue;
            var lower = text.toLowerCase();
            /* 与 snippetHtml 同一套口径：收集全部命中区间再合并重叠区间，
               不再按“最早出现、跳过已消费字符”逐段取——那样会把重叠的后一
               个词漏掉（"abc bcd" 在 "abcd" 上只标 "abc"）。 */
            var spans = [];
            for (var ti = 0; ti < toks.length; ti++) {
              var from = 0, ix;
              while ((ix = lower.indexOf(toks[ti], from)) !== -1) {
                spans.push([ix, ix + toks[ti].length]);
                from = ix + toks[ti].length;
              }
            }
            if (!spans.length) { continue; }
            var merged = mergeTokSpans(spans);
            var frag = document.createDocumentFragment();
            var last = 0;
            for (var mi = 0; mi < merged.length; mi++) {
              frag.appendChild(document.createTextNode(text.slice(last, merged[mi][0])));
              var mk = document.createElement('mark');
              mk.className = 'sr-hit';
              mk.textContent = text.slice(merged[mi][0], merged[mi][1]);
              frag.appendChild(mk);
              last = merged[mi][1];
            }
            frag.appendChild(document.createTextNode(text.slice(last)));
            node.parentNode.replaceChild(frag, node);
          }
        }

        function clearSearch() { hitToken++; input.value = ''; hidePanel(); clearHits(); lastQuery = ''; }

        var LIMIT = 30;
        var shownCount = LIMIT;
        function runSearch() {
          var q = input.value.trim();
          if (!indexBuilt) { buildIndex(); }
          /* Batch 1 (2026-12-01, O2): a new query resets paging to the
             first 30; "加载更多" grows shownCount and re-runs. */
          if (q !== lastQuery) { shownCount = LIMIT; }
          hitToken++; /* a new query retires any pending re-application */
          lastQuery = q;
          clearHits(); /* a new query retires the previous highlights */
          if (!q) { hidePanel(); return; }
          var ql = q.toLowerCase();
          var toks = ql.split(/\s+/).filter(function (t) { return t; });
          var matches = [];
          for (var i = 0; i < index.length; i++) {
            var ok = true, pos = -1;
            for (var ti = 0; ti < toks.length; ti++) {
              var pp = index[i].lower.indexOf(toks[ti]);
              if (pp === -1) { ok = false; break; }
              if (pos === -1 || pp < pos) { pos = pp; }
            }
            if (ok) { matches.push({ entry: index[i], pos: pos }); }
          }
          /* Batch 1 (2026-12-01, M19): rank by relevance — a result
             whose title contains every token first, then by date
             (tutorials by version order A < B < C, so an 入门 query
             lands on the A 版 instead of the C 版). */
          /* 包一至包三补审 R02（B1-04）：比较函数改成一条全序——先按标题命中，
             再按组（日报/号外 → 教程 → 其他），组内方向固定（日报/号外按
             sortKey 降序、教程按版本升序、其他按 sortKey 降序）。字典序比较
             天生可传递，混合结果再也不会循环；组顺序沿用旧的混合口径，
             旧的可观测顺序不变。 */
          matches.sort(function (a, b) {
            function nameHit(e) {
              var n = e.name.toLowerCase();
              for (var ti = 0; ti < toks.length; ti++) { if (n.indexOf(toks[ti]) === -1) { return false; } }
              return true;
            }
            var ah = nameHit(a.entry) ? 0 : 1, bh = nameHit(b.entry) ? 0 : 1;
            if (ah !== bh) { return ah - bh; }
            function grp(t) { return t === 'issue' || t === 'breaking' ? 0 : (t === 'tutorial' ? 1 : 2); }
            var ag = grp(a.entry.type), bg = grp(b.entry.type);
            if (ag !== bg) { return ag - bg; }
            var ak = a.entry.sortKey, bk = b.entry.sortKey;
            if (ak === bk) { return 0; }
            if (a.entry.type === 'tutorial') { return ak < bk ? -1 : 1; }
            return ak < bk ? 1 : -1;
          });
          panel.innerHTML = '';
          var sbar = document.createElement('div');
          sbar.className = 'search-bar';
          var scnt = document.createElement('span');
          scnt.className = 'search-count';
          scnt.textContent = matches.length ? ('找到 ' + matches.length + ' 条结果') : '搜索结果';
          var scancel = document.createElement('button');
          scancel.type = 'button';
          scancel.className = 'search-cancel';
          scancel.textContent = '取消';
          scancel.addEventListener('click', function () { clearSearch(); input.blur(); });
          sbar.appendChild(scnt); sbar.appendChild(scancel);
          panel.appendChild(sbar);
          if (!matches.length) {
            var empty = document.createElement('div');
            empty.className = 'search-empty';
            empty.textContent = '没有找到相关内容';
            panel.appendChild(empty);
            panel.hidden = false;
            return;
          }
          var shown = Math.min(matches.length, shownCount);
          for (var k = 0; k < shown; k++) {
            (function (m) {
              var btn = document.createElement('button');
              btn.type = 'button';
              btn.className = 'search-result';
              btn.setAttribute('role', 'option');
              btn.setAttribute('data-goto-date', m.entry.date);
              btn.setAttribute('data-goto-id', m.entry.id);
              var meta = document.createElement('span');
              meta.className = 'sr-meta';
              var d = document.createElement('span');
              d.className = 'sr-date'; d.textContent = m.entry.date;
              var s = document.createElement('span');
              s.className = 'sr-sec'; s.textContent = m.entry.name;
              meta.appendChild(d); meta.appendChild(s);
              var snip = document.createElement('span');
              snip.className = 'sr-snippet';
              snip.innerHTML = snippetHtml(m.entry, toks, m.pos);
              btn.appendChild(meta); btn.appendChild(snip);
              btn.addEventListener('click', function () { goTo(m.entry); });
              panel.appendChild(btn);
            })(matches[k]);
          }
          if (matches.length > shown) {
            var more = document.createElement('button');
            more.type = 'button';
            more.className = 'search-more-btn';
            more.textContent = '加载更多（还剩 ' + (matches.length - shown) + ' 条，共 ' + matches.length + ' 条）';
            more.addEventListener('click', function (e) {
              e.stopPropagation();
              var prevShown = shown;
              shownCount += LIMIT;
              runSearch();
              var hits = panel.querySelectorAll('.search-hit');
              if (hits[prevShown]) { hits[prevShown].focus(); }
            });
            panel.appendChild(more);
          }
          panel.hidden = false;
        }

        /* Navigate: click the archive entry for that issue (existing
           mechanism), then scroll the section into view once the panel
           switch has landed. The query's occurrences in the target
           section are highlighted in the page; the highlight is
           applied after the archive click returns, because switching
           issues clears the search (see the listener below) and that
           clearing must not wipe the fresh highlights. */
        function goTo(entry) {
          var q = lastQuery;
          hidePanel();
          input.blur();
          if (entry.type === 'breaking') {
            var tb = document.getElementById('tab-breaking');
            if (tb) { tb.click(); }
            var row = document.querySelector('[data-brk-open="' + entry.id + '"]');
            if (row) { row.click(); }
          } else if (entry.type === 'tutorial') {
            var tBox = document.getElementById(entry.tutBoxId);
            if (!tBox) {
              window.location.href = 'tutorial-antigravity.html#' + encodeURIComponent(entry.id);
              return;
            }
            /* S-02：#tab-tutorial 已随教程独立页剥离移除，以下为恒空兼容守卫，无害 */
            var tt = document.getElementById('tab-tutorial');
            if (tt) { tt.click(); }
            if (tBox.hidden) {
              var tBtn = document.getElementById('tut-open-' + entry.tutVer);
              if (tBtn) { tBtn.click(); }
            }
          } else if (entry.type === 'about' || entry.type === 'collection' || entry.type === 'anime' || entry.type === 'agent') {
            /* Batch 1 (2026-12-01, O1): About / 合集 / 每日一漫 /
               Agent 合集 results open their tab and scroll to the
               row or section; a hidden 合集 row is revealed first. */
            var tabId = entry.type === 'about' ? 'tab-about' : entry.type === 'collection' ? 'tab-collections' : entry.type === 'anime' ? 'tab-anime' : 'tab-agent';
            var tb2 = document.getElementById(tabId);
            if (tb2) { tb2.click(); }
            if (entry.type === 'collection' && entry.moreBtnId) {
              var rowEl = document.getElementById(entry.id);
              var mb = document.getElementById(entry.moreBtnId);
              if (mb && rowEl && rowEl.hidden) { mb.click(); }
            }
          } else {
            var arch = document.querySelector('.arch-item[data-open-date="' + entry.date + '"]');
            if (arch) { arch.click(); }
          }
          lastQuery = q;
          var token = ++hitToken; /* after the click's clearing bumped it */
          var hitTarget = entry.type === 'tutorial' ? { id: entry.tutBoxId } : entry;
          /* Batch 1 (2026-12-01, O1): no in-page highlight for About
             results — the About view holds the avatar as a huge base64
             data URI, and rewriting its HTML would be slow and risky. */
          if (entry.type !== 'about') {
            applyHits(hitTarget, q);
            var delays = [450, 1400];
            for (var d = 0; d < delays.length; d++) {
              (function (delay) {
                window.setTimeout(function () {
                  if (token !== hitToken) { return; }
                  applyHits(hitTarget, q);
                }, delay);
              })(delays[d]);
            }
          }
          window.setTimeout(function () {
            var el = document.getElementById(entry.id);
            if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
          }, 420);
        }

        /* ---------- wiring: light debounce, Escape, outside tap ---------- */
        var timer = null;
        input.addEventListener('input', function () {
          if (timer) { clearTimeout(timer); }
          timer = setTimeout(runSearch, 120);
        });
        input.addEventListener('focus', function () {
          buildIndex();
          if (input.value.trim()) { runSearch(); }
        });
        input.addEventListener('keydown', function (e) {
          if (e.key === 'Escape') {
            clearSearch();
            input.blur();
          } else if (e.key === 'Enter') {
            if (e.isComposing) { return; } /* an IME candidate confirm is not a search */
            e.preventDefault();
            /* Enter runs the search and SHOWS the results: the panel
               carries the visible result count （找到 N 条结果） and the
               clickable result list, and the reader picks the result
               they want. Enter deliberately does not jump straight to
               the first hit — previously it did, so the count, the
               list and the snippet highlighting were never seen.
               Flushing the debounce first means Enter within ~120ms of
               the last keystroke still searches the current text; with
               no match the panel itself is the feedback
               （没有找到相关内容）. */
            if (timer) { clearTimeout(timer); timer = null; }
            runSearch();
          }
        });
        document.addEventListener('click', function (e) {
          var wrap = input.parentNode;
          if (wrap && !wrap.contains(e.target)) { hidePanel(); }
        });
        /* Switching to another issue clears the search completely —
           box, result list and in-page highlights — so one issue's
           term never lingers into the next. Every switch path runs
           through one of these controls (archive entries, the
           prev/next buttons and the date quick-jump all end in an
           .arch-item click; the tabs switch views). A search result's
           own navigation passes through here too: goTo re-applies its
           highlights after this clearing has run. */
        document.addEventListener('click', function (e) {
          var t = e.target;
          if (!t.closest) { return; }
          if (t.closest('.arch-item, .issue-nav-btn, .back-archive, #tab-latest, #tab-archive')) {
            if (timer) { clearTimeout(timer); timer = null; }
            clearSearch();
          }
        });
      })();

      /* Table of contents 2026-11-09 (additive): the 「目录」 button pinned
         at the right end of the sticky section nav opens a drop-down panel listing all sections of the
         issue currently on screen, grouped under the seven categories (read
         from that issue's .cat-group wrappers, so it always matches the
         open issue). Every section is always visible, so tapping one
         simply closes the panel and smooth-scrolls the section into
         view — its scroll-margin-top leaves it clear of the 52px sticky
         nav, and the nav's scrollspy pill follows the scroll to the
         section. Tapping the button again, tapping outside, or
         pressing Escape closes the panel. */
      (function () {
        var wraps = document.querySelectorAll('.toc-wrap');
        if (!wraps.length) { return; }
        var pairs = [];

        var NUMS = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十',
          '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十', '二十一', '二十二', '二十三', '二十四', '二十五'];
        var SHORT = {
          weather: '五城天气', news: '五城近期新闻与民生', headlines: '今日要闻', highlights: '今日看点', events: '今日活动预告',
          finance: '金融市场早报', sports: '体育速递', gossip: '娱乐圈八卦',
          astro: '月相与当日一卦', tarot: '今日塔罗', history: '历史上的今天',
          quote: '每日金句', wellness: '每日养生小技巧', meal: '健身减脂餐',
          english: '每日英语', poem: '每日一诗', ai: 'AI 每日一招', agent: 'Agent 每日一课',
          song: '每日一曲', anime: '每日一漫', flashnews: '新番快讯', reading: '每日阅读',
          campus: '校园日历', astronomy: '天文知识'
        };
        function keyOf(sec) {
          var i = sec.id.lastIndexOf('-');
          return i === -1 ? sec.id : sec.id.slice(i + 1);
        }
        /* The issue on screen right now: the latest view, or whichever
           archive panel is open; fall back to the latest issue. */
        function currentBox() {
          var latest = document.getElementById('view-latest');
          if (latest && !latest.hidden) { return latest; }
          var panels = document.querySelectorAll('.issue-panel');
          for (var i = 0; i < panels.length; i++) {
            if (!panels[i].hidden) { return panels[i]; }
          }
          return latest;
        }
        /* The issue whose sticky bar holds this 目录 control. */
        function boxOf(wrap) {
          var box = wrap;
          while (box && box !== document.body) {
            if (box.id === 'view-latest' ||
              (box.classList && box.classList.contains('issue-panel'))) { return box; }
            box = box.parentNode;
          }
          return currentBox();
        }
        function buildPanel(panel, box) {
          panel.innerHTML = '';
          if (!box) { return; }
          var hint = document.createElement('div');
          hint.className = 'toc-hint';
          hint.textContent = '本期目录 · 在此面板内向下滚动可查看全部';
          panel.appendChild(hint);
          var groups = box.querySelectorAll('.cat-group');
          var n = 0;
          for (var g = 0; g < groups.length; g++) {
            var nameEl = groups[g].querySelector('.cat-head .cat-name');
            var block = document.createElement('div');
            block.className = 'toc-group';
            var title = document.createElement('div');
            title.className = 'toc-group-title';
            title.textContent = nameEl ? nameEl.textContent : (groups[g].getAttribute('data-cat-name') || '');
            block.appendChild(title);
            var secs = groups[g].querySelectorAll('section.blk[id]');
            for (var s = 0; s < secs.length; s++) {
              (function (sec, idx) {
                var item = document.createElement('button');
                item.type = 'button';
                item.className = 'toc-item';
                item.setAttribute('role', 'menuitem');
                var no = document.createElement('span');
                no.className = 'toc-no';
                no.textContent = '其' + (NUMS[idx] || String(idx + 1));
                var label = document.createElement('span');
                var h2 = sec.querySelector('.blk-head h2');
                label.textContent = (h2 ? h2.textContent.trim() : '') || SHORT[keyOf(sec)] || sec.id;
                item.appendChild(no);
                item.appendChild(label);
                item.addEventListener('click', function () { jumpTo(sec); });
                block.appendChild(item);
              })(secs[s], n);
              n++;
            }
            panel.appendChild(block);
          }
          hint.textContent = '本期 ' + n + ' 节 · 在此面板内向下滚动可查看全部';
        }
        function jumpTo(sec) {
          closePanel();
          /* Nothing is collapsed, so the section's position is already
             final; a short delay lets the panel close first. */
          window.setTimeout(function () {
            sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 40);
        }
        function closePanel() {
          for (var i = 0; i < pairs.length; i++) {
            pairs[i].panel.hidden = true;
            pairs[i].btn.setAttribute('aria-expanded', 'false');
          }
        }
        function anyOpen() {
          for (var i = 0; i < pairs.length; i++) {
            if (!pairs[i].panel.hidden) { return pairs[i]; }
          }
          return null;
        }
        function openPanel(pair) {
          var wasHidden = pair.panel.hidden;
          closePanel();
          if (!wasHidden) { return; } /* tapping the button again closes it */
          buildPanel(pair.panel, boxOf(pair.wrap));
          var sp = document.getElementById('site-search-panel');
          if (sp) { sp.hidden = true; } /* never stack the two panels */
          pair.panel.hidden = false;
          pair.btn.setAttribute('aria-expanded', 'true');
        }
        for (var w = 0; w < wraps.length; w++) {
          (function (wrap) {
            var pair = {
              wrap: wrap,
              btn: wrap.querySelector('.toc-btn'),
              panel: wrap.querySelector('.toc-panel')
            };
            if (!pair.btn || !pair.panel) { return; }
            pairs.push(pair);
            pair.btn.addEventListener('click', function () { openPanel(pair); });
          })(wraps[w]);
        }
        document.addEventListener('click', function (e) {
          var open = anyOpen();
          if (open && !open.wrap.contains(e.target)) { closePanel(); }
        });
        document.addEventListener('keydown', function (e) {
          if (e.key === 'Escape') {
            var open = anyOpen();
            if (open) { closePanel(); open.btn.focus(); }
          }
        });
      })();

      /* Per-issue footer date 2026-11-09b (additive): the page footer
         names the issue currently open, so an archive issue no longer
         carries the latest issue's date. Follows the same clicks the
         view switcher uses (archive entries, prev/next buttons, the
         最新简报 tab, and #YYYY-MM-DD deep links). */
      (function () {
        var el = document.getElementById('footer-issue-date');
        var line = document.getElementById('footer-issue-line');
        if (!el) { return; }
        var cut = document.getElementById('footer-cutoff');
        var WD = ['日', '一', '二', '三', '四', '五', '六'];
        var latestBtn = document.querySelector('#view-latest .copy-link-btn[data-copy-date]');
        var LATEST = latestBtn ? latestBtn.getAttribute('data-copy-date') : '2026-12-03';
        function fmt(ds) {
          var p = ds.split('-');
          var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
          if (isNaN(d.getTime())) { return; }
          el.textContent = p[0] + ' 年 ' + Number(p[1]) + ' 月 ' + Number(p[2]) + ' 日（星期' + WD[d.getDay()] + '）';
          if (cut) { cut.textContent = ds >= '2026-11-11' ? '11:00' : (ds === '2026-11-08' ? '17:00' : '08:10'); }
        }
        function syncFooter() {
          var panels = document.querySelectorAll('main.wrap > [role="tabpanel"]');
          var active = null;
          for (var i = 0; i < panels.length; i++) {
            if (!panels[i].hidden) { active = panels[i]; break; }
          }
          if (!active) { return; }
          if (active.id === 'view-latest') {
            if (line) { line.hidden = false; }
            fmt(LATEST);
          } else {
            var m = active.id.match(/^view-(\d{4}-\d{2}-\d{2})$/);
            if (m) {
              if (line) { line.hidden = false; }
              fmt(m[1]);
            } else {
              if (line) { line.hidden = false; }
              fmt(LATEST);
            }
          }
        }
        window.syncFooterDate = syncFooter;
        if (window.MutationObserver) {
          var fmo = new MutationObserver(syncFooter);
          var panels = document.querySelectorAll('main.wrap > [role="tabpanel"]');
          for (var i = 0; i < panels.length; i++) {
            fmo.observe(panels[i], { attributes: true, attributeFilter: ['hidden'] });
          }
        }
        syncFooter();
      })();
      /* Footer quick links (batch 1, 2026-12-01, D45): search focuses
         the header search box, archive opens the archive tab, RSS is
         a plain link to feed.xml. */
      (function () {
        var s = document.getElementById('footer-search-link');
        if (s) {
          s.addEventListener('click', function () {
            window.scrollTo({ top: 0, behavior: 'smooth' });
            var inp = document.getElementById('site-search-input');
            if (inp) { inp.focus(); }
          });
        }
        var a = document.getElementById('footer-archive-link');
        if (a) {
          a.addEventListener('click', function () {
            var t = document.getElementById('tab-archive');
            if (t) { t.click(); }
            window.scrollTo({ top: 0, behavior: 'smooth' });
          });
        }
      })();

      /* Floating function menu 2026-11-11 (additive): the back-to-top
         circle is now an expandable function button. Tapping it opens
         the menu above it; tapping it again, tapping anywhere else,
         or pressing Escape closes the menu. The menu holds seven
         items; every item reuses the site's existing controls,
         so behaviour is identical to the top tabs / search box:
           - the 往期归档 / 合集 / 本周回顾 / 号外合集 / 每日一漫 items
             click the matching top tab buttons;
           - 回到顶部 scrolls to the top, as the old button did;
           - 搜索简报 scrolls to the top and focuses the search box.
         (The site's own dark-mode toggle and per-issue share
         controls live in the issue toolbars, not in this menu.)
         The circle keeps the old show/hide rule (the UX script adds
         .visible past ~400px and it then stays); when the reader
         returns near the top the menu closes with the button. */
      (function () {
        var btn = document.getElementById('back-to-top');
        var menu = document.getElementById('fab-menu');
        if (!btn || !menu) { return; }
        var ICON_UP = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m5 12 7-7 7 7"/><path d="M12 19V5"/></svg>';
        var ICON_X = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';

        function isOpen() { return !menu.hidden; }
        /* 包三 P3-01：只换按钮里的 SVG 图标，绝不动后面的
           <span class="fab-label">菜单</span>——旧版用 innerHTML
           整段替换，第一次开关菜单就把「菜单」两个字永久删掉了。 */
        function setBtnIcon(html) {
          var svg = btn.querySelector('svg');
          if (svg) { svg.outerHTML = html; return; }
          btn.insertAdjacentHTML('afterbegin', html);
        }
        function openMenu() {
          menu.hidden = false;
          btn.setAttribute('aria-expanded', 'true');
          btn.setAttribute('aria-label', '关闭快捷功能菜单');
          btn.title = '关闭菜单';
          setBtnIcon(ICON_X);
        }
        function closeMenu() {
          if (menu.hidden) { return; }
          menu.hidden = true;
          btn.setAttribute('aria-expanded', 'false');
          btn.setAttribute('aria-label', '打开快捷功能菜单');
          btn.title = '快捷功能';
          setBtnIcon(ICON_UP);
        }
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          if (isOpen()) { closeMenu(); } else { openMenu(); }
        });
        menu.addEventListener('click', function (e) { e.stopPropagation(); });
        document.addEventListener('click', function () { closeMenu(); });
        document.addEventListener('keydown', function (e) {
          if (e.key === 'Escape' && isOpen()) { closeMenu(); btn.focus(); }
        });
        /* Back near the top the button itself hides — the menu goes
           with it, so it can never float open over the masthead. */
        window.addEventListener('scroll', function () {
          if (window.scrollY <= 400) { closeMenu(); }
        }, { passive: true });
        function clickTab(id) {
          var t = document.getElementById(id);
          if (t) { t.click(); }
        }
        window.clickTab = clickTab; /* 03-01: About 页「栏目与专题」入口用 inline onclick 调用 */
        var actions = {
          top: function () {
            window.scrollTo({ top: 0, behavior: 'smooth' });
          },
          latest: function () { clickTab('tab-latest'); },
          archive: function () { clickTab('tab-archive'); },
          collections: function () { clickTab('tab-collections'); },
          weekly: function () { clickTab('tab-weekly'); },
          breaking: function () { clickTab('tab-breaking'); },
          anime: function () { clickTab('tab-anime'); },
          agent: function () { clickTab('tab-agent'); },
          about: function () { clickTab('tab-about'); },
          tutorial: function () { window.location.href = 'tutorial-antigravity.html'; },
          theme: function () { if (typeof window.toggleSiteTheme === 'function') { window.toggleSiteTheme(); } },
          toc: function () { if (typeof window.openRailTocPanel === 'function') { window.openRailTocPanel(); } },
          search: function () {
            var input = document.getElementById('site-search-input');
            window.scrollTo({ top: 0, behavior: 'smooth' });
            if (input) {
              input.focus();
              window.setTimeout(function () {
                input.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
                input.focus();
              }, 420);
            }
          }
        };
        var items = menu.querySelectorAll('.fab-item');
        for (var i = 0; i < items.length; i++) {
          items[i].addEventListener('click', function () {
            var fn = actions[this.getAttribute('data-fab')];
            closeMenu();
            if (fn) { fn(); }
          });
        }
      })();

/* === [P6-T04] Search Index Version Check & DOM Fallback Guard === */
(function () {
  var metaEl = document.querySelector('meta[name="build-version"]');
  var pageVersion = metaEl ? metaEl.getAttribute('content') : (window.__BUILD_VERSION__ || '');
  var searchJsVersion = typeof window.__SEARCH_JS_VERSION__ === 'string' ? window.__SEARCH_JS_VERSION__ : pageVersion;

  window.__SEARCH_INDEX_STATUS__ = {
    source: window.__MONOLITH_MODE__ ? 'inline-monolith' : 'pending',
    versionMatched: true,
    degradedToDom: false
  };

  /* file:// 下无服务端版本可比对：不发请求，避免控制台报错，DOM 检索即全部（沿用 A-04 钩子已有行为）。 */
  if (window.__MONOLITH_MODE__) { return; }
  if (window.location.protocol === 'file:') {
    window.__SEARCH_INDEX_STATUS__.source = 'dom-fallback-network-or-file';
    window.__SEARCH_INDEX_STATUS__.degradedToDom = true;
    return;
  }

  function showSearchBanner(text) {
    var banner = document.getElementById('stale-banner');
    if (!banner) { return; }
    banner.hidden = false;
    banner.textContent = text;
  }

  if (pageVersion && searchJsVersion && pageVersion !== searchJsVersion) {
    window.__SEARCH_INDEX_STATUS__.versionMatched = false;
    showSearchBanner('检测到搜索脚本版本不一致，已自动切换至本页静态正文检索模式。');
    /* #stale-banner 会被 part-16 的每分钟更新重新隐藏，故不匹配时每 30 秒重新提示一次（沿用 A-04 钩子已有行为）。 */
    window.setInterval(function () { showSearchBanner('检测到搜索脚本版本不一致，已自动切换至本页静态正文检索模式。'); }, 30000);
  }

  if (!window.__MONOLITH_MODE__ && pageVersion && typeof window.fetch === 'function') {
    window.fetch('./data/search-index.json?v=' + encodeURIComponent(pageVersion))
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (idx) {
        if (idx && idx.buildVersion && idx.buildVersion !== pageVersion) {
          window.__SEARCH_INDEX_STATUS__.source = 'dom-fallback-version-mismatch';
          window.__SEARCH_INDEX_STATUS__.versionMatched = false;
          window.__SEARCH_INDEX_STATUS__.degradedToDom = true;
          showSearchBanner('搜索索引版本与当前页面不一致，已自动降级为本页静态正文检索。');
          window.setInterval(function () { showSearchBanner('搜索索引版本与当前页面不一致，已自动降级为本页静态正文检索。'); }, 30000);
          return;
        }
        window.__VERIFIED_SEARCH_INDEX__ = idx;
        window.__SEARCH_INDEX_STATUS__.source = 'json-verified';
        window.__SEARCH_INDEX_STATUS__.versionMatched = true;
      })
      .catch(function () {
        // 正确降级：file:// 协议跨域或网络异常时，静默降级为原版静态 DOM 全文检索，不报错、不展示虚假零结果
        window.__SEARCH_INDEX_STATUS__.source = 'dom-fallback-network-or-file';
        window.__SEARCH_INDEX_STATUS__.degradedToDom = true;
      });
  }
})();
