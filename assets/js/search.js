window.__SEARCH_JS_VERSION__ = "v6-a-759a3b70";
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
        var domIndexBuilt = false;
        var jsonIndexBuilt = false;
        var jsonFetchPending = false;
        var srN = 0;
        function srId(el, prefix) {
          if (!el.id) { el.id = prefix + '-' + (srN++); }
          return el.id;
        }
        /* [95+ L2] About 与教程索引：JSON（data/search-index.json）不含这两类条目，
           仍走 DOM/独立文件；JSON 分支与 DOM 分支共用这一段。 */
        var tutVers = [
          { ver: 'a', id: 'tut-a', label: '教程 A 版' },
          { ver: 'b', id: 'tut-b', label: '教程 B 版' },
          { ver: 'c', id: 'tut-c', label: '教程 C 版' }
        ];
        var tutIndexed = false;
        /* R2-O226: in-flight lock + failure timestamp for the 45s
           retry cooldown (same calibre as the O001 main-index
           mismatch cooldown). A failed or empty tutorial fetch
           must not pin the session without tutorial results. */
        var tutFetchInFlight = false;
        var tutLastFailAt = 0;
        var TUT_RETRY_COOLDOWN_MS = 45000;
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
          if (tutIndexed || tutFetchInFlight) { return; }
          if (tutLastFailAt && (Date.now() - tutLastFailAt) < TUT_RETRY_COOLDOWN_MS) { return; }
          if (typeof window.fetch !== 'function' || typeof window.DOMParser !== 'function') { return; }
          if (window.location.protocol === 'file:') { return; }
          tutFetchInFlight = true;
          /* R2-O227: hard 15s timeout covering headers and the
             res.text() body read, reusing part-05's shared
             __fetchWithTimeout; local AbortController fallback
             (same calibre as the SEARCH_HOOK index fetch). */
          var fetchTut = (typeof window.__fetchWithTimeout === 'function')
            ? function (u) { return window.__fetchWithTimeout(u, null, 15000); }
            : function (u) {
                if (typeof AbortController !== 'function') { return window.fetch(u); }
                var ctrl = new AbortController();
                var timer = setTimeout(function () { ctrl.abort(); }, 15000);
                /* R2-O235: same body-settle timer release as part-05. */
                return window.fetch(u, { signal: ctrl.signal }).then(function (res) {
                  ['text', 'json', 'arrayBuffer', 'blob'].forEach(function (m) {
                    if (!res || typeof res[m] !== 'function') { return; }
                    var orig = res[m].bind(res);
                    try {
                      res[m] = function () {
                        var pr;
                        try { pr = orig.apply(null, arguments); }
                        catch (e) { clearTimeout(timer); throw e; }
                        return Promise.resolve(pr).then(
                          function (v) { clearTimeout(timer); return v; },
                          function (e) { clearTimeout(timer); throw e; });
                      };
                    } catch (e) { /* read-only: expiry stays a no-op */ }
                  });
                  return res;
                }, function (err) { clearTimeout(timer); throw err; });
              };
          fetchTut('./tutorial-antigravity.html')
            .then(function (res) {
              if (!res.ok) { throw new Error('HTTP ' + res.status); }
              return res.text();
            })
            .then(function (html) {
              tutFetchInFlight = false;
              var doc = new window.DOMParser().parseFromString(html, 'text/html');
              var added = indexTutorialFromDoc(doc);
              if (added > 0) {
                tutLastFailAt = 0;
                if (input.value.trim() && panelOpen) { runSearch(); }
              } else {
                /* R2-O226: empty extraction (page structure drift)
                   counts as a failure: cool down, then retry on a
                   later search instead of locking the session. */
                tutLastFailAt = Date.now();
              }
            })
            .catch(function () {
              tutFetchInFlight = false;
              tutLastFailAt = Date.now();
            });
        }
        function indexAboutAndTutorial() {
          if (indexTutorialFromDoc(document) === 0) {
            loadExternalTutorialIndex();
          }
          var aboutBox = document.getElementById('view-about');
          if (aboutBox) {
            var aboutSecs = aboutBox.querySelectorAll('section.about, section.brief');
            for (var ab = 0; ab < aboutSecs.length; ab++) {
              var aSec = aboutSecs[ab];
              var abId = srId(aSec, 'sr-about');
              if (domIndexedIds['about|' + abId]) { continue; }               var aH = aSec.querySelector('h2');
              var aName = aH ? norm(aH.textContent) : '刊记与人';
              var aText = norm(aSec.textContent);
              if (!aText) { continue; } domIndexedIds['about|' + abId] = true;
              index.push({
                type: 'about', sortKey: '0000-about-' + ab,
                date: '刊记与人', name: aName, id: abId,
                text: aText, lower: aText.toLowerCase()
              });
            }
          }
        }
        /* [95+ L2] JSON 索引分支：把 data/search-index.json（或 monolith 内联）
           的 entries 映射为运行内存条目；type 'extra' 整块不索引（DOM 分支也不索引它），
           唯独 about 例外——见 [95+ P3-I3]。
           映射后 About/教程仍由 indexAboutAndTutorial() 补上。 */
        /* R2-O127 second guard (the SEARCH_HOOK validates before
           caching as verified; this also covers the monolith inline
           path): a structurally bad index must return false so the
           caller falls back to DOM search, never throw mid-runSearch
           or silently build an empty index. */
        function validSearchIndex(idx) {
          if (!idx || typeof idx !== 'object' || !Array.isArray(idx.entries)) { return false; }
          /* R2-O229: an empty index is never legitimate here (the
             site always has issues); reject it so search falls
             back to the DOM instead of building a near-empty index
             that suppresses the fallback for the whole session. */
          if (idx.entries.length === 0) { return false; }
          if ('totalEntries' in idx && idx.totalEntries !== idx.entries.length) { return false; }
          var req = ['type', 'date', 'anchorId', 'title', 'text'];
          var opt = ['ds', 'group', 'moreBtnId', 'moduleId', 'viewId', 'issueId'];
          /* R2-O228: entry.type must hit the known enum; an unknown
             or empty type would be silently skipped by
             buildJsonIndex, making that content unsearchable while
             the index still counts as valid. Optional fields stay
             type-guarded only when present (moreBtnId may be
             absent on some collections). */
          /* R2-O307: null-prototype table + hasOwnProperty
             (kept in sync with the build.mjs SEARCH_HOOK copy),
             so prototype property names cannot pass as types. */
          var types = Object.assign(Object.create(null),
            { 'issue': 1, 'issue-section': 1, 'breaking': 1,
              'collection': 1, 'anime': 1, 'agent': 1, 'extra': 1, 'tutorial': 1 });
          for (var i = 0; i < idx.entries.length; i++) {
            var e = idx.entries[i];
            if (!e || typeof e !== 'object' || Array.isArray(e)) { return false; }
            if (!Object.prototype.hasOwnProperty.call(types, e.type)) { return false; }
            for (var r = 0; r < req.length; r++) {
              if (typeof e[req[r]] !== 'string') { return false; }
            }
            for (var o = 0; o < opt.length; o++) {
              if (opt[o] in e && typeof e[opt[o]] !== 'string') { return false; }
            }
          }
          return true;
        }
        function buildJsonIndex(idx) {
          if (!validSearchIndex(idx)) { return false; }
          index = [];
          srN = 0;
          tutIndexed = false;
          domIndexBuilt = false;
          for (var i = 0; i < idx.entries.length; i++) {
            var e = idx.entries[i];
            var text = norm(e.text || '');
            if (!text) { continue; }
            if (e.type === 'extra') {
              /* [95+ P3-I3] 方案 A：about 的整块 extra 条目映射为 1 条 type:'about'
                 结果（标题“关于”，id:'view-about'，文本即该 extra 条目的 text）。
                 拆分后首屏 DOM 里没有 #view-about，indexAboutAndTutorial() 的 DOM
                 补索引失效，JSON 路径须由此恢复可搜。breaking 的 extra 条目仍
                 跳过（已有 20 条单篇，重复）。 */
              if (e.moduleId === 'about') {
                index.push({
                  type: 'about', sortKey: '0000-about',
                  date: '刊记与人', name: '刊记与人', id: 'view-about',
                  text: text, lower: text.toLowerCase()
                });
              }
              continue;
            }
            var name = norm(e.title || '');
            if (e.type === 'issue-section' || e.type === 'issue') {
              index.push({ type: 'issue', sortKey: e.date, date: e.date, name: name, id: e.anchorId, text: text, lower: text.toLowerCase() });
            } else if (e.type === 'breaking') {
              index.push({ type: 'breaking', sortKey: e.ds || e.date, date: e.date, name: name, id: e.anchorId, text: text, lower: text.toLowerCase() });
            } else if (e.type === 'collection') {
              index.push({ type: 'collection', sortKey: '0000-coll', date: e.date, name: name, id: e.anchorId, moreBtnId: e.moreBtnId || null, text: text, lower: text.toLowerCase() });
            } else if (e.type === 'anime') {
              index.push({ type: 'anime', sortKey: '0000-anime', date: e.date, name: name, id: e.anchorId, text: text, lower: text.toLowerCase() });
            } else if (e.type === 'agent') {
              index.push({ type: 'agent', sortKey: '0000-agent', date: e.date, name: name, id: e.anchorId, text: text, lower: text.toLowerCase() });
            } else if (e.type === 'tutorial') {
              /* Google/Codex 教程页条目由构建写入 search-index.json，
                 moduleId 即目标页文件名；Antigravity 教程仍走
                 loadExternalTutorialIndex() 按需抓取，不在此重复。 */
              index.push({ type: 'tutorial', sortKey: '0000-tut-' + (e.moduleId || ''), date: e.date, name: name, id: e.anchorId, tutPage: e.moduleId || 'tutorial-antigravity.html', text: text, lower: text.toLowerCase() });
            }
          }
          indexAboutAndTutorial();
          index.sort(function (a, b) {
            if (a.sortKey === b.sortKey) { return 0; }
            return a.sortKey < b.sortKey ? 1 : -1;
          });
          jsonIndexBuilt = true;
          return true;
        }
        /* [95+ L2] JSON 就绪时若当前是 DOM 索引则替换为 JSON 索引，并用当前
           查询重跑（最新查询优先：重跑读 input.value 的现值）。 */
        function upgradeIndexFromJson(idx) {
          if (jsonIndexBuilt) { return true; }
          if (!buildJsonIndex(idx)) { return false; }
          if (input.value.trim() && panelOpen) { runSearch(); }
          return true;
        }
        /* [95+ L2] 懒加载触发：focus/input/FAB/页脚四处共用同一份 Promise
           （ensureSearchIndex 内去重）；JSON 不可用时解析为 null，重跑走 DOM 分支。 */
        function triggerJsonIndex() {
          if (typeof window.ensureSearchIndex !== 'function') { return; }
          if (window.__VERIFIED_SEARCH_INDEX__) { upgradeIndexFromJson(window.__VERIFIED_SEARCH_INDEX__); return; }
          if (jsonIndexBuilt || jsonFetchPending) { return; }
          jsonFetchPending = true;
          window.ensureSearchIndex().then(function (idx) {
            jsonFetchPending = false;
            if (!(idx && upgradeIndexFromJson(idx)) && input.value.trim() && panelOpen) { runSearch(); }
          });
        }
        /* [95+ L2] 升级感知的 buildIndex：JSON 可用时走 JSON 分支；JSON 还在
           路上时返回 false（runSearch 显示加载态，不走 DOM 分支抢跑）；
           否则走现有 DOM 分支。返回 true 表示索引已就绪。 */
        function buildIndex() {
          if (jsonIndexBuilt) {
            /* R2-O226: a later search is the retry trigger for a
               failed tutorial fetch (in-flight lock and 45s
               cooldown inside loadExternalTutorialIndex keep this
               cheap and storm-free; no-op once indexed). */
            loadExternalTutorialIndex();
            return true;
          }
          if (window.__MONOLITH_MODE__ && window.__INLINE_SEARCH_INDEX__) {
            if (buildJsonIndex(window.__INLINE_SEARCH_INDEX__)) { return true; }
            buildDomIndex(); /* R2-O127: bad inline index -> DOM, not stuck loading */
            return true;
          }
          if (window.__VERIFIED_SEARCH_INDEX__) {
            if (buildJsonIndex(window.__VERIFIED_SEARCH_INDEX__)) { return true; }
            buildDomIndex();
            return true;
          }
          if (jsonFetchPending && !domIndexBuilt) { return false; }
          buildDomIndex();
          return true;
        }
        var domIndexedIds = {};
        function buildDomIndex() {
          domIndexBuilt = true;
          var _beforeLen = index.length;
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
            if (domIndexedIds[sec.id]) { continue; }
            var h2 = sec.querySelector('.blk-head h2');
            var name = h2 ? norm(h2.textContent) : '';
            var text = norm(sec.textContent);
            if (!text) { continue; }
            domIndexedIds[sec.id] = true;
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
          if (domIndexedIds['breaking|' + brk.id]) { continue; }           var bh = brk.querySelector('h2, h3, .brk-title');
          var bname = bh ? norm(bh.textContent) : brk.id;
          var bdm = brk.id.match(/(\d{4}-\d{2}-\d{2})/);
          var bdate = bdm ? bdm[1] : '2026-11-01';
          var btext = norm(brk.textContent);
          if (!btext) { continue; } domIndexedIds['breaking|' + brk.id] = true;
          index.push({
            type: 'breaking', sortKey: bdate,
            date: '号外 · ' + bdate.slice(5), name: bname, id: brk.id,
            text: btext, lower: btext.toLowerCase()
          });
        }
        /* [95+ L2] About/教程走共用分支 indexAboutAndTutorial()（见上）；
           合集/一漫/Agent 行仍在此处从 DOM 读（JSON 分支里它们来自 JSON）。
           行与卡片无 id 时 srId 补一个，合集组记下“展开其余”按钮以便揭示隐藏行。 */
        indexAboutAndTutorial();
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
              var cId = srId(cRow, 'sr-coll');
              if (domIndexedIds['collection|' + cId]) { continue; }               var cT = cRow.querySelector('.coll-title');
              var cName = cT ? norm(cT.textContent) : norm(cRow.textContent);
              var cText = norm(cRow.textContent);
              if (!cText) { continue; } domIndexedIds['collection|' + cId] = true;
              var cEntry = {
                type: 'collection', sortKey: '0000-coll',
                date: '清赏雅集' + (grp.group ? ' · ' + grp.group : ''), name: cName, id: cId,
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
            var aId = srId(aRow, 'sr-anime');
            if (domIndexedIds['anime|' + aId]) { continue; }             var aT = aRow.querySelector('.coll-title');
            var aName2 = aT ? norm(aT.textContent) : norm(aRow.textContent);
            var aText2 = norm(aRow.textContent);
            if (!aText2) { continue; } domIndexedIds['anime|' + aId] = true;
            index.push({
              type: 'anime', sortKey: '0000-anime',
              date: '番影留帧', name: aName2, id: aId,
              text: aText2, lower: aText2.toLowerCase()
            });
          }
        }
        var agentRoot = document.getElementById('agent-root');
        if (agentRoot) {
          var gRows = agentRoot.querySelectorAll('.coll-item');
          for (var gr2 = 0; gr2 < gRows.length; gr2++) {
            var gRow = gRows[gr2];
            var gId = srId(gRow, 'sr-agent');
            if (domIndexedIds['agent|' + gId]) { continue; }             var gT = gRow.querySelector('.coll-title');
            var gName = gT ? norm(gT.textContent) : norm(gRow.textContent);
            var gText = norm(gRow.textContent);
            if (!gText) { continue; } domIndexedIds['agent|' + gId] = true;
            index.push({
              type: 'agent', sortKey: '0000-agent',
              date: 'Agent 课札', name: gName, id: gId,
              text: gText, lower: gText.toLowerCase()
            });
          }
        }
        if (index.length === _beforeLen) { return; }
        /* D037-16: incremental DOM rebuilds must not duplicate any type */
        var seenKeys = {}, deduped = [];
        for (var di = 0; di < index.length; di++) {
          var dk = index[di].type + '|' + index[di].id;
          if (seenKeys[dk]) { continue; }
          seenKeys[dk] = true; deduped.push(index[di]);
        }
        index.length = 0;
        for (var dj = 0; dj < deduped.length; dj++) { index.push(deduped[dj]); }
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
          /* R2-O230: same Unicode guard as applyHits — lowercasing
             can change length (e.g. dotted capital I), shifting
             offsets computed on lowerWin; drop any span whose
             original slice does not lowercase back to the matched
             segment (never mark the wrong characters). */
          var merged = mergeTokSpans(spans).filter(function (sp) {
            return win.slice(sp[0], sp[1]).toLowerCase() === lowerWin.slice(sp[0], sp[1]);
          });
          var html = '', last = 0;
          for (var mi = 0; mi < merged.length; mi++) {
            html += esc(win.slice(last, merged[mi][0])) + '<mark>' + esc(win.slice(merged[mi][0], merged[mi][1])) + '</mark>';
            last = merged[mi][1];
          }
          html += esc(win.slice(last));
          return (start > 0 ? '…' : '') + html + (end < entry.text.length ? '…' : '');
        }

        var panelOpen = false;
        function setPanelOpen(open) { panelOpen = !!open; panel.hidden = !open; input.setAttribute('aria-expanded', open ? 'true' : 'false'); }
        function hidePanel() { if (typeof timer !== 'undefined' && timer) { clearTimeout(timer); timer = null; } setPanelOpen(false); panel.innerHTML = ''; }
        /* R2-O258: unified close hook for other modules (part-11 toc
           panel) so hiding search always syncs aria-expanded and
           clears stale results through this state machine. */
        window.__hideSearchPanel = hidePanel;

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
        /* R2-O128 tri-state return: -1 target container missing
           (goTo shows the failure note), 0 located but zero <mark>
           inserted (keyword only inside links/controls; goTo still
           scrolls/focuses and shows a gentle note), >0 marks inserted.
           R2-O129 contract: a generic A/BUTTON root is never
           highlighted (interactive controls stay untouched); the one
           explicit exception is button.coll-item (collection/anime/
           agent result rows), whose inner text may be marked because
           the row itself is the located result. Descendant A/BUTTON
           inside any root remain excluded below. */
        function applyHits(entry, q) {
          clearHits();
          if (!q) { q = lastQuery; }
          if (!q) { return -1; }
          var sec = document.getElementById(entry.id);
          if (!sec) { return -1; }
          if ((sec.tagName === 'A' || sec.tagName === 'BUTTON') &&
              !(sec.tagName === 'BUTTON' && sec.classList && sec.classList.contains('coll-item'))) {
            return 0;
          }
          /* 包一补审 B1-04：正文高亮与匹配口径统一——旧版按整串查询
             找文本，两个不连续的词拼出的整串在正文里根本不存在，
             跳过去一个高亮都没有。现在按每个分词分别标出。 */
          var toks = q.toLowerCase().split(/\s+/).filter(function (t) { return t; });
          if (!toks.length) { return -1; }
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
          var markCount = 0;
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
            /* Unicode guard: lowercasing can change length (e.g.
               dotted capital I), shifting offsets computed on the
               lowered string; drop any span whose original slice
               does not lowercase back to the matched segment. */
            var merged = mergeTokSpans(spans).filter(function (sp) {
              return text.slice(sp[0], sp[1]).toLowerCase() === lower.slice(sp[0], sp[1]);
            });
            if (!merged.length) { continue; }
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
            markCount += merged.length;
          }
          return markCount;
        }

        function clearSearch() { hitToken++; input.value = ''; hidePanel(); clearHits(); lastQuery = ''; }

        var LIMIT = 30;
        var shownCount = LIMIT;
        function runSearch() {
          var q = input.value.trim();
          if (!q) { hitToken++; lastQuery = ''; clearHits(); hidePanel(); return; }
          /* [95+ L2] 索引还在路上（JSON fetch 未决）：显示加载态，等 JSON
             就绪后 triggerJsonIndex 的 then 里自动重跑；不走 DOM 分支抢跑。 */
          if (!buildIndex()) {
            panel.innerHTML = '';
            var loading = document.createElement('div');
            loading.className = 'search-empty';
            loading.textContent = '正在加载搜索索引…';
            panel.appendChild(loading);
            setPanelOpen(true);
            return;
          }
          /* Batch 1 (2026-12-01, O2): a new query resets paging to the
             first 30; "加载更多" grows shownCount and re-runs. */
          if (q !== lastQuery) { shownCount = LIMIT; }
          hitToken++; /* a new query retires any pending re-application */
          lastQuery = q;
          clearHits(); /* a new query retires the previous highlights */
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
          scnt.setAttribute('aria-live', 'polite');
          scnt.textContent = (matches.length ? ('找到 ' + matches.length + ' 条结果') : '搜索结果') + (domIndexBuilt ? '（完整索引暂不可用，仅搜索已加载内容）' : '');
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
            setPanelOpen(true);
            return;
          }
          var shown = Math.min(matches.length, shownCount);
          for (var k = 0; k < shown; k++) {
            (function (m) {
              var btn = document.createElement('button');
              btn.type = 'button';
              btn.className = 'search-result';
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
              var hits = panel.querySelectorAll('.search-result');
              if (hits[prevShown]) { hits[prevShown].focus(); }
            });
            panel.appendChild(more);
          }
          setPanelOpen(true);
        }

        /* Navigate: click the archive entry for that issue (existing
           mechanism), then scroll the section into view once the panel
           switch has landed. The query's occurrences in the target
           section are highlighted in the page; the highlight is
           applied after the archive click returns, because switching
           issues clears the search (see the listener below) and that
           clearing must not wipe the fresh highlights. */
        /* [95+ L2] 异步 goTo：先 await ensurePanel 再点归档条目、再 applyHits、
           再 scrollIntoView；目标 section 不存在时 applyHits 返回 false，
           由 goTo 显示失败提示。固定延时补涂（450/1400ms）改成加载完成后的
           确定性一次＋requestAnimationFrame 后一次；滚动不再等 420ms。
           注意令牌时序：归档/标签点击会触发文档监听的 clearSearch（它也 bump
           hitToken），所以 token 须在同步点击之后、异步等待之前取。 */
        function waitForRow(id, done, isStale) {
          var start = Date.now();
          if (typeof window.__loadCollections === 'function') { window.__loadCollections(); }
          (function poll() {
            if (isStale && isStale()) { return; }
            var el = document.getElementById(id);
            if (el) { done(el); return; }
            if (window.__collState === 'failed' || window.__collState === 'loaded') { done(null); return; }
            if (Date.now() - start > 16000) { done(null); return; }
            window.requestAnimationFrame(poll);
          })();
        }
        function goTo(entry) {
          if (typeof window.__userNav === 'function') { window.__userNav(); } /* R2-O008: search jump is user navigation */
          var q = lastQuery;
          hidePanel();
          input.blur();
          var token;
          /* R2-O126: snapshot the read-only nav epoch AFTER this
             jump's own synchronous clicks (they legitimately bump
             it via __userNav); any later real user navigation bumps
             it again and every async continuation below abandons
             instead of dragging the reader back. Route/search
             synthesised clicks under __routeDriving do not bump. */
          var startEpoch;
          function captureEpoch() {
            startEpoch = (typeof window.__getNavEpoch === 'function')
              ? window.__getNavEpoch() : undefined;
          }
          function stale() {
            return token !== hitToken ||
              (startEpoch !== undefined &&
               typeof window.__getNavEpoch === 'function' &&
               window.__getNavEpoch() !== startEpoch);
          }
          function showGotoFailure() {
            if (typeof window.__showLoadStatus === 'function') {
              window.__showLoadStatus('error', '未找到“' + entry.name + '”的目标内容，它可能已被更新。');
            }
          }
          function finish() {
            if (stale()) { return; }
            /* Batch 1 (2026-12-01, O1): no in-page highlight for About
               results — about 用 images/avatar.webp 文件引用 (not a
               base64 data URI), and rewriting its HTML would be slow
               and risky. */
            if (entry.type === 'about') {
              /* R2-O040: land focus in the About view (next frame: the
                 async tab switch shows the panel after this returns). */
              window.requestAnimationFrame(function () {
                if (stale()) { return; }
                if (typeof window.__focusSection === 'function') {
                  window.__focusSection(document.getElementById('view-about'));
                }
              });
              return;
            }
            var hitTarget = entry.type === 'tutorial' ? { id: entry.tutBoxId } : entry;
            var hits = applyHits(hitTarget, q); /* R2-O128 tri-state */
            if (hits < 0) { showGotoFailure(); return; }
            window.requestAnimationFrame(function () {
              if (stale()) { return; }
              applyHits(hitTarget, q);
            });
            var el = document.getElementById(entry.id);
            if (el) {
              if (typeof window.__expandSectionIfFolded === 'function') { window.__expandSectionIfFolded(el); }
              if (typeof window.__clearPillarLock === 'function') { window.__clearPillarLock(); }
              el.scrollIntoView({ behavior: (window.__scrollBehavior ? window.__scrollBehavior() : 'smooth'), block: 'start' }); /* R2-O044 */
              if (el.id && typeof window.__replaceHistoryHash === 'function') { window.__replaceHistoryHash('#' + el.id); }
              window.setTimeout(function () { if (stale()) { return; } var sm = parseFloat(window.getComputedStyle(el).scrollMarginTop) || 96; var t = el.getBoundingClientRect().top + window.pageYOffset - sm; window.scrollTo({ top: Math.max(0, t), behavior: 'auto' }); }, 80);
              if (typeof window.__focusSection === 'function') { window.__focusSection(el); } /* R2-O040 */
            }
            if (hits === 0 && typeof window.__showLoadStatus === 'function') {
              window.__showLoadStatus('info', '已定位到该节，未能在正文中高亮关键词。');
            }
          }
          if (entry.type === 'breaking') {
            /* [95+ P3-I3] 号外面板按需加载：先 await ensureExtra('breaking')，
               失败 → 失败提示（停在原视图）；成功后再点对应行；行不存在
               （未知 id）→ 失败提示。 */
            lastQuery = q;
            token = ++hitToken; captureEpoch();
            var brkP = (typeof window.__ensureExtraPanel === 'function')
              ? Promise.resolve(window.__ensureExtraPanel('breaking')) : Promise.resolve(null);
            brkP.then(function (panel) {
              if (stale()) { return; }
              if (!panel) { showGotoFailure(); return; }
              var tb = document.getElementById('tab-breaking');
              var row = document.querySelector('[data-brk-open="' + entry.id + '"]');
              if (!row) { showGotoFailure(); return; }
              /* Programmatic continuation of the goTo click (already
                 invalidated at entry): exempt from re-invalidating. */
              window.__routeDriving = true;
              try { if (tb) { tb.click(); } row.click(); }
              finally { window.__routeDriving = false; }
              window.requestAnimationFrame(function () { finish(); });
            }, function () {
              if (!stale()) { showGotoFailure(); }
            });
          } else if (entry.type === 'about') {
            /* [95+ P3-I3] 关于面板按需加载：先 await ensureExtra('about')，
               失败 → 失败提示；成功后点 tab-about，随后 finish()
               （不做页内高亮，Batch 1 O1 行为保留）。 */
            lastQuery = q;
            token = ++hitToken; captureEpoch();
            var abtP = (typeof window.__ensureExtraPanel === 'function')
              ? Promise.resolve(window.__ensureExtraPanel('about')) : Promise.resolve(null);
            abtP.then(function (panel) {
              if (stale()) { return; }
              if (!panel) { showGotoFailure(); return; }
              var tbA = document.getElementById('tab-about');
              window.__routeDriving = true;
              try { if (tbA) { tbA.click(); } } finally { window.__routeDriving = false; }
              finish();
            }, function () {
              if (!stale()) { showGotoFailure(); }
            });
          } else if (entry.type === 'tutorial') {
            var tBox = document.getElementById(entry.tutBoxId);
            if (!tBox) {
              window.location.href = (entry.tutPage || 'tutorial-antigravity.html') + '#' + encodeURIComponent(entry.id);
              return;
            }
            /* S-02：#tab-tutorial 已随教程独立页剥离移除，以下为恒空兼容守卫，无害 */
            var tt = document.getElementById('tab-tutorial');
            if (tt) { tt.click(); }
            if (tBox.hidden) {
              var tBtn = document.getElementById('tut-open-' + entry.tutVer);
              if (tBtn) { tBtn.click(); }
            }
            lastQuery = q;
            token = ++hitToken; captureEpoch();
            window.requestAnimationFrame(function () { finish(); });
          } else if (entry.type === 'collection' || entry.type === 'anime' || entry.type === 'agent') {
            /* Batch 1 (2026-12-01, O1): 合集 / 每日一漫 /
               Agent 合集 results open their tab and scroll to the
               row or section; a hidden 合集 row is revealed first.
               （about 已在上一分支单独处理：先 await ensureExtra。） */
            var tabId = entry.type === 'collection' ? 'tab-collections' : entry.type === 'anime' ? 'tab-anime' : 'tab-agent';
            var tb2 = document.getElementById(tabId);
            if (tb2) { tb2.click(); }
            lastQuery = q;
            token = ++hitToken; captureEpoch();
            /* 合集/一漫/Agent 行可能尚未渲染（collections.json 异步加载）：
               等行出现再继续，2 秒等不到则失败提示。 */
            waitForRow(entry.id, function (rowEl) {
              if (stale()) { return; }
              if (!rowEl) {
                if (window.__collState !== 'loaded' && typeof window.__showLoadStatus === 'function') {
                  window.__showLoadStatus('error', '合集数据加载失败，请检查网络后重试。', function () { goTo(entry); }); /* D037-53 直接重试原目标 */
                } else { showGotoFailure(); }
                return;
              }
              if (entry.type === 'collection' && entry.moreBtnId) {
                var mb = document.getElementById(entry.moreBtnId);
                if (mb && rowEl.hidden) { mb.click(); }
              }
              finish();
            }, stale);
          } else {
            /* 期数条目：点归档条目（沿用旧机制：归档点击触发异步 showIssue
               切换，并把 issueOrigin 置为 archive），再 await 同一份
               showIssue 切换（ensurePanel 内去重，不重复取文件），
               最后高亮＋滚动。面板加载失败时 part-05 已出失败提示/回归档，
               这里不再重复提示。 */
            var arch = document.querySelector('.arch-item[data-open-date="' + entry.date + '"]');
            window.__routeDriving = true;
            try { if (arch) { arch.click(); } } finally { window.__routeDriving = false; }
            lastQuery = q;
            token = ++hitToken; captureEpoch();
            var showP = (typeof window.__showIssue === 'function')
              ? Promise.resolve(window.__showIssue(entry.date)) : Promise.resolve(null);
            captureEpoch(); /* after own arch click + showIssue sync part */
            showP.then(function (panel) {
              if (stale()) { return; }
              if (!panel) { return; }
              finish();
            }, function () {
              if (!stale()) { showGotoFailure(); }
            });
          }
        }

        /* ---------- wiring: light debounce, Escape, outside tap ---------- */
        var timer = null;
        input.addEventListener('input', function () {
          /* [95+ L2] 输入即触发懒加载（四处触发之一：focus/input/FAB/页脚），
             同一份 Promise 防重复；搜索本身仍走 120ms 防抖。 */
          triggerJsonIndex();
          if (timer) { clearTimeout(timer); }
          timer = setTimeout(runSearch, 120);
        });
        input.addEventListener('focus', function () {
          triggerJsonIndex();
          /* D037-20: reader actively refocusing restores results */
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
          song: '每日一曲', anime: '一帧好番', flashnews: '番讯与业界', reading: '每日阅读',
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
          if (typeof window.__userNav === 'function') { window.__userNav(); } /* R2-O008 */
          closePanel();
          /* R2-O132: snapshot the nav epoch after our own __userNav;
             if the reader switches view inside the 40ms window (or
             the section left the DOM / got hidden), abandon instead
             of dragging focus into a hidden panel (openIssue parity). */
          var startEpoch = (typeof window.__getNavEpoch === 'function')
            ? window.__getNavEpoch() : undefined;
          /* Nothing is collapsed, so the section's position is already
             final; a short delay lets the panel close first. */
          window.setTimeout(function () {
            if (startEpoch !== undefined && typeof window.__getNavEpoch === 'function' &&
                window.__getNavEpoch() !== startEpoch) { return; }
            if (!sec.isConnected || (sec.closest && sec.closest('[hidden]'))) { return; }
            if (typeof window.__expandSectionIfFolded === 'function') { window.__expandSectionIfFolded(sec); }
            /* 目录跳转修复 2026-12-25：section.blk 用 content-visibility:auto
               + 600px 占位高，未渲染节的高度是假的，按假高度滚动会停在
               目标上方数节（其十五首点差约7节）。跳转前先让本期各节
               按真实高度渲染，布局稳定后再滚，滚完再校正一次。 */
            var box = sec.closest ? (sec.closest('#view-latest, .issue-panel') || document) : document;
            var allSecs = box.querySelectorAll ? box.querySelectorAll('section.blk') : [];
            for (var ai = 0; ai < allSecs.length; ai++) { allSecs[ai].style.contentVisibility = 'visible'; }
            var doScroll = function (beh) {
              sec.scrollIntoView({ behavior: beh, block: 'start' });
            };
            var beh0 = (window.__scrollBehavior ? window.__scrollBehavior() : 'smooth');
            if (typeof window.requestAnimationFrame === 'function') {
              window.requestAnimationFrame(function () {
                window.requestAnimationFrame(function () { doScroll(beh0); });
              });
            } else { doScroll(beh0); }
            var cancelled = false;
            var cancelFix = function () { cancelled = true; };
            window.addEventListener('touchstart', cancelFix, { passive: true, once: true });
            window.addEventListener('wheel', cancelFix, { passive: true, once: true });
            window.setTimeout(function () {
              window.removeEventListener('touchstart', cancelFix);
              window.removeEventListener('wheel', cancelFix);
              if (cancelled || !sec.isConnected) { return; }
              if (startEpoch !== undefined && typeof window.__getNavEpoch === 'function' &&
                  window.__getNavEpoch() !== startEpoch) { return; }
              var margin = 0;
              try { margin = parseFloat(window.getComputedStyle(sec).scrollMarginTop) || 0; } catch (_) {}
              var delta = sec.getBoundingClientRect().top - margin;
              if (Math.abs(delta) > 12) { doScroll('auto'); }
            }, 900);
            if (sec.id && window.history && typeof window.history.replaceState === 'function') {
              try { window.history.replaceState(null, '', '#' + sec.id); } catch (_) {}
            }
            if (typeof window.__focusSection === 'function') { window.__focusSection(sec); } /* R2-O040 */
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
          /* Never stack the two panels. R2-O258: close search via
             its own state machine (aria-expanded + stale results);
             direct hide only as a fallback if the hook is absent,
             still syncing aria-expanded. */
          if (typeof window.__hideSearchPanel === 'function') {
            window.__hideSearchPanel();
          } else {
            var sp = document.getElementById('site-search-panel');
            if (sp) { sp.hidden = true; }
            var si = document.getElementById('site-search-input');
            if (si) { si.setAttribute('aria-expanded', 'false'); }
          }
          pair.panel.hidden = false;
          pair.btn.setAttribute('aria-expanded', 'true');
        }
        /* [95+ L2] 单个 .toc-wrap 补注册：ensurePanel 水合新加载的期面板时复用；
           pairs.push＋绑 openPanel；dataset.tocBound 守卫防重复注册。
           buildPanel 读面板的 .cat-group 分组，水合顺序须在 part-01 groupPanel 之后。 */
        function registerTocWrap(wrap) {
          if (wrap.dataset.tocBound) { return; }
          wrap.dataset.tocBound = '1';
          var pair = {
            wrap: wrap,
            btn: wrap.querySelector('.toc-btn'),
            panel: wrap.querySelector('.toc-panel')
          };
          if (!pair.btn || !pair.panel) { return; }
          /* R2-O039: this is a plain navigation panel, not an ARIA menu
             (no arrow-key menu behaviour) — strip the menu semantics
             part-02 plants, keep aria-expanded on the button. */
          pair.btn.removeAttribute('aria-haspopup');
          pair.panel.setAttribute('role', 'navigation');
          pairs.push(pair);
          pair.btn.addEventListener('click', function () { openPanel(pair); });
        }
        window.__registerTocWrap = registerTocWrap;
        /* R2-O150: idempotent unregister (rollback / O149 eviction). */
        window.__unregisterTocWrap = function (panel) {
          if (!panel || !panel.contains) { return; }
          pairs = pairs.filter(function (pair) {
            if (!panel.contains(pair.wrap)) { return true; }
            if (pair.wrap.dataset) { delete pair.wrap.dataset.tocBound; }
            return false;
          });
        };
        for (var w = 0; w < wraps.length; w++) {
          registerTocWrap(wraps[w]);
        }
        document.addEventListener('click', function (e) {
          var open = anyOpen();
          if (open && !open.wrap.contains(e.target)) { closePanel(); }
        });
        document.addEventListener('keydown', function (e) {
          if (e.key === 'Escape') {
            var open = anyOpen();
            if (open) {
              /* R2-O260 (O224/O245 parity): only return focus to the
                 toc button when focus was inside the open panel;
                 otherwise close silently without stealing focus. */
              var insideWrap = open.wrap.contains(document.activeElement);
              closePanel();
              if (insideWrap) { open.btn.focus(); }
            }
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
        var LATEST = latestBtn ? latestBtn.getAttribute('data-copy-date') : ((document.querySelector('.arch-item[data-open-date]')||{}).getAttribute ? document.querySelector('.arch-item[data-open-date]').getAttribute('data-open-date') : '');
        /* [R2-O015] 截稿文案读构建内联映射 __ISSUE_CUTOFF_LABELS__（权威源
           extract-manifest 每期 cutoffLabel），删三段式日期硬编码——旧版把
           11 月 1-7、9 日补档期误标 08:10；补档型不写时刻，映射缺失不显示
           时刻（构建已强校验齐全，运行时只作防御）。 */
        function cutoffSuffix(ds) {
          var map = window.__ISSUE_CUTOFF_LABELS__ || {};
          var label = map[ds];
          if (!label) { return '，数据截至时刻未标注。'; }
          if (/^([01]?\d|2[0-3]):[0-5]\d$/.test(label)) { /* R2-O286: 与刊头 part-16 同口径 */
            return '，天气与榜单数据截至当日 <span id="footer-cutoff">' + label + '</span> 前后。';
          }
          if (label === '历史补录') { return '，本期为历史补录（事后整理），无当日截稿时刻。'; }
          if (label === '事后整理') { return '，本期为事后整理版，无当日截稿时刻。'; }
          /* R2-O287: 未知标签转义后拼 innerHTML（深度防御）。 */
          var esc = label.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
          return '，本期为' + esc + '，无当日截稿时刻。';
        }
        function fmt(ds) {
          var p = ds.split('-');
          var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
          if (isNaN(d.getTime())) { return; }
          var dateText = p[0] + ' 年 ' + Number(p[1]) + ' 月 ' + Number(p[2]) + ' 日（星期' + WD[d.getDay()] + '）';
          if (line) {
            /* 整行重拼后 el/cut 引用失效，每次重查。 */
            line.innerHTML = '<br />本期 <span id="footer-issue-date">' + dateText + '</span>' + cutoffSuffix(ds);
            el = document.getElementById('footer-issue-date');
            cut = document.getElementById('footer-cutoff');
          } else if (el) {
            el.textContent = dateText;
          }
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
        /* R2-O285: MutationObserver 无 unobserve——维护被观察集，
           注销时删目标后 disconnect 再对剩余目标重新 observe。 */
        var fmoTargets = new Set();
        var fmo = null;
        function fmoWatch(panel) {
          if (!fmo || !panel) { return; }
          fmoTargets.add(panel);
          fmo.observe(panel, { attributes: true, attributeFilter: ['hidden'] });
        }
        if (window.MutationObserver) {
          fmo = new MutationObserver(syncFooter);
          var panels = document.querySelectorAll('main.wrap > [role="tabpanel"]');
          for (var i = 0; i < panels.length; i++) { fmoWatch(panels[i]); }
        }
        window.__part13ObservePanel = fmoWatch;
        window.__part13UnobservePanel = function (panel) {
          if (!panel || !fmo || !fmoTargets.has(panel)) { return; }
          fmoTargets.delete(panel);
          fmo.disconnect();
          fmoTargets.forEach(function (t) {
            fmo.observe(t, { attributes: true, attributeFilter: ['hidden'] });
          });
        };
        syncFooter();
      })();
      /* Footer quick links (batch 1, 2026-12-01, D45): search focuses
         the header search box, archive opens the archive tab, RSS is
         a plain link to feed.xml. */
      (function () {
        var s = document.getElementById('footer-search-link');
        if (s) {
          s.addEventListener('click', function () {
            window.scrollTo({ top: 0, behavior: (window.__scrollBehavior?window.__scrollBehavior():'smooth') });
            var inp = document.getElementById('site-search-input');
            if (inp) { inp.focus(); }
            /* [95+ L2] 页脚搜索入口是四处懒加载触发之一：点它即预拉索引
               （聚焦输入框本身也会触发 part-09 的 focus 监听，同一份 Promise 防重复）。 */
            if (typeof window.ensureSearchIndex === 'function') { window.ensureSearchIndex(); }
          });
        }
        var a = document.getElementById('footer-archive-link');
        if (a) {
          a.addEventListener('click', function () {
            var t = document.getElementById('tab-archive');
            if (t) { t.click(); }
            window.scrollTo({ top: 0, behavior: (window.__scrollBehavior?window.__scrollBehavior():'smooth') });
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
          /* R2-O042: menu items precede the trigger in DOM order, so
             forward Tab from the trigger would leave the document;
             move focus to the first visible item on open. */
          var first = menu.querySelector('.fab-item:not([hidden])');
          if (first) { first.focus(); }
        }
        function closeMenu() {
          if (menu.hidden) { return; }
          /* R2-O134: if keyboard focus sits inside the menu, hiding
             it would drop focus to body. Return it to the trigger
             while the trigger is visible; near the top the trigger
             hides too, so land on #main instead. Focus outside the
             menu (mouse dismissal) is never touched. Item actions
             that move focus themselves run after this and win. */
          var hadFocus = menu.contains(document.activeElement);
          menu.hidden = true;
          btn.setAttribute('aria-expanded', 'false');
          btn.setAttribute('aria-label', '打开快捷功能菜单');
          btn.title = '快捷功能';
          setBtnIcon(ICON_UP);
          if (hadFocus) {
            if (btn.classList.contains('visible') && btn.offsetParent !== null) {
              btn.focus();
            } else if (typeof window.__focusSection === 'function') {
              window.__focusSection(document.getElementById('main'));
            }
          }
        }
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          if (isOpen()) { closeMenu(); } else { openMenu(); }
        });
        menu.addEventListener('click', function (e) { e.stopPropagation(); });
        document.addEventListener('click', function () { closeMenu(); });
        document.addEventListener('keydown', function (e) {
          if (e.key !== 'Escape' || !isOpen()) { return; }
          /* R2-O270: focus destination is closeMenu()'s job alone
             (O134 guard); never force btn.focus() afterwards.
             preventDefault only when focus was inside the menu or
             on the trigger, so Escape elsewhere keeps its meaning
             (same contract as O224/O245/O260). */
          var insideMenuOrBtn = menu.contains(document.activeElement) ||
            document.activeElement === btn;
          if (insideMenuOrBtn) { e.preventDefault(); }
          closeMenu();
        });
        /* Back near the top the button itself hides — the menu goes
           with it, so it can never float open over the masthead. */
        window.addEventListener('scroll', function () {
          if (window.scrollY <= 400) { closeMenu(); }
        }, { passive: true });
        function clickTab(id) {
          var t = document.getElementById(id);
          if (t) { t.click(); t.focus(); } /* R2-O043: focus follows the switch */
        }
        window.clickTab = clickTab; /* 03-01: About 页「栏目与专题」入口用 inline onclick 调用 */
        var actions = {
          top: function () {
            window.scrollTo({ top: 0, behavior: (window.__scrollBehavior ? window.__scrollBehavior() : 'smooth') }); /* R2-O044 */
            /* R2-O043: trigger hides at the top; land focus on #main. */
            if (typeof window.__focusSection === 'function') {
              window.__focusSection(document.getElementById('main'));
            }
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
          theme: function () {
            if (typeof window.toggleSiteTheme === 'function') { window.toggleSiteTheme(); }
            btn.focus(); /* R2-O043: return focus to the trigger */
          },
          toc: function () { if (typeof window.openRailTocPanel === 'function') { window.openRailTocPanel(); } },
          search: function () {
            var input = document.getElementById('site-search-input');
            window.scrollTo({ top: 0, behavior: (window.__scrollBehavior ? window.__scrollBehavior() : 'smooth') }); /* R2-O044 */
            /* [95+ L2] FAB 搜索动作是四处懒加载触发之一：点它即预拉索引
               （随后聚焦输入框也会触发 part-09 的 focus 监听，同一份 Promise 防重复）。 */
            if (typeof window.ensureSearchIndex === 'function') { window.ensureSearchIndex(); }
            if (input) {
              input.focus();
              /* R2-O133 residual: the 420ms re-focus must not steal
                 focus back (or re-pop the soft keyboard) after the
                 reader deliberately blurred (focus back on body):
                 only re-focus while focus is still on the input,
                 same nav epoch, input visible; blur cancels outright. */
              var startEpoch = (typeof window.__getNavEpoch === 'function')
                ? window.__getNavEpoch() : undefined;
              var refocusTimer = window.setTimeout(function () {
                if (startEpoch !== undefined && typeof window.__getNavEpoch === 'function' &&
                    window.__getNavEpoch() !== startEpoch) { return; }
                if (input.closest && input.closest('[hidden]')) { return; }
                if (document.activeElement !== input) { return; }
                input.scrollIntoView({ behavior: (window.__scrollBehavior ? window.__scrollBehavior() : 'smooth'), block: 'center', inline: 'nearest' }); /* R2-O044 */
                input.focus();
              }, 420);
              input.addEventListener('blur', function () {
                window.clearTimeout(refocusTimer);
              }, { once: true });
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

/* === [P6-T04] Search Index Lazy Load & Version Check Guard === */
/* [95+ L2] 搜索索引改为懒加载：首屏不拉 search-index.json，只在用户第一次
   触发搜索（输入框 focus/input、FAB、页脚入口）时由 ensureSearchIndex() 发起
   一次请求；同一份 Promise 防重复；JSON 不可用（file://、断网、版本不一致）
   时降级为原版静态 DOM 全文检索，不报错、不展示虚假零结果。
   [R2-O001/O002/O003/O016] 版本不一致清 Promise 并有界冷却重试（请求
   cache:'no-store'）；脚本/索引版本状态拆字段，脚本不匹配与 app 守护同口径
   只刷新一次、仍不一致则 DOM 降级不拉索引；索引缺 buildVersion 不算已验证；
   成功复位 degradedToDom；搜索横幅走独立 #search-banner，不与 part-16 的
   #stale-banner 争用（样式由 main.css 与 #stale-banner 共用选择器）。
   注意：本模板内禁止反引号与美元花括号，verify-parity 靠抽取本模板比对。 */
(function () {
  var metaEl = document.querySelector('meta[name="build-version"]');
  var pageVersion = metaEl ? metaEl.getAttribute('content') : (window.__BUILD_VERSION__ || '');
  var searchJsVersion = typeof window.__SEARCH_JS_VERSION__ === 'string' ? window.__SEARCH_JS_VERSION__ : pageVersion;
  var scriptMatched = !(pageVersion && searchJsVersion && pageVersion !== searchJsVersion);

  window.__SEARCH_INDEX_STATUS__ = {
    source: window.__MONOLITH_MODE__ ? 'inline-monolith' : 'pending',
    scriptVersionMatched: scriptMatched,
    indexVersionMatched: false,
    versionMatched: scriptMatched,
    degradedToDom: false
  };
  var status = window.__SEARCH_INDEX_STATUS__;
  function syncVersionMatched() {
    status.versionMatched = Boolean(status.scriptVersionMatched && status.indexVersionMatched);
  }

  /* [R2-O016] 搜索横幅独立容器：运行时自建 #search-banner（仿 part-05 的
     #issue-load-status），插在 .tabs 之后；show/clear 只动自己的元素，
     part-16 每分钟更新 #stale-banner 不再隐藏/覆盖搜索提示。 */
  function searchBannerEl() {
    var el = document.getElementById('search-banner');
    if (el) { return el; }
    el = document.createElement('div');
    el.id = 'search-banner';
    el.setAttribute('role', 'status');
    el.hidden = true;
    var tabs = document.querySelector('.tabs');
    if (tabs && tabs.parentNode) {
      tabs.parentNode.insertBefore(el, tabs.nextSibling);
    } else if (document.body) {
      document.body.insertBefore(el, document.body.firstChild);
    }
    return el;
  }
  function showSearchBanner(text) {
    var banner = searchBannerEl();
    banner.hidden = false;
    banner.textContent = text;
  }
  function hideSearchBanner() {
    var banner = document.getElementById('search-banner');
    if (banner) { banner.hidden = true; }
  }

  /* [95+ fix F44/I60] 索引拉取失败降级时给可见提示。只显示一次；
     网络恢复后下次搜索成功时清掉横幅（只清自己的 #search-banner）。 */
  var fetchFailBannerText = '搜索索引加载失败，已切换为本页静态正文检索。';
  var fetchFailBannerShown = false;
  function showFetchFailBannerOnce() {
    if (fetchFailBannerShown) { return; }
    fetchFailBannerShown = true;
    showSearchBanner(fetchFailBannerText);
  }
  function clearFetchFailBanner() {
    if (!fetchFailBannerShown) { return; }
    fetchFailBannerShown = false;
    hideSearchBanner();
  }

  /* monolith：索引已内联，part-09 直接用 __INLINE_SEARCH_INDEX__，不发请求。 */
  if (window.__MONOLITH_MODE__) {
    status.indexVersionMatched = true;
    syncVersionMatched();
    return;
  }
  /* file:// 下无服务端版本可比对：不发请求，避免控制台报错，DOM 检索即全部。 */
  if (window.location.protocol === 'file:') {
    status.source = 'dom-fallback-network-or-file';
    status.degradedToDom = true;
    return;
  }

  /* [R2-O002] 脚本版本不匹配：与 app 守护同口径——同一 HTML 版本只自动
     刷新一次（共用 bosen_ver_reload_ 记账键，防两守护各刷一次）；刷新后
     仍不一致则 DOM 降级，ensureSearchIndex 直接 resolve null、不拉索引，
     旧脚本不按旧结构解析新索引。 */
  var scriptDegraded = false;
  if (!scriptMatched) {
    var reloaded = false;
    try {
      var rk = 'bosen_ver_reload_' + pageVersion;
      if (!sessionStorage.getItem(rk)) {
        sessionStorage.setItem(rk, '1');
        reloaded = true;
        location.reload();
      }
    } catch (e) {}
    if (!reloaded) {
      scriptDegraded = true;
      status.source = 'dom-fallback-script-version-mismatch';
      status.degradedToDom = true;
    }
  }

  /* 懒加载入口：返回 Promise<索引对象|null>；同一份 Promise 防重复发起；
     网络失败清 promise 以便下次触发重试；[R2-O001] 版本不一致同样清
     promise，但有界冷却重试：本会话最多 3 次、两次间隔至少 45 秒，
     请求 cache:'no-store'，避免反复拿到同一份缓存旧索引。 */
  function validSearchIndex(idx) {
    if (!idx || typeof idx !== 'object' || !Array.isArray(idx.entries)) { return false; }
    /* R2-O229: an empty index is never legitimate here; reject it
       before it can enter the verified cache and suppress the DOM
       fallback for the whole session. */
    if (idx.entries.length === 0) { return false; }
    if ('totalEntries' in idx && idx.totalEntries !== idx.entries.length) { return false; }
    var req = ['type', 'date', 'anchorId', 'title', 'text'];
    var opt = ['ds', 'group', 'moreBtnId', 'moduleId', 'viewId', 'issueId'];
    /* R2-O228: entry.type must hit the known enum (kept in sync
       with the part-09.js copy); unknown/empty types are silently
       skipped downstream, so they invalidate the index here.
       Optional fields stay type-guarded only when present. */
    /* R2-O307: null-prototype table + hasOwnProperty, so
       'constructor'/'toString'/'__proto__' cannot pass the
       whitelist via Object.prototype inheritance. */
    var types = Object.assign(Object.create(null),
      { 'issue': 1, 'issue-section': 1, 'breaking': 1,
        'collection': 1, 'anime': 1, 'agent': 1, 'extra': 1, 'tutorial': 1 });
    for (var i = 0; i < idx.entries.length; i++) {
      var e = idx.entries[i];
      if (!e || typeof e !== 'object' || Array.isArray(e)) { return false; }
      if (!Object.prototype.hasOwnProperty.call(types, e.type)) { return false; }
      for (var r = 0; r < req.length; r++) {
        if (typeof e[req[r]] !== 'string') { return false; }
      }
      for (var o = 0; o < opt.length; o++) {
        if (opt[o] in e && typeof e[opt[o]] !== 'string') { return false; }
      }
    }
    return true;
  }
  var searchIndexPromise = null;
  var mismatchCount = 0;
  var lastMismatchAt = 0;
  var MISMATCH_MAX = 3;
  var MISMATCH_COOLDOWN_MS = 45000;
  window.ensureSearchIndex = function () {
    if (window.__VERIFIED_SEARCH_INDEX__) return Promise.resolve(window.__VERIFIED_SEARCH_INDEX__);
    if (searchIndexPromise) return searchIndexPromise;
    if (scriptDegraded) return Promise.resolve(null);
    if (!pageVersion || typeof window.fetch !== 'function') return Promise.resolve(null);
    if (mismatchCount >= MISMATCH_MAX) return Promise.resolve(null);
    if (lastMismatchAt && (Date.now() - lastMismatchAt) < MISMATCH_COOLDOWN_MS) {
      return Promise.resolve(null);
    }
    /* R2-O130: hard 15s timeout (covers headers and res.json()
       body read) so a hung request rejects into the catch below,
       clearing the promise for a later retry instead of pinning
       search in its loading state. Prefer part-05's shared
       __fetchWithTimeout (app.js loads first); local
       AbortController fallback if it is absent. */
    var fetchIdx = (typeof window.__fetchWithTimeout === 'function')
      ? function (u, o) { return window.__fetchWithTimeout(u, o, 15000); }
      : function (u, o) {
          if (typeof AbortController !== 'function') { return window.fetch(u, o); }
          var ctrl = new AbortController();
          var opts = { cache: o.cache, signal: ctrl.signal };
          var timer = setTimeout(function () { ctrl.abort(); }, 15000);
          /* R2-O235: same body-settle timer release as part-05. */
          return window.fetch(u, opts).then(function (res) {
            ['text', 'json', 'arrayBuffer', 'blob'].forEach(function (m) {
              if (!res || typeof res[m] !== 'function') { return; }
              var orig = res[m].bind(res);
              try {
                res[m] = function () {
                  var pr;
                  try { pr = orig.apply(null, arguments); }
                  catch (e) { clearTimeout(timer); throw e; }
                  return Promise.resolve(pr).then(
                    function (v) { clearTimeout(timer); return v; },
                    function (e) { clearTimeout(timer); throw e; });
                };
              } catch (e) { /* read-only: expiry stays a no-op */ }
            });
            return res;
          }, function (err) { clearTimeout(timer); throw err; });
        };
    /* [2026-12-26 拆索引] search-index.json 现为分片清单：先拉清单，
       再并行拉 data/search/*.json 分片，按清单顺序合并 entries
       （顺序与拆分前整文件一致，排序/首条不变）。任一分片版本或
       结构不对按版本不一致同路降级；网络失败走 catch 横幅降级。 */
    function fetchJsonChecked(url) {
      return fetchIdx(url, {cache:'no-store'}).then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      });
    }
    var mismatchSentinel = { __searchMismatch: true };
    searchIndexPromise = fetchJsonChecked('./data/search-index.json?v=' + encodeURIComponent(pageVersion))
      .then(function (manifest) {
        if (!manifest || manifest.buildVersion !== pageVersion
            || !Array.isArray(manifest.shards) || manifest.shards.length === 0
            || typeof manifest.totalEntries !== 'number') {
          return mismatchSentinel;
        }
        var sum = 0;
        for (var si = 0; si < manifest.shards.length; si++) {
          var sh = manifest.shards[si];
          if (!sh || typeof sh.file !== 'string'
              || !/^data\/search\/[a-z0-9-]+\.json$/.test(sh.file)
              || typeof sh.totalEntries !== 'number' || sh.totalEntries <= 0) {
            return mismatchSentinel;
          }
          sum += sh.totalEntries;
        }
        if (sum !== manifest.totalEntries) return mismatchSentinel;
        return Promise.all(manifest.shards.map(function (sh) {
          return fetchJsonChecked('./' + sh.file + '?v=' + encodeURIComponent(pageVersion))
            .then(function (part) {
              if (!part || part.buildVersion !== pageVersion
                  || !Array.isArray(part.entries)
                  || part.totalEntries !== sh.totalEntries
                  || part.entries.length !== sh.totalEntries) {
                return mismatchSentinel;
              }
              return part.entries;
            });
        })).then(function (parts) {
          var merged = [];
          for (var pi = 0; pi < parts.length; pi++) {
            if (parts[pi] === mismatchSentinel) return mismatchSentinel;
            merged = merged.concat(parts[pi]);
          }
          for (var qi = 0; qi < merged.length; qi++) {
            if (!merged[qi] || typeof merged[qi]._seq !== 'number') {
              return mismatchSentinel;
            }
          }
          merged.sort(function (a, b) { return a._seq - b._seq; });
          return { buildVersion: pageVersion,
                   totalEntries: manifest.totalEntries, entries: merged };
        });
      })
      .then(function (idx) {
        if (idx === mismatchSentinel) idx = null;
        /* [R2-O002] 索引 buildVersion 必须恰等于页面版本才算已验证，
           缺字段同样不通过。 [R2-O127] 版本对上还不够：写入已验证
           缓存前全量逐条验结构（entries 数组、必填/可选字段类型、
           totalEntries 对账），坏索引按版本不一致同路处理（清
           promise、冷却、DOM 降级），绝不进 __VERIFIED_SEARCH_INDEX__，
           否则每次重试都拿同一份坏索引抛错、降级进不去。 */
        if (!idx || idx.buildVersion !== pageVersion || !validSearchIndex(idx)) {
          searchIndexPromise = null;
          mismatchCount++;
          lastMismatchAt = Date.now();
          status.source = 'dom-fallback-version-mismatch';
          status.indexVersionMatched = false;
          syncVersionMatched();
          status.degradedToDom = true;
          return null;
        }
        window.__VERIFIED_SEARCH_INDEX__ = idx;
        status.source = 'json-verified';
        status.indexVersionMatched = true;
        syncVersionMatched();
        /* [R2-O003] 恢复成功复位降级标志（脚本不匹配时走不到这里，
           scriptDegraded 已在入口拦截，不会误报未降级）。 */
        status.degradedToDom = false;
        clearFetchFailBanner();
        return idx;
      })
      .catch(function () {
        searchIndexPromise = null;
        status.source = 'dom-fallback-network-or-file';
        status.indexVersionMatched = false;
        syncVersionMatched();
        status.degradedToDom = true;
        showFetchFailBannerOnce();
        return null;
      });
    return searchIndexPromise;
  };
})();
