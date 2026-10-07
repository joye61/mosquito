'use strict';
/* 敌人数据（16 种）。aura 为该蚊种的专属光效色，驱动出场与常驻特效 */
const ENEMY_TYPES = {
  culex:    { name:'家蚊',   hp:8,  speed:55, dmg:4.8,  bite:1.1, r:9,  xp:3,  body:'#b08d57', aura:'#d8c28a', behavior:'chase' },
  aedes:    { name:'花脚蚊', hp:5,  speed:120,dmg:3.6,  bite:0.7, r:7,  xp:2,  body:'#2b3542', aura:'#9fb8d0', behavior:'chase', stripe:true },
  anopheles:{ name:'疟蚊',   hp:18, speed:45, dmg:6,  bite:1.5, r:10, xp:4,  body:'#8e4a3a', aura:'#d6453a', behavior:'chase', dot:{dps:3,dur:3} },
  toxin:    { name:'毒蚊',   hp:16, speed:50, dmg:4.8,  bite:1.4, r:9,  xp:4,  body:'#7cb342', aura:'#9cff57', behavior:'chase', debuff:true },
  crane:    { name:'大蚊',   hp:60, speed:32, dmg:13.2, bite:2.0, r:17, xp:10, body:'#7a8494', aura:'#c3a77a', behavior:'chase', legs:true },
  bomber:   { name:'自爆蚊', hp:6,  speed:92, dmg:16.8, bite:0,   r:10, xp:3,  body:'#fb8c00', aura:'#ff7a1a', behavior:'bomber' },
  blood:    { name:'饱血蚊', hp:25, speed:22, dmg:2.4,  bite:3.0, r:13, xp:15, body:'#e53935', aura:'#ff1744', behavior:'chase' },
  splitter: { name:'分身蚊', hp:20, speed:48, dmg:6,  bite:1.2, r:11, xp:4,  body:'#8e24aa', aura:'#d36bff', behavior:'split' },
  mother:   { name:'母蚊子', hp:45, speed:42, dmg:12, bite:1.0, r:14, xp:8,  body:'#ec407a', aura:'#ff6fa8', behavior:'mother' },
  stealth:  { name:'隐身蚊', hp:22, speed:88, dmg:14.4, bite:1.0, r:10, xp:5,  body:'#90a4ae', aura:'#b8d4e0', behavior:'stealth' },
  diver:    { name:'俯冲蚊', hp:14, speed:62, dmg:18, bite:1.4, r:9,  xp:5,  body:'#26a69a', aura:'#3ff0d8', behavior:'diver' },
  virus:    { name:'病毒蚊', hp:24, speed:46, dmg:7.2,  bite:1.6, r:11, xp:6,  body:'#c0ca33', aura:'#d4ff3a', behavior:'virus', dot:{dps:5,dur:5}, debuff:true },
  leech:    { name:'吸血蚊', hp:32, speed:52, dmg:10.8,  bite:1.1, r:11, xp:7,  body:'#c62828', aura:'#ff3b3b', behavior:'leech' },
  caller:   { name:'鸣哨蚊', hp:30, speed:38, dmg:6,  bite:1.8, r:12, xp:8,  body:'#5c6bc0', aura:'#8c9eff', behavior:'caller' },
  armored:  { name:'甲壳蚊', hp:85, speed:28, dmg:15.6, bite:2.1, r:15, xp:12, body:'#546e7a', aura:'#b0c4d0', behavior:'armored', shield:55 },
  jammer:   { name:'干扰蚊', hp:38, speed:58, dmg:8.4,  bite:1.5, r:12, xp:9,  body:'#7e57c2', aura:'#b388ff', behavior:'jammer' },
};
/* 蚊种出场与常驻视觉说明（驱动 effects.js enemyAura / visuals.js） */
const ENEMY_FX_TEXT = {
  culex:'无特效，纯嗡嗡', aedes:'高速残影拖尾', anopheles:'滴落暗红血滴 · 红色毒针',
  toxin:'周身翻滚毒气', crane:'落地扬尘 · 脚步震动', bomber:'身上带火 · 引信火花 · 逼近时闪红',
  blood:'血雾脉动 · 滴血', splitter:'紫色分身残影环绕', mother:'粉色卵囊光环 · 飘散孢子',
  stealth:'忽隐忽现 · 现形涟漪', diver:'青色流线 · 俯冲前红光预警', virus:'病毒孢子环绕 · 生化光环',
  leech:'红色吸血触丝 · 吸血时血流汇入', caller:'蓝色声波环 · 音符', armored:'金属护甲反光 · 六角护盾',
  jammer:'紫色静电噼啪 · 干扰圈',
};

const ORB_LIFE = 6;
/* 蚊子体型：整体缩小（读屏、看字更清楚），随波次变大的幅度也压低 */
const ENEMY_SCALE = .78, ENEMY_ELITE_SCALE = 1.2;
/* 大型蚊子的体型软压缩：基础半径超过 from 的部分只保留 k，避免大蚊 / 甲壳蚊 / 母蚊子在后期一只就占满半屏 */
const ENEMY_BIG = { from:10, k:.5 };
function enemyBaseR(r){ return r<=ENEMY_BIG.from?r:ENEMY_BIG.from+(r-ENEMY_BIG.from)*ENEMY_BIG.k; }
const WORLD = { width:12000, height:12000 };
const LEVEL_GROWTH = { hp:9, damage:.035 };
/* 成长：第 1 关先把压迫感压到“能看见怪、能靠走位解”的区间；随后靠波次复利与跨关卡倍率逐步把中后期重新顶上去 */
const BAL = { hpBase:2, rampHp:.22, hpGrow:1.11, stageHp:1.8, stageExp:1.25, dmgBase:1.6, rampDmg:.085, dmgGrow:1.048, stageDmg:.2, xpGrow:.05, xpBase:.16 };
/* 跳关试玩与蚊王公式都按“认真玩家”在该关开头应有的名义成长来估算；数值会在校准后直接覆盖最新版 */
const CATCHUP = {
  level:[1,19,29,38,48,54,69,74],
  weapon:[1,8,10,13,15,22,32,34],
  perk:[0,20,29,36,41,55,107,112],
  perkShare:{ dmg:.21, aspd:.15, aoe:.13, hp:.14, crit:.055, armor:.11, move:.08, magnet:.055, ult:.04, lifesteal:.03 },
};

/* 主角与闪避：受击后有极短的连击保护；冲刺位移与雷霆审判施放期间无敌（这两个动作需要时间）。
   dash 为冲刺充能（Space / Shift / 触屏按钮），险避（graze）与连续拾取经验球能加速回能 */
const PLAYER = {
  hp:100, speed:200, hitGrace:.18, regenDelay:3.5, regen:1.5,
  dash:{ max:3, cd:3.6, dist:210, time:.17, shove:70, grazeRefund:.7, bossCdMul:1.5 },   /* 蚊王战：冲刺同样无敌，冲刺冷却 ×1.5 */
  swapCd:.6, equipDelay:.15, burstCd:10,   /* 切换冷却；每把武器的出鞘技各有 10 秒冷却 */
  lockPulse:3,                 /* 蚊群锁定：站在原地每 3 秒升一级，最高 5 级 */
  lockRadius:150,
  orbCombo:{ window:1.3, step:.1, max:1.0 },
};

/* 武器：全程只携带 1 把，没有等级上限（后续形态由 TIER_LV 驱动，满形态后仍继续成长数值）。
   evo 对应 9 个形态；成长方向统一为范围↑ 数量↑ 速度↑ 造型↑ 伤害↑，后四段允许直接变成全新机制。
   el 元素用于「元素连携」；武器没有能量与过载，开火不受限制；SWAP_BURST 为换装爆发。默认武器是方块弹。
   平衡走「风险-收益」：近身 / 短射程武器（蚊香、火焰喷射等）的校准目标高于预算，用伤害补偿危险性；
   全屏追踪 / 远距 / 强控场武器低于预算（系数表 RISK_SHARE 在 tools/sim.cjs，效率表 WEAPON_K 在 weapons.js）。 */
const WEAPONS = {
  block:  { name:'方块弹',  ico:'block', el:'力', role:'单体·点射', style:'方块弹 → 碎块迸射 → 重型方块 → 裂变方块 → 方块风暴 → 方块陨星 → 方块傀儡 → 方块龙卷 → 方块创世',
    desc:'默认武器：前期是追击点杀的立方体弹幕，越升级越多、越快、越重、越大；中期裂变成风暴，后期再依次质变为天降陨块、自动炮台、推进方块墙与满屏创世方阵',
    evo:['方块弹：射出一枚金黄立方体，体积小、速度稳，追击最近的蚊子','★碎块迸射：相对上一形态命中后裂成追击碎块，数量变多、速度更快、体积略小','★重型方块：相对上一形态主弹变成巨块，飞得更重更猛，体积与冲击波大增，附带击退减速','★裂变方块：相对上一形态碎块命中后再次裂变，裂片数量再增，覆盖面与追击次数明显提升','★方块风暴：相对上一形态从身边一圈齐射，主弹数量暴涨、可穿透，整体更快更亮更广','★方块陨星：相对上一形态改成天降巨块坠落，主弹变少但单块更大更重，落点冲击范围暴增','★方块傀儡：相对上一形态改成环绕炮台方块，先盘旋蓄势再自动点射，节奏更集中、转向更快','★方块龙卷：相对上一形态改成推进中的旋转方块墙，主弹连成墙面、体积更整齐、穿透与扫荡更强','★方块创世：相对上一形态化为天降巨阵与彩色方块雨，落点更多、裂变更多、屏幕级覆盖与体积达到终极'] },
  swatter:{ name:'电蚊拍',  ico:'swatter', el:'雷', role:'点杀·连锁', style:'电弧 → 链接更多 → 条数更多 → 更快更粗 → 异色远链 → 落雷电网 → 悬浮电球 → 雷神之锤 → 雷暴天幕',
    desc:'前期仍是挥拍放出的连锁闪电；后期会改造成天降落雷、悬浮雷球、雷锤砸地与满屏雷暴天幕，节奏从点杀跃迁到屏幕级控场',
    evo:['电弧：挥拍放出数条闪电链，逐个跳跃链接，速度适中、线宽较细','★链接更多：相对上一形态单条闪电跳数明显增加，电色转翠青，连锁更深','★条数更多：相对上一形态同时放电条数大增，并首次获得回弹，覆盖更多目标','★更快更粗：相对上一形态出手更快、逐跳更密、闪电更粗更亮，爆发显著抬升','★异色远链：相对上一形态索敌范围与跳跃距离大增，彩电更长更乱，回弹再增加','★落雷电网：相对上一形态改成对蚊群落雷，线链减少但每次砸出地面电网，范围与单次体量暴增','★悬浮电球：相对上一形态改成持续悬浮的雷球放电，数量更少但停留更久，链条从电球向外泼射','★雷神之锤：相对上一形态改成巨锤砸地，单次速度更慢但半径、线宽、爆发和后续电弧全部暴涨','★雷暴天幕：相对上一形态化为满屏雷网与天幕落雷，电球、电网、落雷同时存在，覆盖、条数、体积达到终极'] },
  coil:   { name:'蚊香',    ico:'coil', el:'火', role:'护身·近战', style:'火环 → 双环扩张 → 蚊香盘 → 火焰足迹 → 炼狱龙卷 → 焚香阵 → 火凤凰 → 熔岩领域 → 太阳耀斑',
    desc:'前期是贴身烧灼的火环，随后扩成螺旋盘、火径与龙卷；后期再质变为地面火阵、盘旋火凤凰、裂地熔岩与环身小太阳，越到后期越像灾难级火焰奇观',
    evo:['火环：绕身常驻火环，半径较小、持续灼烧，贴身护体','双环扩张：相对上一形态火环半径更大、灼烧更稳，双层火圈更厚更亮','★蚊香盘：相对上一形态改成旋转蚊香盘，轮廓更完整，定时爆燃脉冲更强','★火焰足迹：相对上一形态新增移动火径，数量随走位铺开，范围从身周延到身后','★炼狱龙卷：相对上一形态火环卷成龙卷，旋转更快、牵引更强、爆燃次数更多','★焚香阵：相对上一形态把火势铺到地面，多重火阵在蚊群脚下燃起，半径与持续时间暴增','★火凤凰：相对上一形态改成盘旋后俯冲的方块火鸟，数量更少但速度更快，轮廓与路径完全不同','★熔岩领域：相对上一形态改成地裂岩浆区，火阵更厚更慢更重，喷发范围与地面占比大幅提升','★太阳耀斑：相对上一形态化为环绕主角的小太阳，核心更集中、日冕更大、喷发更远，屏幕级灼烧封场'] },
  frost:  { name:'寒冰新星',ico:'frost', el:'冰', role:'控场·逃生', style:'冰锥环 → 螺旋冰刺 → 冰封方块 → 冰川 → 暴风雪 → 冰龙吐息 → 冰晶花海 → 极夜领域 → 冰河世纪',
    desc:'改为“冰晶生长与碎裂连锁”：每次出手都先预备、再从地面长出大量冰晶方块，随后留下会继续掉冰柱、暴风雪、冰龙吐息或冰山坠落的冻结地带；被冻结目标会套上冰壳，后续破裂会连锁碎冰',
    evo:[
      '冰锥环：以主角为圆心，一圈冰锥依次破土向外推进；相比无形冰环，形态改成可见冰柱链，扩散速度更快、边界更清楚',
      '★螺旋冰刺：圆环改成双螺旋冰刺臂向外生长；相比上一形态，数量从环变成 2 条旋臂，推进路径弯曲、覆盖角度更广、冻结更稳',
      '★冰封方块：螺旋增至 3 臂，冻住的蚊子会套上可碎裂冰壳；相比上一形态，冻结概率、持续时间与碎冰伤害上升，出现首次连锁碎冰质变',
      '★冰川：在身边升起冰板与冰墙并留下寒霜领域，领域内持续掉落冰柱；相比上一形态，体积更大、地形感更强、附带驻场控场',
      '★暴风雪：冰川扩成跟随主角移动的暴风雪，持续落下冰雹方块雨；相比上一形态，数量改成多重冰环 + 跟随领域，打击更密、范围更连续',
      '★冰龙吐息：暴风雪中生出盘旋冰龙，绕身喷出长条寒息；相比上一形态，形态完全改成龙形吐息，长度更远、单次穿透更强',
      '★冰晶花海：冰龙再绽成巨型冰晶花阵，多瓣晶花分层开合并连锁炸裂；相比上一形态，数量与层次暴增，爆发半径和碎裂次数显著提升',
      '★极夜领域：晶花外侧展开极夜冻原与极光方块带，领域减速更重并不断扫出极光寒潮；相比上一形态，范围继续放大、节奏更慢更压场、冻结更稳定',
      '★冰河世纪：召来屏幕级冰山坠落与终末碎冰连爆；相比上一形态，体积、打击层数、碎裂半径与连锁次数全部再上一个量级'
    ] },
  spray:  { name:'灭蚊毒雾',ico:'spray', el:'毒', role:'控场·持续伤害', style:'喷射毒雾 → 浓雾 → 毒雾罐 → 瘟疫云 → 瘟疫领域 → 瘟疫沼泽 → 毒龙 → 孢子炸弹 → 瘟疫之主',
    desc:'前期手持喷罐压制正面，随后变成毒雾罐、飘移瘟疫云与包身领域；后期再铺出毒沼、凝成毒龙、连锁孢子炸弹与巨型瘟疫云，持续伤害与控场都越拖越凶',
    evo:['毒雾喷射：手持喷罐向前喷出毒雾流，雾团小而快，覆盖正面','浓雾：相对上一形态喷流更长、雾团更厚、滞留更久，减速更稳','★毒雾罐：相对上一形态改成抛罐落地，单次数量减少但毒云体积暴涨，覆盖更集中','★瘟疫云：相对上一形态毒云会主动飘向蚊子，消散时引发毒爆，移动轨迹更活','★瘟疫领域：相对上一形态巨型毒云包裹全身，范围更大、持续更久、连环毒爆更密','★瘟疫沼泽：相对上一形态把毒云压成持续扩张的毒沼，速度变慢但地面占比与毒泡数量暴增','★毒龙：相对上一形态改成凝聚追击的毒龙，体积更细长、移动更快、追猎路线完全不同','★孢子炸弹：相对上一形态改成会连锁裂开的孢子毒泡，单次更集中，分裂数量与爆炸次数大增','★瘟疫之主：相对上一形态化为巨型瘴云、腐蚀地面与毒瘴方块雨，覆盖、持续、连锁扩散达到终极'] },
  dragon: { name:'蜻蜓',    ico:'dragon', el:'生', role:'追踪·懒人', style:'蜻蜓追击 → 蜻蜓群 → 贯穿 → 爆裂 → 蜻蜓风暴 → 蜻蜓王 → 光翼风暴 → 蜻蜓母舰 → 万蜻朝宗',
    desc:'唯一拥有追踪能力：前期是自动锁敌的蜻蜓群；后期进化出巨型领队、切割翼痕、空中母舰与满屏螺旋冲击',
    evo:[
      '蜻蜓追击：放出小型蜻蜓自动追踪；速度快、体积小、专注单体俯冲',
      '蜻蜓群：相对上一形态，数量明显增加、飞行更快、判定略大，追踪覆盖更密',
      '★贯穿：相对上一形态，每只蜻蜓变得更硬更长，可连续穿透多个目标',
      '★爆裂：相对上一形态，命中会炸开小范围冲击；体积更大、俯冲更重',
      '★蜻蜓风暴：相对上一形态，先绕身结环再整批俯冲；数量、速度、屏占比再上升',
      '★蜻蜓王：相对上一形态，改为一只巨型领队带编队突击；队形更集中、单体更重、判定更厚',
      '★光翼风暴：相对上一形态，编队掠过会留下发光翼痕造成线伤；速度更快、轮廓更锐利',
      '★蜻蜓母舰：相对上一形态，空中巢舰悬停并持续放出蜻蜓雨；本体更大、场上压制更久',
      '★万蜻朝宗：相对上一形态，母舰与蜻群化作满屏螺旋并引爆同心环；数量、范围、体量达到终极'
    ] },
  thunder:{ name:'雷电法阵',ico:'thunder', el:'雷', role:'区域·持续', style:'雷符法阵 → 双阵 → 雷柱 → 连锁阵 → 天罚阵 → 雷霆八卦阵 → 雷龙游阵 → 天雷降世 → 九天雷劫',
    desc:'主角甩出雷符落地展开法阵；后期进化出多层符文圈、游走雷龙、巨型雷柱与满屏雷云天幕',
    evo:[
      '雷符法阵：甩出雷符，落地展开单层法阵；范围稳定、脉冲落雷劈向阵内敌人',
      '双阵：相对上一形态，雷符增为双阵；覆盖面更大、脉冲更密、阵圈更厚',
      '★雷柱：相对上一形态，阵心持续竖起雷柱；伤害更集中、轮廓更醒目、体积更高',
      '★连锁阵：相对上一形态，多个法阵之间拉出电弧；范围更广、连线更快、清线更强',
      '★天罚阵：相对上一形态，追加围绕主角旋转的随身法阵；数量、尺寸、持续压制提升',
      '★雷霆八卦阵：相对上一形态，法阵变成多层符文八卦圈；半径更大、层次更多、旋转更快',
      '★雷龙游阵：相对上一形态，电弧凝成方块雷龙在阵间游走；线条更长、追击更主动、轮廓更夸张',
      '★天雷降世：相对上一形态，法阵中心周期降下巨型雷柱并撕开地裂；单次打击更重、范围更集中',
      '★九天雷劫：相对上一形态，满屏雷云、连环天雷与符文天幕同时压下；覆盖、频率、演出全部拉满'
    ] },
  flame:  { name:'火焰喷射',ico:'flame', el:'火', role:'爆发·前方', style:'火焰扇 → 烈焰扇 → 龙息 → 双头火龙 → 焚天火轮 → 火焰漩涡 → 喷火龙 → 爆燃弹幕 → 焚世',
    desc:'朝最近蚊群持续喷火；后期依次质变出火焰漩涡、喷火龙、旋转爆燃弹幕与蓝焰焚世火海，越到后期越像灾难级火焰奇观',
    evo:[
      '火焰扇：朝正面喷射扇形火焰；距离中等、速度快、贴脸清怪',
      '烈焰扇：相对上一形态，扇面更宽更长；喷速更稳、覆盖更厚、火舌更大',
      '★龙息：相对上一形态，火焰收束成长距离火龙；更快、更集中，并在地面留下燃烧带',
      '★双头火龙：相对上一形态，改为前后双向喷射；数量翻倍、身后也有判定、轮廓更长',
      '★焚天火轮：相对上一形态，四条火龙绕身旋转；速度更高、覆盖成圈、体积更大',
      '★火焰漩涡：相对上一形态，喷口外移并旋成火焰螺旋；路径更扭、速度更快、卷扫更久',
      '★喷火龙：相对上一形态，火舌前端化作龙首；射线更窄更远、灼烧更重、轮廓完全不同',
      '★爆燃弹幕：相对上一形态，三组旋转喷口持续抛出爆燃火浪；外圈更厚、前方更宽、判定更密',
      '★焚世：相对上一形态，六道蓝焰龙息、火海喷发与灰烬同屏爆开；覆盖、体量与亮度达到终极'
    ] },
  bat:    { name:'蝙蝠回旋',ico:'bat', el:'生', role:'范围·回旋', style:'蝙蝠回旋 → 蝠群 → 环绕 → 折返点声波 → 蝠潮 → 蝠群出巢 → 血月 → 夜幕 → 吸血鬼之王',
    desc:'蝙蝠沿弧线飞出再回旋飞回，往返都造成伤害；后期依次追加出巢眩晕、血月吸血、夜幕领域与巨型蝠王',
    evo:[
      '蝙蝠回旋：两只蝙蝠飞出再飞回；往返都能命中，范围清晰可读',
      '蝠群：相对上一形态，数量增加、飞行更快、回旋更宽，覆盖更稳',
      '★环绕：相对上一形态，蝙蝠先绕主角盘旋成圈再飞出；停留更久、起手更安全',
      '★折返点声波：相对上一形态，折返瞬间爆出声波；新增范围震荡、体积更大',
      '★蝠潮：相对上一形态，蝙蝠数冲到十余只；返程更密、连环声波更频繁',
      '★蝠群出巢：相对上一形态，绕身阶段拉成更大的出巢编队并在折返点眩晕蚊群；队形更清晰、起手更稳',
      '★血月：相对上一形态，飞行中分裂出影蝠，折返点追加回声并吸回生命；机制完全不同',
      '★夜幕：相对上一形态，部分蝙蝠绕身驻唱形成黑暗领域；范围更广、压制更久、波纹更密',
      '★吸血鬼之王：相对上一形态，巨型蝠王率群横扫并放出屏幕级尖啸；体积、数量、威压达到终极'
    ] },
  web:    { name:'蜘蛛网',  ico:'web', el:'毒', role:'控场·陷阱', style:'抛网 → 撕咬 → 牵引 → 密织网阵 → 蛛巢 → 巨蛛 → 蛛丝风暴 → 天罗地网',
    desc:'朝蚊群抛出蛛网；前期用减速与牵引困敌，后期进化为蛛巢、巨蛛踏网与屏幕级天罗地网',
    evo:[
      '蛛网：抛出基础蛛网，形态是单层圆网；速度普通、数量少、范围小，只负责减速粘住。',
      '多张蛛网：相对上一形态改成散射多网；数量明显增加、覆盖更宽，单张大小与伤害同步上调。',
      '★蛛丝撕咬：相对上一形态网面长出撕咬丝；判定从纯减速变为持续伤害，网面更厚、留场更久。',
      '★蛛网牵引：相对上一形态新增向心拉拽；网边丝线更长、拉力更重，蚊群会被持续拽回网心。',
      '★密织网阵：相对上一形态网纹变成双层密网；体积再放大、撕咬节奏更快、控场时间更长。',
      '★蛛巢：相对上一形态网心长出蛛巢与幼蛛；形态从静态网变为会扑咬的巢穴，幼蛛数量增加并补刀。',
      '★巨蛛：相对上一形态改为巨蛛坠地踩踏后张网；出手更重更慢、单次范围更大、落地爆发更高。',
      '★蛛丝风暴：相对上一形态改为巨型旋网风暴；外圈范围暴涨、牵引距离大增，整团蚊群被向中心卷拢。',
      '★天罗地网：相对上一形态扩成屏幕级天网；巨网覆盖极广、毒蛛群密集扑杀、拉拽与撕咬都达到终极。'] },
  gust:   { name:'强风炮',  ico:'gust', el:'冰', role:'击退·逃生', style:'贯穿气团 → 双发 → 宽气团 → 扇面齐射 → 飓风炮列 → 龙卷风 → 风刃 → 飓风眼 → 天崩',
    desc:'用高压风系武器贯穿并击退蚊群；后期会进化成龙卷、风刃、飓风眼与屏幕级天崩气爆',
    evo:[
      '气团：发射单枚高速气团；形态细长、速度快、数量少、体积小，以直线贯穿击退为主。',
      '双发气团：相对上一形态分裂成双发；数量翻倍、覆盖更宽、容错更高，单发尺寸略增。',
      '★宽气团：相对上一形态气团加厚变宽；轮廓更饱满、命中面更大、风压更重、推力更强。',
      '★扇形三连发：相对上一形态改为扇面齐射；出手数量增加、前方覆盖展开，击退带更明显。',
      '★飓风炮列：相对上一形态扩成五发重炮；体积继续放大、风压叠加，清路与逃生能力明显提高。',
      '★龙卷风：相对上一形态改为移动龙卷；直线炮弹变成持续旋风，速度放缓但卷吸与持续伤害更强。',
      '★风刃：相对上一形态又改成高速旋转风刃；形态更薄更快、数量更集中，穿透切割与前冲距离暴涨。',
      '★飓风眼：相对上一形态变成以主角为中心的持续风暴；单发消失，改成大范围外推内吸的常驻飓风环。',
      '★天崩：相对上一形态升级为终极气爆；先炸出巨型冲击环，再用全屏风压与碎屑雨扫场。'] },
  cluster:{ name:'集束爆破',ico:'cluster', el:'火', role:'范围·爆炸', style:'母弹 → 强化集束 → 扩爆 → 震退爆群 → 级联爆破 → 连环雷场 → 轰炸机编队 → 核爆方块 → 爆破地狱',
    desc:'抛出母弹后制造二次甚至多次爆破；后期会变成地雷阵、轰炸机投弹、核爆方块与满屏连锁爆炸',
    evo:[
      '母弹 + 子弹：抛出基础母弹，落地散出子弹二次爆炸；速度中等、范围中等、数量适中。',
      '强化集束：相对上一形态子弹更多；母弹外形更厚，落地后覆盖圈更密、总爆点明显增加。',
      '★扩爆：相对上一形态每颗子弹爆炸半径变大；同样数量打出更宽面积，边缘杀伤更稳定。',
      '★震退爆群：相对上一形态子爆附带冲击波；爆炸更重、更能推开蚊群，清出安全带。',
      '★级联爆破：相对上一形态二次爆炸后还会补出级联火团；节奏更连贯、尾波更长。',
      '★连环雷场：相对上一形态改成地雷阵；落地不再立刻散射，而是铺开多枚地雷等待连锁引爆。',
      '★轰炸机编队：相对上一形态改为空中投弹线；母弹变成长距离轰炸航线，炸点沿路径连续落下。',
      '★核爆方块：相对上一形态收束成一枚巨型延时方块；飞行更慢更重，落地后触发超大范围核爆。',
      '★爆破地狱：相对上一形态扩成满屏雷阵与连锁烟火；爆点数量与连锁层级都达到终极。'] },
  cracker:{ name:'鞭炮连爆',ico:'cracker', el:'火', role:'直线·爆发', style:'直线连爆 → 双线 → 扇形 → 五线 → 爆竹星 → 烟花 → 鞭炮龙 → 红包雨 → 新年',
    desc:'从脚边一路引爆爆竹；后期会改成升空烟花、游走鞭炮龙、红包雨与满屏新年庆典',
    evo:[
      '一条爆竹线：从近到远引爆单线鞭炮；节奏清晰、数量少、直线压制强。',
      '★双向爆竹线：相对上一形态增加反向一线；覆盖改成前后双向，保命能力更好。',
      '★三条扇形爆竹线：相对上一形态变成扇面三线；数量增多、展开角更大，前方清场更快。',
      '★五条爆竹线 + 压轴大爆：相对上一形态继续扩线，末端多一枚更大更重的压轴爆。',
      '★八向爆竹星：相对上一形态改成放射星形；轮廓从扇面变成全向，爆点更多、范围更圆。',
      '★烟花：相对上一形态改成升空火箭；地面连爆变成空中绽放，爆炸从直线改为球形烟花圈。',
      '★鞭炮龙：相对上一形态改成游走爆炸的长龙；运动方式从定点起爆变成追着蚊群窜炸。',
      '★红包雨：相对上一形态改成金币方块与爆竹从天坠落；数量暴增、覆盖整片蚊群上空。',
      '★新年：相对上一形态升级成终极庆典；满屏烟花、灯笼阵与爆竹雨同时炸开。'] },
  laser:  { name:'旋光激光',ico:'laser', el:'雷', role:'范围·绕身', style:'单束旋光 → 双棱镜 → 反射三角 → 六芒光阵 → 光谱折射 → 天基轨道炮 → 镜面立方体阵列 → 日冕 → 光之审判',
    desc:'“棱镜与光学”武器：几何光束从装备起常驻绕身旋转、永不收起，随质变逐步加入棱镜折射、镜面反射、彩色状态光谱、轨道炮光柱、镜阵光网与日冕光盘；所有伤害都跟随真实光束、光环或落光柱位置结算',
    evo:[
      '单束旋光：一束粗光刃常驻绕身旋转、永不收起，扫过敌人即结算完整伤害；作为基准形态，主打稳定环身清杂',
      '★双棱镜：主角身边出现 2 块环绕棱镜，主束穿棱后分裂成扇形副光；相比上一形态，数量翻倍并首次出现折射扇面',
      '★反射三角：棱镜增至 3 块并互相反射，围出旋转三角光路；相比上一形态，形态从扇扫改为封闭几何，边界更清楚、命中面更大',
      '★六芒光阵：反射节点扩成六芒星，主束数、光路数与转速同步提升；相比上一形态，数量与图案复杂度暴涨，形成真正的几何光阵',
      '★光谱折射：六芒阵升级为七色光谱阵，不同颜色附带灼烧、减速、麻痹等效果；相比上一形态，主束改成 7 色，附带状态并且尖端爆炸更大',
      '★天基轨道炮：光阵持续旋转的同时，蚊群头顶会降下粗光柱点杀；相比上一形态，新增垂直打击层，爆发更高但节奏更分拍',
      '★镜面立方体阵列：轨道炮外再放出镜面立方体阵列，把主束反射成整片光网；相比上一形态，反射边数与覆盖网格继续增加，绕身压制更夸张',
      '★日冕：镜阵外围凝成持续旋转的巨大光盘与多层光环；相比上一形态，体积显著变大、边缘判定更厚、持续伤害圈更稳定',
      '★光之审判：日冕之上叠加多层审判光束与能量方块雨，整屏轮转清算；相比上一形态，数量、半径、光柱密度与多段爆发全部拉满'
    ] },
  fence:  { name:'电网围栏',ico:'fence', el:'雷', role:'控场·陷阱', style:'电网 → 走廊 → 三角笼 → 方笼 → 六角牢笼 → 电笼立方体 → 电塔 → 磁暴线圈 → 雷暴牢狱',
    desc:'抛出电桩后在地面拉起电网；后期会进化成立体电笼、电塔链雷、环身磁暴线圈与终极雷暴牢狱',
    evo:[
      '一道电网：抛出一条基础电网；线段最少、范围窄，主要靠拦截与麻痹。',
      '★平行双网走廊：相对上一形态增加第二道平行电网；路径更长、覆盖更宽，敌人更难穿过。',
      '★三角电网笼：相对上一形态从线变成三角笼；轮廓首次闭合，困敌能力显著上升。',
      '★方形电网笼：相对上一形态变成四边方笼；面积更大、边更长，电击覆盖更稳定。',
      '★六边形电网牢笼 + 放电：相对上一形态扩成六边牢笼；边数增加、体积放大，并开始主动向内部放电。',
      '★电笼立方体：相对上一形态长出顶部与立柱；平面电网变成立体电笼，垂直边也持续放电。',
      '★电塔：相对上一形态改成高塔阵；陷阱不再只守边，而是从塔尖向周围放射雷链。',
      '★磁暴线圈：相对上一形态改成环绕主角的磁场；围栏变成移动磁暴圈，先吸附再放电。',
      '★雷暴牢狱：相对上一形态扩成多重嵌套牢狱；外圈、内圈与立柱阵持续放电，形成终极禁区。'] },
};
/* 只携带一把武器：升级宝箱里的「新武器」会立即替换当前武器 */
const WEAPON_IDS=Object.keys(WEAPONS), MAX_SLOTS=1;
/* 每把武器的代表色：武器特效、换装、HUD 与武器大招共用 */
const WEAPON_COLOR = { block:'#ffcf6e', swatter:'#7ec8ff', coil:'#ff8a50', frost:'#8fdcff', spray:'#9ccc65', dragon:'#4fc3f7',
  thunder:'#ffd54f', flame:'#ff7043', bat:'#ce93d8', web:'#eceff1', gust:'#b3e5fc', cluster:'#ffa726', cracker:'#ff5252', laser:'#ff6fa8', fence:'#7fd4ff' };
/* 出鞘技：切换到一把武器时立刻触发的一次性技能，各有用途（含逃生）；与上一把同元素时威力 ×1.6、范围 ×1.5（元素连携） */
const SWAP_BURST = {
  block:  { name:'方块轰击', r:260, mul:1.1, color:'#ffcf6e', kind:'blocks', desc:'一圈方块弹同时轰向周围的蚊子' },
  swatter:{ name:'雷击',   r:280, mul:1.5, color:'#7ec8ff', kind:'shock',  desc:'闪电劈向周围最多 8 只蚊子' },
  coil:   { name:'爆燃',   r:190, mul:1.2, color:'#ff8a50', kind:'ring', ignite:true, knock:60, desc:'火环爆燃，点燃并推开身边蚊群' },
  frost:  { name:'急冻',   r:250, mul:.8,  color:'#8fdcff', kind:'ring', freeze:1.3, desc:'脚下炸开急冻断层，冻住身边所有蚊子 1.3 秒（逃生）' },
  spray:  { name:'毒障',   r:150, mul:.6,  color:'#9ccc65', kind:'cloud', desc:'脚下涌出滞留毒云并减速蚊群' },
  dragon: { name:'群飞',   r:0,   mul:1.0, color:'#4fc3f7', kind:'swarm', desc:'放出一圈蜻蜓追击蚊群' },
  thunder:{ name:'落雷环', r:170, mul:1.4, color:'#ffd54f', kind:'strikes', desc:'在身边一圈劈下 5 道落雷' },
  flame:  { name:'火环',   r:170, mul:1.3, color:'#ff7043', kind:'ring', ignite:true, knock:80, desc:'火焰向四周喷发并推开蚊群' },
  bat:    { name:'声波',   r:240, mul:.9,  color:'#ce93d8', kind:'ring', stun:.8, desc:'声波震晕身边蚊子 0.8 秒（逃生）' },
  web:    { name:'缠网',   r:210, mul:.5,  color:'#eceff1', kind:'ring', root:1.8, desc:'蛛网缠住身边所有蚊子 1.8 秒（逃生）' },
  gust:   { name:'狂风',   r:290, mul:.7,  color:'#b3e5fc', kind:'ring', knock:260, desc:'强风把蚊群大幅吹开（逃生）' },
  cluster:{ name:'连环雷', r:90,  mul:1.2, color:'#ffa726', kind:'bombs', desc:'身边落下三枚延时炸弹' },
  cracker:{ name:'鞭炮圈', r:100, mul:1.0, color:'#ff5252', kind:'pops', desc:'一圈鞭炮依次炸响' },
  laser:  { name:'光轮',   r:240, mul:1.1, color:'#ff6fa8', kind:'ring', knock:30, desc:'棱镜光轮一闪，扫灼并震退身边一圈' },
  fence:  { name:'电笼',   r:170, mul:.9,  color:'#7fd4ff', kind:'ring', slow:.8, root:.8, desc:'电笼麻痹身边的蚊子' },
};

/* 武器大招：每把武器各有一个全屏大招，按键 R（或点击左下角图标），固定冷却 cd 秒，释放时不无敌、不限制移动与普攻。
   伤害只跟「当前武器等级」挂钩：对每个屏内蚊子的目标总伤害 = 武器清群基准（75 × 预算曲线 ÷ 40 只木桩）× sec[形态] 秒的输出量，
   不同武器、不同形态的弹幕再密，平均到每只蚊子身上的伤害都一样，只是视觉不同；没有任何秒杀：
   精英单次最多承受 capElite × 最大生命，蚊王最多承受 capKing × 最大生命（都低于雷霆审判的上限）。
   形态与武器同步质变（skillTier），evo 为 9 个形态各自的大招样貌。 */
const WEAPON_ULT = {
  cd:30, key:'R', unit:1.875, thunderShare:.65,
  /* 震屏：与雷霆审判同一档“适中”。shake 为一次性撞击的幅度封顶（像素）与最短间隔（秒）；
     rumble 为演员持续震动请求的折算系数与封顶（像素），只留一丝低频抖动，不再整屏乱晃 */
  shake:{ max:5.5, interval:1.4 }, rumble:{ k:.2, max:.8 },
  /* 视觉强度随形态（1~9）缓慢递增：低形态克制、高形态也不遮挡视野（T9 = 1），演员用 U.vk 缩放方块数量 / 体量 / 粒子 */
  vk:[.38,.45,.52,.6,.67,.74,.82,.9,1],
  sec:[11,12,13,14,15.5,17,19,21,23],
  capElite:[.4,.43,.46,.5,.55,.6,.66,.72,.8],
  capKing:[.03,.034,.038,.042,.048,.054,.06,.066,.074],
  list:{},   /* 各武器的名称 / 说明 / 9 形态文字：由 weapon_ult_*.js 用 wultText 登记 */
};


/* 永久增益：10 种可叠加强化没有层数上限；前 6 次质变固定在 Lv3 / 6 / 10 / 15 / 20 / 25，之后每 10 级进入一次超载 */
const STATS = {
  dmg: { name:'攻击强化', ico:'dmg', max:Infinity, desc:'攻击持续增幅，后段收益递减；超载后会继续抬高每层收益', gain:'前 10 级每级 +9% 攻击，10~30 级每级 +6%，之后每级 +3%',
    evo:['★暴怒：击杀会在 2.5 秒内叠起猩红增伤','★处刑：对残血敌人追加斩杀倍率与血线爆光','★爆裂：击杀会在尸体处炸出红金方块冲击','★破甲：重击会挂上裂甲标记，后续伤害更痛','★压溃：裂甲目标死亡会把斩波甩向邻近蚊群','★战潮：每 15 连杀从脚下掀起一圈处刑方块浪'],
    over:'每次超载都让每层攻击收益再抬 8%，并继续放大爆裂半径与斩波段数。',
    apply(n,prev=n-1){ S.damage+=perkValue('dmg',n)-perkValue('dmg',prev); } },
  aspd:{ name:'攻速提升', ico:'aspd', max:Infinity, desc:'攻击越来越密，后段收益递减，超载后更容易打出过载连发', gain:'前 8 级每级 +11% 攻速，之后依次递减到 +7% / +3.5% / +1.5%',
    evo:['★速攻：换装强化延长并变强，出鞘时整把武器更凶','★连发：每次出手有概率立刻补一轮追击','★热机：持续开火会把攻速继续顶高并冒出热流方块','★回响：换装爆发会在短延迟后再追打一轮回响','★骤雨：每 8 次出手强行压缩一次武器冷却','★超频：连续扫射会进入超频态，整个人被蓝白电火包起来'],
    over:'每次超载都让每层攻速收益再抬 7%，并延长超频时间、提高连发与冷却压缩频率。',
    apply(n){ S.attackSpeed=1+perkValue('aspd',n); S.drawDur=n>=3?5.5:3; S.drawBonus=.25+(n>=3?.2:0)+(n>=15?.18:0)+perkOverloadRank('aspd',n)*.04; } },
  aoe: { name:'范围强化', ico:'aoe', max:Infinity, desc:'范围、体积与数量一起放大，数量加成有性能上限', gain:'前 8 级每级 +7% 范围，之后依次递减到 +4% / +2% / +1%，范围加成封顶 +80%',
    evo:['★扩容：数量 +1，命中会抖出一圈小震波','★共振：持续命中会在目标脚下压出更大的扩散环','★泛滥：数量再 +1，击杀会留下二次爆域','★牵扯：爆域边缘会把蚊群往中心拽','★连锁爆域：爆域击杀会再炸一次小余波','★扫荡：每 7 次击杀会从主角身上抡出清场环'],
    over:'每次超载都让每层范围收益再抬 8%，并继续扩大爆域；数量最多额外 +6，保证性能。',
    apply(n){ S.aoe=1+perkValue('aoe',n); S.count=perkCountBonus(n); } },
  crit:{ name:'暴击强化', ico:'crit', max:Infinity, desc:'暴击率与暴伤一起成长；暴击率软上限压在 55% 左右，超载只小幅继续上抬', gain:'前 8 级每级 +4.5% 暴击，之后依次递减到 +2.8% / +1.6% / +0.8%',
    evo:['★暴击溅射：暴击会向周围泼出一圈碎伤','★雷暴击：暴击再连出 3 段电弧','★震击：暴击会给目标挂上带电硬直','★破绽：被暴击过的目标会暴露弱点，更容易再吃暴击','★追猎：暴击击杀会飞出追猎碎光补刀下一个目标','★风暴眼：每打出 5 次暴击就爆一次环身雷暴'],
    over:'每次超载都让每层暴击收益再抬 6%，并提高暴伤、连锁段数与风暴规模。',
    apply(n){ S.crit=.05+perkValue('crit',n); S.critMult=1.5+perkCritMultBonus(n); } },
  move:{ name:'移速提升', ico:'move', max:Infinity, desc:'跑得更快、冲得更勤，后期还能把跑动本身变成攻击', gain:'前 8 级每级 +9% 移速，之后依次递减到 +5.5% / +3% / +1.5%',
    evo:['★疾风：冲刺回能明显加快','★残影：冲刺会留下电击残影','★动量：持续移动会越跑越快，并拖出青色尾焰方块','★牵星：高速移动时会顺手拽走附近经验球','★相移：冲刺结束后短暂相移，穿堆不怕被秒咬','★幻步：长时间不停跑会自动甩出残影震波'],
    over:'每次超载都让每层移速收益再抬 6%，并缩短幻步间隔、加厚动量尾焰。',
    apply(n){ S.moveSpeed=1+perkValue('move',n); S.dashCd=perkDashCd(n); } },
  hp:  { name:'生命强化', ico:'hp', max:Infinity, desc:'不断抬高容错，后期再把大血量转换成续命与回血节奏', gain:'前 10 级每级 +14 生命，10~30 级每级 +9，之后每级 +6',
    evo:['★复苏：脱战回血更快，血槽边缘泛出翠绿方块','★不屈：生命低于 30% 时额外减伤','★厚势：血线跌破一半会触发一次回稳脉冲','★回春：脱战回血进一步抬高，低血会撒出自愈粒子','★强撑：致命一击会被硬扛一次并立刻回一口','★震心：低血状态会周期性震退贴身蚊群'],
    over:'每次超载都让每层生命收益再抬 6%，并提高回稳脉冲与强撑回血的强度。',
    apply(n,prev=n-1){ const add=perkValue('hp',n)-perkValue('hp',prev); player.maxhp+=add; player.hp+=add; S.regen=PLAYER.regen+perkHpRegenBonus(n); } },
  magnet:{ name:'磁铁',    ico:'magnet', max:Infinity, desc:'经验球越吸越远，后期会把捡球本身变成战斗动作', gain:'前 8 级每级 +28% 拾取半径，之后依次递减到 +16% / +8% / +3.5%',
    evo:['★牵引：击杀点附近的经验球会自动飞向你','★富集：经验球价值提高','★磁暴脉冲：连续捡球会主动脉冲吸球并轻扯蚊群','★牵星链：屏外近处的经验球也会被周期性点名吸来','★吸潮：击杀会把周围经验球与蚊群一起拽动','★溢彩：每 20 球炸一次经验脉冲，顺带回命与充雷'],
    over:'每次超载都让每层磁力收益再抬 8%，并继续提高经验加成与吸潮范围。',
    apply(n){ S.pickup=48*(1+perkValue('magnet',n)); S.xpMul=perkXpMul(n); } },
  armor:{ name:'护甲强化', ico:'armor', max:Infinity, desc:'减伤有明确软上限，后期靠护时窗、反震与堡垒脉冲顶住高压', gain:'前 8 级每级 -3% 受伤，之后依次递减到 -1.6% / -0.8% / -0.4%',
    evo:['★坚甲：受击后的保护时间变长','★震击：受击会把周围蚊群震开','★反棱：受击会反喷一圈护甲碎片','★壁垒：久未受击时，下次命中会被大幅钝化','★稳阵：受击后短时间再涨一层减伤','★堡垒：被包围时会周期性爆一圈防御脉冲'],
    over:'每次超载都让每层护甲收益再抬 6%，并继续抬高壁垒减伤与堡垒脉冲强度。',
    apply(n){ S.armor=perkValue('armor',n); S.graceBonus=(n>=3?.1:0)+(n>=20?.08:0)+perkOverloadRank('armor',n)*.02; S.armorShock=n>=6; } },
  ult: { name:'雷能', ico:'ult', max:Infinity, desc:'雷能获取速度后段递减，但越往后越容易把蓄能过程本身武器化', gain:'前 8 级每级 +25% 雷能效率，之后依次递减到 +14% / +8% / +4%',
    evo:['★速引：雷霆审判前摇缩短并增伤','★雷暴余波：审判后持续追落余雷','★满蓄放电：雷能满格时会自动点射附近目标','★蓄雷节点：每攒满一个 25% 刻度就会落下一次微型天罚','★导体：打中感电目标会额外回一点雷能','★雷池：审判结束后脚下留下一圈追击雷池'],
    over:'每次超载都让每层雷能收益再抬 8%，并让满蓄放电、节点落雷与雷池更频繁。',
    apply(n){ S.ultRate=1+perkValue('ult',n); S.ultFast=n>=3; S.ultStorm=n>=6; } },
  lifesteal:{ name:'汲血', ico:'lifesteal', max:Infinity, desc:'击杀回血无上限成长，但恢复速度压得更克制，后期主要靠连杀续航而不是站桩吸满', gain:'前 10 级每级 +0.14 击杀回血，10~30 级每级 +0.08，之后每级 +0.045',
    evo:['★凶性：击杀精英额外大口回血','★嗜血：每 12 杀再抽一口大回复','★血盾：溢出的治疗会结成赤红护盾','★血爆：一口大回血会反喷一圈血脉冲','★血链：击杀时会把血线甩向旁边的目标','★猎宴：每 25 杀进入短暂血宴，回血与特效一起暴涨'],
    over:'每次超载都让每层汲血收益再抬 8%，并提高血盾上限、血链段数与血宴时长。',
    apply(n){ S.lifesteal=perkValue('lifesteal',n); } },
  heal:{ name:'治疗',      ico:'heal', max:0, desc:'立即回复 40% 生命', evo:null,
    apply(){ player.hp=clamp(player.hp+player.maxhp*.4,0,player.maxhp); } },
};
const STAT_IDS=Object.keys(STATS);
/* 拾取被动后弹出的“当前总数值”，让玩家立刻看到强化带来的实际变化 */
const STAT_NOW = {
  dmg:(lv=perkLv('dmg'))=>perkEffectText('dmg',lv),
  aspd:(lv=perkLv('aspd'))=>perkEffectText('aspd',lv),
  aoe:(lv=perkLv('aoe'))=>perkEffectText('aoe',lv),
  crit:(lv=perkLv('crit'))=>perkEffectText('crit',lv),
  move:(lv=perkLv('move'))=>perkEffectText('move',lv),
  hp:(lv=perkLv('hp'))=>perkEffectText('hp',lv),
  magnet:(lv=perkLv('magnet'))=>perkEffectText('magnet',lv),
  armor:(lv=perkLv('armor'))=>perkEffectText('armor',lv),
  ult:(lv=perkLv('ult'))=>perkEffectText('ult',lv),
  lifesteal:(lv=perkLv('lifesteal'))=>perkEffectText('lifesteal',lv),
};

/* 限时增益：宝箱里的“增益宝箱”之一，拾取后立即生效，持续 dur 秒（dur 为 0 的是瞬发效果）。
   剩余秒数存在 game.buffs[id]；再次拾取只会刷新时长，不会叠加数值。效果在 pickups.js applyBuff / player.js / weapons.js / enemies.js 里读取 */
const TIMED_BUFFS = {
  shield: { name:'无敌光环', ico:'shield', dur:4,  color:'#8fe9ff', desc:'4 秒内免疫一切伤害，光环还会推开靠近的蚊子' },
  rage:   { name:'狂暴',     ico:'rage',   dur:8,  color:'#ff7a45', desc:'8 秒内伤害 +30%、攻速 +20%' },
  haste:  { name:'疾风',     ico:'move',   dur:8,  color:'#7dffb0', desc:'8 秒内移速 +30%，并立刻回满冲刺' },
  vacuum: { name:'磁暴',     ico:'magnet', dur:10, color:'#ffd54f', desc:'立刻吸走全图经验球，10 秒内拾取范围 ×2' },
  regen:  { name:'再生光环', ico:'regen',  dur:8,  color:'#8be08b', desc:'8 秒内每秒回复 3% 生命' },
  xp2:    { name:'双倍经验', ico:'xp2',    dur:20, color:'#7ec8ff', desc:'20 秒内经验球价值 ×2' },
  freeze: { name:'冰封全场', ico:'freeze', dur:0,  color:'#bfeaff', desc:'瞬间冻住画面内所有蚊子 3 秒（蚊王只减速）' },
  smite:  { name:'天罚',     ico:'smite',  dur:0,  color:'#ffe066', desc:'瞬间在蚊群中劈下 12 道落雷' },
};
const BUFF_IDS=Object.keys(TIMED_BUFFS);

/* 怪潮阵型：每关按进度依次触发的阵型（'a+b' 为同时触发）。全部带预警，可读、可躲 */
const TIDE_PLANS = [
  ['burst','pincer','wall','gapring','collapse'],
  ['pincer','wall','stampede','gapring','collapse'],
  ['burst','gapring','spiral','wall+stampede','collapse','pincer'],
  ['wall','gapring','stampede','spiral','collapse','pincer+wall'],
  ['gapring','spiral','wall','stampede','collapse','pincer','gapring+burst'],
  ['wall','collapse','stampede','spiral','pincer','gapring+wall','collapse+burst'],
  ['spiral','pincer','gapring','wall+stampede','collapse','spiral+burst','collapse','gapring+pincer'],
  ['stampede','gapring','collapse','spiral+wall','pincer','collapse+stampede','gapring+spiral','collapse+wall'],
];
const TIDE_NAMES = { burst:'集群突袭', pincer:'钳形夹击', wall:'蚊墙横扫', gapring:'缺口包围', collapse:'收缩包围', spiral:'螺旋涌入', stampede:'冲锋纵队' };

/* 审判形态随角色等级成长（等级没有上限，所以最后一档之后仍按等级线性加伤）：
   每档提升落雷数、半径、覆盖比例、单雷威力、对精英 / 蚊王的伤害上限，高档还会让被劈中的蚊子减速 */
const ULT_TIERS = [
  { lv:1,  name:'落雷',     n:14, R:125, reach:.42, maxR:520, mul:1,   elite:.55, king:.04,  slow:0,   slowT:0 },
  { lv:8,  name:'雷暴',     n:26, R:150, reach:.5,  maxR:520, mul:1,   elite:.55, king:.04,  slow:0,   slowT:0 },
  { lv:18, name:'天罚',     n:42, R:170, reach:.58, maxR:520, mul:1.2, elite:.7,  king:.05,  slow:.35, slowT:2 },
  { lv:30, name:'雷劫',     n:56, R:190, reach:.64, maxR:580, mul:1.5, elite:.85, king:.065, slow:.5,  slowT:2.5 },
  { lv:45, name:'雷狱',     n:70, R:210, reach:.7,  maxR:640, mul:1.9, elite:1,   king:.08,  slow:.6,  slowT:3 },
  { lv:62, name:'九霄神罚', n:84, R:230, reach:.76, maxR:700, mul:2.4, elite:1.2, king:.1,   slow:.7,  slowT:3.5 },
];

/* 场景机关：灭蚊灯诱集蚊群并持续电击、风扇吹走并削弱蚊群；在蓝色控制圈驻留即可启动。
   lamp：radius 诱集半径 · limit 同时诱集上限 · zapRadius 电击半径（只电击聚到灯边的蚊子）· base / perLevel 每次电击伤害 = (base + perLevel × 角色等级) × 伤害倍率 × 波次生命倍率；
   fan：length / halfWidth 风区 · force 推力（高于蚊子最高奔跑速度，逆风追不上）· base / perLevel 风区内每次的割伤，算法同上。 */
const FACILITY = {
  chunk:800, activeMargin:360, dwell:1,
  lamp:{radius:300, limit:24, zapRadius:130, duration:10, cooldown:12, base:3.2, perLevel:.28, tick:.5},
  fan:{length:400, halfWidth:110, force:330, duration:10, cooldown:11, base:1.2, perLevel:.1, tick:.5},
  lampChance:.5, fanChance:.4,
};

/* 场景障碍物：每个 800px 区块按「布局原型」确定性生成，分两类——
   solid 实心障碍：挡住主角与地面追击的蚊子（蚊子贴边绕行，被卡住超过 ghostAfter 秒会半透明振翅飞越 ghostTime 秒；阵型冲刺 sweep 与蚊王编队 cmd 不受地形影响），并挡住敌方远程弹；
   sticky 黏滞地带：只拖慢蚊子（×stickySlow），主角不受影响。主角的武器、弹道与范围技能不受地形影响。
   inset 保证障碍物与区块边界、世界边界留出的空隙；spawnClear 为出生点周围的空旷半径；
   scatterGap / groveGap / doorGap 为散布、树丛、墙体豁口的最小净空，全部大于主角直径 28px，保证地图永远连通。
   depthK 与方块风体素的纵向压缩 VOX.K 一致，实心障碍的判定矩形就是它在地面上的投影。 */
const OBSTACLE = { enabled:true, inset:60, spawnClear:380, facilityClear:110, scatterGap:110, groveGap:64, doorGap:130,
  depthK:.62, stickyAspect:18/28, enemyHit:.85, stickySlow:.5, ghostAfter:3, ghostTime:1.4,
  layouts:{ open:.1, scatter:.3, wall:.2, court:.1, grove:.15, pillars:.15 },
  patchChance:[.5,.2] };
/* shape：rect 用体素占地 w×d，circle 用体素半径 r；u 为每个体素的像素边长；
   role：wall 墙体（可首尾相接成墙 / 围院）· large 大件 · mid 中件 · small 小件 */
const OBSTACLE_KINDS = {
  wardrobe: { name:'衣柜',   shape:'rect',   w:28, d:12, u:4,   role:'wall' },
  bed:      { name:'大床',   shape:'rect',   w:30, d:48, u:3.4, role:'large' },
  box:      { name:'纸箱',   shape:'rect',   w:16, d:16, u:4.6, role:'small' },
  books:    { name:'书堆',   shape:'rect',   w:14, d:10, u:4.6, role:'small' },
  cabinet:  { name:'电视柜', shape:'rect',   w:30, d:12, u:4,   role:'wall' },
  sofa:     { name:'沙发',   shape:'rect',   w:40, d:22, u:3.6, role:'large' },
  table:    { name:'茶几',   shape:'rect',   w:24, d:16, u:4.4, role:'mid' },
  plant:    { name:'盆栽',   shape:'circle', r:5,        u:5.5, role:'small' },
  hedge:    { name:'树篱',   shape:'rect',   w:30, d:12, u:4,   role:'wall' },
  stone:    { name:'假山石', shape:'rect',   w:18, d:18, u:5,   role:'mid' },
  bench:    { name:'长椅',   shape:'rect',   w:24, d:12, u:4.4, role:'mid' },
  bush:     { name:'灌木',   shape:'rect',   w:26, d:22, u:3.6, role:'small' },
  log:      { name:'倒木',   shape:'rect',   w:36, d:12, u:4,   role:'wall' },
  stump:    { name:'树桩',   shape:'circle', r:6,        u:5,   role:'small' },
  tree:     { name:'大树',   shape:'circle', r:5,        u:5,   role:'large' },
  railing:  { name:'护栏',   shape:'rect',   w:30, d:12, u:4,   role:'wall' },
  ac:       { name:'空调机', shape:'rect',   w:28, d:16, u:4,   role:'mid' },
  crate:    { name:'木箱',   shape:'rect',   w:20, d:20, u:4.4, role:'small' },
  tank:     { name:'水塔',   shape:'circle', r:10,       u:4.5, role:'large' },
  brickwall:{ name:'砖墙',   shape:'rect',   w:30, d:12, u:4,   role:'wall' },
  pillar:   { name:'水泥柱', shape:'rect',   w:10, d:10, u:5,   role:'mid' },
  barrel:   { name:'油桶',   shape:'circle', r:8,        u:4.5, role:'small' },
  cumulus:  { name:'积云块', shape:'rect',   w:30, d:16, u:4.2, role:'wall' },
  rod:      { name:'避雷针', shape:'circle', r:5,        u:5.5, role:'small' },
  crystal:  { name:'雷晶',   shape:'rect',   w:12, d:12, u:5,   role:'mid' },
};
/* 黏滞地带：rx 为横向半径范围（像素），纵向按 depthK 压缩成椭圆 */
const STICKY_KINDS = {
  glue:   { name:'粘蚊胶',   rx:[90,140] },  spill: { name:'洒翻的饮料', rx:[100,150] },
  mud:    { name:'泥坑',     rx:[110,170] }, bog:   { name:'泥沼',       rx:[120,180] },
  mire:   { name:'腐叶泥潭', rx:[110,170] }, oil:   { name:'油污',       rx:[100,150] },
  sludge: { name:'污泥',     rx:[110,170] }, mist:  { name:'冷凝雾团',   rx:[120,180] },
};
const OBSTACLE_SCENES = {
  bedroom:{ solid:['wardrobe','bed','box','books'],      sticky:'glue' },
  living: { solid:['cabinet','sofa','table','plant'],    sticky:'spill' },
  yard:   { solid:['hedge','stone','bench','bush'],      sticky:'mud' },
  wetland:{ solid:['log','stone','stump','bush'],        sticky:'bog' },
  forest: { solid:['log','tree','stump','bush'],         sticky:'mire' },
  city:   { solid:['railing','ac','crate','tank'],       sticky:'oil' },
  sewer:  { solid:['brickwall','pillar','barrel','crate'], sticky:'sludge' },
  storm:  { solid:['cumulus','rod','crystal'],           sticky:'mist' },
};

/* 8 个关卡 = 8 位蚊王 = 8 个场景。每关：4 个计时阶段（大地图清蚊）→ 清屏 → 固定屏幕大小的蚊王格斗。
   pool 为各阶段新增蚊种；tides 为该关专属蚊潮（types=null 为百蚊混沌） */
const STAGES = [
  { scene:'bedroom', name:'卧室',     sub:'床底下的嗡嗡声',  boss:'crane',  waves:10, base:0x6b4328, line:0x3b2616, accent:0xd9a867,
    pool:[['culex','aedes'],['anopheles'],['toxin'],['bomber']],
    tides:[{name:'初夏蚊群',types:['culex','aedes'],count:24},{name:'疟蚊扩散潮',types:['anopheles','culex'],count:22},{name:'自爆警报潮',types:['bomber','bomber','culex'],count:22}] },
  { scene:'living',  name:'客厅',     sub:'沙发缝里的伏兵',  boss:'mother', waves:11, base:0x555b66, line:0x303640, accent:0x9aa0a8,
    pool:[['culex','aedes','anopheles'],['crane','bomber'],['blood','toxin'],['diver']],
    tides:[{name:'俯冲猎杀潮',types:['diver','aedes'],count:24},{name:'大蚊压境潮',types:['crane','culex','aedes'],count:20},{name:'自爆警报潮',types:['bomber','bomber','blood'],count:22}] },
  { scene:'yard',    name:'院子',     sub:'草丛里的毒雾',    boss:'toxin',  waves:12, base:0x315d3a, line:0x183924, accent:0x6fa34f,
    pool:[['toxin','culex','anopheles'],['bomber','splitter'],['virus','aedes'],['crane','mother']],
    tides:[{name:'毒雾潮',types:['toxin','toxin','anopheles'],count:26},{name:'病毒扩散潮',types:['virus','toxin','anopheles'],count:26},{name:'分裂繁殖潮',types:['splitter','mother','culex'],count:24}] },
  { scene:'wetland', name:'湿地',     sub:'水洼里的血腥味',  boss:'queen',  waves:14, base:0x245b63, line:0x12363d, accent:0x59a5a8,
    pool:[['blood','anopheles','culex'],['leech','aedes'],['mother','splitter'],['stealth','diver']],
    tides:[{name:'饱血潮',types:['blood','leech','culex'],count:22},{name:'吸血围猎潮',types:['leech','diver','aedes'],count:26},{name:'分裂繁殖潮',types:['splitter','mother','leech'],count:24}] },
  { scene:'forest',  name:'森林',     sub:'树影里的隐身者',  boss:'mutant', waves:15, base:0x263f2a, line:0x142419, accent:0x789c4a,
    pool:[['stealth','aedes','culex'],['caller','toxin'],['diver','virus'],['armored','splitter']],
    tides:[{name:'隐身突袭潮',types:['stealth','stealth','aedes'],count:26},{name:'鸣哨召集潮',types:['caller','diver','culex'],count:24},{name:'病毒扩散潮',types:['virus','toxin','stealth'],count:26}] },
  { scene:'city',    name:'城市天台', sub:'霓虹下的重甲军团', boss:'god',    waves:16, base:0x353848, line:0x1f2130, accent:0x7c70c8,
    pool:[['armored','jammer','culex'],['stealth','bomber'],['leech','caller'],['mother','virus','diver']],
    tides:[{name:'重甲推进潮',types:['armored','crane','jammer'],count:22},{name:'干扰风暴潮',types:['jammer','jammer','stealth'],count:26},{name:'自爆警报潮',types:['bomber','diver','caller'],count:28}] },
  { scene:'sewer',   name:'下水道',   sub:'污水里的瘟疫',    boss:'plague', waves:18, base:0x2c3a2a, line:0x141d14, accent:0x8fb23a,
    pool:[['virus','toxin','splitter'],['leech','caller'],['armored','mother'],['jammer','stealth','diver']],
    tides:[{name:'病毒扩散潮',types:['virus','virus','toxin'],count:30},{name:'分裂繁殖潮',types:['splitter','mother','caller'],count:28},{name:'百蚊混沌潮',types:null,count:44}] },
  { scene:'storm',   name:'雷暴云海', sub:'电闪雷鸣的最终战场',boss:'storm',  waves:19, base:0x24284a, line:0x151834, accent:0x9fc3ff,
    pool:[['diver','jammer','aedes'],['armored','stealth'],['bomber','caller','leech'],['mother','virus','crane']],
    tides:[{name:'俯冲猎杀潮',types:['diver','diver','aedes'],count:32},{name:'重甲推进潮',types:['armored','crane','jammer'],count:26},{name:'百蚊混沌潮',types:null,count:48}] },
];
const STAGE_COUNT = STAGES.length;

/* 调试：?waves=N 覆盖每关波数；?stage=N 在开始界面预选关卡；?obstacles=0 关闭场景障碍物 */
const URL_PARAMS = (()=>{ try{ return new URLSearchParams(location.search); }catch(error){ return {get:()=>null}; } })();
const WAVE_OVERRIDE = Number(URL_PARAMS.get('waves'))>0 ? Math.floor(Number(URL_PARAMS.get('waves'))) : 0;
if(URL_PARAMS.get('obstacles')==='0') OBSTACLE.enabled=false;

/* 波次：每关由固定数量的波组成，必须全部扛过才能见到蚊王。
   kind：normal 普通波 / tide 怪潮波（阵型）/ core 核心波（击杀核心蚊）/ final 决战波。
   每波先在 span 秒内按预算刷怪，刷完且场上只剩零星蚊子才算清除，随后进入喘息。 */
const WAVE = { introT:3, breakT:5.5, spanBase:27, spanPerWave:1.28, spanPerStage:1.6, leftover:.03, openingBurst:.23,
  heal:.12, rewardLevels:1, coreLevels:2, capBase:100, capPerWave:26, capMax:600,
  budgetBase:.44, budgetPerWave:.075, tideShare:.52, coreShare:.7, finalMul:1.42,
  /* 新武器只来自升级宝箱：新武器等级 = weaponLevelFor()，见 pickups.js */
  weaponLvBase:2, weaponLvPerLevel:.35, weaponLvPerStage:.4 };
/* 蚊子的常规奔跑速度上限：永远比主角慢，保证"能躲得掉"；俯冲 / 冲锋纵队这类有预警的突进另算 */
const ENEMY_RUN_MAX = 168;
/* 蚊王的追击速度上限：阶段、重生与久战加成叠起来也不会超过它，仍低于主角基础速度 200，保证追得上压力但躲得掉（冲撞 / 弹跳等带预警的技能位移另算） */
const BOSS_RUN_MAX = 170;
