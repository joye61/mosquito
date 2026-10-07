/* 主角待机特写：清场后把视角对准主角 */
resetGame(1);
for(let i=0;i<10;i++) update(0.05);
enemies.length=0; orbs.length=0; dashTrails.length=0;
view.x=player.x-W/2; view.y=player.y-H/2+40;
render();
