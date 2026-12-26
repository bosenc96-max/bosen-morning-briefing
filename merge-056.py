
#!/usr/bin/env python3
"""056 期并入转换: md 稿 -> data/issues/056.html, 055 降级, 四项硬输入, 版画引用.
不推送. 底本为黑五特刊 12-25 更新 staging 副本, 线上 HEAD e89528de (055+目录跳转修复+黑五12-25更新), 关键文件 blob 与线上逐一核对一致.

正本声明 (2026-12-22 分区2): 本文件由 merge-055.py 复制而来, 硬编码按
briefing-memory/merge-053-hardcode-checklist.md 逐处核对; 057 从本文件复制.
公共守卫在 scripts/merge_guards.py, 原样继承; .ttl assert 在本文件内.
assert_base 断言底本最新期 055 + 共 14 篇; 已并入底本上允许幂等重跑
(allow_latest=56, 审稿改稿后重跑并入用), 各写入点均先判存在再改."""
import html, json, re, shutil, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent / "scripts"))
from merge_guards import (assert_base, guard_issue_html, must_count,
                          must_replace, must_search)

ROOT = Path(__file__).resolve().parent
DRAFT = Path.home() / "workspace/goals/daily-morning-briefing-shenyang-anshan-and-calgary/hidden_files/056-lemon-draft-2026-12-26.md"
PRINT_SRC = DRAFT.parent / "056-print.webp"
CAPTION = "12月26日，节礼日，雪地礼盒红丝带松开，亏凸月高悬，松枝在侧。"

# --- base + input guards: fail before anything is written ---
assert_base(ROOT, expect_latest_issue=55, expect_specials=14,
            allow_latest=56)
assert DRAFT.is_file(), f"draft missing: {DRAFT}"
assert PRINT_SRC.is_file(), f"print source missing: {PRINT_SRC}"

# URL charset excludes brackets and CJK punctuation so a link can
# never swallow following Chinese text or the next markdown link.
# (2026-12-23 P0: the old pattern https?://[^\s]*?\([^)]*\)[^\s]*?
# crossed ')（需翻墙）；[text](url)' with no whitespace in between,
# merging three links into one broken href; 050-053 all affected.)
_URL = (r"https?://[^\s()\[\]（）【】；，。、]+"
        r"(?:\([A-Za-z0-9_~!$&'*,;=:@%/-]*\)"
        r"[^\s()\[\]（）【】；，。、]*)*")
_LINK_RE = re.compile(r"\[([^\]]+)\]\((" + _URL + r"|#[^)\s]+)\)")

def inline(s):
    s = s.strip()
    # links first on raw, escape segments
    out, pos = [], 0
    for m in _LINK_RE.finditer(s):
        out.append(fmt(html.escape(s[pos:m.start()])))
        url = html.escape(m.group(2), quote=True)
        txt = fmt(html.escape(m.group(1)))
        if m.group(2).startswith("#"):
            out.append(f'<a href="{url}">{txt}</a>')
        else:
            out.append(f'<a href="{url}" target="_blank" rel="noopener noreferrer">{txt}</a>')
        pos = m.end()
    out.append(fmt(html.escape(s[pos:])))
    return "".join(out)

def fmt(s):
    s = re.sub(r"\*\*([^*]+)\*\*", r"<b>\1</b>", s)
    s = re.sub(r"`([^`]+)`", r"<code>\1</code>", s)
    return s

def paras(text):
    # 稿件以单换行分条 (条与条之间无空行), 每行一条
    return [ln.strip() for ln in text.strip().splitlines() if ln.strip()]

def md_table(rows, cls):
    # rows: markdown table lines; row0 header, row1 separator, rest body.
    def cells(r):
        return [c.strip() for c in r.strip().strip("|").split("|")]
    head = cells(rows[0])
    body = [cells(r) for r in rows[2:] if r.strip()]
    th = "".join(f"<th>{inline(h)}</th>" for h in head)
    trs = []
    for row in body:
        tds = []
        for i, cell in enumerate(row):
            label = head[i] if i < len(head) else ""
            klass = ""
            if cls == "planet-table" and i == 0:
                klass = ' class="planet-name"'
            elif cls == "planet-table" and i == 1:
                klass = ' class="planet-mag"'
            tds.append(f'<td{klass} data-label="{html.escape(label, quote=True)}">{inline(cell)}</td>')
        trs.append("<tr>" + "".join(tds) + "</tr>")
    return (f'<table class="{cls}"><thead><tr>{th}</tr></thead>'
            f'<tbody>{"".join(trs)}</tbody></table>')

def p_list(text, cls=None):
    c = f' class="{cls}"' if cls else ""
    out, ps, i = [], paras(text), 0
    while i < len(ps):
        p = ps[i]
        if p.startswith("|"):
            rows = []
            while i < len(ps) and ps[i].startswith("|"):
                rows.append(ps[i]); i += 1
            # 4-col star/mag/constellation/time = planet table; else price-table
            ncols = len(rows[0].strip().strip("|").split("|"))
            out.append(md_table(rows, "planet-table" if ncols == 4 else "price-table"))
        elif p.startswith("- "):
            items = []
            while i < len(ps) and ps[i].startswith("- "):
                items.append(f"<li>{inline(ps[i][2:])}</li>"); i += 1
            out.append('<ul class="data-list">' + "".join(items) + "</ul>")
        else:
            out.append(f"<p{c}>{inline(p)}</p>"); i += 1
    return "\n".join(out)

md = must_replace(DRAFT.read_text(encoding="utf-8"), "\n## 新闻速览\n", "\n", "draft news heading strip")
# header bits
sec_note = " ".join(l[2:].strip() for l in md.splitlines() if l.startswith("> "))
lead = must_search(r"\n(周六，解卦当值[^\n]+)\n", md, "draft lead line").group(1)
qr_raw = must_search(r"3 分钟快读：\n((?:- .+\n?)+)", md, "draft quickread block").group(1)
qr_items = []
for line in qr_raw.strip().splitlines():
    m = re.match(r"- ([^：]+)：(.+?)(\[查看[^\]]+\]\(#[^)]+\))$", line.strip())
    assert m, f"quickread line format drifted: {line[:80]}"
    tag, text, link = m.groups()
    qr_items.append((tag, text, link))

# sections by ## 其X
sec_chunks = re.split(r"\n## (?=其[一二三四五六七八九十]+（)", md)
sections = {}
for chunk in sec_chunks[1:]:
    head, _, body = chunk.partition("\n")
    # strip colophon from last
    body = re.split(r"\n\*\*《雨梦", body)[0]
    sections[head.strip()] = body.strip()
assert len(sections) == 18, sections.keys()

def subsections(body):
    parts = re.split(r"\n### ", "\n" + body)
    out = []
    for part in parts:
        if not part.strip():
            continue
        h, _, b = part.partition("\n")
        out.append((h.strip(), b.strip()))
    return out

# --- weather structured cards ---
WX_META = {
    "鞍山": ("2026年12月26日，周六", "约 -11°C", "约 -16 至 -17°C"),
    "卡尔加里（当地时间 2026 年 12 月 25 日，星期五，圣诞）": ("当地2026年12月25日，周五", "约 -1°C", "约 -7 至 -8°C"),
    "沈阳": ("2026年12月26日，周六", "约 -11°C", "约 -18 至 -22°C"),
    "京都（当地时间 2026 年 12 月 26 日，星期六）": ("当地2026年12月26日，周六", "约 5 至 6°C", "约 0 至 1°C"),
    "海斯（当地时间 2026 年 12 月 25 日，星期五，圣诞）": ("当地2026年12月25日，周五", "约 7°C", "约 -3 至 -6°C"),
}
assert len(WX_META) == 5, WX_META.keys()

# --- 056 config constants (S-04: single source for archive/rss text) ---
ARCHIVE_SUMMARY = ("五城最高：鞍山约 -11°、卡尔加里约 -1°、沈阳约 -11°、"
                   "京都约 5 至 6°、海斯约 7°；圣诞翌日节礼日，辽沈今晨最冷、"
                   "京都大雪注意报；解卦当值，利西南。")
RSS_DESCRIPTION = ("2026年12月26日朝间读物：圣诞翌日节礼日，商务部与外交部同日"
                   "表态芯片法案必将坚决反制、截稿未见签署公告，俄乌48小时圣诞"
                   "停火到期约1小时后基辅遭弹道导弹袭击，鞍山至台安高速今日通车，"
                   "沈阳今早约-24℃或刷新今冬新低、京都大雪注意报生效；解卦当值，"
                   "力量塔罗。另含五城晴雨与晨信、朝闻与世声、城事与时笺、早市观潮、"
                   "赛场晨风、光影艺闻、星月与清占、起居清养、三餐清味、英语一笺、"
                   "清言与诗、晨光开卷、AI晨课手札、星野拾遗、耳畔晨曲、一帧好番、"
                   "番讯与业界。")
# Industry data-date is the EVENT date (DLE announced 2026-12-25),
# not the merge date; announcement date stays in card body/norepeat.
INDUSTRY_EVENT_DATE = "2026-12-25"
INDUSTRY_EVENT_ID = "dle-nikonikozu-ai-anime-20261225"

def _wx_numbers(text):
    return sorted(int(n) for n in re.findall(r"-?\d+", text))

def assert_wx_consistency():
    """6-122 internal consistency: WX_META vs draft weather text vs
    archive summary five highs. Runs before any file is written; a
    drift in any of the three sources stops the merge. Low ranges are
    the multi-calibre night lows as written in the draft (今夜约...),
    e.g. Anshan -6 (official) to -15 (weather.com, next-morning)."""
    weather_body = sections["其一（§1）五城晴雨"]
    city_text = {h: b for h, b in subsections(weather_body)
                 if not h.startswith("第二来源")}
    assert set(city_text) == set(WX_META), (city_text.keys(), WX_META.keys())
    for head, (_date, hi, lo) in WX_META.items():
        city = re.split(r"（", head)[0]
        text = city_text[head]
        m_hi = must_search(r"最高约 (-?\d+(?: 至 -?\d+)?)℃", text, f"draft high {city}")
        assert _wx_numbers(m_hi.group(1)) == _wx_numbers(hi), (
            f"WX_META high drift {city}: meta {hi} vs draft {m_hi.group(0)}")
        m_lo = must_search(r"今夜约 ([^（；]+)", text, f"draft low {city}")
        assert _wx_numbers(m_lo.group(1)) == _wx_numbers(lo), (
            f"WX_META low drift {city}: meta {lo} vs draft 今夜约 {m_lo.group(1)}")
        m_arch = must_search(city + r"约 (-?\d+(?: 至 -?\d+)?)°",
                             ARCHIVE_SUMMARY, f"archive high {city}")
        assert _wx_numbers(m_arch.group(1)) == _wx_numbers(hi), (
            f"archive summary high drift {city}: {ARCHIVE_SUMMARY}")
    flash_body = sections["其十八（§24）番讯与业界"]
    assert "### 业界纪事" in flash_body, "056 industry present"

assert_wx_consistency()

WX_COND_MAX = 120

def _wx_clause_split(s):
    """Split on ，at parenthesis depth 0 only."""
    parts, depth, cur = [], 0, ''
    for ch in s:
        if ch in '（(': depth += 1
        elif ch in '）)': depth = max(0, depth - 1)
        if ch == '，' and depth == 0:
            parts.append(cur); cur = ''
        else:
            cur += ch
    if cur: parts.append(cur)
    return parts

def _wx_cond_split(text):
    """cond holds only the short condition line (<=120 chars, Bosen
    2026-12-26); overflow goes to .wx-detail. Split at the first
    sentence end, else before a depth-0 parenthetical."""
    if len(text) <= WX_COND_MAX:
        return text, ''
    first_end = text.find('。') + 1
    if 0 < first_end <= WX_COND_MAX:
        return text[:first_end], text[first_end:].strip()
    depth, cands = 0, []
    for i, ch in enumerate(text[:WX_COND_MAX]):
        if ch == '（' and depth == 0: cands.append(i)
        if ch in '（(': depth += 1
        elif ch in '）)': depth = max(0, depth - 1)
    for c in cands:
        if c >= 15:
            return text[:c], text[c:].strip()
    if cands:
        return text[:cands[-1]], text[cands[-1]:].strip()
    depth, best = 0, None
    for i, ch in enumerate(text[:WX_COND_MAX]):
        if ch in '（(': depth += 1
        elif ch in '）)': depth = max(0, depth - 1)
        elif ch in '；，、' and depth == 0: best = i + 1
    assert best, f'wx-cond cannot split within {WX_COND_MAX}: {text[:80]}'
    return text[:best], text[best:].strip()

def weather_html(body):
    cards, second = [], ""
    for h, b in subsections(body):
        if h.startswith("第二来源") or b.startswith("第二来源"):
            second = b
            continue
        ps = paras(b)
        src = ""
        body_ps = []
        for p in ps:
            if p.startswith("来源："):
                src = p
            elif p.startswith("第二来源："):
                second = p
            else:
                body_ps.append(p)
        text = " ".join(body_ps)
        if " 来源：" in text:
            text, src = text.split(" 来源：", 1)
            src = "来源：" + src
        # strip each sentence before routing: a humidity sentence on its
        # own draft line joins with a leading space and startswith failed
        # from 053 on, dumping the whole detail into bold wx-cond.
        sents = [s.strip() for s in re.split(r"(?<=。)", text) if s.strip()]
        cond_sents, dl = [], []
        for s in sents:
            if s.startswith("逐时："):
                dl.append(("逐时", s[3:]))
            elif s.startswith("湿度"):
                clauses = _wx_clause_split(s.rstrip("。"))
                hw, aqi, sun = [], [], []
                for c in clauses:
                    if "AQI" in c or (aqi and ("不健康" in c or c.strip() in ("优", "中等）", "良", "中等"))):
                        aqi.append(c)
                    elif "日出" in c or "日落" in c:
                        sun.append(c)
                    else:
                        hw.append(c)
                if hw: dl.append(("湿度与风", "，".join(hw) + "。"))
                if aqi: dl.append(("空气质量", "，".join(aqi) + "。"))
                if sun: dl.append(("日出 / 日落", "，".join(sun) + "。"))
            elif re.match(r"日出\s*\d", s):
                dl.append(("日出 / 日落", s))
            elif s.startswith("明日"):
                dl.append(("明日展望", s))
            else:
                cond_sents.append(s)
        cond, detail = _wx_cond_split("".join(cond_sents))
        assert len(cond) <= WX_COND_MAX, f'wx-cond {len(cond)} > {WX_COND_MAX}: {cond[:80]}'
        date, hi, lo = WX_META[h]
        city = re.split(r"（", h)[0]
        dl_html = "<dl>" + "".join(f"<div><dt>{k}</dt><dd>{inline(v)}</dd></div>" for k, v in dl) + "</dl>"
        detail_html = f'<p class="wx-detail">{inline(detail)}</p>' if detail else ''
        cards.append(
            f'<article class="wx"><h3>{city}</h3><p class="wx-date">{date}</p>'
            f'<p class="wx-temp">{hi} <small>/ {lo}</small></p>'
            f'<p class="wx-cond">{inline(cond)}</p>{detail_html}{dl_html}'
            f'<p class="wx-src">{inline(src)}</p></article>')
    assert len(cards) == 5, len(cards)
    extra = f"\n<p>{inline(second)}</p>" if second else ""
    return '<div class="wx-grid">' + "\n".join(cards) + "</div>" + extra

def news_html(body):
    cols, second = [], ""
    for h, b in subsections(body):
        ps = paras(b)
        items = []
        for p in ps:
            if p.startswith("第二来源："):
                second = p
            elif items and not p.startswith("**"):
                # paragraph-split continuation of the previous item
                items[-1] = items[-1][:-len("</div>")] + f"<p>{inline(p)}</p></div>"
            else:
                items.append(f'<div class="news-item"><p>{inline(p)}</p></div>')
        cols.append(f'<div class="news-col"><h3>{inline(h)}</h3>' + "".join(items) + "</div>")
    extra = f"\n<p>{inline(second)}</p>" if second else ""
    return '<div class="news-grid">' + "\n".join(cols) + "</div>" + extra

def headlines_html(body):
    arts, second = [], ""
    for h, b in subsections(body):
        ps = paras(b)
        inner = [f"<h3>{inline(h)}</h3>"]
        if h == "国内外要闻":
            inner.append("<ol>")
            for p in ps:
                if p.startswith("第二来源："):
                    second = p
                elif p.startswith("——"):
                    inner.append(f"<p>{inline(p)}</p>")
                elif inner[-1].startswith("<li>") and not p.startswith("**"):
                    # paragraph-split continuation of the previous item
                    inner[-1] = inner[-1][:-len("</li>")] + f"<p>{inline(p)}</p></li>"
                else:
                    inner.append(f"<li>{inline(p)}</li>")
            inner.append("</ol>")
        else:
            for p in ps:
                if p.startswith("第二来源："):
                    second = p
                else:
                    inner.append(f"<p>{inline(p)}</p>")
        arts.append('<article class="hl">' + "\n".join(inner) + "</article>")
    extra = f"\n<p>{inline(second)}</p>" if second else ""
    return '<div class="mod" data-mod="headlines">' + "\n".join(arts) + extra + "</div>"

def learn_html(body, cls="learn"):
    out = []
    for h, b in subsections(body):
        if h and not b.startswith("第二来源") and len(h) < 60 and "\n" not in h:
            # subsection heading only if body came from ### ; first chunk h is first line
            pass
        out.append((h, b))
    # generic: if body has ###, render h3s; else plain paras
    if "### " in body:
        parts = []
        for h, b in subsections(body):
            parts.append(f"<h3>{inline(h)}</h3>")
            parts.append(p_list(b))
        return f'<div class="{cls}">' + "\n".join(parts) + "</div>"
    return f'<div class="{cls}">' + p_list(body) + "</div>"

def astro_html(body):
    out = []
    for h, b in subsections(body):
        ps = paras(b)
        if h == "今日月相":
            out.append('<article class="astro"><h3>今日月相</h3>'
                       '<div class="moon-plate" data-phase="亏凸月" data-illum="93.0" data-trend="waning" data-rise="18:59" data-set="09:43"></div>'
                       + p_list(b) + "</article>")
        elif h.startswith("今日一卦"):
            inner = [f"<h3>{inline(h)}</h3>"]
            for p in ps:
                if p.startswith("宜："):
                    m = re.match(r"宜：(.+?)。忌：(.+?)。?$", p)
                    inner.append(f'<div class="yiji"><span><b>宜</b>：{inline(m.group(1))}</span><span><b>忌</b>：{inline(m.group(2))}</span></div>')
                else:
                    inner.append(f"<p>{inline(p)}</p>")
            out.append('<article class="astro astro--gua">' + "\n".join(inner) + "</article>")
        elif h.startswith("今晚观星"):
            out.append(f'<div class="sky-card"><h3>{inline(h)}</h3>' + p_list(b) + "</div>")
        elif h.startswith("今夜至明晨"):
            out.append(f'<article class="astro"><h3>{inline(h)}</h3>' + p_list(b) + "</article>")
        elif h.startswith("今日塔罗"):
            out.append('<article class="tarot"><h3 class="tarot-head">今日塔罗</h3>'
                       '<p class="tarot-star" aria-hidden="true">✦</p>'
                       '<div class="tarot-name">力量 <span class="en">Strength</span>（8）</div>'
                       '<span class="tarot-pos">正位</span>' + p_list(b) + "</article>")
        else:
            out.append(f'<article class="astro"><h3>{inline(h)}</h3>' + p_list(b) + "</article>")
    return "\n".join(out)

def quote_html(body):
    # 清言 para, ### 一诗, poem para, 解读, 第二来源
    subs = subsections(body)
    qingyan = subs[0][0] + "\n" + subs[0][1] if subs and subs[0][1] else (subs[0][0] if subs else "")
    # subs[0] h is first line of body (no ### before), b rest until ### 一诗
    poem_ps = []
    for h, b in subs[1:]:
        poem_ps = paras(b)
    # split qingyan: quote+attribution vs 解读 (三省不是...)
    m = re.match(r"(「[^」]+」——[^。]+。)(.+)$", qingyan.replace("\n", " ").strip(), re.S)
    if m:
        q, note = m.group(1), m.group(2)
        # note contains link at end
        q_html = f'<p class="q">{inline(q)}</p><p class="note-text">{inline(note)}</p>'
    else:
        q_html = f'<p class="q">{inline(qingyan)}</p>'
    if poem_ps:
        m2 = re.match(r"(.+?？)\s*(.+)$", poem_ps[0], re.S) or re.match(r"(《[^》]+》[^：]+：)\s*(.+)$", poem_ps[0], re.S)
        if m2:
            poem_ps = [m2.group(1), m2.group(2)] + poem_ps[1:]
    poem = "\n".join(
        (title_body_html(p) if i == 0 else f"<p>{inline(p)}</p>")
        for i, p in enumerate(poem_ps))
    return ('<div class="literary-pair"><div class="quote-card"><span class="card-kicker">清言</span>'
            + q_html + '</div><div class="sub-poem poem-card"><span class="card-kicker">一诗</span>'
            + poem + "</div></div>")


# --- .ttl title-only guard (2026-12-19 fix, 2026-12-22 recurrence guard) ---
# .ttl is 19.5px/900; .ttl-meta/.ttl-body/.ttl-meta-line are regular weight.
# Rule: .ttl holds only the title (book/song/anime/theme/trick name);
# author/singer/production/gloss metadata goes to ttl-meta, body text
# (excerpt/plot/interpretation/prompt) goes to ttl-body. Whole-paragraph
# bold in .ttl is a merge error: assert_ttl_bold stops the merge.
TTL_BOLD_MAX = 52
_TAG_RE = re.compile(r"<[^>]+>")
_TOKEN_RE = re.compile(r"<[^>]+>|&(?:#\d+|#x[0-9a-fA-F]+|[A-Za-z][A-Za-z0-9]+);|[^<&]+|.", re.S)

def _visible_text(inner):
    return html.unescape(_TAG_RE.sub("", inner))

def _split_html(inner, pos):
    """Split inner HTML at visible-text offset pos, balancing inline tags."""
    left, right, stack = [], [], []
    seen, done = 0, pos <= 0
    for tok in _TOKEN_RE.findall(inner):
        if tok.startswith("<"):
            m = re.match(r"<\s*(/?)\s*([A-Za-z][\w-]*)", tok)
            if not m:
                (right if done else left).append(tok)
                continue
            closing, name = m.group(1), m.group(2).lower()
            if not done:
                left.append(tok)
                if closing:
                    for i in range(len(stack) - 1, -1, -1):
                        if stack[i][0] == name:
                            del stack[i]
                            break
                elif not tok.rstrip().endswith("/>") and name not in {"br", "img", "hr", "input"}:
                    stack.append((name, tok))
            elif closing and stack and name == stack[-1][0]:
                left.append(tok)
                stack.pop()
            else:
                right.append(tok)
            continue
        text = html.unescape(tok)
        if done:
            right.append(tok)
            continue
        if seen + len(text) < pos:
            left.append(tok)
            seen += len(text)
            continue
        if seen + len(text) == pos:
            left.append(tok)
            seen, done = pos, True
            continue
        cut = pos - seen
        if tok == text:
            left.append(tok[:cut])
            right.append(tok[cut:])
        else:
            left.append(html.escape(text[:cut], quote=False))
            right.append(html.escape(text[cut:], quote=False))
        seen, done = pos, True
    if not done and pos > seen:
        raise ValueError(f"ttl split pos {pos} beyond visible length {seen}: {_visible_text(inner)[:80]}")
    right_text = _visible_text("".join(right))
    closers = "".join(f"</{name}>" for name, _ in reversed(stack))
    right_html = "".join(right)
    reopen = []
    for name, opening in stack:
        right_html = right_html.replace(f"</{name}>", "", 1)
        if name not in {"b", "strong"} and right_text:
            reopen.append(opening)
    return "".join(left) + closers, "".join(reopen) + right_html

def _ttl_with_meta(inner, meta_start):
    head, meta = _split_html(inner, meta_start)
    out = head
    if _visible_text(meta).strip():
        out += f'<span class="ttl-meta">{meta}</span>'
    return f'<p class="ttl">{out}</p>'

def _ttl_body_split(inner, split_pos):
    head, body = _split_html(inner, split_pos)
    out = f'<p class="ttl">{head}</p>'
    if _visible_text(body).strip():
        out += f'<p class="ttl-body">{body}</p>'
    return out

def split_ttl_html(kind, inner):
    """Three-way split per 2026-12-19 transform (issue>=41 form):
    title bold in .ttl, metadata in ttl-meta/ttl-meta-line, body in ttl-body."""
    if inner.startswith("<b>") and inner.endswith("</b>"):
        inner = inner[3:-4]
    t = _visible_text(inner)
    if kind in {"reading", "song", "anime", "quote"} and "《" in t and "》" in t:
        title_end = t.index("》") + 1
        title_start = t.index("《")
        if kind in {"song", "anime"} and title_start > 0 and "。" not in t[:title_start]:
            # 056 form: "圣诞周第 6 首（...）：《Long English Title》" on
            # its own line; prefix is metadata, only the title is bold.
            prefix_inner, rest = _split_html(inner, title_start)
            title_inner, tail = _split_html(rest, title_end - title_start)
            out = (f'<p class="ttl-meta-line">{prefix_inner}</p>'
                   f'<p class="ttl">{title_inner}</p>')
            if _visible_text(tail).strip():
                out += f'<p class="ttl-body">{tail}</p>'
            return out
        if kind in {"reading", "song"}:
            period = t.find("。", title_end)
            if period > 0:
                head_inner, body = _split_html(inner, period + 1)
                remainder = t[title_end:period + 1]
                meta_start = title_end
                if "——" in remainder:
                    before_dash = remainder.split("——", 1)[0]
                    if before_dash and len(before_dash) <= 12 and not before_dash.startswith("（"):
                        meta_start = title_end + len(before_dash)
                head = _ttl_with_meta(head_inner, meta_start)
                return head + (f'<p class="ttl-body">{body}</p>' if _visible_text(body).strip() else "")
        if kind == "anime":
            p1 = t.find("。", title_end)
            p2 = t.find("。", p1 + 1) if p1 > 0 else -1
            if p1 > 0 and p2 > p1:
                head, rest = _split_html(inner, title_end)
                meta, body = _split_html(rest, p2 + 1 - title_end)
                return (f'<p class="ttl">{head}</p>'
                        f'<p class="ttl-meta-line">{meta}</p>'
                        f'<p class="ttl-body">{body}</p>')
        if title_end < len(t):
            return _ttl_with_meta(inner, title_end)
        return f'<p class="ttl">{inner}</p>'
    if kind == "reading":
        # No 《》 title (e.g. 052 枕草子): first sentence is title+meta,
        # ——author goes to ttl-meta, excerpt/interpretation to ttl-body.
        period = t.find("。")
        if period > 0 and len(t) > TTL_BOLD_MAX:
            head_inner, body = _split_html(inner, period + 1)
            dash = t.find("——", 0, period)
            head = _ttl_with_meta(head_inner, dash) if dash > 0 else f'<p class="ttl">{head_inner}</p>'
            return head + (f'<p class="ttl-body">{body}</p>' if _visible_text(body).strip() else "")
        return f'<p class="ttl">{inner}</p>'
    if kind == "astronomy":
        if "。" in t and len(t) > TTL_BOLD_MAX:
            return _ttl_body_split(inner, t.index("。") + 1)
        if len(t) > 42 and "——" in t:
            return _ttl_with_meta(inner, t.index("——"))
        return f'<p class="ttl">{inner}</p>'
    if kind == "ai":
        if (t.startswith("今天这一课") or t.startswith("今日一课")) and "。" in t:
            return _ttl_body_split(inner, t.index("。") + 1)
        if t.startswith("今日一招") and len(t) > TTL_BOLD_MAX:
            candidates = []
            for marker in ["，你确认", "，别每次", "，比单贴", "，顺手", "，先让它", "——"]:
                start = 0
                while True:
                    i = t.find(marker, start)
                    if i < 0:
                        break
                    end = i + (len(marker) if marker == "——" else 1)
                    if 10 <= end <= TTL_BOLD_MAX and end < len(t):
                        candidates.append(end)
                    start = i + 1
            if candidates:
                return _ttl_body_split(inner, min(candidates))
            if "可用提示词：" in t:
                return _ttl_body_split(inner, t.index("可用提示词："))
            if "。" in t:
                return _ttl_body_split(inner, t.index("。") + 1)
        return f'<p class="ttl">{inner}</p>'
    # Fallback (poem title etc.): long paragraph splits after first sentence.
    if len(t) > TTL_BOLD_MAX and "。" in t:
        return _ttl_body_split(inner, t.index("。") + 1)
    return f'<p class="ttl">{inner}</p>'

def title_body_html(p, kind=None):
    """First-paragraph .ttl for a column: always go through the split guard."""
    return split_ttl_html(kind or "quote", inline(p))

def ttl_bold_len(inner):
    """Direct bold length: .ttl text outside ttl-meta descendants."""
    stripped = re.sub(r'<span class="ttl-meta">.*?</span>', "", inner, flags=re.S)
    return len(re.sub(r"\s+", " ", _visible_text(stripped)).strip())

def assert_ttl_bold(issue_html):
    """Hard guard: any .ttl direct bold > 52 chars stops the merge."""
    secs = list(re.finditer(r'<section[^>]*id="([^"]+)"', issue_html))
    for m in re.finditer(r'<p class="ttl">(.*?)</p>', issue_html, re.S):
        bl = ttl_bold_len(m.group(1))
        if bl > TTL_BOLD_MAX:
            sec = [x.group(1) for x in secs if x.start() < m.start()]
            sec = sec[-1] if sec else "?"
            head = re.sub(r"\s+", " ", _visible_text(m.group(1))).strip()[:60]
            raise AssertionError(
                f".ttl whole-paragraph bold guard: section {sec} bold_len={bl} "
                f"> {TTL_BOLD_MAX}: {head}... split title/ttl-meta/ttl-body before merging")

def ai_html(body):
    subs = subsections(body)
    first = (subs[0][0] + " " + subs[0][1]).strip()
    agent = ""
    for h, b in subs[1:]:
        ps = paras(b)
        inner = [f"<h3>{inline(h)}</h3>"]
        for i, p in enumerate(ps):
            inner.append(title_body_html(p, "ai") if i == 0 else f"<p>{inline(p)}</p>")
        agent = '<div class="sub-agent">' + "\n".join(inner) + "</div>"
    return f'<div class="learn">{title_body_html(first, "ai")}\n{agent}\n</div>'

def flash_html(body):
    subs = dict(subsections(body))
    flash_ps = [p for p in paras(subs.get("新番小讯", ""))]
    lis = "".join(f"<li>{inline(p)}</li>" for p in flash_ps)
    out = ('<div class="sub-band"><div class="sub-head sub-head--accent">01 · 新番小讯</div>'
           f'<div class="flash-card"><ul class="flash">{lis}</ul></div></div>')
    ind = subs.get("业界纪事", "")
    if not ind.strip():
        second=[p for p in flash_ps if p.startswith("第二来源")]
        lis="".join(f"<li>{inline(p)}</li>" for p in flash_ps if not p.startswith("第二来源"))
        out=('<div class="sub-band"><div class="sub-head sub-head--accent">01 · 新番小讯</div>'
             f'<div class="flash-card"><ul class="flash">{lis}</ul></div></div>')
        if second: out+=f"<p>{inline(second[0])}</p>"
        return out
    ps = paras(ind)
    main = ps[0] if ps else ""
    m = re.match(r"\*\*(.+?)\*\*\s*(.+)$", main, re.S)
    title, rest = (m.group(1), m.group(2)) if m else ("业界纪事", main)
    # extract trailing links as sources
    links = re.findall(r"\[([^\]]+)\]\(([^)]+)\)（需翻墙）", rest)
    body_text = re.sub(r"(\[[^\]]+\]\([^)]+\)（需翻墙）[；。]?)+$", "", rest).strip()
    src_html = "；".join(
        f'<a href="{html.escape(u, quote=True)}" target="_blank" rel="noopener noreferrer">{html.escape(t)}</a>（需翻墙）'
        for t, u in links)
    second = ps[1] if len(ps) > 1 else ""
    out += ('<div class="sub-band"><div class="sub-head sub-head--gold">02 · 业界纪事</div>'
            '<article class="industry-card" data-kind="company" '
            f'data-date="{INDUSTRY_EVENT_DATE}" '
            f'data-date-label="{INDUSTRY_EVENT_DATE}" '
            f'data-event-id="{INDUSTRY_EVENT_ID}">'
            f'<h3 class="industry-title">{inline(title)}</h3>'
            f'<p class="industry-body">{inline(body_text)}</p>'
            f'<div class="industry-sources">{src_html}</div></article>'
            + (f"<p>{inline(second)}</p>" if second else "") + "</div>")
    return out

def ttl_html(body, cls, kind):
    ps = paras(body)
    inner = "\n".join(
        (title_body_html(p, kind) if i == 0 else f"<p>{inline(p)}</p>")
        for i, p in enumerate(ps))
    return f'<div class="{cls}">{inner}</div>'

# calculator block from 055 (old041 variable name is historical)
old041 = (ROOT / "data/issues/055.html").read_text(encoding="utf-8")
calc_src = old041
if '<p class="flcalc-intro">' not in calc_src:
    # idempotent rerun: 055 already degraded, calculator moved to 056
    calc_src = (ROOT / "data/issues/056.html").read_text(encoding="utf-8")
must_count(calc_src, '<p class="flcalc-intro">', 1, "055 calculator block")
calc_start = calc_src.index('<p class="flcalc-intro">')
meal_end = calc_src.index("</section>", calc_start)
calc_block = calc_src[calc_start:meal_end].rstrip() + "\n"

SECS = [
    ("weather", "§1", "其一", "五城晴雨", None, "其一（§1）五城晴雨"),
    ("news", "§2", "其二", "五城晨信", None, "其二（§2）五城晨信"),
    ("headlines", "§3·4", "其三", "朝闻与世声", "国内国际要闻 · 今日风向", "其三（§3·4）朝闻与世声"),
    ("events", "§5·21", "其四", "城事与时笺", "五城活动 · 近期日程", "其四（§5·21）城事与时笺"),
    ("finance", "§6", "其五", "早市观潮", None, "其五（§6）早市观潮"),
    ("sports", "§7", "其六", "赛场晨风", None, "其六（§7）赛场晨风"),
    ("gossip", "§8", "其七", "光影艺闻", None, "其七（§8）光影艺闻"),
    ("astro", "§9·10", "其八", "星月与清占", "天象观星 · 每日卦签", "其八（§9·10）星月与清占"),
    ("wellness", "§12", "其九", "起居清养", None, "其九（§12）起居清养"),
    ("meal", "§13", "其十", "三餐清味", None, "其十（§13）三餐清味"),
    ("english", "§14", "其十一", "英语一笺", None, "其十一（§14）英语一笺"),
    ("quote", "§15·16", "其十二", "清言与诗", "每日清言 · 每日一诗", "其十二（§15·16）清言与诗"),
    ("reading", "§17", "其十三", "晨光开卷", None, "其十三（§17）晨光开卷"),
    ("ai", "§18·19", "其十四", "AI 晨课手札", "今日一招 · 专题一课", "其十四（§18·19）AI 晨课手札"),
    ("astronomy", "§20", "其十五", "星野拾遗", None, "其十五（§20）星野拾遗"),
    ("song", "§22", "其十六", "耳畔晨曲", None, "其十六（§22）耳畔晨曲"),
    ("anime", "§23", "其十七", "一帧好番", None, "其十七（§23）一帧好番"),
    ("flashnews", "§24", "其十八", "番讯与业界", "新番小讯 · 业界纪事", "其十八（§24）番讯与业界"),
]

def section_body(slug, body):
    if slug == "weather": return weather_html(body)
    if slug == "news": return news_html(body)
    if slug == "headlines": return headlines_html(body)
    if slug == "events": return learn_html(body)
    if slug == "finance": return '<div class="fin-grid">' + p_list(body) + "</div>"
    if slug == "sports": return learn_html(body)
    if slug == "gossip": return '<div class="mod">' + p_list(body) + "</div>"
    if slug == "astro": return astro_html(body)
    if slug == "wellness": return '<div class="well">' + p_list(body) + "</div>"
    if slug == "meal": return '<div class="meal">' + p_list(body) + "</div>\n" + calc_block
    if slug == "english": return learn_html(body)
    if slug == "quote": return quote_html(body)
    if slug == "reading": return ttl_html(body, "reading", "reading")
    if slug == "ai": return ai_html(body)
    if slug == "astronomy": return ttl_html(body, "learn", "astronomy")
    if slug == "song": return ttl_html(body, "song", "song")
    if slug == "anime": return ttl_html(body, "anime", "anime")
    if slug == "flashnews": return flash_html(body)
    raise KeyError(slug)

secnav = "".join(f'<a href="#d1226-{s[0]}">{s[3]}</a>' for s in SECS)
qr = "".join(
    f'<li class="quickread-item"><span class="quickread-tag">{tag}</span>'
    f'<p class="quickread-text">{inline(text)}{inline(link)}</p></li>'
    for tag, text, link in qr_items)
assert len(qr_items) == 5
# 6-122: SECS slugs unique, every mdhead present in the draft, every
# quickread anchor resolves to a section id or the §2 alias below, and
# the rss column string matches the SECS titles (AI 晨课手札 is written
# without the space in the rss text).
assert len({s[0] for s in SECS}) == 18, [s[0] for s in SECS]
assert all(s[5] in sections for s in SECS), [s[5] for s in SECS]
_qr_targets = {re.search(r"\(#([^)]+)\)", link).group(1)
               for _tag, _text, link in qr_items}
assert _qr_targets <= ({f"d1226-{s[0]}" for s in SECS}
                       | {"d1226-citynews"}), _qr_targets
# rss writes \u00a71/\u00a72 combined as \u4e94\u57ce\u6674\u96e8\u4e0e\u6668\u4fe1, so the news
# title is checked via that combined string, not contiguously.
assert all(s[3].replace(" ", "") in RSS_DESCRIPTION
           or (s[0] == "news" and "五城晴雨与晨信" in RSS_DESCRIPTION)
           for s in SECS), (
    "rss description column string drifted from SECS titles")

out = []
out.append('<div id="view-latest" role="tabpanel" aria-labelledby="tab-latest">')
out.append('<div class="issue-head"><div><div class="issue-date serif"><span class="nw">2026年12月26日</span> · <span class="nw">星期六</span> · <span class="nw">农历冬月十八</span></div></div></div>')
out.append('<div class="issue-tools"><button class="copy-link-btn" type="button" data-copy-date="2026-12-26">复制链接</button><button class="share-btn" type="button" data-share-date="2026-12-26" data-share-title="雨梦 · 朝间读物 · 2026年12月26日" aria-label="分享本期简报">↗ 分享</button></div>')
out.append(f'<nav class="secnav" aria-label="本期栏目">{secnav}</nav>')
out.append(f'<p class="sec-note">{inline(sec_note)}</p>')
out.append(f'<p class="lead-in">{inline(lead)}</p>')
out.append('<details class="quickread"><summary class="quickread-summary"><span class="quickread-head"><span class="quickread-title">3 分钟快读</span><span class="quickread-meta">今日 5 条要闻 · 扫完续看正文</span></span><span class="quickread-toggle" aria-hidden="true"></span></summary>'
           f'<ol class="quickread-list">{qr}</ol><div class="quickread-foot" aria-hidden="true">↓ 以上为今日速览，继续下滑进入正文</div></details>')
for slug, legacy, no, title, parts, mdhead in SECS:
    parts_html = f'<span class="blk-parts">{parts}</span>' if parts else ""
    # S-05: §2 keeps slug "news" (JS grouping keys in part-01/11/12/21/22
    # and every prior issue use dMMDD-news for §2; renaming the slug
    # would orphan the column). The quickread 查看晨信 link instead
    # targets this dedicated alias anchor inside §2, so it can never be
    # confused with §5·21 events (d1226-events). Draft line 14 must
    # link [查看晨信](#d1226-citynews).
    alias = ('<span id="d1226-citynews" aria-hidden="true"></span>\n'
             if slug == "news" else "")
    out.append(f'<section class="blk" id="d1226-{slug}" data-legacy-sec="{legacy}">\n'
               f'<div class="blk-head"><span class="no">{no}</span><h2>{title}</h2>{parts_html}</div>\n'
               + alias + section_body(slug, sections[mdhead]) + "\n</section>")
out.append('<p class="colophon"><b>《雨梦 · 朝间读物》</b> ｜ 第 056 期 · 2026 年 12 月 26 日（数据截至 11:00）</p>')
out.append('<p class="colophon">撰写：Lemon（muse）｜交叉核校：Orange（ChatGPT）</p>')
out.append('<div class="issue-tools issue-tools-bottom"><button class="copy-link-btn" type="button" data-copy-date="2026-12-26">复制链接</button><button class="share-btn" type="button" data-share-date="2026-12-26" data-share-title="雨梦 · 朝间读物 · 2026年12月26日" aria-label="分享本期简报">↗ 分享</button></div>')
out.append('<nav class="issue-nav" aria-label="期次导航"><button class="issue-nav-btn prev" type="button" data-nav-date="2026-12-25" aria-label="上一期：12月25日 星期五">&larr; 上一期 &middot; 12月25日 星期五</button><button class="issue-nav-btn to-archive back-archive" type="button">← 返回往期藏卷</button><button class="issue-nav-btn next is-disabled" type="button" disabled aria-disabled="true">下一期 &middot; 已是最新一期 &rarr;</button></nav>')
src_note = sec_note.split("。", 2)[-1].strip() if sec_note.count("。") >= 2 else sec_note
# src line: second > line content
src_line = [l[2:].strip() for l in md.splitlines() if l.startswith("> ")][1]
out.append(f'<p class="src">{inline(src_line)}</p>')
out.append("</div>")
issue056 = "\n".join(out) + "\n"
guard_issue_html(issue056, "056", ttl_assert=assert_ttl_bold)
# S-05/S-06 post-build invariants: alias anchor unique inside §2,
# industry card carries the event date exactly once.
must_count(issue056, 'id="d1226-citynews"', 1, "056 citynews alias unique")
must_count(issue056, 'id="d1226-news" data-legacy-sec="§2"', 1,
           "056 section news is legacy 2")
must_count(issue056, 'id="d1226-events" data-legacy-sec="§5·21"', 1,
           "056 section events is legacy 5-21")
must_count(issue056, 'industry-card', 1, "056 industry card")
must_count(issue056, '02 · 业界纪事', 1, "056 industry band")
(ROOT / "data/issues/056.html").write_text(issue056, encoding="utf-8")

# --- 055 degrade ---
t = old041
if '<div id="view-latest"' in t:
    t = must_replace(t, '<div id="view-latest" role="tabpanel" aria-labelledby="tab-latest">',
                  '<div id="view-2026-12-25" class="issue-panel" role="tabpanel" hidden>',
                  "055 degrade view-latest")
else:
    must_count(t, '<div id="view-2026-12-25"', 1, "055 already degraded")
# remove calculator (now in 056)
if '<p class="flcalc-intro">' in t:
    cs = t.index('<p class="flcalc-intro">')
    ce = t.index("</section>", cs)
    t = t[:cs] + t[ce:]
# issue-nav next -> 12-26
if 'next is-disabled' in t:
    t = must_replace(t, '<button class="issue-nav-btn next is-disabled" type="button" disabled aria-disabled="true">下一期 &middot; 已是最新一期 &rarr;</button>',
                  '<button class="issue-nav-btn next" type="button" data-nav-date="2026-12-26" aria-label="下一期：12月26日 星期六">下一期 &middot; 12月26日 星期六 &rarr;</button>',
                  "055 issue-nav next")
else:
    must_count(t, 'data-nav-date="2026-12-26"', 1, "055 nav next already 056")
(ROOT / "data/issues/055.html").write_text(t, encoding="utf-8")


# --- extract-manifest ---
mp = ROOT / "build-meta/extract-manifest.json"
man = json.loads(mp.read_text(encoding="utf-8"))
for rec in man["issues"]:
    if rec["issueNum"] == 55:
        rec["panelId"] = "view-2026-12-25"
if not any(r["issueNum"] == 56 for r in man["issues"]):
    idx = next(i for i, r in enumerate(man["issues"]) if r["issueNum"] == 55)
    man["issues"].insert(idx + 1, {
        "issueNum": 56, "date": "2026-12-26", "cutoffLabel": "11:00",
        "panelId": "view-latest", "file": "data/issues/056.html",
        "startLine": 0, "endLine": 0,
        "fileLines": issue056.count("\n"), "contentModifiedAt": "2026-12-26"})
if "data/issues/056.html" not in man["issuesOrder"]:
    i = man["issuesOrder"].index("data/issues/055.html")
    man["issuesOrder"].insert(i + 1, "data/issues/056.html")
mp.write_text(json.dumps(man, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

# --- archive.html ---
ap = ROOT / "data/extras/archive.html"
arch = ap.read_text(encoding="utf-8")
# Fix live 055 archive inner-date bug (entry opened 12-25 but inner
# date read 12-24 Thu lunar-16; correct is 12-25 Fri lunar-17).
_bad055 = ('<button class="arch-item" data-open-date="2026-12-25">\n'
           '              <span class="d"><span class="nw">2026年12月24日</span> · <span class="nw">星期四</span> · <span class="nw">农历冬月十六</span></span>')
_good055 = ('<button class="arch-item" data-open-date="2026-12-25">\n'
            '              <span class="d"><span class="nw">2026年12月25日</span> · <span class="nw">星期五</span> · <span class="nw">农历冬月十七</span></span>')
if _bad055 in arch:
    arch = must_replace(arch, _bad055, _good055, "archive 055 inner date fix")
else:
    must_count(arch, _good055, 1, "archive 055 inner date already fixed")
if 'data-open-date="2026-12-26"' not in arch:
    arch = must_replace(arch, '<span class="badge">最新</span>\n              ', "", "archive badge move")
    item = ('<button class="arch-item" data-open-date="2026-12-26">\n'
            '              <span class="d"><span class="nw">2026年12月26日</span> · <span class="nw">星期六</span> · <span class="nw">农历冬月十八</span></span>\n'
            '              <span class="badge">最新</span>\n'
            f'              <span class="sum">{ARCHIVE_SUMMARY}</span>\n'
            '              <span class="go">打开 →</span>\n'
            '            </button>\n            ')
    arch = must_replace(arch, '<button class="arch-item" data-open-date="2026-12-25">',
                        item + '<button class="arch-item" data-open-date="2026-12-25">',
                        "archive insert 056")
    ap.write_text(arch, encoding="utf-8")
else:
    must_count(arch, ARCHIVE_SUMMARY, 1, "archive 056 summary matches config")
    ap.write_text(arch, encoding="utf-8")

# --- rss-meta pending ---
rp = ROOT / "data/rss-meta.json"
rss = json.loads(rp.read_text(encoding="utf-8"))
rss["pending"]["2026-12-26"] = {"description": RSS_DESCRIPTION}
rp.write_text(json.dumps(rss, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

# --- template date ---
tp = ROOT / "src/index.template.html"
tpl = tp.read_text(encoding="utf-8")
if "2026 年 12 月 25 日（星期五）" in tpl:
    tpl = must_replace(tpl, "2026 年 12 月 25 日（星期五）", "2026 年 12 月 26 日（星期六）", "template date roll")
else:
    must_count(tpl, "2026 年 12 月 26 日（星期六）", 1, "template date already 056")
tp.write_text(tpl, encoding="utf-8")

# --- print cover ---
# 056 print source is already 960x380 wide banner.
from PIL import Image as _Image
_im = _Image.open(PRINT_SRC)
assert _im.size == (960, 380), _im.size
_im.save(ROOT / "images/covers/056.webp", quality=90)
pp = ROOT / "assets/js/parts/part-22.js"
js = pp.read_text(encoding="utf-8")
if "'056'" not in js:
    import re as _re
    m = _re.search(r"('055': \{ src: './images/covers/055\.webp', caption: '[^']*', alt: '第 055 期版画' \})", js)
    assert m, "055 cover entry not found"
    js = must_replace(js, m.group(1), m.group(1) + ",\n" + f"            '056': {{ src: './images/covers/056.webp', caption: '{CAPTION}', alt: '第 056 期版画' }}", "cover entry insert")
    pp.write_text(js, encoding="utf-8")

print("056 bytes", len(issue056.encode()), "links", issue056.count('href="http'),
      "sections", issue056.count('<section class="blk"'),
      "colophon056", issue056.count("第 056 期"), "ai-note", issue056.count("ai-note"))

# --- audio ---
import os
shutil.copyfile(DRAFT.parent/"056.mp3", ROOT/"assets/audio/056.mp3")
amp=ROOT/"data/audio-manifest.json"; am=json.loads(amp.read_text(encoding="utf-8"))
am["episodes"]["056"]={"src":"assets/audio/056.mp3","date":"2026-12-26","title":"第 056 期 · 晨间口播","duration":98.5,"durationSec":98.5,"bytes":os.path.getsize(ROOT/"assets/audio/056.mp3")}
amp.write_text(json.dumps(am,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
print("audio bytes",am["episodes"]["056"]["bytes"])


# --- norepeat-index 056 登记 ---
np = ROOT / "briefing-memory/norepeat-index.md"
nr = np.read_text(encoding="utf-8")
if "2026-12-26 登记（第 056 期" not in nr:
    nr += """
## 2026-12-26 登记（第 056 期，lemon 并入）
- §14 英语一笺：Boxing Day（节礼日）
- §15·16 清言：「一日暴之，十日寒之，未有能生者也。」——《孟子·告子上》
- §15·16 一诗：《问刘十九》唐·白居易
- §17 晨光开卷：《雪国》——日·川端康成
- §18·19 AI 一招：先列验收清单再生成；Agent 每日一课：Claude Code 进阶·Skills 与 MCP 分工篇
- §20 星野拾遗：冬至后近日点（2027-01-03 近日点）
- §22 耳畔晨曲：《All I Want for Christmas Is You》——Mariah Carey（圣诞周第 6 首）
- §23 一帧好番：《Just Because!》（2017，PINE JAM，冬日青春周第 6 部）
- §24 业界纪事：DLE 以 AI 映像工作室 OBETA AI STUDIO 制作 TV 动画《にこにこず》（2026-12-25 公布）。
"""
    np.write_text(nr, encoding="utf-8")
print("norepeat 056 registered")
