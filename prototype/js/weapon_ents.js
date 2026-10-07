'use strict';
/* 武器实体的逐帧更新（弹体 / 冰环 / 毒云 / 舌头 / 火龙 / 蝙蝠 / 爆竹 / 激光 / 电网 / 电球 / 法阵 / 场域） */

/* ---------- 弹体：蜻蜓 / 气团 / 母弹 / 蛛网 / 雷符 / 毒雾罐 ---------- */
function updateProjectiles(dt){
  for(let i=projectiles.length-1;i>=0;i--){
    const p=projectiles[i];
    if(p.type==='dragonNest'){ updateDragonNest(p,i,dt); continue; }
    if(p.type==='block'||p.type==='blockfrag'){ updateBlockShot(p,i,dt); continue; }
    if(p.type==='gust'){ updateGust(p,i,dt); continue; }
    if(p.type==='cluster'){ updateCluster(p,i,dt); continue; }
    if(p.type==='clusterlet'){ updateClusterlet(p,i,dt); continue; }
    if(p.type==='webnet'){ updateWebnet(p,i,dt); continue; }
    if(p.type==='firework'){ updateFirework(p,i,dt); continue; }
    if(p.type==='crackerdragon'){ updateCrackerDragon(p,i,dt); continue; }
    if(p.type==='talisman'){ updateTalisman(p,i,dt); continue; }
    if(p.type==='canister'){ updateCanister(p,i,dt); continue; }
    p.life-=dt;
    if(p.formT>0&&p.leaderRef){
      p.formT-=dt;
      if(!projectiles.includes(p.leaderRef)) p.formT=0;
      else{
        const la=Math.atan2(p.leaderRef.vy||0,p.leaderRef.vx||1), spread=p.squadSpread||42, back=14+p.formRow*12;
        const side=p.formSide*spread*(.18+.12*Math.min(4,p.formRow));
        p.x=p.leaderRef.x-Math.cos(la)*back-Math.sin(la)*side;
        p.y=p.leaderRef.y-Math.sin(la)*back+Math.cos(la)*side;
        p.vx=p.leaderRef.vx; p.vy=p.leaderRef.vy; p.target=p.leaderRef.target||p.target;
        if(p.life<=0) projectiles.splice(i,1);
        continue;
      }
    }
    if(p.orbitT>0){
      p.orbitT-=dt; p.oang+=dt*7.5; p.x=player.x+Math.cos(p.oang)*p.orad; p.y=player.y+Math.sin(p.oang)*p.orad*.8;
      if(p.life<=0) projectiles.splice(i,1);
      continue; }
    const ox=p.x, oy=p.y;
    if(p.homing){ if(!p.target||!enemies.includes(p.target)) p.target=nearestTo(p.x,p.y,99999);
      if(p.target){ const ang=Math.atan2(p.target.y-p.y,p.target.x-p.x); const cur=Math.atan2(p.vy,p.vx);
        let diff=ang-cur; while(diff>Math.PI)diff-=TAU; while(diff<-Math.PI)diff+=TAU;
        const nc=cur+clamp(diff,-p.turn*dt,p.turn*dt); p.vx=Math.cos(nc)*p.speed; p.vy=Math.sin(nc)*p.speed; } }
    p.x+=p.vx*dt; p.y+=p.vy*dt;
    if(p.wingTrail){
      p.trailCd=(p.trailCd||0)-dt;
      if(p.trailCd<=0&&Math.hypot(p.x-ox,p.y-oy)>6){
        p.trailCd=.085;
        let hits=0;
        for(const e of enemies){
          if(game.time-(p.trailHits.get(e)||-9)<.14) continue;
          if(segDist(e.x,e.y,ox,oy,p.x,p.y)<Math.max(10,p.size*.55)+e.r){
            p.trailHits.set(e,game.time); hurtEnemy(e,p.dmg*.22,false,false); hits++;
          }
        }
        if(hits&&typeof fxDragonWingTrail==='function') fxDragonWingTrail((ox+p.x)/2,(oy+p.y)/2,Math.hypot(p.x-ox,p.y-oy),p.size*.65);
      }
    }
    let hit=false;
    for(const e of enemies){ if(p.hitSet&&p.hitSet.has(e))continue;
      if(dist(p,e)<p.r+e.r){ const crit=hurtEnemy(e,p.dmg,p.canCrit);
      sound.play(p.hitSound||'enemyHit');
      explosion(e.x,e.y,crit?'#ffd54f':p.boom,(crit?1.3:0.55)+(p.size?p.size*0.06:0)); sprayBlood(e);
      if(p.burn && enemies.includes(e)) igniteEnemy(e,p.burn.dur,p.burn.dps);
      if(p.explode){ for(const n of [...enemies]) if(n!==e&&Math.hypot(n.x-p.x,n.y-p.y)<p.explode+n.r) hurtEnemy(n,p.dmg*.6,false,false); fxBatPing(p.x,p.y,p.explode,'#4fc3f7'); }
      if(p.pierce>0&&p.hitSet){ p.pierce--; p.hitSet.add(e); continue; }
      hit=true; break; } }
    if(hit||p.life<=0||outsideWorld(p,40)) projectiles.splice(i,1);
  }
}
function updateDragonNest(p,i,dt){
  const s=p.s; p.age+=dt; p.life-=dt;
  p.orbitA+=dt*(s.spiral?1.7:1.1);
  const bob=Math.sin(p.age*3.4+p.seed)*10;
  p.x=player.x+Math.cos(p.orbitA)*p.orbitR;
  p.y=player.y-56+Math.sin(p.orbitA*.9)*p.orbitR*.42+bob;
  if(!p.target||!enemies.includes(p.target)) p.target=nearestTo(p.x,p.y,99999);
  p.spawnT-=dt;
  if(p.spawnT<=0&&projectiles.length<420){
    p.spawnT=s.nestRate;
    const list=nearestList(99999), live=projectiles.filter(q=>q.dragonfly&&q.type!=='dragonNest').length, burst=Math.min(s.spawnBurst,Math.max(2,Math.floor(s.count/10)));
    for(let k=0;k<burst&&projectiles.length<420&&live+k<96;k++){
      const t=list.length?list[(Math.floor(p.age*19)+k)%list.length]:p.target, a=t?angOf(p,t):p.orbitA+k*TAU/Math.max(1,burst);
      const q=spawnDragonflyShot(s,t,a,{src:p,size:Math.max(6,s.size*.68),r:Math.max(6,s.size*.62),life:2.7,wingTrail:true,pierce:Math.max(1,s.pierce-1),speed:s.speed*1.04});
      if(s.spiral){ q.orbitT=.22+k*.03; q.oang=a+k*.28; q.orad=48+(k%4)*10; q.life+=q.orbitT; }
      projectiles.push(q);
    }
  }
  if(s.ringShock){
    p.pulseT-=dt;
    if(p.pulseT<=0){
      p.pulseT=1.04;
      if(typeof fxDragonPulse==='function') fxDragonPulse(p.x,p.y,s.ringR);
      for(const e of [...enemies]) if(Math.hypot(e.x-p.x,e.y-p.y)<s.ringR+e.r) hurtEnemy(e,s.dmg*.65,false,false);
    }
  }
  if(p.life<=0){
    if(s.ringShock&&typeof fxDragonPulse==='function') fxDragonPulse(p.x,p.y,Math.min(280,s.ringR*.74));
    projectiles.splice(i,1);
  }
}
function updateGust(p,i,dt){
  p.life-=dt;
  if(p.form==='eye'||p.form==='cataclysm'){
    p.x=player.x; p.y=player.y;
    p.r=Math.min(p.maxR||p.r,p.r+((p.form==='cataclysm'?(p.expand||620):220))*dt);
    if(!p.hits)p.hits=new Map();
    for(const e of enemies){
      const d=Math.hypot(e.x-p.x,e.y-p.y)||1;
      if(d>=p.r+e.r) continue;
      if(game.time-(p.hits.get(e)||-9)>.18){ p.hits.set(e,game.time); hurtEnemy(e,(p.tick||p.dmg)*.18,p.canCrit,true); }
      const force=(d<(p.coreR||0)?-(p.suck||0):(p.push||0))*dt*kb(e);
      const tang=(p.form==='eye'?.55:.28)*(p.push||0)*dt*kb(e);
      e.x+=((e.x-p.x)/d)*force + (-(e.y-p.y)/d)*tang;
      e.y+=((e.y-p.y)/d)*force + (((e.x-p.x)/d)*tang);
    }
    if(p.life<=0){ fxWindBurst(p.x,p.y,p.r,p.form==='cataclysm'); projectiles.splice(i,1); }
    return;
  }
  if(p.form==='tornado'){
    p.spin=(p.spin||0)+dt*9*(p.dir||1);
    if(p.tx!==undefined){
      const ta=Math.atan2(p.ty-p.y,p.tx-p.x), cur=Math.atan2(p.vy,p.vx), na=cur+clamp(angDiff(cur,ta),-1.7*dt,1.7*dt);
      const sp=Math.hypot(p.vx,p.vy)||150; p.vx=Math.cos(na)*sp; p.vy=Math.sin(na)*sp;
    }
    p.x+=p.vx*dt; p.y+=p.vy*dt;
    if(!p.hits)p.hits=new Map();
    for(const e of enemies){
      const d=Math.hypot(e.x-p.x,e.y-p.y)||1;
      if(d>=p.r+e.r) continue;
      if(game.time-(p.hits.get(e)||-9)>.22){ p.hits.set(e,game.time); hurtEnemy(e,(p.tick||p.dmg)*.22,p.canCrit,true); }
      const spin=(p.push||260)*.18*dt*kb(e), suck=(p.suck||0)*dt*kb(e);
      e.x+=(-(e.y-p.y)/d)*spin + ((p.x-e.x)/d)*suck;
      e.y+=(((e.x-p.x)/d)*spin) + ((p.y-e.y)/d)*suck;
    }
    if(outsideWorld(p,-50)||p.life<=0){ fxWindBurst(p.x,p.y,p.r,false); projectiles.splice(i,1); }
    return;
  }
  p.x+=p.vx*dt; p.y+=p.vy*dt;
  if(!p.hits)p.hits=new Map();
  for(const e of enemies){
    if(dist(p,e)<p.r+e.r){
      const gap=p.form==='blade'?.16:.4;
      if(game.time-(p.hits.get(e)||-9)>gap){ p.hits.set(e,game.time); const crit=hurtEnemy(e,p.dmg,p.canCrit,true); sound.play('sonic'); explosion(e.x,e.y,crit?'#ffd54f':'#b3e5fc',p.form==='blade'?.5:.7); sprayBlood(e); }
      const a=Math.atan2(e.y-p.y,e.x-p.x),force=(p.push||260)*dt*kb(e);
      e.x+=Math.cos(a)*force; e.y+=Math.sin(a)*force;
    }
  }
  if(outsideWorld(p,-30)){ explosion(p.x,p.y,'#b3e5fc',1.5); projectiles.splice(i,1); return; }
  if(p.life<=0){ explosion(p.x,p.y,'#b3e5fc',1.3); projectiles.splice(i,1); }
}
function updateCluster(p,i,dt){
  if(p.form==='bomber'){
    const a=Math.atan2(p.ty-p.y,p.tx-p.x);
    p.x+=Math.cos(a)*300*dt; p.y+=Math.sin(a)*300*dt; p.life-=dt; p.dropT-=dt;
    if(p.dropT<=0&&p.count>0){ p.dropT=.09; p.count--;
      projectiles.push({type:'clusterlet', x:p.x+rnd(-16,16),y:p.y+rnd(-12,12), dmg:p.dmg, life:p.linger+rnd(.2,.6), canCrit:p.canCrit, sub:p.sub, knock:p.knock, mine:true, chain:p.chain, rot:rnd(0,TAU), form:'bomber'}); }
    if(p.life<=0||p.count<=0){ fxClusterBurst(p.x,p.y,p.sub*.55,'bomber'); projectiles.splice(i,1); }
    return;
  }
  if(p.form==='nuke'){
    if(!p.armed){
      const a=Math.atan2(p.ty-p.y,p.tx-p.x); p.x+=Math.cos(a)*240*dt; p.y+=Math.sin(a)*240*dt; p.life-=dt;
      if(Math.hypot(p.tx-p.x,p.ty-p.y)<18||p.life<=0){ p.armed=true; p.arm=.85; p.x=p.tx; p.y=p.ty; }
      return;
    }
    p.arm-=dt; p.size=Math.min(26,(p.size||10)+dt*10);
    if(p.arm<=0){
      sound.play('boom'); fxClusterBurst(p.x,p.y,p.sub,'nuke');
      for(const e of [...enemies]) if(dist(p,e)<p.sub+e.r){ hurtEnemy(e,p.dmg*4,true); if(p.knock&&enemies.includes(e)){ const aa=Math.atan2(e.y-p.y,e.x-p.x); e.x+=Math.cos(aa)*52*kb(e); e.y+=Math.sin(aa)*52*kb(e); } }
      for(let k=0;k<6;k++){ const aa=k*TAU/6; blasts.push({x:p.x+Math.cos(aa)*p.sub*.32,y:p.y+Math.sin(aa)*p.sub*.24,t:.08+k*.04,r:p.sub*.42,dmg:p.dmg*1.2,big:true,s:{},a:aa,star:true}); }
      projectiles.splice(i,1);
    }
    return;
  }
  const a=Math.atan2(p.ty-p.y,p.tx-p.x);
  p.x+=Math.cos(a)*360*dt; p.y+=Math.sin(a)*360*dt; p.life-=dt;
  if(Math.hypot(p.tx-p.x,p.ty-p.y)<22 || p.life<=0){
    sound.play('boom');
    fxClusterBurst(p.x,p.y,p.sub*.65,p.form||'burst');
    if(p.form==='minefield'||p.form==='hell'){
      for(let j=0;j<p.count;j++){ const aa=rnd(0,TAU), rr=rnd(18,p.spread||p.sub), mx=p.x+Math.cos(aa)*rr, my=p.y+Math.sin(aa)*rr*.82;
        projectiles.push({type:'clusterlet', x:mx,y:my, dmg:p.dmg, life:p.linger+rnd(.15,.9), canCrit:p.canCrit, sub:p.sub, knock:p.knock, mine:true, chain:p.chain, rot:rnd(0,TAU), form:p.form}); }
    }else{
      for(let j=0;j<p.count;j++){ const aa=rnd(0,TAU), sp=rnd(60,220);
        projectiles.push({type:'clusterlet', x:p.x,y:p.y, vx:Math.cos(aa)*sp, vy:Math.sin(aa)*sp,
          dmg:p.dmg, life:rnd(.35,.8), canCrit:p.canCrit, sub:p.sub, knock:p.knock, chain:p.chain, form:p.form}); }
    }
    projectiles.splice(i,1);
  }
}
function updateClusterlet(p,i,dt){
  if(p.mine){
    p.life-=dt; p.rot=(p.rot||0)+dt*4;
    const armed=p.life<=(p.form==='hell'?1.6:1.2)||p.form==='bomber';
    const near=armed&&enemies.some(e=>Math.hypot(e.x-p.x,e.y-p.y)<p.sub*.45+e.r);
    if(p.life<=0||near){
      sound.play('miniBoom');
      fxClusterBurst(p.x,p.y,p.sub,p.form||'mine');
      for(const e of [...enemies]) if(dist(p,e)<p.sub+e.r){ hurtEnemy(e,p.dmg,p.canCrit); if(p.knock&&enemies.includes(e)){ const a=Math.atan2(e.y-p.y,e.x-p.x); e.x+=Math.cos(a)*34*kb(e); e.y+=Math.sin(a)*34*kb(e); } }
      if(p.chain) for(const q of projectiles) if(q!==p&&q.type==='clusterlet'&&q.mine&&Math.hypot(q.x-p.x,q.y-p.y)<(p.sub*(1+.35*p.chain))) q.life=Math.min(q.life,.08+.05*p.chain);
      projectiles.splice(i,1);
    }
    return;
  }
  p.x+=p.vx*dt; p.y+=p.vy*dt; p.life-=dt;
  if(p.life<=0){
    sound.play('miniBoom');
    fxClusterBurst(p.x,p.y,p.sub,p.form||'burst');
    for(const e of [...enemies]){ if(dist(p,e)<p.sub+e.r){ hurtEnemy(e,p.dmg,p.canCrit);
      if(p.knock&&enemies.includes(e)){ const a=Math.atan2(e.y-p.y,e.x-p.x); e.x+=Math.cos(a)*34*kb(e); e.y+=Math.sin(a)*34*kb(e); } } }
    if(p.chain) for(let k=0;k<p.chain;k++){ const aa=rnd(0,TAU), rr=p.sub*(.45+.18*k); blasts.push({x:p.x+Math.cos(aa)*rr,y:p.y+Math.sin(aa)*rr*.85,t:.05+k*.04,r:p.sub*.55,dmg:p.dmg*.6,s:{},a:aa,star:true}); }
    projectiles.splice(i,1);
  }
}
function updateWebnet(p,i,dt){
  p.t+=dt; const f=Math.min(1,p.t/p.dur);
  p.x=p.sx+(p.tx-p.sx)*f; p.y=p.sy+(p.ty-p.sy)*f-Math.sin(f*Math.PI)*28;
  p.size=p.R*(.22+.5*f); p.rot+=p.spin*dt;
  if(f>=1){
    webNets.push({x:p.tx,y:p.ty,R:p.R,life:p.net,max:p.net,age:0,rot:p.rot,slow:p.slow,tick:p.tick,pull:p.pull,tickT:p.lace?.32:.4,dmg:p.dmg,form:p.form,brood:p.brood||0,lace:p.lace||0,stormR:p.stormR||0,slam:p.slam||0,giant:p.giant,spiderT:.18,leaps:[]});
    if(p.slam>0){
      fxWebTrap(p.tx,p.ty,p.slam,p.form);
      for(const e of [...enemies]) if(Math.hypot(e.x-p.tx,e.y-p.ty)<p.slam+e.r){ hurtEnemy(e,p.dmg*(p.giant?2.1:1.5),false,false); if(!e.king) e.webT=Math.max(e.webT||0,p.hold*.8); }
    }else fxWebTrap(p.tx,p.ty,p.R,p.form);
    for(const e of [...enemies]){ if(Math.hypot(e.x-p.tx,e.y-p.ty)<p.R+e.r*.5){
      if(!e.king) e.webT=Math.max(e.webT||0,p.hold); e.slowT=Math.max(e.slowT,p.hold); e.slow=Math.max(e.slow,p.slow);
      spawnParticle(e.x,e.y,'#f5f5f5',3,50); hurtEnemy(e,p.dmg,false); } }
    projectiles.splice(i,1);
  }
}
function updateFirework(p,i,dt){
  if(p.max===undefined) p.max=p.life;
  p.life-=dt; const f=clamp(1-p.life/p.max,0,1);
  p.x=p.sx+(p.tx-p.sx)*f; p.y=p.sy+(p.ty-p.sy)*f-Math.sin(f*Math.PI)*150;
  if(p.life<=0){
    fxFestivalBurst(p.tx,p.ty,p.r,p.style);
    for(let j=0;j<p.burst;j++){ const a=j*TAU/p.burst+rnd(-.12,.12), rr=rnd(p.r*.35,p.r*.95);
      blasts.push({x:p.tx+Math.cos(a)*rr,y:p.ty+Math.sin(a)*rr*.82,t:j*.03,r:p.r*(j%3===0?1.05:.72),dmg:p.dmg*(j%4===0?1.25:1),big:j%4===0,star:true,s:{},a}); }
    projectiles.splice(i,1);
  }
}
function updateCrackerDragon(p,i,dt){
  p.life-=dt; p.dropT-=dt;
  const t=nearestTo(p.x,p.y,520); if(t) p.ang+=clamp(angDiff(p.ang,angOf(p,t)),-2.8*dt,2.8*dt);
  p.x+=Math.cos(p.ang)*p.speed*dt; p.y+=Math.sin(p.ang)*p.speed*dt;
  p.body.unshift({x:p.x,y:p.y}); if(p.body.length>14) p.body.length=14;
  if(p.dropT<=0){ p.dropT=.07; blasts.push({x:p.x,y:p.y,t:.02,r:p.r,dmg:p.dmg,s:{},a:p.ang}); }
  for(const e of [...enemies]) if(Math.hypot(e.x-p.x,e.y-p.y)<p.r+e.r) hurtEnemy(e,p.dmg*.45,true);
  if(p.life<=0||outsideWorld(p,60)){
    fxFestivalBurst(p.x,p.y,p.r*1.2,'dragon');
    for(let k=0;k<6;k++){ const a=p.ang+k*TAU/6; blasts.push({x:p.x+Math.cos(a)*p.r*1.25,y:p.y+Math.sin(a)*p.r,t:.05+k*.04,r:p.r*1.05,dmg:p.dmg,big:k%2===0,s:{},a}); }
    projectiles.splice(i,1);
  }
}
function updateTalisman(p,i,dt){
  p.t+=dt; const f=Math.min(1,p.t/p.dur);
  p.x=p.sx+(p.tx-p.sx)*f; p.y=p.sy+(p.ty-p.sy)*f-Math.sin(f*Math.PI)*34; p.rot+=dt*16;
  if(f>=1){
    const s=p.s; arrays.push(makeArray(p.tx,p.ty,s.R,s.life,s,false));
    sound.play('thunder'); fxArraySeal(p.tx,p.ty,s.R);
    projectiles.splice(i,1);
  }
}
function updateCanister(p,i,dt){
  p.t+=dt; const f=Math.min(1,p.t/p.dur);
  p.x=p.sx+(p.tx-p.sx)*f; p.y=p.sy+(p.ty-p.sy)*f-Math.sin(f*Math.PI)*40; p.rot+=dt*12;
  if(f>=1){
    const s=p.s; spawnGasCloud(p.tx,p.ty,s.cloudR,s.cloudLife,s);
    sound.play('spray'); fxPoisonBurst(p.tx,p.ty,s.cloudR*.6);
    projectiles.splice(i,1);
  }
}

/* ---------- 寒冰新星 ---------- */
function frostApplyShell(e,s){
  if(e.king||!s.shell) return;
  const shell=s.dmg*Math.max(1.1,s.shellMul||1.2);
  e.frostShell=Math.max(e.frostShell||0,shell);
  e.frostShellMax=Math.max(e.frostShellMax||0,e.frostShell);
  e.frostShellAt=game.time;
}
function frostNovaCanHit(n,e){
  const dx=e.x-n.x, dy=e.y-n.y, d=Math.hypot(dx,dy);
  if(d>n.r+e.r||d<1) return false;
  const band=16+(n.s.spike?6:0)+e.r;
  if(n.shape==='spiral'||n.shape==='cage'){
    if(d>n.r+band) return false;
    const ang=Math.atan2(dy,dx), arms=Math.max(1,n.arms||2), base=n.seed+(d/Math.max(1,n.R))*(n.twist||1.6)*TAU;
    const slack=.24+band/Math.max(18,d);
    for(let j=0;j<arms;j++) if(Math.abs(angDiff(ang,base+j*TAU/arms))<slack) return true;
    return false;
  }
  if(n.shape==='bloom'){
    if(d>n.r+band) return false;
    const ang=Math.atan2(dy,dx), petals=Math.max(4,n.petals||6), arc=n.petalArc||.46, inner=n.r*.24;
    if(d<inner) return true;
    for(let j=0;j<petals;j++){
      const base=n.seed+j*TAU/petals+n.idx*.12, diff=Math.abs(angDiff(ang,base));
      if(diff<arc&&d<n.r*(.46+.62*(1-diff/arc))) return true;
    }
    return false;
  }
  return Math.abs(d-n.r)<band;
}
function frostNovaImpact(n,e){
  hurtEnemy(e,n.s.dmg*(n.s.spike?n.s.spikeMul:1),false,true,{x:n.x,y:n.y,kind:'nova',frost:true});
  if(n.s.spike&&Math.random()<.35) spawnParticle(e.x,e.y,'#e1f5fe',2,110);
  e.slowT=Math.max(e.slowT,1.6); e.slow=Math.max(e.slow,n.s.slow);
  if(!e.king&&Math.random()<n.s.freeze){
    e.frozen=Math.max(e.frozen,n.s.freezeDur);
    frostApplyShell(e,n.s);
    spawnParticle(e.x,e.y,'#b3e5fc',4,70);
  }else if(e.king) e.frostHit=.4;
  if(n.s.shatter&&(e.frozen>0||e.frostShell>0)&&n.s.chain>0&&game.time>(e.frostChainT||0)){
    e.frostChainT=game.time+.24;
    frostBurstAt(e.x,e.y,42+n.s.radius*.06,n.s.shatterDmg*.35,n.s.chain*.45,.6,false);
  }
}
function spawnFrostStrike(f,x,y,opt={}){
  if(!f.strikes) f.strikes=[];
  if(f.strikes.length>24) return;
  f.strikes.push({
    x,y,t:opt.t===undefined?.22:opt.t,life:opt.life===undefined?.72:opt.life,r:opt.r||Math.max(24,f.r*.22),dmg:opt.dmg||f.s.icicleDmg||f.s.dmg,
    freeze:opt.freeze===undefined?.35:opt.freeze,type:opt.type||'icicle',hit:false,ang:opt.ang||0,len:opt.len||0,width:opt.width||18,color:opt.color||'#dff4ff'
  });
}
function frostStrikeBurst(q,s){
  if(q.type==='breath'){
    const ex=q.x+Math.cos(q.ang)*q.len, ey=q.y+Math.sin(q.ang)*q.len;
    for(const e of [...enemies]) if(segDist(e.x,e.y,q.x,q.y,ex,ey)<q.width+e.r){
      hurtEnemy(e,q.dmg,false,false,{x:q.x,y:q.y,kind:'frost',frost:true});
      e.slowT=Math.max(e.slowT,.6); e.slow=Math.max(e.slow,s.slow);
      if(!e.king&&Math.random()<(q.freeze||.2)) e.frozen=Math.max(e.frozen,s.freezeDur*.6);
      else if(e.king) e.frostHit=.3;
    }
    fxShatter(q.x+Math.cos(q.ang)*q.len*.6,q.y+Math.sin(q.ang)*q.len*.6,Math.min(120,q.width*4));
    return;
  }
  frostBurstAt(q.x,q.y,q.r,q.dmg,q.freeze||.35,Math.max(.5,s.freezeDur*.55),q.type==='berg');
}
function updateNovas(dt){
  for(let i=novas.length-1;i>=0;i--){ const n=novas[i];
    if(n.delay>0){ n.delay-=dt; continue; }
    n.x=player.x; n.y=player.y; n.r+=n.s.speed*dt;
    for(const e of [...enemies]){ if(n.hit.has(e)||!frostNovaCanHit(n,e))continue; n.hit.add(e); frostNovaImpact(n,e); }
    if(n.r>=n.R) novas.splice(i,1);
  }
}

/* ---------- 灭蚊毒雾：喷流发射毒雾团；毒云滞留 / 飘移 / 毒爆 ---------- */
function updateGasJets(dt){
  for(let i=gasJets.length-1;i>=0;i--){ const j=gasJets[i], s=j.s; j.t+=dt; j.emit-=dt;
    const t=nearestEnemy(s.reach*1.6);
    if(t) j.ang+=clamp(angDiff(j.ang,angOf(player,t)),-3*dt,3*dt);
    if(j.emit<=0){ j.emit=.09; const h=handPos(), a=j.ang+rnd(-.22,.22), v=rnd(330,420);
      spawnGasCloud(h.x+Math.cos(j.ang)*14,h.y+Math.sin(j.ang)*14,s.puffR,s.puffLife,{dps:s.dps*.9,slow:s.slow,drift:false,burst:false,burstDmg:0},{vx:Math.cos(a)*v,vy:Math.sin(a)*v,drag:2.3,puff:true}); }
    if(j.t>=j.dur) gasJets.splice(i,1);
  }
}
function updateGasClouds(dt){
  for(let i=gasClouds.length-1;i>=0;i--){ const c=gasClouds[i]; c.age+=dt; c.life-=dt;
    if(c.follow){ c.x=player.x; c.y=player.y; }
    if(c.vx||c.vy){ c.x+=c.vx*dt; c.y+=c.vy*dt; const k=Math.max(0,1-(c.drag||0)*dt); c.vx*=k; c.vy*=k; }
    if(c.kind==='wyrm'){
      if(!c.target||!enemies.includes(c.target)) c.target=nearestTo(c.x,c.y,Math.max(420,c.R*4));
      if(c.target){
        const aim=angOf(c,c.target), cur=Math.atan2(c.vy||0,c.vx||1), nc=cur+clamp(angDiff(cur,aim),-4*dt,4*dt), sp=c.s.wyrmSpeed||240;
        c.vx=Math.cos(nc)*sp; c.vy=Math.sin(nc)*sp;
      }
      c.tr.push(c.x,c.y); if(c.tr.length>20) c.tr.splice(0,2);
    }
    const expand=c.s.expand?Math.min(c.s.expand,1+c.age/.9):1;
    c.r=c.R*expand*Math.min(1,c.age/.45)*(c.s.burst?1:Math.min(1,c.life/.6));
    if(c.s.drift&&!c.follow){ const t=nearestTo(c.x,c.y,420); if(t){ const a=angOf(c,t); c.x+=Math.cos(a)*40*dt; c.y+=Math.sin(a)*40*dt; } }
    if(c.s.bubble){
      c.bubbleT=(c.bubbleT||.42)-dt;
      if(c.bubbleT<=0){
        c.bubbleT=.38+rnd(.08,.18);
        const a=rnd(0,TAU), rr=rnd(c.r*.1,c.r*.45), bx=c.x+Math.cos(a)*rr, by=c.y+Math.sin(a)*rr*.82;
        for(const e of [...enemies]) if(Math.hypot(e.x-bx,e.y-by)<c.r*.24+e.r) hurtEnemy(e,c.s.dps*.55,false,false);
        fxPoisonBurst(bx,by,Math.max(18,c.r*.2),{ mist:true, quiet:true });
      }
    }
    c.tick-=dt;
    if(c.tick<=0){ c.tick=.25;
      for(const e of [...enemies]) if(Math.hypot(e.x-c.x,e.y-c.y)<c.r+e.r*.5){
        hurtEnemy(e,c.s.dps*.25,false,false); e.poisoned=.5;
        e.slowT=Math.max(e.slowT,.4); e.slow=Math.max(e.slow,c.s.slow); } }
    if(c.life<=0){
      if(c.s.splitBombs&&(c.gen||0)<(c.s.chainDepth||0)&&gasClouds.length<48){
        for(let j=0;j<c.s.splitBombs;j++){
          const a=j*TAU/Math.max(1,c.s.splitBombs)+rnd(-.2,.2), d=c.R*(.18+.08*j);
          spawnGasCloud(c.x+Math.cos(a)*d,c.y+Math.sin(a)*d*.82,c.R*.58,c.max*.7,{...c.s,splitBombs:0,burst:true,burstDmg:c.s.burstDmg*.82,dps:c.s.dps*.9},{
            kind:c.kind,gen:(c.gen||0)+1,vx:Math.cos(a)*(c.s.wyrmSpeed||120),vy:Math.sin(a)*(c.s.wyrmSpeed||120)
          });
        }
      }
      if(c.s.burst){ const R=c.R*1.15;
        for(const e of [...enemies]) if(Math.hypot(e.x-c.x,e.y-c.y)<R+e.r) hurtEnemy(e,c.s.burstDmg,true);
        explosion(c.x,c.y,'#9cff57',1.8); sound.play('miniBoom'); fxPoisonBurst(c.x,c.y,R,{lord:c.kind==='lord'||c.kind==='plague'}); }
      gasClouds.splice(i,1); }
  }
}

function updateStrikeQueue(dt){
  for(let i=strikeQueue.length-1;i>=0;i--){ const q=strikeQueue[i]; q.t-=dt;
    if(q.t<=0){ thunderStrike(q.x,q.y,q.dmg,q.size,q.R,q); strikeQueue.splice(i,1); } }
}

/* ---------- 火焰喷射：龙息会在地上留下燃烧带；火轮持续旋转 ---------- */
function updateFlameJets(dt){
  for(let i=flameJets.length-1;i>=0;i--){ const j=flameJets[i], s=j.s; j.t+=dt; j.tick-=dt; j.patchT-=dt; j.burstT-=dt;
    if(s.originR>0) j.coreAng+=s.originSpin*dt;
    if(s.spin) j.ang+=s.spinRate*dt;
    else{ const t=nearestEnemy(s.len*1.6); if(t) j.ang+=clamp(angDiff(j.ang,angOf(player,t)),-2.2*dt,2.2*dt); }
    const jets=[];
    for(let k=0;k<s.cones;k++){
      let ox=player.x, oy=player.y, a0=j.ang+k*TAU/s.cones;
      if(s.originR>0){
        const oa=j.coreAng+k*TAU/s.cones; ox+=Math.cos(oa)*s.originR; oy+=Math.sin(oa)*s.originR*.8;
        a0=s.spin||s.originSpin?oa+Math.sin(j.t*4+k)*.18:j.ang+(k-(s.cones-1)/2)*.22;
      }
      jets.push({ox,oy,a:a0});
      fxFlameEmit(ox,oy,a0,s.len,s.half,dt,s.blueHot?{hotPalette:['#ffffff','#a6deff','#62b8ff'],ashPalette:['#2b3850','#43536a']}:s.dragonHead?{hotPalette:['#fff2ba','#ffb55a','#ff7043'],ashPalette:['#5b463a','#2f261f']}:null);
    }
    if(s.patches&&j.patchT<=0){ j.patchT=s.originR>0?.16:.22;
      for(const jet of jets){ const a=jet.a+rnd(-s.half,s.half)*.5, d=rnd(.35,.95)*s.len;
        fireFields.push({x:jet.ox+Math.cos(a)*d,y:jet.oy+Math.sin(a)*d,r:24+s.len*.04+(s.originR>0?8:0),life:s.originR>0?2.8:2.2,max:s.originR>0?2.8:2.2,dps:s.dps*.22,tick:0,kind:'fire',burnDps:s.burnDps,burnDur:s.burnDur,blue:s.blueHot}); } }
    if(s.eruptionR&&j.burstT<=0){
      j.burstT=.58;
      if(typeof fxInfernoBurst==='function') fxInfernoBurst(player.x,player.y,s.eruptionR,s.blueHot);
      for(const e of [...enemies]) if(Math.hypot(e.x-player.x,e.y-player.y)<s.eruptionR+e.r) hurtEnemy(e,s.dps*.55,false,false);
    }
    if(j.tick<=0){ j.tick=.1;
      for(const e of [...enemies]){
        for(const jet of jets){
          const d=Math.hypot(e.x-jet.ox,e.y-jet.oy); if(d>s.len+e.r) continue;
          const slack=Math.atan2(e.r,Math.max(d,1));
          if(Math.abs(angDiff(jet.a,Math.atan2(e.y-jet.oy,e.x-jet.ox)))<=s.half+slack){
            hurtEnemy(e,s.dps*.1,false,false); igniteEnemy(e,s.burnDur,s.burnDps); break;
          }
        }
      }
    }
    if(j.t>=j.dur) flameJets.splice(i,1);
  }
}

/* ---------- 蝙蝠回旋 ---------- */
function updateBats(dt){
  function batPulse(b,x,y,R,dmg,color,power=1,kingPulse=false,stunMul=1,leechMul=1){
    let hits=0;
    for(const e of [...enemies]){
      if(Math.hypot(e.x-x,e.y-y)>=R+e.r) continue;
      hurtEnemy(e,dmg,false,false);
      if(b.s.stun){
        if(!e.king) e.frozen=Math.max(e.frozen,b.s.stun*stunMul*(kingPulse?1.12:1));
        else e.shocked=Math.max(e.shocked,b.s.stun*.45*stunMul);
      }
      hits++;
    }
    if((b.s.leech||0)>0&&hits&&typeof healPlayer==='function'){
      const cap=player.maxhp*(kingPulse ? .03 : .016);
      const heal=Math.min(cap,hits*player.maxhp*b.s.leech*leechMul*(kingPulse?1.15:1));
      if(heal>0) healPlayer(heal);
    }
    fxBatPing(x,y,R,color,power,kingPulse);
    return hits;
  }
  for(let i=bats.length-1;i>=0;i--){ const b=bats[i], s=b.s; b.age+=dt; b.flap+=dt*22;
    if(b.state==='orbit'){
      b.orbitT-=dt; b.oang+=dt*(b.king?4.2:6.5); b.x=player.x+Math.cos(b.oang)*b.orad; b.y=player.y+Math.sin(b.oang)*b.orad*.85;
      for(const e of enemies){ if(Math.hypot(e.x-b.x,e.y-b.y)>s.size+e.r)continue;
        if(game.time-(b.hitAt.get(e)||-9)<.5)continue; b.hitAt.set(e,game.time); hurtEnemy(e,s.dmg*.7,true); sound.play('enemyHit'); }
      if(s.aura){
        b.auraT-=dt;
        if(b.auraT<=0){
          b.auraT=b.king?.48:.72;
          batPulse(b,b.x,b.y,s.auraR,s.pingDmg*(b.king?.7:.4),b.king?'#ff5f86':'#ce93d8',b.king?1.35:.9,b.king,b.king?.95:.72,b.king?1.1:.55);
        }
      }
      if(b.orbitT<=0){ b.state='out'; const t=nearestTo(player.x,player.y,s.range*1.3); b.ang=t?angOf(b,t)+rnd(-.5,.5):b.oang+Math.PI/2; b.trav=0; }
      continue;
    }
    if(b.state==='out'){ b.ang+=b.curve*dt; b.trav+=s.speed*dt;
      if(s.split&&!b.splitDone&&b.trav>=s.range*.45&&bats.length<72){
        b.splitDone=true;
        for(const turn of [-1,1]) bats.push({x:b.x,y:b.y,ang:b.ang+turn*.18,curve:-b.curve*turn*.75,state:'out',trav:b.trav*.72,s,hitAt:new Map(),age:b.age*.4,flap:b.flap+turn,
          sizeMul:.72,shade:true,echoes:Math.max(0,s.echoes-1),echoT:0,echoX:0,echoY:0,auraT:rnd(.14,.32)});
      }
      if(b.trav>=s.range){ b.state='back'; b.echoesLeft=b.echoes||0; b.echoX=b.x; b.echoY=b.y; b.echoT=0;
        if(s.ping) batPulse(b,b.x,b.y,s.pingR,s.pingDmg*(b.king?1.35:1),b.king?'#ff5f86':'#ce93d8',b.king?1.4:1,b.king,1,1); } }
    else { b.ang+=clamp(angDiff(b.ang,angOf(b,player)),-6*dt,6*dt); }
    b.x+=Math.cos(b.ang)*s.speed*dt; b.y+=Math.sin(b.ang)*s.speed*dt;
    if((b.echoesLeft||0)>0){
      b.echoT-=dt;
      if(b.echoT<=0){
        const idx=(b.echoes||0)-b.echoesLeft+1, RR=s.pingR*(1+idx*.22), mul=.6+.18*idx;
        b.echoT=.16; b.echoesLeft--;
        batPulse(b,b.echoX,b.echoY,RR,s.pingDmg*mul,'#f2b5ff',.8+idx*.15,false,.82,.5);
      }
    }
    for(const e of [...enemies]){ if(Math.hypot(e.x-b.x,e.y-b.y)>s.size+e.r)continue;
      if(game.time-(b.hitAt.get(e)||-9)<.5)continue; b.hitAt.set(e,game.time);
      const crit=hurtEnemy(e,s.dmg*(b.king?1.3:1),true); sound.play('enemyHit'); sprayBlood(e); explosion(e.x,e.y,crit?'#ffd54f':(b.king?'#ff5f86':'#ce93d8'),b.king?.75:.5); }
    if(b.age>(b.king?7:5)||(b.state==='back'&&dist(b,player)<player.r+12)||outsideWorld(b,80)) bats.splice(i,1);
  }
}

/* ---------- 蜘蛛网 ---------- */
function updateWebNets(dt){
  for(let i=webNets.length-1;i>=0;i--){ const n=webNets[i]; n.age+=dt; n.life-=dt; n.tickT-=dt; n.spiderT-=dt;
    if(n.leaps) for(let j=n.leaps.length-1;j>=0;j--) if((n.leaps[j].t-=dt)<=0) n.leaps.splice(j,1);
    const bite=n.tick>0&&n.tickT<=0; if(bite)n.tickT=n.lace?.32:.5;
    if(n.age>.15) for(const e of [...enemies]){
      const d=Math.hypot(e.x-n.x,e.y-n.y);
      if(d<Math.max(n.R,n.stormR||0)+e.r*.5){
        e.slowT=Math.max(e.slowT,.25); e.slow=Math.max(e.slow,n.slow);
        if(n.pull>0&&!e.king){ const pullR=Math.max(n.R,n.stormR||0), q=d>n.R?0.45:1, m=Math.min(d,n.pull*q*dt*kb(e)); e.x+=(n.x-e.x)/(d||1)*m; e.y+=(n.y-e.y)/(d||1)*m; }
        if(d<n.R+e.r*.5&&bite){ hurtEnemy(e,n.tick,false,false); spawnParticle(e.x,e.y,'#ffffff',2,40); }
      } }
    if(n.brood>0&&n.spiderT<=0){
      const prey=[...enemies].filter(e=>Math.hypot(e.x-n.x,e.y-n.y)<Math.max(n.R*1.2,(n.stormR||0)*.7)+e.r).slice(0,n.brood);
      n.spiderT=n.form==='apocalypse'?.12:n.form==='storm'?.18:.28;
      for(const e of prey){ hurtEnemy(e,n.tick*(n.giant?1.4:1),false,false); if(!e.king) e.webT=Math.max(e.webT||0,.35); n.leaps.push({x:e.x,y:e.y,t:.22,life:.22,big:n.giant}); }
    }
    if(n.life<=0) webNets.splice(i,1); }
}

/* ---------- 鞭炮连爆 ---------- */
function updateBlasts(dt){
  for(let i=blasts.length-1;i>=0;i--){ const b=blasts[i]; b.t-=dt;
    if(b.t>0)continue;
    blasts.splice(i,1);
    for(const e of [...enemies]) if(Math.hypot(e.x-b.x,e.y-b.y)<b.r+e.r){ hurtEnemy(e,b.dmg,true); sprayBlood(e); }
    if(b.packet||b.lantern||b.star) fxFestivalBurst(b.x,b.y,b.r,b.lantern?'festival':b.packet?'rain':'star');
    else fxCracker(b.x,b.y,b.r,b.big);
    sound.play(b.big?'boom':'miniBoom');
    if(b.burst) for(let k=0;k<b.burst;k++){ const a=(b.a||0)+k*TAU/b.burst; blasts.push({x:b.x+Math.cos(a)*b.r*.95,y:b.y+Math.sin(a)*b.r*.7,t:.04+k*.03,r:b.r*.58,dmg:b.dmg*.6,star:true,s:{},a}); }
    if(b.finale) for(let k=0;k<6;k++){ const a=b.a+k*TAU/6; blasts.push({x:b.x+Math.cos(a)*b.r*1.3,y:b.y+Math.sin(a)*b.r*1.3,t:.08+k*.06,r:b.s.r*1.1,dmg:b.s.dmg,s:b.s,a}); }
  }
}

/* ---------- 旋光激光 ---------- */
const LASER_SPECTRUM = [
  { c:'#ff6b6b', fx:'burn' }, { c:'#ff9f40', fx:'shock' }, { c:'#ffe66d', fx:'stun' }, { c:'#7cff8c', fx:'shock' },
  { c:'#66f2ff', fx:'slow' }, { c:'#7d9dff', fx:'slow' }, { c:'#d789ff', fx:'burn' },
];
function laserColorFx(s,i){
  if(s.spectral) return LASER_SPECTRUM[i%LASER_SPECTRUM.length];
  const prism=s.mesh?'#ffd6ef':s.prisms?'#ff96c4':'#ff6fa8';
  return { c:prism, fx:s.prisms?'slow':'' };
}
function laserHitMap(L,key){
  if(!L.hit) L.hit={};
  if(!L.hit[key]) L.hit[key]=new Map();
  return L.hit[key];
}
function laserApplyFx(e,fx,s,dmg){
  switch(fx){
    case 'burn': igniteEnemy(e,1.1+.02*(s.beams||1),Math.max(s.dmg*.22,dmg*.18)); break;
    case 'slow': e.slowT=Math.max(e.slowT,.55); e.slow=Math.max(e.slow,e.king?.32:.72); break;
    case 'stun':
      if(!e.king) e.frozen=Math.max(e.frozen,.35);
      else e.shocked=Math.max(e.shocked,.35);
      break;
    case 'shock':
      e.shocked=Math.max(e.shocked,.4); e.slowT=Math.max(e.slowT,.35); e.slow=Math.max(e.slow,e.king?.28:.55);
      break;
  }
}
function laserHitEnemy(L,key,e,dmg,color,fx,x,y,cool=.26){
  const hit=laserHitMap(L,key);
  if(L.t-(hit.get(e)||-9)<cool) return false;
  hit.set(e,L.t);
  hurtEnemy(e,dmg,true,true,{x,y,kind:'laser'});
  laserApplyFx(e,fx,L.s,dmg);
  if((L.sparkN||0)<18){ L.sparkN=(L.sparkN||0)+1; spawnParticle(e.x,e.y,color,2,80); }
  return true;
}
function laserSweepBeam(L,key,a0,a1,len,w,dmg,color,fx,off){
  const sweep=a1-a0;
  for(const e of [...enemies]){
    const dx=e.x-player.x, dy=e.y-player.y, d=Math.hypot(dx,dy);
    if(d>len+e.r||d<1) continue;
    const slack=Math.atan2(w+e.r,d), rel=(((Math.atan2(dy,dx)-(a0+off-slack))%TAU)+TAU)%TAU;
    if(rel<=sweep+slack*2) laserHitEnemy(L,key,e,dmg,color,fx,player.x,player.y,.35);
  }
}
function laserSegmentHit(L,key,x0,y0,x1,y1,w,dmg,color,fx,cool=.24){
  for(const e of [...enemies]) if(segDist(e.x,e.y,x0,y0,x1,y1)<w+e.r) laserHitEnemy(L,key,e,dmg,color,fx,x0,y0,cool);
}
function laserRingHit(L,key,r,w,dmg,color,fx,cool=.18){
  for(const e of [...enemies]){
    const d=dist(player,e);
    if(Math.abs(d-r)<w+e.r) laserHitEnemy(L,key,e,dmg,color,fx,player.x,player.y,cool);
  }
}
function laserPrismPoints(L){
  const s=L.s, n=s.prisms||0, pts=[];
  for(let i=0;i<n;i++){
    const a=L.ang*.55+L.seed+i*TAU/n, rr=s.prismR*(.92+.08*Math.sin(L.t*4+i*1.7));
    pts.push({x:player.x+Math.cos(a)*rr,y:player.y+Math.sin(a)*rr*.86,a,rr});
  }
  return pts;
}
function updateLaserBeams(dt){
  const eq=typeof equippedWeapon==='function'?equippedWeapon():null, curLaser=eq&&eq.id==='laser';
  for(let i=laserBeams.length-1;i>=0;i--){ const L=laserBeams[i];
    const a0=L.ang; L.t+=dt; L.tipT=(L.tipT||0)-dt; L.columnT=(L.columnT||.1)-dt; L.rainT=(L.rainT||.08)-dt;
    L.sparkN=Math.max(0,(L.sparkN||0)-dt*3);
    if(L.persistent){
      /* 常驻：装备期间按当前等级实时同步数值（伤害 / 条数 / 转速 / 棱镜随升级与质变立即成长），
         换成其它武器后快速淡出，不在场上残留 */
      if(curLaser){ L.lv=eq.lv; L.s=wStats('laser',eq.lv); L.fade=1; L.grow=Math.min(1,(L.grow||0)+dt/.3); }
      else L.fade=Math.max(0,(L.fade||1)-dt/.22);
      if(!curLaser&&L.fade<=0){ laserBeams.splice(i,1); continue; }
    }
    const s=L.s;
    L.ang+=s.spin*dt;
    const grow=L.persistent?(L.grow||0):Math.min(1,L.t/.25)*Math.min(1,(L.dur-L.t)/.25+.0001);
    L.len=s.len*clamp(grow,0,1)*(L.persistent?L.fade:1);
    L.prisms=laserPrismPoints(L);
    for(let k=0;k<s.beams;k++){
      const off=k*TAU/s.beams, meta=laserColorFx(s,k), a1=L.ang+off;
      laserSweepBeam(L,'beam'+k,a0+off,a1,L.len,s.w, s.dmg, meta.c, meta.fx, 0);
      if(L.prisms.length){
        const p=L.prisms[k%L.prisms.length];
        laserSegmentHit(L,'stem'+k,player.x,player.y,p.x,p.y,Math.max(8,s.w*.55),s.dmg*.45,meta.c,meta.fx,.22);
        if(s.fan>0){
          for(let j=-s.fan;j<=s.fan;j++){ if(!j)continue;
            const aa=a1+j*s.fanArc, ex=p.x+Math.cos(aa)*s.fanLen, ey=p.y+Math.sin(aa)*s.fanLen;
            laserSegmentHit(L,'fan'+k+'#'+j,p.x,p.y,ex,ey,Math.max(8,s.w*.5),s.fanDmg,meta.c,meta.fx,.24);
          }
        }
      }
    }
    if(s.reflectSides>0&&L.prisms.length>=3){
      const m=Math.min(s.reflectSides,L.prisms.length), skip=Math.max(1,s.reflectSkip||1);
      for(let k=0;k<m;k++){
        const A=L.prisms[k], B=L.prisms[(k+skip)%m], meta=laserColorFx(s,k+1);
        laserSegmentHit(L,'poly'+k,A.x,A.y,B.x,B.y,Math.max(7,s.w*.48),s.reflectDmg,meta.c,meta.fx,.22);
        if(s.mesh&&skip>1){
          const C=L.prisms[(k+1)%m];
          laserSegmentHit(L,'mesh'+k,A.x,A.y,C.x,C.y,Math.max(6,s.w*.34),s.reflectDmg*.72,'#ffffff',meta.fx,.18);
        }
      }
    }
    if(s.tip&&L.tipT<=0){
      L.tipT=s.spectral?.32:.42;
      for(let k=0;k<s.beams;k++){
        const meta=laserColorFx(s,k), a=L.ang+k*TAU/s.beams, x=player.x+Math.cos(a)*L.len, y=player.y+Math.sin(a)*L.len;
        for(const e of [...enemies]) if(Math.hypot(e.x-x,e.y-y)<s.tipR+e.r) laserHitEnemy(L,'tip'+k,e,s.tipDmg,meta.c,meta.fx,x,y,.2);
        explosion(x,y,meta.c,.72);
      }
    }
    if(s.columns>0&&L.columnT<=0){
      L.columnT=s.judge?.16:(s.mesh?.26:.34);
      const spots=crowdTargets(Math.min(760,L.len*1.18),Math.max(52,s.columnR*1.18),s.columns,Math.max(58,s.columnR*1.1));
      for(const t of spots) if((L.cols||[]).length<18) (L.cols||(L.cols=[])).push({x:t.x,y:t.y,t:.18+rnd(0,.14),life:.7,r:s.columnR,dmg:s.columnDmg,hit:false,color:laserColorFx(s,L.cols.length).c});
    }
    if(s.halo){
      const layers=s.judge?3:2;
      for(let h=0;h<layers;h++){
        const rr=s.haloR*(.78+h*.18)*(1+.04*Math.sin(L.t*5+h)), ww=s.haloW*(1-h*.12), meta=laserColorFx(s,h+2);
        laserRingHit(L,'halo'+h,rr,ww,s.haloDmg*(h?0.78:1),meta.c,meta.fx,.18);
      }
    }
    if(s.rain>0&&L.rainT<=0){
      L.rainT=.08;
      const n=Math.min(4+Math.floor(s.rain/4),8);
      for(let k=0;k<n;k++) if((L.rainDrops||[]).length<22){
        const a=rnd(0,TAU), d=rnd(40,s.rainR), x=player.x+Math.cos(a)*d, y=player.y+Math.sin(a)*d*.84;
        L.rainDrops.push({x,y,t:.14+rnd(0,.14),life:.52,r:rnd(20,34),dmg:s.rainDmg,hit:false,color:laserColorFx(s,k+3).c});
      }
    }
    for(let j=(L.cols||[]).length-1;j>=0;j--){ const c=L.cols[j]; c.t-=dt; c.life-=dt;
      if(c.t<=0&&!c.hit){ c.hit=true;
        for(const e of [...enemies]) if(Math.hypot(e.x-c.x,e.y-c.y)<c.r+e.r) laserHitEnemy(L,'col'+j,e,c.dmg,c.color,'shock',c.x,c.y,.18);
        explosion(c.x,c.y,c.color,1); }
      if(c.life<=0) L.cols.splice(j,1);
    }
    for(let j=(L.rainDrops||[]).length-1;j>=0;j--){ const c=L.rainDrops[j]; c.t-=dt; c.life-=dt;
      if(c.t<=0&&!c.hit){ c.hit=true;
        for(const e of [...enemies]) if(Math.hypot(e.x-c.x,e.y-c.y)<c.r+e.r) laserHitEnemy(L,'rain'+j,e,c.dmg,c.color,'burn',c.x,c.y,.12);
        explosion(c.x,c.y,c.color,.75); }
      if(c.life<=0) L.rainDrops.splice(j,1);
    }
    if(!L.persistent&&L.t>=L.dur) laserBeams.splice(i,1);
  }
}

/* ---------- 电网围栏：电桩从手中飞出，落地后拉起电网 ---------- */
function updateFences(dt){
  for(let i=fences.length-1;i>=0;i--){ const f=fences[i], s=f.s; f.age+=dt; f.life-=dt;
    if(f.age<f.flight) continue;
    if(f.follow){ f.cx=player.x; f.cy=player.y; f.dir=(f.dir||0)+dt*1.2; f.segs=fenceSegments(f.cx,f.cy,f.dir,s); }
    f.tick-=dt;
    if(f.tick<=0){ f.tick=.25;
      for(const e of [...enemies]){
        for(const g of f.segs) if(segDist(e.x,e.y,g[0],g[1],g[2],g[3])<12+e.r){
          hurtEnemy(e,s.dps*.25,false,false); e.slowT=Math.max(e.slowT,.4); e.slow=Math.max(e.slow,e.king?.35:.85); e.shocked=.3; break; } }
      if(f.form==='tower'&&f.posts){
        for(const p of f.posts){
          const e=nearestTo(p.x,p.y,s.len*.7);
          if(!e) continue;
          hurtEnemy(e,s.dps*.45,false,false); bolts.push({pts:[{x:p.x,y:p.y-s.height*.35},{x:e.x,y:e.y}],life:.18,max:.18,width:2.8,color:'#bff0ff'});
        }
      }
      if(f.form==='coil'){
        for(const e of enemies) if(Math.hypot(e.x-f.cx,e.y-f.cy)<s.len*.82+e.r&&!e.king){
          const d=Math.hypot(f.cx-e.x,f.cy-e.y)||1,m=Math.min(d,s.magnet*dt*kb(e)); e.x+=(f.cx-e.x)/d*m; e.y+=(f.cy-e.y)/d*m; }
      }
      if(s.discharge||f.form==='prison'||f.form==='coil'||f.form==='cube'){ fxFencePulse(f.cx,f.cy,s.len*.42,f.form==='prison');
        const inside=enemies.filter(e=>Math.hypot(e.x-f.cx,e.y-f.cy)<s.len*.62).slice(0,6);
        for(const e of inside){ hurtEnemy(e,s.dps*.5,false,false); bolts.push({pts:[{x:f.cx,y:f.cy},{x:e.x,y:e.y}],life:.2,max:.2,width:2.4,color:'#9fe8ff'}); } }
    }
    if(f.life<=0) fences.splice(i,1);
  }
}

/* ---------- 雷电法阵 ---------- */
function updateArrays(dt){
  for(let i=arrays.length-1;i>=0;i--){ const a=arrays[i], s=a.s;
    a.age+=dt; a.life-=dt; a.rot+=dt*(a.follow?1.4:.7)*(s.layers>=3?1.5:s.layers>=2?1.18:1);
    if(s.orb){
      a.orbitA=(a.orbitA===undefined?(s.orbitPhase||rnd(0,TAU)):a.orbitA)+dt*(s.orbitSpeed||1.8);
      a.x=player.x+Math.cos(a.orbitA)*(s.orbitR||a.R*.7);
      a.y=player.y+Math.sin(a.orbitA)*(s.orbitR||a.R*.7)*.82;
    }else if(a.follow){ a.x=player.x; a.y=player.y; }
    a.r=a.R*Math.min(1,a.age/.3)*Math.min(1,a.life/.4);
    a.tick-=dt;
    if(a.tick<=0){ a.tick=s.pulse*(a.follow?.7:1);
      const inside=[]; for(const e of enemies) if(Math.hypot(e.x-a.x,e.y-a.y)<a.r+e.r*.5) inside.push(e);
      shuffle(inside);
      const n=s.strikes*(a.follow?2:1)+(s.sky&&a.follow?4:0);
      for(const e of inside.slice(0,n)){ fxBoltDrop(e.x,e.y,.8); for(const o of [...enemies]) if(Math.hypot(o.x-e.x,o.y-e.y)<46+o.r) hurtEnemy(o,s.dmg*(a.follow?.8:1),true); }
      if(inside.length) sound.play('thunder'); }
    if((s.orb||s.storm)&&a.r>12){
      a.chainT=(a.chainT||.08)-dt;
      if(a.chainT<=0){
        a.chainT=s.storm?.16:.28;
        const t=nearestTo(a.x,a.y,Math.max(a.r*1.8,s.jump||180));
        if(t) fireChain(t,s.dmg*.55,s.chain||6,s.width||3,{from:{x:a.x,y:a.y},jump:s.jump||180,gap:s.gap||.04,tier:s.tier||5,rebounds:s.rebounds||0});
      }
    }
    if(s.pillar){ a.pilT=(a.pilT||0)-dt;
      if(a.pilT<=0){ a.pilT=.2; for(const e of [...enemies]) if(Math.hypot(e.x-a.x,e.y-a.y)<a.r*.38+e.r) hurtEnemy(e,s.dmg*.32,false,false); } }
    if(s.cataclysm){
      a.catT=(a.catT||s.pulse*.7)-dt;
      if(a.catT<=0){
        a.catT=s.pulse*1.45;
        if(typeof fxThunderJudgement==='function') fxThunderJudgement(a.x,a.y,Math.max(90,a.r*.58),s.sky?'#bfe3ff':'#ffe066');
        for(const e of [...enemies]){
          const d=Math.hypot(e.x-a.x,e.y-a.y);
          if(d<a.r*.34+e.r) hurtEnemy(e,s.dmg*1.1,true,false,{x:a.x,y:a.y,kind:'thunder'});
          else if(Math.abs(d-a.r*.6)<16+e.r) hurtEnemy(e,s.dmg*.5,false,false);
        }
      }
    }
    if(a.life<=0) arrays.splice(i,1);
  }
  const linked=arrays.filter(a=>a.s&&a.s.link);
  if(linked.length>=2){ arrays.linkT=(arrays.linkT||0)-dt;
    if(arrays.linkT<=0){ arrays.linkT=.3; const s=linked[0].s;
      for(let k=0;k<linked.length;k++){ const A=linked[k], B=linked[(k+1)%linked.length]; if(A===B||(linked.length===2&&k===1))continue;
        for(const e of [...enemies]) if(segDist(e.x,e.y,A.x,A.y,B.x,B.y)<14+e.r) hurtEnemy(e,s.dmg*.45,false,false); } } }
  if(linked.length&&linked[0].s.serpent){
    arrays.serpT=(arrays.serpT||0)-dt;
    if(arrays.serpT<=0){
      arrays.serpT=.1; const s=linked[0].s;
      for(let k=0;k<linked.length;k++){
        const A=linked[k], B=linked[(k+1)%linked.length]; if(A===B||(linked.length===2&&k===1)) continue;
        const t=((game.time*.65+A.seed+B.seed)*.5)%1, u=t<.5?t*2:2-t*2;
        const x=A.x+(B.x-A.x)*u, y=A.y+(B.y-A.y)*u;
        for(const e of [...enemies]) if(Math.hypot(e.x-x,e.y-y)<s.serpentR+e.r) hurtEnemy(e,s.dmg*.42,false,false);
      }
    }
  }
  const skyArray=arrays.find(a=>a.follow&&a.s.sky);
  if(skyArray){
    arrays.skyT=(arrays.skyT||0)-dt;
    if(arrays.skyT<=0){
      arrays.skyT=.26; const s=skyArray.s, picks=nearestList(s.domainR*1.65).slice(0,Math.min(10,s.strikes));
      shuffle(picks);
      for(const e of picks.slice(0,Math.min(6,picks.length))){
        if(typeof fxThunderJudgement==='function') fxThunderJudgement(e.x,e.y,72,'#bfe3ff');
        for(const o of [...enemies]) if(Math.hypot(o.x-e.x,o.y-e.y)<78+o.r) hurtEnemy(o,s.dmg*.72,true,false,{x:e.x,y:e.y,kind:'thunder'});
      }
    }
  }
}

/* ---------- 火径 / 冰霜场 ---------- */
function updateFields(dt){
  for(let i=fireFields.length-1;i>=0;i--){ const f=fireFields[i]; f.age=(f.age||0)+dt; f.life-=dt; f.tick-=dt;
    if(f.follow){ f.x=player.x; f.y=player.y; }
    if(f.kind==='phoenix'){
      if(!f.tr) f.tr=f.trail||[];
      if(f.orbitT>0){
        f.orbitT-=dt; f.ang+=dt*5.2;
        f.x=player.x+Math.cos(f.ang)*(f.orbitR||68); f.y=player.y+Math.sin(f.ang)*(f.orbitR||68)*.78;
      }else{
        if(!f.target||!enemies.includes(f.target)) f.target=nearestTo(f.x,f.y,760);
        if(f.target){
          const aim=angOf(f,f.target), cur=Math.atan2(f.vy||0,f.vx||1), nc=cur+clamp(angDiff(cur,aim),-4.2*dt,4.2*dt), sp=f.speed||280;
          f.vx=Math.cos(nc)*sp; f.vy=Math.sin(nc)*sp;
        }
        f.x+=(f.vx||0)*dt; f.y+=(f.vy||0)*dt;
      }
      f.tr.push(f.x,f.y); if(f.tr.length>18) f.tr.splice(0,2);
    }
    if(f.kind==='lava'){
      f.pulseT=(f.pulseT||.42)-dt;
      if(f.pulseT<=0){
        f.pulseT=.78+rnd(.04,.12);
        for(const e of [...enemies]) if(Math.hypot(e.x-f.x,e.y-f.y)<f.r*1.12+e.r){ hurtEnemy(e,f.pulseDmg,false,false); igniteEnemy(e,f.burnDur||2.4,f.burnDps||f.dps*.36); }
        fxCoilPulse(f.x,f.y,f.r*1.06,{lava:true,quiet:true});
      }
    }
    if(f.kind==='sun'){
      f.flareT=(f.flareT||.4)-dt;
      if(f.flareT<=0&&enemies.some(e=>Math.hypot(e.x-f.x,e.y-f.y)<f.flareR+e.r)){
        f.flareT=f.flareCd||1.2;
        for(const e of [...enemies]) if(Math.hypot(e.x-f.x,e.y-f.y)<f.flareR+e.r){ hurtEnemy(e,f.flareDmg,true); igniteEnemy(e,f.burnDur||2.8,f.burnDps||f.dps*.35); }
        fxCoilPulse(f.x,f.y,f.flareR,{sun:true}); sound.play('boom');
      }
    }
    if(f.tick<=0){ f.tick=.25;
      for(const e of [...enemies]) if(Math.hypot(e.x-f.x,e.y-f.y)<f.r+e.r*.5){ hurtEnemy(e,f.dps*.25,false,false); igniteEnemy(e,f.burnDur||2,f.burnDps||f.dps*.3); } }
    if(Math.random()<dt*10*FX.q) addP({x:f.x+rnd(-f.r,f.r)*.7,y:f.y+rnd(-f.r,f.r)*.7,vx:rnd(-8,8),vy:rnd(-70,-30),life:.5,r:4,r1:0,color:pick(['#ff7043','#ffb74d']),kind:'glow'});
    if(f.life<=0) fireFields.splice(i,1); }
  for(let i=frostFields.length-1;i>=0;i--){ const f=frostFields[i], s=f.s||{ freezeDur:1, slow:f.slow||.6, icicleDmg:f.dps, hailDmg:f.dps, dragonLen:f.r, dragonDmg:f.dps, auroraDmg:f.dps, bergDmg:f.dps }; f.age+=dt; f.life-=dt; f.tick-=dt;
    if(f.follow){ f.x=player.x; f.y=player.y; }
    f.dropT=(f.dropT||.24)-dt; f.pulseT=(f.pulseT||.36)-dt; f.arcT=(f.arcT||.3)-dt; f.bergT=(f.bergT||.4)-dt; f.rot=(f.rot||0)+dt*(f.mode==='night'?1.1:f.mode==='dragon'?1.7:.8);
    if(f.tick<=0){ f.tick=.25;
      for(const e of [...enemies]) if(Math.hypot(e.x-f.x,e.y-f.y)<f.r+e.r*.5){
        hurtEnemy(e,f.dps*.25,false,false,{x:f.x,y:f.y,kind:'frost',frost:true}); e.slowT=Math.max(e.slowT,.5); e.slow=Math.max(e.slow,f.slow);
        if((f.follow||f.mode==='night'||f.mode==='age')&&!e.king&&Math.random()<.08) e.frozen=Math.max(e.frozen,.8); } }
    if((f.mode==='glacier'||f.mode==='blizzard')&&f.dropT<=0){
      f.dropT=f.mode==='glacier'?.42:.22;
      const n=f.mode==='glacier'?Math.max(1,Math.min(3,s.icicles||2)):Math.max(2,Math.min(6,s.hailCount||4));
      for(let k=0;k<n;k++){
        const t=nearestTo(f.x+rnd(-f.r*.25,f.r*.25),f.y+rnd(-f.r*.25,f.r*.25),f.r*.95);
        const a=t?angOf(f,t):rnd(0,TAU), d=t?Math.min(f.r*.72,dist(f,t)):rnd(f.r*.12,f.r*.76), px=f.x+Math.cos(a)*d, py=f.y+Math.sin(a)*d*.86;
        spawnFrostStrike(f,px,py,{ t:f.mode==='glacier'?.2:.12, life:f.mode==='glacier'?.72:.45, r:f.mode==='glacier'?s.icicleR:Math.max(18,s.icicleR*.68),
          dmg:f.mode==='glacier'?s.icicleDmg:s.hailDmg, freeze:f.mode==='glacier'?.42:.24, type:f.mode==='glacier'?'icicle':'hail' });
      }
    }
    if(f.mode==='dragon'&&f.dropT<=0){
      f.dropT=.22;
      const heads=Math.max(1,s.dragonHeads||1);
      for(let h=0;h<heads;h++){
        const a=f.rot+h*TAU/heads, hx=f.x+Math.cos(a)*f.r*.58, hy=f.y+Math.sin(a)*f.r*.4, t=nearestTo(hx,hy,s.dragonLen*1.1);
        const ang=t?angOf({x:hx,y:hy},t):a;
        spawnFrostStrike(f,hx,hy,{ t:.02, life:.16, len:s.dragonLen, width:18+h*4, ang, dmg:s.dragonDmg*.35, freeze:.18, type:'breath' });
      }
    }
    if(f.mode==='bloom'&&f.pulseT<=0){
      f.pulseT=.36;
      const petals=Math.max(4,s.petals||6);
      for(let h=0;h<petals;h++){
        const a=f.rot+h*TAU/petals, px=f.x+Math.cos(a)*f.r*.56, py=f.y+Math.sin(a)*f.r*.42;
        spawnFrostStrike(f,px,py,{ t:.12, life:.54, r:Math.max(24,f.r*.16), dmg:s.icicleDmg*.9, freeze:.42, type:'petal' });
      }
    }
    if(f.mode==='night'&&f.arcT<=0){
      f.arcT=.28;
      const bands=Math.max(2,s.auroraBands||2);
      for(let h=0;h<bands;h++){
        const a=f.rot+h*TAU/bands, px=f.x-Math.cos(a)*f.r*.7, py=f.y-Math.sin(a)*f.r*.46;
        spawnFrostStrike(f,px,py,{ t:.02, life:.22, len:f.r*1.45, width:24+h*4, ang:a, dmg:s.auroraDmg*.3, freeze:.16, type:'breath' });
      }
    }
    if((f.mode==='age'||f.mode==='berg')&&f.bergT<=0){
      f.bergT=f.mode==='age'?.42:.52;
      const spots=f.mode==='age'?crowdTargets(Math.max(f.r*.95,220),Math.max(60,s.bergR*.9),Math.min(2,Math.max(1,s.bergCount||2)),Math.max(60,s.bergR*.82)):[{x:f.x,y:f.y}];
      for(const t of spots){
        const px=t.x||f.x, py=t.y||f.y;
        spawnFrostStrike(f,px,py,{ t:.22, life:.84, r:s.bergR||f.r*.4, dmg:s.bergDmg||s.icicleDmg*1.5, freeze:.7, type:'berg' });
      }
    }
    if(f.strikes&&f.strikes.length){
      for(let j=f.strikes.length-1;j>=0;j--){ const q=f.strikes[j]; q.t-=dt; q.life-=dt;
        if(q.t<=0&&!q.hit){ q.hit=true; frostStrikeBurst(q,s); }
        if(q.life<=0) f.strikes.splice(j,1); }
    }
    if(Math.random()<dt*14*FX.q) addP({x:f.x+rnd(-f.r,f.r)*.8,y:f.y+rnd(-f.r,f.r)*.8,vx:rnd(-30,30),vy:rnd(20,60),life:.8,r:3,r1:0,color:'#e1f5fe',kind:'glow'});
    if(f.life<=0||f.mode==='berg'&&(!f.strikes||!f.strikes.length)&&f.age>.35) frostFields.splice(i,1); }
}
