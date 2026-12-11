      /* MUJI Spoken-Audio (口播) Player 2026-12-10 (additive):
         Data-driven from window.__AUDIO_MANIFEST__ (compiled from
         data/audio-manifest.json at build time; same-origin relative paths only).
         - Every issue panel receives a consistent entry point right below
           .lead-in (before .quickread / first section.blk).
         - Issues with audio (001–009, extensible to any future issue) render
           a calm MUJI paper player card (play/pause, -15s/+15s, hairline
           scrubber, tabular-nums timer, speed cycle, resume memory, Media
           Session API) plus an on-demand floating mini-dock once playback
           starts and the inline card scrolls out of view.
         - Issues without audio yet render a single-line, low-ink quiet bar
           with a one-tap jump to the latest available audio issue.
         - Archive rows with audio receive a subtle 「口播」 badge. */
      (function () {
        var MANIFEST = window.__AUDIO_MANIFEST__ || { count: 0, rangeLabel: '', latestDate: '', byDate: {} };
        var BY_DATE = (MANIFEST && MANIFEST.byDate) || {};
        var ISSUE_NO_BY_DATE = window.__ISSUE_NO_BY_DATE__ || {};
        var RATES = [0.75, 1, 1.25, 1.5, 1.75, 2];
        var RATE_KEY = 'bosen-audio-rate';
        var POS_PREFIX = 'bosen-audio-pos-';

        var audio = null;
        var currentDate = '';
        var currentEp = null;
        var currentCard = null;
        var isPlaying = false;
        var isLoading = false;
        var hasStarted = false;
        var dockDismissed = false;
        var cardInView = true;
        var cardObserver = null;
        var dockEl = null;
        var cardsByDate = Object.create(null);

        function loadSavedRate() {
          try {
            var v = parseFloat(localStorage.getItem(RATE_KEY));
            if (RATES.indexOf(v) !== -1) return v;
          } catch (e) {}
          return 1;
        }
        var currentRate = loadSavedRate();

        function saveRate(r) {
          try { localStorage.setItem(RATE_KEY, String(r)); } catch (e) {}
        }

        function loadSavedPos(ds) {
          try {
            var v = parseFloat(sessionStorage.getItem(POS_PREFIX + ds));
            return (isFinite(v) && v > 2) ? v : 0;
          } catch (e) { return 0; }
        }

        function savePos(ds, sec) {
          if (!ds) return;
          try {
            if (!isFinite(sec) || sec <= 2) sessionStorage.removeItem(POS_PREFIX + ds);
            else sessionStorage.setItem(POS_PREFIX + ds, String(Math.floor(sec)));
          } catch (e) {}
        }

        function formatTime(sec) {
          if (!isFinite(sec) || sec < 0) return '--:--';
          var s = Math.floor(sec);
          var h = Math.floor(s / 3600);
          var m = Math.floor((s % 3600) / 60);
          var r = s % 60;
          var mm = (h > 0 && m < 10) ? ('0' + m) : String(m).padStart(2, '0');
          var ss = String(r).padStart(2, '0');
          return h > 0 ? (h + ':' + mm + ':' + ss) : (mm + ':' + ss);
        }

        function formatRate(r) {
          return (r === Math.floor(r) ? String(r) : String(r)) + '×';
        }

        function formatDateShort(ds) {
          var m = String(ds || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
          if (!m) return ds || '';
          return Number(m[2]) + '月' + Number(m[3]) + '日';
        }

        function getPanelDate(panel, dsHint) {
          if (dsHint && /^\d{4}-\d{2}-\d{2}$/.test(dsHint)) return dsHint;
          if (!panel) return '';
          var m = (panel.id || '').match(/^view-(\d{4}-\d{2}-\d{2})$/);
          if (m) return m[1];
          var copyBtn = panel.querySelector('.copy-link-btn[data-copy-date]');
          if (copyBtn) {
            var d = copyBtn.getAttribute('data-copy-date') || '';
            if (/^\d{4}-\d{2}-\d{2}$/.test(d)) return d;
          }
          return '';
        }

        var SVG_PLAY = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M7.5 5.25a1 1 0 0 1 1.52-.85l10.2 6.75a1 1 0 0 1 0 1.7l-10.2 6.75A1 1 0 0 1 7.5 18.75V5.25z"/></svg>';
        var SVG_PAUSE = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><rect x="6" y="4.5" width="4.2" height="15" rx="1.2"/><rect x="13.8" y="4.5" width="4.2" height="15" rx="1.2"/></svg>';
        var SVG_BACK15 = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>';
        var SVG_FWD15 = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>';
        var SVG_HEADPHONES = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/></svg>';
        var SVG_CLOSE = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M18 6 6 18M6 6l12 12"/></svg>';

        function ensureAudio() {
          if (audio) return audio;
          audio = new Audio();
          audio.preload = 'none';
          audio.playbackRate = currentRate;

          audio.addEventListener('loadstart', function () {
            isLoading = true;
            setCardStatus(currentCard, '正在加载口播音频…', false);
            syncUI();
          });

          audio.addEventListener('loadedmetadata', function () {
            isLoading = false;
            var saved = loadSavedPos(currentDate);
            if (saved > 0 && isFinite(audio.duration) && saved < audio.duration - 3) {
              try { audio.currentTime = saved; } catch (e) {}
            }
            setCardStatus(currentCard, '', false);
            syncUI();
          });

          audio.addEventListener('canplay', function () {
            isLoading = false;
            setCardStatus(currentCard, '', false);
            syncUI();
          });

          audio.addEventListener('play', function () {
            isPlaying = true;
            hasStarted = true;
            dockDismissed = false;
            updateMediaSession();
            syncUI();
            updateDockVisibility();
          });

          audio.addEventListener('pause', function () {
            isPlaying = false;
            if (currentDate && audio && isFinite(audio.currentTime)) {
              savePos(currentDate, audio.currentTime);
            }
            syncUI();
          });

          audio.addEventListener('timeupdate', function () {
            if (currentDate && audio && isFinite(audio.currentTime) && Math.floor(audio.currentTime) % 5 === 0) {
              savePos(currentDate, audio.currentTime);
            }
            syncProgressOnly();
          });

          audio.addEventListener('ended', function () {
            isPlaying = false;
            savePos(currentDate, 0);
            syncUI();
          });

          audio.addEventListener('error', function () {
            isPlaying = false;
            isLoading = false;
            if (!audio || !isFinite(audio.duration) || audio.duration <= 0) {
              hasStarted = false;
            }
            var srcHint = currentEp ? currentEp.src : '';
            setCardStatus(
              currentCard,
              srcHint
                ? ('音频文件尚未就位或无法加载（' + srcHint + '）')
                : '音频暂无法加载，请稍后重试',
              true
            );
            syncUI();
            updateDockVisibility();
          });

          return audio;
        }

        function updateMediaSession() {
          if (!('mediaSession' in navigator) || !currentEp) return;
          try {
            if (typeof MediaMetadata === 'function') {
              navigator.mediaSession.metadata = new MediaMetadata({
                title: currentEp.title || ('第 ' + currentEp.issueId + ' 期 · 晨间口播'),
                artist: '雨梦 · 朝间读物',
                album: formatDateShort(currentEp.date) + ' 晨间简报'
              });
            }
            navigator.mediaSession.setActionHandler('play', function () {
              if (audio) audio.play().catch(function () {});
            });
            navigator.mediaSession.setActionHandler('pause', function () {
              if (audio) audio.pause();
            });
            navigator.mediaSession.setActionHandler('seekbackward', function () {
              seekBy(-15);
            });
            navigator.mediaSession.setActionHandler('seekforward', function () {
              seekBy(15);
            });
          } catch (e) {}
        }

        function setCardStatus(card, msg, isErr) {
          if (!card) return;
          var st = card.querySelector('.ap-status');
          if (!st) return;
          if (!msg) {
            st.textContent = '';
            st.hidden = true;
            st.classList.remove('is-error');
          } else {
            st.textContent = msg;
            st.hidden = false;
            st.classList.toggle('is-error', !!isErr);
          }
        }

        function setRangeFill(rangeEl, pct) {
          if (!rangeEl) return;
          var clamped = Math.max(0, Math.min(100, pct || 0));
          rangeEl.style.setProperty('--ap-pct', clamped.toFixed(2) + '%');
        }

        function observeActiveCard(card) {
          if (cardObserver) {
            cardObserver.disconnect();
            cardObserver = null;
          }
          if (!card) { cardInView = false; updateDockVisibility(); return; }
          if (typeof IntersectionObserver === 'function') {
            cardObserver = new IntersectionObserver(function (entries) {
              if (!entries || !entries.length) return;
              cardInView = entries[0].isIntersecting;
              updateDockVisibility();
            }, { threshold: 0.1 });
            cardObserver.observe(card);
          } else {
            cardInView = true;
            updateDockVisibility();
          }
        }

        function isCardPanelVisible(card) {
          if (!card) return false;
          var panel = card.closest ? card.closest('.issue-panel, #view-latest') : null;
          if (!panel) return false;
          return !panel.hidden;
        }

        function ensureDock() {
          if (dockEl) return dockEl;
          var el = document.createElement('aside');
          el.className = 'audio-mini-dock';
          el.id = 'audio-mini-dock';
          el.setAttribute('aria-label', '正在播放的晨间口播');
          el.hidden = true;
          el.innerHTML =
            '<div class="amd-progress" aria-hidden="true"><div class="amd-progress-fill"></div></div>' +
            '<div class="amd-inner">' +
              '<button type="button" class="amd-play" aria-label="播放或暂停口播">' + SVG_PLAY + '</button>' +
              '<button type="button" class="amd-meta" title="回到正在播放的期次">' +
                '<span class="amd-title">晨间口播</span>' +
                '<span class="amd-time"><span class="amd-cur">00:00</span><span class="ap-sep">/</span><span class="amd-dur">--:--</span></span>' +
              '</button>' +
              '<button type="button" class="amd-rate" aria-label="切换播放倍速" title="切换播放倍速">' + formatRate(currentRate) + '</button>' +
              '<button type="button" class="amd-close" aria-label="关闭迷你播放器" title="暂停并收起">' + SVG_CLOSE + '</button>' +
            '</div>';

          el.querySelector('.amd-play').addEventListener('click', function () {
            if (!currentDate) return;
            togglePlayForDate(currentDate, currentCard);
          });
          el.querySelector('.amd-meta').addEventListener('click', function () {
            if (!currentDate) return;
            jumpToIssueDate(currentDate, true);
          });
          el.querySelector('.amd-rate').addEventListener('click', function () {
            cycleRate();
          });
          el.querySelector('.amd-close').addEventListener('click', function () {
            dockDismissed = true;
            if (audio && !audio.paused) audio.pause();
            updateDockVisibility();
          });

          document.body.appendChild(el);
          dockEl = el;
          return el;
        }

        function updateDockVisibility() {
          if (!dockEl && !(hasStarted && !dockDismissed)) return;
          var shouldShow = !!(hasStarted && !dockDismissed && currentEp &&
            (!isCardPanelVisible(currentCard) || !cardInView));
          var d = ensureDock();
          d.hidden = !shouldShow;
          d.classList.toggle('is-playing', isPlaying);
        }

        function syncProgressOnly() {
          var cur = (audio && isFinite(audio.currentTime)) ? audio.currentTime : 0;
          var dur = (audio && isFinite(audio.duration) && audio.duration > 0)
            ? audio.duration
            : (currentEp && currentEp.duration ? currentEp.duration : NaN);
          var pct = (isFinite(dur) && dur > 0) ? (cur / dur) * 100 : 0;

          if (currentCard) {
            var curEl = currentCard.querySelector('.ap-cur');
            var durEl = currentCard.querySelector('.ap-dur');
            var rangeEl = currentCard.querySelector('.ap-range');
            if (curEl) curEl.textContent = formatTime(cur);
            if (durEl) durEl.textContent = isFinite(dur) ? formatTime(dur) : '--:--';
            if (rangeEl && !rangeEl._dragging) {
              rangeEl.value = String(Math.round(pct * 10));
              rangeEl.setAttribute('aria-valuetext', formatTime(cur) + ' / ' + (isFinite(dur) ? formatTime(dur) : '未知时长'));
              setRangeFill(rangeEl, pct);
            }
          }
          if (dockEl) {
            var fill = dockEl.querySelector('.amd-progress-fill');
            var dCur = dockEl.querySelector('.amd-cur');
            var dDur = dockEl.querySelector('.amd-dur');
            if (fill) fill.style.width = Math.max(0, Math.min(100, pct)).toFixed(2) + '%';
            if (dCur) dCur.textContent = formatTime(cur);
            if (dDur) dDur.textContent = isFinite(dur) ? formatTime(dur) : '--:--';
          }
        }

        function syncUI() {
          // Reset all hydrated cards first
          var keys = Object.keys(cardsByDate);
          for (var i = 0; i < keys.length; i++) {
            var ds = keys[i];
            var card = cardsByDate[ds];
            if (!card) continue;
            var active = (ds === currentDate);
            var playingHere = active && isPlaying;
            card.classList.toggle('is-active', active);
            card.classList.toggle('is-playing', playingHere);
            card.classList.toggle('is-loading', active && isLoading);
            var playBtn = card.querySelector('.ap-play');
            if (playBtn) {
              playBtn.innerHTML = playingHere ? SVG_PAUSE : SVG_PLAY;
              playBtn.setAttribute('aria-pressed', playingHere ? 'true' : 'false');
              playBtn.setAttribute('aria-label', playingHere ? '暂停本期口播' : '播放本期口播');
            }
            var rateBtn = card.querySelector('.ap-rate');
            if (rateBtn) {
              rateBtn.textContent = formatRate(currentRate);
              rateBtn.classList.toggle('is-boosted', currentRate !== 1);
            }
            if (!active) {
              var saved = loadSavedPos(ds);
              var ep = BY_DATE[ds];
              var curEl = card.querySelector('.ap-cur');
              var durEl = card.querySelector('.ap-dur');
              var rangeEl = card.querySelector('.ap-range');
              if (curEl) curEl.textContent = saved > 0 ? formatTime(saved) : '00:00';
              if (durEl) durEl.textContent = (ep && ep.duration) ? formatTime(ep.duration) : '--:--';
              if (rangeEl && !rangeEl._dragging) {
                var p0 = (saved > 0 && ep && ep.duration) ? (saved / ep.duration) * 100 : 0;
                rangeEl.value = String(Math.round(p0 * 10));
                setRangeFill(rangeEl, p0);
              }
            }
          }

          if (dockEl && currentEp) {
            var dPlay = dockEl.querySelector('.amd-play');
            var dTitle = dockEl.querySelector('.amd-title');
            var dRate = dockEl.querySelector('.amd-rate');
            if (dPlay) {
              dPlay.innerHTML = isPlaying ? SVG_PAUSE : SVG_PLAY;
              dPlay.setAttribute('aria-label', isPlaying ? '暂停口播' : '继续播放口播');
            }
            if (dTitle) {
              dTitle.textContent = '第 ' + currentEp.issueId + ' 期 · ' + formatDateShort(currentEp.date) + ' 口播';
            }
            if (dRate) {
              dRate.textContent = formatRate(currentRate);
              dRate.classList.toggle('is-boosted', currentRate !== 1);
            }
            dockEl.classList.toggle('is-playing', isPlaying);
          }

          syncProgressOnly();
        }

        function cycleRate() {
          var idx = RATES.indexOf(currentRate);
          currentRate = RATES[(idx + 1) % RATES.length];
          saveRate(currentRate);
          if (audio) audio.playbackRate = currentRate;
          syncUI();
        }

        function seekBy(deltaSec) {
          if (!audio || !currentDate) return;
          var dur = isFinite(audio.duration) ? audio.duration : 0;
          var next = Math.max(0, (audio.currentTime || 0) + deltaSec);
          if (dur > 0) next = Math.min(dur, next);
          try { audio.currentTime = next; } catch (e) {}
          syncProgressOnly();
        }

        function togglePlayForDate(ds, card) {
          var ep = BY_DATE[ds];
          if (!ep) return;
          var el = ensureAudio();
          var targetCard = card || cardsByDate[ds] || null;

          if (currentDate === ds && el.src) {
            if (el.paused) {
              setCardStatus(targetCard, '', false);
              var p = el.play();
              if (p && typeof p.catch === 'function') {
                p.catch(function () {
                  setCardStatus(targetCard, '音频文件尚未就位或无法加载（' + ep.src + '）', true);
                });
              }
            } else {
              el.pause();
            }
            return;
          }

          // Switch to a different episode
          if (currentDate && !el.paused) {
            savePos(currentDate, el.currentTime);
            el.pause();
          }
          if (currentCard && currentCard !== targetCard) {
            setCardStatus(currentCard, '', false);
          }

          currentDate = ds;
          currentEp = ep;
          currentCard = targetCard;
          observeActiveCard(currentCard);
          setCardStatus(currentCard, '正在加载口播音频…', false);
          el.src = ep.src;
          el.playbackRate = currentRate;
          el.load();
          syncUI();

          var playPromise = el.play();
          if (playPromise && typeof playPromise.catch === 'function') {
            playPromise.catch(function () {
              isPlaying = false;
              isLoading = false;
              setCardStatus(currentCard, '音频文件尚未就位或无法加载（' + ep.src + '）', true);
              syncUI();
            });
          }
        }

        function jumpToIssueDate(ds, scrollToPlayer) {
          if (!ds) return;
          var doScroll = function () {
            if (!scrollToPlayer) return;
            setTimeout(function () {
              var c = cardsByDate[ds];
              if (c && typeof c.scrollIntoView === 'function') {
                c.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }
            }, 120);
          };
          if (typeof window.__showIssue === 'function') {
            var r = window.__showIssue(ds);
            if (r && typeof r.then === 'function') r.then(doScroll);
            else doScroll();
            return;
          }
          var archBtn = document.querySelector('#view-archive .arch-item[data-open-date="' + ds + '"]');
          if (archBtn) {
            archBtn.click();
            doScroll();
          }
        }

        function buildAvailableCard(ds, ep) {
          var card = document.createElement('section');
          card.className = 'audio-player-card';
          card.setAttribute('role', 'region');
          card.setAttribute('aria-label', '第 ' + ep.issueId + ' 期晨间口播');
          card.setAttribute('data-audio-date', ds);
          card.setAttribute('data-audio-issue', ep.issueId);

          var saved = loadSavedPos(ds);
          var initCur = saved > 0 ? formatTime(saved) : '00:00';
          var initDur = ep.duration ? formatTime(ep.duration) : '--:--';
          var subText = formatDateShort(ds) + ' · ' + (ep.note || '可边听边读');

          card.innerHTML =
            '<div class="ap-head">' +
              '<div class="ap-title-group">' +
                '<span class="ap-wave" aria-hidden="true"><i></i><i></i><i></i></span>' +
                '<span class="ap-title">晨间口播</span>' +
                '<span class="ap-badge">第 ' + ep.issueId + ' 期</span>' +
                '<span class="ap-sub">' + subText + '</span>' +
              '</div>' +
              '<div class="ap-time" aria-live="off"><span class="ap-cur">' + initCur + '</span><span class="ap-sep">/</span><span class="ap-dur">' + initDur + '</span></div>' +
            '</div>' +
            '<div class="ap-body">' +
              '<div class="ap-transport">' +
                '<button type="button" class="ap-btn ap-skip" data-skip="-15" aria-label="后退 15 秒" title="后退 15 秒">' + SVG_BACK15 + '<span class="ap-skip-num">15</span></button>' +
                '<button type="button" class="ap-play" aria-label="播放本期口播" aria-pressed="false">' + SVG_PLAY + '</button>' +
                '<button type="button" class="ap-btn ap-skip" data-skip="15" aria-label="前进 15 秒" title="前进 15 秒">' + SVG_FWD15 + '<span class="ap-skip-num">15</span></button>' +
              '</div>' +
              '<div class="ap-scrubber">' +
                '<input type="range" class="ap-range" min="0" max="1000" value="0" step="1" aria-label="播放进度" aria-valuetext="00:00" />' +
              '</div>' +
              '<div class="ap-extras">' +
                '<button type="button" class="ap-rate" aria-label="切换播放倍速" title="切换播放倍速">' + formatRate(currentRate) + '</button>' +
              '</div>' +
            '</div>' +
            /* Quiet meta row: hidden by default; only revealed by the desktop
               two-column front-page rule, where it fills the card to the band height. */
            '<div class="ap-foot" aria-hidden="true">' +
              '<span class="ap-foot-l">' + subText + '</span>' +
              '<span class="ap-foot-r">倍速 ' + formatRate(RATES[0]) + '–' + formatRate(RATES[RATES.length - 1]) + ' · 自动续听</span>' +
            '</div>' +
            '<p class="ap-status" role="status" aria-live="polite" hidden></p>';

          var playBtn = card.querySelector('.ap-play');
          var skipBtns = card.querySelectorAll('.ap-skip');
          var rangeEl = card.querySelector('.ap-range');
          var rateBtn = card.querySelector('.ap-rate');

          playBtn.addEventListener('click', function () {
            togglePlayForDate(ds, card);
          });

          for (var i = 0; i < skipBtns.length; i++) {
            (function (btn) {
              btn.addEventListener('click', function () {
                var delta = parseInt(btn.getAttribute('data-skip'), 10) || 0;
                if (currentDate !== ds) {
                  togglePlayForDate(ds, card);
                  return;
                }
                seekBy(delta);
              });
            })(skipBtns[i]);
          }

          rangeEl.addEventListener('pointerdown', function () { rangeEl._dragging = true; });
          rangeEl.addEventListener('pointerup', function () { rangeEl._dragging = false; });
          rangeEl.addEventListener('change', function () { rangeEl._dragging = false; });
          rangeEl.addEventListener('input', function () {
            var pct = Number(rangeEl.value) / 10;
            setRangeFill(rangeEl, pct);
            if (currentDate === ds && audio && isFinite(audio.duration) && audio.duration > 0) {
              try { audio.currentTime = (pct / 100) * audio.duration; } catch (e) {}
              syncProgressOnly();
            }
          });

          rateBtn.addEventListener('click', function () {
            cycleRate();
          });

          cardsByDate[ds] = card;
          return card;
        }

        function buildEmptyCard(ds, issueNo) {
          var card = document.createElement('aside');
          card.className = 'audio-player-card audio-player-empty';
          card.setAttribute('aria-label', '本期晨间口播状态');
          card.setAttribute('data-audio-date', ds || '');
          if (issueNo) card.setAttribute('data-audio-issue', issueNo);

          var ctaHtml = '';
          if (MANIFEST && MANIFEST.count > 0 && MANIFEST.latestDate) {
            var label = MANIFEST.rangeLabel ? ('已上线 ' + MANIFEST.rangeLabel + ' 期') : '去听已上线期次';
            ctaHtml = '<button type="button" class="ap-empty-cta" data-audio-jump="' + MANIFEST.latestDate + '">' + label + ' →</button>';
          }

          card.innerHTML =
            '<div class="ap-empty-row">' +
              '<div class="ap-empty-main">' +
                '<span class="ap-empty-icon" aria-hidden="true">' + SVG_HEADPHONES + '</span>' +
                '<span class="ap-empty-title">晨间口播</span>' +
                '<span class="ap-empty-sep" aria-hidden="true">·</span>' +
                '<span class="ap-empty-note">本期暂未上线口播音频</span>' +
              '</div>' +
              ctaHtml +
            '</div>';

          var jumpBtn = card.querySelector('.ap-empty-cta');
          if (jumpBtn) {
            jumpBtn.addEventListener('click', function () {
              var targetDate = jumpBtn.getAttribute('data-audio-jump');
              if (targetDate) jumpToIssueDate(targetDate, true);
            });
          }
          return card;
        }

        function insertCardIntoPanel(panel, card) {
          var lead = panel.querySelector('.lead-in');
          if (lead && lead.parentNode) {
            lead.insertAdjacentElement('afterend', card);
            return;
          }
          var quickread = panel.querySelector('.quickread');
          if (quickread && quickread.parentNode) {
            quickread.insertAdjacentElement('beforebegin', card);
            return;
          }
          var firstBlk = panel.querySelector('section.blk');
          if (firstBlk && firstBlk.parentNode) {
            firstBlk.insertAdjacentElement('beforebegin', card);
            return;
          }
          var secnav = panel.querySelector('.secnav');
          if (secnav && secnav.parentNode) {
            secnav.insertAdjacentElement('afterend', card);
            return;
          }
          panel.appendChild(card);
        }

        function hydrateAudioPanel(panel, dsHint) {
          if (!panel || panel.querySelector('.audio-player-card')) return;
          if (!(panel.id === 'view-latest' || /^view-\d{4}-\d{2}-\d{2}$/.test(panel.id))) return;
          var ds = getPanelDate(panel, dsHint);
          if (!ds) return;
          var ep = BY_DATE[ds];
          var issueNo = ISSUE_NO_BY_DATE[ds] || (ep && ep.issueId) || '';
          var card = ep ? buildAvailableCard(ds, ep) : buildEmptyCard(ds, issueNo);
          insertCardIntoPanel(panel, card);
          if (ds === currentDate && ep) {
            currentCard = card;
            observeActiveCard(card);
            syncUI();
          }
        }

        function decorateArchiveAudioBadges() {
          var arch = document.getElementById('view-archive');
          if (!arch) return;
          var items = arch.querySelectorAll('.arch-item[data-open-date]');
          for (var i = 0; i < items.length; i++) {
            var btn = items[i];
            var ds = btn.getAttribute('data-open-date');
            if (!ds || !BY_DATE[ds]) continue;
            if (btn.querySelector('.arch-audio-badge')) continue;
            var badge = document.createElement('span');
            badge.className = 'arch-audio-badge';
            badge.textContent = '口播';
            badge.setAttribute('title', '本期提供晨间口播音频');
            var go = btn.querySelector('.go');
            if (go && go.parentNode === btn) {
              btn.insertBefore(badge, go);
            } else {
              btn.appendChild(badge);
            }
          }
        }

        // Watch panel visibility switches so the mini-dock appears/hides accurately
        function observePanelVisibility() {
          var main = document.getElementById('main');
          if (!main || typeof MutationObserver !== 'function') return;
          var mo = new MutationObserver(function () {
            if (hasStarted) updateDockVisibility();
          });
          mo.observe(main, { attributes: true, attributeFilter: ['hidden'], subtree: true });
        }

        // Boot: hydrate all issue panels currently in DOM + decorate archive
        function init() {
          var latest = document.getElementById('view-latest');
          if (latest) hydrateAudioPanel(latest);
          var panels = document.querySelectorAll('.issue-panel');
          for (var i = 0; i < panels.length; i++) {
            hydrateAudioPanel(panels[i]);
          }
          decorateArchiveAudioBadges();
          observePanelVisibility();
        }

        window.__hydrateAudioPanel = hydrateAudioPanel;
        window.__audioPlayer = {
          playDate: function (ds) { togglePlayForDate(ds, cardsByDate[ds] || null); },
          pause: function () { if (audio && !audio.paused) audio.pause(); },
          getState: function () {
            return {
              currentDate: currentDate,
              isPlaying: isPlaying,
              rate: currentRate,
              manifestCount: MANIFEST.count || 0,
              rangeLabel: MANIFEST.rangeLabel || ''
            };
          }
        };

        if (document.readyState === 'complete') {
          init();
        } else {
          document.addEventListener('DOMContentLoaded', init);
        }
      })();
