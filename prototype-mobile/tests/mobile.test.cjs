const { test }=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');

function setup(){
  function node(){
    const events={}, captured=new Set();
    return { events,style:{},classList:{add(){},remove(){}},clientWidth:120,clientHeight:120,
      addEventListener(type,fn){(events[type]??=[]).push(fn);},
      dispatch(type,props={}){for(const fn of events[type]||[])fn({pointerId:1,clientX:0,clientY:0,button:0,preventDefault(){},...props});},
      setPointerCapture(id){captured.add(id);},hasPointerCapture(id){return captured.has(id);},releasePointerCapture(id){captured.delete(id);},
      getBoundingClientRect(){return this.rect||{width:390,height:560};} };
  }
  const nodes=new Map();
  const get=id=>{if(!nodes.has(id))nodes.set(id,node());return nodes.get(id);};
  const win=node(),doc=node(); win.innerWidth=390;win.innerHeight=844;win.devicePixelRatio=3;win.MOBILE_PAUSED=false;
  doc.getElementById=get;doc.body=node();doc.hidden=false;
  const ctx=vm.createContext({window:win,document:doc,performance:{now:()=>1000},console,
    game:{state:'playing'},sound:{unlock(){},stop(){},hushUntil:4},
    ResizeObserver:class{observe(){}},MobileUI:{isOpen(){return !!get('mobileSheet').open;},openPause(){get('mobileSheet').open=true;}},
  });
  const run=code=>vm.runInContext(code,ctx);
  const load=file=>run(fs.readFileSync(path.join(__dirname,'../src',file),'utf8'));
  load('viewport.js');load('input.js');
  return {get,run,load,win,doc,ctx};
}
test('摇杆和第二触点技能可并发，归一化不超过桌面速度',()=>{
  const {get,run}=setup();
  get('joyPad').dispatch('pointerdown');
  get('joyPad').dispatch('pointermove',{clientX:90,clientY:90});
  const move=run('getMove()');assert.ok(Math.abs(Math.hypot(move.x,move.y)-1)<1e-12);
  get('btnDash').dispatch('pointerdown',{pointerId:2});
  assert.equal(run('takePress("dash")'),true);assert.equal(run('takePress("dash")'),false);
  assert.equal(run('joy.id'),1);assert.ok(run('getMove().x')>0);
  get('joyPad').dispatch('pointerup',{pointerId:2});assert.equal(run('joy.active'),true);
  get('btnUlt').dispatch('pointerdown',{pointerId:2});
  get('joyPad').dispatch('pointerup');
  assert.equal(run('takePress("ult")'),true,'松开移动手指不能吞掉另一手的技能');
  get('joyPad').dispatch('pointerdown');
  get('joyPad').dispatch('pointercancel');assert.equal(run('joy.active'),false);assert.equal(run('getMove().x'),0);
  get('btnWUlt').dispatch('click',{detail:0});assert.equal(run('takePress("wult")'),true);
  get('btnWUlt').dispatch('click',{detail:1});assert.equal(run('takePress("wult")'),false,'触屏合成 click 不能重复释放');
});
test('失去捕获、失焦和暂停都清理输入，弹框期间不能缓存技能',()=>{
  const {get,run,win}=setup();
  for(const end of ['lostpointercapture','pointerup']){
    get('joyPad').dispatch('pointerdown');get('joyPad').dispatch('pointermove',{clientX:60});
    get('joyPad').dispatch(end);assert.equal(run('joy.active'),false);
  }
  get('joyPad').dispatch('pointerdown');win.dispatch('blur');assert.equal(run('joy.active'),false);
  win.MOBILE_PAUSED=true;get('btnUlt').dispatch('pointerdown',{pointerId:2});get('joyPad').dispatch('pointerdown');
  assert.equal(run('takePress("ult")'),false);assert.equal(run('joy.active'),false);
});
test('逻辑短边720、整幅等比显示，锁定后旋转不改变判定区域',()=>{
  const {get,run}=setup();
  const portrait=run('mobileViewport()');assert.equal(portrait.width,720);assert.ok(portrait.height>=720);
  assert.ok(portrait.resolution<=1.5);
  run('MOBILE_VIEW.locked=true');get('battlefield').rect={width:844,height:220};
  const rotated=run('mobileViewport()');assert.equal(rotated.width,portrait.width);assert.equal(rotated.height,portrait.height);
  assert.ok(rotated.cssWidth<=844);assert.ok(rotated.cssHeight<=220);
  assert.ok(Math.abs(rotated.cssWidth/rotated.cssHeight-rotated.width/rotated.height)<1e-12);
});
test('暂停冻结整个循环，恢复不追赶后台时间且保留警报静音剩余量',()=>{
  const {run,load,doc,get}=setup();
  run('var last=0,calls=0,resets=0; function loop(){calls++;} function resetGame(){resets++;} function resize(){mobileViewport();}');
  load('runtime.js');run('loop(1000); mobilePause(); loop(100000);');
  assert.equal(run('calls'),1);assert.equal(run('last'),100000);assert.equal(run('game.state'),'playing');
  run('mobileResume();loop(101000);');assert.equal(run('calls'),2);assert.equal(run('sound.hushUntil'),4);
  doc.hidden=true;run('mobilePause();mobileResume();loop(102000);');assert.equal(run('calls'),2);
  doc.hidden=false;run('resetGame(1);');assert.equal(run('window.MOBILE_PAUSED'),false);assert.equal(run('MOBILE_VIEW.locked'),true);
  run('mobileInterrupt("后台")');assert.equal(get('mobileSheet').open,true);
});
