// node tools/level_starts.js [--write]   (from ajedrez/, after tools/modelos.py)
// The starts of the level games (alarmas.js) must be level with best play too: drops the rows whose model line
// (modelos.js: eval at the start, at the end, for him) starts under -1.2 or ends at -1.5 or worse, and their model.
// (run it after tools/ataques.py too)
// The winning starts of ganar.js whose model line ends under +1.5 (a draw with best play) go too.
const fs = require('fs'), A = 'alarmas.js', M = 'modelos.js';
global.window = {};
require(process.cwd() + '/' + A); require(process.cwd() + '/' + M);
const key = f => f.split(' ').slice(0, 4).join(' '), D = window.MODEL;
const unfair = f => { const r = D[key(f)]; return !!r && (r[0] < -120 || r[1] <= -150); };
let src = fs.readFileSync(A, 'utf8'), gone = [];
for (const g of ['ALPOOL', 'BLPOOL']) {
  const all = window[g], keep = all.filter(r => !unfair(r[0]));
  all.filter(r => unfair(r[0])).forEach(r => { gone.push(key(r[0])); console.log(g, D[key(r[0])].slice(0, 2).map(x => (x / 100).toFixed(1)).join(' -> '), r[0]); });
  const re = new RegExp('(window\\.' + g + '=)\\[\\[.*?\\]\\];'), n = src.match(new RegExp(re, 'g'));
  if (!n || n.length !== 1) throw new Error(g + ' not found once');
  src = src.replace(re, (_, a) => a + JSON.stringify(keep) + ';');
  console.log(g, all.length, '->', keep.length, '| with a model:', keep.filter(r => D[key(r[0])]).length);
}
require(process.cwd() + '/ganar.js');
const W = window.WINLAD; let wg = 0;
for (const b in W) W[b] = W[b].filter(r => { const m = D[key(r[0])]; if (!m || m[1] >= 150) return true; wg++; gone.push(key(r[0])); console.log('WINLAD', b, m[0] / 100, '->', m[1] / 100, r[0]); return false; });
// The positions of ataques.js also start a game (Aguanta el ataque): the ones that are not level stay as exercises, r[15] = 1 = no game from here.
require(process.cwd() + '/ataques.js');
let q = 0;
for (const g in window.GAMB) if (/^atq_/.test(g)) window.GAMB[g].forEach(r => { r.length = 15; if (unfair(r[0])) { r.push(1); q++; console.log(g, r[8] / 100, D[key(r[0])].slice(0, 2).map(x => x / 100).join(' -> '), r[2]); } });
if (process.argv.includes('--write')) {
  { const t = fs.readFileSync('ataques.js', 'utf8'), h = 'Object.assign(window.GAMB=window.GAMB||{},'; fs.writeFileSync('ataques.js', t.slice(0, t.indexOf(h)) + h + JSON.stringify(window.GAMB) + ');\n'); }
  if (wg) { const g = fs.readFileSync('ganar.js', 'utf8'); fs.writeFileSync('ganar.js', g.slice(0, g.indexOf('window.WINLAD=')) + 'window.WINLAD=' + JSON.stringify(W) + ';\n'); }
  fs.writeFileSync(A, src);
  let m = fs.readFileSync(M, 'utf8'); gone.forEach(k => delete D[k]);
  fs.writeFileSync(M, m.slice(0, m.indexOf('window.MODEL=')) + 'window.MODEL=' + JSON.stringify(D) + ';\n');
}
