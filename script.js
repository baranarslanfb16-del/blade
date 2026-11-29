'use strict';

const menuScreen = document.querySelector('#menu-screen');
const gameScreen = document.querySelector('#game-screen');
const footer = document.querySelector('#menu-footer');
const form = document.querySelector('#play-form');
const nameInput = document.querySelector('#player-name');
const nameCount = document.querySelector('#name-count');
const message = document.querySelector('#play-message');
const menuCanvas = document.querySelector('#menu-canvas');
const menuCtx = menuCanvas.getContext('2d');
const updatesToggleCanvas = document.querySelector('#updates-toggle-canvas');
const updatesToggleCtx = updatesToggleCanvas.getContext('2d');
const updatesPanel = document.querySelector('#updates-panel');
const updatesClose = document.querySelector('#updates-close');
let updatesHover = false;
let updatesPressed = false;
const canvas = document.querySelector('#game-canvas');
const ctx = canvas.getContext('2d');
const minimap = document.querySelector('#minimap');
const miniCtx = minimap.getContext('2d');
const swordsPanel = document.querySelector('#swords-panel');
const mobsPanel = document.querySelector('#mobs-panel');
const inventoryGrid = document.querySelector('#inventory-grid');
const mobsGrid = document.querySelector('#mobs-grid');
const inventoryEmpty = document.querySelector('#inventory-empty');
const weaponSlot = document.querySelector('#weapon-slot');
const weaponSlotIcon = document.querySelector('#weapon-slot-icon');
const chatLines = document.querySelector('#chat-lines');
const chatForm = document.querySelector('#chat-form');
const chatInput = document.querySelector('#chat-input');
const onlineLabel = document.querySelector('#online-label');
const onlineDot = document.querySelector('#online-dot');
const chatOnlineCount = document.querySelector('#chat-online-count');
const deathAvatar = document.querySelector('#death-avatar');
const deathAvatarCtx = deathAvatar.getContext('2d');

const PROFILE_ID_KEY = 'blade-profile-id';
let profileId = localStorage.getItem(PROFILE_ID_KEY);
if (!profileId) {
  profileId = (crypto.randomUUID ? crypto.randomUUID() : `p-${Date.now()}-${Math.random().toString(36).slice(2)}`);
  localStorage.setItem(PROFILE_ID_KEY, profileId);
}
const SAVE_KEY = `blade-save-v3:${profileId}`;
const SWORDS = [{ id: 'wooden-sword', name: 'Wooden Sword', rarity: 'Common', color: '#a7aaa3', damage: 10, icon: '🗡️' }];
let remotePlayers = new Map();
let networkClient = null;
let networkChannel = null;
let networkReady = false;
let networkSendTimer = 0;
let saveTimer = 0;

const ZONE_WIDTH = 1800;
const ZONE_HEIGHT = 1800;
const WORLD = { left: -4500, right: 4500, top: -1500, bottom: 2100 };
const WORLD_WIDTH = WORLD.right - WORLD.left;
const WORLD_HEIGHT = WORLD.bottom - WORLD.top;
const MAP_VERSION = 'grand-maze-biomes-v070';
const numberFormat = new Intl.NumberFormat('en-US');

// Large continuous biomes arranged as a serpentine path. These are areas, not separate chambers.
const ZONES = [
  { name: 'Common', color: '#a7aaa3', ground: '#31543b', left: -4500, top: -1500, width: ZONE_WIDTH, height: ZONE_HEIGHT, x: -3600, y: -600 },
  { name: 'Unusual', color: '#79d45e', ground: '#3e603a', left: -2700, top: -1500, width: ZONE_WIDTH, height: ZONE_HEIGHT, x: -1800, y: -600 },
  { name: 'Rare', color: '#65a9f3', ground: '#344f62', left: -900, top: -1500, width: ZONE_WIDTH, height: ZONE_HEIGHT, x: 0, y: -600 },
  { name: 'Epic', color: '#b57ce8', ground: '#4d4264', left: 900, top: -1500, width: ZONE_WIDTH, height: ZONE_HEIGHT, x: 1800, y: -600 },
  { name: 'Legendary', color: '#f2a64f', ground: '#665038', left: 2700, top: -1500, width: ZONE_WIDTH, height: ZONE_HEIGHT, x: 3600, y: -600 },
  { name: 'Mythic', color: '#ec637c', ground: '#633c4b', left: 2700, top: 300, width: ZONE_WIDTH, height: ZONE_HEIGHT, x: 3600, y: 1200 },
  { name: 'Ultra', color: '#f5df63', ground: '#625c35', left: 900, top: 300, width: ZONE_WIDTH, height: ZONE_HEIGHT, x: 1800, y: 1200 },
  { name: 'Super', color: '#ef79c9', ground: '#62445e', left: -900, top: 300, width: ZONE_WIDTH, height: ZONE_HEIGHT, x: 0, y: 1200 },
  { name: 'Unique', color: '#54e0d0', ground: '#355e5a', left: -2700, top: 300, width: ZONE_WIDTH, height: ZONE_HEIGHT, x: -1800, y: 1200 },
  { name: 'Eternal', color: '#d7d0ff', ground: '#4a4567', left: -4500, top: 300, width: ZONE_WIDTH, height: ZONE_HEIGHT, x: -3600, y: 1200 }
];

// Physical maze walls. Their ends stay open so every biome remains connected and traversable.
const MAZE_WALLS = ZONES.flatMap((zone, index) => {
  const l = zone.left, t = zone.top;
  // A broad, connected labyrinth in every biome. Openings alternate so players
  // must follow winding lanes rather than walking through tiny isolated rooms.
  const corridor = index >= 8 ? 690 : (index === 7 ? 570 : (index === 6 ? 500 : 455));
  const verticalXs = [430, 900, 1370].map(offset => l + offset);
  const verticalGapCenters = [
    index === 0 ? t + 200 : t + 330 + (index % 3) * 70,
    t + 1180 - (index % 2) * 90,
    t + 690 + (index % 4) * 55
  ];
  const horizontalYs = index === 0 ? [t + 450, t + 1210] : [t + 610, t + 1210];
  const horizontalGapCenters = [
    index === 0 ? l + 260 : l + 1120 - (index % 3) * 110,
    l + 510 + (index % 4) * 85
  ];
  const walls = [];
  const thickness = 58;
  for (let i = 0; i < verticalXs.length; i++) {
    const x = verticalXs[i];
    const gapStart = verticalGapCenters[i] - corridor / 2;
    const gapEnd = verticalGapCenters[i] + corridor / 2;
    if (gapStart > t + 70) walls.push({ x, y: t + 70, width: thickness, height: gapStart - (t + 70), zone: index });
    if (gapEnd < t + ZONE_HEIGHT - 70) walls.push({ x, y: gapEnd, width: thickness, height: t + ZONE_HEIGHT - 70 - gapEnd, zone: index });
  }
  for (let i = 0; i < horizontalYs.length; i++) {
    const y = horizontalYs[i];
    const gapStart = horizontalGapCenters[i] - corridor / 2;
    const gapEnd = horizontalGapCenters[i] + corridor / 2;
    if (gapStart > l + 70) walls.push({ x: l + 70, y, width: gapStart - (l + 70), height: thickness, zone: index });
    if (gapEnd < l + ZONE_WIDTH - 70) walls.push({ x: gapEnd, y, width: l + ZONE_WIDTH - 70 - gapEnd, height: thickness, zone: index });
  }
  // Short offset dead-end walls add the familiar maze feel without sealing lanes.
  const offsets = [
    [190, 980, 350, 60], [1060, 220, 60, 310],
    [1490, 980, 60, 390], [690, 1510, 390, 58]
  ];
  for (const [ox, oy, ww, hh] of offsets) {
    const x = l + ox, y = t + oy;
    if (index >= 8 && (ww > 300 || hh > 300)) continue;
    if (index === 7 && (ww > 300 || hh > 300)) continue;
    walls.push({ x, y, width: ww, height: hh, zone: index });
  }
  if (index >= 8) {
    // A clear central boss plaza is required for the 288-radius Unique/Eternal bodies.
    // The surrounding labyrinth remains intact, but never blocks their spawn point.
    const plaza = { x: l + 500, y: t + 500, width: 800, height: 800 };
    return walls.filter(wall =>
      wall.x + wall.width <= plaza.x || wall.x >= plaza.x + plaza.width ||
      wall.y + wall.height <= plaza.y || wall.y >= plaza.y + plaza.height
    );
  }
  return walls;
});

const COMMON_SPAWN = { x: ZONES[0].left + 250, y: ZONES[0].top + 270 };
const ZONE_SPAWN_INTERVALS = [2.0, 2.3, 2.6, 2.9, 4.0, 3.4, 4.2, 999, 999, 999];
const ZONE_INITIAL_COUNTS = [9, 9, 9, 8, 7, 9, 8, 0, 0, 0];

// Combat values and large-rarity sizes from the original Garden project.
// Eternal intentionally shares Unique's stats and body size, with a rarer spawn.
const RARITIES = [
  { name: 'Common', color: '#a7aaa3', hp: 20, damage: 30, speed: 48, xp: 5, size: 14, spawn: .72, kind: 'Slime' },
  { name: 'Unusual', color: '#79d45e', hp: 50, damage: 50, speed: 52, xp: 10, size: 17, spawn: .82, kind: 'Beetle' },
  { name: 'Rare', color: '#65a9f3', hp: 200, damage: 100, speed: 55, xp: 18, size: 20, spawn: .92, kind: 'Crawler' },
  { name: 'Epic', color: '#b57ce8', hp: 1500, damage: 200, speed: 52, xp: 32, size: 24, spawn: 1.02, kind: 'Golem' },
  { name: 'Legendary', color: '#f2a64f', hp: 10000, damage: 1000, speed: 48, xp: 55, size: 56, spawn: 1.12, kind: 'Hornbeast' },
  { name: 'Mythic', color: '#ec637c', hp: 100000, damage: 25000, speed: 45, xp: 90, size: 64, spawn: 1.25, kind: 'Dread Stalker' },
  { name: 'Ultra', color: '#f5df63', hp: 600000, damage: 40000, speed: 41, xp: 180, size: 96, boss: true, kind: 'Sun Titan', interval: 300, firstSpawn: 75 },
  { name: 'Super', color: '#ef79c9', hp: 1300000, damage: 70000, speed: 38, xp: 260, size: 192, boss: true, kind: 'Pink Colossus', interval: 300, firstSpawn: 110 },
  { name: 'Unique', color: '#54e0d0', hp: 30000000, damage: 150000, speed: 34, xp: 420, size: 288, boss: true, kind: 'Void Guardian', interval: 300, firstSpawn: 150 },
  { name: 'Eternal', color: '#d7d0ff', hp: 30000000, damage: 150000, speed: 34, xp: 420, size: 288, boss: true, kind: 'Eternal Guardian', interval: 660, firstSpawn: 210 }
];

function drawUpdatesToggle() {
  const c = updatesToggleCtx;
  c.clearRect(0, 0, updatesToggleCanvas.width, updatesToggleCanvas.height);
  const fill = updatesPressed ? '#39583e' : updatesHover ? '#2c4932' : '#1a3021';
  const stroke = updatesHover ? '#b8e995' : 'rgba(189,222,185,.42)';
  c.fillStyle = fill; c.strokeStyle = stroke; c.lineWidth = 2;
  c.beginPath(); c.roundRect(3, 3, 52, 52, 13); c.fill(); c.stroke();
  c.font = '25px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText('📰', 29, 29);
  if (updatesPanel && !updatesPanel.hidden) {
    c.fillStyle = '#a9df85'; c.beginPath(); c.arc(47, 10, 4, 0, Math.PI * 2); c.fill();
  }
}

drawUpdatesToggle();
updatesToggleCanvas.addEventListener('pointermove', (event) => {
  const rect = updatesToggleCanvas.getBoundingClientRect();
  const inside = event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
  if (inside !== updatesHover) { updatesHover = inside; drawUpdatesToggle(); }
});
updatesToggleCanvas.addEventListener('pointerleave', () => { updatesHover = false; updatesPressed = false; drawUpdatesToggle(); });
updatesToggleCanvas.addEventListener('pointerdown', () => { updatesPressed = true; drawUpdatesToggle(); });
updatesToggleCanvas.addEventListener('pointerup', () => { updatesPressed = false; updatesPanel.hidden = !updatesPanel.hidden; drawUpdatesToggle(); });
updatesToggleCanvas.addEventListener('click', (event) => event.preventDefault());
updatesToggleCanvas.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    updatesPanel.hidden = !updatesPanel.hidden;
    drawUpdatesToggle();
  }
});
updatesClose.addEventListener('click', () => { updatesPanel.hidden = true; drawUpdatesToggle(); });

const savedName = localStorage.getItem('blade-player-name');
if (savedName) nameInput.value = savedName;
updateCounter();

function updateCounter() {
  nameCount.textContent = `${nameInput.value.length}/18`;
}

nameInput.addEventListener('input', () => {
  const cleanName = nameInput.value.replace(/[\r\n\t]/g, '');
  if (cleanName !== nameInput.value) nameInput.value = cleanName;
  updateCounter();
  message.textContent = 'Your adventure starts in the Common Garden.';
  message.classList.remove('error');
});

let game = null;
let animationFrame = 0;
let menuAnimationFrame = 0;
let lastFrame = 0;
let lastUiUpdate = 0;
let menuLastFrame = 0;
const keys = new Set();
const pointer = { x: window.innerWidth / 2, y: window.innerHeight / 2, active: false, down: false };
let menuFlowers = [];
let currentFrameMs = 0;
let smoothedFps = 0;

function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  resizeMenuCanvas();
}

function resizeMenuCanvas() {
  const rect = menuCanvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  menuCanvas.width = Math.max(1, Math.floor(rect.width * dpr));
  menuCanvas.height = Math.max(1, Math.floor(rect.height * dpr));
  menuCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const w = rect.width || 640;
  const h = rect.height || 610;
  menuFlowers = Array.from({ length: 38 }, (_, i) => ({
    x: Math.random() * w,
    y: Math.random() * h,
    size: 5 + Math.random() * 9,
    speedX: 14 + Math.random() * 24,
    speedY: (Math.random() - .5) * 4,
    phase: Math.random() * Math.PI * 2,
    color: ['#7bcf72', '#75aee7', '#b58add', '#e5a55c', '#d96f88'][i % 5]
  }));
}

function drawFlower(context, x, y, size, color, alpha = 1, petals = 6, rotation = 0) {
  context.save();
  context.translate(x, y);
  context.rotate(rotation);
  context.globalAlpha = alpha;
  context.fillStyle = color;
  for (let i = 0; i < petals; i++) {
    const angle = (Math.PI * 2 * i) / petals;
    context.beginPath();
    context.ellipse(Math.cos(angle) * size * .56, Math.sin(angle) * size * .56, size * .39, size * .27, angle, 0, Math.PI * 2);
    context.fill();
  }
  context.fillStyle = '#f3e7ad';
  context.beginPath();
  context.arc(0, 0, Math.max(2, size * .25), 0, Math.PI * 2);
  context.fill();
  context.restore();
}

function menuLoop(now) {
  const rect = menuCanvas.getBoundingClientRect();
  const w = rect.width;
  const h = rect.height;
  const dt = menuLastFrame ? Math.min((now - menuLastFrame) / 1000, .04) : 0;
  menuLastFrame = now;
  menuCtx.clearRect(0, 0, w, h);
  for (const flower of menuFlowers) {
    flower.x += flower.speedX * dt;
    flower.y += flower.speedY * dt;
    flower.phase += dt * .9;
    if (flower.x < -30) flower.x = w + 30;
    if (flower.x > w + 30) flower.x = -30;
    if (flower.y < -30) flower.y = h + 30;
    if (flower.y > h + 30) flower.y = -30;
    drawFlower(menuCtx, flower.x, flower.y + Math.sin(flower.phase) * 2, flower.size, flower.color, .42, 6, flower.phase * .12);
  }
  menuAnimationFrame = requestAnimationFrame(menuLoop);
}

function startMenuAnimation() {
  cancelAnimationFrame(menuAnimationFrame);
  resizeMenuCanvas();
  menuLastFrame = 0;
  menuAnimationFrame = requestAnimationFrame(menuLoop);
}

function stopMenuAnimation() {
  cancelAnimationFrame(menuAnimationFrame);
}

window.addEventListener('resize', resizeCanvas);
resizeCanvas();
startMenuAnimation();

function readSavedGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    console.warn('Could not read local save:', error);
    return null;
  }
}

function persistGame() {
  if (!game) return;
  try {
    const save = {
      version: 4,
      mapVersion: MAP_VERSION,
      name: game.name,
      player: { ...game.player, hitFlash: 0, swing: 0 },
      monsters: game.monsters,
      kills: game.kills,
      killCounts: game.killCounts,
      inventory: game.inventory,
      equippedSwordId: game.equippedSwordId,
      elapsed: game.elapsed,
      spawnTimers: game.spawnTimers,
      specialTimers: game.specialTimers,
      superMythicRespawnTimer: game.superMythicRespawnTimer,
      corpses: [],
      zoneIndex: game.zoneIndex,
      lastZone: game.lastZone
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch (error) {
    console.warn('Could not save game:', error);
  }
}

function zoneContains(zone, x, y) {
  return x >= zone.left && x <= zone.left + zone.width && y >= zone.top && y <= zone.top + zone.height;
}

function chooseTierForZone(zoneIndex, x, y) {
  const roll = Math.random() * 100;
  if (zoneIndex === 0) return 0; // Common: Common only.
  if (zoneIndex === 1) return roll < 12 ? 0 : 1; // Unusual: mostly Unusual, a little Common.
  if (zoneIndex === 2) return roll < 25 ? 1 : 2; // Rare: 75% Rare, 25% Unusual.
  if (zoneIndex === 3) return roll < 15 ? 2 : 3; // Epic: 85% Epic, 15% Rare.
  if (zoneIndex === 4) return roll < 4 ? 3 : 4; // Legendary: 4% Epic, otherwise Legendary.
  if (zoneIndex === 5) {
    const zone = ZONES[5];
    const entryBand = y < zone.top + 650;
    if (entryBand && roll < 18) return 4; // Legendary can appear only near the Mythic entrance.
    return 5;
  }
  if (zoneIndex === 6) return 5; // Ultra biome: Mythic normal mobs; Ultra is a timed special spawn.
  // Super has no ordinary spawns; it arrives with five Mythic escorts.
  // Unique and Eternal biomes only use their own timed boss.
  return null;
}

function makeInitialMonsters() {
  const monsters = [];
  for (let zoneIndex = 0; zoneIndex <= 6; zoneIndex++) {
    for (let i = 0; i < ZONE_INITIAL_COUNTS[zoneIndex]; i++) {
      const point = findZoneSpawnPoint(zoneIndex, null, monsters, null, false);
      if (!point || point.tierIndex == null) continue;
      const monster = makeMonster(point.tierIndex, point.x, point.y, false, zoneIndex);
      if (monster) monsters.push(monster);
    }
  }
  return monsters;
}

function defaultZoneForMonster(tierIndex, savedZoneIndex = null) {
  if (Number.isInteger(savedZoneIndex) && savedZoneIndex >= 0 && savedZoneIndex <= 9) return savedZoneIndex;
  const defaults = [0, 1, 3, 4, 5, 6, 6, 7, 8, 9];
  return defaults[tierIndex] ?? 0;
}

function relocateSavedMonsters(savedMonsters) {
  const relocated = [];
  for (const savedMonster of savedMonsters || []) {
    if (relocated.length >= 220) break;
    const tierIndex = Math.max(0, Math.min(9, Number(savedMonster.tierIndex) || 0));
    const rarity = RARITIES[tierIndex];
    if (!rarity || !rarity.hp) continue;
    let zoneIndex = defaultZoneForMonster(tierIndex, Number.isInteger(savedMonster.zoneIndex) ? savedMonster.zoneIndex : null);
    if (rarity.boss) zoneIndex = tierIndex;
    const point = findZoneSpawnPoint(zoneIndex, tierIndex, relocated, null, Boolean(savedMonster.isBoss || rarity.boss));
    if (!point) continue;
    const monster = makeMonster(tierIndex, point.x, point.y, Boolean(savedMonster.isBoss || rarity.boss), zoneIndex);
    if (!monster) continue;
    const oldMax = Number(savedMonster.maxHp) || rarity.hp;
    const oldHp = Number(savedMonster.hp);
    const hpRatio = Number.isFinite(oldHp) ? Math.max(0, Math.min(1, oldHp / oldMax)) : 1;
    monster.hp = Math.max(1, Math.round(rarity.hp * hpRatio));
    relocated.push(monster);
  }
  return relocated.length ? relocated : makeInitialMonsters();
}

function makeGame(playerName) {
  const saved = readSavedGame();
  if (saved && saved.player && Array.isArray(saved.monsters)) {
    const needsMapMigration = saved.mapVersion !== MAP_VERSION;
    const savedPlayer = { ...saved.player };
    if (needsMapMigration || !isWalkable(savedPlayer.x, savedPlayer.y, savedPlayer.radius || 19)) {
      savedPlayer.x = COMMON_SPAWN.x;
      savedPlayer.y = COMMON_SPAWN.y;
    }
    const monsters = needsMapMigration
      ? relocateSavedMonsters(saved.monsters)
      : saved.monsters.filter(monster => Number.isFinite(monster.x) && Number.isFinite(monster.y) && isWalkable(monster.x, monster.y, Math.min(monster.radius || 14, 42)));
    const gameState = {
      player: {
        ...savedPlayer,
        hp: savedPlayer.hp > 0 ? Math.min(savedPlayer.hp, savedPlayer.maxHp || 200) : (savedPlayer.maxHp || 200),
        ...(savedPlayer.hp > 0 ? {} : { x: COMMON_SPAWN.x, y: COMMON_SPAWN.y }),
        hitFlash: 0, swing: 0,
        lastDamager: savedPlayer.lastDamager || 'Unknown',
        swingDuration: savedPlayer.swingDuration || .23
      },
      monsters: monsters.length ? monsters : makeInitialMonsters(),
      particles: [], damageNumbers: [],
      name: playerName || saved.name || 'Player',
      elapsed: saved.elapsed || 0,
      kills: saved.kills || 0,
      killCounts: saved.killCounts || {},
      inventory: Array.isArray(saved.inventory) ? saved.inventory : [SWORDS[0]],
      equippedSwordId: saved.equippedSwordId || null,
      dead: false,
      corpses: [],
      zoneIndex: 0,
      spawnTimers: Array.isArray(saved.spawnTimers) && !needsMapMigration ? saved.spawnTimers : ZONE_SPAWN_INTERVALS.slice(),
      superMythicRespawnTimer: Number.isFinite(saved.superMythicRespawnTimer) ? saved.superMythicRespawnTimer : 90,
      specialTimers: saved.specialTimers || { 6: 75, 7: 110, 8: 150, 9: 210 },
      lastZone: 0,
      lastSaveAt: 0
    };
    if (needsMapMigration) {
      gameState.lastZone = getZoneIndex(gameState.player.x, gameState.player.y);
    }
    return gameState;
  }

  const fresh = {
    player: {
      x: COMMON_SPAWN.x, y: COMMON_SPAWN.y, radius: 19, hp: 200, maxHp: 200,
      level: 1, xp: 0, nextXp: 25, speed: 220, damage: 0,
      facing: 0, attackCooldown: 0, swing: 0, swingDuration: .23, hitFlash: 0, invulnerable: 1.5,
      lastDamager: 'Unknown'
    },
    monsters: [], particles: [], damageNumbers: [], name: playerName,
    elapsed: 0, kills: 0, killCounts: {}, inventory: [SWORDS[0]], equippedSwordId: null,
    dead: false, corpses: [], zoneIndex: 0,
    spawnTimers: ZONE_SPAWN_INTERVALS.slice(),
    superMythicRespawnTimer: 90,
    specialTimers: { 6: 75, 7: 110, 8: 150, 9: 210 },
    lastZone: 0, lastSaveAt: 0
  };
  fresh.monsters = makeInitialMonsters();
  return fresh;
}

function startGame() {
  const playerName = nameInput.value.trim();
  if (!playerName) {
    message.textContent = 'Please enter a player name first.';
    message.classList.add('error');
    nameInput.focus();
    return;
  }
  localStorage.setItem('blade-player-name', playerName);
  stopMenuAnimation();
  if (!game) game = makeGame(playerName);
  game.name = playerName;
  game.dead = false;
  keys.clear();
  pointer.down = false;
  pointer.active = false;
  lastFrame = performance.now();
  menuScreen.hidden = true;
  if (footer) footer.hidden = true;
  gameScreen.hidden = false;
  document.body.style.overflow = 'hidden';
  document.querySelector('#game-over').hidden = true;
  document.querySelector('#return-loading').hidden = true;
  resizeCanvas();
  updateHud(true);
  renderInventory();
  renderMobCollection();
  drawWeaponSlot();
  clearChat();
  connectOnline();
  cancelAnimationFrame(animationFrame);
  animationFrame = requestAnimationFrame(loop);
  persistGame();
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  startGame();
});

let isReturningToMenu = false;

function backToMenu() {
  if (isReturningToMenu) return;
  isReturningToMenu = true;
  if (game) {
    game.corpses = [];
    persistGame();
  }
  disconnectOnline();
  cancelAnimationFrame(animationFrame);
  keys.clear();
  pointer.down = false;
  pointer.active = false;
  chatInput.blur();
  draw(); // Canvas-only LOADING overlay is drawn below.
  window.setTimeout(() => {
    game = null;
    isReturningToMenu = false;
    gameScreen.hidden = true;
    menuScreen.hidden = false;
    if (footer) footer.hidden = false;
    document.body.style.overflow = '';
    nameInput.value = localStorage.getItem('blade-player-name') || nameInput.value;
    updateCounter();
    startMenuAnimation();
  }, 550);
}

function restartAfterDeath() {
  if (!game || !game.dead) return;
  const player = game.player;
  // Every respawn returns to the original Common spawn. The world and living mobs stay untouched.
  player.x = COMMON_SPAWN.x;
  player.y = COMMON_SPAWN.y;
  player.hp = player.maxHp;
  player.hitFlash = 0;
  player.invulnerable = 2.2;
  player.attackCooldown = 0;
  player.swing = 0;
  player.lastDamager = 'Unknown';
  game.dead = false;
  game.corpses = [];
  keys.clear();
  pointer.down = false;
  pointer.active = false;
  chatInput.blur();
  document.querySelector('#game-over').hidden = true;
  lastFrame = performance.now();
  persistGame();
  cancelAnimationFrame(animationFrame);
  animationFrame = requestAnimationFrame(loop);
}





function clearChat() {
  chatLines.replaceChildren();
}

function addChat(text, type = 'normal', fromNetwork = false) {
  const line = document.createElement('div');
  line.className = `chat-line ${type}`;
  line.textContent = text;
  chatLines.appendChild(line);
  while (chatLines.children.length > 8) chatLines.removeChild(chatLines.firstChild);
  if (type === 'boss' && !fromNetwork) sendNetworkEvent('announcement', { text });
}

function drawSwordIconOn(context, size, color = '#c99b60') {
  const center = size / 2;
  context.save();
  context.translate(center, center);
  context.rotate(-Math.PI / 4);
  context.lineCap = 'round';
  context.shadowColor = color;
  context.shadowBlur = 7;
  context.strokeStyle = '#f1e5c8';
  context.lineWidth = Math.max(2, size * .09);
  context.beginPath(); context.moveTo(0, -size * .32); context.lineTo(0, size * .2); context.stroke();
  context.shadowBlur = 0;
  context.strokeStyle = color;
  context.lineWidth = Math.max(3, size * .12);
  context.beginPath(); context.moveTo(-size * .17, size * .12); context.lineTo(size * .17, size * .12); context.stroke();
  context.strokeStyle = '#785333';
  context.lineWidth = Math.max(3, size * .11);
  context.beginPath(); context.moveTo(0, size * .18); context.lineTo(0, size * .34); context.stroke();
  context.fillStyle = '#fff3d6';
  context.beginPath(); context.moveTo(0, -size * .43); context.lineTo(-size * .06, -size * .27); context.lineTo(size * .06, -size * .27); context.closePath(); context.fill();
  context.restore();
}

function drawMonsterIconOn(context, size, color, locked = false) {
  const center = size / 2;
  const radius = size * .34;
  context.save();
  context.translate(center, center);
  context.globalAlpha = locked ? .25 : 1;
  context.shadowColor = color;
  context.shadowBlur = size * .13;
  context.fillStyle = shadeColor(color, -42);
  const sides = 8;
  context.beginPath();
  for (let i = 0; i < sides * 2; i++) {
    const angle = (Math.PI * 2 * i) / (sides * 2);
    const r = radius * (i % 2 === 0 ? 1.02 : .86);
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (i === 0) context.moveTo(px, py); else context.lineTo(px, py);
  }
  context.closePath();
  context.fill();
  context.shadowBlur = 0;
  const gradient = context.createRadialGradient(-radius * .28, -radius * .35, radius * .08, 0, 0, radius * 1.1);
  gradient.addColorStop(0, shadeColor(color, 45));
  gradient.addColorStop(.55, color);
  gradient.addColorStop(1, shadeColor(color, -28));
  context.fillStyle = gradient;
  context.beginPath(); context.arc(0, 0, radius * .79, 0, Math.PI * 2); context.fill();
  context.fillStyle = locked ? '#36413a' : 'rgba(12,20,24,.72)';
  roundedRect(context, -radius * .43, -radius * .17, radius * .86, radius * .48, Math.max(2, radius * .12));
  context.fill();
  context.fillStyle = locked ? '#36413a' : '#f4fbef';
  context.beginPath();
  context.arc(-radius * .17, radius * .02, Math.max(1.4, radius * .105), 0, Math.PI * 2);
  context.arc(radius * .17, radius * .02, Math.max(1.4, radius * .105), 0, Math.PI * 2);
  context.fill();
  if (locked) {
    context.globalAlpha = .94;
    context.fillStyle = '#d4ded0';
    context.font = `900 ${size * .32}px sans-serif`;
    context.textAlign = 'center'; context.textBaseline = 'middle';
    context.fillText('🔒', 0, size * .02);
  }
  context.restore();
}



function drawWeaponSlot() {
  const equipped = game && game.equippedSwordId
    ? game.inventory.find(item => item.id === game.equippedSwordId) || SWORDS.find(item => item.id === game.equippedSwordId)
    : null;
  weaponSlot.classList.toggle('has-weapon', !!equipped);
  weaponSlot.style.borderColor = equipped ? (equipped.color || '#a7aaa3') : '';
  weaponSlot.style.setProperty('--rarity-color', equipped ? (equipped.color || '#a7aaa3') : 'transparent');
  weaponSlot.setAttribute('aria-label', equipped ? `${equipped.name} equipped. Click to unequip.` : 'Empty weapon slot. Click to open swords.');
  weaponSlot.title = equipped ? `${equipped.name} — ${equipped.damage} damage. Click to unequip.` : 'Weapon slot 1 — empty';
  const c = weaponSlotIcon.getContext('2d');
  c.clearRect(0, 0, weaponSlotIcon.width, weaponSlotIcon.height);
  if (equipped) drawSwordIconOn(c, 56, equipped.color || '#c99b60');
}

function renderInventory() {
  if (!game) return;
  inventoryGrid.replaceChildren();
  const unequipped = game.inventory.filter(item => item.id !== game.equippedSwordId);
  inventoryEmpty.hidden = unequipped.length > 0;
  inventoryEmpty.textContent = game.equippedSwordId ? 'Your sword is equipped in the slot.' : 'No swords in your inventory.';
  for (const item of unequipped) {
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = 'inventory-item';
    tile.style.setProperty('--rarity-color', item.color || '#a7aaa3');
    tile.title = `${item.name} · ${item.damage} damage · Click to equip`;
    const icon = document.createElement('canvas');
    icon.width = 64; icon.height = 64;
    drawSwordIconOn(icon.getContext('2d'), 56, item.color || '#c99b60');
    const label = document.createElement('span');
    label.textContent = item.name;
    const rarity = document.createElement('small');
    rarity.textContent = `${item.rarity} · ${item.damage} DMG`;
    tile.append(icon, label, rarity);
    tile.addEventListener('click', () => {
      game.equippedSwordId = item.id;
      renderInventory(); drawWeaponSlot(); persistGame();
    });
    inventoryGrid.append(tile);
  }
}

function renderMobCollection() {
  if (!game) return;
  mobsGrid.replaceChildren();
  RARITIES.forEach((rarity, index) => {
    const kills = game.killCounts[index] || 0;
    const unlocked = kills > 0;
    const tile = document.createElement('div');
    tile.className = `mob-collection-item${unlocked ? '' : ' locked'}`;
    tile.style.setProperty('--rarity-color', rarity.color);
    const icon = document.createElement('canvas');
    icon.width = 72; icon.height = 72;
    drawMonsterIconOn(icon.getContext('2d'), 64, rarity.color, !unlocked);
    const label = document.createElement('strong'); label.textContent = unlocked ? rarity.name : '???';
    const count = document.createElement('small'); count.textContent = unlocked ? `${kills} defeated` : 'LOCKED';
    tile.append(icon, label, count);
    mobsGrid.append(tile);
  });
}

function toggleInventory(which) {
  const showSwords = which === 'swords';
  const panel = showSwords ? swordsPanel : mobsPanel;
  const other = showSwords ? mobsPanel : swordsPanel;
  const toggle = document.querySelector(showSwords ? '#swords-toggle' : '#mobs-toggle');
  const otherToggle = document.querySelector(showSwords ? '#mobs-toggle' : '#swords-toggle');
  const opening = panel.hidden;
  panel.hidden = !opening;
  other.hidden = true;
  toggle.setAttribute('aria-expanded', String(opening));
  otherToggle.setAttribute('aria-expanded', 'false');
  if (opening && showSwords) renderInventory();
  if (opening && !showSwords) renderMobCollection();
}

document.querySelector('#swords-toggle').addEventListener('click', () => toggleInventory('swords'));
document.querySelector('#mobs-toggle').addEventListener('click', () => toggleInventory('mobs'));
document.querySelector('#swords-close').addEventListener('click', () => { swordsPanel.hidden = true; document.querySelector('#swords-toggle').setAttribute('aria-expanded', 'false'); });
document.querySelector('#mobs-close').addEventListener('click', () => { mobsPanel.hidden = true; document.querySelector('#mobs-toggle').setAttribute('aria-expanded', 'false'); });
weaponSlot.addEventListener('click', () => {
  if (game && game.equippedSwordId) {
    game.equippedSwordId = null;
    drawWeaponSlot(); renderInventory(); persistGame();
  } else {
    swordsPanel.hidden = false;
    document.querySelector('#swords-toggle').setAttribute('aria-expanded', 'true');
    renderInventory();
  }
});

chatForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const text = chatInput.value.trim().slice(0, 120);
  if (!text) return;
  addChat(`${game ? game.name : 'You'}: ${text}`, 'user');
  sendNetworkEvent('chat', { name: game ? game.name : 'Player', text });
  chatInput.value = '';
  canvasUi.chatFocused = false;
  chatInput.blur();
});

function setOnlineStatus(online, label = null) {
  onlineLabel.textContent = label || (online ? 'ONLINE' : 'OFFLINE');
  onlineDot.classList.toggle('connected', online);
}

function playerNetworkState() {
  if (!game) return null;
  return {
    id: profileId,
    name: game.name,
    x: game.player.x,
    y: game.player.y,
    facing: game.player.facing,
    level: game.player.level,
    color: '#65c9bd',
    equippedSwordId: game.equippedSwordId,
    at: Date.now()
  };
}

function receiveRemotePlayer(payload) {
  if (!payload || payload.id === profileId || typeof payload.x !== 'number' || typeof payload.y !== 'number') return;
  const previous = remotePlayers.get(payload.id);
  remotePlayers.set(payload.id, {
    id: payload.id,
    name: String(payload.name || 'Player').slice(0, 18),
    x: previous ? previous.x : payload.x,
    y: previous ? previous.y : payload.y,
    targetX: payload.x,
    targetY: payload.y,
    facing: Number(payload.facing) || 0,
    level: Number(payload.level) || 1,
    equippedSwordId: payload.equippedSwordId || null,
    lastSeen: Date.now()
  });
}

async function connectOnline() {
  const config = window.BLADE_CONFIG || {};
  const clientFactory = window.supabase && window.supabase.createClient;
  if (!clientFactory || !config.url || !config.publishableKey || config.url.includes('YOUR_') || config.publishableKey.includes('YOUR_')) {
    setOnlineStatus(false, 'SETUP REQUIRED');
    chatOnlineCount.textContent = 'LOCAL';
    return;
  }
  try {
    networkClient = clientFactory(config.url, config.publishableKey);
    networkChannel = networkClient.channel(config.room || 'blade-public-world', {
      config: { private: false, broadcast: { self: false }, presence: { key: profileId } }
    });
    networkChannel
      .on('broadcast', { event: 'player-state' }, ({ payload }) => receiveRemotePlayer(payload))
      .on('broadcast', { event: 'chat' }, ({ payload }) => {
        if (!payload || !payload.text) return;
        addChat(`${String(payload.name || 'Player').slice(0, 18)}: ${String(payload.text).slice(0, 120)}`, 'user', true);
      })
      .on('broadcast', { event: 'announcement' }, ({ payload }) => {
        if (payload && payload.text) addChat(String(payload.text).slice(0, 140), 'boss', true);
      })
      .on('presence', { event: 'sync' }, () => {
        if (!networkChannel) return;
        const state = networkChannel.presenceState();
        const seen = new Set();
        for (const entries of Object.values(state)) {
          for (const entry of entries) {
            if (entry && entry.id && entry.id !== profileId) {
              seen.add(entry.id);
              receiveRemotePlayer(entry);
            }
          }
        }
        for (const id of [...remotePlayers.keys()]) if (!seen.has(id) && Date.now() - (remotePlayers.get(id).lastSeen || 0) > 7000) remotePlayers.delete(id);
        chatOnlineCount.textContent = `${seen.size + 1} ONLINE`;
      });

    networkChannel.subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        networkReady = true;
        setOnlineStatus(true, 'ONLINE');
        try { await networkChannel.track(playerNetworkState()); } catch (error) { console.warn('Presence tracking failed:', error); }
        if (networkSendTimer) clearInterval(networkSendTimer);
        networkSendTimer = setInterval(() => {
          const state = playerNetworkState();
          if (state) sendNetworkEvent('player-state', state);
        }, 110);
        if (networkPresenceTimer) clearInterval(networkPresenceTimer);
        networkPresenceTimer = setInterval(() => {
          if (networkReady && networkChannel) networkChannel.track(playerNetworkState()).catch(() => {});
        }, 4000);
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        networkReady = false;
        setOnlineStatus(false, 'RECONNECTING');
      }
    });
  } catch (error) {
    console.error('Online connection error:', error);
    setOnlineStatus(false, 'CONNECTION ERROR');
  }
}

let networkPresenceTimer = 0;
function sendNetworkEvent(event, payload) {
  if (!networkReady || !networkChannel) return;
  networkChannel.send({ type: 'broadcast', event, payload }).catch((error) => console.warn('Broadcast failed:', error));
}

function disconnectOnline() {
  networkReady = false;
  if (networkSendTimer) clearInterval(networkSendTimer);
  if (networkPresenceTimer) clearInterval(networkPresenceTimer);
  networkSendTimer = 0;
  networkPresenceTimer = 0;
  if (networkChannel) networkChannel.unsubscribe();
  networkChannel = null;
  networkClient = null;
  remotePlayers.clear();
  setOnlineStatus(false, 'OFFLINE');
}

function getZoneIndex(x, y) {
  for (let i = 0; i < ZONES.length; i++) if (zoneContains(ZONES[i], x, y)) return i;
  let closest = 0;
  let best = Infinity;
  for (let i = 0; i < ZONES.length; i++) {
    const zone = ZONES[i];
    const distance = Math.hypot(x - zone.x, y - zone.y);
    if (distance < best) { best = distance; closest = i; }
  }
  return closest;
}

function makeMonster(tierIndex, x, y, isBoss = false, zoneIndex = tierIndex) {
  const rarity = RARITIES[tierIndex];
  if (!rarity || !rarity.hp) return null;
  return {
    tierIndex, zoneIndex, rarity: rarity.name, name: `${rarity.name} ${rarity.kind}`,
    kind: rarity.kind, color: rarity.color,
    hp: rarity.hp, maxHp: rarity.hp, speed: rarity.speed,
    damage: rarity.damage, xp: rarity.xp, radius: rarity.size,
    x, y, homeX: x, homeY: y, wanderX: x, wanderY: y,
    wanderTimer: .3 + Math.random() * 1.5,
    attackCooldown: .5 + Math.random() * .6,
    hitFlash: 0, wobble: Math.random() * Math.PI * 2,
    aggroRange: isBoss ? 1050 : 560 + tierIndex * 35,
    aggroLeashRange: isBoss ? 2600 : 1850 + tierIndex * 80,
    isAggro: false,
    isBoss, vx: 0, vy: 0
  };
}

function findZoneSpawnPoint(zoneIndex, tierIndex, existing = [], player = null, isBoss = false) {
  const zone = ZONES[zoneIndex];
  for (let attempt = 0; attempt < 700; attempt++) {
    const provisionalRadius = tierIndex == null ? 64 : RARITIES[tierIndex].size;
    const x = zone.left + provisionalRadius + 100 + Math.random() * Math.max(1, zone.width - 2 * (provisionalRadius + 100));
    const y = zone.top + provisionalRadius + 100 + Math.random() * Math.max(1, zone.height - 2 * (provisionalRadius + 100));
    const selectedTier = tierIndex == null ? chooseTierForZone(zoneIndex, x, y) : tierIndex;
    if (selectedTier == null) continue;
    const radius = RARITIES[selectedTier].size;
    // Legendary can appear only in the entry band of Mythic biome; the rest is Mythic-only.
    if (zoneIndex === 5 && selectedTier === 4 && y >= zone.top + 650) continue;
    if (!isWalkable(x, y, radius)) continue;
    if (player && Math.hypot(x - player.x, y - player.y) < player.radius + radius + (isBoss ? 260 : 90)) continue;
    if (existing.some(monster => Math.hypot(x - monster.x, y - monster.y) < radius + monster.radius + 42)) continue;
    return { x, y, tierIndex: selectedTier };
  }
  return null;
}

function addLocalMonster(zoneIndex, initial = false, forcedTier = null) {
  const MAX_MONSTERS = 220;
  const MAX_PER_ZONE = 34;
  if (!game || game.monsters.length >= MAX_MONSTERS) return null;
  if (game.monsters.filter(monster => monster.zoneIndex === zoneIndex).length >= MAX_PER_ZONE) return null;
  const zone = ZONES[zoneIndex];
  for (let attempt = 0; attempt < 45; attempt++) {
    const point = findZoneSpawnPoint(zoneIndex, forcedTier, game.monsters, game.player, false);
    if (!point) continue;
    const tierIndex = point.tierIndex;
    if (tierIndex == null || RARITIES[tierIndex].boss) continue;
    const monster = makeMonster(tierIndex, point.x, point.y, false, zoneIndex);
    if (monster) { game.monsters.push(monster); return monster; }
  }
  return null;
}

function spawnMythicEscort(superBoss) {
  if (!game || !superBoss) return null;
  const zone = ZONES[7];
  const radius = RARITIES[5].size;
  for (let attempt = 0; attempt < 260; attempt++) {
    const angle = Math.random() * Math.PI * 2;
    const distance = 350 + Math.random() * 330;
    const x = superBoss.x + Math.cos(angle) * distance;
    const y = superBoss.y + Math.sin(angle) * distance;
    if (!zoneContains(zone, x, y) || !isWalkable(x, y, radius)) continue;
    if (game.monsters.some(monster => Math.hypot(x - monster.x, y - monster.y) < radius + monster.radius + 38)) continue;
    const mythic = makeMonster(5, x, y, false, 7);
    if (mythic) { game.monsters.push(mythic); return mythic; }
  }
  return null;
}

function spawnSuperMythics() {
  if (!game) return;
  const superBoss = game.monsters.find(monster => monster.tierIndex === 7 && monster.isBoss);
  if (!superBoss) return;
  for (let i = 0; i < 5; i++) spawnMythicEscort(superBoss);
  game.superMythicRespawnTimer = 90;
}

function spawnBoss(tierIndex) {
  if (!game) return;
  const rarity = RARITIES[tierIndex];
  if (game.monsters.some(monster => monster.tierIndex === tierIndex && monster.isBoss)) return;
  const point = findZoneSpawnPoint(tierIndex, tierIndex, game.monsters, game.player, true);
  if (!point) return;
  const boss = makeMonster(tierIndex, point.x, point.y, true, tierIndex);
  if (!boss) return;
  game.monsters.push(boss);
  if (tierIndex === 7) spawnSuperMythics();
  const announcement = `${rarity.name.toUpperCase()} ${rarity.kind.toUpperCase()} HAS SPAWNED!`;
  addChat(announcement, 'boss');
}

function screenToWorld(x, y) {
  return { x: x - window.innerWidth / 2 + game.player.x, y: y - window.innerHeight / 2 + game.player.y };
}

function addDamageNumber(x, y, amount, color = '#ffe79a', critical = false) {
  game.damageNumbers.push({ x, y, text: `-${numberFormat.format(Math.round(amount))}`, color, life: .85, maxLife: .85, rise: critical ? 54 : 42, critical });
}

function attack() {
  if (!game || game.dead || game.player.attackCooldown > 0) return;
  const player = game.player;
  const equippedSword = game.inventory.find(item => item.id === game.equippedSwordId);
  if (!equippedSword) return;
  player.attackCooldown = .34;
  player.swing = player.swingDuration || .23;
  if (pointer.active) {
    const target = screenToWorld(pointer.x, pointer.y);
    player.facing = Math.atan2(target.y - player.y, target.x - player.x);
  }

  // A sword swing is an arc, not a single-target lock: every monster in the arc is hit.
  const attackArc = 1.42;
  const damage = equippedSword.damage + Math.max(0, player.level - 1) * 2;
  let hitCount = 0;
  for (const monster of game.monsters) {
    const dx = monster.x - player.x;
    const dy = monster.y - player.y;
    const distance = Math.hypot(dx, dy);
    const range = 108 + Math.min(monster.radius * .30, 84);
    if (distance > range + monster.radius) continue;
    if (!hasLineOfSight(player.x, player.y, monster.x, monster.y)) continue;
    const angle = Math.atan2(dy, dx);
    const diff = Math.atan2(Math.sin(angle - player.facing), Math.cos(angle - player.facing));
    if (Math.abs(diff) > attackArc) continue;
    monster.hp = Math.max(0, monster.hp - damage);
    monster.hitFlash = .16;
    addDamageNumber(monster.x, monster.y - monster.radius - 8, damage, '#ffe79a', monster.isBoss);
    burst(monster.x, monster.y, monster.color, 7);
    hitCount++;
  }
  if (!hitCount) {
    const endX = player.x + Math.cos(player.facing) * 66;
    const endY = player.y + Math.sin(player.facing) * 66;
    burst(endX, endY, '#e9f4dc', 3);
  }
}

function burst(x, y, color, amount) {
  for (let i = 0; i < amount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 35 + Math.random() * 135;
    game.particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: .25 + Math.random() * .27, maxLife: .52, color, size: 2 + Math.random() * 3 });
  }
}

function gainXp(amount) {
  const player = game.player;
  player.xp += amount;
  while (player.xp >= player.nextXp) {
    player.xp -= player.nextXp;
    player.level += 1;
    player.nextXp = Math.round(player.nextXp * 1.42);
    player.maxHp += 6;
    player.hp = Math.min(player.maxHp, player.hp + 20);
    player.damage += 2;
    burst(player.x, player.y, '#b9ec97', 18);
  }
}

function chooseWanderPoint(monster) {
  const zone = ZONES[monster.zoneIndex ?? getZoneIndex(monster.x, monster.y)];
  for (let i = 0; i < 90; i++) {
    const x = zone.left + monster.radius + 80 + Math.random() * (zone.width - 2 * (monster.radius + 80));
    const y = zone.top + monster.radius + 80 + Math.random() * (zone.height - 2 * (monster.radius + 80));
    if (isWalkable(x, y, monster.radius)) return { x, y };
  }
  return { x: monster.homeX, y: monster.homeY };
}

function keepInsideWorld(entity) {
  entity.x = Math.max(WORLD.left + entity.radius, Math.min(WORLD.right - entity.radius, entity.x));
  entity.y = Math.max(WORLD.top + entity.radius, Math.min(WORLD.bottom - entity.radius, entity.y));
}

function circleOverlapsRect(x, y, radius, wall) {
  const closestX = Math.max(wall.x, Math.min(wall.x + wall.width, x));
  const closestY = Math.max(wall.y, Math.min(wall.y + wall.height, y));
  const dx = x - closestX;
  const dy = y - closestY;
  return dx * dx + dy * dy < (radius + 1) * (radius + 1);
}

function isWalkable(x, y, radius = 0) {
  if (x < WORLD.left + radius || x > WORLD.right - radius || y < WORLD.top + radius || y > WORLD.bottom - radius) return false;
  // The 10 rectangular biomes touch edge-to-edge; the only solid obstacles are the drawn maze walls.
  for (const wall of MAZE_WALLS) {
    if (circleOverlapsRect(x, y, radius, wall)) return false;
  }
  return true;
}

// Segment-vs-wall test used by both monster vision and sword attacks.
function segmentIntersectsRect(x1, y1, x2, y2, rect) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  let tMin = 0;
  let tMax = 1;
  const p = [-dx, dx, -dy, dy];
  const q = [x1 - rect.x, rect.x + rect.width - x1, y1 - rect.y, rect.y + rect.height - y1];
  for (let i = 0; i < 4; i++) {
    if (Math.abs(p[i]) < 1e-9) {
      if (q[i] < 0) return false;
      continue;
    }
    const t = q[i] / p[i];
    if (p[i] < 0) tMin = Math.max(tMin, t);
    else tMax = Math.min(tMax, t);
    if (tMin > tMax) return false;
  }
  return true;
}

function hasLineOfSight(x1, y1, x2, y2) {
  const left = Math.min(x1, x2), right = Math.max(x1, x2);
  const top = Math.min(y1, y2), bottom = Math.max(y1, y2);
  for (const wall of MAZE_WALLS) {
    if (wall.x > right || wall.x + wall.width < left || wall.y > bottom || wall.y + wall.height < top) continue;
    if (segmentIntersectsRect(x1, y1, x2, y2, wall)) return false;
  }
  return true;
}

function movePlayerWithWallSlide(dx, dy) {
  const player = game.player;
  // Substeps prevent tunnelling through thick maze walls at frame boundaries.
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 7));
  const stepX = dx / steps;
  const stepY = dy / steps;
  for (let i = 0; i < steps; i++) {
    const nextX = player.x + stepX;
    const nextY = player.y + stepY;
    if (isWalkable(nextX, nextY, player.radius)) {
      player.x = nextX;
      player.y = nextY;
    } else {
      if (isWalkable(nextX, player.y, player.radius)) player.x = nextX;
      if (isWalkable(player.x, nextY, player.radius)) player.y = nextY;
    }
  }
  keepInsideWorld(player);
}

function separateMonsterBodies() {
  const monsters = game.monsters;
  for (let pass = 0; pass < 4; pass++) {
    for (let i = 0; i < monsters.length; i++) {
      const a = monsters[i];
      for (let j = i + 1; j < monsters.length; j++) {
        const b = monsters[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let distance = Math.hypot(dx, dy);
        const minDistance = a.radius + b.radius + 10;
        if (distance >= minDistance) continue;
        if (distance < .001) {
          const angle = ((i + 1) * 2.399 + (j + 1) * .73) % (Math.PI * 2);
          dx = Math.cos(angle); dy = Math.sin(angle); distance = 1;
        }
        const overlap = minDistance - distance;
        const nx = dx / distance;
        const ny = dy / distance;
        const aWeight = b.isBoss ? .72 : .5;
        const bWeight = a.isBoss ? .72 : .5;
        const nextAX = a.x - nx * overlap * aWeight;
        const nextAY = a.y - ny * overlap * aWeight;
        const nextBX = b.x + nx * overlap * bWeight;
        const nextBY = b.y + ny * overlap * bWeight;
        if (isWalkable(nextAX, nextAY, a.radius)) { a.x = nextAX; a.y = nextAY; }
        if (isWalkable(nextBX, nextBY, b.radius)) { b.x = nextBX; b.y = nextBY; }
      }
    }
  }
}

function update(dt) {
  if (!game || game.dead) return;
  const player = game.player;
  game.elapsed += dt;
  player.attackCooldown = Math.max(0, player.attackCooldown - dt);
  player.swing = Math.max(0, player.swing - dt);
  player.hitFlash = Math.max(0, player.hitFlash - dt);
  player.invulnerable = Math.max(0, player.invulnerable - dt);

  let mx = 0;
  let my = 0;
  if (keys.has('w') || keys.has('arrowup')) my -= 1;
  if (keys.has('s') || keys.has('arrowdown')) my += 1;
  if (keys.has('a') || keys.has('arrowleft')) mx -= 1;
  if (keys.has('d') || keys.has('arrowright')) mx += 1;
  const magnitude = Math.hypot(mx, my) || 1;
  movePlayerWithWallSlide((mx / magnitude) * player.speed * dt, (my / magnitude) * player.speed * dt);

  if (pointer.active) {
    const target = screenToWorld(pointer.x, pointer.y);
    player.facing = Math.atan2(target.y - player.y, target.x - player.x);
  }
  if ((pointer.down || keys.has(' ')) && player.attackCooldown <= 0) attack();

  game.zoneIndex = getZoneIndex(player.x, player.y);
  game.lastZone = game.zoneIndex;

  // Each huge biome keeps its own spawn clock; this continues even while off-screen.
  for (let zoneIndex = 0; zoneIndex <= 6; zoneIndex++) {
    game.spawnTimers[zoneIndex] = (game.spawnTimers[zoneIndex] ?? ZONE_SPAWN_INTERVALS[zoneIndex]) - dt;
    if (game.spawnTimers[zoneIndex] <= 0) {
      addLocalMonster(zoneIndex);
      game.spawnTimers[zoneIndex] = ZONE_SPAWN_INTERVALS[zoneIndex] * (.78 + Math.random() * .42);
    }
  }

  // Timed Ultra, Super, Unique and Eternal spawns. They do not appear as minimap markers.
  for (let tierIndex = 6; tierIndex <= 9; tierIndex++) {
    game.specialTimers[tierIndex] -= dt;
    if (game.specialTimers[tierIndex] <= 0) {
      const alreadyAlive = game.monsters.some(monster => monster.tierIndex === tierIndex && monster.isBoss);
      if (!alreadyAlive) spawnBoss(tierIndex);
      game.specialTimers[tierIndex] = alreadyAlive ? 4 : RARITIES[tierIndex].interval;
    }
  }

  // A living Super maintains five Mythic escorts. After an escort dies, another appears slowly.
  // Once the Super is defeated, no more Mythic escorts are replenished.
  const superAlive = game.monsters.some(monster => monster.tierIndex === 7 && monster.isBoss);
  if (superAlive) {
    const mythicEscorts = game.monsters.filter(monster => monster.tierIndex === 5 && monster.zoneIndex === 7).length;
    if (mythicEscorts < 5) {
      game.superMythicRespawnTimer = (game.superMythicRespawnTimer ?? 90) - dt;
      if (game.superMythicRespawnTimer <= 0) {
        const livingSuper = game.monsters.find(monster => monster.tierIndex === 7 && monster.isBoss);
        const escort = spawnMythicEscort(livingSuper);
        game.superMythicRespawnTimer = escort ? 90 : 12;
      }
    } else {
      game.superMythicRespawnTimer = 90;
    }
  }

  for (const monster of game.monsters) {
    const dx = player.x - monster.x;
    const dy = player.y - monster.y;
    const distance = Math.hypot(dx, dy) || .001;
    monster.wobble += dt * 2.2;
    monster.hitFlash = Math.max(0, monster.hitFlash - dt);
    monster.attackCooldown = Math.max(0, monster.attackCooldown - dt);
    monster.wanderTimer -= dt;

    let moveX = 0;
    let moveY = 0;
    const canSeePlayer = distance <= monster.aggroRange && hasLineOfSight(monster.x, monster.y, player.x, player.y);
    if (canSeePlayer) monster.isAggro = true;
    if (!hasLineOfSight(monster.x, monster.y, player.x, player.y) || distance > monster.aggroLeashRange) monster.isAggro = false;

    if (monster.isAggro) {
      moveX = dx / distance;
      moveY = dy / distance;
    } else {
      if (monster.wanderTimer <= 0 || Math.hypot(monster.wanderX - monster.x, monster.wanderY - monster.y) < 18) {
        const target = chooseWanderPoint(monster);
        monster.wanderX = target.x;
        monster.wanderY = target.y;
        monster.wanderTimer = 1.6 + Math.random() * 2.4;
      }
      const wanderDx = monster.wanderX - monster.x;
      const wanderDy = monster.wanderY - monster.y;
      const wanderDistance = Math.hypot(wanderDx, wanderDy) || 1;
      moveX = wanderDx / wanderDistance;
      moveY = wanderDy / wanderDistance;
    }

    if (distance > player.radius + monster.radius + 4) {
      const speedFactor = monster.isAggro ? 1 : .3;
      const nextX = monster.x + moveX * monster.speed * speedFactor * dt;
      const nextY = monster.y + moveY * monster.speed * speedFactor * dt;
      if (isWalkable(nextX, nextY, monster.radius)) {
        monster.x = nextX;
        monster.y = nextY;
      } else {
        if (isWalkable(nextX, monster.y, monster.radius)) monster.x = nextX;
        if (isWalkable(monster.x, nextY, monster.radius)) monster.y = nextY;
        monster.wanderTimer = Math.min(monster.wanderTimer, .25);
      }
    } else if (monster.attackCooldown <= 0 && player.invulnerable <= 0 && hasLineOfSight(monster.x, monster.y, player.x, player.y)) {
      player.hp -= monster.damage;
      player.lastDamager = monster.name;
      player.hitFlash = .22;
      player.invulnerable = .62;
      monster.attackCooldown = .95;
      addDamageNumber(player.x, player.y - 26, monster.damage, '#ff9ba3', monster.isBoss);
      burst(player.x, player.y, '#f4a1a3', 8);
      persistGame();
    }
    keepInsideWorld(monster);
  }

  separateMonsterBodies();
  const originalMonsterCount = game.monsters.length;
  const surviving = [];
  for (const monster of game.monsters) {
    if (monster.hp <= 0) {
      game.kills += 1;
      game.killCounts[monster.tierIndex] = (game.killCounts[monster.tierIndex] || 0) + 1;
      gainXp(monster.xp);
      burst(monster.x, monster.y, monster.color, 15);
      renderMobCollection();
    } else {
      surviving.push(monster);
    }
  }
  game.monsters = surviving;
  if (game.monsters.length !== originalMonsterCount) persistGame();

  for (const remote of remotePlayers.values()) {
    remote.x += (remote.targetX - remote.x) * Math.min(1, dt * 12);
    remote.y += (remote.targetY - remote.y) * Math.min(1, dt * 12);
  }
  for (const particle of game.particles) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vx *= Math.pow(.08, dt);
    particle.vy *= Math.pow(.08, dt);
    particle.life -= dt;
  }
  game.particles = game.particles.filter(particle => particle.life > 0);
  for (const damage of game.damageNumbers) {
    damage.life -= dt;
    damage.y -= damage.rise * dt;
  }
  game.damageNumbers = game.damageNumbers.filter(damage => damage.life > 0);

  if (player.hp <= 0) {
    player.hp = 0;
    game.dead = true;
    game.corpses = [];
    swordsPanel.hidden = true;
    mobsPanel.hidden = true;
    chatInput.blur();
    persistGame();
  }
  if (game.elapsed - (game.lastSaveAt || 0) >= 1) {
    game.lastSaveAt = game.elapsed;
    persistGame();
  }
}







function seededRandom(ix, iy) {
  let value = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
  value = Math.imul(value ^ (value >>> 13), 1274126177);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967295;
}



function drawWorldGrass(cameraX, cameraY, width, height) {
  const spacing = 86;
  const startX = Math.floor((cameraX - width / 2) / spacing) - 1;
  const endX = Math.ceil((cameraX + width / 2) / spacing) + 1;
  const startY = Math.floor((cameraY - height / 2) / spacing) - 1;
  const endY = Math.ceil((cameraY + height / 2) / spacing) + 1;
  for (let ix = startX; ix <= endX; ix++) {
    for (let iy = startY; iy <= endY; iy++) {
      const random = seededRandom(ix, iy);
      const worldX = ix * spacing + random * 46;
      const worldY = iy * spacing + seededRandom(iy, ix) * 46;
      if (worldX < WORLD.left || worldX > WORLD.right || worldY < WORLD.top || worldY > WORLD.bottom) continue;
      const sx = width / 2 + worldX - cameraX;
      const sy = height / 2 + worldY - cameraY;
      ctx.fillStyle = random > .5 ? 'rgba(205,232,173,.16)' : 'rgba(8,24,13,.22)';
      ctx.beginPath();
      ctx.ellipse(sx, sy, 1.4 + random * 1.8, 3 + random * 2, random * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function worldToScreen(x, y, cameraX, cameraY) {
  return { x: window.innerWidth / 2 + x - cameraX, y: window.innerHeight / 2 + y - cameraY };
}

function drawBiome(zone, index, cameraX, cameraY) {
  const point = worldToScreen(zone.left, zone.top, cameraX, cameraY);
  const right = point.x + zone.width;
  const bottom = point.y + zone.height;
  if (right < -80 || point.x > window.innerWidth + 80 || bottom < -80 || point.y > window.innerHeight + 80) return;
  ctx.save();
  ctx.globalAlpha = .9;
  ctx.fillStyle = zone.ground;
  ctx.fillRect(point.x, point.y, zone.width, zone.height);
  ctx.globalAlpha = .20;
  ctx.fillStyle = zone.color;
  ctx.fillRect(point.x, point.y, zone.width, zone.height);
  // No enclosing chamber outlines: biome floors flow into one another and
  // the solid winding maze walls define the walkable labyrinth instead.
  ctx.globalAlpha = .9;
  ctx.textAlign = 'center';
  ctx.font = '900 22px Inter, sans-serif';
  ctx.fillStyle = 'rgba(245,250,240,.66)';
  ctx.shadowColor = '#0b150e';
  ctx.shadowBlur = 8;
  ctx.fillText(zone.name.toUpperCase(), point.x + zone.width / 2, point.y + 74);
  ctx.font = '800 9px Inter, sans-serif';
  ctx.fillStyle = zone.color;
  ctx.fillText(index === 0 ? 'COMMON STARTING BIOME' : `${zone.name.toUpperCase()} BIOME`, point.x + zone.width / 2, point.y + 94);
  ctx.restore();
}

function drawMazeWalls(cameraX, cameraY) {
  for (const wall of MAZE_WALLS) {
    const point = worldToScreen(wall.x, wall.y, cameraX, cameraY);
    if (point.x + wall.width < -50 || point.x > window.innerWidth + 50 || point.y + wall.height < -50 || point.y > window.innerHeight + 50) continue;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.38)';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#15251a';
    ctx.fillRect(point.x, point.y, wall.width, wall.height);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#294532';
    ctx.fillRect(point.x + 5, point.y + 5, Math.max(1, wall.width - 10), Math.max(1, wall.height - 10));
    ctx.fillStyle = 'rgba(205,232,173,.10)';
    if (wall.width < wall.height) ctx.fillRect(point.x + 8, point.y + 8, 4, Math.max(1, wall.height - 16));
    else ctx.fillRect(point.x + 8, point.y + 8, Math.max(1, wall.width - 16), 4);
    ctx.restore();
  }
}

function drawGarden(cameraX, cameraY) {
  const width = window.innerWidth;
  const height = window.innerHeight;
  ctx.fillStyle = '#101a14';
  ctx.fillRect(0, 0, width, height);
  const topLeft = worldToScreen(WORLD.left, WORLD.top, cameraX, cameraY);
  ctx.save();
  ctx.fillStyle = '#1d3425';
  ctx.fillRect(topLeft.x, topLeft.y, WORLD_WIDTH, WORLD_HEIGHT);
  ctx.strokeStyle = '#0b140e';
  ctx.lineWidth = 28;
  ctx.strokeRect(topLeft.x, topLeft.y, WORLD_WIDTH, WORLD_HEIGHT);
  ctx.restore();
  for (let i = 0; i < ZONES.length; i++) drawBiome(ZONES[i], i, cameraX, cameraY);
  drawWorldGrass(cameraX, cameraY, width, height);
  // Maze walls are drawn after the biome floor and are physically solid in isWalkable().
  drawMazeWalls(cameraX, cameraY);
}


// LOCKED v0.5.0 monster art. Keep this renderer unchanged unless explicitly requested.
function drawMonster(monster, cameraX, cameraY) {
  const point = worldToScreen(monster.x, monster.y, cameraX, cameraY);
  const x = point.x;
  const y = point.y + Math.sin(monster.wobble) * Math.min(3, monster.radius * .035);
  const size = monster.radius;
  const flash = monster.hitFlash > 0;
  const color = flash ? '#ffffff' : monster.color;
  const sides = 7 + Math.min(5, Math.floor(monster.tierIndex / 2));
  const spikes = 4 + monster.tierIndex;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(monster.wobble * .035);
  ctx.shadowColor = flash ? '#ffffff' : monster.color;
  ctx.shadowBlur = monster.isBoss ? Math.min(38, 18 + size * .06) : 12;

  // Armoured, non-flower monster silhouette.
  ctx.fillStyle = flash ? '#fff' : shadeColor(monster.color, -42);
  ctx.beginPath();
  for (let i = 0; i < sides * 2; i++) {
    const angle = (Math.PI * 2 * i) / (sides * 2);
    const r = size * (i % 2 === 0 ? 1.02 : .86);
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  ctx.shadowBlur = 0;
  const gradient = ctx.createRadialGradient(-size * .28, -size * .35, size * .08, 0, 0, size * 1.1);
  gradient.addColorStop(0, flash ? '#ffffff' : shadeColor(monster.color, 45));
  gradient.addColorStop(.55, color);
  gradient.addColorStop(1, flash ? '#e8e8e8' : shadeColor(monster.color, -28));
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(0, 0, size * .79, 0, Math.PI * 2);
  ctx.fill();

  // Armour ridges/spikes grow with rarity.
  ctx.fillStyle = flash ? '#fff' : shadeColor(monster.color, -30);
  for (let i = 0; i < spikes; i++) {
    const angle = (Math.PI * 2 * i) / spikes + .15;
    const inner = size * .67;
    const outer = size * (monster.tierIndex >= 6 ? 1.14 : .98);
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle - .19) * inner, Math.sin(angle - .19) * inner);
    ctx.lineTo(Math.cos(angle) * outer, Math.sin(angle) * outer);
    ctx.lineTo(Math.cos(angle + .19) * inner, Math.sin(angle + .19) * inner);
    ctx.closePath();
    ctx.fill();
  }

  // Face plate and eyes.
  ctx.fillStyle = flash ? '#f4f4f4' : 'rgba(12,20,24,.72)';
  roundedRect(ctx, -size * .43, -size * .17, size * .86, size * .48, Math.max(4, size * .12));
  ctx.fill();
  const eyeSize = Math.max(2, size * .105);
  ctx.fillStyle = flash ? '#777' : '#f4fbef';
  ctx.beginPath();
  ctx.arc(-size * .17, size * .02, eyeSize, 0, Math.PI * 2);
  ctx.arc(size * .17, size * .02, eyeSize, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#17211b';
  ctx.beginPath();
  ctx.arc(-size * .15, size * .02, eyeSize * .42, 0, Math.PI * 2);
  ctx.arc(size * .19, size * .02, eyeSize * .42, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = flash ? '#777' : 'rgba(10,18,18,.8)';
  ctx.lineWidth = Math.max(1.5, size * .035);
  ctx.beginPath();
  ctx.moveTo(-size * .13, size * .25);
  ctx.lineTo(size * .13, size * .25);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = `900 ${Math.max(9, Math.min(16, size * .17))}px Inter, sans-serif`;
  ctx.fillStyle = flash ? '#fff' : monster.color;
  ctx.shadowColor = '#09120c';
  ctx.shadowBlur = 5;
  ctx.fillText(monster.rarity.toUpperCase(), x, y - size - 14);
  const barWidth = Math.max(46, Math.min(190, size * 2.45));
  const barY = y + size + 8;
  ctx.fillStyle = 'rgba(0,0,0,.68)';
  roundedRect(ctx, x - barWidth / 2, barY, barWidth, 7, 4);
  ctx.fill();
  ctx.fillStyle = monster.color;
  roundedRect(ctx, x - barWidth / 2, barY, barWidth * Math.max(0, monster.hp / monster.maxHp), 7, 4);
  ctx.fill();
  ctx.font = `800 ${Math.max(8, Math.min(11, size * .085))}px Inter, sans-serif`;
  ctx.fillStyle = '#f2f5ed';
  ctx.fillText(`${numberFormat.format(Math.ceil(monster.hp))} / ${numberFormat.format(monster.maxHp)} HP`, x, barY + 17);
  ctx.restore();
}



function shadeColor(hex, amount) {
  const value = hex.replace('#', '');
  const num = parseInt(value, 16);
  const r = Math.max(0, Math.min(255, (num >> 16) + amount));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 255) + amount));
  const b = Math.max(0, Math.min(255, (num & 255) + amount));
  return `rgb(${r},${g},${b})`;
}



function roundedRect(context, x, y, width, height, radius) {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
}

function drawClassicAvatarBody(context, radius, hit = false, equipped = false, swing = 0) {
  if (swing > 0 && equipped) {
    context.strokeStyle = `rgba(247,255,235,${Math.min(1, swing / .22)})`;
    context.lineWidth = 5;
    context.lineCap = 'round';
    context.beginPath();
    context.arc(0, 0, radius + 39, -.94, .94);
    context.stroke();
  }
  context.shadowColor = hit ? '#fff' : '#9ee9d2';
  context.shadowBlur = hit ? 28 : 18;
  const body = hit ? '#ffffff' : '#65c9bd';
  const gradient = context.createRadialGradient(-7, -9, 2, 0, 0, radius + 6);
  gradient.addColorStop(0, hit ? '#fff' : '#e4fff1');
  gradient.addColorStop(.35, body);
  gradient.addColorStop(1, hit ? '#e9e9e9' : '#287b81');
  context.fillStyle = gradient;
  context.beginPath();
  context.arc(0, 0, radius, 0, Math.PI * 2);
  context.fill();
  context.shadowBlur = 0;
  context.strokeStyle = hit ? '#fff' : '#d6fff0';
  context.lineWidth = 2.4;
  context.beginPath();
  context.arc(0, 0, Math.max(1, radius - 3), 0, Math.PI * 2);
  context.stroke();
  context.fillStyle = hit ? '#fff' : '#183b43';
  roundedRect(context, -10, -5, 20, 11, 5);
  context.fill();
  context.fillStyle = hit ? '#aaa' : '#f2fff1';
  context.beginPath();
  context.arc(-4, 0, 2, 0, Math.PI * 2);
  context.arc(4, 0, 2, 0, Math.PI * 2);
  context.fill();

  if (equipped) {
    context.save();
    context.translate(10, 0);
    context.rotate(-.28);
    context.lineCap = 'round';
    context.strokeStyle = '#9b6b3d';
    context.lineWidth = 5;
    context.beginPath(); context.moveTo(18, 0); context.lineTo(52, 0); context.stroke();
    context.fillStyle = '#d8d1bc';
    context.beginPath(); context.moveTo(23, -5); context.lineTo(57, 0); context.lineTo(23, 5); context.closePath(); context.fill();
    context.strokeStyle = '#ead7a8';
    context.lineWidth = 3;
    context.beginPath(); context.moveTo(18, -10); context.lineTo(18, 10); context.stroke();
    context.restore();
  }
}

// LOCKED v0.5.0 player art. Keep this renderer unchanged unless explicitly requested.
function drawPlayer(cameraX, cameraY) {
  const player = game.player;
  const point = worldToScreen(player.x, player.y, cameraX, cameraY);
  const x = point.x;
  const y = point.y;
  const hit = player.hitFlash > 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(player.facing);
  if (player.swing > 0) {
    ctx.strokeStyle = `rgba(247,255,235,${Math.min(1, player.swing / .22)})`;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, 58, -.94, .94);
    ctx.stroke();
  }
  ctx.shadowColor = hit ? '#fff' : '#9ee9d2';
  ctx.shadowBlur = hit ? 28 : 18;
  const body = hit ? '#ffffff' : '#65c9bd';
  const gradient = ctx.createRadialGradient(-7, -9, 2, 0, 0, 25);
  gradient.addColorStop(0, hit ? '#fff' : '#e4fff1');
  gradient.addColorStop(.35, body);
  gradient.addColorStop(1, hit ? '#e9e9e9' : '#287b81');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(0, 0, player.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = hit ? '#fff' : '#d6fff0';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 0, player.radius - 3, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = hit ? '#fff' : '#183b43';
  roundedRect(ctx, -10, -5, 20, 11, 5);
  ctx.fill();
  ctx.fillStyle = hit ? '#aaa' : '#f2fff1';
  ctx.beginPath();
  ctx.arc(-4, 0, 2, 0, Math.PI * 2);
  ctx.arc(4, 0, 2, 0, Math.PI * 2);
  ctx.fill();

  // The sword is drawn only while it is equipped in the bottom weapon slot.
  if (game.equippedSwordId) {
    ctx.save();
    ctx.translate(10, 0);
    ctx.rotate(-.28);
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#9b6b3d';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(52, 0); ctx.stroke();
    ctx.fillStyle = '#d8d1bc';
    ctx.beginPath(); ctx.moveTo(23, -5); ctx.lineTo(57, 0); ctx.lineTo(23, 5); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ead7a8';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(18, -10); ctx.lineTo(18, 10); ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,.7)';
  ctx.font = '800 11px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(game.name, x, y - 30);
  ctx.restore();
}





function drawRemotePlayer(remote, cameraX, cameraY) {
  const point = worldToScreen(remote.x, remote.y, cameraX, cameraY);
  ctx.save();
  ctx.translate(point.x, point.y);
  ctx.rotate(remote.facing || 0);
  drawClassicAvatarBody(ctx, 19, false, Boolean(remote.equippedSwordId), 0);
  ctx.restore();
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '800 10px Inter, sans-serif';
  ctx.fillStyle = '#e6f6ea';
  ctx.shadowColor = '#111'; ctx.shadowBlur = 5;
  ctx.fillText(`${remote.name} · LVL ${remote.level}`, point.x, point.y - 31);
  ctx.restore();
}



function drawCorpse(corpse, cameraX, cameraY) {
  const point = worldToScreen(corpse.x, corpse.y, cameraX, cameraY);
  ctx.save();
  ctx.translate(point.x, point.y);
  ctx.rotate((corpse.facing || 0) + Math.PI / 2);
  ctx.globalAlpha = .62;
  drawClassicAvatarBody(ctx, 19, true, Boolean(corpse.equippedSwordId), 0);
  ctx.restore();
}



function drawDeathAvatar() {
  const c = deathAvatarCtx;
  c.clearRect(0, 0, deathAvatar.width, deathAvatar.height);
  c.save();
  c.translate(50, 46);
  c.rotate(-.45);
  drawClassicAvatarBody(c, 19, true, false, 0);
  c.restore();
}



function drawParticlesAndNumbers(cameraX, cameraY) {
  for (const particle of game.particles) {
    const x = window.innerWidth / 2 + particle.x - cameraX;
    const y = window.innerHeight / 2 + particle.y - cameraY;
    ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(x, y, particle.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const damage of game.damageNumbers) {
    const x = window.innerWidth / 2 + damage.x - cameraX;
    const y = window.innerHeight / 2 + damage.y - cameraY;
    ctx.save();
    ctx.globalAlpha = Math.max(0, damage.life / damage.maxLife);
    ctx.fillStyle = damage.color;
    ctx.font = `${damage.critical ? '900 16px' : '800 13px'} Inter, sans-serif`;
    ctx.textAlign = 'center';
    ctx.shadowColor = '#101a10';
    ctx.shadowBlur = 4;
    ctx.fillText(damage.text, x, y);
    ctx.restore();
  }
}

function drawMinimap() {
  const width = minimap.width;
  const height = minimap.height;
  miniCtx.clearRect(0, 0, width, height);
  miniCtx.fillStyle = 'rgba(10,22,13,.98)';
  miniCtx.fillRect(0, 0, width, height);
  const pad = 7;
  const mapW = width - pad * 2;
  const mapH = height - pad * 2;
  const mapX = x => pad + ((x - WORLD.left) / WORLD_WIDTH) * mapW;
  const mapY = y => pad + ((y - WORLD.top) / WORLD_HEIGHT) * mapH;
  for (const zone of ZONES) {
    miniCtx.globalAlpha = .74;
    miniCtx.fillStyle = zone.color;
    miniCtx.fillRect(mapX(zone.left), mapY(zone.top), zone.width / WORLD_WIDTH * mapW, zone.height / WORLD_HEIGHT * mapH);
  }
  miniCtx.globalAlpha = 1;
  miniCtx.fillStyle = '#15251a';
  for (const wall of MAZE_WALLS) {
    miniCtx.fillRect(mapX(wall.x), mapY(wall.y), Math.max(1, wall.width / WORLD_WIDTH * mapW), Math.max(1, wall.height / WORLD_HEIGHT * mapH));
  }
  // Only the player is shown; bosses and other mobs are deliberately hidden from the minimap.
  miniCtx.fillStyle = '#fff';
  miniCtx.beginPath();
  miniCtx.arc(mapX(game.player.x), mapY(game.player.y), 3.7, 0, Math.PI * 2);
  miniCtx.fill();
  miniCtx.strokeStyle = '#15271b';
  miniCtx.lineWidth = 1.2;
  miniCtx.stroke();
  miniCtx.strokeStyle = 'rgba(230,243,221,.58)';
  miniCtx.lineWidth = 1;
  miniCtx.strokeRect(pad, pad, mapW, mapH);
}


function draw() {
  if (!game) return;
  const cameraX = game.player.x;
  const cameraY = game.player.y;
  drawGarden(cameraX, cameraY);
  for (const monster of game.monsters) drawMonster(monster, cameraX, cameraY);
  for (const remote of remotePlayers.values()) drawRemotePlayer(remote, cameraX, cameraY);
  drawParticlesAndNumbers(cameraX, cameraY);
  if (!game.dead) drawPlayer(cameraX, cameraY);
  drawCanvasHud();
}



function updateHud(force = false) {
  if (!game) return;
  const now = performance.now();
  if (!force && now - lastUiUpdate < 90) return;
  lastUiUpdate = now;
  const player = game.player;
  document.querySelector('#hud-name').textContent = game.name;
  document.querySelector('#hud-level').textContent = `LVL ${player.level}`;
  document.querySelector('#hp-label').textContent = `${Math.ceil(player.hp)} / ${player.maxHp}`;
  document.querySelector('#hp-fill').style.width = `${Math.max(0, player.hp / player.maxHp) * 100}%`;
  document.querySelector('#xp-label').textContent = `${player.xp} / ${player.nextXp}`;
  document.querySelector('#xp-fill').style.width = `${Math.max(0, player.xp / player.nextXp) * 100}%`;
  chatOnlineCount.textContent = networkReady ? `${remotePlayers.size + 1} ONLINE` : 'LOCAL';
}

const canvasUi = { hits: [], chatFocused: false, hoverKey: null, pressedKey: null, drag: null };

function uiHit(id, x, y, width, height, extra = {}) {
  canvasUi.hits.push({ id, x, y, width, height, key: extra.key || id, ...extra });
}

function hitCanvasUi(x, y) {
  for (let i = canvasUi.hits.length - 1; i >= 0; i--) {
    const hit = canvasUi.hits[i];
    if (x >= hit.x && y >= hit.y && x <= hit.x + hit.width && y <= hit.y + hit.height) return hit;
  }
  return null;
}

function canvasPanel(x, y, width, height, fill = 'rgba(8,17,11,.86)', stroke = 'rgba(189,222,185,.22)', radius = 9) {
  ctx.save();
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1;
  roundedRect(ctx, x, y, width, height, radius);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function canvasText(text, x, y, size = 10, color = '#edf5e9', weight = 800, align = 'left') {
  ctx.save();
  ctx.font = `${weight} ${size}px Inter, Arial, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = color;
  ctx.fillText(String(text), x, y);
  ctx.restore();
}

function canvasButton(text, x, y, width, height, id, accent = false, danger = false, fontSize = 10) {
  const hover = canvasUi.hoverKey === id;
  const pressed = canvasUi.pressedKey === id;
  let fill = accent ? 'rgba(169,223,133,.18)' : 'rgba(8,17,11,.88)';
  let stroke = accent ? 'rgba(169,223,133,.62)' : 'rgba(189,222,185,.24)';
  let textColor = accent ? '#d7f6c7' : '#e8f2e3';
  if (danger) {
    fill = pressed ? 'rgba(135,25,32,.98)' : hover ? 'rgba(205,53,62,.96)' : 'rgba(112,29,35,.90)';
    stroke = hover || pressed ? '#ff9a9f' : 'rgba(236,105,112,.62)';
    textColor = '#fff4f4';
  } else if (pressed) {
    fill = accent ? 'rgba(123,185,92,.42)' : 'rgba(46,76,49,.98)';
    stroke = '#c8edb5';
    textColor = '#ffffff';
  } else if (hover) {
    fill = accent ? 'rgba(169,223,133,.32)' : 'rgba(42,72,45,.96)';
    stroke = '#a9df85';
    textColor = '#ffffff';
  }
  canvasPanel(x, y, width, height, fill, stroke, 7);
  canvasText(text, x + width / 2, y + height / 2 + fontSize * .34, fontSize, textColor, danger ? 900 : 850, 'center');
  uiHit(id, x, y, width, height);
}

function drawCanvasHud() {
  if (!game) return;
  const w = window.innerWidth;
  const h = window.innerHeight;
  const compact = w < 700;
  canvasUi.hits = [];

  const topGradient = ctx.createLinearGradient(0, 0, 0, 92);
  topGradient.addColorStop(0, 'rgba(8,17,11,.92)');
  topGradient.addColorStop(1, 'rgba(8,17,11,.38)');
  ctx.fillStyle = topGradient;
  ctx.fillRect(0, 0, w, 88);
  ctx.strokeStyle = 'rgba(189,222,185,.12)';
  ctx.beginPath(); ctx.moveTo(0, 87.5); ctx.lineTo(w, 87.5); ctx.stroke();
  canvasText(game.name, 16, 22, 12, '#f2f6ed', 900);
  canvasText(`LVL ${game.player.level}`, 216, 22, 10, '#b8e995', 900, 'right');
  const barX = 16, barW = compact ? 174 : 214;
  canvasText('HEALTH', barX, 39, 8, '#c2d1bc', 900);
  canvasText(`${Math.ceil(game.player.hp)} / ${game.player.maxHp}`, barX + barW, 39, 8, '#dbe6d5', 800, 'right');
  ctx.fillStyle = 'rgba(255,255,255,.13)'; roundedRect(ctx, barX, 44, barW, 6, 4); ctx.fill();
  ctx.fillStyle = '#e56e79'; roundedRect(ctx, barX, 44, barW * Math.max(0, game.player.hp / game.player.maxHp), 6, 4); ctx.fill();
  const xpW = Math.max(98, barW - 74);
  canvasText('XP', barX, 65, 8, '#c2d1bc', 900);
  canvasText(`${game.player.xp} / ${game.player.nextXp}`, barX + xpW, 65, 8, '#dbe6d5', 800, 'right');
  ctx.fillStyle = 'rgba(255,255,255,.13)'; roundedRect(ctx, barX, 70, xpW, 4, 3); ctx.fill();
  ctx.fillStyle = '#a9df85'; roundedRect(ctx, barX, 70, xpW * Math.max(0, game.player.xp / game.player.nextXp), 4, 3); ctx.fill();
  const levelX = barX + xpW + 12;
  const levelW = barW - xpW - 12;
  canvasPanel(levelX, 58, levelW, 20, 'rgba(169,223,133,.12)', 'rgba(169,223,133,.38)', 5);
  canvasText(`LEVEL ${game.player.level}`, levelX + levelW / 2, 71, 7, '#c7eead', 900, 'center');

  const status = networkReady ? `${remotePlayers.size + 1} ONLINE` : (onlineLabel.textContent || 'SETUP REQUIRED');
  canvasText(status, w - 66, 25, compact ? 7 : 8, networkReady ? '#a9df85' : '#aab7a5', 900, 'right');
  canvasButton('×', w - 50, 8, 38, 38, 'back', false, true, 24);
  canvasText(`${Math.round(smoothedFps || 0)} FPS  ·  ${Math.round(currentFrameMs)} MS`, w - 12, 62, 8, '#b7c9b0', 800, 'right');

  const chatW = compact ? Math.min(228, w - 28) : Math.min(310, Math.max(250, w * .25));
  const chatH = compact ? 120 : 134;
  const chatX = 14;
  const chatY = h - (compact ? 218 : 222);
  canvasPanel(chatX, chatY, chatW, chatH, 'rgba(8,17,11,.83)', 'rgba(189,222,185,.18)', 8);
  canvasText('GARDEN CHAT', chatX + 10, chatY + 17, 8, '#b8d6a6', 900);
  canvasText(networkReady ? `${remotePlayers.size + 1} ONLINE` : 'LOCAL CHAT', chatX + chatW - 10, chatY + 17, 7, '#8fa38b', 800, 'right');
  const messages = [...chatLines.children].slice(-4);
  let lineY = chatY + 36;
  for (const line of messages) {
    const isBoss = line.classList.contains('boss');
    const isUser = line.classList.contains('user');
    canvasText(line.textContent.slice(0, compact ? 36 : 52), chatX + 10, lineY, 9, isBoss ? '#ffdc82' : (isUser ? '#e4eddf' : '#b5d99a'), isBoss ? 900 : 600);
    lineY += 16;
  }
  const inputY = chatY + chatH - 32;
  canvasPanel(chatX + 8, inputY, chatW - 44, 24, canvasUi.chatFocused ? 'rgba(30,53,35,.96)' : 'rgba(255,255,255,.055)', canvasUi.chatFocused ? 'rgba(169,223,133,.72)' : 'rgba(189,222,185,.16)', 5);
  const inputText = chatInput.value || (canvasUi.chatFocused ? '' : 'Click here to type a message...');
  canvasText(inputText.slice(0, compact ? 24 : 37) || ' ', chatX + 15, inputY + 16, 8, chatInput.value ? '#edf5e9' : '#82967e', 500);
  canvasButton('➤', chatX + chatW - 32, inputY, 24, 24, 'chat-send', true, false, 12);
  uiHit('chat', chatX + 5, inputY - 2, chatW - 54, 29);

  const toggleX = 14;
  const toggleW = compact ? 118 : 136;
  const toggleH = 33;
  const swordY = h - 82;
  const mobsY = h - 43;
  canvasButton('⚔  SWORDS  [Z]', toggleX, swordY, toggleW, toggleH, 'swords');
  canvasButton('👾  MOBS  [V]', toggleX, mobsY, toggleW, toggleH, 'mobs');

  const slotSize = compact ? 58 : 68;
  const slotX = Math.round(w / 2 - slotSize / 2);
  const slotY = h - slotSize - 12;
  const equipped = game.inventory.find(item => item.id === game.equippedSwordId) || null;
  const isSlotHover = canvasUi.hoverKey === 'weapon-slot' || (canvasUi.drag && canvasUi.drag.moved);
  const slotStroke = canvasUi.pressedKey === 'weapon-slot' ? '#ffffff' : (isSlotHover ? '#a9df85' : (equipped ? equipped.color : 'rgba(190,207,185,.52)'));
  canvasPanel(slotX, slotY, slotSize, slotSize, isSlotHover ? 'rgba(33,66,39,.97)' : 'rgba(9,18,12,.90)', slotStroke, 10);
  if (equipped) {
    drawSwordIconAt(ctx, slotX + slotSize / 2, slotY + slotSize / 2, slotSize * .56, equipped.color || '#c99b60');
  }
  canvasText('1', slotX + 7, slotY + 12, 8, '#8da18a', 900);
  uiHit('weapon-slot', slotX, slotY, slotSize, slotSize);

  // Touch movement controls are also Canvas controls, never DOM buttons.
  if (compact) {
    const bx = w - 126, by = h - 126, d = 34, gap = 4;
    canvasButton('▲', bx + d + gap, by, d, d, 'move-up', false, false, 12);
    canvasButton('◀', bx, by + d + gap, d, d, 'move-left', false, false, 12);
    canvasButton('▼', bx + d + gap, by + d + gap, d, d, 'move-down', false, false, 12);
    canvasButton('▶', bx + (d + gap) * 2, by + d + gap, d, d, 'move-right', false, false, 12);
  }

  drawMinimap();
  const mapSize = compact ? 104 : 132;
  const mapFrame = mapSize + 12;
  const mapX = w - mapFrame - 12;
  const mapY = h - mapFrame - 12;
  canvasPanel(mapX, mapY, mapFrame, mapFrame + 18, 'rgba(8,17,11,.84)', 'rgba(189,222,185,.22)', 8);
  ctx.drawImage(minimap, mapX + 6, mapY + 6, mapSize, mapSize);
  canvasText('WORLD MAP', mapX + mapFrame / 2, mapY + mapSize + 15, 7, '#b3c8aa', 900, 'center');

  if (!swordsPanel.hidden) drawCanvasInventoryPanel('swords', w, h, compact);
  if (!mobsPanel.hidden) drawCanvasInventoryPanel('mobs', w, h, compact);

  if (canvasUi.drag) {
    const sword = game.inventory.find(item => item.id === canvasUi.drag.swordId);
    if (sword) {
      ctx.save(); ctx.globalAlpha = .9; ctx.shadowColor = sword.color; ctx.shadowBlur = 16;
      drawSwordIconAt(ctx, pointer.x, pointer.y, 52, sword.color || '#c99b60'); ctx.restore();
      canvasText('DROP IN SLOT', pointer.x, pointer.y + 38, 8, '#e9f7db', 900, 'center');
    }
  }

  if (game.dead) drawCanvasDeathScreen(w, h);
  if (isReturningToMenu) drawCanvasLoading(w, h);
}

function drawSwordIconAt(context, centerX, centerY, size, color) {
  context.save();
  context.translate(centerX - size / 2, centerY - size / 2);
  drawSwordIconOn(context, size, color);
  context.restore();
}

function drawMonsterCollectionArt(tierIndex, centerX, centerY, clipX, clipY, clipW, clipH, w, h, unlocked) {
  const rarity = RARITIES[tierIndex];
  const preview = {
    tierIndex, zoneIndex: tierIndex, rarity: rarity.name, name: `${rarity.name} ${rarity.kind}`,
    kind: rarity.kind, color: rarity.color, hp: rarity.hp, maxHp: rarity.hp,
    speed: rarity.speed, damage: rarity.damage, xp: rarity.xp, radius: 25,
    x: centerX - w / 2, y: centerY - h / 2, homeX: 0, homeY: 0, wanderX: 0, wanderY: 0,
    wanderTimer: 0, attackCooldown: 0, hitFlash: 0, wobble: 0, aggroRange: 0,
    aggroLeashRange: 0, isAggro: false, isBoss: false, vx: 0, vy: 0
  };
  ctx.save();
  ctx.beginPath(); ctx.rect(clipX, clipY, clipW, clipH); ctx.clip();
  // Keep the original monster drawing unchanged, but scale its portrait around
  // the exact centre so even the largest rarity silhouettes fit their tile.
  ctx.translate(centerX, centerY);
  ctx.scale(.82, .82);
  ctx.translate(-centerX, -centerY);
  ctx.globalAlpha = unlocked ? 1 : .23;
  // drawMonster uses worldToScreen; offset the preview so its screen point is
  // exactly (centerX, centerY), regardless of the viewport dimensions.
  preview.x = centerX - window.innerWidth / 2;
  preview.y = centerY - window.innerHeight / 2;
  drawMonster(preview, 0, 0);
  ctx.restore();
}

function drawCanvasTooltip(x, y, width, lines) {
  const height = 16 + lines.length * 15;
  canvasPanel(x, y, width, height, 'rgba(7,14,9,.98)', 'rgba(221,235,214,.42)', 6);
  lines.forEach((line, index) => canvasText(line.text, x + 9, y + 16 + index * 15, 8, line.color, 900));
}

function drawCanvasInventoryPanel(type, w, h, compact) {
  const isSwords = type === 'swords';
  const width = Math.min(w - 28, compact ? 330 : 390);
  const x = 14;
  const height = isSwords ? 164 : 222;
  const y = Math.max(96, h - (isSwords ? 264 : 322));
  canvasPanel(x, y, width, height, 'rgba(8,17,11,.97)', 'rgba(189,222,185,.36)', 10);
  canvasText(isSwords ? '⚔  SWORDS' : '👾  MOBS', x + 14, y + 23, 11, '#f0f6eb', 900);
  canvasText(isSwords ? 'DRAG A SWORD TO SLOT 1' : 'DISCOVERED CREATURES', x + width - 42, y + 22, 7, '#8fa38b', 800, 'right');
  uiHit('panel-block', x + 2, y + 30, width - 4, height - 32, { key: `${type}-panel` });
  canvasButton('×', x + width - 32, y + 5, 24, 24, `${type}-close`, false, true, 16);

  if (isSwords) {
    const available = game.inventory.filter(item => item.id !== game.equippedSwordId);
    if (!available.length) {
      canvasText(game.equippedSwordId ? 'Your sword is equipped in the bottom slot.' : 'No swords in your inventory.', x + 14, y + 86, 9, '#9bac96', 600);
      return;
    }
    const cols = 4;
    const gap = 8;
    const cellW = Math.floor((width - 28 - gap * (cols - 1)) / cols);
    const cellH = 112;
    let swordTooltip = null;
    available.slice(0, 8).forEach((sword, index) => {
      const col = index % cols, row = Math.floor(index / cols);
      const cx = x + 14 + col * (cellW + gap);
      const cy = y + 40 + row * cellH;
      const hovered = canvasUi.hoverKey === sword.id;
      canvasPanel(cx, cy, cellW, 104, hovered ? 'rgba(255,255,255,.14)' : 'rgba(255,255,255,.045)', sword.color || '#a7aaa3', 8);
      const iconSize = Math.min(48, cellW * .66);
      drawSwordIconAt(ctx, cx + cellW / 2, cy + 39, iconSize, sword.color || '#c99b60');
      canvasText(sword.name.slice(0, 14), cx + cellW / 2, cy + 82, 8, '#edf5e9', 800, 'center');
      canvasText(sword.rarity, cx + cellW / 2, cy + 94, 7, sword.color || '#c99b60', 800, 'center');
      uiHit('sword-item', cx, cy, cellW, 104, { swordId: sword.id, key: sword.id });
      if (hovered) swordTooltip = { sword, cx, cy, cellW };
    });
    if (swordTooltip) {
      const tipW = 112;
      const tipX = Math.max(8, Math.min(w - tipW - 8, swordTooltip.cx + swordTooltip.cellW / 2 - tipW / 2));
      const tipY = Math.min(h - 32, swordTooltip.cy + 106);
      drawCanvasTooltip(tipX, tipY, tipW, [{ text: `Damage: ${swordTooltip.sword.damage}`, color: '#ff696f' }]);
    }
    return;
  }

  const cols = 5;
  const gap = 5;
  const cellW = (width - 24 - gap * (cols - 1)) / cols;
  const cellH = 84;
  let mobTooltip = null;
  RARITIES.forEach((rarity, index) => {
    const col = index % cols, row = Math.floor(index / cols);
    const cx = x + 12 + col * (cellW + gap);
    const cy = y + 39 + row * cellH;
    const kills = game.killCounts[index] || 0;
    const unlocked = kills > 0;
    const hovered = canvasUi.hoverKey === `mob-${index}`;
    canvasPanel(cx, cy, cellW, 78, hovered ? 'rgba(255,255,255,.12)' : 'rgba(255,255,255,.035)', unlocked ? rarity.color : 'rgba(160,174,157,.22)', 6);
    const portraitW = Math.min(48, cellW - 8);
    drawMonsterCollectionArt(index, cx + cellW / 2, cy + 27, cx + 3, cy + 2, cellW - 6, 48, w, h, unlocked);
    if (!unlocked) canvasText('🔒', cx + cellW / 2, cy + 33, 15, '#d4ded0', 900, 'center');
    canvasText(unlocked ? rarity.name : 'LOCKED', cx + cellW / 2, cy + 59, 7, unlocked ? rarity.color : '#738071', 900, 'center');
    canvasText(unlocked ? `${kills} KILLS` : '???', cx + cellW / 2, cy + 70, 6.5, '#aebba8', 700, 'center');
    uiHit('mob-item', cx, cy, cellW, 78, { key: `mob-${index}` });
    if (hovered) mobTooltip = { rarity, cx, cy };
  });
  if (mobTooltip) {
    const tipW = 142;
    let tipX = mobTooltip.cx + cellW + 8;
    if (tipX + tipW > w - 8) tipX = Math.max(8, mobTooltip.cx - tipW - 8);
    const tipY = Math.max(72, Math.min(h - 54, mobTooltip.cy + 8));
    drawCanvasTooltip(tipX, tipY, tipW, [
      { text: `Heal: ${numberFormat.format(mobTooltip.rarity.hp)}`, color: '#8de99b' },
      { text: `Body Damage: ${numberFormat.format(mobTooltip.rarity.damage)}`, color: '#ff696f' }
    ]);
  }
}

function drawCanvasDeathScreen(w, h) {
  ctx.fillStyle = 'rgba(4,10,6,.78)';
  ctx.fillRect(0, 0, w, h);
  const cardW = Math.min(360, w - 34);
  const cardH = 370;
  const x = (w - cardW) / 2;
  const y = (h - cardH) / 2;
  canvasPanel(x, y, cardW, cardH, 'rgba(18,31,22,.98)', 'rgba(222,139,145,.54)', 14);
  canvasText('YOU WERE DEFEATED BY', w / 2, y + 42, 9, '#f0a0a5', 900, 'center');
  canvasText((game.player.lastDamager || 'UNKNOWN').toUpperCase().slice(0, 28), w / 2, y + 76, 22, '#f4f7f0', 900, 'center');
  ctx.save(); ctx.translate(w / 2, y + 145); ctx.rotate(-.52); drawClassicAvatarBody(ctx, 25, true, Boolean(game.equippedSwordId), 0); ctx.restore();
  canvasText(`LEVEL ${game.player.level}  ·  ${game.kills} MONSTERS DEFEATED`, w / 2, y + 204, 8, '#b2c2ad', 800, 'center');
  canvasButton('RESTART', x + 48, y + 242, cardW - 96, 43, 'restart', true);
  canvasButton('BACK', x + 48, y + 298, cardW - 96, 36, 'death-back');
}

function drawCanvasLoading(w, h) {
  ctx.fillStyle = 'rgba(4,10,6,.80)';
  ctx.fillRect(0, 0, w, h);
  canvasText('LOADING...', w / 2, h / 2 + 6, 19, '#eaf4e5', 900, 'center');
  ctx.strokeStyle = 'rgba(169,223,133,.18)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(w / 2, h / 2 - 28, 15, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#a9df85'; ctx.beginPath(); ctx.arc(w / 2, h / 2 - 28, 15, -Math.PI / 2, Math.PI * .65); ctx.stroke();
}

function equipSwordById(swordId) {
  if (!game) return;
  if (!game.inventory.some(item => item.id === swordId)) return;
  game.equippedSwordId = swordId;
  renderInventory();
  drawWeaponSlot();
  persistGame();
}

function dispatchCanvasUiAction(hit) {
  if (!hit || !game) return;
  if (game.dead) {
    if (hit.id === 'restart') restartAfterDeath();
    else if (hit.id === 'death-back' || hit.id === 'back') backToMenu();
    return;
  }
  if (hit.id === 'back') { backToMenu(); return; }
  if (hit.id === 'chat') {
    canvasUi.chatFocused = true;
    chatInput.focus({ preventScroll: true });
    return;
  }
  if (hit.id === 'chat-send') { chatForm.requestSubmit(); return; }
  if (hit.id === 'swords') { toggleInventory('swords'); return; }
  if (hit.id === 'mobs') { toggleInventory('mobs'); return; }
  if (hit.id === 'swords-close') { swordsPanel.hidden = true; document.querySelector('#swords-toggle').setAttribute('aria-expanded', 'false'); return; }
  if (hit.id === 'mobs-close') { mobsPanel.hidden = true; document.querySelector('#mobs-toggle').setAttribute('aria-expanded', 'false'); return; }
  if (hit.id === 'weapon-slot') {
    if (game.equippedSwordId) {
      game.equippedSwordId = null;
      renderInventory(); drawWeaponSlot(); persistGame();
    } else {
      swordsPanel.hidden = false;
      mobsPanel.hidden = true;
      document.querySelector('#swords-toggle').setAttribute('aria-expanded', 'true');
      document.querySelector('#mobs-toggle').setAttribute('aria-expanded', 'false');
      renderInventory();
    }
    return;
  }
  if (hit.id === 'sword-item' && hit.swordId) { equipSwordById(hit.swordId); return; }
  if (hit.id === 'move-up') keys.add('arrowup');
  if (hit.id === 'move-down') keys.add('arrowdown');
  if (hit.id === 'move-left') keys.add('arrowleft');
  if (hit.id === 'move-right') keys.add('arrowright');
}

function handleCanvasPointerDown(x, y) {
  if (!game || isReturningToMenu) return true;
  const hit = hitCanvasUi(x, y);
  if (!hit) {
    if (!game.dead) { pointer.down = true; attack(); }
    return game.dead;
  }
  canvasUi.pressedKey = hit.key;
  canvasUi.downHit = hit;
  if (hit.id === 'sword-item' && hit.swordId && !game.dead) {
    const sword = game.inventory.find(item => item.id === hit.swordId);
    canvasUi.drag = sword ? { swordId: sword.id, key: hit.key, startX: x, startY: y, moved: false } : null;
  }
  if (hit.id.startsWith('move-') && !game.dead) {
    const map = { 'move-up': 'arrowup', 'move-down': 'arrowdown', 'move-left': 'arrowleft', 'move-right': 'arrowright' };
    keys.add(map[hit.id]);
  }
  return true;
}

function handleCanvasPointerUp(x, y) {
  if (!game) return;
  const hit = hitCanvasUi(x, y);
  if (canvasUi.drag) {
    const drag = canvasUi.drag;
    if (hit && hit.id === 'weapon-slot') equipSwordById(drag.swordId);
    else if (!drag.moved && hit && hit.id === 'sword-item' && hit.swordId === drag.swordId) equipSwordById(drag.swordId);
    canvasUi.drag = null;
    canvasUi.downHit = null;
    canvasUi.pressedKey = null;
    return;
  }
  const downHit = canvasUi.downHit;
  if (downHit && hit && downHit.key === hit.key) dispatchCanvasUiAction(downHit);
  if (downHit && downHit.id.startsWith('move-')) {
    const map = { 'move-up': 'arrowup', 'move-down': 'arrowdown', 'move-left': 'arrowleft', 'move-right': 'arrowright' };
    keys.delete(map[downHit.id]);
  }
  canvasUi.downHit = null;
  canvasUi.pressedKey = null;
  pointer.down = false;
  if (game.dead) draw();
}

function loop(now) {
  if (!game) return;
  const rawDt = Math.max(0, (now - lastFrame) / 1000);
  const dt = Math.min(rawDt, .04);
  currentFrameMs = rawDt * 1000;
  const instantFps = rawDt > 0 ? 1 / rawDt : 0;
  smoothedFps = smoothedFps ? smoothedFps * .88 + instantFps * .12 : instantFps;
  lastFrame = now;
  update(dt);
  draw();
  updateHud();
  if (!game.dead) animationFrame = requestAnimationFrame(loop);
}

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  const typing = event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement;
  if (typing) return;
  if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key) && game && !gameScreen.hidden) {
    event.preventDefault();
  }
  if (key === 'escape' && game && !game.dead) { if (!swordsPanel.hidden) swordsPanel.hidden = true; else if (!mobsPanel.hidden) mobsPanel.hidden = true; else if (canvasUi.chatFocused) { chatInput.blur(); canvasUi.chatFocused = false; } return; }
  if (key === 'z' && game && !game.dead && !event.repeat) { toggleInventory('swords'); return; }
  if (key === 'v' && game && !game.dead && !event.repeat) { toggleInventory('mobs'); return; }
  if (key === '1' && game && !game.dead && !event.repeat) { weaponSlot.click(); return; }
  keys.add(key);
  if (key === ' ' && game && !game.dead && !event.repeat) attack();
});
window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
chatInput.addEventListener('blur', () => { canvasUi.chatFocused = false; });
window.addEventListener('blur', () => { keys.clear(); if (game) pointer.down = false; });

canvas.addEventListener('pointermove', (event) => {
  const rect = canvas.getBoundingClientRect();
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.active = true;
  if (canvasUi.drag) {
    if (Math.hypot(event.clientX - rect.left - canvasUi.drag.startX, event.clientY - rect.top - canvasUi.drag.startY) > 6) canvasUi.drag.moved = true;
  }
  const hovered = hitCanvasUi(event.clientX - rect.left, event.clientY - rect.top);
  canvasUi.hoverKey = hovered ? hovered.key : null;
  canvas.style.cursor = canvasUi.drag ? 'grabbing' : (hovered ? 'pointer' : 'crosshair');
  if (game && game.dead) draw();
});
canvas.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.active = true;
  const rect = canvas.getBoundingClientRect();
  const handled = handleCanvasPointerDown(event.clientX - rect.left, event.clientY - rect.top);
  if (handled) {
    pointer.down = false;
    if (canvas.setPointerCapture) canvas.setPointerCapture(event.pointerId);
    if (game && game.dead) draw();
    return;
  }
  pointer.down = true;
  attack();
});
canvas.addEventListener('pointerup', (event) => {
  const rect = canvas.getBoundingClientRect();
  handleCanvasPointerUp(event.clientX - rect.left, event.clientY - rect.top);
});
window.addEventListener('pointerup', (event) => {
  if (!game || !canvasUi.downHit && !canvasUi.drag) { pointer.down = false; return; }
  const rect = canvas.getBoundingClientRect();
  handleCanvasPointerUp(event.clientX - rect.left, event.clientY - rect.top);
});
canvas.addEventListener('pointercancel', () => {
  canvasUi.drag = null; canvasUi.downHit = null; canvasUi.pressedKey = null; pointer.down = false;
  keys.delete('arrowup'); keys.delete('arrowdown'); keys.delete('arrowleft'); keys.delete('arrowright');
});
canvas.addEventListener('contextmenu', (event) => event.preventDefault());

// Simple touch D-pad for phones and tablets.
document.querySelectorAll('[data-move]').forEach((button) => {
  const keyByMove = { up: 'arrowup', down: 'arrowdown', left: 'arrowleft', right: 'arrowright' };
  const key = keyByMove[button.dataset.move];
  button.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    keys.add(key);
    button.setPointerCapture(event.pointerId);
  });
  const release = () => keys.delete(key);
  button.addEventListener('pointerup', release);
  button.addEventListener('pointercancel', release);
  button.addEventListener('lostpointercapture', release);
});

window.addEventListener('beforeunload', persistGame);
window.addEventListener('pagehide', persistGame);
