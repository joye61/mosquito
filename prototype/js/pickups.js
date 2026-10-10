'use strict';
/* 宝箱掉落：升级时在当前画面（蚊王战时为格斗场）内随机位置刷出（远离主角、彼此分散），需要走过去拾取，倒计时消失 */

/* 升级宝箱：每次升级刷出 5 个宝箱，走过去碰一个即可（碰一个其余消失）。
   - 「升级宝箱」：升级当前武器 1 级，每组有 12% 概率出现，连续 5 组未出现则下一组保底；武器没有等级上限；
   - 1 个「新武器宝箱」：从其它所有武器里按「洗牌袋」抽取（袋子抽空前每把武器只出现一次，长期概率完全均等、不会久不露面），立即替换当前武器（无论当前武器多少级），
     新武器等级由 weaponLevelFor() 按当前关卡与角色等级给出，不从 1 级开始；
   - 其余位置补满「增益宝箱」（升级宝箱没出现时是 4 个，出现时是 3 个）：永久强化（STATS）或限时 / 瞬发增益（TIMED_BUFFS），至少有 1 个限时 / 瞬发增益。 */
const UPGRADE_CHEST_CHANCE=.12;
const CHEST_COUNT=5;
function weaponLevelFor(id){
  void id;
  return Math.max(1,Math.round(WAVE.weaponLvBase+(game.level-1)*WAVE.weaponLvPerLevel+(game.stage-1)*WAVE.weaponLvPerStage));
}
/* 升级宝箱出现的节奏：每组宝箱 12% 概率出现，连续 5 组没出现则第 6 组必出（保底）。一局大约 240 组宝箱，换算下来平均每 4.5 组出现一次，\n   武器等级大约每关 +7：Lv17（第 5 形态）在第 3 关前后，Lv48（终极形态）在第 7 关前后 */
const UPGRADE_CHEST_PITY=5;
function statPickupDesc(id,next){
  const s=STATS[id], prev=Math.max(0,next-1), jump=perkMs(id,next)>perkMs(id,prev);
  if(id==='heal') return {
    tag:'治疗',
    color:'#7ec8ff',
    desc:s.desc+' ｜ 当前：'+Math.round(player.hp)+' / '+Math.round(player.maxhp)
  };
  return {
    tag:jump?'质变':'永久',
    color:jump?'#ff9de2':'#7ec8ff',
    desc:(jump?perkMilestoneText(id,perkMs(id,next)-1)+' ｜ ':'')+s.gain+' ｜ 当前：'+STAT_NOW[id](next)+(jump?'':' ｜ 距下一质变 '+perkNeedToNext(id,next)+' 级')
  };
}
/* 新武器按「洗牌袋」抽取：每个武器在袋子抽空之前都只会出现一次，抽空后重新洗牌；
   这样每把武器出现的概率长期完全均等，不会出现某把武器连续很久不露面。当前正在使用的武器不会被抽到（留在袋里等下次）。 */
function drawNewWeaponId(cur){
  const bag=game.weaponBag||(game.weaponBag=[]), usable=id=>!cur||id!==cur.id;
  let i=bag.findIndex(usable);
  if(i<0){ bag.push(...shuffle(WEAPON_IDS.filter(id=>!bag.includes(id)))); i=bag.findIndex(usable); }
  return bag.splice(i,1)[0];
}
function buildOptions(){
  const out=[], cur=equippedWeapon(), others=WEAPON_IDS.filter(id=>!cur||id!==cur.id);
  if(cur&&(Math.random()<UPGRADE_CHEST_CHANCE||(game.upgradeMiss||0)>=UPGRADE_CHEST_PITY)) out.push({kind:'upgrade',id:cur.id});
  if(others.length){ const id=drawNewWeaponId(cur); out.push({kind:'new',id,lv:weaponLevelFor(id)}); }
  const perks=STAT_IDS.filter(id=>id==='heal'?player.hp<player.maxhp*.7:id!=='heal').map(id=>({kind:'stat',id}));
  const buffs=BUFF_IDS.map(id=>({kind:'buff',id}));
  const buffOpts=shuffle([...perks,...buffs]).slice(0,CHEST_COUNT-out.length);
  if(buffOpts.length&&!buffOpts.some(o=>o.kind==='buff')) buffOpts[buffOpts.length-1]=pick(buffs);
  return shuffle([...out,...buffOpts]);
}
function pickupLabel(o){
  if(o.kind==='new'){ const w=WEAPONS[o.id], b=SWAP_BURST[o.id];
    return {ico:w.ico, name:w.name+' Lv.'+o.lv, tag:'新武器', color:'#8be08b',desc:'替换当前武器（旧武器消失）· '+w.role+' · '+w.el+'系：'+w.desc+' ｜换装爆发「'+b.name+'」：'+b.desc}; }
  if(o.kind==='upgrade'){ const wv=getWeapon(o.id), w=WEAPONS[o.id], next=wv.lv+1, jump=skillTier(next)>skillTier(wv.lv);
    return {ico:w.ico, name:w.name+' Lv.'+wv.lv+' → '+next, tag:'升级', color:jump?'#ff9de2':'#ffd54f',
      desc:(jump?'质变 · '+(w.evo[skillTier(next)-1]||w.style)+' ｜ ':'')+'本级收益：范围 / 数量 / 速度 / 伤害提升'+(jump?'':' ｜ '+(tierNextLv(next)?('下一形态 Lv.'+tierNextLv(next)):'终极形态'))}; }
  if(o.kind==='buff'){ const b=TIMED_BUFFS[o.id];
    return {ico:b.ico, name:b.name, tag:b.dur>0?'限时':'瞬发', color:b.color, desc:b.desc}; }
  const s=STATS[o.id], cur=perkLv(o.id), next=cur+1, info=statPickupDesc(o.id,next);
  return {ico:s.ico, name:s.name+' Lv.'+cur+' → '+next, tag:info.tag, color:info.color, desc:'本级收益：'+info.desc};
}/* 掉落区域：蚊王战时限制在格斗场内，否则为当前视野 */
function pickupBounds(){
  const a=arenaRect();
  if(a) return {left:a.left+30,right:a.right-30,top:a.top+30,bottom:a.bottom-30};
  return {
    left:Math.max(30,view.x+Math.min(40,W*.1)), right:Math.min(WORLD.width-30,view.x+W-Math.min(40,W*.1)),
    top:Math.max(30,view.y+Math.min(W<600?180:110,H*.3)), bottom:Math.min(WORLD.height-30,view.y+H-Math.min(90,H*.18)) };
}
/* 宝箱连同头顶图标与文字占据 x±50、y-92~y+72 的屏幕范围；障碍物是有高度的体素，
   画面上会盖住它“身后”（更靠上）的区域，所以不能只看地面占地，要用障碍物贴图的整块范围来判断。 */
function pickupHiddenBySolid(x,y){
  if(!obstaclesOn()) return false;
  const l=x-50, r=x+50, t=y-92, b=y+72;
  for(const o of mapWorld.solids){
    let left=o.x-o.hx, right=o.x+o.hx, top=o.y-o.hy-140, bottom=o.y+o.hy;
    if(typeof sceneryObstacleEntry==='function'){
      const e=sceneryObstacleEntry(o), k=OBSTACLE_KINDS[o.kind].u/e.px, w=e.w*k, h=e.h*k;
      left=o.x-w*e.ax; right=left+w; top=o.y-h*e.ay; bottom=top+h;
    }
    if(right>l&&left<r&&bottom>t&&top<b) return true;
  }
  return false;
}
function randomPickupSpot(placed){
  const minPlayer=Math.min(260,Math.min(W,H)*.3), minGap=Math.min(170,Math.min(W,H)*.2);
  const {left,right,top,bottom}=pickupBounds();
  const blocked=(x,y)=>pointInSolid(x,y,36)||pickupHiddenBySolid(x,y);
  let best=null,bs=-1;
  for(let k=0;k<60;k++){ const x=rnd(left,Math.max(left,right)), y=rnd(top,Math.max(top,bottom));
    if(blocked(x,y)) continue;
    const dp=Math.hypot(x-player.x,y-player.y), dg=placed.reduce((m,q)=>Math.min(m,Math.hypot(x-q.x,y-q.y)),1e9);
    if(dp>=minPlayer&&dg>=minGap) return {x,y};
    const sc=Math.min(dp/minPlayer,1)+Math.min(dg/minGap,1); if(sc>bs){ bs=sc; best={x,y}; } }
  if(best) return best;
  /* 随机全部落空（障碍物很密）：网格扫描，取离已放置宝箱最远的无遮挡点 */
  let far=-1;
  for(let y=top;y<=bottom;y+=30) for(let x=left;x<=right;x+=30){
    if(blocked(x,y)) continue;
    const dg=placed.reduce((m,q)=>Math.min(m,Math.hypot(x-q.x,y-q.y)),1e9);
    if(dg>far){ far=dg; best={x,y}; } }
  if(!best){ best={x:(left+right)/2,y:(top+bottom)/2}; pushOutOfSolids(best,36); }
  return best;
}
function spawnPickupGroup(){
}
function spawnPickupGroup(){
  const opts=buildOptions(), placed=[];
  game.upgradeMiss=opts.some(o=>o.kind==='upgrade')?0:(game.upgradeMiss||0)+1;
  for(const o of opts){ placed.push(randomPickupSpot(placed)); }
  pickupGroupId++; const gid=pickupGroupId, max=game.arena?18:13;
  opts.forEach((o,i)=>{
    const {x,y}=placed[i], lb=pickupLabel(o);
    pickups.push({x,y,kind:o.kind,id:o.id,lv:o.lv,life:max,max,gid,ico:lb.ico,name:lb.name,tag:lb.tag,color:lb.color,desc:lb.desc});
  });
  pickupGroup=gid;
  return true;
}
/* 限时 / 瞬发增益：拾取时调用。持续类写入 game.buffs，由 player.js / weapons.js / game.js / enemies.js 读取 */
function applyBuff(id){
  const b=TIMED_BUFFS[id]; if(!b) throw new Error('Invalid buff reward');
  if(b.dur>0) game.buffs[id]=Math.max(game.buffs[id]||0,b.dur);
  rings.push({x:player.x,y:player.y,r:10,vr:520,color:b.color,life:.6,max:.6,width:8,decel:2.4});
  switch(id){
    case 'haste': player.dashCh=PLAYER.dash.max; player.dashRe=0; break;
    case 'vacuum': for(const o of orbs) o.vac=true; break;
    case 'freeze':
      for(const e of enemies){ if(!inViewport(e,e.r+40)) continue;
        if(e.king){ e.slowT=Math.max(e.slowT,3); e.slow=Math.max(e.slow,.6); } else e.frozen=Math.max(e.frozen,3); }
      screenFlash('190,235,255',.35); sound.play('ice'); break;
    case 'smite': { const cur=equippedWeapon(), dmg=(40+9*(cur?cur.lv:1))*dmgMul()*2.2;
      const near=nearestList(900), spots=near.length?near:[player];
      for(let i=0;i<12;i++){ const t=spots[i%spots.length], x=t.x+rnd(-30,30), y=t.y+rnd(-30,30);
        fxLater(i*.07,()=>{ if(game.state==='playing') thunderStrike(x,y,dmg,.9,80); }); }
      screenFlash('255,240,150',.3); sound.play('thunder'); break; }
  }
  addDmgText(player.x,player.y-70,b.name+(b.dur>0?' '+b.dur+'s':''),b.color,1.5);
}
function applyPickup(p){
  if(p.kind==='new'){
    if(!WEAPONS[p.id]||!(p.lv>=1))throw new Error('Invalid weapon reward');
    replaceWeapon(p.id,p.lv);
  }
  else if(p.kind==='buff') applyBuff(p.id);
  else if(p.kind==='upgrade'){ const w=getWeapon(p.id); if(!w)throw new Error('Invalid upgrade reward'); const before=w.lv; w.lv++;
    if(skillTier(w.lv)>skillTier(before)) fxEvolve(p,WEAPONS[p.id]); }
  else{
    const s=STATS[p.id], prev=perkLv(p.id), n=prev+1, jump=perkMs(p.id,n)>perkMs(p.id,prev);
    perkApply(p.id,n,prev);
    if(s.evo&&jump) fxEvolve(p,{name:s.name});
    if(typeof uiFlashPerk==='function') uiFlashPerk(p.id);
    if(STAT_NOW[p.id]){
      rings.push({x:player.x,y:player.y,r:10,vr:520,color:'#7ec8ff',life:.6,max:.6,width:8,decel:2.4});
      addDmgText(player.x,player.y-70,'Lv.'+n+' · '+STAT_NOW[p.id](n),'#7ec8ff',1.5);
    }
  }
  if(game.report)game.report.choices++;
  explosion(p.x,p.y,'#ffd54f',1.2); fxPickup(p);
  addDmgText(p.x, p.y-26, (p.kind==='new'?'换装 ':'获得 ')+p.name, p.color||'#ffd54f', 1.1);
}
function updatePickups(dt){
  if(game.pendingLevels>0&&pickupGroup===null&&game.phase!=='warning'&&game.phase!=='intro'){
    spawnPickupGroup();
  }
  const hit = pickups.find(p=>dist(player,p)<player.r+20);
  if(hit){
    applyPickup(hit);
    if(hit.solo){ pickups=pickups.filter(p=>p!==hit); return; }
    game.pendingLevels=Math.max(0,game.pendingLevels-1);
    const gid=hit.gid;
    pickups = pickups.filter(p=>p.gid!==gid);
    pickupGroup=null;
    return;
  }
  for(let i=pickups.length-1;i>=0;i--){
    pickups[i].life-=dt;
    if(pickups[i].life<=0){
      const gid=pickups[i].gid, solo=pickups[i].solo;
      pickups.splice(i,1);
      if(!solo&&!pickups.some(q=>q.gid===gid))pickupGroup=null;
    }
  }
}
