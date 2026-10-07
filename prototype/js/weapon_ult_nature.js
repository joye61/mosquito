'use strict';
/* 武器大招 · 自然系：寒冰新星（冰雹天降）/ 灭蚊毒雾（瘟疫翻滚）/ 强风炮（飓风过境）/ 蜘蛛网（黑蛛猎杀）
   第二轮重做：全部按释放瞬间世界矩形锚定，强化街机级节拍与屏占比。 */

function wnaClampEnemy(U, e, pad = 26) {
  e.x = clamp(e.x, U.ox + pad, U.ox + W - pad);
  e.y = clamp(e.y, U.oy + pad, U.oy + H - pad);
}
function wnaBeatGate(U, key, t, step = .55) {
  const bucket = Math.floor(t / step);
  if (U[key] === bucket) return false;
  U[key] = bucket;
  return true;
}
function wnaVisualK(U, low = .4) {
  const top = WEAPON_ULT.vk[WEAPON_ULT.vk.length - 1], min = WEAPON_ULT.vk[0] / top;
  const base = clamp(U.vk / top, min, 1), p = clamp((base - min) / Math.max(.001, 1 - min), 0, 1);
  return low + (1 - low) * p;
}
function wnaCount(U, full, min = 1, low = .4) { return Math.max(min, Math.round(full * wnaVisualK(U, low))); }
function wnaFlash(flash) { return flash ? [flash[0], Math.min(.3, flash[1] || 0)] : null; }
function wnaTierVal(T, vals) { return vals[Math.max(0, Math.min(vals.length - 1, T - 1))]; }
function wnaCue(U, key, t, name) {
  if (U.t < t || U[key]) return false;
  U[key] = 1;
  sound.play(name);
  return true;
}
function wnaClimax(U, o = {}) {
  if (o.flash) screenFlash(o.flash[0], Math.min(.3, o.flash[1] || 0));
  if (o.shake && (((U.climaxBeatCount || 0) < 1) || (U.T >= 7 && (U.climaxBeatCount || 0) < 2))) {
    U.climaxBeatCount = (U.climaxBeatCount || 0) + 1;
    shake(Math.min(5.5, o.shake));
  }
  if (o.punch && (U.climaxPunchCount || 0) < 2) {
    U.climaxPunchCount = (U.climaxPunchCount || 0) + 1;
    wultPunch(o.punch, o.slowDur || 0, o.slowScale || .35);
  }
}
function wnaArcPoint(x0, y0, x1, y1, h, t) {
  return { x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t - Math.sin(t * Math.PI) * h };
}
function wnaGroundShadow(l, x, y, r, alpha, seed = 0, squash = .64) {
  if (alpha <= .01) return;
  const n = Math.max(5, Math.round(r / 22));
  for (let i = 0; i < n; i++) {
    const a = seed * .07 + i * TAU / n + Math.sin(seed + i * 1.7) * .12;
    const rr = r * (.14 + .78 * wultRand(seed * 13 + i, 2));
    wtile(l, x + Math.cos(a) * rr, y + Math.sin(a) * rr * squash, Math.max(10, r * .15 * (.78 + .32 * wultRand(seed * 17 + i, 4))), '#18293d', alpha * (.42 + .26 * (i % 2)), 'stone');
  }
}
function wnaTileField(l, x, y, r, count, size, c0, c1, alpha, mat = 'stone', seed = 0, squash = .72) {
  if (alpha <= .01) return;
  for (let i = 0; i < count; i++) {
    const a = seed * .03 + i * TAU / count + Math.sin(seed + i * 1.9) * .16;
    const rr = r * (.16 + .76 * wultRand(seed * 29 + i, 3));
    const s = size * (.72 + .34 * wultRand(seed * 19 + i, 5));
    wtile(l, x + Math.cos(a) * rr, y + Math.sin(a) * rr * squash, s, mixColor(c0, c1, i / Math.max(1, count - 1)), alpha * (.5 + .3 * wultRand(seed * 23 + i, 8)), mat);
  }
}
function wnaScatterCubes(l, x, y, r, count, size0, size1, c0, c1, alpha, mat = 'stone', seed = 0, squash = .76, z = 0, rot = 0) {
  if (alpha <= .01) return;
  for (let i = 0; i < count; i++) {
    const a = rot + seed * .02 + i * TAU / count + Math.sin(seed + i * 1.2) * .22;
    const rr = r * (.18 + .78 * wultRand(seed * 11 + i, 6));
    const s = size0 + (size1 - size0) * wultRand(seed * 7 + i, 4);
    wcube(l, x + Math.cos(a) * rr, y + Math.sin(a) * rr * squash - z * (.2 + .8 * i / Math.max(1, count - 1)), s, mixColor(c0, c1, wultRand(seed * 37 + i, 9)), alpha * (.45 + .42 * wultRand(seed * 41 + i, 6)), mat, undefined, rot + i * .8);
  }
}
function wnaArcadeSlam(x, y, R, o = {}) {
  const pal = o.colors || ['#ffffff', '#dff6ff', '#9fd8ff'], mat = o.mat || 'glass', pw = o.power || 1.6;
  wslam(x, y, R, { colors: pal, mat, power: pw, crack: o.crack !== false, scorch: o.scorch, dust: o.dust, shake: o.shake ? Math.min(5.5, o.shake) : 0, flash: wnaFlash(o.flash) });
  fxSpawnStepRing(x, y, pal[1] || pal[0], R * .08, R * 1.02, .34, Math.max(10, Math.round(R * .07)), mat === 'slime' ? 'slime' : 'glass');
  fxSpawnStepRing(x, y, pal[0], R * .12, R * 1.22, .46, Math.max(11, Math.round(R * .08)), 'glass');
  fxSpawnStepRing(x, y, '#ffffff', R * .05, R * 1.4, .62, Math.max(12, Math.round(R * .09)), 'bone');
  wdebris(x, y, o.debris || Math.max(60, Math.round(R * .34)), {
    colors: pal, mat, sizeMin: o.sizeMin || 8, sizeMax: o.sizeMax || Math.max(18, R * .08), speedMin: o.speedMin || 120, speedMax: o.speedMax || 240 + R * 1.2,
    vzMin: o.vzMin || 120, vzMax: o.vzMax || 300 + R, life: o.life || 1.2, bounce: o.bounce === undefined ? .22 : o.bounce, bounces: o.bounces === undefined ? 1 : o.bounces, scatter: o.scatter || R * .12
  });
  if (o.crater) decalCrater(x, y, R * .34);
  if (o.punch) wultPunch(o.punch, o.slowDur || 0, o.slowScale || .35);
}
function wnaSoftBurst(x, y, R, o = {}) {
  const pal = o.colors || ['#ffffff', '#dff6ff'], mat = o.mat || 'glass';
  fxSpawnStepRing(x, y, pal[1] || pal[0], R * .08, R * .68, .24, Math.max(6, Math.round(R * .04)), mat === 'slime' ? 'slime' : 'glass');
  if (o.core !== false) fxSpawnStepRing(x, y, pal[0], R * .05, R * .84, .34, Math.max(7, Math.round(R * .045)), 'glass');
  if ((o.debris || 0) > 0) wdebris(x, y, o.debris, {
    colors: pal, mat, sizeMin: o.sizeMin || 6, sizeMax: o.sizeMax || 10, speedMin: o.speedMin || 70, speedMax: o.speedMax || 160,
    vzMin: o.vzMin || 70, vzMax: o.vzMax || 180, life: o.life || .8, bounce: o.bounce === undefined ? .08 : o.bounce,
    bounces: o.bounces === undefined ? 0 : o.bounces, scatter: o.scatter || R * .08
  });
}

/* ---------- frost ---------- */
function wnfPatch(L, x, y, r, age, life, seed, berg) {
  if (age < 0 || age > life) return;
  const t = age / life, k = 1 - t, grow = .38 + .78 * wultEase(Math.min(1, age / .38));
  wnaGroundShadow(L.ground, x, y + 8, r * (.28 + .34 * grow), k * .36, seed);
  wnaTileField(L.ground, x, y + 6, r * grow, berg ? 18 : 12, Math.max(14, r * .12), '#4fb4f2', '#e6f8ff', Math.min(1, k * (berg ? .85 : .66)), 'glass', seed, .66);
  if (berg) wnaScatterCubes(L.ground, x, y, r * .86 * grow, 12, 12, 22, '#ffffff', '#6cc4f5', k * .55, 'glass', seed, .72, 10, age * .8);
}
function wnfSpikes(l, x, y, r, age, seed, tier) {
  if (age < 0 || age > .9) return;
  const k = age < .2 ? wultBack(age / .2) : clamp(1 - (age - .2) / .7, 0, 1);
  const n = tier >= 7 ? 10 : 8;
  for (let i = 0; i < n; i++) {
    const a = seed * .09 + i * TAU / n, d = r * (.42 + .18 * Math.sin(seed + i));
    const h = r * (.7 + .18 * Math.sin(seed * .4 + i * 1.7));
    wpillar(l, x + Math.cos(a) * d, y + Math.sin(a) * d * .72 + 12, h * k, Math.max(14, r * .18) * k, i % 2 ? '#e9f8ff' : '#8bd4ff', .92 * k, 'glass', undefined, { taper: .76, gapK: .66, spin: .4, phase: seed + i });
  }
}
function wnfCrystalBurst(l, x, y, r, age, seed) {
  if (age < .06 || age > .96) return;
  const p = clamp((age - .06) / .9, 0, 1), alpha = .86 * (1 - p);
  weaponVfxSnowflakeGlyph(l, x, y - 10, r * (.24 + .3 * wultEase(p)), alpha, seed);
  for (let i = 0; i < 8; i++) {
    const a = seed + i * TAU / 8, d = r * (.22 + .62 * wultEase(p));
    wcube(l, x + Math.cos(a) * d, y + Math.sin(a) * d * .7 - r * .08 * p, Math.max(10, r * .13 * (1 - p * .45)), i % 2 ? '#ffffff' : '#9edfff', alpha, 'glass', undefined, a + p * 5);
  }
}
function wnfBergCluster(l, x, y, size, age, seed, alpha) {
  const settle = clamp(age / 3.1, 0, 1);
  for (let row = 0; row < 5; row++) for (let col = 0; col < 6 - Math.floor(row * .6); col++) {
    const off = col - (5 - Math.floor(row * .6)) * .5;
    const px = x + off * size * (.54 + row * .03) + Math.sin(seed + row * 1.6 + col) * 8;
    const py = y - row * size * .34 + Math.abs(off) * size * .08 + settle * row * 8 + Math.sin(seed * .4 + col * 1.6 + settle * 4) * 4;
    const s = size * (.62 + .36 * wultRand(seed * 13 + row * 7 + col, 5)) * (1 - row * .06);
    wcube(l, px, py, s, row < 2 ? '#f4fdff' : (col % 2 ? '#b7e7ff' : '#8fd5ff'), alpha * (.76 + .18 * wultRand(seed + row + col, 3)), 'glass', undefined, seed + row + col * .6 + settle * .4);
  }
}

WULT_ACTORS.frost = {
  kind: 'frost ice',
  start(U) {
    const T = U.T, sc = U.sc, vk = wnaVisualK(U, .42), sizeK = .76 + vk * .26;
    U.dur = [6.4, 6.7, 7.0, 7.4, 7.7, 8.0, 8.4, 8.8, 9.2][T - 1];
    U.freeze = [.08, .1, .12, .14, .17, .2, .22, .24, .2][T - 1];
    U.hail = []; U.bergs = []; U.flurry = []; U.telegraphs = [];
    U.vfxK = vk;
    U.beatHail = -1; U.beatBerg = -1;
    U.chargeT = .58; U.climaxBeatCount = 0; U.climaxPunchCount = 0;
    const total = Math.round(wnaCount(U, 192, 66, .42) * U.ar);
    const stormEnd = U.dur - (T >= 9 ? 2.05 : T >= 7 ? 1.45 : 1.08);
    for (let i = 0; i < total; i++) {
      const p = (i + .5) / total, impact = .62 + Math.pow(p, 1.45) * (stormEnd - .62) + rnd(-.05, .05);
      const big = T >= 3 && wultRand(i + T * 17, 1) > .84 - T * .01;
      const x = rnd(-.08, 1.08) * W, y = (.12 + rnd(0, .78)) * H;
      const fall = .78 + rnd(.06, .34) + (big ? .14 : 0) - vk * .08;
      const wind = T >= 5 ? (-140 - rnd(0, 230)) * (.7 + .7 * p) : rnd(-36, 36);
      const size = (big ? rnd(38, 54) : rnd(24, 34)) * sc * sizeK * (T >= 5 ? .84 : 1);
      const r = (big ? rnd(136, 172) : rnd(104, 132)) * sc * (.76 + vk * .26);
      const hail = {
        seed: rnd(0, 999), x, y, t0: impact - fall, tf: impact, fall, wind, size, big, r,
        vr: r * wnaTierVal(T, [1, 1, 1, 1, .56, .6, .64, .68, .72]),
        rot: rnd(0, TAU), spin: rnd(-9, 9), patchLife: 1.9 + vk * .9 + rnd(.18, .62)
      };
      U.hail.push(hail);
      wultAddCircle(U, impact, x, y, r, big ? 1.15 : 1, big ? 'big' : 'hail');
      if (U.telegraphs.length < (T >= 7 ? 6 : T >= 5 ? 5 : 3) && (big || i % Math.max(1, Math.round(total / 5)) === 0)) U.telegraphs.push(hail);
    }
    if (T >= 5) {
      const n = Math.round(wnaTierVal(T, [0, 0, 0, 0, 34, 38, 42, 46, 50]) * U.ar);
      for (let i = 0; i < n; i++) U.flurry.push({ seed: rnd(0, 999), y: rnd(-80, H + 40), size: rnd(7, 15) * sc, speed: rnd(.55, 1.2), alpha: rnd(.14, .3), skew: rnd(.42, .82) });
    }
    if (T >= 9) for (let i = 0; i < 3; i++) {
      const impact = U.dur - 2 + i * .38, x = (.2 + i * .3 + rnd(-.04, .04)) * W, y = (.42 + (i % 2) * .18 + rnd(-.05, .05)) * H;
      const size = rnd(64, 88) * sc;
      U.bergs.push({ seed: rnd(0, 999), x, y, t0: impact - (1.16 + i * .1), tf: impact, size, patchLife: 3.3, r: 250 * sc, vPatchR: 150 * sc });
      wultAddCircle(U, impact, x, y, 250 * sc, 1.95, 'berg');
    }
    U.rumble = 0;
    sound.play('wultCast'); sound.play(T >= 7 ? 'iceBig' : 'ice'); screenFlash('190,235,255', T >= 7 ? .12 : .09);
  },
  update(U) {
    U.rumble = U.t > .6 && U.t < U.dur - .3 ? (U.T >= 7 ? 2.4 : U.T >= 5 ? 1.8 : 1.2) : 0;
    if (U.T >= 9 && U.t > U.dur - 2.15) U.rumble = 2.8;
    wnaCue(U, 'cueFrostCharge', .34, 'iceCrack');
    if (U.T >= 5) wnaCue(U, 'cueFrostStorm', .78, 'whoosh');
    if (U.T >= 7) wnaCue(U, 'cueFrostCrest', U.dur - 1.5, 'iceBig');
  },
  onEvent(U, ev, kind) {
    if (kind !== 'circle') return;
    const x = U.ox + ev.x, y = U.oy + ev.y, berg = ev.tag === 'berg', big = ev.tag === 'big';
    for (const e of U.on) {
      if (Math.hypot(e.x - x, e.y - y) > ev.r + e.r) continue;
      if (!e.king) e.frozen = Math.max(e.frozen || 0, U.freeze * (berg ? 1.08 : 1));
      e.slowT = Math.max(e.slowT || 0, berg ? 1.1 : .8);
      e.slow = Math.max(e.slow || 0, berg ? .28 : .16);
    }
    const major = berg || wnaBeatGate(U, 'beatHail', ev.t, .52);
    if (major) {
      wnaArcadeSlam(x, y, berg ? 168 * U.sc : Math.max(118 * U.sc, ev.r * .58), {
        colors: berg ? ['#ffffff', '#c8f1ff', '#74cfff'] : ['#ffffff', '#dff6ff', big ? '#8fd6ff' : '#74cfff'],
        mat: 'glass', power: berg ? 2.2 : 1.32, crater: berg,
        slowDur: berg ? .1 : 0, sizeMin: 10, sizeMax: berg ? 28 : 18, speedMax: berg ? 420 : 280
      });
      if (berg) {
        sound.play('wultFinale');
        sound.play('iceBig');
        wnaClimax(U, { flash: ['220,245,255', .14], shake: 5.2, punch: .0078, slowDur: .08, slowScale: .35 });
      } else if (big && U.t > U.dur - 1.2 && !U.frostLateBeat) {
        U.frostLateBeat = 1;
        sound.play('impactHeavy');
        wnaClimax(U, { flash: ['210,240,255', .1], shake: 4.2, punch: U.T >= 7 ? .0056 : 0 });
      } else sound.play(big || U.T >= 5 ? 'iceCrack' : 'impact');
    } else {
      wnaSoftBurst(x, y, Math.max(76 * U.sc, ev.r * .38), { colors: ['#ffffff', '#dff6ff', '#7ecfff'], mat: 'glass', debris: 4, sizeMax: 12 });
    }
  },
  draw(U, L) {
    const T = U.T, ox = U.ox, oy = U.oy, lod = Math.min(wultLod(), T >= 8 ? 0 : T >= 5 ? 1 : 2);
    const cellCap = T >= 9 ? 7600 : T >= 7 ? 7000 : 8200;
    wultTint('#dff3ff', T >= 7 ? .034 : T >= 5 ? .026 : .02);
    if (T >= 7) wultVignette('#cfeaff', T >= 9 ? .09 : .06, 4);
    const charge = clamp(U.t / U.chargeT, 0, 1), chill = clamp((U.chargeT - U.t) / U.chargeT, 0, 1);
    if (chill > .01) {
      const cx = ox + U.px, cy = oy + U.py - 12, rr = 38 * U.sc + 56 * U.sc * charge;
      wcubeRing(L.fx, cx, cy, rr, T >= 5 ? 8 : 6, 10 * U.sc, '#bfe8ff', .4 + .3 * chill, 'glass', undefined, U.t * 2, .68);
      weaponVfxSnowflakeGlyph(L.fx, cx, cy - 6, rr * .36, .55 * chill, U.seed);
    }
    for (const tg of U.telegraphs) if (U.t < tg.tf + .02) {
      const p = clamp((U.t - tg.t0) / Math.max(.01, tg.tf - tg.t0), 0, 1), x = ox + tg.x, y = oy + tg.y;
      const alpha = (.4 + (tg.big ? .1 : 0)) * (1 - p);
      wcubeRing(L.ground, x, y + 6, tg.vr * (.18 + .16 * p), tg.big ? 8 : 6, 12 * U.sc, '#9fdcff', alpha, 'glass', undefined, tg.seed + p * 4, .66);
      if (lod) weaponVfxSnowflakeGlyph(L.ground, x, y - 4, tg.vr * (.14 + .12 * p), alpha * .7, tg.seed);
    }
    const skyN = lod > 1 ? wultN(U, 10, 6) : wultN(U, 6, 4);
    for (let i = 0; i < skyN; i++) {
      const a = i / Math.max(1, skyN - 1), x = ox + a * W + Math.sin(U.t * 1.2 + i) * 46, y = oy + H * (.12 + .56 * ((i % 3) / 3)) + Math.sin(U.t * 1.6 + i * .8) * 18;
      wcube(L.front, x, y, (T >= 8 ? 62 : 54) * U.sc * (.84 + U.vfxK * .12), '#eef8ff', (T >= 7 ? .045 : .06) + .012 * Math.sin(U.t * 2 + i), 'glass', 'add', i * .3);
    }
    if (T >= 5) for (let i = 0, n = lod > 1 ? wultN(U, 5, 3) : wultN(U, 3, 2); i < n; i++) {
      const sx = ox + W * (1.08 - i * .08) - (U.t * 260 + i * 120) % (W * 1.18 + 220), sy = oy - 60 + i * H * .22;
      wchain(L.front, sx, sy, sx - W * .95, sy + H * .34, { size: 14 * U.sc, gap: 14 * U.sc, color: '#f4fdff', alpha: .26, mat: 'glass', blend: 'add', taper: .2 });
    }
    if (T >= 5) {
      const midStorm = clamp((U.t - .9) / .8, 0, 1) * clamp((U.dur - U.t - .5) / .9, 0, 1);
      for (let i = 0, n = lod > 1 ? wultN(U, 3, 2) : 2; i < n; i++) {
        const sy = oy + H * (.18 + i * .22) + Math.sin(U.t * 1.4 + i) * 20;
        wchain(L.front, ox + W * 1.08, sy, ox - W * .12, sy + H * (.18 + i * .04), { size: 18 * U.sc, gap: 16 * U.sc, color: '#eef9ff', alpha: .3 * midStorm, mat: 'glass', blend: 'add', taper: .26 });
      }
    }
    if (T >= 5) for (let i = 0; i < U.flurry.length; i += lod > 1 ? (T >= 9 ? 6 : 4) : lod ? (T >= 9 ? 8 : 5) : (T >= 9 ? 10 : 7)) {
      if (BLK.cells > cellCap) break;
      const f = U.flurry[i], cyc = (U.t * f.speed + f.seed * .01) % 1;
      const x = ox + W * 1.12 - cyc * (W * 1.34 + 220), y = oy - 80 + f.y + cyc * (H + 180) * f.skew;
      wcube(L.fx, x, y, f.size, '#ffffff', Math.min(1, f.alpha * 2.1), 'glass', undefined, f.seed + U.t * 7);
      if (lod > 1) wcube(L.fx, x + 14, y - 8, Math.max(4, f.size * .42), '#dff6ff', f.alpha * .3, 'glass', 'add', f.seed - U.t * 9);
    }
    for (let hi = 0; hi < U.hail.length; hi++) {
      if (BLK.cells > cellCap) break;
      const h = U.hail[hi], curLod = lod, stormThin = BLK.cells > 2600 || T >= 7, stormHard = BLK.cells > 4200;
      if (!h.big && hi % (stormHard ? 10 : stormThin ? 6 : curLod > 1 ? 2 : 3) !== 0) continue;
      if (h.big && (stormHard ? hi % 4 !== 0 : stormThin && hi % 3 !== 0)) continue;
      if (U.t < h.t0 - .06 || U.t > h.tf + h.patchLife) continue;
      const x = ox + h.x, y = oy + h.y;
      if (U.t < h.tf) {
        const p = clamp((U.t - h.t0) / h.fall, 0, 1), px = x - h.wind * (1 - p), py = y - (1 - p) * (H * .96 + 180 + h.size * 2);
        wnaGroundShadow(L.ground, x, y + 12, h.vr * (.24 + .52 * p), .08 + .14 * p, h.seed);
        const trailN = h.big ? (stormHard ? 4 : 5) : (stormThin ? 3 : 4);
        for (let t = 1; t <= trailN; t++) {
          const q = t / trailN, tx = px + h.wind * .06 * q, ty = py - q * h.size * .72;
          wcube(L.fx, tx, ty, Math.max(6, h.size * (.58 - q * .08)), q > .55 ? '#eaf8ff' : '#8fd9ff', (.62 - q * .06) * p, 'glass', 'add', h.rot + U.t * h.spin - q);
        }
        wcube(L.fx, px, py, h.size, h.big ? '#e6f8ff' : '#c4ebff', 1, 'glass', undefined, h.rot + U.t * h.spin);
        if (h.big) {
          wcube(L.fx, px - h.size * .34, py + h.size * .14, h.size * .62, '#a4dfff', .76, 'glass', undefined, h.rot * .7 - U.t * h.spin * .5);
          wcube(L.fx, px + h.size * .38, py + h.size * .18, h.size * .48, '#c9f0ff', .68, 'glass', undefined, h.rot * .5 + U.t * h.spin * .65);
        }
      } else {
        const age = U.t - h.tf;
        wnfPatch(L, x, y, h.vr, age, h.patchLife, h.seed, false);
        if (age < .8) {
          const alpha = (1 - age / .8) * (h.big ? .76 : .56), burstR = h.vr * (.22 + .72 * wultEase(age / .8));
          wnaScatterCubes(L.fx, x, y - burstR * .08, burstR, h.big ? 8 : 6, h.big ? 10 : 8, h.big ? 18 : 12, '#ffffff', '#79cbff', alpha, 'glass', h.seed, .72, burstR * .14, age * 4);
          wcubeRing(L.fx, x, y, burstR * .72, h.big ? 8 : 6, h.big ? 10 : 8, '#bfeaff', alpha * .6, 'glass', undefined, h.seed + age * 8, .68);
        }
        if (T >= 4 && curLod > 0) wnfSpikes(L.fx, x, y, h.vr, age, h.seed, T);
        if (T >= 7 && curLod > 1) wnfCrystalBurst(L.fx, x, y, h.vr, age, h.seed);
      }
    }
    for (const b of U.bergs) {
      if (BLK.cells > cellCap) break;
      if (U.t < b.t0 - .05 || U.t > b.tf + b.patchLife) continue;
      const x = ox + b.x, y = oy + b.y;
      if (U.t < b.tf) {
        const p = clamp((U.t - b.t0) / (b.tf - b.t0), 0, 1), px = x + 34 * (1 - p), py = y - (1 - p) * (H * .96 + 260);
        wnaGroundShadow(L.ground, x, y + 18, 92 * (.24 + .52 * p), .18 * p, b.seed);
        wnfBergCluster(L.fx, px, py, b.size, 0, b.seed, 1);
      } else {
        const age = U.t - b.tf;
        wnfPatch(L, x, y, b.vPatchR, age, b.patchLife, b.seed, true);
        wnfBergCluster(L.fx, x, y + 10, b.size, age, b.seed, clamp(1 - age / b.patchLife * .68, 0, 1));
        if (age < 1.2) {
          const rr = b.vPatchR * wultEase(age / 1.2);
          wcubeRing(L.fx, x, y + 8, rr, 12, 14, '#cfefff', .55 * (1 - age / 1.2), 'glass', undefined, age * 9, .66);
          wnaScatterCubes(L.fx, x, y - 18, rr * .54, 10, 12, 20, '#ffffff', '#7ccbf7', .5 * (1 - age / 1.2), 'glass', b.seed + 11, .7, rr * .14, age * 3);
        }
      }
    }
  },
};

/* ---------- spray ---------- */
function wnsBlobXY(b, u) {
  return {
    x: u < .64 ? b.x0 + (b.xm - b.x0) * wultEase(u / .64) : b.xm + (b.x1 - b.xm) * wultEase((u - .64) / .36),
    y: u < .64 ? b.y0 + (b.ym - b.y0) * wultEase(u / .64) : b.ym + (b.y1 - b.ym) * wultEase((u - .64) / .36),
  };
}
function wnsBlobPose(b, t) {
  const age = t - b.t0;
  if (age < 0 || age > b.dur) return null;
  const u = age / b.dur, prevAge = Math.max(0, age - b.dur * .08), prevU = prevAge / b.dur;
  const pos = wnsBlobXY(b, u), prev = wnsBlobXY(b, prevU);
  const bounce = Math.abs(Math.sin(age * (2.4 + b.bx) + b.seed)) * b.hop * (1 - u * .35);
  const prevBounce = Math.abs(Math.sin(prevAge * (2.4 + b.bx) + b.seed)) * b.hop * (1 - prevU * .35);
  return { x: pos.x, y: pos.y - bounce - b.layer * 42, prevX: prev.x, prevY: prev.y - prevBounce - b.layer * 42, u, age, rot: b.rot0 + age * b.spin };
}
function wnsTwisterPos(tw, t) {
  return { x: W * (.5 + .32 * Math.sin(t * tw.fx + tw.ph1)), y: H * (.56 + .2 * Math.sin(t * tw.fy + tw.ph2)) };
}
function wnsDrawBlob(l, b, p, alpha, lod) {
  const pulse = Math.sin(p.age * 5 + b.seed), spread = b.size * (.22 + .08 * pulse), a = alpha * b.alpha;
  const dx = p.x - p.prevX, dy = p.y - p.prevY, trail = Math.hypot(dx, dy);
  if (trail > 4) {
    const tx = p.x - dx * 1.55, ty = p.y - dy * 1.55 + b.layer * 10;
    wchain(l, tx, ty, p.x, p.y, { size: Math.max(14, b.size * (.26 + b.layer * .04)), gap: Math.max(10, b.size * .16), color: mixColor(b.c0, b.c2, .45), alpha: a * (.44 + b.layer * .06), mat: 'slime', taper: .42 });
    if (lod) wchain(l, tx + dy * .08, ty - dx * .05, p.x + dy * .04, p.y - dx * .04, { size: Math.max(10, b.size * .18), gap: Math.max(8, b.size * .15), color: '#efffb1', alpha: a * .22, mat: 'slime', blend: 'add', taper: .5 });
  }
  wcube(l, p.x, p.y, b.size * (1 + .06 * pulse), b.c0, a, 'slime', 'normal', p.rot);
  wcube(l, p.x - spread * .52, p.y + b.size * .08, b.size * .66, b.c1, a * .78, 'slime', 'normal', p.rot * .82 - .8);
  wcube(l, p.x + spread * .58, p.y + b.size * .14, b.size * .58, b.c2, a * .74, 'wool', 'normal', p.rot * .65 + .7);
  if (lod) {
    wcube(l, p.x + Math.cos(p.rot) * spread * .42, p.y - b.size * .2 + Math.sin(p.rot) * 8, b.size * .36, '#efffb1', a * .46, 'slime', 'add', -p.rot * .7);
    wcube(l, p.x - Math.cos(p.rot) * spread * .3, p.y - b.size * .12, b.size * .28, '#234a16', a * .28, 'slime', 'normal', p.rot * .5);
  }
  const tx = p.x - Math.cos(p.rot) * b.size * .56, ty = p.y + Math.sin(p.rot) * b.size * .2;
  for (let i = 0; i < (lod > 1 ? 4 : 2); i++) {
    const q = i / Math.max(1, (lod > 1 ? 3 : 1));
    wcube(l, tx - q * b.size * .28, ty + q * 12, Math.max(8, b.size * (.18 - q * .03)), i === 3 ? '#dfff72' : '#7ddf36', a * (.24 - q * .04), 'slime', 'add', p.rot + i);
  }
}
function wnsDrawTwister(L, x, y, r, h, seed, alpha, lod) {
  const layers = lod > 1 ? 5 : lod ? 4 : 3;
  for (let i = 0; i < layers; i++) {
    const f = i / Math.max(1, layers - 1), rr = r * (.28 + .78 * f), yy = y - h * f;
    wcubeRing(L.fx, x + Math.sin(seed + i) * 7, yy, rr, 5 + i, 10 + f * 14, i % 2 ? '#b8ff59' : '#4eb52b', alpha * (.64 - f * .2), 'slime', undefined, seed * (i % 2 ? -.6 : .7) + i * .7, .5, 0, { spin: i % 2 ? -3.2 : 2.8, wobble: .04, palette: ['#dfff72', '#8adf3c', '#2f681d'] });
  }
  wpillar(L.fx, x, y + 14, h * .48, Math.max(12, r * .14), '#dfff72', alpha * .2, 'slime', 'add', { taper: .5, gapK: .72, spin: .12, phase: seed });
}
function wnsDrawSkull(L, x, y, size, jaw, alpha) {
  const rows = ['..xxxxx..', '.xxxxxxx.', 'xxxxxxxxx', 'xxx...xxx', 'xx.....xx', 'xxxxxxxxx', '.xx...xx.', '..xxxxx..'];
  for (let j = 0; j < rows.length; j++) for (let i = 0; i < rows[j].length; i++) if (rows[j][i] === 'x') {
    const eye = (j === 3 || j === 4) && (i === 2 || i === 3 || i === 5 || i === 6);
    if (eye) { wcube(L.fx, x + (i - 4) * size, y + (j - 4) * size * .88, size * .82, '#dfff72', alpha, 'slime', 'add', .4); continue; }
    const drop = j >= 6 ? jaw : 0;
    wcube(L.fx, x + (i - 4) * size, y + (j - 4) * size * .88 + drop, size * (j < 2 ? 1.16 : .98), j < 2 ? '#caff54' : (i % 2 ? '#7bd138' : '#315f1f'), alpha * (.5 + .16 * (j < 2)), j < 2 ? 'slime' : 'wool', undefined, j * .1 + i * .2);
  }
}

WULT_ACTORS.spray = {
  kind: 'poison toxin',
  start(U) {
    const T = U.T, sc = U.sc, vk = wnaVisualK(U, .4), sizeK = .78 + vk * .28;
    U.dur = [6.3, 6.6, 6.9, 7.2, 7.5, 7.8, 8.1, 8.5, 8.9][T - 1];
    U.tickGap = [.58, .56, .54, .52, .48, .46, .44, .42, .4][T - 1];
    U.slow = Math.min(.88, .34 + T * .05);
    U.blobs = []; U.smog = []; U.bursts = []; U.twisters = []; U.sporeBombs = [];
    U.vfxK = vk; U.beatPoison = -1; U.chargeT = .74; U.climaxBeatCount = 0; U.climaxPunchCount = 0;
    for (let t = .76; t < U.dur - .36; t += U.tickGap) wultAddAll(U, t, 1, 'tick');
    const count = Math.round((T >= 5 ? wnaTierVal(T, [0, 0, 0, 0, 28, 31, 34, 37, 40]) : wnaCount(U, 82, 28, .4)) * U.ar);
    const lanes = T >= 7 ? 4 : T >= 5 ? 3 : 2;
    const waveSize = Math.max(3, Math.round(count / (T >= 7 ? 7 : 5)));
    for (let i = 0; i < count; i++) {
      const layer = i % 3, wave = Math.floor(i / waveSize), lane = i % lanes, side = (wave + lane) % 2, t0 = .3 + wave * (.34 + .02 * layer) + lane * .05 + rnd(-.05, .05);
      const laneY = H * (.28 + (lane + .5) / lanes * .44) + rnd(-26, 26);
      const rawSize = (rnd(120, 154) + layer * 22 + (T >= 6 ? 18 : 0)) * sc * sizeK;
      const size = T >= 5 ? Math.min(wnaTierVal(T, [0, 0, 0, 0, 56, 60, 64, 68, 70]) * sc, rawSize * .54) : rawSize;
      const x0 = side ? W + size : -size, y0 = laneY + rnd(-34, 34) - layer * 18;
      const xm = W * (.5 + (side ? -.1 : .1) + rnd(-.08, .08)), ym = laneY + rnd(-24, 24) + layer * 14;
      const x1 = W * (.5 + (side ? -.34 : .34) + rnd(-.08, .08)), y1 = clamp(laneY + rnd(-72, 72), H * .16, H * .9);
      U.blobs.push({
        seed: rnd(0, 999), layer, t0, dur: rnd(3.0, 4.5) + layer * .25, x0, y0, xm, ym, x1, y1, size,
        spin: (rnd(2.8, 5.1) + layer * .38) * (rnd(0, 1) > .5 ? 1 : -1), rot0: rnd(0, TAU), hop: rnd(14, 54), bx: rnd(.4, 1.2),
        c0: layer === 2 ? '#2d5b1f' : '#7ddf36', c1: layer === 1 ? '#d8ff69' : '#9aef49', c2: layer === 0 ? '#27531b' : '#406d27',
        alpha: clamp(.3 + layer * .04, .3, .42)
      });
    }
    if (T >= 4) for (let i = 0, n = Math.round(wnaTierVal(T, [0, 0, 0, 6, 8, 10, 12, 14, 16]) * U.ar); i < n; i++) U.smog.push({ seed: rnd(0, 999), x: rnd(.05, .95) * W, y: rnd(.06, .55) * H, size: rnd(76, 136) * sc, drift: rnd(22, 88) * (i % 2 ? 1 : -1) });
    if (T >= 3) {
      const n = Math.round(wultN(U, T >= 6 ? 22 : 16, 6) * U.ar);
      for (let i = 0; i < n; i++) {
        const t = .95 + i * (U.dur - 2.1) / Math.max(1, n - 1) + rnd(-.06, .06), x = rnd(.08, .92) * W, y = rnd(.16, .9) * H;
        const r = (T >= 6 ? 150 : 126) * sc;
        U.bursts.push({ t, x, y, r, vR: r * wnaTierVal(T, [1, 1, 1, 1, .56, .6, .64, .68, .72]), seed: rnd(0, 999) });
        wultAddCircle(U, t, x, y, r, .42, 'bubble');
      }
    }
    if (T >= 5) {
      const m = T >= 9 ? 3 : T >= 7 ? 2 : 1;
      for (let i = 0; i < m; i++) {
        const tw = {
          ph1: rnd(0, TAU), ph2: rnd(0, TAU), fx: rnd(.56, .92), fy: rnd(.82, 1.14), r: (126 + i * 18 + T * 4) * sc,
          vr: (72 + (T - 5) * 6 + i * 10) * sc, vh: (160 + (T - 5) * 18 + i * 12) * sc, seed: rnd(0, 999)
        };
        U.twisters.push(tw);
        for (let t = 1.22; t < U.dur - .86; t += .26) {
          const p = wnsTwisterPos(tw, t);
          wultAddCircle(U, t, p.x, p.y, tw.r, .34, 'twister');
        }
      }
    }
    if (T >= 7) {
      const n = wultN(U, T >= 9 ? 9 : 7, 4);
      for (let i = 0; i < n; i++) {
        const t = 1.05 + i * .52, x = rnd(.1, .9) * W, y = rnd(.18, .86) * H, r = (168 + (i % 2) * 18) * sc;
        U.sporeBombs.push({ t0: t - rnd(.74, .98), tf: t, x, y, h: rnd(150, 230) * sc, size: rnd(24, 34) * sc, r, vR: r * wnaTierVal(T, [1, 1, 1, 1, .58, .62, .66, .7, .74]), seed: rnd(0, 999) });
        wultAddCircle(U, t, x, y, r, .84, 'spore');
      }
    }
    if (T >= 9) wultAddAll(U, U.dur - .58, .76, 'skull');
    U.rumble = 0;
    sound.play('wultCast'); sound.play(T >= 5 ? 'slimeBig' : 'spray'); screenFlash('150,255,90', T >= 7 ? .12 : .09);
  },
  update(U) {
    U.rumble = U.t > .55 && U.t < U.dur - .3 ? (U.T >= 7 ? 2.2 : U.T >= 5 ? 1.7 : 1.2) : 0;
    if (U.T >= 9 && U.t > U.dur - 1.4) U.rumble = 2.8;
    wnaCue(U, 'cueSprayCharge', .36, 'wetBig');
    if (U.T >= 5) wnaCue(U, 'cueSpraySpiral', 1.0, 'vortex');
    if (U.T >= 7) wnaCue(U, 'cueSprayRise', U.dur - 1.6, 'slimeBig');
  },
  onEvent(U, ev, kind) {
    if (ev.tag === 'tick' || ev.tag === 'skull') {
      for (const e of U.on) { e.slowT = Math.max(e.slowT || 0, ev.tag === 'skull' ? 1.2 : .95); e.slow = Math.max(e.slow || 0, ev.tag === 'skull' ? U.slow : U.slow * (e.king ? .5 : 1)); }
      for (let i = 0; i < (ev.tag === 'skull' ? 2 : 2); i++) fxSpawnDustBurst(U.ox + rnd(0, W), U.oy + rnd(0, H), ev.tag === 'skull' ? 3 : 2, ['#cfff63', '#7ad43a', '#2f681d'], { sizeMin: 8, sizeMax: 16, speedMin: 10, speedMax: 60, lifeMin: .4, lifeMax: .85, vzMin: 22, vzMax: 100, grav: 260, mat: 'slime', blend: 'add' });
      if (ev.tag === 'skull') {
        sound.play('wultFinale');
        sound.play('slimeBig');
        wnaClimax(U, { flash: ['160,255,110', .14], shake: 5, punch: .0078, slowDur: .08, slowScale: .35 });
      } else if (wnaBeatGate(U, 'tickWetCue', ev.t, .96)) sound.play(U.T >= 5 ? 'wetBig' : 'wetHit');
      return;
    }
    if (kind !== 'circle') return;
    const x = U.ox + ev.x, y = U.oy + ev.y, spore = ev.tag === 'spore', major = spore || ev.tag === 'twister' || wnaBeatGate(U, 'beatPoison', ev.t, .5);
    if (major) {
      if (spore) wnaArcadeSlam(x, y, ev.r * .6, {
        colors: ['#f2ff9e', '#9cff57', '#355d1a'],
        mat: 'slime', power: 1.35, crack: false, crater: false, dust: false
      });
      else wnaSoftBurst(x, y, Math.max(88 * U.sc, ev.r * .44), { colors: ['#dfff72', '#84d932', '#335e1a'], mat: 'slime', debris: 4, sizeMax: 10 });
    } else {
      wnaSoftBurst(x, y, Math.max(72 * U.sc, ev.r * .34), { colors: ['#cfff63', '#84d932', '#335e1a'], mat: 'slime', debris: 4, sizeMax: 10 });
    }
    if (ev.tag === 'twister') sound.play(U.T >= 7 ? 'slimeBig' : 'vortex');
    else if (spore) {
      sound.play('wetBig');
      if (U.T >= 7 && U.t > U.dur - 1.5 && !U.sporeClimax) {
        U.sporeClimax = 1;
        wnaClimax(U, { flash: ['170,255,120', .12], shake: 4.2, punch: .0056 });
      }
    } else if (major) sound.play(U.T >= 5 ? 'slimeBig' : 'wetHit');
  },
  draw(U, L) {
    const T = U.T, ox = U.ox, oy = U.oy, lod = Math.min(wultLod(), T >= 8 ? 0 : T >= 5 ? 1 : 2);
    const cellCap = T >= 9 ? 6900 : T >= 7 ? 6700 : 7800;
    wultTint(T >= 7 ? '#1b4210' : '#255f16', T >= 7 ? .042 : .026);
    if (T >= 7) wultVignette('#3a7e22', T >= 9 ? .1 : .07, 4);
    const pre = clamp((U.chargeT - U.t) / U.chargeT, 0, 1);
    if (pre > .01) {
      const cx = ox + W * .5, cy = oy + H * .58, rr = (64 + 78 * (1 - pre)) * U.sc;
      wcubeRing(L.fx, cx, cy, rr, T >= 5 ? 8 : 6, 12 * U.sc, '#b8ff59', .14 + .1 * pre, 'slime', 'add', U.t * 2.6, .62);
      wnaScatterCubes(L.fx, cx, cy - 18, rr * .38, lod > 1 ? 6 : 4, 8, 14, '#f2ff9e', '#3f6c1c', .12 * pre, 'slime', U.seed, .64, 18, -U.t * 2.4);
    }
    for (const s of U.smog) {
      if (BLK.cells > cellCap) break;
      const x = ox + s.x + Math.sin(U.t * .5 + s.seed) * s.drift, y = oy + s.y + Math.sin(U.t * .76 + s.seed * .4) * 12;
      wcube(L.front, x, y, s.size, '#224114', .12, 'wool', undefined, s.seed * .2);
      if (lod) wcube(L.front, x + s.size * .22, y - s.size * .08, s.size * .54, '#2b5a1b', .08, 'slime', undefined, -s.seed * .3);
    }
    for (let i = 0; i < U.blobs.length; i++) {
      if (BLK.cells > cellCap) break;
      if (BLK.cells > 2200 && i % 2) continue;
      const b = U.blobs[i], p = wnsBlobPose(b, U.t);
      if (!p) continue;
      const alpha = clamp(1 - Math.max(0, p.u - .84) / .16, 0, 1), x = ox + p.x, y = oy + p.y;
      wnaGroundShadow(L.ground, x, y + 14, b.size * (.36 + b.layer * .06), .1 * alpha, b.seed);
      wnsDrawBlob(L.front, b, { x, y, prevX: ox + p.prevX, prevY: oy + p.prevY, age: p.age, rot: p.rot }, alpha, lod);
    }
    for (const tw of U.twisters) {
      if (BLK.cells > cellCap) break;
      const p = wnsTwisterPos(tw, U.t);
      wnsDrawTwister(L, ox + p.x, oy + p.y, tw.vr, tw.vh, tw.seed + U.t * 2, .44, lod);
    }
    for (const b of U.bursts) {
      if (BLK.cells > cellCap) break;
      const age = U.t - b.t;
      if (age < -.45 || age > .66) continue;
      const x = ox + b.x, y = oy + b.y;
      if (age < 0) {
        const k = 1 + age / .45, s = b.vR * (.32 + .28 * k);
        wcube(L.fx, x, y - s * .2, s, '#aef14c', .32 + .12 * k, 'slime', 'add', age * 3);
        if (lod) wcube(L.fx, x + s * .24, y - s * .22, s * .32, '#f0ff8a', .22, 'slime', 'add', -age * 5);
      } else {
        const p = age / .66;
        wnaScatterCubes(L.fx, x, y - 6, b.vR * (.28 + .66 * wultEase(p)), 10, 8, 14, '#dfff72', '#35661a', .3 * (1 - p), 'slime', b.seed, .72, b.vR * .14, p * 5);
        wcubeRing(L.fx, x, y, b.vR * (.18 + .7 * p), 8, 10, '#f2ff9e', .26 * (1 - p), 'slime', 'add', b.seed + p * 8, .66);
      }
    }
    for (const sp of U.sporeBombs) {
      if (BLK.cells > cellCap) break;
      const age = U.t - sp.tf, x = ox + sp.x, y = oy + sp.y;
      if (age < 0 && U.t >= sp.t0) {
        const p = clamp((U.t - sp.t0) / (sp.tf - sp.t0), 0, 1), pt = wnaArcPoint(x + 24, oy - 120, x, y, sp.h, p);
        wcube(L.fx, pt.x, pt.y, sp.size, '#3d6f24', .94, 'slime', undefined, p * 6 + sp.seed);
        wcube(L.fx, pt.x + sp.size * .2, pt.y - sp.size * .16, sp.size * .48, '#f6ff9a', .44, 'slime', 'add', -p * 4);
        for (let i = 1; i <= 3; i++) wcube(L.fx, pt.x - i * 10, pt.y + i * 7, Math.max(5, sp.size * (.2 - i * .03)), '#a8ec4d', .16, 'slime', 'add', sp.seed - i);
      } else if (age >= 0 && age < .92) {
        const p = age / .92;
        wnaScatterCubes(L.fx, x, y - 10, sp.vR * (.24 + .64 * wultEase(p)), 12, 8, 16, '#f2ff9e', '#35661a', .32 * (1 - p), 'slime', sp.seed, .68, 24, p * 6);
      }
    }
    if (T >= 9) {
      const k = clamp((U.t - (U.dur - 1.45)) / .92, 0, 1) * clamp((U.dur - U.t) / .56, 0, 1);
      wnsDrawSkull(L, ox + W * .5, oy + H * .42 - (1 - k) * 96, 42 * U.sc, Math.sin(U.t * 7) * 18 * k, .58 * k);
    }
  },
};

/* ---------- gust ---------- */
function wngTornadoPos(U, tw, t) {
  if (U.T >= 8 && t > U.mergeT) {
    const p0 = wngTornadoPos(U, tw, U.mergeT), k = clamp((t - U.mergeT) / .78, 0, 1);
    return { x: p0.x + (W * .5 - p0.x) * wultBack(k), y: p0.y + (H * .58 - p0.y) * wultBack(k) };
  }
  return {
    x: W * (.5 + tw.ax * Math.sin(t * tw.fx + tw.ph1) + .08 * Math.sin(t * 1.8 + tw.ph2)),
    y: H * (.58 + tw.ay * Math.sin(t * tw.fy + tw.ph2) + .05 * Math.cos(t * 1.15 + tw.ph1)),
  };
}
function wngDrawTornado(L, x, y, baseR, h, seed, alpha, lod, eye) {
  /* 龙卷风必须一眼认出：层数更多、方块更大更密，近乎不透明；掺入深蓝方块做轮廓，在浅色地面上也有对比 */
  const layers = lod > 1 ? 7 : lod ? 6 : 5;
  wnaGroundShadow(L.ground, x, y + 20, baseR * 1.05, Math.min(.5, alpha * .5), seed, .5);
  if (!eye) wpillar(L.fx, x, y + 18, h * .9, Math.max(16, baseR * .18), '#4f9fcf', Math.min(1, alpha * .8), 'glass', undefined, { taper: .55, gapK: .7, spin: .08, phase: seed });
  for (let i = 0; i < layers; i++) {
    const f = i / Math.max(1, layers - 1), rr = baseR * (.22 + .82 * f * f), yy = y - h * f;
    wcubeRing(L.fx, x + Math.sin(seed + i) * 6, yy, rr, 8 + Math.floor(f * 6), 14 + f * 20, '#ffffff', Math.min(1, alpha * (1.05 - f * .12)), 'glass', undefined, seed * (i % 2 ? -.8 : .85) + i * .65, .55, 0, { spin: i % 2 ? -3.2 : 3.5, wobble: .04, palette: i % 2 ? ['#ffffff', '#cfefff', '#3d8fc4'] : ['#ffffff', '#7cc4ec', '#2f7fb0'] });
  }
  if (!eye) wpillar(L.fx, x, y + 18, h * .6, Math.max(12, baseR * .12), '#f2fbff', Math.min(.8, alpha * .7), 'spark', 'add', { taper: .48, gapK: .74, spin: .08, phase: seed });
  if (lod) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    const a = seed + i + j * TAU / 3, d = baseR * (.22 + .16 * j);
    wcube(L.fx, x + Math.cos(a) * d, y + 12 - i * 18 + Math.sin(a) * d * .22, 10 + j * 2, j % 2 ? '#8a7a6a' : '#7fbf6f', Math.min(1, alpha * .8), j % 2 ? 'wood' : 'leaf', undefined, seed + j);
  }
}

WULT_ACTORS.gust = {
  kind: 'gust sonic',
  start(U) {
    const T = U.T, sc = U.sc, vk = wnaVisualK(U, .38), bodyK = .8 + vk * .28;
    U.dur = [6.4, 6.7, 7.0, 7.3, 7.7, 8.0, 8.4, 8.8, 9.2][T - 1];
    U.twisters = []; U.beatWind = -1; U.vfxK = vk; U.chargeT = .72; U.climaxBeatCount = 0; U.climaxPunchCount = 0; U.bed = 'windBed';
    const count = T >= 7 ? 4 : T >= 5 ? 3 : T >= 3 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const tw = {
        seed: rnd(0, 999), ax: .2 + rnd(.02, .08), ay: .13 + rnd(.02, .08), fx: rnd(.58, .95), fy: rnd(.72, 1.08), ph1: rnd(0, TAU), ph2: rnd(0, TAU),
        baseR: (104 + T * 8 + i * 12) * sc * bodyK, h: (280 + T * 20 + i * 18) * sc * bodyK,
        vBaseR: (T >= 5 ? (72 + (T - 5) * 6 + i * 8) : (104 + T * 8 + i * 12) * .82) * sc,
        vH: (T >= 5 ? (190 + (T - 5) * 18 + i * 12) : (280 + T * 20 + i * 18) * .82) * sc
      };
      U.twisters.push(tw);
      for (let t = .72 + i * .08; t < Math.min(U.dur - .42, T >= 8 ? U.dur - 1.62 : U.dur - .42); t += T >= 7 ? .22 : T >= 5 ? .24 : T >= 3 ? .26 : .3) {
        const p = wngTornadoPos(U, tw, t);
        wultAddCircle(U, t, p.x, p.y, tw.baseR * 1.1, .38 + i * .03, 'twister');
      }
    }
    U.mergeT = T >= 8 ? U.dur - 1.62 : 1e9;
    U.mergeBangT = T >= 8 ? U.mergeT + .82 : 1e9;
    U.mergeVisualR = (T >= 9 ? 96 : 88) * sc;
    U.mergeVisualH = (T >= 9 ? 268 : 242) * sc;
    if (T >= 8) {
      wultAddCircle(U, U.mergeBangT, W * .5, H * .58, (T >= 9 ? 320 : 280) * sc, 2.05, 'merge');
      if (T >= 9) for (let i = 0; i < 12; i++) {
        const a = i * TAU / 12;
        wultAddCircle(U, U.mergeBangT + .12, W * .5 + Math.cos(a) * 240 * sc, H * .58 + Math.sin(a) * 120 * sc, 120 * sc, .42, 'wall');
      }
    }
    U.rumble = 0;
    sound.play('wultCast'); sound.play(T >= 5 ? 'windBig' : 'whoosh'); screenFlash('215,245,255', T >= 7 ? .11 : .08);
  },
  update(U, dt) {
    U.rumble = U.t > .55 && U.t < Math.min(U.mergeBangT + .36, U.dur - .2) ? (U.T >= 7 ? 2.4 : U.T >= 5 ? 1.8 : 1.2) : 0;
    if (U.T >= 8 && U.t > U.mergeT - .08) U.rumble = U.t < U.mergeBangT + .24 ? 2.9 : 0;
    wnaCue(U, 'cueWindCharge', .34, 'whoosh');
    if (U.T >= 5) wnaCue(U, 'cueWindCore', .88, 'vortex');
    if (U.T >= 8) wnaCue(U, 'cueWindMerge', U.mergeT - .18, 'sonicBig');
    for (const e of U.on) {
      if (e.king) continue;
      let pulls = 0;
      for (const tw of U.twisters) {
        if (U.t < .72 || U.t > U.mergeBangT + .1) continue;
        const p = wngTornadoPos(U, tw, U.t), wx = U.ox + p.x, wy = U.oy + p.y;
        const dx = wx - e.x, dy = wy - e.y, d = Math.hypot(dx, dy), R = tw.baseR * 1.9;
        if (d > R || d < 14) continue;
        const pull = 1 - d / R, tx = -dy / d, ty = dx / d;
        e.x += (tx * 120 + dx / d * 52) * pull * dt;
        e.y += (ty * 120 + dy / d * 52 - 28) * pull * dt;
        pulls++; if (pulls >= 2) break;
      }
      if (U.T >= 8 && U.t > U.mergeT && U.t < U.mergeBangT) {
        const dx = U.ox + W * .5 - e.x, dy = U.oy + H * .58 - e.y, d = Math.hypot(dx, dy);
        if (d > 24) { e.x += dx / d * 190 * dt; e.y += dy / d * 190 * dt; }
      }
      wnaClampEnemy(U, e, 24);
    }
  },
  onEvent(U, ev, kind) {
    if (kind !== 'circle') return;
    const x = U.ox + ev.x, y = U.oy + ev.y;
    if (ev.tag === 'merge') {
      wnaArcadeSlam(x, y, Math.max(150 * U.sc, ev.r * .6), { colors: ['#ffffff', '#cfefff', '#8acbe8'], mat: 'glass', power: 2.15, crater: true, sizeMax: 26, speedMax: 420 });
      sound.play('wultFinale');
      sound.play('windBig');
      wnaClimax(U, { flash: ['230,250,255', .14], shake: 5.2, punch: .008, slowDur: .08, slowScale: .35 });
      return;
    }
    if (ev.tag === 'wall') {
      wnaSoftBurst(x, y, 72 * U.sc, { colors: ['#ffffff', '#cfefff', '#8acbe8'], mat: 'glass', debris: 4, sizeMax: 10, core: false });
      sound.play('sonicBig');
      if (!U.wallClimax) {
        U.wallClimax = 1;
        wnaClimax(U, { flash: ['236,250,255', .1], shake: 4.2, punch: .0054 });
      }
      return;
    }
    const major = wnaBeatGate(U, 'beatWind', ev.t, .5);
    if (major) {
      wnaSoftBurst(x, y, Math.max(86 * U.sc, ev.r * .42), { colors: ['#ffffff', '#dff6ff', '#8acbe8'], mat: 'glass', debris: 4, sizeMax: 10 });
      sound.play(U.T >= 5 ? 'vortex' : 'whoosh');
    } else {
      fxSpawnDustBurst(x, y + 16, 4, ['#dfefff', '#9b835d', '#7fbf6f'], { scatter: ev.r * .14, sizeMin: 8, sizeMax: 14, speedMin: 28, speedMax: 140, lifeMin: .4, lifeMax: .8, vzMin: 20, vzMax: 90, grav: 300, mat: 'wool' });
    }
  },
  draw(U, L) {
    const T = U.T, ox = U.ox, oy = U.oy, lod = Math.min(wultLod(), T >= 7 ? 1 : 2);
    const cellCap = T >= 9 ? 7400 : T >= 7 ? 7000 : 8000;
    wultTint('#dff3ff', T >= 7 ? .026 : T >= 5 ? .02 : .016);
    if (T >= 7) wultVignette('#dff3ff', T >= 9 ? .06 : .04, 4);
    const pre = clamp((U.chargeT - U.t) / U.chargeT, 0, 1);
    if (pre > .01) {
      const cx = ox + U.px, cy = oy + U.py - 12, rr = (58 + 82 * (1 - pre)) * U.sc;
      wcubeRing(L.fx, cx, cy, rr, 6, 12 * U.sc, '#f2fbff', .12 + .1 * pre, 'glass', 'add', U.t * 2.4, .58);
      for (let i = 0; i < 2; i++) {
        const sy = cy - 20 + i * 22;
        wchain(L.fx, cx + rr, sy, cx - rr, sy + 14, { size: 12 * U.sc, gap: 12 * U.sc, color: '#eef9ff', alpha: .12 * pre, mat: 'glass', blend: 'add', taper: .3 });
      }
    }
    if (T >= 3) for (let i = 0, n = lod > 1 ? wultN(U, 4, 2) : 2; i < n; i++) {
      const sy = oy + H * (.18 + i * .16) + Math.sin(U.t * 1.5 + i) * 18;
      wchain(L.front, ox + W * 1.06, sy, ox - W * .08, sy + H * (.12 + i * .03), { size: 12 * U.sc, gap: 12 * U.sc, color: '#f1fbff', alpha: .08 + (T >= 7 ? .02 : 0), mat: 'glass', blend: 'add', taper: .24 });
    }
    if (T >= 5) for (let i = 0, n = lod > 1 ? wultN(U, 3, 2) : 2; i < n; i++) {
      const sy = oy + H * (.18 + i * .16) + Math.sin(U.t * 1.5 + i) * 18;
      wchain(L.front, ox + W * 1.06, sy, ox - W * .08, sy + H * (.12 + i * .03), { size: 15 * U.sc, gap: 14 * U.sc, color: '#f7fdff', alpha: .1, mat: 'glass', blend: 'add', taper: .26 });
    }
    for (let ti = 0; ti < U.twisters.length; ti++) {
      if (BLK.cells > cellCap) break;
      const tw = U.twisters[ti];
      const p = wngTornadoPos(U, tw, U.t), x = ox + p.x, y = oy + p.y;
      if ((T >= 7 && ti % 2) || (BLK.cells > 3200 && ti % 2)) {
        wnaTileField(L.ground, x, y + 18, tw.vBaseR * .22, 3, 8, '#9f8662', '#dfefff', .05, ti % 2 ? 'leaf' : 'wood', tw.seed, .68);
        wcube(L.fx, x, y - 10, 18 * U.sc, '#f2fbff', .18, 'glass', 'add', tw.seed);
        continue;
      }
      for (let j = 0; j < 4; j++) {
        const tt = U.t - j * .18; if (tt < .72) continue;
        const pp = wngTornadoPos(U, tw, tt);
        wnaTileField(L.ground, ox + pp.x, oy + pp.y + 18, tw.vBaseR * (.34 - j * .04), 4, 10, '#9f8662', '#dfefff', .08 - j * .014, j % 2 ? 'leaf' : 'wood', tw.seed + j, .68);
      }
      if (T >= 3) {
        const p1 = wngTornadoPos(U, tw, Math.max(.72, U.t - .22)), p2 = wngTornadoPos(U, tw, Math.max(.72, U.t - .44));
        wchain(L.fx, ox + p2.x, oy + p2.y - 10, ox + p1.x, oy + p1.y - 6, { size: 14 * U.sc, gap: 12 * U.sc, color: '#eef9ff', alpha: .3, mat: 'glass', blend: 'add', taper: .34 });
      }
      wngDrawTornado(L, x, y, tw.vBaseR, tw.vH, tw.seed + U.t * 2.2, T >= 7 ? .98 : .92, lod, T >= 7);
    }
    if (T >= 8 && U.t > U.mergeT - .15 && U.t < U.mergeBangT + .56) {
      const k = clamp((U.t - U.mergeT + .15) / .55, 0, 1) * clamp((U.mergeBangT + .48 - U.t) / .56, 0, 1);
      wngDrawTornado(L, ox + W * .5, oy + H * .58, U.mergeVisualR * (.9 + .16 * k), U.mergeVisualH, 1.7 + U.t, .98 * k, lod, true);
      if (U.t > U.mergeBangT) {
        const p = clamp((U.t - U.mergeBangT) / .66, 0, 1), rr = (T >= 9 ? 240 : 210) * U.sc * wultEase(p);
        wcubeRing(L.fx, ox + W * .5, oy + H * .58, rr, T >= 9 ? 12 : 10, T >= 9 ? 16 : 14,         '#f2fbff', .5 * (1 - p), 'glass', 'add', p * 10, .62);
                if (T >= 9) wcubeRing(L.fx, ox + W * .5, oy + H * .58, rr * .74, 10, 14, '#cfefff', .4 * (1 - p), 'glass', 'add', -p * 9, .62);
      }
    }
  },
};

/* ---------- web：黑蛛猎杀 ----------
   核心：一群黑色体素蜘蛛顺着蛛丝从屏幕顶端垂降，落在蚊群里，各自盯上最近的蚊子追着撕咬——
   追上就扑咬缠住（连续几口，每口一次伤害），咬完松口去追下一只；高形态蜘蛛会扑跃、吐丝拉拽、毒牙喷毒，母蛛降临重踏。
   伤害校准用「点名式」：按蜘蛛数量、速度与平均追击距离估算整次大招的总咬数，U.visits = 总咬数 ÷ 屏内蚊子数，
   运行时另设总咬数上限，避免蚊群稀少时同一只被反复咬穿预算。 */
const WNW_CFG = [
  { n: 6, u: 5.0, speed: 330, chomps: 2, mother: 0 },
  { n: 8, u: 5.4, speed: 350, chomps: 2, mother: 0 },
  { n: 10, u: 5.6, speed: 370, chomps: 3, mother: 0 },
  { n: 12, u: 5.8, speed: 390, chomps: 3, mother: 0 },
  { n: 14, u: 6.0, speed: 410, chomps: 3, mother: 0 },
  { n: 16, u: 6.2, speed: 430, chomps: 3, mother: 0 },
  { n: 16, u: 6.2, speed: 440, chomps: 3, mother: 1 },
  { n: 20, u: 6.4, speed: 460, chomps: 3, mother: 1 },
  { n: 24, u: 6.5, speed: 480, chomps: 3, mother: 2 },
];
const WNW_EST_K = 1.2;
const WNW_DROP = .5, WNW_LEAVE = .9, WNW_CHOMP_GAP = .13;
/* 蜘蛛体素模型：+y 朝前；gait 0/1 为步态相位，bite 1 时毒牙合拢；腹背红斑、四对红眼、八条折腿 */
function wnwSpiderBuild(gait, bite) {
  const dark = '#2b2a3b', plate = '#4b5078', head = '#34324a', leg = '#222030', leg2 = '#3a3d5a', fang = '#f1ead8';
  const open = bite ? 0 : 1;
  const boxes = [
    B(-2.4, -6.8, 1.6, 4.8, 5.4, 3.4, dark, 'bone'),
    B(-1.7, -6.4, 5.0, 3.4, 4.4, 0.8, plate, 'bone'),
    B(-0.5, -5.4, 5.8, 1.0, 2.6, 0.4, '#ff4a4a', 'spark', .95),
    B(-1.8, -1.2, 1.6, 3.6, 3.6, 2.6, head, 'bone'),
    B(-1.3, -0.8, 4.2, 2.6, 2.8, 0.8, plate, 'bone'),
    B(-1.5, 2.4, 2.8, 0.9, .7, 0.9, '#ff3b3b', 'spark'),
    B(0.6, 2.4, 2.8, 0.9, .7, 0.9, '#ff3b3b', 'spark'),
    B(-.4, 2.4, 3.9, 0.8, .7, 0.8, '#ff7a7a', 'spark'),
    B(-1.2 - open * .6, 2.4, .8, .8, 1.1, 1.7, fang, 'bone'),
    B(0.4 + open * .6, 2.4, .8, .8, 1.1, 1.7, fang, 'bone'),
  ];
  const ys = [-3.8, -1.8, .2, 2.0];
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const y = ys[i] + (((i + (s > 0 ? 1 : 0) + gait) % 2) ? .8 : -.8), fwd = i >= 2 ? .8 : -.5, o = i % 2 ? .4 : 0;
    boxes.push(B(s > 0 ? 1.6 : -4.8 - o, y, 3.2, 3.2 + o, .8, .8, leg, 'bone'));
    boxes.push(B(s > 0 ? 4.4 + o : -5.6 - o, y, 3.2, 1.2, .8, 1.4, leg2, 'bone'));
    boxes.push(B(s > 0 ? 5.2 + o : -6.4 - o, y + fwd * .5, 0, 1.2, .8, 4.0, leg, 'bone'));
    boxes.push(B(s > 0 ? 5.2 + o : -7.4 - o, y + fwd, 0, 2.2, .9, .8, leg2, 'bone'));
  }
  return boxes;
}
function wnwSpiderEntry(phi, gait, bite) { return voxTex('wult-spider#' + gait + bite, () => wnwSpiderBuild(gait, bite), voxYaw(phi), 8, 6); }

function wnwEnemyBites(U, e) {
  if (e.wsId !== U.id) { e.wsId = U.id; e.wsN = 0; }
  return e.wsN;
}
function wnwPickTarget(U, s, claims) {
  let best = null, bs = Infinity;
  for (const e of U.on) {
    if (e.dead || e === s.last && U.on.length > 1) continue;
    const c = claims.get(e) || 0;
    if (c >= (s.mother ? 1 : 2)) continue;
    const sc = Math.hypot(e.x - s.x, e.y - s.y) + wnwEnemyBites(U, e) * 90 + c * 420;
    if (sc < bs) { bs = sc; best = e; }
  }
  return best;
}
function wnwBiteFx(U, s, e, k) {
  const venom = U.T >= 3, pal = venom ? ['#ffffff', '#ff4a4a', '#c9ff6a'] : ['#ffffff', '#ff4a4a', '#f1ead8'];
  fxSpawnCross(e.x, e.y, '#ffffff', (s.mother ? 22 : 12) + U.T, .12, true);
  if (k % 2 === 0) wdebris(e.x, e.y, s.mother ? 7 : 4, { colors: pal, mat: venom ? 'slime' : 'bone', sizeMin: 6, sizeMax: s.mother ? 14 : 9, speedMin: 60, speedMax: 170, vzMin: 70, vzMax: 170, life: .4, grav: 760, scatter: 8 });
  if (U.T >= 6 && k % 3 === 0) fxSpawnStepRing(e.x, e.y, '#c9ff6a', 6, 34 + U.T * 2, .2, 5, 'slime');
  if (wnaBeatGate(U, 'biteCue', U.t, .1)) sound.play(s.mother ? 'impactHeavy' : (k % 2 ? 'wetHit' : 'impact'));
  if (s.mother) { fxSpawnStepRing(s.x, s.y, '#d7e0ee', 8, 70, .22, 6, 'bone'); if (wnaBeatGate(U, 'motherCue', U.t, .45)) { sound.play('boomHeavy'); shake(2.6); } }
}
function wnwStartLatch(U, s, e) {
  s.mode = 'latch'; s.t0 = U.t; s.chomp = 0; s.nextChomp = U.t + .08; s.ang = Math.atan2(s.y - e.y, s.x - e.x);
  s.latchEnd = U.t + s.cfg.chomps * WNW_CHOMP_GAP + .2;
}
function wnwUpdateSpider(U, s, dt, claims) {
  const t = U.t, cfg = s.cfg;
  if (t < s.born) return;
  if (s.mode !== 'leave' && t > U.dur - WNW_LEAVE) { s.mode = 'leave'; s.t0 = t; s.target = null; }
  if (s.mode === 'wait') { s.mode = 'drop'; s.t0 = t; }
  if (s.mode === 'drop') {
    const p = clamp((t - s.t0) / WNW_DROP, 0, 1);
    s.lift = (1 - p * p) * (s.y - U.oy + 140);
    if (p >= 1) {
      s.mode = 'chase'; s.lift = 0;
      fxSpawnStepRing(s.x, s.y, '#eef4ff', 6, s.mother ? 90 : 46, .2, 5, 'wool');
      U.patches.push({ x: s.x, y: s.y, t });
      if (U.patches.length > 14) U.patches.shift();
      sound.play(s.mother ? 'boomHeavy' : 'webSnap');
    }
    return;
  }
  if (s.mode === 'leave') {
    const p = clamp((t - s.t0) / WNW_LEAVE, 0, 1);
    s.lift = p * p * (s.y - U.oy + 160);
    return;
  }
  const e = s.target;
  if (s.mode === 'latch') {
    if (!e || e.dead) { s.mode = 'chase'; s.target = null; return; }
    s.x = e.x + Math.cos(s.ang) * e.r * .75; s.y = e.y + Math.sin(s.ang) * e.r * .6 + 4;
    e.slowT = Math.max(e.slowT || 0, .5); e.slow = Math.max(e.slow || 0, U.slow); e.webT = Math.max(e.webT || 0, .5);
    s.face = Math.atan2(e.y - s.y, e.x - s.x);
    if (t >= s.nextChomp && s.chomp < cfg.chomps) {
      s.chomp++; s.nextChomp = t + WNW_CHOMP_GAP;
      if (U.hitUsed < U.hitCap) {
        const w = s.mother ? 2 : 1;
        if (wultHit(U, e, w, s.x, s.y)) { U.hitUsed += w; e.wsN = wnwEnemyBites(U, e) + 1; }
      }
      wnwBiteFx(U, s, e, s.chomp + s.id);
    }
    if (t >= s.latchEnd) { s.last = e; s.target = null; s.mode = 'chase'; s.cool = .15; }
    return;
  }
  if (s.mode === 'leap') {
    if (!e || e.dead) { s.mode = 'chase'; s.target = null; s.lift = 0; return; }
    const p = clamp((t - s.t0) / s.leapDur, 0, 1), ang = Math.atan2(e.y - s.y0, e.x - s.x0), tx = e.x - Math.cos(ang) * e.r * .6, ty = e.y - Math.sin(ang) * e.r * .5;
    s.x = s.x0 + (tx - s.x0) * p; s.y = s.y0 + (ty - s.y0) * p; s.lift = Math.sin(p * Math.PI) * 96 * U.sc; s.face = ang;
    if (p >= 1) { s.lift = 0; fxSpawnStepRing(s.x, s.y, '#eef4ff', 6, 40, .16, 5, 'wool'); wnwStartLatch(U, s, e); }
    return;
  }
  /* chase */
  s.cool = (s.cool || 0) - dt;
  if (!s.target || s.target.dead || !U.on.includes(s.target)) s.target = wnwPickTarget(U, s, claims);
  const tg = s.target;
  if (!tg) {
    const a = Math.atan2(U.oy + U.py - s.y, U.ox + U.px - s.x);
    s.x += Math.cos(a) * cfg.speedEff * .3 * dt; s.y += Math.sin(a) * cfg.speedEff * .3 * dt; s.face = a; s.moving = true;
    return;
  }
  claims.set(tg, (claims.get(tg) || 0) + 1);
  const dx = tg.x - s.x, dy = tg.y - s.y, d = Math.hypot(dx, dy) || 1;
  s.face = Math.atan2(dy, dx);
  if (d < tg.r + 26 * (s.mother ? 2.2 : 1)) { wnwStartLatch(U, s, tg); return; }
  if (U.T >= 5 && s.cool <= 0 && d > 150 && d < 400 && !s.mother) {
    s.mode = 'leap'; s.t0 = t; s.leapDur = .34 + d / 1800; s.x0 = s.x; s.y0 = s.y; s.cool = 1.4;
    return;
  }
  if (U.T >= 4 && !s.mother && s.silkEnd < t && s.silkCd < t && d > 130 && d < 320) { s.silkEnd = t + .3; s.silkCd = t + 1.9; s.silkE = tg; sound.play('webSnap'); }
  const sp = cfg.speedEff * (1 + .1 * Math.sin(t * 9 + s.id));
  s.x += dx / d * sp * dt; s.y += dy / d * sp * dt; s.moving = true;
}
WULT_ACTORS.web = {
  kind: 'black spider hunt',
  start(U) {
    const T = U.T, c = WNW_CFG[T - 1], sc = U.sc, n = Math.max(1, U.on.length);
    U.dur = [6.4, 6.6, 6.8, 7.0, 7.2, 7.4, 7.8, 8.2, 8.8][T - 1];
    U.slow = Math.min(.6, .4 + T * .02);
    U.sp = []; U.patches = []; U.claims = new Map(); U.beatCue = -1; U.hitUsed = 0;
    U.rumble = 0;
    const total = c.n + c.mother, bornSpan = Math.min(2.3, .9 + total * .06);
    const order = U.on.slice().sort(() => rnd(-1, 1));
    let hitsEst = 0;
    for (let i = 0; i < total; i++) {
      const mother = i >= c.n, e = order.length ? order[i % order.length] : null;
      const lx = clamp((e ? e.x : U.ox + rnd(.1, .9) * W) + rnd(-110, 110), U.ox + 70, U.ox + W - 70);
      const ly = clamp((e ? e.y : U.oy + rnd(.3, .9) * H) + rnd(-90, 90), U.oy + 110, U.oy + H - 70);
      const born = mother ? .8 + (i - c.n) * .7 : .25 + i * bornSpan / Math.max(1, c.n);
      const cfg = { chomps: mother ? 4 : c.chomps, speedEff: c.speed * sc * (mother ? .6 : 1) };
      const s = { id: i, mother, born, x: lx, y: ly, lift: 0, mode: 'wait', t0: 0, target: null, last: null, cool: 0, cfg, face: Math.PI / 2, u: c.u * sc * (mother ? 2.5 : 1), silkEnd: -1, silkCd: born + 1.2, silkE: null, moving: false };
      U.sp.push(s);
      const travel = clamp(.5 * Math.sqrt(W * H / n), 45, 340), cycle = travel / cfg.speedEff + cfg.chomps * WNW_CHOMP_GAP + .2 + .15;
      const active = Math.max(1, U.dur - WNW_LEAVE - born - WNW_DROP);
      hitsEst += active / cycle * cfg.chomps * (mother ? 2 : 1);
    }
    hitsEst *= Math.min(1, 2 * n / total);
    U.visits = hitsEst * WNW_EST_K / n;
    U.hitCap = hitsEst * WNW_EST_K * 1.2;
    if (T >= 9) wultAddAll(U, U.dur - .52, .5, 'finale');
    sound.play('wultCast'); sound.play(T >= 5 ? 'webBig' : 'web'); screenFlash('60,40,90', T >= 7 ? .1 : .08);
  },
  update(U, dt) {
    U.rumble = U.T >= 7 && U.sp.some(s => s.mother && s.mode === 'latch') ? 1.6 : 0;
    U.claims.clear();
    for (const s of U.sp) if (s.target && (s.mode === 'chase' || s.mode === 'latch' || s.mode === 'leap')) U.claims.set(s.target, (U.claims.get(s.target) || 0) + 1);
    for (const s of U.sp) {
      s.moving = false;
      wnwUpdateSpider(U, s, dt, U.claims);
      if (s.silkE && U.t < s.silkEnd && !s.silkE.dead && s.mode === 'chase') {
        const e = s.silkE, dx = s.x - e.x, dy = s.y - e.y, d = Math.hypot(dx, dy) || 1, pull = Math.min(d - 30, 520 * dt * kb(e));
        if (pull > 0 && !e.king) { e.x += dx / d * pull; e.y += dy / d * pull; wnaClampEnemy(U, e, 22); }
        e.slowT = Math.max(e.slowT || 0, .5); e.slow = Math.max(e.slow || 0, U.slow); e.webT = Math.max(e.webT || 0, .5);
      }
    }
  },
  onEvent(U, ev, kind) {
    if (kind !== 'all') return;
    sound.play('wultFinale'); sound.play('webBig');
    wnaClimax(U, { flash: ['255,255,255', .12], shake: 4.5, punch: .0068, slowDur: .08, slowScale: .35 });
  },
  draw(U, L) {
    const T = U.T, ox = U.ox, oy = U.oy, lod = wultLod(), budget = T >= 8 ? 3600 : 4600;
    wultTint('#1a1830', T >= 7 ? .035 : .022);
    if (T >= 5) wultVignette('#14121f', T >= 9 ? .08 : .05, 4);
    for (const p of U.patches) {
      const age = U.t - p.t, k = clamp(1 - age / 2.4, 0, 1);
      if (k <= 0 || BLK.cells > budget) continue;
      const r = (62 + 14 * wultEase(Math.min(1, age / .3))) * U.sc;
      wtile(L.ground, p.x, p.y + 6, r * .5, '#eef4ff', .16 * k, 'wool');
      for (let i = 0; i < 6; i++) {
        const a = i * TAU / 6 + p.x * .01;
        wchain(L.ground, p.x, p.y + 6, p.x + Math.cos(a) * r, p.y + 6 + Math.sin(a) * r * .66, { size: 8, gap: 12, color: '#f4f8ff', alpha: .34 * k, mat: 'wool', taper: .2 });
      }
      wcubeRing(L.ground, p.x, p.y + 6, r * .62, 6, 8, '#e6edf8', .3 * k, 'wool', undefined, 0, .66);
    }
    const sorted = U.sp.filter(s => U.t >= s.born && !(s.mode === 'leave' && U.t - s.t0 >= WNW_LEAVE)).sort((a, b) => a.y - b.y);
    for (const s of sorted) {
      const x = s.x, y = s.y, sz = s.u;
      blockShadow(L.ground, x, y + 8, sz * (s.mother ? 4.4 : 3.6) * (1 - Math.min(.5, s.lift / 400)), .34);
      if (s.mode === 'drop' || s.mode === 'leave') {
        wchain(L.fx, x, oy - 150, x, y - s.lift, { size: 8, gap: 8, color: '#f4f8ff', alpha: .7, mat: 'wool' });
      }
    }
    for (const s of sorted) {
      const x = s.x, y = s.y - s.lift, sz = s.u;
      if (s.silkE && U.t < s.silkEnd && !s.silkE.dead && BLK.cells < budget) wchain(L.fx, x, y - sz * 2, s.silkE.x, s.silkE.y - 6, { size: 9, gap: 9, color: '#f4f8ff', alpha: .72, mat: 'wool', jag: 3, seed: s.id, flicker: 14 });
      const gait = s.moving ? Math.floor(U.t * 11 + s.id) % 2 : 0, bite = s.mode === 'latch' && Math.floor((U.t - s.t0) / (WNW_CHOMP_GAP * .5)) % 2 ? 1 : 0;
      const ent = wnwSpiderEntry(s.face, gait, bite);
      voxDraw(L.fx, ent, x, y + 6, sz, '#ffffff', 1, false);
      if (T >= 6 && lod > 0) wcube(L.fx, x, y - sz * 3.6, Math.max(10, sz * 1.1), '#ff4a4a', .28 + .1 * Math.sin(FX.t * 8 + s.id), 'spark', 'add');
      if (s.mode === 'latch' && BLK.cells < budget) {
        const e = s.target;
        if (e) for (let i = 0; i < 3; i++) wcube(L.fx, e.x + Math.cos(i * 2.1 + s.id) * e.r * .55, e.y + Math.sin(i * 2.1 + s.id) * e.r * .4 - 8, 9, '#f4f8ff', .55, 'wool', undefined, i + FX.t);
      }
      if (s.mother && s.mode === 'chase' && BLK.cells < budget) wcubeRing(L.ground, x, s.y + 8, sz * 3.2, 8, 10, '#d7e0ee', .12, 'bone', undefined, FX.t * 1.2, .66);
    }
    if (T >= 9 && U.t > U.dur - .62) {
      const p = clamp((U.t - (U.dur - .62)) / .62, 0, 1), rr = (220 + 40 * p) * U.sc * wultEase(p), cx = ox + W * .5, cy = oy + H * .56;
      wcubeRing(L.fx, cx, cy, rr, 12, 16, '#f2f6ff', .5 * (1 - p), 'wool', 'add', p * 8, .62);
      wcubeRing(L.fx, cx, cy, rr * .72, 10, 14, '#262433', .5 * (1 - p), 'bone', undefined, -p * 7, .62);
    }
  },
};
wultText('frost', {
  name: '冰雹天降',
  desc: '寒痕预警后冰雹分波砸地并冻结屏内，后段斜雪掠场，终幕三座冰山依次收尾。',
  forms: ['冷云试砸', '碎冰骤雨', '巨雹夹击', '冰刺破土', '斜雪入场', '寒霜扩场', '寒晶绽开', '冰暴成形', '冰山收束'],
  evo: [
    'T1：先落寒痕预警，再由小冰雹分波试砸，体量克制但节拍清楚。',
    '★T2：落点与半径同步加宽，霜斑更早铺开，整屏更快降温。',
    '★T3：开始夹入巨雹重砸，新增更粗的白核冲击与冰裂回声。',
    '★T4：砸点外圈会拔起冰刺，单次命中从碎裂升级成穿刺爆点。',
    '★T5：斜吹雪束正式入场，飞雪、风带与余霜开始并行推进。',
    '★T6：冰雹和残霜再加一档，中后段停留更稳更久。',
    '★T7：砸地会绽开寒晶簇并挂起冷色暗角，冰暴层次开始拉开。',
    '★T8：巨雹占比继续提升，前中后段都维持清晰的冰暴轮廓。',
    '★T9：终幕三座冰山依次落下，以冰屑雨、裂坑与残山收尾。'
  ]
});
wultText('spray', {
  name: '瘟疫翻滚',
  desc: '毒墙方块分波翻滚撞场并持续腐蚀减速，后期毒涡、孢子炸弹与毒骷髅接力压场。',
  forms: ['毒浪开锅', '绿潮增压', '毒泡爆裂', '腐蚀阴云', '毒涡初成', '黏雾沉场', '孢子坠裂', '双涡成势', '瘟影骷髅'],
  evo: [
    'T1：先在场心沸起毒锅，再由两股毒墙滚入，低形态仍能看清路径与留白。',
    '★T2：毒墙数量、厚度和撞场频率同步提高，滚动波次更紧。',
    '★T3：开始夹入鼓起爆裂的大毒泡，滚墙之外多出喷炸节奏。',
    '★T4：腐蚀阴云加厚，地面毒浪升级成立体毒场。',
    '★T5：新增一根毒涡，把滚墙、毒泡和残雾卷成更清楚的漏斗轮廓。',
    '★T6：毒墙更黏更重，前锋拖尾再拉长一档。',
    '★T7：孢子炸弹从空中砸下，地面毒墙与空爆毒云双层夹击。',
    '★T8：毒涡增至双道并挂深绿暗角，整场正式转进瘟潮风暴。',
    '★T9：三道毒涡与终场毒骷髅接力抬升，把高潮集中在收尾阶段。'
  ]
});
wultText('gust', {
  name: '飓风过境',
  desc: '风环蓄压后龙卷柱沿风廊游走卷飞蚊群，终幕汇成风核并扩出风墙余波。',
  forms: ['单柱起风', '单柱压场', '双柱成廊', '双柱加压', '三柱乱游', '重涡撕场', '四柱风眼', '风眼合龙', '风核裂响'],
  evo: [
    'T1：先聚一圈风环，再升起单根龙卷试卷全场，留白明显、轮廓清晰。',
    '★T2：单柱继续增粗增高，贴地尘土和吸附拖尾更重。',
    '★T3：新增第二根龙卷与横向风廊，开始形成双柱夹扫。',
    '★T4：双柱路径更满更密，风带会把整片战场串成一条走廊。',
    '★T5：第三根龙卷入场，开始出现三柱贴近、交错与分离的节奏。',
    '★T6：三柱继续加高加厚，卷吸半径和地面掀飞感同步增强。',
    '★T7：升级为四根龙卷并露出风暴眼，主体轮廓彻底成型。',
    '★T8：结尾所有风柱向中心合龙，凝成一枚更紧的风核。',
    '★T9：合龙爆开后再追加外扩风墙，中心爆点和外圈余波双层扫场。'
  ]
});
wultText('web', {
  name: '黑蛛猎杀',
  desc: '一群黑色方块蜘蛛顺着蛛丝从屏幕顶端垂降，落进蚊群后各自盯上最近的蚊子追着撕咬，咬住就缠住连啃几口再换下一只；高形态蜘蛛会扑跃、吐丝拉拽、毒牙喷毒，母蛛降临重踏，终幕万蛛齐噬。',
  forms: ['蛛丝垂降', '蛛群涌现', '毒牙撕咬', '蛛丝拉拽', '扑跃猎杀', '赤纹毒蛛', '母蛛降临', '蛛海漫屏', '万蛛噬天'],
  evo: [
    'T1：六只黑色方块蜘蛛顺着蛛丝从屏幕顶端垂降，落地后各追最近的蚊子，扑咬缠住连啃两口，体量克制。',
    '★T2：相对上一形态，蜘蛛增到八只，体型更大、爬得更快，落点更贴近蚊群。',
    '★T3：相对上一形态，毒牙加深，每次扑咬连啃三口并喷出绿色毒液方块。',
    '★T4：相对上一形态，蜘蛛会向远处的蚊子吐丝，把蚊子硬拽到嘴边再咬。',
    '★T5：相对上一形态，蜘蛛增到十四只，看准远处的蚊子会整只扑跃过去落地即咬。',
    '★T6：相对上一形态，蜘蛛背上亮起赤红沙漏斑，咬中处炸开毒雾冲击环。',
    '★T7：相对上一形态，一只方块母蛛从天而降，重踏追咬，每口带落地冲击环与双倍伤害权重。',
    '★T8：相对上一形态，蛛群增到二十只，蛛潮漫过整屏，吐丝与扑跃更密。',
    '★T9：相对上一形态，两只母蛛与二十四只蜘蛛同场，终幕群蛛顺丝升空，白网黑壳的冲击环扫过全屏。'
  ]
});
