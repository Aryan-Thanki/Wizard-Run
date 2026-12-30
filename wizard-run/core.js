// Wizard Run rules. No graphics here: the game and the level solver share this file.
// Map characters:
//   (space) void   . stone (falls once you leave)   = sturdy (survives one crossing)
//   # wall         i ice (slides you on)            G gate (uses a key)
//   p plate (raises every b)   b sunken bridge      a warp pad (pair)
//   W wand chest   O outfit chest   M shop stall (home base only)
//   m n slime (hops right / left along its row, one tile per beat, and turns at walls and gaps)
//   o coin   c spot where a found chest can turn up (levels made of parts)
//   * gem   k key   C found chest (put in by the game)   S start   E exit portal
(function (root) {
  const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

  // need: tiles the wizard must stand on (the start counts) before the exit opens.
  function parse(rows, safe, need = 0) {
    const w = Math.max(...rows.map(r => r.length)), h = rows.length;
    const s = { w, h, t: [], it: [], pos: 0, keys: 0, gems: 0, won: false, safe: !!safe, feather: 0, need, crossed: 1, coins: 0, mobs: [] };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const c = rows[y][x] || ' ', i = y * w + x;
      s.it[i] = '*kCo'.includes(c) ? c : '';
      s.t[i] = 'S*kComn'.includes(c) ? '.' : c;
      if (c === 'm' || c === 'n') s.mobs.push({ i, d: c === 'm' ? 1 : -1 });
      if (c === 'S') s.pos = i;
    }
    return s;
  }
  const clone = s => ({ ...s, t: s.t.slice(), it: s.it.slice(), mobs: s.mobs.map(m => ({ ...m })) });

  // The rows of a level. One made of parts (bottom part first) has each part mirrored or not, as rnd decides, so no two runs are alike.
  // Parts join on the middle column only, so each can be checked on its own. Also returns the chest spots, lowest first.
  function layout(l, rnd = () => 1) {
    if (!l.parts) return { map: l.map, chests: l.chests || [] };
    const swap = { m: 'n', n: 'm' }, map = l.parts.map(p => rnd() < .5 ? p.map(r => [...r].reverse().map(c => swap[c] || c).join('')) : p).reverse().flat(), chests = [];
    for (let y = map.length; y--;) { const x = map[y].indexOf('c'); if (x >= 0) { chests.push([x, y]); map[y] = map[y].replace('c', '.'); } }
    return { map, chests };
  }

  function at(s, i, d, n = 1) {
    const x = i % s.w + d[0] * n, y = Math.floor(i / s.w) + d[1] * n;
    return x < 0 || y < 0 || x >= s.w || y >= s.h ? -1 : y * s.w + x;
  }
  function canEnter(s, i) {
    if (i < 0) return false;
    const c = s.t[i];
    return c === 'G' ? s.keys > 0 : c === 'E' ? s.crossed >= s.need : !' #bWOM'.includes(c);
  }
  function leave(s, i, ev) {
    if (s.safe) return;
    if (s.feather > 0) { s.feather--; ev.push({ k: 'float', i }); return; }
    if (s.t[i] === '=') { s.t[i] = '.'; ev.push({ k: 'crack', i }); }
    else { s.t[i] = ' '; ev.push({ k: 'fall', i }); }
  }
  // One beat for every slime, at the same moment as the wizard goes from tile a to tile b (the same tile if he waits).
  function beat(s, a, b, ev, how) {
    if (!s.mobs.length) return;
    const row = i => Math.floor(i / s.w), ok = (m, d) => { const n = m.i + d; return row(n) === row(m.i) && '.=ip'.includes(s.t[n]); };
    const from = s.mobs.map(m => m.i);
    for (const m of s.mobs) {
      if (m.i === b && m.i + m.d === a) { s.dead = true; continue; } // They ran into each other.
      if (!ok(m, m.d)) m.d = -m.d;
      if (m.i === b && m.i + m.d === a) { s.dead = true; continue; }
      if (ok(m, m.d)) m.i += m.d;
      if (m.i === b) s.dead = true;
    }
    ev.push({ k: 'mobs', i: b, how, from, to: s.mobs.map(m => m.i) });
  }
  // Travel from the current tile to n, then resolve whatever is there.
  function go(s, n, d, ev, how) {
    for (;;) {
      leave(s, s.pos, ev);
      beat(s, s.pos, n, ev, how);
      s.pos = n; if (s.t[n] !== 'E') s.crossed++; ev.push({ k: how, i: n });
      if (s.dead) { ev.push({ k: 'hit', i: n }); return; }
      if (s.t[n] === 'G') { s.keys--; s.t[n] = '.'; ev.push({ k: 'gate', i: n }); }
      if (s.it[n] === '*') { s.gems++; s.it[n] = ''; ev.push({ k: 'gem', i: n }); }
      if (s.it[n] === 'o') { s.coins++; s.it[n] = ''; ev.push({ k: 'coin', i: n }); }
      if (s.it[n] === 'k') { s.keys++; s.it[n] = ''; ev.push({ k: 'key', i: n }); }
      if (s.it[n] === 'C') { s.it[n] = ''; ev.push({ k: 'chest', i: n }); }
      if (s.t[n] === 'p') {
        s.t[n] = '.';
        const up = [];
        s.t.forEach((c, i) => { if (c === 'b') { s.t[i] = '.'; up.push(i); } });
        ev.push({ k: 'plate', i: n, up });
      }
      if (s.t[n] === 'a') {
        const o = s.t.findIndex((c, i) => c === 'a' && i !== n);
        s.t[n] = '.';
        if (o >= 0) { s.t[o] = '.'; leave(s, n, ev); s.pos = o; s.crossed++; ev.push({ k: 'warp', i: o }); }
      }
      if (s.t[n] === 'E') { s.won = true; ev.push({ k: 'exit', i: n }); return; }
      const next = at(s, s.pos, d);
      if (s.t[s.pos] === 'i' && canEnter(s, next)) { n = next; how = 'slide'; continue; }
      return;
    }
  }
  // Returns { s, ev } or null when the move is blocked. Never changes its input.
  function move(s0, dir) {
    const d = DIRS[dir], n = at(s0, s0.pos, d);
    if (!canEnter(s0, n)) return null;
    const s = clone(s0), ev = [];
    go(s, n, d, ev, 'step');
    return { s, ev };
  }
  // He stands still for a beat while the slimes go on.
  function wait(s0) {
    const s = clone(s0), ev = [];
    beat(s, s.pos, s.pos, ev, 'wait'); if (s.dead) ev.push({ k: 'hit', i: s.pos });
    return { s, ev };
  }
  function blink(s0, dir) {
    const d = DIRS[dir], n = at(s0, s0.pos, d, 2);
    if (!canEnter(s0, n)) return null;
    const s = clone(s0), ev = [];
    go(s, n, d, ev, 'blink');
    return { s, ev };
  }
  function conjure(s0, dir) {
    const n = at(s0, s0.pos, DIRS[dir]);
    if (n < 0 || !' b#'.includes(s0.t[n])) return null;
    const s = clone(s0);
    s.t[n] = '.';
    return { s, ev: [{ k: 'conjure', i: n }] };
  }
  const moves = s => Object.keys(DIRS).filter(d => canEnter(s, at(s, s.pos, DIRS[d])));

  root.WR = { DIRS, parse, clone, at, canEnter, layout, move, wait, blink, conjure, moves };
})(typeof module === 'object' ? module.exports : window);
