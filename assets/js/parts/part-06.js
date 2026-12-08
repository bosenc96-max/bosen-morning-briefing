      /* Section nav: single-row sticky bar — highlight the tapped link, scroll it
         into view (onto a snap target near the middle of the bar, batch-10), and show a right-edge fade while more links
         remain off-screen. Anchor jumps use the sections' scroll-margin-top,
         calibrated to this bar's fixed 52px height.
         Scrollspy: while the reader scrolls the page, the highlight follows the
         section currently under the reading line (just below the sticky bar)
         and the bar scrolls sideways so the active link stays in view. The
         highlight is a pill that glides between links, so it never snaps.
         Wheel/touch scrolling of the strip itself is settled by a script
         snap (see snapNow below): CSS scroll-snap alone did not engage
         for wheel scrolling, leaving names cut mid-character at the
         strip's left edge. */
      (function () {
        var navs = document.querySelectorAll('.secnav');
        /* Reading line: just below the sticky bar, measured from the
           bar being spied on — never from the first bar in the document.
           The old code measured the first .secnav (the latest issue's);
           with an archive issue open that bar is display:none, its
           offsetHeight is 0, and the line dropped to 30px — above the
           68px point where an anchored section lands and even above
           the bottom of the 52px bar — so the section at the top of
           the viewport never crossed the line and the highlight stayed
           exactly one section behind. 52px bar + 26 = 78px: below the
           bar, above the 68px anchor landing, so a jumped-to or
           scrolled-to section registers the moment its heading sits
           under the bar. */
        /* 2026-12-02: the bar now sticks below the sticky tabs bar, so the
           line sits below tabs + bar (47+52+26=125px on phones,
           59+52+26=137px on tablets) and stays above the anchor landing
           (107px / 119px). Hidden bar (desktop rail) keeps the old 78px. */
        function readLine(nav) {
          var navH = (nav && nav.offsetHeight) || 0;
          var topH = 0;
          if (navH) {
            if (typeof window !== 'undefined' && window.getComputedStyle) {
              var cssH = parseFloat(window.getComputedStyle(document.documentElement).getPropertyValue('--tabs-h'));
              if (!isNaN(cssH) && cssH > 0) { topH = cssH; }
            }
            if (!topH) {
              var tabs = document.querySelector('.tabs');
              topH = (tabs && tabs.offsetHeight) || 0;
            }
          }
          return (navH || 52) + topH + 20;
        }
        var PAD_L = 10; /* the strip's left padding (CSS). Snap targets no longer derive from it — see snapTargets (batch-6). */
        /* Batch-7: the strip's end position is the TRUE maximum
           scrollLeft (scrollWidth - clientWidth), full stop. The old
           fitEndPadding grew/shrank the right padding so the maximum
           would land on a link start, but every settle pass first
           reset the padding — which shrank scrollWidth and let the
           browser clamp a strip resting at the end back down — and
           the settler then chose an earlier clean target, so the
           last link （每日一漫） flashed fully visible at the end and
           was bounced back to half-shown. No padding fitting is
           needed for the last link to be fully visible at the true
           maximum: with the strip's CSS right padding (10px) the
           maximum is always >= the smallest scrollLeft that shows
           the last link whole, so at the maximum it rests fully in
           view (the left edge may cut a name there — that is the
           end of the strip and is accepted). Kept as a no-op so the
           existing call sites stay valid. */
        function fitEndPadding(scroller, links) {
          return;
        }
        /* Every scrollLeft at which a link's first character sits
           flush at the strip's left edge (plus the end position). */
        function snapTargets(scroller, links, max) {
          var list = [];
          for (var i = 0; i < links.length; i++) {
            /* Snap position for a link: its start sits 3px inside the
               strip's left edge. The old origin (offsetLeft minus the
               10px left padding) is only correct for the first link —
               between links there is just the 4px flex gap, so every
               later snap point landed 10px before the link's start
               and left a ~6px tail of the PREVIOUS section name
               showing at the left edge. offsetLeft - 3 puts the
               viewport edge inside the gap: the previous name is
               fully hidden, this name is fully shown. */
            var t = i === 0 ? 0 : links[i].offsetLeft - 3;
            if (t < 0) { t = 0; }
            if (t > max) { t = max; }
            if (list.indexOf(t) === -1) { list.push(t); }
          }
          if (list.indexOf(max) === -1) { list.push(max); }
          list.sort(function (a, b) { return a - b; });
          return list;
        }
        /* The link straddling the strip's right edge at scroll
           position pos, or null. Top-level (batch-10) so both the
           settler and centerLink judge positions by the same rules. */
        function straddleLink(links, pos, cw) {
          var edge = pos + cw;
          for (var j = 0; j < links.length; j++) {
            var ls = links[j].offsetLeft, le = ls + links[j].offsetWidth;
            if (ls < edge && edge < le) { return links[j]; }
          }
          return null;
        }
        /* A resting position's right edge is bad when the link
           straddling it shows less than half its width. The end
           position is exempt: the last link is fully visible there. */
        function rightEdgeBadAt(links, pos, max, cw) {
          if (pos >= max - 0.5) { return false; }
          var s = straddleLink(links, pos, cw);
          if (!s) { return false; }
          return (pos + cw - s.offsetLeft) < s.offsetWidth / 2;
        }
        /* Batch-8's end correction, top-level: a target that would
           leave the LAST link cut by the right edge becomes the end
           position instead (see the settler's copy of this logic). */
        function endIfLastCutAt(links, t, max, cw) {
          if (t >= max || !links.length) { return t; }
          var last = links[links.length - 1];
          var viewR = t + cw;
          if (last.offsetLeft < viewR &&
              viewR < last.offsetLeft + last.offsetWidth) { return max; }
          return t;
        }
        function updateFade(nav) {
          var more = nav.scrollWidth - nav.clientWidth > 4 &&
            nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 4;
          nav.classList.toggle('more', more);
        }
        function centerLink(nav, link) {
          fitEndPadding(nav, nav.querySelectorAll('a'));
          var max = nav.scrollWidth - nav.clientWidth;
          if (max < 0) { max = 0; }
          var ideal = link.offsetLeft - (nav.clientWidth - link.offsetWidth) / 2;
          if (ideal < 0) { ideal = 0; }
          if (ideal > max) { ideal = max; }
          /* Batch-10: land on a SNAP TARGET, not on the strip's
             geometric centre. Centring put the resting position
             between snap targets, so the scroll-end settler then
             dragged the strip a second time (~130–750ms after every
             link tap and every scrollspy reveal) — the bar visibly
             moved twice after arriving at a section, and on a slow
             device the settler could fire mid-centring (once the
             old 900ms in-flight window expired), cancel the glide
             and strand the strip wherever it had got to. Now the
             programmatic landing IS a settle target: the one that
             keeps the link fully in view and sits closest to the
             ideal centred position, so the settler's verdict on
             arrival is "already home" and the strip moves exactly
             once. (For the last link the end position qualifies —
             it shows that link whole, per batch-7/8.) */
          var linksHere = nav.querySelectorAll('a');
          var targets = snapTargets(nav, linksHere, max);
          var target = -1, bestD = Infinity;   /* settler-clean landings */
          var target2 = -1, bestD2 = Infinity; /* any landing showing the link whole */
          for (var i = 0; i < targets.length; i++) {
            var t = targets[i];
            if (link.offsetLeft < t - 1) { continue; }
            if (link.offsetLeft + link.offsetWidth > t + nav.clientWidth + 1) { continue; }
            var d = Math.abs(t - ideal);
            if (d < bestD2) { bestD2 = d; target2 = t; }
            /* Prefer a landing the settler itself accepts: apply
               the end correction, then require a clean right edge
               and the link still fully in view at the corrected
               position. At some widths NO target qualifies for a
               given link (e.g. 金融市场 at 390px: every target that
               shows it whole leaves the right edge straddling a
               link at under half width) — the fallback above is
               used then, and snapNow's programmatic-landing rule
               (batch-10) protects it from being overturned. */
            var tc = endIfLastCutAt(linksHere, t, max, nav.clientWidth);
            if (link.offsetLeft >= tc - 1 &&
                link.offsetLeft + link.offsetWidth <= tc + nav.clientWidth + 1 &&
                !rightEdgeBadAt(linksHere, tc, max, nav.clientWidth) &&
                d < bestD) { bestD = d; target = tc; }
          }
          if (target < 0) { target = target2; }
          if (target < 0) { target = ideal; }
          /* Record where this programmatic scroll is heading: the
             scroll-end snap below leaves a strip that landed on its
             programmatic target exactly where it was put. A wheel or
             touch on the strip clears the record (the reader took
             over), and any later resting place is snapped instead. */
          nav._progTarget = target;
          nav._progAt = Date.now();
          nav._userDriven = false; /* a programmatic landing, even right after the reader's pointer touched the strip */
          /* Instant, not smooth (2026-11-10 smoothness fix): a smooth
             strip scroll on every scrollspy change made the bar chase
             the reading position and arrive late; landing immediately
             keeps the active link in view exactly when its section
             reaches the top — the pill's own glide still softens the
             highlight change itself. */
          nav.scrollTo({ left: target, behavior: 'auto' });
          updateFade(nav);
          if (typeof window.__refreshSecnavFade === 'function') {
            window.__refreshSecnavFade(nav);
            window.setTimeout(function () { window.__refreshSecnavFade(nav); }, 80);
          }
        }
        /* Scroll the bar only when the active link is (partly) out of view. */
        function revealLink(nav, link) {
          var left = link.offsetLeft;
          var right = left + link.offsetWidth;
          var viewL = nav.scrollLeft;
          var viewR = viewL + nav.clientWidth;
          if (left < viewL + 4 || right > viewR - 4) { centerLink(nav, link); }
        }
        /* Glide the highlight pill under the given link. The first placement
           for a bar snaps into place so it never sweeps in from the left
           edge; later placements animate for the gradual effect. Vertically
           the pill is centered on the bar's midline (top: 50% in CSS, the
           -50% in the transform) instead of copying the link's offsetTop,
           so it always keeps equal breathing room above and below. */
        function placePill(state, link, animate) {
          var pill = state.pill;
          if (!animate) { pill.classList.add('no-anim'); }
          pill.style.width = link.offsetWidth + 'px';
          pill.style.height = link.offsetHeight + 'px';
          pill.style.transform = 'translate3d(' + link.offsetLeft + 'px, ' + link.offsetTop + 'px, 0)';
          pill.style.opacity = '1';
          if (!animate) {
            void pill.offsetWidth; /* commit the snap before transitions resume */
            pill.classList.remove('no-anim');
          }
          state.placed = true;
        }
        function setActive(state, link, animate) {
          if (link === state.activeLink) { return false; }
          for (var k = 0; k < state.links.length; k++) {
            state.links[k].classList.remove('active');
            state.links[k].removeAttribute('aria-current'); /* R2-O259 */
          }
          link.classList.add('active');
          link.setAttribute('aria-current', 'location'); /* R2-O259 */
          state.activeLink = link;
          if (!state.scroller || state.scroller.offsetWidth > 2) {
            placePill(state, link, animate === undefined ? state.placed : animate);
          }
          if (typeof window !== 'undefined' && typeof window.__syncActivePillar === 'function') {
            window.__syncActivePillar(state.nav, link);
          }
          return true;
        }
        var states = [];
        /* [95+ L2] 单个 nav 绑定：ensurePanel 水合新加载的期面板时复用同一逻辑。
           state 进 states[]，spy()/refreshSecnavSpy() 遍历含新项；refs 在 bindLinks()
           里按绑定时 DOM 解析，与首屏解析时一致（水合顺序先于 part-21 reorder）。 */
        function bindSecnav(nav) {
            var scroller = nav.querySelector('.secnav-scroll') || nav;
            var links = scroller.querySelectorAll('a');
            var pill = document.createElement('span');
            pill.className = 'pill no-anim';
            pill.setAttribute('aria-hidden', 'true');
            scroller.insertBefore(pill, scroller.firstChild);
            var state = { nav: nav, scroller: scroller, links: links, targets: [], refs: [], clickedAt: 0, pill: pill, placed: false, activeLink: null };
            function resolveRef(target) {
              var ref = target;
              if (target && target.parentNode &&
                  target.parentNode.classList &&
                  target.parentNode.classList.contains('cat-body')) {
                var firstSec = target.parentNode.querySelector('section.blk');
                if (firstSec === target && target.parentNode.parentNode) {
                  ref = target.parentNode.parentNode;
                }
              }
              return ref;
            }
            function bindLinks() {
              for (var i = 0; i < links.length; i++) {
                (function (link) {
                  var id = (link.getAttribute('href') || '').slice(1);
                  var target = id ? document.getElementById(id) : null;
                  state.targets.push(target);
                  state.refs.push(resolveRef(target));
                  link.addEventListener('click', function () {
                    if (typeof window.__userNav === 'function') { window.__userNav(); } /* R2-O008: in-page jump supersedes pending deep link */
                    if (target && typeof window.__expandSectionIfFolded === 'function') { window.__expandSectionIfFolded(target); }
                    state.clickedAt = Date.now();
                    setActive(state, link);
                    centerLink(scroller, link);
                  });
                })(links[i]);
              }
            }
            bindLinks();
            state.refresh = function () {
              links = scroller.querySelectorAll('a');
              state.links = links;
              state.targets = [];
              state.refs = [];
              for (var i = 0; i < links.length; i++) {
                links[i].classList.remove('active');
                links[i].removeAttribute('aria-current'); /* R2-O259 */
                var id = (links[i].getAttribute('href') || '').slice(1);
                var target = id ? document.getElementById(id) : null;
                state.targets.push(target);
                state.refs.push(resolveRef(target));
              }
              state.activeLink = null;
              state.placed = false;
              scroller.scrollLeft = 0;
              fitEndPadding(scroller, links);
              updateFade(scroller);
            };
            /* Scroll-end snap: when the strip stops scrolling (~130ms
               with no scroll event), settle it on the nearest link
               start, so the left edge always shows a complete section
               name however the reader scrolled — wheel, trackpad,
               touch or scrollbar. CSS scroll-snap alone did not engage
               for wheel scrolling. A strip that landed exactly on a
               programmatic target (link tap centering, scrollspy
               reveal, or a previous snap) is left alone; wheel/touch
               input clears that record, so a reader's own scroll
               always ends snapped.
               Both edges are policed, not just the left: a resting
               position is only accepted when the link straddling the
               RIGHT edge shows at least half its width — never a
               single stranded character, as readers reported for
               「每日金句」/「每日阅读」. The settle target is the
               nearest snap point with a clean right edge (see
               nearestCleanTarget below): the previous advance-only
               rule teleported the strip to its end from most
               positions, and where the browser's mandatory CSS
               scroll-snap fought that long scroll the strip was
               left stranded on the dirty position, so the failure
               looked intermittent. CSS snap is therefore disabled
               for the strip (batch-6 CSS) and this script is the
               only settler. A later settle pass (~750ms after the
               last scroll event) re-runs the same check; scroll
               events fired by an in-flight smooth scroll no longer
               reset that pass.
               Batch-7 exception: the true end position (maximum
               scrollLeft) is always accepted as-is — see
               nearestCleanTarget — so the last link can rest fully
               visible there even though its left edge is cut. */
            var snapTimer = null;
            var settleTimer = null;
            var snapFlight = null; /* {target, at}: a settle scroll this script started */
            function straddleAt(pos) {
              return straddleLink(links, pos, scroller.clientWidth);
            }
            function rightEdgeBad(pos, max) {
              return rightEdgeBadAt(links, pos, max, scroller.clientWidth);
            }
            /* Choose where the strip settles: the snap target nearest
               the resting position whose RIGHT edge is clean (the
               link straddling it shows at least half, or none
               straddles, or it is the end position). The old rule
               only ever ADVANCED toward the straddling link's own
               start — and when that start lay beyond the maximum
               scroll (true for every link in the second half of the
               strip at desktop widths) it gave up and returned max,
               teleporting the reader to the very end of the strip
               after a small scroll; in browsers where the native
               mandatory scroll-snap fought that long smooth scroll,
               the strip ended up back on the dirty position instead,
               which is why the failure looked intermittent. Now the
               search runs over ALL targets by distance, preferring
               clean targets that keep the reader's current left-edge
               link on screen, so a settle never moves the strip more
               than a link or two and never strands a single character
               at the right edge when a clean position exists. */
            /* Batch-8: end correction for the winning target. When
               the position the search below would settle on leaves
               the LAST link cut by the right edge — even by the
               "at least half" rule's lights, e.g. the 月相·卦象
               target, where 每日一漫 shows 44 of its 78px — the end
               position wins instead: the maximum is never more than
               the last link's width plus the strip's right padding
               beyond such a target (geometrically, a position can
               only straddle the last link from within that range),
               so this never teleports, and the reader who scrolled
               to the end of the strip gets the last section name in
               full. Batch-7's short-circuit below only fired when
               the decisive settle pass happened to read a position
               within 2px of the maximum; a pass that judged the
               strip mid-glide, or after any nudge back into the end
               basin (within ~one link pitch of the end), still
               chose the earlier target — and that target is a fixed
               point of the search, so no later pass ever corrected
               it. Correcting the WINNER, not just the current
               position, closes every path into that basin. */
            function endIfLastCut(t, max) {
              return endIfLastCutAt(links, t, max, scroller.clientWidth);
            }
            function nearestCleanTarget(cur, max) {
              /* Batch-7: a strip that has reached the true end
                 STAYS at the end. The maximum is a legal resting
                 position even though its left edge may cut a section
                 name — the reader scrolled there for the last link
                 （每日一漫）, which is fully visible at the maximum.
                 Without this short-circuit the anchor preference
                 below (keep the current left-edge link on screen)
                 rejects the maximum and the settle bounces the strip
                 back to an earlier target, stranding the last link
                 at half width. Positions short of the end keep the
                 existing behaviour unchanged. */
              if (cur >= max - 2) { return max; }
              var targets = snapTargets(scroller, links, max);
              var anchor = null; /* first link not cut at the left edge */
              for (var a = 0; a < links.length; a++) {
                if (links[a].offsetLeft >= cur + 2) {
                  anchor = links[a];
                  break;
                }
              }
              var byDist = targets.slice().sort(function (x, y) {
                return Math.abs(x - cur) - Math.abs(y - cur);
              });
              var i, t;
              if (anchor) {
                for (i = 0; i < byDist.length; i++) {
                  t = byDist[i];
                  if (t > anchor.offsetLeft) { continue; } /* would push the anchor off-screen */
                  if (anchor.offsetLeft + anchor.offsetWidth > t + scroller.clientWidth) { continue; }
                  if (!rightEdgeBad(t, max)) { return endIfLastCut(t, max); }
                }
              }
              for (i = 0; i < byDist.length; i++) {
                if (!rightEdgeBad(byDist[i], max)) { return endIfLastCut(byDist[i], max); }
              }
              return endIfLastCut(byDist[0], max); /* no clean position exists at this width */
            }
            function inFlight(cur) {
              /* A smooth scroll (this script's own settle, or a
                 programmatic centering from a link tap / scrollspy
                 reveal) is still travelling toward its target: do
                 not judge the position yet, and do not let its
                 continuous scroll events keep pushing the settle
                 re-check back — that reset loop was one way the old
                 snap silently never ran. */
              if (snapFlight && Math.abs(cur - snapFlight.target) > 2 &&
                  Date.now() - snapFlight.at < 1600) { return true; }
              if (scroller._progAt && Math.abs(cur - scroller._progTarget) > 2 &&
                  Date.now() - scroller._progAt < 1600) { return true; }
              return false;
            }
            function snapNow() {
              snapTimer = null;
              /* 2026-11-10 smoothness fix: DISABLED. This settler was
                 the "不跟手" the reader reported — after every swipe
                 or wheel scroll of the strip it waited 130–750ms and
                 then smooth-scrolled the strip again to its own
                 chosen target, fighting the reader's momentum and
                 making the bar visibly move twice. The strip now
                 settles natively via CSS scroll-snap proximity
                 (batch-6 CSS above): the browser eases it onto a
                 link boundary only when a scroll ends near one, and
                 never takes the scroll over. Every caller below
                 (scroll handler, gesture-end arm, ResizeObserver /
                 font settle) is kept and simply lands here. */
              return;
              if (gesturing && Date.now() - gestureAt < 3000) {
                /* Batch-10: the reader's finger is still on the
                   strip, so the gesture — not this script — owns
                   the scroll position: a programmatic scroll now
                   would be clobbered by the gesture's next update,
                   and the pass would be spent. Defer to a watchdog
                   and let the gesture-end handler (below) arm the
                   real check once the reader lets go. */
                snapTimer = setTimeout(snapNow, 350);
                return;
              }
              fitEndPadding(scroller, links);
              var max = scroller.scrollWidth - scroller.clientWidth;
              if (max <= 0) { return; }
              var cur = scroller.scrollLeft;
              if (inFlight(cur)) {
                /* Still travelling: one watchdog re-check, not a
                   fresh debounce chain. */
                if (snapTimer) { clearTimeout(snapTimer); }
                snapTimer = setTimeout(snapNow, 350);
                return;
              }
              snapFlight = null;
              if (Date.now() - state.clickedAt < 350) { return; }
              /* Batch-10: a programmatic landing is a legal rest.
                 When the strip is sitting on the target centerLink
                 recorded for it, the reader has not taken over
                 since, and the active link is fully in view there,
                 accept the position as-is — even when the
                 right-edge rule alone would move on. Without this,
                 a tap that centred a link the settler could not
                 centre "cleanly" (金融市场 at phone widths) was
                 overturned a second later and the strip came to
                 rest with the just-tapped section scrolled out of
                 view: the two systems fought over the resting
                 position. A reader's own scroll marks the strip
                 user-driven and re-arms the normal rules below. */
              if (!scroller._userDriven &&
                  scroller._progTarget != null &&
                  Math.abs(cur - scroller._progTarget) < 1 &&
                  state.activeLink &&
                  state.activeLink.offsetLeft >= cur - 1 &&
                  state.activeLink.offsetLeft + state.activeLink.offsetWidth <= cur + scroller.clientWidth + 1) {
                return;
              }
              /* Every resting position — the reader's own scroll or
                 a programmatic landing alike — settles on the
                 nearest target whose right edge is clean. A centred
                 programmatic landing is at most ~half a link pitch
                 from such a target, so the nudge never throws the
                 scrollspy's active link out of view. */
              var best = nearestCleanTarget(cur, max);
              if (Math.abs(best - cur) < 1) {
                scroller._progTarget = cur;
                scroller._progAt = Date.now();
                return;
              }
              snapFlight = { target: best, at: Date.now() };
              scroller._progTarget = best;
              scroller._progAt = Date.now();
              scroller._userDriven = false;
              scroller.scrollTo({ left: best, behavior: (window.__scrollBehavior ? window.__scrollBehavior() : 'smooth') }); /* R2-O044 */
            }
            scroller.addEventListener('scroll', function () {
              updateFade(scroller);
              if (snapTimer) { clearTimeout(snapTimer); }
              if (inFlight(scroller.scrollLeft)) {
                /* Our own settle / a programmatic centering is
                   still moving: arm only the watchdog. Crucially the
                   750ms settle re-check is NOT re-armed here — the
                   old handler reset it on every scroll event, so a
                   smooth scroll (or the native snap fighting one)
                   could postpone the re-check indefinitely and the
                   strip came to rest wherever the fight left it. */
                snapTimer = setTimeout(snapNow, 350);
                return;
              }
              snapTimer = setTimeout(snapNow, 130);
              if (settleTimer) { clearTimeout(settleTimer); }
              settleTimer = setTimeout(snapNow, 750);
            }, { passive: true });
            /* Batch-10: track whether a touch gesture currently
               owns the strip (see snapNow). Only TOUCH events can
               track this: pointercancel fires the moment a touch is
               recognised as a pan, so a pointer-based "gesture over"
               signal ends the watch at the very start of every real
               drag (found in browser testing — the settler still
               fired mid-hold). Touch events are not cancelled by
               panning, and e.touches says exactly how many fingers
               remain down. The gesture-end arm is the other half of
               the fix: if the reader drags the strip to a stop and
               lets go without the position changing afterwards, no
               further scroll event fires — previously every settle
               pass had already been consumed during the drag (or
               clobbered by it), so the strip could rest on a
               half-cut name indefinitely and the next small drag
               fell into the same trap. Arming the usual 130ms/750ms
               checks at gesture end guarantees a post-gesture
               judgement whatever happened mid-drag. */
            var gesturing = false;
            var gestureAt = 0; /* stale-gesture guard: a lost touchend must not suspend the settler forever (see snapNow's 3s cap) */
            function markUser() { scroller._userDriven = true; scroller._progAt = 0; snapFlight = null; state.lastStripAt = Date.now(); }
            function gestureStart(e) {
              if (e.touches && e.touches.length) { gesturing = true; gestureAt = Date.now(); }
              markUser();
            }
            function gestureEnd(e) {
              if (e.touches && e.touches.length) { return; } /* other fingers still down */
              gesturing = false;
              if (snapTimer) { clearTimeout(snapTimer); }
              snapTimer = setTimeout(snapNow, 130);
              if (settleTimer) { clearTimeout(settleTimer); }
              settleTimer = setTimeout(snapNow, 750);
            }
            scroller.addEventListener('wheel', markUser, { passive: true });
            scroller.addEventListener('touchstart', gestureStart, { passive: true });
            scroller.addEventListener('pointerdown', markUser, { passive: true });
            scroller.addEventListener('touchend', gestureEnd, { passive: true });
            scroller.addEventListener('touchcancel', gestureEnd, { passive: true });
            /* Batch-9: the settler above only ever runs off the
               strip's own scroll events, so a geometry change while
               the strip is at rest silently invalidates the resting
               position and the snap "intermittently" never triggers:
               a late font swap (this page uses system fonts only,
               so no webfont is ever fetched; the guard stays as a
               safety net) widens every link,
               and a viewport resize or zoom changes the strip's
               clientWidth — neither fires a scroll event on the
               strip, so the strip stayed on a half-cut name
               indefinitely (reproduced in Chromium: rest at a clean
               target, swap the nav font / narrow the window, and
               5s later the left edge still cut a name mid-character).
               Re-run the very same settle check when the geometry
               changes — a font load finishing, or the scroller's
               own box resizing (a ResizeObserver also fires when a
               hidden issue panel is shown). The guard below keeps
               this repair-only: it runs the settle ONLY when the
               left edge actually cuts a name. A strip resting with
               a whole left edge is never moved by a geometry change
               — in particular the strip still rests at 0 on load,
               even though the scroll-driven settle (which also
               polices the right edge) would prefer a later target
               once the reader scrolls. A spurious call is harmless:
               it arms the same timers a scroll event arms, so the
               in-flight and watchdog logic above applies unchanged. */
            function leftEdgeCut() {
              var max = scroller.scrollWidth - scroller.clientWidth;
              var cur = scroller.scrollLeft;
              if (cur <= 0 || cur >= max - 0.5) { return false; }
              for (var i = 0; i < links.length; i++) {
                var ls = links[i].offsetLeft;
                if (ls + 4 < cur && cur < ls + links[i].offsetWidth - 4) { return true; }
                if (ls >= cur) { break; }
              }
              return false;
            }
            function requestSettle() {
              if (!leftEdgeCut()) { return; }
              if (snapTimer) { clearTimeout(snapTimer); }
              snapTimer = setTimeout(snapNow, 130);
              if (settleTimer) { clearTimeout(settleTimer); }
              settleTimer = setTimeout(snapNow, 750);
            }
            /* Scrollspy follow (batch-13, 2026-11-10): when the
               current section changes, bring its link fully into
               the strip's view — the reader asked for the bar to
               follow the reading position （读到 §6 时条带还停在
               开头）. Minimal, conditional, smooth: no move at all
               when the link is already fully visible; otherwise
               the shortest smooth scroll that leaves it whole with
               a small inset. It never runs while a touch gesture
               owns the strip, within ~600ms of the reader's own
               strip input (momentum included), or within ~700ms
               of a link tap (the tap's own centerLink landing
               governs that arrival). */
            function followLink(link) {
              if (gesturing) { return; }
              if (Date.now() - (state.lastStripAt || 0) < 600) { return; }
              if (Date.now() - state.clickedAt < 700) { return; }
              var max = scroller.scrollWidth - scroller.clientWidth;
              if (max <= 0) { return; }
              var target = link.offsetLeft - (scroller.clientWidth - link.offsetWidth) / 2;
              if (target < 0) { target = 0; }
              if (target > max) { target = max; }
              if (Math.abs(target - scroller.scrollLeft) < 6) { return; }
              scroller._progTarget = target;
              scroller._progAt = Date.now();
              scroller._userDriven = false;
              scroller.scrollTo({ left: target, behavior: (window.__scrollBehavior ? window.__scrollBehavior() : 'smooth') }); /* R2-O044 */
              if (typeof window.__refreshSecnavFade === 'function') {
                window.__refreshSecnavFade(scroller);
                window.setTimeout(function () { window.__refreshSecnavFade(scroller); }, 340);
              }
            }
            state.followLink = followLink;
            state.requestSettle = requestSettle;
            /* R2-O150: release timers + ResizeObserver on rollback /
               O149 eviction; dispose is idempotent. */
            state.dispose = function () {
              if (snapTimer) { clearTimeout(snapTimer); snapTimer = null; }
              if (settleTimer) { clearTimeout(settleTimer); settleTimer = null; }
              if (state.ro) { state.ro.disconnect(); state.ro = null; }
            };
            if (window.ResizeObserver) {
              state.ro = new ResizeObserver(function () { requestSettle(); });
              state.ro.observe(scroller);
            }
            fitEndPadding(scroller, links);
            updateFade(scroller);
            states.push(state);
        }
        window.__bindSecnav = bindSecnav;
        /* R2-O150: idempotent unregister (rollback / O149 eviction). */
        window.__unbindSecnav = function (panel) {
          if (!panel || !panel.contains) { return; }
          states = states.filter(function (st) {
            if (!panel.contains(st.nav)) { return true; }
            if (st.dispose) { st.dispose(); }
            return false;
          });
        };
        for (var n = 0; n < navs.length; n++) {
          bindSecnav(navs[n]);
        }
        /* Scrollspy, computed straight from the scroll position:
           the current section is the last one whose top has passed
           the reading line just below the sticky bar, worked out
           synchronously inside the scroll handler below — no
           observer thresholds and no animation-frame deferral, so
           the highlight is never a section behind. The pill is
           placed without its glide on scroll-driven changes (a tap
           still glides): while the page is moving, the black
           background sits exactly on the link for the section at
           the top, never in transit toward it. There is also no
           post-tap grace period: a jumped-to section lands with
           its top at the 68px scroll-margin, above the 78px line,
           so it registers as current the moment it lands. */
        function spy() {
          var atBottom = null;
          for (var s = 0; s < states.length; s++) {
            var st = states[s];
            if (st.nav.getClientRects().length === 0) { continue; } /* hidden issue panel / desktop rail */
            if (atBottom === null) {
              var doc = document.documentElement;
              atBottom = window.innerHeight + window.scrollY >= doc.scrollHeight - 4;
            }
            var current = 0;
            var line = readLine(st.nav);
            for (var i = 0; i < st.refs.length; i++) {
              var t = st.refs[i];
              if (t && t.isConnected && t.getClientRects().length && t.getBoundingClientRect().top <= line) { current = i; }
            }
            if (atBottom) { current = st.links.length - 1; }
            var link = st.links[current];
            /* 2026-11-10 follow-up (revised later the same day, at
               the reader's request): the scrollspy moves the pill
               AND follows with the strip — when the current section
               changes, state.followLink smooth-scrolls the strip
               just far enough to bring the newly active link fully
               into view. It moves only on a change, only when the
               link is actually out of view, and it stands down
               while the reader's own hand is on the strip (and just
               after a link tap, whose centerLink landing governs),
               so it never fights a drag. No snap or alignment is
               involved — the strip still rests wherever it stops. */
            if (link && setActive(st, link, false) && st.followLink && (!st.scroller || st.scroller.offsetWidth > 2)) { st.followLink(link); }
          }
        }
        var endTimer = null;
        var spyQueued = false;
        window.addEventListener('scroll', function () {
          /* rAF-throttled (2026-11-10 smoothness fix): spy() measures
             every section top with getBoundingClientRect, and the old
             handler ran it synchronously on EVERY scroll event —
             dozens of forced layouts per flick — which made the whole
             page stutter while scrolling, nav included. At most one
             computation per animation frame keeps the highlight
             within a frame (~16ms) of the reading line, which no eye
             can separate from "immediate", without the jank. */
          if (!spyQueued) {
            spyQueued = true;
            window.requestAnimationFrame(function () { spyQueued = false; spy(); });
          }
          /* Scroll-end re-check: a smooth jump's last frame, or a
             late layout shift (webfont landing), can move a section
             across the line after the final scroll event; one
             re-evaluation once the page has been still ~160ms keeps
             the resting highlight exact. */
          if (endTimer) { clearTimeout(endTimer); }
          endTimer = setTimeout(function () { endTimer = null; spy(); }, 160);
        }, { passive: true });
        /* Re-seat each visible bar's pill on its active link without animating
           (link geometry shifts when the viewport or the webfont settles). */
        function reseatPills() {
          for (var s = 0; s < states.length; s++) {
            var st = states[s];
            if (st.activeLink && st.nav.getClientRects().length) { placePill(st, st.activeLink, false); }
          }
        }
        window.addEventListener('resize', function () {
          for (var n = 0; n < states.length; n++) { updateFade(states[n].scroller); states[n].requestSettle(); }
          spy();
          reseatPills();
        });
        /* Batch-9 (see requestSettle above): a font load finishing
           changes every link's width without firing a scroll event;
           re-settle every bar when one lands, including the initial
           display=swap landing that may complete after this script
           ran (fonts.ready covers that in-flight case). */
        function settleAllBars() {
          for (var s = 0; s < states.length; s++) { states[s].requestSettle(); }
        }
        if (document.fonts && document.fonts.addEventListener) {
          document.fonts.addEventListener('loadingdone', settleAllBars);
          if (document.fonts.ready && document.fonts.ready.then) { document.fonts.ready.then(settleAllBars); }
        }
        window.refreshSecnavSpy = function () {
          for (var s = 0; s < states.length; s++) {
            if (states[s].refresh) { states[s].refresh(); }
          }
          spy();
          reseatPills();
          if (typeof window.__syncActivePillar === 'function') { window.__syncActivePillar(); }
        };
        window.syncSecnavSpy = function () {
          spy();
          reseatPills();
          if (typeof window.__syncActivePillar === 'function') { window.__syncActivePillar(); }
        };
        /* Re-sync scrollspy whenever any <details> expands/collapses and changes page height */
        var toggleSpyQueued = false;
        document.addEventListener('toggle', function () {
          if (toggleSpyQueued) { return; }
          toggleSpyQueued = true;
          var run = function () {
            toggleSpyQueued = false;
            spy();
            if (typeof window.__syncActivePillar === 'function') { window.__syncActivePillar(); }
          };
          if (typeof window.requestAnimationFrame === 'function') { window.requestAnimationFrame(run); }
          else { run(); }
        }, true);
        if ('onscrollend' in window) {
          window.addEventListener('scrollend', function () {
            spy();
            if (typeof window.__syncActivePillar === 'function') { window.__syncActivePillar(); }
          }, { passive: true });
        }
        window.addEventListener('load', reseatPills);
        spy();
      })();
