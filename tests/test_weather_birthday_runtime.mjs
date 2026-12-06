// R2-O278~O282 运行态测试
import fs from 'node:fs'; import assert from 'node:assert'; import vm from 'node:vm';
const p22 = fs.readFileSync(new URL('../assets/js/parts/part-22.js', import.meta.url), 'utf8');

// 静态钉
assert.ok(p22.includes("card.querySelector('.wx-actions')"), 'O278 wxCard 幂等守卫');
assert.ok(p22.includes("sec.querySelector('.wx-all-toggle')"), 'O278 wxAllToggle 幂等守卫');
assert.ok(!p22.includes('/无降水/.test(cond)'), 'O279 全局兜底已删');
assert.ok(p22.includes('e.key !== null'), 'O280 clear 事件入口');
assert.ok(p22.includes('home = (e.key === null) ? null : e.newValue;'), 'O280 clear 直接置空');
assert.ok(p22.includes('/^(\\d{4})-(\\d{2})-(\\d{2})$/'), 'O281 严格日期格式');
assert.ok(p22.includes('daysInMonth'), 'O281 真实日历校验');
assert.ok(p22.includes('window.setInterval(refreshAboutBirthdays, 60000)'), 'O282 60 秒刷新');
assert.ok(p22.includes("'visibilitychange'"), 'O282 回前台刷新');
assert.ok(p22.includes('ev.persisted'), 'O282 BFCache 刷新');

// ---- 假 DOM ----
function makeEl(tag, cls, text) {
  const el = {
    tagName: (tag || 'div').toUpperCase(), children: [], parentNode: null,
    dataset: {}, style: {}, _attrs: {}, _text: text || '', hidden: false, open: false,
    classList: {
      _s: new Set((cls || '').split(' ').filter(Boolean)),
      add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); },
      contains(c) { return this._s.has(c); },
      toggle(c, force) { if (force === undefined ? !this._s.has(c) : force) this._s.add(c); else this._s.delete(c); },
    },
    get className() { return [...this.classList._s].join(' '); },
    set className(v) { this.classList._s = new Set(String(v).split(' ').filter(Boolean)); },
    get textContent() { return this._text + this.children.map(c => c.textContent).join(''); },
    set textContent(v) { this._text = String(v); this.children = []; },
    setAttribute(k, v) { this._attrs[k] = String(v); },
    getAttribute(k) { return k in this._attrs ? this._attrs[k] : null; },
    addEventListener() {},
    appendChild(node) { node.parentNode = this; this.children.push(node); return node; },
    insertBefore(node, ref) {
      const i = this.children.indexOf(ref); node.parentNode = this;
      if (i < 0) this.children.push(node); else this.children.splice(i, 0, node);
      return node;
    },
    get nextSibling() {
      if (!this.parentNode) return null;
      const sib = this.parentNode.children;
      return sib[sib.indexOf(this) + 1] || null;
    },
    contains(node) { let n = node; while (n) { if (n === this) return true; n = n.parentNode; } return false; },
    closest(sel) {
      let n = this;
      while (n) { if (matches(n, sel)) return n; n = n.parentNode; }
      return null;
    },
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
    querySelectorAll(sel) {
      const out = [];
      const walk = (n) => { for (const c of n.children) { if (matches(c, sel)) out.push(c); walk(c); } };
      walk(this);
      return out;
    },
  };
  return el;
}
function matches(el, sel) {
  const attrs = [...sel.matchAll(/\[([^\]=]+)(?:=[^\]]*)?\]/g)].map(m => m[1]);
  if (!attrs.every(a => el.getAttribute(a) !== null)) return false;
  let s = sel.split('>').pop().trim().replace(/\[[^\]]*\]/g, '');
  if (!s) return attrs.length > 0;
  if (s.startsWith('.')) return s.slice(1).split('.').every(c => el.classList.contains(c));
  return el.tagName === s.toUpperCase();
}
function wxCardEl(city, cond) {
  const card = makeEl('article', 'wx');
  card.appendChild(makeEl('h3', '', city));
  card.appendChild(makeEl('p', 'wx-cond', cond));
  const more = makeEl('details', 'wx-more'); card.appendChild(more);
  return card;
}
const cardUnknown = wxCardEl('鞍山', '是否无降水尚未知');
const cardDry = wxCardEl('沈阳', '全天无降水');
const grid = makeEl('div', 'wx-grid');
grid.appendChild(cardUnknown); grid.appendChild(cardDry);
const sec = makeEl('section', 'blk'); sec.id = 'd1206-weather';
sec.appendChild(makeEl('div', 'blk-head'));
sec.appendChild(grid);
const panel = makeEl('div', 'issue-panel'); panel.appendChild(sec);

const bdayCard = makeEl('div', 'bday-card');
bdayCard.setAttribute('data-birth', '2023-12-06');
const ageEl = makeEl('span', '', '计算中…'); ageEl.setAttribute('data-bday-age', '');
const todayEl = makeEl('span', 'bday-today'); todayEl.hidden = true;
bdayCard.appendChild(ageEl); bdayCard.appendChild(todayEl);
const about = makeEl('div', ''); about.id = 'view-about'; about.appendChild(bdayCard);

const winListeners = {}, docListeners = {}, intervals = [];
const win = {
  addEventListener(type, fn) { (winListeners[type] = winListeners[type] || []).push(fn); },
  setInterval(fn, ms) { intervals.push({ fn, ms }); return intervals.length; },
};
const doc = {
  visibilityState: 'visible',
  createElement: (tag) => makeEl(tag),
  getElementById: (id) => (id === 'view-about' ? about : null),
  addEventListener(type, fn) { (docListeners[type] = docListeners[type] || []).push(fn); },
  querySelectorAll(sel) {
    if (sel === '.wx-grid > .wx') return [cardUnknown, cardDry];
    if (sel === '.blk[id$="-weather"]') return [sec];
    return [];
  },
};
const store = { 'bosen-wx-home': '鞍山' };
const localStorage = { getItem: (k) => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = v; }, removeItem: (k) => { delete store[k]; } };
const ctx = vm.createContext({ window: win, document: doc, localStorage, console });
vm.runInContext(p22, ctx);

// O279: 未知不误判无降水（无 face）；合法无降水照常上 face
assert.equal(cardUnknown.querySelectorAll('.wx-face').length, 0, 'O279 未知降水不上 face');
assert.equal(cardDry.querySelectorAll('.wx-face').length, 1, '合法无降水上 face');
assert.ok(cardDry.querySelector('.wx-face').textContent.includes('无降水'), 'face 文案无降水');

// O278: 水合重试（降级条重试初始化）不重复插入
win.__hydrateWeatherPanel(panel);
win.__hydrateWeatherPanel(panel);
for (const card of [cardUnknown, cardDry]) {
  assert.equal(card.querySelectorAll('.wx-actions').length, 1, 'O278 actions 只一份');
  assert.equal(card.querySelectorAll('.wx-toggle').length, 1, 'O278 toggle 只一个');
  assert.equal(card.querySelectorAll('.wx-home').length, 1, 'O278 home 只一个');
}
assert.equal(cardDry.querySelectorAll('.wx-face').length, 1, 'O278 face 只一份');
assert.equal(sec.querySelectorAll('.wx-all-toggle').length, 1, 'O278 全部展开只一个');

// O280: 常驻星标初始在鞍山；无关 key 不动；clear()（key===null）清掉
const star = () => cardUnknown.querySelector('.wx-home').textContent;
assert.ok(star().includes('★'), '初始常驻星标');
const onStorage = winListeners.storage[0];
onStorage({ key: 'other-key', newValue: null });
assert.ok(star().includes('★'), '无关 key 不清常驻');
onStorage({ key: null, newValue: null });
assert.ok(star().includes('☆'), 'O280 clear 后常驻星标清除');
assert.ok(cardUnknown.classList.contains('wx-collapsed'), 'O280 clear 后恢复默认折叠');

// O281: 生日严格校验
const calc = win.__calcBirthdayStatus;
const ref = new Date(2026, 11, 6);
for (const bad of ['2023-02-31', '2023-13-01', '2026-02-29', '2026-4-8x',
                   '2026-04-8', '2027-01-01', '2026-12-07', '', null, 'x']) {
  assert.equal(calc(bad, ref), null, 'O281 无效日期拒收: ' + bad);
}
assert.deepEqual(
  (({ age, isToday }) => ({ age, isToday }))(calc('2023-12-06', ref)),
  { age: 3, isToday: true }, '合法生日年龄/今天');
assert.equal(calc('2024-02-29', ref).age, 2, '闰日合法');
assert.equal(calc('2026-04-08', ref).label, '0 岁 · 未满 1 岁', '未满 1 岁');
assert.equal(calc('2026-12-06', ref).age, 0, '出生当天 0 岁合法');

// O282: 三件套注册且幂等，触发即重算
win.__wireAboutBirthdays(about);
win.__wireAboutBirthdays(about);
assert.equal(intervals.length, 1, 'O282 interval 只注册一次');
assert.equal(intervals[0].ms, 60000, 'O282 interval 60 秒');
assert.equal((docListeners.visibilitychange || []).length, 1, 'O282 visibilitychange 一次');
assert.equal((winListeners.pageshow || []).length, 1, 'O282 pageshow 一次');
const expectLabel = calc('2023-12-06', new Date()).label;
ageEl.textContent = 'stale';
intervals[0].fn();
assert.equal(ageEl.textContent, expectLabel, 'O282 interval 重算年龄');
ageEl.textContent = 'stale';
doc.visibilityState = 'hidden';
docListeners.visibilitychange[0]();
assert.equal(ageEl.textContent, 'stale', 'O282 切后台不重算');
doc.visibilityState = 'visible';
docListeners.visibilitychange[0]();
assert.equal(ageEl.textContent, expectLabel, 'O282 回前台重算');
ageEl.textContent = 'stale';
winListeners.pageshow[0]({ persisted: false });
assert.equal(ageEl.textContent, 'stale', 'O282 普通 pageshow 不重算');
winListeners.pageshow[0]({ persisted: true });
assert.equal(ageEl.textContent, expectLabel, 'O282 BFCache 恢复重算');

console.log('weather-birthday runtime ok');
