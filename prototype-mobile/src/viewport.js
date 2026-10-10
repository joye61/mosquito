'use strict';
/* 逻辑短边为 720，完整战场等比显示。单局固定尺寸，旋转不会改变正在结算的大招和蚊王场地。 */
const MOBILE_VIEW = { width:0, height:0, locked:false };
function mobileViewport() {
  const rect=document.getElementById('battlefield').getBoundingClientRect();
  const cw=Math.max(1,rect.width), ch=Math.max(1,rect.height);
  if(!MOBILE_VIEW.locked||!MOBILE_VIEW.width){
    const ratio=Math.max(.5,Math.min(2,cw/ch));
    MOBILE_VIEW.width=ratio>=1?Math.round(720*ratio):720;
    MOBILE_VIEW.height=ratio>=1?720:Math.round(720/ratio);
  }
  const scale=Math.min(cw/MOBILE_VIEW.width,ch/MOBILE_VIEW.height);
  return { width:MOBILE_VIEW.width, height:MOBILE_VIEW.height,
    cssWidth:MOBILE_VIEW.width*scale, cssHeight:MOBILE_VIEW.height*scale,
    resolution:Math.min(1.5,Math.max(.5,(window.devicePixelRatio||1)*scale)) };
}
window.GAME_PRESENTATION={ viewport:mobileViewport, recordKey:'mz_mobile_records_stages', hideMinimap:true, domJoystick:true };
window.MOBILE_PAUSED=false;
