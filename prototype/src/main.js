/* 唯一的模块入口：把 PixiJS 与全部经典脚本装进运行时，然后启动游戏。
   下面的加载顺序就是依赖顺序（utils → config → … → game），因为 js\ 下的文件是
   “经典脚本 + 全局变量”的写法，互相直接引用全局名字。
   这里用 ?raw 拿到脚本原文、按顺序注入，保留原有的全局作用域语义：
   同一个名字只声明一次，先加载的文件先建立全局绑定，后加载的文件才能读到它。

   注意 assets\audio\combat\bank.js（全部音效数据）不在这里，它由 index.html 用普通
   <script src> 先加载：把它当模块交给开发服务器，重载页面时这个大模块会卡住，页面停在
   “引擎加载中…”。它只是数据，按静态资源加载更快也更稳；audio.js 通过全局 COMBAT_AUDIO 读它。

   tools\sim.cjs 与 tests\*.test.cjs 仍旧按文件名逐个读原文跑 vm，不受本文件影响。
   新增、删除或改名 js\ 下的脚本时，这里的 import 与 LEGACY_SOURCES 必须一起改，
   npm run check 会核对两者是否完整、顺序是否一致。 */
import * as PIXI from 'pixi.js';
import utilsSrc from '../js/utils.js?raw';
import configSrc from '../js/config.js?raw';
import stateSrc from '../js/state.js?raw';
import audioSrc from '../js/audio.js?raw';
import inputSrc from '../js/input.js?raw';
import effectsSrc from '../js/effects.js?raw';
import worldSrc from '../js/world.js?raw';
import obstaclesSrc from '../js/obstacles.js?raw';
import environmentSrc from '../js/environment.js?raw';
import weaponsSrc from '../js/weapons.js?raw';
import weaponEntsSrc from '../js/weapon_ents.js?raw';
import weaponUltSrc from '../js/weapon_ult.js?raw';
import weaponUltElecSrc from '../js/weapon_ult_elec.js?raw';
import weaponUltFireSrc from '../js/weapon_ult_fire.js?raw';
import weaponUltNatureSrc from '../js/weapon_ult_nature.js?raw';
import weaponUltSwarmSrc from '../js/weapon_ult_swarm.js?raw';
import playerSrc from '../js/player.js?raw';
import enemiesSrc from '../js/enemies.js?raw';
import wavesSrc from '../js/waves.js?raw';
import bossSrc from '../js/boss.js?raw';
import stageSrc from '../js/stage.js?raw';
import pickupsSrc from '../js/pickups.js?raw';
import blocksSrc from '../js/blocks.js?raw';
import visualsSrc from '../js/visuals.js?raw';
import scenerySrc from '../js/scenery.js?raw';
import iconsSrc from '../js/icons.js?raw';
import drawEnemySrc from '../js/draw_enemy.js?raw';
import drawBossSrc from '../js/draw_boss.js?raw';
import drawPlayerSrc from '../js/draw_player.js?raw';
import drawPickupsSrc from '../js/draw_pickups.js?raw';
import renderSrc from '../js/render.js?raw';
import renderWeaponsSrc from '../js/render_weapons.js?raw';
import uiSrc from '../js/ui.js?raw';
import gameSrc from '../js/game.js?raw';

/* 加载顺序 = 依赖顺序，改动此数组等于改动整个项目的加载契约。 */
const LEGACY_SOURCES = [
  ['js/utils.js', utilsSrc],
  ['js/config.js', configSrc],
  ['js/state.js', stateSrc],
  ['js/audio.js', audioSrc],
  ['js/input.js', inputSrc],
  ['js/effects.js', effectsSrc],
  ['js/world.js', worldSrc],
  ['js/obstacles.js', obstaclesSrc],
  ['js/environment.js', environmentSrc],
  ['js/weapons.js', weaponsSrc],
  ['js/weapon_ents.js', weaponEntsSrc],
  ['js/weapon_ult.js', weaponUltSrc],
  ['js/weapon_ult_elec.js', weaponUltElecSrc],
  ['js/weapon_ult_fire.js', weaponUltFireSrc],
  ['js/weapon_ult_nature.js', weaponUltNatureSrc],
  ['js/weapon_ult_swarm.js', weaponUltSwarmSrc],
  ['js/player.js', playerSrc],
  ['js/enemies.js', enemiesSrc],
  ['js/waves.js', wavesSrc],
  ['js/boss.js', bossSrc],
  ['js/stage.js', stageSrc],
  ['js/pickups.js', pickupsSrc],
  ['js/blocks.js', blocksSrc],
  ['js/visuals.js', visualsSrc],
  ['js/scenery.js', scenerySrc],
  ['js/icons.js', iconsSrc],
  ['js/draw_enemy.js', drawEnemySrc],
  ['js/draw_boss.js', drawBossSrc],
  ['js/draw_player.js', drawPlayerSrc],
  ['js/draw_pickups.js', drawPickupsSrc],
  ['js/render.js', renderSrc],
  ['js/render_weapons.js', renderWeaponsSrc],
  ['js/ui.js', uiSrc],
  ['js/game.js', gameSrc],
];

/* PixiJS 8 的 ESM 导出不挂到 window 上，而 js\ 下全部按全局 PIXI 使用，这里补上桥接。 */
window.PIXI = PIXI;

/* 注入脚本：textContent 按原文执行，等价于逐个 <script src>，
   但请求由 Vite 统一处理，图片与音频都从同一个本地服务器取回，不会再被跨域拦住。 */
function injectLegacyScripts(sources) {
  for (const [name, code] of sources) {
    if (typeof code !== 'string') {
      throw new Error('脚本原文加载失败：' + name + '（Vite 未按 ?raw 提供该文件）');
    }
    const script = document.createElement('script');
    script.dataset.legacySource = name;
    script.textContent = code;
    document.head.appendChild(script);
  }
  /* 脚本尾部自带 boot() 调用，渲染引擎的初始化是异步的。
     这个标记只表示所有经典脚本都已注入完毕，供 tools\smoke.js 判断启动进度。 */
  window.RUNTIME_READY = true;
}

/* js\audio.js 在脚本加载时就会初始化音效池并从 COMBAT_AUDIO 取全部音效数据，
   所以必须先等 index.html 里的 bank.js 加载完，再注入依赖它的游戏脚本。
   数据仓库加载失败时不要卡住游戏：audio.js 会在页面上提示音效无法播放，游戏本身照常运行。 */
await window.__COMBAT_AUDIO_READY__;
injectLegacyScripts(LEGACY_SOURCES);
