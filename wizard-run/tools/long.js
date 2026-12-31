// Builds one long chamber: node tools/long.js <tiles> [seed] [most turns]. Prints it, and with --write puts it in levels.js as chamber 1. It makes no spikes: add those by hand afterwards.
// Long straights joined by side corridors. Every corridor comes as a pair, one lower and one upper, of equal length:
// either gets there with the same tiles and turns, but only one holds the gem. Everything else that branches off is a short dead end.
const fs = require('fs'), path = require('path'), { analyse } = require('./solver.js');
const N = +process.argv[2] || 150, W = 7, TURNS = +process.argv[4] || 7;
let seed = +process.argv[3] || 1; const R = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const ri = (a, b) => a + Math.floor(R() * (b - a + 1)), K = (x, y) => x + ',' + y, D = [[0, -1], [0, 1], [-1, 0], [1, 0]];
function make() {
  const c = new Map(), spots = [], n = TURNS >> 1, pairs = [], stubs = []; let x = 3, y = 0;
  const add = (a, b) => c.set(K(a, b), '.');
  for (let i = 0; i < n; i++) { const d = x < 3 ? 1 : x > 3 ? -1 : R() < .5 ? 1 : -1, room = d > 0 ? W - 1 - x : x; pairs.push({ d, l: ri(Math.min(room, 3), room), gap: ri(3, 5), high: R() < .5 }); x += d * pairs[i].l; }
  if (pairs.every(p => p.high === pairs[0].high)) return null;
  // Share the remaining tiles between the straights.
  const left = N - 1 - pairs.reduce((a, p) => a + p.l + p.gap, 0), w = Array.from({ length: n + 1 }, (_, i) => (i ? 1 : .6) * (.8 + R() * .4)), sum = w.reduce((a, b) => a + b), ups = w.map(v => Math.floor(v / sum * left)); ups[n] += left - ups.reduce((a, b) => a + b);
  x = 3; add(x, y);
  ups.forEach((u, i) => {
    for (let t = 1, next = ri(5, 9); t <= u; t++) { add(x, --y); if (t === next && u - t > 3) { stubs.push([x, y, x < 2 ? 1 : x > W - 3 ? -1 : R() < .5 ? 1 : -1, 0]); next += ri(6, 10); } }
    const p = pairs[i]; if (!p) return;
    for (let t = 0; t <= p.gap; t++) { add(x, y - t); add(x + p.d * p.l, y - t); }
    for (let t = 0; t <= p.l; t++) { add(x + p.d * t, y); add(x + p.d * t, y - p.gap); }
    c.set(K(x + p.d * (p.l >> 1), p.high ? y - p.gap : y), '*'); spots.push([x + p.d * (p.l >> 1) + 1, p.high ? y : y - p.gap]); // Chests can turn up in the corridor without the gem.
    stubs.push([x, y - p.gap, 0, -1], [x, y, -p.d, 0], [x + p.d * p.l, y, p.d, 0]);
    x += p.d * p.l; y -= p.gap;
  });
  let spurs = 0;
  for (const [a0, b0, dx, dy] of stubs) for (let i = 1, len = ri(1, 3); i <= len; i++) {
    const a = a0 + dx * i, b = b0 + dy * i;
    if (a < 0 || a >= W || c.has(K(a, b)) || D.filter(d => c.has(K(a + d[0], b + d[1]))).length !== 1) break;
    add(a, b); if (i === 1) spurs++;
  }
  const h = 2 - y, g = Array.from({ length: h }, (_, r) => Array.from({ length: W }, (_, a) => c.get(K(a, r + y - 1)) || ' '));
  g[h - 1][3] = 'S'; g[0][x] = 'E';
  return { map: g.map(r => r.join('')), loops: n, spurs, chests: spots.map(([a, b]) => [a, b - y + 1]) };
}
let L; while (!(L = make()));
// Shortest way through, then a full solve.
const m = L.map, h = m.length, dist = { [K(3, h - 1)]: 1 }, q = [[3, h - 1]]; let short = 0;
while (q.length && !short) { const [a, b] = q.shift(); for (const d of D) { const s = a + d[0], t = b + d[1], ch = (m[t] || '')[s]; if (!ch || ch === ' ' || ch === '#' || dist[K(s, t)]) continue; if (ch === 'E') { short = dist[K(a, b)]; break; } dist[K(s, t)] = dist[K(a, b)] + 1; q.push([s, t]); } }
const a = analyse(m, 3e5);
console.log(m.map(r => '|' + r + '|').join('\n') + `\nrows ${h}, shortest way ${short} tiles, forks that rejoin ${L.loops}, dead ends ${L.spurs}, states ${a.states}, all gems ${a.sol ? 'yes, ' + a.sol.length + ' moves' : 'NO'}`);
// Every way to the door, to be sure none of them has more turns than asked for.
const turns = []; (function walk(x, y, dir, t, seen) { for (const [i, d] of D.entries()) { const s = x + d[0], b = y + d[1], ch = (m[b] || '')[s], k = K(s, b); if (!ch || ch === ' ' || ch === '#' || seen.has(k)) continue; const u = t + (dir >= 0 && dir !== i); if (ch === 'E') { turns.push(u); continue; } walk(s, b, i, u, new Set(seen).add(k)); } })(3, h - 1, -1, 0, new Set([K(3, h - 1)]));
console.log(`ways to the door ${turns.length}, turns ${Math.min(...turns)} to ${Math.max(...turns)}`);
if (Math.min(...turns) > TURNS || short !== N || !a.sol || a.sol.length !== N) { console.error('rejected'); process.exit(1); }
// Wall in every path: one column wider each side, one row below the start, and a wall in every gap that touches floor.
const wide = [...m.map(r => ' ' + r + ' '), ' '.repeat(W + 2)], floor = (x, y) => !' #'.includes((wide[y] || '')[x] || ' ');
const walled = wide.map((r, y) => [...r].map((c, x) => c !== ' ' ? c : [-1, 0, 1].some(a => [-1, 0, 1].some(b => floor(x + a, y + b))) ? '#' : ' ').join(''));
if (process.argv.includes('--write')) {
  const f = path.join(__dirname, '../levels.js'), all = require(f); all[0] = { name: 'First Cavern', tiles: N, chests: L.chests, map: walled };
  fs.writeFileSync(f, '// Chamber 1 comes from tools/long.js, with its spikes added by hand, and chambers 2 to 6 are made by hand; the rest come from tools/generate.js, which overwrites this file.\n// tiles = how many tiles it takes to cross. parts = pieces of a level, bottom one first, each mirrored at random on every run.\n// Run "node tools/check.js" after editing.\nvar LEVELS = ' + JSON.stringify(all, null, 2) + ';\nif (typeof module === "object") module.exports = LEVELS;\n');
}
