/* 主角步行姿态：手动驱动位移让 FX.moving 判定为移动，展示前倾、交替抬腿与摆臂 */
resetGame(1);
for(let i=0;i<10;i++) update(0.05);
enemies.length=0; orbs.length=0; dashTrails.length=0;
player.dir='right'; player.face=1;
for(let i=0;i<14;i++){ player.x+=3.2; update(0.016); }
view.x=player.x-W/2; view.y=player.y-H/2+40;
render();
