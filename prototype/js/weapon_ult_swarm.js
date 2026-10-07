'use strict';
/* 群飞与方块弹幕 */

function wswLerp(a, b, t) { return a + (b - a) * t; }
function wswPt(x, y) { return { x, y }; }
function wswEdgePoint(side, k, pad) {
  const fx = wswLerp(.06, .94, k);
  switch ((side % 4 + 4) % 4) {
    case 0: return { x: -pad, y: H * fx };
    case 1: return { x: W + pad, y: H * fx };
    case 2: return { x: W * fx, y: -pad };
    default: return { x: W * fx, y: H + pad };
  }
}
function wswQuad(a, b, c, t) {
  const s = 1 - t;
  return { x: s * s * a.x + 2 * s * t * b.x + t * t * c.x, y: s * s * a.y + 2 * s * t * b.y + t * t * c.y };
}
function wswCubic(a, b, c, d, t) {
  const s = 1 - t, s2 = s * s, t2 = t * t;
  return { x: a.x * s2 * s + 3 * b.x * s2 * t + 3 * c.x * s * t2 + d.x * t2 * t, y: a.y * s2 * s + 3 * b.y * s2 * t + 3 * c.y * s * t2 + d.y * t2 * t };
}
function wswCurvePoint(curve, t) {
  t = clamp(t, 0, 1);
  const p = wswCubic(curve.p0, curve.p1, curve.p2, curve.p3, t);
  if (!curve.waveAmp) return p;
  const d = wswCurveDir(curve, t), dl = Math.hypot(d.x, d.y) || 1, nx = -d.y / dl, ny = d.x / dl;
  const wob = Math.sin(curve.wavePhase + t * curve.waveFreq) * curve.waveAmp * Math.sin(t * Math.PI);
  return { x: p.x + nx * wob, y: p.y + ny * wob };
}
function wswCurveDir(curve, t) {
  const a = wswCubic(curve.p0, curve.p1, curve.p2, curve.p3, clamp(t - .015, 0, 1));
  const b = wswCubic(curve.p0, curve.p1, curve.p2, curve.p3, clamp(t + .015, 0, 1));
  let dx = b.x - a.x, dy = b.y - a.y;
  if (curve.waveAmp) {
    const l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
    const wa = Math.sin(curve.wavePhase + clamp(t - .015, 0, 1) * curve.waveFreq) * curve.waveAmp * Math.sin(clamp(t - .015, 0, 1) * Math.PI);
    const wb = Math.sin(curve.wavePhase + clamp(t + .015, 0, 1) * curve.waveFreq) * curve.waveAmp * Math.sin(clamp(t + .015, 0, 1) * Math.PI);
    dx += nx * (wb - wa); dy += ny * (wb - wa);
  }
  return { x: dx, y: dy };
}
function wswArcEvents(U, curve, count, radius, weight, tag) {
  for (let i = 0; i < count; i++) {
    const u = (i + .34) / count, p = wswCurvePoint(curve, u);
    wultAddCircle(U, curve.t0 + u * curve.dur, p.x, p.y, radius, weight, tag);
  }
}
function wswTrailCubes(l, x, y, phi, count, size, c0, c1, alpha, mat, spread, phase) {
  const tx = -Math.cos(phi), ty = -Math.sin(phi), nx = -Math.sin(phi), ny = Math.cos(phi);
  for (let i = 0; i < count; i++) {
    const k = i / Math.max(1, count - 1), off = (i + 1) * size * (.52 + k * .45);
    const sway = Math.sin(FX.t * 5 + phase + i * .9) * spread * (1 - k);
    wcube(l, x + tx * off + nx * sway, y + ty * off + ny * sway * .35 + k * size * .08,
      size * (1 - k * .55), mixColor(c0, c1, k), alpha * (1 - k * .82), mat, 'add', phase + i * .35);
  }
}
function wswRingBurst(l, x, y, r, count, size, colors, alpha, phase, mat, squash) {
  for (let i = 0; i < count; i++) {
    const a = phase + i * TAU / count, col = colors[i % colors.length];
    wcube(l, x + Math.cos(a) * r, y + Math.sin(a) * r * squash, size * (.84 + .18 * Math.sin(i + FX.t * 5)), col, alpha, mat, 'add', a);
  }
}
function wswDragonSquad(U, i) {
  const T = U.T, sc = U.sc, tierK = clamp((U.vk - WEAPON_ULT.vk[0]) / Math.max(.01, WEAPON_ULT.vk[WEAPON_ULT.vk.length - 1] - WEAPON_ULT.vk[0]), 0, 1);
  let s0 = Math.floor(wultRand(11 + i, 2) * 4), s1 = (s0 + 1 + Math.floor(wultRand(17 + i, 3) * 3)) % 4;
  if (s1 === s0) s1 = (s1 + 1) % 4;
  const corner = T >= 3 && i % 5 === 0;
  const k0 = corner ? (i % 2 ? .08 : .92) : .12 + .76 * wultRand(19 + i, 4);
  const k1 = corner ? (i % 3 ? .88 : .12) : .12 + .76 * wultRand(23 + i, 5);
  const p0 = wswEdgePoint(s0, k0, 180 * sc), p3 = wswEdgePoint(s1, k1, 200 * sc);
  const focus = { x: wswLerp(W * .22, W * .78, wultRand(29 + i, 6)), y: wswLerp(H * .22, H * .72, wultRand(31 + i, 7)) };
  const a0 = Math.atan2(focus.y - p0.y, focus.x - p0.x) + wswLerp(-1.15, 1.15, wultRand(37 + i, 8));
  const a1 = Math.atan2(focus.y - p3.y, focus.x - p3.x) + wswLerp(-1.05, 1.05, wultRand(41 + i, 9));
  const p1 = { x: p0.x + Math.cos(a0) * wswLerp(190, 360, wultRand(43 + i, 10)) * sc, y: p0.y + Math.sin(a0) * wswLerp(190, 360, wultRand(47 + i, 11)) * sc };
  const p2 = { x: p3.x - Math.cos(a1) * wswLerp(220, 400, wultRand(53 + i, 12)) * sc, y: p3.y - Math.sin(a1) * wswLerp(220, 400, wultRand(59 + i, 13)) * sc };
  const form = T >= 4 && i % 3 === 0 ? 2 : (i % 2 ? 1 : 0);
  const members = clamp(wultN(U, 18, 8) + Math.floor(wultRand(61 + i, 14) * 3) + (form === 2 ? 1 : 0) + (T >= 7 ? 1 : 0), 8, 20);
  return {
    i, p0, p1, p2, p3,
    t0: .4 + i * (T >= 7 ? .145 : T >= 5 ? .16 : .185),
    dur: 1.84 + wultRand(67 + i, 15) * .3 - tierK * .14,
    waveAmp: T >= 4 ? (form === 2 ? 34 : 18) * sc * (.55 + tierK * .75) * (1 + wultRand(71 + i, 16) * .42) : 0,
    waveFreq: T >= 4 ? (form === 2 ? TAU * 3.1 : TAU * 1.7) : 0,
    wavePhase: wultRand(73 + i, 17) * TAU,
    form, members, spacing: wswLerp(20, 42, tierK) * sc, follow: (.02 + members * .00035) * (form === 0 ? 1.04 : .92),
    giantLead: T >= 8 && i % 4 === 0, scale: wswLerp(9.4, 18.4, tierK) * sc, evR: wswLerp(48, 100, tierK) * sc, diveU: .53 + wultRand(79 + i, 18) * .18
  };
}
function wswDragonMember(sq, idx, u) {
  const p = wswCurvePoint(sq, u), d = wswCurveDir(sq, u), dl = Math.hypot(d.x, d.y) || 1;
  const tx = d.x / dl, ty = d.y / dl, nx = -ty, ny = tx, c = idx - (sq.members - 1) * .5;
  let spread = c * sq.spacing, along = -Math.abs(c) * sq.spacing * (sq.form === 1 ? .42 : .18), bank = 0;
  if (sq.form === 1) {
    spread *= .8;
    along -= Math.abs(c) * sq.spacing * .22;
  } else if (sq.form === 2) {
    const wave = Math.sin(sq.wavePhase + u * 10 + idx * .65) * sq.spacing * .42;
    spread += wave; bank = wave * .018;
  }
  return { x: p.x + nx * spread + tx * along, y: p.y + ny * spread + ty * along, phi: Math.atan2(ty, tx), bank };
}
function wswMoonDraw(L, x, y, r, a, T) {
  for (let i = 0; i < 4; i++) {
    const rr = r * (1 - i * .17), n = 18 + i * 6;
    wswRingBurst(L.fx, x, y, rr, n, r * (.34 - i * .045), [i % 2 ? '#8c0f24' : '#d53c4b', '#ff7e78'], a * (.95 - i * .14), FX.t * (.25 + i * .18), 'fire', .9);
  }
  for (let i = 0; i < 16; i++) {
    const aa = i * TAU / 16 + .2 * Math.sin(i + FX.t * .5), rr = r * (.18 + .56 * wultRand(i, T + 9));
    wtile(L.ground, x + Math.cos(aa) * rr, y + Math.sin(aa) * rr * .88, r * (.18 + .1 * (i % 3)), i % 4 ? '#6d0c1f' : '#43030f', a * (.45 + .2 * (i % 2)), 'stone');
  }
  wcube(L.fx, x, y - r * .08, r * .9, '#ff6d66', a * .82, 'fire', 'add');
}
function wswBatOrbitCenter(U, t) {
  if (U.T < 3) return { x: U.swirl.x, y: U.swirl.y };
  const f = wultSmooth(clamp((t - .55) / .9, 0, 1));
  return { x: wswLerp(U.anchor.x, U.swirl.x, f), y: wswLerp(U.anchor.y - 48 * U.sc, U.swirl.y, f) };
}
function wswBatOrbitPos(U, b, t) {
  const c = wswBatOrbitCenter(U, t), tighten = wultSmooth(clamp((t - .7) / Math.max(2.4, U.dur - 1.6), 0, 1));
  const baseR = wswLerp(300, 146, tighten) * U.sc, rr = baseR * (.4 + b.rk * .74);
  const a = b.a0 + b.dir * t * (1.48 + tighten * 2.2 + b.rk * .52);
  return { x: c.x + Math.cos(a) * rr, y: c.y + Math.sin(a) * rr * .64 - 24 * U.sc - b.rk * 34 * U.sc, phi: a + b.dir * Math.PI * .5 };
}
function wswBlockColor(U, wave, extra) {
  if (U.T >= 6) return hslHex((wave * 46 + extra) % 360, 88, 62);
  return wave % 2 ? '#ff9b3d' : '#ffd86c';
}
function wswTierPick(T, vals) {
  return vals[Math.max(0, Math.min(vals.length - 1, T - 1))];
}
function wswVisualScale(T) {
  return T < 5 ? 1 : [.62, .68, .74, .8, .86][T - 5];
}
function wswHeroScale(T) {
  return T < 5 ? 1 : [.58, .64, .7, .76, .82][T - 5];
}
function wswDensityScale(T) {
  return T < 5 ? 1 : [.94, .86, .76, .68, .6][T - 5];
}
function wswPushPulse(U, sx, sy, o) {
  o = o || {};
  const countK = U.T >= 9 ? .45 : U.T >= 7 ? .6 : U.T >= 5 ? .8 : 1;
  const sizeK = U.T >= 9 ? .72 : U.T >= 7 ? .8 : U.T >= 5 ? .9 : 1;
  if (!U.pulses) U.pulses = [];
  U.pulses.push({
    sx, sy, t: U.t, life: o.life || .9, r: o.r || 160 * U.sc, count: Math.max(4, Math.round((o.count || 14) * countK)), size: (o.size || 16 * U.sc) * sizeK,
    c0: o.c0 || '#ffffff', c1: o.c1 || o.c0 || '#ffffff', c2: o.c2 || o.c1 || o.c0 || '#ffffff',
    mat: o.mat || 'spark', alpha: o.alpha === undefined ? .5 : o.alpha, squash: o.squash || .82, spin: o.spin || 0, tiles: Math.round((o.tiles || 0) * countK)
  });
  const cap = U.T >= 9 ? 24 : U.T >= 7 ? 32 : U.T >= 5 ? 48 : 96;
  if (U.pulses.length > cap) U.pulses.splice(0, U.pulses.length - cap);
}
function wswUpdateFx(U) {
  if (U.pulses) U.pulses = U.pulses.filter(p => U.t - p.t < p.life);
}
function wswDrawPulses(U, L, ox, oy, alphaK, densityK) {
  const list = U.pulses; if (!list || !list.length) return;
  const lod = wultLod(), kMul = alphaK === undefined ? 1 : alphaK, dMul = densityK === undefined ? 1 : densityK;
  for (let i = 0; i < list.length; i++) {
    const p = list[i], age = (U.t - p.t) / p.life;
    if (age < 0 || age > 1) continue;
    const k = 1 - age, x = ox + p.sx, y = oy + p.sy, rr = wswLerp(p.r * .18, p.r, wultEase(age));
    const rings = U.T >= 9 ? 1 : U.T >= 7 ? 2 : 3;
    for (let r = 0; r < rings; r++) {
      const rk = 1 - r * .18, rad = rr * (.42 + r * .24);
      wswRingBurst(L.fx, x, y, rad, Math.max(6, Math.round((p.count + r * 4) * dMul)), p.size * (1 - r * .08), [p.c0, p.c1, p.c2], p.alpha * k * rk * kMul, FX.t * ((r % 2 ? -1.4 : 1.2) + p.spin), p.mat, p.squash);
      const tiles = Math.round(p.tiles * dMul);
      if (tiles && r < 2) for (let j = 0; j < tiles; j++) {
        const a = j * TAU / tiles + r * .3;
        wtile(L.ground, x + Math.cos(a) * rad * .7, y + Math.sin(a) * rad * .52, p.size * (1.12 - r * .16), j % 2 ? p.c1 : p.c0, .16 * k * kMul / (1 + r), r === 0 ? 'metal' : 'stone');
      }
    }
    if (!lod) continue;
    const debrisN = Math.max(2, Math.round((U.T >= 9 ? 4 : U.T >= 7 ? 6 : 8) * dMul));
    for (let j = 0; j < debrisN; j++) {
      const a = j * TAU / debrisN + age * 3 + i, d = rr * (.16 + j * .05);
      wcube(L.fx, x + Math.cos(a) * d, y + Math.sin(a) * d * .72 - age * 16 * U.sc, p.size * (.42 - j * .02), j % 2 ? p.c1 : p.c2, p.alpha * (.36 - j * .025) * k * kMul, p.mat, 'add', a + age * 6);
    }
  }
}
function wswImpact(U, sx, sy, o) {
  o = o || {};
  const impactK = U.T >= 9 ? .72 : U.T >= 7 ? .78 : U.T >= 5 ? .86 : 1;
  const powerK = U.T >= 9 ? .74 : U.T >= 7 ? .82 : U.T >= 5 ? .9 : 1;
  const x = U.ox + sx, y = U.oy + sy;
  if (o.cross) fxSpawnCross(x, y, o.cross, o.crossSize || 24 * U.sc, o.crossLife || .16, true);
  wswPushPulse(U, sx, sy, o);
  wslam(x, y, (o.R || 160 * U.sc) * impactK, {
    colors: o.colors || ['#ffffff', '#ffe38a', '#ff9b3d'],
    mat: o.mat || 'spark',
    power: (o.power || 1.3) * powerK,
    crack: o.crack !== false,
    scorch: !!o.scorch,
    shake: o.shake === undefined ? 0 : o.shake,
    flash: o.flash,
    dust: o.dust === undefined ? U.T < 7 : o.dust
  });
  if (o.punch) wultPunch(o.punch, o.slowDur || 0, o.slowScale || .4);
}
function wswClimaxPunch(U) {
  const maxHits = U.T >= 7 ? 2 : 1;
  U.climaxPunches = (U.climaxPunches || 0) + 1;
  if (U.climaxPunches > maxHits) return;
  wultPunch(U.climaxPunches === 1 ? .008 : .006, U.climaxPunches === 1 ? .1 : .06, U.climaxPunches === 1 ? .35 : .45);
}
function wswCue(U, key, t, sfx0, sfx1) {
  if (U.t < t) return false;
  if (!U.cues) U.cues = {};
  if (U.cues[key]) return false;
  U.cues[key] = 1;
  if (sfx0) sound.play(sfx0);
  if (sfx1) sound.play(sfx1);
  return true;
}
function wswPulseSfx(U, key, gap, sfx) {
  if (!U.sfxAt) U.sfxAt = {};
  const last = U.sfxAt[key] === undefined ? -99 : U.sfxAt[key];
  if (U.t - last < gap) return false;
  U.sfxAt[key] = U.t;
  if (sfx) sound.play(sfx);
  return true;
}

WULT_ACTORS.dragon = {
  kind: 'dragon swarm',
  start(U) {
    const T = U.T, sc = U.sc, num = wultN(U, 31, 12) + (T >= 8 ? 1 : 0);
    U.center = { x: W * .5, y: H * .5 };
    U.bed = 'windBed';
    U.pulses = [];
    U.squads = [];
    for (let i = 0; i < num; i++) {
      const sq = wswDragonSquad(U, i); U.squads.push(sq);
      const n = clamp(wultN(U, 14, 8) + (T >= 6 ? 2 : 0) + (sq.giantLead ? 2 : 0), 8, 18);
      for (let j = 0; j < n; j++) {
        const u = (j + .3) / n, p = wswCurvePoint(sq, u), dive = Math.abs(u - sq.diveU) < .08;
        wultAddCircle(U, sq.t0 + u * sq.dur, p.x, p.y, sq.evR * (dive ? 1.22 : 1.02), dive ? .82 : .5, dive ? 'peck' : 'wing');
      }
      if (i % 2 === 0) {
        const p = wswCurvePoint(sq, sq.diveU);
        wultAddCircle(U, sq.t0 + sq.diveU * sq.dur, p.x, p.y, 0, 0, 'beat');
      }
    }
    if (T >= 3) {
      U.roosts = [];
      for (let i = 0; i < Math.min(4, U.squads.length); i++) U.roosts.push({ x: U.squads[i].p0.x, y: U.squads[i].p0.y, side: i });
    }
    if (T >= 5) {
      U.vortex = { t0: 5.2 + (T >= 8 ? .08 : 0), dur: 1.85 + (T >= 9 ? .32 : .12), arms: T >= 8 ? 5 : 4, layers: T >= 7 ? 4 : 3 };
      for (let a = 0; a < U.vortex.arms; a++) for (let i = 0; i < 12; i++) {
        const u = i / 11, rr = wswLerp(Math.hypot(W, H) * .5, 88 * sc, u), ang = a * TAU / U.vortex.arms + u * 5.6;
        wultAddCircle(U, U.vortex.t0 + u * U.vortex.dur, U.center.x + Math.cos(ang) * rr, U.center.y + Math.sin(ang) * rr * .78, (84 - u * 24) * sc, .36, 'vortex');
      }
      wultAddCircle(U, U.vortex.t0 + U.vortex.dur - .32, U.center.x, U.center.y, 0, 0, 'vortexBeat');
      wultAddCircle(U, U.vortex.t0 + U.vortex.dur, U.center.x, U.center.y, (T >= 9 ? 470 : T >= 7 ? 390 : 330) * sc, T >= 9 ? 2.08 : 1.72, T >= 9 ? 'royal' : 'boom');
      if (T >= 6) wultAddCircle(U, U.vortex.t0 + U.vortex.dur + .16, U.center.x, U.center.y, (T >= 9 ? 560 : 460) * sc, .5, 'aftershock');
    }
    if (T >= 9) {
      U.king = { t0: U.vortex.t0 + .08, dur: U.vortex.dur * .82, scale: 62 * sc };
      wultAddCircle(U, U.vortex.t0 + U.vortex.dur - .08, U.center.x, U.center.y, 0, 0, 'pillar');
    }
    U.dur = T >= 5 ? U.vortex.t0 + U.vortex.dur + (T >= 9 ? 1.18 : .96) : Math.max(6.2, U.squads[U.squads.length - 1].t0 + 2.2);
    U.rumble = 1.15;
    sound.play('wultCast');
    sound.play(T >= 5 ? 'whoosh' : 'flutter');
  },
  update(U) {
    wswUpdateFx(U);
    if (U.t > .45 && U.t < (U.vortex ? U.vortex.t0 - .3 : U.dur - 1.2)) wswPulseSfx(U, 'pass', U.T >= 7 ? .9 : 1.18, U.T >= 5 ? 'dragon' : 'flutter');
    if (U.vortex) {
      wswCue(U, 'vortex-cast', U.vortex.t0 - .18, U.T >= 7 ? 'windBig' : 'whoosh');
      wswCue(U, 'vortex-beat', U.vortex.t0 + U.vortex.dur - .33, U.T >= 7 ? 'thunderCrack' : 'dragon');
      wswCue(U, 'vortex-finale', U.vortex.t0 + U.vortex.dur, 'wultFinale', U.T >= 8 ? 'thunderBig' : 'boomHeavy');
      if (U.T >= 6) wswCue(U, 'vortex-after', U.vortex.t0 + U.vortex.dur + .16, U.T >= 8 ? 'impactHeavy' : 'boomHeavy');
    }
    const f = U.vortex ? clamp((U.t - U.vortex.t0) / Math.max(.1, U.vortex.dur), 0, 1) : 0;
    U.rumble = U.vortex ? 1.8 + f * 1.1 : 1.05 + Math.sin(U.t * 5) * .14;
  },
  onEvent(U, ev, kind) {
    if (kind !== 'circle') return;
    if (ev.tag === 'wing') {
      wswPushPulse(U, ev.x, ev.y, { r: 88 * U.sc, life: .46, count: U.T >= 7 ? 7 : 6, size: (U.T >= 7 ? 10 : 9) * U.sc, c0: '#9fe6ff', c1: '#d8fbff', c2: '#ffffff', mat: 'glass', alpha: U.T >= 7 ? .14 : .12, tiles: U.T >= 5 ? 2 : 1 });
      return;
    }
    if (ev.tag === 'peck') {
      wswPulseSfx(U, 'peck', .55, U.T >= 5 ? 'whoosh' : 'flutter');
      wswImpact(U, ev.x, ev.y, {
        R: Math.max(68 * U.sc, ev.r * .62), power: .9, colors: ['#8ce7ff', '#4fc3f7', '#ffffff'], mat: 'glass',
        count: U.T >= 7 ? 10 : 8, size: (U.T >= 7 ? 12 : 10) * U.sc, c0: '#9fe6ff', c1: '#d9fbff', c2: '#ffffff', alpha: .16, tiles: U.T >= 5 ? 3 : 2,
        cross: '#ffffff', crossSize: 14 * U.sc
      });
      return;
    }
    if (ev.tag === 'beat') {
      wswPulseSfx(U, 'beat', .62, U.T >= 7 ? 'flutter' : 'dragon');
      wswImpact(U, ev.x, ev.y, {
        R: 108 * U.sc, power: 1.24, colors: ['#a7f1ff', '#67d4ff', '#ffffff'], mat: 'glass',
        count: U.T >= 7 ? 12 : 10, size: (U.T >= 7 ? 13 : 11) * U.sc, c0: '#cfffff', c1: '#79dcff', c2: '#ffffff', alpha: .17, tiles: U.T >= 5 ? 4 : 2,
        cross: '#ffffff', crossSize: 18 * U.sc
      });
      return;
    }
    if (ev.tag === 'vortex' || ev.tag === 'pillar') {
      wswPushPulse(U, ev.x, ev.y, {
        r: ev.tag === 'pillar' ? 118 * U.sc : 102 * U.sc, life: .64, count: ev.tag === 'pillar' ? 14 : 10, size: (ev.tag === 'pillar' ? 16 : 12) * U.sc,
        c0: ev.tag === 'pillar' ? '#ffe89f' : '#d9fbff', c1: ev.tag === 'pillar' ? '#ffd85f' : '#67d4ff', c2: '#ffffff', mat: ev.tag === 'pillar' ? 'spark' : 'glass', alpha: .16, tiles: U.T >= 7 ? 4 : 2
      });
      return;
    }
    if (ev.tag === 'vortexBeat') {
      wswImpact(U, ev.x, ev.y, {
        R: 124 * U.sc, power: 1.52, colors: ['#bff7ff', '#7ddcff', '#ffffff'], mat: 'glass',
        count: 14, size: 14 * U.sc, c0: '#d5fbff', c1: '#7ddcff', c2: '#ffffff', alpha: .18, tiles: 5,
        cross: '#ffffff', crossSize: 20 * U.sc
      });
      return;
    }
    if (ev.tag === 'aftershock') {
      if (U.T >= 7) wswClimaxPunch(U);
      wswImpact(U, ev.x, ev.y, {
        R: ev.r * .62, power: 1.62, colors: ['#d5fbff', '#7ddcff', '#ffffff'], mat: 'glass',
        count: 16, size: 15 * U.sc, c0: '#dffcff', c1: '#7ddcff', c2: '#ffffff', alpha: .18, tiles: 6,
        flash: ['220,245,255', .12], cross: '#ffffff', crossSize: 22 * U.sc, shake: 4.2
      });
      return;
    }
    if (ev.tag === 'boom' || ev.tag === 'royal') wswClimaxPunch(U);
    wswImpact(U, ev.x, ev.y, {
      R: ev.tag === 'royal' ? ev.r * .64 : Math.max(156 * U.sc, ev.r * .58), power: ev.tag === 'royal' ? 2.05 : 1.72,
      colors: ev.tag === 'royal' ? ['#fff2a8', '#f7cf57', '#ffffff'] : ['#c7fbff', '#67d4ff', '#ffffff'],
      mat: ev.tag === 'royal' ? 'spark' : 'glass',
      count: ev.tag === 'royal' ? 18 : 16, size: ev.tag === 'royal' ? 18 * U.sc : 15 * U.sc,
      c0: ev.tag === 'royal' ? '#fff0af' : '#d9fbff', c1: ev.tag === 'royal' ? '#ffd45d' : '#67d4ff', c2: '#ffffff',
      alpha: .18, tiles: ev.tag === 'royal' ? 7 : 6, flash: [ev.tag === 'royal' ? '255,238,170' : '215,245,255', ev.tag === 'royal' ? .12 : .1],
      cross: '#ffffff', crossSize: ev.tag === 'royal' ? 24 * U.sc : 20 * U.sc, shake: ev.tag === 'royal' ? 5.2 : 4.6
    });
    if (ev.tag === 'royal') {
      if (!U.royalBoom) { U.royalBoom = 1; sound.play('thunderBig'); }
    } else sound.play('collapse');
  },
  draw(U, L) {
    const T = U.T, sc = U.sc, ox = U.ox, oy = U.oy, lod = wultLod(), t = U.t;
    const visualK = wswVisualScale(T), heroK = wswHeroScale(T), densityK = wswDensityScale(T);
    const lateFinale = !!(U.vortex && t > U.vortex.t0 + U.vortex.dur - .12);
    const tint = clamp(Math.min((t + .2) / 1, (U.dur - t) / 1.2), 0, 1);
    wultTint('#83d7ff', (.008 + .014 * tint) * (.4 + U.vk * .34));
    if (T >= 7) wultVignette('#2ca8d4', (.028 + .012 * (U.vk - 1)) * tint, 5);
    wswDrawPulses(U, L, ox, oy, T >= 7 ? .72 : .9, T >= 8 ? .34 : T >= 7 ? .44 : .62);
    if (U.roosts && t < 2.25) {
      const prep = clamp((t - .08) / 1.2, 0, 1), fade = 1 - clamp((t - 1.4) / .85, 0, 1);
      for (let i = 0; i < U.roosts.length; i++) {
        const p = U.roosts[i], rr = (28 + prep * 52) * sc;
        wswRingBurst(L.ground, ox + p.x, oy + p.y, rr, 8 + i * 2, (8 + i) * sc, ['#245970', '#8ce7ff', '#ffffff'], .09 * prep * fade, FX.t * (i % 2 ? -1.2 : 1.2), 'glass', .74);
      }
    }
    const skyN = lod ? (T >= 9 ? 4 : T >= 7 ? 10 : wultN(U, 26, 12)) : (T >= 7 ? 5 : wultN(U, 16, 8));
    if (!lateFinale && t > .45) for (let i = 0; i < skyN; i++) {
      const a = i * TAU / Math.max(1, skyN) + t * .55, rr = (84 + i * 12 + Math.sin(t * 2 + i) * 18) * sc;
      const x = ox + U.center.x + Math.cos(a) * rr, y = oy + U.center.y + Math.sin(a) * rr * .72 - 40 * sc - ((t * 90 + i * 21) % (160 * sc));
      wcube(L.fx, x, y, (lod ? 10 : 9) * sc, i % 3 ? '#9fe8ff' : '#ffffff', (.08 + .05 * Math.sin(i + FX.t * 2)) * (.5 + U.vk * .2), 'glass', 'add', a);
    }
    if (!lateFinale && T >= 7 && t > .75) {
      const sky = clamp((t - .75) / Math.max(1, U.dur - .75), 0, 1);
      for (let band = 0; band < (lod ? 4 : 3); band++) for (let i = 0; i < 10; i++) {
        const u = i / 9, x = ox + wswLerp(W * .08, W * .92, u), y = oy + H * (.2 + band * .115) + Math.sin(u * 7 + band * 1.4 + t * 2.1) * 20 * sc;
        wcube(L.fx, x, y, (14 + band * 2) * sc, band % 2 ? '#9fe8ff' : '#ffffff', (.08 + .04 * sky) * tint, 'glass', 'add', u * 7 + band);
      }
    }
    if (!lateFinale) for (let b = 0; b < 3; b++) {
      const rr = (150 + b * 50 + Math.sin(t * 2.2 + b) * 10) * sc;
      wswRingBurst(L.ground, ox + U.center.x, oy + U.center.y + 16 * sc, rr, 10 + b * 3, (12 - b) * sc, ['#3a9bc8', '#8ce7ff', '#ffffff'], .08 * tint * (.58 + U.vk * .16) / (1 + b * .4), FX.t * (b % 2 ? -1 : 1), 'glass', .76);
    }
    for (const sq of U.squads) {
      if (T >= 9 && sq.i % 2 && !sq.giantLead) continue;
      if (T === 7 && sq.i % 3 === 2 && !sq.giantLead) continue;
      if (T >= 9 && U.vortex && t > U.vortex.t0 - .12 && !sq.giantLead) continue;
      if (T >= 9 && U.vortex && t > U.vortex.t0 && !sq.giantLead && sq.i % 4) continue;
      if (T >= 9 && U.vortex && t > U.vortex.t0 + .4 && sq.giantLead && sq.i % 16 !== 0) continue;
      if (T >= 9 && U.vortex && t > U.vortex.t0 && sq.giantLead && sq.i % 12 !== 0) continue;
      if (lateFinale) continue;
      if (U.vortex && U.king && t > U.vortex.t0 + U.vortex.dur - .08 && !sq.giantLead) continue;
      if (t < sq.t0 - .12 || t > sq.t0 + sq.dur + .5) continue;
      const stride = lod ? (T >= 9 ? 5 : T >= 7 ? 3 : 1) : (T >= 7 ? 4 : 2), trailCount = lod > 1 ? Math.max(1, Math.round(wultN(U, T >= 7 ? 4 : 6, T >= 7 ? 3 : 4) * densityK)) : (T >= 7 ? 3 : 4);
      for (let m = 0; m < sq.members; m += stride) {
        const lead = m === 0, uu = (t - sq.t0) / sq.dur - m * sq.follow;
        if (uu <= 0 || uu >= 1.06) continue;
        const u = clamp(uu, 0, 1), P = wswDragonMember(sq, m, u), lift = Math.sin(u * Math.PI) * 18 * sc + Math.sin(FX.t * 5 + m + sq.i) * 4 * sc;
        const scale = sq.scale * visualK * (lead && sq.giantLead ? (T >= 9 ? 2.55 : 2.1) : 1) * (u > .75 ? 1 - (u - .75) * .12 : 1);
        const x = ox + P.x, y = oy + P.y - lift;
        if (lod && (lead || m % 2 === 0)) wswTrailCubes(L.fx, x, y, P.phi, trailCount + (lead && sq.giantLead ? 1 : 0), scale * .36, T >= 9 && lead && sq.giantLead ? '#ffd45c' : '#baf7ff', '#ffffff', lead ? .44 : .3, lead && T >= 9 ? 'spark' : 'glass', T >= 7 ? scale * .08 : scale * .06, sq.i * .7 + m);
        if (T >= 7 && lod > 1 && (lead || m % 3 === 0)) {
          const wx = -Math.sin(P.phi), wy = Math.cos(P.phi), wing = scale * .56;
          wcube(L.fx, x + wx * wing * .7, y + wy * wing * .4, wing * .38, T >= 9 && lead ? '#ffe89a' : '#9fe8ff', .18, 'glass', 'add', FX.t * 8 + m);
          wcube(L.fx, x - wx * wing * .7, y - wy * wing * .4, wing * .38, T >= 9 && lead ? '#ffe89a' : '#9fe8ff', .18, 'glass', 'add', -FX.t * 8 - m);
        }
        const frame = (Math.floor(FX.t * 18 + sq.i * 3 + m) % 3 + 3) % 3;
        voxDraw(L.fx, weaponVfxDragonEntry(P.phi + P.bank, frame), x, y, scale, '#ffffff', .98, false);
      }
    }
    if (U.vortex && t > U.vortex.t0 - .18) {
      const f = clamp((t - U.vortex.t0) / U.vortex.dur, 0, 1), cx = ox + U.center.x, cy = oy + U.center.y;
      const seal = clamp((t - (U.vortex.t0 - .35)) / .35, 0, 1);
      if (seal > 0) {
        for (let r = 0; r < 2; r++) {
          const rr = (64 + r * 28 + seal * 42) * sc;
          wswRingBurst(L.ground, cx, cy + 8 * sc, rr, 9 + r * 3, (11 - r) * sc, T >= 9 ? ['#ffd45d', '#fff6c9', '#8ce7ff'] : ['#4da8cb', '#8ce7ff', '#ffffff'], .1 * seal / (1 + r * .25), FX.t * (r % 2 ? -1.2 : 1.2), T >= 9 ? 'spark' : 'glass', .8);
        }
      }
      const vortexLayers = T >= 9 ? 1 : Math.max(2, U.vortex.layers - (T >= 8 ? 1 : 0)), armSteps = T >= 9 ? 2 : T >= 8 ? 3 : 6, armStride = T >= 9 ? 2 : 1;
      for (let layer = 0; layer < vortexLayers; layer++) for (let arm = 0; arm < U.vortex.arms; arm += armStride) for (let i = 0; i < armSteps; i++) {
        const q = clamp(f - i * .045 - layer * .025, 0, 1), rr = wswLerp(Math.hypot(W, H) * (.56 - layer * .085), 48 * sc + layer * 22 * sc, q);
        const ang = arm * TAU / U.vortex.arms + q * (5.2 + layer * .8) + i * .18;
        const x = cx + Math.cos(ang) * rr, y = cy + Math.sin(ang) * rr * .78 - Math.sin(q * Math.PI) * 10 * sc;
        const phi = ang + Math.PI * .5, scale = (12 + layer * 1.6 + T * .36) * sc * visualK * (1 - i * .03);
        if (lod) wswTrailCubes(L.fx, x, y, phi, 4, scale * .28, T >= 9 ? '#ffd862' : '#91eeff', '#ffffff', .22 - i * .02, T >= 9 ? 'spark' : 'glass', scale * .04, arm * 2 + layer + i);
        voxDraw(L.fx, weaponVfxDragonEntry(phi, (i + Math.floor(FX.t * 18)) % 3), x, y, scale, T >= 9 && layer === 0 ? '#ffeeb0' : '#ffffff', .96 - i * .05, false);
      }
      for (let j = 0; j < 1; j++) {
        const rr = wswLerp(56 * sc + j * 24 * sc, 150 * sc + j * 30 * sc, clamp((t - (U.vortex.t0 + U.vortex.dur)) / .74, 0, 1));
        if (t > U.vortex.t0 + U.vortex.dur - .08) wswRingBurst(L.fx, cx, cy, rr, 12 + j * 4, 12 + j * 3, T >= 9 ? ['#fff6c9', '#ffd45d', '#ffffff'] : ['#d5fbff', '#7ddcff', '#ffffff'], .18 - j * .03, FX.t * (j % 2 ? -1.6 : 1.6), T >= 9 ? 'spark' : 'glass', .82);
      }
    }
    if (U.king && t > U.king.t0 - .12 && t < U.king.t0 + U.king.dur + .45) {
      const k = clamp((t - U.king.t0) / U.king.dur, 0, 1), cx = ox + U.center.x, cy = oy + U.center.y;
      const ang = .9 + k * 4.1, rr = wswLerp(300 * sc, 56 * sc, wultBack(k)), x = cx + Math.cos(ang) * rr, y = cy + Math.sin(ang) * rr * .7 - 110 * sc * (1 - k);
      voxDraw(L.fx, weaponVfxDragonEntry(ang + Math.PI * .45, Math.floor(FX.t * 16) % 3), x, y, U.king.scale * heroK, '#ffe6a0', .98, false);
      wswTrailCubes(L.fx, x, y, ang + Math.PI * .45, 3, U.king.scale * heroK * .2, '#ffcf52', '#fff8d8', .22, 'spark', U.king.scale * heroK * .03, 12);
      const p = clamp((t - (U.vortex.t0 + U.vortex.dur - .18)) / .55, 0, 1);
      if (p > 0) {
        wpillar(L.fx, cx, cy + 290 * sc, 360 * sc * p, 42 * sc, '#ffd45a', .16, 'spark', 'add', { taper: .66, gradient: '#fff8d5', sway: 7 * sc, swaySpeed: 8, phase: FX.t });
        for (let i = 0; i < 6; i++) {
          const aa = i * TAU / 6 + FX.t * 1.2, ry = 220 * sc * (1 - p * .15);
          wcube(L.fx, cx + Math.cos(aa) * (72 + 34 * p) * sc, cy + Math.sin(aa) * ry * .18 - 98 * sc * p, 10 * sc * (1 - p * .28), i % 2 ? '#fff3bf' : '#ffd45a', .14 * (1 - p * .3), 'spark', 'add', aa);
        }
      }
    }
  },
};

WULT_ACTORS.bat = {
  kind: 'bat swarm',
  start(U) {
    const T = U.T, sc = U.sc;
    U.anchor = { x: U.px, y: U.py };
    U.moon = { x: W * .5, y: H * .16 };
    U.swirl = { x: W * .53, y: H * .26 };
    U.bed = 'windBed';
    U.pulses = [];
    U.visits = [1, 1, 2, 2, 3, 3, 3, 4, 4][T - 1];
    U.nBats = wultN(U, 160, 60);
    const list = [];
    for (let v = 0; v < U.visits; v++) {
      const shift = Math.floor(wultRand(101 + v + T, 2) * Math.max(1, U.on.length));
      for (let i = 0; i < U.on.length; i++) list.push(U.on[(i + shift) % U.on.length]);
    }
    const per = Math.max(1, Math.ceil(list.length / U.nBats));
    U.attackT = 1.32;
    U.hop = clamp(5.2 / per, .28, .42);
    U.bats = [];
    for (let i = 0; i < U.nBats; i++) U.bats.push({
      q: [], qi: 0, state: 'orbit', x: U.moon.x, y: U.moon.y - 40 * sc, a0: i * TAU / U.nBats, dir: i % 2 ? 1 : -1,
      rk: .1 + .9 * wultRand(113 + i, 4), next: U.attackT + (i % 12) * .022, flap: wultRand(127 + i, 5) * TAU, hitDone: false
    });
    for (let i = 0; i < list.length; i++) U.bats[i % U.nBats].q.push(list[i]);
    const beatN = wultN(U, 10, 5);
    for (let i = 0; i < beatN; i++) {
      const a = i * .84 + .2, rr = (120 + (i % 4) * 34) * sc;
      wultAddCircle(U, .82 + i * .55, U.swirl.x + Math.cos(a) * rr, U.swirl.y + Math.sin(a) * rr * .58, 0, 0, 'beat');
    }
    if (T >= 6) {
      U.shadowRuns = [];
      const n = T >= 9 ? 4 : T >= 7 ? 3 : 2;
      for (let i = 0; i < n; i++) {
        const side = i % 2 ? 1 : 0, p0 = wswEdgePoint(side, .18 + .23 * i, 220 * sc), p2 = wswEdgePoint(side ? 0 : 1, .76 - .18 * i, 220 * sc);
        const ctrl = { x: W * (.22 + .18 * i), y: H * (.14 + .12 * i) };
        const run = { t0: 3.0 + i * .82, dur: 1.24 + i * .06, p0, p1: ctrl, p2, scale: (T >= 9 ? 46 : 38) * sc, r: (T >= 9 ? 150 : 118) * sc };
        U.shadowRuns.push(run);
        for (let k = 0; k < 10; k++) {
          const u = (k + .4) / 10, p = wswQuad(run.p0, run.p1, run.p2, u);
          wultAddCircle(U, run.t0 + u * run.dur, p.x, p.y, run.r, T >= 9 ? .9 : .68, 'shadow');
        }
      }
    }
    if (T >= 9) {
      U.king = { t0: 5.45, dur: 1.56, p0: wswEdgePoint(1, .18, 240 * sc), p1: { x: W * .66, y: H * .04 }, p2: wswEdgePoint(0, .8, 240 * sc), scale: 74 * sc };
      for (let k = 0; k < 12; k++) {
        const u = (k + .35) / 12, p = wswQuad(U.king.p0, U.king.p1, U.king.p2, u);
        wultAddCircle(U, U.king.t0 + u * U.king.dur, p.x, p.y, 132 * sc, 1.12, 'royal');
      }
    }
    U.dur = Math.max(6.8, U.attackT + per * U.hop + 1.15 + (T >= 9 ? .48 : 0));
    U.rumble = 1.05;
    sound.play('wultCast');
    sound.play('flutter');
    if (T >= 5) sound.play('sonic');
  },
  update(U, dt) {
    const ox = U.ox, oy = U.oy;
    wswUpdateFx(U);
    wswCue(U, 'moon-rise', .42, U.T >= 5 ? 'whoosh' : 'flutter');
    wswCue(U, 'attack-wave', U.attackT - .08, U.T >= 7 ? 'windBig' : 'whoosh');
    for (let i = 0; i < U.bats.length; i++) {
      const b = U.bats[i];
      b.flap += dt * (18 + b.rk * 6);
      if (b.state === 'dive') {
        b.t += dt;
        if (!b.hitDone && b.t >= b.out) {
          b.hitDone = true;
          const e = b.target;
          if (e && !e.dead) {
            wultHit(U, e, 1, ox + b.hit.x, oy + b.hit.y);
            wswPulseSfx(U, 'dive-hit', U.T >= 7 ? .28 : .42, U.T >= 5 ? 'wetHit' : 'flutter');
            const showHitFx = i % (U.T >= 9 ? 4 : U.T >= 7 ? 3 : 2) === 0;
            if (showHitFx) wswImpact(U, b.hit.x, b.hit.y, {
              R: (U.T >= 5 ? 84 : 72) * U.sc, power: .72, colors: ['#230b1d', '#7b173b', '#ff7b8b'], mat: 'stone',
              life: .42, count: 6, size: 8 * U.sc, c0: '#2a0918', c1: '#8a234a', c2: '#ff9ab0', alpha: .12, tiles: U.T >= 4 ? 2 : 1,
              cross: '#ffe0f0', crossSize: 14 * U.sc, dust: false
            });
          }
        }
        if (b.t < b.out) {
          const u = wultEase(b.t / b.out), p = wswQuad(b.p0, b.p1, b.hit, u), d = wswQuad(b.p0, b.p1, b.hit, Math.min(1, u + .03));
          b.x = p.x; b.y = p.y; b.phi = Math.atan2(d.y - p.y, d.x - p.x);
        } else if (b.t < b.out + b.back) {
          const u = wultEase((b.t - b.out) / b.back), p = wswQuad(b.hit, b.p2, b.p3, u), d = wswQuad(b.hit, b.p2, b.p3, Math.min(1, u + .03));
          b.x = p.x; b.y = p.y; b.phi = Math.atan2(d.y - p.y, d.x - p.x);
        } else {
          b.state = 'orbit';
          b.next = U.t + .025 + (i % 5) * .008;
        }
        continue;
      }
      const P = wswBatOrbitPos(U, b, U.t);
      b.x += (P.x - b.x) * Math.min(1, dt * 8);
      b.y += (P.y - b.y) * Math.min(1, dt * 8);
      b.phi = P.phi;
      if (U.t < U.attackT || b.qi >= b.q.length || U.t < b.next) continue;
      let e = b.q[b.qi++];
      while (e && e.dead && b.qi < b.q.length) e = b.q[b.qi++];
      if (!e || e.dead) continue;
      const hit = { x: e.x - ox, y: e.y - oy - 8 * U.sc };
      const dx = hit.x - b.x, dy = hit.y - b.y, dist = Math.hypot(dx, dy) || 1, nx = -dy / dist, ny = dx / dist;
      const p3 = wswBatOrbitPos(U, b, U.t + U.hop * .82);
      b.state = 'dive';
      b.t = 0;
      b.out = U.hop * .46;
      b.back = U.hop * .54;
      b.hitDone = false;
      b.target = e;
      b.p0 = { x: b.x, y: b.y };
      b.p1 = { x: b.x + dx * .4 + nx * (28 + 34 * b.rk) * b.dir, y: b.y + dy * .25 - 34 * U.sc - 18 * b.rk * U.sc };
      b.hit = hit;
      b.p2 = { x: hit.x - dx * .24 + nx * (18 + 26 * b.rk) * -b.dir, y: hit.y - dy * .12 - 24 * U.sc };
      b.p3 = { x: p3.x, y: p3.y };
    }
    if (U.shadowRuns) for (let i = 0; i < U.shadowRuns.length; i++) wswCue(U, 'shadow-run-' + i, U.shadowRuns[i].t0, U.T >= 7 ? 'whoosh' : 'flutter');
    if (U.king) {
      wswCue(U, 'king-rise', U.king.t0 - .05, 'wultFinale', 'boomHeavy');
      if (wswCue(U, 'king-exit', U.king.t0 + U.king.dur - .02, 'impactHeavy')) wswClimaxPunch(U);
    }
    U.rumble = U.t > U.attackT ? (U.king && U.t >= U.king.t0 ? 2.4 : 1.6) + .18 * Math.sin(U.t * 7) : .95;
  },
  onEvent(U, ev, kind) {
    if (kind !== 'circle') return;
    if (ev.tag === 'beat') {
    wswPulseSfx(U, 'beat-ring', .7, U.T >= 7 ? 'sonicBig' : 'sonic');
    wswImpact(U, ev.x, ev.y, {
      R: 112 * U.sc, power: 1.42, colors: ['#230b1d', '#7b173b', '#ff7b8b'], mat: 'stone',
      life: .5, count: 8, size: 10 * U.sc, c0: '#2a0918', c1: '#8a234a', c2: '#ff9ab0', alpha: .16, tiles: 2,
      cross: '#ffd5e4', crossSize: 18 * U.sc
    });
    return;
    }
    if (ev.tag === 'shadow') {
    wswPulseSfx(U, 'shadow-hit', .64, U.T >= 7 ? 'whoosh' : 'flutter');
    wswImpact(U, ev.x, ev.y, {
      R: Math.max(104 * U.sc, ev.r * .64), power: 1.28, colors: ['#17060f', '#5a1c3d', '#b03e72'], mat: 'stone',
      life: .52, count: 9, size: 11 * U.sc, c0: '#210915', c1: '#6b1d46', c2: '#d06ba1', alpha: .16, tiles: 2,
      cross: '#6b1d46', crossSize: 18 * U.sc
    });
    return;
    }
    const royalLead = ev.tag === 'royal' && !U.royalPunch;
    if (royalLead) { U.royalPunch = 1; wswClimaxPunch(U); }
    wswImpact(U, ev.x, ev.y, {
    R: ev.tag === 'royal' ? Math.max(120 * U.sc, ev.r * .68) : Math.max(104 * U.sc, ev.r * .62),
    power: ev.tag === 'royal' ? 1.95 : 1.35, colors: ['#17060f', '#7b173b', '#ff7b8b'], mat: 'stone',
    life: ev.tag === 'royal' ? .64 : .5, count: ev.tag === 'royal' ? 12 : 9, size: ev.tag === 'royal' ? 14 * U.sc : 11 * U.sc,
    c0: '#1a0710', c1: '#8a234a', c2: '#ff9ab0', alpha: ev.tag === 'royal' ? .18 : .16, tiles: ev.tag === 'royal' ? 4 : 3,
    flash: royalLead ? ['160,40,60', .12] : undefined,
    cross: ev.tag === 'royal' ? '#ffffff' : '#ffd5e4', crossSize: ev.tag === 'royal' ? 22 * U.sc : 18 * U.sc, shake: royalLead ? 4.8 : 0
    });
    if (ev.tag === 'royal') wswPulseSfx(U, 'royal-hit', .32, 'wetBig');
    else sound.play('miniBoom');
  },
  draw(U, L) {
    const T = U.T, sc = U.sc, ox = U.ox, oy = U.oy, lod = wultLod(), t = U.t;
    const visualK = wswVisualScale(T), heroK = wswHeroScale(T);
    const dim = clamp(Math.min((t + .15) / 1.2, (U.dur - t) / 1), 0, 1);
    wultTint('#12050d', (T >= 8 ? .03 : T >= 5 ? .024 : .026) * dim);
    if (T >= 5) wultVignette('#26000a', (T >= 8 ? .08 : .05) * dim, 6);
    wswDrawPulses(U, L, ox, oy, .78, T >= 8 ? .42 : .52);
    if (T >= 3 && t < 1.7) {
      const orbit = clamp((t - .16) / .7, 0, 1), fade = 1 - clamp((t - 1.1) / .55, 0, 1);
      for (let r = 0; r < 2; r++) {
        const rr = (40 + r * 24 + orbit * 42) * sc;
        wswRingBurst(L.ground, ox + U.anchor.x, oy + U.anchor.y + 10 * sc, rr, 10 + r * 3, (10 - r) * sc, ['#2a0918', '#8a234a', '#ff7b8b'], .1 * orbit * fade / (1 + r * .25), FX.t * (r % 2 ? -1.1 : 1.1), 'stone', .68);
      }
    }
    if (T >= 8) {
    for (let i = 0; i < 12; i++) {
      const x = ox + W * ((i + .5) / 12), y = oy + H * (.06 + .075 * (i % 2));
      wtile(L.fx, x, y, 30 * sc, i % 3 ? '#18070d' : '#2a0812', .08 * dim, 'stone');
    }
    }
    const moonRise = wultBack(clamp((t - .08) / .95, 0, 1)), mx = ox + U.moon.x, my = oy + wswLerp(-180 * sc, U.moon.y, moonRise), mr = (88 + T * 10) * sc * (T >= 5 ? 1.18 * wswTierPick(T, [1, 1, 1, 1, .56, .6, .64, .68, .72]) : 1);
    wswMoonDraw(L, mx, my, mr, .72 * dim, T);
    if (T >= 5 && t > 1.05) {
      const flood = clamp((t - 1.05) / Math.max(1, U.dur - 1.05), 0, 1);
      for (let band = 0; band < (lod ? wultN(U, 6, 4) : wultN(U, 4, 3)); band++) for (let i = 0; i < 12; i++) {
        const u = i / 11, x = ox + wswLerp(W * .08, W * .92, u), y = oy + H * (.16 + band * .11) + Math.sin(u * 7 + band * 1.6 + t * 1.8) * 24 * sc;
        wcube(L.fx, x, y, (18 + band * 2) * sc, band % 2 ? '#ff6678' : '#9b2d59', (.1 + .04 * flood) * dim, band % 2 ? 'fire' : 'spark', 'add', u * 6 + band);
      }
      for (let band = 0; band < (lod ? 4 : 3); band++) {
        const ry = H * (.24 + band * .12), spin = t * (.7 + band * .12);
        wswRingBurst(L.fx, ox + U.swirl.x, oy + ry, (120 + band * 42) * sc, 12 + band * 4, (14 + band) * sc, ['#551430', '#b02d59', '#ff7b8b'], (.12 + .03 * flood) * dim / (1 + band * .25), spin, 'spark', .46);
      }
      for (let i = 0; i < 12; i++) {
        wtile(L.ground, ox + W * ((i + .5) / 12), oy + H * (.78 + (i % 2) * .05), 24 * sc, i % 2 ? '#6b1d46' : '#b02d59', (.12 + .03 * flood) * dim, 'stone');
        if (i < 10) wtile(L.ground, ox + W * ((i + .5) / 10), oy + H * (.58 + (i % 2) * .05), 20 * sc, i % 2 ? '#551430' : '#8a234a', (.09 + .03 * flood) * dim, 'stone');
      }
      if (flood > .55 && T >= 7) for (let i = 0; i < 10; i++) {
        const u = i / 9, x = ox + wswLerp(W * .08, W * .92, u), y = oy + H * (.68 + .08 * Math.sin(i * .8 + t * 1.3));
        wcube(L.fx, x, y, 16 * sc, i % 2 ? '#ff7b8b' : '#b02d59', (.08 + .04 * flood) * dim, i % 2 ? 'fire' : 'spark', 'add', i * .6 + t);
      }
    }
    for (let i = 0; i < (lod ? wultN(U, 12, 6) : wultN(U, 7, 4)); i++) {
    const a = i * TAU / Math.max(1, (lod ? 12 : 7)) + t * .42, rr = (92 + (i % 5) * 24) * sc;
    wcube(L.fx, ox + U.swirl.x + Math.cos(a) * rr, oy + U.swirl.y + Math.sin(a) * rr * .58 - ((t * 74 + i * 18) % (140 * sc)), 10 * sc, i % 3 ? '#4a1531' : '#8a234a', .1 * dim, 'stone', 'add', a);
    }
    const spiralF = clamp((t - .8) / .9, 0, 1), spiralR = wswLerp(240, 120, spiralF) * sc;
    for (let j = 0; j < 2; j++) {
    const rr = spiralR + j * 22 * sc, n = 10 + j * 4;
    wswRingBurst(L.fx, ox + U.swirl.x, oy + U.swirl.y, rr, n, 10 * sc, ['#2a0918', '#651a3f', '#91244e'], .16 * dim, FX.t * (j % 2 ? -1.1 : 1.3), 'stone', .62);
    }
    for (let i = 0; i < U.bats.length; i++) {
    const b = U.bats[i], stride = lod > 1 ? (T >= 9 ? 5 : T >= 7 ? 3 : 1) : (T >= 7 ? 4 : 2);
    if (i % stride) continue;
    const x = ox + b.x, y = oy + b.y, frame = (Math.floor(b.flap / TAU * 3) % 3 + 3) % 3;
    const scale = (9.6 + T * .48) * sc * visualK;
    if (b.state === 'dive' && lod) wswTrailCubes(L.fx, x, y, b.phi, 1, scale * .18, '#2f0b26', '#c85a9d', .14, 'stone', scale * .03, i * .3);
    voxDraw(L.fx, weaponVfxBatEntry(b.phi, frame), x, y, scale, '#ffffff', .98, false);
    if (T >= 8 && b.state === 'dive') {
      const sx = x - Math.cos(b.phi) * scale * 1.5, sy = y - Math.sin(b.phi) * scale * .95;
      voxDraw(L.fx, weaponVfxBatEntry(b.phi, frame), sx, sy, scale * .72, '#874e95', .16, false);
      if (lod > 1 && T >= 9 && i % 8 === 0) voxDraw(L.fx, weaponVfxBatEntry(b.phi, frame), sx - Math.cos(b.phi) * scale * .9, sy - Math.sin(b.phi) * scale * .58, scale * .56, '#4a1531', .12, false);
    }
    }
    if (U.shadowRuns) for (let i = 0; i < U.shadowRuns.length; i++) {
      const run = U.shadowRuns[i], u = (t - run.t0) / run.dur;
      if (u <= 0 || u >= 1.05) continue;
      const p = wswQuad(run.p0, run.p1, run.p2, clamp(u, 0, 1)), d = wswQuad(run.p0, run.p1, run.p2, clamp(u + .03, 0, 1));
      const phi = Math.atan2(d.y - p.y, d.x - p.x), x = ox + p.x, y = oy + p.y;
      voxDraw(L.fx, weaponVfxBatEntry(phi, Math.floor(FX.t * 10) % 3), x, y, run.scale, '#381024', .38, false);
      wswTrailCubes(L.fx, x, y, phi, 2, run.scale * .16, '#220814', '#741d48', .14, 'stone', run.scale * .03, i * 2);
    }
    if (U.king && t > U.king.t0 - .1 && t < U.king.t0 + U.king.dur + .4) {
      const u = clamp((t - U.king.t0) / U.king.dur, 0, 1), p = wswQuad(U.king.p0, U.king.p1, U.king.p2, u), d = wswQuad(U.king.p0, U.king.p1, U.king.p2, clamp(u + .02, 0, 1));
      const phi = Math.atan2(d.y - p.y, d.x - p.x), x = ox + p.x, y = oy + p.y;
      voxDraw(L.fx, weaponVfxBatEntry(phi, Math.floor(FX.t * 8) % 3), x, y, U.king.scale * heroK, '#ffffff', .96, false);
      for (let r = 0; r < 2; r++) wswRingBurst(L.fx, x, y + 18 * sc, 48 * sc + r * 24 * sc + u * 56 * sc, 8 + r * 3, 8 + r * 2, ['#2a0918', '#8a234a', '#ff7e86'], .14 - r * .03, FX.t * 1.8 * (r % 2 ? -1 : 1), 'stone', .56);
      for (let i = 0; i < 6; i++) {
        const aa = i * TAU / 6 + FX.t * 1.1, rx = 110 * sc, drop = (U.t * 84 + i * 22) % (132 * sc);
        wcube(L.fx, x + Math.cos(aa) * rx * .45, y + 22 * sc + drop, 10 * sc, i % 2 ? '#8a1636' : '#ff6a7c', .1, 'fire', 'add', aa);
      }
      wswTrailCubes(L.fx, x, y, phi, 4, U.king.scale * heroK * .16, '#2b0818', '#b62f58', .18, 'stone', U.king.scale * heroK * .03, 21);
    }
  },
};

WULT_ACTORS.block = {
  kind: 'block impact',
  start(U) {
    const T = U.T, sc = U.sc;
    U.origin = { x: U.px, y: U.py };
    U.bed = 'fireBed';
    U.pulses = [];
    U.waves = [3, 4, 4, 5, 5, 5, 6, 6, 7][T - 1];
    U.gap = [.72, .66, .62, .58, .56, .53, .5, .48, .46][T - 1];
    U.travel = [3.15, 3.1, 3.0, 2.95, 2.9, 2.85, 2.75, 2.7, 2.6][T - 1];
    U.hitSize = wswLerp(24, 70, clamp((U.vk - WEAPON_ULT.vk[0]) / Math.max(.01, WEAPON_ULT.vk[WEAPON_ULT.vk.length - 1] - WEAPON_ULT.vk[0]), 0, 1)) * sc;
    U.size = Math.min(70 * sc, wswLerp(30, 82, clamp((U.vk - WEAPON_ULT.vk[0]) / Math.max(.01, WEAPON_ULT.vk[WEAPON_ULT.vk.length - 1] - WEAPON_ULT.vk[0]), 0, 1)) * sc * wswVisualScale(T));
    U.M = wultN(U, 48, 18);
    U.rmax = Math.hypot(Math.max(U.origin.x, W - U.origin.x), Math.max(U.origin.y, H - U.origin.y)) + 90 * sc;
    U.v = U.rmax / U.travel;
    U.impacts = [];
    for (let i = 0; i < U.waves; i++) {
      const t0 = .55 + i * U.gap, spin = T >= 4 ? (i % 2 ? 1 : -1) * (.55 + T * .08) : 0;
      const ev = wultAddRing(U, t0, U.origin.x, U.origin.y, U.v, U.rmax, U.M, U.hitSize, 1, i * .36, spin, 'wave');
      ev.i = i;
      if (T >= 2) {
        const e2 = wultAddRing(U, t0 + .1, U.origin.x, U.origin.y, U.v * .96, U.rmax, Math.round(U.M * .76), U.hitSize * .84, .82, i * .36 + Math.PI / U.M, -spin * (T >= 7 ? 1 : .35), 'wave2');
        e2.i = i + .5;
      }
      wultAddCircle(U, t0 - .03, U.origin.x, U.origin.y, 54 * sc, 0, 'pulse');
      {
        const a = i * 1.17 + .35, rr = U.rmax * (.28 + .08 * (i % 3));
        wultAddCircle(U, t0 + Math.min(1.08, U.travel * .4), U.origin.x + Math.cos(a) * rr, U.origin.y + Math.sin(a) * rr * .9, 0, 0, 'thump');
        wultAddCircle(U, t0 + Math.min(1.9, U.travel * .73), U.origin.x + Math.cos(a + Math.PI * .78) * rr * .88, U.origin.y + Math.sin(a + Math.PI * .78) * rr * .78, 0, 0, 'thump');
      }
    }
    if (T >= 8) {
      U.meteors = [];
      const n = T >= 9 ? 10 : 7;
      for (let i = 0; i < n; i++) {
        const hitT = 2.2 + i * .38, x = W * (.1 + .8 * wultRand(201 + i, 1)), y = H * (.18 + .68 * wultRand(209 + i, 2));
        U.meteors.push({ t: hitT, x, y, size: (T >= 9 ? 46 : 40) * sc, col: wswBlockColor(U, i, i * 31) });
        wultAddCircle(U, hitT, x, y, 110 * sc, .95, 'meteor');
      }
    }
    if (T >= 9) {
      U.giants = [];
      const t0 = .55 + (U.waves - 1) * U.gap + U.travel + .25;
      const spots = [[.24, .28], [.76, .28], [.24, .74], [.76, .74]];
      for (let i = 0; i < 4; i++) {
        const x = W * spots[i][0], y = H * spots[i][1];
        U.giants.push({ t: t0 + i * .09, x, y, size: 108 * sc, hue: i * 88 });
        const gev = wultAddCircle(U, t0 + i * .09, x, y, 240 * sc, 1.6, 'giant');
        gev.i = i;
      }
      wultAddCircle(U, t0 + .45, U.origin.x, U.origin.y, Math.hypot(W, H) * .65, .72, 'finale');
      U.dur = t0 + 1.55;
    } else U.dur = .55 + (U.waves - 1) * U.gap + U.travel + 1.1;
    U.rumble = .95;
    sound.play('wultCast');
    sound.play(T >= 5 ? 'impactHeavy' : 'impact');
    sound.play(T >= 7 ? 'crackle' : 'rumble');
  },
  update(U) {
    wswUpdateFx(U);
    let k = .9;
    for (let i = 0; i < U.rings.length; i++) if (Math.abs(U.t - U.rings[i].t0) < .08) { k = 2.2; break; }
    for (let i = 0; i < U.rings.length; i++) wswCue(U, 'ring-launch-' + i, U.rings[i].t0 - .06, U.T >= 5 ? 'crackle' : 'click');
    if (U.meteors) for (let i = 0; i < U.meteors.length; i++) wswCue(U, 'meteor-drop-' + i, U.meteors[i].t - .2, U.T >= 9 ? 'boomHeavy' : 'miniBoom');
    if (U.giants && U.giants.length) wswCue(U, 'giant-wave', U.giants[0].t - .08, 'thunderCrack');
    U.rumble = k;
  },
  cover(U) {
    if (U.T === 4) return 2.35;
    if (U.T === 5 || U.T === 6) return 1.98;
    return 0;
  },
  onEvent(U, ev, kind, enemy) {
    if (kind === 'ringHit') {
      const col = wswBlockColor(U, Math.floor(ev.i || 0), ((ev.i || 0) * 46 + U.t * 90) % 360);
      fxSpawnCross(enemy.x, enemy.y, col, 12 + U.sc * 4, .12, true);
      if (wultRand(enemy.x * .01 + ev.i, enemy.y * .02) < .34) wdebris(enemy.x, enemy.y, 4, {
        colors: [col, '#ffffff', U.T >= 6 ? '#ff8a3a' : '#ffd86c'], mat: U.T >= 6 ? 'spark' : 'metal',
        sizeMin: 4, sizeMax: 9, speedMin: 70, speedMax: 170, vzMin: 70, vzMax: 180, life: .4, bounce: .3, bounces: 1, scatter: 8
      });
      return;
    }
    if (kind !== 'circle') return;
    if (ev.tag === 'pulse') {
      wswPulseSfx(U, 'pulse', .38, U.T >= 5 ? 'impact' : 'click');
      wswImpact(U, ev.x, ev.y, {
        R: 108 * U.sc, power: 1.36, colors: ['#ffe18a', '#ff983b', '#ffffff'], mat: U.T >= 6 ? 'spark' : 'metal',
        count: 10, size: 12 * U.sc, c0: '#fff3c4', c1: '#ffd56a', c2: '#ff9b3d', alpha: .16, tiles: 4,
        cross: '#fff4bf', crossSize: 18 * U.sc
      });
      return;
    }
    if (ev.tag === 'thump') {
      wswPulseSfx(U, 'thump', .52, U.T >= 6 ? 'impactHeavy' : 'impact');
      wswImpact(U, ev.x, ev.y, {
        R: 118 * U.sc, power: 1.48, colors: ['#ffe18a', '#ff983b', '#ffffff'], mat: U.T >= 6 ? 'spark' : 'metal',
        count: 12, size: 13 * U.sc, c0: '#fff3c4', c1: '#ffd56a', c2: '#ff9b3d', alpha: .16, tiles: 5,
        cross: '#fff4bf', crossSize: 20 * U.sc
      });
      return;
    }
    if (ev.tag === 'meteor') {
      wswImpact(U, ev.x, ev.y, {
        R: Math.max(118 * U.sc, ev.r * .62), power: 1.56, colors: ['#ffe18a', '#ff983b', '#ffffff'], mat: U.T >= 6 ? 'spark' : 'metal',
        count: 12, size: 14 * U.sc, c0: '#fff3c4', c1: '#ffd56a', c2: '#ff9b3d', alpha: .16, tiles: 5,
        cross: '#ffffff', crossSize: 20 * U.sc
      });
      sound.play(U.T >= 9 ? 'boomHeavy' : 'miniBoom');
      return;
    }
    if (ev.tag === 'finale') {
      wswClimaxPunch(U);
      wswImpact(U, ev.x, ev.y, {
        R: ev.r * .62, power: 1.74, colors: ['#ffd86c', '#ff9b3d', '#ffffff'], mat: 'spark',
        count: 14, size: 16 * U.sc, c0: '#fff3c4', c1: '#ffd56a', c2: '#ffffff', alpha: .18, tiles: 6,
        flash: ['255,240,170', .12], cross: '#ffffff', crossSize: 24 * U.sc, shake: 5.2
      });
      sound.play('wultFinale');
      sound.play('boomHuge');
      sound.play('impactHeavy');
      return;
    }
    const pal = ev.tag === 'giant'
      ? ['#ff5ea0', '#6bd4ff', '#ffe568', '#8cff86', '#ffffff']
      : ['#ffd86c', '#ff9b3d', '#ffffff'];
    if (ev.tag === 'giant' && ev.i === 0) wswClimaxPunch(U);
    wswImpact(U, ev.x, ev.y, {
      R: ev.tag === 'giant' ? Math.max(132 * U.sc, ev.r * .62) : Math.max(100 * U.sc, ev.r * .58), power: ev.tag === 'giant' ? 2 : 1.22, colors: pal,
      mat: ev.tag === 'giant' ? 'spark' : 'metal', count: ev.tag === 'giant' ? 16 : 10, size: ev.tag === 'giant' ? 18 * U.sc : 12 * U.sc,
      c0: ev.tag === 'giant' ? '#ffffff' : '#fff3c4', c1: ev.tag === 'giant' ? '#ffe568' : '#ffd56a', c2: ev.tag === 'giant' ? '#6bd4ff' : '#ff9b3d',
      alpha: ev.tag === 'giant' ? .18 : .14, tiles: ev.tag === 'giant' ? 6 : 4,
      flash: ev.tag === 'giant' && ev.i === 0 ? ['255,255,255', .1] : undefined, cross: '#ffffff', crossSize: ev.tag === 'giant' ? 24 * U.sc : 16 * U.sc, shake: ev.tag === 'giant' && ev.i === 0 ? 4.8 : 0
    });
    if (ev.tag === 'giant') wswPulseSfx(U, 'giant-hit', .18, 'boomHeavy');
    else sound.play('impact');
  },
  draw(U, L) {
    const T = U.T, sc = U.sc, ox = U.ox, oy = U.oy, lod = wultLod(), cx = ox + U.origin.x, cy = oy + U.origin.y;
    const glowK = clamp((U.t - 1.1) / Math.max(1, U.dur - 1.1), 0, 1);
    wultTint('#f0b14a', (.012 + .014 * glowK) * (.38 + U.vk * .24));
    if (T >= 5) wultVignette('#ff8a2d', (T >= 6 ? .035 : .02) + .015 * glowK, 5);
    wswDrawPulses(U, L, ox, oy, .74, T >= 8 ? .38 : .48);
    if (U.t < .85) {
      const prep = clamp(U.t / .55, 0, 1);
      for (let r = 0; r < (T >= 5 ? 3 : 2); r++) {
        const rr = (28 + r * 20 + prep * 56) * sc;
        wswRingBurst(L.ground, cx, cy + 10 * sc, rr, 8 + r * 3, (10 - r) * sc, ['#7e5732', '#ffd56a', '#fff2bc'], .1 * prep / (1 + r * .24), FX.t * (r % 2 ? -1.1 : 1.1), T >= 6 ? 'spark' : 'metal', .84);
      }
    }
    if (U.t > 1.2) {
      const after = clamp((U.t - 1.2) / Math.max(1, U.dur - 1.2), 0, 1);
      for (let b = 0; b < (T >= 5 ? 3 : 2); b++) {
        const rr = Math.min(U.rmax * .98, U.v * (U.t * (.58 + b * .08))) * (.82 + b * .08);
        wswRingBurst(L.ground, cx, cy + 12 * sc, rr, 10 + b * 4, (10 - b) * sc, ['#6a4725', '#ffb44a', '#fff2bc'], (.1 + .03 * after) / (1 + b * .28), FX.t * (b % 2 ? -1.2 : 1.2), T >= 6 ? 'spark' : 'metal', .84);
      }
      for (let i = 0; i < (lod ? wultN(U, 12, 6) : wultN(U, 7, 4)); i++) {
        const a = i * TAU / Math.max(1, (lod ? 12 : 7)) + U.t * .72, rr = U.rmax * (.24 + (i % 5) * .08);
        wtile(L.ground, cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * .76, (12 + (i % 3) * 3) * sc, i % 2 ? '#7e5732' : '#d99d42', .08 + .04 * after, i % 3 ? 'stone' : 'metal');
      }
      if (after > .45 && T >= 3) for (let i = 0; i < (lod ? wultN(U, 16, 8) : wultN(U, 10, 5)); i++) {
        const a = i * TAU / Math.max(1, (lod ? 16 : 10)) + U.t * (.85 + (i % 3) * .08), rr = U.rmax * (.28 + (i % 6) * .07);
        const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr * .78 - 26 * sc - ((U.t * 60 + i * 12) % (46 * sc));
        wcube(L.fx, x, y, (12 + (i % 3) * 4) * sc, i % 2 ? '#fff2bc' : wswBlockColor(U, i, i * 43), (.1 + .04 * after), T >= 6 ? 'spark' : 'metal', T >= 6 ? 'add' : 'normal', a + i);
      }
      if (after > .55 && T >= 7) for (let i = 0; i < (lod ? 12 : 8); i++) {
        const u = i / Math.max(1, (lod ? 12 : 8) - 1), x = ox + wswLerp(W * .1, W * .9, u), y = oy + ((U.t * 130 + i * 30) % (H * .74));
        wcube(L.fx, x, y, (18 + (i % 3) * 6) * sc, i % 2 ? '#fff2bc' : '#ff9b3d', .12 + .05 * after, T >= 6 ? 'spark' : 'metal', T >= 6 ? 'add' : 'normal', i + U.t);
      }
      if (after > .6 && T >= 5) for (let gy = 0; gy < 4; gy++) for (let gx = 0; gx < 6; gx++) {
        const x = ox + W * ((gx + .5) / 6), y = oy + H * (.18 + gy * .17) + Math.sin(gx + gy + U.t * 1.1) * 10 * sc;
        wtile(L.ground, x, y, (28 + ((gx + gy) % 3) * 6) * sc, (gx + gy) % 2 ? '#ffb44a' : '#7e5732', .12 + .05 * after, (gx + gy) % 3 ? 'stone' : 'metal');
        wcube(L.fx, x, y - 14 * sc, (18 + ((gx + gy) % 3) * 5) * sc, (gx + gy) % 2 ? '#fff2bc' : '#ff9b3d', .1 + .04 * after, T >= 6 ? 'spark' : 'metal', T >= 6 ? 'add' : 'normal', gx + gy + U.t);
      }
      if (after > .62 && T >= 8) for (let gy = 0; gy < 4; gy++) for (let gx = 0; gx < 7; gx++) {
        const x = ox + W * ((gx + .5) / 7), y = oy + H * (.12 + gy * .16) + Math.sin(gx * .8 + gy * .6 + U.t * 1.4) * 8 * sc;
        wcube(L.fx, x, y, (14 + ((gx + gy) % 3) * 4) * sc, (gx + gy) % 2 ? '#ffd86c' : '#fff2bc', .08 + .04 * after, T >= 6 ? 'spark' : 'metal', 'add', gx * .4 + gy);
      }
    }
    for (let i = 0; i < U.rings.length; i++) {
      const ev = U.rings[i], age = U.t - ev.t0;
      if (age < -.22 || age > U.travel + .25) continue;
      const pre = clamp((U.t - (ev.t0 - .2)) / .2, 0, 1);
      if (pre > 0 && age < .18) {
        const crackR = (24 + pre * 42) * sc;
        wswRingBurst(L.ground, cx, cy, crackR, 10, 10 * sc, ['#60422a', '#9c6630', '#ffd56a'], .16 * (1 - Math.max(0, age) / .18), FX.t * 2, 'stone', .84);
        for (let c = 0; c < 8; c++) {
          const a = c * TAU / 8 + ev.i * .2;
          wtile(L.ground, cx + Math.cos(a) * crackR * .52, cy + Math.sin(a) * crackR * .38, 16 * sc, c % 2 ? '#5f432c' : '#b67b3a', .16, 'stone');
        }
      }
      if (age < 0 || ev.r > ev.maxR + U.size * 1.2) continue;
      const M = ev.M, stride = lod > 1 ? (T >= 9 ? 5 : T >= 8 ? 4 : 1) : (T >= 7 ? 4 : 2);
      for (let k = 0; k < M; k += stride) {
        const a = ev.phase + ev.spin * age + k * TAU / M, col = wswBlockColor(U, Math.floor(ev.i || 0), Math.floor((k * 360 / M) + age * 90));
        const jumpPhase = (ev.r / (34 * sc + U.size * .24) + k * .14 + (ev.i || 0) * .33) % 1;
        const hop = Math.sin(jumpPhase * Math.PI) * (U.size * (T >= 5 ? 1.05 : .82));
        const heavy = T >= 5 && k % Math.max(6, Math.round(M / 5)) === 0;
        const rr = ev.r, gx = cx + Math.cos(a) * rr, gy = cy + Math.sin(a) * rr * .9;
        const s = U.size * (heavy ? 1.18 : 1) * (jumpPhase < .12 ? 1.05 : jumpPhase > .88 ? .96 : 1);
        for (let q = 1; q <= (T >= 7 ? 2 : T >= 2 ? 3 : 2); q++) {
          const rt = rr - q * U.size * .78; if (rt <= 0) continue;
          const tx = cx + Math.cos(a) * rt, ty = cy + Math.sin(a) * rt * .9;
          wtile(L.ground, tx, ty + s * .22, s * (.76 - q * .1), mixColor(col, '#5a3823', q * .24), .16 / q, q === 1 ? 'metal' : 'stone');
        }
        if (T >= 3 && lod) for (let q = 1; q <= 2; q++) wcube(L.fx, gx - Math.cos(a) * q * U.size * .42, gy - Math.sin(a) * q * U.size * .3 - hop * (.25 + q * .1), s * (.32 - q * .06), mixColor(col, '#ffffff', .15 * q), .14 / q, T >= 6 ? 'spark' : 'metal', T >= 6 ? 'add' : 'normal', age * 4 + k + q);
        if (heavy) {
          wtile(L.ground, gx, gy + s * .28, s * 1.05, mixColor(col, '#2c1c12', .45), .24, 'stone');
          wcube(L.fx, gx, gy - hop - s * .08, s * .38, '#ffffff', .14, T >= 6 ? 'spark' : 'metal', T >= 6 ? 'add' : 'normal');
        }
        wcube(L.fx, gx, gy - hop, s, col, .98, 'metal', undefined, age * 4 + k * .3);
      }
    }
    if (U.meteors) for (let i = 0; i < U.meteors.length; i++) {
      const m = U.meteors[i], age = U.t - m.t;
      if (age < -.62 || age > .7) continue;
      const col = U.T >= 6 ? hslHex((i * 43 + U.t * 90) % 360, 88, 62) : m.col;
      if (age < 0) {
        const f = 1 + age / .62, x = ox + m.x, y = oy + m.y - (1 - f) * H * .78;
        wchain(L.fx, x - 14 * sc, y - 120 * sc, x, y - 12 * sc, { size: 8 * sc, color: mixColor(col, '#ff7a2d', .35), core: '#ffffff', alpha: .16, mat: U.T >= 6 ? 'spark' : 'fire', blend: 'add', gap: 7 * sc, taper: .45 });
        wcube(L.fx, x, y, m.size, col, 1, 'metal', undefined, U.t * 6 + i);
      } else {
        const rr = (24 + age * 110) * sc;
        wswRingBurst(L.fx, ox + m.x, oy + m.y, rr, 8, 8 * sc, [col, '#ffffff', '#ffb76d'], .16 * (1 - age / .7), FX.t * 2, U.T >= 6 ? 'spark' : 'metal', .86);
      }
    }
    if (U.giants) for (let i = 0; i < U.giants.length; i++) {
      const g = U.giants[i], age = U.t - g.t;
      if (age < -.62 || age > .8) continue;
      const col = hslHex((g.hue + age * 140) % 360, 88, 64);
      if (age < 0) {
        const f = 1 + age / .62, x = ox + g.x, y = oy + g.y - (1 - f) * H * .9;
        for (let q = 0; q < 2; q++) wchain(L.fx, x, y - 180 * sc - q * 20 * sc, x, y - 36 * sc, { size: (12 - q * 3) * sc, color: hslHex((g.hue + q * 40) % 360, 88, 62), core: '#ffffff', alpha: .16 - q * .04, mat: 'spark', blend: 'add', gap: (10 + q * 3) * sc, taper: .4 });
        wcube(L.fx, x, y, g.size, col, .98, 'metal', undefined, age * 2 + i);
      } else {
        for (let r = 0; r < 2; r++) wswRingBurst(L.fx, ox + g.x, oy + g.y, (42 + r * 30 + age * 100) * sc, 10 + r * 4, (12 - r * 2) * sc, [hslHex((g.hue + r * 55) % 360, 88, 62), '#ffffff'], .16 - r * .04, FX.t * (r % 2 ? -1.6 : 1.6), 'spark', .82);
      }
    }
  },
};

wultText('dragon', {
  name: '蜻蜓过境',
  desc: '蜻蜓编队分波掠空、俯冲点杀，后段再向中心卷成风暴涡旋并爆开。',
  forms: ['掠空小群', '增援编队', '角隅长弧', '蛇行波阵', '涡旋收束', '冲击余波', '光翼长曳', '巨首领队', '金王朝宗'],
  evo: [
    'T1：少量蜻蜓小队沿弧线掠空俯冲，只留下克制的青白尾迹与短促余韵。',
    '★T2：相对上一形态，编队数量与同屏密度增加，回环与对穿更频繁。',
    '★T3：相对上一形态，新增角隅起飞印记与超长入场弧线，先看见来势再被穿屏。',
    '★T4：相对上一形态，编队开始明显蛇行摆尾，队形起伏与转向更夸张。',
    '★T5：相对上一形态，中心新增聚风法阵，后段会卷成多臂蜻涡后再爆开。',
    '★T6：相对上一形态，爆散后追加更密的方块余波，中心冲击更沉更亮。',
    '★T7：相对上一形态，天空再添一层青白光翼航道，拖尾、亮芯与持续层数同步抬高。',
    '★T8：相对上一形态，部分编队由大型蜻蜓领队，俯冲压迫感继续增强。',
    '★T9：相对上一形态，金色蜻蜓王压阵并引下收束光柱，风暴在归柱时迎来终幕爆发。'
  ]
});
wultText('bat', {
  name: '夜幕蝠潮',
  desc: '血月先压低天空、蝠群盘阵聚势，随后分波俯冲点名并以王蝠横扫收尾。',
  forms: ['血月初起', '密翅涌月', '环主蝠阵', '裂耳俯冲', '深夜赤月', '暗影掠空', '影分双扑', '遮天夜幕', '吸血王临'],
  evo: [
    'T1：一轮血月升起后放出稀疏蝠旋，蝙蝠逐只俯冲点名屏内蚊子。',
    '★T2：相对上一形态，蝠群数量显著增加，旋涡厚度与点杀节拍更密。',
    '★T3：相对上一形态，新增绕主角盘成的蝠阵印记，起手先聚再扑更有仪式感。',
    '★T4：相对上一形态，每次俯冲撞击都会荡开更清晰的局部声波方块环。',
    '★T5：相对上一形态，夜幕明显下压，血月与场景红潮一起加深，访问次数继续提升。',
    '★T6：相对上一形态，大型暗影蝙蝠开始沿弧线低空掠过，补上一层横扫压场。',
    '★T7：相对上一形态，俯冲会拖出影分身与更长尾迹，蝠潮节奏更凶更连贯。',
    '★T8：相对上一形态，夜幕进一步压低，蝠群会在上半屏织出更密的暗色航迹。',
    '★T9：相对上一形态，吸血王掠过全场，血滴方块雨与王蝠横扫把高潮推向终段。'
  ]
});
wultText('block', {
  name: '方块星环',
  desc: '重方块先在脚下蓄势聚环，再层层翻滚外扩，最终以坠星重击封住全场。',
  forms: ['起步单环', '双环并发', '碎块拖尾', '旋臂抛环', '重块砸带', '虹彩轮换', '双向星轨', '流星压场', '四极坠星'],
  evo: [
    'T1：脚下短暂蓄势后放出少量金黄重方块，单环翻滚外推并留下短余震。',
    '★T2：相对上一形态，每次发射改为更厚的双环并发，覆盖更整齐。',
    '★T3：相对上一形态，环后开始拖出碎块尾迹，推进层次从单圈提升为星轨。',
    '★T4：相对上一形态，圆环带上旋转相位，外扩时更像甩开的螺旋臂。',
    '★T5：相对上一形态，新增更沉的预备聚环与重型方块，落地凹陷感明显增强。',
    '★T6：相对上一形态，主环切换为虹彩轮换，暖白核心与彩边层次更鲜明。',
    '★T7：相对上一形态，双向对转星轨正式成形，推进节奏更密更硬。',
    '★T8：相对上一形态，环阵之间插入流星砸地，场面升级为空地联动的坠击秀。',
    '★T9：相对上一形态，终段四极坠星依次落下，并由中心彩虹冲击波完成封幕。'
  ]
});
