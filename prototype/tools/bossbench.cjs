/* 蚊王耗时基准（临时评估工具）：在无渲染 vm 环境里直接进蚊王战，测击杀耗时。
   用法：node tools/bossbench.cjs stages [武器]      —— 每关默认武器方块弹，站桩测 8 位蚊王击杀耗时
         node tools/bossbench.cjs weapons <关卡> [from to] —— 指定关卡 15 把武器站桩击杀耗时
         node tools/bossbench.cjs botstages          —— 熟练机器人（走位 / 大招 / 拾取）测 8 关蚊王真实耗时
         node tools/bossbench.cjs botweapons <关卡>   —— 熟练机器人测指定关卡 15 把武器击杀耗时
         node tools/bossbench.cjs singles <等级>      —— 15 把武器在 170px 单体木桩上的 20 秒 DPS（与 WEAPON_K 校准同口径）
   玩家无敌；站桩模式只测武器纯输出，机器人模式测真实走位 + 大招 + 升级拾取。 */
const { setup, BOTS, BOT_SRC } = require('./sim.cjs');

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

/* 熟练机器人模式：走位 / 雷霆大招 / 拾取升级，玩家无敌，测真实击杀耗时 */
function timeBossBot(stage, weapon, timeoutSec = 3000, seed = 11) {
  const { run } = setup(seed * 71 + stage * 13 + (weapon ? weapon.length * 5 : 0));
  run(BOT_SRC);
  run(`BOT.cfg=${JSON.stringify(BOTS.skilled)}; resetGame(${stage},'${weapon}'); skipToBoss();`);
  const dt = .05;
  let bossT = -1, endT = -1;
  for (let i = 0; i < Math.round(timeoutSec / dt); i++) {
    run(`FX.raw=${dt}; botAct(${dt}); update(${dt}); player.hp=player.maxhp;`);
    const ph = run('game.phase');
    if (ph === 'boss' && bossT < 0) bossT = i * dt;
    if (bossT >= 0 && ph !== 'boss') { endT = i * dt; break; }
  }
  if (bossT < 0) return { stage, weapon, error: '未进入 boss 阶段', phase: run('game.phase') };
  const t = endT < 0 ? null : Math.round(endT - bossT);
  return {
    stage, weapon, bot: 'skilled', bossSec: t, timeout: t === null,
    lv: run('game.level'), wlv: run('ownedWeapons[0].lv'),
    ults: run('game.report.grazes'), phase: run('game.phase'), state: run('game.state'),
  };
}

/* 校准同口径：一个大型木桩固定在 170px 处（r=60、速度 0、1e8 血），主角不动，统计 20 秒总伤 */
function singleDps(weapon, lv, seed = 5) {
  const { run } = setup(seed * 101 + lv * 7 + weapon.length * 3);
  run(`resetGame(1,'${weapon}'); ownedWeapons=[newWeapon('${weapon}',${lv})]; game.equip=0; game.phase='boss'; game.arena=null; player.hp=player.maxhp=1e9; player.inv=1e9; game.spawnTimer=1e9; game.swarmTimer=1e9; game.tideAt=[]; S.crit=0; enemies=[];
    const e=spawnEnemy('crane',false,player.x+170,player.y); e.hp=e.maxhp=1e8; e.r=60; e.ax=e.x; e.ay=e.y; e.speed=0; e.xp=0; e.sweep={vx:0,vy:0,t:1e9};`);
  const dt = .05, seconds = 20;
  for (let i = 0; i < Math.round(seconds / dt); i++) run(`FX.raw=${dt}; update(${dt}); player.hp=1e9; for(const e of enemies){ e.x=e.ax; e.y=e.ay; }`);
  return Math.round(run('enemies.reduce((s,e)=>s+(e.maxhp-e.hp),0)') / seconds);
}

/* 真实击杀基准：熟练机器人从该关开头正常打完波次（无敌、正常成长），记录进入蚊王战时的真实状态，
   再实测从 boss 阶段到击杀的真实耗时（含大招、拾取、小蚊干扰、蚊王机制）。这是 BOSS_TIME 校准的主口径。 */
function realFight(stage, timeoutWave = 1800, timeoutFight = 2000, seed = 11) {
  const { run } = setup(seed * 71 + stage * 13 + 25);
  run(BOT_SRC);
  run(`BOT.cfg=${JSON.stringify(BOTS.skilled)}; resetGame(${stage},'block');`);
  const dt = .05;
  for (let i = 0; i < Math.round(timeoutWave / dt); i++) {
    run(`FX.raw=${dt}; botAct(${dt}); update(${dt}); player.hp=player.maxhp;`);
    const ph = run('game.phase');
    if (ph === 'boss' || ph === 'intro') break;
  }
  const snap = JSON.parse(run('JSON.stringify({t:+game.time.toFixed(1),lv:game.level,wlv:ownedWeapons[0].lv,dmg:+S.damage.toFixed(2),perks:S.perks})'));
  /* 跳过蚊王登场演出，从正式开战（phase==='boss'）开始计时 */
  for (let i = 0; i < Math.round(30 / dt); i++) {
    run(`FX.raw=${dt}; botAct(${dt}); update(${dt}); player.hp=player.maxhp;`);
    if (run('game.phase') === 'boss') break;
  }
  let endT = -1;
  for (let i = 0; i < Math.round(timeoutFight / dt); i++) {
    run(`FX.raw=${dt}; botAct(${dt}); update(${dt}); player.hp=player.maxhp;`);
    if (run('game.phase') !== 'boss') { endT = i * dt; break; }
  }
  return {
    stage, waveSec: snap.t, stateAtBoss: snap,
    fightSec: endT < 0 ? null : Math.round(endT), fightTimeout: endT < 0,
    target: [45, 56, 66, 78, 90, 102, 112, 120][stage - 1],
  };
}

const mode = process.argv[2] || 'stages';
if (mode === 'stages') {
  const weapon = process.argv[3] || 'block';
  for (let s = 1; s <= 8; s++) console.log(JSON.stringify(timeBoss(s, weapon)));
} else if (mode === 'realfight') {
  const from = Number(process.argv[3]) || 1;
  const to = Number(process.argv[4]) || 9;
  for (let s = from; s < to; s++) console.log(JSON.stringify(realFight(s)));
} else if (mode === 'botstages') {
  for (let s = 1; s <= 8; s++) console.log(JSON.stringify(timeBossBot(s, 'block')));
} else if (mode === 'botweapons') {
  const stage = Number(process.argv[3]) || 5;
  const from = Number(process.argv[4] ?? 0);
  const to = Number(process.argv[5] ?? 1e9);
  const { setup: s2 } = require('./sim.cjs');
  const ids = JSON.parse(s2(1).run('JSON.stringify(WEAPON_IDS)'));
  for (const id of ids.slice(from, to)) console.log(JSON.stringify(timeBossBot(stage, id)));
} else if (mode === 'weapons') {
  const stage = Number(process.argv[3]) || 5;
  const from = Number(process.argv[4] ?? 0);
  const to = Number(process.argv[5] ?? 1e9);
  const { setup: s2 } = require('./sim.cjs');
  const ids = JSON.parse(s2(1).run('JSON.stringify(WEAPON_IDS)'));
  for (const id of ids.slice(from, to)) console.log(JSON.stringify(timeBoss(stage, id)));
} else if (mode === 'singles') {
  const lv = Number(process.argv[3]) || 15;
  const { setup: s2 } = require('./sim.cjs');
  const ids = JSON.parse(s2(1).run('JSON.stringify(WEAPON_IDS)'));
  for (const id of ids) console.log(JSON.stringify({ weapon: id, lv, singleDps: singleDps(id, lv) }));
} else {
  console.error('用法: node tools/bossbench.cjs stages [武器] | weapons <关卡> [from to] | botstages | botweapons <关卡> | singles <等级>');
  process.exit(1);
}
