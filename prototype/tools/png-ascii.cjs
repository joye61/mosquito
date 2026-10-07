/* 截图粗看：把 PNG 解码成 80×30 的字符画（亮度 + 主色：R红 Y黄 G绿 C青 B蓝 M紫，@ 最亮），并可与基准图比较变化占比。看不到图像时用它判断画面有没有东西、颜色对不对。
   用法：node tools/png-ascii.cjs 图.png [基准图.png] */
const fs = require('fs'), zlib = require('zlib');
function decode(file) {
  const b = fs.readFileSync(file); let p = 8, w = 0, h = 0, ct = 0; const idat = [];
  while (p < b.length) { const len = b.readUInt32BE(p), type = b.toString('ascii', p + 4, p + 8), d = b.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); ct = d[9]; } if (type === 'IDAT') idat.push(d); p += 12 + len; }
  const bpp = ct === 6 ? 4 : 3, raw = zlib.inflateSync(Buffer.concat(idat)), out = Buffer.alloc(w * h * 3), stride = w * bpp; let prev = Buffer.alloc(stride);
  for (let y = 0; y < h; y++) { const f = raw[y * (stride + 1)], line = Buffer.from(raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)));
    for (let x = 0; x < stride; x++) { const a = x >= bpp ? line[x - bpp] : 0, u = prev[x], c = x >= bpp ? prev[x - bpp] : 0; let v = line[x];
      if (f === 1) v += a; else if (f === 2) v += u; else if (f === 3) v += (a + u) >> 1; else if (f === 4) { const pp = a + u - c, pa = Math.abs(pp - a), pb = Math.abs(pp - u), pc = Math.abs(pp - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? u : c; } line[x] = v & 255; }
    for (let x = 0; x < w; x++) { out[(y * w + x) * 3] = line[x * bpp]; out[(y * w + x) * 3 + 1] = line[x * bpp + 1]; out[(y * w + x) * 3 + 2] = line[x * bpp + 2]; } prev = line; }
  return { w, h, px: out };
}
const A = decode(process.argv[2]), B = process.argv[3] ? decode(process.argv[3]) : null;
let diff = 0; const n = A.w * A.h;
if (B) for (let i = 0; i < n; i++) if (Math.abs(A.px[i * 3] - B.px[i * 3]) + Math.abs(A.px[i * 3 + 1] - B.px[i * 3 + 1]) + Math.abs(A.px[i * 3 + 2] - B.px[i * 3 + 2]) > 40) diff++;
console.log(`size ${A.w}x${A.h}` + (B ? ` changed ${(diff / n * 100).toFixed(1)}%` : ''));
const GX = 80, GY = 30, cw = A.w / GX, ch = A.h / GY, ramp = ' .:-=+*#%@';
for (let gy = 0; gy < GY; gy++) { let s = '';
  for (let gx = 0; gx < GX; gx++) { let r = 0, g = 0, bl = 0, c = 0;
    for (let y = Math.floor(gy * ch); y < (gy + 1) * ch; y += 2) for (let x = Math.floor(gx * cw); x < (gx + 1) * cw; x += 2) { const i = (y * A.w + x) * 3; r += A.px[i]; g += A.px[i + 1]; bl += A.px[i + 2]; c++; }
    r /= c; g /= c; bl /= c; const lum = (r * .3 + g * .59 + bl * .11) / 255, mx = Math.max(r, g, bl), mn = Math.min(r, g, bl);
    let ch2 = ramp[Math.min(9, Math.floor(lum * 10))];
    if (mx - mn > 50) ch2 = r >= g && r >= bl ? (g > bl ? 'Y' : 'R') : g >= r && g >= bl ? (bl > r ? 'C' : 'G') : (r > g ? 'M' : 'B');
    s += ch2; }
  console.log(s); }