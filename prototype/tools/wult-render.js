/* 武器大招渲染冒烟（页面脚本，配合 tools/shot.mjs --file 使用）：
   对 ID_LIST 里的每把武器、每个等级（LV_LIST）完整放一遍大招，沿途每 8 步渲染一次，统计大招自己用掉的方块数（预算 10500）、粒子数与渲染耗时。
   用法：把 ID_LIST / LV_LIST 换成真实数组写入临时文件，再 node tools/shot.mjs --out tools/_x.png --file 临时文件 --wait 100。
   软件渲染很慢：一次只跑 1~2 把武器，并给命令加超时（Start-Job + Wait-Job -Timeout）。 */
const out = [], ids = ID_LIST, lvs = LV_LIST, orig = drawWeaponUlt; window.__d = 0;
window.drawWeaponUlt = function () { const c = BLK.cells; orig(); window.__d = Math.max(window.__d, BLK.cells - c); };
for (const id of ids) for (const lv of lvs) {
  try {
    PV.reset(1, id); ownedWeapons[0].lv = lv; PV.calm(); game.phase = 'boss'; game.arena = null; game.spawnTimer = 1e9; game.swarmTimer = 1e9; game.tideAt = [];
    for (let i = 0; i < 150; i++) { const e = PV.enemy(['culex', 'aedes', 'anopheles', 'crane'][i % 4], rnd(-W / 2 + 30, W / 2 - 30), rnd(-H / 2 + 60, H / 2 - 40)); e.hp = e.maxhp = 1e9; }
    game.wultCd = 0; if (!tryWeaponUlt()) { out.push(id + lv + ' cast fail'); continue; }
    window.__d = 0; let steps = 0, maxPart = 0; const dt = 1 / 30, t0 = performance.now();
    while (game.wultCast && steps < 700) { update(dt); player.hp = player.maxhp; for (const e of enemies) e.spawnT = 0; if (steps % 8 === 0) { render(); maxPart = Math.max(maxPart, particles.length); } steps++; }
    out.push(id + ' T' + skillTier(lv) + ' sec=' + (steps * dt).toFixed(1) + ' ultCells=' + window.__d + ' maxParticles=' + maxPart + ' ms=' + Math.round(performance.now() - t0));
  } catch (err) { out.push(id + lv + ' ERROR ' + err.message + ' ' + (err.stack || '').split('\n').slice(0, 3).join('|')); }
}
return out.join('\n');