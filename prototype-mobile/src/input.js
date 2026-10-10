'use strict';
/* 双指独立：摇杆只认自己的 pointerId，技能不会接管移动触点。所有动作仍由共享玩家逻辑消费。 */
const keys=Object.create(null), pressed=Object.create(null);
const joy={active:false,id:null,ox:0,oy:0,dx:0,dy:0};
const PRESS_KEYS={ ' ':'dash',shift:'dash',e:'ult',f:'ult',r:'wult' };
const pad=document.getElementById('joyPad'), stick=document.getElementById('joyStick');
const mobileInputAllowed=()=>game.state==='playing'&&!window.MOBILE_PAUSED&&!document.hidden;
function takePress(name){ const value=!!pressed[name]; delete pressed[name]; return value; }
function pushPress(name){ if(mobileInputAllowed()) pressed[name]=true; }
function clearInput(){
  for(const key of Object.keys(keys)) delete keys[key];
  for(const key of Object.keys(pressed)) delete pressed[key];
  clearJoystick();
}
function clearJoystick(){
  const id=joy.id;
  joy.active=false; joy.id=null; joy.dx=0; joy.dy=0;
  if(id!==null&&pad.hasPointerCapture?.(id)) pad.releasePointerCapture(id);
  stick.style.transform='translate(0px, 0px)'; pad.classList.remove('active');
}
function moveStick(e){
  if(e.pointerId!==joy.id) return;
  const radius=Math.max(24,Math.min(pad.clientWidth,pad.clientHeight)*.3);
  const dx=e.clientX-joy.ox, dy=e.clientY-joy.oy, len=Math.hypot(dx,dy), factor=Math.min(1,radius/Math.max(1,len));
  const x=dx*factor,y=dy*factor;
  joy.dx=x/radius*60; joy.dy=y/radius*60;
  stick.style.transform=`translate(${x}px, ${y}px)`;
}
pad.addEventListener('pointerdown',e=>{
  if(!mobileInputAllowed()||joy.active||e.button>0) return;
  e.preventDefault();
  joy.active=true; joy.id=e.pointerId; joy.ox=e.clientX; joy.oy=e.clientY;
  joy.dx=0; joy.dy=0; pad.setPointerCapture(e.pointerId); pad.classList.add('active'); sound.unlock();
});
pad.addEventListener('pointermove',e=>{ if(e.pointerId===joy.id){e.preventDefault();moveStick(e);} });
function releaseStick(e){ if(e.pointerId===joy.id) clearJoystick(); }
pad.addEventListener('pointerup',releaseStick);
pad.addEventListener('pointercancel',releaseStick);
pad.addEventListener('lostpointercapture',releaseStick);
for(const [id,action] of [['btnDash','dash'],['btnUlt','ult'],['btnWUlt','wult']]){
  const button=document.getElementById(id);
  button.addEventListener('pointerdown',e=>{ if(e.button>0)return; e.preventDefault(); sound.unlock(); pushPress(action); });
  /* 键盘与读屏激活会发 detail=0 的 click，触屏 click 不重复入队。 */
  button.addEventListener('click',e=>{if(e.detail===0)pushPress(action);});
}
window.addEventListener('keydown',e=>{
  if(!mobileInputAllowed()||/INPUT|TEXTAREA|SELECT|BUTTON/.test(e.target?.tagName||''))return;
  const k=e.key.toLowerCase(); keys[k]=true;
  if(!e.repeat&&PRESS_KEYS[k])pushPress(PRESS_KEYS[k]);
  if(['arrowup','arrowdown','arrowleft','arrowright',' '].includes(k))e.preventDefault();
});
window.addEventListener('keyup',e=>{delete keys[e.key.toLowerCase()];});
window.addEventListener('blur',clearInput);
function getMove(){
  if(!mobileInputAllowed())return {x:0,y:0};
  let x=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0);
  let y=(keys.s||keys.arrowdown?1:0)-(keys.w||keys.arrowup?1:0);
  if(joy.active&&Math.hypot(joy.dx,joy.dy)>8){x+=joy.dx/60;y+=joy.dy/60;}
  const magnitude=Math.hypot(x,y); if(magnitude>1){x/=magnitude;y/=magnitude;}
  return {x,y};
}
