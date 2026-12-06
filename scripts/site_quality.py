#!/usr/bin/env python3
"""Read-only, offline structural checks for the Yu Meng GitHub Pages website.

No network access, no source changes and no external packages.

R2 batch F/H (O021/O024-O027) hardening:
- O024: required-file set existence (6 data JSON + 5 standalone pages +
  404.html); a missing required file fails instead of being silently
  skipped by the glob/parse loops.
- O025: buildVersion cross-check. index.html's build-version meta is the
  authoritative version; app.js/search.js header literals, the four
  derived JSON files and build-meta/integrity-manifest.json must match
  it. The update-notice.js ?v= stamp is a content hash (sha256[:8], same
  calibre as scripts/build.mjs), recomputed and compared separately.
- O026: anchor checks for standalone pages (own ids) and fragments
  (own + index ids), cross-page page.html#frag targets, with a dynamic
  route whitelist (issue dates, brk- extras, dMMDD- sections, view
  slugs) so JS-router hashes are not misjudged as dead static anchors.
- O027: local resource targets must be regular files with size > 0,
  not merely exist (zero-byte files and same-name directories fail).
- O021: the committed quality-report.json must carry buildVersion +
  generatedAt and match the current artifacts; a stale or old-format
  report fails (regenerate by running this script, then re-run to pass;
  CI's artifact copy is the independent recheck).
- Sitemap lastmod: strict YYYY-MM-DD calendar dates, present on every
  entry, never earlier than the issue date in a #YYYY-MM-DD loc, and
  the homepage lastmod never earlier than the latest issue date.
  A future lastmod only warns (CI runs in UTC; a Beijing-dated issue
  can legitimately be "tomorrow" there for a few hours).

R2 batch 26 (O105-O108) hardening:
- O105: integrity-manifest files[] are re-verified byte for byte
  (path legality, uniqueness, existence, bytes, sha256, md5 when
  present) and a dynamic core coverage set (required JSON, index +
  standalone + 404, issue/extra fragments derived from the manifests,
  app/search/update-notice JS, main.css) must all be listed, so
  deleting a record cannot bypass the check.
- O106 (with O026): dynamic routes are only classified by prefix;
  the target must exist in the real set (issue dates from
  issues-manifest, brk- article ids in extras, dMMDD-/dYYYYMMDD-
  ids in fragments, view slugs from index panels).
- O107: every RSS item needs a parseable, timezone-aware pubDate
  (naive dates fail, never silently guessed); ordering compares
  UTC-normalised timestamps, no uncaught TypeError.
- O108 (with O062): the six core JSON files get structural schema
  checks (value types, element required fields, primary-key
  uniqueness, total/count reconciliation), pure stdlib.

R2 batch 27 residuals:
- O105: the integrity core coverage set also includes the static
  core (feed/sitemap/robots/template/webmanifest/CSS/JS parts/
  icons/anime-archive data/images, when present on disk), so
  deleting those records cannot bypass the check either.
- O108: rss-meta order=[{}] (unhashable elements) must produce a
  structured schema failure, never an uncaught TypeError.
- O109: issues-manifest issue/extra records carry the fragment
  sha256 the loader verifies at runtime; schema requires it.

R2 batch 35 (O144/O145/O147) hardening:
- O144: resource refs get a URL-safety check separate from the
  existence check: scheme normalised (strip, tab/CR/LF removed,
  lowercased) against an allowlist (https/http/mailto/tel, fragment,
  site-relative, data:image/*); anything else fails as
  unsafe_url_scheme. target=_blank without rel=noopener also fails.
- O145: updates-manifest items must point at the deployed site base
  with a type/path correspondence (extra -> /#brk- fragment,
  special/tutorial -> site .html page).
- O147: the public sensitive-detail scan covers all shipped text
  source suffixes, not only md/html, with this file itself excluded.
"""
import argparse
from collections import Counter
from datetime import date, datetime, timezone
import hashlib
from html.parser import HTMLParser
import json
import os
from pathlib import Path
import re
import sys
from urllib.parse import unquote, urlsplit
import xml.etree.ElementTree as ET

STANDALONE = ['specials.html', 'buffett.html', 'nvidia.html',
              'tutorial-antigravity.html', 'anime-archive.html']
REQUIRED_JSON = {'issues-manifest.json': ('buildVersion', 'issues'),
                 'search-index.json': ('buildVersion', 'entries'),
                 'collections.json': ('buildVersion',),
                 'updates-manifest.json': ('buildVersion', 'items'),
                 'rss-meta.json': ('channel', 'order', 'items'),
                 'sitemap-meta.json': ('urls',)}
# Derived JSON whose buildVersion must equal the index meta (O025).
DERIVED_JSON = ('collections.json', 'issues-manifest.json',
                'search-index.json', 'updates-manifest.json')
# GitHub Pages project path: 404.html references assets absolutely under
# it; strip the prefix to resolve against the site root (O026/O027).
SITE_BASE_PATH = '/bosen-morning-briefing/'
# Deployed site base (O145): updates-manifest urls are built from it.
SITE_BASE_URL = 'https://bosenc96-max.github.io/bosen-morning-briefing/'
ALLOWED_URL_SCHEMES = {'https', 'http', 'mailto', 'tel'}
SCHEME_RE = re.compile(r'^([A-Za-z][A-Za-z0-9+.-]*):')
# JS-router hash classifiers (O026/O106): the prefix only identifies
# the route type; validity is decided against the real target sets
# built in inspect(), never by format alone.
ISSUE_DATE_ROUTE_RE = re.compile(r'^\d{4}-\d{2}-\d{2}$')
SECTION_ROUTE_RE = re.compile(r'^d(\d{4}|\d{8})-.+$')


class SiteParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.ids = []
        self.anchors = []
        self.titles = []
        self.in_title = False
        self.lang = False
        self.charset = False
        self.viewport = False
        self.masthead = False
        self.resources = []
        self.dup_attrs = []
        self.blank_no_noopener = []

    def handle_starttag(self, tag, attrs):
        names = [k for k, _ in attrs]
        for k, n in Counter(names).items():
            if n > 1:
                self.dup_attrs.append(tag + '[' + k + ']')
        attrs = dict(attrs)
        for attr in ('src', 'href'):
            if attr in attrs and tag in ('script', 'link', 'img', 'a', 'source'):
                self.resources.append(attrs[attr])
        if tag == 'html' and attrs.get('lang'):
            self.lang = True
        if tag == 'meta':
            if attrs.get('charset'):
                self.charset = True
            if attrs.get('name', '').lower() == 'viewport':
                self.viewport = True
        if tag == 'title':
            self.in_title = True
        if tag == 'h1':
            self.masthead = True
        if 'id' in attrs:
            self.ids.append(attrs['id'])
        if tag == 'a' and 'href' in attrs:
            self.anchors.append(attrs['href'])
            # O144: target=_blank must carry rel=noopener.
            if (attrs.get('target') or '').strip().lower() == '_blank':
                rel = (attrs.get('rel') or '').lower().split()
                if 'noopener' not in rel:
                    self.blank_no_noopener.append(attrs['href'])

    def handle_endtag(self, tag):
        if tag == 'title':
            self.in_title = False

    def handle_data(self, data):
        if self.in_title:
            self.titles.append(data)


def _normalise_ref(ref):
    """O144: browsers strip tab/CR/LF inside URLs and treat schemes
    case-insensitively, so the gate must normalise the same way
    before judging (JaVaScRiPt: / java\tscript: must not slip by)."""
    return re.sub(r'[\t\r\n]', '', ref.strip())


def _unsafe_scheme(ref):
    """Return the offending scheme if ref is not on the allowlist
    (https/http/mailto/tel, # fragment, site-relative path,
    data:image/*), else None. Protocol-relative //host is not
    site-relative and is rejected."""
    norm = _normalise_ref(ref)
    if not norm or norm.startswith('#'):
        return None
    if norm.startswith('//'):
        return 'protocol-relative'
    m = SCHEME_RE.match(norm)
    if not m:
        return None  # site-relative path
    scheme = m.group(1).lower()
    if scheme in ALLOWED_URL_SCHEMES:
        return None
    if scheme == 'data' and norm.lower().startswith('data:image/'):
        return None
    return scheme


def _valid_update_url(type_, url):
    """O145: updates-manifest item url/type correspondence, same
    calibre as the runtime filter in update-notice.js."""
    if type_ not in ('extra', 'special', 'tutorial'):
        return False
    if not isinstance(url, str) or not url.startswith(SITE_BASE_URL):
        return False
    rest = url[len(SITE_BASE_URL):]
    if type_ == 'extra':
        return rest.startswith('#brk-') and len(rest) > len('#brk-')
    if not re.fullmatch(
            r'[A-Za-z0-9._-]+(?:/[A-Za-z0-9._-]+)*\.html(?:#[^\s]*)?', rest):
        return False
    page = rest.split('#')[0]
    if '..' in page.split('/'):
        return False
    # R2-O145 residual: type must match target page.
    if type_ == 'tutorial':
        return bool(re.fullmatch(r'tutorial-[A-Za-z0-9._-]+\.html', page))
    return page in ('specials.html', 'buffett.html', 'nvidia.html')


def _resolve(root, page_name, target):
    """Resolve a local ref path to a filesystem path under the site root.

    Fragments hydrate into index.html, so their refs are root-relative.
    Absolute refs under the Pages project path resolve to the root too.
    """
    if target.startswith(SITE_BASE_PATH):
        target = '/' + target[len(SITE_BASE_PATH):]
    if target.startswith('/') or page_name.startswith('data/'):
        cand = root / target.lstrip('/')
    else:
        cand = (root / page_name).parent / target
    return Path(os.path.normpath(cand))


# ---- O108: structural schema checks for the six core JSON files ----
def _is_int(v):
    return isinstance(v, int) and not isinstance(v, bool)


def _is_str(v):
    return isinstance(v, str) and bool(v.strip())


def _schema_errors(name, data):
    """Return a list of structural problems (empty = valid).

    Types, element required fields, primary-key uniqueness and
    total/count reconciliation only; content correctness stays with
    the editorial review, not this gate.
    """
    errs = []

    def need(cond, msg):
        if not cond:
            errs.append(msg)

    def str_fields(obj, fields, where):
        if not isinstance(obj, dict):
            errs.append(where + ' must be an object')
            return False
        for f in fields:
            need(_is_str(obj.get(f)), f'{where}.{f} must be a non-empty string')
        return True

    def unique(values, where):
        vals = [v for v in values if _is_str(v)]
        need(len(vals) == len(set(vals)), where + ' must be unique')

    if not isinstance(data, dict):
        return [name + ' top level must be an object']
    if name == 'issues-manifest.json':
        need(_is_str(data.get('buildVersion')), 'buildVersion must be a string')
        issues = data.get('issues')
        need(isinstance(issues, list), 'issues must be a list')
        if isinstance(issues, list):
            need(_is_int(data.get('totalIssues'))
                 and data['totalIssues'] == len(issues),
                 'totalIssues must equal len(issues)')
            for i, it in enumerate(issues):
                if str_fields(it, ('issueId', 'date', 'sourcePath', 'viewId',
                                   'title'), f'issues[{i}]'):
                    need(bool(re.fullmatch(r'\d{4}-\d{2}-\d{2}', it['date'] or ''))
                         if _is_str(it.get('date')) else False,
                         f'issues[{i}].date must be YYYY-MM-DD')
                    for f in ('anchors', 'keys'):
                        need(isinstance(it.get(f), list)
                             and all(_is_str(x) for x in it[f]),
                             f'issues[{i}].{f} must be a list of strings')
                    need(_is_str(it.get('sha256')) and bool(re.fullmatch(
                        r'[0-9a-f]{64}', it['sha256'])),
                        f'issues[{i}].sha256 must be a sha256 hex digest')
            unique([i.get('issueId') for i in issues if isinstance(i, dict)],
                   'issues[].issueId')
            unique([i.get('date') for i in issues if isinstance(i, dict)],
                   'issues[].date')
            unique([i.get('sourcePath') for i in issues if isinstance(i, dict)],
                   'issues[].sourcePath')
        extras = data.get('extras')
        need(isinstance(extras, list), 'extras must be a list')
        if isinstance(extras, list):
            for i, it in enumerate(extras):
                if str_fields(it, ('moduleId', 'sourcePath'), f'extras[{i}]'):
                    need(isinstance(it.get('anchors'), list)
                         and all(_is_str(x) for x in it['anchors']),
                         f'extras[{i}].anchors must be a list of strings')
                    need(_is_str(it.get('sha256')) and bool(re.fullmatch(
                        r'[0-9a-f]{64}', it['sha256'])),
                        f'extras[{i}].sha256 must be a sha256 hex digest')
            unique([i.get('moduleId') for i in extras if isinstance(i, dict)],
                   'extras[].moduleId')
            unique([i.get('sourcePath') for i in extras if isinstance(i, dict)],
                   'extras[].sourcePath')
    elif name == 'search-index.json':
        need(_is_str(data.get('buildVersion')), 'buildVersion must be a string')
        entries = data.get('entries')
        need(isinstance(entries, list), 'entries must be a list')
        if isinstance(entries, list):
            need(_is_int(data.get('totalEntries'))
                 and data['totalEntries'] == len(entries),
                 'totalEntries must equal len(entries)')
            for i, it in enumerate(entries):
                if str_fields(it, ('type', 'anchorId', 'title', 'text'),
                              f'entries[{i}]'):
                    # date is a display label (issue date, collection
                    # name, or empty for extra modules): type only.
                    need(isinstance(it.get('date'), str),
                         f'entries[{i}].date must be a string')
            unique([i.get('anchorId') for i in entries if isinstance(i, dict)],
                   'entries[].anchorId')
    elif name == 'collections.json':
        need(_is_str(data.get('buildVersion')), 'buildVersion must be a string')
        for f in ('totalIssues', 'totalDates'):
            need(_is_int(data.get(f)), f + ' must be an integer')
        dates = data.get('dates')
        need(isinstance(dates, list) and all(_is_str(x) for x in dates or []),
             'dates must be a list of strings')
        if isinstance(dates, list):
            unique(dates, 'dates')
            need(not _is_int(data.get('totalDates'))
                 or data['totalDates'] == len(dates),
                 'totalDates must equal len(dates)')
        for f in ('files', 'lunarByDate', 'byDate'):
            need(isinstance(data.get(f), dict), f + ' must be an object')
        groups = data.get('groups')
        need(isinstance(groups, list), 'groups must be a list')
        if isinstance(groups, list):
            for i, g in enumerate(groups):
                if not str_fields(g, ('key', 'title'), f'groups[{i}]'):
                    continue
                rows = g.get('rows')
                need(isinstance(rows, list), f'groups[{i}].rows must be a list')
                if isinstance(rows, list):
                    need(_is_int(g.get('total')) and g['total'] == len(rows),
                         f'groups[{i}].total must equal len(rows)')
                    for j, r in enumerate(rows):
                        # sub may legitimately be empty (astronomy rows).
                        if str_fields(r, ('ds', 'title'),
                                      f'groups[{i}].rows[{j}]'):
                            need(isinstance(r.get('sub'), str),
                                 f'groups[{i}].rows[{j}].sub must be a string')
            unique([g.get('key') for g in groups if isinstance(g, dict)],
                   'groups[].key')
        for f, rows_key in (('anime', 'rows'), ('agent', 'rows'),
                            ('weeks', 'spans')):
            obj = data.get(f)
            need(isinstance(obj, dict), f + ' must be an object')
            if isinstance(obj, dict):
                rows = obj.get(rows_key)
                need(isinstance(rows, list), f'{f}.{rows_key} must be a list')
                if isinstance(rows, list):
                    need(_is_int(obj.get('total'))
                         and obj['total'] == len(rows),
                         f'{f}.total must equal len({rows_key})')
    elif name == 'updates-manifest.json':
        need(_is_str(data.get('buildVersion')), 'buildVersion must be a string')
        items = data.get('items')
        need(isinstance(items, list), 'items must be a list')
        if isinstance(items, list):
            for i, it in enumerate(items):
                if str_fields(it, ('id', 'type', 'title', 'url',
                                   'publishedAt', 'status'), f'items[{i}]'):
                    # O145: url must stay on the deployed site base
                    # and match its type's path shape.
                    need(_valid_update_url(it.get('type'), it.get('url')),
                         f'items[{i}].url must be a site-base URL '
                         'matching its type')
            unique([i.get('id') for i in items if isinstance(i, dict)],
                   'items[].id')
    elif name == 'rss-meta.json':
        channel = data.get('channel')
        need(isinstance(channel, dict), 'channel must be an object')
        if isinstance(channel, dict):
            str_fields(channel, ('title', 'link', 'description'), 'channel')
        order = data.get('order')
        need(isinstance(order, list) and all(_is_str(x) for x in order or []),
             'order must be a list of strings')
        items = data.get('items')
        need(isinstance(items, dict), 'items must be an object')
        # O108 residual: only hash/compare when every element is a
        # string; order=[{}] must fail structurally, not crash.
        if isinstance(order, list) and all(_is_str(x) for x in order):
            unique(order, 'order')
            if isinstance(items, dict):
                need(set(order) == set(items),
                     'order and items keys must reconcile exactly')
        if isinstance(items, dict):
            for k, v in items.items():
                str_fields(v, ('title', 'link', 'guid', 'pubDate'),
                           f'items[{k[:40]}]')
    elif name == 'sitemap-meta.json':
        home = data.get('home')
        need(isinstance(home, dict), 'home must be an object')
        if isinstance(home, dict):
            str_fields(home, ('loc', 'lastmod'), 'home')
        urls = data.get('urls')
        need(isinstance(urls, list), 'urls must be a list')
        if isinstance(urls, list):
            for i, it in enumerate(urls):
                str_fields(it, ('loc', 'lastmod'), f'urls[{i}]')
            unique([i.get('loc') for i in urls if isinstance(i, dict)],
                   'urls[].loc')
    return errs


def inspect(root, verify_report=True):
    failures = []
    warnings = []
    stats = {}

    def fail(code, msg):
        failures.append({'code': code, 'message': msg})

    def warn(code, msg):
        warnings.append({'code': code, 'message': msg})

    index = root / 'index.html'
    if not index.is_file():
        fail('missing_html', 'index.html missing')
        return failures, warnings, stats
    try:
        index_text = index.read_text(encoding='utf-8-sig')
    except (OSError, UnicodeError) as e:
        fail('html_read_error', str(e))
        return failures, warnings, stats
    page = SiteParser()
    try:
        page.feed(index_text)
    except ValueError as e:
        fail('html_read_error', str(e))
        return failures, warnings, stats
    stats['html_size_bytes'] = index.stat().st_size
    stats['id_count'] = len(page.ids)
    stats['anchor_count'] = len(page.anchors)
    if not ''.join(page.titles).strip():
        fail('missing_title', 'Missing HTML <title>')
    if not page.lang:
        warn('missing_lang', 'HTML lang attribute missing')
    if not page.charset:
        warn('missing_charset', 'HTML meta charset missing')
    if not page.viewport:
        warn('missing_viewport', 'Mobile viewport meta missing')
    ids = set(page.ids)
    # View slugs (latest/archive/anime/...) are router hashes backed by
    # view-<slug> panels; derive the whitelist from the panels present.
    view_slugs = {i[5:] for i in ids if i.startswith('view-')}

    # O106: real dynamic-route target sets. Issue dates come from the
    # manifest; section ids from the parsed fragments; brk- ids only
    # from <article id> in the extras fragments. A malformed manifest
    # yields an empty date set here and is failed by the O108 schema
    # check below, not silently trusted.
    issue_date_routes = set()
    try:
        _im = json.loads((root / 'data' / 'issues-manifest.json')
                         .read_text(encoding='utf-8'))
        if isinstance(_im, dict) and isinstance(_im.get('issues'), list):
            issue_date_routes = {i['date'] for i in _im['issues']
                           if isinstance(i, dict) and _is_str(i.get('date'))}
    except (OSError, UnicodeError, json.JSONDecodeError):
        pass
    fragment_ids = set()
    brk_ids = set()
    for sub in ('data/issues', 'data/extras'):
        d = root / sub
        if not d.is_dir():
            continue
        for f in sorted(d.glob('*.html')):
            try:
                text = f.read_text(encoding='utf-8-sig')
            except (OSError, UnicodeError):
                continue
            fragment_ids.update(re.findall(r'\bid="([^"]+)"', text))
            fragment_ids.update(re.findall(r"\bid='([^']+)'", text))
            if sub == 'data/extras':
                brk_ids.update(re.findall(
                    r'<article[^>]*\bid="([^"]+)"', text))

    def is_dynamic_route(frag):
        # Prefix classifies, the real set decides (O106). Bare slugs
        # (anime, breaking, latest...) are view panels without the
        # view- prefix, as the router accepts them.
        if frag in view_slugs:
            return True
        if ISSUE_DATE_ROUTE_RE.match(frag):
            return frag in issue_date_routes
        if frag.startswith('brk-'):
            return frag in brk_ids
        if SECTION_ROUTE_RE.match(frag):
            return frag in fragment_ids
        if frag.startswith('view-'):
            return frag[5:] in view_slugs
        return False

    duplicate = [(x, n) for x, n in Counter(page.ids).items() if n > 1]
    if duplicate:
        fail('duplicate_ids', f'{len(duplicate)} repeated IDs; examples: '
             + ', '.join(f'{x}({n})' for x, n in duplicate[:8]))
    missing = []
    for href in page.anchors:
        # Only same-page fragment hrefs. A JS-generated anchor or
        # cross-page links cannot be inferred here (cross-page is
        # checked in the unified anchor pass below).
        if href.startswith('#') and href != '#':
            frag = unquote(href[1:])
            if frag and frag not in ids and not is_dynamic_route(frag):
                missing.append(frag)
    if missing:
        warn('missing_internal_fragments',
             f'{len(missing)} links point to fragment IDs absent in static HTML; examples: '
             + ', '.join(sorted(set(missing))[:10]))
    stats['broken_static_fragment_links'] = len(missing)

    # O024: required-file set existence, before any glob/parse loop can
    # silently skip a missing file.
    required_files = (['data/' + name for name in REQUIRED_JSON]
                      + STANDALONE + ['404.html'])
    for rel in required_files:
        if not (root / rel).is_file():
            fail('missing_required_file', rel + ' missing (required file set)')
    for name in ('feed.xml', 'sitemap.xml', 'robots.txt'):
        if not (root / name).is_file():
            fail('missing_file', name + ' missing')

    # O025: authoritative buildVersion from the index meta.
    meta_versions = re.findall(
        r'<meta[^>]+name="build-version"[^>]+content="([^"]+)"', index_text)
    build_version = meta_versions[0] if meta_versions else None
    if not build_version:
        fail('missing_build_version',
             'index.html has no build-version meta (authoritative version)')
    elif len(set(meta_versions)) > 1:
        fail('version_mismatch',
             'index.html build-version metas disagree: '
             + ', '.join(sorted(set(meta_versions))))
    stats['buildVersion'] = build_version

    def check_version(source, value):
        if build_version and value != build_version:
            fail('version_mismatch',
                 f'{source} buildVersion {value!r} != index {build_version!r}')

    feed = root / 'feed.xml'
    if feed.is_file():
        try:
            tree = ET.parse(feed)
            rss_root = tree.getroot()
            channel = rss_root.find('channel')
            if rss_root.tag != 'rss':
                fail('rss_structure', 'Feed root element is not <rss>')
            elif not rss_root.get('version'):
                warn('rss_no_version', 'RSS version attribute missing')
            if channel is None:
                fail('rss_structure', 'RSS channel missing')
            else:
                for field in ('title', 'link', 'description'):
                    if not (channel.findtext(field) or '').strip():
                        warn('rss_channel_fields', 'RSS channel missing ' + field)
                items = channel.findall('item')
                stats['rss_items'] = len(items)
                if not items:
                    warn('rss_empty', 'RSS contains no items')
                links = []
                guids = []
                pubdates = []
                missing_pubdates = 0
                from email.utils import parsedate_to_datetime
                for item in items:
                    link = (item.findtext('link') or '').strip()
                    title = (item.findtext('title') or '').strip()
                    if not link or not title:
                        fail('rss_missing_fields', 'An RSS item lacks title or link')
                    if link:
                        links.append(link)
                        u = urlsplit(link)
                        if u.scheme not in ('http', 'https') or not u.netloc:
                            fail('rss_bad_link', 'RSS item link is not a valid URL: ' + link[:100])
                    guid = (item.findtext('guid') or '').strip()
                    if guid:
                        guids.append(guid)
                    # O107: pubDate is mandatory, parseable and
                    # timezone-aware (+0800 contract); a naive date
                    # (-0000 parses naive) fails structurally instead
                    # of crashing the ordering comparison.
                    pub = (item.findtext('pubDate') or '').strip()
                    if not pub:
                        missing_pubdates += 1
                    else:
                        try:
                            dt = parsedate_to_datetime(pub)
                        except (TypeError, ValueError, OverflowError):
                            fail('rss_bad_pubdate', 'Unparseable pubDate: ' + pub[:60])
                        else:
                            if dt is None or dt.tzinfo is None \
                                    or dt.utcoffset() is None:
                                fail('rss_naive_pubdate',
                                     'pubDate has no timezone offset '
                                     '(want +0800): ' + pub[:60])
                            else:
                                pubdates.append(dt.astimezone(timezone.utc))
                if len(links) != len(set(links)):
                    warn('rss_duplicate_links', 'Duplicate RSS item links')
                if guids and len(guids) != len(set(guids)):
                    fail('rss_duplicate_guids', 'Duplicate RSS GUIDs')
                if len(guids) < len(items):
                    warn('rss_missing_guids', f'{len(items) - len(guids)} RSS items lack GUID')
                if missing_pubdates:
                    fail('rss_missing_pubdate',
                         f'{missing_pubdates} RSS items lack pubDate')
                if pubdates != sorted(pubdates, reverse=True):
                    warn('rss_order', 'RSS pubDates are not in descending order')
        except ET.ParseError as e:
            fail('rss_invalid_xml', str(e))

    sitemap = root / 'sitemap.xml'
    if sitemap.is_file():
        try:
            tree = ET.parse(sitemap)
            ns = '{http://www.sitemaps.org/schemas/sitemap/0.9}'
            entries = []
            for url_el in tree.findall('.//' + ns + 'url'):
                loc = (url_el.findtext(ns + 'loc') or '').strip()
                lastmod = (url_el.findtext(ns + 'lastmod') or '').strip()
                entries.append((loc, lastmod))
            locs = [loc for loc, _ in entries]
            stats['sitemap_entries'] = len(locs)
            if not locs:
                fail('sitemap_empty', 'No sitemap URLs')
            if len(locs) != len(set(locs)):
                fail('sitemap_duplicate_loc', 'Duplicate sitemap loc entries')
            issue_dates = []
            for loc, lastmod in entries:
                u = urlsplit(loc)
                if u.scheme not in ('http', 'https') or not u.netloc:
                    fail('sitemap_bad_url', 'Invalid sitemap URL: ' + loc[:100])
                # lastmod legality: present, strict YYYY-MM-DD, real
                # calendar date, not earlier than the issue date the
                # loc points at.
                if not lastmod:
                    fail('sitemap_missing_lastmod', 'Sitemap entry lacks lastmod: ' + loc[:100])
                    continue
                lm_date = None
                if re.fullmatch(r'\d{4}-\d{2}-\d{2}', lastmod):
                    try:
                        lm_date = date.fromisoformat(lastmod)
                    except ValueError:
                        lm_date = None
                if lm_date is None:
                    fail('sitemap_bad_lastmod',
                         'Invalid sitemap lastmod (want YYYY-MM-DD): ' + lastmod[:40])
                    continue
                if lm_date > date.today():
                    warn('sitemap_future_lastmod', 'Sitemap lastmod in future: ' + lastmod)
                frag_date = None
                if re.fullmatch(r'\d{4}-\d{2}-\d{2}', u.fragment or ''):
                    try:
                        frag_date = date.fromisoformat(u.fragment)
                    except ValueError:
                        frag_date = None
                if frag_date:
                    issue_dates.append(frag_date)
                    if lm_date < frag_date:
                        fail('sitemap_lastmod_before_issue',
                             f'Sitemap lastmod {lastmod} earlier than issue date '
                             f'{u.fragment}: ' + loc[:100])
            # Homepage lastmod must not lag the latest issue date.
            if issue_dates:
                latest_issue = max(issue_dates)
                for loc, lastmod in entries:
                    u = urlsplit(loc)
                    if u.fragment:
                        continue
                    if u.path.rstrip('/').endswith('bosen-morning-briefing') or u.path in ('', '/'):
                        if re.fullmatch(r'\d{4}-\d{2}-\d{2}', lastmod or ''):
                            try:
                                if date.fromisoformat(lastmod) < latest_issue:
                                    fail('sitemap_home_lastmod_stale',
                                         f'Homepage lastmod {lastmod} earlier than '
                                         f'latest issue {latest_issue.isoformat()}')
                            except ValueError:
                                pass
            for name in STANDALONE:
                if (root / name).is_file() and not any(loc.endswith('/' + name) for loc in locs):
                    warn('sitemap_missing_standalone', name + ' not in sitemap.xml')
        except ET.ParseError as e:
            fail('sitemap_invalid_xml', str(e))

    if not page.masthead:
        warn('missing_h1', 'No <h1> in index.html')
    if len([t for t in page.titles if t.strip()]) > 1:
        warn('multiple_titles', 'Multiple <title> elements in index.html')
    if page.dup_attrs:
        fail('duplicate_attributes',
             'Repeated attributes: ' + ', '.join(sorted(set(page.dup_attrs))[:8]))

    # Standalone pages + 404 (split architecture coverage). Missing
    # pages were already failed by the required-set check (O024); here
    # they are simply not parsed.
    pages = [('index.html', page, 'index')]
    page_texts = {'index.html': index_text}
    for name in STANDALONE + ['404.html']:
        f = root / name
        if not f.is_file():
            continue
        try:
            text = f.read_text(encoding='utf-8-sig')
        except (OSError, UnicodeError) as e:
            fail('html_read_error', name + ': ' + str(e))
            continue
        sp = SiteParser()
        try:
            sp.feed(text)
        except ValueError as e:
            fail('html_read_error', name + ': ' + str(e))
            continue
        pages.append((name, sp, 'standalone'))
        page_texts[name] = text
        if not ''.join(sp.titles).strip():
            fail('missing_title', name + ' missing <title>')
        dups = [x for x, n in Counter(sp.ids).items() if n > 1]
        if dups:
            fail('duplicate_ids', name + ' repeated IDs: ' + ', '.join(dups[:8]))
        if sp.dup_attrs:
            fail('duplicate_attributes',
                 name + ' repeated attributes: ' + ', '.join(sorted(set(sp.dup_attrs))[:8]))
    stats['html_pages_checked'] = len(pages)

    # O-939: cover the split-architecture fragments too, not just whole
    # pages — a duplicate id or a dead local resource inside an issue /
    # extra fragment is invisible to the index-only checks above.
    # Fragment resource refs resolve against the site root (they are
    # hydrated into index.html), not against data/issues/ or data/extras/.
    # Ids must be unique within a fragment and across fragments (panels
    # can be co-loaded); overlap with index.html is by design (the latest
    # issue and extra placeholders are inlined there) and not checked.
    fragment_files = []
    for sub in ('data/issues', 'data/extras'):
        d = root / sub
        if d.is_dir():
            fragment_files.extend(sorted(d.glob('*.html')))
    fragment_id_owner = {}
    for f in fragment_files:
        rel = str(f.relative_to(root))
        try:
            text = f.read_text(encoding='utf-8-sig')
        except (OSError, UnicodeError) as e:
            fail('html_read_error', rel + ': ' + str(e))
            continue
        if not text.strip():
            fail('empty_fragment', rel + ' is empty')
            continue
        fp = SiteParser()
        try:
            fp.feed(text)
        except ValueError as e:
            fail('html_read_error', rel + ': ' + str(e))
            continue
        dups = [x for x, n in Counter(fp.ids).items() if n > 1]
        if dups:
            fail('duplicate_ids', rel + ' repeated IDs: ' + ', '.join(dups[:8]))
        for fid in set(fp.ids):
            owner = fragment_id_owner.setdefault(fid, rel)
            if owner != rel:
                fail('duplicate_ids', f'ID {fid} in both {owner} and {rel}')
        if fp.dup_attrs:
            fail('duplicate_attributes',
                 rel + ' repeated attributes: ' + ', '.join(sorted(set(fp.dup_attrs))[:8]))
        pages.append((rel, fp, 'fragment'))
    stats['fragment_files_checked'] = len(fragment_files)

    # Unified resource + anchor pass (O026/O027).
    known_ids = {name: set(pg.ids) for name, pg, _ in pages}
    parsed_cache = {}

    def target_ids(cand):
        """Ids of a local .html target, parsing on demand; None if the
        target is not a readable file (existence is reported by the
        resource check, not duplicated here)."""
        key = str(cand)
        if key in parsed_cache:
            return parsed_cache[key]
        result = None
        try:
            rel = str(cand.relative_to(root))
        except ValueError:
            rel = None
        if rel in known_ids:
            result = known_ids[rel]
        elif cand.is_file():
            tp = SiteParser()
            try:
                tp.feed(cand.read_text(encoding='utf-8-sig'))
                result = set(tp.ids)
            except (OSError, UnicodeError, ValueError):
                result = None
        parsed_cache[key] = result
        return result

    missing_res = []
    invalid_res = []
    broken_anchors = []
    unsafe_refs = []
    blank_no_noopener = []
    for name, pg, kind in pages:
        own_ids = set(pg.ids)
        blank_no_noopener.extend(name + ' -> ' + h
                                 for h in pg.blank_no_noopener)
        for ref in pg.resources:
            ref = ref.strip()
            if not ref:
                continue
            # O144: URL safety is judged separately from existence;
            # an executable scheme is never a "missing resource".
            bad_scheme = _unsafe_scheme(ref)
            if bad_scheme:
                unsafe_refs.append(f'{name} -> {bad_scheme}:...')
                continue
            norm = _normalise_ref(ref)
            if norm.startswith('#'):
                continue
            parts = urlsplit(norm)
            if parts.scheme.lower() in ALLOWED_URL_SCHEMES \
                    or norm.lower().startswith('data:image/'):
                continue
            target = unquote(parts.path)
            if not target:
                continue
            cand = _resolve(root, name, target)
            # A ref to the site root (or a directory index) means
            # index.html; any other directory target is invalid (O027).
            if cand.is_dir() and (target.endswith('/') or target in ('.', './')):
                cand = cand / 'index.html'
            if not cand.exists():
                missing_res.append(name + ' -> ' + ref)
            elif not cand.is_file() or cand.stat().st_size == 0:
                invalid_res.append(name + ' -> ' + ref)
        for href in pg.anchors:
            href = href.strip()
            if not href or href == '#':
                continue
            if href.startswith('#'):
                # Pure fragment: standalone pages resolve against their
                # own ids only (no router there); fragments hydrate
                # into index, so own + index ids + dynamic routes.
                # Index itself is covered by the warn check above.
                if kind == 'index':
                    continue
                frag = unquote(href[1:])
                if not frag:
                    continue
                if kind == 'standalone':
                    if frag not in own_ids:
                        broken_anchors.append(name + ' -> ' + href)
                elif frag not in own_ids and frag not in ids \
                        and not is_dynamic_route(frag):
                    broken_anchors.append(name + ' -> ' + href)
                continue
            parts = urlsplit(href)
            if parts.scheme in ('http', 'https') or not parts.fragment:
                continue
            target = unquote(parts.path)
            if not target:
                continue
            cand = _resolve(root, name, target)
            if cand.is_dir():
                cand = cand / 'index.html'
            frag = unquote(parts.fragment)
            tids = target_ids(cand)
            if tids is None:
                continue  # missing target already failed as resource
            if frag in tids:
                continue
            # Dynamic routes only exist on the index router.
            try:
                is_index = cand.relative_to(root) == Path('index.html')
            except ValueError:
                is_index = False
            if is_index and is_dynamic_route(frag):
                continue
            broken_anchors.append(name + ' -> ' + href)
    if missing_res:
        fail('missing_resources',
             f'{len(missing_res)} local resources missing; examples: '
             + ', '.join(sorted(set(missing_res))[:10]))
    if invalid_res:
        fail('invalid_resources',
             f'{len(invalid_res)} local resources are not non-empty files; examples: '
             + ', '.join(sorted(set(invalid_res))[:10]))
    if broken_anchors:
        fail('broken_anchors',
             f'{len(broken_anchors)} anchor links point to absent fragment IDs; examples: '
             + ', '.join(sorted(set(broken_anchors))[:10]))
    if unsafe_refs:
        fail('unsafe_url_scheme',
             f'{len(unsafe_refs)} resource refs use a scheme outside '
             'the allowlist; examples: '
             + ', '.join(sorted(set(unsafe_refs))[:10]))
    if blank_no_noopener:
        fail('missing_noopener',
             f'{len(blank_no_noopener)} target=_blank links lack '
             'rel=noopener; examples: '
             + ', '.join(sorted(set(blank_no_noopener))[:10]))
    stats['unsafe_url_scheme'] = len(unsafe_refs)
    stats['missing_noopener'] = len(blank_no_noopener)
    stats['missing_resources'] = len(missing_res)
    stats['invalid_resources'] = len(invalid_res)
    stats['broken_anchors'] = len(broken_anchors)

    # robots.txt content, not mere existence.
    robots = root / 'robots.txt'
    if robots.is_file():
        txt = robots.read_text(encoding='utf-8', errors='replace')
        if not txt.strip():
            fail('robots_empty', 'robots.txt is empty')
        elif re.search(r'(?im)^\s*Disallow:\s*/\s*$', txt):
            fail('robots_disallow_all', 'robots.txt disallows the whole site')

    # Current data layer JSON (data/*.json), syntax + known required
    # keys. Required-set existence was checked above (O024); this loop
    # validates whatever is present, including non-required JSON.
    json_files = sorted((root / 'data').glob('*.json')) if (root / 'data').is_dir() else []
    parsed_core = {}
    for jsonfile in json_files:
        try:
            data = json.loads(jsonfile.read_text(encoding='utf-8'))
        except (OSError, UnicodeError, json.JSONDecodeError) as e:
            fail('invalid_json', str(jsonfile.relative_to(root)) + ': ' + str(e))
            continue
        if jsonfile.name in REQUIRED_JSON:
            parsed_core[jsonfile.name] = data
        for key in REQUIRED_JSON.get(jsonfile.name, ()):
            if not isinstance(data, dict) or key not in data:
                fail('json_missing_key', jsonfile.name + ' missing required key ' + key)
        # O108: structural schema for the six core JSON files.
        if jsonfile.name in REQUIRED_JSON:
            errs = _schema_errors(jsonfile.name, data)
            if errs:
                fail('json_schema',
                     jsonfile.name + ' schema: ' + '; '.join(errs[:8])
                     + (f' (+{len(errs) - 8} more)' if len(errs) > 8 else ''))
        if jsonfile.name in DERIVED_JSON and isinstance(data, dict):
            check_version('data/' + jsonfile.name, data.get('buildVersion'))
    stats['json_files'] = len(json_files)
    if not json_files:
        warn('structured_data_not_present', 'No data/*.json found')

    # O025: JS header version literals + integrity manifest.
    for rel, var in (('assets/js/app.js', '__APP_JS_VERSION__'),
                     ('assets/js/search.js', '__SEARCH_JS_VERSION__')):
        f = root / rel
        if not f.is_file():
            fail('missing_version_source', rel + ' missing (version cross-check)')
            continue
        m = re.search(r'window\.' + var + r'\s*=\s*"([^"]+)"',
                      f.read_text(encoding='utf-8', errors='replace'))
        if not m:
            fail('missing_version_source', rel + ' has no ' + var + ' literal')
        else:
            check_version(rel, m.group(1))
    integrity = root / 'build-meta' / 'integrity-manifest.json'
    if not integrity.is_file():
        fail('missing_version_source',
             'build-meta/integrity-manifest.json missing (version cross-check)')
    else:
        try:
            idata = json.loads(integrity.read_text(encoding='utf-8'))
        except (OSError, UnicodeError, json.JSONDecodeError) as e:
            fail('invalid_json', 'build-meta/integrity-manifest.json: ' + str(e))
            idata = None
        if idata is not None:
            check_version('build-meta/integrity-manifest.json',
                          idata.get('buildVersion') if isinstance(idata, dict) else None)
            # O105: re-verify every listed file byte for byte, and
            # reconcile against the dynamic core coverage set so a
            # deleted record cannot bypass the check.
            records = idata.get('files') if isinstance(idata, dict) else None
            if not isinstance(records, list):
                fail('integrity_manifest_structure',
                     'integrity-manifest.json files must be a list')
                records = []
            listed = {}
            bad_paths = []
            mismatches = []
            for rec in records:
                if not isinstance(rec, dict) or not _is_str(rec.get('path')):
                    bad_paths.append(repr(rec)[:60])
                    continue
                rel = rec['path']
                parts = rel.split('/')
                if rel.startswith('/') or '\\' in rel or '..' in parts \
                        or '' in parts or '.' in parts:
                    bad_paths.append(rel)
                    continue
                if rel in listed:
                    bad_paths.append(rel + ' (duplicate)')
                    continue
                listed[rel] = rec
                target = root / rel
                if not target.is_file():
                    mismatches.append(rel + ' listed but missing on disk')
                    continue
                blob = target.read_bytes()
                if not _is_int(rec.get('bytes')) or rec['bytes'] != len(blob):
                    mismatches.append(
                        f"{rel} bytes {rec.get('bytes')!r} != {len(blob)}")
                if not _is_str(rec.get('sha256')) \
                        or rec['sha256'] != hashlib.sha256(blob).hexdigest():
                    mismatches.append(rel + ' sha256 mismatch')
                if 'md5' in rec and rec['md5'] != hashlib.md5(blob).hexdigest():
                    mismatches.append(rel + ' md5 mismatch')
            if bad_paths:
                fail('integrity_manifest_structure',
                     'invalid integrity paths: '
                     + ', '.join(sorted(set(bad_paths))[:10]))
            if mismatches:
                fail('integrity_mismatch',
                     f'{len(mismatches)} integrity records do not match '
                     'the files on disk; examples: '
                     + ', '.join(sorted(set(mismatches))[:10]))
            coverage = {'index.html', '404.html',
                        'assets/js/app.js', 'assets/js/search.js',
                        'assets/js/update-notice.js', 'assets/css/main.css'}
            coverage.update(STANDALONE)
            # O105 residual: static core aligned with build.mjs
            # trackedFiles; existence-gated so miniature fixtures
            # without these files are not forced to list them.
            static_core = (
                'feed.xml', 'sitemap.xml', 'robots.txt',
                'src/index.template.html', 'manifest.webmanifest',
                'assets/css/themes.css', 'assets/css/flcalc.css',
                'data/anime-archive.json', 'favicon-32.png',
                'icon-192.png', 'icon-512.png',
                'icon-maskable-512.png', 'apple-touch-icon.png',
                'moments-header.png')
            coverage.update(rel for rel in static_core
                            if (root / rel).is_file())
            parts_dir = root / 'assets' / 'js' / 'parts'
            if parts_dir.is_dir():
                coverage.update(
                    'assets/js/parts/' + f.name
                    for f in parts_dir.glob('part-*.js') if f.is_file())
            images_dir = root / 'images'
            if images_dir.is_dir():
                coverage.update('images/' + f.name
                                for f in images_dir.iterdir()
                                if f.is_file())
            coverage.update('data/' + name for name in REQUIRED_JSON)
            im = parsed_core.get('issues-manifest.json')
            if isinstance(im, dict):
                for key in ('issues', 'extras'):
                    if isinstance(im.get(key), list):
                        coverage.update(
                            i['sourcePath'] for i in im[key]
                            if isinstance(i, dict)
                            and _is_str(i.get('sourcePath')))
            um = parsed_core.get('updates-manifest.json')
            if isinstance(um, dict) and isinstance(um.get('items'), list):
                for it in um['items']:
                    if isinstance(it, dict) and _is_str(it.get('url')):
                        tail = urlsplit(it['url']).path.rsplit('/', 1)[-1]
                        if tail.endswith('.html'):
                            coverage.add(tail)
            missing_entries = sorted(coverage - set(listed))
            if missing_entries:
                fail('missing_integrity_entry',
                     f'{len(missing_entries)} core files absent from '
                     'integrity-manifest.json; examples: '
                     + ', '.join(missing_entries[:10]))
            stats['integrity_files_checked'] = len(listed)

    # O025: update-notice ?v= stamp is a content hash, not buildVersion;
    # recompute sha256(file)[:8] exactly as build.mjs stamps it.
    notice = root / 'assets/js/update-notice.js'
    stamps = {}
    for name, text in page_texts.items():
        found = re.findall(r'update-notice\.js\?v=([0-9a-f]+)', text)
        if found:
            stamps[name] = found
    if len(stamps.get('index.html', [])) != 1:
        fail('update_notice_stamp',
             'index.html must carry exactly one update-notice.js?v= stamp, found '
             + str(len(stamps.get('index.html', []))))
    if stamps:
        if not notice.is_file():
            fail('missing_version_source',
                 'assets/js/update-notice.js missing but pages carry its stamp')
        else:
            expect = hashlib.sha256(notice.read_bytes()).hexdigest()[:8]
            for name, found in stamps.items():
                for stamp in found:
                    if stamp != expect:
                        fail('update_notice_stamp_mismatch',
                             f'{name} update-notice stamp {stamp} != '
                             f'sha256(update-notice.js)[:8] {expect}')


    # R2-O058: public-repo sensitive-word gate (internal details must not
    # enter the public repo). Scan docs that ship publicly.
    SENSITIVE = [
        (r'[\w.+-]+@gmail\.com', 'gmail address'),
        (r'\bp[0-9a-f]{12}\b', 'browser profile id'),
        (r'会员[^\n]{0,12}到期|到期[^\n]{0,12}插件|私有插件', 'subscription/plugin detail'),
        (r'task_id|Environment 1|单窗口保活', 'session mechanics'),
    ]
    # O147: derived JSON/JS/XML/CSS and code files ship publicly too;
    # scan every shipped text suffix. Only this gate script itself is
    # excluded (its pattern literals would self-match).
    scan = []
    for pat in ('**/*.md', '**/*.html', '**/*.json', '**/*.js',
                '**/*.mjs', '**/*.xml', '**/*.css', '**/*.yml',
                '**/*.yaml', '**/*.txt', '**/*.webmanifest', '**/*.py'):
        scan.extend(p for p in root.glob(pat)
                    if '.git' not in p.parts
                    and 'node_modules' not in p.parts
                    and str(p.relative_to(root)) != 'scripts/site_quality.py')
    for doc in sorted(set(scan)):
        rel = str(doc.relative_to(root))
        if doc.is_file():
            text = doc.read_text(encoding='utf-8', errors='ignore')
            for pat, label in SENSITIVE:
                if re.search(pat, text):
                    fail('public_sensitive_detail',
                         f'{rel} contains {label} (internal detail, '
                         'move to private records)')

    # O021: committed quality report must describe the current
    # artifacts. Old-format reports (no buildVersion/generatedAt) and
    # stats drift both count as stale; regenerate + re-run to pass.
    report_file = root / 'quality-report.json'
    if not verify_report:
        pass  # R2-O060 generate mode: stale old report is not a failure
    elif not report_file.is_file():
        fail('missing_quality_report',
             'quality-report.json missing (committed acceptance evidence)')
    else:
        try:
            report = json.loads(report_file.read_text(encoding='utf-8'))
        except (OSError, UnicodeError, json.JSONDecodeError) as e:
            fail('invalid_quality_report', 'quality-report.json: ' + str(e))
            report = None
        if not isinstance(report, dict):
            fail('invalid_quality_report',
                 'quality-report.json top level must be an object')
        else:
            stale = []
            if report.get('buildVersion') != build_version:
                stale.append(f"buildVersion {report.get('buildVersion')!r} "
                             f"!= index {build_version!r}")
            if report.get('result') != 'pass':
                stale.append(f"result {report.get('result')!r} != 'pass'")
            if report.get('failures') != []:
                stale.append('failures must be present and empty list')
            if report.get('warnings') != []:
                stale.append('warnings must be present and empty list')
            # R2-O188: generatedAt must be an ISO8601 timestamp with
            # timezone (generator emits UTC isoformat), not merely
            # non-empty. Freshness is not required: the timestamp
            # alone never proves a run happened.
            gen_at = report.get('generatedAt')
            if not gen_at:
                stale.append('generatedAt missing (old-format report)')
            elif not isinstance(gen_at, str):
                stale.append(f'generatedAt {gen_at!r} is not a string')
            else:
                try:
                    parsed = datetime.fromisoformat(
                        gen_at[:-1] + '+00:00' if gen_at.endswith('Z')
                        else gen_at)
                except ValueError:
                    stale.append(
                        f'generatedAt {gen_at!r} is not ISO8601')
                else:
                    if parsed.tzinfo is None:
                        stale.append(
                            f'generatedAt {gen_at!r} lacks timezone')
            rstats = report.get('stats') if isinstance(report.get('stats'), dict) else {}
            for key in sorted(set(stats) | set(rstats)):
                if rstats.get(key) != stats.get(key):
                    stale.append(f'stats.{key} {rstats.get(key)!r} != {stats.get(key)!r}')
            if stale:
                fail('stale_quality_report',
                     'quality-report.json does not match current artifacts '
                     '(regenerate with site_quality.py and re-run): '
                     + '; '.join(stale[:8]))
    return failures, warnings, stats


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--root', default='.')
    ap.add_argument('--report', default=None,
                    help='default: <root>/quality-report.json (R2-O061)')
    mode = ap.add_mutually_exclusive_group()
    mode.add_argument('--write-report', action='store_true',
                    help='generate mode: write fresh report, do not fail on stale old report (R2-O060)')
    mode.add_argument('--verify-report', action='store_true',
                    help='verify mode (default): read-only check of committed report')
    ap.add_argument('--strict', action='store_true',
                    help='Also fail on warnings (CI runs with --strict; O-940)')
    args = ap.parse_args()
    root = Path(args.root)
    failures, warnings, stats = inspect(root, verify_report=not args.write_report)
    payload = {
        'result': 'fail' if failures or (args.strict and warnings)
                  else 'pass_with_warnings' if warnings else 'pass',
        # O021: anchor the report to the build it describes.
        'buildVersion': stats.get('buildVersion'),
        'generatedAt': datetime.now(timezone.utc).isoformat(timespec='seconds'),
        'failures': failures,
        'warnings': warnings,
        'stats': stats,
        'scope': 'offline structural checks only; not news fact-check or browser QA',
    }
    report_path = Path(args.report) if args.report else root / 'quality-report.json'
    if args.write_report:
        report_path.write_text(
            json.dumps(payload, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(json.dumps(payload, ensure_ascii=False, indent=2))
    return int(bool(failures or (args.strict and warnings)))


if __name__ == '__main__':
    sys.exit(main())
