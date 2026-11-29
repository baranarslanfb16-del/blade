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

const WORLD = { left: -3100, right: 1800, top: -1250, bottom: 3000 };
const WORLD_WIDTH = WORLD.right - WORLD.left;
const WORLD_HEIGHT = WORLD.bottom - WORLD.top;
const MAP_PATH_HALF_WIDTH = 88;
const MAP_VERSION = 'connected-garden-v05';
const numberFormat = new Intl.NumberFormat('en-US');

// Original connected Garden layout from the v0.5.0 project. Keep these positions,
// proportions, rooms and paths unchanged unless the user explicitly asks otherwise.
const ZONES = [
  { name: 'Common', color: '#a7aaa3', ground: '#31543b', x: -1190, y: 35, radius: 336 },
  { name: 'Unusual', color: '#79d45e', ground: '#3e603a', x: -870, y: -650, radius: 308 },
  { name: 'Rare', color: '#65a9f3', ground: '#344f62', x: -200, y: -720, radius: 325 },
  { name: 'Epic', color: '#b57ce8', ground: '#4d4264', x: 500, y: -690, radius: 347 },
  { name: 'Legendary', color: '#f2a64f', ground: '#665038', x: 1190, y: -420, radius: 437 },
  { name: 'Mythic', color: '#ec637c', ground: '#633c4b', x: 1210, y: 360, radius: 459 },
  { name: 'Ultra', color: '#f5df63', ground: '#625c35', x: 850, y: 1400, radius: 526 },
  { name: 'Super', color: '#ef79c9', ground: '#62445e', x: -150, y: 1400, radius: 560 },
  { name: 'Unique', color: '#54e0d0', ground: '#355e5a', x: -1450, y: 1400, radius: 627 },
  { name: 'Eternal', color: '#d7d0ff', ground: '#4a4567', x: -2350, y: 2300, radius: 627 }
];

const MAP_ROUTES = [
  // v0.5.0 Garden paths: fixed visual asset; do not alter unless the user explicitly asks.
  { tier: 0, points: [[-1190, 35], [-1130, -180], [-1050, -355], [-970, -490], [-870, -650]] },
  { tier: 1, points: [[-870, -650], [-650, -685], [-420, -700], [-200, -720]] },
  { tier: 2, points: [[-200, -720], [30, -725], [270, -710], [500, -690]] },
  { tier: 3, points: [[500, -690], [760, -660], [990, -565], [1190, -420]] },
  { tier: 4, points: [[1190, -420], [1330, -205], [1320, 45], [1210, 360]] },
  { tier: 5, points: [[1210, 360], [1050, 650], [950, 980], [850, 1400]] },
  { tier: 6, points: [[850, 1400], [550, 1430], [200, 1410], [-150, 1400]] },
  { tier: 7, points: [[-150, 1400], [-500, 1420], [-900, 1435], [-1450, 1400]] },
  { tier: 8, points: [[-1450, 1400], [-1650, 1540], [-1850, 1700]] },
  { tier: 2, points: [[-500, -705], [-560, -500], [-430, -390], [-245, -410]] },
  { tier: 3, points: [[410, -700], [360, -485], [500, -360], [700, -385]] },
  { tier: 5, points: [[1215, 220], [1450, 170], [1590, 275], [1580, 470]] },
  { tier: 6, points: [[880, 1380], [1040, 1650], [850, 1850], [620, 1900]] },
  { tier: 8, points: [[-1430, 1370], [-1260, 1180], [-1080, 1160], [-940, 1290]] },
  { tier: 9, points: [[-1850, 1700], [-2070, 1910], [-2200, 2080], [-2350, 2300]] }
];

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
  menuFlowers = Array.from({ length: 22 }, (_, i) => ({
    x: Math.random() * w,
    y: Math.random() * h,
    size: 6 + Math.random() * 10,
    speedX: (Math.random() - .5) * 13,
    speedY: (Math.random() - .5) * 10,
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
      version: 3,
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
      corpses: [],
      zoneIndex: game.zoneIndex,
      lastZone: game.lastZone
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch (error) {
    console.warn('Could not save game:', error);
  }
}

function makeInitialMonsters() {
  const monsters = [];
  const counts = [3, 2, 2, 2, 1, 1];
  for (let tierIndex = 0; tierIndex < 6; tierIndex++) {
    for (let i = 0; i < counts[tierIndex]; i++) {
      const point = findZoneSpawnPoint(tierIndex, monsters, null, false);
      if (!point) continue;
      const monster = makeMonster(tierIndex, point.x, point.y);
      if (monster) monsters.push(monster);
    }
  }
  return monsters;
}

function relocateSavedMonsters(savedMonsters) {
  const relocated = [];
  for (const savedMonster of savedMonsters || []) {
    if (relocated.length >= 120) break;
    const tierIndex = Math.max(0, Math.min(9, Number(savedMonster.tierIndex) || 0));
    const rarity = RARITIES[tierIndex];
    if (!rarity || !rarity.hp || relocated.filter(monster => monster.tierIndex === tierIndex).length >= 18) continue;
    const point = findZoneSpawnPoint(tierIndex, relocated, null, Boolean(savedMonster.isBoss));
    if (!point) continue;
    const monster = makeMonster(tierIndex, point.x, point.y, Boolean(savedMonster.isBoss));
    if (!monster) continue;
    const oldMax = Number(savedMonster.maxHp) || rarity.hp;
    const oldHp = Number(savedMonster.hp);
    const hpRatio = Number.isFinite(oldHp) ? Math.max(0, Math.min(1, oldHp / oldMax)) : 1;
    monster.hp = Math.max(0, Math.round(rarity.hp * hpRatio));
    monster.homeX = monster.wanderX = point.x;
    monster.homeY = monster.wanderY = point.y;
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
      savedPlayer.x = ZONES[0].x;
      savedPlayer.y = ZONES[0].y;
    }
    const monsters = needsMapMigration
      ? relocateSavedMonsters(saved.monsters)
      : saved.monsters.filter(monster => Number.isFinite(monster.x) && Number.isFinite(monster.y) && isWalkable(monster.x, monster.y, Math.min(monster.radius || 14, 42)));
    const gameState = {
      player: {
        ...savedPlayer,
        hp: savedPlayer.hp > 0 ? Math.min(savedPlayer.hp, savedPlayer.maxHp || 200) : (savedPlayer.maxHp || 200),
        ...(savedPlayer.hp > 0 ? {} : { x: ZONES[0].x, y: ZONES[0].y }),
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
      spawnTimers: Array.isArray(saved.spawnTimers) && !needsMapMigration ? saved.spawnTimers : RARITIES.slice(0, 6).map(rarity => rarity.spawn),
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
      x: ZONES[0].x, y: ZONES[0].y, radius: 19, hp: 200, maxHp: 200,
      level: 1, xp: 0, nextXp: 25, speed: 220, damage: 0,
      facing: 0, attackCooldown: 0, swing: 0, swingDuration: .23, hitFlash: 0, invulnerable: 1.5,
      lastDamager: 'Unknown'
    },
    monsters: [], particles: [], damageNumbers: [], name: playerName,
    elapsed: 0, kills: 0, killCounts: {}, inventory: [SWORDS[0]], equippedSwordId: null,
    dead: false, corpses: [], zoneIndex: 0,
    spawnTimers: RARITIES.slice(0, 6).map(rarity => rarity.spawn),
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
  footer.hidden = true;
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
    footer.hidden = false;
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
  player.x = ZONES[0].x;
  player.y = ZONES[0].y;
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
  let closest = 0;
  let best = Infinity;
  for (let i = 0; i < ZONES.length; i++) {
    const zone = ZONES[i];
    const distance = Math.hypot(x - zone.x, y - zone.y);
    if (distance < best) { best = distance; closest = i; }
  }
  return closest;
}

function makeMonster(tierIndex, x, y, isBoss = false) {
  const rarity = RARITIES[tierIndex];
  if (!rarity || !rarity.hp) return null;
  return {
    tierIndex, rarity: rarity.name, name: `${rarity.name} ${rarity.kind}`,
    kind: rarity.kind, color: rarity.color,
    hp: rarity.hp, maxHp: rarity.hp, speed: rarity.speed,
    damage: rarity.damage, xp: rarity.xp, radius: rarity.size,
    x, y, homeX: x, homeY: y, wanderX: x, wanderY: y,
    wanderTimer: .3 + Math.random() * 1.5,
    attackCooldown: .5 + Math.random() * .6,
    hitFlash: 0, wobble: Math.random() * Math.PI * 2,
    aggroRange: isBoss ? 260 : 125 + tierIndex * 9,
    isBoss, vx: 0, vy: 0
  };
}

function findZoneSpawnPoint(tierIndex, existing = [], player = null, isBoss = false) {
  const zone = ZONES[tierIndex];
  const radius = RARITIES[tierIndex].size;
  const safeRadius = Math.max(0, Math.min(zone.radius * .9 - radius - 24, zone.radius * .82 - radius - 18));
  for (let attempt = 0; attempt < 180; attempt++) {
    const angle = Math.random() * Math.PI * 2;
    const available = Math.max(0, safeRadius - 35);
    const distance = isBoss
      ? Math.min(safeRadius, 45 + Math.random() * Math.min(180, available))
      : Math.min(safeRadius, 35 + Math.random() * Math.max(0, available));
    const x = zone.x + Math.cos(angle) * distance;
    const y = zone.y + Math.sin(angle) * distance * .72;
    if (!isWalkable(x, y, radius)) continue;
    if (player && Math.hypot(x - player.x, y - player.y) < player.radius + radius + (isBoss ? 190 : 65)) continue;
    if (existing.some(monster => Math.hypot(x - monster.x, y - monster.y) < radius + monster.radius + 24)) continue;
    return { x, y };
  }
  return null;
}

function findLocalSpawn(tierIndex, isBoss = false) {
  return findZoneSpawnPoint(tierIndex, game ? game.monsters : [], game ? game.player : null, isBoss);
}

function addLocalMonster(tierIndex, initial = false) {
  const MAX_MONSTERS = 120;
  const MAX_PER_ZONE = 18;
  if (!game || game.monsters.length >= MAX_MONSTERS) return;
  const rarity = RARITIES[tierIndex];
  if (!rarity || rarity.boss) return;
  const amount = initial ? (tierIndex === 0 ? 3 : tierIndex <= 3 ? 2 : 1) : (Math.random() < .18 ? 2 : 1);
  for (let i = 0; i < amount; i++) {
    if (game.monsters.length >= MAX_MONSTERS || game.monsters.filter(monster => monster.tierIndex === tierIndex).length >= MAX_PER_ZONE) break;
    const point = findLocalSpawn(tierIndex);
    if (!point) break;
    const monster = makeMonster(tierIndex, point.x, point.y);
    if (monster) game.monsters.push(monster);
  }
}

function spawnBoss(tierIndex) {
  if (!game) return;
  const rarity = RARITIES[tierIndex];
  if (game.monsters.some(monster => monster.tierIndex === tierIndex && monster.isBoss)) return;
  const point = findLocalSpawn(tierIndex, true);
  if (!point) return;
  const boss = makeMonster(tierIndex, point.x, point.y, true);
  if (!boss) return;
  game.monsters.push(boss);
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
  let targetMonster = null;
  let bestDistance = Infinity;
  for (const monster of game.monsters) {
    const dx = monster.x - player.x;
    const dy = monster.y - player.y;
    const distance = Math.hypot(dx, dy);
    if (distance > 88 + monster.radius) continue;
    const angle = Math.atan2(dy, dx);
    const diff = Math.atan2(Math.sin(angle - player.facing), Math.cos(angle - player.facing));
    if (Math.abs(diff) < 1.12 && distance < bestDistance) {
      targetMonster = monster;
      bestDistance = distance;
    }
  }
  if (targetMonster) {
    const damage = equippedSword.damage + Math.max(0, player.level - 1) * 2;
    targetMonster.hp = Math.max(0, targetMonster.hp - damage);
    targetMonster.hitFlash = .16;
    addDamageNumber(targetMonster.x, targetMonster.y - targetMonster.radius - 8, damage, '#ffe79a', targetMonster.isBoss);
    burst(targetMonster.x, targetMonster.y, targetMonster.color, 7);
  } else {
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
  const zone = ZONES[monster.tierIndex];
  const maxDistance = Math.max(0, Math.min(125, zone.radius * .72 - monster.radius - 18));
  for (let i = 0; i < 30; i++) {
    const angle = Math.random() * Math.PI * 2;
    const distance = 25 + Math.random() * maxDistance;
    const x = monster.homeX + Math.cos(angle) * distance;
    const y = monster.homeY + Math.sin(angle) * distance * .72;
    if (isWalkable(x, y, monster.radius)) return { x, y };
  }
  return { x: monster.homeX, y: monster.homeY };
}

function keepInsideWorld(entity) {
  entity.x = Math.max(WORLD.left + entity.radius, Math.min(WORLD.right - entity.radius, entity.x));
  entity.y = Math.max(WORLD.top + entity.radius, Math.min(WORLD.bottom - entity.radius, entity.y));
}

function pointToSegmentDistance(x, y, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lengthSquared = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / lengthSquared));
  return Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy));
}

function isWalkable(x, y, radius = 0) {
  if (x < WORLD.left + radius || x > WORLD.right - radius || y < WORLD.top + radius || y > WORLD.bottom - radius) return false;
  for (const zone of ZONES) {
    const rx = zone.radius * 1.08 - radius - 5;
    const ry = zone.radius * .88 - radius - 5;
    if (rx <= 0 || ry <= 0) continue;
    const dx = (x - zone.x) / rx;
    const dy = (y - zone.y) / ry;
    if (dx * dx + dy * dy <= 1) return true;
  }
  const clearance = MAP_PATH_HALF_WIDTH - radius - 6;
  if (clearance <= 0) return false;
  for (const route of MAP_ROUTES) {
    for (let i = 1; i < route.points.length; i++) {
      const [x1, y1] = route.points[i - 1];
      const [x2, y2] = route.points[i];
      if (pointToSegmentDistance(x, y, x1, y1, x2, y2) <= clearance) return true;
    }
  }
  return false;
}

function movePlayerWithWallSlide(dx, dy) {
  const player = game.player;
  const nextX = player.x + dx;
  const nextY = player.y + dy;
  if (isWalkable(nextX, nextY, player.radius)) {
    player.x = nextX;
    player.y = nextY;
  } else {
    // Resolve the axes independently, preserving movement along the wall instead of locking.
    if (isWalkable(nextX, player.y, player.radius)) player.x = nextX;
    if (isWalkable(player.x, nextY, player.radius)) player.y = nextY;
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

  // Every rarity chamber has its own clock. Monsters keep spawning even while rooms are off-screen.
  for (let tierIndex = 0; tierIndex < 6; tierIndex++) {
    game.spawnTimers[tierIndex] -= dt;
    if (game.spawnTimers[tierIndex] <= 0) {
      addLocalMonster(tierIndex);
      game.spawnTimers[tierIndex] = RARITIES[tierIndex].spawn;
    }
  }

  // Special monsters have global timers and appear in their own connected chambers.
  for (let tierIndex = 6; tierIndex <= 9; tierIndex++) {
    game.specialTimers[tierIndex] -= dt;
    if (game.specialTimers[tierIndex] <= 0) {
      spawnBoss(tierIndex);
      game.specialTimers[tierIndex] = RARITIES[tierIndex].interval;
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
    if (distance < monster.aggroRange) {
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
      const speedFactor = distance < monster.aggroRange ? 1 : .3;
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
    } else if (monster.attackCooldown <= 0 && player.invulnerable <= 0) {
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

function drawMapRoute(route, cameraX, cameraY) {
  const pts = route.points.map(([x, y]) => worldToScreen(x, y, cameraX, cameraY));
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((point, index) => index ? ctx.lineTo(point.x, point.y) : ctx.moveTo(point.x, point.y));
  ctx.strokeStyle = '#17261c';
  ctx.lineWidth = 190;
  ctx.stroke();
  ctx.strokeStyle = '#294532';
  ctx.lineWidth = 164;
  ctx.stroke();
  ctx.globalAlpha = .24;
  ctx.strokeStyle = ZONES[route.tier].color;
  ctx.lineWidth = 140;
  ctx.stroke();
  ctx.globalAlpha = .22;
  ctx.strokeStyle = '#e6f4d7';
  ctx.lineWidth = 3;
  ctx.setLineDash([7, 18]);
  ctx.stroke();
  ctx.restore();
}

function drawZoneChamber(zone, index, cameraX, cameraY) {
  const point = worldToScreen(zone.x, zone.y, cameraX, cameraY);
  const visible = point.x > -zone.radius - 100 && point.x < window.innerWidth + zone.radius + 100 && point.y > -zone.radius - 100 && point.y < window.innerHeight + zone.radius + 100;
  if (!visible) return;
  ctx.save();
  ctx.translate(point.x, point.y);
  ctx.fillStyle = zone.ground;
  ctx.globalAlpha = .94;
  ctx.beginPath();
  ctx.ellipse(0, 0, zone.radius * 1.08, zone.radius * .88, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = '#17261c';
  ctx.lineWidth = 17;
  ctx.beginPath();
  ctx.ellipse(0, 0, zone.radius * 1.08, zone.radius * .88, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = zone.color;
  ctx.globalAlpha = .43;
  ctx.lineWidth = 4;
  ctx.setLineDash([8, 12]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = .16;
  ctx.fillStyle = '#f1ffe7';
  for (let i = 0; i < 14; i++) {
    const angle = (Math.PI * 2 * i) / 14 + index * .4;
    const r = zone.radius * (.42 + (i % 3) * .1);
    ctx.beginPath();
    ctx.arc(Math.cos(angle) * r, Math.sin(angle) * r * .78, 2.5 + (i % 2), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = .88;
  ctx.textAlign = 'center';
  ctx.font = '900 14px Inter, sans-serif';
  ctx.fillStyle = '#f1f8ed';
  ctx.shadowColor = '#101a12';
  ctx.shadowBlur = 6;
  ctx.fillText(zone.name.toUpperCase(), 0, -zone.radius * .53);
  ctx.font = '800 8px Inter, sans-serif';
  ctx.fillStyle = zone.color;
  ctx.fillText(index === 0 ? 'SPAWN AREA' : 'GARDEN AREA', 0, -zone.radius * .53 + 14);
  ctx.restore();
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
  ctx.strokeStyle = 'rgba(204,233,183,.12)';
  ctx.lineWidth = 2;
  ctx.strokeRect(topLeft.x + 14, topLeft.y + 14, WORLD_WIDTH - 28, WORLD_HEIGHT - 28);
  ctx.restore();

  drawWorldGrass(cameraX, cameraY, width, height);
  // Draw the paths first, then the biome chambers above them so the spawn rooms stay clear.
  for (const route of MAP_ROUTES) drawMapRoute(route, cameraX, cameraY);
  for (let i = 0; i < ZONES.length; i++) drawZoneChamber(ZONES[i], i, cameraX, cameraY);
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
  miniCtx.fillStyle = 'rgba(10,22,13,.96)';
  miniCtx.fillRect(0, 0, width, height);
  const pad = 9;
  const mapW = width - pad * 2;
  const mapH = height - pad * 2;
  const mapX = (x) => pad + ((x - WORLD.left) / WORLD_WIDTH) * mapW;
  const mapY = (y) => pad + ((y - WORLD.top) / WORLD_HEIGHT) * mapH;
  miniCtx.fillStyle = '#203a29';
  miniCtx.fillRect(pad, pad, mapW, mapH);
  miniCtx.lineCap = 'round';
  miniCtx.lineJoin = 'round';
  for (const route of MAP_ROUTES) {
    miniCtx.beginPath();
    route.points.forEach(([x, y], index) => index ? miniCtx.lineTo(mapX(x), mapY(y)) : miniCtx.moveTo(mapX(x), mapY(y)));
    miniCtx.strokeStyle = '#18291d';
    miniCtx.lineWidth = 8;
    miniCtx.stroke();
    miniCtx.strokeStyle = ZONES[route.tier].color;
    miniCtx.globalAlpha = .78;
    miniCtx.lineWidth = 5;
    miniCtx.stroke();
  }
  miniCtx.globalAlpha = 1;
  for (let i = 0; i < ZONES.length; i++) {
    const zone = ZONES[i];
    miniCtx.fillStyle = zone.color;
    miniCtx.beginPath();
    miniCtx.arc(mapX(zone.x), mapY(zone.y), i >= 7 ? 5 : 4, 0, Math.PI * 2);
    miniCtx.fill();
  }
  miniCtx.fillStyle = '#fff';
  miniCtx.beginPath();
  miniCtx.arc(mapX(game.player.x), mapY(game.player.y), 4, 0, Math.PI * 2);
  miniCtx.fill();
  miniCtx.strokeStyle = '#15271b';
  miniCtx.lineWidth = 1.4;
  miniCtx.stroke();
  miniCtx.strokeStyle = 'rgba(230,243,221,.5)';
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

const canvasUi = { hits: [], chatFocused: false };

function uiHit(id, x, y, width, height, extra = {}) {
  canvasUi.hits.push({ id, x, y, width, height, ...extra });
}

function canvasPanel(x, y, width, height, fill = 'rgba(8,17,11,.86)', stroke = 'rgba(189,222,185,.22)', radius = 9) {
  ctx.save();
  ctx.fillStyle = fill;
  roundedRect(ctx, x, y, width, height, radius);
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1;
  roundedRect(ctx, x, y, width, height, radius);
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

function canvasButton(text, x, y, width, height, id, accent = false) {
  canvasPanel(x, y, width, height, accent ? 'rgba(169,223,133,.18)' : 'rgba(8,17,11,.88)', accent ? 'rgba(169,223,133,.62)' : 'rgba(189,222,185,.24)', 7);
  canvasText(text, x + width / 2, y + height / 2 + 4, 10, accent ? '#d7f6c7' : '#e8f2e3', 900, 'center');
  uiHit(id, x, y, width, height);
}

function drawCanvasHud() {
  if (!game) return;
  const w = window.innerWidth;
  const h = window.innerHeight;
  const compact = w < 700;
  canvasUi.hits = [];

  // Top player status — drawn on the game canvas, not exposed as editable page text.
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
  canvasText('XP', barX, 65, 8, '#c2d1bc', 900);
  canvasText(`${game.player.xp} / ${game.player.nextXp}`, barX + barW, 65, 8, '#dbe6d5', 800, 'right');
  ctx.fillStyle = 'rgba(255,255,255,.13)'; roundedRect(ctx, barX, 70, barW, 4, 3); ctx.fill();
  ctx.fillStyle = '#a9df85'; roundedRect(ctx, barX, 70, barW * Math.max(0, game.player.xp / game.player.nextXp), 4, 3); ctx.fill();

  const status = networkReady ? `${remotePlayers.size + 1} ONLINE` : (onlineLabel.textContent || 'SETUP REQUIRED');
  canvasText(status, w - 66, 25, compact ? 7 : 8, networkReady ? '#a9df85' : '#aab7a5', 900, 'right');
  canvasPanel(w - 48, 10, 36, 36, 'rgba(8,17,11,.86)', 'rgba(189,222,185,.30)', 8);
  canvasText('×', w - 30, 35, 24, '#f0f6eb', 500, 'center');
  uiHit('back', w - 52, 8, 42, 40);

  // Chat panel: the actual keyboard input is an off-screen native input; all visible UI is Canvas.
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
  canvasPanel(chatX + 8, inputY, chatW - 16, 24, canvasUi.chatFocused ? 'rgba(30,53,35,.96)' : 'rgba(255,255,255,.055)', canvasUi.chatFocused ? 'rgba(169,223,133,.72)' : 'rgba(189,222,185,.16)', 5);
  const inputText = chatInput.value || (canvasUi.chatFocused ? '' : 'Click here to type a message...');
  canvasText(inputText.slice(0, compact ? 29 : 43) || ' ', chatX + 15, inputY + 16, 8, chatInput.value ? '#edf5e9' : '#82967e', 500);
  canvasText('➤', chatX + chatW - 19, inputY + 16, 11, '#b8e995', 900, 'center');
  uiHit('chat', chatX + 5, inputY - 2, chatW - 10, 29);

  // SWORDS and MOBS controls.
  const toggleX = 14;
  const toggleW = compact ? 118 : 136;
  const toggleH = 33;
  const swordY = h - 82;
  const mobsY = h - 43;
  canvasButton('⚔  SWORDS  [Z]', toggleX, swordY, toggleW, toggleH, 'swords');
  canvasButton('👾  MOBS  [V]', toggleX, mobsY, toggleW, toggleH, 'mobs');

  // One visible equipment slot at the bottom centre. An empty slot is simply empty.
  const slotSize = compact ? 58 : 68;
  const slotX = Math.round(w / 2 - slotSize / 2);
  const slotY = h - slotSize - 12;
  const equipped = game.inventory.find(item => item.id === game.equippedSwordId) || null;
  const slotStroke = equipped ? equipped.color : 'rgba(190,207,185,.52)';
  canvasPanel(slotX, slotY, slotSize, slotSize, 'rgba(9,18,12,.90)', slotStroke, 10);
  if (equipped) {
    ctx.save(); ctx.translate(slotX + slotSize / 2, slotY + slotSize / 2); drawSwordIconOn(ctx, slotSize * .56, equipped.color || '#c99b60'); ctx.restore();
  }
  canvasText('1', slotX + 7, slotY + 12, 8, '#8da18a', 900);
  uiHit('weapon-slot', slotX, slotY, slotSize, slotSize);

  // Mini-map (including biome rooms) is painted into the main Canvas. Boss positions are intentionally omitted.
  drawMinimap();
  const mapSize = compact ? 104 : 132;
  const mapFrame = mapSize + 12;
  const mapX = w - mapFrame - 12;
  const mapY = h - mapFrame - 12;
  canvasPanel(mapX, mapY, mapFrame, mapFrame + 18, 'rgba(8,17,11,.84)', 'rgba(189,222,185,.22)', 8);
  ctx.drawImage(minimap, mapX + 6, mapY + 6, mapSize, mapSize);
  canvasText('WORLD MAP', mapX + mapFrame / 2, mapY + mapSize + 15, 7, '#b3c8aa', 900, 'center');

  // Inventory overlays.
  if (!swordsPanel.hidden) drawCanvasInventoryPanel('swords', w, h, compact);
  if (!mobsPanel.hidden) drawCanvasInventoryPanel('mobs', w, h, compact);

  if (game.dead) drawCanvasDeathScreen(w, h);
  if (isReturningToMenu) drawCanvasLoading(w, h);
}

function drawCanvasInventoryPanel(type, w, h, compact) {
  const isSwords = type === 'swords';
  const width = Math.min(compact ? 238 : 278, w - 28);
  const height = isSwords ? 190 : 230;
  const x = 14;
  const y = Math.max(94, h - (isSwords ? 292 : 332));
  canvasPanel(x, y, width, height, 'rgba(8,17,11,.96)', 'rgba(189,222,185,.30)', 9);
  canvasText(isSwords ? '⚔  SWORDS' : '👾  MOBS', x + 12, y + 20, 10, '#f0f6eb', 900);
  canvasText(isSwords ? 'INVENTORY' : 'DISCOVERIES', x + width - 34, y + 20, 7, '#8fa38b', 800, 'right');
  canvasText('×', x + width - 14, y + 20, 17, '#cbd8c6', 600, 'center');
  uiHit(`${type}-close`, x + width - 30, y + 4, 24, 24);

  if (isSwords) {
    const available = game.inventory.filter(item => item.id !== game.equippedSwordId);
    if (!available.length) {
      canvasText(game.equippedSwordId ? 'Your sword is equipped in the slot.' : 'No swords in your inventory.', x + 12, y + 68, 9, '#9bac96', 600);
      return;
    }
    const cols = 3;
    const cellW = 78, cellH = 104;
    available.slice(0, 6).forEach((sword, index) => {
      const col = index % cols, row = Math.floor(index / cols);
      const cx = x + 10 + col * (cellW + 4);
      const cy = y + 34 + row * 104;
      canvasPanel(cx, cy, cellW, cellH - 6, 'rgba(255,255,255,.045)', sword.color || '#a7aaa3', 7);
      ctx.save(); ctx.translate(cx + cellW / 2, cy + 40); drawSwordIconOn(ctx, 48, sword.color || '#c99b60'); ctx.restore();
      canvasText(sword.name.slice(0, 12), cx + cellW / 2, cy + 76, 8, '#edf5e9', 800, 'center');
      canvasText(`${sword.rarity} · ${sword.damage}`, cx + cellW / 2, cy + 89, 7, sword.color || '#c99b60', 800, 'center');
      uiHit('sword-item', cx, cy, cellW, cellH - 6, { index });
    });
    return;
  }

  const cellW = (width - 22) / 5;
  const cellH = 83;
  RARITIES.forEach((rarity, index) => {
    const col = index % 5, row = Math.floor(index / 5);
    const cx = x + 8 + col * cellW;
    const cy = y + 34 + row * cellH;
    const kills = game.killCounts[index] || 0;
    const unlocked = kills > 0;
    canvasPanel(cx + 1, cy, cellW - 4, 77, 'rgba(255,255,255,.035)', rarity.color, 5);
    ctx.save(); ctx.translate(cx + cellW / 2 - 1, cy + 29); drawMonsterIconOn(ctx, 40, rarity.color, !unlocked); ctx.restore();
    canvasText(unlocked ? rarity.name : 'LOCKED', cx + cellW / 2 - 1, cy + 59, 6.5, unlocked ? rarity.color : '#738071', 900, 'center');
    canvasText(unlocked ? `${kills} KILLS` : '???', cx + cellW / 2 - 1, cy + 70, 6, '#aebba8', 700, 'center');
  });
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

function handleCanvasUiClick(x, y) {
  if (!game || isReturningToMenu) return true;
  for (let i = canvasUi.hits.length - 1; i >= 0; i--) {
    const hit = canvasUi.hits[i];
    if (x < hit.x || y < hit.y || x > hit.x + hit.width || y > hit.y + hit.height) continue;
    if (game.dead) {
      if (hit.id === 'restart') restartAfterDeath();
      else if (hit.id === 'death-back' || hit.id === 'back') backToMenu();
      return true;
    }
    if (hit.id === 'back') { backToMenu(); return true; }
    if (hit.id === 'chat') {
      canvasUi.chatFocused = true;
      chatInput.focus({ preventScroll: true });
      return true;
    }
    if (hit.id === 'swords') { toggleInventory('swords'); return true; }
    if (hit.id === 'mobs') { toggleInventory('mobs'); return true; }
    if (hit.id === 'swords-close') { swordsPanel.hidden = true; return true; }
    if (hit.id === 'mobs-close') { mobsPanel.hidden = true; return true; }
    if (hit.id === 'weapon-slot') { weaponSlot.click(); return true; }
    if (hit.id === 'sword-item') {
      const item = inventoryGrid.children[hit.index];
      if (item) item.click();
      return true;
    }
    return true;
  }
  if (game.dead) return true;
  if (canvasUi.chatFocused) { chatInput.blur(); canvasUi.chatFocused = false; }
  return false;
}

function loop(now) {
  if (!game) return;
  const dt = Math.min((now - lastFrame) / 1000, .04);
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
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.active = true;
});
canvas.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.active = true;
  const rect = canvas.getBoundingClientRect();
  const handled = handleCanvasUiClick(event.clientX - rect.left, event.clientY - rect.top);
  if (handled) {
    pointer.down = false;
    return;
  }
  pointer.down = true;
  attack();
});
window.addEventListener('pointerup', () => { pointer.down = false; });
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
