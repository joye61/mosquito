'use strict';
/* 手机独立界面：只读取共享战斗数据，选择与技能仍交由共享游戏逻辑处理。 */
const PHASE_LABEL={hunt:'波次战',wipe:'清场中',intro:'蚊王登场',boss:'蚊王战',clear:'关卡完成',warning:'蚊王警报'};
const $=id=>document.getElementById(id);
const UI={stage:1,level:1,warn:0,card:false,lastHtml:{},perkPulse:{},engineReady:false,wultId:'',hudAt:-1};
const WEAPON_ORDER=Object.keys(WEAPONS);
const RUN_SELECTION={
  stage:Math.min(STAGE_COUNT,Math.max(1,Math.floor(Number(URL_PARAMS.get('stage')))||1)),
  weapon:WEAPONS[URL_PARAMS.get('weapon')]?URL_PARAMS.get('weapon'):'block',
  mode:URL_PARAMS.get('mode')==='boss'?'boss':'stage',
};
const RUN_MODES=[{id:'stage',name:'闯关模式',sub:'走过八关，清场到底'},{id:'boss',name:'蚊王挑战',sub:'跳过波次，直接开战'}];
const PANEL_TITLES={stage:'选择出发地点',weapon:'选择起手武器',pause:'行动暂停',stats:'人物与武器',perks:'本局增益',map:'战术地图',chests:'地上宝箱',guide:'玩法与操作',settings:'音效与画面',confirm:'返回主菜单'};
function setText(id,value){const text=String(value);if(UI.lastHtml[id]!==text){UI.lastHtml[id]=text;$(id).textContent=text;}}
function setHtml(id,value){if(UI.lastHtml[id]!==value){UI.lastHtml[id]=value;$(id).innerHTML=value;uiRefreshIcons($(id));}}
function uiIconSpan(key,px=24,cls=''){return key?`<span class="${cls} ico" data-ico="${key}" data-px="${px}"></span>`:'';}
function uiRefreshIcons(root=document){
  if(typeof iconHTML!=='function')return;
  const nodes=[...(root.matches?.('.ico[data-ico]')?[root]:[]),...(root.querySelectorAll?.('.ico[data-ico]')||[])];
  for(const node of nodes){const key=node.dataset.ico,px=Number(node.dataset.px)||24,sig=key+'@'+px;if(!key||node.dataset.fillSig===sig)continue;node.innerHTML=iconHTML(key,px);node.dataset.fillSig=sig;}
}
function selectSound(){sound.play('click',{ui:true});}
function choiceButton(box,html,onClick){const button=document.createElement('button');button.type='button';button.innerHTML=html;button.addEventListener('click',()=>{selectSound();onClick();});box.appendChild(button);return button;}
function buildModePicker(){
  $('modePick').innerHTML='';
  RUN_MODES.forEach(mode=>{const b=choiceButton($('modePick'),`${mode.name}<small>${mode.sub}</small>`,()=>{RUN_SELECTION.mode=mode.id;updateRunSelection();});b.dataset.mode=mode.id;});
}
function buildStagePicker(){
  $('stagePick').innerHTML='';
  STAGES.forEach((sp,index)=>{const b=choiceButton($('stagePick'),'',()=>{RUN_SELECTION.stage=index+1;updateRunSelection();MobileUI.closePanel();});b.className='stage-option';b.dataset.stage=String(index+1);});
}
function buildWeaponPicker(){
  $('weaponPick').innerHTML='';
  WEAPON_ORDER.forEach(id=>{const weapon=WEAPONS[id];const b=choiceButton($('weaponPick'),`${uiIconSpan(weapon.ico,32)}<b>${weapon.name}</b><small>${weapon.el}系 · ${weapon.role}</small>`,()=>{RUN_SELECTION.weapon=id;updateRunSelection();});b.className='weapon-option';b.dataset.weapon=id;b.style.setProperty('--wc',WEAPON_COLOR[id]||'#99e8c2');});
  uiRefreshIcons($('weaponPick'));
}
function updateRunSelection(){
  const {stage,weapon:weaponId,mode}=RUN_SELECTION,boss=mode==='boss',sp=STAGES[stage-1],king=KINGS[stage-1],weapon=WEAPONS[weaponId],ult=WEAPON_ULT.list[weaponId];
  const mark=(box,test)=>{for(const b of box.children){const selected=test(b);b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',String(selected));}};
  mark($('modePick'),b=>b.dataset.mode===mode);mark($('weaponPick'),b=>b.dataset.weapon===weaponId);
  for(const b of $('stagePick').children){const index=Number(b.dataset.stage)-1;b.innerHTML=`<span class="stage-no">${String(index+1).padStart(2,'0')} / ${String(STAGE_COUNT).padStart(2,'0')}</span><b>${boss?KINGS[index].name:STAGES[index].name}</b><small>${boss?KINGS[index].epithet:'蚊王 · '+KINGS[index].name}</small>`;}
  mark($('stagePick'),b=>Number(b.dataset.stage)===stage);
  setText('stageTitle',boss?'挑战目标':'出发地点');setText('selectedStage',boss?king.name:`第 ${stage} 关 · ${sp.name}`);setText('selectedStageSub',boss?king.epithet:'蚊王 · '+king.name);
  $('stageSelectBtn').firstElementChild.textContent=String(stage).padStart(2,'0');
  setText('selectedWeapon',weapon.name);setText('selectedWeaponSub',`${weapon.el}系 · ${weapon.role} · ${ult.name}`);setHtml('selectedWeaponIcon',uiIconSpan(weapon.ico,38));
  const i=Math.min(stage-1,CATCHUP.level.length-1),kit=`角色 Lv.${CATCHUP.level[i]} / 武器 Lv.${CATCHUP.weapon[i]}`;
  setText('modeHelp',boss?`直面第 ${stage} 关蚊王 · ${kit}。挑战不计入闯关记录。`:stage===1?'自动攻击，主动走位。每关扛过全部波次，再迎战蚊王。':`从第 ${stage} 关开始 · ${kit}，自动补齐对应永久增益。`);
  setText('stagePanelHelp',boss?'八位蚊王均可直接挑战。战斗规则、起手属性与从对应关卡开局一致。':'可以从任意关卡开局；后期关卡会自动补齐角色、武器等级与对应永久增益。');
  setHtml('weaponPreview',`<h3>${uiIconSpan(weapon.ico,36)}${weapon.name}</h3><span class="badge">${weapon.el}系 · ${weapon.role}</span><p>${weapon.desc}</p><p class="detail-sub">武器大招 · ${ult.name} / 冷却 ${WEAPON_ULT.cd} 秒</p><p>${ult.desc}</p>`);
  if(UI.engineReady)setText('startBtn',boss?'挑战蚊王 · '+king.name:'开始灭蚊行动');
}
function uiStartReady(){UI.engineReady=true;$('startBtn').disabled=false;updateRunSelection();}
function startSelectedRun(){MobileUI.hidePanel();resetGame(RUN_SELECTION.stage,RUN_SELECTION.weapon,RUN_SELECTION.mode);}

/* 暂停面板独立于 game.state，计时、倒计时和输入由手机运行时一起冻结。 */
const MobileUI={
  panel:null,returnFocus:null,
  isOpen(){return !$('sheetOverlay').classList.contains('hidden');},
  openPause(reason){this.openPanel('pause',reason);},
  openPanel(name,reason){
    if(!PANEL_TITLES[name])return;
    if(!this.isOpen())this.returnFocus=document.activeElement;
    if(game.state==='playing'){if(typeof mobilePause==='function')mobilePause();else {window.MOBILE_PAUSED=true;clearInput();}}
    this.panel=name;
    for(const node of document.querySelectorAll('.sheet-panel'))node.classList.add('hidden');
    $('panel-'+name).classList.remove('hidden');
    $('sheetTitle').textContent=name==='stage'&&RUN_SELECTION.mode==='boss'?'选择挑战蚊王':PANEL_TITLES[name];
    const inRun=game.state==='playing';$('sheetEyebrow').textContent=inRun?'战斗已暂停 · 关闭后继续':'行动准备';
    $('sheetClose').setAttribute('aria-label',inRun?'关闭详情并继续战斗':'关闭详情');
    $('sheetBattleFooter').classList.toggle('hidden',!inRun||name==='pause'||name==='confirm');
    this.refreshPanel(name,reason);
    $('sheetOverlay').classList.remove('hidden');
    for(const id of ['playShell','startScreen','gameover'])$(id).inert=true;
    $('sheetScroll').scrollTop=0;uiRefreshIcons($('mobileSheet'));
    $('sheetClose').focus({preventScroll:true});
  },
  refreshPanel(name,reason){
    if(name==='pause'){
      $('pauseReason').textContent=reason||'休息一下，战场已经暂停。所有战斗计时与宝箱倒计时一同停止。';
      $('pauseSnapshot').innerHTML=`<h3>第 ${game.stage} 关 · ${stageSpec().name}</h3><p>${PHASE_LABEL[game.phase]} · 已战斗 ${fmtTime(game.time)} · 击杀 ${game.kills}</p><p>生命 ${Math.ceil(player.hp)} / ${player.maxhp} · 角色 Lv.${game.level}</p>`;
    }
    if(name==='stats')renderStatsPanel();
    if(name==='perks')updatePerkPanel();
    if(name==='chests')renderChestPanel();
    if(name==='map')renderMapPanel();
    if(name==='guide')renderGuidePanel();
  },
  hidePanel(){
    $('sheetOverlay').classList.add('hidden');this.panel=null;
    for(const id of ['playShell','startScreen','gameover'])$(id).inert=false;
  },
  closePanel(){
    this.hidePanel();
    if(game.state==='playing'){if(typeof mobileResume==='function')mobileResume();else window.MOBILE_PAUSED=false;}
    const focus=this.returnFocus;
    if(focus&&focus.isConnected&&!focus.closest('.hidden'))focus.focus({preventScroll:true});
    else if(game.state==='playing')$('pauseBtn').focus({preventScroll:true});
    this.returnFocus=null;
  },
};
window.MobileUI=MobileUI;
function uiFlashPerk(id){UI.perkPulse[id]=game.time||0;}
function uiPerkStars(ms,over){return (ms?'★'+ms:'尚未质变')+(over?' · 超载 '+over:'');}
function uiPerkTipHtml(id){
  const spec=STATS[id],lv=perkLv(id),ms=perkMs(id,lv),lines=[];
  for(let i=0;i<Math.max(6,ms+1);i++){const need=perkMilestoneLevelAt(i);lines.push(`<li class="${lv>=need?'on':''}">${lv>=need?'✓':'○'} ${perkMilestoneText(id,i)}</li>`);if(i>=6&&need>=lv+10)break;}
  return `<p>${perkEffectText(id,lv)}</p><p>${spec.gain}</p><p>${spec.desc}</p><p>距下一质变 ${perkNeedToNext(id,lv)} 级</p><ul>${lines.join('')}</ul>`;
}
function updatePerkPanel(){
  const ids=STAT_IDS.filter(id=>id!=='heal'&&perkLv(id)>0),buffIds=Object.keys(game.buffs).filter(id=>game.buffs[id]>0);
  $('buffDetail').innerHTML='<h3 class="panel-label">限时增益</h3>'+(buffIds.length?buffIds.map(id=>{const b=TIMED_BUFFS[id];return `<div class="detail-card"><h3>${uiIconSpan(b.ico,28)}${b.name} · 剩余 ${Math.ceil(game.buffs[id])} 秒</h3><p>${b.desc}</p></div>`;}).join(''):'<p class="empty-state">当前没有限时增益。拾取增益宝箱后立即生效。</p>');
  $('perkList').innerHTML='<h3 class="panel-label">永久强化 · '+ids.length+' 种</h3>'+(ids.length?ids.map(id=>`<details class="perk-card"><summary>${uiIconSpan(STATS[id].ico,28)}${STATS[id].name}<span>Lv.${perkLv(id)} · ${uiPerkStars(perkMs(id),perkOverloadRank(id))} ▾</span></summary><div class="perk-content">${uiPerkTipHtml(id)}</div></details>`).join(''):'<p class="empty-state">本局尚未获得永久强化。升级后走向对应宝箱，获得成长与质变。</p>');
}
function renderStatsPanel(){
  const values=[['生命',`${Math.ceil(player.hp)} / ${player.maxhp}`],['攻击倍率','×'+S.damage.toFixed(2)],['攻速倍率','×'+S.attackSpeed.toFixed(2)],['基础移速',Math.round(PLAYER.speed*S.moveSpeed)],['暴击率',Math.round(S.crit*100)+'%'],['暴击伤害','×'+S.critMult.toFixed(2)],['范围倍率','×'+S.aoe.toFixed(2)],['拾取半径',Math.round(S.pickup)],['护甲减伤',Math.round(S.armor*100)+'%'],['击杀回血',S.lifesteal.toFixed(2)],['雷能效率','×'+S.ultRate.toFixed(2)],['经验倍率','×'+S.xpMul.toFixed(2)]];
  const weapon=ownedWeapons[game.equip];
  let html='<div class="stat-grid">'+values.map(([label,value])=>`<div><span>${label}</span><b>${value}</b></div>`).join('')+'</div><p class="sheet-intro">这里显示角色成长属性，临时增益与战斗状态产生的额外加成另计。</p>';
  if(weapon){const w=WEAPONS[weapon.id],tier=skillTier(weapon.lv),ult=WEAPON_ULT.list[weapon.id],wi=wultInfo();html+=`<div class="detail-card"><h3>${uiIconSpan(w.ico,36)}${w.name} · Lv.${weapon.lv}</h3><span class="badge">第 ${tier} / ${TIER_LV.length} 形态</span><p>${w.evo[tier-1]||w.style||w.desc}</p><p class="detail-sub">${tierNextLv(weapon.lv)?'下一形态：Lv.'+tierNextLv(weapon.lv):'已达终极形态，等级仍可继续提升'}</p></div><div class="detail-card"><h3>${uiIconSpan('wult',28)}${ult.name}</h3><p>${ult.desc}</p><p class="detail-sub">${wi.casting?'正在释放':wi.ready?'已经就绪':'剩余冷却 '+Math.ceil(wi.cd)+' 秒'} · 施放期间不提供无敌</p></div>`;}
  const cw=game.cur,wl=game.waveList.length;
  html+=`<div class="detail-card"><h3>当前行动目标</h3><p>${game.phase==='hunt'?cw?.kind==='core'&&game.waveState==='active'?'击杀核心蚊，才能结束当前波次。':`扛过本关全部 ${wl} 波，再迎战${KINGS[game.stage-1].name}。`:game.phase==='boss'?'躲开预警，寻找蚊王攻击后的破绽。':PHASE_LABEL[game.phase]}</p><p class="detail-sub">场上敌人 ${enemies.length} · 生命强度 ×${waveHpMult().toFixed(1)}${player.bloodShield>0?' · 血盾 '+Math.ceil(player.bloodShield):''}</p></div>`;
  $('statsDetail').innerHTML=html;
}
function directionTo(p){const angle=Math.atan2(p.y-player.y,p.x-player.x);return ['右','右下','下','左下','左','左上','上','右上'][(Math.round(angle/(Math.PI/4))+8)%8];}
function renderChestPanel(){
  $('chestList').innerHTML=pickups.length?pickups.slice().sort((a,b)=>dist(a,player)-dist(b,player)).map(p=>`<article class="detail-card"><h3>${uiIconSpan(p.ico,32)}${p.name}</h3><span class="badge">${p.tag||'宝箱'} · 剩余 ${Math.ceil(p.life)} 秒</span><p>${p.desc}</p><p class="detail-sub">向${directionTo(p)}方移动 · 距离 ${Math.round(dist(p,player))} · 同组 ${p.gid}</p></article>`).join(''):'<p class="empty-state">场上暂无宝箱。<br>角色升级后会出现五个宝箱，走过去选择一个。</p>';
}
function renderMapPanel(){
  const canvas=$('tacticalMap'),context=canvas.getContext('2d'),size=600,pad=18,extent=size-pad*2;
  const scaleX=extent/WORLD.width,scaleY=extent/WORLD.height;
  const point=p=>({x:pad+p.x*scaleX,y:pad+p.y*scaleY});
  context.fillStyle='#0b1b23';context.fillRect(0,0,size,size);
  context.strokeStyle='#203831';context.lineWidth=1;
  for(let i=0;i<=15;i++){const v=pad+i*extent/15;context.beginPath();context.moveTo(v,pad);context.lineTo(v,size-pad);context.moveTo(pad,v);context.lineTo(size-pad,v);context.stroke();}
  context.fillStyle='#1c3538';for(const chunk of mapWorld.chunks.values())context.fillRect(pad+chunk.cx*FACILITY.chunk*scaleX,pad+chunk.cy*FACILITY.chunk*scaleY,FACILITY.chunk*scaleX,FACILITY.chunk*scaleY);
  context.strokeStyle='#89baa4';context.lineWidth=2;context.strokeRect(pad+view.x*scaleX,pad+view.y*scaleY,W*scaleX,H*scaleY);
  const facilities=[...mapWorld.chunks.values()].flatMap(chunk=>chunk.facilities);
  for(const facility of facilities){const p=point(facility);context.fillStyle=facility.state==='ready'?(facility.kind==='lamp'?'#f4cc70':'#86cef0'):'#546359';context.fillRect(p.x-2.5,p.y-2.5,5,5);}
  for(const chest of pickups){const p=point(chest);context.fillStyle='#e99bd1';context.fillRect(p.x-4,p.y-4,8,8);}
  const playerPoint=point(player);context.strokeStyle='#eaf4d9';context.lineWidth=2;context.beginPath();context.arc(playerPoint.x,playerPoint.y,9,0,TAU);context.stroke();context.fillStyle='#ffffff';context.fillRect(playerPoint.x-3,playerPoint.y-3,6,6);
  $('mapLocation').textContent=`坐标 ${Math.round(player.x)}, ${Math.round(player.y)}`;$('mapScope').textContent=`${WORLD.width} × ${WORLD.height}`;
  const nearby=mapWorld.facilities.filter(f=>f.state==='ready').sort((a,b)=>dist(a,player)-dist(b,player)).slice(0,3);
  $('mapDetail').innerHTML=`<h3>${game.arena?'蚊王格斗场 · 镜头锁定':'已探索区域与当前视野'}</h3><p>浅色边框表示当前可见战场，白点是你的位置。</p><p class="detail-sub">${game.arena?'蚊王战中由场地边界限制移动。':nearby.length?nearby.map(f=>`${f.kind==='lamp'?'灭蚊灯':'风扇'} · ${directionTo(f)}方 ${Math.round(dist(f,player))}`).join('<br>'):'附近暂无可用机关，继续探索。'}</p>`;
}
function renderGuidePanel(){
  const cards=[
    ['dash','双手操作，自动攻击','左手拖动底部摇杆移动，松手停下；右手可同时点击技能。普通攻击会自动出手，不需要点敌人。冲刺沿移动方向释放，未移动时沿最近方向。'],
    ['bolt','三种技能，各有时机',`冲刺有 ${PLAYER.dash.max} 格充能，用来穿越危险、触发险避。雷能满时点击「雷霆审判」，施放期间无敌。每把武器的大招冷却 ${WEAPON_ULT.cd} 秒，范围大，但施放期间不无敌。`],
    ['star','看清宝箱，走过去选',`每次升级出现 ${CHEST_COUNT} 个宝箱，同组只能碰取一个；新武器宝箱必定出现，拾取立即换装。升级宝箱每组出现概率 ${Math.round(UPGRADE_CHEST_CHANCE*100)}%，连续 ${UPGRADE_CHEST_PITY} 组未出现，下一组必出；其余是永久或限时增益。普通宝箱停留 13 秒，蚊王战 18 秒。点击战场下方提示可暂停查看，关闭后再走过去拾取。`],
    ['sword','一把武器，九个形态',`全程携带一把武器，在 ${TIER_LV.map(lv=>'Lv.'+lv).join(' / ')} 进入新形态。永久强化没有等级上限，并按里程碑质变；点底部装备或增益区暂停查看详情。`],
    ['wave','走位与机关',`每关通过全部波次才会迎战蚊王。核心波必须击杀核心蚊。站在原地会被蚊群锁定；拾取经验球才能更快升级。在机关蓝色控制圈停留 1 秒可启动灭蚊灯或风扇。`],
    ['shield','随时暂停，安心查看','右上角「Ⅱ」暂停，地图、属性、增益、宝箱与设置都会在暂停弹框中展开。关闭弹框或点击「继续战斗」后恢复。切到后台或旋转手机时自动暂停，需手动继续。建议竖屏双手游玩；横屏也可用。'],
  ];
  $('guideContent').innerHTML=cards.map(([icon,title,text])=>`<article class="detail-card"><h3>${uiIconSpan(icon,28)}${title}</h3><p>${text}</p></article>`).join('');
}

function showBanner(title,subtitle,color){const banner=$('banner');banner.style.setProperty('--bc',color||'#f4cc70');$('bannerT').textContent=title;$('bannerS').textContent=subtitle||'';banner.classList.remove('show');void banner.offsetWidth;banner.classList.add('show');}
function showBossCard(king){const card=$('bossCard');card.style.setProperty('--bc',king.glow);$('bcNo').textContent='第 '+game.stage+' 关 · 蚊王';$('bcName').textContent=king.name;$('bcEpi').textContent=king.epithet;$('bcTip').textContent=king.tip;card.classList.remove('show');void card.offsetWidth;card.classList.add('show');}
function uiReset(){
  MobileUI.hidePanel();window.MOBILE_PAUSED=false;document.body.classList.remove('mobile-paused','cine');
  Object.assign(UI,{stage:game.stage,level:1,warn:0,card:false,lastHtml:{},perkPulse:{},wultId:'',hudAt:-1});
  for(const id of ['banner','bossCard'])$(id).classList.remove('show');
  for(const id of ['bossBar','hint','lockText'])$(id).classList.add('hidden');
  $('ctrlHint').classList.remove('hidden');updateHUD();
}
function watchEvents(){
  if(game.warning>UI.warn+.5){sound.play('warning');showBanner('◆ '+(game.tideName||'怪潮来袭'),'读懂阵型，找到缺口，必要时冲刺突围','#ff7a71');screenFlash('255,40,40',.18);}UI.warn=game.warning;
  document.body.classList.toggle('cine',game.phase==='warning'||game.phase==='intro');
  if(game.phase==='intro'){const boss=enemies.find(e=>e.king&&!e.isClone);if(boss&&boss.ai.impact&&!UI.card){UI.card=true;showBossCard(boss.king);}}else UI.card=false;
  if(game.stage!==UI.stage){UI.stage=game.stage;sound.play('wave');}
  if(game.level!==UI.level){if(game.level>UI.level){fxLevelUp();addDmgText(player.x,player.y-54,'升级！生命 +'+(game.level-UI.level)*LEVEL_GROWTH.hp+' · 攻击 +'+Math.round((game.level-UI.level)*LEVEL_GROWTH.damage*100)+'%','#ffd54f',1.3);const badge=$('lvBadge');badge.classList.remove('up');void badge.offsetWidth;badge.classList.add('up');}UI.level=game.level;}
}
function updateHUD(){
  const hp=clamp(player.hp/player.maxhp*100,0,100);$('hpFill').style.width=hp+'%';$('hpGhost').style.width=hp+'%';$('hpBar').classList.toggle('low',hp<30);
  setText('hpText',`${Math.ceil(player.hp)} / ${player.maxhp}${player.bloodShield>0?' · 盾 '+Math.ceil(player.bloodShield):''}${player.dotT>0?' · 灼伤':''}${player.debuffT>0?' · 弱化':''}`);
  $('xpFill').style.width=clamp(game.xp/game.xpNeed*100,0,100)+'%';setText('lvNum',game.level);setText('killText',game.kills);setText('runTime',fmtTime(game.time));
  const hunt=game.phase==='hunt',wl=game.waveList.length,cw=game.cur;
  setText('phaseText',`第 ${game.stage} 关 · ${stageSpec().name}`);
  setText('timeText',hunt&&game.waveIdx>0?`${Math.min(game.waveIdx,wl)} / ${wl} 波 · ${game.waveState==='break'?'喘息':cw?WAVE_LABEL[cw.kind]:PHASE_LABEL[game.phase]}`:PHASE_LABEL[game.phase]);
  const progress=hunt?(game.wavesCleared+(game.waveState==='active'&&cw?clamp(cw.spawned/Math.max(1,cw.budget),0,1)*.9:0))/Math.max(1,wl):1;$('stageFill').style.width=clamp(progress*100,0,100)+'%';
  const ult=ultReady();$('ultFill').style.width=clamp(game.ult,0,100)+'%';$('btnUlt').classList.toggle('ready',ult);$('btnUlt').classList.toggle('dim',!ult);$('btnUlt').setAttribute('aria-disabled',String(!ult));
  setText('ultText',game.ultCast?'释放中':ult?'点击释放':'雷能 '+Math.floor(game.ult)+'%');
  const wi=wultInfo(),wb=$('btnWUlt');if(wi.id&&UI.wultId!==wi.id){UI.wultId=wi.id;$('wultIco').dataset.ico=WEAPONS[wi.id].ico;$('wultIco').dataset.fillSig='';wb.style.setProperty('--c',WEAPON_COLOR[wi.id]);wb.setAttribute('aria-label','武器大招：'+WEAPON_ULT.list[wi.id].name);uiRefreshIcons(wb);}
  wb.classList.toggle('ready',wi.ready);wb.classList.toggle('cast',wi.casting);wb.classList.toggle('dim',!wi.ready&&!wi.casting);wb.setAttribute('aria-disabled',String(!wi.ready));
  $('wultMask').style.height=(wi.ready||wi.casting?0:Math.round(clamp(wi.cd/WEAPON_ULT.cd,0,1)*100))+'%';setText('wultText',wi.casting?'释放中':wi.ready?'点击释放':Math.ceil(wi.cd)+' 秒');
  $('btnDash').classList.toggle('dim',player.dashCh<1);$('btnDash').setAttribute('aria-disabled',String(player.dashCh<1));setText('dashCnt',player.dashCh);
  $('dashRow').querySelectorAll('.dp').forEach((node,index)=>{const full=index<player.dashCh,progress=index===player.dashCh&&player.dashRe>0?1-player.dashRe/S.dashCd:0;node.firstElementChild.style.width=full?'100%':Math.round(progress*100)+'%';});
  if(game.ctrlHint>0)game.ctrlHint=Math.max(0,game.ctrlHint-(FX.raw||.016));$('ctrlHint').classList.toggle('hidden',game.ctrlHint<=0||pickups.length>0);
  $('lockText').classList.toggle('hidden',game.lockLv<1);if(game.lockLv>=1)setText('lockText',`蚊群锁定 ×${game.lockLv} · 继续移动！`);
  const bosses=enemies.filter(e=>e.king&&!e.isClone),champ=!bosses.length?enemies.find(e=>e.champion):null;$('bossBar').classList.toggle('hidden',!bosses.length&&!champ);$('battlefield').classList.toggle('has-boss',!!bosses.length||!!champ);
  if(champ){$('bossFill').style.width=clamp(champ.hp/champ.maxhp*100,0,100)+'%';setText('bossName',champ.cname);setText('bossTip','击杀核心蚊才能结束本波');}
  if(bosses.length){const boss=bosses[0],state=boss.ai.state,fill=state==='intro'?clamp((boss.ai.introT-1.4)/1.8,0,1):1;$('bossFill').style.width=clamp(boss.hp/boss.maxhp*100*fill,0,100)+'%';setText('bossName',boss.king.name+' · '+(boss.ai.phase>=3?'暴走':boss.ai.phase===2?'狂暴':'第一阶段')+(boss.ai.revives>0?' · 余命 '+boss.ai.revives:''));setText('bossTip',state==='intro'?'蚊王登场':state==='revive'?'重生中':state==='idle'?(boss.tip||boss.king.tip):'警戒：'+(ABIL_NAME[state]||state));}
  $('hint').classList.toggle('hidden',!pickups.length);
  if(pickups.length){const nearest=pickups.reduce((a,b)=>dist(a,player)<dist(b,player)?a:b);setText('hint',`◆ ${nearest.name} · ${Math.ceil(nearest.life)}s · 向${directionTo(nearest)}走近拾取　ⓘ`);}
  const weapon=ownedWeapons[game.equip];if(weapon){const w=WEAPONS[weapon.id];setHtml('weaponBar',`${uiIconSpan(w.ico,28)}<b>${w.name}</b><small>Lv.${weapon.lv} · ★${skillTier(weapon.lv)}　›</small>`);}
  const timed=Object.keys(game.buffs).filter(id=>game.buffs[id]>0).sort();
  setText('buffCount',STAT_IDS.filter(id=>id!=='heal'&&perkLv(id)>0).length+timed.length);
  $('battleBuffs').classList.toggle('hidden',!timed.length);$('battlefield').classList.toggle('has-buffs',!!timed.length);
  const buffSignature=timed.join(',');
  if(UI.buffSignature!==buffSignature){UI.buffSignature=buffSignature;$('buffRow').innerHTML=timed.map(id=>`<span class="buff-chip" data-buff="${id}" style="--buff-color:${TIMED_BUFFS[id].color}">${uiIconSpan(TIMED_BUFFS[id].ico,20)}<span>${TIMED_BUFFS[id].name}</span><b></b></span>`).join('');uiRefreshIcons($('buffRow'));}
  for(const chip of $('buffRow').children){const remaining=game.buffs[chip.dataset.buff];chip.querySelector('b').textContent=Math.ceil(remaining)+'s';chip.classList.toggle('ending',remaining<=2);}
}

function runSuggestion(){
  const r=game.report;
  if(game.mode==='boss')return game.stagesCleared>0?'换一把起手武器，再体验不同大招与这位蚊王的交锋。':'看清红色预警，走出危险范围；用冲刺险避，抓住蚊王出招后的破绽，别忘记右下方的两个大招。';
  if(game.stagesCleared>=STAGE_COUNT)return '八位蚊王全部覆灭！试试另一把起手武器，挑战更快的清关速度。';
  if(game.phase==='boss'||game.phase==='intro')return '看清蚊王预警，冲刺躲过冲撞与跃击，抓住破绽输出。雷霆审判施放期间无敌，武器大招不提供无敌。';
  if(!(r.grazes>0))return '在俯冲、自爆或蚊王预警出现时，用冲刺穿过危险触发险避，可回充冲刺并积攒雷能。';
  if(!r.activations)return '在蓝色控制圈内驻留 1 秒可启动机关。灭蚊灯和风扇能帮你清理蚊群。';
  return '靠近宝箱前可点击提示暂停看清选项。粉色质变标记值得留意；拾取新武器宝箱会立即替换当前武器。';
}
function uiGameOver(score,best,isBest,won){
  MobileUI.hidePanel();window.MOBILE_PAUSED=false;document.body.classList.remove('mobile-paused','cine');$('bossCard').classList.remove('show');$('hud').classList.add('hidden');
  const challenge=game.mode==='boss',king=KINGS[game.stage-1];
  $('goTitle').textContent=challenge?(won?'蚊王挑战成功！':'蚊王挑战失败'):won?'八位蚊王，全部清场！':'这次，被蚊子拿下了';
  $('finalTiles').innerHTML=[[fmtTime(game.time),'战斗用时'],challenge?[king.name,'挑战蚊王']:[game.stagesCleared+' / '+STAGE_COUNT,'通过关卡'],[game.kills,'消灭蚊子'],['Lv.'+game.level,'角色等级']].map(([value,label])=>`<div class="tile"><b>${value}</b><span>${label}</span></div>`).join('');
  $('finalWeapons').innerHTML=ownedWeapons.map(w=>`${uiIconSpan(WEAPONS[w.id].ico,32)}<span>${WEAPONS[w.id].name} Lv.${w.lv}</span>`).join('');uiRefreshIcons($('finalWeapons'));
  $('bestText').className=isBest?'new':'';$('bestText').textContent=challenge?'蚊王挑战不计入闯关记录':isBest?'新纪录，漂亮的清场！':'历史最高分 '+best.toLocaleString();
  const r=game.report,kinds={poison:'持续毒伤',bite:'叮咬',explosion:'自爆',nova:'震荡波',shot:'弹幕',strike:'天罚 / 踏地',slam:'跃击',beam:'旋转光束',legs:'扫腿',drain:'吸血锁链',cross:'十字光刑',decree:'神谕',tornado:'龙卷',web:'缠网'};
  $('finalReport').textContent=(won?(challenge?'已击败「'+king.name+'」':'终章已通关'):'止步第 '+game.stage+' 关 · '+stageSpec().name+' · '+PHASE_LABEL[game.phase])+'\n蚊王击败 '+r.bossKills+' · 险避 '+(r.grazes||0)+' · 机关启动 '+r.activations+'\n灭蚊灯击杀 '+r.lampKills+' · 风扇击杀 '+r.fanKills+'\n'+(!won&&r.death?'致命来源：'+r.death.name+' · '+(kinds[r.death.kind]||r.death.kind)+'\n':'')+runSuggestion();
  $('restartBtn').textContent=challenge?'再挑战一次':'再来一局';$('finalScore').textContent=score.toLocaleString();$('gameover').classList.remove('hidden');$('gameover').scrollTop=0;$('restartBtn').focus({preventScroll:true});
}
function uiMenuInit(){const record=readRecords().data;setText('bestMenu','最高分 '+record.best.toLocaleString()+' · 最远 '+record.bestStage+' / '+STAGE_COUNT+' 关 · 全通 '+record.clears+' 次');uiRefreshIcons(document);}

/* 菜单采用静态展示，保留共享循环入口并清理淡出的视觉效果。 */
function updateMenu(dt){player.x=W/2;player.y=H*.55;player.face=1;player.inv=0;player.debuffT=0;player.hp=100;player.maxhp=100;player.hitT=0;updateEffects(dt);}
function quitToMenu(){
  MobileUI.hidePanel();window.MOBILE_PAUSED=false;sound.stop();clearInput();
  document.body.classList.remove('in-run','mobile-paused','cine');$('hud').classList.add('hidden');$('gameover').classList.add('hidden');$('startScreen').classList.remove('hidden');
  game.state='menu';game.arena=null;game.stage=1;enemies=[];pickups=[];orbs=[];clearWeaponEntities();resetWorld();fxReset();
  for(const id of ['banner','bossCard'])$(id).classList.remove('show');
  uiMenuInit();$('startBtn').focus({preventScroll:true});
}
for(const [id,panel] of [['stageSelectBtn','stage'],['weaponSelectBtn','weapon'],['guideBtn','guide'],['menuSettingsBtn','settings'],['pauseBtn','pause'],['mapBtn','map'],['weaponBar','stats'],['buffSummary','perks'],['battleBuffs','perks'],['hint','chests']])$(id).addEventListener('click',()=>{selectSound();MobileUI.openPanel(panel);});
for(const button of document.querySelectorAll('[data-panel]'))button.addEventListener('click',()=>MobileUI.openPanel(button.dataset.panel));
for(const button of document.querySelectorAll('[data-dismiss]'))button.addEventListener('click',()=>{$(button.dataset.dismiss).hidden=true;});
for(const id of ['sheetClose','resumeBtn','sheetResume','weaponConfirm'])$(id).addEventListener('click',()=>MobileUI.closePanel());
$('backToPause').addEventListener('click',()=>MobileUI.openPause());
$('quitBtn').addEventListener('click',()=>MobileUI.openPanel('confirm'));
$('cancelQuit').addEventListener('click',()=>MobileUI.openPause());$('confirmQuit').addEventListener('click',quitToMenu);
$('sheetOverlay').addEventListener('click',event=>{if(event.target===$('sheetOverlay'))MobileUI.closePanel();});
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'){if(MobileUI.isOpen()){event.preventDefault();MobileUI.closePanel();}else if(game.state==='playing'){event.preventDefault();MobileUI.openPause();}return;}
  if(event.key!=='Tab'||!MobileUI.isOpen())return;
  const focusable=[...$('mobileSheet').querySelectorAll('button:not([disabled]),input,summary,[tabindex="0"]')].filter(node=>node.getClientRects().length);
  if(!focusable.length){event.preventDefault();$('mobileSheet').focus();return;}
  const first=focusable[0],last=focusable[focusable.length-1];
  if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
});
buildModePicker();buildStagePicker();buildWeaponPicker();updateRunSelection();uiMenuInit();
