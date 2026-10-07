'use strict';
/* 波次系统：每关由固定数量的波组成，全部扛过才会见到蚊王。
   普通波 normal：密集刷怪；怪潮波 tide：先放阵型预警再涌入；核心波 core：必须击杀「核心蚊」；决战波 final：双阵型 + 最大预算。
   每波 = 登场横幅(intro) → 刷怪与战斗(active) → 清除后喘息(break)，喘息期间经验球自动吸入并发放奖励。 */

const WAVE_LABEL = { normal:'蚊群来袭', tide:'怪潮来袭', core:'核心波', final:'决战波' };
const WAVE_COLOR = { normal:'#ffd54f', tide:'#ff8a65', core:'#ff5c7a', final:'#ff2b2b' };

function waveKinds(n){
  const list=Array(n).fill('normal'); list[n-1]='final';
  const cores=new Set([Math.round(n*.4),Math.round(n*.7)]); if(n>=14) cores.add(Math.round(n*.2));
  for(const c of cores) if(c>=1&&c<n) list[c-1]='core';
  for(let i=2;i<n-1;i+=3) if(list[i]==='normal') list[i]='tide';
  return list;
}
function planWaves(){
  const n=stageWaves(), plan=TIDE_PLANS[Math.min(game.stage,TIDE_PLANS.length)-1];
  let t=0;
  game.waveList=waveKinds(n).map((kind,k)=>({kind,i:k+1,pattern:kind==='tide'?plan[t++%plan.length]:kind==='final'?'collapse+gapring':null}));
  game.waveIdx=0; game.waveState='idle'; game.waveT=0; game.cur=null; game.wavesCleared=0;
  game.tideEvents=[]; game.telegraphs=[];
}
function aliveCount(){ let n=0; for(const e of enemies) if(!e.king&&!e.egg&&!e.owner) n++; return n; }

function startWave(){
  game.waveIdx++;
  const def=game.waveList[game.waveIdx-1], n=game.waveList.length;
  game.wave=(game.stage-1)*5+stagePhaseIndex();
  const cap=spawnCap(), i=def.i;
  let budget=cap*(WAVE.budgetBase+WAVE.budgetPerWave*i);
  if(def.kind==='final') budget*=WAVE.finalMul; else if(def.kind==='core') budget*=.8;
  const span=WAVE.spanBase+WAVE.spanPerWave*i+WAVE.spanPerStage*(game.stage-1)+(def.kind==='final'?12:0);
  game.cur={...def,n,budget:Math.round(budget),spawned:0,span,t:0,acc:0,champion:null,opened:false,second:false};
  game.waveState='active'; game.waveT=0; game.tideIndex=game.tideIndex||0;
  sound.play('wave');
  const sub=def.kind==='tide'?def.pattern.split('+').map(p=>TIDE_NAMES[p]).join(' + '):def.kind==='core'?'击杀核心蚊才能过关':def.kind==='final'?'扛过这一波，蚊王就会现身':'敌人强度 ×'+waveHpMult().toFixed(1);
  showBanner('第 '+def.i+' / '+n+' 波 · '+WAVE_LABEL[def.kind],sub,WAVE_COLOR[def.kind]);
  if(def.kind==='final'||def.kind==='core'){ screenFlash('255,60,60',.14); shake(8); }
}
/* 刷出一小队同种蚊子（从视野边缘成团冲入，比逐只刷更密集） */
function spawnGroup(n,pool,from){
  const type=pick(pool), base=from||edgePoint(); let made=0;
  for(let k=0;k<n&&enemies.length<spawnCap()+40;k++){
    spawnEnemy(Math.random()<.75?type:pick(pool),Math.random()<eliteChance(),base.x+rnd(-20,20),base.y+rnd(-20,20)); made++; }
  return made;
}
function spawnChampion(){
  const pool=getSpawnPool(), type=pool.reduce((a,b)=>ENEMY_TYPES[b].hp>ENEMY_TYPES[a].hp?b:a), P=edgePoint();
  const e=spawnEnemy(type,true,P.x,P.y);
  e.champion=true; e.cname='核心·'+ENEMY_TYPES[type].name;
  e.hp=e.maxhp=e.maxhp*3; e.r=Math.min(e.r*1.7,46); e.vr=Math.min(e.vr*1.3,22); e.dmg*=1.3; e.speed=Math.min(e.speed*.8,120); e.shield=e.maxhp*.25; e.xp*=6;
  e.summonCd=4; e.novaCd=6.5; e.biteCd=0;
  addDmgText(e.x,e.y-e.r-30,e.cname,'#ff5c7a',1.6);
  rings.push({x:e.x,y:e.y,r:10,vr:600,color:'#ff5c7a',life:.6,max:.6,width:8,decel:2});
  return e;
}
/* 核心蚊的行为：定时召唤护卫，定时放出带预警的震荡波 */
function championAI(e,dt){
  e.summonCd-=dt; e.novaCd-=dt;
  if(e.summonCd<=0&&enemies.length<spawnCap()+40){ e.summonCd=6;
    for(let j=0;j<5;j++) spawnEnemy(pick(getSpawnPool()),false,e.x+rnd(-50,50),e.y+rnd(-50,50));
    rings.push({x:e.x,y:e.y,r:8,vr:260,color:'#ff9de2',life:.45,max:.45,width:4,decel:2}); }
  if(e.novaCd<=0){ e.novaCd=8;
    hazards.push({kind:'strike',owner:e,source:sourceInfo(e,'nova'),x:e.x,y:e.y,r:160,warn:1,wmax:1,dmg:e.dmg*1.2,fx:'stomp'}); }
}
function waveReward(def){
  game.wavesCleared++;
  player.hp=Math.min(player.maxhp,player.hp+player.maxhp*WAVE.heal);
  game.pendingLevels+=def.kind==='core'?WAVE.coreLevels:WAVE.rewardLevels;
  addDmgText(player.x,player.y-80,'第 '+def.i+' 波清除！ +'+(def.kind==='core'?WAVE.coreLevels:WAVE.rewardLevels)+' 强化','#8be08b',1.5);
  rings.push({x:player.x,y:player.y,r:10,vr:900,color:'#8be08b',life:.6,max:.6,width:8,decel:2});
  screenFlash('200,255,210',.2); sound.play('level',{ui:true});
}
function updateWaves(dt){
  if(game.waveState==='idle'){ startWave(); return; }
  game.waveT+=dt;
  if(game.waveState==='break'){
    if(game.waveT>=WAVE.breakT){
      if(game.waveIdx>=game.waveList.length){ game.waveState='done'; beginWipe(); }
      else startWave();
    }
    return;
  }
  if(game.waveState!=='active') return;
  const w=game.cur; w.t+=dt;
  const lock=lockMul();
  /* 开局：先放阵型预警 / 核心蚊，再成团涌入 */
  if(!w.opened&&w.t>=.4){ w.opened=true;
    if(w.kind==='tide'||w.kind==='final'){ const n=Math.round(w.budget*WAVE.tideShare/(w.kind==='final'?2:1));
      const tide=stageSpec().tides[game.tideIndex%stageSpec().tides.length]; w.pool=tide.types||getSpawnPool();
      runTide(w.pattern,n); game.warning=0; w.spawned+=n; }
    else if(w.kind==='core'){ w.champion=spawnChampion(); }
    const burst=Math.round(w.budget*WAVE.openingBurst*(w.kind==='normal'?1.2:.6)), pool=getSpawnPool();
    for(let made=0;made<burst;){ const k=Math.min(burst-made,rndi(4,8)); made+=spawnGroup(k,pool,edgePoint()); }
    w.spawned+=burst;
  }
  if(w.kind==='final'&&!w.second&&w.t>=w.span*.5){ w.second=true; runTide('pincer+wall',Math.round(w.budget*WAVE.tideShare/2)); w.spawned+=Math.round(w.budget*WAVE.tideShare/2); }
  /* 持续刷怪：按预算在 span 秒内匀速涌入，场上达到上限时暂缓 */
  if(w.opened&&w.spawned<w.budget&&enemies.length<spawnCap()){
    w.acc+=w.budget/w.span*dt*lock;
    while(w.acc>=3&&w.spawned<w.budget&&enemies.length<spawnCap()){
      const k=Math.min(Math.floor(w.acc),rndi(3,7),w.budget-w.spawned); w.acc-=k; w.spawned+=spawnGroup(k,w.pool||getSpawnPool()); }
  }
  /* 清除条件：预算刷完、核心蚊已死、场上只剩零星蚊子 */
  const leftover=Math.max(3,Math.ceil(w.budget*WAVE.leftover));
  const championAlive=w.champion&&enemies.includes(w.champion);
  if(w.opened&&w.spawned>=w.budget&&w.t>=w.span*.5&&game.tideEvents.length===0&&!championAlive&&(aliveCount()<=leftover||w.t>w.span*3+40&&aliveCount()<=40)){
    game.waveState='break'; game.waveT=0;
    waveReward(w);
    showBanner('第 '+w.i+' / '+w.n+' 波 · 清除','奖励：生命回复 · 强化拾取'+(w.i<w.n?' · 下一波即将到来':' · 蚊王即将现身'),'#8be08b');
  }
}
/* 调试 / 测试：直接跳到蚊王警报 */
function skipToBoss(){
  game.waveIdx=game.waveList.length; game.waveState='done';
  for(const e of [...enemies]) if(!e.king) killEnemy(e);
  beginWipe();
}
