'use strict';
/* 场景障碍物：区块内的布局生成与碰撞。数据表见 config.js 的 OBSTACLE / OBSTACLE_KINDS / STICKY_KINDS / OBSTACLE_SCENES，
   外观见 scenery.js。规则：
   · 实心障碍挡住主角与地面追击的蚊子，并挡住敌方远程弹；主角的武器与范围技能不受影响；
     蚊子只在两种情况下会越过障碍，都是有意设计：① 被卡住累计超过 ghostAfter 秒后振翅飞越 ghostTime 秒（防止永久卡死，飞越时整只半透明，玩家看得出来）；
     ② 蚊墙横扫 / 冲锋纵队 / 收缩包围（sweep）与蚊王编队（cmd）这类有预警的阵型冲刺，贴地高速飞掠，不受地形影响；
   · 黏滞地带只拖慢蚊子；
   · 蚊王战场（整屏格斗）里不存在障碍物，进入警报 / 登场阶段起整体撤下。 */

const OBS_EMPTY=[];
let obsNx=0, obsNy=0;   /* 最近一次 pushOutOfSolids 累计的推挤法线 */

/* 大地图狩猎、清屏与蚊王警报阶段才有障碍物；蚊王登场之后整屏格斗不要 */
function obstaclePhase(){ return OBSTACLE.enabled&&(game.phase==='hunt'||game.phase==='wipe'||game.phase==='warning'); }
function obstaclesOn(){ return game.state==='playing'&&obstaclePhase(); }

/* rot=1 把矩形物件整体转 90°（模型也跟着转），占地的横纵尺寸随之互换 */
function obstacleSize(kind,rot=0){
  const k=OBSTACLE_KINDS[kind];
  if(k.shape==='circle')return {hx:k.r*k.u,hy:k.r*k.u};
  return rot?{hx:k.d*k.u/2,hy:k.w*k.u*OBSTACLE.depthK/2}:{hx:k.w*k.u/2,hy:k.d*k.u*OBSTACLE.depthK/2};
}
function makeSolid(kind,x,y,v,rot=0){
  const k=OBSTACLE_KINDS[kind], s=obstacleSize(kind,rot);
  return {kind,shape:k.shape,x,y,hx:s.hx,hy:s.hy,r:k.shape==='circle'?s.hx:0,v,rot:k.shape==='circle'?0:rot};
}
function rectGap(a,b){ return Math.max(Math.abs(a.x-b.x)-(a.hx+b.hx),Math.abs(a.y-b.y)-(a.hy+b.hy)); }
function rectDistToPoint(o,px,py){
  return Math.hypot(Math.max(Math.abs(px-o.x)-o.hx,0),Math.max(Math.abs(py-o.y)-o.hy,0));
}

/* 区块布局：先挑一个「布局原型」作为主结构，再补 0~2 件散件，最后放 0~2 片黏滞地带。
   所有物件都收在区块内缩 inset 之内，相邻区块之间天然留出 ≥ 2×inset 的通道；
   结构之外的物件彼此至少隔 scatterGap（树丛为 groveGap），墙体豁口 ≥ doorGap，因此任何地方都走得通。 */
function layoutObstacles(ctx){
  const {random,x0,y0,S,facilities}=ctx, set=OBSTACLE_SCENES[ctx.scene]||OBSTACLE_SCENES.bedroom;
  const lo={x:x0+OBSTACLE.inset,y:y0+OBSTACLE.inset}, hi={x:x0+S-OBSTACLE.inset,y:y0+S-OBSTACLE.inset};
  const solids=[], patches=[], spawn={x:WORLD.width/2,y:WORLD.height/2};
  const byRole=role=>set.solid.filter(k=>OBSTACLE_KINDS[k].role===role);
  const walls=byRole('wall'), larges=byRole('large'), mids=byRole('mid'), smalls=byRole('small');
  const pick=list=>list[Math.floor(random()*list.length)];
  const between=(a,b)=>a+(b-a)*random();
  const fits=o=>{
    if(o.x-o.hx<lo.x||o.x+o.hx>hi.x||o.y-o.hy<lo.y||o.y+o.hy>hi.y)return false;
    if(rectDistToPoint(o,spawn.x,spawn.y)<OBSTACLE.spawnClear)return false;
    for(const f of facilities)if(rectDistToPoint(o,f.x,f.y)<OBSTACLE.facilityClear)return false;
    return true;
  };
  const spaced=(o,gap)=>solids.every(p=>rectGap(o,p)>=gap);
  const tryAdd=(o,gap)=>{ if(!fits(o)||!spaced(o,gap))return false; solids.push(o); return true; };
  const addGroup=units=>{
    if(!units.every(u=>fits(u)&&spaced(u,OBSTACLE.scatterGap)))return false;
    solids.push(...units); return true;
  };
  const anyKind=()=>{
    const roll=random(), list=roll<.15&&walls.length?walls:roll<.4&&larges.length?larges:roll<.7&&mids.length?mids:smalls.length?smalls:set.solid;
    return pick(list);
  };
  /* 首尾相接的一排：dir 'h' 横排 / 'v' 竖排（竖排的物件整体转 90°） */
  const run=(kind,x,y,dir,n)=>{
    const rot=dir==='v'?1:0, s=obstacleSize(kind,rot), out=[];
    for(let i=0;i<n;i++)out.push(makeSolid(kind,dir==='h'?x+i*2*s.hx:x,dir==='v'?y+i*2*s.hy:y,random(),rot));
    return out;
  };

  const layouts={
    scatter(){
      const n=3+Math.floor(random()*3);
      for(let i=0;i<n;i++)for(let t=0;t<30;t++){
        const kind=anyKind(), rot=OBSTACLE_KINDS[kind].shape==='rect'&&random()<.5?1:0, s=obstacleSize(kind,rot);
        if(tryAdd(makeSolid(kind,between(lo.x+s.hx,hi.x-s.hx),between(lo.y+s.hy,hi.y-s.hy),random(),rot),OBSTACLE.scatterGap))break;
      }
      return solids.length>0;
    },
    /* 一道带豁口的墙：把空地分成两半，既能躲在墙后，也能从豁口穿过 */
    wall(){
      const kind=pick(walls.length?walls:mids), horiz=random()<.5, s=obstacleSize(kind,horiz?0:1);
      const unit=horiz?2*s.hx:2*s.hy, span=horiz?hi.x-lo.x:hi.y-lo.y;
      for(let t=0;t<10;t++){
        const door=random()<.75;
        let n=Math.max(3,Math.round(between(300,560)/unit));
        while(n*unit+(door?OBSTACLE.doorGap:0)>span&&n>2)n--;
        const a=door?Math.max(1,Math.min(n-1,Math.round(n*between(.3,.7)))):n, b=n-a;
        const total=n*unit+(door?OBSTACLE.doorGap:0);
        const ox=horiz?between(lo.x+s.hx,hi.x-total+s.hx):between(lo.x+s.hx,hi.x-s.hx);
        const oy=horiz?between(lo.y+s.hy,hi.y-s.hy):between(lo.y+s.hy,hi.y-total+s.hy);
        const units=run(kind,ox,oy,horiz?'h':'v',a);
        if(b>0)units.push(...run(kind,horiz?ox+a*unit+OBSTACLE.doorGap:ox,horiz?oy:oy+a*unit+OBSTACLE.doorGap,horiz?'h':'v',b));
        if(addGroup(units))return true;
      }
      return false;
    },
    /* 三面围起来的「院子」：一道横 / 竖的后墙加两条侧翼，只有一个朝外的口子；可以躲进去，也能当瓶颈引导蚊群 */
    court(){
      const kind=pick(walls.length?walls:mids), h=obstacleSize(kind,0), v=obstacleSize(kind,1);
      const open=pick(['down','up','left','right']), horizBack=open==='down'||open==='up', nA=2+Math.floor(random()*2);
      const nB=horizBack?Math.max(2,Math.ceil((OBSTACLE.doorGap+4*v.hx)/(2*h.hx))):Math.max(3,Math.ceil((OBSTACLE.doorGap+4*h.hy)/(2*v.hy)));
      const W=horizBack?nB*2*h.hx:2*v.hx+nA*2*h.hx, H=horizBack?2*h.hy+nA*2*v.hy:nB*2*v.hy;
      for(let t=0;t<10;t++){
        const ox=between(lo.x,Math.max(lo.x,hi.x-W)), oy=between(lo.y,Math.max(lo.y,hi.y-H)), units=[];
        if(horizBack){
          const wy=open==='down'?oy+h.hy:oy+H-h.hy;
          for(let i=0;i<nB;i++)units.push(makeSolid(kind,ox+h.hx+i*2*h.hx,wy,random(),0));
          for(const ax of [ox+v.hx,ox+W-v.hx])for(let j=0;j<nA;j++)
            units.push(makeSolid(kind,ax,open==='down'?oy+2*h.hy+v.hy+j*2*v.hy:oy+H-2*h.hy-v.hy-j*2*v.hy,random(),1));
        }else{
          const wx=open==='right'?ox+v.hx:ox+W-v.hx;
          for(let i=0;i<nB;i++)units.push(makeSolid(kind,wx,oy+v.hy+i*2*v.hy,random(),1));
          for(const ay of [oy+h.hy,oy+H-h.hy])for(let k=0;k<nA;k++)
            units.push(makeSolid(kind,open==='right'?ox+2*v.hx+h.hx+k*2*h.hx:ox+W-2*v.hx-h.hx-k*2*h.hx,ay,random(),0));
        }
        if(addGroup(units))return true;
      }
      return false;
    },
    /* 一小片紧凑的树丛 / 杂物堆：缝隙只容主角侧身挤过，蚊群却容易被卡在外面 */
    grove(){
      const pool=smalls.concat(mids.length?[mids[0]]:[]), R=170;
      const cx=between(lo.x+R+40,hi.x-R-40), cy=between(lo.y+R+40,hi.y-R-40), n=6+Math.floor(random()*4);
      let placed=0;
      if(larges.length&&random()<.4&&tryAdd(makeSolid(pick(larges),cx,cy,random()),OBSTACLE.groveGap))placed++;
      for(let t=0;t<90&&placed<n;t++){
        const a=random()*TAU, d=Math.sqrt(random())*R;
        if(tryAdd(makeSolid(pick(pool),cx+Math.cos(a)*d,cy+Math.sin(a)*d*OBSTACLE.depthK*1.3,random()),OBSTACLE.groveGap))placed++;
      }
      return placed>=4;
    },
    /* 规则排布的柱阵：绕柱兜圈子就能甩开追击 */
    pillars(){
      const pool=mids.concat(smalls), kind=pick(pool), s=obstacleSize(kind);
      const sx=2*s.hx+between(130,190), sy=2*s.hy+between(130,190);
      const cols=Math.min(Math.floor((hi.x-lo.x-2*s.hx)/sx)+1,2+Math.floor(random()*2));
      const rows=Math.min(Math.floor((hi.y-lo.y-2*s.hy)/sy)+1,2+Math.floor(random()*2));
      for(let t=0;t<10;t++){
        const ox=between(lo.x+s.hx,hi.x-s.hx-(cols-1)*sx), oy=between(lo.y+s.hy,hi.y-s.hy-(rows-1)*sy), units=[];
        for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)units.push(makeSolid(kind,ox+c*sx+between(-10,10),oy+r*sy+between(-10,10),random()));
        if(addGroup(units))return true;
      }
      return false;
    },
    open(){ return true; },
  };

  let roll=random()*Object.values(OBSTACLE.layouts).reduce((a,b)=>a+b,0), name='scatter';
  for(const [id,w] of Object.entries(OBSTACLE.layouts)){ if(roll<w){ name=id; break; } roll-=w; }
  if(!layouts[name]())layouts.scatter();
  if(name!=='open'){
    const extra=Math.floor(random()*3);
    for(let i=0;i<extra;i++)for(let t=0;t<20;t++){
      const kind=pick(smalls.length?smalls:set.solid), s=obstacleSize(kind);
      if(tryAdd(makeSolid(kind,between(lo.x+s.hx,hi.x-s.hx),between(lo.y+s.hy,hi.y-s.hy),random()),OBSTACLE.scatterGap))break;
    }
  }

  const sticky=STICKY_KINDS[set.sticky];
  const count=(random()<OBSTACLE.patchChance[0]?1:0)+(random()<OBSTACLE.patchChance[1]?1:0);
  for(let i=0;i<count;i++)for(let t=0;t<20;t++){
    const rx=between(sticky.rx[0],sticky.rx[1]), ry=rx*OBSTACLE.depthK*OBSTACLE.stickyAspect;
    const p={kind:set.sticky,x:between(lo.x+rx,hi.x-rx),y:between(lo.y+ry,hi.y-ry),rx,ry,hx:rx,hy:ry,v:random()};
    if(Math.hypot(p.x-spawn.x,p.y-spawn.y)<OBSTACLE.spawnClear+rx)continue;
    if(facilities.some(f=>Math.hypot(f.x-p.x,f.y-p.y)<rx+OBSTACLE.facilityClear))continue;
    if(solids.some(o=>rectGap(p,o)<20)||patches.some(o=>rectGap(p,o)<20))continue;
    patches.push(p); break;
  }
  return {solids,patches};
}

/* ---------- 碰撞 ---------- */
function solidsNear(x,y){
  const s=FACILITY.chunk, c=worldChunk(Math.floor(x/s),Math.floor(y/s));
  return c?c.solids:OBS_EMPTY;
}
/* 把圆 p（半径 r）推出所有实心障碍，返回是否发生了推挤；沿墙滑动靠的就是「只去掉法线方向的穿透」 */
function pushOutOfSolids(p,r){
  obsNx=0; obsNy=0;
  if(!obstaclesOn())return false;
  const list=solidsNear(p.x,p.y); let hit=false;
  for(const o of list){
    let nx,ny,push;
    if(o.shape==='circle'){
      const dx=p.x-o.x, dy=p.y-o.y, m=o.r+r, d2=dx*dx+dy*dy;
      if(d2>=m*m)continue;
      const d=Math.sqrt(d2)||.001; nx=dx/d; ny=dy/d; if(d2<1e-6){ nx=1; ny=0; } push=m-d;
    }else{
      const cx=clamp(p.x,o.x-o.hx,o.x+o.hx), cy=clamp(p.y,o.y-o.hy,o.y+o.hy), dx=p.x-cx, dy=p.y-cy, d2=dx*dx+dy*dy;
      if(d2>=r*r)continue;
      if(d2>1e-6){ const d=Math.sqrt(d2); nx=dx/d; ny=dy/d; push=r-d; }
      else{
        const px=o.hx-Math.abs(p.x-o.x), py=o.hy-Math.abs(p.y-o.y);
        if(px<py){ nx=p.x<o.x?-1:1; ny=0; push=px+r; } else{ nx=0; ny=p.y<o.y?-1:1; push=py+r; }
      }
    }
    p.x+=nx*push; p.y+=ny*push; obsNx+=nx; obsNy+=ny; hit=true;
  }
  return hit;
}
function pointInSolid(x,y,pad=0){
  if(!obstaclesOn())return false;
  for(const o of solidsNear(x,y)){
    if(o.shape==='circle'){ if(Math.hypot(x-o.x,y-o.y)<o.r+pad)return true; }
    else if(Math.abs(x-o.x)<o.hx+pad&&Math.abs(y-o.y)<o.hy+pad)return true;
  }
  return false;
}
/* 蚊子的避障：被推开时沿障碍边缘朝目标方向绕行；一直被卡住就振翅飞越一小段，避免出现永久卡死 */
function obstacleEnemy(e,dt,sp,goal){
  if(e.ghostT>0){ e.ghostT-=dt; return; }
  if(e.detourT>0)e.detourT-=dt;
  const r=e.r*OBSTACLE.enemyHit;
  if(!pushOutOfSolids(e,r)){ if(e.blockT>0)e.blockT=Math.max(0,e.blockT-dt*2); return; }
  if(e.dive)e.dive=null;
  e.blockT=(e.blockT||0)+dt;
  if(e.blockT>OBSTACLE.ghostAfter){ e.blockT=0; e.ghostT=OBSTACLE.ghostTime; return; }
  const nl=Math.hypot(obsNx,obsNy)||1, tx=-obsNy/nl, ty=obsNx/nl, gx=goal.x-e.x, gy=goal.y-e.y;
  if(!(e.detourT>0)){
    const along=tx*gx+ty*gy;
    e.detour=Math.abs(along)<=.25*Math.hypot(gx,gy)?(e.detour||(e.seed>500?1:-1)):Math.sign(along);
    e.detourT=.7;
  }
  e.x+=tx*e.detour*sp*.8*dt; e.y+=ty*e.detour*sp*.8*dt;
  pushOutOfSolids(e,r);
}
/* 黏滞地带内蚊子的速度倍率 */
function stickyMul(e){
  if(!obstaclesOn()||e.sweep)return 1;
  const s=FACILITY.chunk, c=worldChunk(Math.floor(e.x/s),Math.floor(e.y/s));
  if(c)for(const p of c.patches){ const dx=(e.x-p.x)/p.rx, dy=(e.y-p.y)/p.ry; if(dx*dx+dy*dy<1)return OBSTACLE.stickySlow; }
  return 1;
}
