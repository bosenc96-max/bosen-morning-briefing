/* =========================================================================
   雨梦 · 朝间读物 — 独立页统一新格局交互壳（刊目模态抽屉 / 本页目录轨 / 深浅色同步）
   Shared by: specials.html, buffett.html, nvidia.html,
   tutorial-antigravity.html, anime-archive.html, 404.html
   Zero content mutation; full WCAG modal focus trap & body-children isolation.
   ========================================================================= */
(function () {
  if (typeof document === 'undefined' || !document.body) { return; }
  var root = document.documentElement;
  var pathName = (window.location && window.location.pathname) || '';
  var file = pathName.split('/').pop() || '';
  var pageType = 'specials';
  var pageLabel = '精选特刊';
  if (/404/i.test(file) || !document.querySelector('header.masthead')) { pageType = '404'; pageLabel = '未找到页面'; }
  else if (/buffett/i.test(file)) { pageType = 'buffett'; pageLabel = '人物特稿'; }
  else if (/maeda/i.test(file)) { pageType = 'maeda'; pageLabel = '人物特稿'; }
  else if (/nvidia/i.test(file)) { pageType = 'nvidia'; pageLabel = '事件深读'; }
  else if (/kyoani/i.test(file)) { pageType = 'kyoani'; pageLabel = '事件深读'; }
  else if (/huining/i.test(file)) { pageType = 'huining'; pageLabel = '事件深读'; }
  else if (/harbin-pork/i.test(file)) { pageType = 'harbin-pork'; pageLabel = '事件深读'; }
  else if (/skills-sh/i.test(file)) { pageType = 'skills-sh'; pageLabel = '事件深读'; }
  else if (/declaude/i.test(file)) { pageType = 'declaude'; pageLabel = '事件深读'; }
  else if (/google-blackfriday/i.test(file)) { pageType = 'google-blackfriday'; pageLabel = '事件深读'; }
  else if (/horse-goat/i.test(file)) { pageType = 'horse-goat'; pageLabel = '事件深读'; }
  else if (/hongmao/i.test(file)) { pageType = 'hongmao'; pageLabel = '事件深读'; }
  else if (/year2026/i.test(file)) { pageType = 'year2026'; pageLabel = '年终总结'; }
  else if (/tutorial/i.test(file)) { pageType = 'tutorial'; pageLabel = '实战手册'; }
  else if (/anime/i.test(file)) { pageType = 'anime'; pageLabel = '追番档案'; }
  root.setAttribute('data-ed-page', pageType);

  var is404 = pageType === '404';
  var base = is404 ? '/bosen-morning-briefing/' : '';

  /* 1. Unified Theme Sync + I-31 meta[name="theme-color"] reading --bg */
  var ICON_MOON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';
  var ICON_SUN = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';

  var themeBtnEl = null;
  function isDarkNow() { return root.classList.contains('dark'); }
  function syncThemeMeta() {
    var dark = isDarkNow();
    var bg = '';
    try { bg = window.getComputedStyle(root).getPropertyValue('--bg').trim(); } catch (_) {}
    if (!bg) { bg = dark ? '#14161b' : '#f6f2ea'; }
    var metas = document.querySelectorAll('meta[name="theme-color"]');
    if (!metas.length) {
      var m = document.createElement('meta');
      m.name = 'theme-color';
      m.content = bg;
      document.head.appendChild(m);
    } else {
      for (var i = 0; i < metas.length; i++) { metas[i].setAttribute('content', bg); }
    }
    if (themeBtnEl) {
      themeBtnEl.innerHTML = dark ? ICON_SUN : ICON_MOON;
      themeBtnEl.setAttribute('aria-label', dark ? '切换到浅色模式' : '切换到深色模式');
      themeBtnEl.title = dark ? '切换到浅色模式' : '切换到深色模式';
    }
  }
  var manualTheme = null;
  function applySavedTheme() {
    if (manualTheme) { var md = manualTheme === 'dark'; root.classList.toggle('dark', md); root.classList.toggle('light', !md); syncThemeMeta(); return; }
    var saved = null;
    try { saved = localStorage.getItem('briefing-theme'); } catch (_) {}
    var dark = (saved === 'dark' || saved === 'light') ? saved === 'dark' : (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    root.classList.toggle('dark', dark);
    root.classList.toggle('light', !dark);
    syncThemeMeta();
  }
  function toggleTheme() {
    var dark = !isDarkNow();
    root.classList.toggle('dark', dark);
    root.classList.toggle('light', !dark);
    try { localStorage.setItem('briefing-theme', dark ? 'dark' : 'light'); manualTheme = null; } catch (_) { manualTheme = dark ? 'dark' : 'light'; }
    syncThemeMeta();
  }
  if (window.matchMedia) { var mq = window.matchMedia('(prefers-color-scheme: dark)'); if (mq.addEventListener) mq.addEventListener('change', applySavedTheme); else if (mq.addListener) mq.addListener(applySavedTheme); }
  window.addEventListener('pageshow', applySavedTheme);
  window.addEventListener('storage', function (e) {
    if (!e || e.key === null || e.key === 'briefing-theme') { manualTheme = null; applySavedTheme(); } if (!e || e.key === null || e.key === 'bosen-tut-check-v1') { if (window.__refreshTutChecks) { window.__refreshTutChecks(); } }
  });

  /* 2. Unified Minimal Sticky Masthead (Layer 1) */
  var mast = document.querySelector('header.masthead');
  if (!mast) {
    mast = document.createElement('header');
    mast.className = 'masthead';
    document.body.insertBefore(mast, document.body.firstChild);
  }
  /* Hide legacy header children safely without removing DOM IDs tests may query */
  for (var hc = 0; hc < mast.children.length; hc++) {
    mast.children[hc].setAttribute('hidden', '');
    mast.children[hc].style.display = 'none';
  }
  var bar = document.createElement('div');
  bar.className = 'ed-sp-bar-inner';

  var brandWrap = document.createElement('div');
  brandWrap.className = 'ed-sp-brand-wrap';
  var brandA = document.createElement('a');
  brandA.className = 'ed-sp-brand';
  brandA.href = base + 'index.html';
  brandA.textContent = '雨梦 · 朝间读物';
  var tagSp = document.createElement('span');
  tagSp.className = 'ed-sp-brand-tag';
  tagSp.textContent = pageLabel;
  brandWrap.appendChild(brandA);
  brandWrap.appendChild(tagSp);

  var backCfg = null;
  if (!is404) {
    if (pageType === 'buffett' || pageType === 'maeda' || pageType === 'nvidia' || pageType === 'kyoani' || pageType === 'huining' || pageType === 'harbin-pork' || pageType === 'skills-sh' || pageType === 'declaude' || pageType === 'google-blackfriday' || pageType === 'horse-goat' || pageType === 'hongmao' || pageType === 'year2026' || pageType === 'tutorial') {
      backCfg = { href: base + 'specials.html', desktop: '精选特刊', full: '返回精选特刊' };
    } else if (pageType === 'anime') {
      backCfg = { href: base + 'index.html#anime', desktop: '番影留帧', full: '返回番影留帧' };
    } else {
      backCfg = { href: base + 'index.html', desktop: '晨间简报', full: '返回晨间简报' };
    }
  }
  var ICON_BACK = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5"/><path d="m12 19-7-7 7-7"/></svg>';

  var ctrls = document.createElement('div');
  ctrls.className = 'ed-sp-controls';

  if (backCfg) {
    var backA = document.createElement('a');
    backA.className = 'ed-sp-icon-btn ed-sp-back-btn';
    backA.href = backCfg.href;
    backA.setAttribute('aria-label', backCfg.full);
    backA.title = backCfg.full;
    backA.insertAdjacentHTML('beforeend', ICON_BACK);
    var backFull = document.createElement('span');
    backFull.className = 'ed-sp-back-full';
    backFull.textContent = backCfg.desktop;
    var backShort = document.createElement('span');
    backShort.className = 'ed-sp-back-short';
    backShort.textContent = '返回';
    backA.appendChild(backFull);
    backA.appendChild(backShort);
    ctrls.appendChild(backA);

    var sep = document.createElement('span');
    sep.className = 'ed-sp-ctrl-sep';
    sep.setAttribute('aria-hidden', 'true');
    ctrls.appendChild(sep);
  }

  themeBtnEl = document.createElement('button');
  themeBtnEl.type = 'button';
  themeBtnEl.className = 'ed-sp-icon-btn';
  themeBtnEl.addEventListener('click', toggleTheme);

  var catBtn = document.createElement('button');
  catBtn.type = 'button';
  catBtn.id = 'ed-sp-catalog-toggle';
  catBtn.className = 'ed-sp-icon-btn ed-sp-cat-btn';
  catBtn.setAttribute('aria-label', '打开全站刊目');
  catBtn.setAttribute('aria-expanded', 'false');
  catBtn.setAttribute('aria-controls', 'ed-sp-catalog');
  var catLbl = document.createElement('span');
  catLbl.textContent = '刊目';
  catBtn.appendChild(catLbl);
  catBtn.insertAdjacentHTML('beforeend', '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>');

  ctrls.appendChild(themeBtnEl);
  ctrls.appendChild(catBtn);
  bar.appendChild(brandWrap);
  bar.appendChild(ctrls);
  mast.appendChild(bar);
  document.body.classList.add('ed-sp-ready');
  applySavedTheme();

  var syncHeaderH = function () {
    var h = Math.max(48, Math.ceil(mast.getBoundingClientRect().height || 50));
    root.style.setProperty('--tabs-h', h + 'px');
  };
  syncHeaderH();
  if (typeof window.ResizeObserver === 'function') {
    new window.ResizeObserver(syncHeaderH).observe(mast);
  }
  window.addEventListener('resize', syncHeaderH);

  /* 3. MUJI Modal Catalog Drawer (full S-07 modal semantics & focus trap) */
  var scrim = document.createElement('div');
  scrim.className = 'ed-mob-scrim';
  scrim.hidden = true;

  var drawer = document.createElement('div');
  drawer.id = 'ed-sp-catalog';
  drawer.className = 'ed-mob-catalog';
  drawer.setAttribute('role', 'dialog');
  drawer.setAttribute('aria-modal', 'true');
  drawer.setAttribute('aria-labelledby', 'ed-sp-cat-title');
  drawer.hidden = true;

  var dHead = document.createElement('div');
  dHead.className = 'ed-cat-head';
  var dTitle = document.createElement('span');
  dTitle.id = 'ed-sp-cat-title';
  dTitle.className = 'ed-cat-kicker';
  dTitle.textContent = '全站刊目';
  var dClose = document.createElement('button');
  dClose.type = 'button';
  dClose.className = 'ed-cat-close';
  dClose.setAttribute('aria-label', '关闭全站刊目');
  dClose.textContent = '×';
  dHead.appendChild(dTitle);
  dHead.appendChild(dClose);
  drawer.appendChild(dHead);

  function buildCatGroup(title, items) {
    var g = document.createElement('div');
    g.className = 'ed-cat-group';
    var gt = document.createElement('div');
    gt.className = 'ed-cat-group-title';
    gt.textContent = title;
    g.appendChild(gt);
    var ul = document.createElement('ul');
    ul.className = 'ed-cat-list';
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      var li = document.createElement('li');
      var a = document.createElement('a');
      a.className = 'ed-cat-row' + (it.active ? ' is-active' : '');
      a.href = base + it.href;
      if (it.active) { a.setAttribute('aria-current', 'page'); }
      var n = document.createElement('span'); n.className = 'ed-cat-num'; n.textContent = it.num;
      var nm = document.createElement('span'); nm.className = 'ed-cat-name'; nm.textContent = it.name;
      var sb = document.createElement('span'); sb.className = 'ed-cat-sub'; sb.textContent = it.sub;
      var ar = document.createElement('span'); ar.className = 'ed-cat-arr'; ar.setAttribute('aria-hidden', 'true'); ar.textContent = '›';
      a.appendChild(n); a.appendChild(nm); a.appendChild(sb); a.appendChild(ar);
      li.appendChild(a);
      ul.appendChild(li);
    }
    g.appendChild(ul);
    return g;
  }

  drawer.appendChild(buildCatGroup('壹 · 刊物视图', [
    { num: '01', name: '今朝新刊', sub: '当期完整简报', href: 'index.html#latest' },
    { num: '02', name: '号外急笺', sub: '突发与追踪', href: 'index.html#breaking' },
    { num: '03', name: '七日回望', sub: '每周精选', href: 'index.html#weekly' },
    { num: '04', name: '往期藏卷', sub: '全部归档', href: 'index.html#archive' },
    { num: '05', name: '清赏雅集', sub: '金句诗书番', href: 'index.html#collections' },
    { num: '06', name: '番影留帧', sub: '追番记录', href: 'index.html#anime' },
    { num: '07', name: 'Agent 课札', sub: 'AI 手札', href: 'index.html#agent' },
    { num: '08', name: '刊记与人', sub: '关于本站', href: 'index.html#about' }
  ]));
  drawer.appendChild(buildCatGroup('贰 · 精选特刊与专页', [
    { num: '总', name: '精选特刊总览', sub: '特刊索引', href: 'specials.html', active: pageType === 'specials' },
    { num: '特1', name: '麻枝准生平特稿', sub: '人物特稿', href: 'maeda.html', active: pageType === 'maeda' },
    { num: '特2', name: '股神巴菲特传奇的一生', sub: '人物特稿', href: 'buffett.html', active: pageType === 'buffett' },
    { num: '特3', name: '如何搭建自己的 Agent 平台（上篇）', sub: '教程手册', href: 'tutorial-agent-platform.html', active: /tutorial-agent-platform/i.test(file) },
    { num: '特4', name: '六平台教程', sub: '教程手册', href: 'tutorial-six-platforms.html', active: /tutorial-six-platforms/i.test(file) },
    { num: '特5', name: 'Muse 实战教程', sub: '教程手册', href: 'tutorial-muse.html', active: /tutorial-muse/i.test(file) },
    { num: '特6', name: 'Google AI Pro 全家桶完全教程（六篇）', sub: '教程手册', href: 'tutorial-google.html', active: /tutorial-(?:google|antigravity)/i.test(file) },
    { num: '特7', name: 'Codex 实战教程', sub: '教程手册', href: 'tutorial-codex.html', active: /tutorial-codex/i.test(file) },
    { num: '特8', name: '京都动画特刊：从一道工序开始', sub: '事件深读', href: 'kyoani.html', active: pageType === 'kyoani' },
    { num: '特9', name: '会宁 5.8 级地震深度解读', sub: '事件深读', href: 'huining.html', active: pageType === 'huining' },
    { num: '特10', name: '英伟达三十八天风暴全记录', sub: '事件深读', href: 'nvidia.html', active: pageType === 'nvidia' },
    { num: '特11', name: '哈尔滨濒死猪肉产业链全记录', sub: '事件深读', href: 'harbin-pork.html', active: pageType === 'harbin-pork' },
    { num: '特12', name: 'skills.sh 投毒与 LeaderboardCoup 全记录', sub: '事件深读', href: 'skills-sh.html', active: pageType === 'skills-sh' },
    { num: '特13', name: 'DeClaude 风波全记录', sub: '事件深读', href: 'declaude.html', active: pageType === 'declaude' },
    { num: '特14', name: '谷歌黑五 AI Pro 清退全记录', sub: '事件深读', href: 'google-blackfriday.html', active: pageType === 'google-blackfriday' },
    { num: '特15', name: '马年将尽，羊年未到：赤马红羊', sub: '事件深读', href: 'horse-goat.html', active: pageType === 'horse-goat' },
    { num: '特16', name: '鸿茅药酒这八年', sub: '事件深读', href: 'hongmao.html', active: pageType === 'hongmao' },
    { num: '特17', name: '2026年终总结', sub: '年终总结', href: 'year2026.html', active: pageType === 'year2026' },
    { num: '档', name: '追番档案', sub: '统计与精选', href: 'anime-archive.html', active: pageType === 'anime' }
  ]));

  /* Zero-Backend Lightweight Sync Code (YM1-...) mirrored on standalone pages */
  (function () {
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
    function exportCode() {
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
      } catch (_) { return null; }
      return 'YM1-' + toB64Url(JSON.stringify(payload));
    }
    function importCode(raw) {
      var clean = String(raw || '').trim();
      if (clean.indexOf('YM1-') !== 0) { return { ok: false, msg: '格式不正确：应以 YM1- 开头。' }; }
      var data = null;
      try { data = JSON.parse(fromB64Url(clean.slice(4))); } catch (_) { data = null; }
      if (!data || typeof data !== 'object' || data.v !== 1) { return { ok: false, msg: '同步码解析失败。' }; }
      var writes = []; var applied = []; var skipped = []; if ('t' in data && data.t !== 'dark' && data.t !== 'light') skipped.push('主题无效'); if ('h' in data && ['鞍山','卡尔加里','沈阳','京都','海斯'].indexOf(data.h) < 0) skipped.push('常驻城市无效'); if ('c' in data && !(Array.isArray(data.c) && data.c.every(function (v) { return Number.isInteger(v) && v >= 0 && v < 198; }))) skipped.push('教程进度无效'); if ('p' in data) skipped.push('阅读位置（本页不支持，请在主站导入）');
      if (data.t === 'dark' || data.t === 'light') { writes.push(['briefing-theme', data.t]); applied.push(data.t === 'dark' ? '深色主题' : '浅色主题'); }
      if (['鞍山','卡尔加里','沈阳','京都','海斯'].indexOf(data.h) >= 0) { writes.push(['bosen-wx-home', data.h]); applied.push('常驻城市「' + data.h + '」'); }
      if (Array.isArray(data.c) && data.c.every(function (v) { return Number.isInteger(v) && v >= 0 && v < 198; })) { var tcMap = {}; for (var ci = 0; ci < data.c.length; ci++) { tcMap['tc-' + data.c[ci]] = true; } writes.push(['bosen-tut-check-v1', JSON.stringify(tcMap)]); applied.push('教程进度 ' + Object.keys(tcMap).length + ' 项'); }
      if (!writes.length) { return { ok: false, msg: '同步码中无可同步的有效项' + (skipped.length ? '（已跳过：' + skipped.join('、') + '）' : '') + '。' }; }
      var snapshot = [];
      try { for (var wi = 0; wi < writes.length; wi++) { snapshot.push(localStorage.getItem(writes[wi][0])); } } catch (_) { return { ok: false, msg: '同步码有效，但未能保存到本机（存储不可用）。' }; }
      try { for (var wj = 0; wj < writes.length; wj++) { localStorage.setItem(writes[wj][0], writes[wj][1]); } }
      catch (_) { var rbFail = false; for (var wk = writes.length - 1; wk >= 0; wk--) { try { if (snapshot[wk] === null) { localStorage.removeItem(writes[wk][0]); } else { localStorage.setItem(writes[wk][0], snapshot[wk]); } } catch (_) { rbFail = true; } } return { ok: false, msg: rbFail ? '保存失败，部分数据未能恢复。' : '保存失败，已恢复原数据。' }; }
      if (data.t === 'dark' || data.t === 'light') { manualTheme = null; applySavedTheme(); }
      return { ok: true, msg: '已同步：' + applied.join(' · ') + (skipped.length ? '；已跳过：' + skipped.join('、') : '') };
    }
    var grp = document.createElement('div');
    grp.className = 'ed-cat-group';
    var det = document.createElement('details');
    det.className = 'ed-sync-panel';
    var sum = document.createElement('summary');
    sum.textContent = '叁 · 跨设备轻量同步（零账号）';
    var body = document.createElement('div');
    body.className = 'ed-sync-body';
    body.innerHTML =
      '<p class="ed-sync-desc">纯本地编码，不上传服务器。同步深浅主题、常驻城市与教程进度。</p>' +
      '<div class="ed-sync-row"><button type="button" class="ed-sync-btn ed-sync-export">生成并复制同步码</button></div>' +
      '<input type="text" class="ed-sync-code-out" readonly aria-label="当前设备同步码" placeholder="点击生成 YM1-... 同步码" />' +
      '<div class="ed-sync-row"><input type="text" class="ed-sync-code-in" aria-label="粘贴同步码" placeholder="粘贴 YM1-... 同步码" /><button type="button" class="ed-sync-btn ed-sync-import">应用</button></div>' +
      '<div class="ed-sync-status" aria-live="polite"></div>';
    var outInp = body.querySelector('.ed-sync-code-out');
    var inInp = body.querySelector('.ed-sync-code-in');
    var statEl = body.querySelector('.ed-sync-status');
    body.querySelector('.ed-sync-export').addEventListener('click', function () {
      var code = exportCode();
      if (!code) { statEl.textContent = '读取本机数据失败，未生成同步码。'; statEl.className = 'ed-sync-status is-err'; return; }
      outInp.value = code;
      outInp.select();
      var done = function () { statEl.textContent = '已生成并复制同步码（' + code.length + ' 字符）'; statEl.className = 'ed-sync-status is-ok'; };
      var copyFail = function () { statEl.textContent = '已生成同步码，自动复制失败，请手动复制上方同步码。'; statEl.className = 'ed-sync-status is-err'; };
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(code).then(done, copyFail); } else { copyFail(); }
    });
    body.querySelector('.ed-sync-import').addEventListener('click', function () {
      var res = importCode(inInp.value); if (res.ok && window.__refreshTutChecks) { window.__refreshTutChecks(); }
      statEl.textContent = res.msg;
      statEl.className = 'ed-sync-status ' + (res.ok ? 'is-ok' : 'is-err');
    });
    det.appendChild(sum);
    det.appendChild(body);
    grp.appendChild(det);
    drawer.appendChild(grp);
  })();

  document.body.appendChild(scrim);
  document.body.appendChild(drawer);

  var savedBg = [];
  function isolateBg(on) {
    if (on) {
      if (savedBg.length) { return; }
      var kids = document.body.children;
      for (var i = 0; i < kids.length; i++) {
        var el = kids[i];
        if (!el || el === scrim || el === drawer) { continue; }
        savedBg.push({ el: el, hadAria: el.hasAttribute('aria-hidden'), ariaVal: el.getAttribute('aria-hidden'), inertVal: !!el.inert });
        el.setAttribute('aria-hidden', 'true');
        try { el.inert = true; } catch (_) {}
      }
    } else {
      for (var j = 0; j < savedBg.length; j++) {
        var r = savedBg[j];
        if (r.hadAria) { r.el.setAttribute('aria-hidden', r.ariaVal); } else { r.el.removeAttribute('aria-hidden'); }
        try { r.el.inert = r.inertVal; } catch (_) {}
      }
      savedBg = [];
    }
  }
  function closeDrawer(restoreFocus) {
    if (drawer.hidden) { return; }
    drawer.hidden = true;
    scrim.hidden = true;
    document.body.classList.remove('ed-mob-lock');
    isolateBg(false);
    catBtn.setAttribute('aria-expanded', 'false');
    if (restoreFocus && catBtn.focus) { catBtn.focus(); }
  }
  catBtn.addEventListener('click', function () {
    if (!drawer.hidden) { closeDrawer(true); return; }
    drawer.hidden = false;
    scrim.hidden = false;
    document.body.classList.add('ed-mob-lock');
    isolateBg(true);
    catBtn.setAttribute('aria-expanded', 'true');
    if (dClose.focus) { dClose.focus(); }
  });
  dClose.addEventListener('click', function () { closeDrawer(true); });
  scrim.addEventListener('click', function () { closeDrawer(true); });
  document.addEventListener('keydown', function (e) {
    if (drawer.hidden) { return; }
    if (e.key === 'Escape') { closeDrawer(true); return; }
    if (e.key === 'Tab') {
      var nodes = drawer.querySelectorAll('a[href], button:not([disabled]), summary');
      var vis = [];
      for (var i = 0; i < nodes.length; i++) {
        if (nodes[i].offsetParent !== null && !nodes[i].hidden && !nodes[i].inert) { vis.push(nodes[i]); }
      }
      if (!vis.length) { return; }
      if (e.shiftKey && document.activeElement === vis[0]) { e.preventDefault(); vis[vis.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === vis[vis.length - 1]) { e.preventDefault(); vis[0].focus(); }
    }
  });

  /* 4. Layer 2 Sticky Chapter Bar (<1280px) + Desktop Left Rail (>=1280px) */
  if (is404) { return; }
  var mainEl = document.querySelector('main');
  if (!mainEl) { return; }
  var rawTargets = mainEl.querySelectorAll('section.blk[id], section.special-col[aria-labelledby], section.filter-card[id], section.era-section[id], h2[id], h3[id^="nv-sec-"]');
  var headings = [];
  var seenIds = {};
  for (var h = 0; h < rawTargets.length; h++) {
    var node = rawTargets[h];
    var id = node.id || node.getAttribute('aria-labelledby') || '';
    if (!id || seenIds[id]) { continue; }
    var targetEl = document.getElementById(id) || node;
    var lblNode = node.matches && node.matches('section') ? (node.querySelector('h2, h3') || node) : node;
    var lbl = ((node.getAttribute && node.getAttribute('aria-label')) || lblNode.textContent || '').replace(/\s+/g, ' ').trim();
    if (!lbl || lbl.length > 48) { lbl = lbl.slice(0, 26) + (lbl.length > 26 ? '…' : ''); }
    if (!lbl) { continue; }
    seenIds[id] = true;
    var lb = node.getAttribute && node.getAttribute('aria-labelledby');
    if (lb) { seenIds[lb] = true; }
    headings.push({ id: id, label: lbl, el: targetEl });
  }
  if (headings.length < 2) { return; }

  var subbar = document.createElement('nav');
  subbar.className = 'ed-sp-subbar';
  subbar.setAttribute('aria-label', '本页章节目录');
  var scroller = document.createElement('div');
  scroller.className = 'ed-sp-subbar-scroll';

  var tocBtn = document.createElement('button');
  tocBtn.type = 'button';
  tocBtn.className = 'ed-sp-toc-btn';
  tocBtn.setAttribute('aria-expanded', 'false');
  tocBtn.setAttribute('aria-controls', 'ed-sp-toc-pop');
  tocBtn.textContent = '目录 ▾';

  var tocPop = document.createElement('div');
  tocPop.id = 'ed-sp-toc-pop';
  tocPop.className = 'ed-sp-toc-pop';
  tocPop.hidden = true;

  var rail = document.createElement('aside');
  rail.className = 'ed-sp-rail';
  rail.setAttribute('aria-label', '本页目录轨');
  var rTitle = document.createElement('div');
  rTitle.className = 'ed-sp-rail-title';
  rTitle.textContent = '本页目录 · ' + headings.length + ' 节';
  rail.appendChild(rTitle);

  var linkGroups = [];
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function makeNavLink(item, isShort) {
    var a = document.createElement('a');
    a.href = '#' + item.id;
    a.textContent = isShort && item.label.length > 10 ? item.label.slice(0, 10) + '…' : item.label;
    a.title = item.label;
    a.addEventListener('click', function (e) {
      e.preventDefault();
      var vm = /^tut-sec-([abc])/.exec(item.id);
      if (vm) {
        if (typeof window.__tutEnsureVersion === 'function') { window.__tutEnsureVersion(vm[1]); }
        else {
          var vbody = document.getElementById('tut-' + vm[1]);
          var vb = document.getElementById('tut-open-' + vm[1]);
          if (vb && vbody && vbody.hidden) { vb.click(); }
        }
      }
      var liveEl = document.getElementById(item.id) || item.el;
      if (!liveEl || !liveEl.isConnected) { return; }
      item.el = liveEl;
      var det = item.el.closest ? item.el.closest('details') : null;
      if (det) { det.open = true; }
      tocPop.hidden = true;
      tocBtn.setAttribute('aria-expanded', 'false');
      var topH = parseFloat(window.getComputedStyle(root).getPropertyValue('--tabs-h')) || 52;
      var subH = (subbar.offsetParent !== null ? subbar.offsetHeight : 0);
      var y = Math.max(0, Math.round(window.scrollY + item.el.getBoundingClientRect().top - (topH + subH + 14)));
      window.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' });
      if (window.history && window.history.replaceState) {
        try { window.history.replaceState(null, '', '#' + item.id); } catch (_) {}
      }
      if (!item.el.hasAttribute('tabindex')) { item.el.setAttribute('tabindex', '-1'); }
      try { item.el.focus({ preventScroll: true }); } catch (_) {}
      setActive(item.id);
    });
    return a;
  }

  for (var k = 0; k < headings.length; k++) {
    var a1 = makeNavLink(headings[k], true);
    var a2 = makeNavLink(headings[k], false);
    var a3 = makeNavLink(headings[k], false);
    scroller.appendChild(a1);
    tocPop.appendChild(a2);
    rail.appendChild(a3);
    linkGroups.push({ id: headings[k].id, el: headings[k].el, links: [a1, a2, a3] });
  }
  var railFoot = null;
  if (backCfg) {
    railFoot = document.createElement('div');
    railFoot.className = 'ed-sp-rail-foot';
    var railBack = document.createElement('a');
    railBack.className = 'ed-sp-rail-back';
    railBack.href = backCfg.href;
    railBack.insertAdjacentHTML('beforeend', ICON_BACK);
    var railBackTxt = document.createElement('span');
    railBackTxt.textContent = backCfg.full;
    railBack.appendChild(railBackTxt);
    railFoot.appendChild(railBack);
    rail.appendChild(railFoot);
  }

  subbar.appendChild(scroller);
  subbar.appendChild(tocBtn);
  mast.parentNode.insertBefore(subbar, mast.nextSibling);
  document.body.appendChild(tocPop);
  var railAnchor = (mainEl.closest && mainEl.closest('.feat-shell')) || mainEl;
  document.body.insertBefore(rail, railAnchor);
  document.body.classList.add('ed-sp-has-rail');

  // D037-108: dynamic pages (anime archive) re-render era
  // sections; rebuild directory links from live DOM on demand.
  window.__refreshStandaloneToc = function () {
    var fresh = [];
    var seen = {};
    var nodes = mainEl.querySelectorAll('section.blk[id], section.special-col[aria-labelledby], section.filter-card[id], section.era-section[id], h2[id], h3[id^="nv-sec-"]');
    for (var i = 0; i < nodes.length; i++) {
      var node = nodes[i];
      var id = node.id || node.getAttribute('aria-labelledby') || '';
      if (!id || seen[id]) { continue; }
      var lblNode = node.matches && node.matches('section') ? (node.querySelector('h2, h3') || node) : node;
      var lbl = ((node.getAttribute && node.getAttribute('aria-label')) || lblNode.textContent || '').replace(/\s+/g, ' ').trim();
      if (!lbl) { continue; }
      if (lbl.length > 48) { lbl = lbl.slice(0, 26) + '…'; }
      seen[id] = true;
      var lb = node.getAttribute && node.getAttribute('aria-labelledby');
      if (lb) { seen[lb] = true; }
      fresh.push({ id: id, label: lbl, el: document.getElementById(id) || node });
    }
    if (fresh.length < 2) { return; }
    scroller.textContent = '';
    tocPop.textContent = '';
    while (rail.children.length > 1) { rail.removeChild(rail.lastChild); }
    rTitle.textContent = '本页目录 · ' + fresh.length + ' 节';
    linkGroups = [];
    for (var k2 = 0; k2 < fresh.length; k2++) {
      var b1 = makeNavLink(fresh[k2], true);
      var b2 = makeNavLink(fresh[k2], false);
      var b3 = makeNavLink(fresh[k2], false);
      scroller.appendChild(b1);
      tocPop.appendChild(b2);
      rail.appendChild(b3);
      linkGroups.push({ id: fresh[k2].id, el: fresh[k2].el, links: [b1, b2, b3] });
    }
    if (railFoot) { rail.appendChild(railFoot); }
    if (typeof runSpy === 'function') { runSpy(); }
  };

  tocBtn.addEventListener('click', function () {
    var open = tocPop.hidden;
    tocPop.hidden = !open;
    tocBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) {
      var curLink = tocPop.querySelector('a.is-active') || tocPop.querySelector('a');
      if (curLink) { try { curLink.focus({ preventScroll: true }); } catch (_) {} }
    }
  });
  tocPop.addEventListener('focusout', function (e) {
    if (!e.relatedTarget || (!tocPop.contains(e.relatedTarget) && e.relatedTarget !== tocBtn)) {
      tocPop.hidden = true;
      tocBtn.setAttribute('aria-expanded', 'false');
    }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !tocPop.hidden) {
      tocPop.hidden = true;
      tocBtn.setAttribute('aria-expanded', 'false');
      try { tocBtn.focus({ preventScroll: true }); } catch (_) {}
    }
  });
  document.addEventListener('click', function (e) {
    if (!tocPop.hidden && !tocPop.contains(e.target) && e.target !== tocBtn) {
      tocPop.hidden = true;
      tocBtn.setAttribute('aria-expanded', 'false');
    }
  });

  function setActive(id) {
    for (var j = 0; j < linkGroups.length; j++) {
      var act = linkGroups[j].id === id;
      for (var m = 0; m < linkGroups[j].links.length; m++) {
        linkGroups[j].links[m].classList.toggle('is-active', act);
        if (act) { linkGroups[j].links[m].setAttribute('aria-current', 'location'); }
        else { linkGroups[j].links[m].removeAttribute('aria-current'); }
      }
    }
  }
  var spyQueued = false;
  function runSpy() {
    spyQueued = false;
    var topH = parseFloat(window.getComputedStyle(root).getPropertyValue('--tabs-h')) || 52;
    var subH = (subbar.offsetParent !== null ? subbar.offsetHeight : 0);
    var line = topH + subH + 28;
    var cur = -1;
    var lastVisible = -1;
    for (var i = 0; i < linkGroups.length; i++) {
      var r = linkGroups[i].el.getBoundingClientRect();
      if (!r.width && !r.height) { continue; }
      lastVisible = i;
      if (r.top <= line) { cur = i; }
    }
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
      cur = lastVisible;
    }
    for (var j = 0; j < linkGroups.length; j++) {
      var act = j === cur;
      for (var m = 0; m < linkGroups[j].links.length; m++) {
        var lnk = linkGroups[j].links[m];
        lnk.classList.toggle('is-active', act);
        if (act) { lnk.setAttribute('aria-current', 'location'); }
        else { lnk.removeAttribute('aria-current'); }
      }
    }
  }
  window.addEventListener('scroll', function () {
    if (!spyQueued) { spyQueued = true; window.requestAnimationFrame(runSpy); }
  }, { passive: true });
  window.addEventListener('resize', function () {
    if (window.innerWidth >= 1280 && !tocPop.hidden) {
      tocPop.hidden = true;
      tocBtn.setAttribute('aria-expanded', 'false');
    }
    if (!spyQueued) { spyQueued = true; window.requestAnimationFrame(runSpy); }
  }, { passive: true });
  if (window.MutationObserver) {
    new MutationObserver(function () {
      if (!spyQueued) { spyQueued = true; window.requestAnimationFrame(runSpy); }
    }).observe(mainEl, { attributes: true, attributeFilter: ['hidden'], subtree: true });
  }
  /* 5. MUJI 93-Point Genre-Specific Standalone Reader Upgrades */
  var spReadBar = document.createElement('div');
  spReadBar.className = 'ed-sp-readbar';
  spReadBar.setAttribute('aria-hidden', 'true');
  var spReadFill = document.createElement('i');
  spReadBar.appendChild(spReadFill);
  document.body.appendChild(spReadBar);

  /* Live reading % + estimated reading minutes in left rail & mobile subbar */
  var railMeta = document.createElement('div');
  railMeta.className = 'ed-sp-rail-meta';
  var chars = (mainEl.textContent || '').replace(/\s+/g, '').length;
  var mins = Math.max(1, Math.round(chars / 420));
  var pctSpan = document.createElement('span');
  pctSpan.className = 'ed-sp-rail-pct';
  pctSpan.textContent = '0%';
  var timeSpan = document.createElement('span');
  timeSpan.textContent = pageType === 'specials' ? ((document.getElementById('specials-total') || {}).textContent || ('共 ' + document.querySelectorAll('.special-col').length + ' 卷 · ' + document.querySelectorAll('.special-card').length + ' 篇')) : '约 ' + mins + ' 分钟';
  railMeta.appendChild(timeSpan);
  railMeta.appendChild(pctSpan);
  rail.insertBefore(railMeta, rTitle.nextSibling);


  function updateSpProgress() {
    var docH = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    var pct = Math.max(0, Math.min(100, Math.round((window.scrollY / docH) * 100)));
    spReadFill.style.width = pct + '%';
    pctSpan.textContent = pct + '%';
  }
  window.addEventListener('scroll', function () {
    window.requestAnimationFrame(updateSpProgress);
  }, { passive: true });
  updateSpProgress();

  /* Tutorial Handbook: one-click MUJI copy buttons on <pre> + CLI <code> & persistent .tut-check progress */
  if (pageType === 'tutorial') {
    function copyRawText(raw, btnEl, origLabel) {
      var done = function () {
        if (btnEl._copyTimer) { clearTimeout(btnEl._copyTimer); }
        btnEl.textContent = '已复制';
        btnEl.classList.add('is-copied');
        btnEl._copyTimer = window.setTimeout(function () {
          btnEl.textContent = origLabel;
          btnEl.classList.remove('is-copied');
        }, 1500);
      };
      var fail = function () {
        if (btnEl._copyTimer) { clearTimeout(btnEl._copyTimer); }
        btnEl.classList.remove('is-copied');
        btnEl.textContent = '复制失败，请手动复制';
        btnEl._copyTimer = window.setTimeout(function () { btnEl.textContent = origLabel; }, 2000);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(raw).then(done, fail);
      } else {
        fail();
      }
    }

    var pres = mainEl.querySelectorAll('pre');
    for (var pi = 0; pi < pres.length; pi++) {
      var pre = pres[pi];
      if (pre.querySelector('.ed-sp-copy-btn')) { continue; }
      pre.classList.add('ed-sp-pre-wrap');
      var cBtn = document.createElement('button');
      cBtn.type = 'button';
      cBtn.className = 'ed-sp-copy-btn';
      cBtn.textContent = '复制';
      cBtn.setAttribute('aria-label', '复制代码块内容');
      cBtn.addEventListener('click', (function (targetPre, btnEl) {
        return function () {
          var codeEl = targetPre.querySelector('code');
          var raw = (codeEl ? codeEl.textContent : targetPre.textContent || '').replace(/复制$|已复制$/, '').trim();
          copyRawText(raw, btnEl, '复制');
        };
      })(pre, cBtn));
      pre.appendChild(cBtn);
    }

    /* Standalone CLI command <code> snippets */
    var cliRe = /^(git |npm |npx |node |python3? |pip3? |curl |brew |cd |chmod |export |gh |sudo |winget |code |antigravity )/i;
    var codes = mainEl.querySelectorAll('code');
    for (var ci = 0; ci < codes.length; ci++) {
      var cd = codes[ci];
      if (cd.closest('pre') || cd.getAttribute('data-ed-copy') === '1') { continue; }
      var cTxt = (cd.textContent || '').trim();
      if (cTxt.length < 12 || !cliRe.test(cTxt)) { continue; }
      cd.setAttribute('data-ed-copy', '1');
      var icBtn = document.createElement('button');
      icBtn.type = 'button';
      icBtn.className = 'ed-sp-inline-copy';
      icBtn.textContent = '复制';
      icBtn.setAttribute('aria-label', '复制命令 ' + cTxt.slice(0, 24));
      icBtn.addEventListener('click', (function (rawCmd, bEl) {
        return function () { copyRawText(rawCmd, bEl, '复制'); };
      })(cTxt, icBtn));
      cd.parentNode.insertBefore(icBtn, cd.nextSibling);
    }

    /* Interactive persistent progress on existing label.tut-check checkboxes */
    var CHECK_KEY = 'bosen-tut-check-v1';
    var savedChecks = {};
    try { savedChecks = JSON.parse(localStorage.getItem(CHECK_KEY) || '{}') || {}; } catch (_) { savedChecks = {}; }
    var tutBodies = mainEl.querySelectorAll('.tut-body, .tut');
    var allChecks = mainEl.querySelectorAll('label.tut-check input[type="checkbox"]');
    if (allChecks.length && !mainEl.querySelector('.ed-tut-check-stat')) {
      var stat = document.createElement('div');
      stat.className = 'ed-tut-check-stat';
      stat.setAttribute('aria-live', 'polite');
      var anchorHost = mainEl.querySelector('.tut-versions') || tutBodies[0] || mainEl;
      if (anchorHost && anchorHost.parentNode) {
        anchorHost.parentNode.insertBefore(stat, anchorHost.nextSibling);
      }
      var updateStat = function () {
        var done = 0;
        for (var b = 0; b < allChecks.length; b++) { if (allChecks[b].checked) { done++; } }
        stat.textContent = '手册实操清单进度：已完成 ' + done + ' / ' + allChecks.length + ' 项' + (stat.dataset.saveFailed ? '（保存失败，进度尚未保存）' : '（自动本地保存）');
      };
      for (var cIdx = 0; cIdx < allChecks.length; cIdx++) {
        var cb = allChecks[cIdx];
        var lblEl = cb.closest('label.tut-check');
        var key = 'tc-' + cIdx;
        cb.classList.add('ed-tut-cb');
        if (savedChecks[key]) { cb.checked = true; }
        if (lblEl) { lblEl.classList.toggle('is-done', !!cb.checked); }
        cb.addEventListener('change', (function (itemKey, boxEl, rowEl) {
          return function () {
            try { savedChecks = JSON.parse(localStorage.getItem(CHECK_KEY) || '{}') || {}; } catch (_) { stat.dataset.saveFailed='1'; boxEl.checked = !boxEl.checked; if (rowEl) { rowEl.classList.toggle('is-done', !!boxEl.checked); } updateStat(); return; } savedChecks[itemKey] = !!boxEl.checked;
            if (rowEl) { rowEl.classList.toggle('is-done', !!boxEl.checked); }
            try { localStorage.setItem(CHECK_KEY, JSON.stringify(savedChecks)); stat.dataset.saveFailed=''; } catch (_) { stat.dataset.saveFailed='1'; boxEl.checked = !boxEl.checked; if (rowEl) { rowEl.classList.toggle('is-done', !!boxEl.checked); } }
            updateStat();
          };
        })(key, cb, lblEl));
      }
      updateStat();
      window.__refreshTutChecks = function () {
        var sc = {}; try { sc = JSON.parse(localStorage.getItem(CHECK_KEY) || '{}') || {}; savedChecks = sc; } catch (_) {}
        for (var ri = 0; ri < allChecks.length; ri++) { allChecks[ri].checked = !!sc['tc-' + ri]; var rl = allChecks[ri].closest('label.tut-check'); if (rl) { rl.classList.toggle('is-done', !!allChecks[ri].checked); } }
        updateStat();
      };
    }
  }

  /* Anime Archive: Compact / Detailed view density toggle */
  if (pageType === 'anime') {
    var filterRow = mainEl.querySelector('.filter-row');
    if (filterRow && !mainEl.querySelector('.view-switch') && !document.getElementById('ed-anime-density')) {
      var dBar = document.createElement('div');
      dBar.id = 'ed-anime-density';
      dBar.className = 'ed-sp-density-bar';
      dBar.setAttribute('role', 'group');
      dBar.setAttribute('aria-label', '列表密度切换');
      var bStd = document.createElement('button');
      bStd.type = 'button';
      bStd.className = 'ed-sp-dens-btn is-active';
      bStd.textContent = '详细卡片';
      bStd.setAttribute('aria-pressed', 'true');
      var bCmp = document.createElement('button');
      bCmp.type = 'button';
      bCmp.className = 'ed-sp-dens-btn';
      bCmp.textContent = '紧凑列表';
      bCmp.setAttribute('aria-pressed', 'false');
      var setCompact = function (on) {
        mainEl.classList.toggle('ed-anime-compact', on);
        bStd.classList.toggle('is-active', !on);
        bStd.setAttribute('aria-pressed', on ? 'false' : 'true');
        bCmp.classList.toggle('is-active', on);
        bCmp.setAttribute('aria-pressed', on ? 'true' : 'false');
      };
      bStd.addEventListener('click', function () { setCompact(false); });
      bCmp.addEventListener('click', function () { setCompact(true); });
      dBar.appendChild(bStd);
      dBar.appendChild(bCmp);
      filterRow.parentNode.insertBefore(dBar, filterRow);
    }
  }

  runSpy();
})();
