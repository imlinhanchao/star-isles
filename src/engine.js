/* Each move consumes the stone underfoot. A portal pair costs one move. */

export const winds = '^>v<';
export const isStar = (k) => '*ABC'.includes(k);
function validate(rows) {
  const text = rows.join('');
  const count = (k) => text.split(k).length - 1;
  if (
    !rows.length ||
    rows.some((r) => r.length !== rows[0].length) ||
    [...text].some((k) => !'#.SG*opq!+-KL23^>v<xABC'.includes(k))
  )
    throw Error('Invalid map');
  if (count('S') !== 1 || count('G') !== 1 || ![...text].some(isStar)) throw Error('Missing objective');
  for (const k of 'pqx') if (![0, 2].includes(count(k))) throw Error('Invalid pair ' + k);
  if (count('K') !== count('L') || count('K') > 1) throw Error('Invalid key');
  if (count('A') !== count('B') || count('B') !== count('C') || count('A') > 1)
    throw Error('Invalid star sequence');
}
const directions = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

function makeBoard(rows) {
  validate(rows);
  const tiles = [],
    grid = [],
    stars = [];
  let start, exit;
  rows.forEach((row, y) => {
    grid[y] = [];
    [...row].forEach((type, x) => {
      if (type === '#') return;
      const id = tiles.length;
      if (type === 'S') start = id;
      if (type === 'G') exit = id;
      if (isStar(type)) stars.push(id);
      tiles.push({ id, type, x, y, u: x - y, v: x + y, bit: 2 ** id });
      grid[y][x] = id;
    });
  });
  if (tiles.length > 30) throw new Error('The board mask supports up to 30 tiles');
  let double = 0;
  for (const t of tiles) {
    t.neighbors = directions.map(([dx, dy]) => grid[t.y + dy]?.[t.x + dx] ?? -1);
    t.wind = winds.indexOf(t.type);
    if (t.wind >= 0 && t.neighbors[t.wind] === -1) throw Error('Wind points outside board');
    if (t.type === 'x') t.shatter = tiles.find((a) => a !== t && a.type === 'x').bit;
    const need = { L: 'K', B: 'A', C: 'B' }[t.type];
    if (need) t.required = tiles.find((a) => a.type === need).bit;
    if (t.type === 'o') double |= t.bit;
    if ('pq'.includes(t.type)) t.twin = tiles.find((a) => a !== t && a.type === t.type).id;
  }
  const initial = { pos: start, broken: 0, double, moon: false, count: 0 };
  return { rows, tiles, start, exit, stars, initial };
}
function asleep(t, s) {
  // K, A and B are single-use floors. Their effects can be inferred from
  // the standing tile and the broken mask, including on adjacent steps.
  if (t.required && !(t.required & (s.broken | (2 ** s.pos)))) return true;
  if ('23'.includes(t.type) && s.count < Number(t.type)) return true;
  return (t.type === '-' && !s.moon) || (t.type === '+' && s.moon);
}
function choices(b, s) {
  if (s.pos === b.exit) return [];
  const out = [];
  const from = b.tiles[s.pos];
  for (const id of from.neighbors) {
    if (from.wind >= 0 && id !== from.neighbors[from.wind]) continue;
    const t = b.tiles[id];
    if (!t || s.broken & t.bit || asleep(t, s)) continue;
    if (id === b.exit && s.count !== b.stars.length) continue;
    out.push(id);
  }
  return out;
}
function move(b, s, id) {
  const tile = b.tiles[id],
    bit = b.tiles[s.pos].bit;
  let broken = s.broken;
  if (!(s.double & bit)) broken |= bit;
  if (tile.shatter) broken |= tile.shatter;
  if (tile.twin != null) broken |= tile.bit;
  return {
    pos: tile.twin ?? id,
    broken,
    double: s.double & ~bit,
    moon: tile.type === '!' ? !s.moon : s.moon,
    count: s.count + (isStar(tile.type) ? 1 : 0),
  };
}
// The board always loses one charge per step, so its state graph is acyclic.
function solver(b) {
  const memo = new Map();
  function search(s) {
    if (s.pos === b.exit) return { distance: 0, next: null };
    const key = s.broken * 64 + 2 * s.pos + +s.moon + ':' + s.double;
    let best = memo.get(key);
    if (best) return best;
    best = { distance: Infinity, next: null };
    for (const id of choices(b, s)) {
      const distance = 1 + search(move(b, s, id)).distance;
      if (distance < best.distance) best = { distance, next: id };
    }
    memo.set(key, best);
    return best;
  }
  return search;
}

export function restore(board, path) {
  const trail = [board.initial],
    route = [];
  for (const target of path) {
    const state = trail.at(-1);
    if (!choices(board, state).includes(target) || target === board.exit) break;
    trail.push(move(board, state, target));
    route.push(target);
  }
  return { trail, route };
}
export { makeBoard, choices, move, solver, asleep };
