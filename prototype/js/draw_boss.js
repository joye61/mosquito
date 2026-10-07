'use strict';

const bossVoxState = { frameT:NaN, older:null, current:null };
const bossVoxMeta = {
  crane:{ px:11, u:1.68, lift:1.04, shadow:1.2, wingW:2.2, wingH:1.98, wingTint:'#fff4dc', wingAlpha:.3 },
  mother:{ px:11, u:1.66, lift:1.06, shadow:1.26, wingW:2.22, wingH:2, wingTint:'#ffd9e8', wingAlpha:.32 },
  toxin:{ px:11, u:1.64, lift:1.06, shadow:1.28, wingW:2.24, wingH:2.02, wingTint:'#dfffcf', wingAlpha:.28 },
  queen:{ px:11, u:1.69, lift:1.06, shadow:1.31, wingW:2.28, wingH:2.06, wingTint:'#ffe6ef', wingAlpha:.3 },
  mutant:{ px:11, u:1.74, lift:1.07, shadow:1.36, wingW:2.32, wingH:2.1, wingTint:'#ede7ff', wingAlpha:.32 },
  god:{ px:11, u:1.77, lift:1.08, shadow:1.4, wingW:2.34, wingH:2.14, wingTint:'#fff3bf', wingAlpha:.34 },
  plague:{ px:11, u:1.76, lift:1.08, shadow:1.44, wingW:2.36, wingH:2.1, wingTint:'#f2ffd0', wingAlpha:.28 },
  storm:{ px:12, u:1.88, lift:1.12, shadow:1.52, wingW:2.76, wingH:2.34, wingTint:'#dff4ff', wingAlpha:.36 }
};

function bossVoxPair(boxes,x,y,z,w,d,h,c,mat,a){
  boxes.push(B(x,y,z,w,d,h,c,mat,a),B(-x-w,y,z,w,d,h,c,mat,a));
  return boxes;
}
function bossVoxHalf(boxes,half){ boxes.push.apply(boxes,mirrorX(half)); return boxes; }
function bossVoxPt(x,y,phi,u,lx,ly,lz){
  const sp=Math.sin(phi), cp=Math.cos(phi);
  return { x:x-lx*sp*u+ly*cp*u, y:y+(lx*cp+ly*sp)*VOX.K*u-lz*VOX.Z*u };
}
function bossVoxSquareArc(g,x,y,r,a0,a1,color,width,alpha,squash){
  const sq=squash===undefined?.76:squash;
  const n=Math.max(4,Math.ceil(Math.abs(a1-a0)*5));
  for(let i=0;i<=n;i++){
    const a=a0+(a1-a0)*i/n;
    const dx=Math.cos(a), dy=Math.sin(a)*sq, m=Math.max(Math.abs(dx),Math.abs(dy))||1;
    const px=x+dx/m*r, py=y+dy/m*r;
    if(i===0) g.moveTo(px,py); else g.lineTo(px,py);
  }
  g.stroke({color,width,alpha,cap:'round'});
}
function bossVoxCubeRibbon(l,p0,p1,steps,size0,size1,color,alpha,mat='stone',blend,jitter=0){
  const n=Math.max(1,steps|0);
  for(let i=0;i<=n;i++){
    const f=i/n, wf=1-Math.abs(.5-f)*2;
    const px=p0.x+(p1.x-p0.x)*f+(jitter?Math.sin(FX.t*12+i*1.4)*jitter*wf:0);
    const py=p0.y+(p1.y-p0.y)*f+(jitter?Math.cos(FX.t*10+i*.9)*jitter*.6*wf:0);
    blk(l,px,py,Math.max(3,size0+(size1-size0)*f),color,alpha*(.72+.28*wf),mat,blend);
  }
}
function bossVoxOrbitCube(l,x,y,r,a,size,color,alpha,mat='stone',blend,sy=.78){
  const dx=Math.cos(a), dy=Math.sin(a)*sy, m=Math.max(Math.abs(dx),Math.abs(dy))||1;
  blk(l,x+dx/m*r,y+dy/m*r,size,color,alpha,mat,blend);
}
function bossVoxEnsure(id){
  if(bossVoxState.frameT!==FX.t){
    if(bossVoxState.older&&bossVoxState.current){
      for(const oldId of bossVoxState.older) if(!bossVoxState.current.has(oldId)) voxEvict('boss_'+oldId);
    }
    bossVoxState.older=bossVoxState.current;
    bossVoxState.current=new Set();
    bossVoxState.frameT=FX.t;
  }
  bossVoxState.current.add(id);
}
function bossVoxBodyBuild(k){
  switch(k.id){
    case 'crane': return bossVoxBuildCrane(k);
    case 'mother': return bossVoxBuildMother(k);
    case 'toxin': return bossVoxBuildToxin(k);
    case 'queen': return bossVoxBuildQueen(k);
    case 'mutant': return bossVoxBuildMutant(k);
    case 'god': return bossVoxBuildGod(k);
    case 'plague': return bossVoxBuildPlague(k);
    case 'storm': return bossVoxBuildStorm(k);
  }
  return [B(-5,-12,8,10,24,10,k.body,'bone')];
}
function bossVoxBodyEntry(k,yaw){
  const meta=bossVoxMeta[k.id]||bossVoxMeta.crane;
  return voxTex('boss_'+k.id+'#body',function(){ return bossVoxBodyBuild(k); },yaw,8,meta.px);
}
function bossVoxCocoonEntry(k,yaw){
  return voxTex('boss_'+k.id+'#cocoon',function(){ return bossVoxBuildCocoon(k); },yaw,8,8);
}

function bossVoxBuildCrane(k){
  const body=mixColor(k.body,0xffffff,.08), dark=mixColor(k.body,0x000000,.26), pale=0xe4d2b6, light=mixColor(k.body,0xffffff,.26);
  const b=[
    B(-4,-18,8,8,7,4,pale,'bone'),
    B(-7,-11,10,14,10,7,dark,'wood'),
    B(-6,-1,12,12,9,6,body,'wood'),
    B(-5,8,13,10,7,5,light,'wood'),
    B(-4,15,14,8,6,4,pale,'bone'),
    B(-2,21,14,4,7,3,pale,'bone'),
    B(-1,27,13,2,7,2,pale,'bone'),
    B(-6,-13,16,12,3,2,light,'wood'),
    B(-5,-4,17,10,3,2,pale,'bone'),
    B(-3,7,18,6,3,2,0x8d5f4d,'wood'),
    B(-2,9,20,4,3,2,0xf7e3c5,'bone'),
    B(-3,18,18,6,2,2,pale,'bone')
  ];
  bossVoxHalf(b,[
    B(5,-12,11,3,8,5,dark,'wood'),
    B(7,-4,12,2,7,4,light,'wood'),
    B(5,6,13,2,5,4,pale,'bone'),
    B(6,11,15,2,3,3,0xff6565,'slime'),
    B(8,11,16,1,2,2,0xffffff,'glass'),
    B(6,4,17,2,4,5,pale,'bone'),
    B(5,3,10,2,4,2,dark,'wood'),
    B(6,6,7,2,6,3,dark,'wood'),
    B(8,11,4,2,5,4,pale,'bone'),
    B(6,-2,9,2,4,2,dark,'wood'),
    B(7,1,5,2,6,4,dark,'wood'),
    B(9,5,2,2,5,4,pale,'bone'),
    B(6,-8,8,2,4,2,dark,'wood'),
    B(7,-12,4,2,6,4,dark,'wood'),
    B(9,-16,2,2,5,3,pale,'bone')
  ]);
  b.push(
    B(-8,-8,6,16,4,3,0x5b3825,'wood'),
    B(-6,4,20,12,3,2,pale,'bone'),
    B(-3,20,16,6,4,3,0x9d7058,'wood'),
    B(-10,-4,9,20,5,4,body,'wood'),
    B(-8,4,10,16,8,5,mixColor(body,0xffffff,.16),'wood'),
    B(-8,22,11,16,5,4,pale,'bone'),
    B(-3,32,10,6,4,2,pale,'bone')
  );
  bossVoxHalf(b,[
    B(9,-20,10,2,6,2,pale,'bone'),
    B(11,-15,11,1,6,2,pale,'bone'),
    B(10,18,14,2,4,2,pale,'bone'),
    B(12,-7,8,2,7,4,dark,'wood'),
    B(12,8,10,2,5,4,pale,'bone')
  ]);
  return b;
}
function bossVoxBuildMother(k){
  const body=mixColor(k.body,0xffffff,.1), dark=mixColor(k.body,0x000000,.24), light=mixColor(k.body,0xffffff,.3), egg=0xffd0e1, silk=0xf7d6e6;
  const b=[
    B(-7,-19,7,14,10,5,dark,'wool'),
    B(-11,-13,8,22,13,6,body,'wool'),
    B(-13,-3,10,26,16,8,body,'wool'),
    B(-11,10,12,22,12,6,light,'wool'),
    B(-6,20,13,12,7,5,body,'wool'),
    B(-4,26,13,8,5,4,silk,'wool'),
    B(-6,-6,17,12,5,2,silk,'wool'),
    B(-4,14,17,8,4,2,silk,'wool'),
    B(-2,-10,15,4,4,3,0xffffff,'wool')
  ];
  bossVoxHalf(b,[
    B(7,-13,10,3,11,5,dark,'wool'),
    B(10,-4,12,2,9,5,light,'wool'),
    B(7,5,12,3,6,4,silk,'wool'),
    B(6,10,12,3,4,4,0xff5f97,'slime'),
    B(8,10,13,1,2,2,0xffffff,'glass'),
    B(8,-20,2,3,5,3,egg,'slime'),
    B(7,-15,0,3,5,3,egg,'slime'),
    B(8,-10,0,3,5,3,egg,'slime'),
    B(6,-5,0,3,5,3,egg,'slime'),
    B(7,0,1,3,5,3,egg,'slime'),
    B(6,4,2,3,4,3,egg,'slime'),
    B(6,4,9,2,4,2,dark,'wool'),
    B(8,7,4,2,6,4,dark,'wool'),
    B(10,12,1,2,5,4,silk,'bone'),
    B(6,-3,8,2,4,2,dark,'wool'),
    B(8,-1,4,2,6,4,dark,'wool'),
    B(10,4,1,2,5,4,silk,'bone')
  ]);
  b.push(
    B(-9,6,5,18,10,4,egg,'slime'),
    B(-7,15,6,14,8,4,mixColor(egg,0xffffff,.18),'slime'),
    B(-3,29,10,6,4,3,egg,'slime'),
    B(-12,6,2,24,12,5,egg,'slime'),
    B(-10,18,4,20,8,4,mixColor(egg,0xffffff,.12),'slime'),
    B(-8,23,9,16,7,4,silk,'wool'),
    B(-3,34,9,6,4,2,egg,'slime')
  );
  bossVoxHalf(b,[
    B(11,-18,6,2,6,4,silk,'wool'),
    B(12,-8,3,2,5,4,egg,'slime'),
    B(11,16,4,2,5,4,egg,'slime'),
    B(13,6,3,2,6,4,egg,'slime'),
    B(13,18,4,2,5,4,silk,'wool')
  ]);
  return b;
}
function bossVoxBuildToxin(k){
  const body=mixColor(k.body,0xffffff,.08), dark=mixColor(k.body,0x000000,.22), light=mixColor(k.body,0xffffff,.24), acid=0xb6ff62, leaf=0x648f3b;
  const b=[
    B(-5,-18,7,10,9,5,leaf,'leaf'),
    B(-8,-11,9,16,11,6,dark,'leaf'),
    B(-9,-1,10,18,12,7,body,'slime'),
    B(-8,9,12,16,10,6,light,'slime'),
    B(-6,18,13,12,8,5,mixColor(body,0xffffff,.18),'leaf'),
    B(-3,25,11,6,8,2,acid,'slime'),
    B(-4,-7,15,8,4,4,acid,'slime'),
    B(-3,10,17,6,4,3,0xeaffc9,'slime'),
    B(-2,2,17,4,3,2,0xa4ff6c,'slime')
  ];
  bossVoxHalf(b,[
    B(6,-11,10,3,10,5,leaf,'leaf'),
    B(9,-2,12,3,7,5,light,'slime'),
    B(8,5,12,2,7,4,0x2d4722,'leaf'),
    B(7,-10,14,4,4,5,acid,'slime'),
    B(10,-2,14,4,4,5,acid,'slime'),
    B(8,7,14,4,4,4,acid,'slime'),
    B(7,14,13,2,3,3,0xff6262,'slime'),
    B(9,14,14,1,2,2,0xffffff,'glass'),
    B(11,-6,13,2,6,2,0x456528,'leaf'),
    B(12,5,14,2,5,2,0x456528,'leaf'),
    B(7,11,11,2,4,2,leaf,'leaf'),
    B(8,14,7,2,4,4,0x2e5f24,'leaf'),
    B(10,17,3,2,4,4,0x2b441a,'leaf'),
    B(6,4,9,2,4,2,dark,'leaf'),
    B(8,8,4,2,6,4,dark,'leaf'),
    B(10,13,1,2,5,4,leaf,'bone'),
    B(6,-4,8,2,4,2,dark,'leaf'),
    B(8,-1,4,2,6,4,dark,'leaf'),
    B(10,4,1,2,5,4,leaf,'bone')
  ]);
  b.push(
    B(-7,6,5,14,8,4,acid,'slime'),
    B(-6,18,6,12,5,4,0x3e5a21,'leaf'),
    B(-2,26,13,4,6,3,0xe7ff9a,'slime'),
    B(-11,-4,8,22,5,4,leaf,'leaf'),
    B(-9,14,7,18,7,4,mixColor(body,0xffffff,.16),'slime'),
    B(-4,30,11,8,5,3,acid,'slime')
  );
  bossVoxHalf(b,[
    B(11,-14,12,2,5,3,0x557730,'leaf'),
    B(11,10,10,2,6,3,0x557730,'leaf'),
    B(10,20,8,3,3,5,acid,'slime'),
    B(13,-5,10,2,6,4,0x456528,'leaf'),
    B(13,9,9,2,6,4,0x8fbf45,'slime')
  ]);
  return b;
}
function bossVoxBuildQueen(k){
  const body=mixColor(k.body,0xffffff,.08), dark=mixColor(k.body,0x000000,.2), glass=0xff7ea3, steel=0xf0c26a, ruby=0xff365e;
  const b=[
    B(-5,-18,8,10,8,5,dark,'metal'),
    B(-7,-11,9,14,10,6,body,'metal'),
    B(-8,-2,10,16,12,7,mixColor(body,0xffffff,.08),'glass'),
    B(-7,9,12,14,10,6,glass,'glass'),
    B(-5,18,14,10,8,5,mixColor(body,0xffffff,.18),'metal'),
    B(-4,25,12,8,6,4,steel,'metal'),
    B(-1,30,11,2,7,2,steel,'metal'),
    B(-4,-1,15,8,13,2,ruby,'glass'),
    B(-2,6,17,4,7,2,0xffffff,'glass'),
    B(-2,18,18,4,2,6,0xffd78a,'metal')
  ];
  bossVoxHalf(b,[
    B(6,-10,11,3,10,5,dark,'metal'),
    B(8,-1,12,2,8,5,glass,'glass'),
    B(7,8,13,2,5,4,steel,'metal'),
    B(6,13,13,2,3,3,ruby,'glass'),
    B(8,13,14,1,2,2,0xffffff,'glass'),
    B(8,13,15,2,7,4,steel,'metal'),
    B(9,3,18,2,2,5,steel,'metal'),
    B(8,4,17,1,4,4,steel,'metal'),
    B(6,6,9,2,4,2,dark,'metal'),
    B(7,9,5,2,6,4,dark,'metal'),
    B(9,13,2,2,5,4,steel,'bone'),
    B(6,-2,8,2,4,2,dark,'metal'),
    B(7,1,4,2,6,4,dark,'metal'),
    B(9,5,2,2,5,4,steel,'bone')
  ]);
  b.push(B(-4,19,18,3,2,5,0xffd78a,'metal'));
  b.push(B(1,19,18,3,2,5,0xffd78a,'metal'));
  b.push(
    B(-5,7,16,10,5,3,ruby,'glass'),
    B(-6,14,15,12,4,3,0xff88a8,'glass'),
    B(-3,32,10,6,3,3,0xffd78a,'metal'),
    B(-10,4,9,20,6,4,mixColor(glass,0xffffff,.15),'glass'),
    B(-8,18,11,16,5,5,steel,'metal'),
    B(-4,35,10,8,3,2,steel,'metal')
  );
  bossVoxHalf(b,[
    B(11,-14,13,2,5,3,steel,'metal'),
    B(12,-6,16,2,4,3,ruby,'glass'),
    B(12,9,16,2,4,3,ruby,'glass'),
    B(13,4,14,2,5,4,ruby,'glass'),
    B(13,18,12,2,4,4,steel,'metal')
  ]);
  return b;
}
function bossVoxBuildMutant(k){
  const body=mixColor(k.body,0xffffff,.08), dark=mixColor(k.body,0x000000,.22), slime=0x69f0ae, glass=0x6ad7ff, spark=0xfff176, wool=0xe1bee7, metal=0xd1c4e9;
  const b=[
    B(-6,-19,8,12,8,5,dark,'bone'),
    B(-8,-12,9,16,11,6,body,'stone'),
    B(-9,-2,10,18,12,7,glass,'glass'),
    B(-6,9,12,12,8,6,wool,'wool'),
    B(-5,17,13,10,8,5,metal,'metal'),
    B(-3,24,11,6,8,2,spark,'spark'),
    B(-4,-8,15,8,3,4,slime,'slime'),
    B(-3,3,17,6,3,3,0xffffff,'glass'),
    B(-4,11,16,8,3,2,0xf7c1ff,'wool')
  ];
  bossVoxHalf(b,[
    B(6,-10,10,3,9,5,glass,'glass'),
    B(8,-1,11,3,7,5,slime,'slime'),
    B(7,8,12,2,5,4,wool,'wool'),
    B(7,13,13,2,3,3,0xff5d94,'slime'),
    B(9,13,14,1,2,2,0xffffff,'glass'),
    B(6,5,9,2,4,2,dark,'stone'),
    B(7,8,4,2,6,4,dark,'metal'),
    B(9,13,2,2,5,4,metal,'bone'),
    B(6,-3,8,2,4,2,dark,'stone'),
    B(7,0,4,2,6,4,dark,'wool'),
    B(9,4,2,2,5,4,slime,'bone')
  ]);
  b.push(B(8,-12,10,4,7,7,slime,'slime'));
  b.push(B(-12,-1,9,5,5,8,spark,'metal'));
  b.push(B(-12,7,6,4,6,5,0xff8ac5,'wool'));
  b.push(B(8,12,15,3,3,3,0x69f0ae,'slime'));
  b.push(B(-11,-9,13,4,3,3,0x5edbff,'glass'));
  b.push(B(-4,17,16,8,4,3,0xfff176,'spark'));
  b.push(B(-11,6,7,8,7,4,0xff8ac5,'wool'));
  b.push(B(3,18,12,7,5,4,0x69f0ae,'slime'));
  b.push(B(-5,30,9,10,4,2,0xfff176,'spark'));
  bossVoxHalf(b,[
    B(11,-14,9,2,6,4,0xfff176,'spark'),
    B(12,4,12,2,4,5,0x5edbff,'glass'),
    B(11,14,8,2,4,5,0xff8ac5,'wool'),
    B(13,-2,10,2,5,4,0x69f0ae,'slime'),
    B(13,10,13,2,4,4,0xfff176,'spark')
  ]);
  return b;
}
function bossVoxBuildGod(k){
  const gold=0xe7c35c, dark=0x8f6b1f, light=0xffe7a0, blue=0x8ed4ff;
  const b=[
    B(-5,-18,8,10,8,5,dark,'metal'),
    B(-7,-11,9,14,11,6,gold,'metal'),
    B(-8,0,10,16,12,7,mixColor(gold,0xffffff,.08),'metal'),
    B(-6,10,12,12,9,6,light,'metal'),
    B(-5,18,14,10,8,5,gold,'metal'),
    B(-3,25,12,6,7,3,blue,'glass'),
    B(-3,17,18,6,3,2,0xffffff,'glass'),
    B(-1,30,11,2,8,2,light,'spark'),
    B(-2,-2,16,4,16,2,0xffe082,'metal'),
    B(-3,8,18,6,4,2,0xffffff,'glass'),
    B(-2,18,20,4,2,6,blue,'glass')
  ];
  bossVoxHalf(b,[
    B(6,-10,10,3,10,5,dark,'metal'),
    B(8,-1,11,2,8,5,gold,'metal'),
    B(7,8,12,2,5,4,light,'metal'),
    B(7,13,13,2,3,3,0xffffff,'spark'),
    B(9,13,14,1,2,2,0xffffff,'glass'),
    B(9,5,16,3,3,4,light,'metal'),
    B(6,4,9,2,4,2,dark,'metal'),
    B(7,7,4,2,6,4,dark,'metal'),
    B(9,12,2,2,5,4,light,'bone'),
    B(6,-3,8,2,4,2,dark,'metal'),
    B(7,0,4,2,6,4,dark,'metal'),
    B(9,4,2,2,5,4,light,'bone')
  ]);
  b.push(B(-5,19,18,3,2,6,gold,'metal'));
  b.push(B(2,19,18,3,2,6,gold,'metal'));
  b.push(
    B(-6,8,18,12,3,3,0xffffff,'glass'),
    B(-4,31,10,8,3,3,light,'spark'),
    B(-4,-6,18,8,4,3,blue,'glass'),
    B(-10,5,10,20,6,4,mixColor(gold,0xffffff,.12),'metal'),
    B(-8,20,11,16,5,5,light,'metal'),
    B(-3,35,10,6,3,2,0xffffff,'spark')
  );
  bossVoxHalf(b,[
    B(11,-15,12,2,6,3,light,'metal'),
    B(12,-8,18,2,3,4,blue,'glass'),
    B(12,10,16,2,3,4,0xffffff,'spark'),
    B(13,5,15,2,5,4,blue,'glass'),
    B(13,18,12,2,4,4,light,'metal')
  ]);
  return b;
}
function bossVoxBuildPlague(k){
  const body=0x627e31, dark=0x35491b, light=0xa5ca54, pus=0xdcff69, rot=0x495b20;
  const b=[
    B(-6,-20,7,12,10,5,dark,'leaf'),
    B(-10,-11,9,20,13,7,rot,'leaf'),
    B(-11,-1,10,22,15,8,body,'leaf'),
    B(-9,10,11,18,11,6,light,'leaf'),
    B(-6,18,13,12,8,5,rot,'leaf'),
    B(-3,25,11,6,8,2,pus,'slime'),
    B(-4,16,17,8,4,3,0xffffff,'slime'),
    B(-3,-3,16,6,10,2,0x8bc34a,'leaf'),
    B(-5,-7,14,10,4,3,pus,'slime')
  ];
  bossVoxHalf(b,[
    B(6,-10,10,3,11,6,rot,'leaf'),
    B(9,-1,11,2,9,5,light,'leaf'),
    B(8,7,12,2,7,4,0x2e4319,'leaf'),
    B(7,-9,14,4,3,4,pus,'slime'),
    B(10,-1,14,4,3,4,pus,'slime'),
    B(8,8,15,4,3,4,pus,'slime'),
    B(8,14,13,2,3,3,0xffffff,'slime'),
    B(10,14,14,1,2,2,0xffffff,'glass'),
    B(9,-2,16,2,2,6,pus,'slime'),
    B(12,1,14,2,4,6,pus,'slime'),
    B(10,11,13,2,2,6,pus,'slime'),
    B(12,-6,13,2,6,2,0x89b53f,'leaf'),
    B(12,6,13,2,6,2,0x89b53f,'leaf'),
    B(6,4,9,2,4,2,dark,'leaf'),
    B(7,8,4,2,6,4,dark,'leaf'),
    B(9,13,2,2,5,4,light,'bone'),
    B(6,-4,8,2,4,2,dark,'leaf'),
    B(7,-1,4,2,6,4,dark,'leaf'),
    B(9,4,2,2,5,4,light,'bone')
  ]);
  b.push(
    B(-8,7,5,16,9,4,pus,'slime'),
    B(-7,18,5,14,6,4,0x3f521c,'leaf'),
    B(-4,26,13,8,4,4,0xffffff,'slime'),
    B(-12,5,3,24,10,5,pus,'slime'),
    B(-10,18,4,20,7,5,0x516322,'leaf'),
    B(-4,31,12,8,4,3,pus,'slime')
  );
  bossVoxHalf(b,[
    B(12,-13,11,2,5,5,pus,'slime'),
    B(12,0,9,2,5,6,pus,'slime'),
    B(12,13,10,2,5,5,pus,'slime'),
    B(13,-1,13,2,5,5,pus,'slime'),
    B(13,17,10,2,4,5,0x89b53f,'leaf')
  ]);
  return b;
}
function bossVoxBuildStorm(k){
  const body=0x4b62dd, dark=0x23306f, light=0xc0ebff, spark=0xe8f7ff, steel=0x98a8ff;
  const b=[
    B(-5,-18,8,10,8,5,dark,'metal'),
    B(-7,-11,9,14,10,6,body,'metal'),
    B(-8,-1,10,16,11,7,mixColor(body,0xffffff,.14),'glass'),
    B(-7,9,12,14,10,6,light,'glass'),
    B(-5,19,13,10,8,5,steel,'metal'),
    B(-3,26,11,6,9,2,spark,'spark'),
    B(-3,18,18,6,3,2,0xffffff,'glass'),
    B(-1,30,11,2,8,2,light,'spark'),
    B(-4,-3,15,8,13,2,steel,'metal'),
    B(-2,5,17,4,4,3,0xffffff,'glass')
  ];
  bossVoxHalf(b,[
    B(6,-10,10,3,9,5,dark,'metal'),
    B(8,-1,12,2,7,5,light,'glass'),
    B(7,8,12,2,5,4,steel,'metal'),
    B(7,13,13,2,3,3,0xffffff,'spark'),
    B(9,13,14,1,2,2,0xffffff,'glass'),
    B(11,-16,17,2,3,11,spark,'spark'),
    B(12,-17,26,1,2,3,0xffffff,'spark'),
    B(10,2,15,3,3,5,steel,'metal'),
    B(12,2,13,2,4,3,body,'glass'),
    B(6,5,9,2,4,2,dark,'metal'),
    B(7,8,4,2,6,4,dark,'metal'),
    B(9,13,2,2,5,4,light,'bone'),
    B(6,-3,8,2,4,2,dark,'metal'),
    B(7,0,4,2,6,4,dark,'metal'),
    B(9,4,2,2,5,4,light,'bone')
  ]);
  b.push(
    B(-5,6,18,10,4,3,0xe8f7ff,'glass'),
    B(-5,31,10,10,3,3,light,'spark'),
    B(-4,20,15,8,3,4,steel,'metal'),
    B(-10,5,10,20,5,4,0x6f86ff,'glass'),
    B(-9,18,18,18,4,4,light,'glass'),
    B(-4,35,10,8,3,2,spark,'spark')
  );
  bossVoxHalf(b,[
    B(13,-19,16,2,4,12,spark,'spark'),
    B(14,-14,24,1,3,5,0xffffff,'spark'),
    B(13,9,14,3,3,5,light,'glass'),
    B(15,-2,15,2,5,5,light,'glass'),
    B(14,16,13,2,4,5,steel,'metal')
  ]);
  return b;
}
function bossVoxBuildCocoon(k){
  const shell=mixColor(k.body,0xffffff,.08), dark=mixColor(k.body,0x000000,.25), line=mixColor(k.glow,0xffffff,.3);
  const bandMat=k.id==='mother'?'wool':k.id==='storm'?'glass':k.id==='god'?'metal':'slime';
  const b=[
    B(-7,-9,0,14,8,2,dark,'stone'),
    B(-8,-9,2,16,9,3,shell,'stone'),
    B(-9,-8,5,18,8,4,shell,'stone'),
    B(-9,-7,9,18,7,4,mixColor(shell,0xffffff,.08),'stone'),
    B(-8,-6,13,16,6,4,mixColor(shell,0xffffff,.14),'stone'),
    B(-7,-5,17,14,5,4,mixColor(shell,0xffffff,.2),'stone'),
    B(-5,-4,21,10,4,3,line,'stone'),
    B(-4,-8,6,8,2,2,line,bandMat),
    B(-5,-2,10,10,2,2,line,bandMat),
    B(-4,0,14,8,4,2,line,bandMat),
    B(-3,-4,18,6,2,2,0xffffff,bandMat),
    B(-2,-5,24,4,4,2,line,bandMat)
  ];
  bossVoxHalf(b,[
    B(7,-7,4,2,6,2,line,bandMat),
    B(6,-1,8,2,5,2,line,bandMat),
    B(7,0,12,2,6,2,line,bandMat)
  ]);
  return b;
}

function bossVoxExtras(l,g,e,x,y,phi,u,front,phaseCol,alpha,hurt){
  const k=e.king, ai=e.ai, t=FX.t, rage=clamp((ai.phase-1)/2+hurt*.95+ai.rebirths*.18,0,1.7), pulse=.5+.5*Math.sin(t*(3.5+rage*1.5)+e.seed*2.1);
  const haloA=alpha*(front?.88:.72), core=bossVoxPt(x,y,phi,u,0,0,16);
  switch(k.id){
    case 'crane':
      if(!front){
        penMat(g,'wood');
        for(let i=0;i<6;i++){
          const side=i<3?-1:1, row=i%3, root=bossVoxPt(x,y,phi,u,side*(7+row),-3+row*5,11-row), knee=bossVoxPt(x,y,phi,u,side*(12+row*1.6),2+row*6,6-row*2), foot=bossVoxPt(x,y,phi,u,side*(15+row*1.8),8+row*8,.8);
          line(g,root.x,root.y,knee.x,knee.y,'#5b3825',3.2,alpha*.92);
          line(g,knee.x,knee.y,foot.x,foot.y,'#8a6a53',2.6,alpha*.9);
          bossVoxCubeRibbon(l,knee,foot,2,6,4,row%2?'#7c5a39':'#9b7a5a',alpha*.56,'wood');
          circle(g,knee.x,knee.y,3.6,'#f2d7b9',alpha*.68);
          const stomp=Math.max(0,Math.sin(t*(4.6+rage*2.3)+row*1.2+(side>0?0:.9)));
          if(stomp>.36){
            for(let n=0;n<2+ai.phase;n++){
              const dx=(n-(1+ai.phase)/2)*6, dy=(n%2?1:-1)*(1.5+rage*2);
              blk(l,foot.x+dx,foot.y+dy,Math.max(4,e.r*.08-stomp*1.4),n%2?'#6f5d49':'#b89a77',alpha*.48*stomp,'stone');
            }
          }
        }
        for(let i=0;i<5;i++){
          const p=bossVoxPt(x,y,phi,u,(i-2)*4.2,-8+i*2.4,18+i%2);
          blk(l,p.x,p.y,Math.max(4,e.r*.09),'#d8c3a1',alpha*.72,'bone');
        }
        for(let i=0;i<4;i++){
          const p=bossVoxPt(x,y,phi,u,(i-1.5)*4.8,6+i*4,12+Math.sin(t*3+i)*1.5);
          blk(l,p.x,p.y,Math.max(4,e.r*.08*(1+hurt*.35)),'#7b5b3f',alpha*.54,'wood');
        }
      }else{
        penMat(g,'bone');
        const jawL=bossVoxPt(x,y,phi,u,-4,24,10), jawR=bossVoxPt(x,y,phi,u,4,24,10), beak=bossVoxPt(x,y,phi,u,0,31,10);
        g.poly([jawL.x,jawL.y,beak.x,beak.y,jawR.x,jawR.y]).stroke({color:'#f8e7c8',width:2.4,alpha:haloA});
        bossVoxCubeRibbon(l,jawL,beak,3,5,3,'#f6dfbe',alpha*.66,'bone');
        bossVoxCubeRibbon(l,jawR,beak,3,5,3,'#f6dfbe',alpha*.66,'bone');
        for(let i=0;i<5;i++){
          const p=bossVoxPt(x,y,phi,u,(i-2)*2.5,9+i*2.4,16-i*.8);
          blk(l,p.x,p.y,Math.max(3,e.r*.07),'#ffb74d',alpha*(.18+.24*rage),'fire','add');
        }
        if(hurt>.2) for(let i=0;i<4;i++){
          const p0=bossVoxPt(x,y,phi,u,-6+i*4,8+i*3,17-i), p1=bossVoxPt(x,y,phi,u,-4+i*3,18+i*2,12-i*.6);
          bossVoxCubeRibbon(l,p0,p1,2,4.5,3,hurt>.62?'#ff8a50':'#d8c3a1',alpha*(.22+.16*hurt),hurt>.62?'fire':'bone',hurt>.62?'add':undefined,.55);
        }
      }
      break;
    case 'mother':
      penMat(g,'slime');
      for(let i=0;i<9;i++){
        const off=i-4, swell=.82+.38*Math.sin(t*(2.8+rage)+off*.9), drop=2+Math.max(0,4-Math.abs(off))*2.1+.9*Math.sin(t*2.4+off), p=bossVoxPt(x,y,phi,u,off*2.6,-16+Math.abs(off)*1.2,drop);
        circle(g,p.x,p.y,e.r*(.16+.01*swell-.013*Math.abs(off)),'#ffb9d3',alpha*.74);
        blk(l,p.x,p.y-1,Math.max(4,e.r*(.09+.015*swell)),'#ffe5f1',alpha*.56,'glass','add');
        const drip=(t*(.48+.08*Math.abs(off)+rage*.18)+off*.41+e.seed)%1;
        const d0=bossVoxPt(x,y,phi,u,off*2.3,-12+Math.abs(off),4.5+swell);
        const d1=bossVoxPt(x,y,phi,u,off*2.1,-11+Math.abs(off),-2.5-drip*(5+rage*4));
        bossVoxCubeRibbon(l,d0,d1,2,4.5,3,'#ff9ec4',alpha*(.34+.18*(1-drip)),'slime');
        if(drip>.82){
          blk(l,d1.x+Math.sin(t*18+off)*3,d1.y+Math.cos(t*15+off)*1.4,Math.max(3,e.r*.08),'#ffe0ec',alpha*.52,'slime');
        }
      }
      for(let i=0;i<6+ai.phase;i++){
        const a=t*(.85+rage*.35)+i*TAU/(6+ai.phase), p=bossVoxPt(x,y,phi,u,Math.cos(a)*9,Math.sin(a)*6-7,12+Math.sin(t*3+i)*2);
        blk(l,p.x,p.y,Math.max(4,e.r*.07),i%2?'#ff9ec4':'#ffe5f1',alpha*.55,'slime',i%2?'add':undefined);
      }
      for(let i=0;i<5;i++){
        const base=bossVoxPt(x,y,phi,u,(i-2)*3,-5+i*1.2,4.5), tip=bossVoxPt(x,y,phi,u,(i-2)*2.6,-4+i*1.2,-3.8-(t*.7+i*.13)%1*(5+rage*4));
        bossVoxCubeRibbon(l,base,tip,2,4.2,3,'#ff9ec4',alpha*.38,'slime');
      }
      if(front){
        penMat(g,'wool');
        const crown=bossVoxPt(x,y,phi,u,0,21,23);
        circle(g,crown.x,crown.y,e.r*.16,'#fff5fb',alpha*.75);
        for(const side of [-1,1]){
          const root=bossVoxPt(x,y,phi,u,side*3,17,20), tip=bossVoxPt(x,y,phi,u,side*9,27,24+Math.sin(t*3+side)*2);
          line(g,root.x,root.y,tip.x,tip.y,'#fff5fb',2.2,alpha*.82);
          blk(l,tip.x,tip.y,Math.max(3,e.r*.07),'#ffcae0',alpha*.68,'glass');
        }
        for(let i=0;i<7;i++){
          const sp=bossVoxPt(x,y,phi,u,Math.sin(t*1.6+i)*8,-6+i*2.1,11+Math.cos(t*2+i)*2.5);
          blk(l,sp.x,sp.y,Math.max(3,e.r*.06),i%2?'#fff5fb':'#ff9ec4',alpha*.32,'glass','add');
        }
      }
      break;
    case 'toxin':
      for(let i=0;i<6+ai.phase;i++){
        const a=t*.55+i*TAU/(6+ai.phase), p=bossVoxPt(x,y,phi,u,Math.cos(a)*8.5,Math.sin(a)*6.6+2,12+Math.sin(t*3+i)*2.3);
        /* 毒液泡：立方体毒滴围绕身体旋转，叠加光晕 */
        blk(l,p.x,p.y,Math.max(4,e.r*.12*(1+rage*.2)),'#c7ff72',alpha*.9,'slime','add');
        glow(l,p.x,p.y,e.r*.52,'#9cff57',alpha*.26);
      }
      if(!front){
        penMat(g,'leaf');
        const p1=bossVoxPt(x,y,phi,u,-12,-7,13), p2=bossVoxPt(x,y,phi,u,0,-16,12), p3=bossVoxPt(x,y,phi,u,12,-7,13);
        g.poly([p1.x,p1.y,p2.x,p2.y,p3.x,p3.y]).fill({color:'#6f8b32',alpha:alpha*.48});
        for(let i=0;i<5;i++){
          const leaf=bossVoxPt(x,y,phi,u,(i-2)*4.5,-9+i*2,19+Math.sin(t*1.8+i)*2);
          blk(l,leaf.x,leaf.y,Math.max(4,e.r*.08),'#6f8b32',alpha*.72,'leaf');
        }
      }
      for(let i=0;i<4;i++){
        const sac=bossVoxPt(x,y,phi,u,-8+i*5,7+i*2,11+i%2), puff=bossVoxPt(x,y,phi,u,-8+i*5,11+i*2,8-i);
        blk(l,sac.x,sac.y,Math.max(4,e.r*(.09+.02*Math.sin(t*3+i))),i%2?'#b6ff62':'#dfff8b',alpha*.8,'slime',i%2?'add':undefined);
        if((Math.sin(t*(2.6+rage)+i*1.9)+1)*.5>.82){
          bossVoxCubeRibbon(l,sac,puff,2,4.5,3,'#b6ff62',alpha*.44,'slime');
          blk(l,puff.x,puff.y,Math.max(3,e.r*.06),'#eeffb1',alpha*.38,'slime','add');
        }
      }
      for(let i=0;i<4;i++){
        const base=bossVoxPt(x,y,phi,u,(i-1.5)*6,-10+i*2.2,17+Math.sin(t*2.2+i)*1.4), tip=bossVoxPt(x,y,phi,u,(i-1.5)*7,-16+i*2.4,17);
        bossVoxCubeRibbon(l,base,tip,2,4.4,3.1,i%2?'#648f3b':'#a4ff6c',alpha*.42,'leaf',undefined,.45);
      }
      break;
    case 'queen':
      if(front){
        penMat(g,'metal');
        for(let i=0;i<7;i++){
          const lx=(i-3)*2.8, tip=bossVoxPt(x,y,phi,u,lx,22+(i%2?1.2:0),27+(i%2?3:6)), base=bossVoxPt(x,y,phi,u,lx*.7,17,20);
          line(g,base.x,base.y,tip.x,tip.y,'#ffd777',2.4,alpha*.92);
        }
        const gem=bossVoxPt(x,y,phi,u,0,20,21);
        glow(l,gem.x,gem.y,e.r*.78,'#ff1f5d',alpha*.28);
        circle(g,gem.x,gem.y,e.r*.12,'#ff4b74',alpha*.95);
        for(let i=0;i<5;i++){
          const coreGem=bossVoxPt(x,y,phi,u,(i-2)*2.4,8+i*1.8,17+Math.sin(t*4+i)*1.2);
          blk(l,coreGem.x,coreGem.y,Math.max(4,e.r*.09*(.85+.3*pulse)),'#ff365e',alpha*(.52+.2*pulse),'glass','add');
        }
        /* 口器持续流血：血珠沿口器尖端循环滑落，落点溅出一滴；伤势越重血流越快越大（纯画面动画） */
        const bleed=1+(hurt||0)*1.2, drop=(t*1.35*bleed+e.seed*17)%1;
        const tip=bossVoxPt(x,y,phi,u,0,13,18), dpos=bossVoxPt(x,y,phi,u,0,13+drop*2.4,18-drop*3.6), floor=bossVoxPt(x,y,phi,u,0,17.6,2);
        blk(l,dpos.x,dpos.y,Math.max(4,e.r*.14*(1+drop*.4)),'#8e1010',alpha*.94,'slime');
        blk(l,dpos.x-1,dpos.y-1,Math.max(3,e.r*.08),'#e53935',alpha*.7,'slime','add');
        bossVoxCubeRibbon(l,tip,dpos,2,4.5,3.2,'#b51d1d',alpha*(.56+.18*hurt),'slime');
        if(drop>.86){
          const sp=bossVoxPt(x,y,phi,u,0,15.6,14.2), splash=bossVoxPt(x,y,phi,u,0,18.4,0);
          blk(l,sp.x+Math.sin(t*23+e.seed)*3,sp.y+Math.cos(t*19+e.seed)*1.5,Math.max(3,e.r*.09),'#e53935',alpha*.55,'slime');
          blk(l,splash.x+Math.sin(t*22)*6,splash.y+Math.cos(t*17)*2,Math.max(3,e.r*.07),'#7f0f12',alpha*.6,'slime');
        }
        for(let i=0;i<6+ai.phase;i++){
          const a=t*(.7+rage*.3)+i*TAU/(6+ai.phase), mist=bossVoxPt(x,y,phi,u,Math.cos(a)*11,Math.sin(a)*5+3,10+Math.sin(t*2+i)*2);
          blk(l,mist.x,mist.y,Math.max(4,e.r*.075),i%2?'#7f0f12':'#d32f2f',alpha*.44,'slime',i%2?undefined:'add');
        }
        for(let i=0;i<4;i++){
          const ruby=bossVoxPt(x,y,phi,u,(i-1.5)*3.8,18+i*1.6,16+Math.sin(t*5+i)*1.3);
          blk(l,ruby.x,ruby.y,Math.max(4,e.r*.08*(.9+.25*pulse)),'#ff7b9e',alpha*(.44+.16*pulse),'glass','add');
        }
        blk(l,floor.x,floor.y,Math.max(4,e.r*.08*(.85+.2*Math.sin(t*8))),'#4a0709',alpha*.4,'slime');
      }
      break;
    case 'mutant':
      if(front){
        const formCol=ai.formColor||phaseCol||'#e040fb', orbCols=[formCol,'#40c4ff','#69f0ae','#ffea00'];
        for(let i=0;i<4;i++){
          const a=t*.9+i*TAU/4, p=bossVoxPt(x,y,phi,u,Math.cos(a)*7,Math.sin(a)*7+2,16+Math.sin(t*2+i)*3);
          /* 变异能量球：以立方体方块为主体，叠加光晕 */
          blk(l,p.x,p.y,Math.max(5,e.r*.17),orbCols[i],alpha*.95,i%2?'glass':'slime',i%2?undefined:'add');
          glow(l,p.x,p.y,e.r*.45,orbCols[i],alpha*.2);
        }
        const mats=['slime','glass','wool','metal'];
        for(let i=0;i<6;i++){
          const p=bossVoxPt(x,y,phi,u,-10+i*4.2,5+i*1.6,11+Math.sin(t*(4+i*.2)+i)*2.5);
          blk(l,p.x+Math.sin(t*(12+i))*1.4,p.y+Math.cos(t*(10+i))*1.2,Math.max(4,e.r*.08*(1+.25*Math.sin(t*5+i))),orbCols[i%orbCols.length],alpha*.72,mats[i%mats.length],i%2?'add':undefined);
        }
        for(let i=0;i<5;i++){
          const joint=bossVoxPt(x,y,phi,u,-12+i*6,12+i,14-i*.6), tip=bossVoxPt(x,y,phi,u,-14+i*7,19+i*1.4,8+Math.sin(t*(7+i))*2.5);
          bossVoxCubeRibbon(l,joint,tip,2,4.8,3.2,orbCols[(i+ai.phase)%orbCols.length],alpha*.44,mats[i%mats.length],i%2?'add':undefined,1.1+rage*.4);
        }
      }else{
        penMat(g,'spark');
        const scar=bossVoxPt(x,y,phi,u,0,-2,20);
        line(g,scar.x-e.r*.18,scar.y-e.r*.18,scar.x+e.r*.22,scar.y+e.r*.16,'#fff176',2.2,alpha*.75);
        const buds=['#e040fb','#40c4ff','#69f0ae','#ffea00','#ff5252'];
        for(let i=0;i<5;i++){
          const p=bossVoxPt(x,y,phi,u,-13+i*6,-6+i*3,13+i%3);
          blk(l,p.x+Math.sin(t*(8+i*1.7))*2,p.y+Math.cos(t*(9+i*1.3))*1.6,Math.max(4,e.r*.075*(1+rage*.2)),buds[i],alpha*.7,i%2?'glass':'slime',i%3?'add':undefined);
        }
        for(let i=0;i<4;i++){
          const shard=bossVoxPt(x,y,phi,u,-10+i*7,-10+i*3,18+Math.sin(t*(5+i))*1.2), flare=bossVoxPt(x,y,phi,u,-13+i*8,-15+i*2.5,21);
          bossVoxCubeRibbon(l,shard,flare,2,4.4,3,buds[(i+1)%buds.length],alpha*.38,i%2?'glass':'metal','add',.8);
        }
      }
      break;
    case 'god':
      if(!front){
        penMat(g,'spark','add');
        for(let i=0;i<12;i++){
          const a=t*.3+i*TAU/12, p0=bossVoxPt(x,y,phi,u,Math.cos(a)*8,Math.sin(a)*7-1,19), p1=bossVoxPt(x,y,phi,u,Math.cos(a)*18,Math.sin(a)*14-4,21+Math.sin(t*2+i)*2);
          line(g,p0.x,p0.y,p1.x,p1.y,'#bbdefb',2.4,alpha*.42);
          bossVoxCubeRibbon(l,p0,p1,2,4.6,3,i%2?'#bbdefb':'#ffe082',alpha*.48,'spark','add',1.2);
        }
      }else{
        penMat(g,'glass');
        const halo=bossVoxPt(x,y,phi,u,0,10,31+Math.sin(t*2)*1.2);
        circle(g,halo.x,halo.y,e.r*.55,'#ffe082',alpha*.18,3.4);
        circle(g,halo.x,halo.y,e.r*.5,'#ffffff',alpha*.22,1.5);
        glow(l,halo.x,halo.y,e.r*1.15,'#ffe082',alpha*.22);
        for(let i=0;i<10;i++){
          const a=t*(1.15+rage*.3)+i*TAU/10;
          bossVoxOrbitCube(l,halo.x,halo.y,e.r*(.46+.05*Math.sin(t*4+i)),a,Math.max(4,e.r*.07),i%2?'#ffe082':'#ffffff',alpha*.64,i%3?'glass':'spark','add',.86);
        }
        const spine0=bossVoxPt(x,y,phi,u,0,3,24), spine1=bossVoxPt(x,y,phi,u,0,18,14);
        bossVoxCubeRibbon(l,spine0,spine1,4,5,3,'#ffe082',alpha*.52,'metal','add',.7);
        for(let i=0;i<4;i++){
          const bolt0=bossVoxPt(x,y,phi,u,-8+i*5,7+i*2,16-i*.5), bolt1=bossVoxPt(x,y,phi,u,-7+i*4,18+i*2.2,11-i);
          bossVoxCubeRibbon(l,bolt0,bolt1,2,4.5,3.2,i%2?'#bbdefb':'#ffe082',alpha*.48,'spark','add',1.2);
        }
      }
      break;
    case 'plague':
      penMat(g,front?'slime':'leaf');
      for(let i=0;i<14;i++){
        const a=t*.35+i*TAU/14, p0=bossVoxPt(x,y,phi,u,Math.cos(a)*8,Math.sin(a)*7,14), p1=bossVoxPt(x,y,phi,u,Math.cos(a)*13,Math.sin(a)*11,13);
        line(g,p0.x,p0.y,p1.x,p1.y,front?'#d7ff54':'#88b83e',2.5,alpha*.78);
        if(!front) circle(g,p1.x,p1.y,e.r*.06,'#d7ff54',alpha*.88);
      }
      for(let i=0;i<5;i++){
        const boil=bossVoxPt(x,y,phi,u,-8+i*4.2,8+i*.8,12+Math.sin(t*(3.2+rage)+i)*1.8), ooze=bossVoxPt(x,y,phi,u,-8+i*4.2,12+i*.8,4-(t*.9+i*.18)%1*(6+rage*4));
        blk(l,boil.x,boil.y,Math.max(4,e.r*(.085+.018*Math.sin(t*4+i))),'#dcff69',alpha*.82,'slime','add');
        bossVoxCubeRibbon(l,boil,ooze,2,4.5,3,'#a9d737',alpha*.42,'slime');
      }
      for(let i=0;i<6+ai.phase;i++){
        const a=t*(.42+rage*.16)+i*TAU/(6+ai.phase), sp=bossVoxPt(x,y,phi,u,Math.cos(a)*11,Math.sin(a)*8-3,11+Math.sin(t*2+i)*2);
        blk(l,sp.x,sp.y,Math.max(4,e.r*.07),i%2?'#c6ff4a':'#6e8d28',alpha*.46,i%2?'slime':'leaf',i%2?'add':undefined);
      }
      for(let i=0;i<4;i++){
        const boil=bossVoxPt(x,y,phi,u,-9+i*6,13+i,10), spout=bossVoxPt(x,y,phi,u,-9+i*6,20+i*1.2,2-(t*.75+i*.2)%1*(7+rage*4));
        if(((Math.sin(t*(3.2+rage)+i*1.3)+1)*.5)>.74) bossVoxCubeRibbon(l,boil,spout,3,4.6,3,'#dcff69',alpha*.52,'slime',undefined,.5);
      }
      break;
    case 'storm':
      if(!front){
        const span=14+Math.sin(t*7)*1.6, rise=18+Math.sin(t*4)*1.1;
        for(const side of [-1,1]){
          const root=bossVoxPt(x,y,phi,u,side*7,-2,15), tip=bossVoxPt(x,y,phi,u,side*(18+span),-3,18+rise*.14), low=bossVoxPt(x,y,phi,u,side*(15+span*.7),8,12), back=bossVoxPt(x,y,phi,u,side*(9+span*.25),3,13);
          penMat(g,'glass');
          g.poly([root.x,root.y,tip.x,tip.y,low.x,low.y,back.x,back.y]).fill({color:'#6fd3ff',alpha:alpha*.22});
          g.poly([root.x,root.y,tip.x,tip.y,low.x,low.y,back.x,back.y]).stroke({color:'#dbf5ff',width:2,alpha:alpha*.58});
          penMat(g,'spark','add');
          line(g,root.x,root.y,tip.x,tip.y,'#e1f5fe',2.5,alpha*.75);
          line(g,root.x,root.y,low.x,low.y,'#b3e5fc',2.2,alpha*.66);
          line(g,back.x,back.y,tip.x,tip.y,'#9ad8ff',1.8,alpha*.52);
          bossVoxCubeRibbon(l,root,tip,3,5.5,3.4,'#e1f5fe',alpha*.58,'spark','add',1.3);
          bossVoxCubeRibbon(l,root,low,2,4.5,3,'#9ad8ff',alpha*.52,'glass','add',1);
          for(let i=0;i<3;i++){
            const cloud=bossVoxPt(x,y,phi,u,side*(11+span*.3+i*2.4),-4+i*2,11+i);
            blk(l,cloud.x,cloud.y,Math.max(4,e.r*.07*(1+.15*Math.sin(t*6+i))),i%2?'#607dff':'#dff4ff',alpha*.3,'wool');
          }
          for(let i=0;i<3;i++){
            const arc0=bossVoxPt(x,y,phi,u,side*(10+span*.25),-1+i*2,17-i), arc1=bossVoxPt(x,y,phi,u,side*(17+span*.55),2+i*2,14-i*.5);
            bossVoxCubeRibbon(l,arc0,arc1,2,4.6,3.1,i%2?'#e1f5fe':'#7fb4ff',alpha*.42,'spark','add',1.4);
          }
        }
      }else{
        penMat(g,'spark','add');
        const hornL=bossVoxPt(x,y,phi,u,-9,18,28), hornR=bossVoxPt(x,y,phi,u,9,18,28), brow=bossVoxPt(x,y,phi,u,0,18,20);
        line(g,brow.x,brow.y,hornL.x,hornL.y,'#e8fbff',2.4,alpha*.72);
        line(g,brow.x,brow.y,hornR.x,hornR.y,'#e8fbff',2.4,alpha*.72);
        bossVoxCubeRibbon(l,hornL,brow,2,4.5,3,'#e8fbff',alpha*.54,'spark','add',.8);
        bossVoxCubeRibbon(l,hornR,brow,2,4.5,3,'#e8fbff',alpha*.54,'spark','add',.8);
        for(let i=0;i<6+ai.phase;i++){
          const a=t*(1.25+rage*.35)+i*TAU/(6+ai.phase), spark=bossVoxPt(x,y,phi,u,Math.cos(a)*10,Math.sin(a)*6+4,15+Math.sin(t*4+i)*2);
          blk(l,spark.x,spark.y,Math.max(4,e.r*.07),i%2?'#e1f5fe':'#7fb4ff',alpha*.62,'spark','add');
        }
        for(let i=0;i<5;i++){
          const cloud=bossVoxPt(x,y,phi,u,-9+i*4.5,11+i*1.8,11+Math.sin(t*3+i)*1.4);
          blk(l,cloud.x,cloud.y,Math.max(4,e.r*.075),'#dff4ff',alpha*.26,'wool');
        }
      }
      break;
  }
  if(!front&&!e.isClone&&rage>.3){
    for(let i=0;i<2+ai.phase;i++){
      const a=t*(.7+rage*.25)+i*TAU/(2+ai.phase), p=bossVoxPt(x,y,phi,u,Math.cos(a)*7,Math.sin(a)*5,11+Math.sin(t*3+i)*2);
      blk(l,p.x,p.y,Math.max(3,e.r*.055),phaseCol,alpha*(.18+.14*rage),'glass',i%2?'add':undefined);
    }
  }
  void core;
}

function bossVoxDrawCocoon(l,g,e,x,y,gc,phi,yaw,u){
  const ai=e.ai, k=e.king, p=clamp(ai.t/3.8,0,1), t=FX.t;
  const sh=Math.sin(t*(30+p*40))*(2+p*5), meta=bossVoxMeta[k.id]||bossVoxMeta.crane;
  const entry=bossVoxCocoonEntry(k,yaw), alpha=.96;
  const cx=x+sh;
  blockShadow(l,cx,y+e.r*.08,e.r*meta.shadow*.95,.34);
  glow(l,cx,y-e.r*.55,e.r*2.7,gc,.18+.2*p+.06*Math.sin(t*10));
  voxDraw(l,entry,cx,y,u*1.02,0xffffff,alpha);
  voxDraw(l,entry,cx,y,u*1.02,hex(gc),(.1+.08*Math.sin(t*8))*alpha,false,'add');
  penMat(g,k.id==='mother'?'wool':'slime');
  for(let i=0;i<Math.floor(4+p*10);i++){
    const a=e.seed*(i+1.3)+i*1.85, p0=bossVoxPt(cx,y,phi,u,Math.cos(a)*5,Math.sin(a)*4,6+i*.3), p1=bossVoxPt(cx,y,phi,u,Math.cos(a+.75)*10,Math.sin(a+.75)*6,14+i*.2);
    line(g,p0.x,p0.y,p1.x,p1.y,'#ffffff',2.1,.26+.52*p);
  }
  const ring=bossVoxPt(cx,y,phi,u,0,0,13);
  penMat(g,'glass');
  bossVoxSquareArc(g,ring.x,ring.y,e.r*2.05,-Math.PI/2,-Math.PI/2+TAU*p,'#ffffff',3.4,.92,.8);
  label(l,'重生中……',cx,ring.y-e.r*1.55,18,gc,.96);
}

function drawBossVisual(l,g,e){
  const k=e.king, ai=e.ai, meta=bossVoxMeta[k.id]||bossVoxMeta.crane;
  bossVoxEnsure(k.id);
  const clone=!!e.isClone, revive=ai.state==='revive', intro=ai.state==='intro', split=revive&&k.traits.reviveMode==='split';
  const hurt=clamp(1-e.hp/e.maxhp,0,1), rage=clamp((ai.phase-1)/2+hurt*.95+ai.rebirths*.18,0,1.7), t=FX.t, hkRaw=e.hitT>0?clamp(e.hitT/.18,0,1.4):0, hk=hkRaw>1?1+(hkRaw-1)*.25:hkRaw;
  const tremor=ai.phase>=3&&!intro&&!revive&&!clone?Math.sin(t*38+e.seed*3)*e.r*.03:0;
  const hitJx=e.flash>.12?((Math.floor(t*84+e.seed*11)%3)-1)*(1.3+e.r*.035):0;
  const hitJy=e.flash>.12?((Math.floor(t*102+e.seed*7)%2?1:-1)*Math.min(2,e.r*.05)):0;
  const hitLift=hk*e.r*.16, hitStretch=1+hk*.14;
  const x=e.x+Math.cos(e.hitAng)*hk*9+tremor+hitJx, oy=e.y+Math.sin(e.hitAng)*hk*8+Math.cos(t*29+e.seed)*tremor*.35+hitJy;
  const phi=Math.atan2(player.y-e.y,player.x-e.x), yaw=voxYaw(phi,8), u=meta.u*(e.r/10);
  const gc=ai.formColor||k.glow, phaseCol=ai.phase>=3?'#ff3d2e':gc;
  let alpha=intro?clamp(ai.introT/.5,0,1):1;
  if(clone) alpha=e.spore?.84:.56+.16*Math.sin(t*18+e.seed);
  if(split) alpha=.1;
  const footY=oy+e.r*meta.lift-hitLift, core=bossVoxPt(x,footY,phi,u*hitStretch,0,1,16);
  const body=bossVoxBodyEntry(k,yaw);
  /* 蚊王冲刺形变：沿冲刺方向拉伸、垂直方向压扁，身后拖出一串方块残影（只作用于画面） */
  let ux=u*hitStretch, uy=u*hitStretch;
  if(ai.dash){
    const dm=Math.hypot(ai.dash.vx,ai.dash.vy)||1, dx=ai.dash.vx/dm, dy=ai.dash.vy/dm;
    const st=1.24, sq=1-.13;
    ux=(st*dx*dx+sq*dy*dy)*u*hitStretch; uy=(st*dy*dy+sq*dx*dx)*u*hitStretch;
    const c1=mixColor(k.body,gc,.35);
    for(let i=1;i<=3;i++){
      const f=i/3;
      blk(l,x-dx*(10+16*f),footY-e.r*(.35+.3*f)+Math.sin(t*30+i)*2,Math.max(6,e.r*.14*(1-f*.45)),c1,.3*(1-f*.6),'metal');
    }

  }

  blockShadow(l,x,oy+e.r*meta.lift+e.r*.03,e.r*meta.shadow*(1-hk*.06),split?.08:Math.max(.14,alpha*(.26+.06*hk))*(clone?.82:1));
  if(revive&&!split){ bossVoxDrawCocoon(l,g,e,x,footY,gc,phi,yaw,u); return; }

  if(split){
    penMat(g,'slime','add');
    for(let i=0;i<10;i++){
      const a=t*1.8+i*TAU/10, p0=bossVoxPt(x,footY,phi,u,Math.cos(a)*5,Math.sin(a)*4,12), p1=bossVoxPt(x,footY,phi,u,Math.cos(a)*11,Math.sin(a)*9,8+(i%3));
      line(g,p0.x,p0.y,p1.x,p1.y,'#d7ff54',2.1,.4);
      circle(g,p1.x,p1.y,e.r*.06,'#f4ffbf',.8);
    }
    glow(l,core.x,core.y,e.r*1.45,gc,.16);
  }

  if(!split){
    glow(l,core.x,core.y,e.r*2.35,phaseCol,(.12+.06*Math.sin(t*3)+ai.phase*.035)*(clone?.6:1));
    if(!clone){
      penMat(g,'spark','add');
      for(let i=0;i<6;i++) bossVoxSquareArc(g,core.x,core.y,e.r*1.42,t*(.82+ai.phase*.42)+i*TAU/6,t*(.82+ai.phase*.42)+i*TAU/6+.36,phaseCol,2.4,.56,.78);
      if(ai.phase>=2){
        penMat(g,'glass');
        for(let i=0;i<8;i++) bossVoxSquareArc(g,core.x,core.y,e.r*1.72,-t*1.2+i*TAU/8,-t*1.2+i*TAU/8+.24,'#ffffff',1.7,.28,.82);
      }
      if(ai.phase>=3){
        for(let i=0;i<6;i++){
          const a=t*2+i*TAU/6, p=bossVoxPt(x,footY,phi,u,Math.cos(a)*8,Math.sin(a)*8,18);
          glow(l,p.x,p.y,e.r*.58,'#ff3d2e',.22);
        }
      }

      for(let i=0;i<2+ai.phase;i++){
        const a=t*(.95+rage*.25)+i*TAU/(2+ai.phase), mote=bossVoxPt(x,footY,phi,u,Math.cos(a)*(8+rage*2),Math.sin(a)*(6+rage*1.2),12+Math.sin(t*4+i)*2.5);
        blk(l,mote.x,mote.y,Math.max(3,e.r*.055*(1+rage*.12)),i%2?'#ffffff':phaseCol,(.16+.12*rage)*(clone?.65:1),i%2?'glass':'spark',i%2?undefined:'add');
      }
      if(ai.rebirths>0){
        penMat(g,'bone');
        const count=Math.min(3,ai.rebirths);
        for(let ring=0;ring<count;ring++) for(let i=0;i<12;i++)
          bossVoxSquareArc(g,core.x,core.y,e.r*(1.9+ring*.22),t*1.6+i*TAU/12,t*1.6+i*TAU/12+.18,'#ffffff',2.2,.54,.86);
      }
      bossVoxExtras(l,g,e,x,footY,phi,u,false,phaseCol,alpha,hurt);
    }
    const flap=Math.sin(t*(ai.phase>=3?26:18))*.25;
    for(const side of [-1,1]){
      if(hurt>.86&&side===-1) continue;
      const root=bossVoxPt(x,footY,phi,u,side*7,-1,15), wingRot=phi+Math.PI/2+side*(.4+flap+(hurt>.55&&side===-1?.6:0));
      sprite(l,scene.textures.wing,root.x,root.y,28*(e.r/10)*meta.wingW*(hurt>.55&&side===-1?.8:1),11*(e.r/10)*meta.wingH,meta.wingTint,(hurt>.55&&side===-1?.34:meta.wingAlpha)*alpha,wingRot);
    }
  }

  voxDrawStretch(l,body,x,footY,ux,uy,0xffffff,alpha);
  if(k.id==='mutant'&&ai.formColor) voxDrawStretch(l,body,x,footY,ux,uy,hex(ai.formColor),alpha*.22,false,'add');
  if(clone) voxDrawStretch(l,body,x,footY,ux,uy,hex(gc),alpha*(e.spore?.28:.18),false,'add');
  if(ai.vuln&&!split) voxDrawStretch(l,body,x,footY,ux,uy,0xffe7a8,alpha*(.1+.12*Math.sin(t*20)),false,'add');
  if(e.flash>0){
    const fa=clamp(e.flash/.16,0,1);
    voxDrawStretch(l,body,x,footY,ux,uy,0xffffff,Math.min(1,fa*.9)*alpha,false,'add');
    if(fa>.55) voxDraw(l,body,x,footY,u*hitStretch*.985,0xffffff,fa*.28*alpha,false,'add');
  }
  if(hurt>.42&&!clone&&!split) voxDrawStretch(l,body,x,footY,ux,uy,0xff6a4d,alpha*(hurt-.3)*.12,false,'add');

  if(!clone&&!split) bossVoxExtras(l,g,e,x,footY,phi,u,true,phaseCol,alpha,hurt);

  if(!clone){
    penMat(g,'stone');
    const ncrack=hurt>.67?12:hurt>.34?6:hurt>.12?2:0;
    for(let i=0;i<ncrack;i++){
      const a0=e.seed*(i+1.7)+i*2.3, p0=bossVoxPt(x,footY,phi,u,Math.cos(a0)*5,Math.sin(a0)*4,14+i%3), p1=bossVoxPt(x,footY,phi,u,Math.cos(a0+.6)*7,Math.sin(a0+.4)*5,10+i%4), p2=bossVoxPt(x,footY,phi,u,Math.cos(a0+1.2)*9,Math.sin(a0+1.1)*6,7+i%3);
      g.moveTo(p0.x,p0.y).lineTo(p1.x,p1.y).lineTo(p2.x,p2.y).stroke({color:'#241115',width:2.4,alpha:.78});
      if(hurt>.34){
        blk(l,p1.x,p1.y,Math.max(3,e.r*.05*(1+hurt*.4)),hurt>.72?'#ff5d3b':'#ff9a5a',alpha*(.18+.2*hurt),hurt>.72?'fire':'glass','add');
      }
    }
    if(hurt>.67) glow(l,core.x,core.y,e.r*.95,'#ff3d2e',.22+.14*Math.sin(t*10));
    else if(hurt>.34) glow(l,core.x,core.y,e.r*.74,'#ff9a5a',.14);
  }

  if(e.burnT>0) glow(l,core.x,core.y,e.r*1.4,'#ff8a30',.38);
  if(e.frostHit>0) glow(l,core.x,core.y,e.r*1.5,'#8fdcff',.48);
  if(e.shocked>0) glow(l,core.x,core.y,e.r*1.45,'#7fd4ff',.4);

  if(clone&&!split){
    if(e.spore){
      penMat(g,'slime');
      for(let i=0;i<5;i++){
        const a=t*1.6+i*TAU/5, p=bossVoxPt(x,footY,phi,u,Math.cos(a)*7,Math.sin(a)*6,9+Math.sin(t*4+i)*2);
        circle(g,p.x,p.y,e.r*.08,'#d6ff7a',alpha*.85);
      }
    }
    blockBar(l,x,core.y-e.r*1.55,e.r*2,5,clamp(e.hp/e.maxhp,0,1),gc,.95);
    label(l,e.spore?'孢体':'分身',x,core.y-e.r*1.95,12,gc);
  }else if(!clone&&!split){
    label(l,k.name+(ai.phase>1?' · '+PHASE_NAMES[ai.phase]:''),x,core.y-e.r*2.15,15,gc,.98);
  }
}

/* 蚊王技能与碰撞继续读取原始 e.r / e.ar；模型绘制临时换成 e.vr。 */
function drawBoss(l,g,e){
  const r=e.r;
  if(Number.isFinite(e.vr)) e.r=e.vr;
  try{ drawBossVisual(l,g,e); }
  finally{ e.r=r; }
}
