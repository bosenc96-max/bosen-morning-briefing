// R2-O288/O289/O290/O291 运行态测试
import fs from 'node:fs'; import assert from 'node:assert'; import vm from 'node:vm';
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const pages = ['buffett.html', 'nvidia.html', 'tutorial-antigravity.html'];
for (const f of pages) {
  const s = read(f);
  assert.ok(s.includes("if (!e || e.key === null || e.key === 'briefing-theme')"), f + ' O288 clear 判据');
  assert.ok(s.includes('R2-O289/O290'), f + ' Escape 落地');
  assert.ok(s.includes('drawer.contains(document.activeElement)'), f + ' O224 焦点契约');
  assert.ok(s.includes('if (inside) { ev.preventDefault(); tocBtn.focus(); }'), f + ' 焦点内才归还');
}
const anime = read('anime-archive.html');
assert.ok(anime.includes('R2-O288: clear()'), 'anime O288');
assert.ok(anime.includes("if (!e || e.key === null || e.key === 'briefing-theme') syncThemeButton()"), 'anime 按钮同步 clear');
assert.ok(anime.includes('els.tocDrawer.contains(document.activeElement)'), 'anime Escape 对齐契约');
assert.ok(!anime.includes("els.tocBtn.focus();\n    }\n  });"), 'anime 无条件 focus 已删');

// 真实执行 anime 首屏主题脚本：手动切换后 clear() 应回落系统
const head = anime.match(/<script>([\s\S]*?)<\/script>/)[1];
let store = {};
const listeners = {};
const classes = new Set();
const win = {
  matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {} }),
  addEventListener: (t, fn) => { (listeners[t] ||= []).push(fn); },
};
const doc = { documentElement: { classList: {
  add: c => classes.add(c), remove: (...cs) => cs.forEach(c => classes.delete(c)),
  contains: c => classes.has(c) } } };
const ctx = vm.createContext({ window: win, document: doc, console,
  localStorage: { getItem: k => (k in store ? store[k] : null) } });
vm.runInContext(head, ctx);
assert.ok(classes.has('light'), '系统浅色初始');
win.rememberManualTheme('dark'); // 写入失败场景：store 仍空
listeners.storage.forEach(fn => fn({ key: 'other', newValue: 'x' }));
win.syncStandaloneTheme();
assert.ok(classes.has('dark'), '无关 key 不动手动主题');
store = {}; // clear()
listeners.storage.forEach(fn => fn({ key: null, newValue: null }));
assert.ok(classes.has('light') && !classes.has('dark'), 'O288 clear 后清内存手动回落系统');
// 外部 setItem 仍胜出
win.rememberManualTheme('dark');
store = { 'briefing-theme': 'light' };
listeners.storage.forEach(fn => fn({ key: 'briefing-theme', newValue: 'light' }));
assert.ok(classes.has('light'), '外部变更胜出');
console.log('standalone-theme-toc runtime ok');
