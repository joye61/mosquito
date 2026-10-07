/* 蚊王耗时基准（临时评估工具）：在无渲染 vm 环境里直接进蚊王战，测击杀耗时。
   用法：node tools/bossbench.cjs stages [武器]      —— 每关默认武器方块弹，测 8 位蚊王击杀耗时
         node tools/bossbench.cjs weapons <关卡>    —— 指定关卡 15 把武器各自的击杀耗时
   玩家无敌且原地不动（只测武器纯输出 vs 蚊王血量），从 phase==='boss' 计时到离开 boss 阶段。 */
const { setup } = require('./sim.cjs');

function timeBoss(stage, weapon, timeoutSec = 1500, seed = 7) {
  const { run } = setup(seed * 1009 + stage * 31 + (weapon ? weapon.length * 7 : 0));
  run(`resetGame(${stage},'${weapon}'); skipToBoss();`);
  const dt = .05;
  let bossT = -1, endT = -1, peakMinions = 0;
  for (let i = 0; i < Math.round(timeoutSec / dt); i++) {
    run(`FX.raw=${dt}; update(${dt}); player.hp=1e9; player.inv=1e9;`);
    const ph = run('game.phase');
    if (ph === 'boss' && bossT < 0) bossT = i * dt;
    if (bossT >= 0 && ph !== 'boss') { endT = i * dt; break; }
  }
  if (bossT < 0) return { stage, weapon, error: '未进入 boss 阶段', phase: run('game.phase') };
  const t = endT < 0 ? null : Math.round(endT - bossT);
  const hp = run(`(()=>{const e=enemies.find(e=>e.king&&!e.isClone);return e?Math.round(e.maxhp):0})()`);
  return {
    stage, weapon, bossSec: t, timeout: t === null,
    bossHp: hp, lv: run('game.level'), wlv: run('ownedWeapons[0].lv'),
    phase: run('game.phase'), state: run('game.state'),
  };
}

const mode = process.argv[2] || 'stages';
if (mode === 'stages') {
  const weapon = process.argv[3] || 'block';
  for (let s = 1; s <= 8; s++) console.log(JSON.stringify(timeBoss(s, weapon)));
} else if (mode === 'weapons') {
  const stage = Number(process.argv[3]) || 5;
  const from = Number(process.argv[4] ?? 0);
  const to = Number(process.argv[5] ?? 1e9);
  const { setup: s2 } = require('./sim.cjs');
  const ids = JSON.parse(s2(1).run('JSON.stringify(WEAPON_IDS)'));
  for (const id of ids.slice(from, to)) console.log(JSON.stringify(timeBoss(stage, id)));
} else {
  console.error('用法: node tools/bossbench.cjs stages [武器] | weapons <关卡>');
  process.exit(1);
}
