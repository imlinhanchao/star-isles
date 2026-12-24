// Offline authoring utility. A seeded walk first reserves a legal route.
// Then add branches and reject maps where the main puzzle can be bypassed.
import { plans } from './design.js';
import { measure } from './measure.js';

let seed;
function rand(n) {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return Math.floor((seed * n) / 4294967296);
}
function pick(arr) {
  return arr[rand(arr.length)];
}
function sample(arr, n) {
  const copy = [...arr];
  for (let i = 0; i < n; i++) {
    const j = i + rand(copy.length - i);
    [copy[j], copy[i]] = [copy[i], copy[j]];
  }
  return copy.slice(0, n);
}
function candidate(spec, target, slot) {
  const n = target + rand(3);
  const width = n < 15 ? 5 : 6,
    height = n < 18 ? 5 : 6;
  const all = Array.from({ length: width * height }, (_, i) => i);
  const x = (i) => i % width,
    y = (i) => Math.floor(i / width),
    u = (i) => x(i) - y(i),
    v = (i) => x(i) + y(i);
  const adjacent = (i) =>
    [i - width, i + 1, i + width, i - 1].map((a) =>
      a >= 0 && a < all.length && Math.abs(x(a) - x(i)) <= 1 ? a : -1,
    );
  const portals = [...spec].filter((k) => 'pq'.includes(k));
  const echoes = spec.split('o').length - 1;
  const size = n + 1 + portals.length - 2 * echoes;
  let start = pick(all.filter((i) => u(i) <= -1 && v(i) > 2));
  const path = [start],
    map = all.map(() => '#');
  map[start] = 'S';
  const jumps = sample(all.slice(2, size - 2), portals.length);
  for (let j = 1; j < size; j++) {
    const cur = path.at(-1);
    const jump = jumps.indexOf(j);
    if (jump >= 0 && map[cur] !== '.') return;
    const options = (
      jump < 0 ? adjacent(cur) : all.filter((i) => Math.abs(x(i) - x(cur)) + Math.abs(y(i) - y(cur)) > 3)
    ).filter((i) => map[i] === '#');
    if (!options.length) return;
    const next =
      jump < 0 && rand(4) < 2
        ? options.sort(
            (a, b) =>
              adjacent(a).filter((z) => map[z] === '#').length -
              adjacent(b).filter((z) => map[z] === '#').length,
          )[0]
        : pick(options);
    map[next] = '.';
    if (jump >= 0) map[next] = map[cur] = portals[jump];
    path.push(next);
  }
  const g = path.at(-1);
  if (u(g) < 0 || u(g) - u(start) < 2 || v(g) > height + 1) return;
  map[g] = 'G';
  const free = () => path.filter((i) => map[i] === '.');
  for (let j = 0; j < echoes; j++) {
    const options = free().filter((i) => adjacent(i).some((a) => map[a] === '#'));
    if (!options.length) return;
    const t = pick(options),
      side = pick(adjacent(t).filter((a) => map[a] === '#'));
    map[t] = 'o';
    map[side] = '*';
  }
  const assign = (str) => {
    const options = free();
    if (options.length < str.length) return false;
    const cells = sample(options, str.length).sort((a, b) => path.indexOf(a) - path.indexOf(b));
    cells.forEach((v, i) => (map[v] = str[i]));
    return true;
  };
  for (const k of spec)
    if (!assign({ d: '+!-', D: '!-!+', k: 'KL', w: 'W', a: 'ABC', x: 'x' }[k] || '')) return;
  let stars = slot >= 4 ? 5 : n >= 15 ? 4 : 3;
  stars = Math.max(stars, echoes + (spec.includes('a') ? 3 : 0), spec.includes('3') ? 4 : 3);
  if (!assign('*'.repeat(stars - echoes - (spec.includes('a') ? 3 : 0)))) return;
  for (const k of '23')
    if (spec.includes(k)) {
      const eligible = free().filter(
        (i) =>
          path.slice(0, path.indexOf(i)).filter((z) => '*ABCo'.includes(map[z])).length >= Number(k),
      );
      if (!eligible.length) return;
      map[pick(eligible)] = k;
    }
  for (const [i, z] of path.entries())
    if (map[z] === 'W') map[z] = '^>v<'[adjacent(z).indexOf(path[i + 1])];
  const amount = Math.min(30, n + 3 + rand(5) + portals.length);
  const added = [];
  while (map.filter((k) => k !== '#').length < amount) {
    const possible = all.filter(
      (i) => map[i] === '#' && adjacent(i).filter((a) => a >= 0 && map[a] !== '#').length >= 2,
    );
    if (!possible.length) break;
    const z = pick(possible);
    added.push(z);
    map[z] = '.';
  }
  if (spec.includes('x')) {
    if (!added.length) return;
    map[pick(added)] = 'x';
  }
  const real = all.filter((i) => map[i] !== '#');
  if (
    real.length > 30 ||
    Math.max(...real.map(v)) - Math.min(...real.map(v)) > 8 ||
    Math.max(...real.map(u)) - Math.min(...real.map(u)) > 9
  )
    return;
  if (adjacent(start).filter((z) => z >= 0 && map[z] !== '#').length < 2) return;
  const rows = map.join('').match(new RegExp('.{' + width + '}', 'g'));
  while (/^#+$/.test(rows[0])) rows.shift();
  while (/^#+$/.test(rows.at(-1))) rows.pop();
  const left = Math.min(...real.map(x)),
    right = Math.max(...real.map(x));
  return rows.map((row) => row.slice(left, right + 1));
}
function design(c, slot) {
  const [name, names, specs, start, base] = plans[c];
  const spec = specs.split(' ')[slot],
    title = names.split(' ')[slot];
  const target = start + slot + (slot === 5 ? 1 : 0);
  const goal = base * [0.45, 0.8, 1.3, 1.9, 2.6, 3.8][slot];
  seed = 7919 * (c + 5) + slot + Number(process.env.VARIANT || 0) * 135717;
  let bestScore = -Infinity,
    selected;
  for (let j = 0; j < 110000; j++) {
    let rows = candidate(spec, target, slot);
    if (!rows) continue;
    let r = measure(rows, 14500);
    if (r.paths > 1 && r.total < 14500 && r.paths < 75 && r.best >= target - 5) {
      const grade = (z) =>
        !z.paths
          ? -Infinity
          : Math.min(target, z.best) * 5 -
            Math.log(z.paths) * 2 +
            z.essential.length +
            z.revisits * 0.5 +
            Math.min(1, z.dead / goal);
      for (let pass = 0; pass < 3 && r.paths > 1; pass++) {
        const opts = rows
          .join('')
          .split('')
          .flatMap((k, i) => (k === '.' ? [i] : []));
        let candidateRows = rows,
          measurements = r;
        for (const i of sample(opts, Math.min(opts.length, 7))) {
          const a = rows.join('').split('');
          a[i] = '#';
          const test = a.join('').match(new RegExp('.{' + rows[0].length + '}', 'g'));
          let m;
          try {
            m = measure(test, 14500);
          } catch {
            continue;
          }
          if (grade(m) > grade(measurements)) {
            candidateRows = test;
            measurements = m;
          }
        }
        if (r === measurements) break;
        r = measurements;
        rows = candidateRows;
      }
    }
    if (r.total >= 14500 || r.best < target || !r.paths || r.paths > (slot >= 3 ? 4 : 8)) continue;
    const required = [...spec].flatMap((k) => [
      ...({ k: 'L', p: 'p', q: 'q', d: '-', D: '-+', w: '', o: '', x: 'x', a: 'A' }[k] ?? k),
    ]);
    let skip = required.filter((k) => !r.essential.includes(k)).length;
    if (spec.includes('o') && !r.revisits) skip++;
    if (spec.includes('w') && !/[<>^v]/.test(r.essential)) skip++;
    if (skip > 0 || (slot === 5 && r.paths !== 1)) continue;
    const score =
      -Math.abs(Math.log((r.dead + 1) / goal)) -
      0.6 * (r.paths - 1) -
      skip * 3 +
      Math.min(10, r.decisions) * 0.08 -
      Math.abs(r.best - target) * 0.45;
    if (score > bestScore) {
      bestScore = score;
      selected = { map: [title, rows.join('/')], r, spec, skip };
    }
    if (
      (slot < 4 || r.paths === 1) &&
      (score > -0.15 || (j > 1200 && score > -0.9) || (j > 5500 && skip === 0 && r.dead > 135))
    )
      break;
  }
  if (!selected) throw Error('在搜索预算内未找到合格地图，换一个种子再试。');
  const { r, map, skip } = selected;
  console.log(JSON.stringify({ map, steps: r.best, routes: r.paths, deadEnds: r.dead }, null, 2));
  return map;
}

// Generates a proposal only. The catalog is always reviewed and edited separately.
const [chapter, slot] = process.argv.slice(2).map(Number);
if (
  !Number.isInteger(chapter) ||
  !plans[chapter - 5] ||
  !Number.isInteger(slot) ||
  slot < 1 ||
  slot > 6
) {
  console.error('用法 npm run candidate -- 章号(5-20) 章内关号(1-6)');
  process.exitCode = 1;
} else design(chapter - 5, slot - 1);
