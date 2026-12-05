#!/usr/bin/env python3
"""Read-only, offline structural checks for the Yu Meng GitHub Pages website.

No network access, no source changes and no external packages.
"""
import argparse
from collections import Counter
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import sys
from urllib.parse import unquote, urlsplit
import xml.etree.ElementTree as ET

class SiteParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.ids=[]
        self.anchors=[]
        self.titles=[]
        self.in_title=False
        self.lang=False
        self.charset=False
        self.viewport=False
        self.masthead=False
        self.resources=[]
        self.dup_attrs=[]
    def handle_starttag(self,tag,attrs):
        names=[k for k,_ in attrs]
        for k,n in Counter(names).items():
            if n>1: self.dup_attrs.append(tag+'['+k+']')
        attrs=dict(attrs)
        for attr in ('src','href'):
            if attr in attrs and tag in ('script','link','img','a','source'):
                self.resources.append(attrs[attr])
        if tag=='html' and attrs.get('lang'): self.lang=True
        if tag=='meta':
            if attrs.get('charset'): self.charset=True
            if attrs.get('name','').lower()=='viewport': self.viewport=True
        if tag=='title': self.in_title=True
        if tag=='h1': self.masthead=True
        if 'id' in attrs: self.ids.append(attrs['id'])
        if tag=='a' and 'href' in attrs: self.anchors.append(attrs['href'])
    def handle_endtag(self,tag):
        if tag=='title': self.in_title=False
    def handle_data(self,data):
        if self.in_title:self.titles.append(data)

def inspect(root):
    failures=[];warnings=[];stats={}
    def fail(code,msg): failures.append({'code':code,'message':msg})
    def warn(code,msg): warnings.append({'code':code,'message':msg})
    index=root/'index.html'
    if not index.is_file(): fail('missing_html','index.html missing');return failures,warnings,stats
    page=SiteParser()
    try: page.feed(index.read_text(encoding='utf-8-sig'))
    except (OSError,UnicodeError,ValueError) as e:fail('html_read_error',str(e));return failures,warnings,stats
    stats['html_size_bytes']=index.stat().st_size
    stats['id_count']=len(page.ids)
    stats['anchor_count']=len(page.anchors)
    if not ''.join(page.titles).strip():fail('missing_title','Missing HTML <title>')
    if not page.lang:warn('missing_lang','HTML lang attribute missing')
    if not page.charset:warn('missing_charset','HTML meta charset missing')
    if not page.viewport:warn('missing_viewport','Mobile viewport meta missing')
    ids=set(page.ids)
    duplicate=[(x,n) for x,n in Counter(page.ids).items() if n>1]
    if duplicate: fail('duplicate_ids',f'{len(duplicate)} repeated IDs; examples: '+', '.join(f'{x}({n})' for x,n in duplicate[:8]))
    missing=[]
    for href in page.anchors:
        # Only same-page fragment hrefs. A JS-generated anchor or cross-page links cannot be inferred.
        if href.startswith('#') and href!='#':
            frag=unquote(href[1:])
            if frag and frag not in ids: missing.append(frag)
    if missing:warn('missing_internal_fragments',f'{len(missing)} links point to fragment IDs absent in static HTML; examples: '+', '.join(sorted(set(missing))[:10]))
    stats['broken_static_fragment_links']=len(missing)
    for name in ('feed.xml','sitemap.xml','robots.txt'):
        if not (root/name).is_file():fail('missing_file',name+' missing')
    feed=root/'feed.xml'
    if feed.is_file():
        try:
            tree=ET.parse(feed);rss_root=tree.getroot();channel=rss_root.find('channel')
            if rss_root.tag!='rss':fail('rss_structure','Feed root element is not <rss>')
            elif not rss_root.get('version'):warn('rss_no_version','RSS version attribute missing')
            if channel is None:fail('rss_structure','RSS channel missing')
            else:
                for field in ('title','link','description'):
                    if not (channel.findtext(field) or '').strip():warn('rss_channel_fields','RSS channel missing '+field)
                items=channel.findall('item');stats['rss_items']=len(items)
                if not items:warn('rss_empty','RSS contains no items')
                links=[];guids=[];pubdates=[]
                from email.utils import parsedate_to_datetime
                for item in items:
                    link=(item.findtext('link') or '').strip();title=(item.findtext('title') or '').strip()
                    if not link or not title:fail('rss_missing_fields','An RSS item lacks title or link')
                    if link:
                        links.append(link)
                        u=urlsplit(link)
                        if u.scheme not in ('http','https') or not u.netloc:fail('rss_bad_link','RSS item link is not a valid URL: '+link[:100])
                    guid=(item.findtext('guid') or '').strip()
                    if guid:guids.append(guid)
                    pub=(item.findtext('pubDate') or '').strip()
                    if pub:
                        try:pubdates.append(parsedate_to_datetime(pub))
                        except (TypeError,ValueError):fail('rss_bad_pubdate','Unparseable pubDate: '+pub[:60])
                if len(links)!=len(set(links)):warn('rss_duplicate_links','Duplicate RSS item links')
                if guids and len(guids)!=len(set(guids)):fail('rss_duplicate_guids','Duplicate RSS GUIDs')
                if len(guids)<len(items):warn('rss_missing_guids',f'{len(items)-len(guids)} RSS items lack GUID')
                if pubdates!=sorted(pubdates,reverse=True):warn('rss_order','RSS pubDates are not in descending order')
        except ET.ParseError as e:fail('rss_invalid_xml',str(e))
    sitemap=root/'sitemap.xml'
    if sitemap.is_file():
        try:
            tree=ET.parse(sitemap)
            ns='{http://www.sitemaps.org/schemas/sitemap/0.9}'
            locs=[(x.text or '').strip() for x in tree.findall('.//'+ns+'loc')]
            stats['sitemap_entries']=len(locs)
            if not locs:fail('sitemap_empty','No sitemap URLs')
            if len(locs)!=len(set(locs)):fail('sitemap_duplicate_loc','Duplicate sitemap loc entries')
            for loc in locs:
                u=urlsplit(loc)
                if u.scheme not in ('http','https') or not u.netloc:fail('sitemap_bad_url','Invalid sitemap URL: '+loc[:100])
            from datetime import date as _date
            for lm in tree.findall('.//'+ns+'lastmod'):
                v=(lm.text or '').strip()
                try:
                    d=_date.fromisoformat(v[:10])
                    if d>_date.today():warn('sitemap_future_lastmod','Sitemap lastmod in future: '+v)
                except ValueError:fail('sitemap_bad_lastmod','Invalid sitemap lastmod: '+v[:40])
            for name in ('specials.html','buffett.html','nvidia.html','tutorial-antigravity.html','anime-archive.html'):
                if (root/name).is_file() and not any(loc.endswith('/'+name) for loc in locs):
                    warn('sitemap_missing_standalone',name+' not in sitemap.xml')
        except ET.ParseError as e:fail('sitemap_invalid_xml',str(e))
    if not page.masthead:warn('missing_h1','No <h1> in index.html')
    if len([t for t in page.titles if t.strip()])>1:warn('multiple_titles','Multiple <title> elements in index.html')
    if page.dup_attrs:fail('duplicate_attributes','Repeated attributes: '+', '.join(sorted(set(page.dup_attrs))[:8]))
    # Standalone pages + local resource existence (split architecture coverage).
    standalone=['specials.html','buffett.html','nvidia.html','tutorial-antigravity.html','anime-archive.html']
    pages=[('index.html',page)]
    for name in standalone:
        f=root/name
        if not f.is_file():continue
        sp=SiteParser()
        try:sp.feed(f.read_text(encoding='utf-8-sig'))
        except (OSError,UnicodeError,ValueError) as e:fail('html_read_error',name+': '+str(e));continue
        pages.append((name,sp))
        if not ''.join(sp.titles).strip():fail('missing_title',name+' missing <title>')
        dups=[x for x,n in Counter(sp.ids).items() if n>1]
        if dups:fail('duplicate_ids',name+' repeated IDs: '+', '.join(dups[:8]))
        if sp.dup_attrs:fail('duplicate_attributes',name+' repeated attributes: '+', '.join(sorted(set(sp.dup_attrs))[:8]))
    stats['html_pages_checked']=len(pages)
    # O-939: cover the split-architecture fragments too, not just whole
    # pages — a duplicate id or a dead local resource inside an issue /
    # extra fragment is invisible to the index-only checks above.
    # Fragment resource refs resolve against the site root (they are
    # hydrated into index.html), not against data/issues/ or data/extras/.
    # Ids must be unique within a fragment and across fragments (panels
    # can be co-loaded); overlap with index.html is by design (the latest
    # issue and extra placeholders are inlined there) and not checked.
    fragment_files=[]
    for sub in ('data/issues','data/extras'):
        d=root/sub
        if d.is_dir(): fragment_files.extend(sorted(d.glob('*.html')))
    fragment_id_owner={}
    for f in fragment_files:
        rel=str(f.relative_to(root))
        try:text=f.read_text(encoding='utf-8-sig')
        except (OSError,UnicodeError) as e:fail('html_read_error',rel+': '+str(e));continue
        if not text.strip():fail('empty_fragment',rel+' is empty');continue
        fp=SiteParser()
        try:fp.feed(text)
        except ValueError as e:fail('html_read_error',rel+': '+str(e));continue
        dups=[x for x,n in Counter(fp.ids).items() if n>1]
        if dups:fail('duplicate_ids',rel+' repeated IDs: '+', '.join(dups[:8]))
        for fid in set(fp.ids):
            owner=fragment_id_owner.setdefault(fid,rel)
            if owner!=rel:fail('duplicate_ids',f'ID {fid} in both {owner} and {rel}')
        if fp.dup_attrs:fail('duplicate_attributes',rel+' repeated attributes: '+', '.join(sorted(set(fp.dup_attrs))[:8]))
        pages.append((rel,fp))
    stats['fragment_files_checked']=len(fragment_files)
    missing_res=[]
    for name,pg in pages:
        for ref in pg.resources:
            ref=ref.strip()
            if not ref or ref.startswith(('#','data:','mailto:','tel:','javascript:')):continue
            parts=urlsplit(ref)
            if parts.scheme in ('http','https'):continue
            target=unquote(parts.path)
            if not target:continue
            # Fragments hydrate into index.html, so their refs are root-relative.
            cand=(root/target.lstrip('/')) if target.startswith('/') or name.startswith('data/') else (root/name).parent/target
            if not cand.exists():missing_res.append(name+' -> '+ref)
    if missing_res:fail('missing_resources',f'{len(missing_res)} local resources missing; examples: '+', '.join(sorted(set(missing_res))[:10]))
    stats['missing_resources']=len(missing_res)
    # robots.txt content, not mere existence.
    robots=root/'robots.txt'
    if robots.is_file():
        txt=robots.read_text(encoding='utf-8',errors='replace')
        if not txt.strip():fail('robots_empty','robots.txt is empty')
        elif re.search(r'(?im)^\s*Disallow:\s*/\s*$',txt):fail('robots_disallow_all','robots.txt disallows the whole site')
    # Current data layer JSON (data/*.json), syntax + known required keys.
    json_files=sorted((root/'data').glob('*.json')) if (root/'data').is_dir() else []
    required={'issues-manifest.json':('buildVersion','issues'),'search-index.json':('buildVersion','entries'),
              'collections.json':('buildVersion',),'updates-manifest.json':('buildVersion','items'),
              'rss-meta.json':('channel','order','items'),'sitemap-meta.json':('urls',)}
    for jsonfile in json_files:
        try:data=json.loads(jsonfile.read_text(encoding='utf-8'))
        except (OSError,UnicodeError,json.JSONDecodeError) as e:
            fail('invalid_json',str(jsonfile.relative_to(root))+': '+str(e));continue
        for key in required.get(jsonfile.name,()):
            if not isinstance(data,dict) or key not in data:
                fail('json_missing_key',jsonfile.name+' missing required key '+key)
    stats['json_files']=len(json_files)
    if not json_files:warn('structured_data_not_present','No data/*.json found')
    return failures,warnings,stats

def main():
    ap=argparse.ArgumentParser();ap.add_argument('--root',default='.');ap.add_argument('--report',default='quality-report.json');ap.add_argument('--strict',action='store_true',help='Also fail on warnings (CI runs with --strict; O-940)')
    args=ap.parse_args()
    failures,warnings,stats=inspect(Path(args.root))
    payload={'result':'fail' if failures or (args.strict and warnings) else 'pass_with_warnings' if warnings else 'pass','failures':failures,'warnings':warnings,'stats':stats,'scope':'offline structural checks only; not news fact-check or browser QA'}
    Path(args.report).write_text(json.dumps(payload,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(json.dumps(payload,ensure_ascii=False,indent=2))
    return int(bool(failures or (args.strict and warnings)))
if __name__=='__main__': sys.exit(main())
