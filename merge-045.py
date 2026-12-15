
#!/usr/bin/env python3
"""045 期并入转换: md 稿 -> data/issues/045.html, 044 降级, 四项硬输入, 版画引用.
不推送. 底本为 publish-044-lemon-merge 副本."""
import html, json, re, shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DRAFT = Path.home() / "workspace/goals/daily-morning-briefing-shenyang-anshan-and-calgary/hidden_files/045-lemon-draft-2026-12-15.md"
PRINT_SRC = DRAFT.parent / "045-print.webp"
CAPTION = "冰河裂开一道深蓝水道，朱红日轮贴着远山，流星雨极大后夜的余光划过冬空。"

def inline(s):
    s = s.strip()
    # links first on raw, escape segments
    out, pos = [], 0
    for m in re.finditer(r"\[([^\]]+)\]\((https?://[^\s]*?\([^)]*\)[^\s]*?|[^)\s]+)\)", s):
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

def p_list(text, cls=None):
    c = f' class="{cls}"' if cls else ""
    return "\n".join(f"<p{c}>{inline(p)}</p>" for p in paras(text))

md = DRAFT.read_text(encoding="utf-8").replace("\n## 新闻速览\n", "\n")
# header bits
sec_note = " ".join(l[2:].strip() for l in md.splitlines() if l.startswith("> "))
lead = re.search(r"\n(周二，坎卦当值[^\n]+)\n", md).group(1)
qr_raw = re.search(r"3 分钟快读：\n((?:- .+\n?)+)", md).group(1)
qr_items = []
for line in qr_raw.strip().splitlines():
    m = re.match(r"- ([^：]+)：(.+?)(\[查看[^\]]+\]\(#[^)]+\))$", line.strip())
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
    "鞍山": ("2026年12月15日，周二", "约 -8°C", "约 -15°C"),
    "卡尔加里（当地时间 2026 年 12 月 14 日，星期一）": ("当地2026年12月14日，周一", "9°C", "约 -6°C"),
    "沈阳": ("2026年12月15日，周二", "约 -8°C", "约 -16°C"),
    "京都（当地时间 2026 年 12 月 15 日，星期二）": ("当地2026年12月15日，周二", "约 13°C", "约 8°C"),
    "海斯（当地时间 2026 年 12 月 14 日，星期一）": ("当地2026年12月14日，周一", "6.7°C", "约 -7°C"),
}
def weather_html(body):
    cards, second = [], ""
    for h, b in subsections(body):
        if h.startswith("第二来源") or b.startswith("第二来源"):
            second = b
            continue
        ps = paras(b)
        # last para may be second-source block after 海斯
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
        # split sentences keeping 。
        sents = [s for s in re.split(r"(?<=。)", text) if s.strip()]
        cond_sents, dl = [], []
        for s in sents:
            if s.startswith("逐时："):
                dl.append(("逐时", s[3:]))
            elif s.startswith("湿度"):
                # 湿度...,风...,AQI...,日出...。 split clauses
                clauses = s.rstrip("。").split("，")
                hw, aqi, sun = [], [], []
                for c in clauses:
                    if "AQI" in c or (aqi and ("不健康" in c or c.strip() in ("优", "中等）"))):
                        aqi.append(c)
                    elif "日出" in c or "日落" in c or "当地时间" in c:
                        sun.append(c)
                    else:
                        hw.append(c)
                if hw: dl.append(("湿度与风", "，".join(hw) + "。"))
                if aqi: dl.append(("空气质量", "，".join(aqi) + "。"))
                if sun: dl.append(("日出 / 日落", "，".join(sun) + "。"))
            elif s.startswith("明日"):
                dl.append(("明日展望", s))
            else:
                cond_sents.append(s)
        # front line must contain AQI: append AQI clause to wx-cond
        aqi_dd = next((v for k, v in dl if k == "空气质量"), "")
        cond = "".join(cond_sents)
        if aqi_dd and "AQI" not in cond:
            cond = cond + "空气质量：" + aqi_dd
        date, hi, lo = WX_META[h]
        city = re.split(r"（", h)[0]
        dl_html = "<dl>" + "".join(f"<div><dt>{k}</dt><dd>{inline(v)}</dd></div>" for k, v in dl) + "</dl>"
        cards.append(
            f'<article class="wx"><h3>{city}</h3><p class="wx-date">{date}</p>'
            f'<p class="wx-temp">{hi} <small>/ {lo}</small></p>'
            f'<p class="wx-cond">{inline(cond)}</p>{dl_html}'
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
                       '<div class="moon-plate" data-phase="蛾眉月" data-illum="33.0" data-trend="waxing" data-rise="10:56" data-set="22:01"></div>'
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
                       '<div class="tarot-name">太阳 <span class="en">The Sun</span>（19）</div>'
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
        (f'<p class="ttl">{inline(p)}</p>' if i == 0 else f"<p>{inline(p)}</p>")
        for i, p in enumerate(poem_ps))
    return ('<div class="literary-pair"><div class="quote-card"><span class="card-kicker">清言</span>'
            + q_html + '</div><div class="sub-poem poem-card"><span class="card-kicker">一诗</span>'
            + poem + "</div></div>")

def ai_html(body):
    subs = subsections(body)
    first = (subs[0][0] + " " + subs[0][1]).strip()
    agent = ""
    for h, b in subs[1:]:
        ps = paras(b)
        inner = [f"<h3>{inline(h)}</h3>"]
        for i, p in enumerate(ps):
            inner.append(f'<p class="ttl">{inline(p)}</p>' if i == 0 else f"<p>{inline(p)}</p>")
        agent = '<div class="sub-agent">' + "\n".join(inner) + "</div>"
    return f'<div class="learn"><p class="ttl">{inline(first)}</p>\n{agent}\n</div>'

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
            '<article class="industry-card" data-kind="ending" data-date="2026-12-11" '
            'data-date-label="2026-12-11" data-event-id="2026-12-11-henjo-ending">'
            f'<h3 class="industry-title">{inline(title)}</h3>'
            f'<p class="industry-body">{inline(body_text)}</p>'
            f'<div class="industry-sources">{src_html}</div></article>'
            + (f"<p>{inline(second)}</p>" if second else "") + "</div>")
    return out

def ttl_html(body, cls):
    ps = paras(body)
    inner = "\n".join(
        (f'<p class="ttl">{inline(p)}</p>' if i == 0 else f"<p>{inline(p)}</p>")
        for i, p in enumerate(ps))
    return f'<div class="{cls}">{inner}</div>'

# calculator block from 044
old041 = (ROOT / "data/issues/044.html").read_text(encoding="utf-8")
calc_src = old041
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
    if slug == "reading": return ttl_html(body, "reading")
    if slug == "ai": return ai_html(body)
    if slug == "astronomy": return ttl_html(body, "learn")
    if slug == "song": return ttl_html(body, "song")
    if slug == "anime": return ttl_html(body, "anime")
    if slug == "flashnews": return flash_html(body)
    raise KeyError(slug)

secnav = "".join(f'<a href="#d1215-{s[0]}">{s[3]}</a>' for s in SECS)
qr = "".join(
    f'<li class="quickread-item"><span class="quickread-tag">{tag}</span>'
    f'<p class="quickread-text">{inline(text)}{inline(link)}</p></li>'
    for tag, text, link in qr_items)
assert len(qr_items) == 5

out = []
out.append('<div id="view-latest" role="tabpanel" aria-labelledby="tab-latest">')
out.append('<div class="issue-head"><div><div class="issue-date serif"><span class="nw">2026年12月15日</span> · <span class="nw">星期二</span> · <span class="nw">农历冬月初七</span></div></div></div>')
out.append('<div class="issue-tools"><button class="copy-link-btn" type="button" data-copy-date="2026-12-15">复制链接</button><button class="share-btn" type="button" data-share-date="2026-12-15" data-share-title="雨梦 · 朝间读物 · 2026年12月15日" aria-label="分享本期简报">↗ 分享</button></div>')
out.append(f'<nav class="secnav" aria-label="本期栏目">{secnav}</nav>')
out.append(f'<p class="sec-note">{inline(sec_note)}</p>')
out.append(f'<p class="lead-in">{inline(lead)}</p>')
out.append('<details class="quickread"><summary class="quickread-summary"><span class="quickread-head"><span class="quickread-title">3 分钟快读</span><span class="quickread-meta">今日 5 条要闻 · 扫完续看正文</span></span><span class="quickread-toggle" aria-hidden="true"></span></summary>'
           f'<ol class="quickread-list">{qr}</ol><div class="quickread-foot" aria-hidden="true">↓ 以上为今日速览，继续下滑进入正文</div></details>')
for slug, legacy, no, title, parts, mdhead in SECS:
    parts_html = f'<span class="blk-parts">{parts}</span>' if parts else ""
    out.append(f'<section class="blk" id="d1215-{slug}" data-legacy-sec="{legacy}">\n'
               f'<div class="blk-head"><span class="no">{no}</span><h2>{title}</h2>{parts_html}</div>\n'
               + section_body(slug, sections[mdhead]) + "\n</section>")
out.append('<p class="colophon"><b>《雨梦 · 朝间读物》</b> ｜ 第 045 期 · 2026 年 12 月 15 日（数据截至 11:00）</p>')
out.append('<p class="colophon">编撰：Lemon（muse）｜交叉核校：Orange（ChatGPT）</p>')
out.append('<div class="issue-tools issue-tools-bottom"><button class="copy-link-btn" type="button" data-copy-date="2026-12-15">复制链接</button><button class="share-btn" type="button" data-share-date="2026-12-15" data-share-title="雨梦 · 朝间读物 · 2026年12月15日" aria-label="分享本期简报">↗ 分享</button></div>')
out.append('<nav class="issue-nav" aria-label="期次导航"><button class="issue-nav-btn prev" type="button" data-nav-date="2026-12-14" aria-label="上一期：12月14日 星期一">&larr; 上一期 &middot; 12月14日 星期一</button><button class="issue-nav-btn to-archive back-archive" type="button">← 返回往期藏卷</button><button class="issue-nav-btn next is-disabled" type="button" disabled aria-disabled="true">下一期 &middot; 已是最新一期 &rarr;</button></nav>')
src_note = sec_note.split("。", 2)[-1].strip() if sec_note.count("。") >= 2 else sec_note
# src line: second > line content
src_line = [l[2:].strip() for l in md.splitlines() if l.startswith("> ")][1]
out.append(f'<p class="src">{inline(src_line)}</p>')
out.append("</div>")
issue045 = "\n".join(out) + "\n"
(ROOT / "data/issues/045.html").write_text(issue045, encoding="utf-8")

# --- 044 degrade ---
t = old041
t = t.replace('<div id="view-latest" role="tabpanel" aria-labelledby="tab-latest">',
              '<div id="view-2026-12-14" class="issue-panel" role="tabpanel" hidden>', 1)
# remove calculator (now in 045)
if '<p class="flcalc-intro">' in t:
    cs = t.index('<p class="flcalc-intro">')
    ce = t.index("</section>", cs)
    t = t[:cs] + t[ce:]
# issue-nav next -> 12-12
t = t.replace('<button class="issue-nav-btn next is-disabled" type="button" disabled aria-disabled="true">下一期 &middot; 已是最新一期 &rarr;</button>',
              '<button class="issue-nav-btn next" type="button" data-nav-date="2026-12-15" aria-label="下一期：12月15日 星期二">下一期 &middot; 12月15日 星期二 &rarr;</button>')
(ROOT / "data/issues/044.html").write_text(t, encoding="utf-8")


# --- extract-manifest ---
mp = ROOT / "build-meta/extract-manifest.json"
man = json.loads(mp.read_text(encoding="utf-8"))
for rec in man["issues"]:
    if rec["issueNum"] == 44:
        rec["panelId"] = "view-2026-12-14"
if not any(r["issueNum"] == 45 for r in man["issues"]):
    idx = next(i for i, r in enumerate(man["issues"]) if r["issueNum"] == 44)
    man["issues"].insert(idx + 1, {
        "issueNum": 45, "date": "2026-12-15", "cutoffLabel": "11:00",
        "panelId": "view-latest", "file": "data/issues/045.html",
        "startLine": 0, "endLine": 0,
        "fileLines": issue045.count("\n"), "contentModifiedAt": "2026-12-15"})
if "data/issues/045.html" not in man["issuesOrder"]:
    i = man["issuesOrder"].index("data/issues/044.html")
    man["issuesOrder"].insert(i + 1, "data/issues/045.html")
mp.write_text(json.dumps(man, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

# --- archive.html ---
ap = ROOT / "data/extras/archive.html"
arch = ap.read_text(encoding="utf-8")
if 'data-open-date="2026-12-15"' not in arch:
    arch = arch.replace('<span class="badge">最新</span>\n              ', "", 1)
    item = ('<button class="arch-item" data-open-date="2026-12-15">\n'
            '              <span class="d"><span class="nw">2026年12月15日</span> · <span class="nw">星期二</span> · <span class="nw">农历冬月初七</span></span>\n'
            '              <span class="badge">最新</span>\n'
            '              <span class="sum">五城最高：鞍山约 -8°、卡尔加里 9°、沈阳约 -8°、京都约 13°、海斯 6.7°；会宁地震 62 人遇难搜救基本结束，G20 首日开幕、习特晚宴当地今晚举行；坎卦当值，重险守信找路。</span>\n'
            '              <span class="go">打开 →</span>\n'
            '            </button>\n            ')
    arch = arch.replace('<button class="arch-item" data-open-date="2026-12-14">',
                        item + '<button class="arch-item" data-open-date="2026-12-14">', 1)
    ap.write_text(arch, encoding="utf-8")

# --- rss-meta pending ---
rp = ROOT / "data/rss-meta.json"
rss = json.loads(rp.read_text(encoding="utf-8"))
rss["pending"]["2026-12-15"] = {"description":
    "2026年12月15日朝间读物：会宁地震 62 人遇难、搜救基本结束、安置 7525 人，G20 首日习近平讲保护主义保护不出竞争力、习特晚宴美国当地今晚举行，俄乌三段 48 小时节日停火达成；坎卦当值，太阳塔罗。另含五城晴雨与晨信、朝闻与世声、城事与时笺、早市观潮、赛场晨风、光影艺闻、星月与清占、起居清养、三餐清味、英语一笺、清言与诗、晨光开卷、AI 晨课手札、星野拾遗、耳畔晨曲、一帧好番、番讯与业界。"}
rp.write_text(json.dumps(rss, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

# --- template date ---
tp = ROOT / "src/index.template.html"
tpl = tp.read_text(encoding="utf-8")
tpl = tpl.replace("2026 年 12 月 14 日（星期一）", "2026 年 12 月 15 日（星期二）")
tp.write_text(tpl, encoding="utf-8")

# --- print cover ---
shutil.copyfile(PRINT_SRC, ROOT / "images/covers/045.webp")
pp = ROOT / "assets/js/parts/part-22.js"
js = pp.read_text(encoding="utf-8")
if "'045'" not in js:
    js = js.replace(
        "'044': { src: './images/covers/044.webp', caption: '12月14日，流星划过雪山，微弯木梁下朱砂灯笼守望。', alt: '第 044 期版画' }",
        "'044': { src: './images/covers/044.webp', caption: '12月14日，流星划过雪山，微弯木梁下朱砂灯笼守望。', alt: '第 044 期版画' },\n"
        f"            '045': {{ src: './images/covers/045.webp', caption: '{CAPTION}', alt: '第 045 期版画' }}")
    pp.write_text(js, encoding="utf-8")

print("045 bytes", len(issue045.encode()), "links", issue045.count('href="http'),
      "sections", issue045.count('<section class="blk"'),
      "colophon045", issue045.count("第 045 期"), "ai-note", issue045.count("ai-note"))

# --- audio ---
import os
shutil.copyfile(DRAFT.parent/"045.mp3", ROOT/"assets/audio/045.mp3")
amp=ROOT/"data/audio-manifest.json"; am=json.loads(amp.read_text(encoding="utf-8"))
am["episodes"]["045"]={"src":"assets/audio/045.mp3","date":"2026-12-15","title":"第 045 期 · 晨间口播","durationSec":120.4,"bytes":os.path.getsize(ROOT/"assets/audio/045.mp3")}
amp.write_text(json.dumps(am,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
print("audio bytes",am["episodes"]["045"]["bytes"])


# --- norepeat-index 045 七栏登记 (业界纪事本期无条目, 不新增) ---
np = ROOT / "briefing-memory/norepeat-index.md"
nr = np.read_text(encoding="utf-8")
if "第 045 期" not in nr:
    nr += """
## 2026-12-15 登记（第 045 期，lemon 并入）
- §14 英语一笺：second wind（疲惫后恢复的劲头、第二口气）
- §15·16 清言：「易穷则变，变则通，通则久。」——《周易·系辞下》
- §15·16 一诗：《阁夜》唐·杜甫
- §17 晨光开卷：《围炉夜话》序——清·王永彬
- §18·19 AI 一招：翻译/长文前先列术语表定死译法；Agent 每日一课：工作台 Day 2，Claude Code 子代理与 worktree 隔离
- §20 星野拾遗：猎户座大星云 M42
- §22 耳畔晨曲：《スターライトパレード》（Starlight Parade）——SEKAI NO OWARI（冬夜星光第 2 首）
- §23 一帧好番：《NEW GAME!》（2016，动画工房，治愈日常周第 2 部）
- §24 业界纪事：本期无条目，不新增归档登记。
"""
    np.write_text(nr, encoding="utf-8")
print("norepeat 045 registered")
