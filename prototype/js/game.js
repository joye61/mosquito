'use strict';
/* 主流程：重置 / 经验 / 结算 / 更新 / 渲染 / 主循环 */

function newWeapon(id,lv=1){ return {id,lv,hot:0,bcd:0}; }
function resetStats(){
  Object.assign(S,{ damage:1, attackSpeed:1, moveSpeed:1, crit:.05, critMult:1.5, pickup:48, lifesteal:0, aoe:1,
    count:0, drawDur:3, drawBonus:.25, burstMul:1, burstCdMul:1, burstBonus:1, burstTwice:false, armor:0, graceBonus:0, armorShock:false, regen:PLAYER.regen, dashCd:PLAYER.dash.cd, ultRate:1, ultFast:false, ultStorm:false, xpMul:1, perks:{} });
}
/* mode：'stage' 正常闯关；'boss' 蚊王挑战（直接面对该关蚊王，起手属性与跳关试玩一致）。weaponId 是起手武器 */
function resetGame(startAt=1,weaponId,mode='stage'){
  startAt=clamp(Math.floor(startAt)||1,1,STAGE_COUNT);
  sound.start();
  clearInput();
  const weapon=weaponId&&WEAPONS[weaponId]?weaponId:'block';
  game.mode=mode==='boss'?'boss':'stage'; game.runWeapon=weapon;
  game.startStage=startAt; game.stagesCleared=game.mode==='boss'?0:startAt-1; game.report=freshReport();
  game.state='playing'; game.time=0; game.kills=0; game.level=1; game.xp=0; game.xpNeed=xpNeed(1); game.score=0; game.pendingLevels=0;
  game.shake=0; game.warning=0; game.tideName='';
  game.buffs={}; game.upgradeMiss=0; game.weaponBag=[]; player.atkT=99;
  game.ult=0; game.ultCast=null; game.ultStorm=0; game.wultCd=WEAPON_ULT.cd; game.wultCast=null; game.equip=0; game.swapCd=0; game.equipT=0; game.drawT=0; game.streak=0; game.streakT=0; game.killTally=0;
  game.lockLv=0; game.lockT=0; game.lockAnchor=null; game.orbCombo=0; game.orbComboT=0; game.telegraphs=[]; game.tideEvents=[];
  game.fireHeat=0; game.shotTally=0; game.overclockT=0; game.critTally=0; game.moveCharge=0; game.moveEchoT=0; game.orbTally=0; game.magnetPulseT=0; game.ultReadyZapT=0; game.ultHalo=0; game.feastT=0; game.armorWaveT=0;
  player.hp=PLAYER.hp; player.maxhp=PLAYER.hp; player.inv=0; player.hitT=0; player.dotT=0; player.dotDps=0; player.dotSource=null; player.debuffT=0;
  player.dashCh=PLAYER.dash.max; player.dashRe=0; player.dashT=0; player.quiet=0; player.vx=0; player.vy=0; player.moving=false; player.dir='down';
  player.phaseT=0; player.bloodShield=0; player.armorRush=0; player.lastStand=0; player.hpPulseT=0;
  resetStats();
  ownedWeapons=[newWeapon(weapon)]; wcd={};
  grantCatchUp(startAt);
  document.getElementById('startScreen').classList.add('hidden');
  document.getElementById('gameover').classList.add('hidden');
  document.getElementById('hud').classList.remove('hidden');
  document.body.classList.add('in-run');
  startStage(startAt,{silent:true});
  game.burstN=0; game.burstT=0; game.burstCd=0; game.ctrlHint=14;
  fxReset(); uiReset();
  if(game.mode==='boss') beginBossChallenge();
  else{
    const sp=stageSpec();
    showBanner('第 '+startAt+' 关 · '+sp.name,sp.sub+' · 蚊王：'+KINGS[startAt-1].name,'#4fd1ff');
  }
}

/* 经验球：掉落时向外弹开；需要主动跑过去捡，连续拾取有连击加成，不捡会消失 */
function collectOrbs(dt){
  if(perkHas('magnet',15)&&game.magnetPulseT<=0&&orbs.length){
    game.magnetPulseT=.4;
    const pool=[...orbs].sort((a,b)=>dist(a,player)-dist(b,player)).slice(0,Math.min(6,orbs.length));
    for(const o of pool) o.vac=true;
  }else game.magnetPulseT=Math.max(0,(game.magnetPulseT||0)-dt);
  const pr=S.pickup*(game.buffs.vacuum>0?2:1), vac=game.phase==='wipe'||game.phase==='clear'||game.phase==='warning'||(game.phase==='hunt'&&game.waveState==='break');
  for(let i=orbs.length-1;i>=0;i--){ const o=orbs[i];
    if(o.vx||o.vy){ o.x+=o.vx*dt; o.y+=o.vy*dt; pushOutOfSolids(o,3); const k=Math.max(0,1-4*dt); o.vx*=k; o.vy*=k; }
    const d=dist(o,player);
    if(vac||o.vac||d<pr||d<26){ const a=Math.atan2(player.y-o.y,player.x-o.x); const pull=vac?900:o.vac?520:d<pr?480:40, mv=Math.min(pull*dt,d);
      o.x+=Math.cos(a)*mv; o.y+=Math.sin(a)*mv; }
    else { o.life-=dt; if(o.life<=0){ spawnParticle(o.x,o.y,'#8fdcff',3,40); orbs.splice(i,1); continue; } }
    if(d<player.r+6){ orbs.splice(i,1);
      if(o.heal){ const h=player.maxhp*o.heal; player.hp=Math.min(player.maxhp,player.hp+h); fxOrbPickup(o,h,game.orbCombo); }
      else{ const mul=1+Math.min(PLAYER.orbCombo.max,game.orbCombo*PLAYER.orbCombo.step);
        const xpGain=o.val*mul*(game.buffs.xp2>0?2:1); gainXp(xpGain); addUlt(.1);
        game.orbTally=(game.orbTally||0)+1;
        game.orbCombo++; game.orbComboT=PLAYER.orbCombo.window;
        fxOrbPickup(o,xpGain,game.orbCombo);
        if(perkHas('magnet',10)&&game.orbTally%8===0){
          rings.push({x:player.x,y:player.y,r:10,vr:420,color:'#7ec8ff',life:.35,max:.35,width:5,decel:2});
          for(const q of orbs) if(dist(q,player)<S.pickup*2.3) q.vac=true;
          for(const e of enemies) if(dist(e,player)<120+e.r&&!e.king){ const a=angOf(e,player); e.x+=Math.cos(a)*18; e.y+=Math.sin(a)*18; }
        }
        if(perkHas('magnet',25)&&game.orbTally%20===0){
          player.hp=Math.min(player.maxhp,player.hp+player.maxhp*.03);
          addUlt(6);
          addDmgText(player.x,player.y-58,'溢彩回收！','#7ec8ff',1.35);
          fxVoxelBurstRing(player.x,player.y,10,92,.26,['#7ec8ff','#ffffff','#ffe066'],6,'glass');
        }
        if(game.orbCombo>=4&&game.orbCombo%2===0) addDmgText(player.x,player.y-34,'拾取连击 ×'+game.orbCombo+'  经验 +'+Math.round((mul-1)*100)+'%','#4fd1ff',1); } } }
}
function gainXp(v){ game.xp+=v;
  while(game.xp>=game.xpNeed){
    game.xp-=game.xpNeed; game.level++; game.xpNeed=xpNeed(game.level); game.pendingLevels++;
    player.maxhp+=LEVEL_GROWTH.hp;
    player.hp=Math.min(player.maxhp,player.hp+LEVEL_GROWTH.hp);
    S.damage+=LEVEL_GROWTH.damage;
  } }

function gameOver(){
  if(game.state==='gameover'||game.state==='victory') return;
  game.state='gameover';
  document.body.classList.remove('in-run');
  sound.stop(); sound.play('gameover',{ui:true});
  const score=computeScore(); game.score=score;
  /* 蚊王挑战是演示 / 练习用途，不计入闯关记录 */
  const {best,isBest}=game.mode==='boss'?{best:readRecords().data.best,isBest:false}:persistRun(score,false);
  fxPlayerDeath();
  uiGameOver(score,best,isBest,false);
}
function fmtTime(s){const m=Math.floor(s/60),ss=Math.floor(s%60);return m+':'+(ss<10?'0':'')+ss;}

function update(dt){
  game.time+=dt;
  if(player.inv>0) player.inv-=dt;
  if(player.hitT>0) player.hitT-=dt;
  if(player.dotT>0&&!skillInvulnerable()){ const dotDt=Math.min(dt,player.dotT);
    player.dotT-=dt; const damage=player.dotDps*dotDt; player.hp-=damage;
    recordPlayerDamage(damage,player.dotSource);
    if(Math.random()<.2) spawnParticle(player.x+rnd(-10,10),player.y+rnd(-10,10),'#8e4a3a',1,30);
    if(player.hp<=0){ player.hp=0; gameOver(); return; } }
  if(player.debuffT>0) player.debuffT-=dt;
  if(game.warning>0) game.warning-=dt;

  if(player.slowT>0) player.slowT-=dt;
  updatePlayerInput();
  const mv=getMove();
  const moveBonus=perkHas('move',10)?Math.min(.24,(game.moveCharge||0)*.04):0;
  const spd=PLAYER.speed*S.moveSpeed*(1+moveBonus)*(game.buffs.haste>0?1.3:1)*ultMoveMul()*(player.slowT>0?1-player.slowAmt:1);
  const ox=player.x, oy=player.y;
  if(!(player.dashT>0)) movePlayer(mv.x*spd*dt,mv.y*spd*dt);
  if(player.pushT>0){ player.pushT-=dt; movePlayer(player.pushX*dt,player.pushY*dt); }
  updatePlayerSystems(dt);
  player.vx=(player.x-ox)/Math.max(dt,1e-6); player.vy=(player.y-oy)/Math.max(dt,1e-6);
  player.moving=Math.hypot(player.x-ox,player.y-oy)>.5;
  if(player.moving&&!(player.dashT>0)) game.moveCharge=Math.min(8,(game.moveCharge||0)+dt*2.4);
  else game.moveCharge=Math.max(0,(game.moveCharge||0)-dt*3.2);
  if(game.overclockT>0) game.overclockT=Math.max(0,game.overclockT-dt);
  if(game.feastT>0) game.feastT=Math.max(0,game.feastT-dt);
  if(game.ultHalo>0) game.ultHalo=Math.max(0,game.ultHalo-dt);
  if(player.phaseT>0) player.phaseT=Math.max(0,player.phaseT-dt);
  if(player.armorRush>0) player.armorRush=Math.max(0,player.armorRush-dt);
  if(player.lastStand>0) player.lastStand=Math.max(0,player.lastStand-dt);
  if(player.hpPulseT>0) player.hpPulseT=Math.max(0,player.hpPulseT-dt);
  if(player.hpPulseT>0) player.hpPulseT=Math.max(0,player.hpPulseT-dt);
  if(perkHas('move',15)&&player.moving&&game.moveCharge>1.3) for(const o of orbs) if(dist(o,player)<S.pickup*1.7) o.vac=true;
  if(perkHas('move',25)&&player.moving&&game.moveCharge>2.8){
    game.moveEchoT=(game.moveEchoT||0)-dt;
    if(game.moveEchoT<=0){
      game.moveEchoT=Math.max(2.2,4.6-perkOverloadRank('move')*.35);
      fxVoxelBurstRing(player.x,player.y,10,84,.24,['#7ee0ff','#ffffff'],6,'glass');
      addDmgText(player.x,player.y-52,'幻步震波','#7ee0ff',1.2);
      for(const e of [...enemies]) if(dist(e,player)<80+e.r) hurtEnemy(e,(10+game.level*1.2)*dmgMul(),true,false,{kind:'perk-move',color:'#7ee0ff'});
    }
  }else game.moveEchoT=Math.max(0,game.moveEchoT||0);
  if(mv.x!==0||mv.y!==0) player.lastMove={x:mv.x,y:mv.y};
  followPlayer();
  syncWorld();
  /* 雷霆审判施放期间锁定正面对着屏幕，移动不再转身（见 tryUlt / playerVoxRenderDir） */
  if(!game.ultCast){
    if(mv.x!==0) player.face=mv.x>0?1:-1;
    faceMove(mv.x,mv.y);
  }
  if(mv.x!==0||mv.y!==0) sound.play('foot');

  updateStage(dt);
  if(game.state!=='playing')return;
  updateEnvironment(dt);
  prepareEnvironmentForces(dt);
  updateWeapons(dt);
  updateWeaponEntities(dt);
  updateBurns(dt);
  updateBosses(dt);
  updateEnemies(dt);
  if(game.state!=='playing')return;
  updateBossShots(dt);
  updateHazards(dt);
  updateZones(dt);
  if(game.state!=='playing')return;
  collectOrbs(dt);
  updatePickups(dt);
  updateSpawn(dt);
  game.report.peakEnemies=Math.max(game.report.peakEnemies,enemies.length);
  updateEffects(dt);
}

function render(){
  followPlayer();
  renderScene();
}

let last=performance.now();
function loop(now){
  const elapsed=Math.max(0,(now-last)/1000);
  const raw=Math.min(elapsed,0.05); last=now;
  FX.t+=raw; FX.raw=raw; adaptQuality(raw);
  updateCamera(elapsed);
  if(FX.slowT>0) FX.slowT-=raw;
  const dt=raw*fxTimeScale();
  if(game.state==='playing'){ update(dt); emitAmbient(dt); watchEvents(); render(); updateHUD(); }
  else if(game.state==='gameover'||game.state==='victory'){ updateEffects(dt); render(); }
  else { updateMenu(raw); render(); }
  sound.update(elapsed);
}
async function boot(){
  try{
    await initRenderer();
    /* 等音效仓库解码完再放行“开始”，保证进游戏的第一声就能响；解码超时不卡住游戏 */
    await Promise.race([sound.ready,new Promise(resolve=>setTimeout(resolve,6000))]);
    uiStartReady();
    document.getElementById('startBtn').onclick=()=>startSelectedRun();
    document.getElementById('restartBtn').onclick=()=>resetGame(game.startStage,game.runWeapon,game.mode);
    document.getElementById('menuBtn').onclick=()=>{
      document.getElementById('gameover').classList.add('hidden');
      document.getElementById('startScreen').classList.remove('hidden');
      document.body.classList.remove('in-run');
      game.state='menu'; game.arena=null; game.stage=1; clearInput(); enemies=[]; clearWeaponEntities(); resetWorld(); uiMenuInit();
    };
    last=performance.now();
    app.ticker.add(()=>loop(performance.now()));
    app.start();
  }catch(error){
    console.error('PixiJS initialization failed.',error);
    const box=document.createElement('div'); box.id='errbox';
    box.style.cssText='position:fixed;top:0;z-index:99999;background:#b71c1c;color:white;padding:12px';
    box.textContent='渲染引擎加载失败：'+error.message;
    document.body.appendChild(box);
    document.getElementById('startBtn').textContent='加载失败，请查看错误提示';
  }
}
boot();
