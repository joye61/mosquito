/* 大蚊首领冲刺特写：沿水平方向拉伸 + 身后方块拖影 */
resetGame(1);
for(let i=0;i<10;i++) update(0.05);
enemies.length=0; orbs.length=0;
const k=KINGS[0];
const king=makeKing(k,{x:6000,y:6000,r:k.r,hp:k.hp,dmg:k.dmg});
king.ai.state='idle'; king.ai.introT=1; king.ai.dash={vx:920,vy:0};
enemies.push(king);
player.x=6000; player.y=5760;
view.x=player.x-W/2; view.y=player.y-H/2+20;
render();
