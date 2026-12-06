// R2-O261/O262 runtime: execute real part-14 IIFE against fake DOM.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const root = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');
const src = read('assets/js/parts/part-14.js');
const arch = read('data/extras/archive.html');
assert.ok(arch.includes('id="dj-open"') && arch.includes('打开这一期'));

function sel() {
  return { value:'', options:[], _h:{},
    set innerHTML(v){ if(v===''){this.options=[];this.value='';} },
    appendChild(o){ this.options.push(o); if(!this.value) this.value=o.value; },
    addEventListener(t,f){ this._h[t]=f; },
    fire(t){ this._h[t] && this._h[t](); } };
}
const y=sel(), m=sel(), d=sel();
const cur={textContent:''}, note={hidden:true};
const openBtn={_h:{},addEventListener(t,f){this._h[t]=f;},click(){this._h.click();}};
const dates=['2026-11-01','2026-11-02','2026-12-05','2026-12-06'];
let clicked=[];
const items=dates.map(ds=>({getAttribute:()=>ds,click(){clicked.push(ds);}}));
const byId={'dj-year':y,'dj-month':m,'dj-day':d,'date-jump-cur':cur,'date-jump-note':note,'dj-open':openBtn};
globalThis.document={
  getElementById:id=>byId[id]||null,
  createElement:()=>({value:'',textContent:''}),
  querySelectorAll:s=>s.includes('arch-item')?items:[],
  querySelector:s=>{const mm=s.match(/data-open-date="([^"]+)"/);return mm?items[dates.indexOf(mm[1])]||null:null;},
};
eval(src);
// O262 init sync latest
assert.equal(cur.textContent,'2026年12月6日');
assert.deepEqual(clicked,[]);
// O261 month change: no navigation, text updates to first day
m.value='11'; m.fire('change');
assert.equal(cur.textContent,'2026年11月1日');
assert.deepEqual(clicked,[]);
// button opens preselected first day (same-value day scenario)
openBtn.click();
assert.deepEqual(clicked,['2026-11-01']);
// day change opens directly
d.value='2'; d.fire('change');
assert.equal(cur.textContent,'2026年11月2日');
assert.deepEqual(clicked,['2026-11-01','2026-11-02']);
// year change no navigation
y.fire('change');
assert.deepEqual(clicked,['2026-11-01','2026-11-02']);
console.log('archive datejump runtime ok');
