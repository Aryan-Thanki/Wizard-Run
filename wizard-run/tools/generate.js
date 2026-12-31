// Builds levels.js, one worker process per level (about 40 s in all): samples random layouts, keeps the ones the solver rates closest to a target difficulty.
const fs = require('fs'), path = require('path');
const { analyse } = require('./solver.js');
const ONE = process.argv[2]; let seed = 7 + 1000 * (+ONE || 0); const R = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const ri = n => Math.floor(R() * n), D = [[0, -1], [0, 1], [-1, 0], [1, 0]];
// name, width, length, path length, features, target = -log2(chance of a perfect run by random moves)
const SPEC = [
  ['First Cavern', 5, 7, 11, '', 4],
  ['The long way', 5, 9, 17, '', 7],
  ['Locked in', 5, 9, 19, 'k', 9],
  ['Twice trodden', 5, 10, 22, '=', 10],
  ['Black ice', 6, 10, 22, 'i', 10],
  ['Sunken bridge', 6, 11, 25, 'p', 12],
  ['Warden\'s vault', 6, 12, 28, 'k=', 14],
  ['Two places', 6, 12, 28, 'a', 14],
  ['Cold storage', 7, 12, 30, 'ik', 15],
  ['Broken causeway', 7, 13, 33, 'p=', 17],
  ['The undercroft', 7, 14, 36, 'akp', 19],
  ['Last light', 7, 15, 40, 'k=ip', 22],
];
function sample([, w, h, len, f]) {
  const g = Array.from({ length: h }, () => Array(w).fill(' '));
  let x = 1 + ri(w - 2), y = h - 1; const p = [[x, y]], cnt = {}; cnt[[x, y]] = 1;
  const warpAt = f.includes('a') ? 6 + ri(len - 14) : -1; let warp = null;
  for (let n = 1; n < 200; n++) {
    if (n === warpAt) {
      const nx = ri(w), ny = 1 + ri(h - 2); if (cnt[[nx, ny]]) return null;
      warp = [p.length - 1, p.length]; x = nx; y = ny; cnt[[x, y]] = 1; p.push([x, y]); continue;
    }
    const o = D.map(d => [x + d[0], y + d[1], d]).filter(([a, b]) => a >= 0 && a < w && b >= 0 && b < h - 1 && (b > 0 || p.length >= len - 2) &&
      (!cnt[[a, b]] || (f.includes('=') && cnt[[a, b]] === 1 && p.length > 4 && !(p[p.length - 2][0] === a && p[p.length - 2][1] === b) && R() < .5)));
    if (!o.length) return null;
    [x, y] = o[ri(o.length)]; cnt[[x, y]] = (cnt[[x, y]] || 0) + 1; p.push([x, y]);
    if (y === 0) break;
  }
  if (y !== 0 || p.length < len - 2 || p.length > len + 6) return null;
  const put = (i, c) => { const [a, b] = p[i]; if (g[b][a] !== '.') return false; g[b][a] = c; return true; };
  p.forEach(([a, b]) => g[b][a] = cnt[[a, b]] > 1 ? '=' : '.');
  if (f.includes('=') && !p.some(q => cnt[q] > 1)) return null;
  g[p[0][1]][p[0][0]] = 'S'; g[y][x] = 'E';
  const L = p.length;
  if (warp && !(put(warp[0], 'a') && put(warp[1], 'a'))) return null;
  if (f.includes('k') && !(put(3 + ri(L >> 1), 'k') && put(L - 2 - ri(3), 'G'))) return null;
  if (f.includes('p')) { if (!put(3 + ri(L >> 1), 'p')) return null; const q = L - 3 - ri(L >> 2); if (!put(q, 'b')) return null; put(q + 1, 'b'); }
  if (f.includes('i')) { let c = 0; for (let i = 2; i < L - 2; i++) { const s = p[i][0] - p[i - 1][0] === p[i + 1][0] - p[i][0] && p[i][1] - p[i - 1][1] === p[i + 1][1] - p[i][1]; if (s && R() < .6 && put(i, 'i')) c++; } if (c < 3) return null; }
  for (let i = 0, tries = 0; i < 3 && tries++ < 40;) if (put(2 + Math.floor((i + R()) * (L - 4) / 3), '*')) i++;
  const dec = h > 10 ? .08 + R() * .27 : .25 + R() * .4;
  for (let b = 1; b < h - 1; b++) for (let a = 0; a < w; a++) if (g[b][a] === ' ') g[b][a] = R() < dec ? (f.includes('i') && R() < .15 ? 'i' : '.') : R() < .45 ? '#' : ' ';
  return g.map(r => r.join(''));
}
const swap = (rows, a, b) => rows.map(r => r.split(a).join(b));
function build(sp) {
  const f = sp[4], t0 = Date.now(); let best = null, n = 0;
  while (Date.now() - t0 < (best ? 14000 : 35000)) {
    const rows = sample(sp); if (!rows || rows.join('').split('*').length !== 4) continue;
    const a = analyse(rows, 15000); n++;
    if (a.over || !a.sol) continue;
    const score = Math.abs(-Math.log2(a.all) - sp[5]) + Math.max(0, a.win * 8 - 1) + Math.log2(a.paths) * .3;
    if (best && score >= best.score) continue;
    // Every feature has to matter: take it away and a perfect run must be provably impossible.
    const need = (x, y) => { const q = analyse(swap(rows, x, y), 40000); return !q.over && !q.sol; };
    const g = f.includes('k') && analyse(swap(rows, 'G', '#'), 40000);
    if (g && (g.over || g.any)) continue;
    if (f.includes('p') && !need('p', '.')) continue;
    if (f.includes('=') && !need('=', '.')) continue;
    if (f.includes('a') && !need('a', '#')) continue;
    const w = rows[0].length;
    best = { score, rows: rows.map((r, y) => [...r].map((c, x) => a.seen.has(y * w + x) || c === '#' || c === 'b' ? c : ' ').join('')) };
  }
  if (!best) return { err: `no level for ${sp[0]} after ${n} tries` };
  const a = analyse(best.rows, 1e5);
  return { name: sp[0], map: best.rows, note: `tried ${n}, perfect ${a.sol.length} moves, ${a.paths} perfect routes, random win ${(a.win * 100).toFixed(2)}%` };
}
if (ONE !== undefined) process.stdout.write(JSON.stringify(build(SPEC[+ONE])));
else (async () => {
  const { execFile } = require('child_process'), res = [], q = SPEC.map((_, i) => i);
  const run = i => new Promise((ok, no) => execFile(process.execPath, [__filename, i], (e, o) => { if (e) return no(e); res[i] = JSON.parse(o); ok(); }));
  await Promise.all(Array.from({ length: Math.min(12, Math.max(2, require('os').cpus().length - 2)) }, async () => { while (q.length) await run(q.shift()); }));
  let bad = false;
  for (const r of res) { if (r.err) { bad = true; console.log(r.err); } else { console.log(`\n${r.name}: ${r.note}\n` + r.map.map(m => '|' + m + '|').join('\n')); delete r.note; } }
  if (bad) process.exit(1);
  fs.writeFileSync(path.join(__dirname, '../levels.js'), '// Made by tools/generate.js. Safe to edit by hand; run "node tools/check.js" afterwards.\nvar LEVELS = ' + JSON.stringify(res, null, 2) + ';\nif (typeof module === "object") module.exports = LEVELS;\n');
})();
