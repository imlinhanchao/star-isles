import { writeFileSync } from 'node:fs';
import { levels, chapters, starTotal, perChapter, chapterName } from '../src/catalog.js';
import { makeBoard } from '../src/engine.js';
import { measure } from './measure.js';
export function report() {
  const data = levels.map((l) => measure(l.rows));
  const total = data.reduce((sum, d) => sum + d.best, 0);
  const unique = data.filter((d) => d.paths === 1).length;
  const doc = [
    '# 星屿 · 关卡清单',
    '',
    `共 ${chapters.length} 章，每章 ${perChapter} 关，合计 ${levels.length} 关、${starTotal} 颗星。按最短路线走完需要 ${total} 步，${unique} 关只有一条通关路线。`,
    '',
    '路线数统计所有可抵达终点的走法，不含撤销和重来。死路数统计无法再移动且没有通关的走法，同一位置经不同路径到达分别计数。漩涡传送算一步。',
    '',
    '本表由 npm run report 从已发布的地图计算生成，不含解题步骤。',
  ];
  for (const [i, l] of levels.entries()) {
    const b = makeBoard(l.rows),
      r = data[i];
    if (l.slot === 0)
      doc.push(
        '',
        '## ' + chapterName(l.chapter) + ' · ' + chapters[l.chapter].name,
        '',
        '| 关卡 | 名称 | 石板 | 星星 | 最短步数 | 通关路线数 | 死路数 |',
        '| ---: | --- | ---: | ---: | ---: | ---: | ---: |',
      );
    doc.push(
      '| ' +
        [i + 1, l.title, b.tiles.length, b.stars.length, r.best, r.paths, r.dead].join(' | ') +
        ' |',
    );
  }
  writeFileSync('docs/关卡清单.md', doc.join('\n') + '\n');
  console.log(doc[2]);
}
report();
