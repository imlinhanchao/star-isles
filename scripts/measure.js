import { makeBoard, choices, move } from '../src/engine.js';
// Count routes rather than end states. Stop early when screening dense candidates.
export function measure(rows, budget = Infinity) {
  const b = makeBoard(rows);
  let total = 0,
    paths = 0,
    best = Infinity,
    shortest = 0,
    dead = 0,
    decisions = 0,
    common = 2 ** 30 - 1,
    revisits = 100;
  function walk(s, len, branches, visited, returns) {
    if (total++ >= budget) return;
    if (s.pos === b.exit) {
      paths++;
      common &= visited;
      revisits = Math.min(returns, revisits);
      if (len < best) {
        best = len;
        shortest = 0;
        decisions = branches;
      }
      if (len === best) shortest++;
      return;
    }
    const ids = choices(b, s);
    if (!ids.length) dead++;
    for (const id of ids) {
      const t = b.tiles[id];
      walk(
        move(b, s, id),
        len + 1,
        branches + (ids.length > 1),
        visited | t.bit | (t.twin == null ? 0 : b.tiles[t.twin].bit),
        returns + !!(t.bit & visited),
      );
    }
  }
  walk(b.initial, 0, 0, 0, 0);
  const essential = b.tiles
    .filter((t) => t.bit & common)
    .map((t) => t.type)
    .join('');
  return { total, paths, best, shortest, dead, decisions, essential, revisits };
}
