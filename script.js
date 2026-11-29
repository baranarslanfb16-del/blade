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

const RING_WIDTH = 520;
const WORLD_RADIUS = RING_WIDTH * 10;
const HIGH_TIER_INTERVAL = 300;
const numberFormat = new Intl.NumberFormat('en-US');

// Eternal shares Unique's stats, but its spawn interval is much longer.
const RARITIES = [
  { name: 'Common', color: '#a7aaa3', zone: '#405342', hp: 20, speed: 43, damage: 30, xp: 5, size: 14, spawn: 2.7 },
  { name: 'Unusual', color: '#79d45e', zone: '#3d593a', hp: 50, speed: 47, damage: 50, xp: 10, size: 17, spawn: 3.5 },
  { name: 'Rare', color: '#65a9f3', zone: '#354f61', hp: 200, speed: 51, damage: 100, xp: 18, size: 20, spawn: 4.5 },
  { name: 'Epic', color: '#b57ce8', zone: '#4d4263', hp: 1500, speed: 48, damage: 200, xp: 32, size: 24, spawn: 5.8 },
  { name: 'Legendary', color: '#f2a64f', zone: '#654b32', hp: 10000, speed: 45, damage: 1000, xp: 55, size: 28, spawn: 7.0 },
  { name: 'Mythic', color: '#ec637c', zone: '#603845', hp: 100000, speed: 42, damage: 25000, xp: 90, size: 33, spawn: 8.5 },
  { name: 'Ultra', color: '#f5df63', zone: '#625c32', hp: 600000, speed: 38, damage: 40000, xp: 180, size: 39, boss: true },
  { name: 'Super', color: '#ef79c9', zone: '#62455f', hp: 1300000, speed: 35, damage: 70000, xp: 260, size: 46, boss: true },
  { name: 'Unique', color: '#54e0d0', zone: '#355e5a', hp: 30000000, speed: 32, damage: 150000, xp: 420, size: 54, boss: true },
  { name: 'Eternal', color: '#f4f0dc', zone: '#6b6b5b', hp: 30000000, speed: 32, damage: 150000, xp: 420, size: 54, boss: true, spawnChance: .15 }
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
      name: game.name,
      player: { ...game.player, hitFlash: 0, swing: 0 },
      monsters: game.monsters,
      kills: game.kills,
      killCounts: game.killCounts,
      inventory: game.inventory,
      equippedSwordId: game.equippedSwordId,
      elapsed: game.elapsed,
      specialTimers: game.specialTimers,
      corpses: game.corpses,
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
  for (let tierIndex = 0; tierIndex <= 5; tierIndex++) {
    const count = tierIndex === 0 ? 5 : 3;
    const mid = tierIndex === 0 ? RING_WIDTH * .58 : (tierIndex + .5) * RING_WIDTH;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = mid + (Math.random() - .5) * RING_WIDTH * .42;
      const monster = makeMonster(tierIndex, Math.cos(angle) * radius, Math.sin(angle) * radius);
      if (monster) monsters.push(monster);
    }
  }
  return monsters;
}

function makeGame(playerName) {
  const saved = readSavedGame();
  if (saved && saved.player && Array.isArray(saved.monsters)) {
    return {
      player: { ...saved.player, hp: saved.player.hp > 0 ? Math.min(saved.player.hp, saved.player.maxHp || 100) : Math.ceil((saved.player.maxHp || 100) * .6), hitFlash: 0, swing: 0, lastDamager: saved.player.lastDamager || 'Unknown', swingDuration: saved.player.swingDuration || .23 },
      monsters: saved.monsters,
      particles: [],
      damageNumbers: [],
      name: playerName || saved.name || 'Player',
      elapsed: saved.elapsed || 0,
      kills: saved.kills || 0,
      killCounts: saved.killCounts || {},
      inventory: Array.isArray(saved.inventory) ? saved.inventory : [SWORDS[0]],
      equippedSwordId: saved.equippedSwordId || null,
      dead: false,
      corpses: saved.corpses || [],
      zoneIndex: saved.zoneIndex || 0,
      spawnTimer: .3,
      specialTimers: saved.specialTimers || { 6: 75, 7: 110, 8: 150, 9: 210 },
      lastZone: saved.lastZone || 0,
      lastSaveAt: 0
    };
  }

  const fresh = {
    player: {
      x: 0, y: 0, radius: 17, hp: 100, maxHp: 100,
      level: 1, xp: 0, nextXp: 25, speed: 205, damage: 1,
      facing: 0, attackCooldown: 0, swing: 0, swingDuration: .23, hitFlash: 0, invulnerable: 1.5,
      lastDamager: 'Unknown'
    },
    monsters: [], particles: [], damageNumbers: [], name: playerName,
    elapsed: 0, kills: 0, killCounts: {}, inventory: [SWORDS[0]], equippedSwordId: null,
    dead: false, corpses: [], zoneIndex: 0, spawnTimer: .3,
    specialTimers: { 6: 75, 7: 110, 8: 150, 9: 210 }, lastZone: 0, lastSaveAt: 0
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

function backToMenu() {
  persistGame();
  disconnectOnline();
  cancelAnimationFrame(animationFrame);
  if (game && game.dead) {
    game.dead = false;
    game.player.hp = Math.max(1, Math.round(game.player.maxHp * .5));
    persistGame();
  }
  game = null;
  keys.clear();
  pointer.down = false;
  gameScreen.hidden = true;
  menuScreen.hidden = false;
  footer.hidden = false;
  document.body.style.overflow = '';
  nameInput.value = localStorage.getItem('blade-player-name') || nameInput.value;
  updateCounter();
  startMenuAnimation();
}

function restartAfterDeath() {
  if (!game) return;
  const player = game.player;
  player.x = (Math.random() - .5) * 90;
  player.y = (Math.random() - .5) * 90;
  player.hp = player.maxHp;
  player.hitFlash = 0;
  player.invulnerable = 2.2;
  player.attackCooldown = 0;
  player.swing = 0;
  player.lastDamager = 'Unknown';
  game.dead = false;
  keys.clear();
  pointer.down = false;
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
  const c = size / 2;
  context.save();
  context.translate(c, c);
  context.globalAlpha = locked ? .25 : 1;
  context.shadowColor = color;
  context.shadowBlur = size * .13;
  context.fillStyle = color;
  context.beginPath();
  context.arc(0, 0, size * .29, 0, Math.PI * 2);
  context.fill();
  context.shadowBlur = 0;
  context.fillStyle = locked ? '#36413a' : '#26352d';
  for (const sign of [-1, 1]) {
    context.beginPath(); context.arc(sign * size * .105, -size * .025, size * .045, 0, Math.PI * 2); context.fill();
  }
  context.strokeStyle = locked ? '#36413a' : '#26352d';
  context.lineWidth = Math.max(1.5, size * .035);
  context.beginPath(); context.arc(0, size * .09, size * .09, .15, Math.PI - .15); context.stroke();
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + i * Math.PI * 2 / 5;
    context.strokeStyle = color;
    context.lineWidth = size * .075;
    context.beginPath();
    context.moveTo(Math.cos(a) * size * .23, Math.sin(a) * size * .23);
    context.lineTo(Math.cos(a) * size * .43, Math.sin(a) * size * .43);
    context.stroke();
  }
  if (locked) {
    context.globalAlpha = .95;
    context.fillStyle = '#d4ded0';
    context.font = `900 ${size * .36}px sans-serif`;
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
    color: '#83d9cc',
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
  const distance = Math.hypot(x, y);
  return Math.min(RARITIES.length - 1, Math.floor(distance / RING_WIDTH));
}

function makeMonster(tierIndex, x, y, isBoss = false) {
  const rarity = RARITIES[tierIndex];
  if (!rarity || !rarity.hp) return null;
  const kindNames = ['Slime', 'Beetle', 'Crawler', 'Brute', 'Guardian', 'Warden', 'Titan', 'Dreadlord', 'Colossus', 'Eternal Guardian'];
  const monster = {
    tierIndex,
    rarity: rarity.name,
    name: `${rarity.name} ${kindNames[tierIndex]}`,
    color: rarity.color,
    hp: rarity.hp,
    maxHp: rarity.hp,
    speed: rarity.speed,
    damage: rarity.damage,
    xp: rarity.xp,
    radius: rarity.size,
    x, y,
    homeX: x, homeY: y,
    wanderX: x, wanderY: y,
    wanderTimer: .4 + Math.random() * 1.6,
    attackCooldown: .4 + Math.random() * .6,
    hitFlash: 0,
    wobble: Math.random() * Math.PI * 2,
    aggroRange: tierIndex === 9 ? 145 + 8 * 9 : 145 + tierIndex * 9,
    isBoss
  };
  return monster;
}

function findLocalSpawn(tierIndex) {
  const player = game.player;
  const inner = tierIndex * RING_WIDTH + 25;
  const outer = (tierIndex + 1) * RING_WIDTH - 25;
  const playerAngle = Math.atan2(player.y, player.x);
  for (let attempt = 0; attempt < 32; attempt++) {
    const angle = Math.random() * Math.PI * 2;
    const distance = 155 + Math.random() * 155;
    const x = player.x + Math.cos(angle) * distance;
    const y = player.y + Math.sin(angle) * distance;
    const radialDistance = Math.hypot(x, y);
    if (radialDistance >= inner && radialDistance <= outer) return { x, y };
  }
  const radius = Math.max(inner + 20, Math.min(outer - 20, Math.hypot(player.x, player.y)));
  const angle = playerAngle + (Math.random() > .5 ? 1 : -1) * (Math.PI / 2 + Math.random() * .5);
  return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
}

function addLocalMonster() {
  if (!game || game.monsters.length >= 34) return;
  const tierIndex = game.zoneIndex;
  const rarity = RARITIES[tierIndex];
  if (!rarity || rarity.boss || rarity.disabled) return;
  const inZone = game.monsters.filter(monster => monster.tierIndex === tierIndex).length;
  if (inZone >= 9) return;
  const point = findLocalSpawn(tierIndex);
  const monster = makeMonster(tierIndex, point.x, point.y);
  if (monster) game.monsters.push(monster);
}

function spawnBoss(tierIndex) {
  if (!game) return;
  const rarity = RARITIES[tierIndex];
  if (game.monsters.some(monster => monster.tierIndex === tierIndex && monster.isBoss)) return;
  const midRadius = (tierIndex + .5) * RING_WIDTH;
  const angle = Math.random() * Math.PI * 2;
  const point = { x: Math.cos(angle) * midRadius, y: Math.sin(angle) * midRadius };
  const boss = makeMonster(tierIndex, point.x, point.y, true);
  if (boss) {
    boss.radius *= 1.16;
    boss.aggroRange = 210;
    game.monsters.push(boss);
    addChat(`A ${rarity.name.toUpperCase()} monster has spawned in the ${rarity.name} Zone!`, 'boss');
  }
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
  const tierIndex = monster.tierIndex;
  const inner = tierIndex * RING_WIDTH + 10;
  const outer = (tierIndex + 1) * RING_WIDTH - 10;
  for (let i = 0; i < 12; i++) {
    const angle = Math.random() * Math.PI * 2;
    const distance = 55 + Math.random() * 100;
    const x = monster.homeX + Math.cos(angle) * distance;
    const y = monster.homeY + Math.sin(angle) * distance;
    const radial = Math.hypot(x, y);
    if (radial >= inner && radial <= outer) return { x, y };
  }
  return { x: monster.homeX, y: monster.homeY };
}

function movePlayerWithWallSlide(dx, dy) {
  const player = game.player;
  const maxRadius = WORLD_RADIUS - player.radius - 2;
  const currentRadius = Math.hypot(player.x, player.y);
  const nextX = player.x + dx;
  const nextY = player.y + dy;
  if (Math.hypot(nextX, nextY) <= maxRadius) {
    player.x = nextX;
    player.y = nextY;
    return;
  }

  // Remove only the velocity component that pushes into the circular wall.
  // Tangential movement is preserved, so holding a direction along the edge never locks the player.
  const nx = player.x / (currentRadius || 1);
  const ny = player.y / (currentRadius || 1);
  const normalVelocity = dx * nx + dy * ny;
  const pushIntoWall = Math.max(0, normalVelocity);
  const slideX = dx - nx * pushIntoWall;
  const slideY = dy - ny * pushIntoWall;
  player.x += slideX;
  player.y += slideY;

  const projectedRadius = Math.hypot(player.x, player.y);
  if (projectedRadius > maxRadius) {
    const scale = maxRadius / projectedRadius;
    player.x *= scale;
    player.y *= scale;
  }
}

function separateMonsterBodies() {
  // Small iterative circle-separation pass: monsters push one another instead of occupying the same point.
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < game.monsters.length; i++) {
      const a = game.monsters[i];
      for (let j = i + 1; j < game.monsters.length; j++) {
        const b = game.monsters[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let distance = Math.hypot(dx, dy);
        const minimum = a.radius + b.radius + 3;
        if (distance >= minimum) continue;
        if (distance < .001) { dx = Math.random() - .5; dy = Math.random() - .5; distance = Math.hypot(dx, dy) || 1; }
        const overlap = (minimum - distance) * .5;
        const nx = dx / distance;
        const ny = dy / distance;
        a.x -= nx * overlap; a.y -= ny * overlap;
        b.x += nx * overlap; b.y += ny * overlap;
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

  const nextZone = getZoneIndex(player.x, player.y);
  if (nextZone !== game.lastZone) {
    game.lastZone = nextZone;
  }
  game.zoneIndex = nextZone;

  // Regular creatures spawn in the biome the player is exploring.
  if (game.zoneIndex <= 5) {
    game.spawnTimer -= dt;
    if (game.spawnTimer <= 0) {
      addLocalMonster();
      game.spawnTimer = RARITIES[game.zoneIndex].spawn;
    }
  }

  // High-tier bosses use independent timers; Eternal is the rarest.
  for (const tierIndex of [6, 7, 8, 9]) {
    game.specialTimers[tierIndex] -= dt;
    if (game.specialTimers[tierIndex] <= 0) {
      spawnBoss(tierIndex);
      game.specialTimers[tierIndex] = tierIndex === 9 ? HIGH_TIER_INTERVAL * 2.2 : HIGH_TIER_INTERVAL;
    }
  }

  for (const monster of game.monsters) {
    const dx = player.x - monster.x;
    const dy = player.y - monster.y;
    const distance = Math.hypot(dx, dy) || .001;
    monster.wobble += dt * 2.8;
    monster.hitFlash = Math.max(0, monster.hitFlash - dt);
    monster.attackCooldown = Math.max(0, monster.attackCooldown - dt);
    monster.wanderTimer -= dt;

    let moveX = 0;
    let moveY = 0;
    if (distance < monster.aggroRange) {
      moveX = dx / distance;
      moveY = dy / distance;
    } else {
      if (monster.wanderTimer <= 0 || Math.hypot(monster.wanderX - monster.x, monster.wanderY - monster.y) < 12) {
        const target = chooseWanderPoint(monster);
        monster.wanderX = target.x;
        monster.wanderY = target.y;
        monster.wanderTimer = 1.8 + Math.random() * 2.7;
      }
      const wanderDx = monster.wanderX - monster.x;
      const wanderDy = monster.wanderY - monster.y;
      const wanderDistance = Math.hypot(wanderDx, wanderDy) || 1;
      moveX = wanderDx / wanderDistance;
      moveY = wanderDy / wanderDistance;
    }

    if (distance > player.radius + monster.radius + 7) {
      const speedFactor = distance < monster.aggroRange ? 1 : .34;
      monster.x += moveX * monster.speed * speedFactor * dt;
      monster.y += moveY * monster.speed * speedFactor * dt;
    } else if (monster.attackCooldown <= 0 && player.invulnerable <= 0) {
      player.hp -= monster.damage;
      player.lastDamager = monster.name;
      player.hitFlash = .2;
      player.invulnerable = .48;
      monster.attackCooldown = .9;
      addDamageNumber(player.x, player.y - 25, monster.damage, '#ff9ba3');
      burst(player.x, player.y, '#f4a1a3', 7);
      persistGame();
    }
  }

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
  separateMonsterBodies();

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
    game.corpses.push({ x: player.x, y: player.y, facing: player.facing, name: game.name, createdAt: Date.now() });
    document.querySelector('#death-killer').textContent = player.lastDamager || 'Unknown';
    document.querySelector('#final-level').textContent = `Level ${player.level} · ${game.kills} monsters defeated`;
    drawDeathAvatar();
    document.querySelector('#game-over').hidden = false;
    persistGame();
  }
  if (game.elapsed - (game.lastSaveAt || 0) >= 1) {
    game.lastSaveAt = game.elapsed;
    persistGame();
  }
}

function biomeForDistance(distance) {
  return Math.min(9, Math.floor(distance / RING_WIDTH));
}

function fillRing(centerX, centerY, inner, outer, color) {
  ctx.beginPath();
  ctx.arc(centerX, centerY, outer, 0, Math.PI * 2);
  if (inner > 0) ctx.arc(centerX, centerY, inner, 0, Math.PI * 2, true);
  ctx.fillStyle = color;
  ctx.fill('evenodd');
}

function seededRandom(ix, iy) {
  let value = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
  value = Math.imul(value ^ (value >>> 13), 1274126177);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967295;
}

function drawGardenDecor(cameraX, cameraY, width, height) {
  const spacing = 142;
  const startX = Math.floor((cameraX - width / 2) / spacing) - 1;
  const endX = Math.ceil((cameraX + width / 2) / spacing) + 1;
  const startY = Math.floor((cameraY - height / 2) / spacing) - 1;
  const endY = Math.ceil((cameraY + height / 2) / spacing) + 1;
  for (let ix = startX; ix <= endX; ix++) {
    for (let iy = startY; iy <= endY; iy++) {
      const random = seededRandom(ix, iy);
      const worldX = ix * spacing + random * 88;
      const worldY = iy * spacing + seededRandom(iy, ix) * 88;
      const distance = Math.hypot(worldX, worldY);
      if (distance > WORLD_RADIUS - 10) continue;
      const zone = biomeForDistance(distance);
      const rarityColor = RARITIES[zone].color;
      const sx = width / 2 + worldX - cameraX;
      const sy = height / 2 + worldY - cameraY;
      if (random > .28) {
        const size = 3 + seededRandom(ix + 3, iy + 8) * 4.5;
        drawFlower(ctx, sx, sy, size, rarityColor, .14 + random * .08, 5, random * Math.PI);
      } else {
        ctx.strokeStyle = 'rgba(207,231,184,.17)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(sx - 3, sy + 4);
        ctx.quadraticCurveTo(sx + 2, sy - 4, sx + 5, sy - 7);
        ctx.stroke();
      }
    }
  }
}

function drawGarden(cameraX, cameraY) {
  const width = window.innerWidth;
  const height = window.innerHeight;
  const cx = width / 2 - cameraX;
  const cy = height / 2 - cameraY;
  ctx.fillStyle = '#213b29';
  ctx.fillRect(0, 0, width, height);

  // Concentric garden biomes, each with its own rarity color.
  for (let i = 9; i >= 1; i--) {
    fillRing(cx, cy, i * RING_WIDTH, (i + 1) * RING_WIDTH, RARITIES[i].zone);
  }
  ctx.beginPath();
  ctx.arc(cx, cy, RING_WIDTH, 0, Math.PI * 2);
  ctx.fillStyle = RARITIES[0].zone;
  ctx.fill();

  drawGardenDecor(cameraX, cameraY, width, height);

  // Fine dotted garden grid.
  const spacing = 64;
  const offsetX = ((width / 2 - cameraX) % spacing + spacing) % spacing;
  const offsetY = ((height / 2 - cameraY) % spacing + spacing) % spacing;
  ctx.fillStyle = 'rgba(225,242,214,.12)';
  for (let x = offsetX; x < width; x += spacing) {
    for (let y = offsetY; y < height; y += spacing) {
      ctx.fillRect(x, y, 1.2, 1.2);
    }
  }

  // Biome borders.
  for (let i = 1; i <= 10; i++) {
    ctx.beginPath();
    ctx.arc(cx, cy, i * RING_WIDTH, 0, Math.PI * 2);
    ctx.strokeStyle = i === 10 ? 'rgba(232,242,212,.32)' : 'rgba(231,241,219,.19)';
    ctx.lineWidth = i % 2 === 0 ? 2 : 1.3;
    ctx.setLineDash(i % 2 === 0 ? [6, 9] : [3, 8]);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Show the name of a biome when its label falls inside the visible screen.
  for (let i = 0; i < 10; i++) {
    const radius = (i + .5) * RING_WIDTH;
    const labelX = cx + radius;
    const labelY = cy;
    if (labelX > -100 && labelX < width + 100 && labelY > 100 && labelY < height - 70) {
      ctx.save();
      ctx.globalAlpha = .58;
      ctx.fillStyle = '#f1f8e9';
      ctx.font = '800 11px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(RARITIES[i].name.toUpperCase() + ' ZONE', labelX, labelY);
      ctx.restore();
    }
  }
}

function drawMonster(monster, cameraX, cameraY) {
  const x = window.innerWidth / 2 + monster.x - cameraX;
  const y = window.innerHeight / 2 + monster.y - cameraY + Math.sin(monster.wobble) * 1.8;
  const size = monster.radius;
  const flash = monster.hitFlash > 0;
  const color = flash ? '#ffffff' : monster.color;
  const spikes = 5 + Math.min(5, Math.floor(monster.tierIndex / 2));

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(monster.wobble * .45) * .07);
  ctx.shadowColor = monster.color;
  ctx.shadowBlur = monster.isBoss ? 26 : 12;
  // Rounded armored creature body with short horns instead of flower petals.
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const angle = (Math.PI * 2 * i) / (spikes * 2) - Math.PI / 2;
    const radius = i % 2 === 0 ? size * 1.08 : size * .88;
    const px = Math.cos(angle) * radius;
    const py = Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = flash ? '#fff' : shadeColor(monster.color, 35);
  ctx.beginPath(); ctx.arc(0, 0, size * .73, 0, Math.PI * 2); ctx.fill();
  // Face plate and eyes.
  ctx.fillStyle = flash ? '#d8d8d8' : '#18271f';
  ctx.beginPath();
  ctx.ellipse(0, size * .08, size * .52, size * .36, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f4f2df';
  ctx.beginPath();
  ctx.arc(-size * .18, -size * .02, Math.max(2, size * .09), 0, Math.PI * 2);
  ctx.arc(size * .18, -size * .02, Math.max(2, size * .09), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#263128';
  ctx.beginPath();
  ctx.arc(-size * .16, -size * .02, Math.max(1, size * .04), 0, Math.PI * 2);
  ctx.arc(size * .16, -size * .02, Math.max(1, size * .04), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = flash ? '#bbb' : '#18271f';
  ctx.lineWidth = Math.max(1.5, size * .055);
  ctx.beginPath(); ctx.arc(0, size * .2, size * .18, .2, Math.PI - .2); ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = `900 ${Math.max(9, Math.min(13, size * .28))}px Inter, sans-serif`;
  ctx.fillStyle = monster.color;
  ctx.shadowColor = '#071109'; ctx.shadowBlur = 5;
  ctx.fillText(monster.rarity.toUpperCase(), x, y - size - 17);
  const barWidth = Math.max(46, Math.min(150, size * 3));
  const barY = y + size + 8;
  ctx.fillStyle = 'rgba(0,0,0,.66)';
  roundedRect(ctx, x - barWidth / 2, barY, barWidth, 6, 3); ctx.fill();
  ctx.fillStyle = monster.color;
  roundedRect(ctx, x - barWidth / 2, barY, barWidth * Math.max(0, monster.hp / monster.maxHp), 6, 3); ctx.fill();
  ctx.font = '700 8px Inter, sans-serif';
  ctx.fillStyle = '#edf4e7';
  ctx.fillText(`${numberFormat.format(Math.ceil(monster.hp))} / ${numberFormat.format(monster.maxHp)} HP`, x, barY + 15);
  ctx.restore();
}

function shadeColor(hex, amount) {
  const value = parseInt(hex.slice(1), 16);
  const r = Math.max(0, (value >> 16) - amount);
  const g = Math.max(0, ((value >> 8) & 255) - amount);
  const b = Math.max(0, (value & 255) - amount);
  return `rgb(${r},${g},${b})`;
}

function roundedRect(context, x, y, width, height, radius) {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
}

function drawPlayer(cameraX, cameraY) {
  const player = game.player;
  const x = window.innerWidth / 2 + player.x - cameraX;
  const y = window.innerHeight / 2 + player.y - cameraY;
  const hit = player.hitFlash > 0;
  const equipped = game.inventory.find(item => item.id === game.equippedSwordId);

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(player.facing);
  // A clean rounded adventurer body, not a flower.
  ctx.shadowColor = hit ? '#ffffff' : '#9ee9d2';
  ctx.shadowBlur = hit ? 26 : 17;
  ctx.fillStyle = hit ? '#ffffff' : '#83d9cc';
  ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = hit ? '#fff' : '#d4fff0';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, 12, -.9, 1.25); ctx.stroke();
  ctx.fillStyle = hit ? '#cfcfcf' : '#c7f5e6';
  ctx.beginPath(); ctx.arc(0, 0, 8.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#183b37';
  ctx.beginPath(); ctx.arc(3, -3, 1.7, 0, Math.PI * 2); ctx.arc(3, 3, 1.7, 0, Math.PI * 2); ctx.fill();

  if (equipped) {
    const progress = player.swing > 0 ? 1 - player.swing / (player.swingDuration || .23) : 1;
    const swingAngle = player.swing > 0 ? 1.4 - progress * 2.8 : -.2;
    ctx.save();
    ctx.translate(9, 1);
    ctx.rotate(swingAngle);
    // Guard and grip at the hand; blade points forward and is only drawn when equipped.
    ctx.strokeStyle = '#785333'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-1, 0); ctx.lineTo(10, 0); ctx.stroke();
    ctx.strokeStyle = '#d7bd8e'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(10, -7); ctx.lineTo(10, 7); ctx.stroke();
    ctx.fillStyle = '#e8dfc7';
    ctx.beginPath(); ctx.moveTo(10, -4); ctx.lineTo(47, 0); ctx.lineTo(10, 4); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#fff1cb'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(43, 0); ctx.stroke();
    ctx.restore();
  }

  if (player.swing > 0 && equipped) {
    const progress = 1 - player.swing / (player.swingDuration || .23);
    ctx.save();
    ctx.strokeStyle = `rgba(225,248,255,${Math.sin(progress * Math.PI) * .92})`;
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    // The slash sweeps from the upper-right across to the left side.
    const slashAngle = 1.3 - progress * 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, 51, slashAngle - .58, slashAngle + .58);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,.7)';
  ctx.font = '800 11px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.shadowColor = '#0b160e'; ctx.shadowBlur = 4;
  ctx.fillText(game.name, x, y - 27);
  ctx.restore();
}

function drawRemotePlayer(remote, cameraX, cameraY) {
  const x = window.innerWidth / 2 + remote.x - cameraX;
  const y = window.innerHeight / 2 + remote.y - cameraY;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(remote.facing || 0);
  ctx.shadowColor = '#b6a7ff'; ctx.shadowBlur = 14;
  ctx.fillStyle = '#b5a8ff';
  ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#eee9ff';
  ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#342b59';
  ctx.beginPath(); ctx.arc(3, -3, 1.5, 0, Math.PI * 2); ctx.arc(3, 3, 1.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.textAlign = 'center'; ctx.font = '800 10px Inter, sans-serif';
  ctx.fillStyle = '#e6ddff'; ctx.shadowColor = '#111'; ctx.shadowBlur = 5;
  ctx.fillText(`${remote.name} · LVL ${remote.level}`, x, y - 25);
  ctx.restore();
}

function drawCorpse(corpse, cameraX, cameraY) {
  const x = window.innerWidth / 2 + corpse.x - cameraX;
  const y = window.innerHeight / 2 + corpse.y - cameraY;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((corpse.facing || 0) + .75);
  ctx.globalAlpha = .55;
  ctx.fillStyle = '#42665d'; ctx.beginPath(); ctx.ellipse(0, 10, 25, 11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6b9b8d'; ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#b7d8cc'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

function drawDeathAvatar() {
  const c = deathAvatarCtx;
  c.clearRect(0, 0, deathAvatar.width, deathAvatar.height);
  c.save();
  c.translate(50, 47);
  c.rotate(-.3);
  c.globalAlpha = .9;
  c.fillStyle = '#587d72'; c.beginPath(); c.ellipse(0, 12, 32, 17, -.15, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#83d9cc'; c.beginPath(); c.arc(0, -2, 17, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#d4fff0'; c.lineWidth = 3; c.beginPath(); c.arc(0, -2, 12, 0, Math.PI * 2); c.stroke();
  c.strokeStyle = '#233a35'; c.lineWidth = 2.5;
  c.beginPath(); c.moveTo(-7, -8); c.lineTo(-2, -3); c.moveTo(-2, -8); c.lineTo(-7, -3); c.moveTo(4, -8); c.lineTo(9, -3); c.moveTo(9, -8); c.lineTo(4, -3); c.stroke();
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
  const cx = width / 2;
  const cy = height / 2;
  const radius = 72;
  miniCtx.clearRect(0, 0, width, height);
  miniCtx.fillStyle = 'rgba(10,22,13,.96)';
  miniCtx.fillRect(0, 0, width, height);
  for (let i = 9; i >= 1; i--) {
    miniCtx.beginPath();
    miniCtx.arc(cx, cy, radius * (i + 1) / 10, 0, Math.PI * 2);
    miniCtx.arc(cx, cy, radius * i / 10, 0, Math.PI * 2, true);
    miniCtx.fillStyle = RARITIES[i].zone;
    miniCtx.fill('evenodd');
  }
  miniCtx.beginPath();
  miniCtx.arc(cx, cy, radius / 10, 0, Math.PI * 2);
  miniCtx.fillStyle = RARITIES[0].zone;
  miniCtx.fill();
  miniCtx.strokeStyle = 'rgba(230,243,221,.45)';
  miniCtx.lineWidth = 1;
  for (let i = 1; i <= 10; i++) {
    miniCtx.beginPath();
    miniCtx.arc(cx, cy, radius * i / 10, 0, Math.PI * 2);
    miniCtx.stroke();
  }
  for (const monster of game.monsters) {
    if (!monster.isBoss) continue;
    const mx = cx + (monster.x / WORLD_RADIUS) * radius;
    const my = cy + (monster.y / WORLD_RADIUS) * radius;
    miniCtx.fillStyle = monster.color;
    miniCtx.beginPath();
    miniCtx.arc(mx, my, 2.8, 0, Math.PI * 2);
    miniCtx.fill();
  }
  const px = cx + (game.player.x / WORLD_RADIUS) * radius;
  const py = cy + (game.player.y / WORLD_RADIUS) * radius;
  miniCtx.fillStyle = '#fff';
  miniCtx.beginPath();
  miniCtx.arc(px, py, 4, 0, Math.PI * 2);
  miniCtx.fill();
  miniCtx.strokeStyle = '#223b2b';
  miniCtx.lineWidth = 1.5;
  miniCtx.stroke();
}

function draw() {
  if (!game) return;
  const cameraX = game.player.x;
  const cameraY = game.player.y;
  drawGarden(cameraX, cameraY);
  for (const monster of game.monsters) drawMonster(monster, cameraX, cameraY);
  for (const corpse of (game.corpses || [])) drawCorpse(corpse, cameraX, cameraY);
  for (const remote of remotePlayers.values()) drawRemotePlayer(remote, cameraX, cameraY);
  drawParticlesAndNumbers(cameraX, cameraY);
  if (!game.dead) drawPlayer(cameraX, cameraY);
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
  chatOnlineCount.textContent = networkReady ? `${remotePlayers.size + 1} ONLINE` : 'LOCAL';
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
  if (key === 'z' && game && !game.dead && !event.repeat) { toggleInventory('swords'); return; }
  if (key === 'v' && game && !game.dead && !event.repeat) { toggleInventory('mobs'); return; }
  if (key === '1' && game && !game.dead && !event.repeat) { weaponSlot.click(); return; }
  keys.add(key);
  if (key === ' ' && game && !game.dead && !event.repeat) attack();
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
