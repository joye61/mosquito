/* 移动端入口：战斗脚本直接引用同级 prototype，输入、布局与 UI 独立实现。 */
import * as PIXI from 'pixi.js';
import './mobile.css';
import viewportSrc from './viewport.js?raw';
import runtimeSrc from './runtime.js?raw';
import utilsSrc from '../../prototype/js/utils.js?raw';
import configSrc from '../../prototype/js/config.js?raw';
import stateSrc from '../../prototype/js/state.js?raw';
import audioSrc from '../../prototype/js/audio.js?raw';
import inputSrc from './input.js?raw';
import effectsSrc from '../../prototype/js/effects.js?raw';
import worldSrc from '../../prototype/js/world.js?raw';
import obstaclesSrc from '../../prototype/js/obstacles.js?raw';
import environmentSrc from '../../prototype/js/environment.js?raw';
import weaponsSrc from '../../prototype/js/weapons.js?raw';
import weaponEntsSrc from '../../prototype/js/weapon_ents.js?raw';
import weaponUltSrc from '../../prototype/js/weapon_ult.js?raw';
import weaponUltElecSrc from '../../prototype/js/weapon_ult_elec.js?raw';
import weaponUltFireSrc from '../../prototype/js/weapon_ult_fire.js?raw';
import weaponUltNatureSrc from '../../prototype/js/weapon_ult_nature.js?raw';
import weaponUltSwarmSrc from '../../prototype/js/weapon_ult_swarm.js?raw';
import playerSrc from '../../prototype/js/player.js?raw';
import enemiesSrc from '../../prototype/js/enemies.js?raw';
import wavesSrc from '../../prototype/js/waves.js?raw';
import bossSrc from '../../prototype/js/boss.js?raw';
import stageSrc from '../../prototype/js/stage.js?raw';
import pickupsSrc from '../../prototype/js/pickups.js?raw';
import blocksSrc from '../../prototype/js/blocks.js?raw';
import visualsSrc from '../../prototype/js/visuals.js?raw';
import scenerySrc from '../../prototype/js/scenery.js?raw';
import iconsSrc from '../../prototype/js/icons.js?raw';
import drawEnemySrc from '../../prototype/js/draw_enemy.js?raw';
import drawBossSrc from '../../prototype/js/draw_boss.js?raw';
import drawPlayerSrc from '../../prototype/js/draw_player.js?raw';
import drawPickupsSrc from '../../prototype/js/draw_pickups.js?raw';
import renderSrc from '../../prototype/js/render.js?raw';
import renderWeaponsSrc from '../../prototype/js/render_weapons.js?raw';
import uiSrc from './ui.js?raw';
import gameSrc from '../../prototype/js/game.js?raw';

/* 加载顺序 = 依赖顺序，改动此数组等于改动整个项目的加载契约。 */
const LEGACY_SOURCES = [
  ['js/utils.js', utilsSrc],
  ['js/config.js', configSrc],
  ['src/viewport.js', viewportSrc],
  ['js/state.js', stateSrc],
  ['js/audio.js', audioSrc],
  ['src/input.js', inputSrc],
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
  ['src/ui.js', uiSrc],
  ['js/game.js', gameSrc],
  ['src/runtime.js', runtimeSrc],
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
     这个标记只表示所有经典脚本都已注入完毕，供 tools/smoke.mjs 判断启动进度。 */
  window.RUNTIME_READY = true;
}

/* js\audio.js 在脚本加载时就会初始化音效池并从 COMBAT_AUDIO 取全部音效数据，
   所以必须先等 index.html 里的 bank.js 加载完，再注入依赖它的游戏脚本。
   数据仓库加载失败时不要卡住游戏：audio.js 会在页面上提示音效无法播放，游戏本身照常运行。 */
await window.__COMBAT_AUDIO_READY__;
injectLegacyScripts(LEGACY_SOURCES);
