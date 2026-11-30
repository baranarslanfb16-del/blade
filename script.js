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
const ctx = canvas.getContext('2d', { alpha: false, desynchronized: true });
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
const MOB_COLLECTION_TIERS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]; // Seven columns; all ten rarity variants remain discoverable.
const SWORDS = [{ id: 'wooden-sword', name: 'Wooden Sword', rarity: 'Common', color: '#a7aaa3', damage: 10, icon: '🗡️' }];
let remotePlayers = new Map();
let networkClient = null;
let networkChannel = null;
let networkReady = false;
let networkSendTimer = 0;
let saveTimer = 0;

const ZONE_WIDTH = 1800;
const ZONE_HEIGHT = 1800;
const WORLD = { left: -4500, right: 4500, top: -1500, bottom: 2460 };
const WORLD_WIDTH = WORLD.right - WORLD.left;
const WORLD_HEIGHT = WORLD.bottom - WORLD.top;
const MAP_VERSION = 'garden-earth-open-biomes-v101';
const numberFormat = new Intl.NumberFormat('en-US');

// Large continuous biomes arranged as a serpentine path. These are areas, not separate chambers.
const ZONES = [
  { name: 'Common', color: '#a7aaa3', ground: '#47784a', left: -4500, top: -1500, width: ZONE_WIDTH, height: ZONE_HEIGHT, x: -3600, y: -600 },
  { name: 'Unusual', color: '#79d45e', ground: '#47784a', left: -2700, top: -1500, width: ZONE_WIDTH, height: ZONE_HEIGHT, x: -1800, y: -600 },
  { name: 'Rare', color: '#65a9f3', ground: '#47784a', left: -900, top: -1500, width: ZONE_WIDTH, height: ZONE_HEIGHT, x: 0, y: -600 },
  { name: 'Epic', color: '#b57ce8', ground: '#47784a', left: 900, top: -1500, width: ZONE_WIDTH, height: ZONE_HEIGHT, x: 1800, y: -600 },
  { name: 'Legendary', color: '#f2a64f', ground: '#47784a', left: 2700, top: -1500, width: ZONE_WIDTH, height: ZONE_HEIGHT, x: 3600, y: -600 },
  { name: 'Mythic', color: '#ec637c', ground: '#47784a', left: 2700, top: 300, width: ZONE_WIDTH, height: ZONE_HEIGHT, x: 3600, y: 1200 },
  { name: 'Ultra', color: '#f5df63', ground: '#47784a', left: 900, top: 300, width: ZONE_WIDTH, height: ZONE_HEIGHT, x: 1800, y: 1200 },
  { name: 'Super', color: '#ef79c9', ground: '#47784a', left: -900, top: 300, width: ZONE_WIDTH, height: ZONE_HEIGHT, x: 0, y: 1200 },
  { name: 'Unique', color: '#54e0d0', ground: '#47784a', left: -2700, top: 300, width: ZONE_WIDTH, height: ZONE_HEIGHT, x: -1800, y: 1200 },
  { name: 'Eternal', color: '#d7d0ff', ground: '#47784a', left: -4500, top: 300, width: ZONE_WIDTH, height: ZONE_HEIGHT, x: -3600, y: 1200 }
];

// Biome walls preserve the connected world path; internal maze blocks are removed in this build.
const INTERNAL_MAZE_WALLS = ZONES.flatMap((zone, index) => {
  const l = zone.left, t = zone.top;
  // A broad, connected labyrinth in every biome. Openings alternate so players
  // must follow winding lanes rather than walking through tiny isolated rooms.
  const corridor = index >= 8 ? 690 : (index === 7 ? 570 : (index === 6 ? 500 : 455));
  const verticalXs = [430, 900, 1370].map(offset => l + offset);
  const verticalGapCenters = [t + 900, t + 900, t + 900];
  const horizontalYs = index === 0 ? [t + 450, t + 1210] : [t + 610, t + 1210];
  const horizontalGapCenters = [
    index === 0 ? l + 260 : l + 1120 - (index % 3) * 110,
    l + 510 + (index % 4) * 85
  ];
  const walls = [];
  const thickness = 82;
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

// Thick biome separators. The world follows one serpentine route: across the
// upper row, then back across the lower row. Wide gates are the only crossings.
const BIOME_DIVIDER_WALLS = [];
const DIVIDER_THICKNESS = 116;
const makeVerticalDivider = (boundaryX, top, bottom, gateY, gateWidth, zoneIndex) => {
  const gapTop = gateY - gateWidth / 2;
  const gapBottom = gateY + gateWidth / 2;
  if (gapTop > top) BIOME_DIVIDER_WALLS.push({ x: boundaryX - DIVIDER_THICKNESS / 2, y: top, width: DIVIDER_THICKNESS, height: gapTop - top, zone: zoneIndex, divider: true });
  if (gapBottom < bottom) BIOME_DIVIDER_WALLS.push({ x: boundaryX - DIVIDER_THICKNESS / 2, y: gapBottom, width: DIVIDER_THICKNESS, height: bottom - gapBottom, zone: zoneIndex, divider: true });
};
const makeHorizontalDivider = (boundaryY, left, right, gateX, gateWidth) => {
  const gapLeft = gateX - gateWidth / 2;
  const gapRight = gateX + gateWidth / 2;
  if (gapLeft > left) BIOME_DIVIDER_WALLS.push({ x: left, y: boundaryY - DIVIDER_THICKNESS / 2, width: gapLeft - left, height: DIVIDER_THICKNESS, zone: 4, divider: true });
  if (gapRight < right) BIOME_DIVIDER_WALLS.push({ x: gapRight, y: boundaryY - DIVIDER_THICKNESS / 2, width: right - gapRight, height: DIVIDER_THICKNESS, zone: 5, divider: true });
};
for (let column = 1; column < 5; column++) {
  const boundaryX = WORLD.left + column * ZONE_WIDTH;
  const upperGateY = -600;
  const lowerGateY = 1200;
  makeVerticalDivider(boundaryX, WORLD.top, 300, upperGateY, 520, column - 1);
  makeVerticalDivider(boundaryX, 300, WORLD.bottom, lowerGateY, 880, 9 - column);
}
// Only Legendary connects to Mythic across the middle seam.
makeHorizontalDivider(300, WORLD.left, WORLD.right, 3600, 980);
// Only the biome-separator walls remain solid. The smaller maze blocks inside
// each biome are intentionally removed so the open fields stay traversable.
const MAZE_WALLS = [...BIOME_DIVIDER_WALLS];

// Spatial hash for static maze walls. Collision and line-of-sight checks inspect only nearby cells.
const WALL_GRID_SIZE = 640;
const WALL_SPATIAL_GRID = new Map();
function wallCellKey(x, y) { return `${x},${y}`; }
for (let wallIndex = 0; wallIndex < MAZE_WALLS.length; wallIndex++) {
  const wall = MAZE_WALLS[wallIndex];
  const minX = Math.floor(wall.x / WALL_GRID_SIZE);
  const maxX = Math.floor((wall.x + wall.width) / WALL_GRID_SIZE);
  const minY = Math.floor(wall.y / WALL_GRID_SIZE);
  const maxY = Math.floor((wall.y + wall.height) / WALL_GRID_SIZE);
  for (let gx = minX; gx <= maxX; gx++) for (let gy = minY; gy <= maxY; gy++) {
    const key = wallCellKey(gx, gy);
    if (!WALL_SPATIAL_GRID.has(key)) WALL_SPATIAL_GRID.set(key, []);
    WALL_SPATIAL_GRID.get(key).push(wallIndex);
  }
}
function getNearbyWalls(left, top, right, bottom) {
  const result = [];
  const seen = new Set();
  const minX = Math.floor(left / WALL_GRID_SIZE), maxX = Math.floor(right / WALL_GRID_SIZE);
  const minY = Math.floor(top / WALL_GRID_SIZE), maxY = Math.floor(bottom / WALL_GRID_SIZE);
  for (let gx = minX; gx <= maxX; gx++) for (let gy = minY; gy <= maxY; gy++) {
    const list = WALL_SPATIAL_GRID.get(wallCellKey(gx, gy));
    if (!list) continue;
    for (const index of list) if (!seen.has(index)) { seen.add(index); result.push(MAZE_WALLS[index]); }
  }
  return result;
}

const COMMON_SPAWN = { x: ZONES[0].left + 250, y: ZONES[0].top + 270 };
const ZONE_SPAWN_INTERVALS = [2.0, 2.3, 2.6, 2.9, 4.0, 3.4, 4.2, 999, 999, 999];
const ZONE_INITIAL_COUNTS = [9, 9, 9, 8, 7, 9, 8, 0, 0, 0];

// Combat values and large-rarity sizes from the original Garden project.
// Eternal intentionally shares Unique's stats and body size, with a rarer spawn.
const RARITIES = [
  { name: 'Common', color: '#a7aaa3', hp: 20, damage: 30, speed: 48, xp: 5, size: 14, spawn: .72, kind: 'Bee' },
  { name: 'Unusual', color: '#79d45e', hp: 50, damage: 50, speed: 52, xp: 10, size: 17, spawn: .82, kind: 'Bee' },
  { name: 'Rare', color: '#65a9f3', hp: 200, damage: 100, speed: 55, xp: 18, size: 20, spawn: .92, kind: 'Bee' },
  { name: 'Epic', color: '#b57ce8', hp: 1500, damage: 200, speed: 52, xp: 32, size: 24, spawn: 1.02, kind: 'Bee' },
  { name: 'Legendary', color: '#f2a64f', hp: 10000, damage: 1000, speed: 48, xp: 55, size: 56, spawn: 1.12, kind: 'Bee' },
  { name: 'Mythic', color: '#ec637c', hp: 100000, damage: 25000, speed: 45, xp: 90, size: 64, spawn: 1.25, kind: 'Bee' },
  { name: 'Ultra', color: '#f5df63', hp: 600000, damage: 40000, speed: 41, xp: 180, size: 96, boss: true, kind: 'Bee', interval: 300, firstSpawn: 75 },
  { name: 'Super', color: '#ef79c9', hp: 1300000, damage: 70000, speed: 38, xp: 260, size: 192, boss: true, kind: 'Bee', interval: 300, firstSpawn: 110 },
  { name: 'Unique', color: '#54e0d0', hp: 30000000, damage: 150000, speed: 34, xp: 420, size: 288, boss: true, kind: 'Bee', interval: 300, firstSpawn: 150 },
  { name: 'Eternal', color: '#d7d0ff', hp: 30000000, damage: 150000, speed: 34, xp: 420, size: 288, boss: true, kind: 'Bee', interval: 660, firstSpawn: 210 }
];

const BEE_SWORD_DAMAGE = [13, 20.2, 26, 70, 550, 3900, 7100, 15000, 20000, 40000];
const BEE_SWORDS = RARITIES.map((rarity, tierIndex) => ({
  id: `bee-stinger-${tierIndex}`,
  name: `${rarity.name} Bee Stinger`,
  rarity: rarity.name,
  color: rarity.color,
  damage: BEE_SWORD_DAMAGE[tierIndex],
  type: 'bee-stinger',
  tierIndex
}));
function getSwordDefinition(id) {
  return SWORDS.find(item => item.id === id) || BEE_SWORDS.find(item => item.id === id) || null;
}
function addSwordStack(swordId, amount = 1) {
  if (!game || amount <= 0) return;
  const definition = getSwordDefinition(swordId);
  if (!definition) return;
  const stack = game.inventory.find(item => item.id === swordId);
  if (stack) stack.count = Math.max(0, (Number(stack.count) || 0) + amount);
  else game.inventory.push({ ...definition, count: amount });
}
function normalizeInventory(rawInventory, oldEquippedSwordId = null, oldSaveVersion = 0) {
  const merged = new Map();
  for (const raw of Array.isArray(rawInventory) ? rawInventory : []) {
    if (!raw || typeof raw.id !== 'string') continue;
    const definition = getSwordDefinition(raw.id) || raw;
    const count = Math.max(0, Math.floor(Number(raw.count) || 1));
    if (!count) continue;
    merged.set(raw.id, { ...definition, count: (merged.get(raw.id)?.count || 0) + count });
  }
  // Prior versions kept the equipped weapon inside the inventory array. Move that one unit out.
  if (oldSaveVersion < 5 && oldEquippedSwordId && merged.has(oldEquippedSwordId)) {
    const stack = merged.get(oldEquippedSwordId);
    stack.count -= 1;
    if (stack.count <= 0) merged.delete(oldEquippedSwordId);
  }
  return [...merged.values()];
}

// Entries are [sword rarity tier, relative drop weight]. Weights are normalized at roll time,
// preserving the user's intended proportions when a supplied total is slightly below/above 100.
const BEE_STINGER_CRAFT_RULES = {
  0: { nextTier: 1, chance: 0.64 },
  1: { nextTier: 2, chance: 0.32 },
  2: { nextTier: 3, chance: 0.16 },
  3: { nextTier: 4, chance: 0.08 },
  4: { nextTier: 5, chance: 0.04 },
  5: { nextTier: 6, chance: 0.02 },
  6: { nextTier: 7, chance: 0.01 },
  7: { nextTier: 9, chance: 0.0001 } // Super -> Eternal, 0.01%; Unique uses a future special forge.
};
function swordTierIndex(swordId) {
  const sword = getSwordDefinition(swordId);
  return sword?.type === 'bee-stinger' ? sword.tierIndex : -1;
}
function getCraftRecipe(swordIds = canvasUi.craftSlots) {
  if (!Array.isArray(swordIds) || swordIds.length !== 5 || swordIds.some(id => !id) || swordIds.some(id => id !== swordIds[0])) return null;
  const tier = swordTierIndex(swordIds[0]);
  const rule = BEE_STINGER_CRAFT_RULES[tier];
  if (!rule) return null;
  return { inputId: swordIds[0], inputTier: tier, outputId: BEE_SWORDS[rule.nextTier].id, outputTier: rule.nextTier, chance: rule.chance };
}
function addCraftIngredient(swordId) {
  if (!game || canvasUi.craftSlots.length !== 5) return;
  const tier = swordTierIndex(swordId);
  if (tier < 0 || !BEE_STINGER_CRAFT_RULES[tier]) { canvasUi.craftNotice = 'THIS WEAPON CANNOT BE CRAFTED'; return; }
  const selected = canvasUi.craftSlots.filter(Boolean);
  if (selected.length && selected[0] !== swordId) { canvasUi.craftNotice = 'USE FIVE IDENTICAL WEAPONS'; return; }
  const stack = game.inventory.find(item => item.id === swordId);
  const alreadySelected = selected.filter(id => id === swordId).length;
  if (!stack || stack.count <= alreadySelected) { canvasUi.craftNotice = 'NOT ENOUGH WEAPONS'; return; }
  const emptyIndex = canvasUi.craftSlots.findIndex(id => !id);
  if (emptyIndex < 0) { canvasUi.craftNotice = 'FIVE ITEMS ARE ALREADY SELECTED'; return; }
  canvasUi.craftSlots[emptyIndex] = swordId;
  canvasUi.craftNotice = `${alreadySelected + 1}/5 STINGERS SELECTED`;
}
function removeCraftIngredient(index) {
  if (!Number.isInteger(index) || index < 0 || index >= 5) return;
  canvasUi.craftSlots[index] = null;
  canvasUi.craftNotice = 'INGREDIENT RETURNED TO WEAPONS';
}
function attemptBeeStingerCraft() {
  if (!game) return;
  const recipe = getCraftRecipe();
  if (!recipe) { canvasUi.craftNotice = 'SELECT FIVE IDENTICAL WEAPONS'; return; }
  const stack = game.inventory.find(item => item.id === recipe.inputId);
  if (!stack || stack.count < 5) { canvasUi.craftNotice = 'NOT ENOUGH STINGERS'; return; }
  const success = Math.random() < recipe.chance;
  if (success) {
    stack.count -= 5;
    addSwordStack(recipe.outputId, 1);
    canvasUi.craftNotice = `SUCCESS! ${BEE_SWORDS[recipe.outputTier].name.toUpperCase()} CREATED`;
  } else {
    // Florr-style failed attempts destroy 1–4 of the five selected ingredients.
    const lost = 1 + Math.floor(Math.random() * 4);
    stack.count -= lost;
    canvasUi.craftNotice = `FAILED — ${lost} STINGER${lost === 1 ? '' : 'S'} LOST`;
  }
  if (stack.count <= 0) game.inventory = game.inventory.filter(item => item.count > 0);
  canvasUi.craftSlots = Array(5).fill(null);
  renderInventory();
  persistGame();
}

const BEE_SWORD_DROP_TABLES = {
  0: [[0, 100]],
  1: [[0, 70], [1, 30]],
  2: [[2, 25], [1, 70], [0, 5]],
  3: [[3, 25], [2, 75]],
  4: [[4, 17], [3, 87]],
  5: [[5, 6], [4, 89], [3, 4]],
  6: [[6, 2], [5, 90], [4, 8]],
  7: [[7, .001], [6, 87], [5, 12.009]],
  8: [[8, .00000000001], [7, 1], [6, 99]],
  9: [[8, .00000000001], [7, 1], [6, 99]] // Eternal uses Unique's table until its own rates are defined.
};
function rollBeeSwordDrop(monster) {
  if (!game || !monster) return null;
  const entries = BEE_SWORD_DROP_TABLES[monster.tierIndex];
  if (!entries) return null;
  // Once the player is above level 40, only Common Bees stop dropping swords.
  if (monster.tierIndex === 0 && game.player.level > 40) return null;
  const eligible = entries;
  const totalWeight = eligible.reduce((sum, entry) => sum + entry[1], 0);
  let roll = Math.random() * totalWeight;
  let dropTier = eligible[eligible.length - 1][0];
  for (const [tier, weight] of eligible) {
    roll -= weight;
    if (roll <= 0) { dropTier = tier; break; }
  }
  let count = 1;
  // A Unique Bee's Ultra result drops a bundle of 3 or 4 Ultra Bee Stingers.
  if (monster.tierIndex === 8 && dropTier === 6) count = 3 + Math.floor(Math.random() * 2);
  return { swordId: BEE_SWORDS[dropTier].id, count, tierIndex: dropTier };
}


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
  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const dpr = Math.min(window.devicePixelRatio || 1, coarse ? 1 : 1.35);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  resizeMenuCanvas();
}

function resizeMenuCanvas() {
  const rect = menuCanvas.getBoundingClientRect();
  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const dpr = Math.min(window.devicePixelRatio || 1, coarse ? 1 : 1.35);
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
      version: 6,
      mapVersion: MAP_VERSION,
      name: game.name,
      player: { ...game.player, hitFlash: 0, swing: 0 },
      monsters: game.monsters,
      kills: game.kills,
      killCounts: game.killCounts,
      inventory: game.inventory,
      equippedSwordId: game.equippedSwordId,
      equippedSword2Id: game.equippedSword2Id || null,
      droppedSwords: game.droppedSwords || [],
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
        maxHp: 100,
        hp: savedPlayer.hp > 0 ? Math.min(savedPlayer.hp, 100) : 100,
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
      inventory: normalizeInventory(saved.inventory, saved.equippedSwordId || null, saved.version || 0),
      equippedSwordId: saved.equippedSwordId || null,
      droppedSwords: Array.isArray(saved.droppedSwords) ? saved.droppedSwords.filter(drop => Number.isFinite(drop.x) && Number.isFinite(drop.y) && getSwordDefinition(drop.swordId)).slice(0, 120) : [],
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
      x: COMMON_SPAWN.x, y: COMMON_SPAWN.y, radius: 19, hp: 100, maxHp: 100,
      level: 1, xp: 0, nextXp: 25, speed: 220, damage: 0,
      facing: 0, attackCooldown: 0, swing: 0, swingDuration: .23, hitFlash: 0, invulnerable: 1.5,
      lastDamager: 'Unknown'
    },
    monsters: [], particles: [], damageNumbers: [], name: playerName,
    elapsed: 0, kills: 0, killCounts: {}, inventory: [{ ...SWORDS[0], count: 1 }], equippedSwordId: null, droppedSwords: [],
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

function drawBeeStingerSwordLocal(context, length, sword) {
  const tier = Math.max(0, Math.min(9, Number(sword?.tierIndex) || 0));
  const rarityColor = sword?.color || RARITIES[tier].color;
  const scale = length / 64;
  context.save();
  context.scale(scale, scale);
  context.lineJoin = 'round';
  context.lineCap = 'round';
  context.shadowColor = rarityColor;
  context.shadowBlur = tier >= 6 ? 13 : tier >= 3 ? 8 : 3;

  // Hilt: a compact dark bee-shell handle with golden grip rings.
  context.fillStyle = '#362216';
  context.strokeStyle = '#120e0a';
  context.lineWidth = 1.6;
  context.beginPath();
  context.moveTo(-14, -4.2); context.quadraticCurveTo(-5, -6, 8, -3.4);
  context.lineTo(9, 3.4); context.quadraticCurveTo(-5, 6, -14, 4.2); context.closePath();
  context.fill(); context.stroke();
  context.shadowBlur = 0;
  context.strokeStyle = tier >= 4 ? rarityColor : '#d49c38';
  context.lineWidth = 2.4;
  const gripRings = tier >= 7 ? [-9, -3, 3] : tier >= 3 ? [-8, 1] : [-5];
  for (const gx of gripRings) {
    context.beginPath(); context.moveTo(gx, -4.2); context.lineTo(gx + 1.5, 4.2); context.stroke();
  }
  context.fillStyle = '#f4d176';
  context.beginPath(); context.arc(-14, 0, 2.7, 0, Math.PI * 2); context.fill();

  // Wing-shaped guard. Higher tiers grow larger and more angular wings.
  const wing = tier >= 8 ? 18 : tier >= 5 ? 15 : tier >= 2 ? 12 : 10;
  context.fillStyle = tier >= 5 ? rarityColor : '#f2d27a';
  context.strokeStyle = '#392719'; context.lineWidth = 1.4;
  context.beginPath();
  context.moveTo(7, -2); context.quadraticCurveTo(2, -wing, 15, -wing - 2);
  context.quadraticCurveTo(25, -wing + 1, 14, -1); context.closePath(); context.fill(); context.stroke();
  context.beginPath();
  context.moveTo(7, 2); context.quadraticCurveTo(2, wing, 15, wing + 2);
  context.quadraticCurveTo(25, wing - 1, 14, 1); context.closePath(); context.fill(); context.stroke();
  context.strokeStyle = 'rgba(255,255,255,.76)'; context.lineWidth = 1;
  context.beginPath();
  context.moveTo(9, -3); context.lineTo(17, -wing + 1);
  context.moveTo(9, 3); context.lineTo(17, wing - 1);
  context.stroke();

  // Main abdomen: silhouette width and color profile change by rarity.
  const belly = [6.2, 6.7, 7.4, 8.2, 8.8, 9.7, 10.5, 11.3, 12.2, 13.2][tier];
  const tipX = tier >= 8 ? 68 : tier >= 5 ? 66 : 63;
  const gold = tier >= 6 ? '#ffe58a' : '#f8d35e';
  const middle = tier >= 8 ? '#d7fbf4' : tier >= 6 ? rarityColor : tier >= 3 ? rarityColor : '#e8a82c';
  const bodyGradient = context.createLinearGradient(8, -belly, tipX, belly);
  bodyGradient.addColorStop(0, gold);
  bodyGradient.addColorStop(.35, middle);
  bodyGradient.addColorStop(.72, tier >= 5 ? rarityColor : '#e9ad32');
  bodyGradient.addColorStop(1, tier >= 8 ? '#ecfaff' : '#24180f');
  context.fillStyle = bodyGradient;
  context.strokeStyle = '#21170f'; context.lineWidth = 2;
  context.beginPath();
  context.moveTo(8, -belly * .72);
  context.quadraticCurveTo(20, -belly * 1.35, 34, -belly);
  context.quadraticCurveTo(50, -belly * .78, tipX, 0);
  context.quadraticCurveTo(50, belly * .78, 34, belly);
  context.quadraticCurveTo(20, belly * 1.35, 8, belly * .72);
  context.quadraticCurveTo(12, 0, 8, -belly * .72);
  context.closePath(); context.fill(); context.stroke();

  // Bee abdomen bands become progressively more segmented with rarity.
  context.save();
  context.beginPath();
  context.moveTo(8, -belly * .72);
  context.quadraticCurveTo(20, -belly * 1.35, 34, -belly);
  context.quadraticCurveTo(50, -belly * .78, tipX, 0);
  context.quadraticCurveTo(50, belly * .78, 34, belly);
  context.quadraticCurveTo(20, belly * 1.35, 8, belly * .72);
  context.quadraticCurveTo(12, 0, 8, -belly * .72);
  context.closePath(); context.clip();
  context.strokeStyle = '#21170f';
  context.lineWidth = tier >= 7 ? 4.8 : 4;
  const bands = [
    [31], [27, 39], [24, 35, 45], [22, 33, 44], [21, 31, 42, 50],
    [20, 30, 40, 49], [19, 29, 39, 48, 55], [18, 27, 37, 47, 55],
    [17, 26, 36, 46, 55], [16, 25, 35, 45, 54]
  ][tier];
  for (const bx of bands) {
    context.beginPath(); context.moveTo(bx - 2, -belly * 1.55); context.lineTo(bx + 2, belly * 1.55); context.stroke();
  }
  context.strokeStyle = '#fff4be'; context.globalAlpha = .92; context.lineWidth = tier >= 6 ? 2.2 : 1.3;
  context.beginPath(); context.moveTo(13, -belly * .28); context.quadraticCurveTo(35, -belly * .9, tipX - 7, -1); context.stroke();
  context.restore();

  // Tier-specific barbs and fins make the ten weapons visibly different in every view.
  context.strokeStyle = rarityColor;
  context.fillStyle = rarityColor;
  if (tier === 1) {
    context.beginPath(); context.moveTo(35, -6); context.lineTo(40, -13); context.lineTo(43, -5); context.fill();
  } else if (tier === 2) {
    context.beginPath(); context.moveTo(29, -7); context.lineTo(35, -16); context.lineTo(39, -6); context.fill();
    context.beginPath(); context.moveTo(29, 7); context.lineTo(35, 16); context.lineTo(39, 6); context.fill();
  } else if (tier === 3) {
    context.lineWidth = 2.4;
    context.beginPath(); context.moveTo(23, -8); context.lineTo(28, -17); context.lineTo(34, -8);
    context.moveTo(23, 8); context.lineTo(28, 17); context.lineTo(34, 8); context.stroke();
  } else if (tier === 4) {
    context.lineWidth = 3;
    context.beginPath(); context.moveTo(29, -8); context.lineTo(38, -19); context.lineTo(42, -7);
    context.moveTo(29, 8); context.lineTo(38, 19); context.lineTo(42, 7); context.stroke();
    context.beginPath(); context.arc(48, 0, 3.2, 0, Math.PI * 2); context.fill();
  } else if (tier === 5) {
    context.lineWidth = 3.2;
    context.beginPath(); context.moveTo(19, -9); context.lineTo(25, -21); context.lineTo(31, -8);
    context.moveTo(19, 9); context.lineTo(25, 21); context.lineTo(31, 8);
    context.moveTo(42, -7); context.lineTo(48, -16); context.lineTo(51, -5); context.stroke();
  } else if (tier === 6) {
    context.lineWidth = 2.8;
    context.beginPath(); context.moveTo(18, -9); context.lineTo(25, -23); context.lineTo(31, -9);
    context.moveTo(18, 9); context.lineTo(25, 23); context.lineTo(31, 9);
    context.moveTo(39, -8); context.lineTo(45, -18); context.lineTo(50, -6);
    context.moveTo(39, 8); context.lineTo(45, 18); context.lineTo(50, 6); context.stroke();
    context.fillStyle = '#fff7c5'; context.beginPath(); context.arc(34, 0, 3.2, 0, Math.PI * 2); context.fill();
  } else if (tier === 7) {
    context.lineWidth = 3.2;
    context.beginPath(); context.moveTo(17, -10); context.lineTo(24, -25); context.lineTo(31, -9);
    context.moveTo(17, 10); context.lineTo(24, 25); context.lineTo(31, 9);
    context.moveTo(39, -8); context.lineTo(46, -21); context.lineTo(51, -6);
    context.moveTo(39, 8); context.lineTo(46, 21); context.lineTo(51, 6); context.stroke();
    context.fillStyle = '#fff0ff'; context.beginPath(); context.arc(36, 0, 4, 0, Math.PI * 2); context.fill();
  } else if (tier === 8) {
    // Unique splits into two hooked stingers.
    context.lineWidth = 3.5;
    context.beginPath(); context.moveTo(51, 0); context.quadraticCurveTo(63, -10, 72, -15);
    context.moveTo(51, 0); context.quadraticCurveTo(63, 10, 72, 15); context.stroke();
    context.fillStyle = '#eaffff'; context.beginPath(); context.arc(35, 0, 4.2, 0, Math.PI * 2); context.fill();
  } else if (tier === 9) {
    // Eternal has a crystalline triple needle crown and a halo ridge.
    context.lineWidth = 3.4;
    context.beginPath(); context.moveTo(49, 0); context.lineTo(65, -17); context.lineTo(72, -19);
    context.moveTo(49, 0); context.lineTo(72, 0);
    context.moveTo(49, 0); context.lineTo(65, 17); context.lineTo(72, 19); context.stroke();
    context.strokeStyle = '#fff'; context.lineWidth = 1.3;
    context.beginPath(); context.ellipse(34, 0, 18, 17, 0, -.8, .8); context.stroke();
    context.fillStyle = '#fff'; context.beginPath(); context.arc(34, 0, 4.8, 0, Math.PI * 2); context.fill();
  }

  // The actual hooked stinger tip remains visible on Common through Super.
  if (tier <= 7) {
    context.fillStyle = tier >= 6 ? '#fff4a7' : '#21170f';
    context.strokeStyle = '#120e0a'; context.lineWidth = 1.2;
    context.beginPath();
    context.moveTo(52, -4.3); context.quadraticCurveTo(63, -2, 69, 0);
    context.quadraticCurveTo(61, 1.1, 57, 5.2);
    context.quadraticCurveTo(58, 1.5, 52, 1.2); context.closePath(); context.fill(); context.stroke();
  }
  context.restore();
}

function drawBeeStingerSwordIconOn(context, size, sword) {
  context.save();
  context.translate(size / 2, size / 2);
  context.rotate(-Math.PI / 2);
  // Center the whole hilt-to-stinger silhouette, not just the hilt pivot.
  context.translate(-29, 0);
  drawBeeStingerSwordLocal(context, size * .62, sword);
  context.restore();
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
  const equipped = game && game.equippedSwordId ? getSwordDefinition(game.equippedSwordId) : null;
  weaponSlot.classList.toggle('has-weapon', !!equipped);
  weaponSlot.style.borderColor = equipped ? (equipped.color || '#a7aaa3') : '';
  weaponSlot.style.setProperty('--rarity-color', equipped ? (equipped.color || '#a7aaa3') : 'transparent');
  weaponSlot.setAttribute('aria-label', equipped ? `${equipped.name} equipped. Click to unequip.` : 'Empty weapon slot. Click to open swords.');
  weaponSlot.title = equipped ? `${equipped.name} — ${equipped.damage} damage. Click to unequip.` : 'Weapon slot 1 — empty';
  const c = weaponSlotIcon.getContext('2d');
  c.clearRect(0, 0, weaponSlotIcon.width, weaponSlotIcon.height);
  if (equipped) drawSwordIconAt(c, 32, 32, 56, equipped);
}

function renderInventory() {
  if (!game) return;
  inventoryGrid.replaceChildren();
  const unequipped = game.inventory.filter(item => item.count > 0);
  inventoryEmpty.hidden = unequipped.length > 0;
  inventoryEmpty.textContent = game.equippedSwordId ? 'Your sword is equipped in the slot.' : 'No weapons in your inventory.';
  for (const item of unequipped) {
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = 'inventory-item';
    tile.style.setProperty('--rarity-color', item.color || '#a7aaa3');
    tile.title = `${item.name} · ${item.damage} damage · ${item.count} owned · Drag to equip`;
    const icon = document.createElement('canvas');
    icon.width = 64; icon.height = 64;
    drawSwordIconAt(icon.getContext('2d'), 32, 32, 56, item);
    const label = document.createElement('span');
    label.textContent = item.name;
    const rarity = document.createElement('small');
    rarity.textContent = `${item.rarity} · ${item.damage} DMG`;
    const stackCount = document.createElement('b');
    stackCount.className = 'inventory-stack-count';
    stackCount.textContent = `${item.count}x`;
    tile.append(icon, label, rarity, stackCount);
    tile.addEventListener('click', () => {
      equipSwordById(item.id);
    });
    inventoryGrid.append(tile);
  }
}

function renderMobCollection() {
  if (!game) return;
  mobsGrid.replaceChildren();
  MOB_COLLECTION_TIERS.forEach((tierIndex) => {
    const rarity = RARITIES[tierIndex];
    const kills = game.killCounts[tierIndex] || 0;
    const tile = document.createElement('div');
    tile.className = 'mob-collection-item';
    tile.style.setProperty('--rarity-color', rarity.color);
    const icon = document.createElement('canvas');
    icon.width = 72; icon.height = 72;
    if (kills > 0) drawBeeBody(icon.getContext('2d'), 36, 34, 25, rarity.color, 1, false, 0, tierIndex >= 6);
    const label = document.createElement('strong'); label.textContent = kills > 0 ? rarity.name : '';
    const count = document.createElement('small'); count.textContent = kills > 0 ? `${kills} defeated` : '';
    tile.append(icon, label, count);
    mobsGrid.append(tile);
  });
}

function toggleInventory(which) {
  if (which === 'craft') {
    const opening = !canvasUi.craftOpen;
    canvasUi.craftOpen = opening;
    swordsPanel.hidden = true;
    mobsPanel.hidden = true;
    document.querySelector('#swords-toggle').setAttribute('aria-expanded', 'false');
    document.querySelector('#mobs-toggle').setAttribute('aria-expanded', 'false');
    if (!opening) canvasUi.craftNotice = '';
    return;
  }
  canvasUi.craftOpen = false;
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
    unequipSword();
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
    equippedSword2Id: game.equippedSword2Id || null,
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
    equippedSword2Id: payload.equippedSword2Id || null,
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
      .on('broadcast', { event: 'mob-hit' }, ({ payload }) => {
        if (!window.__bladeWorldOwner || !payload || !game) return;
        const mob = game.monsters.find(item => item.id === payload.mobId);
        if (mob) {
          mob.hp = Math.max(0, mob.hp - Math.max(0, Number(payload.damage) || 0));
          mob.hitFlash = .16;
          mob.lastHitBy = payload.playerId || null;
        }
      })
      .on('broadcast', { event: 'mob-pickup' }, ({ payload }) => {
        if (!window.__bladeWorldOwner || !payload?.dropId || !game) return;
        game.droppedSwords = game.droppedSwords.filter(item => item.id !== payload.dropId);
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
    aggroLeashRange: isBoss ? 3200 : 2500 + tierIndex * 100,
    isAggro: false,
    facing: Math.random() * Math.PI * 2,
    dashTimer: 0,
    dashCooldown: 1.4 + Math.random() * 1.8,
    dashVX: 0, dashVY: 0,
    dashSide: Math.random() < .5 ? -1 : 1,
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
  const shown = Number.isInteger(amount) ? amount : Number(amount.toFixed(1));
  game.damageNumbers.push({ x, y, text: `-${numberFormat.format(shown)}`, color, life: .85, maxLife: .85, rise: critical ? 54 : 42, critical });
}

function attack() {
  if (!game || game.dead || game.player.attackCooldown > 0) return;
  const player = game.player;
  const equippedSwords = [game.equippedSwordId, game.equippedSword2Id]
    .map(getSwordDefinition).filter(Boolean);
  if (!equippedSwords.length) return;
  player.attackCooldown = .34;
  player.swing = player.swingDuration || .23;
  if (pointer.active) {
    const target = screenToWorld(pointer.x, pointer.y);
    player.facing = Math.atan2(target.y - player.y, target.x - player.x);
  }

  // A sword swing is an arc, not a single-target lock: every monster in the arc is hit.
  const attackArc = 1.42;
  const damage = equippedSwords.reduce((sum, sword) => sum + (Number(sword.damage) || 0), 0);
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
    if (window.__bladeWorldMirror && monster.id) {
      window.__bladeQueueWorldEvent?.('mob-hit', { mobId: monster.id, damage, playerId: profileId });
    } else {
      monster.hp = Math.max(0, monster.hp - damage);
    }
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
  const particleCap = 180;
  const allowed = Math.max(0, Math.min(amount, particleCap - (game?.particles?.length || 0)));
  for (let i = 0; i < allowed; i++) {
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
    // Levels now grant progression only; max HP stays 100 and weapon damage comes only from the sword.
    player.maxHp = 100;
    player.hp = Math.min(100, player.hp);
    burst(player.x, player.y, '#b9ec97', 8);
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
  for (const wall of getNearbyWalls(x - radius - 2, y - radius - 2, x + radius + 2, y + radius + 2)) {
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
  for (const wall of getNearbyWalls(left, top, right, bottom)) {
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
  const cellSize = 640; // Larger than the largest possible two-body overlap distance.
  for (let pass = 0; pass < 2; pass++) {
    const buckets = new Map();
    for (let i = 0; i < monsters.length; i++) {
      const m = monsters[i];
      const gx = Math.floor(m.x / cellSize), gy = Math.floor(m.y / cellSize);
      const key = `${gx},${gy}`;
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(i);
    }
    for (let i = 0; i < monsters.length; i++) {
      const a = monsters[i];
      const gx = Math.floor(a.x / cellSize), gy = Math.floor(a.y / cellSize);
      for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
        const candidates = buckets.get(`${gx + ox},${gy + oy}`);
        if (!candidates) continue;
        for (const j of candidates) {
          if (j <= i) continue;
          const b = monsters[j];
          let dx = b.x - a.x, dy = b.y - a.y;
          let distance = Math.hypot(dx, dy);
          const minDistance = a.radius + b.radius + 10;
          if (distance >= minDistance) continue;
          if (distance < .001) {
            const angle = ((i + 1) * 2.399 + (j + 1) * .73) % (Math.PI * 2);
            dx = Math.cos(angle); dy = Math.sin(angle); distance = 1;
          }
          const overlap = minDistance - distance;
          const nx = dx / distance, ny = dy / distance;
          const aWeight = b.isBoss ? .72 : .5;
          const bWeight = a.isBoss ? .72 : .5;
          const nextAX = a.x - nx * overlap * aWeight, nextAY = a.y - ny * overlap * aWeight;
          const nextBX = b.x + nx * overlap * bWeight, nextBY = b.y + ny * overlap * bWeight;
          if (isWalkable(nextAX, nextAY, a.radius)) { a.x = nextAX; a.y = nextAY; }
          if (isWalkable(nextBX, nextBY, b.radius)) { b.x = nextBX; b.y = nextBY; }
        }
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
  player.regenTimer = (player.regenTimer || 0) + dt;
  if (player.regenTimer >= 20) { player.regenTimer %= 20; if (player.hp < player.maxHp) player.hp = Math.min(player.maxHp, player.hp + 3); }
  player.invulnerable = Math.max(0, player.invulnerable - dt);

  let mx = 0;
  let my = 0;
  if (keys.has('w') || keys.has('arrowup')) my -= 1;
  if (keys.has('s') || keys.has('arrowdown')) my += 1;
  if (keys.has('a') || keys.has('arrowleft')) mx -= 1;
  if (keys.has('d') || keys.has('arrowright')) mx += 1;
  const stick = window.__bladeMoveStick || { x: 0, y: 0 };
  mx += Number(stick.x) || 0;
  my += Number(stick.y) || 0;
  const moveStrength = Math.min(1, Math.hypot(mx, my));
  const magnitude = Math.hypot(mx, my) || 1;
  movePlayerWithWallSlide((mx / magnitude) * player.speed * dt * moveStrength, (my / magnitude) * player.speed * dt * moveStrength);

  if (pointer.active) {
    const target = screenToWorld(pointer.x, pointer.y);
    player.facing = Math.atan2(target.y - player.y, target.x - player.x);
  }
  if ((pointer.down || keys.has(' ')) && player.attackCooldown <= 0) attack();

  game.zoneIndex = getZoneIndex(player.x, player.y);
  game.lastZone = game.zoneIndex;

  if (!window.__bladeWorldMirror) {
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
    if (tierIndex === 6 || tierIndex === 8) { game.specialTimers[tierIndex] = 999999; continue; }
    game.specialTimers[tierIndex] = (game.specialTimers[tierIndex] ?? (tierIndex === 7 ? 900 : 86400)) - dt;
    if (game.specialTimers[tierIndex] <= 0) {
      const alreadyAlive = game.monsters.some(monster => monster.tierIndex === tierIndex && monster.isBoss);
      if (!alreadyAlive) spawnBoss(tierIndex);
      game.specialTimers[tierIndex] = tierIndex === 7 ? 900 : 86400;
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
    monster.wobble += dt * (monster.isMEnes ? 1.45 : 2.2);
    if (monster.isMEnes) monster.walkPhase = (Number(monster.walkPhase) || 0) + dt * (monster.isAggro ? 7.4 : 2.4);
    monster.hitFlash = Math.max(0, monster.hitFlash - dt);
    monster.attackCooldown = Math.max(0, monster.attackCooldown - dt);
    monster.wanderTimer -= dt;
    monster.dashCooldown = Math.max(0, (monster.dashCooldown || 0) - dt);
    monster.dashTimer = Math.max(0, (monster.dashTimer || 0) - dt);

    let moveX = 0;
    let moveY = 0;
    const needsSightCheck = monster.isAggro || distance <= monster.aggroRange;
    const visibleToBee = needsSightCheck && hasLineOfSight(monster.x, monster.y, player.x, player.y);
    const canSeePlayer = distance <= monster.aggroRange && visibleToBee;
    if (canSeePlayer) monster.isAggro = true;
    // Bees instantly lose the target behind solid earth walls, but chase for a longer distance.
    if (!visibleToBee || distance > monster.aggroLeashRange) monster.isAggro = false;

    if (monster.isAggro) {
      moveX = dx / distance;
      moveY = dy / distance;
      // A quick diagonal sting-dash gives the Bee its sudden side-to-side attack.
      if (!monster.isMEnes && monster.dashTimer <= 0 && monster.dashCooldown <= 0 && distance < 410) {
        const angle = Math.atan2(dy, dx);
        const dashAngle = angle + monster.dashSide * .72;
        monster.dashVX = Math.cos(dashAngle);
        monster.dashVY = Math.sin(dashAngle);
        monster.dashTimer = .24;
        monster.dashCooldown = 2.1 + Math.random() * 1.25;
        monster.dashSide *= -1;
      }
      if (!monster.isMEnes && monster.dashTimer > 0) {
        moveX = monster.dashVX;
        moveY = monster.dashVY;
      }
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
    if (Math.hypot(moveX, moveY) > .01) monster.facing = Math.atan2(moveY, moveX);

    if (distance > player.radius + monster.radius + 4) {
      // M.Enes walks across the ground instead of using the Bee's quick gliding pace.
      const speedFactor = monster.isMEnes
        ? (monster.isAggro ? .78 : .22)
        : (monster.dashTimer > 0 ? 4.8 : (monster.isAggro ? 1.12 : .3));
      const nextX = monster.x + moveX * monster.speed * speedFactor * dt;
      const nextY = monster.y + moveY * monster.speed * speedFactor * dt;
      if (isWalkable(nextX, nextY, monster.radius)) {
        monster.x = nextX;
        monster.y = nextY;
      } else {
        if (isWalkable(nextX, monster.y, monster.radius)) monster.x = nextX;
        if (isWalkable(monster.x, nextY, monster.radius)) monster.y = nextY;
        monster.wanderTimer = Math.min(monster.wanderTimer, .25);
        if (monster.dashTimer > 0) monster.dashTimer = 0;
      }
    } else if (monster.attackCooldown <= 0 && player.invulnerable <= 0 && visibleToBee) {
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
      if (monster.isMEnes) {
        game.mEnesKillCounts = game.mEnesKillCounts || {};
        const killerId = monster.lastHitBy || profileId;
        const killEventId = `menes-kill-${monster.id || `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
        game.sharedKillEvents = Array.isArray(game.sharedKillEvents) ? game.sharedKillEvents : [];
        game.sharedKillEvents.push({
          id: killEventId, mobType: 'menes', tierIndex: monster.tierIndex,
          killerId, at: Date.now()
        });
        if (game.sharedKillEvents.length > 100) game.sharedKillEvents.shift();
        if (killerId === profileId) {
          game.mEnesKillCounts[monster.tierIndex] = (game.mEnesKillCounts[monster.tierIndex] || 0) + 1;
          window.__bladeMarkKillEventSeen?.(killEventId);
        }
      } else {
        game.killCounts[monster.tierIndex] = (game.killCounts[monster.tierIndex] || 0) + 1;
      }
      gainXp(monster.xp);
      const loot = rollBeeSwordDrop(monster);
      if (loot) {
        game.droppedSwords.push({ id: `drop-${Date.now()}-${Math.random().toString(36).slice(2)}`, swordId: loot.swordId, count: loot.count, x: monster.x, y: monster.y, bob: Math.random() * Math.PI * 2 });
        if (game.droppedSwords.length > 120) game.droppedSwords.shift();
      }
      burst(monster.x, monster.y, monster.color, 8);
      if (!mobsPanel.hidden) renderMobCollection();
    } else {
      surviving.push(monster);
    }
  }
  game.monsters = surviving;
  if (game.monsters.length !== originalMonsterCount) persistGame();
  }

  if (window.__bladeWorldMirror) {
    player.sharedContactTimer = Math.max(0, (player.sharedContactTimer || 0) - dt);
    if (player.sharedContactTimer <= 0 && player.invulnerable <= 0) {
      const touching = game.monsters.find(monster => Math.hypot(monster.x - player.x, monster.y - player.y) <= player.radius + monster.radius + 4);
      if (touching) {
        player.hp = Math.max(0, player.hp - touching.damage);
        player.lastDamager = touching.name;
        player.hitFlash = .22;
        player.invulnerable = .62;
        player.sharedContactTimer = .95;
        addDamageNumber(player.x, player.y - 26, touching.damage, '#ff9ba3', touching.isBoss);
        burst(player.x, player.y, '#f4a1a3', 8);
      }
    }
  }

  // Pick up Bee Stingers by walking over them. Stacks merge by exact sword rarity.
  if (game.droppedSwords?.length) {
    const remainingDrops = [];
    for (const drop of game.droppedSwords) {
      if (Math.hypot(drop.x - player.x, drop.y - player.y) <= player.radius + 30) {
        addSwordStack(drop.swordId, drop.count || 1);
        if (window.__bladeWorldMirror && drop.id) {
          window.__bladeClaimedDropIds?.add(drop.id);
          window.__bladeQueueWorldEvent?.('mob-pickup', { dropId: drop.id, playerId: profileId });
        }
        const sword = getSwordDefinition(drop.swordId);
        persistGame();
      } else remainingDrops.push(drop);
    }
    game.droppedSwords = remainingDrops;
  }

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
  if (game.particles.length) game.particles = game.particles.filter(particle => particle.life > 0);
  for (const damage of game.damageNumbers) {
    damage.life -= dt;
    damage.y -= damage.rise * dt;
  }
  if (game.damageNumbers.length) game.damageNumbers = game.damageNumbers.filter(damage => damage.life > 0);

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



let grassPattern = null;
const GRASS_TILE_SIZE = 448; // Four world grass cells, cached once and repeated while the camera moves.
function getGrassPattern() {
  if (grassPattern) return grassPattern;
  const tile = document.createElement('canvas');
  tile.width = GRASS_TILE_SIZE;
  tile.height = GRASS_TILE_SIZE;
  const tileCtx = tile.getContext('2d');
  const spacing = 112;
  for (let ix = 0; ix < 4; ix++) {
    for (let iy = 0; iy < 4; iy++) {
      const random = seededRandom(ix, iy);
      const x = ix * spacing + random * 46;
      const y = iy * spacing + seededRandom(iy, ix) * 46;
      tileCtx.fillStyle = random > .5 ? 'rgba(205,232,173,.16)' : 'rgba(8,24,13,.22)';
      tileCtx.beginPath();
      tileCtx.ellipse(x, y, 1.4 + random * 1.8, 3 + random * 2, random * 2, 0, Math.PI * 2);
      tileCtx.fill();
    }
  }
  grassPattern = ctx.createPattern(tile, 'repeat');
  return grassPattern;
}
function drawWorldGrass(cameraX, cameraY, width, height) {
  const pattern = getGrassPattern();
  if (!pattern) return;
  const offsetX = ((width / 2 - cameraX) % GRASS_TILE_SIZE + GRASS_TILE_SIZE) % GRASS_TILE_SIZE;
  const offsetY = ((height / 2 - cameraY) % GRASS_TILE_SIZE + GRASS_TILE_SIZE) % GRASS_TILE_SIZE;
  pattern.setTransform({ a: 1, b: 0, c: 0, d: 1, e: offsetX, f: offsetY });
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, width, height);
}

function worldToScreen(x, y, cameraX, cameraY) {
  return { x: window.innerWidth / 2 + x - cameraX, y: window.innerHeight / 2 + y - cameraY };
}

function drawBiome(zone, index, cameraX, cameraY) {
  const point = worldToScreen(zone.left, zone.top, cameraX, cameraY);
  const right = point.x + zone.width;
  const bottom = point.y + zone.height;
  if (right < -80 || point.x > window.innerWidth + 80 || bottom < -80 || point.y > window.innerHeight + 80) return;
  // Every biome shares the same garden grass; only the earthy maze layout changes.
  ctx.fillStyle = '#47784a';
  ctx.fillRect(point.x, point.y, zone.width, zone.height);
  ctx.fillStyle = 'rgba(177,213,135,.035)';
  ctx.fillRect(point.x, point.y, zone.width, zone.height);
}

const wallSpriteCache = new Map();
function createWallSprite(wall, index) {
  const pad = 24;
  const sprite = document.createElement('canvas');
  sprite.width = Math.max(1, Math.ceil(wall.width + pad * 2));
  sprite.height = Math.max(1, Math.ceil(wall.height + pad * 2));
  const c = sprite.getContext('2d');
  const x = pad, y = pad;
  c.save();
  c.shadowColor = 'rgba(15,20,10,.40)';
  c.shadowBlur = wall.divider ? 16 : 11;
  c.shadowOffsetY = 5;
  const gradient = wall.width > wall.height
    ? c.createLinearGradient(0, y, 0, y + wall.height)
    : c.createLinearGradient(x, 0, x + wall.width, 0);
  gradient.addColorStop(0, '#9a7044'); gradient.addColorStop(.22, '#805a36');
  gradient.addColorStop(.68, '#67472e'); gradient.addColorStop(1, '#493522');
  c.fillStyle = gradient;
  c.beginPath(); c.roundRect(x, y, wall.width, wall.height, Math.min(18, wall.divider ? 13 : 9)); c.fill();
  c.shadowBlur = 0; c.shadowOffsetY = 0;
  c.strokeStyle = 'rgba(190,151,91,.62)'; c.lineWidth = wall.divider ? 7 : 5;
  c.beginPath();
  if (wall.width > wall.height) { c.moveTo(x + 10, y + 6); c.lineTo(x + wall.width - 10, y + 6); }
  else { c.moveTo(x + 6, y + 10); c.lineTo(x + 6, y + wall.height - 10); }
  c.stroke();
  const seed = (index + 1) * 17;
  const longSide = Math.max(wall.width, wall.height);
  const marks = Math.min(22, Math.floor(longSide / 54));
  for (let mark = 0; mark < marks; mark++) {
    const t = ((mark * 37 + seed * 11) % 997) / 997;
    const u = ((mark * 53 + seed * 7) % 991) / 991;
    const px = x + 8 + (wall.width - 16) * (wall.width > wall.height ? t : u);
    const py = y + 8 + (wall.height - 16) * (wall.height >= wall.width ? t : u);
    c.fillStyle = mark % 2 ? 'rgba(40,29,18,.20)' : 'rgba(224,184,119,.19)';
    c.beginPath(); c.ellipse(px, py, 2.3 + (mark % 3), 1.4 + (mark % 2), (mark % 4) * .3, 0, Math.PI * 2); c.fill();
  }
  c.restore();
  return { canvas: sprite, pad };
}
function drawMazeWalls(cameraX, cameraY) {
  for (let index = 0; index < MAZE_WALLS.length; index++) {
    const wall = MAZE_WALLS[index];
    const point = worldToScreen(wall.x, wall.y, cameraX, cameraY);
    if (point.x + wall.width < -80 || point.x > window.innerWidth + 80 || point.y + wall.height < -80 || point.y > window.innerHeight + 80) continue;
    let cached = wallSpriteCache.get(index);
    if (!cached) {
      cached = createWallSprite(wall, index);
      wallSpriteCache.set(index, cached);
      // Keep the cache bounded when players explore the whole Garden.
      if (wallSpriteCache.size > 32) wallSpriteCache.delete(wallSpriteCache.keys().next().value);
    }
    ctx.drawImage(cached.canvas, point.x - cached.pad, point.y - cached.pad);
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


// Bee creature art: all current mob rarities share one animated Bee species.
// The original player renderer remains untouched.
function drawBeeBody(context, x, y, size, color, wobble = 0, hit = false, facing = 0, boss = false) {
  const s = Math.max(9, size);
  context.save();
  context.translate(x, y + Math.sin(wobble * 2.8) * Math.min(2.8, s * .035));
  context.rotate(facing || 0);
  context.globalAlpha = hit ? .94 : 1;
  context.shadowColor = hit ? '#fff' : color;
  context.shadowBlur = boss ? Math.min(28, 10 + s * .12) : 7;
  const flap = Math.sin(wobble * 12) * .20;
  // Translucent wings flutter above the striped abdomen.
  context.fillStyle = hit ? 'rgba(255,255,255,.72)' : 'rgba(218,245,255,.78)';
  context.strokeStyle = 'rgba(255,255,255,.66)';
  context.lineWidth = Math.max(1, s * .035);
  for (const side of [-1, 1]) {
    context.save();
    context.rotate(side * flap);
    context.beginPath(); context.ellipse(-s * .12, side * s * .36, s * .29, s * .43, side * -.22, 0, Math.PI * 2); context.fill(); context.stroke();
    context.restore();
  }
  context.shadowBlur = 0;
  // Abdomen with classic yellow/black bee stripes.
  const abdomen = context.createRadialGradient(-s * .18, -s * .2, s * .06, 0, 0, s * .78);
  abdomen.addColorStop(0, hit ? '#fff' : '#ffe77b');
  abdomen.addColorStop(.55, hit ? '#fff' : '#f5bf35');
  abdomen.addColorStop(1, hit ? '#eee' : '#b97822');
  context.fillStyle = abdomen;
  context.beginPath(); context.ellipse(-s * .10, 0, s * .65, s * .47, 0, 0, Math.PI * 2); context.fill();
  context.save();
  context.beginPath(); context.ellipse(-s * .10, 0, s * .65, s * .47, 0, 0, Math.PI * 2); context.clip();
  context.fillStyle = hit ? '#fff' : '#33271b';
  context.fillRect(-s * .40, -s * .52, s * .13, s * 1.04);
  context.fillRect(-s * .02, -s * .52, s * .13, s * 1.04);
  context.fillRect(s * .34, -s * .52, s * .13, s * 1.04);
  context.restore();
  // Rear stinger and tiny legs.
  context.fillStyle = hit ? '#fff' : '#4b3520';
  context.beginPath(); context.moveTo(-s * .68, 0); context.lineTo(-s * .94, -s * .10); context.lineTo(-s * .68, s * .12); context.closePath(); context.fill();
  context.strokeStyle = '#49351e'; context.lineWidth = Math.max(1, s * .045); context.lineCap = 'round';
  for (const legX of [-.28, .10, .34]) {
    context.beginPath(); context.moveTo(s * legX, s * .34); context.lineTo(s * (legX - .04), s * .62); context.stroke();
  }
  // Head and eyes.
  context.fillStyle = hit ? '#fff' : '#55391f';
  context.beginPath(); context.arc(s * .48, -s * .02, s * .31, 0, Math.PI * 2); context.fill();
  context.fillStyle = hit ? '#777' : '#fff9e8';
  context.beginPath(); context.arc(s * .56, -s * .11, Math.max(1.7, s * .10), 0, Math.PI * 2); context.fill();
  context.fillStyle = '#231a13';
  context.beginPath(); context.arc(s * .59, -s * .11, Math.max(1, s * .045), 0, Math.PI * 2); context.fill();
  context.strokeStyle = hit ? '#fff' : '#55391f'; context.lineWidth = Math.max(1, s * .045);
  context.beginPath(); context.moveTo(s * .48, -s * .27); context.quadraticCurveTo(s * .40, -s * .58, s * .59, -s * .61); context.stroke();
  context.beginPath(); context.moveTo(s * .64, -s * .24); context.quadraticCurveTo(s * .70, -s * .52, s * .82, -s * .49); context.stroke();
  context.fillStyle = hit ? '#fff' : color;
  context.beginPath(); context.arc(s * .59, -s * .61, Math.max(1.8, s * .07), 0, Math.PI * 2); context.arc(s * .82, -s * .49, Math.max(1.8, s * .07), 0, Math.PI * 2); context.fill();
  if (boss) {
    context.strokeStyle = color; context.lineWidth = Math.max(1.8, s * .055);
    context.beginPath(); context.arc(0, 0, s * .83, -.75, .65); context.stroke();
  }
  context.restore();
}

const beeSpriteCache = new Map();
function getCachedBeeSprite(tierIndex, phase) {
  if (tierIndex > 5) return null; // Bosses remain live-rendered at full resolution.
  if (!beeSpriteCache.has(tierIndex)) beeSpriteCache.set(tierIndex, new Array(8));
  const frames = beeSpriteCache.get(tierIndex);
  const frameIndex = ((phase % 8) + 8) % 8;
  if (frames[frameIndex]) return frames[frameIndex];
  const rarity = RARITIES[tierIndex];
  const radius = rarity.size;
  const side = Math.ceil(radius * 2.55 + 12);
  const sprite = document.createElement('canvas');
  sprite.width = side; sprite.height = side;
  const spriteCtx = sprite.getContext('2d');
  drawBeeBody(spriteCtx, side / 2, side / 2, radius, rarity.color, frameIndex * (Math.PI * 2 / 8), false, 0, false);
  frames[frameIndex] = sprite;
  return sprite;
}

function drawMonster(monster, cameraX, cameraY) {
  const point = worldToScreen(monster.x, monster.y, cameraX, cameraY);
  const x = point.x;
  const y = point.y;
  const size = monster.radius;
  const flash = monster.hitFlash > 0;
  if (!flash && !monster.isBoss && monster.tierIndex <= 5) {
    const phase = Math.round(((monster.wobble || 0) % (Math.PI * 2)) / (Math.PI * 2) * 8);
    const sprite = getCachedBeeSprite(monster.tierIndex, phase);
    ctx.save(); ctx.translate(x, y); ctx.rotate(monster.facing || 0);
    ctx.drawImage(sprite, -sprite.width / 2, -sprite.height / 2); ctx.restore();
  } else {
    drawBeeBody(ctx, x, y, size, monster.color, monster.wobble, flash, monster.facing || 0, monster.isBoss);
  }
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = `900 ${Math.max(4, Math.min(6, size * .055))}px Inter, sans-serif`;
  ctx.fillStyle = flash ? '#fff' : monster.color;
  ctx.shadowColor = '#172115'; ctx.shadowBlur = 2;
  const barWidth = Math.max(50, Math.min(194, size * 2.25));
  const barY = y + size * .76 + 12;
  ctx.fillText(monster.rarity.toUpperCase(), x, barY - 3);
  const barH = Math.max(11, Math.min(17, size * .19));
  ctx.fillStyle = 'rgba(9,16,10,.88)';
  roundedRect(ctx, x - barWidth / 2, barY, barWidth, barH, 5); ctx.fill();
  const ratio = Math.max(0, Math.min(1, monster.hp / monster.maxHp));
  const fillW = Math.max(0, (barWidth - 3) * ratio);
  if (fillW > 0) {
    ctx.fillStyle = '#70d66f';
    roundedRect(ctx, x - barWidth / 2 + 1.5, barY + 1.5, fillW, barH - 3, 4); ctx.fill();
  }
  ctx.shadowBlur = 0;
  ctx.font = `900 ${Math.max(7, Math.min(10, barH * .68))}px Inter, sans-serif`;
  ctx.fillStyle = ratio > .36 ? '#17331b' : '#f5f8ee';
  ctx.fillText(`${numberFormat.format(Math.ceil(monster.hp))} / ${numberFormat.format(monster.maxHp)}`, x, barY + barH * .74);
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

// Preserve the v0.5.0 player body, glow/reflection and eye art. Only the sword and rounded hand turn.
function drawPlayer(cameraX, cameraY) {
  const player = game.player;
  const point = worldToScreen(player.x, player.y, cameraX, cameraY);
  const x = point.x;
  const y = point.y;
  const hit = player.hitFlash > 0;

  // Keep the player's body, reflection and eyes facing the screen.
  // Only the weapon arm/sword rotates toward the attack direction.
  ctx.save();
  ctx.translate(x, y);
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
  // Eyes stay fixed and do not rotate with the sword.
  ctx.fillStyle = hit ? '#aaa' : '#f2fff1';
  ctx.beginPath();
  ctx.arc(-4, 0, 2, 0, Math.PI * 2);
  ctx.arc(4, 0, 2, 0, Math.PI * 2);
  ctx.fill();

  if (game.equippedSwordId) {
    const swingDuration = player.swingDuration || .23;
    const swingProgress = player.swing > 0 ? 1 - player.swing / swingDuration : 1;
    const swingOffset = player.swing > 0 ? (-.78 + swingProgress * 1.56) : 0;
    ctx.save();
    ctx.rotate(player.facing + swingOffset);

    // Preserve the familiar curved sword-swing trail.
    if (player.swing > 0) {
      ctx.strokeStyle = `rgba(247,255,235,${Math.min(1, player.swing / .22)})`;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, 58, -.94, .94);
      ctx.stroke();
    }

    ctx.translate(10, 0);
    const heldSword = getSwordDefinition(game.equippedSwordId);
    if (heldSword?.type === 'bee-stinger') {
      drawBeeStingerSwordLocal(ctx, 57, heldSword);
    } else if (heldSword?.type === 'obese-sword' && window.drawObeseSwordLocal) {
      window.drawObeseSwordLocal(ctx, 57, heldSword);
    } else {
      // Original Wooden Sword remains visually distinct from Bee Stingers.
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#9b6b3d'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(35, 0); ctx.stroke();
      ctx.fillStyle = '#d8d1bc';
      ctx.beginPath(); ctx.moveTo(35, -5); ctx.lineTo(51, 0); ctx.lineTo(35, 5); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#ead7a8'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(7, -10); ctx.lineTo(7, 10); ctx.stroke();
    }

    // A small rounded hand grips the actual stinger hilt; it follows only the weapon.
    const hand = ctx.createRadialGradient(0, -3, 1, 0, 0, 8);
    hand.addColorStop(0, hit ? '#fff' : '#e8f4d9');
    hand.addColorStop(.72, hit ? '#eee' : '#8bc6a7');
    hand.addColorStop(1, hit ? '#ccc' : '#376d5e');
    ctx.fillStyle = hand;
    ctx.strokeStyle = hit ? '#fff' : '#d7f4df';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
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
  drawClassicAvatarBody(ctx, 19, false, false, 0);
  const remoteSword = getSwordDefinition(remote.equippedSwordId);
  const drawRemoteHandWeapon = (weapon, angle, offsetX, offsetY) => {
    if (!weapon) return;
    ctx.save(); ctx.rotate(angle); ctx.translate(offsetX, offsetY);
    if (weapon.type === 'bee-stinger') drawBeeStingerSwordLocal(ctx, 57, weapon);
    else if (weapon.type === 'obese-sword' && window.drawObeseSwordLocal) window.drawObeseSwordLocal(ctx, 57, weapon);
    else drawSwordIconAt(ctx, 25, 0, 34, weapon);
    const remoteHand = ctx.createRadialGradient(0, -3, 1, 0, 0, 8);
    remoteHand.addColorStop(0, '#e8f4d9'); remoteHand.addColorStop(.72, '#8bc6a7'); remoteHand.addColorStop(1, '#376d5e');
    ctx.fillStyle = remoteHand; ctx.strokeStyle = '#d7f4df'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  };
  // Remote players also show one weapon in each hand, with mirrored hand positions.
  const remoteFacing=remote.facing||0;
  drawRemoteHandWeapon(remoteSword,remoteFacing-.23,7,-11);
  const remoteSecondSword=getSwordDefinition(remote.equippedSword2Id);
  drawRemoteHandWeapon(remoteSecondSword,remoteFacing+.23,7,11);
  ctx.restore();
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '800 10px Inter, sans-serif';
  ctx.fillStyle = '#e6f6ea';
  ctx.shadowColor = '#111'; ctx.shadowBlur = 5;
  ctx.fillText(remote.name, point.x, point.y - 31);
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

let lastMinimapUpdate = 0;
function drawMinimap(force = false) {
  const now = performance.now();
  if (!force && now - lastMinimapUpdate < 100) return;
  lastMinimapUpdate = now;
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
    miniCtx.fillStyle = '#47784a';
    miniCtx.fillRect(mapX(zone.left), mapY(zone.top), zone.width / WORLD_WIDTH * mapW, zone.height / WORLD_HEIGHT * mapH);
  }
  miniCtx.globalAlpha = 1;
  miniCtx.fillStyle = '#805a36';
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


function drawDroppedSwords(cameraX, cameraY) {
  if (!game.droppedSwords?.length) return;
  for (const drop of game.droppedSwords) {
    const point = worldToScreen(drop.x, drop.y, cameraX, cameraY);
    if (point.x < -65 || point.x > window.innerWidth + 65 || point.y < -72 || point.y > window.innerHeight + 72) continue;
    const sword = getSwordDefinition(drop.swordId);
    if (!sword) continue;
    const pulse = 1 + Math.sin(game.elapsed * 4 + (drop.bob || 0)) * .035;
    const cardW = 86, cardH = 72;
    ctx.save();
    ctx.globalAlpha = .97;
    ctx.shadowColor = sword.color; ctx.shadowBlur = 10;
    ctx.fillStyle = 'rgba(13,20,14,.94)'; ctx.strokeStyle = sword.color; ctx.lineWidth = 1.6;
    roundedRect(ctx, point.x - cardW / 2, point.y - cardH / 2, cardW, cardH, 8); ctx.fill(); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.save(); ctx.translate(point.x, point.y - 13); ctx.scale(pulse, pulse);
    drawSwordIconAt(ctx, 0, 0, 48, sword); ctx.restore();
    canvasText(sword.name.toUpperCase(), point.x, point.y + 22, 6.2, '#f7f7ee', 900, 'center');
    canvasText(sword.rarity.toUpperCase(), point.x, point.y + 31, 5.8, sword.color, 900, 'center');
    if ((drop.count || 1) > 1) {
      ctx.fillStyle = '#fff'; roundedRect(ctx, point.x + 17, point.y - 25, 21, 12, 4); ctx.fill();
      canvasText(`${drop.count}x`, point.x + 27.5, point.y - 16, 6, '#172018', 900, 'center');
    }
    ctx.restore();
  }
}

function draw() {
  if (!game) return;
  const cameraX = game.player.x;
  const cameraY = game.player.y;
  drawGarden(cameraX, cameraY);
  drawDroppedSwords(cameraX, cameraY);
  const viewMargin = 360;
  for (const monster of game.monsters) {
    const sx = monster.x - cameraX, sy = monster.y - cameraY;
    if (sx < -window.innerWidth / 2 - viewMargin || sx > window.innerWidth / 2 + viewMargin || sy < -window.innerHeight / 2 - viewMargin || sy > window.innerHeight / 2 + viewMargin) continue;
    drawMonster(monster, cameraX, cameraY);
  }
  for (const remote of remotePlayers.values()) drawRemotePlayer(remote, cameraX, cameraY);
  drawParticlesAndNumbers(cameraX, cameraY);
  if (!game.dead) {
    drawPlayer(cameraX, cameraY);
    drawLocalPlayerStatus(cameraX, cameraY);
  }
  drawCanvasHud();
}

function drawLocalPlayerStatus(cameraX, cameraY) {
  const player = game.player;
  const point = worldToScreen(player.x, player.y, cameraX, cameraY);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '900 9px Inter, sans-serif';
  ctx.fillStyle = '#d9f5c6'; ctx.shadowColor = '#0b160e'; ctx.shadowBlur = 5;
  const width = 54, y = point.y + player.radius + 8;
  ctx.fillText(`LEVEL ${player.level}`, point.x, y - 4);
  if (player.hp < player.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,.75)'; roundedRect(ctx, point.x - width / 2, y, width, 7, 4); ctx.fill();
    ctx.fillStyle = '#67d77b'; roundedRect(ctx, point.x - width / 2 + 1, y + 1, (width - 2) * Math.max(0, player.hp / player.maxHp), 5, 3); ctx.fill();
  }
  ctx.restore();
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

const canvasUi = { hits: [], chatFocused: false, hoverKey: null, pressedKey: null, drag: null, craftOpen: false, craftSlots: Array(5).fill(null), craftNotice: '' };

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
  const palette = id === 'swords' ? { base: '#174b7d', hover: '#236aa9', press: '#0d365e', edge: '#73baff' }
    : id === 'mobs' ? { base: '#77621c', hover: '#9b8023', press: '#51420f', edge: '#f4d76d' }
    : (id === 'craft' || id === 'craft-submit') ? { base: '#70452b', hover: '#96613a', press: '#4b2d1c', edge: '#d5a879' } : null;
  if (danger) {
    fill = pressed ? 'rgba(135,25,32,.98)' : hover ? 'rgba(205,53,62,.96)' : 'rgba(112,29,35,.90)';
    stroke = hover || pressed ? '#ff9a9f' : 'rgba(236,105,112,.62)';
    textColor = '#fff4f4';
  } else if (palette) {
    fill = pressed ? palette.press : hover ? palette.hover : palette.base;
    stroke = hover || pressed ? '#ffffff' : palette.edge;
    textColor = '#ffffff';
  } else if (pressed) {
    fill = accent ? 'rgba(123,185,92,.42)' : 'rgba(46,76,49,.98)';
    stroke = '#c8edb5'; textColor = '#ffffff';
  } else if (hover) {
    fill = accent ? 'rgba(169,223,133,.32)' : 'rgba(42,72,45,.96)';
    stroke = '#a9df85'; textColor = '#ffffff';
  }
  canvasPanel(x, y, width, height, fill, stroke, 7);
  canvasText(text, x + width / 2, y + height / 2 + fontSize * .34, fontSize, textColor, 850, 'center');
  uiHit(id, x, y, width, height);
}

function drawCanvasHud() {
  if (!game) return;
  const w = window.innerWidth;
  const h = window.innerHeight;
  const compact = w < 760 || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches && w < 1024);
  canvasUi.hits = [];

  const topGradient = ctx.createLinearGradient(0, 0, 0, 92);
  topGradient.addColorStop(0, 'rgba(8,17,11,.94)');
  topGradient.addColorStop(1, 'rgba(8,17,11,.30)');
  ctx.fillStyle = topGradient; ctx.fillRect(0, 0, w, 88);
  ctx.strokeStyle = 'rgba(189,222,185,.12)'; ctx.beginPath(); ctx.moveTo(0, 87.5); ctx.lineTo(w, 87.5); ctx.stroke();

  const barX = 14;
  const barW = compact ? Math.min(160, Math.max(112, w * .43)) : 214;
  canvasText(game.name, barX, 19, compact ? 10 : 12, '#f2f6ed', 900);
  canvasText(`LVL ${game.player.level}`, barX + barW, 19, 9, '#b8e995', 900, 'right');
  canvasText('HEALTH', barX, 35, 7, '#c2d1bc', 900);
  canvasText(`${Math.ceil(game.player.hp)} / ${game.player.maxHp}`, barX + barW, 35, 7, '#dbe6d5', 800, 'right');
  if (game.player.hp < game.player.maxHp) {
    ctx.fillStyle = 'rgba(255,255,255,.13)'; roundedRect(ctx, barX, 40, barW, 6, 4); ctx.fill();
    ctx.fillStyle = '#67d77b'; roundedRect(ctx, barX, 40, barW * Math.max(0, game.player.hp / game.player.maxHp), 6, 4); ctx.fill();
  }
  const xpW = Math.max(72, barW - 54);
  canvasText('XP', barX, 61, 7, '#c2d1bc', 900);
  canvasText(`${game.player.xp} / ${game.player.nextXp}`, barX + xpW, 61, 7, '#dbe6d5', 800, 'right');
  ctx.fillStyle = 'rgba(255,255,255,.13)'; roundedRect(ctx, barX, 66, xpW, 4, 3); ctx.fill();
  ctx.fillStyle = '#a9df85'; roundedRect(ctx, barX, 66, xpW * Math.max(0, game.player.xp / game.player.nextXp), 4, 3); ctx.fill();

  const status = networkReady ? `${remotePlayers.size + 1} ONLINE` : (onlineLabel.textContent || 'SETUP REQUIRED');
  canvasText(status, w - 58, 20, compact ? 6.5 : 8, networkReady ? '#a9df85' : '#aab7a5', 900, 'right');
  canvasButton('×', w - 46, 7, 36, 36, 'back', false, true, 24);
  canvasText(`${Math.round(smoothedFps || 0)} FPS · ${Math.round(currentFrameMs)} MS`, w - 10, 59, compact ? 7 : 8, '#b7c9b0', 800, 'right');

  const equipped = getSwordDefinition(game.equippedSwordId);
  const equippedSecond = getSwordDefinition(game.equippedSword2Id);
  const secondSlotUnlocked = Number(game.player.weaponSlotTier) >= 1;
  const slotSize = compact ? 58 : 68;
  const pairWidth = secondSlotUnlocked ? slotSize * 2 + 9 : slotSize;
  const slotX = Math.round(w / 2 - pairWidth / 2);
  const slotY = h - slotSize - (compact ? 10 : 13);

  if (compact) {
    // Portrait layout: SWORDS -> MOBS -> compact Garden Chat, stacked in that order.
    // Short landscape screens use a horizontal pair to preserve space above the touch pad.
    const shortScreen = h < 520;
    if (shortScreen) {
      canvasButton('⚔ WEAPONS', 8, 96, 86, 34, 'swords', false, false, 7.5);
      canvasButton('🐝 MOBS', 98, 96, 70, 34, 'mobs', false, false, 7.5);
      canvasButton('🛠 CRAFT [C]', 172, 96, 86, 34, 'craft', false, false, 7.5);
    } else {
      canvasButton('⚔ WEAPONS', 14, 96, 92, 36, 'swords', false, false, 8);
      canvasButton('🐝 MOBS', 14, 138, 82, 36, 'mobs', false, false, 8);
      canvasButton('🛠 CRAFT [C]', 14, 180, 104, 36, 'craft', false, false, 8);
    }
    // Chat UI removed in v1.0.



    // Minimap at the top-right so it never collides with movement controls.
    drawMinimap();
    const mapSize = 92, frame = 102, mapX = w - frame - 10, mapY = 96;
    canvasPanel(mapX, mapY, frame, frame + 17, 'rgba(8,17,11,.84)', 'rgba(189,222,185,.22)', 8);
    ctx.drawImage(minimap, mapX + 5, mapY + 5, mapSize, mapSize);
    canvasText('GARDEN', mapX + frame / 2, mapY + mapSize + 14, 7, '#b3c8aa', 900, 'center');

    // Larger thumb controls; separate pointers let the player move and attack simultaneously.
    if (!window.__bladeTouchControls) {
      const bx = 8, d = shortScreen ? 38 : 42, gap = 4, by = h - (shortScreen ? 118 : 158);
      canvasButton('▲', bx + d + gap, by, d, d, 'move-up', false, false, 14);
      canvasButton('◀', bx, by + d + gap, d, d, 'move-left', false, false, 14);
      canvasButton('▼', bx + d + gap, by + d + gap, d, d, 'move-down', false, false, 14);
      canvasButton('▶', bx + (d + gap) * 2, by + d + gap, d, d, 'move-right', false, false, 14);
      const attackSize = shortScreen ? 60 : 70;
      const ax = w - attackSize - 18, ay = h - attackSize - (shortScreen ? 20 : 54);
      ctx.save();
      const attackHover = canvasUi.hoverKey === 'mobile-attack' || canvasUi.pressedKey === 'mobile-attack';
      ctx.fillStyle = attackHover ? 'rgba(169,223,133,.42)' : 'rgba(8,17,11,.85)';
      ctx.strokeStyle = attackHover ? '#d7f6c7' : 'rgba(189,222,185,.55)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(ax + attackSize / 2, ay + attackSize / 2, attackSize / 2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      canvasText('⚔', ax + attackSize / 2, ay + attackSize / 2 + 8, shortScreen ? 22 : 26, '#f2f7eb', 900, 'center');
      ctx.restore();
      uiHit('mobile-attack', ax, ay, attackSize, attackSize);
    }
  } else {
    // Desktop: SWORDS and MOBS are stacked above the compact chat panel.
    const toggleY = h - 260;
    canvasButton('⚔  WEAPONS  [Z]', 14, toggleY, 136, 34, 'swords');
    canvasButton('🐝  MOBS  [V]', 14, toggleY + 40, 136, 34, 'mobs');
    canvasButton('🛠  CRAFT  [C]', 14, toggleY + 80, 136, 34, 'craft');
    // Chat UI removed in v1.0.



    drawMinimap();
    const mapSize = 132, frame = 144, mapX = w - frame - 12, mapY = h - frame - 12;
    canvasPanel(mapX, mapY, frame, frame + 18, 'rgba(8,17,11,.84)', 'rgba(189,222,185,.22)', 8);
    ctx.drawImage(minimap, mapX + 6, mapY + 6, mapSize, mapSize);
    canvasText('GARDEN', mapX + frame / 2, mapY + mapSize + 15, 7, '#b3c8aa', 900, 'center');
  }

  const drawWeaponSlotButton = (id, x, key, sword, selected) => {
    const border = canvasUi.pressedKey === id ? '#ffffff' :
      (sword?.color || (selected ? '#d9c0ff' : 'rgba(190,207,185,.52)'));
    canvasPanel(x, slotY, slotSize, slotSize,
      canvasUi.hoverKey === id || (canvasUi.drag && canvasUi.drag.moved)
        ? 'rgba(33,66,39,.97)' : 'rgba(9,18,12,.90)',
      border, 10);
    if (sword) drawSwordIconAt(ctx, x + slotSize / 2, slotY + slotSize / 2, slotSize * .72, sword);
    canvasText(key, x + 7, slotY + 12, 8, '#c7d5c1', 900);
    uiHit(id, x, slotY, slotSize, slotSize);
  };
  drawWeaponSlotButton('weapon-slot', slotX, '1', equipped, Number(game.selectedWeaponSlot) === 1);
  if (secondSlotUnlocked) {
    drawWeaponSlotButton('weapon-slot-2', slotX + slotSize + 9, '2', equippedSecond, Number(game.selectedWeaponSlot) === 2);
  }


  if (!swordsPanel.hidden) drawCanvasInventoryPanel('swords', w, h, compact);
  if (!mobsPanel.hidden) drawCanvasInventoryPanel('mobs', w, h, compact);
  if (canvasUi.craftOpen) drawCanvasCraftPanel(w, h, compact);

  if (canvasUi.drag) {
    const sword = game.inventory.find(item => item.id === canvasUi.drag.swordId);
    if (sword) {
      ctx.save(); ctx.globalAlpha = .96; ctx.shadowColor = sword.color; ctx.shadowBlur = 18;
      drawSwordIconAt(ctx, pointer.x, pointer.y, 62, sword); ctx.restore();
      const overCard = canvasUi.hoverKey && canvasUi.hoverKey !== canvasUi.drag.key;
      canvasText(overCard ? 'SWAP WEAPON ORDER' : 'DROP IN SLOT', pointer.x, pointer.y + 42, 8, '#e9f7db', 900, 'center');
    }
  }
  if (game.dead) drawCanvasDeathScreen(w, h);
  if (isReturningToMenu) drawCanvasLoading(w, h);
}

function drawSwordIconAt(context, centerX, centerY, size, swordOrColor) {
  const sword = swordOrColor && typeof swordOrColor === 'object' ? swordOrColor : null;
  const color = sword ? (sword.color || '#c99b60') : (swordOrColor || '#c99b60');
  context.save();
  context.translate(centerX - size / 2, centerY - size / 2);
  if (sword?.type === 'bee-stinger') drawBeeStingerSwordIconOn(context, size, sword);
  else if (sword?.type === 'obese-sword' && window.drawObeseSwordIconOn) window.drawObeseSwordIconOn(context, size, sword);
  else drawSwordIconOn(context, size, color);
  context.restore();
}


function drawCanvasTooltip(x, y, width, lines) {
  const height = 16 + lines.length * 15;
  canvasPanel(x, y, width, height, 'rgba(7,14,9,.98)', 'rgba(221,235,214,.42)', 6);
  lines.forEach((line, index) => canvasText(line.text, x + 9, y + 16 + index * 15, 8, line.color, 900));
}

function drawCanvasInventoryPanel(type, w, h, compact) {
  const isSwords = type === 'swords';
  const width = isSwords ? Math.min(w - 28, compact ? 352 : 460) : Math.min(w - 16, compact ? 760 : 760);
  const available = isSwords ? game.inventory.filter(item => item.count > 0) : [];
  const cols = isSwords ? 4 : MOB_COLLECTION_TIERS.length;
  const rows = isSwords ? Math.max(1, Math.ceil(available.length / cols)) : 1;
  const height = isSwords ? Math.min(compact ? h - 150 : 350, 58 + rows * 88) : 126;
  const x = (w - width) / 2;
  const y = compact ? Math.max(90, (h - height) / 2) : Math.max(96, h - height - 116);
  canvasPanel(x, y, width, height, 'rgba(8,17,11,.98)', isSwords ? 'rgba(104,180,244,.62)' : 'rgba(239,208,94,.52)', 10);
  canvasText(isSwords ? '⚔  WEAPONS' : '👾  MOB COLLECTION', x + 14, y + 23, 11, '#ffffff', 900);
  canvasText(isSwords ? 'DRAG TO SLOT OR ANOTHER STACK' : 'DEFEAT MOBS TO DISCOVER THEM', x + width - 42, y + 22, 7, '#a9b8a3', 800, 'right');
  uiHit('panel-block', x + 2, y + 30, width - 4, height - 32, { key: `${type}-panel` });
  canvasButton('×', x + width - 32, y + 5, 24, 24, `${type}-close`, false, true, 16);

  if (isSwords) {
    if (!available.length) {
      canvasText(game.equippedSwordId ? 'Your weapon is equipped in the bottom slot.' : 'No weapons in your inventory.', x + 14, y + 86, 9, '#9bac96', 600);
      return;
    }
    const gap = 6;
    const cellW = Math.floor((width - 28 - gap * (cols - 1)) / cols);
    let swordTooltip = null;
    available.slice(0, 12).forEach((sword, index) => {
      const col = index % cols, row = Math.floor(index / cols);
      const cx = x + 14 + col * (cellW + gap);
      const cy = y + 38 + row * 88;
      const hovered = canvasUi.hoverKey === sword.id;
      canvasPanel(cx, cy, cellW, 82, hovered ? 'rgba(255,255,255,.17)' : 'rgba(255,255,255,.045)', sword.color || '#a7aaa3', 7);
      // Large, individual stinger sprite with clear title and rarity below it.
      drawSwordIconAt(ctx, cx + cellW / 2, cy + 31, Math.min(54, cellW * .68), sword);
      ctx.fillStyle = 'rgba(0,0,0,.76)'; roundedRect(ctx, cx + cellW - 29, cy + 3, 25, 13, 4); ctx.fill();
      canvasText(`${sword.count}x`, cx + cellW - 16.5, cy + 12.5, 7, '#fff', 900, 'center');
      canvasText(sword.name.toUpperCase(), cx + cellW / 2, cy + 66, 6.7, '#ffffff', 900, 'center');
      canvasText(sword.rarity.toUpperCase(), cx + cellW / 2, cy + 76, 6.2, sword.color, 900, 'center');
      uiHit('sword-item', cx, cy, cellW, 82, { swordId: sword.id, key: sword.id });
      if (hovered) swordTooltip = { sword, cx, cy, cellW };
    });
    if (swordTooltip) {
      const tipW = 126;
      const tipX = Math.max(8, Math.min(w - tipW - 8, swordTooltip.cx + swordTooltip.cellW / 2 - tipW / 2));
      const tipY = Math.max(58, Math.min(h - 38, swordTooltip.cy + 69));
      drawCanvasTooltip(tipX, tipY, tipW, [
        { text: swordTooltip.sword.name, color: '#fff' },
        { text: `Damage: ${swordTooltip.sword.damage}`, color: '#ff696f' },
        { text: `Rarity: ${swordTooltip.sword.rarity}`, color: swordTooltip.sword.color }
      ]);
    }
    return;
  }

  const tiers = MOB_COLLECTION_TIERS;
  const mobCols = tiers.length;
  const mobGap = 3;
  const cellW = (width - 24 - mobGap * (mobCols - 1)) / mobCols;
  let mobTooltip = null;
  tiers.forEach((tierIndex, itemIndex) => {
    const rarity = RARITIES[tierIndex];
    const cx = x + 12 + itemIndex * (cellW + mobGap);
    const cellY = y + 39;
    const cellH = 75;
    const kills = game.killCounts[tierIndex] || 0;
    const unlocked = kills > 0;
    const hovered = canvasUi.hoverKey === `bee-${tierIndex}`;
    canvasPanel(cx, cellY, cellW, cellH, hovered ? 'rgba(255,255,255,.12)' : 'rgba(255,255,255,.025)', unlocked ? rarity.color : 'rgba(181,204,174,.16)', 5);
    if (unlocked) {
      const iconSize = Math.max(13, Math.min(28, cellW * .66));
      drawBeeBody(ctx, cx + cellW / 2, cellY + 29, iconSize, rarity.color, 1.4, false, 0, tierIndex >= 6);
      canvasText(rarity.name.toUpperCase(), cx + cellW / 2, cellY + 53, Math.max(4.5, Math.min(6.2, cellW * .12)), rarity.color, 900, 'center');
      canvasText(`${kills}`, cx + cellW / 2, cellY + 66, 6, '#c7d5c1', 700, 'center');
      uiHit('mob-item', cx, cellY, cellW, cellH, { key: `bee-${tierIndex}`, tierIndex });
      if (hovered) mobTooltip = { rarity, cx, cy: cellY };
    } else {
      ctx.save(); ctx.setLineDash([2, 3]); ctx.strokeStyle = 'rgba(187,208,179,.18)'; ctx.lineWidth = 1;
      roundedRect(ctx, cx + 3, cellY + 4, cellW - 6, cellH - 8, 4); ctx.stroke(); ctx.restore();
      uiHit('mob-empty', cx, cellY, cellW, cellH, { key: `bee-${tierIndex}`, tierIndex });
    }
  });
  if (mobTooltip) {
    const tipW = 142;
    let tipX = mobTooltip.cx + cellW / 2 - tipW / 2;
    tipX = Math.max(8, Math.min(w - tipW - 8, tipX));
    const tipY = Math.max(72, Math.min(h - 54, mobTooltip.cy - 68));
    drawCanvasTooltip(tipX, tipY, tipW, [
      { text: `Heal: ${numberFormat.format(mobTooltip.rarity.hp)}`, color: '#8de99b' },
      { text: `Body Damage: ${numberFormat.format(mobTooltip.rarity.damage)}`, color: '#ff696f' }
    ]);
  }
}

function drawCanvasCraftPanel(w, h, compact) {
  const width = Math.min(w - 16, compact ? 440 : 650);
  const height = compact ? Math.min(h - 112, 356) : 320;
  const x = (w - width) / 2;
  const y = Math.max(54, (h - height) / 2);
  canvasPanel(x, y, width, height, 'rgba(15,20,16,.985)', 'rgba(205,157,111,.74)', 11);
  canvasText('🛠  CRAFT', x + 14, y + 24, 12, '#fff', 900);
  canvasText('FIVE IDENTICAL WEAPONS', x + width - 42, y + 23, 7, '#c5ad91', 800, 'right');
  uiHit('panel-block', x + 2, y + 30, width - 4, height - 32, { key: 'craft-panel-block' });
  canvasButton('×', x + width - 32, y + 5, 24, 24, 'craft-close', false, true, 16);

  const slotSize = compact ? 33 : 48;
  const gap = compact ? 3 : 6;
  const slotsWidth = 5 * slotSize + 4 * gap;
  const craftButtonWidth = compact ? 57 : 75;
  const previewWidth = Math.max(compact ? 62 : 82, width - (12 + slotsWidth + 8 + craftButtonWidth + 8 + 12 + 12));
  const slotX = x + 12;
  const slotY = y + 52;
  canvasText('INPUT', slotX, slotY - 8, 6.5, '#cab59d', 900);
  for (let i = 0; i < 5; i++) {
    const sx = slotX + i * (slotSize + gap);
    const id = canvasUi.craftSlots[i];
    const sword = id ? getSwordDefinition(id) : null;
    const hovered = canvasUi.hoverKey === `craft-slot-${i}`;
    canvasPanel(sx, slotY, slotSize, slotSize, hovered ? 'rgba(255,255,255,.13)' : 'rgba(255,255,255,.035)', sword ? sword.color : 'rgba(214,191,164,.44)', 6);
    if (sword) drawSwordIconAt(ctx, sx + slotSize / 2, slotY + slotSize / 2, slotSize * .88, sword);
    else canvasText(String(i + 1), sx + slotSize / 2, slotY + slotSize / 2 + 3, 8, '#746555', 800, 'center');
    uiHit('craft-slot', sx, slotY, slotSize, slotSize, { index: i, key: `craft-slot-${i}` });
  }

  const recipe = getCraftRecipe();
  const craftX = slotX + slotsWidth + 8;
  canvasButton('CRAFT', craftX, slotY + 2, craftButtonWidth, slotSize - 4, 'craft-submit', Boolean(recipe), false, compact ? 8 : 9);
  const previewX = craftX + craftButtonWidth + 8;
  const outSword = recipe ? getSwordDefinition(recipe.outputId) : null;
  const outColor = outSword ? outSword.color : '#6e766b';
  const outW = Math.max(54, x + width - 12 - previewX);
  canvasPanel(previewX, slotY - 2, outW, slotSize + 4, 'rgba(255,255,255,.035)', outColor, 6);
  if (outSword) {
    drawSwordIconAt(ctx, previewX + outW / 2, slotY + slotSize / 2 - 4, Math.min(46, slotSize * .9), outSword);
    canvasText(`${(recipe.chance * 100).toFixed(recipe.chance < .001 ? 3 : recipe.chance < .01 ? 2 : recipe.chance < .1 ? 1 : 0)}%`, previewX + outW / 2, slotY + slotSize - 1, 6.5, outColor, 900, 'center');
  } else {
    canvasText('?', previewX + outW / 2, slotY + slotSize / 2 + 5, 17, '#9a8b77', 900, 'center');
    canvasText('OUTPUT', previewX + outW / 2, slotY + slotSize + 10, 5.5, '#9a8b77', 800, 'center');
  }
  if (recipe && outSword) canvasText(outSword.rarity.toUpperCase(), previewX + outW / 2, slotY + slotSize + 12, 6, outColor, 900, 'center');

  const notice = canvasUi.craftNotice || (recipe ? `READY: ${outSword.name.toUpperCase()} · ${(recipe.chance * 100).toFixed(recipe.chance < .001 ? 3 : recipe.chance < .01 ? 2 : recipe.chance < .1 ? 1 : 0)}% CHANCE` : 'SELECT FIVE IDENTICAL WEAPONS BELOW');
  canvasText(notice.slice(0, 72), x + 12, y + 111, 7, '#e7d8c7', 800);
  canvasText('AVAILABLE WEAPONS — CLICK ONE TO ADD IT TO THE NEXT EMPTY SLOT', x + 12, y + 132, 6.5, '#baa68f', 800);

  const available = game.inventory.filter(item => item.count > 0);
  const listY = y + 142;
  const listCols = compact ? 4 : 6;
  const listGap = 5;
  const cardW = Math.floor((width - 24 - listGap * (listCols - 1)) / listCols);
  const cardH = compact ? 55 : 56;
  available.slice(0, 18).forEach((sword, index) => {
    const col = index % listCols, row = Math.floor(index / listCols);
    const cx = x + 12 + col * (cardW + listGap);
    const cy = listY + row * (cardH + 5);
    const selected = canvasUi.craftSlots.filter(id => id === sword.id).length;
    const freeCount = Math.max(0, sword.count - selected);
    const hovered = canvasUi.hoverKey === `craft-add-${sword.id}`;
    canvasPanel(cx, cy, cardW, cardH, freeCount > 0 ? (hovered ? 'rgba(255,255,255,.13)' : 'rgba(255,255,255,.04)') : 'rgba(0,0,0,.24)', freeCount > 0 ? sword.color : 'rgba(150,150,150,.18)', 6);
    drawSwordIconAt(ctx, cx + 18, cy + 22, 39, sword);
    canvasText(`${freeCount}x`, cx + cardW - 5, cy + 12, 7, freeCount > 0 ? '#fff' : '#697166', 900, 'right');
    canvasText(sword.name.toUpperCase(), cx + cardW / 2, cy + 43, 5.6, '#fff', 900, 'center');
    canvasText(sword.rarity.toUpperCase(), cx + cardW / 2, cy + 51, 5.4, sword.color, 900, 'center');
    uiHit('craft-add', cx, cy, cardW, cardH, { swordId: sword.id, key: `craft-add-${sword.id}` });
  });
  if (!available.length) canvasText('NO WEAPONS AVAILABLE', x + 14, listY + 30, 8, '#9b8a76', 700);
  canvasText('A FAILED CRAFT LOSES 1–4 OF THE FIVE INPUTS.', x + width - 12, y + height - 10, 6, '#a9957c', 700, 'right');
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
  if (!game || game.equippedSwordId === swordId) return;
  const stack = game.inventory.find(item => item.id === swordId && item.count > 0);
  if (!stack) return;
  // Items already placed in the five craft inputs are reserved and cannot also be equipped.
  const reservedForCraft = canvasUi.craftSlots.filter(id => id === swordId).length;
  if (stack.count <= reservedForCraft) {
    canvasUi.craftNotice = 'THAT WEAPON IS RESERVED FOR CRAFTING';
    return;
  }
  const previousEquipped = game.equippedSwordId;
  // Take exactly one from the selected stack before returning the old weapon.
  stack.count -= 1;
  if (stack.count <= 0) game.inventory = game.inventory.filter(item => item.count > 0);
  if (previousEquipped) addSwordStack(previousEquipped, 1);
  game.equippedSwordId = swordId;
  renderInventory(); drawWeaponSlot(); persistGame();
}
function reorderSwordStacks(sourceId, targetId) {
  if (!game || !sourceId || !targetId || sourceId === targetId) return;
  const from = game.inventory.findIndex(item => item.id === sourceId);
  const to = game.inventory.findIndex(item => item.id === targetId);
  if (from < 0 || to < 0) return;
  // Different rarity skins remain separate; dropping on another card swaps their positions.
  // Same-id drops are already one merged stack, so no duplicate card is created.
  const first = game.inventory[from];
  game.inventory[from] = game.inventory[to];
  game.inventory[to] = first;
  canvasUi.craftNotice = 'WEAPON ORDER UPDATED';
  renderInventory(); persistGame();
}
function unequipSword() {
  if (!game?.equippedSwordId) return;
  addSwordStack(game.equippedSwordId, 1);
  game.equippedSwordId = null;
  renderInventory(); drawWeaponSlot(); persistGame();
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
  if (hit.id === 'mobile-attack') { faceNearestVisibleMonster(); attack(); return; }
  if (hit.id === 'mob-empty') return;
  if (hit.id === 'swords') { toggleInventory('swords'); return; }
  if (hit.id === 'mobs') { toggleInventory('mobs'); return; }
  if (hit.id === 'craft') { toggleInventory('craft'); return; }
  if (hit.id === 'craft-close') { canvasUi.craftOpen = false; return; }
  if (hit.id === 'craft-add' && hit.swordId) { addCraftIngredient(hit.swordId); return; }
  if (hit.id === 'craft-slot') { removeCraftIngredient(hit.index); return; }
  if (hit.id === 'craft-submit') { attemptBeeStingerCraft(); return; }
  if (hit.id === 'swords-close') { swordsPanel.hidden = true; document.querySelector('#swords-toggle').setAttribute('aria-expanded', 'false'); return; }
  if (hit.id === 'mobs-close') { mobsPanel.hidden = true; document.querySelector('#mobs-toggle').setAttribute('aria-expanded', 'false'); return; }
  if (hit.id === 'weapon-slot') {
    if (game.equippedSwordId) {
      unequipSword();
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

function faceNearestVisibleMonster() {
  if (!game) return;
  let nearest = null, best = Infinity;
  for (const monster of game.monsters) {
    const distance = Math.hypot(monster.x - game.player.x, monster.y - game.player.y);
    if (distance < best && distance <= 620 && hasLineOfSight(game.player.x, game.player.y, monster.x, monster.y)) { best = distance; nearest = monster; }
  }
  if (nearest) game.player.facing = Math.atan2(nearest.y - game.player.y, nearest.x - game.player.x);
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
    else if (hit && hit.id === 'sword-item' && hit.swordId && hit.swordId !== drag.swordId) reorderSwordStacks(drag.swordId, hit.swordId);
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
  if (key === 'c' && game && !game.dead && !event.repeat) { toggleInventory('craft'); return; }
  if (key === '1' && game && !game.dead && !event.repeat) {
    game.selectedWeaponSlot = 1;
    weaponSlot.click();
    return;
  }
  if (key === '2' && game && !game.dead && !event.repeat && Number(game.player.weaponSlotTier) >= 1) {
    game.selectedWeaponSlot = 2;
    drawWeaponSlot();
    swordsPanel.hidden = false;
    renderInventory();
    return;
  }
  keys.add(key);
  if (key === ' ' && game && !game.dead && !event.repeat) attack();
});
window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
chatInput.addEventListener('blur', () => { canvasUi.chatFocused = false; });
window.addEventListener('blur', () => { keys.clear(); if (game) pointer.down = false; });

const activeTouchControls = new Map();
const moveKeyForHit = { 'move-up': 'arrowup', 'move-down': 'arrowdown', 'move-left': 'arrowleft', 'move-right': 'arrowright' };

canvas.addEventListener('pointermove', (event) => {
  const rect = canvas.getBoundingClientRect();
  if (activeTouchControls.has(event.pointerId)) return;
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.active = true;
  if (canvasUi.drag) {
    if (Math.hypot(event.clientX - rect.left - canvasUi.drag.startX, event.clientY - rect.top - canvasUi.drag.startY) > 6) canvasUi.drag.moved = true;
  }
  const hovered = hitCanvasUi(event.clientX - rect.left, event.clientY - rect.top);
  canvasUi.hoverKey = hovered ? hovered.key : null;
  canvas.style.cursor = canvasUi.drag ? 'grabbing' : (hovered ? 'pointer' : 'default');
  if (game && (game.dead || canvasUi.drag)) draw();
});

canvas.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  const rect = canvas.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  const hit = hitCanvasUi(x, y);
  if (event.pointerType === 'touch' && hit && moveKeyForHit[hit.id]) {
    const key = moveKeyForHit[hit.id];
    activeTouchControls.set(event.pointerId, { type: 'move', key });
    canvasUi.pressedKey = hit.key;
    keys.add(key);
    canvas.setPointerCapture?.(event.pointerId);
    return;
  }
  if (event.pointerType === 'touch' && hit && hit.id === 'mobile-attack') {
    activeTouchControls.set(event.pointerId, { type: 'attack' });
    canvasUi.pressedKey = 'mobile-attack';
    pointer.down = true;
    faceNearestVisibleMonster();
    pointer.active = false;
    attack();
    canvas.setPointerCapture?.(event.pointerId);
    return;
  }
  if (event.pointerType === 'mouse' || !hit) {
    pointer.x = event.clientX; pointer.y = event.clientY; pointer.active = true;
  } else { pointer.active = false; }
  const handled = handleCanvasPointerDown(x, y);
  if (handled) {
    pointer.down = false;
    canvas.setPointerCapture?.(event.pointerId);
    if (game && game.dead) draw();
    return;
  }
  pointer.down = true;
  attack();
  canvas.setPointerCapture?.(event.pointerId);
});

function releaseCanvasPointer(event) {
  const active = activeTouchControls.get(event.pointerId);
  if (active) {
    if (active.type === 'move') keys.delete(active.key);
    if (active.type === 'attack') pointer.down = false;
    activeTouchControls.delete(event.pointerId);
    canvasUi.pressedKey = null;
    return;
  }
  const rect = canvas.getBoundingClientRect();
  handleCanvasPointerUp(event.clientX - rect.left, event.clientY - rect.top);
}
canvas.addEventListener('pointerup', releaseCanvasPointer);
canvas.addEventListener('pointercancel', (event) => {
  const active = activeTouchControls.get(event.pointerId);
  if (active?.type === 'move') keys.delete(active.key);
  if (active?.type === 'attack') pointer.down = false;
  activeTouchControls.delete(event.pointerId);
  canvasUi.pressedKey = null;
  canvasUi.drag = null; canvasUi.downHit = null; canvasUi.pressedKey = null; pointer.down = false;
  keys.delete('arrowup'); keys.delete('arrowdown'); keys.delete('arrowleft'); keys.delete('arrowright');
});
window.addEventListener('pointerup', (event) => {
  if (activeTouchControls.has(event.pointerId)) releaseCanvasPointer(event);
});
canvas.addEventListener('contextmenu', (event) => event.preventDefault());

window.addEventListener('beforeunload', persistGame);
window.addEventListener('pagehide', persistGame);
