import { lessons, guideFor, blockedMessage } from './guides.js';
import { isStar, makeBoard, choices, move, solver, asleep, restore } from './engine.js';
import { levels, chapters, perChapter, chapterName, starTotal } from './catalog.js';
import { readSave, store } from './storage.js';
import { setupAudio } from './audio.js';
import { IsoView, reduced } from './paint.js';
import { $, pad, icon, iconButton } from './ui.js';
const view = new IsoView($('#world'));
const modal = $('#dialog');
const save = readSave(levels.length);
const persist = () => store(save);
const play = setupAudio(save, persist);
if (!document.fullscreenEnabled) $('#fullscreen').hidden = true;
$('#fullscreen').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    notify('此浏览器暂时无法进入全屏');
  }
};
document.addEventListener('fullscreenchange', () => {
  const on = !!document.fullscreenElement;
  iconButton($('#fullscreen'), on ? 'shrink' : 'expand', on ? '退出全屏' : '全屏');
});

let board,
  level,
  stage,
  route,
  trail,
  solve,
  optimal,
  victory = false;
let messageTimer, checkpoint, winscreen;
const current = () => trail.at(-1);
const unlocked = (i) => i === 0 || !!save.best[i - 1];
function notify(text, ms = 2100) {
  clearTimeout(messageTimer);
  const el = $('#message');
  el.textContent = text;
  el.hidden = !text;
  if (text && ms) messageTimer = setTimeout(() => notify(''), ms);
}
function remember() {
  save.level = stage;
  save.path = [...route];
  persist();
}
function start(index, path = []) {
  if (!Number.isInteger(index) || !levels[index] || !unlocked(index)) index = 0;
  stage = index;
  level = levels[index];
  board = makeBoard(level.rows);
  solve = solver(board);
  optimal = solve(board.initial).distance;
  ({ trail, route } = restore(board, path));
  victory = false;
  view.wonAt = 0;
  document.body.dataset.chapter = 1 + level.chapter;
  $('#stage').textContent =
    (level.chapter >= 4 ? chapters[level.chapter].name + ' · ' : '') + '第 ' + pad(stage + 1) + ' 关';
  const hues = [0, -17, 29, -6, 15, -24, 9, 33, -27, -12, -19, 6, 24, 39, 12, -18, -29, 26, -14, 16];
  $('#sky').style.filter = 'hue-rotate(' + (hues[level.chapter] || 0) + 'deg)';
  $('#levelName').textContent = level.title;
  $('#total').textContent = board.stars.length;
  $('#phase').hidden = !level.rows.join('').includes('!');
  view.load(board, current());
  notify('');
  updateHUD();
  remember();
  if (!reduced.matches)
    $('#info').animate(
      [
        { opacity: 0.1, transform: 'translateY(-8px)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 320 },
    );
}
function guidance() {
  const moves = route.length;
  if (!moves && stage === 0) return '点击相邻石板，收集全部<b>星星</b>，抵达<b>星门</b>';
  if (current().count === board.stars.length) return '<b>星门已开启</b>，带小狐狸走进星门';
  if (board.tiles[current().pos].wind >= 0) return '在<b>风道</b>上只能顺着箭头离开';
  if (stage === 15) return '两种颜色的<b>漩涡</b>各成一对，只能用一次';
  if (level.chapter === 19 && level.slot === 1) return '选好冰面，别让<b>风道</b>打乱取钥匙的路线';
  if (level.slot < 2 && lessons[level.chapter]) return lessons[level.chapter];
  if (level.slot === 2 && level.chapter === 6) return '这次需要<b>三颗星</b>才能通过星桥';
  return '集齐<b>星星</b>，抵达<b>星门</b>  ·  最短 ' + optimal + ' 步';
}
function updateHUD() {
  $('#step').textContent = route.length;
  $('#count').textContent = current().count;
  $('#back').disabled = !route.length;
  $('#phase').classList.toggle('moon', current().moon);
  $('#phase').textContent = current().moon ? '月夜' : '白昼';
  $('#instruction span').innerHTML = victory ? '<b>星光集齐</b>，星门正在传送' : guidance();
  $('#instruction use').setAttribute('href', !route.length && stage === 0 ? '#click' : '#bulb');
  if (!victory && !view.valid.length) notify('没有可走的石板了，试试撤销或提示', 0);
}
function attempt(id) {
  if (victory || modal.open || id == null || id < 0) return;
  const before = current(),
    tile = board.tiles[id];
  if (id === before.pos) {
    if (!view.jump) {
      view.petAt = performance.now();
      play('star');
    }
    return;
  }
  if (!view.valid.includes(id)) {
    if (id === board.exit && before.count !== board.stars.length)
      notify('还差 ' + (board.stars.length - before.count) + ' 颗星星才能进入星门');
    else if (asleep(tile, before)) notify(blockedMessage(tile));
    else if (board.tiles[before.pos].wind >= 0) notify('只能顺着风道的箭头走');
    else if (before.broken & tile.bit) notify('石板已坠落，可以撤销上一步');
    else notify('每次只能踏上一块共边的石板');
    return;
  }
  notify('');
  const next = move(board, before, id);
  trail.push(next);
  route.push(id);
  const duration = view.animate(before, next, id);
  if (isStar(tile.type)) {
    play('star');
    if (!reduced.matches)
      $('.score').animate(
        [
          { transform: 'scale(1)' },
          { transform: 'scale(1.24)', color: '#ffda72' },
          { transform: 'scale(1)' },
        ],
        { duration: 370 },
      );
    if (next.count === board.stars.length) view.burst(board.exit, '#9affff', 35, 100);
  } else if (tile.type === 'K') {
    play('star');
    view.burst(id, '#ffd377');
    notify('金锁已打开', 1350);
  } else if (tile.twin != null || tile.type === '!' || tile.type === 'x') play('warp');
  else play('step');
  victory = next.pos === board.exit;
  updateHUD();
  if (victory) {
    checkpoint = save.best[stage];
    save.best[stage] = Math.min(checkpoint || Infinity, route.length);
    save.level = Math.min(stage + 1, levels.length - 1);
    save.path = [];
    persist();
    view.wonAt = performance.now() + duration;
    view.burst(board.exit, '#fff5a1', 75, duration);
    clearTimeout(winscreen);
    winscreen = setTimeout(
      () => {
        play('win');
        showWin();
      },
      reduced.matches ? 80 : 810,
    );
  } else remember();
}
function undo() {
  if (victory || !route.length) return;
  notify('');
  const before = trail.pop(),
    id = route.pop();
  view.fx = [];
  view.animate(before, current(), id, true);
  const last = trail.at(-2);
  view.face = last
    ? Math.sign(board.tiles[route.at(-1)].u - board.tiles[last.pos].u)
    : board.tiles[board.exit].u < board.tiles[board.start].u
      ? -1
      : 1;
  play('tap');
  updateHUD();
  remember();
}
function restart() {
  if (victory) return;
  play('tap');
  start(stage);
}
function hint() {
  if (victory) return;
  play('star');
  const tip = solve(current());
  if (tip.next !== null) {
    view.hint = tip.next;
    const dir = board.tiles[current().pos].neighbors.indexOf(tip.next);
    notify('向' + ['右上', '右下', '左下', '左上'][dir] + '走，最快还需 ' + tip.distance + ' 步', 2700);
  } else {
    let i = trail.length - 1;
    while (i > 0 && solve(trail[i]).next === null) i--;
    notify('这条路走不通了，撤销 ' + (trail.length - 1 - i) + ' 步后再试', 0);
  }
}
$('#back').onclick = undo;
$('#reset').onclick = restart;
$('#hint').onclick = hint;
const canvas = $('#world');
let touch;
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse' || victory) return;
  const id = view.pick(e.clientX, e.clientY);
  view.hover = view.valid.includes(id) ? id : -1;
  view.cursor(view.hover !== -1 || id === current().pos);
});
canvas.addEventListener('pointerleave', () => {
  view.hover = -1;
  view.cursor(false);
});
canvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || victory || !e.isPrimary) return;
  canvas.setPointerCapture(e.pointerId);
  touch = { id: e.pointerId, x: e.clientX, y: e.clientY, stone: view.pick(e.clientX, e.clientY) };
});
canvas.addEventListener('pointercancel', () => (touch = null));
canvas.addEventListener('pointerup', (e) => {
  if (!touch || touch.id !== e.pointerId) return;
  const dx = e.clientX - touch.x,
    dy = e.clientY - touch.y;
  if (Math.hypot(dx, dy) > 24) {
    stepIn(dx >= 0 ? (dy < 0 ? 0 : 1) : dy >= 0 ? 2 : 3);
  } else attempt(touch.stone);
  touch = null;
});
function stepIn(dir) {
  const id = board.tiles[current().pos].neighbors[dir];
  if (id >= 0) attempt(id);
  else notify('这个方向没有石板', 950);
}
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  if (modal.open) {
    if (e.key === 'Enter' && modal.dataset.type === 'win' && document.activeElement !== $('#retry')) {
      e.preventDefault();
      $('#next').click();
    }
    return;
  }
  if (victory) return;
  const key = e.key.toLowerCase();
  const dir = ['arrowup', 'arrowright', 'arrowdown', 'arrowleft', 'w', 'd', 's', 'a'].indexOf(key);
  if (dir !== -1) {
    e.preventDefault();
    stepIn(dir % 4);
  } else if (key === 'z' || key === 'backspace') {
    e.preventDefault();
    undo();
  } else if (key === 'h') hint();
  else if (key === 'r') restart();
  else if (key === '?' || key === 'f1') {
    e.preventDefault();
    showHelp();
  } else if (key === 'escape' || key === 'l') {
    e.preventDefault();
    showMap();
  }
});
new ResizeObserver(() => view.resize()).observe($('#field'));
window.addEventListener('resize', () => view.resize());

function popup(type, cap, title, body) {
  modal.dataset.type = type;
  const close =
    type === 'win' || type === 'ending'
      ? ''
      : '<button class="close" aria-label="返回游戏">' + icon('close') + '</button>';
  modal.innerHTML =
    close + '<div class="ornament">' + cap + '</div><h2 id="dialogTitle">' + title + '</h2>' + body;
  if (close) modal.querySelector('.close').onclick = () => modal.close();
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}
modal.addEventListener('cancel', (e) => {
  if (victory) e.preventDefault();
});
modal.addEventListener('click', (e) => {
  const rect = modal.getBoundingClientRect();
  if (
    !victory &&
    (e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom) &&
    e.target === modal
  )
    modal.close();
});
function showHelp() {
  if (victory) return;
  play('tap');
  popup(
    'help',
    '星屿手册',
    '玩法说明',
    '<div class="guide">' +
      icon('paw') +
      '<p>点击与小狐狸脚下<b>共边</b>的石板。离开后，石板就会坠落。</p>' +
      icon('star') +
      '<p>收集全部星星，走进星门。无需踩完所有石板。</p>' +
      guideFor(level) +
      '</div>' +
      '<div class="keys"><p>可沿斜向滑动，或使用方向键移动</p><p>W ↗　 D ↘　 S ↙　 A ↖</p><p>Z 撤销　 R 重来　 H 提示</p></div>' +
      '<button id="ok" class="primary full">继续冒险</button>',
  );
  $('#ok').onclick = () => modal.close();
}
function showMap(page = level.chapter) {
  if (victory) return;
  play('tap');
  const first = page * perChapter;
  const options = chapters
    .map(({ name }, i) => {
      const completed = save.best.slice(i * perChapter, (i + 1) * perChapter).length;
      return (
        '<option value="' +
        i +
        '" ' +
        (page === i ? 'selected' : '') +
        '>' +
        chapterName(i) +
        ' · ' +
        name +
        '　' +
        completed +
        '/' +
        perChapter +
        '</option>'
      );
    })
    .join('');
  let html =
    '<div class="chapterNav"><button class="glass flip" id="prevChapter" aria-label="上一章" ' +
    (page ? '' : 'disabled') +
    '>' +
    icon('right') +
    '</button><label class="picker"><span>' +
    chapterName(page) +
    ' · ' +
    chapters[page].name +
    '</span>' +
    icon('right') +
    '<select id="jumpChapter" aria-label="跳转章节">' +
    options +
    '</select></label><button class="glass" id="nextChapter" aria-label="下一章" ' +
    (page === chapters.length - 1 ? 'disabled' : '') +
    '>' +
    icon('right') +
    '</button></div><div class="levelGrid">';
  for (let i = first; i < first + perChapter; i++) {
    const done = save.best[i],
      available = unlocked(i);
    const island = makeBoard(levels[i].rows);
    const medal = done && done === solver(island)(island.initial).distance;
    html +=
      '<button data-index="' +
      i +
      '" class="levelCell ' +
      (stage === i ? 'selected ' : '') +
      (done ? 'done' : '') +
      '" ' +
      (available ? '' : 'disabled') +
      '>' +
      (done && medal ? icon('star') : '') +
      '<strong>' +
      pad(i + 1) +
      '</strong>' +
      (available ? '<small>' + levels[i].title + '</small>' : icon('lock')) +
      (done ? '<small>最佳 ' + done + ' 步</small>' : '') +
      '</button>';
  }
  html +=
    '</div><p id="progress">已通关 ' +
    save.best.filter(Boolean).length +
    ' / ' +
    levels.length +
    '　 · 　金星代表最短路线</p>';
  if (save.best[levels.length - 1]) html += '<button class="gold" id="memory">重温星空</button>';
  popup('map', '星屿之旅', '选择关卡', html);
  $('#jumpChapter').onchange = (e) => showMap(Number(e.target.value));
  $('#prevChapter').onclick = () => showMap(page - 1);
  $('#nextChapter').onclick = () => showMap(page + 1);
  for (const el of modal.querySelectorAll('[data-index]'))
    el.onclick = () => {
      modal.close();
      const n = +el.dataset.index;
      if (n !== stage) start(n);
    };
  if ($('#memory')) $('#memory').onclick = showEnding;
}
$('#help').onclick = showHelp;
$('#select').onclick = () => showMap();
function showWin() {
  const last = stage === levels.length - 1;
  const perfect = route.length === optimal;
  const prologue = last
    ? '小狐狸停了下来，抬头望向星空。'
    : level.slot === perChapter - 1
      ? '下一站 · ' + chapters[level.chapter + 1].name
      : '';
  const msg =
    prologue ||
    (perfect
      ? '一步不多，一步不少。'
      : checkpoint && route.length < checkpoint
        ? '这次，你找到了更短的路。'
        : '又一座星屿被点亮了。');
  popup(
    'win',
    '第 ' + pad(stage + 1) + ' 关  ·  ' + level.title,
    perfect ? '完美通关' : '星光集齐',
    '<div class="winStars">' +
      board.stars
        .map((_, i) => '<svg style="animation-delay:' + i * 0.09 + 's"><use href="#star"/></svg>')
        .join('') +
      '</div><p>' +
      msg +
      '</p>' +
      '<div class="record"><span>本次步数<strong>' +
      route.length +
      '</strong></span><span>个人最佳<strong>' +
      save.best[stage] +
      '</strong></span><span>最短路线<strong>' +
      optimal +
      '</strong></span></div>' +
      '<div class="modalButtons"><button class="glass secondary" id="retry">' +
      icon('restart') +
      '再玩一次</button><button class="primary" id="next" autofocus>' +
      (last ? '点亮星空' : level.slot === perChapter - 1 ? '开启新章' : '下一关') +
      icon('right') +
      '</button></div>',
  );
  $('#retry').onclick = () => {
    modal.close();
    start(stage);
  };
  $('#next').onclick = () => {
    play('tap');
    if (last) showEnding();
    else {
      modal.close();
      start(stage + 1);
    }
  };
}
function showEnding() {
  const points = [
    [31, 23],
    [78, 48],
    [119, 42],
    [163, 48],
    [209, 23],
    [193, 82],
    [210, 111],
    [163, 144],
    [120, 164],
    [75, 144],
    [30, 111],
    [46, 82],
    [78, 94],
    [161, 94],
    [120, 133],
    [120, 68],
    [120, 100],
    [57, 65],
    [182, 65],
  ];
  const lines = [
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 0],
    [10, 12, 14, 13, 6],
    [11, 17, 1, 12],
    [5, 18, 3, 13],
    [2, 15, 16, 14, 8],
    [12, 15, 13],
  ];
  const drawing =
    '<svg viewBox="0 0 240 185" id="ending" aria-label="小狐狸星座"><g stroke="#ffdd94" stroke-width="1.1">' +
    lines.map((line) => '<path d="M' + line.map((i) => points[i].join(' ')).join('L') + '"/>').join('') +
    '</g>' +
    points
      .map(
        ([x, y], i) =>
          '<circle cx="' +
          x +
          '" cy="' +
          y +
          '" r="' +
          ([12, 13, 14].includes(i) ? 4 : 2.5) +
          '" fill="#fff6bc" stroke="none" style="animation-delay:' +
          i * 0.052 +
          's"/>',
      )
      .join('') +
    '</svg>';
  const total = starTotal;
  popup(
    'ending',
    '终章 · 星屿',
    '原来，你是我的星座',
    drawing +
      '<p>穿过 ' +
      levels.length +
      ' 座浮岛，拾起 ' +
      total +
      ' 颗星星。<br>小狐狸回到天上，替你守着这片夜空。</p>' +
      '<div class="modalButtons"><button class="glass secondary" id="toMap">回看关卡</button><button class="primary" id="again">再度启程</button></div>',
  );
  $('#again').onclick = () => {
    modal.close();
    start(0);
  };
  $('#toMap').onclick = () => {
    if (victory) start(stage);
    showMap();
  };
}
start(save.level, save.path);
