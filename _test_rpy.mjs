import fs from 'fs';

const ws = 'C:\\Users\\a3436\\Downloads\\网页设计';
const html = fs.readFileSync(ws + '/rpy.html', 'utf8');
const code = /<script>([\s\S]*?)<\/script>/.exec(html)[1];

/* ---------- 最小 DOM 桩：够这个页面跑起来 ---------- */
function el() {
  return {
    value: '', innerHTML: '', textContent: '', hidden: false,
    selectionStart: 0, selectionEnd: 0, scrollTop: 0, scrollLeft: 0, clientHeight: 400,
    addEventListener() {}, setAttribute() {}, getAttribute() { return null; },
    classList: { add() {}, remove() {}, contains() { return false; } },
    focus() {}, setSelectionRange() {}, click() {}, select() {},
    querySelectorAll() { return []; }, closest() { return null; },
    appendChild() {}, remove() {}
  };
}
const nodes = Object.create(null);
const doc = {
  getElementById(id) { return (nodes[id] = nodes[id] || el()); },
  querySelectorAll() { const a = []; a.forEach = Array.prototype.forEach; return a; },
  addEventListener() {},
  createElement() { return el(); },
  body: el(),
  hidden: false
};
const win = {
  addEventListener() {},
  localStorage: {
    _d: {},
    getItem(k) { return this._d[k] == null ? null : this._d[k]; },
    setItem(k, v) { this._d[k] = String(v); }
  },
  requestAnimationFrame(fn) { fn(); },
  setTimeout(fn) { fn(); },
  URL: { createObjectURL() { return 'blob:'; }, revokeObjectURL() {} },
  confirm() { return false; },
  alert() {}
};

const fn = new Function('window', 'document', 'localStorage', 'requestAnimationFrame', 'setTimeout', 'URL', 'confirm', 'FileReader', 'Blob', code);
fn(win, doc, win.localStorage, win.requestAnimationFrame, win.setTimeout, win.URL, win.confirm, function () {}, function () {});

const R = win.__rpy;
if (!R) throw new Error('__rpy 钩子没挂上');

const DEMO = (() => {
  const m = /var DEMO = \[([\s\S]*?)\]\.join\('\\n'\)/.exec(code);
  return m ? m[1] : null;
})();

/* ---------- 1) 用 DEMO 反解出示例文本 ---------- */
const demoMatch = /var DEMO = \[([\s\S]*?)\]\.join\('\\n'\);/.exec(code);
const demoText = demoMatch
  ? eval('[' + demoMatch[1] + "].join('\\n')")
  : '';
console.log('示例长度:', demoText.length, '字符');

/* ---------- 2) analyze ---------- */
const a = R.analyze(demoText);
console.log('\n=== 示例的检查结果 ===');
a.problems.forEach(p => console.log(`  [${p.level}] 行 ${p.line}: ${p.msg}`));
console.log('  label 数:', a.labels);

/* ---------- 3) 故意造错 ---------- */
const bad = [
  'label start:',
  '    jump nowhere',            // 目标不存在
  '    n "引号没闭合',           // 引号
  '\tshow bg room',              // Tab
  '   bad indent 3',             // 缩进 3
  'menu:',                       // menu 后没有缩进块
  'label start:'                 // label 重名
].join('\n');
const b = R.analyze(bad);
console.log('\n=== 故意造错 ===');
b.problems.forEach(p => console.log(`  [${p.level}] 行 ${p.line}: ${p.msg}`));

/* ---------- 4) outline ---------- */
console.log('\n=== 大纲 ===');
R.outline(demoText).forEach(o => console.log(`  ${o.line}\t${o.kind}\t${o.name}  depth=${o.depth}`));

/* ---------- 5) 高亮 ---------- */
const hl = R.highlightAll([
  'label start:',
  '    scene bg room with dissolve',
  '    n "你好{color=#f00}红色{/color}"  # 注释',
  '    $ x = 1',
  '    jump start'
].join('\n'));
console.log('\n=== 高亮产物（节选）===');
console.log(hl.split('\n').map(l => '  ' + l.slice(0, 120)).join('\n'));

/* ---------- 6) 转义安全 ---------- */
const xss = R.highlightAll('    n "<script>alert(1)</script>"');
console.log('\n注入测试（不应出现裸 <script>）:', /<script>/.test(xss) ? '✗ 有裸标签' : '✓ 已转义');

/* ---------- 7) 断言 ---------- */
const errs = a.problems.filter(p => p.level === 'err');
const hasQuoteErr = errs.some(p => /引号/.test(p.msg));
const bKinds = new Set(b.problems.map(p => p.msg.replace(/：.*/, '')));
console.log('\n=== 断言 ===');
console.log('  示例里检测到未闭合引号:', hasQuoteErr ? '✓' : '✗');
console.log('  造错用例覆盖: jump目标', /跳转目标不存在/.test(bad) || b.problems.some(p => /目标不存在/.test(p.msg)) ? '✓' : '✗',
  '| 引号', b.problems.some(p => /引号/.test(p.msg)) ? '✓' : '✗',
  '| Tab', b.problems.some(p => /Tab/.test(p.msg)) ? '✓' : '✗',
  '| 缩进', b.problems.some(p => /4 的倍数/.test(p.msg)) ? '✓' : '✗',
  '| menu', b.problems.some(p => /menu 后面/.test(p.msg)) ? '✓' : '✗',
  '| 重名', b.problems.some(p => /重名/.test(p.msg)) ? '✓' : '✗');
