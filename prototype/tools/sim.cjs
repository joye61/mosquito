/* 平衡模拟：在无渲染的 vm 环境里加载游戏逻辑，用不同水平的机器人试玩，并给出各武器的清怪基准。
   用法：node tools/sim.cjs bots [秒] [关卡] [武器] | node tools/sim.cjs bench */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function setup(seed=17,width=1280,height=720){
  const nodes=new Map(),storage=new Map(),math=Object.create(Math);
  math.random=()=>{ seed=(Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296; };
  const node=id=>{ if(!nodes.has(id))nodes.set(id,{textContent:'',innerHTML:'',offsetWidth:10,disabled:true,dataset:{},children:[],
    classList:{add(){},remove(){},toggle(){}},style:{setProperty(){}},appendChild(){},addEventListener(){},setAttribute(){}}); return nodes.get(id); };
  const context=vm.createContext({ Math:math,console:{log(){},warn(){},error(){}},performance:{now:()=>1000},
    window:{innerWidth:width,innerHeight:height,devicePixelRatio:1,addEventListener(){},matchMedia:()=>({matches:false})},
    document:{getElementById:node,createElement:()=>node('new'),body:node('body')},
    localStorage:{getItem:k=>storage.has(k)?storage.get(k):null,setItem:(k,v)=>storage.set(k,v)},requestAnimationFrame(){},
    sound:{start(){},stop(){},play(){},update(){},hush(){}},initRenderer:()=>new Promise(()=>{}) });
  for(const file of ['utils','config','state','input','effects','world','obstacles','environment','weapons','weapon_ents','weapon_ult','weapon_ult_elec','weapon_ult_fire','weapon_ult_nature','weapon_ult_swarm','player','enemies','waves','boss','stage','pickups','ui','game'])
    vm.runInContext(fs.readFileSync(path.join(__dirname,'..','js',file+'.js'),'utf8'),context,{filename:file+'.js'});
  const run=code=>vm.runInContext(code,context);
  if(process.env.OVR) run(process.env.OVR);
  return {run,context};
}

/* 机器人：在游戏上下文内运行。react 为反应延迟（秒）；dash/ult 控制是否会用冲刺 / 大招（swap 字段已无作用：只携带一把武器） */
const BOT_SRC=`
const BOT={t:0,next:0,dir:{x:0,y:0},cfg:null,pending:null};
/* 拾取偏好：像认真玩家一样优先升级当前武器，其次永久增益，再其次限时增益，最后才换新武器；同类里选最近的 */
const PICK_RANK={upgrade:0,stat:1,buff:2,new:3};
function botPickup(){
  const strictNewAvoid=!!(BOT.cfg&&BOT.cfg.strictNewAvoid);
  const hasBetter=pickups.some(p=>(PICK_RANK[p.kind]??4)<PICK_RANK.new);
  let best=null,bs=1e9;
  for(const p of pickups){
    if(strictNewAvoid&&hasBetter&&p.kind==='new') continue;
    const s=(PICK_RANK[p.kind]===undefined?4:PICK_RANK[p.kind])*1e5+dist(p,player);
    if(s<bs){bs=s;best=p;}
  }
  return best;
}
function pickupAvoid(tgt){
  if(!tgt||PICK_RANK[tgt.kind]===undefined) return {x:0,y:0};
  let ax=0, ay=0;
  for(const p of pickups){
    if(p===tgt) continue;
    const pr=PICK_RANK[p.kind];
    if(pr===undefined||pr<=PICK_RANK[tgt.kind]) continue;
    const dx=player.x-p.x, dy=player.y-p.y, d=Math.hypot(dx,dy)||1;
    if(d<300){ const w=(1-d/300)*(p.kind==='new'?12:2.5); ax+=dx/d*w; ay+=dy/d*w; }
  }
  return {x:ax,y:ay};
}
function botThink(){
  const cfg=BOT.cfg; let fx=0,fy=0,near=0,close=0;
  for(const e of enemies){ const dx=player.x-e.x,dy=player.y-e.y,d=Math.hypot(dx,dy)||1;
    if(e.king&&cfg.react<.4&&!e.isClone){ if(d>250){ fx-=dx/d*1.2; fy-=dy/d*1.2; } else if(d<150){ fx+=dx/d*2.5; fy+=dy/d*2.5; } if(d>140)continue; }
    if(d>cfg.fear)continue;
    const bomb=cfg.react<.4&&e.behavior==='bomber'; const w=(e.king?3:1)*Math.pow(1-d/cfg.fear,2)*(d<130?3:1)*(bomb?(e.fuse>0?6:2.5):1); fx+=dx/d*w; fy+=dy/d*w; if(d<150)near++; if(d<70||(bomb&&e.fuse>0&&d<110))close++; }
  for(const s of bossShots){ const dx=player.x-s.x,dy=player.y-s.y,d=Math.hypot(dx,dy)||1; if(d<160){ fx+=dx/d*3; fy+=dy/d*3; } }
  for(const h of hazards){ if(h.kind==='web')continue; const dx=player.x-h.x,dy=player.y-h.y,d=Math.hypot(dx,dy)||1; if(d<h.r+90){ fx+=dx/d*4; fy+=dy/d*4; } }
  for(const e of enemies){ if(e.king&&e.ai&&e.ai.warn){ const w=e.ai.warn,dx=player.x-w.x,dy=player.y-w.y,d=Math.hypot(dx,dy)||1; if(w.r&&d<w.r+100){ fx+=dx/d*5; fy+=dy/d*5; } } }
  let ax=0,ay=0,tgt=null,bd=1e9;
  if(cfg.collect){
    tgt=botPickup(); bd=tgt?dist(tgt,player):1e9;
    if(!tgt||bd>1100){ tgt=null; bd=1e9; for(const o of orbs){ const d=dist(o,player); if(d<bd&&d<cfg.orbRange){bd=d;tgt=o;} } }
    if(tgt&&(near<cfg.crowd||tgt.kind)){ const d=Math.hypot(tgt.x-player.x,tgt.y-player.y)||1; ax=(tgt.x-player.x)/d; ay=(tgt.y-player.y)/d; }
  }
  const avoid=cfg.pro&&tgt&&tgt.kind?pickupAvoid(tgt):{x:0,y:0};
  let dx=fx*cfg.flee+ax*cfg.greed, dy=fy*cfg.flee+ay*cfg.greed;
  dx+=avoid.x; dy+=avoid.y;
  if(cfg.flee>0&&Math.hypot(fx,fy)>.3&&Math.hypot(ax,ay)<.1){ dx+=-fy*.6; dy+=fx*.6; }
  if(Math.abs(player.x-WORLD.width/2)>4500){ dx+=(WORLD.width/2-player.x)/4000; }
  if(Math.abs(player.y-WORLD.height/2)>4500){ dy+=(WORLD.height/2-player.y)/4000; }
  if(game.arena){ const a=arenaRect(); const cx=(a.left+a.right)/2,cy=(a.top+a.bottom)/2;
    if(player.x<a.left+80)dx+=1.5; if(player.x>a.right-80)dx-=1.5; if(player.y<a.top+80)dy+=1.5; if(player.y>a.bottom-80)dy-=1.5; void cx; void cy; }
  const m=Math.hypot(dx,dy); BOT.dir=m>.05?{x:dx/m,y:dy/m}:{x:0,y:0};
  BOT.close=close; BOT.near=near;
}
/* 高手机器人：每 0.1 秒对 16 个方向做前瞻危险评估（预测蚊群逼近、预警圈、弹幕、自爆引信），挑最安全且顺路拾取的方向，危险时提前冲刺 */
function botDanger(px,py,T){
  let danger=0;
  for(const e of enemies){ if(e.egg||e.frozen>0)continue;
    const dd=Math.max(0,Math.hypot(px-e.x,py-e.y)-e.speed*(e.sweep?0:T)-e.r-player.r);
    let w=(e.dmg/Math.max(.4,e.bite||1))*(e.king?3:1); if(e.behavior==='bomber') w=e.dmg*(e.fuse>0?5:1.6); if(e.diveWarn>0||e.dive) w*=2.2;
    danger+=w*Math.exp(-dd/(e.sweep?55:42)); }
  for(const s of bossShots){ const d=Math.hypot(px-s.x-s.vx*T*.5,py-s.y-s.vy*T*.5); danger+=s.dmg*2.5*Math.exp(-Math.max(0,d-s.r-player.r)/34); }
  for(const h of hazards){ if(h.kind==='web')continue; const d=Math.hypot(px-h.x,py-h.y); if(d<h.r+30) danger+=(h.dmg||h.dps||8)*(h.warn>0?3:1.2); }
  for(const e of enemies){ if(e.king&&e.ai&&e.ai.warn){ const w=e.ai.warn; if(w.r&&Math.hypot(px-w.x,py-w.y)<w.r+40) danger+=e.dmg*3; if(w.kind==='band'){ const c=Math.cos(w.ang),s=Math.sin(w.ang),dx=px-w.x,dy=py-w.y,al=dx*c+dy*s,pp=Math.abs(-dx*s+dy*c); if(al>-20&&al<w.len&&pp<w.w/2+40) danger+=e.dmg*3; } }
    for(const b of (e.king&&e.ai&&e.ai.beams)||[]){ const c=Math.cos(b.ang),s=Math.sin(b.ang),dx=px-b.x,dy=py-b.y,al=dx*c+dy*s,pp=Math.abs(-dx*s+dy*c); if((b.both||al>0)&&Math.abs(al)<b.len&&pp<b.w+40) danger+=e.dmg*3; } }
  for(const z of zones){ if(z.warn>0&&!z.circles.some(c=>Math.hypot(px-c.x,py-c.y)<c.r-20)) danger+=z.dmg*2; }
  for(const g of game.telegraphs){ if(g.kind==='marker'||g.kind==='collapse'){ if(Math.hypot(px-g.x,py-g.y)<g.r+60) danger+=10; } }
  if(game.arena){ const a=arenaRect(); const m=Math.min(px-a.left,a.right-px,py-a.top,a.bottom-py); if(m<70) danger+=(70-m)*.4; }
  return danger;
}
function botThinkPro(){
  const cfg=BOT.cfg, sp=PLAYER.speed*S.moveSpeed, T=.5;
  let tgt=null,bd=1e9;
  tgt=botPickup(); bd=tgt?dist(tgt,player):1e9;
  if(!tgt) for(const o of orbs){ const d=dist(o,player); if(d<bd&&d<cfg.orbRange){bd=d;tgt=o;} }
  const avoid=tgt&&tgt.kind?pickupAvoid(tgt):{x:0,y:0};
  const here=botDanger(player.x,player.y,T);
  let best=null,bs=-1e9;
  for(let k=-1;k<16;k++){
    const a=k*TAU/16, dx=k<0?0:Math.cos(a), dy=k<0?0:Math.sin(a), px=player.x+dx*sp*T, py=player.y+dy*sp*T;
    let sc=-botDanger(px,py,T);
    if(tgt){ const gain=dist(player,tgt)-Math.hypot(tgt.x-px,tgt.y-py); sc+=gain*(tgt.kind?.55:.2)*cfg.greed; }
    if(tgt&&tgt.kind){ sc+=((px-player.x)*avoid.x+(py-player.y)*avoid.y)*.5; }
    if(k<0) sc-=1.5;
    if(Math.abs(px-WORLD.width/2)>5000||Math.abs(py-WORLD.height/2)>5000) sc-=30;
    if(sc>bs){ bs=sc; best={x:dx,y:dy}; } }
  BOT.near=enemies.filter(e=>dist(e,player)<150).length; BOT.dir=best; BOT.here=here; BOT.bestScore=bs;
  if(player.dashCh>0&&!(player.dashT>0)&&here>cfg.dashDanger){
    let db=-1e9,dd=null; for(let k=0;k<16;k++){ const a=k*TAU/16, px=player.x+Math.cos(a)*PLAYER.dash.dist, py=player.y+Math.sin(a)*PLAYER.dash.dist; const s=-botDanger(px,py,.25); if(s>db){db=s;dd={x:Math.cos(a),y:Math.sin(a)};} }
    if(-db<here*.5){ BOT.dir=dd; pressed.dash=true; } }
}function botAct(dt){
  const cfg=BOT.cfg; BOT.t+=dt;
  if(BOT.t>=BOT.next){ BOT.next=BOT.t+cfg.react; if(cfg.pro) botThinkPro(); else botThink(); }
  joy.active=true; joy.dx=BOT.dir.x*60; joy.dy=BOT.dir.y*60;
  if(!cfg.pro&&cfg.dash&&BOT.close>=cfg.dashAt&&player.dashCh>0&&!(player.dashT>0)) pressed.dash=true;
  if(cfg.ult&&ultReady()&&enemies.length>=cfg.ultAt) pressed.ult=true;
}
`;
const BOTS={
  idle:   {react:9,fear:1,flee:0,greed:0,collect:false,orbRange:0,crowd:99,dash:false,swap:false,ult:false,dashAt:99,ultAt:99},
  novice: {react:.55,fear:170,flee:1,greed:.6,collect:true,orbRange:260,crowd:3,dash:false,swap:false,ult:false,dashAt:99,ultAt:99},
  average:{react:.4,fear:165,flee:1,greed:.72,collect:true,orbRange:300,crowd:4,dash:false,swap:true,ult:false,dashAt:99,ultAt:99},
  pro:    {react:.08,fear:0,flee:1,greed:.65,collect:true,orbRange:420,crowd:99,dash:true,swap:true,ult:true,dashAt:99,ultAt:20,pro:true,dashDanger:45,strictNewAvoid:true},
  skilled:{react:.12,fear:170,flee:1,greed:.75,collect:true,orbRange:400,crowd:6,dash:true,swap:true,ult:true,dashAt:3,ultAt:22,pro:true,dashDanger:55,strictNewAvoid:true},
};
function runBot(name,{seconds=240,stage=1,weapon='swatter',seed=17,verbose=false}={}){
  const {run}=setup(seed);
  run(BOT_SRC); run(`BOT.cfg=${JSON.stringify(BOTS[name])}; resetGame(${stage},'${weapon}');`);
  const dt=.05, steps=Math.round(seconds/dt); let out=null;
  for(let i=0;i<steps;i++){
    run(`FX.raw=${dt}; botAct(${dt}); update(${dt});`);
    if(run('game.state')!=='playing'){ break; }
    if(verbose&&i%Math.round(20/dt)===0) console.log(name,'t='+(i*dt).toFixed(0),run('JSON.stringify({hp:Math.round(player.hp),lv:game.level,pend:game.pendingLevels,pk:pickups.length,en:enemies.length,k:game.kills,ph:game.phase,w:ownedWeapons.map(w=>w.id+w.lv),ult:Math.round(game.ult),perks:S.perks})'));
  }
  out=JSON.parse(run('JSON.stringify({state:game.state,t:+game.time.toFixed(1),stage:game.stage,phase:game.phase,wv:game.waveIdx+"/"+game.waveList.length,lv:game.level,kills:game.kills,hp:Math.round(player.hp),maxhp:player.maxhp,peak:game.report.peakEnemies,grazes:game.report.grazes||0,w:ownedWeapons.map(w=>w.id+w.lv),cleared:game.stagesCleared,death:game.report.death?game.report.death.name+":"+game.report.death.kind:null,pend:game.pendingLevels})'));
  return out;
}
/* 武器基准：高血量木桩固定不动（每帧复位，排除拉拽 / 击退造成的偏差），主角不动，统计 20 秒的总输出。
   ring：40 个木桩均匀围在主角周围（半径 60~320）；clump：40 个木桩挤成一团（半径 150）停在前方 200 处；single：一个大型目标在 170 处。
   清群基准 = ring 与 clump 的平均，兼顾 360° 武器与朝向性武器 */
function benchScene(id,lv,kind,seed=5,seconds=20){
  const {run}=setup(seed);
  if(process.env.KJSON) run('Object.assign(WEAPON_K,'+process.env.KJSON+')');
  const spawn=kind==='single'
    ? `const e=spawnEnemy('crane',false,player.x+170,player.y); e.hp=e.maxhp=1e8; e.r=60; e.ax=e.x; e.ay=e.y; e.speed=0; e.xp=0; e.sweep={vx:0,vy:0,t:1e9};`
    : `for(let i=0;i<40;i++){ const a=i*2.4, ${kind==='ring'?'d=60+Math.sqrt(i/40)*260, cx=player.x, cy=player.y':'d=Math.sqrt(i/40)*150, cx=player.x+200, cy=player.y'};
        const e=spawnEnemy('culex',false,cx+Math.cos(a)*d,cy+Math.sin(a)*d); e.hp=e.maxhp=1e8; e.ax=e.x; e.ay=e.y; e.speed=0; e.xp=0; e.sweep={vx:0,vy:0,t:1e9}; }`;
  run(`resetGame(1,'${id}'); ownedWeapons=[newWeapon('${id}',${lv})]; game.equip=0; game.phase='boss'; game.arena=null; player.hp=player.maxhp=1e9; player.inv=1e9; game.spawnTimer=1e9; game.swarmTimer=1e9; game.tideAt=[]; S.crit=0; enemies=[]; ${spawn}`);
  const dt=.05;
  for(let i=0;i<Math.round(seconds/dt);i++) run(`FX.raw=${dt}; update(${dt}); player.hp=1e9; for(const e of enemies){ e.x=e.ax; e.y=e.ay; }`);
  return run('enemies.reduce((s,e)=>s+(e.maxhp-e.hp),0)')/seconds;
}
const BENCH_LEVELS=[1,4,5,8,9,12,13,16,17,22,23,29,30,37,38,47,48,70];
/* 风险-收益系数：每把武器 9 个值，对应 9 个形态段（T1~T9）的校准目标倍率（相对于统一预算曲线）。
   原则：高风险高回报——近身 / 短射程武器（蚊香、火焰喷射等）校准目标高于预算，用伤害补偿危险性；
   全屏追踪、远距抛掷与强控场武器低于预算；每把武器 9 段刻意高低起伏，任何武器在不同阶段各有强势与弱势，没有全程霸主。
   15 把武器的全局均值与旧版角色折价体系持平（≈1.04），总难度不变，只是把输出从安全武器重新定价给高风险武器。
   改动任何武器的数量、间隔、范围、机制或这行系数后，都要重跑 calib 重新校准 WEAPON_K。 */
const RISK_SHARE = {
  block:  [1.02,1.02,1.09,1.02,1.09,1.15,1.09,1.15,1.09],  /* 方块弹：全屏追踪点杀，前期单体易溢出，中后期风暴 / 创世略抬 */
  swatter:[1.18,1.18,1.11,1.11,1.04,0.98,0.98,1.04,1.04],  /* 电蚊拍：中近瞬发锁链，早期小补；转远程电网 / 电球后回落 */
  coil:   [1.38,1.31,1.24,1.18,1.11,1.04,1.04,1.11,1.11],  /* 蚊香：近身护体，前期补偿最高；焚香阵 / 火凤凰转远程后回落 */
  frost:  [1.04,1.04,1.04,0.98,0.98,1.04,1.04,0.98,1.04],  /* 寒冰新星：近身触发 + 强控场折价；碎冰 / 晶花质变段略抬 */
  spray:  [1.24,1.18,1.11,1.04,1.04,1.11,1.04,1.11,1.04],  /* 灭蚊毒雾：前期短距喷罐补偿；毒云 / 毒沼控场段回落 */
  dragon: [0.73,0.73,0.78,0.73,0.78,0.73,0.78,0.73,0.78],  /* 蜻蜓：全屏追踪懒人武器，DPS 长期垫底换安逸与零落空 */
  thunder:[1.11,1.11,1.04,1.04,0.98,1.04,1.04,1.11,1.11],  /* 雷电法阵：远距抛阵；天雷降世 / 九天雷劫段抬 */
  flame:  [1.38,1.31,1.18,1.11,1.04,0.98,1.04,0.98,0.98],  /* 火焰喷射：近身喷火，前期补偿最高；漩涡 / 多喷口覆盖后回落 */
  bat:    [1.18,1.18,1.11,1.04,1.04,0.98,1.04,0.98,1.04],  /* 蝙蝠回旋：中距弧线双程；出巢眩晕 / 夜幕控场段回落 */
  web:    [0.98,0.98,0.91,0.91,0.91,0.98,1.04,0.91,0.98],  /* 蜘蛛网：陷阱控场折价；巨蛛砸地段略抬 */
  gust:   [0.98,0.98,0.98,0.98,0.98,1.04,1.04,0.98,0.98],  /* 强风炮：远距贯穿击退；龙卷 / 风刃段略抬 */
  cluster:[1.11,1.11,1.04,1.04,1.04,1.11,1.04,1.18,1.11],  /* 集束爆破：抛掷延迟预判补偿；核爆方块段抬 */
  cracker:[1.31,1.24,1.18,1.11,1.04,0.98,1.04,0.98,0.98],  /* 鞭炮连爆：方向性 + 延迟连爆补偿；转全向烟花后回落 */
  laser:  [1.24,1.24,1.18,1.11,1.04,0.98,1.04,1.04,1.04],  /* 旋光激光：常驻近身旋光，早期补偿；轨道炮 / 日冕段回落 */
  fence:  [0.98,0.98,0.91,0.91,0.91,0.98,0.98,1.04,1.04],  /* 电网围栏：拦截麻痹折价；磁暴线圈 / 雷暴牢狱段抬 */
};
/* 校准目标 = 预算 × RISK_SHARE[形态段]。系数乘在「综合输出」目标上，不改变清群 / 单体权重与折价口径。 */
const TARGET_BASE=75;
const clamp01=r=>Math.max(.1,Math.min(10,r));
/* 综合输出 = 清群 × (单体 × 20 ÷ 清群)^w：以清群为主，单体为辅，既保证清群趋同，也避免质变后对蚊王的输出反而下降。
   w 随等级爬升：Lv4 及以下为 0（开局只考虑清杂兵），Lv8 起为 0.25（蚊王战开始有分量）。
   单体下限取清群的 1/40（即「均匀 AOE」水平），避免近战 / 电网这类「大目标站在 170 处够不着或站在笼心」的几何死角把数值拉飞 */
const SINGLE_WEIGHT=20;
const blend=(m,lv)=>{ const c=(m.ring+m.clump)/2, w=.25*Math.max(0,Math.min(1,(lv-4)/4)); return c*Math.pow(SINGLE_WEIGHT*Math.max(m.single,c/40)/c,w); };
/* 并行测量：每个（武器，等级）在独立子进程里跑一遍 ring / clump / single */
function measureOne(id,lv,env){
  return new Promise(resolve=>require('node:child_process').execFile(process.execPath,[__filename,'measure',id,String(lv)],{maxBuffer:1<<24,env:{...process.env,...env}},(e,out)=>{
    try{ resolve(JSON.parse(out.trim().split('\n').pop())); }catch(err){ resolve({ring:0,clump:0,single:0}); } }));
}
async function measureAll(items,env){
  /* 进程内测量：受限环境（沙箱）下 spawn 子进程会 EPERM，用 INPROC=1 直接在当前进程跑，输出等价 */
  if(process.env.INPROC==='1'){
    if(env&&env.KJSON) process.env.KJSON=env.KJSON;
    const out=new Array(items.length);
    for(let i=0;i<items.length;i++){
      out[i]={ring:benchScene(items[i][0],items[i][1],'ring'),clump:benchScene(items[i][0],items[i][1],'clump'),single:benchScene(items[i][0],items[i][1],'single')};
      if(process.stderr.isTTY) process.stderr.write('.');
    }
    if(process.stderr.isTTY) process.stderr.write('\n');
    return out;
  }
  const out=new Array(items.length); let next=0; const workers=Math.max(1,require('node:os').cpus().length-1);
  await Promise.all(Array.from({length:workers},async()=>{ while(next<items.length){ const i=next++; out[i]=await measureOne(items[i][0],items[i][1],env); } }));
  return out;
}
function runChild(args){
  return new Promise(resolve=>require('node:child_process').execFile(process.execPath,[__filename,...args],{maxBuffer:1<<24},(e,out)=>{ try{ resolve(JSON.parse(out.trim().split('\n').pop())); }catch(err){ resolve({state:'error',t:0,lv:0,kills:0,hp:0,maxhp:0,phase:String(e||err).slice(0,80),peak:0,grazes:0}); } }));
}
/* 成长曲线：无敌的熟练机器人走完全程，记录每关开始时的等级 / 武器 / 承受伤害，用于校准经验与敌人强度 */
function progression(bot='skilled',weapon='swatter',seed=3,maxStageSec=700){
  const {run}=setup(seed);
  run(BOT_SRC); run(`BOT.cfg=${JSON.stringify(BOTS[bot])}; resetGame(1,'${weapon}');`);
  const dt=.05; let lastStage=0, stageT=0, lastDmg=0, rows=[], lastPhase='';
  for(let i=0;i<200000;i++){
    run(`FX.raw=${dt}; botAct(${dt}); update(${dt}); player.hp=player.maxhp;`);
    const st=run('game.stage'), state=run('game.state'), ph=run('game.phase');
    if(ph!==lastPhase){ lastPhase=ph; if(ph==='boss'||ph==='clear') console.log('  phase',ph,'stage',st,'t',run('game.time').toFixed(1),'lv',run('game.level'),run('ownedWeapons.map(w=>w.id+w.lv).join(" ")')); }
    if(st!==lastStage){ const snap=JSON.parse(run('JSON.stringify({stage:game.stage,t:Math.round(game.time),lv:game.level,w:ownedWeapons.map(w=>w.id+w.lv).join(","),dmgx:+S.damage.toFixed(2),perks:S.perks,dmgTaken:Math.round(game.report.damage),kills:game.kills})'));
      if(rows.length) rows[rows.length-1].dmgStage=snap.dmgTaken-lastDmg; lastDmg=snap.dmgTaken; rows.push(snap); lastStage=st; stageT=0; console.log(JSON.stringify(snap)); }
    stageT+=dt; if(stageT>maxStageSec||state!=='playing'){ console.log('end',state,st,Math.round(run('game.time')),'dmg',Math.round(run('game.report.damage')-lastDmg),'phase',run('game.phase')); break; }
  }
}if(require.main===module){
  const mode=process.argv[2]||'bots';
  if(mode==='prog'){ progression(process.argv[3]||'skilled',process.argv[4]||'swatter',Number(process.argv[5])||3,Number(process.env.MAXS)||700); }
  else if(mode==='one'){
    const [name,seconds,stage,weapon,seed]=process.argv.slice(3);
    console.log(JSON.stringify(runBot(name,{seconds:Number(seconds),stage:Number(stage),weapon,seed:Number(seed)})));
  }else if(mode==='bots'){
    const seconds=Number(process.argv[3])||240, stage=Number(process.argv[4])||1, weapon=process.argv[5]||'swatter', only=process.argv[6], nSeeds=Number(process.env.SEEDS||3);
    (async()=>{
      for(const name of Object.keys(BOTS)){
        if(only&&only!==name) continue;
        const r=await Promise.all(Array.from({length:nSeeds},(_,i)=>runChild(['one',name,seconds,stage,weapon,i+1])));
        console.log(name.padEnd(8),r.map(x=>`${x.state==='playing'?'ALIVE':x.state==='error'?'ERR  ':'DEAD '} t=${x.t} lv${x.lv} k${x.kills} hp${x.hp}/${x.maxhp} ${x.phase} w${x.wv} pk${x.peak} g${x.grazes} ${x.death||''} pend${x.pend} s${x.stage}`).join(' | '));
      }
    })();
  }else if(mode==='measure'){
    const [id,lv]=process.argv.slice(3), L=Number(lv);
    console.log(JSON.stringify({ring:benchScene(id,L,'ring'),clump:benchScene(id,L,'clump'),single:benchScene(id,L,'single')}));
  }else if(mode==='bench'||mode==='calib'){
    const {run}=setup(); const weapons=JSON.parse(run('JSON.stringify(WEAPON_IDS)')).filter(id=>!process.argv[3]||process.argv[3]===id);
    const target=lv=>TARGET_BASE*run(`wBudget(${lv})`);
    const K=Object.fromEntries(weapons.map(id=>[id,JSON.parse(run(`JSON.stringify(WEAPON_K.${id})`))]));
    (async()=>{
      const items=weapons.flatMap(id=>BENCH_LEVELS.map(lv=>[id,lv]));
      const rounds=mode==='calib'?Number(process.env.ROUNDS||3):0;
      let res;
      for(let r=0;r<rounds;r++){
        res=await measureAll(items,{KJSON:JSON.stringify(K)});
        /* 综合输出对 K 线性，直接按 目标 / 实测 修正 */
        items.forEach(([id,lv],i)=>{ const j=BENCH_LEVELS.indexOf(lv), got=blend(res[i],lv), want=target(lv)*RISK_SHARE[id][Math.floor(j/2)];
          K[id][j]=Math.max(.0001,Math.min(50,K[id][j]*clamp01(want/Math.max(got,1e-6)))); });
        console.error('calib round',r+1,'/',rounds);
      }
      res=await measureAll(items,{KJSON:JSON.stringify(K)});
      console.log('weapon  '+BENCH_LEVELS.map(l=>('Lv'+l).padStart(15)).join(''),'  (清群 DPS（综合输出占风险修正目标的 %）)');
      console.log('target  '+BENCH_LEVELS.map(l=>String(Math.round(target(l))).padStart(15)).join(''));
      for(const id of weapons){
        const row=BENCH_LEVELS.map(lv=>{ const m=res[items.findIndex(it=>it[0]===id&&it[1]===lv)], c=(m.ring+m.clump)/2, j=BENCH_LEVELS.indexOf(lv);
          return `${Math.round(c)}(${Math.round(100*blend(m,lv)/(target(lv)*RISK_SHARE[id][Math.floor(j/2)]))}%)`.padStart(15); });
        console.log(id.padEnd(8)+row.join('')); }
      console.log('single  '+'（单体 DPS：一个大型目标在 170 处；括号内为占清群 DPS 的 %）');
      for(const id of weapons){
        const row=BENCH_LEVELS.map(lv=>{ const m=res[items.findIndex(it=>it[0]===id&&it[1]===lv)];
          return `${Math.round(m.single)}(${(100*m.single/((m.ring+m.clump)/2)).toFixed(1)}%)`.padStart(15); });
        console.log(id.padEnd(8)+row.join('')); }
      if(mode==='calib'){ console.log('\nconst WEAPON_K = {'); for(const id of weapons) console.log(`  ${id}:[${K[id].map(v=>+v.toFixed(3)).join(',')}],`); console.log('};'); }
    })();
  }}module.exports={setup,runBot,BOTS,BOT_SRC};
