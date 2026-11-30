/* BLADE.IO v0.9.0 Major Update layer
 * Loaded after script.js. Keeps the original player and Bee artwork intact.
 */
(() => {
  'use strict';

  const rarityColors = [
    '#205b32', // Common - dark green
    '#f4d52b', // Unusual - yellow
    '#174b91', // Rare - dark blue
    '#59228b', // Epic - dark purple
    '#c92b36', // Legendary - red
    '#84dfff', // Mythic - light blue
    '#ff31c8', // Ultra - fluorescent pink
    '#a7ec8b', // Super - light green
    '#111111', // Unique - black
    '#f7fbff'  // Eternal - white
  ];
  const fanDamage = [60, 120, 300, 400, 1000, 3000, 15000, 30000, 50000, 50000];
  const obeseSwordDamage = [100, 125, 300, 303, 500, 2000, 16000, 100000, 300000, 350000];
  const hpValues = [100, 200, 450, 1000, 1900, 3000, 10000, 30000, 37000, 100000];
  const hpTotalCosts = [0, 2, 7, 15, 20, 30, 40, 52, 60, 99];
  const hpStepCosts = hpTotalCosts.map((cost, index) => index ? cost - hpTotalCosts[index - 1] : 0);
  const fanChance = 0.19;
  const zoneCaps = [17, 16, 15, 14, 12, 12, 10];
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
  for (const sword of BEE_SWORDS) sword.color = rarityColors[sword.tierIndex];

  // The maze was made entirely of the earthy blocks the user wants removed.
  MAZE_WALLS.length = 0;
  WALL_SPATIAL_GRID.clear();
  ZONE_INITIAL_COUNTS.splice(0, ZONE_INITIAL_COUNTS.length, 6, 6, 5, 5, 4, 4, 3, 0, 0, 0);
  ZONE_SPAWN_INTERVALS.splice(0, ZONE_SPAWN_INTERVALS.length, 4.8, 5.7, 6.6, 7.6, 9.0, 9.8, 11.5, 999, 999, 999);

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
    monster.isFatFan = true;
    monster.kind = 'Besiktas Fan';
    monster.name = `${RARITIES[tier].name} Beşiktaş Fan`;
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
      if (monster.isFatFan) markAsFan(monster);
      else if (!monster.isBoss && Math.random() < fanChance) markAsFan(monster);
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
    const monster = original.addLocalMonster(zoneIndex, initial, forcedTier);
    if (monster && Math.random() < fanChance) markAsFan(monster);
    return monster;
  };

  original.spawnBoss = spawnBoss;
  spawnBoss = function (tierIndex) {
    const before = safeGame()?.monsters?.length || 0;
    original.spawnBoss(tierIndex);
    const g = safeGame();
    if (g && g.monsters.length > before && Math.random() < 0.2) {
      const boss = g.monsters[g.monsters.length - 1];
      if (boss && boss.tierIndex === tierIndex && boss.isBoss) markAsFan(boss);
    }
  };

  original.rollBeeSwordDrop = rollBeeSwordDrop;
  rollBeeSwordDrop = function (monster) {
    if (monster?.isFatFan) {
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
    const dancing = !fan.isAggro;
    const bob = Math.sin(time * (dancing ? 6 : 2.8)) * s * (dancing ? 0.075 : 0.025);
    const sway = dancing ? Math.sin(time * 5.2) * 0.16 : Math.sin(time * 2.4) * 0.035;
    const kick = dancing ? Math.sin(time * 6) * 0.22 : 0;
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
    context.beginPath(); context.ellipse(-s * .33 + kick * s * .22, s * .75, s * .20, s * .095, 0, 0, Math.PI * 2); context.fill();
    context.beginPath(); context.ellipse(s * .32 - kick * s * .22, s * .75, s * .20, s * .095, 0, 0, Math.PI * 2); context.fill();
    // Arms waving during the idle dance.
    context.strokeStyle = '#d99d72'; context.lineWidth = Math.max(3, s * .17);
    context.beginPath(); context.moveTo(-s * .42, -s * .02); context.quadraticCurveTo(-s * .72, -s * (.24 + Math.sin(time * 5) * .12), -s * .67, s * .28); context.stroke();
    context.beginPath(); context.moveTo(s * .42, -s * .02); context.quadraticCurveTo(s * .72, -s * (.24 + Math.sin(time * 5 + 1) * .12), s * .67, s * .28); context.stroke();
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

  // Remove only the redundant Garden Chat title; keep player-to-player messages working.
  const removeChatTitle = () => {
    const title = document.querySelector('.game-chat .chat-title span:first-child');
    if (title) title.textContent = '';
    const chat = document.querySelector('.game-chat');
    if (chat) chat.setAttribute('aria-label', 'Player messages');
    const text = document.querySelector('#game-tip');
    if (text) text.textContent = 'WASD: MOVE · CLICK / SPACE: ATTACK · Z: SWORDS · V: MOBS · XP: UPGRADES';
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
  document.head.appendChild(hpTreeStyle);

  const hpTree = document.createElement('section');
  hpTree.id = 'blade-hp-tree';
  hpTree.innerHTML = `
    <header class="blade-tree-head"><div><h2>✚ HP EVOLUTION TREE</h2><p>Spend XP points to unlock permanent maximum health upgrades.</p></div><button class="blade-tree-close" type="button" aria-label="Close">×</button></header>
    <div class="blade-tree-balance"><span>AVAILABLE XP POINTS</span><strong id="blade-tree-points">0 XP</strong><span id="blade-tree-hp">MAX HP: 100</span></div>
    <div class="blade-tree-grid" id="blade-tree-nodes"></div>
    <p class="blade-tree-legend">Each node unlocks the next one. Eternal has no separate HP node in this update.</p>`;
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
  }

  function openHpTreeIfOpen() { if (treeOpen) renderHpTree(); }
  function openHpTree() {
    const g = safeGame();
    if (!g?.player) return;
    treeOpen = true; renderHpTree(); hpTree.classList.add('open');
  }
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

  // Move the mobile Craft button beside the XP shortcut so the new control sits directly under MOBS.
  original.canvasButton = canvasButton;
  canvasButton = function (text, x, y, width, height, id, accent = false, danger = false, fontSize = 10) {
    if (id === 'craft' && x === 14 && y === 180 && window.innerWidth < 760) x = 124;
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
      canvasButton(`✚ XP ${game.player.hpUpgradePoints || 0}`, Math.max(8, w - 104), 96, 96, 34, 'hp-tree', false, false, 7.5);
    } else if (compact) {
      canvasButton(`✚ XP ${game.player.hpUpgradePoints || 0}`, 14, 180, 104, 36, 'hp-tree', false, false, 8);
    } else {
      canvasButton(`✚ XP TREE · ${game.player.hpUpgradePoints || 0}`, 14, 100, 152, 34, 'hp-tree', false, false, 8);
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

  // Replace Garden Chat heading only, retain the chat feature and its messages.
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
    updatesList.innerHTML = `<article class="major-update-card" style="padding:14px;margin:8px 0;border:1px solid rgba(169,223,133,.32);border-radius:12px;background:rgba(18,38,23,.72)"><small style="color:#a9df85;font-weight:900;letter-spacing:.12em">V0.9.0 · MAJOR UPDATE</small><h3 style="margin:7px 0;color:#f2f6ed">Forest Awakening & XP Evolution</h3><p style="margin:5px 0;color:#c8d8c2;font-size:13px;line-height:1.55">A new Beşiktaş fan mob, Obese Sword drops, a linked HP upgrade tree, rarity color overhaul, lighter mob spawning, RNG crafting effects and a pass-through forest map.</p></article>`;
  }

  // Canvas labels use current sword names instead of hard-coded Bee Stinger wording.
  // (The build script also performs this safe text substitution in script.js.)
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape' && treeOpen) closeHpTree();
    if (event.key.toLowerCase() === 'x' && safeGame() && !event.repeat) openHpTree();
  });

  // Re-apply title cleanup after the game shell becomes visible.
  const chatObserver = new MutationObserver(removeChatTitle);
  const gameShell = document.querySelector('#game-screen');
  if (gameShell) chatObserver.observe(gameShell, { attributes: true, attributeFilter: ['hidden'], childList: true, subtree: true });

  updateCollectionColors();
  console.info('[BLADE.IO] v0.9.0 Major Update layer loaded.');
})();
