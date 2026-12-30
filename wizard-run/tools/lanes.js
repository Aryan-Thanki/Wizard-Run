// Checks a level made of parts. The parts only join at the middle column and the floor falls behind the wizard, so each part stands alone:
// if it can be finished whatever the slimes happen to be doing when he arrives, then so can every mix of mirrored parts.
const { WR } = require('../core.js'), DIR = Object.keys(WR.DIRS), BEATS = 16; // Every slime's round trip divides 16 beats.
const isolate = (part, last) => {
  const rows = part.map(r => r.replace('c', '.'));
  if (!rows.some(r => r.includes('S'))) rows[rows.length - 1] = rows[rows.length - 1].replace('.', 'S');
  return last ? rows : ['#####E#####', ...rows];
};
// Every way through one part. He can turn on any tile, and can only wait where a wall ahead has stopped him, as in the game.
function solve(part, last, beats = 0, keys = 0) {
  let s = WR.parse(isolate(part, last)); s.keys = keys; for (let i = 0; i < beats; i++) s = WR.wait(s).s;
  const best = new Map(), q = [], wins = {};
  const push = (s, dir, from, act) => {
    if (s.dead) return;
    const stop = !WR.move(s, dir), k = [s.pos, stop, s.t.join(''), s.mobs.map(m => m.i + '/' + m.d), s.keys, s.gems].join('|'), old = best.get(k);
    if (old && old.s.coins >= s.coins) return;
    const n = { s, dir, stop, from, act }; best.set(k, n);
    if (s.won) { const w = wins[s.gems]; if (!w || s.coins > w.s.coins) wins[s.gems] = n; } else q.push(n);
  };
  push(s, 'up', null, null);
  for (let i = 0; i < q.length; i++) { const n = q[i]; for (const d of DIR) { const m = WR.move(n.s, d); if (m) push(m.s, d, n, d); } if (n.stop && n.s.mobs.length) push(WR.wait(n.s).s, n.dir, n, 'wait'); }
  const out = g => { const w = wins[g]; if (!w) return null; const path = []; for (let n = w; n.from; n = n.from) path.unshift(n.act); return { path, coins: w.s.coins, keys: w.s.keys }; };
  return { ways: Object.keys(wins).map(Number), out, states: best.size };
}
// Ways through without ever going back down, leaving the slimes out.
function lanes(part, last) {
  let n = 0; (function go(s) { if (s.won) return n++; for (const d of ['up', 'left', 'right']) { const m = WR.move(s, d); if (m) go(m.s); } })({ ...WR.parse(isolate(part, last).map(r => r.replace(/[mn]/g, '.'))), keys: 1 }); return n;
}
function check(level) {
  let ok = true, all = 1; const P = level.parts;
  P.forEach((p, n) => {
    const last = n === P.length - 1, txt = p.join(''), gems = txt.split('*').length - 1, gate = txt.includes('G'), bad = [], coins = [];
    p.forEach((r, y) => { if (r.length !== 11) bad.push(`row ${y} is not 11 wide`); (r.replace(/[#G]/g, ' ').match(/\S*[mn]\S*/g) || []).forEach(c => { if (c.length < 2 || BEATS % (2 * (c.length - 1))) bad.push(`slime row ${y} is out of step`); }); });
    if (n && !(p[p.length - 1] === '#####.#####')) bad.push('does not join below');
    for (let b = 0; b < BEATS; b++) for (const keys of gate ? [0, 1] : [0]) {
      const a = solve(p, last, b, keys);
      if (!a.ways.length) bad.push(`no way through at beat ${b}`); else if ((!gate || keys) && !a.out(gems)) bad.push(`gem out of reach at beat ${b}`);
      if (a.ways.length) coins.push(Math.max(...a.ways.map(g => a.out(g).coins)));
    }
    const w = lanes(p, last); all *= w; if (bad.length) ok = false;
    console.log(bad.length ? 'BAD' : 'ok ', `  part ${n + 1}: ${w} lane route(s), up to ${Math.min(...coins)}-${Math.max(...coins)} coins${bad.length ? ', ' + bad.join(', ') : ''}`);
  });
  console.log(ok ? 'ok ' : 'BAD', ` ${level.name}: ${P.flat().length} rows, ${all} ways to the door in each of ${2 ** P.length} mirrored layouts`);
  return ok;
}
// A full run with every gem, as a list of directions and waits. Mirror a direction yourself where a part is mirrored.
function run(level) {
  let beats = 0, keys = 0, coins = 0; const parts = level.parts.map((p, n) => {
    const gems = p.join('').split('*').length - 1, k = p.join('').includes('k');
    const a = solve(k ? p.map(r => r.replace('k', '*')) : p, n === level.parts.length - 1, beats, keys).out(gems + k); // Treat the key as a must.
    beats += a.path.length; coins += a.coins; keys = k ? 1 : a.keys; return a.path;
  }); return { parts, coins, beats };
}
module.exports = { check, run, solve };
