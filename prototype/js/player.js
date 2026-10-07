'use strict';
/* 主角系统：冲刺 / 雷霆审判（手动大招）/ 脱战回血 / 蚊群锁定 / 武器切换输入。
   设计底线：大招（前摇 + 落雷）施放期间无敌；冲刺位移期间在普通战斗与蚊王格斗里都无敌；其余时间受击后只有极短的连击保护。 */

/* ---------- 冲刺 ---------- */
/* 四向朝向：横向分量不小于纵向时用右侧面（朝左时由渲染水平镜像），否则按上下取背面／正面；松开按键后保持最后朝向 */
function faceMove(dx,dy){
  if(!dx&&!dy) return;
  player.dir=Math.abs(dx)>=Math.abs(dy)?'right':dy<0?'up':'down';
}
function dashThreat(){
  let n=0;
  for(const e of enemies){ const d=dist(e,player); if(d>190)continue;
    if(e.dive||e.diveWarn>0||(e.fuse>0&&d<140)||(e.king&&e.ai&&e.ai.dash)) n++; }
  for(const s of bossShots) if(Math.hypot(s.x-player.x,s.y-player.y)<110) n++;
  for(const h of hazards) if(h.warn>0&&Math.hypot(h.x-player.x,h.y-player.y)<h.r+30) n++;
  for(const z of zones) if(z.warn>0) n++;
  for(const e of enemies) if(e.king&&e.ai&&e.ai.warn&&e.ai.warn.kind!=='band'&&Math.hypot(e.ai.warn.x-player.x,e.ai.warn.y-player.y)<e.ai.warn.r+40) n++;
  return n;
}
/* 蚊王战里冲刺同样无敌，但回能更慢，避免连续冲刺长期无敌 */
function dashCooldown(){ return S.dashCd*(game.arena?PLAYER.dash.bossCdMul:1); }
function tryDash(){
  if(game.state!=='playing'||player.dashT>0||player.dashCh<1) return false;
  if(game.phase==='warning'||game.phase==='intro'||game.phase==='wipe') return false;
  const mv=getMove(); let dx=mv.x, dy=mv.y;
  if(!dx&&!dy){
    const t=nearestEnemy(240);
    if(t){ dx=player.x-t.x; dy=player.y-t.y; const m=Math.hypot(dx,dy)||1; dx/=m; dy/=m; }
    else{ dx=player.lastMove.x; dy=player.lastMove.y; }
  }
  const D=PLAYER.dash;
  player.dashCh--; if(player.dashRe<=0) player.dashRe=dashCooldown();
  player.dashT=D.time; player.dashVx=dx*D.dist/D.time; player.dashVy=dy*D.dist/D.time;
  player.dashHit=new Set(); player.dashStart=game.time; player.dashThreat=dashThreat(); player.dashHp=player.hp;
  if(!game.ultCast){ if(dx) player.face=dx>0?1:-1; faceMove(dx,dy); }   /* 雷霆审判施放期间锁定正面对着屏幕，冲刺也不转身 */
  sound.play('sonic'); fxDash(dx,dy);
  return true;
}
function updateDash(dt){
  if(player.dashCh<PLAYER.dash.max){
    player.dashRe-=dt;
    if(player.dashRe<=0){ player.dashCh++; player.dashRe=player.dashCh<PLAYER.dash.max?dashCooldown():0; fxDashReady(); }
  }
  if(!(player.dashT>0)) return;
  const step=Math.min(dt,player.dashT);
  player.dashT-=dt;
  movePlayer(player.dashVx*step,player.dashVy*step);
  const dvm=Math.hypot(player.dashVx,player.dashVy)||1;
  dashTrails.push({x:player.x,y:player.y,life:.28,max:.28,dx:player.dashVx/dvm,dy:player.dashVy/dvm});
  /* 冲撞：把路径上的普通蚊子推开，帮助冲出包围 */
  for(const e of enemies){ if(player.dashHit.has(e)||e.king||e.egg)continue;
    if(dist(e,player)<player.r+e.r+14){ player.dashHit.add(e);
      const a=angOf(player,e), amt=PLAYER.dash.shove*kb(e)*(e.r>20?.5:1); e.x+=Math.cos(a)*amt; e.y+=Math.sin(a)*amt;
      if(e.dive) e.dive=null; } }
  if(perkHas('move',6)){
    afterimages.push({x:player.x,y:player.y,life:.5,max:.5,dx:player.dashVx/dvm,dy:player.dashVy/dvm});
    for(const e of enemies) if(dist(e,player)<48+e.r&&!(e.dashZapT>game.time-.3)){ e.dashZapT=game.time; hurtEnemy(e,(18+3*game.level)*dmgMul(),true,false); }
  }
  if(player.dashT<=0){
    player.dashT=0;
    if(perkHas('move',20)){ player.phaseT=Math.max(player.phaseT||0,.28+.04*perkOverloadRank('move')); if(!game.arena) player.inv=Math.max(player.inv,.2); }
    if(player.dashThreat>0&&player.hp>=player.dashHp){
      addUlt(5); player.dashRe=Math.max(0,player.dashRe-PLAYER.dash.grazeRefund*S.dashCd); game.report&&(game.report.grazes=(game.report.grazes||0)+1);
      addDmgText(player.x,player.y-48,'险避！','#7ee0ff',1.4); rings.push({x:player.x,y:player.y,r:10,vr:380,color:'#7ee0ff',life:.4,max:.4,width:4,decel:3});
      sound.play('level',{ui:true});
    }
  }
}

/* ---------- 雷能与雷霆审判 ---------- */
function addUlt(v){
  if(game.ultCast) return;
  const was=game.ult; game.ult=Math.min(100,game.ult+v*S.ultRate);
  if(perkHas('ult',15)){
    const a=Math.floor(was/25), b=Math.floor(game.ult/25);
    for(let i=a+1;i<=Math.min(3,b);i++) if(game.state==='playing'&&enemies.length){
      const t=nearestEnemy(520)||player;
      fxLater((i-a)*.04,()=>{ if(game.state==='playing') thunderStrike(t.x+rnd(-14,14),t.y+rnd(-14,14),(8+game.level*.7)*dmgMul(),.55,52); });
    }
  }
  if(was<100&&game.ult>=100){ sound.play('level',{ui:true}); fxUltReady(); }
}
function ultTier(){ let t=1; for(let i=1;i<ULT_TIERS.length;i++) if(game.level>=ULT_TIERS[i].lv) t=i+1; return t; }
function ultSpec(){
  const tier=ultTier(), T=ULT_TIERS[tier-1];
  return { tier, n:T.n, R:T.R, reach:T.reach, maxR:T.maxR, eliteCap:T.elite, kingCap:T.king, slow:T.slow, slowT:T.slowT, name:T.name,
    dmg:(14+1.3*game.level)*T.mul*waveHpMult()*S.damage*(S.ultFast?1.3:1) };
}
function tryUlt(){
  if(game.state!=='playing'||!ultReady()) return false;
  if(game.phase==='warning'||game.phase==='intro'||game.phase==='wipe'||game.phase==='clear') return false;
  const sp=ultSpec();
  game.ult=0; game.ultCast={t:0,wind:S.ultFast?.55:.9,sp,id:++ultSerial,fired:false,bolts:[],next:0,end:0};
  /* 施放期间锁定正面对着屏幕：不转身、不侧面，无敌护体光效以正面呈现 */
  player.dir='down'; player.face=1;
  sound.play('ultimate'); fxUltCharge(sp);
  return true;
}
let ultSerial=0;
/* 视觉：不论落雷总数多少，满特效的落雷只有固定上限（随形态缓慢增加），其余只画细闪电与小环；判定与伤害不受影响 */
const ULT_FULL_BOLTS=[10,11,12,13,14,15];
function ultBoltAt(u,x,y,R,dmg){
  const sp=u.sp||ultSpec();
  u.vi=(u.vi||0)+1;
  const stride=Math.max(1,Math.ceil(sp.n/ULT_FULL_BOLTS[Math.min(5,(sp.tier||1)-1)]));
  fxUltBolt(x,y,R,sp.n>40,sp.tier,stride===1||u.vi%stride===1);
  for(const e of [...enemies]){
    if(Math.hypot(e.x-x,e.y-y)>R+e.r) continue;
    /* 不存在秒杀：精英与蚊王单次审判受到的总伤害有上限，上限随形态提高 */
    const cap=e.king?e.maxhp*sp.kingCap:e.elite?e.maxhp*sp.eliteCap:e.maxhp*1.5;
    if(e.ultId!==u.id){ e.ultId=u.id; e.ultTaken=0; }
    if(sp.slow>0&&!e.king){ e.slowT=Math.max(e.slowT,sp.slowT); e.slow=Math.max(e.slow,sp.slow); }
    const room=cap-e.ultTaken; if(room<=0) continue;
    const d=Math.min(dmg,room); e.ultTaken+=d;
    /* 伤害仍逐道结算；普通蚊只抽样少数目标与少数雷击显示数字，避免数字墙盖住蚊群。 */
    const show=e.elite||e.king||(u.vi%4===1&&Math.floor(e.seed||0)%6===0);
    hurtEnemy(e,d,false,show);
  }
}
function updateUlt(dt){
  if(game.ultStorm>0){
    game.ultStorm-=dt; game.ultStormT=(game.ultStormT||0)-dt;
    if(game.ultStormT<=0){ game.ultStormT=.24; const a=rnd(0,TAU), d=rnd(40,320), sp=ultSpec();
      ultBoltAt({id:'s'+ultSerial,sp},player.x+Math.cos(a)*d,player.y+Math.sin(a)*d,sp.R*.7,sp.dmg*.35); }
  }
  const u=game.ultCast; if(!u) return;
  u.t+=dt;
  if(!u.fired&&u.t>=u.wind){
    u.fired=true; const sp=u.sp, Rmax=Math.max(220,Math.min(Math.max(W,H)*sp.reach,sp.maxR)), cx=player.x, cy=player.y;
    for(let k=0;k<sp.n;k++){ const a=k*2.399963, r=Rmax*Math.sqrt((k+.4)/sp.n);
      u.bolts.push({t:u.wind+k*(1.5/sp.n),x:cx+Math.cos(a)*r,y:cy+Math.sin(a)*r}); }
    for(const e of enemies) if((e.elite||e.king)&&inViewport(e,e.r)&&u.bolts.length<sp.n+8) u.bolts.push({t:u.wind+.5+rnd(0,.8),x:e.x,y:e.y});
    u.end=u.wind+1.7; const tr=sp.tier; shake(10+tr*1.6); screenFlash('235,245,255',.26+.02*tr);
    if(tr>=3) slowmo(.12+.025*tr,.55-.03*tr);
    sound.play('thunder'); if(tr>=3) sound.play('ultimateBody');
  }
  while(u.next<u.bolts.length&&u.bolts[u.next].t<=u.t){ const b=u.bolts[u.next++]; ultBoltAt(u,b.x,b.y,u.sp.R,u.sp.dmg); }
  if(u.fired&&u.next>=u.bolts.length&&u.t>=u.end){
    game.ultCast=null;
    if(S.ultStorm) game.ultStorm=5;
    if(perkHas('ult',25)) game.ultHalo=Math.max(game.ultHalo||0,5+perkOverloadRank('ult')*.4);
  }
}
function ultMoveMul(){ return game.ultCast?.55:1; }

/* ---------- 蚊群锁定：站着不动会招来越来越凶的围猎 ---------- */
function updateLock(dt){
  if(game.phase!=='hunt'||game.waveState!=='active'){ game.lockLv=0; game.lockT=0; game.lockAnchor=null; return; }
  if(!game.lockAnchor||dist(player,game.lockAnchor)>PLAYER.lockRadius){ game.lockAnchor={x:player.x,y:player.y}; game.lockT=0; game.lockLv=0; return; }
  game.lockT+=dt;
  const lv=Math.min(5,Math.floor(game.lockT/PLAYER.lockPulse));
  if(lv>game.lockLv){ game.lockLv=lv;
    if(lv>=2){ addDmgText(player.x,player.y-60,'蚊群锁定 ×'+lv,'#ff6e6e',1.4); sound.play('warning',{ui:true}); }
    if(lv>=1) lockSquad(lv); }
}
function lockMul(){ return 1+.4*game.lockLv; }

/* ---------- 每帧综合更新 ---------- */
/* 限时增益：倒计时与持续效果（无敌光环推开蚊子、再生光环回血）。其余效果在各自的公式里读 game.buffs */
function updateBuffs(dt){
  const b=game.buffs;
  for(const id of Object.keys(b)){ b[id]-=dt; if(b[id]<=0) delete b[id]; }
  if(b.shield>0){
    for(const e of enemies){ const d=dist(e,player), R=118+e.r; if(d<R&&d>0){ const a=angOf(player,e), push=(R-d)*6*dt*kb(e); e.x+=Math.cos(a)*push; e.y+=Math.sin(a)*push; } }
    if(player.dotT>0) player.dotT=0;
  }
  if(b.regen>0&&player.hp>0) player.hp=Math.min(player.maxhp,player.hp+player.maxhp*.03*dt);
}
function updatePlayerSystems(dt){
  updateBuffs(dt);
  if(game.swapCd>0) game.swapCd-=dt;
  if(game.equipT>0) game.equipT-=dt;
  if(game.drawT>0) game.drawT-=dt;
  if(game.streakT>0){ game.streakT-=dt; if(game.streakT<=0) game.streak=0; }
  if(game.burstT>0) game.burstT-=dt;
  if(game.burstCd>0) game.burstCd-=dt;
  if(game.orbComboT>0){ game.orbComboT-=dt; if(game.orbComboT<=0) game.orbCombo=0; }
  player.quiet+=dt;
  if(player.quiet>=PLAYER.regenDelay&&player.hp<player.maxhp&&player.hp>0) player.hp=Math.min(player.maxhp,player.hp+S.regen*dt);
  if(perkHas('ult',10)&&ultReady()&&enemies.length){
    game.ultReadyZapT=(game.ultReadyZapT||0)-dt;
    if(game.ultReadyZapT<=0){
      const t=nearestEnemy(220+perkOverloadRank('ult')*20);
      if(t){
        game.ultReadyZapT=Math.max(.26,.6-perkOverloadRank('ult')*.04);
        bolts.push({pts:[{x:player.x,y:player.y-24},{x:t.x,y:t.y}],life:.16,max:.16,width:2.6,color:'#bfeaff',amp:8});
        hurtEnemy(t,(8+game.level*.7)*dmgMul(),true,false,{kind:'perk-ult',color:'#bfeaff'});
      }
    }
  }else game.ultReadyZapT=0;
  if(game.ultHalo>0&&enemies.length){
    game.ultReadyZapT=Math.max(0,(game.ultReadyZapT||0)-dt*.5);
    if(game.ultReadyZapT<=.12){
      const t=nearestEnemy(180);
      if(t){
        game.ultReadyZapT=.32;
        thunderStrike(t.x,t.y,(10+game.level*.85)*dmgMul(),.35,40+perkOverloadRank('ult')*6);
      }
    }
  }
  if(perkHas('armor',25)&&enemies.length){
    game.armorWaveT=(game.armorWaveT||0)-dt;
    if(game.armorWaveT<=0&&enemies.filter(e=>dist(e,player)<120+e.r).length>=5){
      game.armorWaveT=Math.max(2.2,4.8-perkOverloadRank('armor')*.3);
      rings.push({x:player.x,y:player.y,r:10,vr:420,color:'#d7ecff',life:.34,max:.34,width:5,decel:2});
      for(const e of enemies) if(dist(e,player)<120+e.r){ const a=angOf(player,e); e.x+=Math.cos(a)*26*kb(e); e.y+=Math.sin(a)*26*kb(e); hurtEnemy(e,(7+game.level*.6)*dmgMul(),false,false,{kind:'perk-armor',color:'#d7ecff'}); }
    }
  }else game.armorWaveT=0;
  updateDash(dt);
  updateUlt(dt);
  updateLock(dt);
}
function updatePlayerInput(){
  takePress('slot0'); takePress('slot1'); takePress('slot2'); takePress('next');   /* 只有一把武器，旧的切枪按键直接丢弃 */
  if(takePress('dash')) tryDash();
  if(takePress('ult')) tryUlt();
  if(takePress('wult')) tryWeaponUlt();
}
