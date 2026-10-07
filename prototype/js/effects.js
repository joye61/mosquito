'use strict';
/* 特效只维护世界坐标数据，绘制和资源池由 PixiJS 管理。 */
const FX = { t:0, q:1, flash:0, flashRgb:'255,255,255', hurt:0, zoom:0, slowT:0, slowS:1, budget:0,
  decals:[], cracks:[], queue:[], flies:[], stage:0, raw:0, rumble:0, walk:0, moving:false, lpx:0, lpy:0, footT:0, qAcc:0, qN:0, qT:0, arenaT:0, stageT:0,
  xpFlash:0, xpFlashCombo:0, xpFlashColor:'#4fd1ff', xpToast:null, xpToastT:0, healToast:null, healToastT:0,
  hitFrame:-1, hitFrameUsed:0, critWindow:-1, critCount:0 };
const CAMERA = { maxShake:7, duration:.24, interval:.8, life:0, cooldown:0,
  enabled:!window.matchMedia('(prefers-reduced-motion: reduce)').matches };
try{
  const saved=localStorage.getItem('mz_camera_motion');
  if(saved==='on'||saved==='off') CAMERA.enabled=saved==='on';
}catch(error){ console.warn('Camera preferences could not be restored.',error); }
const shakeToggle=document.getElementById('shakeToggle');
function refreshShakeToggle(){
  shakeToggle.textContent=CAMERA.enabled?'震屏：适中':'震屏：关闭';
  shakeToggle.setAttribute('aria-pressed',String(CAMERA.enabled));
}
shakeToggle.addEventListener('click',()=>{
  CAMERA.enabled=!CAMERA.enabled; game.shake=0; CAMERA.life=0; FX.zoom=0;
  refreshShakeToggle();
  try{ localStorage.setItem('mz_camera_motion',CAMERA.enabled?'on':'off'); }
  catch(error){ console.warn('Camera preferences could not be saved.',error); }
});
refreshShakeToggle();

function fxCap(){ return Math.floor((1500+(game.wultCast?900:0))*FX.q); }
function addP(p){
  if(particles.length>=fxCap()) return;
  if(p.max===undefined) p.max=p.life;
  if(p.kind==='cube'){
    if(p.size===undefined) p.size=Math.max(4,(p.r||2)*2);
    if(p.r===undefined) p.r=p.size*.5;
    if(p.r1===undefined) p.r1=p.r;
    if(p.z===undefined) p.z=0;
    if(p.vz===undefined) p.vz=0;
    if(p.rot===undefined) p.rot=0;
    if(p.vr===undefined) p.vr=0;
    if(p.bounce===undefined) p.bounce=.32;
    if(p.friction===undefined) p.friction=.6;
    if(p.bounces===undefined) p.bounces=1;
  }else if(p.kind==='cross'){
    if(p.size===undefined) p.size=Math.max(8,(p.r||4)*2.8);
    if(p.r===undefined) p.r=p.size*.6;
    if(p.r1===undefined) p.r1=p.r;
    if(p.grow===undefined) p.grow=.72;
  }else if(p.kind==='stepRing'){
    if(p.r===undefined) p.r=8;
    if(p.r1===undefined) p.r1=p.r;
    if(p.cell===undefined) p.cell=6;
    if(p.mat===undefined) p.mat='bone';
  }
  particles.push(p);
}
function fxLater(delay,fn){ FX.queue.push({t:delay,fn}); }
function spawnParticle(x,y,color,n,speed){
  const allow=Math.min(Math.ceil(n*FX.q),Math.max(0,fxCap()-particles.length));
  for(let i=0;i<allow;i++){
    const hot=Math.random()<.26, mat=hot?'spark':(Math.random()<.34?'glass':'stone');
    fxAddCubeParticle(x+rnd(-4,4),y+rnd(-4,4),hot?'#ffffff':color,rnd(4.2,7.4),{
      vx:rnd(-speed,speed),
      vy:rnd(-speed,speed),
      life:rnd(.26,.62),
      z:rnd(0,10),
      vz:rnd(50,190),
      grav:820,
      rot:rnd(0,TAU),
      vr:rnd(-12,12),
      drag:2.5,
      mat,
      bounce:0,
      bounces:0,
      hot
    });
  }
}
function fxHexNum(c){
  if(typeof c==='number') return c>>>0;
  let s=String(c||'#ffffff').trim();
  if(s[0]==='#') s=s.slice(1);
  if(s.length===3) s=s[0]+s[0]+s[1]+s[1]+s[2]+s[2];
  const n=parseInt(s.slice(0,6),16);
  return Number.isFinite(n)?n:0xffffff;
}
function fxHexStr(c){ return '#'+fxHexNum(c).toString(16).padStart(6,'0'); }
function fxMixColor(a,b,t){
  const aa=fxHexNum(a), bb=fxHexNum(b), q=Math.max(0,Math.min(1,t));
  const ar=aa>>16&255, ag=aa>>8&255, ab=aa&255, br=bb>>16&255, bg=bb>>8&255, bb2=bb&255;
  return '#'+(((Math.round(ar+(br-ar)*q)<<16)|(Math.round(ag+(bg-ag)*q)<<8)|Math.round(ab+(bb2-ab)*q))>>>0).toString(16).padStart(6,'0');
}
function fxEnemyBodyColor(e){
  return e&&e.king?e.king.body:(ENEMY_TYPES[e.type]&&ENEMY_TYPES[e.type].body)||'#ffffff';
}
function fxImpactColor(source,crit,ratio){
  if(source&&source.color) return source.color;
  const kind=(source&&(source.kind||source.type)||'').toLowerCase();
  if(kind.indexOf('poison')>=0||kind.indexOf('toxin')>=0) return '#9cff57';
  if(kind.indexOf('ice')>=0||kind.indexOf('frost')>=0||kind.indexOf('nova')>=0||kind.indexOf('blizzard')>=0) return '#bfeaff';
  if(kind.indexOf('fire')>=0||kind.indexOf('flame')>=0||kind.indexOf('burn')>=0||kind.indexOf('explosion')>=0) return '#ff9a40';
  if(kind.indexOf('thunder')>=0||kind.indexOf('light')>=0||kind.indexOf('zap')>=0||kind.indexOf('beam')>=0||kind.indexOf('cross')>=0) return '#9fd8ff';
  if(kind.indexOf('web')>=0) return '#f3f6ff';
  if(kind.indexOf('gust')>=0||kind.indexOf('sonic')>=0) return '#cfefff';
  if(crit) return '#ffd54f';
  return ratio>.22?'#ff8a30':'#ffffff';
}
function fxResetHitFrameBudget(){
  if(FX.hitFrame!==FX.t){ FX.hitFrame=FX.t; FX.hitFrameUsed=0; }
}
function fxTakeHitBudget(want){
  fxResetHitFrameBudget();
  const left=Math.max(0,40-FX.hitFrameUsed);
  const capLeft=Math.max(0,fxCap()-particles.length);
  const allow=Math.max(0,Math.min(Math.floor(want),left,capLeft));
  FX.hitFrameUsed+=allow;
  return allow;
}
function fxAllowCritPause(){
  const sec=Math.floor((typeof game!=='undefined'&&game&&Number.isFinite(game.time)?game.time:FX.t)||0);
  if(FX.critWindow!==sec){ FX.critWindow=sec; FX.critCount=0; }
  if(FX.critCount>=2) return false;
  FX.critCount++;
  return true;
}
function fxImpactPoint(x,y,r,a,depth=.36){
  return { x:x-Math.cos(a)*r*depth, y:y-Math.sin(a)*r*depth };
}
function fxAddCubeParticle(x,y,color,size,opts={}){
  addP({x,y,color,size,kind:'cube',life:opts.life===undefined?.8:opts.life,
    vx:opts.vx||0,vy:opts.vy||0,z:opts.z||0,vz:opts.vz||0,grav:opts.grav===undefined?0:opts.grav,
    rot:opts.rot===undefined?0:opts.rot,vr:opts.vr===undefined?0:opts.vr,drag:opts.drag,
    mat:opts.mat||'stone',bounce:opts.bounce,friction:opts.friction,bounces:opts.bounces,
    blend:opts.blend,hot:opts.hot});
}
function fxBurstCubes(x,y,dir,count,sizeMin,sizeMax,spread,speedMin,speedMax,color,opts={}){
  const n=fxTakeHitBudget(Math.ceil(count*FX.q));
  const palette=Array.isArray(color)?color:[color];
  for(let i=0;i<n;i++){
    const aa=(opts.radial?dir+i*TAU/Math.max(1,n):dir)+rnd(-spread,spread);
    const sp=rnd(speedMin,speedMax)*(opts.speedMul||1);
    fxAddCubeParticle(x+rnd(-(opts.scatter||0),(opts.scatter||0)),y+rnd(-(opts.scatter||0),(opts.scatter||0)),
      pick(palette),rnd(sizeMin,sizeMax),{
        vx:Math.cos(aa)*sp,
        vy:Math.sin(aa)*sp-rnd(0,opts.lift===undefined?0:opts.lift),
        life:rnd(opts.lifeMin===undefined?.55:opts.lifeMin,opts.lifeMax===undefined?.95:opts.lifeMax),
        z:opts.z||0,
        vz:rnd(opts.vzMin===undefined?110:opts.vzMin,opts.vzMax===undefined?240:opts.vzMax),
        grav:opts.grav===undefined?860:opts.grav,
        rot:rnd(0,TAU),
        vr:rnd(-(opts.spin||10),opts.spin||10),
        drag:opts.drag,
        mat:opts.mat||'stone',
        bounce:opts.bounce,
        friction:opts.friction,
        bounces:opts.bounces,
        blend:opts.blend,
        hot:opts.hot
      });
  }
  return n;
}
function fxSpawnCross(x,y,color,size,life=.1,crit=false){
  if(fxTakeHitBudget(1)!==1) return false;
  addP({x,y,color,size,life,max:life,kind:'cross',grow:crit?.95:.7,alpha:crit?1:.92,hot:crit});
  return true;
}
function fxSpawnStepRing(x,y,color,r0,r1,life,cell=6,mat='bone'){
  if(fxTakeHitBudget(1)!==1) return false;
  addP({x,y,color,life,max:life,kind:'stepRing',r:r0,r1,cell,mat});
  return true;
}
function fxImpactProfile(source,crit=false){
  const kind=String(source&&(source.kind||source.type)||'').toLowerCase();
  if(kind.indexOf('poison')>=0||kind.indexOf('toxin')>=0){
    return { mat:'slime', palette:['#9cff57','#d7ff84','#62b432'], dust:['#b4ff77','#7fd43f'], smoke:'#75c93d', hot:false, bubble:true };
  }
  if(kind.indexOf('ice')>=0||kind.indexOf('frost')>=0||kind.indexOf('nova')>=0||kind.indexOf('blizzard')>=0){
    return { mat:'glass', palette:['#bfeaff','#e9fbff','#72d1ff'], dust:['#dff7ff','#90e1ff'], smoke:'#d7f6ff', hot:false };
  }
  if(kind.indexOf('fire')>=0||kind.indexOf('flame')>=0||kind.indexOf('burn')>=0||kind.indexOf('explosion')>=0){
    return { mat:'fire', palette:['#ff9a40','#ffd36a','#ff5a2f'], dust:['#ffd36a','#ff8f54'], smoke:'#8a5636', hot:true };
  }
  if(kind.indexOf('thunder')>=0||kind.indexOf('light')>=0||kind.indexOf('zap')>=0||kind.indexOf('beam')>=0||kind.indexOf('cross')>=0){
    return { mat:'spark', palette:['#9fd8ff','#ffffff','#64b7ff'], dust:['#e6f5ff','#9fd8ff'], smoke:'#9fd8ff', hot:true };
  }
  if(kind.indexOf('web')>=0){
    return { mat:'glass', palette:['#f3f6ff','#ffffff','#d6def8'], dust:['#f8fbff','#d8e1ff'], smoke:'#dce5ff', hot:false };
  }
  if(kind.indexOf('gust')>=0||kind.indexOf('sonic')>=0){
    return { mat:'glass', palette:['#cfefff','#ffffff','#9ad9f2'], dust:['#f3fbff','#cfefff'], smoke:'#dfefff', hot:false };
  }
  return {
    mat:crit?'metal':'stone',
    palette:crit?['#ffd54f','#fff1a8','#ffffff']:['#ffffff','#e4eef8','#c9d3dd'],
    dust:crit?['#ffe08a','#fff1c4']:['#f6f8ff','#dbe6f2'],
    smoke:crit?'#ffe8b0':'#d7dce2',
    hot:crit
  };
}
function fxSpawnDustBurst(x,y,count,palette,opts={}){
  const colors=Array.isArray(palette)?palette:[palette];
  const n=Math.min(Math.ceil(count*FX.q),Math.max(0,fxCap()-particles.length));
  for(let i=0;i<n;i++){
    const a=(opts.dir===undefined?rnd(0,TAU):opts.dir+rnd(-(opts.spread===undefined?1.2:opts.spread),opts.spread===undefined?1.2:opts.spread));
    const sp=rnd(opts.speedMin===undefined?28:opts.speedMin,opts.speedMax===undefined?120:opts.speedMax);
    fxAddCubeParticle(x+rnd(-(opts.scatter||0),opts.scatter||0),y+rnd(-(opts.scatter||0),opts.scatter||0),pick(colors),rnd(opts.sizeMin===undefined?4.2:opts.sizeMin,opts.sizeMax===undefined?10.5:opts.sizeMax),{
      vx:Math.cos(a)*sp,
      vy:Math.sin(a)*sp-rnd(0,opts.lift===undefined?24:opts.lift),
      life:rnd(opts.lifeMin===undefined?.28:opts.lifeMin,opts.lifeMax===undefined?.7:opts.lifeMax),
      z:rnd(0,opts.zMax===undefined?6:opts.zMax),
      vz:rnd(opts.vzMin===undefined?20:opts.vzMin,opts.vzMax===undefined?120:opts.vzMax),
      grav:opts.grav===undefined?720:opts.grav,
      rot:rnd(0,TAU),
      vr:rnd(-(opts.spin||8),opts.spin||8),
      drag:opts.drag===undefined?2.2:opts.drag,
      mat:opts.mat||'wool',
      bounce:opts.bounce===undefined?0:opts.bounce,
      friction:opts.friction===undefined?.58:opts.friction,
      bounces:opts.bounces===undefined?0:opts.bounces,
      blend:opts.blend,
      hot:!!opts.hot
    });
  }
}
function fxSpawnViewportPulse(color,opts={}){
  if(typeof view==='undefined'||typeof W==='undefined'||typeof H==='undefined') return;
  const n=Math.min(Math.ceil((opts.count===undefined?18:opts.count)*FX.q),Math.max(0,fxCap()-particles.length));
  const margin=opts.margin===undefined?22:opts.margin;
  for(let i=0;i<n;i++){
    const edge=i%4;
    let x=view.x+rnd(0,W), y=view.y+rnd(0,H), dx=0, dy=0;
    if(edge===0){ y=view.y+margin; dx=rnd(-.45,.45); dy=1; }
    else if(edge===1){ x=view.x+W-margin; dx=-1; dy=rnd(-.45,.45); }
    else if(edge===2){ y=view.y+H-margin; dx=rnd(-.45,.45); dy=-1; }
    else { x=view.x+margin; dx=1; dy=rnd(-.45,.45); }
    const sp=rnd(opts.speedMin===undefined?120:opts.speedMin,opts.speedMax===undefined?280:opts.speedMax);
    fxAddCubeParticle(x,y,color,rnd(opts.sizeMin===undefined?6.4:opts.sizeMin,opts.sizeMax===undefined?12.4:opts.sizeMax),{
      vx:dx*sp+rnd(-(opts.drift||42),opts.drift||42),
      vy:dy*sp+rnd(-(opts.drift||42),opts.drift||42),
      life:rnd(opts.lifeMin===undefined?.28:opts.lifeMin,opts.lifeMax===undefined?.58:opts.lifeMax),
      z:rnd(0,12),
      vz:rnd(opts.vzMin===undefined?40:opts.vzMin,opts.vzMax===undefined?150:opts.vzMax),
      grav:opts.grav===undefined?860:opts.grav,
      rot:rnd(0,TAU),
      vr:rnd(-(opts.spin||10),opts.spin||10),
      drag:opts.drag===undefined?2:opts.drag,
      mat:opts.mat||'spark',
      bounce:0,
      bounces:0,
      blend:opts.blend,
      hot:!!opts.hot
    });
  }
}
function fxEnemyVoxelBurst(e,opts={}){
  if(typeof enemyVoxBuild!=='function') return 0;
  let boxes=null;
  try{ boxes=enemyVoxBuild(e.type,(Math.floor((e.wingPhase||0)/Math.PI)&1)); }
  catch(error){ void error; boxes=null; }
  if(!boxes||!boxes.length) return 0;
  const chunks=[];
  for(const b of boxes){
    const vol=Math.max(1,b[3]*b[4]*b[5]);
    const alpha=b[8]===undefined?1:b[8];
    if(alpha<.16) continue;
    const copies=vol>=24?2:1;
    for(let i=0;i<copies;i++) chunks.push({
      ox:(b[0]+b[3]*.5)*1.15+rnd(-.45,.45),
      oy:(b[1]+b[4]*.5)*.95-b[2]*.12+rnd(-.35,.35),
      color:b[6],
      mat:b[7]||'stone',
      size:Math.max(4.2,Math.min((opts.sizeMax||13),Math.cbrt(vol)*(opts.sizeMul||2.9)+(alpha<.6?-1:.35))),
      alpha
    });
  }
  if(typeof enemyVoxWingStyles==='object'){
    const wing=enemyVoxWingStyles[e.type]||enemyVoxWingStyles.default;
    if(wing) for(const sx of [-1,1]) chunks.push({
      ox:sx*6.4, oy:-1.2, color:wing.tint||'#dfeaf2', mat:'glass', size:Math.max(4.6,Math.min((opts.sizeMax||13)-1,4.8+e.r*.18)), alpha:wing.alpha||.42
    });
  }
  chunks.sort((a,b)=>b.size-a.size);
  const want=Math.min(chunks.length,Math.max(5,Math.round((opts.count===undefined?(e.elite?16:11):opts.count)*FX.q)));
  const allow=fxTakeHitBudget(want);
  for(let i=0;i<allow;i++){
    const idx=Math.min(chunks.length-1,Math.floor(i*chunks.length/Math.max(1,allow)+rnd(0,.8)));
    const c=chunks[idx], a=Math.atan2(c.oy,c.ox)+rnd(-(opts.spread||.62),opts.spread||.62);
    const sp=rnd(opts.speedMin===undefined?110:opts.speedMin,opts.speedMax===undefined?280:opts.speedMax)*(1+c.size*.032);
    fxAddCubeParticle(e.x+c.ox*(opts.scatterMul===undefined?1.8:opts.scatterMul),e.y+c.oy*(opts.scatterMul===undefined?1.4:opts.scatterMul),c.color,c.size,{
      vx:Math.cos(a)*sp,
      vy:Math.sin(a)*sp-rnd(0,opts.lift===undefined?18:opts.lift),
      life:rnd(opts.lifeMin===undefined?.72:opts.lifeMin,opts.lifeMax===undefined?1.22:opts.lifeMax),
      z:rnd(0,8),
      vz:rnd(opts.vzMin===undefined?140:opts.vzMin,opts.vzMax===undefined?320:opts.vzMax),
      grav:opts.grav===undefined?940:opts.grav,
      rot:rnd(0,TAU),
      vr:rnd(-(opts.spin||18),opts.spin||18),
      drag:opts.drag,
      mat:c.mat,
      bounce:opts.bounce===undefined?.34:opts.bounce,
      friction:opts.friction===undefined?.64:opts.friction,
      bounces:opts.bounces===undefined?1:opts.bounces,
      blend:opts.blend,
      hot:!!opts.hot,
      landDecal:c.alpha>.45,
      landDecalColor:c.color,
      landDecalAlpha:Math.min(.28,.08+c.size*.015),
      landDecalScale:Math.max(4.5,c.size*.45)
    });
  }
  return allow;
}
function addDecal(x,y,r,color,alpha,kind){
  const cap=Math.max(120,Math.round(180+FX.q*160));
  if(FX.decals.length>=cap) FX.decals.splice(0,Math.max(1,Math.ceil(cap*.08)));
  FX.decals.push({x,y,r,color,alpha,kind,life:30});
}
function decalSplat(x,y,r,color,alpha){ addDecal(x,y,r,color,alpha,'blood'); }
function decalScorch(x,y,r){ addDecal(x,y,r,'#050304',.5,'scorch'); }
function decalCrater(x,y,r){ addDecal(x,y,r*1.5,'#20130d',.7,'crater'); }
/* 地裂：从中心向外的锯齿裂缝，用于蚊王登场、跃击、踩地 */
function addCracks(x,y,len,n,life=14){
  const cap=Math.max(16,Math.round(22+FX.q*22));
  if(FX.cracks.length>cap) FX.cracks.splice(0,Math.max(1,n));
  for(let i=0;i<n;i++){ const a=i*TAU/n+rnd(-.2,.2), pts=[{x,y}]; let cx=x,cy=y,ca=a;
    for(let k=0;k<6;k++){ ca+=rnd(-.5,.5); cx+=Math.cos(ca)*len/6; cy+=Math.sin(ca)*len/6; pts.push({x:cx,y:cy}); }
    FX.cracks.push({pts,life,max:life}); }
}
function bloodBurst(x,y,size=1,color){
  size*=fxScale();
  const tone=color||pick(['#c62828','#e53935','#b71c1c','#8e0000']);
  for(let i=0;i<Math.ceil((12*size+4)*FX.q)&&blood.length<500*FX.q;i++){
    const a=rnd(0,TAU), sp=rnd(60,280*size);
    blood.push({x,y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp-rnd(30,130),life:rnd(.35,.85),max:.85,
      r:rnd(1.5,3.8)*Math.min(size,1.7),color:Math.random()<.35?fxMixColor(tone,'#4b0000',.35):tone,grav:650});
  }
  fxBurstCubes(x,y,0,3+size*5,4.5,7.6,Math.PI,60,170,[tone,fxMixColor(tone,'#4b0000',.42)],{
    radial:true,scatter:2+size*2,lifeMin:.45,lifeMax:.88,vzMin:60,vzMax:180,grav:860,lift:8,
    mat:'slime',bounce:.18,friction:.62,bounces:0,spin:10
  });
  decalSplat(x,y,7*size,tone,.55);
}
function sprayBlood(e){
  if(blood.length>=500*FX.q) return;
  const a=(e.hitAng===undefined?Math.atan2(e.y-player.y,e.x-player.x):e.hitAng)+rnd(-.18,.18), tone=ichorColor(e), sp=rnd(80,180);
  blood.push({x:e.x,y:e.y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp-rnd(0,80),life:rnd(.24,.5),max:.5,
    r:rnd(1.2,2.6),color:Math.random()<.3?fxMixColor(tone,'#ff6b6b',.28):tone,grav:540});
  fxBurstCubes(e.x,e.y,a,2+(e.r||10)*.12,4,6.6,.24,80,180,[tone,fxMixColor(tone,'#4b0000',.35)],{
    scatter:2.2,lifeMin:.32,lifeMax:.58,vzMin:30,vzMax:120,grav:900,lift:5,mat:'slime',bounce:0,friction:.58,bounces:0,spin:9
  });
}
function explosion(x,y,color,size=1){
  size*=fxScale();
  addP({x,y,vx:0,vy:0,life:.18,r:20*size,r1:3,color,kind:'flash'});
  fxSpawnCross(x,y,'#ffffff',18*size,.12,true);
  fxSpawnStepRing(x,y,fxMixColor(color,'#ffffff',.3),10*size,36*size,.2,Math.max(5,Math.round(5+size)),'spark');
  fxSpawnStepRing(x,y,color,7*size,28*size,.24,Math.max(5,Math.round(5+size*.8)),'fire');
  if(FX.budget<=0) return;
  FX.budget-=.5+size*1.5;
  if(rings.length<160) rings.push({x,y,r:3,vr:150*size,color,life:.34+size*.06,max:.34+size*.06,width:Math.max(1.5,3.2*size),decel:4});
  fxBurstCubes(x,y,0,8+size*10,4.6,8.8+size*1.4,Math.PI,120,330*Math.min(size,2.2)+55,[color,'#ffffff',fxMixColor(color,'#ffcf6e',.42)],{
    radial:true,scatter:4+size*5,lifeMin:.24,lifeMax:.56,vzMin:60,vzMax:210,grav:960,lift:10+size*8,
    mat:'spark',bounce:0,friction:.56,bounces:0,spin:14,hot:true
  });
  fxSpawnDustBurst(x,y,4+size*5,[fxMixColor(color,'#8a5636',.3),'#6c5a4f'],{
    scatter:6+size*4,sizeMin:5,sizeMax:11+size*2,speedMin:20,speedMax:120,lifeMin:.28,lifeMax:.72,
    vzMin:20,vzMax:120,grav:720,lift:18,mat:'wool',drag:2.3
  });
  if(size>=1.2){
    fxSpawnDustBurst(x,y,2+size*3,['#6b625b','#8c7b6a'],{
      scatter:8+size*6,sizeMin:12*size*.55,sizeMax:18*size,speedMin:18,speedMax:85,lifeMin:.56,lifeMax:1.04,
      vzMin:12,vzMax:90,grav:640,lift:10,mat:'wool',drag:1.7
    });
    decalScorch(x,y,16*size);
  }
}
function fxDeath(e){
  const big=e.type==='boss', col=big?e.king.body:ENEMY_TYPES[e.type].body, aura=big?e.king.glow:ENEMY_TYPES[e.type].aura;
  const ringCol=big?'#ffd54f':(e.elite?'#ffb47a':fxMixColor(col,aura,.35));
  const palette=[col,fxMixColor(col,aura,.28),fxMixColor(col,'#ffffff',.2)];
  const gore=e.type==='blood'||e.type==='leech'||e.type==='anopheles', armored=e.type==='armored';
  fxEnemyVoxelBurst(e,{
    count:big?26:(e.elite?18:(armored?14:11)),
    sizeMul:big?3.6:(e.elite?3.25:2.95),
    sizeMax:big?15:12.5,
    speedMin:110,
    speedMax:big?360:(e.elite?300:250),
    spread:.82,
    scatterMul:big?2.1:1.8,
    lifeMin:.78,
    lifeMax:big?1.4:1.14,
    vzMin:150,
    vzMax:big?380:320,
    grav:960,
    lift:big?28:18,
    bounce:big?.42:(armored?.38:.34),
    friction:armored?.7:.66,
    bounces:big?2:1,
    spin:20
  });
  fxBurstCubes(e.x,e.y,0,big?16:(e.elite?12:8),big?7:5,big?12:8.5,Math.PI,120,big?340:250,palette,{
    radial:true,scatter:e.r*.16,lifeMin:.72,lifeMax:1.18,vzMin:140,vzMax:340,grav:940,
    lift:big?24:12,mat:big?'metal':'stone',bounce:big?.42:.34,friction:.68,bounces:big?2:1,spin:18
  });
  fxSpawnCross(e.x,e.y,'#ffffff',14+e.r*(big?1.25:(e.elite?.95:.75)),big?.2:.14,true);
  fxSpawnStepRing(e.x,e.y,ringCol,e.r*.24+8,e.r*(big?2.8:1.95),big?.36:.24,big?8:6,big?'metal':'bone');
  if(big||e.elite) fxSpawnStepRing(e.x,e.y,'#ffffff',e.r*.18+6,e.r*(big?3.25:2.25),big?.48:.28,big?9:6,'glass');
  fxSpawnDustBurst(e.x,e.y,big?16:(e.elite?11:6),[fxMixColor(col,'#ffffff',.18),fxMixColor(col,'#4c3a34',.42),'#77685a'],{
    scatter:e.r*.55,sizeMin:5,sizeMax:big?13:10,speedMin:24,speedMax:110,lifeMin:.34,lifeMax:.9,
    vzMin:25,vzMax:130,grav:720,lift:16,mat:'wool',drag:1.9
  });
  for(let i=0;i<(big?10:2);i++) addP({x:e.x,y:e.y,vx:rnd(-80,80),vy:rnd(-120,-30),life:rnd(.5,1),
    r:rnd(2,4),color:'#dbe6ff',kind:'shard',rot:rnd(0,TAU),vr:rnd(-8,8),drag:2,grav:90,wing:true});
  decalSplat(e.x,e.y,e.r*(gore?1.18:.9),gore?'#520000':'#7a0c0c',gore?.62:.5);
  /* 吸血生物：击杀时迸出体液（毒 / 病毒蚊为毒绿血），强化清怪“炸血”爽感 */
  if(blood.length<500*FX.q) for(let i=0;i<Math.ceil((e.king?16:(gore?12:7))*FX.q);i++){
    const a=rnd(0,TAU), sp=rnd(70,250);
    blood.push({x:e.x+rnd(-e.r*.5,e.r*.5),y:e.y+rnd(-e.r*.4,e.r*.4),vx:Math.cos(a)*sp,vy:Math.sin(a)*sp-rnd(20,95),life:rnd(.3,.7),max:.7,r:rnd(1.2,gore?3.5:2.7),color:gore?fxMixColor(ichorColor(e),'#3f0000',.26):ichorColor(e),grav:620});
  }
  if(!big){ /* 蚊种专属死亡：留下其特征色的光屑 */
    if(['toxin','virus'].includes(e.type)) for(let i=0;i<Math.ceil(5*FX.q);i++) addP({x:e.x+rnd(-8,8),y:e.y+rnd(-8,8),vx:rnd(-20,20),vy:rnd(-40,-10),life:.9,r:e.r*.7,r1:e.r*2,color:aura,kind:'smoke',drag:1});
    else if(e.type==='bomber') explosion(e.x,e.y,'#ff7a1a',.9);
    else if(e.type==='stealth'){ rings.push({x:e.x,y:e.y,r:e.r,vr:120,color:aura,life:.35,max:.35,width:2,decel:3}); }
    else if(e.type==='armored') spawnParticle(e.x,e.y,'#cfd8dc',5,200);
  }
  if(e.elite||big){
    rings.push({x:e.x,y:e.y,r:e.r,vr:260,color:big?'#ffd54f':'#ff6e6e',life:.5,max:.5,width:4,decel:3});
    if(big){ slowmo(.55,.3); screenFlash('255,200,100',.35); FX.zoom=Math.max(FX.zoom,.008); }
  }
}
function addDmgText(x,y,text,color,scale=1,opts=null){
  if(text===0) return;
  const msg=String(text);
  const meta=opts&&typeof opts==='object'?opts:{};
  const pureNum=/^-?\d+$/.test(msg), kind=meta.kind||(pureNum&&!msg.startsWith('-')?'damage':'misc');
  const cls=meta.cls||(kind+':'+(meta.crit?'crit':meta.hot?'hot':'normal')+':'+String(color));
  if(pureNum&&kind==='damage'){
    const value=Number(msg);
    for(let i=dmgTexts.length-1;i>=0;i--){
      const t=dmgTexts[i];
      if(t.kind!=='damage'||t.cls!==cls||t.life<=t.max*.22) continue;
      if(Math.hypot(t.x-x,t.y-y)>26) continue;
      t.value=(t.value||0)+value;
      t.text=String(Math.round(t.value));
      t.life=Math.max(t.life,.98); t.max=Math.max(t.max,.98);
      t.scale=Math.min(meta.crit?2.3:1.9,Math.max(t.scale,scale)+Math.min(meta.crit?.38:.28,.05*(t.merge||1)));
      t.merge=(t.merge||1)+1;
      t.ratio=Math.max(t.ratio||0,meta.ratio||0);
      t.vx=(t.vx+rnd(-4,4))*.5;
      t.vy=Math.min(t.vy,-56-Math.min(18,t.merge*2));
      t.hop=Math.min(0,t.hop||0);
      t.hopV=Math.min(t.hopV===undefined?0:t.hopV,-84-(meta.crit?24:0)-(meta.hot?14:0)-Math.min(14,t.merge*1.5));
      return;
    }
  }
  if(dmgTexts.length>=120) dmgTexts.shift();
  const life=meta.life===undefined?(kind==='damage'?.98:.9):meta.life;
  dmgTexts.push({x,y,text:msg,color,scale,life,max:life,vy:meta.vy===undefined?-46:meta.vy,vx:meta.vx===undefined?rnd(-10,10):meta.vx,
    value:pureNum?Number(msg):null,kind,cls,crit:!!meta.crit,hot:!!meta.hot,ratio:meta.ratio||0,merge:1,
    hop:0,hopV:-(70+scale*18+(meta.crit?24:0)+(meta.hot?12:0))});
}
function shake(v){
  if(!CAMERA.enabled||game.state!=='playing') return;
  /* 武器大招期间的震屏与雷霆审判同一档“适中”：幅度封顶更低、两次之间留出更长间隔，整次大招只在最高潮处点一下 */
  const cast=!!game.wultCast, amplitude=Math.min(v*.4,cast?WEAPON_ULT.shake.max:CAMERA.maxShake);
  if(CAMERA.cooldown>0){ if(CAMERA.life>0) game.shake=Math.max(game.shake,amplitude); return; }
  game.shake=amplitude; CAMERA.life=CAMERA.duration; CAMERA.cooldown=cast?WEAPON_ULT.shake.interval:CAMERA.interval;
}
function updateCamera(dt){
  CAMERA.cooldown=Math.max(0,CAMERA.cooldown-dt); CAMERA.life=Math.max(0,CAMERA.life-dt);
  if(CAMERA.life===0||!CAMERA.enabled) game.shake=0;
  FX.zoom=CAMERA.enabled?Math.max(0,FX.zoom-dt*.12):0;
}
function screenFlash(rgb,a){ if(a>=FX.flash){ FX.flash=a; FX.flashRgb=rgb; } }
function slowmo(dur,scale){ FX.slowT=dur; FX.slowS=scale; }
function fxTimeScale(){ return FX.slowT>0?FX.slowS:1; }
function fxHurt(){ FX.hurt=1; sound.play('hurt'); }
function hexRgb(hex){ const n=parseInt(hex.slice(1),16); return [n>>16&255,n>>8&255,n&255].join(','); }

/* ---------- 受击反馈：敌人 ---------- */
function ichorColor(e){ return e.type==='toxin'||e.type==='virus'?'#9ccc65':e.king?'#b71c1c':'#c62828'; }
function fxEnemyHit(e,d,crit,source=null){
  const a=e.hitAng, ratio=d/Math.max(1,e.maxhp), prev=(e.hp+d)/e.maxhp, now=e.hp/e.maxhp;
  const body=fxEnemyBodyColor(e), elem=fxImpactColor(source,crit,ratio), hit=fxImpactPoint(e.x,e.y,e.r,a,e.king?.26:.38);
  const amp=Math.max(.7,Math.min(e.king?1.8:1.5,.7+ratio*2.4+(crit?.35:0)+(e.king?.2:0)));
  const profile=fxImpactProfile(source,crit);
  const cubeCol=fxMixColor(body,elem,crit?.62:Math.min(.56,.26+ratio*.9));
  const icy=profile.mat==='glass'&&elem==='#bfeaff'; /* 冰系命中：碎屑直接取冰蓝系 + 玻璃材质，不被虫体色搅浑 */
  const cubeMix=icy?Math.min(.9,.62+ratio*.5):(crit?.62:Math.min(.56,.26+ratio*.9));
  const icyCol=fxMixColor(cubeCol,'#bfeaff',cubeMix);
  const palette=icy?[icyCol,fxMixColor(icyCol,'#ffffff',.3),crit?'#fff1a8':icyCol]:[cubeCol,profile.palette[1],crit?'#fff1a8':profile.palette[0]];
  if(FX.budget>-20){
    fxBurstCubes(hit.x,hit.y,a,3+amp*2+(crit?1:0),3.4,crit?6:4.8,crit?.85:.62,90+ratio*70,200+ratio*120,
      palette,{
        scatter:2,lifeMin:.4,lifeMax:.7,vzMin:100,vzMax:220,grav:920,lift:10+amp*6,
        mat:icy?'glass':profile.mat,bounce:crit?.3:.18,friction:.62,bounces:crit?1:0,spin:16,hot:crit||profile.hot
      });
    fxSpawnCross(hit.x,hit.y,crit?'#ffd54f':'#ffffff',(e.king?8:6)+e.r*(crit?.3:.2)*amp,crit?.12:.1,crit);
    fxSpawnStepRing(hit.x,hit.y,profile.palette[0],5+e.r*.1,9+e.r*.3+amp*1.5,.14,Math.max(5,Math.round(5+amp)),profile.mat==='fire'?'spark':profile.mat);
    fxSpawnDustBurst(hit.x,hit.y,Math.max(1,1+amp),profile.dust,{
      dir:a,spread:crit?.75:.42,scatter:2,sizeMin:3.4,sizeMax:5.6+amp*.5,speedMin:18,speedMax:70+amp*16,
      lifeMin:.2,lifeMax:.46,vzMin:18,vzMax:90,grav:720,lift:8,mat:profile.mat==='fire'?'wool':profile.mat,drag:2.4,hot:profile.hot
    });
    if(profile.bubble&&Math.random()<.8){
      fxSpawnDustBurst(hit.x,hit.y,1+amp*.6,['#dfff95','#9cff57'],{
        dir:a,spread:.3,scatter:2,sizeMin:3.6,sizeMax:5.4,speedMin:14,speedMax:56,lifeMin:.3,lifeMax:.56,
        vzMin:30,vzMax:120,grav:520,lift:22,mat:'slime',drag:1.4
      });
    }
    if(crit){
      fxBurstCubes(hit.x,hit.y,a,3+amp,3.4,5.4,1,90,190,['#ffd54f',fxMixColor('#ffd54f',body,.35),'#fff1a8'],{
        radial:true,scatter:1.5,lifeMin:.34,lifeMax:.58,vzMin:80,vzMax:180,grav:980,mat:'metal',bounce:0,friction:.54,bounces:0,spin:14,hot:true
      });
      fxSpawnStepRing(hit.x,hit.y,'#ffd54f',6+e.r*.1,13+e.r*.34,.18,6,'metal');
      if(fxAllowCritPause()){ shake(rnd(1.5,3)); slowmo(.05,.35); }
      FX.budget-=1.1;
    }else{
      FX.budget-=.45+amp*.24;
    }
    if(blood.length<500*FX.q) for(let i=0;i<Math.ceil((2+amp*2+(crit?1:0))*FX.q);i++){ const aa=a+rnd(-.3,.3), sp=rnd(70,170+ratio*100);
      blood.push({x:hit.x,y:hit.y,vx:Math.cos(aa)*sp,vy:Math.sin(aa)*sp-rnd(0,65),life:rnd(.34,.62),max:.62,r:rnd(1.4,3.1),
        color:Math.random()<.3?fxMixColor(ichorColor(e),'#ff5b5f',.5):ichorColor(e),grav:620}); }
    /* 血雾：命中点迸出一小团暗红雾粒，强化“吸血生物被击破”的体液感 */
    fxSpawnDustBurst(hit.x,hit.y,1,['#a01414','#5c0909'],{
      dir:a,spread:.8,scatter:3,sizeMin:4,sizeMax:6,speedMin:18,speedMax:56,lifeMin:.2,lifeMax:.34,
      vzMin:12,vzMax:70,grav:620,lift:12,mat:'wool',drag:2.4
    });
  }
  /* 伤势阈值：越过 66% / 33% 时身体碎裂 + 冒烟，之后的伤势层由绘制端体现 */
  for(const th of [.66,.33]) if(prev>th&&now<=th){
    fxEnemyVoxelBurst(e,{
      count:e.king?14:8,sizeMul:e.king?3.2:2.6,sizeMax:e.king?12:9.8,speedMin:90,speedMax:e.king?260:190,
      spread:.9,scatterMul:1.3,lifeMin:.58,lifeMax:.98,vzMin:120,vzMax:240,grav:920,lift:10,bounce:.22,friction:.62,bounces:0,spin:14
    });
    fxBurstCubes(e.x,e.y,0,e.king?12:6,e.king?5.5:4,e.king?10:7.2,Math.PI,100,e.king?260:200,
      [fxEnemyBodyColor(e),fxMixColor(fxEnemyBodyColor(e),'#ffffff',.15)],{
        radial:true,scatter:e.r*.12,lifeMin:.58,lifeMax:.92,vzMin:120,vzMax:260,grav:920,lift:10,
        mat:e.king?'metal':'stone',bounce:.22,friction:.62,bounces:0,spin:14
      });
    if(rings.length<160) rings.push({x:e.x,y:e.y,r:e.r*.6,vr:120,color:ichorColor(e),life:.3,max:.3,width:2.5,decel:3});
    decalSplat(e.x,e.y,e.r*.8,'#7a0c0c',.5);
  }
}
function fxBlockHit(p,e,crit){
  if(!p||!e) return;
  const a=Math.atan2(e.y-p.y,e.x-p.x), hit=fxImpactPoint(e.x,e.y,e.r||Math.max(8,p.size||10),a,.34);
  const core=fxMixColor(p.color||'#ffcf6e','#ffd54f',crit?.55:.32), meteor=!!p.fall, wall=!!p.wall, genesis=!!p.genesis;
  const accent=genesis?'#ffffff':crit?'#fff1a8':fxMixColor(core,'#ffffff',.25);
  const heavy=!!p.heavy, size=Math.min(16,Math.max(6,p.size||10)), amp=1+Math.min(.8,size/28)+(heavy?.3:0)+(crit?.25:0)+(meteor?.3:0)+(wall?.1:0);
  fxBurstCubes(hit.x,hit.y,a,3+size*.12+(heavy?2:0)+(meteor?2:0),Math.max(3.4,size*.24),Math.max(5,size*.42+(heavy?1:0)+(meteor?1.5:0)),.8,100,210+size*4,
    genesis?[core,accent,'#7ec8ff','#c3ff6b']:[core,accent,fxMixColor(core,fxEnemyBodyColor(e),.22)],{
      scatter:2+(meteor?2:0),lifeMin:.42,lifeMax:.72,vzMin:100,vzMax:220+(meteor?40:0),grav:940,lift:8+amp*4,
      mat:wall?'glass':heavy||meteor?'metal':'stone',bounce:heavy||meteor?.34:.2,friction:.64,bounces:heavy||meteor?1:0,spin:16,hot:crit||meteor
    });
  fxSpawnCross(hit.x,hit.y,crit?'#ffd54f':'#fff2cf',8+size*.28+(heavy?3:0),crit?.12:.1,crit||heavy);
  fxSpawnDustBurst(hit.x,hit.y,1+(heavy?1:0)+Math.round(amp*.6),['#f7e6b2',fxMixColor(core,'#8d6d48',.4)],{
    dir:a,spread:.5,scatter:2,sizeMin:3.4,sizeMax:5.6+size*.1,speedMin:20,speedMax:70+size,lifeMin:.2,lifeMax:.4,
    vzMin:18,vzMax:90+(meteor?40:0),grav:760,lift:10,mat:heavy||meteor?'stone':'wool',drag:2.1
  });
  if(heavy||meteor||wall){
    fxSpawnStepRing(hit.x,hit.y,core,8+size*.16,20+size*.8+(meteor?10:0),.2,6,wall?'glass':'metal');
    if(genesis) fxVoxelBurstRing(hit.x,hit.y,8,28+size*.9,.22,[core,'#7ec8ff','#c3ff6b','#ffffff'],8,'spark');
    shake(meteor?3.4:crit?2.4:1.8);
  }
}
/* ---------- 受击反馈：主角 ---------- */
function fxPlayerHit(dmg){
  const ratio=dmg/Math.max(1,player.maxhp);
  bloodBurst(player.x,player.y,.5+Math.min(1.6,ratio*6));
  const a=player.hitAng+Math.PI;
  fxBurstCubes(player.x,player.y-4,player.hitAng,9+ratio*20,4.4,7.8,.78,120,320,['#ff6b6b','#ffffff','#b71c1c'],{
    scatter:5,lifeMin:.16,lifeMax:.38,vzMin:40,vzMax:150,grav:960,lift:4,mat:'spark',bounce:0,friction:.56,bounces:0,spin:16,hot:true
  });
  fxSpawnDustBurst(player.x,player.y+player.r*.4,4+ratio*12,['#8a2b2b','#5b1d20'],{
    dir:a,spread:1.1,scatter:6,sizeMin:5,sizeMax:10,speedMin:30,speedMax:110,lifeMin:.24,lifeMax:.58,
    vzMin:10,vzMax:70,grav:760,lift:8,mat:'wool',drag:2
  });
  rings.push({x:player.x,y:player.y,r:player.r,vr:260,color:'#ff5252',life:.3,max:.3,width:4,decel:3});
  addDmgText(player.x+rnd(-10,10),player.y-player.r-18,'-'+Math.round(dmg),'#ff6b6b',1.2+Math.min(.8,ratio*4));
  fxSpawnViewportPulse('#ff5252',{count:8+ratio*24,sizeMin:5.5,sizeMax:10.5,speedMin:120,speedMax:240,lifeMin:.18,lifeMax:.4,vzMin:0,vzMax:70,mat:'fire',hot:true});
  if(ratio>.12){ FX.zoom=Math.max(FX.zoom,.006); screenFlash('255,40,40',.12+Math.min(.2,ratio)); }
  void a;
}

/* ---------- 蚊子出场与常驻光效 ---------- */
function fxEnemySpawn(e){
  if(!inViewport(e,160)||FX.budget<=-30) return;
  FX.budget-=1.2;
  const spec=ENEMY_TYPES[e.type], c=spec.aura, body=spec.body, big=e.elite?1.6:1;
  if(rings.length<150) rings.push({x:e.x,y:e.y,r:e.r*.42,vr:110*big,color:e.elite?'#ffd54f':c,life:.38,max:.38,width:e.elite?4:2.4,decel:4});
  addP({x:e.x,y:e.y,vx:0,vy:0,life:.3,r:e.r*3.2*big,r1:e.r,color:c,kind:'flash'});
  const burst=(n,col,sp,kind='glow',extra={})=>{ for(let i=0;i<Math.ceil(n*FX.q);i++){ const a=rnd(0,TAU), v=rnd(.3,1)*sp;
    addP({x:e.x,y:e.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:rnd(.35,.7),r:rnd(2,4),r1:0,color:col,kind,drag:2.2,...extra}); } };
  const cubeBurst=(n,palette,sp,mat='stone',extra={})=>{
    const cols=Array.isArray(palette)?palette:[palette];
    for(let i=0;i<Math.ceil(n*FX.q);i++){
      const a=rnd(0,TAU), v=rnd(.28,1)*sp;
      fxAddCubeParticle(e.x+rnd(-e.r*.12,e.r*.12),e.y+rnd(-e.r*.08,e.r*.08),pick(cols),rnd(Math.max(4,e.r*.18),Math.max(5,e.r*.28)),{
        vx:Math.cos(a)*v,vy:Math.sin(a)*v*.82-rnd(10,50),life:rnd(.45,.82),z:0,vz:rnd(80,180),grav:860,
        rot:rnd(0,TAU),vr:rnd(-10,10),mat,bounce:.12,friction:.58,bounces:0,blend:extra.blend,hot:extra.hot
      });
    }
  };
  cubeBurst(3,['#eef5ff','#d6e4f0'],90,'glass');
  cubeBurst(2,[body,fxMixColor(body,'#ffffff',.25)],85,e.type==='armored'?'metal':'stone');
  switch(e.type){
    case 'bomber':
      cubeBurst(5,['#ff7a1a','#ffd54f'],170,'fire',{blend:'add',hot:true});
      burst(6,'#ff7a1a',160); burst(4,'#ffd54f',220,'spark',{hot:true});
      break;
    case 'toxin':
      cubeBurst(5,['#9cff57','#dfff88'],120,'slime',{blend:'add'});
      for(let i=0;i<Math.ceil(4*FX.q);i++) addP({x:e.x+rnd(-6,6),y:e.y+rnd(-6,6),vx:rnd(-30,30),vy:rnd(-30,10),life:.9,r:e.r*.7,r1:e.r*2.4,color:c,kind:'smoke',drag:1.4});
      break;
    case 'virus':
      cubeBurst(4,['#d4ff3a','#efff88'],118,'slime',{blend:'add'});
      for(let i=0;i<Math.ceil(4*FX.q);i++) addP({x:e.x+rnd(-6,6),y:e.y+rnd(-6,6),vx:rnd(-20,20),vy:rnd(-26,6),life:.9,r:e.r*.64,r1:e.r*2.1,color:c,kind:'smoke',drag:1.3});
      break;
    case 'crane':
      cubeBurst(4,['#8a7a60','#c3a77a'],105,'wood');
      addP({x:e.x,y:e.y+e.r,vx:0,vy:0,life:.6,r:e.r*.8,r1:e.r*3,color:'#8a7a60',kind:'smoke'});
      addDecal(e.x,e.y+e.r,e.r*1.2,'#20130d',.4,'crater');
      break;
    case 'mother':
      cubeBurst(6,['#ff9ec4','#ffd5e6'],120,'slime',{blend:'add'});
      burst(5,'#ff9ec4',110);
      break;
    case 'blood':
    case 'leech':
    case 'anopheles':
      cubeBurst(4,['#c62828','#ff6b76'],110,'slime');
      for(let i=0;i<Math.ceil(7*FX.q)&&blood.length<500*FX.q;i++){ const a=rnd(0,TAU), v=rnd(40,150);
        blood.push({x:e.x,y:e.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-40,life:rnd(.3,.6),max:.6,r:rnd(1.4,2.8),color:'#c62828',grav:520}); }
      break;
    case 'stealth':
      cubeBurst(4,['#d9ecf5','#f6fcff'],85,'glass');
      for(let k=0;k<2;k++) if(rings.length<150) rings.push({x:e.x,y:e.y,r:e.r*.4+k*8,vr:70,color:'#d9ecf5',life:.55,max:.55,width:1.6,decel:2});
      break;
    case 'armored':
      cubeBurst(5,['#eceff1','#90a4ae'],150,'metal');
      burst(5,'#eceff1',190,'spark',{hot:true});
      if(rings.length<150) rings.push({x:e.x,y:e.y,r:e.r*.72,vr:120,color:'#b0c4d0',life:.42,max:.42,width:2.6,decel:3});
      break;
    case 'jammer':
      cubeBurst(5,['#d1c4ff','#f1e7ff'],170,'spark',{blend:'add',hot:true});
      burst(6,'#d1c4ff',240,'spark',{hot:true});
      break;
    case 'caller':
      cubeBurst(4,['#cfd5ff','#8c9eff'],100,'glass',{blend:'add'});
      if(rings.length<150) rings.push({x:e.x,y:e.y,r:e.r,vr:160,color:'#8c9eff',life:.45,max:.45,width:2.5,decel:3});
      break;
    case 'diver':
      cubeBurst(4,['#3ff0d8','#b7fff5'],140,'glass',{blend:'add'});
      burst(4,'#3ff0d8',180);
      break;
    case 'splitter':
      cubeBurst(5,['#e1a6ff','#f1d5ff'],110,'glass',{blend:'add'});
      burst(5,'#e1a6ff',130);
      break;
    default:
      cubeBurst(3,[c,fxMixColor(c,'#ffffff',.3)],96,'glass');
      burst(4,c,100);
  }
  if(e.elite){
    cubeBurst(5,['#ffd54f','#fff3b0'],165,'metal',{blend:'add',hot:true});
    burst(8,'#ffd54f',200,'spark',{hot:true});
  }
}
function enemyAura(e,dt){
  if(particles.length>fxCap()*.7) return;
  const q=FX.q, rate=r=>Math.random()<dt*r*q;
  const px=()=>e.x+rnd(-e.r,e.r)*.7, py=()=>e.y+rnd(-e.r,e.r)*.7;
  if(e.king){ bossAura(e,dt); return; }
  const c=ENEMY_TYPES[e.type].aura;
  if(!e._auraKick){
    e._auraKick=1;
    fxAddCubeParticle(e.x,e.y-rnd(0,e.r*.4),c,Math.max(4,e.r*.28),{vx:rnd(-18,18),vy:rnd(-18,18),life:.42,vz:rnd(50,110),grav:520,mat:'glass',bounce:0,bounces:0});
  }
  switch(e.type){
    case 'culex':
      if(rate(2.4)) fxAddCubeParticle(e.x+rnd(-4,4),e.y-rnd(0,e.r*.4),'#d8c28a',Math.max(4,e.r*.2),{vx:rnd(-10,10),vy:rnd(-10,10),life:.34,vz:rnd(30,70),grav:420,mat:'glass',bounce:0,bounces:0});
      break;
    case 'aedes':
      if(rate(7.5)) fxAddCubeParticle(e.x-rnd(-2,10),e.y+rnd(-3,3),'#b9d0e6',Math.max(4,e.r*.22),{vx:rnd(-24,24),vy:rnd(-10,10),life:.28,vz:rnd(10,40),grav:300,mat:'glass',bounce:0,bounces:0});
      break;
    case 'anopheles':
      if(rate(3)) fxAddCubeParticle(px(),e.y+e.r*.3,'#a01c14',Math.max(4,e.r*.2),{vx:rnd(-8,8),vy:30,life:.52,vz:rnd(0,20),grav:360,mat:'slime',bounce:0,bounces:0});
      break;
    case 'toxin':
      if(rate(4.8)) fxAddCubeParticle(px(),py(),'#9cff57',Math.max(4,e.r*.24),{vx:rnd(-12,12),vy:rnd(-18,-6),life:.72,vz:rnd(30,70),grav:260,mat:'slime',bounce:0,bounces:0,blend:'add'});
      if(rate(2.2)) addP({x:px(),y:py(),vx:rnd(-14,14),vy:rnd(-26,-6),life:.9,r:e.r*.5,r1:e.r*1.7,color:'#7cb342',kind:'smoke',drag:1});
      break;
    case 'crane':
      if(rate(2.6)) fxAddCubeParticle(e.x+rnd(-e.r,e.r),e.y+e.r,'#7a6a55',Math.max(4,e.r*.22),{vx:rnd(-10,10),vy:-8,life:.5,vz:rnd(0,18),grav:300,mat:'wood',bounce:0,bounces:0});
      if(rate(1.2)) addP({x:e.x+rnd(-e.r,e.r),y:e.y+e.r,vx:rnd(-10,10),vy:-8,life:.5,r:4,r1:13,color:'#7a6a55',kind:'smoke'});
      break;
    case 'bomber':
      if(rate(9)) fxAddCubeParticle(px(),e.y-e.r*.2,Math.random()<.5?'#ff7a1a':'#ffd54f',Math.max(4,e.r*.2),{vx:rnd(-12,12),vy:-60,life:.36,vz:rnd(40,100),grav:300,mat:'fire',bounce:0,bounces:0,blend:'add',hot:true});
      if(rate(8)) addP({x:e.x+rnd(-3,3),y:e.y-e.r*1.2,vx:rnd(-60,60),vy:rnd(-110,-30),life:.3,r:1.5,color:'#ffd54f',kind:'spark',drag:2}); break;
    case 'blood':
      if(rate(3.2)) fxAddCubeParticle(px(),e.y+e.r*.5,'#c62828',Math.max(4,e.r*.22),{vx:rnd(-6,6),vy:40,life:.55,vz:rnd(0,30),grav:320,mat:'slime',bounce:0,bounces:0});
      break;
    case 'splitter':
      if(rate(3.2)) fxAddCubeParticle(px(),py(),'#e1a6ff',Math.max(4,e.r*.2),{vx:rnd(-30,30),vy:rnd(-30,30),life:.44,vz:rnd(20,60),grav:260,mat:'glass',bounce:0,bounces:0,blend:'add'});
      break;
    case 'mother':
      if(rate(3)) fxAddCubeParticle(px(),py(),'#ff9ec4',Math.max(4,e.r*.22),{vx:rnd(-12,12),vy:-30,life:.7,vz:rnd(24,70),grav:220,mat:'slime',bounce:0,bounces:0,blend:'add'});
      break;
    case 'stealth':
      if(rate(2.4)) fxAddCubeParticle(px(),py(),'#d9ecf5',Math.max(4,e.r*.18),{vx:rnd(-14,14),vy:rnd(-14,14),life:.42,vz:rnd(10,35),grav:180,mat:'glass',bounce:0,bounces:0});
      break;
    case 'diver':
      if(rate(5.2)) fxAddCubeParticle(e.x,e.y,'#3ff0d8',Math.max(4,e.r*.22),{vx:rnd(-10,10),vy:rnd(-10,10),life:.28,vz:rnd(20,50),grav:220,mat:'glass',bounce:0,bounces:0,blend:'add'});
      break;
    case 'virus':
      if(rate(3.8)) fxAddCubeParticle(px(),py(),'#d4ff3a',Math.max(4,e.r*.2),{vx:rnd(-16,16),vy:rnd(-24,-4),life:.8,vz:rnd(26,60),grav:220,mat:'slime',bounce:0,bounces:0,blend:'add'});
      break;
    case 'leech':
      if(rate(2.8)) fxAddCubeParticle(px(),e.y+e.r*.5,'#c62828',Math.max(4,e.r*.2),{vx:rnd(-6,6),vy:40,life:.46,vz:rnd(0,20),grav:320,mat:'slime',bounce:0,bounces:0});
      if(e.feedT>0){ e.feedT-=dt; if(rate(18)) { const a=rnd(0,TAU); fxAddCubeParticle(e.x+Math.cos(a)*40,e.y+Math.sin(a)*40,'#ff3b3b',Math.max(4,e.r*.18),{vx:-Math.cos(a)*160,vy:-Math.sin(a)*160,life:.24,vz:rnd(0,24),grav:160,mat:'slime',bounce:0,bounces:0,blend:'add'}); } }
      break;
    case 'caller':
      if(rate(.7)&&rings.length<150) rings.push({x:e.x,y:e.y,r:e.r,vr:70,color:'#8c9eff',life:.7,max:.7,width:1.8,decel:1});
      if(rate(1.8)) fxAddCubeParticle(px(),py(),'#dfe4ff',Math.max(4,e.r*.18),{vx:rnd(-12,12),vy:rnd(-8,8),life:.5,vz:rnd(0,20),grav:120,mat:'glass',bounce:0,bounces:0,blend:'add'});
      break;
    case 'armored':
      if(rate(1.6)) fxAddCubeParticle(px(),py(),'#ffffff',Math.max(4,e.r*.18),{vx:0,vy:0,life:.16,vz:rnd(0,20),grav:160,mat:'metal',bounce:0,bounces:0,blend:'add'});
      break;
    case 'jammer':
      if(rate(5)){ const a=rnd(0,TAU); fxAddCubeParticle(e.x+Math.cos(a)*e.r,e.y+Math.sin(a)*e.r,'#e1d4ff',Math.max(4,e.r*.16),{vx:Math.cos(a)*180,vy:Math.sin(a)*180,life:.14,vz:rnd(0,20),grav:120,mat:'spark',bounce:0,bounces:0,blend:'add'}); }
      break;
  }
  /* 状态词条 */
  if(e.affixes.length){
    if(e.affixes.includes('swift')&&rate(6)) addP({x:e.x,y:e.y,vx:0,vy:0,life:.25,r:e.r*.6,r1:0,color:'#4fc3f7',kind:'glow'});
    if(e.affixes.includes('regen')&&rate(1.6)) addP({x:px(),y:e.y,vx:0,vy:-40,life:.7,r:3,r1:0,color:'#66bb6a',kind:'glow'});
    if(e.affixes.includes('volatile')&&rate(5)) addP({x:px(),y:py(),vx:rnd(-30,30),vy:rnd(-60,-20),life:.4,r:3,r1:0,color:'#ff9800',kind:'glow'});
    if(e.enraged&&e.hp<e.maxhp*.3&&rate(10)) addP({x:px(),y:e.y-e.r*.4,vx:rnd(-10,10),vy:-90,life:.4,r:4,r1:0,color:'#ff3d2e',kind:'glow'});
  }
  /* 伤势：血量越低越冒烟、淌血、迸火花 */
  const hurt=1-e.hp/e.maxhp;
  if(hurt>.4){
    if(rate(hurt*4)) addP({x:px(),y:py(),vx:rnd(-10,10),vy:-30,life:.6,r:3,r1:9,color:'#444444',kind:'smoke'});
    if(hurt>.6&&rate(hurt*5)&&blood.length<500*FX.q) blood.push({x:px(),y:e.y,vx:rnd(-20,20),vy:rnd(-10,20),life:.5,max:.5,r:1.8,color:ichorColor(e),grav:420});
    if(hurt>.75&&rate(3)) addP({x:px(),y:py(),vx:rnd(-90,90),vy:rnd(-90,90),life:.16,r:1.4,color:'#ffcf6e',kind:'spark',drag:3});
  }
  if(e.burnT>0&&rate(e.r)) addP({x:e.x+rnd(-e.r,e.r)*.7,y:e.y,vx:0,vy:-90,life:.5,r:5,r1:0,color:'#ff9a40',kind:'glow'});
  if(e.poisoned>0&&rate(8)) addP({x:px(),y:py(),vx:rnd(-10,10),vy:-40,life:.6,r:3,r1:0,color:'#9cff57',kind:'glow'});
  if(e.shocked>0&&rate(14)){ const a=rnd(0,TAU); addP({x:e.x+Math.cos(a)*e.r,y:e.y+Math.sin(a)*e.r,vx:Math.cos(a)*150,vy:Math.sin(a)*150,life:.12,r:1.5,color:'#bfeaff',kind:'spark',drag:3}); }
  if(e.dmgMark>0&&rate(7)) fxAddCubeParticle(px(),py(),'#ff9d4d',Math.max(4,e.r*.16),{vx:rnd(-8,8),vy:rnd(-12,12),life:.28,vz:rnd(8,30),grav:160,mat:'spark',bounce:0,bounces:0,blend:'add',hot:true});
  if(e.critMark>0&&rate(7)) fxAddCubeParticle(px(),py(),'#ffd54f',Math.max(4,e.r*.16),{vx:rnd(-8,8),vy:rnd(-12,12),life:.28,vz:rnd(8,30),grav:160,mat:'spark',bounce:0,bounces:0,blend:'add',hot:true});
  if(e.frozen>0&&rate(6)) addP({x:px(),y:py(),vx:rnd(-12,12),vy:rnd(-12,12),life:.5,r:2.6,r1:0,color:'#e1f5fe',kind:'glow'});
}
/* ---------- 蚊王光环 / 登场 / 阶段 / 死亡 ---------- */
function bossFxPhaseStats(e){
  const hurt=clamp(1-e.hp/e.maxhp,0,1), phase=(e.ai&&e.ai.phase)||1, rebirths=(e.ai&&e.ai.rebirths)||0;
  return { hurt, phase, rage:clamp((phase-1)/2+hurt*.95+rebirths*.18,0,1.8) };
}
function bossFxPoint(x,y,phi,u,lx,ly,lz){
  const sp=Math.sin(phi), cp=Math.cos(phi);
  return { x:x-lx*sp*u+ly*cp*u, y:y+(lx*cp+ly*sp)*.62*u-lz*.78*u };
}
function bossFxVoxelBurst(e,opts={}){
  const k=e.king, stat=bossFxPhaseStats(e), meta=(typeof bossVoxMeta!=='undefined'&&bossVoxMeta[k.id])||{u:1.56,lift:1.05};
  const boxes=typeof bossVoxBodyBuild==='function'?bossVoxBodyBuild(k):[[-4,-8,8,8,16,8,k.body,'metal',1]];
  const phi=Math.atan2(player.y-e.y,player.x-e.x), u=(meta.u||1.56)*(e.r/10)*(opts.scale||1), baseY=e.y+e.r*(meta.lift||1.05);
  const spread=opts.spread===undefined?.35:opts.spread, radial=opts.radial!==false, scatter=opts.scatter||0;
  const plan=[];
  for(const box of boxes){
    const reps=Math.max(1,Math.min(opts.maxPerBox||3,Math.round((box[3]+box[4]+box[5])/10)));
    for(let i=0;i<reps;i++) plan.push(box);
  }
  const cap=Math.max(1,opts.maxPieces===undefined?54:opts.maxPieces);
  while(plan.length>cap) plan.splice(Math.floor(Math.random()*plan.length),1);
  for(const box of plan){
    const lx=box[0]+rnd(box[3]*.15,box[3]*.85), ly=box[1]+rnd(box[4]*.1,box[4]*.9), lz=box[2]+rnd(box[5]*.1,box[5]*.9);
    const p=typeof bossVoxPt==='function'?bossVoxPt(e.x,baseY,phi,u,lx,ly,lz):bossFxPoint(e.x,baseY,phi,u,lx,ly,lz);
    const baseDir=radial?Math.atan2(p.y-baseY,p.x-e.x):(opts.dir===undefined?Math.atan2(p.y-baseY,p.x-e.x):opts.dir);
    const ang=baseDir+rnd(-spread,spread), sp=rnd(opts.speedMin===undefined?140:opts.speedMin,opts.speedMax===undefined?320:opts.speedMax)*(1+stat.rage*.12);
    const mat=box[7]||opts.mat||'stone', blend=opts.blend||((mat==='glass'||mat==='spark')?'add':undefined);
    fxAddCubeParticle(p.x+rnd(-scatter,scatter),p.y+rnd(-scatter,scatter),box[6],rnd(opts.sizeMin===undefined?5:opts.sizeMin,opts.sizeMax===undefined?11:opts.sizeMax),{
      vx:Math.cos(ang)*sp,
      vy:Math.sin(ang)*sp-rnd(0,opts.lift===undefined?18:opts.lift),
      life:rnd(opts.lifeMin===undefined?.72:opts.lifeMin,opts.lifeMax===undefined?1.18:opts.lifeMax),
      z:opts.z||0,
      vz:rnd(opts.vzMin===undefined?150:opts.vzMin,opts.vzMax===undefined?340:opts.vzMax),
      grav:opts.grav===undefined?940:opts.grav,
      rot:rnd(0,TAU),
      vr:rnd(-(opts.spin||18),opts.spin||18),
      drag:opts.drag,
      mat,
      bounce:opts.bounce===undefined?.34:opts.bounce,
      friction:opts.friction===undefined?.66:opts.friction,
      bounces:opts.bounces===undefined?1:opts.bounces,
      blend,
      hot:opts.hot||mat==='fire'||mat==='spark'
    });
  }
  return plan.length;
}
function bossAura(e,dt){
  const k=e.king, stat=bossFxPhaseStats(e), q=FX.q, phaseCol=e.ai.formColor||k.glow, rate=r=>Math.random()<dt*r*q;
  if(rate(12+stat.phase*5)){
    const a=rnd(0,TAU), d=e.r*rnd(1.05,1.55), px=e.x+Math.cos(a)*d, py=e.y+Math.sin(a)*d*.72;
    fxAddCubeParticle(px,py,phaseCol,rnd(4,8)*(1+stat.rage*.12),{
      vx:-Math.sin(a)*rnd(40,120),vy:Math.cos(a)*rnd(25,110),z:rnd(0,18),vz:rnd(30,120),
      grav:260,life:rnd(.38,.7),mat:stat.phase>=3?'spark':'glass',bounce:0,friction:.58,bounces:0,blend:'add',hot:stat.phase>=3
    });
  }
  const sp=()=>({x:e.x+rnd(-e.r,e.r)*.8,y:e.y+rnd(-e.r,e.r)*.72});
  switch(k.id){
    case 'crane':
      if(rate(8)) fxAddCubeParticle(e.x+rnd(-e.r*.9,e.r*.9),e.y+e.r*.95,'#9b7a5a',rnd(5,9),{vx:rnd(-40,40),vy:rnd(-30,10),life:rnd(.55,.9),z:0,vz:rnd(20,80),grav:680,mat:'wood',bounce:.24,friction:.7,bounces:1});
      if(rate(4)) fxAddCubeParticle(e.x+rnd(-e.r*.6,e.r*.6),e.y+rnd(-e.r*.2,e.r*.3),'#e4d2b6',rnd(4,7),{vx:rnd(-20,20),vy:rnd(-40,20),z:rnd(4,14),vz:rnd(20,90),grav:520,life:rnd(.6,.95),mat:'bone',bounce:.18,friction:.72,bounces:1});
      if(stat.hurt>.42&&rate(5)) fxAddCubeParticle(e.x+rnd(-e.r*.45,e.r*.45),e.y+rnd(-e.r*.2,e.r*.18),pick(['#ff9a5a','#d8c3a1','#7c5a39']),rnd(4,8),{vx:rnd(-35,35),vy:rnd(-70,-5),z:rnd(2,16),vz:rnd(20,90),grav:280,life:rnd(.45,.78),mat:stat.hurt>.7?'fire':'bone',blend:stat.hurt>.7?'add':undefined,bounce:0,bounces:0,hot:stat.hurt>.7});
      break;
    case 'mother':
      if(rate(10)) fxAddCubeParticle(e.x+rnd(-e.r*.55,e.r*.55),e.y+rnd(-e.r*.2,e.r*.8),'#ff9ec4',rnd(4,8),{vx:rnd(-20,20),vy:rnd(-60,-10),z:rnd(0,14),vz:rnd(20,90),grav:180,life:rnd(.7,1.15),mat:'slime',blend:'add',bounce:0,bounces:0});
      if(rate(8)) fxAddCubeParticle(e.x+rnd(-e.r*.75,e.r*.75),e.y+rnd(-e.r*.65,e.r*.1),'#ffe5f1',rnd(3,6),{vx:rnd(-35,35),vy:rnd(-45,10),z:rnd(0,12),vz:rnd(10,70),grav:120,life:rnd(.8,1.25),mat:'glass',blend:'add',bounce:0,bounces:0});
      if(rate(6+stat.phase*2)) fxAddCubeParticle(e.x+rnd(-e.r*.42,e.r*.42),e.y+rnd(-e.r*.05,e.r*.88),pick(['#fff5fb','#ffd5e6','#ffb6d1']),rnd(3.5,6.8),{vx:rnd(-22,22),vy:rnd(20,90),z:rnd(0,10),vz:rnd(5,45),grav:260,life:rnd(.5,.9),mat:Math.random()<.55?'slime':'glass',blend:Math.random()<.55?'add':undefined,bounce:.1,friction:.68,bounces:0});
      break;
    case 'toxin':
      if(rate(12)) fxAddCubeParticle(e.x+rnd(-e.r*.8,e.r*.8),e.y+rnd(-e.r*.45,e.r*.6),pick(['#b6ff62','#dfff8b','#6f8b32']),rnd(4,8),{vx:rnd(-35,35),vy:rnd(-40,10),z:rnd(0,14),vz:rnd(10,90),grav:140,life:rnd(.75,1.2),mat:Math.random()<.65?'slime':'leaf',blend:'add',bounce:0,bounces:0});
      if(rate(5+stat.phase*2)) fxAddCubeParticle(e.x+rnd(-e.r*.55,e.r*.55),e.y+rnd(-e.r*.15,e.r*.35),pick(['#648f3b','#86b245','#2e5f24']),rnd(4,7.5),{vx:rnd(-18,18),vy:rnd(-24,18),z:rnd(0,12),vz:rnd(0,40),grav:90,life:rnd(.85,1.3),mat:'leaf',bounce:0,bounces:0});
      break;
    case 'queen':
      if(rate(12)) fxAddCubeParticle(e.x+rnd(-e.r*.7,e.r*.7),e.y+rnd(-e.r*.45,e.r*.75),pick(['#7f0f12','#b71c1c','#ff365e']),rnd(4,8),{vx:rnd(-35,35),vy:rnd(-55,40),z:rnd(0,16),vz:rnd(10,100),grav:360,life:rnd(.55,.95),mat:Math.random()<.35?'glass':'slime',blend:'add',bounce:.12,bounces:0});
      if(rate(7)&&blood.length<500*q) blood.push({...sp(),vx:rnd(-35,35),vy:rnd(18,75),life:.7,max:.7,r:rnd(1.8,3),color:pick(['#7f0f12','#b71c1c','#ff365e']),grav:420});
      if(rate(6+stat.phase*2)) fxAddCubeParticle(e.x+rnd(-e.r*.34,e.r*.34),e.y+rnd(-e.r*.1,e.r*.24),pick(['#ff7b9e','#ff365e','#ffffff']),rnd(4,7.2),{vx:rnd(-18,18),vy:rnd(-40,24),z:rnd(6,18),vz:rnd(10,60),grav:160,life:rnd(.48,.82),mat:'glass',blend:'add',bounce:0,bounces:0});
      break;
    case 'mutant':
      if(rate(15)) fxAddCubeParticle(e.x+rnd(-e.r*.9,e.r*.9),e.y+rnd(-e.r*.8,e.r*.75),pick(['#e040fb','#40c4ff','#69f0ae','#ffea00','#ff5252']),rnd(4,8),{vx:rnd(-90,90),vy:rnd(-90,90),z:rnd(0,18),vz:rnd(30,150),grav:320,life:rnd(.4,.8),mat:pick(['glass','slime','wool','metal']),blend:Math.random()<.6?'add':undefined,bounce:.16,friction:.64,bounces:0});
      if(rate(7+stat.phase*3)) fxAddCubeParticle(e.x+rnd(-e.r*.5,e.r*.5),e.y+rnd(-e.r*.25,e.r*.4),phaseCol,rnd(4,8),{vx:rnd(-55,55),vy:rnd(-65,65),z:rnd(0,18),vz:rnd(10,90),grav:240,life:rnd(.45,.82),mat:pick(['glass','slime','wool','metal']),blend:'add',bounce:0,bounces:0});
      break;
    case 'god':
      if(rate(12)) fxAddCubeParticle(e.x+rnd(-e.r,e.r),e.y+rnd(-e.r*.7,e.r*.8),pick(['#ffe082','#ffffff','#bbdefb']),rnd(4,7),{vx:rnd(-30,30),vy:rnd(-80,20),z:rnd(0,18),vz:rnd(20,120),grav:220,life:rnd(.55,1.02),mat:Math.random()<.5?'spark':'glass',blend:'add',bounce:0,bounces:0});
      if(rate(4)&&bolts.length<34){ const a=rnd(0,TAU), b=a+rnd(-.7,.7);
        bolts.push({pts:[{x:e.x+Math.cos(a)*e.r*.95,y:e.y+Math.sin(a)*e.r*.75},{x:e.x+Math.cos(b)*e.r*1.7,y:e.y+Math.sin(b)*e.r*1.35}],life:.14,max:.14,width:2.2,color:'#bbdefb',amp:10}); }
      if(rate(6+stat.phase*2)) fxAddCubeParticle(e.x+rnd(-e.r*.42,e.r*.42),e.y+rnd(-e.r*.05,e.r*.28),pick(['#ffe082','#fff7c2','#8ed4ff']),rnd(4,7.5),{vx:rnd(-24,24),vy:rnd(-32,28),z:rnd(10,22),vz:rnd(18,70),grav:140,life:rnd(.5,.92),mat:Math.random()<.55?'spark':'glass',blend:'add',bounce:0,bounces:0,hot:true});
      break;
    case 'plague':
      if(rate(11)) fxAddCubeParticle(e.x+rnd(-e.r*.8,e.r*.8),e.y+rnd(-e.r*.4,e.r*.8),pick(['#c6ff4a','#dcff69','#6e8d28']),rnd(4,8),{vx:rnd(-28,28),vy:rnd(-48,12),z:rnd(0,16),vz:rnd(10,80),grav:160,life:rnd(.7,1.15),mat:Math.random()<.6?'slime':'leaf',blend:Math.random()<.5?'add':undefined,bounce:0,bounces:0});
      if(rate(5+stat.phase*2)) fxAddCubeParticle(e.x+rnd(-e.r*.48,e.r*.48),e.y+rnd(-e.r*.08,e.r*.42),pick(['#dcff69','#f4ffbf','#7b992d']),rnd(4,7.4),{vx:rnd(-20,20),vy:rnd(12,85),z:rnd(0,10),vz:rnd(5,35),grav:260,life:rnd(.5,.86),mat:Math.random()<.7?'slime':'leaf',blend:Math.random()<.35?'add':undefined,bounce:.12,friction:.68,bounces:0});
      break;
    case 'storm':
      if(rate(8)) fxAddCubeParticle(e.x+rnd(-e.r*.95,e.r*.95),e.y+rnd(-e.r*.8,e.r*.6),pick(['#e1f5fe','#b3e5fc','#7fb4ff']),rnd(4,8),{vx:rnd(-75,75),vy:rnd(-55,55),z:rnd(0,20),vz:rnd(30,150),grav:240,life:rnd(.45,.82),mat:'spark',blend:'add',bounce:0,bounces:0,hot:true});
      if(rate(4)&&bolts.length<34){ const a=rnd(0,TAU), a2=a+rnd(-.9,.9);
        bolts.push({pts:[{x:e.x+Math.cos(a)*e.r*.9,y:e.y+Math.sin(a)*e.r*.7},{x:e.x+Math.cos(a2)*e.r*1.85,y:e.y+Math.sin(a2)*e.r*1.4}],life:.14,max:.14,width:2.4,color:'#b3e5fc',amp:12}); }
      if(rate(6+stat.phase*2)) fxAddCubeParticle(e.x+rnd(-e.r*.66,e.r*.66),e.y+rnd(-e.r*.48,e.r*.18),pick(['#dff4ff','#8ec7ff','#607dff']),rnd(4,7.4),{vx:rnd(-28,28),vy:rnd(-14,24),z:rnd(0,12),vz:rnd(0,36),grav:90,life:rnd(.72,1.1),mat:Math.random()<.5?'wool':'glass',blend:Math.random()<.32?'add':undefined,bounce:0,bounces:0});
      break;
  }
  if(stat.phase>=3&&rate(7+stat.hurt*10)) fxAddCubeParticle(e.x+rnd(-e.r*.7,e.r*.7),e.y+rnd(-e.r*.55,e.r*.6),'#ff3d2e',rnd(5,9),{vx:rnd(-45,45),vy:rnd(-110,-15),z:rnd(0,14),vz:rnd(10,80),grav:260,life:rnd(.4,.72),mat:'fire',blend:'add',bounce:0,bounces:0,hot:true});
}
function fxBossFall(e){
  const col=e.ai&&e.ai.formColor||e.king.glow;
  if(Math.random()<.75) fxAddCubeParticle(e.x+rnd(-e.r*.55,e.r*.55),e.y-e.r*rnd(.25,.85),pick([col,e.king.body,'#ffffff']),rnd(5,10),{
    vx:rnd(-60,60),vy:rnd(-180,-70),z:rnd(10,36),vz:rnd(80,200),grav:620,life:rnd(.38,.72),mat:Math.random()<.55?'glass':'metal',blend:Math.random()<.45?'add':undefined,bounce:0,bounces:0
  });
  if(Math.random()<.45) addP({x:e.x+rnd(-e.r*.8,e.r*.8),y:e.y+e.r*.92,vx:rnd(-24,24),vy:rnd(-26,8),life:.8,r:rnd(6,12),r1:rnd(16,28),color:'#6b5a48',kind:'smoke',drag:1.2});
  if(Math.random()<.35&&bolts.length<28) bolts.push({pts:[{x:e.x+rnd(-e.r,e.r),y:e.y-e.r*3.2},{x:e.x+rnd(-e.r*.6,e.r*.6),y:e.y}],life:.1,max:.1,width:2,color:col,amp:14});
  if(Math.random()<.14) fxSpawnStepRing(e.x,e.y+e.r*.86,col,e.r*.16,e.r*.95,.18,5,e.king.id==='crane'?'wood':'metal');
}
function fxBossEntrance(e){
  const k=e.king, col=e.ai&&e.ai.formColor||k.glow;
  shake(30); slowmo(.45,.3); FX.zoom=Math.max(FX.zoom,.01);
  screenFlash(hexRgb(col),.55);
  fxSpawnStepRing(e.x,e.y+e.r*.38,col,e.r*.35,e.r*3.7,.68,10,'metal');
  for(let i=0;i<4;i++) rings.push({x:e.x,y:e.y+e.r*.4,r:e.r*.45,vr:420+i*240,color:i%2?col:'#ffffff',life:.78+i*.08,max:.78+i*.08,width:13-i*2,decel:1.6});
  explosion(e.x,e.y,col,3.4);
  bossFxVoxelBurst(e,{maxPieces:44,sizeMin:5,sizeMax:11.5,speedMin:150,speedMax:360,scatter:e.r*.14,lifeMin:.78,lifeMax:1.24,vzMin:170,vzMax:360,grav:940,lift:24,bounce:.32,friction:.68,bounces:1});
  bloodBurst(e.x,e.y+e.r*.28,4,'#8e0000');
  for(let i=0;i<Math.ceil(16*FX.q);i++) fxAddCubeParticle(e.x+rnd(-e.r*.7,e.r*.7),e.y+e.r*.72,pick(['#6b5a48',k.body,col]),rnd(5,10),{
    vx:rnd(-180,180),vy:rnd(-180,20),z:0,vz:rnd(30,140),grav:720,life:rnd(.55,1.05),mat:i%3?'stone':'metal',bounce:.22,friction:.7,bounces:1
  });
  addCracks(e.x,e.y+e.r*.4,e.r*4.2,13,16); decalScorch(e.x,e.y,e.r*2.3); decalCrater(e.x,e.y,e.r*.45);
  fxLater(.12,()=>{ fxSpawnStepRing(e.x,e.y,col,e.r*.7,e.r*4.2,.42,9,k.id==='mother'?'slime':'metal'); explosion(e.x,e.y,fxMixColor(col,'#ffffff',.28),2.1); });
  fxLater(.34,()=>{ for(let i=0;i<Math.ceil(12*FX.q);i++) fxAddCubeParticle(e.x+rnd(-e.r*.9,e.r*.9),e.y+rnd(-e.r*.15,e.r*.85),pick([col,k.body,'#ffffff']),rnd(4,8),{vx:rnd(-120,120),vy:rnd(-70,90),z:rnd(0,16),vz:rnd(10,80),grav:320,life:rnd(.45,.9),mat:i%2?'metal':'glass',blend:i%3===0?'add':undefined,bounce:.12,friction:.7,bounces:0}); });
  fxBossIdentity(e);
}
/* 每位蚊王独有的登场标志性演出 */
function fxBossIdentity(e){
  const k=e.king, col=e.ai&&e.ai.formColor||k.glow;
  switch(k.id){
    case 'crane':
      for(let i=0;i<4;i++) rings.push({x:e.x,y:e.y,r:e.r*.9,vr:360+i*140,color:'#c3a77a',life:.72,max:.72,width:7,decel:2});
      for(let i=0;i<14;i++) fxAddCubeParticle(e.x+rnd(-e.r,e.r),e.y+e.r*.85,pick(['#6b4b31','#c8b08b','#e4d2b6']),rnd(5,9),{vx:rnd(-140,140),vy:rnd(-180,-20),z:0,vz:rnd(30,110),grav:760,life:rnd(.7,1.1),mat:i%2?'wood':'bone',bounce:.2,friction:.72,bounces:1});
      break;
    case 'mother':
      for(let i=0;i<Math.ceil(28*FX.q);i++) fxAddCubeParticle(e.x+rnd(-e.r,e.r),e.y+rnd(-e.r*.25,e.r*.4),pick(['#ff9ec4','#ffe5f1','#ffcae0']),rnd(4,8),{vx:rnd(-70,70),vy:rnd(-240,-50),z:rnd(0,18),vz:rnd(20,90),grav:140,life:rnd(.95,1.45),mat:i%3?'slime':'glass',blend:'add',bounce:0,bounces:0});
      break;
    case 'toxin':
      for(let i=0;i<Math.ceil(20*FX.q);i++) fxAddCubeParticle(e.x+rnd(-e.r,e.r),e.y+rnd(-e.r*.45,e.r*.45),pick(['#4fae3a','#b6ff62','#6f8b32']),rnd(5,10),{vx:rnd(-110,110),vy:rnd(-80,20),z:rnd(0,14),vz:rnd(10,80),grav:180,life:rnd(1,1.55),mat:i%3?'slime':'leaf',blend:i%2?'add':undefined,bounce:0,bounces:0});
      break;
    case 'queen':
      for(let i=0;i<4;i++) rings.push({x:e.x,y:e.y,r:e.r*.55,vr:300+i*150,color:i%2?'#8e0000':'#ff365e',life:.9,max:.9,width:16-i*3,decel:2});
      for(let i=0;i<Math.ceil(18*FX.q);i++) fxAddCubeParticle(e.x+rnd(-e.r*.65,e.r*.65),e.y+rnd(-e.r*.4,e.r*.55),pick(['#7f0f12','#b71c1c','#ff365e']),rnd(4,8),{vx:rnd(-130,130),vy:rnd(-150,80),z:rnd(0,16),vz:rnd(20,120),grav:420,life:rnd(.7,1.15),mat:i%3?'slime':'glass',blend:'add',bounce:.12,bounces:0});
      break;
    case 'mutant':
      bossFxVoxelBurst(e,{maxPieces:34,sizeMin:4.5,sizeMax:9.5,speedMin:180,speedMax:360,scatter:e.r*.08,lifeMin:.5,lifeMax:.86,vzMin:90,vzMax:240,grav:720,lift:18,bounce:.18,friction:.64,bounces:0,blend:'add'});
      break;
    case 'god':
      fxSpawnStepRing(e.x,e.y,'#ffe082',e.r*.4,e.r*2.9,.62,8,'glass');
      for(let i=0;i<8;i++) bolts.push({pts:[{x:e.x+Math.cos(i*TAU/8)*e.r*3.5,y:e.y+Math.sin(i*TAU/8)*e.r*3.5},{x:e.x,y:e.y}],life:.5,max:.5,width:4,color:'#bbdefb',amp:6});
      for(let i=0;i<16;i++) fxAddCubeParticle(e.x+Math.cos(i*TAU/16)*e.r*1.35,e.y+Math.sin(i*TAU/16)*e.r*.92,'#ffe082',rnd(4,7),{vx:Math.cos(i*TAU/16)*rnd(70,180),vy:Math.sin(i*TAU/16)*rnd(40,150),z:rnd(6,24),vz:rnd(20,90),grav:180,life:rnd(.65,1.1),mat:i%2?'glass':'spark',blend:'add',bounce:0,bounces:0});
      break;
    case 'plague':
      for(let i=0;i<Math.ceil(26*FX.q);i++) fxAddCubeParticle(e.x+rnd(-e.r,e.r),e.y+rnd(-e.r*.5,e.r*.5),pick(['#c6ff4a','#dcff69','#6e8d28','#3f521c']),rnd(4,9),{vx:rnd(-180,180),vy:rnd(-180,50),z:rnd(0,18),vz:rnd(20,110),grav:220,life:rnd(.85,1.35),mat:i%3?'slime':'leaf',blend:i%2?'add':undefined,bounce:0,bounces:0});
      break;
    case 'storm':
      for(let i=0;i<10;i++) bolts.push({pts:[{x:e.x+rnd(-300,300),y:e.y-520},{x:e.x+rnd(-260,260),y:e.y+rnd(-40,160)}],life:.35,max:.35,width:4,color:'#e1f5fe',amp:30});
      for(let i=0;i<Math.ceil(24*FX.q);i++) fxAddCubeParticle(e.x+rnd(-e.r,e.r),e.y+rnd(-e.r*.7,e.r*.35),pick(['#e1f5fe','#b3e5fc','#7fb4ff']),rnd(4,8),{vx:rnd(-170,170),vy:rnd(-170,90),z:rnd(0,20),vz:rnd(25,120),grav:240,life:rnd(.5,.92),mat:'spark',blend:'add',bounce:0,bounces:0,hot:true});
      break;
  }
  fxLater(.18,()=>fxSpawnStepRing(e.x,e.y,fxMixColor(col,'#ffffff',.2),e.r*.48,e.r*2.35,.34,7,k.id==='mother'?'slime':k.id==='toxin'||k.id==='plague'?'leaf':'glass'));
}
function fxBossPhase(e,ph){
  const k=e.king, col=ph===3?'#ff3d2e':(e.ai&&e.ai.formColor)||k.glow;
  shake(26); slowmo(.35,.4); screenFlash(ph===2?hexRgb(col):'255,60,40',.42);
  sound.play('warning'); sound.play('boom');
  fxSpawnStepRing(e.x,e.y,col,e.r*.45,e.r*3.1,.5,8,ph===3?'metal':'glass');
  for(let i=0;i<3;i++) rings.push({x:e.x,y:e.y,r:e.r*.8,vr:520+i*220,color:i%2?'#ffffff':col,life:.7,max:.7,width:10-i*2,decel:1.8});
  bloodBurst(e.x,e.y,3,'#8e0000'); explosion(e.x,e.y,col,2.8);
  bossFxVoxelBurst(e,{maxPieces:30+ph*6,sizeMin:4.5,sizeMax:10.5,speedMin:150,speedMax:330,scatter:e.r*.1,lifeMin:.65,lifeMax:1.02,vzMin:120,vzMax:280,grav:920,lift:18,bounce:.26,friction:.66,bounces:1,blend:ph===3?'add':undefined,hot:ph===3});
  addCracks(e.x,e.y,e.r*3.2,8+ph*2,12);
  fxLater(.16,()=>{ fxSpawnStepRing(e.x,e.y,ph===3?'#ffd54f':'#ffffff',e.r*.6,e.r*3.85,.36,8,ph===3?'spark':'glass'); explosion(e.x,e.y,ph===3?'#ff7043':col,1.9); });
}
function fxSlam(from,e,R){
  const k=e.king, col=e.ai&&e.ai.formColor||k.glow;
  shake(22); screenFlash(hexRgb(col),.24); sound.play('boom');
  bolts.push({pts:[{x:from.x,y:from.y},{x:e.x,y:e.y}],life:.2,max:.2,width:6,color:col,amp:4});
  fxSpawnStepRing(e.x,e.y,col,e.r*.35,R*1.15,.42,10,'metal');
  for(let i=0;i<3;i++) rings.push({x:e.x,y:e.y,r:e.r*.35+i*e.r*.22,vr:R/.26+i*85,color:i%2?col:'#ffffff',life:.38+i*.06,max:.38+i*.06,width:11-i*2,decel:2});
  explosion(e.x,e.y,col,2.3); addCracks(e.x,e.y,R*1.15,10,10); decalCrater(e.x,e.y,R*.38);
  bossFxVoxelBurst(e,{maxPieces:18,sizeMin:5,sizeMax:9.5,speedMin:130,speedMax:280,scatter:R*.08,lifeMin:.58,lifeMax:.92,vzMin:100,vzMax:220,grav:900,lift:14,bounce:.24,friction:.7,bounces:1,dir:Math.atan2(e.y-from.y,e.x-from.x),radial:false,spread:1.2});
  for(let i=0;i<Math.ceil(18*FX.q);i++) addP({x:e.x+rnd(-R,R)*.52,y:e.y+rnd(-R,R)*.3,vx:rnd(-70,70),vy:rnd(-120,-30),life:.85,r:10,r1:30,color:'#6b5a48',kind:'smoke',drag:1.4});
  fxLater(.12,()=>fxSpawnStepRing(e.x,e.y,fxMixColor(col,'#ffffff',.2),R*.42,R*1.36,.24,8,k.id==='crane'?'stone':'metal'));
}
function fxArenaLock(k){
  const col=k&&k.glow?k.glow:'#ffffff';
  FX.arenaT=1; screenFlash('255,255,255',.8);
  for(let i=0;i<Math.ceil(46*FX.q);i++) fxAddCubeParticle(rnd(view.x,view.x+W),view.y+rnd(-40,20),pick([col,'#ffffff','#6b5a48']),rnd(4,8),{
    vx:rnd(-35,35),vy:rnd(140,380),z:rnd(0,20),vz:rnd(10,70),grav:720,life:rnd(.85,1.55),mat:i%3===0?'spark':'metal',blend:i%3===0?'add':undefined,bounce:.18,friction:.72,bounces:1
  });
  for(let i=0;i<Math.ceil(18*FX.q);i++) addP({x:rnd(view.x,view.x+W),y:view.y-20,vx:rnd(-40,40),vy:rnd(140,420),life:rnd(.9,1.8),r:rnd(4,9),r1:rnd(10,22),color:'#6b5a48',kind:'smoke'});
  fxLater(.22,()=>fxSpawnStepRing(view.x+W/2,view.y+H/2,col,Math.min(W,H)*.28,Math.min(W,H)*.62,.48,10,'metal'));
}
function fxCloneSpawn(c,boss){
  const col=c.spore?'#c6ff4a':boss.king.glow, mat=c.spore?'slime':'glass';
  rings.push({x:c.x,y:c.y,r:c.r*.4,vr:320,color:col,life:.4,max:.4,width:5,decel:3});
  fxSpawnStepRing(c.x,c.y,col,c.r*.28,c.r*1.7,.32,6,mat);
  for(let i=0;i<Math.ceil(14*FX.q);i++) fxAddCubeParticle(c.x,c.y,col,rnd(4,7),{vx:rnd(-260,260),vy:rnd(-220,220),z:rnd(0,16),vz:rnd(20,120),grav:260,life:rnd(.35,.72),mat,blend:'add',bounce:0,bounces:0});
  bolts.push({pts:[{x:boss.x,y:boss.y},{x:c.x,y:c.y}],life:.3,max:.3,width:3,color:col,amp:16});
  screenFlash(hexRgb(col),.12);
  fxLater(.08,()=>fxSpawnStepRing(c.x,c.y,'#ffffff',c.r*.42,c.r*2.2,.24,6,mat));
}
function fxCloneDeath(c){
  const col=c.spore?'#c6ff4a':c.king.glow;
  explosion(c.x,c.y,col,1.8);
  fxSpawnStepRing(c.x,c.y,col,c.r*.25,c.r*1.85,.34,6,c.spore?'slime':'glass');
  bossFxVoxelBurst(c,{maxPieces:c.spore?16:12,sizeMin:4,sizeMax:7.5,speedMin:130,speedMax:260,scatter:c.r*.08,lifeMin:.42,lifeMax:.76,vzMin:80,vzMax:180,grav:560,lift:10,bounce:.16,friction:.7,bounces:0,blend:'add'});
  rings.push({x:c.x,y:c.y,r:c.r*.5,vr:340,color:'#ffffff',life:.4,max:.4,width:5,decel:3});
  fxLater(.1,()=>explosion(c.x,c.y,fxMixColor(col,'#ffffff',.28),1.1));
}
function fxEggHatch(egg){
  rings.push({x:egg.x,y:egg.y,r:egg.r*.5,vr:260,color:'#ff9ec4',life:.4,max:.4,width:4,decel:3});
  fxSpawnStepRing(egg.x,egg.y,'#ffb3d1',egg.r*.2,egg.r*1.55,.3,5,'slime');
  bloodBurst(egg.x,egg.y,.8,'#ffb3d1');
  for(let i=0;i<Math.ceil(18*FX.q);i++) fxAddCubeParticle(egg.x,egg.y,pick(['#ffb3d1','#ffe0ec','#fff5fb']),rnd(3.8,7.2),{vx:rnd(-180,180),vy:rnd(-220,20),z:rnd(0,14),vz:rnd(10,90),grav:520,life:rnd(.5,.86),mat:i%3?'slime':'glass',blend:i%2?'add':undefined,bounce:.16,friction:.68,bounces:0});
  fxLater(.08,()=>fxSpawnStepRing(egg.x,egg.y,'#fff5fb',egg.r*.45,egg.r*2.1,.24,5,'glass'));
}
function fxMetamorph(e,f){
  shake(18); screenFlash(hexRgb(f.color),.52); slowmo(.42,.38); sound.play('warning');
  fxSpawnStepRing(e.x,e.y,f.color,e.r*.38,e.r*2.8,.48,8,'glass');
  for(let i=0;i<3;i++) rings.push({x:e.x,y:e.y,r:e.r*.55,vr:480+i*200,color:i%2?'#ffffff':f.color,life:.6,max:.6,width:10-i*2,decel:2});
  bossFxVoxelBurst(e,{maxPieces:36,sizeMin:4.5,sizeMax:9.5,speedMin:190,speedMax:420,scatter:e.r*.1,lifeMin:.48,lifeMax:.92,vzMin:120,vzMax:280,grav:860,lift:18,bounce:.18,friction:.64,bounces:0,blend:'add'});
  for(let i=0;i<Math.ceil(20*FX.q);i++) fxAddCubeParticle(e.x,e.y,pick([f.color,'#ffffff','#ffea00','#40c4ff','#69f0ae']),rnd(4,8),{vx:rnd(-420,420),vy:rnd(-420,420),z:rnd(0,18),vz:rnd(20,120),grav:280,life:rnd(.48,.86),mat:pick(['glass','slime','wool','metal']),blend:'add',bounce:0,bounces:0});
  explosion(e.x,e.y,f.color,2.5);
  fxLater(.12,()=>fxSpawnStepRing(e.x,e.y,fxMixColor(f.color,'#ffffff',.2),e.r*.55,e.r*3.35,.34,8,'spark'));
  fxLater(.28,()=>explosion(e.x,e.y,fxMixColor(f.color,'#ffffff',.12),1.7));
}
function fxReviveStart(e){
  const k=e.king, col=e.ai&&e.ai.formColor||k.glow;
  shake(24); slowmo(1.1,.2); screenFlash('255,255,255',.7); sound.play('boom'); sound.play('thunder');
  explosion(e.x,e.y,col,3.5); bloodBurst(e.x,e.y,4,'#8e0000');
  fxSpawnStepRing(e.x,e.y,col,e.r*.42,e.r*3.15,.62,9,k.traits.reviveMode==='split'?'slime':'glass');
  for(let i=0;i<4;i++) rings.push({x:e.x,y:e.y,r:e.r*.56,vr:520+i*220,color:i%2?col:'#ffffff',life:.8,max:.8,width:12-i*2,decel:1.8});
  bossFxVoxelBurst(e,{maxPieces:42,sizeMin:5,sizeMax:11,speedMin:160,speedMax:380,scatter:e.r*.12,lifeMin:.72,lifeMax:1.28,vzMin:160,vzMax:340,grav:920,lift:20,bounce:.28,friction:.68,bounces:1,blend:k.traits.reviveMode==='split'?'add':undefined});
  addCracks(e.x,e.y,e.r*3.1,10,14);
  fxLater(.18,()=>fxSpawnStepRing(e.x,e.y,'#ffffff',e.r*.6,e.r*3.7,.4,9,k.traits.reviveMode==='split'?'slime':'glass'));
}
function fxReviveTick(e){
  const k=e.king, a=rnd(0,TAU), R=e.r*rnd(1.8,3), col=e.ai&&e.ai.formColor||k.glow;
  fxAddCubeParticle(e.x+Math.cos(a)*R,e.y+Math.sin(a)*R,pick([col,'#ffffff','#ffd54f']),rnd(4,8),{
    vx:-Math.cos(a)*R*2.1,vy:-Math.sin(a)*R*2.1,z:rnd(0,16),vz:rnd(10,80),grav:220,life:rnd(.34,.56),mat:Math.random()<.5?'glass':'spark',blend:'add',bounce:0,bounces:0
  });
  if(Math.random()<.06&&bolts.length<30) bolts.push({pts:[{x:e.x+Math.cos(a)*R,y:e.y+Math.sin(a)*R},{x:e.x,y:e.y}],life:.14,max:.14,width:2.4,color:col,amp:12});
}
function fxReviveEnd(e){
  const k=e.king, col=e.ai&&e.ai.formColor||k.glow;
  shake(30); slowmo(.9,.22); screenFlash('255,255,255',.9); sound.play('boom'); sound.play('thunder');
  explosion(e.x,e.y,'#ffffff',4.6);
  fxSpawnStepRing(e.x,e.y,'#ffffff',e.r*.46,e.r*3.45,.68,10,'glass');
  for(let i=0;i<5;i++) rings.push({x:e.x,y:e.y,r:e.r*.5,vr:560+i*200,color:i%2?col:'#ffffff',life:.9,max:.9,width:14-i*2,decel:1.6});
  bossFxVoxelBurst(e,{maxPieces:52,sizeMin:5.5,sizeMax:12,speedMin:190,speedMax:420,scatter:e.r*.14,lifeMin:.78,lifeMax:1.35,vzMin:170,vzMax:380,grav:940,lift:24,bounce:.34,friction:.68,bounces:1,blend:'add',hot:true});
  addCracks(e.x,e.y,e.r*3.5,12,16);
  fxLater(.18,()=>{ fxSpawnStepRing(e.x,e.y,col,e.r*.72,e.r*4.15,.44,10,'spark'); explosion(e.x,e.y,col,2.3); });
}
function fxZoneBlast(z){
  const col=z.kind==='toxic'?'#9cff57':z.kind==='storm'?'#b3e5fc':'#ffe9a6';
  shake(18); screenFlash(hexRgb(col),.55); sound.play('boom'); sound.play('thunder');
  for(let i=0;i<7&&bolts.length<40;i++){ const x=rnd(view.x,view.x+W); bolts.push({pts:[{x:x+rnd(-60,60),y:view.y-20},{x,y:rnd(view.y+H*.3,view.y+H)}],life:.35,max:.35,width:5,color:col,amp:40}); }
  for(const c of z.circles){
    rings.push({x:c.x,y:c.y,r:c.r,vr:0,color:col,life:.5,max:.5,width:6});
    fxSpawnStepRing(c.x,c.y,col,c.r*.62,c.r*1.12,.4,8,z.kind==='storm'?'glass':z.kind==='toxic'?'slime':'metal');
    for(let i=0;i<12;i++){
      const a=i*TAU/12, px=c.x+Math.cos(a)*c.r*.82, py=c.y+Math.sin(a)*c.r*.82;
      fxAddCubeParticle(px,py,pick([col,'#ffffff']),rnd(4,8),{vx:Math.cos(a)*rnd(110,240),vy:Math.sin(a)*rnd(110,240),z:rnd(0,16),vz:rnd(10,90),grav:260,life:rnd(.38,.74),mat:z.kind==='storm'?'spark':'glass',blend:'add',bounce:0,bounces:0,hot:z.kind==='storm'});
    }
    fxLater(.12,()=>fxSpawnStepRing(c.x,c.y,fxMixColor(col,'#ffffff',.2),c.r*.86,c.r*1.42,.28,8,z.kind==='storm'?'spark':z.kind==='toxic'?'slime':'metal'));
  }
}
function fxBossDeath(e){
  const k=e.king, col=e.ai&&e.ai.formColor||k.glow;
  shake(32); slowmo(1.1,.22); screenFlash('255,230,170',.62); FX.zoom=.01;
  sound.play('boom'); sound.play('thunder');
  fxSpawnStepRing(e.x,e.y,'#ffd54f',e.r*.45,e.r*3.55,.58,10,'metal');
  for(let i=0;i<4;i++) rings.push({x:e.x,y:e.y,r:e.r*(.3+i*.25),vr:360+i*200,color:i%2?col:'#ffd54f',life:.9,max:.9,width:10-i*2,decel:2});
  bossFxVoxelBurst(e,{maxPieces:68,sizeMin:5.5,sizeMax:12.5,speedMin:180,speedMax:420,scatter:e.r*.16,lifeMin:.86,lifeMax:1.42,vzMin:180,vzMax:420,grav:960,lift:28,bounce:.4,friction:.68,bounces:2});
  for(let n=0;n<7;n++) fxLater(n*.16,()=>{ const x=e.x+rnd(-e.r,e.r)*1.1, y=e.y+rnd(-e.r,e.r)*1.1;
    explosion(x,y,pick([col,'#ffd54f','#ff7043']),2.2); bloodBurst(x,y,2.2,'#8e0000');
    fxBurstCubes(x,y,0,10,6,11,Math.PI,140,320,[k.body,col,'#ffd54f'],{
      radial:true,scatter:e.r*.15,lifeMin:.75,lifeMax:1.22,vzMin:160,vzMax:360,grav:940,lift:24,
      mat:'metal',bounce:.38,friction:.68,bounces:1,spin:18,hot:true
    });
    shake(14);
  });
  fxLater(1.2,()=>{ explosion(e.x,e.y,'#ffffff',4.1); screenFlash('255,255,255',.72);
    bossFxVoxelBurst(e,{maxPieces:54,sizeMin:6,sizeMax:12.8,speedMin:220,speedMax:480,scatter:e.r*.18,lifeMin:.9,lifeMax:1.5,vzMin:190,vzMax:450,grav:980,lift:30,bounce:.42,friction:.7,bounces:2,blend:'add',hot:true});
    for(let i=0;i<Math.ceil(60*FX.q);i++) fxAddCubeParticle(e.x,e.y,pick([col,'#ffd54f','#ffffff']),rnd(4,8),{vx:rnd(-520,520),vy:rnd(-520,520),z:rnd(0,24),vz:rnd(20,140),grav:260,life:rnd(.6,1.4),mat:i%2?'spark':'glass',blend:'add',bounce:0,bounces:0,hot:true});
  });
}
function fxWipe(){
  sound.play('ultimate'); screenFlash('255,245,200',.6); slowmo(.5,.35); FX.zoom=.01;
  for(let i=0;i<5;i++) rings.push({x:player.x,y:player.y,r:8,vr:1500-i*220,color:i%2?'#ffffff':'#ffd54f',life:.9,max:.9,width:14-i*2,decel:1.4});
  fxSpawnViewportPulse('#ffd54f',{count:30,sizeMin:7,sizeMax:13,speedMin:150,speedMax:320,lifeMin:.32,lifeMax:.72,vzMin:20,vzMax:170,mat:'spark',hot:true});
  fxSpawnDustBurst(player.x,player.y,22,['#ffd54f','#fff3b0','#ffffff'],{
    scatter:26,sizeMin:5,sizeMax:11,speedMin:60,speedMax:220,lifeMin:.42,lifeMax:.92,vzMin:40,vzMax:220,grav:780,lift:26,mat:'spark',drag:1.7,hot:true
  });
  spawnParticle(player.x,player.y,'#ffe9a6',80,1000);
}
function fxStageStart(sp){
  FX.stageT=1; screenFlash('255,255,255',.55);
  rings.push({x:player.x,y:player.y,r:10,vr:900,color:'#ffd54f',life:.8,max:.8,width:8,decel:2});
  fxSpawnViewportPulse('#ffd54f',{count:16,sizeMin:5.5,sizeMax:10.5,speedMin:90,speedMax:200,lifeMin:.24,lifeMax:.52,vzMin:0,vzMax:110,mat:'metal',hot:false});
  fxSpawnDustBurst(player.x,player.y,10,['#ffd54f','#fff3b0','#ffffff'],{
    scatter:18,sizeMin:5,sizeMax:9,speedMin:30,speedMax:120,lifeMin:.3,lifeMax:.7,vzMin:20,vzMax:120,grav:720,lift:12,mat:'metal',drag:1.9
  });
  void sp;
}
function fxVoxelBurstRing(x,y,r0,r1,life,colors,cell=6,mat='bone'){
  const list=Array.isArray(colors)?colors:[colors];
  for(let i=0;i<list.length;i++){
    fxSpawnStepRing(x,y,list[i],r0+i*cell*.9,r1+i*cell*1.1,life+i*.05,cell,mat);
  }
}
function fxVoxelSpokes(x,y,R,count,size,colors,opts={}){
  const list=Array.isArray(colors)?colors:[colors];
  for(let i=0;i<count;i++){
    const a=(opts.phase||0)+i*TAU/count+rnd(-(opts.spread||0),(opts.spread||0));
    const d=R*(opts.inner===undefined?.55:opts.inner)+R*rnd(0,Math.max(0,.92-(opts.inner===undefined?.55:opts.inner)));
    fxAddCubeParticle(x+Math.cos(a)*d*(opts.scatterX||1),y+Math.sin(a)*d*(opts.scatterY||1),pick(list),rnd(size*.72,size*1.18),{
      life:rnd(opts.lifeMin===undefined?.36:opts.lifeMin,opts.lifeMax===undefined?.72:opts.lifeMax),
      vx:Math.cos(a)*rnd(opts.speedMin===undefined?70:opts.speedMin,opts.speedMax===undefined?200:opts.speedMax),
      vy:Math.sin(a)*rnd(opts.speedMin===undefined?70:opts.speedMin,opts.speedMax===undefined?200:opts.speedMax)-rnd(0,opts.lift===undefined?70:opts.lift),
      z:opts.z||0, vz:rnd(opts.vzMin===undefined?60:opts.vzMin,opts.vzMax===undefined?220:opts.vzMax),
      grav:opts.grav===undefined?720:opts.grav, drag:opts.drag, mat:opts.mat||'spark', blend:opts.blend, hot:opts.hot,
      bounce:opts.bounce, friction:opts.friction, bounces:opts.bounces, rot:rnd(0,TAU), vr:rnd(-(opts.spin||12),opts.spin||12)
    });
  }
}
function fxEvolve(p,w){
  sound.play('level'); screenFlash('255,170,230',.3);
  for(let i=0;i<3;i++) rings.push({x:player.x,y:player.y,r:10,vr:600+i*220,color:i%2?'#ffffff':'#ff9de2',life:.7,max:.7,width:9-i*2,decel:2.2});
  fxVoxelBurstRing(player.x,player.y,10,110,.34,['#ff9de2','#ffffff'],7,'spark');
  fxBurstCubes(player.x,player.y,-Math.PI/2,18,5,10,Math.PI,120,280,['#ff9de2','#ffd3f2','#ffffff'],{
    radial:true,scatter:18,lifeMin:.55,lifeMax:.95,vzMin:110,vzMax:260,grav:860,lift:140,mat:'spark',blend:'add',hot:true,spin:18,bounce:.18,friction:.72,bounces:1
  });
  fxVoxelSpokes(player.x,player.y,90,8,7,['#ff9de2','#ffffff'],{
    lifeMin:.45,lifeMax:.8,speedMin:90,speedMax:180,lift:90,mat:'glass',blend:'add',hot:true,inner:.38,scatterY:.85,vzMin:90,vzMax:210,grav:640
  });
  addDmgText(player.x,player.y-70,'■ '+w.name+' 质变！','#ff9de2',1.7);
  spawnParticle(player.x,player.y,'#ff9de2',50,520);
  void p;
}

/* ---------- 武器特效 ---------- */
function fxThunder(x,y,R,size,opts={}){
  const hammer=!!opts.hammer, storm=!!opts.storm, col=storm?'#9fd8ff':hammer?'#ffe082':'#ffe066';
  sound.play('thunder'); sound.play('rumble'); screenFlash(storm?'180,220,255':'255,240,170',storm?.14:.1);
  bolts.push({pts:[{x:x+rnd(-30,30),y:y-(hammer?560:480)},{x,y}],life:storm?.34:.28,max:storm?.34:.28,width:(hammer?3.4:2.5)+size*2.2,color:col,amp:storm?40:34});
  rings.push({x,y,r:6,vr:R/.18,color:col,life:.22,max:.22,width:hammer?6:5,decel:1.5});
  fxVoxelBurstRing(x,y,8,R*.92,.26,storm?['#ffffff','#9fd8ff','#dff8ff',col]:['#ffffff',col,'#9fd8ff'],7,'spark');
  fxSpawnCross(x,y,storm?'#dff8ff':'#fff5c2',Math.max(16,R*.16),storm?.22:.16,true);
  fxBurstCubes(x,y,-Math.PI/2,14+size*5+(hammer?6:0),5,10,Math.PI,110,270,storm?['#9fd8ff','#dff8ff','#ffffff',col]:['#fff3b0',col,'#9fd8ff','#ffffff'],{
    radial:true,scatter:R*.06,lifeMin:.38,lifeMax:.72,vzMin:90,vzMax:220+(storm?60:0),grav:880,lift:110,mat:'spark',blend:'add',hot:true,spin:18,bounce:.12,friction:.7,bounces:1
  });
  fxVoxelSpokes(x,y,R*.9,6+Math.floor(size*2)+(hammer?2:0),6,[col,'#ffffff'],{
    inner:.18,lifeMin:.28,lifeMax:.5,speedMin:120,speedMax:260,lift:60,mat:'spark',blend:'add',hot:true,scatterY:.78,vzMin:40,vzMax:140,grav:620
  });
  if(hammer) fxVoxelBurstRing(x,y,10,R*1.08,.22,['#7b5f25','#fff3b0',col],7,'metal');
  addP({x,y,vx:0,vy:0,life:.3,r:R*.9,r1:R*.3,color:col,kind:'flash'});
  decalScorch(x,y,R*.55);
}
function fxCoilPulse(x,y,R,opts={}){
  const sun=!!opts.sun, lava=!!opts.lava, c0=sun?'#ffd54f':lava?'#ff4d2a':'#ff7043', c1=sun?'#fff3b0':'#ffd54f';
  if(!opts.quiet) screenFlash(sun?'255,220,120':'255,150,60',sun?.12:.08);
  for(let i=0;i<2;i++) rings.push({x,y,r:player.r,vr:R/.35*(1+i*.3),color:i?c1:c0,life:.4,max:.4,width:8-i*3,decel:2});
  fxVoxelBurstRing(x,y,player.r*.35+6,R*.96,.32,sun?[c0,c1,'#ffffff']:[c0,c1,'#fff3b0'],7,sun?'spark':'fire');
  fxBurstCubes(x,y,0,20+(sun?6:0),5,9,Math.PI,90,220,sun?[c0,c1,'#ffffff']:[c0,'#ffb74d','#fff3b0'],{
    radial:true,scatter:R*.08,lifeMin:.42,lifeMax:.76,vzMin:90,vzMax:220,grav:840,lift:sun?150:130,mat:sun?'spark':'fire',blend:'add',hot:true,spin:16,bounce:.1,friction:.76,bounces:1
  });
  fxVoxelSpokes(x,y,R*.82,8,5,['#5b4534','#8a6a42'],{
    inner:.18,lifeMin:.48,lifeMax:.9,speedMin:50,speedMax:140,lift:30,mat:'stone',blend:'normal',hot:false,scatterY:.82,vzMin:30,vzMax:120,grav:900,bounce:.24,friction:.72,bounces:1
  });
  for(let i=0;i<Math.ceil(8*FX.q);i++){
    const a=rnd(0,TAU), d=rnd(R*.18,R*.7);
    fxAddCubeParticle(x+Math.cos(a)*d,y+Math.sin(a)*d*.82,pick(['#ffd180','#fff3b0']),rnd(4,7),{
      life:rnd(.35,.65),vx:Math.cos(a)*rnd(10,60),vy:Math.sin(a)*rnd(10,60)-rnd(40,90),vz:rnd(60,140),grav:600,mat:sun?'spark':'fire',blend:'add',hot:true,drag:1.2
    });
  }
}
function fxShatter(x,y,R){
  rings.push({x,y,r:6,vr:R/.3,color:'#b3e5fc',life:.3,max:.3,width:5,decel:2});
  fxVoxelBurstRing(x,y,6,R*.94,.28,['#81d4fa','#e1f5fe','#ffffff'],6,'glass');
  fxBurstCubes(x,y,0,18,4,8,Math.PI,100,240,['#b3e5fc','#e1f5fe','#ffffff'],{
    radial:true,scatter:R*.05,lifeMin:.42,lifeMax:.82,vzMin:90,vzMax:250,grav:860,lift:70,mat:'glass',blend:'normal',hot:false,spin:16,bounce:.22,friction:.68,bounces:1
  });
  fxVoxelSpokes(x,y,R*.78,10,5,['#f7fdff','#d9efff'],{
    inner:.12,lifeMin:.4,lifeMax:.72,speedMin:45,speedMax:130,lift:35,mat:'glass',blend:'normal',scatterY:.88,vzMin:30,vzMax:110,grav:560
  });
  for(let i=0;i<Math.ceil(8*FX.q);i++){
    const a=rnd(0,TAU), d=rnd(R*.1,R*.55);
    addP({x:x+Math.cos(a)*d,y:y+Math.sin(a)*d*.84,vx:rnd(-12,12),vy:rnd(-40,-12),life:rnd(.45,.8),r:rnd(4,7),r1:rnd(10,16),color:pick(['#dff4ff','#ffffff']),kind:'smoke',drag:1.6});
  }
}
function fxClusterBurst(x,y,R,form='burst'){
  const cols=form==='nuke'?['#ff7043','#ffb74d','#fff3b0']:(form==='mine'?['#ff8a50','#ffd180','#fff3b0']:['#ffa726','#ffd54f','#fff3b0']);
  rings.push({x,y,r:8,vr:R/.24,color:cols[0],life:.26,max:.26,width:5,decel:2});
  fxVoxelBurstRing(x,y,8,R*.9,.24,cols,6,'fire');
  fxBurstCubes(x,y,-Math.PI/2,18,4,8,Math.PI,90,220,cols,{
    radial:true,scatter:R*.08,lifeMin:.36,lifeMax:.72,vzMin:80,vzMax:220,grav:760,lift:120,mat:'fire',blend:'add',hot:true,spin:15,bounce:.1,friction:.74,bounces:1
  });
  fxVoxelSpokes(x,y,R*.72,8,5,['#5b463a','#2f261f'],{
    inner:.16,lifeMin:.4,lifeMax:.8,speedMin:40,speedMax:120,lift:25,mat:'stone',blend:'normal',scatterY:.84,vzMin:20,vzMax:90,grav:820,bounce:.16,friction:.72,bounces:1
  });
}
function fxWebTrap(x,y,R,form='web'){
  const size=form==='slam'?R*1.12:R;
  rings.push({x,y,r:6,vr:size/.28,color:'#ffffff',life:.28,max:.28,width:4,decel:2});
  fxVoxelBurstRing(x,y,6,size*.86,.22,['#ffffff','#dfe8ef','#cfd8ff'],6,'wool');
  fxBurstCubes(x,y,0,14,4,7,Math.PI,60,150,['#ffffff','#dfe8ef','#cfd8ff'],{
    radial:true,scatter:size*.06,lifeMin:.4,lifeMax:.76,vzMin:40,vzMax:120,grav:620,lift:70,mat:'wool',blend:'normal',spin:10,bounce:.18,friction:.78,bounces:1
  });
}
function fxPoisonBurst(x,y,R,opts={}){
  const mist=!!opts.mist, lord=!!opts.lord, cols=lord?['#c6ff4a','#dfff72','#ffffff']:['#6fbf3a','#9cff57','#dfff72'];
  for(let i=0;i<2;i++) rings.push({x,y,r:6,vr:R/.4*(1+i*.3),color:lord?'#c6ff4a':'#9cff57',life:.4,max:.4,width:mist?4:6-i*2,decel:2});
  fxVoxelBurstRing(x,y,8,R*.92,mist?.22:.34,[cols[1],cols[2],'#ffffff'],7,'slime');
  fxBurstCubes(x,y,-Math.PI/2,mist?8:16,5,9,Math.PI,70,170,cols,{
    radial:true,scatter:R*.08,lifeMin:.55,lifeMax:mist?.72:1,vzMin:70,vzMax:180,grav:620,lift:mist?110:150,mat:'slime',blend:'normal',spin:12,bounce:.08,friction:.8,bounces:0
  });
  fxVoxelSpokes(x,y,R*.74,9,5,['#2c4f1f','#466d28'],{
    inner:.16,lifeMin:.48,lifeMax:.96,speedMin:40,speedMax:110,lift:25,mat:'stone',blend:'normal',scatterY:.82,vzMin:20,vzMax:90,grav:860,bounce:.2,friction:.74,bounces:1
  });
  for(let i=0;i<Math.ceil((mist?4:10)*FX.q);i++) addP({x:x+rnd(-R,R)*.4,y:y+rnd(-R,R)*.4,vx:rnd(-60,60),vy:rnd(-60,20),life:mist?.55:.9,r:R*(mist?.09:.15),r1:R*(mist?.28:.45),color:lord?'#8cbf3a':'#6fbf3a',kind:'smoke',drag:1.2});
  if(!opts.quiet) addDecal(x,y,R*.58,'#1a250f',.42,'scorch');
}
function fxSwallow(e){
  sound.play('wetHit');
  const a0=angOf(e,player);
  fxVoxelBurstRing(e.x,e.y,6,e.r*2.4+.5*dist(e,player),.22,['#ff8fb3','#ffd1e0','#ffffff'],5,'spark');
  fxBurstCubes(e.x,e.y,a0,12,4,7,.45,220,420,['#ff8fb3','#ffd1e0','#ffffff'],{
    scatter:e.r*.24,lifeMin:.24,lifeMax:.42,vzMin:40,vzMax:140,grav:420,lift:40,mat:'spark',blend:'add',hot:true,spin:14
  });
  for(let i=0;i<Math.ceil(8*FX.q);i++){
    const a=a0+rnd(-.4,.4), d=rnd(e.r*.3,e.r*1.2);
    fxAddCubeParticle(e.x+Math.cos(a+Math.PI*.5)*d*.25,e.y+Math.sin(a+Math.PI*.5)*d*.18,pick(['#ff8fb3','#ffd1e0']),rnd(4,6),{
      life:rnd(.22,.45),vx:Math.cos(a)*rnd(200,420),vy:Math.sin(a)*rnd(200,420)-rnd(0,40),vz:rnd(40,120),grav:380,mat:'spark',blend:'add',hot:true,drag:1.4
    });
  }
  addDmgText(e.x,e.y-e.r-10,'吞！','#ff8fb3',1.3);
}
function fxBatPing(x,y,R,color='#ce93d8',power=1,king=false){
  sound.play('sonic');
  const life=.3+.08*Math.min(2,power);
  for(let i=0;i<(king?3:2);i++) rings.push({x,y,r:6,vr:R/.35*(1+i*.3),color:i?'#ffffff':color,life,max:life,width:(king?5:4)-i,decel:2});
  fxVoxelBurstRing(x,y,8,R*.88,.24+.06*Math.min(2,power),[color,'#ffffff','#f3d3ff'],king?7:6,'spark');
  fxVoxelSpokes(x,y,R*.94,king?8:6,6,[color,'#ffffff'],{
    inner:.32,lifeMin:.32,lifeMax:.56,speedMin:120,speedMax:240,lift:10,mat:'spark',blend:'add',hot:true,scatterY:.76,vzMin:10,vzMax:80,grav:260
  });
  if(power>.85) fxBurstCubes(x,y,0,6+Math.ceil(6*power),4,6,Math.PI,60,150,[color,'#ffffff','#f3d3ff'],{
    radial:true,scatter:R*.06,lifeMin:.24,lifeMax:.46,vzMin:40,vzMax:110,grav:420,lift:60,mat:'spark',blend:'add',hot:true,spin:10,bounce:0,bounces:0
  });
}
function fxDragonWingTrail(x,y,len,size,color='#9fe6ff'){
  fxVoxelBurstRing(x,y,6,Math.max(18,len*.9),.14,[color,'#ffffff'],5,'glass');
  for(let i=0;i<Math.ceil(4*FX.q);i++) fxAddCubeParticle(x+rnd(-size,size),y+rnd(-size,size),pick([color,'#ffffff']),rnd(3,5),{
    life:rnd(.18,.3),vx:rnd(-40,40),vy:rnd(-40,40),vz:rnd(10,60),grav:220,mat:'glass',blend:'add',drag:1.1
  });
}
function fxFlameEmit(x,y,ang,len,half,dt,style={}){
  style=style||{};
  const hotPalette=style.hotPalette||['#fff2ba','#ffd180','#ffb74d'], ashPalette=style.ashPalette||['#4a3d35','#635047'];
  const n=Math.ceil(dt*120*FX.q*(.5+len/360));
  for(let i=0;i<n;i++){
    const a=ang+rnd(-half,half)*rnd(.2,1), life=rnd(.22,.46), v=len/life*rnd(.52,.95), hot=Math.random()<.55;
    fxAddCubeParticle(x+Math.cos(ang)*18,y+Math.sin(ang)*18,pick(hot?hotPalette:['#ff9a40','#ff7043','#e64a19']),rnd(hot?4.5:4,hot?7.5:6.5),{
      life,vx:Math.cos(a)*v,vy:Math.sin(a)*v-rnd(0,55),vz:rnd(30,140),grav:hot?260:420,mat:hot?'fire':'spark',blend:'add',hot,drag:1.05,rot:rnd(0,TAU),vr:rnd(-10,10)
    });
    if(Math.random()<.28){
      fxAddCubeParticle(x+Math.cos(ang)*14,y+Math.sin(ang)*14,pick(ashPalette),rnd(3.5,5.5),{
        life:rnd(.32,.62),vx:Math.cos(a)*rnd(v*.18,v*.34),vy:Math.sin(a)*rnd(v*.18,v*.34)-rnd(25,80),vz:rnd(25,90),grav:520,mat:'stone',drag:1.3,rot:rnd(0,TAU),vr:rnd(-8,8)
      });
    }
  }
}
function fxInfernoBurst(x,y,R,blue=false){
  const c0=blue?'#62b8ff':'#ff7a2a', c1=blue?'#ffffff':'#ffd180';
  for(let i=0;i<2;i++) rings.push({x,y,r:10,vr:R/.32*(1+i*.24),color:i?c1:c0,life:.32,max:.32,width:7-i*2,decel:2});
  fxVoxelBurstRing(x,y,10,R*.96,.28,[c0,c1],7,'fire');
  fxBurstCubes(x,y,-Math.PI/2,16,4,8,Math.PI,90,220,[c0,c1,'#ffffff'],{
    radial:true,scatter:R*.08,lifeMin:.28,lifeMax:.56,vzMin:50,vzMax:160,grav:520,lift:80,mat:'fire',blend:'add',hot:true,spin:12,bounce:0,bounces:0
  });
}
function fxStomp(x,y,r){
  shake(6); rings.push({x,y,r:10,vr:300,color:'#ffcc80',life:.35,max:.35,width:7,decel:2.2});
  addCracks(x,y,r*3.4,8,5);
  fxVoxelBurstRing(x,y,10,r*3.2,.24,['#ffcc80','#ffffff'],7,'bone');
  fxBurstCubes(x,y,0,10,5,9,Math.PI,80,200,['#7a6a55','#9b866f','#d7c1a0'],{
    radial:true,scatter:r*.12,lifeMin:.45,lifeMax:.82,vzMin:100,vzMax:240,grav:960,lift:30,mat:'stone',spin:12,bounce:.28,friction:.72,bounces:1
  });
  for(let i=0;i<Math.ceil(8*FX.q);i++) addP({x:x+rnd(-18,18),y:y+rnd(-8,10),vx:rnd(-90,90),vy:rnd(-70,-10),life:.6,r:6,r1:20,color:'#7a6a55',kind:'smoke',drag:2});
}
function fxCracker(x,y,r,big){
  explosion(x,y,big?'#ff5252':'#ff8a50',big?1.7:.8);
  addP({x,y,vx:0,vy:0,life:.22,r:r*1.1,r1:r*.3,color:'#ffd54f',kind:'flash'});
  fxVoxelBurstRing(x,y,8,r*(big?2.1:1.5),big?.34:.24,[big?'#ff5252':'#ff8a50','#ffd54f','#ffffff'],big?8:6,'fire');
  fxBurstCubes(x,y,0,big?24:12,big?5:4,big?8:6,Math.PI,big?140:90,big?320:220,[big?'#ff5252':'#ff8a50','#ffd54f','#ffffff','#ffe4b3'],{
    radial:true,scatter:r*.12,lifeMin:.38,lifeMax:.82,vzMin:70,vzMax:220,grav:760,lift:90,mat:'fire',blend:'add',hot:true,spin:16,bounce:.12,friction:.76,bounces:1
  });
  fxVoxelSpokes(x,y,r*(big?1.6:1.25),big?10:6,big?5:4,['#74342a','#b06d52'],{
    inner:.22,lifeMin:.48,lifeMax:.86,speedMin:60,speedMax:160,lift:20,mat:'stone',scatterY:.82,vzMin:30,vzMax:120,grav:920,bounce:.26,friction:.7,bounces:1
  });
  const n=Math.ceil((big?18:6)*FX.q);
  for(let i=0;i<n;i++){ const a=rnd(0,TAU), v=rnd(120,320)*(big?1.5:1);
    addP({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-80,life:rnd(.5,.9),r:rnd(2.4,4.6),color:pick(['#ff5252','#ffd54f','#ffffff','#ff8a50']),kind:'shard',rot:rnd(0,TAU),vr:rnd(-16,16),drag:2,grav:360}); }
  decalScorch(x,y,r*.6);
}
function fxWebTrap(x,y,r,form='net'){
  const big=/storm|apocalypse|giant/.test(form);
  rings.push({x,y,r:8,vr:r/.28,color:big?'#dfe8ff':'#ffffff',life:.28,max:.28,width:big?5:3,decel:1.8});
  fxVoxelBurstRing(x,y,8,r*(big?1.06:.82),big?.28:.2,['#ffffff','#dfe8ff','#bfcfff'],big?8:6,'wool');
  fxVoxelSpokes(x,y,r*.96,big?10:6,5,['#ffffff','#dfe8ff'],{
    inner:.2,lifeMin:.26,lifeMax:.52,speedMin:40,speedMax:130,lift:10,mat:'wool',scatterY:.82,vzMin:20,vzMax:80,grav:420
  });
  const layer=typeof scene!=='undefined'&&scene&&scene.layers&&(scene.layers.fx||scene.layers.shots);
  if(big&&layer) glow(layer,x,y,r*1.2,'#dfe8ff',.12);
}
function fxWindBurst(x,y,r,heavy){
  rings.push({x,y,r:12,vr:r/.24,color:'#dff8ff',life:.24,max:.24,width:heavy?7:5,decel:1.8});
  fxVoxelBurstRing(x,y,10,r*.94,heavy?.34:.24,['#dff8ff','#9fe8ff','#ffffff'],heavy?9:7,'glass');
  fxVoxelSpokes(x,y,r*.92,heavy?12:8,6,['#dff8ff','#ffffff'],{
    inner:.34,lifeMin:.24,lifeMax:.5,speedMin:120,speedMax:heavy?320:220,lift:20,mat:'glass',scatterY:.74,vzMin:10,vzMax:80,grav:260
  });
}
function fxClusterBurst(x,y,r,form='burst'){
  const hot=form==='nuke'||form==='hell';
  explosion(x,y,hot?'#ff7043':'#ffa726',hot?1.8:1.1);
  fxVoxelBurstRing(x,y,10,r*(hot?1.18:.98),hot?.34:.22,['#ffa726','#ffd180','#ffffff'],hot?9:7,'fire');
  fxBurstCubes(x,y,0,hot?22:14,4,hot?9:7,Math.PI,hot?140:90,hot?280:220,['#ff7043','#ffa726','#ffd180','#ffffff'],{
    radial:true,scatter:r*.08,lifeMin:.36,lifeMax:.78,vzMin:60,vzMax:180,grav:720,lift:70,mat:'fire',blend:'add',hot:true,spin:14,bounce:.1,friction:.76,bounces:1
  });
}
function fxFestivalBurst(x,y,r,form='star'){
  const fire=form==='festival'||form==='dragon'||form==='rain';
  explosion(x,y,fire?'#ff5252':'#ff8a50',fire?1.4:.95);
  fxVoxelBurstRing(x,y,8,r*(fire?1.28:1.02),fire?.34:.24,[fire?'#ff5252':'#ff8a50','#ffd54f','#ffffff'],fire?9:7,'fire');
  fxVoxelSpokes(x,y,r*(fire?1.1:.92),fire?12:8,6,['#ffd54f','#ffffff','#ff8a50'],{
    inner:.24,lifeMin:.34,lifeMax:.8,speedMin:80,speedMax:260,lift:50,mat:'fire',blend:'add',hot:true,scatterY:.84,vzMin:40,vzMax:180,grav:420
  });
}
function fxFencePulse(x,y,r,heavy){
  rings.push({x,y,r:10,vr:r/.26,color:'#9fe8ff',life:.26,max:.26,width:heavy?6:4,decel:1.9});
  fxVoxelBurstRing(x,y,8,r*.92,heavy?.28:.18,['#9fe8ff','#ffffff','#dff8ff'],heavy?8:6,'spark');
}
/* ---------- 雷霆审判（手动大招）---------- */
function fxUltReady(){
  screenFlash('255,240,170',.2);
  for(let i=0;i<2;i++) rings.push({x:player.x,y:player.y,r:8,vr:520+i*200,color:i?'#ffffff':'#ffe066',life:.6,max:.6,width:7-i*2,decel:2.2});
  fxVoxelBurstRing(player.x,player.y,12,player.r*5.6,.42,['#ffe066','#ffffff','#9fd8ff'],7,'spark');
  fxVoxelSpokes(player.x,player.y,player.r*5.2,10,6,['#ffe066','#ffffff'],{
    inner:.58,lifeMin:.38,lifeMax:.72,speedMin:80,speedMax:180,lift:70,mat:'spark',blend:'add',hot:true,scatterY:.86,vzMin:60,vzMax:180,grav:520
  });
  addDmgText(player.x,player.y-70,'雷霆审判就绪 · 按 E / 点击','#ffe066',1.5);
  spawnParticle(player.x,player.y,'#ffe066',30,420);
}
/* 雷霆审判的视觉随形态（sp.tier 1~6）递进：低形态只有克制的聚能与细闪电，越往后环数、粒子、闪电分叉、颜色层次与地面焦痕越夸张 */
const ULT_VK=[.45,.6,.75,.9,1.05,1.25];
function ultTierK(tier){ return ULT_VK[Math.min(ULT_VK.length,Math.max(1,tier||1))-1]; }
function fxUltCharge(sp){
  const tier=sp.tier||1;
  screenFlash('110,140,220',.1+.02*tier); shake(5+tier);
  const ringN=tier>=5?5:tier>=3?4:tier>=2?3:2;
  for(let i=0;i<ringN;i++) rings.push({x:player.x,y:player.y,r:(200+i*45)*(.75+.05*tier),vr:-480-i*70,color:i%2?'#ffffff':'#7ec8ff',life:.75,max:.75,width:3+tier*.6,decel:-.2});
  fxVoxelBurstRing(player.x,player.y,Math.round(8+tier*3),170+tier*10,.5,tier>=4?['#7ec8ff','#ffffff','#ffe066']:['#7ec8ff','#ffffff'],5+tier,'spark');
  for(let i=0;i<Math.ceil((12+tier*4)*FX.q);i++){ const a=rnd(0,TAU), r=rnd(100,200+tier*14);
    addP({x:player.x+Math.cos(a)*r,y:player.y+Math.sin(a)*r,vx:-Math.cos(a)*r*1.3,vy:-Math.sin(a)*r*1.3,life:.7,r:rnd(3,4+tier*.5),r1:0,color:pick(tier>=3?['#9fd8ff','#ffffff','#ffe066']:['#9fd8ff','#ffffff']),kind:'glow'}); }
  fxVoxelSpokes(player.x,player.y,180+tier*10,6+tier,4+Math.floor(tier/3),tier>=3?['#9fd8ff','#ffffff','#ffe066']:['#9fd8ff','#ffffff'],{
    inner:.48,lifeMin:.48,lifeMax:.88,speedMin:120+tier*12,speedMax:200+tier*20,lift:50+tier*6,mat:'spark',blend:'add',hot:true,scatterY:.88,vzMin:70,vzMax:120+tier*14,grav:480
  });
  if(tier>=4){ /* 高形态：蓄力时头顶压下一圈雷云方块，脚下亮起雷阵 */
    for(let i=0;i<8+tier*2;i++){ const a=i*TAU/(8+tier*2); addP({x:player.x+Math.cos(a)*(110+tier*10),y:player.y+Math.sin(a)*(80+tier*8)-60,vx:Math.cos(a+1.57)*90,vy:Math.sin(a+1.57)*60,life:.8,r:6+tier,r1:2,color:i%2?'#ffe066':'#ffffff',kind:'glow'}); }
    fxArraySeal(player.x,player.y,120+tier*10,'#9fd8ff',1);
  }
  addDmgText(player.x,player.y-64,'■ 雷霆审判 · '+sp.name+'！',tier>=5?'#ffe066':'#9fd8ff',1.4+tier*.1);
}
/* 雷霆审判单道落雷的视觉：真实判定半径 R 不变，但画面只用压缩后的视觉半径 Rv（上限 130px）。
   full=false 的落雷只少画迸溅、焦痕与闪光，主闪电与冲击环仍保留（高形态落雷多达 84 道，全部满特效会把整屏糊成白色）。 */
function fxUltBolt(x,y,R,light=false,tier=1,full=true){
  const Rv=Math.min(R*.62,130), hot=tier>=3;
  /* 主闪电是画面主角：纯白粗核心 + 淡蓝光晕（非 soft 渲染）。84 道雷分布在 1.5 秒内，寿命控制在 0.2 秒上下，同屏约十余道，醒目但不糊屏。 */
  const life=.17+.012*tier, wd=(full?3.6:2.6)+tier*.4;
  bolts.push({pts:[{x:x+rnd(-40,40),y:y-(420+tier*16)},{x,y}],life,max:life,width:wd,color:'#ffffff',halo:'#9fd8ff',amp:24+tier*2});
  rings.push({x,y,r:6,vr:Rv/.2,color:'#ffffff',life:.3,max:.3,width:3+tier*.5,decel:1.6});
  if(full){
    if(hot&&!light) bolts.push({pts:[{x:x+rnd(-90,90),y:y-300},{x:x+rnd(-24,24),y:y-110},{x,y}],life:.14,max:.14,width:2.2+tier*.2,color:hot?'#fff3b0':'#dff0ff',halo:hot?'#ffe066':'#9fd8ff',amp:26});
    fxVoxelBurstRing(x,y,light?5:Math.round(5+tier),Rv*.9,.32,tier>=4?['#9fd8ff','#ffffff','#ffe066']:['#9fd8ff','#ffffff'],4+Math.floor(tier*.4),'spark');
    fxSpawnCross(x,y,'#ffffff',Math.max(18,Rv*.3),.24,true);
    if(!light) fxBurstCubes(x,y,-Math.PI/2,Math.round(6+tier*2),4,5+tier*.5,Math.PI,90+tier*8,190+tier*10,hot?['#ffffff','#bfe3ff','#9fd8ff','#ffe066']:['#ffffff','#bfe3ff','#9fd8ff'],{
      radial:true,scatter:Rv*.08,lifeMin:.36,lifeMax:.7,vzMin:90,vzMax:170+tier*8,grav:860,lift:100,mat:'spark',blend:'add',hot:true,spin:18,bounce:.12,friction:.72,bounces:1
    });
    addP({x,y,vx:0,vy:0,life:.26,r:Rv*.5,r1:Rv*.2,color:'#ffffff',kind:'flash'});
    explosion(x,y,'#9fd8ff',.5+.04*tier); decalScorch(x,y,Rv*(.28+.02*tier));
  }
  sound.play('thunder');
}
function fxBoltDrop(x,y,size){
  bolts.push({pts:[{x:x+rnd(-24,24),y:y-440},{x,y}],life:.22,max:.22,width:2+size*2,color:'#ffe066',amp:26});
  rings.push({x,y,r:4,vr:260,color:'#ffe066',life:.2,max:.2,width:3,decel:2});
  fxVoxelBurstRing(x,y,6,46+size*34,.18,['#ffe066','#ffffff'],6,'spark');
  fxBurstCubes(x,y,-Math.PI/2,8+Math.ceil(size*6),4,7,Math.PI,90,220,['#ffe066','#fff3b0','#ffffff'],{
    radial:true,scatter:12+size*8,lifeMin:.3,lifeMax:.56,vzMin:60,vzMax:160,grav:760,lift:90,mat:'spark',blend:'add',hot:true,spin:14
  });
  explosion(x,y,'#ffe066',.6+size*.3);
}
function fxThunderJudgement(x,y,R,color='#ffe066'){
  bolts.push({pts:[{x:x+rnd(-36,36),y:y-520},{x,y}],life:.2,max:.2,width:4.2,color,amp:28});
  fxVoxelBurstRing(x,y,8,R*.92,.24,[color,'#ffffff'],7,'spark');
  for(let i=0;i<2;i++) rings.push({x,y,r:6,vr:R/.24*(1+i*.22),color:i?'#ffffff':color,life:.26,max:.26,width:6-i*2,decel:2});
}
function fxDragonPulse(x,y,R){
  for(let i=0;i<2;i++) rings.push({x,y,r:8,vr:R/.32*(1+i*.28),color:i?'#ffffff':'#9fe6ff',life:.34,max:.34,width:6-i*2,decel:2});
  fxVoxelBurstRing(x,y,8,R*.96,.26,['#9fe6ff','#ffffff'],6,'glass');
}
function fxArraySeal(x,y,R,color='#ffe066',layers=1){
  rings.push({x,y,r:6,vr:R/.3,color,life:.35,max:.35,width:6,decel:2});
  rings.push({x,y,r:6,vr:R/.5,color:'#ffffff',life:.5,max:.5,width:3,decel:2});
  fxVoxelBurstRing(x,y,8,R*.92,.42,[color,'#ffffff'],7,'spark');
  fxVoxelSpokes(x,y,R*.9,8+layers,6,[color,fxMixColor(color,'#ffffff',.4),'#ffffff'],{
    inner:.74,lifeMin:.38,lifeMax:.72,speedMin:60,speedMax:160,lift:50,mat:'spark',blend:'add',hot:true,scatterY:.88,vzMin:50,vzMax:170,grav:520
  });
  spawnParticle(x,y,color,22,320);
}

/* ---------- 武器切换 / 出鞘技 ---------- */
function fxEquip(w){
  const c=(typeof WEAPON_COLOR!=='undefined'&&WEAPON_COLOR[w.id])||'#ffffff';
  sound.play('click',{ui:true});
  rings.push({x:player.x,y:player.y,r:12,vr:260,color:c,life:.35,max:.35,width:4,decel:2.5});
  fxVoxelBurstRing(player.x,player.y,10,56,.24,[c,'#ffffff'],6,(/spray|web/.test(w.id)?'slime':/frost|gust|dragon/.test(w.id)?'glass':/swatter|thunder|laser|fence/.test(w.id)?'spark':'bone'));
  fxVoxelSpokes(player.x,player.y,52,6,5,[c,'#ffffff'],{
    inner:.48,lifeMin:.26,lifeMax:.5,speedMin:70,speedMax:150,lift:45,mat:/spray|web/.test(w.id)?'slime':/frost|gust|dragon/.test(w.id)?'glass':/swatter|thunder|laser|fence/.test(w.id)?'spark':'fire',
    blend:/spray|web/.test(w.id)?'normal':'add',hot:!/spray|web/.test(w.id),scatterY:.9,vzMin:40,vzMax:120,grav:500
  });
  addDmgText(player.x,player.y-58,'■ '+WEAPONS[w.id].name,c,1.2);
}
function fxSwapBurst(w,spec,R,combo){
  const c=spec.color;
  screenFlash(hexRgb(c),.14+(combo?.08:0));
  sound.play(spec.kind==='ring'&&spec.knock>150?'sonic':spec.freeze?'ice':'boom');
  for(let i=0;i<(combo?3:2);i++) rings.push({x:player.x,y:player.y,r:10,vr:R/.32*(1+i*.25),color:i?'#ffffff':c,life:.38,max:.38,width:9-i*3,decel:2.4});
  fxVoxelBurstRing(player.x,player.y,12,R*(combo?1.08:.96),combo?.46:.34,[c,'#ffffff',combo?'#ffd54f':c],combo?8:7,spec.freeze?'glass':spec.kind==='shock'||spec.kind==='strikes'||spec.kind==='cloud'||spec.kind==='pops'?'spark':'bone');
  fxBurstCubes(player.x,player.y,0,combo?34:22,combo?5:4,combo?10:8,Math.PI,combo?120:90,combo?300:220,[c,c,'#ffffff',combo?'#ffd54f':c],{
    radial:true,scatter:R*.08,lifeMin:.38,lifeMax:.86,vzMin:70,vzMax:220,grav:820,lift:combo?130:90,mat:spec.freeze?'glass':spec.kind==='cloud'?'slime':spec.kind==='shock'||spec.kind==='strikes'?'spark':'fire',
    blend:spec.kind==='cloud'?'normal':'add',hot:spec.kind!=='cloud'&&!spec.freeze,spin:16,bounce:.14,friction:.74,bounces:1
  });
  for(let i=0;i<Math.ceil((combo?44:26)*FX.q);i++){ const a=rnd(0,TAU), v=rnd(.4,1)*R/.35;
    addP({x:player.x,y:player.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:rnd(.3,.6),r:rnd(3,6),r1:0,color:pick([c,c,'#ffffff']),kind:'glow',drag:2.2}); }
  fxVoxelSpokes(player.x,player.y,R*.92,combo?12:8,combo?6:5,[c,'#ffffff'],{
    inner:.28,lifeMin:.28,lifeMax:.62,speedMin:90,speedMax:220,lift:60,mat:spec.freeze?'glass':spec.kind==='cloud'?'slime':spec.kind==='shock'||spec.kind==='strikes'?'spark':'fire',
    blend:spec.kind==='cloud'?'normal':'add',hot:spec.kind!=='cloud'&&!spec.freeze,scatterY:.84,vzMin:40,vzMax:160,grav:620
  });
  addDmgText(player.x,player.y-82,(combo?'元素连携 · ':'出鞘 · ')+spec.name,c,combo?1.7:1.3);
}

/* ---------- 连杀与大面积清场 ---------- */
function fxStreak(n){
  sound.play('level',{ui:true}); screenFlash('255,230,150',.1+Math.min(.12,n/180));
  const tier=n>=100?3:n>=45?2:n>=18?1:0, col=tier>=3?'#ff9de2':tier>=2?'#ff8f5a':'#ffd54f';
  const title=tier>=3?'灭场 ×':tier>=2?'狂潮 ×':tier>=1?'连杀 ×':'击杀 ×';
  rings.push({x:player.x,y:player.y,r:12,vr:420+Math.min(n,200)*2,color:col,life:.5,max:.5,width:5+tier,decel:2.4});
  if(tier>=1) rings.push({x:player.x,y:player.y,r:18,vr:280+Math.min(n,150)*1.5,color:'#ffffff',life:.42,max:.42,width:3.5+tier*.6,decel:2.2});
  fxSpawnStepRing(player.x,player.y,col,12+tier*4,36+Math.min(96,n*1.5),.24+tier*.05,6+tier,tier>=2?'metal':'bone');
  fxSpawnViewportPulse(col,{count:10+tier*8+Math.min(12,n/10),sizeMin:5.2,sizeMax:9.5+tier*1.3,speedMin:100,speedMax:220+tier*40,lifeMin:.2,lifeMax:.48+tier*.06,vzMin:0,vzMax:110,mat:tier>=2?'spark':'metal',hot:tier>=2});
  fxBurstCubes(player.x,player.y-10,0,10+tier*5+Math.min(10,n/15),4.4,7.6+tier*1.2,Math.PI,90,220+tier*45,[col,'#ffffff',tier>=2?'#ffd54f':col],{
    radial:true,scatter:18,lifeMin:.28,lifeMax:.7,vzMin:50,vzMax:180,grav:820,lift:26,mat:tier>=2?'spark':'metal',bounce:.1,friction:.68,bounces:0,spin:15,hot:tier>=2
  });
  addDmgText(player.x,player.y-96,title+n,col,1.26+Math.min(1.02,n/135),{life:.86+Math.min(.28,tier*.08),vy:-52-tier*6,hot:tier>=2,crit:tier>=3});
}
function fxMassClear(){
  slowmo(.22,.45); screenFlash('255,255,255',.22); FX.zoom=Math.max(FX.zoom,.006);
  rings.push({x:player.x,y:player.y,r:12,vr:900,color:'#ffffff',life:.45,max:.45,width:8,decel:2.6});
  fxSpawnViewportPulse('#ffffff',{count:36,sizeMin:7,sizeMax:13,speedMin:140,speedMax:300,lifeMin:.3,lifeMax:.68,vzMin:10,vzMax:170,mat:'spark',hot:true});
  fxSpawnDustBurst(player.x,player.y,28,['#ffffff','#ffd54f','#9fd8ff','#ff9de2'],{
    scatter:34,sizeMin:5,sizeMax:12,speedMin:80,speedMax:250,lifeMin:.34,lifeMax:.82,vzMin:30,vzMax:210,grav:760,lift:24,mat:'spark',drag:1.8,hot:true
  });
  addDmgText(player.x,player.y-120,'大面积清场！','#ffffff',1.8,{life:1.08,hot:true});
}

/* ---------- 冲刺 ---------- */
function fxDash(dx,dy){
  rings.push({x:player.x,y:player.y,r:8,vr:300,color:'#7ee0ff',life:.28,max:.28,width:4,decel:3});
  fxBurstCubes(player.x,player.y,Math.atan2(dy,dx)+Math.PI,14,4.2,7.8,.42,120,320,['#7ee0ff','#a8ecff','#ffffff'],{
    scatter:8,lifeMin:.22,lifeMax:.48,vzMin:20,vzMax:120,grav:780,lift:8,mat:'spark',bounce:0,friction:.58,bounces:0,spin:16,hot:true
  });
  fxSpawnDustBurst(player.x-dx*8,player.y-dy*8,6,['#8fc7dd','#d8f5ff'],{
    dir:Math.atan2(dy,dx)+Math.PI,spread:.6,scatter:8,sizeMin:4.5,sizeMax:8,speedMin:20,speedMax:90,lifeMin:.24,lifeMax:.56,
    vzMin:10,vzMax:70,grav:720,lift:6,mat:'wool',drag:2
  });
  /* 方块速度线：沿冲刺反方向掠过的细长光条，强调位移的速度感 */
  const ang=Math.atan2(dy,dx);
  for(let i=0;i<Math.ceil(9*FX.q);i++){
    addP({x:player.x-dx*rnd(2,20)+rnd(-4,4),y:player.y-dy*rnd(2,20)+rnd(-4,4),vx:-dx*rnd(420,720),vy:-dy*rnd(420,720),
      life:rnd(.1,.26),r:rnd(11,22),r1:0,color:pick(['#7ee0ff','#a8ecff','#ffffff']),kind:'streak',rot:ang+rnd(-.1,.1),drag:1.4});
  }
}
function fxDashReady(){
  rings.push({x:player.x,y:player.y,r:player.r,vr:140,color:'#7ee0ff',life:.25,max:.25,width:3,decel:2});
  fxSpawnDustBurst(player.x,player.y,4,['#7ee0ff','#ffffff'],{
    scatter:10,sizeMin:4.2,sizeMax:7.2,speedMin:16,speedMax:60,lifeMin:.18,lifeMax:.36,vzMin:0,vzMax:60,grav:640,lift:6,mat:'glass',drag:2.2,hot:true
  });
}
function fxPickup(p){
  sound.play('pickup'); screenFlash('255,230,150',.14);
  rings.push({x:p.x,y:p.y,r:8,vr:340,color:p.color||'#ffd54f',life:.5,max:.5,width:5,decel:3});
  fxSpawnStepRing(p.x,p.y,p.color||'#ffd54f',10,28,.22,6,'metal');
  fxBurstCubes(p.x,p.y,0,16,4.2,8.2,Math.PI,90,240,[p.color||'#ffd54f','#ffffff',fxMixColor(p.color||'#ffd54f','#ffd54f',.35)],{
    radial:true,scatter:8,lifeMin:.24,lifeMax:.62,vzMin:30,vzMax:170,grav:820,lift:18,mat:'metal',bounce:.1,friction:.66,bounces:0,spin:15,hot:true
  });
  spawnParticle(p.x,p.y,p.color||'#ffd54f',26,320);
}
function fxOrbTone(o){
  if(o.heal) return { core:'#6ee07a', hot:'#eaffea' };
  if(o.val>=10) return { core:'#ffd54f', hot:'#fff3b0' };
  return { core:'#40c4ff', hot:'#d8f7ff' };
}
function fxOrbDrop(o){
  const tone=fxOrbTone(o), big=!!o.heal||o.val>=10, n=o.heal?5:(big?4:3);
  addP({x:o.x,y:o.y,vx:0,vy:0,life:big ? .24 : .18,r:(o.r+(big?5:3))*3.4,r1:Math.max(4,o.r*1.2),color:tone.hot,kind:'flash'});
  if(rings.length<160) rings.push({x:o.x,y:o.y,r:4,vr:big?78:56,color:tone.core,life:.18,max:.18,width:big?3:2,decel:3});
  fxSpawnStepRing(o.x,o.y,tone.core,big?10:8,big?24:18,.18,big?6:5,o.heal?'slime':(big?'spark':'glass'));
  for(let i=0;i<n;i++){
    const a=rnd(0,TAU), sp=rnd(40,big?150:110), jump=rnd(big?180:150,big?280:220);
    addP({x:o.x,y:o.y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp*.7,life:rnd(.82,1.08),r:rnd(2.8,big?5.6:4.4),
      color:Math.random()<.3?tone.hot:tone.core,kind:'rock',rot:rnd(0,TAU),vr:rnd(-12,12),drag:2.8,z:0,vz:jump});
  }
  fxBurstCubes(o.x,o.y,0,big?7:4,big?4.2:3.8,big?7.2:5.8,Math.PI,50,big?170:120,[tone.core,tone.hot,'#ffffff'],{
    radial:true,scatter:5,lifeMin:.36,lifeMax:.82,vzMin:60,vzMax:200,grav:860,lift:12,mat:o.heal?'slime':(big?'spark':'glass'),bounce:.2,friction:.62,bounces:1,spin:12,hot:big
  });
}
function fxOrbToast(o,amount,combo){
  const heal=!!o.heal, refKey=heal?'healToast':'xpToast', timeKey=heal?'healToastT':'xpToastT';
  let t=FX[refKey];
  if(!(FX[timeKey]>0&&t&&t.life>0)){
    if(dmgTexts.length>=120) dmgTexts.shift();
    t={x:player.x,y:player.y-(heal?44:58),text:'',color:'#ffffff',scale:1.2,life:1,max:1,vy:-54,vx:rnd(-8,8),value:0,combo:0};
    dmgTexts.push(t); FX[refKey]=t;
  }
  FX[timeKey]=.3;
  t.value=(t.value||0)+amount; t.combo=Math.max(t.combo||0,combo||0);
  const lift=Math.min(.6,t.combo*.03)+(heal ? .08 : 0)+(o.val>=10 ? .1 : 0), mix=clamp(t.combo/10,0,.72);
  t.text=(heal?'治疗 +':'经验 +')+Math.round(t.value);
  t.color=typeof mixColor==='function'?mixColor(fxOrbTone(o).core,'#ffffff',mix):fxOrbTone(o).core;
  t.scale=Math.min(2.1,(heal?1.35:1.4)+lift+Math.min(.16,Math.log10(Math.max(1,t.value))*0.12));
  t.life=1.02; t.max=1.02; t.vy=-54-Math.min(28,t.combo*2.2); t.vx=rnd(-6,6);
  t.x=player.x+rnd(-4,4); t.y=player.y-(heal?46:60);
}
function fxOrbPickup(o,amount,combo){
  const tone=fxOrbTone(o), heal=!!o.heal, big=heal||o.val>=10, amp=1+Math.min(1.7,combo*.12)+(big ? .22 : 0);
  const life=.28+Math.min(.18,amp*.06), baseR=heal?24:20;
  rings.push({x:player.x,y:player.y,r:10,vr:(220+amp*75),color:tone.core,life,max:life,width:3.5+amp*1.1,decel:2.6});
  if(big||combo>=3) rings.push({x:player.x,y:player.y,r:14,vr:(170+amp*50),color:tone.hot,life:life*.95,max:life*.95,width:2.5+amp*.8,decel:2.3});
  fxSpawnStepRing(player.x,player.y,tone.core,12,28+amp*16,.22,6,big?'spark':(heal?'slime':'glass'));
  const n=Math.ceil((heal?12:10)+(big?4:0)+combo*1.3);
  for(let i=0;i<n;i++){
    const a=rnd(0,TAU), sp=rnd(100,230+combo*14), rr=baseR+rnd(-6,8);
    addP({x:player.x+Math.cos(a)*rr*.35,y:player.y-6+Math.sin(a)*rr*.18,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp*.65-rnd(20,120),
      life:rnd(.24,.52),r:rnd(2.3,4.8),r1:0,color:Math.random()<.28?'#ffffff':(Math.random()<.45?tone.hot:tone.core),
      kind:Math.random()<.35?'glow':'spark',drag:2.3,hot:true});
  }
  fxBurstCubes(player.x,player.y-4,0,8+combo+(big?4:0),4.2,7.4+Math.min(2,combo*.15),Math.PI,100,220+combo*18,[tone.core,tone.hot,'#ffffff'],{
    radial:true,scatter:10,lifeMin:.24,lifeMax:.58,vzMin:35,vzMax:170,grav:820,lift:18,mat:heal?'slime':(big?'spark':'glass'),bounce:.12,friction:.66,bounces:0,spin:15,hot:true
  });
  if(!heal){
    FX.xpFlash=Math.min(1.25,FX.xpFlash+.44+Math.min(.42,combo*.045)+(big ? .14 : 0));
    FX.xpFlashCombo=Math.max(FX.xpFlashCombo,combo);
    FX.xpFlashColor=tone.core;
  }
  fxOrbToast(o,amount,combo);
  sound.play('pickup');
}
function fxLevelUp(){
  playerArtLevelUp();
  sound.play('level'); screenFlash('255,220,120',.2);
  rings.push({x:player.x,y:player.y,r:10,vr:520,color:'#ffd54f',life:.65,max:.65,width:6,decel:2.5});
  fxSpawnViewportPulse('#ffd54f',{count:22,sizeMin:6,sizeMax:11,speedMin:110,speedMax:240,lifeMin:.28,lifeMax:.62,vzMin:0,vzMax:150,mat:'spark',hot:true});
  fxSpawnStepRing(player.x,player.y,'#ffffff',14,42,.3,7,'glass');
  for(let i=0;i<Math.ceil(36*FX.q);i++) addP({x:player.x+rnd(-40,40),y:player.y+rnd(-40,40),vx:rnd(-40,40),
    vy:rnd(-260,-90),life:rnd(.6,1.2),r:rnd(2.5,5),r1:0,color:pick(['#ffd54f','#fff3b0','#ffffff']),kind:'glow',drag:1.2});
  fxBurstCubes(player.x,player.y,0,22,4.8,8.6,Math.PI,90,240,['#ffd54f','#fff3b0','#ffffff','#ff9de2'],{
    radial:true,scatter:18,lifeMin:.44,lifeMax:1,vzMin:50,vzMax:200,grav:760,lift:30,mat:'spark',bounce:.12,friction:.7,bounces:0,spin:18,hot:true
  });
}
function fxPlayerDeath(){
  slowmo(.9,.25); screenFlash('255,60,60',.5); FX.zoom=.01;
  bloodBurst(player.x,player.y,2.4); explosion(player.x,player.y,'#ff5252',2.6);
  rings.push({x:player.x,y:player.y,r:10,vr:700,color:'#ff5252',life:.7,max:.7,width:8,decel:2});
}
function fxReset(){
  FX.decals=[]; FX.cracks=[]; FX.queue=[]; FX.flash=0; FX.hurt=0; FX.zoom=0; FX.slowT=0; FX.stage=0; FX.arenaT=0; FX.stageT=0;
  FX.xpFlash=0; FX.xpFlashCombo=0; FX.xpFlashColor='#4fd1ff'; FX.xpToast=null; FX.xpToastT=0; FX.healToast=null; FX.healToastT=0;
  FX.hitFrame=-1; FX.hitFrameUsed=0; FX.critWindow=-1; FX.critCount=0;
  FX.lpx=player.x; FX.lpy=player.y; FX.rumble=0; game.shake=0; CAMERA.life=0; CAMERA.cooldown=0;
}
function updateOrbEffects(dt){
  const vac=game.phase==='wipe'||game.phase==='clear'||game.phase==='warning'||(game.phase==='hunt'&&game.waveState==='break');
  for(const o of orbs){
    if(!o._fxDrop){ o._fxDrop=1; fxOrbDrop(o); }
    if(!inViewport(o,90)) continue;
    const tone=fxOrbTone(o), big=!!o.heal||o.val>=10, d=dist(o,player), attract=vac||o.vac||d<S.pickup||d<26;
    const rate=(attract?4.8:(big?2.5:1.7))*FX.q;
    if(Math.random()<dt*rate){
      const a=rnd(0,TAU), rr=(o.r+(big?6:4))*rnd(.25,1.15), py=o.y+rnd(-18,-2);
      addP({x:o.x+Math.cos(a)*rr,y:py+Math.sin(a)*rr*.35,vx:rnd(-20,20),vy:rnd(-54,-12),life:rnd(.22,.48),r:rnd(2.2,4),
        r1:0,color:Math.random()<.4?tone.hot:tone.core,kind:Math.random()<.5?'glow':'spark',drag:2,hot:true});
    }
    if(o.life<2.5&&Math.random()<dt*5.5*FX.q){
      addP({x:o.x+rnd(-10,10),y:o.y+rnd(-14,2),vx:rnd(-18,18),vy:rnd(-70,-24),life:rnd(.16,.34),r:rnd(2.1,3.7),
        r1:0,color:tone.hot,kind:'spark',drag:2.4,hot:true});
    }
  }
}
function updateEffects(dt){
  FX.budget=90*FX.q;
  for(let i=FX.queue.length-1;i>=0;i--){ const q=FX.queue[i]; q.t-=dt; if(q.t<=0){ FX.queue.splice(i,1); q.fn(); } }
  for(let i=particles.length-1;i>=0;i--){
    const p=particles[i]; p.life-=dt;
    if(p.life<=0){
      if(p.kind==='cube'&&p.landDecal&&Math.random()<.55) addDecal(p.x,p.y,p.landDecalScale||5,p.landDecalColor||p.color,p.landDecalAlpha||.12,'other');
      particles[i]=particles[particles.length-1]; particles.pop(); continue;
    }
    if(p.orbit){ p.ang+=p.va*dt; p.rad-=p.vrad*dt; p.x=p.cx+Math.cos(p.ang)*p.rad; p.y=p.cy+Math.sin(p.ang)*p.rad; continue; }
    if(p.kind==='rock'||p.kind==='cube'){
      p.vz-=(p.kind==='cube'?(p.grav||920):980)*dt;
      p.z+=p.vz*dt;
      if(p.z<=0){
        p.z=0;
        if(p.kind==='cube'){
          const canBounce=(p.bounces===undefined||p.bounces>0)&&Math.abs(p.vz)>70;
          p.vz=canBounce?-p.vz*(p.bounce===undefined?.32:p.bounce):0;
          if(canBounce&&p.bounces!==undefined) p.bounces--;
          p.vx*=p.friction===undefined?.6:p.friction;
          p.vy*=p.friction===undefined?.6:p.friction;
          if(!canBounce&&p.landDecal&&Math.random()<.4){ addDecal(p.x,p.y,p.landDecalScale||5,p.landDecalColor||p.color,p.landDecalAlpha||.12,'other'); p.landDecal=0; }
        }else{
          p.vz=Math.abs(p.vz)>90?-p.vz*.38:0; p.vx*=.55; p.vy*=.55;
        }
      }
    }
    const k=Math.max(0,1-(p.drag||0)*dt); p.vx*=k; p.vy*=k;
    if(p.grav) p.vy+=p.grav*dt;
    p.x+=p.vx*dt; p.y+=p.vy*dt; if(p.vr) p.rot+=p.vr*dt;
  }
  for(let i=blood.length-1;i>=0;i--){
    const b=blood[i]; b.life-=dt; b.vy+=b.grav*dt; b.x+=b.vx*dt; b.y+=b.vy*dt;
    if(b.life<=0){ if(Math.random()<.3) decalSplat(b.x,b.y,b.r*1.5,b.color,.4); blood[i]=blood[blood.length-1]; blood.pop(); }
  }
  for(const t of dmgTexts){
    t.life-=dt; t.y+=t.vy*dt; t.x+=t.vx*dt; t.vy*=.94;
    if(t.hopV!==undefined){
      t.hopV+=380*dt; t.hop=(t.hop||0)+t.hopV*dt;
      if(t.hop>0){
        t.hop=0;
        if(!(t._bounced)){ t._bounced=1; t.hopV=-Math.abs(t.hopV)*(t.crit?.45:(t.hot?.38:.32)); }
        else t.hopV=0;
      }
    }
  }
  dmgTexts=dmgTexts.filter(t=>t.life>0);
  for(const b of bolts) b.life-=dt;
  bolts=bolts.filter(b=>b.life>0);
  for(const d of dashTrails) d.life-=dt;
  dashTrails=dashTrails.filter(d=>d.life>0);
  for(const a of afterimages) a.life-=dt;
  afterimages=afterimages.filter(a=>a.life>0);
  for(const r of rings){ r.life-=dt; r.r+=r.vr*dt; if(r.decel) r.vr*=Math.max(0,1-r.decel*dt); }
  rings=rings.filter(r=>r.life>0);
  for(const d of FX.decals) d.life-=dt;
  FX.decals=FX.decals.filter(d=>d.life>0);
  for(const c of FX.cracks) c.life-=dt;
  FX.cracks=FX.cracks.filter(c=>c.life>0);
  FX.flash=Math.max(0,FX.flash-dt*2.4); FX.hurt=Math.max(0,FX.hurt-dt*2.2);
  FX.arenaT=Math.max(0,FX.arenaT-dt*.8); FX.stageT=Math.max(0,FX.stageT-dt*.9);
  FX.xpFlash=Math.max(0,FX.xpFlash-dt*3.4); FX.xpFlashCombo=Math.max(0,FX.xpFlashCombo-dt*12);
  FX.xpToastT=Math.max(0,FX.xpToastT-dt); FX.healToastT=Math.max(0,FX.healToastT-dt);
  if(FX.xpToast&&FX.xpToast.life<=0) FX.xpToast=null;
  if(FX.healToast&&FX.healToast.life<=0) FX.healToast=null;
  updateOrbEffects(dt);
}
function emitAmbient(dt){
  FX.moving=Math.hypot(player.x-FX.lpx,player.y-FX.lpy)/Math.max(dt,.001)>20;
  FX.lpx=player.x; FX.lpy=player.y; if(FX.moving) FX.walk+=dt*16;
  FX.footT-=dt;
  if(FX.moving&&FX.footT<=0){
    FX.footT=.09;
    fxSpawnDustBurst(player.x,player.y+player.r,2,['#6c625c','#96897d'],{
      scatter:6,sizeMin:4.2,sizeMax:7.2,speedMin:10,speedMax:44,lifeMin:.22,lifeMax:.48,vzMin:0,vzMax:44,grav:620,lift:4,mat:'wool',drag:2.2
    });
  }
  const rs=ultStage();
  if(rs!==FX.stage){ FX.stage=rs; }
  const coil=equippedWeapon()&&equippedWeapon().id==='coil'?equippedWeapon():null;
  if(coil){ const s=wStats('coil',coil.lv);
    if(Math.random()<dt*s.radius*.4*FX.q){ const a=rnd(0,TAU), d=s.radius*Math.sqrt(Math.random());
      addP({x:player.x+Math.cos(a)*d,y:player.y+Math.sin(a)*d,vx:rnd(-14,14),vy:-70,life:.8,r:rnd(3,6),r1:0,color:'#ff9a40',kind:'glow',drag:1}); } }
  if(game.overclockT>0&&Math.random()<dt*26*FX.q) fxAddCubeParticle(player.x+rnd(-16,16),player.y+rnd(-22,10),'#9fd8ff',rnd(4,7),{vx:rnd(-26,26),vy:rnd(-50,-8),life:rnd(.22,.48),vz:rnd(10,60),grav:220,mat:'spark',blend:'add',bounce:0,bounces:0,hot:true});
  if(game.feastT>0&&Math.random()<dt*18*FX.q) fxAddCubeParticle(player.x+rnd(-14,14),player.y+rnd(-14,10),'#ff8fb3',rnd(4,7),{vx:rnd(-22,22),vy:rnd(-36,18),life:rnd(.28,.56),vz:rnd(8,44),grav:180,mat:'slime',blend:'add',bounce:0,bounces:0});
  if(player.bloodShield>0&&Math.random()<dt*10*FX.q) fxAddCubeParticle(player.x+rnd(-18,18),player.y+rnd(-20,8),'#ffd1e0',rnd(4,6),{vx:rnd(-12,12),vy:rnd(-18,12),life:rnd(.3,.58),vz:rnd(6,30),grav:120,mat:'glass',blend:'add',bounce:0,bounces:0});
  if(player.phaseT>0&&Math.random()<dt*12*FX.q) fxAddCubeParticle(player.x+rnd(-18,18),player.y+rnd(-22,8),'#7ee0ff',rnd(4,6),{vx:rnd(-18,18),vy:rnd(-28,10),life:rnd(.22,.46),vz:rnd(8,30),grav:120,mat:'glass',blend:'add',bounce:0,bounces:0});
  if((game.moveCharge||0)>2&&Math.random()<dt*10*FX.q) fxAddCubeParticle(player.x-rnd(-8,8),player.y+rnd(-2,14),'#7ee0ff',rnd(4,6),{vx:rnd(-18,18),vy:rnd(16,58),life:rnd(.18,.36),vz:rnd(0,20),grav:200,mat:'glass',blend:'add',bounce:0,bounces:0});
  for(const c of gasClouds) if(Math.random()<dt*c.r*.25*FX.q) addP({x:c.x+rnd(-c.r,c.r)*.8,y:c.y+rnd(-c.r,c.r)*.6,vx:rnd(-8,8),vy:rnd(-30,-6),life:.9,r:5,r1:10,color:'#8bd14a',kind:'glow'});
  for(const p of projectiles){ const tr=p._tr||(p._tr=[]); tr.push(p.x,p.y); if(tr.length>18)tr.splice(0,2); }
}
function adaptQuality(raw){
  FX.qAcc+=raw; FX.qN++; FX.qT+=raw;
  if(FX.qT>1.2){ const avg=FX.qAcc/FX.qN, pStress=particles.length/Math.max(1,fxCap()), cellStress=(typeof BLK!=='undefined'&&BLK&&BLK.budget)?BLK.cells/BLK.budget:0;
    const stress=Math.max(pStress,cellStress);
    FX.qT=0; FX.qAcc=0; FX.qN=0;
    if(avg>.026||stress>.92) FX.q=Math.max(.42,FX.q-(stress>1.08?.18:.12));
    else if(avg<.0185&&stress<.72&&FX.q<1) FX.q=Math.min(1,FX.q+.08);
  }
}
