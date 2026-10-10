'use strict';
/* 只在调度边界冻结时间，不引入新的游戏状态，也不运行菜单演示或延迟特效。 */
let mobileHushRemaining=0;
function mobilePause(){
  if(window.MOBILE_PAUSED)return;
  window.MOBILE_PAUSED=true;
  clearInput(); mobileHushRemaining=Math.max(0,sound.hushUntil-performance.now()/1000); sound.stop();
  document.body.classList.add('mobile-paused');
}
function mobileResume(){
  if(document.hidden)return;
  clearInput();
  sound.hushUntil=performance.now()/1000+mobileHushRemaining;
  sound.suspended=false; sound.unlock();
  last=performance.now(); window.MOBILE_PAUSED=false;
  document.body.classList.remove('mobile-paused');
}
const mobileBaseLoop=loop;
loop=function(now){
  if(window.MOBILE_PAUSED||document.hidden){last=now;return;}
  mobileBaseLoop(now);
};
const mobileBaseReset=resetGame;
resetGame=function(...args){
  MOBILE_VIEW.locked=false; resize(); MOBILE_VIEW.locked=true;
  window.MOBILE_PAUSED=false; mobileHushRemaining=0;
  document.body.classList.remove('mobile-paused');
  last=performance.now(); mobileBaseReset(...args);
};
function mobileInterrupt(reason){
  clearInput();
  if(game.state==='playing'){
    mobilePause();
    if(!MobileUI.isOpen()) MobileUI.openPause(reason);
  }
}
document.addEventListener('visibilitychange',()=>{ if(document.hidden)mobileInterrupt('已切到后台，准备好后继续'); });
window.addEventListener('blur',()=>mobileInterrupt('已暂停，准备好后继续'));
window.addEventListener('pagehide',()=>mobileInterrupt('页面已离开，准备好后继续'));
let mobilePortrait=window.innerHeight>=window.innerWidth;
window.addEventListener('resize',()=>{
  const next=window.innerHeight>=window.innerWidth;
  if(next!==mobilePortrait){mobilePortrait=next;mobileInterrupt('屏幕方向已改变，战场尺寸保持不变');}
});
new ResizeObserver(()=>resize()).observe(document.getElementById('battlefield'));
window.visualViewport?.addEventListener('resize',()=>resize());
