// Wizard Run rules. No graphics here: the game and the level solver share this file.
// Map characters:
//   (space) void   . stone (falls once you leave)   = sturdy (survives one crossing)
//   # wall         i ice (slides you on)            G gate (uses a key)
//   p plate (raises every b)   b sunken bridge      a warp pad (pair)
//   W wand chest   O outfit chest   M shop stall (home base only)
//   m n slime (hops right / left along its row, one tile per beat, and turns at walls and gaps)
//   w cobweb (holds him for three beats)   x cracked floor (a trap: drops the moment he steps on it, unless the feather wand holds it)
//   s spider on a thread (drops when he lines up with it, then climbs back)   K the same, carrying a key
//   z the same, but its bite poisons him instead of killing him
//   j J snake (sets off right / left, three tiles long, one tile per beat; follows corners round, and turns back at walls, gaps and doorways)
//   r R grave (a skeleton climbs out and sinks back on a steady beat; R is half a round behind r)
//   < > ^ v belt (carries him its way, as fast as ice, and turns him)   h hot iron (burns him if he stands on it for two beats)
//   f F furnace in a wall (breathes fire over three tiles on its open side on a steady beat; F is half a round behind f)
//   t T tentacle in a wall (reaches out one tile further each beat, up to three, then snaps back; T is half a round behind t)
//   y Y spikes in the floor (up and down on the same steady beat; Y is half a round behind y)
//   - | wooden bridge, running across or up (plain floor to the rules; the game draws x as a rotten plank in a water level)
//   u poison pool (poisons him: he has ten beats to drink an antidote)   + antidote (cures him)
//   q Q toadstool (can't be walked on; puffs poison over the eight tiles around it on the same steady beat; Q is half a round behind q)
//   _ flagstone (never falls, so he can go back over it)   D great gate (uses a key; no wand gets him past it)
//   Z zombie (shambles one tile every two beats to wherever it last saw him, then back to its place; never goes through a doorway)
//   N Death Knight (bars the way, and strikes on the third beat he stands beside it; only fire removes it)   ! attack wand (one cast of fire, for this run)
//   o coin   c spot where a found chest can turn up (levels made of parts)
//   * gem   k key   C found chest (put in by the game)   S start   E exit portal
(function (root) {
  const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

  const HOLD = 3;              // Beats a cobweb holds him.
  const REACH = 4, SPIN = 9;   // How far a spider sees along a lane, and its beats from noticing him until it is ready again.
  const down = c => c <= SPIN - 2 && c >= SPIN - 4; // When a spider is on the floor: two beats after noticing him, for three beats.

  const ROUND = 8;             // Beats in the round of a skeleton, furnace, tentacle or spikes: four at rest, one as a warning, three deadly.
  const FLAME = 3, SCORCH = 2; // Tiles a furnace reaches, and the beats he can stand on hot iron.
  const VENOM = 10;            // Beats from being poisoned until it kills him. More poison doesn't start the count again.
  const EYES = 5, SWING = 3;   // How far a zombie sees along a lane, and the beats beside a Death Knight until it strikes.
  const BELT = { '<': 'left', '>': 'right', '^': 'up', v: 'down' };
  const slid = 3;              // Tiles he slides over ice or a belt in the time of one beat.
  const stage = (s, m) => { const c = (s.beat + m.o) % ROUND; return c < 4 ? 0 : c === 4 ? 1 : 2; }; // 0 at rest, 1 warning (harmless), 2 deadly.
  const reach = (s, m) => Math.max(-1, (s.beat + m.o) % ROUND - 4); // Tiles a tentacle covers: -1 hidden, 0 only its tip shows (harmless), then 1, 2, 3.

  // need: tiles the wizard must stand on (the start counts) before the exit opens.
  function parse(rows, safe, need = 0) {
    const w = Math.max(...rows.map(r => r.length)), h = rows.length;
    const s = { w, h, t: [], it: [], pos: 0, keys: 0, gems: 0, won: false, safe: !!safe, feather: 0, need, crossed: 1, coins: 0, mobs: [], spiders: [], graves: [], jets: [], arms: [], spikes: [], shrooms: [], snakes: [], zombies: [], knights: [], fire: 0, poison: 0, beat: 0, heat: 0, face: null, hot: false };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const c = rows[y][x] || ' ', i = y * w + x;
      s.it[i] = '*kCo+!'.includes(c) ? c : '';
      s.t[i] = 'S*kCo+!mnsKzjJrRyYZN'.includes(c) ? '.' : c;
      if (c === 'm' || c === 'n') s.mobs.push({ i, d: c === 'm' ? 1 : -1 });
      if (c === 's' || c === 'K' || c === 'z') s.spiders.push({ i, c: 0, key: c === 'K', venom: c === 'z' });
      if (c === 'j' || c === 'J') s.snakes.push({ i, d: c === 'j' ? 1 : -1, b: [i, i] });
      if (c === 'r' || c === 'R') s.graves.push({ i, o: c === 'R' ? ROUND / 2 : 0 });
      if (c === 'f' || c === 'F') { s.jets.push({ i, o: c === 'F' ? ROUND / 2 : 0 }); s.t[i] = '#'; }
      if (c === 't' || c === 'T') { s.arms.push({ i, o: c === 'T' ? ROUND / 2 : 0 }); s.t[i] = '#'; }
      if (c === 'y' || c === 'Y') s.spikes.push({ i, o: c === 'Y' ? ROUND / 2 : 0 });
      if (c === 'q' || c === 'Q') { s.shrooms.push({ i, o: c === 'Q' ? ROUND / 2 : 0 }); s.t[i] = '#'; }
      if (c === 'Z') s.zombies.push({ i, to: -1, trail: [] }); // to: where it last saw him. trail: its way back.
      if (c === 'N') s.knights.push({ i, c: 0 });
      if (c === 'h') s.hot = true;
      if (c === 'S') s.pos = i;
    }
    // Whatever lies or stands beside a flagstone is on one too.
    for (let more = true; more;) { more = false; s.t.forEach((c, i) => { if (c === '.' && '*ko+!rRyYZN'.includes(rows[Math.floor(i / w)][i % w]) && Object.values(DIRS).some(d => s.t[at(s, i, d)] === '_')) { s.t[i] = '_'; more = true; } }); }
    for (const m of [...s.jets, ...s.arms]) { // Where each one blows or reaches: the side of its wall that is open.
      m.d = Object.values(DIRS).find(d => { const n = at(s, m.i, d); return n >= 0 && !' #'.includes(s.t[n]); }) || DIRS.down; m.r = [];
      for (let k = 1; k <= FLAME; k++) { const n = at(s, m.i, m.d, k); if (n < 0 || ' #GDE'.includes(s.t[n])) break; m.r.push(n); }
    }
    for (const m of s.shrooms) { // The open tiles its cloud covers.
      m.r = [];
      for (const dy of [-1, 0, 1]) for (const dx of [-1, 0, 1]) { const n = at(s, m.i, [dx, dy]); if (n >= 0 && n !== m.i && !' #GDE'.includes(s.t[n])) m.r.push(n); }
    }
    // A row with a single open tile is a doorway, and snakes stay on their side of it.
    s.door = rows.map(r => [...r].filter(c => !' #'.includes(c)).length < 2);
    for (const m of s.snakes) { m.run = []; for (let n = 0; n < 2 * ROUND; n++) { slither(s, m); m.run.push(m.i); } } // One full round, so its body lies behind it from the start. run: the tiles it visits.
    return s;
  }
  const clone = s => ({ ...s, t: s.t.slice(), it: s.it.slice(), mobs: s.mobs.map(m => ({ ...m })), spiders: s.spiders.map(m => ({ ...m })), graves: s.graves.map(m => ({ ...m })), arms: s.arms.map(m => ({ ...m })), shrooms: s.shrooms.map(m => ({ ...m })), snakes: s.snakes.map(m => ({ ...m })), zombies: s.zombies.map(m => ({ ...m })), knights: s.knights.map(m => ({ ...m })) });

  // The rows of a level. One made of parts (bottom part first) has each part mirrored or not, as rnd decides, so no two runs are alike.
  // Parts join on the middle column only, so each can be checked on its own. Also returns the chest spots, lowest first.
  function layout(l, rnd = () => 1) {
    if (!l.parts) return { map: l.map, chests: l.chests || [] };
    const swap = { m: 'n', n: 'm', j: 'J', J: 'j', '<': '>', '>': '<' }, map = l.parts.map(p => rnd() < .5 ? p.map(r => [...r].reverse().map(c => swap[c] || c).join('')) : p).reverse().flat(), chests = [];
    for (let y = map.length; y--;) { const x = map[y].indexOf('c'); if (x >= 0) { chests.push([x, y]); map[y] = map[y].replace('c', '.'); } }
    return { map, chests };
  }

  function at(s, i, d, n = 1) {
    const x = i % s.w + d[0] * n, y = Math.floor(i / s.w) + d[1] * n;
    return x < 0 || y < 0 || x >= s.w || y >= s.h ? -1 : y * s.w + x;
  }
  const barred = (s, i) => s.knights.some(m => m.i === i && !m.gone);
  function canEnter(s, i) {
    if (i < 0) return false;
    const c = s.t[i];
    if (barred(s, i)) return false;
    return c === 'G' || c === 'D' ? s.keys > 0 : c === 'E' ? s.crossed >= s.need : !' #bWOM'.includes(c);
  }
  function leave(s, i, ev) {
    if (s.safe || s.t[i] === '_') return;
    if (s.feather > 0) { s.feather--; ev.push({ k: 'float', i }); return; }
    if (s.t[i] === '=') { s.t[i] = '.'; ev.push({ k: 'crack', i }); }
    else { s.t[i] = ' '; ev.push({ k: 'fall', i }); }
  }
  // True while time matters even when he stands still.
  const live = s => s.mobs.length > 0 || s.snakes.length > 0 || s.zombies.length > 0 || s.knights.length > 0 || s.spiders.length > 0 || s.graves.length > 0 || s.jets.length > 0 || s.arms.length > 0 || s.spikes.length > 0 || s.shrooms.length > 0 || s.poison > 0 || s.hot;
  // One beat for everything that moves by itself.
  function beat(s, a, b, ev, how) { s.beat++; venom(s, b, ev); slimes(s, a, b, ev, how); snakes(s, a, b, ev); zombies(s, a, b, ev); knights(s, b, ev); spiders(s, b, ev); graves(s, b, ev); jets(s, b, ev); sea(s, b, ev); }
  // True while a furnace is breathing fire over tile b. One whose wall was turned into floor is out.
  const burning = (s, b) => s.jets.some(m => s.t[m.i] === '#' && stage(s, m) === 2 && m.r.includes(b));
  function jets(s, b, ev) {
    if (!s.jets.length) return;
    if (!s.dead && burning(s, b)) { s.dead = true; s.by = 'fire'; }
    ev.push({ k: 'jets', i: b, c: s.jets.map(m => stage(s, m)) });
  }
  // What a tentacle or the spikes would do to him on tile b, if anything.
  const caught = (s, b) => s.arms.some(m => !m.gone && s.t[m.i] === '#' && m.r.indexOf(b) >= 0 && m.r.indexOf(b) < reach(s, m)) ? 'tentacle' : s.spikes.some(m => m.i === b && stage(s, m) === 2) ? 'spikes' : null;
  function sea(s, b, ev) {
    const by = s.dead ? null : caught(s, b); if (by) { s.dead = true; s.by = by; }
    if (s.arms.length) ev.push({ k: 'arms', i: b, c: s.arms.map(m => reach(s, m)) });
    if (s.spikes.length) ev.push({ k: 'spikes', i: b, c: s.spikes.map(m => stage(s, m)) });
  }
  // The poison in him counts down on every beat, whether he moves or not.
  function venom(s, b, ev) {
    if (s.poison > 0) { ev.push({ k: 'venom', i: b, left: s.poison - 1 }); if (!--s.poison && !s.dead) { s.dead = true; s.by = 'poison'; } }
    if (!s.shrooms.length) return;
    ev.push({ k: 'puffs', i: b, c: s.shrooms.map(m => stage(s, m)) }); if (clouded(s, b)) sicken(s, b, ev);
  }
  // True while a toadstool's cloud hangs over tile b. One that was burned, or whose tile was turned into floor, is out.
  const clouded = (s, b) => s.shrooms.some(m => !m.gone && s.t[m.i] === '#' && stage(s, m) === 2 && m.r.includes(b));
  function sicken(s, b, ev) { if (!s.poison && !s.dead) { s.poison = VENOM; ev.push({ k: 'sick', i: b, left: VENOM }); } }
  // A skeleton keeps time whatever he does, and is gone once the floor over its grave has fallen.
  function graves(s, b, ev) {
    if (!s.graves.length) return;
    for (const m of s.graves) { if (s.t[m.i] === ' ') m.gone = true; if (!s.dead && !m.gone && m.i === b && stage(s, m) === 2) { s.dead = true; s.by = 'skeleton'; } }
    ev.push({ k: 'graves', i: b, c: s.graves.map(m => stage(s, m)) });
  }
  // Sliding is quicker than a beat, so between beats he can only run into what is already there.
  function bump(s, b, ev) {
    const hit = (list, by, on) => { if (!s.dead && list.some(m => !m.gone && m.i === b && on(m))) { s.dead = true; s.by = by; } };
    hit(s.mobs, 'slime', () => true); hit(s.zombies, 'zombie', () => true); hit(s.spiders, 'spider', m => !m.venom && down(m.c)); hit(s.graves, 'skeleton', m => stage(s, m) === 2);
    if (!s.dead && burning(s, b)) { s.dead = true; s.by = 'fire'; }
    const by = s.dead ? null : caught(s, b); if (by) { s.dead = true; s.by = by; }
    if (clouded(s, b) || s.spiders.some(m => m.venom && !m.gone && m.i === b && down(m.c))) sicken(s, b, ev);
    hit(s.snakes.flatMap(m => [m.i, ...m.b].map(i => ({ i, gone: m.gone }))), 'snake', () => true);
  }
  // In line with him along a lane, with no wall or gate in between.
  function sees(s, i, b, far = REACH) {
    const w = s.w, dx = b % w - i % w, dy = Math.floor(b / w) - Math.floor(i / w), n = Math.abs(dx + dy);
    if (dx && dy || n > far) return false;
    for (let k = 1; k < n; k++) if ('#GD'.includes(s.t[i + (Math.sign(dx) + Math.sign(dy) * w) * k])) return false;
    return true;
  }
  function lay(s, m, ev) { if (m.key) { m.key = false; if (s.t[m.i] !== ' ') { s.it[m.i] = 'k'; ev.push({ k: 'lay', i: m.i }); } } }
  function spiders(s, b, ev) {
    if (!s.spiders.length) return;
    for (const m of s.spiders) {
      if (m.gone) continue;
      if (m.c > 0) m.c--; else if (sees(s, m.i, b)) m.c = SPIN;
      if (m.c === SPIN - 2) lay(s, m, ev); // It leaves the key where it lands.
      if (down(m.c) && m.i === b && !s.dead) { if (m.venom) sicken(s, b, ev); else { s.dead = true; s.by = 'spider'; } }
    }
    ev.push({ k: 'spiders', i: b, c: s.spiders.map(m => m.c) });
  }
  // One beat for every slime, at the same moment as the wizard goes from tile a to tile b (the same tile if he waits).
  function slimes(s, a, b, ev, how) {
    if (!s.mobs.length) return;
    const row = i => Math.floor(i / s.w), ok = (m, d) => { const n = m.i + d; return row(n) === row(m.i) && '.=ip-|'.includes(s.t[n]); };
    const from = s.mobs.map(m => m.i);
    for (const m of s.mobs) {
      if (m.gone) continue;
      if (m.i === b && m.i + m.d === a) { s.dead = true; s.by = 'slime'; continue; } // They ran into each other.
      if (!ok(m, m.d)) m.d = -m.d;
      if (m.i === b && m.i + m.d === a) { s.dead = true; s.by = 'slime'; continue; }
      if (ok(m, m.d)) m.i += m.d;
      if (m.i === b) { s.dead = true; s.by = 'slime'; }
    }
    ev.push({ k: 'mobs', i: b, how, from, to: s.mobs.map(m => m.i) });
  }
  // One beat for a snake: straight on if it can, round a corner if only one side is open, otherwise back over itself.
  function slither(s, m) {
    const ok = d => { const n = m.i + d, y = Math.floor(n / s.w); return n >= 0 && n < s.t.length && (Math.abs(d) > 1 || y === Math.floor(m.i / s.w)) && '.=pu-|'.includes(s.t[n]) && !s.door[y]; };
    if (!ok(m.d)) { const side = (Math.abs(m.d) === 1 ? [s.w, -s.w] : [1, -1]).filter(ok); m.d = side.length === 1 ? side[0] : -m.d; }
    if (ok(m.d)) { m.b = [m.i, m.b[0]]; m.i += m.d; }
  }
  function snakes(s, a, b, ev) {
    if (!s.snakes.length) return;
    for (const m of s.snakes) {
      if (m.gone) continue;
      const was = m.i; slither(s, m); if (!s.dead && (m.i === b || m.b.includes(b) || was === b && m.i === a)) { s.dead = true; s.by = 'snake'; }
    }
    ev.push({ k: 'snakes', i: b, c: s.snakes.map(m => [m.i, ...m.b]) });
  }
  // A zombie moves on every other beat: towards the last place it saw him, and once there without seeing him again, back the way it came.
  function zombies(s, a, b, ev) {
    if (!s.zombies.length) return;
    const free = n => '.=_p-|'.includes(s.t[n]) && !s.door[Math.floor(n / s.w)] && !barred(s, n) && !s.zombies.some(o => o.i === n && !o.gone);
    for (const m of s.zombies) {
      if (m.gone) continue;
      const was = m.i; if (s.t[was] === ' ') { m.gone = true; continue; } // The floor fell from under it.
      if (sees(s, m.i, b, EYES)) m.to = b;
      if (s.beat % 2 === 0) {
        if (m.to === m.i) m.to = -1;
        if (m.to >= 0) {
          const n = m.i + (Math.floor(m.to / s.w) === Math.floor(m.i / s.w) ? Math.sign(m.to - m.i) : Math.sign(m.to - m.i) * s.w);
          if (free(n)) { const k = m.trail.indexOf(n); m.trail = k < 0 ? [...m.trail, m.i] : m.trail.slice(0, k); m.i = n; } else m.to = -1;
        } else if (m.trail.length) {
          const n = m.trail[m.trail.length - 1]; if (free(n)) { m.i = n; m.trail = m.trail.slice(0, -1); } else if (s.t[n] === ' ') m.trail = []; // Its way back is gone, so it stays here.
        }
      }
      if (!s.dead && (m.i === b || was === b && m.i === a)) { s.dead = true; s.by = 'zombie'; }
    }
    ev.push({ k: 'zombies', i: b, c: s.zombies.map(m => m.i), see: s.zombies.map(m => !m.gone && m.to >= 0) });
  }
  // A Death Knight lifts its sword when he is beside it, and brings it down if he stays.
  const beside = (s, i, b) => Math.abs(i % s.w - b % s.w) + Math.abs(Math.floor(i / s.w) - Math.floor(b / s.w)) === 1;
  function knights(s, b, ev) {
    if (!s.knights.length) return;
    for (const m of s.knights) { if (m.gone) continue; m.c = beside(s, m.i, b) ? m.c + 1 : 0; if (m.c >= SWING && !s.dead) { s.dead = true; s.by = 'knight'; } }
    ev.push({ k: 'knights', i: b, c: s.knights.map(m => m.c) });
  }
  // Travel from the current tile to n, then resolve whatever is there.
  function go(s, n, d, ev, how) {
    s.heat = 0;
    for (let k = 0; ; k++) { // k: tiles slid so far.
      leave(s, s.pos, ev);
      if (!k || k % slid === 1) beat(s, s.pos, n, ev, how); else bump(s, n, ev);
      s.pos = n; if (s.t[n] !== 'E') s.crossed++; ev.push({ k: how, i: n, d: s.face });
      if (s.dead) { ev.push({ k: 'hit', i: n }); return; }
      if (s.t[n] === 'x' && !s.feather) { s.t[n] = ' '; s.dead = true; s.by = 'gap'; ev.push({ k: 'hit', i: n }); return; }
      if (s.t[n] === 'G') { s.keys--; s.t[n] = '.'; ev.push({ k: 'gate', i: n }); }
      if (s.t[n] === 'D') { s.keys--; s.t[n] = '_'; ev.push({ k: 'gate', i: n }); }
      if (s.t[n] === 'w') { // Stuck: everything else goes on while he struggles free.
        s.t[n] = '.'; ev.push({ k: 'web', i: n });
        for (let h = HOLD; h--;) { beat(s, n, n, ev, 'wait'); if (s.dead) { ev.push({ k: 'hit', i: n }); return; } ev.push({ k: 'hold', i: n, left: h }); }
      }
      if (s.t[n] === 'u') sicken(s, n, ev);
      if (s.it[n] === '+') { s.it[n] = ''; s.poison = 0; ev.push({ k: 'cure', i: n }); }
      if (s.it[n] === '*') { s.gems++; s.it[n] = ''; ev.push({ k: 'gem', i: n }); }
      if (s.it[n] === 'o') { s.coins++; s.it[n] = ''; ev.push({ k: 'coin', i: n }); }
      if (s.it[n] === 'k') { s.keys++; s.it[n] = ''; ev.push({ k: 'key', i: n }); }
      if (s.it[n] === '!') { s.fire = 1; s.it[n] = ''; ev.push({ k: 'wand', i: n }); }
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
      if (BELT[s.t[s.pos]]) {
        s.face = BELT[s.t[s.pos]]; d = DIRS[s.face]; const to = at(s, s.pos, d);
        if (canEnter(s, to)) { n = to; how = 'ride'; continue; }
        return;
      }
      const next = at(s, s.pos, d);
      if (s.t[s.pos] === 'i' && canEnter(s, next)) { n = next; how = 'slide'; continue; }
      return;
    }
  }
  // Returns { s, ev } or null when the move is blocked. Never changes its input.
  function move(s0, dir) {
    const d = DIRS[dir], n = at(s0, s0.pos, d);
    if (!canEnter(s0, n)) return null;
    const s = clone(s0), ev = []; s.face = dir;
    go(s, n, d, ev, 'step');
    return { s, ev };
  }
  // He stands still for a beat while the slimes go on.
  function wait(s0) {
    const s = clone(s0), ev = [];
    beat(s, s.pos, s.pos, ev, 'wait');
    if (s.t[s.pos] === 'h' && !s.dead) { if (++s.heat >= SCORCH) { s.dead = true; s.by = 'iron'; } else ev.push({ k: 'sizzle', i: s.pos }); }
    if (s.dead) ev.push({ k: 'hit', i: s.pos });
    return { s, ev };
  }
  function blink(s0, dir) {
    const d = DIRS[dir], n = at(s0, s0.pos, d, 2);
    if (!canEnter(s0, n) || s0.t[at(s0, s0.pos, d)] === 'D' || barred(s0, at(s0, s0.pos, d))) return null; // Nobody leaps over a great gate or a Death Knight.
    const s = clone(s0), ev = []; s.face = dir;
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
  // Fire: burns every cobweb, slime, snake, zombie, spider, skeleton and Death Knight up to four tiles ahead, as far as the first wall or gate. A tentacle in that wall burns too, and so does a toadstool. A wand found in the dungeon is used before his own.
  function burn(s0, dir) {
    const s = clone(s0), ev = [], e = { k: 'burn', i: s.pos, path: [], webs: [], slimes: [], spiders: [], graves: [], arms: [], shrooms: [], snakes: [], zombies: [], knights: [] };
    for (let n = 1; n <= 4; n++) {
      const i = at(s, s.pos, DIRS[dir], n); if (i < 0) break;
      if ('#GD'.includes(s.t[i])) { s.arms.forEach((m, k) => { if (m.i === i && !m.gone && m.r.includes(at(s, i, DIRS[dir], -1))) { m.gone = true; e.arms.push(k); } }); s.shrooms.forEach((m, k) => { if (m.i === i && !m.gone) { m.gone = true; e.shrooms.push(k); } }); break; }
      e.path.push(i); if (s.t[i] === 'w') { s.t[i] = '.'; e.webs.push(i); }
      s.mobs.forEach((m, k) => { if (m.i === i && !m.gone) { m.gone = true; e.slimes.push(k); } });
      s.snakes.forEach((m, k) => { if ([m.i, ...m.b].includes(i) && !m.gone) { m.gone = true; e.snakes.push(k); } });
      for (const kind of ['zombies', 'knights']) s[kind].forEach((m, k) => { if (m.i === i && !m.gone) { m.gone = true; e[kind].push(k); } });
      s.spiders.forEach((m, k) => { if (m.i === i && !m.gone) { m.gone = true; e.spiders.push(k); lay(s, m, ev); } });
      s.graves.forEach((m, k) => { if (m.i === i && !m.gone) { m.gone = true; e.graves.push(k); } });
    }
    if (!(e.webs.length + e.slimes.length + e.spiders.length + e.graves.length + e.arms.length + e.shrooms.length + e.snakes.length + e.zombies.length + e.knights.length)) return null;
    if (s.fire) s.fire--;
    return { s, ev: [e, ...ev] };
  }
  // True where something can hurt or hold him on tile i, now or later: a good place to stop short of.
  function risky(s, i) {
    if ('xhwu'.includes(s.t[i]) || [...s.spikes, ...s.graves, ...s.spiders].some(m => m.i === i && !m.gone) || s.snakes.some(m => !m.gone && m.run.includes(i)) || s.knights.some(m => !m.gone && beside(s, m.i, i))) return true;
    if ([...s.jets, ...s.arms, ...s.shrooms].some(m => !m.gone && s.t[m.i] === '#' && m.r.includes(i))) return true;
    return s.mobs.some(m => { if (m.gone || Math.floor(m.i / s.w) !== Math.floor(i / s.w)) return false; for (let n = Math.min(m.i, i); n <= Math.max(m.i, i); n++) if (!'.=ip-|'.includes(s.t[n])) return false; return true; });
  }
  const moves = s => Object.keys(DIRS).filter(d => canEnter(s, at(s, s.pos, DIRS[d])));

  root.WR = { DIRS, parse, clone, at, canEnter, layout, move, wait, blink, conjure, burn, live, moves, risky, barred, sees, stage, reach, EYES, SWING, REACH, SPIN, ROUND, VENOM };
})(typeof module === 'object' ? module.exports : window);
