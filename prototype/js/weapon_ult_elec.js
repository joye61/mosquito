'use strict';
/* 武器大招 · 电系：第二轮重做
   - 全部世界锚定到释放时矩形 [U.ox,U.ox+W]×[U.oy,U.oy+H]
   - 只在本文件内实现，不改核心
   - 视觉强调街机式大体量、持续余波与节拍重击 */

const WEL_SW_CFG = [
  { rounds: 6, cycle: .92, charge: .20, sky: 0, size: 52, finale: 0 },
  { rounds: 6, cycle: .90, charge: .20, sky: 0, size: 56, finale: 0 },
  { rounds: 7, cycle: .86, charge: .18, sky: 0, size: 60, finale: 0 },
  { rounds: 7, cycle: .84, charge: .18, sky: 0, size: 64, finale: 0 },
  { rounds: 7, cycle: .82, charge: .16, sky: 1, size: 68, finale: 0 },
  { rounds: 8, cycle: .78, charge: .16, sky: 1, size: 72, finale: 0 },
  { rounds: 8, cycle: .76, charge: .15, sky: 2, size: 78, finale: 0 },
  { rounds: 9, cycle: .72, charge: .15, sky: 2, size: 84, finale: 0 },
  { rounds: 9, cycle: .70, charge: .15, sky: 2, size: 90, finale: 10 },
];
const WEL_TH_CFG = [
  { rings: 3, gap: .36, barrageDur: 2.3, barrageRate: 6, pillarR: 102, coreR: 210, passes: 1 },
  { rings: 3, gap: .35, barrageDur: 2.4, barrageRate: 6, pillarR: 108, coreR: 216, passes: 1 },
  { rings: 3, gap: .33, barrageDur: 2.5, barrageRate: 7, pillarR: 114, coreR: 222, passes: 1 },
  { rings: 4, gap: .31, barrageDur: 2.6, barrageRate: 7, pillarR: 120, coreR: 228, passes: 1 },
  { rings: 4, gap: .29, barrageDur: 2.7, barrageRate: 8, pillarR: 126, coreR: 236, passes: 2 },
  { rings: 4, gap: .28, barrageDur: 2.8, barrageRate: 8, pillarR: 132, coreR: 244, passes: 2 },
  { rings: 5, gap: .26, barrageDur: 2.9, barrageRate: 9, pillarR: 138, coreR: 252, passes: 2 },
  { rings: 5, gap: .25, barrageDur: 3.0, barrageRate: 9, pillarR: 144, coreR: 262, passes: 2 },
  { rings: 5, gap: .24, barrageDur: 3.1, barrageRate: 10, pillarR: 150, coreR: 276, passes: 2 },
];
const WEL_LS_CFG = [
  { beams: 1, hw: 20, speed: 640, trail: 1.0, fwd: 3.4 },
  { beams: 1, hw: 22, speed: 660, trail: 1.1, fwd: 3.6 },
  { beams: 2, hw: 23, speed: 690, trail: 1.2, fwd: 3.8 },
  { beams: 2, hw: 24, speed: 720, trail: 1.3, fwd: 4.0 },
  { beams: 2, hw: 25, speed: 750, trail: 1.45, fwd: 4.2 },
  { beams: 3, hw: 26, speed: 780, trail: 1.55, fwd: 4.4 },
  { beams: 3, hw: 27, speed: 810, trail: 1.65, fwd: 4.5 },
  { beams: 4, hw: 28, speed: 850, trail: 1.75, fwd: 4.6 },
  { beams: 5, hw: 30, speed: 890, trail: 1.9, fwd: 4.7 },
];
const WEL_FN_CFG = [
  { lines: 1, passes: 4, hw: 38, sweep: .92 },
  { lines: 2, passes: 4, hw: 42, sweep: .90 },
  { lines: 3, passes: 4, hw: 46, sweep: .88 },
  { lines: 3, passes: 4, hw: 50, sweep: .86 },
  { lines: 6, passes: 5, hw: 56, sweep: .82 },
  { lines: 6, passes: 5, hw: 60, sweep: .80 },
  { lines: 6, passes: 5, hw: 64, sweep: .78 },
  { lines: 6, passes: 6, hw: 68, sweep: .76 },
  { lines: 6, passes: 6, hw: 72, sweep: .74 },
];
const WEL_VIS_CFG = [
  { hero: 1, area: 1, beam: 1, glow: 1, density: 1, flash: 1, lattice: 1, debris: 1, trail: 1 },
  { hero: 1, area: 1, beam: 1, glow: 1, density: 1, flash: 1, lattice: 1, debris: 1, trail: 1 },
  { hero: 1, area: 1, beam: 1, glow: 1, density: 1, flash: 1, lattice: 1, debris: 1, trail: 1 },
  { hero: .92, area: .9, beam: .92, glow: .88, density: .94, flash: .9, lattice: .9, debris: .92, trail: .94 },
  { hero: .66, area: .68, beam: .7, glow: .76, density: .84, flash: .72, lattice: .82, debris: .78, trail: .82 },
  { hero: .62, area: .64, beam: .66, glow: .72, density: .76, flash: .66, lattice: .74, debris: .72, trail: .74 },
  { hero: .58, area: .6, beam: .62, glow: .68, density: .68, flash: .6, lattice: .66, debris: .64, trail: .64 },
  { hero: .55, area: .57, beam: .58, glow: .64, density: .6, flash: .54, lattice: .58, debris: .58, trail: .56 },
  { hero: .52, area: .55, beam: .54, glow: .6, density: .54, flash: .48, lattice: .52, debris: .52, trail: .5 },
];

function welWX(U, x) { return U.ox + x; }
function welWY(U, y) { return U.oy + y; }
function welLerp(a, b, t) { return a + (b - a) * t; }
function welSeed(U, a, b = 0) { return wultRand((U.seed || 0) * .173 + a, b); }
function welVis(T) { return WEL_VIS_CFG[Math.max(0, Math.min(WEL_VIS_CFG.length - 1, T - 1))]; }
function welHeroSize(T, size, cap = 110, floor = 0) { return clamp(size * welVis(T).hero, floor, cap); }
function welBeamSize(T, size, cap = 110, floor = 0) { return clamp(size * welVis(T).beam, floor, cap); }
function welAreaSize(T, size, cap = 190, floor = 0) { return clamp(size * welVis(T).area, floor, cap); }
function welGlowSize(T, size) { return Math.min(120, size * welVis(T).glow); }
function welCount(T, n, floor = 1) { return Math.max(floor, Math.round(n * welVis(T).density)); }
function welFlashAlpha(T, alpha, cap = .15) { return Math.min(cap, alpha * welVis(T).flash); }
function welDebrisN(U, count) { return Math.max(4, Math.round(count * welVis(U.T).debris)); }
function welClampLocal(x, y, pad = 0) {
  return { x: clamp(x, pad, W - pad), y: clamp(y, pad, H - pad) };
}
function welSource(U) { return { x: welWX(U, U.px), y: welWY(U, U.py - 8) }; }
function welLocalEnemy(U, e) { return { x: e.x - U.ox, y: e.y - U.oy - e.r * .12 }; }
function welArcPoint(j, t) {
  const u = clamp((t - j.t0) / Math.max(.001, j.t1 - j.t0), 0, 1);
  const p = wultSmooth(u);
  return {
    x: welLerp(j.x0, j.x1, p),
    y: welLerp(j.y0, j.y1, p) - j.arc * Math.sin(Math.PI * p) + j.drop * Math.max(0, u - .76) * 2.2,
    p
  };
}
function welPal(T, lane = 0, phase = 0) {
  const base = [
    { outer: '#63a8ff', alt: '#b6e3ff', dark: '#172338', scorch: '#465168' },
    { outer: '#4f8dff', alt: '#d0efff', dark: '#172338', scorch: '#465168' },
    { outer: '#40d9ff', alt: '#abfff7', dark: '#14333c', scorch: '#476663' },
    { outer: '#34e4cf', alt: '#befff7', dark: '#14333c', scorch: '#476663' },
    { outer: '#8c6dff', alt: '#d9cfff', dark: '#23193b', scorch: '#5b4a61' },
    { outer: '#c56eff', alt: '#ffd4ff', dark: '#2c1a40', scorch: '#6a4e66' },
    { outer: '#ff78d7', alt: '#ffd3f1', dark: '#321d41', scorch: '#6f5267' },
  ][Math.min(6, T - 1)];
  if (T === 8) {
    const h = (phase * 130 + lane * 46) % 360;
    return { outer: hslHex(h, 100, 66), alt: hslHex(h + 42, 100, 74), dark: '#231d3c', scorch: '#6b5d53', core: '#ffffff' };
  }
  if (T >= 9) {
    const flip = (lane + Math.floor(phase * 7)) % 2 === 0;
    return { outer: flip ? '#ffd54f' : '#62d6ff', alt: flip ? '#62d6ff' : '#ffe082', dark: '#2b1f3f', scorch: '#756548', core: '#ffffff' };
  }
  return { outer: base.outer, alt: base.alt, dark: base.dark, scorch: base.scorch, core: '#ffffff' };
}
function welDrawCloudBand(U, l, T, flash = 0, storm = 0) {
  const ox = U.ox, oy = U.oy, pal = welPal(T, 0, FX.t * .08), vis = welVis(T);
  const rows = Math.max(2, Math.round((3 + (T >= 5 ? 1 : 0) + storm) * (.82 + vis.density * .18)));
  const cols = Math.max(10, Math.round((16 + storm * 4) * (.78 + vis.density * .22)));
  for (let row = 0; row < rows; row++) {
    const yy = oy + 42 + row * 38 + Math.sin(FX.t * .5 + row) * 6;
    for (let i = -1; i <= cols + 1; i++) {
      const x = ox + i / cols * W + Math.sin(FX.t * .28 + i * .44 + row) * 16;
      const s = Math.min(70, (44 + row * 10 + (i % 3) * 7 + storm * 5) * (.82 + vis.hero * .18));
      const dark = mixColor('#0a0f18', pal.dark, .55 + .08 * Math.sin(i + row));
      wcube(l, x, yy, s, dark, .96, 'stone');
      wcube(l, x - s * .22, yy + s * .12, s * .74, mixColor(dark, '#000000', .26), .9, 'stone');
      wcube(l, x + s * .18, yy - s * .1, s * .54, mixColor(dark, '#ffffff', .06), .86, 'stone');
      if (flash > .08 && ((i + row) % 2 === 0)) {
        const a = Math.min(.18, flash * vis.flash * (.42 + .58 * (.5 + .5 * Math.sin(FX.t * 18 + i * 1.7 + row))));
        wcube(l, x + Math.sin(i * 3 + row) * s * .16, yy, Math.min(32, s * .24), T >= 9 ? '#fff1a8' : '#ffe082', a, 'spark', 'add');
      }
    }
  }
}
function welDrawHead(l, x, y, size, pal, alpha, seed = 0) {
  if (alpha <= .01) return;
  size = Math.min(110, size);
  glow(l, x, y, Math.min(120, size * 1.08), pal.outer, Math.min(.18, alpha * .14));
  wcube(l, x, y, size, pal.outer, alpha, 'spark', 'add', Math.sin(FX.t * 3 + seed) * .12);
  wcube(l, x, y - size * .04, Math.min(70, size * .48), pal.core || '#ffffff', Math.min(.84, alpha * .82), 'spark', 'add');
  for (let i = 0; i < 6; i++) {
    const a = FX.t * 4.2 + seed * .17 + i * TAU / 6;
    wcube(l, x + Math.cos(a) * size * .64, y + Math.sin(a) * size * .38 - size * .1, Math.min(36, Math.max(8, size * .2)), i % 2 ? pal.alt : pal.outer, alpha * .62, 'spark', 'add');
  }
}
function welImpact(U, x, y, R, pal, o = {}) {
  const flash = o.flash ? [o.flash[0], welFlashAlpha(U.T, o.flash[1] || 0, .15)] : null;
  wslam(x, y, welAreaSize(U.T, R, 188, Math.min(78, R * .55)), {
    colors: [pal.outer, pal.alt, '#ffffff'],
    mat: 'spark',
    power: (o.power === undefined ? 1.18 : o.power) * (U.T >= 5 ? (.58 + welVis(U.T).debris * .22) : 1),
    crack: o.crack !== false,
    scorch: o.scorch !== false,
    hot: true,
    blend: 'add',
    dust: o.dust === undefined ? U.T <= 6 : o.dust,
    shake: o.shake || 0,
    flash
  });
  if (o.zoom) wultPunch(o.zoom, o.slowDur || 0, o.slowScale || .35);
}
function welPushBurst(U, x, y, size, pal, life = .8) {
  U.bursts.push({ x, y, size, pal, t: U.t, life });
  if (U.bursts.length > 40) U.bursts.shift();
}
function welDrawBursts(U, L) {
  const vis = welVis(U.T);
  for (const b of U.bursts) {
    const k = 1 - (U.t - b.t) / b.life;
    if (k <= 0) continue;
    const size = b.size * vis.area;
    wcubeRing(L.fx, b.x, b.y, size * (.2 + (1 - k) * .5), welCount(U.T, 8, 4), Math.max(8, size * .08), b.pal.alt, .34 * k, 'spark', 'add', FX.t * 2.8 + b.t * 9, .72);
    wcubeRing(L.fx, b.x, b.y, size * (.34 + (1 - k) * .56), welCount(U.T, 10, 5), Math.max(7, size * .06), b.pal.outer, .2 * k, 'glass', 'add', -FX.t * 2.2 + b.t * 5, .72);
    wcube(L.fx, b.x, b.y - 8, Math.min(52, Math.max(10, size * .14)), '#ffffff', .12 * k, 'spark', 'add');
  }
}
function welDrawScorch(U, l) {
  if (!U.scorch) return;
  for (const m of U.scorch) {
    const k = 1 - (U.t - m.t) / m.life;
    if (k <= 0) continue;
    const nx = Math.cos(m.a), ny = Math.sin(m.a);
    for (let i = -2; i <= 2; i++) {
      const off = i * m.s * .36;
      wtile(l, m.x + nx * off, m.y + ny * off * .32, m.s * (.92 - Math.abs(i) * .12), mixColor(m.dark, '#140f0f', .18), .46 * k, 'stone');
    }
    for (let i = 0; i < 3; i++) wcube(l, m.x + Math.sin(m.seed + i) * 10, m.y - 5 - i * 2, Math.max(8, m.s * (.34 - i * .08)), m.hot, .24 * k, 'fire', 'add');
  }
}
function welDrawPillar(U, L, x, y, age, r, pal, heavy = 0) {
  const pre = .22, live = .56 + heavy * .12;
  const vis = welVis(U.T), top = U.oy + 54 + (1 - vis.hero) * 120;
  const k = age < 0 ? 1 + age / pre : 1 - age / live;
  if (k <= 0) return;
  const w = welHeroSize(U.T, Math.max(72, r * (.72 + heavy * .18)), 110, 46);
  if (age < 0) {
    const q = 1 + age / pre;
    const ringR = welAreaSize(U.T, r * (.34 + .66 * q), 170, 42);
    const n = welCount(U.T, 12, 6);
    wcubeRing(L.ground, x, y, ringR, n, 12 + q * 6, pal.alt, .42 * q, 'spark', 'add', FX.t * 1.7, .72);
    for (let i = 0; i < n; i++) {
      const a = i * TAU / n + FX.t * 2.5;
      wcube(L.fx, x + Math.cos(a) * ringR * .84, y + Math.sin(a) * ringR * .5 - q * 18, Math.min(44, 10 + q * 6), i % 2 ? pal.alt : pal.outer, .46 * q, 'spark', 'add');
    }
    return;
  }
  const bodyH = Math.max(180, (y - top + 44) * (.74 + vis.hero * .26));
  glow(L.fx, x, y - 60, welGlowSize(U.T, w * 1.6), pal.outer, .12 * k);
  wpillar(L.fx, x, y, bodyH, w, pal.outer, .8 * k, 'spark', 'add', { gapK: .82, taper: .24, sway: w * .04, swaySpeed: 9, phase: x * .01, gradient: pal.alt, spin: .16 });
  wpillar(L.fx, x, y - 4, Math.max(160, bodyH * .86), Math.max(26, w * .42), mixColor('#ffffff', pal.alt, .28), .52 * k, 'spark', 'add', { gapK: .84, taper: .28, sway: w * .025, swaySpeed: 10, phase: y * .01, gradient: pal.alt, spin: .1 });
  wchain(L.fx, x - w * .2, top + 20, x + w * .08, y, { size: clamp(w * .18, 12, 22), gap: clamp(w * .18, 12, 20), color: pal.alt, core: '#ffffff', alpha: .5 * k, mat: 'spark', blend: 'add', jag: w * .09, seed: x * .03 + y * .01, flicker: 18 });
  wchain(L.fx, x + w * .22, top + 34, x - w * .1, y, { size: clamp(w * .14, 12, 18), gap: clamp(w * .16, 12, 18), color: pal.outer, alpha: .36 * k, mat: 'spark', blend: 'add', jag: w * .08, seed: x * .05 + 7, flicker: 18 });
  wcubeRing(L.ground, x, y + 2, welAreaSize(U.T, r * (.26 + age * 1.8), 188, 40), welCount(U.T, 18, 8), 10 + heavy * 3, pal.alt, .34 * k, 'spark', 'add', FX.t * 2.6, .72);
  wcubeRing(L.ground, x, y + 4, welAreaSize(U.T, r * (.44 + age * 1.2), 200, 52), welCount(U.T, 12, 6), 12 + heavy * 4, '#ffffff', .12 * k, 'glass', 'add', -FX.t * 1.8, .7);
}
function welFenceGeom(U, sw) {
  const s = sw.cur === undefined ? sw.s0 : sw.cur;
  return sw.nx ? { x0: U.ox + s, y0: U.oy - 60, x1: U.ox + s, y1: U.oy + H + 60 } : { x0: U.ox - 60, y0: U.oy + s, x1: U.ox + W + 60, y1: U.oy + s };
}
function welDrawFencePost(l, x, y, scale, pal, alpha, tower = 0) {
  scale = Math.min(10.5, scale);
  voxDraw(l, weaponVfxFencePostEntry(Math.PI / 2), x, y, scale, '#ffffff', alpha, false);
  wcube(l, x, y - scale * 12, Math.min(70, 18 + tower * 8), pal.alt, alpha * .78, 'spark', 'add');
  if (!tower) return;
  for (let i = 0; i < 4; i++) wcube(l, x + (i % 2 ? -1 : 1) * (9 + tower * 2), y - scale * (2 + i * 3.5), Math.min(34, 10 + i * 2), i % 2 ? pal.outer : pal.alt, alpha * (.58 - i * .08), 'metal');
}
function welDrawFenceLine(U, L, sw, T, alpha) {
  if (alpha <= .01) return;
  const pal = welPal(T, sw.line || 0, FX.t * .2), vis = welVis(T);
  const g = welFenceGeom(U, sw), dx = g.x1 - g.x0, dy = g.y1 - g.y0, len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len, hw = welBeamSize(T, sw.hw * (sw.tag === 'wall' ? 1.18 : 1), 94, 24);
  const offs = sw.tag === 'wall' ? [-.52, .52] : [0];
  for (let i = 0; i < offs.length; i++) {
    const o = offs[i] * hw;
    wchain(L.fx, g.x0 + nx * o, g.y0 + ny * o, g.x1 + nx * o, g.y1 + ny * o, {
      size: Math.min(34, Math.max(14, hw * (offs.length === 1 ? .54 : .44))),
      gap: Math.max(16, hw * .38),
      color: offs.length === 1 ? pal.outer : i ? pal.alt : pal.outer,
      core: offs.length === 1 ? '#ffffff' : null,
      alpha: alpha * (offs.length === 1 ? .68 : .54),
      mat: 'spark',
      blend: 'add',
      seed: sw.t0 * 37 + i,
      jag: Math.max(4, hw * .1),
      flicker: 18
    });
  }
  for (let i = 0; i < 2; i++) {
    const f = ((FX.t * 3.4 + sw.t0 * 4.1) + i / 2) % 1, px = g.x0 + dx * f, py = g.y0 + dy * f;
    wcube(L.fx, px, py - hw * .08, Math.min(44, Math.max(12, hw * .28)), i % 2 ? '#ffffff' : pal.alt, alpha * .56, 'spark', 'add');
  }
  if (T >= 6) {
    const n = Math.max(1, Math.floor(len / (T >= 8 ? 600 : 520)));
    for (let i = 1; i < n; i++) {
      const f = i / n, px = g.x0 + dx * f, py = g.y0 + dy * f;
      wchain(L.fx, px, py, px - nx * (18 + hw * .1), py - ny * (18 + hw * .1) - 34, { size: 12, gap: 12, color: pal.outer, alpha: alpha * .24, mat: 'spark', blend: 'add', jag: 6, seed: i + sw.t0 * 12 });
      wchain(L.fx, px, py, px + nx * (18 + hw * .1), py + ny * (18 + hw * .1) + 34, { size: 12, gap: 12, color: pal.outer, alpha: alpha * .24, mat: 'spark', blend: 'add', jag: 6, seed: i + sw.t0 * 16 });
    }
  }
  const stripN = Math.max(8, Math.floor(len / (T >= 7 ? 120 : 96)));
  for (let i = 0; i <= stripN; i++) {
    const f = i / stripN, px = g.x0 + dx * f, py = g.y0 + dy * f;
    wtile(L.ground, px, py, Math.min(36, Math.max(16, hw * .32)), i % 2 ? pal.alt : pal.outer, alpha * .14, 'spark', 'add');
    if (sw.tag !== 'wall') {
      wtile(L.ground, px + nx * hw * .68, py + ny * hw * .68, Math.min(28, Math.max(12, hw * .2)), pal.outer, alpha * .08, 'glass', 'add');
      wtile(L.ground, px - nx * hw * .68, py - ny * hw * .68, Math.min(28, Math.max(12, hw * .2)), pal.outer, alpha * .08, 'glass', 'add');
    }
  }
  const tower = T >= 7 ? 1 : 0, drawPosts = (sw.totalLines || 1) <= 3 || sw.line === 0 || sw.line === (sw.totalLines || 1) - 1;
  const postScale = welHeroSize(T, 7 + T * .16 + tower * 1.8, 10.5, 5.8);
  if (drawPosts) {
    if (sw.nx) {
      welDrawFencePost(L.fx, g.x0, g.y0 + 64, postScale, pal, alpha * (.84 + vis.flash * .1), tower);
      welDrawFencePost(L.fx, g.x1, g.y1 - 64, postScale, pal, alpha * (.84 + vis.flash * .1), tower);
    } else {
      welDrawFencePost(L.fx, g.x0 + 64, g.y0, postScale, pal, alpha * (.84 + vis.flash * .1), tower);
      welDrawFencePost(L.fx, g.x1 - 64, g.y1, postScale, pal, alpha * (.84 + vis.flash * .1), tower);
    }
  }
}
function welCue(U, key, at, sfx0, sfx1) {
  if (!U.sfxAt) U.sfxAt = {};
  if (U.sfxAt[key] || U.t < at) return false;
  U.sfxAt[key] = U.t;
  if (sfx0) sound.play(sfx0);
  if (sfx1) sound.play(sfx1);
  return true;
}
function welPulseSfx(U, key, gap, sfx) {
  if (!U.sfxAt) U.sfxAt = {};
  const last = U.sfxAt[key] === undefined ? -99 : U.sfxAt[key];
  if (U.t - last < gap) return false;
  U.sfxAt[key] = U.t;
  if (sfx) sound.play(sfx);
  return true;
}
function welFxTick(U, key, gap) {
  if (!U.fxAt) U.fxAt = {};
  const last = U.fxAt[key] === undefined ? -99 : U.fxAt[key];
  if (U.t - last < gap) return false;
  U.fxAt[key] = U.t;
  return true;
}
function welFxQualityTarget(T) {
  return T >= 9 ? .5 : T >= 8 ? .54 : T >= 7 ? .58 : T >= 5 ? .7 : 1;
}
function welFxQualityStart(U) {
  U.fxQ = welFxQualityTarget(U.T);
  U.fxQPrev = FX.q;
  U.fxQLocked = U.fxQ < 1 && FX.q > U.fxQ;
  if (U.fxQLocked) FX.q = U.fxQ;
}
function welFxQualityEnd(U, dt) {
  if (!U.fxQLocked || U.fxQRestored) return;
  if (U.t >= U.dur - Math.max(.04, dt * 2)) {
    FX.q = U.fxQPrev;
    U.fxQRestored = true;
  }
}
function welTierSpan(U, low = .38, high = 1) {
  return welLerp(low, high, U.vk / WEAPON_ULT.vk[WEAPON_ULT.vk.length - 1]);
}

/* ---------- 电蚊拍 · 千雷乱窜 ---------- */
/* 单链铁律：整场只有一根方块电弧，从电头出发在不同单位间逐段跳跃，每次只连接两个单位；
   跳杀顺序贪心最近邻：从电头优先跳向最近的单位，之后每段都跳向离当前目标最近的下一个单位。
   链跨轮持续：每轮把屏内尚未访问的单位按最近邻追加到链尾，电弧一路向外扩散、覆盖全屏；
   每只蚊子最多被访问一次，伤害按「预计访问数 ÷ 屏内数」校准。 */
function wswNearestPath(src, list, per) {
  const out = [];
  const rest = list.slice();
  let cur = src;
  while (out.length < per && rest.length) {
    let bi = 0, bd = Infinity;
    for (let i = 0; i < rest.length; i++) {
      const dx = rest[i].x - cur.x, dy = rest[i].y - cur.y, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; bi = i; }
    }
    const pick = rest.splice(bi, 1)[0];
    out.push(pick);
    cur = pick;
  }
  return out;
}
function wswSkyRain(U, rd, on) {
  if (!U.cfg.sky) return;
  const rain = clamp(wultN(U, 2, 1), 1, 2);
  for (let i = 0; i < rain; i++) {
    const pick = on.length ? welLocalEnemy(U, on[(rd.i * 7 + i * 5) % on.length | 0]) : { x: rnd(W * .2, W * .8), y: rnd(H * .34, H * .84) };
    const pos = welClampLocal(pick.x + rnd(-28, 28), pick.y + rnd(-18, 18), 72);
    wultAddCircle(U, rd.sweep0 + .08 + i * .1, pos.x, pos.y, (92 + U.T * 8) * U.sc, .42, i ? 'sw-sky2' : 'sw-sky');
  }
}
function wswStartRound(U, rd) {
  const src = U.source, sizeBase = U.cfg.size * U.sc * U.sourceK;
  const on = U.on.slice();
  if (U.chains.length) {
    /* 链跨轮持续：把本轮屏内尚未访问的单位按最近邻追加到链尾，电弧继续向外扩散 */
    const c = U.chains[0];
    const seen = new Set(c.targets);
    const fresh = on.filter(e => !seen.has(e) && !e.dead);
    if (fresh.length) {
      const per = Math.min(fresh.length, Math.max(1, Math.floor(Math.max(.25, rd.t1 - rd.sweep0) / c.hop)));
      const end = c.targets.length ? c.targets[c.targets.length - 1] : { x: c.from.x, y: c.from.y };
      for (const t of wswNearestPath(end, fresh, per)) c.targets.push(t);
    }
    wswSkyRain(U, rd, on);
    return;
  }
  if (!on.length) return;
  const period = Math.max(.25, rd.t1 - rd.sweep0);
  const hop = Math.max(.05, period / on.length);   /* 最小跳距：让每一次跳跃都看得清 */
  const per = Math.min(on.length, Math.max(1, Math.floor(period / hop)));
  U.chains.push({
    targets: wswNearestPath({ x: src.x, y: src.y - 18 }, on, per),
    i: 0,
    nextAt: rd.sweep0,
    hop,
    fly: Math.min(.2, hop * .9),
    arc: (48 + U.T * 7) * U.sourceK,
    size: sizeBase,
    from: { x: src.x, y: src.y - 18 }
  });
  U.pads.push({ x: src.x, y: src.y + 10, t: U.t, life: .72 + U.T * .02, size: sizeBase * 1.05, round: rd.i });
  welPushBurst(U, src.x, src.y - 18, sizeBase * 1.9, welPal(U.T, rd.i, rd.t0), .82);
  wswSkyRain(U, rd, on);
}
function wswHop(U, c) {
  while (U.t >= c.nextAt && c.i < c.targets.length) {
    const e = c.targets[c.i++];
    c.nextAt += c.hop;
    if (!e || e.dead) continue;
    const to = { x: e.x, y: e.y - e.r * .12 };
    const pal = welPal(U.T, c.i, U.t);
    const j = { x0: c.from.x, y0: c.from.y, x1: to.x, y1: to.y, t0: U.t, t1: U.t + c.fly, arc: c.arc, drop: 16 + U.T * 2, seed: rnd(0, 999), life: .3, size: c.size, pal };
    U.jumps.push(j);
    /* 单链：新一段起跳后，旧段只留极短残光，屏幕始终只有一段主弧（每次只连接两个单位） */
    if (U.jumps.length > 1) {
      const prev = U.jumps[U.jumps.length - 2];
      prev.life = Math.min(prev.life, .1);
      prev.t1 = Math.min(prev.t1, U.t + .04);
    }
    if (U.jumps.length > 3) U.jumps.splice(0, U.jumps.length - 3);
    c.from = to;
    wultHit(U, e, 1, j.x0, j.y0);
    e.shocked = Math.max(e.shocked || 0, .46 + U.T * .02);
    const richFx = c.i % (U.T >= 9 ? 4 : U.T >= 7 ? 3 : 2) === 0 || e.elite;
    if (richFx) fxSpawnCross(e.x, e.y, '#ffffff', 14 + U.T, .12, true);
    if (richFx) fxSpawnStepRing(e.x, e.y, pal.alt, 10, 42 + U.T * 4, .22, 6, 'spark');
    if (richFx && U.T >= 5) fxSpawnStepRing(e.x, e.y, '#ffffff', 8, 56 + U.T * 4, .24, 6, 'glass');
    if (richFx) wdebris(e.x, e.y, welDebrisN(U, 10 + wultN(U, 10, 6)), { colors: [pal.outer, pal.alt, '#ffffff'], mat: 'spark', sizeMin: 7, sizeMax: 11, speedMin: 90, speedMax: 210, vzMin: 120, vzMax: 240, life: .62, grav: 820, hot: true, blend: 'add', scatter: 12 });
    if (richFx) welPushBurst(U, e.x, e.y, (80 + U.T * 4) * U.sc, pal, .62);
    if (U.T >= 7 && ((c.i + c.targets.length) % 3 === 0 || e.elite)) {
      U.orbs.push({ e, x: e.x, y: e.y - 22, life: 1.25 + U.T * .04, max: 1.25 + U.T * .04, seed: rnd(0, 999), nextZap: U.t + .18 });
      if (U.orbs.length > wultN(U, 18, 8)) U.orbs.shift();
    }
  }
}

WULT_ACTORS.swatter = {
  kind: 'thunder hop',
  start(U) {
    U.cfg = WEL_SW_CFG[U.T - 1];
    U.bed = 'electricBed';
    U.source = welSource(U);
    U.rounds = [];
    U.chains = [];
    U.jumps = [];
    U.orbs = [];
    U.orbZaps = [];
    U.bursts = [];
    U.scorch = [];
    U.pads = [];
    U.sfxAt = {};
    U.flash = .24;
    U.cloud = U.T >= 9 ? .2 : U.T >= 7 ? .1 : 0;
    U.sourceK = welTierSpan(U, .82, .92);
    welFxQualityStart(U);
    /* 单链伤害校准：链跨轮持续，每轮按最近邻追加「尚未访问」的目标（每轮最多 floor(周期/.05) 只），
       所以每只蚊子最多被访问一次；平均访问次数 = min(1, 轮数 × 每轮封顶数 ÷ 屏内数)。
       天雷要到各轮才登记命中事件，校准时预先按面积比估算期望覆盖；终幕圆在 start 里已登记，校准会自动计入（wult.cjs 木桩校验 ≈ ×1.00） */
    const n0 = U.on.length;
    const per0 = n0 ? Math.min(n0, Math.max(1, Math.floor(Math.max(.25, U.cfg.cycle - U.cfg.charge) / .05))) : 0;
    let eventMean = 0;
    if (U.cfg.sky) {
      const rain = clamp(wultN(U, 2, 1), 1, 2);
      eventMean += U.cfg.rounds * rain * .42 * Math.min(1, Math.PI * Math.pow((92 + U.T * 8) * U.sc, 2) / (W * H));
    }
    U.visits = (n0 ? Math.min(1, U.cfg.rounds * per0 / n0) : 0) + eventMean;
    let t = .72;
    for (let i = 0; i < U.cfg.rounds; i++) {
      const cycle = U.cfg.cycle + (U.T <= 2 ? .02 : 0), charge = U.cfg.charge + (U.T <= 2 ? .04 : 0);
      U.rounds.push({ i, t0: t, charge, sweep0: t + charge, t1: t + cycle, started: false, charged: false });
      t += cycle;
    }
    if (U.cfg.finale) {
      const base = t + .18, count = wultN(U, U.cfg.finale, 4), mid = Math.floor(count * .5);
      U.finale0 = base;
      for (let i = 0; i < count; i++) {
        const x = (i + .5) / count * W + rnd(-12, 12), y = rnd(H * .36, H * .84);
        wultAddCircle(U, base + i * .055, x, y, 110 * U.sc, i === mid ? .7 : .54, i === mid ? 'sw-finale-major' : 'sw-finale');
      }
      t = base + .82;
    } else U.finale0 = 99;
    U.dur = Math.max(6.2, t + .56);
    rings.push({ x: U.source.x, y: U.source.y, r: 12, vr: 880, color: welPal(U.T).outer, life: .52, max: .52, width: 8, decel: 2 });
    screenFlash('150,205,255', .08);
    sound.play('wultCast');
    sound.play(U.T >= 5 ? 'zapBig' : 'zap');
  },
  update(U, dt) {
    welFxQualityEnd(U, dt);
    U.flash = Math.max(0, U.flash - dt * .85);
    U.cloud = Math.max(0, U.cloud - dt * .12);
    U.pads = U.pads.filter(p => U.t < p.t + p.life);
    for (const rd of U.rounds) {
      if (!rd.charged && U.t >= rd.t0) {
        rd.charged = true;
        welCue(U, 'sw-charge-' + rd.i, rd.t0, rd.i === 0 ? 'crackle' : U.T >= 5 ? 'thunderCrack' : 'zap');
      }
      if (!rd.started && U.t >= rd.sweep0) {
        rd.started = true;
        wswStartRound(U, rd);
        welCue(U, 'sw-sweep-' + rd.i, rd.sweep0, U.T >= 7 ? 'thunderCrack' : 'zapBig');
      }
    }
    if (U.cfg.finale) {
      welCue(U, 'sw-finale-cue', U.finale0 - .08, U.T >= 8 ? 'thunderBig' : 'thunderCrack');
      welCue(U, 'sw-finale-cast', U.finale0 + .22, 'wultFinale');
    }
    for (const c of U.chains) wswHop(U, c);
    /* 单链跨轮持续：链跳完当前目标后仍保留，后续轮把屏内尚未访问的单位追加到链尾，电弧继续向外扩散 */
    U.jumps = U.jumps.filter(j => U.t < j.t1 + j.life);
    for (const o of U.orbs) {
      o.life -= dt;
      if (o.e && !o.e.dead) { o.x = o.e.x; o.y = o.e.y - 22; }
      if (o.life > .08 && U.t >= o.nextZap) {
        o.nextZap += .24 + (o.seed % 5) * .014;
        const a = o.seed * .01 + U.t * 10.5;
        const tx = o.x + Math.cos(a) * (28 + (o.seed % 4) * 7), ty = o.y + Math.sin(a) * 18;
        U.orbZaps.push({ x0: o.x, y0: o.y, x1: tx, y1: ty, t: U.t, life: .24, pal: welPal(U.T, o.seed % 5, U.t), seed: o.seed });
        welPulseSfx(U, 'sw-orb', .18, 'crackle');
        if (o.e && !o.e.dead) o.e.shocked = Math.max(o.e.shocked || 0, .36);
      }
    }
    U.orbs = U.orbs.filter(o => o.life > 0);
    U.orbZaps = U.orbZaps.filter(z => U.t < z.t + z.life);
    U.bursts = U.bursts.filter(b => U.t < b.t + b.life);
    U.rumble = U.t > .6 && U.t < U.dur - .28 ? (U.T >= 9 ? 2.6 : U.T >= 5 ? 1.7 : .95) : 0;
    if (U.cfg.finale && U.t > U.finale0 - .12) U.rumble = U.T >= 9 ? 2.9 : Math.max(U.rumble, 2.1);
  },
  onEvent(U, ev) {
    const x = welWX(U, ev.x), y = welWY(U, ev.y);
    const sky = ev.tag === 'sw-sky' || ev.tag === 'sw-sky2';
    const finale = ev.tag === 'sw-finale' || ev.tag === 'sw-finale-major';
    const climax = ev.tag === 'sw-finale-major';
    const pal = welPal(U.T, (ev.x + ev.y) * .01, U.t);
    welImpact(U, x, y, Math.max((sky ? 124 : 140) * U.sc, ev.r * (climax ? 1.52 : finale ? 1.34 : 1.18)), pal, {
      power: climax ? 1.78 : finale ? 1.46 : sky ? 1.18 : 1.02,
      dust: climax || finale,
      zoom: climax ? .006 : 0,
      flash: climax ? ['220,240,255', .24] : null
    });
    welPushBurst(U, x, y, welAreaSize(U.T, ev.r * (climax ? 1.24 : 1.02), 170, 52), pal, climax ? 1.02 : .78);
    U.scorch.push({ x, y, a: rnd(0, TAU), life: 1.28, t: U.t, s: 24 + ev.r * .2, hot: pal.alt, dark: pal.scorch, seed: ev.x * .13 + ev.y * .07 });
    if (U.scorch.length > 40) U.scorch.shift();
    U.cloud = Math.min(.46, U.cloud + (climax ? .1 : sky ? .06 : .03));
    if (climax) {
      screenFlash('220,240,255', welFlashAlpha(U.T, .24, .12));
      shake(4.8);
      sound.play('thunderBig');
    } else if (finale || sky) welPulseSfx(U, 'sw-peak-hit', .24, U.T >= 7 ? 'thunderCrack' : 'zapBig');
    else welPulseSfx(U, 'sw-hit', .16, U.T >= 5 ? 'lampHit' : 'impact');
  },
  draw(U, L) {
    const pal = welPal(U.T, 0, U.t * .2);
    wultTint(pal.outer, .016 + U.flash * .014 + U.cloud * .012);
    if (U.T >= 7 && U.cloud > .04) wultVignette(U.T >= 9 ? '#b388ff' : pal.alt, .04 + U.cloud * .05, 5);
    if (U.T >= 7 || U.cloud > .14) welDrawCloudBand(U, L.front, U.T, .08 + U.cloud * .18, U.T >= 9 ? 1 : 0);
    welDrawScorch(U, L.ground);
    for (const p of U.pads) {
      const k = 1 - (U.t - p.t) / p.life;
      if (k <= 0) continue;
      wcubeRing(L.ground, p.x, p.y, p.size * (.16 + (1 - k) * .16), welCount(U.T, wultN(U, 10, 6), 4), Math.max(10, p.size * .08), p.round % 2 ? pal.alt : pal.outer, .24 * k, 'spark', 'add', FX.t * 2.2 + p.round, .7);
      if (U.T >= 3) {
        const step = p.size * .18;
        for (let i = -1; i <= 1; i++) {
          wtile(L.ground, p.x + i * step, p.y, Math.min(34, Math.max(12, p.size * .1)), i % 2 ? pal.alt : pal.outer, .12 * k, 'spark', 'add');
          wtile(L.ground, p.x, p.y + i * step * .45, Math.min(30, Math.max(12, p.size * .08)), pal.alt, .08 * k, 'glass', 'add');
        }
      }
    }
    for (const rd of U.rounds) {
      if (U.t < rd.t0 || U.t > rd.sweep0) continue;
      const p = clamp((U.t - rd.t0) / rd.charge, 0, 1), q = wultBack(p), x = U.source.x, y = U.source.y - 74 - rd.i * 2;
      welDrawHead(L.fx, x, y - q * 18, welHeroSize(U.T, (28 + U.T * 3.4) * (.72 + q * .44) * U.sourceK, 110, 24), welPal(U.T, rd.i, p), .7, rd.i * 19);
      wcubeRing(L.fx, x, y - q * 8, 16 + q * 18, welCount(U.T, wultN(U, 10, 6), 4), 8 + q * 2, pal.alt, .24, 'spark', 'add', FX.t * 2.1 + rd.i, .68);
      if (U.T >= 5) for (let i = 0; i < 3; i++) {
        const a = rd.i * .4 + i * TAU / 3;
        wchain(L.fx, x, y, x + Math.cos(a) * (24 + q * 12), y + Math.sin(a) * (10 + q * 6), { size: 12, gap: 10, color: i % 2 ? pal.alt : pal.outer, alpha: .18 + q * .12, mat: 'spark', blend: 'add', jag: 5, seed: i + rd.i * 7, flicker: 16 });
      }
    }
    if (U.cfg.finale && U.t > U.finale0 - .26) {
      const k = clamp((U.t - (U.finale0 - .26)) / .42, 0, 1), count = welCount(U.T, wultN(U, 10, 4), 4);
      for (let i = 0; i < count; i++) {
        const x = U.ox + (i + .5) / count * W;
        wchain(L.fx, x, U.oy + 48, x, U.oy + H * .22, { size: 12 + k * 4, gap: 12, color: i % 2 ? '#ffe082' : '#62d6ff', alpha: .1 + k * .1, mat: 'spark', blend: 'add', jag: 7, seed: i * 11, flicker: 18 });
      }
    }
    for (const ev of U.circles) {
      if (ev.tag !== 'sw-sky' && ev.tag !== 'sw-sky2' && ev.tag !== 'sw-finale' && ev.tag !== 'sw-finale-major') continue;
      const age = U.t - ev.t;
      if (age < -.22 || age > .72) continue;
      welDrawPillar(U, L, welWX(U, ev.x), welWY(U, ev.y), age, ev.r, welPal(U.T, ev.x * .01 | 0, ev.t), ev.tag === 'sw-finale-major' ? 1 : ev.tag === 'sw-finale' ? .7 : ev.tag === 'sw-sky2' ? .38 : .16);
    }
    const lastJump = U.jumps.length ? U.jumps[U.jumps.length - 1] : null;
    for (const j of U.jumps) {
      const isLast = j === lastJump;
      const age = U.t <= j.t1 ? 1 : 1 - (U.t - j.t1) / j.life;
      if (age <= 0) continue;
      const p = welArcPoint(j, Math.min(U.t, j.t1));
      const ex = U.t <= j.t1 ? p.x : j.x1, ey = U.t <= j.t1 ? p.y : j.y1;
      /* 跳跃电弧 = 密排立体方块链（大方块 + 白亮芯 + 锯齿抖动）：一眼是方块不是线；旧段残光快速压暗，同屏最多一段主弧 */
      wchain(L.fx, j.x0, j.y0, ex, ey, { size: clamp(j.size * .2, 14, 20), gap: 9, color: j.pal.outer, core: '#ffffff', alpha: (.68 * age) * (isLast ? 1 : .4), mat: 'spark', blend: 'add', jag: 8 + U.T, seed: j.seed, flicker: 20 });
      if (isLast) welDrawHead(L.fx, ex, ey - 10, welHeroSize(U.T, j.size * (.58 + .1 * age), 92, 22), j.pal, .72 * age, j.seed);
    }
    for (const z of U.orbZaps) {
      const k = 1 - (U.t - z.t) / z.life;
      wchain(L.fx, z.x0, z.y0, z.x1, z.y1, { size: 12, gap: 12, color: z.pal.alt, core: '#ffffff', alpha: .42 * k, mat: 'spark', blend: 'add', jag: 8, seed: z.seed, flicker: 18 });
    }
    for (const o of U.orbs) {
      const k = o.life / o.max, palO = welPal(U.T, o.seed % 5, o.seed * .01);
      welDrawHead(L.fx, o.x, o.y, welHeroSize(U.T, 18 + U.T * 1.3 + Math.sin(FX.t * 10 + o.seed) * 3, 68, 16), palO, .62 * k, o.seed);
      wcubeRing(L.fx, o.x, o.y, 10 + Math.sin(FX.t * 8 + o.seed) * 2, 6, 7, palO.alt, .22 * k, 'spark', 'add', FX.t * 3 + o.seed, .72);
    }
    welDrawBursts(U, L);
  },
};
function wthAddWave(U, t, rr, rot, tag, rMul = 1) {
  const pts = [], cfg = U.cfg;
  const n = clamp(wultN(U, Math.round(TAU * rr / (cfg.pillarR * U.sc * 1.9)) + 6 + (U.T >= 7 ? 2 : 0), 8), 8, 18);
  for (let i = 0; i < n; i++) {
    const a = rot + i * TAU / n, x = U.cx + Math.cos(a) * rr, y = U.cy + Math.sin(a) * rr * .82;
    if (x > -110 && x < W + 110 && y > 80 && y < H + 60) wultAddCircle(U, t + i * .02, x, y, cfg.pillarR * U.sc * rMul, 1, tag);
    pts.push({ x, y });
  }
  if (U.T >= 3) for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    wultAddSeg(U, t + .12 + i * .012, a.x, a.y, b.x, b.y, (18 + U.T * 2) * U.sc, .28, 'link');
  }
  U.runes.push({ t, rr, rot, pts, tag });
}

WULT_ACTORS.thunder = {
  kind: 'thunder ritual',
  start(U) {
    U.cfg = WEL_TH_CFG[U.T - 1];
    U.bed = 'electricBed';
    U.cx = U.px;
    U.cy = U.py + 26;
    U.center = { x: U.cx, y: U.cy };
    U.runes = [];
    U.bursts = [];
    U.scorch = [];
    U.flash = .4;
    U.chargeDur = U.T >= 8 ? .72 : .8;
    welFxQualityStart(U);
    U.dragon0 = 99;
    U.dragon1 = 99;
    U.sfxAt = {};
    U.runeSfx = 0;
    const rMax = Math.hypot(Math.max(U.cx, W - U.cx), Math.max(U.cy, H - U.cy)) * .82;
    let t = U.chargeDur + .12;
    for (let pass = 0; pass < U.cfg.passes; pass++) {
      for (let q = 0; q < U.cfg.rings; q++) {
        const idx = pass % 2 ? U.cfg.rings - 1 - q : q;
        const rr = rMax * (.18 + (idx + 1) / U.cfg.rings * .74);
        wthAddWave(U, t, rr, q * .34 + pass * .48, pass ? 'return' : 'ring', pass ? 1.08 : 1);
        t += U.cfg.gap;
      }
      t += .16;
    }
    U.barrage0 = t;
    const count = Math.round(U.cfg.barrageDur * U.cfg.barrageRate);
    for (let i = 0; i < count; i++) {
      const tt = U.barrage0 + i / count * U.cfg.barrageDur + welSeed(U, i, 2) * .08;
      const a = welSeed(U, i, 3) * TAU, rr = Math.pow(welSeed(U, i, 4), .58) * rMax * .92;
      const x = U.cx + Math.cos(a) * rr, y = U.cy + Math.sin(a) * rr * .82;
      wultAddCircle(U, tt, x, y, U.cfg.pillarR * U.sc * (.92 + welSeed(U, i, 5) * .18), .78, 'barrage');
    }
    if (U.T >= 7) {
      U.dragon0 = U.barrage0 + U.cfg.barrageDur * .18;
      U.dragon1 = U.barrage0 + U.cfg.barrageDur * .9;
      const n = U.T >= 9 ? 10 : 7;
      for (let i = 0; i < n; i++) {
        const tt = welLerp(U.dragon0, U.dragon1, i / Math.max(1, n - 1));
        const a = i * .58 + .7, rr = rMax * (.42 + .12 * Math.sin(i * .8));
        wultAddCircle(U, tt, U.cx + Math.cos(a) * rr, U.cy + Math.sin(a) * rr * .82, (102 + U.T * 6) * U.sc, .38, 'dragon');
      }
    }
    U.finaleT = U.barrage0 + U.cfg.barrageDur + .24;
    wultAddCircle(U, U.finaleT, U.cx, U.cy, U.cfg.coreR * U.sc, U.T >= 9 ? 1.9 : 1.56, 'core');
    const outerN = wultN(U, 12, 6);
    for (let i = 0; i < outerN; i++) {
      const a = i * TAU / outerN + .18, rr = rMax * .88;
      wultAddCircle(U, U.finaleT + .06, U.cx + Math.cos(a) * rr, U.cy + Math.sin(a) * rr * .82, U.cfg.pillarR * U.sc * 1.08, .9, 'outer');
    }
    if (U.T >= 9) wultAddAll(U, U.finaleT + .2, .4, 'storm');
    U.dur = Math.max(U.finaleT + 1.02, U.T <= 3 ? 6.2 : U.finaleT + 1.02);
    rings.push({ x: welWX(U, U.cx), y: welWY(U, U.cy), r: 12, vr: 940, color: '#ffd54f', life: .64, max: .64, width: 8, decel: 2 });
    screenFlash('255,228,140', .08);
    sound.play('wultCast');
    sound.play(U.T >= 5 ? 'thunderBig' : 'thunder');
  },
  update(U, dt) {
    welFxQualityEnd(U, dt);
    U.flash = Math.max(0, U.flash - dt * .8);
    U.bursts = U.bursts.filter(b => U.t < b.t + b.life);
    welCue(U, 'th-charge-0', .12, 'crackle');
    welCue(U, 'th-charge-1', U.chargeDur * .68, U.T >= 5 ? 'thunderCrack' : 'crackle');
    while (U.runeSfx < U.runes.length && U.t >= U.runes[U.runeSfx].t) {
      const r = U.runes[U.runeSfx++];
      sound.play(r.tag === 'return' ? U.T >= 7 ? 'thunderBig' : 'thunderCrack' : U.T >= 5 ? 'thunderCrack' : 'zap');
    }
    welCue(U, 'th-barrage', U.barrage0, U.T >= 7 ? 'zapBig' : 'thunderCrack');
    if (U.T >= 7) welCue(U, 'th-dragon', U.dragon0, 'whoosh', 'thunderCrack');
    welCue(U, 'th-core-pre', U.finaleT - .12, U.T >= 7 ? 'thunderBig' : 'thunderCrack');
    welCue(U, 'th-core', U.finaleT, 'wultFinale', U.T >= 7 ? 'thunderBig' : 'boomHeavy');
    if (U.T >= 9) welCue(U, 'th-storm', U.finaleT + .2, 'boomHuge');
    U.rumble = U.t < U.barrage0 ? .9 + clamp(U.t / Math.max(.2, U.barrage0), 0, 1) * .45 : U.t < U.finaleT ? (U.T >= 7 ? 1.9 : 1.35) : U.T >= 9 ? 2.85 : 2.05;
  },
  onEvent(U, ev, kind) {
    if (kind === 'seg') {
      if (Math.random() < .18) fxVoxelBurstRing(welWX(U, (ev.x0 + ev.x1) * .5), welWY(U, (ev.y0 + ev.y1) * .5), 8, 52, .2, ['#ffe082', '#ffffff'], 7, 'spark');
      welPulseSfx(U, 'th-link', .12, 'crackle');
      return;
    }
    if (ev.tag === 'storm') {
      screenFlash('255,245,210', .12);
      wultPunch(.006, .08, .36);
      shake(4.8);
      sound.play('thunderBig');
      U.flash = .72;
      return;
    }
    const x = welWX(U, ev.x), y = welWY(U, ev.y), pal = welPal(U.T, 1, U.t);
    const climax = ev.tag === 'core';
    const ringBurst = ev.tag === 'outer';
    const barrage = ev.tag === 'barrage';
    U.impactSeq = (U.impactSeq || 0) + 1;
    const richImpact = climax || ringBurst || U.impactSeq % (U.T >= 9 ? 4 : 3) === 0 || ev.tag === 'dragon';
    if (richImpact) welImpact(U, x, y, Math.max(146 * U.sc, ev.r * (climax ? 1.18 : 1.04)), pal, {
      power: climax ? 1.22 : ringBurst ? .72 : ev.tag === 'dragon' ? .62 : barrage ? .54 : .58,
      dust: climax,
      zoom: climax ? .006 : 0,
      flash: climax ? ['255,240,190', .24] : null
    });
    if (richImpact) welPushBurst(U, x, y, welAreaSize(U.T, ev.r * (climax ? 1.18 : .92), 172, 54), pal, climax ? .98 : .72);
    U.scorch.push({ x, y, a: rnd(0, TAU), life: 1.32, t: U.t, s: 28 + ev.r * .2, hot: pal.alt, dark: pal.scorch, seed: ev.x * .11 + ev.y * .07 });
    if (U.scorch.length > 40) U.scorch.shift();
    if (climax) {
      screenFlash('255,240,190', welFlashAlpha(U.T, .24, .12));
      shake(4.6);
    } else if (ringBurst) welPulseSfx(U, 'th-outer', .22, U.T >= 7 ? 'thunderCrack' : 'thunder');
    else if (ev.tag === 'dragon') welPulseSfx(U, 'th-dragon-hit', .16, 'zapBig');
    else welPulseSfx(U, 'th-hit', .16, 'impact');
    U.flash = Math.max(U.flash, climax ? .64 : ringBurst ? .34 : .18);
  },
  draw(U, L) {
    const pal = welPal(U.T, 0, U.t * .18), cx = welWX(U, U.cx), cy = welWY(U, U.cy), grow = clamp(U.t / U.chargeDur, 0, 1);
    const stormK = U.t > U.barrage0 ? .014 : 0;
    wultTint('#ffd86b', .014 + U.flash * .018 + stormK + (U.T >= 9 ? .008 : 0));
    if (U.T >= 5) wultVignette(U.T >= 9 ? '#b38cff' : '#ffe082', .04 + U.flash * .03 + stormK, 5);
    if (U.T >= 3 || U.flash > .22) welDrawCloudBand(U, L.front, U.T, .08 + U.flash * .18 + (U.T >= 9 ? .05 : 0), U.T >= 9 ? -1 : -2);
    welDrawScorch(U, L.ground);
    if (grow < 1.02) {
      wcubeRing(L.ground, cx, cy, welAreaSize(U.T, (42 + grow * 96) * U.sc, 188, 40), welCount(U.T, wultN(U, 12, 6), 5), 12 + grow * 6, '#ffd54f', .24 * grow, 'spark', 'add', FX.t * 1.8, .74);
      wcubeRing(L.fx, cx, cy - 10, welAreaSize(U.T, (22 + grow * 48) * U.sc, 132, 24), welCount(U.T, wultN(U, 8, 5), 4), 10 + grow * 4, '#ffffff', .12 * grow, 'glass', 'add', -FX.t * 1.3, .68);
      if (U.T >= 3) for (let i = 0; i < wultN(U, 6, 4); i++) {
        const a = FX.t * (U.T >= 7 ? 2.8 : 2.1) + i * TAU / Math.max(1, wultN(U, 6, 4));
        wcube(L.fx, cx + Math.cos(a) * welAreaSize(U.T, (46 + grow * 42) * U.sc, 110, 24), cy + Math.sin(a) * welAreaSize(U.T, (24 + grow * 18) * U.sc, 78, 16) - 12, Math.min(28, 10 + grow * 4), i % 2 ? pal.alt : pal.outer, .24 * grow, 'spark', 'add');
      }
      if (U.T >= 5) for (let i = 0; i < 4; i++) {
        const a = i * TAU / 4 + FX.t * .5;
        wchain(L.fx, cx, cy - 16, cx + Math.cos(a) * welAreaSize(U.T, 86 * U.sc, 88, 32), cy + Math.sin(a) * welAreaSize(U.T, 62 * U.sc, 70, 24), { size: 12, gap: 10, color: i % 2 ? pal.alt : '#ffd54f', alpha: .14 + grow * .1, mat: 'spark', blend: 'add', jag: 6, seed: i * 11, flicker: 16 });
      }
    }
    const rMax = Math.hypot(W, H) * (U.T >= 9 ? .32 : U.T >= 7 ? .34 : U.T >= 5 ? .36 : .46), rot = FX.t * (.18 + (U.T >= 6 ? .06 : 0));
    for (let i = 1; i <= U.cfg.rings; i++) {
      const rr = rMax * (.18 + i / U.cfg.rings * .62) * grow;
      if (rr < 12) continue;
      const count = clamp(welCount(U.T, wultN(U, Math.round(rr / 34), 10), 8), 8, 18);
      wcubeRing(L.ground, cx, cy, rr, count, 9 + i, i % 2 ? '#ffd54f' : '#fff3b0', .26, 'spark', 'add', rot * (i % 2 ? 1 : -1), .74);
      if (U.T >= 3) wcubeRing(L.ground, cx, cy, rr * .74, welCount(U.T, wultN(U, 8, 5), 4), 8, pal.alt, .12, 'glass', 'add', -rot * 1.2 + i, .7);
    }
    const spokes = welCount(U.T, wultN(U, U.T >= 7 ? 8 : 5, 4), 4);
    for (let i = 0; i < spokes; i++) {
      const a = rot + i * TAU / spokes, len = rMax * grow;
      for (let j = .16; j <= 1; j += .22) {
        const x = cx + Math.cos(a) * len * j, y = cy + Math.sin(a) * len * j * .82;
        wtile(L.ground, x, y, 10 + (j > .66 ? 4 : 0), j > .66 ? '#fff3b0' : '#ffd54f', .18, 'spark', 'add');
      }
    }
    for (const r of U.runes) {
      const age = U.t - r.t;
      if (age < -.34 || age > .5) continue;
      const k = age < 0 ? 1 + age / .34 : 1 - age / .5;
      for (const p of r.pts) {
        const x = welWX(U, p.x), y = welWY(U, p.y);
        wcube(L.ground, x, y - 8, Math.min(26, 12 + k * 6), r.tag === 'return' ? pal.alt : '#ffd54f', .32 * k, 'spark', 'add');
        if (U.T >= 5) wcube(L.ground, x, y - 2, Math.min(18, 8 + k * 3), '#ffffff', .1 * k, 'glass', 'add');
      }
    }
    for (const ev of U.circles) {
      if (ev.tag === 'storm') continue;
      const age = U.t - ev.t;
      if (age < -.22 || age > .82) continue;
      welDrawPillar(U, L, welWX(U, ev.x), welWY(U, ev.y), age, ev.r, welPal(U.T, ev.x * .01 | 0, ev.t), ev.tag === 'core' ? 1.06 : ev.tag === 'outer' ? .58 : ev.tag === 'dragon' ? .32 : .08);
    }
    for (const ev of U.segs) {
      const age = U.t - ev.t;
      if (age < 0 || age > .28) continue;
      const k = 1 - age / .28;
      wchain(L.fx, welWX(U, ev.x0), welWY(U, ev.y0), welWX(U, ev.x1), welWY(U, ev.y1), { size: Math.min(20, 12 + U.T * .3), gap: 10, color: pal.alt, core: '#ffffff', alpha: .28 * k, mat: 'spark', blend: 'add', jag: 8 + U.T * .5, seed: ev.x0 + ev.y0, flicker: 18 });
    }
    if (U.T >= 7 && U.t >= U.dragon0 && U.t <= U.dragon1) {
      const p = clamp((U.t - U.dragon0) / Math.max(.01, U.dragon1 - U.dragon0), 0, 1);
      const headA = p * TAU * (U.T >= 9 ? 2.1 : 1.5) + .6, baseR = rMax * .58;
      let hx = cx, hy = cy;
      const dragonN = U.T >= 9 ? 12 : 10;
      for (let i = 0; i < dragonN; i++) {
        const a = headA - i * .18, rr = baseR * (1 - Math.min(.34, i * .008)) * (1 + .03 * Math.sin(FX.t * 5 + i));
        const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr * .82 - Math.sin(FX.t * 7 + i * .8) * 6;
        const sc = 4.8 + Math.max(0, dragonN - i) * .14;
        voxDraw(L.fx, weaponVfxThunderDragonEntry(a + Math.PI / 2, Math.floor((FX.t * 9 + i) % 3)), x, y, Math.max(2.4, sc), i < 2 ? mixColor('#ffffff', pal.alt, .4) : i % 2 ? pal.alt : pal.outer, .72 - i * .03, false);
        if (i < 3) { hx = x; hy = y; }
      }
      wchain(L.fx, hx, hy - 8, cx, cy - 8, { size: 14, gap: 10, color: pal.outer, core: '#ffffff', alpha: .3, mat: 'spark', blend: 'add', jag: 12, seed: p * 100, flicker: 20 });
    }
    welDrawBursts(U, L);
  },
};
/* ---------- 旋光激光 · 折光贯链 ---------- */
/* 核心：棱镜在主角脚边聚能后放出 1~5 根实心方块光链，每根按贪心最近邻在不同蚊子之间逐段穿越——
   完全穿过蚊身（折点越过蚊心）后折角拐向下一只，直线带角度折叠，像贪食蛇；
   链体只保留最近 trail 秒的折线（身后拖有限长度的折叠光体），打到链尾后原路快闪折返（T5 起）。
   伤害校准：按释放瞬间的折线统计每只蚊子的预计命中次数（点名 / 扫过 1 次 + 回弹 0.5 次，
   见 start 里的 visitSum 与 U.visits），与运行时「每根链每只蚊子结算一次、回弹第二次权重减半」一一对应。 */
function wlsPal(U, lane = 0, phase = 0) {
  if (U.T >= 9) return { outer: '#ffffff', alt: '#ffd9ec', core: '#ffffff', dark: '#332338', scorch: '#6f5a63' };
  if (U.T >= 7) { const h = (phase * 140 + lane * 77) % 360; return { outer: hslHex(h, 100, 70), alt: hslHex(h + 40, 100, 80), core: '#ffffff', dark: '#2c1a30', scorch: '#6f5267' }; }
  if (U.T >= 5) return lane % 2 ? { outer: '#ffd166', alt: '#fff0c2', core: '#ffffff', dark: '#33202e', scorch: '#756548' } : { outer: '#ff6fa8', alt: '#ffd1ea', core: '#ffffff', dark: '#33202e', scorch: '#6f5267' };
  if (U.T >= 3) return lane % 2 ? { outer: '#7fd4ff', alt: '#d9f4ff', core: '#ffffff', dark: '#172338', scorch: '#465168' } : { outer: '#ff6fa8', alt: '#ffd1ea', core: '#ffffff', dark: '#331f2e', scorch: '#6f5267' };
  return { outer: '#ff6fa8', alt: '#ffd1ea', core: '#ffffff', dark: '#331f2e', scorch: '#6f5267' };
}
/* 穿身命中特效：白十字 + 方块碎屑 + 折角冲击环 + 焦痕 */
function wlsHitFx(U, e, b) {
  const pal = wlsPal(U, b.lane, b.travel * .02);
  e.shocked = Math.max(e.shocked || 0, .42 + U.T * .015);
  b.fxN = (b.fxN || 0) + 1;
  const rich = b.fxN % (U.T >= 7 ? 3 : 4) === 0 || e.elite;
  if (rich) {
    fxSpawnCross(e.x, e.y, '#ffffff', 14 + U.T, .12, true);
    wdebris(e.x, e.y, welDebrisN(U, 5 + wultN(U, 4, 3)), { colors: [pal.outer, pal.alt, '#ffffff'], mat: 'spark', sizeMin: 7, sizeMax: 10, speedMin: 90, speedMax: 200, vzMin: 100, vzMax: 210, life: .45, grav: 800, hot: true, blend: 'add', scatter: 12 });
    welPushBurst(U, e.x, e.y, (86 + U.T * 4) * U.sc, pal, .6);
    U.scorch.push({ x: e.x, y: e.y, a: rnd(0, TAU), life: 1.2, t: U.t, s: 22 + U.vHw * .3, hot: pal.alt, dark: pal.scorch, seed: e.x * .13 + e.y * .07 });
    if (U.scorch.length > 40) U.scorch.shift();
  }
  welPulseSfx(U, 'ls-hit', U.T >= 7 ? .12 : .16, U.T >= 7 ? 'thunderCrack' : 'lampHit');
}
/* 链头取下一只蚊子：贪心最近邻（折点优先挑 100px 外），共享 claimed 避免多链重复点名；超时或点完则折返 / 收尾 */
function wlsPickNext(U, b) {
  if (b.mode !== 'go') return;
  if (U.t > U.fwdEnd || b.taken >= b.cap) { wlsStartReb(U, b); return; }
  let best = null, bd = Infinity, far = null, fd = Infinity;
  for (const e of U.on) {
    if (e.dead || U.claimed.has(e)) continue;
    const ex = e.x - U.ox, ey = e.y - U.oy - e.r * .12;
    const d = (ex - b.head.x) * (ex - b.head.x) + (ey - b.head.y) * (ey - b.head.y);
    if (d < bd) { bd = d; best = e; }
    if (d >= U.minHop * U.minHop && d < fd) { fd = d; far = e; }
  }
  if (!best) { wlsStartReb(U, b); return; }
  const pick = far || best;
  U.claimed.add(pick); b.taken++;
  b.goalEnemy = pick;
  const ex = pick.x - U.ox, ey = pick.y - U.oy - pick.r * .12;
  const d = Math.hypot(ex - b.head.x, ey - b.head.y) || 1;
  /* 折点越过蚊心一点：完全穿身之后再折角 */
  b.next = { x: ex + (ex - b.head.x) / d * 14, y: ey + (ey - b.head.y) / d * 14 };
}
/* 折返：沿原路快闪回头（速度 ×2），回到链首即收束；path 保留完整折点（不随尾迹裁剪） */
function wlsStartReb(U, b) {
  if (U.reb && b.path.length >= 2) {
    b.mode = 'reb';
    b.rebIdx = b.path.length - 2;
    b.next = { x: b.path[b.rebIdx].x, y: b.path[b.rebIdx].y };
    welCue(U, 'ls-reb', U.t, U.T >= 7 ? 'zapBig' : 'whoosh');
  } else b.mode = 'end';
}
function wlsUpdateChains(U, dt) {
  for (const b of U.chains) {
    if (U.t < b.la) continue;
    if (b.mode === 'wait') { b.mode = 'go'; wlsPickNext(U, b); }
    if (b.mode === 'end') { b.travel += U.speed * dt; }
    if (b.mode === 'go' || b.mode === 'reb') {
      const sp = U.speed * (b.mode === 'reb' ? 2 : 1) * dt;
      let left = sp;
      while (left > 0 && (b.mode === 'go' || b.mode === 'reb') && b.next) {
        const dx = b.next.x - b.head.x, dy = b.next.y - b.head.y, d = Math.hypot(dx, dy);
        if (d <= left) {
          left -= d;
          b.head.x = b.next.x; b.head.y = b.next.y; b.travel += d;
          b.pts.push({ x: b.head.x, y: b.head.y, d: b.travel, t: U.t });
          while (b.pts.length > 1 && b.travel - b.pts[1].d > U.bodyLen) { b.pts.shift(); b.trimmed = true; }
          if (U.T >= 4) { U.folds.push({ x: b.head.x, y: b.head.y, t: U.t, life: .8, lane: b.lane }); if (U.folds.length > 60) U.folds.shift(); }
          if (b.mode === 'reb') {
            b.rebIdx--;
            if (b.rebIdx >= 0) b.next = { x: b.path[b.rebIdx].x, y: b.path[b.rebIdx].y };
            else if (b.rebIdx === -1) b.next = { x: U.srcL.x, y: U.srcL.y };
            else b.mode = 'end';
          } else {
            b.path.push({ x: b.head.x, y: b.head.y });
            const e = b.goalEnemy; b.goalEnemy = null;
            if (e && !e.dead) {
              if (!b.hits.has(e)) { b.hits.set(e, 1); wultHit(U, e, 1, welWX(U, b.head.x), welWY(U, b.head.y)); }
              wlsHitFx(U, e, b);
            }
            wlsPickNext(U, b);
          }
        } else {
          b.head.x += dx / d * left; b.head.y += dy / d * left; b.travel += left; left = 0;
        }
      }
      /* 穿越命中：光体「上一折点 → 链头」已经画出的部分扫过谁就结算谁（每根链每只蚊子一次，回弹第二次权重减半） */
      const p0 = b.pts.length ? b.pts[b.pts.length - 1] : { x: U.srcL.x, y: U.srcL.y };
      if (Math.hypot(b.head.x - p0.x, b.head.y - p0.y) > 2) {
        for (const e of U.on) {
          const c = b.hits.get(e) || 0;
          if (c >= (b.mode === 'reb' ? 2 : 1)) continue;
          if (segDist(e.x - U.ox, e.y - U.oy - e.r * .12, p0.x, p0.y, b.head.x, b.head.y) < U.hw + e.r) {
            b.hits.set(e, c + 1);
            wultHit(U, e, c === 0 ? 1 : .5, welWX(U, b.head.x), welWY(U, b.head.y));
            wlsHitFx(U, e, b);
          }
        }
      }
    }
  }
}
/* 折光柱：把「起点 → 折点… → 链头」折线裁成距链头最近 bodyLen 的一段，沿线密排三层方块拼成一根实心光柱——
   外层水晶方块（带白边的立体棱）+ 内层自发光光身 + 白芯，整根光柱离地悬浮并在地上投一条暗影；
   每个折点压一块亮角方块，让人一眼看出光柱在这里被打折。 */
function wlsDrawBeam(U, L, b) {
  const lod = wultLod(), pal = wlsPal(U, b.lane);
  const pts = [];
  if (!b.trimmed) pts.push({ x: U.srcL.x, y: U.srcL.y, d: 0 });
  for (const p of b.pts) pts.push(p);
  pts.push({ x: b.head.x, y: b.head.y, d: b.travel });
  const cut = b.travel - U.bodyLen;
  const sz = clamp(U.vHw * .8, 22, 40), coreSz = Math.max(12, sz * .52), haloSz = sz * 1.5, gap = sz * .56, lift = 14 + sz * .24;
  const rainbow = U.T >= 7;
  let tipDir = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], p = pts[i];
    if (p.d <= cut) continue;
    let ax = a.x, ay = a.y, ad = a.d;
    if (ad < cut) { const t = (cut - ad) / Math.max(.001, p.d - ad); ax = a.x + (p.x - a.x) * t; ay = a.y + (p.y - a.y) * t; ad = cut; }
    const len = Math.hypot(p.x - ax, p.y - ay);
    if (len < 2) continue;
    tipDir = Math.atan2(p.y - ay, p.x - ax);
    const n = Math.max(1, Math.ceil(len / gap));
    for (let j = 0; j <= n; j++) {
      const t = j / n, lx = ax + (p.x - ax) * t, ly = ay + (p.y - ay) * t, dd = ad + (p.d - ad) * t;
      const k = clamp(1 - (b.travel - dd) / U.bodyLen, 0, 1), al = .3 + .7 * k;
      const x = welWX(U, lx), y = welWY(U, ly), col = rainbow ? wlsPal(U, b.lane, dd * .004).outer : pal.outer;
      if (j % 4 === 0) wtile(L.ground, x, y + 6, sz * .9, '#1a0f2a', .3 * al, 'stone');
      if (lod > 1 && j % 3 === 0) wcube(L.fx, x, y - lift, haloSz, col, .2 * al, 'spark', 'add');
      wcube(L.fx, x, y - lift, sz, col, .62 * al, 'glass', undefined, 0);
      wcube(L.fx, x, y - lift - 1, coreSz, pal.core, .95 * al, 'spark', 'add');
      if (U.T >= 4 && j % 6 === 0 && lod > 1) wtile(L.ground, x, y + 4, Math.min(30, sz * .7), pal.alt, .16 * al, 'spark', 'add');
    }
  }
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i];
    if (p.d <= cut) continue;
    const k = clamp(1 - (b.travel - p.d) / U.bodyLen, 0, 1), x = welWX(U, p.x), y = welWY(U, p.y) - lift;
    wcube(L.fx, x, y, sz * 1.18, rainbow ? wlsPal(U, b.lane, p.d * .004).alt : pal.alt, .5 * k, 'glass', undefined, i * .5);
    wcube(L.fx, x, y - 2, sz * .56, '#ffffff', .8 * k, 'spark', 'add', FX.t * 3 + i);
    if (lod > 0) wcubeRing(L.fx, x, y, sz * .95, 4, Math.max(8, sz * .24), pal.alt, .5 * k, 'spark', 'add', FX.t * 4 + i, .72);
  }
  const hx = welWX(U, b.head.x), hy = welWY(U, b.head.y) - lift, hp = wlsPal(U, b.lane, U.t * 3), ca = Math.cos(tipDir), sa = Math.sin(tipDir);
  wcube(L.fx, hx, hy, sz * 1.25, hp.outer, .55, 'glass', undefined, FX.t * 2);
  wcube(L.fx, hx, hy - 2, sz * .95, '#ffffff', .95, 'spark', 'add', FX.t * 5 + b.lane);
  for (let i = 1; i <= 3; i++) wcube(L.fx, hx + ca * sz * (.5 + i * .5), hy + sa * sz * (.5 + i * .5), sz * (.62 - i * .14), hp.alt, .7 - i * .17, 'spark', 'add');
  if (U.T >= 3) wcubeRing(L.fx, hx, hy, sz * 1.1, 6, Math.max(8, sz * .22), hp.alt, .5, 'spark', 'add', FX.t * 5 + b.lane, .72);
}
/* 蓄势棱镜：旋转方块环 + 白亮芯 + 卫星方块 */
function wlsDrawPrism(U, L, p) {
  const x = welWX(U, U.srcL.x), y = welWY(U, U.srcL.y), pal = wlsPal(U, 0, 0);
  const r = (16 + p * 26) * U.sc;
  wcubeRing(L.ground, x, y, r, welCount(U.T, 10, 6), 10 + p * 4, pal.outer, .3 * p, 'spark', 'add', FX.t * 2.2, .72);
  wcubeRing(L.fx, x, y - 6, r * .55, welCount(U.T, 8, 5), 8 + p * 3, '#ffffff', .16 * p, 'glass', 'add', -FX.t * 1.8, .7);
  wcube(L.fx, x, y - 8, Math.min(46, 14 + p * 10), '#ffffff', .5 + p * .2, 'spark', 'add', FX.t * 4);
  wcube(L.fx, x, y - 12, Math.min(70, 20 + p * 12), pal.outer, .4 + p * .2, 'spark', 'add', FX.t * 3 + 1);
  for (let i = 0; i < 4; i++) {
    const a = FX.t * 3 + i * TAU / 4;
    wcube(L.fx, x + Math.cos(a) * r, y + Math.sin(a) * r * .8 - 4, Math.min(24, 8 + p * 5), i % 2 ? pal.alt : pal.outer, .5 * p, 'spark', 'add');
  }
  if (U.T >= 3) for (let i = 0; i < U.beams; i++) {
    const a = FX.t * 2.6 + i * TAU / U.beams;
    wchain(L.fx, x, y - 6, x + Math.cos(a) * (r + 26), y + Math.sin(a) * (r + 14) - 6, { size: 12, gap: 10, color: pal.outer, core: '#ffffff', alpha: .22 * p, mat: 'spark', blend: 'add', jag: 5, seed: i * 7, flicker: 16 });
  }
}
WULT_ACTORS.laser = {
  kind: 'folded light chain',
  /* 校准：按释放瞬间的折线直接统计「每只屏内蚊子预计被打几次」（点名 1 次 + 回弹 0.5 次），
     与运行时「每根链每只蚊子结算一次、回弹第二次权重减半」一一对应；不再用网格覆盖采样 */
  cover(U, x, y) {
    return 0;
  },
  start(U) {
    U.cfg = WEL_LS_CFG[U.T - 1];
    U.bed = 'electricBed';
    welFxQualityStart(U);
    U.srcL = { x: U.px, y: U.py - 8 };
    const n = U.on.length;
    U.beams = Math.max(1, Math.min(U.cfg.beams, n || 1));
    /* 命中走廊按视觉半宽 ×1.8 放宽：光体要能真实扫过旁边挤着的蚊子（校准走廊同步放宽，两者一一对应） */
    U.hw = U.cfg.hw * U.sc * 1.8;
    U.vHw = Math.min(64, U.cfg.hw * U.sc * 1.7 * (U.T >= 5 ? welVis(U.T).beam : 1));
    U.minHop = 100 * U.sc;
    U.speed = U.cfg.speed * U.sc;
    U.bodyLen = U.speed * U.cfg.trail;
    U.entry = U.T >= 7 ? .6 : .7;
    U.outro = .62;
    U.reb = U.T >= 5;
    U.fwdEnd = U.entry + U.cfg.fwd;
    U.flash = 0;
    U.chains = [];
    U.calSegs = [];
    U.folds = [];
    U.bursts = [];
    U.scorch = [];
    U.sfxAt = {};
    U.claimed = new Set();
    /* 干跑一遍（按释放瞬间的蚊子位置）：各链按发射顺序轮流点名（与实时交错取点一致），
       折线用于伤害校准（visits），时长用于总时长 */
    const local = U.on.map(e => ({ e, x: e.x - U.ox, y: e.y - U.oy - e.r * .12 }));
    const perCap = clamp(Math.ceil(n / U.beams) + 3, 5, 40);
    const dry = Array.from({ length: U.beams }, (_, k) => ({ lane: k, cur: { x: U.srcL.x, y: U.srcL.y }, pts: [{ x: U.srcL.x, y: U.srcL.y }], tAcc: 0, segs: [] }));
    let lastE = null;
    const rest = local.slice();
    for (let hop = 0; hop < perCap; hop++) {
      let any = false;
      for (const c of dry) {
        if (!rest.length || c.tAcc > U.cfg.fwd) continue;
        /* 与 wlsPickNext 相同的规则：取最近；不足 minHop 时改取最近的 ≥minHop 目标 */
        let bi = 0, bd = Infinity;
        for (let i = 0; i < rest.length; i++) {
          const d = (rest[i].x - c.cur.x) * (rest[i].x - c.cur.x) + (rest[i].y - c.cur.y) * (rest[i].y - c.cur.y);
          if (d < bd) { bd = d; bi = i; }
        }
        if (bd < U.minHop * U.minHop) {
          let bi2 = -1, bd2 = Infinity;
          for (let i = 0; i < rest.length; i++) {
            const d = (rest[i].x - c.cur.x) * (rest[i].x - c.cur.x) + (rest[i].y - c.cur.y) * (rest[i].y - c.cur.y);
            if (d >= U.minHop * U.minHop && d < bd2) { bd2 = d; bi2 = i; }
          }
          if (bi2 >= 0) bi = bi2;
        }
        const pick = rest.splice(bi, 1)[0];
        lastE = pick.e;
        const d = Math.hypot(pick.x - c.cur.x, pick.y - c.cur.y) || 1;
        const dirx = (pick.x - c.cur.x) / d, diry = (pick.y - c.cur.y) / d;
        const fx = pick.x + dirx * 14, fy = pick.y + diry * 14;
        c.tAcc += (d + 14) / U.speed;
        c.segs.push({ x0: c.cur.x, y0: c.cur.y, x1: fx, y1: fy });
        c.pts.push({ x: fx, y: fy });
        c.cur = { x: fx, y: fy };
        any = true;
      }
      if (!any) break;
    }
    let fwdMax = 0;
    for (const c of dry) {
      if (U.reb && c.pts.length > 2) {
        for (let i = c.pts.length - 1; i >= 1; i--) {
          const d = Math.hypot(c.pts[i - 1].x - c.pts[i].x, c.pts[i - 1].y - c.pts[i].y) || 1;
          c.tAcc += d / (U.speed * 2);
        }
      }
      fwdMax = Math.max(fwdMax, c.tAcc);
      for (const s of c.segs) U.calSegs.push({ x0: s.x0, y0: s.y0, x1: s.x1, y1: s.y1, hw: U.hw, w: 1, beam: c.lane });
      if (U.reb && c.pts.length > 2) {
        for (let i = c.pts.length - 1; i >= 1; i--) {
          U.calSegs.push({ x0: c.pts[i].x, y0: c.pts[i].y, x1: c.pts[i - 1].x, y1: c.pts[i - 1].y, hw: U.hw, w: .5, beam: c.lane });
        }
      }
      U.chains.push({ lane: c.lane, la: U.entry + c.lane * .12, mode: 'wait', pts: [], path: [], head: { x: U.srcL.x, y: U.srcL.y }, travel: 0, next: null, goalEnemy: null, hits: new WeakMap(), taken: 0, cap: perCap, fxN: 0 });
    }
    U.claimed.clear();   /* 干跑不用 claimed；实际点名时重新贪心 */
    /* 校准：按释放瞬间的折线统计每只蚊子的预计命中次数（每根链前向 1 次 + 回弹 0.5 次，按链去重），与运行时规则一致 */
    let visitSum = 0;
    for (const e of U.on) {
      const ex = e.x - U.ox, ey = e.y - U.oy - e.r * .12;
      const fwdBeams = new Set(), rebBeams = new Set();
      for (const s of U.calSegs) {
        if (segDist(ex, ey, s.x0, s.y0, s.x1, s.y1) >= s.hw + e.r) continue;
        if (s.w >= 1) fwdBeams.add(s.beam); else rebBeams.add(s.beam);
      }
      visitSum += fwdBeams.size + rebBeams.size * .5;
    }
    U.visits = visitSum / Math.max(1, n);
    const fwd = Math.min(fwdMax, U.cfg.fwd + .4);
    const rebTime = U.reb ? Math.min(fwd * .5, 1.8) : 0;
    U.dur = Math.max(6.0, U.entry + fwd + rebTime + U.outro + (U.T >= 9 ? .7 : 0));
    U.finT = 99; U.finL = null;
    if (U.T >= 9) {
      const fin = lastE ? { x: lastE.x - U.ox, y: lastE.y - U.oy - lastE.r * .12 } : (n ? local[local.length - 1] : { x: W * .5, y: H * .55 });
      U.finL = fin;
      U.finT = U.dur - U.outro - .68;
      wultAddCircle(U, U.finT, fin.x, fin.y, 150 * U.sc, 1, 'ls-finale');
    }
    rings.push({ x: welWX(U, U.srcL.x), y: welWY(U, U.srcL.y), r: 12, vr: 880, color: wlsPal(U, 0, 0).outer, life: .52, max: .52, width: 8, decel: 2 });
    screenFlash('255,176,216', .08);
    sound.play('wultCast');
    sound.play(U.T >= 5 ? 'sonicBig' : 'sonic');
  },
  update(U, dt) {
    welFxQualityEnd(U, dt);
    U.flash = Math.max(0, (U.flash || 0) - dt * 1.4);
    U.folds = U.folds.filter(f => U.t < f.t + f.life);
    U.bursts = U.bursts.filter(b => U.t < b.t + b.life);
    U.scorch = U.scorch.filter(m => U.t < m.t + m.life);
    welCue(U, 'ls-charge', U.entry * .3, 'crackle');
    welCue(U, 'ls-open', U.entry, U.T >= 5 ? 'zapBig' : 'whoosh');
    if (U.T >= 9 && U.t > U.finT - .3) welCue(U, 'ls-finale-cue', U.finT - .25, 'thunderBig');
    wlsUpdateChains(U, dt);
    U.rumble = U.t > U.entry && U.t < U.fwdEnd + .9 ? (U.T >= 9 ? 2.3 : U.T >= 5 ? 1.5 : .95) : U.T >= 9 && U.t > U.finT ? 2.85 : 0;
  },
  onEvent(U, ev, kind) {
    if (kind !== 'circle' || ev.tag !== 'ls-finale') return;
    const x = welWX(U, ev.x), y = welWY(U, ev.y);
    screenFlash('255,255,255', .22);
    shake(4.8);
    sound.play('wultFinale');
    sound.play('boomHuge');
    if (U.T >= 9) sound.play('thunderBig');
    U.flash = 1;
    welPushBurst(U, x, y, 250 * U.sc, wlsPal(U, 0, 0), 1.1);
  },
  draw(U, L) {
    wultTint(U.T >= 9 ? '#fff6fb' : '#ff9ac2', .02 + (U.flash || 0) * .026);
    if (U.T >= 7) wultVignette(U.T >= 9 ? '#ffffff' : '#ff9ac2', .05, 4);
    welDrawScorch(U, L.ground);
    if (U.t < U.entry + .05) wlsDrawPrism(U, L, clamp(U.t / U.entry, 0, 1));
    for (const f of U.folds) {
      const age = U.t - f.t, k = 1 - age / f.life;
      if (k <= 0) continue;
      const x = welWX(U, f.x), y = welWY(U, f.y), pal = wlsPal(U, f.lane, age * 20);
      wcubeRing(L.ground, x, y, 12 + (1 - k) * 20, 6, Math.max(8, U.vHw * .12), pal.outer, .28 * k, 'spark', 'add', FX.t * 2.4 + f.lane, .72);
      wtile(L.ground, x, y, Math.min(26, Math.max(12, U.vHw * .22)), pal.alt, .2 * k, 'spark', 'add');
    }
    for (const b of U.chains) {
      if (U.t < b.la) continue;
      wlsDrawBeam(U, L, b);
    }
    welDrawBursts(U, L);
    if (U.T >= 9 && U.t > U.finT - .3) {
      welDrawPillar(U, L, welWX(U, U.finL.x), welWY(U, U.finL.y), U.t - U.finT, 150 * U.sc, wlsPal(U, 0, 0), 1.06);
    }
  },
};
function wfnPassBeat(U, pass) {
  const pal = welPal(U.T, pass.i, pass.sweep0), ends = [];
  for (const sw of pass.lines) {
    const g = welFenceGeom(U, sw);
    if (sw.nx) ends.push([g.x0, g.y0 + 64], [g.x1, g.y1 - 64]);
    else ends.push([g.x0 + 64, g.y0], [g.x1 - 64, g.y1]);
  }
  if (!ends.length) return;
  const [a, b] = [ends[0], ends[ends.length - 1]];
  welPushBurst(U, a[0], a[1], 130 * U.sc, pal, .7);
  welPushBurst(U, b[0], b[1], 130 * U.sc, pal, .7);
  welImpact(U, a[0], a[1], 136 * U.sc, pal, { power: .96, crack: false, dust: false });
  welImpact(U, b[0], b[1], 136 * U.sc, pal, { power: .96, crack: false, dust: false });
  sound.play(pass.i === U.passes.length - 1 && U.T >= 7 ? 'thunderBig' : 'zapBig');
}

WULT_ACTORS.fence = {
  kind: 'fence sweep',
  start(U) {
    U.cfg = WEL_FN_CFG[U.T - 1];
    U.bed = 'electricBed';
    U.prep = U.T >= 8 ? .26 : U.T >= 5 ? .3 : .34;
    U.rest = U.T >= 8 ? .1 : .12;
    U.stagger = U.T >= 5 ? .028 : .036;
    U.passes = [];
    U.arcs = [];
    U.hitFx = [];
    U.hitFxSeq = 0;
    U.bursts = [];
    U.scorch = [];
    U.ghosts = [];
    U.sfxAt = {};
    U.slow = .82;
    U.ghostGap = U.T >= 9 ? .16 : U.T >= 7 ? .13 : .1;
    welFxQualityStart(U);
    const dirs = [[1, 0], [0, 1], [-1, 0], [0, -1]];
    let t = .52;
    for (let p = 0; p < U.cfg.passes; p++) {
      const dir = dirs[p % 4], nx = Math.abs(dir[0]), ny = Math.abs(dir[1]), ext = nx ? W : H, m = U.cfg.hw * U.sc + 90;
      const from = dir[0] + dir[1] > 0 ? -m : ext + m, to = dir[0] + dir[1] > 0 ? ext + m : -m;
      const pass = { i: p, prep0: t, prepCue: t + U.prep * .45, sweep0: t + U.prep, sweep1: t + U.prep + U.cfg.sweep, started: false, cued: false, lines: [] };
      const base = (U.cfg.lines - 1) * .5, gap = (U.cfg.hw * 1.44 + 20) * U.sc;
      for (let i = 0; i < U.cfg.lines; i++) {
        const off = (i - base) * gap;
        const sw = wultAddSweep(U, pass.sweep0 + i * U.stagger, pass.sweep1 + i * U.stagger, nx, ny, from + off, to + off, U.cfg.hw * U.sc, 1, 'line');
        sw.pass = p; sw.line = i; sw.totalLines = U.cfg.lines;
        pass.lines.push(sw);
      }
      U.passes.push(pass);
      t = pass.sweep1 + (U.cfg.lines - 1) * U.stagger + U.rest;
    }
    if (U.T >= 9) {
      const t0 = t + .18, t1 = t0 + .76;
      U.prison = {
        t0, t1,
        walls: [
          wultAddSweep(U, t0, t1, 1, 0, -90, W * .5, U.cfg.hw * U.sc * 1.18, 1, 'wall'),
          wultAddSweep(U, t0, t1, 1, 0, W + 90, W * .5, U.cfg.hw * U.sc * 1.18, 1, 'wall'),
          wultAddSweep(U, t0, t1, 0, 1, -90, H * .5, U.cfg.hw * U.sc * 1.18, 1, 'wall'),
          wultAddSweep(U, t0, t1, 0, 1, H + 90, H * .5, U.cfg.hw * U.sc * 1.18, 1, 'wall'),
        ]
      };
      wultAddAll(U, t1 + .06, .52, 'discharge');
      t = t1 + .62;
    }
    U.dur = Math.max(6.4, t);
    const src = welSource(U);
    rings.push({ x: src.x, y: src.y, r: 12, vr: 820, color: '#86dfff', life: .56, max: .56, width: 8, decel: 2 });
    screenFlash('148,220,255', .08);
    sound.play('wultCast');
    sound.play(U.T >= 5 ? 'thunderBig' : 'zap');
  },
  update(U, dt) {
    welFxQualityEnd(U, dt);
    for (const p of U.passes) {
      if (!p.cued && U.t >= p.prepCue) {
        p.cued = true;
        sound.play(U.T >= 7 ? 'crackle' : 'zap');
      }
      if (!p.started && U.t >= p.sweep0) { p.started = true; wfnPassBeat(U, p); }
    }
    if (U.prison) {
      if (welCue(U, 'fn-prison', U.prison.t0, 'thunderBig', 'crackle')) {
        screenFlash('210,238,255', .1);
        if (U.T >= 7) shake(4.6);
      }
      welCue(U, 'fn-discharge-cue', U.prison.t1 + .02, 'wultFinale');
    }
    if (U.T >= 8) for (const sw of U.sweeps) {
      if (sw.tag !== 'line' || U.t < sw.t0 || U.t > sw.t1) continue;
      for (const e of U.on) {
        if (e.king) continue;
        const p = (e.x - U.ox) * sw.nx + (e.y - U.oy) * sw.ny;
        const d = sw.cur - p;
        if (Math.abs(d) < 180) {
          const mv = clamp(d, -240 * dt, 240 * dt);
          e.x += sw.nx * mv;
          e.y += sw.ny * mv;
        }
      }
    }
    if (U.T >= 3 && Math.random() < dt * (U.T >= 7 ? 18 : 14)) {
      const active = U.passes.find(p => U.t >= p.sweep0 && U.t <= p.sweep1 + U.stagger * (U.cfg.lines - 1));
      if (active && active.lines.length >= 2) {
        const i = rndi(0, active.lines.length - 2), a = active.lines[i], b = active.lines[i + 1];
        U.arcs.push({ a, b, f: rnd(.08, .92), t: U.t, life: .18, seed: rnd(0, 999) });
      }
    }
    for (const sw of U.sweeps) {
      if (U.t < sw.t0 || U.t > sw.t1) continue;
      if (U.ghostT === undefined || U.t >= U.ghostT) {
        U.ghostT = U.t + U.ghostGap;
        U.ghosts.push({ tag: sw.tag, t: U.t, life: .34, x: sw.cur, nx: sw.nx, ny: sw.ny, hw: sw.hw, line: sw.line, totalLines: sw.totalLines, t0: sw.t0 });
        if (U.ghosts.length > welCount(U.T, wultN(U, 16, 8), 6)) U.ghosts.shift();
      }
    }
    U.arcs = U.arcs.filter(a => U.t < a.t + a.life);
    U.ghosts = U.ghosts.filter(g => U.t < g.t + g.life);
    U.hitFx = U.hitFx.filter(h => U.t < h.t + h.life);
    U.bursts = U.bursts.filter(b => U.t < b.t + b.life);
    U.rumble = U.t > .58 && U.t < U.dur - .24 ? (U.T >= 9 && U.prison && U.t >= U.prison.t0 ? 2.8 : U.T >= 5 ? 1.55 : 1.0) : 0;
  },
  onEvent(U, ev, kind, e) {
    if (kind === 'sweepHit') {
      if (!e.king) {
        e.slowT = Math.max(e.slowT || 0, 1.12);
        e.slow = Math.max(e.slow || 0, U.slow);
      }
      e.shocked = Math.max(e.shocked || 0, .36 + U.T * .02);
      const richFx = (++U.hitFxSeq % (U.T >= 9 ? 10 : U.T >= 7 ? 7 : U.T >= 5 ? 5 : 2)) === 0 || e.elite;
      if (richFx) {
        fxSpawnCross(e.x, e.y, '#ffffff', 14 + U.T, .12, true);
        fxSpawnStepRing(e.x, e.y, '#9fe8ff', 10, 44 + U.T * 4, .2, 6, 'spark');
        wdebris(e.x, e.y, welDebrisN(U, 8 + wultN(U, 8, 6)), { colors: ['#86dfff', '#dff8ff', '#ffffff'], mat: 'spark', sizeMin: 7, sizeMax: 11, speedMin: 80, speedMax: 180, vzMin: 120, vzMax: 220, life: .56, grav: 760, hot: true, blend: 'add', scatter: 12 });
      }
      if (!U.hitFxTick || U.t >= U.hitFxTick) {
        U.hitFxTick = U.t + .06;
        welPushBurst(U, e.x, e.y, welAreaSize(U.T, 104 * U.sc, 106, 48), welPal(U.T, 2, U.t), .44);
        U.hitFx.push({ x: e.x, y: e.y, t: U.t, life: .24 });
      }
      welPulseSfx(U, 'fn-hit', U.T >= 7 ? .11 : .18, U.T >= 7 ? 'crackle' : 'lampHit');
      return;
    }
    if (ev.tag === 'discharge') {
      const pal = welPal(U.T, 0, U.t);
      welImpact(U, welWX(U, W * .5), welWY(U, H * .5), 220 * U.sc, pal, { power: 1.88, zoom: .006, flash: ['220,245,255', .24], dust: false });
      screenFlash('220,245,255', .12);
      shake(4.8);
      sound.play(U.T >= 9 ? 'boomHuge' : 'thunderBig');
    }
  },
  draw(U, L) {
    wultTint('#86dfff', .014 + (U.T >= 9 && U.prison && U.t >= U.prison.t0 ? .016 : .008));
    if (U.T >= 7 && U.prison && U.t >= U.prison.t0) wultVignette('#dff8ff', .07, 5);
    welDrawScorch(U, L.ground);
    for (const p of U.passes) if (U.t >= p.prep0 && U.t < p.sweep0) {
      const k = clamp((U.t - p.prep0) / U.prep, 0, 1);
      for (const sw of p.lines) {
        const g = welFenceGeom(U, sw), pal = welPal(U.T, sw.line, k);
        if (sw.nx) {
          welDrawFencePost(L.fx, g.x0, g.y0 + 64, 6 + U.T * .16, pal, .72 * k, U.T >= 7 ? 1 : 0);
          welDrawFencePost(L.fx, g.x1, g.y1 - 64, 6 + U.T * .16, pal, .72 * k, U.T >= 7 ? 1 : 0);
        } else {
          welDrawFencePost(L.fx, g.x0 + 64, g.y0, 6 + U.T * .16, pal, .72 * k, U.T >= 7 ? 1 : 0);
          welDrawFencePost(L.fx, g.x1 - 64, g.y1, 6 + U.T * .16, pal, .72 * k, U.T >= 7 ? 1 : 0);
        }
        wcubeRing(L.fx, (g.x0 + g.x1) * .5, (g.y0 + g.y1) * .5, 18 + k * 14, 6, 8, pal.alt, .18 * k, 'spark', 'add', FX.t * 3 + sw.line, .7);
      }
      if (U.T >= 3 && p.lines.length >= 2) for (let i = 0; i < p.lines.length - 1; i++) {
        const a = welFenceGeom(U, p.lines[i]), b = welFenceGeom(U, p.lines[i + 1]);
        wchain(L.fx, (a.x0 + a.x1) * .5, (a.y0 + a.y1) * .5, (b.x0 + b.x1) * .5, (b.y0 + b.y1) * .5, { size: 12, gap: 10, color: '#dff8ff', alpha: .1 * k, mat: 'spark', blend: 'add', jag: 6, seed: i * 13, flicker: 18 });
      }
    }
    if (U.T >= 7 && U.t > .72) {
      const lattice = U.prison && U.t >= U.prison.t0 ? .08 : .04;
      for (let gy = 0; gy < 4; gy++) for (let gx = 0; gx < 6; gx++) {
        const x = U.ox + (gx + .5) / 6 * W + Math.sin(FX.t * 1.4 + gx + gy) * 10;
        const y = U.oy + (gy + .5) / 4 * H + Math.cos(FX.t * 1.2 + gx * .7) * 8;
        wtile(L.ground, x, y, 18 + (gx + gy) % 2 * 6, (gx + gy) % 2 ? '#dff8ff' : '#86dfff', lattice * welVis(U.T).lattice, 'spark', 'add');
      }
    }
    for (const g of U.ghosts) {
      const a = 1 - (U.t - g.t) / g.life, sw = { t0: g.t0, nx: g.nx, ny: g.ny, s0: g.x, s1: g.x, cur: g.x, hw: g.hw, tag: g.tag, line: g.line, totalLines: g.totalLines };
      const geom = welFenceGeom(U, sw);
      wchain(L.fx, geom.x0, geom.y0, geom.x1, geom.y1, { size: Math.max(12, g.hw * .24), gap: Math.max(16, g.hw * .34), color: '#b8efff', alpha: .08 * a, mat: 'spark', blend: 'add', seed: g.t0 * 10, flicker: 14 });
    }
    for (const sw of U.sweeps) {
      if (U.t < sw.t0 || U.t > sw.t1 + .24) continue;
      const k = U.t > sw.t1 ? 1 - (U.t - sw.t1) / .24 : 1;
      welDrawFenceLine(U, L, sw, U.T, k);
    }
    for (const a of U.arcs) {
      const k = 1 - (U.t - a.t) / a.life, ga = welFenceGeom(U, a.a), gb = welFenceGeom(U, a.b);
      const x0 = welLerp(ga.x0, ga.x1, a.f), y0 = welLerp(ga.y0, ga.y1, a.f), x1 = welLerp(gb.x0, gb.x1, a.f), y1 = welLerp(gb.y0, gb.y1, a.f);
      wchain(L.fx, x0, y0, x1, y1, { size: 12, gap: 10, color: '#dff8ff', core: '#ffffff', alpha: .3 * k, mat: 'spark', blend: 'add', jag: 10, seed: a.seed, flicker: 18 });
    }
    for (const h of U.hitFx) {
      const k = 1 - (U.t - h.t) / h.life;
      wcubeRing(L.fx, h.x, h.y, 12 + (1 - k) * 18, 6, 8, '#dff8ff', .24 * k, 'spark', 'add', FX.t * 3, .72);
    }
    welDrawBursts(U, L);
  },
};
wultText('swatter', {
  name: '千雷乱窜',
  desc: '电头先在主角脚边蓄满方块电仓，再放出一根方块电弧在蚊群间逐段跳跃，每次只连接两个单位，并优先跳向最近的单位；高形态会追加天落雷、悬浮雷珠与终幕雷雨。',
  forms: ['蓝弧追猎', '厚弧暴跳', '青雷接力', '碧穹裂闪', '紫穹引雷', '绛雷满坠', '粉穹雷珠', '极彩狂链', '天穹万劫'],
  evo: [
    'T1：6 轮蓝电头依次起跳，体量克制，只保留主角脚边蓄能与单根电弧就近逐段跳杀。',
    '★T2：相对上一形态，电头更厚、弧线更高更长，落点火花与残光明显增强。',
    '★T3：相对上一形态，新增主角脚下的方块导电印记，单链跳跃轮廓更完整。',
    '★T4：相对上一形态，链跳节拍更紧，蓄势环与余烬电痕停留更久。',
    '★T5：相对上一形态，新增天空坠雷段落，形成“蓄力→跳杀→追雷”的三拍结构。',
    '★T6：相对上一形态，紫雷更凝更亮，源头电仓与落点余波继续增强。',
    '★T7：相对上一形态，命中的目标会挂出悬浮雷珠，持续补上局部抽打。',
    '★T8：相对上一形态，单链跳得更急更亮，天空与地面的追打更连贯。',
    '★T9：相对上一形态，厚云压场，金蓝终幕雷雨贯穿战场，高潮集中在收尾一击。'
  ]
});
wultText('thunder', {
  name: '九天雷劫',
  desc: '乌云先压暗释放战场，法阵层层扩张并落下重雷柱；高形态再追加返程天罚、巡阵雷龙与白热终审。',
  forms: ['启阵鸣雷', '聚云金阙', '锁环劫光', '四象雷盘', '往复天罚', '回环雷宫', '雷龙巡阵', '万钧雷暴', '九天终审'],
  evo: [
    'T1：三圈法阵依次铺开，只保留克制的外扩落雷与中心蓄阵。',
    '★T2：相对上一形态，雷柱更宽更沉，乌云与随机轰击都更有压迫感。',
    '★T3：相对上一形态，新增环与环之间的锁链电弧，整阵开始闭合成圈。',
    '★T4：相对上一形态，阵圈增到四层，节点、阵纹和落柱轮廓同步抬高。',
    '★T5：相对上一形态，新增内外往返的第二轮天罚，节奏从单程升级成回卷。',
    '★T6：相对上一形态，雷暴持续更久，阵云更厚，落雷的白热核心更明显。',
    '★T7：相对上一形态，新增巡阵雷龙，移动雷影把中段高潮拉出来。',
    '★T8：相对上一形态，雷龙与雷暴交织得更密，法阵空窗更少。',
    '★T9：相对上一形态，终局变成白热终审，中心主柱、外环重柱与终幕雷暴一并落下。'
  ]
});
wultText('laser', {
  name: '折光贯链',
  desc: '棱镜先在主角脚边聚能，再射出 1~5 根悬浮离地的折光光柱（水晶方块外壳 + 白芯，拖着地面暗影），在蚊群之间逐段直线穿越：光柱完全穿过蚊身后在折点打折、拐向下一只（直线带角度折叠，像贪食蛇），并优先追最近的蚊子；高形态会加柱、回弹与终幕圣裁光柱。',
  forms: ['单光折击', '厚光折击', '双光并贯', '折光溅辉', '回光折返', '三光贯阵', '虹光贯链', '四光贯舞', '五光白炽'],
  evo: [
    'T1：一根粉色折光光柱从棱镜出发，在蚊群间按最近邻逐段穿越，每个折点压一块亮角方块，体量克制。',
    '★T2：相对上一形态，光柱更粗，柱头更亮，尾段更长。',
    '★T3：相对上一形态，增加第二根光链，两链分别包抄蚊群。',
    '★T4：相对上一形态，光链穿过处留下发光地砖余辉，折角处迸出碎光方块。',
    '★T5：相对上一形态，光链打到末只蚊子后原路折返再扫一遍，地面焦痕更重。',
    '★T6：相对上一形态，增加到三根光链，链速更快、折角更急。',
    '★T7：相对上一形态，光链变成七色光谱，穿透点挂出彩虹光轮。',
    '★T8：相对上一形态，增加到四根光链，尾迹残光加密，折角光爆更大。',
    '★T9：相对上一形态，五根白炽光链齐出，终幕在末只蚊子处落下垂直圣裁光柱。'
  ]
});
wultText('fence', {
  name: '贯穿电网',
  desc: '导管先立桩蓄电，再按横竖节拍刷过释放时的屏幕矩形；高形态会长出高塔、磁吸与最后的四面电狱。',
  forms: ['单轨试掠', '双极并流', '三联弧网', '增压扫笼', '六束贯城', '立柱电笼', '塔极辐射', '磁狱牵杀', '终局电牢'],
  evo: [
    'T1：单道导管分四向试掠，电桩先亮再扫，轮廓克制清楚。',
    '★T2：相对上一形态，变成双道并流，导管更稳、起扫火花更亮。',
    '★T3：相对上一形态，新增导管之间的跳接电弧，扫场开始有网状层次。',
    '★T4：相对上一形态，三联弧网更厚更快，残留电轨明显延长。',
    '★T5：相对上一形态，跃升为六束贯城，扫荡从单线变成立体电墙。',
    '★T6：相对上一形态，导管两侧长出立柱，电笼轮廓更完整。',
    '★T7：相对上一形态，电桩进化为高塔，地面电场与导管残影同步增强。',
    '★T8：相对上一形态，电流带上磁吸，会把附近非蚊王平滑拖向主电轨。',
    '★T9：相对上一形态，扫荡后四面电墙合拢成牢狱，并在中心炸出终局放电。'
  ]
});
