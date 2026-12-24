import { isStar } from './engine.js';
import chapters from './content/chapters.js';
export { chapters };
export const perChapter = 6;
export const levels = chapters.flatMap(({ maps }, chapter) =>
  maps.map(([title, map], slot) => ({
    title,
    chapter,
    slot,
    rows: map.split('/'),
  })),
);
export const starTotal = levels.reduce((n, l) => n + [...l.rows.join('')].filter(isStar).length, 0);
export function chapterName(i) {
  const n = i + 1,
    digits = '零一二三四五六七八九';
  const tens = n < 10 ? '' : (n < 20 ? '' : digits[Math.floor(n / 10)]) + '十';
  return '第' + tens + (digits[n % 10] === '零' ? '' : digits[n % 10]) + '章';
}
