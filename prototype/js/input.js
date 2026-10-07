'use strict';
/* 输入：键盘 + 触屏虚拟摇杆 + 屏幕按钮。
   移动 WASD/方向键；冲刺 Space/Shift；切换武器 1/2/3/Q/Tab；雷霆审判 E/F 或鼠标左键（雷能满时）。
   一次性按键（冲刺/切枪/大招）写入 pressed，由 player.js 逐帧消费 */
const keys={}, pressed=Object.create(null);
const PRESS_KEYS={ ' ':'dash', shift:'dash', e:'ult', f:'ult', r:'wult', q:'next', tab:'next', '1':'slot0', '2':'slot1', '3':'slot2' };
window.addEventListener('keydown',e=>{ const k=e.key.toLowerCase(); keys[k]=true;
  if(!e.repeat&&PRESS_KEYS[k]) pressed[PRESS_KEYS[k]]=true;
  if(['arrowup','arrowdown','arrowleft','arrowright',' ','tab'].includes(k)) e.preventDefault(); });
window.addEventListener('keyup',e=>{ keys[e.key.toLowerCase()]=false; });
function takePress(name){ if(pressed[name]){ pressed[name]=false; return true; } return false; }
function pushPress(name){ pressed[name]=true; }

/* 桌面：鼠标左键放大招（雷能满时），右键冲刺 */
canvas.addEventListener('mousedown',e=>{ if(game.state!=='playing')return;
  if(e.button===0) pressed.ult=true; else if(e.button===2) pressed.dash=true; });
canvas.addEventListener('contextmenu',e=>e.preventDefault());

const joy={active:false,id:null,ox:0,oy:0,dx:0,dy:0};
canvas.addEventListener('touchstart',e=>{ if(game.state!=='playing')return;
  for(const t of e.changedTouches){ if(joy.active)continue; joy.active=true; joy.id=t.identifier; joy.ox=t.clientX; joy.oy=t.clientY; joy.dx=0; joy.dy=0; } },{passive:true});
canvas.addEventListener('touchmove',e=>{ for(const t of e.changedTouches){ if(t.identifier!==joy.id)continue;
  const r=60; let dx=t.clientX-joy.ox, dy=t.clientY-joy.oy; const d=Math.hypot(dx,dy);
  if(d>r){dx=dx/d*r;dy=dy/d*r;} joy.dx=dx; joy.dy=dy; } e.preventDefault(); },{passive:false});
canvas.addEventListener('touchend',e=>{ for(const t of e.changedTouches){ if(t.identifier===joy.id){joy.active=false;joy.id=null;joy.dx=0;joy.dy=0;} } },{passive:true});
function clearInput(){
  for(const k of Object.keys(keys))delete keys[k];
  for(const k of Object.keys(pressed))delete pressed[k];
  joy.active=false; joy.id=null; joy.dx=0; joy.dy=0;
}
canvas.addEventListener('touchcancel',clearInput,{passive:true});
window.addEventListener('blur',clearInput);

function getMove(){ let x=0,y=0;
  if(keys['a']||keys['arrowleft'])x-=1; if(keys['d']||keys['arrowright'])x+=1;
  if(keys['w']||keys['arrowup'])y-=1; if(keys['s']||keys['arrowdown'])y+=1;
  if(joy.active){ const m=Math.hypot(joy.dx,joy.dy); if(m>8){x+=joy.dx/60;y+=joy.dy/60;} }
  const m=Math.hypot(x,y); if(m>1){x/=m;y/=m;} return {x,y}; }
