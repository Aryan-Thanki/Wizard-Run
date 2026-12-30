const { WR } = require('../core.js');
const OVER = Symbol('too many states');
const key = s => s.pos + '|' + s.t.join('') + '|' + s.it.map(c => c || '_').join('') + '|' + s.keys + '|' + (s.need ? s.crossed : '');
// Explores every reachable state. pWin / pAll: chance that random moves reach the exit / with all gems.
function analyse(rows, cap = 40000, need = 0) {
  const s0 = WR.parse(rows, false, need), total = s0.it.filter(c => c === '*').length;
  const memo = new Map(), seen = new Set([s0.pos]);
  const rec = s => {
    if (s.won) return { win: 1, all: s.gems === total ? 1 : 0, paths: s.gems === total ? 1 : 0, sol: s.gems === total ? [] : null, any: [] };
    const k = key(s); if (memo.has(k)) return memo.get(k);
    if (memo.size > cap) throw OVER;
    const r = { win: 0, all: 0, paths: 0, sol: null, any: null }, ms = WR.moves(s);
    for (const d of ms) {
      const m = WR.move(s, d);
      m.ev.forEach(e => seen.add(e.i));
      const q = rec(m.s);
      r.win += q.win / ms.length; r.all += q.all / ms.length; r.paths += q.paths;
      if (q.sol && (!r.sol || q.sol.length + 1 < r.sol.length)) r.sol = [d, ...q.sol];
      if (q.any && (!r.any || q.any.length + 1 < r.any.length)) r.any = [d, ...q.any];
    }
    memo.set(k, r); return r;
  };
  let r;
  try { r = rec(s0); } catch (e) { if (e === OVER) return { over: true, sol: null, any: null }; throw e; }
  return { ...r, over: false, states: memo.size, seen, total };
}
module.exports = { analyse };
