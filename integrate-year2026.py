import re, html, pathlib
ROOT = pathlib.Path(__file__).parent
md = pathlib.Path.home().joinpath('workspace/proactivity/2027-01-02-2026-year-review/全文-完整版.md').read_text(encoding='utf-8')
md = md.split('## 编辑注')[0].rstrip()
assert '编辑注' not in md
def inline(s):
    s = html.escape(s)
    s = re.sub(r'\[([^\]]+)\]\((https?://[^)\s]+)\)',
               r'<a href="\2" target="_blank" rel="noopener">\1</a>', s)
    s = re.sub(r'\*\*([^*]+)\*\*', r'<strong>\1</strong>', s)
    return s
lines = md.splitlines()
out, sec, i = [], 0, 0
title = lines[0][2:].strip()
while i < len(lines):
    ln = lines[i].strip()
    if not ln or ln.startswith('# ') or ln == '---':
        i += 1; continue
    if ln.startswith('### '):
        sec += 1
        out.append(f'<h3 class="yr-h3" id="year2026-{sec}">{html.escape(ln[4:].strip())}</h3>')
        i += 1; continue
    if ln.startswith('## '):
        sec += 1
        out.append(f'<h2 class="yr-h2" id="year2026-{sec}">{html.escape(ln[3:].strip())}</h2>')
        i += 1; continue
    if ln.startswith('|'):
        rows = []
        while i < len(lines) and lines[i].strip().startswith('|'):
            cells = [c.strip() for c in lines[i].strip().strip('|').split('|')]
            if not all(re.fullmatch(r'-+', c) for c in cells):
                rows.append(cells)
            i += 1
        t = ['<div style="overflow-x:auto"><table style="border-collapse:collapse;font-size:13.5px;line-height:1.7;min-width:640px">']
        for ri, r in enumerate(rows):
            tag = 'th' if ri == 0 else 'td'
            t.append('<tr>' + ''.join(f'<{tag} style="border:1px solid var(--line);padding:6px 8px;text-align:left;vertical-align:top">{inline(c)}</{tag}>' for c in r) + '</tr>')
        t.append('</table></div>')
        out.append('\n'.join(t)); continue
    if ln.startswith('- '):
        items = []
        while i < len(lines) and lines[i].strip().startswith('- '):
            items.append(f'<li>{inline(lines[i].strip()[2:])}</li>')
            i += 1
        out.append('<ul class="yr-list">\n' + '\n'.join(items) + '\n</ul>')
        continue
    out.append(f'<p class="brk-body">{inline(ln)}</p>')
    i += 1
body = '\n'.join(out)
visible = len(re.sub(r'<[^>]+>', '', body).replace('\n', ''))
links = body.count('<a href=')
print('headings', sec, 'visible', visible, 'links', links)

hg = (ROOT/'hongmao.html').read_text(encoding='utf-8')
head = hg.split('<main class="feat">')[0]
head = head.replace('2026-12-31T08:32:00+08:00', '2027-01-02T19:00:00+08:00')
head = head.replace('content="2026-12-31"', 'content="2027-01-02"').replace('hongmao.html', 'year2026.html')
head = re.sub(r'<title>.*?</title>', f'<title>{html.escape(title)}｜雨梦 · 朝间读物 特刊</title>', head)
head = re.sub(r'<meta name="description" content="[^"]*">',
  '<meta name="description" content="2026年国内国际全景年终总结：数据仪表、国内十大、国际十大、分类全景、五城回望、普通人账本、逝者纪念、年度关键词、全年时间线与2027年观察清单。每段标明信息来源，海外来源标注需翻墙。">', head)
style = ('<style>.yr-h2{font-size:24px;line-height:1.4;margin:36px 0 12px}'
         '.yr-h3{font-size:19.5px;line-height:1.45;margin:28px 0 10px}'
         '.yr-list{line-height:1.9;margin:14px 0;padding-left:22px}'
         '.yr-list li{margin:8px 0}'
         '.brk-item a{color:inherit;text-decoration:underline;text-underline-offset:3px}.brk-item th:first-child,.brk-item td:first-child{min-width:62px}</style>')
head = head.replace('</head>', style + '</head>')
article = (f'<main class="feat"><article class="brk-item" id="year2026-special">\n'
  f'<span class="brk-badge">特刊 · 年终总结</span>\n<h1 class="brk-title">{html.escape(title)}</h1>\n'
  f'<p class="brk-time">2027-01-02 · Lemon 撰写 · 约 {visible:,} 字 · {links} 个来源链接</p>\n{body}\n'
  f'<p class="colophon">雨梦 · 朝间读物 · 精选特刊<br>2026年终总结 · 2027-01-02</p>\n</article></main>')
tail = hg.split('</article></main>', 1)[1]
(ROOT/'year2026.html').write_text(head + article + tail, encoding='utf-8')

def patch(path, pairs):
    p = ROOT/path; s = p.read_text(encoding='utf-8'); orig = s
    for a, b in pairs:
        assert a in s, (path, a[:70])
        s = s.replace(a, b, 1) if path in ('specials.html',) and '共' in a else s.replace(a, b)
    if s != orig: p.write_text(s, encoding='utf-8')
    print('patched', path)

menu_item = '''                <a class="special-item" role="menuitem" href="year2026.html">
                  <span class="special-item-body">
                    <span class="special-tag">2026年终总结</span>
                    <span class="special-item-title">2026：向新向优与分裂的复苏——国内国际全景年终总结</span>
                    <span class="special-item-desc">数据仪表、国内十大、国际十大、分类全景、五城回望与2027年观察清单</span>
                  </span>
                  <span class="special-item-arrow" aria-hidden="true">→</span>
                </a>
'''
for f in ('specials.html', 'src/index.template.html'):
    patch(f, [('                <a class="special-item" role="menuitem" href="hongmao.html">',
               menu_item + '                <a class="special-item" role="menuitem" href="hongmao.html">'),
              ('<span>共 16 篇</span>', '<span>共 17 篇</span>')])

card = f'''            <a class="special-card" href="year2026.html">
              <span class="special-card-kicker">2027-01-02 首发 · 年终总结</span>
              <h3 class="special-card-title">{html.escape(title)}</h3>
              <p class="special-card-desc">数据仪表定量级，国内、国际各十大立主线，分类全景补边角，五城回望、普通人账本、逝者纪念、年度关键词与全年时间线，最后留一份2027年观察清单，每段标明来源</p>
              <div class="special-card-foot">
                <span>独立长文 · 约 {visible:,} 字 · 预计阅读约 {round(visible/500)} 分钟</span>
                <span class="special-card-cta">阅读全文 →</span>
              </div>
            </a>
'''
patch('specials.html', [('            <a class="special-card" href="hongmao.html">', card + '            <a class="special-card" href="hongmao.html">'),
                        ('<span class="special-col-count">共 9 篇</span>', '<span class="special-col-count">共 10 篇</span>'),
                        ('共 3 卷 · 15 篇', '共 3 卷 · 17 篇')])

patch('scripts/build.mjs', [
  ("'horse-goat.html', 'hongmao.html'].includes(href)", "'horse-goat.html', 'hongmao.html', 'year2026.html'].includes(href)"),
  ("'horse-goat.html', 'hongmao.html',\n", "'horse-goat.html', 'hongmao.html', 'year2026.html',\n"),
  ("{ file: 'hongmao.html', label: '特刊 · 鸿茅药酒', prefix: '鸿茅药酒特刊 谭秦东 跨省抓捕 ' },",
   "{ file: 'hongmao.html', label: '特刊 · 鸿茅药酒', prefix: '鸿茅药酒特刊 谭秦东 跨省抓捕 ' },\n    { file: 'year2026.html', label: '特刊 · 2026年终总结', prefix: '2026年终总结 国内十大 国际十大 向新向优 分裂的复苏 ' },"),
  ("'horse-goat.html','hongmao.html','specials.html','tutorial-antigravity.html'",
   "'horse-goat.html','hongmao.html','year2026.html','specials.html','tutorial-antigravity.html'"),
  ("'horse-goat.html','hongmao.html','specials.html',",
   "'horse-goat.html','hongmao.html','year2026.html','specials.html',"),
  ("['hongmao.html', pageDate('hongmao.html'), 'weekly', '0.7'],",
   "['hongmao.html', pageDate('hongmao.html'), 'weekly', '0.7'],\n    ['year2026.html', pageDate('year2026.html'), 'weekly', '0.7'],"),
  ("...(fs.existsSync(path.join(ROOT, 'hongmao.html')) ? ['hongmao.html'] : []),",
   "...(fs.existsSync(path.join(ROOT, 'hongmao.html')) ? ['hongmao.html'] : []),\n    ...(fs.existsSync(path.join(ROOT, 'year2026.html')) ? ['year2026.html'] : []),"),
])
p = ROOT/'scripts/site_quality.py'; s = p.read_text(encoding='utf-8')
s2 = s.replace("'hongmao.html',", "'hongmao.html', 'year2026.html',").replace("'hongmao.html')", "'hongmao.html', 'year2026.html')").replace("'hongmao.html'}", "'hongmao.html', 'year2026.html'}")
assert s2.count('year2026') >= 4, s2.count('year2026')
p.write_text(s2, encoding='utf-8'); print('patched site_quality year2026 x', s2.count('year2026'))

patch('assets/js/standalone-edition.js', [
  ("else if (/hongmao/i.test(file)) { pageType = 'hongmao'; pageLabel = '事件深读'; }",
   "else if (/hongmao/i.test(file)) { pageType = 'hongmao'; pageLabel = '事件深读'; }\n  else if (/year2026/i.test(file)) { pageType = 'year2026'; pageLabel = '年终总结'; }"),
  ("|| pageType === 'hongmao' || pageType === 'tutorial')", "|| pageType === 'hongmao' || pageType === 'year2026' || pageType === 'tutorial')"),
  ("{ num: '特16', name: '鸿茅药酒这八年', sub: '事件深读', href: 'hongmao.html', active: pageType === 'hongmao' },",
   "{ num: '特16', name: '鸿茅药酒这八年', sub: '事件深读', href: 'hongmao.html', active: pageType === 'hongmao' },\n    { num: '特17', name: '2026年终总结', sub: '年终总结', href: 'year2026.html', active: pageType === 'year2026' },"),
])
patch('assets/js/update-notice.js', [
  ("page === 'hongmao.html';", "page === 'hongmao.html' || page === 'year2026.html';"),
])
print('done visible', visible, 'links', links)
