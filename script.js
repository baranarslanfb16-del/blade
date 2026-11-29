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

const RING_WIDTH = 520;
const WORLD_RADIUS = RING_WIDTH * 10;
const HIGH_TIER_INTERVAL = 300;
const numberFormat = new Intl.NumberFormat('en-US');

// Eternal's HP was not specified yet, so its zone is visible but it does not spawn.
// Ultra's 600,000 HP interprets the supplied "600.00" as 600,000.
const RARITIES = [
  { name: 'Common', color: '#a7aaa3', zone: '#405342', hp: 20, speed: 43, damage: 4, xp: 5, size: 14, spawn: 2.7 },
  { name: 'Unusual', color: '#79d45e', zone: '#3d593a', hp: 50, speed: 47, damage: 5, xp: 10, size: 17, spawn: 3.5 },
  { name: 'Rare', color: '#65a9f3', zone: '#354f61', hp: 200, speed: 51, damage: 7, xp: 18, size: 20, spawn: 4.5 },
  { name: 'Epic', color: '#b57ce8', zone: '#4d4263', hp: 1500, speed: 48, damage: 9, xp: 32, size: 24, spawn: 5.8 },
  { name: 'Legendary', color: '#f2a64f', zone: '#654b32', hp: 10000, speed: 45, damage: 12, xp: 55, size: 28, spawn: 7.0 },
  { name: 'Mythic', color: '#ec637c', zone: '#603845', hp: 100000, speed: 42, damage: 16, xp: 90, size: 33, spawn: 8.5 },
  { name: 'Ultra', color: '#f5df63', zone: '#625c32', hp: 600000, speed: 38, damage: 22, xp: 180, size: 39, boss: true },
  { name: 'Super', color: '#ef79c9', zone: '#62455f', hp: 1300000, speed: 35, damage: 28, xp: 260, size: 46, boss: true },
  { name: 'Unique', color: '#54e0d0', zone: '#355e5a', hp: 30000000, speed: 32, damage: 35, xp: 420, size: 54, boss: true },
  { name: 'Eternal', color: '#f4f0dc', zone: '#6b6b5b', hp: null, speed: 28, damage: 45, xp: 700, size: 63, disabled: true }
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

function makeGame(playerName) {
  return {
    player: {
      x: 0, y: 0, radius: 17, hp: 100, maxHp: 100,
      level: 1, xp: 0, nextXp: 25, speed: 205, damage: 10,
      facing: 0, attackCooldown: 0, swing: 0, hitFlash: 0, invulnerable: 0
    },
    monsters: [],
    particles: [],
    damageNumbers: [],
    name: playerName,
    elapsed: 0,
    kills: 0,
    dead: false,
    zoneIndex: 0,
    spawnTimer: .9,
    specialTimers: { 6: HIGH_TIER_INTERVAL, 7: HIGH_TIER_INTERVAL, 8: HIGH_TIER_INTERVAL },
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
  localStorage.setItem('blade-player-name', playerName);
  stopMenuAnimation();
  game = makeGame(playerName);
  keys.clear();
  pointer.down = false;
  pointer.active = false;
  lastFrame = performance.now();
  menuScreen.hidden = true;
  footer.hidden = true;
  gameScreen.hidden = false;
  document.body.style.overflow = 'hidden';
  document.querySelector('#game-over').hidden = true;
  resizeCanvas();
  updateHud(true);
  clearChat();
  addChat(`Welcome, ${playerName}. You are in the Common Garden.`, 'system');
  addChat('Find monsters, attack them and explore the outer biomes.', 'normal');
  cancelAnimationFrame(animationFrame);
  animationFrame = requestAnimationFrame(loop);
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  startGame();
});

function backToMenu() {
  cancelAnimationFrame(animationFrame);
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

document.querySelector('#back-button').addEventListener('click', backToMenu);
document.querySelector('#game-menu-button').addEventListener('click', backToMenu);
document.querySelector('#retry-button').addEventListener('click', startGame);

function clearChat() {
  document.querySelector('#chat-lines').replaceChildren();
}

function addChat(text, type = 'normal') {
  const line = document.createElement('div');
  line.className = `chat-line ${type}`;
  line.textContent = text;
  const box = document.querySelector('#chat-lines');
  box.appendChild(line);
  while (box.children.length > 5) box.removeChild(box.firstChild);
}

function getZoneIndex(x, y) {
  const distance = Math.hypot(x, y);
  return Math.min(RARITIES.length - 1, Math.floor(distance / RING_WIDTH));
}

function makeMonster(tierIndex, x, y, isBoss = false) {
  const rarity = RARITIES[tierIndex];
  if (!rarity || !rarity.hp) return null;
  const kindNames = ['Sprout', 'Bud', 'Bloom', 'Thorn', 'Guardian', 'Warden', 'Blossom', 'Elder Bloom', 'Orchid', 'Ancient Flower'];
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
    aggroRange: 145 + tierIndex * 9,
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
  player.attackCooldown = .34;
  player.swing = .2;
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
    const damage = player.damage;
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
    addChat(`Level up! You are now level ${player.level}.`, 'system');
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
  player.x += (mx / magnitude) * player.speed * dt;
  player.y += (my / magnitude) * player.speed * dt;
  const radial = Math.hypot(player.x, player.y);
  if (radial > WORLD_RADIUS - player.radius) {
    const factor = (WORLD_RADIUS - player.radius) / radial;
    player.x *= factor;
    player.y *= factor;
  }

  if (pointer.active) {
    const target = screenToWorld(pointer.x, pointer.y);
    player.facing = Math.atan2(target.y - player.y, target.x - player.x);
  }
  if ((pointer.down || keys.has(' ')) && player.attackCooldown <= 0) attack();

  const nextZone = getZoneIndex(player.x, player.y);
  if (nextZone !== game.lastZone) {
    game.lastZone = nextZone;
    addChat(`You entered the ${RARITIES[nextZone].name} Zone.`, 'system');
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

  // Ultra, Super and Unique each receive one spawn opportunity every five minutes.
  for (const tierIndex of [6, 7, 8]) {
    game.specialTimers[tierIndex] -= dt;
    if (game.specialTimers[tierIndex] <= 0) {
      spawnBoss(tierIndex);
      game.specialTimers[tierIndex] = HIGH_TIER_INTERVAL;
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
      player.hitFlash = .2;
      player.invulnerable = .48;
      monster.attackCooldown = .9;
      addDamageNumber(player.x, player.y - 25, monster.damage, '#ff9ba3');
      burst(player.x, player.y, '#f4a1a3', 7);
    }
  }

  const surviving = [];
  for (const monster of game.monsters) {
    if (monster.hp <= 0) {
      game.kills += 1;
      gainXp(monster.xp);
      burst(monster.x, monster.y, monster.color, 15);
      addChat(`${monster.rarity} monster defeated!`, 'normal');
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
  const y = window.innerHeight / 2 + monster.y - cameraY + Math.sin(monster.wobble) * 2;
  const size = monster.radius;
  const petalCount = 6 + Math.min(4, Math.floor(monster.tierIndex / 2));
  const flash = monster.hitFlash > 0;
  const color = flash ? '#ffffff' : monster.color;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(monster.wobble * .06);
  ctx.shadowColor = monster.color;
  ctx.shadowBlur = monster.isBoss ? 22 : 11;
  for (let i = 0; i < petalCount; i++) {
    const angle = (Math.PI * 2 * i) / petalCount;
    const px = Math.cos(angle) * size * .66;
    const py = Math.sin(angle) * size * .66;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(px, py, size * .47, size * .31, angle, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowBlur = 0;
  ctx.fillStyle = flash ? '#fff' : '#f0e7c7';
  ctx.beginPath();
  ctx.arc(0, 0, size * .43, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#24352b';
  ctx.beginPath();
  ctx.arc(-size * .13, -size * .04, Math.max(1.7, size * .07), 0, Math.PI * 2);
  ctx.arc(size * .13, -size * .04, Math.max(1.7, size * .07), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = `800 ${Math.max(8, Math.min(11, size * .27))}px Inter, sans-serif`;
  ctx.fillStyle = flash ? '#fff' : monster.color;
  ctx.shadowColor = '#0b160e';
  ctx.shadowBlur = 4;
  ctx.fillText(monster.rarity.toUpperCase(), x, y - size - 14);
  const barWidth = Math.max(42, Math.min(126, size * 2.8));
  const barY = y + size + 8;
  ctx.fillStyle = 'rgba(0,0,0,.54)';
  roundedRect(ctx, x - barWidth / 2, barY, barWidth, 5, 3);
  ctx.fill();
  ctx.fillStyle = monster.color;
  roundedRect(ctx, x - barWidth / 2, barY, barWidth * Math.max(0, monster.hp / monster.maxHp), 5, 3);
  ctx.fill();
  ctx.font = '700 8px Inter, sans-serif';
  ctx.fillStyle = '#edf4e7';
  ctx.fillText(`${numberFormat.format(Math.ceil(monster.hp))} / ${numberFormat.format(monster.maxHp)} HP`, x, barY + 15);
  ctx.restore();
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
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(player.facing);
  if (player.swing > 0) {
    ctx.strokeStyle = `rgba(247,255,235,${Math.min(1, player.swing / .2)})`;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, 58, -.94, .94);
    ctx.stroke();
  }
  ctx.shadowColor = hit ? '#ffffff' : '#9ee9d2';
  ctx.shadowBlur = hit ? 25 : 17;
  const playerColor = hit ? '#ffffff' : '#83d9cc';
  for (let i = 0; i < 7; i++) {
    const angle = (Math.PI * 2 * i) / 7;
    ctx.fillStyle = playerColor;
    ctx.beginPath();
    ctx.ellipse(Math.cos(angle) * 10, Math.sin(angle) * 10, 9, 6, angle, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowBlur = 0;
  ctx.fillStyle = hit ? '#fff' : '#b8f0dc';
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#203b38';
  ctx.beginPath();
  ctx.arc(2, -3, 1.5, 0, Math.PI * 2);
  ctx.arc(2, 3, 1.5, 0, Math.PI * 2);
  ctx.fill();
  // Wooden sword.
  ctx.strokeStyle = '#d8b67b';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(9, 0);
  ctx.lineTo(57, 0);
  ctx.stroke();
  ctx.strokeStyle = '#f0dfb6';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(47, -6);
  ctx.lineTo(47, 6);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,.58)';
  ctx.font = '700 10px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(game.name, x, y - 34);
  ctx.restore();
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
  document.querySelector('#damage-label').textContent = `${player.damage} DMG`;
  const zone = RARITIES[game.zoneIndex];
  const zoneLabel = document.querySelector('#zone-label');
  zoneLabel.textContent = zone.name.toUpperCase();
  zoneLabel.style.color = zone.color;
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
