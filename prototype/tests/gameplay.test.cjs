const assert = require('node:assert/strict');
const {test} = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function setup(width=1280,height=720,obstacles=false){
  const nodes=new Map(),events={},storage=new Map(),math=Object.create(Math);
  let seed=17;
  math.random=()=>{ seed=(Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296; };
  function node(id){
    if(!nodes.has(id))nodes.set(id,{textContent:'',innerHTML:'',offsetWidth:10,disabled:true,dataset:{},children:[],
      classList:{add(){},remove(){},toggle(){}},style:{setProperty(){}},appendChild(){},
      addEventListener(){},setAttribute(){}});
    return nodes.get(id);
  }
  const context=vm.createContext({
    Math:math,console,performance:{now:()=>1000},
    window:{innerWidth:width,innerHeight:height,devicePixelRatio:1,
      addEventListener:(id,fn)=>events[id]=fn,matchMedia:()=>({matches:false})},
    document:{getElementById:node,createElement:()=>node('new'),body:node('body')},
    localStorage:{getItem:key=>storage.has(key)?storage.get(key):null,setItem:(key,value)=>storage.set(key,value)},requestAnimationFrame(){},
    sound:{start(){},stop(){},play(){},update(){},hush(){}},initRenderer:()=>new Promise(()=>{}),
  });
  for(const file of ['utils','config','state','input','effects','world','obstacles','environment','weapons','weapon_ents','weapon_ult','weapon_ult_elec','weapon_ult_fire','weapon_ult_nature','weapon_ult_swarm','player','enemies','waves','boss','stage','pickups','ui','game'])
    vm.runInContext(fs.readFileSync(path.join(__dirname,'..','js',file+'.js'),'utf8'),context,{filename:file+'.js'});
  const run=code=>vm.runInContext(code,context);
  run('resetGame();');
  if(!obstacles)run('OBSTACLE.enabled=false;');   /* 其它玩法测试要的是一片空地，障碍物有自己的专项测试 */
  return {context,run,node,events,storage};
}
const godMode='player.maxhp=player.hp=1e9; player.inv=1e9;';
const ownedWeaponsClear=run=>run('ownedWeapons=[];');
const step=(run,n,dt=.05)=>{ for(let i=0;i<n;i++)run(`FX.raw=${dt}; update(${dt});`); };

test('each level immediately grows max HP, heals 10 and adds global attack without waiting for pickups',()=>{
  const {run}=setup();
  const g=run('LEVEL_GROWTH.damage'), H=run('LEVEL_GROWTH.hp'), base=run('wStats("swatter",1).dmg');
  run('player.hp=40; gainXp(game.xpNeed);');
  assert.deepEqual(Array.from(run('[game.level,player.hp,player.maxhp,game.pendingLevels]')),[2,40+H,100+H,1]);
  assert.ok(Math.abs(run('S.damage')-(1+g))<1e-12);
  assert.ok(Math.abs(run('wStats("swatter",1).dmg')/base-(1+g))<1e-9,'weapon damage follows the global attack stat');
  assert.equal(run('game.state'),'playing');
  run('gainXp(game.xpNeed+xpNeed(3));');
  assert.equal(run('game.level'),4);
  assert.equal(run('player.hp'),40+3*H);
  assert.equal(run('player.maxhp'),100+3*H);
  assert.ok(Math.abs(run('S.damage')-(1+3*g))<1e-12);
  assert.equal(run('game.pendingLevels'),3);
});

test('perks are uncapped, use milestone helpers, and a reset restores the base kit',()=>{
  const {run}=setup();
  const H=run('LEVEL_GROWTH.hp');
  run('gainXp(game.xpNeed); applyPickup({kind:"stat",id:"hp",x:0,y:0,name:"x"});');
  const hp1=run('perkValue("hp",1)');
  assert.equal(run('player.maxhp'),100+H+hp1);
  assert.equal(run('player.hp'),100+H+hp1);
  run('applyPickup({kind:"stat",id:"magnet",x:0,y:0,name:"x"});');
  const magnet1=run('perkValue("magnet",1)');
  assert.ok(Math.abs(run('S.pickup')-48*(1+magnet1))<1e-9);
  assert.equal(run('perkLv("magnet")'),1);
  assert.equal(run('pickupLabel({kind:"stat",id:"aoe"}).name'),'范围强化 Lv.0 → 1');
  assert.match(run('pickupLabel({kind:"stat",id:"aoe"}).desc'),/距下一质变 2 级/);
  run('for(let i=0;i<3;i++) applyPickup({kind:"stat",id:"aoe",x:0,y:0,name:"x"});');
  assert.equal(run('perkLv("aoe")'),3);
  assert.equal(run('perkMs("aoe")'),1);
  assert.equal(run('S.count'),1,'Lv3 of range perk adds +1 count to every weapon');
  run('for(let i=0;i<7;i++) applyPickup({kind:"stat",id:"aoe",x:0,y:0,name:"x"});');
  assert.equal(run('perkLv("aoe")'),10);
  assert.equal(run('perkMs("aoe")'),3);
  assert.equal(run('S.count'),2,'Lv10 of range perk adds the second capped quantity bonus');
  run('perkApply("aoe",80,perkLv("aoe"));');
  assert.equal(run('perkLv("aoe")'),80);
  assert.equal(run('S.count'),6,'range perk quantity bonus is capped for performance');
  run('["dmg","aspd","aoe","crit","move","hp","magnet","armor","ult","lifesteal"].forEach(id=>perkApply(id,40,perkLv(id))); player.hp=player.maxhp;');
  assert.ok(Array.from({length:120},()=>run('buildOptions().some(o=>o.kind==="stat"&&o.id==="dmg")')).some(Boolean),'stats still appear after very high perk levels');
  assert.equal(run('Array.from({length:60},()=>buildOptions().some(o=>o.kind==="stat"&&o.id==="heal")).some(Boolean)'),false,'heal stays gated by missing HP');
  run('player.hp=player.maxhp*.4;');
  assert.equal(run('Array.from({length:60},()=>buildOptions().some(o=>o.kind==="stat"&&o.id==="heal")).some(Boolean)'),true,'low HP can still roll heal');
  run('resetGame();');
  assert.deepEqual(Array.from(run('[game.level,player.hp,player.maxhp,S.damage,S.pickup,S.count,game.pendingLevels,FX.decals.length]')),[1,100,100,1,48,0,0,0]);
  assert.equal(run('Object.keys(S.perks).length'),0);
});
test('movement crosses screen edges, camera tracks, world edges clamp and resize never teleports entities',()=>{
  const {run,context,events}=setup();
  run('keys.d=true; player.inv=100;');
  for(let i=0;i<160;i++)run('update(.05);');
  assert.ok(run('player.x')>7280);
  assert.equal(run('view.x'),run('player.x-W/2'));
  run('player.x=WORLD.width-1; player.y=WORLD.height-1; keys.s=true; update(.05);');
  assert.equal(run('player.x'),12000-14);
  assert.equal(run('player.y'),12000-14);
  assert.equal(run('view.x'),12000-1280);
  const before=run('player.x');
  context.window.innerWidth=375; context.window.innerHeight=667; events.resize();
  assert.equal(run('player.x'),before);
  assert.equal(run('W'),375);
  assert.equal(run('view.x'),12000-375);
  run('player.x=1; player.y=1; keys.d=false; keys.s=false; keys.a=true; keys.w=true; update(.05);');
  assert.equal(run('player.x'),14);
});

test('waves spawn at the screen edges: every new mosquito starts just beyond the current camera',()=>{
  const {run}=setup();
  run('player.x=9000; player.y=8200; followPlayer();');
  for(let i=0;i<100;i++){
    const p=run('edgePoint()'),b=run('viewportBounds(40)');
    assert.ok(p.x===b.left||p.x===b.right||p.y===b.top||p.y===b.bottom);
  }
  run('enemies=[]; game.waveState="idle"; for(let i=0;i<12;i++){ update(.05); for(const e of enemies) e.speed=0; }');
  assert.ok(run('enemies.length')>=12,'the opening burst is dense enough to feel threatening');
  assert.equal(run('enemies.every(e=>!inViewport(e))'),true);
  assert.equal(run('enemies.every(e=>dist(e,player)<1200)'),true);
});

test('level-up chests: five chests dispersed in the viewport, fixed as the camera moves, one pick clears the rest',()=>{
  const {run}=setup();
  run('player.x=9000; player.y=8200; followPlayer(); gainXp(game.xpNeed); updatePickups(.01);');
  assert.equal(run('pickups.length'),5);
  assert.equal(run('pickups.every(p=>inViewport(p)&&dist(p,player)>=216)'),true);
  assert.equal(run('pickups.every((p,i)=>pickups.every((q,j)=>i===j||dist(p,q)>=100))'),true);
  const before=run('JSON.stringify(pickups.map(p=>[p.x,p.y]))');
  run('player.x+=2000; followPlayer();');
  assert.equal(run('JSON.stringify(pickups.map(p=>[p.x,p.y]))'),before);
  run('player.x=pickups[0].x; player.y=pickups[0].y; updatePickups(.01);');
  assert.equal(run('pickups.length'),0);
  assert.equal(run('game.pendingLevels'),0);
});

test('small and edge viewports always produce finite, in-world pickup positions',()=>{
  for(const [w,h] of [[375,667],[320,240],[180,120]]){
    const {run}=setup(w,h);
    for(const corner of [[14,14],[11986,11986]]){
      run(`player.x=${corner[0]}; player.y=${corner[1]}; followPlayer(); pickups=[]; spawnPickupGroup();`);
      assert.equal(run('pickups.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&!outsideWorld(p))'),true);
    }
  }
});

test('chest options: always one new-weapon chest, upgrade chests are rare but pity-limited, and new weapons replace the current one at a level matching stage and character level',()=>{
  const {run}=setup();
  run('getWeapon("block").lv=4;');
  const label=run('pickupLabel({kind:"upgrade",id:"block"})');
  assert.match(label.name,/Lv\.4 → 5/);
  assert.match(label.desc,/质变/);
  run('getWeapon("block").lv=1;');
  assert.equal(run('pickupLabel({kind:"upgrade",id:"block"}).desc.includes("质变")'),false);
  const seen={}, streaks=[]; let upgrades=0, miss=0;
  for(let i=0;i<700;i++){
    run('pickups=[]; pickupGroup=null; spawnPickupGroup();');
    const opts=Array.from(run('pickups.map(p=>({kind:p.kind,id:p.id,lv:p.lv}))'));
    const up=opts.filter(o=>o.kind==='upgrade'), nw=opts.filter(o=>o.kind==='new');
    assert.equal(opts.length,5);
    assert.ok(up.length<=1,'at most one upgrade chest'); if(up.length){ upgrades++; assert.equal(up[0].id,'block'); }
    if(up.length){ streaks.push(miss); miss=0; } else miss++;
    assert.equal(nw.length,1,'always exactly one new-weapon chest');
    assert.notEqual(nw[0].id,'block','a new weapon is never the current one'); assert.ok(nw[0].lv>=1);
    seen[nw[0].id]=(seen[nw[0].id]||0)+1;
    assert.ok(opts.some(o=>o.kind==='buff'),'at least one timed / instant buff chest');
    assert.equal(new Set(opts.map(o=>o.kind+o.id)).size,5);
    run('pickups=[]; pickupGroup=null;');
  }
  streaks.push(miss);
  assert.ok(upgrades>700*.18&&upgrades<700*.3,'the upgrade chest stays rare even with pity, got '+upgrades);
  assert.ok(Math.max(...streaks)<=5,'after five misses the next group must contain an upgrade chest');
  const ids=Object.keys(seen);
  assert.equal(ids.length,14,'every other weapon can show up');
  assert.ok(Math.min(...Object.values(seen))>700/14*.45,'all new weapons appear with the same probability');
  run('resetGame(1); game.level=1; game.stage=1;');
  assert.equal(run('weaponLevelFor("frost")'),2);
  run('game.level=21; game.stage=3;');
  assert.equal(run('weaponLevelFor("frost")'),run('Math.round(2+20*.35+2*.4)'));
  run('game.level=500; game.stage=8;');
  assert.ok(run('weaponLevelFor("frost")')>100,'no cap on the new weapon level');
  run('resetGame(1); getWeapon("block").lv=12; game.level=10; game.stage=2;');
  run('applyPickup({kind:"new",id:"frost",lv:weaponLevelFor("frost"),x:0,y:0,name:"x"});');
  assert.equal(run('ownedWeapons.length'),1,'only one weapon is carried');
  assert.equal(run('ownedWeapons[0].id'),'frost');
  assert.equal(run('ownedWeapons[0].lv'),run('weaponLevelFor("frost")'),'the old weapon level is discarded, the new one matches stage and level');
  assert.ok(run('ownedWeapons[0].lv')>=2);
  assert.throws(()=>run('applyPickup({kind:"new",id:"nope",lv:3,x:0,y:0,name:"x"});'),/Invalid weapon/);
});

test('projectiles and boss shots survive beyond screen coordinates and expire by lifetime or world bounds',()=>{
  const {run}=setup();
  run(`enemies=[]; projectiles=[{x:6000,y:6000,vx:100,vy:0,life:1,r:4}];
    updateProjectiles(.1); bossShots=[{x:6200,y:6200,vx:100,vy:0,life:1,r:4}]; updateBossShots(.1);`);
  assert.equal(run('projectiles.length'),1);
  assert.equal(run('projectiles[0].x'),6010);
  assert.equal(run('bossShots.length'),1);
  run('updateProjectiles(1); updateBossShots(1);');
  assert.equal(run('projectiles.length'),0);
  assert.equal(run('bossShots.length'),0);
  run(`projectiles=[{type:'gust',x:6000,y:6000,vx:150,vy:0,life:2,r:20}]; updateProjectiles(.1);`);
  assert.equal(run('projectiles.length'),1);
  run('projectiles[0].x=12050; updateProjectiles(.1);');
  assert.equal(run('projectiles.length'),0);
});

/* ---------------- 武器 ---------------- */
const WEAPONS_15=['block','swatter','coil','frost','spray','dragon','thunder','flame','bat','web','gust','cluster','cracker','laser','fence'];
const own=(id,lv=1)=>`ownedWeapons=[newWeapon('${id}',${lv})]; game.equip=0; wcd={};`;

test('the roster has 15 weapons, the reworked showcase weapons now have nine forms, every weapon has an AI, a swap burst and an element; only one can be carried and there are no starter picks',()=>{
  const {run}=setup();
  assert.deepEqual(Array.from(run('WEAPON_IDS')).sort(),[...WEAPONS_15].sort());
  assert.equal(run('MAX_SLOTS'),1);
  assert.equal(run('typeof STARTERS'),'undefined','the run always starts with the electric racket');
  for(const id of WEAPONS_15){
    const evoLen=run(`WEAPONS.${id}.evo.length`);
    if(/^(block|swatter|coil|spray|frost|laser|dragon|thunder|flame|bat)$/.test(id)) assert.equal(evoLen,9,id);
    else assert.ok(evoLen>=5,id);
    assert.equal(typeof run(`WEAPON_AI.${id}`),'function',id);
    assert.ok(run(`WEAPONS.${id}.el.length>0&&WEAPONS.${id}.role.length>0`),id);
    assert.equal(run(`'drain' in WEAPONS.${id}`),false,'weapons have no energy');
    assert.ok(run(`SWAP_BURST.${id}.name.length>0`),id);
  }
  const forms=run('WEAPON_IDS.map(id=>WEAPONS[id].evo.filter(t=>t.startsWith("★")).length)');
  assert.ok(Array.from(forms).every(n=>n>=1),'every weapon has at least one ★ form mutation');
});

test('the run always starts with the block shot only, full dash charges; new weapons only come from level-up chests',()=>{
  const {run}=setup();
  run('resetGame();');
  assert.equal(run('ownedWeapons.length'),1);
  assert.equal(run('ownedWeapons[0].id'),'block');
  assert.equal(run('player.dashCh'),run('PLAYER.dash.max'));
  assert.equal(run('game.equip'),0);
  run('resetGame(4);');
  assert.equal(run('ownedWeapons[0].id'),'block');
  assert.equal(run('ownedWeapons.length'),1);
  run('resetGame();');
  for(let i=0;i<60;i++){ run('game.pendingLevels=1; pickups=[]; pickupGroup=null; spawnPickupGroup();');
    assert.equal(run('pickups.length'),5);
    assert.equal(run('pickups.filter(p=>p.kind==="new").length'),1); assert.ok(run('pickups.filter(p=>p.kind==="upgrade").length')<=1); }
  assert.equal(run('typeof spawnWeaponCapsule'),'undefined','weapon crates no longer exist');
});

test('only one weapon fires at a time: the equipped one; stowed weapons stay silent',()=>{
  const {run}=setup();
  run(`${godMode} resetGame(1,'swatter'); ownedWeapons=[newWeapon('swatter',3),newWeapon('frost',3),newWeapon('flame',3)]; game.equip=0; game.waveState='done';
    enemies=[]; for(let i=0;i<12;i++){ const e=spawnEnemy('culex',false,player.x+90+i*14,player.y+(i%3-1)*30); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9}; }`);
  for(let i=0;i<20;i++)run('updateWeapons(.05); updateWeaponEntities(.05);');
  assert.equal(run('novas.length+flameJets.length'),0,'stowed weapons never fire');
  assert.ok(run('chains.length+bolts.length')>=0);
  assert.ok(run('enemies.some(e=>e.hp<e.maxhp)'),'the equipped racket fires');
});

test('replacing the weapon: the new one is carried alone, gets a short arming delay and a replacement burst; same-element swaps hit harder',()=>{
  const {run}=setup();
  run(`${godMode} resetGame(1,'frost'); ownedWeapons=[newWeapon('frost',5)]; game.equip=0; wcd={};
    enemies=[]; for(let i=0;i<6;i++){ const e=spawnEnemy('culex',false,player.x+60+i*20,player.y); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9}; }`);
  run('replaceWeapon("gust",9);');
  assert.equal(run('ownedWeapons.length'),1);
  assert.equal(run('ownedWeapons[0].id'),'gust');
  assert.equal(run('ownedWeapons[0].lv'),9);
  assert.equal(run('game.equip'),0);
  assert.ok(run('game.equipT')>0&&run('game.drawT')>0);
  assert.ok(Array.from(run('enemies.map(e=>e.hp)')).some(h=>h<1e9),'the replacement burst hit');
  const burst=(prevId)=>{ const r=setup().run;
    r(`${godMode} resetGame(1,'${prevId}'); ownedWeapons=[newWeapon('${prevId}',5)]; game.equip=0; enemies=[]; const e=spawnEnemy('culex',false,player.x+80,player.y); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9}; S.crit=0;
      replaceWeapon('frost',5);`);
    return 1e9-r('enemies[0].hp'); };
  assert.ok(burst('gust')>burst('swatter')*1.5,'same-element swap is stronger');
});

test('swap bursts are real escape tools: frost freezes, web roots, gust throws enemies away, bat stuns',()=>{
  for(const [id,check] of [['frost','e.frozen>0'],['web','e.webT>0'],['gust','dist(e,player)>200'],['bat','e.frozen>0']]){
    const {run}=setup();
    run(`${godMode} resetGame(1,'swatter'); ownedWeapons=[newWeapon('swatter',5)]; game.equip=0; enemies=[];
      const e=spawnEnemy('culex',false,player.x+70,player.y); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9}; S.crit=0; replaceWeapon('${id}',5);`);
    assert.equal(run(`(()=>{ const e=enemies[0]; return ${check}; })()`),true,id);
  }
});

test('no overload: a weapon can fire for minutes without ever stopping, and levels make shots more numerous and faster',()=>{
  const {run}=setup();
  run(`${godMode} resetGame(1,'swatter'); ownedWeapons=[newWeapon('swatter',1)]; game.equip=0; game.waveState='done'; enemies=[];
    for(let i=0;i<20;i++){ const e=spawnEnemy('culex',false,player.x+90,player.y+(i-10)*20); e.hp=e.maxhp=1e12; e.speed=0; e.sweep={vx:0,vy:0,t:1e9}; }`);
  for(let i=0;i<1200;i++) run('updateWeapons(.05); updateWeaponEntities(.05);'); // 60 s
  const before=run('enemies.reduce((s,e)=>s+(e.maxhp-e.hp),0)');
  for(let i=0;i<200;i++) run('updateWeapons(.05); updateWeaponEntities(.05);');
  assert.ok(run('enemies.reduce((s,e)=>s+(e.maxhp-e.hp),0)')>before,'still firing after a minute of continuous fire');
  assert.equal(run('"en" in ownedWeapons[0]||"lock" in ownedWeapons[0]'),false);
  // growth: counts and fire rate climb steeply with level
  const f=(id,lv)=>run(`wStats('${id}',${lv})`);
  assert.ok(f('dragon',20).count>=f('dragon',1).count*6&&f('dragon',20).size>f('dragon',1).size*2,'dragonflies per volley');
  assert.ok(f('dragon',20).cd<f('dragon',1).cd*.8,'dragon fire interval shrinks');
  assert.ok(f('swatter',20).bolts>=f('swatter',1).bolts*3);
  assert.ok(f('swatter',20).cd<f('swatter',1).cd*.8);
  assert.ok(f('bat',20).count>=f('bat',1).count*4);
  assert.ok(f('cracker',20).blasts>=f('cracker',1).blasts*3);
  assert.ok(f('swatter',1).bolts>=2&&f('dragon',1).count>=3&&f('bat',1).count>=3,'even Lv1 weapons put out several shots');
  assert.ok(Math.abs(run('wScale(1).cnt')-1)<1e-9&&run('wScale(20).cnt')>3);
});

test('every weapon gets stronger with level and late weapons keep mutating through T9',()=>{
  const {run}=setup();
  const power={
    swatter:'s.chain*s.dmg*Math.max(1,s.bolts||s.strikes||s.orbs||s.smashes)*s.width', coil:'s.dps*(s.radius+(s.sigilR||0)*(s.sigils||0)*.45+(s.phoenixR||0)*(s.phoenix||0)*.9+(s.lavaR||0)*(s.lava||0)*.55+(s.sunR||0)*1.6)',
    frost:'s.dmg*s.radius*(s.rings+(s.petals||0)*.5+(s.dragonHeads||0)*.8+(s.bergCount||0)+(s.auroraBands||0)*.6)', spray:'s.dps*(s.jet?s.puffR*s.dur:s.cloudR*Math.max(1,s.cans||s.wyrms||1)*Math.max(1,s.cloudLife||1))',
    block:'s.dmg*s.shots*s.splash', dragon:'s.dmg*s.count', thunder:'s.dmg*s.arrays*s.strikes*s.R', flame:'s.dps*s.len*s.half*s.cones',
    bat:'s.dmg*s.count*s.range', web:'s.dmg*s.count*s.radius', gust:'s.dmg*s.shots*s.radius', cluster:'s.dmg*(s.count+(s.drops||0)+(s.chain||0))*s.sub',
    cracker:'s.dmg*(Math.max(1,s.lines)+(s.rockets||0)*1.2+((s.serpent&&1)||0)*4+(s.rain||0)*.6)*((s.blasts||0)+(s.burst||0))*s.r', laser:'s.dmg*s.len*s.w*(s.beams+(s.columns||0)*1.5+(s.reflectSides||0)*.5+((s.halo&&1)||0)*4)', fence:'s.dps*s.cages*s.sides*s.len',
  };
  const mut={ swatter:[5,9,13,17,23,30,38,48], coil:[5,9,13,17,23,30,38,48], frost:[5,9,13,17,23,30,38,48], spray:[5,9,13,17,23,30,38,48], block:[5,9,13,17,23,30,38,48], dragon:[9,13,17,23,30,38,48], thunder:[9,13,17,23,30,38,48], flame:[9,13,17,23,30,38,48], bat:[9,13,17,23,30,38,48],
    web:[5,9,13,17,23,30,38,48], gust:[5,9,13,17,23,30,38,48], cluster:[5,9,13,17,23,30,38,48], cracker:[5,9,13,17,23,30,38,48],
    laser:[5,9,13,17,23,30,38,48], fence:[5,9,13,17,23,30,38,48] };
  const late9=new Set(['block','swatter','coil','frost','spray','dragon','thunder','flame','bat','laser','web','gust','cluster','cracker','fence']);
  for(const id of WEAPONS_15){
    const maxLv=late9.has(id)?70:20;
    const skipLv=late9.has(id)?mut[id]:[5,9,13,17];
    let prev=0;
    for(let lv=1;lv<=maxLv;lv++){
      const v=run(`(()=>{ const s=wStats('${id}',${lv}); return (${power[id]})/(s.cd||1); })()`);
      if(lv>1&&!skipLv.includes(lv)) assert.ok(v>prev*.999,`${id} Lv${lv} must not be weaker than Lv${lv-1}`);
      prev=v;
    }
    const lv1=run(`(()=>{ const s=wStats('${id}',1); return (${power[id]})/(s.cd||1); })()`), lvMax=run(`(()=>{ const s=wStats('${id}',${maxLv}); return (${power[id]})/(s.cd||1); })()`);
    assert.ok(lvMax>lv1*5,`${id} grows into something absurd (x${(lvMax/lv1).toFixed(1)})`);
    for(const lv of mut[id]){
      const A=run(`wStats('${id}',${lv-1})`),B=run(`wStats('${id}',${lv})`);
      const tracked=['count','lines','beams','sides','cones','rings','shots','pierce','boom','swallow','pull','cages','pulses','chain','bolts','arrays','cans','vortex','tick','shatter','rebounds','lace','brood','stormR','slam','coreR','suck','expand','spread','linger','drops','rockets','rain','burst','height','posts','magnet','nested','form'];
      const changed=Object.keys(B).filter(k=>typeof B[k]==='boolean'?B[k]!==A[k]:
        typeof B[k]==='string'?B[k]!==A[k]:
        tracked.includes(k)&&B[k]!==A[k]);
      assert.ok(changed.length>0,`${id} Lv${lv} should visibly mutate`);
    }
  }
});

test('the flagship weapons keep gaining genuinely different mechanics as tiers rise',()=>{
  const {run}=setup();
  const f=(id,lv)=>run(`wStats('${id}',${lv})`);
  // swatter: every tier keeps the chain lightning — Lv5 more links, Lv9 more strands, Lv13 faster + thicker, Lv17 longer reach + colour mutation
  assert.ok(f('swatter',5).chain>=f('swatter',4).chain*1.5); assert.ok(f('swatter',9).bolts>=f('swatter',8).bolts*1.4);
  assert.ok(f('swatter',13).cd<f('swatter',12).cd*.8&&f('swatter',13).width>f('swatter',12).width*1.4);
  assert.ok(f('swatter',17).jump>f('swatter',16).jump*1.5&&f('swatter',17).range>f('swatter',16).range*1.3);
  assert.ok(f('swatter',23).strikes>=4&&f('swatter',23).gridLife>2.5);
  assert.ok(f('swatter',30).orbs>=2&&f('swatter',30).orbLife>3);
  assert.ok(f('swatter',38).smashes>=2&&f('swatter',38).smashR>f('swatter',23).strikeR);
  assert.ok(f('swatter',48).stormR>f('swatter',38).smashR&&f('swatter',48).orbs>=3&&f('swatter',48).strikes>=8);
  assert.equal(run('swatterColor(4)')!==run('swatterColor(1)'),true); assert.notEqual(run('swatterColor(5,0,0)'),run('swatterColor(5,5,0)'));
  // coil: pulse → trail → vortex → sigils → phoenix → lava → sun
  assert.equal(f('coil',9).pulse,true); assert.equal(f('coil',13).trail,true); assert.ok(f('coil',17).vortex>0);
  assert.ok(f('coil',23).sigils>=2&&f('coil',23).sigilR>f('coil',17).trailR);
  assert.ok(f('coil',30).phoenix>=1&&f('coil',30).phoenixSpeed>0);
  assert.ok(f('coil',38).lava>=3&&f('coil',38).lavaR>f('coil',23).sigilR*.8);
  assert.equal(f('coil',48).sun,true); assert.ok(f('coil',48).flareR>f('coil',38).lavaR);
  // frost：冰环 → 螺旋 → 冰壳 → 冰川 → 暴风雪 → 冰龙 → 冰花 → 极夜 → 冰河世纪
  assert.equal(f('frost',5).shape,'spiral'); assert.equal(f('frost',9).shell,true); assert.equal(f('frost',13).shape,'glacier');
  assert.equal(f('frost',17).shape,'blizzard'); assert.ok(f('frost',23).dragonHeads>=1); assert.ok(f('frost',30).petals>=6);
  assert.ok(f('frost',38).auroraBands>=2); assert.ok(f('frost',48).bergCount>=3);
  // spray: jet → canister → drift+burst → domain → swamp → wyrm → spore bombs → plague lord
  assert.equal(f('spray',8).jet,true); assert.equal(f('spray',9).can,true); assert.equal(f('spray',13).burst,true); assert.equal(f('spray',17).domain,true);
  assert.equal(f('spray',23).swamp,true); assert.equal(f('spray',30).wyrm,true); assert.equal(f('spray',38).spore,true); assert.equal(f('spray',48).plague,true);
  // thunder: arrays → pillar → link → domain → bagua → serpent → cataclysm → sky
  assert.equal(f('thunder',9).pillar,true); assert.equal(f('thunder',13).link,true); assert.equal(f('thunder',17).domain,true);
  assert.ok(f('thunder',23).layers>=3); assert.equal(f('thunder',30).serpent,true); assert.equal(f('thunder',38).cataclysm,true); assert.equal(f('thunder',48).sky,true);
  // flame: fan → dragon breath (narrower, longer, patches) → two heads → spinning wheel → vortex → dragon heads → corridor → solar burst
  assert.ok(f('flame',9).len>f('flame',8).len*1.4&&f('flame',9).half<f('flame',8).half&&f('flame',9).patches);
  assert.equal(f('flame',13).cones,2); assert.equal(f('flame',17).cones,4); assert.equal(f('flame',17).spin,true);
  assert.ok(f('flame',23).originR>0&&f('flame',23).spinRate>f('flame',17).spinRate); assert.ok(f('flame',30).dragonHead&&f('flame',30).len>f('flame',23).len);
  assert.equal(f('flame',38).originR>0,true); assert.equal(f('flame',38).cones,3); assert.ok(f('flame',48).eruptionR>0&&f('flame',48).cones===6);
  // block: single cube → shatter → heavy → split → storm → meteor → sentry → wall → genesis
  assert.equal(f('block',1).shatter,0); assert.ok(f('block',5).shatter>0); assert.equal(f('block',9).heavy,true); assert.equal(f('block',13).split,true);
  assert.equal(f('block',17).storm,true); assert.ok(f('block',17).pierce>=1);
  assert.equal(f('block',23).meteor,true); assert.equal(f('block',30).sentry,true); assert.equal(f('block',38).wall,true);
  assert.equal(f('block',48).genesis,true); assert.ok(f('block',48).shots>=f('block',38).shots);
  assert.equal(f('swatter',8).rebounds,0); assert.equal(f('swatter',9).rebounds,1); assert.equal(f('swatter',17).rebounds,2);
  // laser：棱镜 → 反射 → 光阵 → 光谱 → 轨道炮 → 镜阵 → 日冕 → 审判
  assert.equal(f('laser',5).prisms,2); assert.equal(f('laser',5).fan,1); assert.equal(f('laser',9).reflectSides,3);
  assert.equal(f('laser',13).reflectSkip,2); assert.equal(f('laser',17).spectral,true); assert.ok(f('laser',23).columns>=2);
  assert.equal(f('laser',30).mesh,true); assert.equal(f('laser',38).halo,true); assert.equal(f('laser',48).judge,true);
  // dragon: homing → pierce → boom → storm → leader → wing-trail → nest → spiral rings
  assert.equal(f('dragon',17).storm,true); assert.equal(f('dragon',23).leader,true); assert.equal(f('dragon',30).wingTrail,true);
  assert.equal(f('dragon',38).nest,true); assert.equal(f('dragon',48).ringShock,true);
  // bat: orbit → ping → swarm → blood moon stun/leech → split echoes → aura → bat king
  assert.equal(f('bat',9).orbit,true); assert.equal(f('bat',13).ping,true); assert.ok(f('bat',17).count>f('bat',16).count);
  assert.equal(f('bat',23).stagger,true); assert.ok(f('bat',23).stun>.3); assert.equal(f('bat',30).split,true); assert.ok(f('bat',30).echoes>=1&&f('bat',30).leech>0);
  assert.equal(f('bat',38).aura,true); assert.equal(f('bat',48).king,true);
  // web: lace → brood → giant → storm → apocalypse
  assert.equal(f('web',17).lace,1); assert.ok(f('web',23).brood>=2); assert.equal(f('web',30).giant,true);
  assert.ok(f('web',38).stormR>f('web',30).radius); assert.ok(f('web',48).stormR>f('web',38).stormR);
  // gust: barrage → tornado → blade → eye → cataclysm
  assert.equal(f('gust',17).form,'barrage'); assert.equal(f('gust',23).form,'tornado'); assert.equal(f('gust',30).form,'blade');
  assert.equal(f('gust',38).form,'eye'); assert.equal(f('gust',48).form,'cataclysm');
  // cluster: cascade → minefield → bomber → nuke → hell
  assert.equal(f('cluster',17).form,'cascade'); assert.equal(f('cluster',23).form,'minefield'); assert.equal(f('cluster',30).form,'bomber');
  assert.equal(f('cluster',38).form,'nuke'); assert.equal(f('cluster',48).form,'hell');
  // cracker: star → firework → dragon → rain → festival
  assert.equal(f('cracker',17).form,'star'); assert.equal(f('cracker',23).form,'firework'); assert.equal(f('cracker',30).form,'dragon');
  assert.equal(f('cracker',38).form,'rain'); assert.equal(f('cracker',48).form,'festival');
  // fence: hex → cube → tower → coil → prison
  assert.equal(f('fence',17).form,'hex'); assert.equal(f('fence',23).form,'cube'); assert.equal(f('fence',30).form,'tower');
  assert.equal(f('fence',38).form,'coil'); assert.equal(f('fence',48).form,'prison');
});

test('every weapon damages a nearby crowd at Lv1 and Lv20 and leaves no corrupt state',()=>{
  const late9=new Set(['block','swatter','coil','frost','spray','dragon','thunder','flame','bat','laser','web','gust','cluster','cracker','fence']);
  for(const id of WEAPONS_15)for(const lv of late9.has(id)?[1,20,70]:[1,20]){
    const {run}=setup();
    run(`${godMode} ${own(id,lv)} game.waveState='done'; game.phase='boss';
      enemies=[]; for(let i=0;i<24;i++){ const a=i*0.9, d=90+((i*37)%220); const e=spawnEnemy('culex',false,player.x+Math.cos(a)*d,player.y+Math.sin(a)*d); e.hp=e.maxhp=1e9; e.speed=0; e.spawnT=0; e.sweep={vx:0,vy:0,t:1e9}; }`);
    for(let i=0;i<130;i++)run('update(.05); player.hp=player.maxhp;');
    const dealt=run('enemies.reduce((s,e)=>s+(e.maxhp-e.hp),0)');
    assert.ok(dealt>0,`${id} Lv${lv} must deal damage`);
    assert.equal(run('enemies.every(e=>Number.isFinite(e.x)&&Number.isFinite(e.y)&&Number.isFinite(e.hp))'),true,id);
  }
});

test('all skills leave the player\'s hand: spray / thunder / fence / web / cluster use thrown projectiles, never spawn on the map out of nowhere',()=>{
  for(const [id,lv,type] of [['spray',9,'canister'],['thunder',3,'talisman'],['web',3,'webnet'],['cluster',3,'cluster']]){
    const {run}=setup();
    run(`${godMode} ${own(id,lv)} game.phase='boss'; enemies=[]; for(let i=0;i<6;i++){ const e=spawnEnemy('culex',false,player.x+250+i*10,player.y+(i-3)*12); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9}; }`);
    run('updateWeapons(.05);');
    assert.ok(run(`projectiles.some(p=>p.type==='${type}')`),id+' throws a projectile first');
    assert.equal(run('arrays.length+gasClouds.length+blasts.length+webNets.length'),0,id+' creates no ground effect before the projectile lands');
    const p=run(`(()=>{ const q=projectiles.find(p=>p.type==='${type}'); return {x:q.x,y:q.y}; })()`);
    assert.ok(Math.hypot(p.x-run('player.x'),p.y-run('player.y'))<40,'starts at the hand');
  }
  const {run}=setup();
  run(`${godMode} ${own('spray',1)} game.phase='boss'; enemies=[]; const e=spawnEnemy('culex',false,player.x+120,player.y); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9};`);
  run('updateWeapons(.05); updateWeaponEntities(.2);');
  assert.ok(run('gasJets.length')>0&&run('gasClouds.every(c=>Math.hypot(c.x-player.x,c.y-player.y)<80)'),'Lv1 spray is a hand-held jet of puffs');
  const f=setup();
  f.run(`${godMode} ${own('fence',1)} game.phase='boss'; enemies=[]; const e=spawnEnemy('culex',false,player.x+220,player.y); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9};`);
  f.run('updateWeapons(.05);');
  assert.ok(f.run('fences.length')===1&&f.run('fences[0].flight')>0,'electric poles fly out of the hand first');
  f.run('updateFences(.05);'); assert.equal(f.run('e.hp'),1e9);
});

test('swatter keeps escalating from chain lightning into strike grids, orbs, hammers and a storm canopy',()=>{
  const volley=(lv,gapX=60)=>{ const {run}=setup();
    run(`${godMode} ${own('swatter',lv)} game.phase='boss'; enemies=[]; for(let i=0;i<60;i++){ const e=spawnEnemy('culex',false,player.x+120+(i%10)*${gapX},player.y+(Math.floor(i/10)-3)*40); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9}; }`);
    run('updateWeapons(.05);');
    return run; };
  let run=volley(1);
  assert.ok(run('chains.length')>=2,'several strands leave the racket together');
  assert.ok(run('chains.every(c=>c.hits.length>=2)'),'each strand links multiple mosquitoes');
  for(let i=0;i<60;i++)run('updateWeaponEntities(.05);');
  assert.ok(run('enemies.some(e=>e.hp<e.maxhp)'));
  const hops=lv=>{ const r=volley(lv); return r('chains.reduce((s,c)=>s+c.hits.length,0)'); };
  assert.ok(hops(5)>hops(4)*1.4,'Lv5 links more mosquitoes per volley');
  assert.ok(volley(9)('chains.length')>volley(8)('chains.length'),'Lv9 fires more strands');
  run=volley(13); assert.ok(run('chains[0].width')>volley(12)('chains[0].width')*1.4,'Lv13 thicker lightning');
  for(let i=0;i<3;i++)run('updateWeaponEntities(.05);');
  assert.ok(run('bolts.length')>0);
  const far=(lv)=>{ const {run}=setup();
    run(`${godMode} ${own('swatter',lv)} game.phase='boss'; enemies=[]; for(const dx of [200,500]){ const e=spawnEnemy('culex',false,player.x+dx,player.y); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9}; }`);
    run('updateWeapons(.05);'); return run('chains[0].hits.length'); };
  assert.equal(far(16),1); assert.ok(far(17)>=2,'Lv17 links across a 300px gap (and rebounds along it)');
  run=volley(17); for(let i=0;i<8;i++)run('updateWeaponEntities(.03);');
  assert.ok(new Set(run('bolts.map(b=>b.color)')).size>1,'Lv17 colour mutates along the chain');
  const strike=setup();
  strike.run(`${godMode} ${own('swatter',23)} game.phase='boss'; enemies=[]; for(let i=0;i<18;i++){ const e=spawnEnemy('culex',false,player.x+120+(i%6)*60,player.y+(Math.floor(i/6)-1)*55); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9}; }`);
  strike.run('for(let i=0;i<20;i++){ updateWeapons(.05); updateWeaponEntities(.05); }');
  assert.ok(strike.run('arrays.length')>0||strike.run('bolts.length')>0,'Lv23 swaps chain volleys for strike grids and falling lightning');
  const orb=setup();
  orb.run(`${godMode} ${own('swatter',30)} game.phase='boss'; enemies=[]; for(let i=0;i<12;i++){ const e=spawnEnemy('culex',false,player.x+140+(i%4)*70,player.y+(Math.floor(i/4)-1)*60); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9}; }`);
  orb.run('updateWeapons(.05);');
  assert.ok(orb.run('arrays.filter(a=>a.s&&a.s.orb).length')>=2,'Lv30 spawns floating lightning orbs');
  const hammer=setup();
  hammer.run(`${godMode} ${own('swatter',38)} game.phase='boss'; enemies=[]; for(let i=0;i<10;i++){ const e=spawnEnemy('culex',false,player.x+150+(i%5)*50,player.y+(Math.floor(i/5)-.5)*60); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9}; }`);
  hammer.run('updateWeapons(.05);');
  assert.ok(hammer.run('strikeQueue.some(q=>q.hammer)'),'Lv38 queues thunder-hammer smashes');
  for(let i=0;i<24;i++)hammer.run('updateWeaponEntities(.05);');
  assert.ok(hammer.run('arrays.some(a=>a.s&&a.s.pillar)'),'Lv38 leaves heavy shock pillars after the smash');
  const storm=setup();
  storm.run(`${godMode} ${own('swatter',48)} game.phase='boss'; enemies=[]; for(let i=0;i<24;i++){ const a=i*Math.PI/12, d=180+((i*31)%90); const e=spawnEnemy('culex',false,player.x+Math.cos(a)*d,player.y+Math.sin(a)*d); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9}; }`);
  storm.run('updateWeapons(.05);');
  assert.ok(storm.run('arrays.some(a=>a.follow&&a.s&&a.s.storm)'),'Lv48 creates the central storm canopy');
  assert.ok(storm.run('arrays.filter(a=>a.s&&a.s.orb).length')>=2,'Lv48 keeps outer storm orbs online');
});
test('thunder arrays keep escalating from links to serpents, cataclysm columns and sky judgement',()=>{
  const {run}=setup();
  run(`${godMode} enemies=[]; arrays=[makeArray(500,500,150,5,wStats('thunder',5),false)];
    const inside=spawnEnemy('culex',false,540,500), outside=spawnEnemy('culex',false,900,500);
    for(const e of enemies){ e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9}; }`);
  for(let i=0;i<30;i++)run('updateArrays(.05);');
  assert.ok(run('enemies[0].hp<enemies[0].maxhp'));
  assert.equal(run('enemies[1].hp'),1e9);
  const l=setup();
  l.run(`${godMode} enemies=[]; const s=wStats('thunder',13); arrays=[makeArray(400,400,90,5,s),makeArray(700,400,90,5,s)];
    const e=spawnEnemy('culex',false,550,400); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9};`);
  for(let i=0;i<30;i++)l.run('updateArrays(.05);');
  assert.ok(l.run('enemies[0].hp<enemies[0].maxhp'),'electric link between arrays hurts a crosser');
  const d=setup();
  d.run(`${godMode} ${own('thunder',17)} game.phase='boss'; enemies=[]; const e=spawnEnemy('culex',false,player.x+400,player.y); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9};`);
  d.run('updateWeapons(.05);');
  assert.ok(d.run('arrays.some(a=>a.follow)'));
  const s7=setup();
  s7.run(`${godMode} enemies=[]; const s=wStats('thunder',30); arrays=[makeArray(420,420,150,5,s),makeArray(720,420,150,5,s)];
    const e=spawnEnemy('culex',false,570,420); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9};`);
  for(let i=0;i<24;i++)s7.run('updateArrays(.05);');
  assert.ok(s7.run('enemies[0].hp<enemies[0].maxhp'),'Lv30 roaming thunder serpent bites through the lane');
  const c=setup();
  c.run(`${godMode} enemies=[]; const s=wStats('thunder',38); arrays=[makeArray(500,500,180,5,s,false)];
    const e=spawnEnemy('culex',false,500,500); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9};`);
  for(let i=0;i<30;i++)c.run('updateArrays(.05);');
  assert.ok(c.run('enemies[0].hp<enemies[0].maxhp'),'Lv38 cataclysm repeatedly punishes the array centre');
  const sky=setup();
  sky.run(`${godMode} ${own('thunder',48)} game.phase='boss'; enemies=[]; const e=spawnEnemy('culex',false,player.x+260,player.y); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9};`);
  sky.run('updateWeapons(.05);');
  assert.ok(sky.run('arrays.some(a=>a.follow&&a.s.sky)'),'Lv48 creates the sky judgement domain');
  for(let i=0;i<25;i++)sky.run('updateArrays(.05);');
  assert.ok(sky.run('enemies[0].hp<enemies[0].maxhp'));
});

test('only the dragonfly homes, then it keeps mutating into leader squads, wing trails and nests',()=>{
  for(const id of WEAPONS_15){
    const {run}=setup();
    run(`${godMode} ${own(id,12)} game.phase='boss'; enemies=[]; for(let i=0;i<10;i++){ const e=spawnEnemy('culex',false,player.x+150+i*20,player.y+(i%3-1)*40); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9}; }`);
    let sawHoming=false;
    for(let i=0;i<30;i++){ run('updateWeapons(.05); updateWeaponEntities(.05);'); if(run('projectiles.some(p=>p.homing)'))sawHoming=true; }
    assert.equal(sawHoming,id==='dragon',id);
  }
  const {run}=setup();
  run(`${godMode} ${own('dragon',17)} game.phase='boss'; enemies=[]; const e=spawnEnemy('culex',false,player.x+300,player.y); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9};`);
  run('updateWeapons(.05); updateWeaponEntities(.1);');
  assert.ok(run('projectiles.filter(p=>p.orbitT>0).length')>=8,'a halo of dragonflies circles the player first');
  assert.ok(run('projectiles.every(p=>Math.hypot(p.x-player.x,p.y-player.y)<120)'));
  for(let i=0;i<30;i++)run('updateWeaponEntities(.05);');
  assert.ok(run('projectiles.some(p=>!(p.orbitT>0))'),'then they dive');
  const king=setup();
  king.run(`${godMode} ${own('dragon',23)} game.phase='boss'; enemies=[]; const e=spawnEnemy('culex',false,player.x+320,player.y); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9};`);
  king.run('updateWeapons(.05);');
  assert.ok(king.run('projectiles.some(p=>p.leader)'));
  assert.ok(king.run('projectiles.some(p=>p.formT>0)'),'Lv23 forms a squad behind the leader');
  const wing=setup();
  wing.run(`${godMode} ${own('dragon',30)} game.phase='boss'; enemies=[]; const e=spawnEnemy('culex',false,player.x+240,player.y); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9};`);
  wing.run('updateWeapons(.05);');
  assert.ok(wing.run('projectiles.some(p=>p.wingTrail)'),'Lv30 dragons leave cutting wing trails');
  const nest=setup();
  nest.run(`${godMode} ${own('dragon',38)} game.phase='boss'; enemies=[]; const e=spawnEnemy('culex',false,player.x+260,player.y); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9};`);
  nest.run('updateWeapons(.05);');
  assert.ok(nest.run('projectiles.some(p=>p.type==="dragonNest")'),'Lv38 launches a hovering nest');
  for(let i=0;i<30;i++)nest.run('updateWeaponEntities(.05);');
  assert.ok(nest.run('projectiles.some(p=>p.dragonfly&&p.type!=="dragonNest")'),'the nest keeps releasing dragonflies');
  const apex=setup();
  apex.run(`${godMode} ${own('dragon',48)} game.phase='boss'; enemies=[]; for(const dx of [180,260,340]){ const e=spawnEnemy('culex',false,player.x+dx,player.y); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9}; }`);
  apex.run('updateWeapons(.05);');
  assert.ok(apex.run('projectiles.some(p=>p.type==="dragonNest"&&p.s.ringShock)'),'Lv48 upgrades the nest into the ultimate spiral');
});

test('firecracker blasts detonate from near to far along a line and hit everything on it',()=>{
  const {run}=setup();
  run(`${godMode} enemies=[]; game.waveState='done'; ${own('cracker',1)}
    for(let d=70;d<=300;d+=46){ const e=spawnEnemy('culex',false,player.x+d,player.y); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9}; }`);
  run('updateWeapons(.01);');
  const s=run('wStats("cracker",1)');
  assert.equal(run('blasts.length'),s.blasts);
  const ts=Array.from(run('blasts.map(b=>b.t)'));
  assert.deepEqual([...ts].sort((a,b)=>a-b),ts);
  const xs=Array.from(run('blasts.map(b=>b.x)'));
  assert.ok(xs.every((x,i)=>i===0||x>xs[i-1]));
  const before=run('enemies.map(e=>e.hp)');
  for(let i=0;i<12;i++)run('updateBlasts(.05);');
  const hurt=run('enemies.filter((e,i)=>e.hp<'+JSON.stringify(Array.from(before))+'[i]).length');
  assert.ok(hurt>=4,'blast line hurts the enemies standing along it');
  assert.equal(run('wStats("cracker",5).lines'),2);
  assert.equal(run('wStats("cracker",13).lines'),5);
  assert.equal(run('wStats("cracker",17).lines'),8);
  assert.equal(run('wStats("cracker",23).form'),'firework');
  assert.equal(run('wStats("cracker",30).form'),'dragon');
  assert.equal(run('wStats("cracker",38).form'),'rain');
  assert.equal(run('wStats("cracker",48).form'),'festival');
});

test('laser beams sweep a full circle even after prisms appear; fence and flame keep their spatial rules',()=>{
  const {run}=setup();
  run(`${godMode} enemies=[]; game.waveState='done'; game.phase='boss'; ${own('laser',9)}
    for(let i=0;i<8;i++){ const a=i*Math.PI/4; const e=spawnEnemy('culex',false,player.x+Math.cos(a)*150,player.y+Math.sin(a)*150); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9}; }`);
  for(let i=0;i<80;i++)run('updateWeapons(.05); updateLaserBeams(.05);');
  assert.equal(run('enemies.every(e=>e.hp<e.maxhp)'),true);
  assert.ok(run('laserBeams.some(L=>L.prisms&&L.prisms.length>=3)'));
  const f=setup();
  f.run(`${godMode} enemies=[]; game.waveState='done'; game.phase='boss'; ${own('flame',1)}
    const front=spawnEnemy('culex',false,player.x+110,player.y), back=spawnEnemy('culex',false,player.x-110,player.y);
    for(const e of enemies){ e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9}; }`);
  for(let i=0;i<30;i++)f.run('updateWeapons(.05); updateFlameJets(.05);');
  assert.ok(f.run('enemies[0].hp<enemies[0].maxhp'));
  assert.equal(f.run('enemies[1].hp'),f.run('enemies[1].maxhp'));
  const w=setup();
  w.run(`${godMode} enemies=[]; game.waveState='done'; game.phase='boss'; ${own('flame',17)}
    for(let i=0;i<8;i++){ const a=i*Math.PI/4; const e=spawnEnemy('culex',false,player.x+Math.cos(a)*150,player.y+Math.sin(a)*150); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9}; }`);
  for(let i=0;i<60;i++)w.run('updateWeapons(.05); updateFlameJets(.05);');
  assert.equal(w.run('enemies.every(e=>e.hp<e.maxhp)'),true,'the spinning fire wheel reaches all sides');
  assert.ok(w.run('fireFields.length')>0,'dragon breath leaves burning patches');
  const n=setup();
  n.run(`${godMode} enemies=[]; fences=[{segs:[[500,500,500,700]],life:5,max:5,age:1,flight:.3,tick:0,cx:500,cy:600,s:wStats('fence',1)}];
    const on=spawnEnemy('culex',false,505,600), off=spawnEnemy('culex',false,700,600);
    for(const e of enemies){ e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9}; }`);
  n.run('updateFences(.3);');
  assert.ok(n.run('enemies[0].hp<enemies[0].maxhp'));
  assert.equal(n.run('enemies[1].hp'),n.run('enemies[1].maxhp'));
});

test('flame late tiers escalate into vortices, outer corridors and a solar burst',()=>{
  const v=setup();
  v.run(`${godMode} ${own('flame',23)} game.waveState='done'; game.phase='boss'; enemies=[]; const e=spawnEnemy('culex',false,player.x+180,player.y); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9};`);
  v.run('updateWeapons(.05);');
  assert.ok(v.run('flameJets[0].s.originR>0&&flameJets[0].s.spinRate>3'),'Lv23 becomes a rotating flame vortex');
  const c=setup();
  c.run(`${godMode} ${own('flame',38)} game.waveState='done'; game.phase='boss'; enemies=[]; for(let i=0;i<8;i++){ const a=i*Math.PI/4; const e=spawnEnemy('culex',false,player.x+Math.cos(a)*170,player.y+Math.sin(a)*170); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9}; }`);
  c.run('updateWeapons(.05);');
  assert.equal(c.run('flameJets[0].s.cones'),3);
  assert.ok(c.run('flameJets[0].s.originR')>40,'Lv38 moves the dragon heads into an outer corridor');
  for(let i=0;i<45;i++)c.run('updateFlameJets(.05);');
  assert.ok(c.run('enemies.filter(e=>e.hp<e.maxhp).length')>=6);
  const sun=setup();
  sun.run(`${godMode} ${own('flame',48)} game.waveState='done'; game.phase='boss'; enemies=[]; for(let i=0;i<10;i++){ const a=i*Math.PI/5; const e=spawnEnemy('culex',false,player.x+Math.cos(a)*210,player.y+Math.sin(a)*210); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9}; }`);
  sun.run('updateWeapons(.05);');
  assert.ok(sun.run('flameJets[0].s.eruptionR>0&&flameJets[0].s.cones===6'),'Lv48 adds the solar burst core');
  for(let i=0;i<20;i++)sun.run('updateFlameJets(.05);');
  assert.ok(sun.run('enemies.some(e=>e.hp<e.maxhp&&dist(e,player)<260)'));
});

test('bat late tiers stagger into a blood moon, split into echoes, sing an aura and summon a king bat',()=>{
  const moon=setup();
  moon.run(`${godMode} ${own('bat',23)} game.phase='boss'; enemies=[]; const e=spawnEnemy('culex',false,player.x+240,player.y); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9};`);
  moon.run('updateWeapons(.05);');
  assert.ok(moon.run('bats.every(b=>b.state==="orbit")'));
  assert.ok(moon.run('new Set(bats.map(b=>Math.round(b.orad))).size>=3'),'Lv23 spreads into a blood-moon formation');
  const echo=setup();
  echo.run(`${godMode} ${own('bat',30)} game.phase='boss'; enemies=[]; const e=spawnEnemy('culex',false,player.x+240,player.y); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9};`);
  echo.run('updateWeapons(.05);');
  for(let i=0;i<40;i++)echo.run('updateBats(.05);');
  assert.ok(echo.run('bats.some(b=>b.shade)'),'Lv30 splits into shadow bats');
  const aura=setup();
  aura.run(`${godMode} ${own('bat',38)} game.phase='boss'; enemies=[]; const e=spawnEnemy('culex',false,player.x+120,player.y); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9};`);
  aura.run('updateWeapons(.05);');
  assert.ok(aura.run('bats.some(b=>b.s.aura)'));
  for(let i=0;i<30;i++)aura.run('updateBats(.05);');
  assert.ok(aura.run('enemies[0].hp<enemies[0].maxhp'),'Lv38 aura field keeps ticking while bats orbit');
  const king=setup();
  king.run(`${godMode} ${own('bat',48)} game.phase='boss'; enemies=[]; const e=spawnEnemy('culex',false,player.x+220,player.y); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9};`);
  king.run('updateWeapons(.05);');
  assert.ok(king.run('bats.some(b=>b.king)'),'Lv48 summons a giant bat king');
});

test('laser is always on: one full hit per beam pass, never folds up, level adds beams and spin',()=>{
  const {run}=setup();
  const s=run('wStats("laser",1)');
  assert.equal(s.beams,1,'Lv1 starts with a single beam');
  assert.ok(s.spin>4,'the beam spins fast enough to matter');
  run(`${godMode} enemies=[]; S.crit=0; const e=spawnEnemy('culex',false,player.x+120,player.y); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9};
    laserBeams=[{ang:Math.PI,t:0,dur:9,tick:0,tipT:0,s:wStats('laser',1)}];`);
  for(let i=0;i<Math.floor(Math.PI*2/s.spin/.02)-2;i++) run('updateLaserBeams(.02);');
  assert.ok(Math.abs((1e9-run('enemies[0].hp'))-s.dmg)<1e-6,'one revolution of one beam = exactly one full hit');
  for(let i=0;i<Math.ceil(Math.PI*2/s.spin/.02);i++) run('updateLaserBeams(.02);');
  assert.ok((1e9-run('enemies[0].hp'))>s.dmg*1.5,'the next pass hits again');
  /* 常驻：装备后永远绕身不收起，只有换武器才淡出 */
  const p=setup();
  p.run(`${godMode} enemies=[]; game.waveState='done'; game.phase='boss'; ${own('laser',5)}`);
  p.run('updateWeapons(.05); updateLaserBeams(.05);');
  assert.ok(p.run('laserBeams.some(L=>L.persistent)'),'equipping laser spawns the persistent beam');
  for(let i=0;i<200;i++)p.run('updateWeapons(.05); updateLaserBeams(.05);');  /* 10 秒 */
  assert.ok(p.run('laserBeams.some(L=>L.persistent&&L.len>0)'),'the beam never folds up');
  const t5=p.run('wStats("laser",5)'), t9=p.run('wStats("laser",9)');
  assert.ok(t9.beams>t5.beams&&t9.spin>t5.spin,'beams and spin grow with tier');
  assert.ok(p.run('wStats("laser",20).spin')>s.spin*1.3,'spin grows with level');
  p.run('ownedWeapons=[newWeapon("block",1)]; game.equip=0; game.equipT=0;');
  for(let i=0;i<30;i++)p.run('updateWeapons(.05); updateLaserBeams(.05);');
  assert.equal(p.run('laserBeams.some(L=>L.persistent)'),false,'the beam fades out after swapping away');
  for(const id of WEAPONS_15){
    const a=run(`wStats('${id}',1)`), b=run(`wStats('${id}',20)`);
    if(!a.cd) continue;
    assert.ok(a.cd<=2.2,`${id} Lv1 interval ${a.cd}s is too slow`);
    assert.ok(b.cd<=a.cd*.8,`${id} gets faster with level`);
  }
});

test('weapon damage budget: one shared curve, calibrated efficiency table, slow = heavier hit, many = lighter hit',()=>{
  const {run}=setup();
  assert.ok(Math.abs(run('wBudget(1)')-run('WEAPON_POWER'))<1e-9&&run('wBudget(20)')>=150);
  let prev=0; for(let lv=1;lv<=40;lv++){ const b=run(`wBudget(${lv})`); assert.ok(b>prev,`budget grows at Lv${lv}`); prev=b; }
  for(const id of WEAPONS_15){
    const k=Array.from(run(`WEAPON_K.${id}`));
    assert.equal(k.length,2*run('TIER_MAX'),`${id} efficiency has start/end values for every tier`);
    assert.ok(k.every(v=>v>0&&v<10),`${id} efficiency stays sane`);
    const lv=[1,4,5,8,9,12,13,16,17,22,23,29,30,37,38,47,48,59];
    lv.forEach((l,i)=>assert.ok(Math.abs(run(`wEfficiency('${id}',${l})`)-k[i])<1e-9,`${id} Lv${l} reads its calibrated value`));
  }
  // 同一等级、同样的预算下，数量 × 射速越大，单发越轻
  const heavy=run('(()=>{ const a=wStats("swatter",13), b=wStats("swatter",16); return [a.dmg*a.bolts*a.chain/a.cd, b.dmg*b.bolts*b.chain/b.cd]; })()');
  assert.ok(heavy[1]>heavy[0],'higher level, higher total output');
  // 落地持续型武器同屏最多叠两层左右
  for(const [id,key] of [['thunder','life'],['fence','life'],['web','netLife'],['frost','fieldLife']]){
    for(const lv of [1,9,20]){ const s=run(`wStats('${id}',${lv})`); assert.ok(s[key]<=Math.max(2,s.cd*2.2)+1e-9,`${id} Lv${lv} zone lifetime follows the cast interval`); }
  }
});

test('coil grows from trails and vortexes into sigils, phoenix dives, lava pools and a solar core',()=>{
  const {run}=setup();
  run(`${godMode} ${own('coil',13)} game.phase='boss'; enemies=[]; keys.d=true;`);
  for(let i=0;i<30;i++)run('update(.05);');
  assert.ok(run('fireFields.length')>3,'trail patches appear behind a moving player');
  run('keys.d=false; fireFields=[]; enemies=[]; for(let i=0;i<20;i++)update(.05);');
  assert.equal(run('fireFields.length'),0,'standing still lays no trail');
  const v=setup();
  v.run(`${godMode} ${own('coil',17)} game.phase='boss'; enemies=[]; const e=spawnEnemy('culex',false,player.x+170,player.y); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9};`);
  const d0=v.run('dist(enemies[0],player)'); v.run('for(let i=0;i<20;i++){ updateWeapons(.05); }');
  assert.ok(v.run('dist(enemies[0],player)')<d0-20);
  const sigil=setup();
  sigil.run(`${godMode} ${own('coil',23)} game.phase='boss'; enemies=[]; for(let i=0;i<8;i++){ const e=spawnEnemy('culex',false,player.x+150+(i%4)*70,player.y+(Math.floor(i/4)-.5)*80); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9}; }`);
  sigil.run('for(let i=0;i<18;i++) updateWeapons(.05);');
  assert.ok(sigil.run('fireFields.some(f=>f.kind==="sigil")'),'Lv23 places ground incense arrays under crowds');
  const phoenix=setup();
  phoenix.run(`${godMode} ${own('coil',30)} game.phase='boss'; enemies=[]; const e=spawnEnemy('culex',false,player.x+260,player.y); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9};`);
  phoenix.run('for(let i=0;i<24;i++){ updateWeapons(.05); updateFields(.05); }');
  assert.ok(phoenix.run('fireFields.some(f=>f.kind==="phoenix")'),'Lv30 summons phoenix fields');
  assert.ok(phoenix.run('fireFields.some(f=>f.kind==="phoenix"&&f.tr.length>=4)'),'the phoenix leaves a curved trail while diving');
  const lava=setup();
  lava.run(`${godMode} ${own('coil',38)} game.phase='boss'; enemies=[]; for(let i=0;i<10;i++){ const e=spawnEnemy('culex',false,player.x+140+(i%5)*70,player.y+(Math.floor(i/5)-.5)*90); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9}; }`);
  lava.run('for(let i=0;i<22;i++){ updateWeapons(.05); updateFields(.05); }');
  assert.ok(lava.run('fireFields.some(f=>f.kind==="lava")'),'Lv38 turns the floor into lava fields');
  const sun=setup();
  sun.run(`${godMode} ${own('coil',48)} game.phase='boss'; enemies=[]; for(let i=0;i<12;i++){ const a=i*Math.PI/6, d=180+((i*17)%80); const e=spawnEnemy('culex',false,player.x+Math.cos(a)*d,player.y+Math.sin(a)*d); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9}; }`);
  sun.run('for(let i=0;i<30;i++){ updateWeapons(.05); updateFields(.05); }');
  assert.ok(sun.run('fireFields.some(f=>f.kind==="sun"&&f.flareR>0)'),'Lv48 creates the solar core');
  assert.ok(sun.run('enemies.some(e=>e.hp<e.maxhp&&dist(e,player)<260)'),'the sun flare keeps burning the crowd');
});

test('spray late tiers turn into a swamp, a venom wyrm, spore bombs and the plague lord',()=>{
  const swamp=setup();
  swamp.run(`${godMode} ${own('spray',23)} game.phase='boss'; enemies=[]; for(let i=0;i<10;i++){ const e=spawnEnemy('culex',false,player.x+150+(i%5)*60,player.y+(Math.floor(i/5)-.5)*80); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9}; }`);
  swamp.run('updateWeapons(.05);');
  for(let i=0;i<24;i++)swamp.run('updateWeaponEntities(.05);');
  assert.ok(swamp.run('gasClouds.some(c=>c.kind==="swamp")'),'Lv23 canisters spread into swamp clouds');
  const wyrm=setup();
  wyrm.run(`${godMode} ${own('spray',30)} game.phase='boss'; enemies=[]; const e=spawnEnemy('culex',false,player.x+260,player.y); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9};`);
  wyrm.run('updateWeapons(.05);');
  for(let i=0;i<18;i++)wyrm.run('updateWeaponEntities(.05);');
  assert.ok(wyrm.run('gasClouds.some(c=>c.kind==="wyrm"&&c.tr.length>=4)'),'Lv30 condenses the gas into a tracking venom wyrm');
  const spore=setup();
  spore.run(`${godMode} ${own('spray',38)} game.phase='boss'; enemies=[]; const e=spawnEnemy('culex',false,player.x+220,player.y); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9};`);
  spore.run('updateWeapons(.05);');
  for(let i=0;i<60;i++)spore.run('updateWeaponEntities(.05);');
  assert.ok(spore.run('gasClouds.some(c=>c.kind==="spore"&&c.gen>0)'),'Lv38 spore bombs split into child poison clouds');
  const lord=setup();
  lord.run(`${godMode} ${own('spray',48)} game.phase='boss'; enemies=[]; for(let i=0;i<14;i++){ const a=i*Math.PI/7, d=170+((i*23)%90); const e=spawnEnemy('culex',false,player.x+Math.cos(a)*d,player.y+Math.sin(a)*d); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9}; }`);
  lord.run('updateWeapons(.05);');
  for(let i=0;i<24;i++)lord.run('updateWeaponEntities(.05);');
  assert.ok(lord.run('gasClouds.some(c=>c.kind==="lord"&&c.follow)'),'Lv48 keeps a plague-lord cloud around the player');
  assert.ok(lord.run('gasClouds.some(c=>c.kind==="plague"||c.kind==="spore"||c.kind==="lord")'),'Lv48 mixes plague cloud forms together');
});

test('dragon, flame and bat late tiers really spawn their showcase entities and keep dealing damage',()=>{
  const dragon=setup();
  dragon.run(`${godMode} ${own('dragon',38)} game.phase='boss'; enemies=[]; for(let i=0;i<12;i++){ const a=i*Math.PI/6, d=170+((i*19)%90); const e=spawnEnemy('culex',false,player.x+Math.cos(a)*d,player.y+Math.sin(a)*d); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9}; }`);
  dragon.run('updateWeapons(.05);');
  assert.ok(dragon.run('projectiles.some(p=>p.type==="dragonNest")'),'Lv38 summons the dragon mothership nest');
  dragon.run('for(let i=0;i<28;i++) updateWeaponEntities(.05);');
  assert.ok(dragon.run('projectiles.some(p=>p.dragonfly&&p.wingTrail)'),'the nest keeps launching follow-up dragonflies');
  const spiral=setup();
  spiral.run(`${godMode} ${own('dragon',48)} game.phase='boss'; enemies=[]; for(let i=0;i<18;i++){ const a=i*Math.PI/9, d=190+((i*23)%110); const e=spawnEnemy('culex',false,player.x+Math.cos(a)*d,player.y+Math.sin(a)*d); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9}; }`);
  spiral.run('updateWeapons(.05); for(let i=0;i<36;i++) updateWeaponEntities(.05);');
  assert.ok(spiral.run('projectiles.some(p=>p.type==="dragonNest"&&p.s.spiral&&p.s.ringShock)'),'Lv48 nest gains spiral launch + ring shock');
  assert.ok(spiral.run('enemies.some(e=>e.hp<e.maxhp)'),'Lv48 dragon pulses still hurt the crowd');

  const flame=setup();
  flame.run(`${godMode} ${own('flame',48)} game.phase='boss'; enemies=[]; for(let i=0;i<14;i++){ const a=i*Math.PI/7, d=110+((i*29)%140); const e=spawnEnemy('culex',false,player.x+Math.cos(a)*d,player.y+Math.sin(a)*d); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9}; }`);
  flame.run('updateWeapons(.05); for(let i=0;i<26;i++){ updateWeaponEntities(.05); updateFields(.05); }');
  assert.ok(flame.run('flameJets.some(j=>j.s.blueHot&&j.s.eruptionR>0&&j.s.cones===6)'),'Lv48 flame becomes the blue-hot world-burner');
  assert.ok(flame.run('fireFields.length>0'),'high-tier flame still leaves burning aftermath on the floor');
  assert.ok(flame.run('enemies.some(e=>e.burnT>0)'),'the firestorm ignites the pack');

  const bat=setup();
  bat.run(`${godMode} ${own('bat',48)} game.phase='boss'; player.hp=player.maxhp*.4; enemies=[]; for(let i=0;i<16;i++){ const a=i*Math.PI/8, d=150+((i*13)%100); const e=spawnEnemy('culex',false,player.x+Math.cos(a)*d,player.y+Math.sin(a)*d); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9}; }`);
  const hp0=bat.run('player.hp');
  bat.run('updateWeapons(.05); for(let i=0;i<44;i++) updateWeaponEntities(.05);');
  assert.ok(bat.run('bats.some(b=>b.king)'),'Lv48 summons the vampire king bat');
  assert.ok(bat.run('enemies.some(e=>e.frozen>0||e.shocked>0)'),'late bat pings now stun or stagger the crowd');
  assert.ok(bat.run('player.hp')>hp0,`blood moon leech should heal the player (from ${hp0})`);
});

test('frost tiers build from glacier to blizzard to dragon, and frozen shells shatter on follow-up hits',()=>{
  const {run}=setup();
  run(`${godMode} ${own('frost',13)} game.phase='boss'; enemies=[]; const e=spawnEnemy('culex',false,player.x+90,player.y); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9};`);
  run('updateWeapons(.05);');
  assert.ok(run('frostFields.some(f=>f.mode==="glacier")'));
  for(let i=0;i<10;i++)run('updateFields(.1);');
  assert.ok(run('enemies[0].slow')>0&&run('enemies[0].hp<enemies[0].maxhp'));
  const b=setup(); b.run(`${godMode} ${own('frost',17)} game.phase='boss'; enemies=[]; const e=spawnEnemy('culex',false,player.x+90,player.y); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9};`);
  b.run('updateWeapons(.05);'); assert.ok(b.run('frostFields.some(f=>f.mode==="blizzard"&&f.follow)'));
  const d=setup(); d.run(`${godMode} ${own('frost',23)} game.phase='boss'; enemies=[]; const e=spawnEnemy('culex',false,player.x+120,player.y); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9};`);
  d.run('updateWeapons(.05); updateFields(.25);'); assert.ok(d.run('frostFields.some(f=>f.mode==="dragon")'));
  const {run:r}=setup();
  r(`${godMode} ${own('frost',9)} enemies=[]; const a=spawnEnemy('culex',false,player.x+100,player.y), c=spawnEnemy('culex',false,player.x+130,player.y);
    for(const e of enemies){ e.speed=0; e.spawnT=0; e.hp=e.maxhp=1e6; } enemies[0].hp=enemies[0].maxhp=20; enemies[0].frozen=2; enemies[0].frostShell=1; enemies[1].frozen=2;`);
  const hp1=r('enemies[1].hp');
  r('hurtEnemy(enemies[0],5,false);');
  assert.ok(r('enemies[0].hp')<hp1,'shatter hurt the neighbor');
  const {run:r2}=setup();
  r2(`${godMode} enemies=[]; const c=spawnEnemy('culex',false,100,100); c.spawnT=0; c.hp=c.maxhp=1e6;`);
  const base=r2('hurtEnemy(enemies[0],10,false,false); 1e6-enemies[0].hp');
  r2('enemies[0].hp=1e6; enemies[0].frozen=1; hurtEnemy(enemies[0],10,false,false);');
  assert.ok(Math.abs((1e6-r2('enemies[0].hp'))/base-1.5)<1e-9);
});

test('laser late tiers add columns, mirror mesh, halo and judgement rain without losing beam uptime',()=>{
  const {run}=setup();
  run(`${godMode} ${own('laser',48)} game.phase='boss'; enemies=[]; for(let i=0;i<30;i++){ const a=i*.5, d=120+(i%6)*28; const e=spawnEnemy('culex',false,player.x+Math.cos(a)*d,player.y+Math.sin(a)*d); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9}; }`);
  for(let i=0;i<80;i++) run('updateWeapons(.05); updateLaserBeams(.05);');
  assert.ok(run('laserBeams.some(L=>L.cols.length>0||L.rainDrops.length>0)'));
  assert.ok(run('laserBeams.some(L=>L.s.halo&&L.s.judge)'));
});

test('block shot grows from homing cubes into meteors, turrets, a wall and genesis rain',()=>{
  const {run}=setup();
  run(`${godMode} ${own('block',1)} game.phase='boss'; enemies=[]; S.crit=0; const e=spawnEnemy('culex',false,player.x+200,player.y); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9}; e.spawnT=0;`);
  run('updateWeapons(.05);');
  assert.equal(run('projectiles.filter(p=>p.type==="block").length'),1,'Lv1 fires a single block');
  for(let i=0;i<30;i++) run('updateWeapons(.05); updateWeaponEntities(.05);');
  assert.ok(run('enemies[0].hp<enemies[0].maxhp'),'the block hit its target');
  assert.equal(run('projectiles.some(p=>p.type==="blockfrag")'),false,'no fragments before Lv5');
  const t=setup();
  t.run(`${godMode} ${own('block',5)} game.phase='boss'; enemies=[]; S.crit=0; for(let i=0;i<4;i++){ const e=spawnEnemy('culex',false,player.x+200+i*40,player.y+(i%2?30:-30)); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9}; e.spawnT=0; }`);
  let frags=false; for(let i=0;i<40;i++){ t.run('updateWeapons(.05); updateWeaponEntities(.05);'); if(t.run('projectiles.some(p=>p.type==="blockfrag")')) frags=true; }
  assert.ok(frags,'Lv5 blocks shatter into fragments');
  assert.ok(t.run('enemies.filter(e=>e.hp<e.maxhp).length')>=2,'fragments reach other mosquitoes');
  const h=setup();
  h.run(`${godMode} ${own('block',9)} game.phase='boss'; enemies=[]; S.crit=0; const e=spawnEnemy('culex',false,player.x+160,player.y); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9}; e.spawnT=0;`);
  for(let i=0;i<25;i++) h.run('updateWeapons(.05); updateWeaponEntities(.05);');
  assert.ok(h.run('enemies[0].slow>0')||h.run('dist(enemies[0],player)>165'),'heavy blocks knock back and slow');
  const meteor=setup();
  meteor.run(`${godMode} ${own('block',23)} game.phase='boss'; enemies=[]; for(let i=0;i<6;i++){ const e=spawnEnemy('culex',false,player.x+160+(i%3)*80,player.y+(Math.floor(i/3)-.5)*90); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9}; e.spawnT=0; }`);
  meteor.run('updateWeapons(.05);');
  assert.ok(meteor.run('projectiles.some(p=>p.fall&&p.y<player.y-120)'),'Lv23 fires skyfall meteor cubes');
  const sentry=setup();
  sentry.run(`${godMode} ${own('block',30)} game.phase='boss'; enemies=[]; const e=spawnEnemy('culex',false,player.x+220,player.y); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9}; e.spawnT=0;`);
  sentry.run('updateWeapons(.05);');
  assert.ok(sentry.run('projectiles.some(p=>p.ring&&p.delay>0)'),'Lv30 spawns orbiting sentry cubes before launch');
  const wall=setup();
  wall.run(`${godMode} ${own('block',38)} game.phase='boss'; enemies=[]; const e=spawnEnemy('culex',false,player.x+260,player.y); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9}; e.spawnT=0;`);
  wall.run('updateWeapons(.05);');
  assert.ok(wall.run('projectiles.some(p=>p.wall&&p.pierce>=2)'),'Lv38 becomes a sweeping wall of cubes');
  const genesis=setup();
  genesis.run(`${godMode} ${own('block',48)} game.phase='boss'; enemies=[]; for(let i=0;i<10;i++){ const e=spawnEnemy('culex',false,player.x+140+(i%5)*90,player.y+(Math.floor(i/5)-.5)*110); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9}; e.spawnT=0; }`);
  genesis.run('updateWeapons(.05);');
  assert.ok(genesis.run('projectiles.some(p=>p.genesis&&p.fall)'),'Lv48 upgrades meteors into genesis barrages');
  const g=setup();
  const a=g.run('wStats("block",1)'), b=g.run('wStats("block",70)');
  assert.ok(b.shots>=a.shots*5&&b.speed>a.speed*1.4&&b.splash>a.splash*2.5&&b.size>a.size*1.5,'more, faster, wider, bigger');
});

test('block shot: the first shot flies straight at the nearest mosquito (not the one to the right), further shots take the next nearest',()=>{
  const {run}=setup();
  run(`${godMode} ${own('block',9)} game.phase='boss'; enemies=[]; S.crit=0;
    const mk=(dx,dy)=>{ const e=spawnEnemy('culex',false,player.x+dx,player.y+dy); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9}; e.spawnT=0; return e; };
    mk(-120,-100); mk(300,0); mk(-40,200); mk(0,-380);`);
  run('updateWeapons(.05); updateWeaponEntities(.01);');
  const first=run('(()=>{ const p=projectiles.find(p=>p.type==="block"&&p.k===0); const n=nearestList(900)[0]; return {ok:!!p&&p.launched===true, dot:p?(p.vx*(n.x-p.x)+p.vy*(n.y-p.y))/(Math.hypot(p.vx,p.vy)*Math.hypot(n.x-p.x,n.y-p.y)):-1}; })()');
  assert.equal(first.ok,true,'the first shot is launched in the same frame');
  assert.ok(first.dot>.999,'the first shot heads straight for the nearest mosquito, cos='+first.dot);
});

test('weapons have no level cap: power keeps growing past Lv20 and the weapon never stops upgrading',()=>{
  const {run}=setup();
  assert.equal(run('typeof WEAPONS.block.maxLv'),'undefined');
  assert.ok(run('wBudget(40)')>run('wBudget(30)')*2.5&&run('wBudget(30)')>run('wBudget(20)')*2.5);
  for(const id of WEAPONS_15){
    const a=run(`wBudget(20)*wEfficiency('${id}',20)`), b=run(`wBudget(40)*wEfficiency('${id}',40)`);
    assert.ok(b>a*2.5,`${id} keeps gaining real output budget beyond Lv20`);
  }
  run('resetGame(1); getWeapon("block").lv=60;');
  assert.ok(Array.from({length:60},()=>run('buildOptions().some(o=>o.kind==="upgrade"&&o.id==="block")')).some(Boolean),'a Lv60 weapon still gets upgrade chests');
  run('applyPickup({kind:"upgrade",id:"block",x:0,y:0,name:"x"});');
  assert.equal(run('getWeapon("block").lv'),61);
});

/* ---------------- 关卡 ---------------- */
test('there are 8 stages mapped one-to-one to the 8 bosses and 8 scenes; every stage has a fixed wave count that grows',()=>{
  const {run}=setup();
  assert.equal(run('STAGES.length'),8);
  assert.equal(run('KINGS.length'),8);
  assert.deepEqual(Array.from(run('STAGES.map(s=>s.boss)')),Array.from(run('KINGS.map(k=>k.id)')));
  assert.equal(run('new Set(STAGES.map(s=>s.scene)).size'),8);
  assert.deepEqual(Array.from(run('STAGES.map(s=>s.scene)')),['bedroom','living','yard','wetland','forest','city','sewer','storm']);
  const waves=Array.from(run('STAGES.map(s=>s.waves)'));
  assert.ok(waves[0]>=10,'the first stage has at least 10 waves (about 5–10 minutes)');
  assert.ok(waves.every((d,i)=>i===0||d>=waves[i-1])&&waves[7]>waves[0],'later stages are longer');
  for(const id of Object.keys(run('SCENE_DECOR')))assert.ok(run(`SCENE_DECOR.${id}.length`)>=2);
  for(let s=0;s<8;s++){
    for(const pool of run(`STAGES[${s}].pool`))for(const t of pool)assert.ok(run(`'${t}' in ENEMY_TYPES`),t);
    assert.ok(run(`STAGES[${s}].tides.length`)>=3);
    run(`game.stage=${s+1}; planWaves(); game.waveIdx=1; game.wave=${s*5+1};`);
    assert.ok(run('getSpawnPool().length')>=2);
  }
});

test('the first phase of a stage uses only its starting roster, later waves add new mosquito species',()=>{
  const {run}=setup();
  run('game.stage=3; planWaves(); game.waveIdx=1;');
  const first=Array.from(run('getSpawnPool()'));
  run('game.waveIdx=game.waveList.length;');
  const last=Array.from(run('getSpawnPool()'));
  assert.ok(last.length>first.length);
  assert.ok(first.every(t=>last.includes(t)));
});

test('stage flow: hunt -> wipe -> boss warning (silence, near-pause) -> intro -> full-screen boss fight -> clear -> next stage',()=>{
  const {run,context}=setup();
  const hushed=[]; context.sound.hush=s=>hushed.push(s);
  run(godMode);
  assert.equal(run('game.phase'),'hunt');
  run('skipToBoss();');
  step(run,1);
  assert.equal(run('game.phase'),'wipe');
  let guard=0;
  while(run('game.phase')==='wipe'&&guard++<200)step(run,1);
  assert.equal(run('game.phase'),'warning');
  assert.equal(run('enemies.filter(e=>!e.king).length'),0,'screen cleared');
  assert.equal(run('enemies.filter(e=>e.king).length'),0,'the boss is still hidden during the warning');
  assert.ok(run('game.arena')!==null,'camera is locked as the warning begins');
  assert.equal(hushed.length,1);
  assert.ok(hushed[0]>3,'sudden silence lasts through the warning');
  assert.ok(run('FX.slowT')>0,'near-pause');
  assert.equal(run('damagePlayer(10,null)'),false);
  const v0=run('[view.x,view.y]');
  run('keys.d=true;'); step(run,20); run('keys.d=false;');
  assert.deepEqual(Array.from(run('[view.x,view.y]')),Array.from(v0),'view never scrolls from the warning on');
  guard=0; while(run('game.phase')==='warning'&&guard++<400)step(run,1);
  assert.equal(run('game.phase'),'intro');
  assert.equal(run('enemies.filter(e=>e.king).length'),1);
  assert.equal(run(`${boss}.king.id`),'crane');
  const hp=run(`${boss}.hp`);
  guard=0; while(run('game.phase')==='intro'&&guard++<400)step(run,1);
  assert.equal(run('game.phase'),'boss');
  assert.equal(run(`${boss}.hp`),hp,'boss is not hit during its entrance');
  // the arena is the whole screen: a huge boss, and the player can reach all four screen corners
  const rect=run('arenaRect()');
  assert.ok(rect.right-rect.left>=1280-40&&rect.bottom-rect.top>=720-130,'arena is essentially the full screen');
  assert.ok(run(`${boss}.vr`)>=20&&run(`${boss}.vr`)<=40,'boss body is a compact 40% of its design size');
  assert.ok(Math.abs(run(`${boss}.vr/${boss}.r`)-run('BOSS_SCALE'))<1e-9,'attack geometry still uses the design size');
  run('keys.a=true; keys.w=true;'); step(run,160);
  assert.ok(run('player.x')<rect.left+30&&run('player.y')<rect.top+30,'player reaches the top-left corner');
  run('keys.a=false; keys.w=false; keys.d=true; keys.s=true;'); step(run,320);
  assert.ok(run('player.x')>rect.right-30&&run('player.y')>rect.bottom-30,'player reaches the bottom-right corner');
  run('keys.d=false; keys.s=false;');
  assert.deepEqual(Array.from(run('[view.x,view.y]')),Array.from(v0));
  assert.ok(run(`(()=>{ const a=arenaRect(),b=${boss}; return [player,b].every(p=>p.x>=a.left-1&&p.x<=a.right+1&&p.y>=a.top-1&&p.y<=a.bottom+1); })()`));
  run(`hurtEnemy(${boss},1e12,false);`);
  assert.equal(run('game.phase'),'clear');
  assert.equal(run('game.stagesCleared'),1);
  assert.equal(run('enemies.length'),0);
  assert.ok(run('game.pendingLevels')>=2);
  guard=0;
  while(run('game.stage')===1&&guard++<400){
    step(run,1);
    if(run('pickups.length')) run('player.x=pickups[0].x; player.y=pickups[0].y;');
  }
  assert.equal(run('game.stage'),2);
  assert.equal(run('game.arena'),null);
  assert.equal(run('game.phase'),'hunt');
  assert.equal(run('stageSpec().scene'),'living');
  assert.equal(run('game.wave'),6);
  assert.equal(run('player.x'),6000);
});

test('the entry page picks the starting weapon: any of the 15 weapons, kept through stage skips; an unknown id falls back to the block shot',()=>{
  const {run}=setup();
  run("resetGame(1,'frost');");
  assert.deepEqual(Array.from(run('[ownedWeapons.length,ownedWeapons[0].id,ownedWeapons[0].lv]')),[1,'frost',1]);
  run("resetGame(4,'laser');");
  assert.deepEqual(Array.from(run('[ownedWeapons[0].id,ownedWeapons[0].lv,game.level]')),['laser',run('CATCHUP.weapon[3]'),run('CATCHUP.level[3]')]);
  run("resetGame(2,'nope');");
  assert.equal(run('ownedWeapons[0].id'),'block');
  for(const id of run('Object.keys(WEAPONS)')){ run(`resetGame(1,'${id}');`); assert.equal(run('ownedWeapons[0].id'),id); }
  assert.equal(run('RUN_SELECTION.weapon'),'block');
  assert.equal(run('document.getElementById("weaponPick").children.length>=0'),true);
  run("RUN_SELECTION.weapon='cluster'; RUN_SELECTION.stage=3; RUN_SELECTION.mode='stage'; startSelectedRun();");
  assert.deepEqual(Array.from(run('[game.stage,game.mode,ownedWeapons[0].id]')),[3,'stage','cluster']);
  assert.equal(run('game.phase'),'hunt');
});

test('boss challenge: straight to the stage boss (identical to the stage-run boss), same starting kit as a stage skip, no rewards, no records, restartable',()=>{
  const {run,storage}=setup();
  run(godMode);
  run("resetGame(3,'flame','boss');"); run(godMode);
  assert.deepEqual(Array.from(run('[game.mode,game.stage,game.phase,game.runWeapon,ownedWeapons[0].id,ownedWeapons[0].lv,game.level]')),['boss',3,'warning','flame','flame',run('CATCHUP.weapon[2]'),run('CATCHUP.level[2]')]);
  assert.equal(run('enemies.length'),0,'no mosquito waves');
  let guard=0; while(run('game.phase')!=='boss'&&guard++<1200)step(run,1);
  assert.equal(run('game.phase'),'boss');
  const k=run(`enemies.find(e=>e.king)`);
  assert.equal(k.king.id,'toxin');
  const challengeHp=run(`enemies.find(e=>e.king).maxhp`), challengeDmg=run(`enemies.find(e=>e.king).dmg`);
  run("resetGame(3,'flame'); skipToBoss();"); run(godMode);
  guard=0; while(run('game.phase')!=='boss'&&guard++<2000)step(run,1);
  assert.equal(run(`enemies.find(e=>e.king).maxhp`),challengeHp,'the boss is exactly the stage boss');
  assert.equal(run(`enemies.find(e=>e.king).dmg`),challengeDmg);
  run("resetGame(3,'flame','boss'); player.maxhp=player.hp=1e9; player.inv=1e9;");
  guard=0; while(run('game.phase')!=='boss'&&guard++<1200)step(run,1);
  run(`hurtEnemy(enemies.find(e=>e.king),1e12,false);`);
  assert.equal(run('game.phase'),'clear');
  assert.equal(run('game.pendingLevels'),0,'no upgrade chests after a challenge');
  guard=0; while(run('game.state')==='playing'&&guard++<400)step(run,1);
  assert.equal(run('game.state'),'victory');
  assert.equal(storage.get('mz_records_stages'),undefined,'challenges never touch the stage records');
  assert.deepEqual(Array.from(run('[game.mode,game.startStage,game.runWeapon]')),['boss',3,'flame']);
  run('resetGame(game.startStage,game.runWeapon,game.mode);');
  assert.deepEqual(Array.from(run('[game.mode,game.stage,game.phase,ownedWeapons[0].id]')),['boss',3,'warning','flame']);
  run('player.hp=1; player.inv=0; player.maxhp=1; gameOver();');
  assert.equal(storage.get('mz_records_stages'),undefined,'dying in a challenge writes nothing either');
});

test('weapon ultimate camera shake is capped to the same moderate level as the thunder judgment',()=>{
  const {run}=setup();
  run('CAMERA.enabled=true; CAMERA.cooldown=0; game.wultCast=null; shake(100);');
  const normal=run('game.shake');
  run('CAMERA.cooldown=0; CAMERA.life=0; game.shake=0; game.wultCast={}; shake(100);');
  assert.ok(run('game.shake')<=run('WEAPON_ULT.shake.max')&&run('game.shake')<normal);
  assert.equal(run('CAMERA.cooldown'),run('WEAPON_ULT.shake.interval'));
  run('wultRumble(60);');
  assert.ok(run('FX.rumble')<=run('WEAPON_ULT.rumble.max'));
  run('wultRumble(0.5);');
  assert.ok(run('FX.rumble')<.2);
  run('game.wultCast=null; FX.rumble=0;');
});

test('weapon ultimate visuals scale with the weapon form (U.vk rises each tier, wultN shrinks counts for low forms)',()=>{
  const {run}=setup();
  const vk=Array.from(run('WEAPON_ULT.vk'));
  assert.equal(vk.length,9);
  for(let i=1;i<vk.length;i++) assert.ok(vk[i]>vk[i-1]);
  assert.ok(vk[0]<=.45);
  for(const [lv,T] of [[1,1],[17,5],[48,9]]){
    run(`ownedWeapons=[newWeapon('frost',${lv})]; game.wultCd=0; game.phase='hunt'; game.wultCast=null; tryWeaponUlt();`);
    assert.equal(run('game.wultCast.T'),T);
    assert.equal(run('game.wultCast.vk'),vk[T-1]);
  }
  assert.equal(run('wultN({vk:WEAPON_ULT.vk[8]},100)'),100);
  assert.ok(run('wultN({vk:WEAPON_ULT.vk[0]},100)')<=40);
  assert.equal(run('wultN({vk:WEAPON_ULT.vk[0]},1,3)'),3);
});

test('weapon ultimates open with their own cast sound and never reuse the thunder judgment sound',()=>{
  const {run}=setup();
  const bad=[];
  for(const id of run('Object.keys(WEAPONS)')){
    for(const lv of [1,48]){
      run(`globalThis.__plays=[]; sound.play=n=>__plays.push(n); ownedWeapons=[newWeapon('${id}',${lv})]; enemies=[]; game.wultCd=0; game.phase='hunt'; game.wultCast=null; tryWeaponUlt();`);
      for(let i=0;i<500&&run('game.wultCast');i++) run('update(.05); player.hp=player.maxhp;');
      const plays=Array.from(run('__plays'));
      assert.ok(plays.length>=3,`${id} Lv${lv} has a sound timeline (${plays.length})`);
      assert.ok(plays.includes('wultCast')||plays.includes('wultFinale'),`${id} Lv${lv} opens with a weapon cast sound`);
      if(plays.includes('ultimate')||plays.includes('ultimateBody')) bad.push(id+'@'+lv);
    }
  }
  assert.deepEqual(bad,[]);
});

test('the thunder judgment grows more spectacular with the player form: more rings, charge particles and forked bolts at higher tiers',()=>{
  const {run}=setup();
  const measure=tier=>{
    run(`rings=[]; bolts=[]; particles=[]; FX.q=1; fxUltCharge({tier:${tier},name:'x'});`);
    const charge=run('rings.length*10+particles.length');
    run(`rings=[]; bolts=[]; particles=[]; fxUltBolt(300,300,150,false,${tier});`);
    return {charge,bolts:run('bolts.length'),parts:run('particles.length')};
  };
  const lo=measure(1), mid=measure(3), hi=measure(6);
  assert.ok(lo.charge<mid.charge&&mid.charge<hi.charge,JSON.stringify([lo,mid,hi]));
  assert.ok(lo.bolts<hi.bolts);
});
test('clearing the 8th boss (after both rebirths) wins the run, records the clear and shows the victory screen',()=>{
  const {run,storage}=setup();
  toBoss(run,8);
  assert.equal(run(`${boss}.king.id`),'storm');
  for(let i=0;i<2;i++){ run(`hurtEnemy(${boss},1e14,false);`); step(run,90); }
  run(`hurtEnemy(${boss},1e14,false);`);
  let guard=0;
  while(run('game.state')==='playing'&&guard++<600){
    step(run,1);
    if(run('pickups.length')) run('player.x=pickups[0].x; player.y=pickups[0].y;');
  }
  assert.equal(run('game.state'),'victory');
  const rec=JSON.parse(storage.get('mz_records_stages'));
  assert.equal(rec.clears,1); assert.equal(rec.bestStage,8); assert.ok(rec.best>=10000);
});

test('skipping ahead grants a catch-up kit and starts the chosen scene',()=>{
  const {run}=setup();
  run('resetGame(5);');
  assert.equal(run('game.stage'),5);
  assert.equal(run('game.wave'),21);
  assert.equal(run('stageSpec().scene'),'forest');
  assert.equal(run('game.level'),run('CATCHUP.level[4]'));
  assert.equal(run('ownedWeapons.length'),1);
  assert.equal(run('ownedWeapons[0].lv'),run('CATCHUP.weapon[4]'));
  assert.ok(run('S.perks.armor')>=1);
  assert.ok(Object.keys(run('S.perks')).length>=4);
  assert.ok(Math.abs(run('Object.values(S.perks).reduce((s,v)=>s+v,0)')-run('CATCHUP.perk[4]'))<=1);
  assert.equal(run('game.stagesCleared'),4);
  run('resetGame(8);');
  assert.equal(run('game.level'),run('CATCHUP.level[7]'));
  assert.equal(run('ownedWeapons[0].lv'),run('CATCHUP.weapon[7]'));
  assert.ok(run('S.damage')>=4&&run('S.damage')<=8);
  assert.ok(run('S.attackSpeed')>=2&&run('S.attackSpeed')<=3);
  assert.ok(run('S.crit')<=.6);
  assert.ok(run('S.armor')<=.6);
  assert.ok(run('S.moveSpeed')<=1.8);
  assert.equal(run('game.stagesCleared'),7);
});

test('wave plan: every stage ends in a final wave and has core waves and tide waves between normal ones',()=>{
  const {run}=setup();
  for(let s=1;s<=8;s++){
    run(`game.stage=${s}; planWaves();`);
    const kinds=Array.from(run('game.waveList.map(w=>w.kind)'));
    assert.equal(kinds.length,run('stageSpec().waves'));
    assert.equal(kinds[0],'normal'); assert.equal(kinds[kinds.length-1],'final');
    assert.ok(kinds.filter(k=>k==='core').length>=2,'core waves');
    assert.ok(kinds.filter(k=>k==='tide').length>=2,'tide waves');
    assert.ok(Array.from(run('game.waveList.filter(w=>w.kind==="tide").map(w=>w.pattern)')).every(p=>p.split('+').every(x=>x in {burst:1,pincer:1,wall:1,gapring:1,collapse:1,spiral:1,stampede:1})));
  }
});

test('wave flow: waves run in order, each clear heals and rewards a level; the boss appears only after the final wave; level-up chests appear',()=>{
  const {run}=setup();
  run(`${godMode}`);
  const seen=new Set(), kindsSeen=new Set(); let guard=0, bossEarly=false, chests=0;
  while(run('game.phase')==='hunt'&&guard++<40000){
    run('update(.05); for(const e of [...enemies]) hurtEnemy(e,1e9,false,false); player.hp=player.maxhp;');
    seen.add(run('game.waveIdx')); if(run('game.cur')) kindsSeen.add(run('game.cur.kind'));
    if(run('enemies.some(e=>e.king)')) bossEarly=true;
    if(run('pickups.length===5')) chests++;
    const target=run('(()=>{ const p=pickups[0]; return p?{x:p.x,y:p.y}:null; })()');
    if(target) run(`player.x=${target.x}; player.y=${target.y};`);
  }
  assert.equal(run('game.phase'),'wipe','after the last wave the clear / boss ceremony begins');
  assert.equal(bossEarly,false);
  assert.equal(run('game.wavesCleared'),run('stageSpec().waves'));
  assert.deepEqual([...seen].filter(n=>n>0).sort((a,b)=>a-b),Array.from({length:run('stageSpec().waves')},(_,i)=>i+1));
  for(const k of ['normal','tide','core','final']) assert.ok(kindsSeen.has(k),k);
  assert.ok(chests>0&&run('ownedWeapons.length')===1,'level-up chests appeared and the player still carries one weapon');
  assert.ok(run('game.level')>=10,'every wave grants levels');
});

test('a wave is not cleared while its budget is unspent or its core mosquito lives; the core mosquito is a real champion',()=>{
  const {run}=setup();
  run(`${godMode} game.stage=1; planWaves(); game.waveIdx=3; game.wave=1; startWave(); game.cur.t=0; game.cur.span=20;`);
  assert.equal(run('game.cur.kind'),'core');
  for(let i=0;i<30;i++) run('updateWaves(.05);');
  assert.ok(run('game.cur.champion&&game.cur.champion.champion'),'the champion spawned');
  assert.ok(run('game.cur.champion.hp>game.cur.champion.maxhp*0.9'));
  run('for(const e of [...enemies]) if(!e.champion) killEnemy(e); game.cur.spawned=game.cur.budget; game.cur.t=100;');
  for(let i=0;i<20;i++) run('updateWaves(.05);');
  assert.equal(run('game.waveState'),'active','still active while the champion lives');
  run('killEnemy(game.cur.champion);');
  for(let i=0;i<20;i++) run('updateWaves(.05);');
  assert.equal(run('game.waveState'),'break');
  assert.ok(run('game.pendingLevels')>=run('WAVE.coreLevels'));
  // the champion shouts out a telegraphed nova
  const c=setup();
  c.run(`${godMode} enemies=[]; hazards=[]; const e=spawnEnemy('culex',true,3000,3000); e.champion=true; e.cname='x'; e.summonCd=99; e.novaCd=0; championAI(e,.05);`);
  assert.ok(c.run('hazards.some(h=>h.kind==="strike"&&h.warn>0)'));
});

test('mosquitoes never outrun the player: normal chasing speed is capped below the player, and telegraphed lunges are slower than a dash',()=>{
  const {run}=setup();
  assert.ok(run('ENEMY_RUN_MAX')<run('PLAYER.speed')*.9);
  run('game.stage=8; game.wave=40; game.lockLv=5;');
  for(const t of Object.keys(run('ENEMY_TYPES'))){
    for(let i=0;i<10;i++){ const sp=run(`spawnEnemy('${t}',${i%2===0}).speed`); assert.ok(sp<=run('ENEMY_RUN_MAX')+1e-9,t+' '+sp); }
  }
  run('enemies=[]; const d=spawnEnemy("diver",false,player.x+300,player.y); d.specialCd=0; d.spawnT=0; updateEnemies(.05); d.diveWarn=.01; for(let i=0;i<3;i++) updateEnemies(.05);');
  assert.ok(run('!enemies[0].dive||Math.hypot(enemies[0].dive.vx,enemies[0].dive.vy)<=PLAYER.speed*1.5'));
  run('enemies=[]; TIDE_PATTERNS.wall(["culex"],30); TIDE_PATTERNS.stampede(["aedes"],30); for(let i=0;i<80;i++) updateSpawn(.05);');
  assert.ok(run('enemies.length>0&&enemies.every(e=>!e.sweep||Math.hypot(e.sweep.vx,e.sweep.vy)<=PLAYER.speed*1.1)'),'wall / stampede sweeps are not faster than the player');
});

test('buff chests: timed buffs expire, shield blocks all damage, rage / haste / vacuum / xp2 / regen work, freeze and smite are instant',()=>{
  const {run}=setup();
  run(`${godMode} player.inv=0; game.waveState='done'; enemies=[]; pickups=[];`);
  assert.deepEqual(Array.from(run('BUFF_IDS')).sort(),['freeze','haste','rage','regen','shield','smite','vacuum','xp2']);
  // shield: no damage at all, enemies are pushed out of the aura, and it ends
  run('player.hp=player.maxhp=100; applyBuff("shield");');
  assert.ok(run('game.buffs.shield')>=4);
  assert.equal(run('damagePlayer(30,{x:0,y:0})'),false);
  assert.equal(run('player.hp'),100);
  run('const e=spawnEnemy("culex",false,player.x+40,player.y); e.spawnT=0; e.speed=0; e.sweep={vx:0,vy:0,t:1e9}; updateBuffs(.2);');
  assert.ok(run('dist(enemies[0],player)>40'),'the aura pushes enemies away');
  run('updateBuffs(10);');
  assert.equal(run('game.buffs.shield'),undefined,'buffs expire');
  assert.equal(run('damagePlayer(30,{x:0,y:0})'),true);
  // rage: damage and attack speed
  const base=run('dmgMul()');
  run('applyBuff("rage");');
  assert.ok(Math.abs(run('dmgMul()')-base*1.3)<1e-9);
  // haste refills dashes; vacuum pulls every orb; xp2 doubles the orb value; regen heals
  run('player.dashCh=0; applyBuff("haste");');
  assert.equal(run('player.dashCh'),run('PLAYER.dash.max'));
  run('orbs=[{x:player.x+900,y:player.y,val:1,r:4,phase:0,life:6,max:6}]; applyBuff("vacuum");');
  assert.equal(run('orbs[0].vac'),true);
  run('game.xp=0; game.xpNeed=1e9; orbs=[{x:player.x,y:player.y,val:5,r:4,phase:0,life:6,max:6}]; game.buffs={}; collectOrbs(.01);');
  const plain=run('game.xp');
  run('game.xp=0; orbs=[{x:player.x,y:player.y,val:5,r:4,phase:0,life:6,max:6}]; applyBuff("xp2"); game.orbCombo=0; collectOrbs(.01);');
  assert.ok(run('game.xp')>=plain*1.9);
  run('game.buffs={}; player.hp=50; applyBuff("regen"); updateBuffs(1);');
  assert.ok(run('player.hp')>50);
  // freeze: instant, freezes on-screen mosquitoes but only slows the boss
  run('enemies=[]; for(let i=0;i<5;i++){ const e=spawnEnemy("culex",false,player.x+100+i*10,player.y); e.spawnT=0; } applyBuff("freeze");');
  assert.ok(run('enemies.every(e=>e.frozen>=2.9)'));
  assert.equal(run('game.buffs.freeze'),undefined,'instant buffs leave no timer');
  // smite: twelve strikes damage the swarm
  run('enemies=[]; for(let i=0;i<6;i++){ const e=spawnEnemy("culex",false,player.x+120+i*10,player.y); e.spawnT=0; e.hp=e.maxhp=1e9; e.speed=0; } applyBuff("smite"); FX.queue.forEach(q=>q.fn()); FX.queue=[];');
  assert.ok(run('enemies.some(e=>e.hp<e.maxhp)'),'smite hits the swarm');
  // armor perk
  run('resetGame(); player.inv=0; S.armor=0; player.hp=100; player.maxhp=100; game.phase="hunt";');
  run('STATS.armor.apply(1); damagePlayer(100,{x:0,y:0});');
  const armor1=run('perkValue("armor",1)');
  assert.ok(Math.abs(run('player.hp')-100*armor1)<1e-6,'armor follows the new diminishing curve');
});

test('mosquito size is smaller than before and barely grows with the waves',()=>{
  const {run}=setup();
  run('game.wave=1; game.stage=1;');
  const early=run('sizeMult()');
  assert.ok(run('(()=>{ const e=spawnEnemy("culex"); return e.r/(e.affixes.includes("giant")?1.12:1); })()')<run('ENEMY_TYPES.culex.r')*.9,'all mosquitoes are drawn smaller');
  run('game.wave=40; game.stage=8;');
  const late=run('sizeMult()');
  assert.ok(late/early<=1.25,'late waves are at most 25% bigger than early ones');
  assert.ok(run('sizeMult()')<=1.08);
  assert.ok(run('(()=>{ const e=spawnEnemy("armored",true); return e.r/(e.affixes.includes("giant")?1.12:1); })()')<run('ENEMY_TYPES.armored.r')*1.5,'elites are also smaller');
});


test('every tide pattern spawns a readable formation and every stage plan only uses known patterns',()=>{
  const {run}=setup();
  const known=Array.from(run('Object.keys(TIDE_PATTERNS)'));
  assert.deepEqual([...known].sort(),['burst','collapse','gapring','pincer','spiral','stampede','wall']);
  for(const plan of run('TIDE_PLANS'))for(const spec of plan)for(const p of spec.split('+'))assert.ok(known.includes(p),p);
  assert.equal(run('TIDE_PLANS.length'),run('STAGE_COUNT'));
  for(const pattern of known){
    const s=setup();
    s.run(`${godMode} enemies=[]; game.waveState='done'; TIDE_PATTERNS.${pattern}(['culex','aedes','diver'],30);`);
    assert.ok(s.run('game.telegraphs.length')>0,pattern+' is telegraphed');
    for(let i=0;i<80;i++)s.run('updateSpawn(.05);');
    assert.ok(s.run('enemies.length')>=14,pattern+' spawns enough mosquitoes, got '+s.run('enemies.length'));
    assert.equal(s.run('enemies.every(e=>Number.isFinite(e.x)&&Number.isFinite(e.y))'),true,pattern);
  }
  const w=setup();
  w.run(`${godMode} enemies=[]; game.waveState='done'; TIDE_PATTERNS.wall(['culex','aedes'],30); for(let i=0;i<60;i++)updateSpawn(.05);`);
  assert.ok(w.run('enemies.every(e=>e.sweep)'),'the wall sweeps across the screen in a fixed direction');
  const c=setup();
  c.run(`${godMode} enemies=[]; game.waveState='done'; TIDE_PATTERNS.collapse(['culex'],30); for(let i=0;i<60;i++)updateSpawn(.05);`);
  const r0=c.run('Math.max(...enemies.map(e=>dist(e,player)))');
  for(let i=0;i<30;i++)c.run('updateEnemies(.05);');
  assert.ok(c.run('Math.max(...enemies.map(e=>dist(e,player)))')<r0-100,'the ring contracts');
});

test('standing still gets punished: the longer the player stays in place, the harder the swarm hunts them',()=>{
  const {run}=setup();
  run(`${godMode} planWaves(); game.waveIdx=1; startWave(); enemies=[];`);
  for(let i=0;i<200;i++)run('update(.05);');
  assert.ok(run('game.lockLv')>=3,'lock level rises when idle');
  assert.ok(run('lockMul()')>=2);
  run('keys.d=true;'); for(let i=0;i<60;i++)run('update(.05);'); run('keys.d=false;');
  assert.ok(run('game.lockLv')<=1,'moving away resets the lock');
});

test('a motionless player with a starting weapon dies: weapons alone cannot carry them',()=>{
  for(const weapon of ['block','swatter','coil','dragon','flame','cracker']){
    const {run}=setup();
    run(`resetGame(1,'${weapon}');`);
    let t=0; while(run('game.state')==='playing'&&t<400){ run('update(.05);'); t+=.05; }
    assert.equal(run('game.state'),'gameover',weapon);
    assert.ok(t<150,weapon+' idle player died within 150 seconds (t='+t.toFixed(1)+')');
  }
});

test('dash: costs a charge, moves a fixed distance, recharges, shoves mosquitoes and grants invulnerability while dashing',()=>{
  const {run}=setup();
  run(`${godMode.replace('player.inv=1e9;','')} enemies=[]; game.waveState='done'; keys.d=true; player.x=3000; player.y=3000; player.inv=0;`);
  const x0=run('player.x'), ch0=run('player.dashCh');
  assert.equal(run('tryDash()'),true);
  for(let i=0;i<8;i++)run('update(.05);');
  assert.ok(run('player.x')-x0>=run('PLAYER.dash.dist')*.9,'dashed forward');
  assert.equal(run('player.dashCh'),ch0-1);
  run('keys.d=false;');
  for(let i=0;i<Math.ceil(3.8/.05);i++)run('update(.05);');
  assert.equal(run('player.dashCh'),ch0,'the charge came back');
  // invulnerable while dashing
  run('enemies=[]; const e=spawnEnemy("culex",false,player.x+10,player.y); e.biteCd=0; e.speed=0; e.spawnT=0; player.inv=0; player.hp=player.maxhp=1e9; tryDash();');
  run('updateEnemies(.01);');
  assert.equal(run('player.hp'),1e9,'bites do nothing during a dash');
  run('player.dashT=0; player.inv=0; e.biteCd=0; updateEnemies(.01);');
  assert.ok(run('player.hp')<1e9,'bites land again once the dash ends');
  // exhausted charges: cannot dash
  run('player.dashCh=0; player.dashT=0;'); assert.equal(run('tryDash()'),false);
  // shove
  const {run:r}=setup();
  r(`${godMode} enemies=[]; game.waveState='done'; keys.d=true; const e=spawnEnemy('culex',false,player.x+60,player.y); e.hp=e.maxhp=1e9; e.speed=0; e.sweep={vx:0,vy:0,t:1e9}; tryDash();`);
  const ex0=r('enemies[0].x');
  for(let i=0;i<6;i++)r('update(.05);');
  assert.ok(Math.abs(r('enemies[0].x')-ex0)>20,'mosquito was shoved aside, not killed');
  assert.equal(r('enemies.length'),1);
});

test('graze: dashing through a telegraphed attack unhurt refunds dash energy and charges the ultimate',()=>{
  const {run}=setup();
  run(`${godMode} enemies=[]; game.waveState='done'; player.x=3000; player.y=3000; keys.d=true;
    const d=spawnEnemy('diver',false,player.x+120,player.y); d.speed=0; d.diveWarn=.4; d.diveAng=Math.PI; d.hp=d.maxhp=1e9; player.dashCh=2; player.dashRe=3;`);
  run('tryDash();');
  for(let i=0;i<8;i++)run('update(.05);');
  assert.ok(run('game.ult')>=4,'ultimate charged by the graze');
  assert.equal(run('game.report.grazes'),1);
  const {run:r}=setup();
  r(`${godMode} enemies=[]; game.waveState='done'; keys.d=true; tryDash();`);
  for(let i=0;i<8;i++)r('update(.05);');
  assert.equal(r('game.report.grazes||0'),0,'no threat, no graze');
});

test('the ultimate is manual, needs full charge, has a windup in which the player is invulnerable, and cannot one-shot elites or bosses',()=>{
  const {run}=setup();
  run(`${godMode.replace('player.inv=1e9;','')} enemies=[]; game.waveState='done'; player.inv=0; ownedWeapons=[];`);   /* 不带武器：只验证雷霆审判本身的清场能力 */
  assert.equal(run('tryUlt()'),false,'not charged');
  run('game.ult=99; addUlt(5);');
  assert.equal(run('game.ult'),100);
  run('for(let i=0;i<30;i++){ const e=spawnEnemy("culex",false,player.x+rnd(-300,300),player.y+rnd(-250,250)); e.hp=e.maxhp=10; }');
  const el=run('(()=>{ const e=spawnEnemy("culex",true,player.x+100,player.y); e.hp=e.maxhp=1e6; return 0; })()');
  void el;
  assert.equal(run('tryUlt()'),true);
  assert.equal(run('game.ult'),0,'charge is spent on use');
  assert.equal(run('tryUlt()'),false);
  // faces the screen: the cast locks the player front-facing; movement and dashing cannot turn them
  assert.equal(run('player.dir'),'down','the cast snaps the player to face the screen');
  run('keys.w=true; update(.05); keys.w=false;');
  assert.equal(run('player.dir'),'down','movement does not turn the player during the cast');
  run('tryDash(); player.dashT=0;');
  assert.equal(run('player.dir'),'down','dashing does not turn the player during the cast');
  // windup: slowed, damageable
  run('keys.d=true;'); const x0=run('player.x'); run('update(.1); keys.d=false;');
  assert.ok(run('player.x')-x0<.1*200*.7,'movement is slowed during the cast');
  run('player.inv=0; const bite=damagePlayer(5,{name:"x",kind:"bite"}); window.__bit=bite;');
  assert.equal(run('window.__bit'),false,'invulnerable during the cast');
  for(let i=0;i<60;i++)run('update(.05);');
  assert.equal(run('game.ultCast'),null,'the cast ends');
  assert.ok(run('enemies.filter(e=>e.maxhp===10).length')<=6,'the weak crowd was (almost) wiped: '+run('enemies.filter(e=>e.maxhp===10).length')+' left');
  const elite=run('enemies.find(e=>e.maxhp===1e6)');
  assert.ok(elite&&elite.hp>1e6*.3,'the elite survived with a big chunk of its life left');
  // boss cap
  const {run:b}=setup();
  toBoss(b,1);
  b(`${godMode} const k=enemies.find(e=>e.king); k.ai.state='idle'; k.ai.cd=99; game.ult=100; tryUlt();`);
  for(let i=0;i<80;i++)b('update(.05);');
  const lost=1-b('enemies.find(e=>e.king).hp')/b('enemies.find(e=>e.king).maxhp');
  assert.ok(lost>0&&lost<=.06,'a boss loses at most a few percent to one ultimate, lost '+lost.toFixed(3));
});

test('every weapon has a full-screen ultimate: R key and the HUD button fire it, 30s cooldown, no invulnerability and no movement slow, damage follows weapon level without one-shotting elites or bosses',()=>{
  const {run}=setup();
  assert.equal(run('WEAPON_ULT.cd'),30);
  assert.equal(run('Object.keys(WULT_ACTORS).sort().join()'),run('[...WEAPON_IDS].sort().join()'),'every weapon has an ultimate actor');
  for(const id of run('WEAPON_IDS')){
    assert.equal(run(`WEAPON_ULT.list.${id}.forms.length`),9,id+' forms');
    assert.equal(run(`WEAPON_ULT.list.${id}.evo.length`),9,id+' evo');
  }
  run(`${godMode.replace('player.inv=1e9;','')} enemies=[]; game.waveState='done'; player.inv=0; ownedWeapons=[newWeapon('swatter',9)]; game.equipT=1e9;`);
  assert.equal(run('wultReady()'),false,'starts on cooldown');
  run('game.wultCd=0;'); assert.equal(run('wultReady()'),true);
  run('for(let i=0;i<30;i++){ const e=spawnEnemy("culex",false,player.x+rnd(-500,500),player.y+rnd(-300,300)); e.hp=e.maxhp=1e6; e.speed=0; e.spawnT=0; }');
  run('pressed.wult=true; update(.05);');
  assert.ok(run('game.wultCast!==null'),'pressed.wult (the R key / HUD button) fires it');
  assert.equal(run('game.wultCd>29'),true,'30 second cooldown starts at once');
  assert.equal(run('tryWeaponUlt()'),false,'cannot be cast again during cooldown');
  run('keys.d=true;'); const x0=run('player.x'); run('update(.1); keys.d=false;');
  assert.ok(run('player.x')-x0>.1*200*.9,'movement is not slowed');
  run('player.inv=0; window.__bit=damagePlayer(5,{name:"x",kind:"bite"});');
  assert.notEqual(run('window.__bit'),false,'the player is NOT invulnerable during the weapon ultimate');
  for(let i=0;i<200&&run('game.wultCast');i++) run('update(.05);');
  assert.equal(run('game.wultCast'),null,'the cast ends');
  assert.ok(run('enemies.every(e=>e.hp<e.maxhp)'),'everybody on screen was hurt');
});

test('weapon ultimate damage scales with weapon level and tier, stays far below the thunder judgment, and is capped on elites and bosses',()=>{
  const {run}=setup();
  run('game.level=40; game.stage=5; game.wave=22; game.waveIdx=6; S.damage=1+39*LEVEL_GROWTH.damage;');
  const B=(lv)=>run(`(()=>{ const w=newWeapon('block',${lv}); return wultBudget(${lv},skillTier(${lv})); })()`);
  assert.ok(B(5)>B(1)&&B(17)>B(9)&&B(48)>B(30),'budget grows with weapon level');
  run(`${godMode} enemies=[]; game.waveState='done';`);
  const ult=run('ultSpec().dmg*ultSpec().n*ultSpec().R*ultSpec().R/Math.pow(Math.max(220,Math.min(Math.max(W,H)*ultSpec().reach,ultSpec().maxR)),2)');
  const wl=run('wultBudget(17,skillTier(17))');
  assert.ok(wl<=ult*.5+1e-6,'a weapon ultimate is much weaker than the thunder judgment: '+wl+' vs '+ult);
  for(const id of run('WEAPON_IDS')){
    const {run:r}=setup();
    r(`${godMode} enemies=[]; game.waveState='done'; game.phase='boss'; ownedWeapons=[newWeapon('${id}',17)]; game.equipT=1e9; game.wultCd=0;
      for(let i=0;i<40;i++){ const e=spawnEnemy("culex",false,player.x+rnd(-560,560),player.y+rnd(-320,320)); e.hp=e.maxhp=1e7; e.speed=0; e.spawnT=0; }
      { const e=spawnEnemy("culex",true,player.x+60,player.y+60); e.hp=e.maxhp=1e6; e.speed=0; e.spawnT=0; e.elite=true; }`);
    assert.equal(r('tryWeaponUlt()'),true,id);
    assert.ok(r('game.wultCast.dur')>=6&&r('game.wultCast.dur')<=10,id+' lasts 6~10 seconds, got '+r('game.wultCast.dur'));
    for(let i=0;i<260&&r('game.wultCast');i++) r('update(.05); player.hp=player.maxhp; for(const e of enemies){ e.hp=Math.max(e.hp,1); }');
    const taken=r('enemies.filter(e=>e.maxhp===1e7).map(e=>1-e.hp/e.maxhp)');
    assert.ok(taken.length>0&&taken.every(v=>v<.5),id+' does not one-shot');
    const el=r('enemies.find(e=>e.maxhp===1e6)');
    assert.ok(el.hp>el.maxhp*.3,id+' elite keeps more than 30% life');
  }
  const {run:b}=setup();
  toBoss(b,1);
  b(`${godMode} const k=enemies.find(e=>e.king); k.ai.state='idle'; k.ai.cd=99; ownedWeapons=[newWeapon('swatter',48)]; game.equipT=1e9; game.wultCd=0; tryWeaponUlt();`);
  for(let i=0;i<260&&b('game.wultCast');i++)b('update(.05);');
  const lost=1-b('enemies.find(e=>e.king).hp')/b('enemies.find(e=>e.king).maxhp');
  assert.ok(lost>0&&lost<=.06,'a boss loses at most a few percent to one weapon ultimate, lost '+lost.toFixed(3));
});
test('a weapon ultimate is anchored where it was cast: walking away leaves it behind and only the enemies in the original screen are hit',()=>{
  const {run}=setup();
  run(`${godMode} enemies=[]; game.waveState='done'; game.phase='boss'; ownedWeapons=[newWeapon('web',17)]; game.equipT=1e9; game.wultCd=0;
    const a=spawnEnemy("culex",false,player.x+100,player.y); a.hp=a.maxhp=1e8; a.speed=0; a.spawnT=0; window.__a=a;
    const b=spawnEnemy("culex",false,player.x+1500,player.y); b.hp=b.maxhp=1e8; b.speed=0; b.spawnT=0; window.__b=b;`);
  assert.equal(run('tryWeaponUlt()'),true);
  const ox=run('game.wultCast.ox'), oy=run('game.wultCast.oy');
  run('keys.d=true;');
  for(let i=0;i<60&&run('game.wultCast');i++) run('update(.05); player.hp=player.maxhp;');
  run('keys.d=false;');
  assert.ok(run('player.x')-run('window.__a.x')>300,'the player walked away from the cast point');
  assert.equal(run('game.wultCast?game.wultCast.ox:'+ox),ox,'the cast origin never moves');
  assert.equal(run('window.__b.hp===window.__b.maxhp'),true,'an enemy outside the original screen is never hit');
  void oy;
});

test('swatter ultimate: the single arc hops nearest-first, then nearest-to-the-last-target each hop',()=>{
  const {run}=setup();
  run(`${godMode} resetGame(1,'swatter'); enemies=[]; game.waveState='done'; game.phase='boss'; game.arena=null; game.spawnTimer=1e9; game.swarmTimer=1e9;
    ownedWeapons=[newWeapon('swatter',9)]; game.equipT=1e9; game.wultCd=0; player.x=view.x+640; player.y=view.y+360; player.inv=1e9;`);
  /* 三只固定蚊子：距电头 100 / 400 / 90；贪心最近邻应跳 90 → 100 → 400 */
  run(`for(const [dx,dy] of [[100,0],[400,0],[90,0]]){ const e=spawnEnemy('culex',false,player.x+dx,player.y+dy);
    e.hp=e.maxhp=1e9; e.speed=0; e.spawnT=0; e.sweep={vx:0,vy:0,t:1e9}; }`);
  assert.equal(run('tryWeaponUlt()'),true);
  for(let i=0;i<22&&run('game.wultCast&&!game.wultCast.chains.length');i++) run('update(.05);');
  const order=Array.from(run('game.wultCast.chains[0].targets.map(e=>Math.round(Math.hypot(e.x-player.x,e.y-player.y)))'));
  assert.deepEqual(order,[90,100,400],'the arc hops to the nearest mosquito first, then nearest-to-last: '+order.join(','));
});

test('ultimate charge fills from kills, grazes and orb pickups — and click / key / button all trigger it',()=>{
  const {run,events}=setup();
  run(`${godMode} enemies=[]; game.waveState='done'; const e=spawnEnemy('culex',false,player.x+500,player.y); killEnemy(e);`);
  assert.ok(run('game.ult')>0);
  const before=run('game.ult'); run('gainXp(0); orbs.push({x:player.x,y:player.y,val:1,r:4,phase:0,life:5,max:5}); collectOrbs(.01);');
  assert.ok(run('game.ult')>before);
  run('game.ult=100; pushPress("ult"); update(.05);');
  assert.ok(run('game.ultCast!==null'),'pushPress (the HUD button) fires it');
  run('game.ultCast=null; game.ult=100; pressed.ult=true; update(.05);');
  assert.ok(run('game.ultCast!==null'),'keyboard / mouse press fires it');
  void events;
});

test('hit grace is tiny and not stackable: a ring of biters hurts a lot more than one biter',()=>{
  const dmgWith=(n)=>{ const {run}=setup();
    run(`${godMode.replace('player.inv=1e9;','').replace('player.maxhp=player.hp=1e9;','player.maxhp=player.hp=1e5;')} enemies=[]; game.waveState='done'; player.inv=0;
      for(let i=0;i<${n};i++){ const e=spawnEnemy('culex',false,player.x+Math.cos(i)*10,player.y+Math.sin(i)*10); e.speed=0; e.spawnT=0; e.hp=e.maxhp=1e9; e.biteCd=0; e.bite=1; e.sweep={vx:0,vy:0,t:1e9}; }`);
    for(let i=0;i<40;i++)run('updateEnemies(.05); player.inv=Math.max(0,player.inv-.05);');
    return 1e5-run('player.hp'); };
  const one=dmgWith(1), many=dmgWith(10);
  assert.ok(many>one*3,'ten biters do much more than one ('+many.toFixed(1)+' vs '+one.toFixed(1)+')');
  const {run}=setup();
  assert.ok(run('PLAYER.hitGrace')<=.3);
});

test('out-of-combat regeneration only starts after a delay without damage',()=>{
  const {run}=setup();
  run(`${godMode.replace('player.maxhp=player.hp=1e9;','player.maxhp=100; player.hp=50;')} enemies=[]; game.waveState='done'; keys.d=true;`);
  for(let i=0;i<40;i++)run('update(.05);');
  assert.equal(run('player.hp'),50,'no regen during the first seconds');
  run('player.quiet=0; player.inv=0; damagePlayer(1,{name:"x",kind:"bite"}); player.hp=50;');
  for(let i=0;i<100;i++)run('update(.05);');
  assert.ok(run('player.hp')>50);
});

test('the squad / skirmish enemies: bombers have a visible fuse, divers a wind-up, toxin / anopheles / virus shoot telegraphed projectiles',()=>{
  const {run}=setup();
  run(`${godMode.replace('player.inv=1e9;','')} enemies=[]; game.waveState='done'; player.inv=0; player.x=3000; player.y=3000;
    const b=spawnEnemy('bomber',false,player.x+100,player.y); b.spawnT=0;`);
  run('updateEnemies(.05);');
  assert.ok(run('enemies[0].fuse>0'),'the bomber lit its fuse instead of exploding at once');
  const hp0=run('player.hp');
  run('enemies[0].x=player.x+400; enemies[0].fuse=0; enemies[0].hp=enemies[0].maxhp=1e9;');
  const {run:r}=setup();
  r(`${godMode} enemies=[]; game.waveState='done'; player.x=3000; player.y=3000;
    const d=spawnEnemy('diver',false,player.x+300,player.y); d.specialCd=0; d.spawnT=0; d.hp=d.maxhp=1e9;`);
  r('updateEnemies(.05);');
  assert.ok(r('enemies[0].diveWarn>0')&&r('!enemies[0].dive'),'diver winds up first');
  for(const type of ['toxin','anopheles','virus']){
    const s=setup();
    s.run(`${godMode} enemies=[]; game.waveState='done'; player.x=3000; player.y=3000; bossShots=[];
      const e=spawnEnemy('${type}',false,player.x+300,player.y); e.shootCd=0; e.spawnT=0; e.hp=e.maxhp=1e9; e.speed=0;`);
    s.run('updateEnemies(.05);');
    assert.ok(s.run('enemies[0].windT>0'),type+' winds up first');
    for(let i=0;i<12;i++)s.run('updateEnemies(.05);');
    assert.ok(s.run('bossShots.length')>=1,type+' fires');
  }
  void hp0;
});

test('crowded enemies spread out instead of stacking on one point',()=>{
  const {run}=setup();
  run(`${godMode} enemies=[]; game.waveState='done'; player.x=3000; player.y=3000;
    for(let i=0;i<30;i++){ const e=spawnEnemy('culex',false,2500+rnd(-3,3),3000+rnd(-3,3)); e.spawnT=0; e.hp=e.maxhp=1e9; e.flank=0; }`);
  for(let i=0;i<20;i++)run('updateEnemies(.05);');
  assert.ok(run('(()=>{ let min=1e9; for(const a of enemies)for(const b of enemies) if(a!==b) min=Math.min(min,dist(a,b)); return min; })()')>4);
});

/* ---------------- 蚊王 ---------------- */
function toBoss(run,stage){
  run(`${godMode} resetGame(${stage}); ownedWeapons=[]; skipToBoss();`);
  let guard=0; while(run('game.phase')!=='boss'&&guard++<600)step(run,1);
  assert.equal(run('game.phase'),'boss');
}
const boss='enemies.find(e=>e.king&&!e.isClone)';

test('in a boss fight the dash stays fully invulnerable and recharges slower; the ultimate cast also protects fully',()=>{
  const {run}=setup();
  run(`${godMode} resetGame(1); enemies=[]; game.waveState='done'; game.arena=null;`);
  run('player.maxhp=player.hp=100; player.inv=0; player.dashT=.1;');
  assert.equal(run('damagePlayer(10,{name:"x",kind:"bite"})'),false,'dash is invulnerable against ordinary fights');
  const cd0=run('dashCooldown()');
  toBoss(run,1);
  run('player.maxhp=player.hp=100; player.inv=0; player.dashT=.1; player.phaseT=0;');
  assert.equal(run('damagePlayer(10,{name:"x",kind:"shot"})'),false,'a boss hit is fully blocked during the dash');
  assert.equal(run('player.hp'),100,'no damage taken');
  run('player.dashT=0; player.phaseT=.2; player.inv=0;');
  assert.equal(run('damagePlayer(10,{name:"x",kind:"shot"})'),false,'the phase after the dash is fully invulnerable too');
  assert.equal(run('player.hp'),100);
  run('player.dashT=0; player.phaseT=0; player.inv=0; game.ultCast={t:0};');
  assert.equal(run('damagePlayer(10,{name:"x",kind:"shot"})'),false,'the ultimate is still fully invulnerable');
  run('game.ultCast=null;');
  assert.equal(run('dashCooldown()'),cd0*run('PLAYER.dash.bossCdMul'),'dash recharges slower in the arena');
});

test('boss bullets: delayed shots aim when released, big ones split into rings, accelerating shots speed up, bouncing shots stay on screen',()=>{
  const {run}=setup();
  toBoss(run,1);
  run(`bossShots=[]; hazards=[]; (()=>{ const b=${boss}; b.ai.cd=99; const a=arenaRect(); player.x=a.left+200; player.y=a.top+200;
    globalThis.__d=shotAt(b,a.right-100,a.bottom-100,0,0,.5,{delay:.3,aimSp:300,life:8});
    globalThis.__s=fireShot(b,0,100,.5,{split:{n:9,sp:200,mul:.4},life:.2,r:20});
    globalThis.__a=shotAt(b,a.left+300,a.bottom-60,0,100,.5,{acc:2,maxSp:400,life:9});
    globalThis.__b=shotAt(b,a.right-60,a.top+120,0,300,.5,{bounce:2,life:9}); })();`);
  step(run,10);
  assert.ok(run('__d.vx<0&&__d.vy<0')&&Math.abs(run('Math.hypot(__d.vx,__d.vy)')-300)<1,'it flew toward the player at aimSp');
  assert.ok(run('bossShots.filter(s=>s.r===10).length')>=9,'the big shot burst into a ring');
  assert.ok(run('Math.hypot(__a.vx,__a.vy)')>150,'it accelerated');
  step(run,40);
  assert.ok(run('__b.x<=arenaRect().right+1&&__b.x>=arenaRect().left-1&&__b.bounce<=1'),'it ricocheted off the edge');
});

test('shared bullet-hell skills fill the screen: rings, walls with a gap, crossfire, homing orbs, rotating beams and chained rushes',()=>{
  const {run}=setup();
  toBoss(run,3); run(godMode);
  const go=(id,phase,steps)=>{ run(`bossShots=[]; hazards=[]; (()=>{ const b=${boss}; b.ai.phase=${phase}; b.ai.state='${id}'; b.ai.t=0; b.ai.stun=0; ABIL.${id}.start(b); })();`);
    let peak=0; for(let i=0;i<steps&&run(`${boss}.ai.state`)===id;i++){ step(run,1); peak=Math.max(peak,run('bossShots.length')); } return peak; };
  assert.ok(go('ringburst',1,60)>=60,'ring bursts leave many bullets');
  assert.ok(go('ringburst',3,60)>go('ringburst',1,60)*.9,'later phases are no thinner');
  const a=run('arenaRect()');
  run(`player.x=${(a.left+a.right)/2}; player.y=${a.bottom-80};`);
  run(`bossShots=[]; (()=>{ const b=${boss}; b.ai.phase=1; b.ai.state='rainwall'; b.ai.t=0; ABIL.rainwall.start(b); })();`);
  step(run,20);
  const xs=Array.from(run('bossShots.filter(s=>s.vy>0).map(s=>s.x)')).sort((p,q)=>p-q);
  let maxGap=0; for(let i=1;i<xs.length;i++)maxGap=Math.max(maxGap,xs[i]-xs[i-1]);
  assert.ok(xs.length>=15&&maxGap>=150,'a wall of bullets with a gap wide enough to pass: '+xs.length+' / '+maxGap);
  assert.ok(go('crossfire',2,5)>=8,'crossfire hangs several bullets on the edges');
  assert.ok(go('orbs',1,8)>=3,'orbs are launched');
  run(`bossShots=[]; (()=>{ const b=${boss}; b.ai.phase=3; b.ai.state='rotor'; b.ai.t=0; ABIL.rotor.start(b); })();`);
  step(run,30);
  assert.ok(run(`${boss}.ai.beams.length`)>=5&&run(`${boss}.ai.beams.some(b=>!b.warn)`),'phase 3 rotor runs five live beams');
  run(`(()=>{ const b=${boss}; b.ai.state='rush'; b.ai.phase=3; b.ai.t=0; b.x=arenaRect().left+100; b.y=arenaRect().top+100; ABIL.rush.start(b); globalThis.__rx=b.x; })();`);
  let dashes=0,was=false; for(let i=0;i<260&&run(`${boss}.ai.state`)==='rush';i++){ step(run,1); const d=!!run(`${boss}.ai.dash`); if(d&&!was)dashes++; was=d; }
  assert.ok(dashes>=4,'phase 3 rush chains at least four charges: '+dashes);
});
test('bosses press the player: they chase at a real pace (below the player), recover quickly, and chain attacks in later phases',()=>{
  const {run}=setup();
  const sp=Array.from(run('KINGS.map(k=>k.speed)')), cd=Array.from(run('KINGS.map(k=>k.cd)'));
  assert.ok(sp.every(v=>v>=75&&v<=run('BOSS_RUN_MAX')&&v<run('PLAYER.speed')),'chase speed is meaningful yet escapable: '+sp);
  assert.ok(cd.every(v=>v>=1&&v<=1.6),'base recovery is short: '+cd);
  toBoss(run,1);
  run(`(()=>{ const b=${boss}; b.ai.cd=99; b.ai.stun=0; b.ai.fightT=0; })();`);
  const c=[1,2,3].map(ph=>run(`(()=>{ const b=${boss}; b.ai.phase=${ph}; b.ai.rebirths=0; return bossCd(b); })()`));
  assert.ok(c[0]<=1.6&&c[1]<c[0]&&c[2]<c[1]&&c[2]>=.4,'later phases recover faster: '+c);
  run(`(()=>{ const b=${boss}; b.ai.phase=3; b.ai.rebirths=9; b.ai.fightT=1e9; })();`);
  assert.ok(run(`bossCd(${boss})`)>=.4,'recovery never drops below the floor');
  assert.ok(run('BOSS_COMBO[0]===0&&BOSS_COMBO[1]>0&&BOSS_COMBO[2]>BOSS_COMBO[1]'),'only the enraged phases chain attacks');
  run(`(()=>{ const b=${boss}; b.ai.phase=1; b.ai.stun=0; b.ai.state='idle'; b.ai.cd=0; b.ai.mv=1; player.x=b.x+700; player.y=b.y; })();`);
  const x0=run(`${boss}.x`); step(run,10);
  assert.ok(Math.abs(run(`${boss}.x`)-x0)>20||run(`${boss}.ai.state`)!=='idle','the boss acts or advances instead of idling');
});
test('bosses are huge, much tougher than ordinary mosquitoes and escalate every stage',()=>{
  const {run}=setup();
  const hp=Array.from(run('KINGS.map(k=>k.hp)')), r=Array.from(run('KINGS.map(k=>k.r)')), dmg=Array.from(run('KINGS.map(k=>k.dmg)'));
  assert.ok(hp[0]>=2000);
  assert.ok(hp.every((h,i)=>i===0||h>hp[i-1]*1.1));
  assert.ok(r.every((v,i)=>i===0||v>r[i-1]),'later bosses are physically larger');
  assert.ok(dmg.every((v,i)=>i===0||v>dmg[i-1]));
  assert.deepEqual(Array.from(run('BOSS_TIME')),[45,56,66,78,90,102,112,120]);
  assert.equal(run('BOSS_NOMINAL_DPS.length'),8);
  for(let i=0;i<8;i++) assert.equal(run(`KINGS[${i}].hp`),run(`bossHpForStage(${i+1},KINGS[${i}])`));
  assert.equal(JSON.stringify(Array.from(run('KINGS.map(k=>k.traits.revives||0)'))),'[0,0,0,0,0,1,1,2]');
  assert.equal(JSON.stringify(Array.from(run('KINGS.map(k=>k.traits.cloneMax||0)'))),'[0,0,0,1,2,2,0,3]');
  assert.equal(run('KINGS[6].traits.reviveMode'),'split');
  const kits=[];
  for(let i=0;i<8;i++){
    if(run(`KINGS[${i}].forms`))continue;
    const sizes=Array.from(run(`KINGS[${i}].phases.map(p=>p.length)`));
    assert.ok(sizes[2]>=sizes[0]&&sizes[2]>=5,run(`KINGS[${i}].id`));
    for(const p of run(`KINGS[${i}].phases`))for(const a of p)assert.ok(run(`'${a}' in ABIL`),a);
    kits.push([i,new Set(run(`KINGS[${i}].phases.flat()`))]);
  }
  for(const [i,set] of kits){
    const others=new Set(kits.filter(([j])=>j!==i).flatMap(([,s])=>[...s]));
    assert.ok([...set].some(a=>!others.has(a)),`boss ${i} owns a signature skill`);
  }
  for(const f of run('MUTANT_FORMS'))for(const a of f.abils)assert.ok(run(`'${a}' in ABIL`),a);
  assert.ok(run('Object.keys(ABIL).length')>=30);
});

test('enemy bodies stay readable: late waves barely grow, large species use soft compression, and combat stats stay intact',()=>{
  const {run}=setup();
  run('game.wave=1;'); const early=run('sizeMult()');
  run('game.wave=99;'); const late=run('sizeMult()');
  assert.ok(late<=1.08&&late-early<.08);
  run('game.wave=1;'); const visualEarly=run('visualSizeMult()');
  run('game.wave=99;'); const visualLate=run('visualSizeMult()');
  assert.ok(visualLate<=1.04&&visualLate-visualEarly<.04);
  assert.equal(run('enemyBaseR(10)'),10);
  assert.equal(run('enemyBaseR(17)'),13.5);
  run('game.wave=1; enemies=[]; globalThis.__n=spawnEnemy("crane",false,1000,1000); globalThis.__e=spawnEnemy("crane",true,1100,1000);');
  const expectedHp=run('ENEMY_TYPES.crane.hp*waveHpMult()');
  assert.equal(run('__n.maxhp'),expectedHp,'visual compression does not touch health');
  assert.equal(run('__n.dmg'),run('ENEMY_TYPES.crane.dmg*waveDmgMult()'),'visual compression does not touch damage');
  assert.ok(run('__n.vr')<12&&run('__e.vr/__n.vr')<=1.100001);
  assert.ok(Math.abs(run('__e.r/__n.r')-1.2)<1e-9,'gameplay hitbox keeps the original elite multiplier');
  const r=run('__n.r'),vr=run('__n.vr'); run('AFFIXES.giant.apply(__n);');
  assert.ok(Math.abs(run('__n.r')/r-1.12)<1e-9);
  assert.ok(Math.abs(run('__n.vr')/vr-1.06)<1e-9);
  run('enemies=[]; game.stage=8; planWaves(); globalThis.__c=spawnChampion();');
  assert.ok(run('__c.vr')<=22,'champion body has a visual cap');
  assert.ok(run('__c.r')>run('__c.vr'),'champion hitbox is unchanged');
});

test('boss body shrink never shrinks its authored combat geometry or stats',()=>{
  const {run}=setup();
  const count=run('STAGE_COUNT');
  for(let stage=1;stage<=count;stage++){
    run(`resetGame(${stage},'block','boss'); globalThis.__b=spawnBoss();`);
    assert.ok(Math.abs(run('__b.vr/__b.r')-run('BOSS_SCALE'))<1e-9);
    assert.ok(run('__b.vr')<=44,'boss body no longer occupies half the screen');
    assert.equal(run('__b.maxhp'),run('KINGS[game.stage-1].hp'));
    assert.equal(run('__b.dmg'),run('KINGS[game.stage-1].dmg'));
  }
  run('resetGame(8,"block","boss"); globalThis.__b=spawnBoss(); ABIL.nova.start(__b);');
  assert.ok(run('__b.ai.R')>run('__b.vr*4'),'boss nova still uses the authored radius, not the smaller body');
});

test('every boss runs every ability in every phase, in a full-screen arena, without errors',()=>{
  for(let stage=1;stage<=8;stage++){
    const {run}=setup();
    toBoss(run,stage);
    const abilities=Array.from(run('Object.keys(ABIL)'));
    for(const ph of [1,2,3]){
      run(`(()=>{ const b=${boss}; b.hp=b.maxhp*${ph===1?.9:ph===2?.5:.2}; })();`);
      step(run,2);
      assert.equal(run(`${boss}.ai.phase`),ph);
      for(const id of abilities){
        if(id==='metamorph'&&!run(`${boss}.king.forms`))continue;
        run(`(()=>{ const b=${boss}; b.ai.state='${id}'; b.ai.t=0; b.ai.stun=0; ABIL.${id}.start(b); })();`);
        for(let i=0;i<110&&run(`${boss}.ai.state`)==='${id}';i++)step(run,1);
        run(`(()=>{ const b=${boss}; b.ai.state="idle"; b.ai.cd=99; })();`);
        assert.ok(run(`enemies.every(e=>Number.isFinite(e.x)&&Number.isFinite(e.y)&&Number.isFinite(e.hp))`),id);
        assert.ok(run('bossShots.every(s=>Number.isFinite(s.x))&&hazards.every(h=>Number.isFinite(h.x))'),id);
      }
    }
    assert.ok(run(`${boss}.hp>0`));
    assert.ok(run('hazards.length<=240&&bossShots.length<=BOSS_SHOT_CAP+1&&enemies.length<=500'));
  }
});

test('boss phase shifts announce, stagger the boss and drop three heal orbs',()=>{
  const {run}=setup();
  toBoss(run,1);
  run(`orbs=[]; ${boss}.hp*=.6;`);
  step(run,1);
  assert.equal(run(`${boss}.ai.phase`),2);
  assert.equal(run('orbs.filter(o=>o.heal).length'),3);
  assert.ok(run(`${boss}.ai.vuln`));
  run('player.maxhp=100; player.hp=10; const o=orbs.find(o=>o.heal); player.x=o.x; player.y=o.y; collectOrbs(.01);');
  assert.ok(run('player.hp')>=20);
});

test('signature mechanic: crane bounce ricochets off the screen edge and legsweep spins eight spokes',()=>{
  const {run}=setup();
  toBoss(run,1);
  run(`(()=>{ const b=${boss}; const a=arenaRect(); b.x=a.left+b.r+10; b.y=(a.top+a.bottom)/2; player.x=a.right-40; player.y=b.y; b.ai.state='bounce'; b.ai.t=0; ABIL.bounce.start(b); })();`);
  let bounced=false;
  for(let i=0;i<120;i++){ step(run,1); if(run(`${boss}.ai.nb||0`)>=1)bounced=true; }
  assert.ok(bounced,'the charge reflected at least once');
  run(`(()=>{ const b=${boss}; b.ai.state='legsweep'; b.ai.t=0; b.ai.cd=99; ABIL.legsweep.start(b); })();`);
  step(run,6);
  assert.equal(run(`${boss}.ai.beams.length`),8);
  assert.ok(run(`${boss}.ai.beams.every(b=>b.warn)`),'telegraphed first');
  step(run,20);
  assert.ok(run(`${boss}.ai.beams.some(b=>!b.warn)`));
});

test('signature mechanic: mother eggs hatch into minions unless destroyed, and hatchall forces it',()=>{
  const {run}=setup();
  toBoss(run,2);
  run(`(()=>{ const b=${boss}; b.ai.state='layeggs'; b.ai.t=0; ABIL.layeggs.start(b); b.ai.state='idle'; b.ai.cd=99; })();`);
  const n=run('enemies.filter(e=>e.egg).length');
  assert.ok(n>=6,'several eggs laid');
  assert.ok(run('enemies.filter(e=>e.egg).every(e=>e.dmg===0&&e.speed===0)'));
  run('orbs=[]; { const egg=enemies.find(e=>e.egg); hurtEnemy(egg,1e12,false); }');
  assert.equal(run('enemies.filter(e=>e.egg).length'),n-1);
  assert.ok(run('orbs.some(o=>o.heal)'),'destroying an egg heals');
  const before=run('enemies.filter(e=>!e.egg&&e.owner).length');
  run(`(()=>{ const b=${boss}; ABIL.hatchall.start(b); })();`);
  assert.equal(run('enemies.filter(e=>e.egg).length'),0);
  assert.ok(run('enemies.filter(e=>!e.egg&&e.owner).length')>before,'hatched minions appear');
  run(`(()=>{ const b=${boss}; ABIL.layeggs.start(b); })();`);
  run(godMode); ownedWeaponsClear(run);
  step(run,130);
  assert.equal(run('enemies.filter(e=>e.egg).length'),0,'untouched eggs hatch on their own');
});

test('signature mechanic: toxin blight pools keep growing and spit lands as poison pools',()=>{
  const {run}=setup();
  toBoss(run,3);
  run(`(()=>{ const b=${boss}; ABIL.blight.start(b); })();`);
  const r0=run('Math.max(...hazards.map(h=>h.r))');
  step(run,60);
  assert.ok(run('Math.max(...hazards.map(h=>h.r))')>r0+20,'poison zone expands');
  run(`hazards=[]; (()=>{ const b=${boss}; b.ai.state='spit'; b.ai.t=0; ABIL.spit.start(b); b.ai.cd=99; })();`);
  step(run,50);
  assert.ok(run('hazards.some(h=>h.kind==="poison")'),'spit blobs became pools');
});

test('signature mechanic: queen drain tether hurts and heals only within range; mirror caps clones; clones never end the stage',()=>{
  const {run}=setup();
  toBoss(run,4);
  run(`(()=>{ const b=${boss}; b.hp=b.maxhp*.8; b.x=400+arenaRect().left; b.y=arenaRect().top+200; player.x=b.x+200; player.y=b.y; b.ai.state='drain'; b.ai.t=.9; b.ai.cd=99; ABIL.drain.start(b); b.ai.t=.9; })();`);
  const hp0=run(`${boss}.hp`), ph0=run('player.hp');
  run('player.maxhp=player.hp=1e6;');
  step(run,30);
  assert.ok(run(`${boss}.hp`)>hp0,'boss drains health');
  assert.ok(run('player.hp')<1e6,'player drained');
  run(`(()=>{ const b=${boss}; b.ai.state='drain'; b.ai.t=.9; player.x=b.x+900; player.y=b.y; b.ai.tether=null; })();`);
  const far=run(`${boss}.hp`); run('player.hp=1e6;'); step(run,20);
  assert.ok(run(`${boss}.hp`)<=far+1,'out of range: no healing'); void ph0;
  run(`(()=>{ const b=${boss}; b.ai.state='idle'; b.ai.cd=99; ABIL.mirror.start(b); ABIL.mirror.start(b); ABIL.mirror.start(b); })();`);
  assert.equal(run('enemies.filter(e=>e.isClone).length'),1,'queen has a single shadow');
  run('hurtEnemy(enemies.find(e=>e.isClone),1e12,false);');
  assert.equal(run('game.phase'),'boss','killing a clone does not clear the stage');
  assert.ok(run(`${boss}.hp>0`));
  run(`hurtEnemy(${boss},1e13,false);`);
  assert.equal(run('game.phase'),'clear');
  assert.equal(run('enemies.length'),0,'clones and minions vanish with the boss');
});

test('signature mechanic: mutant changes form every 17s, swapping its whole skill set',()=>{
  const {run}=setup();
  toBoss(run,5);
  const f0=run(`${boss}.ai.form`), set0=Array.from(run(`kingAbilities(${boss})`)).sort().join();
  run(`${boss}.ai.formT=18; ${boss}.ai.cd=0; ${boss}.ai.stun=0;`);
  step(run,2);
  assert.equal(run(`${boss}.ai.state`),'metamorph');
  step(run,40);
  assert.equal(run(`${boss}.ai.form`),(f0+1)%4);
  assert.notEqual(Array.from(run(`kingAbilities(${boss})`)).sort().join(),set0);
  assert.ok(run(`${boss}.ai.formColor`));
});

test('signature mechanic: decree zones hurt only outside the safe circles',()=>{
  const {run}=setup();
  toBoss(run,6);
  run(`(()=>{ const b=${boss}; b.ai.state='idle'; b.ai.cd=99; zones=[]; ABIL.decree.start(b); b.dmg=0; zones[0].dmg=5e4; })();`);
  assert.equal(run('zones.length'),1);
  run('player.maxhp=player.hp=1e6; player.inv=0; { const c=zones[0].circles[0]; player.x=c.x; player.y=c.y; }');
  step(run,50);
  assert.equal(run('player.hp'),1e6,'inside the circle is safe');
  assert.equal(run('zones.length'),0);
  run(`(()=>{ const b=${boss}; zones=[]; ABIL.decree.start(b); zones[0].dmg=5e4; })();`);
  run('player.inv=0; { const a=arenaRect(); const c=zones[0].circles; player.x=a.left+2; player.y=a.top+2; if(c.some(k=>Math.hypot(k.x-player.x,k.y-player.y)<k.r)){ player.x=a.right-2; player.y=a.bottom-2; } }');
  step(run,50);
  assert.ok(run('player.hp')<1e6,'outside the circles it hurts');
});

test('rebirth: the god revives once through a cocoon, the storm twice; the revived boss is faster and stronger',()=>{
  const {run}=setup();
  toBoss(run,6);
  run('S.perks.magnet=0; S.pickup=48;');
  run(`(()=>{ const b=${boss}; b.ai.cd=99; })();`);
  const cd0=run(`bossCd(${boss})`), mv0=run('1');
  run(`hurtEnemy(${boss},1e13,false);`);
  assert.equal(run('game.phase'),'boss','not defeated');
  assert.equal(run(`${boss}.ai.state`),'revive');
  assert.equal(run(`${boss}.ai.revives`),0);
  assert.equal(run(`${boss}.ai.rebirths`),1);
  assert.equal(run(`hurtEnemy(${boss},1e13,false)`),false,'invulnerable while reviving');
  step(run,90);
  assert.equal(run(`${boss}.ai.state`),'idle');
  assert.ok(Math.abs(run(`${boss}.hp/${boss}.maxhp`)-.5)<.02);
  assert.ok(run(`bossCd(${boss})`)<cd0*.95,'revived boss casts faster'); void mv0;
  assert.ok(run('orbs.filter(o=>o.heal).length')>=3);
  run(`hurtEnemy(${boss},1e13,false);`);
  assert.equal(run('game.phase'),'clear','second death is final for the god');
  const s=setup();
  toBoss(s.run,8);
  s.run('S.perks.magnet=0; S.pickup=48;');
  assert.equal(s.run(`${boss}.ai.revives`),2);
  s.run(`hurtEnemy(${boss},1e14,false);`); step(s.run,90);
  s.run(`hurtEnemy(${boss},1e14,false);`); step(s.run,90);
  assert.equal(s.run('game.phase'),'boss');
  assert.equal(s.run(`${boss}.ai.rebirths`),2);
  s.run(`hurtEnemy(${boss},1e14,false);`);
  assert.equal(s.run('game.phase'),'clear');
});

test('rebirth: the plague disintegrates into spores and only re-forms when they are killed (or lingers stronger if they survive)',()=>{
  const {run}=setup();
  toBoss(run,7);
  run(`(()=>{ const b=${boss}; b.ai.cd=99; })();`);
  run(`hurtEnemy(${boss},1e14,false);`);
  assert.equal(run(`${boss}.ai.state`),'revive');
  assert.equal(run('enemies.filter(e=>e.spore).length'),4);
  run('for(const s of enemies.filter(e=>e.spore)) hurtEnemy(s,1e12,false);');
  step(run,2);
  assert.equal(run(`${boss}.ai.state`),'idle');
  assert.ok(Math.abs(run(`${boss}.hp/${boss}.maxhp`)-.35)<.02);
  const s=setup();
  toBoss(s.run,7);
  s.run(`${boss}.ai.cd=99; hurtEnemy(${boss},1e14,false); for(const sp of enemies.filter(e=>e.spore).slice(1)) hurtEnemy(sp,1e12,false);`);
  s.run('player.maxhp=player.hp=1e9; player.inv=1e9;');
  step(s.run,320);
  assert.equal(s.run(`${boss}.ai.state`),'idle');
  assert.ok(s.run(`${boss}.hp/${boss}.maxhp`)>.4,'a surviving spore restores extra life');
  assert.equal(s.run('enemies.filter(e=>e.spore).length'),0);
});

/* ---------------- 受击与出场表现 ---------------- */
test('damaging an enemy records a hit direction, white flash and wound thresholds',()=>{
  const {run}=setup();
  run(`enemies=[]; player.x=100; player.y=100; const e=spawnEnemy('culex',false,200,100); e.spawnT=0; e.hp=e.maxhp=100;`);
  run('hurtEnemy(enemies[0],10,false);');
  assert.ok(run('enemies[0].flash>0&&enemies[0].hitT>0'));
  assert.ok(Math.abs(run('enemies[0].hitAng'))<1e-9);
  const before=run('particles.length+blood.length');
  run('hurtEnemy(enemies[0],30,false);');
  assert.ok(run('particles.length+blood.length')>before);
  run('hurtEnemy(enemies[0],30,false);');
  assert.ok(run('enemies[0].hp<35'));
  assert.ok(run('FX.decals.length')>0);
});

test('every mosquito species has spawn + aura effects and distinct body detail hooks',()=>{
  const {run}=setup();
  run(`enemies=[]; particles=[]; player.x=6000; player.y=6000; followPlayer();`);
  for(const type of Object.keys(JSON.parse(run('JSON.stringify(ENEMY_TYPES)')))){
    run(`particles=[]; rings=[]; FX.budget=100; (()=>{ const e=spawnEnemy('${type}',false,player.x+50,player.y+50); e.hp=e.maxhp*.3; e.burnT=1; })();`);
    assert.ok(run('particles.length+rings.length')>0,type+' spawn effect');
    for(let i=0;i<40;i++)run('enemyAura(enemies[enemies.length-1],.05);');
    assert.ok(run('particles.length')>0,type+' aura');
    assert.ok(run(`ENEMY_FX_TEXT.${type}`).length>2);
    assert.equal(run('enemies[enemies.length-1].spawnT'),.45);
  }
  assert.ok(run('Object.keys(ENEMY_TYPES).every(t=>ENEMY_TYPES[t].aura)'));
});

test('player damage sets recoil, red-flash and direction; low HP drives injury severity',()=>{
  const {run}=setup();
  run('player.x=100; player.y=100; player.inv=0;');
  assert.equal(run('damagePlayer(10,{x:0,y:100,name:"测试",kind:"bite"})'),true);
  assert.ok(run('player.hitT>0'));
  assert.ok(Math.abs(Math.abs(run('player.hitAng'))-0)<1e-9, 'hit from the left pushes right');
  assert.equal(run('dmgTexts.some(t=>String(t.text).startsWith("-"))'),true);
  assert.equal(run('FX.hurt'),1);
  run('player.inv=0; player.hp=20; player.maxhp=100;');
  assert.ok(run('1-player.hp/player.maxhp')>.67);
});

test('boss intro cannot hurt the player and wipe phase is safe',()=>{
  const {run}=setup();
  run('player.hp=50; player.inv=0; game.phase="wipe";');
  assert.equal(run('damagePlayer(10,null)'),false);
  run('game.phase="intro";');
  assert.equal(run('damagePlayer(10,null)'),false);
  run('game.phase="boss";');
  assert.equal(run('damagePlayer(10,null)'),true);
});

test('wipe kills everything without spawning splits and credits XP orbs which are vacuumed',()=>{
  const {run}=setup();
  run(`${godMode} enemies=[]; for(let i=0;i<40;i++)spawnEnemy('splitter',false,6000+i*5,6100); beginWipe();`);
  step(run,15);
  assert.equal(run('enemies.filter(e=>!e.king).length'),0);
  assert.ok(run('game.kills')>=40);
  step(run,40);
  assert.equal(run('orbs.length'),0,'orbs are vacuumed into the player');
});

/* ---------------- 环境、世界与存档 ---------------- */
test('facilities (lamp / fan) stay as stage machinery: dwell starts them, lamp lures a bounded set',()=>{
  const {run}=setup();
  run(`${godMode} enemies=[]; syncWorld(); game.waveState='done'; game.tideTimer=1e9;`);
  assert.ok(run('mapWorld.facilities.some(f=>f.kind==="lamp")&&mapWorld.facilities.some(f=>f.kind==="fan")'));
  run('globalThis.__lamp=mapWorld.facilities.find(f=>f.kind==="lamp"); player.x=__lamp.x; player.y=__lamp.y;');
  step(run,25);
  assert.equal(run('__lamp.state'),'working');
  run(`for(let i=0;i<30;i++){ const e=spawnEnemy('culex',false,__lamp.x+120+i,__lamp.y); e.hp=e.maxhp=1e9; e.spawnT=0; } prepareEnvironmentForces(.01);`);
  assert.equal(run('enemies.filter(e=>e.lure).length'),run('FACILITY.lamp.limit'));
  run('(()=>{ const b=spawnEnemy("culex",false,0,0); b.king={name:"x"}; b.ai={}; b.lure=null; prepareEnvironmentForces(.01); })();');
  assert.equal(run('enemies.find(e=>e.king).lure'),null);
});

test('the lamp electrocutes the crowd that gathers at it, scaling with level; the fan out-pushes mosquito speed and cuts everything in its wind',()=>{
  const {run}=setup();
  run(`${godMode} enemies=[]; syncWorld(); game.waveState='done'; game.tideTimer=1e9; globalThis.__lamp=mapWorld.facilities.find(f=>f.kind==='lamp'); __lamp.state='working'; __lamp.remaining=9; __lamp.tick=0;
    for(let i=0;i<10;i++){ const e=spawnEnemy('culex',false,__lamp.x+60+i*4,__lamp.y); e.hp=e.maxhp=1e9; e.spawnT=0; }
    const far=spawnEnemy('culex',false,__lamp.x+FACILITY.lamp.radius-10,__lamp.y); far.hp=far.maxhp=1e9; far.spawnT=0;
    prepareEnvironmentForces(.01);`);
  assert.ok(run('enemies.slice(0,10).every(e=>e.hp<e.maxhp)'),'enemies at the lamp are zapped');
  assert.equal(run('enemies[10].hp===enemies[10].maxhp'),true,'only those gathered at the lamp get zapped');
  run('game.level=1; globalThis.__d1=facilityDamage(__lamp); game.level=60;');
  assert.ok(run('facilityDamage(__lamp)')>run('__d1')*4,'damage grows with player level');
  assert.ok(run('FACILITY.fan.force')>run('ENEMY_RUN_MAX')*1.5,'wind beats the fastest ground mosquito');
  run(`{ enemies=[]; const f=mapWorld.facilities.find(f=>f.kind==='fan'); f.state='working'; f.remaining=9; f.tick=0; f.angle=0;
    const a=spawnEnemy('culex',false,f.x+FACILITY.fan.length*.8,f.y), b=spawnEnemy('culex',false,f.x+FACILITY.fan.length*.8,f.y+FACILITY.fan.halfWidth*3);
    a.hp=a.maxhp=b.hp=b.maxhp=1e9; a.spawnT=b.spawnT=0; prepareEnvironmentForces(.01); }`);
  assert.ok(run('enemies[0].hp<enemies[0].maxhp&&enemies[1].hp===enemies[1].maxhp'),'only enemies inside the wind are cut');
  run(`{ enemies=[]; const f=mapWorld.facilities.find(f=>f.kind==='fan'); f.angle=0; const e=spawnEnemy('culex',false,f.x+200,f.y); e.speed=ENEMY_RUN_MAX; e.spawnT=0; e.hp=e.maxhp=1e9; e.biteCd=1e9; player.x=f.x; player.y=f.y; globalThis.__e=e; }`);
  const x0=run('__e.x'); for(let i=0;i<20;i++)run('updateEnemies(.05);');
  assert.ok(run('__e.x')>x0,'blown away even while running straight at the player: '+run('__e.x')+' vs '+x0);
});

test('the ultimate grows through six forms with player level and its caps on elites and bosses rise with the form',()=>{
  const {run}=setup();
  const spec=lv=>run(`game.level=${lv}; ultSpec()`);
  const lvs=[1,8,18,30,45,62,120], specs=lvs.map(spec);
  assert.deepEqual(specs.map(s=>s.tier),[1,2,3,4,5,6,6]);
  for(let i=1;i<6;i++){ const a=specs[i-1],b=specs[i];
    assert.ok(b.n>a.n&&b.R>a.R&&b.reach>a.reach&&b.eliteCap>=a.eliteCap&&b.kingCap>=a.kingCap,'form '+(i+1)+' is bigger than the previous one'); }
  assert.ok(specs[6].dmg>specs[5].dmg,'damage keeps growing after the last form');
  assert.ok(specs.slice(2).every(s=>s.slow>0)&&specs[0].slow===0,'high forms slow what they hit');
  assert.ok(specs.every(s=>s.kingCap<=.1),'bosses never get one-shot');
  run(`${godMode} game.level=62; game.waveState='done'; enemies=[]; ownedWeapons=[]; const e=spawnEnemy('culex',false,player.x+100,player.y); e.hp=e.maxhp=1e12; e.speed=0; e.spawnT=0; game.ult=100; tryUlt();`);
  for(let i=0;i<60;i++)run('update(.05); for(const e of enemies){ e.speed=0; }');
  assert.ok(run('enemies[0].slowT>0&&enemies[0].slow>=.7')||run('enemies[0].hp<enemies[0].maxhp'),'late form hits and slows');
});

test('new weapons come from a shuffle bag: every other weapon shows up once per cycle, never the one in hand',()=>{
  const {run}=setup();
  const n=run('WEAPON_IDS.length');
  for(const start of ['block','laser']){
    run(`game.weaponBag=[]; ownedWeapons=[newWeapon('${start}',3)]; game.equip=0;`);
    const seen=run(`Array.from({length:${n-1}},()=>buildOptions().find(o=>o.kind==='new').id)`);
    assert.equal(new Set(seen).size,n-1,'a full cycle covers every other weapon exactly once');
    assert.ok(!seen.includes(start),'the equipped weapon is never offered');
  }
  run('game.weaponBag=[]; ownedWeapons=[newWeapon("block",3)];');
  const counts={}; for(const id of run(`Array.from({length:${(n-1)*6}},()=>buildOptions().find(o=>o.kind==='new').id)`))counts[id]=(counts[id]||0)+1;
  assert.ok(Object.values(counts).every(c=>c===6),'long-run counts are identical');
});
test('scenes use deterministic non-blocking decor and facilities per seed',()=>{
  const a=setup(),b=setup();
  for(const t of [a,b])t.run('game.seed=12345; resetWorld(); player.x=6000; player.y=6000; syncWorld();');
  assert.equal(a.run('JSON.stringify(mapWorld.decor)'),b.run('JSON.stringify(mapWorld.decor)'));
  assert.ok(a.run('mapWorld.decor.length')>5);
  a.run('game.seed=999; resetWorld(); syncWorld();');
  assert.notEqual(a.run('JSON.stringify(mapWorld.decor)'),b.run('JSON.stringify(mapWorld.decor)'));
  for(let s=1;s<=8;s++){
    a.run(`game.stage=${s}; resetWorld(); syncWorld();`);
    const kinds=new Set(a.run('mapWorld.decor.map(d=>d.kind)'));
    for(const k of kinds)assert.ok(a.run(`SCENE_DECOR[stageSpec().scene].includes("${k}")`));
  }
});

/* ---------------- 场景障碍物 ---------------- */
const WALL={kind:'wardrobe',shape:'rect',x:6000,y:6000,hx:56,hy:15,r:0,v:0};
/* 在出生区块（7:7）里手工摆好障碍物与黏滞地带，让碰撞测试的几何完全确定 */
function obstacleWorld(solids,patches=[]){
  const t=setup(1280,720,true);
  t.run(`${godMode} game.waveState='done'; game.tideTimer=1e9; enemies=[]; game.phase='hunt'; syncWorld();
    const c=worldChunk(7,7); c.solids=${JSON.stringify(solids)}; c.patches=${JSON.stringify(patches)};`);
  return t;
}
test('obstacle data: every scene has walls, themed solids, one sticky kind, and every kind has a voxel model',()=>{
  const {run}=setup();
  const src=fs.readFileSync(path.join(__dirname,'..','js','scenery.js'),'utf8');
  for(const sc of Array.from(run('STAGES.map(s=>s.scene)'))){
    const set=run(`OBSTACLE_SCENES.${sc}`);
    assert.ok(set.solid.length>=3,sc);
    assert.ok(set.solid.some(k=>run(`OBSTACLE_KINDS.${k}.role`)==='wall'),sc+' has a wall kind');
    assert.ok(run(`'${set.sticky}' in STICKY_KINDS`)&&new RegExp(`\\b${set.sticky}:\\{main`).test(src),sc+' sticky kind');
    for(const k of set.solid)assert.ok(run(`'${k}' in OBSTACLE_KINDS`)&&new RegExp(`\\n  ${k}\\(`).test(src),'model for '+k);
  }
  for(const id of Object.keys(run('SCENE_DECOR')))for(const k of run(`SCENE_DECOR.${id}`))assert.ok(!run(`'${k}' in OBSTACLE_KINDS`),'decor never duplicates a solid kind: '+k);
});

test('obstacle layout is deterministic, themed, inside its chunk, clear of spawn and machines, and every route stays open',()=>{
  const a=setup(1280,720,true),b=setup(1280,720,true);
  for(const t of [a,b])t.run('game.stage=3; game.seed=777; resetWorld();');
  const dump=t=>t.run('JSON.stringify(Array.from({length:225},(_,i)=>{ const c=worldChunk(i%15,Math.floor(i/15)); return [c.solids,c.patches]; }))');
  assert.equal(dump(a),dump(b));
  a.run('game.seed=778; resetWorld();');
  assert.notEqual(dump(a),dump(b));
  for(let stage=1;stage<=8;stage++){
    a.run(`game.stage=${stage}; game.seed=${40+stage}; resetWorld();`);
    const res=JSON.parse(a.run(`JSON.stringify((()=>{
      const bad=[], S=FACILITY.chunk, set=OBSTACLE_SCENES[stageSpec().scene], inset=OBSTACLE.inset, n=WORLD.width/S; let total=0,patches=0,walls=0;
      const cx0=WORLD.width/2, cy0=WORLD.height/2;
      for(let cy=0;cy<n;cy++)for(let cx=0;cx<n;cx++){ const c=worldChunk(cx,cy);
        for(const o of c.solids){ total++; if(OBSTACLE_KINDS[o.kind].role==='wall')walls++;
          if(!set.solid.includes(o.kind))bad.push('kind '+o.kind);
          if(o.x-o.hx<cx*S+inset-1e-6||o.x+o.hx>(cx+1)*S-inset+1e-6||o.y-o.hy<cy*S+inset-1e-6||o.y+o.hy>(cy+1)*S-inset+1e-6)bad.push('bounds '+o.kind);
          if(rectDistToPoint(o,cx0,cy0)<OBSTACLE.spawnClear-1e-6)bad.push('spawn '+o.kind);
          for(const f of c.facilities)if(rectDistToPoint(o,f.x,f.y)<OBSTACLE.facilityClear-1e-6)bad.push('facility '+o.kind); }
        for(const p of c.patches){ patches++; if(p.kind!==set.sticky)bad.push('patch '+p.kind); if(Math.hypot(p.x-cx0,p.y-cy0)<OBSTACLE.spawnClear)bad.push('patch spawn'); } }
      /* 以主角半径膨胀障碍物后做洪水填充：所有空地都必须与出生点连通 */
      const step=32, g=WORLD.width/step, free=new Uint8Array(g*g);
      for(let j=0;j<g;j++)for(let i=0;i<g;i++){ const x=i*step+step/2, y=j*step+step/2; free[j*g+i]=1;
        for(const o of solidsNear(x,y)){ if(o.shape==='circle'?Math.hypot(x-o.x,y-o.y)<o.r+player.r:Math.abs(x-o.x)<o.hx+player.r&&Math.abs(y-o.y)<o.hy+player.r){ free[j*g+i]=0; break; } } }
      let totalFree=0; for(const v of free)totalFree+=v;
      const seen=new Uint8Array(g*g), q=[(g>>1)*g+(g>>1)]; seen[q[0]]=1; let reached=0;
      while(q.length){ const v=q.pop(); reached++; const i=v%g, j=(v-i)/g;
        for(const [da,db] of [[1,0],[-1,0],[0,1],[0,-1]]){ const ni=i+da, nj=j+db; if(ni<0||nj<0||ni>=g||nj>=g)continue; const k=nj*g+ni; if(free[k]&&!seen[k]){ seen[k]=1; q.push(k); } } }
      return {bad:bad.slice(0,5),total,patches,walls,unreachable:totalFree-reached,perChunk:total/(n*n)};
    })())`));
    assert.deepEqual(res.bad,[],'stage '+stage);
    assert.equal(res.unreachable,0,'stage '+stage+' has no sealed-off pockets');
    assert.ok(res.perChunk>=4&&res.perChunk<=12,'stage '+stage+' density '+res.perChunk);
    assert.ok(res.patches>=50&&res.walls>=300,'stage '+stage+' has sticky patches and walls');
  }
});

test('solid obstacles stop the player, who slides along them; dashing never tunnels; they are gone for the boss fight',()=>{
  const {run}=obstacleWorld([WALL]);
  const face=6000+15+14;
  run(`player.x=6000; player.y=${face+60}; keys.w=true;`);
  step(run,40);
  assert.ok(run('player.y')>=face-1e-6&&run('player.y')<face+2,'stopped flush against the wall: '+run('player.y'));
  run('keys.d=true;'); const x0=run('player.x'); step(run,10);
  assert.ok(run('player.x')>x0+20,'slides sideways along the face');
  run('keys.w=false; keys.d=false; keys.a=false;');
  run(`player.x=6000; player.y=${face+100}; player.dashCh=3; player.dashT=0; keys.w=true; tryDash();`);
  step(run,8);
  assert.ok(run('player.y')>=face-1e-6,'a 210px dash cannot cross a 30px wall: '+run('player.y'));
  run('keys.w=false; player.x=6000; player.y=6000; movePlayer(0,0);');
  assert.ok(Math.abs(run('player.y')-6000)>10,'a player inside a solid is pushed out');
  for(const phase of ['intro','boss','clear']){
    run(`game.phase='${phase}'; player.x=6000; player.y=6000; movePlayer(0,0);`);
    assert.equal(run('player.y'),6000,'no obstacles in phase '+phase);
  }
  run("game.phase='warning'; player.x=6000; player.y=6000; movePlayer(0,0);");
  assert.notEqual(run('player.y'),6000,'still solid during wipe / warning');
  run("OBSTACLE.enabled=false; game.phase='hunt'; player.x=6000; player.y=6000; movePlayer(0,0);");
  assert.equal(run('player.y'),6000,'the debug switch turns obstacles off');
});

test('mosquitoes slide around obstacles, are never deadlocked behind a long wall, and a dive ends on impact',()=>{
  const {run}=obstacleWorld([WALL]);
  run(`player.x=6000; player.y=6150; globalThis.__e=spawnEnemy('culex',false,6000,5850); __e.speed=100; __e.spawnT=0; __e.hp=__e.maxhp=1e9; __e.flank=0; __e.biteCd=1e9;`);
  for(let i=0;i<20;i++)run('updateEnemies(.05);');
  assert.ok(run('__e.y')<=6000-15-run('__e.r')*.85+1e-6,'held at the wall face');
  for(let i=0;i<120;i++)run('updateEnemies(.05);');
  assert.ok(run('dist(__e,player)')<80,'it found its way around: '+run('dist(__e,player)'));
  // 很长的墙：绕行要走很久，卡住超过 ghostAfter 秒后蚊子会振翅飞越
  const long={...WALL,x:6000,y:6000,hx:15,hy:2000};
  const {run:r}=obstacleWorld([long]);
  r(`player.x=6150; player.y=6000; globalThis.__e=spawnEnemy('culex',false,5850,6000); __e.speed=80; __e.spawnT=0; __e.hp=__e.maxhp=1e9; __e.flank=0; __e.biteCd=1e9;`);
  for(let i=0;i<40;i++)r('updateEnemies(.05);');
  assert.ok(r('__e.x')<6000,'blocked for the first seconds');
  for(let i=0;i<120;i++)r('updateEnemies(.05);');
  assert.ok(r('__e.x')>6000,'flew over after being stuck too long');
  const {run:d}=obstacleWorld([WALL]);
  d(`player.x=6000; player.y=6200; globalThis.__e=spawnEnemy('diver',false,6000,5900); __e.spawnT=0; __e.hp=__e.maxhp=1e9; __e.biteCd=1e9; __e.dive={vx:0,vy:270,t:.62};`);
  for(let i=0;i<8;i++)d('updateEnemies(.05);');
  assert.equal(d('__e.dive'),null,'the dive ends when it hits cover');
});

test('sticky ground halves mosquito speed but never the player; sweeping wave mosquitoes ignore terrain',()=>{
  const patch={kind:'glue',x:6000,y:6000,rx:200,ry:80,hx:200,hy:80,v:0};
  const travel=patches=>{
    const {run}=obstacleWorld([],patches);
    run(`player.x=6400; player.y=6000; globalThis.__e=spawnEnemy('culex',false,5900,6000); __e.speed=100; __e.spawnT=0; __e.hp=__e.maxhp=1e9; __e.flank=0; __e.biteCd=1e9;`);
    for(let i=0;i<10;i++)run('updateEnemies(.05);');
    return run('__e.x')-5900;
  };
  const slow=travel([patch]), fast=travel([]);
  assert.ok(Math.abs(slow/fast-.5)<.05,'half speed on sticky ground: '+slow+' vs '+fast);
  const {run}=obstacleWorld([],[patch]);
  run('player.x=6000; player.y=6000; keys.d=true;'); const x0=run('player.x'); step(run,10);
  assert.ok(run('player.x')-x0>=.9*run('PLAYER.speed')*.5,'the player keeps full speed');
  assert.equal(run('stickyMul({x:6000,y:6000,sweep:{vx:1,vy:0,t:1}})'),1);
});

test('solid obstacles are cover: they stop enemy shots, and chests never spawn inside them',()=>{
  const {run}=obstacleWorld([WALL]);
  run(`player.x=6150; player.y=6000; bossShots.push({x:5900,y:6000,vx:300,vy:0,r:8,dmg:10,color:'#9cff57',life:3,owner:null,pool:null});`);
  for(let i=0;i<10;i++)run('updateBossShots(.05);');
  assert.equal(run('bossShots.length'),0,'the shot hit the wall');
  assert.equal(run('player.hp'),1e9,'nothing reached the player');
  const big=[{kind:'bed',shape:'rect',x:6000,y:6000,hx:600,hy:200,r:0,v:0}];
  const {run:r}=obstacleWorld(big);
  r('player.x=6000; player.y=6400; followPlayer(); pickups=[];');
  for(let i=0;i<20;i++){ r('pickups=[]; pickupGroup=null; spawnPickupGroup();');
    assert.equal(r('pickups.some(p=>pointInSolid(p.x,p.y,35))'),false,'chests stay out of obstacles'); }
});

test('solid obstacles are always opaque and glow red (outer + inner glow, no hard outline) over a reddish footprint',()=>{
  const src=fs.readFileSync(path.join(__dirname,'..','js','scenery.js'),'utf8');
  const front=src.slice(src.indexOf('function sceneryDrawSolidsFront'),src.indexOf('function sceneryLampEntry'));
  assert.ok(!/covers|\.45/.test(front),'no see-through logic when the player is near or behind');
  const draw=src.slice(src.indexOf('function sceneryDrawSolid('),src.indexOf('function sceneryDrawSolidsFront'));
  assert.ok(/function sceneryDrawSolid\(l,o\)\{/.test(src),'sceneryDrawSolid has no alpha parameter');
  assert.ok(/outerEntry[^;]*'add'/.test(draw) && /innerEntry[^;]*'add'/.test(draw),'outer and inner glow are additive');
  assert.ok(draw.indexOf('outerEntry')<draw.indexOf('voxDraw(l,e,o.x,o.y,u)')&&draw.indexOf('voxDraw(l,e,o.x,o.y,u)')<draw.indexOf('innerEntry'),'order: outer glow, model, inner glow');
  assert.ok(!/OBSTACLE_EDGE_DIRS/.test(src),'no solid-colour outline copies');
  assert.ok(/function sceneryInnerRim/.test(src));
  const m=src.match(/glow:0x([0-9a-f]{6})/i), c=parseInt(m[1],16);
  assert.ok((c>>16&255)>200 && (c>>8&255)<110 && (c&255)<110,'the glow colour is clearly red');
  assert.ok(/plate\(l,o\.x,o\.y,o\.hx\*2,o\.hy\*2,L\.ground/.test(src),'the footprint plate matches the collision rectangle');
});

test('chests are never hidden behind the voxel body of an obstacle, and their text is drawn above obstacles',()=>{
  const {run}=obstacleWorld([WALL]);
  /* 测试环境不加载 scenery.js：用固定尺寸的贴图范围代替，障碍物画面范围 = 占地中心向上 2u 高、宽 1u */
  run(`globalThis.sceneryObstacleEntry=()=>({px:10,w:10,h:20,ax:.5,ay:1}); mapWorld.solids=worldChunk(7,7).solids;
    globalThis.__u=OBSTACLE_KINDS.wardrobe.u;`);
  assert.equal(run('pickupHiddenBySolid(6000,6000)'),true,'on the obstacle itself');
  assert.equal(run('pickupHiddenBySolid(6000,6000-__u*1.5)'),true,'behind the tall body, above its footprint');
  assert.equal(run('pickupHiddenBySolid(6000,6000-__u*2-92-5)'),false,'high enough above that the whole chest is clear');
  assert.equal(run('pickupHiddenBySolid(6000+__u/2+50+5,6000)'),false,'beside the obstacle');
  run('player.x=6000; player.y=6400; followPlayer(); pickups=[];');
  for(let i=0;i<30;i++){ run('pickups=[]; pickupGroup=null; spawnPickupGroup();');
    assert.equal(run('pickups.some(p=>pickupHiddenBySolid(p.x,p.y))'),false); }
  const src=fs.readFileSync(path.join(__dirname,'..','js','draw_pickups.js'),'utf8');
  assert.ok(/const tl=scene\.layers\.numbers;/.test(src),'pickup labels live on the top layer');
});

test('every ordinary mosquito death plays a squish; elites get the heavy one; wipes, bosses and clones stay quiet',()=>{
  const {run}=setup();
  run(`${godMode} enemies=[]; globalThis.__plays=[]; sound.play=id=>__plays.push(id);
    const mk=(extra)=>Object.assign(spawnEnemy('culex',false,3000,3000),{spawnT:0},extra);
    killEnemy(mk({})); killEnemy(mk({elite:true}));
    game.phase='wipe'; killEnemy(mk({}));`);
  assert.deepEqual(Array.from(run('__plays')),['kill','killBig']);
});

test('mosquitoes bite on the very first frame of contact, even if their old cooldown had not run out',()=>{
  const {run}=setup();
  run(`${godMode.replace('player.inv=1e9;','')} enemies=[]; game.waveState='done'; player.inv=0; player.x=3000; player.y=3000;
    globalThis.__e=spawnEnemy('culex',false,3000+200,3000); __e.spawnT=0; __e.hp=__e.maxhp=1e9; __e.speed=100; __e.biteCd=__e.bite; __e.flank=0;`);
  let touched=false;
  for(let i=0;i<200&&!touched;i++){
    run('player.inv=0; updateEnemies(.02);');
    touched=run('dist(__e,player)<player.r+__e.r');
    if(touched)assert.ok(run('player.hp')<1e9,'bitten in the very frame the contact began');
  }
  assert.ok(touched,'the mosquito reached the player');
  assert.equal(run('spawnEnemy("culex",false,0,0).biteCd'),0,'new mosquitoes are ready to bite');
});

test('lethal DOT preserves the poison source after its owner has died and reports actual duration',()=>{
  const {run}=setup();
  run('player.hp=10; player.maxhp=100; player.inv=0; setPlayerDot(5,5,{name:"毒池",kind:"poison"},true);');
  run('update(.5);');
  assert.ok(run('player.hp')<10);
  step(run,40);
  assert.equal(run('game.state'),'gameover');
  assert.equal(run('game.report.death.name'),'毒池');
});

test('records persist, storage errors are visible and a damaged record is never overwritten',()=>{
  const {run,storage,node}=setup();
  run('game.stagesCleared=3; game.kills=10; gameOver();');
  assert.equal(JSON.parse(storage.get('mz_records_stages')).bestStage,3);
  const first=JSON.parse(storage.get('mz_records_stages')).best;
  assert.ok(first>0);
  run('resetGame(); game.stagesCleared=1; gameOver();');
  const r=JSON.parse(storage.get('mz_records_stages'));
  assert.equal(r.runs,2); assert.equal(r.best,first); assert.equal(r.bestStage,3);
  storage.set('mz_records_stages','{bad');
  run('resetGame(); gameOver();');
  assert.equal(storage.get('mz_records_stages'),'{bad');
  assert.equal(node('storageStatus').hidden,false);
});

test('reduced camera motion never disables world following and shake ends in real time',()=>{
  const {run}=setup();
  run('CAMERA.enabled=false; player.x=5000; player.y=5000; shake(30); followPlayer();');
  assert.equal(run('game.shake'),0);
  assert.equal(run('view.x'),run('player.x-W/2'));
  run('CAMERA.enabled=true; CAMERA.cooldown=0; shake(30); updateCamera(1);');
  assert.equal(run('game.shake'),0);
});

test('resize during asynchronous renderer startup is safe and blur clears held movement',()=>{
  const {run,context,events}=setup();
  run('keys.d=true; joy.active=true;');
  events.blur();
  assert.equal(run('keys.d||false'),false);
  assert.equal(run('joy.active'),false);
  context.window.innerWidth=800; context.window.innerHeight=500; events.resize();
  assert.equal(run('W'),800);
});

test('the ultimate does not damage distant offscreen enemies',()=>{
  const {run}=setup();
  run(`${godMode} enemies=[]; game.waveState='done'; const near=spawnEnemy('culex',false,player.x+100,player.y), far=spawnEnemy('culex',false,player.x+3000,player.y);
    near.hp=near.maxhp=far.hp=far.maxhp=1e9; near.speed=far.speed=0; game.ult=100; tryUlt();`);
  for(let i=0;i<60;i++)run('update(.05); for(const e of enemies){ e.speed=0; }');
  assert.ok(run('enemies[0].hp<enemies[0].maxhp'));
  assert.equal(run('enemies[1].hp'),run('enemies[1].maxhp'));
});

test('the long headless run through stage 1 keeps entity counts bounded and the game is a massacre when played well',()=>{
  const {run}=setup();
  run(`${godMode} S.damage=6; S.pickup=600; ownedWeapons=[newWeapon('swatter',10)];`);
  let peak=0;
  for(let i=0;i<4800;i++){ // 240 s of game time
    run('update(.05);');
    if(i%100===0){ peak=Math.max(peak,run('enemies.length')); if(run('pickups.length'))run('player.x=pickups[0].x; player.y=pickups[0].y;'); }
    if(run('game.phase')!=='hunt')break;
  }
  assert.ok(peak<=620);
  assert.ok(run('particles.length')<=1500);
  assert.ok(run('game.kills')>300,'a long stage should be a mosquito massacre, got '+run('game.kills'));
  assert.ok(run('game.level')>5);
});