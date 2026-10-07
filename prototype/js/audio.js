'use strict';

/* 音效来自 Mixkit 与 Shapeforms Audio（见 assets/audio/CREDITS.txt），由 tools/prepare-audio.py 预处理后内联进 combat/bank.js。
   每个事件可挂多个变体，播放时随机取用；rate 固定回放速度，未写则每次随机微调以避免机械重复。 */
const SFX = {
  click:    {files:['combat/ui-click.wav'], volume:.55, gap:.08, priority:3},
  zap:      {files:['combat/electric-arc.wav','combat/electric-zap.wav'], volume:.48, gap:.14, priority:1},
  lampHit:  {files:['combat/electric-hit.wav'], volume:.30, gap:.16, priority:1},
  spray:    {files:['combat/spray-1.wav','combat/spray-2.wav'], volume:.30, gap:.24, priority:1},
  frog:     {files:['combat/frog-spit-1.wav','combat/frog-spit-2.wav'], volume:.30, gap:.30, priority:1},
  dragon:   {files:['combat/wing-swish-1.wav','combat/wing-swish-2.wav'], volume:.21, gap:.25, priority:0},
  flame:    {files:['combat/fire-launch-1.wav','combat/fire-launch-2.wav'], volume:.33, gap:.30, priority:1},
  fireHit:  {files:['combat/fire-hit.wav'], volume:.20, gap:.25, priority:0},
  wetHit:   {files:['combat/wet-hit-1.wav','combat/wet-hit-2.wav'], volume:.18, gap:.16, priority:0},
  impact:   {files:['combat/body-hit-1.wav','combat/body-hit-2.wav'], volume:.17, gap:.18, priority:0},
  enemyHit: {files:['combat/enemy-hit.wav'], volume:.30, gap:.12, priority:1},
  boom:     {files:['combat/explosion-1.wav','combat/explosion-2.wav'], volume:.44, gap:.30, priority:1},
  miniBoom: {files:['combat/mini-boom-1.wav','combat/mini-boom-2.wav'], volume:.24, gap:.22, priority:0},
  bombCast: {files:['combat/bomb-launch-1.wav','combat/bomb-launch-2.wav'], volume:.25, gap:.5, priority:1},
  ice:      {files:['combat/ice-shatter-1.wav','combat/ice-shatter-2.wav'], volume:.28, gap:.40, priority:1},
  foot:     {files:['combat/footstep-1.wav','combat/footstep-2.wav'], volume:.12, gap:.27, priority:0},
  web:      {files:['combat/web-cast-1.wav','combat/web-cast-2.wav'], volume:.22, gap:.55, priority:1},
  sonic:    {files:['combat/sonic-1.wav','combat/sonic-2.wav'], volume:.25, gap:.5, priority:1},
  vortex:   {files:['combat/vortex-start.wav'], volume:.30, gap:.7, priority:1},
  collapse: {files:['combat/vortex-end.wav'], volume:.34, gap:.5, priority:1, rate:.9},
  thunder:  {files:['combat/electric-burst.wav'], volume:.55, gap:.4, priority:2, rate:1},
  rumble:   {files:['combat/thunder-body-1.wav','combat/thunder-body-2.wav'], volume:.28, gap:1.2, priority:2, rate:1},
  ultimate: {files:['combat/ultimate-burst.wav'], volume:.75, gap:1, priority:3, rate:1},
  ultimateBody:{files:['combat/thunder-body-2.wav'], volume:.40, gap:1, priority:3, rate:.88},
  electricBed:{files:['combat/electric-loop.wav'], volume:.13, gap:.8, priority:0, rate:1, loop:true},
  fireBed:  {files:['combat/fire-loop.wav'], volume:.14, gap:.8, priority:0, rate:1, loop:true},
  windBed:  {files:['combat/vortex-loop.wav'], volume:.16, gap:.8, priority:0, rate:1, loop:true},
  pickup:   {files:['combat/pickup.wav'], volume:.45, gap:.25, priority:3},
  level:    {files:['combat/level-up.wav'], volume:.42, gap:.7, priority:3},
  wave:     {files:['combat/wave-start.wav'], volume:.32, gap:1, priority:2},
  warning:  {files:['combat/warning.wav'], volume:.50, gap:1, priority:3},
  hurt:     {files:['combat/hurt.wav'], volume:.50, gap:.45, priority:2, rate:.9},
  gameover: {files:['combat/game-over.wav'], volume:.45, gap:1, priority:3, rate:1},
  kill:     {files:['combat/kill-1.wav','combat/kill-2.wav','combat/kill-3.wav'], volume:.16, gap:.06, priority:0},
  killBig:  {files:['combat/kill-big.wav'], volume:.30, gap:.15, priority:1},
  /* 武器大招专用：同一批素材换音高 / 音量，拼出「起手 → 持续 → 高潮 → 收尾」的层次。音高越低越厚重（用于高形态与终局爆发），越高越清脆（用于碎裂与连击） */
  wultCast:   {files:['combat/ultimate-burst.wav'], volume:.52, gap:1, priority:3, rate:1.18},
  wultFinale: {files:['combat/ultimate-burst.wav'], volume:.64, gap:1, priority:3, rate:.8},
  zapBig:     {files:['combat/electric-arc.wav'], volume:.52, gap:.25, priority:1, rate:.8},
  thunderBig: {files:['combat/electric-burst.wav'], volume:.6, gap:.5, priority:2, rate:.72},
  thunderCrack:{files:['combat/electric-burst.wav'], volume:.42, gap:.18, priority:1, rate:1.25},
  flameBig:   {files:['combat/fire-launch-1.wav','combat/fire-launch-2.wav'], volume:.45, gap:.4, priority:1, rate:.75},
  fireRoar:   {files:['combat/fire-launch-1.wav'], volume:.52, gap:.9, priority:2, rate:.55},
  fireBlast:  {files:['combat/fire-hit.wav'], volume:.36, gap:.22, priority:1, rate:.72},
  boomHeavy:  {files:['combat/explosion-1.wav'], volume:.6, gap:.35, priority:2, rate:.72},
  boomHuge:   {files:['combat/explosion-2.wav'], volume:.7, gap:.8, priority:2, rate:.55},
  crackle:    {files:['combat/mini-boom-1.wav','combat/mini-boom-2.wav'], volume:.2, gap:.08, priority:0, rate:1.3},
  iceBig:     {files:['combat/ice-shatter-1.wav','combat/ice-shatter-2.wav'], volume:.42, gap:.3, priority:1, rate:.78},
  iceCrack:   {files:['combat/ice-shatter-1.wav','combat/ice-shatter-2.wav'], volume:.28, gap:.15, priority:0, rate:1.25},
  windBig:    {files:['combat/vortex-start.wav'], volume:.42, gap:.8, priority:2, rate:.8},
  whoosh:     {files:['combat/wing-swish-1.wav','combat/wing-swish-2.wav'], volume:.36, gap:.3, priority:1, rate:.75},
  sonicBig:   {files:['combat/sonic-1.wav','combat/sonic-2.wav'], volume:.4, gap:.6, priority:1, rate:.7},
  webBig:     {files:['combat/web-cast-1.wav','combat/web-cast-2.wav'], volume:.36, gap:.5, priority:1, rate:.75},
  webSnap:    {files:['combat/web-cast-1.wav','combat/web-cast-2.wav'], volume:.24, gap:.15, priority:0, rate:1.3},
  slimeBig:   {files:['combat/spray-1.wav','combat/spray-2.wav'], volume:.4, gap:.5, priority:1, rate:.7},
  wetBig:     {files:['combat/wet-hit-1.wav','combat/wet-hit-2.wav'], volume:.3, gap:.2, priority:0, rate:.65},
  impactHeavy:{files:['combat/body-hit-1.wav','combat/body-hit-2.wav'], volume:.4, gap:.3, priority:1, rate:.6},
  flutter:    {files:['combat/wing-swish-1.wav','combat/wing-swish-2.wav'], volume:.24, gap:.15, priority:0, rate:1.4},
};

const sound = {
  unlocked:false, muted:false, suspended:false, volume:.55, headroom:1, ctx:null, master:null, buffers:{}, pools:{}, last:{}, active:new Set(), failures:new Set(), hushUntil:0, ready:Promise.resolve(),
  /* 蚊王警报：突然静音，只有 force 的警报/低频音可以发声 */
  hush(seconds){ this.stop(); this.hushUntil=performance.now()/1000+seconds; },
  init(){
    try{
      const saved=JSON.parse(localStorage.getItem('mz_audio')||'null');
      if(saved && typeof saved.muted==='boolean' && Number.isFinite(saved.volume)){
        this.muted=saved.muted; this.volume=clamp(saved.volume,0,1);
      }
    }catch(error){ console.warn('音效偏好读取失败。',error); }
    for(const [id,spec] of Object.entries(SFX)) this.pools[id]=[...spec.files];
    /* Web Audio：页面一加载就把整个音效仓库解码成内存里的 PCM，播放时零延迟、可无限叠层；
       旧的 <audio> 方案要等浏览器逐个懒加载 / 解码 base64，进游戏后要隔几秒才有声音。 */
    const Context=window.AudioContext||window.webkitAudioContext;
    if(Context){
      try{
        this.ctx=new Context({latencyHint:'interactive'});
        this.master=this.ctx.createGain(); this.master.connect(this.ctx.destination);
      }catch(error){ this.ctx=null; this.report('AudioContext',error); }
    }else this.report('AudioContext',new Error('当前浏览器不支持 Web Audio。'));
    this.ready=this.load();
    const toggle=document.getElementById('soundToggle'), slider=document.getElementById('soundVolume');
    slider.value=String(Math.round(this.volume*100));
    toggle.addEventListener('click',()=>{
      this.unlock(); this.muted=!this.muted; this.refresh(); this.save();
      if(this.muted) this.stop(); else this.play('click',{ui:true});
    });
    slider.addEventListener('input',()=>{
      this.unlock(); this.volume=Number(slider.value)/100;
      if(this.volume===0) this.stop(); else this.mix(0);
      this.refresh(); this.save();
    });
    slider.addEventListener('change',()=>this.play('click',{ui:true}));
    /* 浏览器要求用户手势后才允许发声：第一次点击 / 按键就把音频上下文唤醒 */
    for(const type of ['pointerdown','keydown']) document.addEventListener(type,()=>this.unlock(),true);
    document.addEventListener('visibilitychange',()=>{ if(document.hidden) this.stop(); });
    window.addEventListener('blur',()=>{ this.suspended=true; this.stop(); });
    window.addEventListener('focus',()=>{ this.suspended=false; });
    this.refresh();
  },
  /* 解码整个仓库：并行解码，单个失败只影响它自己；返回的 Promise 永远 resolve，供启动按钮等待 */
  async load(){
    const files=[...new Set(Object.values(SFX).flatMap(spec=>spec.files))];
    const bank=typeof COMBAT_AUDIO==='undefined'?null:COMBAT_AUDIO;
    await Promise.all(files.map(async file=>{
      const source=bank&&bank[file];
      if(!source){ this.report(file,new Error('Prepared audio bank entry is missing.')); return; }
      if(!this.ctx) return;
      try{ this.buffers[file]=await this.decode(source); }
      catch(error){ this.report(file,error); }
    }));
  },
  decode(source){
    const text=atob(source.slice(source.indexOf(',')+1)), bytes=new Uint8Array(text.length);
    for(let i=0;i<text.length;i++) bytes[i]=text.charCodeAt(i);
    return new Promise((resolve,reject)=>{
      const pending=this.ctx.decodeAudioData(bytes.buffer,resolve,reject);
      if(pending&&pending.catch) pending.catch(reject);
    });
  },
  unlock(){
    this.unlocked=true;
    if(this.ctx&&this.ctx.state!=='running'&&this.ctx.resume) this.ctx.resume().catch(()=>{});
  },
  report(key,error){
    if(this.failures.has(key)) return;
    this.failures.add(key); console.error('Audio: '+key,error);
    const status=document.getElementById('soundStatus');
    status.hidden=false; status.textContent='部分音效无法播放，请检查本地音频文件或浏览器权限。';
  },
  refresh(){
    const button=document.getElementById('soundToggle');
    button.textContent=this.muted?'音效：关闭':'音效：开启';
    button.setAttribute('aria-pressed',String(!this.muted));
    document.getElementById('soundVolume').setAttribute('aria-valuetext',Math.round(this.volume*100)+'%');
  },
  save(){
    try{ localStorage.setItem('mz_audio',JSON.stringify({muted:this.muted,volume:this.volume})); }
    catch(error){ console.warn('音效偏好保存失败。',error); }
  },
  stop(){
    for(const voice of [...this.active]){
      if(SFX[voice.id].loop) delete this.last[voice.id];
      this.cancel(voice);
    }
    this.active.clear(); this.headroom=1;
  },
  cancel(voice){
    voice.token++; this.active.delete(voice);
    try{ voice.source.stop(); }catch(error){ /* 还没开始或已经结束 */ }
    try{ voice.source.disconnect(); voice.gain.disconnect(); }catch(error){ /* 已经断开 */ }
  },
  start(){
    this.stop(); this.last={}; this.hushUntil=0; this.suspended=false; this.unlock(); this.play('click',{ui:true});
  },
  update(dt){
    const beds=[];
    if(game.state==='playing' && !document.hidden && !this.suspended && performance.now()/1000>=this.hushUntil){
      /* 武器大招自带的持续底噪（演员在 start 里设 U.bed）优先于场上其它持续音 */
      if(game.wultCast&&game.wultCast.bed) beds.push(game.wultCast.bed);
      if(novas.length||projectiles.some(p=>p.type==='gust')) beds.push('windBed');
      if(laserBeams.length||fences.length||arrays.length) beds.push('electricBed');
      const eq=typeof equippedWeapon==='function'?equippedWeapon():null, coil=eq&&eq.id==='coil'?eq:null;
      if(flameJets.length||fireFields.length||(coil && enemies.some(e=>dist(e,player)<wStats('coil',coil.lv).radius+e.r))) beds.push('fireBed');
    }
    const wanted=new Set(beds.slice(0,2));
    for(const voice of this.active) if(SFX[voice.id].loop) voice.wanted=wanted.has(voice.id);
    for(const id of wanted){
      if(![...this.active].some(v=>v.id===id)) this.play(id);
    }
    this.mix(dt);
  },
  mix(dt){
    const duck=[...this.active].some(v=>v.priority>=2)? .55:1;
    const gains=[]; let total=0;
    for(const voice of [...this.active]){
      const spec=SFX[voice.id];
      if(spec.loop){
        voice.fade=clamp(voice.fade+(voice.wanted?1:-1)*dt/.2,0,1);
        if(!voice.wanted && voice.fade===0){ this.cancel(voice); continue; }
      }
      const gain=this.volume*spec.volume*voice.fade*(voice.priority<2?duck:1);
      gains.push({voice,gain}); total+=gain;
    }
    const ceiling=total>.95?.95/total:1;
    this.headroom=ceiling<this.headroom?ceiling:Math.min(ceiling,this.headroom+dt*4);
    for(const {voice,gain} of gains){ voice.level=gain*this.headroom; voice.gain.gain.value=voice.level; }
  },
  play(id,options={}){
    if(!this.unlocked || this.muted || this.suspended || this.volume===0 || document.hidden) return;
    if(!options.ui && game.state!=='playing') return;
    if(!options.force && !options.ui && this.hushUntil>performance.now()/1000) return;
    const spec=SFX[id];
    if(!spec){ this.report(id,new Error('Unknown sound event.')); return; }
    if(!this.ctx) return;
    if(spec.loop && [...this.active].filter(v=>SFX[v.id].loop).length>=2) return;
    const now=performance.now()/1000;
    if(this.last[id]!==undefined && now-this.last[id]<spec.gap) return;
    const ready=spec.files.filter(file=>this.buffers[file]);
    // 还没解码完的音效直接放弃而不排队：延后的受击声会和画面对不上。
    if(!ready.length) return;
    const file=ready[Math.floor(Math.random()*ready.length)];
    // 给雷电、伤害、升级和警报这些关键音留出 4 个声部。
    if(spec.priority<2 && [...this.active].filter(v=>v.priority<2).length>=8){
      const victim=[...this.active].find(v=>v.priority<spec.priority);
      if(!victim) return;
      this.cancel(victim);
    }
    if(this.active.size>=12){
      const victim=[...this.active].find(v=>v.priority<spec.priority);
      if(!victim) return;
      this.cancel(victim);
    }
    this.last[id]=now;
    const source=this.ctx.createBufferSource(), gain=this.ctx.createGain();
    source.buffer=this.buffers[file]; source.loop=!!spec.loop;
    source.playbackRate.value=spec.rate||(.97+Math.random()*.06);
    const voice={id,priority:spec.priority,source,gain,token:0,fade:spec.loop?0:1,wanted:!!spec.loop,level:0};
    voice.level=this.volume*spec.volume*voice.fade; gain.gain.value=voice.level;
    source.connect(gain); gain.connect(this.master);
    const token=voice.token;
    // 迟到的 ended 事件不能误删已经被取消并复用的声部。
    source.onended=()=>{ if(voice.token===token){ voice.token++; this.active.delete(voice); try{ source.disconnect(); gain.disconnect(); }catch(error){ /* 已经断开 */ } } };
    this.active.add(voice);
    try{ source.start(0); }
    catch(error){ this.active.delete(voice); this.report(id,error); return; }
    if(this.ctx.state==='suspended'&&this.ctx.resume) this.ctx.resume().catch(()=>{});
  },
};
sound.init();
