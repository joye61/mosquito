'use strict';
/* 方块风场景：地面、装饰、机关、地面印记。 */

const SCENERY_GROUND_SIZE = 256;
const SCENERY_DECOR_VARIANTS = 4;
const SCENERY_DECOR_YAWS = 8;
const SCENERY_DECOR_UNIT = 3.6;

function sceneryHash(a,b,c=0){
  let h=(Math.imul((a|0)^0x9e3779b9,374761393)^Math.imul((b|0)^0x85ebca6b,668265263)^Math.imul((c|0)^0xc2b2ae35,2246822519))>>>0;
  h^=h>>>13; h=Math.imul(h,1274126177)>>>0; h^=h>>>16;
  return h/4294967295;
}
function sceneryVariant(v,n=SCENERY_DECOR_VARIANTS){
  return Math.max(0,Math.min(n-1,Math.floor((v===undefined?0:v)*n)));
}
function sceneryCellColor(base,ix,iy,seed=0,range=.08,bias=0){
  return shadeColor(base,1+bias+(sceneryHash(ix,iy,seed)-.5)*range*2);
}
function sceneryAddGroundTile(container,mat,x,y,size,color,alpha=1,rot=0){
  const tex=scene.textures['tile_'+mat]||scene.textures.tile_stone;
  const s=new PIXI.Sprite(tex);
  s.anchor.set(.5);
  s.position.set(x+size*.5,y+size*.5);
  s.width=size; s.height=size; s.tint=hex(color); s.alpha=alpha; s.rotation=rot;
  container.addChild(s);
  return s;
}
function sceneryAddGroundCube(container,mat,x,y,size,color,alpha=1){
  const tex=scene.textures['cube_'+mat]||scene.textures.cube_stone;
  const s=new PIXI.Sprite(tex);
  s.anchor.set(CUBE_AX,CUBE_AY);
  const k=size*CUBE_K/tex.width;
  s.scale.set(k,k);
  s.position.set(x,y);
  s.tint=hex(color);
  s.alpha=alpha;
  container.addChild(s);
  return s;
}
function sceneryGroundBox(g,x,y,w,h,color,alpha=.18){
  g.rect(x,y,w,h).fill({color:hex(color),alpha});
}
function sceneryGroundDot(g,x,y,size,color,alpha=.35){
  g.rect(x,y,size,size).fill({color:hex(color),alpha});
}
function sceneryAddTuft(g,x,y,size,color,alpha=.42){
  sceneryGroundBox(g,x,y+size*.15,1,size*.55,color,alpha);
  sceneryGroundBox(g,x+size*.22,y,1,size*.48,color,alpha*.95);
  sceneryGroundBox(g,x+size*.42,y+size*.1,1,size*.6,color,alpha);
}
function sceneryGroundTheme(theme){
  const container=new PIXI.Container();
  const g=new PIXI.Graphics();
  container.addChild(g);
  g.rect(0,0,SCENERY_GROUND_SIZE,SCENERY_GROUND_SIZE).fill({color:theme.base,alpha:1});
  return {container,g};
}

const sceneryGroundBuilders = {
  bedroom(theme){
    const {container,g}=sceneryGroundTheme(theme), gs=32, cols=SCENERY_GROUND_SIZE/gs, rows=cols;
    for(let iy=0;iy<rows;iy++) for(let ix=0;ix<cols;ix++){
      const x=ix*gs,y=iy*gs;
      sceneryAddGroundTile(container,'wood',x,y,gs,sceneryCellColor(theme.base,ix,iy,1,.06,0));
      sceneryGroundBox(g,x,y,gs,2,theme.line,.3);
      if((ix&1)===(iy&1)) sceneryGroundBox(g,x+gs-2,y+5,2,gs-10,theme.line,.18);
      const groove=5+Math.floor(sceneryHash(ix,iy,2)*3)*6;
      sceneryGroundBox(g,x+6,y+groove,gs-12,1,shadeColor(theme.accent,.92),.18);
      if(sceneryHash(ix,iy,3)>.7) sceneryGroundBox(g,x+4,y+23,gs-10,1,0xffffff,.07);
      /* 木板端头接缝：每几块板一条错开的竖缝，强化“真木地板”的拼装感 */
      const seam=Math.floor(sceneryHash(ix,iy,4)*6);
      if((ix*3+iy)%4===0) sceneryGroundBox(g,x+4+seam*4,y+3,1,gs-6,shadeColor(theme.accent,.9),.14);
      /* 木节：暗芯 + 一圈浅色年轮 */
      if(sceneryHash(ix,iy,5)>.8){
        sceneryGroundBox(g,x+10+seam*2,y+10,5,4,shadeColor(theme.accent,.72),.28);
        sceneryGroundBox(g,x+12+seam*2,y+12,1,1,0xffffff,.1);
      }
      if(sceneryHash(ix,iy,44)>.88){
        const bx=x+8+Math.floor(sceneryHash(ix,iy,45)*3)*5;
        sceneryAddGroundCube(container,'wood',bx,y+25,5,shadeColor(theme.accent,1.08),.64);
        if(sceneryHash(ix,iy,46)>.72) sceneryAddGroundCube(container,'wool',bx+5,y+23,4,0xd6b46d,.58);
      }
    }
    return container;
  },
  living(theme){
    const {container,g}=sceneryGroundTheme(theme), gs=32, cols=SCENERY_GROUND_SIZE/gs, rows=cols;
    for(let iy=0;iy<rows;iy++) for(let ix=0;ix<cols;ix++){
      const x=ix*gs,y=iy*gs, even=((ix+iy)&1)===0;
      const tint=even?sceneryCellColor(theme.base,ix,iy,4,.04,.02):sceneryCellColor(theme.base,ix,iy,5,.04,-.04);
      sceneryAddGroundTile(container,'bone',x,y,gs,tint,.92);
      if(!even) sceneryGroundBox(g,x+2,y+2,gs-4,gs-4,theme.line,.08);
      /* 上/左亮边 + 下/右暗边：砖块咬合的立体倒角 */
      sceneryGroundBox(g,x,y,gs,2,0xffffff,.13);
      sceneryGroundBox(g,x,y,2,gs,0xffffff,.09);
      sceneryGroundBox(g,x,y+gs-2.5,gs,2.5,shadeColor(theme.line,.62),.34);
      sceneryGroundBox(g,x+gs-2.5,y,2.5,gs,shadeColor(theme.line,.62),.3);
      if(sceneryHash(ix,iy,6)>.72){
        sceneryGroundBox(g,x+6,y+6,10,2,0xffffff,.1);
        sceneryGroundBox(g,x+6,y+6,2,10,0xffffff,.08);
      }
      if(sceneryHash(ix,iy,47)>.84){
        sceneryAddGroundCube(container,'bone',x+11,y+22,5,shadeColor(theme.accent,1.08),.56);
        if(sceneryHash(ix,iy,48)>.64) sceneryAddGroundCube(container,'wool',x+18,y+18,4,mixColor(theme.accent,0xffffff,.18),.46);
      }
    }
    return container;
  },
  yard(theme){
    const {container,g}=sceneryGroundTheme(theme), gs=16, cols=SCENERY_GROUND_SIZE/gs, rows=cols;
    for(let iy=0;iy<rows;iy++) for(let ix=0;ix<cols;ix++){
      const x=ix*gs,y=iy*gs, wet=sceneryHash(ix,iy,7)<.12, flower=sceneryHash(ix,iy,8)>.965;
      const mat=wet?'stone':'leaf';
      const tint=wet?sceneryCellColor(mixColor(theme.base,theme.line,.3),ix,iy,9,.08,-.04):sceneryCellColor(theme.base,ix,iy,10,.1,.02);
      sceneryAddGroundTile(container,mat,x,y,gs,tint,.92);
      if(!wet){
        const grass=shadeColor(theme.accent,1.05+sceneryHash(ix,iy,11)*.08);
        sceneryAddTuft(g,x+3,y+3+(iy&1),4,grass,.38);
        if(sceneryHash(ix,iy,12)>.72) sceneryAddTuft(g,x+9,y+5,3,shadeColor(grass,.92),.28);
        /* 草间小石子：暗底 + 亮面 */
        if(sceneryHash(ix,iy,34)>.86){
          sceneryGroundDot(g,x+9,y+8,3,shadeColor(theme.line,.82),.34);
          sceneryGroundDot(g,x+10,y+9,1.5,0xffffff,.16);
        }
      }else{
        sceneryGroundBox(g,x+4,y+10,7,2,mixColor(theme.line,0x7a5230,.45),.24);
      }
      if(flower){
        const c=[0xffffff,0xffe36f,0xff9ac2][Math.floor(sceneryHash(ix,iy,13)*3)%3];
        sceneryGroundDot(g,x+7,y+6,2,c,.72);
        sceneryGroundDot(g,x+5,y+8,2,c,.62);
      }
      if(!wet&&sceneryHash(ix,iy,49)>.9){
        sceneryAddGroundCube(container,'leaf',x+8,y+11,4,shadeColor(theme.accent,1.16),.62);
        if(sceneryHash(ix,iy,50)>.66) sceneryAddGroundCube(container,'stone',x+12,y+13,3,shadeColor(theme.line,1.1),.54);
      }
    }
    return container;
  },
  wetland(theme){
    const {container,g}=sceneryGroundTheme(theme), gs=16, cols=SCENERY_GROUND_SIZE/gs, rows=cols;
    for(let iy=0;iy<rows;iy++) for(let ix=0;ix<cols;ix++){
      const x=ix*gs,y=iy*gs;
      const pool=((ix+iy)%5===0&&sceneryHash(ix,iy,14)>.28)||sceneryHash(ix,iy,15)>.84;
      const bog=!pool&&sceneryHash(ix,iy,16)<.28;
      const mat=pool?'glass':bog?'slime':'leaf';
      const base=pool?mixColor(theme.base,0xa4ecff,.22):bog?mixColor(theme.base,0x7e6b42,.18):theme.base;
      sceneryAddGroundTile(container,mat,x,y,gs,sceneryCellColor(base,ix,iy,17,.1,pool?.08:0),pool?.84:.9);
      if(pool){
        sceneryGroundBox(g,x+3,y+4,8,2,0xffffff,.16);
        sceneryGroundBox(g,x+8,y+9,5,1,0xffffff,.12);
        /* 水面涟漪：一圈圈亮纹 */
        if(sceneryHash(ix,iy,35)>.68){
          const rx=4+Math.floor(sceneryHash(ix,iy,36)*7), ry=4+Math.floor(sceneryHash(ix,iy,37)*7);
          sceneryGroundBox(g,x+rx,y+ry,6,1,0xffffff,.2);
          sceneryGroundBox(g,x+rx+1,y+ry+1,4,1,0xffffff,.14);
        }
      }else if(bog){
        sceneryGroundBox(g,x+2,y+11,11,2,mixColor(theme.line,0x7c5b2a,.55),.22);
        if(sceneryHash(ix,iy,38)>.78) sceneryGroundDot(g,x+5,y+5,2,0xd9e8a8,.3);
      }else if(sceneryHash(ix,iy,18)>.78){
        sceneryAddTuft(g,x+6,y+1,3,shadeColor(theme.accent,1.04),.34);
      }
      if(pool&&sceneryHash(ix,iy,51)>.76){
        sceneryAddGroundCube(container,'glass',x+9,y+11,4,0xdff9ff,.42);
      }else if(bog&&sceneryHash(ix,iy,52)>.84){
        sceneryAddGroundCube(container,'slime',x+8,y+12,4,0xc5dd7a,.5);
      }
    }
    return container;
  },
  forest(theme){
    const {container,g}=sceneryGroundTheme(theme), gs=16, cols=SCENERY_GROUND_SIZE/gs, rows=cols;
    for(let iy=0;iy<rows;iy++) for(let ix=0;ix<cols;ix++){
      const x=ix*gs,y=iy*gs, leaf=sceneryHash(ix,iy,19)>.18;
      const mat=leaf?'leaf':'wood';
      const base=leaf?theme.base:mixColor(theme.base,0x7a5230,.42);
      sceneryAddGroundTile(container,mat,x,y,gs,sceneryCellColor(base,ix,iy,20,.1,leaf?.04:-.03),.92);
      if(leaf&&sceneryHash(ix,iy,21)>.62) sceneryGroundBox(g,x+4,y+10,6,2,0x6b4725,.24);
      if(leaf&&sceneryHash(ix,iy,22)>.82) sceneryGroundDot(g,x+7,y+6,2,[0xc94b43,0xffd466,0xe8e2d1][Math.floor(sceneryHash(ix,iy,23)*3)%3],.58);
      if(leaf&&sceneryHash(ix,iy,39)>.8) sceneryGroundDot(g,x+10,y+11,1.5,0xffffff,.1);
      if(!leaf){
        sceneryGroundBox(g,x+3,y+4,10,1,0xffffff,.08);
        if(sceneryHash(ix,iy,40)>.7) sceneryGroundBox(g,x+6,y+7,1,7,shadeColor(theme.line,1.12),.2);
      }
      if(leaf&&sceneryHash(ix,iy,53)>.88){
        sceneryAddGroundCube(container,'leaf',x+8,y+11,4,shadeColor(theme.accent,1.14),.58);
        if(sceneryHash(ix,iy,54)>.7) sceneryAddGroundCube(container,'stone',x+12,y+13,3,0x73816d,.44);
      }
    }
    return container;
  },
  city(theme){
    const {container,g}=sceneryGroundTheme(theme), gs=32, cols=SCENERY_GROUND_SIZE/gs, rows=cols;
    for(let iy=0;iy<rows;iy++) for(let ix=0;ix<cols;ix++){
      const x=ix*gs,y=iy*gs, metal=(ix+iy)%5===0;
      const base=metal?mixColor(theme.base,0xb6c0d4,.18):theme.base;
      sceneryAddGroundTile(container,metal?'metal':'stone',x,y,gs,sceneryCellColor(base,ix,iy,24,.05,metal?.04:0),.92);
      /* 水泥板的浅倒角与伸缩缝 */
      sceneryGroundBox(g,x,y,gs,1.5,0xffffff,.09);
      sceneryGroundBox(g,x,y,1.5,gs,0xffffff,.06);
      sceneryGroundBox(g,x,y+gs-2,gs,2,shadeColor(theme.line,.6),.3);
      sceneryGroundBox(g,x+gs-2,y,2,gs,shadeColor(theme.line,.6),.26);
      sceneryGroundBox(g,x+4,y+4,gs-8,gs-8,0xffffff,.03);
      /* 沥青补缝：深浅交错的维修痕迹 */
      if(sceneryHash(ix,iy,32)>.84){
        const ox=3+Math.floor(sceneryHash(ix,iy,33)*5)*5;
        sceneryGroundBox(g,x+ox,y+2,2,gs-4,shadeColor(theme.line,1.3),.2);
        sceneryGroundBox(g,x+ox+3,y+4,1,gs-10,shadeColor(theme.line,.5),.12);
      }
      if((ix&1)===0&&(iy&1)===0){
        sceneryGroundDot(g,x+5,y+5,2,shadeColor(theme.accent,1.15),.3);
        sceneryGroundDot(g,x+25,y+25,2,shadeColor(theme.accent,.96),.24);
      }
      if(sceneryHash(ix,iy,55)>.86){
        sceneryAddGroundCube(container,metal?'metal':'stone',x+18,y+24,5,shadeColor(theme.accent,1.12),metal?.54:.4);
      }
    }
    return container;
  },
  sewer(theme){
    const {container,g}=sceneryGroundTheme(theme), gs=16, cols=SCENERY_GROUND_SIZE/gs, rows=cols;
    for(let iy=0;iy<rows;iy++) for(let ix=0;ix<cols;ix++){
      const x=ix*gs,y=iy*gs, seep=sceneryHash(ix,iy,25)>.86, brick=(iy&1)?1:0;
      sceneryAddGroundTile(container,'stone',x,y,gs,sceneryCellColor(theme.base,ix,iy,26,.07,-.02),.93);
      sceneryGroundBox(g,x,y,gs,2,theme.line,.26);
      if((ix&1)===brick) sceneryGroundBox(g,x+gs-2,y+3,2,gs-6,theme.line,.18);
      if(seep){
        sceneryGroundBox(g,x+2,y+10,12,3,0x7fa92d,.28);
        sceneryGroundDot(g,x+9,y+7,2,0xc7ea67,.28);
      }
      /* 墙根渗下的污痕 */
      if(sceneryHash(ix,iy,41)>.84) sceneryGroundBox(g,x+5+Math.floor(sceneryHash(ix,iy,42)*3)*2,y+1,2,6,shadeColor(theme.line,1.18),.16);
      if((seep||sceneryHash(ix,iy,56)>.92) && sceneryHash(ix,iy,57)>.35){
        sceneryAddGroundCube(container,seep?'slime':'stone',x+8,y+12,4,seep?0xb8de57:0x6b7865,seep?.56:.34);
      }
    }
    return container;
  },
  storm(theme){
    const {container,g}=sceneryGroundTheme(theme), gs=16, cols=SCENERY_GROUND_SIZE/gs, rows=cols;
    for(let iy=0;iy<rows;iy++) for(let ix=0;ix<cols;ix++){
      const x=ix*gs,y=iy*gs, spark=sceneryHash(ix,iy,27)>.95;
      const mat=spark?'spark':'wool';
      const base=spark?mixColor(theme.base,0xdaf1ff,.4):mixColor(theme.base,0xffffff,.08);
      sceneryAddGroundTile(container,mat,x,y,gs,sceneryCellColor(base,ix,iy,28,.08,spark?.12:.02),spark?1:.92);
      if(!spark&&sceneryHash(ix,iy,29)>.72){
        sceneryGroundBox(g,x+2,y+5,12,4,0xffffff,.08);
        sceneryGroundBox(g,x+4,y+10,8,2,0xffffff,.06);
      }
      /* 云面涡卷 */
      if(!spark&&sceneryHash(ix,iy,43)>.78){
        sceneryGroundBox(g,x+2,y+6,6,1,0xffffff,.1);
        sceneryGroundBox(g,x+6,y+6,1,5,0xffffff,.09);
        sceneryGroundBox(g,x+4,y+10,6,1,0xffffff,.08);
      }
      if(spark){
        sceneryGroundBox(g,x+7,y+2,2,12,0xffffff,.26);
        sceneryGroundBox(g,x+4,y+8,8,2,0xffffff,.2);
        sceneryAddGroundCube(container,'spark',x+10,y+12,4,0xffffff,.58);
      }else if(sceneryHash(ix,iy,58)>.86){
        sceneryAddGroundCube(container,'wool',x+8,y+12,4,mixColor(theme.accent,0xffffff,.24),.44);
      }
    }
    return container;
  },
};

function sceneryBasePalette(kind,variant){
  switch(kind){
    case 'rug': return [{main:0xb04a4a,trim:0xe8c27a},{main:0x5669b6,trim:0xe7d8a2},{main:0x4c8c70,trim:0xf0d28a},{main:0x9152a6,trim:0xf0d5ff}][variant];
    case 'bed': return [{blanket:0x5d789e},{blanket:0xa76d8a},{blanket:0x6f8b56},{blanket:0xc89047}][variant];
    case 'slipper': return [{main:0xd98aa6},{main:0x8fa6de},{main:0x88c0a2},{main:0xd5b07f}][variant];
    case 'sofa': return [{main:0x6d768f},{main:0x7c5f57},{main:0x597768},{main:0x6662a4}][variant];
    case 'plant': return [{leaf:0x4a9a54},{leaf:0x78b95e},{leaf:0x2d8c73},{leaf:0x96bf5d}][variant];
    case 'bush': return [{leaf:0x35723e},{leaf:0x4d8b43},{leaf:0x2a5f36},{leaf:0x6d8f45}][variant];
    case 'flower': return [{petal:0xff91b6},{petal:0xffe07f},{petal:0xffffff},{petal:0xb28fff}][variant];
    case 'puddle': return [{main:0x5ca8d7},{main:0x75c7de},{main:0x6aa7ff},{main:0x6fc4b2}][variant];
    case 'lily': return [{flower:0xffbfd2},{flower:0xffffff},{flower:0xffe07a},{flower:0xcfb0ff}][variant];
    case 'mushroom': return [{cap:0xc74437},{cap:0xe18a34},{cap:0x9a3bc5},{cap:0xd44767}][variant];
    case 'slime': return [{main:0x7bb02a},{main:0x55bf6d},{main:0x92c447},{main:0x4fa56f}][variant];
    case 'barrel': return [{main:0x6d7c3e},{main:0x5a8a8b},{main:0x7a6b42},{main:0x7a4f6b}][variant];
    case 'cloud': return [{main:0xf0f4ff},{main:0xffffff},{main:0xe6f0ff},{main:0xf7efff}][variant];
    case 'rod': return [{main:0x9fc3ff},{main:0xc6d8ff},{main:0x7de8ff},{main:0xe8f0ff}][variant];
  }
  return {};
}

const SCENERY_DECOR_BUILDERS = {
  rug(variant){
    const p=sceneryBasePalette('rug',variant);
    return [
      B(-12,-19,0,24,38,1,p.main,'wool'),
      B(-10,-17,1,20,34,1,p.trim,'wool'),
      B(-8,-15,2,16,30,1,shadeColor(p.main,1.08),'wool'),
      B(-12,-20,0,24,1,1,p.trim,'wool'), B(-12,19,0,24,1,1,p.trim,'wool'),
    ];
  },
  bed(variant){
    const p=sceneryBasePalette('bed',variant);
    return [
      B(-15,-24,0,30,48,4,0x6f4f2e,'wood'),
      B(-13,-22,4,26,44,3,0xc9d4dc,'wool'),
      B(-13,-4,7,26,19,2,p.blanket,'wool'),
      B(-12,-21,7,11,8,2,0xf1f5f8,'bone'),
      B(1,-21,7,10,8,2,0xe5edf3,'bone'),
      B(-15,-24,4,30,3,6,0x89653d,'wood'),
      B(-15,21,4,30,3,4,0x5f4328,'wood'),
      B(-14,-22,10,3,4,10,0x9a7347,'wood'), B(11,-22,10,3,4,10,0x9a7347,'wood'),
      B(-11,10,8,22,8,2,shadeColor(p.blanket,1.08),'wool'),
      B(-10,-2,9,20,2,1,shadeColor(p.blanket,.84),'wool'),
    ];
  },
  box(){
    return [
      B(-8,-8,0,16,16,12,0x8d6a42,'wood'),
      B(-7,-7,12,14,14,2,0xa37b4e,'wood'),
      B(-1,-8,0,2,16,12,0x6a4a2b,'wood'),
      B(-8,-1,0,16,2,12,0x6a4a2b,'wood'),
    ];
  },
  slipper(variant){
    const p=sceneryBasePalette('slipper',variant);
    return [
      B(-10,-8,0,8,14,2,shadeColor(p.main,.95),'wool'),
      B(2,-7,0,8,13,2,p.main,'wool'),
      B(-8,-6,2,6,9,1,0xf6cadc,'wool'),
      B(4,-5,2,5,8,1,shadeColor(p.main,1.18),'wool'),
    ];
  },
  sofa(variant){
    const p=sceneryBasePalette('sofa',variant);
    return [
      B(-17,-10,0,34,20,8,p.main,'wool'),
      B(-17,-12,8,34,6,8,shadeColor(p.main,1.08),'wool'),
      B(-20,-10,0,3,20,15,shadeColor(p.main,.86),'wool'),
      B(17,-10,0,3,20,15,shadeColor(p.main,.86),'wool'),
      B(-12,-8,8,10,16,5,shadeColor(p.main,1.14),'wool'),
      B(2,-8,8,10,16,5,shadeColor(p.main,.98),'wool'),
      B(-14,7,0,28,3,4,0x40384a,'wood'),
      B(-1,-8,8,2,16,4,shadeColor(p.main,.78),'wool'),
      B(-16,-9,12,32,2,3,shadeColor(p.main,1.18),'wool'),
    ];
  },
  table(){
    return [
      B(-12,-8,12,24,16,3,0x9a754b,'wood'),
      B(-11,-7,0,3,3,12,0x6c4a2c,'wood'), B(8,-7,0,3,3,12,0x6c4a2c,'wood'),
      B(-11,4,0,3,3,12,0x6c4a2c,'wood'), B(8,4,0,3,3,12,0x6c4a2c,'wood'),
      B(2,-2,15,5,5,2,0xe9f0f5,'bone'), B(3,-1,17,3,3,1,0x8b6640,'wood'),
      B(-6,-5,15,5,5,1,0xd6b47a,'wood'),
      B(-5,-4,16,3,3,2,0xfff1cc,'bone'),
    ];
  },
  plant(variant){
    const p=sceneryBasePalette('plant',variant);
    return [
      B(-5,-5,0,10,10,7,0x7a4c2e,'wood'),
      B(-4,-4,7,8,8,4,0x9d6a3c,'wood'),
      B(-1,-1,11,2,2,6,0x5d7e3d,'leaf'),
      B(-10,-2,12,8,4,4,p.leaf,'leaf'), B(2,-2,12,8,4,4,p.leaf,'leaf'),
      B(-4,-9,12,8,4,4,shadeColor(p.leaf,.96),'leaf'), B(-4,5,12,8,4,4,shadeColor(p.leaf,1.08),'leaf'),
    ];
  },
  bush(variant){
    const p=sceneryBasePalette('bush',variant);
    return [
      B(-12,-10,0,24,20,5,0x364728,'leaf'),
      B(-14,-8,5,12,10,6,p.leaf,'leaf'), B(2,-8,5,12,10,6,shadeColor(p.leaf,1.08),'leaf'),
      B(-10,1,5,20,8,5,shadeColor(p.leaf,.94),'leaf'), B(-4,-12,5,8,24,4,shadeColor(p.leaf,1.16),'leaf'),
      B(-6,-10,11,6,6,3,shadeColor(p.leaf,1.2),'leaf'),
      B(4,2,10,6,5,2,shadeColor(p.leaf,.86),'leaf'),
    ];
  },
  flower(variant){
    const p=sceneryBasePalette('flower',variant);
    return [
      B(-1,-1,0,2,2,10,0x4e8f47,'leaf'),
      B(-4,-1,8,3,3,2,p.petal,'wool'), B(1,-1,8,3,3,2,p.petal,'wool'),
      B(-1,-4,8,3,3,2,p.petal,'wool'), B(-1,1,8,3,3,2,p.petal,'wool'),
      B(-2,-2,10,4,4,2,0xffb84a,'bone'),
    ];
  },
  stone(){
    return [
      B(-10,-7,0,12,10,5,0x7a828d,'stone'),
      B(-2,-9,0,10,12,6,0x8d96a0,'stone'),
      B(-7,1,0,11,8,4,0x6e7781,'stone'),
    ];
  },
  puddle(variant){
    const p=sceneryBasePalette('puddle',variant);
    return [
      B(-12,-7,0,24,14,1,p.main,'glass',.62),
      B(-8,-4,1,12,8,1,0xdff8ff,'glass',.28),
      B(-3,-2,1,10,4,1,0xffffff,'glass',.2),
    ];
  },
  reed(){
    return [
      B(-8,-2,0,2,2,14,0x6f9f56,'leaf'), B(-4,-1,0,2,2,16,0x88b85f,'leaf'),
      B(0,-1,0,2,2,15,0x7fa85a,'leaf'), B(5,-2,0,2,2,13,0x6a9354,'leaf'),
      B(-7,-1,10,2,2,4,0x735034,'wood'), B(4,-1,9,2,2,4,0x6d4a31,'wood'),
    ];
  },
  lily(variant){
    const p=sceneryBasePalette('lily',variant);
    return [
      B(-10,-10,0,20,20,1,0x3f915c,'leaf'),
      B(4,-2,1,6,4,1,0x245864,'leaf'),
      B(-2,-2,1,4,4,1,p.flower,'wool'),
      B(-1,-1,2,2,2,1,0xffd86a,'bone'),
    ];
  },
  pond(){
    return [
      B(-18,-12,0,36,24,1,0x347d8b,'glass',.66),
      B(-12,-8,1,24,16,1,0x93dfea,'glass',.18),
      B(-14,-5,1,9,9,1,0x3f915c,'leaf'),
      B(4,-4,1,8,8,1,0x2f8551,'leaf'),
    ];
  },
  tree(){
    return [
      B(-4,-4,0,8,8,22,0x6b4726,'wood'),
      B(-12,-12,18,24,24,8,0x2d5d35,'leaf'),
      B(-16,-8,24,32,16,7,0x3a7b42,'leaf'),
      B(-8,-16,24,16,32,7,0x2f6939,'leaf'),
      B(-10,-10,30,20,20,5,0x4f8f4f,'leaf'),
      B(-2,-2,22,4,4,10,0x5e7a34,'leaf'),
      B(-13,-3,28,8,8,4,0x5b9a4d,'leaf'), B(5,-3,28,8,8,4,0x4b8446,'leaf'),
    ];
  },
  log(){
    return [
      B(-18,-6,0,36,12,8,0x76502f,'wood'),
      B(-18,-6,8,36,12,2,0x92633c,'wood'),
      B(-18,-1,2,36,2,6,0x5e4026,'wood'),
      B(12,-3,10,4,6,3,0x8ab04b,'leaf'),
    ];
  },
  mushroom(variant){
    const p=sceneryBasePalette('mushroom',variant);
    return [
      B(-2,-2,0,4,4,8,0xe7dfcd,'bone'),
      B(-8,-8,8,16,16,4,p.cap,'wool'),
      B(-5,-5,11,4,4,1,0xffffff,'wool'),
      B(2,-2,11,3,3,1,0xffffff,'wool'),
      B(-3,-1,4,6,2,1,0xd9ceb6,'bone'),
      B(-6,-6,9,12,12,1,shadeColor(p.cap,1.15),'wool'),
    ];
  },
  ac(){
    return [
      B(-14,-8,0,28,16,14,0xa0a9b6,'metal'),
      B(-10,-5,4,10,10,6,0x4a5568,'metal'),
      B(3,-6,4,8,2,7,0x596579,'metal'),
      B(3,-2,4,8,2,7,0x596579,'metal'),
      B(3,2,4,8,2,7,0x596579,'metal'),
      B(-14,-8,14,28,16,2,0xc2cad6,'metal'),
      B(-13,5,2,26,2,2,0x727e90,'metal'),
    ];
  },
  pipe(){
    return [
      B(-24,-3,7,48,6,6,0x7f889a,'metal'),
      B(-18,-4,6,4,8,8,0x60697a,'metal'),
      B(14,-4,6,4,8,8,0x60697a,'metal'),
      B(-3,-4,6,6,8,8,0x60697a,'metal'),
    ];
  },
  skylight(){
    return [
      B(-14,-10,0,28,20,2,0x505a69,'metal'),
      B(-12,-8,2,24,16,5,0x92c6ee,'glass',.62),
      B(-12,-1,2,24,2,6,0x4b5566,'metal'),
      B(-1,-8,2,2,16,6,0x4b5566,'metal'),
    ];
  },
  crate(){
    return [
      B(-10,-10,0,20,20,18,0x6b5638,'wood'),
      B(-10,-1,0,20,2,18,0x4b3924,'wood'),
      B(-1,-10,0,2,20,18,0x4b3924,'wood'),
      B(-9,-9,18,18,18,2,0x846646,'wood'),
    ];
  },
  grate(){
    return [
      B(-12,-12,0,24,24,1,0x1b231a,'stone'),
      B(-10,-9,1,20,2,1,0x63715f,'metal'),
      B(-10,-3,1,20,2,1,0x63715f,'metal'),
      B(-10,3,1,20,2,1,0x63715f,'metal'),
      B(-10,9,1,20,2,1,0x63715f,'metal'),
      B(-9,-10,1,2,20,1,0x63715f,'metal'),
      B(-3,-10,1,2,20,1,0x63715f,'metal'),
      B(3,-10,1,2,20,1,0x63715f,'metal'),
      B(9,-10,1,2,20,1,0x63715f,'metal'),
      B(-11,-11,1,22,22,1,0x7d8879,'metal',.2),
    ];
  },
  slime(variant){
    const p=sceneryBasePalette('slime',variant);
    return [
      B(-13,-8,0,26,16,1,p.main,'slime',.82),
      B(-7,-4,1,8,8,2,shadeColor(p.main,1.2),'slime',.75),
      B(4,-2,1,6,6,1,0xcdf57d,'slime',.55),
      B(-10,3,1,5,4,1,0xd6f79a,'slime',.42),
    ];
  },
  barrel(variant){
    const p=sceneryBasePalette('barrel',variant);
    return [
      B(-8,-8,0,16,16,14,shadeColor(p.main,.78),'stone'),
      B(-10,-10,3,20,20,8,shadeColor(p.main,.98),'stone'),
      B(-8,-8,14,16,16,2,shadeColor(p.main,1.2),'stone'),
      B(-3,-3,16,6,6,2,0xbdd15a,'slime'),
      B(-10,-1,3,20,2,8,shadeColor(p.main,.62),'stone'),
      B(-1,-10,3,2,20,8,shadeColor(p.main,.62),'stone'),
    ];
  },
  cloud(variant){
    const p=sceneryBasePalette('cloud',variant);
    return [
      B(-16,-8,0,12,10,5,p.main,'wool',.9),
      B(-7,-11,1,14,12,6,shadeColor(p.main,1.03),'wool',.92),
      B(4,-8,0,12,10,5,p.main,'wool',.9),
      B(-11,0,0,22,9,5,shadeColor(p.main,.97),'wool',.88),
    ];
  },
  rod(variant){
    const p=sceneryBasePalette('rod',variant);
    return [
      B(-5,-5,0,10,10,3,0x515a6a,'metal'),
      B(-1,-1,3,2,2,20,0xc8d5e5,'metal'),
      B(-2,-2,22,4,4,2,p.main,'spark'),
      B(-6,-1,14,5,2,1,shadeColor(p.main,1.1),'spark',.7),
      B(1,-1,14,5,2,1,shadeColor(p.main,1.1),'spark',.7),
    ];
  },
  swirl(){
    return [
      B(-2,-2,0,4,4,2,0xcfe4ff,'glass',.4),
      B(-12,-2,2,8,4,2,0xddeaff,'wool',.7),
      B(4,-2,4,8,4,2,0xcfe0ff,'wool',.7),
      B(-4,-10,6,8,4,2,0xe8f1ff,'wool',.68),
      B(-3,6,8,8,4,2,0xc7d8ff,'glass',.55),
      B(-1,-1,10,2,2,3,0xffffff,'spark',.72),
    ];
  },
  crack(){
    return [
      B(-16,-2,0,7,4,1,0x1d172a,'stone'),
      B(-9,-4,0,6,4,1,0x1d172a,'stone'),
      B(-3,-1,0,7,4,1,0x1d172a,'stone'),
      B(4,-4,0,6,4,1,0x1d172a,'stone'),
      B(10,-1,0,8,4,1,0x1d172a,'stone'),
      B(-10,-2,1,2,2,1,0xff9a5a,'fire',.32),
      B(3,-2,1,2,2,1,0xff9a5a,'fire',.28),
    ];
  },
};

/* 障碍物专用体素模型（占地与 config.js 的 OBSTACLE_KINDS 对齐：原点在占地中心，x 向右、y 向镜头）；
   床、纸箱、沙发、茶几、盆栽、灌木、假山石、倒木、大树、空调机、木箱、油桶、避雷针直接复用上面的装饰模型 */
const SCENERY_OBSTACLE_BUILDERS = {
  wardrobe(v){
    const c=[0x7a5233,0x8c6a45,0x5f6c7c,0x9a7c58][v];
    return [
      B(-14,-6,0,28,12,34,c,'wood'),
      B(-14,-6,34,28,12,2,shadeColor(c,1.18),'wood'),
      B(-1,6,2,2,1,31,shadeColor(c,.62),'wood'),
      B(-5,6,15,1,1,6,0xe8c27a,'metal'), B(3,6,15,1,1,6,0xe8c27a,'metal'),
      B(-13,6,1,12,1,2,shadeColor(c,.8),'wood'), B(1,6,1,12,1,2,shadeColor(c,.8),'wood'),
      B(-12,-5,4,10,10,24,shadeColor(c,1.08),'wood'),
      B(2,-5,4,10,10,24,shadeColor(c,.96),'wood'),
      B(-15,-7,32,30,14,2,shadeColor(c,1.24),'wood'),
    ];
  },
  books(v){
    const a=[[0xc0504d,0x4f81bd,0xe0b44a],[0x59a14f,0xb07aa1,0xf28e2b],[0x4e79a7,0xe15759,0xedc948],[0x76b7b2,0xff9da7,0x9c755f]][v];
    return [
      B(-7,-5,0,14,10,3,a[0],'wool'), B(-6,-4,3,12,9,3,a[1],'wool'), B(-5,-5,6,11,10,2,a[2],'wool'),
      B(-7,5,0,14,1,3,0xf1ead2,'bone'), B(-6,5,3,12,1,3,0xf1ead2,'bone'), B(-5,5,6,11,1,2,0xf1ead2,'bone'),
      B(-9,-7,0,4,4,4,a[2],'wood'), B(5,-7,0,4,4,5,a[1],'wood'),
      B(-1,-8,0,2,6,7,a[0],'wood'),
    ];
  },
  cabinet(v){
    const c=[0x6a5240,0x4f5560,0x8a6a48,0x3f4a58][v];
    return [
      B(-15,-6,0,30,12,14,c,'wood'),
      B(-15,-6,14,30,12,2,shadeColor(c,1.2),'wood'),
      B(-9,-2,16,18,2,12,0x1d2230,'metal'),
      B(-8,0,17,16,1,10,0x6ab0e8,'glass',.8),
      B(-12,6,3,10,1,8,shadeColor(c,.72),'wood'), B(2,6,3,10,1,8,shadeColor(c,.72),'wood'),
      B(-8,6,6,2,1,1,0xe8c27a,'metal'), B(6,6,6,2,1,1,0xe8c27a,'metal'),
      B(-15,-6,2,30,2,10,shadeColor(c,.86),'wood'),
      B(-14,5,15,28,1,2,0x2e3446,'metal'),
    ];
  },
  hedge(v){
    const c=[0x2f6a38,0x3b7a3c,0x28603a,0x4a7f3d][v];
    return [
      B(-15,-6,0,30,12,10,shadeColor(c,.85),'leaf'),
      B(-15,-5,10,13,10,4,c,'leaf'), B(1,-5,10,14,10,5,shadeColor(c,1.12),'leaf'),
      B(-8,-6,4,5,12,6,shadeColor(c,1.2),'leaf'),
      B(-11,6,6,2,1,2,0xff9ac2,'wool'), B(5,6,3,2,1,2,0xffe07f,'wool'),
      B(-12,-6,10,6,12,3,shadeColor(c,1.18),'leaf'),
      B(4,-6,11,7,12,3,shadeColor(c,.9),'leaf'),
    ];
  },
  bench(v){
    const c=[0x8a6a45,0x6f8a56,0x9a5a4a,0x5f78a0][v];
    return [
      B(-12,-5,6,24,10,2,c,'wood'),
      B(-12,-6,8,24,2,6,shadeColor(c,.88),'wood'),
      B(-11,-4,0,2,8,6,0x4a5260,'metal'), B(9,-4,0,2,8,6,0x4a5260,'metal'),
      B(-10,3,10,20,2,5,shadeColor(c,1.12),'wood'),
      B(-9,-5,9,2,10,1,shadeColor(c,.7),'wood'), B(7,-5,9,2,10,1,shadeColor(c,.7),'wood'),
    ];
  },
  stump(){
    return [
      B(-6,-6,0,12,12,9,0x6e4a2b,'wood'),
      B(-5,-5,9,10,10,1,0xc9a06a,'wood'),
      B(-3,-3,10,6,6,1,0xa87b46,'wood'),
      B(-1,-1,11,2,2,1,0x7a5530,'wood'),
      B(2,5,4,4,1,4,0x5c9a45,'leaf'),
      B(-5,-1,2,10,2,6,0x5b3c24,'wood'),
    ];
  },
  tank(){
    return [
      B(-8,-8,0,16,16,3,0x4a5260,'metal'),
      B(-10,-10,3,20,20,18,0x8f9aab,'metal'),
      B(-10,-10,10,20,20,2,0x5b6678,'metal'),
      B(-8,-8,21,16,16,3,0xaab4c4,'metal'),
      B(-3,-3,24,6,6,3,0x667085,'metal'),
      B(-12,-12,0,3,3,12,0x5c6678,'metal'), B(9,-12,0,3,3,12,0x5c6678,'metal'),
      B(-12,9,0,3,3,12,0x5c6678,'metal'), B(9,9,0,3,3,12,0x5c6678,'metal'),
      B(-14,-1,14,6,2,2,0x6cc3ff,'glass',.62),
    ];
  },
  railing(){
    return [
      B(-15,-6,0,30,12,3,0x8d96a6,'stone'),
      B(-15,-2,3,3,4,10,0x6d7587,'metal'), B(-2,-2,3,3,4,10,0x6d7587,'metal'), B(12,-2,3,3,4,10,0x6d7587,'metal'),
      B(-15,-1,11,30,2,2,0xb4bccb,'metal'), B(-15,-1,6,30,2,2,0xa7b0c0,'metal'),
    ];
  },
  brickwall(v){
    const c=[0x8a5a4a,0x7a6a5a,0x6f5a52,0x8f7358][v];
    return [
      B(-15,-6,0,30,12,24,c,'stone'),
      B(-15,6,8,30,1,1,shadeColor(c,.6),'stone'), B(-15,6,16,30,1,1,shadeColor(c,.6),'stone'),
      B(-15,-6,24,30,12,2,shadeColor(c,1.15),'stone'),
      B(-6,6,0,6,1,6,0x5c9a45,'leaf'),
      B(-12,-5,5,5,10,4,shadeColor(c,1.08),'stone'), B(3,-5,13,6,10,4,shadeColor(c,.92),'stone'),
    ];
  },
  pillar(){
    return [
      B(-5,-5,0,10,10,3,0x8c93a0,'stone'),
      B(-4,-4,3,8,8,34,0xa9afbb,'stone'),
      B(-5,-5,37,10,10,3,0x8c93a0,'stone'),
      B(-4,4,12,8,1,2,0x606876,'stone'),
      B(-6,-6,16,12,12,2,0x737b88,'stone'),
    ];
  },
  cumulus(v){
    const m=[0xf0f4ff,0xffffff,0xe6f0ff,0xf7efff][v];
    return [
      B(-15,-8,0,30,16,6,shadeColor(m,.94),'wool',.95),
      B(-12,-6,6,12,12,6,m,'wool',.95), B(0,-7,6,14,13,8,shadeColor(m,1.04),'wool',.95),
      B(-6,-4,12,10,9,3,shadeColor(m,1.08),'wool',.92),
      B(-18,-2,5,10,8,5,shadeColor(m,.98),'wool',.9),
      B(8,-1,4,10,8,5,shadeColor(m,1.06),'wool',.9),
    ];
  },
  crystal(v){
    const c=[0x8fb8ff,0xb48fff,0x7de8ff,0xffd08f][v];
    return [
      B(-6,-6,0,12,12,3,0x4a4a66,'stone'),
      B(-4,-4,3,8,8,16,c,'glass',.85),
      B(-3,-3,19,6,6,10,shadeColor(c,1.2),'spark',.9),
      B(-1,-1,29,2,2,5,0xffffff,'spark'),
      B(-9,-3,6,4,4,11,shadeColor(c,.92),'glass',.72),
      B(5,-1,8,3,3,9,shadeColor(c,1.08),'glass',.72),
    ];
  },
};

/* 黏滞地带：56×36 体素的贴地不规则水洼，按行拼出椭圆轮廓，使用时按 rx/28 缩放 */
const STICKY_STYLES = {
  glue:{main:0xe8c44a,hi:0xfff3a0,mat:'glass',a:.78},  spill:{main:0x7a4a2a,hi:0xf5e6c8,mat:'glass',a:.78},
  mud:{main:0x5a3d26,hi:0x7a5535,mat:'slime',a:.9},    bog:{main:0x3d5a3a,hi:0x7aa05a,mat:'slime',a:.88},
  mire:{main:0x4b3d27,hi:0x7d6a3a,mat:'slime',a:.9},   oil:{main:0x1c1c2a,hi:0x7a5ab0,mat:'glass',a:.88},
  sludge:{main:0x4a5a2a,hi:0x9bbd4a,mat:'slime',a:.88}, mist:{main:0xe6f0ff,hi:0xffffff,mat:'wool',a:.5},
};
function scenerySticky(kind,variant){
  const st=STICKY_STYLES[kind]||STICKY_STYLES.mud, boxes=[];
  for(let j=-17;j<17;j+=3){
    const t=(j+1.5)/18.5, hw=Math.round(28*Math.sqrt(Math.max(0,1-t*t))-sceneryHash(j,variant,kind.length)*3);
    if(hw<3) continue;
    boxes.push(B(-hw,j,0,hw*2,3,1,shadeColor(st.main,.92+sceneryHash(j,variant,7)*.16),st.mat,st.a));
  }
  for(let i=0;i<5;i++){
    const x=Math.round((sceneryHash(i,variant,11)-.5)*34), y=Math.round((sceneryHash(i,variant,13)-.5)*18);
    boxes.push(B(x-3,y,1,7,2,1,st.hi,st.mat,st.a*.7));
  }
  boxes.push(B(-2,-1,2,3,2,2,st.hi,st.mat,st.a*.55));
  return boxes;
}

function sceneryDecorEntry(d){
  const variant=sceneryVariant(d.v);
  const yaw=voxYaw(d.rot||0,SCENERY_DECOR_YAWS);
  const key='decor_'+d.kind+'#'+variant;
  const build=SCENERY_DECOR_BUILDERS[d.kind]||SCENERY_DECOR_BUILDERS.box;
  return voxTex(key,()=>build(variant),yaw,SCENERY_DECOR_YAWS,VOX.PX);
}
function sceneryDrawDecor(){
  const l=scene.layers.environment;
  const items=mapWorld.decor.slice().sort((a,b)=>a.y-b.y);
  for(const d of items){
    if(!inViewport(d,100)) continue;
    const entry=sceneryDecorEntry(d);
    voxDraw(l,entry,d.x,d.y,SCENERY_DECOR_UNIT*(d.s||1));
    sceneryDrawDecorFx(l,d);
  }
}

function sceneryFxFrac(v){ return v-Math.floor(v); }
function sceneryFxPhase(x,y,seed=0){ return x*.013+y*.017+seed*1.73; }
function sceneryFxBlock(l,x,y,size,color,alpha,mat='stone',blend){
  if(alpha<=.02||size<=1||BLK.cells>BLK.budget-140) return;
  blk(l,x,y,size,color,alpha,mat,blend);
}
function sceneryFxTile(l,mat,x,y,size,color,alpha=1,blend){
  if(alpha<=.02||size<=1||BLK.cells>BLK.budget-140) return;
  putBlock(l,'tile',mat,x,y,size,color,alpha,blend);
}
function sceneryDrawDecorFx(l,d){
  if(BLK.cells>BLK.budget-160) return;
  const p=sceneryFxPhase(d.x,d.y,d.kind.length), sway=Math.sin(FX.t*1.7+p), bob=Math.sin(FX.t*1.3+p*1.7);
  switch(d.kind){
    case 'flower':
      sceneryFxBlock(l,d.x-4,d.y-12+sway*2,4,0xfff2c8,.36,'leaf');
      sceneryFxBlock(l,d.x+3,d.y-15-sway*1.6,4,0xffb7d0,.42,'wool');
      sceneryFxBlock(l,d.x+10-(sceneryFxFrac(FX.t*.18+p*.11))*18,d.y-18+sceneryFxFrac(FX.t*.18+p*.11)*10,4,0xffe7f0,.3,'wool');
      break;
    case 'puddle':
      sceneryFxTile(l,'glass',d.x,d.y+2,18,0xdff8ff,.14);
      sceneryFxBlock(l,d.x+5*Math.sin(FX.t*1.9+p),d.y-1+bob*1.5,4,0xffffff,.24,'glass','add');
      break;
    case 'reed':
      sceneryFxBlock(l,d.x-6+sway*3,d.y-22,4,0x8ec86a,.34,'leaf');
      sceneryFxBlock(l,d.x+2-sway*2.4,d.y-24,4,0xa2d377,.32,'leaf');
      break;
    case 'lily':
      sceneryFxTile(l,'glass',d.x,d.y+3,16,0xd8fbff,.1);
      sceneryFxBlock(l,d.x+4,d.y-3+bob*1.2,4,0xffffff,.26,'bone','add');
      break;
    case 'pond':
      sceneryFxTile(l,'glass',d.x,d.y+2,24,0xdff8ff,.12);
      sceneryFxBlock(l,d.x-10+sway*2,d.y-4,4,0xc7ff8a,.22,'leaf');
      sceneryFxBlock(l,d.x+9-sway*2,d.y-1,4,0xffffff,.2,'glass','add');
      break;
    case 'mushroom':
      for(let i=0;i<2;i++){
        const t=sceneryFxFrac(FX.t*.18+p*.19+i*.37);
        sceneryFxBlock(l,d.x-5+i*7+t*4,d.y-18-t*15,4,0xf8f3dd,.24*(1-t),'wool');
      }
      break;
    case 'grate':
      for(let i=0;i<2;i++){
        const t=sceneryFxFrac(FX.t*.16+p*.13+i*.41);
        sceneryFxBlock(l,d.x-4+i*8,d.y-6-t*12,5,0xd8e4d7,.16*(1-t),'wool');
      }
      break;
    case 'slime':
      sceneryFxTile(l,'slime',d.x,d.y+2,18,0xcaf572,.1);
      sceneryFxBlock(l,d.x-3+sway*2,d.y-2+bob,5,0xdff78a,.26,'slime');
      break;
    case 'swirl':
      for(let i=0;i<3;i++){
        const a=FX.t*1.8+p+i*TAU/3;
        sceneryFxBlock(l,d.x+Math.cos(a)*10,d.y-8+Math.sin(a)*5,4,0xe9f3ff,.24,'wool');
      }
      break;
    case 'crack':
      sceneryFxBlock(l,d.x-7,d.y-1,4,0xffc882,.28,'fire','add');
      sceneryFxBlock(l,d.x+5,d.y-3+bob,4,0xffffff,.18,'spark','add');
      break;
  }
}

/* 体素模型的 x 轴在 yaw=1（n=4）时朝屏幕左右、y 轴朝向镜头，与 OBSTACLE_KINDS 的 w×d 占地一致；rot=1 的物件转 90°（yaw=0） */
function sceneryObstacleEntry(o){
  const variant=sceneryVariant(o.v), rot=o.rot?0:1;
  const build=SCENERY_OBSTACLE_BUILDERS[o.kind]||SCENERY_DECOR_BUILDERS[o.kind]||SCENERY_DECOR_BUILDERS.box;
  return voxTex('obs_'+o.kind+'#'+variant,()=>build(variant),rot,4,VOX.PX);
}
/* 障碍物辨识：实心障碍带红色发光描边——模型外侧一圈柔和的红色外发光（叠加混合，随时间轻微呼吸），
   模型边缘内侧再叠一层红色内发光，不画实线轮廓；脚下再铺一块泛红的判定范围底板
   （矩形 / 椭圆就是真实的碰撞范围），让玩家一眼分得清“哪里走不过去”。 */
const OBSTACLE_LOOK={ glow:0xff3b30, outerPx:10, outerBlur:4, outerAlpha:.8, innerBlur:4, innerAlpha:.9, pulse:.12,
  ground:0xff3b30, groundAlpha:.14, borderAlpha:.3, border:3 };
/* 内发光：取模型 alpha 的“贴边一圈”——rim = alpha × (1 − 模糊后的 alpha)，越靠近边缘越亮、向内迅速衰减，
   烘成纯红贴图。滤镜的擦除混合在这里不可靠，所以用 CPU 做一次（每个模型只做一次）：读回像素 → 两遍盒式模糊 → 写成新贴图。 */
function sceneryInnerRim(tex,radius){
  const src=app.renderer.extract.canvas(tex), w=src.width, h=src.height;
  const ctx=src.getContext('2d'), img=ctx.getImageData(0,0,w,h), d=img.data;
  const a=new Float32Array(w*h), tmp=new Float32Array(w*h), blur=new Float32Array(w*h);
  for(let i=0;i<w*h;i++) a[i]=d[i*4+3]/255;
  const r=Math.max(1,Math.round(radius*2)), win=r*2+1;
  const pass=(from,to,horizontal)=>{
    const len=horizontal?w:h, lines=horizontal?h:w;
    for(let line=0;line<lines;line++){
      const at=k=>horizontal?line*w+k:k*w+line;
      let sum=0;
      for(let k=-r;k<=r;k++) sum+=from[at(Math.min(len-1,Math.max(0,k)))];
      for(let k=0;k<len;k++){
        to[at(k)]=sum/win;
        sum+=from[at(Math.min(len-1,k+r+1))]-from[at(Math.max(0,k-r))];
      }
    }
  };
  pass(a,tmp,true); pass(tmp,blur,false); pass(blur,tmp,true); pass(tmp,blur,false);
  const c=OBSTACLE_LOOK.glow, R=c>>16&255, G=c>>8&255, B=c&255, out=new ImageData(w,h);
  for(let i=0;i<w*h;i++){
    const rim=Math.min(1,a[i]*(1-blur[i])*2.2), o=i*4;
    out.data[o]=R; out.data[o+1]=G; out.data[o+2]=B; out.data[o+3]=Math.round(rim*255);
  }
  const canvas=document.createElement('canvas'); canvas.width=w; canvas.height=h;
  canvas.getContext('2d').putImageData(out,0,0);
  return new PIXI.Texture({source:new PIXI.CanvasSource({resource:canvas,resolution:tex.source.resolution})});
}
/* 把体素贴图烘成两张发光贴图：外发光（纯红剪影模糊后外扩）与内发光（贴边一圈）。
   每个模型只烘一次，随模型贴图一起缓存与销毁。 */
function sceneryObstacleGlow(e){
  if(e.glow!==undefined) return e.glow;
  e.glow=null;
  if(typeof PIXI.ColorMatrixFilter!=='function'||typeof PIXI.BlurFilter!=='function') return null;
  const L=OBSTACLE_LOOK, c=L.glow, pad=L.outerPx;
  const blurred=()=>{
    const sp=new PIXI.Sprite(e.tex), cm=new PIXI.ColorMatrixFilter();
    cm.matrix=[0,0,0,0,(c>>16&255)/255, 0,0,0,0,(c>>8&255)/255, 0,0,0,0,(c&255)/255, 0,0,0,1,0];
    sp.filters=[cm,new PIXI.BlurFilter({strength:L.outerBlur,quality:3})]; return sp;
  };
  const box=new PIXI.Container(); box.addChild(blurred(),blurred());
  const outer=app.renderer.generateTexture({target:box,frame:new PIXI.Rectangle(-pad,-pad,e.w+pad*2,e.h+pad*2),resolution:2});
  box.destroy({children:true});
  const inner=sceneryInnerRim(e.tex,L.innerBlur);
  e.glow={outer,inner,
    outerEntry:{tex:outer,ax:(e.ax*e.w+pad)/(e.w+pad*2),ay:(e.ay*e.h+pad)/(e.h+pad*2),px:e.px},
    innerEntry:{tex:inner,ax:e.ax,ay:e.ay,px:e.px}};
  return e.glow;
}
/* 贴地的部分：黏滞地带、所有实心障碍的落地阴影与泛红的判定范围 */
function sceneryDrawObstacleGround(l){
  if(!obstaclePhase()) return;
  for(const p of mapWorld.patches){
    if(!inViewport(p,p.rx+40)) continue;
    const variant=sceneryVariant(p.v);
    const e=voxTex('sticky_'+p.kind+'#'+variant,()=>scenerySticky(p.kind,variant),1,4,VOX.PX);
    voxDraw(l,e,p.x,p.y,p.rx/28);
    const st=STICKY_STYLES[p.kind]||STICKY_STYLES.mud, pulse=.45+.55*Math.sin(FX.t*2.2+sceneryFxPhase(p.x,p.y,variant));
    sceneryFxTile(l,st.mat,p.x+p.rx*.18*Math.sin(FX.t*.7+p.x*.01),p.y-p.hy*.12,Math.max(14,p.rx*.26),st.hi,st.a*.12*pulse,st.mat==='glass'?'add':undefined);
    for(let i=0;i<2;i++){
      const t=sceneryFxFrac(FX.t*.16+sceneryHash((p.x|0)+i,(p.y|0),variant)*1.7+i*.29);
      const bx=p.x+(i?-.32:.24)*p.rx+(i?1:-1)*Math.sin(FX.t*1.6+p.x*.01+i)*6;
      const by=p.y+p.hy*.18-t*p.hy*.62;
      sceneryFxBlock(l,bx,by,6-i,st.hi,(st.a*.38)*(1-t),st.mat,st.mat==='glass'?'add':undefined);
      if(st.mat!=='glass') sceneryFxBlock(l,bx+1,by-1,3,0xffffff,.16*(1-t),'bone','add');
    }
  }
  const L=OBSTACLE_LOOK;
  for(const o of mapWorld.solids){
    if(!inViewport(o,170)) continue;
    const vy=o.shape==='circle'?o.r*OBSTACLE.depthK:o.hy;
    plate(l,o.x+4,o.y+vy*.25+3,o.hx*2+10,vy*2+6,BLK.ink,.26);
    if(o.shape==='circle'){
      const rows=9;
      for(let i=0;i<rows;i++){
        const t=(i+.5)/rows*2-1, half=o.r*Math.sqrt(1-t*t);
        plate(l,o.x,o.y+t*vy,half*2,vy*2/rows+.5,L.ground,L.groundAlpha+.08,'add');
      }
    }else{
      plate(l,o.x,o.y,o.hx*2,o.hy*2,L.ground,L.groundAlpha,'add');
      const b=L.border;
      plate(l,o.x,o.y-o.hy+b/2,o.hx*2,b,L.ground,L.borderAlpha,'add');
      plate(l,o.x,o.y+o.hy-b/2,o.hx*2,b,L.ground,L.borderAlpha,'add');
      plate(l,o.x-o.hx+b/2,o.y,b,o.hy*2,L.ground,L.borderAlpha,'add');
      plate(l,o.x+o.hx-b/2,o.y,b,o.hy*2,L.ground,L.borderAlpha,'add');
    }
  }
}
function sceneryDrawSolidFx(l,o,u){
  if(BLK.cells>BLK.budget-180) return;
  const phase=sceneryFxPhase(o.x,o.y,o.kind.length), bob=Math.sin(FX.t*1.5+phase), top=o.y-u*7.2;
  switch(o.kind){
    case 'bed':
      sceneryFxTile(l,'glass',o.x+o.hx*.34,top+10,14,0xffd7a0,.12,'add');
      sceneryFxBlock(l,o.x+o.hx*.34+bob*2,top+3,6,0xfff0bf,.38,'spark','add');
      sceneryFxBlock(l,o.x+o.hx*.24-bob*1.6,top+8,4,0xffddb5,.22,'wool');
      break;
    case 'books':
      sceneryFxBlock(l,o.x-8,top+6,4,0xffd36d,.28,'wood');
      sceneryFxBlock(l,o.x+4,top+2,4,0xa9d7ff,.24,'glass','add');
      break;
    case 'cabinet':{
      sceneryFxTile(l,'glass',o.x,o.y-u*4.2,18,0x7fc6ff,.16,'add');
      const n=Math.floor(FX.t*10+phase*3)%4;
      for(let i=0;i<3;i++) sceneryFxBlock(l,o.x-6+i*6,o.y-u*4.4+((i+n)%2?2:0),4,(i+n)%2?0xffffff:0x8ed4ff,.26,'glass','add');
      break;
    }
    case 'hedge':
    case 'bush':
    case 'tree':
    case 'plant':
      sceneryFxBlock(l,o.x-8+bob*3,top+6,4,0x9bdd74,.26,'leaf');
      sceneryFxBlock(l,o.x+6-bob*2,top+2,4,0xffd8e3,.22,'wool');
      break;
    case 'log':
    case 'stump':
      sceneryFxBlock(l,o.x+8+bob*2,top+10,4,0x8cc85a,.24,'leaf');
      break;
    case 'ac':
      for(let i=0;i<3;i++){
        const t=sceneryFxFrac(FX.t*.22+phase*.09+i*.22);
        sceneryFxBlock(l,o.x+12+t*16,o.y-u*2.8-t*5,5-i*.4,0xcff4ff,.22*(1-t),'glass','add');
      }
      break;
    case 'tank':
      for(let i=0;i<2;i++){
        const t=sceneryFxFrac(FX.t*.18+phase*.07+i*.36);
        sceneryFxBlock(l,o.x-4+i*8,o.y-u*6.8-t*16,6-i,0xdfe8f4,.18*(1-t),'wool');
      }
      break;
    case 'barrel':
      sceneryFxTile(l,'slime',o.x,o.y+2,16,0xb7db54,.1);
      sceneryFxBlock(l,o.x+bob*3,o.y-u*3.1+Math.sin(FX.t*2.8+phase)*2,5,0xdff67a,.24,'slime');
      break;
    case 'brickwall':
    case 'pillar':{
      const t=sceneryFxFrac(FX.t*.2+phase*.05);
      sceneryFxBlock(l,o.x+3,o.y-u*2.5+t*8,4,0xcfe0e4,.18*(1-t),'glass','add');
      sceneryFxBlock(l,o.x-5,o.y-u*1.4-t*12,5,0xdfe4d5,.14*(1-t),'wool');
      break;
    }
    case 'cumulus':
      sceneryFxBlock(l,o.x-10+bob*4,top+9,6,0xf7fbff,.2,'wool');
      sceneryFxBlock(l,o.x+8-bob*3,top+5,5,0xeaf2ff,.2,'wool');
      break;
    case 'rod':
    case 'crystal':
      sceneryFxBlock(l,o.x,o.y-u*6.5+Math.sin(FX.t*8+phase)*2,5,0xffffff,.3,'spark','add');
      sceneryFxBlock(l,o.x-5,o.y-u*4.6,4,0x9fd2ff,.22,'spark','add');
      sceneryFxTile(l,'spark',o.x,o.y-u*3.2,12,0xcfe4ff,.12,'add');
      break;
  }
}
/* 实心障碍本体：与蚊子一起按 y 排序绘制：外发光 → 模型 → 内发光。
   在主角前方（更靠下）的障碍物由 front 图层盖在主角之上，始终不透明。 */
function sceneryDrawSolid(l,o){
  const e=sceneryObstacleEntry(o), u=OBSTACLE_KINDS[o.kind].u, gl=sceneryObstacleGlow(e), L=OBSTACLE_LOOK;
  const pulse=1+Math.sin(FX.t*2.4+o.x*.01)*L.pulse;
  if(gl) voxDraw(l,gl.outerEntry,o.x,o.y,u,0xffffff,L.outerAlpha*pulse,false,'add');
  voxDraw(l,e,o.x,o.y,u);
  if(gl) voxDraw(l,gl.innerEntry,o.x,o.y,u,0xffffff,L.innerAlpha*pulse,false,'add');
  sceneryDrawSolidFx(l,o,u);
}
function sceneryDrawSolidsFront(){
  if(!obstaclePhase()) return;
  const l=scene.layers.front, list=[];
  for(const o of mapWorld.solids) if(o.y>player.y&&inViewport(o,170)) list.push(o);
  list.sort((a,b)=>a.y-b.y);
  for(const o of list) sceneryDrawSolid(l,o);
}

function sceneryLampEntry(state,frame){
  const active=state==='working', cool=state==='cooldown';
  return voxTex('facility_lamp#'+state+'_'+frame,()=>[
    B(-5,-5,0,10,10,2,0x3f4958,'metal'),
    B(-3,-3,2,6,6,3,0x586474,'metal'),
    B(-1,-1,5,2,2,12,0xa3aebe,'metal'),
    B(-5,-5,17,10,10,2,0xcfd6df,'metal'),
    B(-4,-4,10,8,8,7,active?0xa9e8ff:(cool?0xffa67f:0x79b6d2),'glass',active?.8:(cool?.72:.55)),
    B(-3,-1,11+frame%2,6,2,4,active?0xffe783:(cool?0xff7f5a:0xb2d7e6),'spark',active?1:(cool?.72:.4)),
    B(-1,-3,11+(frame+1)%2,2,6,4,active?0xffe783:(cool?0xff7f5a:0xb2d7e6),'spark',active?1:(cool?.72:.4)),
    B(-2,-2,19,4,4,2,active?0xffffff:(cool?0xffc1aa:0xd8f0ff),active?'spark':'glass',active?.9:(cool?.55:.42)),
  ],0,1,VOX.PX);
}
function sceneryFanBladeBoxes(frame){
  switch(frame%6){
    case 0: return [B(-11,-1,12,9,2,1,0xd8e2f2,'metal'),B(2,-1,12,9,2,1,0xd8e2f2,'metal'),B(-1,-11,12,2,9,1,0xd8e2f2,'metal'),B(-1,2,12,2,9,1,0xd8e2f2,'metal')];
    case 1: return [B(-10,-4,12,8,2,1,0xd8e2f2,'metal'),B(2,2,12,8,2,1,0xd8e2f2,'metal'),B(-4,2,12,2,8,1,0xd8e2f2,'metal'),B(2,-10,12,2,8,1,0xd8e2f2,'metal')];
    case 2: return [B(-1,-12,12,2,10,1,0xd8e2f2,'metal'),B(-1,2,12,2,10,1,0xd8e2f2,'metal'),B(-8,-1,12,6,2,1,0xd8e2f2,'metal'),B(2,-1,12,6,2,1,0xd8e2f2,'metal')];
    case 3: return [B(-10,2,12,8,2,1,0xd8e2f2,'metal'),B(2,-4,12,8,2,1,0xd8e2f2,'metal'),B(-4,-10,12,2,8,1,0xd8e2f2,'metal'),B(2,2,12,2,8,1,0xd8e2f2,'metal')];
    case 4: return [B(-9,-2,12,7,2,1,0xd8e2f2,'metal'),B(2,-2,12,7,2,1,0xd8e2f2,'metal'),B(-2,-9,12,2,7,1,0xd8e2f2,'metal'),B(-2,2,12,2,7,1,0xd8e2f2,'metal')];
    default:return [B(-8,-3,12,6,2,1,0xd8e2f2,'metal'),B(2,1,12,6,2,1,0xd8e2f2,'metal'),B(-3,2,12,2,6,1,0xd8e2f2,'metal'),B(1,-8,12,2,6,1,0xd8e2f2,'metal')];
  }
}
function sceneryFanEntry(state,angle,frame){
  const active=state==='working', cool=state==='cooldown';
  const yaw=voxYaw(angle||0,SCENERY_DECOR_YAWS);
  return voxTex('facility_fan#'+state+'_'+frame,()=>[
    B(-7,-7,0,14,14,2,0x465064,'metal'),
    B(-3,-3,2,6,6,5,0x667285,'metal'),
    B(-2,-2,7,4,4,5,active?0xa8dcff:(cool?0xffb188:0x8795aa),active?'glass':'metal',active?.88:1),
    B(-10,-10,11,20,20,2,active?0xbad7ff:(cool?0xffb28a:0x778399),active?'glass':'metal',active?.4:(cool?.35:.28)),
    B(-12,-1,11,24,2,1,active?0xb9efff:(cool?0xff9a66:0x8d9ab0),active?'glass':'metal',active?.4:(cool?.36:.35)),
    B(-1,-12,11,2,24,1,active?0xb9efff:(cool?0xff9a66:0x8d9ab0),active?'glass':'metal',active?.4:(cool?.36:.35)),
  ].concat(sceneryFanBladeBoxes(frame)),yaw,SCENERY_DECOR_YAWS,VOX.PX);
}

function sceneryFacilityStatus(f,active){
  if(f.state==='ready') return f.armed?'驻留 1 秒启动':'离圈后可再次操作';
  return (active?'工作 ':'冷却 ')+Math.ceil(f.remaining)+'s';
}
function drawEnvironment(){
  if(game.state==='menu') return;
  const l=scene.layers.environment, g=l.graphics;
  sceneryDrawObstacleGround(l);
  sceneryDrawDecor();
  for(const f of mapWorld.facilities){
    const margin=f.kind==='lamp'?FACILITY.lamp.radius:FACILITY.fan.length;
    if(!inViewport(f,margin)) continue;
    const active=f.state==='working';
    const cool=f.state==='cooldown';
    const col=f.kind==='lamp'?(active?0xffe066:(cool?0xff9560:0x8fdcff)):(active?0x8fdcff:(cool?0xffab72:0xa8c8df));
    if(f.kind==='lamp'){
      penMat(g,active?'spark':(cool?'fire':'glass'),active?'add':undefined);
      g.circle(f.x,f.y,FACILITY.lamp.radius).fill({color:col,alpha:active?.04:(cool?.022:.012)});
      penMat(g,active?'spark':(cool?'fire':'glass'),active?'add':undefined);
      g.circle(f.x,f.y,FACILITY.lamp.radius).stroke({color:col,width:8,alpha:active?.32:(cool?.2:.12)});
      penMat(g,'glass');
      g.circle(f.x,f.y,f.control).stroke({color:0x8bc7ff,width:6,alpha:.32});
      if(f.progress>0){
        penMat(g,'spark','add');
        g.circle(f.x,f.y,f.control*(f.progress/FACILITY.dwell)).stroke({color:0xffffff,width:8,alpha:.3});
      }
      const frame=active?Math.floor(FX.t*9)%3:(cool?Math.floor(FX.t*5)%2:Math.floor(FX.t*2)%2);
      const lamp=sceneryLampEntry(f.state,frame);
      voxDraw(l,lamp,f.x,f.y+2,SCENERY_DECOR_UNIT*1.35);
      if(active){
        glow(l,f.x,f.y-6,f.r*3.5,col,.48+Math.sin(FX.t*12)*.12);
        for(let i=0;i<3;i++){
          const a=FX.t*2.6+i*TAU/3+f.x*.01, r=18+i*4;
          sceneryFxBlock(l,f.x+Math.cos(a)*r,f.y-16+Math.sin(a*.8)*6,5-i*.6,i===1?0xffffff:0xffe9a6,.28+.1*Math.sin(a*2),'spark','add');
        }
      }else if(cool){
        for(let i=0;i<2;i++){
          const t=sceneryFxFrac(FX.t*.18+f.x*.003+i*.37);
          sceneryFxBlock(l,f.x-4+i*8,f.y-18-t*16,6-i,0xffc6a8,.2*(1-t),'wool');
        }
      }else{
        sceneryFxBlock(l,f.x,f.y-14+Math.sin(FX.t*3+f.x*.01)*2,4,0xdff6ff,.24,'glass','add');
      }
    }else{
      const c=Math.cos(f.angle),s=Math.sin(f.angle),w=FACILITY.fan.halfWidth,len=FACILITY.fan.length;
      const coords=[f.x-s*w,f.y+c*w,f.x+c*len-s*w,f.y+s*len+c*w,f.x+c*len+s*w,f.y+s*len-c*w,f.x+s*w,f.y-c*w];
      penMat(g,active?'glass':(cool?'fire':'glass'));
      g.poly(coords).fill({color:col,alpha:active?.05:(cool?.026:.015)}).stroke({color:col,width:6,alpha:active?.28:(cool?.2:.14)});
      penMat(g,'glass');
      g.circle(f.x,f.y,f.control).stroke({color:0x8bc7ff,width:6,alpha:.32});
      if(f.progress>0){
        penMat(g,'spark','add');
        g.circle(f.x,f.y,f.control*(f.progress/FACILITY.dwell)).stroke({color:0xffffff,width:8,alpha:.3});
      }
      const frame=active?Math.floor(FX.t*11)%6:(cool?Math.floor(FX.t*4)%6:0);
      voxDraw(l,sceneryFanEntry(f.state,f.angle,frame),f.x,f.y+2,SCENERY_DECOR_UNIT*1.28);
      penMat(g,active?'spark':(cool?'fire':'glass'),active?'add':undefined);
      for(let i=0;i<3;i++){
        const d=60+i*72+(active?(FX.t*46)%40:(cool?(FX.t*18)%16:0)), x=f.x+c*d, y=f.y+s*d;
        g.moveTo(x-c*14-s*10,y-s*14+c*10).lineTo(x,y).stroke({color:col,width:4,alpha:active?.58:(cool?.32:.2)});
        g.moveTo(x-c*14+s*10,y-s*14-c*10).lineTo(x,y).stroke({color:col,width:4,alpha:active?.58:(cool?.32:.2)});
        sceneryFxBlock(l,x-c*6,y-s*6,4,active?0xffffff:col,active?.22:(cool?.16:.1),active?'glass':'metal',active?'add':undefined);
      }
      if(active){
        for(let i=0;i<3;i++){
          const t=sceneryFxFrac(FX.t*.22+f.x*.002+i*.21);
          sceneryFxBlock(l,f.x+c*(48+t*len*.72)+s*(i-1)*9,f.y+s*(48+t*len*.72)-c*(i-1)*9,5-i*.6,0xeaffff,.2*(1-t),'glass','add');
        }
      }else if(cool){
        for(let i=0;i<2;i++){
          const t=sceneryFxFrac(FX.t*.16+f.y*.003+i*.31);
          sceneryFxBlock(l,f.x-3+i*6,f.y-10-t*12,5-i,0xffc39b,.18*(1-t),'wool');
        }
      }
    }
    label(l,(f.kind==='lamp'?'灭蚊灯':'风扇')+' · '+sceneryFacilityStatus(f,active),f.x,f.y-62,11,(active||cool)?col:0xc8d8e2,.92);
  }
}

function sceneryStamp(l,mat,x,y,size,color,alpha=1,blend){
  putBlock(l,'tile',mat,x,y,size,color,alpha,blend);
}
function sceneryDecalBlocks(l,d,kind,color,alpha){
  const r=d.r||18, seed=((d.x*31+d.y*17+r*13)|0);
  if(kind==='blood'){
    for(let i=0;i<9;i++){
      const a=(i/9)*TAU+sceneryHash(seed,i,1)*.9, rr=r*(i?(.28+.72*sceneryHash(seed,i,2)):.05);
      sceneryStamp(l,'slime',d.x+Math.cos(a)*rr,d.y+Math.sin(a)*rr,Math.max(6,r*(i?(.18+.06*(i%3)):.3)),color,alpha*(i?(.45+.18*sceneryHash(seed,i,3)): .82));
    }
  }else if(kind==='scorch'){
    for(let i=0;i<8;i++){
      const a=i*TAU/8+sceneryHash(seed,i,4)*.6, rr=r*(.28+.55*sceneryHash(seed,i,5));
      sceneryStamp(l,'stone',d.x+Math.cos(a)*rr,d.y+Math.sin(a)*rr,Math.max(6,r*.26),0x1a1217,alpha*.42);
    }
    sceneryStamp(l,'stone',d.x,d.y,Math.max(8,r*.5),0x24191e,alpha*.5);
  }else if(kind==='crater'){
    for(let i=0;i<10;i++){
      const a=i*TAU/10, rr=r*(.72+.12*(i%2));
      sceneryStamp(l,'stone',d.x+Math.cos(a)*rr,d.y+Math.sin(a)*rr,Math.max(6,r*.24),0x2a2022,alpha*.48);
    }
    sceneryStamp(l,'stone',d.x,d.y,Math.max(10,r*.55),0x120d11,alpha*.55);
  }else{
    for(let i=0;i<6;i++){
      const a=i*TAU/6+sceneryHash(seed,i,6), rr=r*(.18+.6*sceneryHash(seed,i,7));
      sceneryStamp(l,'glass',d.x+Math.cos(a)*rr,d.y+Math.sin(a)*rr,Math.max(6,r*.22),color,alpha*.24);
    }
    sceneryStamp(l,'spark',d.x,d.y,Math.max(7,r*.28),color,alpha*.32,'add');
  }
}
function sceneryCrackBlocks(l,c){
  const alpha=Math.min(1,c.life/4)*.8;
  for(let i=1;i<c.pts.length;i++){
    const p=c.pts[i-1],q=c.pts[i], dx=q.x-p.x, dy=q.y-p.y, len=Math.max(1,Math.hypot(dx,dy));
    const step=12;
    for(let k=0;k<=len;k+=step){
      const t=k/len, x=p.x+dx*t, y=p.y+dy*t;
      sceneryStamp(l,'stone',x,y,10-(i>2?1:0),0x130f18,alpha*.7);
      if((k/step+i)%3===0) sceneryStamp(l,'fire',x+((i&1)?2:-2),y,6,0xff9a5a,alpha*.18*Math.min(1,c.life/c.max*3),'add');
    }
  }
}
function sceneryDrawWorldBounds(g){
  if(game.state==='menu') return;
  const b=viewportBounds(40), m=36;
  const top=Math.max(0,b.top-20), left=Math.max(0,b.left-20);
  const height=Math.max(0,Math.min(WORLD.height,b.bottom+20)-top);
  const width=Math.max(0,Math.min(WORLD.width,b.right+20)-left);
  if(b.left<m){
    penMat(g,'stone'); g.rect(0,top,m,height).fill({color:0x53616e,alpha:.26});
    penMat(g,'metal'); g.rect(m-10,top,10,height).fill({color:0x8895a3,alpha:.22});
  }
  if(b.right>WORLD.width-m){
    penMat(g,'stone'); g.rect(WORLD.width-m,top,m,height).fill({color:0x53616e,alpha:.26});
    penMat(g,'metal'); g.rect(WORLD.width-m,top,10,height).fill({color:0x8895a3,alpha:.22});
  }
  if(b.top<m){
    penMat(g,'stone'); g.rect(left,0,width,m).fill({color:0x53616e,alpha:.24});
    penMat(g,'metal'); g.rect(left,m-10,width,10).fill({color:0x8895a3,alpha:.2});
  }
  if(b.bottom>WORLD.height-m){
    penMat(g,'stone'); g.rect(left,WORLD.height-m,width,m).fill({color:0x53616e,alpha:.24});
    penMat(g,'metal'); g.rect(left,WORLD.height-m,width,10).fill({color:0x8895a3,alpha:.2});
  }
}
function drawGround(){
  const ground=scene.ground, theme=currentScene(), texture=scene.textures['ground_'+theme.id];
  if(ground.texture!==texture) ground.texture=texture;
  ground.position.set(view.x-40,view.y-40);
  ground.width=W+80; ground.height=H+80;
  ground.tilePosition.set(-view.x+40,-view.y+40);

  const l=scene.layers.decals, g=l.graphics;
  sceneryDrawWorldBounds(g);
  if(game.state!=='menu'){
    const b=viewportBounds();
    for(let x=Math.ceil(b.left/1000)*1000;!game.arena&&x<b.right;x+=1000){
      for(let y=Math.ceil(b.top/1000)*1000;y<b.bottom;y+=1000){
        label(l,`${x} · ${y}`,x,y,14,mixColor(theme.line,0xcfd8dc,.45),.32);
      }
    }
  }
  for(const d of FX.decals){
    if(!inViewport(d,d.r)) continue;
    const alpha=d.alpha*Math.min(1,d.life/8);
    const kind=d.kind==='blood'||d.kind==='scorch'||d.kind==='crater'?d.kind:'other';
    sceneryDecalBlocks(l,d,kind,d.color,alpha);
  }
  for(const c of FX.cracks) if(c.pts.some(p=>inViewport(p,80))) sceneryCrackBlocks(l,c);
}

function buildGroundTextures(){
  for(const theme of SCENES){
    const builder=sceneryGroundBuilders[theme.id]||sceneryGroundBuilders.bedroom;
    const target=builder(theme);
    scene.textures['ground_'+theme.id]=app.renderer.generateTexture({
      target,
      frame:new PIXI.Rectangle(0,0,SCENERY_GROUND_SIZE,SCENERY_GROUND_SIZE),
      resolution:2,
      antialias:false,
    });
    target.destroy({children:true});
  }
}
