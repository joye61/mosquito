'use strict';
/* 武器大招（核心）：每把武器一个全屏大招，按 R（或点击左下角图标）释放，固定冷却，释放时不无敌、不限制移动与普攻。
   - 每个大招是 WULT_ACTORS[武器id] 里的一个“演员”：start(U) 排布本次释放、update(U,dt) 逐帧结算伤害与特效、draw(U) 绘制；
     分文件登记：weapon_ult_elec.js / weapon_ult_fire.js / weapon_ult_nature.js / weapon_ult_swarm.js。
   - 伤害只跟当前武器等级挂钩：每个屏内蚊子在整次大招中平均承受 U.B 的伤害（见 wultBudget）。
     演员用 wultAddCircle / Seg / All / Sweep / Ring 登记命中事件（核心自动结算并统计覆盖），
     或用 U.visits（点名式：每只蚊子被访问的平均次数）与 actor.cover(U,x,y)（自定义覆盖）补充；
     单次命中伤害 = U.B ÷ 平均命中次数。所以弹幕再密、形态再花，每只蚊子吃到的总量都由武器等级和形态决定。
   - 精英 / 蚊王单次大招受到的总伤害有上限（capElite / capKing），不存在秒杀。
   - 坐标：演员内部用“屏幕像素坐标”（0..W、0..H）记录布局，使用时再加上 view.x / view.y 换成世界坐标，所以镜头跟着主角走时大招始终铺满屏幕。 */
const WULT_ACTORS = {};
let wultSerial = 0;

const wultScaleK = () => Math.hypot(W, H) / Math.hypot(1280, 720);
const wultAreaK = () => clamp(W * H / (1280 * 720), .5, 2.6);
/* 屏幕像素坐标 → 世界坐标：以
const wultTierOf = w => skillTier(w.lv);

/* 每只屏内蚊子在整次大招中平均承受的伤害：sec 秒武器清群输出（单只木桩 = 75 × 预算 ÷ 40） */
function wultBudget(lv, T) {
  return Math.min(WEAPON_ULT.sec[T - 1] * WEAPON_ULT.unit * wBudget(lv) * dmgMul(), wultThunderCap());
}
/* 雷霆审判是主角的大招：武器大招对每只蚊子的平均伤害不得超过雷霆审判平均伤害的一半（只在武器等级远超当前进度时才会卡到） */
function wultThunderCap() {
  const sp = ultSpec(), reach = Math.max(220, Math.min(Math.max(W, H) * sp.reach, sp.maxR));
  return sp.dmg * Math.min(1, sp.n * sp.R * sp.R / (reach * reach)) * WEAPON_ULT.thunderShare;
}
function wultSetHits(U, mean) { U.perHit = U.B / Math.max(.1, mean); }
/* 一次命中：统一处理伤害上限、飘字频率与伤害来源；w 为该次命中的权重（相对平均命中） */
function wultHit(U, e, w = 1, sx, sy) {
  if (e.dead) return false;
  if (e.wuId !== U.id) { e.wuId = U.id; e.wuTaken = 0; }
  const cap = e.king ? e.maxhp * U.capKing : e.elite ? e.maxhp * U.capElite : Infinity;
  const room = cap - e.wuTaken; if (room <= 0) return false;
  const d = Math.min(U.perHit * w, room);
  e.wuTaken += d;
  const show = game.time - (e.wuTxt || -9) > .22; if (show) e.wuTxt = game.time;
  const src = U.src;
  if (sx !== undefined) { src.x = sx; src.y = sy; } else { delete src.x; delete src.y; }
  hurtEnemy(e, d, false, show, src);
  return true;
}
/* 释放时那块屏幕范围内的蚊子（世界矩形 [U.ox,U.ox+W]×[U.oy,U.oy+H]；每帧只统计一次，演员直接读 U.on） */
function wultOnScreen(U) {
  const out = [], x0 = U.ox, y0 = U.oy, x1 = U.ox + W, y1 = U.oy + H;
  for (const e of enemies) if (!e.dead && e.x > x0 - e.r * .5 && e.x < x1 + e.r * .5 && e.y > y0 - e.r * .5 && e.y < y1 + e.r * .5) out.push(e);
  return out;
}
function wultInfo() {
  const w = equippedWeapon(), c = game.wultCast;
  return { ready: wultReady(), cd: Math.max(0, game.wultCd || 0), casting: !!c, id: w ? w.id : '', name: w ? WEAPON_ULT.list[w.id].name : '' };
}
function wultReady() { return game.state === 'playing' && !(game.wultCd > 0) && !game.wultCast && !!equippedWeapon(); }
function wultBlocked() { return game.phase === 'warning' || game.phase === 'intro' || game.phase === 'wipe' || game.phase === 'clear'; }

/* ---------- 通用命中事件：演员只需“登记”，核心负责按时结算伤害并统计平均命中数 ----------
   circle 圆形爆点 · seg 线段（带宽度） · all 全屏一击 · sweep 横扫线（穿过时命中一次） · ring 扩散环（M 个弹体或连续环壳）
   所有坐标都是屏幕像素；w 为该次命中的权重；tag 由演员的 onEvent 回调用来放特效。 */
function wultInit(U) { U.circles = []; U.segs = []; U.alls = []; U.sweeps = []; U.rings = []; U.visits = 0; }
function wultAddCircle(U, t, x, y, r, w = 1, tag) { const e = { t, x, y, r, w, tag, done: false }; U.circles.push(e); return e; }
function wultAddSeg(U, t, x0, y0, x1, y1, hw, w = 1, tag) { const e = { t, x0, y0, x1, y1, hw, w, tag, done: false }; U.segs.push(e); return e; }
function wultAddAll(U, t, w = 1, tag) { const e = { t, w, tag, done: false }; U.alls.push(e); return e; }
/* 横扫线：法线方向 (nx,ny)，偏移量 s 在 [t0,t1] 内从 s0 线性走到 s1；hw 为半宽 */
function wultAddSweep(U, t0, t1, nx, ny, s0, s1, hw, w = 1, tag) { const e = { t0, t1, nx, ny, s0, s1, hw, w, tag, hit: new WeakSet() }; U.sweeps.push(e); return e; }
/* 扩散环：从 (x,y) 以速度 v 向外扩，M 个弹体（Infinity = 连续环壳），弹体边长 size；spin 为弹体整体自转角速度 */
function wultAddRing(U, t0, x, y, v, maxR, M, size, w = 1, phase = 0, spin = 0, tag) { const e = { t0, x, y, v, maxR, M, size, w, phase, spin, tag, hit: new WeakSet(), r: 0 }; U.rings.push(e); return e; }
function wultSegDist(px, py, ax, ay, bx, by) { return segDist(px, py, ax, ay, bx, by); }
function wultRingProb(ev, d, er) { return ev.M === Infinity ? 1 : Math.min(1, ev.M * (ev.size + er * 2) / (TAU * Math.max(1, d))); }
function wultCoverEvents(U, x, y) {
  let c = 0;
  for (const e of U.circles) if (Math.hypot(x - e.x, y - e.y) < e.r + 6) c += e.w;
  for (const e of U.segs) if (wultSegDist(x, y, e.x0, e.y0, e.x1, e.y1) < e.hw + 6) c += e.w;
  for (const e of U.alls) c += e.w;
  for (const e of U.sweeps) { const p = x * e.nx + y * e.ny, lo = Math.min(e.s0, e.s1) - e.hw, hi = Math.max(e.s0, e.s1) + e.hw; if (p >= lo && p <= hi) c += e.w; }
  for (const e of U.rings) { const d = Math.hypot(x - e.x, y - e.y); if (d < e.maxR) c += e.w * wultRingProb(e, d, 8); }
  return c;
}
function wultCalibrate(U, actor) {
  let s = 0, n = 0;
  for (let iy = 0; iy < 22; iy++) for (let ix = 0; ix < 38; ix++) {
    const x = (ix + .5) / 38 * W, y = (iy + .5) / 22 * H;
    s += wultCoverEvents(U, x, y) + (actor.cover ? actor.cover(U, x, y) : 0); n++;
  }
  wultSetHits(U, s / n + U.visits);
}
function wultRunEvents(U, actor, dt) {
  const ox = U.ox, oy = U.oy, on = U.on, t = U.t;
  for (const ev of U.circles) {
    if (ev.done || ev.t > t) continue; ev.done = true;
    const cx = ox + ev.x, cy = oy + ev.y;
    for (const e of on) if (Math.hypot(e.x - cx, e.y - cy) < ev.r + e.r) wultHit(U, e, ev.w, cx, cy);
    if (actor.onEvent) actor.onEvent(U, ev, 'circle');
  }
  for (const ev of U.segs) {
    if (ev.done || ev.t > t) continue; ev.done = true;
    const ax = ox + ev.x0, ay = oy + ev.y0, bx = ox + ev.x1, by = oy + ev.y1;
    for (const e of on) if (wultSegDist(e.x, e.y, ax, ay, bx, by) < ev.hw + e.r) wultHit(U, e, ev.w, (ax + bx) / 2, (ay + by) / 2);
    if (actor.onEvent) actor.onEvent(U, ev, 'seg');
  }
  for (const ev of U.alls) {
    if (ev.done || ev.t > t) continue; ev.done = true;
    for (const e of on) wultHit(U, e, ev.w);
    if (actor.onEvent) actor.onEvent(U, ev, 'all');
  }
  for (const ev of U.sweeps) {
    if (t < ev.t0 || t > ev.t1 + .2) continue;
    const s = ev.s0 + (ev.s1 - ev.s0) * clamp((t - ev.t0) / Math.max(.01, ev.t1 - ev.t0), 0, 1), reach = ev.hw + Math.abs(ev.s1 - ev.s0) / Math.max(.01, ev.t1 - ev.t0) * dt * .6;
    ev.cur = s;
    for (const e of on) {
      if (ev.hit.has(e)) continue;
      const p = (e.x - ox) * ev.nx + (e.y - oy) * ev.ny;
      if (Math.abs(p - s) < reach + e.r) { ev.hit.add(e); wultHit(U, e, ev.w); if (actor.onEvent) actor.onEvent(U, ev, 'sweepHit', e); }
    }
  }
  for (const ev of U.rings) {
    if (t < ev.t0) continue;
    const prev = ev.r; ev.r = ev.v * (t - ev.t0);
    if (prev > ev.maxR) continue;
    const cx = ox + ev.x, cy = oy + ev.y, ph = ev.phase + ev.spin * (t - ev.t0);
    for (const e of on) {
      if (ev.hit.has(e)) continue;
      const dx = e.x - cx, dy = e.y - cy, d = Math.hypot(dx, dy), half = ev.size * .5 + e.r;
      if (d < prev - half || d > ev.r + half) continue;
      if (ev.M !== Infinity) {
        const step = TAU / ev.M, a = Math.atan2(dy, dx) - ph, k = Math.round(a / step), da = Math.abs(a - k * step);
        if (da * d > half) continue;
      }
      ev.hit.add(e); wultHit(U, e, ev.w, cx, cy);
      if (actor.onEvent) actor.onEvent(U, ev, 'ringHit', e);
    }
  }
}

function tryWeaponUlt() {
  if (!wultReady() || wultBlocked()) return false;
  const w = equippedWeapon(), actor = WULT_ACTORS[w.id]; if (!actor) return false;
  const T = skillTier(w.lv);
  const U = { id: ++wultSerial, wid: w.id, T, lv: w.lv, t: 0, dur: 3, color: WEAPON_COLOR[w.id] || '#ffffff', seed: rnd(0, 1000), perHit: 1, on: [], rumble: 0, vk: WEAPON_ULT.vk[T - 1],
    B: wultBudget(w.lv, T), capElite: WEAPON_ULT.capElite[T - 1], capKing: WEAPON_ULT.capKing[T - 1], sc: wultScaleK(), ar: wultAreaK(),
    src: { kind: actor.kind || 'wult', color: WEAPON_COLOR[w.id] || '#ffffff' } };
  wultInit(U);
  U.ox = view.x; U.oy = view.y; U.px = player.x - view.x; U.py = player.y - view.y;   /* 释放时的屏幕原点与主角屏幕位置：整个大招都以此为准 */
  game.wultCd = WEAPON_ULT.cd; game.wultCast = U;
  U.on = wultOnScreen(U);
  actor.start(U);
  wultCalibrate(U, actor);
  addDmgText(player.x, player.y - 64, '■ ' + WEAPON_ULT.list[w.id].name + ' · ' + WEAPON_ULT.list[w.id].forms[T - 1] + '！', U.color, 1.9);
  return true;
}
function updateWeaponUlt(dt) {
  if (game.wultCd > 0) game.wultCd = Math.max(0, game.wultCd - dt);
  const U = game.wultCast; if (!U) return;
  U.t += dt; U.on = wultOnScreen(U);
  const actor = WULT_ACTORS[U.wid];
  wultRunEvents(U, actor, dt);
  actor.update(U, dt);
  if (U.rumble) wultRumble(U.rumble);
  if (U.t >= U.dur) { if (actor.finish) actor.finish(U); game.wultCast = null; if (game.phase !== 'warning') FX.rumble = 0; }
}
function clearWeaponUlt() { game.wultCast = null; }

/* ---------- 绘制公共件：武器大招的一切视觉都由「立方体」构成 ----------
   铁律：不得使用细线 / 平板光束 / 纯发光贴图来当主体（那样看不出方块风）。
   主体一律用 wcube / wchain / wpillar / wcubeRing 等立方体拼出来，体量要大（主体方块 ≥ 14px，主角级元素 40~200px）；
   glow() 只允许作为大块自发光方块群底下的一层很淡的光晕（alpha ≤ .25），不能当主体。 */
function wultLayers() {
  const s = scene.layers;
  return { ground: s.ranges, shots: s.shots, front: s.front, fx: s.effects, screen: s.screen };
}
/* 方块预算档位：2 全细节 / 1 精简 / 0 只画核心（大招期间总预算放宽到 10500，见 visuals.js） */
function wultLod() { return BLK.cells > 8200 ? 0 : BLK.cells > 6000 ? 1 : 2; }
const wultEase = t => { t = clamp(t, 0, 1); return 1 - (1 - t) * (1 - t); };
const wultEaseIn = t => { t = clamp(t, 0, 1); return t * t; };
const wultSmooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const wultBack = t => { t = clamp(t, 0, 1); const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };   /* 过冲回弹：弹出类动作用 */
const wultRand = (a, b = 0) => { const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return n - Math.floor(n); };
/* 一个带旋转的立体方块，size 为正面边长；rot 绕自身旋转（翻滚用）。所有大招视觉的最小单位 */
function wcube(l, x, y, size, color, alpha = 1, mat = 'stone', blend, rot = 0) {
  if (alpha <= .01 || size < 2) return;
  if (x < view.x - size - 60 || x > view.x + W + size + 60 || y < view.y - size - 120 || y > view.y + H + size + 60) return;   /* 屏外不画 */
  const tex = scene.textures['cube_' + mat] || scene.textures.cube_stone, s = nextSprite(l, tex);
  setAnchor(s, CUBE_AX, CUBE_AY); const k = size * CUBE_K / tex.width; s.scale.set(k, k);
  s.position.set(x, y); s.tint = hex(color); s.alpha = alpha > 1 ? 1 : alpha; setRot(s, rot);
  setBlend(s, blend || ((BLOCK_MATS[mat] && BLOCK_MATS[mat].emit) ? 'add' : 'normal')); BLK.cells++;
}
/* 沿线段排满立方体（取代一切“线 / 光束”）：o = { size, color, core, alpha, mat, blend, jag, seed, gap, taper, flicker, z }
   cubes 沿线密排（间距 gap，缺省 size×.7，互相叠压成实心方柱）；jag 为锯齿抖动幅度（闪电用）；core 为中心亮芯的颜色（缺省不画）。
   返回放下的方块数 */
function wchain(l, x0, y0, x1, y1, o = {}) {
  const d = Math.hypot(x1 - x0, y1 - y0); if (d < 1) return 0;
  const size = o.size || 14, gap = o.gap || size * .7, n = Math.max(1, Math.ceil(d / gap)), a = Math.atan2(y1 - y0, x1 - x0), nx = -Math.sin(a), ny = Math.cos(a);
  const mat = o.mat || 'spark', blend = o.blend === undefined ? 'add' : o.blend, al = o.alpha === undefined ? 1 : o.alpha, z = o.z || 0;
  const fl = o.flicker ? Math.floor(FX.t * o.flicker) : 0;
  for (let i = 0; i <= n; i++) {
    const t = i / n, off = o.jag ? Math.sin((o.seed || 0) * 12.9 + i * 7.3 + fl * 3.1) * o.jag * Math.sin(t * Math.PI) : 0;
    const k = o.taper ? 1 - o.taper * t : 1, px = x0 + (x1 - x0) * t + nx * off, py = y0 + (y1 - y0) * t + ny * off - z;
    wcube(l, px, py, size * k, o.color || '#ffffff', al, mat, blend);
    if (o.core && (i % 2 === 0 || n < 6)) wcube(l, px, py - size * .08, size * k * .52, o.core, Math.min(1, al * 1.1), 'spark', 'add');
  }
  return n;
}
/* 竖直方柱：从 (x,y) 脚底向上堆叠立方体（雷柱 / 火柱 / 光柱 / 冰锥）。w 为底部边长，taper 为顶端收细比例，sway 为摇摆幅度 */
function wpillar(l, x, y, h, w, color, alpha = 1, mat = 'fire', blend, o = {}) {
  const gap = w * (o.gapK || .78), n = Math.max(1, Math.ceil(h / gap)), taper = o.taper || 0, sway = o.sway || 0, ph = o.phase || 0;
  for (let i = 0; i < n; i++) {
    const t = i / Math.max(1, n - 1), k = 1 - taper * t, sx = sway ? Math.sin(FX.t * (o.swaySpeed || 8) + ph + i * .7) * sway * t : 0;
    const c = o.gradient ? mixColor(color, o.gradient, t) : color;
    wcube(l, x + sx, y - i * gap, w * k, c, alpha * (1 - (o.fade || 0) * t), mat, blend, o.spin ? Math.sin(FX.t * 3 + i) * o.spin : 0);
  }
  return n;
}
/* 立方体环（俯视略压扁成椭圆）：count 个方块绕圈，phase 为旋转相位，squash 为纵向压扁，z 为抬高；可用来画冲击波 / 龙卷风层 / 光环 */
function wcubeRing(l, x, y, r, count, size, color, alpha = 1, mat = 'stone', blend, phase = 0, squash = .78, z = 0, o = {}) {
  for (let i = 0; i < count; i++) {
    const a = phase + i * TAU / count, rr = r * (1 + (o.wobble ? Math.sin(a * 3 + FX.t * 5) * o.wobble : 0));
    const c = o.palette ? o.palette[i % o.palette.length] : color;
    wcube(l, x + Math.cos(a) * rr, y + Math.sin(a) * rr * squash - z, size, c, alpha, mat, blend, o.spin ? FX.t * o.spin + i : 0);
  }
}
/* 地面方块砖（扁平正面砖，用于地面印记：霜地 / 焦痕 / 符文 / 蛛网垫）。仍属方块风语言 */
function wtile(l, x, y, size, color, alpha = 1, mat = 'stone', blend) { putBlock(l, 'tile', mat, x, y, size, color, alpha, blend); }

/* ---------- 方块粒子：体量夸张、带重力和弹跳，砸地迸溅用 ---------- */
const WFX = { t: -1, used: 0 };
function wfxBudget(n) {
  if (WFX.t !== FX.t) { WFX.t = FX.t; WFX.used = 0; }
  const room = Math.max(0, Math.floor(220 * FX.q) - WFX.used), k = Math.min(n, room); WFX.used += k; return k;
}
/* 方块碎屑迸溅：o = { colors, mat, sizeMin, sizeMax, speedMin, speedMax, vzMin, vzMax, life, grav, bounce, bounces, hot, blend, dir, spread, lift, scatter, spin, drag }
   不指定 dir 时向四周迸出（radial）；指定 dir + spread 时是扇形。数量受每帧预算与 FX.q 限制，返回实际数量 */
function wdebris(x, y, n, o = {}) {
  const cnt = wfxBudget(Math.ceil(n * FX.q)), pal = o.colors || ['#ffffff'], radial = o.dir === undefined;
  for (let i = 0; i < cnt; i++) {
    const a = radial ? rnd(0, TAU) : o.dir + rnd(-(o.spread === undefined ? .6 : o.spread), (o.spread === undefined ? .6 : o.spread)), sp = rnd(o.speedMin === undefined ? 90 : o.speedMin, o.speedMax === undefined ? 340 : o.speedMax);
    fxAddCubeParticle(x + rnd(-(o.scatter || 0), (o.scatter || 0)), y + rnd(-(o.scatter || 0), (o.scatter || 0)), pick(pal), rnd(o.sizeMin || 7, o.sizeMax || 16), {
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * .8 - rnd(0, o.lift || 0), life: rnd((o.life || 1) * .6, (o.life || 1) * 1.15), z: o.z || 0, vz: rnd(o.vzMin === undefined ? 160 : o.vzMin, o.vzMax === undefined ? 420 : o.vzMax),
      grav: o.grav === undefined ? 980 : o.grav, rot: rnd(0, TAU), vr: rnd(-(o.spin || 14), o.spin || 14), drag: o.drag, mat: o.mat || 'stone',
      bounce: o.bounce === undefined ? .45 : o.bounce, friction: .62, bounces: o.bounces === undefined ? 2 : o.bounces, blend: o.blend, hot: o.hot });
  }
  return cnt;
}
/* 砸地：一次夸张的冲击——白闪十字 + 两三圈阶梯方块冲击环 + 一大蓬带弹跳的方块碎屑 + 尘土 + 可选地裂 / 焦痕。R 为影响半径（像素）。
   o = { colors, mat, power(.5~2), crack, scorch, shake, flash:[rgb,alpha], dust } */
function wslam(x, y, R, o = {}) {
  const pal = o.colors || ['#ffffff', '#ffd54f', '#ff8a50'], mat = o.mat || 'stone', pw = o.power || 1, c0 = pal[0], c1 = pal[1] || pal[0];
  fxSpawnCross(x, y, '#ffffff', Math.max(20, R * .3), .16, true);
  fxSpawnStepRing(x, y, c1, R * .1, R * .85, .34, Math.max(7, Math.round(R * .06)), mat === 'fire' || mat === 'spark' ? mat : 'metal');
  fxSpawnStepRing(x, y, c0, R * .06, R * 1.05, .46, Math.max(8, Math.round(R * .07)), 'glass');
  if (pw >= 1) fxSpawnStepRing(x, y, '#ffffff', R * .04, R * 1.25, .6, Math.max(9, Math.round(R * .08)), 'bone');
  wdebris(x, y, Math.round((18 + R * .22) * pw), { colors: pal, mat, sizeMin: 8, sizeMax: 14 + R * .06, speedMin: 120, speedMax: 260 + R * 1.3, vzMin: 200, vzMax: 520 + R, life: 1.3, hot: o.hot, blend: o.blend, scatter: R * .12 });
  if (o.dust !== false) fxSpawnDustBurst(x, y, Math.round(8 * pw), [fxMixColor(c0, '#7a6a5a', .5), '#8a7a6a'], { scatter: R * .25, sizeMin: 8, sizeMax: 18 + R * .05, speedMin: 30, speedMax: 140 + R * .5, lifeMin: .5, lifeMax: 1.2, vzMin: 30, vzMax: 140, grav: 300, lift: 20, mat: 'wool', drag: 1.8 });
  if (o.crack) addCracks(x, y, R * 1.1, 7, 7);
  if (o.scorch) decalScorch(x, y, R * .7);
  if (o.shake) shake(o.shake);
  if (o.flash) screenFlash(o.flash[0], o.flash[1]);
}
/* 整屏染色（只做很淡的氛围色，不当主体）与方块暗角 */
function wultTint(color, alpha) {
  if (alpha <= .005) return;
  scene.layers.screen.flat.rect(0, 0, W, H).fill({ color: hex(color), alpha: Math.min(.5, alpha) });
}
function wultVignette(color, alpha, rings = 6) { if (alpha > .01) blockVignette(scene.layers.screen, color, alpha, rings, 6, 8); }
/* 持续震屏（FX.rumble 的抖动像素幅度，尊重“震屏：关闭”设置），由核心每帧回写，演员只管设 U.rumble */
function wultRumble(k) { FX.rumble = CAMERA.enabled ? Math.min(k * WEAPON_ULT.rumble.k, WEAPON_ULT.rumble.max) : 0; }
/* 随形态缩放的视觉数量：n 为满级（形态 9、vk=1.3）时的数量，低形态按比例缩小，至少保留 min 个 */
function wultN(U, n, min = 1) { return Math.max(min, Math.round(n * U.vk / WEAPON_ULT.vk[WEAPON_ULT.vk.length - 1])); }
/* 街机式重击：镜头瞬间放大一点 + 可选顿帧（慢动作），每次大招最多用 2~3 次，只给最高潮 */
function wultPunch(zoom = .006, slowDur = 0, slowScale = .4) { if (CAMERA.enabled) FX.zoom = Math.max(FX.zoom, zoom); if (slowDur > 0) slowmo(slowDur, slowScale); }
function wultText(id, spec) { WEAPON_ULT.list[id] = spec; }
function drawWeaponUlt() {
  const U = game.wultCast; if (!U) return;
  const actor = WULT_ACTORS[U.wid]; if (actor.draw) actor.draw(U, wultLayers());
}