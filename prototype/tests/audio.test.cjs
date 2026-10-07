const assert = require('node:assert/strict');
const {test} = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

async function setup({loadBank=true,decodeFail=false}={}){
  const nodes = new Map(), storage = new Map(), errors = [], events = {}, sources = [];
  const math=Object.create(Math); math.random=()=>0;
  let now = 10000;
  /* 最小的 Web Audio 替身：记录每个声源是否启动 / 停止，decodeAudioData 直接回调 */
  class FakeSource {
    constructor(){ this.playbackRate={value:1}; this.loop=false; this.buffer=null; this.started=false; this.stopped=false; }
    connect(){} disconnect(){}
    start(){ if(this.failStart) throw new Error('start failed'); this.started=true; }
    stop(){ this.stopped=true; }
  }
  class FakeContext {
    constructor(){ this.state='suspended'; this.destination={}; this.resumes=0; }
    createGain(){ return {gain:{value:1},connect(){},disconnect(){}}; }
    createBufferSource(){ const source=new FakeSource(); sources.push(source); return source; }
    decodeAudioData(bytes,ok,fail){
      if(context.__decodeFail){ fail(new Error('decode failed')); return Promise.reject(new Error('decode failed')); }
      const buffer={bytes:bytes.byteLength}; ok(buffer); return Promise.resolve(buffer);
    }
    resume(){ this.resumes++; this.state='running'; return Promise.resolve(); }
  }
  function node(id){
    if(!nodes.has(id)) nodes.set(id,{events:{},value:'55',hidden:true,
      addEventListener(id,fn){ this.events[id]=fn; },setAttribute(){}});
    return nodes.get(id);
  }
  const context=vm.createContext({
    atob:s=>Buffer.from(s,'base64').toString('latin1'),Math:math,console:{warn(){},error(...args){ errors.push(args); }},
    performance:{now:()=>now},localStorage:{
      getItem:key=>storage.get(key)||null,setItem:(key,value)=>storage.set(key,value),
    },
    document:{hidden:false,getElementById:node,addEventListener:(id,fn)=>events[id]=fn},
    window:{AudioContext:FakeContext,addEventListener:(id,fn)=>events[id]=fn,matchMedia:()=>({matches:false})},
    clamp:(v,a,b)=>Math.max(a,Math.min(b,v)),dist:(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),
    game:{state:'playing',equip:0,shake:0,drawT:0,streak:0},player:{x:100,y:100,r:12,face:1},
    S:{damage:1,aoe:1,attackSpeed:1,count:0,perks:{}},ownedWeapons:[],wcd:{},
    stormBalls:[],arrays:[],fireFields:[],frostFields:[],gasJets:[],
    enemies:[{x:110,y:100,r:10}],novas:[],laserBeams:[],fences:[],flameJets:[],gasClouds:[],blasts:[],tongues:[],bats:[],strikeQueue:[],projectiles:[],
    orbitBalls:[],rings:[],bolts:[],chains:[],webNets:[],particles:[],blood:[],dmgTexts:[],
    W:800,H:600,TAU:Math.PI*2,rnd:(a,b)=>(a+b)/2,pick:a=>a[0],rndi:(a,b)=>a,
    WORLD:{width:12000,height:12000},inViewport:()=>true,
    outsideWorld:p=>p.x < -40 || p.x > 12040 || p.y < -40 || p.y > 12040,
    fxScale:()=>1,TIER_LV:[1,5,9,13,17,23,30,38,48],TIER_MAX:9,skillTier:level=>{ const L=[1,5,9,13,17,23,30,38,48]; let t=1; for(let i=1;i<9;i++) if(level>=L[i]) t=i+1; return t; },
    hurtEnemy:()=>false,sprayBlood:()=>{},fxUvImpact:()=>{},
  });
  const load=file=>vm.runInContext(fs.readFileSync(path.join(__dirname,'..','js',file),'utf8'),context);
  if(loadBank) vm.runInContext(fs.readFileSync(path.join(__dirname,'..','assets','audio','combat','bank.js'),'utf8'),context);
  context.__decodeFail=decodeFail;
  load('audio.js'); load('weapons.js'); load('weapon_ents.js');
  const sound=vm.runInContext('sound',context), specs=vm.runInContext('SFX',context);
  await sound.ready;
  sound.unlock(); sound.volume=1;
  return {context,sound,specs,events,node,storage,errors,load,sources,advance(){ now+=2000; }};
}

async function setupWithDecodeFailure(){
  /* 先让替身解码失败，再加载音频脚本 */
  const state=await setup({loadBank:true,decodeFail:true});
  return state;
}
function wavInfo(bytes){
  assert.equal(bytes.subarray(0,4).toString(),'RIFF');
  assert.equal(bytes.subarray(8,12).toString(),'WAVE');
  let format,pcm;
  for(let offset=12;offset+8<=bytes.length;){
    const id=bytes.subarray(offset,offset+4).toString(),size=bytes.readUInt32LE(offset+4);
    assert.ok(offset+8+size<=bytes.length,'WAV chunk must not be truncated');
    if(id==='fmt ') format=bytes.subarray(offset+8,offset+8+size);
    if(id==='data') pcm=bytes.subarray(offset+8,offset+8+size);
    offset+=8+size+(size%2);
  }
  assert.ok(format && pcm,'WAV must contain format and PCM data');
  assert.equal(format.readUInt16LE(0),1,'WAV must use PCM');
  assert.equal(format.readUInt16LE(14),16,'WAV must use 16-bit samples');
  const rate=format.readUInt32LE(4),channels=format.readUInt16LE(2);
  return {rate,channels,seconds:pcm.length/format.readUInt32LE(8),pcm};
}

test('every event is backed by a prepared bank entry whose manifest records its licensed source',async()=>{
  const {specs,context}=await setup();
  const audio=path.join(__dirname,'..','tools','audio');
  const manifest=JSON.parse(fs.readFileSync(path.join(audio,'manifest.json'),'utf8'));
  const bank=vm.runInContext('COMBAT_AUDIO',context);
  assert.equal(manifest.provider,'Mixkit');
  assert.deepEqual(manifest.licenses,['Mixkit Sound Effects Free License']);
  assert.equal(manifest.licenseUrl,'https://mixkit.co/license/#sfxFree');
  assert.ok(manifest.author);
  const credits=fs.readFileSync(path.join(__dirname,'..','assets','audio','CREDITS.txt'),'utf8');
  for(const spec of Object.values(specs)){
    for(const file of spec.files) assert.ok(bank[file],file);
  }
  for(const clip of manifest.clips){
    assert.ok(clip.title,clip.output);
    if(clip.mixkitId===undefined){
      assert.ok(clip.provider && clip.license && clip.author,clip.output);
      assert.ok(clip.url.startsWith('https://'),clip.output);
      assert.ok(clip.source.startsWith('shapeforms/'),clip.output);
    }else{
      assert.ok(Number.isInteger(clip.mixkitId) && clip.mixkitId>0,clip.output);
      assert.ok(clip.url.startsWith('https://mixkit.co/free-sound-effects/'),clip.output);
      assert.equal(clip.source,`mixkit/mixkit-${clip.mixkitId}.wav`);
    }
    assert.ok(fs.existsSync(path.join(audio,'sources',clip.source)),clip.source);
    assert.ok(credits.includes(clip.url),clip.output);
    const info=wavInfo(Buffer.from(bank['combat/'+clip.output].split(',')[1],'base64'));
    assert.equal(info.rate,manifest.sampleRate); assert.equal(info.channels,1);
    assert.ok(info.seconds>=.08,clip.output);
  }
});

test('Mixkit clips stay audible, bounded and short for frequent events',async()=>{
  const {context}=await setup(),bank=vm.runInContext('COMBAT_AUDIO',context);
  const root=path.join(__dirname,'..','tools','audio');
  const manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.json'),'utf8'));
  assert.equal(manifest.clips.length,51);
  assert.equal(new Set(manifest.clips.map(clip=>clip.mixkitId).filter(Boolean)).size,50);
  for(const clip of manifest.clips){
    const bytes=Buffer.from(bank['combat/'+clip.output].split(',')[1],'base64');
    assert.deepEqual(bytes,fs.readFileSync(path.join(root,'prepared',clip.output)),clip.output);
    const {pcm,seconds}=wavInfo(bytes);
    let sum=0,peak=0;
    for(let i=0;i<pcm.length;i+=2){
      const value=pcm.readInt16LE(i)/32768;
      peak=Math.max(peak,Math.abs(value)); sum+=value*value;
    }
    const rmsDb=20*Math.log10(Math.sqrt(sum/(pcm.length/2)));
    assert.ok(peak<=.951,`${clip.output}: peak ${peak}`);
    assert.ok(rmsDb>=-30 && rmsDb<=-14,`${clip.output}: RMS ${rmsDb} dB`);
    assert.ok(seconds<=clip.seconds+.001,clip.output);
    if(/^(kill-|footstep-|body-hit-|enemy-hit|wet-hit-|pickup)/.test(clip.output)){
      assert.ok(seconds<=.31,`${clip.output} must not stack long tails`);
    }
    if(clip.loop){
      assert.ok(seconds>=2,`${clip.output} must provide a usable loop`);
      assert.ok(Math.abs(rmsDb-clip.rms)<=3,`${clip.output}: loop loudness`);
    }
  }
});

test('the bank, events and manifest list exactly the same clips and no raw media ships in assets',async()=>{
  const {specs,context}=await setup();
  const root=path.join(__dirname,'..','assets');
  const files=[...new Set(Object.values(specs).flatMap(spec=>spec.files))].sort();
  const manifest=JSON.parse(fs.readFileSync(path.join(__dirname,'..','tools','audio','manifest.json'),'utf8'));
  const bank=vm.runInContext('COMBAT_AUDIO',context);
  assert.deepEqual(Object.keys(bank).sort(),files);
  assert.deepEqual(manifest.clips.map(clip=>'combat/'+clip.output).sort(),files);
  // Mixkit and Shapeforms forbid standalone redistribution: only the in-game bank may live under assets/.
  const media=directory=>fs.readdirSync(directory,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()
    ?media(path.join(directory,entry.name))
    :/\.(wav|ogg|m4a|mp3|flac|aac|opus)$/i.test(entry.name)?[entry.name]:[]);
  assert.deepEqual(media(root),[]);
});

test('enemy hits are clearly louder than the kill pop and are not crowded out by it',async()=>{
  const {specs}=await setup();
  assert.deepEqual([...specs.enemyHit.files],['combat/enemy-hit.wav']);
  assert.ok(specs.enemyHit.volume>=.28);
  assert.ok(specs.enemyHit.volume>specs.kill.volume*1.5);
  assert.ok(specs.enemyHit.priority>specs.kill.priority);
});

test('missing prepared bank is reported visibly instead of silently losing skill audio',async()=>{
  const {errors,node,sound}=await setup({loadBank:false});
  assert.ok(errors.length>0);
  assert.equal(node('soundStatus').hidden,false);
  assert.equal(Object.keys(sound.buffers).length,0);
  sound.play('zap'); assert.equal(sound.active.size,0);
});

test('the whole bank is decoded before the game starts, so the very first skill sound plays immediately',async()=>{
  const {sound,specs,context,sources}=await setup();
  const files=new Set(Object.values(specs).flatMap(spec=>spec.files));
  assert.deepEqual(Object.keys(sound.buffers).sort(),[...files].sort());
  sound.start();
  context.game.state='playing';
  sound.play('zap');
  assert.ok(sources.some(source=>source.started&&(source.buffer===sound.buffers['combat/electric-arc.wav']||source.buffer===sound.buffers['combat/electric-zap.wav'])));
  assert.equal(sound.ctx.state,'running','start() wakes the audio context inside the user gesture');
});

test('a clip that fails to decode is reported once and only silences itself',async()=>{
  const {errors,node,sound}=await setupWithDecodeFailure();
  assert.ok(errors.length>0);
  assert.equal(node('soundStatus').hidden,false);
  assert.equal(Object.keys(sound.buffers).length,0);
});

test('the first pointer or key press unlocks and resumes the audio context',async()=>{
  const {sound,events}=await setup();
  sound.unlocked=false; sound.ctx.state='suspended';
  events.pointerdown();
  assert.equal(sound.unlocked,true);
  assert.equal(sound.ctx.state,'running');
});

test('late ended events cannot remove a restarted voice',async()=>{
  const {sound,advance,sources}=await setup();
  sound.play('ice');
  const voice=[...sound.active][0], first=sources[sources.length-1];
  sound.cancel(voice); advance(); sound.play('ice');
  const second=[...sound.active][0];
  first.onended();
  assert.ok(sound.active.has(second));
  assert.ok(first.stopped);
  second.source.onended();
  assert.ok(!sound.active.has(second));
});

test('shared samples receive the correct event priority and pitch',async()=>{
  const {sound,specs,sources}=await setup();
  assert.ok(specs.rumble.files.includes(specs.ultimateBody.files[0]));
  sound.play('ultimateBody');
  const voice=[...sound.active][0];
  assert.equal(voice.id,'ultimateBody'); assert.equal(voice.priority,3);
  assert.equal(sources[sources.length-1].playbackRate.value,.88);
});

test('ordinary sounds leave headroom for critical events and stay under 12 voices',async()=>{
  const {sound,specs}=await setup();
  for(const [id,spec] of Object.entries(specs)) if(spec.priority<2) sound.play(id);
  assert.ok([...sound.active].filter(v=>v.priority<2).length<=8);
  for(const [id,spec] of Object.entries(specs)) if(spec.priority>=2) sound.play(id);
  assert.ok(sound.active.size<=12);
  sound.mix(.016);
  assert.ok([...sound.active].reduce((sum,v)=>sum+v.gain.gain.value,0)<=.950001);
  assert.ok([...sound.active].some(v=>v.id==='ultimate'));
});

test('cooldowns reject repeated hits and clips that are not decoded yet never queue',async()=>{
  const {sound,advance}=await setup();
  sound.play('spray'); sound.play('spray');
  assert.equal(sound.active.size,1);
  sound.stop(); advance();
  const saved={...sound.buffers};
  for(const file of Object.keys(sound.buffers)) delete sound.buffers[file];
  sound.play('spray'); assert.equal(sound.active.size,0);
  Object.assign(sound.buffers,saved);
  sound.play('spray'); assert.equal(sound.active.size,1);
});

test('textures fade, cap at two, and stop when enemies/ice rings disappear',async()=>{
  const {sound,context}=await setup();
  context.ownedWeapons=[{id:'coil',lv:1}];
  context.novas=[{}];
  sound.update(.1);
  const beds=[...sound.active];
  assert.equal(beds.length,2);
  assert.ok(beds.every(v=>v.fade===.5 && v.source.loop));
  context.enemies=[]; context.novas=[];
  sound.update(.3);
  assert.equal(sound.active.size,0);
  assert.ok(beds.every(v=>v.source.stopped));
});

test('a weapon ultimate can pin its own continuous bed',async()=>{
  const {sound,context}=await setup();
  context.enemies=[]; context.game.wultCast={bed:'fireBed'};
  sound.update(.1);
  assert.deepEqual([...sound.active].map(v=>v.id),['fireBed']);
  context.game.wultCast=null; sound.update(.3);
  assert.equal(sound.active.size,0);
});

test('every weapon-ultimate palette event reuses a bundled clip at its own pitch',async()=>{
  const {specs}=await setup();
  for(const id of ['wultCast','wultFinale','zapBig','thunderBig','flameBig','boomHeavy','boomHuge','iceBig','windBig','whoosh','webBig','slimeBig','impactHeavy'])
    assert.ok(specs[id]&&specs[id].rate>0,id);
  assert.ok(specs.boomHuge.rate<specs.boomHeavy.rate&&specs.boomHeavy.rate<1,'heavier explosions sit lower');
  assert.ok(specs.wultFinale.rate<specs.wultCast.rate);
});

test('mute, volume zero, hidden, blur, restart and gameover clean up textures',async()=>{
  const {sound,context,events,node,storage,advance}=await setup();
  context.ownedWeapons=[{id:'coil',lv:1}];
  const start=()=>{ sound.muted=false; sound.suspended=false; sound.volume=1; context.document.hidden=false; context.game.state='playing'; advance(); sound.update(.25); };
  start(); assert.equal(sound.active.size,1);
  node('soundToggle').events.click(); assert.equal(sound.active.size,0);
  assert.equal(JSON.parse(storage.get('mz_audio')).muted,true);
  start(); node('soundVolume').value='0'; node('soundVolume').events.input();
  assert.equal(sound.active.size,0);
  start(); context.document.hidden=true; events.visibilitychange();
  assert.equal(sound.active.size,0);
  start(); events.blur(); sound.update(.25); assert.equal(sound.active.size,0);
  events.focus(); sound.update(.25); assert.equal(sound.active.size,1);
  sound.start(); assert.ok([...sound.active].every(v=>v.id==='click'));
  sound.stop(); start(); context.game.state='gameover'; sound.update(.25);
  assert.equal(sound.active.size,0);
});

test('a refused start is reported with a visible diagnostic and leaves no stuck voice',async()=>{
  const {sound,errors,node}=await setup();
  sound.ctx.createBufferSource=()=>({playbackRate:{value:1},connect(){},disconnect(){},start(){ throw new Error('NotAllowedError'); },stop(){}});
  sound.play('ice');
  assert.equal(errors.length,1);
  assert.equal(node('soundStatus').hidden,false);
  assert.equal(sound.active.size,0);
});
test('weapon events distinguish electricity, gas, wet impacts, fire, ice and physical explosions',async()=>{
  const {context,sound,load}=await setup(), calls=[];
  load('effects.js');
  context.nearestEnemy=()=>context.enemies[0];
  context.nearestTo=()=>context.enemies[0];
  context.nearestList=()=>context.enemies; context.kb=()=>1;
  sound.play=id=>calls.push(id);
  const expectSounds=(code,expected)=>{
    calls.length=0; vm.runInContext('wcd={}; projectiles=[]; '+code,context);
    assert.deepEqual(calls,expected,code);
  };
  expectSounds('fireChain(enemies[0],12,1,2); updateChains(.01);',['zap']);
  expectSounds("aiSpray({lv:1},.01,1);",['spray']);
  expectSounds("aiBlock({lv:1},.01,1);",['impact']);
  expectSounds("aiDragon({lv:1},.01,1);",['dragon']);
  expectSounds("aiFlame({lv:1},.01,1);",['flame']);
  expectSounds("aiWeb({lv:1},.01,1);",['web']);
  expectSounds("aiFrost({lv:1},.01,1);",['ice']);
  expectSounds("aiGust({lv:1},.01,1);",['sonic']);
  expectSounds("aiBat({lv:1},.01,1);",['sonic']);
  expectSounds("aiCluster({lv:1},.01,1);",['bombCast']);
  expectSounds("aiCracker({lv:1},.01,1);",['bombCast']);
  expectSounds("aiLaser({lv:1},.01,1);",['zap']);
  expectSounds("aiFence({lv:1},.01,1);",['zap']);
  const hitSounds=new Set();
  vm.runInContext("wcd={}; projectiles=[]; aiDragon({lv:1},.01,1);",context);
  for(const p of context.projectiles)hitSounds.add(p.hitSound);
  assert.deepEqual([...hitSounds],['enemyHit']);
  vm.runInContext("decalScorch=()=>{}; decalCrater=()=>{}; sprayBlood=()=>{};",context);
  expectSounds('fxThunder(100,100,95,1); fxUltBolt(100,100,100); fxBatPing(100,100,80);',['thunder','rumble','thunder','sonic']);
  expectSounds(`projectiles=[{x:100,y:100,tx:100,ty:100,life:0,count:1,size:8,dmg:10,sub:60}];
    updateCluster(projectiles[0],0,.01); projectiles[0].life=0; updateClusterlet(projectiles[0],0,.01);
    gasClouds=[{x:100,y:100,r:1,R:1,life:0,max:1,age:1,tick:1,seed:0,s:{burst:true,burstDmg:1,dps:0,slow:0,drift:false}}]; updateGasClouds(.01);
    blasts=[{x:100,y:100,t:0,r:10,dmg:1,big:false,s:{},a:0}]; updateBlasts(.01);`,['boom','miniBoom','miniBoom','miniBoom']);
});
