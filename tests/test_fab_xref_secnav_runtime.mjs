// R2-O270/O271/O272/O273/O274 运行态测试
import fs from 'node:fs'; import assert from 'node:assert'; import vm from 'node:vm';
const p20=fs.readFileSync(new URL('../assets/js/parts/part-20.js',import.meta.url),'utf8');
const p12=fs.readFileSync(new URL('../assets/js/parts/part-12.js',import.meta.url),'utf8');
const p19=fs.readFileSync(new URL('../assets/js/parts/part-19.js',import.meta.url),'utf8');

// O270 静态钉：Escape 分支不再无条件 btn.focus，preventDefault 有焦点条件
const esc=p20.slice(p20.indexOf("e.key !== 'Escape'"));
assert.ok(esc.includes('insideMenuOrBtn'),'O270 焦点判据');
assert.ok(esc.includes('if (insideMenuOrBtn) { e.preventDefault(); }'),'O270 preventDefault 条件');
assert.ok(!/^\s*btn\.focus\(\);/m.test(esc.slice(0,700)),'O270 Escape 后无强制聚焦');
assert.ok(!p20.includes("closeMenu(); btn.focus();"),'O270 旧写法已删');

// O271 表格实测：23/24/18 三表长度与 agent 位
function tableOf(name){
  const m=p12.match(new RegExp('var '+name+" = \\[([\\s\\S]*?)\\];"));
  assert.ok(m,name+' 存在');
  return [...m[1].matchAll(/'([a-z]+)'/g)].map(x=>x[1]);
}
const t23=tableOf('KEYBYNO'), t24=tableOf('KEYBYNO24'), t18=tableOf('KEYBYNO18');
assert.equal(t23.length,23); assert.equal(t24.length,24); assert.equal(t18.length,18);
assert.ok(!t23.includes('agent'),'001-018 表无 agent');
assert.equal(t24[18],'agent','24 节表第 19 节为 agent');
assert.deepEqual(t24.filter(k=>k!=='agent'),t23,'24 表 = 23 表插入 agent，其余顺序不变');
assert.equal(t24[19],'astronomy'); assert.equal(t24[23],'flashnews');
assert.ok(p12.includes('hasAgent ? KEYBYNO24 : KEYBYNO'),'按面板选表');

// O272 完整月日比较静态钉 + 逻辑实测
assert.ok(p12.includes('Number(dm[1]) * 100 + Number(dm[2])'),'O272 月日数值比较');
function inferYear(issue,refM,refD){
  let yr=Number(issue.slice(0,4));
  if(refM*100+refD>Number(issue.slice(5,7))*100+Number(issue.slice(8,10)))yr-=1;
  return yr;
}
assert.equal(inferYear('2027-12-06',12,20),2026,'同月未来日归去年');
assert.equal(inferYear('2027-12-06',12,6),2027,'同月同日不减年');
assert.equal(inferYear('2027-12-06',12,1),2027,'同月过去日归本年');
assert.equal(inferYear('2027-01-15',12,20),2026,'跨月未来归去年');
assert.equal(inferYear('2026-11-13',11,12),2026,'现行 013 期方向不变');

// O273 修饰键守卫静态钉 + 逻辑实测
assert.ok(p12.includes('e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey'),'O273 守卫');
function intercept(e){return !(e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey);}
assert.equal(intercept({button:0}),true,'普通主键拦截');
assert.equal(intercept({button:0,ctrlKey:true}),false,'Ctrl 放行');
assert.equal(intercept({button:0,metaKey:true}),false,'Cmd 放行');
assert.equal(intercept({button:0,shiftKey:true}),false,'Shift 放行');
assert.equal(intercept({button:1}),false,'中键放行');
assert.equal(intercept({button:2}),false,'右键放行');

// O274 真实执行 part-19：注册/注销/重注册监听不叠加
function fakeStrip(){
  const ls=new Map();
  return {scrollLeft:0,clientWidth:100,scrollWidth:100,
    classList:{toggle(){}},
    addEventListener(t,f){if(!ls.has(t))ls.set(t,new Set());ls.get(t).add(f);},
    removeEventListener(t,f){if(ls.has(t))ls.get(t).delete(f);},
    count(t){return ls.has(t)?ls.get(t).size:0;}};
}
const stripA=fakeStrip(), stripB=fakeStrip();
const win={addEventListener(){}};
const doc={readyState:'complete',
  querySelectorAll:()=>[stripA],
  addEventListener(){}};
const ctx=vm.createContext({window:win,document:doc,WeakMap,console});
vm.runInContext(p19,ctx);
assert.equal(stripA.count('scroll'),1,'init 绑一次');
win.__registerSecnavStrip(stripA);
assert.equal(stripA.count('scroll'),1,'重复注册不叠加');
win.__registerSecnavStrip(stripB);
assert.equal(stripB.count('scroll'),1,'新 strip 绑一次');
const panel={contains:s=>s===stripA};
win.__unregisterSecnavStrip(panel);
assert.equal(stripA.count('scroll'),0,'注销解绑');
assert.equal(stripB.count('scroll'),1,'注销不误伤其他 strip');
win.__registerSecnavStrip(stripA);
assert.equal(stripA.count('scroll'),1,'同节点重注册只绑一份');
win.__unregisterSecnavStrip(panel);
win.__unregisterSecnavStrip(panel);
assert.equal(stripA.count('scroll'),0,'重复注销幂等');
console.log('fab-xref-secnav runtime ok');
