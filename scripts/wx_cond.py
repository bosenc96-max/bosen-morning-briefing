"""Weather-card cond/detail split (Bosen 2026-12-26, restored style).

wx-cond is the bold front line: the complete first sentence (condition +
high + source parenthesis + tonight) while it fits in 120 visible chars.
When the first sentence itself is longer than 120 (long source
parentheses), cond keeps the core clauses (condition / high / tonight,
tonight clause always kept) plus a source-parenthesis excerpt filling
the remaining budget, marked with … when truncated; everything else
goes to .wx-detail (regular weight, folded).  Humidity/wind/AQI/
sunrise sentences are routed to dl rows by the caller, never here.

The plan is expressed as visible-text intervals plus literal
punctuation so the stock HTML transform can reuse it without breaking
inline links: cond_parts is a list of ('lit', text) / ('span', (a, b))
and detail_spans are the remaining visible intervals in original
order.  Wording is conserved: cond + detail character multiset equals
the input except for added/removed punctuation (separators, brackets,
ellipsis, sentence stop).
"""

WX_COND_MAX = 120

_SEPS = '，；、'
_SOURCE_HINTS = ('气象台', 'weather.com', 'Weather.com', 'tenki', 'NWS',
                 'Environment', 'Open-Meteo', 'timeanddate', '两源',
                 '三源', '官方', '实况', '预报', '需翻墙', '机场',
                 'METAR', 'EC ', 'Hays311', 'FNN', 'Yahoo')


def _first_sentence_end(text):
    depth = 0
    for i, ch in enumerate(text):
        if ch in '（(':
            depth += 1
        elif ch in '）)':
            depth = max(0, depth - 1)
        elif ch == '。' and depth == 0:
            return i + 1
    return len(text)


def _paren_groups(text, end):
    """Top-level parenthetical groups within text[:end].

    Returns list of (start, stop) including the brackets."""
    groups, depth, start = [], 0, None
    for i in range(end):
        ch = text[i]
        if ch in '（(':
            if depth == 0:
                start = i
            depth += 1
        elif ch in '）)':
            depth -= 1
            if depth == 0 and start is not None:
                groups.append((start, i + 1))
                start = None
    return groups


def _is_short_qualifier(text, group):
    inner = text[group[0] + 1:group[1] - 1]
    return len(inner) <= 8 and not any(c.isdigit() for c in inner) \
        and '℃' not in inner and '°' not in inner


def _core_clauses(text, end, groups):
    """Clauses outside long parentheticals, split on ，；、 at depth 0.

    Each clause: {'spans': [(a, b), ...], 'text': str, 'sep': str}
    where sep is the separator preceding the clause ('' for the first).
    Short qualifier parentheses stay attached to their clause."""
    long_groups = [g for g in groups if not _is_short_qualifier(text, g)]
    # visible positions that belong to core (outside long parens)
    clauses, cur_spans, cur_text, sep = [], [], [], ''
    i = 0
    long_at = {g[0]: g for g in long_groups}
    while i < end:
        if i in long_at:
            i = long_at[i][1]
            continue
        ch = text[i]
        if text.startswith('——', i):
            if cur_text:
                clauses.append({'spans': cur_spans,
                                'text': ''.join(cur_text), 'sep': sep})
            cur_spans, cur_text, sep = [], [], '——'
            i += 2
            continue
        if ch in _SEPS:
            if cur_text:
                clauses.append({'spans': cur_spans,
                                'text': ''.join(cur_text), 'sep': sep})
            cur_spans, cur_text, sep = [], [], ch
            i += 1
            continue
        if ch == '。':
            i += 1
            continue
        # consume a run until separator / long paren / sentence stop
        j = i
        while j < end and text[j] not in _SEPS + '。' and j not in long_at \
                and not text.startswith('——', j):
            j += 1
        cur_spans.append((i, j))
        cur_text.append(text[i:j])
        i = j
    if cur_text:
        clauses.append({'spans': cur_spans, 'text': ''.join(cur_text),
                        'sep': sep})
    for c in clauses:
        c['text'] = c['text'].strip()
    return [c for c in clauses if c['text']], long_groups


def _excerpt_clauses(text, group):
    """Clauses inside a parenthetical, split on ；， (depth-aware)."""
    a, b = group[0] + 1, group[1] - 1
    clauses, depth, start = [], 0, a
    for i in range(a, b):
        ch = text[i]
        if ch in '（(':
            depth += 1
        elif ch in '）)':
            depth = max(0, depth - 1)
        elif ch in '；，' and depth == 0:
            if text[start:i].strip():
                clauses.append((start, i))
            start = i + 1
    if text[start:b].strip():
        clauses.append((start, b))
    return clauses


def wx_cond_plan(text):
    """Return (cond_parts, detail_spans) for cond_sents text."""
    text = text.strip()
    if len(text) <= WX_COND_MAX:
        return [('span', (0, len(text)))], []
    fs_end = _first_sentence_end(text)
    if fs_end <= WX_COND_MAX:
        detail = [(fs_end, len(text))] if fs_end < len(text) else []
        return [('span', (0, fs_end))], detail

    groups = _paren_groups(text, fs_end)
    clauses, long_groups = _core_clauses(text, fs_end, groups)
    # source excerpt candidate: first long parenthetical with a hint,
    # else first long parenthetical
    src_group = None
    for g in long_groups:
        if any(h in text[g[0]:g[1]] for h in _SOURCE_HINTS):
            src_group = g
            break
    if src_group is None and long_groups:
        src_group = long_groups[0]

    tonight_idx = None
    for idx, c in enumerate(clauses):
        if '今夜' in c['text']:
            tonight_idx = idx
            break
    if tonight_idx is None:
        for idx, c in enumerate(clauses):
            if any(k in c['text'] for k in ('夜间', '夜低')):
                tonight_idx = idx
                break

    core_budget = 76 if src_group else WX_COND_MAX - 1
    selected, core_len = [], 0
    for idx, c in enumerate(clauses):
        add = len(c['text']) + (len(c['sep'] or '，') if selected else 0)
        if idx == 0 or idx == tonight_idx:
            selected.append(idx)
            core_len += add
        elif core_len + add <= core_budget and \
                (not selected or idx == selected[-1] + 1 or
                 (tonight_idx is not None and idx < tonight_idx and
                  selected[-1] == tonight_idx)):
            # contiguous prefix only (plus tonight): skipping middle
            # clauses produced orphan fragments on the front line
            selected.append(idx)
            core_len += add
    # if tonight clause alone blew the budget, drop non-mandatory
    # clauses from the end until core fits (keep first + tonight)
    while core_len > core_budget and len(selected) > 2:
        drop = [i for i in selected if i not in (0, tonight_idx)][-1]
        core_len -= len(clauses[drop]['text']) + len(clauses[drop]['sep'] or '，')
        selected.remove(drop)

    selected.sort()
    parts, used = [], []
    for pos, idx in enumerate(selected):
        c = clauses[idx]
        if pos:
            parts.append(('lit', c['sep'] or '，'))
        for span in c['spans']:
            parts.append(('span', span))
            used.append(span)

    # source excerpt fills the rest of the budget
    if src_group:
        room = WX_COND_MAX - core_len - 4  # （ … ）。
        excerpt, excerpt_len, truncated = [], 0, False
        for span in _excerpt_clauses(text, src_group):
            seg = text[span[0]:span[1]].strip()
            add = len(seg) + (1 if excerpt else 0)
            if excerpt_len + add <= room:
                excerpt.append((span, seg))
                excerpt_len += add
            else:
                truncated = True
                break
        if not excerpt:
            # first excerpt clause too long: take a sub-clause at 、
            span = _excerpt_clauses(text, src_group)[0]
            seg = text[span[0]:span[1]]
            cut = seg.rfind('、', 0, room)
            if cut < 8:
                cut = seg.rfind(' ', 0, room)
            if cut >= 8:
                excerpt = [((span[0], span[0] + cut),
                            seg[:cut].strip())]
                truncated = True
        if excerpt:
            parts.append(('lit', '（'))
            for pos, (span, seg) in enumerate(excerpt):
                if pos:
                    parts.append(('lit', '；'))
                # span may carry surrounding spaces; trim in span terms
                a, b = span
                while a < b and text[a] == ' ':
                    a += 1
                while b > a and text[b - 1] == ' ':
                    b -= 1
                parts.append(('span', (a, b)))
                used.append((a, b))
            if truncated:
                parts.append(('lit', '…'))
            parts.append(('lit', '）'))
    parts.append(('lit', '。'))

    # detail: everything not used, in original order
    used.sort()
    detail, pos = [], 0
    for a, b in used:
        if pos < a:
            detail.append((pos, a))
        pos = max(pos, b)
    if pos < len(text):
        detail.append((pos, len(text)))
    return parts, detail


def _clean_detail(s):
    import re as _re
    s = s.strip()
    for _ in range(3):
        s = s.replace('（）', '').replace('()', '')
        s = _re.sub(r'（[；，、]+', '（', s)
        s = _re.sub(r'[；，、]+）', '）', s)
        s = _re.sub(r'；+', '；', s)
        s = _re.sub(r'[，、]；', '；', s)
        s = _re.sub(r'；[，、]', '；', s)
        s = _re.sub(r'、+', '、', s)
        s = s.replace('、，', '，').replace('，、', '、')
        s = _re.sub(r'，+', '，', s)
        s = s.replace('。。', '。').replace('，。', '。') \
             .replace('；。', '。').replace('、。。', '。')
    s = _re.sub(r'^[，。；、—\s]+', '', s)
    return s.strip()


def wx_cond_split(text):
    """Plain-text split: returns (cond, detail)."""
    text = text.strip()
    parts, detail_spans = wx_cond_plan(text)
    cond = ''.join(t if kind == 'lit' else text[t[0]:t[1]]
                   for kind, t in parts)
    detail = _clean_detail(''.join(text[a:b] for a, b in detail_spans))
    assert len(cond) <= WX_COND_MAX, \
        f'wx-cond {len(cond)} > {WX_COND_MAX}: {cond[:80]}'
    return cond, detail
