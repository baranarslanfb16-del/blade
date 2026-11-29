const menuScreen = document.querySelector('#menu-screen');
const gameScreen = document.querySelector('#game-screen');
const footer = document.querySelector('#menu-footer');
const form = document.querySelector('#play-form');
const nameInput = document.querySelector('#player-name');
const nameCount = document.querySelector('#name-count');
const message = document.querySelector('#play-message');
const canvas = document.querySelector('#game-canvas');
const ctx = canvas.getContext('2d');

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
  message.textContent = 'İlk savaşına hazırlan!';
  message.classList.remove('error');
});

let game = null;
let animationFrame = 0;
let lastFrame = 0;
let spawnTimer = 0;
let lastUiUpdate = 0;
const keys = new Set();
const pointer = { x: window.innerWidth / 2, y: window.innerHeight / 2, active: false, down: false };

function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

function makeGame(playerName) {
  return {
    player: { x: 0, y: 0, radius: 17, hp: 100, maxHp: 100, level: 1, xp: 0, nextXp: 25, speed: 225, damage: 25, swordName: 'Tahta Kılıç', facing: 0, attackCooldown: 0, swing: 0 },
    monsters: [],
    particles: [],
    name: playerName,
    elapsed: 0,
    kills: 0,
    dead: false,
    lastAttack: 0
  };
}

function startGame() {
  const playerName = nameInput.value.trim();
  if (!playerName) {
    message.textContent = 'Devam etmek için önce bir oyuncu adı yazmalısın.';
    message.classList.add('error');
    nameInput.focus();
    return;
  }
  localStorage.setItem('blade-player-name', playerName);
  game = makeGame(playerName);
  keys.clear();
  pointer.down = false;
  pointer.active = false;
  spawnTimer = 0.8;
  lastFrame = performance.now();
  menuScreen.hidden = true;
  footer.hidden = true;
  gameScreen.hidden = false;
  document.body.style.overflow = 'hidden';
  document.querySelector('#game-over').hidden = true;
  resizeCanvas();
  updateHud(true);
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
}

document.querySelector('#back-button').addEventListener('click', backToMenu);
document.querySelector('#game-menu-button').addEventListener('click', backToMenu);
document.querySelector('#retry-button').addEventListener('click', startGame);

function addMonster() {
  if (!game || game.monsters.length >= 13) return;
  const angle = Math.random() * Math.PI * 2;
  const distance = 470 + Math.random() * 210;
  const types = [
    { name: 'Slime', color: '#70d9a2', hp: 42, speed: 64, damage: 7, xp: 7, radius: 15 },
    { name: 'Kızıl Canavar', color: '#ed797e', hp: 64, speed: 52, damage: 10, xp: 11, radius: 18 },
    { name: 'Gölge', color: '#b39aff', hp: 34, speed: 88, damage: 6, xp: 9, radius: 13 }
  ];
  const type = types[Math.floor(Math.random() * types.length)];
  game.monsters.push({ ...type, x: game.player.x + Math.cos(angle) * distance, y: game.player.y + Math.sin(angle) * distance, maxHp: type.hp, attackCooldown: 0, hitFlash: 0, wobble: Math.random() * Math.PI * 2 });
}

function screenToWorld(x, y) {
  return { x: x - window.innerWidth / 2 + game.player.x, y: y - window.innerHeight / 2 + game.player.y };
}

function attack() {
  if (!game || game.dead || game.player.attackCooldown > 0) return;
  const player = game.player;
  player.attackCooldown = 0.34;
  player.swing = 0.19;
  const target = pointer.active ? screenToWorld(pointer.x, pointer.y) : null;
  if (target) player.facing = Math.atan2(target.y - player.y, target.x - player.x);
  let hitSomething = false;
  for (const monster of game.monsters) {
    const dx = monster.x - player.x;
    const dy = monster.y - player.y;
    const distance = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);
    const diff = Math.atan2(Math.sin(angle - player.facing), Math.cos(angle - player.facing));
    if (distance < 78 + monster.radius && Math.abs(diff) < 0.95) {
      monster.hp -= player.damage;
      monster.hitFlash = 0.12;
      hitSomething = true;
      burst(monster.x, monster.y, monster.color, 5);
    }
  }
  if (!hitSomething) {
    const endX = player.x + Math.cos(player.facing) * 64;
    const endY = player.y + Math.sin(player.facing) * 64;
    burst(endX, endY, '#d3e8e8', 3);
  }
}

function burst(x, y, color, amount) {
  for (let i = 0; i < amount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 35 + Math.random() * 115;
    game.particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: .25 + Math.random() * .25, maxLife: .5, color, size: 2 + Math.random() * 2 });
  }
}

function gainXp(amount) {
  const player = game.player;
  player.xp += amount;
  while (player.xp >= player.nextXp) {
    player.xp -= player.nextXp;
    player.level += 1;
    player.nextXp = Math.round(player.nextXp * 1.38);
    player.maxHp += 8;
    player.hp = Math.min(player.maxHp, player.hp + 28);
    player.damage += 3;
    burst(player.x, player.y, '#78e1d5', 18);
  }
}

function update(dt) {
  if (!game || game.dead) return;
  const player = game.player;
  game.elapsed += dt;
  player.attackCooldown = Math.max(0, player.attackCooldown - dt);
  player.swing = Math.max(0, player.swing - dt);

  let mx = 0, my = 0;
  if (keys.has('w') || keys.has('arrowup')) my -= 1;
  if (keys.has('s') || keys.has('arrowdown')) my += 1;
  if (keys.has('a') || keys.has('arrowleft')) mx -= 1;
  if (keys.has('d') || keys.has('arrowright')) mx += 1;
  const mag = Math.hypot(mx, my) || 1;
  player.x += (mx / mag) * player.speed * dt;
  player.y += (my / mag) * player.speed * dt;
  player.x = Math.max(-1050, Math.min(1050, player.x));
  player.y = Math.max(-760, Math.min(760, player.y));

  if (pointer.active) {
    const target = screenToWorld(pointer.x, pointer.y);
    player.facing = Math.atan2(target.y - player.y, target.x - player.x);
  }
  // Holding the mouse button or Space keeps swinging when the cooldown ends.
  if ((pointer.down || keys.has(' ')) && player.attackCooldown <= 0) attack();

  spawnTimer -= dt;
  if (spawnTimer <= 0) {
    addMonster();
    spawnTimer = Math.max(.65, 1.8 - game.elapsed * .012) + Math.random() * .35;
  }

  for (const monster of game.monsters) {
    const dx = player.x - monster.x;
    const dy = player.y - monster.y;
    const distance = Math.hypot(dx, dy) || 1;
    monster.wobble += dt * 4;
    monster.hitFlash = Math.max(0, monster.hitFlash - dt);
    monster.attackCooldown = Math.max(0, monster.attackCooldown - dt);
    if (distance > player.radius + monster.radius + 4) {
      monster.x += (dx / distance) * monster.speed * dt;
      monster.y += (dy / distance) * monster.speed * dt;
    } else if (monster.attackCooldown <= 0) {
      player.hp -= monster.damage;
      monster.attackCooldown = .85;
      burst(player.x, player.y, '#ed797e', 4);
    }
  }

  const alive = [];
  for (const monster of game.monsters) {
    if (monster.hp <= 0) {
      game.kills++;
      gainXp(monster.xp);
      burst(monster.x, monster.y, monster.color, 12);
    } else alive.push(monster);
  }
  game.monsters = alive;

  for (const particle of game.particles) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vx *= Math.pow(.08, dt);
    particle.vy *= Math.pow(.08, dt);
    particle.life -= dt;
  }
  game.particles = game.particles.filter(p => p.life > 0);

  if (player.hp <= 0) {
    player.hp = 0;
    game.dead = true;
    document.querySelector('#final-level').textContent = `Seviye ${player.level} · ${game.kills} canavar alt edildi`;
    document.querySelector('#game-over').hidden = false;
  }
}

function drawGrid(cameraX, cameraY) {
  const w = window.innerWidth, h = window.innerHeight, spacing = 48;
  ctx.fillStyle = '#111b2a';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(150,178,207,.075)';
  ctx.lineWidth = 1;
  const ox = ((-cameraX % spacing) + spacing) % spacing;
  const oy = ((-cameraY % spacing) + spacing) % spacing;
  ctx.beginPath();
  for (let x = ox; x < w; x += spacing) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
  for (let y = oy; y < h; y += spacing) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
  ctx.stroke();
  const boundaryLeft = w / 2 - 1050 - cameraX;
  const boundaryTop = h / 2 - 760 - cameraY;
  ctx.strokeStyle = 'rgba(117,217,209,.15)';
  ctx.setLineDash([8, 10]);
  ctx.strokeRect(boundaryLeft, boundaryTop, 2100, 1520);
  ctx.setLineDash([]);
}

function drawMonster(monster, cameraX, cameraY) {
  const x = window.innerWidth / 2 + monster.x - cameraX;
  const y = window.innerHeight / 2 + monster.y - cameraY + Math.sin(monster.wobble) * 2;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.PI / 4);
  ctx.shadowColor = monster.color;
  ctx.shadowBlur = monster.hitFlash > 0 ? 22 : 12;
  ctx.fillStyle = monster.hitFlash > 0 ? '#ffffff' : monster.color;
  ctx.globalAlpha = .94;
  roundedRect(ctx, -monster.radius, -monster.radius, monster.radius * 2, monster.radius * 2, 5);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(15,25,39,.72)';
  ctx.fillRect(-monster.radius * .42, -monster.radius * .2, monster.radius * .34, monster.radius * .34);
  ctx.fillRect(monster.radius * .12, -monster.radius * .2, monster.radius * .34, monster.radius * .34);
  ctx.restore();
  const barWidth = monster.radius * 2.6;
  ctx.fillStyle = 'rgba(0,0,0,.45)';
  ctx.fillRect(x - barWidth / 2, y - monster.radius - 12, barWidth, 3);
  ctx.fillStyle = monster.color;
  ctx.fillRect(x - barWidth / 2, y - monster.radius - 12, barWidth * Math.max(0, monster.hp / monster.maxHp), 3);
}

function roundedRect(context, x, y, width, height, radius) {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
}

function drawPlayer(cameraX, cameraY) {
  const player = game.player;
  const x = window.innerWidth / 2 + player.x - cameraX;
  const y = window.innerHeight / 2 + player.y - cameraY;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(player.facing);
  if (player.swing > 0) {
    ctx.strokeStyle = `rgba(211,238,238,${Math.min(1, player.swing / .19)})`;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, 53, -.92, .92);
    ctx.stroke();
  }
  ctx.shadowColor = '#72d9d0';
  ctx.shadowBlur = 21;
  ctx.fillStyle = '#6fd4cf';
  ctx.beginPath();
  ctx.arc(0, 0, player.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(226,255,255,.85)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#173047';
  ctx.beginPath();
  ctx.arc(4, -5, 3, 0, Math.PI * 2);
  ctx.arc(4, 5, 3, 0, Math.PI * 2);
  ctx.fill();
  // Wooden sword points in the direction the player is facing.
  ctx.strokeStyle = '#d3b17a';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(11, 0);
  ctx.lineTo(58, 0);
  ctx.stroke();
  ctx.strokeStyle = '#e8d5ae';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(48, -5);
  ctx.lineTo(48, 5);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = 'rgba(0,0,0,.32)';
  ctx.font = '10px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(game.name, x, y - 30);
}

function draw() {
  if (!game) return;
  const cameraX = game.player.x;
  const cameraY = game.player.y;
  drawGrid(cameraX, cameraY);
  for (const monster of game.monsters) drawMonster(monster, cameraX, cameraY);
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
  drawPlayer(cameraX, cameraY);
}

function updateHud(force = false) {
  if (!game) return;
  const now = performance.now();
  if (!force && now - lastUiUpdate < 90) return;
  lastUiUpdate = now;
  const p = game.player;
  document.querySelector('#hud-name').textContent = game.name;
  document.querySelector('#hud-level').textContent = `LVL ${p.level}`;
  document.querySelector('#hp-label').textContent = `${Math.ceil(p.hp)} / ${p.maxHp}`;
  document.querySelector('#hp-fill').style.width = `${Math.max(0, p.hp / p.maxHp) * 100}%`;
  document.querySelector('#xp-label').textContent = `${p.xp} / ${p.nextXp}`;
  document.querySelector('#xp-fill').style.width = `${Math.max(0, p.xp / p.nextXp) * 100}%`;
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
  if (['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright',' '].includes(key) && gameScreen && !gameScreen.hidden) event.preventDefault();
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
  if (event.pointerType === 'touch') {
    // On touch screens, tapping an enemy direction swings the sword.
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.active = true;
  }
  pointer.down = true;
  attack();
});
window.addEventListener('pointerup', () => { pointer.down = false; });
canvas.addEventListener('contextmenu', event => event.preventDefault());
