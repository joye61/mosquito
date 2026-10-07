'use strict';
/* 敌人系统：生成 / 行为 / 伤害 / 受击 / 关卡刷怪 */

/* 能力词条：随波次解锁，让蚊子越来越强、能力越来越多 */
const AFFIXES = {
  swift:    { name:'迅捷', color:'#4fc3f7', minWave:3, apply(e){ e.speed*=1.5; } },
  giant:    { name:'巨大', color:'#ff8a65', minWave:4, apply(e){ e.r*=1.12; e.vr*=1.06; e.hp*=2; e.maxhp*=2; } },
  regen:    { name:'再生', color:'#66bb6a', minWave:5, apply(e){ e.regen=3; } },
  volatile: { name:'易爆', color:'#ff9800', minWave:6, apply(e){ e.volatile=true; } },
  shield:   { name:'护盾', color:'#64b5f6', minWave:7, apply(e){ e.shield=40*waveHpMult(); } },
  enraged:  { name:'狂暴', color:'#e53935', minWave:8, apply(e){ e.enraged=true; } },
};
function rollAffixes(e){
  const n=game.wave;
  let count = n>=20?3 : n>=12?2 : n>=5?1 : 0;
  if(e.elite) count++;
  if(count<=0) return;
  const pool = Object.keys(AFFIXES).filter(id => n >= AFFIXES[id].minWave);
  const chosen = shuffle(pool).slice(0, Math.min(count, pool.length));
  e.affixes = chosen;
  for(const id of chosen) AFFIXES[id].apply(e);
}

function nearestEnemy(maxDist){ let best=null,bd=maxDist;
  for(const e of enemies){ const d=dist(player,e); if(d<bd){bd=d;best=e;} } return best; }
/* 由近到远排序的敌人列表，供各武器优先锁定最近目标 */
function nearestList(maxDist){ return enemies.filter(e=>dist(player,e)<maxDist).sort((a,b)=>dist(player,a)-dist(player,b)); }
/* 蚊王对击退/牵引的抗性 */
function kb(e){ return e.king?0.25:1; }
function nearestTo(x,y,maxDist){ let best=null,bd=maxDist;
  for(const e of enemies){ const d=Math.hypot(x-e.x,y-e.y); if(d<bd){bd=d;best=e;} } return best; }
function healPlayer(amount){
  if(!(amount>0)) return 0;
  const miss=Math.max(0,player.maxhp-player.hp);
  player.hp=Math.min(player.maxhp,player.hp+amount);
  const over=Math.max(0,amount-miss);
  if(perkHas('lifesteal',10)&&over>0){
    const cap=player.maxhp*(.08+(perkHas('lifesteal',25)?.04:0)+perkOverloadRank('lifesteal')*.02);
    player.bloodShield=Math.min(cap,(player.bloodShield||0)+over*(.65+perkOverloadRank('lifesteal')*.05));
  }
  return over;
}

/* 受击：白闪 + 受击方向的火花与血雾 + 体型挤压；血量越低身体变化越明显（见 visuals.js 伤势层） */
function hurtEnemy(e, dmg, canCrit, showNum=true, source=null){
  if(e.dead)return false;
  if(e.king&&(e.ai.state==='intro'||e.ai.state==='revive'))return false;
  let d=dmg, crit=false;
  if(e.ai&&e.ai.vuln) d*=1.4;
  if(e.frozen>0) d*=1.5;
  else if(source&&source.frost&&e.king) d*=1.5;  /* 蚊王免疫冻结，但寒冰来源对蚊王保留 ×1.5（与校准木桩的冻结加成对齐） */
  if(e.dmgMark>0) d*=1.12+perkOverloadRank('dmg')*.03;
  if(perkHas('dmg',6)&&e.hp<e.maxhp*.3) d*=1.28+(perkHas('dmg',20)?.08:0)+perkOverloadRank('dmg')*.03;
  const critChance=S.crit+(e.critMark>0?.12:0);
  if(canCrit && Math.random()<critChance){ d*=S.critMult; crit=true; }
  if(e.shield>0){ const absorbed=Math.min(e.shield,d); e.shield-=absorbed; d-=absorbed; e.shieldHit=.15; }
  e.hp-=d;
  const impactRatio=Math.max(d,dmg*.35)/Math.max(1,e.maxhp);
  const hitFrom=source&&Number.isFinite(source.x)&&Number.isFinite(source.y)?source:player;
  e.flash=Math.max(e.flash||0,(crit?.18:.13)+Math.min(.07,impactRatio*(e.king?.16:.22))+(e.king?.02:0));
  e.hitT=Math.max(e.hitT||0,(e.king?.18:.28)+Math.min(e.king?.08:.12,impactRatio*(e.king?.2:.28))+(crit?.06:0));
  e.hitAng=hitFrom&&Number.isFinite(hitFrom.x)&&Number.isFinite(hitFrom.y)?Math.atan2(e.y-hitFrom.y,e.x-hitFrom.x):angOf(player,e);
  if(d>0)fxEnemyHit(e,d,crit,source);
  if(d>0&&e.frostShell>0&&(!source||source.kind!=='frostShatter')){
    e.frostShell-=d;
    if(e.frostShell<=0){
      e.frostShell=0;
      if(e.frozen>0) e.frozen=Math.max(.12,e.frozen*.35);
      shatterBurst(e);
    }
  }
  if(showNum && dmgTexts.length<160){
    const ratio=d/Math.max(1,e.maxhp), hot=!crit&&ratio>.12;
    const color=crit?'#ffd54f':(ratio>.24?'#ff6b3d':(hot?'#ff9a3d':'#ffffff'));
    const scale=(crit?1.55:1.05)+Math.min(1.05,ratio*2.7)+(hot?.16:0)+(e.king?.12:0);
    addDmgText(e.x+rnd(-8,8),e.y-e.r-10,Math.round(d),color,scale,{kind:'damage',crit,hot,ratio});
  }
  if(perkHas('dmg',15)&&(crit||d>Math.max(12,e.maxhp*.08))) e.dmgMark=Math.max(e.dmgMark||0,2.4);
  if(perkHas('ult',20)&&e.shocked>0&&!(e.conductT>game.time-.18)){ e.conductT=game.time; addUlt(.35+perkOverloadRank('ult')*.08); }
  if(crit&&!game.critBusy&&perkHas('crit',3)) critPerks(e,d);
  if(e.hp<=0){
    if(e.king&&!e.isClone&&e.ai.revives>0){ beginRevive(e); return crit; }
    killEnemy(e,source);
  }
  return crit;
}
/* 暴击强化：溅射 → 连锁 → 震击 → 破绽 → 追猎 → 风暴眼 */
function critPerks(e,d){
  game.critBusy=true;
  const n=perkLv('crit');
  const splash=.28+(n>=10?.08:0)+perkOverloadRank('crit')*.03;
  for(const o of [...enemies]) if(o!==e&&Math.hypot(o.x-e.x,o.y-e.y)<78+o.r+perkOverloadRank('crit')*8) hurtEnemy(o,d*splash,false,false,{kind:'perk-crit-splash',color:'#ffd54f'});
  if(n>=10){ e.shocked=Math.max(e.shocked||0,.45+perkOverloadRank('crit')*.08); }
  if(n>=15){ e.critMark=Math.max(e.critMark||0,3.2); }
  if(n>=6){ let cur=e, left=3+perkOverloadRank('crit'); const seen=new Set([e]);
    while(left-->0){ let nx=null,nd=150; for(const o of enemies){ if(seen.has(o))continue; const dd=dist(cur,o); if(dd<nd){nd=dd;nx=o;} }
      if(!nx)break; seen.add(nx); bolts.push({pts:[{x:cur.x,y:cur.y},{x:nx.x,y:nx.y}],life:.2,max:.2,width:2.4,color:'#ffd54f'}); hurtEnemy(nx,d*.32,false,false,{kind:'perk-crit-chain',color:'#ffd54f'}); cur=nx; } }
  if(n>=20){
    let nx=null, nd=190+perkOverloadRank('crit')*18;
    for(const o of enemies){ if(o===e) continue; const dd=dist(e,o); if(dd<nd){ nd=dd; nx=o; } }
    if(nx){ bolts.push({pts:[{x:e.x,y:e.y},{x:nx.x,y:nx.y}],life:.18,max:.18,width:2.2,color:'#fff3b0'}); hurtEnemy(nx,d*.24,false,false,{kind:'perk-crit-seek',color:'#fff3b0'}); }
  }
  if(n>=25){
    game.critTally=(game.critTally||0)+1;
    if(game.critTally%5===0){
      fxVoxelBurstRing(player.x,player.y,10,96,.24,['#ffd54f','#ffffff'],6,'spark');
      for(const o of [...enemies]) if(dist(o,player)<96+o.r) hurtEnemy(o,d*.2,false,false,{kind:'perk-crit-storm',color:'#ffd54f'});
    }
  }
  game.critBusy=false;
}

function killEnemy(e,source=null){
  const idx=enemies.indexOf(e); if(idx<0)return; e.dead=true; enemies.splice(idx,1);
  const perkSource=source&&String(source.kind||'').indexOf('perk-')===0;
  if(game.report&&source&&(source.kind==='lamp'||source.kind==='fan')){ game.report.environmentKills++; if(source.kind==='lamp')game.report.lampKills++; else game.report.fanKills++; }
  game.kills++; game.stageKills++; game.killTally++;
  game.streak++; game.streakT=2.5;
  if(game.streak%25===0) fxStreak(game.streak);
  game.burstN=(game.burstT>0?game.burstN:0)+1; game.burstT=.4;
  if(game.burstN===16&&!(game.burstCd>0)){ game.burstCd=4; fxMassClear(); }
  if(!e.isClone) addUlt(e.type==='boss'?8:e.elite?1.8:.42);
  if(player.hp<player.maxhp||perkHas('lifesteal',10)){
    let heal=S.lifesteal*(game.feastT>0?2:1);
    if(e.elite&&perkHas('lifesteal',3)) heal+=player.maxhp*.08;
    if(perkHas('lifesteal',6)&&game.killTally%12===0) heal+=player.maxhp*.04;
    if(heal>0){
      const over=healPlayer(heal);
      if(perkHas('lifesteal',15)&&(heal>2||over>0)){
        rings.push({x:player.x,y:player.y,r:10,vr:360,color:'#ff8fb3',life:.3,max:.3,width:4,decel:2});
        for(const o of enemies) if(dist(o,player)<70+o.r) hurtEnemy(o,heal*dmgMul()*.75,false,false,{kind:'perk-lifesteal',color:'#ff8fb3'});
      }
      if(perkHas('lifesteal',25)&&game.killTally%25===0){ game.feastT=Math.max(game.feastT||0,4.2+perkOverloadRank('lifesteal')*.35); addDmgText(player.x,player.y-58,'血宴！','#ff8fb3',1.35); }
    }
  }
  if(e.xp>0){ const a=rnd(0,TAU), sp=rnd(40,150), near=dist(e,player)<260;
    orbs.push({x:e.x,y:e.y,val:e.xp*S.xpMul,r:4,phase:rnd(0,TAU),life:ORB_LIFE,max:ORB_LIFE,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,vac:perkHas('magnet',3)&&near}); }
  if(perkHas('magnet',20)&&!perkSource){
    for(const o of orbs) if(Math.hypot(o.x-e.x,o.y-e.y)<220){ o.vac=true; }
    for(const o of enemies) if(o!==e&&!o.king&&Math.hypot(o.x-e.x,o.y-e.y)<90+o.r){ const a=angOf(o,e); o.x+=Math.cos(a)*18; o.y+=Math.sin(a)*18; }
  }
  if(perkHas('hp',10)&&player.hp<player.maxhp*.55&&game.killTally%8===0) orbs.push({x:e.x,y:e.y,val:0,heal:.05,r:5,phase:rnd(0,TAU),life:8,max:8});
  const color = e.type==='boss'?'#ff8a65':(ENEMY_TYPES[e.type]?ENEMY_TYPES[e.type].body:'#fff');
  bloodBurst(e.x,e.y,e.type==='boss'?2.6:1.1,'#b71c1c');
  explosion(e.x,e.y,color,e.type==='boss'?2.5:1.05);
  if(perkHas('dmg',10)&&!perkSource&&!e.king){
    const R=48+perkMs('dmg')*8+perkOverloadRank('dmg')*12;
    rings.push({x:e.x,y:e.y,r:8,vr:R/.28,color:'#ff9d4d',life:.28,max:.28,width:4,decel:2});
    for(const o of [...enemies]) if(Math.hypot(o.x-e.x,o.y-e.y)<R+o.r) hurtEnemy(o,(12+game.level*1.2)*dmgMul()*(1+perkOverloadRank('dmg')*.08),false,false,{kind:'perk-dmg-blast',color:'#ff9d4d'});
  }
  if(perkHas('dmg',20)&&!perkSource&&(e.dmgMark>0||e.elite)){
    let cur=e, left=1+(perkHas('dmg',25)?1:0)+perkOverloadRank('dmg');
    const seen=new Set([e]);
    while(left-->0){ let nx=null,nd=210; for(const o of enemies){ if(seen.has(o)) continue; const d=dist(cur,o); if(d<nd){ nd=d; nx=o; } }
      if(!nx) break; seen.add(nx); bolts.push({pts:[{x:cur.x,y:cur.y},{x:nx.x,y:nx.y}],life:.22,max:.22,width:3,color:'#ff9d4d'}); hurtEnemy(nx,(14+game.level)*dmgMul()*.7,false,false,{kind:'perk-dmg-wave',color:'#ff9d4d'}); cur=nx; }
  }
  if(perkHas('dmg',25)&&!perkSource&&game.killTally%15===0){
    fxVoxelBurstRing(player.x,player.y,10,110,.28,['#ff9d4d','#ffffff'],7,'spark');
    for(const o of [...enemies]) if(dist(o,player)<110+o.r) hurtEnemy(o,(18+game.level*1.3)*dmgMul()*.55,false,false,{kind:'perk-dmg-tide',color:'#ff9d4d'});
  }
  if(perkHas('lifesteal',20)&&!perkSource){
    const nx=nearestTo(e.x,e.y,170);
    if(nx&&nx!==e){ bolts.push({pts:[{x:e.x,y:e.y},{x:nx.x,y:nx.y}],life:.18,max:.18,width:2.2,color:'#ff8fb3'}); hurtEnemy(nx,(8+game.level*.7)*dmgMul(),false,false,{kind:'perk-life-chain',color:'#ff8fb3'}); healPlayer(player.maxhp*.015); }
  }
  fxDeath(e);
  if(e.frozen>0) shatterBurst(e);
  const quiet=game.phase==='wipe';
  if(!quiet&&!e.king&&!e.isClone) sound.play(e.elite||e.champion?'killBig':'kill');
  if(e.behavior==='split'&&!quiet){ for(let i=0;i<3;i++){ if(enemies.length<spawnCap()+40)
      spawnEnemy('aedes', false, e.x+rnd(-16,16), e.y+rnd(-16,16)); } }
  if(e.behavior==='virus'&&!quiet) hazards.push({kind:'poison',owner:null,source:sourceInfo(e,'poison'),x:e.x,y:e.y,r:58,warn:.35,wmax:.35,life:4,dps:5*waveDmgMult()});
  if(e.type==='toxin'&&!quiet) hazards.push({kind:'poison',owner:null,source:sourceInfo(e,'poison'),x:e.x,y:e.y,r:44,warn:.2,wmax:.2,life:2.6,dps:3*waveDmgMult()});
  if(e.volatile&&!quiet){ explosion(e.x,e.y,'#ff9800',1.8); for(const en of [...enemies]){ if(Math.hypot(en.x-e.x,en.y-e.y)<80+en.r){ hurtEnemy(en,20*waveHpMult()*.5,true); } } }
  if(e.king&&!e.isClone) kingDefeated(e);
  else if(e.isClone) fxCloneDeath(e);
  if(e.egg) orbs.push({x:e.x,y:e.y,val:0,heal:.03,r:5,phase:0,life:8,max:8});
  if(e.champion){ for(let k=0;k<3;k++) orbs.push({x:e.x+rnd(-40,40),y:e.y+rnd(-40,40),val:0,heal:.06,r:5,phase:rnd(0,TAU),life:10,max:10}); addDmgText(e.x,e.y-e.r-20,e.cname+' 已击破！','#ffd54f',1.6); screenFlash('255,230,150',.25); slowmo(.4,.4); }
  else if(e.elite&&!e.isClone&&Math.random()<.5) orbs.push({x:e.x,y:e.y,val:0,heal:.06,r:5,phase:rnd(0,TAU),life:9,max:9});
}

/* 主角受击：红闪、受击方向的挤压后仰、喷血；生命越低身体伤势越重（见 visuals.js drawPlayer）。
   受击后有 PLAYER.hitGrace 秒的连击保护；冲刺位移与雷霆审判（前摇 + 落雷）期间无敌，因为这些动作需要时间 */
/* 冲刺位移与位移后的相位在普通战斗和蚊王格斗里都完全无敌；雷霆审判施放期间同样完全无敌 */
function dashGuarding(){ return player.dashT>0||(player.phaseT>0); }
function skillInvulnerable(){ return !!game.ultCast||dashGuarding(); }
function damagePlayer(dmg,source=null){
  if(player.inv>0||skillInvulnerable()||game.buffs.shield>0||game.state!=='playing'||game.phase==='intro'||game.phase==='wipe'||game.phase==='warning') return false;
  if(player.bloodShield>0){ const block=Math.min(player.bloodShield,dmg); player.bloodShield-=block; dmg-=block; if(block>0) rings.push({x:player.x,y:player.y,r:10,vr:240,color:'#ff8fb3',life:.18,max:.18,width:3,decel:2}); }
  if(dmg<=0) return false;
  if(perkHas('hp',6)&&player.hp<player.maxhp*.3) dmg*=.78;
  if(player.armorRush>0) dmg*=.88;
  if(perkHas('armor',15)&&player.quiet>8){ dmg*=.78; player.quiet=0; rings.push({x:player.x,y:player.y,r:10,vr:320,color:'#d7ecff',life:.26,max:.26,width:4,decel:2}); }
  dmg*=Math.max(.2,1-S.armor);
  if(S.armorShock) for(const e of enemies){ const d=dist(e,player); if(d<150+e.r){ const a=angOf(player,e); e.x+=Math.cos(a)*(150-Math.min(d,150)+40)*kb(e); e.y+=Math.sin(a)*(150-Math.min(d,150)+40)*kb(e); } }
  player.hp-=dmg; player.inv=PLAYER.hitGrace+S.graceBonus; player.quiet=0; shake(7); fxHurt();
  player.hitT=player.hitMax=.35; player.hitAng=source&&Number.isFinite(source.x)?angOf(source,player):rnd(0,TAU);
  recordPlayerDamage(dmg,source);
  fxPlayerHit(dmg);
  if(perkHas('armor',10)){
    const pulse=(7+game.level*.65)*dmgMul()*(1+perkOverloadRank('armor')*.08);
    for(const e of enemies) if(dist(e,player)<92+e.r) hurtEnemy(e,pulse,false,false,{kind:'perk-armor-shard',color:'#d7ecff'});
  }
  if(perkHas('armor',20)) player.armorRush=Math.max(player.armorRush||0,2.2+perkOverloadRank('armor')*.25);
  if(perkHas('hp',20)&&player.hp<player.maxhp*.45&&player.hpPulseT<=0){
    player.hpPulseT=5;
    player.hp=Math.min(player.maxhp,player.hp+player.maxhp*.04);
    rings.push({x:player.x,y:player.y,r:10,vr:360,color:'#ffb3b3',life:.32,max:.32,width:5,decel:2});
    for(const e of enemies) if(dist(e,player)<110+e.r){ const a=angOf(player,e); e.x+=Math.cos(a)*30*kb(e); e.y+=Math.sin(a)*30*kb(e); }
  }
  if(player.hp<=0&&perkHas('hp',25)&&player.lastStand<=0){
    player.lastStand=40;
    player.hp=player.maxhp*(.12+perkOverloadRank('hp')*.03);
    player.inv=Math.max(player.inv,1.2);
    addDmgText(player.x,player.y-66,'强撑！','#ffb3b3',1.45);
    fxVoxelBurstRing(player.x,player.y,10,100,.36,['#ffb3b3','#ffffff'],7,'bone');
    return true;
  }
  if(player.hp<=0){ player.hp=0; gameOver(); }
  return true;
}

/* 生成 */
function edgePoint(){
  const b=viewportBounds(40);
  const side=rndi(0,3);
  if(side===0)return{x:rnd(b.left,b.right),y:b.top};
  if(side===1)return{x:rnd(b.left,b.right),y:b.bottom};
  if(side===2)return{x:b.left,y:rnd(b.top,b.bottom)};
  return{x:b.right,y:rnd(b.top,b.bottom)};
}
function spawnEnemy(type, elite=false, x0, y0){
  const spec=ENEMY_TYPES[type];
  const p=(x0!=null)?{x:x0,y:y0}:edgePoint();
  const hp=spec.hp*waveHpMult()*(elite?5:1);
  const e={ type, x:p.x, y:p.y,
    r:spec.r*sizeMult()*ENEMY_SCALE*(elite?ENEMY_ELITE_SCALE:1),
    vr:enemyBaseR(spec.r)*visualSizeMult()*ENEMY_SCALE*(elite?1.1:1),
    hp, maxhp:hp, dmg:spec.dmg*waveDmgMult()*(elite?2:1),
    speed:Math.min(ENEMY_RUN_MAX,spec.speed*speedMult()*(1+.04*game.lockLv)), bite:spec.bite, biteCd:0,
    xp:spec.xp*(elite?4:1)*waveXpMult()*BAL.xpBase, behavior:spec.behavior, dot:spec.dot||null, debuff:!!spec.debuff,
    flash:0, hitT:0, hitAng:0, wingPhase:rnd(0,TAU), frozen:0, slowT:0, slow:0, elite, blood:0, affixes:[],
    shield:(spec.shield||0)*waveHpMult(), specialCd:rnd(1.2,3.5), dive:null, spawnT:.45, seed:rnd(0,1000),
    flank:Math.random()<.55?(Math.random()<.5?-1:1):0 };
  rollAffixes(e); e.speed=Math.min(e.speed,ENEMY_RUN_MAX);
  enemies.push(e);
  if(game.state==='playing') fxEnemySpawn(e);
  return e;
}
function getSpawnPool(){
  const spec=stageSpec(), phase=stagePhaseIndex(), pool=[];
  for(let i=0;i<phase;i++) pool.push(...spec.pool[i]);
  return pool;
}
function enemyBudget(){
  const cap=spawnCap();
  return bossAlive()?Math.min(cap,24+game.wave):cap;
}

/* ---------- 怪潮阵型：全部带预警（地面红色标记 + 屏幕边缘箭头），读懂阵型就能找到缺口 ---------- */
const viewRadius=()=>Math.hypot(W/2,H/2)+60;
const worldPoint=(x,y)=>({x:clamp(x,20,WORLD.width-20),y:clamp(y,20,WORLD.height-20)});
const ringPoint=(c,r,a)=>worldPoint(c.x+Math.cos(a)*r,c.y+Math.sin(a)*r);
function addTelegraph(t){ game.telegraphs.push({max:t.dur,...t}); }
/* tideCtx：蚊王战中由蚊王召来的阵型，蚊子归蚊王所有（蚊王倒下时一并覆灭，经验减少） */
let tideCtx=null;
function afterDelay(delay,fn){
  const ctx=tideCtx;
  game.tideEvents.push({t:delay,fn:()=>{ const prev=tideCtx; tideCtx=ctx; fn(); tideCtx=prev; }});
}
function tideSpawn(type,x,y,opts){
  if(enemies.length>=(tideCtx?enemyBudget()+10:spawnCap()+80)) return null;
  const p=worldPoint(x,y), e=spawnEnemy(type,!tideCtx&&Math.random()<eliteChance()*.5,p.x,p.y);
  if(e&&tideCtx){ e.owner=tideCtx.owner; e.xp*=.4; }
  if(e&&opts) Object.assign(e,opts);
  return e;
}
function bossTide(e){
  const k=e.king, ph=e.ai.phase, list=['burst','pincer'];
  if(ph>=2) list.push('wall','gapring');
  if(ph>=3) list.push('collapse','stampede');
  const spec=pick(list), n=10+game.stage*3+ph*4;
  tideCtx={owner:e}; TIDE_PATTERNS[spec](k.minions,n); tideCtx=null;
  game.warning=1.5; game.tideName='蚊王召集 · '+TIDE_NAMES[spec];
}
const SWEEP_TYPES=['aedes','diver','culex'];
const TIDE_PATTERNS = {
  burst(pool,n){
    const c={x:player.x,y:player.y}, P=ringPoint(c,viewRadius(),rnd(0,TAU));
    addTelegraph({kind:'marker',x:P.x,y:P.y,r:100,dur:1.4,color:'#ff6e6e',ax:P.x,ay:P.y});
    afterDelay(1.4,()=>{ for(let i=0;i<n;i++) tideSpawn(pick(pool),P.x+rnd(-90,90),P.y+rnd(-90,90)); });
  },
  pincer(pool,n){
    const c={x:player.x,y:player.y}, a=rnd(0,TAU);
    for(const side of [0,1]){ const P=ringPoint(c,viewRadius(),a+side*Math.PI);
      addTelegraph({kind:'marker',x:P.x,y:P.y,r:100,dur:1.5,color:'#ff6e6e',ax:P.x,ay:P.y});
      afterDelay(1.5,()=>{ for(let i=0;i<Math.ceil(n/2);i++) tideSpawn(pick(pool),P.x+rnd(-100,100),P.y+rnd(-100,100)); }); }
  },
  wall(pool,n){
    const c={x:player.x,y:player.y}, a=rnd(0,TAU), R=viewRadius(), B=ringPoint(c,R,a);
    const cnt=Math.min(32,n), gap=rndi(3,cnt-4), sp=Math.min(190,170+game.wave*2), len=cnt*34;
    const lx=-Math.sin(a), ly=Math.cos(a), vx=-Math.cos(a)*sp, vy=-Math.sin(a)*sp, life=(R*2.3)/sp;
    addTelegraph({kind:'wall',x:B.x,y:B.y,ang:a+Math.PI/2,len,gapAt:(gap-cnt/2)*34,gapW:34*3,dur:1.6,color:'#ff6e6e',ax:B.x,ay:B.y,dir:a});
    afterDelay(1.6,()=>{ for(let i=0;i<cnt;i++){ if(i>=gap&&i<gap+3) continue; const o=(i-cnt/2)*34;
      tideSpawn(pick(pool.filter(t=>SWEEP_TYPES.includes(t)).concat(['culex'])),B.x+lx*o,B.y+ly*o,{sweep:{vx,vy,t:life}}); } });
  },
  gapring(pool,n){
    const c={x:player.x,y:player.y}, R=viewRadius(), g=rnd(0,TAU), gw=1.25;
    addTelegraph({kind:'ring',x:c.x,y:c.y,r:R,gapA:g,gapW:gw,dur:1.7,color:'#ff6e6e',ax:null});
    afterDelay(1.7,()=>{ const cnt=Math.max(24,n);
      for(let i=0;i<cnt;i++){ const a=g+gw/2+(TAU-gw)*(i+.5)/cnt, P=ringPoint(c,R,a); tideSpawn(pick(pool),P.x,P.y); } });
  },
  collapse(pool,n){
    const c={x:player.x,y:player.y}, r0=Math.min(330,Math.min(W,H)*.46);
    addTelegraph({kind:'collapse',x:c.x,y:c.y,r:r0+40,dur:1.5,color:'#ff6e6e',ax:null});
    afterDelay(1.5,()=>{ const cnt=Math.max(40,Math.round(n*1.2));
      for(let i=0;i<cnt;i++){ const a=i*TAU/cnt, r=r0+(i%2)*40, P=ringPoint(c,r,a), life=2.1;
        tideSpawn(pick(pool),P.x,P.y,{sweep:{vx:(c.x-P.x)/life,vy:(c.y-P.y)/life,t:life}}); } });
  },
  spiral(pool,n){
    const c={x:player.x,y:player.y}, a0=rnd(0,TAU), cnt=Math.max(30,n);
    addTelegraph({kind:'ring',x:c.x,y:c.y,r:viewRadius(),gapA:0,gapW:0,dur:1.2,color:'#ffb74d',ax:null,soft:true});
    for(let i=0;i<cnt;i++) afterDelay(1.2+i*.07,()=>{ const P=ringPoint({x:player.x,y:player.y},viewRadius()+(i%3)*18,a0+i*.55); tideSpawn(pick(pool),P.x,P.y); });
  },
  stampede(pool,n){
    const c={x:player.x,y:player.y}, a=rnd(0,TAU), R=viewRadius(), B=ringPoint(c,R,a), sp=210, life=(R*2.4)/sp;
    const vx=-Math.cos(a)*sp, vy=-Math.sin(a)*sp, lx=-Math.sin(a), ly=Math.cos(a);
    addTelegraph({kind:'lane',x:B.x,y:B.y,ang:a+Math.PI,len:R*2.3,w:130,dur:1.4,color:'#ff6e6e',ax:B.x,ay:B.y});
    const fast=pool.filter(t=>['aedes','diver'].includes(t)); const src=fast.length?fast:['aedes'];
    afterDelay(1.4,()=>{ const cnt=Math.max(16,Math.round(n*.8));
      for(let i=0;i<cnt;i++){ const row=Math.floor(i/2), side=i%2?1:-1; tideSpawn(pick(src),B.x+lx*side*32+Math.cos(a)*row*30,B.y+ly*side*32+Math.sin(a)*row*30,{sweep:{vx,vy,t:life}}); } });
  },
};
function runTide(spec,count){
  const parts=spec.split('+'), per=Math.round(count*.8/Math.max(1,parts.length*.8));
  const tides=stageSpec().tides, tide=tides[game.tideIndex%tides.length]; game.tideIndex++;
  const pool=tide.types||getSpawnPool();
  game.tideName=parts.map(p=>TIDE_NAMES[p]).join(' + ')+' · '+tide.name; game.warning=2;
  for(const p of parts) TIDE_PATTERNS[p](pool,per);
}
function lockSquad(lv){
  if(game.phase!=='hunt'||game.waveState!=='active'||enemies.length>=spawnCap()+30) return;
  const pool=getSpawnPool(), type=pick(pool);
  for(let s=0;s<(lv>=3?2:1);s++){ const base=edgePoint();
    for(let i=0;i<3+lv*2&&enemies.length<spawnCap()+30;i++) spawnEnemy(type,false,base.x+rnd(-60,60),base.y+rnd(-60,60)); }
}
/* 阵型事件与预警的计时；刷怪本身由 waves.js 的波次系统负责 */
function updateSpawn(dt){
  for(let i=game.tideEvents.length-1;i>=0;i--){ const ev=game.tideEvents[i]; ev.t-=dt; if(ev.t<=0){ game.tideEvents.splice(i,1); ev.fn(); } }
  for(let i=game.telegraphs.length-1;i>=0;i--){ const tg=game.telegraphs[i]; tg.dur-=dt; if(tg.dur<=0) game.telegraphs.splice(i,1); }
}

/* 敌人移动与行为 */
const ENEMY_GRID=new Map();
function buildEnemyGrid(){
  ENEMY_GRID.clear();
  for(const e of enemies){ if(e.king||e.egg)continue;
    const k=(Math.floor(e.x/48)+100)*4096+(Math.floor(e.y/48)+100); const c=ENEMY_GRID.get(k); if(c)c.push(e); else ENEMY_GRID.set(k,[e]); }
}
/* 软分离：蚊子不会叠成一个点，而是围成一圈，包围感更强 */
function separateEnemy(e,dt){
  const cx=Math.floor(e.x/48), cy=Math.floor(e.y/48); let px=0,py=0;
  for(let ox=-1;ox<=1;ox++)for(let oy=-1;oy<=1;oy++){
    const c=ENEMY_GRID.get((cx+ox+100)*4096+(cy+oy+100)); if(!c)continue;
    for(const o of c){ if(o===e)continue; const dx=e.x-o.x, dy=e.y-o.y, m=e.r+o.r;
      const d2=dx*dx+dy*dy; if(d2>=m*m||d2<.01)continue; const d=Math.sqrt(d2), f=(m-d)/m; px+=dx/d*f; py+=dy/d*f; } }
  if(px||py){ e.x+=px*90*dt; e.y+=py*90*dt; }
}
/* 远程蚊子：毒蚊吐毒液（落地成毒池）、疟蚊射毒针（快）、病毒蚊吐孢球（慢，落地成毒池）。都有 0.5 秒前摇，站着不动必中 */
const RANGED = {
  toxin:    { speed:300, dmg:.7, r:8,  color:'#9cff57', cd:3.6, min:150, max:440, pool:{r:46,life:3,dpsMul:.45} },
  anopheles:{ speed:430, dmg:.6,r:5,  color:'#ff6e5a', cd:3.2, min:130, max:420, pool:null },
  virus:    { speed:190, dmg:.65, r:10, color:'#d4ff3a', cd:4.2, min:160, max:460, pool:{r:58,life:3.5,dpsMul:.5} },
};
function rangedShot(e){
  const spec=RANGED[e.type]; if(!spec||bossShots.length>420)return;
  const lead=spec.speed<350?.4:.15, tx=player.x+(player.vx||0)*lead, ty=player.y+(player.vy||0)*lead, a=Math.atan2(ty-e.y,tx-e.x);
  bossShots.push({x:e.x,y:e.y,vx:Math.cos(a)*spec.speed,vy:Math.sin(a)*spec.speed,r:spec.r,dmg:e.dmg*spec.dmg,color:spec.color,life:2.4,owner:e,
    pool:spec.pool?{r:spec.pool.r,life:spec.pool.life,dps:e.dmg*spec.pool.dpsMul}:null});
  sound.play('spray');
}
function explodeBomber(e){
  const R=72+e.r*.4;
  explosion(e.x,e.y,'#fb8c00',1.8); bloodBurst(e.x,e.y,1.2);
  if(Math.hypot(player.x-e.x,player.y-e.y)<R+player.r*.5) damagePlayer(e.dmg,{...sourceInfo(e,'explosion'),x:e.x,y:e.y});
  for(const o of enemies) if(o!==e&&o.behavior==='bomber'&&Math.hypot(o.x-e.x,o.y-e.y)<R) o.fuse=Math.min(o.fuse>0?o.fuse:9,.35);
  rings.push({x:e.x,y:e.y,r:10,vr:R/.2,color:'#ff9800',life:.25,max:.25,width:5,decel:2});
  killEnemy(e);
}
function updateEnemies(dt){
  buildEnemyGrid();
  for(let i=enemies.length-1;i>=0;i--){
    if(game.state==='gameover')return;
    const e=enemies[i]; if(!e) continue; e.flash-=dt; e.wingPhase+=dt*(e.hp<e.maxhp*.3&&!e.king?18:30);
    e.hitT=Math.max(0,e.hitT-dt); e.spawnT=Math.max(0,e.spawnT-dt);
    if(e.poisoned>0)e.poisoned-=dt; if(e.shocked>0)e.shocked-=dt; if(e.shieldHit>0)e.shieldHit-=dt; if(e.frostHit>0)e.frostHit-=dt;
    if(e.dmgMark>0)e.dmgMark-=dt; if(e.critMark>0)e.critMark-=dt;
    if(e.frostShell>0&&!(e.frozen>0)) e.frostShell=Math.max(0,e.frostShell-dt*Math.max(8,e.maxhp*.02));
    if(e.regen>0 && e.hp<e.maxhp){ e.hp=Math.min(e.hp+e.regen*dt, e.maxhp); }
    if(inViewport(e,e.r*2))enemyAura(e,dt);
    if(e.egg) continue;
    if(e.biteCd>0) e.biteCd-=dt; /* 冷却在追击途中就走完：接触的第一瞬间必定能咬 */
    if(e.frozen>0){ e.frozen-=dt; continue; }
    let sp=e.speed; if(e.slowT>0){ e.slowT-=dt; sp*=(1-(e.king?Math.min(e.slow,.35):e.slow)); }
    if(e.webT>0){ e.webT-=dt; sp*=0.12; }
    if(e.king) sp=Math.min(sp*e.ai.mv,BOSS_RUN_MAX);
    if(e.enraged && e.hp<e.maxhp*0.3){ sp*=1.6; }
    if(!e.king) sp=Math.min(sp,ENEMY_RUN_MAX)*stickyMul(e);
    if(!e.king && !e.owner && !e.sweep && dist(e,player)>Math.max(W,H)*2+600){
      const p=edgePoint(); e.x=p.x; e.y=p.y;
    }
    if(!e.king)e.specialCd-=dt;
    if(e.champion) championAI(e,dt);
    let d=dist(e,player);
    if(!e.king&&e.behavior==='diver'){
      if(e.diveWarn>0){ e.diveWarn-=dt; sp*=.2;
        if(e.diveWarn>.12) e.diveAng=Math.atan2(player.y-e.y,player.x-e.x);
        if(e.diveWarn<=0){ e.diveWarn=0; e.dive={vx:Math.cos(e.diveAng)*270,vy:Math.sin(e.diveAng)*270,t:.62}; e.specialCd=3.6; } }
      else if(e.specialCd<=0&&!e.dive&&d<560){ e.diveWarn=.6; e.diveAng=Math.atan2(player.y-e.y,player.x-e.x); e.flash=.25; }
    }
    if(!e.king&&RANGED[e.type]){ const rs=RANGED[e.type];
      if(e.windT>0){ e.windT-=dt; sp*=.3; if(e.windT<=0) rangedShot(e); }
      else{ e.shootCd=(e.shootCd===undefined?rnd(1,3):e.shootCd)-dt; if(e.shootCd<=0&&d>rs.min&&d<rs.max){ e.windT=.5; e.flash=.25; e.shootCd=(rs.cd+rnd(0,1.2))/Math.min(1.8,1+game.wave*.02); } } }
    if(!e.king&&e.behavior==='caller'&&e.specialCd<=0){
      e.specialCd=5;
      for(let j=0;j<3&&enemies.length<spawnCap()+40;j++) spawnEnemy(j===0?'diver':'culex',false,e.x+rnd(-35,35),e.y+rnd(-35,35));
      rings.push({x:e.x,y:e.y,r:8,vr:180,color:'#8c9eff',life:.45,max:.45,width:3,decel:2});
    }
    if(!e.king&&e.behavior==='jammer'&&d<190){
      player.debuffT=Math.max(player.debuffT,.3);
    }
    if(e.king&&e.ai.dash){ e.x+=e.ai.dash.vx*dt; e.y+=e.ai.dash.vy*dt; }
    else if(e.sweep){ e.x+=e.sweep.vx*dt; e.y+=e.sweep.vy*dt; e.sweep.t-=dt; if(e.sweep.t<=0) e.sweep=null; }
    else if(e.dive){
      e.x+=e.dive.vx*dt; e.y+=e.dive.vy*dt; e.dive.t-=dt;
      if(e.dive.t<=0)e.dive=null;
    }
    else if(!(e.cmd&&cmdMove(e,dt))){
      const target=eligibleForLamp(e)&&e.lure?e.lure:player;
      let a=Math.atan2(target.y-e.y,target.x-e.x);
      if(!e.king&&e.behavior!=='bomber'&&target===player){
        if(e.flank&&d>120) a+=e.flank*.6*clamp((d-120)/260,0,1);
        if(e.type==='aedes') a+=Math.sin(game.time*5+e.seed)*.7;
      }
      const fs=(e.behavior==='bomber'&&e.fuse>0)?1.15:1;
      e.x+=Math.cos(a)*sp*fs*dt; e.y+=Math.sin(a)*sp*fs*dt;
      if(!e.king) separateEnemy(e,dt); }
    applyWind(e,dt);
    if(!e.king&&!e.sweep&&!e.cmd) obstacleEnemy(e,dt,sp,eligibleForLamp(e)&&e.lure?e.lure:player);
    if(e.king){ e.x=clamp(e.x,e.r,WORLD.width-e.r); e.y=clamp(e.y,e.r,WORLD.height-e.r); if(game.arena&&e.ai.state!=='intro')clampToArena(e,e.r*.45); }
    d=dist(e,player);
    if(e.behavior==='bomber'){
      if(e.fuse>0){ e.fuse-=dt; if(e.fuse<=0){ explodeBomber(e); continue; } }
      else if(d<125){ e.fuse=.8; e.flash=.3; }
      if(d<28){ explodeBomber(e); continue; }
    } else if(d<player.r+e.r*(e.king?.8:1)&&!(e.king&&(e.ai.state==='revive'||e.ai.state==='intro'))){
      if(e.biteCd<=0){ const hit=damagePlayer(e.dmg,e); e.biteCd=hit?e.bite:0; /* 被连击保护挡住时下一帧就重试：围得越多，掉血越快 */
        if(e.dot&&hit)setPlayerDot(e.dot.dur,e.dot.dps,e,true);
        if(e.debuff&&hit) player.debuffT=5;
        if(e.behavior==='mother'){ e.blood++; e.dmg*=1.15; e.r=Math.min(e.r+1,22); e.vr=Math.min(e.vr+.5,15); }
        if(e.behavior==='leech'){ e.hp=Math.min(e.maxhp,e.hp+e.maxhp*.18); e.feedT=.5; } }
    }
  }
}
