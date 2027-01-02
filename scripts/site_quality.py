#!/usr/bin/env python3
"""Read-only, offline structural checks for the Yu Meng GitHub Pages website.

- .ttl whole-paragraph bold gate (2026-12-19 fix, 2026-12-22 recurrence):
  every <p class="ttl"> in data/issues/*.html must keep direct bold text
  (outside ttl-meta descendants; ttl-body/ttl-meta-line are siblings)
  at most 52 chars. Title stays bold, metadata goes to ttl-meta, body
  text to ttl-body. A longer direct-bold run fails as
  ttl_whole_paragraph_bold in every mode, strict included. Only .ttl is
  checked; .q English long quotations (028/029) are intentional display
  quotes and are not in scope.
- .wx-cond whole-paragraph bold gate (2026-12-26, Bosen phone check):
  wx-cond is the bold front line (complete first sentence: condition +
  high + source parenthesis + tonight), at most 120 visible chars;
  overflow belongs in .wx-detail (regular weight, folded) and the
  humidity/wind/AQI/sunrise sentence in dl rows. Longer fails as
  wx_cond_whole_paragraph_bold in every mode, strict included. A card
  with .wx-detail whose cond carries no tonight/source/temp marker
  fails as wx_cond_front_incomplete (2026-12-26 restore: the first
  fix cut cond to an 8-29 char shell); the two 040 cards whose whole
  first sentence is short are the only stock exceptions.

Machine guards (2026-12-22, partition 2): hard fail in every mode for
ai-note residue in index.html, duplicated latest-issue colophon issue
marker, domestic/international numbered title prefixes, orphan issue
columns (suffix outside the five pillars parsed from
assets/js/parts/part-21.js LOGICAL_CHAPTERS), orphan root standalone
pages (not on specials.html cards and not whitelisted), latest-issue
missing-temperature text, markdown rule residue paragraphs, checklist
checkbox/header count drift (613/583/30), and .q/.carb whole-paragraph
bold (.carb at the .ttl threshold 52, measured max 47; .q at 140
because the measured max is 123 for the intentional 028/029 English
display quotes, so 52 would false-fail history).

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
  the homepage lastmod equals max(latest issue date, every recorded
  contentModifiedAt) (R2-O191: the homepage carries all issues, so a
  historical correction moves it even without a new issue).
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

R2 batch 42 (O189-O192) hardening:
- O189: issues-manifest fragment sha256 records are cross-verified
  against the actual fragment files on disk (fragment_hash_mismatch),
  closing the gap between the runtime loader hash and the offline
  integrity manifest.
- O190: the two remaining authoritative business inputs
  (data/rss-extras-meta.json, build-meta/extract-manifest.json) join
  the integrity core coverage set when present on disk.
- O192: quality-report.json binds integrityManifestSha256 (sha256 of
  the integrity-manifest file bytes); verify mode recomputes it and
  a missing/mismatched field counts as stale.

R2 batch 43 (O193-O197) hardening:
- O193/O196: collections dates reconcile exactly with issue dates
  both ways; weeks form a disjoint partition of all issue dates
  with Monday-Sunday bounds and exactly one latest week.
- O194/O195: search entries are cross-verified by type against
  issues-manifest, issue/extra fragments and collections rows
  (anchor, issueId, title, ds, group, moreBtnId recomputed), so a
  well-formed but wrong reference cannot pass offline.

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

R2 batch 47 (O208-O211) hardening:
- O208/O209/O210: derived data is reconciled three layers deep --
  issue fragments are re-extracted with the builder's own rules
  (pregenExtractIssue / pregenKeyItems / search section text ported
  below) and collections rows, week keyItems and issue-section
  search title/text must match the fragments, not merely each
  other, so tampering both derived layers consistently still fails.
- O211: weeks days elements are type-guarded before any sorted()/
  set() arithmetic; non-string or invalid days produce a
  structured derived_data_mismatch, never an uncaught TypeError.
  Search-entry anchor/date/module lookups are guarded the same way.

R2 batch 48 (O212-O215) hardening:
- O212: static core split REQUIRED (unconditional coverage; missing
  file or record hard-fails) vs OPTIONAL (themes.css only, historic
  absence); deleting file+record no longer bypasses.
- O213: images coverage recurses subdirectories (rglob, POSIX rel).
- O214: update-notice stamp exactly once on all five carrier pages.
- O215: quality-report binds checkerSha256 (Path(__file__) bytes);
  missing/mismatched counts stale.

R2 batch 45 (O200-O203) hardening:
- O201/O202: zero-CDN gate in the formal checker (previously only
  the manual verify-parity tool, double-quote-only): static asset
  refs (script/link/img/source/video/audio/iframe/embed src, href,
  srcset candidates) must not point at an external origin, CSS
  url() must not be external, and shipped JS must not reference
  external URLs or known CDN hosts (own site origin excepted).
  Ordinary <a> content links are not static assets and stay exempt.

R2 batch 56 (O251-O255) hardening:
- O251: RSS root version must be exactly "2.0" (hard fail).
- O252 (with O107): item pubDate and channel lastBuildDate must
  parse as RFC 2822 with utcoffset exactly +08:00.
- O253: feed channel/item/permalink-guid URLs and sitemap locs
  must belong to SITE_BASE_URL with the shipped route shapes
  (feed #YYYY-MM-DD / #brk-<slug>; sitemap home + 5 standalone).
- O254 (with O191): sitemap homepage loc == SITE_BASE_URL must
  exist exactly once; its lastmod keeps the O191 contract.
- O255: sitemap root must be {sitemap ns}urlset and entries are
  its direct ns:url children only.

R2 batch 79 (O351-O354) hardening:
- O353 (with O201/O202): the formal zero-CDN gate also scans
  inline <script> blocks on the five standalone pages + 404.html
  for resource-loading calls (fetch / XHR open / dynamic script
  src and kin) whose literal or constant-resolved URL is
  non-relative and outside SITE_BASE_URL; verify-parity stays a
  historical V5 tool with its §7 claim scope-limited (O351),
  its site-ownership test parses URLs instead of prefix-matching
  (O352), and its getIds matches the current id contract (O354).

R2 batch 65 (O292) hardening:
- O292: tutorial chapter anchors are frozen explicit ids in the
  HTML (tut-sec-<ver>-...), never positional runtime ids, so
  inserting a chapter cannot silently retarget old links. Every
  h2/h3 inside the three version bodies (#tut-a/#tut-b/#tut-c)
  must carry a non-empty, page-unique explicit id; a missing body,
  a heading without an id, or a duplicated heading id hard-fails
  as tutorial_heading_id.
"""
import argparse
from collections import Counter
from datetime import date, datetime, timedelta, timezone
import hashlib
from html.parser import HTMLParser
import json
import os
from pathlib import Path
import re
import struct
import sys
from urllib.parse import unquote, urljoin, urlsplit
import xml.etree.ElementTree as ET

STANDALONE = ['specials.html', 'buffett.html', 'nvidia.html', 'maeda.html', 'huining.html', 'kyoani.html', 'harbin-pork.html', 'skills-sh.html', 'declaude.html', 'google-blackfriday.html', 'horse-goat.html', 'hongmao.html', 'year2026.html',
              'tutorial-antigravity.html', 'tutorial-codex.html', 'tutorial-google.html', 'tutorial-muse.html', 'tutorial-six-platforms.html', 'tutorial-agent-platform.html', 'anime-archive.html']
REQUIRED_JSON = {'issues-manifest.json': ('buildVersion', 'issues'),
                 'search-index.json': ('buildVersion', 'shards'),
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
# Mirror of build.mjs SEARCH_TEXT_MAX_CHARS: search entry body text
# is truncated to this many Unicode code points (title/anchor kept)
# so search-index.json stays under the push-files batch limit.
SEARCH_TEXT_MAX_CHARS = 600
# R2-O253: shipped feed/sitemap route shapes. Feed items are hash
# routes on the homepage; sitemap lists the homepage plus the five
# standalone pages (O143 scheme A). Anything else -- foreign
# domain, same-domain unknown page, hash sitemap entry -- fails.
FEED_ITEM_ROUTE_RE = re.compile(
    r'#(?:\d{4}-\d{2}-\d{2}|brk-[A-Za-z0-9][A-Za-z0-9._-]*)$')
SITEMAP_ALLOWED_LOCS = frozenset(
    {SITE_BASE_URL} | {SITE_BASE_URL + name for name in STANDALONE})


def _is_feed_item_url(url):
    return isinstance(url, str) and url.startswith(SITE_BASE_URL) \
        and FEED_ITEM_ROUTE_RE.fullmatch(url[len(SITE_BASE_URL):]) \
        is not None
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
        self.asset_refs = []
        self.dup_attrs = []
        self.blank_no_noopener = []
        self.canonicals = []
        self.og_urls = []
        self.og_images = []
        self.aria_refs = []

    def handle_starttag(self, tag, attrs):
        names = [k for k, _ in attrs]
        for k, n in Counter(names).items():
            if n > 1:
                self.dup_attrs.append(tag + '[' + k + ']')
        attrs = dict(attrs)
        for attr in ('src', 'href'):
            if attr in attrs and tag in ('script', 'link', 'img', 'a', 'source'):
                self.resources.append(attrs[attr])
        # R2-O201/O202: static-asset refs for the zero-CDN gate.
        # HTMLParser normalises single/double/unquoted values and
        # whitespace around '=', so no quote-style regex is needed.
        if tag in ('script', 'img', 'source', 'video', 'audio',
                   'iframe', 'embed', 'track', 'input'):
            if attrs.get('src'):
                self.asset_refs.append((tag, 'src', attrs['src']))
            if attrs.get('poster'):
                self.asset_refs.append((tag, 'poster', attrs['poster']))
        if tag in ('img', 'source') and attrs.get('srcset'):
            for cand in attrs['srcset'].split(','):
                url = cand.strip().split()[0] if cand.strip() else ''
                if url:
                    self.asset_refs.append((tag, 'srcset', url))
        if tag == 'link' and attrs.get('href'):
            rel = (attrs.get('rel') or '').lower().split()
            if any(r in ('stylesheet', 'icon', 'apple-touch-icon',
                         'manifest', 'preload', 'modulepreload')
                   for r in rel):
                self.asset_refs.append((tag, 'href', attrs['href']))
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
        if tag == 'link' and 'canonical' in (attrs.get('rel') or '').lower().split():
            self.canonicals.append(attrs.get('href') or '')
        if tag == 'meta' and (attrs.get('property') or '').lower() == 'og:url':
            self.og_urls.append(attrs.get('content') or '')
        if tag == 'meta' and (attrs.get('property') or '').lower() == 'og:image':
            self.og_images.append(attrs.get('content') or '')
        for _aa in ('aria-controls', 'aria-labelledby', 'aria-describedby'):
            for _tok in (attrs.get(_aa) or '').split():
                self.aria_refs.append((_aa, _tok))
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


class _TutorialHeadingParser(HTMLParser):
    """R2-O292: collect h2/h3 ids inside #tut-a/#tut-b/#tut-c.

    Ancestor tracking is stack-based and tolerant of the tutorial's
    unclosed <p>/<li> markup: an end tag pops back to its matching
    start tag, so a body <div> only leaves the stack at its own
    close. Void elements never enter the stack.
    """

    _VOID = frozenset(('area', 'base', 'br', 'col', 'embed', 'hr',
                       'img', 'input', 'link', 'meta', 'param',
                       'source', 'track', 'wbr'))
    _BODIES = frozenset(('tut-a', 'tut-b', 'tut-c'))

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack = []          # [(tag, id-or-None)]
        self.bodies_seen = set()
        self.headings = []       # [(body_id, tag, id-or-None)]
        # R2-O303: normalised heading text per id, so the gate can
        # compare against the shared anchor baseline (id swaps fail).
        self.heading_texts = {}  # id -> normalised text
        self._capture = None     # [tag, id-or-None, [text parts]]

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        el_id = attrs.get('id')
        if el_id in self._BODIES:
            self.bodies_seen.add(el_id)
        if tag in ('h2', 'h3'):
            for _t, anc_id in reversed(self.stack):
                if anc_id in self._BODIES:
                    self.headings.append((anc_id, tag, el_id))
                    self._capture = [tag, el_id, []]
                    break
        if tag not in self._VOID:
            self.stack.append((tag, el_id))

    def handle_startendtag(self, tag, attrs):
        # Self-closing headings cannot hold text, but an id-less one
        # inside a body is still a contract breach worth recording.
        if tag in ('h2', 'h3'):
            self.handle_starttag(tag, attrs)
            self.handle_endtag(tag)

    def handle_data(self, data):
        if self._capture is not None:
            self._capture[2].append(data)

    def handle_endtag(self, tag):
        if self._capture is not None and tag == self._capture[0]:
            _t, el_id, parts = self._capture
            if el_id:
                self.heading_texts[el_id] = ' '.join(
                    ''.join(parts).replace('\ufeff', ' ').split())
            self._capture = None
        for i in range(len(self.stack) - 1, -1, -1):
            if self.stack[i][0] == tag:
                del self.stack[i:]
                break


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


# R2-O353: inline-script external-load scan for standalone pages
# + 404. Static asset refs and shipped JS files were already in
# the zero-CDN gate; an inline fetch('https://...') or a
# dynamically created <script src> on a standalone page was not.
_INLINE_SCRIPT_RE = re.compile(
    r'<script\b([^>]*)>(.*?)</script\s*>', re.I | re.S)
_JS_IDENT_RE = re.compile(r'[A-Za-z_$][\w$]*')


def _js_token(code, pos):
    """Parse one JS string literal or identifier at/after pos.

    Returns (value, is_literal, end_pos) or (None, False, pos).
    Template literals keep their raw ${...} text; callers judge
    the literal prefix, which is all a static gate can know."""
    n = len(code)
    while pos < n and code[pos] in ' \t\r\n':
        pos += 1
    if pos >= n:
        return None, False, pos
    quote = code[pos]
    if quote in '"\'`':
        out = []
        i = pos + 1
        while i < n:
            ch = code[i]
            if ch == '\\' and i + 1 < n:
                out.append(code[i + 1])
                i += 2
                continue
            if ch == quote:
                return ''.join(out), True, i + 1
            out.append(ch)
            i += 1
        return None, False, pos
    m = _JS_IDENT_RE.match(code, pos)
    if m:
        return m.group(0), False, m.end()
    return None, False, pos


def _own_site_request(value):
    """True when an inline-script request target is relative or
    belongs to the deployed site base. Absolute, protocol-
    relative and scheme URLs must parse to the exact site origin
    + project path (prefix text alone is not ownership, O352)."""
    norm = _normalise_ref(value)
    if not norm or norm.startswith('#'):
        return True
    if norm.startswith('${'):
        return True  # runtime-computed prefix; not statically known
    if norm.startswith('//'):
        norm = 'https:' + norm
    parts = urlsplit(norm)
    if parts.scheme or parts.netloc:
        return (parts.scheme.lower() == 'https'
                and parts.netloc == 'bosenc96-max.github.io'
                and (parts.path == SITE_BASE_PATH.rstrip('/')
                     or parts.path.startswith(SITE_BASE_PATH)))
    if norm.startswith('/'):
        return (norm == SITE_BASE_PATH.rstrip('/')
                or norm.startswith(SITE_BASE_PATH))
    return True  # relative path


def _inline_script_external_refs(html):
    """External resource-loading URLs in inline <script> blocks.

    Only loading-call contexts are judged (fetch / import /
    Worker / EventSource / WebSocket / sendBeacon / Request,
    XHR .open, .src assignment, setAttribute('src'|'href', ...),
    and literal <script src=...> strings), so content links and
    share-URL constants in strings are not misjudged. A bare
    identifier argument resolves through simple string-constant
    assignments in the same block (e.g. var DATA_URL = './...';
    fetch(DATA_URL)); unresolved identifiers are left alone.
    """
    refs = []
    for attrs, code in _INLINE_SCRIPT_RE.findall(html):
        if re.search(r'(?<![-\w:])src\s*=', attrs, re.I):
            continue  # external script: asset_refs already judge it
        type_m = re.search(
            r'(?<![-\w:])type\s*=\s*(?:"([^"]*)"|\'([^\']*)\'|([^\s>]+))',
            attrs, re.I)
        script_type = ''
        if type_m:
            script_type = next(g for g in type_m.groups()
                               if g is not None).strip().lower()
        if script_type == 'importmap':
            # Import maps name module URLs directly; every
            # non-relative target must belong to the site base.
            for lit in re.findall(r'"([^"]+)"', code):
                if re.match(r'(?i)^(https?:)?//', lit) \
                        and not _own_site_request(lit):
                    refs.append(lit)
            continue
        if script_type not in ('', 'module', 'text/javascript',
                               'application/javascript',
                               'text/ecmascript',
                               'application/ecmascript'):
            continue  # JSON-LD / data blocks do not load resources
        constants = {}
        for m in re.finditer(
                r'(?:\b(?:const|let|var)\s+|\bwindow\.|(?<![\w$.]))'
                r'([A-Za-z_$][\w$]*)\s*=(?!=)\s*', code):
            value, is_literal, _ = _js_token(code, m.end())
            if is_literal:
                constants[m.group(1)] = value
        for m in re.finditer(
                r'([A-Za-z_$][\w$]*)\s*:\s*', code):
            value, is_literal, _ = _js_token(code, m.end())
            if is_literal and m.group(1) not in constants:
                constants[m.group(1)] = value

        def judge(value, is_literal):
            if value is None:
                return
            if not is_literal:
                value = constants.get(value)
                if value is None:
                    return
            if not _own_site_request(value):
                refs.append(value)

        # Direct loading calls: first argument is the target.
        for m in re.finditer(
                r'\b(?:fetch|import|importScripts|Worker|EventSource|'
                r'WebSocket|Request)\s*\(|\bnavigator\s*\.\s*sendBeacon\s*\(',
                code):
            judge(*_js_token(code, m.end())[:2])
        # XHR open(method, url) and setAttribute(name, url): the
        # target is the second argument.
        for m in re.finditer(r'\.\s*(open|setAttribute)\s*\(', code):
            first, first_lit, pos = _js_token(code, m.end())
            if m.group(1) == 'setAttribute' and (
                    not first_lit
                    or first.lower() not in ('src', 'href')):
                continue
            comma = code.find(',', pos)
            if comma == -1:
                continue
            judge(*_js_token(code, comma + 1)[:2])
        # Dynamic element src assignment (created <script> etc.).
        for m in re.finditer(r'\.\s*src\s*=(?!=)\s*', code):
            judge(*_js_token(code, m.end())[:2])
        # Literal <script src=...> built as a string.
        for m in re.finditer(
                r'<script\b[^>]*?(?<![-\w:])src\s*=\s*'
                r'(?:"([^"]+)"|\'([^\']+)\')', code, re.I):
            judge(m.group(1) or m.group(2), True)
    return refs


_MISSING = object()


def _valid_published_at(v, precision=_MISSING):
    """O207: timezone-bearing ISO 8601 (Z or ±HH:MM) naming a real
    calendar date/time; same calibre as update-notice.js.
    R2-O308: precision='date' allows a real YYYY-MM-DD only (explicit
    day precision, no fabricated midnight); any other precision
    value is invalid. R2-O325: an explicit JSON null precision is
    invalid too -- only a missing field (the _MISSING sentinel)
    means full-timestamp precision, matching the JS runtime."""
    if not isinstance(v, str):
        return False
    if precision == 'date':
        m = re.fullmatch(r'(\d{4})-(\d{2})-(\d{2})', v)
        if not m:
            return False
        import datetime as _dt
        try:
            _dt.date(*(int(x) for x in m.groups()))
        except ValueError:
            return False
        return True
    if precision is not _MISSING:
        return False
    m = re.fullmatch(
        r'(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})'
        r'(?:\.\d{1,3})?(?:Z|[+-](\d{2}):(\d{2}))', v)
    if not m:
        return False
    # R2-O324: offset range, same calibre as JS Date.parse /
    # update-notice.js (hour 00-23, minute 00-59).
    if m.group(7) is not None and (int(m.group(7)) > 23
                                   or int(m.group(8)) > 59):
        return False
    import datetime as _dt
    try:
        _dt.datetime(*(int(x) for x in m.groups()[:6]))
    except ValueError:
        return False
    return True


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
    return page in ('specials.html', 'buffett.html', 'nvidia.html', 'maeda.html', 'huining.html', 'kyoani.html', 'harbin-pork.html', 'skills-sh.html', 'declaude.html', 'google-blackfriday.html', 'horse-goat.html', 'hongmao.html', 'year2026.html')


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
        # [2026-12-26 拆索引] search-index.json is now a shard
        # manifest; entry-level schema runs on the merged shards
        # in inspect() where the files can be read from disk.
        need(_is_str(data.get('buildVersion')), 'buildVersion must be a string')
        shards = data.get('shards')
        need(isinstance(shards, list) and bool(shards),
             'shards must be a non-empty list')
        if isinstance(shards, list):
            total = 0
            for i, sh in enumerate(shards):
                if str_fields(sh, ('file',), f'shards[{i}]'):
                    need(bool(re.fullmatch(
                        r'data/search/[a-z0-9-]+\.json', sh['file'])),
                        f'shards[{i}].file must be data/search/<key>.json')
                need(_is_int(sh.get('totalEntries'))
                     and sh.get('totalEntries', 0) > 0,
                     f'shards[{i}].totalEntries must be a positive int')
                need(_is_int(sh.get('bytes')) and sh.get('bytes', 0) > 0,
                     f'shards[{i}].bytes must be a positive int')
                if _is_int(sh.get('totalEntries')):
                    total += sh['totalEntries']
            need(_is_int(data.get('totalEntries'))
                 and data['totalEntries'] == total,
                 'totalEntries must equal sum of shards[].totalEntries')
            unique([sh.get('file') for sh in shards
                    if isinstance(sh, dict)], 'shards[].file')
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
        if 'industry' in data:
            ind_obj = data.get('industry')
            need(isinstance(ind_obj, dict), 'industry must be an object')
            if isinstance(ind_obj, dict):
                ind_items = ind_obj.get('items')
                need(isinstance(ind_items, list), 'industry.items must be a list')
                if isinstance(ind_items, list):
                    need(_is_int(ind_obj.get('total'))
                         and ind_obj['total'] == len(ind_items),
                         'industry.total must equal len(items)')
                    for j, it in enumerate(ind_items):
                        str_fields(it, ('id', 'date', 'kind', 'title'),
                                   f'industry.items[{j}]')
                    unique([it.get('id') for it in ind_items
                            if isinstance(it, dict)], 'industry.items[].id')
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
                    need(_valid_published_at(
                        it.get('publishedAt'),
                        it.get('precision', _MISSING)),
                         f'items[{i}].publishedAt must be timezone-'
                         'bearing ISO 8601 naming a real date')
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



# R2-O208/O209/O210: faithful Python port of scripts/build.mjs
# pregenText / pregenExtractIssue / pregenKeyItems / scanSections /
# stripHtmlToText, so the offline gate re-derives collections rows,
# week keyItems and search section title/text from the authoritative
# issue fragments with exactly the builder's rules. Verified against
# the live tree: 5 groups + anime + agent + keyItems + byDate and
# all 822 issue-section title/text pairs reproduce byte-for-byte.
# R2-O326/O327 mirror: identical table + single-pass scan as
# decodeHtmlEntities in scripts/build.mjs (unknown named entities
# stay literal; decoded '&' is never re-decoded in the same pass).
_X_ENTITY_TABLE = {
    'nbsp': ' ', 'amp': '&', 'lt': '<', 'gt': '>', 'quot': '"', 'apos': "'",
    'middot': '·', 'bull': '•', 'hellip': '…', 'mdash': '—', 'ndash': '–', 'lsquo': '‘',
    'rsquo': '’', 'sbquo': '‚', 'ldquo': '“', 'rdquo': '”', 'bdquo': '„', 'laquo': '«',
    'raquo': '»', 'larr': '←', 'uarr': '↑', 'rarr': '→', 'darr': '↓', 'harr': '↔',
    'crarr': '↵', 'copy': '©', 'reg': '®', 'trade': '™', 'deg': '°', 'plusmn': '±',
    'times': '×', 'divide': '÷', 'minus': '−', 'infin': '∞', 'approx': '≈', 'ne': '≠',
    'le': '≤', 'ge': '≥', 'equiv': '≡', 'prop': '∝', 'part': '∂', 'int': '∫',
    'sum': '∑', 'prod': '∏', 'radic': '√', 'alpha': 'α', 'beta': 'β', 'gamma': 'γ',
    'delta': 'δ', 'epsilon': 'ε', 'zeta': 'ζ', 'eta': 'η', 'theta': 'θ', 'iota': 'ι',
    'kappa': 'κ', 'lambda': 'λ', 'mu': 'μ', 'nu': 'ν', 'xi': 'ξ', 'pi': 'π',
    'rho': 'ρ', 'sigma': 'σ', 'tau': 'τ', 'upsilon': 'υ', 'phi': 'φ', 'chi': 'χ',
    'psi': 'ψ', 'omega': 'ω', 'Alpha': 'Α', 'Beta': 'Β', 'Gamma': 'Γ', 'Delta': 'Δ',
    'Theta': 'Θ', 'Lambda': 'Λ', 'Pi': 'Π', 'Sigma': 'Σ', 'Phi': 'Φ', 'Omega': 'Ω',
    'sect': '§', 'para': '¶', 'permil': '‰', 'prime': '′', 'Prime': '″', 'oline': '‾',
    'frasl': '⁄', 'euro': '€', 'pound': '£', 'yen': '¥', 'cent': '¢', 'curren': '¤',
    'iexcl': '¡', 'iquest': '¿', 'szlig': 'ß', 'agrave': 'à', 'aacute': 'á', 'acirc': 'â',
    'atilde': 'ã', 'auml': 'ä', 'aring': 'å', 'aelig': 'æ', 'ccedil': 'ç', 'egrave': 'è',
    'eacute': 'é', 'ecirc': 'ê', 'euml': 'ë', 'igrave': 'ì', 'iacute': 'í', 'icirc': 'î',
    'iuml': 'ï', 'ntilde': 'ñ', 'ograve': 'ò', 'oacute': 'ó', 'ocirc': 'ô', 'otilde': 'õ',
    'ouml': 'ö', 'oslash': 'ø', 'ugrave': 'ù', 'uacute': 'ú', 'ucirc': 'û', 'uuml': 'ü',
    'yacute': 'ý', 'yuml': 'ÿ', 'Agrave': 'À', 'Aacute': 'Á', 'Acirc': 'Â', 'Atilde': 'Ã',
    'Auml': 'Ä', 'Aring': 'Å', 'AElig': 'Æ', 'Ccedil': 'Ç', 'Egrave': 'È', 'Eacute': 'É',
    'Ecirc': 'Ê', 'Euml': 'Ë', 'Igrave': 'Ì', 'Iacute': 'Í', 'Icirc': 'Î', 'Iuml': 'Ï',
    'Ntilde': 'Ñ', 'Ograve': 'Ò', 'Oacute': 'Ó', 'Ocirc': 'Ô', 'Otilde': 'Õ', 'Ouml': 'Ö',
    'Oslash': 'Ø', 'Ugrave': 'Ù', 'Uacute': 'Ú', 'Ucirc': 'Û', 'Uuml': 'Ü', 'Yacute': 'Ý',
    'check': '✓', 'cross': '✗', 'starf': '★', 'hearts': '♥', 'spades': '♠', 'clubs': '♣',
    'diams': '♦',
}
_X_C1_REMAP = ('€', '\x81', '‚', 'ƒ', '„', '…', '†', '‡', 'ˆ', '‰', 'Š', '‹', 'Œ', '\x8d', 'Ž', '\x8f', '\x90', '‘', '’', '“', '”', '•', '–', '—', '˜', '™', 'š', '›', 'œ', '\x9d', 'ž', 'Ÿ')
def _x_codepoint(cp):
    if not cp or cp > 0x10FFFF or 0xD800 <= cp <= 0xDFFF:
        return '\ufffd'
    if 0x80 <= cp <= 0x9F:
        return _X_C1_REMAP[cp - 0x80]
    return chr(cp)
def _x_entity_sub(m):
    body = m.group(1)
    if body[0] == '#':
        hex_ = body[1] in 'xX'
        return _x_codepoint(int(body[2:] if hex_ else body[1:],
                                16 if hex_ else 10))
    return _X_ENTITY_TABLE.get(body, m.group(0))
def _x_entities(s):
    return re.sub(r'&(#(?:x|X)[0-9a-fA-F]+|#\d+|[a-zA-Z][a-zA-Z0-9]*);',
                  _x_entity_sub, s)
# R2-O328 mirror: bare id attribute only (never data-id / xml:id),
# both quote styles. Groups: 1=double-quoted, 2=single-quoted.
_ID_ATTR_RE = r'''(?<![-\w:])id\s*=\s*(?:"([^"]+)"|'([^']+)')'''
def _id_attr(tok):
    m = re.search(_ID_ATTR_RE, tok)
    return (m.group(1) if m.group(1) is not None else m.group(2)) if m else None
def _id_attrs(text):
    # R2-O347 adjunct mirror of build.mjs extractIds: id-shaped
    # strings inside comments/script/style are not anchors.
    stripped = re.sub(
        r'<!--[\s\S]*?-->|<script\b[^>]*>[\s\S]*?</script>'
        r'|<style\b[^>]*>[\s\S]*?</style>', ' ', text, flags=re.I)
    return [a or b for a, b in re.findall(_ID_ATTR_RE, stripped)]
def _x_top_sections(html):
    # R2-O330 mirror: (top-level section count, those with a
    # non-empty id). Nested id-less sections are legal.
    total=with_id=depth=0
    token=re.compile(r'<!--[\s\S]*?-->|<script\b[^>]*>[\s\S]*?</script>'
                     r'|<style\b[^>]*>[\s\S]*?</style>'
                     r'|<section\b[^>]*>|</section>',re.I)
    for m in token.finditer(html):
        tok=m.group(0); low=tok.lower()
        if low.startswith('<!--') or low.startswith('<script') \
                or low.startswith('<style'):
            continue
        if low=='</section>':
            depth=max(0,depth-1); continue
        if depth==0:
            total+=1
            sid=_id_attr(tok)
            if sid and sid.strip(): with_id+=1
        depth+=1
    return total,with_id
def _published_beijing_date(item):
    # R2-O333 mirror of build.mjs publishedBeijingDate.
    pub=item.get('publishedAt')
    if not _is_str(pub): return None
    if item.get('precision')=='date':
        return pub if re.fullmatch(r'\d{4}-\d{2}-\d{2}',pub) else None
    try:
        dt=datetime.fromisoformat(pub)
    except ValueError:
        return None
    if dt.tzinfo is None: return None
    return dt.astimezone(timezone(timedelta(hours=8))).date().isoformat()
def _x_pregen_text(html):
    html=re.sub(r'<script[\s\S]*?</script>','',html,flags=re.I)
    html=re.sub(r'<style[\s\S]*?</style>','',html,flags=re.I)
    html=re.sub(r'<[^>]+>','',html)
    return re.sub(r'\s+',' ',_x_entities(html)).strip()
def _x_strip_text(html):
    html=re.sub(r'<script[\s\S]*?</script>',' ',html,flags=re.I)
    html=re.sub(r'<style[\s\S]*?</style>',' ',html,flags=re.I)
    html=re.sub(r'<[^>]+>',' ',html)
    return re.sub(r'\s+',' ',_x_entities(html)).strip()
def _x_balanced(html,start,tag):
    # R2-O329 mirror: skip comment/script/style tokens whole so
    # pseudo tags inside them cannot move the depth count.
    lower=tag.lower()
    skip=[r'<!--[\s\S]*?-->']
    if lower!='script': skip.append(r'<script\b[^>]*>[\s\S]*?</script\s*>')
    if lower!='style': skip.append(r'<style\b[^>]*>[\s\S]*?</style\s*>')
    re_=re.compile('|'.join(skip)+r'|<'+tag+r'\b[^>]*>|</'+tag+r'\s*>',re.I)
    depth=1
    for m in re_.finditer(html,start):
        tok=m.group(0).lower()
        if tok.startswith('<!--') or tok.startswith('<script') or (tok.startswith('<style') and lower!='style'):
            if lower=='script' and tok.startswith('<script'): depth+=1
            continue
        if m.group(0).startswith('</'):
            depth-=1
            if depth==0: return html[start:m.start()]
        elif not m.group(0).endswith('/>'):
            depth+=1
    return None
def _x_el_by_class(html,tag,cls):
    if not html: return None
    for m in re.finditer(r'<'+tag+r'\b[^>]*>',html,re.I):
        cm=re.search(r'\bclass="([^"]*)"',m.group(0))
        if not cm or cls not in cm.group(1).split(): continue
        return _x_balanced(html,m.end(),tag)
    return None
def _x_all_by_class(html,tag,cls):
    out=[]
    if not html: return out
    pos=0
    pat=re.compile(r'<'+tag+r'\b[^>]*>',re.I)
    while True:
        m=pat.search(html,pos)
        if not m: break
        cm=re.search(r'\bclass="([^"]*)"',m.group(0))
        if not cm or cls not in cm.group(1).split():
            pos=m.end(); continue
        inner=_x_balanced(html,m.end(),tag)
        if inner is not None: out.append(inner)
        pos=m.end()+(len(inner) if inner else 0)
    return out
def _x_el_by_attr(html,attr,value):
    if not html: return None
    pat=re.compile(r'<([a-zA-Z][a-zA-Z0-9]*)\b[^>]*\b'+attr+r'="'+re.escape(value)+r'"[^>]*>',re.I)
    m=pat.search(html)
    if not m: return None
    return _x_balanced(html,m.end(),m.group(1))
def _x_all_p(html):
    out=[]
    if not html: return out
    for m in re.finditer(r'<p\b([^>]*)>([\s\S]*?)</p>',html,re.I):
        cm=re.search(r'\bclass="([^"]*)"',m.group(1))
        out.append({'cls':cm.group(1) if cm else '','inner':m.group(2)})
    return out
def _x_all_li(html):
    if not html: return []
    return [m.group(1) for m in re.finditer(r'<li\b[^>]*>([\s\S]*?)</li>',html,re.I)]
def _x_sections(html,blk_only=False):
    out=[];stack=[]
    token=re.compile(r'<!--[\s\S]*?-->|<script\b[^>]*>[\s\S]*?</script>|<style\b[^>]*>[\s\S]*?</style>|<section\b[^>]*>|</section>')
    for m in token.finditer(html):
        tok=m.group(0)
        if tok.startswith('<!--') or tok.startswith('<script') or tok.startswith('<style'): continue
        if tok=='</section>':
            if stack:
                o=stack.pop()
                if o['id'] and (not blk_only or 'blk' in o['cls'].split()):
                    out.append({'id':o['id'],'html':html[o['start']:m.start()]})
            continue
        clsm=re.search(r'\bclass="([^"]*)"',tok)
        stack.append({'id':_id_attr(tok),'cls':clsm.group(1) if clsm else '','start':m.end()})
    return out
def _x_strip_parens(s):
    if not s: return s
    close='）' if s[0]=='（' else (')' if s[0]=='(' else '')
    if not close or s[-1]!=close: return s
    depth=0
    for i,ch in enumerate(s):
        if ch in '（(': depth+=1
        elif ch in '）)':
            depth-=1
            if depth==0 and i<len(s)-1: return s
    return s[1:-1].strip() if depth==0 else s
def _x_parse_ttl(raw):
    t=re.sub(r'^今日推荐：','',raw); t=re.sub(r'^今日书目：','',t).strip()
    m=re.search(r'《([^》]+)》([\s\S]*)$',t)
    if not m: return {'title':t,'sub':''}
    rest=m.group(2).strip()
    # R2-O321 mirror: joint recommendation keeps the full title.
    if re.search(r'《[^》]+》',rest): return {'title':t,'sub':''}
    sub=''
    if rest.startswith('——'): sub=rest[2:].strip()
    elif rest:
        sub=re.sub(r'^[·・]\s*','',rest); sub=_x_strip_parens(sub)
    return {'title':'《'+m.group(1)+'》','sub':sub}
def _x_extract_issue(html):
    secs=_x_sections(html,blk_only=True)
    def section_for(key):
        for s in secs:
            if s['id']=='s-'+key or s['id'].endswith('-'+key): return s['html']
        return None
    def sub_blk(key,cls):
        sec=section_for(key)
        return _x_el_by_class(sec,'div',cls) if sec else None
    def ttl_of(sec):
        if not sec: return None
        p=_x_el_by_class(sec,'p','ttl')
        return _x_parse_ttl(_x_pregen_text(p)) if p else None
    def ttl_text(sec,lead):
        if not sec: return None
        p=_x_el_by_class(sec,'p','ttl')
        if not p: return None
        t=_x_pregen_text(p)
        if lead and t.startswith(lead): t=t[len(lead):]
        return {'title':t,'sub':''} if t else None
    e={}
    e['reading']=ttl_of(section_for('reading'))
    e['song']=ttl_of(section_for('song'))
    e['anime']=ttl_of(section_for('anime'))
    if e['anime']:
        atext=_x_pregen_text(section_for('anime'))
        um=re.search(r'出品 · ([^｜，。；]+) ｜ 原作 · ([^，。；]+)',atext)
        uo=re.search(r'出品 · ([^｜，。；]+) ｜ 原创',atext)
        if um: e['anime']['sub']='出品 · '+re.sub(r'\s+',' ',um.group(1)).strip()+' ｜ 原作 · '+re.sub(r'\s+','',um.group(2))
        elif uo: e['anime']['sub']='出品 · '+re.sub(r'\s+',' ',uo.group(1)).strip()+' ｜ 原创'
        else: e['anime']['sub']=''
        aps=[p for p in _x_all_p(section_for('anime')) if 'ttl' not in p['cls'].split() and 'ttl-link' not in p['cls'].split()]
        syn=''
        for p in aps:
            pt=_x_pregen_text(p['inner'])
            if pt.startswith('推荐理由'):
                syn=re.sub(r'^推荐理由[：:]\s*','',pt); break
        if not syn:
            for p in aps:
                pt=_x_pregen_text(p['inner'])
                if not pt: continue
                if pt.startswith('本周主题') or pt.startswith('圣地巡礼') or '出品 ·' in pt: continue
                syn=pt; break
        if syn: e['anime']['syn']=re.sub(r'^(推荐理由|理由)[：:]\s*','',syn)
    e['poem']=ttl_of(section_for('poem')) or ttl_of(sub_blk('quote','sub-poem'))
    e['ai']=ttl_text(section_for('ai'),'今日一招：')
    agent_el=section_for('agent') or sub_blk('ai','sub-agent')
    e['agent']=ttl_text(agent_el,'今日一课：')
    if e['agent']:
        txt=_x_pregen_text(agent_el) if agent_el else ''
        agent_ps=[p for p in _x_all_p(agent_el) if 'ttl' not in p['cls'].split()] if agent_el else []
        agent_lead=_x_pregen_text(agent_ps[0]['inner']) if agent_ps else ''
        lead_aliases={'Claude':'Claude Code','Muse':'Muse Code'}
        def _pick_lead(lead):
            if not lead: return ''
            m=re.match(r'^(.+?)\s*(?:周\s*·?\s*)?第\s*\d+\s*课',lead)
            if not m: return ''
            raw=m.group(1).strip()
            tool=lead_aliases.get(raw,raw)
            return tool if tool in ['Muse Code','Claude Code','Codex','Antigravity','Gemini CLI','DeepSeek Harness'] else ''
        def _pick(hay):
            best=-1;tool=''
            for t in ['Muse Code','Claude Code','Codex','Antigravity','Gemini CLI','DeepSeek Harness']:
                at=hay.find(t)
                if at!=-1 and (best==-1 or at<best): best,tool=at,t
            return tool
        tool=_pick_lead(agent_lead) or _pick(e['agent'].get('title') or '') or _pick(txt)
        if tool: e['agent']['tool']=tool
    e['astronomy']=ttl_text(section_for('astronomy'),'今日主题：')
    qsec=section_for('quote')
    if qsec:
        card=_x_el_by_class(qsec,'div','quote-card')
        if card:
            q=_x_el_by_class(card,'p','q'); f=_x_el_by_class(card,'p','from')
            if q: e['quote']={'q':_x_pregen_text(q),'from':re.sub(r'^——\s*','',_x_pregen_text(f or ''))}
    if e.get('quote'): e['quoteColl']={'title':e['quote']['q'],'sub':e['quote']['from']}
    nsec=section_for('headlines')
    hmod=_x_el_by_attr(nsec,'data-mod','headlines') if nsec else None
    if hmod is not None:
        e['headlines']=[]
        for art in _x_all_by_class(hmod,'article','hl'):
            h3=re.search(r'<h3\b[^>]*>([\s\S]*?)</h3>',art,re.I)
            titles=[]
            for li in _x_all_li(art):
                for b in re.finditer(r'<b\b[^>]*>([\s\S]*?)</b>',li,re.I): titles.append(_x_pregen_text(b.group(1)))
            if titles: e['headlines'].append({'cat':_x_pregen_text(h3.group(1) if h3 else ''),'titles':titles})
    fsec=section_for('flashnews') or sub_blk('song','sub-flashnews')
    if fsec:
        ul=_x_el_by_class(fsec,'ul','flash'); ftitles=[]
        if ul:
            for li in _x_all_li(ul):
                fb=re.search(r'<b\b[^>]*>([\s\S]*?)</b>',li,re.I)
                ft=_x_pregen_text(fb.group(1)) if fb else _x_pregen_text(li)
                if not fb:
                    cut=ft.find('——')
                    if cut>=0: ft=ft[:cut]
                ft=re.sub(r'\s+',' ',ft).strip()
                if ft: ftitles.append(ft)
        if ftitles: e['flashnews']=ftitles
    qr=_x_el_by_class(html,'details','quickread')
    if qr:
        items=[]
        for li in _x_all_li(qr):
            qa=re.search(r'<a\b[^>]*href="([^"]*)"[^>]*>([\s\S]*?)</a>',li,re.I)
            qt0=_x_pregen_text(qa.group(2)) if qa else _x_pregen_text(li)
            qh=qa.group(1) if qa else ''
            qt=re.sub(r'\s+',' ',qt0).strip()
            if qt: items.append({'t':qt,'href':qh})
        if items: e['quickread']=items
    return e
def _x_key_items(week,data):
    # R2-O319 mirror: date-balanced round-robin (round 0 = each
    # day's first candidate in date order, round 1 = second),
    # exact title dedup, max 5. R2-O319-R1 weekday-first contract:
    # a full week covers Mon-Fri first; importance weights are
    # deferred with the O320 event-id contract.
    per_day=[]
    for ds in week:
        de=data.get(ds); cands=[]
        if de and de.get('quickread'):
            for q in de['quickread'][:2]: cands.append({'t':q['t'],'href':q['href'],'ds':ds})
        elif de and de.get('headlines') and de['headlines'][0].get('titles'):
            cands.append({'t':de['headlines'][0]['titles'][0],'href':'','ds':ds})
        per_day.append(cands)
    seen=set();items=[]
    for rnd in range(2):
        if len(items)>=5: break
        for cands in per_day:
            if len(items)>=5: break
            if rnd>=len(cands): continue
            c=cands[rnd]; k=re.sub(r'\s+','',c['t'])
            if k in seen: continue
            seen.add(k);items.append(c)
    return items



TTL_BOLD_MAX = 52


def _ttl_bold_len(inner):
    """Direct bold length of a .ttl element: visible text outside
    ttl-meta descendants (ttl-body/ttl-meta-line are regular-weight
    siblings, never inside .ttl). Whitespace collapsed, entities decoded."""
    stripped = re.sub(r'<span\b[^>]*\bclass="[^"]*\bttl-meta\b[^"]*"[^>]*>'
                      r'.*?</span>', '', inner, flags=re.S | re.I)
    return len(_x_pregen_text(stripped))


def _ttl_bold_violations(root):
    """Scan data/issues/*.html for .ttl whole-paragraph bold.

    Returns (violations, ttl_count, bold_max); each violation is
    (relative_path, section_id, bold_len, head_text)."""
    violations = []
    ttl_count = 0
    bold_max = 0
    issues_dir = root / 'data' / 'issues'
    if not issues_dir.is_dir():
        return violations, ttl_count, bold_max

    for f in sorted(issues_dir.glob('*.html')):
        try:
            text = f.read_text(encoding='utf-8-sig')
        except (OSError, UnicodeError):
            continue
        secs = [(m.start(), m.group(1) or m.group(2)) for m in
                re.finditer(r'<section\b[^>]*' + _ID_ATTR_RE, text)]
        for m in re.finditer(r'<p\b[^>]*\bclass="([^"]*)"[^>]*>(.*?)</p>',
                             text, flags=re.S | re.I):
            if 'ttl' not in m.group(1).split():
                continue
            ttl_count += 1
            bl = _ttl_bold_len(m.group(2))
            bold_max = max(bold_max, bl)
            if bl > TTL_BOLD_MAX:
                sec = [sid for pos, sid in secs if pos < m.start()]
                head = _x_pregen_text(m.group(2))[:60]
                violations.append((f'data/issues/{f.name}',
                                   sec[-1] if sec else '?', bl, head))
    return violations, ttl_count, bold_max

WX_COND_MAX = 120


WX_FRONT_MARKER = re.compile(
    r'今夜|夜间|夜低|最低|气象台|weather\.com|Weather\.com|tenki|NWS|'
    r'Environment|Open-Meteo|timeanddate|两源|三源|官方|实况|预报|'
    r'需翻墙|℃|°')
# Stock exceptions: 040 卡尔加里/京都 whole first sentence is short and
# detail is the source expansion; cond is complete as written.
WX_FRONT_EXCEPTIONS = frozenset({
    ('040.html', '多云为主，冬日偏暖。'),
    ('040.html', '阴天午后转雨（降水概率 12–18 时 60%–90%、18–24 时 70%–80%）。'),
})


def _wx_cond_violations(root):
    """Scan data/issues/*.html for .wx-cond whole-paragraph bold and
    empty-shell front lines on cards that carry .wx-detail.

    Returns (violations, cond_count, cond_max, front_violations);
    violations are (relative_path, cond_len, head_text),
    front_violations are (relative_path, head_text)."""
    violations, front_violations = [], []
    cond_count = 0
    cond_max = 0
    issues_dir = root / 'data' / 'issues'
    if not issues_dir.is_dir():
        return violations, cond_count, cond_max, front_violations
    for f in sorted(issues_dir.glob('*.html')):
        try:
            text = f.read_text(encoding='utf-8-sig')
        except (OSError, UnicodeError):
            continue
        for m in re.finditer(r'<p\b[^>]*\bclass="([^"]*)"[^>]*>(.*?)</p>',
                             text, flags=re.S | re.I):
            if 'wx-cond' not in m.group(1).split():
                continue
            cond_count += 1
            cond_text = _x_pregen_text(m.group(2))
            bl = len(cond_text)
            cond_max = max(cond_max, bl)
            if bl > WX_COND_MAX:
                violations.append((f'data/issues/{f.name}', bl,
                                   cond_text[:60]))
            # front check only where detail was split off: the next
            # paragraph being .wx-detail marks a transformed card
            tail = text[m.end():m.end() + 40]
            if 'wx-detail' in tail and not WX_FRONT_MARKER.search(cond_text) \
                    and (f.name, cond_text) not in WX_FRONT_EXCEPTIONS:
                front_violations.append((f'data/issues/{f.name}',
                                         cond_text[:60]))
    return violations, cond_count, cond_max, front_violations

# --- Machine guards (2026-12-22 partition 2) ---
# Measured on the 052 staging tree before choosing each criterion:
# index.html ai-note=0; latest fragment (052) issue marker once and
# two p.colophon lines, while index.html legitimately carries the
# marker 3 times (colophon, archive number, audio manifest), so the
# duplicate-colophon criterion is scoped to the latest fragment plus
# at most one colophon issue line in index.html. Title prefixes,
# missing-temperature text and rule-residue paragraphs measure 0.
# .q max visible length is 123 (029 English display quote; 028 is
# 102, every other issue <=48) and .carb max is 47, hence the
# thresholds below instead of a blanket 52 for .q.
Q_BOLD_MAX = 140
CARB_BOLD_MAX = TTL_BOLD_MAX
CHECKLIST_NOMINAL, CHECKLIST_EFFECTIVE, CHECKLIST_VOID = 613, 583, 30
# Fallback mirror of part-21.js LOGICAL_CHAPTERS, used only when the
# part file is absent (miniature test sites); when present the file
# is parsed and wins, so a new pillar suffix syncs from one place.
PILLAR_SUFFIX_FALLBACK = frozenset({
    'weather', 'news', 'events', 'campus',
    'headlines', 'highlights', 'finance', 'sports', 'gossip',
    'wellness', 'meal',
    'english', 'ai', 'agent', 'history', 'quote', 'poem', 'reading',
    'astronomy', 'astro', 'tarot', 'song', 'anime', 'flashnews'})
# Root pages that are not specials: tutorials and the anime archive
# have their own entrances, index/404/specials are infrastructure,
# and the google*.html file is the Search Console verification token.
ROOT_HTML_WHITELIST = frozenset({
    'index.html', '404.html', 'specials.html', 'anime-archive.html',
    'tutorial-antigravity.html', 'tutorial-codex.html',
    'tutorial-google.html', 'tutorial-muse.html',
    'tutorial-six-platforms.html', 'tutorial-agent-platform.html',
    'googlea8d7fc1d19895a9b.html'})
_TITLE_PREFIX_RE = re.compile('\\u3010(?:\\u56fd\\u5185|\\u56fd\\u9645)')
_RULE_RESIDUE_RE = re.compile(r'<p\b[^>]*>\s*-{3,}\s*</p>', re.I)


def _pillar_suffixes(root):
    """Five-pillar suffix set parsed from part-21.js LOGICAL_CHAPTERS.

    Returns (suffixes, source) where source is 'part-21' or
    'fallback'. Only suffixes inside the LOGICAL_CHAPTERS array are
    read, never stray '-word' literals elsewhere in the file."""
    part = root / 'assets' / 'js' / 'parts' / 'part-21.js'
    try:
        text = part.read_text(encoding='utf-8-sig')
    except (OSError, UnicodeError):
        return set(PILLAR_SUFFIX_FALLBACK), 'fallback'
    m = re.search(r'LOGICAL_CHAPTERS\s*=\s*\[(.*?)\];', text, re.S)
    if not m:
        return set(), 'part-21-unparsed'
    suffixes = set(re.findall(r"'-([a-z]+)'", m.group(1)))
    return suffixes, 'part-21'


def _latest_issue_id(root):
    """Latest issue id by manifest date (manifest order is not
    chronological), falling back to the highest fragment stem."""
    try:
        man = json.loads((root / 'data' / 'issues-manifest.json')
                         .read_text(encoding='utf-8'))
        issues = man.get('issues') if isinstance(man, dict) else None
        rows = [r for r in issues
                if isinstance(r, dict) and _is_str(r.get('issueId'))
                and _is_str(r.get('date'))] if isinstance(issues, list) \
            else []
        if rows:
            return max(rows, key=lambda r: (r['date'], r['issueId']))['issueId']
    except (OSError, UnicodeError, json.JSONDecodeError, AttributeError):
        pass
    stems = [f.stem for f in (root / 'data' / 'issues').glob('*.html')
             if f.stem.isdigit()] if (root / 'data' / 'issues').is_dir() else []
    return max(stems) if stems else None


def _machine_guard_violations(root, index_text):
    """Hard-fail guards added 2026-12-22. Returns (violations, stats)
    with violations as (code, message) pairs; inspect() fails each."""
    violations = []
    stats = {}
    issues_dir = root / 'data' / 'issues'
    fragments = {}
    if issues_dir.is_dir():
        for f in sorted(issues_dir.glob('*.html')):
            try:
                fragments[f.name] = f.read_text(encoding='utf-8-sig')
            except (OSError, UnicodeError):
                continue

    # 1. ai-note residue in the built homepage.
    stats['ai_note_in_index'] = index_text.count('ai-note')
    if stats['ai_note_in_index']:
        violations.append(('ai_note_residue',
                           f"index.html contains ai-note "
                           f"{stats['ai_note_in_index']} time(s); "
                           'the merge generator must not emit it'))

    # 2. Latest-issue colophon / issue marker exactly once in the
    # fragment (the 031/032 duplicate-append failure mode), two
    # colophon lines, and at most one colophon issue line in index.
    latest = _latest_issue_id(root)
    stats['machine_guard_latest_issue'] = latest
    latest_text = fragments.get(f'{latest}.html', '') if latest else ''
    if latest and latest_text:
        marker = f'\u7b2c {latest} \u671f'
        stats['latest_colophon_marker_count'] = latest_text.count(marker)
        stats['latest_colophon_lines'] = latest_text.count(
            '<p class="colophon">')
        if stats['latest_colophon_marker_count'] != 1:
            violations.append(('latest_colophon_duplicate',
                               f'data/issues/{latest}.html issue marker '
                               f"{marker} appears "
                               f"{stats['latest_colophon_marker_count']} "
                               'time(s), expected exactly 1'))
        if stats['latest_colophon_lines'] != 2:
            violations.append(('latest_colophon_duplicate',
                               f'data/issues/{latest}.html has '
                               f"{stats['latest_colophon_lines']} "
                               'p.colophon line(s), expected 2 '
                               '(issue line + byline)'))
        index_colophon = len(re.findall(
            r'<p class="colophon"><b>', index_text))
        stats['index_colophon_issue_lines'] = index_colophon
        if index_colophon > 1:
            violations.append(('latest_colophon_duplicate',
                               f'index.html has {index_colophon} colophon '
                               'issue lines, expected at most 1'))
        # 6. Latest issue must not carry missing-temperature text
        # (historical issues are out of scope by design).
        stats['latest_missing_temp_count'] = latest_text.count(
            '\u6c14\u6e29\u672a\u67e5\u5230')
        if stats['latest_missing_temp_count']:
            violations.append(('latest_missing_temperature',
                               f'data/issues/{latest}.html contains '
                               'missing-temperature text '
                               f"{stats['latest_missing_temp_count']} "
                               'time(s); five-city highs are mandatory'))

    # 3 + 7. Numbered domestic/international title prefixes and
    # markdown rule residue, in every fragment and the homepage.
    title_hits, rule_hits = [], []
    for name, text in list(fragments.items()) + [('index.html', index_text)]:
        n = len(_TITLE_PREFIX_RE.findall(text))
        if n:
            title_hits.append(f'{name} x{n}')
        n = len(_RULE_RESIDUE_RE.findall(text))
        if n:
            rule_hits.append(f'{name} x{n}')
    stats['title_prefix_hits'] = len(title_hits)
    stats['rule_residue_hits'] = len(rule_hits)
    if title_hits:
        violations.append(('numbered_title_prefix',
                           'numbered domestic/international title prefix '
                           'in ' + ', '.join(title_hits)
                           + '; titles carry no serial, the template '
                             'renders the number'))
    if rule_hits:
        violations.append(('markdown_rule_residue',
                           'rule-residue paragraph in '
                           + ', '.join(rule_hits)
                           + '; markdown separator leaked into body'))

    # 4. Orphan issue columns: section.blk suffix outside the five
    # pillars. Scoped to issue fragments; index.html also hosts
    # non-issue panels (anime picks/industry) that are not columns.
    suffixes, source = _pillar_suffixes(root)
    stats['pillar_suffix_source'] = source
    stats['pillar_suffix_count'] = len(suffixes)
    orphans = []
    for name, text in fragments.items():
        for m in re.finditer(r'<section\b[^>]*>', text):
            tag = m.group(0)
            cls = re.search(r'class="([^"]*)"', tag)
            if not cls or 'blk' not in cls.group(1).split():
                continue
            idm = re.search(r'id="([^"]+)"', tag)
            if not idm:
                orphans.append(f'{name}: section.blk without id')
            elif idm.group(1).rsplit('-', 1)[-1] not in suffixes:
                orphans.append(f'{name}: {idm.group(1)}')
    stats['orphan_column_count'] = len(orphans)
    if orphans:
        violations.append(('orphan_column',
                           'section.blk outside the five pillars '
                           f'({source}): ' + ', '.join(orphans[:8])
                           + '; add the suffix to LOGICAL_CHAPTERS in '
                             'assets/js/parts/part-21.js or fix the id'))

    # 5. Orphan root standalone pages: every root .html must be a
    # specials.html card or on the tutorial/infrastructure whitelist.
    try:
        specials_text = (root / 'specials.html').read_text(
            encoding='utf-8-sig')
    except (OSError, UnicodeError):
        specials_text = ''
    card_pages = set(re.findall(
        r'<a class="special-card" href="([^"]+\.html)">', specials_text))
    root_pages = {f.name for f in root.glob('*.html')}
    orphan_pages = sorted(root_pages - card_pages - ROOT_HTML_WHITELIST)
    stats['orphan_special_page_count'] = len(orphan_pages)
    if orphan_pages:
        violations.append(('orphan_special_page',
                           'root page(s) reachable from nowhere: '
                           + ', '.join(orphan_pages)
                           + '; add a specials.html card (and sync the '
                             'counts/whitelists) or whitelist a tutorial'))

    # 8. Checklist count contract: checkboxes and the current-calibre
    # header must agree at 613 nominal / 583 effective / 30 void.
    checklist = root / 'briefing-memory' / 'checklist.md'
    try:
        checklist_text = checklist.read_text(encoding='utf-8-sig')
    except (OSError, UnicodeError):
        checklist_text = None
    if checklist_text is None:
        stats['checklist_checkbox_count'] = None
        violations.append(('checklist_count_mismatch',
                           'briefing-memory/checklist.md missing; '
                           'the 613/583/30 count contract cannot be '
                           'verified'))
    else:
        boxes = len(re.findall(r'^\s*-\s*\[[ xX]\]', checklist_text,
                               re.M))
        stats['checklist_checkbox_count'] = boxes
        header_ok = any(
            '\u73b0\u884c\u53e3\u5f84' in line
            and str(CHECKLIST_NOMINAL) in line
            and str(CHECKLIST_EFFECTIVE) in line
            and str(CHECKLIST_VOID) in line
            for line in checklist_text.splitlines())
        stats['checklist_header_ok'] = header_ok
        if boxes != CHECKLIST_NOMINAL or not header_ok \
                or CHECKLIST_NOMINAL - CHECKLIST_VOID \
                != CHECKLIST_EFFECTIVE:
            violations.append(('checklist_count_mismatch',
                               f'checklist checkboxes {boxes}, header '
                               f'current-calibre 613/583/30 present: '
                               f'{header_ok}; expected {CHECKLIST_NOMINAL} '
                               'checkboxes and a matching header'))

    # 9. .q/.carb whole-paragraph bold (thresholds measured above).
    for cls, limit in (('q', Q_BOLD_MAX), ('carb', CARB_BOLD_MAX)):
        worst, worst_file, count = 0, None, 0
        for name, text in fragments.items():
            for m in re.finditer(
                    r'<p\b[^>]*\bclass="([^"]*)"[^>]*>(.*?)</p>',
                    text, re.S | re.I):
                if cls not in m.group(1).split():
                    continue
                count += 1
                length = len(_x_pregen_text(m.group(2)))
                if length > worst:
                    worst, worst_file = length, name
                if length > limit:
                    violations.append((
                        f'{cls}_whole_paragraph_bold',
                        f'data/issues/{name}: .{cls} visible length '
                        f'{length} > {limit}; split the paragraph out '
                        f'of the display class'))
        stats[f'{cls}_count'] = count
        stats[f'{cls}_bold_max'] = worst
        stats[f'{cls}_bold_max_file'] = worst_file

    # 10. Markdown href residue (2026-12-23 P0): a merge inline-link
    # regex crossed CJK punctuation and swallowed following markdown
    # links into one broken href (053: 10 groups, 20 links lost;
    # site_quality passed it). Any href containing '](' is residue.
    # Historical stock measured 2026-12-23 before the fix: 050 x4,
    # 051 x8, 052 x9 (already published; fixing back issues is
    # Bosen's call, not this guard's). Those exact counts are the
    # baseline: at or below baseline passes, above baseline fails,
    # and every other file (latest issue and index.html included)
    # must be zero, so a recurrence fails in every mode.
    _href_baseline = {}  # 2026-12-30 存量 21 处已拆回正确链接，基线清零
    _href_re = re.compile(r'href="[^"]*\]\([^"]*"')
    _href_counts = {}
    _href_files = [(f'data/issues/{name}', name, text)
                   for name, text in fragments.items()]
    _href_files.append(('index.html', 'index.html', index_text))
    for _sub in ('data/extras',):
        _d = root / _sub
        if _d.is_dir():
            for _f in sorted(_d.glob('*.html')):
                try:
                    _href_files.append(
                        (f'{_sub}/{_f.name}', _f.name,
                         _f.read_text(encoding='utf-8-sig')))
                except (OSError, UnicodeError):
                    continue
    for _f in sorted(root.glob('*.html')):
        if _f.name == 'index.html':
            continue
        try:
            _href_files.append(
                (_f.name, _f.name,
                 _f.read_text(encoding='utf-8-sig')))
        except (OSError, UnicodeError):
            continue
    for _rel, _name, _text in _href_files:
        _n = len(_href_re.findall(_text))
        if _n:
            _href_counts[_rel] = _n
        _allowed = _href_baseline.get(_name, 0) \
            if _rel.startswith('data/issues/') else 0
        if _n > _allowed:
            violations.append((
                'markdown_href_residue',
                f'{_rel}: {_n} href(s) contain markdown link residue '
                f"'](' (baseline {_allowed}); a merge inline-link "
                'regex swallowed following links, fix the regex and '
                're-merge, do not hand-edit the fragment'))
    stats['markdown_href_residue_counts'] = _href_counts
    stats['markdown_href_residue_total'] = sum(_href_counts.values())
    return violations, stats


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

    # O206 (plan b): specials.html card-derived special pages must
    # exactly match the explicit whitelist kept in update-notice.js
    # and _valid_update_url above; a new special page fails here
    # with the sync locations named, never silently drops reminders.
    _special_whitelist = {'specials.html', 'buffett.html', 'nvidia.html', 'maeda.html', 'huining.html', 'kyoani.html', 'harbin-pork.html', 'skills-sh.html', 'declaude.html', 'google-blackfriday.html', 'horse-goat.html', 'hongmao.html', 'year2026.html', 'maeda.html', 'buffett.html', 'huining.html', 'nvidia.html'}
    try:
        _specials_text = (root / 'specials.html').read_text(
            encoding='utf-8-sig')
        _card_pages = set()
        for _cm in re.finditer(
                r'<section class="special-col" '
                r'aria-labelledby="cat-(biography|events)">'
                r'([\s\S]*?)(?=<section class="special-col"|</main>|</body>|$)',
                _specials_text):
            _card_pages.update(re.findall(
                r'<a class="special-card" href="([^"]+\.html)">',
                _cm.group(2)))
        if _card_pages | {'specials.html'} != _special_whitelist:
            fail('special_whitelist_mismatch',
                 'specials.html card special pages '
                 f'{sorted(_card_pages)} do not match whitelist '
                 f'{sorted(_special_whitelist)}; sync '
                 'assets/js/update-notice.js and '
                 'scripts/site_quality.py whitelists')
        _notice_text = (root / 'assets' / 'js' / 'update-notice.js') \
            .read_text(encoding='utf-8-sig')
        for _p in sorted(_special_whitelist):
            if f"'{_p}'" not in _notice_text:
                fail('special_whitelist_mismatch',
                     f'update-notice.js whitelist missing {_p}')
    except (OSError, UnicodeError) as e:
        fail('special_whitelist_mismatch',
             f'cannot cross-check special whitelist: {e}')

    # O225: special-issue counts are hard-coded in five places
    # (specials dropdown head, three column heads, homepage template
    # dropdown head); reconcile every number and href set against the
    # actual dropdown items / column cards so an add/remove that
    # forgets a count fails here instead of drifting silently.
    try:
        def _dropdown(text):
            items = re.findall(
                r'<a class="special-item"[^>]*href="([^"]+\.html)"', text)
            head = re.search(
                r'special-dropdown-head[\s\S]*?共\s*(\d+)\s*篇', text)
            return items, (int(head.group(1)) if head else None)

        _sp_items, _sp_head = _dropdown(_specials_text)
        _tpl_text = (root / 'src' / 'index.template.html').read_text(
            encoding='utf-8-sig')
        _tpl_items, _tpl_head = _dropdown(_tpl_text)
        _cols = []
        for _cm in re.finditer(
                r'<section class="special-col"[^>]*>'
                r'([\s\S]*?)(?=<section class="special-col"|</main>'
                r'|</body>|$)', _specials_text):
            _body = _cm.group(1)
            _cnt = re.search(
                r'special-col-count">共\s*(\d+)\s*篇', _body)
            _cards = re.findall(
                r'<a class="special-card" href="([^"]+\.html)">', _body)
            _cols.append((int(_cnt.group(1)) if _cnt else None, _cards))
        _card_all = [h for _, cards in _cols for h in cards]
        _problems = []
        if _sp_head is None or _tpl_head is None or not _cols \
                or any(c is None for c, _ in _cols):
            _problems.append('missing count text or column structure')
        if len(_sp_items) != _sp_head:
            _problems.append(
                f'specials dropdown {len(_sp_items)} items vs '
                f'head count {_sp_head}')
        if len(_tpl_items) != _tpl_head:
            _problems.append(
                f'template dropdown {len(_tpl_items)} items vs '
                f'head count {_tpl_head}')
        if len(_card_all) != _sp_head:
            _problems.append(
                f'column cards {len(_card_all)} vs head count {_sp_head}')
        for _i, (_cnt, _cards) in enumerate(_cols):
            if len(_cards) != _cnt:
                _problems.append(
                    f'column {_i} {len(_cards)} cards vs count {_cnt}')
        if set(_sp_items) != set(_card_all):
            _problems.append(
                f'specials dropdown hrefs {sorted(set(_sp_items))} vs '
                f'card hrefs {sorted(set(_card_all))}')
        if set(_tpl_items) != set(_card_all):
            _problems.append(
                f'template dropdown hrefs {sorted(set(_tpl_items))} vs '
                f'card hrefs {sorted(set(_card_all))}')
        if _problems:
            fail('special_count_mismatch',
                 'special-issue counts out of sync: '
                 + '; '.join(_problems)
                 + '; sync homepage dropdown, specials dropdown and '
                   'specials columns in one commit')
    except (OSError, UnicodeError, NameError) as e:
        fail('special_count_mismatch',
             f'cannot cross-check special counts: {e}')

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
            fragment_ids.update(_id_attrs(text))
            if sub == 'data/extras':
                brk_ids.update(
                    a or b for a, b in re.findall(
                        r'<article[^>]*' + _ID_ATTR_RE, text))

    # .ttl whole-paragraph bold gate: title only in .ttl (<=52 direct
    # bold chars), metadata in ttl-meta, body in ttl-body. Hard fail in
    # every mode so --strict (and plain runs) both block a recurrence.
    _ttl_violations, _ttl_count, _ttl_bold_max = _ttl_bold_violations(root)
    stats['ttl_count'] = _ttl_count
    stats['ttl_bold_max'] = _ttl_bold_max
    for _rel, _sec, _bl, _head in _ttl_violations:
        fail('ttl_whole_paragraph_bold',
             f'{_rel} section {_sec}: .ttl direct bold {_bl} chars '
             f'> {TTL_BOLD_MAX}: {_head}...; split title / ttl-meta / '
             'ttl-body (whole paragraph must not sit in .ttl)')

    # .wx-cond whole-paragraph bold gate (2026-12-26): front line
    # <=120 chars with tonight/source/temp, overflow in .wx-detail.
    (_wx_violations, _wx_count, _wx_max,
     _wx_front) = _wx_cond_violations(root)
    stats['wx_cond_count'] = _wx_count
    stats['wx_cond_max'] = _wx_max
    stats['wx_cond_front_violations'] = len(_wx_front)
    for _rel, _bl, _head in _wx_violations:
        fail('wx_cond_whole_paragraph_bold',
             f'{_rel}: .wx-cond bold {_bl} chars > {WX_COND_MAX}: '
             f'{_head}...; split cond / wx-detail, humidity sentence '
             'into dl rows')
    for _rel, _head in _wx_front:
        fail('wx_cond_front_incomplete',
             f'{_rel}: .wx-cond front line has no tonight/source/temp '
             f'marker: {_head}...; cond must carry the complete first '
             'sentence (source + tonight) within 120 chars')

    # Machine guards (2026-12-22): hard fail in every mode, strict
    # included; see _machine_guard_violations for measured criteria.
    _guard_violations, _guard_stats = _machine_guard_violations(
        root, index_text)
    stats.update(_guard_stats)
    for _code, _msg in _guard_violations:
        fail(_code, _msg)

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
    for name in ('feed.xml', 'extra-feed.xml', 'specials-feed.xml', 'sitemap.xml', 'robots.txt'):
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

    # 2026-12-22 three-feed contract: main=daily only, extra=extras,
    # specials=specials/tutorials; counts reconcile with updates/issues.
    for _fname, _key, _pat in (
            ('feed.xml', 'rss_items', r'#\d{4}-\d{2}-\d{2}$'),
            ('extra-feed.xml', 'extra_rss_items', r'#brk-[a-z0-9-]+$'),
            ('specials-feed.xml', 'specials_rss_items', r'/[a-z0-9-]+\.html$')):
        _fp = root / _fname
        if not _fp.is_file():
            continue
        try:
            _items = ET.parse(_fp).getroot().find('channel').findall('item')
        except Exception as _e:
            fail('rss_structure', f'{_fname} unparseable: {_e}')
            continue
        stats[_key] = len(_items)
        for _it in _items:
            _link = (_it.findtext('link') or '').strip()
            if not re.search(_pat, _link):
                fail('rss_bad_link', f'{_fname} item link shape: {_link[:100]}')
    try:
        _upd = json.loads((root / 'data/updates-manifest.json').read_text(encoding='utf-8'))['items']
        _exp_extra = sum(1 for i in _upd if i.get('type') == 'extra')
        _exp_spec = len(_upd) - _exp_extra
        if stats.get('extra_rss_items') not in (None, _exp_extra):
            fail('rss_count', f"extra-feed {stats.get('extra_rss_items')} != updates extras {_exp_extra}")
        if stats.get('specials_rss_items') not in (None, _exp_spec):
            fail('rss_count', f"specials-feed {stats.get('specials_rss_items')} != updates specials/tutorials {_exp_spec}")
    except Exception:
        pass
    feed = root / 'feed.xml'
    if feed.is_file():
        try:
            tree = ET.parse(feed)
            rss_root = tree.getroot()
            channel = rss_root.find('channel')
            if rss_root.tag != 'rss':
                fail('rss_structure', 'Feed root element is not <rss>')
            elif rss_root.get('version') != '2.0':
                # R2-O251: shipped contract is RSS 2.0 exactly;
                # a missing or foreign version hard-fails.
                fail('rss_structure',
                     'RSS version must be "2.0", got '
                     + repr(rss_root.get('version')))
            if channel is None:
                fail('rss_structure', 'RSS channel missing')
            else:
                for field in ('title', 'link', 'description'):
                    if not (channel.findtext(field) or '').strip():
                        warn('rss_channel_fields', 'RSS channel missing ' + field)
                # R2-O253: channel link is the homepage itself.
                channel_link = (channel.findtext('link') or '').strip()
                if channel_link and channel_link != SITE_BASE_URL:
                    fail('rss_bad_link',
                         'RSS channel link must be the site homepage: '
                         + channel_link[:100])
                # R2-O252: lastBuildDate under the same RFC 2822
                # +0800 contract as item pubDates.
                from email.utils import parsedate_to_datetime as _pdt
                lbd = (channel.findtext('lastBuildDate') or '').strip()
                if not lbd:
                    fail('rss_bad_lastbuilddate',
                         'RSS channel lastBuildDate missing')
                else:
                    try:
                        lbd_dt = _pdt(lbd)
                    except (TypeError, ValueError, OverflowError):
                        lbd_dt = None
                    if lbd_dt is None or lbd_dt.tzinfo is None \
                            or lbd_dt.utcoffset() != timedelta(hours=8):
                        fail('rss_bad_lastbuilddate',
                             'lastBuildDate must be RFC 2822 +0800: '
                             + lbd[:60])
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
                        if not _is_feed_item_url(link):
                            fail('rss_bad_link',
                                 'RSS item link must be a site hash '
                                 'route (#YYYY-MM-DD or #brk-<slug>): '
                                 + link[:100])
                    guid_el = item.find('guid')
                    guid = (guid_el.text or '').strip() \
                        if guid_el is not None else ''
                    if guid:
                        guids.append(guid)
                        # R2-O253: permalink guids (isPermaLink true
                        # or absent, the RSS default) are URLs and
                        # must follow the same route shape; opaque
                        # isPermaLink="false" guids stay exempt.
                        permalink = guid_el.get('isPermaLink')
                        if permalink is not None and permalink.lower() \
                                not in ('true', 'false'):
                            fail('rss_bad_guid',
                                 'guid isPermaLink must be true/false: '
                                 + permalink[:40])
                        elif (permalink is None
                              or permalink.lower() == 'true') \
                                and not _is_feed_item_url(guid):
                            fail('rss_bad_guid',
                                 'Permalink guid must be a site hash '
                                 'route: ' + guid[:100])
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
                            elif dt.utcoffset() != timedelta(hours=8):
                                # R2-O252: +0800 contract is exact,
                                # not merely timezone-aware.
                                fail('rss_pubdate_offset',
                                     'pubDate offset must be +0800: '
                                     + pub[:60])
                            else:
                                pubdates.append(dt.astimezone(timezone.utc))
                if len(links) != len(set(links)):
                    fail('rss_duplicate_links', 'Duplicate RSS item links')
                if guids and len(guids) != len(set(guids)):
                    fail('rss_duplicate_guids', 'Duplicate RSS GUIDs')
                if len(guids) < len(items):
                    fail('rss_missing_guids', f'{len(items) - len(guids)} RSS items lack GUID')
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
            # R2-O255: root must be {ns}urlset; entries are its
            # direct ns:url children, never a deep search that a
            # renamed wrapper root could smuggle through.
            if tree.getroot().tag != ns + 'urlset':
                fail('sitemap_structure',
                     'Sitemap root element is not {ns}urlset: '
                     + str(tree.getroot().tag)[:80])
            entries = []
            for url_el in tree.getroot().findall(ns + 'url'):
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
                if loc not in SITEMAP_ALLOWED_LOCS:
                    fail('sitemap_bad_url',
                         'Sitemap loc must be the homepage or a '
                         'standalone page on this site: ' + loc[:100])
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
            # R2-O191: homepage lastmod contract. The homepage carries
            # every issue (hash routing), so its lastmod is
            # max(latest issue date, all recorded contentModifiedAt)
            # from issues-manifest -- a historical correction moves
            # it even when no new issue is published. Only real
            # recorded dates count; never build time. A malformed
            # manifest is failed by the schema check below, not
            # trusted here.
            home_expected = None
            try:
                _im_home = json.loads(
                    (root / 'data' / 'issues-manifest.json')
                    .read_text(encoding='utf-8'))
            except (OSError, UnicodeError, json.JSONDecodeError):
                _im_home = None
            if isinstance(_im_home, dict) \
                    and isinstance(_im_home.get('issues'), list):
                recorded = []
                for it in _im_home['issues']:
                    if not isinstance(it, dict):
                        continue
                    for key in ('date', 'contentModifiedAt'):
                        val = it.get(key)
                        if _is_str(val) and re.fullmatch(
                                r'\d{4}-\d{2}-\d{2}', val):
                            try:
                                recorded.append(date.fromisoformat(val))
                            except ValueError:
                                pass
                if recorded:
                    home_expected = max(recorded)
            if home_expected is None and issue_dates:
                home_expected = max(issue_dates)
            # R2-O254: homepage entry must exist (exactly once;
            # duplicates already fail sitemap_duplicate_loc) and
            # is identified by exact SITE_BASE_URL match only, so
            # a foreign domain with the same path cannot pose.
            home_entries = [(loc, lm) for loc, lm in entries
                            if loc == SITE_BASE_URL]
            if not home_entries:
                fail('sitemap_missing_home',
                     'Sitemap has no homepage entry ' + SITE_BASE_URL)
            if home_expected is not None:
                for loc, lastmod in home_entries:
                    if re.fullmatch(r'\d{4}-\d{2}-\d{2}', lastmod or ''):
                        try:
                            if date.fromisoformat(lastmod) != home_expected:
                                fail('sitemap_home_lastmod_stale',
                                     f'Homepage lastmod {lastmod} != '
                                     f'max(latest issue, contentModifiedAt) '
                                     f'{home_expected.isoformat()}')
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
        if name == 'tutorial-antigravity.html':
            # R2-O292: frozen chapter anchors -- every h2/h3 in the
            # three version bodies needs a non-empty explicit id,
            # unique across the page, or old links silently retarget
            # when a chapter is inserted.
            tp = _TutorialHeadingParser()
            try:
                tp.feed(text)
            except ValueError as e:
                fail('html_read_error', name + ': ' + str(e))
            else:
                for body_id in ('tut-a', 'tut-b', 'tut-c'):
                    if body_id not in tp.bodies_seen:
                        fail('tutorial_heading_id',
                             name + ' missing version body #' + body_id)
                    elif not any(b == body_id for b, _t, _i in tp.headings):
                        fail('tutorial_heading_id',
                             name + ' #' + body_id + ' has no h2/h3 headings')
                missing = [(b, t) for b, t, i in tp.headings
                           if not (i and i.strip())]
                if missing:
                    fail('tutorial_heading_id',
                         name + ' %d tutorial heading(s) lack an explicit '
                         'id (first: #%s %s); positional runtime ids '
                         'drift when chapters are inserted'
                         % (len(missing), missing[0][0], missing[0][1]))
                heading_ids = [i for _b, _t, i in tp.headings if i]
                dup_headings = [x for x, n in Counter(heading_ids).items()
                                if n > 1]
                if dup_headings:
                    fail('tutorial_heading_id',
                         name + ' duplicated tutorial heading ids: '
                         + ', '.join(dup_headings[:8]))
                # R2-O301/O303: shared anchor baseline (id -> normalised
                # title). Every baseline id must still exist with the
                # same title -- deleting, renaming without updating the
                # baseline, or swapping two ids all hard-fail; new
                # chapters with fresh unique ids are allowed. The
                # baseline file itself is part of the review surface.
                baseline_path = (root / 'tests' / 'fixtures'
                                 / 'tutorial-anchor-baseline.json')
                baseline = None
                try:
                    baseline = json.loads(
                        baseline_path.read_text(encoding='utf-8'))
                except (OSError, UnicodeError, ValueError) as e:
                    fail('tutorial_heading_id',
                         name + ' anchor baseline unreadable: ' + str(e))
                if isinstance(baseline, dict):
                    drift = [bid for bid, title in baseline.items()
                             if tp.heading_texts.get(bid) != title]
                    if drift:
                        fail('tutorial_heading_id',
                             name + ' %d baseline anchor(s) missing or '
                             'retitled (first: %s); update the baseline '
                             'in the same change if intentional'
                             % (len(drift), drift[0]))
                    stats['tutorial_anchor_baseline_checked'] = len(baseline)
                elif baseline is not None:
                    fail('tutorial_heading_id',
                         name + ' anchor baseline is not a JSON object')
                stats['tutorial_headings_checked'] = len(tp.headings)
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
    aria_missing = []
    aria_checked = 0
    for name, pg, kind in pages:
        own_ids = set(pg.ids)
        if kind in ('index', 'standalone') and name != '404.html':
            expected = SITE_BASE_URL if kind == 'index' else SITE_BASE_URL + name
            if pg.canonicals != [expected]:
                fail('canonical_mismatch', name + ' canonical ' + repr(pg.canonicals) + ' != ' + expected)
            if pg.og_urls != [expected]:
                fail('og_url_mismatch', name + ' og:url ' + repr(pg.og_urls) + ' != ' + expected)
            for _img in pg.og_images:
                if not _img.startswith(SITE_BASE_URL) or not (root / _img[len(SITE_BASE_URL):].split('#')[0].split('?')[0]).is_file():
                    fail('og_image_missing', name + ' og:image ' + repr(_img))
        allowed = own_ids if kind == 'standalone' else (own_ids | set(fragment_id_owner) if kind == 'index' else own_ids | ids)
        for _attr, _tok in pg.aria_refs:
            aria_checked += 1
            if _tok not in allowed:
                aria_missing.append(name + ' ' + _attr + '=' + _tok)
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

    # R2-O201/O202: zero-CDN gate (formal checker, same calibre as
    # verify-parity checkZeroCdn). External static assets fail even
    # when the integrity record was refreshed; <a> content links to
    # news sources are not assets and are not judged here.
    cdn_refs = []
    for name, pg, kind in pages:
        for tag, attr, ref in pg.asset_refs:
            norm = _normalise_ref(ref or '')
            if re.match(r'(?i)^(https?:)?//', norm) \
                    and not norm.startswith(SITE_BASE_URL):
                cdn_refs.append(f'{name} -> {tag} {attr}={norm[:100]}')
    for css in sorted((root / 'assets' / 'css').glob('*.css')) \
            if (root / 'assets' / 'css').is_dir() else []:
        try:
            css_text = css.read_text(encoding='utf-8', errors='replace')
        except OSError:
            continue
        for m in re.finditer(r"url\(\s*['\"]?([^'\")]+)['\"]?\s*\)",
                             css_text, re.I):
            inner = m.group(1).strip()
            if re.match(r'(?i)^(https?:)?//', inner) \
                    and not inner.startswith(SITE_BASE_URL):
                cdn_refs.append(
                    f"{css.relative_to(root)} -> css url({inner[:100]})")
    cdn_hosts = re.compile(
        r'(cdn|unpkg|jsdelivr|cdnjs|fonts\.googleapis|'
        r'fonts\.gstatic|ajax\.googleapis)', re.I)
    js_files = []
    for sub_dir in ('assets/js', 'assets/js/parts'):
        d = root / sub_dir
        if d.is_dir():
            js_files.extend(sorted(d.glob('*.js')))
    for js in js_files:
        try:
            js_text = js.read_text(encoding='utf-8', errors='replace')
        except OSError:
            continue
        for u in re.findall(
                r'https?://[^\s"\'`<>]+|//[A-Za-z0-9.-]+\.[A-Za-z]{2,}[^\s"\'`<>]*',
                js_text):
            if u.startswith(SITE_BASE_URL):
                continue
            cdn_refs.append(f'{js.relative_to(root)} -> js {u[:100]}')
        host = cdn_hosts.search(js_text)
        if host:
            cdn_refs.append(
                f'{js.relative_to(root)} -> js CDN host {host.group(0)}')
    # R2-O353: inline scripts on standalone pages + 404 can load
    # external resources without any static asset ref; scan their
    # loading calls (index inline scripts ship via parts/app.js,
    # already covered above as JS files).
    inline_external = []
    for name in STANDALONE + ['404.html']:
        text = page_texts.get(name)
        if text is None:
            continue
        for ref in _inline_script_external_refs(text):
            inline_external.append(f'{name} -> inline script {ref[:100]}')
    cdn_refs.extend(inline_external)
    stats['inline_script_external_refs'] = len(inline_external)
    if cdn_refs:
        fail('external_cdn_asset',
             f'{len(cdn_refs)} static asset refs point at an external '
             'origin (zero-CDN contract); examples: '
             + ', '.join(sorted(set(cdn_refs))[:10]))
    stats['external_cdn_assets'] = len(cdn_refs)

    stats['aria_refs_checked'] = aria_checked
    if aria_missing:
        fail('aria_ref_missing', f'{len(aria_missing)} ARIA refs point at missing ids; examples: ' + ', '.join(aria_missing[:10]))

    # robots.txt content, not mere existence.
    robots = root / 'robots.txt'
    if robots.is_file():
        txt = robots.read_text(encoding='utf-8', errors='replace')
        if not txt.strip():
            fail('robots_empty', 'robots.txt is empty')
        elif re.search(r'(?im)^\s*Disallow:\s*/\s*$', txt):
            fail('robots_disallow_all', 'robots.txt disallows the whole site')
        sitemaps = [ln.split('#', 1)[0].split(':', 1)[1].strip() for ln in txt.splitlines() if re.match(r'(?i)^\s*sitemap\s*:', ln.split('#', 1)[0])]
        if sitemaps != [SITE_BASE_URL + 'sitemap.xml']:
            fail('robots_bad_sitemap', 'robots.txt Sitemap ' + repr(sitemaps))

    manifest = root / 'manifest.webmanifest'
    if manifest.is_file():
        try:
            mani = json.loads(manifest.read_text(encoding='utf-8'))
        except (OSError, UnicodeError, json.JSONDecodeError) as e:
            fail('pwa_manifest_invalid', str(e)); mani = None
        if isinstance(mani, dict):
            base = SITE_BASE_URL + 'manifest.webmanifest'
            start = urljoin(base, mani.get('start_url') or '')
            scope = urljoin(base, mani.get('scope') or '.')
            if not start.startswith(SITE_BASE_URL):
                fail('pwa_bad_start_url', 'start_url outside site: ' + start)
            else:
                rel = start[len(SITE_BASE_URL):].split('#')[0].split('?')[0] or 'index.html'
                if not (root / rel).is_file():
                    fail('pwa_bad_start_url', 'start_url file missing: ' + rel)
            if not scope.startswith(SITE_BASE_URL) or not start.startswith(scope):
                fail('pwa_bad_scope', 'scope ' + scope + ' does not contain start_url ' + start)
            for sc in mani.get('shortcuts') or []:
                u = urljoin(base, (sc or {}).get('url') or '')
                rel = u[len(SITE_BASE_URL):].split('#')[0].split('?')[0] if u.startswith(SITE_BASE_URL) else None
                if rel == '': rel = 'index.html'
                if not rel or not (root / rel).is_file():
                    fail('pwa_bad_shortcut', 'shortcut url invalid: ' + u)
            icons = mani.get('icons')
            if not isinstance(icons, list) or not icons:
                fail('pwa_bad_icon', 'manifest icons missing')
            else:
                actual_sizes = []
                for ic in icons:
                    src = (ic or {}).get('src') or ''
                    if '://' in src or src.startswith('//') or '..' in src.split('/'):
                        fail('pwa_bad_icon', 'icon src invalid: ' + src); continue
                    f = root / src.lstrip('/')
                    if not f.is_file():
                        fail('pwa_bad_icon', 'icon file missing: ' + src); continue
                    data = f.read_bytes()[:24]
                    if data[:8] == b'\x89PNG\r\n\x1a\n' and len(data) >= 24:
                        w, h = struct.unpack('>II', data[16:24]); actual_sizes.append((w, h))
                        declared = (ic.get('sizes') or '').split()
                        if f'{w}x{h}' not in declared and 'any' not in declared:
                            fail('pwa_bad_icon', f'icon {src} declared {declared} actual {w}x{h}')
                    purpose = (ic.get('purpose') or 'any').split()
                    if any(t not in ('any', 'maskable', 'monochrome') for t in purpose):
                        fail('pwa_bad_icon', 'icon purpose invalid: ' + repr(purpose))
                if actual_sizes and not (any(w >= 192 and h >= 192 for w, h in actual_sizes) and any(w >= 512 and h >= 512 for w, h in actual_sizes)):
                    fail('pwa_bad_icon', 'icons lack 192/512 sizes: ' + repr(actual_sizes))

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
    # [2026-12-26 拆索引] load + validate search shards, merge
    # entries in manifest order into parsed_core so every
    # downstream cross-check sees the same entry list as before.
    _search_manifest = parsed_core.get('search-index.json')
    if isinstance(_search_manifest, dict) and isinstance(
            _search_manifest.get('shards'), list):
        _merged_entries = []
        _listed_shards = set()
        for _sh in _search_manifest['shards']:
            if not isinstance(_sh, dict):
                continue
            _rel = _sh.get('file')
            if not isinstance(_rel, str) or not re.fullmatch(
                    r'data/search/[a-z0-9-]+\.json', _rel):
                continue
            _listed_shards.add(_rel)
            _target = root / _rel
            if not _target.is_file():
                fail('search_shard_missing', _rel + ' listed but missing')
                continue
            _raw = _target.read_bytes()
            if _sh.get('bytes') != len(_raw):
                fail('search_shard_bytes',
                     f'{_rel} manifest bytes {_sh.get("bytes")} != disk {len(_raw)}')
            if len(_raw) >= 3_900_000:
                fail('search_shard_too_large',
                     f'{_rel} {len(_raw)} bytes >= push batch cap')
            try:
                _part = json.loads(_raw.decode('utf-8'))
            except (UnicodeError, json.JSONDecodeError) as e:
                fail('invalid_json', _rel + ': ' + str(e))
                continue
            if not isinstance(_part, dict) \
                    or _part.get('buildVersion') != _search_manifest.get('buildVersion') \
                    or not isinstance(_part.get('entries'), list) \
                    or _part.get('totalEntries') != len(_part.get('entries') or []) \
                    or _part.get('totalEntries') != _sh.get('totalEntries'):
                fail('search_shard_mismatch',
                     _rel + ' buildVersion/totalEntries mismatch')
                continue
            for _i, _it in enumerate(_part['entries']):
                if not isinstance(_it, dict) or not all(
                        isinstance(_it.get(_k), str) and _it.get(_k)
                        for _k in ('type', 'anchorId', 'title', 'text')) \
                        or not isinstance(_it.get('date'), str):
                    fail('json_schema',
                         f'{_rel} entries[{_i}] missing string fields')
                    break
            _merged_entries.extend(_part['entries'])
        _anchors = [e.get('anchorId') for e in _merged_entries
                    if isinstance(e, dict)]
        if len(_anchors) != len(set(_anchors)):
            fail('json_schema', 'search entries[].anchorId must be unique')
        if _search_manifest.get('totalEntries') != len(_merged_entries):
            fail('search_shard_mismatch',
                 'merged shard entries != manifest totalEntries')
        _search_dir = root / 'data' / 'search'
        if _search_dir.is_dir():
            for _orphan in sorted(_search_dir.glob('*.json')):
                _orel = 'data/search/' + _orphan.name
                if _orel not in _listed_shards:
                    fail('search_shard_orphan',
                         _orel + ' on disk but not in manifest')
        _seqs = [e.get('_seq') for e in _merged_entries
                 if isinstance(e, dict)]
        if sorted(_seqs, key=lambda v: (not _is_int(v), v)) != list(
                range(len(_merged_entries))):
            fail('search_shard_mismatch',
                 'shard _seq values are not a 0..n-1 permutation')
        _merged_entries.sort(key=lambda e: e.get('_seq', 0)
                             if isinstance(e, dict) else 0)
        for _e in _merged_entries:
            if isinstance(_e, dict):
                _e.pop('_seq', None)
        _search_manifest['entries'] = _merged_entries
    stats['json_files'] = len(json_files)
    if not json_files:
        warn('structured_data_not_present', 'No data/*.json found')

    # R2-O189: cross-verify the runtime fragment hashes. The loader
    # refuses a fragment whose sha256 differs from issues-manifest,
    # so the offline gate must recompute every recorded fragment
    # hash against the file on disk -- format-only schema checks let
    # a wrong-but-well-formed hash (with the outer integrity record
    # refreshed) pass here while the browser rejects the issue.
    frag_checked = 0
    frag_mismatches = []
    im_frag = parsed_core.get('issues-manifest.json')
    if isinstance(im_frag, dict):
        for key in ('issues', 'extras'):
            items = im_frag.get(key)
            if not isinstance(items, list):
                continue
            for it in items:
                if not isinstance(it, dict):
                    continue
                rel = it.get('sourcePath')
                declared = it.get('sha256')
                if not _is_str(rel) or not _is_str(declared) \
                        or not re.fullmatch(r'[0-9a-f]{64}', declared):
                    continue  # schema check already fails these
                parts = rel.split('/')
                if rel.startswith('/') or '\\' in rel or '..' in parts \
                        or '' in parts or '.' in parts:
                    frag_mismatches.append(rel + ' unsafe sourcePath')
                    continue
                target = root / rel
                if not target.is_file():
                    frag_mismatches.append(rel + ' listed but missing on disk')
                    continue
                frag_checked += 1
                if hashlib.sha256(target.read_bytes()).hexdigest() != declared:
                    frag_mismatches.append(rel + ' fragment sha256 mismatch')
    if frag_mismatches:
        fail('fragment_hash_mismatch',
             f'{len(frag_mismatches)} issues-manifest fragment hashes do '
             'not match the files on disk; examples: '
             + ', '.join(sorted(set(frag_mismatches))[:10]))
    stats['fragment_hashes_checked'] = frag_checked

    # R2-O193/O194/O195/O196: cross-file semantic reconciliation of
    # the derived data (collections / search-index / issues-manifest).
    # Schema checks alone let a well-formed but wrong reference
    # (issueId 999, a retitled collection row, a date in two weeks)
    # pass once the outer integrity record was refreshed.
    im_x = parsed_core.get('issues-manifest.json')
    coll_x = parsed_core.get('collections.json')
    search_x = parsed_core.get('search-index.json')
    x_problems = []

    def _valid_ds(v):
        if not _is_str(v) or not re.fullmatch(r'\d{4}-\d{2}-\d{2}', v):
            return None
        try:
            return date.fromisoformat(v)
        except ValueError:
            return None

    def _cn_date(ds):
        y, mo, d = (int(x) for x in ds.split('-'))
        return f'{y}年{mo}月{d}日'

    issues_x = []
    extras_x = []
    if isinstance(im_x, dict):
        if isinstance(im_x.get('issues'), list):
            issues_x = [i for i in im_x['issues'] if isinstance(i, dict)]
        if isinstance(im_x.get('extras'), list):
            extras_x = [i for i in im_x['extras'] if isinstance(i, dict)]
    issue_by_date = {i['date']: i for i in issues_x if _is_str(i.get('date'))}
    issue_dates_x = set(issue_by_date)
    # R2-O208/O209/O210: authoritative fragments, re-extracted once.
    frag_html_by_date = {}
    extract_by_ds = {}
    section_text_by_id = {}
    for it in issues_x:
        rel = it.get('sourcePath')
        ds = it.get('date')
        if not _is_str(rel) or not _is_str(ds) or '..' in rel.split('/'):
            continue
        target = root / rel
        if not target.is_file():
            continue
        html = target.read_text(encoding='utf-8-sig', errors='replace')
        frag_html_by_date[ds] = html
        extract_by_ds[ds] = _x_extract_issue(html)
        _secs = _x_sections(html)
        _pillar = ['weather','news','events','campus','headlines','highlights','finance','sports','gossip','wellness','meal','english','ai','agent','history','quote','poem','reading','astronomy','astro','tarot','song','anime','flashnews']
        _cn = ['一','二','三','四','五','六','七','八','九','十','十一','十二','十三','十四','十五','十六','十七','十八','十九','二十','二十一','二十二','二十三','二十四']
        _keys = [x['id'].rsplit('-',1)[-1] for x in _secs if x.get('id')]
        _ord = {}
        for _suf in _pillar:
            if _suf in _keys and _suf not in _ord:
                _ord[_suf] = len(_ord) + 1
        for sec in _secs:
            hm = re.search(r'<h[234][^>]*>([\s\S]*?)</h[234]>',
                           sec['html'], re.I)
            _txt = _x_strip_text(sec['html'])
            _o = _ord.get(sec['id'].rsplit('-',1)[-1]) if sec.get('id') else None
            if _o and _o <= len(_cn):
                _txt = re.sub(r'^其[一二三四五六七八九十]+\s+', '其' + _cn[_o-1] + ' ', _txt)
            section_text_by_id[sec['id']] = (
                _x_strip_text(hm.group(1)) if hm else it.get('title'),
                _txt)
    if isinstance(coll_x, dict) and issues_x:
        dates_x = coll_x.get('dates')
        if isinstance(dates_x, list) and all(_is_str(d) for d in dates_x):
            if len(dates_x) != len(set(dates_x)):
                x_problems.append('collections dates contain duplicates')
            if set(dates_x) != issue_dates_x:
                x_problems.append(
                    'collections dates != issue dates (missing '
                    + ','.join(sorted(issue_dates_x - set(dates_x))[:5])
                    + '; ghost '
                    + ','.join(sorted(set(dates_x) - issue_dates_x)[:5]) + ')')
            if coll_x.get('totalIssues') != len(issues_x):
                x_problems.append('collections totalIssues != len(issues)')
            if coll_x.get('totalDates') != len(dates_x):
                x_problems.append('collections totalDates != len(dates)')
            if dates_x and coll_x.get('latestDate') != max(dates_x):
                x_problems.append('collections latestDate != max(dates)')
            for f in ('files', 'byDate'):
                obj = coll_x.get(f)
                if isinstance(obj, dict) and set(obj) != set(dates_x):
                    x_problems.append(f'collections {f} keys != dates')
            files_x = coll_x.get('files')
            if isinstance(files_x, dict):
                for ds, rel in files_x.items():
                    it = issue_by_date.get(ds)
                    if it is not None and rel != it.get('sourcePath'):
                        x_problems.append(
                            f'collections files[{ds}] != sourcePath')
        # R2-O209: collections rows must match the fragments, not
        # only the search index (both derived layers tampered
        # consistently must still fail).
        if extract_by_ds:
            sorted_ds = sorted(extract_by_ds)
            def _rows(key, fields, reverse):
                seq = reversed(sorted_ds) if reverse else sorted_ds
                out = []
                for ds in seq:
                    v = extract_by_ds[ds].get(key)
                    if v:
                        row = {'ds': ds, 'title': v.get('title')}
                        for f in fields:
                            row[f] = v.get(f) or ''
                        out.append(row)
                return out
            def _norm_rows(rows, fields):
                if not isinstance(rows, list):
                    return None
                out = []
                for r in rows:
                    if not isinstance(r, dict):
                        return None
                    row = {'ds': r.get('ds'), 'title': r.get('title')}
                    for f in fields:
                        row[f] = r.get(f) or ''
                    out.append(row)
                return out
            groups_x = coll_x.get('groups')
            seen_group_keys = set()
            if isinstance(groups_x, list):
                for g in groups_x:
                    if not isinstance(g, dict):
                        continue
                    gkey = g.get('key')
                    if gkey not in ('reading', 'song', 'poem',
                                    'quoteColl', 'astronomy'):
                        x_problems.append(
                            f'collections group {gkey!r} unknown')
                        continue
                    seen_group_keys.add(gkey)
                    if _norm_rows(g.get('rows'), ('sub',)) != \
                            _rows(gkey, ('sub',), True):
                        x_problems.append(
                            f'collections group {gkey} rows != '
                            'fragment extraction')
            for gkey in ('reading', 'song', 'poem', 'quoteColl',
                         'astronomy'):
                if gkey not in seen_group_keys and _rows(gkey, ('sub',), True):
                    x_problems.append(
                        f'collections group {gkey} missing but '
                        'fragments extract rows')
            for kind, fields, reverse in (('anime', ('sub', 'syn'), True),
                                          ('agent', ('sub', 'tool'), False)):
                obj = coll_x.get(kind)
                rows = obj.get('rows') if isinstance(obj, dict) else None
                if _norm_rows(rows, fields) != _rows(kind, fields, reverse):
                    x_problems.append(
                        f'collections {kind} rows != fragment extraction')
            # byDate payload (headlines/flashnews/quickread) likewise.
            by_date_x = coll_x.get('byDate')
            if isinstance(by_date_x, dict):
                for ds in sorted_ds:
                    rec = {}
                    for k in ('headlines', 'flashnews', 'quickread'):
                        if extract_by_ds[ds].get(k):
                            rec[k] = extract_by_ds[ds][k]
                    if by_date_x.get(ds) != rec:
                        x_problems.append(
                            f'collections byDate[{ds}] != fragment '
                            'extraction')
        # O196: weeks partition.
        weeks_x = coll_x.get('weeks')
        spans_x = weeks_x.get('spans') if isinstance(weeks_x, dict) else None
        if isinstance(spans_x, list):
            seen_days = []
            prev_mon = None
            latest_flags = []
            for wi, span in enumerate(spans_x):
                if not isinstance(span, dict):
                    x_problems.append(f'weeks.spans[{wi}] must be an object')
                    continue
                mon = _valid_ds(span.get('mon'))
                sun = _valid_ds(span.get('sun'))
                days = span.get('days')
                if mon is None or sun is None:
                    x_problems.append(f'weeks.spans[{wi}] mon/sun invalid')
                    continue
                if mon.weekday() != 0:
                    x_problems.append(f'weeks.spans[{wi}].mon is not a Monday')
                if sun != mon + timedelta(days=6):
                    x_problems.append(f'weeks.spans[{wi}].sun != mon + 6 days')
                if prev_mon is not None:
                    gap = (mon - prev_mon).days
                    if gap <= 0 or gap % 7:
                        x_problems.append(
                            'weeks spans not in weekly sequence at '
                            + span.get('mon', '?'))
                prev_mon = mon
                if not isinstance(days, list) or not days:
                    x_problems.append(f'weeks.spans[{wi}].days must be non-empty')
                    days = []
                # R2-O211: only valid date strings enter seen_days /
                # sorted(); non-string or invalid elements are a
                # structured mismatch, never a TypeError crash.
                valid_days = []
                for ds in days:
                    d = _valid_ds(ds)
                    if d is None:
                        x_problems.append(
                            f'weeks.spans[{wi}] day {ds!r} is not a '
                            'valid YYYY-MM-DD date string')
                        continue
                    if not (mon <= d <= sun):
                        x_problems.append(
                            f'weeks.spans[{wi}] day {ds} outside mon-sun')
                    valid_days.append(ds)
                    seen_days.append(ds)
                if valid_days != sorted(valid_days):
                    x_problems.append(f'weeks.spans[{wi}].days not sorted')
                latest_flags.append(span.get('isLatest') is True)
                key_items = span.get('keyItems')
                if not isinstance(key_items, list):
                    x_problems.append(f'weeks.spans[{wi}].keyItems must be a list')
                else:
                    for ki in key_items:
                        if not isinstance(ki, dict) \
                                or ki.get('ds') not in valid_days \
                                or not _is_str(ki.get('t')) \
                                or not isinstance(ki.get('href'), str):
                            x_problems.append(
                                f'weeks.spans[{wi}].keyItems entry '
                                'outside its week or malformed')
                            break
                    # R2-O208: keyItems content re-derived from the
                    # fragments (quickread/headlines, builder rules).
                    if extract_by_ds:
                        norm_ki = [
                            {'t': ki.get('t'), 'href': ki.get('href'),
                             'ds': ki.get('ds')}
                            if isinstance(ki, dict) else ki
                            for ki in key_items]
                        if norm_ki != _x_key_items(valid_days,
                                                   extract_by_ds):
                            x_problems.append(
                                f'weeks.spans[{wi}].keyItems != '
                                'fragment quickread/headlines extraction')
            if len(seen_days) != len(set(seen_days)):
                x_problems.append('a date appears in more than one week')
            if set(seen_days) != issue_dates_x:
                x_problems.append('weeks union != issue dates')
            if spans_x and latest_flags != [False] * (len(spans_x) - 1) + [True]:
                x_problems.append(
                    'exactly the last week must carry isLatest=true')
            stats['weeks_checked'] = len(spans_x)
    if isinstance(search_x, dict) and isinstance(search_x.get('entries'), list):
        entries_x = [e for e in search_x['entries'] if isinstance(e, dict)]
        by_anchor = {}
        for e in entries_x:
            if _is_str(e.get('anchorId')):
                by_anchor.setdefault(e['anchorId'], []).append(e)
        # Expected collection/anime/agent entries recomputed from
        # collections.json with the builder's own rules (O195).
        expected_coll = {}
        if isinstance(coll_x, dict):
            coll_sec = {'quoteColl': 'quote'}
            groups_x = coll_x.get('groups')
            if isinstance(groups_x, list):
                for g in groups_x:
                    if not isinstance(g, dict) or not isinstance(g.get('rows'), list):
                        continue
                    sec = coll_sec.get(g.get('key'), g.get('key'))
                    for row in g['rows']:
                        if not isinstance(row, dict) or _valid_ds(row.get('ds')) is None:
                            continue
                        anchor = f"coll-{sec}-{row['ds']}"
                        expected_coll[anchor] = {
                            'type': 'collection', 'group': g.get('key'),
                            'ds': row['ds'],
                            'date': f"清赏雅集 · {g.get('title')}",
                            'anchorId': anchor, 'title': row.get('title'),
                            'text': ' '.join(x for x in (
                                row.get('title'), row.get('sub') or '',
                                _cn_date(row['ds'])) if x)[:SEARCH_TEXT_MAX_CHARS],
                            'moreBtnId': f'coll-more-{sec}'}
            for kind, label in (('anime', '番影留帧'), ('agent', 'Agent 课札')):
                obj = coll_x.get(kind)
                rows = obj.get('rows') if isinstance(obj, dict) else None
                if not isinstance(rows, list):
                    continue
                for row in rows:
                    if not isinstance(row, dict) or _valid_ds(row.get('ds')) is None:
                        continue
                    anchor = f"coll-{kind}-{row['ds']}"
                    expected_coll[anchor] = {
                        'type': kind, 'ds': row['ds'], 'date': label,
                        'anchorId': anchor, 'title': row.get('title'),
                        'text': ' '.join(x for x in (
                            row.get('title'), row.get('sub') or '',
                            _cn_date(row['ds']),
                            # R2-O332: agent text carries tool,
                            # anime text carries syn.
                            (row.get('tool') if kind == 'agent'
                             else row.get('syn')) or '') if x)[:SEARCH_TEXT_MAX_CHARS]}
        # Real section ids per issue fragment (O194 completeness).
        section_owner = {}
        for it in issues_x:
            rel = it.get('sourcePath')
            if not _is_str(rel) or '..' in rel.split('/'):
                continue
            target = root / rel
            if not target.is_file():
                continue
            text = target.read_text(encoding='utf-8-sig', errors='replace')
            # R2-O330 mirror: top-level sections must all carry id.
            top_total, top_with_id = _x_top_sections(text)
            if top_total != top_with_id:
                x_problems.append(
                    f"{rel}: {top_total - top_with_id} top-level "
                    'section(s) without non-empty id')
            for a, b in re.findall(
                    r'<section\b[^>]*' + _ID_ATTR_RE, text):
                section_owner[a or b] = it
        # Breaking articles from the breaking extra fragment.
        brk_articles = {}
        for ex in extras_x:
            if ex.get('moduleId') != 'breaking':
                continue
            rel = ex.get('sourcePath')
            if _is_str(rel) and (root / rel).is_file():
                text = (root / rel).read_text(
                    encoding='utf-8-sig', errors='replace')
                for m in re.finditer(
                        r'<article\b[^>]*\bclass="[^"]*\bbrk-item(?![-\w])'
                        r'[^"]*"[^>]*' + _ID_ATTR_RE + r'[^>]*>(.*?)</article>',
                        text, re.S):
                    brk_id = m.group(1) if m.group(1) is not None else m.group(2)
                    hm = re.search(r'<h[23][^>]*>(.*?)</h[23]>', m.group(3), re.S)
                    title = re.sub(r'<[^>]+>', ' ', hm.group(1)) if hm else brk_id
                    title = re.sub(r'\s+', ' ', title).strip()
                    # Builder strips entities the same way for titles.
                    title = _x_entities(title)
                    brk_articles[brk_id] = title
        # R2-O333: authoritative published Beijing date per extra,
        # from updates-manifest (never the slug event date).
        brk_published = {}
        um_x = parsed_core.get('updates-manifest.json')
        if isinstance(um_x, dict) and isinstance(um_x.get('items'), list):
            for it in um_x['items']:
                if isinstance(it, dict) and it.get('type') == 'extra' \
                        and _is_str(it.get('id')):
                    ds = _published_beijing_date(it)
                    if ds: brk_published[it['id']] = ds
        extra_by_module = {e['moduleId']: e for e in extras_x
                           if _is_str(e.get('moduleId'))}
        seen_coll = set()
        seen_sections = set()
        seen_breaking = set()
        seen_extra = set()
        # Tutorial-page search entries (Google/Codex): moduleId is the
        # target page; anchor must exist on that page. Antigravity is
        # fetched at runtime and must not also appear here.
        tutorial_pages = {'tutorial-google.html', 'tutorial-codex.html', 'tutorial-muse.html', 'tutorial-six-platforms.html', 'tutorial-agent-platform.html', 'kyoani.html', 'harbin-pork.html', 'skills-sh.html', 'declaude.html', 'google-blackfriday.html', 'horse-goat.html', 'hongmao.html', 'year2026.html', 'maeda.html', 'buffett.html', 'huining.html', 'nvidia.html'}
        tutorial_ids = {}
        seen_tutorial = set()
        for e in entries_x:
            typ = e.get('type')
            anchor = e.get('anchorId')
            # R2-O211 audit: unhashable anchor/date/module values
            # must fail structurally, never crash set/dict lookups.
            if not _is_str(anchor):
                x_problems.append(
                    f'search entry anchorId {anchor!r} is not a string')
                continue
            if typ in ('issue', 'issue-section'):
                it = issue_by_date.get(e.get('date')) \
                    if _is_str(e.get('date')) else None
                if it is None:
                    x_problems.append(
                        f'search {anchor}: date {e.get("date")} is not an issue')
                    continue
                if e.get('issueId') != it.get('issueId'):
                    x_problems.append(
                        f'search {anchor}: issueId {e.get("issueId")} != '
                        f"{it.get('issueId')} for {e.get('date')}")
                if e.get('viewId') != it.get('viewId'):
                    x_problems.append(f'search {anchor}: viewId mismatch')
                if typ == 'issue':
                    if anchor != it.get('viewId'):
                        x_problems.append(f'search {anchor}: issue anchor != viewId')
                    # R2-O210: whole-issue title/text from fragment.
                    html = frag_html_by_date.get(e.get('date'))
                    if html is not None and (
                            e.get('title') != it.get('title')
                            or e.get('text') != _x_strip_text(html)[:SEARCH_TEXT_MAX_CHARS]):
                        x_problems.append(
                            f'search {anchor}: issue title/text != '
                            'fragment extraction')
                else:
                    # R2-O210: section title/text re-extracted.
                    exp_sec = section_text_by_id.get(anchor)
                    if exp_sec is not None and (
                            e.get('title') != exp_sec[0]
                            or e.get('text') != exp_sec[1][:SEARCH_TEXT_MAX_CHARS]):
                        x_problems.append(
                            f'search {anchor}: section title/text != '
                            'fragment extraction')
                    seen_sections.add(anchor)
                    owner = section_owner.get(anchor)
                    if owner is None:
                        x_problems.append(
                            f'search {anchor}: no such section in fragments')
                    elif owner.get('date') != e.get('date'):
                        x_problems.append(
                            f'search {anchor}: section belongs to '
                            f"{owner.get('date')}, entry says {e.get('date')}")
            elif typ == 'extra':
                if _is_str(e.get('moduleId')):
                    seen_extra.add(e.get('moduleId'))
                ex = extra_by_module.get(e.get('moduleId')) \
                    if _is_str(e.get('moduleId')) else None
                if ex is None:
                    x_problems.append(
                        f"search {anchor}: moduleId {e.get('moduleId')} "
                        'not in extras manifest')
                else:
                    anchors = ex.get('anchors') or []
                    if e.get('viewId') != 'view-' + str(e.get('moduleId')) \
                            or anchor != (anchors[0] if anchors
                                          else 'view-' + str(e.get('moduleId'))) \
                            or e.get('title') != e.get('moduleId') \
                            or e.get('date') != '':
                        x_problems.append(
                            f'search {anchor}: extra entry fields mismatch')
            elif typ == 'breaking':
                seen_breaking.add(anchor)
                if anchor not in brk_articles:
                    x_problems.append(
                        f'search {anchor}: no such breaking article')
                else:
                    ds = brk_published.get(anchor)
                    if ds is None:
                        x_problems.append(
                            f'search {anchor}: no authoritative '
                            'publishedAt in updates-manifest')
                    elif e.get('ds') != ds \
                            or e.get('date') != f'号外 · {ds[5:]}' \
                            or e.get('title') != brk_articles[anchor]:
                        x_problems.append(
                            f'search {anchor}: breaking ds/date/title mismatch')
            elif typ in ('collection', 'anime', 'agent'):
                seen_coll.add(anchor)
                exp = expected_coll.get(anchor)
                if exp is None:
                    x_problems.append(
                        f'search {anchor}: no matching collections row')
                elif e != exp:
                    diff = [k for k in set(e) | set(exp)
                            if e.get(k) != exp.get(k)]
                    x_problems.append(
                        f'search {anchor}: fields differ from collections '
                        'row: ' + ','.join(sorted(diff)))
            elif typ == 'tutorial':
                page = e.get('moduleId')
                if page not in tutorial_pages:
                    x_problems.append(
                        f'search {anchor}: tutorial moduleId {page!r} '
                        'not an indexed tutorial page')
                else:
                    seen_tutorial.add((page, anchor))
                    if page not in tutorial_ids:
                        target = root / page
                        text = target.read_text(
                            encoding='utf-8-sig', errors='replace') \
                            if target.is_file() else ''
                        tutorial_ids[page] = {
                            a or b for a, b in re.findall(
                                r'<[^>]+' + _ID_ATTR_RE, text)}
                    if anchor not in tutorial_ids[page]:
                        x_problems.append(
                            f'search {anchor}: no such anchor on {page}')
                    if not _is_str(e.get('title')) or not e.get('title') \
                            or not _is_str(e.get('text')) \
                            or not e.get('text'):
                        x_problems.append(
                            f'search {anchor}: tutorial title/text empty')
            else:
                x_problems.append(f'search {anchor}: unknown type {typ!r}')
        if section_owner and seen_sections != set(section_owner):
            x_problems.append(
                'issue-section search anchors != fragment section ids '
                f'({len(seen_sections)} vs {len(section_owner)})')
        if brk_articles and seen_breaking != set(brk_articles):
            x_problems.append('breaking search anchors != breaking articles')
        if extra_by_module and seen_extra != set(extra_by_module):
            x_problems.append('extra search entries != extras manifest modules')
        if entries_x and not seen_tutorial:
            x_problems.append(
                'tutorial search entries missing '
                '(tutorial-google/codex not indexed)')
        if expected_coll and seen_coll != set(expected_coll):
            x_problems.append(
                'collection/anime/agent search anchors != collections rows '
                f'({len(seen_coll)} vs {len(expected_coll)})')
        stats['search_entries_cross_checked'] = len(entries_x)
    if x_problems:
        fail('derived_data_mismatch',
             f'{len(x_problems)} cross-file derived-data mismatches; '
             'examples: ' + '; '.join(sorted(set(x_problems))[:10]))
    stats['derived_data_mismatches'] = len(x_problems)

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
            # R2-O212: formal-site essentials are unconditional --
            # deleting the file together with its integrity record
            # must not bypass coverage (that undid O190). Fixtures
            # seed these files; no existence gate for them.
            REQUIRED_STATIC_CORE = (
                'feed.xml', 'extra-feed.xml', 'specials-feed.xml', 'sitemap.xml', 'robots.txt',
                'src/index.template.html', 'manifest.webmanifest',
                'assets/css/flcalc.css', 'assets/js/standalone-edition.js', 'assets/css/standalone-edition.css',
                'assets/fonts/yumeng-serif-400.woff2',
                'assets/fonts/yumeng-serif-700.woff2',
                'data/anime-archive.json',
                # R2-O190: authoritative business inputs that feed
                # the buildVersion hash must be integrity-covered.
                'data/rss-extras-meta.json',
                'build-meta/extract-manifest.json',
                'favicon-32.png',
                'icon-192.png', 'icon-512.png',
                'icon-maskable-512.png', 'apple-touch-icon.png',
                'moments-header.png')
            # Only historic-absence precedent stays optional:
            # themes.css is listed by build.mjs when present but
            # the live site has never shipped it.
            OPTIONAL_STATIC_CORE = ('assets/css/themes.css',)
            missing_required = sorted(
                rel for rel in REQUIRED_STATIC_CORE
                if not (root / rel).is_file())
            if missing_required:
                fail('missing_required_file',
                     f'{len(missing_required)} required static core '
                     'files missing on disk; examples: '
                     + ', '.join(missing_required[:10]))
            coverage.update(REQUIRED_STATIC_CORE)
            coverage.update(rel for rel in OPTIONAL_STATIC_CORE
                            if (root / rel).is_file())
            parts_dir = root / 'assets' / 'js' / 'parts'
            if parts_dir.is_dir():
                coverage.update(
                    'assets/js/parts/' + f.name
                    for f in parts_dir.glob('part-*.js') if f.is_file())
            images_dir = root / 'images'
            if images_dir.is_dir():
                # R2-O213: recurse; a nested image (even referenced)
                # must not sit outside integrity coverage.
                coverage.update(
                    f.relative_to(root).as_posix()
                    for f in images_dir.rglob('*') if f.is_file())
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
    # R2-O214: every carrier page exactly once (anime-archive.html
    # and 404.html intentionally carry no update notice).
    UPDATE_NOTICE_PAGES = {'index.html', 'specials.html',
                           'buffett.html', 'nvidia.html', 'maeda.html', 'huining.html', 'harbin-pork.html', 'skills-sh.html', 'declaude.html', 'google-blackfriday.html', 'horse-goat.html', 'hongmao.html', 'year2026.html',  # kyoani 超线不盖戳
                           'tutorial-antigravity.html', 'tutorial-codex.html', 'tutorial-google.html', 'tutorial-muse.html', 'tutorial-six-platforms.html', 'tutorial-agent-platform.html'}
    for name in sorted(UPDATE_NOTICE_PAGES):
        if len(stamps.get(name, [])) != 1:
            fail('update_notice_stamp',
                 f'{name} must carry exactly one '
                 'update-notice.js?v= stamp, found '
                 + str(len(stamps.get(name, []))))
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
        (r'task_id\s*[:=]\s*[0-9a-f]{8}-[0-9a-f-]{27,}|Environment 1|单窗口保活', 'session mechanics'),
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
            # R2-O192: the report must bind the exact integrity
            # manifest it was generated against. Missing field
            # (old-format report) or a hash drift counts as stale,
            # even when stats/buildVersion still line up.
            integrity_file = root / 'build-meta' / 'integrity-manifest.json'
            current_im_sha = (hashlib.sha256(integrity_file.read_bytes())
                              .hexdigest()
                              if integrity_file.is_file() else None)
            if report.get('integrityManifestSha256') != current_im_sha:
                stale.append(
                    'integrityManifestSha256 '
                    f"{report.get('integrityManifestSha256')!r} != "
                    f'current integrity-manifest {current_im_sha!r}')
            # R2-O215: bind the checker itself; Path(__file__)
            # self-locates in any fixture, no exemption needed.
            try:
                current_checker_sha = hashlib.sha256(
                    Path(__file__).read_bytes()).hexdigest()
            except OSError:
                current_checker_sha = None
            if report.get('checkerSha256') != current_checker_sha:
                stale.append(
                    'checkerSha256 '
                    f"{report.get('checkerSha256')!r} != "
                    f'current checker {current_checker_sha!r}')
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
    # R2-O192: bind the report to the integrity-manifest bytes on
    # disk (same digest build.mjs prints at build time).
    integrity_file = root / 'build-meta' / 'integrity-manifest.json'
    integrity_sha = (hashlib.sha256(integrity_file.read_bytes()).hexdigest()
                     if integrity_file.is_file() else None)
    payload = {
        'result': 'fail' if failures or (args.strict and warnings)
                  else 'pass_with_warnings' if warnings else 'pass',
        # O021: anchor the report to the build it describes.
        'buildVersion': stats.get('buildVersion'),
        'generatedAt': datetime.now(timezone.utc).isoformat(timespec='seconds'),
        'integrityManifestSha256': integrity_sha,
        # R2-O215: checker self-fingerprint (see verify side).
        'checkerSha256': hashlib.sha256(
            Path(__file__).read_bytes()).hexdigest(),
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
