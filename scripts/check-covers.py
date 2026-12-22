#!/usr/bin/env python3
"""版画四边黑边 + 尺寸门禁。

扫描 images/covers/*.webp：
  1. 尺寸须为 960x380（例外登记在 EXCEPTIONS，须写明理由）；
  2. 四边不得有纯黑行/列：从每条边向内数连续的纯黑行（列），
     纯黑 = 该行（列）每个像素的 R、G、B 三通道均 < 10。
     任一边连续纯黑行/列数 > 0 即失败（2026-12-12 黑边教训：
     001-010、012-014、038 左右约 32px 纯黑竖边，042 顶部 60px 纯黑条，
     都是源图自带、出图时没扫四边）。

用法：
  python3 scripts/check-covers.py [--dir images/covers]
退出码：全过 0；任一失败 1；环境错误 2。
依赖：Pillow（pip install Pillow）。
"""
import argparse
import sys
from pathlib import Path

EXPECTED_SIZE = (960, 380)
BLACK_THRESHOLD = 10  # RGB 三通道均 < 此值视为纯黑像素

# 尺寸例外清单：文件名 -> (允许尺寸, 理由)。登记前须先确认无法无损裁正
# 到 960x380（裁掉的行列不含内容且可无损重编码时应直接裁，不登记例外）。
# 例：047.webp 曾为 960x384，2026-12-22 裁顶部 4 行纯天空无损重编码为
# 960x380，故不在此清单。
EXCEPTIONS = {
    # "NNN.webp": ((960, 384), "理由……"),
}


def edge_black_counts(im):
    """返回 (top, bottom, left, right) 四边连续纯黑行/列数。"""
    w, h = im.size
    data = im.tobytes()  # RGB, 行优先

    def row_black(y):
        base = y * w * 3
        return all(data[base + i] < BLACK_THRESHOLD for i in range(w * 3))

    def col_black(x):
        return all(
            data[(y * w + x) * 3 + c] < BLACK_THRESHOLD
            for y in range(h)
            for c in range(3)
        )

    top = 0
    while top < h and row_black(top):
        top += 1
    bottom = 0
    while bottom < h - top and row_black(h - 1 - bottom):
        bottom += 1
    left = 0
    while left < w and col_black(left):
        left += 1
    right = 0
    while right < w - left and col_black(w - 1 - right):
        right += 1
    return top, bottom, left, right


def main():
    ap = argparse.ArgumentParser(description="版画四边黑边 + 尺寸检查")
    ap.add_argument(
        "--dir",
        default=str(Path(__file__).resolve().parent.parent / "images" / "covers"),
        help="covers 目录（默认：仓库根/images/covers）",
    )
    args = ap.parse_args()
    try:
        from PIL import Image
    except ImportError:
        print("ERROR: 需要 Pillow（pip install Pillow）", file=sys.stderr)
        return 2

    covers_dir = Path(args.dir)
    files = sorted(covers_dir.glob("*.webp"))
    if not files:
        print(f"ERROR: {covers_dir} 下没有 *.webp", file=sys.stderr)
        return 2

    failures = 0
    for f in files:
        try:
            with Image.open(f) as im:
                im = im.convert("RGB")
                size = im.size
                top, bottom, left, right = edge_black_counts(im)
        except Exception as e:  # 损坏文件也算失败，不静默跳过
            print(f"FAIL {f.name}: 无法解码（{e}）")
            failures += 1
            continue

        problems = []
        if size != EXPECTED_SIZE:
            exc = EXCEPTIONS.get(f.name)
            if exc and exc[0] == size:
                print(f"NOTE {f.name}: 尺寸 {size[0]}x{size[1]} 为登记例外（{exc[1]}）")
            else:
                problems.append(
                    f"尺寸 {size[0]}x{size[1]} != 期望 {EXPECTED_SIZE[0]}x{EXPECTED_SIZE[1]}"
                )
        if top or bottom or left or right:
            problems.append(
                f"纯黑边 上{top} 下{bottom} 左{left} 右{right}（行/列）"
            )

        if problems:
            failures += 1
            print(f"FAIL {f.name}: {size[0]}x{size[1]} " + "；".join(problems))
        else:
            print(
                f"OK   {f.name}: {size[0]}x{size[1]} "
                f"黑边 上{top} 下{bottom} 左{left} 右{right}"
            )

    print(f"---\n共 {len(files)} 张，失败 {failures} 张")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
