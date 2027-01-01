// Checks a level made of parts. The parts only join at the middle column and the floor falls behind the wizard, so each part stands alone:
// if it can be finished whatever the slimes, skeletons and furnaces happen to be doing when he arrives, then so can every mix of mirrored parts.
const { WR } = require('../core.js'), DIR = Object.keys(WR.DIRS), BEATS = 16; // Every slime's round trip, and the round of everything else that keeps time, divides 16 beats.
const isolate = (part, last) => {
  const rows = part.map(r => r.replace('c', '.'));
  if (!rows.some(r => r.includes('S'))) rows[rows.length - 1] = rows[rows.length - 1].replace(/[.|]/, 'S');
  return last ? rows : ['#####E#####', ...rows];
};
// Every way through one part. He can turn on any tile, and only waits where a wall ahead has stopped him. In the game he can also stop by swiping at a wall, which only makes it easier.
// He has to leave each part cured, because the next one may hold no antidote.
// needKey: only count the ways that bring a key out. open: for wide rooms, where there are too many ways to try them all. It only looks for ways that
// never go back down, so the floor below him no longer matters. What it finds is a real way through; it may miss a few coins.
function solve(part, last, beats = 0, keys = 0, needKey = false, open = false) {
  const dirs = open ? DIR.filter(d => d !== 'down') : DIR;
  let s = WR.parse(isolate(part, last)); s.keys = keys; for (let i = 0; i < beats; i++) s = WR.wait(s).s;
  const best = new Map(), q = [], wins = {};
  const push = (s, dir, from, act) => {
    if (s.dead) return;
    const stop = !WR.move(s, s.face || dir), k = [s.pos, stop, open ? s.t.slice(0, (Math.floor(s.pos / s.w) + 1) * s.w).join('') : s.t.join(''), s.mobs.map(m => m.i + '/' + m.d), s.spiders.map(m => m.c + '/' + m.key), s.snakes.map(m => [m.i, m.d, m.b].join('/')), s.heat, s.graves.length + s.jets.length + s.arms.length + s.spikes.length + s.shrooms.length ? s.beat % WR.ROUND + s.graves.map(m => m.gone ? 'x' : '').join() : '', s.poison, s.it.includes('k'), s.keys, s.gems].join('|'), old = best.get(k);
    if (old && old.s.coins >= s.coins) return;
    const n = { s, dir, stop, from, act }; best.set(k, n);
    if (s.won) { if (s.poison && !last) return; if (needKey && s.keys <= keys) return; const w = wins[s.gems]; if (!w || s.coins > w.s.coins) wins[s.gems] = n; } else q.push(n);
  };
  push(s, 'up', null, null);
  for (let i = 0; i < q.length; i++) { const n = q[i]; for (const d of dirs) { const m = WR.move(n.s, d); if (m) push(m.s, d, n, d); } if (n.stop && WR.live(n.s)) push(WR.wait(n.s).s, n.dir, n, 'wait'); }
  const out = g => { const w = wins[g]; if (!w) return null; const path = []; for (let n = w; n.from; n = n.from) path.unshift(n.act); return { path, coins: w.s.coins, keys: w.s.keys, beat: w.s.beat }; };
  return { ways: Object.keys(wins).map(Number), out, states: best.size };
}
// Ways through without ever going back down, leaving out slimes, snakes, spiders, skeletons, furnaces, tentacles, spikes, webs and poison. Cracked floor counts as closed.
function lanes(part, last) {
  let n = 0; (function go(s) { if (s.won) return n++; for (const d of ['up', 'left', 'right']) { const m = WR.move(s, d); if (m) go(m.s); } })({ ...WR.parse(isolate(part, last).map(r => r.replace(/[mnsKzjJwrRyYu+]/g, '.').replace(/[xfFtTqQ]/g, '#'))), keys: 1 }); return n;
}
function check(level) {
  let ok = true, all = 1; const P = level.parts;
  P.forEach((p, n) => {
    const last = n === P.length - 1, txt = p.join(''), gems = txt.split('*').length - 1, gate = txt.includes('G'), bad = [], coins = [];
    p.forEach((r, y) => { if (r.length !== 11) bad.push(`row ${y} is not 11 wide`); (r.replace(/[#G]/g, ' ').match(/\S*[mn]\S*/g) || []).forEach(c => { if (c.length < 2 || BEATS % (2 * (c.length - 1))) bad.push(`slime row ${y} is out of step`); }); });
    // Nothing may react to him while he is still in the part below, or the parts could not be checked one by one.
    p.forEach((r, y) => { const up = p.length - 1 - y; if ('sKz'.includes(r[5]) && up <= WR.REACH) bad.push(`spider in row ${y} is too low`); });
    p.forEach((r, y) => [...r].forEach((c, x) => { if ('fFtT'.includes(c) && [p[y][x - 1], p[y][x + 1], (p[y - 1] || '')[x], (p[y + 1] || '')[x]].filter(o => o && !'#fFtT '.includes(o)).length !== 1) bad.push(`furnace or tentacle in row ${y} must have one open side`); }));
    p.forEach((r, y) => { if (/q/i.test(r) && (y < 1 || y > p.length - 2)) bad.push(`toadstool in row ${y} reaches another part`); });
    { const s = WR.parse(isolate(p, last)); let q = s; for (let b = 0; b < BEATS; b++) q = WR.wait(q).s; if (JSON.stringify(q.snakes) !== JSON.stringify(s.snakes)) bad.push('a snake is out of step'); }
    if (n && !/^([# ])\1{4}[.|]\1{5}$/.test(p[p.length - 1])) bad.push('does not join below');
    for (let b = 0; b < BEATS; b++) for (const keys of gate ? [0, 1] : [0]) {
      const a = solve(p, last, b, keys, false, level.open);
      if (!a.ways.length) bad.push(`no way through at beat ${b}`); else if ((!gate || keys) && !a.out(gems)) bad.push(`gem out of reach at beat ${b}`);
      if (a.ways.length) coins.push(Math.max(...a.ways.map(g => a.out(g).coins)));
    }
    if (/[kK]/.test(txt) && !solve(p, last, 0, 0, true, level.open).ways.length) bad.push('key out of reach');
    const w = level.open ? 0 : lanes(p, last); all *= w; if (bad.length) ok = false;
    console.log(bad.length ? 'BAD' : 'ok ', `  part ${n + 1}: ${level.open ? 'open room' : w + ' lane route(s)'}, up to ${Math.min(...coins)}-${Math.max(...coins)} coins${bad.length ? ', ' + bad.join(', ') : ''}`);
  });
  console.log(ok ? 'ok ' : 'BAD', ` ${level.name}: ${P.flat().length} rows, ${level.open ? 'many' : all} ways to the door in each of ${2 ** P.length} mirrored layouts`);
  return ok;
}
// A full run with every gem, as a list of directions and waits. Mirror a direction yourself where a part is mirrored.
function run(level) {
  let beats = 0, keys = 0, coins = 0; const parts = level.parts.map((p, n) => {
    const gems = p.join('').split('*').length - 1, k = /[kK]/.test(p.join(''));
    const a = solve(p, n === level.parts.length - 1, beats, keys, k, level.open).out(gems); // The key is a must.
    beats = a.beat; coins += a.coins; keys = k ? 1 : a.keys; return a.path;
  }); return { parts, coins, beats };
}
module.exports = { check, run, solve };
