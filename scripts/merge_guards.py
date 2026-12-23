#!/usr/bin/env python3
"""Shared merge guards for the daily-issue merge scripts.

Canonical home of the merge-time hard guards (2026-12-22 partition 2).
merge-052.py is the canonical merge script; merge-053.py is copied
from it and imports this module unchanged, so every guard below is
inherited rather than re-typed. A guard failure raises AssertionError
with the label of the step that drifted, before any file is written
where the call site allows it.

Guards:
- must_replace / must_count / must_search: a keyed replace that
  matches the wrong number of times stops the merge instead of
  silently no-oping (the old-base overwrite failure mode).
- assert_base: pre-merge base state (latest merged issue number and
  the specials count text) must match expectation, so a merge never
  runs twice or on a stale base.
- guard_issue_html: post-build issue fragment invariants (ai-note
  zero, colophon issue marker once, no missing-temperature text, no
  numbered title prefix, no markdown rule residue). The .ttl bold
  guard stays in the merge script itself and is passed in as a
  callback so both run before the fragment is written.
"""
import json
import re
from pathlib import Path

_TITLE_PREFIX_RE = re.compile('\\u3010(?:\\u56fd\\u5185|\\u56fd\\u9645)')
_RULE_RESIDUE_RE = re.compile(r'<p\b[^>]*>\s*-{3,}\s*</p>', re.I)
MISSING_TEMP = '\u6c14\u6e29\u672a\u67e5\u5230'


def must_count(text, needle, expected, label):
    """Assert needle occurs exactly expected times; return the count."""
    found = text.count(needle)
    if found != expected:
        raise AssertionError(
            f'merge guard [{label}]: expected {expected} occurrence(s) '
            f'of {needle[:80]!r}, found {found}; base or draft drifted, '
            'stop and reconcile before merging')
    return found


def must_replace(text, old, new, label, expected=1):
    """Replace old with new, asserting the match count first."""
    must_count(text, old, expected, label)
    return text.replace(old, new, expected)


def must_search(pattern, text, label, flags=0):
    """re.search that fails with the step label instead of None."""
    m = re.search(pattern, text, flags)
    if not m:
        raise AssertionError(
            f'merge guard [{label}]: pattern {pattern[:80]!r} not '
            'found; draft format drifted, stop and reconcile')
    return m


def assert_base(root, expect_latest_issue, expect_specials,
                allow_latest=None):
    """Assert the pre-merge base: extract-manifest latest issue and
    the specials count text in template + specials page.

    expect_latest_issue is the issue already merged in the base
    (51 for the 052 merge, 52 for 053). Running a merge twice, or on
    a base that already contains the new issue, fails here before
    anything is written."""
    root = Path(root)
    man = json.loads((root / 'build-meta' / 'extract-manifest.json')
                     .read_text(encoding='utf-8'))
    nums = [r['issueNum'] for r in man['issues']]
    latest = max(nums) if nums else None
    if latest != expect_latest_issue and latest != allow_latest:
        raise AssertionError(
            f'merge guard [base latest issue]: expected base latest '
            f'{expect_latest_issue}'
            + (f' (or {allow_latest} on an idempotent rerun)'
               if allow_latest is not None else '')
            + f', found {latest}; wrong or already-merged base, '
            'stop before writing')
    needle = f'\u5171 {expect_specials} \u7bc7'
    for rel in ('src/index.template.html', 'specials.html'):
        text = (root / rel).read_text(encoding='utf-8')
        must_count(text, needle, 1, f'base specials count in {rel}')
    return latest


def guard_issue_html(issue_html, issue_no, ttl_assert=None):
    """Post-build fragment invariants; call before writing the file."""
    must_count(issue_html, 'ai-note', 0, 'issue ai-note zero')
    must_count(issue_html, f'\u7b2c {issue_no} \u671f', 1,
               'issue colophon marker once')
    must_count(issue_html, '<p class="colophon">', 2,
               'issue colophon two lines')
    must_count(issue_html, MISSING_TEMP, 0,
               'issue missing-temperature zero')
    if _TITLE_PREFIX_RE.search(issue_html):
        raise AssertionError(
            'merge guard [issue numbered title prefix]: numbered '
            'domestic/international prefix found; titles carry no '
            'serial, the template renders the number')
    bad_href = re.findall(r'href="[^"]*\]\([^"]*"', issue_html)
    if bad_href:
        raise AssertionError(
            'merge guard [issue markdown href residue]: '
            f'{len(bad_href)} href(s) swallowed markdown link syntax, '
            f'first: {bad_href[0][:120]}; fix the inline link regex, '
            'links must not cross CJK punctuation into the next link')
    if _RULE_RESIDUE_RE.search(issue_html):
        raise AssertionError(
            'merge guard [issue markdown rule residue]: rule-residue '
            'paragraph leaked into the fragment')
    if ttl_assert is not None:
        ttl_assert(issue_html)
    return True
