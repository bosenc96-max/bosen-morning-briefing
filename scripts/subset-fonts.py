#!/usr/bin/env python3
"""Generate local zero-CDN Noto Serif CJK SC subsets for 雨梦 · 朝间读物.

Collects all characters used in masthead, display headings (h1-h3), chapter
headers, quotes, poems, lead-in summaries, and standalone page headers across
the repository, then subsets system NotoSerifCJK-Regular.ttc / Bold.ttc (SC)
into compact WOFF2 files under assets/fonts/.
"""
from __future__ import annotations

import glob
import os
import re
import subprocess
import sys
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "assets" / "fonts"

FONT_REGULAR = Path("/usr/share/fonts/opentype/noto/NotoSerifCJK-Regular.ttc")
FONT_BOLD = Path("/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc")
# In Ubuntu NotoSerifCJK-*.ttc: 0=JP, 1=KR, 2=SC, 3=TC, 4=HK
SC_FONT_NUMBER = "2"

DISPLAY_TAGS = {"h1", "h2", "h3", "blockquote"}
DISPLAY_CLASS_RE = re.compile(
    r"\b(site|mast-brand|mast-date|issue-date|cat-name|blk-head|lead-in|"
    r"quote-card|poem|poem-card|q|from|subtitle|hero-kicker|brk-title|"
    r"special-item-title|ed-sp-brand|ed-mr-cur)\b"
)

BASE_CHARS = (
    "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"
    " !\"#$%&'()*+,-./:;<=>?@[\\]^_`{|}~"
    "·—–…「」『』《》（）【】、，。：；？！～％℃°±×÷"
    "雨梦朝间读物今朝新刊号外急笺七日回望往期藏卷清赏雅集番影留帧刊记与人"
    "五城晨事世声市潮起居三餐案头开卷观星番影鞍山卡尔加里沈阳京都海斯"
    "全刊叠主副晨间午后版画特稿精选教程追番档案目录聚焦检索同步"
)


class DisplayTextCollector(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.depth = 0
        self.chars: set[str] = set()

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        cls = ""
        for k, v in attrs:
            if k == "class" and v:
                cls = v
                break
        if self.depth > 0 or tag in DISPLAY_TAGS or DISPLAY_CLASS_RE.search(cls):
            self.depth += 1

    def handle_endtag(self, tag: str) -> None:
        if self.depth > 0:
            self.depth -= 1

    def handle_data(self, data: str) -> None:
        if self.depth > 0:
            for ch in data:
                if not ch.isspace():
                    self.chars.add(ch)


def collect_chars() -> str:
    collector = DisplayTextCollector()
    targets: list[Path] = [
        ROOT / "src" / "index.template.html",
        ROOT / "specials.html",
        ROOT / "buffett.html",
        ROOT / "nvidia.html",
        ROOT / "tutorial-antigravity.html",
        ROOT / "anime-archive.html",
        ROOT / "404.html",
    ]
    for pattern in ("data/issues/*.html", "data/extras/*.html"):
        targets.extend(sorted(Path(p) for p in glob.glob(str(ROOT / pattern))))

    for path in targets:
        if not path.exists():
            continue
        collector.depth = 0
        collector.feed(path.read_text(encoding="utf-8", errors="ignore"))

    all_chars = set(BASE_CHARS) | collector.chars
    # Keep BMP printable characters only
    filtered = sorted(ch for ch in all_chars if 0x20 <= ord(ch) <= 0xFFFF)
    return "".join(filtered)


def build_subset(src: Path, dst: Path, text_file: Path) -> None:
    cmd = [
        "pyftsubset",
        str(src),
        f"--font-number={SC_FONT_NUMBER}",
        f"--text-file={text_file}",
        "--flavor=woff2",
        "--layout-features=kern,liga",
        "--no-hinting",
        "--desubroutinize",
        f"--output-file={dst}",
    ]
    subprocess.run(cmd, check=True)


def main() -> int:
    if not FONT_REGULAR.exists() or not FONT_BOLD.exists():
        print("ERROR: NotoSerifCJK-Regular/Bold.ttc not found", file=sys.stderr)
        return 1

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    chars = collect_chars()
    tmp_txt = OUT_DIR / ".subset-chars.tmp"
    tmp_txt.write_text(chars, encoding="utf-8")
    try:
        reg_out = OUT_DIR / "yumeng-serif-400.woff2"
        bold_out = OUT_DIR / "yumeng-serif-700.woff2"
        build_subset(FONT_REGULAR, reg_out, tmp_txt)
        build_subset(FONT_BOLD, bold_out, tmp_txt)
        print(
            f"[FONTS] subset {len(chars)} unique glyphs -> "
            f"{reg_out.name} ({reg_out.stat().st_size:,} B), "
            f"{bold_out.name} ({bold_out.stat().st_size:,} B)"
        )
    finally:
        if tmp_txt.exists():
            tmp_txt.unlink()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
