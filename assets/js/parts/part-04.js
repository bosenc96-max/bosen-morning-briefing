      /* Issue-head back button (batch 1, 2026-12-01, X13): the
         always-visible "← 返回归档" head button is gone — it duplicated
         the bottom prev/next nav's 返回归档 and the archive tab. What
         stays is the origin-return button: a HIDDEN button in every
         issue head (latest included), shown only when the reader
         arrived from a collection / weekly review / anime / agent tab,
         relabelled by applyBackLabels() to "← 返回合集" etc. and wired
         to goBack() by the view switcher below. This guard runs before
         that switcher: it removes any top back button found in
         #view-latest's head (e.g. reintroduced by a future build's
         markup), plants the hidden origin button there, and plants
         one in every archived panel head that lacks it. The bottom
         返回归档 button in each issue's prev/next nav is removed from
         #view-latest too (2026-11-26: the newest issue is the
         landing page, so a 'back to archive' link under it reads
         as a stray); dated issues keep theirs. */
      (function () {
        var latestBox = document.getElementById('view-latest');
        if (latestBox) {
          var latestHead = latestBox.querySelector('.issue-head');
          var stray = latestHead ? latestHead.querySelector('.tab-btn.back-archive') : null;
          if (stray && stray.parentNode) { stray.parentNode.removeChild(stray); }
          if (latestHead) {
            var origBtn = document.createElement('button');
            origBtn.className = 'tab-btn back-archive latest-origin-back';
            origBtn.setAttribute('type', 'button');
            origBtn.textContent = '← 返回清赏雅集';
            origBtn.hidden = true;
            var latestTools = latestHead.querySelector('.issue-tools');
            if (latestTools) { latestHead.insertBefore(origBtn, latestTools); }
            else { latestHead.appendChild(origBtn); }
          }
          var latestNav = latestBox.querySelector('.issue-nav');
          var navBack = latestNav ? latestNav.querySelector('.issue-nav-btn.to-archive.back-archive') : null;
          if (navBack && navBack.parentNode) { navBack.parentNode.removeChild(navBack); }
        }
        var boxes = [];
        var panelBoxes = document.querySelectorAll('.issue-panel');
        for (var i = 0; i < panelBoxes.length; i++) { boxes.push(panelBoxes[i]); }
        /* [95+ L2] 归档面板头部的返回按钮：ensurePanel 水合新加载的期面板时复用；
           含 .tab-btn.back-archive 守卫，重复调用不重复种按钮。
           注意：view-latest 的特殊处理（latest-origin-back、删底部返回归档）
           只在首屏解析时跑一次，水合的面板一律是归档面板，不走那条分支。 */
        function plantBackButton(box) {
          var head = box.querySelector('.issue-head');
          if (!head || head.querySelector('.tab-btn.back-archive')) { return; }
          var btn = document.createElement('button');
          btn.className = 'tab-btn back-archive';
          btn.setAttribute('type', 'button');
          btn.textContent = '← 返回往期藏卷';
          var tools = head.querySelector('.issue-tools');
          if (tools) { head.insertBefore(btn, tools); }
          else { head.appendChild(btn); }
        }
        window.__plantBackButton = plantBackButton;
        for (var j = 0; j < boxes.length; j++) {
          plantBackButton(boxes[j]);
        }
      })();
