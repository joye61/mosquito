# 《蚊子滚开》电脑版原型

本目录（`prototype`）是《蚊子滚开》的电脑浏览器版可玩原型：PixiJS 8 + 原生 JavaScript，Vite 提供开发服务器与构建。当前版本包含 15 把无等级上限武器（9 段形态）与 10 种无层数上限的永久增益，HUD 左下角单行卡片区依次排列武器槽、冲刺 / 雷霆审判 / 武器大招按钮（R）与已获得增益（大号立体方块图标、等级与质变数），鼠标悬停（触屏点按）展开实际效果与下一次质变进度，右下角为小地图（与左下角图标区左右边距对称）。
设计文档见 [GDD](../GDD_蚊子滚开.md)（含方块风视觉规范）。游戏内**没有任何图片素材**：角色、道具、场景、技能、特效、粒子、图标与界面全部由代码生成，统一采用立体方块风。

## 电脑与手机版的关系

手机用户使用同级独立 Vite 工程 [prototype-mobile](../prototype-mobile/README.md)。两个工程各有自己的页面、输入与 HUD；本目录提供共享玩法、数值、音频和绘制源码，手机版直接引用，避免两套规则逐渐分歧。电脑入口不会自动跳转或承担手机版的页面兼容。

修改 `js/config.js`、世界、武器、敌人、宝箱、波次、蚊王或渲染规则时，需同时检查与构建两个工程。新增、删除或调整共享脚本加载顺序时，也要同步两个模块入口。手机只替换输入 / UI 并适配视口、暂停与生命周期；触屏读取详情会暂停，宝箱仍须走近拾取。手机单局内固定逻辑视口，旋转只改变呈现；不同屏幕比例使用同一套屏幕范围公式，不保证不同视口下的随机战果一致。

两端本地战绩独立，手机版记录键为 `mz_mobile_records_stages`；不跨端同步，也不提供局内存档。两个 `dist/` 都可以独立部署，手机版开发与构建时需要保留本目录源码。

## 运行环境

- Node.js `^20.19.0 || >=22.12.0`（Vite 7 的要求）。
- 首次运行先装依赖：`npm install`。

## 常用命令

| 命令 | 作用 |
|---|---|
| `npm run dev` | 启动开发服务器 <http://127.0.0.1:5173/>，改 JS 后刷新页面即可看到效果 |
| `npm run build` | 语法与入口检查 + 生产构建，产物在 `dist/`（由 Vite 处理模块、由插件复制运行时目录） |
| `npm run preview` | 本地预览 `dist/` 构建产物，地址 <http://127.0.0.1:4173/> |
| `npm run check` | 只做静态检查：`js/` 逐个语法检查，并核对入口是否完整、顺序一致 |
| `npm test` | 音频与玩法回归测试（Node 内置 test runner，不启动浏览器） |
| `npm run smoke` | 用本机 Chrome / Edge 无头打开页面：跑 10 秒游戏循环并留两张截图 |
| `node tools/shot.mjs` | 视觉调试：无头浏览器执行一段脚本后截图，例如 `node tools/shot.mjs --out tools/shots/a.png --script "resetGame(1);"`；脚本里可直接用 `PV`（见 `tools/preview-helpers.js`）：`PV.reset` 开局、`PV.enemy` / `PV.king` 摆怪、`PV.zoom` 放大相机、`PV.clean` 隐藏 HUD、`PV.step` 推进逻辑 |
| `npm run sim` | 无渲染平衡模拟，例如 `node tools/sim.cjs bots 60 3` |
| `node tools/bossbench.cjs botstages` | 蚊王耗时基准：熟练机器人（走位 / 大招 / 拾取）实测每关蚊王的真实击杀耗时；`botweapons N` 测指定关卡 15 把武器的击杀耗时差，`stages` / `weapons` 为站桩纯输出口径，`realfight [起 止]` 是蚊王血量校准主口径（打完波次记录真实状态再实测击杀，对齐 BOSS_TIME 目标） |
| `npm run export:chars` | 导出全部角色 4 倍图到根目录 `角色\`：主角 7 组动画逐帧（`角色\玩家\<动作>\`）、16 种蚊子各 2 帧（`角色\<蚊子名>\`）、虫卵与 8 位蚊王本体 + 茧（`角色\*.png`）；纯 Node 软件光栅化，无需浏览器，重跑会整体重建 `角色\` |

## 当前数值基线

- **升级宝箱**：每次升级仍刷 5 个宝箱；升级宝箱概率 `0.12`，连续 `5` 组未出则保底；新武器宝箱按「洗牌袋」（`drawNewWeaponId`）抽取，每把武器长期出现概率均等；新武器等级 `round(2 + 0.35 × (角色等级-1) + 0.4 × (关卡-1))`。
- **雷霆审判**：形态表 `ULT_TIERS`（Lv1 / 8 / 18 / 30 / 45 / 62 起共 6 档），落雷数 14 → 84、半径 125 → 230，单雷威力按档位 ×1 → ×2.4，并提高对精英 / 蚊王的伤害上限、附带命中减速。视觉随形态递进（`ULT_VK`：前摇光环 2→5 环、粒子 22→62、落雷闪电逐级变粗并分叉、焦痕与迸溅逐级加大，高形态才有慢动作与雷鸣低频层）。施放时主角进入「神威」形态（`draw_player.js`，进度 `PLAYER_VOX_ART.ultK`）：0.3 秒内放大到 ×1.42（`PLAYER_ULT_GROW`，仅画面，不改碰撞）、浑身渐变为金色并闪光、双臂高举过头、怒目束发（金发冲天发髻、飘带横飞、粗眉压眼），双手之间汇聚雷球，落雷后爆亮并拉出通天光柱；施放期间主角锁定正面对着屏幕——移动、冲刺与自动攻击都不转身（`tryUlt` 锁定，`game.js` 与 `playerVoxRenderDir` 跳过转向），胸前三层金色护盾环绕正面旋转并间歇白闪，把“审判期间无敌”写在正面；施放结束后双臂放下，约 0.55 秒内缩回原样、金光淡出。
- **入口页选择**：模式（闯关 / 蚊王挑战）+ 关卡（= 蚊王）+ 起手武器（15 选 1，默认方块弹）。`resetGame(关卡, 武器, 模式)`；起手等级 / 永久增益与跳关补偿一致（只补偿等级，不改所选武器）。蚊王挑战跳过全部波次直接进蚊王警报，蚊王与关卡里的完全一致，不发升级宝箱、不写闯关记录，结算页可原样再挑战。地址栏 `?mode=boss&stage=N&weapon=id` 可预选。
- **武器大招**：`WEAPON_ULT = { cd:30, thunderShare:0.65, unit:1.875, sec:[11,12,13,14,15.5,17,19,21,23] }`，按 R（或点击左下角武器大招图标）释放，固定 30 秒冷却，整个演出 6~9 秒，不无敌、不限制移动；视觉强度随形态缓慢递进且不遮挡视野（`WEAPON_ULT.vk` T1 .38 → T9 1.0 → `U.vk`，演员用 `wultN` 缩放数量，形态 1 约为形态 9 的 40%，形态 3 / 5 / 7 / 9 各自新增视觉元素）；震屏与雷霆审判同为“适中”档（大招期间 `shake` 幅度封顶 5.5 像素、间隔 ≥1.4 秒，持续震动折算后 ≤0.8 像素）；每只屏内蚊子平均承受 `sec[形态] × 1.875 × wBudget(武器等级) × 伤害倍率`（上限不超过雷霆审判平均伤害的 65%），精英 / 蚊王单次分别最多承受 40%→80% / 3.0%→7.4% 最大生命。全部视觉由立体方块拼成（公共绘制件见 `weapon_ult.js`：`wcube / wchain / wpillar / wcubeRing / wtile / wdebris / wslam`）。`node tools/wult.cjs [武器id]` 用一片高血量木桩校验实际伤害 ÷ 预算（应接近 ×1.00）与持续时间；`tools/wult-render.js` 是渲染冒烟页面脚本模板，`tools/png-ascii.cjs` 把截图转成字符画粗看，`node tools/wult-look.cjs 武器id:等级:秒数` 截图并量化“画面变化占比”（街机级强度：高潮应 ≥ 65%）。大招放出后固定在释放时的屏幕范围（世界锚定），不跟随主角。
- **场景机关**：`FACILITY = { lamp:{ radius:300, limit:24, zapRadius:130, duration:10, cooldown:12 }, fan:{ length:400, halfWidth:110, force:330, duration:10, cooldown:11 }, lampChance:0.5, fanChance:0.4 }`；灯与风扇的伤害随角色等级与波次成长。
- **跳关补偿**：`CATCHUP.level = [1,19,29,38,48,54,69,74]`、`CATCHUP.weapon = [1,8,10,13,15,22,32,34]`、`CATCHUP.perk = [0,20,29,36,41,55,107,112]`，并按 `perkShare` 分到攻击 / 攻速 / 范围 / 生命 / 暴击 / 护甲 / 移速 / 磁铁 / 雷能 / 汲血。
- **体型可读性**：普通蚊仅绘制半径 `e.vr` 经 `enemyBaseR` 软压缩（半径 >10 的部分只保留 50%），波次视觉增长上限由 8% 降到 4%；绘制体型的精英 ×1.1、巨大词缀 ×1.06、核心蚊 ×1.3（半径 ≤22）、母蚊吸血增长半径 ≤15；玩法半径 `e.r` 完全保留旧公式与倍率。蚊王 `BOSS_SCALE = 0.4`：仅身体绘制体积 `e.vr` 是旧设计的 40%，但碰撞 / 被命中 / 接触与所有攻击半径、预警宽度、射程及数值仍按 `e.r / e.ar` 原设计体型计算。
- **后期特效可读性**：普通武器绘制使用 `weaponVfxR / weaponVfxS / weaponVfxGlow`，大半径超过 64px 的部分只保留 38% 增长，视觉半径封顶约 150px、常规方块约 60px、光晕约 110px / alpha ≤0.2；真实攻击范围和预警轮廓不变。雷霆审判 84 道雷里只给 15 道完整特效，其余为短寿命细雷；武器大招 T9 主体缩到原来的约 50%~65%，按动态预算降细节。
- **敌人成长**：`BAL = { hpBase:2, rampHp:0.22, hpGrow:1.11, stageHp:1.8, stageExp:1.25, dmgBase:1.6, rampDmg:0.085, dmgGrow:1.048, stageDmg:0.2, xpGrow:0.05, xpBase:0.16 }`；第 5 关后再叠终盘压力表，提高普通怪血量、伤害与同屏上限。
- **波次节奏**：`WAVE = { capBase:100, capPerWave:26, capMax:600, budgetBase:0.44, budgetPerWave:0.075, openingBurst:0.23, tideShare:0.52, finalMul:1.42, breakT:5.5, heal:0.12 }`，终盘同屏上限仍锁在 `640` 以内。
- **蚊王公式**：HP 不再手填，而是由 `BOSS_NOMINAL_DPS × BOSS_TIME × 机制系数` 生成；当前 `BOSS_NOMINAL_DPS = [525,1700,1650,3000,23000,45000,136000,90000]`、`BOSS_TIME = [45,56,66,78,90,102,112,120]`，基础伤害 `BOSS_DMG = [21,31,47,65,117,156,188,221]`。名义 DPS 按真实击杀基准逐关校准（`node tools/bossbench.cjs realfight`），各关实测击杀时长对齐 BOSS_TIME 目标；血量沿关卡严格递增（每关 ≥ ×1.1），第 8 关保留相对宽裕的血量维持终局史诗感。
- **寒冰对蚊王**：蚊王免疫冻结 / 冰壳 / 碎冰链，但寒冰来源的伤害对蚊王保留 ×1.5（与校准木桩吃满冻结加成的口径一致），寒冰命中蚊王仍施加减速。
- **模拟工具**：`node tools/sim.cjs one <bot> <秒> <起始关> <武器> <seed>` 跑完整单局，`prog` 记录成长，`bench / calib` 使用 18 个采样等级（Lv1…Lv70）把每把武器对齐「预算曲线 × RISK_SHARE 风险系数」后校准 `WEAPON_K`（近身 / 短射程武器目标高于预算、全屏追踪与控场武器低于预算，各武器 9 段系数见 GDD 4.9.2）；受限环境（沙箱）下加 `INPROC=1` 环境变量走进程内测量。

**不要直接双击 `index.html`。** 页面加载的是 ES 模块，音频也要走 HTTP 取回，
用 `file://` 打开会被浏览器安全策略拦下（模块与本地资源跨域），必须通过上面两个服务器之一访问。

`npm run smoke` 默认测 `http://127.0.0.1:4173/`，也可以指定地址与截图位置：

```powershell
npm run preview                       # 另开一个终端
node tools/smoke.js http://127.0.0.1:4173/
node tools/smoke.js http://127.0.0.1:5173/      # 测开发服务器
```

## 目录结构

| 路径 | 说明 |
|---|---|
| `index.html` | 页面骨架、HUD 与全部 CSS；只引入一个模块入口 `src/main.js` |
| `src/main.js` | 唯一模块入口：装载 PixiJS 与全部经典脚本，负责全局 `PIXI` 桥接 |
| `js/` | 游戏逻辑与方块风渲染，29 个经典脚本（`'use strict'` + 全局变量），保持文档一直引用的路径 |
| `assets/` | 仅音频；游戏启动时由 Web Audio 一次性解码；音效数据仓库 `assets/audio/combat/bank.js` 包含全部游戏音效，会被内联进构建产物；`assets/audio/CREDITS.txt` 记录素材来源 |
| `tests/` | Node 回归测试 |
| `tools/` | `check.js` 静态检查、`smoke.js` 浏览器冒烟、`shot.mjs` 视觉调试截图、`sim.cjs` 平衡模拟、`bossbench.cjs` 蚊王耗时基准、`export_chars.mjs` 角色 4 倍图导出、`prepare-audio.py` 音频预处理、`audio/` 音效原始素材与清单（不进构建产物） |
| `dist/` | 构建产物（已忽略，可随时删除重建） |

## 为什么 `js/` 还是经典脚本

游戏逻辑按文件名顺序写成经典脚本、靠全局名字互相引用，这是刻意的：

- **测试与模拟能直接跑逻辑**：`tests/*.test.cjs` 和 `tools/sim.cjs` 用 `node:vm` 按文件名顺序加载
  `js/` 下的原文，注入伪造的 `window` / `document` / `PIXI`，于是可以在没有浏览器的情况下
  跑完整局战斗、批量跑机器人。改成 ESM 会让这套无头复用变得非常麻烦。
- **文档引用稳定**：GDD 大量以 `prototype\js\config.js` 这样的路径定位规则来源，
  文件不搬家，路径就不会失效。

`src/main.js` 用 `?raw` 拿到这些脚本的原文，按固定顺序插进页面执行，因此开发与构建都走 Vite，
而脚本本身仍然是“经典脚本”的语义。**加载顺序就是这个项目的契约**：

- 新增、删除或改名 `js/` 下的脚本时，必须同步改 `src/main.js` 的 import 与 `LEGACY_SOURCES` 数组；
- `npm run check` 会校验 `js/` 下的每个文件都被引入、没有多余项、import 顺序与数组一致，
  并检查 `index.html` 仍然先加载音频数据仓库、只留一个模块入口。

### 音频数据仓库 `bank.js`

`assets/audio/combat/bank.js` 是 base64 音效数据（全部游戏音效，含界面、脚步与通知音），**不走模块**，而是由 `index.html`
用普通 `<script>` 加载，`src/main.js` 等它的 `__COMBAT_AUDIO_READY__` 完成后再注入游戏脚本：

- 把它当模块交给开发服务器时，页面重载会卡在“引擎加载中…”；
- 数据仓库缺失不会卡住游戏，但 `js/audio.js` 会在页面上提示音效无法播放。

### 音效素材与更换流程

全部 51 条游戏音效中，50 条来自 [Mixkit 音效库](https://mixkit.co/free-sound-effects/)，适用
[Mixkit Sound Effects Free License](https://mixkit.co/license/#sfxFree)：允许用于商业与非商业游戏，
不得作为独立素材、模板或源文件再分发；敌人受击音 `enemy-hit` 来自 [Shapeforms Audio 免费音效库](https://shapeforms.itch.io/shapeforms-audio-free-sfx)（Hit and Punch Preview），
许可允许商业游戏使用与修改、无需署名，同样不得单独再分发或制作素材包。逐条编号、标题、来源及许可见 `assets/audio/CREDITS.txt`。
选择方向是轻快街机战斗：短促命中 / 击杀爆点、可区分的电火风技能声，以及清晰的拾取、升级、警报提示。
保留原素材音色，不统一增厚；频繁事件缩短尾音，脚步、拾取与循环底噪采用较低响度。

- `js/audio.js` 的 `SFX` 表把游戏事件映射到 `combat/*.wav` 变体，同一事件可挂多个变体随机播放；
- `tools/audio/manifest.json` 记录来源与许可（非 Mixkit 素材在条目内写明 `provider` / `license` / `author` / `url`）、每条素材的编号、标题、链接、裁切起点 / 时长、响度与是否循环；
- `tools/audio/sources/` 存放官方原始 WAV（`mixkit/`、`shapeforms/`），`tools/audio/prepared/` 是预处理后的单声道 44.1 kHz WAV（可用于试听）。
  这两个目录**不在 `assets/` 下，不会进入 `dist/`**，对外分享仓库时也不要带上；
- 重新下载：执行 `python tools\download-mixkit.py`，按清单下载 Mixkit 官方完整 WAV（不是试听 MP3；非 Mixkit 素材需手动放入 `sources/`），已有 WAV 会校验后复用，下载失败会明确报错。
- 更换或新增音效：更新 `manifest.json`，下载对应音频，再执行 `python tools\prepare-audio.py`。
  需自备 FFmpeg 或安装 `imageio-ffmpeg`；脚本只去除 30 Hz 以下直流 / 次声，按 RMS 调整响度、裁切、淡入淡出，
  并生成 `bank.js` 与 `CREDITS.txt`。最后同步 `SFX` 表并运行 `npm test`。

本机试听：执行 `python tools\build-audition.py`，然后在开发服务器下打开
`http://127.0.0.1:5173/tools/audio/audition.html`，可按事件 / 原标题筛选并逐条试听当前 51 条处理后的素材。
试听页、原始音频与预处理音频仅限本机，不进入构建产物，也不得作为素材包分享。

## 方块风渲染（代码即美术）

所有视觉元素都是方块，由 `js/` 下的绘制脚本在运行时生成：

| 脚本 | 内容 |
|---|---|
| `blocks.js` | 方块风套件：材质（stone / wood / metal / glass / slime / fire / spark / leaf / wool / bone）、方块画笔（把圆、线、多边形栅格化为方块）、体素模型烘焙（长方体列表 → 带深紫卡通轮廓、顶面倒角高光与侧面明暗的三面贴图） |
| `visuals.js` | 渲染器初始化、图层、精灵池、方块字 |
| `scenery.js` | 8 个场景的方块地面、体素装饰、灭蚊灯与风扇、地面印记 |
| `draw_enemy.js` / `draw_boss.js` / `draw_player.js` / `draw_pickups.js` | 蚊子 16 种、蚊王 8 位、主角、拾取物的体素模型与状态表现 |
| `icons.js` | 13×13 立体方块像素图标（武器 / 属性 / 杂项；倒角 + 挤出厚度 + 墨色轮廓，16 的整数倍画布），同时供 DOM 与画布使用 |
| `render.js` / `render_weapons.js` | 经验球、粒子、危险区、蚊王警报、屏幕层；15 把武器的技能特效、预警、冲刺与光环 |
| `weapon_ult.js` / `weapon_ult_elec.js` / `weapon_ult_fire.js` / `weapon_ult_nature.js` / `weapon_ult_swarm.js` | 武器大招：核心（冷却、命中事件、伤害预算、方块公共绘制件）与 15 把武器各自的整屏立体方块演出（逻辑与绘制同一个演员，随 9 形态质变），在 `renderScene` 里由 `drawWeaponUlt` 绘制 |

## 场景障碍物
 800px 区块确定性生成障碍物，规则与数据见 [GDD 9.2](../GDD_蚊子滚开.md)：

- js/config.js 的 `OBSTACLE` / `OBSTACLE_KINDS` / `STICKY_KINDS` / `OBSTACLE_SCENES` 是全部数据；js/obstacles.js 负责布局原型、碰撞与绕行；js/scenery.js 的 `SCENERY_OBSTACLE_BUILDERS` 是各物件的体素模型。
- 新增一种障碍物：在 `OBSTACLE_KINDS` 登记占地与角色（wall / large / mid / small），写进某个场景的 `OBSTACLE_SCENES`，再在 scenery.js 补一个同名体素模型（原点在占地中心，占地与 `w×d` 对齐）；

`npm test` 会核对每种物件都有模型。
- 实心障碍挡住主角、蚊子与敌方远程弹（蚊子只会在被卡住 3 秒后半透明飞越，或在阵型冲刺 / 蚊王编队时不受地形影响，均为有意设计）；黏滞地带只拖慢蚊子；蚊王战场内没有障碍物。地址栏加 `?obstacles=0` 可关闭全部障碍物用于对比。
- 辨识度：实心障碍始终不透明，带红色发光描边（外发光 + 内发光，不画实线）与泛红的判定范围底板；发光贴图由 `scenery.js` 的 `sceneryObstacleGlow` / `sceneryInnerRim` 按模型烘焙一次并缓存。调整颜色、发光范围与强度只改 `OBSTACLE_LOOK`。

## 构建做了什么

`npm run build` 先用 `tools/check.js` 做静态检查，再让 Vite 产出 `dist/`：

1. `index.html` 被处理成引用指纹化的 JS 主包，音频数据仓库仍由页面自己加载；
2. PixiJS 与全部经典脚本打进单文件主包（约 1.4 MB，gzip 约 430 KB）；
3. `js/` 与 `assets/` 按原 URL 结构复制进 `dist/`，运行时按 `assets/audio/...` 这样的相对路径直接访问，音频仓库也在其中。

`vite.config.mjs` 里的 `base` 是 `'./'`，所以 `dist/` 可以挂在任意子路径下；
`server.fs.allow` 只放开本工程目录，开发服务器不会把仓库其它内容暴露出去。
开发服务器只监听会热更新的文件（`index.html`、`src/`、`js/`），`WATCH_IGNORED` 排除了
`tools/audio`、`tools/shots`、`node_modules`、`dist`：这些目录有成百上千个小文件，
全量监听会把文件系统拖慢，并在 Windows 上持续抛 `EBUSY`。

## 关于 `--configLoader runner`

`dev` 与 `build` 命令都带了这个参数，原因是本工程路径含中文（`蚊子滚开`）：
Vite 默认的配置加载器会先把配置文件打包成 `.vite.config.mjs.<pid>.<uuid>.tmpdir` 这样的临时目录再导入，
而 Windows 上的文件监听器随后会去 `fs.watch` 这个正在写入的临时文件，抛 `EBUSY` 并直接终止整个进程
（开发服务器会毫无征兆地退出）。`runner` 加载器直接用 Node 加载配置、不产生临时文件，问题就消失了。
两条命令都不要删掉这个参数。
