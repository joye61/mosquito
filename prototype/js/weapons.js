'use strict';
/* 武器系统：只携带 1 把武器（升级宝箱里的新武器会立即替换它），没有等级上限。
   - 每把武器的所有攻击都从主角手中发出（抛符 / 抛罐 / 抛桩 / 喷射 / 吐舌 / 放电），不再在地图上凭空随机出现；
   - 成长方向统一：范围↑ 数量↑ 速度↑ 造型↑ 形变↑ 伤害↑，并在 TIER_LV 对应等级发生质变（后四段允许直接切成新机制）；
   - 武器可以无限连续开火；切换时触发出鞘技（见 SWAP_BURST），每把武器各有冷却。
   实体的逐帧更新见 weapon_ents.js，绘制见 render_weapons.js */

const handPos=()=>({x:player.x+player.face*10,y:player.y-8});
const angOf=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
function angDiff(a,b){ let d=b-a; while(d>Math.PI)d-=TAU; while(d<-Math.PI)d+=TAU; return d; }
/* 点到线段距离 */
function segDist(px,py,ax,ay,bx,by){
  const dx=bx-ax,dy=by-ay,l2=dx*dx+dy*dy||1,t=clamp(((px-ax)*dx+(py-ay)*dy)/l2,0,1);
  return Math.hypot(px-(ax+dx*t),py-(ay+dy*t));
}
function perkLvSafe(id){ return typeof perkLv==='function'?perkLv(id):Math.max(0,Math.floor((S.perks&&S.perks[id])||0)); }
function perkHasSafe(id,n){ return typeof perkHas==='function'?perkHas(id,n):perkLvSafe(id)>=n; }
function perkOverSafe(id){ return typeof perkOverloadRank==='function'?perkOverloadRank(id):0; }
function getWeapon(id){ return ownedWeapons.find(w=>w.id===id); }
function equippedWeapon(){ return ownedWeapons[game.equip]||null; }
function equippedTier(){ const w=equippedWeapon(); return w?skillTier(w.lv):0; }
function ready(id,dt){ wcd[id]=(wcd[id]||0)-dt; return wcd[id]<=0; }
/* 全局伤害倍率：属性 + 出鞘强化 + 暴怒（攻击强化 ③） */
function dmgMul(){
  let m=S.damage*(game.buffs&&game.buffs.rage>0?1.3:1);
  if(game.drawT>0) m*=1+S.drawBonus;
  if(perkHasSafe('dmg',3)) m*=1+Math.min(.45+perkOverSafe('dmg')*.05,.03*game.streak);
  return m;
}
/* 选出敌人最密集处的若干落点（互相至少相隔 sep），用于抛符 / 抛罐 / 抛桩：主角瞄准的是蚊群，而不是随机点 */
function crowdTargets(maxDist,r,n,sep=r){
  const list=nearestList(maxDist).slice(0,60), out=[];
  const score=a=>{ let c=a.king?8:0; for(const b of list) if(Math.hypot(a.x-b.x,a.y-b.y)<r) c++; return c; };
  const ranked=list.map(e=>({e,c:score(e)})).sort((a,b)=>b.c-a.c);
  for(const {e} of ranked){ if(out.length>=n)break; if(out.every(o=>Math.hypot(o.x-e.x,o.y-e.y)>=sep)) out.push(e); }
  return out;
}

/* 武器数值体系：所有武器先收敛到同一条预算曲线，再按「风险-收益系数」重定价，单发威力 = 预算 ÷ (数量 × 射速) × 效率。
   - 预算 wBudget(lv)：Lv1 为 1，随等级成长（含 Lv5/9/13/17 质变台阶），对所有武器相同；
   - 数量 / 射速成长 wScale：出手越来越多、越来越快，所以单发越来越轻，弹道数量与速度是主要成长感来源；
   - 效率 WEAPON_K：每把武器在 9 个形态段「起点、终点」的修正（命中率、覆盖面、控场折价），
     共 18 个值，由 tools/sim.cjs calib 对着「预算 × RISK_SHARE」自动校准，不手工调；
   - 风险-收益系数 RISK_SHARE（tools/sim.cjs）：近身 / 短射程武器（蚊香、火焰喷射等）校准目标高于预算，
     用伤害补偿危险性；全屏追踪 / 远距抛掷 / 强控场武器低于预算；每把武器 9 段高低起伏，任何武器在不同阶段各有强势与弱势。
   慢的武器（冷却长、持续时间短）单发必然更重，快或多的武器单发更轻；风险一致时结果趋同。 */
const BUDGET_KNOTS = [[1,1],[5,4],[9,22.7],[13,66.7],[17,140],[20,200]];
/* 全体武器的总威力倍率；Lv20 以后预算每级 ×1.12 继续增长（武器没有等级上限） */
const WEAPON_POWER = 1.4;
function wBudget(lv){
  if(lv>20) return WEAPON_POWER*200*Math.pow(1.12,lv-20);
  return WEAPON_POWER*wBudgetBase(lv);
}
function wBudgetBase(lv){
  let i=0; while(i<BUDGET_KNOTS.length-2&&lv>BUDGET_KNOTS[i+1][0]) i++;
  const [l0,b0]=BUDGET_KNOTS[i], [l1,b1]=BUDGET_KNOTS[i+1];
  return b0*Math.pow(b1/b0,clamp((lv-l0)/(l1-l0),0,1));
}
const WEAPON_K = {
  block:  [1.731,1.076,0.375,0.19,0.117,0.087,0.07,0.053,0.031,0.022,0.159,0.161,0.059,0.055,0.138,0.133,0.08,0.108],  /* 方块弹 */
  swatter:[0.843,0.564,0.281,0.182,0.09,0.077,0.039,0.034,0.023,0.025,0.13,0.142,1.085,1.101,0.137,0.155,0.056,0.078],  /* 电蚊拍 */
  coil:   [7.188,5.914,4.644,3.122,1.261,1.488,1.38,1.517,0.891,1.092,0.687,0.832,1.04,1.343,0.458,0.613,1.526,2.587],  /* 蚊香 */
  frost:  [1.418,1.506,5.288,6.371,0.345,0.399,0.065,0.07,0.049,0.054,0.067,0.076,0.075,0.081,0.056,0.063,0.066,0.082],  /* 寒冰新星 */
  spray:  [1.851,1.318,0.684,0.439,0.986,0.869,0.176,0.151,0.161,0.196,0.493,0.594,1.984,2.253,0.246,0.292,0.353,0.453],  /* 灭蚊毒雾 */
  dragon: [1.071,0.826,0.611,0.328,0.197,0.174,0.062,0.059,0.106,0.107,0.143,0.133,0.071,0.082,0.48,0.637,0.18,0.282],  /* 蜻蜓 */
  thunder:[0.117,0.198,0.065,0.095,0.085,0.097,0.081,0.096,0.06,0.072,0.066,0.082,0.073,0.089,0.066,0.08,0.071,0.106],  /* 雷电法阵 */
  flame:  [1.471,1.589,1.152,0.881,0.732,0.866,0.891,1.123,1.009,1.29,1.682,2.233,2.375,3.064,3.438,4.446,2.061,3.261],  /* 火焰喷射 */
  bat:    [1.621,0.85,0.8,0.526,0.432,0.399,0.144,0.16,0.195,0.235,0.163,0.206,0.321,0.417,0.211,0.415,0.273,0.321],  /* 蝙蝠回旋 */
  web:    [3.111,3.6,1.284,1.363,0.208,0.227,0.204,0.233,0.16,0.198,0.201,0.236,0.426,0.514,0.507,0.624,0.927,1.346],  /* 蜘蛛网 */
  gust:   [0.921,1.268,0.508,0.4,0.4,0.446,0.328,0.37,0.225,0.272,1.274,1.297,0.651,0.796,4.611,5.448,4.777,6.988],  /* 强风炮 */
  cluster:[0.42,0.346,0.159,0.126,0.098,0.091,0.083,0.088,0.071,0.079,0.356,0.427,0.444,0.467,0.504,0.608,0.435,0.63],  /* 集束爆破 */
  cracker:[0.856,0.895,0.635,0.582,0.243,0.256,0.19,0.199,0.267,0.284,0.287,0.262,0.453,0.482,0.603,0.663,0.169,0.215],  /* 鞭炮连爆 */
  laser:  [0.365,0.421,0.165,0.183,0.113,0.12,0.125,0.138,0.082,0.103,0.136,0.171,0.143,0.177,0.13,0.167,0.146,0.239],  /* 旋光激光（常驻常亮） */
  fence:  [1.142,1.538,0.979,0.87,0.63,0.939,0.722,1.119,0.501,0.67,0.896,1.206,0.67,0.803,3.768,4.688,2.94,4.453],  /* 电网围栏 */
};
/* 段内线性（对数）插值：每段 4 级（Lv17-20 也是 4 级），段首、段尾各有一个校准值 */
function wEfficiency(id,lv){
  const k=WEAPON_K[id], t=skillTier(lv), a=TIER_LV[t-1], b=t>=TIER_MAX?a+11:TIER_LV[t]-1, p=clamp((lv-a)/Math.max(1,b-a),0,1);
  return Math.exp(Math.log(k[2*(t-1)])*(1-p)+Math.log(k[2*(t-1)+1])*p);
}
/* 线性成长项用的有效等级：16 级以内原样，之后增速逐步放缓，避免等级到 60 以上时范围 / 数量失控（形态质变靠 skillTier，不靠它） */
function wLvEff(lv){ return lv<=16?lv:lv<=32?16+(lv-16)*.5:24+(lv-32)*.25; }
const DMG_KEYS = /^(dmg|dps|burnDps|pulseDmg|trailDps|shatterDmg|fieldDps|burstDmg|pingDmg|tick|icicleDmg|hailDmg|dragonDmg|auroraDmg|bergDmg|fanDmg|reflectDmg|columnDmg|haloDmg|rainDmg|tipDmg)$/;
/* 成长：等级越高，一次发出的数量越多、出手越快（子弹越来越多越来越快），单发伤害按数量与射速折算。
   只有电蚊拍的条数 / 链接数、毒雾罐的罐数套用统一数量倍率；其余武器的数量在各自公式里显式给出，避免「数量 × 数量」叠乘失控。 */
const COUNT_SCALE = { swatter:['bolts','chain'], spray:['cans'] };
/* 落地持续型武器（法阵 / 电网 / 蛛网 / 冰霜场 / 毒云）：持续时间 = 出手间隔 × 2.2，同屏最多叠 2 层；射速成长对它们打折，避免越升级越密 */
const ZONE_LIFE = { thunder:'life', fence:'life', web:'netLife', frost:'fieldLife', spray:'cloudLife' };
const ZONE_RATE_POW = { thunder:.6, fence:.6, web:.6, frost:.3 };
function wScale(lv){
  const tier=skillTier(lv);
  return { cnt:1+.12*(lv-1)+.2*(tier-1), rate:1+.07*(lv-1)+.12*(tier-1) };
}
/* 体积软上限：超过拐点后只按幂次缓慢增长，避免后期光圈 / 弹体 / 闪电超出屏幕；拐点以下（前中期）保持原值 */
const SOFT_SIZE = [
  [/^(radius|puffR|cloudR|domainR|splash|R|sub|spread|r|boom|ringR|auraR|pingR|moonR|stormR|slam|strikeR|gridR|orbR|smashR|sigilR|lavaR|sunR|flareR|fieldR|icicleR|bergR|prismR|tipR|haloR|columnR|rainR|trailR|phoenixR|eruptionR|coreR|reach)$/,150,.6],
  [/^(len|fanLen|dragonLen)$/,300,.6],
  [/^width$/,6,.5], [/^w$/,10,.5], [/^haloW$/,30,.5], [/^size$/,12,.6],
];
function softSize(v,knee,pow){ return v<=knee?v:knee*Math.pow(v/knee,pow); }
function wStats(id,lv){
  const s=wStatsRaw(id,lv), sc=wScale(lv), m=wEfficiency(id,lv)*wBudget(lv)/(sc.cnt*sc.rate);
  for(const key of Object.keys(s)){
    if(typeof s[key]=='number'){ const rule=SOFT_SIZE.find(r=>r[0].test(key)); if(rule) s[key]=softSize(s[key],rule[1],rule[2]); }
    if(DMG_KEYS.test(key)) s[key]*=m;
    else if((COUNT_SCALE[id]||[]).includes(key)&&typeof s[key]==='number'&&s[key]>=1) s[key]=Math.round(s[key]*sc.cnt);
  }
  if(s.cd) s.cd=Math.max(.14,s.cd/Math.pow(sc.rate,ZONE_RATE_POW[id]||1));
  if(ZONE_LIFE[id]) s[ZONE_LIFE[id]]=clamp(s.cd*2.2,2,7);
  return s;
}
function wStatsRaw(id,lv){
  /* T 为真实形态（1~9）；tier 是封顶为 5 的旧形态，旧公式沿用它。T>=6 的新形态由各武器 case 自己用 T 扩展 */
  const T=skillTier(lv), tier=Math.min(5,T), D=dmgMul(), A=S.aoe, N=S.count, L=wLvEff(lv);
  switch(id){
    /* 电蚊拍：前五段保留连锁闪电，后四段依次改成落雷电网、悬浮电球、雷锤砸地与雷暴天幕 */
    case 'swatter':
      if(T<=5) return { dmg:15*D, form:T, range:(220+14*lv+(tier>=5?140:0))*A, jump:(160+3*lv+(tier>=5?150:0))*A,
        chain:4+.12*(lv-1)+(tier>=2?2:0)+(tier>=4?2:0), rebounds:(tier>=3?1:0)+(tier>=5?1:0), bolts:[2,2.5,3,3.5,4][tier-1]+N, width:1.8+.12*lv+[0,.3,.6,2.2,2.8][tier-1],
        gap:[.07,.06,.05,.035,.03][tier-1], tier:T, cd:[.8,.8,.8,.6,.6][tier-1] };
      if(T===6) return { dmg:17*D, form:T, tier:T, range:(360+12*L)*A, jump:(220+4*L)*A, chain:5.8+.12*(L-16), rebounds:1, width:6.4+.14*L,
        gap:.05, strikes:4+Math.floor((L-18)/7)+N, strikeR:(76+2.2*L)*A, gridR:(62+1.6*L)*A, gridLife:2.8, cd:.92 };
      if(T===7) return { dmg:14*D, form:T, tier:T, range:(340+10*L)*A, jump:(230+4.5*L)*A, chain:5.2+.1*(L-18), rebounds:1, width:6.8+.16*L,
        gap:.042, orbs:clamp(2+Math.floor((L-18)/14)+N,2,4), orbR:(56+1.2*L)*A, orbLife:4.4, orbitR:88+1.2*L, orbitSpeed:1.9, cd:1.02 };
      if(T===8) return { dmg:18*D, form:T, tier:T, range:(390+10*L)*A, jump:(280+5*L)*A, chain:6+.1*(L-20), rebounds:2, width:8+.18*L,
        gap:.038, smashes:2+Math.floor((L-20)/12)+N, smashR:(96+2.4*L)*A, gridR:(72+1.4*L)*A, gridLife:2.4, cd:1.06 };
      return { dmg:16*D, form:T, tier:T, range:(460+12*L)*A, jump:(320+5.5*L)*A, chain:6.4+.12*(L-22), rebounds:2, width:8.8+.18*L,
        gap:.03, strikes:clamp(8+Math.floor((L-22)/6)+N*2,8,14), strikeR:(108+2.6*L)*A, gridR:(84+1.8*L)*A, gridLife:3.6,
        orbs:clamp(3+Math.floor((L-24)/18)+N,3,5), orbR:(68+1.4*L)*A, orbLife:6, orbitR:108+1.4*L, orbitSpeed:2.4, stormR:(220+3.2*L)*A, cd:1.18 };
    case 'coil':
      if(T<=5) return { dps:12*D, form:T, radius:(80+5.5*lv+10*(tier-1))*A, burn:tier>=2, burnDps:3.5*D, burnDur:2+.2*lv,
        pulse:tier>=3, pulseCd:Math.max(2.2,5.2-.5*tier), pulseDmg:30*D, pulseMul:1.25+.08*tier, pulses:tier>=5?2:1,
        trail:tier>=4, trailR:30+lv*.8, trailLife:3+.08*lv, trailDps:12*D, vortex:tier>=5?80+3*lv:0, spiral:tier>=3, tier:T };
      if(T===6) return { dps:10*D, form:T, tier:T, radius:(160+5*L)*A, burn:true, burnDps:4.6*D, burnDur:2.8+.16*L, pulse:true,
        pulseCd:2.3, pulseDmg:34*D, pulseMul:1.32, pulses:2, spiral:true, trail:true, trailR:36+L*.7, trailLife:3.4, trailDps:13*D,
        sigils:clamp(2+Math.floor((L-16)/10)+N,2,4), sigilR:(64+2*L)*A, sigilLife:3.4, sigilCd:1.28, vortex:0 };
      if(T===7) return { dps:11*D, form:T, tier:T, radius:(145+8*L)*A, burn:true, burnDps:5.1*D, burnDur:3+.16*L, pulse:true,
        pulseCd:2.1, pulseDmg:38*D, pulseMul:1.38, pulses:2, spiral:true, phoenix:clamp(1+Math.floor((L-18)/16)+N,1,3), phoenixR:(38+1.1*L)*A,
        phoenixLife:3.4, phoenixSpeed:260+6*L, phoenixCd:1.2, orbitR:86+1.1*L, trail:false, vortex:0 };
      if(T===8) return { dps:12*D, form:T, tier:T, radius:(190+5*L)*A, burn:true, burnDps:5.6*D, burnDur:3.2+.16*L, pulse:true,
        pulseCd:1.9, pulseDmg:42*D, pulseMul:1.46, pulses:3, lava:clamp(3+Math.floor((L-20)/12)+N,3,5), lavaR:(74+2.2*L)*A,
        lavaLife:4.5, lavaCd:1.35, trailDps:13*D, vortex:60+2.6*L, spiral:false, trail:false };
      return { dps:13*D, form:T, tier:T, radius:(150+4*L)*A, burn:true, burnDps:6.4*D, burnDur:3.6+.18*L, pulse:true,
        pulseCd:1.6, pulseDmg:48*D, pulseMul:1.6, pulses:3, sun:true, sunR:(68+1.4*L)*A, flareR:(240+3.2*L)*A, flareDmg:34*D,
        flareCd:1.18, trail:false, vortex:90+2.8*L, spiral:false };
    case 'frost':{
      const rings=[1,1,2,2,3,3,4,4,4][T-1]+(N>1?1:0);
      const modes=['ring','spiral','cage','glacier','blizzard','dragon','bloom','night','age'];
      return { dmg:(T>=7?12.5:T>=5?12:11)*D, radius:(146+12*L+[0,18,34,52,78,102,128,164,210][T-1])*A, speed:[560,500,520,460,430,420,360,330,300][T-1],
        rings, ringGap:[.24,.18,.16,.14,.12,.11,.1,.09,.08][T-1], shape:modes[T-1], arms:[6,2,3,4,5,2,6,3,8][T-1], twist:[0,1.4,1.8,1.9,2.1,2.4,2.6,2.8,3.1][T-1],
        slow:Math.min(.44+.012*L+.03*T,.96), freeze:Math.min(.28+.008*L+.05*T,.95), freezeDur:1+.05*L+.16*T,
        shatter:T>=3, shatterDmg:(16+2*Math.max(0,T-3))*D, spike:T>=2, spikeMul:[1.05,1.12,1.22,1.28,1.35,1.45,1.55,1.7,1.9][T-1],
        shell:T>=3, shellMul:1.15+.15*Math.max(0,T-3), chain:T>=3?Math.min(.35+.07*(T-3),.82):0,
        field:T>=4, fieldR:(132+5*L+[0,0,0,44,72,90,108,134,170][T-1])*A, fieldLife:0, fieldDps:(9+T*.9)*D,
        icicles:T>=4?[0,0,0,3,4,5,6,6,7][T-1]:0, icicleDmg:(13+T*1.1)*D, icicleR:(30+T*4)*A,
        hail:T>=5, hailCount:T>=5?[0,0,0,0,4,5,6,7,8][T-1]:0, hailDmg:(12+T)*D,
        dragonHeads:T>=6?[0,0,0,0,0,1,2,2,3][T-1]:0, dragonLen:(110+6*L+[0,0,0,0,0,70,90,120,150][T-1])*A, dragonDmg:(10+T*.9)*D,
        petals:T>=7?[0,0,0,0,0,0,6,8,10][T-1]:0, petalArc:T>=7?(.34+.02*T):0,
        auroraBands:T>=8?[0,0,0,0,0,0,0,2,3][T-1]:0, auroraDmg:(11+T)*D,
        bergCount:T>=9?3+Math.min(2,Math.max(0,Math.floor((L-30)/10))):0, bergDmg:(18+T*1.2)*D, bergR:(66+T*4)*A,
        blizzard:T>=5, cd:[2.15,2.12,2.08,2.12,2.22,2.8,3,3.2,3.5][T-1] };
    }
    case 'spray':
      if(T<=5) return { dps:11*D, form:T, jet:tier<3, dur:.9+.03*lv, puffR:(34+2*lv+6*tier)*A, puffLife:1.3+.1*lv+.5*(tier-1), reach:(150+6*lv)*A,
        can:tier>=3, cans:(tier>=4?2:1)+N, cloudR:(110+5*(lv-9)+14*(tier-3))*A, cloudLife:0, drift:tier>=4, burst:tier>=4, burstDmg:26*D,
        domain:tier>=5, domainR:(210+4*(lv-17))*A, slow:Math.min(.25+.02*lv,.6), cd:tier>=3?1.8:1.2, tier:T };
      if(T===6) return { dps:12*D, form:T, tier:T, jet:false, dur:0, can:true, cans:1.2+N*.2, cloudR:(124+3.4*L)*A, cloudLife:0,
        drift:false, burst:false, burstDmg:18*D, swamp:true, expand:1.45, bubble:true, reach:(180+5*L)*A, slow:Math.min(.35+.018*L,.72), cd:1.95 };
      if(T===7) return { dps:12.5*D, form:T, tier:T, jet:false, dur:0, can:false, cans:0, cloudR:(60+1.2*L)*A, cloudLife:0,
        drift:true, burst:true, burstDmg:22*D, wyrm:true, wyrms:clamp(1+Math.floor((L-18)/18)+N,1,3), wyrmSpeed:250+6*L, reach:(200+6*L)*A,
        slow:Math.min(.38+.018*L,.74), cd:1.55 };
      if(T===8) return { dps:13*D, form:T, tier:T, jet:false, dur:0, can:true, cans:1.1+N*.2, cloudR:(110+2.8*L)*A, cloudLife:0,
        drift:false, burst:true, burstDmg:34*D, spore:true, splitBombs:2, chainDepth:1, reach:(190+5*L)*A, slow:Math.min(.42+.02*L,.78), cd:2.0 };
      return { dps:14*D, form:T, tier:T, jet:false, dur:0, can:true, cans:1.3+N*.25, cloudR:(150+3.2*L)*A, cloudLife:0,
        drift:false, burst:true, burstDmg:38*D, domain:true, domainR:(260+3.5*L)*A, plague:true, bubble:true, expand:1.25,
        splitBombs:1, chainDepth:1, reach:(220+6*L)*A, slow:Math.min(.46+.02*L,.82), cd:2.2 };
    case 'block':
      if(T<=5) return { dmg:26*D, form:T, shots:1+Math.floor(lv/3)+(tier>=3?1:0)+(tier>=5?2:0)+N, speed:520+14*lv, turn:3+.12*lv, size:9+lv*.45+tier*1.5,
        splash:(24+2.4*lv+8*(tier-1))*A, shatter:tier>=2?Math.min(16,2+tier+Math.floor(lv/4)):0, fragDmg:.45, heavy:tier>=3, split:tier>=4, storm:tier>=5,
        pierce:tier>=5?1+Math.floor((lv-17)/4):0, gap:Math.max(.035,.11-.003*lv), tier:T, cd:.55 };
      if(T===6) return { dmg:30*D, form:T, tier:T, shots:clamp(4+Math.floor((L-18)/4)+N,4,8), speed:860+8*L, turn:0, size:18+L*.35,
        splash:(92+2.8*L)*A, shatter:4+Math.floor((L-16)/10), fragDmg:.52, heavy:true, split:false, storm:false, pierce:0, meteor:true, gap:.08, cd:.78 };
      if(T===7) return { dmg:29*D, form:T, tier:T, shots:clamp(5+Math.floor((L-18)/5)+N,5,9), speed:640+10*L, turn:4.8+.08*L, size:16+L*.32,
        splash:(82+2.4*L)*A, shatter:6, fragDmg:.5, heavy:true, split:true, storm:false, pierce:1, sentry:true, orbitR:66+L*.45, gap:.09, cd:.62 };
      if(T===8) return { dmg:24*D, form:T, tier:T, shots:clamp(7+Math.floor((L-20)/4)+N*2,7,12), speed:430+7*L, turn:0, size:14+L*.25,
        splash:(72+2.1*L)*A, shatter:3, fragDmg:.4, heavy:false, split:false, storm:false, pierce:2+Math.floor((L-20)/14), wall:true, wallGap:18+L*.35, wallAmp:18+L*.25, gap:.02, cd:.74 };
      return { dmg:28*D, form:T, tier:T, shots:clamp(8+Math.floor((L-22)/3)+N*2,8,16), speed:920+9*L, turn:0, size:20+L*.4,
        splash:(118+3*L)*A, shatter:8, fragDmg:.55, heavy:true, split:true, storm:true, pierce:2+Math.floor((L-22)/10), meteor:true, genesis:true, gap:.045, cd:.98 };
    case 'dragon':{
      const L=wLvEff(lv), countCap=[12,18,22,26,30,24,32,40,48][T-1];
      return { dmg:7*D, count:Math.min(countCap,[3,5,8,10,12,10,12,16,20][T-1]+Math.round(L*[1.1,.95,.9,.86,.82,.56,.62,.68,.74][T-1])+N*2+(T>=5?2:0)),
        size:Math.min(T>=8?18:15,3.2+L*.24+T*.46+(T>=6?1.2:0)+(T>=8?1.8:0)), pierce:T>=9?5:T>=8?4:T>=6?3:T>=5?2:T>=3?T-2:0,
        boom:T>=9?Math.min(180,(68+2.4*L)*A):T>=8?Math.min(156,(58+2.1*L)*A):T>=7?Math.min(132,(50+1.9*L)*A):T>=4?Math.min(112,(34+2.1*L+(T>=6?10:0))*A):0,
        storm:T>=5, leader:T===6, wingTrail:T>=7, nest:T>=8, nests:T>=9?2:1, nestLife:T>=8?3.9+.22*T:0, nestRate:T>=9?.11:.16, spawnBurst:T>=9?4:3,
        spiral:T>=9, ringShock:T>=9, ringR:T>=9?Math.min(460,(210+7*Math.max(L-16,0))*A):0, speed:Math.min(760,380+7*L+[0,30,50,80,110,150,190,210,240][T-1]),
        turn:T>=9?15:T>=7?13:T>=5?11:9, squadSpread:T>=6?Math.min(78,36+L*1.2):0, cd:T>=9?2.1:T>=8?1.8:T>=6?1.1:T>=5?1:.5 };
    }
    case 'thunder':{
      const L=wLvEff(lv), arrayCap=T>=8?5:T>=6?4:3;
      return { dmg:28*D, arrays:Math.min(arrayCap,[1,2,2,3,3,4,4,5,5][T-1]+N), R:Math.min(T>=9?360:T>=8?300:240,(95+5*L+[0,10,18,28,40,58,74,92,110][T-1])*A),
        life:0, pulse:Math.max(T>=9?.18:T>=8?.2:T>=6?.22:.26,[.55,.5,.44,.38,.32,.28,.25,.22,.2][T-1]-.012*L), strikes:Math.min(T>=9?18:T>=8?15:13,[2,4,6,8,10,12,13,15,18][T-1]),
        pillar:T>=3, link:T>=4, domain:T>=5, domainR:T>=5?Math.min(T>=9?460:360,(250+6*Math.max(L-16,0)+(T>=8?42:0))*A):0, layers:T>=8?4:T>=6?3:T>=5?2:1,
        serpent:T>=7, cataclysm:T>=8, sky:T>=9, serpentR:T>=9?48:T>=8?42:T>=7?34:0, cd:T>=9?1.35:T>=8?1.45:T>=6?1.52:1.6 };
    }
    case 'flame':{
      /* 基础长度上浮：前期火焰扇不再贴脸（Lv1 由约 128px 提到约 143px），近身风险主要靠 RISK_SHARE 的高额前期目标补偿 */
      const L=wLvEff(lv), baseLen=(136+7*L+14*(tier-1))*A;
      return { dps:38*D, len:Math.min(T>=9?540:T>=8?420:T>=7?340:300,baseLen*(T>=9?2.7:T>=8?2.15:T>=7?1.85:T>=6?1.72:T>=3?1.6:1)),
        half:T>=9?.15:T>=8?.18:T>=7?.16:T>=6?.24:T>=3?.2:Math.min(.3+.016*L+.03*T,.78), cones:[1,1,1,2,4,2,2,3,6][T-1], spin:T===5||T===6||T>=8,
        spinRate:[0,0,0,0,2.3,3.7,2.8,2.1,2.9][T-1], burnDps:7*D, burnDur:2+.18*L, dur:1.1+.04*L+(T>=8?.25:0), patches:T>=3, dragonHead:T>=3,
        originR:T>=9?82:T>=8?54:T===6?26:0, originSpin:T>=9?2.6:T>=8?1.8:T===6?4.8:0, eruptionR:T>=9?Math.min(340,(170+6*L)*A):0, blueHot:T>=9, vortex:T>=6,
        cd:T>=9?.9:T>=8?.94:1.0 };
    }
    case 'bat':{
      const L=wLvEff(lv), countCap=[10,14,18,22,26,24,28,32,36][T-1];
      return { dmg:12*D, count:Math.min(countCap,[3,4,6,8,10,8,10,12,14][T-1]+Math.floor(L*.75)+N), range:Math.min(T>=9?420:T>=8?380:340,(200+11*L+18*(T-1))*A),
        speed:430+[0,20,30,40,55,70,85,90,100][T-1], size:Math.min(T>=9?26:T>=8?20:16,8+L*.22+(T>=6?1.8:0)+(T>=9?5:0)), orbit:T>=3, orbitTime:T>=9?1.15:T>=8?1:T>=6?.92:.7,
        ping:T>=4, pingR:T>=9?Math.min(340,(120+5*L)*A):Math.min(T>=8?220:170,(80+4*L+(T>=6?22:0))*A), pingDmg:18*D, stagger:T>=6, split:T>=7,
        stun:T>=9?.58:T>=8?.48:T>=7?.42:T>=6?.34:0, leech:T>=9?.0052:T>=8?.0044:T>=7?.0036:0, moon:T>=7, moonR:T>=9?Math.min(260,(118+4.8*L)*A):T>=7?Math.min(200,(96+4*L)*A):0,
        echoes:T>=9?3:T>=8?2:T>=7?1:0, aura:T>=8, auraR:T>=9?Math.min(420,(160+6*L)*A):Math.min(220,(96+4*L)*A), king:T>=9, cd:T>=9?1.28:T>=8?1.36:1.6 };
    }
    case 'web':{
      const L=wLvEff(lv), form=['net','spread','bite','pull','lace','brood','giant','storm','apocalypse'][T-1];
      const countCaps=[2,4,5,6,6,4,2,2,1], countBase=[1,2,3,4,4,3,1,1,1];
      return { form, dmg:7*D, slow:Math.min(.42+.018*L+.03*T,.95), radius:Math.min(T>=9?250:T>=8?210:T>=7?180:T>=6?160:140,(58+4.4*L+[0,10,16,24,34,46,70,92,126][T-1])*A),
        count:Math.min(countCaps[T-1]+N,countBase[T-1]+Math.floor(L/10)+N), netLife:0, hold:Math.min(7,.9+.08*L+.18*T), tick:T>=3?6.2*D*(T>=5?1.12:1):0,
        pull:T>=4?34+10*Math.max(0,T-3)+Math.max(0,L-8)*2.1:0, lace:T>=5?1:0, brood:T===6?Math.min(4,2+Math.floor(L/10)):T===7?1:T===8?5:T===9?8:0,
        stormR:T===8?Math.min(320,(180+4.5*L)*A):T===9?Math.min(520,(320+4*L)*A):0, slam:T===7?Math.min(220,(110+3*L)*A):T===9?Math.min(260,(140+2.5*L)*A):0,
        giant:T===7, cd:T>=8?1.7:T===7?1.55:1.4 };
    }
    case 'gust':{
      const L=wLvEff(lv), form=['shot','double','broad','fan','barrage','tornado','blade','eye','cataclysm'][T-1];
      return { form, dmg:24*D, tick:T>=6?18*D:0, radius:Math.min(form==='blade'?52:form==='eye'?200:form==='cataclysm'?360:form==='tornado'?92:180,
        (18+1.4*L+[0,6,12,16,24,56,18,120,240][T-1])*A), speed:form==='tornado'?150+6*L:form==='blade'?320+16*L:form==='eye'||form==='cataclysm'?0:180+10*L,
        life:form==='eye'?2.8+.03*L:form==='cataclysm'?1.1:form==='tornado'?3.4+.02*L:2.4+.1*T, shots:([1,2,2,3,5,2,4,1,1][T-1]||1)+(T<=7?N:0),
        push:(form==='blade'?160+6*L:260+8*L+T*18), suck:T===6?80+6*L:T===8?140+6*L:T===9?170+5*L:0, coreR:T===8?Math.min(100,(44+2.4*L)*A):T===9?Math.min(130,(56+2.2*L)*A):0,
        expand:T===9?620:0, cd:T===8?2.1:T===9?2.4:T>=6?1.7:1.5 };
    }
    case 'cluster':{
      const L=wLvEff(lv), form=['burst','burst','shrapnel','knock','cascade','minefield','bomber','nuke','hell'][T-1];
      const caps=[10,14,18,22,26,12,10,1,18], base=[5,8,11,14,17,8,6,1,12], grow=T===8?0:(T>=6?.35:.7);
      return { form, dmg:18*D, count:Math.min(caps[T-1]+N*2,base[T-1]+Math.floor(L*grow)+N*2), size:Math.min(T>=8?18:14,7+L*.35+T),
        sub:Math.min(T===8?230:T===9?180:T===6?118:T===7?96:128,(58+1.8*L+[0,6,12,18,24,34,22,96,70][T-1])*A), knock:T>=4, chain:T>=5?(T>=9?2:1):0,
        spread:Math.min(T===9?300:T===6?220:T===7?260:180,(70+3.4*L)*A), linger:T===6?2.2:T===7?1.6:T===8?1.2:T===9?2.6:0, drops:T===7?Math.min(10,6+Math.floor(L/8))+N:0,
        cd:T===7?1.9:T===8?2.3:T===9?2.1:T===6?1.8:1.4 };
    }
    case 'cracker':{
      const L=wLvEff(lv), form=['line','double','fan','fan5','star','firework','dragon','rain','festival'][T-1];
      return { form, dmg:17*D, lines:[1,2,3,5,8,0,0,0,0][T-1], blasts:Math.min(T<=5?32:T===8?22:T===9?30:14,[6,9,11,14,17,8,10,14,20][T-1]+Math.floor(L*(T<=5?.45:T===8?.25:.2))+N),
        gap:T<=5?46:T===7?38:0, r:Math.min(T===9?120:T===6?78:T===7?60:T===8?72:88,(30+.9*L+3*T)*A), big:T>=4&&T<=5, finale:T===5, rockets:T===6?Math.min(6,3+Math.floor(L/10))+N:T===9?4:0,
        serpent:T===7?1:0, rain:T===8?Math.min(18,10+Math.floor(L/4))+N:T===9?Math.min(28,16+Math.floor(L/3))+N:0, burst:T===6?Math.min(10,6+Math.floor(L/6)):T===9?12:0,
        cd:T===6?1.8:T===7?1.9:T===8?2.0:T===9?2.4:1.4 };
    }
    case 'laser':{
      /* 常驻旋光：光束从装备起绕身旋转、永不收起（没有出手间隔与持续时间）；
         条数随质变与品质成长、转速随等级成长，伤害与命中频率的预算由 WEAPON_K 校准吸收 */
      const beams=[1,2,3,4,6,5,5,6,6][T-1]+(N>1?1:0);
      return { dmg:(T>=8?22:T>=5?24:27)*D, beams, len:(178+7*L+[0,16,26,40,56,78,96,126,150][T-1])*A, w:7+.5*L+[0,1,2,4,6,8,9,12,14][T-1],
        spin:4.5+.12*L+[0,0,.08,.18,.24,.28,.34,.38,.42][T-1],
        prisms:T>=2?[0,2,3,4,6,5,5,6,6][T-1]:0, prismR:(68+3*L+[0,14,20,28,34,42,54,64,74][T-1])*A,
        fan:(T===2||T===3)?1:0, fanArc:T>=2?.42:.2, fanLen:(110+6*L+[0,22,28,36,48,64,74,84,96][T-1])*A, fanDmg:11*D,
        reflectSides:T===3?3:T===4?6:T===5?7:T===7?8:T>=8?10+(T-8)*2:0, reflectSkip:T===4?2:T===5?2:T===7?3:T>=8?3:1, reflectDmg:(9+T*.7)*D,
        tip:T>=3, tipR:(42+2.5*L+[0,0,18,22,28,32,38,46,54][T-1])*A, tipDmg:(12+T*.8)*D,
        spectral:T>=5, columns:T>=6?[0,0,0,0,0,2,2,3,4][T-1]:0, columnR:(36+4*T)*A, columnDmg:(16+T)*D,
        mesh:T>=7, halo:T>=8, haloR:(T>=8?(74+5*L+[0,0,0,0,0,0,0,74,98][T-1])*A:0), haloW:(T>=8?(24+T*3)*A:0), haloDmg:(10+T*.9)*D,
        rain:T>=9?8+Math.min(6,Math.max(0,Math.floor((L-40)/3))):0, rainR:(220+8*L)*A, rainDmg:(13+T)*D, judge:T>=9 };
    }
    case 'fence':{
      const L=wLvEff(lv), form=['line','corridor','tri','square','hex','cube','tower','coil','prison'][T-1];
      return { form, dps:18*D, cages:Math.min(T===9||T===8?1:T===7?2:T===6?2:4,([1,1,2,3,3,2,2,1,1][T-1]||1)+Math.floor(Math.max(0,L-8)/18)+N),
        sides:[1,2,3,4,6,4,4,8,6][T-1], len:Math.min(T===8?230:T===9?280:220,(120+4.5*L+[0,6,12,18,26,40,32,70,110][T-1])*A), life:0,
        discharge:T>=5, height:T>=6?Math.min(90,48+L*1.4):0, posts:T===7?Math.min(6,4+Math.floor(L/12)):0, magnet:T===8?140+5*L:T===9?90+3*L:0, nested:T===9?3:0, cd:T===8?2.0:T===9?2.4:T===7?2.1:2.2 };
    }
  }
}

/* ---------- 燃烧 / 中毒：持续伤害 ---------- */
function igniteEnemy(e,dur,dps){
  if(e.king&&!(e.burnT>0)){ dur*=.6; }
  if(!(e.burnT>0)){ e.burnTick=0.5; spawnParticle(e.x,e.y,'#ff8a3a',5,90); }
  e.burnT=Math.max(e.burnT||0,dur); e.burnDps=Math.max(e.burnDps||0,dps);
}
function updateBurns(dt){
  for(const e of [...enemies]){ if(!(e.burnT>0)) continue;
    e.burnT-=dt; e.burnTick-=dt;
    if(e.burnTick<=0){ e.burnTick=0.5; hurtEnemy(e,e.burnDps*0.5,false,true); }
    if(e.burnT<=0) e.burnDps=0; }
}

/* ---------- 电蚊拍：前五段为连锁闪电，后四段依次转成落雷电网、悬浮电球、雷锤与雷暴天幕 ---------- */
const SWATTER_COLORS = ['#7ec8ff','#5ef2d6','#b388ff','#ff6ad5'];
function hslHex(h,s,l){
  h=((h%360)+360)%360; s/=100; l/=100;
  const k=n=>(n+h/30)%12, a=s*Math.min(l,1-l), f=n=>l-a*Math.max(-1,Math.min(k(n)-3,9-k(n),1));
  return '#'+[f(0),f(8),f(4)].map(v=>Math.round(v*255).toString(16).padStart(2,'0')).join('');
}
function swatterColor(form,hop=0,phase=0){
  if(form>=9) return hslHex(phase+hop*44+FX.t*120,100,74);
  if(form===8) return hop%2 ? '#ffe066' : '#9fd8ff';
  if(form===7) return hslHex(phase+hop*22,100,72);
  if(form>=5) return hslHex(phase+hop*26,100,66);
  return SWATTER_COLORS[Math.max(0,form-1)];
}
function fireChain(target, dmg, chain, width, opts={}){
  const hitList=[target]; let cur=target; const jump=opts.jump||170*S.aoe;
  for(let i=1;i<chain;i++){ let nx=null,nd=jump;
    for(const e of enemies){ if(hitList.includes(e))continue; const d=dist(cur,e); if(d<nd){nd=d;nx=e;} }
    if(!nx)break; hitList.push(nx); cur=nx; }
  /* 回弹：闪电链走到尽头后，沿原路折返，再打一遍（威力递减）；每多一次回弹就多折返一轮 */
  const fwd=hitList.length, rebounds=opts.rebounds||0;
  if(fwd>1) for(let r=0;r<rebounds;r++){
    const pass=hitList.slice(0,fwd).slice(0,-1); if(r%2===0) pass.reverse();
    for(const e of pass) hitList.push(e); }
  const tier=opts.tier||1, phase=rnd(0,360);
  chains.push({ hits:hitList, i:0, t:0, gap:opts.gap||0.07, from:opts.from?{x:opts.from.x,y:opts.from.y}:handPos(), width:width||3, tier, phase, fwd,
    hit:(e,i)=>{ sound.play('zap');
      const k=i===0?1:i<fwd?0.6:Math.pow(opts.reboundMul||.7,Math.ceil((i-fwd+1)/Math.max(1,fwd-1)))*.6;
      const crit=hurtEnemy(e, dmg*k, true);
      explosion(e.x,e.y, crit?'#ffd54f':swatterColor(tier,i,phase), (crit?1.3:.5)+(width||3)*.05); sprayBlood(e); } });
}
function swatterStormSpec(s){
  return { dmg:s.dmg*.42, pulse:.24, strikes:Math.max(4,Math.round(s.chain*.2)), jump:s.jump, chain:s.chain, width:Math.max(3,s.width*.55),
    gap:Math.max(.024,s.gap*.9), tier:s.tier, storm:true, pillar:true, link:true };
}
function spawnSwatterOrb(s,index,storm=false){
  const follow=storm&&index===0, orbitR=follow?0:(s.orbitR||92)+(index%2?14:-6);
  const life=follow?4.6:s.orbLife;
  const spec=storm&&follow?swatterStormSpec(s):{ dmg:s.dmg*.38, pulse:.34, strikes:Math.max(2,Math.round(s.chain*.14)), jump:s.jump, chain:s.chain,
    width:Math.max(3,s.width*.5), gap:s.gap, tier:s.tier, orb:true, orbitR, orbitSpeed:(index%2?-1:1)*(s.orbitSpeed||1.8), rebounds:s.rebounds||0 };
  arrays.push(makeArray(player.x,player.y,follow?(s.stormR||s.gridR):s.orbR,life,spec,follow));
}
function queueSwatterStrike(s,x,y,delay=0,extra={}){
  strikeQueue.push({ t:delay, x, y, dmg:s.dmg, size:Math.max(.9,s.width*.12), R:extra.R||s.strikeR||s.gridR, tier:s.tier, ...extra });
}
function updateChains(dt){
  for(let k=chains.length-1;k>=0;k--){ const c=chains[k]; c.t-=dt;
    while(c.t<=0 && c.i<c.hits.length){ const lead=!c.leadDone, i=c.i++, e=c.hits[i];
      if(!enemies.includes(e)) continue;
      /* 首段（起点→首个实际命中的目标）永远显示：攻速高时闪电池被上一跳还没消失的线段占满，
         若首段也按同一上限卡，就会出现「主角挥拍却看不到闪电放出」；链接段仍共享同屏上限，超出后只保留伤害 */
      const boltCap=clamp(Math.floor(14*FX.q)+(c.tier>=5?8:0),12,26);
      if(lead||bolts.length<boltCap){
        const life=lead?.24:(c.tier>=4?.15:.22);
        bolts.push({pts:[c.from,{x:e.x,y:e.y}],life,max:life,width:c.width,color:swatterColor(c.tier,i,c.phase),lead});
      }
      c.leadDone=true; c.from={x:e.x,y:e.y}; c.t=c.gap; c.hit(e,i); }
    if(c.i>=c.hits.length) chains.splice(k,1); }
}
function aiSwatter(w,dt,atk){
  if(!ready('swatter',dt)) return false;
  const s=wStats('swatter',w.lv), list=nearestList(s.range);
  if(!list.length){ wcd.swatter=.08; return false; }
  if((s.form||1)<=5){
    /* 条数多于目标数时，多出的闪电轮流补给已有目标，保证单个大目标（蚊王）也能吃满全部条数 */
    for(let k=0;k<s.bolts;k++) fireChain(list[k%list.length],s.dmg,s.chain,s.width,{jump:s.jump,gap:s.gap,tier:s.tier,rebounds:s.rebounds});
    wcd.swatter=s.cd/atk; return true;
  }
  if(s.form===6){
    const spots=crowdTargets(s.range*1.1,Math.max(70,s.strikeR*.7),s.strikes,Math.max(64,s.strikeR*.85));
    if(!spots.length){ wcd.swatter=.1; return false; }
    for(let i=0;i<spots.length;i++){
      const t=spots[i];
      queueSwatterStrike(s,t.x+rnd(-20,20),t.y+rnd(-20,20),i*.06,{ grid:true, gridR:s.gridR, gridLife:s.gridLife, jump:s.jump, chain:s.chain, width:s.width*.62, rebounds:1 });
    }
    wcd.swatter=s.cd/atk; return true;
  }
  if(s.form===7){
    const active=arrays.filter(a=>a.s&&a.s.orb).length;
    for(let i=active;i<s.orbs;i++) spawnSwatterOrb(s,i,false);
    fireChain(list[0],s.dmg*.6,s.chain,s.width*.76,{ jump:s.jump, gap:s.gap, tier:s.tier, rebounds:s.rebounds });
    wcd.swatter=s.cd/atk; return true;
  }
  if(s.form===8){
    const spots=crowdTargets(s.range*1.15,Math.max(90,s.smashR*.72),s.smashes,Math.max(80,s.smashR*.9));
    if(!spots.length){ wcd.swatter=.1; return false; }
    for(let i=0;i<spots.length;i++){
      const t=spots[i];
      queueSwatterStrike(s,t.x,t.y,i*.1,{ hammer:true, R:s.smashR, grid:true, gridR:s.gridR, gridLife:s.gridLife, jump:s.jump, chain:s.chain, width:s.width*.72, burstChains:4, rebounds:2 });
    }
    wcd.swatter=s.cd/atk; return true;
  }
  const storm=arrays.some(a=>a.s&&a.s.storm);
  if(!storm) spawnSwatterOrb(s,0,true);
  const orbCount=arrays.filter(a=>a.s&&a.s.orb).length;
  for(let i=orbCount;i<s.orbs;i++) spawnSwatterOrb(s,i,false);
  const spots=crowdTargets(s.range*1.35,Math.max(96,s.strikeR*.68),s.strikes,Math.max(72,s.strikeR*.42));
  for(let i=0;i<spots.length;i++){
    const t=spots[i];
    queueSwatterStrike(s,t.x+rnd(-44,44),t.y+rnd(-44,44),rnd(0,.26)+i*.02,{ storm:true, grid:true, gridR:s.gridR, gridLife:s.gridLife, jump:s.jump, chain:s.chain, width:s.width*.6, burstChains:3, rebounds:2 });
  }
  wcd.swatter=s.cd/atk; return true;
}
/* ---------- 蚊香：前五段绕身灼烧，后四段扩成焚香阵、火凤凰、熔岩领域与太阳耀斑 ---------- */
function aiCoil(w,dt,atk){
  const s=wStats('coil',w.lv); let engaged=false;
  wcd.coilT=(wcd.coilT||0)-dt;
  if(wcd.coilT<=0){ wcd.coilT=.16;
    for(const e of enemies){ if(dist(player,e)<=s.radius+e.r){ engaged=true; hurtEnemy(e,s.dps*.16,false,false);
      if(s.burn)igniteEnemy(e,s.burnDur,s.burnDps);
      if(Math.random()<.4) spawnParticle(e.x+rnd(-e.r,e.r),e.y+rnd(-e.r,e.r),'#ff7043',1,60); } } }
  else engaged=enemies.some(e=>dist(player,e)<=s.radius+e.r);
  if(s.vortex){ const R=s.radius*1.6;
    for(const e of enemies){ const d=dist(player,e); if(d>R||d<player.r+e.r)continue;
      const a=angOf(e,player), m=Math.min(d,s.vortex*dt*kb(e)); e.x+=Math.cos(a)*m; e.y+=Math.sin(a)*m; } }
  if(s.trail&&player.moving){
    wcd.coilTr=(wcd.coilTr||0)-dt;
    if(wcd.coilTr<=0){ wcd.coilTr=.14; fireFields.push({x:player.x,y:player.y+player.r*.6,r:s.trailR,life:s.trailLife,max:s.trailLife,dps:s.trailDps,tick:0,kind:'fire',burnDps:s.burnDps,burnDur:s.burnDur}); }
  }
  if(s.pulse){
    wcd.coilP=(wcd.coilP===undefined?s.pulseCd:wcd.coilP)-dt;
    const R=s.radius*s.pulseMul, burst=()=>{
      for(const e of [...enemies]) if(dist(player,e)<=R+e.r){ hurtEnemy(e,s.pulseDmg,true); igniteEnemy(e,s.burnDur,s.burnDps); }
      sound.play('boom'); fxCoilPulse(player.x,player.y,R); };
    if(wcd.coilP<=0&&enemies.some(e=>dist(player,e)<=R+e.r)){ wcd.coilP=s.pulseCd/atk; burst(); engaged=true; if(s.pulses>1) wcd.coilP2=.35; }
    if(wcd.coilP2>0){ wcd.coilP2-=dt; if(wcd.coilP2<=0) burst(); }
  }
  if(s.sigils){
    wcd.coilSig=(wcd.coilSig||0)-dt;
    if(wcd.coilSig<=0){
      const spots=crowdTargets(s.radius*2,Math.max(54,s.sigilR*.75),s.sigils,Math.max(54,s.sigilR*.8));
      if(spots.length){
        wcd.coilSig=s.sigilCd/atk;
        for(const t of spots) fireFields.push({x:t.x,y:t.y,r:s.sigilR,life:s.sigilLife,max:s.sigilLife,dps:s.trailDps,tick:0,kind:'sigil',burnDps:s.burnDps,burnDur:s.burnDur,seed:rnd(0,TAU)});
        engaged=true;
      }
    }
  }
  if(s.phoenix){
    wcd.coilPho=(wcd.coilPho||0)-dt;
    if(wcd.coilPho<=0){
      const spots=crowdTargets(Math.max(720,s.radius*3.2),Math.max(44,s.phoenixR*1.2),s.phoenix,Math.max(50,s.phoenixR*1.3));
      if(spots.length){
        wcd.coilPho=s.phoenixCd/atk;
        let i=0;
        for(const t of spots){
          fireFields.push({x:player.x,y:player.y,r:s.phoenixR,life:s.phoenixLife,max:s.phoenixLife,dps:s.pulseDmg*.24,tick:0,kind:'phoenix',burnDps:s.burnDps,burnDur:s.burnDur,
            seed:rnd(0,TAU),target:t,speed:s.phoenixSpeed,orbitT:.24+i*.08,orbitR:s.orbitR+(i%2?14:-10),ang:rnd(0,TAU),trail:[]});
          i++;
        }
        engaged=true;
      }
    }
  }
  if(s.lava){
    wcd.coilLv=(wcd.coilLv||0)-dt;
    if(wcd.coilLv<=0){
      const spots=crowdTargets(Math.max(680,s.radius*2.1),Math.max(70,s.lavaR*.72),s.lava,Math.max(68,s.lavaR*.78));
      if(spots.length){
        wcd.coilLv=s.lavaCd/atk;
        for(const t of spots) fireFields.push({x:t.x,y:t.y,r:s.lavaR,life:s.lavaLife,max:s.lavaLife,dps:s.trailDps*1.12,tick:0,kind:'lava',burnDps:s.burnDps,burnDur:s.burnDur,
          seed:rnd(0,TAU),pulseDmg:s.pulseDmg*.32,pulseT:.4});
        engaged=true;
      }
    }
  }
  if(s.sun&&!fireFields.some(f=>f.kind==='sun')){
    fireFields.push({x:player.x,y:player.y,r:s.sunR,life:6,max:6,dps:s.dps*1.22,tick:0,kind:'sun',burnDps:s.burnDps,burnDur:s.burnDur,
      seed:rnd(0,TAU),flareR:s.flareR,flareDmg:s.flareDmg,flareCd:s.flareCd,flareT:.42,follow:true});
  }
  return engaged;
}

/* ---------- 寒冰新星：冰晶生长与碎裂连锁 ---------- */
function aiFrost(w,dt,atk){
  if(!ready('frost',dt))return false;
  const s=wStats('frost',w.lv);
  if(!enemies.some(e=>dist(e,player)<s.radius*1.25+e.r)){ wcd.frost=.2; return false; }
  wcd.frost=s.cd/atk; sound.play('ice');
  const seed=rnd(0,TAU), shape=s.shape;
  for(let i=0;i<s.rings;i++) novas.push({
    x:player.x,y:player.y,r:0,R:s.radius*(1+i*.07),delay:i*s.ringGap,hit:new Set(),s,idx:i,shape,seed:seed+i*.37,
    arms:s.arms,twist:s.twist,petals:s.petals,petalArc:s.petalArc
  });
  if(s.field){
    const mode=s.shape;
    const follow=mode==='blizzard'||mode==='dragon'||mode==='night';
    const existing=(follow||mode==='age')?frostFields.find(f=>f.mode===mode&&!!f.follow===follow):null;
    if(existing){
      existing.x=player.x; existing.y=player.y; existing.r=s.fieldR; existing.life=s.fieldLife; existing.max=s.fieldLife; existing.dps=s.fieldDps;
      existing.slow=s.slow; existing.seed=seed; existing.s=s; existing.dropT=Math.min(existing.dropT||.18,.18); existing.bergT=Math.min(existing.bergT||.4,.32);
    }else frostFields.push({
      x:player.x,y:player.y,r:s.fieldR,life:s.fieldLife,max:s.fieldLife,dps:s.fieldDps,slow:s.slow,tick:0,age:0,follow,mode,seed,s,
      dropT:.18,pulseT:.34,arcT:.28,bergT:.4,rot:seed*.7,strikes:[]
    });
  }
  return true;
}
let shattering=false;
function frostBurstAt(x,y,R,dmg,freezeChance=.35,freezeDur=.8,playSound=true){
  for(const en of [...enemies]) if(Math.hypot(en.x-x,en.y-y)<R+en.r){
    hurtEnemy(en,dmg,false,false,{x,y,kind:'frostShatter',frost:true});
    if(!en.king&&Math.random()<freezeChance) en.frozen=Math.max(en.frozen,freezeDur);
    else if(en.king) en.frostHit=.35;
  }
  if(playSound){ fxShatter(x,y,R); sound.play('ice'); }
  else{
    rings.push({x,y,r:6,vr:R/.32,color:'#b3e5fc',life:.22,max:.22,width:4,decel:2});
    fxVoxelBurstRing(x,y,6,R*.72,.18,['#b3e5fc','#e1f5fe'],5,'glass');
  }
}
function shatterBurst(e){
  const fw=getWeapon('frost'); if(!fw||shattering)return;
  const s=wStats('frost',fw.lv); if(!s.shatter)return;
  shattering=true;
  frostBurstAt(e.x,e.y,70+fw.lv*2,s.shatterDmg,s.chain||.35,.8);
  shattering=false;
}

/* ---------- 灭蚊毒雾：喷射 → 毒雾罐 → 瘟疫云 → 瘟疫领域 ---------- */
function aiSpray(w,dt,atk){
  if(!ready('spray',dt))return false;
  const s=wStats('spray',w.lv);
  if((s.form||1)<=5&&s.jet){
    const t=nearestEnemy(s.reach*1.5);
    if(!t){ wcd.spray=.12; return false; }
    sound.play('spray'); wcd.spray=s.cd/atk+s.dur;
    gasJets.push({ang:angOf(player,t),t:0,dur:s.dur,emit:0,s});
    return true;
  }
  const canCount=Math.max(0,Math.round(s.cans||0)), spots=s.can?crowdTargets(560,s.cloudR*.7,canCount,s.cloudR*.8):[];
  const needDomain=s.domain&&!gasClouds.some(c=>c.follow&&c.kind==='lord');
  if(s.wyrm){
    const tars=nearestList(s.reach*1.5).slice(0,Math.max(1,s.wyrms));
    if(!tars.length&&!needDomain){ wcd.spray=.15; return false; }
    sound.play('spray');
    const h=handPos();
    for(let i=0;i<tars.length;i++){
      const t=tars[i], a=angOf(player,t)+rnd(-.18,.18), sp=s.wyrmSpeed;
      spawnGasCloud(h.x,h.y,s.cloudR,s.cloudLife,s,{kind:'wyrm',vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,drag:.55,target:t,tr:[],rot:rnd(0,TAU)});
    }
    if(needDomain) spawnGasCloud(player.x,player.y,s.domainR,6,s,{follow:true,kind:'lord'});
    wcd.spray=s.cd/atk; return true;
  }
  if(!spots.length&&!needDomain){ wcd.spray=.15; return false; }
  sound.play('spray'); sound.play('bombCast');
  const h=handPos();
  for(const t of spots) projectiles.push({type:'canister',x:h.x,y:h.y,sx:h.x,sy:h.y,tx:t.x,ty:t.y,t:0,dur:clamp(dist(h,t)/520,.25,.8),s,size:8,rot:0});
  if(needDomain) spawnGasCloud(player.x,player.y,s.domainR,6,s,{follow:true,kind:'lord'});
  wcd.spray=s.cd/atk; return true;
}
function spawnGasCloud(x,y,R,life,s,extra={}){
  const kind=extra.kind|| (s&&s.wyrm?'wyrm':s&&s.plague?'plague':s&&s.spore?'spore':s&&s.swamp?'swamp':'cloud');
  gasClouds.push({x,y,r:6,R,life,max:life,age:0,tick:0,s,seed:rnd(0,TAU),kind,tr:extra.tr||[],...extra});
}

/* ---------- 方块弹：默认武器。单体点射的纯方块，追击最近的蚊子；越升级数量越多、越快、越大、冲击范围越广 ----------
   Lv5 碎块迸射（命中炸成追击碎块）→ Lv9 重型方块（巨块 + 冲击波 + 击退）→ Lv13 裂变连碎 → Lv17 方块风暴（环身齐射 + 穿透）。
   与强风炮的区别：强风炮是宽大的气团、贯穿并持续推开；方块弹是一枚枚实心方块，命中即碎、逐个点杀。 */
function blockProj(s,k,delay,extra={}){
  const h=handPos();
  const color=extra.color||blockColorForForm(s,k);
  return Object.assign({type:'block',x:h.x,y:h.y,vx:0,vy:0,k,delay,speed:s.speed,turn:s.turn,size:s.size*(s.heavy?1.5:1),
    r:s.size*(s.heavy?1.5:1)*.7+3,dmg:s.dmg,splash:s.splash*(s.heavy?1.3:1),shatter:s.shatter,fragDmg:s.fragDmg,heavy:s.heavy,split:s.split,
    pierce:s.pierce,hitSet:s.pierce?new Set():null,life:2.4,color,canCrit:true,gen:0,tr:[],tier:s.tier,form:s.form,storm:s.storm,genesis:s.genesis,
    ring:s.storm,ra:k*2.399963,rot:rnd(0,TAU)},extra);
}
function blockColorForForm(s,index=0){
  const form=s.form||1;
  if(s.genesis) return ['#ffd54f','#7ec8ff','#ff8a65','#c3ff6b'][index%4];
  if(form===8) return index%2?'#9fd8ff':'#dff7ff';
  if(form===7) return index%2?'#ffcf6e':'#ff9b52';
  if(form===6) return '#ff8a3a';
  return '#ffcf6e';
}
function blockMeteorShot(s,k,target,delay=0,extra={}){
  const tx=target.x+rnd(-s.splash*.18,s.splash*.18), ty=target.y+rnd(-s.splash*.18,s.splash*.18);
  return blockProj(s,k,delay,{x:tx+rnd(-80,80),y:ty-(260+s.size*6)-rnd(0,120),tx,ty,launched:true,fall:true,delay,vy:s.speed*.72,gravity:820,color:blockColorForForm(s,k),...extra});
}
function blockWallShot(s,ang,k,count){
  const h=handPos(), off=(k-(count-1)/2)*s.wallGap;
  return blockProj(s,k,0,{x:h.x-Math.sin(ang)*off,y:h.y+Math.cos(ang)*off,launched:true,wall:true,vx:Math.cos(ang)*s.speed,vy:Math.sin(ang)*s.speed,
    life:1.55,turn:0,color:blockColorForForm(s,k),wallPhase:k*.55,wallAmp:s.wallAmp});
}
function aiBlock(w,dt,atk){
  if(!ready('block',dt)) return false;
  const s=wStats('block',w.lv);
  if(!enemies.some(e=>dist(e,player)<900)){ wcd.block=.08; return false; }
  if((s.form||1)<=5){
    wcd.block=s.cd/atk; sound.play('impact');
    for(let k=0;k<s.shots;k++) projectiles.push(blockProj(s,k,k*s.gap/Math.sqrt(atk)));
    return true;
  }
  if(s.meteor&&!s.genesis){
    const spots=crowdTargets(820,Math.max(74,s.splash*.72),s.shots,Math.max(62,s.splash*.55));
    if(!spots.length){ wcd.block=.12; return false; }
    wcd.block=s.cd/atk; sound.play('impact');
    for(let k=0;k<spots.length;k++) projectiles.push(blockMeteorShot(s,k,spots[k],k*.06));
    return true;
  }
  if(s.sentry){
    wcd.block=s.cd/atk; sound.play('impact');
    for(let k=0;k<s.shots;k++) projectiles.push(blockProj(s,k,.08+k*s.gap/Math.sqrt(atk),{ring:true,ra:k*TAU/Math.max(1,s.shots),orbR:s.orbitR+(k%2?14:-8),color:blockColorForForm(s,k)}));
    return true;
  }
  if(s.wall){
    const t=nearestEnemy(760), ang=t?angOf(player,t):(player.face>0?0:Math.PI);
    wcd.block=s.cd/atk; sound.play('impact');
    for(let k=0;k<s.shots;k++) projectiles.push(blockWallShot(s,ang,k,s.shots));
    return true;
  }
  const spots=crowdTargets(960,Math.max(84,s.splash*.7),Math.max(4,Math.ceil(s.shots*.45)),Math.max(70,s.splash*.48));
  if(!spots.length){ wcd.block=.12; return false; }
  wcd.block=s.cd/atk; sound.play('impact');
  let idx=0;
  for(const t of spots){
    const waves=2+(idx%2);
    for(let j=0;j<waves;j++) projectiles.push(blockMeteorShot(s,idx+j,t,idx*.05+j*.08,{size:s.size*(j?1.05:.92),color:blockColorForForm(s,idx+j)}));
    idx+=2;
  }
  return true;
}
function blockTarget(p,list){
  let best=null,bd=1e9;
  for(const e of enemies){ if(e===p.skip||(p.hitSet&&p.hitSet.has(e)))continue; const d=Math.hypot(e.x-p.x,e.y-p.y); if(d<list&&d<bd){bd=d;best=e;} }
  return best;
}
function updateBlockShot(p,i,dt){
  /* 还没发射：延迟（含 0）期间跟着手 / 身边的环位置，延迟结束的那一帧锁定第 k 近的目标并朝它直射。
     之前 delay=0 的第一发会跳过这一步，没有初速度，先朝右飘再慢慢转向，看起来像没打最近的敌人 */
  if(!p.launched){
    p.delay-=dt; p.age=0;
    const or=p.orbR||54;
    const hx=p.ring?player.x+Math.cos(p.ra+game.time*2)*or:handPos().x, hy=p.ring?player.y-8+Math.sin(p.ra+game.time*2)*(or*.74):handPos().y;
    p.x=hx; p.y=hy;
    if(p.delay>0) return;
    const list=nearestList(900), t=list.length?list[p.k%list.length]:null; p.target=t;
    const a=t?angOf(p,t):(player.face>0?0:Math.PI); p.vx=Math.cos(a)*p.speed; p.vy=Math.sin(a)*p.speed; p.launched=true;
  }
  if(p.fall){
    if(p.delay>0){ p.delay-=dt; p.rot+=dt*5; return; }
    p.life-=dt; p.age=(p.age||0)+dt; p.rot+=dt*11;
    p.vy=(p.vy||0)+(p.gravity||820)*dt;
    p.x+=(p.tx-p.x)*Math.min(1,dt*3.8);
    p.y+=p.vy*dt;
    p.tr.push(p.x,p.y); if(p.tr.length>18) p.tr.splice(0,2);
    for(const e of enemies){
      if(e===p.skip||(p.hitSet&&p.hitSet.has(e))) continue;
      if(dist(p,e)<p.r+e.r){ blockImpact(p,e); projectiles.splice(i,1); return; }
    }
    if(p.y>=p.ty){ p.x=p.tx; p.y=p.ty; blockImpact(p,null); projectiles.splice(i,1); return; }
    if(p.life<=0||outsideWorld(p,120)) projectiles.splice(i,1);
    return;
  }
  if(p.wall){
    p.life-=dt; p.age=(p.age||0)+dt; p.rot+=dt*8;
    p.x+=p.vx*dt; p.y+=p.vy*dt;
    if(p.wallAmp){ const a=Math.atan2(p.vy,p.vx)+Math.PI/2, drift=Math.sin(p.age*5.8+(p.wallPhase||0))*p.wallAmp*dt; p.x+=Math.cos(a)*drift; p.y+=Math.sin(a)*drift; }
    p.tr.push(p.x,p.y); if(p.tr.length>18) p.tr.splice(0,2);
    for(const e of enemies){
      if(e===p.skip||(p.hitSet&&p.hitSet.has(e))) continue;
      if(dist(p,e)<p.r+e.r){ blockImpact(p,e);
        if(p.pierce>0&&p.hitSet){ p.pierce--; p.hitSet.add(e); continue; }
        projectiles.splice(i,1); return; }
    }
    if(p.life<=0||outsideWorld(p,140)) projectiles.splice(i,1);
    return;
  }
  p.life-=dt; p.age=(p.age||0)+dt; p.rot+=dt*(p.type==='block'?9:15);
  if(!p.target||!enemies.includes(p.target)||(p.hitSet&&p.hitSet.has(p.target))) p.target=blockTarget(p,p.type==='blockfrag'?460:900);
  if(p.target){ const ang=Math.atan2(p.target.y-p.y,p.target.x-p.x), cur=Math.atan2(p.vy,p.vx);
    const nc=cur+clamp(angDiff(cur,ang),-p.turn*dt,p.turn*dt), sp=p.speed*Math.min(1.25,1+p.age*.6); p.vx=Math.cos(nc)*sp; p.vy=Math.sin(nc)*sp; }
  p.x+=p.vx*dt; p.y+=p.vy*dt;
  p.tr.push(p.x,p.y); if(p.tr.length>14) p.tr.splice(0,2);
  for(const e of enemies){
    if(e===p.skip||(p.hitSet&&p.hitSet.has(e))) continue;
    if(dist(p,e)<p.r+e.r){ blockImpact(p,e);
      if(p.pierce>0&&p.hitSet){ p.pierce--; p.hitSet.add(e); continue; }
      projectiles.splice(i,1); return; }
  }
  if(p.life<=0||outsideWorld(p,40)) projectiles.splice(i,1);
}
function blockImpact(p,e){
  const frag=p.type==='blockfrag', primary=(e&&enemies.includes(e))?e:nearestTo(p.x,p.y,Math.max(18,p.splash*.45)), live=primary&&enemies.includes(primary)?primary:null;
  const crit=live?hurtEnemy(live,p.dmg,true):false;
  sound.play(p.heavy?'miniBoom':'impact');
  if(typeof fxBlockHit==='function') fxBlockHit(p,live||{x:p.x,y:p.y,r:Math.max(8,p.size*.4)},crit); else explosion(p.x,p.y,crit?'#ffd54f':'#ffcf6e',(crit?1.3:.7)+p.size*.04);
  if(live) sprayBlood(live);
  if(p.splash>0) for(const n of [...enemies]) if(n!==live&&Math.hypot(n.x-p.x,n.y-p.y)<p.splash+n.r) hurtEnemy(n,p.dmg*(frag?.35:(p.fall?.68:.5)),false,false);
  if(p.heavy&&!frag&&live){
    const a=Math.atan2(live.y-p.y,live.x-p.x); live.x+=Math.cos(a)*36*kb(live); live.y+=Math.sin(a)*36*kb(live); live.slowT=Math.max(live.slowT,.7); live.slow=Math.max(live.slow,.7);
    rings.push({x:p.x,y:p.y,r:8,vr:520,color:'#ffcf6e',life:.28,max:.28,width:5,decel:3}); }
  if(p.shatter>0&&projectiles.length<420){
    for(let j=0;j<p.shatter;j++){ const a=j*TAU/p.shatter+rnd(0,1), sp=p.speed*.8;
      projectiles.push({type:'blockfrag',x:p.x,y:p.y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,speed:sp,turn:10,size:Math.max(4,p.size*.5),r:Math.max(4,p.size*.5)*.7+2,
        dmg:p.dmg*p.fragDmg,splash:p.splash*.45,life:1.1,color:p.genesis?blockColorForForm({form:9,genesis:true},j+p.k):p.color,canCrit:true,gen:p.gen+1,skip:live,tr:[],tier:p.tier,form:p.form,rot:rnd(0,TAU),
        shatter:(p.split&&p.gen<1)?2:0,fragDmg:p.fragDmg,split:false,heavy:false,pierce:0,hitSet:null,delay:0,launched:true}); } }
}

/* ---------- 蜻蜓：唯一的追踪弹幕；Lv17 先盘旋成环再成批俯冲 ---------- */
function aimedShots(count){
  const list=nearestList(99999), out=[];
  for(let i=0;i<count;i++){ const t=list.length?list[i%list.length]:null;
    out.push({t, a:t?Math.atan2(t.y-player.y,t.x-player.x)+rnd(-.2,.2):rnd(0,TAU)}); }
  return out;
}
function spawnDragonflyShot(s,target,ang,extra={}){
  const src=extra.src||handPos(), speed=extra.speed||s.speed, size=extra.size||s.size, pierce=extra.pierce===undefined?s.pierce:extra.pierce;
  const p={x:src.x,y:src.y,vx:Math.cos(ang)*(extra.launchSpeed||Math.min(260,speed*.55)),vy:Math.sin(ang)*(extra.launchSpeed||Math.min(260,speed*.55)),
    dmg:s.dmg,r:extra.r||size,size,color:extra.color||'#4fc3f7',life:extra.life||2.6,canCrit:true,homing:true,turn:extra.turn||s.turn,speed,target,
    boom:extra.boom||'#4fc3f7',hitSound:extra.hitSound||'enemyHit',pierce,explode:extra.explode===undefined?s.boom:extra.explode,hitSet:pierce?new Set():null,
    dragonfly:true,wingTrail:extra.wingTrail===undefined?s.wingTrail:extra.wingTrail,trailCd:rnd(0,.04),trailHits:new Map()};
  return Object.assign(p,extra);
}
function aiDragon(w,dt,atk){
  if(!ready('dragon',dt))return false;
  if(!enemies.length){ wcd.dragon=.2; return false; }
  const st=wStats('dragon',w.lv), h=handPos(); wcd.dragon=st.cd/atk; sound.play('dragon');
  if(st.nest){
    const active=projectiles.filter(p=>p.type==='dragonNest').length;
    if(active>=st.nests){ wcd.dragon=Math.min(wcd.dragon,.3); return false; }
    const focus=nearestEnemy(st.ringR||st.speed)||nearestTo(player.x,player.y,99999)||{x:player.x+player.face*180,y:player.y-40};
    for(let n=active;n<st.nests;n++) projectiles.push({
      type:'dragonNest',x:h.x,y:h.y,vx:0,vy:0,life:st.nestLife,max:st.nestLife,size:st.size*1.55,age:0,orbitA:rnd(0,TAU)+n*TAU/Math.max(1,st.nests),
      orbitR:82+n*18,spawnT:.1+n*.06,pulseT:st.ringShock?.55:99,seed:rnd(0,TAU),s:st,target:focus,dragonfly:true,wingTrail:false
    });
    if(st.spiral){
      const shots=aimedShots(Math.min(14,st.count));
      for(let i=0;i<shots.length&&projectiles.length<420;i++){
        const q=shots[i], a=q.a+i*.12;
        const p=spawnDragonflyShot(st,q.t,a,{src:{x:player.x+Math.cos(a)*32,y:player.y+Math.sin(a)*26},size:st.size*.82,r:st.size*.78,life:2.8,wingTrail:true,pierce:Math.max(1,st.pierce-1)});
        p.orbitT=.24+i*.02; p.oang=a; p.orad=54+(i%4)*10; p.life+=p.orbitT; projectiles.push(p);
      }
    }
    return true;
  }
  const shots=aimedShots(st.count);
  if(st.leader){
    const q=shots[0]||{t:nearestEnemy(st.speed),a:player.face>0?0:Math.PI};
    const lead=spawnDragonflyShot(st,q.t,q.a,{src:h,size:st.size*1.9,r:st.size*1.35,speed:st.speed*1.08,life:3.2,pierce:st.pierce+1,explode:st.boom*1.08,leader:true,wingTrail:false});
    projectiles.push(lead);
    for(let i=1;i<st.count&&projectiles.length<420;i++){
      const side=i%2?-1:1, row=Math.floor((i-1)/2)+1;
      const p=spawnDragonflyShot(st,q.t,q.a+side*.02*row,{src:h,size:Math.max(5,st.size*(.86-.03*Math.min(4,row))),r:Math.max(5,st.size*.76),life:2.9,wingTrail:false});
      p.leaderRef=lead; p.formT=.24+row*.04; p.formSide=side; p.formRow=row; p.squadSpread=st.squadSpread; projectiles.push(p);
    }
    return true;
  }
  let i=0;
  for(const {t,a} of shots){
    const p=spawnDragonflyShot(st,t,a,{src:h});
    if(st.storm){ p.orbitT=.45+i*.035; p.oang=i*TAU/Math.max(8,st.count/2); p.orad=64+(i%3)*14; p.life+=p.orbitT; }
    projectiles.push(p); i++;
  }
  return true;
}

/* ---------- 雷电法阵：甩出雷符 → 落地展开法阵（雷柱 / 连锁 / 天罚阵 / 八卦 / 雷龙 / 雷劫） ---------- */
function aiThunder(w,dt,atk){
  if(!ready('thunder',dt))return false;
  const s=wStats('thunder',w.lv);
  const spots=crowdTargets(620,s.R*.8,s.arrays,s.R*1.1);
  const needDomain=s.domain&&!arrays.some(a=>a.follow);
  if(!spots.length&&!needDomain){ wcd.thunder=.15; return false; }
  const h=handPos(); sound.play('thunder');
  for(const t of spots) projectiles.push({type:'talisman',x:h.x,y:h.y,sx:h.x,sy:h.y,tx:t.x,ty:t.y,t:0,dur:clamp(dist(h,t)/560,.22,.7),s,size:9,rot:0});
  if(needDomain) arrays.push(makeArray(player.x,player.y,s.domainR,6,s,true));
  wcd.thunder=s.cd/atk; return true;
}
function makeArray(x,y,R,life,s,follow=false){
  return {x,y,R,life,max:life,age:0,tick:.15,rot:rnd(0,TAU),s,follow,seed:rnd(0,TAU)};
}
function thunderStrike(x,y,dmg,size,R=64,opts={}){
  for(const e of [...enemies]){ if(Math.hypot(e.x-x,e.y-y)<R+e.r){ const crit=hurtEnemy(e,dmg,true); explosion(e.x,e.y,crit?'#ffd54f':'#ffe066',0.8+size*0.3); } }
  if(opts.burstChains){
    const list=enemies.filter(e=>Math.hypot(e.x-x,e.y-y)<Math.max(R*1.5,opts.jump||R*2)).sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y));
    for(let i=0;i<Math.min(opts.burstChains,list.length);i++) fireChain(list[i],dmg*.38,Math.max(4,Math.round((opts.chain||5)*.72)),opts.width||Math.max(3,size*5),{
      from:{x,y},jump:opts.jump||R*2,gap:opts.gap||.04,tier:opts.tier||5,rebounds:opts.rebounds||0
    });
  }
  if(opts.grid&&arrays.length<30&&(!opts.storm||Math.random()<.55)){
    const strikes=Math.max(2,Math.round((opts.chain||5)*.18));
    arrays.push(makeArray(x,y,opts.gridR||R*1.06,opts.gridLife||2.4,{
      dmg:dmg*.32,pulse:opts.hammer?.22:.28,strikes,jump:opts.jump||R*2,chain:Math.max(4,Math.round((opts.chain||5)*.7)),width:opts.width||Math.max(3,size*5),
      gap:opts.gap||.04,tier:opts.tier||5,rebounds:opts.rebounds||0,pillar:!!opts.hammer,storm:!!opts.storm
    },false));
  }
  explosion(x,y,'#ffe066',1.2+size*0.4); fxThunder(x,y,R,size,opts);
}

/* ---------- 火焰喷射：扇形 → 龙息 → 火轮 → 漩涡 / 喷火龙 / 太阳风暴 ---------- */
function aiFlame(w,dt,atk){
  if(!ready('flame',dt))return false;
  const s=wStats('flame',w.lv), t=nearestEnemy(s.len*1.5);
  if(!t){ wcd.flame=.15; return false; }
  wcd.flame=s.cd/atk+s.dur; sound.play('flame');
  flameJets.push({ang:angOf(player,t),coreAng:angOf(player,t),t:0,dur:s.dur,tick:0,patchT:0,burstT:.18,s});
  return true;
}

/* ---------- 蝙蝠回旋：飞出再飞回；后期追加血月群 / 影分身 / 超声领域 / 蝠王 ---------- */
function aiBat(w,dt,atk){
  if(!ready('bat',dt))return false;
  const s=wStats('bat',w.lv), t=nearestEnemy(s.range*1.2);
  if(!t){ wcd.bat=.15; return false; }
  wcd.bat=s.cd/atk; sound.play('sonic');
  const base=angOf(player,t);
  if(s.king&&bats.length<48){
    bats.push({x:player.x,y:player.y,ang:base,curve:rnd(.55,.9),state:'orbit',trav:0,s,hitAt:new Map(),age:0,flap:rnd(0,TAU),orbitT:s.orbitTime+.28,oang:rnd(0,TAU),orad:96,sizeMul:2.25,king:true,auraT:.15,echoes:s.echoes+1});
  }
  for(let i=0;i<s.count&&bats.length<64;i++){
    const wide=s.stagger?1.25:.9, a=base+(i-(s.count-1)/2)*(wide/Math.max(1,s.count-1))+rnd(-.06,.06), curve=(i%2?1:-1)*rnd(1.3,2.1);
    const b={x:player.x,y:player.y,ang:a,curve,state:'out',trav:0,s,hitAt:new Map(),age:0,flap:rnd(0,TAU),sizeMul:1,echoes:s.echoes,echoT:0,echoX:0,echoY:0,auraT:rnd(.12,.28)};
    if(s.orbit){ b.state='orbit'; b.orbitT=s.orbitTime+i*(s.stagger?.06:.03); b.oang=i*TAU/Math.max(1,s.count); b.orad=(s.stagger?72:58)+(i%3)*14; }
    bats.push(b);
  }
  return true;
}

/* ---------- 蜘蛛网：抛网落地陷阱 ---------- */
function aiWeb(w,dt,atk){
  if(!ready('web',dt))return false;
  const s=wStats('web',w.lv); const ok=fireWeb(s); wcd.web=ok?s.cd/atk:0.15; return ok;
}
function fireWeb(s){
  const cand=enemies.filter(e=>dist(player,e)<(s.stormR||620)).sort((a,b)=>dist(player,a)-dist(player,b));
  if(!cand.length) return false;
  sound.play('web');
  const picks=crowdTargets(Math.max(620,s.stormR||0),Math.max(90,s.radius*.9),Math.max(1,s.count),Math.max(70,s.radius*.75));
  if(!picks.length) picks.push(cand[0]);
  const rest=cand.filter(e=>!picks.includes(e)).slice(0,9);
  while(picks.length<s.count && rest.length) picks.push(rest.splice(rndi(0,rest.length-1),1)[0]);
  const h=handPos();
  for(let i=0;i<s.count;i++){ const t=picks[i]||cand[0]; const extra=i<picks.length?0:70;
    const tx=t.x+rnd(-extra,extra), ty=t.y+rnd(-extra,extra), d=Math.hypot(tx-h.x,ty-h.y);
    projectiles.push({type:'webnet', x:h.x, y:h.y, sx:h.x, sy:h.y, tx, ty, t:0, dur:clamp(d/rnd(480,600),.22,.7),
      R:s.radius, dmg:s.dmg, slow:s.slow, hold:s.hold, net:s.netLife, tick:s.tick, pull:s.pull, rot:rnd(0,TAU), spin:rnd(7,11)*(Math.random()<.5?-1:1),
      size:s.giant?16:(s.form==='apocalypse'?14:6), form:s.form, brood:s.brood, lace:s.lace, stormR:s.stormR, slam:s.slam, giant:s.giant}); }
  return true;
}

/* ---------- 强风炮：贯穿气团 ---------- */
function aiGust(w,dt,atk){
  if(!ready('gust',dt))return false;
  const s=wStats('gust',w.lv); wcd.gust=s.cd/atk; sound.play('sonic');
  const t=nearestEnemy(600), base=t?angOf(player,t):(player.face>0?0:Math.PI), h=handPos();
  if(s.form==='eye'||s.form==='cataclysm'){
    projectiles.push({type:'gust', form:s.form, x:player.x,y:player.y, vx:0, vy:0, dmg:s.dmg, tick:s.tick, r:Math.max(20,s.coreR||18),
      maxR:s.radius, coreR:s.coreR, color:'#b3e5fc', life:s.life, canCrit:true, hitCd:0, hits:new Map(), push:s.push, suck:s.suck, expand:s.expand, rainT:.08});
    return true;
  }
  if(s.form==='tornado'){
    const spots=crowdTargets(760,s.radius*1.35,s.shots,Math.max(120,s.radius));
    const fallback=nearestList(760);
    for(let k=0;k<Math.max(1,s.shots);k++){
      const q=spots[k]||fallback[k]||t; if(!q) continue;
      const a=angOf(h,q);
      projectiles.push({type:'gust', form:'tornado', x:h.x,y:h.y, vx:Math.cos(a)*s.speed, vy:Math.sin(a)*s.speed, tx:q.x, ty:q.y,
        dmg:s.dmg, tick:s.tick, r:s.radius, color:'#b3e5fc', life:s.life, canCrit:true, hits:new Map(), push:s.push, suck:s.suck, spin:rnd(0,TAU), dir:k%2?1:-1});
    }
    return true;
  }
  for(let k=0;k<s.shots;k++){ const spread=s.form==='blade'?.18:.32, a=base+(k-(s.shots-1)/2)*spread;
    projectiles.push({type:'gust', form:s.form, x:h.x,y:h.y, vx:Math.cos(a)*s.speed, vy:Math.sin(a)*s.speed,
      dmg:s.dmg, tick:s.tick, r:s.radius, color:'#b3e5fc', life:s.life, canCrit:true, hitCd:0, hits:new Map(), push:s.push, suck:s.suck, spin:rnd(0,TAU)}); }
  return true;
}

/* ---------- 集束爆破：抛射母弹 ---------- */
function aiCluster(w,dt,atk){
  if(!ready('cluster',dt))return false;
  const s=wStats('cluster',w.lv), t=crowdTargets(800,Math.max(s.sub,s.spread||0),1)[0]||nearestEnemy(800);
  if(!t){ wcd.cluster=.15; return false; }
  wcd.cluster=s.cd/atk; sound.play('bombCast'); const h=handPos();
  projectiles.push({type:'cluster', form:s.form, x:h.x,y:h.y, tx:t.x, ty:t.y,
    dmg:s.dmg, r:s.size, size:s.size, color:'#ffa726', life:s.form==='bomber'?1.45:s.form==='nuke'?1.35:0.9, canCrit:true, count:s.count, sub:s.sub, knock:s.knock,
    spread:s.spread, chain:s.chain, linger:s.linger, drops:s.drops, dropT:.06, trail:[], arm:s.form==='nuke'?0:0});
  return true;
}

/* ---------- 鞭炮连爆：一脚踩地，直线从近到远连环爆破 ---------- */
function crackerAngles(lines,base){
  if(lines===1) return [base];
  if(lines===2) return [base,base+Math.PI];
  if(lines===3) return [-.45,0,.45].map(d=>base+d);
  if(lines===5) return [-.9,-.45,0,.45,.9].map(d=>base+d);
  return Array.from({length:lines},(_,i)=>base+i*TAU/lines);
}
function aiCracker(w,dt,atk){
  if(!ready('cracker',dt))return false;
  const s=wStats('cracker',w.lv), t=nearestEnemy(s.blasts*s.gap+120);
  if(!t&&!(s.form==='rain'||s.form==='festival')){ wcd.cracker=.15; return false; }
  wcd.cracker=s.cd/atk; sound.play('bombCast');
  fxStomp(player.x,player.y,s.r);
  if(s.form==='firework'||s.form==='festival'){
    const h=handPos(), spots=crowdTargets(720,Math.max(90,s.r*1.8),Math.max(1,s.rockets||1),80);
    while(spots.length<Math.max(1,s.rockets||1) && t) spots.push(t);
    for(let i=0;i<Math.max(1,s.rockets||1);i++){ const q=spots[i]||t; if(!q) continue;
      projectiles.push({type:'firework', x:h.x,y:h.y, sx:h.x, sy:h.y, tx:q.x+rnd(-20,20), ty:q.y+rnd(-20,20), life:clamp(dist(h,q)/520,.45,.9),
        dmg:s.dmg, r:s.r, burst:s.burst||6, canCrit:true, color:'#ff5252', style:s.form}); }
    if(s.form==='firework') return true;
  }
  if(s.form==='dragon'){
    const h=handPos();
    projectiles.push({type:'crackerdragon', x:h.x,y:h.y, ang:angOf(h,t), life:1.8, speed:260, dmg:s.dmg, r:s.r, blasts:s.blasts, canCrit:true, body:[], dropT:.02, head:'#ff5252'});
    return true;
  }
  if(s.form==='rain'||s.form==='festival'){
    const center=crowdTargets(780,Math.max(100,s.r*2.2),1)[0]||t||player;
    for(let i=0;i<s.rain;i++){
      const a=i*TAU/Math.max(1,s.rain)+rnd(-.18,.18), d=rnd(40,Math.max(70,s.r*2.8));
      blasts.push({x:center.x+Math.cos(a)*d,y:center.y+Math.sin(a)*d,t:.12+i*.035+rnd(0,.06),r:s.r*(i%5===0?1.2:1),dmg:s.dmg*(i%6===0?1.5:1),packet:true,fromSky:true,s,a});
    }
    if(s.form==='festival'){
      for(let i=0;i<6;i++){ const a=i*TAU/6;
        blasts.push({x:center.x+Math.cos(a)*(s.r*1.9),y:center.y+Math.sin(a)*(s.r*1.35),t:.4+i*.05,r:s.r*1.1,dmg:s.dmg*1.2,lantern:true,burst:4,s,a}); }
    }
    return true;
  }
  for(const a of crackerAngles(s.lines,angOf(player,t))){
    for(let i=0;i<s.blasts;i++){ const last=i===s.blasts-1, d=54+i*s.gap;
      blasts.push({x:player.x+Math.cos(a)*d,y:player.y+Math.sin(a)*d,t:.14+i*.05,r:s.r*(last&&s.big?1.8:1),dmg:s.dmg*(last&&s.big?2.2:1),big:last&&s.big,finale:last&&s.finale,s,a}); } }
  return true;
}

/* ---------- 旋光激光：常驻绕身，永不收起 ---------- */
function aiLaser(w,dt,atk){
  const cur=laserBeams.find(L=>L.persistent);
  if(!cur){ wcd.laser=.25;
    laserBeams.push({ang:rnd(0,TAU),t:0,tick:0,tipT:0,columnT:.1,rainT:.06,s:wStats('laser',w.lv),
      cols:[],rainDrops:[],seed:rnd(0,TAU),persistent:true,grow:0,fade:1,lv:w.lv});
    sound.play('zap');
    return true;   /* 只在装备出手时打一次挥棒动作与音效，之后常亮不再重复开火 */
  }
  return false;
}

/* ---------- 电网围栏：抛出电桩，落地拉起电网 ---------- */
function fenceSegments(cx,cy,dir,s){
  const L=s.len, px=-Math.sin(dir), py=Math.cos(dir), dx=Math.cos(dir), dy=Math.sin(dir);
  if(s.sides===1) return [[cx-px*L/2,cy-py*L/2,cx+px*L/2,cy+py*L/2]];
  if(s.sides===2) return [-1,1].map(k=>{ const ox=cx+dx*k*55,oy=cy+dy*k*55; return [ox-px*L/2,oy-py*L/2,ox+px*L/2,oy+py*L/2]; });
  const R=L*.62, pts=Array.from({length:s.sides},(_,i)=>({x:cx+Math.cos(dir+i*TAU/s.sides)*R,y:cy+Math.sin(dir+i*TAU/s.sides)*R}));
  return pts.map((p,i)=>{ const q=pts[(i+1)%pts.length]; return [p.x,p.y,q.x,q.y]; });
}
function aiFence(w,dt,atk){
  if(!ready('fence',dt))return false;
  const s=wStats('fence',w.lv), spots=s.form==='coil'?[player]:crowdTargets(520,s.len*.6,Math.max(1,s.cages),s.len*.8);
  if(!spots.length){ wcd.fence=.2; return false; }
  wcd.fence=s.cd/atk; sound.play('zap'); const h=handPos();
  for(const t of spots){ const dir=angOf(player,t);
    const d=s.form==='coil'?0:Math.min(dist(player,t),420), cx=player.x+Math.cos(dir)*d, cy=player.y+Math.sin(dir)*d;
    const flight=s.form==='coil'?.16:clamp(d/700,.2,.6), segs=fenceSegments(cx,cy,dir,s);
    const f={segs,cx,cy,life:s.life+flight,max:s.life+flight,age:0,tick:0,s,flight,from:{x:h.x,y:h.y},dir,form:s.form};
    if(s.form==='cube') f.top=segs.map(g=>[g[0],g[1]-s.height*.45,g[2],g[3]-s.height*.45]);
    if(s.form==='tower') f.posts=Array.from({length:s.posts},(_,i)=>({x:cx+Math.cos(dir+i*TAU/s.posts)*s.len*.42,y:cy+Math.sin(dir+i*TAU/s.posts)*s.len*.32}));
    if(s.form==='coil') f.follow=true;
    if(s.form==='prison'){
      const scales=[.52,.78,1.05]; f.rings=scales.map(k=>fenceSegments(cx,cy,dir,{len:s.len*k,sides:s.sides}));
      f.segs=f.rings.flat();
    }
    fences.push(f); }
  return true;
}

/* ---------- 调度：只有在手的武器开火 ---------- */
const WEAPON_AI = { swatter:aiSwatter, coil:aiCoil, frost:aiFrost, spray:aiSpray, block:aiBlock, dragon:aiDragon, thunder:aiThunder, flame:aiFlame,
  bat:aiBat, web:aiWeb, gust:aiGust, cluster:aiCluster, cracker:aiCracker, laser:aiLaser, fence:aiFence };

function updateWeapons(dt){
  const heat=perkHasSafe('aspd',10)?Math.min(.22,(game.fireHeat||0)*.06):0;
  const atk=(player.debuffT>0?S.attackSpeed*0.8:S.attackSpeed)*(1+heat)*(game.overclockT>0?1.25:1)*(game.buffs&&game.buffs.rage>0?1.2:1);
  const cur=equippedWeapon();
  player.atkT+=dt;
  game.fireHeat=Math.max(0,(game.fireHeat||0)-dt*(cur?1.2:1.8));
  for(const w of ownedWeapons){
    if(w.hot>0) w.hot-=dt;
    if(w.bcd>0) w.bcd-=dt;
    if(w!==cur||game.equipT>0) continue;
    const fired=WEAPON_AI[w.id](w,dt,atk);
    if(fired){ w.hot=.7;
      const tg=nearestEnemy(700); player.atkT=0; player.atkId=w.id; player.atkAng=tg?angOf(player,tg):(player.face>0?0:Math.PI);
      game.fireHeat=Math.min(6,(game.fireHeat||0)+.55);
      game.shotTally=(game.shotTally||0)+1;
      if(perkHasSafe('aspd',6)&&Math.random()<(.14+perkOverSafe('aspd')*.015)) wcd[w.id]=Math.min(wcd[w.id]||0,.12);
      if(perkHasSafe('aspd',20)&&game.shotTally%8===0){
        wcd[w.id]=Math.min(wcd[w.id]||0,.06);
        fxVoxelBurstRing(player.x,player.y,10,72,.2,['#9fd8ff','#ffffff'],6,'spark');
      }
      if(perkHasSafe('aspd',25)&&game.shotTally%24===0){
        game.overclockT=Math.max(game.overclockT||0,2.4+perkOverSafe('aspd')*.25);
        addDmgText(player.x,player.y-56,'超频！','#9fd8ff',1.3);
      }
    }
  }
}

/* ---------- 换装：只携带一把武器；宝箱里的新武器立即替换当前武器（无论旧武器几级），并触发一次换装爆发 ---------- */
function replaceWeapon(id,lv){
  const prev=equippedWeapon(), next=newWeapon(id,lv);
  ownedWeapons=[next]; game.equip=0; game.equipT=PLAYER.equipDelay; game.drawT=S.drawDur; game.swapCd=0;
  wcd={}; wcd[id]=.1;
  swapBurst(next,prev); fxEquip(next);
  if(perkHasSafe('aspd',15)) fxLater(.22,()=>{ if(game.state==='playing') swapBurst(next,prev,.45); });
}

/* ---------- 换装爆发：新武器接手时触发一次的出鞘技（与上一把同元素时威力 ×1.6、范围 ×1.5） ---------- */
function swapBurst(w,prev,scale=1){
  const spec=SWAP_BURST[w.id], combo=!!prev&&prev.id!==w.id&&WEAPONS[prev.id].el===WEAPONS[w.id].el;
  const k=(combo?1.6:1)*S.burstMul*S.burstBonus*scale, R=spec.r*(combo?1.5:1)*S.aoe, tier=skillTier(w.lv);
  const dmg=(22+7*w.lv)*(1+.28*(tier-1))*dmgMul()*spec.mul*k;
  fxSwapBurst(w,spec,R,combo);
  const around=enemies.filter(e=>dist(e,player)<R+e.r);
  const push=(e,amt)=>{ const a=angOf(player,e); e.x+=Math.cos(a)*amt*kb(e); e.y+=Math.sin(a)*amt*kb(e); };
  switch(spec.kind){
    case 'shock': for(const e of around.sort((a,b)=>dist(a,player)-dist(b,player)).slice(0,8+(combo?4:0))){
      bolts.push({pts:[handPos(),{x:e.x,y:e.y}],life:.28,max:.28,width:3.2,color:'#9fd8ff'}); hurtEnemy(e,dmg,true); explosion(e.x,e.y,'#7ec8ff',.8); } break;
    case 'blocks': { const st=wStats('block',w.lv), n=8+(combo?4:0);
      for(let i=0;i<n;i++) projectiles.push(blockProj(st,i,i*.035,{dmg:dmg*.55,ring:true,ra:i*TAU/n,color:'#ffcf6e',storm:true})); break; }
    case 'swarm': { const st=wStats('dragon',w.lv), n=8+(combo?6:0), h=handPos();
      for(let i=0;i<n;i++){ const t=nearestTo(player.x,player.y,99999), a=i*TAU/n;
        projectiles.push({x:h.x,y:h.y,vx:Math.cos(a)*220,vy:Math.sin(a)*220,dmg:dmg*.45,r:st.size,size:st.size,color:'#4fc3f7',life:2.2,canCrit:true,homing:true,turn:9,speed:420,target:t,boom:'#4fc3f7',hitSound:'enemyHit',dragonfly:true}); } break; }
    case 'strikes': { const n=5+(combo?3:0);
      for(let i=0;i<n;i++){ const a=i*TAU/n+rnd(-.2,.2), d=R*.8;
        fxLater(i*.08,()=>thunderStrike(player.x+Math.cos(a)*d,player.y+Math.sin(a)*d,dmg*.7,.9,70)); } break; }
    case 'bombs': { const n=3+(combo?2:0);
      for(let i=0;i<n;i++){ const a=i*TAU/n+rnd(0,1), d=rnd(60,110), x=player.x+Math.cos(a)*d, y=player.y+Math.sin(a)*d;
        fxLater(.35+i*.12,()=>{ for(const e of [...enemies]) if(Math.hypot(e.x-x,e.y-y)<95+e.r) hurtEnemy(e,dmg*.8,true); explosion(x,y,'#ffa726',1.6); sound.play('boom'); }); } break; }
    case 'pops': for(let i=0;i<10;i++){ const a=i*TAU/10; blasts.push({x:player.x+Math.cos(a)*R,y:player.y+Math.sin(a)*R,t:.1+i*.04,r:42,dmg:dmg*.5,s:{r:42,dmg:dmg*.5},a}); } break;
    case 'cloud': spawnGasCloud(player.x,player.y,R,4+(combo?2:0),{dps:dmg*.9,slow:.5,drift:false,burst:false,burstDmg:0}); break;
    default:
      for(const e of around){ hurtEnemy(e,dmg,true);
        if(!enemies.includes(e))continue;
        if(spec.ignite) igniteEnemy(e,3,dmg*.12);
        if(spec.freeze&&!e.king) e.frozen=Math.max(e.frozen,spec.freeze*k);
        if(spec.stun&&!e.king) e.frozen=Math.max(e.frozen,spec.stun*(combo?1.4:1));
        if(spec.root){ if(!e.king) e.webT=Math.max(e.webT||0,spec.root); e.slowT=Math.max(e.slowT,spec.root); e.slow=Math.max(e.slow,.85); }
        if(spec.slow&&!spec.root){ e.slowT=Math.max(e.slowT,2); e.slow=Math.max(e.slow,spec.slow); }
        if(spec.knock) push(e,spec.knock*(combo?1.3:1));
        if(spec.pull&&!e.king){ const d=dist(player,e), nd=Math.max(player.r+e.r+4,d-spec.pull), a=angOf(player,e); e.x=player.x+Math.cos(a)*nd; e.y=player.y+Math.sin(a)*nd; } }
  }
}

function updateWeaponEntities(dt){
  updateProjectiles(dt); updateNovas(dt); updateGasClouds(dt); updateGasJets(dt); updateStrikeQueue(dt);
  updateFlameJets(dt); updateBats(dt); updateBlasts(dt); updateLaserBeams(dt); updateFences(dt);
  updateChains(dt); updateWebNets(dt); updateArrays(dt); updateFields(dt); updateWeaponUlt(dt);
}
function clearWeaponEntities(){
  projectiles=[]; chains=[]; webNets=[]; gasClouds=[]; bats=[]; fences=[]; blasts=[]; novas=[]; laserBeams=[]; flameJets=[]; strikeQueue=[];
  arrays=[]; fireFields=[]; frostFields=[]; gasJets=[]; dashTrails=[]; afterimages=[];
  game.wultCast=null;
}
