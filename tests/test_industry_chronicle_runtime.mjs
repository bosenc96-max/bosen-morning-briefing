import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const root = new URL('../', import.meta.url);
const seed = JSON.parse(readFileSync(new URL('data/industry-archive-seed.json', root), 'utf8'));
const coll = JSON.parse(readFileSync(new URL('data/collections.json', root), 'utf8'));
const css = readFileSync(new URL('assets/css/main.css', root), 'utf8');
const animeHtml = readFileSync(new URL('data/extras/anime.html', root), 'utf8');
const part11 = readFileSync(new URL('assets/js/parts/part-11.js', root), 'utf8');
const part12 = readFileSync(new URL('assets/js/parts/part-12.js', root), 'utf8');
const part17 = readFileSync(new URL('assets/js/parts/part-17.js', root), 'utf8');
const part21 = readFileSync(new URL('assets/js/parts/part-21.js', root), 'utf8');

// 1. Seed data: 9 historical entries, dual-source URLs populated
assert.equal(seed.items.length, 9, 'seed must contain 9 historical entries');
const seedIds = new Set(seed.items.map((x) => x.id));
assert.equal(seedIds.size, 9, 'seed ids must be unique');
for (const item of seed.items) {
  assert.ok(Array.isArray(item.sources) && item.sources.length === 2, `${item.id} must have 2 sources`);
  for (const s of item.sources) {
    assert.ok(typeof s.label === 'string' && s.label.trim().length > 0, `${item.id} source label non-empty`);
    assert.ok(typeof s.url === 'string' && /^https?:\/\//i.test(s.url), `${item.id} source url must be http(s): ${s.url}`);
  }
}

// 2. Built collections.json: industry merged & reverse-chronological
assert.ok(coll.industry && Array.isArray(coll.industry.items), 'collections.json must include industry.items');
assert.equal(coll.industry.total, coll.industry.items.length);
assert.ok(coll.industry.total >= 9, 'collections.json industry must include at least 9 seed items');
for (let i = 1; i < coll.industry.items.length; i++) {
  const prev = coll.industry.items[i - 1].sortDate || coll.industry.items[i - 1].date;
  const cur = coll.industry.items[i].sortDate || coll.industry.items[i].date;
  assert.ok(prev >= cur, `industry items must be reverse-chronological: ${prev} < ${cur}`);
}

// 3. validateCollectionsDeep accepts valid industry and rejects malformed industry
const vStart = part17.indexOf('function validateCollectionsDeep(c) {');
const vEnd = part17.indexOf('function renderFromCollections(c) {', vStart);
assert.ok(vStart > 0 && vEnd > vStart);
const validate = new Function(part17.slice(vStart, vEnd) + '\nreturn validateCollectionsDeep;')();
validate(coll);
const badColl = structuredClone(coll);
badColl.industry.items[0].sources = 'bad';
assert.throws(() => validate(badColl), /collections structure invalid/);

// 4. Mappings, cross-ref, micro-hint, CSS, anime.html hooks
assert.ok(part11.includes("flashnews: '番讯与业界'"), 'part-11.js SHORT.flashnews updated');
assert.ok(part12.includes('番讯与业界|业界纪事'), 'part-12.js cross-ref regex updated');
assert.ok(part21.includes('业界纪事') && part21.includes('extractAnimeAnchors'), 'part-21.js hint & rail updated');
assert.ok(css.includes('.flashnews-dual') && css.includes('.industry-card') && css.includes('data-kind="obituary"'), 'main.css dual-block & .industry-card present');
assert.ok(css.includes('.anime-subtabs-bar') && css.includes('.anime-subtab') && css.includes('#view-anime:not([hidden]) > section.blk[hidden]'), 'main.css sticky subtabs & print reveal present');
assert.ok(css.includes('#8a640f'), 'main.css light gold #8a640f preserved');
assert.ok(animeHtml.includes('id="anime-industry-section"') && animeHtml.includes('id="industry-root"') && animeHtml.includes('id="industry-filters"'), 'anime.html archive section present');
assert.ok(animeHtml.includes('id="anime-subtabs-bar"') && animeHtml.includes('id="anime-subtab-picks"') && animeHtml.includes('id="anime-subtab-industry"'), 'anime.html sticky subtabs switcher present');
assert.ok(part17.includes('window.setAnimeSubpanel = setAnimeSubpanel'), 'part-17.js exposes window.setAnimeSubpanel');

// 5. Bilingual Chinese + Japanese names present in seed & built collections.json
const bilingualChecks = [
  '角田次朗（つのだじろう）',
  '《恐怖新闻》（恐怖新聞）',
  '《奇迹女孩》（ミラクル☆ガールズ）',
  '《Kanon》（雪之少女）',
  '《炽焰天穹》（ヘブンバーンズレッド）',
  '《坂本日常》（SAKAMOTO DAYS）',
  '铃木祐斗（鈴木祐斗）',
  '日本文化厅（文化庁）',
  '筈见纯（筈見純）',
  '《森林大帝》（ジャングル大帝）',
  '野中实（のなかみのる）',
  '角川（KADOKAWA）',
];
const seedStr = JSON.stringify(seed);
const collIndStr = JSON.stringify(coll.industry);
for (const token of bilingualChecks) {
  assert.ok(seedStr.includes(token), `seed missing bilingual token: ${token}`);
  assert.ok(collIndStr.includes(token), `collections.json missing bilingual token: ${token}`);
}

console.log('industry chronicle runtime ok');
