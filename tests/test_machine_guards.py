"""Trigger tests for the 2026-12-22 machine guards (partition 2).

Each guard is proven to fail on a constructed bad sample built on
the miniature site seed from test_site_quality, plus unit tests for
scripts/merge_guards.py and scripts/push-manifest.py. The seed
baseline must carry none of the guard codes.
"""
import importlib.util
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
sys.path.insert(0, str(Path(__file__).resolve().parent))
from site_quality import inspect, _pillar_suffixes  # noqa: E402
import test_site_quality  # noqa: E402
import merge_guards  # noqa: E402


def _load_push_manifest():
    spec = importlib.util.spec_from_file_location(
        'push_manifest', ROOT / 'scripts' / 'push-manifest.py')
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


GUARD_CODES = {
    'ai_note_residue', 'latest_colophon_duplicate',
    'numbered_title_prefix', 'orphan_column', 'orphan_special_page',
    'latest_missing_temperature', 'markdown_rule_residue',
    'checklist_count_mismatch', 'q_whole_paragraph_bold',
    'carb_whole_paragraph_bold', 'markdown_href_residue',
}
PREFIX = '\u3010\u56fd\u5185 1\u3011'
MISSING_TEMP = '\u6c14\u6e29\u672a\u67e5\u5230'


def bad_href_html():
    # The 10 real broken hrefs measured in 053.html on 2026-12-23.
    samples = json.loads(
        (ROOT / 'tests' / 'fixtures' / 'bad-href-053.json')
        .read_text(encoding='utf-8'))
    assert len(samples) == 10
    return ''.join(f'<a href="{s}">x</a>' for s in samples)


class TestMachineGuards(unittest.TestCase):
    def seed(self, p):
        test_site_quality.TestSiteQuality('test_valid_structure').seed(p)

    def codes(self, p):
        errors, _, _ = inspect(p)
        return [e['code'] for e in errors]

    def test_seed_baseline_clean(self):
        with TemporaryDirectory() as d:
            p = Path(d)
            self.seed(p)
            self.assertFalse(GUARD_CODES & set(self.codes(p)))

    def test_each_guard_triggers(self):
        def append(rel, text):
            def mutate(p):
                f = p / rel
                f.write_text(f.read_text(encoding='utf-8') + text,
                             encoding='utf-8')
            return mutate

        def drop_checkbox(p):
            f = p / 'briefing-memory' / 'checklist.md'
            lines = f.read_text(encoding='utf-8').splitlines(True)
            f.write_text(''.join(lines[:-1]), encoding='utf-8')

        def orphan_page(p):
            (p / 'orphan-special.html').write_text(
                '<html lang="zh"><head><title>x</title></head>'
                '<body>x</body></html>', encoding='utf-8')

        cases = {
            'ai_note_residue': append(
                'index.html', '<p class="ai-note">x</p>'),
            'latest_colophon_duplicate': append(
                'data/issues/036.html',
                '<p class="colophon">\u7b2c 036 \u671f</p>'),
            'numbered_title_prefix': append(
                'data/issues/036.html', f'<li>{PREFIX} title</li>'),
            'orphan_column': append(
                'data/issues/036.html',
                '<section class="blk" id="d1206-unknowncol"></section>'),
            'orphan_special_page': orphan_page,
            'latest_missing_temperature': append(
                'data/issues/036.html', f'<p>{MISSING_TEMP}</p>'),
            'markdown_rule_residue': append(
                'data/issues/036.html', '<p>---</p>'),
            'checklist_count_mismatch': drop_checkbox,
            'q_whole_paragraph_bold': append(
                'data/issues/036.html',
                '<p class="q">' + 'quote ' * 30 + '</p>'),
            'carb_whole_paragraph_bold': append(
                'data/issues/036.html',
                '<p class="carb">' + 'carb ' * 15 + '</p>'),
            'markdown_href_residue': append(
                'data/issues/036.html', bad_href_html()),
        }
        for code, mutate in cases.items():
            with self.subTest(code=code), TemporaryDirectory() as d:
                p = Path(d)
                self.seed(p)
                mutate(p)
                self.assertIn(code, self.codes(p), code)

    def test_markdown_href_baseline_stock(self):
        # Historical stock at baseline (050 x4, 051 x8, 052 x9)
        # passes; one above baseline, or any in index/latest, fails.
        samples = json.loads(
            (ROOT / 'tests' / 'fixtures' / 'bad-href-053.json')
            .read_text(encoding='utf-8'))
        self.assertEqual(len(samples), 10)
        with TemporaryDirectory() as d:
            p = Path(d)
            self.seed(p)
            for name, n in (('050.html', 4), ('051.html', 8),
                            ('052.html', 9)):
                (p / 'data' / 'issues' / name).write_text(
                    ''.join(f'<a href="{s}">x</a>'
                            for s in samples[:n]),
                    encoding='utf-8')
            self.assertNotIn('markdown_href_residue', self.codes(p))
            f = p / 'data' / 'issues' / '052.html'
            f.write_text(f.read_text(encoding='utf-8')
                         + f'<a href="{samples[9]}">x</a>',
                         encoding='utf-8')
            self.assertIn('markdown_href_residue', self.codes(p))

    def test_pillar_table_parsed_from_part21(self):
        # A part-21 that omits -reading makes the seeded reading
        # column an orphan, proving the file wins over the fallback;
        # a part-21 defining a custom suffix legitimises it.
        with TemporaryDirectory() as d:
            p = Path(d)
            self.seed(p)
            parts = p / 'assets' / 'js' / 'parts'
            parts.mkdir(parents=True)
            (parts / 'part-21.js').write_text(
                "var LOGICAL_CHAPTERS = [\n"
                "  { name: 'x', suffixes: ['-weather'] }\n];\n",
                encoding='utf-8')
            suffixes, source = _pillar_suffixes(p)
            self.assertEqual((suffixes, source), ({'weather'}, 'part-21'))
            self.assertIn('orphan_column', self.codes(p))
            (parts / 'part-21.js').write_text(
                "var LOGICAL_CHAPTERS = [\n"
                "  { name: 'x', suffixes: ['-weather', '-reading',"
                " '-custom'] }\n];\n", encoding='utf-8')
            frag = p / 'data' / 'issues' / '036.html'
            frag.write_text(
                frag.read_text(encoding='utf-8')
                + '<section class="blk" id="d1206-custom"></section>',
                encoding='utf-8')
            self.assertNotIn('orphan_column', self.codes(p))


class TestMergeGuards(unittest.TestCase):
    def test_must_replace_counts(self):
        self.assertEqual(
            merge_guards.must_replace('aXb', 'X', 'Y', 't'), 'aYb')
        with self.assertRaises(AssertionError):
            merge_guards.must_replace('ab', 'X', 'Y', 't')
        with self.assertRaises(AssertionError):
            merge_guards.must_replace('XX', 'X', 'Y', 't')

    def test_assert_base(self):
        with TemporaryDirectory() as d:
            p = Path(d)
            (p / 'build-meta').mkdir()
            (p / 'src').mkdir()
            (p / 'build-meta' / 'extract-manifest.json').write_text(
                json.dumps({'issues': [{'issueNum': 51}]}),
                encoding='utf-8')
            for rel in ('src/index.template.html', 'specials.html'):
                (p / rel).write_text('\u5171 13 \u7bc7', encoding='utf-8')
            self.assertEqual(merge_guards.assert_base(p, 51, 13), 51)
            self.assertEqual(
                merge_guards.assert_base(p, 50, 13, allow_latest=51),
                51)
            with self.assertRaises(AssertionError):
                merge_guards.assert_base(p, 52, 13)
            with self.assertRaises(AssertionError):
                merge_guards.assert_base(p, 51, 14)

    def test_guard_issue_html(self):
        good = ('<p class="colophon">\u7b2c 053 \u671f</p>'
                '<p class="colophon">byline</p>')
        self.assertTrue(merge_guards.guard_issue_html(good, '053'))
        for bad in (good + '<p class="ai-note">x</p>',
                    good + good,
                    good + f'<p>{MISSING_TEMP}</p>',
                    good + f'<li>{PREFIX} t</li>',
                    good + '<p>---</p>',
                    good + bad_href_html()):
            with self.assertRaises(AssertionError):
                merge_guards.guard_issue_html(bad, '053')


class TestPushManifest(unittest.TestCase):
    def test_batches_index_last_and_verify(self):
        pm = _load_push_manifest()
        with TemporaryDirectory() as d:
            p = Path(d)
            (p / 'a.bin').write_bytes(b'a' * 3000)
            (p / 'b.bin').write_bytes(b'b' * 3000)
            (p / 'index.html').write_bytes(b'i' * 100)
            manifest = pm.build_manifest(
                p, ['index.html', 'a.bin', 'b.bin'], 3900)
            self.assertEqual(manifest['fileCount'], 3)
            self.assertEqual(manifest['totalBytes'], 6100)
            self.assertEqual(manifest['batches'][-1]['files'],
                             ['index.html'])
            self.assertTrue(all(b['bytes'] <= 3900
                                for b in manifest['batches']))
            self.assertEqual(pm.verify_manifest(p, manifest), [])
            (p / 'a.bin').write_bytes(b'a' * 3001)
            self.assertTrue(pm.verify_manifest(p, manifest))

    def test_paths_file_nul_and_lines(self):
        pm = _load_push_manifest()
        with TemporaryDirectory() as d:
            p = Path(d)
            nul = p / 'paths.nul'
            nul.write_bytes(b'a.html\x00b.html\x00')
            self.assertEqual(pm.read_paths_file(nul),
                             ['a.html', 'b.html'])
            lines = p / 'paths.txt'
            lines.write_text('a.html\n\nb.html\n', encoding='utf-8')
            self.assertEqual(pm.read_paths_file(lines),
                             ['a.html', 'b.html'])


if __name__ == '__main__':
    unittest.main()
