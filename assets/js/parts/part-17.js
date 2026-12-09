      /* 合集 / 本周回顾 / 每日一漫 / 随便看看 2026-11-09 (additive):
         The eight collections （读过 / 听过 / 英语 / 一诗 / AI 一招 · Agent 课 / 金句 / 天文 / Agent 合集）, the weekly
         review and the 每日一漫 tab (§23's own collection,
         added 2026-11-12, replacing the 合集's old 看过 group) are
         generated at runtime from the issue sections
         already on this page — every issue's 每日阅读 / 每日一曲 /
         每日一漫 / 每日金句 / 今日要闻， the latest issue included —
         so an issue added by the daily update appears in both
         automatically; nothing is copied or maintained by hand.
         The weekly review lists every Monday–Sunday week with
         issues on this page — complete weeks, plus the first partial
         week (from the first issue) and the current week in progress
         — newest week shown by default, with a picker at the top of
         the view to switch to any earlier week; a newly published
         issue joins the current week automatically. Opening an entry reuses the
         archive mechanism —
         it clicks that issue's .arch-item, then scrolls to the
         section — so the masthead / footer / search scripts follow
         along exactly as they do for archive navigation.
         [95+ L3, 2026-12-04: the rows/counts/weeks above are now
         pre-generated at build time into data/collections.json
         (scripts/build.mjs); this script reads the JSON and no longer
         scans the issue DOM at parse time. The inline expansion still
         clones the live section DOM on demand (getSectionNode).] */
      (function () {
        var WD = ['日', '一', '二', '三', '四', '五', '六'];
        function parseDate(ds) {
          var p = ds.split('-');
          return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
        }
        function fmtDay(ds) {
          var p = ds.split('-');
          return Number(p[1]) + ' 月 ' + Number(p[2]) + ' 日';
        }
        function fmtDayW(ds) {
          return fmtDay(ds) + '（周' + WD[parseDate(ds).getDay()] + '）';
        }
        /* Issue titles in the same format as the title line at the
           top of every issue: 公历日期 · 星期 · 农历日期. The lunar
           day comes from data/collections.json (built from the archive
           list, which already carries it in every entry's title line);
           nothing is invented here. */
        var lunarByDate = {}; /* ds -> 农历日（如“十月廿五”），来自 collections.json */
        var dates = []; /* 归档日期，升序；来自 collections.json（与旧版读 .arch-item 的口径一致：最新一期不在归档里时不含它） */
        var latestDate = null;
        var data = {}; /* ds -> { reading, song, anime, poem, agent, astronomy, quote, quoteColl, headlines, flashnews, quickread } */
        var COLL = null; /* data/collections.json 的 payload（或 monolith 下的 window.__COLLECTIONS_DATA__） */
        function fmtTitle(ds) {
          var p = ds.split('-');
          var s = p[0] + '年' + Number(p[1]) + '月' + Number(p[2]) + '日 · 星期' + WD[parseDate(ds).getDay()];
          if (lunarByDate[ds]) { s += ' · 农历' + lunarByDate[ds]; }
          return s;
        }

        /* ---------- data: build-time pregen (95+ L3, 2026-12-04) ----------
           （旧版：解析时扫全部 34 期 DOM 现采 data[ds]，见本文件旧 :56-265。）
           现在：构建时由 scripts/build.mjs 产出 data/collections.json
           （标题元数据 only；全文展开仍走运行时克隆，见 getSectionNode），
           运行时只读 JSON，不再全局扫描期数 DOM。english / ai 两字段
           没有任何视图渲染，故 JSON 里没有，data 里也不重建。 */
        var latestBox = document.getElementById('view-latest');
        function buildDataFromCollections(c) {
          dates = (c.dates || []).slice().sort();
          latestDate = c.latestDate || (dates.length ? dates[dates.length - 1] : null);
          lunarByDate = c.lunarByDate || {};
          var byKey = {};
          function put(ds, key, v) {
            if (!byKey[ds]) { byKey[ds] = {}; }
            byKey[ds][key] = v;
          }
          (c.groups || []).forEach(function (g) {
            (g.rows || []).forEach(function (r) {
              put(r.ds, g.key, { title: r.title, sub: r.sub || '' });
            });
          });
          ((c.anime && c.anime.rows) || []).forEach(function (r) {
            var v = { title: r.title, sub: r.sub || '' };
            if (r.syn) { v.syn = r.syn; }
            put(r.ds, 'anime', v);
          });
          ((c.agent && c.agent.rows) || []).forEach(function (r) {
            var v2 = { title: r.title, sub: r.sub || '' };
            if (r.tool) { v2.tool = r.tool; }
            put(r.ds, 'agent', v2);
          });
          data = {};
          for (var i = 0; i < dates.length; i++) {
            var ds = dates[i];
            var e = byKey[ds] || {};
            var rec = {};
            if (e.reading) { rec.reading = e.reading; }
            if (e.song) { rec.song = e.song; }
            if (e.anime) { rec.anime = e.anime; }
            if (e.poem) { rec.poem = e.poem; }
            if (e.agent) { rec.agent = e.agent; }
            if (e.astronomy) { rec.astronomy = e.astronomy; }
            if (e.quoteColl) {
              rec.quote = { q: e.quoteColl.title, from: e.quoteColl.sub };
              rec.quoteColl = e.quoteColl;
            }
            var bd = (c.byDate && c.byDate[ds]) || {};
            if (bd.headlines) { rec.headlines = bd.headlines; }
            if (bd.flashnews) { rec.flashnews = bd.flashnews; }
            if (bd.quickread) { rec.quickread = bd.quickread; }
            data[ds] = rec;
          }
        }
        /* ---------- section lookup (panel-scoped, no global scan) ----------
           详情展开的克隆源：先找本期已在页上的面板（split-static 现状：
           全部期数都内联在页上）；不在页上时，若 L1 的面板加载器已挂
           window.__ensureIssuePanel 就用它，否则按需取期文件、离线解析
           （不插进页面，不与加载器将来的插入冲突）。 */
        function panelEl(ds) {
          if (ds === latestDate) { return latestBox; }
          return document.getElementById('view-' + ds);
        }
        function findSectionIn(root, key) {
          var secs = root.querySelectorAll('section.blk[id]');
          for (var i = 0; i < secs.length; i++) {
            var id = secs[i].id;
            if (id === 's-' + key || id.slice(id.length - key.length - 1) === '-' + key) { return secs[i]; }
          }
          return null;
        }
        function findDetailNode(root, key) {
          var sec = findSectionIn(root, key);
          if (sec) { return { node: sec, jumpKey: key }; }
          /* 033 期起的合并栏（包二 P2-01）：后并入的栏没有独立 section，
             内容在前栏的子块里（.sub-poem / .sub-agent / .sub-flashnews）。
             只展开子块本身、不展开整栏；「在当期查看」跳父栏。旧期仍走独立栏，不变。 */
          var subMap = { poem: ['quote', '.sub-poem'], agent: ['ai', '.sub-agent'], flashnews: ['song', '.sub-flashnews'] };
          var sm = subMap[key];
          if (sm) {
            var parent = findSectionIn(root, sm[0]);
            if (parent) {
              var sub = parent.querySelector(sm[1]);
              if (sub) { return { node: sub, jumpKey: sm[0] }; }
            }
          }
          return null;
        }
        /* R2-O242: the direct-fetch fallback (only reachable when
           part-05's loader is missing) must honour the same
           contract as the normal path: build-version query param
           plus SHA-256 verification against the issues-manifest
           record. A missing record/hash or a mismatch resolves
           null (failure note + retry), never an unverified body.
           Only when the verifier itself is gone (part-05 failed
           to load) does it degrade to the R2-O146 static-reading
           strip before parsing, so active content never lands. */
        function stripActiveContent(root) {
          var kill = root.querySelectorAll(
            'script, iframe, object, embed, form, meta, base, link, style, ' +
            'title, noscript, template, frame, frameset, applet');
          for (var i = 0; i < kill.length; i++) {
            if (kill[i].remove) { kill[i].remove(); }
            else if (kill[i].parentNode) { kill[i].parentNode.removeChild(kill[i]); }
          }
          var all = root.querySelectorAll('*');
          for (var j = 0; j < all.length; j++) {
            var attrs = all[j].attributes;
            if (!attrs) { continue; }
            for (var a = attrs.length - 1; a >= 0; a--) {
              var name = attrs[a].name.toLowerCase();
              var val = attrs[a].value.replace(/[\t\r\n]/g, '').trim().toLowerCase();
              var urlAttr = (name === 'href' || name === 'src' ||
                             name === 'action' || name === 'poster' ||
                             name === 'cite' || name === 'background' ||
                             name === 'data' || name === 'xlink:href');
              var scheme = /^([a-z][a-z0-9+.-]*):/.exec(val);
              if (name.indexOf('on') === 0 || name === 'style' ||
                  name === 'srcdoc' || name === 'formaction' ||
                  name === 'srcset' ||
                  (urlAttr && scheme &&
                   !/^(https?|mailto|tel)$/.test(scheme[1]) &&
                   !(scheme[1] === 'data' && val.indexOf('data:image/') === 0))) {
                all[j].removeAttribute(attrs[a].name);
              }
            }
          }
        }
        function parseFallbackSection(html, key, unverified) {
          if (unverified && typeof window.__makeFragment === 'function') {
            return findDetailNode(window.__makeFragment(html, true), key);
          }
          var doc = new window.DOMParser().parseFromString(html, 'text/html');
          if (unverified) { stripActiveContent(doc); }
          return findDetailNode(doc, key);
        }
        function getSectionNode(ds, key) {
          var panel = panelEl(ds);
          if (panel) { return Promise.resolve(findDetailNode(panel, key)); }
          if (typeof window.__ensureIssuePanel === 'function') {
            return Promise.resolve(window.__ensureIssuePanel(ds)).then(function (p) {
              return p ? findDetailNode(p, key) : null;
            }).catch(function () { return null; });
          }
          var url = (COLL && COLL.files) ? COLL.files[ds] : null;
          if (!url || typeof window.DOMParser === 'undefined' || typeof window.fetch !== 'function') {
            return Promise.resolve(null);
          }
          var ver = (typeof window.__BUILD_VERSION__ === 'string' && window.__BUILD_VERSION__)
            ? ((url.indexOf('?') === -1 ? '?' : '&') + 'v=' +
               encodeURIComponent(window.__BUILD_VERSION__)) : '';
          var fetcher = (typeof window.__fetchWithTimeout === 'function')
            ? window.__fetchWithTimeout : window.fetch; /* R2-O110 */
          return fetcher(url + ver).then(function (res) {
            if (!res.ok) { throw new Error('HTTP ' + res.status); }
            return res.text();
          }).then(function (html) {
            if (typeof window.__verifyFragmentHash !== 'function') {
              return parseFallbackSection(html, key, true);
            }
            var manifestP;
            if (typeof window.__getIssuesManifest === 'function') {
              manifestP = Promise.resolve(window.__getIssuesManifest());
            } else if (window.__VERIFIED_MANIFEST__) {
              manifestP = Promise.resolve(window.__VERIFIED_MANIFEST__);
            } else if (window.__MANIFEST_PROMISE__) {
              manifestP = Promise.resolve(window.__MANIFEST_PROMISE__);
            } else {
              manifestP = Promise.resolve(null);
            }
            return manifestP.then(function (manifest) {
              var rec = null;
              if (manifest && Array.isArray(manifest.issues)) {
                for (var i = 0; i < manifest.issues.length; i++) {
                  if (manifest.issues[i] && manifest.issues[i].date === ds) {
                    rec = manifest.issues[i]; break;
                  }
                }
              }
              if (!rec || typeof rec.sha256 !== 'string' || !rec.sha256) {
                return null; /* no record/hash: reject, never display */
              }
              return window.__verifyFragmentHash(html, rec.sha256)
                .then(function (ok) {
                  if (!ok) { return null; }
                  return parseFallbackSection(html, key, ok === 'unverified');
                });
            });
          }).catch(function () { return null; });
        }
        function sectionIdFor(ds, key) {
          var panel = panelEl(ds);
          if (!panel) { return null; }
          var sec = findSectionIn(panel, key);
          return sec ? sec.id : null;
        }
        /* ---------- pregen render entry ---------- */
        function setLoadingNotes() {
          var notes = [
            ['coll-root', '正在加载清赏雅集…'],
            ['anime-root', '正在加载番影留帧…'],
            ['industry-root', '正在加载业界纪事…'],
            ['agent-root', '正在加载 Agent 课札…'],
            ['wk-root', '正在加载七日回望…']
          ];
          for (var i = 0; i < notes.length; i++) {
            var root = document.getElementById(notes[i][0]);
            if (root) {
              while (root.firstChild) { root.removeChild(root.firstChild); } /* R2-O119: retry clears the error note */
              var p = document.createElement('p');
              p.className = 'note';
              p.textContent = notes[i][1];
              root.appendChild(p);
            }
          }
        }
        function setLoadErrorNotes() {
          /* R2-O119: reader-facing copy (no backend path) + local retry
             instead of forcing a whole-page refresh. file:// cannot
             fetch at all, so no retry button there. */
          var msg = '合集数据暂时未能加载，请检查网络后重试。';
          var ids = ['coll-root', 'anime-root', 'industry-root', 'agent-root', 'wk-root'];
          for (var i = 0; i < ids.length; i++) {
            var root = document.getElementById(ids[i]);
            if (!root) { continue; }
            while (root.firstChild) { root.removeChild(root.firstChild); }
            var p = document.createElement('p');
            p.className = 'note';
            p.textContent = msg;
            root.appendChild(p);
            if (window.location.protocol !== 'file:') {
              var retryBtn = document.createElement('button');
              retryBtn.type = 'button';
              retryBtn.className = 'coll-more-btn';
              retryBtn.textContent = '重试';
              retryBtn.addEventListener('click', function () { loadCollections(); });
              root.appendChild(retryBtn);
            }
          }
        }
        /* R2-O118/O119: idempotent, re-callable collections load.
           In-flight lock prevents duplicate renders/listeners on
           repeated retry clicks; a loaded payload is never refetched.
           The response must self-certify its build version (same
           contract as issues-manifest / search-index): a missing or
           mismatched buildVersion is a load failure, never rendered,
           so a stale collections.json cannot mix into a new shell.
           Monolith inline data is same-build by construction and
           bypasses this path entirely. */
        var collLoading = false;
        var collLoaded = false;
        function loadCollections(attempt) {
          window.__loadCollections = loadCollections;
          var tries = typeof attempt === 'number' ? attempt : 0;
          if (collLoading || collLoaded) { return; }
          if (typeof window.fetch !== 'function') { window.__collState = 'failed'; setLoadErrorNotes(); return; }
          collLoading = true; window.__collState = 'loading';
          if (tries === 0) { setLoadingNotes(); }
          var _ver = (typeof window.__BUILD_VERSION__ === 'string' && window.__BUILD_VERSION__)
            ? ('?v=' + encodeURIComponent(window.__BUILD_VERSION__)) : '';
          var fetchUrl = './data/collections.json' + _ver;
          var req = (typeof window.__fetchWithTimeout === 'function')
            ? window.__fetchWithTimeout(fetchUrl, { cache: 'default' }, 25000)
            : window.fetch(fetchUrl, { cache: 'default' }); /* R2-O110 */
          req.then(function (res) {
            if (!res.ok) { throw new Error('HTTP ' + res.status); }
            return res.json();
          }).then(function (c) {
            collLoading = false;
            if (!c || typeof c.buildVersion !== 'string' ||
                c.buildVersion !== window.__BUILD_VERSION__) {
              window.__collState = 'failed'; setLoadErrorNotes(); /* R2-O118: version conflict = failure */
              return;
            }
            renderFromCollections(c); /* R2-O119: throws -> catch, retry stays live */
            collLoaded = true; window.__collState = 'loaded';
          }).catch(function (err) {
            collLoading = false;
            collLoaded = false;
            var isStructural = err && err.message === 'collections structure invalid';
            if (!isStructural && tries < 1) {
              window.setTimeout(function () {
                if (!collLoaded && !collLoading) { loadCollections(tries + 1); }
              }, 600);
              return;
            }
            window.__collState = 'failed';
            setLoadErrorNotes();
          });
        }
        /* R2-O243: light deep structure validation, run before any
           DOM mutation. The top-level guard alone let malformed
           inner rows/spans throw mid-render (fetch path recovered
           via catch, but only after a transient half-render; the
           monolith inline call had no catch at all). Every field
           the renderers dereference is type-checked here; unknown
           extra fields stay allowed. */
        function validateCollectionsDeep(c) {
          function bad() { throw new Error('collections structure invalid'); }
          function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
          function isDs(v) { return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v); }
          function optStr(v) { return v === undefined || typeof v === 'string'; }
          function checkRows(rows) {
            if (!Array.isArray(rows)) { bad(); }
            for (var i = 0; i < rows.length; i++) {
              var r = rows[i];
              if (!isObj(r) || !isDs(r.ds) || typeof r.title !== 'string' ||
                  !optStr(r.sub) || !optStr(r.syn) || !optStr(r.tool)) { bad(); }
            }
          }
          var i, j;
          for (i = 0; i < c.dates.length; i++) {
            if (!isDs(c.dates[i])) { bad(); }
          }
          if (c.latestDate !== undefined && c.latestDate !== null &&
              !isDs(c.latestDate)) { bad(); }
          for (i = 0; i < c.groups.length; i++) {
            if (!isObj(c.groups[i]) || typeof c.groups[i].key !== 'string' ||
                !c.groups[i].key) { bad(); }
            checkRows(c.groups[i].rows);
          }
          checkRows(c.anime.rows);
          checkRows(c.agent.rows);
          if (!Array.isArray(c.weeks.spans)) { bad(); }
          for (i = 0; i < c.weeks.spans.length; i++) {
            var span = c.weeks.spans[i];
            if (!isObj(span) || !Array.isArray(span.days) ||
                span.days.length === 0) { bad(); }
            for (j = 0; j < span.days.length; j++) {
              if (!isDs(span.days[j])) { bad(); }
            }
            if (span.keyItems !== undefined) {
              if (!Array.isArray(span.keyItems)) { bad(); }
              for (j = 0; j < span.keyItems.length; j++) {
                var it = span.keyItems[j];
                if (!isObj(it) || typeof it.t !== 'string' ||
                    !isDs(it.ds) || !optStr(it.href)) { bad(); }
              }
            }
          }
          if (c.byDate !== undefined) {
            if (!isObj(c.byDate)) { bad(); }
            for (var ds in c.byDate) {
              var bd = c.byDate[ds];
              if (!isObj(bd)) { bad(); }
              if (bd.headlines !== undefined) {
                if (!Array.isArray(bd.headlines)) { bad(); }
                for (i = 0; i < bd.headlines.length; i++) {
                  var h = bd.headlines[i];
                  if (!isObj(h) || typeof h.cat !== 'string' ||
                      !Array.isArray(h.titles)) { bad(); }
                  for (j = 0; j < h.titles.length; j++) {
                    if (typeof h.titles[j] !== 'string') { bad(); }
                  }
                }
              }
              if (bd.flashnews !== undefined) {
                if (!Array.isArray(bd.flashnews)) { bad(); }
                for (i = 0; i < bd.flashnews.length; i++) {
                  if (typeof bd.flashnews[i] !== 'string') { bad(); }
                }
              }
              if (bd.quickread !== undefined) {
                if (!Array.isArray(bd.quickread)) { bad(); }
                for (i = 0; i < bd.quickread.length; i++) {
                  var q = bd.quickread[i];
                  if (!isObj(q) || typeof q.t !== 'string' ||
                      !optStr(q.href)) { bad(); }
                }
              }
            }
          }
          if (c.industry !== undefined) {
            if (!isObj(c.industry) || !Array.isArray(c.industry.items)) { bad(); }
            for (i = 0; i < c.industry.items.length; i++) {
              var ind = c.industry.items[i];
              if (!isObj(ind) || typeof ind.id !== 'string' || !ind.id ||
                  typeof ind.date !== 'string' || typeof ind.kind !== 'string' ||
                  typeof ind.title !== 'string' || !optStr(ind.summary) ||
                  !optStr(ind.dateLabel) || !optStr(ind.kindLabel) ||
                  !optStr(ind.issueDs) || !optStr(ind.issueNo) ||
                  !optStr(ind.sectionId) || !optStr(ind.origin)) { bad(); }
              if (ind.sources !== undefined) {
                if (!Array.isArray(ind.sources)) { bad(); }
                for (j = 0; j < ind.sources.length; j++) {
                  var s = ind.sources[j];
                  if (!isObj(s) || typeof s.label !== 'string' || !optStr(s.url)) { bad(); }
                }
              }
            }
          }
          if (c.lunarByDate !== undefined && !isObj(c.lunarByDate)) { bad(); }
          if (c.files !== undefined && !isObj(c.files)) { bad(); }
        }
        function renderFromCollections(c) {
          /* R2-O119 minimal structure guard (O108/O127 contract): a
             version-correct but malformed payload must fail into the
             retry path, not half-render. Types per build output:
             dates/groups arrays; anime/agent/weeks objects. */
          if (!c || typeof c !== 'object' || Array.isArray(c) ||
              !Array.isArray(c.dates) || !Array.isArray(c.groups) ||
              !c.anime || typeof c.anime !== 'object' || Array.isArray(c.anime) ||
              !c.agent || typeof c.agent !== 'object' || Array.isArray(c.agent) ||
              !c.weeks || typeof c.weeks !== 'object' || Array.isArray(c.weeks)) {
            throw new Error('collections structure invalid');
          }
          validateCollectionsDeep(c); /* R2-O243: before any DOM change */
          closeCollDetail(); /* R2-O115/O116: re-render kills any open/pending detail */
          COLL = c;
          renderedViews = { coll: false, anime: false, agent: false, weekly: false };
          idleRenderScheduled = false;
          buildDataFromCollections(c);
          if (window.__COLLECTIONS_DATA__) {
            renderOneCollectionsView('coll');
            renderOneCollectionsView('anime');
            renderOneCollectionsView('agent');
            renderOneCollectionsView('weekly');
            return;
          }
          var vColl = document.getElementById('view-collections');
          var vAnime = document.getElementById('view-anime');
          var vAgent = document.getElementById('view-agent');
          var vWk = document.getElementById('view-weekly');
          if (vColl && !vColl.hidden) { renderOneCollectionsView('coll'); }
          if (vAnime && !vAnime.hidden) { renderOneCollectionsView('anime'); }
          if (vAgent && !vAgent.hidden) { renderOneCollectionsView('agent'); }
          if (vWk && !vWk.hidden) { renderOneCollectionsView('weekly'); }
          scheduleIdleCollectionsRender();
        }
        var renderedViews = { coll: false, anime: false, agent: false, weekly: false };
        var idleRenderScheduled = false;
        function renderOneCollectionsView(kind) {
          if (!COLL || renderedViews[kind]) { return; }
          if (kind === 'coll') { renderedViews.coll = true; renderCollections(); }
          else if (kind === 'anime') { renderedViews.anime = true; renderAnime(); }
          else if (kind === 'agent') { renderedViews.agent = true; renderAgent(); }
          else if (kind === 'weekly') { renderedViews.weekly = true; renderWeekly(); }
        }
        window.__ensureCollectionsView = renderOneCollectionsView;
        function scheduleIdleCollectionsRender() {
          if (idleRenderScheduled || !COLL) { return; }
          idleRenderScheduled = true;
          var kinds = ['weekly', 'coll', 'anime', 'agent'];
          var idx = 0;
          function step() {
            while (idx < kinds.length && renderedViews[kinds[idx]]) { idx++; }
            if (idx >= kinds.length) { idleRenderScheduled = false; return; }
            renderOneCollectionsView(kinds[idx++]);
            if (idx < kinds.length) {
              if (typeof window.requestIdleCallback === 'function') {
                window.requestIdleCallback(step, { timeout: 2500 });
              } else {
                window.setTimeout(step, 80);
              }
            } else {
              idleRenderScheduled = false;
            }
          }
          if (typeof window.requestIdleCallback === 'function') {
            window.requestIdleCallback(step, { timeout: 2500 });
          } else {
            window.setTimeout(step, 400);
          }
        }

        /* ---------- open an issue at a section (archive mechanism) ---------- */
        function openIssue(ds, secId, origin) {
          if (origin && window.__setIssueOrigin) { window.__setIssueOrigin(origin); }
          var item = document.querySelector('.arch-item[data-open-date="' + ds + '"]');
          if (item) { item.click(); }
          /* R2-O013: capture the nav token after the synthetic click
             (showIssue bumps it synchronously); if the reader moves
             on before the delayed scroll fires, abandon it instead
             of dragging focus into a hidden panel. */
          var navTok = (typeof window.__getNavToken === 'function')
            ? window.__getNavToken() : undefined;
          function doScroll() {
            if (!secId) { return; }
            if (navTok !== undefined && typeof window.__getNavToken === 'function' &&
                navTok !== window.__getNavToken()) { return; }
            var el = document.getElementById(secId);
            if (el && !(el.closest && el.closest('[hidden]'))) {
              el.scrollIntoView({ behavior: (window.__scrollBehavior ? window.__scrollBehavior() : 'smooth'), block: 'start' }); /* R2-O044 */
              if (typeof window.__focusSection === 'function') { window.__focusSection(el); } /* R2-O040 */
            }
          }
          /* [95+ L3] 面板按需加载后，滚动须等面板就位；加载器未挂时沿用旧 480ms。 */
          if (typeof window.__ensureIssuePanel === 'function') {
            Promise.resolve(window.__ensureIssuePanel(ds)).then(function () { window.setTimeout(doScroll, 60); });
          } else {
            window.setTimeout(doScroll, 480);
          }
        }
        /* ---------- collections: inline full text (2026-11-19) ----------
           Same interaction as the 号外合集 (tap a row, read the full
           text right here), but the text expands in place under the
           row instead of swapping the whole view: the source section
           is cloned (ids stripped so the page never has two of them),
           a footer offers 「在当期查看 →」 (the old jump) and 收起.
           One open detail per list; tapping the row again collapses
           it. If the section is somehow missing, fall back to the
           old jump so the row never goes dead. Weekly day blocks
           (2026-11-27) reuse this for their 「阅读全文 →」 buttons,
           passing the day div as anchor so the detail lands below
           the whole day block instead of inside its header row. */
        var openCollDetail = null; /* { btn, box } currently open, if any */
        /* R2-O241: cloning a section for inline expansion must not
           duplicate ids, but stripping every inner id (the old
           approach) orphaned any aria-labelledby/describedby/
           controls, label[for] or href="#..." pointing inside the
           clone. Remap inner ids under a per-clone prefix and
           rewrite same-subtree references to match; references to
           the clone root (whose id is removed) or to elements
           outside the clone are dropped for aria/for-style
           bindings (they would bind to the hidden original),
           while href="#..." to outside targets stays as ordinary
           navigation. Duplicate source ids get suffixed copies;
           references resolve to the first. */
        var collCloneSeq = 0;
        function remapCloneIds(clone) {
          collCloneSeq++;
          var prefix = 'coll-clone-' + collCloneSeq + '-';
          var els = [];
          (function walk(el) {
            els.push(el);
            var ch = el.children || [];
            for (var i = 0; i < ch.length; i++) { walk(ch[i]); }
          })(clone);
          var rootId = clone.getAttribute('id');
          clone.removeAttribute('id');
          var map = {};
          var counts = {};
          for (var i = 1; i < els.length; i++) {
            var oldId = els[i].getAttribute('id');
            if (!oldId) { continue; }
            counts[oldId] = (counts[oldId] || 0) + 1;
            var newId = prefix + oldId +
              (counts[oldId] > 1 ? '-' + counts[oldId] : '');
            if (counts[oldId] === 1) { map[oldId] = newId; }
            els[i].setAttribute('id', newId);
          }
          function mapToken(tok) {
            return Object.prototype.hasOwnProperty.call(map, tok)
              ? map[tok] : null;
          }
          var tokenAttrs = ['aria-labelledby', 'aria-describedby',
                            'aria-controls', 'aria-owns', 'headers'];
          var singleAttrs = ['for', 'list'];
          for (var j = 0; j < els.length; j++) {
            var el = els[j];
            for (var t = 0; t < tokenAttrs.length; t++) {
              var raw = el.getAttribute(tokenAttrs[t]);
              if (raw === null) { continue; }
              var kept = [];
              var toks = raw.split(/\s+/);
              for (var k = 0; k < toks.length; k++) {
                if (!toks[k]) { continue; }
                var mapped = mapToken(toks[k]);
                if (mapped) { kept.push(mapped); }
              }
              if (kept.length) { el.setAttribute(tokenAttrs[t], kept.join(' ')); }
              else { el.removeAttribute(tokenAttrs[t]); }
            }
            for (var u = 0; u < singleAttrs.length; u++) {
              var single = el.getAttribute(singleAttrs[u]);
              if (single === null) { continue; }
              var singleMapped = mapToken(single);
              if (singleMapped) { el.setAttribute(singleAttrs[u], singleMapped); }
              else { el.removeAttribute(singleAttrs[u]); }
            }
            var href = el.getAttribute('href');
            if (href && href.charAt(0) === '#' && href.length > 1) {
              var target = href.slice(1);
              try { target = decodeURIComponent(target); } catch (e) { /* keep raw */ }
              var hrefMapped = mapToken(target);
              if (hrefMapped) { el.setAttribute('href', '#' + hrefMapped); }
              else if (target === rootId) { el.removeAttribute('href'); }
              /* outside targets: ordinary navigation, keep as-is */
            }
          }
        }
        /* R2-O115/O116/O117: async detail lifecycle token. Every new
           expansion, collapse, list fold, week switch, view switch
           and re-render bumps detailToken, so a late callback from a
           superseded request can never insert an orphan panel, land
           in a folded/hidden list, crash on a detached host, or
           hijack navigation the reader has already moved away from.
           pendingDetail tracks the one in-flight request (if any);
           re-tapping its row cancels it. */
        var detailToken = 0;
        var pendingDetail = null; /* { btn, token } in flight, if any */
        function invalidateCollDetail() {
          detailToken++;
          if (pendingDetail) {
            pendingDetail.btn.removeAttribute('aria-busy');
            pendingDetail = null;
          }
        }
        function closeCollDetail() {
          invalidateCollDetail();
          if (!openCollDetail) { return; }
          if (openCollDetail.box.parentNode) { openCollDetail.box.parentNode.removeChild(openCollDetail.box); }
          openCollDetail.btn.setAttribute('aria-expanded', 'false');
          openCollDetail = null;
        }
        function collHostAlive(btn, host) {
          return !!(host && host.isConnected && host.parentNode && !btn.hidden &&
            !(btn.closest && btn.closest('[hidden]')));
        }
        function insertCollDetail(btn, host, box) {
          host.parentNode.insertBefore(box, host.nextSibling);
          btn.setAttribute('aria-expanded', 'true');
          openCollDetail = { btn: btn, box: box };
        }
        function toggleCollDetail(btn, ds, key, origin, anchor) {
          if (typeof window.__userNav === 'function') { window.__userNav(); } /* R2-O008: reader's latest action wins over pending deep link */
          if (openCollDetail && openCollDetail.btn === btn) { closeCollDetail(); return; }
          if (pendingDetail && pendingDetail.btn === btn) { invalidateCollDetail(); return; } /* R2-O115: re-tap cancels the in-flight load */
          closeCollDetail();
          var tok = ++detailToken;
          pendingDetail = { btn: btn, token: tok };
          btn.setAttribute('aria-busy', 'true');
          var host = anchor || btn; /* weekly day blocks pass their day div */
          /* [95+ L3] 详情源异步取（见 getSectionNode）：面板在页上时同步命中；
             不在页上时取期文件再克隆；取不到时行内提示＋手动跳转/重试
             （R2-O117：绝不自动 openIssue 抢夺导航）。 */
          function onFound(found) {
            if (tok !== detailToken) { return; } /* superseded: silent drop */
            pendingDetail = null;
            btn.removeAttribute('aria-busy');
            if (!collHostAlive(btn, host)) { return; } /* R2-O116: folded/detached/hidden */
            if (!found) {
              var failBox = document.createElement('div');
              failBox.className = 'coll-detail';
              var failNote = document.createElement('p');
              failNote.className = 'note';
              failNote.textContent = '这一条的原文暂时没能加载出来。';
              failBox.appendChild(failNote);
              var failFoot = document.createElement('div');
              failFoot.className = 'coll-detail-foot';
              var failClose = document.createElement('button');
              failClose.type = 'button';
              failClose.className = 'coll-detail-close';
              failClose.textContent = '收起 ↑';
              failClose.addEventListener('click', function (ev) { ev.stopPropagation(); closeCollDetail(); });
              failFoot.appendChild(failClose);
              var failRetry = document.createElement('button');
              failRetry.type = 'button';
              failRetry.className = 'coll-detail-jump';
              failRetry.textContent = '重试';
              failRetry.addEventListener('click', function (ev) {
                ev.stopPropagation();
                closeCollDetail();
                toggleCollDetail(btn, ds, key, origin, anchor);
              });
              failFoot.appendChild(failRetry);
              var failJump = document.createElement('button');
              failJump.type = 'button';
              failJump.className = 'coll-detail-jump';
              failJump.textContent = '打开该期日报 →';
              failJump.addEventListener('click', function (ev) {
                ev.stopPropagation();
                openIssue(ds, sectionIdFor(ds, key), origin);
              });
              failFoot.appendChild(failJump);
              failBox.appendChild(failFoot);
              insertCollDetail(btn, host, failBox);
              return;
            }
            var sec = found.node;
            var jumpKey = found.jumpKey;
            var box = document.createElement('div');
            box.className = 'coll-detail';
            var clone = sec.cloneNode(true);
            /* 包一至包三补审 R01（P2-01 反向隔离）：父栏行（金句 / 每日一曲 /
               AI 一招）克隆整栏时会把合并子块（一诗 / 新番 / Agent 课）一并
               带出来。父栏只展开自己的内容，子块从克隆里剥掉；旧期独立栏
               本来就没有子块，不受影响。子块行仍走 subBlk，只含子块。 */
            var childSel = { quote: '.sub-poem', ai: '.sub-agent', song: '.sub-flashnews' }[key];
            if (childSel) { var stray = clone.querySelector(childSel); if (stray) { stray.remove(); } }
            remapCloneIds(clone); /* R2-O241: prefix inner ids + rewrite refs */
            box.appendChild(clone);
            var foot = document.createElement('div');
            foot.className = 'coll-detail-foot';
            var back = document.createElement('button');
            back.type = 'button';
            back.className = 'coll-detail-close';
            back.textContent = '收起 ↑';
            back.addEventListener('click', function (ev) { ev.stopPropagation(); closeCollDetail(); });
            foot.appendChild(back);
            var jump = document.createElement('button');
            jump.type = 'button';
            jump.className = 'coll-detail-jump';
            jump.textContent = '在当期查看 →';
            jump.addEventListener('click', function (ev) {
              ev.stopPropagation();
              openIssue(ds, sectionIdFor(ds, jumpKey), origin);
            });
            foot.appendChild(jump);
            box.appendChild(foot);
            insertCollDetail(btn, host, box);
          }
          getSectionNode(ds, key).then(onFound, function () { onFound(null); });
        }
        function makeRow(ds, key, title, sub, origin, syn) {
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'coll-item';
          /* [95+ L2] 合集/一漫/Agent 三个标签页的行给确定性 id（与
             data/search-index.json 里同类条目的 anchorId 同一规则：
             coll-<栏 key>-<日期>；金句行 key 为 'quote'，见调用处
             grp.sec），搜索结果跳转靠它定位行；每周回顾行（origin
             'weekly'）不给 id，避免与合集页同 (key, ds) 的行重复 id。 */
          if (origin === 'collections' || origin === 'anime' || origin === 'agent') {
            btn.id = 'coll-' + key + '-' + ds;
          }
          var main = document.createElement('span');
          main.className = 'coll-main';
          var line = document.createElement('span');
          line.className = 'coll-line';
          var t = document.createElement('span');
          t.className = 'coll-title';
          t.textContent = title;
          line.appendChild(t);
          if (sub) {
            var s = document.createElement('span');
            s.className = 'coll-sub';
            s.textContent = sub;
            line.appendChild(s);
          }
          main.appendChild(line);
          if (syn) {
            var sy = document.createElement('span');
            sy.className = 'coll-syn';
            sy.textContent = syn;
            main.appendChild(sy);
          }
          var dt = document.createElement('span');
          dt.className = 'coll-date';
          dt.textContent = fmtTitle(ds);
          main.appendChild(dt);
          btn.appendChild(main);
          var go = document.createElement('span');
          go.className = 'coll-go';
          go.textContent = '阅读全文 →';
          btn.appendChild(go);
          btn.setAttribute('aria-expanded', 'false');
          btn.addEventListener('click', function () { toggleCollDetail(btn, ds, key, origin); });
          return btn;
        }
        function subHead(parent, title, note) {
          var head = document.createElement('div');
          head.className = 'coll-h';
          var h3 = document.createElement('h3');
          h3.textContent = title;
          head.appendChild(h3);
          if (note) {
            var n = document.createElement('span');
            n.className = 'note';
            n.textContent = note;
            head.appendChild(n);
          }
          parent.appendChild(head);
        }

        /* ---------- collections: 读过 / 听过 / 一诗 / 金句 / 天文（共 5 组）----------
           （每日一漫与 Agent 合集各有独立标签页，见下方「每日一漫」「Agent 合集」
           两节，分别渲染自同一 entry.anime、entry.agent 字段。） */
        function renderCollections() {
        var collRoot = document.getElementById('coll-root');
        if (collRoot) {
          while (collRoot.firstChild) { collRoot.removeChild(collRoot.firstChild); } /* 清掉“正在加载…”占位 */
          var groups = [
            { key: 'reading', h: '读过', note: '每日阅读推荐过的书' },
            { key: 'song', h: '听过', note: '每日一曲推荐过的歌' },
            { key: 'poem', h: '一诗', note: '每日一诗读过的诗' },
            { key: 'quoteColl', sec: 'quote', h: '金句', note: '每日金句收录的句子' },
            { key: 'astronomy', h: '天文', note: '天文知识讲过的主题' }
          ];
          for (var g = 0; g < groups.length; g++) {
            (function (grp) {
              var rows = [];
              for (var i = dates.length - 1; i >= 0; i--) {
                var e = data[dates[i]];
                if (e && e[grp.key]) { rows.push({ ds: dates[i], v: e[grp.key] }); }
              }
              subHead(collRoot, grp.h, grp.note + ' · 共 ' + rows.length + ' 条');
              var list = document.createElement('div');
              list.className = 'coll-list';
              var LIMIT_SHOW = 5;
              var extras = [];
              for (var r = 0; r < rows.length; r++) {
                var rowEl = makeRow(rows[r].ds, grp.sec || grp.key, rows[r].v.title, rows[r].v.sub, 'collections');
                if (r >= LIMIT_SHOW) {
                  rowEl.hidden = true;
                  rowEl.classList.add('coll-extra-row');
                  extras.push(rowEl);
                }
                list.appendChild(rowEl);
              }
              collRoot.appendChild(list);
              if (extras.length) {
                var moreBtn = document.createElement('button');
                moreBtn.type = 'button';
                moreBtn.className = 'coll-more-btn';
                /* [95+ L2] 确定性 id，与 search-index.json 里该组条目的
                   moreBtnId 同一规则，供搜索结果跳转时先展开隐藏行。 */
                moreBtn.id = 'coll-more-' + (grp.sec || grp.key);
                moreBtn.setAttribute('aria-expanded', 'false');
                var expandTxt = '展开其余 ' + extras.length + ' 条（共 ' + rows.length + ' 条） ↓';
                var collapseTxt = '收起至前 ' + LIMIT_SHOW + ' 条 ↑';
                moreBtn.textContent = expandTxt;
                moreBtn.addEventListener('click', function () {
                  var expanded = moreBtn.getAttribute('aria-expanded') === 'true';
                  if (expanded) {
                    /* [95+ fix C16] 收起时：只要打开的详情属于本组
                       （首 5 行＋extras，即其按钮仍在本组 .coll-list 内），
                       一律先关详情再隐藏 extras；旧条件只覆盖 extras 行，
                       首 5 行的详情收起后会残留在已收起的列表里。 */
                    if (openCollDetail && list.contains(openCollDetail.btn)) { closeCollDetail(); }
                    if (pendingDetail && list.contains(pendingDetail.btn)) { invalidateCollDetail(); } /* R2-O116 */
                    for (var k = 0; k < extras.length; k++) { extras[k].hidden = true; }
                    moreBtn.setAttribute('aria-expanded', 'false');
                    moreBtn.textContent = expandTxt;
                  } else {
                    for (var k = 0; k < extras.length; k++) { extras[k].hidden = false; }
                    moreBtn.setAttribute('aria-expanded', 'true');
                    moreBtn.textContent = collapseTxt;
                  }
                });
                collRoot.appendChild(moreBtn);
              }
            })(groups[g]);
          }
        }
        }

        /* ---------- 每日一漫：§23 的独立合集 ----------
           One row per issue, newest first, in the collections'
           row style, rendered from the same entry.anime field
           the 合集's old 看过 group used (the group was removed
           2026-11-12 so the picks live only here): the anime
           title as the title, its 出品/原作 credit line as the
           sub, the issue date under it, and the right-aligned
           “阅读全文 →” opening the §23 text right under the row
           (2026-11-19: inline expansion, 号外 logic) — with
           origin 'anime', so the footer's 「在当期查看 →」 jump
           lands back with 「← 返回每日一漫」. The header count
           is written from the same rows, so it always matches
           the list. §24 新番快讯 is news and stays out of
           this tab. */
        var INDUSTRY_KINDS = [
          { key: 'all', label: '全部' },
          { key: 'obituary', label: '讣告' },
          { key: 'company', label: '公司' },
          { key: 'policy', label: '政策' },
          { key: 'ending', label: '完结' }
        ];
        var INDUSTRY_KIND_LABEL = { obituary: '讣告', company: '公司', policy: '政策', ending: '完结' };
        var industryFilter = 'all';

        function industryMonthKey(item) {
          var s = String(item.sortDate || item.date || '');
          var m = s.match(/^(\d{4})-(\d{2})/);
          return m ? (m[1] + '-' + m[2]) : 'other';
        }
        function industryMonthTitle(mk) {
          var m = mk.match(/^(\d{4})-(\d{2})$/);
          return m ? (m[1] + ' 年 ' + Number(m[2]) + ' 月') : '其他时间';
        }
        function buildIndustryCard(item) {
          var card = document.createElement('article');
          card.className = 'industry-card';
          var kind = INDUSTRY_KIND_LABEL[item.kind] ? item.kind : 'obituary';
          card.setAttribute('data-kind', kind);
          if (item.id) { card.setAttribute('data-event-id', item.id); }

          var meta = document.createElement('div');
          meta.className = 'industry-meta';

          var left = document.createElement('div');
          left.className = 'industry-meta-left';

          var badge = document.createElement('span');
          badge.className = 'industry-kind industry-kind--' + kind;
          badge.textContent = item.kindLabel || INDUSTRY_KIND_LABEL[kind];
          left.appendChild(badge);

          var dt = document.createElement('span');
          dt.className = 'industry-date';
          dt.textContent = item.dateLabel || item.date || '';
          left.appendChild(dt);
          meta.appendChild(left);

          var originWrap = document.createElement('div');
          originWrap.className = 'industry-origin';
          if (item.issueDs) {
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'industry-issue-btn';
            btn.textContent = (item.issueNo ? ('第 ' + item.issueNo + ' 期') : item.issueDs) + ' →';
            btn.setAttribute('aria-label', '前往 ' + (item.issueNo ? ('第 ' + item.issueNo + ' 期') : item.issueDs) + ' 番讯与业界');
            (function (ds, secId) {
              btn.addEventListener('click', function () {
                openIssue(ds, secId || sectionIdFor(ds, 'flashnews'), 'anime');
              });
            })(item.issueDs, item.sectionId || '');
            originWrap.appendChild(btn);
          } else {
            var seedTag = document.createElement('span');
            seedTag.className = 'industry-seed-tag';
            seedTag.textContent = '历史补录';
            originWrap.appendChild(seedTag);
          }
          meta.appendChild(originWrap);
          card.appendChild(meta);

          var h3 = document.createElement('h3');
          h3.className = 'industry-title';
          h3.textContent = item.title || '';
          card.appendChild(h3);

          if (item.summary) {
            var p = document.createElement('p');
            p.className = 'industry-body';
            p.textContent = item.summary;
            card.appendChild(p);
          }

          var sources = Array.isArray(item.sources) ? item.sources : [];
          if (sources.length) {
            var srcRow = document.createElement('div');
            srcRow.className = 'industry-sources';
            var lbl = document.createElement('span');
            lbl.className = 'industry-sources-label';
            lbl.textContent = '双源核验';
            srcRow.appendChild(lbl);
            for (var si = 0; si < sources.length; si++) {
              if (si > 0) {
                var sep = document.createElement('span');
                sep.className = 'industry-source-sep';
                sep.setAttribute('aria-hidden', 'true');
                sep.textContent = '·';
                srcRow.appendChild(sep);
              }
              var src = sources[si];
              var srcUrl = (src && typeof src.url === 'string') ? src.url.trim() : '';
              var colonIdx = srcUrl.indexOf(':');
              var srcProto = colonIdx > 0 ? srcUrl.slice(0, colonIdx).toLowerCase() : '';
              var isHttpUrl = (srcProto === 'https' || srcProto === 'http') &&
                srcUrl.charAt(colonIdx + 1) === '/' && srcUrl.charAt(colonIdx + 2) === '/';
              if (isHttpUrl) {
                var a = document.createElement('a');
                a.href = srcUrl;
                a.target = '_blank';
                a.rel = 'noopener noreferrer';
                a.textContent = src.label || srcUrl;
                srcRow.appendChild(a);
              } else {
                var sp = document.createElement('span');
                sp.className = 'industry-source-pending';
                sp.textContent = (src && src.label) ? src.label : ('来源 ' + (si + 1) + '（待补）');
                srcRow.appendChild(sp);
              }
            }
            card.appendChild(srcRow);
          }
          return card;
        }

        var animeSubpanel = 'picks';
        var animeSubtabsBound = false;

        function setAnimeSubpanel(mode, opts) {
          var next = (mode === 'industry') ? 'industry' : 'picks';
          animeSubpanel = next;
          var picksSec = document.getElementById('anime-picks-section');
          var indSec = document.getElementById('anime-industry-section');
          var picksBtn = document.getElementById('anime-subtab-picks');
          var indBtn = document.getElementById('anime-subtab-industry');
          if (picksSec) { picksSec.hidden = (next !== 'picks'); }
          if (indSec) { indSec.hidden = (next !== 'industry'); }
          if (picksBtn) {
            picksBtn.classList.toggle('is-active', next === 'picks');
            picksBtn.setAttribute('aria-pressed', next === 'picks' ? 'true' : 'false');
          }
          if (indBtn) {
            indBtn.classList.toggle('is-active', next === 'industry');
            indBtn.setAttribute('aria-pressed', next === 'industry' ? 'true' : 'false');
          }
          if (!(opts && opts.noScroll)) {
            var bar = document.getElementById('anime-subtabs-bar');
            var view = document.getElementById('view-anime');
            if (view && !view.hidden && bar) {
              var tabsH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--tabs-h')) || 59;
              var viewTop = Math.max(0, Math.floor(view.getBoundingClientRect().top + window.scrollY - tabsH - 12));
              if (window.scrollY > viewTop + 8) {
                window.scrollTo({ top: viewTop, left: 0, behavior: 'instant' });
              }
            }
          }
          if (window.__mintShell && typeof window.__mintShell.rebuild === 'function') {
            window.__mintShell.rebuild();
          }
        }
        window.setAnimeSubpanel = setAnimeSubpanel;

        function bindAnimeSubtabs() {
          if (animeSubtabsBound) { return; }
          var picksBtn = document.getElementById('anime-subtab-picks');
          var indBtn = document.getElementById('anime-subtab-industry');
          if (!picksBtn || !indBtn) { return; }
          animeSubtabsBound = true;
          picksBtn.addEventListener('click', function () { setAnimeSubpanel('picks'); });
          indBtn.addEventListener('click', function () { setAnimeSubpanel('industry'); });
          var btns = [picksBtn, indBtn];
          for (var bi = 0; bi < btns.length; bi++) {
            (function (idx) {
              btns[idx].addEventListener('keydown', function (e) {
                var target = -1;
                if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { target = (idx === 0) ? 1 : 0; }
                else if (e.key === 'Home') { target = 0; }
                else if (e.key === 'End') { target = 1; }
                if (target >= 0) {
                  e.preventDefault();
                  btns[target].focus();
                  setAnimeSubpanel(target === 1 ? 'industry' : 'picks');
                }
              });
            })(bi);
          }
        }

        function renderIndustryArchive() {
          var root = document.getElementById('industry-root');
          if (!root) { return; }
          while (root.firstChild) { root.removeChild(root.firstChild); }
          var allItems = (COLL && COLL.industry && Array.isArray(COLL.industry.items))
            ? COLL.industry.items : [];
          var cntEl = document.getElementById('industry-count');
          if (cntEl) { cntEl.textContent = '共 ' + allItems.length + ' 条'; }
          var tabIndCnt = document.getElementById('anime-subtab-industry-count');
          if (tabIndCnt) { tabIndCnt.textContent = String(allItems.length); }

          var counts = { all: allItems.length, obituary: 0, company: 0, policy: 0, ending: 0 };
          for (var ci = 0; ci < allItems.length; ci++) {
            var k = allItems[ci].kind;
            if (Object.prototype.hasOwnProperty.call(counts, k)) { counts[k]++; }
          }
          var filtersEl = document.getElementById('industry-filters');
          if (filtersEl) {
            while (filtersEl.firstChild) { filtersEl.removeChild(filtersEl.firstChild); }
            for (var fi = 0; fi < INDUSTRY_KINDS.length; fi++) {
              (function (kf) {
                var b = document.createElement('button');
                b.type = 'button';
                b.className = 'industry-filter-btn' + (industryFilter === kf.key ? ' is-active' : '');
                b.setAttribute('aria-pressed', industryFilter === kf.key ? 'true' : 'false');
                var txt = document.createElement('span');
                txt.textContent = kf.label;
                b.appendChild(txt);
                var num = document.createElement('span');
                num.className = 'industry-filter-count';
                num.textContent = String(counts[kf.key] || 0);
                b.appendChild(num);
                b.addEventListener('click', function () {
                  industryFilter = kf.key;
                  renderIndustryArchive();
                  if (window.__mintShell && typeof window.__mintShell.rebuild === 'function') {
                    window.__mintShell.rebuild();
                  }
                });
                filtersEl.appendChild(b);
              })(INDUSTRY_KINDS[fi]);
            }
          }

          var filtered = [];
          for (var i = 0; i < allItems.length; i++) {
            if (industryFilter === 'all' || allItems[i].kind === industryFilter) {
              filtered.push(allItems[i]);
            }
          }
          if (!filtered.length) {
            var empty = document.createElement('p');
            empty.className = 'industry-empty';
            empty.textContent = '该类别暂无归档条目。';
            root.appendChild(empty);
            return;
          }

          var monthOrder = [];
          var byMonth = {};
          for (var j = 0; j < filtered.length; j++) {
            var mk = industryMonthKey(filtered[j]);
            if (!byMonth[mk]) {
              byMonth[mk] = [];
              monthOrder.push(mk);
            }
            byMonth[mk].push(filtered[j]);
          }
          for (var m = 0; m < monthOrder.length; m++) {
            var grp = document.createElement('div');
            grp.className = 'industry-month-group';
            var mhead = document.createElement('div');
            mhead.className = 'industry-month-head';
            var mt = document.createElement('h3');
            mt.className = 'industry-month-title';
            mt.textContent = industryMonthTitle(monthOrder[m]);
            var mc = document.createElement('span');
            mc.className = 'industry-month-count';
            mc.textContent = byMonth[monthOrder[m]].length + ' 条';
            mhead.appendChild(mt);
            mhead.appendChild(mc);
            grp.appendChild(mhead);

            var list = document.createElement('div');
            list.className = 'industry-list';
            for (var r = 0; r < byMonth[monthOrder[m]].length; r++) {
              list.appendChild(buildIndustryCard(byMonth[monthOrder[m]][r]));
            }
            grp.appendChild(list);
            root.appendChild(grp);
          }
        }

        function renderAnime() {
        bindAnimeSubtabs();
        var animeRoot = document.getElementById('anime-root');
        if (animeRoot) {
          while (animeRoot.firstChild) { animeRoot.removeChild(animeRoot.firstChild); } /* 清掉“正在加载…”占位 */
          var arows = [];
          for (var ai2 = dates.length - 1; ai2 >= 0; ai2--) {
            var ae = data[dates[ai2]];
            if (ae && ae.anime) { arows.push({ ds: dates[ai2], v: ae.anime }); }
          }
          var acount = document.getElementById('anime-count');
          if (acount) { acount.textContent = '共 ' + arows.length + ' 条'; }
          var tabPicksCnt = document.getElementById('anime-subtab-picks-count');
          if (tabPicksCnt) { tabPicksCnt.textContent = String(arows.length); }
          var alist = document.createElement('div');
          alist.className = 'coll-list';
          for (var ar = 0; ar < arows.length; ar++) {
            alist.appendChild(makeRow(arows[ar].ds, 'anime', arows[ar].v.title, arows[ar].v.sub, 'anime', arows[ar].v.syn || ''));
          }
          animeRoot.appendChild(alist);
        }
        renderIndustryArchive();
        setAnimeSubpanel(animeSubpanel, { noScroll: true });
        }

        /* ---------- Agent 课札：按主题批次分组，默认最新在前 ----------
           Chronological runs sharing the same entry.agent.tool form a
           themed batch (e.g. Claude Code / Muse Code / Codex /
           Antigravity / DeepSeek Harness). Batches and lessons inside
           each batch default to newest-first so the latest lesson sits
           at the very top; a quiet sort button lets readers flip to
           第 1 课 → 第 N 课 for sequential study, and filter chips let
           readers focus on any single batch. Every row keeps
           .coll-item + #coll-agent-<ds> for search, TOC rail, and
           inline expansion compatibility. */
        var agentBatchFilter = 'all';
        var agentSortOrder = 'desc';
        function renderAgent() {
        var agentRoot = document.getElementById('agent-root');
        if (!agentRoot) { return; }
        while (agentRoot.firstChild) { agentRoot.removeChild(agentRoot.firstChild); } /* 清掉“正在加载…”占位 */
        var grows = [];
        for (var gi2 = 0; gi2 < dates.length; gi2++) {
          var ge = data[dates[gi2]];
          if (ge && ge.agent) { grows.push({ ds: dates[gi2], v: ge.agent }); }
        }
        var latestDs = grows.length ? grows[grows.length - 1].ds : '';
        var batches = [];
        for (var gr = 0; gr < grows.length; gr++) {
          var item = grows[gr];
          var tool = (item.v && item.v.tool) ? String(item.v.tool).trim() : '其他专题';
          var cur = batches.length ? batches[batches.length - 1] : null;
          if (!cur || cur.tool !== tool) {
            cur = {
              id: 'batch-' + (batches.length + 1),
              batchNo: batches.length + 1,
              tool: tool,
              startDs: item.ds,
              endDs: item.ds,
              items: []
            };
            batches.push(cur);
          }
          cur.endDs = item.ds;
          cur.items.push({
            ds: item.ds,
            v: item.v,
            lessonIdx: cur.items.length + 1,
            isLatestOverall: item.ds === latestDs
          });
        }
        var totalBatches = batches.length;
        var gcount = document.getElementById('agent-count');
        if (gcount) {
          gcount.textContent = '共 ' + grows.length + ' 课 · ' + totalBatches + ' 个主题批次';
        }
        function pad2(n) { return n < 10 ? ('0' + n) : String(n); }
        function fmtBatchDates(a, b) {
          if (!a) { return ''; }
          if (a === b) { return a.replace(/-/g, '.') + ' 起'; }
          if (a.slice(0, 4) === b.slice(0, 4)) {
            return a.replace(/-/g, '.') + ' — ' + b.slice(5).replace(/-/g, '.');
          }
          return a.replace(/-/g, '.') + ' — ' + b.replace(/-/g, '.');
        }
        var filterStillValid = (agentBatchFilter === 'all');
        for (var bv = 0; bv < batches.length; bv++) {
          if (batches[bv].id === agentBatchFilter) { filterStillValid = true; break; }
        }
        if (!filterStillValid) { agentBatchFilter = 'all'; }

        /* Top toolbar: themed batch filter chips (newest first) + sort toggle */
        var toolbar = document.createElement('div');
        toolbar.className = 'agent-toolbar';

        var filterBar = document.createElement('div');
        filterBar.className = 'agent-filter-bar';
        filterBar.setAttribute('role', 'group');
        filterBar.setAttribute('aria-label', '按主题批次筛选');

        var chipEls = [];
        function makeChip(id, label, count, isLive) {
          var chip = document.createElement('button');
          chip.type = 'button';
          chip.className = 'agent-chip' + (agentBatchFilter === id ? ' is-active' : '');
          chip.setAttribute('data-batch-filter', id);
          chip.setAttribute('aria-pressed', agentBatchFilter === id ? 'true' : 'false');
          if (isLive) {
            var dot = document.createElement('span');
            dot.className = 'agent-chip-dot';
            dot.setAttribute('aria-hidden', 'true');
            chip.appendChild(dot);
          }
          var lbl = document.createElement('span');
          lbl.className = 'agent-chip-label';
          lbl.textContent = label;
          chip.appendChild(lbl);
          var num = document.createElement('span');
          num.className = 'agent-chip-n';
          num.textContent = String(count);
          chip.appendChild(num);
          chip.addEventListener('click', function () { applyAgentFilter(id); });
          chipEls.push(chip);
          filterBar.appendChild(chip);
        }
        makeChip('all', '全部专题', grows.length, false);
        for (var fb = batches.length - 1; fb >= 0; fb--) {
          var fBatch = batches[fb];
          makeChip(fBatch.id, fBatch.tool, fBatch.items.length, fb === batches.length - 1);
        }
        toolbar.appendChild(filterBar);

        var sortBtn = document.createElement('button');
        sortBtn.type = 'button';
        sortBtn.className = 'agent-sort-btn';
        sortBtn.textContent = agentSortOrder === 'desc' ? '↓ 最新在前' : '↑ 正序学习';
        sortBtn.setAttribute('aria-label', agentSortOrder === 'desc' ? '当前最新在前，点击切换为正序学习' : '当前正序学习，点击切换为最新在前');
        sortBtn.addEventListener('click', function () {
          if (openCollDetail && agentRoot.contains(openCollDetail.btn)) { closeCollDetail(); }
          if (pendingDetail && agentRoot.contains(pendingDetail.btn)) { invalidateCollDetail(); }
          agentSortOrder = (agentSortOrder === 'desc') ? 'asc' : 'desc';
          renderAgent();
          if (window.__mintShell && typeof window.__mintShell.rebuild === 'function') {
            window.__mintShell.rebuild();
          }
        });
        toolbar.appendChild(sortBtn);
        agentRoot.appendChild(toolbar);

        var batchesWrap = document.createElement('div');
        batchesWrap.className = 'agent-batches';
        var orderedBatches = agentSortOrder === 'desc' ? batches.slice().reverse() : batches.slice();
        var batchEls = [];

        for (var bi = 0; bi < orderedBatches.length; bi++) {
          var batch = orderedBatches[bi];
          var isLatestBatch = (batch.batchNo === totalBatches);
          var sec = document.createElement('section');
          sec.className = 'agent-batch' + (isLatestBatch ? ' is-latest' : '');
          sec.id = 'agent-' + batch.id;
          sec.setAttribute('data-batch-id', batch.id);
          sec.setAttribute('data-tool', batch.tool);
          if (agentBatchFilter !== 'all' && agentBatchFilter !== batch.id) {
            sec.hidden = true;
          }

          var head = document.createElement('header');
          head.className = 'agent-batch-head';

          var titleWrap = document.createElement('div');
          titleWrap.className = 'agent-batch-title-wrap';

          var eyebrow = document.createElement('div');
          eyebrow.className = 'agent-batch-eyebrow';

          var bNo = document.createElement('span');
          bNo.className = 'agent-batch-no';
          bNo.textContent = '第 ' + pad2(batch.batchNo) + ' 批';
          eyebrow.appendChild(bNo);

          var bStatus = document.createElement('span');
          bStatus.className = 'agent-batch-status' + (isLatestBatch ? ' is-live' : '');
          if (isLatestBatch && batch.items.length < 5) {
            bStatus.textContent = '连载中';
          } else if (isLatestBatch) {
            bStatus.textContent = '最新专题';
          } else {
            bStatus.textContent = '已完结';
          }
          eyebrow.appendChild(bStatus);
          titleWrap.appendChild(eyebrow);

          var h3 = document.createElement('h3');
          h3.className = 'agent-batch-title';
          h3.textContent = batch.tool;
          titleWrap.appendChild(h3);
          head.appendChild(titleWrap);

          var meta = document.createElement('div');
          meta.className = 'agent-batch-meta';

          var dRange = document.createElement('span');
          dRange.className = 'agent-batch-dates';
          dRange.textContent = fmtBatchDates(batch.startDs, batch.endDs);
          meta.appendChild(dRange);

          var bCount = document.createElement('span');
          bCount.className = 'agent-batch-count';
          bCount.textContent = '共 ' + batch.items.length + ' 课';
          meta.appendChild(bCount);

          head.appendChild(meta);
          sec.appendChild(head);

          var glist = document.createElement('div');
          glist.className = 'coll-list agent-batch-list';
          var orderedItems = agentSortOrder === 'desc' ? batch.items.slice().reverse() : batch.items.slice();
          for (var li = 0; li < orderedItems.length; li++) {
            var lesson = orderedItems[li];
            var rowEl = makeRow(lesson.ds, 'agent', lesson.v.title, lesson.v.sub, 'agent');
            rowEl.classList.add('agent-row');
            if (lesson.isLatestOverall) { rowEl.classList.add('is-latest-lesson'); }
            rowEl.setAttribute('data-tool', batch.tool);

            var seq = document.createElement('span');
            seq.className = 'agent-seq';
            seq.textContent = '第 ' + lesson.lessonIdx + ' 课';
            rowEl.insertBefore(seq, rowEl.firstChild);

            if (lesson.isLatestOverall) {
              var lineEl = rowEl.querySelector('.coll-line');
              if (lineEl) {
                var newBadge = document.createElement('span');
                newBadge.className = 'agent-new-badge';
                newBadge.textContent = '最新';
                lineEl.insertBefore(newBadge, lineEl.firstChild);
              }
            }
            glist.appendChild(rowEl);
          }
          sec.appendChild(glist);
          batchesWrap.appendChild(sec);
          batchEls.push(sec);
        }
        agentRoot.appendChild(batchesWrap);

        function applyAgentFilter(nextId) {
          agentBatchFilter = nextId;
          if (openCollDetail && agentRoot.contains(openCollDetail.btn)) { closeCollDetail(); }
          if (pendingDetail && agentRoot.contains(pendingDetail.btn)) { invalidateCollDetail(); }
          for (var ci = 0; ci < chipEls.length; ci++) {
            var active = chipEls[ci].getAttribute('data-batch-filter') === nextId;
            chipEls[ci].classList.toggle('is-active', active);
            chipEls[ci].setAttribute('aria-pressed', active ? 'true' : 'false');
          }
          for (var bi2 = 0; bi2 < batchEls.length; bi2++) {
            var show = (nextId === 'all') || (batchEls[bi2].getAttribute('data-batch-id') === nextId);
            batchEls[bi2].hidden = !show;
          }
          if (window.__mintShell && typeof window.__mintShell.rebuild === 'function') {
            window.__mintShell.rebuild();
          }
        }
        window.__ensureAgentRowVisible = function (el) {
          if (!el || !agentRoot.contains(el)) { return; }
          var parentBatch = el.closest ? el.closest('.agent-batch') : null;
          if (parentBatch && parentBatch.hidden) {
            applyAgentFilter('all');
          }
        };
        }

        /* ---------- weekly review ---------- */
        /* Every Monday–Sunday week with issues on this page, oldest
           first: start from the Monday of the newest issue's week and
           step back whole weeks. A week counts when every day inside
           the archive span has an issue — so the first partial week
           (from the first issue, 2026-11-01) and the current week in
           progress both appear, and a newly published issue joins the
           current week automatically on the next daily update. */
        function renderWeekly() {
        function dsOf(dt) {
          return dt.getFullYear() + '-' + ('0' + (dt.getMonth() + 1)).slice(-2) + '-' + ('0' + dt.getDate()).slice(-2);
        }
        /* allWindows() 已删：周跨度改由构建时算好、随 collections.json
           的 weeks.spans 下发（见 build.mjs 的 pregenAllWindows，与旧
           版同一算法）；渲染只读 spans。 */
        /* "11 月 2–8 日" within one month; full dates across a
           month or year boundary. */
        /* 包一至包三补审 R04（B1-10/P3-04）：周的自然起止——span 里只有已发
           期的日子，周一或周日缺期时起止会被缩短。按 span 首日的星期推回
           自然周一，周日 = 周一 + 6 天；标签与状态都按自然周算。 */
        function weekBounds(span) {
          var d0 = parseDate(span[0]);
          var dow = (d0.getDay() + 6) % 7; /* Monday = 0 */
          var mon = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() - dow);
          var sun = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 6);
          return { mon: dsOf(mon), sun: dsOf(sun) };
        }
        /* 北京时间今天（与 updateStaleBanner 同一套换算）。 */
        function bjTodayDs() {
          var now = new Date();
          var bj = new Date(now.getTime() + (now.getTimezoneOffset() + 480) * 60000);
          return dsOf(bj);
        }
        function weekLabel(span) {
          var wb = weekBounds(span);
          var a = wb.mon.split('-');
          var b = wb.sun.split('-');
          if (a[0] === b[0] && a[1] === b[1]) {
            return Number(a[1]) + ' 月 ' + Number(a[2]) + '–' + Number(b[2]) + ' 日';
          }
          if (a[0] === b[0]) {
            return Number(a[1]) + ' 月 ' + Number(a[2]) + ' 日 – ' + Number(b[1]) + ' 月 ' + Number(b[2]) + ' 日';
          }
          return a[0] + ' 年 ' + Number(a[1]) + ' 月 ' + Number(a[2]) + ' 日 – ' + b[0] + ' 年 ' + Number(b[1]) + ' 月 ' + Number(b[2]) + ' 日';
        }
        var wkRoot = document.getElementById('wk-root');
        var wkRange = document.getElementById('wk-range');
        var wkPicker = document.getElementById('wk-picker');
        var allWks = (COLL.weeks && COLL.weeks.spans) || [];
        if (wkRoot) { while (wkRoot.firstChild) { wkRoot.removeChild(wkRoot.firstChild); } } /* 清掉“正在加载…”占位 */
        function weekStatus(span, isLatest) {
          var week = span.days || [];
          var wb = weekBounds(week);
          var today = bjTodayDs();
          if (isLatest && today >= wb.mon && today <= wb.sun) {
            return {
              isLive: true,
              badgeText: '本周进行中',
              metaText: '已发布 ' + week.length + ' / 7 期 · 新一期发布后自动更新',
              shortMeta: '进行中 · ' + week.length + ' 期'
            };
          }
          if (isLatest && week.length === 7) {
            return {
              isLive: false,
              badgeText: '最近完整周',
              metaText: '完整 7 期 · 新一期发布后切换到本周',
              shortMeta: '7 期'
            };
          }
          if (week.length === 7) {
            return {
              isLive: false,
              badgeText: '往期回顾',
              metaText: '完整 7 期',
              shortMeta: '7 期'
            };
          }
          return {
            isLive: false,
            badgeText: '往期回顾',
            metaText: '已结束 · 实发 ' + week.length + ' 期',
            shortMeta: week.length + ' 期'
          };
        }
        function weekAnchorYm(span) {
          var wb = weekBounds(span.days || []);
          var dMon = parseDate(wb.mon);
          var dThu = new Date(dMon.getFullYear(), dMon.getMonth(), dMon.getDate() + 3);
          var y = String(dThu.getFullYear());
          var m = dThu.getMonth() + 1;
          return { y: y, m: m, ym: y + '-' + ('0' + m).slice(-2) };
        }
        function weekLabelFull(days) {
          var wb = weekBounds(days);
          var a = wb.mon.split('-');
          var b = wb.sun.split('-');
          var curY = bjTodayDs().slice(0, 4);
          var base = weekLabel(days);
          if (a[0] === b[0] && a[0] !== curY) {
            return a[0] + ' 年 ' + base;
          }
          return base;
        }
        function renderWeek(span, isLatest) {
          var week = span.days || [];
          closeCollDetail(); /* a detail opened under the old week dies with its rows; drop the stale reference */
          while (wkRoot.firstChild) { wkRoot.removeChild(wkRoot.firstChild); }
          /* 03-06 关键条目摘编（最多 3–5 条）：构建时已按同一取法算好
             （见 build.mjs 的 pregenKeyItems），这里只读 span.keyItems。 */
          (function () {
            var items = (span.keyItems || []).slice();
            if (items.length) {
              subHead(wkRoot, '关键条目摘编', '本周最值得读的 ' + items.length + ' 条（取自各期「3 分钟快读」或头条）');
              var dl = document.createElement('div');
              dl.className = 'coll-list';
              for (var ii = 0; ii < items.length; ii++) {
                (function (it) {
                  var btn = document.createElement('button');
                  btn.type = 'button';
                  btn.className = 'coll-item';
                  var main = document.createElement('span');
                  main.className = 'coll-main';
                  var line = document.createElement('span');
                  line.className = 'coll-line';
                  var t = document.createElement('span');
                  t.className = 'coll-title';
                  t.textContent = it.t;
                  line.appendChild(t);
                  main.appendChild(line);
                  var dt = document.createElement('span');
                  dt.className = 'coll-date';
                  dt.textContent = fmtTitle(it.ds);
                  main.appendChild(dt);
                  btn.appendChild(main);
                  var go = document.createElement('span');
                  go.className = 'coll-go';
                  go.textContent = '阅读全文 →';
                  btn.appendChild(go);
                  btn.addEventListener('click', function () {
                    var secId = '';
                    if (it.href && it.href.charAt(0) === '#') { secId = it.href.slice(1); }
                    openIssue(it.ds, secId, 'weekly');
                  });
                  dl.appendChild(btn);
                })(items[ii]);
              }
              wkRoot.appendChild(dl);
            }
          })();
          subHead(wkRoot, '本周大新闻', '各期「今日要闻」标题汇总');
          for (var w = 0; w < week.length; w++) {
            (function (wds) {
              var we = data[wds];
              if (!we || !we.headlines || !we.headlines.length) { return; }
              var day = document.createElement('div');
              day.className = 'wk-day';
              var dh = document.createElement('div');
              dh.className = 'wk-day-head';
              var dsp = document.createElement('span');
              dsp.className = 'd';
              dsp.textContent = fmtTitle(wds);
              dh.appendChild(dsp);
              var ob = document.createElement('button');
              ob.type = 'button';
              ob.className = 'wk-open';
              ob.textContent = '阅读全文 →';
              ob.setAttribute('aria-expanded', 'false');
              ob.addEventListener('click', function () { toggleCollDetail(ob, wds, 'headlines', 'weekly', day); });
              dh.appendChild(ob);
              day.appendChild(dh);
              for (var c = 0; c < we.headlines.length; c++) {
                var line = document.createElement('p');
                line.className = 'wk-line';
                var cb = document.createElement('b');
                cb.textContent = we.headlines[c].cat;
                line.appendChild(cb);
                line.appendChild(document.createTextNode(' · ' + we.headlines[c].titles.join('；')));
                day.appendChild(line);
              }
              wkRoot.appendChild(day);
            })(week[w]);
          }
          subHead(wkRoot, week.length + ' 金句', '各期「每日金句」');
          var qlist = document.createElement('div');
          qlist.className = 'coll-list';
          for (var qi = week.length - 1; qi >= 0; qi--) {
            var qe = data[week[qi]];
            if (qe && qe.quote) { qlist.appendChild(makeRow(week[qi], 'quote', qe.quote.q, qe.quote.from, 'weekly')); }
          }
          wkRoot.appendChild(qlist);
          subHead(wkRoot, week.length + ' 一诗', '各期「每日一诗」');
          var plist = document.createElement('div');
          plist.className = 'coll-list';
          for (var pli = week.length - 1; pli >= 0; pli--) {
            var ple = data[week[pli]];
            if (ple && ple.poem) { plist.appendChild(makeRow(week[pli], 'poem', ple.poem.title, ple.poem.sub, 'weekly')); }
          }
          wkRoot.appendChild(plist);
          var kinds = [
            { key: 'song', h: week.length + ' 一曲' },
            { key: 'anime', h: week.length + ' 一漫' }
          ];
          for (var kg = 0; kg < kinds.length; kg++) {
            (function (k2) {
              subHead(wkRoot, k2.h, null);
              var ll = document.createElement('div');
              ll.className = 'coll-list';
              for (var i2 = week.length - 1; i2 >= 0; i2--) {
                var ee = data[week[i2]];
                if (ee && ee[k2.key]) { ll.appendChild(makeRow(week[i2], k2.key, ee[k2.key].title, ee[k2.key].sub, 'weekly')); }
              }
              wkRoot.appendChild(ll);
            })(kinds[kg]);
          }
          /* 本周新番快讯：各期 §24 的标题汇总，按天分组，跟「本周大新闻」
             一个格式；无消息的日子跳过；整周都没有就不出这块。 */
          var hasFlash = false;
          for (var fw = 0; fw < week.length; fw++) {
            var fwe = data[week[fw]];
            if (fwe && fwe.flashnews && fwe.flashnews.length) { hasFlash = true; break; }
          }
          if (hasFlash) {
            subHead(wkRoot, '本周新番快讯', '各期「新番快讯」标题汇总');
            for (var fd = 0; fd < week.length; fd++) {
              (function (wds) {
                var we = data[wds];
                if (!we || !we.flashnews || !we.flashnews.length) { return; }
                var day = document.createElement('div');
                day.className = 'wk-day';
                var dh = document.createElement('div');
                dh.className = 'wk-day-head';
                var dsp = document.createElement('span');
                dsp.className = 'd';
                dsp.textContent = fmtTitle(wds);
                dh.appendChild(dsp);
                var ob = document.createElement('button');
                ob.type = 'button';
                ob.className = 'wk-open';
                ob.textContent = '阅读全文 →';
                ob.setAttribute('aria-expanded', 'false');
                ob.addEventListener('click', function () { toggleCollDetail(ob, wds, 'flashnews', 'weekly', day); });
                dh.appendChild(ob);
                day.appendChild(dh);
                for (var fc = 0; fc < we.flashnews.length; fc++) {
                  var line = document.createElement('p');
                  line.className = 'wk-line';
                  line.textContent = we.flashnews[fc];
                  day.appendChild(line);
                }
                wkRoot.appendChild(day);
              })(week[fd]);
            }
          }
        }

        /* Week switcher bar + expandable year/month-grouped panel:
           fixed height regardless of total week count (6 / 52 / 104+). */
        if (wkRange && allWks.length) {
          wkRange.textContent = '共 ' + allWks.length + ' 周 · 每周一至周日';
        }
        if (wkPicker && allWks.length) {
          while (wkPicker.firstChild) { wkPicker.removeChild(wkPicker.firstChild); }
        }
        if (wkRoot && allWks.length) {
          var curIdx = allWks.length - 1;
          var panelOpen = false;
          var wkMeta = [];
          var yearList = [];
          var yearSeen = {};
          for (var mi = 0; mi < allWks.length; mi++) {
            var ymInfo = weekAnchorYm(allWks[mi]);
            wkMeta.push(ymInfo);
            if (!yearSeen[ymInfo.y]) {
              yearSeen[ymInfo.y] = true;
              yearList.push(ymInfo.y);
            }
          }
          yearList.reverse(); /* newest year first */
          var activeYear = wkMeta[curIdx].y;

          var bar = document.createElement('div');
          bar.className = 'wk-bar';

          var prevBtn = document.createElement('button');
          prevBtn.type = 'button';
          prevBtn.className = 'wk-step wk-prev';
          prevBtn.textContent = '← 上一周';
          prevBtn.setAttribute('aria-label', '查看更早一周');

          var triggerBtn = document.createElement('button');
          triggerBtn.type = 'button';
          triggerBtn.className = 'wk-trigger';
          triggerBtn.setAttribute('aria-expanded', 'false');
          triggerBtn.setAttribute('aria-controls', 'wk-panel');
          triggerBtn.setAttribute('aria-label', '展开全部周次目录');

          var curRow = document.createElement('span');
          curRow.className = 'wk-cur-row';
          var curLabel = document.createElement('span');
          curLabel.className = 'wk-cur-label serif';
          var caret = document.createElement('span');
          caret.className = 'wk-caret';
          caret.setAttribute('aria-hidden', 'true');
          caret.textContent = '▾';
          curRow.appendChild(curLabel);
          curRow.appendChild(caret);

          var statusRow = document.createElement('span');
          statusRow.className = 'wk-status-row';
          var badgeEl = document.createElement('span');
          badgeEl.className = 'wk-badge';
          var metaEl = document.createElement('span');
          metaEl.className = 'wk-meta';
          statusRow.appendChild(badgeEl);
          statusRow.appendChild(metaEl);

          triggerBtn.appendChild(curRow);
          triggerBtn.appendChild(statusRow);

          var homeBtn = document.createElement('button');
          homeBtn.type = 'button';
          homeBtn.className = 'wk-home';
          homeBtn.textContent = '回到本周';
          homeBtn.hidden = true;

          var nextBtn = document.createElement('button');
          nextBtn.type = 'button';
          nextBtn.className = 'wk-step wk-next';
          nextBtn.textContent = '下一周 →';
          nextBtn.setAttribute('aria-label', '查看更新一周');

          bar.appendChild(prevBtn);
          bar.appendChild(triggerBtn);
          bar.appendChild(homeBtn);
          bar.appendChild(nextBtn);

          var panel = document.createElement('div');
          panel.className = 'wk-panel';
          panel.id = 'wk-panel';
          panel.setAttribute('role', 'region');
          panel.setAttribute('aria-label', '全部周次目录');
          panel.hidden = true;

          var panelHead = document.createElement('div');
          panelHead.className = 'wk-panel-head';
          var panelTitle = document.createElement('span');
          panelTitle.className = 'wk-panel-title';
          panelTitle.textContent = '选择周次（共 ' + allWks.length + ' 周）';
          panelHead.appendChild(panelTitle);

          var yearsWrap = null;
          if (yearList.length >= 2) {
            yearsWrap = document.createElement('div');
            yearsWrap.className = 'wk-years';
            yearsWrap.setAttribute('role', 'group');
            yearsWrap.setAttribute('aria-label', '按年份筛选');
            panelHead.appendChild(yearsWrap);
          }

          var closeBtn = document.createElement('button');
          closeBtn.type = 'button';
          closeBtn.className = 'wk-panel-close';
          closeBtn.textContent = '收起';
          panelHead.appendChild(closeBtn);

          var panelBody = document.createElement('div');
          panelBody.className = 'wk-panel-body';

          panel.appendChild(panelHead);
          panel.appendChild(panelBody);

          if (wkPicker) {
            wkPicker.appendChild(bar);
            wkPicker.appendChild(panel);
          }

          function renderPanel() {
            /* R2-O244: rebuilding the year/week buttons destroys the
               focused node; remember an in-panel focus target and
               restore it to the same year/week button afterwards.
               Focus outside the panel is never stolen. */
            var ae = document.activeElement;
            var focusYear = null;
            var focusWeek = null;
            if (ae && panel.contains(ae)) {
              focusYear = ae.getAttribute('data-year');
              focusWeek = ae.getAttribute('data-week-idx');
            }
            if (yearsWrap) {
              while (yearsWrap.firstChild) { yearsWrap.removeChild(yearsWrap.firstChild); }
              for (var yi = 0; yi < yearList.length; yi++) {
                (function (yr) {
                  var yb = document.createElement('button');
                  yb.type = 'button';
                  yb.className = 'wk-year-btn';
                  yb.setAttribute('data-year', yr); /* R2-O244 */
                  yb.textContent = yr + ' 年';
                  yb.setAttribute('aria-pressed', yr === activeYear ? 'true' : 'false');
                  yb.addEventListener('click', function () {
                    activeYear = yr;
                    renderPanel();
                  });
                  yearsWrap.appendChild(yb);
                })(yearList[yi]);
              }
            }
            while (panelBody.firstChild) { panelBody.removeChild(panelBody.firstChild); }
            var groups = [];
            var groupMap = {};
            for (var gi = allWks.length - 1; gi >= 0; gi--) {
              var info = wkMeta[gi];
              if (yearList.length >= 2 && info.y !== activeYear) { continue; }
              if (!groupMap[info.ym]) {
                groupMap[info.ym] = { y: info.y, m: info.m, indices: [] };
                groups.push(groupMap[info.ym]);
              }
              groupMap[info.ym].indices.push(gi);
            }
            for (var g = 0; g < groups.length; g++) {
              var grp = groups[g];
              var sec = document.createElement('div');
              sec.className = 'wk-month-group';
              var mh = document.createElement('div');
              mh.className = 'wk-month-head';
              var mt = document.createElement('span');
              mt.textContent = grp.y + ' 年 ' + grp.m + ' 月';
              var mc = document.createElement('span');
              mc.className = 'wk-month-cnt';
              mc.textContent = grp.indices.length + ' 周';
              mh.appendChild(mt);
              mh.appendChild(mc);
              sec.appendChild(mh);

              var grid = document.createElement('div');
              grid.className = 'wk-month-grid';
              for (var k = 0; k < grp.indices.length; k++) {
                (function (idx) {
                  var sp = allWks[idx];
                  var st = weekStatus(sp, idx === allWks.length - 1);
                  var item = document.createElement('button');
                  item.type = 'button';
                  item.className = 'wk-item';
                  item.setAttribute('data-week-idx', String(idx)); /* R2-O244 */
                  if (idx === curIdx) { item.setAttribute('aria-current', 'true'); }
                  var lb = document.createElement('span');
                  lb.className = 'wk-item-label';
                  lb.textContent = weekLabel(sp.days);
                  var mt2 = document.createElement('span');
                  mt2.className = 'wk-item-meta' + (st.isLive ? ' is-live' : '');
                  mt2.textContent = (idx === curIdx ? '✓ ' : '') + st.shortMeta;
                  item.appendChild(lb);
                  item.appendChild(mt2);
                  item.addEventListener('click', function () {
                    selectWeek(idx);
                    setPanelOpen(false);
                    triggerBtn.focus();
                  });
                  grid.appendChild(item);
                })(grp.indices[k]);
              }
              sec.appendChild(grid);
              panelBody.appendChild(sec);
            }
            if (focusYear !== null || focusWeek !== null) {
              var restore = null;
              if (focusYear !== null && yearsWrap) {
                restore = yearsWrap.querySelector(
                  'button[data-year="' + focusYear + '"]');
              } else if (focusWeek !== null) {
                restore = panelBody.querySelector(
                  'button[data-week-idx="' + focusWeek + '"]');
              }
              if (!restore && yearsWrap) {
                restore = yearsWrap.querySelector(
                  'button[data-year="' + activeYear + '"]');
              }
              if (restore) { restore.focus(); }
            }
          }

          function setPanelOpen(open) {
            panelOpen = !!open;
            panel.hidden = !panelOpen;
            triggerBtn.setAttribute('aria-expanded', panelOpen ? 'true' : 'false');
            if (panelOpen) {
              activeYear = wkMeta[curIdx].y;
              renderPanel();
            }
          }

          function selectWeek(idx) {
            if (idx < 0) { idx = 0; }
            if (idx >= allWks.length) { idx = allWks.length - 1; }
            curIdx = idx;
            activeYear = wkMeta[curIdx].y;
            var sp = allWks[curIdx];
            var isLatest = curIdx === allWks.length - 1;
            var st = weekStatus(sp, isLatest);
            curLabel.textContent = weekLabelFull(sp.days);
            badgeEl.className = 'wk-badge' + (st.isLive ? ' is-live' : '');
            while (badgeEl.firstChild) { badgeEl.removeChild(badgeEl.firstChild); }
            if (st.isLive) {
              var dot = document.createElement('span');
              dot.className = 'wk-dot';
              dot.setAttribute('aria-hidden', 'true');
              badgeEl.appendChild(dot);
            }
            badgeEl.appendChild(document.createTextNode(st.badgeText));
            metaEl.textContent = st.metaText;
            prevBtn.disabled = curIdx <= 0;
            nextBtn.disabled = curIdx >= allWks.length - 1;
            homeBtn.hidden = isLatest;
            if (panelOpen) { renderPanel(); }
            renderWeek(sp, isLatest);
          }

          prevBtn.addEventListener('click', function () { selectWeek(curIdx - 1); });
          nextBtn.addEventListener('click', function () { selectWeek(curIdx + 1); });
          homeBtn.addEventListener('click', function () {
            selectWeek(allWks.length - 1);
            if (panelOpen) { setPanelOpen(false); }
          });
          triggerBtn.addEventListener('click', function () { setPanelOpen(!panelOpen); });
          closeBtn.addEventListener('click', function () {
            setPanelOpen(false);
            triggerBtn.focus();
          });
          document.addEventListener('click', function (ev) {
            if (panelOpen && wkPicker && !wkPicker.contains(ev.target)) {
              setPanelOpen(false);
            }
          });
          document.addEventListener('keydown', function (ev) {
            if (panelOpen && ev.key === 'Escape') {
              /* R2-O245 (same contract as R2-O224): only return
                 focus to the trigger when focus was inside the
                 panel; a reader who has moved elsewhere just
                 closes it, focus is never yanked back. */
              var insidePanel = panel.contains(document.activeElement);
              setPanelOpen(false);
              if (insidePanel) { triggerBtn.focus(); }
            }
          });

          selectWeek(allWks.length - 1);
        }
        }

        /* ---------- the new views join the tab switching ---------- */
        var tabColl = document.getElementById('tab-collections');
        var tabWk = document.getElementById('tab-weekly');
        var tabBreaking = document.getElementById('tab-breaking');
        var tabAnime = document.getElementById('tab-anime');
        var tabAgent = document.getElementById('tab-agent');
        var tabAbout = document.getElementById('tab-about');
        var tabTutorial = document.getElementById('tab-tutorial');
        var viewColl = document.getElementById('view-collections');
        var viewWk = document.getElementById('view-weekly');
        var viewAnime = document.getElementById('view-anime');
        var viewAgent = document.getElementById('view-agent');
        var viewTutorial = document.getElementById('view-tutorial');
        var viewLatest = document.getElementById('view-latest');
        var viewArchive = document.getElementById('view-archive');
        var tabLatest = document.getElementById('tab-latest');
        var tabArchive = document.getElementById('tab-archive');
        /* [95+ L3] 旧版这里存静态 NodeList；按需加载后新面板不在快照里，
           showMine 会漏藏。改为每次现取（预研 §1 共性第 2 点）。 */
        function allPanels() { return document.querySelectorAll('.issue-panel'); }
        function hideMine() {
          invalidateCollDetail(); /* R2-O116: leaving the view kills in-flight detail */
          if (viewColl) { viewColl.hidden = true; }
          if (viewWk) { viewWk.hidden = true; }
          /* [95+ P3-I1] 号外/关于现取：懒加载后占位 div 被片段根 replaceWith，
             静态引用会指向已离树的空 div（设计 §2.4“按 id 查，加载前后都命中”）；
             其余 5 个视图常驻壳内，仍用静态引用；函数职责与调用点不变。 */
          var vb = document.getElementById('view-breaking');
          if (vb) { vb.hidden = true; }
          if (viewAnime) { viewAnime.hidden = true; }
          if (viewAgent) { viewAgent.hidden = true; }
          var va = document.getElementById('view-about');
          if (va) { va.hidden = true; }
          if (viewTutorial) { viewTutorial.hidden = true; }
          if (tabColl) { tabColl.setAttribute('aria-selected', 'false'); }
          if (tabWk) { tabWk.setAttribute('aria-selected', 'false'); }
          if (tabBreaking) { tabBreaking.setAttribute('aria-selected', 'false'); }
          if (tabAnime) { tabAnime.setAttribute('aria-selected', 'false'); }
          if (tabAgent) { tabAgent.setAttribute('aria-selected', 'false'); }
          if (tabAbout) { tabAbout.setAttribute('aria-selected', 'false'); }
          if (tabTutorial) { tabTutorial.setAttribute('aria-selected', 'false'); }
        }
        function showMine(view, tab) {
          /* [95+ P3-I1] 号外/关于异步化：view 传 'breaking' | 'about' 时先 await
             ensureExtra 取面板，成功才 hideMine＋显示，失败停在原视图＋状态条
             （设计 §2.4/§4）；其余 5 个常驻视图仍走同步分支。 */
          if (view === 'breaking' || view === 'about') { return showExtraMine(view, tab); }
          invalidateCollDetail(); /* R2-O116 */
          if (typeof window.__userNav === 'function') { window.__userNav(); } /* R2-O008 */
          if (typeof window.__hideLoadStatus === 'function') { window.__hideLoadStatus(); } /* R2-O010 */
          /* [95+ L2] extras 标签切换也是导航：在途的异步 showIssue 须作废。 */
          if (typeof window.__bumpNavToken === 'function') { window.__bumpNavToken(); }
          rememberScroll();
          hideMine();
          viewLatest.hidden = true;
          viewArchive.hidden = true;
          var _ps = allPanels();
          for (var i = 0; i < _ps.length; i++) { _ps[i].hidden = true; }
          tabLatest.setAttribute('aria-selected', 'false');
          tabArchive.setAttribute('aria-selected', 'false');
          var collKind = view === viewColl ? 'coll' : (view === viewWk ? 'weekly' : (view === viewAnime ? 'anime' : (view === viewAgent ? 'agent' : '')));
          if (collKind) {
            if (COLL) { renderOneCollectionsView(collKind); }
            else if (!collLoaded && !collLoading && window.location.protocol !== 'file:' && typeof window.fetch === 'function') { loadCollections(0); }
          }
          view.hidden = false;
          tab.setAttribute('aria-selected', 'true');
          settleScroll(view.id);
        }
        /* [95+ P3-I1] extras 异步切换：加载中 200ms 后出状态条（与 showIssue 同款
           规则，文案见设计 §4）；成功才切视图，失败留原视图＋失败条＋重试按钮
           （重试重新跑 ensureExtra，不是 showIssue）。 */
        function showExtraMine(key, tab) {
          invalidateCollDetail(); /* R2-O116 */
          if (typeof window.__userNav === 'function') { window.__userNav(); } /* R2-O008 */
          if (typeof window.__hideLoadStatus === 'function') { window.__hideLoadStatus(); } /* R2-O010: clear old bar first */
          if (typeof window.__bumpNavToken === 'function') { window.__bumpNavToken(); }
          var tok = (typeof window.__getNavToken === 'function') ? window.__getNavToken() : undefined;
          rememberScroll();
          var label = key === 'breaking' ? '号外急笺' : '刊记与人';
          if (typeof window.__showLoadingSoon === 'function') {
            window.__showLoadingSoon('正在加载 ' + label + '…');
          }
          var loader = (typeof window.__ensureExtraPanel === 'function') ? window.__ensureExtraPanel : null;
          var p = loader ? Promise.resolve(loader(key)) : Promise.resolve(null);
          return p.then(function (panel) {
            if (typeof window.__hideLoadStatus === 'function') { window.__hideLoadStatus(tok); }
            if (typeof window.__getNavToken === 'function' && tok !== window.__getNavToken()) { return null; }
            if (!panel) {
              window.__skipNextSettleScroll = false; /* R2-O237: no settle coming */
              if (typeof window.__showLoadStatus === 'function') {
                window.__showLoadStatus('error', '加载失败：' + label + '无法加载，请重试。', function () { showMine(key, tab); });
              }
              return null;
            }
            hideMine();
            viewLatest.hidden = true;
            viewArchive.hidden = true;
            var _ps = allPanels();
            for (var i = 0; i < _ps.length; i++) { _ps[i].hidden = true; }
            tabLatest.setAttribute('aria-selected', 'false');
            tabArchive.setAttribute('aria-selected', 'false');
            panel.hidden = false;
            tab.setAttribute('aria-selected', 'true');
            /* R2-O232: same degraded contract as issues. */
            if (typeof window.__showHydrateDegraded === 'function' &&
                typeof window.__hydrateExtraPanel === 'function') {
              window.__showHydrateDegraded(panel, function () {
                window.__hydrateExtraPanel(panel, key);
              });
            }
            settleScroll(panel.id);
            return panel;
          });
        }
        if (tabColl && viewColl) {
          tabColl.addEventListener('click', function () { showMine(viewColl, tabColl); });
        }
        if (tabWk && viewWk) {
          tabWk.addEventListener('click', function () { showMine(viewWk, tabWk); });
        }
        if (tabBreaking) {
          tabBreaking.addEventListener('click', function () { showMine('breaking', tabBreaking); });
        }
        if (tabAnime && viewAnime) {
          tabAnime.addEventListener('click', function () { showMine(viewAnime, tabAnime); });
        }
        if (tabAgent && viewAgent) {
          tabAgent.addEventListener('click', function () { showMine(viewAgent, tabAgent); });
        }
        if (tabAbout) {
          tabAbout.addEventListener('click', function () { showMine('about', tabAbout); });
        }
        if (tabTutorial && viewTutorial) {
          tabTutorial.addEventListener('click', function () { showMine(viewTutorial, tabTutorial); });
        }
        /* Every standard navigation path (tabs, archive entries,
           prev/next, search results, deep links) ends with a standard
           view's hidden attribute being lifted; when that happens the
           two new views close and their tabs deselect. */
        if (window.MutationObserver) {
          var mo = new MutationObserver(function (recs) {
            for (var i = 0; i < recs.length; i++) {
              if (!recs[i].target.hidden) { hideMine(); return; }
            }
          });
          /* R2-O285: MutationObserver 无 unobserve——被观察集 +
             disconnect 后对剩余目标重新 observe。 */
          var moTargets = new Set();
          function moWatch(panel) {
            if (!panel) { return; }
            moTargets.add(panel);
            mo.observe(panel, { attributes: true, attributeFilter: ['hidden'] });
          }
          var watched = [viewLatest, viewArchive];
          var _ap = allPanels();
          for (var p = 0; p < _ap.length; p++) { watched.push(_ap[p]); }
          for (var wv = 0; wv < watched.length; wv++) { moWatch(watched[wv]); }
          window.__part17ObservePanel = moWatch;
          window.__part17UnobservePanel = function (panel) {
            if (!panel || !moTargets.has(panel)) { return; }
            moTargets.delete(panel);
            mo.disconnect();
            moTargets.forEach(function (t) {
              mo.observe(t, { attributes: true, attributeFilter: ['hidden'] });
            });
          };
        }

        /* ---------- archive: 随便看看 ---------- */
        var rnd = document.getElementById('arch-random');
        if (rnd) {
          rnd.addEventListener('click', function () {
            if (!dates.length) { /* R2-O119: never a silent no-op */
              if (typeof window.__showLoadStatus === 'function') {
                window.__showLoadStatus('error', '往期索引暂未就绪，请稍后重试。');
              }
              return;
            }
            var pick = dates[Math.floor(Math.random() * dates.length)];
            var item = document.querySelector('.arch-item[data-open-date="' + pick + '"]');
            if (item) { item.click(); }
          });
        }

        /* ---------- pregen data load (95+ L3) ---------- */
        setLoadingNotes();
        if (window.__COLLECTIONS_DATA__) {
          /* monolith：数据已内联进页面，同步渲染。R2-O243: a
             malformed inline payload must land on the friendly
             error note, not abort the rest of this IIFE. */
          try {
            renderFromCollections(window.__COLLECTIONS_DATA__);
            collLoaded = true; window.__collState = 'loaded';
          } catch (e) {
            window.__collState = 'failed';
            setLoadErrorNotes();
          }
        } else if (window.location.protocol === 'file:') {
          /* file:// 下 fetch 不支持 file: 协议（会报控制台错误），与
             manifest / search-index 的守护一致：不发请求，直接显示提示。 */
          window.__collState = 'failed'; setLoadErrorNotes();
        } else if (typeof window.fetch === 'function') {
          loadCollections(); /* R2-O118/O119 */
        } else {
          window.__collState = 'failed'; setLoadErrorNotes();
        }

      })();
