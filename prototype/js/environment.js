'use strict';
/* 场景机关：灭蚊灯（诱集蚊群并持续电击）与风扇（吹走蚊群并割伤风区内的蚊子），在蓝色控制圈内驻留 1 秒启动；数值见 config.js 的 FACILITY */

function fanContains(f,p){
  const dx=p.x-f.x,dy=p.y-f.y,c=Math.cos(f.angle),s=Math.sin(f.angle);
  const forward=dx*c+dy*s,side=-dx*s+dy*c;
  return forward>=0&&forward<=FACILITY.fan.length&&Math.abs(side)<=FACILITY.fan.halfWidth;
}
function updateEnvironment(dt){
  for(const chunk of mapWorld.chunks.values())for(const f of chunk.facilities){
    if(f.state!=='ready'){
      f.remaining=Math.max(0,f.remaining-dt);
      if(f.remaining===0){
        if(f.state==='working'){f.state='cooldown';f.remaining=FACILITY[f.kind].cooldown;}
        else f.state='ready';
      }
    }
    const inside=dist(f,player)<f.control;
    if(!inside){f.armed=true;f.progress=0;}
    else if(f.state==='ready'&&f.armed&&game.state==='playing'){
      f.progress+=dt;
      if(f.progress>=FACILITY.dwell){
        f.progress=0;f.armed=false;f.state='working';f.remaining=FACILITY[f.kind].duration;
        game.report.activations++; sound.play('pickup');
        addDmgText(f.x,f.y-50,f.kind==='lamp'?'诱蚊灯启动！':'风扇启动！','#8fdcff',1);
        rings.push({x:f.x,y:f.y,r:10,vr:360,color:f.kind==='lamp'?'#ffe066':'#8fdcff',life:.5,max:.5,width:5,decel:3});
      }
    }
  }
}
function eligibleForLamp(e){
  return !e.king&&!e.cmd&&!e.owner&&!e.dive&&e.frozen<=0;
}
function facilityDamage(f){ const k=FACILITY[f.kind]; return (k.base+k.perLevel*game.level)*S.damage*waveHpMult(); }
function prepareEnvironmentForces(dt){
  for(const e of enemies)e.lure=null;
  for(const f of mapWorld.facilities){
    if(f.state!=='working')continue;
    if(f.kind==='lamp'){
      const targets=enemies.filter(e=>eligibleForLamp(e)&&dist(e,f)<FACILITY.lamp.radius)
        .sort((a,b)=>dist(a,f)-dist(b,f)).slice(0,FACILITY.lamp.limit);
      for(const e of targets)if(!e.lure)e.lure=f;
      f.tick-=dt;
      if(f.tick<=0){
        f.tick=FACILITY.lamp.tick;
        const dmg=facilityDamage(f);
        for(const e of targets)if(dist(e,f)<FACILITY.lamp.zapRadius+e.r){
          hurtEnemy(e,dmg,false,false,{kind:'lamp',name:'灭蚊灯',x:f.x,y:f.y});
          if(bolts.length<60)bolts.push({pts:[{x:f.x,y:f.y-34},{x:e.x,y:e.y}],life:.14,max:.14,width:2.2,color:'#ffe98a',amp:6});
        }
      }
    }else if(f.kind==='fan'){
      f.tick-=dt;
      if(f.tick<=0){
        f.tick=FACILITY.fan.tick;
        const dmg=facilityDamage(f);
        for(const e of enemies)if(!e.king&&!e.cmd&&!e.owner&&fanContains(f,e))hurtEnemy(e,dmg,false,false,{kind:'fan',name:'风扇',x:f.x,y:f.y});
      }
    }
  }
}
function applyWind(e,dt){
  if(e.frozen>0||e.dive||e.cmd||e.king&&e.ai.dash)return;
  let strongest=null;
  for(const f of mapWorld.facilities)
    if(f.kind==='fan'&&f.state==='working'&&fanContains(f,e)&&(!strongest||dist(f,e)<dist(strongest,e)))strongest=f;
  if(strongest){
    const force=FACILITY.fan.force*dt*kb(e);
    e.x=clamp(e.x+Math.cos(strongest.angle)*force,e.r,WORLD.width-e.r);
    e.y=clamp(e.y+Math.sin(strongest.angle)*force,e.r,WORLD.height-e.r);
  }
}
