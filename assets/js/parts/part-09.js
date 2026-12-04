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
