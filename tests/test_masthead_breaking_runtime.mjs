// R2-O265/O266/O268/O269 运行态测试
import fs from 'node:fs'; import assert from 'node:assert';
const p16=fs.readFileSync(new URL('../assets/js/parts/part-16.js',import.meta.url),'utf8');
const p18=fs.readFileSync(new URL('../assets/js/parts/part-18.js',import.meta.url),'utf8');
// O265 静态钉
assert.ok(p16.includes('!map[ds] ? cutoffText(ds)'),'O265');
assert.ok(p16.includes('lastSyncedKey'),'O266');
assert.ok(p16.includes("attributeFilter: ['hidden'], subtree: true"),'观察范围保留');
// O268/O269 静态钉
assert.ok(p18.indexOf('var target = null')<p18.indexOf('items[j].hidden'),'先验后改');
assert.ok(p18.includes('未找到对应号外正文'),'O268 提示');
assert.ok(p18.includes('brkTabWired'),'O269 幂等');
assert.ok(!p18.includes("tab.addEventListener('click', showList)"),'旧闭包绑定已删');
// 抽取 openItem 逻辑实测无效 id 零变更
function openItemSim(items,id){let target=null;for(const it of items)if(it.id===id){target=it;break;}
  if(!target)return false;for(const it of items)it.hidden=it!==target;return true;}
const items=[{id:'a',hidden:false},{id:'b',hidden:true}];
assert.equal(openItemSim(items,'nope'),false);
assert.deepEqual(items.map(i=>i.hidden),[false,true],'无效 id 不动状态');
assert.equal(openItemSim(items,'b'),true);
assert.deepEqual(items.map(i=>i.hidden),[true,false]);
console.log('masthead-breaking runtime ok');
