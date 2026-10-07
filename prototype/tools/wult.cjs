/* 武器大招校验：在无渲染的 vm 里对一片均匀分布的高血量木桩释放大招，统计每只木桩平均承受的伤害，
   与大招的伤害预算 U.B（= 该武器等级的清群输出 × sec 秒）对比，比值应接近 1；同时给出对雷霆审判的比例参考。
   用法：node tools/wult.cjs [武器id] [等级...]（缺省：全部武器，等级取每个形态的起点） */
const { setup } = require('./sim.cjs');

function measure(id, lv, { seed = 5, stakes = 360, w = 1280, h = 720 } = {}) {
  const { run } = setup(seed, w, h);
  run(`resetGame(1,'${id}'); ownedWeapons=[newWeapon('${id}',${lv})]; game.equip=0; game.phase='boss'; game.arena=null; player.hp=player.maxhp=1e9; player.inv=1e9;
    game.spawnTimer=1e9; game.swarmTimer=1e9; game.tideAt=[]; S.crit=0; enemies=[]; game.wultCd=0; ownedWeapons[0].lv=${lv}; game.equipT=1e9;
    for(let i=0;i<${stakes};i++){ const e=spawnEnemy('culex',false,view.x+(i%24+.5)/24*W+rnd(-20,20),view.y+(Math.floor(i/24)+.5)/${Math.ceil(stakes / 24)}*H+rnd(-20,20));
      e.hp=e.maxhp=1e9; e.ax=e.x-view.x; e.ay=e.y-view.y; e.speed=0; e.xp=0; e.spawnT=0; e.sweep={vx:0,vy:0,t:1e9}; }`);
  const ok = run('tryWeaponUlt()');
  if (!ok) return { ok: false };
  const B = run('game.wultCast.B'), perHit = run('game.wultCast.perHit'), dur = run('game.wultCast.dur'), T = run('game.wultCast.T');
  const dt = .05; let steps = 0;
  while (run('!!game.wultCast') && steps < 600) {
    run(`FX.raw=${dt}; update(${dt}); player.hp=1e9; for(const e of enemies){ e.x=view.x+e.ax; e.y=view.y+e.ay; }`); steps++;
  }
  const mean = run('enemies.reduce((s,e)=>s+(e.maxhp-e.hp),0)/enemies.length');
  const thunder = run(`(()=>{ const sp=ultSpec(); return sp.dmg; })()`);
  return { ok: true, T, B, perHit, dur, dur0: dur, mean, ratio: mean / B, thunderBolt: thunder, elapsed: steps * dt };
}
module.exports = { measure };
if (require.main === module) {
  const { setup: s0 } = require('./sim.cjs');
  const ids = process.argv[2] && isNaN(+process.argv[2]) ? [process.argv[2]] : JSON.parse(s0(1).run('JSON.stringify(WEAPON_IDS)'));
  const lvs = process.argv.slice(3).map(Number);
  const levels = lvs.length ? lvs : [1, 5, 9, 13, 17, 23, 30, 38, 48];
  for (const id of ids) {
    const row = [];
    for (const lv of levels) { const r = measure(id, lv); row.push(r.ok ? (r.dur < 6 ? 'SHORT ' : '') + `T${r.T} B=${r.B.toFixed(0)} x${r.ratio.toFixed(2)} dur=${r.dur.toFixed(1)}s` : 'fail'); }
    console.log(id.padEnd(8) + row.join(' | '));
  }
}
