'use strict';

/* ultK：雷霆审判的「神威」进度 0~1（施放时渐入、结束后渐出，用来驱动变大 / 金光 / 光环）；k：本帧人物整体放大倍数（手臂长度与粗细按它缩放） */
const PLAYER_VOX_ART = { scale:2.28, levelDur:.7, levelT:0, deadT:0, lastEntry:null, lastScale:2.28, ultK:0, k:1 };
const PLAYER_ULT_GROW = .42;
const PLAYER_VOX_COLOR = {
  shirt:'#4f87e8', shirtDark:'#2e58af', shirtLight:'#7aa9ff', pants:'#294a92', belt:'#1d3f8f',
  skin:'#ffd8b7', skinShade:'#edc3a1', band:'#ff4a4a', bandDark:'#cb3232',
  bandage:'#f5ebcf', bruise:'#8f1f1f', shoe:'#f8fbff', shoeTrim:'#c8d8ff',
  eye:'#1b1230', star:'#ffe066', gold:'#ffd54f',
  hair:'#5a3d2b', hairDark:'#46301f', brow:'#3a2a52', blush:'#ffb3a7', mouth:'#8f4b3f',
  collar:'#f2f6ff', collarTrim:'#d8e4ff', sclera:'#ffffff',
};

/* 雷霆审判的金身配色：与原配色逐帧叠加渐变（同帧同姿态，只换颜色） */
const PLAYER_VOX_GOLD = Object.assign({},PLAYER_VOX_COLOR,{ shirt:'#f4b928', shirtDark:'#c98a12', shirtLight:'#fff0a0', pants:'#d99a1e', belt:'#b86d10', collar:'#fffbe0', collarTrim:'#ffeaa0', skin:'#ffe9b8', skinShade:'#f4d08e' });

function playerArtLevelUp(){ PLAYER_VOX_ART.levelT=PLAYER_VOX_ART.levelDur; }

function playerVoxDirPhi(){
  if(player.dir==='up') return -Math.PI/2;
  if(player.dir==='right') return player.face<0?Math.PI:0;
  return Math.PI/2;
}
function playerVoxDamageTier(dmg){ return dmg>.67?2:dmg>.34?1:0; }
function playerVoxWalkFrame(){ return ((Math.floor((((FX.walk%TAU)+TAU)%TAU)/(TAU/4)))%4+4)%4; }
function playerVoxAimPhi(phi){
  const t=nearestEnemy(300);
  if(t) return Math.atan2(t.y-player.y,t.x-player.x);
  if(player.dir==='up') return -Math.PI/3*1.05;
  if(player.dir==='down') return Math.PI/3*.9;
  return player.face<0?Math.PI-.08:.08;
}
function playerVoxSmooth01(t){ t=clamp(t,0,1); return t*t*(3-2*t); }
function playerVoxRenderDir(){
  /* 雷霆审判施放期间锁定正面对着屏幕：自动攻击也不转身 */
  if(game.ultCast) return { dir:'down', face:1, phi:Math.PI/2, aim:playerVoxAimPhi(Math.PI/2), attack:false };
  const atkActive=game.state!=='gameover'&&(player.atkT||99)<.5&&Number.isFinite(player.atkAng);
  if(atkActive){
    const a=player.atkAng||0, ax=Math.cos(a), ay=Math.sin(a);
    if(Math.abs(ax)>=Math.abs(ay)) return { dir:'right', face:ax>=0?1:-1, phi:ax>=0?0:Math.PI, aim:a, attack:true };
    return { dir:ay>=0?'down':'up', face:ax>=0?1:-1, phi:ay>=0?Math.PI/2:-Math.PI/2, aim:a, attack:true };
  }
  const phi=playerVoxDirPhi();
  return { dir:player.dir, face:player.face<0?-1:1, phi, aim:playerVoxAimPhi(phi), attack:false };
}
function playerVoxAttackState(wid,baseAim){
  const active=game.state!=='gameover'&&!!wid&&(player.atkT||99)<.5;
  const t=active?Math.max(0,player.atkT||0):99;
  const burst=t<.1?playerVoxSmooth01(t/.1):t<.34?1-playerVoxSmooth01((t-.1)/.24):0;
  return {
    wid,
    active,
    t,
    aim:active&&Number.isFinite(player.atkAng)?player.atkAng:baseAim,
    burst,
    wind:t<.06?1-playerVoxSmooth01(t/.06):0,
    flash:Math.max(0,1-t/.085),
    recover:clamp((t-.12)/.23,0,1),
    linger:active?clamp(1-t/.5,0,1):0,
  };
}
function playerVoxState(hk){
  if(game.state==='gameover') return {kind:'death',frame:Math.min(4,Math.floor(PLAYER_VOX_ART.deadT*7.2))};
  const u=game.ultCast;
  if(u){
    if(!u.fired) return {kind:'ult',frame:Math.min(2,Math.floor(clamp(u.t/Math.max(.01,u.wind),0,.999)*3))};
    return {kind:'ult',frame:3+Math.min(1,Math.floor(clamp((u.t-u.wind)/Math.max(.15,u.end-u.wind),0,.999)*2))};
  }
  if(hk>0) return {kind:'hurt',frame:Math.min(2,Math.floor((1-clamp(hk,0,1))*.999*3))};
  /* 审判结束后的收势：双臂缓缓放下，同时人物渐渐缩回原样 */
  if(PLAYER_VOX_ART.ultK>0) return {kind:'ult',frame:PLAYER_VOX_ART.ultK>.45?5:6};
  if(player.dashT>0) return {kind:'dash',frame:0};
  if(PLAYER_VOX_ART.levelT>0){
    const p=1-PLAYER_VOX_ART.levelT/PLAYER_VOX_ART.levelDur;
    return {kind:'levelup',frame:Math.min(3,Math.floor(clamp(p,0,.999)*4)),phase:p};
  }
  const blink=(FX.t%3.6)<0.13;
  return FX.moving?{kind:'walk',frame:playerVoxWalkFrame()}:{kind:'idle',frame:blink?2:Math.floor(FX.t*2.8)%2};
}
function playerVoxPose(kind,frame){
  const p={bodyY:0,bodyZ:0,headY:0,headZ:0,armLY:-.2,armRY:.2,armLL:0,armRL:0,legLY:.4,legRY:-.4,torsoH:6,torsoD:5,headH:9,headD:5,flat:0,lean:0};
  if(kind==='idle'){
    p.bodyZ=frame? .25:0; p.headZ=frame?.45:.15; p.armLY=frame?-.15:-.45; p.armRY=-p.armLY;
    p.legLY=frame?.25:.45; p.legRY=-p.legLY; p.headY=frame?.06:-.06;
    if(frame===2){ p.headY=-.18; p.headZ=.42; }
  }else if(kind==='walk'){
    const s=[-1.35,-.45,1.35,.45][frame];
    p.bodyZ=frame%2?.22:0; p.headY=s*.18; p.headZ=.22+Math.abs(s)*.08;
    p.armLY=s; p.armRY=-s; p.legLY=-s; p.legRY=s; p.lean=.5; p.bodyY=s*.08;
  }else if(kind==='dash'){
    /* 冲刺姿态：身体前倾、双臂后摆、双腿蹬直后伸（配合绘制时的屏幕轴向挤压拉伸） */
    p.lean=1.5; p.bodyZ=.22; p.headZ=.4; p.headY=-.1;
    p.armLY=-2.2; p.armRY=-2.2; p.armLL=-.3; p.armRL=-.3;
    p.legLY=1.7; p.legRY=1.15; p.flat=.08;
  }else if(kind==='hurt'){
    const a=[
      {bodyY:-1.2,headY:-1.7,bodyZ:-.25,headZ:.5,armLY:-1.1,armRY:1.5,armLL:.5,armRL:1.3,legLY:.8,legRY:-1.1},
      {bodyY:-.8,headY:-1.1,bodyZ:-.1,headZ:.35,armLY:-.6,armRY:1.1,armLL:.2,armRL:.7,legLY:.5,legRY:-.7},
      {bodyY:-.35,headY:-.4,bodyZ:0,headZ:.1,armLY:-.25,armRY:.55,armLL:0,armRL:.25,legLY:.2,legRY:-.3},
    ][frame];
    Object.assign(p,a);
  }else if(kind==='levelup'){
    const a=[
      {bodyZ:.15,headZ:.3,armLY:-.5,armRY:.5,armLL:1.1,armRL:1.3},
      {bodyZ:.3,headZ:.55,armLY:-.2,armRY:.2,armLL:2.2,armRL:2.5},
      {bodyZ:.35,headZ:.8,armLY:0,armRY:0,armLL:3.1,armRL:3.4},
      {bodyZ:.1,headZ:.45,armLY:-.1,armRY:.1,armLL:2.4,armRL:2.7},
    ][frame];
    Object.assign(p,a); p.legLY=.1; p.legRY=-.1;
  }else if(kind==='ult'){
    /* 0~2 蓄力：双臂逐渐高举过头、挺胸后仰；3~4 落雷：双臂举到最高、站姿稳住；5~6 收势：双臂放下 */
    const a=[
      {bodyY:-.2,headY:-.1,headZ:.2,armLY:-.2,armRY:.2,armLL:1.6,armRL:1.8,legLY:.4,legRY:-.5},
      {bodyY:-.45,headY:-.3,bodyZ:.15,headZ:.35,armLY:-.1,armRY:.1,armLL:2.7,armRL:2.9,legLY:.6,legRY:-.7},
      {bodyY:-.6,headY:-.5,bodyZ:.25,headZ:.5,armLY:0,armRY:0,armLL:3.6,armRL:3.7,legLY:.8,legRY:-.9},
      {bodyY:-.3,headY:-.3,bodyZ:.35,headZ:.65,armLY:0,armRY:0,armLL:3.9,armRL:3.9,legLY:.9,legRY:-.9},
      {bodyY:-.2,headY:-.2,bodyZ:.3,headZ:.55,armLY:0,armRY:0,armLL:3.5,armRL:3.6,legLY:.8,legRY:-.8},
      {bodyY:-.05,headY:0,bodyZ:.15,headZ:.35,armLY:-.1,armRY:.1,armLL:2,armRL:2.1,legLY:.3,legRY:-.3},
      {bodyY:0,headY:.05,bodyZ:.05,headZ:.2,armLY:-.2,armRY:.2,armLL:.9,armRL:1,legLY:.1,legRY:-.1},
    ][frame];
    Object.assign(p,a);
  }else if(kind==='death'){
    const c=frame/4;
    p.bodyY=-1.2-c*6.4; p.headY=-2.2-c*8.6; p.bodyZ=-1-c*3.6; p.headZ=-1.2-c*6.4;
    p.armLY=-1.5-c*4; p.armRY=1.5+c*4.2; p.armLL=-.9; p.armRL=-.5;
    p.legLY=1.1+c*1.1; p.legRY=-.7-c*.5;
    p.torsoH=Math.max(1.4,6-c*5); p.torsoD=5+c*6.2; p.headH=Math.max(1.5,9-c*7.5); p.headD=5+c*9.4; p.flat=c;
  }
  return p;
}
function playerVoxAddLeg(boxes,side,ySwing,flat,lift=0,pal=PLAYER_VOX_COLOR){
  const x=side<0?-3:1, y=-1+ySwing, legH=Math.max(2.4,4-flat*1.4)-lift*.5, shoeZ=Math.max(0,.2+flat*.1)+Math.max(0,lift);
  boxes.push(B(x,y,2+flat*.45,2,2,legH,pal.pants,'wool'));
  boxes.push(B(x,y+.25,shoeZ,2,3-flat*.35,2,pal.shoe,'bone'));
  if(lift>0) boxes.push(B(x,y+.25,shoeZ-1,2,1.4,.8,pal.shoeTrim,'wool'));
}
/* 模型局部 +y 永远指向角色朝向（贴图按朝向烘焙），因此前倾/后仰统一沿 y 轴平移即可 */
function playerVoxBoxes(kind,frame,dmgTier,gold){
  const c=gold?PLAYER_VOX_GOLD:PLAYER_VOX_COLOR, skin=dmgTier?mixColor(c.skin,c.skinShade,.35+.18*dmgTier):c.skin, pose=playerVoxPose(kind,frame), boxes=[];
  const ly=pose.lean, bodyY=pose.bodyY+ly*.55, headY=pose.headY+ly, blink=kind==='idle'&&frame===2, openMouth=kind==='hurt'||kind==='ult';
  playerVoxAddLeg(boxes,-1,pose.legLY-ly*.55,pose.flat,Math.max(0,pose.legLY)*.3,c);
  playerVoxAddLeg(boxes,1,pose.legRY-ly*.55,pose.flat,Math.max(0,pose.legRY)*.3,c);
  boxes.push(B(-3,-2+bodyY,7+pose.bodyZ,6,pose.torsoD,1,shadeColor(c.shirt,.92),'wool'));
  boxes.push(B(-3,-2+bodyY,8+pose.bodyZ,6,pose.torsoD,pose.torsoH,c.shirt,'wool'));
  boxes.push(B(-3,-2+bodyY,5.5+pose.bodyZ,6,pose.torsoD,1.5,c.belt,'wool'));
  boxes.push(B(-2.5,-1.5+bodyY,13+pose.bodyZ,5,2,1,c.shirtLight,'wool'));
  /* 睡衣门襟：胸口上方的白领边 + 门襟竖条与金扣子（大头比例下领口画在胸前才可见） */
  boxes.push(B(-2.7,2.7+bodyY,12.3+pose.bodyZ,5.4,1,1.5,c.collar,'wool'));
  boxes.push(B(-.6,2.75+bodyY,10.2+pose.bodyZ,1.2,1,2.2,c.collarTrim,'wool'));
  boxes.push(B(0,2.8+bodyY,11+pose.bodyZ,1,1,1,c.gold,'metal'));
  boxes.push(B(-1,-1+bodyY,14+pose.bodyZ,2,2,1,skin,'bone'));
  /* 头：方块脸（前脸又高又宽，头顶整片盖发，俯视角下脸才不会被头顶吃掉） + 后脑头发 + 刘海 + 头带 */
  const hz=pose.headZ, hh=pose.headH, hd=pose.headD, top=14+hz+hh;
  const ult=kind==='ult', hairC=ult?'#ffd23f':c.hair, hairD=ult?'#e8a317':c.hairDark;
  boxes.push(B(-4,-3+headY,14+hz,8,hd,hh,skin,'bone'));
  boxes.push(B(-4.3,-3.3+headY,top-.4,8.6,hd+.6,1.3,hairC,'wool'));
  if(!ult) boxes.push(B(-1.2,-2.6+headY,top+.9,2.4,1.8,.7,hairD,'wool'));
  boxes.push(B(-4.3,-2.4+headY,15.6+hz,8.6,1.8,hh-2.2,hairC,'wool'));
  boxes.push(B(-4.4,-2.6+headY,top-3.2,.9,3.4,2.6,hairD,'wool'), B(3.5,-2.6+headY,top-3.2,.9,3.4,2.6,hairD,'wool'));
  boxes.push(B(-4,2+headY,top-1.8,8,1.1,1.8,hairC,'wool'));
  /* 审判形态：头发向上束成一根冲天发髻（红绳扎根），鬓角发丝倒竖 */
  if(ult){
    boxes.push(B(-2.2,-3+headY,top+.9,4.4,3.2,1.6,hairC,'wool'));
    boxes.push(B(-1.5,-2.5+headY,top+2.5,3,2.2,2.2,hairC,'wool'));
    boxes.push(B(-1.8,-2.7+headY,top+2.1,3.6,2.6,.9,c.band,'wool'));
    boxes.push(B(-1,-2.2+headY,top+4.7,2,1.6,2.4,hairD,'wool'));
    boxes.push(B(-.5,-1.9+headY,top+7,1,1,1.8,'#fff2a8','spark'));
    boxes.push(B(-4.1,-2.6+headY,top+.8,1.7,2.4,2.4,hairD,'wool'), B(2.4,-2.6+headY,top+.8,1.7,2.4,2.4,hairD,'wool'));
  }
  /* 头带 + 飘带 */
  const bz=top-3.4;
  boxes.push(B(-4.2,2+headY,bz,8.4,1.2,1.5,c.band,'wool'));
  boxes.push(B(-4.2,-3.2+headY,bz,8.4,1,1.8,c.bandDark,'wool'));
  boxes.push(B(-4.45,-3+headY,bz,.7,6,1.8,c.band,'wool'), B(3.75,-3+headY,bz,.7,6,1.8,c.band,'wool'));
  boxes.push(B(3.6,-3.4+headY,bz-.2,2,1.6,1.8,c.band,'wool'));
  if(ult){
    /* 飘带被气浪掀起，向外横飞 */
    boxes.push(B(5.4,-3.4+headY,bz+.4,3.4,1.6,1.2,c.band,'wool'));
    boxes.push(B(8.6,-3.4+headY,bz+1.4,3.2,1,1.1,shadeColor(c.band,.9),'wool'));
  }else{
    boxes.push(B(5.4,-3.4+headY,bz-3,1.2,1.6,3.6,c.band,'wool'));
    boxes.push(B(6.2,-3.4+headY,bz-5.4,1.2,1,3.6,shadeColor(c.band,.9),'wool'));
  }
  /* 眼睛：大眼白 + 瞳孔 + 高光 + 战斗眉；眨眼帧闭眼。脸部从上到下：头带 → 刘海 → 眉毛 → 大眼 → 腮红 / 嘴，靠前凸出保证清晰可读 */
  if(pose.flat<.55){
    const ez=15.2+hz, fy=2.4+headY;
    if(blink){
      boxes.push(B(-2.9,fy+.5,ez+1.1,2.2,1,.8,shadeColor(skin,.8),'bone'));
      boxes.push(B(.7,fy+.5,ez+1.1,2.2,1,.8,shadeColor(skin,.8),'bone'));
    }else if(ult){
      /* 怒目：眼眶压扁、金橙瞳孔迸出，粗眉从外上方斜压向鼻梁 */
      boxes.push(B(-3,fy+.15,ez+.3,2.3,1.2,1.7,'#fff6d8','bone'));
      boxes.push(B(.7,fy+.15,ez+.3,2.3,1.2,1.7,'#fff6d8','bone'));
      boxes.push(B(-2.1,fy+.65,ez+.4,1.5,1,1.5,'#ff8a1f','fire'));
      boxes.push(B(.6,fy+.65,ez+.4,1.5,1,1.5,'#ff8a1f','fire'));
      boxes.push(B(-1.75,fy+.95,ez+.75,.8,.7,.8,'#2a1408','stone'));
      boxes.push(B(.95,fy+.95,ez+.75,.8,.7,.8,'#2a1408','stone'));
      boxes.push(B(-3.8,fy+.45,ez+3.4,2,1.1,.9,c.brow,'wool'));
      boxes.push(B(-1.9,fy+.55,ez+2.4,2,1.1,.9,c.brow,'wool'));
      boxes.push(B(1.8,fy+.45,ez+3.4,2,1.1,.9,c.brow,'wool'));
      boxes.push(B(-.1,fy+.55,ez+2.4,2,1.1,.9,c.brow,'wool'));
      boxes.push(B(-3,fy+.5,ez+2.2,2.3,.9,.8,shadeColor(skin,.85),'bone'));
      boxes.push(B(.7,fy+.5,ez+2.2,2.3,.9,.8,shadeColor(skin,.85),'bone'));
    }else{
      boxes.push(B(-3,fy+.15,ez,2.3,1.2,2.5,c.sclera,'bone'));
      boxes.push(B(.7,fy+.15,ez,2.3,1.2,2.5,c.sclera,'bone'));
      boxes.push(B(-2.1,fy+.65,ez+.45,1.5,1,1.6,c.eye,'stone'));
      boxes.push(B(.6,fy+.65,ez+.45,1.5,1,1.6,c.eye,'stone'));
      boxes.push(B(-2.25,fy+.95,ez+1.3,.9,.7,.9,'#ffffff','glass',.9));
      boxes.push(B(.45,fy+.95,ez+1.3,.9,.7,.9,'#ffffff','glass',.9));
      /* 战斗眉：内端低、外端高，眼神坚毅 */
      boxes.push(B(-3.6,fy+.45,ez+2.9,1.8,.9,.7,c.brow,'wool'));
      boxes.push(B(-1.9,fy+.55,ez+2.5,1.6,.9,.7,c.brow,'wool'));
      boxes.push(B(1.8,fy+.45,ez+2.9,1.8,.9,.7,c.brow,'wool'));
      boxes.push(B(.3,fy+.55,ez+2.5,1.6,.9,.7,c.brow,'wool'));
    }
    /* 腮红 + 嘴（嘴贴在脸颊下方，受击 / 施法时张大） */
    boxes.push(B(-3.7,fy,ez-.2,1.1,1.2,1,c.blush,'wool',.9));
    boxes.push(B(2.6,fy,ez-.2,1.1,1.2,1,c.blush,'wool',.9));
    if(openMouth) boxes.push(B(-1.7,fy+.6,14.3+hz,3.4,1,1.4,shadeColor(c.mouth,1.15),'bone'));
    else boxes.push(B(-1.05,fy+.65,14.6+hz,2.1,.9,.7,c.mouth,'stone'));
  }else boxes.push(B(-1,2.5+pose.headY,16.7+hz,2,1,1,shadeColor(skin,.86),'bone'));
  if(dmgTier>=1){
    boxes.push(B(1,3+bodyY,10+pose.bodyZ,2,1,2,c.bandage,'wool'));
    boxes.push(B(-3,1+pose.legLY,3.3+pose.flat*.45,2,1,2,c.bandage,'wool'));
    boxes.push(B(-2,3+bodyY,11+pose.bodyZ,1,1,1,c.bruise,'slime'));
  }
  if(dmgTier>=2){
    boxes.push(B(2.2,3.1+headY,16.4+pose.headZ,1,1,1,c.bruise,'slime'));
    boxes.push(B(-5,1.5+bodyY,9+pose.bodyZ,1,1,2,'#d14343','slime'));
    boxes.push(B(2,-.5+bodyY,9+pose.bodyZ,2,1,2,c.bandage,'wool'));
  }
  return boxes;
}
function playerVoxEntry(kind,frame,dmgTier,phi,gold){
  const key='playerVox#'+kind+frame+'#d'+dmgTier+(gold?'#g':'');
  return voxTex(key,()=>playerVoxBoxes(kind,frame,dmgTier,gold),voxYaw(phi,4),4);
}
/* ---------- 手持武器：每把武器是一个“握持点在原点、长轴朝 +y”的侧面体素模型，
   绘制时绕握持点在屏幕平面内旋转到瞄准方向，所以任意角度都能挥舞 / 指向 ---------- */
function playerHeldBoxes(wid,frame,tier){
  const wc=(typeof WEAPON_COLOR!=='undefined'&&WEAPON_COLOR[wid])||'#7ec8ff', f=frame%3;
  switch(wid){
    case 'block':{
      const core=['#ffcf6e','#ffdc92','#ffc45e'][f];
      return [
        B(-3,-3,0,6,6,6,core,'metal'),
        B(-1.6,-1.6,6,3.2,3.2,1,'#fff4c8','spark'),
        B(3,-2,1.4,.8,4,3.4,mixColor(core,'#ffffff',.5),'glass',.55),
        B(-2,-3.8,2,4,.8,2,mixColor(core,'#ffffff',.35),'metal'),
      ];
    }
    case 'swatter':{
      const grid=swatterColor(tier,0,f*30), frame1='#d8deeb';
      return [
        B(-1.1,-4,-1.1,2.2,10,2.2,'#3d4470','stone'),
        B(-1.4,-5,-1.4,2.8,1.2,2.8,'#aab4d0','metal'),
        B(-1,6,-.8,2,2,1.6,'#d7e1f4','metal'),
        B(-.9,8,4.4,1.8,12,1.3,frame1,'metal'), B(-.9,8,-5.7,1.8,12,1.3,frame1,'metal'),
        B(-.9,8,-5.7,1.8,1.3,11.4,frame1,'metal'), B(-.9,18.7,-5.7,1.8,1.3,11.4,frame1,'metal'),
        B(-.5,9.3,-2.5,1,9.4,.9,grid,'spark'), B(-.5,9.3,1.5,1,9.4,.9,grid,'spark'),
        B(-.5,11.3,-4.4,1,.9,8.8,grid,'spark'), B(-.5,14,-4.4,1,.9,8.8,grid,'spark'), B(-.5,16.7,-4.4,1,.9,8.8,grid,'spark'),
      ];
    }
    case 'coil':{
      const brown='#8a5a3a', ember=f===1?'#fff0a8':'#ff9e4a';
      return [
        B(-1,-6,4.4,2,12,1.6,brown,'wood'), B(-1,-6,-6,2,12,1.6,brown,'wood'),
        B(-1,-6,-4.4,2,1.6,8.8,brown,'wood'), B(-1,4.4,-4.4,2,1.6,8.8,brown,'wood'),
        B(-1,-3,1.6,2,6,1.3,'#9c6944','wood'), B(-1,-3,-2.9,2,6,1.3,'#9c6944','wood'),
        B(-1,-3,-1.6,2,1.3,3.2,'#9c6944','wood'), B(-1,1.7,-1.6,2,1.3,3.2,'#9c6944','wood'),
        B(-1,-4.5,-.7,2,1.5,1.4,brown,'wood'), B(-1,3,2.9,2,1.4,1.5,brown,'wood'),
        B(-1.2,-1,-1,2.4,2,2,ember,'fire',.95),
        B(-1.4,4.4,4.4,2.8,2,2,ember,'fire',.9), B(-1.6,4.9,5,1.6,1.4,1.4,'#fff7c8','fire'),
      ];
    }
    case 'frost':{
      const big=tier>=4, dragon=tier>=6, night=tier>=8;
      return [
        B(-2.4,-4.6,-2.4,4.8,2,4.8,'#8fa7c4','metal'),
        B(-1.8,-3.2,-1.8,3.6,15,3.6,'#9fe4ff','glass',.94), B(-.9,-2,-.9,1.8,11,1.8,'#e9fbff','glass'),
        B(-1.1,11.6,-1.1,2.2,3.4,2.2,'#ffffff','glass'),
        B(-4.2,.4,-3.8,2.2,8.6,2,'#7fd0f5','glass',.92), B(2,.8,-3.8,2.2,9.2,2,'#7fd0f5','glass',.92), B(-3.8,2.2,1.8,2.2,7.2,2.2,'#b8f0ff','glass',.9),
        ...(big?[B(1.8,3.8,1.8,2.2,7.2,2.2,'#b8f0ff','glass',.9), B(-1.4,13.4,-1.4,2.8,2.8,2.8,'#ffffff','spark')]:[]),
        ...(dragon?[B(-7.8,6.2,.6,5.4,2,.9,'#d8f7ff','glass',.62), B(2.4,6.2,.6,5.4,2,.9,'#d8f7ff','glass',.62), B(-1.2,7.8,2.4,2.4,3.2,1.2,'#c5f1ff','glass',.74)]:[]),
        ...(night?[B(-4.8,12.6,-.6,9.6,1.2,1.2,'#8ee7ff','spark',.9), B(-4.2,12,-1.2,8.4,1.8,.8,'#d7fff8','spark',.72)]:[]),
        B(f===1?1:-1.6,f===2?6:3,-4.8,1,1,1,'#ffffff','spark'),
      ];
    }
    case 'spray':
      return [
        B(-2.6,-5.2,-2.6,5.2,9.4,5.2,'#79c04a','metal'),
        B(-2.8,-2.4,-2.8,5.6,2.6,5.6,'#f4f8ee','bone'),
        B(-2,4.2,-2,4,2.2,4,'#c9d2dc','metal'),
        B(-1,6.4,-.2,2,3.4,1.6,'#aab6c4','metal'),
        B(-1,1.2,2.6,2,2,1.5,'#ff5252','metal'),
        B(-2.8,-5.4,-2.8,5.6,1.2,5.6,'#5c9a34','metal'),
      ];
    case 'dragon':{
      const lift=[0,1.3,-.5][f];
      return [
        B(-.9,-9,-.9,1.8,5,1.8,'#2fa4d9','metal'), B(-1,-5,-1,2,4,2,'#35aee3','metal'),
        B(-1.5,-1,-1.5,3,3.4,3,'#4fc3f7','metal'),
        B(-1.8,2.2,-1.8,3.6,3,3.6,'#81d4fa','bone'),
        B(-2.4,3.2,-.2,.9,1.6,1.8,'#9cff6a','glass'), B(1.5,3.2,-.2,.9,1.6,1.8,'#9cff6a','glass'),
        B(-10,-1.4,1.4+lift,9,3.2,.8,'#d8f6ff','glass',.62), B(1,-1.4,1.4+lift,9,3.2,.8,'#d8f6ff','glass',.62),
        B(-8.6,-4.8,1.2+lift*.6,7.6,2.8,.8,'#c2efff','glass',.55), B(1,-4.8,1.2+lift*.6,7.6,2.8,.8,'#c2efff','glass',.55),
        ...(tier>=6?[B(-2.6,-11.6,-1.8,5.2,2.4,1.1,'#c7f6ff','glass',.76), B(-.7,-13.2,-.7,1.4,2.2,1.4,'#ffffff','spark',.82)]:[]),
        ...(tier>=7?[B(-13.2,-2.1,2.2+lift,12.2,1.4,.8,'#effcff','glass',.52), B(1,-2.1,2.2+lift,12.2,1.4,.8,'#effcff','glass',.52)]:[]),
        ...(tier>=8?[B(-5.8,7.6,3.4,11.6,1.1,1.1,'#9fe6ff','glass',.54), B(-1.3,8.8,4.8,2.6,2.6,.9,'#9cff6a','glass',.76)]:[]),
        ...(tier>=9?[B(-7.6,10.5,6.1,15.2,.8,.8,'#dff8ff','spark',.74), B(-7.6,10.5,6.1,.8,15.2,.8,'#dff8ff','spark',.74)]:[]),
      ];
    }
    case 'thunder':
      return [
        B(-.5,-1.5,-3.2,1,15,6.4,'#ffe07a','wool'),
        B(-.7,-1.5,2.6,1.4,15,.8,'#d94a3a','wool'), B(-.7,-1.5,-3.4,1.4,15,.8,'#d94a3a','wool'),
        B(-.8,3,-1.6,.6,1.6,3.2,'#d94a3a','wool'), B(-.8,6,-1.2,.6,1.6,2.4,'#d94a3a','wool'), B(-.8,9,-1.6,.6,1.6,3.2,'#d94a3a','wool'),
        B(-1,13.4,-1,2,2.2,2,f===1?'#ffffff':'#fff0a0','spark'),
        ...(tier>=6?[B(-4.6,5.6,-4.6,9.2,.8,.8,'#fff3b0','spark',.72), B(-4.6,5.6,3.8,9.2,.8,.8,'#fff3b0','spark',.72)]:[]),
        ...(tier>=7?[B(-3.4,14.1,-1.2,6.8,2.8,2.4,'#fff7d4','spark',.78), B(-.5,16.6,-.6,1,2,1.2,'#ffffff','spark',.86)]:[]),
        ...(tier>=8?[B(-2.6,11.2,-5.2,5.2,.8,10.4,'#9d7b34','wood',.94), B(-2.6,11.2,-5.2,5.2,10.4,.8,'#9d7b34','wood',.94)]:[]),
        ...(tier>=9?[B(-6.2,19,-6.2,12.4,.8,.8,'#bfe3ff','spark',.8), B(-6.2,19,5.4,12.4,.8,.8,'#bfe3ff','spark',.8), B(-6.2,19,-6.2,.8,.8,12.4,'#bfe3ff','spark',.8), B(5.4,19,-6.2,.8,.8,12.4,'#bfe3ff','spark',.8)]:[]),
      ];
    case 'flame':{
      const hot=f===2;
      return [
        B(-1.7,-4,-1.5,3.4,12,3,'#677283','metal'),
        B(-1.2,-1,-5.8,2.4,2.6,4.4,'#3a4150','stone'),
        B(-1.2,8,-1,2.4,5,2,'#a7b2c4','metal'),
        B(-2,12,-2,4,1.8,4,'#454d59','metal'),
        B(-2.6,-5,1.5,5.2,8,3.6,'#d8573f','metal'), B(-2.8,-1.5,1.3,5.6,1.2,4,'#ffd54f','metal'),
        B(-1.1,13.8,-1.1,2.2,2.6,2.2,hot?'#fff0b2':'#ff9a56','fire',.9),
        B(-.5,16,-.5,1,1.8,1,'#ffffff','fire'),
        ...(tier>=6?[B(-5,-2.8,.9,2.2,6.8,2,'#ff8a50','metal'), B(2.8,-2.8,.9,2.2,6.8,2,'#ff8a50','metal'), B(-5.4,3.1,1.1,3,1.1,2.4,'#ffd180','metal'), B(2.4,3.1,1.1,3,1.1,2.4,'#ffd180','metal')]:[]),
        ...(tier>=7?[B(-3.4,14.6,-2.4,6.8,2.2,1.3,'#ff9a56','fire',.72), B(-3.4,15.2,1.8,6.8,2.2,1.3,'#ff9a56','fire',.72)]:[]),
        ...(tier>=8?[B(-6.2,6.4,-4.4,1.2,1.2,8.8,'#ffb74d','metal'), B(5,6.4,-4.4,1.2,1.2,8.8,'#ffb74d','metal'), B(-6.6,6.8,4.4,2,2,2,'#fff2b8','fire',.84), B(4.6,6.8,4.4,2,2,2,'#fff2b8','fire',.84)]:[]),
        ...(tier>=9?[B(-2.2,15.6,-2.2,4.4,3.6,4.4,'#62b8ff','fire',.78), B(-7.2,12.8,-7.2,14.4,.8,.8,'#a6deff','spark',.74), B(-7.2,12.8,6.4,14.4,.8,.8,'#a6deff','spark',.74)]:[]),
      ];
    }
    case 'bat':{
      const lift=[0,1.6,-.6][f];
      return [
        B(-1.7,-1.7,-2,3.4,3.4,3.8,'#4a2f6a','stone'),
        B(-1.5,1.2,.4,3,2.6,2.6,'#5b3a82','stone'),
        B(-1.5,1.6,3,1,1,1.6,'#4a2f6a','stone'), B(.5,1.6,3,1,1,1.6,'#4a2f6a','stone'),
        B(-1.2,3.6,1,.9,.6,.9,'#ff5a7a','spark'), B(.3,3.6,1,.9,.6,.9,'#ff5a7a','spark'),
        B(-9.5,-2.2,-.6+lift,7.8,4.2,1.2,'#6a3f9a','stone'), B(1.7,-2.2,-.6+lift,7.8,4.2,1.2,'#6a3f9a','stone'),
        B(-11.6,-1.4,-.6+lift*1.3,2.4,2.6,1.2,'#8a5ac0','stone'), B(9.2,-1.4,-.6+lift*1.3,2.4,2.6,1.2,'#8a5ac0','stone'),
        ...(tier>=6?[B(-6.2,5.4,-6.2,12.4,.8,.8,'#f3d3ff','spark',.66), B(-6.2,5.4,5.4,12.4,.8,.8,'#f3d3ff','spark',.66)]:[]),
        ...(tier>=7?[B(-1.8,6.6,-1.8,3.6,1.6,3.6,'#ff86a0','spark',.78), B(-13.4,-2.8,1.1+lift,11.6,1.2,.8,'#8d63c0','stone',.56), B(1.8,-2.8,1.1+lift,11.6,1.2,.8,'#8d63c0','stone',.56)]:[]),
        ...(tier>=8?[B(-7.8,8.8,-7.8,15.6,.8,.8,'#2b1737','stone',.72), B(-7.8,8.8,7,15.6,.8,.8,'#2b1737','stone',.72), B(-7.8,8.8,-7.8,.8,.8,15.6,'#2b1737','stone',.72), B(7,8.8,-7.8,.8,.8,15.6,'#2b1737','stone',.72)]:[]),
        ...(tier>=9?[B(-2.4,5.8,4.9,4.8,1.4,1.2,'#ff9ab5','spark',.84), B(-15.2,-3.3,.9+lift,13.2,1.2,.8,'#2b1737','stone',.64), B(2,-3.3,.9+lift,13.2,1.2,.8,'#2b1737','stone',.64), B(-.8,7.4,6.1,1.6,1.6,1.6,'#fff3b0','spark',.86)]:[]),
      ];
    }
    case 'web':
      return [
        B(-3,-3,-3,6,6,6,'#f3f7ff','wool',.97),
        B(-5.2,-1,-1,2.2,2,2,'#ffffff','wool'), B(3,-1,-1,2.2,2,2,'#ffffff','wool'),
        B(-1,-5.2,-1,2,2.2,2,'#ffffff','wool'), B(-1,3,-1,2,2.2,2,'#ffffff','wool'),
        B(-1,-1,3,2,2,2.2,'#ffffff','wool'), B(-1,-1,-5.2,2,2,2.2,'#ffffff','wool'),
        B(-3.2,-3.2,-.4,6.4,6.4,.8,'#cfd8ff','glass',.7), B(-.4,-3.2,-3.2,.8,6.4,6.4,'#cfd8ff','glass',.7),
      ];
    case 'gust':
      return [
        B(-2.2,-4.6,-2.2,4.4,9.6,4.4,'#6d7784','metal'),
        B(-1.2,-2,-5.4,2.4,2.4,3.6,'#3a4150','stone'),
        B(-3.6,5,-3.6,7.2,3,7.2,'#8fa0b3','metal'),
        B(-2.6,8,-2.6,5.2,.8,5.2,'#bfeaff','glass',.8),
        B(-2.4,-1.4,2.2,4.8,1.6,.9,'#7fd4ff','spark'),
        B(-1.1,9.4+f*1.2,-1.1,2.2,2,2.2,'#e8fbff','glass',.82),
      ];
    case 'cluster':
      return [
        B(-2.6,-2.6,-2.6,5.2,5.2,5.2,'#3b3f4c','metal'),
        B(2.2,-1.4,-1.6,4.2,4.2,4.2,'#454a5a','metal'), B(-6.4,-1,-1,4.2,4.2,4.2,'#353946','metal'),
        B(-2.8,-2.8,0,5.6,5.6,1,'#ff9a3c','metal'),
        B(-.4,-.4,2.6,.8,.8,2.2,'#ffe9a8','wool'),
        B(-.9,-.9,4.6,1.8,1.8,1.8,f===1?'#fff6b0':'#ffd54f','fire'),
      ];
    case 'cracker':{
      const boxes=[B(-.3,-2,-.3,.6,22,.6,'#c9a96b','wool')];
      for(let i=0;i<5;i++){
        const y=i*3.8+.4, z=i%2?-.9:-1.7;
        boxes.push(B(-1.3,y,z,2.6,2.8,2.8,'#e53935','wool'), B(-1.4,y+1,z,2.8,.7,2.8,'#ffd54f','metal'));
      }
      boxes.push(B(-1,20,-1,2,2,2,f===1?'#fff6b0':'#ffd76a','fire'), B(-.5,21.8,-.5,1,1.8,1,'#ffffff','fire'));
      return boxes;
    }
    case 'laser':{
      const star=tier>=4, halo=tier>=8;
      return [
        B(-1.1,-5,-1.1,2.2,9.2,2.2,'#8e7be0','metal'),
        B(-2.6,3.1,-2.6,5.2,1.2,5.2,'#ffe2f2','metal'),
        B(-2,4.3,-2,4,5.8,4,'#ff6fa8','spark'),
        B(-1.2,10.2,-1.2,2.4,2.4,2.4,'#ffffff','spark'),
        B(-4.6,6.4,-.4,2.2,2.2,.8,'#ffd8ef','glass',.82), B(2.4,6.4,-.4,2.2,2.2,.8,'#ffd8ef','glass',.82),
        ...(star?[B(-.4,6.4,-4.6,.8,2.2,2.2,'#ffd8ef','glass',.82), B(-.4,6.4,2.4,.8,2.2,2.2,'#ffd8ef','glass',.82), B(-5.4,8.4,-.5,10.8,.8,1,'#ffb9de','spark',.82)]:[]),
        ...(halo?[B(-5.8,11.4,-5.8,11.6,.9,.9,'#d7fff8','spark',.74), B(-5.8,11.4,4.9,11.6,.9,.9,'#d7fff8','spark',.74), B(-5.8,11.4,-5.8,.9,.9,11.6,'#d7fff8','spark',.74), B(4.9,11.4,-5.8,.9,.9,11.6,'#d7fff8','spark',.74)]:[]),
      ];
    }
    case 'fence':
      return [
        B(-1.1,-3,-1.1,2.2,15,2.2,'#9aa7b6','metal'),
        B(-.6,12,-.6,1.2,3.2,1.2,'#d6dde6','metal'),
        B(-.9,5.4,-4,1.8,1.8,8,'#7a5a3a','wood'),
        B(-1.1,5.1,-5,2.2,2.4,1.3,'#bfeaff','glass'), B(-1.1,5.1,3.8,2.2,2.4,1.3,'#bfeaff','glass'),
        B(-.9,5.5,-6,1.8,1.6,1.4,f===1?'#ffffff':'#fff2a8','spark'), B(-.9,5.5,4.8,1.8,1.6,1.4,f===2?'#ffffff':'#fff2a8','spark'),
      ];
    default:
      return [ B(-2,-2,0,4,4,4,'#7f8a96','metal'), B(-1,-1,4,2,2,1,mixColor(wc,'#ffffff',.24),'spark',.88) ];
  }
}
function playerHeldEntry(wid,frame,lv){
  const tier=skillTier(lv||1);
  return voxTex('playerHeld#'+wid+'#t'+tier+'#f'+(frame%3),()=>playerHeldBoxes(wid,frame,tier),0,8,8);
}
/* 持握与出手参数：rest / cock / rel 为 [前伸距离, 离地高度, 侧向偏移(朝向侧为正), 上扬角]（静止 / 蓄力 / 出手三个关键姿态，
   主手落点 = 静止 + (蓄力-静止)·wind + (出手-静止)·burst）。u 为体素边长，tip 为武器尖端离握点的体素数，
   palm 手托在武器下方（先画手再画武器），nrot 不随瞄准旋转，hide 为出手后武器离手的时间段（抛出类），
   two 为双手持握方式：axis 副手握在武器长轴上 offAlong 处；sides 双手分别托住武器左右两侧（span 为间距） */
const PLAYER_WEAPON_ART = {
  block:  { u:1.18, tip:0,  palm:true, nrot:true, rest:[8,14,4.5,0], cock:[0,20,6,0], rel:[13,22,2,0], hide:[.06,.3] },
  swatter:{ u:1.28, tip:15, rest:[8,19,4.5,1.0], cock:[1,29,6,2.0], rel:[11,14,2,-.5] },
  coil:   { u:1.2,  tip:0,  nrot:true, two:'sides', span:7, rest:[8,16,0,0], cock:[4,19,0,0], rel:[14,15,0,0] },
  frost:  { u:1.2,  tip:15, two:'axis', offAlong:5.2, rest:[7,16,0,.55], cock:[1,28,0,1.6], rel:[11,9,0,-.6] },
  spray:  { u:1.2,  tip:9,  two:'press', rest:[9,14,3,.05], cock:[6,14,3,0], rel:[12,15,3,0] },
  dragon: { u:1.2,  tip:4,  palm:true, rest:[8,16,4.5,.35], cock:[0,26,6,1.2], rel:[13,23,2,.1], hide:[.06,.3] },
  thunder:{ u:1.25, tip:14, rest:[8,19,4.5,1.0], cock:[2,27,6,1.8], rel:[13,23,1,.1], hide:[.06,.3] },
  flame:  { u:1.25, tip:16, two:'axis', offAlong:7.5, rest:[9,13,3.5,.08], cock:[6,13,3.5,0], rel:[11,14.5,3.5,0] },
  bat:    { u:1.2,  tip:0,  palm:true, nrot:true, rest:[8,15,4.5,0], cock:[-1,19,9,0], rel:[12,19,-3,0], hide:[.06,.32] },
  web:    { u:1.2,  tip:4,  palm:true, nrot:true, two:'sides', span:5.5, rest:[8,14,0,0], cock:[3,17,0,0], rel:[13,20,0,0], hide:[.06,.3] },
  gust:   { u:1.25, tip:10, two:'axis', offAlong:6, rest:[9,13,3.5,.08], cock:[6,13,3.5,0], rel:[12,14.5,3.5,0] },
  cluster:{ u:1.18, tip:4,  palm:true, nrot:true, rest:[7,14,4.5,0], cock:[0,11,6,0], rel:[12,26,2,0], hide:[.06,.3] },
  cracker:{ u:1.2,  tip:22, rest:[6,18,4.5,1.35], cock:[5,26,6,1.7], rel:[9,6,3,-1.1], hide:[.07,.3] },
  laser:  { u:1.25, tip:13, rest:[8,16,4.5,.45], cock:[8,16,4.5,.45], rel:[8,16,4.5,.45] },
  fence:  { u:1.22, tip:14, rest:[6,20,4.5,1.25], cock:[0,28,6,1.8], rel:[13,23,2,.15], hide:[.06,.3] },
};
function playerVoxDrawDebuff(l,x,feetY){
  const ringA=Math.min(1,player.debuffT/.35), spin=FX.t*4.6;
  glow(l,x,feetY-3,player.r*1.9,'#89d45a',.15+.18*ringA);
  for(let i=0;i<8;i++){
    const a=spin+i*TAU/8, rr=player.r*.95+(i%2?2:0);
    blk(l,x+Math.cos(a)*rr,feetY-2+Math.sin(a)*rr*.28,5.5,'#96dc5a',.58*ringA,'slime');
  }
}
function playerVoxDrawLevelFx(l,x,feetY,p){
  const a=Math.sin(clamp(p,0,1)*Math.PI);
  glow(l,x,feetY-32,player.r*2.7,'#ffd54f',.24+.28*a);
  for(let i=0;i<6;i++){
    const yy=feetY-10-i*12-a*7, sz=10-i*.75, col=i%2?0xffffff:mixColor('#ffd54f','#fff4b5',i/5);
    blk(l,x+(i%2?.8:-.8)*2.6,yy,sz,col,.12+.1*a,'spark','add');
  }
  for(let i=0;i<6;i++){
    const aa=FX.t*4.2+i*TAU/6, rr=14+8*a;
    blk(l,x+Math.cos(aa)*rr,feetY-20+Math.sin(aa)*rr*.35,5.2,PLAYER_VOX_COLOR.gold,.66*a,'metal');
  }
}
function playerVoxDrawHurtBits(l,x,y,hk,ang){
  glow(l,x,y-player.r*.2,player.r*2.05,'#ff4a4a',hk*.42);
  for(let i=0;i<5;i++){
    const f=i/4, aa=ang+Math.PI*.7+(i-2)*.42, rr=(10+18*f)*hk;
    blk(l,x+Math.cos(aa)*rr,y-8+Math.sin(aa)*rr*.55,4.6-1.1*f,mixColor('#ff8f8f','#b21717',f),.72*hk,'slime');
  }
}
function playerVoxDrawStars(l,x,feetY,dmg){
  const a=clamp((dmg-.67)/.33,0,1), spin=FX.t*5.8;
  for(let i=0;i<3;i++){
    const aa=spin+i*TAU/3, rr=12+3*Math.sin(spin*1.7+i), yy=feetY-48+Math.sin(spin*2.1+i)*3;
    blk(l,x+Math.cos(aa)*rr,yy+Math.sin(aa)*5,5.2,PLAYER_VOX_COLOR.star,.9*a,'spark','add');
  }
}
function playerVoxDrawDeathBits(l,x,y,t){
  const cols=[PLAYER_VOX_COLOR.shirt,PLAYER_VOX_COLOR.band,PLAYER_VOX_COLOR.skin,PLAYER_VOX_COLOR.shoe,'#d14343'];
  for(let i=0;i<10;i++){
    const aa=i*TAU/10+1.1+Math.sin(i*3.2)*.18, rr=Math.min(42,8+t*(24+i*2)*(.55+.06*i)), lift=Math.max(0,16-t*20-i*.25);
    blk(l,x+Math.cos(aa)*rr,y+4+Math.sin(aa)*rr*.42-lift,4.4+(i%3)*.9,cols[i%cols.length],.8,'stone');
  }
}
function playerVoxDrawDeathBody(l,x,feetY,dmgTier){
  const c=PLAYER_VOX_COLOR, side=player.face<0?-1:1, skin=dmgTier?mixColor(c.skin,c.skinShade,.35+.18*dmgTier):c.skin;
  blk(l,x-side*6,feetY-7,9,c.shoe,.96,'bone');
  blk(l,x-side*11,feetY-9,9,c.pants,.98,'wool');
  blk(l,x-side*1,feetY-12,13,shadeColor(c.shirt,.92),1,'wool');
  blk(l,x+side*8,feetY-14,12,c.shirt,1,'wool');
  blk(l,x+side*16,feetY-17,14,skin,1,'bone');
  blk(l,x+side*18,feetY-19,8,c.band,.94,'wool');
  blk(l,x+side*18,feetY-17,4,c.eye,.82,'stone');
  blk(l,x+side*5,feetY-17,7,skin,.96,'bone');
  blk(l,x-side*2,feetY-17,7,skin,.96,'bone');
  if(dmgTier>=1) blk(l,x+side*9,feetY-12,5,c.bandage,.96,'wool');
  if(dmgTier>=2){ blk(l,x+side*12,feetY-15,4,c.bruise,.9,'slime'); blk(l,x-side*4,feetY-12,4,'#d14343',.82,'slime'); }
}
/* 雷霆审判的神威光环（身后）：金色辉光、脚下旋转光圈与扩散冲击环、自下而上腾起的金焰。K 为 0~1 的神威进度，charge 为蓄力进度 */
function playerVoxDrawUltAuraBack(l,x,feetY,K,charge,fired){
  const t=FX.t, sk=PLAYER_VOX_ART.k, pulse=.5+.5*Math.sin(t*16), boost=fired?1.25:1;
  glow(l,x,feetY-26*sk,player.r*(3.4+1.6*K)*sk,'#ffb62e',(.14+.2*pulse+.12*charge)*K*boost);
  glow(l,x,feetY-30*sk,player.r*2.2*sk,'#fff2a8',(.12+.12*pulse)*K*boost);
  for(let i=0;i<12;i++){
    const a=t*5+i*TAU/12, rr=(24+3*pulse)*sk;
    blk(l,x+Math.cos(a)*rr,feetY+2+Math.sin(a)*rr*.32,4.4*sk,i%2?'#fff0a0':'#ffc233',.7*K,'spark','add');
  }
  for(let w=0;w<2;w++){
    const p=(t*1.1+w*.5)%1, rr=(12+p*46)*sk;
    for(let i=0;i<10;i++){
      const a=i*TAU/10+w;
      blk(l,x+Math.cos(a)*rr,feetY+2+Math.sin(a)*rr*.32,3.6*sk*(1-p*.5),'#ffd54f',(1-p)*.7*K,'spark','add');
    }
  }
  for(let i=0;i<12;i++){
    const p=(t*1.5+i/12)%1, side=Math.sin(i*2.3+t*3.1);
    blk(l,x+side*13*sk*(1-p*.35),feetY-4-p*58*sk,(5.8-p*3.2)*sk,mixColor('#fff3a8','#ff9d1f',p),(1-p)*.8*K,'fire','add');
  }
}
/* 身前部分：围身乱窜的电火花、双手之间汇聚的雷球；落雷后雷球爆亮并拉出一道通天光柱 */
function playerVoxDrawUltAuraFront(l,x,feetY,rig,K,charge,fired){
  const t=FX.t, sk=PLAYER_VOX_ART.k, step=Math.floor(t*16);
  /* 无敌护体（正面）：三层金色护盾环绕胸前旋转，把“审判期间无敌”写在这张正对屏幕的脸上 */
  for(let ring=0;ring<3;ring++){
    const rr=(15+ring*8.5)*sk*(1+.06*Math.sin(t*6.3+ring*2.1)), rot=t*(2.2+ring*.7)+ring*2.0;
    for(let i=0;i<12;i++){
      const a=rot+i*TAU/12;
      blk(l,x+Math.cos(a)*rr,feetY-24*sk+Math.sin(a)*rr*.45,(ring===1?3.6:2.7)*sk,ring===1?'#ffc233':ring===0?'#fff6c8':'#ffe27a',(ring===1?.95:.55)*K,'spark','add');
    }
  }
  if(Math.sin(t*23)>.62) glow(l,x,feetY-24*sk,player.r*(1.5+.5*K)*sk,'#fff2a8',.16*K);
  for(let i=0;i<6;i++){
    const h=Math.sin((step+1)*12.9898+i*78.233)*43758.5453, ang=(h-Math.floor(h))*TAU, r0=(8+((i*5)%9))*sk, cy=feetY-26*sk;
    for(let j=0;j<3;j++){
      const rr=r0+j*5.5*sk, jit=Math.sin(step*3.7+i*5+j*9)*3.2*sk;
      blk(l,x+Math.cos(ang)*rr+jit,cy+Math.sin(ang)*rr*.8+jit*.4,(3.2-j*.7)*sk,j?'#ffe27a':'#ffffff',.85*K,'spark','add');
    }
  }
  if(!rig) return;
  const mx=(rig.main.H.x+rig.off.H.x)/2, my=Math.min(rig.main.H.y,rig.off.H.y)-(19+8*charge)*sk, pulse=.5+.5*Math.sin(t*30);
  for(const hd of [rig.main.H,rig.off.H]) glow(l,hd.x,hd.y,9*sk,'#fff0a0',(.3+.2*pulse)*K);
  const orbR=(fired?18:5+11*charge)*sk*(.9+.15*pulse);
  glow(l,mx,my,orbR*2.1,'#ffd54f',(fired?.55:.28+.25*charge)*K);
  blk(l,mx,my,orbR*.7,'#ffffff',.95*K,'spark','add');
  for(let i=0;i<5;i++){
    const a=t*(fired?14:9)+i*TAU/5, rr=orbR*(.95+.25*Math.sin(t*20+i));
    blk(l,mx+Math.cos(a)*rr,my+Math.sin(a)*rr*.7,(3+(i%2))*sk,i%2?'#fff0a0':'#ffc233',.85*K,'spark','add');
  }
  if(fired){
    for(let j=0;j<7;j++) glow(l,mx+Math.sin(t*40+j)*2,my-j*26,(18-j*1.6)*sk,j%2?'#fff6c8':'#ffd54f',(.34-j*.035)*K);
  }
}function playerVoxDrawBuffs(l,x,y,feetY,dir){
  const buffs=game.buffs||{}, low=t=>t>0&&t<1.5&&Math.floor(FX.t*12)%2===0;
  if(buffs.shield>0&&!low(buffs.shield)){
    for(let i=0;i<6;i++){
      const a=FX.t*2.2+i*TAU/6, rr=14+(i%2?2:0);
      blk(l,x+Math.cos(a)*rr,feetY-22+Math.sin(a)*rr*.55,5.6,'#dff6ff',.54,'glass');
    }
    for(const o of [[-11,-6],[11,-6],[-11,6],[11,6]]) putBlock(l,'tile','glass',x+o[0],feetY+o[1],8,'#8fe4ff',.26);
  }
  if(buffs.rage>0){
    for(let i=0;i<6;i++){
      const a=FX.t*6+i*TAU/6, rr=10+(i%2?2:0);
      blk(l,x+Math.cos(a)*rr,feetY-24-Math.sin(FX.t*8+i)*3,4.8,mixColor('#ff8a50','#ffd166',i/6),.5,'fire','add');
    }
    for(const o of [[-12,0],[12,0],[0,-7],[0,7]]) putBlock(l,'tile','fire',x+o[0],feetY+o[1],8,'#ff6b4a',.22,'add');
  }
  if(buffs.haste>0){
    const a=(FX.moving?playerVoxDirPhi():dir.phi)+Math.PI;
    for(let i=0;i<4;i++){
      const rr=8+i*6, lift=i*4;
      blk(l,x+Math.cos(a)*rr,feetY-18+Math.sin(a)*rr*.45-lift,4.4-i*.5,'#7be7ff',.38-.06*i,'glass');
    }
  }
  if(buffs.regen>0){
    for(let i=0;i<5;i++){
      const yy=feetY-12-i*8-Math.sin(FX.t*4+i)*2, sz=i===2?5.2:4.2;
      blk(l,x+(i===1?-5:i===3?5:0),yy,sz,'#7be27f',.46,'slime');
    }
  }
  if(buffs.vacuum>0){
    for(let i=0;i<4;i++){
      const a=-FX.t*2.3+i*TAU/4, rr=17;
      blk(l,x+Math.cos(a)*rr,feetY-22+Math.sin(a)*rr*.5,4.5,'#f9cf63',.54,'metal');
    }
  }
  if(buffs.xp2>0){
    for(let i=0;i<4;i++){
      const a=FX.t*2.6+i*TAU/4+.5, rr=20;
      blk(l,x+Math.cos(a)*rr,feetY-30+Math.sin(a)*rr*.5,4.2,'#70b7ff',.46,'glass');
    }
  }
  if(buffs.armor>0){
    for(let i=0;i<4;i++){
      const a=FX.t*1.7+i*TAU/4, rr=11;
      blk(l,x+Math.cos(a)*rr,feetY-24+Math.sin(a)*rr*.35,4.6,'#b0beca',.46,'metal');
    }
  }
}
/* ---------- 手臂：两节方块链（袖子 + 前臂 + 拳头），肩在躯干上，手落在武器握点上 ---------- */
const PLAYER_ARM = { seg:7.4, sleeve:4.9, fore:4.5, fist:5.3, cap:5.7 };
const PLAYER_HELD_MAT = { block:'metal', swatter:'spark', coil:'fire', frost:'glass', spray:'slime', dragon:'glass', thunder:'spark', flame:'fire',
  bat:'stone', web:'wool', gust:'glass', cluster:'fire', cracker:'fire', laser:'spark', fence:'spark' };

/* 模型坐标 → 相对脚底中心的屏幕偏移（与 voxRender 的投影一致，ux / uy 为当前横纵体素边长，冲刺拉伸时不同） */
function playerVoxProj(phi,mx,my,mz,ux,uy){
  const sp=Math.sin(phi), cp=Math.cos(phi);
  return { x:(-mx*sp+my*cp)*ux, y:((mx*cp+my*sp)*VOX.K-mz*VOX.Z)*uy };
}
/* 持武器的手固定是靠近镜头（侧面）或屏幕朝向一侧（正 / 背面）的那条手臂，返回它在模型里的左右侧（-1 / 1） */
function playerVoxMainSide(phi,face){
  const sp=Math.sin(phi), cp=Math.cos(phi);
  if(Math.abs(sp)<.5) return cp>0?1:-1;
  return -face*Math.sign(sp);
}
function playerVoxSmoothAim(target,snap){
  const A=PLAYER_VOX_ART;
  if(A.aim===undefined||snap){ A.aim=target; return target; }
  let d=target-A.aim; while(d>Math.PI) d-=TAU; while(d<-Math.PI) d+=TAU;
  A.aim+=d*Math.min(1,(FX.raw||.016)*16);
  return A.aim;
}
function playerVoxReach(S,H){
  const m=(PLAYER_ARM.seg*2-.5)*PLAYER_VOX_ART.k, dx=H.x-S.x, dy=H.y-S.y, d=Math.hypot(dx,dy);
  return d>m?{x:S.x+dx*m/d,y:S.y+dy*m/d}:H;
}
function playerVoxElbow(S,H,pref){
  const dx=H.x-S.x, dy=H.y-S.y, d=Math.max(.001,Math.hypot(dx,dy)), A=PLAYER_ARM.seg*PLAYER_VOX_ART.k;
  const h=Math.min(A*.85,Math.sqrt(Math.max(0,A*A-d*d/4)));
  let nx=-dy/d, ny=dx/d;
  if(nx*pref.x+ny*pref.y<0){ nx=-nx; ny=-ny; }
  return { x:S.x+dx/2+nx*h, y:S.y+dy/2+ny*h };
}
/* 手臂段：一根 2×2 的长方体袖管（侧面烘焙，按两端点旋转 + 拉伸），肘与肩各补一块方块盖住接缝 */
const PLAYER_LIMB_LEN=6;
function playerVoxLimbEntry(cuff,gold){
  const c=gold?PLAYER_VOX_GOLD:PLAYER_VOX_COLOR;
  return voxTex('playerLimb#'+(cuff?'fore':'upper')+(gold?'#g':''),()=>cuff
    ?[B(-1,0,-1,2,4.4,2,c.shirt,'wool'),B(-1.12,4.4,-1.12,2.24,1.6,2.24,c.collar,'wool')]
    :[B(-1,0,-1,2,6,2,c.shirt,'wool')],0,8,8);
}
function playerVoxDrawLimb(l,A,B2,cuff,cols){
  const dx=B2.x-A.x, dy=B2.y-A.y, len=Math.hypot(dx,dy);
  if(len<.5) return;
  const rot=Math.atan2(dy,dx), flip=dx<0, e=playerVoxLimbEntry(cuff), ux=(len+1.4)/PLAYER_LIMB_LEN, uy=PLAYER_VOX_ART.scale*PLAYER_VOX_ART.k, r=flip?rot+Math.PI:rot;
  voxDrawRotXY(l,e,A.x,A.y,ux,uy,r,cols.tint,1,flip);
  if(cols.gold>0){
    const ge=playerVoxLimbEntry(cuff,true);
    voxDrawRotXY(l,ge,A.x,A.y,ux,uy,r,0xffffff,cols.gold,flip);
    voxDrawRotXY(l,ge,A.x,A.y,ux,uy,r,0xffb020,cols.gold*.3,flip,'add');
  }
}
function playerVoxDrawArm(l,S,H,pref,cols){
  const E=playerVoxElbow(S,H,pref), k=PLAYER_VOX_ART.k;
  playerVoxDrawLimb(l,S,E,false,cols);
  playerVoxDrawLimb(l,E,H,true,cols);
  blk(l,E.x,E.y,PLAYER_ARM.sleeve*k,cols.sleeve,1,'wool');
  blk(l,S.x,S.y,PLAYER_ARM.cap*k,cols.cap,1,'wool');
}function playerVoxDrawFist(l,H,cols){ blk(l,H.x,H.y,PLAYER_ARM.fist*PLAYER_VOX_ART.k,cols.skin,1,'bone'); }
/* 手持武器：长轴朝向 rot；朝左时水平翻转，保证贴图不会倒过来 */
function playerVoxDrawHeld(l,entry,x,y,u,rot,alpha){
  if(alpha<=.03) return;
  const flip=Math.cos(rot)<0;
  voxDrawRot(l,entry,x,y,u,flip?rot+Math.PI:rot,0xffffff,alpha,flip);
}

/* 一帧的人体装配：双肩 / 双手落点、手持武器的位姿。所有坐标都是屏幕坐标 */
function playerVoxRig(x,feetY,ux,uy,state,pose,dir){
  const phi=dir.phi, side=dir.face<0?-1:1, mS=playerVoxMainSide(phi,side), oS=-mS;
  const by=pose.bodyY+pose.lean*.55, sideView=Math.abs(Math.sin(phi))<.5;
  const shoulder=m=>{ const p=playerVoxProj(phi,m*4.2,.6+by,12.2+pose.bodyZ,ux,uy); return {x:x+p.x,y:feetY+p.y}; };
  const poseHand=m=>{
    const lift=Math.max(0,m<0?pose.armLL:pose.armRL), sw=m<0?pose.armLY:pose.armRY;
    const p=playerVoxProj(phi,m*(4.9+lift*.5),.7+by+sw*2.2+lift*.6,6+pose.bodyZ*.5+lift*4.2,ux,uy);
    return {x:x+p.x,y:feetY+p.y};
  };
  const main={ S:shoulder(mS), H:null }, off={ S:shoulder(oS), H:null };
  main.H=playerVoxReach(main.S,poseHand(mS)); off.H=playerVoxReach(off.S,poseHand(oS));
  const lam=sideView?{x:0,y:1}:{x:Math.sign(main.S.x-x)||side,y:0};
  const rig={ phi, side, sideView, main, off, lam, farMain:false, farOff:false, weapon:null, x, feetY };
  /* 侧面时远侧那条手臂在躯干后面 */
  if(sideView){ if(main.S.y<off.S.y) rig.farMain=true; else rig.farOff=true; }
  const cw=equippedWeapon(), wid=(state.kind!=='death'&&player.atkT<.5&&player.atkId)?player.atkId:(cw&&cw.id?cw.id:'swatter'), art=PLAYER_WEAPON_ART[wid];
  if(!art||state.kind==='ult'||state.kind==='death') return rig;
  const lv=cw?cw.lv:1, tier=skillTier(lv);
  const wc=wid==='swatter'?swatterColor(tier,0,FX.t*120):((typeof WEAPON_COLOR!=='undefined'&&WEAPON_COLOR[wid])||'#7ec8ff');
  const aim=playerVoxSmoothAim(dir.aim,dir.attack), fx=Math.cos(aim), fy=Math.sin(aim);
  const atk=playerVoxAttackState(wid,aim);
  const frame=atk.active?(atk.t<.08?0:atk.t<.18?1:2):Math.floor(FX.t*(wid==='dragon'||wid==='bat'?9:3))%3;
  const weapon={ wid, art, tier, wc, atk, aim, fx, fy, frame, alpha:1, pop:1, rot:0, P:null, tip:art.tip*art.u, entry:playerHeldEntry(wid,frame,lv) };
  if(state.kind==='idle'||state.kind==='walk'){
    const w=atk.active?atk.wind:0, bu=atk.active?atk.burst:0;
    const K=i=>art.rest[i]+(art.cock[i]-art.rest[i])*w+(art.rel[i]-art.rest[i])*bu;
    const bob=(FX.moving?Math.sin(FX.walk*1.45)*.9:Math.sin(FX.t*3.1)*.5);
    const d=K(0), h=K(1)+bob, lat=K(2);
    const P={ x:x+fx*d+lam.x*lat, y:feetY-h+fy*d*.85+lam.y*lat*.85 };
    let rot=art.nrot?0:aim+(fx>=0?-K(3):K(3));
    if(wid==='laser') rot=aim+(atk.active?Math.sin(atk.t*26)*1.25*(1-atk.recover*.35):.25*Math.sin(FX.t*2.5))+(fx>=0?-.45:.45);
    if(wid==='coil') rot=FX.t*(atk.active?5:1.4);
    let mainH=P;
    if(art.two==='sides'){
      const sg=sideView?side:(Math.sign(main.S.x-x)||side);
      mainH={ x:P.x+sg*art.span, y:P.y+1.2 };
      off.H=playerVoxReach(off.S,{ x:P.x-sg*art.span, y:P.y+1.2 });
    }else if(art.two==='axis'){
      off.H=playerVoxReach(off.S,{ x:P.x+Math.cos(rot)*art.offAlong-lam.x*2.2, y:P.y+Math.sin(rot)*art.offAlong*.85-lam.y*2.2+1 });
    }else if(art.two==='press'){
      off.H=playerVoxReach(off.S,{ x:P.x+fx*2.2, y:P.y-5.4+(atk.active?atk.burst*2.2:0) });
    }else if(atk.active){
      /* 单手武器：另一只手向反方向摆开，保持平衡 */
      off.H=playerVoxReach(off.S,{ x:off.H.x-fx*bu*3.2, y:off.H.y-fy*bu*2.4-bu });
    }
    main.H=playerVoxReach(main.S,mainH);
    if(art.two==='sides'){ weapon.P=P; }
    else weapon.P=main.H;
    if(wid==='flame'||wid==='gust'){ const jit=atk.active?Math.sin(FX.t*95)*.8*atk.linger:0; weapon.P={ x:weapon.P.x+jit, y:weapon.P.y-jit*.6 }; }
    weapon.rot=rot;
    if(art.hide&&atk.active&&atk.t>=art.hide[0]){
      if(atk.t<art.hide[1]) weapon.alpha=0;
      else{ const q=clamp((atk.t-art.hide[1])/.14,0,1); weapon.alpha=q; weapon.pop=.6+.4*q; }
    }
    if(art.two==='sides'||art.two==='axis') rig.farOff=false;
  }else{
    /* 冲刺 / 受击 / 升级：武器跟着摆动的手走，沿手臂方向指出去 */
    weapon.P=main.H;
    weapon.rot=art.nrot?0:Math.atan2(main.H.y-main.S.y,main.H.x-main.S.x);
  }
  rig.weapon=weapon;
  return rig;
}
function playerVoxRigCols(hk,skin,gold=0){
  const t=hk>0?Math.min(.8,hk*.95):0, c=PLAYER_VOX_COLOR, tint=v=>t?mixColor(v,0xff6f6f,t):hex(v), gl=v=>gold>0?mixColor(tint(v),0xffd23f,gold):tint(v);
  return { sleeve:gl(c.shirt), cap:gl(c.shirtLight), skin:gold>0?mixColor(tint(skin),0xffe9a0,gold*.6):tint(skin), tint:t?mixColor(0xffffff,0xff6f6f,t):0xffffff, gold };
}
function playerVoxPref(rig,S){ return { x:(S.x-rig.x)*.3-(rig.sideView?rig.side*.6:0), y:1 }; }
/* 躯干后面的部分：侧面时远侧的手臂（连同手） */
function playerVoxDrawRigBack(l,rig,cols){
  for(const k of ['main','off']){
    if(!(k==='main'?rig.farMain:rig.farOff)) continue;
    const a=rig[k]; playerVoxDrawArm(l,a.S,a.H,playerVoxPref(rig,a.S),cols); playerVoxDrawFist(l,a.H,cols);
  }
}
/* 躯干前面的部分：近侧手臂、武器、拳头（握柄类武器先画武器再用拳头盖住握点，托举类先画手再画武器） */
function playerVoxDrawRigFront(l,rig,cols){
  const W=rig.weapon, M=rig.main, O=rig.off;
  if(!rig.farOff){ playerVoxDrawArm(l,O.S,O.H,playerVoxPref(rig,O.S),cols); }
  if(!rig.farMain){ playerVoxDrawArm(l,M.S,M.H,playerVoxPref(rig,M.S),cols); }
  const fist=a=>playerVoxDrawFist(l,a.H,cols);
  const offFront=!rig.farOff;
  if(!W){ fist(M); if(offFront) fist(O); return; }
  const art=W.art, u=art.u*W.pop;
  if(art.palm){ if(!rig.farMain) fist(M); if(offFront) fist(O); playerVoxDrawHeld(l,W.entry,W.P.x,W.P.y,u,W.rot,W.alpha); }
  else{ playerVoxDrawHeld(l,W.entry,W.P.x,W.P.y,u,W.rot,W.alpha); if(!rig.farMain) fist(M); if(offFront) fist(O); }
  playerVoxDrawHeldFx(l,rig);
}
/* 武器自带的细节特效与出手闪光：全部是方块 */
function playerVoxDrawHeldFx(l,rig){
  const W=rig.weapon, wid=W.wid, atk=W.atk, mat=PLAYER_HELD_MAT[wid]||'spark', add=mat==='spark'||mat==='fire';
  const ax=Math.cos(W.rot), ay=Math.sin(W.rot), T={ x:W.P.x+ax*W.tip, y:W.P.y+ay*W.tip*.85 };
  const fx=W.fx, fy=W.fy, wc=W.wc, blend=add?'add':undefined, vis=W.alpha>.3;
  const tier=W.tier||1;
  const T2={ x:W.P.x+fx*W.tip, y:W.P.y+fy*W.tip*.85 };
  if(vis){
    const t=FX.t;
    if(wid==='swatter'||wid==='laser'||wid==='fence'||wid==='thunder'){
      for(let i=0;i<2+(wid==='laser'&&tier>=4?2:0);i++){
        const a=t*(17+i*9)+i*2.4, r=2+Math.abs(Math.sin(t*23+i*5))*3.6+(wid==='laser'&&tier>=8?2.2:0);
        const col=wid==='laser'&&tier>=5?['#ff6b6b','#ff9f40','#ffe66d','#66f2ff'][i%4]:(i?'#ffffff':wc);
        blk(l,T.x+Math.cos(a)*r,T.y+Math.sin(a)*r*.8,2.4+(wid==='laser'&&tier>=8&&i%2?1:0),col,.5+.4*Math.abs(Math.sin(t*31+i*3)),'spark','add');
      }
    }else if(wid==='coil'){
      for(let i=0;i<3;i++){
        const p=((t*.9+i/3)%1), a=1-p;
        blk(l,W.P.x+4+Math.sin(t*3+i*2)*2.4,W.P.y-5-p*15,2.6+p*2.4,mixColor('#cfc6bd','#8d8680',p),.5*a,'stone');
      }
    }else if(wid==='frost'){
      for(let i=0;i<3+(tier>=6?2:0);i++){
        const p=((t*.7+i*.37)%1);
        const px=T.x+Math.sin(i*4+t*2)*(tier>=8?8:5), py=T.y-4+p*(tier>=8?18:14);
        blk(l,px,py,2.2+(tier>=7&&i%2?1.2:0),tier>=8&&i%2?'#b9fff4':'#ffffff',.75*(1-p),'glass');
        if(tier>=6) blk(l,px+Math.cos(i+t*3)*3,py-4,2.4,'#c9f4ff',.28*(1-p),'glass');
      }
    }else if(wid==='gust'){
      for(let i=0;i<3;i++){
        const a=t*9+i*TAU/3;
        blk(l,T.x+Math.cos(a)*4.2,T.y+Math.sin(a)*3.4,2.6,'#e8fbff',.7,'glass');
      }
    }else if(wid==='flame'){
      for(let i=0;i<2;i++){
        const p=((t*1.8+i*.5)%1);
        blk(l,T.x+fx*p*7+(i?1:-1)*Math.sin(t*20+i)*1.2,T.y+fy*p*6-p*4,2.8*(1-p*.6),mixColor('#fff0b2','#ff7043',p),.85*(1-p),'fire','add');
      }
    }else if(wid==='cracker'||wid==='cluster'){
      for(let i=0;i<2;i++){
        const a=t*(21+i*7)+i*3, r=1.5+Math.abs(Math.sin(t*19+i))*3.4;
        blk(l,T.x+Math.cos(a)*r,T.y-1+Math.sin(a)*r*.8,2.2,i?'#fff2b0':'#ff9a3c',.75,'fire','add');
      }
    }else if(wid==='block'||wid==='web'){
      const tw=Math.max(0,Math.sin(t*5+1.3));
      blk(l,W.P.x+3,W.P.y-9,2.4*tw+.6,'#ffffff',.6*tw,'spark','add');
    }
  }
  if(!atk.active) return;
  const col=(i,n)=>wid==='swatter'?wc:mixColor('#ffffff',wc,.35+.5*i/n);
  if(atk.t<.24){
    const k=atk.t/.24, n=wid==='flame'||wid==='gust'||wid==='spray'?6:5; const hold=mat==='slime';
    for(let i=0;i<n;i++){
      const spread=(i-(n-1)/2)*.2, a=Math.atan2(fy,fx)+spread, dist=4+k*(26+i*5);
      blk(l,T2.x+Math.cos(a)*dist,T2.y+Math.sin(a)*dist*.85-(hold?k*4:0),Math.max(1.8,5.4-i*.5-k*2.4),col(i,n),(1-k)*.85,mat,blend);
    }
  }
  if(atk.flash>0) glow(l,T2.x,T2.y,wid==='flame'||wid==='laser'?16:13,wc,.12+.24*atk.flash);
  if(wid==='cracker'){
    const stompX=rig.x+fx*5+rig.side*2, stompY=rig.feetY-1+atk.burst*3;
    blk(l,stompX,stompY,8.4,PLAYER_VOX_COLOR.shoe,.98,'bone');
    blk(l,stompX,stompY-5,7.2,PLAYER_VOX_COLOR.pants,.98,'wool');
    for(const o of [-6,0,6]) blk(l,stompX+o,rig.feetY+1,4.4,o===0?'#ffd76a':wc,.64,o===0?'fire':'wool',o===0?'add':undefined);
  }
}
function playerVoxDrawDeathWeapon(l,x,feetY,side){
  const cw=equippedWeapon(), wid=cw&&cw.id?cw.id:'swatter', art=PLAYER_WEAPON_ART[wid];
  if(!art) return;
  const wx=x+side*20, wy=feetY-3, wc=(typeof WEAPON_COLOR!=='undefined'&&WEAPON_COLOR[wid])||'#7ec8ff';
  playerVoxDrawHeld(l,playerHeldEntry(wid,0,cw?cw.lv:1),wx,wy,art.u,art.nrot?0:(side>0?.25:Math.PI-.25),.96);
  glow(l,wx,wy-1,14,wc,.2);
}
function drawPlayer(){
  const l=scene.layers.player, g=l.graphics;
  const hitAng=player.hitAng||0, hk=player.hitT>0?player.hitT/Math.max(.01,player.hitMax||.35):0, dmg=clamp(1-player.hp/Math.max(1,player.maxhp||1),0,1);
  PLAYER_VOX_ART.levelT=Math.max(0,PLAYER_VOX_ART.levelT-FX.raw);
  if(game.state==='gameover') PLAYER_VOX_ART.deadT+=FX.raw; else PLAYER_VOX_ART.deadT=0;
  /* 雷霆审判神威进度：施放时 0.3 秒涨满，结束后 0.55 秒缓缓回落（人物随之恢复原大小） */
  const ucast=game.state==='gameover'?null:game.ultCast, A=PLAYER_VOX_ART;
  A.ultK=game.state==='gameover'?0:ucast?Math.min(1,A.ultK+FX.raw/.3):Math.max(0,A.ultK-FX.raw/.55);
  const uK=playerVoxSmooth01(A.ultK), uCharge=ucast?clamp(ucast.t/Math.max(.01,ucast.wind),0,1):0, uFired=!!(ucast&&ucast.fired);
  A.k=1+PLAYER_ULT_GROW*uK;
  const state=playerVoxState(hk), pose=playerVoxPose(state.kind,state.frame), renderDir=playerVoxRenderDir(), phi=renderDir.phi, tier=playerVoxDamageTier(dmg);
  const skin=tier?mixColor(PLAYER_VOX_COLOR.skin,PLAYER_VOX_COLOR.skinShade,.35+.18*tier):PLAYER_VOX_COLOR.skin, wobble=dmg*(.35+hk*.4)*Math.sin(FX.t*5.2)+uK*(.3+.9*uCharge+(uFired?.4:0))*Math.sin(FX.t*83), bob=state.kind==='death'?0:(FX.moving?Math.sin(FX.walk)*1.55:Math.sin(FX.t*2.4)*.45)*(1-dmg*.25);
  const jump=state.kind==='levelup'?Math.sin(clamp((state.phase||0)*1.08,0,1)*Math.PI)*8:0;
  const x=player.x+Math.cos(hitAng)*hk*8+wobble, y=player.y+Math.sin(hitAng)*hk*8+bob, feetY=y+player.r+4-jump+(state.kind==='death'?Math.min(PLAYER_VOX_ART.deadT*7,6):0);
  const body=playerVoxEntry(state.kind,state.frame,tier,phi), tint=hk>0?mixColor(0xffffff,0xff6f6f,Math.min(.8,hk*.95)):0xffffff;
  /* 冲刺的挤压拉伸：沿冲刺方向拉长、垂直方向压扁，起手快速展开、结束回弹（形变只作用于画面，不改碰撞） */
  let ux=PLAYER_VOX_ART.scale*A.k, uy=PLAYER_VOX_ART.scale*A.k;
  if(state.kind==='dash'){
    const dm=Math.hypot(player.dashVx,player.dashVy)||1, dx=player.dashVx/dm, dy=player.dashVy/dm;
    const prog=clamp(1-player.dashT/PLAYER.dash.time,0,1), env=Math.min(1,prog*9,(1-prog)*9);
    const st=1+env*.27, sq=1-env*.135;
    ux=(st*dx*dx+sq*dy*dy)*PLAYER_VOX_ART.scale*A.k;
    uy=(st*dy*dy+sq*dx*dx)*PLAYER_VOX_ART.scale*A.k;
  }
  PLAYER_VOX_ART.lastEntry=body; PLAYER_VOX_ART.lastScale=PLAYER_VOX_ART.scale;
  l.container.alpha=player.inv>0&&Math.floor(player.inv*18)%2===0&&hk===0?.42:1;
  blockShadow(l,x,feetY,player.r*.98*A.k,state.kind==='death'?.18:.32);
  if(player.debuffT>0) playerVoxDrawDebuff(l,x,feetY);
  if(state.kind==='levelup') playerVoxDrawLevelFx(l,x,feetY,state.phase||0);
  if(uK>0) playerVoxDrawUltAuraBack(l,x,feetY,uK,uCharge,uFired);
  if(state.kind!=='death'&&dmg>.65) glow(l,x,feetY-18,player.r*3.1,'#ff3535',.08+.08*Math.sin(FX.t*8)*clamp((dmg-.65)/.35,0,1));
  penMat(g,'stone');
  const rig=state.kind==='death'?null:playerVoxRig(x,feetY,ux,uy,state,pose,renderDir), cols=playerVoxRigCols(hk,skin,uK);
  if(state.kind==='death'){
    playerVoxDrawDeathBody(l,x,feetY,tier);
    playerVoxDrawDeathWeapon(l,x,feetY,player.face<0?-1:1);
  }else{
    playerVoxDrawRigBack(l,rig,cols);
    voxDrawStretch(l,body,x,feetY,ux,uy,tint,1);
    if(hk>0) voxDraw(l,body,x,feetY,PLAYER_VOX_ART.scale*A.k,0xff6b6b,Math.min(.38,hk*.36),false,'add');
    if(uK>0){
      /* 浑身金光：整体叠一层金色，再随闪烁节拍叠一层白光 */
      const fl=.5+.5*Math.sin(FX.t*26);
      voxDrawStretch(l,playerVoxEntry(state.kind,state.frame,tier,phi,true),x,feetY,ux,uy,0xffffff,uK);
      voxDrawStretch(l,body,x,feetY,ux,uy,0xffb020,uK*(.22+.2*fl+(uFired?.1:0)),false,'add');
      if(Math.sin(FX.t*41)>.45) voxDrawStretch(l,body,x,feetY,ux,uy,0xffffff,uK*.3,false,'add');
    }
    playerVoxDrawBuffs(l,x,y,feetY,renderDir);
    playerVoxDrawRigFront(l,rig,cols);
    if(uK>0) playerVoxDrawUltAuraFront(l,x,feetY,rig,uK,uCharge,uFired);
    const W=rig.weapon;
    if(W){
      if(game.equipT>0) glow(l,W.P.x,W.P.y,15,W.wc,.3);
      if(game.drawT>0) glow(l,x,feetY-18,player.r*2.4,W.wc,.18*Math.min(1,game.drawT)+.08);
    }
  }
  if(hk>0) playerVoxDrawHurtBits(l,x,y,hk,hitAng);
  if(state.kind!=='death'&&dmg>.67) playerVoxDrawStars(l,x,feetY,dmg);
  if(state.kind==='death') playerVoxDrawDeathBits(l,x,feetY,PLAYER_VOX_ART.deadT);
}
