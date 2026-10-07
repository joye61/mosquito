/* 视觉精修 QA：无头浏览器里摆出关键状态，用像素采样量化验证角色与形变（截图无法自动断言，量化最稳）。
   由 node tools/shot.mjs --file tools/visual-qa.js 执行，返回 JSON。
   注意：app.renderer.extract.canvas(scene.world) 的画布坐标 = 世界坐标。 */
const stat={};
const isBlue=(r,g,b)=>b>r+35&&b>110&&g>60;
const isSkin=(r,g,b)=>r>215&&g>175&&b>120&&b<215;
const isRed=(r,g,b)=>r>170&&r>g+60&&r>b+60;
function region(w,h){
  const cnv=app.renderer.extract.canvas(scene.world);
  const ctx=cnv.getContext('2d');
  const img=ctx.getImageData(Math.max(0,player.x-w/2),Math.max(0,player.y-h+6),w,h).data;
  const s={blue:0,skin:0,red:0,count:w*h};
  for(let i=0;i<img.length;i+=4){
    const r=img[i],g=img[i+1],b=img[i+2];
    if(isBlue(r,g,b))s.blue++;
    if(isSkin(r,g,b))s.skin++;
    if(isRed(r,g,b))s.red++;
  }
  return s;
}
function spanX(){
  const cnv=app.renderer.extract.canvas(scene.world);
  const ctx=cnv.getContext('2d');
  const img=ctx.getImageData(Math.max(0,player.x-70),Math.max(0,player.y-60),140,90).data;
  let span=0;
  for(let x=0;x<140;x++){
    let hit=false;
    for(let y=0;y<90&&!hit;y++){
      const i=(y*140+x)*4;
      if(isBlue(img[i],img[i+1],img[i+2])||isSkin(img[i],img[i+1],img[i+2])||isRed(img[i],img[i+1],img[i+2])) hit=true;
    }
    if(hit) span++;
  }
  return span;
}
function faceSkin(){
  /* 头部区域（player.y-40..player.y-6）内的肤色像素：验证五官没有被残影/头发完全遮死 */
  const cnv=app.renderer.extract.canvas(scene.world);
  const ctx=cnv.getContext('2d');
  const img=ctx.getImageData(Math.max(0,player.x-40),Math.max(0,player.y-40),80,34).data;
  let s=0;
  for(let i=0;i<img.length;i+=4){
    const r=img[i],g=img[i+1],b=img[i+2];
    if(isSkin(r,g,b))s++;
  }
  return s;
}
resetGame(1);
for(let i=0;i<30;i++) update(0.05);
enemies.length=0; orbs.length=0; dashTrails.length=0;
render(); app.render();
stat.idle=region(64,72);
stat.idleSpanX=spanX();
stat.idleFaceSkin=faceSkin();
/* 冲刺（向右）：身体沿水平拉长、垂直压扁 → 着色像素的水平跨度应明显大于待机 */
player.dashT=0.17; player.dashVx=210/0.17; player.dashVy=0; player.dashHit=new Set();
update(0.02); render(); app.render();
stat.dashSpanX=spanX();
stat.dash=region(64,72);
stat.dashFaceSkin=faceSkin();
player.dashT=0; dashTrails.length=0;
/* 俯冲蚊蓄力 + 俯冲：diveWarn 压缩、dive 拉伸，确认绘制无回归 */
const dv=spawnEnemy('diver',false,player.x+100,player.y+60);
dv.diveWarn=.3; dv.diveAng=Math.atan2(player.y-dv.y,player.x-dv.x);
update(0.02); render(); app.render();
stat.diverWarnCells=BLK.cells;
dv.diveWarn=0; dv.dive={vx:Math.cos(dv.diveAng)*270,vy:Math.sin(dv.diveAng)*270,t:.3};
update(0.02); render(); app.render();
stat.diverDiveCells=BLK.cells;
dv.dive=null; enemies.length=0;
/* 蚊王冲刺：大蚊首领 dash 拉伸 + 拖影 */
const k=KINGS[0];
const king=makeKing(k,{x:player.x+140,y:player.y,r:k.r,hp:k.hp,dmg:k.dmg});
king.ai.state='idle'; king.ai.dash={vx:920,vy:0};
enemies.push(king);
update(0.02); render(); app.render();
stat.bossDashCells=BLK.cells;
stat.budget=BLK.budget;
stat.maxCells=BLK.cells;
return stat;
