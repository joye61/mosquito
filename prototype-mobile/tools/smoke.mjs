/* 使用本机 Chromium 的移动设备模拟，检查实际页面、触控、暂停和旋转；截图用于人工复核。 */
import { existsSync, mkdtempSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const root=join(dirname(fileURLToPath(import.meta.url)),'..');
const url=process.argv[2]||'http://127.0.0.1:4174/';
const browser=[process.env.CHROME_PATH,'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p));
if(!browser)throw new Error('未找到 Chrome / Edge；请通过 CHROME_PATH 指定浏览器');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const profile=mkdtempSync(join(tmpdir(),'mosquito-mobile-'));
const child=spawn(browser,['--headless=new','--no-first-run','--no-default-browser-check','--mute-audio',
  '--use-angle=swiftshader','--enable-unsafe-swiftshader','--remote-debugging-port=0','--remote-allow-origins=*',
  '--user-data-dir='+profile,'about:blank'],{windowsHide:true,stdio:'ignore'});
let socket;
try {
  let port;
  for(let i=0;i<80;i++){
    try{port=Number(readFileSync(join(profile,'DevToolsActivePort'),'utf8').split('\n')[0]);}catch{}
    if(port)break;await sleep(250);
  }
  assert.ok(port,'浏览器未启动');
  const targets=await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  socket=new WebSocket(targets.find(p=>p.type==='page').webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{socket.onopen=resolve;socket.onerror=reject;});
  const pending=new Map(),errors=[];let serial=0;
  socket.onmessage=e=>{
    const m=JSON.parse(e.data);
    if(m.id){const p=pending.get(m.id);if(!p)return;pending.delete(m.id);clearTimeout(p.timer);m.error?p.reject(new Error(m.error.message)):p.resolve(m.result);}
    if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);
    if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error')errors.push(m.params.args.map(a=>a.value||a.description).join(' '));
  };
  const send=(method,params={})=>new Promise((resolve,reject)=>{
    const id=++serial,timer=setTimeout(()=>{pending.delete(id);reject(new Error('浏览器响应超时：'+method));},30000);
    pending.set(id,{resolve,reject,timer});socket.send(JSON.stringify({id,method,params}));
  });
  const evaluate=async expression=>{
    const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
    if(r.exceptionDetails)throw new Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
    return r.result.value;
  };
  const metrics=async(width,height)=>{
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:2,mobile:true});
    await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});await sleep(250);
  };
  const shots=join(root,'tools/shots');mkdirSync(shots,{recursive:true});
  const shot=async name=>writeFileSync(join(shots,name+'.png'),Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64'));
  await send('Runtime.enable');await send('Page.enable');await metrics(390,844);await send('Page.navigate',{url});
  let ready=false;
  for(let i=0;i<120;i++){
    await sleep(250);
    try{ready=await evaluate('!!window.RUNTIME_READY && !document.getElementById("startBtn").disabled');}catch{}
    if(ready)break;
  }
  assert.ok(ready,'引擎没有完成启动：'+errors.join('\n'));
  assert.ok(await evaluate('Object.keys(COMBAT_AUDIO).length>0 && Object.keys(sound.buffers).length===Object.keys(COMBAT_AUDIO).length'),'音频数据未完全解码');
  await shot('menu-390');
  await evaluate('document.getElementById("weaponSelectBtn").click();');
  assert.equal(await evaluate('document.querySelectorAll("#weaponPick button").length'),15);
  await evaluate('document.querySelector("[data-weapon=frost]").click();');
  assert.equal(await evaluate('RUN_SELECTION.weapon'),'frost');await shot('weapons-390');
  await evaluate('document.querySelector("[data-weapon=block]").click(); document.getElementById("weaponConfirm").click(); document.getElementById("stageSelectBtn").click();');
  assert.equal(await evaluate('document.querySelectorAll("#stagePick button").length'),8);
  await shot('stages-390');await evaluate('document.querySelector(\'[data-stage="1"]\').click();');
  for(const [width,height] of [[320,568],[390,844],[430,932],[844,390]]){
    await metrics(width,height);
    assert.ok(await evaluate('document.documentElement.scrollWidth<=window.innerWidth+1'),'页面横向溢出 '+width);
    assert.ok(await evaluate('document.getElementById("startBtn").getBoundingClientRect().width>=44'),'开始按钮触控尺寸过小');
    await shot('menu-'+width);
  }
  await metrics(390,844);
  await evaluate('document.getElementById("startBtn").click(); app.stop(); render(); updateHUD(); app.renderer.render(app.stage);');
  assert.equal(await evaluate('game.state'),'playing');
  const layout=await evaluate('({w:W,h:H,canvas:canvas.getBoundingClientRect().toJSON(),zone:document.getElementById("battlefield").getBoundingClientRect().toJSON()})');
  assert.ok(Math.min(layout.w,layout.h)>=720);assert.ok(layout.canvas.width<=layout.zone.width+1&&layout.canvas.height<=layout.zone.height+1);
  /* 真正的双指事件经过浏览器命中测试与 pointer capture。 */
  const points=await evaluate('Object.fromEntries(["joyPad","btnDash"].map(id=>{const r=document.getElementById(id).getBoundingClientRect();return [id,{x:r.x+r.width/2,y:r.y+r.height/2}]}))');
  const a={...points.joyPad,id:1},b={...points.btnDash,id:2};
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[a]});
  await send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{...a,x:a.x+35}]});
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...a,x:a.x+35},b]});
  assert.ok(await evaluate('joy.active && getMove().x>0 && takePress("dash")'),'双指移动与冲刺未并发');
  await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  assert.equal(await evaluate('joy.active'),false);
  await evaluate('player.inv=999; for(let i=0;i<120;i++){FX.raw=.05;update(.05);} render();updateHUD();app.renderer.render(app.stage);');
  assert.ok(await evaluate('game.time>=5.9 && enemies.length>0'),'战斗循环未推进');
  await shot('battle-390');
  await evaluate('gainXp(game.xpNeed); updatePickups(.01); perkApply("dmg",3);applyBuff("shield"); updateHUD();render();app.renderer.render(app.stage);');
  const choices=await evaluate('JSON.stringify(pickups)');
  for(const panel of ['stats','perks','map','chests','guide','settings']){
    await evaluate(`MobileUI.openPanel(${JSON.stringify(panel)});`);
    assert.equal(await evaluate('window.MOBILE_PAUSED && document.getElementById("playShell").inert'),true,'详情未冻结后台交互：'+panel);
    const t=await evaluate('game.time');await evaluate('loop(performance.now()+10000);');assert.equal(await evaluate('game.time'),t);
    assert.equal(await evaluate('JSON.stringify(pickups)'),choices,'读取详情不应领取或改变宝箱');
    await shot(panel+'-390');await evaluate('MobileUI.closePanel();');
  }
  await evaluate('MobileUI.openPause("测试暂停");');
  const frozen=await evaluate('JSON.stringify([game.time,player.hp,game.wultCd,FX.t])');
  await evaluate('loop(performance.now()+60000);');
  assert.equal(await evaluate('JSON.stringify([game.time,player.hp,game.wultCd,FX.t])'),frozen,'暂停仍在推进战斗');
  await shot('pause-390');
  await evaluate('MobileUI.closePanel();');assert.equal(await evaluate('window.MOBILE_PAUSED'),false);
  await metrics(844,390);
  assert.deepEqual(await evaluate('[W,H]'),[layout.w,layout.h],'旋转改变了单局场地尺寸');
  assert.equal(await evaluate('window.MOBILE_PAUSED'),true,'旋转没有暂停');
  await shot('rotation');
  await evaluate('MobileUI.closePanel(); resetGame(8,"frost","boss"); app.stop(); player.inv=999; for(let i=0;i<180;i++){FX.raw=.05;update(.05);} render();updateHUD();app.renderer.render(app.stage);');
  assert.equal(await evaluate('game.mode'),'boss');assert.ok(await evaluate('enemies.some(e=>e.king)'),'蚊王挑战未生成蚊王');
  await shot('boss-landscape');
  await evaluate('gameOver();');assert.equal(await evaluate('document.getElementById("gameover").classList.contains("hidden")'),false);
  await shot('result-landscape');await evaluate('document.getElementById("restartBtn").click();');
  assert.deepEqual(await evaluate('[game.stage,game.runWeapon,game.mode]'),[8,'frost','boss'],'重开丢失原选择');
  await evaluate('MobileUI.openPause();document.getElementById("quitBtn").click();');
  assert.equal(await evaluate('MobileUI.panel'),'confirm');assert.equal(await evaluate('game.state'),'playing');
  await evaluate('document.getElementById("cancelQuit").click();');assert.equal(await evaluate('MobileUI.panel'),'pause');
  await evaluate('document.getElementById("quitBtn").click();document.getElementById("confirmQuit").click();');
  assert.equal(await evaluate('game.state'),'menu');assert.equal(await evaluate('document.getElementById("startScreen").inert'),false);
  for(const [width,height] of [[320,568],[430,932]]){
    await metrics(width,height);await evaluate('resetGame(1);app.stop();render();updateHUD();app.renderer.render(app.stage);');
    const bounds=await evaluate('Object.fromEntries(["joyPad","btnDash","btnUlt","btnWUlt","game"].map(id=>[id,document.getElementById(id).getBoundingClientRect().toJSON()]))');
    for(const [id,r] of Object.entries(bounds)){
      assert.ok(r.x>=-1&&r.y>=-1&&r.right<=width+1&&r.bottom<=height+1,'控件超出屏幕：'+id+' '+width);
      if(id!=='game'){assert.ok(r.width>=44&&r.height>=44,'触控目标过小：'+id);assert.ok(r.y>=bounds.game.bottom-1,'操作区覆盖战场：'+id);}
    }
    await shot('battle-'+width);await evaluate('quitToMenu();');
  }
  assert.equal(await evaluate('RECORD_KEY'),'mz_mobile_records_stages');
  assert.deepEqual(errors,[],'浏览器存在运行时错误');
  console.log('移动浏览器检查通过：4种屏幕尺寸、8关15武器选择、音频、真实双指触控、战斗、6种详情、暂停、旋转、蚊王、结算重开与退出确认。截图：'+shots);
} finally { socket?.close();child.kill(); }
