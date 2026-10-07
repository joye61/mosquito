'use strict';
/* 大地图：按 800px 区块确定性生成灭蚊灯 / 风扇机关、场景障碍物（obstacles.js）与场景装饰（装饰是贴地的小物件，不挡人不挡蚊） */
const SCENE_DECOR = {
  bedroom:['rug','slipper'], living:['rug','slipper'], yard:['flower','puddle'],
  wetland:['reed','lily','pond'], forest:['mushroom','flower'], city:['grate','puddle','skylight'],
  sewer:['grate','slime'], storm:['swirl','crack','puddle'],
};
function layoutRandom(seed){
  let state=seed>>>0;
  return ()=>{ state=(Math.imul(state,1664525)+1013904223)>>>0; return state/4294967296; };
}
function freshLayoutSeed(){ return Math.floor(Math.random()*4294967296)>>>0; }
function resetWorld(){
  mapWorld.chunks.clear(); mapWorld.active=[]; mapWorld.facilities=[]; mapWorld.decor=[]; mapWorld.solids=[]; mapWorld.patches=[]; mapWorld.key='';
  if(game.state!=='menu')syncWorld();
}
function worldChunk(cx,cy){
  const key=cx+':'+cy;
  if(mapWorld.chunks.has(key))return mapWorld.chunks.get(key);
  const n=WORLD.width/FACILITY.chunk;
  if(cx<0||cy<0||cx>=n||cy>=WORLD.height/FACILITY.chunk)return null;
  const random=layoutRandom(game.seed^Math.imul(cx+1,73856093)^Math.imul(cy+1,19349663));
  const x0=cx*FACILITY.chunk,y0=cy*FACILITY.chunk,S0=FACILITY.chunk;
  const home=cx===7&&cy===7;
  const object=(id,kind,x,y)=>({id:key+':'+id,kind,x,y});
  const facilities=[];
  if(home){
    facilities.push({...object('lamp','lamp',x0+S0/2-210,y0+S0/2-90),r:24,control:44,state:'ready',remaining:0,progress:0,armed:true,tick:0});
    facilities.push({...object('fan','fan',x0+S0/2+230,y0+S0/2+60),r:25,control:44,state:'ready',remaining:0,progress:0,armed:true,angle:Math.PI*.5*Math.floor(random()*4),tick:0});
  }else{
    if(random()<FACILITY.lampChance)facilities.push({...object('lamp','lamp',x0+120+random()*(S0-240),y0+120+random()*(S0-240)),r:24,control:44,state:'ready',remaining:0,progress:0,armed:true,tick:0});
    if(random()<FACILITY.fanChance)facilities.push({...object('fan','fan',x0+120+random()*(S0-240),y0+120+random()*(S0-240)),r:25,control:44,state:'ready',remaining:0,progress:0,armed:true,angle:Math.PI*.5*Math.floor(random()*4),tick:0});
  }
  const scene=stageSpec().scene;
  const {solids,patches}=layoutObstacles({random:layoutRandom(game.seed^Math.imul(cx+1,2654435761)^Math.imul(cy+1,40503)^0x5bd1e995),x0,y0,S:S0,facilities,scene});
  const kinds=SCENE_DECOR[scene]||SCENE_DECOR.bedroom, decor=[];
  const count=5+Math.floor(random()*4);
  for(let i=0;i<count;i++){
    const x=x0+30+random()*(S0-60),y=y0+30+random()*(S0-60);
    if(home&&Math.hypot(x-(x0+S0/2),y-(y0+S0/2))<120)continue;
    const d={kind:kinds[Math.floor(random()*kinds.length)],x,y,s:.7+random()*.8,rot:random()*Math.PI*2,v:random()};
    if(solids.some(o=>Math.abs(x-o.x)<o.hx+30&&Math.abs(y-o.y)<o.hy+30))continue;
    decor.push(d);
  }
  const chunk={key,cx,cy,facilities,decor,solids,patches};
  mapWorld.chunks.set(key,chunk);
  return chunk;
}
function chunksInRect(left,top,right,bottom){
  const result=[],s=FACILITY.chunk,n=WORLD.width/s-1;
  for(let cy=Math.max(0,Math.floor(top/s));cy<=Math.min(n,Math.floor(bottom/s));cy++)
    for(let cx=Math.max(0,Math.floor(left/s));cx<=Math.min(n,Math.floor(right/s));cx++){
      const chunk=worldChunk(cx,cy); if(chunk)result.push(chunk);
    }
  return result;
}
function syncWorld(){
  const b=viewportBounds(FACILITY.activeMargin),s=FACILITY.chunk;
  const key=[Math.floor(b.left/s),Math.floor(b.top/s),Math.floor(b.right/s),Math.floor(b.bottom/s)].join(',');
  if(key===mapWorld.key)return;
  mapWorld.key=key;
  mapWorld.active=chunksInRect(b.left,b.top,b.right,b.bottom);
  mapWorld.facilities=mapWorld.active.flatMap(c=>c.facilities);
  mapWorld.decor=mapWorld.active.flatMap(c=>c.decor);
  mapWorld.solids=mapWorld.active.flatMap(c=>c.solids);
  mapWorld.patches=mapWorld.active.flatMap(c=>c.patches);
}
/* 主角位移：切成 ≤ 8px 的小步，每步都被实心障碍推开，冲刺也不会穿墙 */
function movePlayer(dx,dy){
  const n=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))/8)), sx=dx/n, sy=dy/n;
  for(let i=0;i<n;i++){
    player.x=clamp(player.x+sx,player.r,WORLD.width-player.r);
    player.y=clamp(player.y+sy,player.r,WORLD.height-player.r);
    pushOutOfSolids(player,player.r);
  }
  clampToArena(player,player.r);
}
