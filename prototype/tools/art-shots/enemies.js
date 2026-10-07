/* 16 种普通蚊全家福：上下两排摆开，主角移到画面上方 */
resetGame(1);
for(let i=0;i<10;i++) update(0.05);
enemies.length=0; orbs.length=0;
const types=['culex','aedes','anopheles','toxin','crane','bomber','blood','splitter','mother','stealth','diver','virus','leech','caller','armored','jammer'];
player.x=6000; player.y=5780;
types.forEach((t,i)=>{
  const e=spawnEnemy(t,false,5450+(i%8)*140,5920+Math.floor(i/8)*150);
  e.spawnT=0;
});
view.x=player.x-W/2; view.y=player.y-H/2+40;
render();
