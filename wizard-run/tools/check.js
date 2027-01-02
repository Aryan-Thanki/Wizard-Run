// Proves that every level can be finished with all gems and no relic.
const { WR } = require('../core.js'), flat = m => m.map(r => r.replace(/[yY]/g, '.'));
const { analyse } = require('./solver.js'), lanes = require('./lanes.js'); let bad = 0;
const LEVELS = require('../levels.js'), only = process.argv.slice(2).map(Number), skip = n => only.length > 0 && !only.includes(n + 1); // Give chamber numbers to check just those.
LEVELS.forEach((l, i) => {
  if (skip(i)) return;
  if (l.parts) { console.log(String(i + 1).padStart(2), 'in parts:'); if (!lanes.check(l)) bad++; return; }
  // Spikes only cost time if he can stop on every tile next to them, which takes a wall or gap to swipe at. Then the rest is solved as if they were plain floor.
  const s = WR.parse(l.map), D = Object.values(WR.DIRS), near = i => D.map(d => WR.at(s, i, d)), shut = i => i < 0 || ' #'.includes(s.t[i]);
  for (const m of s.spikes) for (const n of near(m.i)) if (!shut(n) && (s.spikes.some(o => o.i === n) || !near(n).some(shut))) { bad++; console.log('BAD', `nowhere to wait for the spikes at ${m.i % s.w},${Math.floor(m.i / s.w)}`); }
  const a = analyse(flat(l.map), 1e6, l.need); if (!a.sol) bad++; console.log(String(i + 1).padStart(2), a.sol ? 'ok ' : 'BAD', l.name.padEnd(18), a.sol ? `${a.sol.length} moves, ${a.paths} perfect route(s): ${a.sol.map(d => d[0]).join('')}` : '');
});
// Every spot where a chest can turn up must be floor on a way to the door.
LEVELS.forEach((l, n) => !skip(n) && !l.parts && (l.chests || []).forEach(([x, y]) => {
  const rows = flat(l.map).map((r, j) => [...r].map((c, i) => i === x && j === y ? '*' : c === '*' ? '.' : c).join('')), ok = l.map[y][x] === '.' && analyse(rows, 1e6, l.need).sol; if (!ok) bad++;
  console.log(ok ? 'ok ' : 'BAD', `chest spot ${x},${y} in chamber ${n + 1}`);
}));
// In a level made of parts the spots are marked c: moving the gem there must leave it within reach.
LEVELS.forEach((l, n) => !skip(n) && l.parts && l.parts.forEach((p, k) => {
  if (!p.join('').includes('c')) return;
  const q = p.map(r => r.replace('*', '.').replace('c', '*')); let ok = true; for (let b = 0; b < 16; b++) ok = ok && !!lanes.solve(q, k === l.parts.length - 1, b, 0, false, l.open).out(1); if (!ok) bad++;
  console.log(ok ? 'ok ' : 'BAD', `chest spot in part ${k + 1} of chamber ${n + 1}`);
}));
process.exit(bad ? 1 : 0);
