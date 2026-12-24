import * as Isles from './engine.js';
const TAU = 2 * Math.PI;
const clamp = (n) => Math.max(0, Math.min(1, n));
const mix = (a, b, p) => a + (b - a) * p;
const ease = (p) => p * p * (3 - 2 * p);
export const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
const pictures = {};
for (const key of ['tile', 'fox', 'portal']) {
  const image = new Image();
  image.src = MEDIA[key + '.webp'];
  pictures[key] = image;
}
function oval(c, x, y, w, h, fill, stroke, lw = 0.01) {
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, TAU);
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (stroke) {
    c.lineWidth = lw;
    c.strokeStyle = stroke;
    c.stroke();
  }
}
function glow(c, x, y, r, color, strength = 1) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + '00');
  c.save();
  c.globalAlpha *= strength;
  c.fillStyle = g;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
  c.restore();
}
function path(c, points, fill, stroke, lw = 0.01) {
  c.beginPath();
  for (const [x, y] of points) c.lineTo(x, y);
  if (fill) {
    c.closePath();
    c.fillStyle = fill;
    c.fill();
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = lw;
    c.stroke();
  }
}
function glint(c, x, y, r, col) {
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(x, y - r);
  c.quadraticCurveTo(x + 0.1 * r, y - 0.12 * r, x + 0.81 * r, y);
  c.quadraticCurveTo(x + 0.1 * r, y + 0.12 * r, x, y + r);
  c.quadraticCurveTo(x - 0.1 * r, y + 0.12 * r, x - 0.81 * r, y);
  c.quadraticCurveTo(x - 0.1 * r, y - 0.12 * r, x, y - r);
  c.fill();
}
function fit(c, ratio) {
  const w = c.canvas.clientWidth,
    h = c.canvas.clientHeight;
  c.canvas.width = w * ratio;
  c.canvas.height = h * ratio;
  c.setTransform(ratio, 0, 0, ratio, 0, 0);
  c.lineJoin = c.lineCap = 'round';
  c.imageSmoothingQuality = 'high';
  return [w, h];
}
class Atmosphere {
  constructor(el) {
    this.c = el.getContext('2d');
    this.dust = Array.from({ length: 155 }, () => ({
      x: Math.random(),
      y: Math.random(),
      phase: Math.random() * TAU,
      r: Math.random() ** 2,
      rate: Math.random() + 0.5,
    }));
    this.resize();
  }
  resize() {
    [this.w, this.h] = fit(this.c, Math.min(devicePixelRatio, 2));
  }
  draw(t) {
    const { w, h, c } = this;
    c.clearRect(0, 0, w, h);
    for (let i = 0; i < this.dust.length; i++) {
      const d = this.dust[i],
        firefly = d.y > 0.59;
      const phase = t * d.rate + d.phase,
        p = 0.52 + 0.48 * Math.cos(phase);
      const x = d.x * w + Math.cos(phase * 0.32) * (firefly ? 16 : 1);
      const y = d.y * h + Math.sin(phase * 0.52) * (firefly ? 17 : 1);
      const r = (0.75 + d.r * 1.45) * (0.55 + 0.45 * p);
      c.globalAlpha = p * 0.83;
      if (i % 8 === 0) glint(c, x, y, r * 3, '#fff6cf');
      else oval(c, x, y, r * 0.88, r * 0.88, firefly ? '#ffde81' : '#c8eaff');
      if (d.r > 0.5) glow(c, x, y, r * 5, firefly ? '#ffbc3d88' : '#8bcfff70');
    }
    const m = (t + 1) % 8;
    if (m < 1.65) {
      const x = w * (0.21 + 0.6 * Math.abs(Math.cos(Math.floor((t + 1) / 8) * 4))) - m * 192,
        y = 15 + m * 92;
      c.globalAlpha = Math.sin((m / 1.65) * Math.PI) * 0.92;
      const grad = c.createLinearGradient(x, y, x + 145, y - 69);
      grad.addColorStop(0, '#ffe697');
      grad.addColorStop(1, '#dbedff00');
      path(
        c,
        [
          [x, y],
          [x + 145, y - 69],
        ],
        null,
        grad,
        1.5,
      );
      glow(c, x, y, 9, '#ffc872bb');
      glint(c, x, y, 3, '#fffbd2');
    }
    c.globalAlpha = 1;
  }
}

// All world coordinates use one stone width as the unit.
export class IsoView {
  constructor(canvas) {
    this.canvas = canvas;
    this.c = canvas.getContext('2d');
    this.sky = new Atmosphere(document.querySelector('#skyFX'));
    this.fx = [];
    this.hover = -1;
    this.hint = -1;
    this.resize();
    this.frame = this.frame.bind(this);
    requestAnimationFrame(this.frame);
  }
  resize() {
    [this.w, this.h] = fit(this.c, Math.min(2.5, Math.max(1.4, window.devicePixelRatio)));
    this.sky.resize();
    if (!this.board || !this.h) return;
    const { w, h, board: b } = this;
    this.pitch = 0.292 + 0.084 * clamp((h / w - 0.54) * 1.45);
    const ts = b.tiles,
      xs = ts.map((t) => t.u / 2),
      ys = ts.map((t) => t.v * this.pitch);
    const left = Math.min(...xs) - 0.5,
      right = Math.max(...xs) + 0.5;
    const top = Math.min(
      ...ts.map(
        (t, i) =>
          ys[i] -
          (t.type === 'G' ? 0.65 : t.type === 'S' ? 0.56 : Isles.isStar(t.type) ? 0.41 : this.pitch),
      ),
    );
    const bottom = Math.max(...ys) + this.pitch * 1.52;
    this.unit = Math.min(
      (h * (h < 300 ? 0.91 : 0.84)) / (bottom - top),
      (w * (w < 930 ? 0.945 : Math.min(0.78, 0.65 + Math.max(0, h / w - 0.49)))) / (right - left),
      w * 0.28,
    );
    this.ox = (w - this.unit * (left + right)) / 2;
    this.oy = (h - this.unit * (top + bottom)) / 2;
    this.points = ts.map((t, i) => ({ x: xs[i], y: ys[i] }));
  }
  load(b, s) {
    this.board = b;
    this.order = [...b.tiles].sort((a, b) => a.v - b.v);
    this.face = b.tiles[b.exit].u < b.tiles[s.pos].u ? -1 : 1;
    this.fx = [];
    this.since = performance.now();
    this.sync(s);
    this.resize();
  }
  sync(s) {
    this.state = s;
    this.jump = null;
    this.petAt = 0;
    this.hover = this.hint = -1;
    this.cursor(false);
    this.valid = Isles.choices(this.board, s);
  }
  cursor(active) {
    this.canvas.style.cursor = active ? 'pointer' : 'default';
  }
  pick(x, y) {
    if (this.w !== this.canvas.clientWidth || this.h !== this.canvas.clientHeight) this.resize();
    const point = this.canvas.getBoundingClientRect();
    const sx = (x - point.left - this.ox) / this.unit;
    const sy = (y - point.top - this.oy) / this.unit;
    const s = this.state;
    const hero = this.points[s.pos];
    if (Math.abs(sx - hero.x) < 0.207 && sy > hero.y - 0.44 && sy < hero.y + 0.08) return s.pos;
    let best = -1,
      dist = 1.09;
    // Prioritise a star or arch that projects above the tile it occupies.
    for (const t of this.order) {
      if (s.broken & t.bit || s.pos === t.id) continue;
      const p = this.points[t.id],
        dx = sx - p.x,
        dy = sy - p.y;
      let test = Math.abs(dx * 2) + Math.abs(dy / this.pitch);
      if (t.type === 'G' && Math.abs(dx) < 0.24 && dy > -0.53 && dy < 0) test = Math.min(0.42, test);
      if (Isles.isStar(t.type) && Math.hypot(dx, dy + 0.19) < 0.15) test = Math.min(0.43, test);
      if (test < dist) {
        dist = test;
        best = t.id;
      }
    }
    return best;
  }
  burst(id, col = '#ffdc70', n = 24, delay = 0) {
    if (reduced.matches) return;
    for (let k = 0; k < n; k++) {
      const a = Math.random() * TAU,
        speed = 0.12 + Math.random() * 0.42;
      this.fx.push({
        id,
        col,
        at: performance.now() + delay,
        life: 420 + Math.random() * 440,
        dx: Math.cos(a) * speed,
        dy: Math.sin(a) * speed - 0.38,
        size: 0.009 + Math.random() * 0.032,
      });
    }
  }
  animate(old, s, target, back = false) {
    this.sync(s);
    const b = this.board,
      warp = b.tiles[target].twin != null;
    const dest = back ? s.pos : target;
    this.face = Math.sign(b.tiles[dest].u - b.tiles[old.pos].u) || this.face;
    const duration = reduced.matches ? 35 : warp ? 470 : back ? 190 : 245;
    this.jump = { old, target, warp, back, duration, start: performance.now() };
    if (warp) this.burst(dest, '#dab8ff', 30, duration * 0.4);
    if (!back && old.count < s.count) this.burst(s.pos, '#ffdf75', 32, duration * 0.63);
    if (b.tiles[s.pos].type === '!') this.burst(s.pos, '#ffede2', 24, duration * 0.7);
    return duration;
  }
  frame(now) {
    requestAnimationFrame(this.frame);
    if (!this.board || !this.unit || document.hidden) return;
    const slow = !!document.querySelector('dialog[open]');
    if (now - this.last < (slow ? 75 : reduced.matches ? 31 : 14)) return;
    this.last = now;
    const t = reduced.matches ? 0 : now / 1000;
    if (now - (this.skyTime || 0) > 38 || !this.skyTime) {
      this.sky.draw(t);
      this.skyTime = now;
    }
    const { c, unit: w, state: s, board: b } = this;
    c.clearRect(0, 0, this.w, this.h);
    c.save();
    c.translate(this.ox, this.oy);
    c.scale(w, w);
    const j = this.jump,
      progress = j ? clamp((now - j.start) / j.duration) : 1;
    const intro = reduced.matches ? 1 : clamp((now - this.since) / 460);
    const drops = [],
      items = [];
    for (const tile of this.order) {
      const { id, bit } = tile,
        p = this.points[id],
        gone = !!(s.broken & bit);
      const wasGone = j && !!(j.old.broken & bit);
      if (gone && (!j || wasGone || progress >= 1)) continue;
      let fall = 0;
      if (gone) fall = clamp((progress - 0.18) / 0.82);
      if (!gone && wasGone) fall = 1 - progress;
      const arrival = ease(clamp(intro * 1.45 - 0.38 * (tile.v / 10)));
      const alpha = arrival * (1 - fall * fall),
        drop = fall * fall * 0.68 + (1 - arrival) * 0.26;
      const hover = this.hover === id && this.valid.includes(id);
      const entry = { tile, x: p.x, y: p.y + drop - (hover ? 0.02 : 0), alpha, fall };
      (fall > 0 ? drops : items).push(entry);
    }
    for (const v of [...drops, ...items]) {
      c.save();
      c.translate(v.x, v.y);
      c.globalAlpha = v.alpha;
      this.stone(v.tile, t, v.fall);
      c.restore();
    }
    for (const { tile, x, y, alpha } of items) {
      const { id, type } = tile;
      c.save();
      c.translate(x, y);
      c.globalAlpha = alpha;
      if (type === 'G') this.portal(t, s.count === b.stars.length);
      if (Isles.isStar(type) && (id !== s.pos || (j && !j.back && progress < 0.68)))
        this.star(t, id, type, Isles.asleep(tile, s));
      if (this.hint === id) this.arrow(t, type);
      c.restore();
    }
    if (this.hint >= 0) {
      const p = this.points[s.pos],
        q = this.points[this.hint];
      c.save();
      c.setLineDash([0.028, 0.035]);
      c.lineDashOffset = -t * 0.13;
      path(
        c,
        [
          [p.x, p.y - 0.03],
          [q.x, q.y - 0.03],
        ],
        null,
        '#fff499',
        0.018,
      );
      c.restore();
    }
    const hero = this.points[s.pos];
    let x = hero.x,
      y = hero.y,
      bounce = 0,
      show = 1;
    if (j) {
      const a = this.points[j.old.pos],
        m = this.points[j.target];
      let from = a,
        to = hero,
        u = progress;
      if (j.warp) {
        if (!j.back) {
          to = m;
          u = clamp(progress * 1.85);
          show = clamp(Math.abs(progress - 0.62) * 5);
          if (progress > 0.62) to = hero;
        } else {
          from = m;
          u = clamp((progress - 0.4) / 0.6);
          show = clamp(Math.abs(progress - 0.36) * 5);
          if (progress < 0.36) from = a;
        }
      }
      x = mix(from.x, to.x, ease(u));
      y = mix(from.y, to.y, ease(u));
      bounce = 4 * u * (1 - u) * 0.17;
      if (progress === 1) this.jump = null;
    }
    if (s.pos === b.exit && this.wonAt) show *= 1 - ease(clamp((now - this.wonAt) / 360));
    c.save();
    c.translate(x, y);
    c.globalAlpha = show * ease(intro);
    const pet = this.petAt ? clamp((now - this.petAt) / 1040) : 1;
    const hop = reduced.matches ? 0 : Math.max(0, Math.sin(Math.min(1, pet * 3) * Math.PI) * 0.088);
    this.fox(t, bounce + hop);
    if (pet < 1) {
      c.globalAlpha = 1 - ease(clamp((pet - 0.62) / 0.38));
      for (let i = -1; i <= 1; i++) {
        c.save();
        c.translate(i * (0.1 + pet * 0.06), -0.57 - (i === 0 ? 0.25 : 0.145) * pet);
        c.scale(i === 0 ? 0.064 : 0.042, i === 0 ? 0.064 : 0.042);
        c.fillStyle = i === 0 ? '#ff81a0' : '#ffb4c4';
        c.lineWidth = 0.13;
        c.strokeStyle = '#fff4ce';
        c.beginPath();
        c.moveTo(0, 0.86);
        c.bezierCurveTo(-1.86, -0.6, -0.54, -1.3, 0, -0.56);
        c.bezierCurveTo(0.54, -1.3, 1.86, -0.6, 0, 0.86);
        c.fill();
        c.stroke();
        c.restore();
      }
    }
    c.restore();
    this.fx = this.fx.filter((f) => now < f.at + f.life);
    for (const f of this.fx) {
      if (now < f.at) continue;
      const k = (now - f.at) / f.life,
        p = this.points[f.id],
        a = 1 - (1 - k) ** 2;
      const x = p.x + f.dx * a,
        y = p.y - 0.19 + f.dy * a + k * k * 0.52;
      c.globalAlpha = 1 - k;
      glint(c, x, y, f.size * (1 - k * 0.6), f.col);
    }
    c.restore();
  }
  mechanism(tile, sleeping, t) {
    const c = this.c,
      k = tile.type;
    c.save();
    if (tile.wind >= 0) {
      const right = tile.wind < 2;
      c.rotate(Math.atan2([-1, 1, 1, -1][tile.wind] * this.pitch, right ? 0.5 : -0.5));
      const marker = [
        [-0.155, -0.028],
        [0, -0.028],
        [0, -0.087],
        [0.152, 0],
        [0, 0.087],
        [0, 0.028],
        [-0.155, 0.028],
      ];
      path(c, marker, '#fffacc', '#165644', 0.016);
      path(
        c,
        [
          [0.088, -0.088],
          [0.221, 0],
          [0.088, 0.088],
        ],
        null,
        '#baffed',
        0.022,
      );
    } else if (k === 'x') {
      // Both ice slabs carry the same six-sided snowflake.
      glow(c, 0, 0, 0.24, '#73e4ff');
      for (let i = 0; i < 6; i++) {
        c.rotate(TAU / 6);
        path(
          c,
          [
            [0, 0],
            [0, 0.144],
          ],
          null,
          '#f0fdff',
          0.021,
        );
        path(
          c,
          [
            [-0.04, 0.11],
            [0, 0.071],
            [0.04, 0.11],
          ],
          null,
          '#fff',
          0.015,
        );
      }
      for (const side of [-1, 1])
        path(
          c,
          [
            [side * 0.15, 0.04],
            [side * 0.22, -0.055],
            [side * 0.236, -0.02],
            [side * 0.326, -0.055],
          ],
          null,
          '#cdfaff',
          0.012,
        );
    } else if (k === 'K') {
      glow(c, 0, 0, 0.25, '#ffbf53');
      c.rotate(-0.49);
      oval(c, -0.093, 0, 0.073, 0.073, '#854025', '#fff094', 0.035);
      path(
        c,
        [
          [-0.018, 0],
          [0.156, 0],
          [0.156, 0.06],
        ],
        null,
        '#fff39f',
        0.039,
      );
      path(
        c,
        [
          [0.087, 0],
          [0.087, 0.048],
        ],
        null,
        '#fff39f',
        0.027,
      );
      glint(c, -0.14, -0.055, 0.042 + 0.014 * Math.sin(t * 3), '#fff');
    } else if (k === 'L') {
      const x = sleeping ? 0 : 0.128;
      c.lineWidth = 0.033;
      c.strokeStyle = sleeping ? '#ffe2a2' : '#c2fff6';
      c.beginPath();
      c.arc(x, -0.043, 0.064, Math.PI, TAU);
      c.lineTo(x + 0.064, 0.012);
      c.stroke();
      path(
        c,
        [
          [x - 0.064, -0.043],
          [x - 0.064, 0.012],
        ],
        null,
        c.strokeStyle,
        0.033,
      );
      c.beginPath();
      c.roundRect(-0.11, -0.023, 0.22, 0.144, 0.025);
      c.fillStyle = sleeping ? '#ffcb75' : '#acffee';
      c.fill();
      oval(c, 0, 0.029, 0.028, 0.028, '#4b3547');
      path(
        c,
        [
          [0, 0.03],
          [0, 0.077],
        ],
        null,
        '#4b3547',
        0.021,
      );
    } else if ('23'.includes(k)) {
      oval(
        c,
        0,
        0,
        0.189,
        0.131,
        sleeping ? '#151e42' : '#4e4028',
        sleeping ? '#a9c8f7' : '#ffec90',
        0.013,
      );
      glint(c, -0.083, 0, 0.067, '#ffda70');
      c.scale(0.01, 0.01);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = 'bold 19px Arial';
      c.fillStyle = '#fff5c7';
      c.fillText(k, 4, 0.5);
    }
    c.restore();
  }
  stone(tile, t, fall) {
    const { c, state: s } = this,
      { type, id } = tile;
    const can = this.valid.includes(id),
      hot = can && id === this.hover,
      hint = id === this.hint;
    const sleeping = Isles.asleep(tile, s),
      strong = !!(s.double & tile.bit);
    const a = this.pitch,
      edge = 0.466,
      dy = a * 0.917;
    const pulse = 0.5 + 0.5 * Math.sin(t * 3 - id * 0.1);
    const diamond = [
      [0, -dy],
      [edge, 0],
      [0, dy],
      [-edge, 0],
      [0, -dy],
    ];
    c.save();
    if (sleeping) c.globalAlpha *= 0.38;
    if (!fall)
      path(
        c,
        [
          [0, -dy + 0.1],
          [0.476, 0.13],
          [0, dy + 0.16],
          [-0.476, 0.13],
        ],
        '#00112c88',
      );
    if (pictures.tile.complete) c.drawImage(pictures.tile, -0.486, -a * 0.976, 0.972, 2.43 * a);
    if (!fall) {
      let tint =
        tile.wind >= 0
          ? '#108662ce'
          : type === 'x'
            ? '#2999c2de'
            : type === 'K'
              ? '#c77533ce'
              : type === 'L'
                ? sleeping
                  ? '#843b32'
                  : '#2f937edd'
                : '23'.includes(type)
                  ? '#65408bcf'
                  : type === 'o' && strong
                    ? '#06b49bc9'
                    : type === 'p'
                      ? '#7129c7bb'
                      : type === 'q'
                        ? '#d7388dc9'
                        : type === '!'
                          ? '#21499ee0'
                          : type === '+'
                            ? '#d78033d4'
                            : type === '-'
                              ? '#653abae8'
                              : type === 'G'
                                ? '#30d3cc5e'
                                : id === s.pos
                                  ? '#91edffa8'
                                  : can
                                    ? '#62f4f89e'
                                    : '#19427745';
      path(c, diamond, tint);
      if (can || hot || hint || id === s.pos) {
        c.save();
        c.shadowColor = hint ? '#ffbb28' : hot ? '#ffffff' : '#30edff';
        c.shadowBlur = (hot || hint ? 0.074 : 0.036) * this.unit;
        path(
          c,
          diamond,
          hint ? '#ffd95c91' : hot ? '#e6ffff69' : null,
          hint ? '#fff29b' : hot ? '#ffffff' : id === s.pos ? '#f7f5d3' : '#a7ffff',
          hint ? 0.027 : hot ? 0.021 : 0.013,
        );
        c.restore();
      }
    }
    c.restore();
    if (fall) return;
    if (type === 'o' && strong) {
      oval(c, 0, 0, 0.23, 0.116, '#005c7799', '#99ffea', 0.012);
      oval(c, 0, 0, 0.193, 0.092, null, '#a1f9e8', 0.007);
      path(
        c,
        [
          [-0.054, -0.051],
          [-0.054, 0.05],
        ],
        null,
        '#e4fffc',
        0.032,
      );
      path(
        c,
        [
          [0.054, -0.051],
          [0.054, 0.05],
        ],
        null,
        '#e4fffc',
        0.032,
      );
    } else if (type === 'p' || type === 'q') this.vortex(t, type);
    else if (type === '+' || type === '-' || type === '!') this.phaseIcon(type, sleeping);
    else this.mechanism(tile, sleeping, t);
    if (!hint && can && (type === '.' || type === 'S' || (type === 'o' && !strong))) {
      const p = this.points[id],
        cur = this.points[s.pos];
      const angle = Math.atan2(p.y - cur.y, p.x - cur.x);
      c.save();
      c.rotate(angle);
      c.translate(0.01 + pulse * 0.013, 0);
      c.shadowBlur = this.unit * 0.032;
      c.shadowColor = '#005883';
      for (const i of [-0.06, 0.012])
        path(
          c,
          [
            [i, -0.067],
            [i + 0.059, 0],
            [i, 0.067],
          ],
          null,
          '#fffef4',
          0.027,
        );
      c.restore();
    }
  }
  phaseIcon(k, off) {
    const c = this.c;
    c.save();
    if (off) c.globalAlpha *= 0.47;
    if (k === '!') {
      oval(c, 0, 0, 0.225, 0.139, '#11294ca3', '#c2eeff', 0.008);
      c.translate(-0.084, 0);
      c.scale(0.78, 0.78);
    }
    if (k !== '-') {
      oval(c, 0, 0, 0.063, 0.063, '#ffef99', '#fff7b6');
      for (let i = 0; i < 8; i++) {
        c.rotate(TAU / 8);
        path(
          c,
          [
            [0, 0.088],
            [0, 0.128],
          ],
          null,
          '#fff1a3',
          0.019,
        );
      }
    }
    if (k === '+') {
      c.restore();
      return;
    }
    if (k === '!') c.translate(0.222, 0);
    c.fillStyle = '#e9e6ff';
    c.beginPath();
    c.moveTo(0.026, -0.112);
    c.bezierCurveTo(-0.18, -0.117, -0.136, 0.169, 0.056, 0.094);
    c.lineTo(0.111, 0.041);
    c.bezierCurveTo(-0.012, 0.067, -0.05, -0.067, 0.026, -0.112);
    c.fill();
    c.restore();
  }
  vortex(t, type) {
    const c = this.c;
    const col = type === 'p' ? '#ccacff' : '#ffafea';
    c.save();
    c.scale(1, 0.56);
    glow(c, 0, 0, 0.33, col, 0.98);
    oval(c, 0, 0, 0.201, 0.201, '#251048', '#ffefff', 0.012);
    c.rotate(t * 1.6);
    for (let k = 0; k < 3; k++) {
      c.rotate(TAU / 3);
      c.beginPath();
      c.moveTo(0.196, 0);
      c.quadraticCurveTo(0.08, -0.208, -0.025, 0.047);
      c.quadraticCurveTo(0.066, -0.12, 0.196, 0);
      c.fillStyle = col;
      c.fill();
    }
    c.restore();
  }
  star(t, id, type, blocked) {
    const c = this.c,
      f = t * 2.2 + id * 1.4;
    c.save();
    c.scale(1, 0.48);
    glow(c, 0, 0, 0.35, '#ffc34a', 0.92);
    oval(c, 0, 0, 0.152, 0.152, '#ffd85b3d', '#ffef88b8', 0.008);
    oval(c, 0, 0, 0.111, 0.111, null, '#fffbe294', 0.005);
    c.restore();
    c.save();
    c.translate(0, -0.19 + 0.017 * Math.sin(f));
    const opacity = c.globalAlpha;
    if (blocked) c.globalAlpha *= 0.44;
    glow(c, 0, 0, 0.33, '#ffbd29', 0.73);
    glow(c, 0, 0, 0.229, '#ffbf0e', 0.98);
    c.rotate(0.092 * Math.cos(f * 0.83));
    const coords = Array.from({ length: 10 }, (_, i) => {
      const a = (i * TAU) / 10,
        r = i % 2 ? 0.076 : 0.146;
      return [Math.sin(a) * r, -Math.cos(a) * r];
    });
    path(c, coords, '#ffc427', '#e58a29', 0.024);
    const faces = [
      '#fff68a',
      '#ffdb45',
      '#ffef85',
      '#ffaf21',
      '#ffd12d',
      '#ffed64',
      '#ffb31f',
      '#ffd636',
      '#ffef82',
      '#fffab4',
    ];
    coords.forEach((p, i) => path(c, [[0, -0.006], p, coords[(i + 1) % 10]], faces[i]));
    path(c, [...coords, coords[0]], null, '#fff7b0', 0.012);
    glow(c, -0.036, -0.052, 0.089, '#fffed4', 0.84);
    glint(c, -0.065, -0.052, 0.034, '#fff');
    if (type !== '*') {
      c.save();
      c.globalAlpha = opacity;
      oval(c, 0, 0, 0.089, 0.089, blocked ? '#364a71' : '#9e4c18', '#fffbdc', 0.009);
      c.scale(0.01, 0.01);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = 'bold 15px Arial';
      c.fillStyle = '#fff';
      c.fillText('ABC'.indexOf(type) + 1, 0, 1);
      c.restore();
    }
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4 + id * 0.7 + t * 0.12,
        p = 0.5 + 0.5 * Math.cos(f * 1.6 + i * 2.1);
      glint(c, 0.192 * Math.cos(a), 0.158 * Math.sin(a), 0.006 + 0.026 * p, '#fff7a4');
    }
    c.restore();
  }
  portal(t, open) {
    const c = this.c;
    c.save();
    c.scale(1, 0.32);
    glow(c, 0, 0.1, 0.37, '#002749', 0.97);
    c.restore();
    glow(c, 0, -0.226, 0.47, open ? '#43fff0' : '#95f4ff', open ? 0.84 : 0.34);
    if (pictures.portal.complete) c.drawImage(pictures.portal, -0.358, -0.59, 0.716, 0.716);
    c.save();
    c.globalCompositeOperation = 'lighter';
    glow(c, 0, -0.031, 0.207, open ? '#fff9be' : '#68f6ef', open ? 0.81 : 0.37);
    if (open) glow(c, 0, -0.169, 0.244, '#50dfff', 0.72);
    c.restore();
    glint(c, 0.004, -0.437, 0.044 + 0.032 * Math.sin(t * 2), '#fffdd5');
    for (let k = 1; k < 14; k++) {
      const p = (t * 0.28 + k * 0.381) % 1;
      const dx = 0.147 * Math.cos(k * 17.1 + t * 0.56);
      glint(
        c,
        dx,
        -0.03 - p * (open ? 0.66 : 0.27),
        (0.017 + Math.sin(k * 8) * 0.011) * Math.sin(p * Math.PI),
        '#ecfff5',
      );
    }
  }
  fox(t, jump) {
    const c = this.c;
    c.save();
    c.scale(this.face, 1);
    c.save();
    c.scale(1, 0.4);
    glow(c, 0.012, 0.07, 0.279, '#042051', 0.82 - jump);
    glow(c, 0.024, 0.09, 0.166, '#000d35', 0.58 - jump * 2.8);
    c.restore();
    glow(c, 0.008, -0.17, 0.36, '#ffedba', 0.42);
    const size = this.w < 700 ? 0.65 : 0.595;
    if (pictures.fox.complete)
      c.drawImage(
        pictures.fox,
        -size * 0.53,
        -size * 0.849 - jump + 0.006 * Math.sin(t * 2.65),
        size,
        size,
      );
    glint(
      c,
      size * 0.19,
      -size * 0.512 - jump + 0.006 * Math.sin(t * 2.65),
      0.012 + 0.011 * Math.sin(4 * t),
      '#fff5c4',
    );
    c.restore();
  }
  arrow(t, type) {
    const y = (type === 'G' ? -0.63 : Isles.isStar(type) ? -0.39 : -0.18) + 0.022 * Math.sin(5 * t);
    const c = this.c;
    c.save();
    c.translate(0, y);
    glow(c, 0, 0, 0.205, '#ffd800');
    path(
      c,
      [
        [-0.096, -0.063],
        [0, 0.04],
        [0.096, -0.063],
        [0.058, -0.097],
        [0, -0.04],
        [-0.058, -0.097],
      ],
      '#ffe371',
      '#9d5200',
      0.01,
    );
    c.restore();
  }
}
