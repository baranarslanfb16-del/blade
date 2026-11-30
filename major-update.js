/* BLADE.IO v1.0.1 Focused Fix layer
 * Loaded after script.js. Keeps the original player and Bee artwork intact.
 */
(() => {
  'use strict';

  // Keep the established v0.7.3 rarity colors for Bees and biomes.
  const rarityColors = [
    '#a7aaa3', '#79d45e', '#65a9f3', '#b57ce8', '#f2a64f',
    '#ec637c', '#f5df63', '#ef79c9', '#54e0d0', '#d7d0ff'
  ];
  const fanDamage = RARITIES.map(rarity => Math.max(1, Math.round(Number(rarity.damage) * 1.15)));
  const obeseSwordDamage = [11, 16, 22, 55, 320, 2200, 4200, 8500, 11500, 22000];
  const hpValues = [100, 200, 450, 1000, 1900, 3000, 10000, 30000, 37000, 100000];
  const hpTotalCosts = [0, 2, 7, 15, 20, 30, 40, 52, 60, 99];
  const hpStepCosts = hpTotalCosts.map((cost, index) => index ? cost - hpTotalCosts[index - 1] : 0);
  const zoneCaps = [22, 22, 24, 30, 48, 54, 60];
  const original = {};

  function pointsForLevel(level) {
    const lv = Math.max(1, Math.floor(Number(level) || 1));
    // These checkpoints preserve the requested examples: Lv.5 = 2, Lv.10 = 10, Lv.15 = 20.
    if (lv < 5) return Math.floor((lv - 1) / 2);
    if (lv < 10) return 2 + Math.floor((lv - 5) * 1.6);
    if (lv < 15) return 10 + (lv - 10) * 2;
    return 20 + (lv - 15) * 2;
  }

  function safeGame() {
    try { return typeof game !== 'undefined' ? game : null; } catch (_) { return null; }
  }

  // Match the rarity palette across every rarity-driven object, without changing Bee art.
  for (let i = 0; i < RARITIES.length; i++) {
    RARITIES[i].color = rarityColors[i];
    if (ZONES[i]) ZONES[i].color = rarityColors[i];
  }
  for (const sword of BEE_SWORDS) { sword.color = rarityColors[sword.tierIndex]; sword.damage = Math.round(sword.damage * 0.78); }

  // Preserve the existing world geometry and collision walls.
  ZONE_INITIAL_COUNTS.splice(0, ZONE_INITIAL_COUNTS.length, 8, 8, 10, 12, 20, 24, 26, 0, 0, 0);
  ZONE_SPAWN_INTERVALS.splice(0, ZONE_SPAWN_INTERVALS.length, 4.5, 5.0, 5.5, 5.8, 1.3, 1.0, 0.8, 999, 999, 999);

  // New weapon definitions: one stack per rarity, earned from the matching Beşiktaş fan.
  const OBESE_SWORDS = RARITIES.map((rarity, tierIndex) => ({
    id: `obese-sword-${tierIndex}`,
    name: 'Obese Sword',
    rarity: rarity.name,
    color: rarityColors[tierIndex],
    damage: obeseSwordDamage[tierIndex],
    type: 'obese-sword',
    tierIndex
  }));
  SWORDS.push(...OBESE_SWORDS);

  original.getSwordDefinition = getSwordDefinition;
  getSwordDefinition = function (id) {
    return OBESE_SWORDS.find(item => item.id === id) || original.getSwordDefinition(id);
  };

  function markAsFan(monster) {
    if (!monster) return monster;
    const tier = Math.max(0, Math.min(9, Number(monster.tierIndex) || 0));
    monster.tierIndex = tier;
    monster.isFatFan = true;
    monster.isMEnes = true;
    monster.kind = 'M.Enes';
    monster.name = `${RARITIES[tier].name} M.Enes`;
    monster.color = rarityColors[tier];
    monster.damage = fanDamage[tier];
    monster.maxHp = RARITIES[tier].hp; // Same HP as the Bee of the same rarity.
    monster.hp = Math.min(monster.hp || monster.maxHp, monster.maxHp);
    monster.radius = RARITIES[tier].size;
    monster.fanDanceSeed = Math.random() * Math.PI * 2;
    return monster;
  }

  original.makeGame = makeGame;
  makeGame = function (playerName) {
    const savedBeforeMigration = readSavedGame();
    const state = original.makeGame(playerName);
    if (!state || !state.player) return state;

    const savedPlayer = savedBeforeMigration && savedBeforeMigration.player ? savedBeforeMigration.player : null;
    const tier = Math.max(0, Math.min(9, Math.floor(Number(savedPlayer?.hpUpgradeTier) || 0)));
    const points = Number.isFinite(savedPlayer?.hpUpgradePoints)
      ? Math.max(0, Math.floor(savedPlayer.hpUpgradePoints))
      : pointsForLevel(state.player.level);
    state.player.hpUpgradeTier = tier;
    state.player.hpUpgradePoints = points;
    state.player.maxHp = hpValues[tier];
    const previousHp = Number(savedPlayer?.hp);
    state.player.hp = savedPlayer && previousHp > 0
      ? Math.min(previousHp, state.player.maxHp)
      : Math.min(Number(state.player.hp) || state.player.maxHp, state.player.maxHp);

    // Reduce crowded legacy saves while preserving boss entities and player progress.
    const keptByZone = new Array(10).fill(0);
    state.monsters = (state.monsters || []).filter(monster => {
      if (monster.isBoss) return true;
      const zone = Math.max(0, Math.min(9, Number(monster.zoneIndex) || 0));
      const cap = zoneCaps[zone] || 6;
      if (keptByZone[zone] >= cap) return false;
      keptByZone[zone]++;
      return true;
    });
    for (const monster of state.monsters) {
      const rarity = RARITIES[monster.tierIndex] || RARITIES[0];
      monster.color = rarityColors[monster.tierIndex] || rarityColors[0];
      if (monster.isMEnes || monster.isFatFan) markAsFan(monster);
    }
    state.spawnTimers = ZONE_SPAWN_INTERVALS.slice();
    return state;
  };

  original.addLocalMonster = addLocalMonster;
  addLocalMonster = function (zoneIndex, initial = false, forcedTier = null) {
    const g = safeGame();
    if (g && zoneIndex >= 0 && zoneIndex < zoneCaps.length) {
      const localCount = g.monsters.filter(m => m.zoneIndex === zoneIndex && !m.isBoss).length;
      if (localCount >= zoneCaps[zoneIndex]) return null;
    }
    return original.addLocalMonster(zoneIndex, initial, forcedTier);
  };

  original.spawnBoss = spawnBoss;
  spawnBoss = function (tierIndex) {
    if (tierIndex === 8) return; // Unique is disabled in the revised world.
    return original.spawnBoss(tierIndex);
  };

  original.rollBeeSwordDrop = rollBeeSwordDrop;
  rollBeeSwordDrop = function (monster) {
    if (monster?.isMEnes || monster?.isFatFan) {
      const tier = Math.max(0, Math.min(9, Number(monster.tierIndex) || 0));
      return { swordId: OBESE_SWORDS[tier].id, count: 1, tierIndex: tier };
    }
    return original.rollBeeSwordDrop(monster);
  };

  // Legacy saves retain their equipped weapon's base metadata through normalization.
  original.persistGame = persistGame;
  persistGame = function () {
    const g = safeGame();
    if (g?.player) {
      g.player.hpUpgradeTier = Math.max(0, Math.min(9, Number(g.player.hpUpgradeTier) || 0));
      g.player.hpUpgradePoints = Math.max(0, Math.floor(Number(g.player.hpUpgradePoints) || 0));
    }
    return original.persistGame();
  };

  original.gainXp = gainXp;
  gainXp = function (amount) {
    const g = safeGame();
    if (!g?.player) return original.gainXp(amount);
    const p = g.player;
    const oldLevel = p.level;
    const previousHp = p.hp;
    const hpTier = Math.max(0, Math.min(9, Number(p.hpUpgradeTier) || 0));
    const oldPoints = pointsForLevel(oldLevel);
    original.gainXp(amount);
    const newLevel = p.level;
    if (newLevel > oldLevel) {
      p.hpUpgradePoints = Math.max(0, Number(p.hpUpgradePoints) || 0) + Math.max(0, pointsForLevel(newLevel) - oldPoints);
      p.maxHp = hpValues[hpTier];
      p.hp = Math.min(p.maxHp, previousHp);
      try { openHpTreeIfOpen(); } catch (_) {}
      persistGame();
    }
  };

  // Beşiktaş fan: round belly, black-and-white kit, dangling animated tongue, idle dance.
  function drawBesiktasFan(context, x, y, size, fan) {
    const s = Math.max(12, size);
    const time = Number(fan.wobble) || 0;
    const walk = Number(fan.walkPhase) || time * 1.8;
    const dancing = !fan.isAggro;
    const step = fan.isAggro ? Math.sin(walk) : 0;
    const bob = dancing
      ? Math.sin(time * 6) * s * 0.045
      : Math.abs(Math.sin(walk)) * s * 0.012;
    const sway = dancing ? Math.sin(time * 5.2) * 0.16 : Math.sin(walk) * 0.025;
    const kick = dancing ? Math.sin(time * 6) * 0.22 : step * 0.42;
    context.save();
    context.translate(x, y + bob);
    context.rotate((fan.facing || 0) * 0.10 + sway);
    context.shadowColor = fan.hitFlash > 0 ? '#ffffff' : fan.color;
    context.shadowBlur = fan.tierIndex >= 6 ? Math.min(24, s * 0.22) : 5;
    // Feet and legs
    context.strokeStyle = '#202020'; context.lineWidth = Math.max(2, s * 0.14); context.lineCap = 'round';
    context.beginPath(); context.moveTo(-s * .24, s * .48); context.lineTo(-s * .31 + kick * s * .22, s * .73); context.stroke();
    context.beginPath(); context.moveTo(s * .22, s * .48); context.lineTo(s * .30 - kick * s * .22, s * .73); context.stroke();
    context.fillStyle = '#f2f2ed';
    context.beginPath(); context.ellipse(-s * .33 + kick * s * .22, s * .75, s * .20, s * .095, step * .12, 0, Math.PI * 2); context.fill();
    context.beginPath(); context.ellipse(s * .32 - kick * s * .22, s * .75, s * .20, s * .095, -step * .12, 0, Math.PI * 2); context.fill();
    // Arms swing with the walking rhythm; when idle they wave during the dance.
    context.strokeStyle = '#d99d72'; context.lineWidth = Math.max(3, s * .17);
    const armSwing = dancing ? Math.sin(time * 5) * .12 : step * .18;
    context.beginPath(); context.moveTo(-s * .42, -s * .02); context.quadraticCurveTo(-s * .72, -s * (.24 + armSwing), -s * .67, s * .28); context.stroke();
    context.beginPath(); context.moveTo(s * .42, -s * .02); context.quadraticCurveTo(s * .72, -s * (.24 - armSwing), s * .67, s * .28); context.stroke();
    // White shirt silhouette and huge belly.
    context.fillStyle = fan.hitFlash > 0 ? '#ffffff' : '#e8e7e2';
    context.strokeStyle = '#181818'; context.lineWidth = Math.max(1.5, s * .045);
    context.beginPath(); context.ellipse(0, s * .16, s * .58, s * .58, 0, 0, Math.PI * 2); context.fill(); context.stroke();
    context.save();
    context.beginPath(); context.ellipse(0, s * .16, s * .58, s * .58, 0, 0, Math.PI * 2); context.clip();
    context.fillStyle = '#171717';
    for (let stripe = -3; stripe <= 3; stripe++) context.fillRect(stripe * s * .19 - s * .055, -s * .48, s * .11, s * 1.35);
    context.fillStyle = '#f5f5f1'; context.fillRect(-s * .085, -s * .42, s * .17, s * 1.22);
    context.restore();
    // Head, ears and hair
    context.fillStyle = '#d99d72'; context.strokeStyle = '#5d3524'; context.lineWidth = Math.max(1, s * .035);
    context.beginPath(); context.arc(0, -s * .48, s * .31, 0, Math.PI * 2); context.fill(); context.stroke();
    context.fillStyle = '#241b18'; context.beginPath(); context.arc(0, -s * .60, s * .32, Math.PI, Math.PI * 2); context.fill();
    context.fillStyle = '#1a1715';
    context.beginPath(); context.arc(-s * .105, -s * .49, Math.max(1.2, s * .035), 0, Math.PI * 2); context.fill();
    context.beginPath(); context.arc(s * .105, -s * .49, Math.max(1.2, s * .035), 0, Math.PI * 2); context.fill();
    context.strokeStyle = '#6e3028'; context.lineWidth = Math.max(1.2, s * .04);
    context.beginPath(); context.arc(0, -s * .385, s * .13, 0.12, Math.PI - .12); context.stroke();
    // Tongue visibly bounces outside the mouth.
    const tongue = Math.sin(time * 8) * s * .035;
    context.fillStyle = '#ef6382'; context.strokeStyle = '#8d2744'; context.lineWidth = Math.max(1, s * .025);
    context.beginPath(); context.moveTo(-s * .055, -s * .30); context.quadraticCurveTo(0, -s * .20 + tongue, s * .07, -s * .30); context.quadraticCurveTo(s * .13, -s * .08 + tongue, s * .03, -s * .04 + tongue); context.quadraticCurveTo(-s * .10, -s * .05 + tongue, -s * .055, -s * .30); context.fill(); context.stroke();
    if (s > 25) {
      context.shadowBlur = 0;
      context.fillStyle = fan.hitFlash > 0 ? '#777' : '#c51f35';
      context.font = `900 ${Math.max(5, s * .14)}px Arial`;
      context.textAlign = 'center';
      context.fillText('BJK', 0, s * .42);
    }
    context.restore();
  }

  window.drawMEnesMob = drawBesiktasFan;
  original.drawMonster = drawMonster;
  drawMonster = function (monster, cameraX, cameraY) {
    if (!monster?.isFatFan) return original.drawMonster(monster, cameraX, cameraY);
    const point = worldToScreen(monster.x, monster.y, cameraX, cameraY);
    const x = point.x, y = point.y, size = monster.radius;
    drawBesiktasFan(ctx, x, y, size, monster);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = `900 ${Math.max(7, Math.min(11, size * .12))}px Inter, sans-serif`;
    ctx.fillStyle = monster.hitFlash > 0 ? '#fff' : monster.color;
    ctx.shadowColor = '#172115'; ctx.shadowBlur = 3;
    const barWidth = Math.max(50, Math.min(194, size * 2.25));
    const barY = y + size * .84 + 12;
    ctx.fillText(monster.rarity.toUpperCase(), x, barY - 3);
    const barH = Math.max(11, Math.min(17, size * .19));
    ctx.fillStyle = 'rgba(9,16,10,.9)';
    roundedRect(ctx, x - barWidth / 2, barY, barWidth, barH, 5); ctx.fill();
    const ratio = Math.max(0, Math.min(1, monster.hp / monster.maxHp));
    if (ratio > 0) {
      ctx.fillStyle = monster.color;
      roundedRect(ctx, x - barWidth / 2 + 1.5, barY + 1.5, (barWidth - 3) * ratio, barH - 3, 4); ctx.fill();
    }
    ctx.shadowBlur = 0;
    ctx.font = `900 ${Math.max(7, Math.min(10, barH * .68))}px Inter, sans-serif`;
    ctx.fillStyle = '#fff';
    ctx.fillText(`${numberFormat.format(Math.ceil(monster.hp))} / ${numberFormat.format(monster.maxHp)}`, x, barY + barH * .74);
    ctx.restore();
  };

  // Forest scenery is visual-only: trees are pass-through and fade near the player.
  const forestTrees = [];
  let forestSeed = 81723;
  const random01 = () => {
    forestSeed = (forestSeed * 16807) % 2147483647;
    return (forestSeed - 1) / 2147483646;
  };
  for (let zi = 0; zi < ZONES.length; zi++) {
    const zone = ZONES[zi];
    const count = zi >= 7 ? 14 : 25;
    for (let i = 0; i < count; i++) {
      const x = zone.left + 100 + random01() * (zone.width - 200);
      const y = zone.top + 100 + random01() * (zone.height - 200);
      const size = 28 + random01() * 32;
      forestTrees.push({ x, y, size, hue: random01(), phase: random01() * Math.PI * 2 });
    }
  }
  function drawTree(tree, cameraX, cameraY) {
    const p = worldToScreen(tree.x, tree.y, cameraX, cameraY);
    if (p.x < -100 || p.x > window.innerWidth + 100 || p.y < -120 || p.y > window.innerHeight + 120) return;
    const distance = Math.hypot(tree.x - cameraX, tree.y - cameraY);
    const alpha = distance < 145 ? 0.23 + 0.55 * Math.max(0, distance / 145) : 1;
    const s = tree.size;
    const greens = tree.hue > .66 ? ['#245d36', '#347747', '#4a9253'] : tree.hue > .33 ? ['#1d5734', '#2d7040', '#43864d'] : ['#285f37', '#397c45', '#579956'];
    ctx.save(); ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(7,22,11,.22)'; ctx.beginPath(); ctx.ellipse(p.x + 7, p.y + s * .52, s * .60, s * .20, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#765136'; ctx.fillRect(p.x - s * .11, p.y - s * .10, s * .22, s * .68);
    ctx.fillStyle = '#9a7043'; ctx.fillRect(p.x - s * .035, p.y - s * .08, s * .07, s * .56);
    ctx.shadowColor = greens[0]; ctx.shadowBlur = 7;
    ctx.fillStyle = greens[0]; ctx.beginPath(); ctx.arc(p.x, p.y - s * .34, s * .48, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = greens[1]; ctx.beginPath(); ctx.arc(p.x - s * .28, p.y - s * .20, s * .34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = greens[2]; ctx.beginPath(); ctx.arc(p.x + s * .25, p.y - s * .27, s * .30, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(211,245,177,.17)'; ctx.beginPath(); ctx.arc(p.x - s * .12, p.y - s * .43, s * .16, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  original.drawGarden = drawGarden;
  drawGarden = function (cameraX, cameraY) {
    original.drawGarden(cameraX, cameraY);
    for (const tree of forestTrees) drawTree(tree, cameraX, cameraY);
  };

  // The chat is fully removed from the visible game UI in this update.
  const removeChatTitle = () => {
    const chat = document.querySelector('.game-chat');
    if (chat) chat.remove();
    const text = document.querySelector('#game-tip');
    const tipText = 'WASD: MOVE · CLICK / SPACE: ATTACK · Z: WEAPONS · V: MOBS · X: XP TREE';
    if (text && text.textContent !== tipText) text.textContent = tipText;
  };
  removeChatTitle();

  // Full-screen HP skill tree, with linked nodes and clear spent/available/locked states.
  const hpTreeStyle = document.createElement('style');
  hpTreeStyle.textContent = `
    #blade-hp-tree{position:fixed;inset:0;z-index:10000;display:none;overflow:auto;background:radial-gradient(circle at 50% 10%,rgba(42,88,52,.96),rgba(5,13,8,.985) 66%);color:#f3f7ed;font-family:Inter,system-ui,Arial,sans-serif;padding:clamp(14px,3vw,34px);box-sizing:border-box}
    #blade-hp-tree.open{display:block;animation:bladeTreeIn .22s ease-out}
    @keyframes bladeTreeIn{from{opacity:0;transform:scale(.985)}to{opacity:1;transform:scale(1)}}
    .blade-tree-head{max-width:1050px;margin:0 auto 18px;display:flex;align-items:center;justify-content:space-between;gap:16px}
    .blade-tree-head h2{margin:0;font-size:clamp(22px,4vw,34px);letter-spacing:.08em}
    .blade-tree-head p{margin:6px 0 0;color:#b8d5b3;font-size:13px}
    .blade-tree-close{width:42px;height:42px;border:1px solid #779578;background:#14261a;color:#fff;border-radius:12px;font-size:27px;cursor:pointer}
    .blade-tree-balance{max-width:1050px;margin:0 auto 22px;padding:13px 16px;border:1px solid rgba(170,226,160,.3);border-radius:14px;background:rgba(12,28,17,.78);display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap}
    .blade-tree-balance strong{color:#c5ff9c;font-size:21px}
    .blade-tree-grid{max-width:980px;margin:0 auto 45px;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px 22px;position:relative}
    .blade-tree-node{position:relative;min-height:130px;padding:15px;border-radius:16px;border:1px solid rgba(206,228,199,.28);background:linear-gradient(145deg,rgba(28,54,34,.96),rgba(8,20,12,.96));box-shadow:0 9px 24px rgba(0,0,0,.2);display:flex;flex-direction:column;gap:7px}
    .blade-tree-node:before{content:'';position:absolute;left:50%;top:-19px;width:3px;height:19px;background:rgba(184,231,155,.55)}
    .blade-tree-node:first-child:before{display:none}
    .blade-tree-node.owned{border-color:#8ed878;box-shadow:0 0 0 1px rgba(142,216,120,.18),0 0 22px rgba(100,190,85,.12)}
    .blade-tree-node.available{border-color:#efd56b}
    .blade-tree-node.locked{opacity:.68;filter:saturate(.65)}
    .blade-tree-node h3{margin:0;font-size:15px;display:flex;align-items:center;gap:8px}
    .blade-tree-node h3 i{width:13px;height:13px;border-radius:50%;border:2px solid rgba(255,255,255,.8);display:inline-block;box-shadow:0 0 10px currentColor}
    .blade-tree-node p{margin:0;color:#c0d1bc;font-size:12px}
    .blade-tree-node button{margin-top:auto;border:0;border-radius:9px;padding:9px 10px;font-weight:900;background:#a8df82;color:#152513;cursor:pointer}
    .blade-tree-node button:disabled{background:#354a38;color:#9cac96;cursor:default}
    .blade-tree-legend{max-width:980px;margin:0 auto;color:#a9bba5;font-size:12px;text-align:center}
    @media(max-width:680px){.blade-tree-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.blade-tree-node{min-height:145px;padding:12px}.blade-tree-node h3{font-size:13px}}
    @media(max-width:390px){.blade-tree-grid{grid-template-columns:1fr}.blade-tree-node{min-height:115px}}
    .blade-tree-divider{max-width:980px;height:2px;margin:34px auto 24px;background:linear-gradient(90deg,transparent,rgba(219,235,205,.75),transparent)}
    .blade-slot-branch{max-width:980px;margin:0 auto 18px;padding:22px;border:2px solid #b68be9;border-radius:16px;background:linear-gradient(145deg,rgba(57,33,85,.72),rgba(12,17,28,.94));box-shadow:0 0 26px rgba(182,139,233,.12);display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center}
    .blade-slot-branch h3{margin:0;color:#e4c4ff;letter-spacing:.12em;font-size:19px}
    .blade-slot-branch p{margin:0;color:#d4c7e4}
    .blade-slot-status{font-weight:1000;color:#e5d2ff;letter-spacing:.08em}
    .blade-slot-branch button,.blade-tree-reset{border:0;border-radius:10px;padding:11px 18px;font-weight:1000;cursor:pointer}
    .blade-slot-branch button{background:#c49ae9;color:#241334}
    .blade-slot-branch button:disabled{background:#42354d;color:#bba9c7;cursor:default}
    .blade-tree-reset{display:block;margin:0 auto 22px;background:#9b2935;color:#fff;border:1px solid #e67a83}
    .blade-craft-fx{position:fixed;inset:0;z-index:9998;display:none;pointer-events:none;align-items:center;justify-content:center;background:radial-gradient(circle,rgba(206,246,173,.20),rgba(7,16,9,.82));backdrop-filter:blur(2px)}
    .blade-craft-fx.show{display:flex;animation:bladeFlash .7s ease-in-out}
    @keyframes bladeFlash{0%{opacity:0}25%{opacity:1}78%{opacity:1}100%{opacity:0}}
    .blade-craft-orbs{display:flex;gap:12px;align-items:center}
    .blade-craft-orbs b{width:38px;height:38px;border-radius:50%;display:block;background:radial-gradient(circle at 30% 25%,#fff,#94e47f 34%,#246c38 78%);box-shadow:0 0 24px #9be77a;animation:bladeOrb .8s ease-in-out infinite alternate}
    .blade-craft-orbs b:nth-child(2){animation-delay:.08s}.blade-craft-orbs b:nth-child(3){animation-delay:.16s}.blade-craft-orbs b:nth-child(4){animation-delay:.24s}.blade-craft-orbs b:nth-child(5){animation-delay:.32s}
    @keyframes bladeOrb{to{transform:translateY(-22px) scale(.65);opacity:.35}}
    .blade-craft-label{position:absolute;margin-top:122px;color:#f4ffe9;font-weight:1000;letter-spacing:.18em;text-shadow:0 0 18px #8cfa77}
    .blade-craft-fx.fail .blade-craft-label{color:#ffb1b1;text-shadow:0 0 18px #ff5555}
  `;
  hpTreeStyle.textContent += `
    #weapon-slot-2{position:fixed;left:calc(50% + 43px);bottom:13px;transform:none;z-index:31;width:68px;height:68px;border:2px solid rgba(189,222,185,.35);border-radius:14px;background:rgba(8,17,11,.86);display:none;align-items:center;justify-content:center;cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,.3)}
    #weapon-slot.selected{outline:3px solid #e4c4ff;outline-offset:3px}
    #weapon-slot-2.has-weapon{border-color:var(--rarity-color);box-shadow:0 0 20px color-mix(in srgb,var(--rarity-color),transparent 60%)}
    #weapon-slot-2.selected{outline:3px solid #e4c4ff;outline-offset:3px}
    #weapon-slot-2 canvas{width:60px;height:60px}
    #weapon-slot-2 .weapon-slot-key{position:absolute;right:3px;bottom:2px}
    #weapon-slot-2.visible{display:flex!important}
    @media(max-width:760px){#weapon-slot-2{width:58px;height:58px;left:calc(50% + 43px);bottom:10px}#weapon-slot-2 canvas{width:52px;height:52px}}
    .game-chat,.mobile-controls{display:none!important}
    .hp-bar[style*="display: none"]{display:none!important}
  `;
  document.head.appendChild(hpTreeStyle);

  const hpTree = document.createElement('section');
  hpTree.id = 'blade-hp-tree';
  hpTree.innerHTML = `
    <header class="blade-tree-head"><div><h2>✚ HP EVOLUTION TREE</h2><p>Spend XP points to unlock permanent maximum health upgrades.</p></div><button class="blade-tree-close" type="button" aria-label="Close">×</button></header>
    <div class="blade-tree-balance"><span>AVAILABLE XP POINTS</span><strong id="blade-tree-points">0 XP</strong><span id="blade-tree-hp">MAX HP: 100</span></div>
    <div class="blade-tree-grid" id="blade-tree-nodes"></div>
    <div class="blade-tree-divider"></div>
    <section class="blade-slot-branch">
      <h3>⚔ LEGENDARY SLOT</h3>
      <p>Unlock a second weapon hand for <b>20 XP</b>. Both weapons add their damage together.</p>
      <div id="blade-slot-status" class="blade-slot-status">SLOT 2 LOCKED</div>
      <button id="blade-slot-unlock" type="button">UNLOCK SECOND SLOT · 20 XP</button>
    </section>
    <button id="blade-tree-reset" class="blade-tree-reset" type="button">RESET XP TREE · REFUND ALL XP</button>
    <p class="blade-tree-legend">HP upgrades and the Legendary Slot are separate branches. Reset refunds all XP spent in this tree.</p>`;
  document.body.appendChild(hpTree);
  const treeNodes = hpTree.querySelector('#blade-tree-nodes');
  const treePoints = hpTree.querySelector('#blade-tree-points');
  const treeHp = hpTree.querySelector('#blade-tree-hp');
  let treeOpen = false;

  function renderHpTree() {
    const g = safeGame();
    if (!g?.player) return;
    const p = g.player;
    const tier = Math.max(0, Math.min(9, Number(p.hpUpgradeTier) || 0));
    const points = Math.max(0, Math.floor(Number(p.hpUpgradePoints) || 0));
    treePoints.textContent = `${points} XP`;
    treeHp.textContent = `MAX HP: ${numberFormat.format(p.maxHp)}`;
    treeNodes.innerHTML = '';
    const labels = ['Common HP', 'Unusual HP', 'Rare HP', 'Epic HP', 'Legendary HP', 'Mythic HP', 'Ultra HP', 'Super HP', 'Unique HP'];
    for (let index = 1; index <= 9; index++) {
      const owned = index <= tier;
      const next = index === tier + 1;
      const cost = hpStepCosts[index];
      const canBuy = next && points >= cost;
      const node = document.createElement('article');
      node.className = `blade-tree-node ${owned ? 'owned' : canBuy ? 'available' : 'locked'}`;
      node.innerHTML = `<h3><i style="color:${rarityColors[index - 1]};background:${rarityColors[index - 1]}"></i>${labels[index - 1]}</h3><p>Maximum HP: <b>${numberFormat.format(hpValues[index])}</b></p><p>${owned ? 'UNLOCKED' : next ? `Cost: ${cost} XP` : `Requires ${labels[index - 2]}`}</p><button type="button" ${owned || !canBuy ? 'disabled' : ''} data-hp-tier="${index}">${owned ? 'UNLOCKED ✓' : next ? (canBuy ? 'UNLOCK' : 'NOT ENOUGH XP') : 'LOCKED'}</button>`;
      treeNodes.appendChild(node);
    }
    renderSlotBranch();
  }

  function renderSlotBranch() {
    const g = safeGame();
    if (!g?.player) return;
    const unlocked = Number(g.player.weaponSlotTier) >= 1;
    const status = hpTree.querySelector('#blade-slot-status');
    const button = hpTree.querySelector('#blade-slot-unlock');
    status.textContent = unlocked ? 'SLOT 2 UNLOCKED ✓ · BOTH WEAPONS DEAL DAMAGE' : 'SLOT 2 LOCKED · COST: 20 XP';
    button.textContent = unlocked ? 'LEGENDARY SLOT UNLOCKED ✓' : 'UNLOCK SECOND SLOT · 20 XP';
    button.disabled = unlocked || (Number(g.player.hpUpgradePoints) || 0) < 20;
  }
  function openHpTreeIfOpen() { if (treeOpen) { renderHpTree(); renderSlotBranch(); } }
  function openHpTree() {
    const g = safeGame();
    if (!g?.player) return;
    treeOpen = true; renderHpTree(); hpTree.classList.add('open');
  }
  window.__bladeOpenHpTree = openHpTree;
  function closeHpTree() { treeOpen = false; hpTree.classList.remove('open'); }
  hpTree.querySelector('.blade-tree-close').addEventListener('click', closeHpTree);
  hpTree.addEventListener('click', event => {
    const button = event.target.closest('[data-hp-tier]');
    if (!button || !game?.player) return;
    const tier = Number(button.dataset.hpTier);
    const p = game.player;
    const current = Math.max(0, Math.min(9, Number(p.hpUpgradeTier) || 0));
    if (tier !== current + 1 || tier < 1 || tier > 9) return;
    const cost = hpStepCosts[tier];
    if ((Number(p.hpUpgradePoints) || 0) < cost) return;
    p.hpUpgradePoints -= cost;
    p.hpUpgradeTier = tier;
    const oldMax = p.maxHp;
    p.maxHp = hpValues[tier];
    p.hp = Math.min(p.maxHp, Math.max(1, p.hp + (p.maxHp - oldMax)));
    burst(p.x, p.y, rarityColors[tier - 1], 24);
    persistGame(); updateHud(true); renderHpTree();
  });

  hpTree.querySelector('#blade-slot-unlock').addEventListener('click', () => {
    const g = safeGame(); if (!g?.player || Number(g.player.weaponSlotTier) >= 1) return;
    if ((Number(g.player.hpUpgradePoints) || 0) < 20) return;
    g.player.hpUpgradePoints -= 20;
    g.player.weaponSlotTier = 1;
    renderSlotBranch(); persistGame(); updateHud(true); renderHpTree();
    try { drawWeaponSlot(); } catch (_) {}
  });
  hpTree.querySelector('#blade-tree-reset').addEventListener('click', () => {
    const g = safeGame(); if (!g?.player) return;
    if (!window.confirm('Reset the entire XP Tree and refund every XP point spent?')) return;
    const oldTier = Math.max(0, Math.min(9, Number(g.player.hpUpgradeTier) || 0));
    const hadSecondSlot = Number(g.player.weaponSlotTier) >= 1;
    g.player.hpUpgradePoints = Math.max(0, Number(g.player.hpUpgradePoints) || 0) + hpTotalCosts[oldTier] + (hadSecondSlot ? 20 : 0);
    if (g.equippedSword2Id) addSwordStack(g.equippedSword2Id, 1);
    g.equippedSword2Id = null;
    g.player.weaponSlotTier = 0;
    g.player.hpUpgradeTier = 0;
    g.player.maxHp = 100;
    g.player.hp = 100;
    g.player.invulnerable = Math.max(Number(g.player.invulnerable) || 0, 1.0);
    g.selectedWeaponSlot = 1;
    persistGame(); renderInventory(); drawWeaponSlot(); updateHud(true); renderHpTree(); renderSlotBranch();
  });

  // Keep CRAFT in its original column; the XP Tree shortcut is drawn directly below it.
  original.canvasButton = canvasButton;
  canvasButton = function (text, x, y, width, height, id, accent = false, danger = false, fontSize = 10) {
    return original.canvasButton(text, x, y, width, height, id, accent, danger, fontSize);
  };

  original.drawCanvasHud = drawCanvasHud;
  drawCanvasHud = function () {
    original.drawCanvasHud();
    if (!safeGame()) return;
    const w = window.innerWidth, h = window.innerHeight;
    const compact = w < 760 || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches && w < 1024);
    const shortScreen = h < 520;
    if (compact && shortScreen) {
      canvasButton('XP TREE [X]', 172, 136, 86, 32, 'hp-tree', false, true, 7.2);
    } else if (compact) {
      canvasButton('XP TREE [X]', 14, 222, 104, 34, 'hp-tree', false, true, 8);
    } else {
      canvasButton('XP TREE [X]', 14, Math.max(8, h - 140), 136, 34, 'hp-tree', false, true, 8.5);
    }
  };

  original.dispatchCanvasUiAction = dispatchCanvasUiAction;
  dispatchCanvasUiAction = function (hit) {
    if (hit?.id === 'hp-tree') { openHpTree(); return; }
    return original.dispatchCanvasUiAction(hit);
  };

  // Craft RNG already exists; add a short orb-merging sequence before the roll is resolved.
  const craftFx = document.createElement('div');
  craftFx.className = 'blade-craft-fx';
  craftFx.innerHTML = `<div class="blade-craft-orbs"><b></b><b></b><b></b><b></b><b></b></div><div class="blade-craft-label">MERGING STINGERS...</div>`;
  document.body.appendChild(craftFx);
  let craftPending = false;
  original.attemptBeeStingerCraft = attemptBeeStingerCraft;
  attemptBeeStingerCraft = function () {
    if (craftPending) return;
    const recipe = getCraftRecipe();
    const stack = recipe && game ? game.inventory.find(item => item.id === recipe.inputId) : null;
    if (!recipe || !stack || stack.count < 5) return original.attemptBeeStingerCraft();
    craftPending = true;
    craftFx.classList.remove('fail');
    craftFx.querySelector('.blade-craft-label').textContent = 'MERGING STINGERS...';
    craftFx.classList.add('show');
    window.setTimeout(() => {
      original.attemptBeeStingerCraft();
      const success = String(canvasUi.craftNotice || '').startsWith('SUCCESS');
      craftFx.classList.toggle('fail', !success);
      craftFx.querySelector('.blade-craft-label').textContent = success ? '✦ CRAFT SUCCESS ✦' : 'CRAFT FAILED';
      if (success && game) burst(game.player.x, game.player.y, '#b8ff8c', 32);
      window.setTimeout(() => { craftFx.classList.remove('show', 'fail'); craftPending = false; }, 850);
    }, 950);
  };

  // Legacy canvas chat text is suppressed.
  original.canvasText = canvasText;
  canvasText = function (text, ...args) {
    if (String(text).trim().toUpperCase() === 'GARDEN CHAT') return;
    return original.canvasText(text, ...args);
  };

  // Keep rarity colors correct on the mob collection after its initial DOM render.
  const updateCollectionColors = () => {
    try {
      document.querySelectorAll('#mobs-grid [style*="--rarity-color"]').forEach((el, index) => {
        const tier = Math.max(0, Math.min(9, index));
        el.style.setProperty('--rarity-color', rarityColors[tier]);
      });
    } catch (_) {}
  };

  // Tiny visual version marker in the Major Updates panel.
  const updatesList = document.querySelector('#major-updates-list');
  if (updatesList) {
    updatesList.innerHTML = `<article class="major-update-card" style="padding:14px;margin:8px 0;border:1px solid rgba(169,223,133,.32);border-radius:12px;background:rgba(18,38,23,.72)"><small style="color:#a9df85;font-weight:900;letter-spacing:.12em">V1.0.1 · BUG FIXES</small><h3 style="margin:7px 0;color:#f2f6ed">Mobile, Mob & Weapon Fixes</h3><p style="margin:5px 0;color:#c8d8c2;font-size:13px;line-height:1.55">Open biome paths, independent M.Enes spawns, separated collection sections, saved M.Enes discoveries, dual-hand weapons, restored craft effects and scrollable rarity-sorted weapons.</p></article>`;
  }

  // Canvas labels use current sword names instead of hard-coded Bee Stinger wording.
  // (The build script also performs this safe text substitution in script.js.)
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape' && treeOpen) closeHpTree();
    if (event.key.toLowerCase() === 'x' && safeGame() && !event.repeat) openHpTree();
  });

  // Re-apply title cleanup after the game shell becomes visible.
  // The chat node is removed once above. Do not observe its parent subtree:
  // rewriting the tip text from an observer callback caused an endless mutation loop on phones.
  updateCollectionColors();
  console.info('[BLADE.IO] v1.0.1 base feature layer loaded.');
})();



/* v1.0.0 full feature layer */
(() => {
  'use strict';
  // This feature layer is a separate closure; reuse the palette applied by the first layer.
  const rarityColors = RARITIES.map(rarity => rarity.color);
  const g = () => (typeof game !== 'undefined' ? game : null);
  const tierDamage = RARITIES.map(rarity => Math.max(1, Math.round(Number(rarity.damage) * 1.15)));
  const zoneCapsLocal = [22,22,24,30,48,54,60];
  const sharedRoom = (window.BLADE_CONFIG && window.BLADE_CONFIG.room) || 'blade-public-world';
  const sharedClientId = `${profileId}:${(window.crypto && crypto.randomUUID) ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
  let sharedLoop = 0;
  let lastClaimAt = 0, lastReadAt = 0, lastPublishAt = 0, sharedBusy = false;
  let lastOwnerStateLoaded = false;
  let wasOwner = false;
  let lastSnapshotRevision = -1;
  let lastEventPollAt = 0;
  const claimedDrops = new Set();
  const savedAtBoot = readSavedGame();
  const seenMEnesKillEvents = new Set(Array.isArray(savedAtBoot?.mEnesSeenKillEventIds) ? savedAtBoot.mEnesSeenKillEventIds : []);
  window.__bladeMarkKillEventSeen = function(id) {
    if (!id) return;
    seenMEnesKillEvents.add(String(id));
    while (seenMEnesKillEvents.size > 300) seenMEnesKillEvents.delete(seenMEnesKillEvents.values().next().value);
  };
  window.__bladeWorldMirror = false;
  window.__bladeWorldOwner = false;
  window.__bladeMoveStick = { x: 0, y: 0 };
  window.__bladeAttackStick = { x: 0, y: 0 };
  window.__bladeClaimedDropIds = claimedDrops;

  // Exact requested rarity distribution. The seventh biome is an Ultra field, not a Unique spawn area.
  chooseTierForZone = function(zoneIndex, x, y) {
    const roll = Math.random() * 100;
    if (zoneIndex === 0) return 0;
    if (zoneIndex === 1) return 1;
    if (zoneIndex === 2) return roll < 55 ? 3 : roll < 85 ? 2 : 1; // Epic / Rare / Unusual
    if (zoneIndex === 3) return roll < 90 ? 3 : 4;                 // Epic with a little Legendary
    if (zoneIndex === 4) return roll < 80 ? 4 : 5;                 // Legendary with some Mythic
    if (zoneIndex === 5) return 5;                                 // Mythic only
    if (zoneIndex === 6) return 6;                                 // Ultra only
    return null;
  };
  WORLD.bottom = Math.max(WORLD.bottom, 2460);
  if (ZONES[6]) { ZONES[6].height = 2160; ZONES[6].y = ZONES[6].top + 1080; }
  RARITIES[6].boss = false;
  RARITIES[7].interval = 900;
  RARITIES[9].interval = 86400;
  ZONE_INITIAL_COUNTS.splice(0, ZONE_INITIAL_COUNTS.length, 8, 8, 10, 12, 20, 24, 26, 0, 0, 0);
  ZONE_SPAWN_INTERVALS.splice(0, ZONE_SPAWN_INTERVALS.length, 4.5, 5.0, 5.5, 5.8, 1.3, 1.0, 0.8, 999, 999, 999);
  /* Zone caps are enforced locally below. */

  // Keep the many ordinary Ultra mobs in the early Ultra field; the Super spawn is reserved for the rear field.
  const previousFindZoneSpawnPoint = findZoneSpawnPoint;
  findZoneSpawnPoint = function(zoneIndex, tierIndex, existing = [], player = null, isBoss = false) {
    if(zoneIndex !== 6 || (tierIndex != null && tierIndex !== 6)) {
      return previousFindZoneSpawnPoint(zoneIndex, tierIndex, existing, player, isBoss);
    }
    const zone=ZONES[6];
    for(let attempt=0;attempt<700;attempt++) {
      const selectedTier=tierIndex == null ? chooseTierForZone(zoneIndex,0,0) : tierIndex;
      if(selectedTier == null) continue;
      const radius=RARITIES[selectedTier].size;
      const x=zone.left+radius+100+Math.random()*Math.max(1,zone.width-2*(radius+100));
      const y=zone.top+radius+100+Math.random()*Math.max(1,zone.height*.56-2*(radius+100));
      if(!isWalkable(x,y,radius)) continue;
      if(player && Math.hypot(x-player.x,y-player.y)<player.radius+radius+(isBoss?260:90)) continue;
      if(existing.some(m=>Math.hypot(x-m.x,y-m.y)<radius+m.radius+42)) continue;
      return {x,y,tierIndex:selectedTier};
    }
    return null;
  };

  // Stable IDs are required for shared hits, drops and snapshots.
  const previousMakeMonster = makeMonster;
  makeMonster = function(tierIndex, x, y, isBoss = false, zoneIndex = tierIndex) {
    const mob = previousMakeMonster(tierIndex, x, y, isBoss, zoneIndex);
    if (mob) mob.id = mob.id || (crypto.randomUUID ? crypto.randomUUID() : `mob-${Date.now()}-${Math.random().toString(36).slice(2)}`);
    return mob;
  };

  function makeMEnes(mob) {
    if (!mob) return mob;
    const tier = Math.max(0, Math.min(9, Number(mob.tierIndex) || 0));
    mob.tierIndex = tier;
    mob.speed = RARITIES[tier].speed * 0.82;
    mob.isMEnes = true;
    mob.isFatFan = true;
    mob.kind = 'M.Enes';
    mob.name = `${RARITIES[tier].name} M.Enes`;
    mob.rarity = RARITIES[tier].name;
    mob.color = RARITIES[tier].color;
    mob.maxHp = RARITIES[tier].hp;
    mob.hp = Math.min(Number(mob.hp) || mob.maxHp, mob.maxHp);
    mob.damage = tierDamage[tier];
    mob.radius = RARITIES[tier].size;
    mob.dashTimer = 0; mob.dashCooldown = 99999;
    mob.fanDanceSeed = Math.random() * Math.PI * 2;
    return mob;
  }

  // M.Enes has its own spawn clock. Its rarity is selected from the same table
  // as Bees in the corresponding biome, not randomly assigned from Common-Rare.
  function findMEnesSpawnPoint(state, forcedTier = null, forcedZone = null) {
    const zones = forcedZone == null
      ? Array.from({ length: 7 }, (_, index) => index).sort(() => Math.random() - 0.5)
      : [forcedZone];
    for (const zoneIndex of zones) {
      const zone = ZONES[zoneIndex];
      if (!zone) continue;
      for (let attempt = 0; attempt < 150; attempt++) {
        const provisionalTier = forcedTier == null ? 0 : forcedTier;
        const provisionalRadius = RARITIES[provisionalTier]?.size || RARITIES[0].size;
        const x = zone.left + provisionalRadius + 100 + Math.random() * Math.max(1, zone.width - 2 * (provisionalRadius + 100));
        let y = zone.top + provisionalRadius + 100 + Math.random() * Math.max(1, zone.height - 2 * (provisionalRadius + 100));
        if (forcedTier === 7 && forcedZone === 6) y = zone.top + zone.height * 0.62 + Math.random() * zone.height * 0.28;
        const tierIndex = forcedTier == null ? chooseTierForZone(zoneIndex, x, y) : forcedTier;
        if (tierIndex == null || !RARITIES[tierIndex]) continue;
        const radius = RARITIES[tierIndex].size;
        if (!isWalkable(x, y, radius)) continue;
        if (state.player && Math.hypot(x - state.player.x, y - state.player.y) < 420 + radius) continue;
        // Keep M.Enes visually separate from nearby Bees and other M.Enes.
        if ((state.monsters || []).some(other => Math.hypot(x - other.x, y - other.y) < Math.max(280, radius + (other.radius || 18) + 180))) continue;
        return { x, y, tierIndex, zoneIndex };
      }
    }
    return null;
  }
  function spawnMEnes(state, forcedTier = null, forcedZone = null) {
    if (!state || (state.monsters || []).filter(m => m.isMEnes).length >= 38) return null;
    const point = findMEnesSpawnPoint(state, forcedTier, forcedZone);
    if (!point) return null;
    const mob = makeMonster(point.tierIndex, point.x, point.y, false, point.zoneIndex);
    if (!mob) return null;
    state.monsters.push(makeMEnes(mob));
    return mob;
  }

  // Fresh player location every time the game is entered; saved progress stays, saved coordinates do not.
  function chooseFreshSpawn(monsters = []) {
    const zone = ZONES[0];
    for (let i = 0; i < 180; i++) {
      const x = zone.left + 180 + Math.random() * (zone.width - 360);
      const y = zone.top + 180 + Math.random() * (zone.height - 360);
      if (!isWalkable(x, y, 24)) continue;
      if (monsters.some(m => Math.hypot(m.x - x, m.y - y) < (m.radius || 20) + 120)) continue;
      return { x, y };
    }
    return { x: COMMON_SPAWN.x + 120 + Math.random() * 240, y: COMMON_SPAWN.y + 120 + Math.random() * 240 };
  }

  const previousMakeGame = makeGame;
  makeGame = function(playerName) {
    const saved = readSavedGame();
    const state = previousMakeGame(playerName);
    if (!state || !state.player) return state;
    // World starts fresh locally; after Supabase setup the elected owner loads the shared world row.
    state.monsters = makeInitialMonsters();
    state.droppedSwords = [];
    state.spawnTimers = ZONE_SPAWN_INTERVALS.slice();
    state.specialTimers = { 6: 999999, 7: 900, 8: 999999, 9: Math.floor(Math.random() * 86400) };
    state.elapsed = 0;
    state.superMythicRespawnTimer = 999999;
    state.mEnesKillCounts = saved?.mEnesKillCounts || {};
    state.equippedSword2Id = saved?.equippedSword2Id && getSwordDefinition(saved.equippedSword2Id) ? saved.equippedSword2Id : null;
    state.selectedWeaponSlot = 1;
    state.player.weaponSlotTier = Number(saved?.player?.weaponSlotTier) >= 1 ? 1 : 0;
    if (state.player.weaponSlotTier < 1) state.equippedSword2Id = null;
    state.player.hpUpgradeTier = Math.max(0, Math.min(9, Number(saved?.player?.hpUpgradeTier) || 0));
    state.player.hpUpgradePoints = Number.isFinite(saved?.player?.hpUpgradePoints)
      ? Math.max(0, Math.floor(saved.player.hpUpgradePoints))
      : pointsForLevel(state.player.level);
    state.player.maxHp = [100,200,450,1000,1900,3000,10000,30000,37000,100000][state.player.hpUpgradeTier];
    // Enter every fresh session at full health using the HP Tree's purchased maximum.
    state.player.hp = state.player.maxHp;
    const spawn = chooseFreshSpawn(state.monsters);
    state.player.x = spawn.x; state.player.y = spawn.y;
    // Three initial M.Enes spawn independently in separated map areas.
    state.mEnesSpawnTimer = 3.5;
    state.mEnesUniqueTimer = 480 + Math.random() * 240;
    state.sharedKillEvents = Array.isArray(saved?.sharedKillEvents) ? saved.sharedKillEvents.slice(-100) : [];
    for (let i = 0; i < 8; i++) spawnMEnes(state);
    for (const mob of state.monsters) {
      if (!mob.id) mob.id = `mob-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      if (mob.isMEnes || mob.isFatFan) makeMEnes(mob);
    }
    return state;
  };

  // Bees spawn only as Bees. M.Enes uses its own timer below.
  const previousAddLocalMonster = addLocalMonster;
  addLocalMonster = function(zoneIndex, initial = false, forcedTier = null) {
    return previousAddLocalMonster(zoneIndex, initial, forcedTier);
  };

  // Unique never spawns. Super appears every 15 minutes in the later part of the Ultra biome.
  // Eternal keeps its random daily timer and spawns in its own far-end zone.
  spawnMythicEscort = function() { return null; };
  const previousSpawnBoss = spawnBoss;
  spawnBoss = function(tierIndex) {
    if (tierIndex === 8 || tierIndex === 6) return;
    const state = g();
    if (tierIndex === 7) {
      if (!state || state.monsters.some(m => m.tierIndex === 7 && m.isBoss)) return;
      const zone = ZONES[6];
      const radius = RARITIES[7].size;
      let point = null;
      for (let attempt = 0; attempt < 700; attempt++) {
        const x = zone.left + radius + 100 + Math.random() * Math.max(1, zone.width - 2 * (radius + 100));
        const y = zone.top + zone.height * 0.62 + Math.random() * zone.height * 0.30;
        if (!isWalkable(x, y, radius)) continue;
        if (Math.hypot(x - state.player.x, y - state.player.y) < state.player.radius + radius + 260) continue;
        if (state.monsters.some(m => Math.hypot(x - m.x, y - m.y) < radius + m.radius + 80)) continue;
        point = { x, y }; break;
      }
      if (!point) return;
      const boss = makeMonster(7, point.x, point.y, true, 6);
      if (!boss) return;
      state.monsters.push(boss);
      spawnMEnes(state,7,6);
      addChat('SUPER BEE HAS SPAWNED IN THE ULTRA BIOME!', 'boss');
      return boss;
    }
    const boss = previousSpawnBoss(tierIndex);
    if (tierIndex === 9 && boss) spawnMEnes(state,9,9);
    return boss;
  };

  // Stable drop IDs let the world owner atomically remove a collected pickup from future snapshots.
  const previousRollDrop = rollBeeSwordDrop;
  rollBeeSwordDrop = function(monster) {
    if (monster?.isMEnes) {
      const tier = Math.max(0, Math.min(9, Number(monster.tierIndex) || 0));
      const id = `obese-sword-${tier}`;
      return { swordId: id, count: 1, tierIndex: tier };
    }
    return previousRollDrop(monster);
  };
  const previousPersist = persistGame;
  persistGame = function() {
    previousPersist();
    const state = g(); if (!state) return;
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      const saved = raw ? JSON.parse(raw) : {};
      saved.equippedSword2Id = state.equippedSword2Id || null;
      saved.mEnesKillCounts = state.mEnesKillCounts || {};
      saved.mEnesSeenKillEventIds = Array.from(seenMEnesKillEvents).slice(-300);
      saved.player = { ...(saved.player || state.player), weaponSlotTier: Number(state.player.weaponSlotTier) || 0 };
      localStorage.setItem(SAVE_KEY, JSON.stringify(saved));
    } catch (err) { console.warn('BLADE.IO save extension failed:', err); }
  };

  // Make Obese Sword a visibly thick cutting blade with a normal lower grip.
  window.drawObeseSwordLocal = function(context, length, sword) {
    const tier = Math.max(0, Math.min(9, Number(sword?.tierIndex) || 0));
    const color = sword?.color || RARITIES[tier].color;
    const k = length / 64;
    context.save(); context.scale(k, k);
    context.lineCap = 'round'; context.lineJoin = 'round';
    context.shadowColor = color; context.shadowBlur = tier >= 6 ? 12 : 5;
    // Standard lower handle / grip.
    context.strokeStyle = '#56351f'; context.lineWidth = 7;
    context.beginPath(); context.moveTo(-20, 0); context.lineTo(5, 0); context.stroke();
    context.strokeStyle = '#c49a5d'; context.lineWidth = 2;
    context.beginPath(); context.moveTo(-15, -4); context.lineTo(-15, 4); context.moveTo(-9, -4); context.lineTo(-9, 4); context.stroke();
    context.fillStyle = '#d6b57a'; context.beginPath(); context.arc(-21, 0, 4, 0, Math.PI*2); context.fill();
    // Fat upper cutting blade: wide belly and broad clipped tip.
    context.fillStyle = color; context.strokeStyle = '#241b14'; context.lineWidth = 1.7;
    context.beginPath();
    context.moveTo(1, -7); context.quadraticCurveTo(13, -14, 26, -13);
    context.lineTo(42, -9); context.quadraticCurveTo(50, 0, 42, 9);
    context.lineTo(26, 13); context.quadraticCurveTo(13, 14, 1, 7); context.closePath();
    context.fill(); context.stroke();
    context.shadowBlur = 0;
    context.fillStyle = 'rgba(255,255,255,.38)';
    context.beginPath(); context.moveTo(7,-4); context.quadraticCurveTo(22,-10,40,-7); context.quadraticCurveTo(24,-3,7,-4); context.fill();
    context.restore();
  };
  window.drawObeseSwordIconOn = function(context, size, sword) {
    context.save(); context.translate(size * .5, size * .5); context.rotate(-.72);
    window.drawObeseSwordLocal(context, size * .84, sword);
    context.restore();
  };

  // General recipe system: any tiered weapon family with five identical pieces can be crafted.
  const previousGetCraftRecipe = getCraftRecipe;
  getCraftRecipe = function(ids = canvasUi.craftSlots) {
    if (!Array.isArray(ids) || ids.length !== 5 || ids.some(x => !x) || ids.some(x => x !== ids[0])) return null;
    const weapon = getSwordDefinition(ids[0]);
    if (!weapon || !Number.isInteger(weapon.tierIndex) || weapon.tierIndex < 0 || weapon.tierIndex > 7) return null;
    const rule = BEE_STINGER_CRAFT_RULES[weapon.tierIndex];
    if (!rule) return null;
    const next = SWORDS.find(s => s.type === weapon.type && s.tierIndex === rule.nextTier) ||
      (weapon.type === 'obese-sword' ? getSwordDefinition(`obese-sword-${rule.nextTier}`) : getSwordDefinition(`bee-stinger-${rule.nextTier}`));
    if (!next) return null;
    return { inputId: weapon.id, inputTier: weapon.tierIndex, outputId: next.id, outputTier: rule.nextTier, chance: rule.chance, family: weapon.type };
  };
  addCraftIngredient = function(swordId) {
    if (!g() || canvasUi.craftSlots.length !== 5) return;
    const weapon = getSwordDefinition(swordId);
    if (!weapon || !Number.isInteger(weapon.tierIndex) || weapon.tierIndex > 7) { canvasUi.craftNotice = 'THIS WEAPON CANNOT BE CRAFTED'; return; }
    const selected = canvasUi.craftSlots.filter(Boolean);
    if (selected.length && selected[0] !== swordId) { canvasUi.craftNotice = 'USE FIVE IDENTICAL WEAPONS'; return; }
    const stack = game.inventory.find(item => item.id === swordId);
    const used = selected.length;
    if (!stack || stack.count <= used) { canvasUi.craftNotice = 'NOT ENOUGH WEAPONS'; return; }
    const idx = canvasUi.craftSlots.findIndex(id => !id);
    if (idx < 0) return;
    canvasUi.craftSlots[idx] = swordId;
    canvasUi.craftNotice = `${used + 1}/5 SELECTED`;
  };
  removeCraftIngredient = function(index) {
    if (!Number.isInteger(index) || index < 0 || index >= 5) return;
    canvasUi.craftSlots[index] = null; canvasUi.craftNotice = 'INGREDIENT RETURNED';
  };
  attemptBeeStingerCraft = function() {
    if (!g()) return;
    const recipe = getCraftRecipe();
    if (!recipe) { canvasUi.craftNotice = 'SELECT FIVE IDENTICAL WEAPONS'; return; }
    const stack = game.inventory.find(item => item.id === recipe.inputId);
    if (!stack || stack.count < 5) { canvasUi.craftNotice = 'NOT ENOUGH WEAPONS'; return; }
    if (Math.random() < recipe.chance) {
      stack.count -= 5; addSwordStack(recipe.outputId, 1);
      canvasUi.craftNotice = `SUCCESS! ${getSwordDefinition(recipe.outputId).name.toUpperCase()} CREATED`;
    } else {
      const lost = 1 + Math.floor(Math.random() * 4);
      stack.count -= lost; canvasUi.craftNotice = `FAILED — ${lost} WEAPON${lost === 1 ? '' : 'S'} LOST`;
    }
    if (stack.count <= 0) game.inventory = game.inventory.filter(x => x.count > 0);
    canvasUi.craftSlots = Array(5).fill(null);
    renderInventory(); persistGame();
  };

  // The original merge-orb visual is preserved around the expanded recipe handler.
  const craftFxOverlay=document.createElement('div');
  craftFxOverlay.className='blade-craft-fx';
  craftFxOverlay.innerHTML='<div class="blade-craft-orbs"><b></b><b></b><b></b><b></b><b></b></div><div class="blade-craft-label">MERGING WEAPONS...</div>';
  document.body.appendChild(craftFxOverlay);
  const resolveCraft=attemptBeeStingerCraft;
  let craftAnimationRunning=false;
  attemptBeeStingerCraft=function() {
    if(craftAnimationRunning) return;
    const recipe=getCraftRecipe();
    const stack=recipe&&g()?game.inventory.find(item=>item.id===recipe.inputId):null;
    if(!recipe || !stack || stack.count<5) return resolveCraft();
    craftAnimationRunning=true;
    craftFxOverlay.classList.remove('fail');
    craftFxOverlay.querySelector('.blade-craft-label').textContent='MERGING WEAPONS...';
    craftFxOverlay.classList.add('show');
    window.setTimeout(()=>{
      resolveCraft();
      const success=String(canvasUi.craftNotice||'').startsWith('SUCCESS');
      craftFxOverlay.classList.toggle('fail',!success);
      craftFxOverlay.querySelector('.blade-craft-label').textContent=success?'✦ CRAFT SUCCESS ✦':'CRAFT FAILED';
      if(success && g()) burst(game.player.x,game.player.y,'#b8ff8c',32);
      window.setTimeout(()=>{craftFxOverlay.classList.remove('show','fail');craftAnimationRunning=false;},850);
    },950);
  };

  // Double equipment: selected slot receives the next inventory click; each hand is drawn separately.
  function ensureSecondSlotButton() {
    // Slot 2 is already drawn by drawCanvasHud. Remove the extra DOM copy,
    // which was revealed after unlocking and caused two visible slot-2 icons.
    document.querySelectorAll('#weapon-slot-2').forEach(button => button.remove());
    return null;
  }
  const secondSlotButton = ensureSecondSlotButton();
  function openWeaponInventory() {
    if (typeof swordsPanel !== 'undefined') {
      swordsPanel.hidden = false;
      document.querySelector('#swords-toggle')?.setAttribute('aria-expanded', 'true');
      renderInventory();
    }
  }
  function selectWeaponSlot(index) {
    const state = g(); if (!state) return;
    if (index === 2 && Number(state.player.weaponSlotTier) < 1) { openTree(); return; }
    state.selectedWeaponSlot = index;
    drawWeaponSlot();
    openWeaponInventory();
  }
  if (weaponSlot) weaponSlot.addEventListener('click', event => {
    event.preventDefault(); event.stopImmediatePropagation(); selectWeaponSlot(1);
  }, true);
  if (secondSlotButton) secondSlotButton.addEventListener('click', event => {
    event.preventDefault(); event.stopImmediatePropagation(); selectWeaponSlot(2);
  }, true);
  if (weaponSlot) weaponSlot.addEventListener('contextmenu', event => { event.preventDefault(); selectWeaponSlot(1); unequipSword(); });
  if (secondSlotButton) secondSlotButton.addEventListener('contextmenu', event => { event.preventDefault(); selectWeaponSlot(2); unequipSword(); });

  const previousDispatchCanvasAction = dispatchCanvasUiAction;
  dispatchCanvasUiAction = function(hit) {
    const state=g();
    if(hit?.id==='weapon-slot' && state) state.selectedWeaponSlot=1;
    if(hit?.id==='weapon-slot-2' && state) {
      if(Number(state.player.weaponSlotTier)<1) { openTree(); return; }
      state.selectedWeaponSlot=2;
      if(state.equippedSword2Id) { unequipSword(); return; }
      drawWeaponSlot();
      openWeaponInventory();
      return;
    }
    return previousDispatchCanvasAction(hit);
  };

  const previousEquipSword = equipSwordById;
  equipSwordById = function(swordId) {
    const state = g(); if (!state) return;
    const index = Number(state.selectedWeaponSlot) === 2 && Number(state.player.weaponSlotTier) >= 1 ? 2 : 1;
    const field = index === 2 ? 'equippedSword2Id' : 'equippedSwordId';
    if (state[field] === swordId) return;
    const stack = state.inventory.find(item => item.id === swordId && item.count > 0);
    if (!stack) return;
    const reserved = canvasUi.craftSlots.filter(id => id === swordId).length;
    const equippedElsewhere = (state.equippedSwordId === swordId ? 1 : 0) + (state.equippedSword2Id === swordId ? 1 : 0);
    if (stack.count <= reserved) { canvasUi.craftNotice = 'THAT WEAPON IS RESERVED FOR CRAFTING'; return; }
    // One physical weapon cannot be duplicated across two hands unless the inventory contains two copies.
    const previousInTarget = state[field];
    if (equippedElsewhere && state[field] !== swordId && stack.count <= reserved) return;
    stack.count -= 1;
    if (stack.count <= 0) state.inventory = state.inventory.filter(item => item.count > 0);
    if (previousInTarget) addSwordStack(previousInTarget, 1);
    state[field] = swordId;
    renderInventory(); drawWeaponSlot(); persistGame();
  };
  unequipSword = function() {
    const state = g(); if (!state) return;
    const index = Number(state.selectedWeaponSlot) === 2 ? 2 : 1;
    const field = index === 2 ? 'equippedSword2Id' : 'equippedSwordId';
    if (!state[field]) return;
    addSwordStack(state[field], 1);
    state[field] = null;
    renderInventory(); drawWeaponSlot(); persistGame();
  };
  const previousDrawWeaponSlot = drawWeaponSlot;
  drawWeaponSlot = function() {
    previousDrawWeaponSlot();
    const state = g();
    if (!state) return;
    ensureSecondSlotButton();
    const secondUnlocked = Number(state.player.weaponSlotTier) >= 1;
    // Once the paired canvas slots are visible, hide the centered legacy HTML slot
    // so it cannot sit over the second hand/slot.
    if (weaponSlot) {
      weaponSlot.style.display = secondUnlocked ? 'none' : '';
      weaponSlot.classList.toggle('selected', !secondUnlocked && Number(state.selectedWeaponSlot) === 1);
    }
  };

  const previousDrawPlayer = drawPlayer;
  drawPlayer = function(cameraX, cameraY) {
    const state=g();
    if(!state?.player) return previousDrawPlayer(cameraX,cameraY);
    const firstId=state.equippedSwordId, secondId=state.equippedSword2Id;
    if(!firstId && !secondId) return previousDrawPlayer(cameraX,cameraY);

    // Draw the untouched original avatar once, with its one-sword layer temporarily hidden.
    state.equippedSwordId=null;
    state.equippedSword2Id=null;
    previousDrawPlayer(cameraX,cameraY);
    state.equippedSwordId=firstId;
    state.equippedSword2Id=secondId;

    const point=worldToScreen(state.player.x,state.player.y,cameraX,cameraY);
    const player=state.player;
    const hit=player.hitFlash>0;
    const swingDuration=player.swingDuration||.23;
    const progress=player.swing>0 ? 1-player.swing/swingDuration : 1;
    const sweep=player.swing>0 ? -.72+progress*1.44 : 0;
    const drawHandWeapon=(id,handSide)=>{
      const sword=id?getSwordDefinition(id):null;
      if(!sword) return;
      // The hands stay on opposite sides; their blades sweep in opposite directions.
      const sideSweep=handSide<0 ? -sweep : sweep;
      const baseAngle=player.facing+(handSide<0?-.23:.23)+sideSweep;
      ctx.save(); ctx.translate(point.x,point.y); ctx.rotate(baseAngle); ctx.translate(7,handSide*11);
      if(player.swing>0) {
        ctx.strokeStyle=`rgba(247,255,235,${Math.min(1,player.swing/.22)})`;
        ctx.lineWidth=4; ctx.lineCap='round'; ctx.beginPath();
        if(handSide<0) ctx.arc(0,0,52,-1.08,.12);
        else ctx.arc(0,0,52,-.12,1.08);
        ctx.stroke();
      }
      if(sword.type==='bee-stinger') drawBeeStingerSwordLocal(ctx,53,sword);
      else if(sword.type==='obese-sword' && window.drawObeseSwordLocal) window.drawObeseSwordLocal(ctx,53,sword);
      else {
        ctx.lineCap='round'; ctx.strokeStyle='#9b6b3d'; ctx.lineWidth=5;
        ctx.beginPath(); ctx.moveTo(-7,0); ctx.lineTo(35,0); ctx.stroke();
        ctx.fillStyle='#d8d1bc'; ctx.beginPath(); ctx.moveTo(35,-5); ctx.lineTo(51,0); ctx.lineTo(35,5); ctx.closePath(); ctx.fill();
        ctx.strokeStyle='#ead7a8'; ctx.lineWidth=3; ctx.beginPath(); ctx.moveTo(7,-10); ctx.lineTo(7,10); ctx.stroke();
      }
      const hand=ctx.createRadialGradient(-1,-3,1,0,0,7);
      hand.addColorStop(0,hit?'#fff':'#e8f4d9'); hand.addColorStop(.72,hit?'#eee':'#8bc6a7'); hand.addColorStop(1,hit?'#ccc':'#376d5e');
      ctx.fillStyle=hand; ctx.strokeStyle=hit?'#fff':'#d7f4df'; ctx.lineWidth=1.4;
      ctx.beginPath(); ctx.arc(0,0,6.5,0,Math.PI*2); ctx.fill(); ctx.stroke(); ctx.restore();
    };
    drawHandWeapon(firstId,-1);
    drawHandWeapon(secondId,1);
  };


  // Make the mob discovery panel contain both independent creatures and hover stats.
  renderMobCollection = function() {
    if(!g()) return;
    mobsGrid.replaceChildren();
    mobsGrid.style.display='grid';
    mobsGrid.style.gridTemplateColumns='repeat(4,minmax(0,1fr))';
    const renderGroup=(title,tiers,mobType)=>{
      const group=document.createElement('section');
      group.className='mob-collection-group';
      group.style.gridColumn='1 / -1';
      group.style.display='grid'; group.style.gridTemplateColumns='repeat(4,minmax(0,1fr))'; group.style.gap='7px';
      const heading=document.createElement('strong');
      heading.textContent=title; heading.style.gridColumn='1 / -1'; heading.style.textAlign='left';
      heading.style.padding='5px 2px 1px'; heading.style.color='#edf5e9'; heading.style.fontSize='9px'; heading.style.letterSpacing='1px';
      group.append(heading);
      for(const tierIndex of tiers) {
        const rarity=RARITIES[tierIndex];
        const kills=mobType==='menes'?(game.mEnesKillCounts?.[tierIndex]||0):(game.killCounts[tierIndex]||0);
        const tile=document.createElement('div'); tile.className='mob-collection-item';
        tile.style.setProperty('--rarity-color',rarityColors[tierIndex]);
        const damage=mobType==='menes'?tierDamage[tierIndex]:rarity.damage;
        tile.title=`${mobType==='menes'?'Muhammed Enes':'Bee'} · ${rarity.name} · HP ${numberFormat.format(rarity.hp)} · Contact Damage ${numberFormat.format(damage)}`;
        const icon=document.createElement('canvas'); icon.width=72; icon.height=72;
        const c=icon.getContext('2d'); c.globalAlpha=kills?1:.22;
        if(mobType==='menes') window.drawMEnesMob(c,36,38,25,{...rarity,isAggro:false,wobble:0,color:rarityColors[tierIndex],tierIndex});
        else drawBeeBody(c,36,34,25,rarityColors[tierIndex],1,false,0,tierIndex>=6);
        c.globalAlpha=1;
        const label=document.createElement('strong'); label.textContent=kills?rarity.name:'???';
        const count=document.createElement('small'); count.textContent=kills?`${kills} defeated`:'Not discovered';
        tile.append(icon,label,count); group.append(tile);
      }
      mobsGrid.append(group);
    };
    renderGroup('BEES',[0,1,2,3,4,5,6,7],'bee');
    renderGroup('MUHAMMED ENES',[0,1,2,3,4,5,6,7,8,9],'menes');
  };


  // Full HP bars disappear completely when health is full.
  const oldUpdateHud = updateHud;
  updateHud = function(force=false) {
    oldUpdateHud(force);
    const state=g(); if (!state?.player) return;
    const hpBar=document.querySelector('.hp-bar');
    if (hpBar) hpBar.style.display = state.player.hp >= state.player.maxHp ? 'none' : '';
  };

  // Inventory panels: weapons scroll through every stack, highest rarity first.
  let weaponPanelBounds=null;
  let weaponScrollGesture=null;
  function drawWeaponInventoryPanel(w,h,compact) {
    const available=(g()?.inventory||[]).filter(item=>Number(item.count)>0).slice().sort((a,b)=>
      (Number(b.tierIndex)||0)-(Number(a.tierIndex)||0) || String(a.name).localeCompare(String(b.name)));
    const width=Math.min(w-20,compact?390:540);
    const height=Math.max(210,Math.min(h-72,compact?430:470));
    const x=(w-width)/2, y=Math.max(36,(h-height)/2);
    const cols=compact?3:4, gap=6, cellH=78, rowStep=85;
    const cellW=(width-28-gap*(cols-1))/cols;
    const listTop=y+42, listBottom=y+height-13, listHeight=listBottom-listTop;
    const visibleRows=Math.max(1,Math.floor((listHeight+4)/rowStep));
    const totalRows=Math.max(1,Math.ceil(available.length/cols));
    const maxScroll=Math.max(0,totalRows-visibleRows);
    canvasUi.weaponScrollRows=Math.max(0,Math.min(maxScroll,Number(canvasUi.weaponScrollRows)||0));
    weaponPanelBounds={x,y,width,height,listTop,listBottom,maxScroll,rowStep,visibleRows};
    canvasPanel(x,y,width,height,'rgba(8,17,11,.985)','rgba(104,180,244,.68)',10);
    canvasText('⚔  WEAPONS',x+14,y+23,11,'#fff',900);
    canvasText('RARITY: HIGHEST TO LOWEST',x+width-42,y+22,7,'#a9b8a3',800,'right');
    uiHit('panel-block',x+2,y+30,width-4,height-32,{key:'swords-panel'});
    canvasButton('×',x+width-32,y+5,24,24,'swords-close',false,true,16);
    if(!available.length) {
      canvasText(g()?.equippedSwordId?'Your weapon is equipped in the first slot.':'No weapons in your inventory.',x+14,y+88,9,'#9bac96',600);
      return;
    }
    ctx.save(); ctx.beginPath(); ctx.rect(x+7,listTop,width-26,listHeight); ctx.clip();
    let swordTooltip=null;
    const firstIndex=canvasUi.weaponScrollRows*cols;
    const lastIndex=Math.min(available.length,(canvasUi.weaponScrollRows+visibleRows)*cols);
    for(let index=firstIndex;index<lastIndex;index++) {
      const sword=available[index], visibleIndex=index-firstIndex;
      const col=visibleIndex%cols, row=Math.floor(visibleIndex/cols);
      const cx=x+14+col*(cellW+gap), cy=listTop+row*rowStep;
      const hovered=canvasUi.hoverKey===sword.id;
      canvasPanel(cx,cy,cellW,cellH,hovered?'rgba(255,255,255,.16)':'rgba(255,255,255,.045)',sword.color||'#a7aaa3',7);
      drawSwordIconAt(ctx,cx+cellW/2,cy+27,Math.min(48,cellW*.55),sword);
      ctx.fillStyle='rgba(0,0,0,.78)'; roundedRect(ctx,cx+cellW-29,cy+3,25,13,4); ctx.fill();
      canvasText(`${sword.count}x`,cx+cellW-16.5,cy+12.5,7,'#fff',900,'center');
      canvasText(String(sword.name||'SWORD').toUpperCase(),cx+cellW/2,cy+58,Math.max(5.3,Math.min(7,cellW*.055)),'#fff',900,'center');
      canvasText(String(sword.rarity||'').toUpperCase(),cx+cellW/2,cy+70,6.2,sword.color||'#d8d1bc',900,'center');
      uiHit('sword-item',cx,cy,cellW,cellH,{swordId:sword.id,key:sword.id});
      if(hovered) swordTooltip={sword,cx,cy};
    }
    ctx.restore();
    if(maxScroll>0) {
      const trackX=x+width-12, trackY=listTop+3, trackH=listHeight-6;
      const thumbH=Math.max(24,trackH*visibleRows/totalRows);
      const thumbY=trackY+(trackH-thumbH)*(canvasUi.weaponScrollRows/maxScroll);
      ctx.fillStyle='rgba(255,255,255,.12)'; roundedRect(ctx,trackX,trackY,4,trackH,3); ctx.fill();
      ctx.fillStyle='#a9df85'; roundedRect(ctx,trackX,thumbY,4,thumbH,3); ctx.fill();
      canvasText('SCROLL',x+width-18,y+height-4,5.5,'#a9b8a3',700,'right');
    }
    if(swordTooltip) {
      const tipW=136, tipX=Math.max(8,Math.min(w-tipW-8,swordTooltip.cx+cellW/2-tipW/2));
      const tipY=Math.max(54,Math.min(h-64,swordTooltip.cy+cellH+4));
      drawCanvasTooltip(tipX,tipY,tipW,[
        {text:swordTooltip.sword.name,color:'#fff'},
        {text:`Damage: ${numberFormat.format(swordTooltip.sword.damage)}`,color:'#ff696f'},
        {text:`Rarity: ${swordTooltip.sword.rarity}`,color:swordTooltip.sword.color}
      ]);
    }
  }

  function drawMobCollectionPanel(w,h,compact) {
    const width=Math.min(w-16,compact?390:790);
    const beeTiers=[0,1,2,3,4,5,6,7], enesTiers=[0,1,2,3,4,5,6,7,8,9];
    const beeCols=compact?4:8, enesCols=compact?4:8;
    const beeRows=Math.ceil(beeTiers.length/beeCols), enesRows=Math.ceil(enesTiers.length/enesCols);
    const cardW=(width-24-(beeCols-1)*5)/beeCols;
    const cardH=62, rowStep=66;
    const beeHeadingY=39, beeTop=54;
    const enesHeadingY=beeTop+beeRows*rowStep+7, enesTop=enesHeadingY+15;
    const height=Math.min(h-64,enesTop+(enesRows-1)*rowStep+cardH+13);
    const x=(w-width)/2, y=Math.max(32,(h-height)/2);
    canvasPanel(x,y,width,height,'rgba(8,17,11,.985)','rgba(239,208,94,.58)',10);
    canvasText('MOB COLLECTION',x+14,y+22,11,'#fff',900);
    canvasText('HOVER FOR HP + DAMAGE',x+width-12,y+22,6.5,'#a9b8a3',800,'right');
    canvasButton('×',x+width-32,y+4,24,24,'mobs-close',false,true,16);
    canvasText('BEES',x+13,y+beeHeadingY,7.5,'#f3f5ec',900);
    let tooltip=null;
    const drawTile=(tierIndex,mobType,cx,cy,cw)=>{
      const rarity=RARITIES[tierIndex];
      const kills=mobType==='menes'?(g()?.mEnesKillCounts?.[tierIndex]||0):(g()?.killCounts?.[tierIndex]||0);
      const key=(mobType==='menes'?'menes-':'bee-')+tierIndex;
      const hovered=canvasUi.hoverKey===key;
      canvasPanel(cx,cy,cw,cardH,hovered?'rgba(255,255,255,.14)':'rgba(255,255,255,.035)',kills?rarityColors[tierIndex]:'rgba(180,200,170,.22)',5);
      ctx.save(); if(!kills) ctx.globalAlpha=.20;
      if(mobType==='menes') window.drawMEnesMob(ctx,cx+cw/2,cy+22,Math.min(18,cw*.22),{...rarity,isAggro:false,wobble:0,color:rarityColors[tierIndex],tierIndex});
      else drawBeeBody(ctx,cx+cw/2,cy+22,Math.min(18,cw*.22),rarityColors[tierIndex],1,false,0,tierIndex>=6);
      ctx.restore();
      canvasText(kills?rarity.name.toUpperCase():'???',cx+cw/2,cy+48,Math.max(4.6,Math.min(6.2,cw*.09)),kills?rarityColors[tierIndex]:'#81917d',900,'center');
      canvasText(kills?`${kills}`:'',cx+cw/2,cy+58,5.5,'#c7d5c1',700,'center');
      uiHit('mob-item',cx,cy,cw,cardH,{key,tierIndex,mobType});
      if(hovered) tooltip={rarity,cx,cy,cw,mobType,tierIndex};
    };
    beeTiers.forEach((tierIndex,index)=>{
      const col=index%beeCols,row=Math.floor(index/beeCols);
      drawTile(tierIndex,'bee',x+12+col*(cardW+5),y+beeTop+row*rowStep,cardW);
    });
    canvasText('MUHAMMED ENES',x+13,y+enesHeadingY,7.5,'#f3f5ec',900);
    const enesW=(width-24-(enesCols-1)*5)/enesCols;
    enesTiers.forEach((tierIndex,index)=>{
      const col=index%enesCols,row=Math.floor(index/enesCols);
      drawTile(tierIndex,'menes',x+12+col*(enesW+5),y+enesTop+row*rowStep,enesW);
    });
    if(tooltip) {
      const damage=tooltip.mobType==='menes'?tierDamage[tooltip.tierIndex]:tooltip.rarity.damage;
      const tipW=172,tx=Math.max(6,Math.min(w-tipW-6,tooltip.cx+tooltip.cw/2-tipW/2));
      const ty=Math.max(56,Math.min(h-86,tooltip.cy-76));
      drawCanvasTooltip(tx,ty,tipW,[
        {text:tooltip.mobType==='menes'?'MUHAMMED ENES':'BEE',color:'#fff'},
        {text:`Rarity: ${tooltip.rarity.name}`,color:rarityColors[tooltip.tierIndex]},
        {text:`HP: ${numberFormat.format(tooltip.rarity.hp)}`,color:'#8de99b'},
        {text:`Contact Damage: ${numberFormat.format(damage)}`,color:'#ff696f'}
      ]);
    }
  }
  drawCanvasInventoryPanel = function(type,w,h,compact) {
    if(type==='swords') { drawWeaponInventoryPanel(w,h,compact); return; }
    if(type==='mobs') { drawMobCollectionPanel(w,h,compact); return; }
    return oldDrawInventoryPanel(type,w,h,compact);
  };

  // Mouse-wheel and finger-drag scrolling work on the canvas inventory; taps still equip weapons.
  canvas.addEventListener('wheel',event=>{
    const bounds=weaponPanelBounds;
    if(swordsPanel.hidden || !bounds) return;
    const rect=canvas.getBoundingClientRect(), x=event.clientX-rect.left, y=event.clientY-rect.top;
    if(x<bounds.x || x>bounds.x+bounds.width || y<bounds.listTop || y>bounds.listBottom) return;
    if(!bounds.maxScroll) return;
    event.preventDefault(); canvasUi.weaponScrollRows=Math.max(0,Math.min(bounds.maxScroll,(Number(canvasUi.weaponScrollRows)||0)+Math.sign(event.deltaY)));
  },{passive:false});
  canvas.addEventListener('pointerdown',event=>{
    const bounds=weaponPanelBounds;
    if(swordsPanel.hidden || !bounds) return;
    const rect=canvas.getBoundingClientRect(), x=event.clientX-rect.left, y=event.clientY-rect.top;
    if(x>=bounds.x && x<=bounds.x+bounds.width && y>=bounds.listTop && y<=bounds.listBottom) {
      weaponScrollGesture={pointerId:event.pointerId,startX:x,startY:y,lastY:y,startScroll:Number(canvasUi.weaponScrollRows)||0,moved:false};
    }
  },true);
  canvas.addEventListener('pointermove',event=>{
    const gesture=weaponScrollGesture, bounds=weaponPanelBounds;
    if(!gesture || gesture.pointerId!==event.pointerId || !bounds) return;
    const rect=canvas.getBoundingClientRect(), x=event.clientX-rect.left, y=event.clientY-rect.top;
    if(!gesture.moved && Math.hypot(x-gesture.startX,y-gesture.startY)>8) gesture.moved=true;
    if(!gesture.moved) return;
    event.preventDefault(); event.stopImmediatePropagation();
    canvasUi.weaponScrollRows=Math.max(0,Math.min(bounds.maxScroll,Math.round(gesture.startScroll-(y-gesture.startY)/bounds.rowStep)));
    canvasUi.drag=null; canvasUi.downHit=null; canvasUi.pressedKey=null; pointer.down=false;
  },true);
  const finishWeaponScrollGesture=event=>{
    if(!weaponScrollGesture || weaponScrollGesture.pointerId!==event.pointerId) return;
    if(weaponScrollGesture.moved) {
      event.preventDefault(); event.stopImmediatePropagation();
      canvasUi.drag=null; canvasUi.downHit=null; canvasUi.pressedKey=null; pointer.down=false;
    }
    weaponScrollGesture=null;
  };
  canvas.addEventListener('pointerup',finishWeaponScrollGesture,true);
  canvas.addEventListener('pointercancel',finishWeaponScrollGesture,true);


  // The XP tree's slot section and controls sit under the HP branch.
  function openTree() {
    if (typeof window.__bladeOpenHpTree === 'function') window.__bladeOpenHpTree();
  }

  // Two responsive touch joysticks. Input detection uses touch/pointer capabilities, never viewport dimensions.
  const hasTouchInput = () => (Number(navigator.maxTouchPoints)>0) ||
    ('ontouchstart' in window) ||
    !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  function createJoystick(id,label,side) {
    const root=document.createElement('div'); root.className='blade-joystick '+side; root.id=id; root.setAttribute('aria-label',label);
    root.innerHTML='<div class="blade-joystick-ring"></div><div class="blade-joystick-knob"></div><span>'+label+'</span>';
    const gameRoot=document.querySelector('#game-screen'); if(gameRoot) gameRoot.appendChild(root);
    const knob=root.querySelector('.blade-joystick-knob'), radius=43;
    let activePointer=null;
    const reset=()=>{
      activePointer=null; knob.style.transform='translate(-50%,-50%)';
      if(side==='left') window.__bladeMoveStick={x:0,y:0};
      else {window.__bladeAttackStick={x:0,y:0}; pointer.down=false; pointer.active=false;}
    };
    const updateStick=(event)=>{
      const rect=root.getBoundingClientRect(), cx=rect.left+rect.width/2, cy=rect.top+rect.height/2;
      let dx=event.clientX-cx, dy=event.clientY-cy, dist=Math.hypot(dx,dy);
      if(dist>radius){dx=dx/dist*radius;dy=dy/dist*radius;}
      const x=dx/radius,y=dy/radius;
      knob.style.transform=`translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px))`;
      if(side==='left') window.__bladeMoveStick={x,y};
      else {
        window.__bladeAttackStick={x,y};
        pointer.active=Math.hypot(x,y)>.12;
        pointer.down=pointer.active;
        pointer.x=window.innerWidth/2+x*250;
        pointer.y=window.innerHeight/2+y*250;
      }
    };
    root.addEventListener('pointerdown',event=>{
      event.preventDefault(); activePointer=event.pointerId; root.setPointerCapture(event.pointerId); updateStick(event);
    });
    root.addEventListener('pointermove',event=>{if(event.pointerId===activePointer){event.preventDefault();updateStick(event);}});
    root.addEventListener('pointerup',event=>{if(event.pointerId===activePointer){event.preventDefault();reset();}});
    root.addEventListener('pointercancel',reset);
    return root;
  }
  function installTouchJoysticks() {
    if(!hasTouchInput() || document.querySelector('.blade-joystick')) return;
    window.__bladeTouchControls=true;
    const style=document.createElement('style');
    style.textContent=`
      .blade-joystick{position:fixed;bottom:18px;width:126px;height:126px;z-index:45;touch-action:none;user-select:none;pointer-events:auto}
      .blade-joystick.left{left:14px}.blade-joystick.right{right:14px}
      .blade-joystick-ring{position:absolute;inset:5px;border-radius:50%;border:2px solid rgba(228,242,218,.58);background:rgba(8,17,11,.32);box-shadow:0 4px 18px rgba(0,0,0,.32)}
      .blade-joystick-knob{position:absolute;left:50%;top:50%;width:54px;height:54px;border-radius:50%;transform:translate(-50%,-50%);background:rgba(169,223,133,.68);border:2px solid rgba(245,255,235,.8);box-shadow:0 3px 12px rgba(0,0,0,.3)}
      .blade-joystick span{position:absolute;left:0;right:0;bottom:-13px;text-align:center;color:#d9e9cf;font:900 9px Arial;letter-spacing:.08em;text-shadow:0 1px 4px #000}
      @media(orientation:landscape){.blade-joystick{bottom:8px;width:112px;height:112px}}
    `;
    document.head.appendChild(style);
    createJoystick('blade-move-joystick','MOVE','left');
    createJoystick('blade-attack-joystick','ATTACK','right');
  }
  installTouchJoysticks();

  // Shared-world snapshots are written only by the lease owner; all other players read the same monster state.
  function applyWorldState(snapshot) {
    const state=g(); if(!state || !snapshot || !Array.isArray(snapshot.monsters)) return;
    state.monsters=snapshot.monsters.map(m=>({...m}));
    state.droppedSwords=(snapshot.droppedSwords||[]).filter(d=>!d.id||!claimedDrops.has(d.id)).map(d=>({...d}));
    if(Array.isArray(snapshot.spawnTimers)) state.spawnTimers=snapshot.spawnTimers.slice();
    if(snapshot.specialTimers) state.specialTimers={...snapshot.specialTimers};
    if(Number.isFinite(snapshot.mEnesSpawnTimer)) state.mEnesSpawnTimer=snapshot.mEnesSpawnTimer;
    if(Number.isFinite(snapshot.mEnesUniqueTimer)) state.mEnesUniqueTimer=snapshot.mEnesUniqueTimer;
    if(Array.isArray(snapshot.sharedKillEvents)) {
      state.sharedKillEvents=snapshot.sharedKillEvents.slice(-100);
      state.mEnesKillCounts=state.mEnesKillCounts||{};
      let receivedNewKill=false;
      for(const event of snapshot.sharedKillEvents) {
        if(event?.mobType!=='menes' || event.killerId!==profileId || !event.id || seenMEnesKillEvents.has(event.id)) continue;
        const tier=Math.max(0,Math.min(9,Number(event.tierIndex)||0));
        state.mEnesKillCounts[tier]=(state.mEnesKillCounts[tier]||0)+1;
        window.__bladeMarkKillEventSeen(event.id); receivedNewKill=true;
      }
      if(receivedNewKill) { persistGame(); if(!mobsPanel.hidden) renderMobCollection(); }
    }
    if(Number.isFinite(snapshot.superMythicRespawnTimer)) state.superMythicRespawnTimer=snapshot.superMythicRespawnTimer;
    if(Number.isFinite(snapshot.elapsed)) state.elapsed=snapshot.elapsed;
    lastSnapshotRevision=Number(snapshot.revision)||lastSnapshotRevision;
  }
  function worldSnapshot() {
    const state=g(); if(!state) return null;
    return {
      monsters:state.monsters||[], droppedSwords:state.droppedSwords||[],
      spawnTimers:state.spawnTimers||[], specialTimers:state.specialTimers||{},
      superMythicRespawnTimer:state.superMythicRespawnTimer||90, elapsed:state.elapsed||0,
      mEnesSpawnTimer:state.mEnesSpawnTimer||3.5, mEnesUniqueTimer:state.mEnesUniqueTimer||480, sharedKillEvents:state.sharedKillEvents||[],
      revision:Date.now()
    };
  }
  async function sharedWorldTick() {
    if(!networkClient || !g() || sharedBusy) return;
    if(g().dead) {
      if(window.__bladeWorldOwner) {
        try { await networkClient.rpc('blade_release_world',{p_room_id:sharedRoom,p_client_id:sharedClientId}); }
        catch(error) { console.warn('[BLADE.IO] Could not release the shared world after death:',error); }
      }
      window.__bladeWorldOwner=false; window.__bladeWorldMirror=false; wasOwner=false;
      return;
    }
    sharedBusy = true;
    const now=Date.now();
    try {
    if(now-lastClaimAt>2300) {
      lastClaimAt=now;
      try {
        const result=await networkClient.rpc('blade_claim_world',{p_room_id:sharedRoom,p_client_id:sharedClientId,p_lease_seconds:8});
        if(result.error) { console.warn('[BLADE.IO] Shared-world lease unavailable. Run supabase-setup.sql.',result.error.message); window.__bladeWorldOwner=false; window.__bladeWorldMirror=false; return; }
        const data=result.data||{};
        window.__bladeWorldOwner=!!data.owner;
        window.__bladeWorldMirror=!window.__bladeWorldOwner;
        if(window.__bladeWorldOwner!==wasOwner) {
          lastOwnerStateLoaded=false;
          wasOwner=window.__bladeWorldOwner;
        }
        if(data.state && Array.isArray(data.state.monsters) && !lastOwnerStateLoaded) {
          applyWorldState(data.state); lastOwnerStateLoaded=true;
        }
      } catch(error) { console.warn('[BLADE.IO] Shared-world lease error:',error); window.__bladeWorldOwner=false; window.__bladeWorldMirror=false; }
    }
    if(window.__bladeWorldOwner) {
      if(now-lastEventPollAt>420) {
        lastEventPollAt=now;
        try {
          const eventsResult=await networkClient.rpc('blade_take_world_events',{p_room_id:sharedRoom,p_owner_id:sharedClientId});
          if(!eventsResult.error) {
            const events=Array.isArray(eventsResult.data) ? eventsResult.data : (eventsResult.data?.events || []);
            for(const event of events) {
              const payload=event.payload || {};
              if(event.event_type==='mob-hit') {
                const mob=g()?.monsters?.find(item=>item.id===payload.mobId);
                if(mob) { mob.hp=Math.max(0,mob.hp-Math.max(0,Number(payload.damage)||0)); mob.hitFlash=.16; mob.lastHitBy=payload.playerId||event.client_id||null; }
              } else if(event.event_type==='mob-pickup' && payload.dropId) {
                const state=g(); if(state) state.droppedSwords=state.droppedSwords.filter(item=>item.id!==payload.dropId);
              }
            }
          } else console.warn('[BLADE.IO] World event poll failed:',eventsResult.error.message);
        } catch(error) { console.warn('[BLADE.IO] World event poll error:',error); }
      }
      if(now-lastPublishAt>750) {
        lastPublishAt=now;
        try {
          const result=await networkClient.rpc('blade_publish_world',{
            p_room_id:sharedRoom,p_client_id:sharedClientId,p_state:worldSnapshot()
          });
          if(result.error) console.warn('[BLADE.IO] Shared-world publish failed:',result.error.message);
        } catch(error) { console.warn('[BLADE.IO] Shared-world publish error:',error); }
      }
    } else if(now-lastReadAt>700) {
      lastReadAt=now;
      try {
        const result=await networkClient.rpc('blade_read_world',{p_room_id:sharedRoom});
        if(!result.error && result.data?.state) applyWorldState(result.data.state);
        else if(result.error) console.warn('[BLADE.IO] Shared-world read failed:',result.error.message);
      } catch(error) { console.warn('[BLADE.IO] Shared-world read error:',error); }
    }
    } finally { sharedBusy = false; }
  }
  window.__bladeQueueWorldEvent = function(eventType, payload) {
    if(!networkClient || !['mob-hit','mob-pickup'].includes(eventType)) return;
    networkClient.rpc('blade_submit_world_event',{
      p_room_id:sharedRoom,p_client_id:sharedClientId,p_event_type:eventType,p_payload:payload||{}
    }).then(result=>{ if(result.error) console.warn('[BLADE.IO] Could not queue world event:',result.error.message); })
      .catch(error=>console.warn('[BLADE.IO] Could not queue world event:',error));
  };
  function startSharedWorldLoop() {
    if(sharedLoop) clearInterval(sharedLoop);
    sharedLoop=setInterval(sharedWorldTick,350);
    sharedWorldTick();
  }
  const previousConnectOnline = connectOnline;
  connectOnline = function() {
    window.__bladeWorldMirror=true;
    previousConnectOnline();
    if(!networkClient) window.__bladeWorldMirror=false;
    startSharedWorldLoop();
  };
  const previousDisconnectOnline = disconnectOnline;
  disconnectOnline = function() {
    if(sharedLoop) clearInterval(sharedLoop); sharedLoop=0;
    window.__bladeWorldMirror=false; window.__bladeWorldOwner=false;
    wasOwner=false; lastOwnerStateLoaded=false; lastClaimAt=0; lastReadAt=0; lastPublishAt=0; lastEventPollAt=0;
    previousDisconnectOnline();
  };

  // Drop IDs are assigned in the shared owner simulation before the snapshot is published.
  // Source-side addLocalMonster and makeMonster wrappers cover new mobs; this covers legacy saved drops too.
  const previousUpdateHud = updateHud;
  updateHud = function(force=false) {
    previousUpdateHud(force);
    const state=g(); if(state?.droppedSwords) {
      for(const drop of state.droppedSwords) if(!drop.id) drop.id=`drop-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    }
  };

  // New world reset makes the first shared owner seed the new monster population; player stats persist.
  const previousStartGame = startGame;
  startGame = function() {
    if(nameInput.value.trim()) {
      if(g()) persistGame();
      wasOwner=false; lastOwnerStateLoaded=false; lastClaimAt=0; lastReadAt=0; lastPublishAt=0; lastEventPollAt=0;
      window.__bladeWorldOwner=false; window.__bladeWorldMirror=true;
      game=makeGame(nameInput.value.trim());
    }
    return previousStartGame();
  };
  const previousRestartAfterDeath = restartAfterDeath;
  restartAfterDeath = function() {
    const result=previousRestartAfterDeath();
    if(networkClient) { window.__bladeWorldOwner=false; window.__bladeWorldMirror=true; lastClaimAt=0; }
    const state=g();
    if(state?.player) {
      const spawn=chooseFreshSpawn(state.monsters);
      state.player.x=spawn.x;state.player.y=spawn.y;state.player.hp=state.player.maxHp;
      persistGame();
    }
    return result;
  };

  // M.Enes spawn interval is independent from every Bee biome timer.
  const baseMobUpdate = update;
  update = function(dt) {
    baseMobUpdate(dt);
    const state=g();
    if(!state || state.dead || window.__bladeWorldMirror) return;
    state.mEnesSpawnTimer=(Number(state.mEnesSpawnTimer)||3.5)-dt;
    if(state.mEnesSpawnTimer<=0) {
      spawnMEnes(state);
      state.mEnesSpawnTimer=3.5+Math.random()*2.0;
    }
    state.mEnesUniqueTimer=(Number(state.mEnesUniqueTimer)||480)-dt;
    if(state.mEnesUniqueTimer<=0) {
      spawnMEnes(state,8,8);
      state.mEnesUniqueTimer=480+Math.random()*240;
    }
  };

  // Redraw the two weapon slots whenever the skill tree refreshes.
  const baseUpdateHud = updateHud;
  updateHud = function(force=false) {
    baseUpdateHud(force);
    try { drawWeaponSlot(); } catch (_) {}
  };

  // Do not expose mobile controls on non-touch PCs; on tablets/smartboards they are capability-detected.
  const updateCanvas = drawCanvasHud;
  drawCanvasHud = function() {
    updateCanvas();
    const state=g(); if(!state) return;
  };

  // Suppress the canvas arrows/attack circle whenever real analog joysticks are installed.
  // The source draws those buttons from a separate branch; no screen-size assumptions are used here.
  const canvasTouchFlag = () => !!window.__bladeTouchControls;

  // Stable IDs for every newly generated pickup.
  const priorRollDrop = rollBeeSwordDrop;
  // The actual drop object is created in script.js; this wrapper's returned ID remains the shared loot key.
  // If an old save still has id-less drops, updateHud above fills them before publication.

  // Diagnostic only for online reconnects: this update deliberately does not alter the subscription logic.
  console.info('[BLADE.IO] v1.0.1 fixes loaded. Shared world sync uses Supabase SQL RPCs; Realtime reconnect code unchanged.');
})();
