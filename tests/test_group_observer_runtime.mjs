// R2-O283~O287 + O300 运行态测试
import fs from 'node:fs'; import assert from 'node:assert';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const p01=read('assets/js/parts/part-01.js'),p02=read('assets/js/parts/part-02.js'),
p13=read('assets/js/parts/part-13.js'),p17=read('assets/js/parts/part-17.js'),p21=read('assets/js/parts/part-21.js');
// 静态钉
assert.ok(p01.includes("classList.contains('cat-group')"),'O283 幂等守卫');
assert.ok(p02.includes("oldWrap.querySelector('.toc-btn')"),'O284 完整结构复用');
assert.ok(p02.includes('nav.insertBefore(kept[kj], oldScroll)'),'O284 残件还原链接');
for(const [n,s] of [['13',p13],['17',p17],['21',p21]]){
  assert.ok(!/\.unobserve\(/.test(s),'O285 part-'+n+' 无 unobserve 调用');
  assert.ok(s.includes('new Set()')&&s.includes('.disconnect()'),'O285 part-'+n+' Set+disconnect');
}
assert.ok(p21.includes('moChildTargets'),'O285 moChild 独立集');
assert.ok(p13.includes('/^([01]?\\d|2[0-3]):[0-5]\\d$/'),'O286 正则对齐刊头');
assert.ok(p13.includes("'&amp;'")&&p13.includes("'&lt;'"),'O287 转义');
// 逻辑实测：正则与转义
const re=/^([01]?\d|2[0-3]):[0-5]\d$/;
for(const ok of ['08:10','11:00','17:00','0:00','23:59']) assert.ok(re.test(ok),ok);
for(const bad of ['25:99','24:00','11:60','8:5']) assert.ok(!re.test(bad),bad);
const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
assert.equal(esc('<img src=x onerror="a&b">'), '&lt;img src=x onerror=&quot;a&amp;b&quot;&gt;');
// O300: 抽取 part-13/17/21 真实注册/注销钩子 + 原生形态桩实测
// 桩严格贴合浏览器 MutationObserver：只有 observe/disconnect/takeRecords，
// 故意没有 unobserve——钩子若再调不存在的原生 API 会当场 TypeError。
class NativeMO {
  static instances = [];
  constructor(cb) { this.cb = cb; this.seen = new Map(); this.disc = 0; NativeMO.instances.push(this); }
  observe(t, opts) { this.seen.set(t, opts); }
  disconnect() { this.disc++; this.seen.clear(); }
  takeRecords() { return []; }
}
assert.equal(typeof NativeMO.prototype.unobserve, 'undefined', 'O300 桩无 unobserve（原生形态）');
function sliceBetween(src, start, end, label) {
  const a = src.indexOf(start); assert.ok(a >= 0, label + ' 起点标记');
  const b = src.indexOf(end, a); assert.ok(b > a, label + ' 终点标记');
  return src.slice(a, b);
}
function runHook(code, extra = {}) {
  const win = { MutationObserver: NativeMO };
  const doc = { querySelectorAll: () => [], querySelector: () => null };
  const fn = new Function('window', 'document', 'MutationObserver', 'syncFooter',
    'viewLatest', 'viewArchive', 'allPanels', 'hideMine', 'rebuildMintRail',
    'scheduleHistorySync', 'wrap', 'activeSecs', 'clearRail', code);
  fn(win, doc, NativeMO, () => {}, extra.viewLatest || null, extra.viewArchive || null,
     () => [], () => {}, () => {}, () => {},
     { querySelectorAll: () => [] }, [], () => {});
  return win;
}
const panel = id => ({ id });
function exercise(label, win, observeName, unobserveName, mo) {
  const [a, b, c] = [panel('a'), panel('b'), panel('c')];
  win[observeName](a); win[observeName](b); win[observeName](c);
  assert.deepEqual([...mo.seen.keys()].map(x => x.id).sort(), ['a', 'b', 'c'], label + ' 注册三目标');
  win[unobserveName](b);
  assert.deepEqual([...mo.seen.keys()].map(x => x.id).sort(), ['a', 'c'], label + ' 注销后剩余重注册');
  const discAfterFirst = mo.disc;
  win[unobserveName](b); win[unobserveName](null); win[unobserveName](panel('zz'));
  assert.equal(mo.disc, discAfterFirst, label + ' 重复/无效注销幂等不抛错');
  assert.deepEqual([...mo.seen.keys()].map(x => x.id).sort(), ['a', 'c'], label + ' 幂等注销不动剩余');
  win[observeName](b);
  assert.deepEqual([...mo.seen.keys()].map(x => x.id).sort(), ['a', 'b', 'c'], label + ' 注销后可重注册');
  win[unobserveName](a); win[unobserveName](b); win[unobserveName](c);
  assert.equal(mo.seen.size, 0, label + ' 全部注销清空');
}
// part-13 真实钩子
NativeMO.instances = [];
{
  const code = sliceBetween(p13, 'var fmoTargets = new Set();', 'syncFooter();', 'part-13');
  const win = runHook(code);
  assert.equal(NativeMO.instances.length, 1, 'part-13 建一个观察器');
  exercise('part-13', win, '__part13ObservePanel', '__part13UnobservePanel', NativeMO.instances[0]);
}
// part-17 真实钩子（初始 watched 含 viewLatest/viewArchive 两目标）
NativeMO.instances = [];
{
  const code = sliceBetween(p17, 'if (window.MutationObserver) {\n          var mo = new MutationObserver',
    '/* ---------- archive:', 'part-17');
  const vl = panel('latest'), va = panel('archive');
  const win = runHook(code, { viewLatest: vl, viewArchive: va });
  const mo = NativeMO.instances[0];
  assert.deepEqual([...mo.seen.keys()].map(x => x.id).sort(), ['archive', 'latest'], 'part-17 初始注册');
  const b = panel('b');
  win.__part17ObservePanel(b);
  win.__part17UnobservePanel(b);
  assert.deepEqual([...mo.seen.keys()].map(x => x.id).sort(), ['archive', 'latest'], 'part-17 注销后剩余重注册');
  const d = mo.disc;
  win.__part17UnobservePanel(b);
  assert.equal(mo.disc, d, 'part-17 重复注销幂等');
  win.__part17UnobservePanel(vl); win.__part17UnobservePanel(va);
  assert.equal(mo.seen.size, 0, 'part-17 全部注销清空');
}
// part-21 真实钩子（mo + moChild 双观察器 + 号外子目标清理）
NativeMO.instances = [];
{
  const code = sliceBetween(p21, 'var mo = new MutationObserver(function () {',
    'reorderAllIssues();', 'part-21');
  const win = runHook(code);
  assert.equal(NativeMO.instances.length, 2, 'part-21 建 mo/moChild 两观察器');
  const [mo, moChild] = NativeMO.instances;
  const [a, b] = [panel('a'), panel('b')];
  win.__part21ObservePanel(a); win.__part21ObservePanel(b);
  assert.deepEqual([...mo.seen.keys()].map(x => x.id).sort(), ['a', 'b'], 'part-21 mo 注册');
  assert.deepEqual([...moChild.seen.keys()].map(x => x.id).sort(), ['a', 'b'], 'part-21 moChild 注册');
  // 号外子目标：detail + 两 .brk-item 经 __part21ObserveBreaking 入 mo 集
  const detail = panel('detail'), i1 = panel('i1'), i2 = panel('i2');
  detail.querySelectorAll = () => [i1, i2];
  const brkPanel = { id: 'brk', querySelector: q => q === '#breaking-detail' ? detail : null,
    querySelectorAll: () => [detail, i1, i2], contains: () => false };
  win.__part21ObservePanel(brkPanel);
  win.__part21ObserveBreaking(brkPanel);
  assert.deepEqual([...mo.seen.keys()].map(x => x.id).sort(),
    ['a', 'b', 'brk', 'detail', 'i1', 'i2'], 'part-21 号外子目标入集');
  win.__part21UnobservePanel(brkPanel);
  assert.deepEqual([...mo.seen.keys()].map(x => x.id).sort(), ['a', 'b'],
    'part-21 注销面板连带清子目标、剩余重注册');
  assert.deepEqual([...moChild.seen.keys()].map(x => x.id).sort(), ['a', 'b'],
    'part-21 moChild 同步注销');
  const dMo = mo.disc, dChild = moChild.disc;
  win.__part21UnobservePanel(brkPanel); win.__part21UnobservePanel(null);
  assert.equal(mo.disc, dMo, 'part-21 mo 重复注销幂等');
  assert.equal(moChild.disc, dChild, 'part-21 moChild 重复注销幂等');
  win.__part21UnobservePanel(a); win.__part21UnobservePanel(b);
  assert.equal(mo.seen.size, 0, 'part-21 mo 全部注销清空');
  assert.equal(moChild.seen.size, 0, 'part-21 moChild 全部注销清空');
}
console.log('test_group_observer_runtime OK');
