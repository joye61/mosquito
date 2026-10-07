/* 武器大招看图 / 量化：对每个 "武器id:等级:秒数" 放一次大招、推进到指定时刻后截图（隐藏 HUD、蚊子位置固定），与同一时刻“不放大招”的基准图比较，
   输出画面变化占比（大招肉眼可感知度的量化：好的大招高潮时应 > 60%）与 80×30 字符画；图片留在 tools/_look/ 下，用完请删除该目录。
   用法：node tools/wult-look.cjs cracker:17:2 laser:17:3 [--n 90] [--ascii]。依赖开发服务器 http://127.0.0.1:5173 与 tools/shot.mjs。 */
const { spawnSync } = require('node:child_process'); const fs = require('node:fs'); const path = require('node:path');
const args = process.argv.slice(2); let n = 90; const ni = args.indexOf('--n'); if (ni >= 0) { n = Number(args[ni + 1]); args.splice(ni, 2); }
const ascii = args.includes('--ascii'); const list = args.filter(a => a.includes(':'));
const dir = path.join(__dirname, '_look'); fs.mkdirSync(dir, { recursive: true });
function shot(id, lv, t, cast, out) {
  const script = `PV.reset(1,'${id}'); PV.clean(); PV.calm(); game.phase='boss'; game.arena=null; game.spawnTimer=1e9; game.swarmTimer=1e9;
    for(let i=0;i<${n};i++){ const a=i*2.399, d=Math.sqrt((i+.5)/${n}); const e=PV.enemy(['culex','aedes','anopheles','crane'][i%4],Math.cos(a)*d*(W/2-40),Math.sin(a)*d*(H/2-60)); e.hp=e.maxhp=1e9; }
    ownedWeapons[0].lv=${lv}; game.wultCd=0; ${cast ? 'tryWeaponUlt();' : ''} for(let i=0;i<Math.round(${t}*30);i++){ update(1/30); player.hp=player.maxhp; for(const e of enemies) e.spawnT=0; }
    return game.wultCast?('t='+game.wultCast.t.toFixed(2)+'/'+game.wultCast.dur.toFixed(1)):'none';`;
  const r = spawnSync(process.execPath, [path.join(__dirname, 'shot.mjs'), '--out', out, '--script', script], { encoding: 'utf8', timeout: 150000 });
  return (r.stdout || '').split('\n')[0];
}
for (const a of list) {
  const [id, lv, t] = a.split(':'), base = path.join(dir, `${id}_${lv}_${t}_base.png`), out = path.join(dir, `${id}_${lv}_${t}.png`);
  const info = shot(id, +lv, +t, true, out); shot(id, +lv, +t, false, base);
  const r = spawnSync(process.execPath, [path.join(__dirname, 'png-ascii.cjs'), out, base], { encoding: 'utf8' });
  const lines = (r.stdout || '').split('\n'); console.log(a, info, lines[0]); if (ascii) console.log(lines.slice(1).join('\n'));
}
