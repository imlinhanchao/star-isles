import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { levels, chapters, starTotal } from '../src/catalog.js';
import { makeBoard, solver, move } from '../src/engine.js';
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
});
const errors = [];
async function open(file, mobile = false) {
  const page = await browser.newPage({
    offline: true,
    reducedMotion: 'reduce',
    viewport: mobile ? { width: 390, height: 844 } : { width: 1200, height: 780 },
    isMobile: mobile,
    hasTouch: mobile,
  });
  page.setDefaultTimeout(4500);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto(pathToFileURL(resolve(file)).href);
  await page.waitForSelector('h1:not(:empty)');
  return page;
}
try {
  const mobile = await open('index.html', true);
  await mobile.tap('#select');
  assert.equal(await mobile.locator('.levelCell:disabled').count(), 5);
  await mobile.tap('#nextChapter');
  assert.equal(await mobile.locator('.levelCell:disabled').count(), 6);
  await mobile.selectOption('#jumpChapter', String(chapters.length - 1));
  assert.equal(await mobile.locator('.levelCell:disabled').count(), 6);
  assert.equal(await mobile.isDisabled('#nextChapter'), true);
  await mobile.tap('.close');
  await mobile.tap('#hint');
  await mobile.waitForSelector('#message');
  const box = await mobile.locator('#world').boundingBox();
  await mobile.touchscreen.tap(box.width * 0.265, box.y + box.height * 0.55);
  assert.equal(await mobile.textContent('#count'), '1');
  await mobile.reload();
  assert.equal(await mobile.textContent('#step'), '1');
  await mobile.tap('#back');
  assert.equal(await mobile.textContent('#step'), '0');
  await mobile.close();
  const page = await open('星屿.html');
  await page.evaluate(() =>
    localStorage.setItem(
      'star-isles.v1',
      JSON.stringify({ level: 23, best: Array(24).fill(30), path: [], sound: false }),
    ),
  );
  await page.reload();
  assert.equal(await page.textContent('h1'), levels[24].title);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.click('#audio');
  let steps = 0;
  for (const [i, l] of levels.entries()) {
    const b = makeBoard(l.rows),
      solve = solver(b),
      keys = [];
    for (let s = b.initial; s.pos !== b.exit;) {
      const id = solve(s).next;
      keys.push('wdsa'[b.tiles[s.pos].neighbors.indexOf(id)]);
      s = move(b, s, id);
    }
    assert.equal(await page.textContent('h1'), l.title);
    await page.evaluate((keys) => {
      for (const key of keys)
        document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    }, keys);
    await page.waitForSelector('#next');
    assert.equal(await page.textContent('#step'), String(keys.length));
    steps += keys.length;
    await page.evaluate(() => document.querySelector('#next').click());
  }
  assert.ok((await page.textContent('#dialog')).includes(starTotal + ' 颗'));
  await page.click('#toMap');
  assert.equal(await page.isDisabled('#nextChapter'), true);
  assert.equal(await page.locator('.levelCell.done svg').count(), 6);
  await page.setViewportSize({ width: 375, height: 790 });
  await page.click('[data-index="' + (levels.length - 1) + '"]');
  await page.click('#help');
  assert.ok(await page.locator('.keys').evaluate((e) => e.clientWidth > 250));
  await page.click('#ok');
  await page.click('#select');
  assert.ok((await page.textContent('.chapterNav')).includes(chapters.at(-1).name));
  await page.click('#memory');
  await page.click('#again');
  assert.equal(await page.textContent('h1'), levels[0].title);
  assert.deepEqual([...new Set(errors)], []);
  console.log('Browser verified', levels.length, 'levels in', steps, 'moves');
} finally {
  await browser.close();
}
