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
# JS-router hashes that are valid without a matching static id (O026):
# issue date, extra (brk-), section (dMMDD-slug) and view panel ids.
DYNAMIC_ROUTE_RE = re.compile(
    r'^(\d{4}-\d{2}-\d{2}|brk-[a-z0-9-]+|d\d{4}-.+|view-.+)$', re.I)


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

    def handle_endtag(self, tag):
        if tag == 'title':
            self.in_title = False

    def handle_data(self, data):
        if self.in_title:
            self.titles.append(data)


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

    def is_dynamic_route(frag):
        return bool(DYNAMIC_ROUTE_RE.match(frag)) or frag in view_slugs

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
                    pub = (item.findtext('pubDate') or '').strip()
                    if pub:
                        try:
                            pubdates.append(parsedate_to_datetime(pub))
                        except (TypeError, ValueError):
                            fail('rss_bad_pubdate', 'Unparseable pubDate: ' + pub[:60])
                if len(links) != len(set(links)):
                    warn('rss_duplicate_links', 'Duplicate RSS item links')
                if guids and len(guids) != len(set(guids)):
                    fail('rss_duplicate_guids', 'Duplicate RSS GUIDs')
                if len(guids) < len(items):
                    warn('rss_missing_guids', f'{len(items) - len(guids)} RSS items lack GUID')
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
    for name, pg, kind in pages:
        own_ids = set(pg.ids)
        for ref in pg.resources:
            ref = ref.strip()
            if not ref or ref.startswith(('#', 'data:', 'mailto:', 'tel:', 'javascript:')):
                continue
            parts = urlsplit(ref)
            if parts.scheme in ('http', 'https'):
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
    for jsonfile in json_files:
        try:
            data = json.loads(jsonfile.read_text(encoding='utf-8'))
        except (OSError, UnicodeError, json.JSONDecodeError) as e:
            fail('invalid_json', str(jsonfile.relative_to(root)) + ': ' + str(e))
            continue
        for key in REQUIRED_JSON.get(jsonfile.name, ()):
            if not isinstance(data, dict) or key not in data:
                fail('json_missing_key', jsonfile.name + ' missing required key ' + key)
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
            check_version('build-meta/integrity-manifest.json',
                          idata.get('buildVersion') if isinstance(idata, dict) else None)
        except (OSError, UnicodeError, json.JSONDecodeError) as e:
            fail('invalid_json', 'build-meta/integrity-manifest.json: ' + str(e))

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
    scan = []
    for pat in ('**/*.md', '**/*.html'):
        scan.extend(p for p in root.glob(pat)
                    if '.git' not in p.parts and 'node_modules' not in p.parts)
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
            if not report.get('generatedAt'):
                stale.append('generatedAt missing (old-format report)')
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
