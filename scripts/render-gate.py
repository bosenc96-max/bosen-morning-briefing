#!/usr/bin/env python3
"""Local render gate: headless-browser DOM assertions, no screenshots.

Selection (2026-12-22 partition 2): Playwright headless Chromium
from ~/workspace/.venv-playwright, because the temperature band and
the five-pillar grouping are JS-generated DOM that a static parse
cannot see; a static check would pass a page whose band never
renders. The site is served by a throwaway localhost HTTP server
(file:// blocks the fragment fetches). No screenshot diff: every
assertion is a DOM count/text fact, stable across machines.

Assertions:
- latest panel: 18 section.blk, all grouped into the 5 pillars
  (no orphan column outside .cat-group), secnav links match.
- five weather cards in fixed city order; temperature band plate
  present with 5 rows, 5 bars, no missing row, no missing-
  temperature text anywhere in the latest panel.
- specials dual controls: dropdown items and column cards both
  present, counts equal, head count text agrees.
- search/sitemap/feed artifacts exist with non-zero counts
  (search entries, sitemap urls, feed items).

Exit 0 pass, 1 assertion failure, 2 environment problem (Playwright
missing: run with ~/workspace/.venv-playwright/bin/python).
"""
import argparse
import functools
import http.server
import json
import re
import sys
import threading
from pathlib import Path

CITIES = ['鞍山', '卡尔加里', '沈阳', '京都', '海斯']
MISSING_TEMP = '气温未查到'


def artifact_counts(root):
    counts = {}
    search = root / 'data' / 'search-index.json'
    counts['search_entries'] = len(json.loads(
        search.read_text(encoding='utf-8'))['entries']) \
        if search.is_file() else 0
    sitemap = root / 'sitemap.xml'
    counts['sitemap_urls'] = sitemap.read_text(
        encoding='utf-8').count('<url>') if sitemap.is_file() else 0
    feed = root / 'feed.xml'
    counts['feed_items'] = feed.read_text(
        encoding='utf-8').count('<item>') if feed.is_file() else 0
    return counts


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--root', default='.')
    args = ap.parse_args(argv)
    root = Path(args.root).resolve()
    failures = []

    def check(label, ok, detail=''):
        print(f"{'PASS' if ok else 'FAIL'} {label}"
              + (f' ({detail})' if detail else ''))
        if not ok:
            failures.append(label)

    counts = artifact_counts(root)
    for name, n in counts.items():
        check(f'artifact {name}', n > 0, f'count={n}')

    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        print('render-gate: playwright not importable; run with '
              '~/workspace/.venv-playwright/bin/python', file=sys.stderr)
        return 2

    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass

    handler = functools.partial(Quiet, directory=str(root))
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
    port = server.server_address[1]
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch()
            page = browser.new_page(viewport={'width': 390, 'height': 844})
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.goto(f'http://127.0.0.1:{port}/index.html',
                      wait_until='networkidle')
            page.wait_for_selector('#view-latest section.blk',
                                   timeout=15000)
            page.wait_for_timeout(600)
            dom = page.evaluate("""() => {
              const latest = document.querySelector('#view-latest');
              const q = s => latest ? latest.querySelectorAll(s).length : -1;
              return {
                blk: q('section.blk'),
                blkInGroup: q('.cat-group section.blk'),
                catGroups: q('.cat-group'),
                secnav: q('.secnav a'),
                wx: q('article.wx'),
                cities: [...latest.querySelectorAll('article.wx h3')]
                  .map(e => e.textContent.trim()),
                band: q('.wx-band-plate'),
                bandRows: q('.wx-band-row'),
                bandMissing: q('.wx-band-row.is-missing'),
                bandBars: q('.wx-band-bar'),
                missingTemp: latest.textContent.includes('气温未查到'),
              };
            }""")
            check('latest columns grouped, no orphan',
                  dom['blk'] == 18 and dom['blkInGroup'] == dom['blk']
                  and dom['catGroups'] == 5,
                  f"blk={dom['blk']} inGroup={dom['blkInGroup']} "
                  f"groups={dom['catGroups']}")
            check('secnav matches columns', dom['secnav'] == dom['blk'],
                  f"secnav={dom['secnav']}")
            check('five weather cards in city order',
                  dom['wx'] == 5 and dom['cities'] == CITIES,
                  f"wx={dom['wx']} cities={dom['cities']}")
            check('temperature band rendered, complete',
                  dom['band'] == 1 and dom['bandRows'] == 5
                  and dom['bandBars'] == 5 and dom['bandMissing'] == 0,
                  f"band={dom['band']} rows={dom['bandRows']} "
                  f"bars={dom['bandBars']} missing={dom['bandMissing']}")
            check('no missing-temperature text in latest panel',
                  not dom['missingTemp'])
            check('no page errors on index', not errors,
                  '; '.join(errors[:3]))

            page.goto(f'http://127.0.0.1:{port}/specials.html',
                      wait_until='networkidle')
            page.wait_for_timeout(400)
            spec = page.evaluate("""() => ({
              items: document.querySelectorAll('a.special-item').length,
              cards: document.querySelectorAll('a.special-card').length,
              head: (document.querySelector('.special-dropdown-head')
                || {}).textContent || '',
              cols: [...document.querySelectorAll('.special-col-count')]
                .map(e => e.textContent.trim()),
            })""")
            head_n = re.search(r'共\s*(\d+)\s*篇', spec['head'])
            head_n = int(head_n.group(1)) if head_n else None
            col_sum = sum(int(re.search(r'(\d+)', c).group(1))
                          for c in spec['cols'])
            check('specials dual controls agree',
                  spec['items'] > 0
                  and spec['items'] == spec['cards'] == head_n == col_sum,
                  f"dropdown={spec['items']} cards={spec['cards']} "
                  f"head={head_n} columns={spec['cols']}")
            browser.close()
    finally:
        server.shutdown()
    print('render-gate:', 'FAIL ' + ', '.join(failures) if failures
          else 'PASS all assertions')
    return 1 if failures else 0


if __name__ == '__main__':
    sys.exit(main())
