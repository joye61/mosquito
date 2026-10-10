'use strict';
/* 视口、世界坐标与全局状态 */
const canvas = document.getElementById('game');
let W=0, H=0, DPR=1;
let app=null;
const view = { x:0, y:0 };
function resize(){
  /* 独立客户端可提供等比显示的逻辑视口；桌面继续直接使用窗口尺寸。 */
  const layout=window.GAME_PRESENTATION?.viewport?.();
  if(layout){
    W=layout.width; H=layout.height; DPR=layout.resolution;
    if(app&&app.renderer){ app.renderer.resolution=DPR; app.renderer.resize(W,H); }
    canvas.style.width=layout.cssWidth+'px'; canvas.style.height=layout.cssHeight+'px';
    followPlayer(); return;
  }
  DPR=Math.min(window.devicePixelRatio||1,2);
  W=window.innerWidth; H=window.innerHeight;
  canvas.style.width=W+'px'; canvas.style.height=H+'px';
  if(app&&app.renderer){ app.renderer.resolution=DPR; app.renderer.resize(W,H); }
  followPlayer();
}

/* 蚊王格斗：镜头锁定不再滚动，场地就是整个屏幕（仅留出 HUD 边距），主角与蚊王都被限制在屏内 */
function arenaRect(){
  if(!game.arena) return null;
  const side=Math.min(14,W*.03);
  return { left:view.x+side, right:view.x+W-side, top:view.y+Math.min(76,H*.11), bottom:view.y+H-Math.min(26,H*.05) };
}
function followPlayer(){
  if(game.state==='menu'){ view.x=0; view.y=0; return; }
  if(game.arena){
    view.x=clamp(game.arena.cx-W/2,0,Math.max(0,WORLD.width-W));
    view.y=clamp(game.arena.cy-H/2,0,Math.max(0,WORLD.height-H));
    return;
  }
  view.x=clamp(player.x-W/2,0,Math.max(0,WORLD.width-W));
  view.y=clamp(player.y-H/2,0,Math.max(0,WORLD.height-H));
}
function clampToArena(p,pad=0){
  const a=arenaRect(); if(!a) return;
  p.x=clamp(p.x,a.left+pad,a.right-pad); p.y=clamp(p.y,a.top+pad,a.bottom-pad);
}
function viewportBounds(margin=0){
  return { left:view.x-margin, top:view.y-margin, right:view.x+W+margin, bottom:view.y+H+margin };
}
function outsideWorld(p,margin=0){
  return p.x < -margin || p.x > WORLD.width+margin || p.y < -margin || p.y > WORLD.height+margin;
}
function inViewport(p,margin=0){
  const b=viewportBounds(margin);
  return p.x>=b.left && p.x<=b.right && p.y>=b.top && p.y<=b.bottom;
}

/* phase：hunt 大地图打波次（waveState：idle→intro→active→break，全部波次清除后才进入下一步）→ wipe 清屏 → warning 蚊王警报（静音/暂停/警告演出）→ intro 蚊王登场 → boss 格斗 → clear 关卡完成 */
const game = { state:'menu', time:0, stage:1, phase:'hunt', phaseT:0, wave:1, tideIndex:0, burstN:0, burstT:0, burstCd:0, ctrlHint:0,
  waveIdx:0, waveState:'idle', waveT:0, waveList:[], cur:null, wavesCleared:0,
  mode:'stage', runWeapon:'block', kills:0, level:1, xp:0, xpNeed:6, score:0, pendingLevels:0, shake:0, warning:0, tideName:'',
  seed:0, arena:null, stageKills:0, stagesCleared:0, report:null, startStage:1,
  ult:0, ultCast:null, ultStorm:0, wultCd:30, wultCast:null, equip:0, swapCd:0, equipT:0, drawT:0, streak:0, streakT:0, killTally:0,
  lockLv:0, lockT:0, lockAnchor:null, orbCombo:0, orbComboT:0, telegraphs:[], tideEvents:[],
  buffs:{} };  /* buffs：限时增益剩余秒数，键见 TIMED_BUFFS；pickups.js 刷出 / 拾取，player.js 与 enemies.js 读取 */
const player = { atkT:99, atkAng:0, atkId:'', x:0, y:0, r:14, hp:100, maxhp:100, inv:0, face:1, dir:'down', dotT:0, dotDps:0, debuffT:0, hitT:0, hitAng:0, hitMax:.3, slowT:0, slowAmt:0, pushT:0, pushX:0, pushY:0,
  dashCh:3, dashRe:0, dashT:0, dashVx:0, dashVy:0, quiet:0, lastMove:{x:1,y:0} };
const S = { damage:1, attackSpeed:1, moveSpeed:1, crit:.05, critMult:1.5, pickup:48, lifesteal:0, aoe:1,
  count:0, drawDur:3, drawBonus:.25, burstMul:1, burstCdMul:1, burstBonus:1, burstTwice:false, armor:0, graceBonus:0, armorShock:false, regen:PLAYER.regen, dashCd:PLAYER.dash.cd, ultRate:1, ultFast:false, ultStorm:false, xpMul:1, perks:{} };

/* 仅携带一把武器，保留数组与 game.equip 接口供武器系统使用；武器无能量限制。 */
let ownedWeapons=[], wcd={};
let enemies=[], orbs=[], particles=[], blood=[], dmgTexts=[], bolts=[], projectiles=[], rings=[], pickups=[];
let chains=[], bossShots=[], hazards=[], zones=[];
/* 武器实体 */
let gasClouds=[], bats=[], fences=[], blasts=[], novas=[], laserBeams=[], flameJets=[], strikeQueue=[], webNets=[];
let arrays=[], fireFields=[], frostFields=[], gasJets=[], dashTrails=[], afterimages=[];
let pickupGroup=null, pickupGroupId=0;
const mapWorld={chunks:new Map(),active:[],facilities:[],decor:[],solids:[],patches:[],key:''};

function freshReport(){
  return {environmentKills:0,lampKills:0,fanKills:0,activations:0,choices:0,damage:0,lastHit:null,death:null,peakEnemies:0,bossKills:0};
}
function sourceInfo(source,kind='bite'){
  if(source&&source.name)return {name:source.name,kind:source.kind||kind};
  if(source&&source.king)return {name:source.king.name,kind};
  if(source&&ENEMY_TYPES[source.type])return {name:ENEMY_TYPES[source.type].name,kind};
  return {name:'未知伤害来源',kind};
}
function recordPlayerDamage(amount,source){
  if(!game.report)return;
  game.report.damage+=amount;
  const hit={...sourceInfo(source),time:game.time};
  game.report.lastHit=hit;
  if(player.hp<=0)game.report.death=hit;
}
function setPlayerDot(duration,dps,source,replace=false){
  if(replace||!(player.dotT>0)||dps>=player.dotDps){
    player.dotDps=dps; player.dotSource=sourceInfo(source,'poison');
  }
  player.dotT=replace?duration:Math.max(player.dotT,duration);
}
function storageNotice(message,error){
  if(error)console.error(message,error);
  const el=document.getElementById('storageStatus');
  el.textContent=message; el.hidden=false;
}
const RECORD_KEY=window.GAME_PRESENTATION?.recordKey||'mz_records_stages';
function readRecords(){
  try{
    const raw=localStorage.getItem(RECORD_KEY);
    const data=raw===null?{best:0,bestStage:0,clears:0,runs:0}:JSON.parse(raw);
    if(!data||!Number.isFinite(data.best)||data.best<0||!Number.isInteger(data.bestStage)||data.bestStage<0||
      !Number.isInteger(data.clears)||data.clears<0||!Number.isInteger(data.runs)||data.runs<0)throw new Error('Invalid run record');
    return {data,writable:true};
  }catch(error){
    storageNotice('历史记录无法读取；本局仍可游玩，但不会覆盖损坏的记录。',error);
    return {data:{best:0,bestStage:0,clears:0,runs:0},writable:false};
  }
}
function persistRun(score,cleared){
  const result=readRecords(),best=result.data.best,isBest=score>best;
  if(result.writable){
    const data={best:Math.max(score,best),bestStage:Math.max(result.data.bestStage,game.stagesCleared),
      clears:result.data.clears+(cleared?1:0),runs:result.data.runs+1};
    try{ localStorage.setItem(RECORD_KEY,JSON.stringify(data)); }
    catch(error){ storageNotice('战绩保存失败；本局结果仍在屏幕上，重载后可能无法保留。',error); }
  }
  return {best,isBest};
}
window.addEventListener('resize',resize); resize();

/* 关卡与波次：每关 = 4 个计时阶段 + 1 个蚊王阶段，game.wave = (关-1)×5 + 阶段 */
function stageSpec(){ return STAGES[game.stage-1]; }
function stageWaves(){ return (typeof WAVE_OVERRIDE==='number'&&WAVE_OVERRIDE>0)?WAVE_OVERRIDE:stageSpec().waves; }
/* 蚊种池按波次进度分 4 个阶段逐步加入新蚊种 */
function stagePhaseIndex(){ return Math.min(4,1+Math.floor(4*Math.max(0,game.waveIdx-1)/Math.max(1,stageWaves()))); }
const LATE_HP_SCALE = [1,1,1,1,1.35,1.8,2.2,2.6];
const LATE_DMG_SCALE = [1,1,1,1,1.1,1.23,1.34,1.46];
const LATE_CAP_BONUS = [0,0,0,0,20,38,54,70];

/* 成长公式 */
function waveHpMult(){
  const late=LATE_HP_SCALE[Math.min(game.stage-1,LATE_HP_SCALE.length-1)]||1;
  return (BAL.hpBase||1)*(1+(BAL.rampHp||0)*Math.max(0,game.waveIdx-1))*Math.pow(BAL.hpGrow, game.wave-1)*(1+BAL.stageHp*Math.pow(game.stage-1,BAL.stageExp||1.5))*late;
}
function waveDmgMult(){
  const late=LATE_DMG_SCALE[Math.min(game.stage-1,LATE_DMG_SCALE.length-1)]||1;
  return (BAL.dmgBase||1)*(1+(BAL.rampDmg||0)*Math.max(0,game.waveIdx-1))*Math.pow(BAL.dmgGrow, game.wave-1)*(1+(BAL.stageDmg||0)*(game.stage-1))*late;
}
function waveXpMult(){ return 1+BAL.xpGrow*(game.wave-1); }
function sizeMult(){ return Math.min(1+0.004*game.wave, 1.08); }
/* 仅供绘制用：后期体型增长上限 4%，不影响碰撞、命中或任何数值。 */
function visualSizeMult(){ return Math.min(1+0.002*game.wave, 1.04); }
function speedMult(){ return Math.min(1+0.035*game.wave, 1.9); }
function spawnCap(){
  const late=LATE_CAP_BONUS[Math.min(game.stage-1,LATE_CAP_BONUS.length-1)]||0;
  return Math.min(WAVE.capBase+WAVE.capPerWave*game.wave+late, 640, WAVE.capMax+late);
}
function spawnInterval(){ return Math.max(0.6-0.022*game.wave, 0.12); }
function eliteChance(){ return Math.min(0.05+0.012*game.wave, 0.35); }
function xpNeed(level){ return Math.floor((4+level*2.05+level*level*.145+level*level*level*.0055)*(1+.18*(game.stage-1))); }
/* 武器质变阶梯：武器等级达到 TIER_LV[n-1] 即进入第 n 形态（共 9 个形态，越往后越晚、越夸张；等级没有上限，第 9 形态之后只继续成长数值） */
const TIER_LV = [1,5,9,13,17,23,30,38,48];
const TIER_MAX = TIER_LV.length;
function skillTier(level){ let t=1; for(let i=1;i<TIER_MAX;i++) if(level>=TIER_LV[i]) t=i+1; return t; }
/* 武器等级进入下一形态还差几级（已是最高形态返回 0） */
function tierNextLv(level){ const t=skillTier(level); return t>=TIER_MAX?0:TIER_LV[t]; }

/* 永久增益：前 6 次质变固定在 3 / 6 / 10 / 15 / 20 / 25，之后每 10 级进入一次超载 */
const PERK_CORE_LV = [3,6,10,15,20,25];
function perkMilestoneLevelAt(index){ return index<PERK_CORE_LV.length?PERK_CORE_LV[index]:30+(index-PERK_CORE_LV.length)*10; }
function perkLv(id){ return Math.max(0,Math.floor((S.perks&&S.perks[id])||0)); }
function perkHas(id,n){ return perkLv(id)>=n; }
function perkMs(id,lv=perkLv(id)){ let n=0; while(perkMilestoneLevelAt(n)<=lv) n++; return n; }
function perkOverloadRank(id,lv=perkLv(id)){ void id; return lv>=30?1+Math.floor((lv-30)/10):0; }
function perkNextMilestoneLv(id,lv=perkLv(id)){ void id; for(let i=0;i<80;i++){ const need=perkMilestoneLevelAt(i); if(need>lv) return need; } return 0; }
function perkNeedToNext(id,lv=perkLv(id)){ const next=perkNextMilestoneLv(id,lv); return next?Math.max(0,next-lv):0; }
function perkCurve(lv,segments,overRate=0,cap=Infinity){
  let left=Math.max(0,lv), total=0;
  for(const [count,step] of segments){
    if(left<=0) break;
    const take=count===Infinity?left:Math.min(left,count);
    total+=take*step;
    left-=take;
  }
  total*=1+perkOverloadRank('',lv)*overRate;
  return Math.min(cap,total);
}
function perkValue(id,lv=perkLv(id)){
  switch(id){
    case 'dmg': return perkCurve(lv,[[10,.09],[20,.06],[Infinity,.03]],.06);
    case 'aspd': return perkCurve(lv,[[8,.11],[12,.07],[20,.035],[Infinity,.015]],.05,2.4);
    case 'aoe': return perkCurve(lv,[[8,.07],[12,.04],[20,.02],[Infinity,.01]],.04,.8);
    case 'crit': return perkCurve(lv,[[8,.045],[12,.028],[20,.016],[Infinity,.008]],.04,.5+perkOverloadRank(id,lv)*.015);
    case 'move': return perkCurve(lv,[[8,.09],[12,.055],[20,.03],[Infinity,.015]],.06,1.5+perkOverloadRank(id,lv)*.06);
    case 'hp': return perkCurve(lv,[[10,14],[20,9],[Infinity,6]],.05);
    case 'magnet': return perkCurve(lv,[[8,.28],[12,.16],[20,.08],[Infinity,.035]],.08,5.5);
    case 'armor': return perkCurve(lv,[[8,.03],[12,.016],[20,.008],[Infinity,.004]],.04,.5+perkOverloadRank(id,lv)*.015);
    case 'ult': return perkCurve(lv,[[8,.25],[12,.14],[20,.08],[Infinity,.04]],.08,5.8);
    case 'lifesteal': return perkCurve(lv,[[10,.14],[20,.08],[Infinity,.045]],.05);
  }
  return 0;
}
function perkCountBonus(lv=perkLv('aoe')){
  let bonus=0;
  if(lv>=3) bonus++;
  if(lv>=10) bonus++;
  if(lv>=20) bonus++;
  if(lv>=30) bonus++;
  if(lv>=50) bonus++;
  if(lv>=70) bonus++;
  return Math.min(6,bonus);
}
function perkDashCd(lv=perkLv('move')){
  const mul=1-(lv>=3?.18:0)-(lv>=20?.08:0)-perkOverloadRank('move',lv)*.03;
  return Math.max(.82,PLAYER.dash.cd*mul);
}
function perkHpRegenBonus(lv=perkLv('hp')){
  return (lv>=3?1.5:0)+(lv>=15?1.2:0)+(lv>=25?1.8:0)+perkOverloadRank('hp',lv)*.8;
}
function perkCritMultBonus(lv=perkLv('crit')){
  return (lv>=10?.18:0)+(lv>=20?.22:0)+perkOverloadRank('crit',lv)*.08;
}
function perkXpMul(lv=perkLv('magnet')){
  return 1+(lv>=6?.25:0)+(lv>=25?.15:0)+perkOverloadRank('magnet',lv)*.05;
}
function perkMilestoneText(id,index){
  const s=STATS[id];
  if(!s) return '';
  if(index<(s.evo||[]).length) return 'Lv.'+perkMilestoneLevelAt(index)+' · '+s.evo[index];
  return 'Lv.'+perkMilestoneLevelAt(index)+' · ★超载'+(index-PERK_CORE_LV.length+1)+'：'+(s.over||'每层收益继续抬升，并把该系质变推进到更夸张的终局表现。');
}
function perkEffectText(id,lv=perkLv(id)){
  switch(id){
    case 'dmg': return '攻击 ×'+(1+perkValue(id,lv)).toFixed(2);
    case 'aspd': return '攻速 ×'+(1+perkValue(id,lv)+(lv>=10?Math.min(.22,(game.fireHeat||0)*.06):0)+(game.overclockT>0?.25:0)).toFixed(2);
    case 'aoe': return '范围 ×'+(1+perkValue(id,lv)).toFixed(2)+' · 数量 +'+perkCountBonus(lv);
    case 'crit': return '暴击 '+Math.round((.05+perkValue(id,lv))*100)+'% · 暴伤 ×'+(1.5+perkCritMultBonus(lv)).toFixed(2);
    case 'move': return '移速 ×'+(1+perkValue(id,lv)+(lv>=10?Math.min(.24,(game.moveCharge||0)*.04):0)).toFixed(2)+' · 冲刺CD '+perkDashCd(lv).toFixed(2)+'s';
    case 'hp': return '生命 +'+Math.round(perkValue(id,lv))+' · 脱战回血 '+(PLAYER.regen+perkHpRegenBonus(lv)).toFixed(1)+'/s';
    case 'magnet': return '拾取 ×'+(1+perkValue(id,lv)).toFixed(2)+' · 经验 ×'+perkXpMul(lv).toFixed(2);
    case 'armor': return '减伤 '+Math.round(perkValue(id,lv)*100)+'% · 受击保护 +'+((lv>=3?.1:0)+(lv>=20?.08:0)+perkOverloadRank(id,lv)*.02).toFixed(2)+'s';
    case 'ult': return '雷能 ×'+(1+perkValue(id,lv)).toFixed(2)+(perkHas('ult',3)?' · 瞬引':'' )+(perkHas('ult',6)?' · 余雷':'' );
    case 'lifesteal': return '击杀回血 '+perkValue(id,lv).toFixed(1)+(game.feastT>0?' · 血宴中':'');
  }
  return '';
}
function perkApply(id,next,prev=perkLv(id)){
  if(!STATS[id]) throw new Error('Invalid perk reward');
  S.perks[id]=Math.max(0,Math.floor(next)||0);
  STATS[id].apply(S.perks[id],Math.max(0,Math.floor(prev)||0));
  return S.perks[id];
}

/* 雷能（大招充能）阶段：用于主角光效与 HUD */
function ultStage(){ const r=game.ult; return r>=100?3:r>=66?2:r>=33?1:0; }
function ultReady(){ return game.ult>=100&&!game.ultCast; }
function fxScale(){ return Math.min(1.3,1+(game.wave-1)*0.005+(typeof equippedTier==='function'?equippedTier()*0.02:0)); }
