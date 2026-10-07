'use strict';
/* 武器大招 · 火系与爆破：蚊香（焚香天阵）/ 火焰喷射（焚天火山）/ 集束爆破（核爆蘑菇云）/ 鞭炮连爆（万炮齐鸣）
   逻辑与绘制写在同一个演员里，约定见 weapon_ult.js。 */

function wfHitSpark(x, y, color, size, burst = false) {
  fxSpawnCross(x, y, '#ffffff', size, .11, true);
  if (burst && FX.q > .45 && !wfParticlesThin()) {
    fxBurstCubes(x, y, -Math.PI / 2, 3, 3, 5.8, Math.PI, 60, 150, [color, '#ffffff', '#ffd54f'], {
      radial: true, lifeMin: .2, lifeMax: .42, vzMin: 40, vzMax: 118, grav: 760, mat: 'fire', blend: 'add', hot: true,
    });
  }
}
function wfPushOut(x, y, R, amt) {
  for (const e of enemies) {
    if (e.dead || e.king) continue;
    const dx = e.x - x, dy = e.y - y, d = Math.hypot(dx, dy) || 1, lim = R + e.r;
    if (d >= lim) continue;
    const m = (1 - d / lim) * amt * kb(e);
    e.x += dx / d * m;
    e.y += dy / d * m;
  }
}
function wfArcPos(x0, y0, x1, y1, t, arc) {
  return { x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t - Math.sin(Math.PI * t) * arc };
}
function wfLineAngle(x0, y0, x1, y1) { return Math.atan2(y1 - y0, x1 - x0); }
function wfSoftSmoke(l, x, y, age, size, alpha, tint = '#b8b0a8') {
  if (alpha <= .02) return;
  for (let i = 0; i < 2; i++) {
    const u = age + i * .13, px = x + Math.sin(u * 4.1 + i) * size * .22, py = y - u * size * .55;
    wcube(l, px, py, size * (1 - i * .18), mixColor(tint, '#ffffff', .2 * i), alpha * (.65 - i * .18), 'wool', undefined, u * 2.2);
  }
}
function wfVisTierK(T) { return T >= 9 ? .58 : T >= 8 ? .6 : T >= 7 ? .62 : T >= 6 ? .64 : T >= 5 ? .66 : 1; }
function wfHeroTierK(T) { return T >= 9 ? .56 : T >= 8 ? .58 : T >= 7 ? .6 : T >= 6 ? .63 : T >= 5 ? .66 : 1; }
function wfVisR(T, r, hero = false) { return r * (hero ? wfHeroTierK(T) : wfVisTierK(T)); }
function wfTierGrow(T, t5, rate = .08) { return T < 5 ? t5 : t5 * Math.pow(1 + rate, T - 5); }
function wfSizeCap(size, hero = false) { return Math.min(size, (hero ? 110 : 70) * wultScaleK()); }
function wfCellsThin() { return typeof BLK !== 'undefined' && BLK && BLK.cells > 5200; }
function wfCellsHard() { return typeof BLK !== 'undefined' && BLK && BLK.cells > 6600; }
function wfParticlesThin() { return typeof particles !== 'undefined' && particles.length > 650; }
function wfTrimParticles(max) { if (typeof particles === 'undefined') return; while (particles.length > max) particles.pop(); }
function wfBigBeat(x, y, R, colors, o = {}) {
  const pal = colors || ['#ffffff', '#ffd180', '#ff7a24'];
  const pThin = wfParticlesThin();
  const debrisN = Math.max(10, Math.round((o.debris || Math.max(60, Math.round(R * .32))) * (pThin ? .28 : .6)));
  const ringN = Math.max(3, Math.round((o.ringN || 10) * (pThin ? .36 : .64)));
  explosion(x, y, o.explColor || pal[1] || pal[0], o.explSize || 2);
  wslam(x, y, R, {
    colors: pal, mat: o.mat || 'fire', power: o.power || 1.5, crack: o.crack !== false, scorch: o.scorch !== false,
    shake: o.shake || 10, flash: o.flash, hot: true,
  });
  wdebris(x, y, debrisN, {
    colors: pal, mat: o.debrisMat || o.mat || 'fire', sizeMin: o.sizeMin || 8, sizeMax: o.sizeMax || Math.max(14, R * .1),
    speedMin: o.speedMin || 90, speedMax: o.speedMax || (220 + R * .85), vzMin: o.vzMin || 140, vzMax: o.vzMax || (360 + R * .45),
    life: o.life || (pThin ? .58 : .74), grav: o.grav || 920, bounce: o.bounce === undefined ? .45 : o.bounce, bounces: o.bounces === undefined ? 2 : o.bounces,
    hot: true, blend: o.blend === undefined ? 'add' : o.blend, scatter: o.scatter || R * .14,
  });
  if (o.ring !== false) fxVoxelBurstRing(x, y, ringN, o.ringR || (R * .82), o.ringLife || (pThin ? .18 : .28), pal, Math.max(5, (o.ringSize || 10) * .82), o.ringMat || 'fire');
  if (o.push) wfPushOut(x, y, R * (o.pushR || 1), o.push);
  if (o.punch) wultPunch(o.punch);
  if (o.bigPunch) wultPunch(.008, .1, .35);
}

function wcoPoint(U, arm, th) {
  const a = U.ph + arm * TAU / U.arms + th, r = U.a * th;
  return { x: U.cx + Math.cos(a) * r, y: U.cy + Math.sin(a) * r, a, r };
}
function wcoTangent(U, arm, th) {
  const p0 = wcoPoint(U, arm, Math.max(0, th - .08));
  const p1 = wcoPoint(U, arm, Math.min(U.thMax, th + .08));
  return wfLineAngle(p0.x, p0.y, p1.x, p1.y);
}
function wcoInfo(U, x, y) {
  const dx = x - U.cx, dy = y - U.cy, rho = Math.hypot(dx, dy), phi = Math.atan2(dy, dx);
  let best = { d: 1e9, th: 0 };
  for (let k = 0; k < U.arms; k++) {
    let f = (phi - U.ph - k * TAU / U.arms) % TAU;
    if (f < 0) f += TAU;
    const turn = Math.max(0, Math.round((rho / U.a - f) / TAU));
    const th = f + turn * TAU, d = Math.abs(rho - U.a * th);
    if (d < best.d) best = { d, th };
  }
  return best;
}
function wcoDrawPhoenix(L, x, y, a, size, alpha, blue) {
  const col0 = blue ? '#8fd9ff' : '#ff8a3a', col1 = blue ? '#eaf7ff' : '#ffd180', col2 = blue ? '#5db4ff' : '#ff562e';
  const flap = .72 + .28 * Math.sin(FX.t * 11 + a * 1.7), nx = -Math.sin(a), ny = Math.cos(a);
  weaponVfxFlameHead(L.fx, x, y - size * .08, a, wfSizeCap(size * .92, true), col0, alpha, blue);
  wcube(L.fx, x - Math.cos(a) * size * .55, y - Math.sin(a) * size * .55, wfSizeCap(size * .68, true), mixColor(col0, col1, .18), alpha * .82, 'fire', 'add', FX.t * 4);
  for (const s of [-1, 1]) {
    const wx = x - Math.cos(a) * size * .12 + nx * s * size * .22;
    const wy = y - Math.sin(a) * size * .12 + ny * s * size * .22;
    const tx = x - Math.cos(a) * size * .6 + nx * s * size * (1.45 + .3 * flap);
    const ty = y - Math.sin(a) * size * .25 + ny * s * size * (.95 + .35 * flap) - Math.sin(FX.t * 9 + s) * size * .18;
    wchain(L.fx, wx, wy, tx, ty, { size: wfSizeCap(size * .24), gap: size * .2, color: col1, core: null, alpha: alpha * .72, mat: 'fire', blend: 'add', taper: .35 });
  }
  for (let i = 0; i < 5; i++) {
    const q = (i + 1) / 5, tx = x - Math.cos(a) * size * (.7 + q * .95), ty = y - Math.sin(a) * size * (.7 + q * .95) + Math.sin(FX.t * 7 + i) * size * .08;
    wcube(L.fx, tx + nx * Math.sin(i + FX.t * 8) * size * .12, ty, wfSizeCap(size * (.34 - i * .04)), i < 2 ? col1 : col2, alpha * (.62 - i * .07), 'fire', 'add', FX.t * 3 + i);
  }
  wcube(L.fx, x + nx * size * .16, y + ny * size * .16, wfSizeCap(size * .13), mixColor(col1, '#ffffff', .25), alpha * .82, 'spark', 'add');
  wcube(L.fx, x - nx * size * .16, y - ny * size * .16, wfSizeCap(size * .13), mixColor(col1, '#ffffff', .25), alpha * .82, 'spark', 'add');
}

/* ---------- 火焰喷射 · 炎龙焚天 ---------- */
/* 核心：火龙从主角掌心腾空，拖着方块鳞甲长躯在屏内按「路点 + 限速转向 + 撞边反弹」乱飞乱撞，
   龙头、龙身与长尾每一节都是碰撞体：扫过蚊子就结算一次完整撞击伤害（每条龙对同一目标有短冷却），
   撞到屏幕边缘迸出火浪。整条飞行路径在释放瞬间预演好（路点混入蚊群密集点），
   伤害校准直接统计「预演轨迹的覆盖时段」——校准与实时共用同一轨迹、同一冷却规则。 */
const WEL_FD_CFG = [
  { n: 1, size: 64, speed: 430, turn: 2.3, tail: 1.3, cd: .6 },
  { n: 1, size: 66, speed: 450, turn: 2.4, tail: 1.4, cd: .6 },
  { n: 1, size: 68, speed: 470, turn: 2.5, tail: 1.5, cd: .6 },
  { n: 2, size: 62, speed: 490, turn: 2.5, tail: 1.4, cd: .6 },
  { n: 2, size: 64, speed: 510, turn: 2.6, tail: 1.55, cd: .58 },
  { n: 2, size: 66, speed: 520, turn: 2.7, tail: 1.6, cd: .58 },
  { n: 3, size: 58, speed: 540, turn: 2.7, tail: 1.6, cd: .55 },
  { n: 3, size: 60, speed: 560, turn: 2.8, tail: 1.7, cd: .55 },
  { n: 3, size: 62, speed: 580, turn: 2.9, tail: 1.8, cd: .5 },
];
/* 体素贴图按目标宽度（像素）换算每体素边长：贴图宽 w 是烘焙像素，px 是烘焙时的体素边长 */
function wfdVoxU(entry, widthPx) { return widthPx * entry.px / entry.w; }
function wfdPal(U, lane = 0) {
  if (U.T >= 9) return { body: '#e0a22a', body2: '#b57f16', belly: '#ffe9b8', fin: '#ffd54f', mane: '#fff3c8', horn: '#ffe9c2', hot: '#fff7e0', trail: '#8a5a14', head: 2 };
  if (U.T >= 6) return lane % 2 ? { body: '#3f7fc9', body2: '#2c619f', belly: '#d8f2ff', fin: '#8fd4ff', mane: '#7cc4ff', horn: '#e8f6ff', hot: '#f2fbff', trail: '#16365e', head: 1 }
    : { body: '#2f6fc0', body2: '#255a9e', belly: '#cfeaff', fin: '#5cb0ff', mane: '#5cb0ff', horn: '#dff2ff', hot: '#f2fbff', trail: '#12335e', head: 1 };
  return { body: '#cf3a20', body2: '#a92a16', belly: '#ffd68a', fin: '#ff9a2e', mane: '#ff8a1f', horn: '#ffe2ad', hot: '#fff2ba', trail: '#5c1d10', head: 0 };
}
/* 预演飞行路径：朝路点限速转向、撞屏边反弹（反弹帧记 crash 供演出用） */
function wfdBuildPath(U, d) {
  const dt = 1 / 30, speed = d.speed, total = Math.max(1, Math.round((d.tEnd - d.t0) / dt));
  const pts = [{ x: d.sx, y: d.sy, a: d.a0, crash: false }];
  let x = d.sx, y = d.sy, a = d.a0, wi = 0, wp = d.waypoints[0], m = d.margin;
  for (let i = 0; i < total; i++) {
    const want = Math.atan2(wp.y - y, wp.x - x);
    const da = angDiff(a, want), maxT = d.turn * dt;
    a += Math.abs(da) > maxT ? Math.sign(da) * maxT : da;
    x += Math.cos(a) * speed * dt;
    y += Math.sin(a) * speed * dt;
    let crash = false;
    if (x < m) { x = m; a = Math.PI - a; crash = true; }
    else if (x > W - m) { x = W - m; a = Math.PI - a; crash = true; }
    if (y < m) { y = m; a = -a; crash = true; }
    else if (y > H - m) { y = H - m; a = -a; crash = true; }
    if (Math.hypot(wp.x - x, wp.y - y) < d.wpR) { wi = (wi + 1) % d.waypoints.length; wp = d.waypoints[wi]; }
    pts.push({ x, y, a, crash });
  }
  return pts;
}
/* T9 终幕：末段替换成「昂首再俯冲」，直坠屏幕中心 */
function wfdApplyDive(U, d) {
  const diveN = Math.min(d.path.length - 1, Math.round(1.2 * 30));
  const from = d.path[d.path.length - diveN];
  const tgt = { x: W * .5, y: H * .74 };
  let px = from.x, py = from.y;
  for (let i = 0; i < diveN; i++) {
    const u = i / Math.max(1, diveN - 1);
    const nx = from.x + (tgt.x - from.x) * u;
    const ny = from.y + (tgt.y - from.y) * u - Math.sin(u * Math.PI) * 170 * U.sc;
    const p = d.path[d.path.length - diveN + i];
    p.x = nx; p.y = ny; p.a = Math.atan2(ny - py, nx - px);
    px = nx; py = ny;
  }
}
/* 身体关节点：与实时判定、校准采样共用同一套采样（头 + 每 3 帧一节） */
function wfdBodyIndex(d, f) {
  const joints = [f];
  const tailN = Math.round(d.tail * 10);
  for (let k = 1; k <= tailN; k++) { const idx = f - 2 - 3 * k; if (idx < 0) break; joints.push(idx); }
  return joints;
}
/* 校准采样：每 0.1s 一帧的全身关节点（带包围盒，供 cover 快速跳过）。
   采样必须细于单次扫过时长（约 0.18s），否则覆盖时段会在两次采样之间漏掉、伤害虚高 */
function wfdHitFrames(U, d) {
  const out = [], dt = .1;
  for (let t = d.t0; t <= d.tEnd; t += dt) {
    const f = Math.min(d.path.length - 1, Math.round((t - d.t0) * 30));
    const joints = wfdBodyIndex(d, f);
    const head = d.path[f];
    let minx = head.x, miny = head.y, maxx = head.x, maxy = head.y;
    const pts = [];
    for (let k = 1; k < joints.length; k++) {
      const p = d.path[joints[k]];
      pts.push(p);
      minx = Math.min(minx, p.x); maxx = Math.max(maxx, p.x);
      miny = Math.min(miny, p.y); maxy = Math.max(maxy, p.y);
    }
    out.push({ x0: head.x, y0: head.y, minx: minx - d.bodyR, miny: miny - d.bodyR, maxx: maxx + d.bodyR, maxy: maxy + d.bodyR, pts });
  }
  d.dedup = Math.max(1, Math.round(d.cd / dt));
  return out;
}
/* 撞击特效：命中火花 + 周期爆点；T8 起撞击迸出龙吟冲击环 */
function wfdHitFx(U, e, d, headHit) {
  const pal = wfdPal(U, d.lane);
  d.fxN = (d.fxN || 0) + 1;
  wfHitSpark(e.x, e.y, pal.fin, 9 + (headHit ? 4 : 0), d.fxN % 3 === 0);
  if (d.fxN % 3 === 0) explosion(e.x, e.y, pal.mane, .62);
  if (headHit && U.T >= 8 && d.fxN % 5 === 0) {
    fxSpawnStepRing(e.x, e.y, pal.fin, 8, 30 + U.T * 2, .24, 6, 'fire');
    welPulseSfx(U, 'fd-roar', .3, 'fireBlast');
  }
  welPulseSfx(U, 'fd-hit', .13, 'fireHit');
}
/* 撞屏爆点 */
function wfdCrashFx(U, d, head) {
  const pal = wfdPal(U, d.lane);
  const x = U.ox + head.x, y = U.oy + head.y;
  explosion(x, y, pal.mane, 1);
  fxSpawnStepRing(x, y, pal.fin, 10, 34, .22, 6, 'fire');
  wdebris(x, y, 8, { colors: [pal.fin, pal.hot, '#ffffff'], mat: 'fire', sizeMin: 6, sizeMax: 10, speedMin: 120, speedMax: 260, vzMin: 100, vzMax: 220, life: .4, grav: 800, hot: true, blend: 'add', scatter: 10 });
  shake(1.2);
}
/* 实时撞击：龙头、龙身、长尾全是碰撞体；每条龙对同一目标有冷却，T5 起命中带推挤 */
function wfdUpdateDragons(U, dt) {
  const t = U.t;
  for (const d of U.dragons) {
    if (t < d.t0 || t > d.tEnd) continue;
    const f = Math.min(d.path.length - 1, Math.round((t - d.t0) * 30));
    const head = d.path[f];
    const joints = wfdBodyIndex(d, f);
    const pts = joints.map(i => d.path[i]);
    const wx = U.ox + head.x, wy = U.oy + head.y;
    for (const e of U.on) {
      const last = d.hit.get(e) || -99;
      if (t - last < d.cd) continue;
      const ex = e.x - U.ox, ey = e.y - U.oy;
      let ok = false;
      if (Math.hypot(ex - head.x, ey - head.y) < d.headR + e.r) ok = true;
      else for (let k = 1; k < pts.length && !ok; k++) {
        if (segDist(ex, ey, pts[k - 1].x, pts[k - 1].y, pts[k].x, pts[k].y) < d.bodyR + e.r) ok = true;
      }
      if (ok) {
        d.hit.set(e, t);
        wultHit(U, e, 1, wx, wy);
        wfdHitFx(U, e, d, true);
        igniteEnemy(e, 1.8, 0);
        if (U.T >= 5 && !e.king) { const dd = Math.hypot(e.x - wx, e.y - wy) || 1; e.x += (e.x - wx) / dd * 26 * kb(e); e.y += (e.y - wy) / dd * 26 * kb(e); }
      }
    }
    if (head.crash && wfGateAt(U, 'fd-crash' + d.lane + Math.floor(f / 9), t, 'impact')) wfdCrashFx(U, d, head);
  }
}
/* 蓄势：主角掌心聚火，龙头在火球中成型 */
function wfdDrawCharge(U, L, pal, c0) {
  const k = clamp(U.t / U.entry, 0, 1), x = U.ox + U.px, y = U.oy + U.py - 10;
  wcubeRing(L.ground, x, y, (40 + k * 62) * U.sc, 10, 11, pal.fin, .36 * k, 'fire', 'add', FX.t * 2.4, .7);
  wcubeRing(L.ground, x, y, (22 + k * 36) * U.sc, 8, 9, pal.hot, .26 * k, 'glass', 'add', -FX.t * 1.8, .68);
  wpillar(L.fx, x, y, (80 + k * 140) * U.sc, 20, c0, .52 * k, 'fire', 'add', { taper: .5, sway: 6, gradient: pal.hot, fade: .5, phase: U.seed });
  /* 盘绕蓄势：大龙头绕主角盘旋一圈，肉眼即知「龙要出来了」 */
  const orbitA = FX.t * 5 + k * TAU * 1.15, orbitR = (40 + k * 34) * U.sc;
  const hpx = x + Math.cos(orbitA) * orbitR, hpy = y + Math.sin(orbitA) * orbitR * .7 - 10;
  const headEntry = weaponVfxFireDragonHeadEntry(orbitA + Math.PI / 2, pal.head);
  const hu = wfdVoxU(headEntry, Math.min(200, (56 + k * 44) * U.sc));
  voxDraw(L.fx, headEntry, hpx, hpy, hu, '#ffffff', .4 + k * .55, false);
  for (let i = 0; i < 5; i++) {
    const a = FX.t * 3 + i * TAU / 5;
    wcube(L.fx, x + Math.cos(a) * (26 + k * 24), y + Math.sin(a) * (16 + k * 14) - 10, Math.min(20, 8 + k * 5), i % 2 ? pal.mane : pal.hot, .55 * k, 'fire', 'add');
  }
}
/* 绘制一条龙：粗壮的体素鳞节长躯（描边倒角，与敌人同一管线）+ 蛇形游动 + 贴身火衣 + 龙头 + 龙须 + 焰息火舌；
   龙身扫过的地面留下焦痕与逐渐矮下去的火柱，一路烧出来的火径让人一眼看出龙飞过哪里 */
function wfdDrawDragon(U, L, d, lod) {
  const pal = wfdPal(U, d.lane);
  const f = clamp(Math.round((U.t - d.t0) * 30), 0, d.path.length - 1);
  const born = clamp((U.t - d.t0) / .3, 0, 1);
  if (born <= 0) return;
  const head = d.path[f];
  const joints = wfdBodyIndex(d, f);
  const n = joints.length;
  const S = d.size * (1 + .05 * d.lane) * wultBack(born);
  const ox = U.ox, oy = U.oy;
  /* 蛇形游动：身体各节绕路径法线起伏（头小尾大），龙头上下浮动 */
  const wig = k => Math.sin(FX.t * 9 - k * .82) * S * (.05 + (k / Math.max(1, n - 1)) * .14);
  const hx = ox + head.x, hy = oy + head.y + Math.sin(FX.t * 6 + d.lane * 2) * S * .08;
  const cA = Math.cos(head.a), sA = Math.sin(head.a);
  /* 焚径：沿龙飞过的路线铺焦黑地砖与余烬，越久远的点火柱越矮 */
  const trailN = wfCellsHard() ? 8 : wfCellsThin() ? 12 : lod > 1 ? 20 : 15, trailLife = 84;
  for (let i = trailN - 1; i >= 0; i--) {
    const idx = f - 5 - i * 4;
    if (idx < 0) continue;
    const k = 1 - (f - idx) / trailLife;
    if (k <= .04) continue;
    const p = d.path[idx], x = ox + p.x, y = oy + p.y;
    wtile(L.ground, x, y + 8, Math.min(72, S * .95) * (.7 + .3 * k), i % 2 ? '#2a1610' : '#3b1e12', .62 * k, 'stone');
    wcube(L.ground, x, y + 4, S * .52 * k, pal.fin, .4 * k, 'fire', 'add', i);
    if (lod > 0 && i % 2 === 0) wpillar(L.fx, x + Math.sin(i * 1.7) * S * .12, y + 4, S * (.5 + 1.15 * k), S * (.26 + .22 * k), pal.fin, .78 * k, 'fire', 'add', { taper: .55, sway: S * .06, phase: i + d.lane, gradient: pal.hot, fade: .4, gapK: .7 });
  }
  /* 龙躯：从尾到头逐节体素鳞块（描边倒角 + 蛇形起伏），每节身后垫一团火衣 */
  for (let k = n - 1; k >= 1; k--) {
    const p = d.path[joints[k]], q = d.path[joints[k - 1]];
    const segA = Math.atan2(q.y - p.y, q.x - p.x);
    const nx = -Math.sin(segA), ny = Math.cos(segA);
    const tt = k / Math.max(1, n - 1);
    const sz = Math.min(120, S * (1 - tt * .42) * (1 + .04 * Math.sin(FX.t * 9 + k * 1.1)));
    const w2 = wig(k);
    const px = ox + p.x + nx * w2, py = oy + p.y + ny * w2;
    const qx = ox + q.x + nx * wig(k - 1), qy = oy + q.y + ny * wig(k - 1);
    wchain(L.fx, px, py, qx, qy, { size: Math.max(12, sz * .6), gap: sz * .5, color: pal.fin, core: null, alpha: .55, mat: 'fire', blend: 'add', taper: 0, seed: k * 3 + d.lane, flicker: 14 });
    wcube(L.fx, px, py - sz * .1, sz * 1.1, pal.fin, .3, 'fire', 'add', FX.t * 3 + k);
    voxDraw(L.fx, weaponVfxFireDragonSegEntry(segA, pal.head), px, py + sz * .14, sz * .2, '#ffffff', 1, false);
    if (k % 2 === 0 && lod > 0) {
      const up = (FX.t * 2.2 + k * .4) % 1;
      wcube(L.fx, px + Math.sin(k * 2.1) * sz * .3, py - up * 46 - sz * .3, Math.max(5, sz * (.26 - up * .1)), up < .5 ? pal.hot : pal.mane, .75 * (1 - up), 'fire', 'add');
    }
    /* 利爪（T5+） */
    if (U.T >= 5 && (k === 3 || k === 7)) {
      for (const s of [-1, 1]) for (let c2 = 0; c2 < 3; c2++) {
        const off = .5 + c2 * .17;
        wcube(L.fx, px + nx * s * sz * off - Math.cos(segA) * sz * (c2 === 1 ? .2 : -.12), py + ny * s * sz * off - Math.sin(segA) * sz * (c2 === 1 ? .2 : -.12), Math.max(8, sz * .2), pal.horn, .95, 'stone');
      }
    }
    /* 尾尖甩带（T5+） */
    if (U.T >= 5 && k === n - 1) {
      const whip = Math.sin(FX.t * 7 + d.lane * 2) * .6;
      for (let w3 = 1; w3 <= 4; w3++) {
        const wx2 = px - Math.cos(segA) * sz * w3 * .85 + nx * whip * w3 * sz * .38;
        const wy2 = py - Math.sin(segA) * sz * w3 * .85 + ny * whip * w3 * sz * .38;
        wcube(L.fx, wx2, wy2, Math.max(8, sz * (.7 - w3 * .1)), w3 === 1 ? pal.hot : pal.fin, .88 - w3 * .12, 'fire', 'add');
      }
    }
  }
  /* 龙头身后周期性吐出翻滚大火团 */
  const puffT = ((U.t - d.t0) * 1.6 + d.lane * .37) % 1;
  if (lod > 0 && puffT < .34) {
    const back = puffT / .34;
    const bx = hx - cA * S * (1.5 + back * 1.6), by = hy - sA * S * (1.5 + back * 1.6) - back * 22;
    wcube(L.fx, bx, by, S * (.5 - back * .14), back < .5 ? pal.hot : pal.mane, .85 * (1 - back), 'fire', 'add', back * 8);
    wcube(L.fx, bx + Math.sin(FX.t * 7 + d.lane) * S * .22, by - 8, S * (.28 - back * .07), '#ffffff', .6 * (1 - back), 'fire', 'add');
  }
  /* 夸张龙头：更大、上下浮动 */
  const headEntry = weaponVfxFireDragonHeadEntry(head.a, pal.head);
  voxDraw(L.fx, headEntry, hx, hy - S * .2, S * .15, '#ffffff', 1, false);
  /* 龙须：吻侧两条火须向后大摆 */
  for (const s of [-1, 1]) {
    let wx = hx + cA * S * 1.7 + sA * s * -S * .38, wy = hy + sA * S * 1.7 - cA * s * -S * .38;
    for (let k2 = 0; k2 < 5; k2++) {
      const sway2 = Math.sin(FX.t * 9 + k2 * 1.5 + s * 2) * S * (.16 + .14 * k2);
      const nx2 = wx - cA * S * (.7 + k2 * .62) + sA * s * (S * .16 + sway2);
      const ny2 = wy - sA * S * (.7 + k2 * .62) - cA * s * (S * .16 + sway2);
      wcube(L.fx, nx2, ny2 - S * .07, Math.max(6, S * (.24 - k2 * .03)), k2 === 0 ? pal.hot : pal.mane, .88 - k2 * .12, 'fire', 'add');
      wx = nx2; wy = ny2;
    }
  }
  /* 焰息：从吻端喷出一路越喷越粗的火球串（T1~2 是小股鼻息，T3 起周期性大口喷吐） */
  const bt = U.t - d.t0;
  const puff = U.T >= 3 ? clamp(Math.sin(bt * 3.1 + d.lane * 2.1) * 1.5, 0, 1) : .45 + .15 * Math.sin(bt * 9);
  if (puff > .12 && lod > 0) {
    const mx = hx + cA * S * 1.9, my = hy + sA * S * 1.9 - S * .1, len = S * (U.T >= 3 ? 3.2 : 1.5) * puff, m = lod > 1 ? 9 : 6;
    for (let i = 0; i < m; i++) {
      const q = (i + 1) / m, jit = Math.sin(FX.t * 14 + i * 2.3 + d.lane) * S * .16 * q;
      wcube(L.fx, mx + cA * len * q - sA * jit, my + sA * len * q + cA * jit - q * S * .1, S * (.2 + .46 * q), q < .3 ? '#ffffff' : q < .6 ? pal.hot : q < .85 ? pal.fin : pal.mane, .82 * (1 - q * .55) * Math.min(1, puff * 1.5), 'fire', 'add', FX.t * 5 + i);
    }
  }
  /* 头部光晕与火环 */
  weaponVfxGlow(L.fx, hx, hy, S * 3.4, pal.fin, .17);
  if (lod > 0) for (let i = 0; i < 5; i++) {
    const a = FX.t * 3.4 + i * TAU / 5 + d.lane;
    wcube(L.fx, hx + Math.cos(a) * S * 1.2, hy + Math.sin(a) * S * .85 - S * .12, Math.min(18, Math.max(7, S * .15)), i % 2 ? pal.hot : pal.mane, .6, 'fire', 'add');
  }
}

function wfGate(U, key) {
  if (!U.gates) U.gates = Object.create(null);
  if (U.gates[key]) return false;
  U.gates[key] = 1;
  return true;
}
function wfGateAt(U, key, t, sfx) {
  if (U.t < t || !wfGate(U, key)) return false;
  if (sfx) sound.play(sfx);
  return true;
}

function wclCloudDraw(L, x, y, R, age, life, giant, lod, seed) {
  const p = age / life, a = p < .76 ? 1 : clamp(1 - (p - .76) / .24, 0, 1);
  if (a <= .02) return;
  const hard = wfCellsHard(), thin = hard || wfCellsThin();
  const hot = clamp(age / .45, 0, 1), smokeT = clamp(age / 1.2, 0, 1), rise = R * (giant ? 1.28 : 1.08) * wultEase(Math.min(1, age / .92));
  const hotCol = mixColor('#fff6c8', '#ff9430', hot), smokeCol = mixColor('#c95c28', '#463933', smokeT), ringCol = giant ? '#ffe5a0' : '#ffd180';
  const groundR = R * (.58 + .34 * wultEase(Math.min(1, age / .45)));
  wcubeRing(L.ground, x, y + 4, groundR, hard ? 7 : lod > 1 ? 12 : 9, Math.max(8, R * .05 * (1 - hot * .5)), ringCol, .36 * Math.max(0, 1 - age / 1.1), 'fire', 'add', age * 5.4, .62, 0, { wobble: .06, palette: [ringCol, hotCol] });
  const layers = hard ? 2 : thin ? 3 : lod > 1 ? 4 : 3;
  for (let i = 0; i < layers; i++) {
    const q = i / (layers - 1 || 1), sw = R * (.16 - .04 * q) * (1 + .08 * Math.sin(age * 7 + i + seed)), yy = y - rise * q;
    wcube(L.fx, x + Math.sin(seed + i * 1.7) * R * .05, yy, wfSizeCap(Math.max(10, sw * 1.72), i === 0 && giant), mixColor(hotCol, smokeCol, q * .76), .72 * a, i < 2 ? 'fire' : 'stone', i < 2 ? 'add' : undefined, Math.sin(FX.t * 2 + i) * .2);
    if (i > 0 && !hard) wcube(L.fx, x, yy + 6, wfSizeCap(Math.max(8, sw * 1.18)), smokeCol, .46 * a, 'stone', undefined, Math.sin(seed + i) * .18);
  }
  const capY = y - rise, rings = giant ? (hard ? 1 : lod > 1 ? 2 : 2) : (hard ? 1 : 2);
  for (let j = 0; j < rings; j++) {
    const q = j / Math.max(1, rings - 1), rr = R * (.34 + q * .24) * (1 + .06 * Math.sin(age * 4 + j + seed));
    wcubeRing(L.fx, x, capY - q * R * .06, rr, giant ? (lod > 1 ? 10 : 8) : (lod > 1 ? 9 : 7), Math.max(8, R * (.08 - q * .014)), mixColor(hotCol, smokeCol, .42 + q * .4), .46 * a, j === 0 ? 'fire' : 'stone', j === 0 ? 'add' : undefined, age * (.9 + j * .2), .4 + q * .06, 0, { wobble: .06, palette: j === 0 ? [hotCol, ringCol] : [smokeCol, mixColor(smokeCol, '#7a4a35', .35)] });
  }
  wcube(L.fx, x, capY - R * .08, wfSizeCap(Math.max(14, R * .22), giant), mixColor(hotCol, ringCol, .2), .58 * a, 'fire', 'add');
  if (giant && lod > 0) {
    const n = hard ? 2 : thin ? 3 : 4;
    for (let i = 0; i < n; i++) {
      const aa = i * TAU / n + age * 1.4, rr = R * (.78 + .06 * Math.sin(i + age * 3));
      wcube(L.fx, x + Math.cos(aa) * rr, capY + Math.sin(aa) * rr * .26 - R * .04, wfSizeCap(Math.max(9, R * .055), true), i % 2 ? '#ffdba4' : '#ff9a3a', .44 * a, 'fire', 'add', aa);
    }
  }
}

function wcrBurstPalette(seed) {
  const packs = [
    ['#ff5252', '#ffd54f', '#ffffff'],
    ['#ff7b54', '#ffde7a', '#ffffff'],
    ['#ff66c4', '#ffd54f', '#ffffff'],
    ['#4dd0e1', '#ffd54f', '#ffffff'],
  ];
  return packs[Math.floor(Math.abs(seed)) % packs.length];
}
function wcrPatternPoints(kind, cx, cy, R, count, a0) {
  const pts = [];
  for (let i = 0; i < count; i++) {
    const u = i / Math.max(1, count - 1);
    let x = cx, y = cy;
    if (kind === 0) {
      x += Math.cos(a0) * (u - .5) * R * 1.3 + Math.sin(a0) * Math.sin(u * TAU * 1.5) * R * .48;
      y += Math.sin(a0) * (u - .5) * R * .92 - Math.cos(a0) * Math.sin(u * TAU * 1.5) * R * .34;
    } else if (kind === 1) {
      const a = a0 + u * TAU * 1.18, rr = R * (.42 + .18 * Math.sin(u * TAU * 2));
      x += Math.cos(a) * rr;
      y += Math.sin(a) * rr * .74;
    } else if (kind === 2) {
      const zig = Math.sin(u * TAU * 2.5), lin = (u - .5) * R * 1.22;
      x += Math.cos(a0) * lin + Math.sin(a0) * zig * R * .36;
      y += Math.sin(a0) * lin * .8 - Math.cos(a0) * zig * R * .28;
    } else if (kind === 3) {
      const a = a0 + u * TAU * 1.7, rr = R * (.24 + u * .42);
      x += Math.cos(a) * rr + Math.cos(a * 3) * R * .16;
      y += Math.sin(a) * rr * .72 + Math.sin(a * 2) * R * .12;
    } else {
      const a = a0 + u * TAU * 2.05;
      x += Math.cos(a) * R * .52 + Math.cos(a * 3) * R * .15;
      y += Math.sin(a * 2) * R * .28 + Math.sin(a) * R * .2;
    }
    pts.push({ x, y });
  }
  return pts;
}
function wcrDrawConfetti(U, L, ox, oy, lod) {
  const cols = ['#ff5252', '#ffd54f', '#ff66c4', '#4dd0e1', '#ffffff'];
  const full = Math.max(10, wultN(U, U.T >= 8 ? 24 : 20, 10));
  const count = lod > 1 ? full : lod ? Math.max(12, Math.round(full * .58)) : Math.max(8, Math.round(full * .4));
  for (let i = 0; i < count; i++) {
    const sx = wultRand(U.seed + 91, i, 1), sp = .34 + wultRand(U.seed + 17, i, 2) * .54, sway = Math.sin(FX.t * (2.5 + sp) + i) * (14 + 20 * sx);
    let y = oy - 80 + ((U.t * (110 + 78 * sp) + i * 27) % (H + 160));
    if (y > oy + H - 18) y = oy + H - 18 - Math.sin(i + FX.t * 3) * 5;
    const x = ox + sx * W + sway;
    wcube(L.fx, x, y, 6 + (i % 3), cols[i % cols.length], .46, 'wool', undefined, FX.t * (2 + (i % 4)));
  }
  const pilesBase = Math.max(8, wultN(U, 14, 8));
  const piles = lod > 0 ? pilesBase : Math.max(6, Math.round(pilesBase * .6));
  for (let i = 0; i < piles; i++) {
    const x = ox + (i + .5) / piles * W, y = oy + H - 10 - (i % 3) * 3;
    wcube(L.ground, x, y, 9 + (i % 4), cols[i % cols.length], .34, 'wool', undefined, i * .2);
  }
}
function wcrDrawBurst(L, x, y, age, R, alpha, palette, giant, lod) {
  if (alpha <= .02) return;
  const hard = wfCellsHard(), thin = hard || wfCellsThin();
  const grow = giant ? wultEase(Math.min(1, age / .6)) : wultEase(Math.min(1, age / .46));
  const spokes = giant ? (hard ? 4 : thin ? 5 : lod > 1 ? 6 : 5) : (hard ? 3 : lod > 1 ? 4 : 3);
  for (let i = 0; i < spokes; i++) {
    const a = i * TAU / spokes + age * .8, rr = R * (.3 + .7 * grow), col = palette[i % palette.length];
    wchain(L.fx, x, y, x + Math.cos(a) * rr, y + Math.sin(a) * rr * .92, { size: giant ? 9 : 7, gap: giant ? 14 : 11, color: col, core: null, alpha: alpha * .72, mat: 'fire', blend: 'add', taper: .55 });
    const fall = Math.max(0, age - .16), sx = x + Math.cos(a) * rr, sy = y + Math.sin(a) * rr * .92 + fall * fall * (giant ? 220 : 150);
    wcube(L.fx, sx, sy, wfSizeCap(giant ? 8 : 6), col, alpha * .62, 'fire', 'add', a * 2);
    if (fall > 0) {
      wcube(L.fx, sx - Math.cos(a) * 10, sy - 10, wfSizeCap(giant ? 6 : 5), mixColor(col, '#ffffff', .18), alpha * .22, 'spark', 'add');
      wcube(L.fx, sx - Math.cos(a) * 22, sy - 20, wfSizeCap(giant ? 5 : 4), col, alpha * .2, 'wool', undefined, a);
    }
  }
  wcubeRing(L.fx, x, y, R * (.34 + .14 * grow), giant ? 7 : 5, giant ? 8 : 5, palette[0], alpha * .28, 'fire', 'add', age * 1.8, .76, 0, { wobble: .06, palette });
  wcube(L.fx, x, y, wfSizeCap(giant ? 16 : 12, giant), mixColor(palette[0], '#fff3b0', .28), alpha * .68, 'spark', 'add');
}

/* ---------- 蚊香 · 焚香天阵：巨大螺旋蚊香盘开，火尖沿香身烧穿全屏 ---------- */
WULT_ACTORS.coil = {
  kind: 'fire burn',
  start(U) {
    const T = U.T, sc = U.sc, k = U.vk / WEAPON_ULT.vk[WEAPON_ULT.vk.length - 1];
    U.bed = 'fireBed';
    U.gates = Object.create(null);
    U.cx = U.px;
    U.cy = U.py;
    U.arms = T >= 9 ? 3 : T >= 5 ? 2 : 1;
    U.bodyW = (26 + 44 * k + (T >= 5 ? 5 : 0) + (T >= 9 ? 7 : 0)) * sc;
    U.drawBodyW = T >= 5 ? wfTierGrow(T, 38 * sc, .08) : U.bodyW;
    U.pitch = U.bodyW * (T >= 5 ? 2 : 2.14);
    U.a = U.pitch * U.arms / TAU;
    U.rmax = Math.hypot(Math.max(U.cx, W - U.cx), Math.max(U.cy, H - U.cy)) + U.bodyW * 1.55;
    U.thMax = U.rmax / U.a;
    U.charge = T >= 7 ? .72 : .64;
    U.tipDur = 1.9 + .44 * k + (T >= 7 ? .16 : 0);
    U.burn = 2.55 + .58 * k + (T >= 5 ? .18 : 0);
    U.after = .82 + .34 * k + (T >= 3 ? .2 : 0) + (T >= 9 ? .14 : 0);
    U.tick = T >= 7 ? .38 : .44;
    U.ph = rnd(0, TAU);
    U.dur = U.charge + U.tipDur + U.burn + U.after;
    U.next = new WeakMap();
    U.sparks = [];
    U.sunPulse = T >= 9 ? { t0: U.charge + U.tipDur + U.burn * .62 } : null;
    if (T >= 7) {
      const n = wultN(U, 12, 5);
      for (let i = 0; i < n; i++) {
        const tt = U.charge + .18 + i * (U.tipDur / Math.max(1, n - 1));
        const th = U.thMax * (.18 + .72 * i / Math.max(1, n - 1));
        const arm = i % U.arms, p = wcoPoint(U, arm, th);
        const ev = wultAddCircle(U, tt + .1, p.x, p.y, (116 + 34 * k + T * 2.5) * sc, .34 + .06 * (i % 3), 'phoenix');
        ev.lead = i === 0 || i === n - 1;
      }
    }
    const beats = wultN(U, 18, 6);
    for (let i = 0; i < beats; i++) {
      const tt = U.charge + .16 + i * (U.tipDur + U.burn * .12) / Math.max(1, beats - 1);
      const th = U.thMax * clamp((tt - U.charge) / Math.max(.01, U.tipDur + .2), .07, 1);
      const arm = i % U.arms, p = wcoPoint(U, arm, th);
      const ev = wultAddCircle(U, Math.min(tt, U.dur - .52), p.x, p.y, (96 + 32 * k + T * 2.2) * sc, .16 + .03 * i, i === beats - 1 && T >= 5 ? 'pulseMajor' : 'pulse');
      ev.major = i === beats - 1 || i % Math.max(2, Math.round(beats / 4)) === 1;
    }
    if (T >= 9) {
      const flare = wultAddAll(U, U.sunPulse.t0 + .48, .34, 'flare');
      flare.finale = true;
    }
    sound.play('wultCast');
    sound.play(T >= 5 ? 'whoosh' : 'crackle');
  },
  cover(U, x, y) {
    const s = wcoInfo(U, x, y);
    return s.d < U.bodyW * .68 + 6 ? Math.floor(U.burn / U.tick) + 1 : 0;
  },
  update(U, dt) {
    const ox = U.ox, oy = U.oy;
    const openK = clamp(U.t / U.charge, 0, 1);
    const burnK = clamp((U.t - U.charge) / U.tipDur, 0, 1), tip = U.thMax * burnK;
    U.rumble = U.t < U.charge ? .45 + openK * .55 : Math.min(2.7, .9 + burnK * 1.15 + U.arms * .26 + (U.t > U.charge + U.tipDur ? .35 : 0));
    wfGateAt(U, 'coilCharge', U.charge * .42, U.T >= 5 ? 'flameBig' : 'crackle');
    wfGateAt(U, 'coilIgnite', U.charge + .06, U.T >= 6 ? 'fireRoar' : 'flameBig');
    if (U.T >= 7) wfGateAt(U, 'coilPhoenixCue', U.charge + U.tipDur * .46, 'dragon');
    if (U.sunPulse) wfGateAt(U, 'coilFinaleCue', U.sunPulse.t0 + .18, 'wultFinale');
    if (U.t >= U.charge) {
      for (const e of U.on) {
        const s = wcoInfo(U, e.x - ox, e.y - oy);
        if (s.d > U.bodyW * .68 + e.r || s.th > tip) continue;
        const ti = U.charge + U.tipDur * s.th / U.thMax;
        if (U.t > ti + U.burn) continue;
        if ((U.next.get(e) || 0) > U.t) continue;
        if (wultHit(U, e, 1, ox + U.cx, oy + U.cy)) {
          U.next.set(e, U.t + U.tick);
          igniteEnemy(e, 1.25 + U.T * .13, 0);
          if (Math.random() < .04) wfHitSpark(e.x, e.y, U.T >= 6 ? '#9fdcff' : '#ff9a40', 8 + U.T * .4, false);
        }
      }
      const cap = U.T >= 9 ? 82 : U.T >= 7 ? 68 : 54;
      if (U.sparks.length < cap && FX.q > .35) {
        for (let arm = 0; arm < U.arms; arm++) {
          const p = wcoPoint(U, arm, tip), a = wcoTangent(U, arm, tip);
          U.sparks.push({ x: p.x, y: p.y, vx: Math.cos(a) * rnd(55, 140) + rnd(-60, 60), vy: Math.sin(a) * rnd(35, 120) - rnd(100, 190), life: .72, max: .72, size: rnd(6, 10) });
        }
      }
    }
    for (const s of U.sparks) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 340 * dt;
      s.life -= dt;
    }
    U.sparks = U.sparks.filter(s => s.life > 0);
    if (U.T >= 7) wfTrimParticles(1180);
  },
  onEvent(U, ev) {
    const x = U.ox + ev.x, y = U.oy + ev.y;
    if (ev.tag === 'pulse' || ev.tag === 'pulseMajor') {
      wfBigBeat(x, y, Math.max(78, wfVisR(U.T, ev.r * .68)), ['#ffdfb0', '#ffd180', '#ff6a2a'], { power: ev.tag === 'pulseMajor' ? 1.16 : 1.02, debris: ev.tag === 'pulseMajor' ? 36 : 28, shake: 0, punch: 0, ringN: ev.tag === 'pulseMajor' ? 6 : 5, ringSize: ev.tag === 'pulseMajor' ? 7 : 6 });
      if (ev.major) sound.play(ev.tag === 'pulseMajor' ? 'fireBlast' : 'fireHit');
    } else if (ev.tag === 'phoenix') {
      wfBigBeat(x, y, Math.max(92, wfVisR(U.T, ev.r * .74, true)), ['#ffe2b8', '#ffd180', '#ff7043'], { power: 1.18, debris: 34, shake: 0, punch: 0, ringN: 6, ringSize: 7 });
      if (ev.lead) sound.play('fireRoar');
    } else if (ev.tag === 'flare') {
      screenFlash('255,236,176', .12);
      sound.play('boomHeavy');
      sound.play('thunderCrack');
      shake(U.T >= 7 ? 4.5 : 3.8);
      wultPunch(.0068, .08, .38);
      for (const e of U.on) igniteEnemy(e, 2, 0);
    }
  },
  draw(U, L) {
    const T = U.T, ox = U.ox, oy = U.oy, lod = wultLod();
    const bodyW = U.drawBodyW, thin = wfCellsThin(), hard = wfCellsHard();
    const openK = clamp(U.t / U.charge, 0, 1), burnK = clamp((U.t - U.charge) / U.tipDur, 0, 1);
    const openTh = U.t < U.charge ? U.thMax * Math.min(1.03, wultBack(openK)) : U.thMax;
    const burnTh = U.thMax * burnK;
    wultTint(T >= 6 ? '#ff8a34' : '#ff7428', .016 + burnK * .018 + (T >= 7 ? .006 : 0) + (T >= 9 ? .004 : 0));
    wultVignette('#ff6a24', .074 + burnK * .032 + (T >= 9 ? .01 : 0), 5);
    if (U.t < U.charge) {
      const rr = bodyW * (1.36 + wultEase(openK) * (T >= 5 ? 1.86 : 1.8));
      wcubeRing(L.ground, ox + U.cx, oy + U.cy + 6, rr, T >= 5 ? 8 : 8, Math.max(8, bodyW * .16), '#ff9a40', .24 + openK * .18, 'fire', 'add', FX.t * 1.4, .68, 0, { wobble: .05, palette: ['#ffd180', '#ff9a40', '#ff5b2f'] });
      weaponVfxFieldTiles(L.ground, ox + U.cx, oy + U.cy + 8, rr * .88, 'fire', '#4a2418', '#ff7a26', .18 + openK * .16, lod > 1 ? 8 : 6, U.seed, .72);
      if (T >= 3) {
        for (let i = 0; i < 4; i++) {
          const a = U.ph + i * TAU / 4;
          wchain(L.ground, ox + U.cx, oy + U.cy, ox + U.cx + Math.cos(a) * rr * .72, oy + U.cy + Math.sin(a) * rr * .56, {
            size: Math.max(7, bodyW * .16), gap: Math.max(6, bodyW * .16), color: '#7a3320', core: openK > .55 ? '#ffd180' : null, alpha: .22 + openK * .14, mat: 'stone', taper: .46,
          });
        }
      }
    }
    const spacing = Math.max(U.bodyW * (T >= 5 ? .72 : .48), 22 * U.sc);
    const lim = hard ? 96 : thin ? 132 : lod > 1 ? 220 : lod ? 176 : 120;
    for (let arm = 0; arm < U.arms; arm++) {
      let th = 0, n = 0;
      while (th <= openTh && n < lim) {
        const p = wcoPoint(U, arm, th), x = ox + p.x, y = oy + p.y;
        const tan = wcoTangent(U, arm, th), nx = -Math.sin(tan), ny = Math.cos(tan);
        const igniteT = U.charge + U.tipDur * th / U.thMax, age = U.t - igniteT;
        const sz = wfSizeCap(bodyW * (1.08 + .05 * Math.sin(th * .48 + arm)));
        const side = T >= 2 ? sz * .28 : 0;
        if (x > ox - 120 && x < ox + W + 120 && y > oy - 120 && y < oy + H + 120) {
          if (age < 0) {
            const col = mixColor('#586734', '#7d6838', clamp(th / U.thMax, 0, 1) * .38 + .04 * Math.sin(FX.t * 4 + th));
            wcube(L.ground, x, y, sz, col, .96, T >= 8 ? 'wood' : 'leaf', undefined, tan * .16);
            if (side && n % 2 === 0) wcube(L.ground, x + nx * side, y + ny * side * .68, sz * .68, mixColor(col, '#bdbf66', .22), .8, 'wood', undefined, tan * .12);
            if (T >= 5 && !hard && n % 5 === 1) wcube(L.fx, x - nx * side * .4, y - ny * side * .26 - 6, sz * .24, '#cfcf75', .28, 'leaf', undefined, tan * .2);
          } else if (age < U.burn) {
            const k = clamp(age / U.burn, 0, 1), hot = k < .12 ? mixColor('#fff2b8', T >= 6 ? '#9fdcff' : '#ffb347', .35) : k < .44 ? mixColor('#fff2b8', T >= 6 ? '#9fdcff' : '#ff8a2c', (k - .12) / .32) : mixColor(T >= 6 ? '#9fdcff' : '#ff8a2c', '#64281b', (k - .44) / .56);
            wcube(L.ground, x, y, sz, k < .72 ? '#58463b' : '#2f2420', .88, 'stone', undefined, tan * .14);
            if (side) wcube(L.ground, x + nx * side, y + ny * side * .68, sz * .6, '#4a362d', .68, 'stone', undefined, tan * .1);
            wcube(L.fx, x, y - 6, sz * (1 - k * .24), hot, .72 - k * .14, 'fire', 'add', Math.sin(FX.t * 8 + th) * .28);
            if (T >= 4 && lod > 0 && n % (thin ? 4 : 3) === 0 && k < .78) weaponVfxFireColumn(L.fx, x, y, sz * .72, T >= 8 ? 5 : 4, T >= 6 ? '#9fdcff' : '#ff8a32', .58 * (1 - k * .34), th + arm, T >= 6);
            if (T >= 8 && !hard && n % 6 === 0 && k > .22 && k < .84) {
              wcube(L.fx, x - nx * sz * .1, y + ny * sz * .08 + 2, sz * .18, '#ff5a1f', .48, 'fire', 'add');
              wcube(L.fx, x + nx * sz * .12, y - ny * sz * .05 - 2, sz * .16, '#ffd180', .36, 'fire', 'add');
            }
          } else {
            const ash = clamp((age - U.burn) / U.after, 0, 1), col = mixColor('#5b514a', '#2f2623', ash);
            wcube(L.ground, x, y, sz * (1 - ash * .08), col, .76 * (1 - ash * .36), 'stone', undefined, tan * .08);
            if (!hard && T >= 3 && (n % 5 === 0 || T >= 9 && n % 4 === 0)) wfSoftSmoke(L.fx, x, y - 12, age - U.burn, sz * .34, .24 * (1 - ash * .54));
          }
        }
        const step = Math.max(.12, spacing / (U.a * Math.sqrt(1 + th * th)));
        th += step;
        n++;
      }
      if (burnK > 0 && burnTh < U.thMax + .001) {
        const p = wcoPoint(U, arm, burnTh), tan = wcoTangent(U, arm, burnTh), x = ox + p.x, y = oy + p.y;
        weaponVfxFlameHead(L.fx, x, y - bodyW * .06, tan, wfSizeCap(bodyW * .92, true), T >= 6 ? '#8fd9ff' : '#ff8f36', .86, T >= 6);
        wpillar(L.fx, x, y + bodyW * .08, bodyW * 1.28, bodyW * .26, T >= 6 ? '#9fdcff' : '#ff7a22', .58, 'fire', 'add', { taper: .45, sway: bodyW * .04, phase: arm + burnTh, gradient: T >= 6 ? '#d9f3ff' : '#ffd180', fade: .52 });
      }
    }
    if (T >= 7 && U.t >= U.charge) {
      const p = wcoPoint(U, 0, Math.min(U.thMax, burnTh * .94 + Math.sin(U.t * 2.1) * 1.2)), tan = wcoTangent(U, 0, Math.min(U.thMax, burnTh * .94));
      wcoDrawPhoenix(L, ox + p.x, oy + p.y - bodyW * .46, tan, bodyW * 1.04, .82, T >= 6);
    }
    for (const s of U.sparks) wcube(L.fx, ox + s.x, oy + s.y, s.size, T >= 6 ? '#e8f8ff' : '#ffd180', s.life / s.max, 'spark', 'add', s.life * 7);
    if (U.sunPulse && U.t > U.sunPulse.t0) {
      const k = clamp((U.t - U.sunPulse.t0) / .85, 0, 1) * clamp((U.dur - U.t) / .72, 0, 1), R = (52 + T * 4.5) * U.sc * (1 + .04 * Math.sin(FX.t * 5));
      wcube(L.fx, ox + U.cx, oy + U.cy - R * .18, wfSizeCap(R * .46, true), '#ffd98d', .56 * k, 'fire', 'add');
      wcubeRing(L.fx, ox + U.cx, oy + U.cy - R * .04, R * .68, 9, 10, '#ffd54f', .32 * k, 'fire', 'add', FX.t * 1.4, .68, 0, { wobble: .05, palette: ['#ffd54f', '#ff9a40'] });
      wcubeRing(L.fx, ox + U.cx, oy + U.cy + R * .08, R * .92, 11, 8, '#ff9a40', .24 * k, 'fire', 'add', -FX.t * 1.1, .62, 0, { wobble: .07, palette: ['#ff9a40', '#ffd54f'] });
    }
  },
};

WULT_ACTORS.flame = {
  kind: 'fire dragon rampage',
  /* 校准：按预演轨迹的覆盖时段统计命中次数（龙头、龙身、长尾都是碰撞体），与实时共用同一轨迹、同一冷却 */
  cover(U, x, y) {
    let c = 0;
    for (const d of U.dragons) {
      let last = -99;
      for (let i = 0; i < d.hitFrames.length; i++) {
        if (i - last < d.dedup) continue;
        const hf = d.hitFrames[i];
        if (Math.hypot(x - hf.x0, y - hf.y0) < d.headR + 6) { c++; last = i; continue; }
        if (x < hf.minx - 6 || x > hf.maxx + 6 || y < hf.miny - 6 || y > hf.maxy + 6) continue;
        for (let k = 1; k < hf.pts.length; k++) {
          if (segDist(x, y, hf.pts[k - 1].x, hf.pts[k - 1].y, hf.pts[k].x, hf.pts[k].y) < d.bodyR + 6) { c++; last = i; break; }
        }
      }
    }
    return c;
  },
  start(U) {
    const T = U.T, cfg = WEL_FD_CFG[T - 1];
    U.bed = 'fireBed';
    U.blue = T >= 6;
    U.gates = Object.create(null);
    U.dragons = [];
    U.entry = .8;
    U.flight = [4.7, 4.8, 4.9, 5.0, 5.1, 5.1, 5.1, 5.2, 4.7][T - 1];
    const stagger = .8;
    U.dur = T >= 9 ? U.entry + U.flight + 1.6 : Math.max(6.0, U.entry + stagger * (cfg.n - 1) + U.flight + .6);
    /* 路点：蚊群密集点 + 随机点，打乱后循环前往——乱飞的同时保证撞进蚊群 */
    const margin = 96 * U.sc;
    const cps = [];
    for (const e of crowdTargets(W * 1.6, 150, 3, 140)) {
      cps.push({ x: clamp(e.x - U.ox, margin, W - margin), y: clamp(e.y - U.oy, margin, H - margin) });
    }
    for (let i = 0; i < cfg.n; i++) {
      const wps = [];
      for (let k = 0; k < 6; k++) {
        if (k % 2 === 0 && cps.length) wps.push(cps[(i + k * 2) % cps.length]);
        else wps.push({ x: margin + wultRand(U.seed + 13, i, k) * (W - 2 * margin), y: margin + wultRand(U.seed + 29, i, k) * (H - 2 * margin) });
      }
      wps.sort((a, b) => wultRand(U.seed + 7, i, a.x * .01 + a.y) - wultRand(U.seed + 7, i, b.x * .01 + b.y));
      const size = (cfg.size + (i ? -7 : 0)) * U.sc;
      const d = {
        lane: i, t0: U.entry + i * stagger, tEnd: U.entry + i * stagger + U.flight,
        size, speed: cfg.speed * U.sc, turn: cfg.turn, tail: cfg.tail, cd: cfg.cd,
        sx: U.px, sy: U.py - 26, a0: rnd(0, TAU),
        margin, wpR: 84 * U.sc, waypoints: wps,
        headR: size * 1.4, bodyR: size * .92,
        hit: new WeakMap(), fxN: 0, dive: T >= 9 && i === 0,
      };
      d.path = wfdBuildPath(U, d);
      if (d.dive) wfdApplyDive(U, d);
      d.hitFrames = wfdHitFrames(U, d);
      U.dragons.push(d);
    }
    if (T >= 9) {
      U.finT = U.entry + U.flight + .06;
      U.finL = { x: W * .5, y: H * .74 };
      wultAddCircle(U, U.finT, U.finL.x, U.finL.y, 210 * U.sc, 2, 'dragon-slam');
    } else { U.finT = 99; U.finL = null; }
    sound.play('wultCast');
    sound.play('whoosh');
  },
  update(U, dt) {
    wfGateAt(U, 'fd-charge', U.entry * .4, 'crackle');
    for (const d of U.dragons) {
      if (wfGateAt(U, 'fd-launch' + d.lane, d.t0 + .02, 'fireRoar')) {
        /* 腾空瞬间：整屏火闪 + 冲击环，确保玩家意识到大招来了 */
        screenFlash(U.blue ? '190,228,255' : '255,190,130', .12);
        fxSpawnStepRing(U.ox + d.sx, U.oy + d.sy, wfdPal(U, d.lane).fin, 12, 60, .3, 7, 'fire');
      }
    }
    wfdUpdateDragons(U, dt);
    if (U.T >= 9 && U.t > U.finT - .25) wfGateAt(U, 'fd-finale-cue', U.finT - .2, 'thunderBig');
    U.rumble = U.t > U.entry ? (U.T >= 9 && U.t > U.finT ? 2.8 : U.T >= 6 ? 1.7 : 1.25) : .55;
    if (U.T >= 7) wfTrimParticles(1180);
  },
  onEvent(U, ev, kind) {
    if (kind !== 'circle' || ev.tag !== 'dragon-slam') return;
    const x = U.ox + ev.x, y = U.oy + ev.y, pal = wfdPal(U, 0);
    wfBigBeat(x, y, Math.max(140, 200 * U.sc), [pal.hot, pal.fin, '#ffffff'], {
      power: 2, debris: 40, shake: 0, punch: 0, flash: ['255,236,182', .14], ringN: 7, ringSize: 7, mat: 'fire',
    });
    sound.play('boomHuge');
    sound.play('fireRoar');
    shake(5);
    wultPunch(.007, .1, .36);
  },
  draw(U, L) {
    const T = U.T, lod = wultLod(), ox = U.ox, oy = U.oy;
    const pal = wfdPal(U, 0);
    const c0 = U.blue ? '#7dd4ff' : '#ff7a22';
    wultTint(c0, .04 + (T >= 6 ? .008 : 0));
    wultVignette(c0, .09 + (T >= 9 ? .012 : 0), 5);
    if (U.t < U.entry + .06) wfdDrawCharge(U, L, pal, c0);
    for (const d of U.dragons) if (U.t > d.t0 - .02 && U.t < d.tEnd + .4) wfdDrawDragon(U, L, d, lod);
    /* T9 终幕：金龙坠地处升起圣火柱与漫天火雨 */
    if (T >= 9 && U.t > U.finT) {
      const age = U.t - U.finT, fade = clamp((U.dur - U.t) / .6, 0, 1);
      const x = ox + U.finL.x, y = oy + U.finL.y;
      wpillar(L.fx, x, y + 8, (300 + age * 120) * U.sc * Math.min(1, age / .3), 26, pal.hot, .7 * fade, 'fire', 'add', { taper: .44, sway: 7, gradient: pal.fin, fade: .46, phase: U.seed });
      wcubeRing(L.fx, x, y - 60, 150 * U.sc * Math.min(1, age / .4), lod > 1 ? 12 : 9, 10, pal.fin, .4 * fade, 'fire', 'add', FX.t * 1.4, .6, 0, { wobble: .06, palette: [pal.hot, pal.fin, '#ffffff'] });
      const rainN = wfCellsHard() ? 14 : wfCellsThin() ? 22 : lod > 1 ? 30 : 22;
      for (let i = 0; i < rainN; i++) {
        const rx = ox + ((i + .5) / rainN) * W + Math.sin(i + FX.t * 2.2) * 14;
        const ry = oy + H * (.16 + (i % 5) * .13) + ((U.t * (80 + i % 7 * 8)) % 150) - 75;
        wcube(L.fx, rx, ry, wfSizeCap(9 + (i % 3) * 2), i % 4 === 0 ? pal.hot : i % 2 ? pal.fin : pal.mane, .3 * fade, 'fire', 'add', i);
      }
    }
  },
};


WULT_ACTORS.cluster = {
  kind: 'fire explosion',
  start(U) {
    const T = U.T, sc = U.sc, k = U.vk / WEAPON_ULT.vk[WEAPON_ULT.vk.length - 1];
    U.bed = 'fireBed';
    U.gates = Object.create(null);
    U.nukes = [];
    U.clouds = [];
    U.mines = [];
    U.missiles = [];
    const baseN = wultN(U, 5, 3);
    const gap = .54 - .2 * k;
    const pts = [];
    const pickPoint = R => {
      let x = 0, y = 0, tries = 0;
      do {
        x = rnd(.14, .86) * W;
        y = rnd(.3, .84) * H;
        tries++;
      } while (tries < 14 && pts.some(p => Math.hypot(p.x - x, p.y - y) < (p.R + R) * .72));
      pts.push({ x, y, R });
      return { x, y };
    };
    let t0 = .72;
    for (let i = 0; i < baseN; i++) {
      const R = (112 + 126 * k + (T >= 8 ? 34 : 0)) * sc * (1 + i / Math.max(1, baseN - 1) * .08);
      const p = pickPoint(R * .8);
      const nk = { t0, ti: t0 + .98 + (i % 2) * .04, x: p.x, y: p.y, R, seed: rnd(0, 999), giant: false, subs: [] };
      nk.sx = nk.x + rnd(-200, 200);
      nk.sy = -150 - rnd(30, 170);
      nk.vR = T >= 5 ? R * (T >= 9 ? .56 : T >= 8 ? .58 : T >= 7 ? .6 : T >= 6 ? .62 : .64) : R;
      U.nukes.push(nk);
      U.clouds.push({ t: nk.ti, x: nk.x, y: nk.y, R: nk.R, vR: nk.vR, giant: false, seed: nk.seed, life: 3.35 });
      const main = wultAddCircle(U, nk.ti, nk.x, nk.y, nk.R, .78, 'nuke');
      main.first = i === 0;
      main.large = i >= baseN - 2;
      wultAddCircle(U, nk.ti + .18, nk.x, nk.y, nk.R * .82, .2, 'shock');
      if (T >= 3) {
        const subN = T >= 7 ? 5 : 4;
        for (let q = 0; q < subN; q++) {
          const a = q * TAU / subN + rnd(0, .3), rr = nk.R * .82, sx = nk.x + Math.cos(a) * rr, sy = nk.y + Math.sin(a) * rr * .65, ti = nk.ti + .14 + q * .04;
          nk.subs.push({ t0: nk.ti - .34, ti, sx: nk.x, sy: nk.y - nk.R * .58, x: sx, y: sy, R: nk.R * .34, seed: nk.seed + q * 13 });
          wultAddCircle(U, ti, sx, sy, nk.R * .5, .16, 'bomblet');
          U.clouds.push({ t: ti, x: sx, y: sy, R: nk.R * .38, vR: nk.vR * .4, giant: false, seed: nk.seed + q * 13, life: 2.25, mini: true });
        }
      }
      t0 += gap + rnd(0, .06);
    }
    if (T >= 6) {
      const mineN = wultN(U, 24, 8);
      for (let i = 0; i < mineN; i++) {
        const x = rnd(.08, .92) * W, y = rnd(.16, .94) * H, ti = .55 + rnd(0, 2.1);
        U.mines.push({ x, y, ti, r: 58 * sc, seed: i * 7 });
        wultAddCircle(U, ti, x, y, 58 * sc, .1, 'mine');
      }
    }
    if (T >= 7) {
      const waves = T >= 9 ? 3 : 2;
      const rows = wultN(U, 10, 6);
      for (let wave = 0; wave < waves; wave++) {
        const dir = wave % 2 === 0 ? 1 : -1, rowY = (.32 + wave * .18) * H, startT = 1.25 + wave * .72;
        for (let i = 0; i < rows; i++) {
          const f = rows <= 1 ? .5 : i / (rows - 1), x = dir > 0 ? f * W : (1 - f) * W, y = rowY + rnd(-24, 24), ti = startT + f * .9 + .5;
          U.missiles.push({ t0: startT + f * .9, ti, x0: dir > 0 ? -80 : W + 80, y0: rowY - 150 - i * 5, x1: x, y1: y, R: (102 + T * 4) * sc, seed: wave * 40 + i, dir });
          wultAddCircle(U, ti, x, y, (102 + T * 4) * sc, .2, 'missile');
        }
      }
    }
    if (T >= 9) {
      const g = { t0: 5.18, ti: 6.18, x: W * .5, y: H * .56, R: 320 * sc, vR: 184 * sc, seed: 999, giant: true, sx: W * .5, sy: -240, subs: [] };
      U.nukes.push(g);
      U.clouds.push({ t: g.ti, x: g.x, y: g.y, R: g.R, vR: g.vR, giant: true, seed: g.seed, life: 3.7 });
      wultAddCircle(U, g.ti, g.x, g.y, g.R, 1.9, 'super');
      wultAddCircle(U, g.ti + .22, g.x, g.y, g.R * .86, .26, 'shock');
      wultAddAll(U, g.ti + .12, .28, 'flash');
    }
    if (T >= 5) {
      U.clouds.push({ t: 1.96, x: W * .5, y: H * .56, R: 160 * sc, vR: 102 * sc, giant: false, seed: 1501, life: 2.45 });
      const starter = wultAddCircle(U, 1.96, W * .5, H * .56, 220 * sc, .14, 'starter');
      starter.peak = true;
      for (let i = 0; i < 4; i++) {
        const x = (.18 + i * .2) * W + rnd(-36, 36), y = (.62 + (i % 2) * .1) * H, t = 5.02 + i * .28, R = (138 + T * 8 + i * 8) * sc;
        U.clouds.push({ t, x, y, R: R * .68, vR: R * .42, giant: false, seed: 1600 + i * 31, life: 2.3, mini: true });
        wultAddCircle(U, t, x, y, R, .12, 'fallout');
      }
      const big = wultAddCircle(U, 5.84, W * .5, H * .58, 286 * sc, .18, 'falloutBig');
      big.peak = T < 9;
      U.clouds.push({ t: 5.84, x: W * .5, y: H * .58, R: 202 * sc, vR: 126 * sc, giant: false, seed: 1777, life: 2.6 });
    }
    U.falloutT = T >= 9 ? 5.65 : T >= 5 ? 5.0 : 4.4;
    U.dur = T >= 9 ? 8.7 : 7.8;
    sound.play('wultCast');
    sound.play('bombCast');
  },
  update(U) {
    const shock = U.clouds.filter(c => U.t >= c.t && U.t <= c.t + .55 && !c.mini).length;
    U.rumble = Math.min(2.85, .7 + shock * .32 + (U.T >= 7 ? .25 : 0) + (U.T >= 9 && U.t > 6 ? .25 : 0));
    wfGateAt(U, 'clusterDescend', .52, 'thunderBig');
    if (U.T >= 7) wfGateAt(U, 'clusterMissileCue', 1.24, 'whoosh');
    if (U.T >= 9) wfGateAt(U, 'clusterFinaleCue', 6.02, 'wultFinale');
    if (U.T >= 7) wfTrimParticles(1180);
  },
  onEvent(U, ev) {
    const x = U.ox + ev.x, y = U.oy + ev.y;
    if (ev.tag === 'nuke' || ev.tag === 'super') {
      wfBigBeat(x, y, ev.tag === 'super' ? Math.max(132, wfVisR(U.T, ev.r * .72, true)) : Math.max(96, wfVisR(U.T, ev.r * .62, true)), ['#ffe7b8', '#ffd180', '#ff7a2a'], {
        power: ev.tag === 'super' ? 2 : 1.5, debris: ev.tag === 'super' ? 56 : 40, shake: 0, punch: 0,
        flash: ev.tag === 'super' ? ['255,242,210', .13] : undefined, push: U.T >= 4 ? (ev.tag === 'super' ? 96 : 58) : 0, ringN: ev.tag === 'super' ? 8 : 6,
      });
      sound.play(ev.tag === 'super' ? 'boomHuge' : ev.large ? 'boomHeavy' : 'boom');
      if (ev.first && wfGate(U, 'clusterPeakA')) {
        shake(3.7);
        wultPunch(.0048, .05, .42);
        screenFlash('255,214,162', .11);
      }
      if (ev.tag === 'super' && wfGate(U, 'clusterPeakB')) {
        sound.play('collapse');
        shake(4.8);
        wultPunch(.0068, .08, .38);
        screenFlash('255,240,210', .13);
      }
    } else if (ev.tag === 'starter' || ev.tag === 'fallout' || ev.tag === 'falloutBig') {
      wfBigBeat(x, y, Math.max(94, wfVisR(U.T, ev.r * .66)), ['#ffd180', '#8a5b3a', '#2a201d'], { mat: 'stone', debrisMat: 'stone', blend: undefined, power: ev.tag === 'falloutBig' ? 1.34 : ev.tag === 'starter' ? 1.22 : 1.16, debris: ev.tag === 'falloutBig' ? 44 : 34, shake: 0, punch: 0, ringMat: 'stone', ringN: 6, ringSize: 7 });
      sound.play(ev.tag === 'falloutBig' ? 'boomHeavy' : ev.tag === 'starter' ? 'impactHeavy' : 'miniBoom');
      if (ev.peak && wfGate(U, 'clusterPeakB')) {
        shake(4.1);
        wultPunch(.0054, .06, .42);
        screenFlash('255,218,168', .12);
      }
    } else if (ev.tag === 'shock') {
      wfBigBeat(x, y, Math.max(88, wfVisR(U.T, ev.r * .62)), ['#ffe8be', '#ffe0a0', '#ff8a30'], { power: 1.12, debris: 30, shake: 0, punch: 0, ringN: 5, ringSize: 6 });
    } else if (ev.tag === 'bomblet') {
      explosion(x, y, '#ff9a40', 1.22);
      fxVoxelBurstRing(x, y, 6, ev.r * .92, .24, ['#fff2b8', '#ff9a40', '#ff5a2f'], 6, 'fire');
      if (FX.q > .45) wdebris(x, y, 14, { colors: ['#ffd180', '#ff9a40', '#ffffff'], mat: 'fire', speedMin: 68, speedMax: 148, vzMin: 80, vzMax: 176, life: .58, hot: true, blend: 'add' });
      if (!(U.popSoundAt > U.t)) {
        sound.play('miniBoom');
        U.popSoundAt = U.t + .15;
      }
    } else if (ev.tag === 'mine' || ev.tag === 'missile') {
      if (ev.tag === 'missile') {
        wfBigBeat(x, y, Math.max(90, wfVisR(U.T, ev.r * .64)), ['#ffe8be', '#ffd180', '#ff8a30'], { power: 1.16, debris: 32, shake: 0, punch: 0, ringN: 5, ringSize: 6 });
        sound.play('impactHeavy');
      } else {
        explosion(x, y, '#ffcc66', .92);
        wfHitSpark(x, y, '#ffd180', 14, true);
      }
    } else if (ev.tag === 'flash') {
      screenFlash('255,245,220', .13);
      sound.play('thunderCrack');
    }
  },
  draw(U, L) {
    const ox = U.ox, oy = U.oy, lod = wultLod(), thin = wfCellsThin(), hard = wfCellsHard();
    const haze = U.t > U.falloutT ? .04 : .026;
    wultTint('#ff6f2a', haze);
    if (U.t > U.falloutT) {
      wultTint('#3a1a12', .028);
      wultTint('#ffb347', .018);
    }
    wultVignette('#ff5d2a', U.t > U.falloutT ? .11 : .082, 5);
    for (const nk of U.nukes) {
      const flight = clamp((U.t - nk.t0) / Math.max(.01, nk.ti - nk.t0), 0, 1);
      if (U.t >= nk.t0 - .12 && U.t <= nk.ti) {
        const warn = 1 - flight, rr = nk.vR * (.38 + warn * .44), x = ox + nk.x, y = oy + nk.y;
        wcubeRing(L.ground, x, y, rr, lod > 1 ? 12 : 9, Math.max(8, nk.vR * .05), '#ff4438', .34, 'fire', 'add', FX.t * 1.4, .62, 0, { wobble: .05, palette: ['#ff4438', '#ffd180'] });
        wcubeRing(L.ground, x, y, rr * .54, lod > 1 ? 8 : 6, Math.max(7, nk.vR * .035), '#ffd180', .2, 'fire', 'add', -FX.t * 1.1, .66, 0, { wobble: .04, palette: ['#ffd180', '#fff1c8'] });
        weaponVfxFieldTiles(L.ground, x, y, rr * .92, 'fire', '#42150f', '#ff6b38', .24 + warn * .16, lod > 1 ? 10 : 7, nk.seed, .72);
      }
      if (U.t >= nk.t0 && U.t < nk.ti) {
        const p = wfArcPos(ox + nk.sx, oy + nk.sy, ox + nk.x, oy + nk.y, flight, nk.giant ? 130 : 88), a = wfLineAngle(ox + nk.sx, oy + nk.sy, ox + nk.x, oy + nk.y);
        voxDraw(L.fx, weaponVfxClusterEntry(a), p.x, p.y, nk.giant ? 11.5 : 7.6, '#ffe5b8', 1, false);
        wchain(L.fx, p.x - Math.cos(a) * (nk.giant ? 60 : 40), p.y - Math.sin(a) * (nk.giant ? 60 : 40), p.x, p.y, { size: nk.giant ? 14 : 10, gap: nk.giant ? 12 : 9, color: '#ff9430', core: null, alpha: .72, mat: 'fire', blend: 'add', taper: .65 });
        wcube(L.fx, p.x, p.y - 8, wfSizeCap(nk.giant ? 18 : 13, nk.giant), '#ff4d4d', .72, 'fire', 'add');
      }
      for (const sub of nk.subs || []) {
        if (U.t < sub.t0 || U.t >= sub.ti) continue;
        const f = clamp((U.t - sub.t0) / Math.max(.01, sub.ti - sub.t0), 0, 1), p = wfArcPos(ox + sub.sx, oy + sub.sy, ox + sub.x, oy + sub.y, f, nk.R * .24), a = wfLineAngle(sub.sx, sub.sy, sub.x, sub.y);
        voxDraw(L.fx, weaponVfxClusterEntry(a), p.x, p.y, 3.7, '#ffe5b8', .96, false);
        wchain(L.fx, p.x - Math.cos(a) * 16, p.y - Math.sin(a) * 16, p.x, p.y, { size: 6, gap: 6, color: '#ff9a40', core: null, alpha: .54, mat: 'fire', blend: 'add', taper: .6 });
      }
    }
    for (const ms of U.missiles) {
      if (U.t < ms.t0 || U.t >= ms.ti) continue;
      const f = clamp((U.t - ms.t0) / Math.max(.01, ms.ti - ms.t0), 0, 1), p = wfArcPos(ox + ms.x0, oy + ms.y0, ox + ms.x1, oy + ms.y1, f, 90), a = wfLineAngle(ms.x0, ms.y0, ms.x1, ms.y1);
      voxDraw(L.fx, weaponVfxClusterEntry(a), p.x, p.y, 5.2, '#ffe5b8', .95, false);
      wchain(L.fx, p.x - Math.cos(a) * 22, p.y - Math.sin(a) * 22, p.x, p.y, { size: 7, gap: 7, color: '#ff8a32', core: null, alpha: .62, mat: 'fire', blend: 'add', taper: .55 });
    }
    for (const m of U.mines) {
      const age = U.t - m.ti;
      if (age < -.16 || age > .78) continue;
      if (age < 0) {
        const k = 1 + age / .16;
        wcubeRing(L.ground, ox + m.x, oy + m.y, m.r * (.28 + .24 * k), 6, 7, '#ffb347', .24 * k, 'fire', 'add', 0, .66);
      } else {
        const fade = 1 - age / .78;
        wtile(L.ground, ox + m.x, oy + m.y, m.r * .58, '#3a2318', .18 * fade, 'stone');
      }
    }
    for (const cl of U.clouds) {
      const age = U.t - cl.t;
      if (age < 0 || age > cl.life) continue;
      const fade = age < cl.life * .75 ? 1 : clamp(1 - (age - cl.life * .75) / (cl.life * .25), 0, 1);
      weaponVfxFieldTiles(L.ground, ox + cl.x, oy + cl.y + 10, cl.vR * (1.02 + Math.min(.12, age * .04)), 'stone', '#2a1814', '#6b3320', .16 * fade, lod > 1 ? 8 : 6, cl.seed, .66);
      if (!cl.mini) {
        wcubeRing(L.ground, ox + cl.x, oy + cl.y + 14, cl.vR * .92, lod > 1 ? 12 : 9, cl.vR * .05, '#4a3327', .14 * fade, 'stone', undefined, age * .6, .54, 0, { wobble: .05, palette: ['#4a3327', '#6b3320'] });
        weaponVfxScatterBlocks(L.fx, ox + cl.x, oy + cl.y - cl.vR * .16, cl.vR * .82, hard ? 4 : lod > 1 ? 7 : 5, 7, 11, '#ffb347', '#4a3a34', .24 * fade, cl.seed, 'stone', undefined, cl.vR * .26, .68);
        if (!hard) weaponVfxScatterBlocks(L.fx, ox + cl.x, oy + cl.y + cl.vR * .1, cl.vR * .72, lod > 1 ? 5 : 4, 6, 9, '#ffd180', '#6a3a24', .16 * fade, cl.seed + 7, 'wool', undefined, cl.vR * .14, .82);
      }
      wclCloudDraw(L, ox + cl.x, oy + cl.y, cl.vR, age, cl.life, !!cl.giant, lod, cl.seed);
    }
    if (U.t > U.falloutT) {
      const k = clamp((U.t - U.falloutT) / .4, 0, 1) * clamp((U.dur - U.t) / 1.2, 0, 1), cnt = hard ? 24 : thin ? 38 : lod > 1 ? 54 : lod ? 38 : 24;
      const rr = (126 + k * 260) * U.sc;
      wcubeRing(L.fx, ox + W * .5, oy + H * .7, rr, lod > 1 ? 12 : 9, 10, '#5a4338', .16 * k, 'wool', undefined, U.t * .35, .5, 0, { wobble: .05, palette: ['#5a4338', '#2f2421'] });
      wcubeRing(L.fx, ox + W * .5, oy + H * .68, rr * .62, lod > 1 ? 10 : 8, 8, '#ffb347', .1 * k, 'fire', 'add', -U.t * .4, .54, 0, { wobble: .04, palette: ['#ffb347', '#ffd180'] });
      for (let i = 0; i < cnt; i++) {
        const sx = wultRand(U.seed + 300, i, 1), sy = (U.t * (74 + i % 5 * 12) + i * 33) % (H + 120), x = ox + sx * W, y = oy - 50 + sy;
        wcube(L.fx, x, y, wfSizeCap(10 + (i % 4) * 2), i % 6 === 0 ? '#ffb347' : i % 2 ? '#6b4a3a' : '#3a2b25', .22 * k, i % 6 === 0 ? 'fire' : 'wool', i % 6 === 0 ? 'add' : undefined, i);
      }
    }
  },
};

WULT_ACTORS.cracker = {
  kind: 'fire cracker celebration',
  start(U) {
    const T = U.T, sc = U.sc;
    const visK = T >= 9 ? .56 : T >= 8 ? .58 : T >= 7 ? .6 : T >= 6 ? .62 : T >= 5 ? .64 : 1;
    U.bed = 'fireBed';
    U.gates = Object.create(null);
    U.charge = .46;
    U.strings = [];
    U.rockets = [];
    U.packets = [];
    U.dragon = null;
    const addPop = (t, x, y, r, w, tag, extra) => { const ev = wultAddCircle(U, t, x, y, r, w, tag); if (extra) for (const k in extra) ev[k] = extra[k]; return ev; };
    const addString = (t0, cx, cy, kind, ang, count, R, tag, sizeK = 1, pal) => {
      const size = rnd(28, 42) * sc * sizeK, pts = wcrPatternPoints(kind, cx, cy, R, count, ang), s = { nodes: [], tag, size, drawSize: size * (T >= 5 ? Math.min(.7, visK + .08) : 1), pal: pal || ['#ff5252', '#ffd54f', '#ffffff'] };
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i], t = t0 + i * .042, major = i % 5 === 0 || i === pts.length - 1, r = (92 + rnd(0, 30) + T * 2) * sc;
        s.nodes.push({ x: p.x, y: p.y, t, major, r, vr: r * visK });
        addPop(t, p.x, p.y, r, major ? .16 : .1, tag, { pal: s.pal, major });
      }
      U.strings.push(s);
      return s;
    };
    const fuse = wcrPatternPoints(0, clamp(U.px, 150, W - 150), clamp(U.py + 48, H * .64, H - 92), 150 * sc, 15, -.35);
    U.fuse = fuse.map((p, i) => ({ x: p.x, y: p.y, t: i * .026 }));
    addString(U.charge, clamp(U.px, 160, W - 160), clamp(U.py + 54, H * .64, H - 94), 0, -.22, 14, 138 * sc, 'opening', 1.02, ['#ff5252', '#ffd54f', '#ffffff']);
    if (T >= 3) {
      for (let i = 0; i < 2; i++) {
        const cx = W * (.28 + i * .44), cy = H * (.2 + i * .03), kind = i ? 4 : 1;
        addString(1.58 + i * .24, cx, cy, kind, i ? .28 : -.22, 12 + i * 2, 114 * sc, 'canopy', .82, ['#ffd54f', '#ffffff', '#ff7b54']);
      }
    }
    const waves = T >= 9 ? 4 : T >= 7 ? 4 : T >= 5 ? 3 : T >= 3 ? 3 : 3;
    const perBase = 2;
    for (let w = 0; w < waves; w++) {
      const tBase = U.charge + .2 + w * .58, chains = Math.min(3, perBase + (w % 2 ? 0 : -1));
      for (let j = 0; j < chains; j++) {
        const kind = (w + j) % (T >= 5 ? 5 : 4), pal = wcrBurstPalette(w * 7 + j * 3 + T), count = Math.round(rnd(10, T >= 6 ? 18 : 16));
        const cx = rnd(.18, .82) * W, cy = rnd(.34, .86) * H, R = rnd(88, T >= 6 ? 180 : 148) * sc, ang = rnd(0, TAU);
        addString(tBase + j * .08, cx, cy, kind, ang, count, R, kind === 3 ? 'coil' : kind === 4 ? 'loop' : 'string', 1 + (j % 2) * .08, pal);
      }
    }
    const rocketCount = T >= 9 ? 4 : T >= 7 ? 4 : T >= 5 ? 3 : T >= 3 ? 3 : 2;
    for (let i = 0; i < rocketCount; i++) {
      const t0 = U.charge + .36 + i * .62, multi = T >= 8 ? 2 : T >= 6 && i % 2 ? 2 : 1;
      for (let m = 0; m < multi; m++) {
        const tx = clamp((.17 + .66 * ((i * .16 + m * .19) % 1)) * W + rnd(-64, 64), 110, W - 110), ty = rnd(.16, .34) * H, sx = clamp(tx + rnd(-160, 160), 90, W - 90);
        const ti = t0 + .74 + m * .05, R = (190 + T * 10 + m * 16 + (T >= 9 ? 24 : 0)) * sc, pal = wcrBurstPalette(i + m * 17 + T);
        const giant = T >= 5 && (i === rocketCount - 1 || (T >= 7 && i >= rocketCount - 3 && m === 0));
        U.rockets.push({ t0, ti, sx, sy: H + 42 + m * 16, tx, ty, R, vR: R * visK, pal, seed: i * 11 + m * 17 + T, giant });
        addPop(ti, tx, ty, R, giant ? .22 : .42, 'firework', { pal, major: true, giant });
        for (let k = 0; k < 4; k++) {
          const a = k * TAU / 4 + rnd(0, .2), bx = tx + Math.cos(a) * R * .38, by = ty + Math.sin(a) * R * .28;
          addPop(ti + .18 + k * .03, bx, by, R * .46, .08, 'subfire', { pal });
        }
      }
    }
    if (T >= 5) {
      const tailN = 2;
      for (let i = 0; i < tailN; i++) {
        const ti = (T >= 9 ? 6.05 : T >= 7 ? 5.72 : 5.42) + i * .3, t0 = ti - .74, tx = rnd(.18, .82) * W, ty = rnd(.12, .28) * H, pal = wcrBurstPalette(80 + i + T);
        const giant = T >= 7 || i === 1, R = (giant ? 270 : 228) + T * 9 + i * 16;
        U.rockets.push({ t0, ti, sx: clamp(tx + rnd(-120, 120), 90, W - 90), sy: H + 50 + i * 12, tx, ty, R: R * sc, vR: R * sc * visK, pal, seed: 800 + i * 19 + T, giant });
        addPop(ti, tx, ty, R * sc, .2, 'firework', { pal, major: true, giant });
      }
    }
    if (T >= 7) {
      const dragon = { nodes: [], size: 40 * sc, drawSize: 26 * sc };
      for (let i = 0; i < 28; i++) {
        const f = i / 27, x = f * W, y = H * (.46 + Math.sin(f * 8.2) * .16 + Math.cos(f * 14.2) * .05), t = 2.18 + f * 2.6;
        dragon.nodes.push({ x, y, t });
        addPop(t, x, y, 114 * sc, i % 5 === 0 ? .14 : .08, 'dragon', { pal: ['#ff5252', '#ffd54f', '#ffffff'], major: i % 5 === 0 });
      }
      U.dragon = dragon;
    }
    if (T >= 5) {
      const pn = T >= 8 ? 8 + (T >= 9 ? 2 : 0) : 6;
      for (let i = 0; i < pn; i++) {
        const t0 = 2.26 + i * (T >= 8 ? .1 : .18), ti = t0 + .82 + (i % 3) * .05, x = rnd(.08, .92) * W, y = rnd(.58, .95) * H;
        const size = (32 + (i % 3) * 6 + (T >= 8 ? 6 : 0)) * sc;
        U.packets.push({ t0, ti, x, y, sy: -80 - i * 14, size, drawSize: size * (T >= 5 ? Math.min(.7, visK + .08) : 1) });
        addPop(ti, x, y, (122 + T * 5) * sc, T >= 8 ? .16 : .12, 'packet', { pal: ['#ffd54f', '#fff3b0', '#ffffff'], major: true });
      }
    }
    if (T >= 9) {
      const fin = { ti: 7.32, sx: W * .5, sy: H + 86, tx: W * .5, ty: H * .24, R: 340 * sc, vR: 192 * sc, pal: ['#ffd54f', '#ffffff', '#ff5252', '#4dd0e1'], seed: 777, giant: true };
      fin.t0 = fin.ti - .82;
      U.rockets.push(fin);
      addPop(fin.ti, fin.tx, fin.ty, fin.R, 1.15, 'finale', { pal: fin.pal, major: true, giant: true });
      wultAddAll(U, fin.ti + .12, .22, 'finale-all');
    }
    U.dur = T >= 9 ? 8.6 : T >= 7 ? 8.1 : T >= 5 ? 7.7 : 7.1;
    sound.play('wultCast');
    sound.play('crackle');
  },
  update(U) {
    const busy = U.t < U.dur - .7 ? 1 : 0;
    U.rumble = Math.min(2.8, .58 + busy * .72 + (U.T >= 7 ? .28 : .12) + (U.T >= 9 && U.t > 6.8 ? .32 : 0));
    wfGateAt(U, 'crackerFuse', .1, 'click');
    wfGateAt(U, 'crackerLift', U.charge + .34, 'whoosh');
    if (U.dragon) wfGateAt(U, 'crackerDragonCue', 2.34, 'fireRoar');
    if (U.T >= 9) wfGateAt(U, 'crackerFinaleCue', 7.18, 'wultFinale');
    if (U.T >= 7) wfTrimParticles(1180);
  },
  onEvent(U, ev) {
    const x = U.ox + ev.x, y = U.oy + ev.y, tag = ev.tag, pal = ev.pal || ['#ff5252', '#ffd54f', '#ffffff'];
    if (tag === 'firework' || tag === 'finale') {
      wfBigBeat(x, y, tag === 'finale' ? Math.max(124, wfVisR(U.T, ev.r * .72, true)) : Math.max(94, wfVisR(U.T, ev.r * .62, true)), pal, {
        power: tag === 'finale' ? 1.9 : 1.38, debris: tag === 'finale' ? 42 : 28, debrisMat: 'wool', blend: 'add', shake: 0, punch: 0,
        flash: tag === 'finale' ? ['255,236,180', .13] : undefined, ringN: tag === 'finale' ? 8 : 6,
      });
      sound.play(tag === 'finale' ? 'boomHuge' : ev.giant ? 'boomHeavy' : 'boom');
      if (ev.giant && U.T >= 5 && wfGate(U, 'crackerPeakA')) {
        shake(3.5);
        wultPunch(.0048, .05, .42);
        screenFlash('255,214,152', .11);
      }
    } else if (tag === 'packet') {
      wfBigBeat(x, y, Math.max(88, wfVisR(U.T, ev.r * .64)), ['#ffd54f', '#fff3b0', '#ffffff'], { mat: 'metal', debrisMat: 'metal', blend: undefined, power: 1.06, debris: 18, shake: 0, punch: 0, ringN: 4, ringSize: 5 });
      sound.play('impact');
    } else if (tag === 'subfire') {
      explosion(x, y, pal[1] || '#ffd54f', .76);
      wfHitSpark(x, y, pal[1] || '#ffd54f', 10, false);
    } else if (tag === 'finale-all') {
      screenFlash('255,240,200', .13);
      shake(4.6);
      wultPunch(.0066, .08, .38);
    } else {
      if (ev.major) {
        wfBigBeat(x, y, Math.max(86, wfVisR(U.T, ev.r * .62, tag === 'dragon')), pal, { power: tag === 'dragon' ? 1.14 : 1.02, debris: 16, debrisMat: 'wool', blend: 'add', shake: 0, punch: 0, ringN: 4, ringSize: 5 });
        if (!(U.popSoundAt > U.t)) {
          sound.play(tag === 'dragon' ? 'fireRoar' : tag === 'canopy' ? 'whoosh' : 'crackle');
          U.popSoundAt = U.t + .14;
        }
      } else {
        explosion(x, y, tag === 'dragon' ? '#ff7043' : '#ff5252', tag === 'dragon' ? 1.02 : .82);
        fxVoxelBurstRing(x, y, 6, ev.r * .76, .22, [pal[0], pal[1] || '#ffd54f', '#ffffff'], 6, 'fire');
        if (!wfParticlesThin()) wdebris(x, y, 8, { colors: [pal[0], pal[1] || '#ffd54f', '#ffffff'], mat: 'wool', sizeMin: 5, sizeMax: 8, speedMin: 80, speedMax: 150, vzMin: 90, vzMax: 180, life: .54, bounce: .5, bounces: 2, scatter: 14 });
      }
    }
  },
  draw(U, L) {
    const ox = U.ox, oy = U.oy, lod = wultLod(), thin = wfCellsThin(), hard = wfCellsHard();
    wcrDrawConfetti(U, L, ox, oy, lod);
    if (U.T < 7) {
      const deco = [[.12, .18], [.28, .12], [.5, .16], [.72, .12], [.88, .18]];
      for (let i = 0; i < deco.length; i++) {
        const dx = ox + W * deco[i][0], dy = oy + H * deco[i][1] + Math.sin(FX.t * 2 + i) * 8;
        wcube(L.fx, dx, dy, 40 * U.sc, i % 2 ? '#ff5252' : '#ffd54f', .16, 'wool', undefined, i * .2);
        wcube(L.fx, dx, dy - 10, 22 * U.sc, '#ffffff', .14, 'fire', 'add');
        wcube(L.fx, dx, dy + 16, 15 * U.sc, '#d92b2b', .18, 'wool');
      }
    }
    if (U.t < U.charge) {
      const k = clamp(U.t / U.charge, 0, 1);
      for (let i = 0; i < U.fuse.length; i++) {
        const n = U.fuse[i], lit = i / Math.max(1, U.fuse.length - 1) <= k;
        wcube(L.ground, ox + n.x, oy + n.y, 26 * U.sc, '#d9252a', .94, 'wool', undefined, i * .18);
        wcube(L.ground, ox + n.x, oy + n.y - 14, 8 * U.sc, lit ? '#fff3b0' : '#ffd54f', .72, 'fire', 'add');
        if (lit) wcube(L.fx, ox + n.x + Math.sin(i + FX.t * 24) * 8, oy + n.y - 20, 5 * U.sc, '#ffe8be', .62, 'spark', 'add');
      }
    }
    for (const s of U.strings) {
      for (let i = 0; i < s.nodes.length; i++) {
        const n = s.nodes[i], age = U.t - n.t;
        if (age > .55 || age < -.22) continue;
        if (!n.major && ((U.T >= 8 && i % 3 !== 0) || (U.T >= 7 && i % 2 === 1))) continue;
        const x = ox + n.x, y = oy + n.y, lit = age >= 0, size = s.drawSize * (i % 3 === 0 ? 1 : .9);
        if (i > 0) {
          const p = s.nodes[i - 1], fuseLit = U.t > p.t - .06 && U.t < n.t + .04;
          if (U.t > p.t - .12 && U.t < n.t + .06 && (n.major || i % 2 === 0 || U.T < 7)) wchain(L.fx, ox + p.x, oy + p.y - size * .05, x, y - size * .05, { size: Math.max(5, size * .16), gap: Math.max(6, size * .22), color: fuseLit ? '#ffd54f' : '#b08a36', core: fuseLit ? '#fff0c0' : null, alpha: fuseLit ? .64 : .28, mat: 'fire', blend: fuseLit ? 'add' : undefined, taper: .4 });
        }
        if (!lit) {
          wcube(L.ground, x, y, size, '#d9252a', .98, 'wool', undefined, i * .14);
          wcube(L.ground, x, y - size * .44, size * .34, '#ffd54f', .92, 'fire', 'add');
          if (n.major || U.T < 7) wcube(L.ground, x + size * .16, y + size * .06, size * .18, '#2d1b16', .82, 'stone');
        } else if (age < .55) {
          const k = 1 - age / .55, rr = n.vr * (.28 + .42 * wultEase(Math.min(1, age / .32)));
          wcube(L.fx, x, y, wfSizeCap(size * (1.16 - age * .28)), '#fff3b0', .64 * k, 'fire', 'add');
          wcube(L.fx, x, y + 4, wfSizeCap(size * .5), s.pal[0], .48 * k, 'fire', 'add');
          if (n.major) wcubeRing(L.fx, x, y, rr, 8, 8, s.pal[0], .28 * k, 'fire', 'add', age * 7.2, .8);
          if (!hard && age < .22) wcube(L.fx, x + Math.sin(i + FX.t * 18) * 10, y - 8 - age * 40, wfSizeCap(size * .22), '#ffd54f', .46 * k, 'spark', 'add');
        }
      }
    }
    if (U.dragon) {
      const nodes = U.dragon.nodes;
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i], age = U.t - n.t;
        if (age < -.2 || age > 1) continue;
        const x = ox + n.x, y = oy + n.y;
        if (age < 0) {
          wcube(L.fx, x, y, U.dragon.drawSize, '#d9252a', .94, 'wool', undefined, i * .12);
          wcube(L.fx, x, y - 12, 7 * U.sc, '#ffd54f', .7, 'fire', 'add');
        } else {
          const k = 1 - age / 1;
          wcube(L.fx, x, y, U.dragon.drawSize * (1 - age * .14), i === nodes.length - 1 ? '#ffd54f' : '#ff7043', .62 * k, 'fire', 'add');
          if (i > 0) wchain(L.fx, ox + nodes[i - 1].x, oy + nodes[i - 1].y, x, y, { size: 7, gap: 8, color: '#ff5252', core: null, alpha: .42 * k, mat: 'fire', blend: 'add', taper: .5 });
        }
      }
    }
    for (const r of U.rockets) {
      const age = U.t - r.ti;
      if (U.t >= r.t0 && U.t < r.ti) {
        const f = clamp((U.t - r.t0) / Math.max(.01, r.ti - r.t0), 0, 1), p = wfArcPos(ox + r.sx, oy + r.sy, ox + r.tx, oy + r.ty, wultEase(f), 120 + (r.giant ? 40 : 0)), a = wfLineAngle(r.sx, r.sy, r.tx, r.ty);
        wcube(L.fx, p.x, p.y, r.giant ? 20 : 13, '#ffd54f', .88, 'metal', undefined, a);
        wcube(L.fx, p.x, p.y + 9, r.giant ? 11 : 8, '#ff5252', .82, 'wool', undefined, a);
        wchain(L.fx, p.x - Math.cos(a) * (r.giant ? 40 : 26), p.y - Math.sin(a) * (r.giant ? 40 : 26), p.x, p.y, { size: r.giant ? 10 : 7, gap: r.giant ? 9 : 7, color: '#ffd54f', core: null, alpha: .66, mat: 'fire', blend: 'add', taper: .65 });
      }
      if (age >= 0 && age <= (r.giant ? 1.4 : 1.02)) {
        const alpha = age < .78 ? 1 : clamp(1 - (age - .78) / (r.giant ? .62 : .24), 0, 1);
        wcrDrawBurst(L, ox + r.tx, oy + r.ty, age, r.vR || r.R, alpha, r.pal, !!r.giant, lod);
        if (!hard && age > .08 && age < 2) wfSoftSmoke(L.fx, ox + r.tx, oy + r.ty + 12, age, r.giant ? 40 : 28, .18 * clamp(1 - (age - .8) / 1.2, 0, 1), '#9a8c82');
        if (age > .18) {
          const fallA = clamp(1 - (age - .18) / 1.05, 0, 1), cnt = hard ? 2 : r.giant ? 4 : 3;
          for (let i = 0; i < cnt; i++) {
            const a = i * TAU / cnt + r.seed * .17, rr = (r.vR || r.R) * (.34 + .42 * wultEase(Math.min(1, age / .55))), px = ox + r.tx + Math.cos(a) * rr, py = oy + r.ty + Math.sin(a) * rr * .62 + age * age * (r.giant ? 150 : 108);
            wcube(L.fx, px, py, wfSizeCap(r.giant ? 8 : 6), r.pal[i % r.pal.length], .42 * fallA, 'wool', undefined, a * 3);
          }
        }
      }
    }
    for (const p of U.packets) {
      if (U.t >= p.t0 && U.t < p.ti) {
        const f = clamp((U.t - p.t0) / Math.max(.01, p.ti - p.t0), 0, 1), q = wfArcPos(ox + p.x, oy + p.sy, ox + p.x, oy + p.y, wultEase(f), 30);
        wcube(L.fx, q.x, q.y, p.drawSize, '#d92b2b', .98, 'wool');
        wcube(L.fx, q.x, q.y - p.drawSize * .08, p.drawSize * .34, '#ffd54f', .78, 'fire', 'add');
        wcube(L.fx, q.x, q.y - p.drawSize * .02, p.drawSize * .16, '#fff3b0', .68, 'metal');
      }
      const age = U.t - p.ti;
      if (age >= 0 && age < 1.25) {
        const fade = 1 - age / 1.25;
        for (let i = 0; i < (hard ? 6 : 8); i++) {
          const a = i * TAU / Math.max(1, (hard ? 6 : 8)) + p.x * .01, rr = p.drawSize * (.34 + i * .045), px = ox + p.x + Math.cos(a) * rr, py = oy + p.y - Math.sin(age * 6 + i) * 6 + age * age * 108;
          wcube(L.fx, px, py, p.drawSize * .16, i % 2 ? '#ffd54f' : '#fff3b0', .46 * fade, 'metal', undefined, a * 5);
        }
      }
    }
    const encoreK = clamp((U.t - U.dur * .7) / .38, 0, 1) * clamp((U.dur - U.t) / .88, 0, 1);
    if (encoreK > .01 && U.T >= 5) {
      const pal = ['#ffd54f', '#ffffff', '#ff5252', '#4dd0e1'];
      const rainN = hard ? 2 : lod > 1 ? (U.T < 7 ? 4 : 3) : (U.T < 7 ? 3 : 2);
      for (let i = 0; i < rainN; i++) {
        const x = ox + (i + .5) / rainN * W, y = oy + H * (.1 + .08 * Math.sin(i + U.t));
        wchain(L.fx, x, y, x + Math.sin(i + FX.t * 2) * 16, oy + H * (.68 + (i % 2) * .06), { size: 10 + (i % 2) * 2, gap: 12, color: pal[i % pal.length], core: null, alpha: .34 * encoreK, mat: 'fire', blend: 'add', taper: .74 });
      }
      for (let i = 0; i < (U.T < 7 ? 2 : 1); i++) {
        const cx = ox + W * (.34 + i * .32), cy = oy + H * (.24 + i * .04);
        wcrDrawBurst(L, cx, cy, .22 + i * .08, (150 + i * 24) * U.sc, .32 * encoreK, pal, true, lod);
      }
    }
  },
};

wultText('coil', {
  name: '焚香天阵',
  desc: '方块蚊香由脚下盘开，火尖沿香路推进，尾段留下灰烬、火柱与终幕耀斑。',
  forms: ['香盘初燃', '厚香回廊', '灰烟余烬', '烈柱燎卷', '双蛇盘城', '苍芯炽香', '凤凰巡香', '熔隙蚀天', '三盘曜日'],
  evo: [
    'T1：一条收束的方块蚊香从脚下盘开，单股火尖沿香路稳稳烧穿战场。',
    '★T2：香身加粗加密，未燃香段更厚，燃烧推进节奏更连续。',
    '★T3：烧尽后的香路会留下灰烬与缓慢上浮的方块灰烟。',
    '★T4：燃烧段开始窜起短火柱，白热芯与焦黑外圈更分明。',
    '★T5：蚊香升级为双向反旋双螺旋，香路更清楚，层次更完整。',
    '★T6：火尖转为更炽亮的高温火芯，热浪与光感同步提温。',
    '★T7：火凤凰沿螺旋巡游俯冲，沿途补上更利落的火环。',
    '★T8：燃烧段裂出熔隙，香身持续喷吐熔火与余焰。',
    '★T9：三条螺旋同时展开，中心升起曜日火芯并以耀斑收尾。',
  ],
});

wultText('flame', {
  name: '炎龙焚天',
  desc: '火龙从主角掌心腾空而起（腾空瞬间整屏火闪），拖着深紫描边体素鳞节、裹着火衣的粗壮长躯在屏内蛇形游动、乱飞乱撞，一路烧出焦痕与火柱：龙头、龙身与摆动的长尾全是碰撞体，扫过谁就点燃并灼烧谁，撞上屏边还会迸出火浪；高形态双龙三龙齐出、蓝焰化形，终幕金龙昂首俯冲坠地焚尽全场。',
  forms: ['单龙巡场', '厚鳞炎龙', '焰息火径', '双龙戏珠', '摆尾横扫', '蓝焰化形', '三龙穿云', '龙吟冲霄', '金龙焚天'],
  evo: [
    'T1：一条卡通夸张比例的方块火龙从掌心腾空，深紫描边体素鳞节长躯裹着火衣蛇形游动，按蚊群密集点与随机路点乱飞，一路烧出焦痕火柱，撞击结算伤害并点燃蚊子，体量克制。',
    '★T2：龙体更粗更长，鳞甲、背棘与火鬃的层次更足，龙头更夸张，尾迹更亮。',
    '★T3：龙头周期性喷吐焰息，身下留下火径余烬，空地两层节奏咬合。',
    '★T4：第二条火龙加入，双龙分路包抄蚊群。',
    '★T5：龙尾摆幅加大，尾巴与利爪全部参与撞击，命中会把蚊子向外推挤。',
    '★T6：整体升温为蓝白高热龙，色阶从白热到焦烟更鲜明。',
    '★T7：三条火龙同场穿云，火径与撞击频次全面拔升。',
    '★T8：撞击迸出龙吟冲击环，撞屏爆点更重，飞得更急。',
    '★T9：白炽金龙昂首俯冲，终幕坠地炸出圣火柱与漫天火雨。'
  ]
});

wultText('cluster', {
  name: '核爆蘑菇云',
  desc: '多枚方块核弹错峰坠落，主爆、子母弹、导弹雨与终焉主核依次堆出蘑菇云末日。',
  forms: ['原爆投落', '连坠爆域', '子母核环', '冲击镇场', '级联核链', '地雷焦土', '导弹雨幕', '超重核云', '终焉焚星'],
  evo: [
    'T1：少量方块核弹先后投落，爆起厚重的主爆与蘑菇云。',
    '★T2：坠点与爆区增加，预警环和落地节拍更密更准。',
    '★T3：每枚核弹落地前会分裂子母弹，周围接力升起小号爆云。',
    '★T4：主爆的冲击感更强，白热核心、橙焰外圈与烟尘层次更清楚。',
    '★T5：战场中央加入级联核链与后续焦土返爆，节奏从单点变成串场。',
    '★T6：核弹降临前会先铺出地雷焦土，小爆点替主爆蓄势。',
    '★T7：再叠加斜向导弹雨，天顶与地面同时开火。',
    '★T8：所有主核进一步加厚，菌柄与菌盖都更扎实。',
    '★T9：屏幕中心落下终焉主核，以高耸蘑菇云与余震收束。',
  ],
});

wultText('cracker', {
  name: '万炮齐鸣',
  desc: '点燃脚下长鞭后，方块爆竹阵、天幕烟花、游龙炮路与红包雨一路把节庆推到终幕。',
  forms: ['引线开城', '双响火街', '天幕扇花', '长鞭烟花', '五星福爆', '霄汉千花', '爆龙巡街', '财神红包雨', '万炮天禧'],
  evo: [
    'T1：先点燃脚下巨鞭，再放出几路鞭炮串与冲天火箭，节奏清楚不铺满。',
    '★T2：地面火街推进更密，双响节点与彩屑明显增多。',
    '★T3：上空新增扇形礼花天幕，地面长鞭与空中礼花开始呼应。',
    '★T4：弯折炮阵和盘绕路线继续增加，爆点节奏更有层次。',
    '★T5：五角福爆与红包坠地加入主舞台，开始出现更醒目的终段烟花。',
    '★T6：高空烟花升级为更密实的方块烟花群，多发火箭持续升空。',
    '★T7：爆竹游龙穿街巡场，长串火路、礼花与游龙交替压场。',
    '★T8：红包雨与金币爆堆更有节庆层次，彩纸与烟雾余韵更长。',
    '★T9：鞭炮、烟花、红包三路同时齐鸣，最后一发终幕烟花把节庆推上顶点。',
  ],
});