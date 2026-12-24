import test from 'node:test';
import assert from 'node:assert/strict';
import { makeBoard, move, choices, solver, restore } from '../src/engine.js';
import { levels, chapters, perChapter, chapterName } from '../src/catalog.js';
import { decode } from '../src/storage.js';
test('catalog has distinct titles and maps', () => {
  assert.equal(levels.length, chapters.length * perChapter);
  assert.equal(new Set(chapters.map((c) => c.name)).size, chapters.length);
  assert.equal(new Set(levels.map((l) => l.title)).size, levels.length);
  assert.equal(new Set(levels.map((l) => l.rows.join('/'))).size, levels.length);
  for (const c of chapters) assert.equal(c.maps.length, perChapter);
  assert.equal(chapterName(9), '第十章');
  assert.equal(chapterName(19), '第二十章');
});
test('path recovery, old saves and invalid storage', () => {
  assert.equal(decode('{', 120).level, 0);
  assert.equal(decode(JSON.stringify({ best: Array(24).fill(6), level: 23, path: [] }), 120).level, 24);
  const b = makeBoard(['S*G']);
  assert.deepEqual(restore(b, [1, 0]).route, [1]);
  assert.deepEqual(restore(b, [1, 2]).route, [1]);
  assert.deepEqual(restore(b, [2]).route, []);
});
test('all solvable, legal shortest hints for every reachable state', () => {
  let visited = 0;
  for (const l of levels) {
    const b = makeBoard(l.rows),
      solve = solver(b);
    assert.ok(Number.isFinite(solve(b.initial).distance), l.title);
    const memo = new Map();
    function visit(s) {
      const key = JSON.stringify(s);
      if (memo.has(key)) return memo.get(key);
      visited++;
      if (s.pos === b.exit) {
        assert.equal(s.count, b.stars.length);
        return 0;
      }
      const ids = choices(b, s);
      let best = Infinity;
      for (const id of ids) {
        assert.ok(b.tiles[s.pos].neighbors.includes(id));
        const next = move(b, s, id);
        assert.equal(next.broken & b.tiles[next.pos].bit, 0);
        assert.equal(next.double & next.broken, 0);
        assert.equal(
          next.count,
          b.stars.filter((i) => i === next.pos || next.broken & b.tiles[i].bit).length,
        );
        best = Math.min(best, visit(next) + 1);
      }
      const hint = solve(s);
      assert.equal(hint.distance, best);
      if (best === Infinity) assert.equal(hint.next, null);
      else {
        assert.ok(ids.includes(hint.next));
        assert.equal(solve(move(b, s, hint.next)).distance, best - 1);
      }
      memo.set(key, best);
      return best;
    }
    visit(b.initial);
  }
  console.log('Reachable states checked:', visited);
});

test('new mechanics block invalid moves, support adjacent pickups and restore', () => {
  const key = makeBoard(['SKL*G']);
  assert.deepEqual(choices(key, move(key, key.initial, 1)), [2]);
  const locked = makeBoard(['SL*G', 'K...']);
  assert.deepEqual(choices(locked, locked.initial), [4]);
  assert.deepEqual(choices(locked, restore(locked, [4, 5]).trail.at(-1)), [1, 6]);
  assert.deepEqual(choices(locked, restore(locked, []).trail[0]), [4]);
  const bridge = makeBoard(['S*2G', '.*..']);
  assert.ok(!choices(bridge, move(bridge, bridge.initial, 1)).includes(2));
  assert.ok(choices(bridge, restore(bridge, [4, 5, 1]).trail.at(-1)).includes(2));
  const wind = makeBoard(['S>*.', '...G']);
  assert.deepEqual(choices(wind, move(wind, wind.initial, 1)), [2]);
  const ice = makeBoard(['Sxx*G', '.....']);
  assert.deepEqual(choices(ice, move(ice, ice.initial, 1)), [6]);
  assert.equal(ice.initial.broken, 0);
  const stars = makeBoard(['SABCG', '.....']);
  assert.equal(solver(stars)(stars.initial).distance, 4);
  assert.deepEqual(choices(stars, restore(stars, [5, 6, 7]).trail.at(-1)), [8]);
  assert.equal(restore(stars, [1, 2, 3]).trail.at(-1).count, 3);
});
test('malformed maps fail before play', () => {
  for (const rows of [
    ['S*'],
    ['SG'],
    ['S*?G'],
    ['S*G', '..'],
    ['Sp*G'],
    ['SALG'],
    ['Sx*G'],
    ['S^*G'],
    ['S' + '.'.repeat(28) + '*G'],
  ])
    assert.throws(() => makeBoard(rows));
});

test('the 20 chapters have distinct layouts even after reflection or rotation', () => {
  assert.equal(chapters.length, 20);
  assert.equal(levels.length, 120);
  const seen = new Set();
  for (const { title, rows } of levels) {
    const b = makeBoard(rows);
    // Ignore the direction of wind and the colours of interchangeable portals.
    const variants = [];
    for (const flip of [true, false])
      for (const sx of [1, -1])
        for (const sy of [1, -1]) {
          const pts = b.tiles.map((t) => [
            sx * (flip ? t.y : t.x),
            sy * (flip ? t.x : t.y),
            t.wind >= 0 ? 'w' : t.twin == null ? t.type : 'p',
          ]);
          const minX = Math.min(...pts.map((p) => p[0])),
            minY = Math.min(...pts.map((p) => p[1]));
          variants.push(
            pts
              .map(([x, y, type]) => [x - minX, y - minY, type].join(','))
              .sort()
              .join(';'),
          );
        }
    const key = variants.sort()[0];
    assert.ok(!seen.has(key), title);
    seen.add(key);
  }
});

test('each added chapter ends in exactly one winning route', async () => {
  const { measure } = await import('../scripts/measure.js');
  for (const l of levels.filter((l) => l.chapter >= 4 && l.slot === perChapter - 1)) {
    assert.equal(measure(l.rows).paths, 1, l.title);
  }
});
