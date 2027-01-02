import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from site_quality import (inspect, _x_entities, _id_attrs, _x_balanced,
                          _x_top_sections, _published_beijing_date,
                          _inline_script_external_refs, _ttl_bold_len)

VERSION = 'v6-a-test0001'
NOTICE_JS = "/* update notice whitelist: 'specials.html' 'buffett.html' 'nvidia.html' 'maeda.html' 'huining.html' 'kyoani.html' 'harbin-pork.html' 'skills-sh.html' 'declaude.html' 'google-blackfriday.html' 'horse-goat.html' 'hongmao.html' 'year2026.html' */\n"
NOTICE_STAMP = hashlib.sha256(NOTICE_JS.encode()).hexdigest()[:8]
SITE = 'https://bosenc96-max.github.io/bosen-morning-briefing/'
RSS = f'''<?xml version="1.0"?><rss version="2.0"><channel><title>T</title><link>{SITE}</link><description>D</description><lastBuildDate>Sun, 06 Dec 2026 21:00:00 +0800</lastBuildDate><item><title>Day</title><link>{SITE}#2026-12-06</link><guid isPermaLink="true">{SITE}#2026-12-06</guid><pubDate>Sun, 06 Dec 2026 11:00:00 +0800</pubDate></item></channel></rss>'''


def sitemap(entries):
    urls = ''.join(
        f'<url><loc>{loc}</loc>' + (f'<lastmod>{lm}</lastmod>' if lm else '') + '</url>'
        for loc, lm in entries)
    return ('<?xml version="1.0"?>'
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
            + urls + '</urlset>')


BASE = SITE.rstrip('/')  # R2-O253: seed uses the real site base
SITEMAP_ENTRIES = [
    # R2-O253: home + 5 standalone only (no hash entries).
    (BASE + '/', '2026-12-06'),
    (BASE + '/specials.html', '2026-12-04'),
    (BASE + '/buffett.html', '2026-12-02'),
    (BASE + '/nvidia.html', '2026-11-12'),
    (BASE + '/maeda.html', '2026-12-09'),
    (BASE + '/huining.html', '2026-12-16'),
    (BASE + '/kyoani.html', '2026-12-18'),
    (BASE + '/harbin-pork.html', '2026-12-21'),
    (BASE + '/skills-sh.html', '2026-12-22'),
    (BASE + '/declaude.html', '2026-12-22'),
    (BASE + '/google-blackfriday.html', '2026-12-22'),
    (BASE + '/horse-goat.html', '2026-12-30'),
    (BASE + '/hongmao.html', '2026-12-31'),
    (BASE + '/year2026.html', '2027-01-02'),
    (BASE + '/tutorial-antigravity.html', '2026-12-04'),
    (BASE + '/tutorial-codex.html', '2026-12-09'),
    (BASE + '/tutorial-google.html', '2026-12-10'),
    (BASE + '/tutorial-muse.html', '2026-12-15'),
    (BASE + '/tutorial-six-platforms.html', '2026-12-15'),
    (BASE + '/tutorial-agent-platform.html', '2026-12-15'),
    (BASE + '/anime-archive.html', '2026-12-05'),
]
STANDALONE = ['specials.html', 'buffett.html', 'nvidia.html',
              'maeda.html', 'huining.html', 'kyoani.html',
              'harbin-pork.html', 'skills-sh.html', 'declaude.html',
              'google-blackfriday.html', 'horse-goat.html', 'hongmao.html', 'year2026.html',
              'tutorial-antigravity.html', 'tutorial-codex.html',
              'tutorial-google.html', 'tutorial-muse.html',
              'tutorial-six-platforms.html',
              'tutorial-agent-platform.html', 'anime-archive.html']
REQUIRED_FILES = (['data/issues-manifest.json', 'data/search-index.json',
                   'data/collections.json', 'data/updates-manifest.json',
                   'data/rss-meta.json', 'data/sitemap-meta.json']
                  + STANDALONE + ['404.html'])


def page(title, body='', head=''):
    return (f'<html lang="zh"><head><meta charset="utf-8">'
            f'<meta name="viewport" content="width=device-width">'
            f'<title>{title}</title>{head}</head><body>{body}</body></html>')


class TestSiteQuality(unittest.TestCase):
    def seed(self, p):
        """A complete, self-consistent miniature site (constructed
        sample: version/anchor/report checks must pass on it as-is)."""
        index = page(
            'Test',
            '<h1>Test</h1><a href="#ok">go</a><section id="ok"></section>'
            '<section id="view-latest"></section><section id="view-anime"></section>'
            '<section id="view-breaking"></section>'
            '<a href="specials.html#list">specials</a>'
            f'<script src="assets/js/app.js"></script>'
            f'<script src="assets/js/search.js"></script>'
            f'<script src="assets/js/update-notice.js?v={NOTICE_STAMP}"></script>',
            head=f'<meta name="build-version" content="{VERSION}" />'
                 f'<link rel="canonical" href="{SITE}"><meta property="og:url" content="{SITE}">'
                 '<link rel="stylesheet" href="assets/css/main.css">')
        (p / 'index.html').write_text(index, encoding='utf-8')
        for name in STANDALONE:
            body = '<h1>x</h1><a href="#sec">s</a><section id="sec"></section>'
            if name == 'specials.html':
                # O206 seed: card special pages match the whitelist.
                # O225 seed: dropdown items/head count/column cards and
                # per-column counts all reconcile (10 total, 2 biography + 8 events).
                body += ('<div id="list"></div><span id="cat-biography"></span><span id="cat-events"></span>'
                         '<div class="special-dropdown-head">'
                         '<span>精选特刊</span><span>共 12 篇</span></div>'
                         '<a class="special-item" role="menuitem" '
                         'href="buffett.html">b</a>'
                         '<a class="special-item" role="menuitem" '
                         'href="maeda.html">m</a>'
                         '<a class="special-item" role="menuitem" '
                         'href="nvidia.html">n</a>'
                         '<a class="special-item" role="menuitem" '
                         'href="huining.html">h</a>'
                         '<a class="special-item" role="menuitem" '
                         'href="kyoani.html">k</a>'
                         '<a class="special-item" role="menuitem" '
                         'href="harbin-pork.html">p</a>'
                         '<a class="special-item" role="menuitem" '
                         'href="skills-sh.html">s</a>'
                         '<a class="special-item" role="menuitem" '
                         'href="declaude.html">d</a>'
                         '<a class="special-item" role="menuitem" '
                         'href="google-blackfriday.html">g</a>'
                         '<a class="special-item" role="menuitem" '
                         'href="horse-goat.html">hg</a>'
                         '<a class="special-item" role="menuitem" '
                         'href="hongmao.html">hm</a>'
                         '<a class="special-item" role="menuitem" '
                         'href="year2026.html">y</a>'
                         '<section class="special-col" aria-labelledby="cat-biography">'
                         '<span class="special-col-count">共 2 篇</span>'
                         '<a class="special-card" href="buffett.html">b</a>'
                         '<a class="special-card" href="maeda.html">m</a></section>'
                         '<section class="special-col" aria-labelledby="cat-events">'
                         '<span class="special-col-count">共 10 篇</span>'
                         '<a class="special-card" href="nvidia.html">n</a>'
                         '<a class="special-card" href="huining.html">h</a>'
                         '<a class="special-card" href="kyoani.html">k</a>'
                         '<a class="special-card" href="harbin-pork.html">p</a>'
                         '<a class="special-card" href="skills-sh.html">s</a>'
                         '<a class="special-card" href="declaude.html">d</a>'
                         '<a class="special-card" href="google-blackfriday.html">g</a>'
                         '<a class="special-card" href="horse-goat.html">hg</a>'
                         '<a class="special-card" href="hongmao.html">hm</a>'
                         '<a class="special-card" href="year2026.html">y</a></section>')
            if name == 'tutorial-antigravity.html':
                # R2-O292 seed: three version bodies whose h2/h3 all
                # carry frozen explicit ids.
                for ver in 'abc':
                    body += (f'<div id="tut-{ver}" class="tut-body" hidden>'
                             f'<h2 id="tut-sec-{ver}-0">T</h2>'
                             f'<h3 id="tut-sec-{ver}-0-0">S</h3></div>')
            if name == 'anime-archive.html':
                body += '<a href="index.html#anime">back</a>'  # dynamic route
            else:
                # R2-O214: carrier pages carry exactly one stamp.
                body += (f'<script src="assets/js/update-notice.js'
                         f'?v={NOTICE_STAMP}"></script>')
            (p / name).write_text(page(name, body, head=f'<link rel="canonical" href="{SITE}{name}"><meta property="og:url" content="{SITE}{name}">'), encoding='utf-8')
        # R2-O303 seed: shared anchor baseline matching the seeded
        # tutorial headings above.
        (p / 'tests' / 'fixtures').mkdir(parents=True, exist_ok=True)
        (p / 'tests' / 'fixtures' / 'tutorial-anchor-baseline.json'
         ).write_text(json.dumps(
             {f'tut-sec-{ver}-0': 'T' for ver in 'abc'} |
             {f'tut-sec-{ver}-0-0': 'S' for ver in 'abc'}),
             encoding='utf-8')
        (p / '404.html').write_text(page(
            '404', '<h1>404</h1><a href="/bosen-morning-briefing/">home</a>'
                   '<a href="/bosen-morning-briefing/#breaking">extras</a>'
                   '<img src="/bosen-morning-briefing/favicon-32.png">'),
            encoding='utf-8')
        (p / 'favicon-32.png').write_bytes(b'\x89PNG\r\n')
        (p / 'feed.xml').write_text(RSS, encoding='utf-8')
        (p / 'extra-feed.xml').write_text(RSS.replace('#2026-12-06', '#brk-some-extra'), encoding='utf-8')
        (p / 'specials-feed.xml').write_text(RSS.split('<item>')[0] + '</channel></rss>', encoding='utf-8')
        (p / 'sitemap.xml').write_text(sitemap(SITEMAP_ENTRIES), encoding='utf-8')
        (p / 'robots.txt').write_text(f'User-agent: *\nAllow: /\nSitemap: {SITE}sitemap.xml\n', encoding='utf-8')
        (p / 'assets' / 'js').mkdir(parents=True)
        (p / 'assets' / 'css').mkdir(parents=True)
        (p / 'assets' / 'js' / 'app.js').write_text(
            f'window.__APP_JS_VERSION__ = "{VERSION}";\n', encoding='utf-8')
        (p / 'assets' / 'js' / 'search.js').write_text(
            f'window.__SEARCH_JS_VERSION__ = "{VERSION}";\n', encoding='utf-8')
        (p / 'assets' / 'js' / 'update-notice.js').write_text(NOTICE_JS, encoding='utf-8')
        (p / 'assets' / 'css' / 'main.css').write_text('body{}\n', encoding='utf-8')
        (p / 'data' / 'issues').mkdir(parents=True)
        (p / 'data' / 'extras').mkdir(parents=True)
        (p / 'data' / 'issues' / '035.html').write_text(
            '<section id="d1205-weather"><h2>Weather</h2>sunny</section>',
            encoding='utf-8')
        (p / 'data' / 'issues' / '036.html').write_text(
            '<section id="d1206-weather"><h2>Weather</h2>sunny</section>'
            '<section class="blk" id="d1206-reading">'
            '<p class="ttl">Book</p></section>'
            '<details class="quickread"><ul><li>Day</li></ul></details>'
            # Machine-guard seed: latest-issue colophon, marker once.
            '<p class="colophon"><b>Test</b> | '
            '\u7b2c 036 \u671f</p>'
            '<p class="colophon">byline</p>',
            encoding='utf-8')
        # Machine-guard seed: checklist count contract 613/583/30.
        (p / 'briefing-memory').mkdir(parents=True, exist_ok=True)
        (p / 'briefing-memory' / 'checklist.md').write_text(
            '> \u73b0\u884c\u53e3\u5f84: 613 / 583 / 30\n'
            + ''.join(f'- [ ] item {i}\n' for i in range(613)),
            encoding='utf-8')
        (p / 'data' / 'extras' / 'breaking.html').write_text(
            '<article class="brk-item" id="brk-some-extra"></article>', encoding='utf-8')
        def frag_sha(rel):
            return hashlib.sha256((p / rel).read_bytes()).hexdigest()
        issue = lambda n, d: {
            'issueId': n, 'date': d, 'viewId': 'view-' + d,
            'title': 'Issue ' + n, 'cutoffLabel': '11:00',
            'sourcePath': f'data/issues/{n}.html',
            'sha256': frag_sha(f'data/issues/{n}.html'),
            'anchors': ['view-' + d, 'd' + d[5:7] + d[8:10] + '-weather']
                       + (['d1206-reading'] if n == '036' else []),
            'keys': ['weather'] + (['reading'] if n == '036' else [])}
        data = {
            'issues-manifest.json': {
                'buildVersion': VERSION, 'totalIssues': 2,
                'issues': [issue('035', '2026-12-05'),
                           issue('036', '2026-12-06')],
                'extras': [{'moduleId': 'breaking',
                            'sourcePath': 'data/extras/breaking.html',
                            'sha256': frag_sha('data/extras/breaking.html'),
                            'anchors': ['view-breaking', 'brk-some-extra']}]},
            'search-index.json': {
                'buildVersion': VERSION, 'totalEntries': 7,
                'entries': [
                    {'type': 'issue-section', 'issueId': '035',
                     'viewId': 'view-2026-12-05', 'anchorId': 'd1205-weather',
                     'title': 'Weather', 'text': 'Weather sunny',
                     'date': '2026-12-05'},
                    {'type': 'issue-section', 'issueId': '036',
                     'viewId': 'view-2026-12-06', 'anchorId': 'd1206-weather',
                     'title': 'Weather', 'text': 'Weather sunny',
                     'date': '2026-12-06'},
                    {'type': 'extra', 'moduleId': 'breaking',
                     'viewId': 'view-breaking', 'anchorId': 'view-breaking',
                     'title': 'breaking', 'text': 'extras', 'date': ''},
                    {'type': 'breaking', 'ds': '2026-12-06',
                     'date': '号外 · 12-06',
                     'anchorId': 'brk-some-extra',
                     'title': 'brk-some-extra', 'text': 'extra body'},
                    {'type': 'collection', 'group': 'reading',
                     'ds': '2026-12-06', 'date': '清赏雅集 · Read',
                     'anchorId': 'coll-reading-2026-12-06', 'title': 'Book',
                     'text': 'Book 2026年12月6日',
                     'moreBtnId': 'coll-more-reading'},
                    {'type': 'issue-section', 'issueId': '036',
                     'viewId': 'view-2026-12-06',
                     'anchorId': 'd1206-reading',
                     'title': 'Issue 036', 'text': 'Book',
                     'date': '2026-12-06'},
                    {'type': 'tutorial',
                     'moduleId': 'tutorial-google.html',
                     'date': '教程 · Google 全家桶', 'anchorId': 'sec',
                     'title': 'Tutorial', 'text': 'Tutorial body'}]},
            'collections.json': {
                'buildVersion': VERSION, 'totalIssues': 2, 'totalDates': 2,
                'latestDate': '2026-12-06',
                'dates': ['2026-12-05', '2026-12-06'],
                'lunarByDate': {},
                'files': {'2026-12-05': 'data/issues/035.html',
                          '2026-12-06': 'data/issues/036.html'},
                'byDate': {'2026-12-05': {},
                           '2026-12-06': {'quickread': [
                               {'t': 'Day', 'href': ''}]}},
                'groups': [{'key': 'reading', 'title': 'Read', 'note': '',
                            'total': 1,
                            'rows': [{'ds': '2026-12-06', 'title': 'Book',
                                      'sub': ''}]}],
                'anime': {'total': 0, 'rows': []},
                'agent': {'total': 0, 'rows': []},
                'weeks': {'total': 1, 'spans': [{
                    'mon': '2026-11-30', 'sun': '2026-12-06',
                    'label': '11 月 30 日 – 12 月 6 日',
                    'days': ['2026-12-05', '2026-12-06'],
                    'isLatest': True,
                    'keyItems': [{'t': 'Day', 'href': '',
                                  'ds': '2026-12-06'}]}]}},
            'updates-manifest.json': {
                'buildVersion': VERSION,
                'items': [{'id': 'brk-some-extra', 'type': 'extra', 'title': 'Extra',
                           'url': 'https://bosenc96-max.github.io/bosen-morning-briefing/#brk-some-extra',
                           'publishedAt': '2026-12-06T11:00:00+08:00',
                           'status': 'published'}]},
            'rss-meta.json': {
                'channel': {'title': 'T', 'link': BASE + '/',
                            'description': 'D'},
                'order': [], 'items': {}},
            'sitemap-meta.json': {
                'home': {'loc': BASE + '/', 'lastmod': '2026-12-06'},
                'urls': [{'loc': BASE + '/', 'lastmod': '2026-12-06'}]},
        }
        for name, payload in data.items():
            if name == 'search-index.json':
                # [2026-12-26 拆索引] seed as manifest + one shard.
                shard = {'buildVersion': VERSION, 'shard': 'all',
                         'totalEntries': len(payload['entries']),
                         'entries': [dict(e, _seq=i) for i, e in enumerate(payload['entries'])]}
                (p / 'data' / 'search').mkdir(exist_ok=True)
                shard_text = json.dumps(shard)
                (p / 'data' / 'search' / 'all.json').write_text(
                    shard_text, encoding='utf-8')
                payload = {'buildVersion': VERSION,
                           'totalEntries': len(payload['entries']),
                           'shards': [{'file': 'data/search/all.json',
                                       'totalEntries': len(payload['entries']),
                                       'bytes': len(shard_text.encode())}]}
            (p / 'data' / name).write_text(json.dumps(payload), encoding='utf-8')
        # R2-O190 authoritative business inputs in integrity coverage.
        (p / 'data' / 'rss-extras-meta.json').write_text(
            json.dumps({'items': {}}), encoding='utf-8')
        (p / 'build-meta').mkdir()
        (p / 'build-meta' / 'extract-manifest.json').write_text(
            json.dumps({'issues': []}), encoding='utf-8')
        # R2-O212: required static core seeded unconditionally.
        (p / 'src').mkdir()
        # O225 seed: template dropdown mirrors specials (10 items).
        (p / 'src' / 'index.template.html').write_text(
            '<html lang="zh"><body>'
            '<div class="special-dropdown-head">'
            '<span>精选特刊</span><span>共 12 篇</span></div>'
            '<a class="special-item" role="menuitem" '
            'href="buffett.html">b</a>'
            '<a class="special-item" role="menuitem" '
            'href="maeda.html">m</a>'
            '<a class="special-item" role="menuitem" '
            'href="nvidia.html">n</a>'
            '<a class="special-item" role="menuitem" '
            'href="huining.html">h</a>'
            '<a class="special-item" role="menuitem" '
            'href="kyoani.html">k</a>'
            '<a class="special-item" role="menuitem" '
            'href="harbin-pork.html">p</a>'
            '<a class="special-item" role="menuitem" '
            'href="skills-sh.html">s</a>'
            '<a class="special-item" role="menuitem" '
            'href="declaude.html">d</a>'
            '<a class="special-item" role="menuitem" '
            'href="google-blackfriday.html">g</a>'
            '<a class="special-item" role="menuitem" '
            'href="horse-goat.html">hg</a>'
            '<a class="special-item" role="menuitem" '
            'href="hongmao.html">hm</a>'
            '<a class="special-item" role="menuitem" '
            'href="year2026.html">y</a>'
            '</body></html>', encoding='utf-8')
        import struct as _struct
        for _icon, _sz in (('icon-192.png', 192), ('icon-512.png', 512),
                           ('icon-maskable-512.png', 512)):
            (p / _icon).write_bytes(b'\x89PNG\r\n\x1a\n' + b'\x00\x00\x00\rIHDR'
                                    + _struct.pack('>II', _sz, _sz) + b'\x08\x06\x00\x00\x00')
        (p / 'manifest.webmanifest').write_text(json.dumps({
            'name': 'T', 'start_url': '.', 'scope': '.',
            'icons': [{'src': 'icon-192.png', 'sizes': '192x192'},
                      {'src': 'icon-512.png', 'sizes': '512x512'},
                      {'src': 'icon-maskable-512.png', 'sizes': '512x512',
                       'purpose': 'maskable'}],
            'shortcuts': [{'name': 's', 'url': 'specials.html'}]}),
            encoding='utf-8')
        (p / 'assets' / 'css' / 'flcalc.css').write_text(
            '.x{}\n', encoding='utf-8')
        (p / 'assets' / 'js' / 'standalone-edition.js').write_text(
            '/*x*/\n', encoding='utf-8')
        (p / 'assets' / 'css' / 'standalone-edition.css').write_text(
            '.y{}\n', encoding='utf-8')
        (p / 'assets' / 'fonts').mkdir(parents=True, exist_ok=True)
        for font in ('yumeng-serif-400.woff2', 'yumeng-serif-700.woff2'):
            (p / 'assets' / 'fonts' / font).write_bytes(b'wOF2')
        (p / 'data' / 'anime-archive.json').write_text(
            json.dumps({'items': []}), encoding='utf-8')
        for icon in ('apple-touch-icon.png', 'moments-header.png'):
            (p / icon).write_bytes(b'\x89PNG\r\n')
        self.refresh_integrity(p)
        self.refresh_report(p)

    def refresh_integrity(self, p):
        """Write an integrity manifest covering the O105 core set
        with hashes of the current sample files."""
        coverage = (['index.html', '404.html', 'assets/js/app.js',
                     'assets/js/search.js', 'assets/js/update-notice.js',
                     'assets/css/main.css', 'data/issues/035.html',
                     'data/issues/036.html', 'data/extras/breaking.html',
                     # O105 residual static core present in the seed
                     'feed.xml', 'extra-feed.xml', 'specials-feed.xml', 'sitemap.xml', 'robots.txt',
                     'data/rss-extras-meta.json',
                     'build-meta/extract-manifest.json',
                     'favicon-32.png',
                     # R2-O212 required static core
                     'src/index.template.html', 'manifest.webmanifest',
                     'assets/css/flcalc.css', 'assets/js/standalone-edition.js', 'assets/css/standalone-edition.css', 'data/anime-archive.json',
                     'assets/fonts/yumeng-serif-400.woff2',
                     'assets/fonts/yumeng-serif-700.woff2',
                     'icon-192.png', 'icon-512.png',
                     'icon-maskable-512.png', 'apple-touch-icon.png',
                     'moments-header.png']
                    + STANDALONE
                    + ['data/' + n for n in (
                        'issues-manifest.json', 'search-index.json', 'search/all.json',
                        'collections.json', 'updates-manifest.json',
                        'rss-meta.json', 'sitemap-meta.json')])
        files = []
        for rel in coverage:
            blob = (p / rel).read_bytes()
            files.append({'path': rel, 'lines': None, 'bytes': len(blob),
                          'md5': hashlib.md5(blob).hexdigest(),
                          'sha256': hashlib.sha256(blob).hexdigest()})
        (p / 'build-meta' / 'integrity-manifest.json').write_text(
            json.dumps({'buildVersion': VERSION, 'files': files}),
            encoding='utf-8')

    def refresh_report(self, p):
        """Write a fresh quality-report.json describing the current
        sample, the way a site_quality.py run would (O021)."""
        _, _, stats = inspect(p)
        im = p / 'build-meta' / 'integrity-manifest.json'
        (p / 'quality-report.json').write_text(json.dumps({
            'result': 'pass', 'buildVersion': stats.get('buildVersion'),
            'generatedAt': '2026-12-06T00:00:00+00:00',
            'integrityManifestSha256': hashlib.sha256(
                im.read_bytes()).hexdigest() if im.is_file() else None,
            # R2-O215: checker self-fingerprint.
            'checkerSha256': hashlib.sha256(
                (Path(__file__).resolve().parents[1] / 'scripts'
                 / 'site_quality.py').read_bytes()).hexdigest(),
            'failures': [], 'warnings': [], 'stats': stats}), encoding='utf-8')

    def codes(self, errors):
        return [x['code'] for x in errors]

    def test_valid_structure(self):
        with TemporaryDirectory() as d:
            p = Path(d)
            self.seed(p)
            errors, warnings, _ = inspect(p)
            self.assertEqual(errors, [])
            self.assertEqual(warnings, [])

    def test_o292_tutorial_heading_ids(self):
        # R2-O292: missing/duplicate explicit heading ids and a
        # missing version body all hard-fail as tutorial_heading_id;
        # the seeded frozen ids pass.
        cases = {
            'heading id removed': ('<h3 id="tut-sec-a-0-0">', '<h3>'),
            'heading id blank': ('<h3 id="tut-sec-a-0-0">', '<h3 id=" ">'),
            'heading id duplicated': ('<h3 id="tut-sec-b-0-0">',
                                      '<h3 id="tut-sec-a-0-0">'),
            'version body missing': ('<div id="tut-c"', '<div id="tut-x"'),
            # R2-O303: retitling a baseline heading must fail.
            'heading retitled': ('<h3 id="tut-sec-a-0-0">S</h3>',
                                 '<h3 id="tut-sec-a-0-0">Renamed</h3>'),
        }
        for label, (old, new) in cases.items():
            with self.subTest(case=label), TemporaryDirectory() as d:
                p = Path(d)
                self.seed(p)
                f = p / 'tutorial-antigravity.html'
                text = f.read_text(encoding='utf-8')
                self.assertIn(old, text, label)
                f.write_text(text.replace(old, new, 1), encoding='utf-8')
                errors, _, _ = inspect(p)
                self.assertIn('tutorial_heading_id', self.codes(errors), label)
        # True id swap (no duplicates): a-0 <-> a-0-0 titles exchange.
        with TemporaryDirectory() as d:
            p = Path(d)
            self.seed(p)
            f = p / 'tutorial-antigravity.html'
            text = f.read_text(encoding='utf-8')
            text = text.replace('<h2 id="tut-sec-a-0">T</h2>',
                                '<h2 id="tut-sec-a-0-0">T</h2>')
            text = text.replace('<h3 id="tut-sec-a-0-0">S</h3>',
                                '<h3 id="tut-sec-a-0">S</h3>')
            f.write_text(text, encoding='utf-8')
            errors, _, _ = inspect(p)
            self.assertIn('tutorial_heading_id', self.codes(errors),
                          'true id swap')
        # Baseline file deleted: gate must fail, not skip.
        with TemporaryDirectory() as d:
            p = Path(d)
            self.seed(p)
            (p / 'tests' / 'fixtures'
             / 'tutorial-anchor-baseline.json').unlink()
            errors, _, _ = inspect(p)
            self.assertIn('tutorial_heading_id', self.codes(errors),
                          'baseline missing')
        with TemporaryDirectory() as d:
            p = Path(d)
            self.seed(p)
            errors, _, stats = inspect(p)
            self.assertNotIn('tutorial_heading_id', self.codes(errors))
            self.assertEqual(stats['tutorial_headings_checked'], 6)
            self.assertEqual(stats['tutorial_anchor_baseline_checked'], 6)


    def test_ttl_whole_paragraph_bold_fails(self):
        # .ttl holds only the title (<=52 direct bold chars); metadata
        # in ttl-meta and body in ttl-body do not count. A whole
        # paragraph stuffed into .ttl hard-fails.
        self.assertEqual(
            _ttl_bold_len('《书名》<span class="ttl-meta">——作者。</span>'), 4)
        self.assertGreater(_ttl_bold_len('整段正文塞进标题类' * 10), 52)
        with TemporaryDirectory() as d:
            p = Path(d)
            self.seed(p)
            f = p / 'data' / 'issues' / '036.html'
            text = f.read_text(encoding='utf-8')
            f.write_text(
                text + '<section id="d1206-song"><p class="ttl">'
                + '整段正文塞进标题类全加粗' * 8
                + '</p></section>', encoding='utf-8')
            errors, _, stats = inspect(p)
            self.assertIn('ttl_whole_paragraph_bold', self.codes(errors))
            self.assertGreater(stats['ttl_bold_max'], 52)
        with TemporaryDirectory() as d:
            p = Path(d)
            self.seed(p)
            f = p / 'data' / 'issues' / '036.html'
            text = f.read_text(encoding='utf-8')
            f.write_text(
                text + '<section id="d1206-song"><p class="ttl">《歌名》'
                '<span class="ttl-meta">——歌手（发行信息）。</span></p>'
                '<p class="ttl-body">正文解读，不加粗。</p></section>',
                encoding='utf-8')
            errors, _, _ = inspect(p)
            self.assertNotIn('ttl_whole_paragraph_bold', self.codes(errors))

    def test_wx_cond_whole_paragraph_bold_fails(self):
        # wx-cond is the bold front line (<=120 chars, complete first
        # sentence with source + tonight); overflow in .wx-detail.
        with TemporaryDirectory() as d:
            p = Path(d)
            self.seed(p)
            f = p / 'data' / 'issues' / '036.html'
            text = f.read_text(encoding='utf-8')
            f.write_text(
                text + '<article class="wx"><p class="wx-cond">'
                + '整段天气详情塞进加粗条件行' * 10
                + '</p></article>', encoding='utf-8')
            errors, _, stats = inspect(p)
            self.assertIn('wx_cond_whole_paragraph_bold', self.codes(errors))
            self.assertGreater(stats['wx_cond_max'], 120)
        with TemporaryDirectory() as d:
            p = Path(d)
            self.seed(p)
            f = p / 'data' / 'issues' / '036.html'
            text = f.read_text(encoding='utf-8')
            f.write_text(
                text + '<article class="wx"><p class="wx-cond">晴，最高约 5℃</p>'
                '<p class="wx-detail">' + '普通字重详情' * 30
                + '</p></article>', encoding='utf-8')
            errors, _, _ = inspect(p)
            self.assertNotIn('wx_cond_whole_paragraph_bold', self.codes(errors))
        with TemporaryDirectory() as d:
            p = Path(d)
            self.seed(p)
            f = p / 'data' / 'issues' / '036.html'
            text = f.read_text(encoding='utf-8')
            # empty-shell front line + detail: front incomplete
            f.write_text(
                text + '<article class="wx"><p class="wx-cond">晴</p>'
                '<p class="wx-detail">今夜约 -3℃（中央气象台）</p>'
                '</article>', encoding='utf-8')
            errors, _, stats = inspect(p)
            self.assertIn('wx_cond_front_incomplete', self.codes(errors))
            self.assertGreaterEqual(stats['wx_cond_front_violations'], 1)

    def test_duplicate_ids_fail(self):
        with TemporaryDirectory() as d:
            p = Path(d)
            self.seed(p)
            (p / 'specials.html').write_text(
                page('S', '<div id="x"></div><div id="x"></div>'), encoding='utf-8')
            errors, _, _ = inspect(p)
            self.assertIn('duplicate_ids', self.codes(errors))

    def test_issue_fragment_duplicate_id_and_missing_resource_fail(self):
        # O-939: data/issues + data/extras fragments are checked, with
        # resource refs resolved against the site root.
        with TemporaryDirectory() as d:
            p = Path(d)
            self.seed(p)
            (p / 'data' / 'issues').mkdir(exist_ok=True)
            (p / 'data' / 'issues' / '001.html').write_text(
                '<section id="x"></section><section id="x"></section>'
                '<img src="images/gone.png">', encoding='utf-8')
            errors, _, stats = inspect(p)
            self.assertEqual(stats['fragment_files_checked'], 4)  # seed 3 + 001
            self.assertIn('duplicate_ids', self.codes(errors))
            self.assertIn('missing_resources', self.codes(errors))

    def test_unresolved_fragment_warns(self):
        with TemporaryDirectory() as d:
            p = Path(d)
            self.seed(p)
            text = (p / 'index.html').read_text(encoding='utf-8')
            (p / 'index.html').write_text(
                text.replace('</body>', '<a href="#absent">go</a></body>'),
                encoding='utf-8')
            _, warnings, _ = inspect(p)
            self.assertIn('missing_internal_fragments',
                          [x['code'] for x in warnings])

    # ---- O024: required-file set existence ----
    def test_each_required_file_removal_fails(self):
        for rel in REQUIRED_FILES:
            with self.subTest(rel=rel), TemporaryDirectory() as d:
                p = Path(d)
                self.seed(p)
                (p / rel).unlink()
                errors, _, _ = inspect(p)
                self.assertIn('missing_required_file', self.codes(errors),
                              f'removing {rel} must fail')

    # ---- O025: buildVersion cross-check ----
    def test_version_mismatch_each_source_fails(self):
        def break_json(rel):
            def mutate(p):
                f = p / rel
                data = json.loads(f.read_text(encoding='utf-8'))
                data['buildVersion'] = 'v6-a-00000000'
                f.write_text(json.dumps(data), encoding='utf-8')
            return mutate

        def break_js(rel, var):
            def mutate(p):
                (p / rel).write_text(
                    f'window.{var} = "v6-a-00000000";\n', encoding='utf-8')
            return mutate

        cases = {
            'app.js': break_js('assets/js/app.js', '__APP_JS_VERSION__'),
            'search.js': break_js('assets/js/search.js', '__SEARCH_JS_VERSION__'),
            'collections': break_json('data/collections.json'),
            'issues-manifest': break_json('data/issues-manifest.json'),
            'search-index': break_json('data/search-index.json'),
            'updates-manifest': break_json('data/updates-manifest.json'),
            'integrity': break_json('build-meta/integrity-manifest.json'),
        }
        for label, mutate in cases.items():
            with self.subTest(source=label), TemporaryDirectory() as d:
                p = Path(d)
                self.seed(p)
                mutate(p)
                errors, _, _ = inspect(p)
                self.assertIn('version_mismatch', self.codes(errors),
                              f'wrong buildVersion in {label} must fail')

    def test_missing_index_build_version_meta_fails(self):
        with TemporaryDirectory() as d:
            p = Path(d)
            self.seed(p)
            text = (p / 'index.html').read_text(encoding='utf-8')
            (p / 'index.html').write_text(
                text.replace(f'<meta name="build-version" content="{VERSION}" />', ''),
                encoding='utf-8')
            errors, _, _ = inspect(p)
            self.assertIn('missing_build_version', self.codes(errors))

    def test_update_notice_stamp_recomputed(self):
        with TemporaryDirectory() as d:
            p = Path(d)
            self.seed(p)
            # Source changed after stamping: stamp no longer matches hash.
            (p / 'assets' / 'js' / 'update-notice.js').write_text(
                NOTICE_JS + '// changed\n', encoding='utf-8')
            errors, _, _ = inspect(p)
            self.assertIn('update_notice_stamp_mismatch', self.codes(errors))
        with TemporaryDirectory() as d:
            p = Path(d)
            self.seed(p)
            # Wrong stamp on a standalone page also fails.
            text = (p / 'buffett.html').read_text(encoding='utf-8')
            (p / 'buffett.html').write_text(text.replace(
                '</body>',
                '<script src="assets/js/update-notice.js?v=deadbeef"></script></body>'),
                encoding='utf-8')
            errors, _, _ = inspect(p)
            self.assertIn('update_notice_stamp_mismatch', self.codes(errors))

    # ---- O026: standalone/fragment/cross-page anchors ----
    def test_broken_anchors_fail(self):
        cases = {}

        def standalone(p):
            text = (p / 'tutorial-antigravity.html').read_text(encoding='utf-8')
            (p / 'tutorial-antigravity.html').write_text(text.replace(
                '</body>', '<a href="#no-such-anchor">x</a></body>'), encoding='utf-8')
        cases['standalone pure anchor'] = standalone

        def fragment(p):
            (p / 'data' / 'issues').mkdir(exist_ok=True)
            (p / 'data' / 'issues' / '001.html').write_text(
                '<section id="d1206-weather"></section>'
                '<a href="#no-such-anchor">x</a>', encoding='utf-8')
        cases['fragment pure anchor'] = fragment

        def cross_page(p):
            text = (p / 'index.html').read_text(encoding='utf-8')
            (p / 'index.html').write_text(text.replace(
                '</body>', '<a href="specials.html#no-such-anchor">x</a></body>'),
                encoding='utf-8')
        cases['cross-page anchor'] = cross_page

        def cross_index_static(p):
            text = (p / 'buffett.html').read_text(encoding='utf-8')
            (p / 'buffett.html').write_text(text.replace(
                '</body>', '<a href="index.html#no-such-anchor">x</a></body>'),
                encoding='utf-8')
        cases['cross-page index static anchor'] = cross_index_static

        for label, mutate in cases.items():
            with self.subTest(case=label), TemporaryDirectory() as d:
                p = Path(d)
                self.seed(p)
                mutate(p)
                errors, _, _ = inspect(p)
                self.assertIn('broken_anchors', self.codes(errors),
                              f'{label} must fail')

    def test_dynamic_routes_and_fragment_index_ids_pass(self):
        with TemporaryDirectory() as d:
            p = Path(d)
            self.seed(p)
            frag = p / 'data' / 'issues' / '036.html'
            frag.write_text(
                frag.read_text(encoding='utf-8')
                + '<a href="#2026-12-05">issue</a>'
                '<a href="#brk-some-extra">extra</a>'
                '<a href="#d1206-weather">section</a>'
                '<a href="#view-latest">view</a>'
                '<a href="#ok">index id</a>', encoding='utf-8')
            # R2-O189: a legitimately edited fragment must carry its
            # new sha256 in issues-manifest, as the build would emit.
            mf = p / 'data' / 'issues-manifest.json'
            mdata = json.loads(mf.read_text(encoding='utf-8'))
            mdata['issues'][1]['sha256'] = hashlib.sha256(
                frag.read_bytes()).hexdigest()
            mf.write_text(json.dumps(mdata), encoding='utf-8')
            text = (p / 'nvidia.html').read_text(encoding='utf-8')
            (p / 'nvidia.html').write_text(text.replace(
                '</body>',
                '<a href="index.html#2026-12-06">issue</a>'
                '<a href="index.html#anime">anime</a></body>'), encoding='utf-8')
            self.refresh_integrity(p)
            self.refresh_report(p)
            errors, warnings, _ = inspect(p)
            self.assertEqual(errors, [])
            self.assertEqual(warnings, [])

    # ---- O027: resource validity ----
    def test_invalid_resources_fail(self):
        def zero_byte(p):
            (p / 'assets' / 'js' / 'app.js').write_bytes(b'')
        def zero_css(p):
            (p / 'assets' / 'css' / 'main.css').write_bytes(b'')
        def directory_as_image(p):
            text = (p / 'index.html').read_text(encoding='utf-8')
            (p / 'index.html').write_text(text.replace(
                '</body>', '<img src="images"></body>'), encoding='utf-8')
            (p / 'images').mkdir()
        for label, mutate in {'zero-byte app.js': zero_byte,
                              'zero-byte main.css': zero_css,
                              'directory as image': directory_as_image}.items():
            with self.subTest(case=label), TemporaryDirectory() as d:
                p = Path(d)
                self.seed(p)
                mutate(p)
                errors, _, _ = inspect(p)
                self.assertIn('invalid_resources', self.codes(errors),
                              f'{label} must fail')

    # ---- Sitemap lastmod legality ----
    def test_sitemap_lastmod_legality(self):
        def with_entries(entries):
            def mutate(p):
                (p / 'sitemap.xml').write_text(sitemap(entries), encoding='utf-8')
            return mutate

        bad = {
            'not a date': [(BASE + '/', 'not-a-date')],
            'impossible date': [(BASE + '/', '2026-13-40')],
            'slash format': [(BASE + '/', '2026/12/06')],
            'datetime suffix': [(BASE + '/', '2026-12-06T00:00:00+08:00')],
        }
        for label, entries in bad.items():
            with self.subTest(case=label), TemporaryDirectory() as d:
                p = Path(d)
                self.seed(p)
                with_entries(entries + SITEMAP_ENTRIES[1:])(p)
                errors, _, _ = inspect(p)
                self.assertIn('sitemap_bad_lastmod', self.codes(errors), label)
        with TemporaryDirectory() as d:
            p = Path(d)
            self.seed(p)
            entries = [(loc, None if loc.endswith('/buffett.html') else lm)
                       for loc, lm in SITEMAP_ENTRIES]
            with_entries(entries)(p)
            errors, _, _ = inspect(p)
            self.assertIn('sitemap_missing_lastmod', self.codes(errors))
        with TemporaryDirectory() as d:
            p = Path(d)
            self.seed(p)
            entries = SITEMAP_ENTRIES + [(BASE + '/#2026-12-06',
                                           '2026-12-01')]
            with_entries(entries)(p)
            errors, _, _ = inspect(p)
            self.assertIn('sitemap_lastmod_before_issue', self.codes(errors))
        with TemporaryDirectory() as d:
            p = Path(d)
            self.seed(p)
            entries = [(loc, '2026-12-01' if loc == BASE + '/' else lm)
                       for loc, lm in SITEMAP_ENTRIES]
            with_entries(entries)(p)
            errors, _, _ = inspect(p)
            self.assertIn('sitemap_home_lastmod_stale', self.codes(errors))
        with TemporaryDirectory() as d:
            # Future lastmod warns only (UTC CI vs Beijing issue date).
            p = Path(d)
            self.seed(p)
            entries = [(loc, '2999-01-01' if loc.endswith('/buffett.html') else lm)
                       for loc, lm in SITEMAP_ENTRIES]
            with_entries(entries)(p)
            errors, warnings, _ = inspect(p)
            self.assertNotIn('sitemap_bad_lastmod', self.codes(errors))
            self.assertIn('sitemap_future_lastmod',
                          [x['code'] for x in warnings])

    # ---- O021: quality report freshness ----
    def test_stale_quality_report_fails(self):
        with TemporaryDirectory() as d:
            p = Path(d)
            self.seed(p)
            report = json.loads((p / 'quality-report.json').read_text(encoding='utf-8'))
            report['stats']['html_size_bytes'] += 1
            (p / 'quality-report.json').write_text(json.dumps(report), encoding='utf-8')
            errors, _, _ = inspect(p)
            self.assertIn('stale_quality_report', self.codes(errors))
        with TemporaryDirectory() as d:
            # Old-format report: no buildVersion/generatedAt.
            p = Path(d)
            self.seed(p)
            _, _, stats = inspect(p)
            (p / 'quality-report.json').write_text(json.dumps(
                {'result': 'pass', 'failures': [], 'warnings': [],
                 'stats': stats}), encoding='utf-8')
            errors, _, _ = inspect(p)
            self.assertIn('stale_quality_report', self.codes(errors))
        with TemporaryDirectory() as d:
            p = Path(d)
            self.seed(p)
            (p / 'quality-report.json').unlink()
            errors, _, _ = inspect(p)
            self.assertIn('missing_quality_report', self.codes(errors))

    def test_main_writes_anchored_report_and_exit_code(self):
        # O-624 residual: report state + exit code under --strict.
        script = Path(__file__).resolve().parents[1] / 'scripts' / 'site_quality.py'
        with TemporaryDirectory() as d:
            p = Path(d)
            self.seed(p)
            run = subprocess.run(
                [sys.executable, str(script), '--root', str(p),
                 '--report', str(p / 'quality-report.json'), '--write-report', '--strict'],
                capture_output=True, text=True)
            self.assertEqual(run.returncode, 0, run.stdout + run.stderr)
            report = json.loads((p / 'quality-report.json').read_text(encoding='utf-8'))
            self.assertEqual(report['result'], 'pass')
            self.assertEqual(report['buildVersion'], VERSION)
            self.assertTrue(report['generatedAt'])
            # R2-O192: report binds the integrity-manifest bytes.
            self.assertEqual(
                report['integrityManifestSha256'],
                hashlib.sha256((p / 'build-meta'
                                / 'integrity-manifest.json')
                               .read_bytes()).hexdigest())
            # Break a required file: exit code must go non-zero.
            (p / 'data' / 'search-index.json').unlink()
            run = subprocess.run(
                [sys.executable, str(script), '--root', str(p),
                 '--report', str(p / 'quality-report.json'), '--write-report', '--strict'],
                capture_output=True, text=True)
            self.assertNotEqual(run.returncode, 0)
            report = json.loads((p / 'quality-report.json').read_text(encoding='utf-8'))
            self.assertEqual(report['result'], 'fail')
            self.assertIn('missing_required_file', self.codes(report['failures']))

    def test_warnings_only_strict_exit_code(self):
        # R2-O187: the only-warning counterexample that separates
        # strict from normal mode (O182). Removing lang yields
        # failures == [] and warnings == ['missing_lang'] once the
        # integrity hashes and committed report are refreshed.
        script = Path(__file__).resolve().parents[1] / 'scripts' / 'site_quality.py'
        with TemporaryDirectory() as d:
            p = Path(d)
            self.seed(p)
            index = p / 'index.html'
            index.write_text(
                index.read_text(encoding='utf-8').replace(
                    '<html lang="zh">', '<html>'),
                encoding='utf-8')
            self.refresh_integrity(p)
            self.refresh_report(p)
            base = [sys.executable, str(script), '--root', str(p),
                    '--report', str(p / 'quality-report.json'),
                    '--verify-report']
            run = subprocess.run(base, capture_output=True, text=True)
            self.assertEqual(run.returncode, 0, run.stdout + run.stderr)
            payload = json.loads(run.stdout)
            self.assertEqual(payload['result'], 'pass_with_warnings')
            self.assertEqual(payload['failures'], [])
            self.assertEqual(self.codes(payload['warnings']),
                             ['missing_lang'])
            run = subprocess.run(base + ['--strict'],
                                 capture_output=True, text=True)
            self.assertEqual(run.returncode, 1, run.stdout + run.stderr)
            payload = json.loads(run.stdout)
            self.assertEqual(payload['result'], 'fail')
            self.assertEqual(payload['failures'], [])
            self.assertEqual(self.codes(payload['warnings']),
                             ['missing_lang'])

    def test_generated_at_must_be_iso8601_with_timezone(self):
        # R2-O188: non-empty is not enough.
        for bad in (12345, 'not-a-date', '2026-13-45T99:99:99',
                    '2026-12-06T00:00:00'):
            with TemporaryDirectory() as d:
                p = Path(d)
                self.seed(p)
                report = json.loads(
                    (p / 'quality-report.json').read_text(encoding='utf-8'))
                report['generatedAt'] = bad
                (p / 'quality-report.json').write_text(
                    json.dumps(report), encoding='utf-8')
                errors, _, _ = inspect(p)
                self.assertIn('stale_quality_report', self.codes(errors),
                              repr(bad))
        with TemporaryDirectory() as d:
            p = Path(d)
            self.seed(p)
            report = json.loads(
                (p / 'quality-report.json').read_text(encoding='utf-8'))
            report['generatedAt'] = '2026-12-06T00:00:00Z'
            (p / 'quality-report.json').write_text(
                json.dumps(report), encoding='utf-8')
            errors, _, _ = inspect(p)
            self.assertEqual(errors, [])

    # ---- O105: integrity manifest re-verification ----
    def test_integrity_mismatch_and_missing_entry_fail(self):
        with TemporaryDirectory() as d:
            # Equal-length CSS edit: existence/size/version all still
            # look fine; only the hash catches it.
            p = Path(d)
            self.seed(p)
            css = p / 'assets' / 'css' / 'main.css'
            css.write_text('body{}\n'.replace('body', 'bodz'), encoding='utf-8')
            errors, _, _ = inspect(p)
            self.assertIn('integrity_mismatch', self.codes(errors))
        with TemporaryDirectory() as d:
            # Deleting the record must not bypass the check.
            p = Path(d)
            self.seed(p)
            f = p / 'build-meta' / 'integrity-manifest.json'
            data = json.loads(f.read_text(encoding='utf-8'))
            data['files'] = [r for r in data['files']
                             if r['path'] != 'assets/css/main.css']
            f.write_text(json.dumps(data), encoding='utf-8')
            errors, _, _ = inspect(p)
            self.assertIn('missing_integrity_entry', self.codes(errors))
        with TemporaryDirectory() as d:
            p = Path(d)
            self.seed(p)
            f = p / 'build-meta' / 'integrity-manifest.json'
            data = json.loads(f.read_text(encoding='utf-8'))
            data['files'].append(dict(data['files'][0]))  # duplicate path
            data['files'].append({'path': '../escape.css', 'bytes': 1,
                                  'sha256': 'x' * 64})
            f.write_text(json.dumps(data), encoding='utf-8')
            errors, _, _ = inspect(p)
            self.assertIn('integrity_manifest_structure', self.codes(errors))

    # ---- O189-O192 (batch 42): hash cross-checks + report binding ----
    def test_fragment_hash_cross_check_fails(self):
        # T42-01: wrong-but-well-formed fragment sha256 with the
        # outer integrity record refreshed must still be refused.
        with TemporaryDirectory() as d:
            p = Path(d)
            self.seed(p)
            f = p / 'data' / 'issues-manifest.json'
            data = json.loads(f.read_text(encoding='utf-8'))
            data['issues'][0]['sha256'] = '0' * 64
            f.write_text(json.dumps(data), encoding='utf-8')
            self.refresh_integrity(p)
            self.refresh_report(p)
            errors, _, _ = inspect(p)
            self.assertIn('fragment_hash_mismatch', self.codes(errors))
        # T42-02: fragment content changed without updating the
        # manifest record (outer integrity refreshed) is refused.
        with TemporaryDirectory() as d:
            p = Path(d)
            self.seed(p)
            frag = p / 'data' / 'extras' / 'breaking.html'
            frag.write_text(frag.read_text(encoding='utf-8')
                            + '<!-- tampered -->', encoding='utf-8')
            self.refresh_integrity(p)
            self.refresh_report(p)
            errors, _, _ = inspect(p)
            self.assertIn('fragment_hash_mismatch', self.codes(errors))

    def test_authoritative_input_integrity_record_deletion_fails(self):
        # T42-03/04 (O190): deleting either authoritative input's
        # integrity record must hard-fail, not bypass coverage.
        for rel in ('data/rss-extras-meta.json',
                    'build-meta/extract-manifest.json'):
            with self.subTest(rel=rel), TemporaryDirectory() as d:
                p = Path(d)
                self.seed(p)
                f = p / 'build-meta' / 'integrity-manifest.json'
                data = json.loads(f.read_text(encoding='utf-8'))
                data['files'] = [r for r in data['files']
                                 if r['path'] != rel]
                f.write_text(json.dumps(data), encoding='utf-8')
                self.refresh_report(p)
                errors, _, _ = inspect(p)
                self.assertIn('missing_integrity_entry',
                              self.codes(errors), rel)

    def test_home_lastmod_follows_content_modified_at(self):
        # T42-05 (O191): a historical correction after the latest
        # issue date moves the expected homepage lastmod.
        with TemporaryDirectory() as d:
            p = Path(d)
            self.seed(p)
            f = p / 'data' / 'issues-manifest.json'
            data = json.loads(f.read_text(encoding='utf-8'))
            data['issues'][0]['contentModifiedAt'] = '2026-12-07'
            f.write_text(json.dumps(data), encoding='utf-8')
            self.refresh_integrity(p)
            self.refresh_report(p)
            errors, _, _ = inspect(p)
            self.assertIn('sitemap_home_lastmod_stale', self.codes(errors))
            entries = [(loc, '2026-12-07' if loc == BASE + '/' else lm)
                       for loc, lm in SITEMAP_ENTRIES]
            (p / 'sitemap.xml').write_text(sitemap(entries),
                                           encoding='utf-8')
            self.refresh_integrity(p)
            self.refresh_report(p)
            errors, _, _ = inspect(p)
            self.assertNotIn('sitemap_home_lastmod_stale',
                             self.codes(errors))

    def test_report_binds_integrity_manifest_sha(self):
        # T42-06 (O192): tampering with integrity-manifest content
        # that stats/buildVersion cannot see makes the committed
        # report stale.
        with TemporaryDirectory() as d:
            p = Path(d)
            self.seed(p)
            f = p / 'build-meta' / 'integrity-manifest.json'
            data = json.loads(f.read_text(encoding='utf-8'))
            data['files'][0]['lines'] = 999999
            f.write_text(json.dumps(data), encoding='utf-8')
            errors, _, _ = inspect(p)
            self.assertIn('stale_quality_report', self.codes(errors))
        # T42-07: old-format report without the binding field.
        with TemporaryDirectory() as d:
            p = Path(d)
            self.seed(p)
            report = json.loads(
                (p / 'quality-report.json').read_text(encoding='utf-8'))
            del report['integrityManifestSha256']
            (p / 'quality-report.json').write_text(json.dumps(report),
                                                   encoding='utf-8')
            errors, _, _ = inspect(p)
            self.assertIn('stale_quality_report', self.codes(errors))

    # ---- O106: dynamic routes must hit real targets ----

    def _mutate_json(self, p, name, fn):
        f = p / 'data' / name
        data = json.loads(f.read_text(encoding='utf-8'))
        fn(data)
        f.write_text(json.dumps(data), encoding='utf-8')
        if name.startswith('search/'):
            mf = p / 'data' / 'search-index.json'
            manifest = json.loads(mf.read_text(encoding='utf-8'))
            for sh in manifest['shards']:
                if sh['file'] == 'data/' + name:
                    sh['bytes'] = len(f.read_bytes())
                    sh['totalEntries'] = data['totalEntries']
            manifest['totalEntries'] = sum(
                sh['totalEntries'] for sh in manifest['shards'])
            mf.write_text(json.dumps(manifest), encoding='utf-8')
        self.refresh_integrity(p)
        self.refresh_report(p)

    def test_collections_dates_reconcile_both_ways(self):
        # T43 O193: missing / ghost / duplicate archive dates fail
        # even with the outer integrity record refreshed.
        for mutate in (
                lambda d: d.update(dates=['2026-12-06'], totalDates=1),
                lambda d: d.update(
                    dates=['2026-12-05', '2026-12-06', '2026-12-07'],
                    totalDates=3),
                lambda d: d.update(
                    dates=['2026-12-05', '2026-12-06', '2026-12-06'],
                    totalDates=3)):
            with TemporaryDirectory() as td:
                p = Path(td)
                self.seed(p)
                self._mutate_json(p, 'collections.json', mutate)
                errors, _, _ = inspect(p)
                self.assertTrue(
                    {'derived_data_mismatch', 'json_schema'}
                    & set(self.codes(errors)), self.codes(errors))

    def test_search_issue_id_and_collection_title_cross_checked(self):
        # T43 O194/O195: issueId 999 and a retitled collection row
        # fail despite refreshed integrity records.
        with TemporaryDirectory() as td:
            p = Path(td)
            self.seed(p)
            self._mutate_json(
                p, 'search/all.json',
                lambda d: d['entries'][1].update(issueId='999'))
            errors, _, _ = inspect(p)
            self.assertIn('derived_data_mismatch', self.codes(errors))
        with TemporaryDirectory() as td:
            p = Path(td)
            self.seed(p)
            self._mutate_json(
                p, 'search/all.json',
                lambda d: d['entries'][4].update(title='Forged'))
            errors, _, _ = inspect(p)
            self.assertIn('derived_data_mismatch', self.codes(errors))

    def test_weeks_partition_contract(self):
        # T43 O196: same day in two weeks / wrong latest flag fail.
        with TemporaryDirectory() as td:
            p = Path(td)
            self.seed(p)
            def dup(d):
                d['weeks'] = {'total': 2, 'spans': [
                    {'mon': '2026-11-23', 'sun': '2026-11-29',
                     'label': 'x', 'days': ['2026-12-05'],
                     'isLatest': False, 'keyItems': []},
                    d['weeks']['spans'][0]]}
            self._mutate_json(p, 'collections.json', dup)
            errors, _, _ = inspect(p)
            self.assertIn('derived_data_mismatch', self.codes(errors))
        with TemporaryDirectory() as td:
            p = Path(td)
            self.seed(p)
            self._mutate_json(
                p, 'collections.json',
                lambda d: d['weeks']['spans'][0].update(isLatest=False))
            errors, _, _ = inspect(p)
            self.assertIn('derived_data_mismatch', self.codes(errors))

    def test_derived_layers_reconcile_with_fragments(self):
        # T47 O208/O209/O210: tampering derived layers consistently
        # (collections + search index together, integrity refreshed)
        # still fails against the authoritative fragments.
        cases = {}
        def key_item_title(d):
            d['weeks']['spans'][0]['keyItems'][0]['t'] = 'Forged event'
        cases['keyItem title'] = ('collections.json', key_item_title)
        def key_item_href(d):
            d['weeks']['spans'][0]['keyItems'][0]['href'] = \
                'https://example.com/wrong'
        cases['keyItem href'] = ('collections.json', key_item_href)
        def section_title(d):
            d['entries'][1]['title'] = 'Forged section'
        cases['section title'] = ('search/all.json', section_title)
        def section_text(d):
            d['entries'][1]['text'] = 'unrelated keyword'
        cases['section text'] = ('search/all.json', section_text)
        for label, (name, mutate) in cases.items():
            with self.subTest(case=label), TemporaryDirectory() as td:
                p = Path(td)
                self.seed(p)
                self._mutate_json(p, name, mutate)
                errors, _, _ = inspect(p)
                self.assertIn('derived_data_mismatch', self.codes(errors),
                              label)
        # O209: collection row + its search entry retitled together.
        with TemporaryDirectory() as td:
            p = Path(td)
            self.seed(p)
            self._mutate_json(
                p, 'collections.json',
                lambda d: d['groups'][0]['rows'][0].update(
                    title='Forged Book'))
            self._mutate_json(
                p, 'search/all.json',
                lambda d: d['entries'][4].update(
                    title='Forged Book',
                    text='Forged Book 2026年12月6日'))
            errors, _, _ = inspect(p)
            self.assertIn('derived_data_mismatch', self.codes(errors))

    def test_weeks_days_type_pollution_fails_structurally(self):
        # T47 O211: int/object/array/null in days must produce a
        # structured derived_data_mismatch, never a TypeError crash.
        for bad in (20261206, {'ds': '2026-12-06'}, ['2026-12-06'],
                    None, '2026-13-45'):
            with self.subTest(bad=repr(bad)), TemporaryDirectory() as td:
                p = Path(td)
                self.seed(p)
                self._mutate_json(
                    p, 'collections.json',
                    lambda d, bad=bad: d['weeks']['spans'][0].update(
                        days=['2026-12-05', bad]))
                errors, _, _ = inspect(p)  # must not raise
                self.assertIn('derived_data_mismatch', self.codes(errors))

    def test_fake_dynamic_routes_fail(self):
        with TemporaryDirectory() as d:
            p = Path(d)
            self.seed(p)
            frag = p / 'data' / 'issues' / '036.html'
            frag.write_text(
                frag.read_text(encoding='utf-8')
                + '<a href="#2026-99-99">d</a>'
                '<a href="#brk-nonexistent">b</a>'
                '<a href="#d1206-nonexistent">s</a>'
                '<a href="#view-nonexistent">v</a>', encoding='utf-8')
            errors, _, _ = inspect(p)
            self.assertIn('broken_anchors', self.codes(errors))
            msg = next(e['message'] for e in errors
                       if e['code'] == 'broken_anchors')
            for fake in ('2026-99-99', 'brk-nonexistent',
                         'd1206-nonexistent', 'view-nonexistent'):
                self.assertIn(fake, msg)

    # ---- O107: RSS pubDate contract ----
    def test_rss_pubdate_contract(self):
        cases = {
            'missing': (RSS.replace(
                '<pubDate>Sun, 06 Dec 2026 11:00:00 +0800</pubDate>', ''),
                'rss_missing_pubdate'),
            'naive -0000': (RSS.replace('+0800', '-0000'),
                            'rss_naive_pubdate'),
            'unparseable': (RSS.replace(
                'Sun, 06 Dec 2026 11:00:00 +0800', 'not a date'),
                'rss_bad_pubdate'),
        }
        for label, (feed, code) in cases.items():
            with self.subTest(case=label), TemporaryDirectory() as d:
                p = Path(d)
                self.seed(p)
                (p / 'feed.xml').write_text(feed, encoding='utf-8')
                errors, _, _ = inspect(p)  # must not raise
                self.assertIn(code, self.codes(errors), label)

    # ---- O108: core JSON structural schema ----
    def test_core_json_type_pollution_fails(self):
        cases = {
            'issues-manifest.json': ('issues', None),
            'search-index.json': ('shards', 123),
            'updates-manifest.json': ('items', {}),
            'rss-meta.json': ('order', False),
            'sitemap-meta.json': ('urls', 'x'),
            'collections.json': ('groups', None),
        }
        for name, (key, bad) in cases.items():
            with self.subTest(file=name), TemporaryDirectory() as d:
                p = Path(d)
                self.seed(p)
                f = p / 'data' / name
                data = json.loads(f.read_text(encoding='utf-8'))
                data[key] = bad
                f.write_text(json.dumps(data), encoding='utf-8')
                errors, _, _ = inspect(p)
                self.assertIn('json_schema', self.codes(errors), name)
        with TemporaryDirectory() as d:
            # Total/count reconciliation and duplicate primary keys.
            p = Path(d)
            self.seed(p)
            f = p / 'data' / 'search' / 'all.json'
            data = json.loads(f.read_text(encoding='utf-8'))
            data['entries'].append(dict(data['entries'][0]))
            data['totalEntries'] = len(data['entries'])
            f.write_text(json.dumps(data), encoding='utf-8')
            mf = p / 'data' / 'search-index.json'
            manifest = json.loads(mf.read_text(encoding='utf-8'))
            manifest['totalEntries'] = 99
            manifest['shards'][0]['bytes'] = len(f.read_bytes())
            mf.write_text(json.dumps(manifest), encoding='utf-8')
            errors, _, _ = inspect(p)
            self.assertIn('json_schema', self.codes(errors))

    # ---- O105 residual: static-core record deletion ----
    def test_static_core_integrity_record_deletion_fails(self):
        for rel in ('feed.xml', 'sitemap.xml', 'robots.txt',
                    'favicon-32.png'):
            with self.subTest(file=rel), TemporaryDirectory() as d:
                p = Path(d)
                self.seed(p)
                f = p / 'build-meta' / 'integrity-manifest.json'
                data = json.loads(f.read_text(encoding='utf-8'))
                data['files'] = [r for r in data['files']
                                 if r['path'] != rel]
                f.write_text(json.dumps(data), encoding='utf-8')
                errors, _, _ = inspect(p)
                self.assertIn('missing_integrity_entry',
                              self.codes(errors), rel)

    # ---- O108 residual: unhashable rss order elements ----
    def test_rss_order_unhashable_fails_structurally(self):
        with TemporaryDirectory() as d:
            p = Path(d)
            self.seed(p)
            f = p / 'data' / 'rss-meta.json'
            data = json.loads(f.read_text(encoding='utf-8'))
            data['order'] = [{}]
            f.write_text(json.dumps(data), encoding='utf-8')
            errors, _, _ = inspect(p)  # must not raise TypeError
            self.assertIn('json_schema', self.codes(errors))

    def test_new_doc_sensitive_gate(self):
        # R2-O058: a newly added markdown doc must not bypass the gate.
        with TemporaryDirectory() as d:
            p = Path(d)
            self.seed(p)
            (p / 'new-internal-note.md').write_text(
                'contact someone' + '@gmail.com\n', encoding='utf-8')
            errors, _, _ = inspect(p, verify_report=False)
            self.assertIn('public_sensitive_detail', self.codes(errors))


    # ---- O144: URL scheme allowlist + noopener ----
    def test_unsafe_url_schemes_fail(self):
        bad = ['javascript:void(0)', 'JaVaScRiPt:void(0)',
               'java\tscript:void(0)', 'vbscript:x',
               'data:text/html,hi', '//evil.example/x']
        for href in bad:
            with self.subTest(href=href), TemporaryDirectory() as d:
                p = Path(d)
                self.seed(p)
                text = (p / '404.html').read_text(encoding='utf-8')
                (p / '404.html').write_text(text.replace(
                    '</body>', f'<a href="{href}">x</a></body>'),
                    encoding='utf-8')
                errors, _, _ = inspect(p)
                self.assertIn('unsafe_url_scheme', self.codes(errors), href)
                self.assertNotIn('missing_resources', self.codes(errors), href)

    def test_target_blank_without_noopener_fails(self):
        with TemporaryDirectory() as d:
            p = Path(d)
            self.seed(p)
            text = (p / '404.html').read_text(encoding='utf-8')
            (p / '404.html').write_text(text.replace(
                '</body>',
                '<a href="https://example.org/" target="_blank">x</a></body>'),
                encoding='utf-8')
            errors, _, _ = inspect(p)
            self.assertIn('missing_noopener', self.codes(errors))

    # ---- O145: updates-manifest url/type correspondence ----
    def test_updates_manifest_bad_urls_fail_schema(self):
        site = 'https://bosenc96-max.github.io/bosen-morning-briefing/'
        cases = [
            ('extra', 'javascript:void(0)'),
            ('extra', 'https://evil.example/#brk-x'),
            ('extra', site + 'buffett.html'),
            ('special', site + '#brk-x'),
            ('tutorial', site + '../secret.html'),
            ('bogus', site + '#brk-x'),
            ('tutorial', site + 'buffett.html'),
            ('special', site + 'tutorial-antigravity.html'),
            ('special', site + 'anime-archive.html'),
        ]
        for type_, url in cases:
            with self.subTest(type=type_, url=url), TemporaryDirectory() as d:
                p = Path(d)
                self.seed(p)
                f = p / 'data' / 'updates-manifest.json'
                data = json.loads(f.read_text(encoding='utf-8'))
                data['items'][0]['type'] = type_
                data['items'][0]['url'] = url
                f.write_text(json.dumps(data), encoding='utf-8')
                errors, _, _ = inspect(p)
                self.assertIn('json_schema', self.codes(errors),
                              f'{type_} {url} must fail schema')

    # ---- O206/O207: special whitelist cross-check + publishedAt ----
    def test_special_whitelist_and_published_at(self):
        with TemporaryDirectory() as d:
            p = Path(d); self.seed(p)
            text = (p / 'specials.html').read_text(encoding='utf-8')
            (p / 'specials.html').write_text(
                text.replace('href="nvidia.html"', 'href="new-special.html"'),
                encoding='utf-8')
            errors, _, _ = inspect(p)
            self.assertIn('special_whitelist_mismatch', self.codes(errors))
        for bad in ('2026-12-06T11:00:00', '2026-12-06', 'Dec 6 2026',
                    '2026-02-30T11:00:00+08:00',
                    # R2-O324: offset range, same as JS runtime.
                    '2026-12-06T11:00:00+99:99',
                    '2026-12-06T11:00:00+24:00',
                    '2026-12-06T11:00:00+08:60'):
            with self.subTest(publishedAt=bad), TemporaryDirectory() as d:
                p = Path(d); self.seed(p)
                f = p / 'data' / 'updates-manifest.json'
                data = json.loads(f.read_text(encoding='utf-8'))
                data['items'][0]['publishedAt'] = bad
                f.write_text(json.dumps(data), encoding='utf-8')
                errors, _, _ = inspect(p)
                self.assertIn('json_schema', self.codes(errors), bad)
        # R2-O308: explicit day precision passes; mismatches fail.
        for pub, prec, ok in (('2026-11-04', 'date', True),
                              ('2026-02-30', 'date', False),
                              ('2026-11-04T00:00:00+08:00', 'date', False),
                              ('2026-11-04', 'bogus', False),
                              # R2-O325: explicit null is invalid.
                              ('2026-12-06T11:00:00+08:00', None, False),
                              ('2026-11-04', None, False)):
            with self.subTest(publishedAt=pub, precision=prec), TemporaryDirectory() as d:
                p = Path(d); self.seed(p)
                f = p / 'data' / 'updates-manifest.json'
                data = json.loads(f.read_text(encoding='utf-8'))
                data['items'][0]['publishedAt'] = pub
                data['items'][0]['precision'] = prec
                f.write_text(json.dumps(data), encoding='utf-8')
                errors, _, _ = inspect(p)
                if ok:
                    self.assertNotIn('json_schema', self.codes(errors))
                else:
                    self.assertIn('json_schema', self.codes(errors))

    # ---- O147: sensitive scan covers json/js/xml/css ----
    def test_sensitive_detail_in_data_and_code_files_fails(self):
        probe = 'probe@' + 'gma' + 'il.com'
        for rel in ('data/probe.json', 'assets/js/probe.js',
                    'probe.xml', 'assets/probe.css'):
            with self.subTest(rel=rel), TemporaryDirectory() as d:
                p = Path(d)
                self.seed(p)
                f = p / rel
                f.parent.mkdir(parents=True, exist_ok=True)
                f.write_text(probe, encoding='utf-8')
                errors, _, _ = inspect(p)
                self.assertIn('public_sensitive_detail', self.codes(errors), rel)
                # Report names path + category only, never the value.
                for e in errors:
                    self.assertNotIn(probe, e['message'])


    # ---- O201/O202: zero-CDN gate in the formal checker ----
    def test_external_cdn_assets_fail(self):
        def inject(html):
            def mutate(p):
                text = (p / 'index.html').read_text(encoding='utf-8')
                (p / 'index.html').write_text(
                    text.replace('</body>', html + '</body>'),
                    encoding='utf-8')
            return mutate

        def css_url(p):
            (p / 'assets' / 'css' / 'main.css').write_text(
                "@import url('https://cdn.example.com/x.css');\n",
                encoding='utf-8')

        def js_external(p):
            f = p / 'assets' / 'js' / 'app.js'
            f.write_text(f.read_text(encoding='utf-8')
                         + 'fetch("https://cdn.example.com/x.js");\n',
                         encoding='utf-8')

        cases = {
            'single-quoted script': inject(
                "<script src='https://cdn.example.com/x.js'></script>"),
            'unquoted img': inject(
                '<img src=https://cdn.example.com/x.png>'),
            'spaced equals stylesheet': inject(
                '<link rel = "stylesheet" '
                'href = "https://cdn.example.com/x.css">'),
            'srcset candidate': inject(
                '<img src="favicon-32.png" '
                'srcset="favicon-32.png 1x, '
                '//cdn.example.com/x@2x.png 2x">'),
            'protocol-relative source': inject(
                '<source src="//cdn.example.com/x.mp4">'),
            'css url': css_url,
            'js external url': js_external,
        }
        for label, mutate in cases.items():
            with self.subTest(case=label), TemporaryDirectory() as d:
                p = Path(d)
                self.seed(p)
                mutate(p)
                # Refreshing the outer integrity record must not
                # launder an external asset past the gate.
                self.refresh_integrity(p)
                errors, _, stats = inspect(p)
                self.assertIn('external_cdn_asset', self.codes(errors),
                              f'{label} must fail the zero-CDN gate')
                self.assertGreaterEqual(stats['external_cdn_assets'], 1)

    def test_content_links_are_not_cdn_assets(self):
        # Ordinary <a> news links stay exempt; only static assets
        # are judged by the zero-CDN contract.
        with TemporaryDirectory() as d:
            p = Path(d)
            self.seed(p)
            text = (p / 'index.html').read_text(encoding='utf-8')
            (p / 'index.html').write_text(text.replace(
                '</body>',
                '<a href="https://example.com/news">news</a></body>'),
                encoding='utf-8')
            self.refresh_integrity(p)
            self.refresh_report(p)
            errors, warnings, stats = inspect(p)
            self.assertEqual(errors, [])
            self.assertEqual(stats['external_cdn_assets'], 0)


    def test_o353_standalone_inline_script_external_loads_fail(self):
        # R2-O353: inline fetch / dynamic script src on a
        # standalone page (or 404) must fail the zero-CDN gate
        # even with the integrity record refreshed; relative and
        # own-base loads stay legal.
        bad = {
            'fetch literal': "<script>fetch('https://cdn.example.com/x.json')</script>",
            'fetch constant': ("<script>var DATA_URL = "
                               "'https://cdn.example.com/x.json';"
                               'fetch(DATA_URL)</script>'),
            'xhr open': ("<script>var x = new XMLHttpRequest();"
                         "x.open('GET', '//cdn.example.com/x')</script>"),
            'dynamic script': ("<script>var s = document.createElement('script');"
                               "s.src = 'https://cdn.example.com/x.js';"
                               'document.head.appendChild(s)</script>'),
            'userinfo spoof': ("<script>fetch('https://bosenc96-max.github.io"
                               "@evil.example/x')</script>"),
        }
        for label, snippet in bad.items():
            with self.subTest(case=label), TemporaryDirectory() as d:
                p = Path(d)
                self.seed(p)
                f = p / 'buffett.html'
                f.write_text(f.read_text(encoding='utf-8').replace(
                    '</body>', snippet + '</body>'), encoding='utf-8')
                self.refresh_integrity(p)
                errors, _, stats = inspect(p)
                self.assertIn('external_cdn_asset', self.codes(errors), label)
                self.assertGreaterEqual(
                    stats['inline_script_external_refs'], 1, label)
        with TemporaryDirectory() as d:
            p = Path(d)
            self.seed(p)
            f = p / 'anime-archive.html'
            f.write_text(f.read_text(encoding='utf-8').replace(
                '</body>',
                "<script>var DATA_URL = './data/anime-archive.json';"
                'fetch(DATA_URL);'
                f"fetch('{SITE}data/anime-archive.json');"
                '</script></body>'), encoding='utf-8')
            self.refresh_integrity(p)
            self.refresh_report(p)
            errors, warnings, stats = inspect(p)
            self.assertEqual(errors, [])
            self.assertEqual(stats['inline_script_external_refs'], 0)


    # ---- R2 batch 48 (O212-O215) ----
    def _drop_integrity_record(self, p, rel):
        im = p / 'build-meta' / 'integrity-manifest.json'
        doc = json.loads(im.read_text(encoding='utf-8'))
        doc['files'] = [f for f in doc['files'] if f['path'] != rel]
        im.write_text(json.dumps(doc), encoding='utf-8')

    def test_o251_o255_feed_sitemap_contracts(self):
        # R2 batch 56: version/offset/attribution/route/home/root.
        feed_cases = {
            'version 999': (RSS.replace('version="2.0"', 'version="999"'),
                            'rss_structure'),
            'version missing': (RSS.replace(' version="2.0"', ''),
                                'rss_structure'),
            'pubdate +0000': (RSS.replace(
                '11:00:00 +0800', '03:00:00 +0000'),
                'rss_pubdate_offset'),
            'lastBuildDate +0000': (RSS.replace(
                '21:00:00 +0800', '13:00:00 +0000'),
                'rss_bad_lastbuilddate'),
            'lastBuildDate missing': (RSS.replace(
                '<lastBuildDate>Sun, 06 Dec 2026 21:00:00 +0800'
                '</lastBuildDate>', ''),
                'rss_bad_lastbuilddate'),
            'channel foreign': (RSS.replace(
                f'<link>{SITE}</link>',
                '<link>https://example.com/</link>'),
                'rss_bad_link'),
            'item foreign': (RSS.replace(
                f'<link>{SITE}#2026-12-06</link>',
                '<link>https://example.com/#2026-12-06</link>'),
                'rss_bad_link'),
            'item unknown route': (RSS.replace(
                f'<link>{SITE}#2026-12-06</link>',
                f'<link>{SITE}#about</link>'),
                'rss_bad_link'),
            'guid foreign': (RSS.replace(
                f'<guid isPermaLink="true">{SITE}#2026-12-06</guid>',
                '<guid isPermaLink="true">https://example.com/x</guid>'),
                'rss_bad_guid'),
            'guid default permalink foreign': (RSS.replace(
                f'<guid isPermaLink="true">{SITE}#2026-12-06</guid>',
                '<guid>https://example.com/x</guid>'),
                'rss_bad_guid'),
        }
        for label, (feed, code) in feed_cases.items():
            with self.subTest(case=label), TemporaryDirectory() as d:
                p = Path(d)
                self.seed(p)
                (p / 'feed.xml').write_text(feed, encoding='utf-8')
                errors, _, _ = inspect(p)
                self.assertIn(code, self.codes(errors), label)
        # Opaque guid legal; brk route in main feed now illegal (three-feed).
        with TemporaryDirectory() as d:
            p = Path(d)
            self.seed(p)
            feed = RSS.replace(
                f'<guid isPermaLink="true">{SITE}#2026-12-06</guid>',
                '<guid isPermaLink="false">opaque-1</guid>').replace(
                f'<link>{SITE}#2026-12-06</link>',
                f'<link>{SITE}#brk-2026-12-06-extra</link>')
            (p / 'feed.xml').write_text(feed, encoding='utf-8')
            errors, _, _ = inspect(p)
            self.assertNotIn('rss_bad_guid', self.codes(errors))
            self.assertIn('rss_bad_link', self.codes(errors))
        sm_cases = {
            'foreign loc': ([(loc.replace(BASE, 'https://example.com/x')
                              if loc.endswith('/buffett.html') else loc, lm)
                             for loc, lm in SITEMAP_ENTRIES],
                            'sitemap_bad_url'),
            'hash loc': (SITEMAP_ENTRIES
                         + [(BASE + '/#2026-12-06', '2026-12-06')],
                         'sitemap_bad_url'),
            'unknown page loc': (SITEMAP_ENTRIES
                                 + [(BASE + '/unknown.html', '2026-12-06')],
                                 'sitemap_bad_url'),
            'home missing': ([e for e in SITEMAP_ENTRIES
                              if e[0] != BASE + '/'],
                             'sitemap_missing_home'),
            'home foreign pose': (
                [('https://example.com/bosen-morning-briefing/',
                  '2026-12-06')]
                + [e for e in SITEMAP_ENTRIES if e[0] != BASE + '/'],
                'sitemap_missing_home'),
        }
        for label, (entries, code) in sm_cases.items():
            with self.subTest(case=label), TemporaryDirectory() as d:
                p = Path(d)
                self.seed(p)
                (p / 'sitemap.xml').write_text(
                    sitemap(entries), encoding='utf-8')
                errors, _, _ = inspect(p)
                self.assertIn(code, self.codes(errors), label)
        # Root renamed / nested wrapper: structure hard-fails.
        for label, text in {
                'root renamed': sitemap(SITEMAP_ENTRIES).replace(
                    'urlset', 'noturlset'),
                'nested urls': sitemap(SITEMAP_ENTRIES).replace(
                    '><url>', '><wrap><url>', 1).replace(
                    '</url></urlset>', '</url></wrap></urlset>'),
        }.items():
            with self.subTest(case=label), TemporaryDirectory() as d:
                p = Path(d)
                self.seed(p)
                (p / 'sitemap.xml').write_text(text, encoding='utf-8')
                errors, _, _ = inspect(p)
                self.assertIn(
                    'sitemap_structure' if label == 'root renamed'
                    else 'sitemap_missing_home',
                    self.codes(errors), label)

    def test_o212_delete_file_and_record_fails(self):
        for rel in ('data/rss-extras-meta.json',
                    'build-meta/extract-manifest.json',
                    'src/index.template.html',
                    'data/anime-archive.json', 'moments-header.png',
                    'assets/fonts/yumeng-serif-400.woff2',
                    'assets/fonts/yumeng-serif-700.woff2',
                    'assets/js/standalone-edition.js',
                    'assets/css/standalone-edition.css'):
            with TemporaryDirectory() as d:
                p = Path(d); self.seed(p)
                (p / rel).unlink()
                self._drop_integrity_record(p, rel)
                errors, _, _ = inspect(p, verify_report=False)
                self.assertIn('missing_required_file',
                              self.codes(errors), rel)

    def test_o213_nested_image_unlisted_fails(self):
        with TemporaryDirectory() as d:
            p = Path(d); self.seed(p)
            (p / 'images' / 'test').mkdir(parents=True)
            (p / 'images' / 'test' / 'example.png').write_bytes(b'x')
            errors, _, _ = inspect(p, verify_report=False)
            self.assertIn('missing_integrity_entry', self.codes(errors))

    def test_o214_stamp_missing_or_duplicate_fails(self):
        for mutate in ('drop', 'dup'):
            with TemporaryDirectory() as d:
                p = Path(d); self.seed(p)
                f = p / 'buffett.html'
                text = f.read_text(encoding='utf-8')
                tag = (f'<script src="assets/js/update-notice.js'
                       f'?v={NOTICE_STAMP}"></script>')
                f.write_text(text.replace(tag, '' if mutate == 'drop'
                                          else tag + tag),
                             encoding='utf-8')
                self.refresh_integrity(p)
                errors, _, _ = inspect(p, verify_report=False)
                self.assertIn('update_notice_stamp',
                              self.codes(errors), mutate)

    def test_o215_checker_sha_stale(self):
        for mutate in ('drop', 'wrong'):
            with TemporaryDirectory() as d:
                p = Path(d); self.seed(p)
                rf = p / 'quality-report.json'
                doc = json.loads(rf.read_text(encoding='utf-8'))
                if mutate == 'drop':
                    doc.pop('checkerSha256', None)
                else:
                    doc['checkerSha256'] = '0' * 64
                rf.write_text(json.dumps(doc), encoding='utf-8')
                errors, _, _ = inspect(p)
                self.assertIn('stale_quality_report',
                              self.codes(errors), mutate)

    def test_o225_special_count_reconcile(self):
        def mutate(rel, old, new):
            def fn(p):
                f = p / rel
                text = f.read_text(encoding='utf-8')
                assert old in text, (rel, old)
                f.write_text(text.replace(old, new, 1), encoding='utf-8')
            return fn
        cases = (
            mutate('specials.html', '共 12 篇', '共 10 篇'),
            mutate('src/index.template.html', '共 12 篇', '共 10 篇'),
            mutate('specials.html',
                   'special-col-count">共 2 篇',
                   'special-col-count">共 3 篇'),
            mutate('specials.html',
                   'special-item" role="menuitem" href="nvidia.html"',
                   'special-item" role="menuitem" href="buffett.html"'),
            mutate('src/index.template.html',
                   'special-item" role="menuitem" href="nvidia.html"',
                   'special-item" role="menuitem" href="buffett.html"'),
        )
        for fn in cases:
            with TemporaryDirectory() as d:
                p = Path(d); self.seed(p)
                fn(p)
                self.refresh_integrity(p)
                errors, _, _ = inspect(p, verify_report=False)
                self.assertIn('special_count_mismatch',
                              self.codes(errors))


class TestLegacyAndWorkflowGuards(unittest.TestCase):
    """R2-O200/O203 static contracts over the real repo files.

    The legacy scripts are never executed here: if the guard were
    removed, running one would overwrite the split artifacts.
    Static presence is the regression pin.
    """

    @classmethod
    def setUpClass(cls):
        cls.root = Path(__file__).resolve().parents[1]

    def test_legacy_build_scripts_hard_stop(self):
        for name in ('build-appjs.mjs', 'build-v1-22parts.mjs'):
            text = (self.root / 'scripts' / name).read_text(
                encoding='utf-8')
            self.assertIn("process.argv.includes('--force-legacy')",
                          text, name)
            self.assertIn('process.exit(1)', text, name)
            # Guard sits before any artifact write.
            self.assertLess(text.index('--force-legacy'),
                            text.index('writeFileSync'), name)

    def test_special_menu_copies_stay_in_sync(self):
        """R2-O221..O225: specials.html inline menu and part-22.js are
        verbatim copies; both must carry the three-state keyboard
        toggle, unconditional timer cancels, non-stealing global
        Escape, and runtime count derivation. Static pin (no DOM
        harness); behaviour follows the pinned branches."""
        copies = {
            'specials.html': (self.root / 'specials.html').read_text(
                encoding='utf-8'),
            'part-22.js': (self.root / 'assets/js/parts/part-22.js')
            .read_text(encoding='utf-8'),
        }
        pins = (
            'R2-O221: same three-state toggle as mouse click',
            'R2-O222: unconditional timer cancel first',
            'R2-O223: cancel a queued hover-open',
            'var insideMenu = menu.contains(document.activeElement);',
            "countEl.textContent = '共 ' + items.length + ' 篇';",
        )
        for name, text in copies.items():
            for pin in pins:
                self.assertIn(pin, text, f'{name}: {pin}')

    def test_workflow_runs_js_runtime_tests(self):
        text = (self.root / '.github' / 'workflows'
                / 'site-quality.yml').read_text(encoding='utf-8')
        self.assertIn('Run JS runtime tests', text)
        self.assertIn('tests/*.mjs', text)
        self.assertIn('--verify-report --strict', text)


class TestPanelLifecycleContract(unittest.TestCase):
    """R2-O150/O151/O152/O153 static contract over the real parts.

    The parts are browser IIFEs with no DOM test harness, so this
    pins the unregister hooks, both rollback call sites, the
    visible-only rail observer filter, and the rail signature /
    focus-restore / scroll short-circuits against silent removal.
    """

    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[1]
        cls.parts = {
            n: (root / 'assets/js/parts' / f'part-{n}.js').read_text(
                encoding='utf-8')
            for n in ('03', '05', '06', '11', '13', '17', '19', '21')
        }

    def test_unregister_hooks_exist(self):
        hooks = {
            '03': '__unpinSecnav',
            '06': '__unbindSecnav',
            '11': '__unregisterTocWrap',
            '13': '__part13UnobservePanel',
            '17': '__part17UnobservePanel',
            '19': '__unregisterSecnavStrip',
            '21': '__part21UnobservePanel',
        }
        for part, hook in hooks.items():
            self.assertIn(f'window.{hook} = function', self.parts[part], hook)
            self.assertIn(f"'{hook}'", self.parts['05'], hook)

    def test_both_rollbacks_unregister_before_remove(self):
        """Static order contract (R2-O185): in both hydration
        rollback catch blocks, unregisterPanel(panel) must precede
        panel.remove() within the same block. Runtime behaviour of
        unregisterPanel itself is covered by
        tests/test_panel_lifecycle_runtime.mjs; full browser
        sequences remain T41-03..06 (R2-O186)."""
        self.assertEqual(
            self.parts['05'].count('unregisterPanel(panel); /* R2-O150 */'), 2)
        self.assertEqual(len(re.findall(
            r'unregisterPanel\(panel\)[\s\S]{0,120}?panel\.remove\(\)',
            self.parts['05'])), 2)
        self.assertIn('window.__unregisterPanel = unregisterPanel',
                      self.parts['05'])
        # O149 revisit threshold is written down, not tribal knowledge.
        self.assertIn('published issues reach 100', self.parts['05'])

    def test_resize_observer_disconnects(self):
        self.assertIn('state.ro.disconnect()', self.parts['06'])
        self.assertIn('state.dispose = function', self.parts['06'])

    def test_rail_observer_filters_hidden_panels(self):
        self.assertIn("closest('[role=\"tabpanel\"]')", self.parts['21'])
        self.assertIn('if (!visibleChange) { return; }', self.parts['21'])

    def test_rail_signature_focus_and_scroll_guards(self):
        self.assertIn('sig === lastRailSig', self.parts['21'])
        self.assertIn('focusWasInRail', self.parts['21'])
        self.assertIn('if (r.top > offset) break;', self.parts['21'])
        self.assertIn('if (cur !== prevCur)', self.parts['21'])
        self.assertIn('if (pct !== prevPct)', self.parts['21'])
        # Duplicate getVisiblePanel definition stays deleted.
        self.assertEqual(self.parts['21'].count('function getVisiblePanel()'), 1)


class TestBatch73Mirrors(unittest.TestCase):
    """R2-O326..O329 Python gate mirrors of the builder helpers."""

    def test_o326_o327_entities_single_pass(self):
        self.assertEqual(
            _x_entities('&apos; &#65; &#x41; &middot; &hellip;'),
            "' A A \u00b7 \u2026")
        self.assertEqual(_x_entities('&nosuchentity;'), '&nosuchentity;')
        self.assertEqual(_x_entities('&#0; &#xD800; &#128;'),
                         '\ufffd \ufffd \u20ac')
        self.assertEqual(_x_entities('&amp;lt;'), '&lt;')
        self.assertEqual(_x_entities('&amp;amp;'), '&amp;')

    def test_o328_id_attrs(self):
        html = ('<div data-id="example" id="real"></div>'
                "<span id='single'></span><p xml:id=\"ns\"></p>")
        self.assertEqual(_id_attrs(html), ['real', 'single'])

    def test_o329_balanced_skips_pseudo_tags(self):
        for inner in ('a<!-- </div> -->b', 'a<!-- <div> -->b',
                      'a<script>var s = "</div>";</script>b',
                      'a<style>.x{content:"</div>"}</style>b',
                      'a<div>inner</div>b'):
            html = '<div>' + inner + '</div>tail'
            self.assertEqual(_x_balanced(html, 5, 'div'), inner)
        self.assertIsNone(_x_balanced('<div>a', 5, 'div'))


class TestBatch74Mirrors(unittest.TestCase):
    """R2-O330/O332/O333 Python gate mirrors."""

    def test_o330_top_sections(self):
        html = ('<section id="d1206-a"><section><p>x</p></section></section>'
                '<section><h2>no id</h2></section>'
                '<!-- <section> -->'
                '<section id="  "></section>')
        self.assertEqual(_x_top_sections(html), (3, 1))
        self.assertEqual(
            _x_top_sections('<section id="a"></section>'), (1, 1))

    def test_o333_published_beijing_date(self):
        self.assertEqual(_published_beijing_date(
            {'publishedAt': '2026-12-02T11:08:00+08:00'}), '2026-12-02')
        # Cross-midnight conversion to Beijing, not slug date.
        self.assertEqual(_published_beijing_date(
            {'publishedAt': '2026-12-01T20:30:00+00:00'}), '2026-12-02')
        self.assertEqual(_published_beijing_date(
            {'publishedAt': '2026-11-04', 'precision': 'date'}),
            '2026-11-04')
        self.assertIsNone(_published_beijing_date(
            {'publishedAt': '2026-12-02T11:08:00'}))
        self.assertIsNone(_published_beijing_date({}))

    def test_o332_o333_gate_source_mirrors(self):
        gate = (Path(__file__).resolve().parents[1]
                / 'scripts' / 'site_quality.py').read_text(
                    encoding='utf-8')
        self.assertIn("row.get('tool') if kind == 'agent'", gate)
        self.assertIn('brk_published.get(anchor)', gate)
        self.assertNotIn("dm = re.search(r'(\\d{4})-(\\d{2})-(\\d{2})', anchor", gate)


class TestBatch79InlineScan(unittest.TestCase):
    """R2-O353 helper calibre: loading calls only, own base ok."""

    def test_external_loading_calls(self):
        html = ('<script>fetch("https://cdn.example.com/a")</script>'
                "<script>import('//cdn.example.com/b.js')</script>"
                '<script>var s=document.createElement("script");'
                's.setAttribute("src", "https://cdn.example.com/c.js")</script>')
        self.assertEqual(len(_inline_script_external_refs(html)), 3)

    def test_relative_and_own_base_pass(self):
        html = ("<script>var DATA_URL = './data/anime-archive.json';"
                'fetch(DATA_URL);'
                f"fetch('{SITE}data/anime-archive.json');"
                "fetch('/bosen-morning-briefing/data/x.json');"
                '</script>')
        self.assertEqual(_inline_script_external_refs(html), [])

    def test_content_strings_and_json_ld_not_judged(self):
        html = ('<script>var share = "https://example.com/news";</script>'
                '<script type="application/ld+json">'
                '{"url": "https://example.com/"}</script>')
        self.assertEqual(_inline_script_external_refs(html), [])


if __name__ == '__main__':
    unittest.main()
