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
         along exactly as they do for archive navigation. */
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
           day is read from the archive list, which already carries
           it in every entry's title line; nothing is invented here. */
        var lunarByDate = {};
        (function () {
          var its = document.querySelectorAll('.arch-item[data-open-date]');
          for (var li = 0; li < its.length; li++) {
            var lm = its[li].textContent.match(/农历([^ —·]+)/);
            if (lm) { lunarByDate[its[li].getAttribute('data-open-date')] = lm[1]; }
          }
        })();
        function fmtTitle(ds) {
          var p = ds.split('-');
          var s = p[0] + '年' + Number(p[1]) + '月' + Number(p[2]) + '日 · 星期' + WD[parseDate(ds).getDay()];
          if (lunarByDate[ds]) { s += ' · 农历' + lunarByDate[ds]; }
          return s;
        }
        function text(el) {
          return el ? el.textContent.replace(/\s+/g, ' ').trim() : '';
        }

        /* ---------- collect the issues ---------- */
        var latestBox = document.getElementById('view-latest');
        var latestBtn = latestBox ? latestBox.querySelector('.copy-link-btn[data-copy-date]') : null;
        var latestDate = latestBtn ? latestBtn.getAttribute('data-copy-date') : null;
        var archItems = document.querySelectorAll('.arch-item[data-open-date]');
        var dates = [];
        for (var i = 0; i < archItems.length; i++) {
          dates.push(archItems[i].getAttribute('data-open-date'));
        }
        dates.sort(); /* ISO dates sort lexicographically, ascending */
        if (!latestDate && dates.length) { latestDate = dates[dates.length - 1]; }

        function boxFor(ds) {
          if (ds === latestDate) { return latestBox; }
          return document.getElementById('view-' + ds);
        }
        function sectionFor(box, key) {
          if (!box) { return null; }
          var secs = box.querySelectorAll('section.blk[id]');
          for (var i = 0; i < secs.length; i++) {
            var id = secs[i].id;
            if (id === 's-' + key || id.slice(id.length - key.length - 1) === '-' + key) { return secs[i]; }
          }
          return null;
        }
        function sectionIdFor(ds, key) {
          var sec = sectionFor(boxFor(ds), key);
          return sec ? sec.id : null;
        }
        /* "《平凡的世界》——路遥" / "今日推荐：《暖暖》——梁静茹" /
           "今日推荐：《冰菓》（TV 动画 22 集，2012 年，已完结）" */
        function stripOuterParens(s) {
          if (!s) { return s; }
          var open = s.charAt(0);
          var close = open === '（' ? '）' : (open === '(' ? ')' : '');
          if (!close || s.charAt(s.length - 1) !== close) { return s; }
          var depth = 0;
          for (var i = 0; i < s.length; i++) {
            var ch = s.charAt(i);
            if (ch === '（' || ch === '(') { depth++; }
            else if (ch === '）' || ch === ')') {
              depth--;
              if (depth === 0 && i < s.length - 1) { return s; }
            }
          }
          return depth === 0 ? s.slice(1, -1).trim() : s;
        }
        function parseTtl(raw) {
          var t = raw.replace(/^今日推荐：/, '').replace(/^今日书目：/, '').trim();
          var m = t.match(/《([^》]+)》([\s\S]*)$/);
          if (!m) { return { title: t, sub: '' }; }
          var rest = m[2].trim();
          var sub = '';
          if (rest.indexOf('——') === 0) { sub = rest.slice(2).trim(); }
          else if (rest) {
            sub = rest.replace(/^[·・]\s*/, '');
            sub = stripOuterParens(sub);
          }
          return { title: '《' + m[1] + '》', sub: sub };
        }
        function ttlOf(sec) {
          if (!sec) { return null; }
          var el = sec.querySelector('.ttl');
          return el ? parseTtl(text(el)) : null;
        }
        /* Plain .ttl lines with a fixed lead-in （今日英语：/ 今日一招：/
           今日主题：): the entry title is the line minus the lead-in. */
        function ttlTextOf(sec, lead) {
          if (!sec) { return null; }
          var el = sec.querySelector('.ttl');
          if (!el) { return null; }
          var t = text(el);
          if (lead && t.indexOf(lead) === 0) { t = t.slice(lead.length); }
          return t ? { title: t, sub: '' } : null;
        }
        /* 033 期起的合并栏（包二）：后并入的栏不再有独立 section，
           内容包在前栏的一个子块里（.sub-poem / .sub-agent /
           .sub-flashnews）。合集抓取先找独立栏、找不到再找子块，
           旧期走独立栏、新期走子块，两边都兼容。 */
        function subBlk(box, key, cls) {
          var sec = sectionFor(box, key);
          if (!sec) { return null; }
          return sec.querySelector(cls);
        }

        var data = {}; /* ds -> { reading, song, anime, quote, headlines, flashnews } */
        for (var d = 0; d < dates.length; d++) {
          var ds = dates[d];
          var box = boxFor(ds);
          if (!box) { continue; }
          var entry = {};
          entry.reading = ttlOf(sectionFor(box, 'reading'));
          entry.song = ttlOf(sectionFor(box, 'song'));
          entry.anime = ttlOf(sectionFor(box, 'anime'));
          if (entry.anime) {
            /* The anime title line carries format / year specs, not
               the maker. The maker-side credit lives in the section
               text in the unified form "出品 · 公司 ｜ 原作 · 类型"
               (an original work's prose reads "出品 · 公司 ｜ 原创"
               instead; the entry normalizes that to the same unified
               form, "出品 · 公司 ｜ 原创"); the entry takes
               that credit verbatim. When no such
               credit is stated, the entry honestly shows none rather
               than passing the format specs off as one. */
            var aText = text(sectionFor(box, 'anime'));
            var um = aText.match(/出品 · ([^｜，。；]+) ｜ 原作 · ([^，。；]+)/);
            var uo = aText.match(/出品 · ([^｜，。；]+) ｜ 原创/);
            if (um) { entry.anime.sub = '出品 · ' + um[1].replace(/\s+/g, ' ').trim() + ' ｜ 原作 · ' + um[2].replace(/\s+/g, ''); }
            else if (uo) { entry.anime.sub = '出品 · ' + uo[1].replace(/\s+/g, ' ').trim() + ' ｜ 原创'; }
            else { entry.anime.sub = ''; }
            /* The one-line synopsis shown under the title in the 每日一漫
               tab (batch 1, 2026-12-01, M39): prefer the 推荐理由
               paragraph (label stripped), else the first body paragraph
               after the title that is not the theme / credit / pilgrimage
               note. */
            var asec2 = sectionFor(box, 'anime');
            var aps = asec2 ? asec2.querySelectorAll('p:not(.ttl):not(.ttl-link)') : [];
            var syn = '';
            for (var ap = 0; ap < aps.length; ap++) {
              var pt = text(aps[ap]);
              if (!pt) { continue; }
              if (pt.indexOf('推荐理由') === 0) { syn = pt.replace(/^推荐理由[：:]\s*/, ''); break; }
            }
            if (!syn) {
              for (var ap2 = 0; ap2 < aps.length; ap2++) {
                var pt2 = text(aps[ap2]);
                if (!pt2) { continue; }
                if (pt2.indexOf('本周主题') === 0 || pt2.indexOf('圣地巡礼') === 0 || pt2.indexOf('出品 ·') !== -1) { continue; }
                syn = pt2;
                break;
              }
            }
            if (syn) { entry.anime.syn = syn.replace(/^(推荐理由|理由)[：:]\s*/, ''); }
          }
          entry.english = ttlTextOf(sectionFor(box, 'english'), '今日英语：');
          entry.poem = ttlOf(sectionFor(box, 'poem')) || ttlOf(subBlk(box, 'quote', '.sub-poem'));
          entry.ai = ttlTextOf(sectionFor(box, 'ai'), '今日一招：');
          var agentEl = sectionFor(box, 'agent') || subBlk(box, 'ai', '.sub-agent');
          entry.agent = ttlTextOf(agentEl, '今日一课：');
          if (entry.agent) {
            /* The lesson's tool (Claude Code / Muse Code / Codex …):
               first tool name mentioned in the section text. Used to
               tell repeated lesson titles apart in the Agent 合集. */
            var agentSec = agentEl;
            var agentTxt = agentSec ? text(agentSec) : '';
            var agentTools = ['Muse Code', 'Claude Code', 'Codex', 'Antigravity', 'Gemini CLI'];
            var agentBest = -1, agentBestTool = '';
            for (var at2 = 0; at2 < agentTools.length; at2++) {
              var atp = agentTxt.indexOf(agentTools[at2]);
              if (atp !== -1 && (agentBest === -1 || atp < agentBest)) { agentBest = atp; agentBestTool = agentTools[at2]; }
            }
            if (agentBestTool) { entry.agent.tool = agentBestTool; }
          }
          entry.astronomy = ttlTextOf(sectionFor(box, 'astronomy'), '今日主题：');
          var qsec = sectionFor(box, 'quote');
          if (qsec) {
            var q = qsec.querySelector('.quote-card .q');
            var f = qsec.querySelector('.quote-card .from');
            if (q) { entry.quote = { q: text(q), from: text(f).replace(/^——\s*/, '') }; }
          }
          if (entry.quote) { entry.quoteColl = { title: entry.quote.q, sub: entry.quote.from }; }
          var nsec = sectionFor(box, 'headlines');
          var hmod = nsec ? nsec.querySelector('[data-mod="headlines"]') : null;
          if (hmod) {
            entry.headlines = [];
            var arts = hmod.querySelectorAll('.hl');
            for (var a = 0; a < arts.length; a++) {
              var bs = arts[a].querySelectorAll('li b');
              var titles = [];
              for (var b = 0; b < bs.length; b++) { titles.push(text(bs[b])); }
              if (titles.length) {
                entry.headlines.push({ cat: text(arts[a].querySelector('h3')), titles: titles });
              }
            }
          }
          /* §24 新番快讯：一行一条。三种历史写法都要能读：
             (a) <li><b>标题＋关键信息</b>（来源）——描述（11-08/11/17 起）取 <b> 全文；
             (b) <li><b>作品名</b>：新闻……（11-01～07）取 <b> 的作品名；
             (c) <li>《作品》（出品信息）——描述……（11-09/12～15）取第一个 —— 之前。
             无消息的日子没有 <li>，不建字段，回顾里直接跳过那天。 */
          var fsec = sectionFor(box, 'flashnews') || subBlk(box, 'song', '.sub-flashnews');
          if (fsec) {
            var flis = fsec.querySelectorAll('ul.flash li');
            var ftitles = [];
            for (var fi = 0; fi < flis.length; fi++) {
              var fb = flis[fi].querySelector('b');
              var ft = fb ? text(fb) : text(flis[fi]);
              if (!fb) { var cut = ft.indexOf('——'); if (cut >= 0) { ft = ft.slice(0, cut); } }
              ft = ft.replace(/\s+/g, ' ').trim();
              if (ft) { ftitles.push(ft); }
            }
            if (ftitles.length) { entry.flashnews = ftitles; }
          }
          /* 03-06 关键条目摘编：033 期起优先读期头 <details class="quickread"> 的 <li>（4–6 条核心要事＋锚点）；
             001–032 旧期无 quickread，渲染时回退读每期头条。 */
          var qrEl = box.querySelector('details.quickread');
          if (qrEl) {
            var qlis = qrEl.querySelectorAll('ul li');
            var qitems = [];
            for (var qi = 0; qi < qlis.length; qi++) {
              var qa = qlis[qi].querySelector('a');
              var qt = qa ? text(qa) : text(qlis[qi]);
              var qh = qa ? qa.getAttribute('href') : '';
              qt = qt.replace(/\s+/g, ' ').trim();
              if (qt) { qitems.push({ t: qt, href: qh }); }
            }
            if (qitems.length) { entry.quickread = qitems; }
          }
          data[ds] = entry;
        }

        /* ---------- open an issue at a section (archive mechanism) ---------- */
        function openIssue(ds, secId, origin) {
          if (origin && window.__setIssueOrigin) { window.__setIssueOrigin(origin); }
          var item = document.querySelector('.arch-item[data-open-date="' + ds + '"]');
          if (item) { item.click(); }
          if (secId) {
            window.setTimeout(function () {
              var el = document.getElementById(secId);
              if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
            }, 480);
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
        function closeCollDetail() {
          if (!openCollDetail) { return; }
          if (openCollDetail.box.parentNode) { openCollDetail.box.parentNode.removeChild(openCollDetail.box); }
          openCollDetail.btn.setAttribute('aria-expanded', 'false');
          openCollDetail = null;
        }
        function toggleCollDetail(btn, ds, key, origin, anchor) {
          if (openCollDetail && openCollDetail.btn === btn) { closeCollDetail(); return; }
          closeCollDetail();
          var sec = sectionFor(boxFor(ds), key);
          var jumpKey = key;
          if (!sec) {
            /* 033 期起的合并栏（包二 P2-01）：后并入的栏没有独立
               section，内容在前栏的子块里（.sub-poem / .sub-agent /
               .sub-flashnews）。只展开子块本身、不展开整栏；
               「在当期查看」跳父栏。旧期仍走独立栏，不变。 */
            var subMap = { poem: ['quote', '.sub-poem'], agent: ['ai', '.sub-agent'], flashnews: ['song', '.sub-flashnews'] };
            var sm = subMap[key];
            if (sm) { sec = subBlk(boxFor(ds), sm[0], sm[1]); jumpKey = sm[0]; }
          }
          if (!sec) { openIssue(ds, sectionIdFor(ds, key), origin); return; }
          var box = document.createElement('div');
          box.className = 'coll-detail';
          var clone = sec.cloneNode(true);
          clone.removeAttribute('id');
          /* 包一至包三补审 R01（P2-01 反向隔离）：父栏行（金句 / 每日一曲 /
             AI 一招）克隆整栏时会把合并子块（一诗 / 新番 / Agent 课）一并
             带出来。父栏只展开自己的内容，子块从克隆里剥掉；旧期独立栏
             本来就没有子块，不受影响。子块行仍走 subBlk，只含子块。 */
          var childSel = { quote: '.sub-poem', ai: '.sub-agent', song: '.sub-flashnews' }[key];
          if (childSel) { var stray = clone.querySelector(childSel); if (stray) { stray.remove(); } }
          var ids = clone.querySelectorAll('[id]');
          for (var i = 0; i < ids.length; i++) { ids[i].removeAttribute('id'); }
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
          var host = anchor || btn; /* weekly day blocks pass their day div */
          host.parentNode.insertBefore(box, host.nextSibling);
          btn.setAttribute('aria-expanded', 'true');
          openCollDetail = { btn: btn, box: box };
        }
        function makeRow(ds, key, title, sub, origin, syn) {
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'coll-item';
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
        var collRoot = document.getElementById('coll-root');
        if (collRoot) {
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
                moreBtn.setAttribute('aria-expanded', 'false');
                var expandTxt = '展开其余 ' + extras.length + ' 条（共 ' + rows.length + ' 条） ↓';
                var collapseTxt = '收起至前 ' + LIMIT_SHOW + ' 条 ↑';
                moreBtn.textContent = expandTxt;
                moreBtn.addEventListener('click', function () {
                  var expanded = moreBtn.getAttribute('aria-expanded') === 'true';
                  if (expanded) {
                    if (openCollDetail && extras.indexOf(openCollDetail.btn) !== -1) { closeCollDetail(); }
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
        var animeRoot = document.getElementById('anime-root');
        if (animeRoot) {
          var arows = [];
          for (var ai2 = dates.length - 1; ai2 >= 0; ai2--) {
            var ae = data[dates[ai2]];
            if (ae && ae.anime) { arows.push({ ds: dates[ai2], v: ae.anime }); }
          }
          var acount = document.getElementById('anime-count');
          if (acount) { acount.textContent = '共 ' + arows.length + ' 条'; }
          var alist = document.createElement('div');
          alist.className = 'coll-list';
          for (var ar = 0; ar < arows.length; ar++) {
            alist.appendChild(makeRow(arows[ar].ds, 'anime', arows[ar].v.title, arows[ar].v.sub, 'anime', arows[ar].v.syn || ''));
          }
          animeRoot.appendChild(alist);
        }

        /* ---------- Agent 合集：§19 的独立合集 ----------
           One row per issue, newest first, in the collections'
           row style, rendered from the same entry.agent field
           the 合集's old Agent 合集 group used (the group was removed
           2026-11-19 so the lessons live only here): the lesson
           title as the title, the issue date under it, and the
           right-aligned “阅读全文 →” opening the §19 text right
           under the row (inline expansion) — with origin 'agent',
           so the footer's 「在当期查看 →」 jump lands back with
           「← 返回 Agent 合集」. The header count is written from
           the same rows, so it always matches the list. */
        var agentRoot = document.getElementById('agent-root');
        if (agentRoot) {
          var grows = [];
          for (var gi2 = 0; gi2 < dates.length; gi2++) {
            var ge = data[dates[gi2]];
            if (ge && ge.agent) { grows.push({ ds: dates[gi2], v: ge.agent }); }
          }
          var gcount = document.getElementById('agent-count');
          if (gcount) { gcount.textContent = '共 ' + grows.length + ' 条'; }
          var glist = document.createElement('div');
          glist.className = 'coll-list';
          /* Batch 1 (2026-12-01, D43): oldest first (11 月 19 日第 1 课
             at the top), and repeated lesson titles get their tool
             appended so the two "装上它，跑第一个任务" / "每天用的那
             几个命令" rows can be told apart. */
          var seenTitles = {};
          for (var gr = 0; gr < grows.length; gr++) {
            var rowEl = makeRow(grows[gr].ds, 'agent', grows[gr].v.title, grows[gr].v.sub, 'agent');
            var t = grows[gr].v.title;
            var tool = grows[gr].v.tool || '';
            if (seenTitles[t]) {
              var prev = seenTitles[t];
              if (tool && prev.tool) {
                var prevTitle = prev.el.querySelector('.coll-title');
                if (prevTitle && prevTitle.textContent.slice(-1) !== '）') { prevTitle.textContent = prev.t + '（' + prev.tool + '）'; }
                var curTitle = rowEl.querySelector('.coll-title');
                if (curTitle) { curTitle.textContent = t + '（' + tool + '）'; }
              }
            } else {
              seenTitles[t] = { el: rowEl, t: t, tool: tool };
            }
            glist.appendChild(rowEl);
          }
          agentRoot.appendChild(glist);
        }

        /* ---------- weekly review ---------- */
        /* Every Monday–Sunday week with issues on this page, oldest
           first: start from the Monday of the newest issue's week and
           step back whole weeks. A week counts when every day inside
           the archive span has an issue — so the first partial week
           (from the first issue, 2026-11-01) and the current week in
           progress both appear, and a newly published issue joins the
           current week automatically on the next daily update. */
        function dsOf(dt) {
          return dt.getFullYear() + '-' + ('0' + (dt.getMonth() + 1)).slice(-2) + '-' + ('0' + dt.getDate()).slice(-2);
        }
        function allWindows() {
          if (!dates.length) { return []; }
          var have = {};
          for (var i = 0; i < dates.length; i++) { have[dates[i]] = true; }
          var out = [];
          var first = parseDate(dates[0]);
          var latest = parseDate(dates[dates.length - 1]);
          var dow = (latest.getDay() + 6) % 7; /* Monday = 0 */
          var monday = new Date(latest.getFullYear(), latest.getMonth(), latest.getDate() - dow);
          for (var back = 0; back < 520; back++) {
            var start = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() - back * 7);
            var sundayDs = dsOf(new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6));
            if (sundayDs < dates[0]) { break; } /* whole span predates the first issue */
            var span = [];
            for (var k = 0; k < 7; k++) {
              var day = new Date(start.getFullYear(), start.getMonth(), start.getDate() + k);
              if (day < first || day > latest) { continue; } /* outside the archive span: not a gap */
              var dayDs = dsOf(day);
              /* 包三补审 P3-04 / 包一 B1-10：缺一天不丢整周，只跳过缺失的那天。 */
              if (!have[dayDs]) { continue; }
              span.push(dayDs);
            }
            if (span.length) { out.unshift(span); }
          }
          return out;
        }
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
        var allWks = allWindows();
        function renderWeek(week, isLatest) {
          closeCollDetail(); /* a detail opened under the old week dies with its rows; drop the stale reference */
          if (wkRange) {
            /* R04：范围按自然周一到周日，不按已发期的首尾日子；状态按日历
               判，不按“不到 7 期就是进行中”——已结束的缺期周不能再叫本周。 */
            var wb = weekBounds(week);
            var rangeTxt = fmtDayW(wb.mon) + ' – ' + fmtDayW(wb.sun);
            var rangeNote = ' · 往期回顾';
            if (isLatest) {
              var today = bjTodayDs();
              if (today >= wb.mon && today <= wb.sun) {
                rangeNote = ' · 本周进行中（已发布 ' + week.length + ' 期），新一期发布后自动更新';
              } else if (week.length === 7) {
                rangeNote = ' · 最近一个完整周，新一期发布后切换到本周';
              } else {
                rangeNote = ' · 已结束（实际发布 ' + week.length + ' 期）';
              }
            }
            wkRange.textContent = rangeTxt + rangeNote;
          }
          while (wkRoot.firstChild) { wkRoot.removeChild(wkRoot.firstChild); }
          /* 03-06 关键条目摘编（最多 3–5 条）：033 期起优先取各期 quickread，001–032 回退取每期头条；去重后取 3–5 条。 */
          (function () {
            var seen = {};
            var items = [];
            for (var di = 0; di < week.length && items.length < 5; di++) {
              var de = data[week[di]];
              if (!de) { continue; }
              var cands = [];
              if (de.quickread && de.quickread.length) {
                for (var qj = 0; qj < de.quickread.length && cands.length < 2; qj++) {
                  cands.push({ t: de.quickread[qj].t, href: de.quickread[qj].href, ds: week[di] });
                }
              } else if (de.headlines && de.headlines.length && de.headlines[0].titles && de.headlines[0].titles.length) {
                cands.push({ t: de.headlines[0].titles[0], href: '', ds: week[di] });
              }
              for (var ck = 0; ck < cands.length && items.length < 5; ck++) {
                var key = cands[ck].t.replace(/\s+/g, '');
                if (seen[key]) { continue; }
                seen[key] = true;
                items.push(cands[ck]);
              }
            }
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

        /* Week picker: always shown whenever at least one
           complete week exists — a single complete week still
           gets its pill, selected by default; it is never held
           back until a second week completes. One pill per
           complete week, newest first; the static pill already in
           the markup is replaced in place by the computed row. */
        if (wkPicker && allWks.length) {
          while (wkPicker.firstChild) { wkPicker.removeChild(wkPicker.firstChild); }
        }
        if (wkRoot && allWks.length) {
          var pickBtns = [];
          for (var pi = allWks.length - 1; pi >= 0; pi--) {
            (function (idx) {
              var pb = document.createElement('button');
              pb.type = 'button';
              pb.className = 'wk-pick';
              pb.textContent = weekLabel(allWks[idx]);
              pb.setAttribute('aria-pressed', idx === allWks.length - 1 ? 'true' : 'false');
              pb.addEventListener('click', function () {
                for (var pj = 0; pj < pickBtns.length; pj++) { pickBtns[pj].setAttribute('aria-pressed', 'false'); }
                pb.setAttribute('aria-pressed', 'true');
                renderWeek(allWks[idx], idx === allWks.length - 1);
              });
              pickBtns.push(pb);
              if (wkPicker) { wkPicker.appendChild(pb); }
            })(pi);
          }
          renderWeek(allWks[allWks.length - 1], true);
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
        var viewBreaking = document.getElementById('view-breaking');
        var viewAnime = document.getElementById('view-anime');
        var viewAgent = document.getElementById('view-agent');
        var viewAbout = document.getElementById('view-about');
        var viewTutorial = document.getElementById('view-tutorial');
        var viewLatest = document.getElementById('view-latest');
        var viewArchive = document.getElementById('view-archive');
        var tabLatest = document.getElementById('tab-latest');
        var tabArchive = document.getElementById('tab-archive');
        var panels = document.querySelectorAll('.issue-panel');
        function hideMine() {
          if (viewColl) { viewColl.hidden = true; }
          if (viewWk) { viewWk.hidden = true; }
          if (viewBreaking) { viewBreaking.hidden = true; }
          if (viewAnime) { viewAnime.hidden = true; }
          if (viewAgent) { viewAgent.hidden = true; }
          if (viewAbout) { viewAbout.hidden = true; }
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
          rememberScroll();
          hideMine();
          viewLatest.hidden = true;
          viewArchive.hidden = true;
          for (var i = 0; i < panels.length; i++) { panels[i].hidden = true; }
          tabLatest.setAttribute('aria-selected', 'false');
          tabArchive.setAttribute('aria-selected', 'false');
          view.hidden = false;
          tab.setAttribute('aria-selected', 'true');
          settleScroll(view.id);
        }
        if (tabColl && viewColl) {
          tabColl.addEventListener('click', function () { showMine(viewColl, tabColl); });
        }
        if (tabWk && viewWk) {
          tabWk.addEventListener('click', function () { showMine(viewWk, tabWk); });
        }
        if (tabBreaking && viewBreaking) {
          tabBreaking.addEventListener('click', function () { showMine(viewBreaking, tabBreaking); });
        }
        if (tabAnime && viewAnime) {
          tabAnime.addEventListener('click', function () { showMine(viewAnime, tabAnime); });
        }
        if (tabAgent && viewAgent) {
          tabAgent.addEventListener('click', function () { showMine(viewAgent, tabAgent); });
        }
        if (tabAbout && viewAbout) {
          tabAbout.addEventListener('click', function () { showMine(viewAbout, tabAbout); });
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
          var watched = [viewLatest, viewArchive];
          for (var p = 0; p < panels.length; p++) { watched.push(panels[p]); }
          for (var wv = 0; wv < watched.length; wv++) {
            if (watched[wv]) { mo.observe(watched[wv], { attributes: true, attributeFilter: ['hidden'] }); }
          }
        }

        /* ---------- archive: 随便看看 ---------- */
        var rnd = document.getElementById('arch-random');
        if (rnd) {
          rnd.addEventListener('click', function () {
            if (!dates.length) { return; }
            var pick = dates[Math.floor(Math.random() * dates.length)];
            var item = document.querySelector('.arch-item[data-open-date="' + pick + '"]');
            if (item) { item.click(); }
          });
        }

      })();
