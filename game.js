const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const healthEl = document.getElementById('health');
const scoreEl = document.getElementById('score');
const timeEl = document.getElementById('time');
const powerupEl = document.getElementById('powerupStatus');
const messageEl = document.getElementById('message');
const startBtn = document.getElementById('startBtn');

const keys = new Set();

const world = {
  width: canvas.width,
  height: canvas.height,
  running: false,
  lastTime: 0,
  elapsed: 0,
  score: 0,
  bulletTimer: 0,
  enemyTimer: 0,
  powerTimer: 0,
  enemies: [],
  bullets: [],
  powerups: [],
  particles: [],
  player: null,
};

const PLAYER_SPEED = 280;
const BULLET_SPEED = 460;
const ENEMY_BULLET_SPEED = 250;
const ENEMY_SPAWN_RATE = 1.25;
const POWERUP_RATE = 9;

function resetGame() {
  world.running = true;
  world.lastTime = performance.now();
  world.elapsed = 0;
  world.score = 0;
  world.bulletTimer = 0;
  world.enemyTimer = 0;
  world.powerTimer = 0;
  world.enemies = [];
  world.bullets = [];
  world.powerups = [];
  world.particles = [];
  world.player = {
    x: world.width / 2,
    y: world.height - 70,
    radius: 15,
    hp: 100,
    fireCooldown: 0,
    fireRate: 0.24,
    spreadShots: 1,
    speedBoostUntil: 0,
    shieldUntil: 0,
    rapidUntil: 0,
  };

  messageEl.textContent = 'Survive and score by dodging + shooting!';
  updateHud();
  requestAnimationFrame(loop);
}

function updateHud() {
  const player = world.player;
  healthEl.textContent = Math.max(0, Math.ceil(player.hp));
  scoreEl.textContent = Math.floor(world.score);
  timeEl.textContent = world.elapsed.toFixed(1);

  const now = world.elapsed;
  const active = [];
  if (now < player.shieldUntil) active.push('Shield');
  if (now < player.speedBoostUntil) active.push('Speed');
  if (now < player.rapidUntil) active.push('Rapid Fire');
  powerupEl.textContent = `Power-up: ${active.length ? active.join(' + ') : 'None'}`;
}

function spawnEnemy() {
  const x = 30 + Math.random() * (world.width - 60);
  world.enemies.push({
    x,
    y: -30,
    radius: 16,
    hp: 2,
    vx: (Math.random() - 0.5) * 45,
    vy: 48 + Math.random() * 45,
    shootTimer: 0.6 + Math.random() * 1,
  });
}

function spawnPowerup() {
  const types = ['shield', 'speed', 'rapid'];
  const type = types[Math.floor(Math.random() * types.length)];
  world.powerups.push({
    type,
    x: 25 + Math.random() * (world.width - 50),
    y: -15,
    radius: 12,
    vy: 80,
  });
}

function shootFromPlayer() {
  const p = world.player;
  const count = p.spreadShots;
  const step = 0.19;
  for (let i = 0; i < count; i += 1) {
    const offset = (i - (count - 1) / 2) * step;
    world.bullets.push({
      from: 'player',
      x: p.x,
      y: p.y - p.radius,
      vx: Math.sin(offset) * 110,
      vy: -BULLET_SPEED,
      radius: 4,
      damage: 1,
    });
  }
}

function shootFromEnemy(enemy) {
  const p = world.player;
  const dx = p.x - enemy.x;
  const dy = p.y - enemy.y;
  const mag = Math.hypot(dx, dy) || 1;
  world.bullets.push({
    from: 'enemy',
    x: enemy.x,
    y: enemy.y,
    vx: (dx / mag) * ENEMY_BULLET_SPEED,
    vy: (dy / mag) * ENEMY_BULLET_SPEED,
    radius: 5,
    damage: 8,
  });
}

function applyPowerup(type) {
  const p = world.player;
  const end = world.elapsed + 6;
  if (type === 'shield') p.shieldUntil = end;
  if (type === 'speed') p.speedBoostUntil = end;
  if (type === 'rapid') {
    p.rapidUntil = end;
    p.spreadShots = 3;
  }
}

function update(dt) {
  const p = world.player;
  world.elapsed += dt;
  world.score += dt * 11;

  const speed = PLAYER_SPEED * (world.elapsed < p.speedBoostUntil ? 1.55 : 1);
  const left = keys.has('ArrowLeft') || keys.has('a');
  const right = keys.has('ArrowRight') || keys.has('d');
  const up = keys.has('ArrowUp') || keys.has('w');
  const down = keys.has('ArrowDown') || keys.has('s');

  p.x += (Number(right) - Number(left)) * speed * dt;
  p.y += (Number(down) - Number(up)) * speed * dt;
  p.x = Math.max(p.radius, Math.min(world.width - p.radius, p.x));
  p.y = Math.max(p.radius, Math.min(world.height - p.radius, p.y));

  if (world.elapsed > p.rapidUntil) p.spreadShots = 1;

  world.enemyTimer += dt;
  if (world.enemyTimer >= ENEMY_SPAWN_RATE) {
    world.enemyTimer = 0;
    spawnEnemy();
  }

  world.powerTimer += dt;
  if (world.powerTimer >= POWERUP_RATE) {
    world.powerTimer = 0;
    spawnPowerup();
  }

  p.fireCooldown -= dt;
  const fireHeld = keys.has(' ') || keys.has('Space');
  const fireRate = world.elapsed < p.rapidUntil ? 0.1 : p.fireRate;
  if (fireHeld && p.fireCooldown <= 0) {
    p.fireCooldown = fireRate;
    shootFromPlayer();
  }

  for (const enemy of world.enemies) {
    enemy.x += enemy.vx * dt;
    enemy.y += enemy.vy * dt;
    enemy.shootTimer -= dt;
    if (enemy.shootTimer <= 0) {
      enemy.shootTimer = 0.9 + Math.random() * 0.9;
      shootFromEnemy(enemy);
    }
  }

  for (const bullet of world.bullets) {
    bullet.x += bullet.vx * dt;
    bullet.y += bullet.vy * dt;
  }

  for (const power of world.powerups) power.y += power.vy * dt;

  handleCollisions();

  world.enemies = world.enemies.filter((e) => e.y < world.height + 60 && e.hp > 0);
  world.bullets = world.bullets.filter((b) => b.y > -30 && b.y < world.height + 30 && b.x > -30 && b.x < world.width + 30);
  world.powerups = world.powerups.filter((pwr) => pwr.y < world.height + 30);

  if (p.hp <= 0) {
    world.running = false;
    messageEl.textContent = `Game over! Final score: ${Math.floor(world.score)} (survived ${world.elapsed.toFixed(1)}s)`;
  }

  updateHud();
}

function handleCollisions() {
  const p = world.player;
  for (const bullet of world.bullets) {
    if (bullet.from === 'enemy' && isTouching(bullet, p)) {
      bullet.y = world.height + 999;
      const blocked = world.elapsed < p.shieldUntil;
      if (!blocked) p.hp -= bullet.damage;
      addParticles(bullet.x, bullet.y, blocked ? '#63e6be' : '#ff6b6b');
    }
  }

  for (const enemy of world.enemies) {
    if (isTouching(enemy, p)) {
      enemy.hp = 0;
      const blocked = world.elapsed < p.shieldUntil;
      if (!blocked) p.hp -= 20;
      addParticles(enemy.x, enemy.y, blocked ? '#63e6be' : '#ffd43b');
    }

    for (const bullet of world.bullets) {
      if (bullet.from === 'player' && isTouching(bullet, enemy)) {
        bullet.y = -999;
        enemy.hp -= bullet.damage;
        if (enemy.hp <= 0) {
          world.score += 55;
          addParticles(enemy.x, enemy.y, '#63e6be');
        }
      }
    }
  }

  for (const power of world.powerups) {
    if (isTouching(power, p)) {
      power.y = world.height + 999;
      applyPowerup(power.type);
      world.score += 35;
      addParticles(power.x, power.y, '#63e6be');
    }
  }

  if (p.hp > 100) p.hp = 100;
}

function isTouching(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y) <= a.radius + b.radius;
}

function addParticles(x, y, color) {
  for (let i = 0; i < 8; i += 1) {
    world.particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 140,
      vy: (Math.random() - 0.5) * 140,
      life: 0.35 + Math.random() * 0.2,
      color,
    });
  }
}

function draw() {
  ctx.clearRect(0, 0, world.width, world.height);

  drawStars();

  for (const power of world.powerups) {
    ctx.fillStyle = power.type === 'shield' ? '#63e6be' : power.type === 'speed' ? '#74c0fc' : '#ffd43b';
    ctx.beginPath();
    ctx.arc(power.x, power.y, power.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0b1020';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('P', power.x, power.y + 4);
  }

  for (const bullet of world.bullets) {
    ctx.fillStyle = bullet.from === 'player' ? '#63e6be' : '#ff8787';
    ctx.beginPath();
    ctx.arc(bullet.x, bullet.y, bullet.radius, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const enemy of world.enemies) {
    ctx.fillStyle = '#ffa94d';
    ctx.beginPath();
    ctx.arc(enemy.x, enemy.y, enemy.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1f1f1f';
    ctx.fillRect(enemy.x - 10, enemy.y - 2, 20, 4);
  }

  const p = world.player;
  const shielded = world.elapsed < p.shieldUntil;
  ctx.fillStyle = '#74c0fc';
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - p.radius - 4);
  ctx.lineTo(p.x - p.radius, p.y + p.radius);
  ctx.lineTo(p.x + p.radius, p.y + p.radius);
  ctx.closePath();
  ctx.fill();

  if (shielded) {
    ctx.strokeStyle = '#63e6be';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius + 7, 0, Math.PI * 2);
    ctx.stroke();
  }

  world.particles = world.particles.filter((pt) => pt.life > 0);
  for (const pt of world.particles) {
    pt.x += pt.vx * (1 / 60);
    pt.y += pt.vy * (1 / 60);
    pt.life -= 1 / 60;
    ctx.globalAlpha = Math.max(0, pt.life * 2);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x, pt.y, 3, 3);
  }
  ctx.globalAlpha = 1;
}

function drawStars() {
  const t = world.elapsed;
  for (let i = 0; i < 80; i += 1) {
    const x = (i * 97 + (t * 30) % world.width) % world.width;
    const y = (i * 53 + (t * 13) % world.height) % world.height;
    ctx.fillStyle = i % 3 === 0 ? '#9aa5d8' : '#6b77b8';
    ctx.fillRect(x, y, 2, 2);
  }
}

function loop(now) {
  if (!world.running) {
    draw();
    return;
  }

  const dt = Math.min(0.033, (now - world.lastTime) / 1000);
  world.lastTime = now;

  update(dt);
  draw();

  if (world.running) requestAnimationFrame(loop);
}

window.addEventListener('keydown', (event) => {
  keys.add(event.key);
  if (event.key === ' ') event.preventDefault();
});
window.addEventListener('keyup', (event) => keys.delete(event.key));

startBtn.addEventListener('click', resetGame);

draw();
