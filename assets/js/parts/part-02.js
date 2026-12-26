      /* Sticky-bar layout (additive): wrap each issue nav's 23 section
         links in a horizontally scrolling strip and pin a 「目录」
         control at the bar's right end, outside the strip. The bar is
         sticky, so the 目录 button stays at the top of the screen for
         the whole read — no scrolling back up to reach it. Runs before
         the section-nav script below, which then wires the strip. */
      (function () {
        var ICON = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="2.4" cy="3.4" r="1" fill="currentColor" stroke="none" /><circle cx="2.4" cy="8" r="1" fill="currentColor" stroke="none" /><circle cx="2.4" cy="12.6" r="1" fill="currentColor" stroke="none" /><path d="M6 3.4h7.6M6 8h7.6M6 12.6h7.6" /></svg>目录';
        /* [95+ L2] 单个 nav 包装：ensurePanel 水合新加载的期面板时复用同一逻辑。
           注意：水合时 nav 里的链接尚未被 part-06 绑定，顺序与首屏解析一致。 */
        function wrapSecnav(nav) {
          /* R2-O284: 水合降级重试幂等——完整结构直接复用；半残件先
             还原链接、清残件再干净重建，不做半套复用。 */
          var oldScroll = nav.querySelector('.secnav-scroll');
          var oldWrap = nav.querySelector('.toc-wrap');
          if (oldScroll && oldWrap && oldWrap.querySelector('.toc-btn') && oldWrap.querySelector('.toc-panel')) { return; }
          if (oldScroll || oldWrap || nav.querySelector('.secnav-tools')) {
            if (oldScroll) {
              var kept = oldScroll.querySelectorAll('a');
              for (var kj = 0; kj < kept.length; kj++) { nav.insertBefore(kept[kj], oldScroll); }
              oldScroll.remove();
            }
            var stale = nav.querySelectorAll('.toc-wrap, .secnav-tools');
            for (var sj = 0; sj < stale.length; sj++) { stale[sj].remove(); }
          }
          var scroller = document.createElement('div');
          scroller.className = 'secnav-scroll';
          var links = nav.querySelectorAll('a');
          nav.insertBefore(scroller, nav.firstChild);
          for (var j = 0; j < links.length; j++) { scroller.appendChild(links[j]); }
          var wrap = document.createElement('div');
          wrap.className = 'toc-wrap';
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'toc-btn';
          /* O039: disclosure panel, no menu semantics */
          btn.setAttribute('aria-expanded', 'false');
          btn.setAttribute('aria-label', '打开本期目录');
          btn.innerHTML = ICON;
          var panel = document.createElement('div');
          panel.className = 'toc-panel';
          panel.setAttribute('role', 'menu');
          panel.setAttribute('aria-label', '本期目录');
          panel.hidden = true;
          wrap.appendChild(btn);
          wrap.appendChild(panel);
          nav.appendChild(wrap);
          /* No ◀ ▶ paging buttons (removed in the 2026-11-09 review
             pass): however they were placed they ended up covering
             section names. The strip is swipe/scroll only, and the
             「目录」 control sits in its own fixed cluster outside
             the strip, so nothing ever overlaps a section name. */
          var tools = document.createElement('div');
          tools.className = 'secnav-tools';
          nav.appendChild(tools);
          tools.appendChild(wrap);
        }
        window.__wrapSecnav = wrapSecnav;
        var navs = document.querySelectorAll('.secnav');
        for (var i = 0; i < navs.length; i++) {
          wrapSecnav(navs[i]);
        }
        /* Secnav/quickread anchor correction (2026-12-26, 056 acceptance):
           plain anchors land short for late sections because
           section.blk uses content-visibility:auto with placeholder
           heights; the directory panel got this fix on 2026-12-25,
           secnav links did not (星野拾遗 first click stopped ~1530px
           short). Same remedy: render all sections at real height,
           scroll, then correct once after layout settles. */
        document.addEventListener('click', function (ev) {
          var a = ev.target && ev.target.closest
            ? ev.target.closest('.secnav-scroll a[href^="#"], .quickread a[href^="#"], a.mint-rail-link[href^="#"]')
            : null;
          if (!a) { return; }
          var id = (a.getAttribute('href') || '').slice(1);
          var sec = id && document.getElementById(id);
          if (!sec) { return; }
          ev.preventDefault();
          if (typeof window.__userNav === 'function') { window.__userNav(); }
          if (typeof window.__expandSectionIfFolded === 'function') {
            window.__expandSectionIfFolded(sec);
          }
          var box = sec.closest
            ? (sec.closest('#view-latest, .issue-panel') || document)
            : document;
          var allSecs = box.querySelectorAll
            ? box.querySelectorAll('section.blk') : [];
          for (var ai = 0; ai < allSecs.length; ai++) {
            allSecs[ai].style.contentVisibility = 'visible';
          }
          var doScroll = function (beh) {
            sec.scrollIntoView({ behavior: beh, block: 'start' });
          };
          var beh0 = (window.__scrollBehavior
            ? window.__scrollBehavior() : 'smooth');
          if (typeof window.requestAnimationFrame === 'function') {
            window.requestAnimationFrame(function () {
              window.requestAnimationFrame(function () { doScroll(beh0); });
            });
          } else { doScroll(beh0); }
          var cancelled = false;
          var cancelFix = function () { cancelled = true; };
          window.addEventListener('touchstart', cancelFix,
            { passive: true, once: true });
          window.addEventListener('wheel', cancelFix,
            { passive: true, once: true });
          window.setTimeout(function () {
            window.removeEventListener('touchstart', cancelFix);
            window.removeEventListener('wheel', cancelFix);
            if (cancelled || !sec.isConnected) { return; }
            var margin = 0;
            try {
              margin = parseFloat(
                window.getComputedStyle(sec).scrollMarginTop) || 0;
            } catch (_) {}
            var delta = sec.getBoundingClientRect().top - margin;
            if (Math.abs(delta) > 12) { doScroll('auto'); }
          }, 900);
          if (window.history &&
              typeof window.history.replaceState === 'function') {
            try {
              window.history.replaceState(null, '', '#' + id);
            } catch (_) {}
          }
        });
      })();
