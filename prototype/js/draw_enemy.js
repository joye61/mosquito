'use strict';
/* 蚊子与虫卵的方块风绘制。 */

const enemyVoxModelKeys = {
  culex:['enemyVox_culex_0','enemyVox_culex_1'],
  aedes:['enemyVox_aedes_0','enemyVox_aedes_1'],
  anopheles:['enemyVox_anopheles_0','enemyVox_anopheles_1'],
  toxin:['enemyVox_toxin_0','enemyVox_toxin_1'],
  crane:['enemyVox_crane_0','enemyVox_crane_1'],
  bomber:['enemyVox_bomber_0','enemyVox_bomber_1'],
  blood:['enemyVox_blood_0','enemyVox_blood_1'],
  splitter:['enemyVox_splitter_0','enemyVox_splitter_1'],
  mother:['enemyVox_mother_0','enemyVox_mother_1'],
  stealth:['enemyVox_stealth_0','enemyVox_stealth_1'],
  diver:['enemyVox_diver_0','enemyVox_diver_1'],
  virus:['enemyVox_virus_0','enemyVox_virus_1'],
  leech:['enemyVox_leech_0','enemyVox_leech_1'],
  caller:['enemyVox_caller_0','enemyVox_caller_1'],
  armored:['enemyVox_armored_0','enemyVox_armored_1'],
  jammer:['enemyVox_jammer_0','enemyVox_jammer_1'],
};
const enemyVoxScaleMul = {
  culex:1, aedes:.96, anopheles:1.02, toxin:1.02, crane:1.05, bomber:1.03, blood:1.07, splitter:1.04,
  mother:1.08, stealth:1, diver:.96, virus:1.05, leech:1.03, caller:1.03, armored:1.09, jammer:1.04,
};
const enemyVoxNeutralTint = 0xf4efe8;
const enemyVoxWingStyles = {
  default:{ tint:'#dfeaf2', alpha:.5, w:26, h:10.5 },
  culex:{ tint:'#d8e0ea', alpha:.48, w:25, h:10.2 },
  aedes:{ tint:'#d8e3ee', alpha:.46, w:24, h:9.8 },
  anopheles:{ tint:'#f0cfc7', alpha:.44, w:26, h:10.2 },
  toxin:{ tint:'#d9ffab', alpha:.4, w:25, h:10 },
  crane:{ tint:'#eadfc8', alpha:.46, w:31, h:11.5 },
  bomber:{ tint:'#ffdca7', alpha:.38, w:25, h:9.8 },
  blood:{ tint:'#ffc5cf', alpha:.4, w:28, h:10.8 },
  mother:{ tint:'#ffd5e6', alpha:.42, w:28, h:11 },
  stealth:{ tint:'#d7edf6', alpha:.24, w:26, h:9.6 },
  diver:{ tint:'#b8fff2', alpha:.3, w:25, h:10 },
  virus:{ tint:'#eaff9b', alpha:.38, w:26, h:10.2 },
  caller:{ tint:'#dbe1ff', alpha:.42, w:26, h:10.2 },
  armored:{ tint:'#c9d8de', alpha:.36, w:27, h:10.6 },
  jammer:{ tint:'#e3d8ff', alpha:.4, w:26, h:10.2 },
};

function enemyVoxLegs(frame,color,mat,span=0,reach=0,lift=0){
  const swing=frame?1:-1;
  const rootW=Math.max(3,5+reach);
  const midW=Math.max(4,5+reach);
  const tipW=Math.max(5,6+reach);
  return mirrorX([
    B(2+span,1+swing,3+lift,rootW,2,1,color,mat),
    B(5+span,0,2+lift,2,3,2,color,mat),
    B(4+span,-1-swing,2+lift,midW,2,1,color,mat),
    B(5+span,-4,1+lift,2,4,2,color,mat),
    B(3+span,-5-swing,1+lift,tipW,2,1,color,mat),
  ]);
}
function enemyVoxLongLegs(frame,color,mat){
  const swing=frame?1:-1;
  return mirrorX([
    B(1,3+swing,4,7,2,1,color,mat),
    B(6,0,2,2,5,2,color,mat),
    B(5,-1-swing,2,9,2,1,color,mat),
    B(7,-4,0,2,5,2,color,mat),
    B(4,-5-swing,0,11,2,1,color,mat),
  ]);
}
function enemyVoxCore(o,frame){
  const eye=o.eyeColor||'#ff6666', head=o.headColor||o.color, thorax=o.thoraxColor||o.color;
  const prob=o.probColor||'#6e1f12', bodyAlpha=o.bodyAlpha===undefined?1:o.bodyAlpha, headAlpha=o.headAlpha===undefined?1:o.headAlpha;
  const boxes=[
    B(-1,-10,3,2,2.5,2,o.tailColor||o.color,o.abdMat||o.mat,o.abdAlpha),
    B(-2.6,-8.6,2,5.2,5.3,3.4,o.abdColor||o.color,o.abdMat||o.mat,o.abdAlpha),
    B(-2.2,-4.2,2.2,4.4,4.1,3.2,o.abdFrontColor||o.color,o.abdMat||o.mat,o.abdAlpha),
    B(-3.2,-.2,2.8,6.4,4.8,4.1,thorax,o.thoraxMat||o.mat,bodyAlpha),
    B(-2.2,1.2,7.1,4.4,2.3,1,shadeColor(thorax,1.18),o.thoraxMat||o.mat,bodyAlpha),
    B(-1.2,2.4,4.3,2.4,2.2,1.6,shadeColor(thorax,.78),o.thoraxMat||o.mat,bodyAlpha),
    B(-2.5,4.2,4,5,3.2,3.5,head,o.headMat||o.mat,headAlpha),
    B(-1.8,6.4,4.1,3.6,1.8,1.4,shadeColor(head,1.08),o.headMat||o.mat,headAlpha),
    B(-3.2,4.9,4.7,1.6,1.2,2.4,eye,o.eyeMat||'slime'),
    B(1.6,4.9,4.7,1.6,1.2,2.4,eye,o.eyeMat||'slime'),
    B(-2.75,5.2,6.5,.8,.8,.9,'#ffffff','glass',.92),
    B(1.95,5.2,6.5,.8,.8,.9,'#ffffff','glass',.92),
    B(-.9,6.4,3.8,1.8,1.5,1.2,shadeColor(prob,.82),o.probMat||'bone',o.probAlpha),
    B(-.85,7.6,4+(frame?0:.55),1.7,o.probDepth||3.2,1,prob,o.probMat||'bone',o.probAlpha),
    B(-.45,7.7+(o.probDepth||3.2),4.1+(frame?.1:.45),.9,.9,.9,shadeColor(prob,1.18),o.probMat||'glass',o.probAlpha===undefined?.88:o.probAlpha),
  ];
  const legColor=o.legColor||shadeColor(o.color,.65);
  boxes.push.apply(boxes,o.legs||enemyVoxLegs(frame,legColor,o.legMat||o.mat,o.legSpan||0,o.legReach||0,o.legLift||0));
  return boxes;
}
function enemyVoxBuild(type,frame){
  const boxes=[];
  switch(type){
    case 'culex':
      boxes.push.apply(boxes,enemyVoxCore({color:'#b08d57',mat:'bone',thoraxMat:'wood',headColor:'#9d7948',probColor:'#5b3a1b'} ,frame));
      boxes.push(B(-1,-5,4,2,5,1,'#d7c48d','wood'));
      boxes.push.apply(boxes,mirrorX([B(1,7,5,1,1,1,'#cbb589','bone')]));
      break;
    case 'aedes':
      boxes.push.apply(boxes,enemyVoxCore({color:'#2b3542',mat:'stone',thoraxMat:'bone',headMat:'bone',eyeColor:'#ff6f7a',probColor:'#d9e4f2'} ,frame));
      boxes.push(B(-2,-5,4,4,1,1,'#edf4fb','glass'));
      boxes.push(B(-2,0,5,4,1,1,'#edf4fb','glass'));
      boxes.push.apply(boxes,mirrorX([B(6,3+(frame?1:0),3,1,1,1,'#f4fbff','glass'),B(8,-5-(frame?1:-1),1,1,1,1,'#f4fbff','glass')]));
      break;
    case 'anopheles':
      boxes.push.apply(boxes,enemyVoxCore({color:'#8e4a3a',mat:'bone',thoraxMat:'wood',probColor:'#d6453a',probMat:'slime',probDepth:4,eyeColor:'#ff8a7a'} ,frame));
      boxes.push(B(-1,-6,4,2,5,1,'#5a0a0a','stone'));
      boxes.push(B(0,-10,3,1,1,2,'#d6453a','slime'));
      boxes.push(B(-1,8,3,2,1,2,'#cf3e36','slime'));
      break;
    case 'toxin':
      boxes.push.apply(boxes,enemyVoxCore({color:'#7cb342',mat:'slime',thoraxMat:'bone',headColor:'#90c84e',probColor:'#d8ff9d',probMat:'glass',eyeColor:'#ffee77',abdAlpha:.92} ,frame));
      boxes.push.apply(boxes,mirrorX([B(2,-6,4,2,2,2,'#dfff95','slime',.94),B(3,-1,5,2,2,2,'#c9ff73','slime',.92)]));
      boxes.push(B(-1,-4,5,2,2,1,'#f2ffb6','glass',.8));
      break;
    case 'crane':
      boxes.push(B(-1,-9,4,2,4,2,'#8a7357','wood'));
      boxes.push(B(-1,-5,3,2,4,2,'#8a7357','wood'));
      boxes.push(B(-2,-1,4,4,3,3,'#7a8494','bone'));
      boxes.push(B(-2,2,5,4,3,2,'#8f99aa','bone'));
      boxes.push(B(-2,5,4,4,2,2,'#7a8494','bone'));
      boxes.push(B(-3,6,5,1,1,2,'#ff8b76','slime'));
      boxes.push(B(2,6,5,1,1,2,'#ff8b76','slime'));
      boxes.push(B(-1,7,5,2,4,1,'#d5c6a4','bone'));
      boxes.push.apply(boxes,enemyVoxLongLegs(frame,'#6a5847','wood'));
      boxes.push(B(-1,-11,4,2,2,1,'#c8ae86','wood'));
      boxes.push(B(-1,2,6,2,2,1,'#a7b1c1','bone'));
      break;
    case 'bomber':
      boxes.push(B(-3,-8,2,6,6,5,'#fb8c00','stone'));
      boxes.push(B(-2,-3,3,4,4,3,'#ffb24c','metal'));
      boxes.push(B(-3,-6,4,6,1,1,'#5d3f25','metal'));
      boxes.push(B(-2,-1,4,4,1,1,'#5d3f25','metal'));
      boxes.push(B(-3,1,3,6,4,4,'#6a584d','stone'));
      boxes.push(B(-2,5,4,4,2,3,'#6a584d','bone'));
      boxes.push(B(-3,6,5,1,1,2,'#ff6f61','slime'));
      boxes.push(B(2,6,5,1,1,2,'#ff6f61','slime'));
      boxes.push(B(-1,7,5,2,2,1,'#ffd299','bone'));
      boxes.push(B(0,-9,6,1,1,2,'#3d2c20','wood'));
      boxes.push(B(0,-9,8,1,1,2,'#ffd54f','fire'));
      boxes.push.apply(boxes,enemyVoxLegs(frame,'#5b4638','stone',0,0,0));
      break;
    case 'blood':
      boxes.push.apply(boxes,enemyVoxCore({color:'#9f2020',mat:'bone',thoraxMat:'stone',headColor:'#7f1c1c',probColor:'#7a0c0c',eyeColor:'#ff8c8c',legColor:'#572020'} ,frame));
      boxes.push(B(-3,-9,2,6,7,6,'#e53935','slime',.78));
      boxes.push(B(-2,-8,5,4,4,2,'#ff7b7f','slime',.62));
      boxes.push(B(-2,-6,4,2,3,1,'#ffd5d7','glass',.6));
      break;
    case 'splitter':
      boxes.push.apply(boxes,enemyVoxCore({color:'#8e24aa',mat:'stone',thoraxMat:'bone',probColor:'#f0b6ff',probMat:'glass',eyeColor:'#ff92ff'} ,frame));
      boxes.push(B(-3,-8,3,2,6,4,'#b455cf','stone'));
      boxes.push(B(1,-8,3,2,6,4,'#b455cf','stone'));
      boxes.push(B(-1,-8,2,2,6,4,'#2a0a34','stone'));
      boxes.push(B(-1,-1,3,2,6,1,'#d36bff','glass',.55));
      break;
    case 'mother':
      boxes.push.apply(boxes,enemyVoxCore({color:'#ec407a',mat:'wool',thoraxMat:'bone',headColor:'#d93e75',probColor:'#ffd6e5',probMat:'bone',eyeColor:'#ff7aa8'} ,frame));
      boxes.push(B(-3,-8,2,6,6,5,'#f06292','slime',.86));
      boxes.push.apply(boxes,[
        B(-3,-3,0,2,2,2,'#ffd1e0','slime',.92),
        B(1,-3,0,2,2,2,'#ffd1e0','slime',.92),
        B(-1,-1,0,2,2,2,'#ffd1e0','slime',.92),
        B(-1,-5,0,2,2,2,'#ffb6d0','slime',.9),
      ]);
      boxes.push(B(-1,-9,6,2,2,1,'#ff9ec4','glass',.65));
      break;
    case 'stealth':
      boxes.push.apply(boxes,enemyVoxCore({color:'#7f95a3',mat:'glass',thoraxMat:'stone',thoraxColor:'#566d7a',headMat:'bone',headColor:'#68828e',probColor:'#d9ebf5',probMat:'glass',eyeColor:'#ffd8dd',abdAlpha:.32,bodyAlpha:.78,headAlpha:.72,probAlpha:.45,legColor:'#8db1bf',legMat:'glass'} ,frame));
      boxes.push(B(-1,-6,5,2,6,1,'#d6edf6','glass',.22));
      boxes.push(B(-2,-9,2,4,2,1,'#c2dce8','glass',.16));
      break;
    case 'diver':
      boxes.push(B(-1,-9,3,2,3,2,'#1d847b','bone'));
      boxes.push(B(-2,-6,2,4,4,3,'#23958a','glass',.82));
      boxes.push(B(-3,-2,2,6,6,3,'#45bdb3','glass',.68));
      boxes.push(B(-2,2,3,4,4,3,'#2f978d','bone'));
      boxes.push(B(-2,5,4,4,2,2,'#2a7d75','bone'));
      boxes.push(B(-3,6,5,1,1,2,'#8ff6ea','glass',.78));
      boxes.push(B(2,6,5,1,1,2,'#8ff6ea','glass',.78));
      boxes.push(B(-1,7,5,2,4,1,'#c5fff8','glass',.46));
      boxes.push(B(-4,-3,4,2,5,1,'#97efe4','glass',.4));
      boxes.push(B(2,-3,4,2,5,1,'#97efe4','glass',.4));
      boxes.push.apply(boxes,enemyVoxLegs(frame,'#1a655f','bone',0,-1,0));
      break;
    case 'virus':
      boxes.push.apply(boxes,enemyVoxCore({color:'#a7b32b',mat:'slime',thoraxMat:'bone',headColor:'#8f9a25',probColor:'#ebf58f',probMat:'glass',eyeColor:'#ffea66',abdAlpha:.78} ,frame));
      boxes.push(B(-3,-8,2,6,6,5,'#a5bc39','slime',.72));
      boxes.push.apply(boxes,mirrorX([
        B(3,-7,4,1,2,1,'#dcf06a','slime',.84),
        B(2,-3,4,1,2,1,'#dcf06a','slime',.84),
        B(3,1,5,1,2,1,'#dcf06a','slime',.84),
      ]));
      boxes.push(B(-1,-10,4,2,1,2,'#d8ec66','slime',.9));
      break;
    case 'leech':
      boxes.push.apply(boxes,enemyVoxCore({color:'#c62828',mat:'bone',thoraxMat:'stone',abdColor:'#9f1d1d',probColor:'#ff5252',probMat:'slime',probDepth:6,eyeColor:'#ff8f8f'} ,frame));
      boxes.push(B(-1,12,4,2,2,1,'#ffffff','glass',.5));
      boxes.push(B(-2,-7,3,4,4,4,'#7a0c0c','slime',.55));
      break;
    case 'caller':
      boxes.push.apply(boxes,enemyVoxCore({color:'#5c6bc0',mat:'bone',thoraxMat:'metal',headColor:'#6576c9',probColor:'#c6cef8',probMat:'glass',eyeColor:'#ff8cab'} ,frame));
      boxes.push(B(-2,7,4,4,3,2,'#98a6de','metal'));
      boxes.push(B(-1,10,4,2,2,2,'#e5ebff','glass',.45));
      boxes.push(B(-1,4,7,2,1,2,'#8a97ef','glass',.42));
      boxes.push(B(-1,1,8,2,1,1,'#7483df','glass',.4));
      break;
    case 'armored':
      boxes.push(B(-3,-8,2,6,6,4,'#546e7a','metal'));
      boxes.push(B(-3,-4,5,6,2,1,'#7c919e','metal'));
      boxes.push(B(-3,-2,3,6,5,4,'#607d8b','metal'));
      boxes.push(B(-3,3,5,6,2,1,'#9fb3bd','metal'));
      boxes.push(B(-2,5,4,4,2,3,'#78909c','metal'));
      boxes.push(B(-3,6,5,1,1,2,'#ff8b7c','slime'));
      boxes.push(B(2,6,5,1,1,2,'#ff8b7c','slime'));
      boxes.push(B(-1,7,5,2,2,1,'#c4d5db','metal'));
      boxes.push.apply(boxes,mirrorX([B(3,-6,3,2,4,2,'#8297a1','metal'),B(3,0,3,2,3,2,'#8297a1','metal')]));
      boxes.push(B(-1,-10,3,2,2,1,'#8297a1','metal'));
      boxes.push.apply(boxes,enemyVoxLegs(frame,'#40505a','metal',1,0,-1));
      break;
    case 'jammer':
      boxes.push.apply(boxes,enemyVoxCore({color:'#7350b6',mat:'metal',thoraxMat:'bone',headColor:'#855fc7',probColor:'#c8b9f1',probMat:'glass',eyeColor:'#ffc0d9'} ,frame));
      boxes.push(B(-2,-7,3,4,5,4,'#6e4daf','bone'));
      boxes.push(B(-1,2,8,2,1,1,'#a67ef1','glass',.45));
      boxes.push.apply(boxes,[
        B(-1,5,7,1,1,3,'#c8bbf5','glass',.42),
        B(-1,6,9,2,1,2,'#efe8ff','glass',.32),
        B(0,1,7,1,1,4,'#c8bbf5','glass',.42),
        B(0,2,10,1,1,2,'#efe8ff','glass',.32),
      ]);
      boxes.push.apply(boxes,mirrorX([B(3,-2,4,2,3,2,'#a67ef1','glass',.32)]));
      break;
    default:
      boxes.push.apply(boxes,enemyVoxCore({color:ENEMY_TYPES[type].body,mat:'bone'},frame));
      break;
  }
  return boxes;
}
function enemyVoxTexFor(type,frame,yaw){
  return voxTex(enemyVoxModelKeys[type][frame],function(){ return enemyVoxBuild(type,frame); },yaw,8);
}
function enemyVoxEggTex(){
  return voxTex('enemyVox_egg',function(){
    return [
      B(-2.4,-2.5,0,4.8,5,2.2,'#f3b5cf','slime',.92),
      B(-3.3,-2.4,2,6.6,4.8,2.2,'#ffe4ef','bone',.98),
      B(-2.5,-1.5,4,5,3,2.1,'#fff2f7','bone',.98),
      B(-1.2,-.9,6.1,2.4,1.8,1.1,'#fffafd','bone',.94),
      B(-2,0,2.1,1.3,1.2,1.3,'#ffb4d0','slime',.92),
      B(.8,.7,3.2,1.3,1.1,1.2,'#ff9bc0','slime',.9),
      B(-.9,-.5,2.3,1.6,1.2,1.3,'#ffd2e1','slime',.88),
      B(-.5,-1.2,4.4,1,1.1,1.1,'#ffdbe8','glass',.62),
    ];
  },0,1);
}

function enemyFxPhase(e,rate=1,offset=0){ return FX.t*rate+e.seed*.731+offset; }
function enemyFxPulse(e,rate=1,offset=0){ return .5+.5*Math.sin(enemyFxPhase(e,rate,offset)); }
function enemyFxSaw(e,rate=1,offset=0){
  const t=FX.t*rate+e.seed*.173+offset;
  return t-Math.floor(t);
}
function enemyFxPoint(x,y,phi,right,forward,lift=0){
  const c=Math.cos(phi), s=Math.sin(phi);
  return { x:x+c*forward-s*right, y:y+s*forward+c*right-lift };
}
function enemyFxLod(e){
  const dp=dist(e,player);
  return { dp, level:dp<170?2:dp<330?1:0 };
}

function enemyVoxWingDraw(l,e,x,y,phi,scale,alpha,hurt){
  const base=phi+Math.PI/2;
  const flap=Math.sin(e.wingPhase)*(.22-hurt*.1);
  const wing=enemyVoxWingStyles[e.type]||enemyVoxWingStyles.default;
  for(const side of [-1,1]){
    if(hurt>.82&&side===-1) continue;
    const droop=(hurt>.5&&side===-1)?.9:0;
    const dx=Math.cos(base)*side*e.r*.62-Math.cos(phi)*e.r*.14;
    const dy=Math.sin(base)*side*e.r*.62-Math.sin(phi)*e.r*.14-e.r*.16;
    sprite(l,scene.textures.wing,x+dx,y+dy,wing.w*scale*(droop?.72:1),wing.h*scale,wing.tint,alpha*(droop?wing.alpha*.58:wing.alpha),base+side*(.44+flap+droop));
  }
}
function enemyVoxOrbitBlock(l,cx,cy,r,ang,size,color,alpha,mat,blend){
  blk(l,cx+Math.cos(ang)*r,cy+Math.sin(ang)*r,size,color,alpha,mat,blend);
}
function enemyVoxDrawAura(l,g,e,x,y,phi,alpha,hurt){
  const pulse=.5+.5*Math.sin(FX.t*5+e.seed), t=FX.t+e.seed*.13, dp=dist(e,player), lod=dp<170?2:dp<330?1:0;
  const vis=.45+.55*alpha;
  switch(e.type){
    case 'bomber':
      glow(l,x,y,e.r*2.65,'#ff7a1a',(.18+pulse*.18)*vis);
      if(lod) blk(l,x,y-e.r*.8-Math.sin(FX.t*14+e.seed)*2,Math.max(4,e.r*.26+2),'#ffd54f',.62*vis,'fire','add');
      if(dp<170&&Math.floor(FX.t*(8+(170-dp)/12))%2) glow(l,x,y,e.r*3.15,'#ff2a1a',.52*vis);
      break;
    case 'blood':
      glow(l,x,y,e.r*2.4,'#ff1744',(.12+pulse*.14)*vis);
      /* 饱血蚊：腹部持续渗血滴落，血珠沿身体下方循环滑落（纯画面动画） */
      {
        const drop=(FX.t*1.4+e.seed*5)%1;
        if(lod&&drop>.35){ const dy=(drop-.35)/.65;
          blk(l,x+Math.sin(FX.t*7+e.seed*3)*e.r*.16,y+e.r*(.3+dy*.8),Math.max(3,e.r*.15),'#b71c1c',.6*vis,'slime'); }
      }
      break;
    case 'leech':
      glow(l,x,y,e.r*2.05,'#ff3b3b',(.14+((e.feedT||0)>0?.22:0))*vis); break;
    case 'toxin':
      glow(l,x,y,e.r*2.35,'#9cff57',(.12+pulse*.08)*vis);
      if(lod){
        enemyVoxOrbitBlock(l,x,y,e.r*1.2,t*1.4,Math.max(3,e.r*.18),'#dfff88',.58*vis,'slime','add');
        enemyVoxOrbitBlock(l,x,y,e.r*1.45,t*1.4+Math.PI,Math.max(3,e.r*.15),'#c4ff5e',.46*vis,'slime','add');
      }
      break;
    case 'virus':
      glow(l,x,y,e.r*2.45,'#d4ff3a',(.14+pulse*.08)*vis);
      for(let i=0;i<(lod>1?4:2);i++) enemyVoxOrbitBlock(l,x,y,e.r*(1.35+.1*Math.sin(t*2+i)),t*1.7+i*TAU/(lod>1?4:2),Math.max(3,e.r*.17),'#eefc6a',.56*vis,'slime','add');
      if(lod){ penMat(g,'glass'); hexRing(g,x,y,e.r*2.05,'#d4ff3a',.12*vis,1,FX.t*.2); }
      break;
    case 'mother':
      glow(l,x,y,e.r*2.45,'#ff6fa8',(.16+pulse*.08)*vis);
      if(lod){ penMat(g,'slime'); hexRing(g,x,y,e.r*1.92,'#ff9ec4',.18*vis,1.5,-FX.t*.35); }
      break;
    case 'caller':
      glow(l,x,y,e.r*2.2,'#8c9eff',.15*vis);
      for(let i=0;i<(lod>1?3:2);i++) enemyVoxOrbitBlock(l,x,y,e.r*1.45,FX.t*1.15+i*TAU/(lod>1?3:2),Math.max(3,e.r*.15),'#c5cae9',.54*vis,'glass','add');
      break;
    case 'jammer':
      glow(l,x,y,e.r*2.35,'#b388ff',(.16+pulse*.08)*vis);
      if(lod){
        enemyVoxOrbitBlock(l,x,y,e.r*1.18,t*2.1,Math.max(3,e.r*.15),'#f0e0ff',.62*vis,'spark','add');
        enemyVoxOrbitBlock(l,x,y,e.r*1.18,t*2.1+Math.PI,Math.max(3,e.r*.15),'#f0e0ff',.62*vis,'spark','add');
      }
      if(lod&&dp<250){ penMat(g,'glass'); hexRing(g,x,y,190,'#b388ff',(.08+(dp<190?.06:0))*vis,1.5,FX.t*.25); }
      break;
    case 'diver':
      glow(l,x,y,e.r*2.05,'#3ff0d8',.14*vis);
      enemyVoxOrbitBlock(l,x-Math.cos(phi)*e.r*.4,y-Math.sin(phi)*e.r*.4,e.r*.9,phi+Math.PI,Math.max(3,e.r*.17),'#7fffee',.5*vis,'glass','add');
      if(e.specialCd<.6&&!e.dive) glow(l,x,y,e.r*3.15,'#ff3b30',(.56*(1-e.specialCd/.6)+.16)*vis);
      if(e.dive) glow(l,x,y,e.r*2.75,'#7fffee',.54*vis);
      break;
    case 'anopheles':
      glow(l,x,y,e.r*1.9,'#d6453a',.1*vis);
      blk(l,x,y+e.r*.72,Math.max(3,e.r*.16),'#7a0c0c',.55*vis,'slime');
      break;
    case 'aedes':
      glow(l,x,y,e.r*1.75,'#9fb8d0',.08*vis); break;
    case 'splitter':
      glow(l,x,y,e.r*2.05,'#d36bff',.14*vis);
      if(lod){
        enemyVoxOrbitBlock(l,x,y,e.r*.95,t*2.4,Math.max(3,e.r*.16),'#e8b4ff',.4*vis,'glass','add');
        enemyVoxOrbitBlock(l,x,y,e.r*.95,t*2.4+Math.PI,Math.max(3,e.r*.16),'#e8b4ff',.4*vis,'glass','add');
      }
      break;
    case 'stealth':
      if(lod&&alpha<.4){ penMat(g,'glass'); hexRing(g,x,y,e.r*1.28+Math.sin(FX.t*3+e.seed)*2,'#d9ecf5',.25,1,FX.t*.2); }
      break;
    case 'crane':
      if(lod&&Math.floor(FX.t*2+e.seed)%2) blk(l,x,y+e.r*1.12,Math.max(4,e.r*.2),'#6b5a48',.18,'wood');
      break;
  }
  void hurt;
}
function enemyVoxDrawWounds(l,g,e,x,y,phi,hurt){
  const n=Math.floor(hurt*4.99), c=Math.cos(phi), s=Math.sin(phi);
  for(let k=0;k<n;k++){
    const a=e.seed*(k+1.3)+k*2.1, lx=Math.cos(a)*e.r*.36, ly=Math.sin(a)*e.r*.5+e.r*.08;
    const wx=x+lx*c-ly*s, wy=y+lx*s+ly*c;
    blk(l,wx,wy,Math.max(3,e.r*(.16+k*.02)),'#5a0a0a',.88,'slime');
    blk(l,wx-1,wy-1,Math.max(2,e.r*.08),'#e53935',.9,'fire','add');
    if(hurt>.6&&k>=2){ penMat(g,'stone'); line(g,wx,wy,wx+Math.cos(a+1)*e.r*.5,wy+Math.sin(a+1)*e.r*.5,'#2a0505',1.2,.8); }
  }
}
function enemyVoxShieldFx(l,g,e,x,y){
  const rr=e.r*(e.type==='armored'?1.72:1.58), tt=FX.t*(e.type==='armored'?.85:1.1)+e.seed*.03;
  if(e.shield>0){
    for(let i=0;i<6;i++){
      const a=tt+i*TAU/6, size=Math.max(3.5,e.r*(e.type==='armored'?.18:.15));
      blk(l,x+Math.cos(a)*rr,y+Math.sin(a)*rr*.72,Math.max(3,size),e.type==='armored'?'#d7e1e6':'#bfe7ff',e.type==='armored'?.86:.76,e.type==='armored'?'metal':'glass',e.type==='armored'?'add':undefined);
      if(e.type==='armored'&&i%2===0) blk(l,x+Math.cos(a+TAU/12)*rr*.88,y+Math.sin(a+TAU/12)*rr*.62,Math.max(3,e.r*.12),'#90a4ae',.62,'metal');
    }
    penMat(g,e.type==='armored'?'metal':'glass');
    if(e.type==='armored'){
      hexRing(g,x,y,e.r*1.7,'#b0c4d0',.85,2.5,FX.t*.4);
      hexRing(g,x,y,e.r*1.45,'#78909c',.5,1.5,-FX.t*.3);
    }else{
      hexRing(g,x,y,e.r*1.65,e.shieldHit>0?'#ffffff':'#64b5f6',.82,2,FX.t*.35);
    }
  }else if(e.shieldHit>0){
    for(let i=0;i<3;i++){
      const a=tt+i*TAU/3;
      blk(l,x+Math.cos(a)*e.r*1.7,y+Math.sin(a)*e.r*1.25,Math.max(3,e.r*.13),'#ffffff',.72,'glass','add');
    }
    penMat(g,'glass');
    hexRing(g,x,y,e.r*1.82,'#ffffff',.9,3,FX.t);
  }
}
function enemyVoxEliteRing(l,e,x,y){
  const rr=e.r*1.75, t=FX.t*1.5;
  for(let i=0;i<6;i++){
    const a=t+i*TAU/6;
    blk(l,x+Math.cos(a)*rr,y+Math.sin(a)*rr,Math.max(4,e.r*.18),'#ffd54f',.9,'metal','add');
  }
  const cy=y-e.r*1.9;
  blk(l,x,cy,Math.max(4,e.r*.22),'#fff3b0',.95,'metal','add');
  blk(l,x-e.r*.22,cy+e.r*.16,Math.max(3,e.r*.14),'#ffd54f',.9,'metal');
  blk(l,x+e.r*.22,cy+e.r*.16,Math.max(3,e.r*.14),'#ffd54f',.9,'metal');
  blk(l,x,cy-e.r*.16,Math.max(3,e.r*.12),'#ff7ab6',.88,'glass','add');
  glow(l,x,y,e.r*2.35,'#ffd54f',.18);
}
function enemyVoxStatusFx(l,g,e,x,y){
  const lod=enemyFxLod(e).level;
  if(e.burnT>0){
    glow(l,x,y,e.r*1.75,'#ff8a30',.5);
    const rise=(FX.t*3+e.seed)%1;
    blk(l,x-Math.sin(FX.t*9+e.seed)*e.r*.12,y-e.r*(.55+rise*.6),Math.max(4,e.r*.2),'#ffd54f',.8,'fire','add');
    blk(l,x+Math.cos(FX.t*7+e.seed)*e.r*.15,y-e.r*(.25+rise*.45),Math.max(3,e.r*.16),'#ff8a30',.7,'fire','add');
    if(lod>1) blk(l,x+Math.sin(FX.t*11+e.seed)*e.r*.22,y-e.r*(.4+rise*.72),Math.max(3,e.r*.13),'#ff5722',.62,'fire','add');
  }
  if(e.poisoned>0){
    glow(l,x,y,e.r*1.9,'#9cff57',.4);
    enemyVoxOrbitBlock(l,x,y,e.r*1.2,FX.t*2.1+e.seed,Math.max(3,e.r*.15),'#cfff7d',.75,'slime','add');
    enemyVoxOrbitBlock(l,x,y,e.r*.9,-FX.t*1.7+e.seed,Math.max(3,e.r*.14),'#9cff57',.7,'slime','add');
    if(lod) blk(l,x+Math.sin(FX.t*2.3+e.seed)*e.r*.42,y-e.r*.55-Math.cos(FX.t*2.7+e.seed)*2,Math.max(3,e.r*.13),'#edffb2',.5,'glass');
  }
  if(e.shocked>0){
    penMat(g,'spark','add');
    for(let i=0;i<3;i++){
      const aa=e.seed+i*TAU/3+FX.t*8;
      line(g,x+Math.cos(aa)*e.r*.6,y+Math.sin(aa)*e.r*.6,x+Math.cos(aa+.45)*e.r*1.55,y+Math.sin(aa+.45)*e.r*1.55,'#bfeaff',1.4,.88);
      blk(l,x+Math.cos(aa+1.1)*e.r*.95,y+Math.sin(aa+1.1)*e.r*.95,Math.max(3,e.r*.14),'#ffffff',.8,'spark','add');
    }
    glow(l,x,y,e.r*1.8,'#7fd4ff',.4);
  }
  if(e.frozen>0){
    glow(l,x,y,e.r*1.65,'#8fdcff',.34);
    for(let i=0;i<5;i++){
      const aa=i*TAU/5+.35;
      blk(l,x+Math.cos(aa)*e.r*.95,y+Math.sin(aa)*e.r*.78,Math.max(4,e.r*.22),'#b3ecff',.7,'glass');
    }
    if(lod){ penMat(g,'glass'); hexRing(g,x,y,e.r*1.28,'#e1f5fe',.72,1.5,-FX.t*.25); }
  }else if(e.frostHit>0) glow(l,x,y,e.r*1.6,'#8fdcff',.5);
}

function enemyVoxDrawSpawnCocoon(l,g,e,x,y,phi,spawn){
  if(spawn>=1) return;
  const shell=1-spawn, lod=enemyFxLod(e).level;
  const n=lod>1?4:2;
  for(let i=0;i<n;i++){
    const a=e.seed*.07+i*TAU/n+FX.t*.35;
    const q=Math.max(0,shell-.06*i);
    const p=enemyFxPoint(x,y,phi,Math.cos(a)*e.r*(.38+q*.9),Math.sin(a)*e.r*(.35+q*.78),e.r*(.12+q*.92));
    blk(l,p.x,p.y,Math.max(3,e.r*(.13+q*.05)),'#d8e8f5',(.18+.34*q)*Math.max(.4,spawn+.3),'glass');
    if(lod>1&&q>.2) blk(l,(p.x+x)*.5,(p.y+y-e.r*.2)*.5,Math.max(3,e.r*.1),'#fff8ff',.3*q,'glass','add');
  }
  if(lod){
    penMat(g,'glass');
    hexRing(g,x,y,e.r*(1.02+shell*.42),'#eef5ff',.08+.18*shell,1.2,-FX.t*.6);
  }
}
function enemyVoxDrawTypeFx(l,g,e,x,y,phi,alpha,hurt){
  const info=enemyFxLod(e), lod=info.level;
  if(!lod) return;
  const t=enemyFxPhase(e,1.25), pulse=enemyFxPulse(e,2.3), tip=enemyFxPoint(x,y,phi,0,e.r*.96,e.r*.45);
  const throat=enemyFxPoint(x,y,phi,0,e.r*.38,e.r*.28), belly=enemyFxPoint(x,y,phi,0,-e.r*.54,e.r*.18);
  const tail=enemyFxPoint(x,y,phi,0,-e.r*.9,e.r*.18), left=enemyFxPoint(x,y,phi,e.r*.58,-e.r*.05,e.r*.08);
  const right=enemyFxPoint(x,y,phi,-e.r*.58,-e.r*.05,e.r*.08);
  switch(e.type){
    case 'culex':{
      const quiver=enemyFxPoint(x,y,phi,Math.sin(t*9)*e.r*.05,e.r*.98,e.r*.42);
      blk(l,quiver.x,quiver.y,Math.max(3,e.r*.13),'#efe1ba',.6*alpha,'glass');
      if(lod>1){
        blk(l,left.x,left.y-e.r*.18,Math.max(3,e.r*.12),'#d8e0ea',.22,'glass');
        blk(l,right.x,right.y-e.r*.18,Math.max(3,e.r*.12),'#d8e0ea',.22,'glass');
      }
      break;
    }
    case 'aedes':
      for(let i=0;i<(lod>1?2:1);i++){
        const p=enemyFxPoint(x,y,phi,0,-e.r*(.48+i*.36+enemyFxSaw(e,5.2,i*.21)*.2),e.r*(.2-i*.04));
        blk(l,p.x,p.y,Math.max(3,e.r*(.12-i*.02)),'#ecf4fb',.24-i*.06,'glass');
      }
      break;
    case 'anopheles':{
      const drip=enemyFxSaw(e,1.7), p=enemyFxPoint(x,y,phi,Math.sin(t*2)*e.r*.03,e.r*(1+.04*Math.sin(t*6)),e.r*.38-Math.max(0,drip-.58)*e.r*.85);
      blk(l,tip.x,tip.y,Math.max(3,e.r*.13),'#7a0c0c',.55,'slime');
      if(drip>.38) blk(l,p.x,p.y,Math.max(3,e.r*.14),'#d6453a',.72,'slime');
      if(lod>1&&drip>.88) blk(l,p.x+Math.sin(t)*2,y+e.r*1.02,Math.max(3,e.r*.11),'#7a0c0c',.34,'slime');
      break;
    }
    case 'toxin':
      for(let i=0;i<(lod>1?2:1);i++){
        const rise=(FX.t*.65+e.seed*.09+i*.41)%1, p=enemyFxPoint(x,y,phi,Math.sin(t+i*.8)*e.r*.42,-e.r*.35+rise*e.r*.38,e.r*(.1+rise*.82));
        blk(l,p.x,p.y,Math.max(3,e.r*(.13+rise*.04)),'#d8ff95',.44+.18*(1-rise),'slime','add');
        if(lod>1&&rise>.75) blk(l,p.x,p.y-e.r*.08,Math.max(3,e.r*.09),'#f6ffd1',.34,'glass');
      }
      break;
    case 'virus':
      for(let i=0;i<(lod>1?3:2);i++){
        const a=t*1.4+i*TAU/(lod>1?3:2), p=enemyFxPoint(x,y,phi,Math.cos(a)*e.r*.75,Math.sin(a)*e.r*.42,e.r*(.25+.12*Math.sin(a*2)));
        blk(l,p.x,p.y,Math.max(3,e.r*.12),'#efff88',.58,'slime','add');
      }
      break;
    case 'bomber':{
      const lit=e.fuse>0?1-clamp(e.fuse/.8,0,1):Math.max(0,(140-info.dp)/140), fuseTip=enemyFxPoint(x,y,phi,0,-e.r*(.55-.28*lit),e.r*(.95+.12*lit));
      blk(l,fuseTip.x,fuseTip.y,Math.max(3,e.r*.14),'#ffd54f',.78,'fire','add');
      if(lod>1){
        blk(l,fuseTip.x+Math.sin(t*10)*2,fuseTip.y-e.r*.16,Math.max(3,e.r*.1),'#ff7a1a',.62,'fire','add');
        blk(l,belly.x,belly.y,Math.max(3,e.r*.12),'#ff5f43',.18+.42*lit,'fire','add');
      }
      break;
    }
    case 'blood':{
      const slosh=Math.sin(t*3.2), slosh2=Math.sin(t*2.3+1.7);
      blk(l,belly.x,belly.y+slosh*e.r*.08,Math.max(4,e.r*.23),'#ff6b76',.38,'slime');
      blk(l,tail.x,tail.y+slosh2*e.r*.08,Math.max(3,e.r*.16),'#b71c1c',.42,'slime');
      if(hurt>.28||e.hp<e.maxhp*.45){
        const drip=enemyFxSaw(e,1.2,.17);
        if(drip>.54){
          const p=enemyFxPoint(x,y,phi,Math.sin(t*5)*e.r*.05,-e.r*.42,e.r*.02-drip*e.r*.8);
          blk(l,p.x,p.y,Math.max(3,e.r*.12),'#b71c1c',.56,'slime');
        }
      }
      break;
    }
    case 'splitter':
      for(let i=0;i<(lod>1?2:1);i++){
        const p=enemyFxPoint(x,y,phi,0,-e.r*(.62+i*.25),e.r*(.22+i*.04));
        blk(l,p.x,p.y,Math.max(3,e.r*(.14-i*.02)),'#e4b2ff',.3-i*.08,'glass','add');
      }
      break;
    case 'mother':
      for(let i=0;i<(lod>1?3:2);i++){
        const a=i-(lod>1?1:.5), p=enemyFxPoint(x,y,phi,a*e.r*.18,-e.r*(.54-.05*Math.sin(t*4+i)),e.r*(.08+.08*Math.sin(t*4+i)));
        blk(l,p.x,p.y,Math.max(3,e.r*.13),'#ffd8e8',.62,'slime');
      }
      blk(l,tail.x+Math.sin(t*2.4)*e.r*.1,tail.y-e.r*.3,Math.max(3,e.r*.11),'#ffb4cf',.42,'glass','add');
      break;
    case 'stealth':
      for(let i=0;i<(lod>1?3:1);i++){
        const cloak=Math.max(.1,1-alpha), a=i*2.1+e.seed*.4, p=enemyFxPoint(x,y,phi,Math.sin(a+t)*e.r*(.15+.55*cloak),-e.r*.25+Math.cos(a+t*1.2)*e.r*.28,e.r*(.18+.62*cloak));
        blk(l,p.x,p.y,Math.max(3,e.r*.11),'#d8edf7',(.16+.32*cloak)*alpha,'glass');
      }
      break;
    case 'diver':
      for(let i=0;i<(lod>1?2:1);i++){
        const p=enemyFxPoint(x,y,phi,0,-e.r*(.72+i*.32),e.r*(.16-i*.02));
        blk(l,p.x,p.y,Math.max(3,e.r*(.14-i*.03)),'#9df7ec',.38-i*.1,'glass','add');
      }
      if(e.diveWarn>0){
        const q=1-e.diveWarn/.6, p=enemyFxPoint(x,y,phi,0,e.r*.22,e.r*(.52+.18*q));
        blk(l,p.x,p.y,Math.max(3,e.r*(.12+.06*q)),'#ff6152',.34+.34*q,'fire','add');
      }
      break;
    case 'leech':{
      const gulp=.88+.12*Math.sin(t*4.5+((e.feedT||0)>0?1.5:0));
      blk(l,throat.x,throat.y,Math.max(3,e.r*.14*gulp),'#ff5a5a',.52,'slime');
      blk(l,belly.x,belly.y,Math.max(4,e.r*.18*gulp),'#8e0000',.4,'slime');
      const drip=enemyFxSaw(e,1.55,.21);
      if(drip>.2){
        const p=enemyFxPoint(x,y,phi,Math.sin(t*4)*e.r*.04,e.r*1.04,e.r*.42-(drip-.2)*e.r*1.5);
        blk(l,p.x,p.y,Math.max(3,e.r*.13),'#c62828',.68,'slime');
        if(lod>1&&drip>.9) blk(l,p.x,y+e.r*1.02,Math.max(3,e.r*.1),'#7a0c0c',.34,'slime');
      }
      if(e.feedT>0){
        const sx=player.x, sy=player.y-player.r*.15;
        penMat(g,'slime');
        line(g,sx,sy,tip.x,tip.y,'#7a0c0c',1.1,.42);
        for(let i=0;i<(lod>1?2:1);i++){
          const f=(FX.t*3.4+e.seed*.29+i*.41)%1, bx=sx+(tip.x-sx)*f, by=sy+(tip.y-sy)*f;
          blk(l,bx,by,Math.max(3,e.r*.11),'#ff5252',.68,'slime','add');
        }
      }
      break;
    }
    case 'caller':{
      const ring=e.r*(.72+enemyFxSaw(e,1.25)*.85);
      for(let i=0;i<(lod>1?4:2);i++){
        const a=phi+i*TAU/(lod>1?4:2), px=tip.x+Math.cos(a)*ring*.5, py=tip.y+Math.sin(a)*ring*.36;
        blk(l,px,py,Math.max(3,e.r*.1),'#dfe4ff',.46,'glass','add');
      }
      if(lod>1){
        const note=enemyFxPoint(x,y,phi,e.r*.34*Math.sin(t*2.6),e.r*.74,e.r*(.78+.08*Math.sin(t*3.5)));
        blk(l,note.x,note.y,Math.max(3,e.r*.11),'#8c9eff',.58,'glass');
        blk(l,note.x+2,note.y-e.r*.16,Math.max(3,e.r*.08),'#f6f8ff',.44,'glass');
      }
      break;
    }
    case 'armored':{
      const glint=(FX.t*.9+e.seed*.13)%1, p=enemyFxPoint(x,y,phi,(glint-.5)*e.r*.85,-e.r*.05,e.r*.72);
      blk(l,p.x,p.y,Math.max(3,e.r*.11),'#ffffff',.66,'glass','add');
      if(e.shieldHit>0&&lod>1){
        for(let i=0;i<2;i++){
          const a=t+i*1.8;
          blk(l,x+Math.cos(a)*e.r*1.26,y+Math.sin(a)*e.r*.92,Math.max(3,e.r*.1),'#90a4ae',.62,'metal');
        }
      }
      break;
    }
    case 'jammer':
      for(let i=0;i<(lod>1?3:2);i++){
        const a=t*4.4+i*TAU/3, p=enemyFxPoint(x,y,phi,Math.cos(a)*e.r*.62,Math.sin(a)*e.r*.22,e.r*(.28+.08*Math.cos(a*2)));
        blk(l,p.x,p.y,Math.max(3,e.r*.1),'#efe3ff',.6,'spark','add');
      }
      break;
    case 'crane':
      for(const side of [-1,1]){
        const foot=enemyFxPoint(x,y,phi,side*e.r*.56,-e.r*.12,0);
        const step=Math.sin(t*2.2+side*.8);
        if(step>0||lod>1) blk(l,foot.x,foot.y+e.r*.95,Math.max(3,e.r*.11),'#7d6854',.18+.12*Math.max(0,step),'wood');
      }
      break;
  }
}
function enemyVoxDrawAffixes(l,e,x,y,phi){
  if(!e.affixes||!e.affixes.length) return;
  const lod=enemyFxLod(e).level;
  if(!lod){
    const n=e.affixes.length, by=y-e.r*2.6-8;
    for(let i=0;i<n;i++) blk(l,x-(n-1)*3+i*6,by,4,AFFIXES[e.affixes[i]].color,.95,'stone');
    return;
  }
  const n=e.affixes.length, base=enemyFxPoint(x,y,phi,0,0,e.r*1.92);
  for(let i=0;i<n;i++){
    const id=e.affixes[i], ang=(-Math.PI/2)+(i-(n-1)*.5)*.7, cx=base.x+Math.cos(ang)*e.r*.72, cy=base.y+Math.sin(ang)*e.r*.22;
    switch(id){
      case 'swift':
        blk(l,cx,cy,Math.max(3,e.r*.11),'#4fc3f7',.92,'glass','add');
        blk(l,cx-Math.cos(phi)*e.r*.12,cy-Math.sin(phi)*e.r*.12,Math.max(3,e.r*.08),'#d4f5ff',.62,'glass');
        break;
      case 'giant':
        blk(l,cx,cy,Math.max(4,e.r*.13),'#ff8a65',.92,'stone');
        blk(l,cx-e.r*.16,cy+e.r*.12,Math.max(3,e.r*.08),'#ffb59f',.6,'stone');
        blk(l,cx+e.r*.16,cy+e.r*.12,Math.max(3,e.r*.08),'#ffb59f',.6,'stone');
        break;
      case 'regen':
        blk(l,cx,cy,Math.max(3,e.r*.1),'#66bb6a',.92,'slime');
        blk(l,cx,cy-e.r*.16,Math.max(3,e.r*.08),'#d9ffb6',.58,'glass');
        break;
      case 'volatile':
        blk(l,cx,cy,Math.max(3,e.r*.1),'#ff9800',.92,'fire','add');
        blk(l,cx,cy-e.r*.16,Math.max(3,e.r*.07),'#ffd180',.55,'fire','add');
        break;
      case 'shield':
        blk(l,cx,cy,Math.max(3,e.r*.1),'#64b5f6',.92,'glass','add');
        blk(l,cx-e.r*.13,cy,Math.max(3,e.r*.06),'#dff4ff',.5,'glass');
        blk(l,cx+e.r*.13,cy,Math.max(3,e.r*.06),'#dff4ff',.5,'glass');
        break;
      case 'enraged':
        blk(l,cx-e.r*.12,cy+e.r*.1,Math.max(3,e.r*.08),'#e53935',.86,'fire','add');
        blk(l,cx+e.r*.12,cy+e.r*.1,Math.max(3,e.r*.08),'#e53935',.86,'fire','add');
        blk(l,cx,cy-e.r*.04,Math.max(3,e.r*.08),'#ffb1a8',.55,'fire');
        break;
    }
  }
}

function drawMosquitoVisual(l,g,e){
  penMat(g,'stone');
  if(e.egg){ drawEgg(l,g,e); return; }
  const hurt=clamp(1-e.hp/e.maxhp,0,1), hkRaw=e.hitT>0?clamp(e.hitT/.28,0,1.35):0, hk=hkRaw>1?1+(hkRaw-1)*.28:hkRaw;
  const grow=e.spawnT>0?1-e.spawnT/.45:1, pop=grow<1?Math.max(.05,Math.sin(grow*Math.PI/2)*1.15):1;
  const hitJx=e.flash>.125?((Math.floor(FX.t*90+e.seed*13)%3)-1)*(1.1+e.r*.03):0;
  const hitJy=e.flash>.125?((Math.floor(FX.t*110+e.seed*9)%2?1:-1)*Math.min(1.4,e.r*.04)):0;
  const hitLift=hk*e.r*.16, hitStretch=1+hk*.16;
  const scale=e.r/10*pop*(1+hk*.28), phi=Math.atan2(player.y-e.y,player.x-e.x);
  const frame=Math.floor(FX.t*8+e.seed)%2, yaw=voxYaw(phi,8);
  const x=e.x+Math.cos(e.hitAng)*hk*11+hitJx, y=e.y+Math.sin(e.hitAng)*hk*7+hitJy;
  const frozen=e.frozen>0;
  let alpha=1;
  if(e.behavior==='stealth'){
    const dp=dist(e,player);
    alpha=(dp<90||hk>0)?1:.1+.55*(.5+.5*Math.sin(FX.t*1.7+e.seed))+.4*hurt;
  }
  /* 振翅飞越障碍时整只变半透明，玩家能分辨“它在飞越”而不是“穿墙 bug” */
  if(e.ghostT>0) alpha=Math.min(alpha,.5);
  const u=4.5*scale*(enemyVoxScaleMul[e.type]||1)*hitStretch;
  /* 俯冲 / 冲刺形变：蓄力阶段沿瞄准方向压缩（预备），冲刺阶段沿速度方向拉伸（只作用于画面，不改变判定）。
     e.sweep 覆盖冲锋纵队 / 蚊墙横扫 / 合围等高速直线冲刺 */
  let ux=u, uy=u;
  if(e.dive){
    const dm=Math.hypot(e.dive.vx,e.dive.vy)||1, dx=e.dive.vx/dm, dy=e.dive.vy/dm;
    const k=Math.sin(clamp(1-e.dive.t/.62,0,1)*Math.PI)*.3, st=1+k, sq=1-k*.62;
    ux=(st*dx*dx+sq*dy*dy)*u; uy=(st*dy*dy+sq*dx*dx)*u;
  }else if(e.diveWarn>0){
    const p=clamp(1-e.diveWarn/.6,0,1), dx=Math.cos(e.diveAng), dy=Math.sin(e.diveAng), st=1-.14*p, sq=1+.09*p;
    ux=(st*dx*dx+sq*dy*dy)*u; uy=(st*dy*dy+sq*dx*dx)*u;
  }else if(e.sweep){
    const dm=Math.hypot(e.sweep.vx,e.sweep.vy)||1, dx=e.sweep.vx/dm, dy=e.sweep.vy/dm;
    if(!e.sweep.t0) e.sweep.t0=e.sweep.t;
    const age=e.sweep.t0-e.sweep.t, spd=Math.hypot(e.sweep.vx,e.sweep.vy);
    const ant=age<.07?1-age/.07:0, grow=clamp((age-.07)/.1,0,1), ease=clamp(e.sweep.t/.12,0,1);
    const k=Math.min(.3,.1+spd*.0009)*grow*ease-.09*ant, st=1+k, sq=1-k*.62;
    ux=(st*dx*dx+sq*dy*dy)*u; uy=(st*dy*dy+sq*dx*dx)*u;
  }
  if(e.type==='blood'||e.type==='leech'||e.type==='mother'){
    const swell=(Math.sin(FX.t*(e.type==='mother'?4.2:5.2)+e.seed*.9)*.5+.5)*(e.type==='mother'?.05:.065)+((e.feedT||0)>0?.05:0);
    ux*=1+swell; uy*=1-swell*.38;
  }
  blockShadow(l,x,y+e.r*.96,e.r*.96*(1-hk*.08),(.3+.08*hk)*alpha);
  /* 冲刺速度拖尾：沿运动方向反侧拖出两道渐隐光条，强化“冲刺”读感（纯画面，不影响判定） */
  if(e.sweep){
    const dm=Math.hypot(e.sweep.vx,e.sweep.vy)||1, dx=e.sweep.vx/dm, dy=e.sweep.vy/dm;
    const fade=clamp(Math.hypot(e.sweep.vx,e.sweep.vy)/230,0,1)*clamp(e.sweep.t/.2,0,1)*alpha;
    for(let i=0;i<2;i++){
      const off=(i+1)*7, px=e.x-dx*off, py=e.y-dy*off;
      blk(l,px,py,Math.max(2.4,3.6-i*.6),mixColor('#a7c6e0','#ffffff',i*.35),.36*fade*(1-i*.3),'glass','add');
    }
  }
  enemyVoxDrawAura(l,g,e,x,y,phi,alpha,hurt);
  enemyVoxWingDraw(l,e,x,y-hitLift*.15,phi,scale*(1+hk*.12),alpha,hurt);
  const ent=enemyVoxTexFor(e.type,frame,yaw);
  const tint=frozen?0x8fd8ff:mixColor(enemyVoxNeutralTint,0xa07878,hurt*.7);
  voxDrawStretch(l,ent,x,y+e.r*.58-hitLift,ux,uy,tint,alpha);
  if(e.spawnT>0) enemyVoxDrawSpawnCocoon(l,g,e,x,y-hitLift*.12,phi,grow);
  if(e.flash>0){
    const fa=clamp(e.flash/.16,0,1);
    voxDrawStretch(l,ent,x,y+e.r*.58-hitLift,ux,uy,0xffffff,Math.min(1,fa*1.08)*alpha,false,'add');
    if(fa>.55) voxDraw(l,ent,x,y+e.r*.58-hitLift,u*.985,0xffffff,fa*.32*alpha,false,'add');
  }
  if(hurt>.15) enemyVoxDrawWounds(l,g,e,x,y,phi,hurt);
  enemyVoxDrawTypeFx(l,g,e,x,y-hitLift*.08,phi,alpha,hurt);
  enemyVoxShieldFx(l,g,e,x,y);
  if(e.elite) enemyVoxEliteRing(l,e,x,y);
  enemyVoxDrawAffixes(l,e,x,y,phi);
  enemyVoxStatusFx(l,g,e,x,y);
  if(e.webT>0) webMesh(g,x,y,e.r*1.8,.5);
  if(e.hp<e.maxhp){
    const frac=clamp(e.hp/e.maxhp,0,1);
    const c=frac<.33?'#ff5252':frac<.66?'#ffb74d':'#7eda83';
    blockBar(l,x,y-e.r*2.6,Math.max(e.r*2.15,18),4,frac,c,.98);
  }
}

/* 严格分离玩法与画面：逻辑始终使用 e.r，绘制这一帧临时读取 e.vr。 */
function drawMosquito(l,g,e){
  const r=e.r;
  if(Number.isFinite(e.vr)) e.r=e.vr;
  try{ drawMosquitoVisual(l,g,e); }
  finally{ e.r=r; }
}

function drawEgg(l,g,e){
  penMat(g,'stone');
  const t=FX.t, left=e.egg.t, urgent=left<1.6;
  const pulse=1+Math.sin(t*(4+(5.5-left)*2.4))*.07, shake=urgent?Math.sin(t*50)*2:0;
  const grow=e.spawnT>0?1-e.spawnT/.45:1, x=e.x+shake, y=e.y, r=e.r*pulse;
  const ent=enemyVoxEggTex(), u=2.05*(e.r/10)*grow;
  blockShadow(l,x,y+r*1.02,r*1.02,.28);
  glow(l,x,y,r*2.2,'#ff9ec4',.22+(urgent?.22:0));
  voxDraw(l,ent,x,y+r*.62,u,0xfff6fa,.96);
  for(let i=0;i<3;i++){
    const a=t*2.2+i*2.1, px=x+Math.cos(a)*r*.16, py=y+r*.1+Math.sin(a*1.7)*r*.08-i*2;
    blk(l,px,py,Math.max(4,r*.16-(i===2?1:0)),i===1?'#ffbfd6':'#ffd9e6',.55,'slime');
  }
  for(let i=0;i<2;i++){
    const hatch=enemyFxSaw({seed:e.seed||0},.8,i*.37), aa=t*1.6+i, p={x:x+Math.sin(aa)*r*.38,y:y-r*.25+hatch*r*.25};
    blk(l,p.x,p.y,Math.max(3,r*.11),'#fff8fb',.36,'glass');
  }
  if(urgent){
    penMat(g,'stone');
    line(g,x-r*.32,y-r*.84,x+r*.02,y-r*.22,'#9a1b4c',2,.88);
    line(g,x+r*.02,y-r*.22,x-r*.18,y+r*.16,'#9a1b4c',1.8,.84);
    line(g,x-r*.18,y+r*.16,x+r*.3,y+r*.58,'#9a1b4c',2,.88);
    blk(l,x-r*.05,y-r*.05,Math.max(3,r*.15),'#7a163f',.75,'stone');
    blk(l,x+r*.14,y-r*.22,Math.max(3,r*.12),'#ff9ec4',.58,'slime');
  }
  if(e.spawnT>0) enemyVoxDrawSpawnCocoon(l,g,e,x,y,0,grow);
  penMat(g,'slime');
  arcStroke(g,x,y,r*1.5,-Math.PI/2,-Math.PI/2+TAU*clamp(left/e.egg.max,0,1),'#ff4081',3,.9);
  if(e.hp<e.maxhp) blockBar(l,x,y-r*1.6,r*2,4,clamp(e.hp/e.maxhp,0,1),'#ffb3d1',.96);
  label(l,'虫卵 '+left.toFixed(1)+'s',x,y-r*2,11,'#ffb3d1');
}
