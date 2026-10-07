'use strict';
/* 武器与战斗预警的绘制：地面层（蚊子之下）/ 上层（蚊子之上）/ 预警（怪潮阵型、自爆引信、俯冲、毒液）
   每把武器的造型随等级放大，质变（Lv5/9/13/17）时形态本身改变。 */


const weaponVfxMats = { block:'metal', frost:'glass', fire:'fire', gas:'slime', dragon:'glass', thunder:'spark', flame:'fire', bat:'stone', web:'wool', gust:'glass', cluster:'metal', cracker:'wool', laser:'spark', fence:'metal' };
function weaponVfxPen(g,mat,blend){ penMat(g,mat,blend||'normal'); return g; }
function weaponVfxPulse(seed=0,speed=1){ return .5+.5*Math.sin(FX.t*speed+seed); }
function weaponVfxProjPhi(p,fallback=0){
  if((p.vx||0)||(p.vy||0)) return Math.atan2(p.vy||0,p.vx||1);
  if(p.tx!==undefined&&p.ty!==undefined) return Math.atan2(p.ty-p.y,p.tx-p.x);
  return fallback;
}
function weaponVfxHash01(seed,a=0,b=0){
  const n=Math.sin(seed*127.1+a*311.7+b*74.7)*43758.5453123;
  return n-Math.floor(n);
}
function weaponVfxLoop01(seed,speed=1,offset=0){
  let t=FX.t*speed+seed+offset;
  t-=Math.floor(t);
  return t<0?t+1:t;
}
function weaponVfxEase(t){
  t=clamp(t,0,1);
  return t*t*(3-2*t);
}
function weaponVfxZoneCount(r,min,max,step=34,bonus=0){
  return clamp(min+Math.floor(r/step)+bonus,min,max);
}
function weaponVfxR(r,soft=64,k=.38,cap=150){
  r=Math.max(0,r||0);
  return r<=soft?r:Math.min(cap,soft+(r-soft)*k);
}
function weaponVfxDensity(r,soft=64,k=.38,cap=150,min=.42){
  if(r<=soft) return 1;
  return clamp(weaponVfxR(r,soft,k,cap)/Math.max(r,1),min,1);
}
function weaponVfxA(alpha,r,soft=64,min=.34){
  if(alpha<=0) return 0;
  if(r<=soft) return alpha;
  return alpha*weaponVfxDensity(r,soft,.38,150,min);
}
function weaponVfxS(size,soft=28,k=.45,cap=60){
  size=Math.max(0,size||0);
  return size<=soft?size:Math.min(cap,soft+(size-soft)*k);
}
function weaponVfxLight(color){
  const v=hex(color), rr=(v>>16)&255, gg=(v>>8)&255, bb=v&255;
  return (rr+gg+bb)/3>=214;
}
function weaponVfxLayerA(alpha,size,color,blend,min=.34){
  let a=weaponVfxA(alpha,size,28,min);
  if(weaponVfxLight(color)) a*=size>42?.72:.84;
  if(blend==='add') a*=size>42?.82:.9;
  return a;
}
const weaponVfxRawBlk=blk, weaponVfxRawPutBlock=putBlock;
function weaponVfxBlk(l,x,y,size,color,alpha=1,mat='stone',blend,cap=60){
  const vis=weaponVfxS(size,28,.45,cap), a=weaponVfxLayerA(alpha,vis,color,blend,mat==='spark'||mat==='fire'?.28:.34);
  if(vis>0&&a>0) weaponVfxRawBlk(l,x,y,vis,color,a,mat,blend);
}
function weaponVfxPutBlock(l,kind,mat,x,y,size,color,alpha=1,blend,cap=60){
  const vis=weaponVfxS(size,28,.45,cap), a=weaponVfxLayerA(alpha,vis,color,blend,mat==='spark'||mat==='fire'?.28:.34);
  if(vis>0&&a>0) weaponVfxRawPutBlock(l,kind,mat,x,y,vis,color,a,blend);
}
function weaponVfxGlow(l,x,y,r,color,alpha=1,soft=64,k=.34,cap=110){
  const vis=weaponVfxR(r,soft,k,cap);
  if(vis<=0||alpha<=0) return;
  let a=weaponVfxA(alpha,r,soft,.18);
  a=Math.min(weaponVfxLight(color)?.16:.2,a);
  if(a>0) sprite(l,scene.textures.glow,x,y,vis*2,vis*2,color,a,0,'add');
}
function weaponVfxSnowflakeGlyph(l,x,y,size,alpha,seed=0){
  const pulse=.88+.12*Math.sin(FX.t*3.2+seed);
  const nodes=[[0,0,1.15,'#ffffff'],[1,0,.92,'#eaf8ff'],[-1,0,.92,'#eaf8ff'],[0,1,.92,'#eaf8ff'],[0,-1,.92,'#eaf8ff'],[1,1,.6,'#f7fdff'],[-1,1,.6,'#f7fdff'],[1,-1,.6,'#f7fdff'],[-1,-1,.6,'#f7fdff']];
  for(const [gx,gy,sk,col] of nodes){
    const wob=1+.06*Math.sin(FX.t*5+seed+gx*1.3+gy*.8);
    const k=(gx||gy) ? .7 : 1;
    weaponVfxBlk(l,x+gx*size*.72,y+gy*size*.52,Math.max(4,size*sk*wob),col,alpha*k*pulse,'glass');
  }
}
function weaponVfxFireColumn(l,x,y,size,height,color,alpha,seed=0,hot=false){
  const steps=clamp(Math.round(height),3,5);
  for(let i=0;i<steps;i++){
    const t=i/Math.max(1,steps-1), sway=Math.sin(FX.t*8+seed*5+i*1.6)*size*.08*(1-t);
    const yy=y-i*size*.38;
    const sz=Math.max(4,size*(1-t*.2)*(1+.08*Math.sin(FX.t*9+seed+i)));
    const col=t>.72?'#ffffff':t>.38?mixColor('#fff2b8','#ffb74d',(t-.38)/.34):mixColor(color,'#ffb74d',t*.55);
    weaponVfxBlk(l,x+sway,yy,sz,col,alpha*(.95-.13*i),'fire','add');
    if(hot&&i<steps-1) weaponVfxBlk(l,x-sway*.45,yy-size*.18,Math.max(3,sz*.52),mixColor('#ffd180','#ffffff',t*.5),alpha*(.5-.08*i),'fire','add');
    if((hot||i===0)&&i<steps-1){
      weaponVfxBlk(l,x+sway+Math.sin(seed+i)*size*.28,yy-size*.12,Math.max(3,sz*.28),mixColor('#ffb74d','#ffffff',t*.3),alpha*(.16+.08*(1-t)),'fire','add');
      if(hot&&t<.5) weaponVfxBlk(l,x-sway-Math.cos(seed+i*2)*size*.24,yy-size*.06,Math.max(3,sz*.2),'#5a473b',alpha*.12,'stone');
    }
  }
}
function weaponVfxSparkCross(l,x,y,size,color,alpha){
  weaponVfxBlk(l,x,y,Math.max(4,size*.72),'#ffffff',alpha*.95,'spark','add');
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]) weaponVfxBlk(l,x+dx*size*.62,y+dy*size*.44,Math.max(3,size*.42),color,alpha*.6,'spark','add');
}
function weaponVfxLineBlocks(l,x0,y0,x1,y1,step,size,color,alpha,mat='stone',blend='normal',jitter=0,seed=0){
  const d=Math.hypot(x1-x0,y1-y0)||1, n=Math.max(1,Math.ceil(d/Math.max(3,step)));
  const nx=-(y1-y0)/d, ny=(x1-x0)/d;
  for(let i=0;i<=n;i++){
    const t=i/n, sway=jitter?Math.sin(seed+i*1.7+FX.t*8)*(1-Math.abs(.5-t)*1.5)*jitter:0;
    const px=x0+(x1-x0)*t+nx*sway, py=y0+(y1-y0)*t+ny*sway, sz=size*(.8+.22*Math.sin(seed+i*.9));
    weaponVfxBlk(l,px,py,sz,color,alpha*(.92-.24*t),mat,blend);
    if((blend==='add'||mat==='spark'||mat==='fire')&&alpha>.2&&(i%2===0||i===n)){
      weaponVfxBlk(l,px+nx*sz*.12,py+ny*sz*.12,Math.max(3,sz*.42),'#ffffff',alpha*.24,mat,'add');
    }
  }
}
function weaponVfxRingBlocks(l,x,y,r,count,size,color,alpha,mat='stone',phase=0,squash=1,blend='normal'){
  const vr=weaponVfxR(r,64,.38,150), density=weaponVfxDensity(r,64,.38,150,.48), n=Math.max(3,Math.min(count,Math.round(count*(.5+.5*density))));
  for(let i=0;i<n;i++){
    const a=phase+i*TAU/n, rr=vr*(.92+.1*Math.sin(phase*1.7+i*1.9+FX.t*1.8));
    weaponVfxBlk(l,x+Math.cos(a)*rr,y+Math.sin(a)*rr*squash,size*(.82+.2*Math.sin(i+FX.t*5)),color,alpha,mat,blend);
  }
}
function weaponVfxArcBlocks(l,x,y,r,a0,a1,count,size,color,alpha,mat='stone',blend='normal',squash=1){
  const vr=weaponVfxR(r,64,.38,150), density=weaponVfxDensity(r,64,.38,150,.48), n=Math.max(3,Math.min(count,Math.round(count*(.54+.46*density))));
  for(let i=0;i<=n;i++){
    const t=i/Math.max(1,n), a=a0+(a1-a0)*t;
    weaponVfxBlk(l,x+Math.cos(a)*vr,y+Math.sin(a)*vr*squash,size*(.84+.16*Math.sin(i+FX.t*6)),color,alpha*(.82+.18*Math.sin(i*.8)),mat,blend);
  }
}
function weaponVfxFieldTiles(l,x,y,r,mat,c0,c1,alpha,count=8,seed=0,squash=1){
  const vr=weaponVfxR(r,64,.38,150), density=weaponVfxDensity(r,64,.38,150,.5), n=Math.max(3,Math.min(count,Math.round(count*(.54+.46*density)))), sz=clamp(vr*.16,10,26);
  for(let i=0;i<n;i++){
    const a=seed+i*TAU/n+Math.sin(seed+i)*.15;
    const rr=vr*(.18+.62*((Math.sin(seed*13+i*7.1)+1)*.5));
    weaponVfxPutBlock(l,'tile',mat,x+Math.cos(a)*rr,y+Math.sin(a)*rr*squash,sz*(.75+.25*((i%3)+1)/3),mixColor(c0,c1,(i%n)/Math.max(1,n-1)),alpha*(i%2?.55:.72));
  }
}
function weaponVfxScatterBlocks(l,x,y,r,count,sizeMin,sizeMax,c0,c1,alpha,seed=0,mat='stone',blend='normal',rise=0,squash=1){
  const vr=weaponVfxR(r,64,.38,150), density=weaponVfxDensity(r,64,.38,150,.46), n=Math.max(3,Math.min(count,Math.round(count*(.5+.5*density)))), visRise=weaponVfxR(rise,24,.45,84);
  for(let i=0;i<n;i++){
    const cyc=weaponVfxLoop01(seed*1.37+i*.173,.3+(i%4)*.05,seed*.11), aa=weaponVfxHash01(seed,i,1)*TAU+Math.sin(FX.t*(1.1+(i%3)*.18)+seed+i)*.16;
    const rr=vr*(.12+.76*weaponVfxHash01(seed,i,2)), lift=visRise?cyc*visRise:0, tw=weaponVfxHash01(seed,i,4);
    const px=x+Math.cos(aa)*rr, py=y+Math.sin(aa)*rr*squash-lift;
    const sz=Math.max(3,sizeMin+(sizeMax-sizeMin)*(1-cyc)*(.4+.6*weaponVfxHash01(seed,i,3)));
    weaponVfxBlk(l,px,py,sz,mixColor(c0,c1,tw),alpha*(.26+.5*(1-cyc)),mat,blend);
    if(cyc>.84){
      const burst=(cyc-.84)/.16, off=4+burst*(5+sz*.45), col=tw>.55?c1:c0;
      weaponVfxBlk(l,px+Math.cos(aa+1.2)*off,py-burst*7,Math.max(3,sz*.46),col,alpha*.18*(1-burst),mat,blend);
      weaponVfxBlk(l,px+Math.cos(aa-1.1)*off*.72,py-burst*4,Math.max(3,sz*.34),mixColor(col,'#ffffff',.2),alpha*.15*(1-burst),mat,blend);
    }
  }
}
function weaponVfxRing(g,l,x,y,r,color,alpha,mat,width=3,fillAlpha=.06,preserveR=false){
  const rr=preserveR?r:weaponVfxR(r,64,.38,150), strokeA=preserveR?alpha:weaponVfxA(alpha,r,64,.42), fillA=Math.min(weaponVfxLight(color)?.12:.18,weaponVfxA(alpha*fillAlpha,r,64,.18));
  weaponVfxPen(g,mat,mat==='spark'||mat==='fire'?'add':'normal');
  if(fillAlpha>0&&rr<185&&fillA>0) circle(g,x,y,rr,color,fillA);
  circle(g,x,y,rr,shadeColor(color,1.18),strokeA,width);
  circle(g,x,y,Math.max(6,rr-width*3),shadeColor(color,1.45),preserveR?alpha*.3:strokeA*.3,1.4);
  if(alpha>.2) weaponVfxGlow(l,x,y,rr*1.16,color,alpha*.2);
}
function weaponVfxJagBolt(g,l,x0,y0,x1,y1,color,alpha,width,jag=10,mat='spark'){
  const d=Math.hypot(x1-x0,y1-y0)||1, a=Math.atan2(y1-y0,x1-x0), n=Math.max(2,Math.ceil(d/24));
  let px=x0, py=y0;
  weaponVfxPen(g,mat,mat==='spark'||mat==='fire'?'add':'normal');
  for(let i=1;i<=n;i++){
    const t=i/n, off=i===n?0:Math.sin(FX.t*24+i*2.4+x0*.01+y0*.01)*(jag*(.35+.65*Math.sin(t*Math.PI)));
    const x=x0+(x1-x0)*t-Math.sin(a)*off, y=y0+(y1-y0)*t+Math.cos(a)*off;
    line(g,px,py,x,y,shadeColor(color,.94),width*1.9,alpha*.34);
    line(g,px,py,x,y,'#ffffff',Math.max(1,width*.58),alpha*.96);
    if(i<n) weaponVfxBlk(l,x,y,Math.max(4,width*1.5),color,alpha*.52,mat,mat==='spark'||mat==='fire'?'add':'normal');
    px=x; py=y;
  }
}
function weaponVfxLightningColumn(g,l,x,y,h,w,color,alpha){
  const ww=weaponVfxS(w,10,.42,22);
  weaponVfxJagBolt(g,l,x,y-h,x,y,color,alpha,ww,14,'spark');
  weaponVfxJagBolt(g,l,x-ww*.55,y-h*.82,x+ww*.2,y,color,alpha*.8,Math.max(2,ww*.72),10,'spark');
  weaponVfxGlow(l,x,y,Math.max(18,ww*6),color,alpha*.75);
  weaponVfxBlk(l,x,y,Math.max(6,ww*1.7),'#ffffff',alpha*.85,'spark','add');
}
function weaponVfxFlame(l,x,y,size,color,alpha,hot=false){
  const core=hot?'#ffffff':'#fff2b8', shell=shadeColor(color,.96);
  weaponVfxBlk(l,x,y-size*.22,size,shell,alpha*.9,'fire','add');
  weaponVfxBlk(l,x,y-size*.58,Math.max(4,size*.72),mixColor(core,color,.2),alpha,'fire','add');
  weaponVfxBlk(l,x,y-size*.95,Math.max(3,size*.42),core,alpha*.7,'fire','add');
}
function weaponVfxFlameHead(l,x,y,a,size,color,alpha,blue=false){
  const nx=-Math.sin(a), ny=Math.cos(a), core=blue?'#ffffff':'#fff2ba', horn=blue?'#bfe7ff':'#ffd180';
  weaponVfxBlk(l,x,y,size*.95,color,alpha*.76,'fire','add');
  weaponVfxBlk(l,x+Math.cos(a)*size*.6,y+Math.sin(a)*size*.6,Math.max(5,size*.72),core,alpha*.9,'fire','add');
  weaponVfxBlk(l,x-Math.cos(a)*size*.5+nx*size*.42,y-Math.sin(a)*size*.5+ny*size*.42,Math.max(4,size*.48),horn,alpha*.52,'fire','add');
  weaponVfxBlk(l,x-Math.cos(a)*size*.5-nx*size*.42,y-Math.sin(a)*size*.5-ny*size*.42,Math.max(4,size*.48),horn,alpha*.52,'fire','add');
  weaponVfxBlk(l,x+nx*size*.3,y+ny*size*.3,Math.max(3,size*.22),'#ffffff',alpha*.95,'fire','add');
  weaponVfxBlk(l,x-nx*size*.3,y-ny*size*.3,Math.max(3,size*.22),'#ffffff',alpha*.95,'fire','add');
}
function weaponVfxHeroGhost(l,x,y,scale,color,alpha,mat='glass'){
  const s=scale;
  weaponVfxBlk(l,x,y-s*.72,s*.58,color,alpha*.9,mat);
  weaponVfxBlk(l,x,y-s*.18,s*.74,color,alpha*.75,mat);
  weaponVfxBlk(l,x-s*.34,y+s*.34,s*.28,color,alpha*.6,mat);
  weaponVfxBlk(l,x+s*.34,y+s*.34,s*.28,color,alpha*.6,mat);
  weaponVfxBlk(l,x-s*.48,y-s*.08,s*.24,color,alpha*.55,mat);
  weaponVfxBlk(l,x+s*.48,y-s*.08,s*.24,color,alpha*.55,mat);
}
function weaponVfxLaserMeta(s,i){
  const cols=['#ff6b6b','#ff9f40','#ffe66d','#7cff8c','#66f2ff','#7d9dff','#d789ff'];
  const c=s.spectral?cols[i%cols.length]:(s.mesh?'#ffd6ef':s.prisms?'#ff96c4':'#ff6fa8');
  return { c, core:mixColor(c,'#ffffff',.48) };
}
function weaponVfxIceBuild(tall=false){
  const c0=mixColor(WEAPON_COLOR.frost,'#ffffff',.28), c1=mixColor(WEAPON_COLOR.frost,'#ffffff',.66);
  return mirrorX([
    B(0,-1,0,1,2,tall?4:3,c0,'glass',.8),
    B(1,0,1,1,1,tall?3:2,mixColor(c0,c1,.45),'glass',.75),
    B(0,0,tall?4:3,1,1,1,c1,'glass',.92),
  ]);
}
function weaponVfxBatBuild(frame=0){
  const wingZ=[4,2,3][frame], span=[4,5,3][frame], body='#2b1737', wing='#5a3470';
  return mirrorX([
    B(0,-2,2,2,5,2,body,'stone'),
    B(0,3,2,1,2,1,body,'stone'),
    B(0,-2,4,1,1,1,'#ff6b6b','spark',.95),
    B(2,-1,wingZ,span,1,1,wing,'stone',.96),
    B(1,1,Math.max(1,wingZ-1),Math.max(2,span-1),1,1,wing,'stone',.9),
  ]);
}
function weaponVfxDragonBuild(frame=0){
  const wingZ=[4,3,5][frame], wingD=[4,5,3][frame], body=mixColor(WEAPON_COLOR.dragon,'#d9f7ff',.35), wing='#d6f6ff';
  return mirrorX([
    B(0,-2,2,1,6,2,body,'metal'),
    B(0,4,2,1,2,1,shadeColor(WEAPON_COLOR.dragon,.9),'metal'),
    B(0,-3,2,1,2,2,body,'metal'),
    B(0,-3,4,1,1,1,'#ffffff','glass',.95),
    B(2,-1,wingZ,3,wingD,1,wing,'glass',.7),
    B(1,2,Math.max(2,wingZ-1),2,Math.max(2,wingD-1),1,wing,'glass',.56),
  ]);
}
function weaponVfxThunderDragonBuild(frame=0){
  const jaw=[0,1,0][frame], body=mixColor(WEAPON_COLOR.thunder,'#fff3b0',.25);
  return [
    B(-2,-6,1,4,10,2,body,'spark',.92),
    B(-3,-9,2,6,4,2,mixColor(body,'#ffffff',.35),'spark',.96),
    B(-1.5,-5,4,3,3,1,'#ffffff','spark',.95),
    B(-1,2,1,2,4,3,'#9d7b34','wood'),
    B(-4,-9+jaw,0,2,3,1,'#ffe066','spark',.9),
    B(2,-9-jaw,0,2,3,1,'#ffe066','spark',.9),
  ];
}
/* 炎龙龙头（东方龙，卡通夸张比例）：v = 0 赤焰 / 1 蓝焰 / 2 白金。模型 +y 为前进方向，x 左右镜像，z 为离地高度。
   大眼 + 瞳孔、眉脊金线、三节分叉龙角、长吻 + 张嘴露牙、鼻端火珠、三层脑后火鬃、颔下火须一应俱全。 */
function weaponVfxFireDragonHeadBuild(v=0){
  const pal=[
    { body:'#cf3a20', light:mixColor('#cf3a20','#ffffff',.16), dark:shadeColor('#cf3a20',.72), horn:'#ffe2ad', mane:'#ff8a1f', mane2:'#ffb040', gold:'#ffd54f' },
    { body:'#2f6fc0', light:mixColor('#2f6fc0','#ffffff',.18), dark:shadeColor('#2f6fc0',.68), horn:'#dff2ff', mane:'#5cb0ff', mane2:'#8fd4ff', gold:'#bfe7ff' },
    { body:'#e0a22a', light:mixColor('#e0a22a','#ffffff',.2), dark:shadeColor('#e0a22a',.72), horn:'#ffe9c2', mane:'#ffd54f', mane2:'#fff3c8', gold:'#fff7e0' },
  ][v];
  const side=[
    B(1.9,-2.8,4.6,1.9,2.6,1.9,'#ffffff','spark',.98),
    B(0.7,-2.4,4.4,1.0,1.4,1.4,'#2a0f08','stone'),
    B(-1.2,-5.6,4.8,1.6,3.0,1.6,pal.horn,'stone'),
    B(-2.8,-7.0,5.0,1.3,2.6,1.3,pal.horn,'stone'),
    B(-4.0,-7.8,5.2,1.0,1.6,1.0,pal.horn,'stone'),
    B(-2.0,0.8,1.6,1.4,2.4,1.6,pal.mane,'fire',.85),
    B(1.3,2.0,2.2,1.0,1.6,1.4,'#fff6e8','stone'),
  ];
  return mirrorX(side).concat([
    B(-2.0,-1.2,2.4,4.0,10,2.8,pal.body,'stone'),
    B(-1.5,-1.2,4.8,3.0,9,1.4,pal.light,'stone'),
    B(-1.8,2.0,1.2,3.6,5.5,2.2,pal.dark,'stone'),
    B(-1.4,2.0,3.0,2.8,5.0,0.9,'#7a1a10','stone'),
    B(-1.0,9.0,3.6,2.0,1.6,2.0,pal.gold,'fire',.96),
    B(-3.0,-5.0,2.6,6.0,5.2,3.2,pal.body,'stone'),
    B(-2.6,-5.0,5.6,5.2,4.6,1.6,pal.light,'stone'),
    B(-3.2,-3.8,5.6,6.4,2.6,1.2,mixColor(pal.body,pal.gold,.2),'stone'),
    B(-0.9,6.8,4.8,1.8,1.0,1.0,pal.gold,'fire',.9),
    B(-2.0,-6.2,3.2,4.0,2.4,2.4,pal.mane,'fire',.92),
    B(-1.4,-7.6,2.4,2.8,2.4,2.2,pal.mane2,'fire',.88),
    B(-0.8,-8.8,1.6,1.6,2.2,1.8,'#ffffff','fire',.8),
  ]);
}
/* 炎龙躯干节（描边倒角方块）：主鳞块 + 顶鳞高光 + 腹甲 + 背棘 + 侧鬃侧鳍，与敌人同一体素管线 */
function weaponVfxFireDragonSegBuild(v=0){
  const pal=[
    { body:'#cf3a20', light:mixColor('#cf3a20','#ffffff',.16), belly:'#ffd68a', fin:'#ff9a2e', mane:'#ff8a1f' },
    { body:'#2f6fc0', light:mixColor('#2f6fc0','#ffffff',.18), belly:'#cfeaff', fin:'#5cb0ff', mane:'#5cb0ff' },
    { body:'#e0a22a', light:mixColor('#e0a22a','#ffffff',.2), belly:'#ffe9b8', fin:'#ffd54f', mane:'#ffd54f' },
  ][v];
  const side=[
    B(1.7,-0.6,2.0,1.0,1.6,1.0,pal.mane,'fire',.9),
    B(1.5,0.6,2.4,0.8,1.2,1.4,pal.fin,'fire',.95),
  ];
  return mirrorX(side).concat([
    B(-2.0,-2.0,0.8,4.0,4.0,1.8,pal.body,'stone'),
    B(-1.6,-2.0,2.4,3.2,3.6,1.0,pal.light,'stone'),
    B(-1.8,-1.0,0.4,3.6,2.4,0.9,pal.belly,'stone'),
    B(-0.8,-0.6,3.2,1.6,1.6,1.3,pal.fin,'fire',.96),
  ]);
}
function weaponVfxFireDragonHeadEntry(phi,v=0){ return voxTex('weaponVfx-fd-head#'+v,()=>weaponVfxFireDragonHeadBuild(v),voxYaw(phi,12),12,9); }
function weaponVfxFireDragonSegEntry(phi,v=0){ return voxTex('weaponVfx-fd-seg#'+v,()=>weaponVfxFireDragonSegBuild(v),voxYaw(phi,8),8,8); }
function weaponVfxTalismanBuild(){
  return [
    B(-1,-4,0,2,8,1,mixColor('#fff2b0',WEAPON_COLOR.thunder,.12),'wood'),
    B(-1,-4,1,2,8,1,'#fff9dc','wood'),
    B(0,-2,2,1,5,1,'#c62828','spark',.92),
    B(0,2,2,1,1,1,'#c62828','spark',.9),
  ];
}
function weaponVfxCanisterBuild(){
  return [
    B(-2,-2,0,4,4,5,'#5a666f','metal'),
    B(-1,-1,2,2,2,2,'#b8ff59','slime',.9),
    B(-1,-1,5,2,2,1,'#91a4af','metal'),
    B(0,0,6,1,1,1,'#c62828','metal'),
  ];
}
function weaponVfxClusterBuild(){
  return [
    B(-2,-2,0,4,4,4,'#2a241f','metal'),
    B(-1,-1,4,2,2,1,'#4a4338','metal'),
    B(-1,-1,2,2,2,2,'#ff4d4d','fire',.92),
  ];
}
function weaponVfxCrackerBuild(){
  return [
    B(-1,-1,0,2,2,5,mixColor(WEAPON_COLOR.cracker,'#ff8080',.18),'wool'),
    B(-1,-1,5,2,2,1,'#ffd7d7','wool'),
    B(0,0,6,1,1,2,'#ffd54f','fire'),
  ];
}
function weaponVfxFencePostBuild(){
  return [
    B(-1,-1,0,2,2,8,'#6f7d88','metal'),
    B(-1,-1,8,2,2,1,'#9fe8ff','spark',.95),
    B(0,0,9,1,1,1,'#ffffff','spark',.95),
  ];
}
function weaponVfxIceSpireBuild(seg=3){
  const sizes=[4,3,2,1], boxes=[];
  for(let i=0;i<seg;i++){
    const s=sizes[i]||1, z=i*2, t=i/Math.max(1,seg-1);
    boxes.push(B(-Math.floor(s/2),-Math.floor(s/2),z,s,s,2,mixColor(WEAPON_COLOR.frost,'#ffffff',.2+t*.5),'glass',Math.max(.68,.84-t*.08)));
  }
  boxes.push(B(0,0,seg*2,1,1,1,mixColor(WEAPON_COLOR.frost,'#ffffff',.72),'glass',.96));
  return boxes;
}
function weaponVfxIceEntry(phi,tall=false){ return voxTex('weaponVfx-ice#'+(tall?'t':'s'),()=>weaponVfxIceBuild(tall),voxYaw(phi),8,4); }
function weaponVfxIceSpireEntry(phi,seg=3){ return voxTex('weaponVfx-ice-spire#'+seg,()=>weaponVfxIceSpireBuild(seg),voxYaw(phi),8,4); }
function weaponVfxBatEntry(phi,frame){ return voxTex('weaponVfx-bat#'+frame,()=>weaponVfxBatBuild(frame),voxYaw(phi),8,5); }
function weaponVfxDragonEntry(phi,frame){ return voxTex('weaponVfx-dragon#'+frame,()=>weaponVfxDragonBuild(frame),voxYaw(phi),8,5); }
function weaponVfxThunderDragonEntry(phi,frame){ return voxTex('weaponVfx-thunder-dragon#'+frame,()=>weaponVfxThunderDragonBuild(frame),voxYaw(phi),10,6); }
function weaponVfxTalismanEntry(phi){ return voxTex('weaponVfx-talisman',weaponVfxTalismanBuild,voxYaw(phi),8,5); }
function weaponVfxCanisterEntry(phi){ return voxTex('weaponVfx-canister',weaponVfxCanisterBuild,voxYaw(phi),8,5); }
function weaponVfxClusterEntry(phi){ return voxTex('weaponVfx-cluster',weaponVfxClusterBuild,voxYaw(phi),8,5); }
function weaponVfxCrackerEntry(phi){ return voxTex('weaponVfx-cracker',weaponVfxCrackerBuild,voxYaw(phi),8,5); }
function weaponVfxFencePostEntry(phi){ return voxTex('weaponVfx-fence',weaponVfxFencePostBuild,voxYaw(phi),8,5); }
function weaponVfxBlockFrame(p){
  return ((Math.floor((p.rot||0)*1.45)%4)+4)%4;
}
function weaponVfxBlockStyle(p){
  const tier=clamp(p.form||p.tier||1,1,9), frag=p.type==='blockfrag';
  let s;
  switch(tier){
    case 1:
      s={ body:'#ffcf6e', detail:'#fff3bd', detailMat:'glass', detailKind:'tile', detailScale:.46, glow:'#ffd977', glowAlpha:.16, trail:'#ffcf6e', trailMat:'stone', trailBlend:'normal', trailCount:1 };
      break;
    case 2:
      s={ body:'#ff9d45', detail:'#8f4d1f', detailMat:'stone', detailKind:'tile', detailScale:.34, glow:'#ffb05e', glowAlpha:.18, trail:'#ffab57', trailMat:'stone', trailBlend:'normal', trailCount:2 };
      break;
    case 3:
      s={ body:'#ff7d3c', detail:'#ffd27a', detailMat:'metal', detailKind:'cube', detailScale:.32, glow:'#ff9152', glowAlpha:.22, trail:'#ff9b52', trailAlt:'#ffe08a', trailMat:'fire', trailBlend:'add', trailCount:2 };
      break;
    case 4:
      s={ body:'#cb4d73', detail:'#ffd0ef', detailMat:'spark', detailKind:'cube', detailScale:.3, glow:'#dc5e87', glowAlpha:.24, trail:'#d35b80', trailAlt:'#ffd6f0', trailMat:'spark', trailBlend:'add', trailCount:2 };
      break;
    case 5:
      s={ body:'#f6efd9', detail:'#ffffff', detailMat:'spark', detailKind:'cube', detailScale:.32, glow:'#ffe7ab', glowAlpha:.28, trail:'#ffe6ae', trailAlt:'#ffffff', trailMat:'spark', trailBlend:'add', trailCount:2 };
      break;
    case 6:
      s={ body:'#ff8a3a', detail:'#fff2bf', detailMat:'fire', detailKind:'cube', detailScale:.28, glow:'#ffb25e', glowAlpha:.34, trail:'#ff9b52', trailAlt:'#fff3c4', trailMat:'fire', trailBlend:'add', trailCount:3 };
      break;
    case 7:
      s={ body:'#ffb74d', detail:'#ffffff', detailMat:'spark', detailKind:'tile', detailScale:.34, glow:'#ffd774', glowAlpha:.3, trail:'#ffd180', trailAlt:'#ffffff', trailMat:'spark', trailBlend:'add', trailCount:3 };
      break;
    case 8:
      s={ body:'#9fd8ff', detail:'#ffffff', detailMat:'glass', detailKind:'cube', detailScale:.3, glow:'#c8f1ff', glowAlpha:.34, trail:'#b8ecff', trailAlt:'#ffffff', trailMat:'glass', trailBlend:'add', trailCount:3 };
      break;
    default:
      s={ body:'#ffd54f', detail:'#ffffff', detailMat:'spark', detailKind:'cube', detailScale:.32, glow:'#fff3b0', glowAlpha:.4, trail:'#ff8a65', trailAlt:'#7ec8ff', trailMat:'spark', trailBlend:'add', trailCount:4 };
      break;
  }
  s.bodyMat=tier>=3?weaponVfxMats.block:'stone';
  if(frag){
    s.body=mixColor(s.body,'#ffffff',.14+.06*Math.min(2,p.gen||0));
    s.detail=mixColor(s.detail,'#ffffff',.16);
    s.glow=mixColor(s.glow,'#ffffff',.1);
    s.glowAlpha*=.86;
    s.trailCount=Math.max(1,s.trailCount-1);
  }
  if(p.heavy&&!frag){
    s.body=shadeColor(s.body,1.04);
    s.glowAlpha+=.04;
  }
  if(p.storm){ s.glowAlpha+=.04; }
  return s;
}
function weaponVfxBlockTrail(l,p,s){
  const tr=p.tr||[], count=Math.min(s.trailCount||0,Math.floor(tr.length/2));
  if(!count||p.delay>0) return;
  const step=(p.tier||1)>=4?6:4;
  for(let i=0;i<count;i++){
    const idx=tr.length-2-step*i;
    if(idx<0) break;
    const size=Math.max(3,p.size*(.48-.12*i)*(p.type==='blockfrag'?.78:.92));
    const alpha=(.32-.1*i)*(p.type==='blockfrag'?.9:1);
    const col=i===0&&s.trailAlt?s.trailAlt:s.trail;
    const mat=i===0&&s.trailAlt?s.trailMat:(p.tier>=3?'metal':'stone');
    weaponVfxPutBlock(l,'cube',mat,tr[idx],tr[idx+1],size,col,alpha,s.trailAlt&&i===0?s.trailBlend:undefined);
  }
}
function weaponVfxDrawBlockShot(l,p){
  const s=weaponVfxBlockStyle(p), frame=weaponVfxBlockFrame(p);
  const tumble=[1,.92,1.08,.96][frame], ox=[-.24,.26,.18,-.22][frame], oy=[-.34,-.1,.2,.18][frame];
  const idle=p.delay>0&&p.ring, pulse=idle?(1+.08*Math.sin(FX.t*10+(p.ra||0)*3)):1;
  const size=weaponVfxS(Math.max(4,p.size*tumble*pulse*(p.type==='blockfrag'?.92:1)),30,.46,p.heavy?92:64);
  const alpha=idle?.82:1, glowAlpha=(s.glowAlpha||.18)*(idle?1.2:1);
  if(!idle&&p.delay>0) return;
  weaponVfxBlockTrail(l,p,s);
  weaponVfxGlow(l,p.x,p.y,size*(p.tier>=5?2.45:2.05),s.glow,glowAlpha);
  weaponVfxPutBlock(l,'cube',s.bodyMat,p.x,p.y,size,s.body,alpha);
  const detailSize=Math.max(3,size*s.detailScale), dx=ox*size, dy=oy*size;
  weaponVfxPutBlock(l,s.detailKind||'tile',s.detailMat,p.x+dx,p.y+dy,detailSize,s.detail,alpha*(s.detailMat==='spark'?.9:.72),s.detailMat==='spark'?'add':undefined);
  if(idle){
    const halo=size*.38;
    weaponVfxPutBlock(l,'cube','spark',p.x-dx*.22,p.y-dy*.15,Math.max(3,halo),'#fff5cf',.48,'add');
  }
  if((p.heavy||p.storm||p.tier>=4)&&!idle){
    const node=clamp(2+(p.storm?2:0)+(p.heavy?1:0),2,5);
    for(let i=0;i<node;i++){
      const a=(p.rot||0)*.65+i*TAU/node, rr=size*(.42+(p.storm?.14:0));
      weaponVfxPutBlock(l,'cube',s.detailMat,p.x+Math.cos(a)*rr,p.y+Math.sin(a)*rr*.82,Math.max(3,size*(p.storm?.18:.14)),i%2&&s.trailAlt?s.trailAlt:s.detail,alpha*.34,s.detailMat==='spark'?'add':undefined);
    }
  }
  if(p.fall){
    weaponVfxLineBlocks(l,p.x,p.y-size*2.6,p.x,p.y+size*.5,18,Math.max(5,size*.22),s.trailAlt||'#fff3c4',.2,'fire','add',0,p.rot);
    weaponVfxScatterBlocks(l,p.x,p.y,size*1.2,4,4,6,s.trail,s.trailAlt||'#ffffff',.14,p.rot*11.7,'fire','add',size*1.1,.86);
  }
  if(p.wall){
    const ang=Math.atan2(p.vy||0,p.vx||1)+Math.PI/2;
    weaponVfxLineBlocks(l,p.x-Math.cos(ang)*size*.8,p.y-Math.sin(ang)*size*.62,p.x+Math.cos(ang)*size*.8,p.y+Math.sin(ang)*size*.62,14,Math.max(5,size*.24),s.trailAlt||'#ffffff',.22,'glass','add',0,p.rot);
  }
  if(p.genesis&&p.type!=='blockfrag'){
    weaponVfxRingBlocks(l,p.x,p.y,size*(1.1+.08*Math.sin(FX.t*6+p.k)),4,Math.max(4,size*.18),'#ffffff',.24,'spark',p.rot*1.8,.86,'add');
  }
}

/* ---------- 武器：地面层（蚊子之下） ---------- */
function drawWeaponGround(){
  const l=scene.layers.ranges,g=l.graphics, wl=scene.layers.webs;
  weaponVfxPen(g,'glass');
  for(const f of frostFields){
    if(!inViewport(f,f.r*1.2))continue;
    const mode=f.mode||'glacier', night=mode==='night', bloom=mode==='bloom', dragon=mode==='dragon', age=mode==='age'||mode==='berg';
    const k=Math.min(1,f.age/.4)*Math.min(1,f.life/.6), ringC=mixColor(WEAPON_COLOR.frost,night?'#b8fff8':bloom?'#ffffff':'#dff4ff',night?.42:.24);
    const lod=Math.min(age||night?0:dragon?1:2,BLK.cells>5200?0:BLK.cells>3600?1:2);
    const crown=lod?weaponVfxZoneCount(f.r,4,10,48,(f.follow||bloom)?1:0):4, spires=lod>1?weaponVfxZoneCount(f.r,3,6,72,(f.follow||age)?1:0):2;
    weaponVfxRing(g,l,f.x,f.y,f.r,ringC,k,'glass',4,0);
    weaponVfxFieldTiles(l,f.x,f.y,f.r*.88,'glass',night?'#8ee7ff':bloom?'#d6f4ff':WEAPON_COLOR.frost,'#e6f8ff',.4*k,4+Math.min(4,Math.floor(f.r/70))+(f.follow?1:0),f.seed,.92);
    for(let i=0;i<crown;i++){
      const a=f.seed+i*TAU/crown+FX.t*.14, rr=f.r*(.94+.04*Math.sin(i*1.7+FX.t*2.2));
      voxDraw(l,weaponVfxIceEntry(a,i%3===0),f.x+Math.cos(a)*rr,f.y+Math.sin(a)*rr*.92,4.1+(i%3===0?.6:0),'#b4e2ff',.95*k,false);
    }
    for(let i=0;i<spires;i++){
      const a=weaponVfxHash01(f.seed,i,1)*TAU, rr=f.r*(.16+.58*weaponVfxHash01(f.seed,i,2));
      const cyc=weaponVfxLoop01(f.seed*2.1+i*.173,.36+(i%3)*.05,f.age*.18);
      const grow=cyc<.74?weaponVfxEase(cyc/.74):Math.max(0,1-(cyc-.74)/.26);
      const seg=clamp(2+Math.floor(weaponVfxHash01(f.seed,i,3)*3)+(f.follow?1:0),2,4);
      const u=(3+seg*.55+f.r*.008)*grow;
      const px=f.x+Math.cos(a)*rr, py=f.y+Math.sin(a)*rr*.9;
      if(u>1.25) voxDraw(l,weaponVfxIceSpireEntry(a,seg),px,py,u,'#a8dcff',(.8+.2*grow)*k,false);
      if(cyc>.78){
        const burst=(cyc-.78)/.22;
        for(let j=0;j<2;j++){
          const aa=a+(j?1:-1)*(.5+.4*j), dd=8+burst*(10+j*5);
          weaponVfxBlk(l,px+Math.cos(aa)*dd,py-Math.max(0,4-burst*7),Math.max(3,6-burst*2),j?'#e3f4ff':'#c3e8ff',.22*(1-burst)*k,'glass');
        }
      }
    }
    weaponVfxPen(g,'glass');
    for(let i=0;i<4;i++){
      const a=f.seed*.7+i*TAU/4, r0=f.r*.18, r1=f.r*(.58+.12*Math.sin(i*1.9+FX.t*2));
      line(g,f.x+Math.cos(a)*r0,f.y+Math.sin(a)*r0,f.x+Math.cos(a)*r1,f.y+Math.sin(a)*r1,'#eaf8ff',3,.7*k);
    }
    weaponVfxSnowflakeGlyph(l,f.x,f.y,clamp(f.r*.09,8,18),(.6+(f.follow?.2:0))*k,f.seed);
    weaponVfxScatterBlocks(l,f.x,f.y,f.r*.82,lod?weaponVfxZoneCount(f.r,4,8,58,f.follow?2:0):3,4,7,'#bfe6ff','#ffffff',(.4+(f.follow?.1:0))*k,f.seed*4.1,'glass','normal',f.follow?f.r*.22:f.r*.1,.88);
    if(bloom){
      const petals=Math.max(4,(f.s&&f.s.petals)||6);
      for(let i=0;i<petals;i++){
        const a=f.rot+i*TAU/petals, rr=f.r*(.28+.08*Math.sin(FX.t*2+i));
        weaponVfxArcBlocks(l,f.x+Math.cos(a)*rr*.18,f.y+Math.sin(a)*rr*.12,rr,a-.42,a+.42,8,7,'#d6f2ff',.7*k,'glass','normal',.78);
        voxDraw(l,weaponVfxIceSpireEntry(a,4),f.x+Math.cos(a)*rr*.92,f.y+Math.sin(a)*rr*.66,5.4,'#e6f8ff',.9*k,false);
      }
    }
    if(dragon){
      const heads=Math.max(1,(f.s&&f.s.dragonHeads)||1);
      for(let i=0;i<heads;i++){
        const a=f.rot+i*TAU/heads, hx=f.x+Math.cos(a)*f.r*.58, hy=f.y+Math.sin(a)*f.r*.4;
        weaponVfxHeroGhost(l,hx,hy,11,'#c9f4ff',.42*k);
        weaponVfxLineBlocks(l,hx,hy,hx+Math.cos(a)*Math.min(f.r*1.12,(f.s&&f.s.dragonLen)||f.r),hy+Math.sin(a)*Math.min(f.r*.82,((f.s&&f.s.dragonLen)||f.r)*.74),20,7,'#eaf8ff',.28*k,'glass','add',12,a);
      }
    }
    if(night){
      for(let i=0;i<Math.max(2,(f.s&&f.s.auroraBands)||2);i++){
        const a=f.rot+i*TAU/Math.max(2,(f.s&&f.s.auroraBands)||2);
        weaponVfxArcBlocks(l,f.x,f.y,f.r*(.42+i*.16),a,a+1.9,12,7,i%2?'#b9fff4':'#8ee7ff',.34*k,'glass','add',.78);
      }
      weaponVfxGlow(l,f.x,f.y,f.r*1.36,'#8ee7ff',.18*k);
    }
    if(age){
      weaponVfxRingBlocks(l,f.x,f.y,f.r*.68,weaponVfxZoneCount(f.r,10,18,48,2),8,'#ffffff',.26*k,'glass',-FX.t*1.3,.82,'add');
      weaponVfxScatterBlocks(l,f.x,f.y,f.r*.96,weaponVfxZoneCount(f.r,8,16,56,3),5,8,'#c9f4ff','#ffffff',.2*k,f.seed*8.1,'glass','normal',f.r*.44,.9);
    }
    if(f.follow){
      const flakes=lod?weaponVfxZoneCount(f.r,5,8,54,1):3;
      for(let i=0;i<flakes;i++){
        const q=weaponVfxLoop01(f.seed*3.1+i*.119,.42+(i%4)*.05), sway=Math.sin(FX.t*3+i)*f.r*.06;
        const px=f.x+(-.72+1.44*weaponVfxHash01(f.seed,i,4))*f.r*.62+sway*(weaponVfxHash01(f.seed,i,5)-.5);
        const py=f.y-f.r*.7+q*f.r*1.45;
        weaponVfxBlk(l,px,py,4+(i%3===0?1:0),'#ffffff',(.22+.18*(1-q))*k,'glass');
      }
      for(let i=0;i<(lod?2:1);i++) weaponVfxArcBlocks(l,f.x,f.y,f.r*(.5+i*.19),FX.t*(1.35+i*.3)+i*2.1,FX.t*(1.35+i*.3)+i*2.1+2.05,6,6,'#eaf8ff',.42*k,'glass');
      weaponVfxGlow(l,f.x,f.y,f.r*1.28,'#9fe6ff',.22*k);
    }
    for(const q of (f.strikes||[]).slice(0,lod>1?8:4)){
      if(q.type==='breath'){
        const ex=q.x+Math.cos(q.ang)*(q.len||f.r), ey=q.y+Math.sin(q.ang)*(q.len||f.r)*.82;
        weaponVfxLineBlocks(l,q.x,q.y,ex,ey,16,Math.max(6,(q.width||18)*.42),night?'#b9fff4':'#eaf8ff',.46*Math.max(.2,q.life), 'glass','add',10,q.ang);
        continue;
      }
      const fall=Math.max(0,q.t||0), py=q.y-fall*120, warn=clamp(fall/.28,0,1), hit=q.hit?Math.max(0,q.life/.84):0;
      weaponVfxRing(g,l,q.x,q.y,q.r||24,q.type==='berg'?'#eefcff':'#bfeaff',(.18+.26*warn)*(1-hit),'glass',2.2,0);
      voxDraw(l,weaponVfxIceSpireEntry((q.x+q.y)*.01,q.type==='berg'?5:q.type==='hail'?2:3),q.x,py,q.type==='berg'?10:q.type==='hail'?4.8:6.2,'#f3fcff',.72,false);
      if(q.hit) weaponVfxRingBlocks(l,q.x,q.y,Math.max(12,(q.r||24)*(.42+.58*(1-hit))),q.type==='berg'?12:8,q.type==='berg'?8:6,'#ffffff',.34*hit,'glass',FX.t*6,.88);
    }
  }
  for(const f of fireFields){
    if(!inViewport(f,f.r*1.3))continue;
    const k=Math.min(1,f.life/.5), hot=weaponVfxPulse(f.x*.01+f.y*.01,6), seed=f.x*.013+f.y*.017+f.r*.021;
    const band=weaponVfxZoneCount(f.r,8,16,26), pillars=weaponVfxZoneCount(f.r,3,7,48);
    weaponVfxRing(g,l,f.x,f.y,f.r,WEAPON_COLOR.coil,.68*k,'fire',2.2,0);
    weaponVfxFieldTiles(l,f.x,f.y,f.r*.88,'stone','#564338','#2f261d',.13*k,3+Math.min(4,Math.floor(f.r/74)),seed,.84);
    weaponVfxRingBlocks(l,f.x,f.y,f.r*.96,band,Math.max(5,f.r*.07),mixColor('#ffb74d',WEAPON_COLOR.flame,.4),(.24+.08*hot)*k,'fire',FX.t*1.9,.9,'add');
    weaponVfxScatterBlocks(l,f.x,f.y,f.r*.76,weaponVfxZoneCount(f.r,7,14,34,f.r>70?3:0),4,7,'#ff8a3a','#fff2b8',(.22+.08*hot)*k,seed*1.7,'fire','add',f.r*.42,.78);
    weaponVfxScatterBlocks(l,f.x,f.y,f.r*.82,weaponVfxZoneCount(f.r,4,8,58,f.r>70?1:0),4,6,'#3b2b21','#635046',.12*k,seed*2.3,'stone','normal',f.r*.14,.82);
    for(let i=0;i<pillars;i++){
      const a=weaponVfxHash01(seed,i,1)*TAU, rr=f.r*(.14+.56*weaponVfxHash01(seed,i,2));
      const cyc=weaponVfxLoop01(seed+i*.171,.68+(i%3)*.08), grow=cyc<.68?weaponVfxEase(cyc/.68):Math.max(0,1-(cyc-.68)/.32)*.9;
      const px=f.x+Math.cos(a)*rr, py=f.y+Math.sin(a)*rr*.78;
      if(grow>.08) weaponVfxFireColumn(l,px,py,Math.max(6,f.r*.08*(.8+.35*weaponVfxHash01(seed,i,3)))*grow,3+(i%3===0?1:0),mixColor('#ff8a3a','#ff5a1f',weaponVfxHash01(seed,i,4)),(.52+.12*hot)*k,seed+i*.47,f.r>70);
      if(cyc>.8){
        const burst=(cyc-.8)/.2;
        for(let j=0;j<2;j++) weaponVfxBlk(l,px+(j?1:-1)*(6+burst*10),py-10-burst*8-j*4,Math.max(3,5-burst*2),j?'#ffd180':'#fff2b8',.24*(1-burst)*k,'fire','add');
      }
    }
    if(f.r>38) weaponVfxRingBlocks(l,f.x,f.y,f.r*.62,Math.max(5,Math.floor(f.r/34)),6,'#ffb74d',.18*k,'fire',FX.t*2.2,.78,'add');
    weaponVfxGlow(l,f.x,f.y,f.r*1.18,'#ff7a2a',(.18+.12*hot)*k);
    if(f.kind==='sigil'){
      for(let i=0;i<6;i++){
        const a=seed+i*TAU/6;
        weaponVfxLineBlocks(l,f.x+Math.cos(a)*f.r*.18,f.y+Math.sin(a)*f.r*.14,f.x+Math.cos(a)*f.r*.72,f.y+Math.sin(a)*f.r*.56,18,5,'#fff2b8',.24*k,'fire','add',0,a);
      }
      weaponVfxRingBlocks(l,f.x,f.y,f.r*.42,6,7,'#fff2b8',.24*k,'fire',-FX.t*1.8,.78,'add');
    }else if(f.kind==='lava'){
      weaponVfxFieldTiles(l,f.x,f.y,f.r*.74,'stone','#2a1b14','#5b3321',.18*k,6,seed*1.7,.82);
      for(let i=0;i<4;i++){
        const a=seed*1.9+i*TAU/4, rr=f.r*(.28+.16*i);
        weaponVfxLineBlocks(l,f.x-Math.cos(a)*rr*.62,f.y-Math.sin(a)*rr*.48,f.x+Math.cos(a)*rr,f.y+Math.sin(a)*rr*.78,16,6,'#ff7043',.32*k,'fire','add',0,a);
      }
    }else if(f.kind==='phoenix'){
      const tr=f.tr||[];
      for(let i=2;i<tr.length;i+=2){
        const q=i/Math.max(2,tr.length-2), x0=tr[i-2], y0=tr[i-1], x1=tr[i], y1=tr[i+1];
        weaponVfxLineBlocks(l,x0,y0,x1,y1,14,Math.max(4,f.r*(.32-q*.18)),'#ffd180',.16*(1-q)*k,'fire','add',0,seed+i);
      }
      const head=f.tr.length>=4?Math.atan2(tr[tr.length-1]-tr[tr.length-3],tr[tr.length-2]-tr[tr.length-4]):(f.ang||0);
      const wing=f.r*1.25;
      weaponVfxLineBlocks(l,f.x-Math.sin(head)*wing*.42,f.y+Math.cos(head)*wing*.3,f.x+Math.sin(head)*wing*.42,f.y-Math.cos(head)*wing*.3,18,Math.max(5,f.r*.24),'#fff2b8',.34*k,'fire','add',0,head);
      weaponVfxFlame(l,f.x,f.y,Math.max(6,f.r*.7),'#ff7a2a',.88,true);
    }else if(f.kind==='sun'){
      weaponVfxRingBlocks(l,f.x,f.y,f.r*.48,8,Math.max(5,f.r*.16),'#fff3b0',.36*k,'spark',FX.t*2.8,1,'add');
      for(let i=0;i<7;i++){
        const a=FX.t*1.3+i*TAU/7, rr=f.r*(.92+.08*Math.sin(FX.t*6+i));
        weaponVfxLineBlocks(l,f.x,f.y,f.x+Math.cos(a)*rr*1.3,f.y+Math.sin(a)*rr,18,Math.max(5,f.r*.16),'#ffd54f',.28*k,'fire','add',0,a);
      }
      weaponVfxGlow(l,f.x,f.y,f.r*1.6,'#ffd54f',.26*k);
    }
  }
  for(const c of gasClouds){
    if(!inViewport(c,c.r*1.3))continue;
    const f0=Math.min(1,c.life/.8), slime=mixColor(WEAPON_COLOR.spray,'#9cff57',.35);
    const bubbles=weaponVfxZoneCount(c.r,4,10,46,c.follow?2:0), edge=weaponVfxZoneCount(c.r,6,14,34,c.follow?3:0);
    weaponVfxRing(g,l,c.x,c.y,c.r,slime,.62*f0,'slime',2.4,c.r<150?.03:0);
    weaponVfxFieldTiles(l,c.x,c.y,c.r*.84,'slime',shadeColor(WEAPON_COLOR.spray,.9),'#b8ff59',.14*f0,4+Math.min(4,Math.floor(c.r/70))+(c.follow?1:0),c.seed,.8);
    weaponVfxRingBlocks(l,c.x,c.y,c.r*.88,edge,Math.max(5,c.r*.06),mixColor('#7fd857','#dfff72',.35),.18*f0,'slime',FX.t*.9+c.seed,.8);
    weaponVfxScatterBlocks(l,c.x,c.y,c.r*.78,weaponVfxZoneCount(c.r,6,12,40,c.follow?3:0),4,7,'#78be46','#dfff72',(.18+(c.follow?.08:0))*f0,c.seed*2.1,'slime','normal',c.r*.32,.82);
    weaponVfxScatterBlocks(l,c.x,c.y,c.r*.66,weaponVfxZoneCount(c.r,3,7,62,c.follow?1:0),4,6,'#45652b','#1f3114',.12*f0,c.seed*3.2,'stone','normal',c.r*.1,.8);
    for(let i=0;i<bubbles;i++){
      const cyc=weaponVfxLoop01(c.seed*1.7+i*.173,.38+(i%3)*.05,c.age*.14);
      const a=weaponVfxHash01(c.seed,i,1)*TAU, rr=c.r*(.14+.56*weaponVfxHash01(c.seed,i,2));
      const px=c.x+Math.cos(a)*rr, py=c.y+Math.sin(a)*rr*.82-cyc*c.r*.24;
      const sz=Math.max(5,c.r*(.06+.05*weaponVfxHash01(c.seed,i,3))*(1-cyc*.2));
      if(cyc<.82){
        weaponVfxBlk(l,px,py,sz,weaponVfxHash01(c.seed,i,4)>.5?'#b8ff59':'#78be46',(.24+.08*(1-cyc))*f0,'slime');
        weaponVfxPutBlock(l,'tile','slime',px-sz*.08,py-sz*.18,Math.max(4,sz*.44),'#f5ffd8',.24*f0);
      }else{
        const burst=(cyc-.82)/.18;
        for(let j=0;j<3;j++){
          const aa=a+j*TAU/3, dd=4+burst*(8+j*3);
          weaponVfxBlk(l,px+Math.cos(aa)*dd,py-burst*5,Math.max(3,5-burst*2),j===1?'#dfff72':'#9cff57',.22*(1-burst)*f0,'slime');
        }
      }
    }
    const skullA=Math.max(0,Math.sin(FX.t*1.9+c.seed*5)-.42)*.26*f0*(c.follow?1.4:1);
    if(skullA>.02){
      const sx=c.x+Math.cos(c.seed*3.7)*c.r*.18, sy=c.y-Math.sin(c.seed*2.4)*c.r*.08;
      for(const [gx,gy,sk,col] of [[-1,-1,.8,'#dfff72'],[1,-1,.8,'#dfff72'],[0,-.2,1,'#b8ff59'],[-1,1,.8,'#a6f05a'],[1,1,.8,'#a6f05a'],[-.5,2,.6,'#b8ff59'],[.5,2,.6,'#b8ff59']]){
        weaponVfxBlk(l,sx+gx*c.r*.04,sy+gy*c.r*.03,Math.max(4,c.r*.05*sk),col,skullA,'slime');
      }
    }
    if(c.s.burst&&c.life<1){
      weaponVfxPen(g,'fire','add');
      circle(g,c.x,c.y,weaponVfxR(c.R*1.15*(1-c.life),72,.36,150),'#ff7043',weaponVfxA(.82,c.R,72,.4),3);
      weaponVfxRingBlocks(l,c.x,c.y,c.R*(.8+.35*(1-c.life)),10,7,'#ff7043',.42,'fire',FX.t*5,.88,'add');
    }
    if(c.follow){
      weaponVfxPen(g,'slime');
      for(let i=0;i<2;i++) arcStroke(g,c.x,c.y,c.r*(.54+i*.19),FX.t*(1+i*.22)+i*2.1,FX.t*(1+i*.22)+i*2.1+2.25,'#dfff72',2.5,.42*f0);
    }
    if(c.kind==='swamp'){
      weaponVfxFieldTiles(l,c.x,c.y,c.r*.72,'stone','#2b3518','#415122',.18*f0,6,c.seed*4.2,.78);
      for(let i=0;i<5;i++){
        const a=c.seed+i*TAU/5, rr=c.r*(.22+.1*i);
        weaponVfxBlk(l,c.x+Math.cos(a)*rr,c.y+Math.sin(a)*rr*.82,Math.max(4,c.r*.11-i*.4),'#7a9f36',.18*f0,'slime');
      }
    }else if(c.kind==='wyrm'){
      const tr=c.tr||[];
      for(let i=2;i<tr.length;i+=2){
        const q=i/Math.max(2,tr.length-2), x0=tr[i-2], y0=tr[i-1], x1=tr[i], y1=tr[i+1];
        weaponVfxLineBlocks(l,x0,y0,x1,y1,12,Math.max(4,c.r*(.48-q*.24)),'#b8ff59',.18*(1-q)*f0,'slime','normal',0,c.seed+i);
      }
      const head=tr.length>=4?Math.atan2(tr[tr.length-1]-tr[tr.length-3],tr[tr.length-2]-tr[tr.length-4]):0;
      weaponVfxLineBlocks(l,c.x-Math.sin(head)*c.r*.65,c.y+Math.cos(head)*c.r*.34,c.x+Math.sin(head)*c.r*.65,c.y-Math.cos(head)*c.r*.34,14,Math.max(5,c.r*.2),'#dfff72',.28*f0,'slime','add',0,head);
      weaponVfxBlk(l,c.x,c.y,Math.max(6,c.r*.42),'#dfff72',.34*f0,'slime');
    }else if(c.kind==='plague'||c.kind==='lord'){
      for(let i=0;i<weaponVfxZoneCount(c.r,4,10,62,c.follow?2:0);i++){
        const q=weaponVfxLoop01(c.seed*2.7+i*.131,.58+(i%3)*.08), px=c.x+(-.8+1.6*weaponVfxHash01(c.seed,i,5))*c.r*.56, py=c.y-c.r*.85+q*c.r*1.6;
        weaponVfxBlk(l,px,py,Math.max(4,c.r*.06*(1-q*.35)),i%2?'#c6ff4a':'#dfff72',(.16+.12*(1-q))*f0,'slime');
      }
    }else if(c.kind==='spore'){
      weaponVfxRingBlocks(l,c.x,c.y,c.r*.44,6,6,'#dfff72',.22*f0,'slime',FX.t*3.4,.82);
    }
  }
  for(const n of novas){
    if(n.delay>0||!inViewport(n,n.r))continue;
    const spiral=n.shape==='spiral'||n.shape==='cage', bloom=n.shape==='bloom';
    const lod=Math.min((n.shape==='bloom'||n.shape==='night'||n.shape==='age')?0:(spiral?1:2),BLK.cells>5200?0:BLK.cells>3600?1:2);
    const f0=1-n.r/n.R, spike=!!n.s.spike, count=(lod?12+Math.floor(n.r/52)+(spike?3:0):6), inside=(lod>1?weaponVfxZoneCount(n.R,2,5,84,spike?1:0):2);
    weaponVfxRing(g,l,n.x,n.y,n.r,mixColor(WEAPON_COLOR.frost,'#ffffff',.22),Math.min(1,.95*f0+.35),'glass',spike?5:4,0);
    weaponVfxRingBlocks(l,n.x,n.y,Math.max(10,n.r*(spike?.9:.84)),Math.min(16,8+Math.floor(n.r/46)+(spike?2:0)),spike?8:7,'#e6f8ff',.5+.4*f0,'glass',FX.t*3.1+n.idx,.9);
    if(spiral){
      const arms=Math.max(2,n.arms||2);
      for(let j=0;j<arms;j++){
        const a0=n.seed+j*TAU/arms, a1=a0+(n.twist||1.6), rr=n.r*(.42+.08*Math.sin(j+FX.t*3));
        weaponVfxArcBlocks(l,n.x,n.y,rr,a0,a1,lod>1?8:5,7,'#d6f2ff',.65+.3*f0,'glass','normal',.9);
      }
    }
    if(bloom){
      const petals=Math.max(4,n.petals||6);
      for(let j=0;j<petals;j++){
        const a=n.seed+j*TAU/petals;
        weaponVfxArcBlocks(l,n.x,n.y,n.r*(.56+.1*Math.sin(j+FX.t*2)),a-(n.petalArc||.42),a+(n.petalArc||.42),lod>1?8:5,8,'#e6f8ff',.6+.3*f0,'glass','normal',.78);
      }
    }
    for(let i=0;i<count;i++){
      const a=i*TAU/count+n.idx*.35, rr=n.r+(spike?16:10)+8*Math.sin(i*2.6+n.idx);
      voxDraw(l,weaponVfxIceEntry(a,spike&&i%2===0),n.x+Math.cos(a)*rr,n.y+Math.sin(a)*rr,spike?4.8:4.1,'#b4e2ff',Math.min(1,(.8+.2*(i%3===0))*f0+.3),false);
    }
    for(let i=0;i<inside;i++){
      const a=weaponVfxHash01(n.idx+.37,i,1)*TAU, rr=n.R*(.16+.56*weaponVfxHash01(n.idx+.37,i,2));
      const arrive=clamp((n.r-rr)/(n.R*.14),0,1), fade=Math.max(0,1-Math.max(0,n.r-rr)/(n.R*.42));
      const grow=weaponVfxEase(arrive)*fade;
      if(grow<=.04) continue;
      const px=n.x+Math.cos(a)*rr, py=n.y+Math.sin(a)*rr*.9, seg=clamp(2+Math.floor(weaponVfxHash01(n.idx+.37,i,3)*3)+(spike?1:0),2,4);
      voxDraw(l,weaponVfxIceSpireEntry(a,seg),px,py,(2.8+seg*.55+n.R*.006)*grow,'#a8dcff',(.75+.25*f0)*grow,false);
    }
    weaponVfxScatterBlocks(l,n.x,n.y,Math.max(16,n.r*.78),Math.min(lod>1?10:5,4+Math.floor(n.r/64)+(spike?1:0)),4,7,'#bfe6ff','#ffffff',(.4+.2*f0),n.idx*11.7,'glass','normal',n.r*.18,.86);
    weaponVfxRingBlocks(l,n.x,n.y,Math.max(10,n.r*.82),Math.min(lod>1?12:6,7+Math.floor(n.r/72)),7,'#bfe6ff',.5+.25*f0,'glass',FX.t*2,.92);
  }
  for(const b of blasts){
    if(!inViewport(b,60))continue;
    const pulse=Math.floor(FX.t*16+b.x*.05)%2, phi=b.a||0, prep=clamp((b.t||0)/.52,0,1), seed=b.x*.013+b.y*.017+(b.r||0)*.03;
    if(b.fromSky){
      const h=40+prep*86, yy=b.y-h;
      if(b.packet){
        weaponVfxPutBlock(l,'tile','wool',b.x,yy,16,'#e53935',.92);
        weaponVfxPutBlock(l,'tile','metal',b.x,yy,8,'#ffd54f',.9);
      }else if(b.lantern){
        weaponVfxBlk(l,b.x,yy,14,'#ff7043',.8,'fire','add'); weaponVfxBlk(l,b.x,yy-12,4,'#ffd54f',.8,'spark','add');
      }
      weaponVfxLineBlocks(l,b.x,yy,b.x,b.y,12,4,'#ffd54f',.22,'spark','add',6,seed);
    }else{
      voxDraw(l,weaponVfxCrackerEntry(phi),b.x,b.y,4.6,'#ffffff',1,false);
      if(pulse) weaponVfxFlame(l,b.x+Math.cos(phi+Math.PI*.25)*4,b.y-10,7,'#ffd54f',.95);
    }
    const ringCol=b.packet?'#ffcf5a':b.lantern?'#ff9a3c':b.big?mixColor(WEAPON_COLOR.cracker,'#ffcf80',.4):b.star?'#ffd54f':WEAPON_COLOR.cluster;
    weaponVfxRing(g,l,b.x,b.y,b.r,ringCol,.45+(b.big?.15:0),'fire',1.8,0);
    weaponVfxRingBlocks(l,b.x,b.y,Math.max(10,b.r*(.22+.72*prep)),b.big?8:6,b.big?7:6,b.packet?'#fff2a0':'#ffd54f',.24+.2*prep,'fire',-FX.t*6+seed,.9,'add');
    weaponVfxScatterBlocks(l,b.x,b.y,b.r*.46,b.big?6:4,4,6,b.packet?'#ff5252':'#ff8a50','#ffd54f',.18+.12*prep,seed,'fire','add',10,.84);
  }
  for(const a of arrays){
    if(!inViewport(a,a.r*1.2))continue;
    const k=Math.min(1,a.age/.3)*Math.min(1,a.life/.4), hue=a.follow?'#fff3b0':WEAPON_COLOR.thunder, r=a.r;
    const vr=weaponVfxR(r,72,.34,150), v78=weaponVfxR(r*.78,72,.34,138), v68=weaponVfxR(r*.68,72,.34,128), v58=weaponVfxR(r*.58,72,.34,116), v46=weaponVfxR(r*.46,68,.34,96), v28=weaponVfxR(r*.28,54,.4,76);
    const racketField=a.s.tier>=6&&!a.s.layers&&!a.s.sky&&!a.s.serpent&&!a.s.cataclysm;
    if(a.s.orb||a.s.storm||racketField){
      const col=a.s.storm?'#fff3b0':a.s.orb?'#9fd8ff':'#dff8ff';
      weaponVfxRing(g,l,a.x,a.y,r,col,.62*k,'spark',a.s.hammer?3:2,0);
      weaponVfxRingBlocks(l,a.x,a.y,r*.72,a.s.storm?8:a.s.orb?5:4,Math.max(5,r*.08),col,.24*k,'spark',FX.t*(a.s.storm?3.6:2.4)+a.seed,.92,'add');
      if(a.s.orb||a.s.storm) weaponVfxScatterBlocks(l,a.x,a.y,r*.54,a.s.storm?5:3,4,6,col,'#ffffff',.12*k,a.seed*3.7,'spark','add',r*.12,.86);
      if(a.s.pillar) weaponVfxLightningColumn(g,l,a.x,a.y,140,3.6,col,.24*k);
      if(racketField&&!a.s.orb&&!a.s.storm){
        for(let i=0;i<4;i++){
          const aa=a.seed+i*TAU/4;
          weaponVfxLineBlocks(l,a.x+Math.cos(aa)*r*.18,a.y+Math.sin(aa)*r*.18,a.x+Math.cos(aa)*r*.62,a.y+Math.sin(aa)*r*.62,18,5,'#fff7d4',.18*k,'spark','add',0,aa);
        }
      }
      continue;
    }
    weaponVfxPen(g,'wood');
    if(r<180) circle(g,a.x,a.y,vr,hue,Math.min(.08,weaponVfxA(.045*k,r,72,.16)));
    circle(g,a.x,a.y,vr,hue,weaponVfxA(.82*k,r,72,.42),3);
    circle(g,a.x,a.y,v78,'#fff7d4',Math.min(.18,weaponVfxA(.45*k,r*.78,72,.22)),1.4);
    hexRing(g,a.x,a.y,v68,hue,weaponVfxA(.8*k,r*.68,72,.42),2.4,a.rot);
    hexRing(g,a.x,a.y,v58,mixColor(hue,'#ffffff',.35),Math.min(.2,weaponVfxA(.55*k,r*.58,72,.24)),1.8,-a.rot*.75);
    if(a.s.layers>=3){
      circle(g,a.x,a.y,weaponVfxR(r*.9,72,.34,144),mixColor(hue,'#ffffff',.15),Math.min(.18,weaponVfxA(.38*k,r*.9,72,.22)),1.6);
      hexRing(g,a.x,a.y,v46,mixColor(hue,'#ffffff',.48),Math.min(.2,weaponVfxA(.58*k,r*.46,68,.24)),1.8,a.rot*1.35);
      weaponVfxRingBlocks(l,a.x,a.y,v28,8,6,'#9d7b34',.18*k,'wood',-a.rot*1.8,.84);
    }
    if(a.s.layers>=4){
      circle(g,a.x,a.y,v28,'#ffffff',Math.min(.16,weaponVfxA(.26*k,r*.28,54,.18)),1.2);
      weaponVfxRingBlocks(l,a.x,a.y,weaponVfxR(r*.94,72,.34,146),8,8,'#fff7d4',.22*k,'spark',a.rot*2.2,.82,'add');
    }
    weaponVfxFieldTiles(l,a.x,a.y,r*.8,'wood','#6b5327','#a97d33',.12*k,4,a.seed,.92);
    for(let i=0;i<6;i++){
      const an=a.rot+i*TAU/6;
      voxDraw(l,weaponVfxTalismanEntry(an+Math.PI/2),a.x+Math.cos(an)*r*.86,a.y+Math.sin(an)*r*.86,4.6,'#ffffff',.95*k,false);
      weaponVfxBlk(l,a.x+Math.cos(an)*r*.58,a.y+Math.sin(an)*r*.58,6,'#fff3b0',.5*k,'spark','add');
    }
    for(let i=0;i<6;i++){
      const an=-a.rot*.65+i*TAU/6;
      weaponVfxPutBlock(l,'tile','wood',a.x+Math.cos(an)*r*.42,a.y+Math.sin(an)*r*.42,Math.max(7,r*.06),i%2?mixColor(hue,'#ffffff',.35):'#9d7b34',.18*k);
      weaponVfxBlk(l,a.x+Math.cos(an)*r*.42,a.y+Math.sin(an)*r*.42-4,5,i%2?'#fff7d4':hue,.3*k,'spark','add');
    }
    const minor=a.s.pillar?1+Math.floor(r/120):2+Math.floor(r/90);
    for(let i=0;i<minor;i++){
      const cyc=weaponVfxLoop01(a.seed+i*.27,.92+(i%2)*.18);
      if(cyc>.28) continue;
      const q=1-cyc/.28, an=weaponVfxHash01(a.seed,i,1)*TAU+a.rot*.35, rr=r*(.2+.42*weaponVfxHash01(a.seed,i,2));
      const px=a.x+Math.cos(an)*rr, py=a.y+Math.sin(an)*rr*.9;
      weaponVfxLightningColumn(g,l,px,py,80+40*q,2.4+q*1.2,hue,.3*k*q);
      weaponVfxSparkCross(l,px,py,8+q*5,hue,.26*k*q);
    }
    weaponVfxRingBlocks(l,a.x,a.y,r*.7,6,7,hue,.32*k,'spark',a.rot*1.7,1,'add');
    weaponVfxScatterBlocks(l,a.x,a.y,r*.84,weaponVfxZoneCount(r,7,14,42,a.follow?4:0),4,7,hue,'#ffffff',(.18+(a.follow?.12:0))*k,a.seed*5.1,'spark','add',a.follow?r*.42:r*.18,.9);
    if(a.follow) weaponVfxScatterBlocks(l,a.x,a.y,r*.62,weaponVfxZoneCount(r,4,8,68,2),4,6,'#7b5f25','#a97d33',.14*k,a.seed*7.2,'wood','normal',r*.12,.84);
    if(a.follow) weaponVfxRingBlocks(l,a.x,a.y,r*.92,4,9,'#ffe066',.5*k,'spark',-a.rot*2.1,.86,'add');
    if(a.s.cataclysm){
      for(let j=0;j<3;j++){
        const aa=a.rot+j*TAU/3;
        weaponVfxLineBlocks(l,a.x,a.y,a.x+Math.cos(aa)*r*.86,a.y+Math.sin(aa)*r*.66,16,6,'#9d7b34',.16*k,'wood');
        weaponVfxLineBlocks(l,a.x,a.y,a.x+Math.cos(aa)*r*.92,a.y+Math.sin(aa)*r*.72,18,5,'#fff3b0',.18*k,'spark','add',6,aa);
      }
      weaponVfxRingBlocks(l,a.x,a.y,r*.18,6,7,'#ffffff',.42*k,'spark',FX.t*8,1,'add');
    }
  }
  for(const n of webNets){
    if(!inViewport(n,n.R*1.1))continue;
    const k=Math.min(1,n.age/.18)*Math.min(1,n.life/.5), spokes=Math.min(n.form==='apocalypse'?7:n.form==='storm'?5:3,1+Math.floor(n.R/46)+(n.lace?1:0));
    if(n.stormR){
      weaponVfxRing(g,wl,n.x,n.y,n.stormR,mixColor('#dfe8ef','#9fe8ff',n.form==='apocalypse'?.55:.22),.18*k,'wool',2.2,0);
      weaponVfxRingBlocks(wl,n.x,n.y,n.stormR*.92,Math.min(14,6+Math.floor(n.stormR/46)),6,'#cfe8ff',.12*k,'glass',FX.t*1.5+n.rot,.84);
      for(let i=0;i<Math.min(8,3+Math.floor(n.stormR/68));i++){
        const a=n.rot*.45+i*TAU/Math.min(8,3+Math.floor(n.stormR/68)), r0=n.R*.28, r1=n.stormR*(.72+.08*Math.sin(FX.t*2+i));
        weaponVfxLineBlocks(wl,n.x+Math.cos(a)*r0,n.y+Math.sin(a)*r0*.82,n.x+Math.cos(a)*r1,n.y+Math.sin(a)*r1*.82,18,5,'#eef7ff',.08*k,'wool');
      }
    }
    for(let i=0;i<spokes;i++){
      const a=n.rot+FX.t*.55+i*TAU/spokes;
      weaponVfxLineBlocks(wl,n.x-Math.cos(a)*n.R*.52,n.y-Math.sin(a)*n.R*.42,n.x+Math.cos(a)*n.R*.52,n.y+Math.sin(a)*n.R*.42,22,5,'#ffffff',.18*k*(.8+.2*Math.sin(FX.t*4+i)),'wool');
    }
    weaponVfxRingBlocks(wl,n.x,n.y,n.R*.36,4,5,'#ffffff',.16*k*(.7+.3*Math.sin(FX.t*3+n.rot)),'wool',-FX.t*1.6+n.rot,.72);
    weaponVfxRingBlocks(wl,n.x,n.y,n.R*.72,Math.max(6,Math.floor(n.R/28)),5,'#f7fbff',.12*k,'wool',FX.t*.7+n.rot,.8);
    weaponVfxScatterBlocks(wl,n.x,n.y,n.R*.62,Math.min(10,4+Math.floor(n.R/42)),4,6,'#dfe8ef','#ffffff',.12*k,n.rot*13.1,'wool','normal',n.R*.08,.78);
    weaponVfxBlk(wl,n.x,n.y,Math.max(6,n.R*.12),'#ffffff',.16*k,'wool');
    if(n.brood>0){
      const spiders=Math.min(n.form==='apocalypse'?8:n.form==='storm'?6:Math.max(2,n.brood),8);
      for(let i=0;i<spiders;i++){
        const a=n.rot*1.2+i*TAU/spiders, rr=n.R*(.18+.14*(i%2)); const px=n.x+Math.cos(a)*rr, py=n.y+Math.sin(a)*rr*.82;
        weaponVfxBlk(wl,px,py,Math.max(5,n.giant?8:6),n.giant?'#5f566a':'#776b86',.4*k,'stone');
        weaponVfxBlk(wl,px,py-4,Math.max(4,n.giant?6:5),'#2e2438',.65*k,'stone');
      }
      if(n.giant){ weaponVfxGlow(wl,n.x,n.y,n.R*.7,'#7d5ca4',.18*k); }
    }
    if(n.leaps) for(const leap of n.leaps) weaponVfxLineBlocks(wl,n.x,n.y,leap.x,leap.y,20,leap.big?6:4,'#ffffff',.22*clamp(leap.t/leap.life,0,1),'wool');
  }
}

/* ---------- 武器：上层（蚊子之上） ---------- */
function drawWeaponAir(){
  const l=scene.layers.shots,g=l.graphics;
  weaponVfxPen(g,'metal');
  for(const a of arrays){
    if(!(a.s.orb||a.s.storm)||!inViewport(a,a.r*1.4)) continue;
    const k=Math.min(1,a.age/.3)*Math.min(1,a.life/.4), col=a.s.storm?'#fff3b0':'#9fd8ff';
    weaponVfxGlow(l,a.x,a.y,a.r*.78,col,.26*k);
    weaponVfxBlk(l,a.x,a.y-Math.max(6,a.r*.24),Math.max(6,a.r*.26),a.s.storm?'#ffe066':'#ffffff',.68*k,'spark','add');
    weaponVfxRingBlocks(l,a.x,a.y,Math.max(10,a.r*.32),4,Math.max(4,a.r*.1),a.s.storm?'#ffe066':'#dff8ff',.28*k,'spark',FX.t*4+a.seed,1,'add');
    if(a.s.storm) for(let i=0;i<3;i++){
      const aa=FX.t*2.1+i*TAU/3, rr=a.r*(.22+i*.14);
      weaponVfxLineBlocks(l,a.x,a.y,a.x+Math.cos(aa)*rr,a.y+Math.sin(aa)*rr*.86,14,5,'#fff3b0',.18*k,'spark','add',0,aa+i);
    }
  }
  for(const f of fireFields){
    if((f.kind!=='phoenix'&&f.kind!=='sun')||!inViewport(f,f.r*1.6)) continue;
    const k=Math.min(1,f.life/.6), col=f.kind==='sun'?'#ffd54f':'#ff8a3a';
    if(f.kind==='sun'){
      weaponVfxBlk(l,f.x,f.y-f.r*.34,Math.max(8,f.r*.62),'#fff2b8',.88*k,'fire','add');
      weaponVfxRingBlocks(l,f.x,f.y,Math.max(12,f.r*.82),6,Math.max(5,f.r*.18),'#ffe082',.32*k,'fire',FX.t*2.8,1,'add');
      weaponVfxGlow(l,f.x,f.y,f.r*2,col,.3*k);
    }else{
      const head=f.tr&&f.tr.length>=4?Math.atan2(f.tr[f.tr.length-1]-f.tr[f.tr.length-3],f.tr[f.tr.length-2]-f.tr[f.tr.length-4]):(f.ang||0);
      weaponVfxFlame(l,f.x,f.y,Math.max(7,f.r*.9),col,.9,true);
      weaponVfxLineBlocks(l,f.x-Math.sin(head)*f.r*.5,f.y+Math.cos(head)*f.r*.28,f.x+Math.sin(head)*f.r*.5,f.y-Math.cos(head)*f.r*.28,16,Math.max(5,f.r*.22),'#fff2b8',.34*k,'fire','add',0,head);
    }
  }
  /* 电网围栏：电桩从手中飞出，落地后拉起电网 */
  for(const f of fences){
    if(f.age<f.flight){
      const p=f.age/f.flight;
      for(const s of f.segs) for(const [px,py] of [[s[0],s[1]],[s[2],s[3]]]){
        const x=f.from.x+(px-f.from.x)*p, y=f.from.y+(py-f.from.y)*p-Math.sin(p*Math.PI)*30;
        voxDraw(l,weaponVfxFencePostEntry(Math.PI/2),x,y,4.7,'#ffffff',1,false);
        weaponVfxLineBlocks(l,f.from.x,f.from.y,x,y,18,5,'#dff8ff',.26,'spark','add',4,x*.01+y*.01);
        weaponVfxGlow(l,x,y,14,WEAPON_COLOR.fence,.55); }
      continue; }
    const fadeIn=Math.min(1,(f.age-f.flight)/.25), fade=Math.min(1,f.life/.6)*fadeIn;
    if(f.segs.length>=3){
      const pts=[]; for(const s of f.segs)pts.push(s[0],s[1]);
      weaponVfxPen(g,'spark','add');
      g.poly(pts).fill({color:WEAPON_COLOR.fence,alpha:.035*fade});
      weaponVfxRingBlocks(l,f.cx,f.cy,Math.max(24,f.s.len*.38),Math.min(8,f.segs.length*2),7,'#e7fbff',.28*fade,'spark',FX.t*4,.8,'add');
      const arcs=2+Math.min(2,Math.floor(f.segs.length/2)), seed=f.cx*.013+f.cy*.017+f.segs.length*.2;
      for(let i=0;i<arcs;i++){
        const cyc=weaponVfxLoop01(seed+i*.21,1.15+(i%2)*.2);
        if(cyc>.42) continue;
        const q=1-cyc/.42, a0=weaponVfxHash01(seed,i,1)*TAU+FX.t*.9, a1=a0+Math.PI*(.55+.22*weaponVfxHash01(seed,i,2));
        const r0=f.s.len*(.12+.18*weaponVfxHash01(seed,i,3)), r1=f.s.len*(.14+.2*weaponVfxHash01(seed,i,4));
        const x0=f.cx+Math.cos(a0)*r0, y0=f.cy+Math.sin(a0)*r0*.78, x1=f.cx+Math.cos(a1)*r1, y1=f.cy+Math.sin(a1)*r1*.78;
        weaponVfxJagBolt(g,l,x0,y0,x1,y1,'#dff8ff',.24*fade*q,1.8,6,'spark');
        weaponVfxSparkCross(l,(x0+x1)/2,(y0+y1)/2,6+q*4,'#9fe8ff',.15*fade*q);
      }
    }
    if(f.top){
      for(const s of f.top) weaponVfxJagBolt(g,l,s[0],s[1],s[2],s[3],'#dff8ff',.42*fade,2.2,7,'spark');
      for(let i=0;i<f.segs.length&&i<f.top.length;i++){
        const a=f.segs[i], b=f.top[i];
        weaponVfxJagBolt(g,l,a[0],a[1],b[0],b[1],'#dff8ff',.28*fade,1.8,5,'spark');
      }
    }
    if(f.posts){
      for(const p of f.posts){
        weaponVfxBlk(l,p.x,p.y-18,8,'#ffffff',.42*fade,'spark','add');
        weaponVfxGlow(l,p.x,p.y,f.s.height*.35||22,'#9fe8ff',.28*fade);
      }
    }
    if(f.form==='coil'){
      weaponVfxRing(g,l,f.cx,f.cy,f.s.len*.52,'#dff8ff',.62*fade,'spark',2.6,0);
      weaponVfxRing(g,l,f.cx,f.cy,f.s.len*.74,'#9fe8ff',.28*fade,'spark',1.8,0);
      for(let i=0;i<2;i++) weaponVfxRingBlocks(l,f.cx,f.cy,f.s.len*(.38+i*.18),8,7,'#ffffff',.24*fade,'spark',FX.t*(3+i)+i,1,'add');
    }
    if(f.rings&&f.rings.length){
      for(let r=0;r<f.rings.length;r++){
        const ring=f.rings[r];
        for(const s of ring) weaponVfxJagBolt(g,l,s[0],s[1],s[2],s[3],r===f.rings.length-1?WEAPON_COLOR.fence:'#dff8ff',(.45-r*.1)*fade,2.2-r*.25,8,'spark');
      }
      for(let i=0;i<f.rings[f.rings.length-1].length;i++){
        const outer=f.rings[f.rings.length-1][i], inner=f.rings[0][i%f.rings[0].length];
        weaponVfxJagBolt(g,l,(outer[0]+outer[2])*.5,(outer[1]+outer[3])*.5,(inner[0]+inner[2])*.5,(inner[1]+inner[3])*.5,'#dff8ff',.16*fade,1.6,5,'spark');
      }
    }
    for(const s of f.segs){
      if(!inViewport({x:s[0],y:s[1]},300))continue;
      const a=Math.atan2(s[3]-s[1],s[2]-s[0]), len=Math.hypot(s[2]-s[0],s[3]-s[1])||1, nodes=Math.max(2,Math.min(6,Math.floor(len/42)));
      weaponVfxJagBolt(g,l,s[0],s[1],s[2],s[3],WEAPON_COLOR.fence,.96*fade,2.6,9,'spark');
      for(let i=1;i<nodes;i++){
        const t=i/nodes, px=s[0]+(s[2]-s[0])*t, py=s[1]+(s[3]-s[1])*t;
        weaponVfxBlk(l,px,py,5+(i%2),i%2?'#9fe8ff':'#ffffff',.2*fade,'spark','add');
      }
      for(const [px,py] of [[s[0],s[1]],[s[2],s[3]]]){
        voxDraw(l,weaponVfxFencePostEntry(a+Math.PI/2),px,py,4.9,'#ffffff',fade,false);
        weaponVfxBlk(l,px,py-12,6,'#ffffff',.55*fade,'spark','add');
      }
    }
    if(f.s.discharge) weaponVfxGlow(l,f.cx,f.cy,22,'#9fe8ff',.5*fade+.2*Math.sin(FX.t*12));
  }
  /* 雷电法阵：雷柱与连线 */
  for(const a of arrays){
    if(!inViewport(a,a.r*1.2))continue;
    const k=Math.min(1,a.age/.3)*Math.min(1,a.life/.4);
    if(a.s.pillar){
      const w=Math.max(4,a.r*.12*(1+.18*Math.sin(FX.t*24+a.seed)));
      weaponVfxLightningColumn(g,l,a.x,a.y,620,w,WEAPON_COLOR.thunder,k);
      weaponVfxRingBlocks(l,a.x,a.y,a.r*.34,6,8,'#fff3b0',.45*k,'spark',FX.t*3.5,1,'add');
    }
    if(a.s.cataclysm){
      weaponVfxRingBlocks(l,a.x,a.y,a.r*.16,6,8,'#ffffff',.34*k,'spark',-FX.t*6,1,'add');
      for(let i=0;i<3;i++){
        const aa=a.rot+i*TAU/3;
        weaponVfxLineBlocks(l,a.x,a.y,a.x+Math.cos(aa)*a.r*.82,a.y+Math.sin(aa)*a.r*.68,16,5,'#9d7b34',.18*k,'wood');
      }
    }
  }
  if(arrays.length>=2&&arrays[0].s.link){
    for(let k=0;k<arrays.length;k++){ const A=arrays[k], B=arrays[(k+1)%arrays.length]; if(A===B||(arrays.length===2&&k===1))continue;
      weaponVfxJagBolt(g,l,A.x,A.y,B.x,B.y,WEAPON_COLOR.thunder,.96,2.8,11,'spark');
      if(arrays[0].s.serpent){
        const t=((game.time*.65+A.seed+B.seed)*.5)%1, u=t<.5?t*2:2-t*2, x=A.x+(B.x-A.x)*u, y=A.y+(B.y-A.y)*u;
        const a=Math.atan2(B.y-A.y,B.x-A.x)+(u>.5?Math.PI:0), frame=Math.floor((FX.t*10+k)%3);
        voxDraw(l,weaponVfxThunderDragonEntry(a,frame),x,y,6.2+(arrays[0].s.sky?1.6:0),'#ffffff',.96,false);
        weaponVfxRingBlocks(l,x,y,18+(arrays[0].s.sky?8:0),4,6,'#fff3b0',.28,'spark',FX.t*10+k,1,'add');
        weaponVfxGlow(l,x,y,32+(arrays[0].s.sky?14:0),WEAPON_COLOR.thunder,.36);
      }
    }
  }
  const storm=arrays.find(a=>a.follow&&a.s.sky);
  if(storm){
    const top=view.y+70, span=Math.min(W*1.1,storm.r*2.2), count=8;
    for(let i=0;i<count;i++){
      const x=view.x+W/2-span/2+i*span/Math.max(1,count-1)+Math.sin(FX.t*2+i)*18;
      weaponVfxBlk(l,x,top+Math.sin(FX.t*3+i)*6,30+(i%3)*8,'#4a405f',.28,'stone');
      weaponVfxSparkCross(l,x,top+12,9,'#fff3b0',.24);
    }
    weaponVfxLineBlocks(l,view.x+80,top+36,view.x+W-80,top+36,28,7,'#fff3b0',.22,'spark','add',12,FX.t);
  }
  for(const L of laserBeams){
    if(!L.len)continue; const s=L.s, prisms=L.prisms||[], lod=Math.min((s.beams||1)>=8?0:(s.beams||1)>=6?1:2,BLK.cells>5200?0:BLK.cells>3600?1:2), radial=Math.max(1,s.beams||1), core=s.mesh?'#ffe4f7':s.spectral?'#ffffff':'#ffb4d1';
    for(let k=0;k<radial;k++){
      const meta=weaponVfxLaserMeta(s,k), a=L.ang+k*TAU/radial, ex=player.x+Math.cos(a)*L.len, ey=player.y+Math.sin(a)*L.len, nx=-Math.sin(a), ny=Math.cos(a);
      weaponVfxLineBlocks(l,player.x,player.y,ex,ey,lod>1?14:22,Math.max(5,s.w*.44),meta.c,.52,'spark','add',0,a);
      if(lod){
        weaponVfxLineBlocks(l,player.x+nx*s.w*.32,player.y+ny*s.w*.32,ex+nx*s.w*.32,ey+ny*s.w*.32,18,Math.max(4,s.w*.26),meta.core,.34,'spark','add',0,a+1);
        weaponVfxLineBlocks(l,player.x-nx*s.w*.32,player.y-ny*s.w*.32,ex-nx*s.w*.32,ey-ny*s.w*.32,18,Math.max(4,s.w*.26),meta.core,.34,'spark','add',0,a+2);
      }
      weaponVfxLineBlocks(l,player.x,player.y,ex,ey,16,Math.max(3,s.w*.18),'#ffffff',lod>1?.8:.54,'spark','add',0,a+3);
      if(lod) weaponVfxRingBlocks(l,ex,ey,Math.max(10,(s.tipR||s.w*1.8)*.32),4,6,meta.core,.48,'spark',FX.t*6,1,'add');
      if(lod) weaponVfxScatterBlocks(l,(player.x+ex)/2,(player.y+ey)/2,L.len*.42,Math.max(3,Math.min(8,Math.floor(L.len/110))),4,6,meta.c,'#ffffff',.12,a*37.1+k,'spark','add',0,.9);
      weaponVfxBlk(l,ex,ey,Math.max(6,s.w*.55),'#ffffff',.42,'spark','add');
      weaponVfxGlow(l,ex,ey,s.w*2.6,meta.c,.72);
    }
    for(const p of prisms.slice(0,lod>1?prisms.length:Math.min(prisms.length,6))){
      weaponVfxPutBlock(l,'cube','glass',p.x,p.y,Math.max(8,s.w*.72),s.spectral?weaponVfxLaserMeta(s,Math.floor((p.a||0)*3)%7).c:'#ffe6f3',.8,'add');
      weaponVfxPutBlock(l,'tile','spark',p.x,p.y-2,Math.max(4,s.w*.32),'#ffffff',.55,'add');
      weaponVfxGlow(l,p.x,p.y,18,WEAPON_COLOR.laser,.3);
    }
    if(prisms.length&&s.fan){
      for(let k=0;k<Math.min(prisms.length,lod>1?prisms.length:4);k++){
        const p=prisms[k], meta=weaponVfxLaserMeta(s,k), a=L.ang+k*TAU/prisms.length;
        for(let j=-s.fan;j<=s.fan;j++){ if(!j)continue;
          const aa=a+j*s.fanArc, ex=p.x+Math.cos(aa)*s.fanLen, ey=p.y+Math.sin(aa)*s.fanLen;
          weaponVfxLineBlocks(l,p.x,p.y,ex,ey,16,Math.max(5,s.w*.28),meta.core,.32,'spark','add',8,aa);
        }
      }
    }
    if(s.reflectSides>0&&prisms.length>=3){
      const m=Math.min(s.reflectSides,prisms.length), skip=Math.max(1,s.reflectSkip||1);
      for(let k=0;k<Math.min(m,lod>1?m:6);k++){
        const A=prisms[k], B=prisms[(k+skip)%m], meta=weaponVfxLaserMeta(s,k+1);
        weaponVfxJagBolt(g,l,A.x,A.y,B.x,B.y,meta.c,.64,2.2,7,'spark');
        if(s.mesh){
          const C=prisms[(k+1)%m];
          weaponVfxLineBlocks(l,A.x,A.y,C.x,C.y,18,Math.max(4,s.w*.18),'#ffffff',.22,'spark','add',6,k);
        }
      }
    }
    for(const c of (L.cols||[]).slice(0,lod>1?8:4)){
      const warn=clamp((c.t||0)/.32,0,1), hit=c.hit?Math.max(0,c.life/.7):0;
      weaponVfxRing(g,l,c.x,c.y,c.r,c.color,.2+.24*warn,'spark',2.2,0);
      weaponVfxLightningColumn(g,l,c.x,c.y-hit*180,160+120*hit,3.2+hit*2,c.color,.45+.25*hit);
      weaponVfxRingBlocks(l,c.x,c.y,Math.max(12,c.r*(.25+.75*(1-warn))),8,7,'#ffffff',.26+.22*hit,'spark',FX.t*7,.88,'add');
    }
    for(const c of (L.rainDrops||[]).slice(0,lod>1?12:5)){
      const warn=clamp((c.t||0)/.24,0,1), py=c.y-warn*110;
      weaponVfxRing(g,l,c.x,c.y,c.r,c.color,.16+.18*warn,'spark',2,0);
      weaponVfxPutBlock(l,'cube','spark',c.x,py,Math.max(6,c.r*.3),c.color,.72,'add');
      if(c.hit) weaponVfxScatterBlocks(l,c.x,c.y,c.r*.8,6,4,6,c.color,'#ffffff',.24,c.x*.02+c.y*.03,'spark','add',10,.82);
    }
    if(s.halo){
      const layers=s.judge?3:2;
      for(let h=0;h<layers;h++) weaponVfxRingBlocks(l,player.x,player.y,s.haloR*(.78+h*.18),lod?weaponVfxZoneCount(s.haloR,6,10,72,h):5,Math.max(6,s.haloW*.18),weaponVfxLaserMeta(s,h+2).c,.2,'spark',-L.ang*(1.1+h*.2),.82,'add');
    }
    if(lod) weaponVfxRingBlocks(l,player.x,player.y,Math.max(18,L.len*.32),4,Math.max(4,s.w*.22),core,.18,'spark',-L.ang*1.2,.86,'add');
    weaponVfxRingBlocks(l,player.x,player.y,Math.max(24,L.len*.58),lod?5:3,Math.max(4,s.w*.2),'#ffd0e2',.14,'spark',L.ang*.75,1,'add');
    if(s.halo) weaponVfxRing(g,l,player.x,player.y,s.haloR,'#ffd0e2',.26,'spark',2.4,0);
    weaponVfxBlk(l,player.x,player.y,Math.max(8,s.w*.72+s.beams),'#ffffff',.38,'spark','add');
    weaponVfxGlow(l,player.x,player.y,s.halo?s.haloR*.42:s.w*3.1,'#ff8fc4',.62);
    weaponVfxPen(g,'spark','add');
    circle(g,player.x,player.y,16+s.beams*2,s.spectral?'#ffffff':'#ff6fa8',.5,2);
  }
  for(const j of flameJets){ const s=j.s, hot=s.blueHot||s.cones>=4, c0=hot?'#7fd0ff':'#ff7a2a', c1=hot?'#2a8cff':'#ff6a1a';
    for(let k=0;k<s.cones;k++){
      let ox=player.x, oy=player.y, a0=j.ang+k*TAU/s.cones;
      if(s.originR>0){
        const oa=(j.coreAng||j.ang)+k*TAU/s.cones; ox+=Math.cos(oa)*s.originR; oy+=Math.sin(oa)*s.originR*.8;
        a0=s.spin||s.originSpin?oa+Math.sin(j.t*4+k)*.18:j.ang+(k-(s.cones-1)/2)*.22;
        weaponVfxRingBlocks(l,ox,oy,18+s.originR*.22,4,6,c0,.18,'fire',FX.t*8+k,.84,'add');
      }
      for(let lane=-1;lane<=1;lane++){
        const aa=a0+lane*s.half*.55;
        weaponVfxLineBlocks(l,ox,oy,ox+Math.cos(aa)*s.len,oy+Math.sin(aa)*s.len,18,Math.max(6,s.len*.04)*(lane===0?1.05:.8),lane===0?'#fff2ba':c0,.38+(lane===0?.18:0),'fire','add',s.len*.03,aa+lane);
      }
      for(let i=1;i<=5;i++){
        const t=i/5, aa=a0+Math.sin(FX.t*7+i+k)*s.half*.22, rr=s.len*t, sz=Math.max(5,(1-t)*12+s.len*.02);
        weaponVfxFlame(l,ox+Math.cos(aa)*rr,oy+Math.sin(aa)*rr,sz,mixColor(c0,c1,t),.45+.08*(5-i),hot);
      }
      const tipX=ox+Math.cos(a0)*s.len, tipY=oy+Math.sin(a0)*s.len;
      if(s.dragonHead) weaponVfxFlameHead(l,tipX,tipY,a0,Math.max(12,s.len*.065),hot?'#6fbaff':'#ff9a40',.78,s.blueHot);
      weaponVfxScatterBlocks(l,ox+Math.cos(a0)*s.len*.58,oy+Math.sin(a0)*s.len*.58,s.len*.32,Math.max(4,Math.floor(s.len/52)+(hot?3:1)),4,6,hot?'#a6deff':'#ff8a3a',hot?'#ffffff':'#ffd180',.14+(hot?.08:0),a0*41.3+k,'fire','add',s.len*.16,.82);
      if(!hot) weaponVfxScatterBlocks(l,ox+Math.cos(a0)*s.len*.52,oy+Math.sin(a0)*s.len*.52,s.len*.28,Math.max(3,Math.floor(s.len/78)),4,5,'#5b463a','#2f261f',.1,a0*53.1+k,'stone','normal',s.len*.08,.84);
      if(s.patches) weaponVfxGlow(l,ox+Math.cos(a0)*s.len*.5,oy+Math.sin(a0)*s.len*.5,s.len*.32,c1,.18);
    }
    if(s.eruptionR) weaponVfxRingBlocks(l,player.x,player.y,s.eruptionR*.68,8,8,'#ffffff',.18,'fire',FX.t*5,.82,'add');
  }
  for(const b of bats){
    if(!inViewport(b,60))continue;
    const frame=Math.floor((b.flap%(Math.PI*2))/(Math.PI*2)*3)%3;
    const scale=b.s.size*.55*(b.sizeMul||1)*(b.king?1.75:1), ringCol=b.king?'#ff5f86':b.shade?'#b087ff':WEAPON_COLOR.bat, moonCol=b.king?'#ff9ab5':'#ff86a0';
    voxDraw(l,weaponVfxBatEntry(b.ang,frame),b.x,b.y,scale,'#ffffff',b.shade?.68:1,false);
    weaponVfxRingBlocks(l,b.x,b.y,b.s.size*(b.state==='orbit'?1.3:1.05)*(b.king?1.5:1),b.state==='orbit'?4:3,Math.max(4,b.s.size*.28)*(b.king?1.25:1),b.state==='orbit'?'#f3d3ff':ringCol,(b.state==='orbit'?.18:.12)*(b.shade?.7:1),'spark',FX.t*6+b.age,1,'add');
    if(b.s.leech){
      const moonR=Math.max(14,(b.s.moonR||b.s.pingR||80)*.34), span=b.king?Math.PI*1.5:Math.PI*1.15, a0=-FX.t*1.3+b.age*.25;
      weaponVfxArcBlocks(l,b.x,b.y,moonR,a0,a0+span,5,Math.max(5,b.s.size*.18),moonCol,.16*(b.king?1.35:1),'spark','add',.88);
      if(b.state==='orbit') weaponVfxGlow(l,b.x,b.y,moonR*1.3,moonCol,.12);
    }
    if(b.aura&&BLK.cells<6400) weaponVfxRing(g,l,b.x,b.y,Math.max(18,b.s.auraR*.32),mixColor(ringCol,'#ffffff',.22),.18*(b.king?1.2:1),'spark',2,0);
    if((b.echoesLeft||0)>0) weaponVfxRingBlocks(l,b.echoX,b.echoY,Math.max(16,b.s.pingR*(.58+.12*((b.echoes||0)-b.echoesLeft))),5,6,'#f2b5ff',.14,'spark',-FX.t*4+b.age,1,'add');
    if(b.king) weaponVfxRingBlocks(l,b.x,b.y,b.s.pingR*.72,6,8,'#ff9ab5',.16,'spark',-FX.t*5,1,'add');
    weaponVfxGlow(l,b.x,b.y,b.s.size*1.9*(b.king?1.8:1),ringCol,b.king?.4:.28);
  }
}
function drawShots(){
  const l=scene.layers.shots,g=l.graphics;
  weaponVfxPen(g,'metal');
  for(const p of projectiles){
    if(!inViewport(p,Math.max(50,p.size||p.r)))continue;
    if(p.type==='dragonNest'){
      const ring=p.s.ringShock?p.s.ringR*.42:42;
      voxDraw(l,weaponVfxDragonEntry(p.orbitA+Math.PI/2,Math.floor(FX.t*9)%3),p.x,p.y,Math.max(8,p.size*.9),'#ffffff',1,false);
      weaponVfxRingBlocks(l,p.x,p.y,p.size*1.25,6,7,'#d7f6ff',.24,'glass',FX.t*5+p.seed,1,'add');
      weaponVfxScatterBlocks(l,p.x,p.y,p.size*1.8,7,4,6,'#9fe6ff','#ffffff',.18,p.seed,'glass','add',p.size*.35,.82);
      if(p.s.spiral) weaponVfxRingBlocks(l,p.x,p.y,ring,8,8,'#9fe6ff',.16,'glass',-FX.t*4,1,'add');
      weaponVfxGlow(l,p.x,p.y,p.size*3.1,WEAPON_COLOR.dragon,.32);
      continue;
    }
    if(p.type==='webnet'){
      weaponVfxPen(g,'wool');
      webMesh(g,p.x,p.y,weaponVfxR(p.size,54,.38,130),.75,p.rot);
      if(p.form==='giant'||p.form==='apocalypse'){
        weaponVfxBlk(l,p.x,p.y,Math.max(10,p.size*.34),p.form==='giant'?'#6f5c81':'#7a6f88',.55,'stone');
        for(let i=0;i<6;i++){
          const a=p.rot*.8+i*TAU/6, rr=p.size*(.26+.08*(i%2));
          weaponVfxLineBlocks(l,p.x,p.y,p.x+Math.cos(a)*rr,p.y+Math.sin(a)*rr*.8,8,4,'#dfe8ef',.2,'wool');
        }
      }
      weaponVfxBlk(l,p.x,p.y,Math.max(8,p.size*.22),'#ffffff',.88,'wool');
      weaponVfxRingBlocks(l,p.x,p.y,Math.max(10,p.size*.66),5,5,'#ffffff',.18,'wool',p.rot*1.8,.8);
      continue;
    }
    if(p.type==='firework'){
      const lift=14+Math.sin((p.max-p.life)/(p.max||1)*Math.PI)*42;
      weaponVfxPutBlock(l,'tile','wool',p.x,p.y,14,'#e53935',.92);
      weaponVfxPutBlock(l,'tile','metal',p.x,p.y,6,'#ffd54f',.92);
      weaponVfxLineBlocks(l,p.x,p.y+4,p.x,p.y+lift,14,4,'#ffd54f',.34,'fire','add',8,p.x*.01);
      weaponVfxGlow(l,p.x,p.y,18,'#ff9a56',.38); continue;
    }
    if(p.type==='crackerdragon'){
      for(let i=0;i<p.body.length;i++){
        const b=p.body[i], a=i/Math.max(1,p.body.length-1), sz=Math.max(5,p.r*(1-a*.45));
        weaponVfxBlk(l,b.x,b.y,sz,i===0?'#ffcf5a':'#e53935',.8-a*.45,i===0?'fire':'wool',i===0?'add':undefined);
      }
      weaponVfxScatterBlocks(l,p.x,p.y,p.r*1.4,5,4,5,'#ff8a50','#ffd54f',.18,p.x*.01+p.y*.02,'fire','add',10,.84);
      weaponVfxGlow(l,p.x,p.y,p.r*1.7,'#ff7043',.42); continue;
    }
    if(p.type==='talisman'){
      const phi=weaponVfxProjPhi(p,p.rot);
      voxDraw(l,weaponVfxTalismanEntry(phi),p.x,p.y,4.9,'#ffffff',1,false);
      weaponVfxLineBlocks(l,p.sx||p.x,p.sy||p.y,p.x,p.y,18,4,'#fff3b0',.18,'spark','add',8,p.rot);
      weaponVfxRingBlocks(l,p.x,p.y,12,4,6,'#fff3b0',.44,'spark',p.rot*2,1,'add');
      weaponVfxGlow(l,p.x,p.y,24,WEAPON_COLOR.thunder,.42); continue; }
    if(p.type==='canister'){
      voxDraw(l,weaponVfxCanisterEntry(weaponVfxProjPhi(p,p.rot)),p.x,p.y,4.8,'#ffffff',1,false);
      weaponVfxLineBlocks(l,p.sx||p.x,p.sy||p.y,p.x,p.y,18,4,'#b8ff59',.16,'slime','normal',8,p.rot);
      weaponVfxScatterBlocks(l,p.x,p.y,14,4,4,5,'#9cff57','#dfff72',.16,p.rot*13.7,'slime','normal',8,.84);
      weaponVfxGlow(l,p.x,p.y,20,'#9cff57',.32); continue; }
    if(p.type==='block'||p.type==='blockfrag'){
      weaponVfxDrawBlockShot(l,p);
      continue;
    }
    const tr=p._tr,col=p.color||'#ffa726';
    if(tr){ weaponVfxPen(g,p.dragonfly?'glass':'spark',p.dragonfly?'normal':'add');
      for(let i=2;i<tr.length;i+=2) line(g,tr[i-2],tr[i-1],tr[i],tr[i+1],col,weaponVfxS(Math.max(1,p.r*i/tr.length),12,.45,18),weaponVfxA(i/tr.length*.5,p.r,64,.4)); }
    if(p.type==='gust'){
      const a=Math.atan2(p.vy||0,p.vx||1), vr=weaponVfxR(p.r,72,.34,150), vcore=p.coreR?weaponVfxR(p.coreR,56,.36,108):0;
      weaponVfxGlow(l,p.x,p.y,p.r*2.2,WEAPON_COLOR.gust,.42);
      if(p.form==='tornado'){
        for(let i=0;i<3;i++) weaponVfxRingBlocks(l,p.x,p.y,vr*(.42+.2*i),6+i,Math.max(5,vr*.18),'#eaf9ff',.24,'glass',p.spin+i,.86);
        for(let i=0;i<8;i++){
          const q=i/7, px=p.x+Math.cos(p.spin*1.2+i)*vr*(.15+.4*q), py=p.y-vr*.9*q;
          weaponVfxBlk(l,px,py,Math.max(4,vr*(.18-.08*q)),'#dff8ff',.22,'glass');
        }
      }else if(p.form==='blade'){
        const bladeLen=weaponVfxR(p.r*1.7,96,.42,220);
        weaponVfxLineBlocks(l,p.x+Math.cos(a)*bladeLen,p.y+Math.sin(a)*bladeLen,p.x-Math.cos(a)*bladeLen,p.y-Math.sin(a)*bladeLen,22,Math.max(5,vr*.22),'#ffffff',.56,'glass','add',0,a);
        weaponVfxRingBlocks(l,p.x,p.y,vr*.72,4,6,'#9fe8ff',.28,'glass',FX.t*10+p.spin,1,'add');
      }else if(p.form==='eye'||p.form==='cataclysm'){
        weaponVfxRing(g,l,p.x,p.y,vr,'#dff8ff',.56,'glass',3,0);
        if(vcore) weaponVfxRing(g,l,p.x,p.y,vcore,'#9fe8ff',.36,'glass',2,0);
        weaponVfxRingBlocks(l,p.x,p.y,vr*.86,Math.min(14,5+Math.floor(vr/38)),7,'#eaf9ff',.22,'glass',FX.t*4,1);
        for(let i=0;i<6;i++){
          const aa=FX.t*(p.form==='cataclysm'?2.4:1.5)+i*TAU/6, rr=vcore||vr*.4;
          weaponVfxLineBlocks(l,p.x+Math.cos(aa)*rr,p.y+Math.sin(aa)*rr,p.x+Math.cos(aa)*(vr*.92),p.y+Math.sin(aa)*(vr*.92),12,4,'#dff8ff',.18,'glass');
        }
      }else{
        const tailLen=weaponVfxR(p.r*2.25,110,.42,220);
        weaponVfxRingBlocks(l,p.x,p.y,vr*.9,5,Math.max(5,vr*.22),'#eaf9ff',.45,'glass',FX.t*5,1);
        weaponVfxScatterBlocks(l,p.x,p.y,vr*1.1,Math.max(4,Math.floor(vr/11)),4,6,'#dff8ff','#ffffff',.12,a*33.1,'glass','normal',vr*.18,.76);
        for(let j=-1;j<=1;j++) weaponVfxLineBlocks(l,p.x,p.y,p.x-Math.cos(a)*(tailLen*(1+j*.12)),p.y-Math.sin(a)*(tailLen*(1+j*.12)),12,Math.max(5,vr*.24),'#dff8ff',.42,'glass','normal',5,a+j);
      }
    }else if(p.dragonfly){
      const a=p.orbitT>0?p.oang+Math.PI/2:Math.atan2(p.vy,p.vx), sz=p.size, frame=Math.floor(FX.t*20+p.x*.02)%3;
      voxDraw(l,weaponVfxDragonEntry(a,frame),p.x,p.y,Math.max(4,sz*.85)*(p.leader?1.35:1),'#ffffff',1,false);
      weaponVfxRingBlocks(l,p.x,p.y,sz*(p.leader?1.8:1.3),p.wingTrail?4:3,Math.max(4,sz*.32)*(p.leader?1.18:1),'#d7f6ff',p.wingTrail?.34:.26,'glass',FX.t*7,1);
      weaponVfxScatterBlocks(l,p.x,p.y,sz*(p.leader?2.3:1.8),p.orbitT>0?5:3,4,5,'#9fe6ff','#ffffff',p.orbitT>0?.18:.12,a*21.7,'glass','add',sz*.2,.82);
      if(p.wingTrail&&tr&&tr.length>=4) weaponVfxLineBlocks(l,tr[tr.length-4],tr[tr.length-3],tr[tr.length-2],tr[tr.length-1],10,Math.max(4,sz*.24),'#dff8ff',.18,'glass','add',4,a);
      weaponVfxGlow(l,p.x,p.y,sz*(p.leader?3:2.2),WEAPON_COLOR.dragon,p.leader?.34:.26);
    }else{
      if(p.type==='cluster'){
        if(p.form==='bomber'){
          weaponVfxLineBlocks(l,p.x-12,p.y,p.x+12,p.y,12,6,'#808896',.82,'metal');
          weaponVfxBlk(l,p.x,p.y,10,'#ffa726',.82,'fire','add');
        }else if(p.form==='nuke'&&p.armed){
          weaponVfxBlk(l,p.x,p.y,Math.max(10,p.size),'#5a5f70',.92,'metal');
          weaponVfxRingBlocks(l,p.x,p.y,p.sub*.42,8,8,'#ffd180',.34,'fire',FX.t*3,1,'add');
          weaponVfxGlow(l,p.x,p.y,p.sub*.5,'#ff9a56',.28);
        }else{
          voxDraw(l,weaponVfxClusterEntry(weaponVfxProjPhi(p,0)),p.x,p.y,4.9,'#ffffff',1,false);
          weaponVfxScatterBlocks(l,p.x,p.y,12,4,4,6,'#ffa726','#ffd180',.18,p.x*.07+p.y*.05,'fire','add',10,.86);
          weaponVfxGlow(l,p.x,p.y,p.r*2.4,col,.46);
        }
      }else{
        if(p.type==='clusterlet'&&p.mine){
          weaponVfxBlk(l,p.x,p.y,Math.max(8,p.sub*.18),'#4e5563',.96,'metal');
          weaponVfxBlk(l,p.x,p.y-6,5,'#ffd54f',.72,'fire','add');
          weaponVfxRingBlocks(l,p.x,p.y,p.sub*.42,5,6,'#ffd180',.18,'fire',FX.t*4+(p.rot||0),.9,'add');
        }else{
          weaponVfxFlame(l,p.x,p.y,Math.max(6,p.r*1.3),col,.9,p.type==='clusterlet');
          if(p.type==='clusterlet') weaponVfxScatterBlocks(l,p.x,p.y,10,3,4,5,'#ff8a50','#ffd180',.16,p.x*.09+p.y*.11,'fire','add',6,.84);
        }
      }
    }
  }
  for(const s of bossShots)if(inViewport(s,30)){
    const mat=hex(s.color)===hex(WEAPON_COLOR.thunder)?'spark':'fire';
    const waiting=s.delay>0, pulse=waiting?1+.25*Math.sin(FX.t*24):1;
    if(s.trail&&!waiting){ const sp=Math.hypot(s.vx,s.vy)||1;
      for(let k=1;k<=3;k++) weaponVfxGlow(l,s.x-s.vx/sp*k*s.r*.9,s.y-s.vy/sp*k*s.r*.9,s.r*(2.2-k*.45),s.color,.34-k*.08); }
    weaponVfxGlow(l,s.x,s.y,s.r*2.8*pulse,s.color,waiting?.85:.7);
    weaponVfxBlk(l,s.x,s.y,Math.max(6,s.r*1.5*pulse),s.color,.9,mat,mat==='spark'||mat==='fire'?'add':'normal');
    weaponVfxBlk(l,s.x,s.y,Math.max(3,s.r*.6),'#ffffff',.9,'spark','add');
    weaponVfxPen(g,mat,mat==='spark'||mat==='fire'?'add':'normal');
    circle(g,s.x,s.y,s.r,s.color,.7,2);
  }
  drawWeaponAir();
}

/* ---------- 预警：怪潮阵型、自爆引信、俯冲、毒液 ---------- */
function drawTelegraphs(){
  const l=scene.layers.hazards,g=l.graphics;
  weaponVfxPen(g,'stone');
  for(const t of game.telegraphs){
    const p=clamp(1-t.dur/t.max,0,1), pulse=.5+.5*Math.sin(FX.t*14), c=t.color||'#ff6e6e';
    if(t.kind==='marker'){
      weaponVfxRing(g,l,t.x,t.y,t.r,c,.8,'fire',2.6,t.r<150?.04:0,true);
      weaponVfxRingBlocks(l,t.x,t.y,Math.max(6,t.r*(1-p*.85)),Math.max(6,Math.floor(t.r/18)),6,mixColor(c,'#ffffff',.25),.4,'fire',FX.t*7,.9,'add');
      weaponVfxGlow(l,t.x,t.y,t.r*1.05,c,.16+.18*pulse);
    }else if(t.kind==='wall'||t.kind==='lane'){
      const lateral=t.kind==='wall', ang=t.ang, hw=t.w/2, cx=t.x, cy=t.y;
      weaponVfxPen(g,lateral?'fire':'spark',lateral?'normal':'add');
      if(lateral){
        const dx=Math.cos(ang)*t.len/2, dy=Math.sin(ang)*t.len/2, nx=-Math.sin(ang)*18, ny=Math.cos(ang)*18;
        g.poly([cx-dx+nx,cy-dy+ny,cx+dx+nx,cy+dy+ny,cx+dx-nx,cy+dy-ny,cx-dx-nx,cy-dy-ny]).fill({color:c,alpha:.1+p*.2}).stroke({color:c,width:2,alpha:.8});
        const gx=cx+Math.cos(ang)*t.gapAt, gy=cy+Math.sin(ang)*t.gapAt, gw=t.gapW/2;
        weaponVfxLineBlocks(l,gx-Math.cos(ang)*gw,gy-Math.sin(ang)*gw,gx+Math.cos(ang)*gw,gy+Math.sin(ang)*gw,12,8,'#7dff9b',.82,'slime');
        for(let i=-2;i<=2;i++){
          const px=cx+Math.cos(ang)*i*(t.len/5), py=cy+Math.sin(ang)*i*(t.len/5), q=(FX.t*2+i*.2)%1, d=t.dir+Math.PI;
          weaponVfxLineBlocks(l,px+Math.cos(d)*q*140,py+Math.sin(d)*q*140,px+Math.cos(d)*(q*140+28),py+Math.sin(d)*(q*140+28),14,6,c,.42*(1-q),'fire','add');
        }
      }else{
        const x0=cx, y0=cy, L=t.len, nx=-Math.sin(ang)*hw, ny=Math.cos(ang)*hw, ex=Math.cos(ang)*L, ey=Math.sin(ang)*L;
        g.poly([x0+nx,y0+ny,x0+ex+nx,y0+ey+ny,x0+ex-nx,y0+ey-ny,x0-nx,y0-ny]).fill({color:c,alpha:.1+p*.2}).stroke({color:c,width:2,alpha:.8});
        for(let i=0;i<6;i++){
          const q=((FX.t*1.6+i/6)%1)*L;
          weaponVfxLineBlocks(l,x0+Math.cos(ang)*q,y0+Math.sin(ang)*q,x0+Math.cos(ang)*(q+34),y0+Math.sin(ang)*(q+34),12,6,'#ffd1b0',.58,'spark','add');
        }
      }
    }else if(t.kind==='ring'){
      const R=t.r, gA=t.gapA, gW=t.gapW;
      weaponVfxPen(g,'fire');
      arcStroke(g,t.x,t.y,R,gA+gW/2,gA+TAU-gW/2,c,5,.35+p*.5);
      weaponVfxArcBlocks(l,t.x,t.y,R*(1-p*.1),gA+gW/2,gA+TAU-gW/2,Math.max(10,Math.floor(R/18)),6,c,.28,'fire','add');
      if(gW>0){
        weaponVfxPen(g,'slime');
        arcStroke(g,t.x,t.y,R,gA-gW/2,gA+gW/2,'#7dff9b',6,.8);
        weaponVfxArcBlocks(l,t.x,t.y,R,gA-gW/2,gA+gW/2,6,8,'#7dff9b',.72,'slime');
        weaponVfxGlow(l,t.x+Math.cos(gA)*R,t.y+Math.sin(gA)*R,44,'#7dff9b',.44);
      }
      if(R<180){ weaponVfxPen(g,'fire'); circle(g,t.x,t.y,R*(1-p*.15),c,Math.min(.12,weaponVfxA(.05+p*.08,R,64,.18))); }
    }else if(t.kind==='collapse'){
      weaponVfxRing(g,l,t.x,t.y,t.r,c,.85,'fire',3,t.r<160?.05:0,true);
      for(let i=0;i<3;i++){
        const q=(FX.t*1.1+i/3)%1;
        weaponVfxRing(g,l,t.x,t.y,t.r*(1-q*.75),mixColor(c,'#ffffff',.18),.4*(1-q),'fire',1.8,0,true);
      }
      for(let i=0;i<12;i++){
        const a=i*TAU/12, r0=t.r*.58, r1=t.r*.9;
        weaponVfxLineBlocks(l,t.x+Math.cos(a)*r1,t.y+Math.sin(a)*r1,t.x+Math.cos(a)*r0,t.y+Math.sin(a)*r0,10,6,c,.42,'fire','add');
      }
    }
  }
  for(const e of enemies){
    if(e.king||!inViewport(e,200))continue;
    if(e.fuse>0){
      const R=72+e.r*.4, q=1-e.fuse/.8;
      weaponVfxRing(g,l,e.x,e.y,R,'#ff6e5a',.8,'fire',2.4,R<160?.04:0,true);
      weaponVfxRingBlocks(l,e.x,e.y,Math.max(6,R*q),Math.max(6,Math.floor(R/18)),6,'#ffd54f',.52,'fire',FX.t*8,1,'add');
    }
    if(e.diveWarn>0){ const a=e.diveAng, L=330, q=1-e.diveWarn/.6;
      weaponVfxPen(g,'fire','add');
      beamPoly(g,e.x,e.y,a,L,5+q*5,'#ff3b30',.12+q*.3);
      weaponVfxLineBlocks(l,e.x,e.y,e.x+Math.cos(a)*L,e.y+Math.sin(a)*L,14,6,'#ffd1b0',.5,'fire','add');
    }
    if(e.windT>0){
      const q=1-e.windT/.5, R=e.r+6+q*8;
      weaponVfxRing(g,l,e.x,e.y,R,'#9cff57',.5+q*.35,'slime',2,0,true);
      weaponVfxRingBlocks(l,e.x,e.y,R*.68,4,5,'#eaf9ff',.14+q*.1,'glass',-FX.t*3.4,.78);
      for(let i=0;i<2;i++){
        const a=FX.t*(2.2+i*.35)+i*Math.PI;
        weaponVfxLineBlocks(l,e.x+Math.cos(a)*R*.16,e.y+Math.sin(a)*R*.12,e.x+Math.cos(a+1.05)*R*.54,e.y+Math.sin(a+1.05)*R*.4,24,5,'#dff8ff',.14+q*.08,'glass','normal',4,a+i);
      }
    }
  }
}
function drawDashAndAura(){
  const l=scene.layers.effects,g=l.graphics;
  weaponVfxPen(g,'glass');
  const entry=PLAYER_VOX_ART.lastEntry, base=PLAYER_VOX_ART.lastScale;
  for(const d of dashTrails){
    const k=d.life/d.max;
    /* 越新的残影越贴近本体，先淡入再淡出，避免盖住正在冲刺的主角 */
    const fade=Math.min(1,(1-k)*4);
    if(entry&&fade>0){
      /* 真实剪影残影：沿冲刺方向拉长（运动模糊），越旧的残影越长 */
      const dm=d.dx===undefined?1:(Math.hypot(d.dx,d.dy)||1);
      const dx=d.dx===undefined?1:d.dx/dm, dy=d.dx===undefined?0:d.dy/dm;
      const st=base*(1+(1-k)*.55), sq=base*(1-(1-k)*.18);
      const ux=st*dx*dx+sq*dy*dy, uy=st*dy*dy+sq*dx*dx, feet=d.y+player.r+4;
      voxDrawStretch(l,entry,d.x,feet,ux,uy,'#8fd8ff',Math.min(.45,k*.8)*fade,false,'normal');
      voxDrawStretch(l,entry,d.x,feet,ux*1.14,uy*1.14,'#7ee0ff',Math.min(.24,k*.5)*fade,false,'normal');
    }else if(!entry) weaponVfxHeroGhost(l,d.x,d.y,player.r*1.05,'#a8ecff',.4*k,'glass');
    weaponVfxGlow(l,d.x,d.y,player.r*1.7,'#7ee0ff',.22*k);
  }
  for(const a of afterimages){
    const k=a.life/a.max, fade=Math.min(1,(1-k)*4);
    if(entry&&fade>0){
      const dm=a.dx===undefined?1:(Math.hypot(a.dx,a.dy)||1);
      const dx=a.dx===undefined?1:a.dx/dm, dy=a.dx===undefined?0:a.dy/dm;
      const st=base*(1+(1-k)*.5), sq=base*(1-(1-k)*.16);
      voxDrawStretch(l,entry,a.x,a.y+player.r+4,st*dx*dx+sq*dy*dy,st*dy*dy+sq*dx*dx,'#ffe066',Math.min(.45,k*.7)*fade,false,'normal');
    }else if(!entry) weaponVfxHeroGhost(l,a.x,a.y,player.r*.92,'#ffe066',.35*k,'spark');
    weaponVfxJagBolt(g,l,a.x-12,a.y-18,a.x+10,a.y+16,'#ffffff',.55*k,1.5,5,'spark');
  }
  const u=game.ultCast;
  if(u&&!u.fired){ const p=u.t/u.wind, R=200*(1-p*.5);
    const col=['#6eaaff','#ffe066','#ff9640','#ffffff'][ultStage()];
    weaponVfxGlow(l,player.x,player.y,R*1.18,col,.18+.32*p);
    weaponVfxRing(g,l,player.x,player.y,R,col,.6+.2*p,'spark',3,0,true);
    for(let i=0;i<5;i++){
      const a=FX.t*8+i*TAU/5, tx=player.x+Math.cos(a)*R, ty=player.y+Math.sin(a)*R;
      weaponVfxLightningColumn(g,l,tx,ty,120+30*p,4.5,col,.28+.22*p);
      weaponVfxLineBlocks(l,tx,ty,player.x+Math.cos(a+.45)*R*.62,player.y+Math.sin(a+.45)*R*.62,16,6,'#dff1ff',.36,'spark','add');
    }
  }
}

/* ---------- 身周范围：蚊香火环 / 雷能光环 ---------- */
function drawRanges(){
  const l=scene.layers.ranges, g=l.graphics;
  weaponVfxPen(g,'fire');
  const cur=equippedWeapon(), coil=cur&&cur.id==='coil'?cur:null;
  const swatter=cur&&cur.id==='swatter'?cur:null;
  if(swatter&&game.state!=='gameover'){
    const s=wStats('swatter',swatter.lv), tier=s.tier||skillTier(swatter.lv), r=Math.min(s.range*.34,86+swatter.lv*5+(tier>=5?28:0));
    const nodes=clamp(4+tier+(tier>=4?1:0),4,10), color=swatterColor(tier,0,FX.t*120), pulse=.58+.42*Math.sin(FX.t*(4+tier*.4)+swatter.lv*.22);
    weaponVfxGlow(l,player.x,player.y,r*1.08,color,.14+.08*pulse);
    weaponVfxRing(g,l,player.x,player.y,r,color,.4+.08*pulse,'spark',2+(tier>=4?1:0),0,true);
    weaponVfxRingBlocks(l,player.x,player.y,r*.94,nodes,Math.max(5,4+tier*.9),mixColor(color,'#ffffff',.32),.24+.08*pulse,'spark',FX.t*(2+tier*.35),.84,'add');
    for(let i=0;i<nodes;i++){
      const a=FX.t*(1.9+tier*.15)+i*TAU/nodes, rr=r*(.4+.08*Math.sin(FX.t*4+i));
      weaponVfxBlk(l,player.x+Math.cos(a)*rr,player.y+Math.sin(a)*rr*.82,Math.max(4,4+tier*.55),i%2?'#ffffff':color,.18+.08*pulse,'spark','add');
      if(tier>=3) weaponVfxLineBlocks(l,player.x,player.y,player.x+Math.cos(a)*rr,player.y+Math.sin(a)*rr*.82,16,Math.max(4,2+tier*.34),mixColor(color,'#ffffff',.2),.16,'spark','add',5,a+i);
    }
  }
  if(coil&&game.state!=='gameover'){
    const s=wStats('coil',coil.lv), r=s.radius, c=s.vortex?'#ff6a2a':'#ff9940', hot=weaponVfxPulse(coil.lv*.17,5), seed=coil.lv*.37+r*.01;
    weaponVfxGlow(l,player.x,player.y,r*.96,c,.2);
    weaponVfxRing(g,l,player.x,player.y,r,c,.62,'fire',2,0,true);
    weaponVfxRingBlocks(l,player.x,player.y,r*.96,weaponVfxZoneCount(r,8,14,34,s.vortex?1:0),Math.max(5,r*.055),mixColor('#ffcf6b',c,.35),(.18+.08*hot),'fire',FX.t*1.8,.88,'add');
    weaponVfxScatterBlocks(l,player.x,player.y,r*.82,weaponVfxZoneCount(r,6,12,48,s.vortex?3:0),4,6,'#ff8a3a','#ffd180',(.16+.08*hot),seed*3.1,'fire','add',r*.26,.82);
    if(s.spiral){
      const arms=s.vortex?3:2, steps=s.vortex?8:7;
      for(let arm=0;arm<arms;arm++){
        for(let i=0;i<=steps;i++){
          const f=i/steps, a=FX.t*(s.vortex?2.4:1.35)+arm*TAU/arms+f*(s.vortex?6.4:4.8), rr=r*(.14+.82*f);
          weaponVfxBlk(l,player.x+Math.cos(a)*rr,player.y+Math.sin(a)*rr,Math.max(5,(1-f)*9+r*.014),arm%2?'#ffd54f':c,.34,'fire','add');
          if(i%3===1) weaponVfxBlk(l,player.x+Math.cos(a)*rr+Math.sin(a)*4,player.y+Math.sin(a)*rr-Math.cos(a)*4,4,'#fff2b8',.22,'fire','add');
        }
      }
      if(s.vortex) for(let i=0;i<6;i++){
        const a=FX.t*3+i*TAU/8, rr=r*(.46+.46*((i*.37+FX.t)%1));
        weaponVfxBlk(l,player.x+Math.cos(a)*rr,player.y+Math.sin(a)*rr*.84,6,'#ffd180',.26,'fire','add');
      }
    }
    const pillars=weaponVfxZoneCount(r,3,6,72,s.vortex?1:0);
    for(let i=0;i<pillars;i++){
      const a=weaponVfxHash01(seed,i,1)*TAU+FX.t*(s.spiral?.18:0), rr=r*(.14+.55*weaponVfxHash01(seed,i,2));
      const cyc=weaponVfxLoop01(seed+i*.143,.62+(i%3)*.07,coil.lv*.03), grow=cyc<.68?weaponVfxEase(cyc/.68):Math.max(0,1-(cyc-.68)/.32)*.92;
      const px=player.x+Math.cos(a)*rr, py=player.y+Math.sin(a)*rr*.82;
      if(grow>.08) weaponVfxFireColumn(l,px,py,Math.max(6,r*.07*(.82+.26*weaponVfxHash01(seed,i,3)))*grow,3+(i%2),mixColor('#ff8a3a',c,weaponVfxHash01(seed,i,4)),(.46+.12*hot),seed+i,s.vortex);
    }
    const n=clamp(4+Math.floor(r/120)+(s.vortex?1:0),4,6);
    for(let i=0;i<n;i++){
      const a=FX.t*.8+i*TAU/n;
      weaponVfxFlame(l,player.x+Math.cos(a)*r,player.y+Math.sin(a)*r,7+coil.lv*.18,c,.48,s.vortex);
    }
  }
  if(game.state!=='gameover'){
    const c=['#6eaaff','#ffe066','#ff9640','#ffffff'][ultStage()];
    const r=player.r*(game.ult>=100?5+Math.sin(FX.t*8)*.8:3.5);
    weaponVfxGlow(l,player.x,player.y,r,c,game.ult>=100?.48:.28);
    weaponVfxRingBlocks(l,player.x,player.y,r*.92,game.ult>=100?6:4,Math.max(5,player.r*.24),c,game.ult>=100?.45:.26,'spark',FX.t*4,.85,'add');
  }
}
