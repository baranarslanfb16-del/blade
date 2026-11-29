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
const swordsToggle = document.querySelector('#swords-toggle');
const swordsPanel = document.querySelector('#swords-panel');
const swordsClose = document.querySelector('#swords-close');
const inventoryGrid = document.querySelector('#inventory-grid');
const inventoryEmpty = document.querySelector('#inventory-empty');
const weaponSlot = document.querySelector('#weapon-slot');
const returnLoading = document.querySelector('#return-loading');

const numberFormat = new Intl.NumberFormat('en-US');
const WORLD = { left: -3100, right: 1800, top: -1250, bottom: 3000 };
const WORLD_WIDTH = WORLD.right - WORLD.left;
const WORLD_HEIGHT = WORLD.bottom - WORLD.top;
const MAP_PATH_HALF_WIDTH = 88;

// A connected, maze-like Garden layout based on the supplied pixel-map reference.
// Each chamber is its own rarity area; corridors connect the chambers.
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

const RARITIES = [
  { name: 'Common', color: '#a7aaa3', hp: 20, bodyDamage: 30, speed: 48, xp: 5, size: 14, spawn: .72, kind: 'Slime' },
  { name: 'Unusual', color: '#79d45e', hp: 50, bodyDamage: 50, speed: 52, xp: 10, size: 17, spawn: .82, kind: 'Beetle' },
  { name: 'Rare', color: '#65a9f3', hp: 200, bodyDamage: 100, speed: 55, xp: 18, size: 20, spawn: .92, kind: 'Crawler' },
  { name: 'Epic', color: '#b57ce8', hp: 1500, bodyDamage: 200, speed: 52, xp: 32, size: 24, spawn: 1.02, kind: 'Golem' },
  { name: 'Legendary', color: '#f2a64f', hp: 10000, bodyDamage: 1000, speed: 48, xp: 55, size: 56, spawn: 1.12, kind: 'Hornbeast' },
  { name: 'Mythic', color: '#ec637c', hp: 100000, bodyDamage: 25000, speed: 45, xp: 90, size: 64, spawn: 1.25, kind: 'Dread Stalker' },
  { name: 'Ultra', color: '#f5df63', hp: 600000, bodyDamage: 40000, speed: 41, xp: 180, size: 96, boss: true, kind: 'Sun Titan', interval: 120, firstSpawn: 25 },
  { name: 'Super', color: '#ef79c9', hp: 1300000, bodyDamage: 70000, speed: 38, xp: 260, size: 192, boss: true, kind: 'Pink Colossus', interval: 180, firstSpawn: 40 },
  { name: 'Unique', color: '#54e0d0', hp: 30000000, bodyDamage: 150000, speed: 34, xp: 420, size: 288, boss: true, kind: 'Void Guardian', interval: 240, firstSpawn: 55 },
  // Eternal has the same combat stats and size as Unique, but a longer spawn interval.
  { name: 'Eternal', color: '#d7d0ff', hp: 30000000, bodyDamage: 150000, speed: 34, xp: 420, size: 288, boss: true, kind: 'Eternal Guardian', interval: 480, firstSpawn: 100 }
];

const MAP_ROUTES = [
  { tier: 0, points: [[-1190, 35], [-1130, -180], [-1050, -355], [-970, -490], [-870, -650]] },
  { tier: 1, points: [[-870, -650], [-650, -685], [-420, -700], [-200, -720]] },
  { tier: 2, points: [[-200, -720], [30, -725], [270, -710], [500, -690]] },
  { tier: 3, points: [[500, -690], [760, -660], [990, -565], [1190, -420]] },
  { tier: 4, points: [[1190, -420], [1330, -205], [1320, 45], [1210, 360]] },
  { tier: 5, points: [[1210, 360], [1050, 650], [950, 980], [850, 1400]] },
  { tier: 6, points: [[850, 1400], [550, 1430], [200, 1410], [-150, 1400]] },
  { tier: 7, points: [[-150, 1400], [-500, 1420], [-900, 1435], [-1450, 1400]] },
  { tier: 8, points: [[-1450, 1400], [-1650, 1540], [-1850, 1700]] },
  // Short side passages make the garden feel like a connected maze.
  { tier: 2, points: [[-500, -705], [-560, -500], [-430, -390], [-245, -410]] },
  { tier: 3, points: [[410, -700], [360, -485], [500, -360], [700, -385]] },
  { tier: 5, points: [[1215, 220], [1450, 170], [1590, 275], [1580, 470]] },
  { tier: 6, points: [[880, 1380], [1040, 1650], [850, 1850], [620, 1900]] },
  { tier: 8, points: [[-1430, 1370], [-1260, 1180], [-1080, 1160], [-940, 1290]] },
  { tier: 9, points: [[-1850, 1700], [-2070, 1910], [-2200, 2080], [-2350, 2300]] }
];

function readSavedName() {
  try { return window.localStorage.getItem('blade-player-name') || ''; } catch (_) { return ''; }
}

function savePlayerName(value) {
  try { window.localStorage.setItem('blade-player-name', value); } catch (_) { /* Storage can be disabled in private/restricted contexts. */ }
}

const savedName = readSavedName();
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
let returningToMenu = false;
const keys = new Set();
const pointer = { x: window.innerWidth / 2, y: window.innerHeight / 2, active: false, down: false };
let menuParticles = [];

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
  menuParticles = Array.from({ length: 38 }, () => ({
    x: Math.random() * w, y: Math.random() * h,
    size: 1.5 + Math.random() * 4,
    speedX: (Math.random() - .5) * 12,
    speedY: (Math.random() - .5) * 9,
    phase: Math.random() * Math.PI * 2,
    color: ['#7bcf72', '#75aee7', '#b58add', '#e5a55c', '#d96f88'][Math.floor(Math.random() * 5)]
  }));
}

function menuLoop(now) {
  const rect = menuCanvas.getBoundingClientRect();
  const w = rect.width;
  const h = rect.height;
  const dt = menuLastFrame ? Math.min((now - menuLastFrame) / 1000, .04) : 0;
  menuLastFrame = now;
  menuCtx.clearRect(0, 0, w, h);
  for (const particle of menuParticles) {
    particle.x += particle.speedX * dt;
    particle.y += particle.speedY * dt;
    particle.phase += dt;
    if (particle.x < -12) particle.x = w + 12;
    if (particle.x > w + 12) particle.x = -12;
    if (particle.y < -12) particle.y = h + 12;
    if (particle.y > h + 12) particle.y = -12;
    menuCtx.globalAlpha = .3 + (Math.sin(particle.phase) + 1) * .13;
    menuCtx.fillStyle = particle.color;
    menuCtx.beginPath();
    menuCtx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
    menuCtx.fill();
  }
  menuCtx.globalAlpha = 1;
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

function makeGame(playerName) {
  const spawn = ZONES[0];
  return {
    player: {
      x: spawn.x, y: spawn.y, radius: 19, hp: 200, maxHp: 200,
      level: 1, xp: 0, nextXp: 25, speed: 220, damage: 0,
      facing: 0, attackCooldown: 0, swing: 0, hitFlash: 0, invulnerable: 0
    },
    monsters: [], particles: [], damageNumbers: [],
    swords: [{ id: 'wooden-sword', name: 'Wooden Sword', rarity: 'Common', color: '#a7aaa3', damage: 10 }],
    equippedSwordId: null,
    name: playerName, elapsed: 0, kills: 0, dead: false,
    zoneIndex: 0, spawnTimers: RARITIES.slice(0, 6).map(rarity => rarity.spawn),
    specialTimers: Object.fromEntries(RARITIES.slice(6).map((rarity, offset) => [offset + 6, rarity.firstSpawn])),
    lastZone: 0
  };
}

function startGame() {
  const playerName = nameInput.value.trim();
  if (!playerName) {
    message.textContent = 'Please enter a player name first.';
    message.classList.add('error');
    nameInput.focus();
    return;
  }
  savePlayerName(playerName);
  stopMenuAnimation();
  game = makeGame(playerName);
  seedStartingMonsters();
  renderSwordInventory();
  keys.clear();
  pointer.down = false;
  pointer.active = false;
  returningToMenu = false;
  returnLoading.hidden = true;
  swordsPanel.hidden = true;
  swordsToggle.setAttribute('aria-expanded', 'false');
  lastFrame = performance.now();
  menuScreen.hidden = true;
  footer.hidden = true;
  gameScreen.hidden = false;
  document.body.style.overflow = 'hidden';
  document.querySelector('#game-over').hidden = true;
  resizeCanvas();
  updateHud(true);
  clearChat();
  addChat(`Welcome, ${playerName}. You spawned in the Common Garden.`, 'system');
  addChat('Explore the garden paths and fight monsters to earn XP.', 'normal');
  cancelAnimationFrame(animationFrame);
  animationFrame = requestAnimationFrame(loop);
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  startGame();
});

function backToMenu() {
  if (returningToMenu) return;
  returningToMenu = true;
  cancelAnimationFrame(animationFrame);
  keys.clear();
  pointer.down = false;
  swordsPanel.hidden = true;
  swordsToggle.setAttribute('aria-expanded', 'false');
  document.querySelector('#game-over').hidden = true;
  returnLoading.hidden = false;
  window.setTimeout(() => {
    game = null;
    gameScreen.hidden = true;
    menuScreen.hidden = false;
    footer.hidden = false;
    returnLoading.hidden = true;
    document.body.style.overflow = '';
    nameInput.value = readSavedName() || nameInput.value;
    updateCounter();
    returningToMenu = false;
    startMenuAnimation();
  }, 650);
}

document.querySelector('#back-button').addEventListener('click', backToMenu);
document.querySelector('#game-menu-button').addEventListener('click', backToMenu);
document.querySelector('#retry-button').addEventListener('click', startGame);

function toggleSwords() {
  if (!game || game.dead) return;
  swordsPanel.hidden = !swordsPanel.hidden;
  swordsToggle.setAttribute('aria-expanded', String(!swordsPanel.hidden));
}
swordsToggle.addEventListener('click', toggleSwords);
swordsClose.addEventListener('click', () => {
  swordsPanel.hidden = true;
  swordsToggle.setAttribute('aria-expanded', 'false');
});

const SWORD_ICON = `<svg class="sword-art" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
  <path d="M40 5 58 4 56 22 25 49 15 51 17 41Z" fill="#d8dce0" stroke="#f4f5ee" stroke-width="2" stroke-linejoin="round"/>
  <path d="m40 5 8 9-30 30-7 2 2-8Z" fill="#fff4d5" opacity=".75"/>
  <path d="m14 39 12 12-5 5L9 44Z" fill="#9b6b3d" stroke="#e2c18b" stroke-width="2" stroke-linejoin="round"/>
  <path d="m9 35 18 18" stroke="#e7d5aa" stroke-width="5" stroke-linecap="round"/>
  <path d="m8 42 7-7" stroke="#5b3d27" stroke-width="5" stroke-linecap="round"/>
</svg>`;

function renderSwordInventory() {
  if (!game) return;
  const equipped = game.swords.find(sword => sword.id === game.equippedSwordId) || null;
  const available = game.swords.filter(sword => sword.id !== game.equippedSwordId);
  inventoryGrid.replaceChildren();
  inventoryEmpty.hidden = available.length > 0;
  for (const sword of available) {
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = 'inventory-item';
    tile.style.setProperty('--rarity-color', sword.color);
    tile.style.background = `linear-gradient(145deg, ${sword.color}66, rgba(8,16,12,.96))`;
    tile.title = `${sword.rarity} ${sword.name} · ${sword.damage} damage · Click to equip`;
    tile.setAttribute('aria-label', tile.title);
    tile.innerHTML = `<span class="inventory-item-art">${SWORD_ICON}</span>`;
    tile.addEventListener('click', () => {
      if (!game || game.dead) return;
      game.equippedSwordId = sword.id;
      game.player.damage = sword.damage;
      addChat(`${sword.name.toUpperCase()} EQUIPPED · ${sword.damage} DAMAGE.`, 'system');
      renderSwordInventory();
    });
    inventoryGrid.appendChild(tile);
  }

  weaponSlot.classList.toggle('equipped', Boolean(equipped));
  weaponSlot.style.setProperty('--rarity-color', equipped ? equipped.color : '#8b9a8d');
  weaponSlot.style.background = equipped
    ? `linear-gradient(145deg, ${equipped.color}66, rgba(8,17,11,.98))`
    : 'linear-gradient(145deg, rgba(37,54,42,.97), rgba(8,17,11,.97))';
  weaponSlot.innerHTML = equipped
    ? `<span class="weapon-slot-key">1</span><span class="weapon-slot-art">${SWORD_ICON}</span>`
    : '<span class="weapon-slot-key">1</span><span class="weapon-slot-empty">+</span>';
  weaponSlot.title = equipped
    ? `${equipped.rarity} ${equipped.name} · Click to unequip`
    : 'Weapon slot 1 — empty. Click to open SWORDS.';
  weaponSlot.setAttribute('aria-label', weaponSlot.title);
}

weaponSlot.addEventListener('click', () => {
  if (!game || game.dead) return;
  if (game.equippedSwordId) {
    const sword = game.swords.find(item => item.id === game.equippedSwordId);
    game.equippedSwordId = null;
    game.player.damage = 0;
    if (sword) addChat(`${sword.name.toUpperCase()} MOVED TO SWORDS.`, 'system');
    renderSwordInventory();
  } else {
    if (swordsPanel.hidden) toggleSwords();
  }
});

function clearChat() {
  document.querySelector('#chat-lines').replaceChildren();
}

function addChat(text, type = 'normal') {
  const line = document.createElement('div');
  line.className = `chat-line ${type}`;
  line.textContent = text;
  const box = document.querySelector('#chat-lines');
  box.appendChild(line);
  while (box.children.length > 6) box.removeChild(box.firstChild);
}

function makeMonster(tierIndex, x, y, isBoss = false) {
  const rarity = RARITIES[tierIndex];
  if (!rarity || !rarity.hp) return null;
  return {
    tierIndex, rarity: rarity.name, name: `${rarity.name} ${rarity.kind}`,
    kind: rarity.kind, color: rarity.color,
    hp: rarity.hp, maxHp: rarity.hp, speed: rarity.speed,
    damage: rarity.bodyDamage, xp: rarity.xp, radius: rarity.size,
    x, y, homeX: x, homeY: y, wanderX: x, wanderY: y,
    wanderTimer: .3 + Math.random() * 1.5,
    attackCooldown: .5 + Math.random() * .6,
    hitFlash: 0, wobble: Math.random() * Math.PI * 2,
    aggroRange: isBoss ? 260 : 125 + tierIndex * 9,
    isBoss, vx: 0, vy: 0
  };
}

function findLocalSpawn(tierIndex, isBoss = false) {
  const zone = ZONES[tierIndex];
  const player = game.player;
  const radius = RARITIES[tierIndex].size;
  const safeRadius = Math.max(0, Math.min(zone.radius * .9 - radius - 24, zone.radius * .82 - radius - 18));
  for (let attempt = 0; attempt < 150; attempt++) {
    const angle = Math.random() * Math.PI * 2;
    const available = Math.max(0, safeRadius - 35);
    const distance = isBoss
      ? Math.min(safeRadius, 45 + Math.random() * Math.min(180, available))
      : Math.min(safeRadius, 35 + Math.random() * Math.max(0, available));
    const x = zone.x + Math.cos(angle) * distance;
    const y = zone.y + Math.sin(angle) * distance * .72;
    if (!isWalkable(x, y, radius)) continue;
    if (Math.hypot(x - player.x, y - player.y) < player.radius + radius + (isBoss ? 190 : 65)) continue;
    const overlaps = game.monsters.some(monster => Math.hypot(x - monster.x, y - monster.y) < radius + monster.radius + 24);
    if (!overlaps) return { x, y };
  }
  // Never force a monster into another monster: a crowded room simply waits for a free spot.
  return null;
}

function addLocalMonster(tierIndex, initial = false) {
  const MAX_MONSTERS = 120;
  const MAX_PER_ZONE = 18;
  if (!game || game.monsters.length >= MAX_MONSTERS) return;
  const rarity = RARITIES[tierIndex];
  if (!rarity || rarity.boss) return;
  const amount = initial ? (tierIndex === 0 ? 3 : tierIndex <= 3 ? 2 : 1) : (Math.random() < .18 ? 2 : 1);
  for (let i = 0; i < amount; i++) {
    if (game.monsters.length >= MAX_MONSTERS || game.monsters.filter(m => m.tierIndex === tierIndex).length >= MAX_PER_ZONE) break;
    const point = findLocalSpawn(tierIndex);
    if (!point) break;
    const monster = makeMonster(tierIndex, point.x, point.y);
    if (monster) game.monsters.push(monster);
  }
}

function seedStartingMonsters() {
  if (!game) return;
  // Populate all six regular rarity rooms as soon as PLAY is pressed, not when the player visits them.
  for (let tierIndex = 0; tierIndex < 6; tierIndex++) addLocalMonster(tierIndex, true);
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
  addChat(`${rarity.name.toUpperCase()} ${rarity.kind.toUpperCase()} HAS SPAWNED!`, 'boss');
}

function screenToWorld(x, y) {
  return { x: x - window.innerWidth / 2 + game.player.x, y: y - window.innerHeight / 2 + game.player.y };
}

function addDamageNumber(x, y, amount, color = '#ffe79a', critical = false) {
  game.damageNumbers.push({ x, y, text: `-${numberFormat.format(Math.round(amount))}`, color, life: .9, maxLife: .9, rise: critical ? 62 : 46, critical });
}

function attack() {
  if (!game || game.dead || game.player.attackCooldown > 0) return;
  const player = game.player;
  player.attackCooldown = .34;
  player.swing = .22;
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
    if (Math.abs(diff) < 1.18 && distance < bestDistance) {
      targetMonster = monster;
      bestDistance = distance;
    }
  }
  if (targetMonster && player.damage > 0 && game.equippedSwordId) {
    const damage = player.damage;
    targetMonster.hp = Math.max(0, targetMonster.hp - damage);
    targetMonster.hitFlash = .18;
    const push = Math.min(30, 10 + player.damage * .25);
    targetMonster.x += Math.cos(player.facing) * push;
    targetMonster.y += Math.sin(player.facing) * push;
    addDamageNumber(targetMonster.x, targetMonster.y - targetMonster.radius - 8, damage, '#ffe79a', targetMonster.isBoss);
    burst(targetMonster.x, targetMonster.y, targetMonster.color, 9);
  } else {
    const endX = player.x + Math.cos(player.facing) * 66;
    const endY = player.y + Math.sin(player.facing) * 66;
    burst(endX, endY, '#e9f4dc', 3);
  }
}

function burst(x, y, color, amount) {
  for (let i = 0; i < amount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 35 + Math.random() * 145;
    game.particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: .25 + Math.random() * .3, maxLife: .55, color, size: 2 + Math.random() * 3.5 });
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
    addChat(`LEVEL UP! YOU ARE NOW LEVEL ${player.level}.`, 'system');
  }
}

function chooseWanderPoint(monster) {
  const zone = ZONES[monster.tierIndex];
  const maxDistance = Math.max(0, Math.min(125, zone.radius * .72 - monster.radius - 18));
  for (let i = 0; i < 14; i++) {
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

function separateMonsters() {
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
  const moveX = (mx / magnitude) * player.speed * dt;
  const moveY = (my / magnitude) * player.speed * dt;
  const nextX = player.x + moveX;
  const nextY = player.y + moveY;
  if (isWalkable(nextX, nextY, player.radius)) {
    player.x = nextX;
    player.y = nextY;
  } else {
    if (isWalkable(nextX, player.y, player.radius)) player.x = nextX;
    if (isWalkable(player.x, nextY, player.radius)) player.y = nextY;
  }
  keepInsideWorld(player);

  if (pointer.active) {
    const target = screenToWorld(pointer.x, pointer.y);
    player.facing = Math.atan2(target.y - player.y, target.x - player.x);
  }
  if ((pointer.down || keys.has(' ')) && player.attackCooldown <= 0) attack();

  const nextZone = getZoneIndex(player.x, player.y);
  if (nextZone !== game.lastZone) {
    game.lastZone = nextZone;
    addChat(`YOU ENTERED THE ${ZONES[nextZone].name.toUpperCase()} AREA.`, 'system');
  }
  game.zoneIndex = nextZone;

  // Every regular rarity room has its own spawn clock. Rooms keep spawning even when off-screen.
  for (let tierIndex = 0; tierIndex < 6; tierIndex++) {
    game.spawnTimers[tierIndex] -= dt;
    if (game.spawnTimers[tierIndex] <= 0) {
      addLocalMonster(tierIndex);
      game.spawnTimers[tierIndex] = RARITIES[tierIndex].spawn;
    }
  }

  // Bosses are announced globally; Eternal is deliberately the rarest.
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
      const nextMonsterX = monster.x + moveX * monster.speed * speedFactor * dt;
      const nextMonsterY = monster.y + moveY * monster.speed * speedFactor * dt;
      if (isWalkable(nextMonsterX, nextMonsterY, monster.radius)) {
        monster.x = nextMonsterX;
        monster.y = nextMonsterY;
      } else {
        monster.wanderTimer = Math.min(monster.wanderTimer, .25);
      }
    } else if (monster.attackCooldown <= 0 && player.invulnerable <= 0) {
      player.hp -= monster.damage;
      player.hitFlash = .22;
      player.invulnerable = .62;
      monster.attackCooldown = .95;
      addDamageNumber(player.x, player.y - 26, monster.damage, '#ff9ba3', monster.isBoss);
      burst(player.x, player.y, '#f4a1a3', 8);
    }
    keepInsideWorld(monster);
  }

  // Four short physics passes prevent monsters from overlapping or tunnelling through one another.
  separateMonsters();

  const surviving = [];
  for (const monster of game.monsters) {
    if (monster.hp <= 0) {
      game.kills += 1;
      gainXp(monster.xp);
      burst(monster.x, monster.y, monster.color, 18);
      addChat(`${monster.rarity.toUpperCase()} ${monster.kind.toUpperCase()} DEFEATED!`, 'normal');
    } else {
      surviving.push(monster);
    }
  }
  game.monsters = surviving;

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
    document.querySelector('#final-level').textContent = `Level ${player.level} · ${game.kills} monsters defeated`;
    document.querySelector('#game-over').hidden = false;
  }
}

function roundedRect(context, x, y, width, height, radius) {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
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

function seededRandom(ix, iy) {
  let value = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
  value = Math.imul(value ^ (value >>> 13), 1274126177);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967295;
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

function drawParticlesAndNumbers(cameraX, cameraY) {
  for (const particle of game.particles) {
    const point = worldToScreen(particle.x, particle.y, cameraX, cameraY);
    ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(point.x, point.y, particle.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const damage of game.damageNumbers) {
    const point = worldToScreen(damage.x, damage.y, cameraX, cameraY);
    ctx.save();
    ctx.globalAlpha = Math.max(0, damage.life / damage.maxLife);
    ctx.fillStyle = damage.color;
    ctx.font = `${damage.critical ? '900 17px' : '800 14px'} Inter, sans-serif`;
    ctx.textAlign = 'center';
    ctx.shadowColor = '#101a10';
    ctx.shadowBlur = 5;
    ctx.fillText(damage.text, point.x, point.y);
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
  for (const monster of game.monsters) {
    if (!monster.isBoss) continue;
    miniCtx.fillStyle = monster.color;
    miniCtx.beginPath();
    miniCtx.arc(mapX(monster.x), mapY(monster.y), 2.7, 0, Math.PI * 2);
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
  drawParticlesAndNumbers(cameraX, cameraY);
  drawPlayer(cameraX, cameraY);
  drawMinimap();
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
  if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key) && game && !gameScreen.hidden) {
    event.preventDefault();
  }
  keys.add(key);
  if (key === ' ' && game && !game.dead && !event.repeat) attack();
  if (key === 'z' && game && !game.dead && !event.repeat) toggleSwords();
});
window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
window.addEventListener('blur', () => { keys.clear(); if (game) pointer.down = false; });

canvas.addEventListener('pointermove', (event) => {
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.active = true;
});
canvas.addEventListener('pointerdown', (event) => {
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.active = true;
  pointer.down = true;
  attack();
});
window.addEventListener('pointerup', () => { pointer.down = false; });
canvas.addEventListener('contextmenu', (event) => event.preventDefault());

// Touch movement controls.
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
