/* 角色图导出工具（纯 Node，不依赖浏览器）：
   用 node:vm 加载 js/ 下的游戏脚本（与 tools/sim.cjs 相同的加载顺序），直接调用游戏自己的
   enemyVoxBuild / playerVoxBoxes / bossVoxBodyBuild / bossVoxBuildCocoon 拿到体素模型，
   再用 blocks.js 的 voxRender 投影公式软件光栅化出 4 倍图（1 体素 = 4×游戏内画面像素，
   线宽与游戏内烘焙贴图按同一比例换算），翅膀按 draw_enemy / draw_boss 的装配公式画成矢量方块。
   合成后裁剪透明边、编码为 PNG，写到工作区根目录的 角色\ 下：
   - 主角 7 组动画（待机/行走/冲刺/受伤/升级/审判/死亡）逐帧导出：角色\玩家\<动作>\<动作>_NN.png
   - 16 种蚊子各 2 帧（腿摆动 + 翅膀扇动）：角色\<蚊子名>\<蚊子名>_NN.png
   - 虫卵、8 位蚊王（本体 + 茧）为单帧：角色\*.png
   只导出角色本体与翅膀；阴影、血条、光环等战斗特效不进入角色图。
   用法：node tools/export_chars.mjs */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import zlib from 'node:zlib';

const toolsDir = dirname(fileURLToPath(import.meta.url));
const root = join(toolsDir, '..');
const outRoot = join(dirname(root), '角色');
const PHI = Math.PI / 2;   /* 全部角色统一取「正面朝向镜头」，与游戏内的正面视角一致 */

/* ---------- 1. 用 vm 加载游戏脚本（顺序 = sim.cjs 的逻辑顺序 + 绘制脚本） ---------- */
function node(id) {
  return { textContent: '', innerHTML: '', offsetWidth: 10, disabled: true, dataset: {}, children: [],
    classList: { add() {}, remove() {}, toggle() {} }, style: { setProperty() {} },
    appendChild() {}, addEventListener() {}, setAttribute() {} };
}
/* PIXI.Graphics 指向 Raster 本身（类定义在下方，创建 vm 上下文后再补上引用）：
   blocks.js 的 voxTex 内部会 new 一个 Graphics 并跑一遍 voxRender 才能把模型装进缓存，
   这里让它记录操作即可，不需要真的渲染。 */
const context = vm.createContext({
  console: { log() {}, warn() {}, error() {} },
  performance: { now: () => 0 },
  window: { innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1, addEventListener() {}, matchMedia: () => ({ matches: false }) },
  document: { getElementById: node, createElement: () => node('new'), body: node('body') },
  localStorage: { getItem: () => null, setItem() {} },
  requestAnimationFrame() {},
  sound: { start() {}, stop() {}, play() {}, update() {}, hush() {} },
  initRenderer: () => new Promise(() => {}),
  PIXI: { Graphics: null, Rectangle: class { constructor(x, y, w, h) { this.x = x; this.y = y; this.width = w; this.height = h; } } },
});
const run = code => vm.runInContext(code, context);
const loadFiles = ['utils', 'config', 'state', 'input', 'effects', 'world', 'obstacles', 'environment',
  'weapons', 'weapon_ents', 'weapon_ult', 'weapon_ult_elec', 'weapon_ult_fire', 'weapon_ult_nature', 'weapon_ult_swarm',
  'player', 'enemies', 'waves', 'boss', 'stage', 'pickups',
  'blocks', 'draw_enemy', 'draw_boss', 'draw_player'];
for (const file of loadFiles) {
  vm.runInContext(readFileSync(join(root, 'js', file + '.js'), 'utf8'), context, { filename: file + '.js' });
}
/* state.js 里有全局 `let app = null`（渲染器就绪前为空），在 vm 里给它装上假渲染器，
   这样 blocks.js 的 voxTex 能借它把虫卵模型装进缓存。 */
run(`app = { renderer: { generateTexture: () => ({ destroy() {} }) } }`);

/* ---------- 2. 读取角色数据（游戏内公式的当前取值） ---------- */
const data = {
  enemies: run(`Object.keys(ENEMY_TYPES).map(k=>({id:k,name:ENEMY_TYPES[k].name,r:ENEMY_TYPES[k].r}))`),
  kings: run(`KINGS.map(k=>({id:k.id,name:k.name,r:k.r,body:k.body,glow:k.glow}))`),
  bossMeta: run(`bossVoxMeta`),
  enemyMul: run(`enemyVoxScaleMul`),
  wingStyles: run(`enemyVoxWingStyles`),
  vox: run(`({K:VOX.K,Z:VOX.Z})`),
  playerScale: run(`PLAYER_VOX_ART.scale`),
};

/* ---------- 3. 软件光栅化：把 voxRender 的方块多边形与线段画进 RGBA 缓冲 ---------- */
function toNum(c) {
  if (typeof c === 'number') return c;
  const s = String(c).replace('#', '');
  const v = parseInt(s.length === 3 ? s[0] + s[0] + s[1] + s[1] + s[2] + s[2] : s.slice(0, 6), 16);
  return Number.isFinite(v) ? v : 0xffffff;
}
class Raster {
  /* tx：模型原点（脚底中心）在导出图里的坐标；strokeScale：细线宽换算倍率 = 导出px / 游戏烘焙px；
     tint / tintA：整组操作的乘色与透明度（对应游戏里精灵的 tint / alpha） */
  constructor(o = {}) {
    this.ops = []; this.pts = null; this.mv = [0, 0]; this.segs = [];
    this.tx = o.tx || null; this.strokeScale = o.strokeScale || 1;
    this.tr = ((o.tint || 0xffffff) >> 16 & 255) / 255; this.tg = ((o.tint || 0xffffff) >> 8 & 255) / 255;
    this.tb = ((o.tint || 0xffffff) & 255) / 255; this.ta = o.tintA === undefined ? 1 : o.tintA;
  }
  poly(flat) {
    const pts = [];
    const dx = this.tx ? this.tx[0] : 0, dy = this.tx ? this.tx[1] : 0;
    if (typeof flat[0] === 'number') { for (let i = 0; i < flat.length; i += 2) pts.push([flat[i] + dx, flat[i + 1] + dy]); }
    else { for (const p of flat) pts.push([p[0] + dx, p[1] + dy]); }
    this.pts = pts; return this;
  }
  rect(x, y, w, h) { return this.poly([x, y, x + w, y, x + w, y + h, x, y + h]); }
  circle() { this.pts = null; return this; }
  ellipse() { this.pts = null; return this; }
  moveTo(x, y) { this.mv = [x + (this.tx ? this.tx[0] : 0), y + (this.tx ? this.tx[1] : 0)]; return this; }
  lineTo(x, y) {
    this.segs = [[this.mv[0], this.mv[1]], [x + (this.tx ? this.tx[0] : 0), y + (this.tx ? this.tx[1] : 0)]];
    return this;
  }
  fill(style) {
    if (!this.pts) return this;
    const a = (style.alpha === undefined ? 1 : style.alpha) * this.ta;
    if (a <= .01) { this.pts = null; return this; }
    const c = toNum(style.color === undefined ? 0xffffff : style.color);
    this.ops.push({ t: 'fill', pts: this.pts, pr: (c >> 16 & 255) * this.tr * a, pg: (c >> 8 & 255) * this.tg * a, pb: (c & 255) * this.tb * a, pa: a });
    this.pts = null; return this;
  }
  stroke(style) {
    let w = style.width === undefined ? 1 : style.width;
    const a = (style.alpha === undefined ? 1 : style.alpha) * this.ta;
    if (a <= .01) { this.pts = null; this.segs = []; return this; }
    if (w < 1) w *= this.strokeScale;   /* 游戏贴图里的绝对细线（如大面上的分格线）按烘焙分辨率换算 */
    const c = toNum(style.color === undefined ? 0xffffff : style.color);
    const op = (s, w2) => this.ops.push({ t: 'seg', s, w: w2, pr: (c >> 16 & 255) * this.tr * a, pg: (c >> 8 & 255) * this.tg * a, pb: (c & 255) * this.tb * a, pa: a });
    if (this.segs.length) { op(this.segs, w); this.segs = []; return this; }
    if (this.pts) {
      const p = this.pts;
      for (let i = 0; i < p.length; i++) op([p[i], p[(i + 1) % p.length]], w);
      this.pts = null;
    }
    return this;
  }
  destroy() {}
}
context.PIXI.Graphics = Raster;   /* voxTex 内部烘焙虫卵贴图时用，只记录操作不渲染 */

function opsBbox(ops) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const o of ops) {
    if (o.t === 'fill') { for (const p of o.pts) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); } }
    else { for (const p of o.s) { x0 = Math.min(x0, p[0] - o.w / 2 - 1); y0 = Math.min(y0, p[1] - o.w / 2 - 1); x1 = Math.max(x1, p[0] + o.w / 2 + 1); y1 = Math.max(y1, p[1] + o.w / 2 + 1); } }
  }
  return { x0, y0, x1, y1 };
}

function blend(B, o, pr, pg, pb, pa) {
  if (pa <= 0) return;
  const ia = 1 - pa;
  B[o] = pr + B[o] * ia; B[o + 1] = pg + B[o + 1] * ia; B[o + 2] = pb + B[o + 2] * ia; B[o + 3] = pa + B[o + 3] * ia;
}
function fillPoly(B, w, h, pts, ox, oy, pr, pg, pb, pa) {
  let y0 = Infinity, y1 = -Infinity;
  for (const p of pts) { const y = p[1] - oy; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const iy0 = Math.max(0, Math.ceil(y0 - .5)), iy1 = Math.min(h - 1, Math.floor(y1 - .5));
  for (let y = iy0; y <= iy1; y++) {
    const cy = y + .5; const xs = [];
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i, i++) {
      const ay = pts[i][1] - oy, by = pts[j][1] - oy;
      if ((ay <= cy) !== (by <= cy)) xs.push((pts[i][0] - ox) + (cy - ay) * ((pts[j][0] - ox) - (pts[i][0] - ox)) / (by - ay));
    }
    if (!xs.length) continue;
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const xa = Math.max(0, Math.ceil(xs[k] - .5)), xb = Math.min(w - 1, Math.floor(xs[k + 1] - .5));
      if (xa > xb) continue;
      let o = (y * w + xa) * 4;
      for (let x = xa; x <= xb; x++, o += 4) blend(B, o, pr, pg, pb, pa);
    }
  }
}
function drawSeg(B, w, h, p0, p1, rw, ox, oy, pr, pg, pb, pa) {
  const ax = p0[0] - ox, ay = p0[1] - oy, bx = p1[0] - ox, by = p1[1] - oy;
  const ex = bx - ax, ey = by - ay, len2 = ex * ex + ey * ey;
  let x0 = Math.max(0, Math.floor(Math.min(ax, bx) - rw - 1)), x1 = Math.min(w - 1, Math.ceil(Math.max(ax, bx) + rw + 1));
  let y0 = Math.max(0, Math.floor(Math.min(ay, by) - rw - 1)), y1 = Math.min(h - 1, Math.ceil(Math.max(ay, by) + rw + 1));
  for (let y = y0; y <= y1; y++) {
    let o = (y * w + x0) * 4;
    for (let x = x0; x <= x1; x++, o += 4) {
      const t = len2 < 1e-9 ? 0 : Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / len2));
      const dx = x - (ax + ex * t), dy = y - (ay + ey * t);
      const cov = Math.max(0, Math.min(1, rw + .5 - Math.hypot(dx, dy)));
      if (cov > 0) blend(B, o, pr * cov, pg * cov, pb * cov, pa * cov);
    }
  }
}
function rasterize(ops) {
  const b = opsBbox(ops);
  const ox = Math.floor(b.x0), oy = Math.floor(b.y0);
  const w = Math.ceil(b.x1) - ox, h = Math.ceil(b.y1) - oy;
  if (w <= 0 || h <= 0) throw new Error('空画面');
  const B = new Float32Array(w * h * 4);
  for (const o of ops) {
    if (o.t === 'fill') fillPoly(B, w, h, o.pts, ox, oy, o.pr, o.pg, o.pb, o.pa);
    else drawSeg(B, w, h, o.s[0], o.s[1], o.w / 2, ox, oy, o.pr, o.pg, o.pb, o.pa);
  }
  /* 裁剪掉全透明边 */
  let cx0 = w, cy0 = h, cx1 = -1, cy1 = -1;
  for (let y = 0; y < h; y++) {
    let o = y * w * 4;
    for (let x = 0; x < w; x++, o += 4) {
      if (B[o + 3] > 1 / 255) {
        if (x < cx0) cx0 = x; if (x > cx1) cx1 = x; if (y < cy0) cy0 = y; if (y > cy1) cy1 = y;
      }
    }
  }
  if (cx1 < cx0) throw new Error('画面全透明');
  const cw = cx1 - cx0 + 1, ch = cy1 - cy0 + 1;
  const out = new Uint8Array(cw * ch * 4);
  for (let y = 0; y < ch; y++) {
    let so = ((cy0 + y) * w + cx0) * 4, o = y * cw * 4;
    for (let x = 0; x < cw; x++, so += 4, o += 4) {
      const a = B[so + 3];
      out[o] = a > 0 ? Math.min(255, B[so] / a) : 0;
      out[o + 1] = a > 0 ? Math.min(255, B[so + 1] / a) : 0;
      out[o + 2] = a > 0 ? Math.min(255, B[so + 2] / a) : 0;
      out[o + 3] = Math.min(255, Math.round(a * 255));
    }
  }
  return { w: cw, h: ch, px: out };
}

/* ---------- 4. PNG 编码（RGBA8，无外部依赖） ---------- */
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function encodePng(img) {
  const { w, h, px } = img;
  const raw = Buffer.alloc(h * (w * 4 + 1));
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; Buffer.from(px.buffer, px.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1); }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
    return Buffer.concat([len, body, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 6 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/* ---------- 5. 角色装配（公式与 draw_enemy.js / draw_boss.js / draw_player.js 一致） ---------- */
function wingOps(tint, alpha, dx, dy, rot, sx, sy) {
  const cos = Math.cos(rot), sin = Math.sin(rot);
  const P = (x, y) => {
    const lx = x - 15, ly = y - 7.5, qx = lx * sx, qy = ly * sy;
    return [dx + qx * cos - qy * sin, dy + qx * sin + qy * cos];
  };
  const tr = (tint >> 16 & 255) / 255, tg = (tint >> 8 & 255) / 255, tb = (tint & 255) / 255;
  const ws = Math.sqrt((sx * sx + sy * sy) / 2);
  const ops = [];
  const fillRect = (x, y, w, h, c, a) => {
    ops.push({ t: 'fill', pts: [P(x, y), P(x + w, y), P(x + w, y + h), P(x, y + h)],
      pr: (c >> 16 & 255) * tr * a * alpha, pg: (c >> 8 & 255) * tg * a * alpha, pb: (c & 255) * tb * a * alpha, pa: a * alpha });
  };
  const strokeRect = (x, y, w, h, c, a, wd) => {
    const p = [P(x, y), P(x + w, y), P(x + w, y + h), P(x, y + h)];
    for (let i = 0; i < 4; i++) {
      ops.push({ t: 'seg', s: [p[i], p[(i + 1) % 4]], w: wd * ws,
        pr: (c >> 16 & 255) * tr * a * alpha, pg: (c >> 8 & 255) * tg * a * alpha, pb: (c & 255) * tb * a * alpha, pa: a * alpha });
    }
  };
  /* 与 blocks.js buildBlockTextures 里翅膀贴图的笔迹一致 */
  [[0, 6], [0, 5], [0, 3]].forEach(([a, b], j) => {
    for (let i = a; i < b; i++) {
      fillRect(i * 5, j * 5, 5, 5, 0xffffff, .85 - j * .09);
      strokeRect(i * 5, j * 5, 5, 5, 0x6b8fb2, .4, .8);
    }
  });
  fillRect(0, 0, 1.4, 14, 0x9dbcd6, .5);
  fillRect(0, 6, 18, 1.2, 0x9dbcd6, .34);
  fillRect(0, 11, 12, 1.2, 0x9dbcd6, .28);
  fillRect(0, 0, 30, 1.2, 0xffffff, .5);
  return ops;
}
function bossPt(x, y, u, lx, ly, lz) {   /* draw_boss.js 的 bossVoxPt，返回游戏单位 */
  const sp = Math.sin(PHI), cp = Math.cos(PHI), K = data.vox.K, Z = data.vox.Z;
  return { x: x - lx * sp * u + ly * cp * u, y: y + (lx * cp + ly * sp) * K * u - lz * Z * u };
}
function renderEnemy(type, frame) {
  const def = data.enemies.find(e => e.id === type);
  const mul = data.enemyMul[type] || 1;
  const r = def.r, scale = r / 10, u = 4.5 * scale * mul;
  const wing = data.wingStyles[type] || data.wingStyles.default;
  const px4 = 4 * u, base = PHI + Math.PI / 2, flap = (frame ? -1 : 1) * .22;
  const ops = [];
  for (const side of [-1, 1]) {
    const dx = 4 * (Math.cos(base) * side * r * .62 - Math.cos(PHI) * r * .14);
    const dy = 4 * (Math.sin(base) * side * r * .62 - Math.sin(PHI) * r * .14 - r * .16);
    const rot = base + side * (.44 + flap);
    const sx = 4 * wing.w * scale / 30, sy = 4 * wing.h * scale / 15;
    ops.push(...wingOps(toNum(wing.tint), wing.alpha, dx, dy, rot, sx, sy));
  }
  const boxes = run(`enemyVoxBuild(${JSON.stringify(type)},${frame})`);
  const raster = new Raster({ tx: [0, 4 * r * .58], strokeScale: px4 / 6, tint: 0xf4efe8 });
  context.__R = raster; context.__B = boxes;
  run(`voxRender(__R,__B,${PHI},${px4})`);
  ops.push(...raster.ops);
  return encodePng(rasterize(ops));
}
function renderEgg() {
  run(`enemyVoxEggTex()`);   /* 借游戏自己的烘焙把虫卵模型装进缓存 */
  const boxes = run(`voxCache.get('enemyVox_egg#boxes').boxes`);
  const r = 24, u = 2.05 * (r / 10), px4 = 4 * u;
  const raster = new Raster({ tx: [0, 4 * r * .62], strokeScale: px4 / 6, tint: 0xfff6fa, tintA: .96 });
  context.__R = raster; context.__B = boxes;
  run(`voxRender(__R,__B,0,${px4})`);
  return encodePng(rasterize(raster.ops));
}
function renderPlayer(kind, frame) {
  const boxes = run(`playerVoxBoxes(${JSON.stringify(kind)},${frame},0,false)`);
  const u = data.playerScale, px4 = 4 * u;
  const raster = new Raster({ tx: [0, 0], strokeScale: px4 / 6, tint: 0xffffff });
  context.__R = raster; context.__B = boxes;
  run(`voxRender(__R,__B,${PHI},${px4})`);
  return encodePng(rasterize(raster.ops));
}
function renderBoss(id, cocoon) {
  const k = data.kings.find(x => x.id === id);
  const meta = data.bossMeta[id] || data.bossMeta.crane;
  const r = k.r, u = meta.u * (r / 10);
  const ops = [];
  if (cocoon) {
    const uc = u * 1.02, px4 = 4 * uc;
    const boxes = run(`bossVoxBuildCocoon(${JSON.stringify({ id: k.id, body: k.body, glow: k.glow })})`);
    const raster = new Raster({ tx: [0, 4 * r * meta.lift], strokeScale: px4 / 8, tint: 0xffffff });
    context.__R = raster; context.__B = boxes;
    run(`voxRender(__R,__B,${PHI},${px4})`);
    ops.push(...raster.ops);
    return encodePng(rasterize(ops));
  }
  const footY = r * meta.lift, px4 = 4 * u;
  for (const side of [-1, 1]) {
    const root4 = bossPt(0, footY, u, side * 7, -1, 15);
    const rot = PHI + Math.PI / 2 + side * .4;
    const sx = 4 * (28 * (r / 10) * meta.wingW) / 30, sy = 4 * (11 * (r / 10) * meta.wingH) / 15;
    ops.push(...wingOps(toNum(meta.wingTint), meta.wingAlpha, root4.x * 4, root4.y * 4, rot, sx, sy));
  }
  const boxes = run(`bossVoxBodyBuild(${JSON.stringify({ id: k.id, body: k.body, glow: k.glow })})`);
  const raster = new Raster({ tx: [0, 4 * footY], strokeScale: px4 / 11, tint: 0xffffff });
  context.__R = raster; context.__B = boxes;
  run(`voxRender(__R,__B,${PHI},${px4})`);
  ops.push(...raster.ops);
  return encodePng(rasterize(ops));
}

/* ---------- 6. 清单：主角动作帧 / 蚊子 2 帧 / 虫卵 / 蚊王与茧 ---------- */
const items = [];
const playerKinds = [['idle', '待机', 3], ['walk', '行走', 4], ['dash', '冲刺', 1], ['hurt', '受伤', 3],
  ['levelup', '升级', 4], ['ult', '审判', 7], ['death', '死亡', 5]];
for (const [kind, name, count] of playerKinds) {
  for (let f = 0; f < count; f++) items.push({ rel: join('玩家', name, `${name}_${String(f + 1).padStart(2, '0')}.png`), make: () => renderPlayer(kind, f) });
}
for (const def of data.enemies) {
  for (let f = 0; f < 2; f++) items.push({ rel: join(def.name, `${def.name}_${String(f + 1).padStart(2, '0')}.png`), make: () => renderEnemy(def.id, f) });
}
items.push({ rel: '虫卵.png', make: () => renderEgg() });
for (const k of data.kings) {
  items.push({ rel: `${k.name}.png`, make: () => renderBoss(k.id, false) });
  items.push({ rel: `${k.name}_茧.png`, make: () => renderBoss(k.id, true) });
}

/* ---------- 7. 逐张渲染、编码、写盘 ---------- */
rmSync(outRoot, { recursive: true, force: true });   /* 重新生成，清掉旧版本残留 */
let done = 0;
const failed = [];
for (const item of items) {
  try {
    const file = join(outRoot, item.rel);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, item.make());
    done++;
  } catch (error) {
    failed.push(item.rel + '：' + error.message);
  }
  if ((done + failed.length) % 10 === 0 || done + failed.length === items.length) {
    console.log(`  进度 ${done + failed.length}/${items.length}`);
  }
}
console.log(`\n导出完成：成功 ${done} 张，失败 ${failed.length} 张 → ${outRoot}`);
for (const message of failed) console.log('  ✗ ' + message);
if (failed.length) process.exit(2);
