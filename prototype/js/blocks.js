'use strict';
/* 方块风渲染套件：整个游戏的“美术”都由这里的代码生成，不读取任何图片文件。
   视觉语言：一切都是方块（体素）。方块有三个可见面（顶面最亮、正面次之、右侧面最暗）与深紫色描边，
   不同道具/角色/特效用不同“材质”的方块来区分气质（见 BLOCK_MATS）。

   本文件提供四类能力（其余绘制文件都只调用这里的接口）：
   1. 颜色：hex / mixColor / shadeColor
   2. 材质方块贴图：scene.textures['cube_<材质>'] / ['tile_<材质>']（buildBlockTextures 在渲染器就绪后生成）
   3. 方块画笔 BlockPen：layer.graphics 就是它，保留了 circle/ellipse/poly/rect/moveTo/lineTo/arc/fill/stroke 的写法，
      但所有图形都会被栅格化成世界网格上的方块（圆变成阶梯圆、线变成方块链、多边形变成方块填充）
   4. 体素模型 voxTex / voxDraw：用长方体列表描述一个模型，按朝向烘焙成带三面光影的贴图，再当精灵绘制

   体素模型格式：box = [x, y, z, w, d, h, color, mat?, alpha?]
     x 向模型右侧，y 向模型正前方，z 向上；(x,y,z) 是长方体最小角，(w,d,h) 是尺寸，单位 = 1 个体素；
     模型原点在脚底中心。朝向 phi（屏幕角度，0=朝右，π/2=朝向镜头/屏幕下方，-π/2=背对镜头）。 */

const BLK = { cells:0, budget:7000, ink:0x1b1230 };

/* ---------- 颜色 ---------- */
const _hexCache = new Map();
function hex(c){
  if(typeof c==='number') return c;
  let v=_hexCache.get(c);
  if(v!==undefined) return v;
  let s=String(c); if(s[0]==='#') s=s.slice(1);
  if(s.length===3) s=s[0]+s[0]+s[1]+s[1]+s[2]+s[2];
  v=parseInt(s.slice(0,6),16); if(!(v>=0)) v=0xffffff;
  _hexCache.set(c,v); return v;
}
function mixColor(a,b,t){
  a=hex(a); b=hex(b);
  const ar=a>>16&255,ag=a>>8&255,ab=a&255,br=b>>16&255,bg=b>>8&255,bb=b&255;
  return (Math.round(ar+(br-ar)*t)<<16)|(Math.round(ag+(bg-ag)*t)<<8)|Math.round(ab+(bb-ab)*t);
}
/* f<1 向深紫墨色压暗；f>1 向白色提亮（f=2 即纯白） */
function shadeColor(c,f){ return f<=1?mixColor(BLK.ink,c,Math.max(0,f)):mixColor(c,0xffffff,Math.min(1,f-1)); }
function parseStyle(style){
  if(style===undefined||style===null) return {color:0xffffff,alpha:1,width:1};
  if(typeof style==='object') return {color:hex(style.color===undefined?0xffffff:style.color),alpha:style.alpha===undefined?1:style.alpha,width:style.width===undefined?1:style.width,mat:style.mat,cs:style.cs};
  return {color:hex(style),alpha:1,width:1};
}

/* ---------- 材质：每种材质 = 一套方块贴图（灰度，使用时再乘上颜色） ----------
   stone 石头/默认 · wood 木头 · metal 金属 · glass 玻璃/冰 · slime 果冻/毒液 · fire 火焰（自发光）
   spark 电光（自发光） · leaf 叶片/草块 · wool 毛绒/布 · bone 骨瓷/硬壳 */
const BLOCK_MATS = {
  stone:{ top:0xffffff, front:0xe2e2e2, side:0xa8a8a8, a:1, edge:.4, bev:.55, shd:.22,
    deco(g,k){ if(k==='front'){ for(const [x,y] of [[5,12],[17,25],[20,10],[8,27]]) g.rect(x,y,2,2).fill({color:0x000000,alpha:.1}); g.rect(12,17,2,2).fill({color:0xffffff,alpha:.25}); } } },
  wood:{ top:0xffffff, front:0xdcdcdc, side:0xa2a2a2, a:1, edge:.42, bev:.4, shd:.25,
    deco(g,k){ if(k==='front'){ for(const y of [12,18,25]) g.rect(1,y,24,1).fill({color:0x000000,alpha:.18}); g.rect(15,14,5,3).fill({color:0x000000,alpha:.1}); }
      else if(k==='top') for(const y of [2,4]) g.rect(y*2,y,24,1).fill({color:0x000000,alpha:.14}); } },
  metal:{ top:0xffffff, front:0xeaeaea, side:0xb2b2b2, a:1, edge:.55, bev:.9, shd:.3,
    deco(g,k){ if(k==='front'){ for(const [x,y] of [[4,10],[21,10],[4,27],[21,27]]){ g.rect(x,y,2,2).fill({color:0x000000,alpha:.28}); g.rect(x,y,1,1).fill({color:0xffffff,alpha:.8}); }
      g.poly([6,30,11,30,22,8,17,8]).fill({color:0xffffff,alpha:.28}); } } },
  glass:{ top:0xffffff, front:0xf2f2f2, side:0xc0c0c0, a:.72, edge:.85, edgeColor:0xffffff, bev:0, shd:0,
    deco(g,k){ if(k==='front'){ g.poly([3,30,9,30,21,8,15,8]).fill({color:0xffffff,alpha:.55}); g.poly([12,30,15,30,23,16,20,16]).fill({color:0xffffff,alpha:.4}); } else if(k==='top') g.poly([8,4,14,4,10,2,6,2]).fill({color:0xffffff,alpha:.7}); } },
  slime:{ top:0xffffff, front:0xe8e8e8, side:0xb4b4b4, a:.9, edge:.22, bev:.2, shd:.2,
    deco(g,k){ if(k==='front'){ g.ellipse(9,15,5,3).fill({color:0xffffff,alpha:.65}); g.rect(18,26,3,3).fill({color:0xffffff,alpha:.4}); } else if(k==='top') g.ellipse(14,3,7,1.6).fill({color:0xffffff,alpha:.6}); } },
  fire:{ top:0xffffff, front:0xf0f0f0, side:0xd0d0d0, a:1, edge:0, bev:.35, shd:0, emit:true,
    deco(g,k){ if(k==='front') g.rect(5,11,16,16).fill({color:0xffffff,alpha:.35}); } },
  spark:{ top:0xffffff, front:0xf4f4f4, side:0xdcdcdc, a:1, edge:0, bev:.5, shd:0, emit:true,
    deco(g,k){ if(k==='front'){ g.rect(8,14,10,10).fill({color:0xffffff,alpha:.55}); } } },
  leaf:{ top:0xffffff, front:0xdedede, side:0xa4a4a4, a:1, edge:.38, bev:.35, shd:.2,
    deco(g,k){ if(k!=='side'){ const o=k==='top'?0:6, h=k==='top'?6:26; for(let i=0;i<9;i++){ const x=(i*7+3)%22+1, y=o+(i*11+2)%h; g.rect(x,y,2,2).fill({color:i%2?0x000000:0xffffff,alpha:i%2?.14:.32}); } } } },
  wool:{ top:0xffffff, front:0xe6e6e6, side:0xb0b0b0, a:1, edge:.28, bev:.15, shd:.14,
    deco(g,k){ if(k==='front'){ for(let y=8;y<30;y+=4) for(let x=((y/4)%2)*2+2;x<25;x+=4) g.rect(x,y,1.5,1.5).fill({color:0x000000,alpha:.13}); } else if(k==='top') for(let x=4;x<28;x+=5) g.rect(x,2,1.5,1.5).fill({color:0x000000,alpha:.1}); } },
  bone:{ top:0xffffff, front:0xeeeeee, side:0xb8b8b8, a:1, edge:.34, bev:.7, shd:.16,
    deco(g,k){ if(k==='front'){ g.rect(3,9,9,3).fill({color:0xffffff,alpha:.55}); g.rect(3,9,3,10).fill({color:0xffffff,alpha:.4}); } } },
};
const CUBE_T=32, CUBE_D=6, CUBE_F=26;

function paintCube(g,m,mode){
  const T=CUBE_T,D=CUBE_D,F=CUBE_F, a=m.a, ec=m.edgeColor===undefined?0x000000:m.edgeColor;
  const front=()=>{ g.rect(0,D,F,F).fill({color:m.front,alpha:a}); m.deco(g,'front');
    /* 竖向明暗渐变：上沿受光、下沿落影，卡通塑料块的体积感 */
    if(a>.8&&!m.emit){ g.rect(0,D,F,F*.32).fill({color:0xffffff,alpha:.08}); g.rect(0,D+F*.68,F,F*.32).fill({color:0x000000,alpha:.1}); }
    if(m.bev){ g.rect(0,D,F,1.6).fill({color:0xffffff,alpha:m.bev*.8}); g.rect(0,D,1.6,F).fill({color:0xffffff,alpha:m.bev*.6}); }
    /* 内圈收光：让每个方块的受光更立体（亮边更亮、暗边更暗） */
    if(m.bev>0){ g.rect(F-1.4,D,1.4,F).fill({color:0x000000,alpha:m.shd*.9}); g.rect(0,T-1.4,F,1.4).fill({color:0x000000,alpha:m.shd*.9}); }
    if(m.shd){ g.rect(0,T-2,F,2).fill({color:0x000000,alpha:m.shd}); g.rect(F-2,D,2,F).fill({color:0x000000,alpha:m.shd}); }
    if(m.emit){ g.rect(0,D,F,3).fill({color:0xffffff,alpha:.25}); } };
  if(mode==='tile'){
    front();
    /* 平铺面：上亮边 + 下暗边，砖块咬合的立体感 */
    g.rect(0,D,F,1.2).fill({color:0xffffff,alpha:.16});
    g.rect(0,D,1.2,F).fill({color:0xffffff,alpha:.1});
    g.rect(0,T-1.2,F,1.2).fill({color:0x000000,alpha:.16});
    g.rect(F-1.2,D,1.2,F).fill({color:0x000000,alpha:.13});
    if(m.edge){ g.rect(.5,D+.5,F-1,F-1).stroke({color:ec,width:1,alpha:m.edge*.8}); } return;
  }
  g.poly([0,D,D,0,T,0,F,D]).fill({color:m.top,alpha:a}); m.deco(g,'top');
  /* 顶面：左前角受光提亮、右后角压暗，顶面棱边带淡淡描边 */
  g.poly([0,D],[D,0],[D+2.2,0],[2.2,D]).fill({color:0xffffff,alpha:.12});
  g.poly([F,D],[T,0],[T-2.4,0],[F-2.4,D]).fill({color:0x000000,alpha:.11});
  g.poly([0,D,D,0,T,0,F,D]).stroke({color:ec,width:1,alpha:Math.min(.5,(m.edge||.4)*.55)});
  if(a>.8&&!m.emit) g.poly([2.4,D-.6],[D+1.4,.9],[D+8,.9],[8.4,D-.6]).fill({color:0xffffff,alpha:.3});
  g.poly([F,D,T,0,T,F,F,T]).fill({color:m.side,alpha:a}); m.deco(g,'side');
  /* 侧面：靠近顶光的左边提亮，底边与环境光遮蔽 */
  g.poly([F,D],[T,0],[T+2.4,0],[F+2.4,D]).fill({color:0xffffff,alpha:.1});
  g.poly([F,T],[T,F],[T,F-2.6],[F,T-2.6]).fill({color:0x000000,alpha:.13});
  g.poly([F,D,T,0,T,F,F,T]).fill({color:0x000000,alpha:.18});
  front();
  if(m.edge){
    const s={color:ec,width:1.8,alpha:m.edge,join:'round'};
    g.poly([0,D,D,0,T,0,F,D]).stroke(s); g.poly([F,D,T,0,T,F,F,T]).stroke(s); g.rect(0,D,F,F).stroke(s);
  }
}
function buildBlockTextures(){
  for(const [name,m] of Object.entries(BLOCK_MATS)){
    let g=new PIXI.Graphics(); paintCube(g,m,'cube');
    scene.textures['cube_'+name]=app.renderer.generateTexture({target:g,frame:new PIXI.Rectangle(0,0,CUBE_T,CUBE_T),resolution:2}); g.destroy();
    g=new PIXI.Graphics(); paintCube(g,m,'tile');
    scene.textures['tile_'+name]=app.renderer.generateTexture({target:g,frame:new PIXI.Rectangle(0,CUBE_D,CUBE_F,CUBE_F),resolution:2}); g.destroy();
  }
  /* 方块光晕：8×8 个阶梯方格的径向衰减，叠加混合时像一团像素光 */
  let g=new PIXI.Graphics();
  for(let j=0;j<8;j++) for(let i=0;i<8;i++){
    const d=Math.hypot(i-3.5,j-3.5)/4.6, a=Math.pow(Math.max(0,1-d),1.4)*.95;
    if(a>.03) g.rect(i*8,j*8,8,8).fill({color:0xffffff,alpha:a});
  }
  scene.textures.glow=app.renderer.generateTexture({target:g,frame:new PIXI.Rectangle(0,0,64,64),resolution:1}); g.destroy();
  scene.textures.dot=scene.textures.tile_stone;
  g=new PIXI.Graphics(); g.rect(0,0,8,8).fill(0xffffff);
  scene.textures.plain=app.renderer.generateTexture({target:g,frame:new PIXI.Rectangle(0,0,8,8),resolution:1}); g.destroy();
  /* 翅膀：半透明方格翅，6×3 格渐窄，带翅脉与前缘亮线（尺寸与旧翅一致，避免改变蚊子的翼展观感） */
  g=new PIXI.Graphics();
  const wingRows=[[0,6],[0,5],[0,3]];
  wingRows.forEach(([a,b],j)=>{
    for(let i=a;i<b;i++){
      g.rect(i*5,j*5,5,5).fill({color:0xffffff,alpha:.85-j*.09});
      g.rect(i*5,j*5,5,5).stroke({color:0x6b8fb2,width:.8,alpha:.4});
    }
  });
  /* 翅脉：从翅根向外的纵线与横线，让翅膀不再是平板 */
  g.rect(0,0,1.4,14).fill({color:0x9dbcd6,alpha:.5});
  g.rect(0,6,18,1.2).fill({color:0x9dbcd6,alpha:.34});
  g.rect(0,11,12,1.2).fill({color:0x9dbcd6,alpha:.28});
  g.rect(0,0,30,1.2).fill({color:0xffffff,alpha:.5});
  scene.textures.wing=app.renderer.generateTexture({target:g,frame:new PIXI.Rectangle(0,0,30,15),resolution:2}); g.destroy();
}

/* ---------- 精灵池与方块放置 ---------- */
function nextSprite(l,tex){
  let s=l.sprites[l.si++];
  if(!s){ s=new PIXI.Sprite(tex); l.sprites.push(s); l.container.addChild(s); s.anchor.set(.5); s._ax=.5; s._ay=.5; s._bm='normal'; s._rot=0; }
  else if(s.texture!==tex) s.texture=tex;
  s.visible=true; return s;
}
function setAnchor(s,ax,ay){ if(s._ax!==ax||s._ay!==ay){ s._ax=ax; s._ay=ay; s.anchor.set(ax,ay); } }
function setBlend(s,bm){ if(s._bm!==bm){ s._bm=bm; s.blendMode=bm; } }
function setRot(s,r){ if(s._rot!==r){ s._rot=r; s.rotation=r; } }
const CUBE_K=CUBE_T/CUBE_F;       /* 精灵整体尺寸 = 正面尺寸 × CUBE_K */
const CUBE_AX=13/CUBE_T, CUBE_AY=19/CUBE_T;
/* 在 (x,y) 放一个方块，size 为正面边长；kind: 'cube' 三面方块 / 'tile' 仅正面平铺 */
function putBlock(l,kind,mat,x,y,size,color,alpha=1,blend){
  if(alpha<=0.01) return;
  const emit=BLOCK_MATS[mat]&&BLOCK_MATS[mat].emit;
  const tex=scene.textures[kind+'_'+mat]||scene.textures[kind+'_stone'];
  const s=nextSprite(l,tex);
  if(kind==='cube'){ setAnchor(s,CUBE_AX,CUBE_AY); const k=size*CUBE_K/tex.width; s.scale.set(k,k); }
  else{ setAnchor(s,.5,.5); const k=size/tex.width; s.scale.set(k,k); }
  s.position.set(x,y); s.tint=hex(color); s.alpha=alpha>1?1:alpha; setRot(s,0);
  setBlend(s,blend||(emit?'add':'normal'));
  BLK.cells++;
}
/* 单个方块：给粒子、拾取物等直接使用（带 3D 立面）。rot 仅用于倾倒翻滚的小方块 */
function blk(l,x,y,size,color,alpha=1,mat='stone',blend){ putBlock(l,'cube',mat,x,y,size,color,alpha,blend); }
/* 纯色平板：不带任何斜面/纹理的实心矩形（阴影、血条、遮罩、速度线用），(x,y) 为中心，rot 可选旋转 */
function plate(l,x,y,w,h,color,alpha=1,blend,rot=0){
  const t=scene.textures.plain, s=nextSprite(l,t); setAnchor(s,.5,.5);
  s.scale.set(w/t.width,h/t.width); s.position.set(x,y); s.tint=hex(color); s.alpha=alpha>1?1:alpha; setRot(s,rot); setBlend(s,blend||'normal');
}
/* 地面阴影：一块扁平的深色方块板，不随网格抖动 */
function blockShadow(l,x,y,rx,alpha=.3){ plate(l,x,y,rx*2,rx*.7,BLK.ink,alpha); }
/* 方块血条：深色底板 + 彩色填充条，(x,y) 为条中心 */
function blockBar(l,x,y,w,h,frac,color,alpha=1){
  plate(l,x,y,w+2,h+2,BLK.ink,.8*alpha);
  const f=Math.max(0,Math.min(1,frac));
  if(f>0){ plate(l,x-w/2+w*f/2,y,w*f,h,color,alpha); plate(l,x-w/2+w*f/2,y-h*.3,w*f,Math.max(1,h*.3),0xffffff,.28*alpha); }
}
/* ---------- 方块画笔：把图形栅格化成世界网格上的方块 ---------- */
const CS_STEPS=[4,6,8,12,16,24,32,48,64,96];
function snapCs(v){ for(const s of CS_STEPS) if(v<=s) return s; return 128; }
function growCs(cs){ for(const s of CS_STEPS) if(s>cs) return s; return 128; }
function pointInPoly(pts,x,y){
  let inside=false;
  for(let i=0,j=pts.length-1;i<pts.length;j=i++){
    const xi=pts[i][0],yi=pts[i][1],xj=pts[j][0],yj=pts[j][1];
    if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi) inside=!inside;
  }
  return inside;
}
class BlockPen{
  constructor(layer){ this.l=layer; this.mat='stone'; this.blend=undefined; this.shape=null; this.path=[]; }
  clear(){ return this; }
  beginPath(){ this.path=[]; this.shape=null; return this; }
  closePath(){ if(this.path.length) this.path.push(this.path[0]); return this; }
  moveTo(x,y){ this.path=[[x,y]]; this.shape={t:'path',pts:this.path}; return this; }
  lineTo(x,y){ this.path.push([x,y]); this.shape={t:'path',pts:this.path}; return this; }
  arc(cx,cy,r,a0,a1){
    const n=Math.max(4,Math.ceil(Math.abs(a1-a0)*Math.max(4,r)/10));
    for(let i=0;i<=n;i++){ const a=a0+(a1-a0)*i/n; this.path.push([cx+Math.cos(a)*r,cy+Math.sin(a)*r]); }
    this.shape={t:'path',pts:this.path}; return this;
  }
  circle(x,y,r){ this.shape={t:'e',x,y,rx:r,ry:r}; return this; }
  ellipse(x,y,rx,ry){ this.shape={t:'e',x,y,rx,ry}; return this; }
  rect(x,y,w,h){ this.shape={t:'p',pts:[[x,y],[x+w,y],[x+w,y+h],[x,y+h]],rect:true}; return this; }
  roundRect(x,y,w,h){ return this.rect(x,y,w,h); }
  poly(flat){
    const pts=[]; if(typeof flat[0]==='number') for(let i=0;i<flat.length;i+=2) pts.push([flat[i],flat[i+1]]); else for(const p of flat) pts.push([p.x,p.y]);
    this.shape={t:'p',pts}; return this;
  }
  cut(){ return this; }
  clip(){
    const l=this.l;
    if(l.screen) return {x0:-40,y0:-40,x1:W+40,y1:H+40};
    return {x0:view.x-70,y0:view.y-70,x1:view.x+W+70,y1:view.y+H+70};
  }
  bounds(sh){
    if(sh.t==='e') return [sh.x-sh.rx,sh.y-sh.ry,sh.x+sh.rx,sh.y+sh.ry];
    let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
    for(const p of sh.pts){ if(p[0]<x0)x0=p[0]; if(p[0]>x1)x1=p[0]; if(p[1]<y0)y0=p[1]; if(p[1]>y1)y1=p[1]; }
    return [x0,y0,x1,y1];
  }
  fill(style){
    const sh=this.shape; if(!sh) return this;
    const st=parseStyle(style); if(st.alpha<=.01) return this;
    const [bx0,by0,bx1,by1]=this.bounds(sh), c=this.clip();
    if(bx1<c.x0||bx0>c.x1||by1<c.y0||by0>c.y1) return this;
    if(BLK.cells>BLK.budget&&st.alpha<.6) return this;
    const mat=st.mat||this.mat, bw=bx1-bx0, bh=by1-by0, ext=Math.max(bw,bh), flat=st.alpha<.34;
    const kind=flat?'tile':'cube', blend=this.blend;
    if(ext<5){ putBlock(this.l,kind,mat,(bx0+bx1)/2,(by0+by1)/2,Math.max(3,ext),st.color,st.alpha,blend); return this; }
    let cs=st.cs||snapCs(Math.max(4,Math.min(bw,bh)/(sh.t==='e'?3.2:2.6),ext/9));
    const cap=st.alpha<.2?90:320;
    while(cs<128&&((bw/cs)+1)*((bh/cs)+1)*(sh.t==='e'?.8:1)>cap) cs=growCs(cs);
    const x0=Math.max(bx0,c.x0),x1=Math.min(bx1,c.x1),y0=Math.max(by0,c.y0),y1=Math.min(by1,c.y1);
    const ix0=Math.floor(x0/cs),ix1=Math.floor(x1/cs),iy0=Math.floor(y0/cs),iy1=Math.floor(y1/cs);
    let any=false;
    for(let iy=iy0;iy<=iy1;iy++){
      const cy=(iy+.5)*cs;
      for(let ix=ix0;ix<=ix1;ix++){
        const cx=(ix+.5)*cs;
        let inside;
        if(sh.t==='e'){ const dx=(cx-sh.x)/sh.rx, dy=(cy-sh.y)/sh.ry; inside=dx*dx+dy*dy<=1; }
        else if(sh.rect) inside=cx>=bx0&&cx<=bx1&&cy>=by0&&cy<=by1;
        else inside=pointInPoly(sh.pts,cx,cy);
        if(inside){ putBlock(this.l,kind,mat,cx,cy,cs,st.color,st.alpha,blend); any=true; }
      }
    }
    if(!any) putBlock(this.l,kind,mat,(bx0+bx1)/2,(by0+by1)/2,Math.max(3,Math.min(bw,bh,cs)),st.color,st.alpha,blend);
    return this;
  }
  stroke(style){
    const sh=this.shape; if(!sh) return this;
    const st=parseStyle(style); if(st.alpha<=.01) return this;
    const [bx0,by0,bx1,by1]=this.bounds(sh), c=this.clip(), pad=st.width+8;
    if(bx1+pad<c.x0||bx0-pad>c.x1||by1+pad<c.y0||by0-pad>c.y1) return this;
    if(BLK.cells>BLK.budget&&st.alpha<.6) return this;
    let pts;
    if(sh.t==='e'){
      const n=Math.max(12,Math.ceil(Math.PI*(sh.rx+sh.ry)/3)); pts=[];
      for(let i=0;i<=n;i++){ const a=i/n*TAU; pts.push([sh.x+Math.cos(a)*sh.rx,sh.y+Math.sin(a)*sh.ry]); }
    }else{ pts=sh.pts.slice(); if(sh.t==='p') pts.push(sh.pts[0]); }
    this.polyline(pts,st);
    return this;
  }
  /* 沿折线放方块：每格去重，线宽决定方块大小 */
  polyline(pts,st){
    let len=0; for(let i=1;i<pts.length;i++) len+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);
    const mat=st.mat||this.mat, c=this.clip(), cap=st.alpha<.3?120:260;
    let cs=st.cs||snapCs(Math.max(4,st.width*.95));
    while(cs<128&&len/cs>cap) cs=growCs(cs);
    const seen=new Set(), step=cs*.5, kind=st.alpha<.34?'tile':'cube';
    const put=(x,y)=>{
      if(x<c.x0||x>c.x1||y<c.y0||y>c.y1) return;
      const ix=Math.floor(x/cs), iy=Math.floor(y/cs), key=ix*65537+iy;
      if(seen.has(key)) return; seen.add(key);
      putBlock(this.l,kind,mat,(ix+.5)*cs,(iy+.5)*cs,cs,st.color,st.alpha,this.blend);
    };
    if(pts.length===1) put(pts[0][0],pts[0][1]);
    for(let i=1;i<pts.length;i++){
      const ax=pts[i-1][0],ay=pts[i-1][1],bx=pts[i][0],by=pts[i][1], d=Math.hypot(bx-ax,by-ay), n=Math.max(1,Math.ceil(d/step));
      for(let k=0;k<=n;k++){ put(ax+(bx-ax)*k/n,ay+(by-ay)*k/n); }
    }
  }
}

/* ---------- 体素模型：长方体 → 三面光影贴图 ---------- */
const VOX = { PX:6, K:.62, Z:.78, LIGHT:[-.55,.45] };
const voxCache = new Map();
/* 模型构建辅助：B 生成长方体；mirrorX 把 x>0 的半边复制到 x<0 */
function B(x,y,z,w,d,h,c,mat,a){ return [x,y,z,w,d,h,c,mat||'stone',a===undefined?1:a]; }
function mirrorX(boxes){ return boxes.concat(boxes.map(b=>[-b[0]-b[3],b[1],b[2],b[3],b[4],b[5],b[6],b[7],b[8]])); }

function voxExtents(boxes){
  let R=0,zmax=0,zmin=0;
  for(const b of boxes){
    for(const x of [b[0],b[0]+b[3]]) for(const y of [b[1],b[1]+b[4]]) R=Math.max(R,Math.hypot(x,y));
    zmax=Math.max(zmax,b[2]+b[5]); zmin=Math.min(zmin,b[2]);
  }
  return {R,zmax,zmin};
}
/* 体素烘焙：先画一圈深紫墨色轮廓（卡通描边），再画带倒角高光、环境遮蔽与高光点的三面方块。
   outline 为轮廓粗细倍率（1 = 默认，0 = 不描边）；半透明 / 自发光方块不参与描边，保证光效干净。 */
function voxOutlineWidth(px,outline){ return px*.6*(outline===undefined?1:outline); }
function voxRender(g,boxes,phi,px,outline=1){
  const sp=Math.sin(phi), cp=Math.cos(phi), K=VOX.K, Z=VOX.Z, L=VOX.LIGHT;
  const gx=(x,y)=>-x*sp+y*cp, gy=(x,y)=>x*cp+y*sp;
  const P=(x,y,z)=>[gx(x,y)*px,(gy(x,y)*K-z*Z)*px];
  const items=boxes.map(b=>({b,key:gy(b[0]+b[3]/2,b[1]+b[4]/2),z:b[2]}));
  items.sort((p,q)=>p.key-q.key||p.z-q.z);
  const lerp2=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
  const flatten=quad=>{ const f=[]; for(const p of quad) f.push(p[0],p[1]); return f; };
  const sidesOf=b=>{
    const x=b[0],y=b[1],x1=x+b[3],y1=y+b[4];
    return [ {n:[-1,0],q:[[x,y1],[x,y]],u:b[4]}, {n:[1,0],q:[[x1,y],[x1,y1]],u:b[4]}, {n:[0,-1],q:[[x,y],[x1,y]],u:b[3]}, {n:[0,1],q:[[x1,y1],[x,y1]],u:b[3]} ];
  };
  const OW=voxOutlineWidth(px,outline);
  if(OW>0){
    for(const it of items){
      const [x,y,z,w,d,h,,mat='stone',alpha=1]=it.b, m=BLOCK_MATS[mat]||BLOCK_MATS.stone;
      if(alpha<.8||m.emit||m.a<.8) continue;
      const x1=x+w, y1=y+d, z1=z+h, st={color:BLK.ink,width:OW,alpha:1,join:'round'};
      for(const s of sidesOf(it.b)){
        if(gy(s.n[0],s.n[1])<=.001) continue;
        const f=flatten([P(s.q[0][0],s.q[0][1],z),P(s.q[1][0],s.q[1][1],z),P(s.q[1][0],s.q[1][1],z1),P(s.q[0][0],s.q[0][1],z1)]);
        g.poly(f).fill({color:BLK.ink,alpha:1}); g.poly(f).stroke(st);
      }
      const f=flatten([P(x,y,z1),P(x1,y,z1),P(x1,y1,z1),P(x,y1,z1)]);
      g.poly(f).fill({color:BLK.ink,alpha:1}); g.poly(f).stroke(st);
    }
  }
  const lineW=Math.max(1,px*.17);
  const face=(quad,color,alpha,mat,gridU,gridV,top)=>{
    const flat=flatten(quad), m=BLOCK_MATS[mat]||BLOCK_MATS.stone, solid=alpha>.5;
    g.poly(flat).fill({color,alpha});
    if(gridU>1||gridV>1){
      for(let i=1;i<gridU;i++){ const a=lerp2(quad[0],quad[1],i/gridU), b=lerp2(quad[3],quad[2],i/gridU); g.moveTo(a[0],a[1]).lineTo(b[0],b[1]).stroke({color:BLK.ink,width:.7,alpha:.17*alpha}); }
      for(let j=1;j<gridV;j++){ const a=lerp2(quad[0],quad[3],j/gridV), b=lerp2(quad[1],quad[2],j/gridV); g.moveTo(a[0],a[1]).lineTo(b[0],b[1]).stroke({color:BLK.ink,width:.7,alpha:.17*alpha}); }
    }
    if(m.emit) g.poly(flat).fill({color:0xffffff,alpha:.12*alpha});
    if(solid&&!m.emit){
      if(top){
        /* 顶面：向内收一圈的亮色倒角（像塑料积木的凸台），亮部角落再加一粒高光 */
        if(gridU>=2&&gridV>=2){
          const cx=(quad[0][0]+quad[1][0]+quad[2][0]+quad[3][0])/4, cy=(quad[0][1]+quad[1][1]+quad[2][1]+quad[3][1])/4;
          const inset=quad.map(p=>[cx+(p[0]-cx)*.66,cy+(p[1]-cy)*.66]);
          g.poly(flatten(inset)).fill({color:0xffffff,alpha:.1*alpha});
        }
        let bi=0,bs=-1e9;
        for(let i=0;i<4;i++){ const s=-.55*quad[i][0]+.45*quad[i][1]/K; if(s>bs){ bs=s; bi=i; } }
        const v=quad[bi], n1=quad[(bi+1)%4], n2=quad[(bi+3)%4];
        const k=Math.min(.34,.9/Math.max(1,Math.max(gridU,gridV)));
        g.poly(flatten([v,lerp2(v,n1,k),lerp2(lerp2(v,n1,k),lerp2(v,n2,k),.5),lerp2(v,n2,k)])).fill({color:0xffffff,alpha:(m.bev>.5?.5:.32)*alpha});
      }else if(gridV>=2){
        /* 侧面：上沿亮边 + 下沿环境遮蔽，竖向的体积感更强 */
        const t=Math.min(.16,.9/gridV), b=Math.min(.22,1.1/gridV);
        g.poly(flatten([lerp2(quad[3],quad[0],t),lerp2(quad[2],quad[1],t),quad[2],quad[3]])).fill({color:0xffffff,alpha:.12*alpha});
        g.poly(flatten([quad[0],quad[1],lerp2(quad[1],quad[2],b),lerp2(quad[0],quad[3],b)])).fill({color:BLK.ink,alpha:.2*alpha});
      }
    }
    if(m.edge!==0&&solid) g.poly(flat).stroke({color:m.edgeColor===undefined?BLK.ink:m.edgeColor,width:lineW,alpha:Math.min(.8,(m.edge||.4)+.18),join:'round'});
  };
  for(const it of items){
    const [x,y,z,w,d,h,color,mat='stone',alpha=1]=it.b, x1=x+w, y1=y+d, z1=z+h;
    /* 侧面：法线朝向镜头（地面 Y 分量 > 0）才可见 */
    for(const s of sidesOf(it.b)){
      const nX=gx(s.n[0],s.n[1]), nY=gy(s.n[0],s.n[1]);
      if(nY<=.001) continue;
      const dot=nX*L[0]+nY*L[1], shade=.66+.34*Math.max(-.5,Math.min(1,dot*1.2));
      const a=P(s.q[0][0],s.q[0][1],z), b=P(s.q[1][0],s.q[1][1],z), c2=P(s.q[1][0],s.q[1][1],z1), d2=P(s.q[0][0],s.q[0][1],z1);
      face([a,b,c2,d2],shadeColor(color,shade),alpha,mat,Math.round(s.u),Math.round(h),false);
    }
    const t0=P(x,y,z1), t1=P(x1,y,z1), t2=P(x1,y1,z1), t3=P(x,y1,z1);
    face([t0,t1,t2,t3],shadeColor(color,1.06),alpha,mat,Math.round(w),Math.round(d),true);
  }
}
/* 取得（必要时烘焙）一张体素贴图。key 唯一标识“模型+动作帧”；build() 返回 box 列表，仅在首次烘焙时调用；
   yaw 为朝向序号 0..n-1（n 个等分朝向，序号 0 朝右，沿顺时针方向增加），或 {phi} 指定任意角。
   outline 为卡通描边粗细倍率（默认 1，0 关闭）。返回 {tex, ax, ay, px}：用 voxDraw 绘制。 */
function voxTex(key,build,yaw=0,n=8,px=VOX.PX,outline=1){
  const full=key+'@'+yaw+'/'+n+'/'+px+(outline===1?'':'/o'+outline);
  let e=voxCache.get(full);
  if(e) return e;
  let m=voxCache.get(key+'#boxes');
  if(!m){ const boxes=build(); m={boxes,ext:voxExtents(boxes)}; voxCache.set(key+'#boxes',m); }
  const {R,zmax,zmin}=m.ext, pad=3+Math.ceil(voxOutlineWidth(px,outline));
  const halfW=Math.ceil(R*px+pad), top=Math.ceil(zmax*VOX.Z*px+R*VOX.K*px+pad), bot=Math.ceil(R*VOX.K*px-zmin*VOX.Z*px+pad);
  const g=new PIXI.Graphics(), phi=(typeof yaw==='object')?yaw.phi:yaw*TAU/n;
  voxRender(g,m.boxes,phi,px,outline);
  const tex=app.renderer.generateTexture({target:g,frame:new PIXI.Rectangle(-halfW,-top,halfW*2,top+bot),resolution:2,antialias:true});
  g.destroy();
  e={tex,ax:halfW/(halfW*2),ay:top/(top+bot),px,w:halfW*2,h:top+bot};
  voxCache.set(full,e);
  return e;
}
/* 把朝向角（弧度，屏幕坐标）换算成 n 等分朝向序号 */
function voxYaw(phi,n=8){ return ((Math.round(phi/TAU*n)%n)+n)%n; }
/* 绘制体素贴图：(x,y) 为模型脚底中心；u 为每个体素的世界像素边长 */
function voxDraw(l,e,x,y,u,tint=0xffffff,alpha=1,flip=false,blend){
  const s=nextSprite(l,e.tex); setAnchor(s,flip?1-e.ax:e.ax,e.ay);
  const k=u/e.px; s.scale.set(flip?-k:k,k); s.position.set(x,y); s.tint=hex(tint); s.alpha=alpha>1?1:alpha; setRot(s,0); setBlend(s,blend||'normal');
  return s;
}
/* 带旋转的绘制：绕模型原点（握持点）在屏幕平面内旋转 rot 弧度，用于手持武器按瞄准方向转向 */
function voxDrawRot(l,e,x,y,u,rot,tint=0xffffff,alpha=1,flip=false,blend){
  const s=nextSprite(l,e.tex); setAnchor(s,e.ax,e.ay);
  const k=u/e.px; s.scale.set(flip?-k:k,k); s.position.set(x,y); s.tint=hex(tint); s.alpha=alpha>1?1:alpha; setRot(s,rot); setBlend(s,blend||'normal');
  return s;
}
/* 带旋转的非等比绘制：ux 沿模型长轴（y）方向的体素边长，uy 为其余两个方向的体素边长；用于按两点拉伸的肢体 */
function voxDrawRotXY(l,e,x,y,ux,uy,rot,tint=0xffffff,alpha=1,flip=false,blend){
  const s=nextSprite(l,e.tex); setAnchor(s,e.ax,e.ay);
  s.scale.set((flip?-ux:ux)/e.px,uy/e.px); s.position.set(x,y); s.tint=hex(tint); s.alpha=alpha>1?1:alpha; setRot(s,rot); setBlend(s,blend||'normal');
  return s;
}
/* 非等比缩放绘制体素贴图（屏幕轴向挤压拉伸）：用于冲刺/俯冲的形变，ux、uy 分别为横向与纵向的体素边长 */
function voxDrawStretch(l,e,x,y,ux,uy,tint=0xffffff,alpha=1,flip=false,blend){
  const s=nextSprite(l,e.tex); setAnchor(s,flip?1-e.ax:e.ax,e.ay);
  s.scale.set((flip?-ux:ux)/e.px,uy/e.px); s.position.set(x,y); s.tint=hex(tint); s.alpha=alpha>1?1:alpha; setRot(s,0); setBlend(s,blend||'normal');
  return s;
}
/* 释放一组缓存（如换关时丢掉上一位蚊王的贴图）。精灵池里可能还有精灵引用着这些贴图，
   所以只先移出缓存，等本帧画完（endScene）再统一销毁。 */
const voxDead=[];
function voxEvict(prefix){
  for(const [k,v] of voxCache){ if(k.startsWith(prefix)){ if(v.tex) voxDead.push(v.tex); if(v.glow){ voxDead.push(v.glow.outer,v.glow.inner); } voxCache.delete(k); } }
}
function voxFlushDead(){
  while(voxDead.length){ const t=voxDead.pop(); if(t&&t.destroy) t.destroy(true); }
}