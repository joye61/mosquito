/* 截图预览辅助：由 tools/shot.mjs 在运行脚本前自动注入，脚本里直接用 PV.xxx。
   PV.zoom(z, cx, cy)  把世界相机放大 z 倍并对准世界点 (cx, cy)（缺省对准玩家）；z=1 恢复。
   PV.clean()          隐藏整屏 HUD / 横幅 / 提示等全部 DOM 与屏幕层，只留世界画面。
   PV.calm()           让武器不再自动开火（用于观察静态模型）；开火动作请手动设置 player.atkT / atkId / atkAng。
   PV.enemy(type, dx, dy, opts)  在玩家附近 (dx, dy) 处放一只蚊子（跳过出生动画），返回该实体。
   PV.king(i, dx, dy)  放第 i 只蚊王（0 起）。
   PV.reset(stage, weapon)  重开一局并清场、跑几帧让相机就位。
   PV.step(n, dt)      推进 n 步逻辑（默认 dt=1/60）。
   PV.shot()           render + app.render，刷新画面。 */
window.PV = {
  Z:1, cx:null, cy:null, hold:null, _on:false,
  install(){
    if(PV._on) return; PV._on=true;
    const orig=window.renderScene;
    window.renderScene=function(){
      orig();
      if(PV.hold) PV.hold();
      if(PV.Z!==1||PV.cx!==null){
        const z=PV.Z, cx=PV.cx===null?view.x+W/2:PV.cx, cy=PV.cy===null?view.y+H/2:PV.cy;
        scene.world.scale.set(z); scene.world.position.set(W/2-cx*z,H/2-cy*z);
      }
    };
  },
  zoom(z,cx=null,cy=null){ PV.install(); PV.Z=z; PV.cx=cx; PV.cy=cy; },
  clean(){
    scene.layers.screen.container.visible=false;
    const st=document.createElement('style'); st.textContent='body>*:not(#game){display:none!important}'; document.head.appendChild(st);
  },
  reset(stage=1,weapon){
    resetGame(stage,weapon); PV.step(20); enemies.length=0; orbs.length=0; game.telegraphs=[]; game.tideEvents=[];
    game.phase='hunt'; game.waveState='active';
  },
  calm(){ game.equipT=1e9; },
  enemy(type,dx=0,dy=0,opts){ const e=spawnEnemy(type,false,player.x+dx,player.y+dy); e.spawnT=0; e.speed=0; if(opts) Object.assign(e,opts); return e; },
  king(i=0,dx=0,dy=0){ const k=KINGS[i]; const e=makeKing(k,{x:player.x+dx,y:player.y+dy,r:k.r,hp:k.hp,dmg:k.dmg}); enemies.push(e); return e; },
  step(n=1,dt=1/60){ for(let i=0;i<n;i++) update(dt); },
  shot(){ render(); app.render(); },
};
