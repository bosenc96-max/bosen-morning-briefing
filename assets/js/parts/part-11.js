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
