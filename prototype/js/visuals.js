'use strict';
/* PixiJS 场景骨架：渲染器初始化、分层、精灵池与文字池。
   所有图形都是方块：每个图层的 graphics 是 BlockPen（见 blocks.js），flat 是普通 Graphics（只用于整屏暗角/血条这类天然方正的平面）。
   本文件：渲染器初始化 / 图层 / 绘制小工具；实体绘制见 draw_*.js、render*.js，场景见 scenery.js */
const scene = { world:null, ground:null, layers:{}, textures:{}, pools:[] };
const SCENES = STAGES.map(s=>({id:s.scene,name:s.name,base:s.base,line:s.line,accent:s.accent}));
function currentScene(){ return SCENES[clamp(game.stage,1,SCENES.length)-1]; }

function makeLayer(name,parent,screen){
  const container=new PIXI.Container(), flat=new PIXI.Graphics();
  const textBox=new PIXI.Container();
  container.addChild(flat); parent.addChild(container); parent.addChild(textBox);
  const layer={container,textBox,flat,graphics:null,sprites:[],texts:[],si:0,ti:0,screen:!!screen};
  layer.graphics=new BlockPen(layer);
  scene.layers[name]=layer; scene.pools.push(layer); return layer;
}
function beginScene(){
  BLK.cells=0; BLK.budget=game.wultCast?10500:7000;   /* 武器大招期间放宽方块预算，让全屏演出足够密 */
  for(const l of scene.pools){ l.si=0; l.ti=0; l.flat.clear(); l.graphics.mat='stone'; l.graphics.blend=undefined; }
}
function endScene(){
  for(const l of scene.pools){
    for(let i=l.si;i<l.sprites.length;i++) l.sprites[i].visible=false;
    for(let i=l.ti;i<l.texts.length;i++) l.texts[i].visible=false;
  }
  voxFlushDead();
}
/* 设定画笔材质与混合模式：每组方块开始前调用，避免沿用上一组的设置 */
function penMat(g,mat='stone',blend){ g.mat=mat; g.blend=blend; return g; }
/* 通用精灵（整张贴图缩放到 width×height），用于体素贴图以外的少数场合 */
function sprite(l,texture,x,y,width,height,tint=0xffffff,alpha=1,rotation=0,blend='normal'){
  const s=nextSprite(l,texture); setAnchor(s,.5,.5);
  s.position.set(x,y); s.width=width; s.height=height;
  s.tint=hex(tint); s.alpha=clamp(alpha,0,1); setRot(s,rotation); setBlend(s,blend);
  return s;
}
/* 文字单独放在图层的 textBox 里并始终盖在该层精灵之上：精灵池与文字池按需增长，混在同一容器里谁先创建谁在下层，会出现 + 深色硬描边 + 向下的实心“挤出”投影，读起来像立体方块字 */
function label(l,text,x,y,size,color,alpha=1,scale=1){
  let t=l.texts[l.ti++];
  if(!t){
    t=new PIXI.Text({text:'',style:{fontFamily:'Microsoft YaHei, sans-serif',fontSize:14,fontWeight:'900',
      fill:'#ffffff',stroke:{color:'#1b1230',width:4,join:'miter'},
      dropShadow:{color:'#1b1230',alpha:1,angle:Math.PI/2,distance:3,blur:0}}});
    t.anchor.set(.5); l.texts.push(t); l.textBox.addChild(t);
  }
  const str=String(text);
  if(t.text!==str)t.text=str;
  if(t.style.fontSize!==size)t.style.fontSize=size;
  if(t.style.fill!==color)t.style.fill=color;
  t.position.set(x,y); t.scale.set(scale); t.alpha=clamp(alpha,0,1); t.visible=true;
}
function circle(g,x,y,r,color,alpha=1,width=0){
  if(r<=0||alpha<=0)return;
  g.circle(x,y,r);
  if(width)g.stroke({color,alpha,width}); else g.fill({color,alpha});
}
function line(g,x,y,tx,ty,color,width=1,alpha=1){
  g.moveTo(x,y).lineTo(tx,ty).stroke({color,width,alpha});
}
function glow(l,x,y,r,color,alpha=1){
  if(r>0)sprite(l,scene.textures.glow,x,y,r*2,r*2,color,alpha,0,'add');
}

async function initRenderer(){
  app=new PIXI.Application();
  await app.init({canvas,width:W,height:H,resolution:DPR,autoDensity:true,antialias:false,
    background:'#0d1a20',preference:'webgl',autoStart:false,sharedTicker:false});
  resize();
  app.stage.eventMode='none';
  buildBlockTextures();
  buildGroundTextures();
  buildIconTextures();
  scene.world=new PIXI.Container(); app.stage.addChild(scene.world);
  scene.ground=new PIXI.TilingSprite({texture:scene.textures.ground_bedroom,width:W+80,height:H+80});
  scene.world.addChild(scene.ground);
  for(const name of ['decals','environment','ranges','webs','hazards','orbs','enemies','pickups','shots','player','front','effects','numbers'])
    makeLayer(name,scene.world);
  makeLayer('screen',app.stage,true);
  app.stop();
}
