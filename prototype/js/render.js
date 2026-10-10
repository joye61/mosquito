'use strict';
/* 公共绘制：网/危险区/经验球 / 特效粒子 / 蚊王战氛围与警报 / 屏幕层。蚊子、蚊王、主角、拾取物分别见 draw_enemy.js / draw_boss.js / draw_player.js / draw_pickups.js */

function webMesh(g,x,y,R,alpha,rot=0){
  penMat(g,'wool');
  circle(g,x,y,R,'#ffffff',alpha*.07); circle(g,x,y,R,'#ffffff',alpha,1);
  for(let i=0;i<10;i++){
    const a=rot+i*TAU/10;
    line(g,x,y,x+Math.cos(a)*R,y+Math.sin(a)*R,'#ffffff',1,alpha);
  }
  for(let i=1;i<5;i++)circle(g,x,y,R*i/5,'#ffffff',alpha*.7,1);
}
function arcStroke(g,x,y,r,a0,a1,color,width,alpha){
  g.moveTo(x+Math.cos(a0)*r,y+Math.sin(a0)*r).arc(x,y,r,a0,a1).stroke({color,width,alpha,cap:'round'});
}
function hexRing(g,x,y,r,color,alpha,width=2,rot=0){
  const pts=[]; for(let i=0;i<6;i++){ const a=rot+i*TAU/6; pts.push(x+Math.cos(a)*r,y+Math.sin(a)*r); }
  g.poly(pts).stroke({color,width,alpha});
}
function beamPoly(g,x,y,ang,len,w,color,alpha){
  const dx=Math.cos(ang)*len,dy=Math.sin(ang)*len,px=-Math.sin(ang)*w,py=Math.cos(ang)*w;
  g.poly([x+px,y+py,x+dx+px,y+dy+py,x+dx-px,y+dy-py,x-px,y-py]).fill({color,alpha});
}

function drawWebsAndHazards(){
  const l=scene.layers.hazards, wg=scene.layers.webs.graphics, hg=l.graphics;
  for(const w of webNets)if(inViewport(w,w.R))webMesh(wg,w.x,w.y,w.R*Math.min(1,.4+w.age*4),Math.min(1,w.life/.6)*.8,w.rot);
  drawZones(l,hg);
  for(const h of hazards){
    if(!inViewport(h,h.r+80))continue;
    const p=h.warn>0?clamp(1-h.warn/h.wmax,0,1):1;
    if(h.kind==='web'){
      webMesh(hg,h.x,h.y,h.r*(h.warn>0?.4+.6*p:1),h.warn>0?.35+.4*p:.85*Math.min(1,h.life/.8),h.x*.01);
      if(h.warn>0) circle(hg,h.x,h.y,h.r,'#ffffff',.5,2); continue; }
    if(h.kind==='tornado'){
      penMat(hg,'glass');
      if(h.warn>0){ circle(hg,h.x,h.y,h.r,'#e1f5fe',.6,2); circle(hg,h.x,h.y,h.r*(1-p)+3,'#ffffff',.8,2); continue; }
      glow(l,h.x,h.y,h.r*2.4,'#8fdcff',.5);
      for(let arm=0;arm<5;arm++){
        for(let i=0;i<=20;i++){ const f=i/20, a=FX.t*7+arm*TAU/5+f*4.5, rr=h.r*(.25+f*.95), x=h.x+Math.cos(a)*rr, y=h.y+Math.sin(a)*rr*.62-f*h.r*.4;
          if(i===0)hg.moveTo(x,y); else hg.lineTo(x,y); }
        hg.stroke({color:arm%2?'#e1f5fe':'#8fdcff',width:3,alpha:.75}); }
      continue; }
    const c=h.color||(h.kind==='strike'?'#ffd646':h.cloud?'#c6ff4a':'#8cdc3c');
    penMat(hg,h.kind==='strike'?'spark':'slime');
    circle(hg,h.x,h.y,h.r,c,h.warn>0?.06+p*.16:.25*Math.min(1,h.life));
    circle(hg,h.x,h.y,h.r,c,.6,2);
    if(h.warn>0)circle(hg,h.x,h.y,h.r*(1-p)+3,c,.8,2);
    else if(h.cloud){ glow(l,h.x,h.y,h.r*1.5,c,.4); for(let i=0;i<4;i++){ const a=FX.t*1.5+i*TAU/4; circle(hg,h.x+Math.cos(a)*h.r*.5,h.y+Math.sin(a)*h.r*.5,3,'#f0ff7a',.9); } }
    else if(h.grow&&h.r<h.rMax) circle(hg,h.x,h.y,h.rMax,c,.22,1.5);
  }
  for(const e of enemies){
    if(!e.king)continue;
    const ai=e.ai, w=ai.warn;
    penMat(hg,'stone');
    if(w){
      const c=w.color||'#ff6e5a', a=.15+w.p*.2;
      if(w.kind==='band'){
        const dx=Math.cos(w.ang)*w.len,dy=Math.sin(w.ang)*w.len;
        const px=-Math.sin(w.ang)*w.w/2,py=Math.cos(w.ang)*w.w/2;
        hg.poly([w.x+px,w.y+py,w.x+dx+px,w.y+dy+py,w.x+dx-px,w.y+dy-py,w.x-px,w.y-py])
          .fill({color:c,alpha:a}).stroke({color:c,width:2,alpha:.8});
        line(hg,w.x,w.y,w.x+dx*w.p,w.y+dy*w.p,'#ffd1b0',3,.8);
      }else{
        circle(hg,w.x,w.y,w.r,c,a); circle(hg,w.x,w.y,w.r,c,.8,2);
        circle(hg,w.x,w.y,Math.max(3,w.r*(1-w.p)),c,.7,2);
      }
    }
    const col=ai.formColor||e.king.glow;
    penMat(hg,'spark');
    for(const b of ai.beams||[]){
      const x0=b.both?b.x-Math.cos(b.ang)*b.len:b.x, y0=b.both?b.y-Math.sin(b.ang)*b.len:b.y, L=b.both?b.len*2:b.len;
      if(b.warn){ beamPoly(hg,x0,y0,b.ang,L,b.w*.5,col,.35); line(hg,x0,y0,x0+Math.cos(b.ang)*L,y0+Math.sin(b.ang)*L,'#ffffff',1.5,.5); }
      else{ beamPoly(hg,x0,y0,b.ang,L,b.w*1.8,col,.18); beamPoly(hg,x0,y0,b.ang,L,b.w,col,.5); beamPoly(hg,x0,y0,b.ang,L,b.w*.35,'#ffffff',.9);
        if(!b.both) glow(l,b.x+Math.cos(b.ang)*L,b.y+Math.sin(b.ang)*L,b.w*3,col,.7); }
    }
    if(ai.tether){
      penMat(hg,'slime');
      const on=ai.tether.on, n=14;
      for(let i=0;i<n;i++){ const f0=i/n,f1=(i+.55)/n, ph=(FX.t*2+i*.3)%1;
        line(hg,e.x+(player.x-e.x)*f0,e.y+(player.y-e.y)*f0,e.x+(player.x-e.x)*f1,e.y+(player.y-e.y)*f1,on?'#ff1744':'#7a2a34',on?5:2,on?.5+.4*ph:.35); }
      if(on) glow(l,player.x,player.y,36,'#ff1744',.7);
    }
  }
}
const ORB_RENDER_ART = {
  crystal(){
    return [
      B(-2,-2,0,4,4,2,'#40c4ff','glass'),
      B(-1,-1,2,2,2,2,'#d7fbff','glass',.96),
      B(-2,-1,1,1,2,2,'#89e0ff','glass',.92),
      B(1,-1,1,1,2,2,'#188fff','glass',.88),
      B(-1,-2,1,2,1,2,'#aef1ff','glass',.85),
      B(-1,1,1,2,1,1,'#0d8dff','glass',.78),
    ];
  },
  gold(){
    return [
      B(-3,-3,0,6,6,3,'#ffd54f','metal'),
      B(-2,-2,3,4,4,2,'#fff0a8','metal'),
      B(-1,-1,5,2,2,1,'#ffffff','spark',.9),
      B(-3,-2,1,1,4,3,'#ffec85','metal',.92),
      B(2,-2,1,1,4,3,'#ffb300','metal',.86),
      B(-1,-3,2,2,1,2,'#ffe38f','metal',.84),
      B(-1,2,2,2,1,2,'#ffbe2e','metal',.8),
    ];
  },
  heal(){
    return [
      B(-1,-3,0,2,6,2,'#6ee07a','slime'),
      B(-3,-1,0,6,2,2,'#6ee07a','slime'),
      B(-1,-1,2,2,2,2,'#ffffff','bone'),
      B(-1,-2,1,2,4,1,'#b8ffbf','slime',.92),
      B(-2,-1,1,4,2,1,'#b8ffbf','slime',.92),
      B(-1,-1,4,2,2,1,'#eaffea','glass',.78),
    ];
  }
};
function orbRenderStyle(o){
  if(o.heal){
    const major=o.heal>=.1;
    return { key:'heal', tint:major?'#95f89a':'#6ee07a', core:major?'#86f591':'#6ee07a', hot:'#effff0', baseMat:'slime', orbitMat:'glass', baseSize:major?24:21, pillarH:major?82:72, vox:major?5.6:5.2, orbit:major?4:3 };
  }
  if(o.val>=10) return { key:'gold', tint:'#ffffff', core:'#ffd54f', hot:'#fff3b0', baseMat:'spark', orbitMat:'metal', baseSize:24, pillarH:88, vox:5.6, orbit:4 };
  if(o.val>=4) return { key:'crystal', tint:'#72dbff', core:'#56ccff', hot:'#e8fbff', baseMat:'glass', orbitMat:'glass', baseSize:21, pillarH:74, vox:5.1, orbit:3 };
  return { key:'crystal', tint:'#4cc8ff', core:'#40c4ff', hot:'#d8f7ff', baseMat:'glass', orbitMat:'glass', baseSize:18, pillarH:62, vox:4.8, orbit:2 };
}
function orbRenderBody(l,o,x,y,spin,alpha){
  const s=orbRenderStyle(o), yaw=voxYaw(spin,8);
  const entry=s.key==='heal'
    ? voxTex('render_orb_heal',ORB_RENDER_ART.heal,yaw,8,6)
    : s.key==='gold'
      ? voxTex('render_orb_gold',ORB_RENDER_ART.gold,yaw,8,6)
      : voxTex('render_orb_crystal',ORB_RENDER_ART.crystal,yaw,8,6);
  voxDraw(l,entry,x,y,s.vox*.92,s.hot,alpha*.25,false,'add');
  voxDraw(l,entry,x,y,s.vox,s.tint||0xffffff,alpha,false,'normal');
}
function orbRenderColumn(l,s,x,y,alpha,height,pulse){
  const steps=Math.max(3,Math.round(height/12));
  for(let i=0;i<steps;i++){
    const f=i/Math.max(1,steps-1), py=y+12-f*height, sz=Math.max(5,s.baseSize*(.18+.1*(1-f))+pulse*(1-f)*2.5);
    blk(l,x,py,sz,i===steps-1?s.hot:s.core,alpha*(.18+.28*(1-f)),s.baseMat,'add');
  }
  putBlock(l,'tile',s.baseMat,x,y+11,s.baseSize,mixColor(s.core,'#ffffff',.14),alpha*.42,'add');
  putBlock(l,'tile',s.baseMat,x,y+13,s.baseSize*.68,mixColor(s.core,'#ffffff',.32),alpha*.52,'add');
}
/* 经验球 = 悬浮的宝石方块（蓝：玻璃，金：金属）；治疗球 = 带白色十字的果冻方块 */
function drawOrbs(){
  const l=scene.layers.orbs;
  const pr=S.pickup, vac=game.phase==='wipe'||game.phase==='clear'||game.phase==='warning'||(game.phase==='hunt'&&game.waveState==='break');
  for(const o of orbs){
    if(!inViewport(o,o.heal||o.val>=10?34:28))continue;
    const s=orbRenderStyle(o), d=dist(o,player), attract=vac||o.vac||d<pr||d<26, spin=FX.t*.9+o.phase*.8;
    const blink=o.life<2.5?(.38+.62*(Math.floor((FX.t*18+o.phase*9))%2?1:.22)):1;
    const pulse=1+Math.sin(o.phase+FX.t*4.2)*.08+(attract?.08:0);
    const alpha=clamp((o.life<2.5?blink:1)*(attract?1.06:1),.18,1);
    const bodyY=o.y+Math.sin(o.phase+FX.t*4.2)*(o.heal?3.6:3)+(attract?-1.5:0);
    const columnH=s.pillarH*(1+(o.life<2.5?.1:0));
    orbRenderColumn(l,s,o.x,o.y,alpha,columnH,pulse-1);
    orbRenderBody(l,o,o.x,bodyY,spin,alpha);
    blk(l,o.x-4,bodyY-9,5.5,s.hot,alpha*.72,o.heal?'bone':(o.val>=10?'spark':'bone'),'add');
    for(let i=0;i<s.orbit;i++){
      const a=spin*1.55+i*TAU/s.orbit, rx=14+(o.val>=10?5:0), ry=7+(o.heal?2:0);
      blk(l,o.x+Math.cos(a)*rx,bodyY-1+Math.sin(a)*ry*.52,5.2+(i%2)*.8,i%2?s.hot:s.core,alpha*(.52+.16*Math.sin(spin+i)),s.orbitMat,'add');
    }
    if(attract&&d>10){
      const a=Math.atan2(o.y-player.y,o.x-player.x), n=o.heal||o.val>=10?4:3;
      for(let i=0;i<n;i++){
        const f=(i+1)/(n+1), tx=o.x+Math.cos(a)*(8+f*20), ty=bodyY+Math.sin(a)*(4+f*10);
        blk(l,tx,ty,Math.max(4,9-f*3)*pulse,i===0?s.hot:s.core,alpha*(.48-i*.1),i===0?'spark':s.baseMat,'add');
      }
    }
    if(o.val>=10){
      for(let i=0;i<3;i++){
        const a=spin*1.8+i*TAU/3, rx=20, ry=11;
        blk(l,o.x+Math.cos(a)*rx,bodyY-1+Math.sin(a)*ry*.35,6.5,s.hot,alpha*.78,'spark','add');
      }
    }
    if(o.life<2.5){
      const t=Math.floor(FX.t*10+o.phase*7)%3;
      blk(l,o.x+(t-1)*6,bodyY-15,5.2,s.hot,alpha*.65,'spark','add');
    }
  }
}

/* 蚊子与实心障碍一起按 y 排序绘制：靠下的在前，方块体积才有正确的遮挡；
   在主角前方（更靠下）的障碍物改由 front 图层盖在主角之上，见 sceneryDrawSolidsFront */
const _drawOrder=[];
function drawMosquitoes(){
  const l=scene.layers.enemies,g=l.graphics;
  _drawOrder.length=0;
  for(const e of enemies) if(inViewport(e,e.r*4+60)) _drawOrder.push(e);
  if(obstaclePhase()) for(const o of mapWorld.solids) if(o.y<=player.y&&inViewport(o,170)) _drawOrder.push(o);
  _drawOrder.sort((a,b)=>(a.king?a.y+a.r*.6:a.y)-(b.king?b.y+b.r*.6:b.y));
  for(const e of _drawOrder){ penMat(g,'stone'); if(e.shape) sceneryDrawSolid(l,e); else if(e.king) drawBoss(l,g,e); else drawMosquito(l,g,e); }
}
function drawEffects(){
  const l=scene.layers.effects,g=l.graphics;
  penMat(g,'glass');
  for(const r of rings) if(inViewport(r,r.r+24)){
    const a=clamp(r.life/r.max,0,1), radius=Math.max(8,r.r), cell=Math.max(4,Math.min(12,(r.width||3)*2.1));
    const steps=Math.max(10,Math.min(48,Math.ceil(TAU*radius/Math.max(10,cell*1.45))));
    for(let i=0;i<steps;i++){
      const ang=i*TAU/steps+radius*.004, x=r.x+Math.cos(ang)*radius, y=r.y+Math.sin(ang)*radius;
      blk(l,x,y,cell,r.color,a*(.72+.18*Math.sin(ang*2+FX.t*10)),(r.width||3)>4?'metal':'glass',(r.width||3)>5?'add':'normal');
      if((r.width||3)>4&&i%2===0) blk(l,x,y,Math.max(3,cell*.52),'#ffffff',a*.28,'bone','add');
    }
  }
  penMat(g,'spark');
  for(const b of bolts){
    if(!b.path||Math.floor(FX.t*30)!==b.frame){
      b.frame=Math.floor(FX.t*30); b.path=[];
      for(let k=1;k<b.pts.length;k++){
        const from=b.pts[k-1],to=b.pts[k],n=Math.max(2,Math.ceil(dist(from,to)/24));
        if(k===1)b.path.push(from);
        for(let i=1;i<n;i++){
          const f=i/n,jitter=rnd(-(b.amp||14),b.amp||14)*Math.sin(f*Math.PI),a=Math.atan2(to.y-from.y,to.x-from.x);
          b.path.push({x:from.x+(to.x-from.x)*f-Math.sin(a)*jitter,y:from.y+(to.y-from.y)*f+Math.cos(a)*jitter});
        }
        b.path.push(to);
      }
    }
    const a=clamp(b.life/b.max,0,1);
    for(let i=1;i<b.path.length;i++){
      const p=b.path[i-1],q=b.path[i];
      const len=Math.max(1,dist(p,q)), n=Math.max(1,Math.ceil(len/Math.max(8,(b.width||2)*5)));
      for(let k=0;k<=n;k++){
        const f=k/n, x=p.x+(q.x-p.x)*f, y=p.y+(q.y-p.y)*f;
        const sz=Math.max(3,(b.width||2)*(b.soft?(k%2?2:2.45):(k%2?3.3:4.1)));
        if(b.halo) blk(l,x,y,sz*2.1,b.halo,a*.34,'spark','add');
        blk(l,x,y,sz,b.color||'#7ec8ff',a*(b.soft?.36:.6),'spark','add');
        if(!b.soft||k%2===0) blk(l,x,y,Math.max(2.5,sz*(b.soft?.38:.54)),'#ffffff',a*(b.soft?.3:1),'bone','add');
      }
      if(typeof weaponVfxLineBlocks==='function'){
        const dense=Math.max(10,18-Math.min(8,b.width||3));
        weaponVfxLineBlocks(l,p.x,p.y,q.x,q.y,dense,Math.max(4,(b.width||3)*1.28),b.color||'#7ec8ff',a*.32,'spark','add',(b.amp||14)*.16,b.frame+i*1.7);
      }
    }
    if(typeof weaponVfxSparkCross==='function'){
      const tip=b.path[b.path.length-1], head=b.path[0];
      weaponVfxSparkCross(l,head.x,head.y,Math.max(5,(b.width||3)*2.1),b.color||'#7ec8ff',a*.3);
      weaponVfxSparkCross(l,tip.x,tip.y,Math.max(6,(b.width||3)*2.6),'#ffffff',a*.44);
    }
  }
  const drawCubeFx=(x,y,size,color,alpha,mat='stone',blend,rot=0)=>{
    if(alpha<=.01||size<=.5) return;
    const tex=scene.textures['cube_'+mat]||scene.textures.cube_stone;
    const s=nextSprite(l,tex);
    setAnchor(s,CUBE_AX,CUBE_AY);
    const k=size*CUBE_K/tex.width;
    s.scale.set(k,k); s.position.set(x,y); s.tint=hex(color); s.alpha=Math.min(1,alpha);
    setRot(s,rot||0);
    setBlend(s,blend||((BLOCK_MATS[mat]&&BLOCK_MATS[mat].emit)?'add':'normal'));
    BLK.cells++;
  };
  const drawCrossFx=(p,a)=>{
    const grow=1+(1-a)*(p.grow||.72), size=Math.max(4,(p.size||8)*grow), cell=Math.max(4,size*.56), arm=Math.max(cell,size*.72);
    const col=p.color||'#ffffff', blend=p.hot?'add':'normal';
    drawCubeFx(p.x,p.y,cell*1.18,'#ffffff',Math.min(1,a*(p.alpha||1)),p.hot?'spark':'bone',blend,p.rot||0);
    drawCubeFx(p.x-arm,p.y,cell,col,a*(p.alpha||1),p.hot?'spark':'bone',blend,p.rot||0);
    drawCubeFx(p.x+arm,p.y,cell,col,a*(p.alpha||1),p.hot?'spark':'bone',blend,p.rot||0);
    drawCubeFx(p.x,p.y-arm,cell,col,a*(p.alpha||1),p.hot?'spark':'bone',blend,p.rot||0);
    drawCubeFx(p.x,p.y+arm,cell,col,a*(p.alpha||1),p.hot?'spark':'bone',blend,p.rot||0);
  };
  const drawStepRingFx=(p,a)=>{
    const prog=1-a, radius=(p.r||8)+((p.r1===undefined?p.r:p.r1)-(p.r||8))*prog, cell=Math.max(4,p.cell||6);
    const steps=Math.max(2,Math.min(8,Math.round(radius/cell))), span=steps*cell, stride=a<.42?2:1;
    for(let i=-steps;i<=steps;i+=stride){
      const off=i*cell;
      drawCubeFx(p.x+off,p.y-span,cell,p.color,a*.95,p.mat);
      drawCubeFx(p.x+off,p.y+span,cell,p.color,a*.95,p.mat);
      if(i>-steps&&i<steps){
        drawCubeFx(p.x-span,p.y+off,cell,p.color,a*.9,p.mat);
        drawCubeFx(p.x+span,p.y+off,cell,p.color,a*.9,p.mat);
      }
    }
  };
  for(const b of blood) if(inViewport(b,24)){
    const ba=Math.min(1,b.life/b.max*1.6), sz=Math.max(3,b.r*1.8);
    blk(l,b.x-b.vx*.022,b.y-b.vy*.022,sz*1.12,b.color,ba*.45,'slime');
    blk(l,b.x,b.y,sz,b.color,ba,'slime');
    blk(l,b.x,b.y-1,Math.max(3,sz*.48),mixColor(b.color,'#ffffff',.18),ba*.55,'bone');
  }
  for(const p of particles){
    const a=clamp(p.life/p.max,0,1);
    const rBase=p.kind==='cube'?(p.size||3)*.6:p.kind==='cross'?(p.size||8):p.kind==='stepRing'?Math.max(p.r||0,p.r1||0):(p.r||0);
    const r1Base=p.kind==='stepRing'?Math.max(p.r||0,p.r1||0):(p.r1===undefined?rBase:p.r1);
    const r=Math.max(.1,rBase+(r1Base-rBase)*(1-a));
    if(!inViewport(p,r*3))continue;
    if(p.kind==='spark'){
      const sz=Math.max(3,p.r*1.8);
      blk(l,p.x-p.vx*.035,p.y-p.vy*.035,sz*.7,p.color,a*.6,'spark');
      blk(l,p.x,p.y,sz,p.hot?'#ffffff':p.color,a,'spark');
    }else if(p.kind==='cube'){
      const sz=Math.max(3,(p.size||r*2)*(.82+.22*Math.abs(Math.cos(p.rot||0))));
      drawCubeFx(p.x,p.y-(p.z||0),sz,p.hot?'#ffffff':p.color,Math.min(1,a*1.2),p.mat||'stone',p.blend||(p.hot?'add':'normal'),p.rot||0);
      if(p.hot) drawCubeFx(p.x,p.y-(p.z||0),sz*.7,p.color,a*.55,p.mat||'spark','add',p.rot||0);
    }else if(p.kind==='cross'){
      drawCrossFx(p,a);
    }else if(p.kind==='stepRing'){
      drawStepRingFx(p,a);
    }else if(p.kind==='rock'||p.kind==='shard'){
      if(p.wing){
        const wingSize=Math.max(4,r*2.6), ang=p.rot||0;
        blk(l,p.x,p.y-(p.z||0),wingSize,p.color,Math.min(1,a*1.8),'glass','add');
        blk(l,p.x+Math.cos(ang)*wingSize*.4,p.y-(p.z||0)+Math.sin(ang)*wingSize*.2,Math.max(3,wingSize*.55),'#ffffff',a*.45,'bone','add');
      }else blk(l,p.x,p.y-(p.z||0),Math.max(3,r*2*(.8+.2*Math.abs(Math.cos(p.rot||0)))),p.color,Math.min(1,a*2),'stone');
    }else if(p.kind==='streak'){
      /* 冲刺速度线：沿运动方向排布的方块光点链（取代平板光条），保持全方块语言 */
      const len=Math.max(7,r*2.2);
      for(let i=0;i<3;i++){
        const f=(i-1)*.5, sz=Math.max(3,5.2-i*1.1);
        blk(l,p.x+Math.cos(p.rot)*f*len,p.y+Math.sin(p.rot)*f*len,sz,p.color,a*(1-i*.28),'spark','add');
      }
    }else if(p.kind==='smoke'){
      /* 烟雾：三面立方体羊毛方块（软块烟云），取代单面平铺 */
      blk(l,p.x,p.y,Math.max(4,r*2),p.color,a*.5,'wool');
    }else blk(l,p.x,p.y,Math.max(3,p.kind==='flash'?r*1.2:r*1.7),p.color,Math.min(1,a*1.5),'fire');
  }
  const nums=scene.layers.numbers;
  for(const t of dmgTexts)if(inViewport(t,100)){
    const age=t.max-t.life, alpha=clamp(t.life/(t.max*.36),0,1), hop=t.hop||0;
    const pop=age<.08?.62+age*7.2:age<.22?1.28-(age-.08)*1.9:1;
    const mergeBoost=1+Math.min(.18,((t.merge||1)-1)*.05), typeBoost=t.crit?1.18:(t.hot?1.1:1);
    const pulse=t.crit?Math.sin(age*18)*.06:0, size=Math.round((t.kind==='damage'?16:14)*t.scale*(t.hot?1.06:1));
    const scale=Math.min(2.6,(pop+pulse)*mergeBoost*typeBoost), ink=typeof BLK!=='undefined'?BLK.ink:'#1b1230';
    label(nums,t.text,t.x+2,t.y+hop+2,size,ink,alpha*.82,scale*(t.kind==='damage'?1.08:1.02));
    if(t.kind==='damage'&&(t.crit||t.hot||(t.merge||1)>1)){
      label(nums,t.text,t.x,t.y+hop+1,size+(t.crit?2:1),t.crit?'#fff7c2':(t.hot?'#ffd3aa':'#f1f6ff'),alpha*.3,scale*1.08);
    }
    label(nums,t.text,t.x,t.y+hop,size,t.color,alpha,scale);
  }
}

/* ---------- 蚊王战氛围与警报仪式 ---------- */
/* 方块暗角：屏幕边缘一圈圈向内收的方形色带 */
function blockVignette(l,color,alpha,rings=6,step=7,thick=8){
  const f=l.flat;
  for(let i=0;i<rings;i++){ const pad=i*step; f.rect(pad,pad,Math.max(1,W-pad*2),Math.max(1,H-pad*2)).stroke({color,width:thick,alpha:alpha*(1-i/rings)}); }
}
function drawBossMood(l,g){
  if(!game.arena||(game.phase!=='boss'&&game.phase!=='intro'))return;
  const k=KINGS[game.stage-1], b=enemies.find(e=>e.king&&!e.isClone), col=(b&&b.ai.formColor)||k.glow, phase=b?b.ai.phase:1, pulse=.5+.5*Math.sin(FX.t*(2.4+.3*phase)), flash=FX.arenaT;
  const f=l.flat, alpha=.08+.06*pulse+flash*.3;
  blockVignette(l,col,alpha,7,7,9);
  const band=14+phase*2, pad=10+phase*4, hot=hex(mixColor(col,'#ffffff',.45));
  f.rect(0,0,W,band).fill({color:hot,alpha:.05+.02*pulse});
  f.rect(0,H-band,W,band).fill({color:hot,alpha:.05+.02*pulse});
  f.rect(0,0,band,H).fill({color:hot,alpha:.04+.02*pulse});
  f.rect(W-band,0,band,H).fill({color:hot,alpha:.04+.02*pulse});
  for(const [cx,cy,ax,ay] of [[pad,pad,1,1],[W-pad,pad,-1,1],[pad,H-pad,1,-1],[W-pad,H-pad,-1,-1]]){
    for(let i=0;i<3;i++){
      blk(l,cx+ax*i*18,cy,12-i*2,col,.48-.08*i,'metal');
      blk(l,cx,cy+ay*i*18,12-i*2,col,.48-.08*i,'metal');
    }
    blk(l,cx+ax*8,cy+ay*8,10,'#ffffff',.3+.18*pulse,'glass','add');
  }
}
/* 危险区：整屏压暗 + 安全圈挖空。按 32px 网格逐格铺“警示地砖”，安全圈内的格子被挖掉，边缘自然呈阶梯状 */
function drawZones(l,g){
  for(const z of zones){
    const col=z.kind==='toxic'?'#6fbf3a':z.kind==='storm'?'#7fb4ff':'#ff4d5e', ring=z.kind==='toxic'?'#d4ff3a':z.kind==='storm'?'#e1f5fe':'#ffe9a6';
    const mat=z.kind==='toxic'?'slime':z.kind==='storm'?'glass':'metal';
    const p=clamp(1-z.warn/z.wmax,0,1), pulse=.5+.5*Math.sin(FX.t*14), a=.2+.22*p+.12*pulse*p, cs=32;
    const hex0=hex(col);
    for(let iy=Math.floor((view.y-60)/cs);iy<=Math.floor((view.y+H+60)/cs);iy++)for(let ix=Math.floor((view.x-60)/cs);ix<=Math.floor((view.x+W+60)/cs);ix++){
      const cx=(ix+.5)*cs,cy=(iy+.5)*cs; let safe=false;
      for(const c of z.circles) if(Math.hypot(cx-c.x,cy-c.y)<=c.r){ safe=true; break; }
      if(!safe) putBlock(l,'tile',mat,cx,cy,cs,hex0,a);
    }
    penMat(g,z.kind==='storm'?'spark':mat);
    for(const c of z.circles){
      circle(g,c.x,c.y,c.r,ring,.95,9); circle(g,c.x,c.y,c.r*(1-p*.15),'#ffffff',.58,4);
      glow(l,c.x,c.y,c.r*1.6,ring,.35+.2*pulse);
      for(let i=0;i<10;i++){ const a2=FX.t*1.2+i*TAU/10; blk(l,c.x+Math.cos(a2)*c.r*.78,c.y+Math.sin(a2)*c.r*.78,10,ring,.74,'glass','add'); }
      for(let i=0;i<4;i++){
        const a2=i*TAU/4+FX.t*.35;
        blockArrow(l,c.x+Math.cos(a2)*c.r*1.18,c.y+Math.sin(a2)*c.r*1.18,a2+Math.PI,9,ring,.88,'spark');
      }
      label(l,'安全',c.x,c.y-18,16,'#ffffff',.95);
      label(l,'进入光圈',c.x,c.y+14,12,ring,.92);
    }
    const msg='▲ '+(z.kind==='toxic'?'消毒':'storm'===z.kind?'避雷':'神谕')+' · '+Math.max(0,z.warn).toFixed(1)+'s 躲进光圈';
    label(l,msg,view.x+W/2,view.y+H*.28,22,ring,.98,1+.05*pulse);
    label(l,'危险区即将引爆',view.x+W/2,view.y+H*.32,13,'#ffffff',.86);
  }
}
function drawWarning(l,g){
  const t=game.phaseT, k=KINGS[game.stage-1], cy=H*.46, f=l.flat;
  f.rect(0,0,W,H).fill({color:0x000000,alpha:Math.min(.66,t*.75)});
  f.rect(0,0,W,H).fill({color:0x2a0008,alpha:.18*Math.min(1,t)});
  const rate=t<2.4?.9:1.6, beat=Math.pow(Math.max(0,Math.sin(t*TAU*rate)),6);
  blockVignette(l,'#ff1428',(.08+.6*beat)*Math.min(1,t*1.4),11,8,10);
  if(t>1.8){
    const fr=clamp((t-1.8)/2.9,0,1), rad=lerp(8,Math.min(W,H)*.5,fr*fr);
    penMat(g,'stone'); g.ellipse(W/2,cy,rad*1.15,rad*.85).fill({color:0x000000,alpha:.55*fr});
    glow(l,W/2,cy,rad*1.5,'#5a0010',.4*fr);
    if(fr>.62){ const ea=clamp((fr-.62)/.25,0,1)*(Math.floor(t*6)%5?1:.4), ex=rad*.32;
      for(const sx of [-1,1]){ glow(l,W/2+sx*ex,cy-rad*.18,rad*.2,k.glow,ea*.9);
        blk(l,W/2+sx*ex,cy-rad*.18,Math.max(8,rad*.12),hex(k.glow),ea,'spark'); blk(l,W/2+sx*ex,cy-rad*.18,Math.max(4,rad*.05),'#ffffff',ea,'bone'); } }
  }
  const bt=clamp((t-.9)/.3,0,1);
  if(bt>0){
    const bw=W*bt, bx=(W-bw)/2, bh=Math.min(130,H*.2), by=cy-bh/2, flick=Math.floor(t*9)%2?1:.62;
    f.rect(bx,by,bw,bh).fill({color:0x000000,alpha:.86});
    f.rect(bx,by,bw,bh).fill({color:'#b3001b',alpha:.28*flick});
    f.rect(bx,by,bw,bh).stroke({color:'#ffd54f',width:4,alpha:.75*flick});
    const sw=26, off=(t*140)%(sw*2);
    for(const sy of [by-12,by+bh]){
      f.rect(bx,sy,bw,12).fill({color:0x14080a,alpha:1});
      for(let x=bx-sw*2+off;x<bx+bw;x+=sw*2){ const x0=Math.max(bx,x), x1=Math.min(bx+bw,x+sw); if(x1>x0) f.rect(x0,sy,x1-x0,12).fill('#ffcf1f'); }
    }
    for(const [cx,cy0,ax,ay] of [[bx+18,by+18,1,1],[bx+bw-18,by+18,-1,1],[bx+18,by+bh-18,1,-1],[bx+bw-18,by+bh-18,-1,-1]]){
      for(let i=0;i<3;i++){
        blk(l,cx+ax*i*14,cy0,10-i*2,'#ffd54f',.72*flick,'metal');
        blk(l,cx,cy0+ay*i*14,10-i*2,'#ffd54f',.72*flick,'metal');
      }
    }
    if(bt>=1){
      label(l,'WARNING',W/2,cy-bh*.12,Math.round(clamp(W*.095,46,118)),'#ff2b2b',flick,1+.04*Math.sin(t*30));
      label(l,'▲ 巨大生命反应 正在接近 ▲',W/2,cy+bh*.3,Math.round(clamp(W*.02,15,26)),'#ffd54f',flick);
      label(l,k.name+' · '+k.epithet,W/2,cy+bh*.05,Math.round(clamp(W*.024,18,30)),k.glow,.94);
    }
  }
  if(t>WARNING_LEN-.2) f.rect(0,0,W,H).fill({color:0xffffff,alpha:clamp((t-(WARNING_LEN-.2))/.2,0,1)*.9});
}
function drawArena(l,g){
  drawBossMood(l,g);
  const b=enemies.find(e=>e.king&&!e.isClone); if(!b) return;
  const col=(b.ai&&b.ai.formColor)||b.king.glow, pulse=.5+.5*Math.sin(FX.t*(3+b.ai.phase*.4)), step=56;
  for(let x=24;x<W-24;x+=step){
    blk(l,x,18,10,col,.46+.18*pulse,'metal');
    blk(l,x,H-18,10,col,.46+.18*pulse,'metal');
  }
  for(let y=24;y<H-24;y+=step){
    blk(l,18,y,10,col,.46+.18*pulse,'metal');
    blk(l,W-18,y,10,col,.46+.18*pulse,'metal');
  }
}
/* 屏幕边缘的指示箭头：由方块排成的箭头 */
function blockArrow(l,x,y,a,size,color,alpha,mat='metal'){
  const c=Math.cos(a),s=Math.sin(a);
  for(let i=0;i<3;i++){ const back=-i*size*.7, wide=(2-i)*size*.55;
    for(const side of wide?[-1,1]:[0]) blk(l,x+c*back-s*side*wide,y+s*back+c*side*wide,size*.62,color,alpha,mat); }
  blk(l,x+c*size*.7,y+s*size*.7,size*.7,color,alpha,mat);
}
function drawScreen(){
  const l=scene.layers.screen,g=l.graphics,f=l.flat;
  const red=Math.max(FX.hurt*.7,game.warning>0?.35:0,game.state==='playing'&&player.hp/player.maxhp<.35?.25:0,game.lockLv>=2?.12*game.lockLv*(.6+.4*Math.sin(FX.t*6)):0);
  blockVignette(l,red>0?'#ff1428':'#020610',red>0?red:.12,8,6,8);
  if(FX.flash>0){
    const [r,b,c]=FX.flashRgb.split(',').map(Number);
    f.rect(0,0,W,H).fill({color:r<<16|b<<8|c,alpha:Math.min(FX.flash,.85)});
  }
  if(game.state!=='playing')return;
  if(FX.xpFlash>0){
    const p=clamp(game.xp/game.xpNeed,0,1), tip=clamp(p*W,42,W-42), span=Math.min(240,86+FX.xpFlashCombo*16), x0=clamp(tip-span*.7,0,W-8);
    const a=FX.xpFlash*(.7+.3*Math.sin(FX.t*24)), core=hex(FX.xpFlashColor), hot=mixColor(FX.xpFlashColor,'#ffffff',.58);
    f.rect(x0,0,Math.min(W-x0,span),16).fill({color:core,alpha:.13*a});
    for(let i=0;i<Math.ceil(span/18);i++){
      const bx=x0+i*18, da=1-Math.abs((bx+9-tip))/span;
      if(da<=0)continue;
      f.rect(bx,2,14,10).fill({color:hot,alpha:.2*a*da});
    }
    for(let i=0;i<3;i++){
      const ox=(i-1)*14, py=8+Math.sin(FX.t*14+i*1.8)*2;
      blk(l,tip+ox,py,8-i, i===1?'#ffffff':FX.xpFlashColor, a*(.9-i*.18), i===1?'bone':'spark','add');
    }
  }
  if(game.phase==='warning') drawWarning(l,g);
  if(game.arena) drawArena(l,g);
  else if(!window.GAME_PRESENTATION?.hideMinimap){
    /* 外框右缘距屏幕 12px、下缘距屏幕 46px，与左下角图标区（left:12px / bottom:46px）左右对称、底边齐平 */
    const size=Math.min(112,W*.2,H*.22),x=W-size-17,y=H-size-51;
    f.rect(x-5,y-5,size+10,size+10).fill({color:'#07101e',alpha:.8}).stroke({color:'#759eaf',width:2,alpha:.7});
    const sx=size/WORLD.width,sy=size/WORLD.height;
    f.rect(x+view.x*sx,y+view.y*sy,Math.min(W,WORLD.width)*sx,Math.min(H,WORLD.height)*sy).stroke({color:'#7893ac',width:1});
    for(const p of pickups) f.rect(x+p.x*sx-2,y+p.y*sy-2,4,4).fill(p.color);
    for(const fc of mapWorld.facilities) f.rect(x+fc.x*sx-1.5,y+fc.y*sy-1.5,3,3).fill(fc.kind==='lamp'?'#ffe066':'#8fdcff');
    f.rect(x+player.x*sx-3,y+player.y*sy-3,6,6).fill('#ffffff');
  }
  for(const p of pickups){
    const px=p.x-view.x,py=p.y-view.y;
    if(px>=35&&px<=W-35&&py>=105&&py<=H-75)continue;
    const cx=W/2,cy=H/2,dx=px-cx,dy=py-cy;
    const topPad=Math.min(W<600?180:110,H*.3);
    const k=Math.min((W/2-30)/Math.max(1,Math.abs(dx)),Math.max(20,H/2-topPad)/Math.max(1,Math.abs(dy)));
    const ax=cx+dx*k,ay=cy+dy*k,a=Math.atan2(dy,dx);
    blockArrow(l,ax,ay,a,12,hex(p.color),1);
    label(l,`${Math.round(dist(p,player))} · ${Math.ceil(p.life)}s`,ax,ay+22,11,p.color);
  }
  for(const t of game.telegraphs){
    if(t.ax==null||t.ax===undefined)continue;
    const px=t.ax-view.x,py=t.ay-view.y;
    if(px>=0&&px<=W&&py>=0&&py<=H)continue;
    const cx=W/2,cy=H/2,dx=px-cx,dy=py-cy, k=Math.min((W/2-24)/Math.max(1,Math.abs(dx)),(H/2-24)/Math.max(1,Math.abs(dy)));
    const ax=cx+dx*k,ay=cy+dy*k,a=Math.atan2(dy,dx),pulse=.55+.45*Math.sin(FX.t*14);
    for(let i=0;i<3;i++){ const o=-i*13; blockArrow(l,ax+Math.cos(a)*o,ay+Math.sin(a)*o,a,10,0xff4d4d,(.85-i*.22)*pulse,'fire'); }
  }
  if(joy.active&&!window.GAME_PRESENTATION?.domJoystick){
    penMat(g,'stone');
    circle(g,joy.ox,joy.oy,60,'#ffffff',.15); circle(g,joy.ox,joy.oy,60,'#ffffff',.5,6);
    blk(l,joy.ox+joy.dx,joy.oy+joy.dy,34,0x4fd1ff,.7,'glass');
  }
}function renderScene(){
  beginScene();
  const sh=CAMERA.enabled?game.shake*CAMERA.life/CAMERA.duration:0,t=(CAMERA.duration-CAMERA.life)*48;
  const z=CAMERA.enabled?1+Math.min(FX.zoom,.01):1;
  scene.world.scale.set(z);
  const rum=FX.rumble||0;
  scene.world.position.set(W/2-(view.x+W/2)*z+Math.cos(t)*sh+Math.sin(FX.t*71)*rum,H/2-(view.y+H/2)*z+Math.sin(t*1.15)*sh*.65+Math.cos(FX.t*83)*rum*.8);
  drawGround(); drawEnvironment(); drawRanges(); drawWeaponGround(); drawWebsAndHazards(); drawTelegraphs(); drawOrbs(); drawMosquitoes();
  drawPickups(); drawShots(); drawPlayer(); sceneryDrawSolidsFront(); drawDashAndAura(); drawWeaponUlt(); drawEffects(); drawScreen();
  endScene();
}
