'use strict';
/* 蚊王系统：8 关 = 8 位蚊王。清屏 + 警报仪式后在「镜头锁定的整屏」里单挑（不再有边框，屏幕就是战场）。
   每位蚊王有自己的招牌机制（震地腿阵 / 虫卵孵化 / 毒区蔓延 / 吸血锁链 / 变异形态 / 分身与重生 / 瘟疫分裂重生 / 雷暴与双重重生），
   三阶段（HP 66% / 33%）切换，越后期的蚊王体型越大、技能越多、机制越变态。
   所有技能都带预警，可走位躲避。登场演出 / 光环 / 伤势变化见 effects.js、render.js */

const MUTANT_FORMS = [
  { id:'fire',  name:'炎之形态', color:'#ff7a1a', abils:['fissure','shots','bounce','nova','rush','ringburst'] },
  { id:'frost', name:'霜之形态', color:'#7fdcff', abils:['barrage','sweep','spiral','slam','rainwall','rotor'] },
  { id:'toxic', name:'毒之形态', color:'#9cff57', abils:['poison','spit','blight','legsweep','orbs','fanvolley'] },
  { id:'storm', name:'雷之形态', color:'#ffe066', abils:['smite','thunderstorm','tornado','holycross','crossfire','rotor'] },
];
/* 蚊王血量按“名义单体 DPS × 目标时长”生成：
   - DPS 不是写死血量，而是用 skilled 机器人实测回填：逐关跑完波次、记录进入蚊王战时的真实状态，再实测击杀耗时；
   - 目标时长从第 1 关 45 秒爬到第 8 关 120 秒（BOSS_TIME 为设计目标，名义 DPS 按“实测耗时 ≈ 目标时长”逐关校准）；
   - 重生、分身、召唤型蚊王再乘额外系数，避免后期质变后被几秒蒸发。
   校准依据见 tools/bossbench.cjs 的 realfight 模式：旧曲线普遍偏高（早期关卡实测 4~6 倍于目标），逐关缩放后
   前中期约 ×0.16~0.48、后期约 ×0.3~0.6，各关实测击杀时长回到 BOSS_TIME 目标附近；第 8 关保留相对宽裕的血量
   （终局 Boss 的史诗感 + 机器人数值在该战不代表性）。 */
const BOSS_TIME = [45,56,66,78,90,102,112,120];
const BOSS_DMG = [21,31,47,65,117,156,188,221];
/* 蚊王技能的范围系数：落点 / 毒池 / 光环的半径统一放大，弹幕与光束铺得更满 */
const BOSS_AREA = 1.18;
/* 蚊王的视觉与碰撞体型相对原设计缩小到 40%：整个蚊王战的攻击半径 / 预警宽度 / 射程仍按原体型（e.ar）计算，只有身体变小 */
const BOSS_SCALE = .4;
const BOSS_SHOT_CAP = 560;
const BOSS_HP_TUNE = [1.05,1.08,1.1,1.13,1.16,1.2,1.24,1.28];
const BOSS_NOMINAL_DPS = [525,1700,1650,3000,23000,45000,136000,90000];
function nominalBossDps(stage){
  return BOSS_NOMINAL_DPS[Math.min(stage-1,BOSS_NOMINAL_DPS.length-1)];
}
function bossHpForStage(stage,king){
  const traits=king.traits||{}, reviveMul=1+(traits.revives||0)*Math.max(.24,(traits.reviveHp||.35))*.9;
  const cloneMul=1+(traits.cloneMax||0)*.11, summonMul=1+(king.summonBonus||0)*.025;
  return Math.round(nominalBossDps(stage)*BOSS_TIME[stage-1]*BOSS_HP_TUNE[stage-1]*reviveMul*cloneMul*summonMul);
}
const KINGS = [
  { id:'crane',  name:'大蚊首领', epithet:'震地巨兽', tip:'弹跳冲撞 · 踏地连震 · 扫腿 · 地裂', body:'#6d4c41', glow:'#ff9800', shot:'#ffb74d', r:60, hp:0, dmg:0, speed:90, cd:1.5,
    minions:['culex','aedes','diver'], traits:{},
    phases:[['bounce','stomp','summon','nova','fanvolley'],['bounce','stomp','legsweep','fissure','summon','ringburst','rush'],['bounce','stomp','legsweep','fissure','slam','barrage','wall','rush','ringburst','rainwall']] },
  { id:'mother', name:'蚊母', epithet:'万卵之母', tip:'产卵孵化 · 缠网 · 编队护卫 · 蚊墙', body:'#ad1457', glow:'#ff4081', shot:'#ff80ab', r:64, hp:0, dmg:0, speed:76, cd:1.55,
    minions:['aedes','culex','splitter','caller'], summonBonus:4, traits:{},
    phases:[['layeggs','silk','summon','guard','orbs'],['layeggs','hatchall','silk','wall','shots','guard','ringburst','orbs'],['layeggs','hatchall','silk','wall','barrage','spiral','summon','slam','orbs','rainwall','crossfire']] },
  { id:'toxin',  name:'毒蚊王', epithet:'腐沼君主', tip:'毒液喷吐 · 毒区蔓延 · 毒池 · 毒雾光束', body:'#2e7d32', glow:'#9cff57', shot:'#9cff57', r:68, hp:0, dmg:0, speed:84, cd:1.4,
    minions:['toxin','virus','culex'], summonBonus:2, traits:{trail:true},
    phases:[['poison','spit','blight','fanvolley'],['poison','spit','blight','sweep','summon','nova','rainwall','ringburst'],['poison','spit','blight','sweep','spiral','barrage','slam','rotor','rainwall','orbs']] },
  { id:'queen',  name:'吸血蚊后', epithet:'血月女皇', tip:'吸血锁链 · 血蝠群 · 血雨 · 血影分身', body:'#b71c1c', glow:'#ff1744', shot:'#ff5252', r:72, hp:0, dmg:0, speed:94, cd:1.35, lifesteal:true,
    minions:['blood','leech','aedes','anopheles'], traits:{cloneMax:1},
    phases:[['drain','bats','shots','charge','fanvolley'],['drain','bats','bloodrain','charge','guard','slam','rush','orbs'],['drain','bats','bloodrain','mirror','charge','sweep','spiral','summon','rush','crossfire','rotor']] },
  { id:'mutant', name:'变异蚊王', epithet:'千面魔胎', tip:'每 17 秒变异形态 · 切换整套技能 · 分身', body:'#6a1b9a', glow:'#e040fb', shot:'#e040fb', r:76, hp:0, dmg:0, speed:98, cd:1.3,
    minions:['culex','aedes','anopheles','toxin','bomber','splitter'], traits:{cloneMax:2}, forms:MUTANT_FORMS, phases:null },
  { id:'god',    name:'蚊神', epithet:'天罚之神', tip:'十字光刑 · 神谕安全区 · 镜像分身 · 凤凰重生', body:'#1a237e', glow:'#82b1ff', shot:'#82b1ff', r:80, hp:0, dmg:0, speed:102, cd:1.25,
    minions:['stealth','bomber','anopheles','toxin','blood','jammer'], traits:{cloneMax:2,revives:1,reviveMode:'cocoon',reviveHp:.5},
    phases:[['holycross','summon','shots','smite','fanvolley'],['holycross','decree','mirror','smite','wall','nova','guard','rotor','ringburst'],['holycross','decree','mirror','smite','barrage','sweep','spiral','slam','charge','rotor','rainwall','crossfire']] },
  { id:'plague', name:'疫潮主宰', epithet:'末日瘟疫', tip:'追踪病云 · 毒区蔓延 · 消毒神谕 · 崩解重生', body:'#556b2f', glow:'#c6ff4a', shot:'#a8f04a', r:84, hp:0, dmg:0, speed:106, cd:1.15, summonBonus:5,
    minions:['virus','toxin','splitter','caller'], traits:{revives:1,reviveMode:'split',reviveHp:.35,spores:4},
    phases:[['plaguecloud','poison','summon','shots','orbs'],['plaguecloud','blight','decree','summon','spiral','wall','nova','guard','ringburst','orbs'],['plaguecloud','blight','decree','spiral','barrage','sweep','slam','wall','guard','summon','rainwall','crossfire','rotor']] },
  { id:'storm',  name:'雷翼天灾', epithet:'天灾之翼', tip:'雷暴 · 狂风 · 龙卷 · 三重分身 · 双重重生', body:'#283593', glow:'#b3e5fc', shot:'#e1f5fe', r:88, hp:0, dmg:0, speed:122, cd:1.0, summonBonus:3,
    minions:['diver','jammer','armored','stealth'], traits:{cloneMax:3,revives:2,reviveMode:'cocoon',reviveHp:.45},
    phases:[['thunderstorm','smite','shots','charge','fanvolley','crossfire'],['thunderstorm','wind','tornado','spiral','charge','nova','guard','rotor','rush','ringburst'],['thunderstorm','wind','tornado','decree','mirror','barrage','sweep','slam','summon','charge','rotor','rush','rainwall','crossfire','ringburst']] },
];
for(let i=0;i<KINGS.length;i++){
  KINGS[i].hp=bossHpForStage(i+1,KINGS[i]);
  KINGS[i].dmg=BOSS_DMG[i];
}
const ABIL_NAME = { charge:'冲撞', bounce:'弹跳冲撞', stomp:'踏地连震', legsweep:'扫腿', fissure:'地裂', ringburst:'放射弹环', fanvolley:'加速扇幕', rainwall:'弹幕墙', rotor:'旋转光束阵', orbs:'爆裂追踪球', rush:'连续冲撞', crossfire:'交叉火力', summon:'召唤', guard:'编队护卫', wall:'蚊墙冲锋',
  nova:'震荡波', poison:'毒池', shots:'弹幕', spiral:'螺旋弹幕', smite:'天罚', slam:'跃击', barrage:'落雷弹幕', sweep:'旋转光束',
  layeggs:'产卵', hatchall:'催熟孵化', silk:'缠网', spit:'毒液喷吐', blight:'毒区蔓延', drain:'吸血锁链', bats:'血蝠群', bloodrain:'血雨',
  mirror:'镜像分身', metamorph:'变异', holycross:'十字光刑', decree:'神谕', plaguecloud:'追踪病云', thunderstorm:'雷暴', wind:'狂风', tornado:'龙卷' };
const PHASE_NAMES = ['','登场','狂暴','暴走'];

function bossAlive(){ return enemies.some(e=>e.king&&!e.isClone); }
const bossAim = e => Math.atan2(player.y-e.y,player.x-e.x);
/* 技能强度随关卡增长 */
function bossScale(e){ return Math.min(game.stage+1,10); }
function arenaSpot(x,y,pad=40){
  const a=arenaRect(); if(!a) return {x:clamp(x,pad,WORLD.width-pad),y:clamp(y,pad,WORLD.height-pad)};
  return {x:clamp(x,a.left+pad,a.right-pad),y:clamp(y,a.top+pad,a.bottom-pad)};
}
function randSpot(pad=50,minPlayer=0){
  const a=arenaRect(); let p=null;
  for(let i=0;i<24;i++){ p={x:rnd(a.left+pad,a.right-pad),y:rnd(a.top+pad,a.bottom-pad)}; if(Math.hypot(p.x-player.x,p.y-player.y)>=minPlayer) return p; }
  return p;
}
function addHazard(h){ if(hazards.length<240) hazards.push(h); }
function addStrike(e,x,y,r,warn,mul,extra={}){
  addHazard({kind:'strike',owner:e,source:sourceInfo(e,'strike'),x,y,r:r*BOSS_AREA,warn,wmax:warn,dmg:e.dmg*mul,...extra});
}
function addPool(e,x,y,r,warn,life,dpsMul=.4,extra={}){
  addHazard({kind:'poison',owner:e,source:sourceInfo(e,'poison'),x,y,r:r*BOSS_AREA,warn,wmax:warn,life,dps:e.dmg*dpsMul,...extra});
}
/* 大招级演出：双层冲击环 + 体素爆环 + 爆炸 + 震屏，power 越大越夸张 */
function bossBlast(e,color,power=1,x=e.x,y=e.y){
  rings.push({x,y,r:e.r*.5,vr:560*power,color,life:.5,max:.5,width:9,decel:2.4});
  rings.push({x,y,r:e.r*.3,vr:360*power,color:'#ffffff',life:.36,max:.36,width:4,decel:2.4});
  fxVoxelBurstRing(x,y,e.r*.5,e.r*(1.6+power),.4,[color,'#ffffff',color],8,'spark');
  explosion(x,y,color,.9+power*.7); shake(5+7*power);
}
function beamHitsPlayer(b){
  const c=Math.cos(b.ang),s=Math.sin(b.ang),dx=player.x-b.x,dy=player.y-b.y,al=dx*c+dy*s,pp=Math.abs(-dx*s+dy*c);
  return (b.both?Math.abs(al)<=b.len:(al>0&&al<b.len))&&pp<b.w+player.r*.5;
}

/* ---------- 生成：蚊王 / 分身 / 孢体 / 虫卵 ---------- */
function makeKing(k,o){
  const e={ type:'boss', king:k, round:game.stage, x:o.x, y:o.y, r:o.r, ar:o.ar||o.r, vr:o.vr||o.r, hp:o.hp, maxhp:o.hp, dmg:o.dmg,
    speed:k.speed*(o.clone?1.1:1), bite:1.1, biteCd:0, xp:o.clone?0:80+game.stage*30, behavior:'chase', dot:null, debuff:false, shield:0,
    flash:0, hitT:0, hitAng:0, wingPhase:0, frozen:0, slowT:0, slow:0, elite:false, blood:0, affixes:[], spawnT:0, seed:rnd(0,1000),
    isClone:!!o.clone, spore:!!o.spore, owner:o.owner||null, cplan:o.cplan||null,
    ai:{ cd:o.clone?rnd(1,2.5):2.2, state:o.clone?'idle':'intro', t:0, mv:1, dash:null, warn:null, vuln:false, last:null, phase:1, plan:null, stun:0,
      fightT:0, introT:0, impact:false, beams:[], tether:null, trailT:0, form:0, formT:0, formColor:null,
      revives:o.clone?0:(k.traits.revives||0), rebirths:0 } };
  return e;
}
function spawnBoss(){
  const k=KINGS[game.stage-1], a=arenaRect();
  const sc=clamp(Math.min(W,H)/720,.55,1.25), r=k.r*sc, vr=r*BOSS_SCALE;
  const e=makeKing(k,{x:(a.left+a.right)/2,y:a.top-vr*3,r,ar:r,vr,hp:k.hp,dmg:k.dmg});
  if(k.forms){ e.ai.formColor=k.forms[0].color; e.tip='形态：'+k.forms[0].name; }
  enemies.push(e);
  return e;
}
function spawnClone(boss,spore=false,x,y){
  const a=arenaRect(), ang=rnd(0,TAU), d=boss.ar*1.6;
  const p=arenaSpot(x!==undefined?x:boss.x+Math.cos(ang)*d,y!==undefined?y:boss.y+Math.sin(ang)*d,boss.ar*.3);
  const c=makeKing(boss.king,{x:p.x,y:p.y,r:boss.r*(spore?.42:.58),ar:boss.ar*(spore?.42:.58),vr:boss.vr*(spore?.42:.58),hp:boss.maxhp*(spore?.05:.06),dmg:boss.dmg*(spore?.45:.55),clone:true,spore,owner:boss,
    cplan:spore?[]:['shots','nova','charge','slam']});
  c.speed=boss.king.speed*(spore?.8:1.1);
  enemies.push(c); fxCloneSpawn(c,boss);
  void a; return c;
}
function spawnEgg(boss,x,y){
  const m=spawnEnemy('blood',false,x,y); if(!m)return null;
  m.owner=boss; m.egg={t:5.5,max:5.5}; m.speed=0; m.dmg=0; m.xp=0; m.bite=99; m.biteCd=99; m.r=24;
  m.hp=m.maxhp=boss.maxhp*.006; m.behavior='egg'; return m;
}
function hatchEgg(egg){
  const boss=egg.owner, i=enemies.indexOf(egg); if(i<0)return;
  enemies.splice(i,1); egg.dead=true;
  fxEggHatch(egg);
  if(!boss||!enemies.includes(boss)) return;
  const elite=boss.ai.phase>=3;
  for(let j=0;j<3;j++) spawnMinion(boss,pick(boss.king.minions),egg.x+rnd(-20,20),egg.y+rnd(-20,20),elite&&j===0);
}

function kingAbilities(e){
  const ai=e.ai,k=e.king; let list;
  if(k.forms){ list=[...k.forms[ai.form].abils]; if(ai.phase>=2) list.push('summon','guard'); if(ai.phase>=3) list.push('mirror','decree'); }
  else list=[...k.phases[ai.phase-1]];
  const clones=enemies.filter(m=>m.isClone&&m.owner===e&&!m.spore).length, eggs=enemies.filter(m=>m.egg&&m.owner===e).length;
  return list.filter(id=>!(id==='mirror'&&clones>=(k.traits.cloneMax||0))&&!(id==='hatchall'&&eggs===0)&&!(id==='layeggs'&&eggs>=8));
}
/* 技能间隔：阶段越高越短，战斗越久越短，重生后更短；下限 0.4 秒，保证蚊王始终有压迫感 */
function bossCd(e){
  const k=e.king,ai=e.ai; let cd=k.cd*[1,.78,.6][ai.phase-1];
  cd*=Math.max(.45,1-ai.fightT/300)*(1-.12*ai.rebirths);
  return Math.max(.4,cd);
}
/* 狂暴 / 暴走阶段有概率无缝连招：上一个技能刚结束就接下一个（只留一瞬喘息） */
const BOSS_COMBO = [0,.25,.4];
function bossNextCd(e){ return Math.random()<BOSS_COMBO[e.ai.phase-1]?.3:bossCd(e); }

/* 小蚊：记录所属蚊王，蚊王倒下时一并覆灭 */
function spawnMinion(boss,type,x,y,elite=false){
  if(enemies.length>=enemyBudget()+10) return null;
  const m=spawnEnemy(type,elite,x,y); if(!m)return null;
  m.owner=boss; m.xp*=.4; return m;
}
/* 小蚊编队指令：orbit 环绕蚊王；dive 沿固定方向俯冲（delay 内原地等待） */
function cmdMove(e,dt){
  const c=e.cmd;
  if(c.mode==='orbit'){
    if(!enemies.includes(c.boss)){ e.cmd=null; return false; }
    c.ang+=c.spin*dt; e.x=c.boss.x+Math.cos(c.ang)*c.rad; e.y=c.boss.y+Math.sin(c.ang)*c.rad; return true; }
  if(c.delay>0){ c.delay-=dt; return true; }
  e.x+=c.vx*dt; e.y+=c.vy*dt; c.t-=dt; if(c.t<=0) e.cmd=null; return true;
}
/* 弹幕：r 为画面半径，判定半径 = r × 0.8；可选 acc（每秒加速倍率）/ maxSp / turn（弧度每秒转向）/ bounce（在场边反弹次数）/
   delay（原地悬停秒数，结束时按 aimSp 朝主角射出）/ split（寿命结束时炸成一圈小弹）/ homing（追踪转向速度） */
function shotAt(e,x,y,ang,sp,mul,extra={}){
  if(bossShots.length>BOSS_SHOT_CAP) return null; const k=e.king;
  const s={ x,y, vx:Math.cos(ang)*sp, vy:Math.sin(ang)*sp, r:12, dmg:e.dmg*mul, color:k.shot||k.glow, life:6, owner:e, steal:!!k.lifesteal, trail:true, ...extra };
  bossShots.push(s); return s;
}
function fireShot(e,ang,sp,mul,extra={}){ return shotAt(e,e.x+Math.cos(ang)*e.r*.8,e.y+Math.sin(ang)*e.r*.8,ang,sp,mul,extra); }
/* 以 (x,y) 为圆心的一圈弹幕，off 为起始角度 */
function shotRing(e,x,y,n,sp,mul,off=0,extra={}){ for(let i=0;i<n;i++) shotAt(e,x,y,off+i*TAU/n,sp,mul,extra); }

/* ---------- 技能：start 初始化，update 返回 true 表示结束 ---------- */
const ABIL = {
  charge:{
    start(e){ e.ai.aim=bossAim(e); e.ai.dashed=false; sound.play('sonic'); },
    update(e){ const ai=e.ai, t=ai.t, k=e.king;
      if(t<.9){ ai.mv=0; if(t<.55) ai.aim=bossAim(e);
        ai.warn={kind:'band',x:e.x,y:e.y,ang:ai.aim,len:900,w:e.ar*1.3,p:t/.9}; }
      else if(t<1.45){ if(!ai.dashed){ ai.dashed=true; e.biteCd=0; sound.play('dragon'); shake(6); }
        ai.warn=null; ai.dash={vx:Math.cos(ai.aim)*920,vy:Math.sin(ai.aim)*920};
        addP({x:e.x,y:e.y,vx:rnd(-30,30),vy:rnd(-30,30),life:.4,r:e.r*.5,r1:0,color:k.glow,kind:'glow',drag:2}); }
      else if(t<2.05){ ai.dash=null; ai.mv=0; ai.vuln=true;
        if(ai.dashed){ ai.dashed=false; shake(8); rings.push({x:e.x,y:e.y,r:e.r,vr:340,color:k.glow,life:.4,max:.4,width:5,decel:3}); } }
      else return true;
      return false; } },
  /* 弹跳冲撞：沿预警线冲撞，撞到屏幕边缘反弹，最多弹 2–3 次，沿途留下冲击环 */
  bounce:{
    start(e){ const ai=e.ai; ai.aim=bossAim(e); ai.nb=0; ai.bv=null; ai.fin=null; sound.play('sonic'); },
    update(e,dt){ const ai=e.ai,k=e.king,t=ai.t;
      if(t<.9){ ai.mv=0; if(t<.55) ai.aim=bossAim(e); ai.warn={kind:'band',x:e.x,y:e.y,ang:ai.aim,len:1000,w:e.ar*1.2,p:t/.9}; return false; }
      ai.mv=0; ai.warn=null;
      if(ai.fin===null&&!ai.bv){ ai.bv={vx:Math.cos(ai.aim)*980,vy:Math.sin(ai.aim)*980}; e.biteCd=0; sound.play('dragon'); shake(7); }
      if(ai.bv){
        ai.dash=ai.bv; const a=arenaRect(), p=e.r*.45+2;
        const hitX=(e.x<=a.left+p&&ai.bv.vx<0)||(e.x>=a.right-p&&ai.bv.vx>0), hitY=(e.y<=a.top+p&&ai.bv.vy<0)||(e.y>=a.bottom-p&&ai.bv.vy>0);
        if(hitX||hitY){ ai.bv={vx:hitX?-ai.bv.vx:ai.bv.vx,vy:hitY?-ai.bv.vy:ai.bv.vy}; ai.nb++; shake(10);
          rings.push({x:e.x,y:e.y,r:e.r*.6,vr:360,color:k.glow,life:.4,max:.4,width:7,decel:3}); addCracks(e.x,e.y,e.r*1.6,6,6); sound.play('boom'); }
        if(ai.nb>=2+(ai.phase>=3?1:0)||t>5){ ai.bv=null; ai.dash=null; ai.fin=t; }
      }else{ ai.dash=null; ai.vuln=true; }
      return ai.fin!==null&&t>=ai.fin+.7; } },
  /* 踏地连震：八条腿轮流踩地，每一轮同时标出玩家脚下与腿尖落点 */
  stomp:{
    start(e){ const ai=e.ai; ai.rounds=2+ai.phase+ai.rebirths; ai.round=0; ai.rt=.5; sound.play('warning'); },
    update(e,dt){ const ai=e.ai; ai.mv=.35; ai.rt-=dt;
      if(ai.round<ai.rounds&&ai.rt<=0){ ai.rt=.62; const a0=ai.round*.7;
        const pts=[{x:player.x,y:player.y}]; for(let k=0;k<4;k++){ const a=a0+k*TAU/4; pts.push({x:e.x+Math.cos(a)*e.ar*1.8,y:e.y+Math.sin(a)*e.ar*1.8}); }
        for(const p of pts){ const q=arenaSpot(p.x,p.y,30); addStrike(e,q.x,q.y,e.ar*.62,.75,1.1,{fx:'stomp'}); }
        ai.round++; shake(6); }
      return ai.round>=ai.rounds&&ai.t>ai.rounds*.62+1.4; } },
  /* 扫腿：八条长腿像车轮辐条旋转横扫，先预警后判定 */
  legsweep:{
    start(e){ e.ai.dir=Math.random()<.5?1:-1; e.ai.ang=bossAim(e); e.ai.btick=0; sound.play('warning'); },
    update(e,dt){ const ai=e.ai, n=8, len=e.ar*3.3; ai.mv=ai.t<.9?0:.45; ai.btick-=dt;
      const mk=warn=>Array.from({length:n},(_,i)=>({x:e.x,y:e.y,ang:ai.ang+i*TAU/n,len,w:warn?10:e.ar*.17,warn}));
      if(ai.t<.9) ai.beams=mk(true);
      else if(ai.t<3.4){ ai.ang+=ai.dir*(1.5+ai.phase*.25)*dt; ai.beams=mk(false);
        if(ai.btick<=0&&ai.beams.some(beamHitsPlayer)){ ai.btick=.4; damagePlayer(e.dmg*.8,{...sourceInfo(e,'legs'),x:e.x,y:e.y}); } }
      else{ ai.beams=[]; ai.vuln=true; }
      return ai.t>=3.9; } },
  /* 地裂：多条裂缝从蚊王脚下向外，沿线由近到远依次喷发 */
  fissure:{
    start(e){ const ai=e.ai, n=3+Math.min(ai.phase+ai.rebirths,3), aim=bossAim(e), a=arenaRect(); sound.play('warning');
      for(let i=0;i<n;i++){ const ang=aim+(i-(n-1)/2)*.62;
        for(let j=0;j<12;j++){ const d=e.ar*1.2+j*96, x=e.x+Math.cos(ang)*d, y=e.y+Math.sin(ang)*d;
          if(x<a.left||x>a.right||y<a.top||y>a.bottom) break;
          addStrike(e,x,y,46,.9+j*.075,.9,{fx:'stomp'}); } } },
    update(e){ e.ai.mv=0; return e.ai.t>=.8; } },
  summon:{
    start(e){ e.ai.done=false; sound.play('vortex'); },
    update(e){ const ai=e.ai, k=e.king; ai.mv=.3;
      ai.warn={kind:'ring',x:e.x,y:e.y,r:e.ar+70,p:Math.min(1,ai.t/.7),color:k.glow};
      if(!ai.done && ai.t>=.7){ ai.done=true; ai.warn=null;
        const n=Math.min(4+bossScale(e)+(k.summonBonus||0)+(ai.phase-1)*2+ai.rebirths*2,16);
        for(let i=0;i<n;i++){ const a=i*TAU/n+rnd(0,.5);
          spawnMinion(e,pick(k.minions),e.x+Math.cos(a)*(e.ar+25),e.y+Math.sin(a)*(e.ar+25)); }
        rings.push({x:e.x,y:e.y,r:e.r,vr:380,color:k.glow,life:.45,max:.45,width:6,decel:3}); explosion(e.x,e.y,k.glow,1.2); sound.play('miniBoom'); }
      return ai.t>=1.1; } },
  guard:{
    start(e){ const k=e.king, n=Math.min(6+bossScale(e),14), rad=e.ar+55; e.ai.guards=[]; e.ai.released=false; sound.play('vortex');
      for(let i=0;i<n;i++){ const a=i*TAU/n;
        const m=spawnMinion(e,pick(k.minions),e.x+Math.cos(a)*rad,e.y+Math.sin(a)*rad);
        if(m){ m.cmd={mode:'orbit',boss:e,ang:a,rad,spin:2}; e.ai.guards.push(m); } }
      addDmgText(e.x,e.y-e.r-24,'编队护卫！',k.glow,1.3); },
    update(e){ const ai=e.ai, k=e.king;
      if(!ai.released){ ai.warn={kind:'ring',x:e.x,y:e.y,r:e.ar+55,p:ai.t>3?(Math.floor(ai.t*8)%2?1:.3):.6,color:k.glow}; }
      if(!ai.released && ai.t>=3.6){ ai.released=true; ai.warn=null; sound.play('warning'); addDmgText(e.x,e.y-e.r-24,'俯冲！',k.glow,1.3);
        for(const m of ai.guards){ if(!enemies.includes(m)) continue; const a=Math.atan2(player.y-m.y,player.x-m.x);
          m.cmd={mode:'dive',vx:Math.cos(a)*400,vy:Math.sin(a)*400,t:1.4,delay:0}; } }
      return ai.t>=4; } },
  wall:{
    start(e){ const ai=e.ai; ai.aim=bossAim(e); ai.done=false; ai.wn=7+Math.min(bossScale(e),5); sound.play('warning'); },
    update(e){ const ai=e.ai, k=e.king, n=ai.wn, w=n*50; ai.mv=0;
      if(!ai.done) ai.warn={kind:'band',x:e.x,y:e.y,ang:ai.aim,len:900,w,p:Math.min(1,ai.t/.9),color:k.glow};
      if(!ai.done && ai.t>=.9){ ai.done=true; ai.warn=null;
        const ang=ai.aim, px=-Math.sin(ang), py=Math.cos(ang);
        for(let i=0;i<n;i++){ const off=(i-(n-1)/2)*50;
          const m=spawnMinion(e,pick(k.minions),e.x+px*off+Math.cos(ang)*(e.ar+10),e.y+py*off+Math.sin(ang)*(e.ar+10));
          if(m) m.cmd={mode:'dive',vx:Math.cos(ang)*380,vy:Math.sin(ang)*380,t:2.8,delay:0}; }
        sound.play('dragon'); shake(5); }
      return ai.t>=1.2; } },
  nova:{
    start(e){ e.ai.R=(e.ar*1.7+90+10*bossScale(e))*1.15; e.ai.done=false; sound.play('sonic'); },
    update(e){ const ai=e.ai, k=e.king; ai.mv=0;
      if(!ai.done) ai.warn={kind:'circle',x:e.x,y:e.y,r:ai.R,p:Math.min(1,ai.t/1)};
      if(!ai.done && ai.t>=1){ ai.done=true; ai.warn=null; sound.play('boom'); shake(16); screenFlash('255,120,80',.2);
        rings.push({x:e.x,y:e.y,r:e.r,vr:ai.R/.35,color:k.glow,life:.4,max:.4,width:9,decel:2});
        rings.push({x:e.x,y:e.y,r:e.r,vr:ai.R/.5,color:'#ffffff',life:.3,max:.3,width:4,decel:2});
        explosion(e.x,e.y,k.glow,2);
        if(dist(player,e)<ai.R+player.r){ damagePlayer(e.dmg*1.6,{...sourceInfo(e,'nova'),x:e.x,y:e.y}); const a=bossAim(e);
          movePlayer(Math.cos(a)*110,Math.sin(a)*110); }
        if(ai.phase>=2) shotRing(e,e.x,e.y,18+ai.phase*4,200,.5,rnd(0,TAU)); }
      return ai.t>=1.35; } },
  poison:{
    start(e){ const n=3+Math.min(bossScale(e),4); sound.play('spray');
      for(let i=0;i<n;i++){ let x=player.x, y=player.y;
        if(i>0){ const a=rnd(0,TAU), d=rnd(70,300); x+=Math.cos(a)*d; y+=Math.sin(a)*d; }
        const wt=.9+i*.15, p=arenaSpot(x,y,50); addPool(e,p.x,p.y,76,wt,6.5,.4); } },
    update(e){ e.ai.mv=.3; return e.ai.t>=.8; } },
  shots:{
    start(e){ e.ai.vol=0; },
    update(e){ const ai=e.ai; ai.mv=.5;
      const vols=3+ai.phase;
      if(ai.vol<vols && ai.t>=.5+ai.vol*.42){ ai.vol++; sound.play('frog'); shake(3);
        const n=7+Math.min(bossScale(e),4)+ai.phase*2, base=bossAim(e), spread=1.3+ai.vol*.06;
        for(let i=0;i<n;i++) fireShot(e,base+(i-(n-1)/2)*(spread/(n-1)),270+ai.vol*10,.62);
        rings.push({x:e.x,y:e.y,r:e.r,vr:300,color:e.king.shot||e.king.glow,life:.3,max:.3,width:5,decel:2.4}); }
      return ai.t>=.5+vols*.42+.5; } },
  spiral:{
    start(e){ e.ai.em=0; sound.play('warning'); },
    update(e,dt){ const ai=e.ai; ai.mv=.2; ai.em-=dt;
      if(ai.t>=.5 && ai.t<4 && ai.em<=0){ ai.em=.07; sound.play('frog');
        const arms=2+ai.phase, ang=(ai.t<2.25?ai.t:4.5-ai.t)*3.4;   /* 转到一半反向回旋，旋臂会交叉成网 */
        for(let arm=0;arm<arms;arm++) fireShot(e,ang+arm*TAU/arms,235,.5); }
      return ai.t>=4.4; } },
  smite:{
    start(e){ const n=5+Math.min(bossScale(e),3)+(e.ai.phase-1)*2; sound.play('warning');
      for(let i=0;i<n;i++){ let x=player.x, y=player.y;
        if(i>0){ const a=rnd(0,TAU), d=rnd(60,300); x+=Math.cos(a)*d; y+=Math.sin(a)*d; }
        const wt=1+i*.32, p=arenaSpot(x,y,40); addStrike(e,p.x,p.y,72,wt,1.7); } },
    update(e){ e.ai.mv=.3; return e.ai.t>=.6; } },
  slam:{
    start(e){ e.ai.tx=player.x; e.ai.ty=player.y; e.ai.done=false; e.ai.R=(e.ar*1.1+70+6*bossScale(e))*1.2; sound.play('warning'); },
    update(e){ const ai=e.ai, k=e.king; ai.mv=0;
      if(ai.t<.6){ ai.tx+=(player.x-ai.tx)*.12; ai.ty+=(player.y-ai.ty)*.12; }
      if(!ai.done) ai.warn={kind:'circle',x:ai.tx,y:ai.ty,r:ai.R,p:Math.min(1,ai.t/.9),color:k.glow};
      if(!ai.done && ai.t>=.9){ ai.done=true; ai.warn=null;
        const from={x:e.x,y:e.y}, p=arenaSpot(ai.tx,ai.ty,e.r*.45); e.x=p.x; e.y=p.y;
        fxSlam(from,e,ai.R);
        if(dist(player,e)<ai.R+player.r) damagePlayer(e.dmg*1.7,{...sourceInfo(e,'slam'),x:e.x,y:e.y});
        bossBlast(e,k.glow,1.2); if(ai.phase>=3) shotRing(e,e.x,e.y,20,220,.5,rnd(0,TAU)); }
      if(ai.done) ai.vuln=true;
      return ai.t>=1.5; } },
  barrage:{
    start(e){ const a=arenaRect(), n=12+Math.min(bossScale(e),5)+e.ai.phase*2; sound.play('warning');
      for(let i=0;i<n;i++){
        const x=i<2?player.x+rnd(-60,60):rnd(a.left+40,a.right-40), y=i<2?player.y+rnd(-60,60):rnd(a.top+40,a.bottom-40), p=arenaSpot(x,y,40);
        addStrike(e,p.x,p.y,62,.8+i*.12,1.4); } },
    update(e){ e.ai.mv=.2; return e.ai.t>=.8; } },
  sweep:{
    start(e){ const ai=e.ai; ai.aim=bossAim(e); ai.dir=Math.random()<.5?1:-1; ai.beams=[]; ai.tick=0; sound.play('warning'); },
    update(e,dt){ const ai=e.ai, k=e.king; ai.mv=ai.t<.9?0:.35;
      if(ai.t<.9){ ai.aim=bossAim(e)-ai.dir*.35; ai.warn={kind:'band',x:e.x,y:e.y,ang:ai.aim,len:1600,w:16,p:ai.t/.9,color:k.glow}; ai.beams=[]; }
      else if(ai.t<2.7){ ai.warn=null; ai.aim+=ai.dir*1.25*dt; ai.beams=[{x:e.x,y:e.y,ang:ai.aim,len:1600,w:e.ar*.22}]; ai.tick-=dt;
        if(ai.t<1.0)sound.play('zap');
        if(beamHitsPlayer(ai.beams[0])&&ai.tick<=0){ ai.tick=.3; damagePlayer(e.dmg*.5,{...sourceInfo(e,'beam'),x:e.x,y:e.y}); } }
      else { ai.beams=[]; ai.vuln=true; }
      return ai.t>=3.1; } },

  /* ---- 蚊母：虫卵 / 缠网 ---- */
  layeggs:{
    start(e){ const ai=e.ai, n=Math.min(12,4+ai.phase*2+ai.rebirths); sound.play('vortex');
      const have=enemies.filter(m=>m.egg&&m.owner===e).length;
      for(let i=0;i<n&&have+i<14;i++){ const p=randSpot(60,170); const egg=spawnEgg(e,p.x,p.y); if(egg) rings.push({x:p.x,y:p.y,r:6,vr:220,color:'#ff9ec4',life:.4,max:.4,width:3,decel:3}); }
      addDmgText(e.x,e.y-e.r-20,'产卵！','#ff9ec4',1.4); },
    update(e){ e.ai.mv=.3; return e.ai.t>=.9; } },
  hatchall:{
    start(e){ for(const m of enemies.filter(m=>m.egg&&m.owner===e)) hatchEgg(m); sound.play('miniBoom'); shake(8);
      rings.push({x:e.x,y:e.y,r:e.r,vr:420,color:'#ff4081',life:.5,max:.5,width:8,decel:2}); addDmgText(e.x,e.y-e.r-20,'催熟！','#ff4081',1.4); },
    update(e){ e.ai.mv=0; return e.ai.t>=.8; } },
  silk:{
    start(e){ const n=3+e.ai.phase+e.ai.rebirths; sound.play('web');
      for(let i=0;i<n;i++){ const p=i===0?{x:player.x,y:player.y}:randSpot(60,0); const wt=.8+i*.15;
        addHazard({kind:'web',owner:e,source:sourceInfo(e,'web'),x:p.x,y:p.y,r:92,warn:wt,wmax:wt,life:7}); } },
    update(e){ e.ai.mv=.3; return e.ai.t>=.8; } },

  /* ---- 毒蚊王：喷吐 / 蔓延 ---- */
  spit:{
    start(e){ e.ai.vol=0; sound.play('spray'); },
    update(e){ const ai=e.ai, times=[.5,1.1]; ai.mv=.4;
      if(ai.vol<(ai.phase>=2?2:1)&&ai.t>=times[ai.vol]){ ai.vol++; const n=7+ai.phase*2, base=bossAim(e);
        for(let i=0;i<n;i++) fireShot(e,base+(i-(n-1)/2)*.2+rnd(-.05,.05),300+rnd(0,120),.5,{life:.75+rnd(0,.35),pool:{r:54,life:6,dps:e.dmg*.35},r:12}); }
      return ai.t>=1.8; } },
  blight:{
    start(e){ const n=2+Math.min(e.ai.phase,2); sound.play('spray');
      for(let i=0;i<n;i++){ const p=randSpot(90,230); addPool(e,p.x,p.y,70,1+i*.2,14,.3,{grow:16,rMax:230+e.ai.phase*20}); }
      addDmgText(e.x,e.y-e.r-20,'毒区蔓延！','#9cff57',1.4); },
    update(e){ e.ai.mv=.3; return e.ai.t>=.9; } },

  /* ---- 吸血蚊后：锁链 / 血蝠 / 血雨 / 分身 ---- */
  drain:{
    start(e){ e.ai.tether=null; sound.play('vortex'); },
    update(e,dt){ const ai=e.ai; ai.mv=.5;
      if(ai.t<.8){ ai.warn={kind:'band',x:e.x,y:e.y,ang:bossAim(e),len:600,w:14,p:ai.t/.8,color:'#ff1744'}; ai.tether=null; }
      else if(ai.t<4.2){ ai.warn=null; const on=dist(e,player)<600+e.ar; ai.tether={on};
        if(on){ setPlayerDot(.35,e.dmg*.28,sourceInfo(e,'drain')); e.hp=Math.min(e.maxhp,e.hp+e.maxhp*.008*dt);
          if(Math.random()<dt*24*FX.q){ const f=rnd(0,1); addP({x:player.x+(e.x-player.x)*f,y:player.y+(e.y-player.y)*f,vx:(e.x-player.x)*1.6,vy:(e.y-player.y)*1.6,life:.5,r:3,r1:0,color:'#ff3b3b',kind:'glow'}); } } }
      else{ ai.tether=null; ai.vuln=true; }
      return ai.t>=4.6; } },
  bats:{
    start(e){ sound.play('dragon'); e.ai.done=false; },
    update(e){ const ai=e.ai; ai.mv=.4;
      if(!ai.done&&ai.t>=.6){ ai.done=true; const n=5+ai.phase*2+ai.rebirths*2, aim=bossAim(e);
        for(let i=0;i<n;i++) fireShot(e,aim+(i-(n-1)/2)*.38,240,.5,{homing:1.7,life:5,r:11,bat:true}); }
      return ai.t>=1.2; } },
  bloodrain:{
    start(e){ const n=16+e.ai.phase*5; sound.play('warning');
      for(let i=0;i<n;i++){ const p=i<3?{x:player.x+rnd(-90,90),y:player.y+rnd(-90,90)}:randSpot(30,0), q=arenaSpot(p.x,p.y,30);
        addStrike(e,q.x,q.y,32,.5+Math.random()*1.6,.5,{color:'#e53935',fx:'blood'}); } },
    update(e){ e.ai.mv=.3; return e.ai.t>=.8; } },
  mirror:{
    start(e){ const cap=e.king.traits.cloneMax||0, alive=enemies.filter(m=>m.isClone&&m.owner===e&&!m.spore).length;
      const n=Math.min(cap-alive,e.ai.phase>=3?2:1); for(let i=0;i<n;i++) spawnClone(e);
      sound.play('vortex'); addDmgText(e.x,e.y-e.r-20,'镜像分身！',e.king.glow,1.5); },
    update(e){ e.ai.mv=.2; return e.ai.t>=1.2; } },

  /* ---- 变异蚊王 ---- */
  metamorph:{
    start(e){ const ai=e.ai,k=e.king; ai.form=(ai.form+1)%k.forms.length; ai.formT=0; const f=k.forms[ai.form]; ai.formColor=f.color;
      e.tip='形态：'+f.name; fxMetamorph(e,f); addDmgText(e.x,e.y-e.r-24,'变异 · '+f.name,f.color,1.7); showBanner('变异！',f.name+' · 整套技能切换',f.color); },
    update(e){ e.ai.mv=0; e.ai.vuln=true; return e.ai.t>=1.4; } },

  /* ---- 蚊神 / 疫潮：十字光刑 / 神谕 / 病云 ---- */
  holycross:{
    start(e){ e.ai.rounds=e.ai.phase>=3?2:1; e.ai.hc=null; e.ai.hcr=-1; e.ai.hit=false; sound.play('warning'); },
    update(e){ const ai=e.ai, T=1.9, r=Math.floor(ai.t/T); ai.mv=.2;
      if(r>=ai.rounds){ ai.beams=[]; return ai.t>=ai.rounds*T+.3; }
      const lt=ai.t-r*T;
      if(ai.hcr!==r){ ai.hcr=r; ai.hit=false; ai.hc={x:player.x,y:player.y}; }
      if(lt<.7){ ai.hc.x=player.x; ai.hc.y=player.y; }
      const angs=ai.phase>=2?[0,Math.PI/2,Math.PI/4,-Math.PI/4]:[0,Math.PI/2];
      if(lt<1.0) ai.beams=angs.map(a=>({x:ai.hc.x,y:ai.hc.y,ang:a,len:2400,w:16,both:true,warn:true}));
      else if(lt<1.6){ ai.beams=angs.map(a=>({x:ai.hc.x,y:ai.hc.y,ang:a,len:2400,w:34,both:true,warn:false}));
        if(!ai.hit){ if(lt>=1.0&&!ai.fired){ ai.fired=true; sound.play('thunder'); shake(12); screenFlash('255,255,255',.2); } if(ai.beams.some(beamHitsPlayer)){ ai.hit=true; damagePlayer(e.dmg*1.3,{...sourceInfo(e,'cross'),x:ai.hc.x,y:ai.hc.y}); } } }
      else { ai.beams=[]; ai.fired=false; }
      return false; } },
  decree:{
    start(e){ const ai=e.ai,k=e.king, n=Math.max(2,5-ai.phase), R=clamp(Math.min(W,H)*.15,70,130), circles=[];
      for(let i=0;i<n;i++){ let p=randSpot(R,0),tries=0; while(tries++<20&&circles.some(c=>Math.hypot(c.x-p.x,c.y-p.y)<R*2.3)) p=randSpot(R,0); circles.push({x:p.x,y:p.y,r:R}); }
      zones.push({circles,warn:2.4,wmax:2.4,dmg:e.dmg*2.2,color:k.glow,kind:k.id==='plague'?'toxic':k.id==='storm'?'storm':'holy',owner:e,source:sourceInfo(e,'decree')});
      sound.play('warning'); addDmgText(e.x,e.y-e.r-24,'神谕：躲进光圈！',k.glow,1.5); },
    update(e){ e.ai.mv=.2; return e.ai.t>=.8; } },
  plaguecloud:{
    start(e){ const n=2+e.ai.phase; sound.play('spray');
      for(let i=0;i<n;i++){ const a=rnd(0,TAU), p=arenaSpot(e.x+Math.cos(a)*e.ar*1.4,e.y+Math.sin(a)*e.ar*1.4,40);
        addPool(e,p.x,p.y,76,.7+i*.1,10,.35,{chase:true,speed:64+e.ai.phase*10,cloud:true}); } },
    update(e){ e.ai.mv=.3; return e.ai.t>=.8; } },

  /* ---- 雷翼天灾：雷暴 / 狂风 / 龙卷 ---- */
  thunderstorm:{
    start(e){ e.ai.te=0; e.ai.dur=3.8+e.ai.phase*.4; sound.play('warning'); },
    update(e,dt){ const ai=e.ai; ai.mv=.5; ai.te-=dt;
      if(ai.t<ai.dur&&ai.te<=0){ ai.te=.15-ai.phase*.02; const p=Math.random()<.45?arenaSpot(player.x+rnd(-90,90),player.y+rnd(-90,90),30):randSpot(30,0);
        addStrike(e,p.x,p.y,48,.6,1,{color:'#fff176'}); }
      return ai.t>=ai.dur+.8; } },
  wind:{
    start(e){ e.ai.wd=rnd(0,TAU); sound.play('sonic'); addDmgText(e.x,e.y-e.r-24,'狂风！','#b3e5fc',1.5); },
    update(e,dt){ const ai=e.ai; ai.mv=.4;
      if(ai.t>.6&&ai.t<3.8){ player.pushT=.15; player.pushX=Math.cos(ai.wd)*230; player.pushY=Math.sin(ai.wd)*230;
        if(Math.random()<dt*50*FX.q){ const a=arenaRect(); addP({x:rnd(a.left,a.right),y:rnd(a.top,a.bottom),vx:Math.cos(ai.wd)*620,vy:Math.sin(ai.wd)*620,life:.5,r:2,color:'#e1f5fe',kind:'spark',drag:0}); } }
      return ai.t>=4; } },
  tornado:{
    start(e){ const a=arenaRect(), n=2+e.ai.phase; sound.play('vortex');
      for(let i=0;i<n;i++){ const side=Math.random()<.5, x=side?(Math.random()<.5?a.left:a.right):rnd(a.left,a.right), y=side?rnd(a.top,a.bottom):(Math.random()<.5?a.top:a.bottom);
        const ang=Math.atan2(rnd(a.top,a.bottom)-y,rnd(a.left,a.right)-x);
        addHazard({kind:'tornado',owner:e,source:sourceInfo(e,'tornado'),x,y,r:66,vx:Math.cos(ang)*(150+e.ai.phase*15),vy:Math.sin(ang)*(150+e.ai.phase*15),warn:.9,wmax:.9,life:7.5,dmg:e.dmg*.6,tickT:0}); } },
    update(e){ e.ai.mv=.4; return e.ai.t>=.9; } },

  /* ---- 通用弹幕技能：所有蚊王共用，参数随阶段 / 关卡成长 ---- */
  /* 放射弹环：连续放出数圈整环弹幕，每圈错开半格，必须横向穿缝 */
  ringburst:{
    start(e){ const ai=e.ai; ai.rb=0; ai.rbt=.7; sound.play('warning'); },
    update(e,dt){ const ai=e.ai, k=e.king; ai.mv=.2;
      const turns=2+ai.phase, n=24+ai.phase*4+Math.min(bossScale(e),6)*2;
      ai.warn=ai.rb===0?{kind:'ring',x:e.x,y:e.y,r:e.ar+100,p:Math.min(1,ai.t/.7),color:k.glow}:null;
      ai.rbt-=dt;
      if(ai.rb<turns&&ai.rbt<=0){ ai.rbt=.55; sound.play('frog');
        shotRing(e,e.x,e.y,n,185+ai.rb*18,.55,ai.rb*TAU/n/2+(ai.rb%2?.1:0),{r:13});
        bossBlast(e,k.shot||k.glow,.6); ai.rb++; }
      return ai.rb>=turns&&ai.rbt<=-.5; } },
  /* 加速扇幕：朝主角分批射出越飞越快的扇形弹，先慢后快，需要预判落点 */
  fanvolley:{
    start(e){ e.ai.vol=0; sound.play('sonic'); },
    update(e){ const ai=e.ai, k=e.king; ai.mv=.4;
      const vols=3+ai.phase;
      if(ai.vol<vols&&ai.t>=.5+ai.vol*.5){ const n=9+ai.phase*2+ai.vol%2*2, base=bossAim(e), spread=1.5+ai.vol*.08; ai.vol++; sound.play('frog');
        for(let i=0;i<n;i++) fireShot(e,base+(i-(n-1)/2)*(spread/(n-1)),150,.6,{acc:1.1,maxSp:430,r:14});
        bossBlast(e,k.shot||k.glow,.5); }
      return ai.t>=.5+vols*.5+.6; } },
  /* 弹幕墙：整排弹幕从屏幕边缘整体压过来，只留一道缺口；狂暴 / 暴走阶段还会从侧面交替压来 */
  rainwall:{
    start(e){ const ai=e.ai; ai.rw=0; ai.rwt=.7; sound.play('warning'); addDmgText(e.x,e.y-e.r-24,'弹幕墙！',e.king.glow,1.5); },
    update(e,dt){ const ai=e.ai, k=e.king, a=arenaRect(); ai.mv=.15;
      const rows=3+(ai.phase>=3?2:ai.phase>=2?1:0), gap=210-ai.phase*18;
      ai.rwt-=dt;
      if(ai.rw<rows&&ai.rwt<=0){ ai.rwt=1.05; const side=ai.phase>=2&&ai.rw%2===1, step=60, v=215+ai.rw*14;
        sound.play('boom'); shake(5);
        if(!side){ const gx=clamp(player.x+rnd(-140,140),a.left+gap/2,a.right-gap/2);
          for(let x=a.left;x<=a.right;x+=step) if(Math.abs(x-gx)>gap/2) shotAt(e,x,a.top-16,Math.PI/2,v,.5,{r:14,life:7});
          rings.push({x:gx,y:a.top+10,r:10,vr:240,color:'#7dff9b',life:.5,max:.5,width:5,decel:2}); }
        else{ const gy=clamp(player.y+rnd(-110,110),a.top+gap/2,a.bottom-gap/2), fromLeft=Math.random()<.5;
          for(let y=a.top;y<=a.bottom;y+=step) if(Math.abs(y-gy)>gap/2) shotAt(e,fromLeft?a.left-16:a.right+16,y,fromLeft?0:Math.PI,v,.5,{r:14,life:7});
          rings.push({x:fromLeft?a.left+10:a.right-10,y:gy,r:10,vr:240,color:'#7dff9b',life:.5,max:.5,width:5,decel:2}); }
        ai.rw++; }
      void k;
      return ai.rw>=rows&&ai.rwt<=-.9; } },
  /* 旋转光束阵：多条长光束绕蚊王旋转，中途反向；暴走阶段光束尖端还会甩出弹幕 */
  rotor:{
    start(e){ const ai=e.ai; ai.dir=Math.random()<.5?1:-1; ai.ang=bossAim(e); ai.btick=0; ai.em=0; ai.fired=false; ai.nb=3+(ai.phase>=2?1:0)+(ai.phase>=3?1:0); sound.play('warning'); },
    update(e,dt){ const ai=e.ai, k=e.king, n=ai.nb, dur=3.4; ai.mv=.15; ai.btick-=dt; ai.em-=dt;
      const mk=warn=>Array.from({length:n},(_,i)=>({x:e.x,y:e.y,ang:ai.ang+i*TAU/n,len:1700,w:warn?12:e.ar*.3,warn}));
      if(ai.t<.9){ ai.beams=mk(true); ai.warn=null; }
      else if(ai.t<.9+dur){
        if(!ai.fired){ ai.fired=true; bossBlast(e,k.glow,1.3); screenFlash('255,255,255',.18); sound.play('thunder'); }
        const w=.75+ai.phase*.12, rev=ai.t>.9+dur*.55?-1:1;
        ai.ang+=ai.dir*rev*w*dt; ai.beams=mk(false);
        if(ai.phase>=3&&ai.em<=0){ ai.em=.3; for(let i=0;i<n;i++) fireShot(e,ai.ang+i*TAU/n,260,.45,{r:11}); }
        if(ai.btick<=0&&ai.beams.some(beamHitsPlayer)){ ai.btick=.35; damagePlayer(e.dmg*.8,{...sourceInfo(e,'beam'),x:e.x,y:e.y}); } }
      else{ ai.beams=[]; ai.vuln=true; }
      return ai.t>=.9+dur+.7; } },
  /* 爆裂追踪球：缓慢追踪的大型能量球，寿命结束或被拦截时炸成一圈弹幕 */
  orbs:{
    start(e){ const ai=e.ai, n=2+ai.phase; sound.play('vortex');
      for(let i=0;i<n;i++){ const a=bossAim(e)+(i-(n-1)/2)*.9+rnd(-.2,.2);
        fireShot(e,a,130,.7,{homing:1.15,life:3.4,r:24,split:{n:10+ai.phase*2,sp:230,mul:.5,r:12},trail:true}); }
      bossBlast(e,e.king.shot||e.king.glow,.8); addDmgText(e.x,e.y-e.r-24,'爆裂追踪球！',e.king.glow,1.4); },
    update(e){ e.ai.mv=.3; return e.ai.t>=1; } },
  /* 连续冲撞：预警后连续数次高速冲撞，每次都重新瞄准；暴走阶段每次冲撞结束还会炸出弹环 */
  rush:{
    start(e){ const ai=e.ai; ai.rn=0; ai.rmax=2+ai.phase; ai.rs='aim'; ai.rT=0; ai.aim=bossAim(e); sound.play('sonic'); },
    update(e,dt){ const ai=e.ai, k=e.king; ai.rT+=dt;
      const aimT=.6-ai.phase*.07;
      if(ai.rs==='aim'){ ai.mv=0; ai.dash=null; if(ai.rT<aimT-.15) ai.aim=bossAim(e);
        ai.warn={kind:'band',x:e.x,y:e.y,ang:ai.aim,len:1100,w:e.ar*1.4,p:Math.min(1,ai.rT/aimT),color:k.glow};
        if(ai.rT>=aimT){ ai.rs='dash'; ai.rT=0; ai.warn=null; e.biteCd=0; sound.play('dragon'); bossBlast(e,k.glow,.7); } }
      else if(ai.rs==='dash'){ ai.mv=0; ai.dash={vx:Math.cos(ai.aim)*980,vy:Math.sin(ai.aim)*980};
        if(Math.random()<dt*40*FX.q) addP({x:e.x,y:e.y,vx:rnd(-30,30),vy:rnd(-30,30),life:.4,r:e.r*.5,r1:0,color:k.glow,kind:'glow',drag:2});
        if(ai.rT>=.5){ ai.dash=null; ai.rn++; ai.rs='rest'; ai.rT=0; bossBlast(e,k.glow,.9);
          if(ai.phase>=3) shotRing(e,e.x,e.y,16,210,.5,rnd(0,TAU)); } }
      else{ ai.mv=0; ai.dash=null; if(ai.rn>=ai.rmax){ ai.vuln=true; return ai.rT>=.8; } if(ai.rT>=.12){ ai.rs='aim'; ai.rT=0; ai.aim=bossAim(e); } }
      return false; } },
  /* 四面交叉火力：弹源悬浮在屏幕边缘蓄力，随后同时朝主角射出，需要在发射前一瞬变向 */
  crossfire:{
    start(e){ const ai=e.ai, a=arenaRect(), n=6+ai.phase*2, k=e.king; sound.play('warning');
      for(let i=0;i<n;i++){ const side=i%4, t=Math.random();
        const x=side===0?a.left+12:side===1?a.right-12:a.left+t*(a.right-a.left), y=side===2?a.top+12:side===3?a.bottom-12:a.top+t*(a.bottom-a.top);
        shotAt(e,x,y,0,0,.75,{delay:.9+i*.14,aimSp:330+ai.phase*25,r:17,life:8,trail:true}); }
      rings.push({x:player.x,y:player.y,r:10,vr:200,color:k.glow,life:.4,max:.4,width:3,decel:2}); },
    update(e){ e.ai.mv=.3; return e.ai.t>=.9; } },
};

/* ---------- 登场 / 阶段 / 重生 / 分身 ---------- */
function updateBossIntro(e,dt){
  const ai=e.ai, a=arenaRect(); ai.introT+=dt; ai.mv=0;
  const tx=(a.left+a.right)/2, ty=a.top+(a.bottom-a.top)*.42, f=Math.min(1,ai.introT/1.2);
  e.x=tx;
  if(f<1){ const start=a.top-e.r*3; e.y=start+(ty-start)*f*f*f; fxBossFall(e); }
  else{ e.y=ty;
    if(!ai.impact){ ai.impact=true; fxBossEntrance(e); sound.play('boom',{force:true}); sound.play('thunder',{force:true});
      const d=dist(player,e), reach=e.ar*3.2;
      if(d<reach){ const ang=Math.atan2(player.y-e.y,player.x-e.x); player.pushT=.45; player.pushX=Math.cos(ang)*900; player.pushY=Math.sin(ang)*900; } } }
  if(ai.introT>=3.6){ ai.state='idle'; ai.cd=.8; game.phase='boss'; game.phaseT=0; }
}
function bossPhaseShift(e,ph){
  const ai=e.ai,k=e.king; ai.phase=ph; ai.state='idle'; ai.cd=1.1; ai.stun=.9; ai.warn=null; ai.dash=null; ai.beams=[]; ai.tether=null;
  hazards=hazards.filter(h=>h.owner!==e||h.kind==='poison'); zones=zones.filter(z=>z.owner!==e);
  addDmgText(e.x,e.y-e.r-34,ph===2?k.name+' 狂暴！':k.name+' 暴走！',k.glow,2);
  showBanner(ph===2?'◆ '+k.name+' 狂暴':'◆ '+k.name+' 暴走',ph===2?'技能增多 · 冷却缩短':'全技能解锁 · 狂暴压制',k.glow);
  fxBossPhase(e,ph);
  for(let i=0;i<3;i++){ const ang=i*TAU/3+rnd(0,1), p=arenaSpot(e.x+Math.cos(ang)*e.ar*1.8,e.y+Math.sin(ang)*e.ar*1.8,30);
    orbs.push({x:p.x,y:p.y,val:0,heal:.12,r:6,phase:rnd(0,TAU),life:14,max:14}); }
}
function clearBossMinions(e,includeClones=true){
  for(const m of [...enemies]) if(m.owner===e&&(includeClones||!m.isClone)){ m.xp=0; m.spore=false; killEnemy(m); }
}
function beginRevive(e){
  const ai=e.ai,k=e.king; ai.revives--; ai.rebirths++; ai.state='revive'; ai.t=0; ai.warn=null; ai.dash=null; ai.beams=[]; ai.tether=null; ai.vuln=false;
  e.hp=1; hazards=hazards.filter(h=>h.owner!==e); bossShots=bossShots.filter(s=>s.owner!==e); zones=zones.filter(z=>z.owner!==e);
  clearBossMinions(e);
  if(k.traits.reviveMode==='split') for(let i=0;i<(k.traits.spores||4);i++) spawnClone(e,true,e.x+Math.cos(i*TAU/4+.6)*e.ar*1.7,e.y+Math.sin(i*TAU/4+.6)*e.ar*1.7);
  fxReviveStart(e);
  showBanner(k.traits.reviveMode==='split'?'崩解！':'重生！',k.traits.reviveMode==='split'?'击碎全部孢体，否则它们会重新聚合':'蚊王尚未倒下 · 它正在蜕变',k.glow);
}
function updateRevive(e,dt){
  const ai=e.ai,k=e.king; ai.t+=dt; ai.mv=0;
  if(Math.random()<dt*30*FX.q) fxReviveTick(e);
  if(k.traits.reviveMode==='split'){
    const alive=enemies.filter(m=>m.isClone&&m.owner===e&&m.spore).length;
    if(alive===0||ai.t>=15) finishRevive(e,alive);
  }else if(ai.t>=3.8) finishRevive(e,0);
}
function finishRevive(e,survivors){
  const ai=e.ai,k=e.king;
  for(const m of [...enemies]) if(m.owner===e&&m.spore){ enemies.splice(enemies.indexOf(m),1); m.dead=true; explosion(m.x,m.y,k.glow,1); }
  e.hp=e.maxhp*Math.min(.9,k.traits.reviveHp+survivors*.07);
  ai.phase=e.hp>e.maxhp*.66?1:e.hp>e.maxhp*.33?2:3; ai.state='idle'; ai.cd=1.1; ai.stun=1.1; ai.formT=0;
  fxReviveEnd(e);
  addDmgText(e.x,e.y-e.r-30,'重生完成！',k.glow,2);
  showBanner('◆ '+k.name+' 重生','余命 ×'+ai.revives+' · 技能冷却更短、移动更快',k.glow);
  for(let i=0;i<3;i++){ const ang=i*TAU/3, p=arenaSpot(e.x+Math.cos(ang)*e.ar*1.8,e.y+Math.sin(ang)*e.ar*1.8,30); orbs.push({x:p.x,y:p.y,val:0,heal:.15,r:6,phase:rnd(0,TAU),life:14,max:14}); }
}
function updateClone(e,dt){
  const ai=e.ai; ai.fightT+=dt;
  if(!e.cplan||e.cplan.length===0){ ai.mv=.9; return; }
  if(ai.state==='idle'){ ai.mv=.9; ai.dash=null; ai.warn=null; ai.beams=[]; ai.cd-=dt;
    if(ai.cd<=0){ const id=pick(e.cplan); ai.state=id; ai.t=0; ABIL[id].start(e); } }
  else{ ai.t+=dt; if(ABIL[ai.state].update(e,dt)){ ai.state='idle'; ai.cd=2.4+rnd(0,1.2); ai.beams=[]; ai.warn=null; ai.dash=null; } }
}

function updateBosses(dt){
  for(const e of [...enemies]){
    if(e.egg){ e.egg.t-=dt; if(e.egg.t<=0) hatchEgg(e); continue; }
    if(!e.king) continue;
    const ai=e.ai, k=e.king;
    if(e.isClone){ updateClone(e,dt); continue; }
    if(ai.state==='intro'){ updateBossIntro(e,dt); continue; }
    if(ai.state==='revive'){ updateRevive(e,dt); continue; }
    ai.fightT+=dt; ai.formT+=dt;
    const ph=e.hp>e.maxhp*.66?1:e.hp>e.maxhp*.33?2:3;
    if(ph>ai.phase) bossPhaseShift(e,ph);
    if(ph>=3&&Math.random()<dt*6*FX.q) bloodBurst(e.x+rnd(-e.r,e.r)*.6,e.y+rnd(-e.r,e.r)*.6,.35,'#8e0000');
    if(k.traits.trail&&ai.phase>=2&&ai.state!=='intro'){ ai.trailT-=dt; if(ai.trailT<=0){ ai.trailT=.55; addPool(e,e.x+rnd(-20,20),e.y+e.r*.5,46,.25,5,.3); } }
    ai.tideT=(ai.tideT===undefined?10:ai.tideT)-dt;
    if(ai.tideT<=0&&ai.state==='idle'&&ai.stun<=0){ ai.tideT=Math.max(15,26-game.stage*1.5); bossTide(e); }
    if(ai.state==='idle'){
      ai.mv=[1,1.12,1.3][ai.phase-1]*(1+.1*ai.rebirths)*(ai.fightT>140?1.2:1); ai.dash=null; ai.warn=null; ai.beams=[]; ai.tether=null; ai.vuln=false;
      if(ai.stun>0){ ai.stun-=dt; ai.mv=0; ai.vuln=true; }
      else{ ai.cd-=dt;
        if(ai.cd<=0){
          let id;
          if(k.forms&&ai.formT>=17) id='metamorph';
          else{ const list=kingAbilities(e);
            do{ id=pick(list); }while(list.length>1 && id===ai.last); }
          ai.last=id; ai.state=id; ai.t=0; ABIL[id].start(e); } }
    } else {
      ai.t+=dt;
      if(ABIL[ai.state].update(e,dt)){ ai.state='idle'; ai.cd=bossNextCd(e); ai.beams=[]; ai.tether=null; } }
  }
}

function updateHazards(dt){
  for(let i=hazards.length-1;i>=0;i--){ const h=hazards[i];
    if(h.warn>0){ h.warn-=dt; if(h.warn>0) continue;
      if(h.kind==='strike'){
        if(h.fx==='stomp'){ shake(5); explosion(h.x,h.y,'#ffb74d',1.3); rings.push({x:h.x,y:h.y,r:8,vr:h.r/.3,color:'#ffffff',life:.3,max:.3,width:5,decel:2}); addCracks(h.x,h.y,h.r*1.5,5,5); sound.play('miniBoom'); }
        else if(h.fx==='blood'){ explosion(h.x,h.y,'#e53935',.7); bloodBurst(h.x,h.y,.6); }
        else { fxThunder(h.x,h.y,h.r,1.2); explosion(h.x,h.y,'#ffe066',1.2); }
        if(Math.hypot(player.x-h.x,player.y-h.y)<h.r+player.r*.6) damagePlayer(h.dmg,{...(h.source||sourceInfo(h.owner,'strike')),x:h.x,y:h.y});
        hazards.splice(i,1); continue; } }
    h.life-=dt;
    if(h.kind==='tornado'){
      const a=arenaRect(); h.x+=h.vx*dt; h.y+=h.vy*dt; h.tickT-=dt;
      if(a){ if(h.x<a.left||h.x>a.right)h.vx=-h.vx; if(h.y<a.top||h.y>a.bottom)h.vy=-h.vy; }
      const d=Math.hypot(player.x-h.x,player.y-h.y);
      if(d<h.r*2.2){ const ang=Math.atan2(h.y-player.y,h.x-player.x); movePlayer(Math.cos(ang)*90*dt,Math.sin(ang)*90*dt); }
      if(d<h.r+player.r*.6&&h.tickT<=0){ h.tickT=.7; damagePlayer(h.dmg,{...h.source,x:h.x,y:h.y}); }
      if(Math.random()<dt*40*FX.q) addP({x:h.x+rnd(-h.r,h.r),y:h.y+rnd(-h.r,h.r),vx:-(h.y-player.y)*.0,vy:-80,life:.5,r:4,r1:0,color:'#e1f5fe',kind:'glow'});
      if(h.life<=0) hazards.splice(i,1); continue; }
    if(h.kind==='web'){
      if(Math.hypot(player.x-h.x,player.y-h.y)<h.r+player.r*.3){ player.slowT=.35; player.slowAmt=.62; }
      if(h.life<=0) hazards.splice(i,1); continue; }
    if(h.grow&&h.r<h.rMax) h.r=Math.min(h.rMax,h.r+h.grow*dt);
    if(h.chase){ const ang=Math.atan2(player.y-h.y,player.x-h.x); h.x+=Math.cos(ang)*h.speed*dt; h.y+=Math.sin(ang)*h.speed*dt; }
    if(Math.hypot(player.x-h.x,player.y-h.y)<h.r+player.r*.3)
      setPlayerDot(.5,h.dps,h.source||sourceInfo(h.owner,'poison'));
    if(Math.random()<dt*14*FX.q*Math.max(1,h.r/70)) spawnParticle(h.x+rnd(-h.r,h.r)*.8,h.y+rnd(-h.r,h.r)*.8,'#8bc34a',1,25);
    if(h.life<=0) hazards.splice(i,1);
  }
}
/* 神谕：全屏危险区，只有安全光圈内不受伤 */
function updateZones(dt){
  for(let i=zones.length-1;i>=0;i--){ const z=zones[i];
    z.warn-=dt;
    if(z.warn<=0){
      const safe=z.circles.some(c=>Math.hypot(player.x-c.x,player.y-c.y)<c.r-player.r*.3);
      fxZoneBlast(z);
      if(!safe) damagePlayer(z.dmg,{...z.source,x:player.x-1,y:player.y});
      zones.splice(i,1); }
  }
}
function splitShot(s){
  const sp=s.split; if(!sp||!enemies.includes(s.owner)) return;
  shotRing(s.owner,s.x,s.y,sp.n,sp.sp||230,sp.mul||.5,rnd(0,TAU),{r:sp.r||10,color:s.color,life:3.2,trail:false});
  explosion(s.x,s.y,s.color,1.1); rings.push({x:s.x,y:s.y,r:6,vr:260,color:s.color,life:.3,max:.3,width:5,decel:2.4});
}
function updateBossShots(dt){
  const a=arenaRect();
  for(let i=bossShots.length-1;i>=0;i--){ const s=bossShots[i];
    s.life-=dt;
    if(s.delay>0){ s.delay-=dt;
      if(s.delay<=0&&s.aimSp){ const ang=Math.atan2(player.y-s.y,player.x-s.x); s.vx=Math.cos(ang)*s.aimSp; s.vy=Math.sin(ang)*s.aimSp; }
      if(s.life<=0){ bossShots.splice(i,1); } continue; }
    if(s.homing){ const cur=Math.atan2(s.vy,s.vx), want=Math.atan2(player.y-s.y,player.x-s.x), sp=Math.hypot(s.vx,s.vy);
      const d=angDiff(cur,want), nc=cur+clamp(d,-s.homing*dt,s.homing*dt); s.vx=Math.cos(nc)*sp; s.vy=Math.sin(nc)*sp; }
    if(s.turn){ const c=Math.cos(s.turn*dt), n=Math.sin(s.turn*dt), vx=s.vx*c-s.vy*n; s.vy=s.vx*n+s.vy*c; s.vx=vx; }
    if(s.acc){ const sp=Math.hypot(s.vx,s.vy), want=Math.min(s.maxSp||520,sp*(1+s.acc*dt)); if(sp>0){ s.vx*=want/sp; s.vy*=want/sp; } }
    s.x+=s.vx*dt; s.y+=s.vy*dt;
    if(s.bounce>0&&a){
      if((s.x<a.left&&s.vx<0)||(s.x>a.right&&s.vx>0)){ s.vx=-s.vx; s.bounce--; }
      if((s.y<a.top&&s.vy<0)||(s.y>a.bottom&&s.vy>0)){ s.vy=-s.vy; s.bounce--; } }
    const land=()=>{ if(s.pool&&enemies.includes(s.owner)) addPool(s.owner,s.x,s.y,s.pool.r/BOSS_AREA,.2,s.pool.life,s.pool.dps/s.owner.dmg); };
    if(pointInSolid(s.x,s.y,s.r*.5)){ explosion(s.x,s.y,s.color,.5); land(); bossShots.splice(i,1); continue; } /* 障碍物是掩体：挡住敌方弹 */
    if(Math.hypot(s.x-player.x,s.y-player.y)<s.r*.8+player.r*.7){
      const before=player.hp; damagePlayer(s.dmg,{...sourceInfo(s.owner,'shot'),x:s.x-s.vx*.05,y:s.y-s.vy*.05});
      if(s.steal && player.hp<before && enemies.includes(s.owner)) s.owner.hp=Math.min(s.owner.maxhp,s.owner.hp+s.owner.maxhp*.008);
      explosion(s.x,s.y,s.color,.5); land(); splitShot(s); bossShots.splice(i,1); continue; }
    const out=a?(s.x<a.left-60||s.x>a.right+60||s.y<a.top-60||s.y>a.bottom+60):outsideWorld(s,60);
    if(s.life<=0){ land(); splitShot(s); bossShots.splice(i,1); continue; }
    if(out) bossShots.splice(i,1);
  }
}
/* 蚊王倒下：小蚊/分身/虫卵一并覆灭，掉落大量能量，奖励强化并回复生命，关卡完成 */
function kingDefeated(e){
  const k=e.king;
  for(const m of [...enemies]) if(m.owner===e){ m.xp=0; killEnemy(m); }
  hazards=hazards.filter(h=>h.owner!==e); bossShots=bossShots.filter(s=>s.owner!==e); zones=zones.filter(z=>z.owner!==e);
  for(let i=0;i<10;i++) orbs.push({x:e.x+rnd(-90,90),y:e.y+rnd(-90,90),val:8*waveXpMult(),r:4,phase:rnd(0,TAU),life:ORB_LIFE*2,max:ORB_LIFE*2});
  const challenge=game.mode==='boss';
  if(!challenge) game.pendingLevels+=2;
  player.hp=Math.min(player.maxhp,player.hp+player.maxhp*.3);
  game.report.bossKills++;
  fxBossDeath(e);
  addDmgText(e.x,e.y,'蚊王消灭！','#ffd54f',1.8);
  addDmgText(player.x,player.y-50,challenge?'+30% 生命':'+30% 生命  +2 强化','#8be08b',1.3);
  stageCleared(e);
}
