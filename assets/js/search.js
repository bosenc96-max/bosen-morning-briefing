window.__SEARCH_JS_VERSION__ = "v6-a-4fc6008e";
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
                m = txt.match(/AQI\s*(峰值|最高值|最大值)\s*(\d+(?:\.\d+)?)/);
                if (m) { label = 'AQI ' + m[1]; value = m[2]; end = m.index + m[0].length; }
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
              var qualM = (txt.slice(Math.max(0, m.index - 16), m.index) + ' ' + txt.slice(end, end + 32)).match(/(过去24小时|24小时|日均|均值|最大值|截至\d{1,2}:\d{2}|\d{1,2}:\d{2}\s*时刻值|今晨|午后)/);
              if (qualM && label.indexOf('峰值') < 0) { face += '（' + qualM[1].replace(/\s+/g, '') + '）'; }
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
          {
            var clauseRe = /(降水概率|降雪概率)((?:(?!降水概率|降雪概率)[^。；，,）)])*)/g, cm, invalidLabels = {};
            while ((cm = clauseRe.exec(cond)) !== null) {
              sawProb = true;
              var rest = cm[2].split(/降水概率|降雪概率/)[0];
              var vals = [], invalid = false, seg;
              var segRe = /^\s*(约|仅)?\s*(?:\d{1,2}:\d{2}\s*起?|\d+\s*[–—\-~～]\s*\d+\s*时\s*起?|\d+\s*时\s*起?)?\s*(\d+(?:\.\d+)?)\s*%(?:\s*[–—\-~～至]\s*(\d+(?:\.\d+)?)\s*%?)?|^\s*(约|仅)?\s*(?:\d{1,2}:\d{2}\s*起?|\d+\s*[–—\-~～]\s*\d+\s*时\s*起?|\d+\s*时\s*起?)?\s*(\d+(?:\.\d+)?)\s*[–—\-~～至]\s*(\d+(?:\.\d+)?)\s*%/;
              while ((seg = segRe.exec(rest)) !== null) {
                var a = Number(seg[2] !== undefined ? seg[2] : seg[5]);
                var b = Number(seg[3] !== undefined ? seg[3] : (seg[6] !== undefined ? seg[6] : a));
                if (a >= 0 && a <= 100 && b >= 0 && b <= 100 && a <= b) { vals.push(a, b); } else { invalid = true; }
                if (seg[1] === '约' || seg[4] === '约') { approxByLabel[cm[1]] = true; }
                rest = rest.slice(seg[0].length);
                var sep = /^\s*[、；;]\s*/.exec(rest);
                if (!sep) { break; }
                rest = rest.slice(sep[0].length);
                if (/^(降水概率|降雪概率)/.test(rest)) { break; }
              }
              if (invalid) { invalidLabels[cm[1]] = true; }
              else if (vals.length && !invalidLabels[cm[1]]) { if (!byLabel[cm[1]]) { byLabel[cm[1]] = []; labelOrder.push(cm[1]); } byLabel[cm[1]] = byLabel[cm[1]].concat(vals); }
            }
            for (var il in invalidLabels) { delete byLabel[il]; }
            labelOrder = labelOrder.filter(function (l) { return byLabel[l] && byLabel[l].length; });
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
          /* cond capped at 120 chars (2026-12-26): precipitation/AQI
             facts may sit in .wx-detail; face extraction reads both. */
          var detailEl = card.querySelector('.wx-detail');
          var condFull = detailEl ? cond + detailEl.textContent : cond;
          if (!condEl) {
            /* Plain-paragraph card (041 期起): the detail text lives in
               .wx-more <p>s. Derive the face line from that own text —
               same no-invented-data rule as the .wx-cond path. */
            var moreP = card.querySelector('.wx-more > p');
            cond = moreP ? moreP.textContent : '';
          }
          var parts = [];
          /* cond first; detail only as fallback, else precipitation
             clauses repeat with different qualifiers on the face. */
          var rain = rainOf(cond);
          if (!rain) {
            rain = rainOf(condFull);
            if (rain && rain.indexOf('有降水') !== -1) {
              /* detail fallback can yield 有降水/白天有降水/可能有降水
                 for one fact; keep the most qualified single variant. */
              var rp = rain.split('，'), variants = rp.filter(function (x) {
                return /有降水$/.test(x);
              });
              if (variants.length > 1) {
                var keep = variants.filter(function (x) { return /可能|附近/.test(x); })[0] ||
                           variants.filter(function (x) { return /白天|夜间/.test(x); })[0] ||
                           variants[0];
                rain = rp.filter(function (x) {
                  return !/有降水$/.test(x) || x === keep;
                }).join('，');
              }
            }
          }
          if (rain) { parts.push(rain); }
          var aqi = aqiOf(card);
          if (!aqi && !condEl && cond) {
            var am = cond.match(/AQI\s*(约\s*)?(\d+(?:\.\d+)?)/);
            if (am && validAqi(am[2])) { aqi = 'AQI ' + (am[1] ? '约 ' : '') + am[2]; }
          }
          if (aqi) { parts.push(aqi); }
          /* No .wx-cond: anchor after .wx-temp, never at the card top
             (041 期按钮曾被顶到城市名上方）。 */
          var anchor = condEl || card.querySelector('.wx-temp');
          /* R2-O278-R1: a retry after throwing between the face and
             actions inserts must reuse the existing .wx-face as the
             anchor (never insert a second summary) yet still add the
             missing actions below. */
          var existingFace = card.querySelector('.wx-face');
          if (existingFace) { anchor = existingFace; }
          else if (parts.length && anchor) {
            var face = document.createElement('p');
            face.className = 'wx-face';
            face.textContent = parts.join(' · ');
            anchor.parentNode.insertBefore(face, anchor.nextSibling);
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
          var detailEl2 = card.querySelector('.wx-detail');
          if (detailEl2) { condText += ' ' + detailEl2.textContent.replace(/\s+/g, ' ').trim(); }
          var hiMissing = /(?:当日|今日)?最高[^，。；]{0,6}(?:未查到|未查|不详|未知)/.test(condText) ||
                          /最高[^，。；]{0,6}(?:未查到|未查|不详|未知)/.test(tempText);
          var loMissing = /(?:当日|今日|夜间)?最低[^，。；]{0,6}(?:未查到|未查|不详|未知)/.test(condText) ||
                          /最低[^，。；]{0,6}(?:未查到|未查|不详|未知)/.test(tempText);
          var bothMissing = /(?:气温|温度)[^，。；]{0,6}(?:未查到|未查|不详|未知)/.test(condText + ' ' + tempText);
          var wxSide = '(约\\s*)?([+\\-−]?\\d+(?:\\.\\d+)?)(?:\\s*至\\s*([+\\-−]?\\d+(?:\\.\\d+)?))?\\s*°\\s*C?';
          var m = tempText.match(new RegExp(wxSide + '\\s*/\\s*' + wxSide, 'i'));
          var lo = null, hi = null, loApprox = false, hiApprox = false;
          if (m) {
            var vals = [m[2], m[3], m[5], m[6]].filter(Boolean).map(function (v) {
              return parseFloat(v.replace('−', '-'));
            }).filter(isFinite);
            if (vals.length >= 2) {
              lo = Math.min.apply(null, vals);
              hi = Math.max.apply(null, vals);
              loApprox = hiApprox = !!(m[1] || m[3] || m[4] || m[6]);
            }
          }
          /* 057: cond 里「白天实测最高未查到」指实测值缺失, 温度行已有
             预报最高/最低时不判缺失; 真缺失时温度行本身解析不出 lo/hi,
             仍走下面的缺失分支. */
          if (lo === null || hi === null) {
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
            row.addEventListener('click', (function (targetCard, secId) {
              return function () {
                if (secId && window.history && typeof window.history.replaceState === 'function') {
                  try { window.history.replaceState(null, '', '#' + secId); } catch (_) {}
                }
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
            })(it.card, sec.id));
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

          /* Daily Minimalist Visual Plate (1 bespoke MUJI print per issue, deterministic SVG seal fallback) */
          var BESPOKE_COVERS = {
            '001': { src: './images/covers/001.webp', caption: '11月1日辽宁正式开栓供热，窗外降温刮风，屋里第一次暖起来。', alt: '第 001 期版画' },
            '002': { src: './images/covers/002.webp', caption: '11月2日京都小雨，秋雨落在寺院檐前的红枫上。', alt: '第 002 期版画' },
            '003': { src: './images/covers/003.webp', caption: '11月3日鞍山晴天回暖，候鸟向南，风筝也飞起来了。', alt: '第 003 期版画' },
            '004': { src: './images/covers/004.webp', caption: '11月4日沈阳回暖到18°C，南风把落叶卷上了天，明天就要降温了。', alt: '第 004 期版画' },
            '005': { src: './images/covers/005.webp', caption: '11月5日冷锋过境，沈阳一天从13°C跌到零下，围巾该戴上了。', alt: '第 005 期版画' },
            '006': { src: './images/covers/006.webp', caption: '11月6日霜降最后一天，沈阳晴天也只有2°C，窗角结了霜花，手套该戴上了。', alt: '第 006 期版画' },
            '007': { src: './images/covers/007.webp', caption: '11月7日立冬，沈阳全天零度上下，吃碗热饺子暖暖身子。', alt: '第 007 期版画' },
            '008': { src: './images/covers/008.webp', caption: '11月8日中国空间站将迎来首位外籍航天员，神舟二十四号任务有了新面孔。', alt: '第 008 期版画' },
            '009': { src: './images/covers/009.webp', caption: '11月9日是全国消防日，灭火器放在哪儿、怎么用，今天都确认一遍。', alt: '第 009 期版画' },
            '010': { src: './images/covers/010.webp', caption: '11月10日晚金鸡奖颁奖典礼举行，今晚的舞台属于中国电影。', alt: '第 010 期版画' },
            '011': { src: './images/covers/011.webp', caption: '11月11日双十一，沈阳晴天回暖到17°C，包裹和暖阳一起到了。', alt: '第 011 期版画' },
            '012': { src: './images/covers/012.webp', caption: '11月12日纪念孙中山先生诞辰160周年大会在京举行。', alt: '第 012 期版画' },
            '013': { src: './images/covers/013.webp', caption: '11月13日沈阳鞍山晨间大雾转晴，雾散了就暖和了。', alt: '第 013 期版画' },
            '014': { src: './images/covers/014.webp', caption: '11月14日晚舞剧《牡丹亭》在沈阳盛京大剧院上演第二场。', alt: '第 014 期版画' },
            '015': { src: './images/covers/015.webp', caption: '11月15日狮子座流星雨进入活跃期，今晚抬头也许能看见。', alt: '第 015 期版画' },
            '016': { src: './images/covers/016.webp', caption: '11月16日冷空气南下，沈阳鞍山跌进零下，厚冬装该翻出来了。', alt: '第 016 期版画' },
            '017': { src: './images/covers/017.webp', caption: '11月17日APEC工商峰会在深圳开幕。', alt: '第 017 期版画' },
            '018': { src: './images/covers/018.webp', caption: '11月18日神舟二十四号转运待发。', alt: '第 018 期版画' },
            '019': { src: './images/covers/019.webp', caption: '11月19日沈阳鞍山最高约0°C，卡尔加里大雪初停。', alt: '第 019 期版画' },
            '020': { src: './images/covers/020.webp', caption: '11月20日中俄美元首会晤发表《和平宣言》。', alt: '第 020 期版画' },
            '021': { src: './images/covers/021.webp', caption: '11月21日黎曼猜想证明主张待验证。', alt: '第 021 期版画' },
            '022': { src: './images/covers/022.webp', caption: '11月22日沈阳鞍山回暖近10°C，夜间有小雨。', alt: '第 022 期版画' },
            '023': { src: './images/covers/023.webp', caption: '11月23日卡尔加里冰雾里只有-6°C。', alt: '第 023 期版画' },
            '024': { src: './images/covers/024.webp', caption: '11月24日京都雨中12°C。', alt: '第 024 期版画' },
            '025': { src: './images/covers/025.webp', caption: '11月25日神舟二十四号发射成功。', alt: '第 025 期版画' },
            '026': { src: './images/covers/026.webp', caption: '11月26日神舟二十四号乘组进驻天宫，首次中外太空握手。', alt: '第 026 期版画' },
            '027': { src: './images/covers/027.webp', caption: '11月27日沈阳西风4~5级，京都傍晚转雨。', alt: '第 027 期版画' },
            '028': { src: './images/covers/028.webp', caption: '11月28日沈阳最高仅约2°C、最低约-8°C，断崖式降温。', alt: '第 028 期版画' },
            '029': { src: './images/covers/029.webp', caption: '11月29日沈阳最高约8°C，大幅回暖。', alt: '第 029 期版画' },
            '030': { src: './images/covers/030.webp', caption: '11月30日神舟二十三号凌晨平安回家。', alt: '第 030 期版画' },
            '031': { src: './images/covers/031.webp', caption: '12月1日，十二月第一天。', alt: '第 031 期版画' },
            '032': { src: './images/covers/032.webp', caption: '12月2日冬雪落前，先备好防滑的鞋。', alt: '第 032 期版画' },
            '033': { src: './images/covers/033.webp', caption: '12月3日陪朱诺号走完十年木星之旅的收官一程。', alt: '第 033 期版画' },
            '034': { src: './images/covers/034.webp', caption: '12月4日第十三个国家宪法日。', alt: '第 034 期版画' },
            '035': { src: './images/covers/035.webp', caption: '12月5日世界最快高铁CR450完成设计定型。', alt: '第 035 期版画' },
            '036': { src: './images/covers/036.webp', caption: '12月6日天问二号首次成功对小行星采样。', alt: '第 036 期版画' },
            '037': { src: './images/covers/037.webp', caption: '大雪 · 五城冬晨版画', alt: '第 037 期 大雪五城冬晨极简版画' },
            '038': { src: './images/covers/038.webp', caption: '12月8日，大雪次日，仲冬初晨。', alt: '第 038 期版画' },
            '039': { src: './images/covers/039.webp', caption: '12月9日，商业核聚变「洪荒70」稳态运行突破万秒，冬夜里点起一圈人造太阳。', alt: '第 039 期版画' },
            '040': { src: './images/covers/040.webp', caption: '12月10日，雪落晴窗，空椅旁两杯茶，一杯还冒着热气——四季走完，最后一页合上。', alt: '第 040 期版画' },
            '041': { src: './images/covers/041.webp', caption: '12月11日，双子座流星划过辽沈雪夜，村庄暖窗亮着。', alt: '第 041 期版画' },
            '042': { src: './images/covers/042.webp', caption: '12月12日，雪山之下粮仓蓄满，朱砂门与冬阳相望。', alt: '第 042 期版画' },
            '043': { src: './images/covers/043.webp', caption: '12月13日，雪山之上流星划过，朱砂小门与蛾眉月相望。', alt: '第 043 期版画' },
            '044': { src: './images/covers/044.webp', caption: '12月14日，流星划过雪山，微弯木梁下朱砂灯笼守望。', alt: '第 044 期版画' },
            '045': { src: './images/covers/045.webp', caption: '冰河裂开一道深蓝水道，朱红日轮贴着远山，流星雨极大后夜的余光划过冬空。', alt: '第 045 期版画' },
            '046': { src: './images/covers/046.webp', caption: '12月16日，蛾眉月旁土星微光，云层横贯雪原，山脚朱砂灯笼守着离火。', alt: '第 046 期版画' },
            '047': { src: './images/covers/047.webp', caption: '12月17日，上弦月高悬，土星微光在左下方，烟带横过雪山，山脚湖面映着月光。', alt: '第 047 期版画' },
            '048': { src: './images/covers/048.webp', caption: '12月18日，渐盈凸月高悬，土星在月下，风纹横过雪原，远山一轮朱砂小日。', alt: '第 048 期版画' },
            '049': { src: './images/covers/049.webp', caption: '12月19日，天下有山，雪原退向远山，渐盈凸月与土星高悬，远处一轮朱砂小日。', alt: '第 049 期版画' },
            '050': { src: './images/covers/050.webp', caption: '12月20日，雷在天上，雪岭层层，渐盈凸月近毕宿五，远处一轮朱砂小日。', alt: '第 050 期版画' },
            '051': { src: './images/covers/051.webp', caption: '12月21日，冬至前夜，明出地上，朱砂小日初升，渐盈凸月高悬，松岭覆雪。', alt: '第 051 期版画' },
            '052': { src: './images/covers/052.webp', caption: '12月22日，冬至正日，明入地中，朱砂小日沉入雪岭，渐盈凸月高悬，松岭覆雪。', alt: '第 052 期版画' },
            '053': { src: './images/covers/053.webp', caption: '12月23日，冬至后一日，朱砂小日沉雪岭，雾锁辽沈，松岭覆雪。', alt: '第 053 期版画' },
            '054': { src: './images/covers/054.webp', caption: '12月24日，平安夜，冷月沉雪原，松枝覆雪，远处一点红灯。', alt: '第 054 期版画' },
            '055': { src: './images/covers/055.webp', caption: '12月25日，圣诞节，雪原一棵圣诞树，红星红果，亏凸月高悬。', alt: '第 055 期版画' },
            '056': { src: './images/covers/056.webp', caption: '12月26日，节礼日，雪地礼盒红丝带松开，亏凸月高悬，松枝在侧。', alt: '第 056 期版画' },
            '057': { src: './images/covers/057.webp', caption: '12月27日，寒潮退场，冰湖裂纹，亏凸月高悬，雪松枝与远岸红亭。', alt: '第 057 期版画' },
            '058': { src: './images/covers/058.webp', caption: '12月28日，岁末回温，冰湖裂纹，亏凸月近火星，雪松枝与远岸红亭。', alt: '第 058 期版画' },
            '059': { src: './images/covers/059.webp', caption: '12月29日，岁末红灯笼，冰河裂纹，晚升亏凸月，明日雪意。', alt: '第 059 期版画' },
            '060': { src: './images/covers/060.webp', caption: '12月30日，红灯笼，冰河裂纹，晚升亏凸月，寒潮将至。', alt: '第 060 期版画' }
          };
          var issueDateEl = panel.querySelector('.issue-date');
          var issueDateTxt = issueDateEl ? issueDateEl.textContent.replace(/\s+/g, ' ').trim() : '';
          var numMatch = issueDateTxt.match(/第\s*(\d{2,3})\s*期/);
          var dateMatch = issueDateTxt.match(/(\d{4})年(\d{1,2})月(\d{1,2})日/);
          var issueNo = numMatch ? numMatch[1].padStart(3, '0') : '';
          if (!issueNo && dateMatch) { var dnum = Math.round((Date.UTC(+dateMatch[1], +dateMatch[2] - 1, +dateMatch[3]) - Date.UTC(2026, 10, 1)) / 86400000) + 1; if (dnum > 0) { issueNo = String(dnum).padStart(3, '0'); } }
          var dateShort = (issueDateTxt.match(/\d{4}[-年]\d{1,2}[-月]\d{1,2}/) || [''])[0];
          if (issueNo && !fp.querySelector('.ed-issue-plate')) {
            var plate = document.createElement('figure');
            plate.className = 'ed-issue-plate';
            var bespoke = BESPOKE_COVERS[issueNo];
            if (bespoke) {
              var img = document.createElement('img');
              img.className = 'ed-plate-img';
              img.src = bespoke.src;
              img.width = 960;
              img.height = 380;
              img.alt = bespoke.alt;
              img.loading = 'lazy';
              img.decoding = 'async';
              img.onerror = function () { img.remove(); plate.classList.add('ed-plate-noimg'); var fb = document.createElement('div'); fb.className = 'ed-plate-svg-wrap'; fb.setAttribute('aria-hidden', 'true'); fb.innerHTML = '<svg class="ed-plate-svg" viewBox="0 0 640 160" width="640" height="160" preserveAspectRatio="xMidYMid slice"><rect x="0" y="0" width="640" height="160" class="ed-plate-bg"></rect><circle cx="320" cy="48" r="15" class="ed-plate-sun"></circle><path d="M 36 134 L 220 78 L 316 112 L 430 64 L 604 134" fill="none" class="ed-plate-ink" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"></path><line x1="36" y1="134" x2="604" y2="134" class="ed-plate-rule" stroke-width="1"></line></svg>'; plate.insertBefore(fb, plate.firstChild); };
              plate.appendChild(img);
            } else {
              /* Deterministic pure-MUJI geometric woodblock seal (zero external assets) */
              var seed = parseInt(issueNo, 10) || 1;
              var sunX = 110 + ((seed * 73) % 420);
              var peak1 = 150 + ((seed * 37) % 140);
              var peak2 = 340 + ((seed * 53) % 180);
              var svgBox = document.createElement('div');
              svgBox.className = 'ed-plate-svg-wrap';
              svgBox.setAttribute('aria-hidden', 'true');
              svgBox.innerHTML =
                '<svg class="ed-plate-svg" viewBox="0 0 640 160" width="640" height="160" preserveAspectRatio="xMidYMid slice">' +
                  '<rect x="0" y="0" width="640" height="160" class="ed-plate-bg"></rect>' +
                  '<circle cx="' + sunX + '" cy="48" r="15" class="ed-plate-sun"></circle>' +
                  '<path d="M 36 134 L ' + peak1 + ' 78 L ' + (peak1 + 96) + ' 112 L ' + peak2 + ' 64 L 604 134" fill="none" class="ed-plate-ink" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"></path>' +
                  '<line x1="36" y1="134" x2="604" y2="134" class="ed-plate-rule" stroke-width="1"></line>' +
                '</svg>';
              plate.appendChild(svgBox);
            }
            var cap = document.createElement('figcaption');
            cap.className = 'ed-plate-cap';
            cap.innerHTML = '<span>版画 · 第 ' + issueNo + ' 期</span><span>' + (bespoke ? bespoke.caption : (dateShort || '朝间印记')) + '</span>';
            plate.appendChild(cap);
            fp.appendChild(plate);
          }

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
              var sm = (skyEl.textContent || '').match(/综合评级[：:]\s*([^\s（(，。]+)/) || (skyEl.textContent || '').match(/今晚观星[：:]\s*(适合|一般|不适合)/);
              if (sm) {
                var cloudM = (skyEl.textContent || '').match(/云量\s*(均值|最差值|最高|最低|峰值)?\s*(约|近|高达)?\s*(\d+(?:\.\d+)?%(?:\s*[–—\-~～]\s*\d+(?:\.\d+)?%?)?)/);
                chips.push({
                  dot: 'is-mint',
                  text: '当晚观星：' + sm[1] + (cloudM ? '（云量' + (cloudM[1] || '') + (cloudM[2] || '') + ' ' + cloudM[3] + '）' : '') + ' ↓',
                  target: skyCard || astroSec
                });
              }
            }
            var guaEl = astroSec.querySelector('.astro--gua') || astroSec.querySelector('.astro');
            var guaH3 = guaEl ? guaEl.querySelector('h3') : null;
            var moonEl = astroSec.querySelector('.moon-plate');
            var guaName = '';
            if (guaH3) {
              var gm = (guaH3.textContent || '').match(/(?:今日|当日)一卦[：:]\s*(第\s*\d+\s*卦\s*[^（(，。\s]+|[^（(，。\s]+)/);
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
            btn.addEventListener('click', (function (sec, navEl, pillarId, targetPanel) {
              return function () {
                var curFocus = targetPanel.getAttribute('data-ed-focus') || 'all';
                if (curFocus !== 'all') {
                  /* Already in focus mode: switch focus cleanly to tapped pillar */
                  if (typeof window.__applyPillarFocus === 'function') {
                    window.__applyPillarFocus(targetPanel, pillarId, true);
                  }
                  setPillarActiveState(strip, pillarId);
                  return;
                }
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
            })(target, nav, p.id, panel));
            strip.appendChild(btn);
          }

          var tools = nav.querySelector('.secnav-tools');
          if (tools) {
            nav.insertBefore(strip, tools);
          }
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

          /* Chapter 4: Zero-Backend Lightweight Sync Code (YM1-...) */
          function toB64Url(str) {
            var bytes = encodeURIComponent(str).replace(/%([0-9A-F]{2})/g, function (_, p1) {
              return String.fromCharCode(parseInt(p1, 16));
            });
            return btoa(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
          }
          function fromB64Url(b64) {
            var s = String(b64 || '').replace(/-/g, '+').replace(/_/g, '/');
            while (s.length % 4) { s += '='; }
            var bin = atob(s);
            var out = '';
            for (var i = 0; i < bin.length; i++) {
              out += '%' + ('00' + bin.charCodeAt(i).toString(16)).slice(-2);
            }
            return decodeURIComponent(out);
          }
          function exportSyncCode() {
            var payload = { v: 1 };
            try {
              var th = localStorage.getItem('briefing-theme');
              if (th === 'dark' || th === 'light') { payload.t = th; }
              var hm = localStorage.getItem('bosen-wx-home');
              if (hm) { payload.h = hm; }
              var tcRaw = localStorage.getItem('bosen-tut-check-v1');
              if (tcRaw) {
                var tcObj = JSON.parse(tcRaw);
                var doneIdx = [];
                for (var k in tcObj) {
                  if (tcObj[k]) {
                    var km = /^tc-(\d+)$/.exec(k);
                    if (km) { doneIdx.push(parseInt(km[1], 10)); }
                  }
                }
                payload.c = doneIdx;
              }
              /* Keep the single most recent reading position */
              var posKeys = [];
              for (var li = 0; li < localStorage.length; li++) {
                var lk = localStorage.key(li);
                if (lk && lk.indexOf('bosen-read-pos:') === 0) { posKeys.push(lk); }
              }
              posKeys.sort(function (a, b) { var da = (a.match(/\d{4}-\d{2}-\d{2}/) || [''])[0], db = (b.match(/\d{4}-\d{2}-\d{2}/) || [''])[0]; return da < db ? -1 : (da > db ? 1 : (a < b ? -1 : 1)); });
              try { var rl = JSON.parse(localStorage.getItem('bosen-read-last') || 'null'); if (rl && rl.k) { payload.p = [rl.k, rl.s || '']; } } catch (_) {}
              if (!payload.p && posKeys.length) {
                var lastK = posKeys[posKeys.length - 1];
                payload.p = [lastK.slice('bosen-read-pos:'.length), localStorage.getItem(lastK) || ''];
              }
            } catch (_) { return null; }
            return 'YM1-' + toB64Url(JSON.stringify(payload));
          }
          function importSyncCode(raw) {
            var clean = String(raw || '').trim();
            if (clean.indexOf('YM1-') !== 0) { return { ok: false, msg: '格式不正确：同步码应以 YM1- 开头。' }; }
            var data = null;
            try { data = JSON.parse(fromB64Url(clean.slice(4))); } catch (_) { data = null; }
            if (!data || typeof data !== 'object' || data.v !== 1) { return { ok: false, msg: '同步码解析失败，请检查是否完整复制。' }; }
            var writes = []; var applied = []; var effects = []; var skipped = []; if ('t' in data && data.t !== 'dark' && data.t !== 'light') skipped.push('主题无效'); if ('h' in data && ['鞍山','卡尔加里','沈阳','京都','海斯'].indexOf(data.h) < 0) skipped.push('常驻城市无效'); if ('c' in data && !(Array.isArray(data.c) && data.c.every(function (v) { return Number.isInteger(v) && v >= 0 && v < 198; }))) skipped.push('教程进度无效'); if ('p' in data && !applied.length && writes.length === 0) {}
            if (data.t === 'dark' || data.t === 'light') { writes.push(['briefing-theme', data.t]); applied.push(data.t === 'dark' ? '深色主题' : '浅色主题'); effects.push(function () { document.documentElement.classList.toggle('dark', data.t === 'dark'); document.documentElement.classList.toggle('light', data.t !== 'dark'); paintMobTheme(); }); }
            if (['鞍山','卡尔加里','沈阳','京都','海斯'].indexOf(data.h) >= 0) { writes.push(['bosen-wx-home', data.h]); applied.push('常驻城市「' + data.h + '」'); effects.push(function () { home = data.h; markHome(home, document); syncWxBandHome(home); }); }
            if (Array.isArray(data.c) && data.c.every(function (v) { return Number.isInteger(v) && v >= 0 && v < 198; })) { var tcMap = {}; for (var ci = 0; ci < data.c.length; ci++) { tcMap['tc-' + data.c[ci]] = true; } writes.push(['bosen-tut-check-v1', JSON.stringify(tcMap)]); applied.push('教程进度 ' + Object.keys(tcMap).length + ' 项'); }
            if (Array.isArray(data.p) && data.p.length === 2 && typeof data.p[0] === 'string' && /^(view-|issue-)?(\d{4})[-年](\d{1,2})[-月](\d{1,2})日?$/.test(data.p[0]) && typeof data.p[1] === 'string' && /^[\w-]{1,80}$/.test(data.p[1])) {
              var pm = String(data.p[0]).match(/(\d{4})[-年](\d{1,2})[-月](\d{1,2})/); var pKey = pm[1] + '-' + ('0' + pm[2]).slice(-2) + '-' + ('0' + pm[3]).slice(-2);
              var pDate = new Date(pKey + 'T00:00:00Z'); var anchorOk = String(data.p[1]).indexOf('d' + pm[2].padStart(2,'0') + pm[3].padStart(2,'0') + '-') === 0;
              var latestOk = (function(){var b=document.querySelector('#view-latest .copy-link-btn[data-copy-date]');var ld=b?b.getAttribute('data-copy-date'):'';return !!ld && pKey <= ld;})();
              if (!isNaN(pDate.getTime()) && pDate.toISOString().slice(0,10) === pKey && anchorOk && pKey >= '2026-11-01' && latestOk) { writes.push(['bosen-read-pos:' + pKey, String(data.p[1])]); writes.push(['bosen-read-last', JSON.stringify({k:pKey,s:String(data.p[1]),t:Date.now()})]); applied.push('上次阅读位置'); }
            }
            if ('p' in data && applied.indexOf('上次阅读位置') < 0) skipped.push('阅读位置无效');
            if (!writes.length) { return { ok: false, msg: '同步码中无可同步的有效项' + (skipped.length ? '（已跳过：' + skipped.join('、') + '）' : '') + '。' }; }
            var snapshot = [];
            try { for (var wi = 0; wi < writes.length; wi++) { snapshot.push(localStorage.getItem(writes[wi][0])); } } catch (_) { return { ok: false, msg: '同步码有效，但未能保存到本机（存储不可用）。' }; }
            try { for (var wj = 0; wj < writes.length; wj++) { localStorage.setItem(writes[wj][0], writes[wj][1]); } }
            catch (_) { var rbFail = false; for (var wk = writes.length - 1; wk >= 0; wk--) { try { if (snapshot[wk] === null) { localStorage.removeItem(writes[wk][0]); } else { localStorage.setItem(writes[wk][0], snapshot[wk]); } } catch (_) { rbFail = true; } } return { ok: false, msg: rbFail ? '保存失败，部分数据未能恢复。' : '保存失败，已恢复原数据。' }; }
            for (var ei = 0; ei < effects.length; ei++) { effects[ei](); }
            return { ok: true, msg: '已同步：' + applied.join(' · ') + (skipped.length ? '；已跳过：' + skipped.join('、') : '') };
          }
          function buildSyncPanelEl() {
            var det = document.createElement('details');
            det.className = 'ed-sync-panel';
            var sum = document.createElement('summary');
            sum.textContent = '肆 · 跨设备轻量同步（零账号）';
            var body = document.createElement('div');
            body.className = 'ed-sync-body';
            body.innerHTML =
              '<p class="ed-sync-desc">纯本地编码，不上传任何服务器。可同步深浅主题、常驻城市、阅读位置与教程勾选进度。</p>' +
              '<div class="ed-sync-row">' +
                '<button type="button" class="ed-sync-btn ed-sync-export">生成并复制同步码</button>' +
              '</div>' +
              '<input type="text" class="ed-sync-code-out" readonly aria-label="当前设备同步码" placeholder="点击上方按钮生成 YM1-... 同步码" />' +
              '<div class="ed-sync-row">' +
                '<input type="text" class="ed-sync-code-in" aria-label="粘贴其他设备的同步码" placeholder="粘贴 YM1-... 同步码" />' +
                '<button type="button" class="ed-sync-btn ed-sync-import">应用</button>' +
              '</div>' +
              '<div class="ed-sync-status" aria-live="polite"></div>';
            var outInp = body.querySelector('.ed-sync-code-out');
            var inInp = body.querySelector('.ed-sync-code-in');
            var statEl = body.querySelector('.ed-sync-status');
            body.querySelector('.ed-sync-export').addEventListener('click', function () {
              var code = exportSyncCode();
              if (!code) { statEl.textContent = '读取本机数据失败，未生成同步码。'; statEl.className = 'ed-sync-status is-err'; return; }
              outInp.value = code;
              outInp.select();
              var done = function () { statEl.textContent = '已生成并复制同步码（' + code.length + ' 字符）'; statEl.className = 'ed-sync-status is-ok'; };
              var copyFail = function () { statEl.textContent = '已生成同步码，自动复制失败，请手动复制上方同步码。'; statEl.className = 'ed-sync-status is-err'; };
              if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(code).then(done, copyFail);
              } else { copyFail(); }
            });
            body.querySelector('.ed-sync-import').addEventListener('click', function () {
              var res = importSyncCode(inInp.value);
              if (res.ok) { window.dispatchEvent(new CustomEvent('bosen-sync-imported')); }
              statEl.textContent = res.msg;
              statEl.className = 'ed-sync-status ' + (res.ok ? 'is-ok' : 'is-err');
            });
            det.appendChild(sum);
            det.appendChild(body);
            return det;
          }
          window.__bosenSyncCode = { exportCode: exportSyncCode, importCode: importSyncCode, buildUI: buildSyncPanelEl };
          var secSync = document.createElement('div');
          secSync.className = 'ed-cat-group ed-cat-group--foot';
          secSync.appendChild(buildSyncPanelEl());
          drawer.appendChild(secSync);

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

        /* =================================================================
           MUJI 93-Point Full-Site Architecture Engine
           1. Pillar Focus Mode (全部 | 五城 | 世声 | 起居 | 开卷 | 星影)
           2. Non-Destructive Structural Enhancement (Financial SVG Micro-Viz + Broadsheet Lead)
           3. Reading Continuity (per-issue localStorage resume + 2px top progress bar)
           4. Desktop 3-Zone Broadsheet Margin Rail (>=1400px)
           5. Unified MUJI Command Palette (Cmd/Ctrl+K) with Facet Filters
           Zero content mutation; full WCAG/S-07 modal isolation; safe in headless tests.
           ================================================================= */
        var activeFocusByPanel = {};
        var syncMarginRailFn = null;

        function getPanelIssueKey(panel) {
          if (!panel) { return ''; }
          var idm = String(panel.id || '').match(/(\d{4})-(\d{2})-(\d{2})/);
          if (idm) { return idm[1] + '-' + idm[2] + '-' + idm[3]; }
          var dEl = panel.querySelector('.issue-date');
          if (dEl) {
            var m = (dEl.textContent || '').match(/(\d{4})[-年](\d{1,2})[-月](\d{1,2})/);
            if (m) { return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2); }
          }
          return '';
        }

        function getSectionPillarId(sec) {
          if (!sec || !sec.id) { return null; }
          var m = sec.id.match(/-([a-z0-9]+)$/);
          return m ? (SUF_TO_PILLAR[m[1]] || null) : null;
        }

        var FOLD_A_SET = { cities: true, news_market: true, life: true };
        var FOLD_B_SET = { study: true, astro_art: true };

        function matchesFocusTarget(secPid, focusId) {
          if (!focusId || focusId === 'all') { return true; }
          if (focusId === 'fold-a') { return !!FOLD_A_SET[secPid]; }
          if (focusId === 'fold-b') { return !!FOLD_B_SET[secPid]; }
          return secPid === focusId;
        }

        function applyPillarFocus(panel, pid, scrollToFirst) {
          if (!panel || !panel.querySelectorAll) { return; }
          var key = panel.id || 'view-latest';
          var nextPid = (!pid || pid === 'all') ? 'all' : pid;
          activeFocusByPanel[key] = nextPid;
          panel.setAttribute('data-ed-focus', nextPid);

          var secs = panel.querySelectorAll('section.blk[id]');
          var firstShown = null;
          for (var i = 0; i < secs.length; i++) {
            var sec = secs[i];
            var secPid = getSectionPillarId(sec);
            var show = matchesFocusTarget(secPid, nextPid);
            sec.classList.toggle('ed-focus-hidden', !show);
            if (show) {
              sec.removeAttribute('aria-hidden');
              if (!firstShown) { firstShown = sec; }
            } else {
              sec.setAttribute('aria-hidden', 'true');
            }
          }

          /* Sync chapter dividers (.cat-head) so only active pillar/fold dividers remain visible */
          var cats = panel.querySelectorAll('.cat-head');
          for (var c = 0; c < cats.length; c++) {
            if (nextPid === 'all') {
              cats[c].classList.remove('ed-focus-hidden');
              cats[c].removeAttribute('aria-hidden');
              continue;
            }
            var sib = cats[c].nextElementSibling;
            var hasVisible = false;
            while (sib && !(sib.classList && sib.classList.contains('cat-head'))) {
              if (sib.tagName === 'SECTION' && sib.classList && sib.classList.contains('blk') && !sib.classList.contains('ed-focus-hidden')) {
                hasVisible = true;
                break;
              }
              sib = sib.nextElementSibling;
            }
            cats[c].classList.toggle('ed-focus-hidden', !hasVisible);
            if (hasVisible) { cats[c].removeAttribute('aria-hidden'); }
            else { cats[c].setAttribute('aria-hidden', 'true'); }
          }

          /* Update A/B fold switcher & turn-page card */
          var foldBar = panel.querySelector('.ed-fold-switch');
          if (foldBar) {
            var fBtns = foldBar.querySelectorAll('.ed-fold-btn');
            for (var fb = 0; fb < fBtns.length; fb++) {
              var fAct = fBtns[fb].getAttribute('data-fold') === nextPid;
              fBtns[fb].classList.toggle('is-active', fAct);
              fBtns[fb].setAttribute('aria-pressed', fAct ? 'true' : 'false');
            }
          }
          var turnCard = panel.querySelector('.ed-fold-turn');
          if (turnCard) {
            if (nextPid === 'fold-a' || nextPid === 'fold-b') {
              turnCard.hidden = false;
              var tMsg = turnCard.querySelector('.ed-fold-turn-msg');
              var tNext = turnCard.querySelector('.ed-fold-turn-next');
              if (nextPid === 'fold-a') {
                if (tMsg) { tMsg.textContent = 'A 叠 · 晨间主刊（五城 / 世声 / 起居）已阅完'; }
                if (tNext) { tNext.textContent = '翻至 B 叠 · 午后副刊 →'; tNext.setAttribute('data-next-fold', 'fold-b'); }
              } else {
                if (tMsg) { tMsg.textContent = 'B 叠 · 午后副刊（开卷 / 星影）已阅完'; }
                if (tNext) { tNext.textContent = '← 回到 A 叠 · 晨间主刊'; tNext.setAttribute('data-next-fold', 'fold-a'); }
              }
            } else {
              turnCard.hidden = true;
            }
          }

          /* Update focus bar buttons & mobile 1-tap focus button inside panel */
          var bar = panel.querySelector('.ed-focus-bar');
          if (bar) {
            var btns = bar.querySelectorAll('.ed-focus-btn');
            for (var b = 0; b < btns.length; b++) {
              var isAct = btns[b].getAttribute('data-focus') === nextPid;
              btns[b].classList.toggle('is-active', isAct);
              btns[b].setAttribute('aria-pressed', isAct ? 'true' : 'false');
            }
          }
          if (typeof syncMarginRailFn === 'function') { syncMarginRailFn(); }
          if (typeof window.refreshSecnavSpy === 'function') { window.refreshSecnavSpy(); }

          if (scrollToFirst && nextPid !== 'all' && firstShown) {
            var topH = 0;
            try { topH = parseFloat(window.getComputedStyle(document.documentElement).getPropertyValue('--tabs-h')) || 0; } catch (_) {}
            var navEl = panel.querySelector('.secnav');
            var navH = (navEl && navEl.offsetParent !== null && navEl.offsetHeight) ? navEl.offsetHeight : 0;
            var y = Math.max(0, Math.round(window.scrollY + firstShown.getBoundingClientRect().top - (topH + navH + 16)));
            if (window.scrollTo) {
              window.scrollTo({ top: y, behavior: (window.__scrollBehavior ? window.__scrollBehavior() : 'smooth') });
            }
          }
        }

        function clearAllPillarFocus() {
          var panels = document.querySelectorAll('.issue-panel[data-ed-focus], #view-latest[data-ed-focus]');
          for (var i = 0; i < panels.length; i++) {
            if (panels[i].getAttribute('data-ed-focus') && panels[i].getAttribute('data-ed-focus') !== 'all') {
              applyPillarFocus(panels[i], 'all', false);
            }
          }
        }
        window.__clearPillarFocus = clearAllPillarFocus;
        window.__applyPillarFocus = applyPillarFocus;

        /* Native TOC/hash anchors do not call __userNav; reveal target before jump. */
        document.addEventListener('click', function (e) {
          var a = e.target && e.target.closest ? e.target.closest('a[href^="#"]') : null;
          if (!a) { return; }
          var id = decodeURIComponent((a.getAttribute('href') || '').slice(1));
          var sec = id && document.getElementById(id);
          if (!sec || !sec.classList || !sec.classList.contains('ed-focus-hidden')) { return; }
          var panel = sec.closest ? sec.closest('.issue-panel, #view-latest') : null;
          var pid = getSectionPillarId(sec);
          if (panel && pid) { applyPillarFocus(panel, pid, false); }
          else { clearAllPillarFocus(); }
        }, true);

        /* Ensure cross-navigation or hash jumps never land on a focus-hidden section */
        if (typeof window.__userNav === 'function' && !window.__userNav._focusWrapped) {
          var prevUserNav = window.__userNav;
          var focusWrappedNav = function () {
            clearAllPillarFocus();
            return prevUserNav.apply(this, arguments);
          };
          focusWrappedNav._focusWrapped = true;
          focusWrappedNav._pillarWrapped = true;
          window.__userNav = focusWrappedNav;
        }

        function wirePillarFocusBar(panel) {
          if (!panel || !panel.querySelector || panel.querySelector('.ed-focus-bar')) { return; }
          var secs = panel.querySelectorAll('section.blk[id]');
          if (secs.length < 4) { return; }

          var counts = { all: secs.length, 'fold-a': 0, 'fold-b': 0 };
          for (var i = 0; i < secs.length; i++) {
            var pid = getSectionPillarId(secs[i]);
            if (pid) {
              counts[pid] = (counts[pid] || 0) + 1;
              if (FOLD_A_SET[pid]) { counts['fold-a']++; }
              if (FOLD_B_SET[pid]) { counts['fold-b']++; }
            }
          }

          /* A/B Fold Newspaper Switcher (全刊 | A 叠 · 晨间主刊 | B 叠 · 午后副刊) */
          if (!panel.querySelector('.ed-fold-switch') && counts['fold-a'] > 0 && counts['fold-b'] > 0) {
            var foldSw = document.createElement('div');
            foldSw.className = 'ed-fold-switch';
            foldSw.setAttribute('role', 'group');
            foldSw.setAttribute('aria-label', '主副刊分叠阅读');
            var foldDefs = [
              { id: 'all', label: '全刊', sub: counts.all + '栏' },
              { id: 'fold-a', label: 'A 叠 · 晨间主刊', sub: '五城·世声·起居' },
              { id: 'fold-b', label: 'B 叠 · 午后副刊', sub: '开卷·星影' }
            ];
            for (var fd = 0; fd < foldDefs.length; fd++) {
              var fBtn = document.createElement('button');
              fBtn.type = 'button';
              fBtn.className = 'ed-fold-btn' + (foldDefs[fd].id === 'all' ? ' is-active' : '');
              fBtn.setAttribute('data-fold', foldDefs[fd].id);
              fBtn.setAttribute('aria-pressed', foldDefs[fd].id === 'all' ? 'true' : 'false');
              fBtn.innerHTML = '<span class="ed-fold-name">' + foldDefs[fd].label + '</span><span class="ed-fold-sub">' + foldDefs[fd].sub + '</span>';
              fBtn.addEventListener('click', (function (targetPanel, fid) {
                return function () {
                  applyPillarFocus(targetPanel, fid, fid !== 'all');
                };
              })(panel, foldDefs[fd].id));
              foldSw.appendChild(fBtn);
            }
            var fpAnchor = panel.querySelector('.fp-grid');
            if (fpAnchor && fpAnchor.parentNode) {
              fpAnchor.parentNode.insertBefore(foldSw, fpAnchor.nextSibling);
            }

            /* Editorial Turn-Page Card at bottom of panel when in A/B fold mode */
            if (!panel.querySelector('.ed-fold-turn')) {
              var turnEl = document.createElement('div');
              turnEl.className = 'ed-fold-turn';
              turnEl.hidden = true;
              turnEl.innerHTML =
                '<span class="ed-fold-turn-msg"></span>' +
                '<div class="ed-fold-turn-actions">' +
                  '<button type="button" class="ed-fold-turn-next" data-next-fold="fold-b">翻至 B 叠 · 午后副刊 →</button>' +
                  '<button type="button" class="ed-fold-turn-all">查看全刊</button>' +
                '</div>';
              turnEl.querySelector('.ed-fold-turn-next').addEventListener('click', function () {
                var nf = this.getAttribute('data-next-fold') || 'fold-b';
                applyPillarFocus(panel, nf, true);
              });
              turnEl.querySelector('.ed-fold-turn-all').addEventListener('click', function () {
                applyPillarFocus(panel, 'all', false);
              });
              var lastSec = secs[secs.length - 1];
              if (lastSec && lastSec.parentNode) {
                lastSec.parentNode.insertBefore(turnEl, lastSec.nextSibling);
              }
            }
          }

          var bar = document.createElement('div');
          bar.className = 'ed-focus-bar';
          bar.setAttribute('role', 'group');
          bar.setAttribute('aria-label', '板块聚焦阅读');

          var lbl = document.createElement('span');
          lbl.className = 'ed-focus-label';
          lbl.textContent = '聚焦';
          bar.appendChild(lbl);

          var items = [{ id: 'all', label: '全部', count: counts.all }];
          for (var p = 0; p < ED_PILLARS.length; p++) {
            var c = counts[ED_PILLARS[p].id] || 0;
            if (c > 0) {
              items.push({ id: ED_PILLARS[p].id, label: ED_PILLARS[p].short, full: ED_PILLARS[p].full, count: c });
            }
          }

          var track = document.createElement('div');
          track.className = 'ed-focus-track';
          for (var k = 0; k < items.length; k++) {
            var it = items[k];
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'ed-focus-btn' + (it.id === 'all' ? ' is-active' : '');
            btn.setAttribute('data-focus', it.id);
            btn.setAttribute('aria-pressed', it.id === 'all' ? 'true' : 'false');
            if (it.full) { btn.title = '只看「' + it.full + '」（' + it.count + ' 栏）'; }
            var nameSp = document.createElement('span');
            nameSp.textContent = it.label;
            var cntSp = document.createElement('span');
            cntSp.className = 'ed-focus-cnt';
            cntSp.textContent = String(it.count);
            btn.appendChild(nameSp);
            btn.appendChild(cntSp);
            btn.addEventListener('click', (function (targetPanel, targetId) {
              return function () {
                var cur = targetPanel.getAttribute('data-ed-focus') || 'all';
                var next = (cur === targetId && targetId !== 'all') ? 'all' : targetId;
                applyPillarFocus(targetPanel, next, next !== 'all');
              };
            })(panel, it.id));
            track.appendChild(btn);
          }
          bar.appendChild(track);

          var anchorAfter = panel.querySelector('.ed-fold-switch') || panel.querySelector('.fp-grid');
          if (anchorAfter && anchorAfter.parentNode) {
            anchorAfter.parentNode.insertBefore(bar, anchorAfter.nextSibling);
          } else {
            var firstCat = panel.querySelector('.cat-head, section.blk');
            if (firstCat && firstCat.parentNode) {
              firstCat.parentNode.insertBefore(bar, firstCat);
            }
          }
        }

        /* Non-Destructive Structural Enhancement: Tufte Inline SVG Financial Micro-Bars + Broadsheet Lead */
        function enhanceEditorialStructure(panel) {
          if (!panel || !panel.querySelectorAll) { return; }

          /* 1. Financial ledger cards (.fin-chg) & tables (.fin table): inline SVG magnitude bar */
          function parseSignedPct(raw) {
            var txt = String(raw || '').replace(/\s+/g, '').trim();
            if (!txt) { return null; }
            var m = txt.match(/([+\-\u2212])(\d+(?:\.\d+)?)%/);
            if (m) {
              var v = parseFloat(m[2]);
              return isFinite(v) ? (m[1] === '+' ? v : -v) : null;
            }
            var cn = txt.match(/(涨|升|上行|跌|降|下行)(\d+(?:\.\d+)?)%/);
            if (cn) {
              var v2 = parseFloat(cn[2]);
              if (!isFinite(v2)) { return null; }
              return /涨|升|上行/.test(cn[1]) ? v2 : -v2;
            }
            return null;
          }
          function appendSpark(el, val, scaleMax) {
            var ratio = Math.min(1, Math.abs(val) / scaleMax);
            var barW = Math.max(2, Math.round(ratio * 26));
            var dirClass = val > 0 ? 'is-up' : (val < 0 ? 'is-down' : 'is-flat');
            var wrapSp = document.createElement('span');
            wrapSp.className = 'ed-fin-spark-wrap';
            wrapSp.setAttribute('aria-hidden', 'true');
            wrapSp.innerHTML =
              '<svg class="ed-fin-spark ' + dirClass + '" width="28" height="8" viewBox="0 0 28 8" aria-hidden="true" focusable="false">' +
                '<rect x="0" y="3" width="28" height="2" class="ed-fin-spark-track"></rect>' +
                '<rect x="0" y="2" width="' + barW + '" height="4" rx="1" class="ed-fin-spark-fill"></rect>' +
              '</svg>';
            el.classList.add('ed-has-spark');
            el.appendChild(wrapSp);
          }

          var finCards = panel.querySelectorAll('.fin');
          for (var fc = 0; fc < finCards.length; fc++) {
            var card = finCards[fc];
            if (card.getAttribute('data-ed-spark') === '1') { continue; }
            card.setAttribute('data-ed-spark', '1');
            var targets = card.querySelectorAll('.fin-chg, tbody td');
            var parsed = [];
            var maxAbs = 0;
            for (var c = 0; c < targets.length; c++) {
              var val = parseSignedPct(targets[c].textContent);
              if (val === null) { continue; }
              var absV = Math.abs(val);
              if (absV > maxAbs) { maxAbs = absV; }
              parsed.push({ cell: targets[c], val: val });
            }
            if (parsed.length && maxAbs > 0) {
              var scaleMax = Math.max(maxAbs, 1.5);
              for (var p = 0; p < parsed.length; p++) {
                appendSpark(parsed[p].cell, parsed[p].val, scaleMax);
              }
            }
          }

          /* 2. Broadsheet lead-story hierarchy (first li in news-col / hl gets lead emphasis) */
          var newsLists = panel.querySelectorAll('section.blk.lang-broadsheet .news-col ul, section.blk.lang-broadsheet .hl ul');
          for (var nl = 0; nl < newsLists.length; nl++) {
            var firstLi = newsLists[nl].querySelector('li');
            if (firstLi) { firstLi.classList.add('ed-lead-item'); }
          }
        }

        /* Reading Continuity: whisper-quiet Resume Pill per issue via localStorage */
        function wireReadingContinuity(panel) {
          if (!panel || !panel.querySelector || panel.querySelector('.ed-resume-pill')) { return; }
          var issueKey = getPanelIssueKey(panel);
          if (!issueKey) { return; }
          var candidates = [];
          try {
            var stdVal = localStorage.getItem('bosen-read-pos:' + issueKey);
            if (stdVal) { candidates.push(stdVal); }
            var legacyKeys = ['view-' + issueKey, 'issue-' + issueKey, 'issue-' + issueKey.replace(/-(\d{2})-(\d{2})$/, '年$1月$2')];
            for (var lk = 0; lk < legacyKeys.length; lk++) { var lv = localStorage.getItem('bosen-read-pos:' + legacyKeys[lk]); if (lv) { candidates.push(lv); } }
          } catch (_) {}
          var saved = null; var target = null;
          for (var ci2 = 0; ci2 < candidates.length; ci2++) { var ct = document.getElementById(candidates[ci2]); if (ct && panel.contains(ct)) { saved = candidates[ci2]; target = ct; break; } }
          try {
            if (saved) { localStorage.setItem('bosen-read-pos:' + issueKey, saved); for (var li = 0; li < legacyKeys.length; li++) { localStorage.removeItem('bosen-read-pos:' + legacyKeys[li]); } } else { localStorage.removeItem('bosen-read-pos:' + issueKey); for (var li2 = 0; li2 < legacyKeys.length; li2++) { localStorage.removeItem('bosen-read-pos:' + legacyKeys[li2]); } }
            var rlM = JSON.parse(localStorage.getItem('bosen-read-last') || 'null');
            if (rlM && rlM.k) {
              var rm = String(rlM.k).match(/(\d{4})[-年](\d{1,2})[-月](\d{1,2})/);
              var rk = rm ? rm[1] + '-' + ('0' + rm[2]).slice(-2) + '-' + ('0' + rm[3]).slice(-2) : '';
              if (rk === issueKey) {
                if (saved && rlM.s === saved) { rlM.k = issueKey; localStorage.setItem('bosen-read-last', JSON.stringify(rlM)); }
                else { localStorage.removeItem('bosen-read-last'); }
              }
            }
          } catch (_) {}
          if (!saved || !target) { return; }
          var secs = panel.querySelectorAll('section.blk[id]');
          var idx = -1;
          for (var i = 0; i < secs.length; i++) {
            if (secs[i] === target) { idx = i; break; }
          }
          if (idx < 2) { return; } /* Only offer resume if reader was past section 02 */
          var h2 = target.querySelector('.blk-head h2, h2');
          var secTitle = h2 ? h2.textContent.replace(/\s+/g, ' ').trim() : '上次位置';
          if (secTitle.length > 18) { secTitle = secTitle.slice(0, 18) + '…'; }

          var pill = document.createElement('div');
          pill.className = 'ed-resume-pill';
          var goBtn = document.createElement('button');
          goBtn.type = 'button';
          goBtn.className = 'ed-resume-go';
          goBtn.innerHTML = '<span class="ed-resume-dot" aria-hidden="true"></span><span>上次读到「</span><strong></strong><span>」 · 继续阅读 ›</span>';
          goBtn.querySelector('strong').textContent = secTitle;
          goBtn.addEventListener('click', function () {
            clearAllPillarFocus();
            if (typeof window.__expandSectionIfFolded === 'function') { window.__expandSectionIfFolded(target); }
            var topH = 0;
            try { topH = parseFloat(window.getComputedStyle(document.documentElement).getPropertyValue('--tabs-h')) || 0; } catch (_) {}
            var y = Math.max(0, Math.round(window.scrollY + target.getBoundingClientRect().top - (topH + 54)));
            if (window.scrollTo) {
              window.scrollTo({ top: y, behavior: (window.__scrollBehavior ? window.__scrollBehavior() : 'smooth') });
            }
            pill.hidden = true;
            if (!target.hasAttribute('tabindex')) { target.setAttribute('tabindex', '-1'); }
            try { target.focus({ preventScroll: true }); } catch (_) {}
          });
          var dismiss = document.createElement('button');
          dismiss.type = 'button';
          dismiss.className = 'ed-resume-dismiss';
          dismiss.setAttribute('aria-label', '关闭续读提示');
          dismiss.textContent = '×';
          dismiss.addEventListener('click', function () {
            pill.hidden = true;
            var fbs = document.querySelectorAll('.ed-mob-search-toggle, #special-link');
            for (var fbi = 0; fbi < fbs.length; fbi++) { if (fbs[fbi].offsetParent !== null) { try { fbs[fbi].focus(); } catch (_) {} break; } }
            try { if (localStorage.getItem('bosen-read-pos:' + issueKey) === saved) { localStorage.removeItem('bosen-read-pos:' + issueKey); } try { var rl2 = JSON.parse(localStorage.getItem('bosen-read-last') || 'null'); if (rl2 && (rl2.k === issueKey || (function(k){var m=String(k).match(/(\d{4})[-年](\d{1,2})[-月](\d{1,2})/);return m?m[1]+'-'+('0'+m[2]).slice(-2)+'-'+('0'+m[3]).slice(-2):'';})(rl2.k) === issueKey) && rl2.s === saved) { localStorage.removeItem('bosen-read-last'); } } catch (_) {} } catch (_) {}
          });
          pill.appendChild(goBtn);
          pill.appendChild(dismiss);

          var fp = panel.querySelector('.fp-grid');
          if (fp && fp.parentNode) {
            fp.parentNode.insertBefore(pill, fp);
          }
        }

        window.addEventListener('bosen-sync-imported', function () {
          var pills = document.querySelectorAll('.ed-resume-pill');
          for (var pi = 0; pi < pills.length; pi++) { pills[pi].remove(); }
          var panels = document.querySelectorAll('.issue-panel, [id^="view-"]');
          for (var pj = 0; pj < panels.length; pj++) { if (panels[pj].querySelector && panels[pj].querySelector('.fp-grid')) { wireReadingContinuity(panels[pj]); } }
        });
        /* Global Broadsheet Chrome: Top Progress Bar + Desktop Right Margin Rail + Cmd/Ctrl+K Palette */
        var broadsheetChromeWired = false;
        function wireBroadsheetChrome() {
          if (broadsheetChromeWired || typeof document.querySelector !== 'function') { return; }
          broadsheetChromeWired = true;

          /* A. 2px Cinnabar Hairline Reading Progress Bar */
          var readBar = document.createElement('div');
          readBar.id = 'ed-read-bar';
          readBar.className = 'ed-read-bar';
          readBar.setAttribute('aria-hidden', 'true');
          var readFill = document.createElement('i');
          readBar.appendChild(readFill);
          document.body.appendChild(readBar);

          /* B. Unified MUJI Command Palette (Cmd/Ctrl + K) */
          var cmdkScrim = document.createElement('div');
          cmdkScrim.id = 'ed-cmdk-scrim';
          cmdkScrim.className = 'ed-cmdk-scrim';
          cmdkScrim.hidden = true;

          var cmdkDlg = document.createElement('div');
          cmdkDlg.id = 'ed-cmdk-dialog';
          cmdkDlg.className = 'ed-cmdk-dialog';
          cmdkDlg.setAttribute('role', 'dialog');
          cmdkDlg.setAttribute('aria-modal', 'true');
          cmdkDlg.setAttribute('aria-label', '全站快捷检索');
          cmdkDlg.hidden = true;

          cmdkDlg.innerHTML =
            '<div class="ed-cmdk-head">' +
              '<svg class="ed-cmdk-ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>' +
              '<input id="ed-cmdk-input" class="ed-cmdk-input" type="search" autocomplete="off" spellcheck="false" placeholder="检索全部期数与号外：关键词、城市、日期、诗句…" aria-label="输入关键词检索全站" role="combobox" aria-expanded="true" aria-controls="ed-cmdk-list" aria-autocomplete="list" />' +
              '<button type="button" class="ed-cmdk-close" aria-label="关闭快捷检索">Esc</button>' +
            '</div>' +
            '<div class="ed-cmdk-facets" role="group" aria-label="按板块筛选">' +
              '<button type="button" class="ed-cmdk-facet is-active" data-facet="all" aria-pressed="true">全部</button>' +
              '<button type="button" class="ed-cmdk-facet" data-facet="cities" aria-pressed="false">五城</button>' +
              '<button type="button" class="ed-cmdk-facet" data-facet="news_market" aria-pressed="false">世声</button>' +
              '<button type="button" class="ed-cmdk-facet" data-facet="life" aria-pressed="false">起居</button>' +
              '<button type="button" class="ed-cmdk-facet" data-facet="study" aria-pressed="false">开卷</button>' +
              '<button type="button" class="ed-cmdk-facet" data-facet="astro_art" aria-pressed="false">星影</button>' +
              '<button type="button" class="ed-cmdk-facet" data-facet="breaking" aria-pressed="false">号外</button>' +
            '</div>' +
            '<div class="ed-cmdk-meta" id="ed-cmdk-meta" aria-live="polite">输入关键词开始检索（支持 ↑ ↓ 选择，Enter 跳转）</div>' +
            '<ul class="ed-cmdk-list" id="ed-cmdk-list" role="listbox" aria-label="检索结果"></ul>' +
            '<div class="ed-cmdk-foot"><span>↑↓ 移动</span><span>Enter 打开</span><span>Esc 关闭</span></div>';

          document.body.appendChild(cmdkScrim);
          document.body.appendChild(cmdkDlg);

          var cmdkInput = cmdkDlg.querySelector('#ed-cmdk-input');
          var cmdkClose = cmdkDlg.querySelector('.ed-cmdk-close');
          var cmdkMeta = cmdkDlg.querySelector('#ed-cmdk-meta');
          var cmdkList = cmdkDlg.querySelector('#ed-cmdk-list');
          var cmdkFacets = cmdkDlg.querySelectorAll('.ed-cmdk-facet');
          var cmdkIndex = null;
          var cmdkLoading = false;
          var cmdkFailed = false;
          var cmdkFacet = 'all';
          var cmdkMatches = [];
          var cmdkCursor = -1;
          var cmdkSavedBg = [];
          var cmdkReturnFocus = null;

          function isolateCmdkBg(on) {
            if (on) {
              if (cmdkSavedBg.length) { return; }
              var kids = document.body.children;
              for (var i = 0; i < kids.length; i++) {
                var el = kids[i];
                if (!el || el === cmdkScrim || el === cmdkDlg) { continue; }
                cmdkSavedBg.push({ el: el, hadAria: el.hasAttribute('aria-hidden'), ariaVal: el.getAttribute('aria-hidden'), inertVal: !!el.inert });
                el.setAttribute('aria-hidden', 'true');
                try { el.inert = true; } catch (_) {}
              }
            } else {
              for (var j = 0; j < cmdkSavedBg.length; j++) {
                var r = cmdkSavedBg[j];
                if (r.hadAria) { r.el.setAttribute('aria-hidden', r.ariaVal); } else { r.el.removeAttribute('aria-hidden'); }
                try { r.el.inert = r.inertVal; } catch (_) {}
              }
              cmdkSavedBg = [];
            }
          }

          function itemFacetOf(entry) {
            if (!entry) { return 'other'; }
            if (entry.type === 'breaking') { return 'breaking'; }
            var aid = entry.anchorId || '';
            var m = aid.match(/-([a-z0-9]+)$/);
            return m ? (SUF_TO_PILLAR[m[1]] || 'other') : 'other';
          }

          function facetLabelOf(fid) {
            if (fid === 'breaking') { return '号外'; }
            for (var i = 0; i < ED_PILLARS.length; i++) {
              if (ED_PILLARS[i].id === fid) { return ED_PILLARS[i].short; }
            }
            return '刊物';
          }

          function ensureCmdkIndex() {
            if (cmdkIndex || cmdkLoading || cmdkFailed) { return; }
            if (typeof window.fetch !== 'function') { cmdkMeta.textContent = '当前浏览器不支持快捷检索，请用站内搜索。'; return; }
            cmdkLoading = true;
            cmdkMeta.textContent = '正在载入全站索引…';
            var to = null;
            /* [2026-12-26 拆索引] 清单+分片由 ensureSearchIndex 并行
               拉取合并（版本/结构校验同顶栏搜索），CmdK 只消费合并
               结果；monolith 用内联索引。 */
            var indexPromise = (window.__MONOLITH_MODE__ && window.__INLINE_SEARCH_INDEX__)
              ? Promise.resolve(window.__INLINE_SEARCH_INDEX__)
              : (typeof window.ensureSearchIndex === 'function'
                  ? window.ensureSearchIndex() : Promise.resolve(null));
            indexPromise
              .then(function (data) {
                if (to) { window.clearTimeout(to); }
                cmdkLoading = false;
                if (!data || !Array.isArray(data.entries) || !data.entries.length ||
                    ('totalEntries' in data && data.totalEntries !== data.entries.length) ||
                    data.entries.some(function (e) { var types = Object.assign(Object.create(null),{issue:1,'issue-section':1,breaking:1,collection:1,anime:1,agent:1,extra:1,tutorial:1}); if (!e || !Object.prototype.hasOwnProperty.call(types,e.type) || typeof e.date !== 'string' || typeof e.anchorId !== 'string' || typeof e.title !== 'string' || typeof e.text !== 'string') { return true; } var opt=['ds','group','moreBtnId','moduleId','viewId','issueId']; for (var oi=0; oi<opt.length; oi++) { if (opt[oi] in e && typeof e[opt[oi]] !== 'string') { return true; } } return false; }) ||
                    (window.__BUILD_VERSION__ && data.buildVersion !== window.__BUILD_VERSION__)) {
                  cmdkIndex = null; cmdkFailed = true;
                  cmdkMeta.textContent = '索引版本不匹配，请刷新后重试。';
                  return;
                }
                cmdkIndex = data.entries;
                runCmdkSearch();
              })
              .catch(function () {
                if (to) { window.clearTimeout(to); }
                cmdkLoading = false; cmdkIndex = null; cmdkFailed = true;
                cmdkMeta.textContent = '索引加载失败，请关闭后重新打开重试，或使用顶栏搜索。';
              });
          }

          function escHtml(s) {
            return String(s || '').replace(/[&<>"']/g, function (ch) {
              return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch];
            });
          }

          function buildSnippet(text, terms) {
            var clean = String(text || '').replace(/\s+/g, ' ').trim();
            if (!clean) { return ''; }
            var low = clean.toLowerCase();
            var pos = -1;
            for (var i = 0; i < terms.length; i++) {
              var idx = low.indexOf(terms[i]);
              if (idx >= 0 && (pos < 0 || idx < pos)) { pos = idx; }
            }
            var start = Math.max(0, pos - 28);
            var end = Math.min(clean.length, start + 110);
            var seg = (start > 0 ? '…' : '') + clean.slice(start, end) + (end < clean.length ? '…' : '');
            var ranges = [];
            var lowSeg = seg.toLowerCase();
            for (var k = 0; k < terms.length; k++) {
              if (!terms[k]) { continue; }
              var from = 0, hit;
              while ((hit = lowSeg.indexOf(terms[k], from)) >= 0) { ranges.push([hit, hit + terms[k].length]); from = hit + terms[k].length; }
            }
            ranges.sort(function (a, b) { return a[0] - b[0]; });
            var outHtml = '', cursor = 0;
            var merged = [];
            for (var mi = 0; mi < ranges.length; mi++) {
              if (merged.length && ranges[mi][0] <= merged[merged.length - 1][1]) { merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], ranges[mi][1]); }
              else { merged.push([ranges[mi][0], ranges[mi][1]]); }
            }
            ranges = merged;
            for (var r = 0; r < ranges.length; r++) {
              if (ranges[r][0] < cursor) { continue; }
              outHtml += escHtml(seg.slice(cursor, ranges[r][0])) + '<mark>' + escHtml(seg.slice(ranges[r][0], ranges[r][1])) + '</mark>';
              cursor = ranges[r][1];
            }
            outHtml += escHtml(seg.slice(cursor));
            return outHtml;
          }

          var cmdkNavToken = 0;
          function jumpCmdkItem(entry) {
            var myToken = ++cmdkNavToken; var startEpoch = undefined; var captureEpoch = function () { startEpoch = (typeof window.__getNavEpoch === 'function') ? window.__getNavEpoch() : undefined; }; var staleNav = function () { return myToken !== cmdkNavToken || (startEpoch !== undefined && typeof window.__getNavEpoch === 'function' && window.__getNavEpoch() !== startEpoch); };
            closeCmdk(false);
            clearAllPillarFocus();
            if (!entry) { return; }
            if (entry.type === 'breaking') {
              captureEpoch();
              var brkId = entry.id || entry.anchorId || '';
              var brkP2 = (typeof window.__ensureExtraPanel === 'function') ? Promise.resolve(window.__ensureExtraPanel('breaking')) : Promise.resolve(null);
              brkP2.then(function (panel) {
                if (staleNav()) { return; }
                if (!panel) { if (typeof window.__showLoadStatus === 'function') { window.__showLoadStatus('error', '号外加载失败，请检查网络后重试。', function () { jumpCmdkItem(entry); }); } return; }
                var bt = document.getElementById('tab-breaking');
                window.__routeDriving = true;
                try { if (bt) { bt.click(); } } finally { window.__routeDriving = false; }
                var brkTries = 0;
                var waitRow = function () {
                  if (staleNav()) { return; }
                  var row = document.querySelector('[data-brk-open="' + brkId + '"]');
                  var detail = document.getElementById('breaking-detail');
                  if (row) {
                    window.__routeDriving = true;
                    try { row.click(); } finally { window.__routeDriving = false; }
                    window.setTimeout(function () {
                      if (staleNav()) { return; }
                      var el = entry.anchorId ? document.getElementById(entry.anchorId) : null;
                      if (el && detail && !detail.hidden && !el.hidden && el.getBoundingClientRect().height > 0 && el.scrollIntoView) { el.scrollIntoView({ block: 'start' }); }
                      else if (typeof window.__showLoadStatus === 'function') { window.__showLoadStatus('error', '号外正文未能打开，请重试。', function () { jumpCmdkItem(entry); }); }
                    }, 160);
                    return;
                  }
                  if (++brkTries < 30) { window.setTimeout(waitRow, 150); }
                  else if (typeof window.__showLoadStatus === 'function') { window.__showLoadStatus('error', '未找到该号外，请重试。', function () { jumpCmdkItem(entry); }); }
                };
                waitRow();
              }, function () { if (!staleNav() && typeof window.__showLoadStatus === 'function') { window.__showLoadStatus('error', '号外加载失败，请检查网络后重试。', function () { jumpCmdkItem(entry); }); } });
              return;
            }
            if (!/^\d{4}-\d{2}-\d{2}$/.test(entry.date || '')) {
              var tabId = entry.type === 'anime' ? 'tab-anime' : (entry.type === 'agent' ? 'tab-agent' :
                (entry.type === 'extra' ? ('tab-' + String(entry.viewId || '').replace(/^view-/, '')) : 'tab-collections'));
              var tb = document.getElementById(tabId);
              if (tb) { tb.click(); } captureEpoch();
              if ((entry.type === 'collection' || entry.type === 'anime' || entry.type === 'agent' || entry.viewId === 'view-weekly') && typeof window.__loadCollections === 'function') { try { window.__loadCollections(); } catch (_) {} }
              var tries = 0;
              var waitEl = function () {
                if (staleNav()) { return; }
                var el2 = entry.anchorId ? document.getElementById(entry.anchorId) : null;
                if (el2) {
                  var more = el2.closest ? el2.closest('[hidden]') : null;
                  if (more && entry.moreBtnId) { var mb = document.getElementById(entry.moreBtnId); if (mb) { mb.click(); } }
                  if (el2.scrollIntoView) { el2.scrollIntoView({ block: 'start' }); }
                  return;
                }
                if (window.__collState === 'failed') { if (typeof window.__showLoadStatus === 'function') { window.__showLoadStatus('error', '合集数据加载失败，请检查网络后重试。', function () { jumpCmdkItem(entry); }); } return; } if (window.__collState === 'loaded') { if (typeof window.__showLoadStatus === 'function') { window.__showLoadStatus('error', '未找到目标，请重试。'); } return; }
                if (++tries < 50) { window.setTimeout(waitEl, 300); } else if (typeof window.__showLoadStatus === 'function') { window.__showLoadStatus('error', '加载超时，请重试。', function () { jumpCmdkItem(entry); }); }
              };
              window.setTimeout(waitEl, 300);
              return;
            }
            if (entry.date && typeof window.__showIssue === 'function') {
              var showP = window.__showIssue(entry.date); captureEpoch(); Promise.resolve(showP).then(function (panel) { if (panel === null) { return; }
                window.setTimeout(function () {
                  if (staleNav()) { return; }
                  var el = entry.anchorId ? ((panel && panel.querySelector) ? panel.querySelector('#' + CSS.escape(entry.anchorId)) : document.getElementById(entry.anchorId)) : null;
                  if (el) {
                    if (typeof window.__expandSectionIfFolded === 'function') { window.__expandSectionIfFolded(el); }
                    var topH = 0;
                    try { topH = parseFloat(window.getComputedStyle(document.documentElement).getPropertyValue('--tabs-h')) || 0; } catch (_) {}
                    var y = Math.max(0, Math.round(window.scrollY + el.getBoundingClientRect().top - (topH + 56)));
                    if (window.scrollTo) { window.scrollTo({ top: y, behavior: (window.__scrollBehavior ? window.__scrollBehavior() : 'smooth') }); }
                    if (!el.hasAttribute('tabindex')) { el.setAttribute('tabindex', '-1'); }
                    try { el.focus({ preventScroll: true }); } catch (_) {}
                  }
                }, 90);
              });
            }
          }

          function renderCmdkCursor() {
            var rows = cmdkList.querySelectorAll('.ed-cmdk-row');
            for (var i = 0; i < rows.length; i++) {
              var act = i === cmdkCursor;
              rows[i].classList.toggle('is-active', act);
              rows[i].setAttribute('aria-selected', act ? 'true' : 'false');
              if (act && rows[i].scrollIntoView) { rows[i].scrollIntoView({ block: 'nearest' }); }
              if (act) { if (!rows[i].id) { rows[i].id = 'ed-cmdk-row-' + i; } cmdkInput.setAttribute('aria-activedescendant', rows[i].id); }
            }
          }

          function runCmdkSearch() {
            if (!cmdkIndex) {
              ensureCmdkIndex();
              if (cmdkLoading) { cmdkMeta.textContent = '正在载入全站索引…'; }
              return;
            }
            var q = (cmdkInput.value || '').trim().toLowerCase();
            var terms = q ? q.split(/\s+/).filter(Boolean) : [];
            if (!terms.length) {
              cmdkMatches = []; cmdkCursor = -1; cmdkInput.removeAttribute('aria-activedescendant');
              cmdkMeta.textContent = '已就绪 · 共索引 ' + cmdkIndex.length + ' 条内容，输入关键词即时筛选';
              cmdkList.innerHTML = '<li class="ed-cmdk-empty">输入关键词开始搜索。</li>';
              return;
            }
            var out = [];
            for (var i = 0; i < cmdkIndex.length; i++) {
              var it = cmdkIndex[i];
              var fac = itemFacetOf(it);
              if (cmdkFacet !== 'all' && fac !== cmdkFacet) { continue; }
              var hayTitle = String(it.title || '').toLowerCase();
              var hayDate = String(it.date || '').toLowerCase();
              var hayText = String(it.text || '').toLowerCase();
              var ok = true;
              var score = 0;
              for (var t = 0; t < terms.length; t++) {
                var term = terms[t];
                var inT = hayTitle.indexOf(term) >= 0;
                var inD = hayDate.indexOf(term) >= 0;
                var inB = hayText.indexOf(term) >= 0;
                if (!inT && !inD && !inB) { ok = false; break; }
                score += (inT ? 10 : 0) + (inD ? 6 : 0) + (inB ? 2 : 0);
              }
              if (ok) { out.push({ item: it, score: score, fac: fac }); }
            }
            out.sort(function (a, b) {
              if (terms.length && b.score !== a.score) { return b.score - a.score; }
              return String(b.item.date || '').localeCompare(String(a.item.date || ''));
            });
            var total = out.length;
            cmdkMatches = out.slice(0, 24);
            cmdkCursor = cmdkMatches.length ? 0 : -1; if (!cmdkMatches.length) { cmdkInput.removeAttribute('aria-activedescendant'); }
            cmdkMeta.textContent = terms.length
              ? ('找到 ' + total + ' 条相关内容' + (total > 24 ? '（显示前 24 条）' : ''))
              : ('已就绪 · 共索引 ' + cmdkIndex.length + ' 条内容，输入关键词即时筛选');

            cmdkList.innerHTML = '';
            if (!cmdkMatches.length) {
              var empty = document.createElement('li');
              empty.className = 'ed-cmdk-empty';
              empty.textContent = terms.length ? '未找到匹配内容，可切换上方板块筛选或换个关键词试试。' : '输入关键词开始搜索。';
              cmdkList.appendChild(empty);
              return;
            }
            for (var r = 0; r < cmdkMatches.length; r++) {
              var rec = cmdkMatches[r];
              var li = document.createElement('li');
              var btn = document.createElement('button');
              btn.type = 'button';
              btn.className = 'ed-cmdk-row' + (r === 0 ? ' is-active' : '');
              btn.setAttribute('role', 'option');
              btn.setAttribute('aria-selected', r === 0 ? 'true' : 'false');
              var badge = facetLabelOf(rec.fac);
              var dateStr = rec.item.date || (rec.item.issueId ? ('第 ' + rec.item.issueId + ' 期') : '');
              btn.innerHTML =
                '<span class="ed-cmdk-row-top">' +
                  '<span class="ed-cmdk-tag">' + escHtml(badge) + '</span>' +
                  '<span class="ed-cmdk-title">' + escHtml(rec.item.title || '无题') + '</span>' +
                  '<span class="ed-cmdk-date">' + escHtml(dateStr) + '</span>' +
                '</span>' +
                '<span class="ed-cmdk-snip">' + buildSnippet(rec.item.text, terms) + '</span>';
              btn.addEventListener('click', (function (entry) {
                return function () { jumpCmdkItem(entry); };
              })(rec.item));
              li.appendChild(btn);
              cmdkList.appendChild(li);
            }
            renderCmdkCursor();
          }

          function openCmdk(triggerEl) {
            if (!cmdkDlg.hidden) { return; }
            cmdkReturnFocus = triggerEl || document.activeElement;
            cmdkScrim.hidden = false;
            cmdkDlg.hidden = false;
            document.body.classList.add('ed-mob-lock');
            isolateCmdkBg(true);
            cmdkFailed = false;
            ensureCmdkIndex();
            if (cmdkIndex) { runCmdkSearch(); }
            window.setTimeout(function () { if (cmdkInput && cmdkInput.focus) { cmdkInput.focus(); cmdkInput.select(); } }, 20);
          }

          function closeCmdk(restore) {
            if (cmdkDlg.hidden) { return; }
            cmdkDlg.hidden = true;
            cmdkScrim.hidden = true;
            document.body.classList.remove('ed-mob-lock');
            isolateCmdkBg(false);
            if (restore && cmdkReturnFocus && typeof cmdkReturnFocus.focus === 'function') {
              try { cmdkReturnFocus.focus(); } catch (_) {}
            }
            cmdkReturnFocus = null;
          }
          window.__openCommandPalette = openCmdk;

          var cmdkTimer = null;
          cmdkInput.addEventListener('input', function () {
            if (cmdkTimer) { window.clearTimeout(cmdkTimer); }
            cmdkTimer = window.setTimeout(runCmdkSearch, 80);
          });
          for (var f = 0; f < cmdkFacets.length; f++) {
            cmdkFacets[f].addEventListener('click', function () {
              cmdkFacet = this.getAttribute('data-facet') || 'all';
              for (var j = 0; j < cmdkFacets.length; j++) {
                var act = cmdkFacets[j] === this;
                cmdkFacets[j].classList.toggle('is-active', act);
                cmdkFacets[j].setAttribute('aria-pressed', act ? 'true' : 'false');
              }
              runCmdkSearch();
              if (cmdkInput && cmdkInput.focus) { cmdkInput.focus(); }
            });
          }
          cmdkClose.addEventListener('click', function () { closeCmdk(true); });
          cmdkScrim.addEventListener('click', function () { closeCmdk(true); });
          document.addEventListener('keydown', function (e) {
            if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) {
              e.preventDefault();
              if (cmdkDlg.hidden) { openCmdk(document.activeElement); }
              else { closeCmdk(true); }
              return;
            }
            if (cmdkDlg.hidden) { return; }
            if (e.key === 'Escape') { e.preventDefault(); closeCmdk(true); return; }
            if (e.key === 'Tab') {
              var foc = cmdkDlg.querySelectorAll('button:not([disabled]), input:not([disabled])');
              var vis = [];
              for (var fi = 0; fi < foc.length; fi++) { if (foc[fi].offsetParent !== null) { vis.push(foc[fi]); } }
              if (vis.length) {
                var first = vis[0], last = vis[vis.length - 1];
                if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
                else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
              }
              return;
            }
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              if (cmdkMatches.length) { cmdkCursor = (cmdkCursor + 1) % cmdkMatches.length; renderCmdkCursor(); }
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              if (cmdkMatches.length) { cmdkCursor = (cmdkCursor - 1 + cmdkMatches.length) % cmdkMatches.length; renderCmdkCursor(); }
            } else if (e.key === 'Enter' && cmdkCursor >= 0 && cmdkMatches[cmdkCursor]) {
              if (document.activeElement === cmdkInput) {
                e.preventDefault();
                jumpCmdkItem(cmdkMatches[cmdkCursor].item);
              }
            }
          });

          /* C. Desktop 3-Zone Broadsheet Right Margin Rail (>=1280px)
             Left rail = Global Index & Progress %; Right rail = Live Micro Context (zero duplication) */
          var wrapEl = document.querySelector('main.wrap');
          var marginRail = null;
          if (wrapEl && !wrapEl.querySelector('.ed-margin-rail')) {
            marginRail = document.createElement('aside');
            marginRail.className = 'ed-margin-rail';
            marginRail.setAttribute('aria-label', '晨报边栏');
            marginRail.innerHTML =
              '<div class="ed-mr-card">' +
                '<div class="ed-mr-kicker"><span>CURRENT · 本栏快跳</span></div>' +
                '<div class="ed-mr-cur" id="ed-mr-cur">今朝头版</div>' +
                '<ul class="ed-mr-sublist" id="ed-mr-sublist" hidden></ul>' +
              '</div>' +
              '<div class="ed-mr-card">' +
                '<div class="ed-mr-kicker"><span>FOCUS · 板块聚焦</span></div>' +
                '<div class="ed-mr-focus" id="ed-mr-focus"></div>' +
              '</div>' +
              '<button type="button" class="ed-mr-cmdk" id="ed-mr-cmdk"><span>分面快捷检索</span><kbd>⌘K</kbd></button>';
            wrapEl.appendChild(marginRail);
            var mrCmdk = marginRail.querySelector('#ed-mr-cmdk');
            if (mrCmdk) { mrCmdk.addEventListener('click', function () { openCmdk(mrCmdk); }); }
          }

          function getActiveIssuePanel() {
            var p = document.querySelector('.issue-panel:not([hidden]), #view-latest:not([hidden])');
            return p || null;
          }

          syncMarginRailFn = function () {
            if (!marginRail) { return; }
            var panel = getActiveIssuePanel();
            var otherView = document.querySelector('#view-breaking:not([hidden]), #view-weekly:not([hidden]), #view-archive:not([hidden]), #view-collections:not([hidden]), #view-anime:not([hidden]), #view-agent:not([hidden]), #view-about:not([hidden])');
            if (otherView || !panel || !panel.querySelector('section.blk[id]')) {
              marginRail.hidden = true;
              return;
            }
            marginRail.hidden = false;

            /* Sync focus pills */
            var fBox = marginRail.querySelector('#ed-mr-focus');
            if (fBox) {
              var curF = panel.getAttribute('data-ed-focus') || 'all';
              var hadFocusInBox = fBox.contains(document.activeElement);
              fBox.innerHTML = '';
              var opts = [{ id: 'all', label: '全部' }];
              for (var p = 0; p < ED_PILLARS.length; p++) {
                opts.push({ id: ED_PILLARS[p].id, label: ED_PILLARS[p].short });
              }
              for (var i = 0; i < opts.length; i++) {
                var b = document.createElement('button');
                b.type = 'button';
                b.className = 'ed-mr-fbtn' + (curF === opts[i].id ? ' is-active' : '');
                b.textContent = opts[i].label;
                b.setAttribute('aria-pressed', curF === opts[i].id ? 'true' : 'false');
                b.addEventListener('click', (function (targetPanel, fid) {
                  return function () {
                    var now = targetPanel.getAttribute('data-ed-focus') || 'all';
                    var next = (now === fid && fid !== 'all') ? 'all' : fid;
                    applyPillarFocus(targetPanel, next, next !== 'all');
                  };
                })(panel, opts[i].id));
                fBox.appendChild(b);
              }
              if (hadFocusInBox) {
                var nb = fBox.querySelector('.is-active') || fBox.querySelector('button');
                if (nb) { try { nb.focus(); } catch (_) {} }
              }
            }

          };

          function renderSectionMicroOutline(activeSec) {
            if (!marginRail) { return; }
            var subEl = marginRail.querySelector('#ed-mr-sublist');
            if (!subEl) { return; }
            if (!activeSec) {
              subEl.innerHTML = '';
              subEl.hidden = true;
              return;
            }
            var subNodes = activeSec.querySelectorAll('h3, .fin-title, .sub-head');
            if (!subNodes.length) { subNodes = activeSec.querySelectorAll('.ttl, .card-kicker, .flash li > b, .flash > li > b'); }
            if (!subNodes.length) { subNodes = activeSec.querySelectorAll('.mod ol > li > b, .mod ul > li > b, ol > li > b'); }
            if (!subNodes.length) { subNodes = activeSec.querySelectorAll('p > b, p > strong'); }
            var items = [];
            for (var s = 0; s < subNodes.length && items.length < 5; s++) {
              if (subNodes[s].closest && subNodes[s].closest('.sec-note, .sec-note-details')) { continue; }
              var txt = (subNodes[s].textContent || '').replace(/\s+/g, ' ').trim();
              if (!txt || txt.length > 26) { txt = txt.slice(0, 22) + (txt.length > 22 ? '…' : ''); }
              if (txt) { items.push({ label: txt, el: subNodes[s] }); }
            }
            if (!items.length) {
              subEl.innerHTML = '';
              subEl.hidden = true;
              return;
            }
            subEl.innerHTML = '';
            for (var k = 0; k < items.length; k++) {
              var li = document.createElement('li');
              var btn = document.createElement('button');
              btn.type = 'button';
              btn.className = 'ed-mr-subbtn';
              btn.textContent = items[k].label;
              btn.addEventListener('click', (function (dest) {
                return function () {
                  var topH = 0;
                  try { topH = parseFloat(window.getComputedStyle(document.documentElement).getPropertyValue('--tabs-h')) || 52; } catch (_) {}
                  var y = Math.max(0, Math.round(window.scrollY + dest.getBoundingClientRect().top - (topH + 20)));
                  if (window.scrollTo) { window.scrollTo({ top: y, behavior: (window.__scrollBehavior ? window.__scrollBehavior() : 'smooth') }); }
                };
              })(items[k].el));
              li.appendChild(btn);
              subEl.appendChild(li);
            }
            subEl.hidden = false;
          }

          /* Scroll progress + live active section micro-outline + localStorage reading position */
          var rafPending = false;
          var lastSavedSec = '';
          var lastMicroSecId = '';
          var lastReadPct = -1;
          var cachedBroadsheetTabsH = 52;
          function refreshBroadsheetTabsH() {
            try {
              var v = parseFloat(window.getComputedStyle(document.documentElement).getPropertyValue('--tabs-h'));
              cachedBroadsheetTabsH = isNaN(v) ? 52 : v;
            } catch (_) { cachedBroadsheetTabsH = 52; }
          }
          refreshBroadsheetTabsH();

          function onBroadsheetScroll() {
            rafPending = false;
            var scrollY = window.scrollY;
            var docH = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
            var pct = Math.max(0, Math.min(100, Math.round((scrollY / docH) * 100)));

            var panel = getActiveIssuePanel();
            var activeSec = null;
            var railVisible = !!(marginRail && !marginRail.hidden && marginRail.offsetParent !== null);
            if (panel && (railVisible || scrollY > 360)) {
              var secs = panel.querySelectorAll('section.blk[id]:not(.ed-focus-hidden)');
              var line = cachedBroadsheetTabsH + 80;
              for (var i = 0; i < secs.length; i++) {
                var r = secs[i].getBoundingClientRect();
                if (!r.height) { continue; }
                if (r.top > line) { break; }
                activeSec = secs[i];
              }
            }

            if (pct !== lastReadPct) {
              lastReadPct = pct;
              readFill.style.width = pct + '%';
            }

            if (!panel) { return; }
            var curEl = railVisible ? marginRail.querySelector('#ed-mr-cur') : null;
            if (activeSec) {
              if (activeSec.id !== lastMicroSecId) {
                lastMicroSecId = activeSec.id;
                if (curEl) {
                  var h2 = activeSec.querySelector('.blk-head h2, h2');
                  var t = h2 ? h2.textContent.replace(/\s+/g, ' ').trim() : '';
                  if (t) { curEl.textContent = t; }
                }
                if (railVisible) { renderSectionMicroOutline(activeSec); }
              }
              if (activeSec.id !== lastSavedSec) {
                var ikey = getPanelIssueKey(panel);
                if (ikey && scrollY > 360) {
                  try { localStorage.setItem('bosen-read-pos:' + ikey, activeSec.id); localStorage.setItem('bosen-read-last', JSON.stringify({k:ikey,s:activeSec.id,t:Date.now()})); lastSavedSec = activeSec.id; } catch (_) {}
                }
              }
            } else if (lastMicroSecId !== '') {
              lastMicroSecId = '';
              if (curEl) { curEl.textContent = '今朝头版'; }
              if (railVisible) { renderSectionMicroOutline(null); }
            }
          }

          window.addEventListener('scroll', function () {
            if (!rafPending) {
              rafPending = true;
              if (typeof window.requestAnimationFrame === 'function') { window.requestAnimationFrame(onBroadsheetScroll); }
              else { onBroadsheetScroll(); }
            }
          }, { passive: true });
          window.addEventListener('resize', function () {
            refreshBroadsheetTabsH();
            if (typeof syncMarginRailFn === 'function') { syncMarginRailFn(); }
          }, { passive: true });


          syncMarginRailFn();
          if (typeof MutationObserver === 'function') {
            var viewObs = new MutationObserver(function () { syncMarginRailFn(); });
            var viewIds = ['view-latest','view-breaking','view-weekly','view-archive','view-collections','view-anime','view-agent','view-about'];
            for (var vi = 0; vi < viewIds.length; vi++) { var vv = document.getElementById(viewIds[vi]); if (vv) { viewObs.observe(vv, { attributes: true, attributeFilter: ['hidden'] }); } }
          }
          onBroadsheetScroll();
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
          wirePillarFocusBar(panel);
          enhanceEditorialStructure(panel);
          wireReadingContinuity(panel);
          markHome(home, panel); /* O-658 scope to new panel */
          syncWxBandHome(home);
          syncActivePillar();
          if (typeof syncMarginRailFn === 'function') { syncMarginRailFn(); }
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
          wirePillarFocusBar(latestPanel);
          enhanceEditorialStructure(latestPanel);
          wireReadingContinuity(latestPanel);
        }
        wireMobileEditionChrome();
        wireBroadsheetChrome();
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
