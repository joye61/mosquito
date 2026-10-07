/* 主角冲刺特写：向右冲刺中段，形变 + 剪影拖影 + 速度线 */
resetGame(1);
for(let i=0;i<10;i++) update(0.05);
enemies.length=0; orbs.length=0; dashTrails.length=0;
player.dashT=0.12; player.dashVx=210/0.17; player.dashVy=0; player.dashHit=new Set();
for(let i=0;i<2;i++) update(0.016);
view.x=player.x-W/2; view.y=player.y-H/2+40;
render();
