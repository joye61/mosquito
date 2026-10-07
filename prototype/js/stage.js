'use strict';
/* 关卡流程：固定数量的波次（普通 / 怪潮 / 核心 / 决战，全部扛过）→ 清屏 → 固定屏幕大小的蚊王格斗 → 关卡完成 → 下一关；第 8 关后通关 */

function startStage(n,{silent=false}={}){
  game.stage=n; game.phase='hunt'; game.phaseT=0; game.arena=null;
  game.wave=(n-1)*5+1; game.tideIndex=0; game.warning=0; game.tideName='';
  game.xpNeed=xpNeed(game.level); game.stageKills=0; game.seed=freshLayoutSeed(); game.lockLv=0; game.lockT=0; game.lockAnchor=null; planWaves();
  enemies=[]; orbs=[]; pickups=[]; pickupGroup=null; hazards=[]; bossShots=[]; zones=[]; blood=[]; rings=[]; particles=[]; FX.decals=[];
  clearWeaponEntities();
  player.x=WORLD.width/2; player.y=WORLD.height/2; player.dotT=0; player.dotDps=0; player.dotSource=null; player.debuffT=0; player.slowT=0; player.pushT=0;
  player.inv=1.2;
  followPlayer(); resetWorld();
  if(!silent){
    const sp=stageSpec();
    fxStageStart(sp);
    showBanner('第 '+n+' 关 · '+sp.name,sp.sub+' · 蚊王：'+KINGS[n-1].name,'#4fd1ff');
  }
}
function beginWipe(){
  game.phase='wipe'; game.phaseT=0; game.warning=0;
  hazards=[]; bossShots=[]; zones=[];
  sound.play('warning'); screenFlash('255,240,200',.35); shake(18);
  showBanner('清屏！','蚊群覆灭 · 有什么东西正在逼近……','#ffd54f');
  fxWipe();
}
function updateWipe(dt){
  game.phaseT+=dt;
  const list=enemies.filter(e=>!e.king).sort((a,b)=>dist(a,player)-dist(b,player));
  const share=Math.ceil(list.length*dt/1.1)+2;
  for(const e of list.slice(0,share)) killEnemy(e);
  if(game.phaseT>=1.8&&!enemies.some(e=>!e.king)) beginWarning();
  else if(game.phaseT>=3.5) { for(const e of [...enemies]) if(!e.king) killEnemy(e); beginWarning(); }
}
/* 蚊王挑战：跳过全部波次，直接走蚊王警报 → 登场 → 格斗；蚊王与关卡里的完全一致（同一套 KINGS / 同一套 spawnBoss） */
function beginBossChallenge(){
  game.waveIdx=game.waveList.length; game.waveState='done'; game.wavesCleared=game.waveList.length;
  beginWarning();
}
/* 蚊王警报仪式：镜头锁定 → 突然静音 + 画面近乎暂停 → 红色 WARNING 警报横幅 + 心跳暗角 + 地面震颤与巨影逼近 → 白光，蚊王砸落 */
const WARNING_LEN = 4.8;
function beginWarning(){
  game.arena={cx:view.x+W/2,cy:view.y+H/2};
  followPlayer(); clampToArena(player,player.r);
  game.phase='warning'; game.phaseT=0; game.wave=game.stage*5; game.warnCue=0;
  hazards=[]; bossShots=[]; zones=[]; banner_hide();
  sound.hush(WARNING_LEN-.3); slowmo(1.5,.05); FX.rumble=0;
}
function banner_hide(){ const b=document.getElementById('banner'); if(b)b.classList.remove('show'); }
function updateWarning(){
  game.phaseT+=FX.raw||0.016; const t=game.phaseT;
  if(t>=1.0&&game.warnCue<1){ game.warnCue=1; sound.play('warning',{force:true}); }
  if(t>=2.2&&game.warnCue<2){ game.warnCue=2; sound.play('rumble',{force:true}); }
  if(t>=3.3&&game.warnCue<3){ game.warnCue=3; sound.play('warning',{force:true}); sound.play('rumble',{force:true}); }
  FX.rumble=t>1.4?Math.min(1,(t-1.4)/2.6)*8:0;
  if(t>=WARNING_LEN) enterArena();
}
function enterArena(){
  game.phase='intro'; game.phaseT=0; FX.rumble=0;
  const e=spawnBoss(), k=e.king;
  screenFlash('255,255,255',.9); FX.hush=0;
  fxArenaLock(k);
}
function stageCleared(e){
  game.phase='clear'; game.phaseT=0; game.stagesCleared=Math.max(game.stagesCleared,game.stage);
  const last=game.stage>=STAGE_COUNT;
  if(game.mode==='boss'){ showBanner('蚊王挑战成功',e.king.name+' 已被击倒','#ffd54f'); return; }
  showBanner(last?'全部蚊王覆灭！':'第 '+game.stage+' 关通关','蚊群随之溃散 · 领取强化后进入'+(last?'终章':'下一关'),e.king.glow);
}
function updateClear(dt){
  game.phaseT+=dt;
  if(game.mode==='boss'){ if(game.phaseT>=3.4) bossChallengeCleared(); return; }
  const done=pendingRewards()===0;
  if(game.phaseT>=3.4&&(done||game.phaseT>=30)){
    if(game.stage>=STAGE_COUNT) victory(); else startStage(game.stage+1);
  }
}
/* 蚊王挑战通关：不发奖励、不写入闯关记录，直接出结算 */
function bossChallengeCleared(){
  if(game.state!=='playing')return;
  game.state='victory'; document.body.classList.remove('in-run');
  sound.stop(); sound.play('level',{ui:true});
  game.score=computeScore();
  uiGameOver(game.score,readRecords().data.best,false,true);
}
function pendingRewards(){ return game.pendingLevels+(pickupGroup!==null?1:0); }

function updateStage(dt){
  if(game.phase==='hunt') updateWaves(dt);
  else if(game.phase==='wipe') updateWipe(dt);
  else if(game.phase==='warning') updateWarning();
  else if(game.phase==='clear') updateClear(dt);
  else game.phaseT+=dt;
}

/* 跳关试玩：补偿“每次都选升级宝箱的认真玩家”在该关开头应有的成长（角色等级、武器等级、永久增益点数），使后续关卡可直接体验 */
function grantCatchUp(stage){
  if(stage<=1)return;
  const i=Math.min(stage-1,CATCHUP.level.length-1), levels=CATCHUP.level[i]-1;
  for(let n=0;n<levels;n++){ game.level++; player.maxhp+=LEVEL_GROWTH.hp; S.damage+=LEVEL_GROWTH.damage; }
  game.xpNeed=xpNeed(game.level);
  ownedWeapons=[newWeapon(ownedWeapons[0]?ownedWeapons[0].id:'block',CATCHUP.weapon[i])];
  const points=CATCHUP.perk[i];
  for(const id of Object.keys(CATCHUP.perkShare)){ const lv=Math.round(points*CATCHUP.perkShare[id]); if(lv>0) perkApply(id,lv,0); }
  player.hp=player.maxhp;
}
function victory(){
  if(game.state!=='playing')return;
  game.state='victory'; document.body.classList.remove('in-run');
  sound.stop(); sound.play('level',{ui:true});
  const score=computeScore(); game.score=score;
  const {best,isBest}=persistRun(score,true);
  uiGameOver(score,best,isBest,true);
}
function computeScore(){
  if(game.mode==='boss') return Math.round(game.kills*2+game.level*50+Math.max(0,3000-game.time*10)+(game.stagesCleared>0?5000:0));
  return Math.round(game.stagesCleared*5000+game.kills*2+game.level*50+(game.stagesCleared>=STAGE_COUNT?10000:0));
}
