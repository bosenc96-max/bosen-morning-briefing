// R2-O275/O276/O277 运行态测试
import fs from 'node:fs'; import assert from 'node:assert'; import vm from 'node:vm';
const p03=fs.readFileSync(new URL('../assets/js/parts/part-03.js',import.meta.url),'utf8');

// 静态钉
assert.ok(p03.includes('items[k].nav === nav'),'O275 幂等守卫');
assert.ok(p03.includes('spacer.parentNode'),'O275 spacer 仍在 DOM 才复用');
assert.ok(p03.includes('removeChild(it.spacer)'),'O276 移除 spacer');
assert.ok(p03.includes("classList.remove('pinned')"),'O276 清 pinned 类');
assert.ok(p03.includes("it.nav.style.left = '';"),'O276 清 left');
assert.ok(p03.includes("it.nav.style.width = '';"),'O276 清 width');
assert.ok(p03.includes('R2-O277 maintenance note'),'O277 维护提醒留档');

// 真实执行 part-03：假 DOM
function makeEl(cls){
  const el={className:cls||'',children:[],parentNode:null,style:{},offsetHeight:56,_attrs:{},
    classList:{_s:new Set((cls||'').split(' ').filter(Boolean)),
      add(c){this._s.add(c);},remove(c){this._s.delete(c);},contains(c){return this._s.has(c);}},
    setAttribute(k,v){this._attrs[k]=v;},
    getClientRects(){return [{}];},
    getBoundingClientRect(){return {top:999,left:0,width:300};},
    insertBefore(node,ref){const i=this.children.indexOf(ref);node.parentNode=this;
      if(i<0)this.children.push(node);else this.children.splice(i,0,node);return node;},
    appendChild(node){node.parentNode=this;this.children.push(node);return node;},
    removeChild(node){const i=this.children.indexOf(node);if(i>=0)this.children.splice(i,1);node.parentNode=null;return node;},
    contains(node){let n=node;while(n){if(n===this)return true;n=n.parentNode;}return false;}};
  return el;
}
const panel=makeEl('panel'), navA=makeEl('secnav'), navB=makeEl('secnav');
panel.appendChild(navA); panel.appendChild(navB);
const win={addEventListener(){},requestAnimationFrame(f){f();},
  getComputedStyle(){return {getPropertyValue(){return '0';},marginTop:'10px',marginBottom:'16px'};}};
const doc={documentElement:makeEl('html'),
  querySelectorAll:()=>[navA],
  createElement:()=>makeEl('')};
const ctx=vm.createContext({window:win,document:doc,console});
vm.runInContext(p03,ctx);
const spacers=()=>panel.children.filter(c=>c.className==='secnav-pin-spacer');
assert.equal(spacers().length,1,'init 一个 spacer');
win.__pinSecnav(navA);
assert.equal(spacers().length,1,'O275 重复 pin 不叠加 spacer');
win.__pinSecnav(navA); win.__pinSecnav(navB);
assert.equal(spacers().length,2,'新 nav 各一个 spacer');
// 模拟 pinned 残留后注销
navA.classList.add('pinned'); navA.style.left='10px'; navA.style.width='300px';
spacers()[0].style.height='82px';
win.__unpinSecnav(panel);
assert.equal(spacers().length,0,'O276 注销移除全部 spacer');
assert.ok(!navA.classList.contains('pinned'),'O276 pinned 类已清');
assert.equal(navA.style.left,'','O276 left 已清');
assert.equal(navA.style.width,'','O276 width 已清');
win.__unpinSecnav(panel);
assert.equal(spacers().length,0,'重复注销幂等');
// 注销后重水合：干净重建，不叠加
win.__pinSecnav(navA);
assert.equal(spacers().length,1,'注销后重 pin 只建一个 spacer');
win.__pinSecnav(navA);
assert.equal(spacers().length,1,'重 pin 后再重试仍一个');
console.log('secnav-pin runtime ok');
