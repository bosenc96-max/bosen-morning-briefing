      /* Category group dividers (additive): runs before the view-tab,
         section-nav and search scripts below, so those pick up the grouped
         structure. Each issue's sections are wrapped, in their existing
         order, into seven groups (24 from Nov 19, when Agent 每日一课
         joined 每日学习; earlier issues have 23). The nav is not touched: it keeps its 25
         per-section links and the section-nav scrollspy tracks the 25
         sections; the groups serve as page dividers and as the 目录
         panel's grouping only. No section, heading
         or line of briefing text is changed — sections are only moved into
         group wrappers. Groups are plain visual dividers: every section
         stays visible and the page reads as one continuous scroll. */
      (function () {
        /* CATS 分组键名表（包二补审补齐，2026-12-03；大森包二补审第 1、5 条要求）。
           033 期起 6 个合并栏沿用首栏 slug 作 section id（§3·4=headlines、§5·21=events、
           §9·10=astro、§15·16=quote、§18·19=ai、§22·24=song），首栏键均已在表中。
           数字键为防御性兜底：若合并栏 id 改用双号组合（如 d1203-3-4），keyOf 取末段
           数字，仍能落入正确分组、不成孤儿栏。旧期（001–032）一律用 slug id，数字键
           不影响旧期分组。§5·21 必须用 events 作 id（campus 在「每日学习」组，误用
           会错组），见 6-160。 */
        var CATS = [
          { name: '天气新闻', keys: ['weather', 'news'] },
          { name: '新闻速览', keys: ['headlines', 'highlights', 'events', '4', '21'], big: '新闻速览' },
          { name: '财经娱乐', keys: ['finance', 'sports', 'gossip'] },
          { name: '运势', keys: ['astro', 'tarot', 'history', '10'] },
          { name: '健康生活', keys: ['wellness', 'meal'] },
          { name: '每日学习', keys: ['english', 'quote', 'poem', 'reading', 'ai', 'agent', 'astronomy', 'campus', '16', '19'] },
          { name: '曲漫新番', keys: ['song', 'anime', 'flashnews', '24'] }
        ];
        function keyOf(sec) {
          var i = sec.id.lastIndexOf('-');
          return i === -1 ? sec.id : sec.id.slice(i + 1);
        }
        function prefixOf(sec) {
          var i = sec.id.lastIndexOf('-');
          return i === -1 ? sec.id : sec.id.slice(0, i);
        }
        var containers = [];
        var latest = document.getElementById('view-latest');
        if (latest) { containers.push(latest); }
        var panels = document.querySelectorAll('.issue-panel');
        for (var p = 0; p < panels.length; p++) { containers.push(panels[p]); }

        /* [95+ L2] 单面板分组：ensurePanel 水合新加载的期面板时复用同一逻辑。
           注意：groupPanel 在水合时调用，面板里的 section 尚未进 .cat-group，
           与首屏解析时状态一致。R2-O283: 水合降级重试（O231）会保留
           面板再调 hydrateIssue，data-hydrated 未置位，故入口自带幂等
           守卫——已有直属 .cat-group 直接返回，防嵌套分组与重复 id。 */
        function groupPanel(box) {
            for (var gi = 0; gi < box.children.length; gi++) {
              if (box.children[gi].classList && box.children[gi].classList.contains('cat-group')) { return; }
            }
            var sections = box.querySelectorAll('section.blk[id]');
            if (!sections.length) { return; }
            var byKey = {};
            for (var s = 0; s < sections.length; s++) { byKey[keyOf(sections[s])] = sections[s]; }
            var prefix = prefixOf(sections[0]);
            var parent = sections[0].parentNode;
            var marker = sections[0];
            var groups = [];
            var g, cat, group, head, body, name, range;
            /* Insert all group shells first (before the first section, in
               category order), then move the sections into them. */
            for (g = 0; g < CATS.length; g++) {
              cat = CATS[g];
              group = document.createElement('div');
              group.className = 'cat-group';
              group.id = prefix + '-cat-' + g;
              group.setAttribute('data-cat-name', cat.name);
              head = document.createElement('div');
              head.className = 'cat-head';
              name = document.createElement('span');
              name.className = 'cat-name';
              name.textContent = cat.name;
              range = document.createElement('span');
              range.className = 'cat-range';
              range.textContent = cat.range || '';
              head.appendChild(name);
              if (cat.range) { head.appendChild(range); }
              body = document.createElement('div');
              body.className = 'cat-body';
              body.id = prefix + '-cat-body-' + g;
              /* The 新闻速览 group carries the unnumbered .news-bigtitle
                 inside its body, so its .cat-head divider is omitted —
                 otherwise “新闻速览” would print twice in a row. The
                 group keeps its name via data-cat-name (read by the
                 目录 panel). Every other group keeps its .cat-head. */
              if (!cat.big) { group.appendChild(head); }
              group.appendChild(body);
              parent.insertBefore(group, marker);
              groups.push({ group: group, head: head, body: body, cat: cat });
            }
            for (g = 0; g < groups.length; g++) {
              if (groups[g].cat.big) {
                var bt = document.createElement('div');
                bt.className = 'news-bigtitle';
                bt.textContent = groups[g].cat.big;
                groups[g].body.appendChild(bt);
              }
              var keys = groups[g].cat.keys;
              for (var k = 0; k < keys.length; k++) {
                var sec = byKey[keys[k]];
                if (sec) { groups[g].body.appendChild(sec); }
              }
            }
            /* The issue's nav keeps its per-section links exactly as
               authored in the HTML; the groups are only visual dividers
               on the page and the grouping used by the 目录 panel. */
        }
        window.__groupPanel = groupPanel;
        for (var c = 0; c < containers.length; c++) {
          groupPanel(containers[c]);
        }

      })();
