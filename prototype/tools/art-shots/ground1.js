/* 卧室场景：地板、装饰与障碍物，主角移开视角 */
resetGame(1);
for(let i=0;i<10;i++) update(0.05);
enemies.length=0; orbs.length=0;
player.x=5600; player.y=6200;
view.x=player.x-W/2; view.y=player.y-H/2;
render();
