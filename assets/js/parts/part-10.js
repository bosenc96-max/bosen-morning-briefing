      /* Share button 2026-11-09 (additive): Web Share API on mobile opens the
         system share sheet (WeChat, Weibo, ...); where navigator.share is
         unavailable it falls back to copying the issue link, like the
         copy-link button. No login, no third-party SDK. */
      (function () {
        var SITE = 'https://bosenc96-max.github.io/bosen-morning-briefing/';
        function issueUrl(date) { return SITE + '#' + date; }
        function fallbackCopy(text) {
          var ta = document.createElement('textarea');
          ta.value = text;
          ta.setAttribute('readonly', '');
          ta.style.position = 'fixed'; ta.style.top = '0'; ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          var ok = false;
          try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
          document.body.removeChild(ta);
          return ok;
        }
        /* [95+ L2] 分享按钮绑定（root 内）：ensurePanel 水合新加载的期面板时复用同一逻辑。
           dataset.shareBound 守卫使绑定幂等。 */
        function wireShareButtons(root) {
          var btns = root.querySelectorAll('.share-btn');
          for (var i = 0; i < btns.length; i++) {
            if (btns[i].dataset.shareBound) { continue; }
            btns[i].dataset.shareBound = '1';
            btns[i].addEventListener('click', function () {
            var btn = this;
            /* R2-O257: monotonic op sequence (parity with part-08);
               only the latest click's async callback may flash. */
            var opSeq = String((Number(btn.dataset.opSeq) || 0) + 1);
            btn.dataset.opSeq = opSeq;
            var date = btn.getAttribute('data-share-date');
            var title = btn.getAttribute('data-share-title');
            var url = issueUrl(date);
            var text = window.__issueShareText ? window.__issueShareText(date) : title;
            /* R2-O020: failure must not enter the success state —
               .shared is the green success style; failure gets
               .share-failed instead. */
            function flash(label, ok) {
              if (btn.dataset.opSeq !== opSeq) { return; } /* R2-O257 */
              if (btn.dataset.timer) { clearTimeout(Number(btn.dataset.timer)); }
              btn.textContent = label;
              btn.classList.toggle('shared', !!ok);
              btn.classList.toggle('share-failed', !ok);
              btn.dataset.timer = String(setTimeout(function () {
                if (btn.dataset.opSeq !== opSeq) { return; } /* R2-O257 */
                btn.textContent = '\u2197 \u5206\u4eab';
                btn.classList.remove('shared');
                btn.classList.remove('share-failed');
              }, 2000));
            }
            function copyFallback() {
              var done = function (ok) { flash(ok ? '\u5df2\u590d\u5236' : '\u590d\u5236\u5931\u8d25', ok); };
              var full = text + '\n' + url;
              if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(full).then(function () { done(true); },
                  function () { done(fallbackCopy(full)); });
              } else { done(fallbackCopy(full)); }
            }
            if (navigator.share) {
              navigator.share({ title: title, text: text, url: url }).then(
                function () { flash('\u5df2\u5206\u4eab', true); },
                function (err) {
                  if (err && err.name === 'AbortError') { return; }
                  copyFallback();
                });
            } else {
              copyFallback();
            }
          });
          }
        }
        window.__wireShareButtons = wireShareButtons;
        wireShareButtons(document);
      })();
