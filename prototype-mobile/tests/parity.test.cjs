/* 两个实际入口分别建立无渲染运行时；相同逻辑视口、随机种子及输入必须得到相同玩法结果。
   手机触控与弹框使用单独的交互验证，这里隔离 DOM、音频和绘制，专门保护共享数值与规则。 */
const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { pathToFileURL } = require('node:url');

const mobileRoot = path.resolve(__dirname, '..');
const checkModule = import(pathToFileURL(path.join(mobileRoot, 'tools/check.mjs')).href);
const presentationBindings = new Set([
  'audioSrc', 'inputSrc', 'uiSrc', 'blocksSrc', 'visualsSrc', 'scenerySrc', 'iconsSrc',
  'drawEnemySrc', 'drawBossSrc', 'drawPlayerSrc', 'drawPickupsSrc', 'renderSrc', 'renderWeaponsSrc',
]);

function setup(entries, width = 1280, height = 720, mobile = false) {
  const nodes = new Map(), storage = new Map(), math = Object.create(Math);
  let seed = 17;
  math.random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  function node(id) {
    if (!nodes.has(id)) nodes.set(id, {
      textContent: '', innerHTML: '', offsetWidth: 10, dataset: {}, children: [],
      classList: { add() {}, remove() {}, toggle() {} }, style: { setProperty() {} },
      appendChild() {}, addEventListener() {}, setAttribute() {},
      getBoundingClientRect: () => ({ width: width / 2, height: height / 2 }),
    });
    return nodes.get(id);
  }
  const movement = { x: 0, y: 0 }, presses = Object.create(null);
  const noop = () => {};
  const window = {
    innerWidth: width, innerHeight: height, devicePixelRatio: 1,
    addEventListener: noop, matchMedia: () => ({ matches: false }),
  };
  const context = vm.createContext({
    Math: math, console, performance: { now: () => 1000 }, window,
    document: { getElementById: node, createElement: () => node('new'), body: node('body') },
    localStorage: {
      getItem: key => storage.has(key) ? storage.get(key) : null,
      setItem: (key, value) => storage.set(key, value),
    },
    requestAnimationFrame: noop,
    sound: { start: noop, stop: noop, play: noop, update: noop, hush: noop },
    initRenderer: () => new Promise(() => {}),
    uiReset: noop, uiStartReady: noop, uiGameOver: noop, uiMenuInit: noop, uiFlashPerk: noop,
    showBanner: noop, watchEvents: noop, updateHUD: noop, updateMenu: noop,
    clearInput() {
      movement.x = movement.y = 0;
      for (const name of Object.keys(presses)) delete presses[name];
    },
    getMove: () => ({ ...movement }),
    pushPress: name => { presses[name] = true; },
    takePress(name) { const pressed = !!presses[name]; delete presses[name]; return pressed; },
  });
  for (const entry of entries) {
    if (mobile && entry.binding === 'viewportSrc') {
      vm.runInContext(fs.readFileSync(entry.path, 'utf8'), context, { filename: entry.path });
      continue;
    }
    if (presentationBindings.has(entry.binding) || !entry.path.includes(path.join('prototype', 'js') + path.sep)) continue;
    vm.runInContext(fs.readFileSync(entry.path, 'utf8'), context, { filename: entry.path });
  }
  const run = code => vm.runInContext(code, context);
  const snapshot = expression => JSON.parse(run(`JSON.stringify(${expression})`));
  run('OBSTACLE.enabled=false; resetGame();');
  assert.deepEqual(snapshot('[W,H]'), [width, height], '两个运行时必须使用同一逻辑视口');
  return { run, snapshot, storage, movement };
}

async function pair(width = 1280, height = 720) {
  const { checkSharedCore } = await checkModule;
  const { desktopEntry, mobileEntry } = checkSharedCore();
  return [setup(desktopEntry, width, height), setup(mobileEntry, width, height, true)];
}

function runBoth(runtimes, code) { return runtimes.map(runtime => runtime.run(code)); }
function same(runtimes, expression, message) {
  const values = runtimes.map(runtime => runtime.snapshot(expression));
  assert.deepEqual(values[1], values[0], message);
  return values[0];
}

test('移动入口只替换输入和 UI，全部玩法与渲染共用同一源码', async () => {
  const { checkSharedCore } = await checkModule;
  const result = checkSharedCore();
  assert.ok(result.sharedCount >= 30, '不能以删减模块的方式建立移动版');
});

test('角色成长、15 把武器和八关跳关补偿保持一致', async () => {
  const runtimes = await pair();
  const roster = same(runtimes, '({weapons:WEAPON_IDS,slots:MAX_SLOTS,growth:LEVEL_GROWTH,tiers:TIER_LV})');
  assert.equal(roster.weapons.length, 15);
  assert.equal(roster.slots, 1);
  assert.deepEqual(roster.growth, { hp: 9, damage: .035 });
  assert.deepEqual(roster.tiers, [1, 5, 9, 13, 17, 23, 30, 38, 48]);
  runBoth(runtimes, 'player.hp=40; gainXp(game.xpNeed);');
  assert.deepEqual(same(runtimes, '[game.level,player.hp,player.maxhp,game.pendingLevels,S.damage]'), [2, 49, 109, 1, 1.035]);
  for (let stage = 1; stage <= 8; stage++) {
    runBoth(runtimes, `resetGame(${stage},'frost');`);
    const kit = same(runtimes, '({level:game.level,hp:player.hp,maxhp:player.maxhp,weapon:ownedWeapons,stats:S,waves:game.waveList})', `第 ${stage} 关补偿与波次计划`);
    assert.equal(kit.level, [1, 19, 29, 38, 48, 54, 69, 74][stage - 1]);
    assert.equal(kit.weapon[0].id, 'frost');
    assert.equal(kit.weapon[0].lv, [1, 8, 10, 13, 15, 22, 32, 34][stage - 1]);
    assert.ok(kit.hp > 0 && kit.waves.length > 0);
  }
  runBoth(runtimes, 'resetGame(); for(const id of ["dmg","aspd","aoe","crit","move","hp","magnet","armor","ult","lifesteal"]) perkApply(id,80);');
  const stats = same(runtimes, 'S', '超载后的永久增益没有移动端独立上限');
  assert.equal(stats.count, 6);
  assert.ok(Object.values(stats.perks).every(level => level === 80));
});

test('五宝箱随机奖励、五组保底、走近领取与过期保持一致', async () => {
  const runtimes = await pair(720, 1120);
  assert.deepEqual(same(runtimes, '[UPGRADE_CHEST_CHANCE,UPGRADE_CHEST_PITY]'), [.12, 5]);
  let misses = 0;
  const seen = new Set();
  for (let round = 0; round < 84; round++) {
    runBoth(runtimes, 'pickups=[]; pickupGroup=null; game.pendingLevels=1; spawnPickupGroup();');
    const rewards = same(runtimes, 'pickups.map(p=>({kind:p.kind,id:p.id,lv:p.lv,x:p.x,y:p.y,life:p.life,gid:p.gid}))', `第 ${round + 1} 组奖励`);
    assert.equal(rewards.length, 5);
    const weapon = rewards.filter(reward => reward.kind === 'new');
    assert.equal(weapon.length, 1);
    seen.add(weapon[0].id);
    assert.ok(rewards.every(reward => Number.isFinite(reward.x) && Number.isFinite(reward.y) && reward.life === 13));
    misses = rewards.some(reward => reward.kind === 'upgrade') ? 0 : misses + 1;
    assert.ok(misses <= 5, '连续五组未出升级宝箱后必须保底');
  }
  assert.equal(seen.size, 14, '洗牌袋必须覆盖当前武器以外的全部武器');
  runBoth(runtimes, 'player.x=pickups[0].x; player.y=pickups[0].y; updatePickups(.01);');
  assert.deepEqual(same(runtimes, '[pickups.length,pickupGroup,game.pendingLevels,game.report.choices]'), [0, null, 0, 1]);
  runBoth(runtimes, 'game.pendingLevels=1; spawnPickupGroup(); updatePickups(14);');
  assert.deepEqual(same(runtimes, '[pickups.length,pickupGroup,game.pendingLevels]'), [0, null, 1]);
  runBoth(runtimes, 'updatePickups(.01);');
  assert.equal(same(runtimes, 'pickups.length'), 5, '过期奖励应重新生成，不能自动领取');
});

test('八位蚊王的生命、伤害、碰撞、机制与挑战结算保持一致', async () => {
  const runtimes = await pair();
  let previousHp = 0;
  for (let stage = 1; stage <= 8; stage++) {
    runBoth(runtimes, `resetGame(${stage},'block','boss'); enterArena();`);
    const boss = same(runtimes, 'enemies.filter(e=>e.king).map(e=>({name:e.king.name,hp:e.hp,dmg:e.dmg,r:e.r,ar:e.ar,vr:e.vr,abilities:kingAbilities(e),traits:e.king.traits,ai:e.ai,arena:arenaRect()}))[0]', `第 ${stage} 位蚊王`);
    assert.ok(boss.hp >= previousHp * 1.1, '蚊王生命沿关卡递增');
    previousHp = boss.hp;
    assert.ok(boss.dmg > 0 && boss.r > 0 && boss.abilities.length > 0);
    assert.equal(boss.ar, boss.r, '绘制缩放不能改变碰撞半径');
    assert.ok(Math.abs(boss.vr / boss.r - .4) < 1e-12);
    assert.equal(same(runtimes, 'game.pendingLevels'), 0, '挑战模式不能发升级奖励');
  }
  runBoth(runtimes, 'bossChallengeCleared();');
  assert.equal(same(runtimes, 'game.state'), 'victory');
  assert.ok(runtimes.every(runtime => runtime.storage.size === 0), '蚊王挑战不写入闯关记录');
});

test('相同战绩结算规则使用不同存储键，不覆盖桌面历史记录', async () => {
  const runtimes = await pair();
  runBoth(runtimes, 'game.stagesCleared=2; persistRun(1200,true);');
  assert.deepEqual(same(runtimes, 'readRecords().data'), { best: 1200, bestStage: 2, clears: 1, runs: 1 });
  assert.deepEqual([...runtimes[0].storage.keys()], ['mz_records_stages']);
  assert.deepEqual([...runtimes[1].storage.keys()], ['mz_mobile_records_stages']);
});

test('全部武器的九阶数值与 15 种大招的真实结算保持一致', async () => {
  const runtimes = await pair();
  const ids = same(runtimes, 'WEAPON_IDS');
  const tiers = same(runtimes, 'TIER_LV');
  for (const id of ids) {
    for (const level of tiers) {
      same(runtimes, `wStats('${id}',${level})`, `${id} Lv.${level} 武器数值`);
    }
    runBoth(runtimes, `resetGame(4,'${id}'); ownedWeapons[0].lv=23; game.wultCd=0; game.phase='hunt'; enemies=[];
      for(let row=0;row<3;row++) for(let col=0;col<4;col++){
        const e=spawnEnemy('culex',false,view.x+160+col*300,view.y+160+row*190);
        e.hp=e.maxhp=1e8; e.speed=0;
      }
      tryWeaponUlt();`);
    const cast = same(runtimes, '({cd:game.wultCd,wid:game.wultCast.wid,tier:game.wultCast.T,budget:game.wultCast.B,perHit:game.wultCast.perHit,duration:game.wultCast.dur})', `${id} 大招预算`);
    assert.equal(cast.cd, 30);
    assert.equal(cast.tier, 6);
    assert.ok(cast.budget > 0 && cast.perHit > 0);
    runBoth(runtimes, 'for(let frame=0;frame<200;frame++){ game.time+=.05; updateWeaponUlt(.05); updateEffects(.05); }');
    const damage = same(runtimes, 'enemies.map(e=>e.maxhp-e.hp)', `${id} 大招实际伤害`);
    assert.ok(damage.some(value => value > 0), `${id} 大招必须确实命中`);
    assert.equal(same(runtimes, 'game.wultCast'), null);
    assert.ok(same(runtimes, 'game.wultCd') > 19.9);
  }
});

test('冲刺、雷霆审判与连续游戏更新消费相同输入并产生相同状态', async () => {
  const runtimes = await pair(720, 1120);
  for (const runtime of runtimes) Object.assign(runtime.movement, { x: .6, y: .8 });
  runBoth(runtimes, 'player.inv=0; tryDash();');
  assert.deepEqual(same(runtimes, '[player.dashCh,player.dashT,skillInvulnerable()]'), [2, .17, true]);
  runBoth(runtimes, 'updateDash(.17);');
  const displacement = same(runtimes, '[player.x-6000,player.y-6000]');
  assert.ok(Math.abs(Math.hypot(...displacement) - 210) < 1e-9, '手机冲刺距离必须沿用 210 世界单位');
  runBoth(runtimes, 'game.ult=100; tryUlt();');
  assert.deepEqual(same(runtimes, '[game.ult,!!game.ultCast,skillInvulnerable()]'), [0, true, true]);
  runBoth(runtimes, 'for(let i=0;i<80;i++) updateUlt(.05);');
  assert.equal(same(runtimes, 'game.ultCast'), null);
  runBoth(runtimes, 'resetGame(); player.hp=player.maxhp=1e6; player.inv=100; pushPress("dash");');
  for (const runtime of runtimes) Object.assign(runtime.movement, { x: .6, y: .8 });
  runBoth(runtimes, 'for(let frame=0;frame<100;frame++){ FX.raw=.05; update(.05); }');
  const state = same(runtimes, '({time:game.time,level:game.level,kills:game.kills,wave:game.waveIdx,player:{x:player.x,y:player.y,hp:player.hp,dash:player.dashCh},enemies:enemies.map(e=>({type:e.type,x:e.x,y:e.y,hp:e.hp})),xp:game.xp,orbs:orbs.map(o=>({x:o.x,y:o.y,val:o.val}))})');
  assert.ok(state.player.x > 6000 && state.player.y > 6000);
  assert.ok(state.enemies.length > 0, '完整更新必须覆盖刷怪、移动和自动攻击');
});
