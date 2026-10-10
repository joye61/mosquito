'use strict';
/* UI：HUD / 横幅 / 事件监听 / 开始界面演示 / 结算界面 */

const PHASE_LABEL = { hunt:'波次战', wipe:'清屏', intro:'蚊王登场', boss:'蚊王格斗', clear:'关卡完成', warning:'蚊王警报' };
const $ = id => document.getElementById(id);
const UI = { stage:1, level:1, warn:0, bosses:0, wsig:'', wlv:{}, lastHtml:{}, hpShown:-1, perkTip:'', perkPulse:{}, perkOpen:false, perkHover:false, psig:'' };
/* 入口页选择：mode 'stage' 闯关 / 'boss' 蚊王挑战；stage 关卡（蚊王与关卡一一对应）；weapon 起手武器。
   调试：?stage=N&weapon=id&mode=boss 可以预选 */
const WEAPON_ORDER=Object.keys(WEAPONS);
const RUN_SELECTION={
  stage:Math.min(STAGE_COUNT,Math.max(1,Math.floor(Number(URL_PARAMS.get('stage')))||1)),
  weapon:WEAPONS[URL_PARAMS.get('weapon')]?URL_PARAMS.get('weapon'):'block',
  mode:URL_PARAMS.get('mode')==='boss'?'boss':'stage',
};
const RUN_MODES=[
  {id:'stage',name:'闯关模式',sub:'8 关 8 王'},
  {id:'boss',name:'蚊王挑战',sub:'直面蚊王'},
];
function choiceButton(box,html,onClick){
  const b=document.createElement('button'); b.type='button'; b.className='choice'; b.innerHTML=html;
  b.addEventListener('click',()=>{ sound.play('click',{ui:true}); onClick(); });
  box.appendChild(b); return b;
}
function buildModePicker(){
  const box=$('modePick'); box.innerHTML='';
  RUN_MODES.forEach(m=>{ const b=choiceButton(box,`${m.name}<small>${m.sub}</small>`,()=>{ RUN_SELECTION.mode=m.id; updateRunSelection(); }); b.classList.add('mode-btn'); b.dataset.mode=m.id; });
}
function buildStagePicker(){
  const box=$('stagePick'); box.innerHTML='';
  STAGES.forEach((sp,i)=>{
    const b=choiceButton(box,'',()=>{ RUN_SELECTION.stage=i+1; updateRunSelection(); });
    b.classList.add('stage-btn'); b.dataset.stage=String(i+1);
  });
}
function buildWeaponPicker(){
  const box=$('weaponPick'); box.innerHTML='';
  WEAPON_ORDER.forEach(id=>{
    const w=WEAPONS[id], u=WEAPON_ULT.list[id];
    const b=choiceButton(box,`${uiIconSpan(w.ico,32)}<span class="wp-name">${w.name}</span>`,()=>{ RUN_SELECTION.weapon=id; updateRunSelection(); });
    b.classList.add('weapon-btn'); b.dataset.weapon=id; b.style.setProperty('--wc',WEAPON_COLOR[id]||'#63d4ff');
    b.title=w.desc+(u?'\n武器大招：'+u.name:'');
  });
  uiRefreshIcons(box);
}
function updateRunSelection(){
  const boss=RUN_SELECTION.mode==='boss', st=RUN_SELECTION.stage, sp=STAGES[st-1], king=KINGS[st-1], weapon=WEAPONS[RUN_SELECTION.weapon];
  const mark=(box,sel)=>{ for(const b of box.children||[]){ const on=sel(b); b.classList.toggle('selected',on); b.setAttribute('aria-pressed',String(on)); } };
  mark($('modePick'),b=>b.dataset.mode===RUN_SELECTION.mode);
  mark($('weaponPick'),b=>b.dataset.weapon===RUN_SELECTION.weapon);
  for(const b of $('stagePick').children||[]){
    const i=Number(b.dataset.stage), label=boss?`蚊王 ${i}<small>${KINGS[i-1].name}<br>${KINGS[i-1].epithet}</small>`:`第${i}关<small>${STAGES[i-1].name}<br>${KINGS[i-1].name}</small>`;
    if(b.dataset.label!==label){ b.dataset.label=label; b.innerHTML=label; }
    b.style.setProperty('--wc',boss?KINGS[i-1].glow:'');
  }
  mark($('stagePick'),b=>Number(b.dataset.stage)===st);
  $('stageTitle').textContent=boss?'选择蚊王':'选择关卡';
  const i=Math.min(st-1,CATCHUP.level.length-1), wlv=CATCHUP.weapon[i], tier=skillTier(wlv);
  const kit=st>1?`角色 Lv.${CATCHUP.level[i]} · ${weapon.name} Lv.${wlv}（形态 ★${tier}）与对应永久增益`:`角色 Lv.1 · ${weapon.name} Lv.1`;
  const ult=WEAPON_ULT.list[RUN_SELECTION.weapon];
  const pick=`起手武器：${weapon.name}（${weapon.el}系 · ${weapon.role}）${ult?' · 大招「'+ult.name+'」':''}`;
  $('modeHelp').textContent=boss?
    `蚊王挑战：跳过全部波次，直接迎战第 ${st} 关蚊王「${king.name}」· ${king.epithet}。蚊王与闯关时遇到的完全一致，起手属性与从第 ${st} 关开局相同：${kit}。\n${pick}。不计入闯关记录，适合演示武器与蚊王战。`:
    (st===1?
      '8 个关卡 · 8 位蚊王：每关由固定数量的波次组成（普通波、怪潮波、核心波、决战波），全部扛过才会见到蚊王。武器共有 9 个形态：Lv1 / 5 / 9 / 13 / 17 先完成前中期五段，Lv23 / 30 / 38 / 48 再进入后四段终局形态。':
      `跳关试玩：从第 ${st} 关（${sp.name}）开局，自动补偿对应的等级与武器等级：${kit}。`)+
    `\n${pick}。全程只带一把武器；每次升级会刷出 5 个宝箱：1 个新武器宝箱（立即替换当前武器，必现）+ ${Math.round(UPGRADE_CHEST_CHANCE*100)}% 概率的升级宝箱（连续 ${UPGRADE_CHEST_PITY} 组未出则下一组保底）+ 其余增益宝箱（永久强化没有上限、每隔若干级质变一次，外加限时无敌 / 狂暴 / 疾风等）。`;
  const start=$('startBtn');
  if(UI.engineReady) start.textContent=boss?'挑战蚊王 · '+king.name:'开始复仇';
}
/* 渲染引擎就绪后才放行“开始”：按钮文字随当前模式变化 */
function uiStartReady(){ UI.engineReady=true; $('startBtn').disabled=false; updateRunSelection(); }
function startSelectedRun(){resetGame(RUN_SELECTION.stage,RUN_SELECTION.weapon,RUN_SELECTION.mode);}
buildModePicker(); buildStagePicker(); buildWeaponPicker(); updateRunSelection();
$('btnDash').addEventListener('pointerdown',e=>{ e.preventDefault(); pushPress('dash'); });
$('btnUlt').addEventListener('pointerdown',e=>{ e.preventDefault(); pushPress('ult'); });
$('btnWUlt').addEventListener('pointerdown',e=>{ e.preventDefault(); pushPress('wult'); });

function setText(id,v){ if(UI.lastHtml[id]!==v){ UI.lastHtml[id]=v; $(id).textContent=v; } }
function setHtml(id,v){ if(UI.lastHtml[id]!==v){ UI.lastHtml[id]=v; const el=$(id); el.innerHTML=v; uiRefreshIcons(el); } }
function uiIconSpan(key,px,cls){ return key?`<span class="${cls?cls+' ':''}ico" data-ico="${key}" data-px="${px}"></span>`:''; }
function uiRefreshIcons(root){
  if(typeof iconHTML!=='function') return;
  const nodes=[];
  if(root&&root.matches&&root.matches('.ico[data-ico]')) nodes.push(root);
  if(root&&root.querySelectorAll) nodes.push(...root.querySelectorAll('.ico[data-ico]'));
  else if(!root&&document.querySelectorAll) nodes.push(...document.querySelectorAll('.ico[data-ico]'));
  nodes.forEach(n=>{
    const key=n.dataset.ico, px=Number(n.dataset.px)||24, sig=key+'@'+px;
    if(!key||n.dataset.fillSig===sig) return;
    n.innerHTML=iconHTML(key,px);
    n.dataset.fillSig=sig;
  });
}
uiRefreshIcons(document);
window.addEventListener('load',()=>uiRefreshIcons(document));
function uiFlashPerk(id){ UI.perkPulse[id]=game.time||0; UI.perkTip=id; }
function uiPerkStars(ms,over){
  const stars=ms>0?'★'+ms:'·';
  return stars+(over>0?'<b>+'+over+'</b>':'');
}
function uiPerkTipHtml(id){
  const s=STATS[id], lv=perkLv(id), ms=perkMs(id,lv), over=perkOverloadRank(id,lv);
  const lines=[];
  for(let i=0;i<Math.max(6,ms+(over>0?1:0));i++){
    const need=perkMilestoneLevelAt(i), done=lv>=need;
    lines.push(`<li class="${done?'on':''}">${perkMilestoneText(id,i)}</li>`);
    if(i>=6&&need>=lv+10) break;
  }
  return `<div class="perk-tip-head">${uiIconSpan(s.ico,32)}<b>${s.name} · Lv.${lv}</b></div>
    <div class="perk-tip-main">${perkEffectText(id,lv)}</div>
    <div class="perk-tip-sub">${s.gain}；${perkNeedToNext(id,lv)?'距下一质变 '+perkNeedToNext(id,lv)+' 级':'已处于超载阶段'}</div>
    <div class="perk-tip-cap">${s.desc}</div>
    <div class="perk-tip-title">质变里程碑</div>
    <ul class="perk-tip-list">${lines.join('')}</ul>`;
}
function updatePerkPanel(){
  const ids=STAT_IDS.filter(id=>id!=='heal'&&perkLv(id)>0);
  $('perkPanel').classList.toggle('hidden',game.state!=='playing'||!ids.length);
  if(!ids.length){
    setHtml('perkList','');
    setHtml('perkTip','');
    UI.perkOpen=false; UI.perkHover=false;
    return;
  }
  if(!UI.perkTip||!ids.includes(UI.perkTip)) UI.perkTip=ids[ids.length-1];
  const show=UI.perkOpen||UI.perkHover;
  const rows=ids.map(id=>{
    const lv=perkLv(id), ms=perkMs(id,lv), over=perkOverloadRank(id,lv), flash=(game.time||0)-(UI.perkPulse[id]||-9)<.9;
    return `<button type="button" class="perk-row${flash?' flash':''}${UI.perkOpen&&UI.perkTip===id?' on':''}" data-perk="${id}" title="${STATS[id].name} · ${perkEffectText(id,lv)}">
      <span class="perk-ico ico" data-ico="${STATS[id].ico}" data-px="32"></span>
      <span class="perk-lv">Lv.${lv}</span><span class="perk-ms">${uiPerkStars(ms,over)}</span>
    </button>`;
  }).join('');
  setHtml('perkList',rows);
  setHtml('perkTip',show?uiPerkTipHtml(UI.perkTip):'');
  $('perkTip').classList.toggle('hidden',!show);
  const nodes=$('perkList').querySelectorAll?$('perkList').querySelectorAll('.perk-row'):[];
  nodes.forEach(n=>{
    const id=n.dataset.perk;
    n.onpointerenter=e=>{ if(e&&e.pointerType&&e.pointerType!=='mouse')return; UI.perkTip=id; UI.perkHover=true; updatePerkPanel(); };
    n.onclick=e=>{ if(e&&e.preventDefault)e.preventDefault(); UI.perkOpen=!(UI.perkOpen&&UI.perkTip===id); UI.perkTip=id; updatePerkPanel(); };
  });
}
$('perkPanel').addEventListener('pointerleave',e=>{ if(e&&e.pointerType&&e.pointerType!=='mouse')return; UI.perkHover=false; updatePerkPanel(); });
function showBanner(title,sub,color){
  const b=$('banner'); b.style.setProperty('--bc',color||'#ffd54f');
  $('bannerT').textContent=title; $('bannerS').textContent=sub||'';
  b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
}

function showBossCard(k){
  const c=$('bossCard'); c.style.setProperty('--bc',k.glow);
  $('bcNo').textContent='第 '+game.stage+' 关 · 蚊王'; $('bcName').textContent=k.name; $('bcEpi').textContent=k.epithet; $('bcTip').textContent=k.tip;
  c.classList.remove('show'); void c.offsetWidth; c.classList.add('show');
}

function uiReset(){
  UI.wultId='';
  UI.card=false; document.body.classList.remove('cine'); $('bossCard').classList.remove('show');
  UI.stage=game.stage; UI.level=1; UI.warn=0; UI.bosses=0; UI.wsig=''; UI.wlv={}; UI.lastHtml={}; UI.bsig=''; UI.perkTip=''; UI.perkPulse={}; UI.perkOpen=false; UI.perkHover=false; UI.psig='';
  $('banner').classList.remove('show'); $('bossBar').classList.add('hidden'); $('hint').classList.add('hidden');
  $('weaponBar').innerHTML='';
  $('perkList').innerHTML=''; $('perkTip').innerHTML='';
}

/* 监听逻辑层状态变化，触发视觉反馈（不修改任何游戏数据） */
function watchEvents(){
  if(game.warning>UI.warn+.5){ sound.play('warning'); showBanner('◆ '+(game.tideName||'怪潮来袭'),'读懂阵型，找到缺口，必要时冲刺突围','#ff4d5e'); screenFlash('255,40,40',.18); }
  UI.warn=game.warning;
  const cine=game.phase==='warning'||game.phase==='intro';
  document.body.classList.toggle('cine',cine);
  if(game.phase==='intro'){
    const kb=enemies.find(e=>e.king&&!e.isClone);
    if(kb&&kb.ai.impact&&!UI.card){ UI.card=true; showBossCard(kb.king); }
  }else UI.card=false;
  if(game.stage!==UI.stage){ UI.stage=game.stage; sound.play('wave'); }
  if(game.level!==UI.level){
    if(game.level>UI.level){ fxLevelUp(); addDmgText(player.x,player.y-54,'升级！生命 +'+(game.level-UI.level)*LEVEL_GROWTH.hp+' · 攻击 +'+Math.round((game.level-UI.level)*LEVEL_GROWTH.damage*100)+'%','#ffd54f',1.3);
      const bd=$('lvBadge'); bd.classList.remove('up'); void bd.offsetWidth; bd.classList.add('up'); }
    UI.level=game.level; }
}

function updateHUD(){
  const hpPct=clamp(player.hp/player.maxhp*100,0,100);
  $('hpFill').style.width=hpPct+'%'; $('hpGhost').style.width=hpPct+'%';
  $('hpBar').classList.toggle('low',hpPct<30);
  setText('hpText',`${Math.ceil(player.hp)} / ${player.maxhp}`+(player.bloodShield>0?' · 血盾 '+Math.ceil(player.bloodShield):'')+(player.dotT>0?' · 灼伤':'')+(player.debuffT>0?' · 弱化':''));
  $('xpFill').style.width=clamp(game.xp/game.xpNeed*100,0,100)+'%';
  setText('lvNum',String(game.level));
  /* 雷能：满格后可手动释放，按钮闪烁 */
  const ultPct=clamp(game.ult,0,100), ready=ultReady();
  $('ultFill').style.width=ultPct+'%'; $('ultBar').classList.toggle('ready',ready);
  setText('ultText',game.ultCast?'雷霆审判 · 释放中':ready?'雷霆审判就绪 · 按 E / 点击':'雷能 '+Math.floor(ultPct)+'%');
  const ub=$('btnUlt'); ub.classList.toggle('ready',ready); ub.classList.toggle('dim',!ready);
  /* 武器大招：图标跟随当前武器，冷却遮罩从上往下收，就绪后闪烁 */
  const wi=wultInfo(), wb=$('btnWUlt');
  if(wi.id&&UI.wultId!==wi.id){ UI.wultId=wi.id; const wc=$('wultIco'); wc.dataset.ico=WEAPONS[wi.id].ico; wc.dataset.fillSig='';
    wb.style.setProperty('--c',WEAPON_COLOR[wi.id]); wb.title=WEAPON_ULT.list[wi.id].name+'（R）：'+WEAPON_ULT.list[wi.id].desc; uiRefreshIcons(wb); }
  wb.classList.toggle('ready',wi.ready); wb.classList.toggle('cast',wi.casting); wb.classList.toggle('dim',!wi.ready&&!wi.casting);
  $('wultMask').style.height=(wi.ready||wi.casting?0:Math.round(clamp(wi.cd/WEAPON_ULT.cd,0,1)*100))+'%';
  setText('wultText',wi.casting?'释放中':wi.ready?'R / 点击':Math.ceil(wi.cd)+' 秒');
  /* 冲刺：充能格 */
  const dots=$('dashRow').querySelectorAll?$('dashRow').querySelectorAll('.dp'):[];
  dots.forEach?.((d,i)=>{ const full=i<player.dashCh, part=i===player.dashCh&&player.dashRe>0?1-player.dashRe/S.dashCd:0;
    d.classList.toggle('full',full); d.firstElementChild.style.width=full?'100%':Math.round(part*100)+'%'; });
  setText('dashCnt',String(player.dashCh)); $('btnDash').classList.toggle('dim',player.dashCh<1);
  /* 操作提示：开局显示 14 秒 */
  if(game.ctrlHint>0){ game.ctrlHint-=FX.raw||.016; ctrlHint.classList.toggle('hidden',game.ctrlHint<=0); }
  /* 蚊群锁定：站桩惩罚 */
  const lk=$('lockText'); lk.classList.toggle('hidden',game.lockLv<1);
  if(game.lockLv>=1) setText('lockText',`警戒 蚊群锁定 ×${game.lockLv} · 别站着不动！`);
  const hunting=game.phase==='hunt';
  const wl=game.waveList.length, cw=game.cur;
  setText('timeText',hunting&&game.waveIdx>0?`${Math.min(game.waveIdx,wl)}/${wl} 波`:PHASE_LABEL[game.phase]);
  setText('waveText',String(game.stage)); setText('killText',String(game.kills));
  setText('subText',`敌 ${enemies.length} · 强度 ×${waveHpMult().toFixed(1)}`);
  setText('statsText',`攻击 ×${S.damage.toFixed(2)} · 移速 ${Math.round(200*S.moveSpeed)} · 拾取 ${Math.round(S.pickup)}`);
  setText('worldText',game.arena?'蚊王战 · 镜头锁定':`世界 ${Math.round(player.x)}, ${Math.round(player.y)} / 12000`);
  updatePerkPanel();
  const sp=stageSpec();
  const prog=hunting?(game.wavesCleared+(game.waveState==='active'&&cw?clamp(cw.spawned/Math.max(1,cw.budget),0,1)*.9:0))/Math.max(1,wl):1;
  $('stageFill').style.width=clamp(prog*100,0,100)+'%';
  const kindLabel=cw&&game.waveState==='active'?WAVE_LABEL[cw.kind]:game.waveState==='break'?'喘息':'';
  setText('phaseText',`第 ${game.stage}/${STAGE_COUNT} 关 · ${sp.name} · `+(hunting?`第 ${Math.min(game.waveIdx,wl)}/${wl} 波 · ${kindLabel}`:PHASE_LABEL[game.phase]));
  const fac=mapWorld.facilities.find(f=>dist(f,player)<f.control+120&&f.state==='ready');
  setText('objectiveText',hunting?(cw&&cw.kind==='core'&&game.waveState==='active'?'击杀核心蚊才能过关':`扛过全部 ${wl} 波，迎战 ${KINGS[game.stage-1].name}`)+(fac?' · 在蓝圈内驻留 1 秒启动机关':''):
    game.phase==='clear'?'领取强化后进入'+(game.stage>=STAGE_COUNT?'终章':'下一关'):game.phase==='boss'?'躲开预警，输出蚊王':'……');
  setText('talentText',game.phase==='hunt'?'本关蚊种：'+getSpawnPool().filter((v,i,a)=>a.indexOf(v)===i).map(t=>ENEMY_TYPES[t].name).join('、'):'');

  const bosses=enemies.filter(e=>e.king&&!e.isClone), champ=!bosses.length?enemies.find(e=>e.champion):null;
  $('bossBar').classList.toggle('hidden',!bosses.length&&!champ);
  if(champ){ $('bossFill').style.width=clamp(champ.hp/champ.maxhp*100,0,100)+'%'; $('bossFill').style.filter='';
    setHtml('bossName',uiIconSpan('crown',32,'nm-ico')+`<span>${champ.cname}</span>`); setText('bossTip','击杀核心蚊才能结束本波 · 小心震荡波与护卫'); }
  if(bosses.length){ const b0=bosses[0], k=b0.king, st=b0.ai.state;
    const fill=st==='intro'?clamp((b0.ai.introT-1.4)/1.8,0,1):1;
    $('bossFill').style.width=clamp(b0.hp/b0.maxhp*100*fill,0,100)+'%';
    $('bossFill').style.filter=b0.ai.phase>=3?'hue-rotate(-20deg) saturate(1.6)':'';
    setHtml('bossName',uiIconSpan('bug',32,'nm-ico')+`<span>${k.name} · ${b0.ai.phase>=3?'暴走':b0.ai.phase===2?'狂暴':'第一阶段'}${b0.ai.revives>0?' · 余命 ×'+b0.ai.revives:''}</span>`);
    setText('bossTip',st==='intro'?'警戒：登场':st==='revive'?'警戒：重生中……':st==='idle'?(b0.tip||k.tip):'警戒：'+ABIL_NAME[st]); }
  $('hint').classList.toggle('hidden',!pickups.length);
  if(pickups.length){
    const nearest=pickups.reduce((a,b)=>dist(a,player)<dist(b,player)?a:b);
    setText('hint',dist(nearest,player)<170?nearest.name+'：'+nearest.desc:nearest.kind==='new'?'武器宝箱：新武器会替换当前武器 · '+Math.ceil(nearest.life)+'s':'靠近宝箱，五选一（碰到哪个就是哪个）');
  }

  /* 武器栏：单武器槽，显示等级、形态与下一次形态质变 */
  const sig=ownedWeapons.map(w=>w.id+w.lv).join(',')+'|'+game.equip;
  if(sig!==UI.wsig){ UI.wsig=sig; const wb=$('weaponBar'); wb.innerHTML=''; UI.wslots=[];
    for(let i=0;i<MAX_SLOTS;i++){ const w=ownedWeapons[i], d=document.createElement('div'); d.className='wslot';
      if(!w){ d.classList.add('empty'); d.innerHTML='无武器'; wb.appendChild(d); UI.wslots.push(null); continue; }
      const W_=WEAPONS[w.id], tier=skillTier(w.lv), nextLv=tierNextLv(w.lv), nextText=nextLv?('下一形态 Lv.'+nextLv):'终极形态';
      d.style.setProperty('--c',WEAPON_COLOR[w.id]||'#fff'); d.classList.toggle('on',i===game.equip);
      d.title=W_.name+' · 形态 ★'+tier+' · '+nextText+' · '+(W_.evo[tier-1]||W_.style);
      d.innerHTML=`<span class="wico ico" data-ico="${W_.ico}" data-px="48"></span><span class="we"><i></i></span><span class="wl">Lv.${w.lv} ★${tier}</span><span class="wn">${nextText}</span>`;
      if(UI.wlv[w.id]===undefined||UI.wlv[w.id]<w.lv) d.classList.add('pop');
      UI.wlv[w.id]=w.lv; wb.appendChild(d); UI.wslots.push(d); } }
  ownedWeapons.forEach((w,i)=>{ const d=UI.wslots&&UI.wslots[i]; if(!d)return;
    const bar=d.querySelector&&d.querySelector('.we i'); if(bar){ const tier=skillTier(w.lv), next=tierNextLv(w.lv), start=TIER_LV[tier-1], pct=next?clamp((w.lv-start+1)/Math.max(1,next-start),0,1):1; bar.style.width=Math.round(pct*100)+'%'; } });
  /* 限时增益：图标 + 名称 + 剩余秒数，最后 2 秒闪烁 */
  const bids=Object.keys(game.buffs).sort(), bsig=bids.join(',');
  if(bsig!==UI.bsig){ UI.bsig=bsig; UI.bchips={}; const row=$('buffRow'); row.innerHTML='';
    for(const id of bids){ const b=TIMED_BUFFS[id], d=document.createElement('div'); d.className='bf'; d.style.setProperty('--c',b.color);
      d.innerHTML=uiIconSpan(b.ico,32)+'<span>'+b.name+' <b></b></span>'; row.appendChild(d); UI.bchips[id]=d; } }
  for(const id of bids){ const d=UI.bchips&&UI.bchips[id]; if(!d)continue; const t=game.buffs[id], tx=Math.ceil(t)+'s', el=d.querySelector('b');
    if(el&&el.textContent!==tx) el.textContent=tx; d.classList.toggle('end',t<2); }
  uiRefreshIcons(document);
}

/* ---------- 结算 ---------- */
function runSuggestion(){
  const r=game.report;
  if(game.mode==='boss')return game.stagesCleared>0?'换一把武器再挑战一次，看看不同武器的大招对这位蚊王有什么不同的表现。':'蚊王战要看预警走位：红色范围出现后移出（或冲刺险避），冲撞 / 跃击后的破绽期输出最高；别忘了武器大招（R）与雷霆审判（E）。';
  if(game.stagesCleared>=STAGE_COUNT)return '8 位蚊王全部覆灭！试试不同的起手武器与出鞘技连携，或挑战更快的清关速度。';
  if(game.phase==='boss'||game.phase==='intro')return '蚊王战要看预警走位：红色范围出现后移出（或冲刺险避），冲撞/跃击后的破绽期输出最高；别忘了雷霆审判。';
  if(!(r.grazes>0))return '本局没有一次「险避」。在俯冲 / 自爆引信 / 蚊王预警出现时用冲刺穿过去，能回能并充雷能。';
  if(!r.activations)return '本局尚未启动场景机关。在蓝色控制圈内驻留 1 秒，灭蚊灯和风扇能帮你成片清蚊。';
  return '优先升级「质变」武器（粉色标记）：武器共有 9 形态，Lv1 / 5 / 9 / 13 / 17 后还会在 Lv23 / 30 / 38 / 48 继续突变；升级宝箱里的新武器会替换当前武器。';
}
function uiGameOver(score,best,isBest,won){
  document.body.classList.remove('cine'); $('bossCard').classList.remove('show');
  $('hud').classList.add('hidden');
  const challenge=game.mode==='boss', king=KINGS[game.stage-1];
  $('goTitle').textContent=challenge?(won?'蚊王挑战成功！':'蚊王挑战失败'):won?'蚊子滚开！全部通关':'被蚊子吸干了';
  $('goTitle').style.color=won?'#ffd54f':'';
  $('finalTiles').innerHTML=
    [[fmtTime(game.time),'用时'],challenge?[king.name,'挑战蚊王']:[game.stagesCleared+' / '+STAGE_COUNT,'通关'],[game.kills,'击杀'],['Lv.'+game.level,'等级']]
    .map(([v,l])=>`<div class="tile"><b>${v}</b><span>${l}</span></div>`).join('');
  $('finalWeapons').innerHTML=ownedWeapons.map(w=>`<span class="final-weapon" title="${WEAPONS[w.id].name} Lv.${w.lv}">${uiIconSpan(WEAPONS[w.id].ico,32,'final-ico')}</span>`).join('');
  uiRefreshIcons($('finalWeapons'));
  const bt=$('bestText'); bt.className=isBest?'new':''; bt.textContent=challenge?'蚊王挑战不计入闯关记录':isBest?'新纪录！':'历史最高分：'+best.toLocaleString();
  const r=game.report,kindNames={poison:'持续毒伤',bite:'叮咬',explosion:'自爆',nova:'震荡波',shot:'弹幕',strike:'天罚/踏地',slam:'跃击',beam:'旋转光束',legs:'扫腿',drain:'吸血锁链',cross:'十字光刑',decree:'神谕',tornado:'龙卷',web:'缠网'};
  const sp=stageSpec();
  $('finalReport').textContent=(challenge?(won?'已击败第 '+game.stage+' 关蚊王「'+king.name+'」· 起手武器 '+WEAPONS[game.runWeapon].name:'倒在第 '+game.stage+' 关蚊王「'+king.name+'」面前 · '+PHASE_LABEL[game.phase]):won?'终章已通关':'止步于第 '+game.stage+' 关 · '+sp.name+' · '+PHASE_LABEL[game.phase])+'\n'+
    '蚊王击败 '+r.bossKills+' 位 · 险避 '+(r.grazes||0)+' 次 · 机关启动 '+r.activations+' 次 · 灯击杀 '+r.lampKills+' · 风扇击杀 '+r.fanKills+'\n'+
    (won?'':(r.death?'致命来源：'+r.death.name+' · '+(kindNames[r.death.kind]||r.death.kind):'致命来源：未记录')+'\n')+
    runSuggestion();
  $('restartBtn').textContent=challenge?'再挑战一次':won?'再次挑战':'再来一局';
  const go=$('gameover'); go.classList.remove('hidden'); go.style.animation='none'; void go.offsetWidth; go.style.animation='';
  const el=$('finalScore'), t0=performance.now()+700;
  (function tick(now){ const k=clamp((now-t0)/1200,0,1), e=1-Math.pow(1-k,3);
    el.textContent=Math.round(score*e).toLocaleString(); if(k<1&&(game.state==='gameover'||game.state==='victory')) requestAnimationFrame(tick); })(performance.now());
}
function uiMenuInit(){
  const record=readRecords().data;
  $('bestMenu').textContent='最高分 '+record.best.toLocaleString()+' · 最远通关 '+record.bestStage+' / '+STAGE_COUNT+' 关 · 全通 '+record.clears+' 次';
  /* 限时增益：图标 + 名称 + 剩余秒数，最后 2 秒闪烁 */
  const bids=Object.keys(game.buffs).sort(), bsig=bids.join(',');
  if(bsig!==UI.bsig){ UI.bsig=bsig; UI.bchips={}; const row=$('buffRow'); row.innerHTML='';
    for(const id of bids){ const b=TIMED_BUFFS[id], d=document.createElement('div'); d.className='bf'; d.style.setProperty('--c',b.color);
      d.innerHTML=uiIconSpan(b.ico,32)+'<span>'+b.name+' <b></b></span>'; row.appendChild(d); UI.bchips[id]=d; } }
  for(const id of bids){ const d=UI.bchips&&UI.bchips[id]; if(!d)continue; const t=game.buffs[id], tx=Math.ceil(t)+'s', el=d.querySelector('b');
    if(el&&el.textContent!==tx) el.textContent=tx; d.classList.toggle('end',t<2); }
  uiRefreshIcons(document);
}
uiMenuInit();

/* ---------- 开始界面：自动演示 ---------- */
const MENU = { spawn:0, zap:.8, strike:3 };
function updateMenu(dt){
  player.x=W/2; player.y=H*.68; player.face=1; player.inv=0; player.debuffT=0; player.hp=100; player.maxhp=100; player.hitT=0;
  MENU.spawn-=dt; MENU.zap-=dt; MENU.strike-=dt;
  if(MENU.spawn<=0&&enemies.length<14){ MENU.spawn=rnd(.25,.6);
    const a=rnd(0,TAU), d=Math.max(W,H)*.6; const e0=pick(['culex','aedes','anopheles','bomber','toxin','crane','splitter','stealth','virus']);
    spawnEnemy(e0,Math.random()<.12,clamp(W/2+Math.cos(a)*d,-40,W+40),clamp(H*.68+Math.sin(a)*d,-40,H+40)); }
  for(const e of enemies){ e.wingPhase+=dt*30; e.flash-=dt; e.spawnT=Math.max(0,e.spawnT-dt); e.hitT=Math.max(0,e.hitT-dt);
    const a=Math.atan2(player.y-e.y,player.x-e.x)+Math.sin(FX.t*1.5+e.x*.01)*.9;
    e.x+=Math.cos(a)*85*dt; e.y+=Math.sin(a)*85*dt; if(inViewport(e,40))enemyAura(e,dt); }
  if(MENU.zap<=0){ const t=nearestEnemy(380);
    if(t){ MENU.zap=rnd(.35,.8); const hits=[t]; let cur=t;
      for(let i=0;i<2;i++){ let nx=null,nd=170; for(const e of enemies){ if(hits.includes(e))continue; const d=dist(cur,e); if(d<nd){nd=d;nx=e;} } if(!nx)break; hits.push(nx); cur=nx; }
      const pts=[{x:player.x,y:player.y-8}]; for(const e of hits) pts.push({x:e.x,y:e.y});
      chains.push({ hits, i:0, t:0, gap:.09, from:pts[0], width:3, hit:e=>{
        explosion(e.x,e.y,'#7ec8ff',.8); bloodBurst(e.x,e.y,.9,'#b71c1c'); fxDeath(e);
        addDmgText(e.x,e.y-e.r,rndi(14,52),'#ffffff',1); enemies.splice(enemies.indexOf(e),1); } });
    } else MENU.zap=.2; }
  if(MENU.strike<=0){ MENU.strike=rnd(5,8); const x=rnd(W*.15,W*.85), y=rnd(H*.3,H*.85);
    for(const e of [...enemies]) if(Math.hypot(e.x-x,e.y-y)<110){ explosion(e.x,e.y,'#ffe066',.8); fxDeath(e); enemies.splice(enemies.indexOf(e),1); }
    explosion(x,y,'#ffe066',2); fxThunder(x,y,95,1.2); }
  emitAmbient(dt);
  updateChains(dt);
  updateEffects(dt);
}
