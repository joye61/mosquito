'use strict';
/* 升级宝箱 / 强化方块：按奖励类型区分外观，便于同屏 5 选 1。 */

function pickupVoxHex(c){
  let s=String(c||'#ffffff').trim();
  if(s[0]!=='#') s='#'+s;
  if(s.length===4) s='#'+s[1]+s[1]+s[2]+s[2]+s[3]+s[3];
  return /^#[0-9a-fA-F]{6}$/.test(s)?s.toLowerCase():'#ffffff';
}
function pickupVoxMix(a,b,t){
  a=pickupVoxHex(a); b=pickupVoxHex(b);
  const ar=parseInt(a.slice(1,3),16), ag=parseInt(a.slice(3,5),16), ab=parseInt(a.slice(5,7),16);
  const br=parseInt(b.slice(1,3),16), bg=parseInt(b.slice(3,5),16), bb=parseInt(b.slice(5,7),16);
  const rr=Math.round(ar+(br-ar)*t).toString(16).padStart(2,'0');
  const rg=Math.round(ag+(bg-ag)*t).toString(16).padStart(2,'0');
  const rb=Math.round(ab+(bb-ab)*t).toString(16).padStart(2,'0');
  return '#'+rr+rg+rb;
}
function pickupVoxTint(c,f){ return f<=1?pickupVoxMix(iconInk,c,Math.max(0,f)):pickupVoxMix(c,'#ffffff',Math.min(1,f-1)); }
function pickupVoxIsStar(p){ return pickupVoxHex(p.color)==='#ff9de2'; }
function pickupVoxFade(p){ return p.life<2?(Math.floor(FX.t*9)%2?.35:1):1; }
function pickupVoxLabelColor(p){
  if(p.kind==='new') return '#ffd86d';
  if(p.kind==='upgrade') return pickupVoxIsStar(p)?'#ff9de2':'#9edfff';
  if(p.kind==='stat') return pickupVoxIsStar(p)?'#ff9de2':'#b6a3ff';
  return pickupVoxHex(p.color||'#7ec8ff');
}
function pickupVoxTagColor(p){
  if(p.kind==='new') return '#8be08b';
  if(p.kind==='upgrade') return pickupVoxIsStar(p)?'#ff9de2':'#bde9ff';
  if(p.kind==='stat') return pickupVoxIsStar(p)?'#ff9de2':'#8ec0ff';
  return pickupVoxHex(p.color||'#7ec8ff');
}
function pickupVoxHintText(p){
  let s=String(p.desc||'').split('｜')[0].split('；')[0];
  if(p.kind==='new') s=s.split('·')[0];
  if(s.length>24) s=s.slice(0,24)+'…';
  return s;
}
function pickupVoxFocus(){
  let best=null, bd=170;
  for(const p of pickups){
    const d=dist(player,p);
    if(d<bd){ bd=d; best=p; }
  }
  return best;
}

function pickupVoxWeaponChestBody(){
  return voxTex('pickup_new_body',()=>[
    B(-6,-4,0,12,8,4,'#b97639','wood'),
    B(-6,-4,4,12,8,1,'#df9d4f','wood'),
    B(-6,-4,0,12,1,5,'#f6d679','metal'),
    B(-6,3,0,12,1,5,'#8c602d','metal'),
    B(-6,-4,0,1,8,5,'#fff0a6','metal'),
    B(5,-4,0,1,8,5,'#91632f','metal'),
    B(-4,-2,1,8,4,1,'#ac6f38','wood'),
    B(-2,-4,1,4,1,2,'#fff7d1','glass',.92),
  ],0,8,6);
}
function pickupVoxWeaponChestLid(){
  return voxTex('pickup_new_lid',()=>[
    B(-6,-4,0,12,8,2,'#dd9e52','wood'),
    B(-6,-4,2,12,8,1,'#f1ba5d','wood'),
    B(-6,-4,0,12,1,3,'#ffe78f','metal'),
    B(-6,3,0,12,1,3,'#93672f','metal'),
    B(-6,-4,0,1,8,3,'#ffefaf','metal'),
    B(5,-4,0,1,8,3,'#90622e','metal'),
    B(-2,-4,1,4,1,1,'#fff7d5','glass',.94),
  ],0,8,6);
}
function pickupVoxUpgradeStand(color,star){
  const base=pickupVoxHex(color||'#9edfff');
  const hi=star?'#ffd2f2':'#dcedff', lo=star?'#9f5f93':'#6f83a7';
  return voxTex('pickup_upgrade_'+base+(star?'_star':''),()=>[
    B(-5,-4,0,10,8,2,lo,'metal'),
    B(-6,-1,1,1,2,4,hi,'metal'),
    B(5,-1,1,1,2,4,hi,'metal'),
    B(-4,-3,2,8,6,1,pickupVoxTint(base,.78),'glass',.88),
    B(-3,-2,3,6,4,3,pickupVoxTint(base,1.08),star?'glass':'metal',star?.94:.9),
    B(-1,-4,2,2,8,1,pickupVoxTint(base,1.25),'glass',.72),
    B(-2,-1,6,4,2,1,'#ffffff','glass',.88),
  ],0,8,6);
}
function pickupVoxRunePedestal(){
  return voxTex('pickup_stat_pedestal',()=>[
    B(-4,-4,0,8,8,1,'#4f5670','metal'),
    B(-3,-3,1,6,6,1,'#7983a4','metal'),
    B(-2,-2,2,4,4,1,'#ced6ee','metal'),
  ],0,8,6);
}
function pickupVoxRuneCube(color,star){
  const base=pickupVoxHex(color||'#8ec0ff');
  return voxTex('pickup_stat_cube_'+base+(star?'_star':''),()=>[
    B(-3,-3,0,6,6,6,pickupVoxTint(base,.84),'glass',.86),
    B(-2,-2,1,4,4,4,pickupVoxTint(base,1.05),star?'glass':'metal',star?.94:.88),
    B(-1,-1,2,2,2,2,'#ffffff','glass',.7),
  ],0,8,6);
}
function pickupVoxBuffCore(color,instant){
  const base=pickupVoxHex(color||'#7ec8ff');
  const key='pickup_buff_'+base+(instant?'_instant':'_timed');
  return voxTex(key,()=>{
    const boxes=[
      B(-3,-3,0,6,6,6,pickupVoxTint(base,.84),instant?'spark':'glass',instant?.94:.86),
      B(-2,-2,1,4,4,4,pickupVoxTint(base,1.08),instant?'glass':'spark',.92),
      B(-1,-1,2,2,2,2,'#ffffff','glass',.76),
    ];
    if(instant){
      boxes.push(
        B(-4,-1,2,1,2,2,pickupVoxTint(base,1.2),'spark',.9),
        B(3,-1,2,1,2,2,pickupVoxTint(base,1.2),'spark',.9),
        B(-1,-4,2,2,1,2,pickupVoxTint(base,1.2),'spark',.9),
        B(-1,3,2,2,1,2,pickupVoxTint(base,1.2),'spark',.9)
      );
    }
    return boxes;
  },0,8,6);
}

function pickupVoxClockRing(g,x,y,r,frac,color,alpha,ticks){
  penMat(g,'glass');
  circle(g,x,y,r,iconInk,.28*alpha,2);
  circle(g,x,y,r+4,pickupVoxTint(color,.96),.12*alpha,1);
  penMat(g,'spark');
  arcStroke(g,x,y,r,-Math.PI/2,-Math.PI/2+TAU*Math.max(0,Math.min(1,frac)),color,3,alpha);
  if(!(ticks>0)) return;
  for(let i=0;i<ticks;i++){
    const a=-Math.PI/2+i*TAU/ticks, tx=x+Math.cos(a)*(r+7), ty=y+Math.sin(a)*(r+7);
    penMat(g,'glass');
    g.rect(tx-1.4,ty-1.4,2.8,2.8).fill({color:i<Math.round(frac*ticks)?pickupVoxTint(color,1.12):iconInk,alpha:i<Math.round(frac*ticks)?.82*alpha:.28*alpha});
  }
}
function pickupVoxBurstMarks(g,x,y,r,color,alpha){
  penMat(g,'spark');
  for(let i=0;i<3;i++){
    const a=FX.t*2.5+i*TAU/3, rx=Math.cos(a)*r, ry=Math.sin(a)*r*.65;
    g.poly([x+rx,y+ry-3,x+rx+3,y+ry,x+rx,y+ry+3,x+rx-3,y+ry]).fill({color:pickupVoxTint(color,1.16),alpha:.7*alpha});
  }
}
function pickupVoxOrbitBlocks(l,x,y,r,color,alpha,count,spin,mat){
  for(let i=0;i<count;i++){
    const a=spin+i*TAU/count, ox=Math.cos(a)*r, oy=Math.sin(a)*r*.58;
    blk(l,x+ox,y+oy,6,pickupVoxTint(color,i%2?1.16:.92),alpha,mat||'glass',mat==='spark'?'add':undefined);
  }
}
function pickupVoxLightBeam(g,x,y,w,h,color,alpha){
  penMat(g,'glass','add');
  g.poly([x-w,y+h,x-w*.34,y-h,x+w*.34,y-h,x+w,y+h]).fill({color,alpha});
}
function pickupVoxText(l,p,x,y,fade,focus,sec,nameY){
  /* 文字固定画在最上层的 numbers 图层，即使宝箱本体被前景障碍物遮住一角，名称与倒计时也始终可读 */
  const tl=scene.layers.numbers;
  const nameColor=pickupVoxLabelColor(p), tagColor=pickupVoxTagColor(p), scale=focus?1.16:1;
  label(tl,p.tag,x,y-58,12,tagColor,fade,focus?1.05:1);
  label(tl,p.name,x,y+nameY,13,nameColor,fade,scale);
  label(tl,sec+'s',x,y-74,11,'#ffffff',fade,focus?1.05:1);
  if(pickupVoxIsStar(p)) label(tl,'★ 质变',x,y+nameY+14,11,'#ffb4eb',fade,focus?1.06:1);
  if(focus){
    const hint=pickupVoxHintText(p);
    if(hint) label(tl,hint,x,y+nameY+28+(pickupVoxIsStar(p)?10:0),10,'#fff6da',fade,.98);
  }
}

function drawPickups(){
  const l=scene.layers.pickups, g=l.graphics, focus=pickupVoxFocus();
  for(const p of pickups){
    if(!inViewport(p,150)) continue;
    const fade=pickupVoxFade(p), frac=Math.max(0,Math.min(1,p.life/Math.max(.001,p.max)));
    const bob=Math.sin(FX.t*4+p.x*.035+p.y*.021)*3.4;
    const star=pickupVoxIsStar(p), color=pickupVoxHex(p.color||'#7ec8ff');
    const focusOn=focus===p, nearBoost=focusOn?1.12:1, sec=Math.ceil(p.life);

    if(p.kind==='new'){
      const lidLift=12+Math.sin(FX.t*3.1+p.x*.02)*2.4+(focusOn?2:0);
      blockShadow(l,p.x,p.y+20,25,.24*fade);
      pickupVoxLightBeam(g,p.x,p.y-10,18,28,'#fff1b0',.22*fade);
      pickupVoxLightBeam(g,p.x,p.y-12,10,22,'#ffffff',.2*fade);
      pickupVoxOrbitBlocks(l,p.x,p.y-4,20,'#ffd86d',.82*fade,4,FX.t*1.6+p.x*.01,'spark');
      pickupVoxOrbitBlocks(l,p.x,p.y+8,13,'#fff1b0',.6*fade,3,-FX.t*1.2+p.x*.015,'metal');
      voxDraw(l,pickupVoxWeaponChestBody(),p.x,p.y+14,4.8,0xffffff,.99*fade);
      voxDraw(l,pickupVoxWeaponChestLid(),p.x,p.y+12-lidLift,4.8,0xffffff,.99*fade);
      blk(l,p.x,p.y+11-lidLift*.35,6,'#fff2b8',.78*fade,'spark','add');
      blk(l,p.x,p.y+18,5.5,'#ffde78',.66*fade,'metal');
      iconSprite(l,p.ico,p.x,p.y+7,18,.82*fade);
      iconSprite(l,p.ico,p.x,p.y-43+bob,34*nearBoost,.98*fade,Math.sin(FX.t*1.1+p.x*.01)*.08);
      pickupVoxClockRing(g,p.x,p.y+1,24,frac,'#ffd86d',.92*fade,0);
      pickupVoxText(l,p,p.x,p.y,fade,focusOn,sec,52);
      continue;
    }

    if(p.kind==='upgrade'){
      const labelColor=star?'#ff9de2':'#9edfff';
      blockShadow(l,p.x,p.y+18,22,.22*fade);
      pickupVoxLightBeam(g,p.x,p.y-8,14,24,labelColor,(star?.22:.14)*fade);
      pickupVoxOrbitBlocks(l,p.x,p.y+4,19,labelColor,.74*fade,star?5:4,FX.t*(star?1.9:1.35)+p.x*.01,star?'spark':'glass');
      voxDraw(l,pickupVoxUpgradeStand(labelColor,star),p.x,p.y+12,4.6,0xffffff,.99*fade);
      if(star) blk(l,p.x,p.y-18+bob,8,'#ffd2f2',.72*fade,'spark','add');
      iconSprite(l,p.ico,p.x,p.y-32+bob,34*nearBoost,.98*fade,Math.sin(FX.t*1.9+p.x*.01)*.12);
      pickupVoxClockRing(g,p.x,p.y,23,frac,labelColor,.92*fade,0);
      pickupVoxText(l,p,p.x,p.y,fade,focusOn,sec,48);
      continue;
    }

    if(p.kind==='stat'){
      const runeColor=star?'#ff9de2':'#8ec0ff';
      blockShadow(l,p.x,p.y+18,20,.2*fade);
      voxDraw(l,pickupVoxRunePedestal(),p.x,p.y+14,4.4,0xffffff,.98*fade);
      pickupVoxLightBeam(g,p.x,p.y-8,12,22,runeColor,(star?.2:.12)*fade);
      pickupVoxOrbitBlocks(l,p.x,p.y+4,18,runeColor,.68*fade,star?4:3,FX.t*(star?1.8:1.2)-p.x*.012,'glass');
      voxDraw(l,pickupVoxRuneCube(runeColor,star),p.x,p.y-3+bob,4.4,0xffffff,.97*fade);
      iconSprite(l,p.ico,p.x,p.y-6+bob*.7,26*nearBoost,.92*fade,Math.sin(FX.t*1.6+p.x*.01)*.06);
      pickupVoxClockRing(g,p.x,p.y+2,22,frac,runeColor,.9*fade,0);
      pickupVoxText(l,p,p.x,p.y,fade,focusOn,sec,50);
      continue;
    }

    const timed=!(TIMED_BUFFS[p.id]&&TIMED_BUFFS[p.id].dur<=0), ringColor=color;
    blockShadow(l,p.x,p.y+18,19,.18*fade);
    pickupVoxLightBeam(g,p.x,p.y-7,11,24,ringColor,.16*fade);
    voxDraw(l,pickupVoxBuffCore(ringColor,!timed),p.x,p.y-1+bob,4.2,0xffffff,.97*fade);
    pickupVoxOrbitBlocks(l,p.x,p.y+2,22,ringColor,.78*fade,timed?5:4,FX.t*(timed?1.5:-2.1)+p.x*.01,timed?'glass':'spark');
    pickupVoxOrbitBlocks(l,p.x,p.y-4,12,ringColor,.52*fade,3,-FX.t*(timed?1.1:1.8)+p.x*.014,timed?'glass':'spark');
    iconSprite(l,p.ico,p.x,p.y-34+bob,34*nearBoost,.98*fade,Math.sin(FX.t*2.1+p.x*.01)*.1);
    pickupVoxClockRing(g,p.x,p.y+2,20,frac,ringColor,.92*fade,timed?8:0);
    if(!timed) pickupVoxBurstMarks(g,p.x,p.y+2,26,ringColor,.9*fade);
    pickupVoxText(l,p,p.x,p.y,fade,focusOn,sec,49);
  }
}
