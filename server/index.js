const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");
const { v4: uuidv4 } = require("uuid");

const app = express();
app.use(cors());
const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: "*", methods: ["GET", "POST"] },
});

// ─── Game Constants ────────────────────────────────────────────────────────────
const ARENA_WIDTH = 1400;
const ARENA_HEIGHT = 900;
const PLAYER_RADIUS = 18;
const BULLET_RADIUS = 6;
const BULLET_SPEED = 14;
const BULLET_LIFETIME = 80; // ticks
const PLAYER_SPEED = 5;
const MAX_HEALTH = 100;
const BULLET_DAMAGE = 12;
const FIRE_COOLDOWN = 12; // ticks between shots
const REGEN_RATE = 0.04; // HP/tick when not hit
const REGEN_DELAY = 180; // ticks before regen starts
const TICK_RATE = 60; // Hz
const TICK_MS = 1000 / TICK_RATE;
const POWERUP_SPAWN_INTERVAL = 600; // ticks

const COLORS = ["#ff4d6d", "#4dffb4", "#4d9fff", "#ffd84d", "#c44dff", "#ff944d"];

const OBSTACLE_LAYOUT = [
  { x: 350, y: 200, w: 120, h: 30 },
  { x: 930, y: 200, w: 120, h: 30 },
  { x: 640, y: 100, w: 30, h: 120 },
  { x: 640, y: 680, w: 30, h: 120 },
  { x: 200, y: 430, w: 120, h: 30 },
  { x: 1080, y: 430, w: 120, h: 30 },
  { x: 490, y: 340, w: 30, h: 180 },
  { x: 880, y: 340, w: 30, h: 180 },
  { x: 580, y: 430, w: 240, h: 30 },
];

// ─── Game State ────────────────────────────────────────────────────────────────
const rooms = {}; // roomId -> room state
const playerRooms = {}; // socketId -> roomId

function createRoom(roomId) {
  return {
    id: roomId,
    players: {},
    bullets: {},
    powerups: {},
    tick: 0,
    started: false,
    powerupTimer: 0,
    killFeed: [],
    leaderboard: [],
  };
}

function spawnPlayer(id, name, colorIdx) {
  const margin = 80;
  const x = margin + Math.random() * (ARENA_WIDTH - margin * 2);
  const y = margin + Math.random() * (ARENA_HEIGHT - margin * 2);
  return {
    id,
    name: name || `Player${id.slice(0, 4)}`,
    x,
    y,
    vx: 0,
    vy: 0,
    angle: 0,
    health: MAX_HEALTH,
    color: COLORS[colorIdx % COLORS.length],
    keys: { up: false, down: false, left: false, right: false },
    firing: false,
    fireCooldown: 0,
    regenTimer: 0,
    kills: 0,
    deaths: 0,
    alive: true,
    respawnTimer: 0,
    shield: 0, // ticks remaining
    speedBoost: 0, // ticks remaining
    trail: [],
  };
}

function spawnPowerup(room) {
  const types = ["health", "shield", "speed", "damage"];
  const type = types[Math.floor(Math.random() * types.length)];
  const margin = 60;
  return {
    id: uuidv4(),
    type,
    x: margin + Math.random() * (ARENA_WIDTH - margin * 2),
    y: margin + Math.random() * (ARENA_HEIGHT - margin * 2),
    radius: 14,
    pulse: 0,
  };
}

// ─── Collision ─────────────────────────────────────────────────────────────────
function circleRect(cx, cy, cr, rx, ry, rw, rh) {
  const nearX = Math.max(rx, Math.min(cx, rx + rw));
  const nearY = Math.max(ry, Math.min(cy, ry + rh));
  const dx = cx - nearX;
  const dy = cy - nearY;
  return dx * dx + dy * dy < cr * cr;
}

function circleCircle(ax, ay, ar, bx, by, br) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy < (ar + br) * (ar + br);
}

function resolveObstacleCollision(player) {
  for (const obs of OBSTACLE_LAYOUT) {
    if (circleRect(player.x, player.y, PLAYER_RADIUS, obs.x, obs.y, obs.w, obs.h)) {
      // Push player out from closest edge
      const overlapL = player.x + PLAYER_RADIUS - obs.x;
      const overlapR = obs.x + obs.w - (player.x - PLAYER_RADIUS);
      const overlapT = player.y + PLAYER_RADIUS - obs.y;
      const overlapB = obs.y + obs.h - (player.y - PLAYER_RADIUS);
      const min = Math.min(overlapL, overlapR, overlapT, overlapB);
      if (min === overlapL) player.x -= overlapL;
      else if (min === overlapR) player.x += overlapR;
      else if (min === overlapT) player.y -= overlapT;
      else player.y += overlapB;
      player.vx = 0;
      player.vy = 0;
    }
  }
}

// ─── Game Tick ─────────────────────────────────────────────────────────────────
function tickRoom(room) {
  room.tick++;
  const toDelete = [];

  // Powerup spawning
  room.powerupTimer++;
  if (
    room.powerupTimer >= POWERUP_SPAWN_INTERVAL &&
    Object.keys(room.powerups).length < 5
  ) {
    room.powerupTimer = 0;
    const pu = spawnPowerup(room);
    room.powerups[pu.id] = pu;
  }
  for (const pu of Object.values(room.powerups)) {
    pu.pulse = (pu.pulse + 0.08) % (Math.PI * 2);
  }

  // Players
  for (const player of Object.values(room.players)) {
    if (!player.alive) {
      player.respawnTimer--;
      if (player.respawnTimer <= 0) {
        player.alive = true;
        player.health = MAX_HEALTH;
        const margin = 80;
        player.x = margin + Math.random() * (ARENA_WIDTH - margin * 2);
        player.y = margin + Math.random() * (ARENA_HEIGHT - margin * 2);
      }
      continue;
    }

    // Movement
    const speed = PLAYER_SPEED * (player.speedBoost > 0 ? 1.7 : 1);
    let dx = 0, dy = 0;
    if (player.keys.up) dy -= 1;
    if (player.keys.down) dy += 1;
    if (player.keys.left) dx -= 1;
    if (player.keys.right) dx += 1;
    if (dx !== 0 || dy !== 0) {
      const len = Math.sqrt(dx * dx + dy * dy);
      dx = (dx / len) * speed;
      dy = (dy / len) * speed;
    }
    player.vx = dx;
    player.vy = dy;
    player.x = Math.max(PLAYER_RADIUS, Math.min(ARENA_WIDTH - PLAYER_RADIUS, player.x + player.vx));
    player.y = Math.max(PLAYER_RADIUS, Math.min(ARENA_HEIGHT - PLAYER_RADIUS, player.y + player.vy));
    resolveObstacleCollision(player);

    // Trail
    player.trail.push({ x: player.x, y: player.y });
    if (player.trail.length > 8) player.trail.shift();

    // Regen
    if (player.regenTimer > 0) player.regenTimer--;
    else if (player.health < MAX_HEALTH) player.health = Math.min(MAX_HEALTH, player.health + REGEN_RATE);

    // Boost timers
    if (player.shield > 0) player.shield--;
    if (player.speedBoost > 0) player.speedBoost--;

    // Firing
    if (player.fireCooldown > 0) player.fireCooldown--;
    if (player.firing && player.fireCooldown <= 0) {
      player.fireCooldown = FIRE_COOLDOWN;
      const bx = player.x + Math.cos(player.angle) * (PLAYER_RADIUS + 8);
      const by = player.y + Math.sin(player.angle) * (PLAYER_RADIUS + 8);
      const bid = uuidv4();
      room.bullets[bid] = {
        id: bid,
        ownerId: player.id,
        ownerColor: player.color,
        x: bx,
        y: by,
        vx: Math.cos(player.angle) * BULLET_SPEED,
        vy: Math.sin(player.angle) * BULLET_SPEED,
        life: BULLET_LIFETIME,
      };
    }

    // Powerup collection
    for (const [pid, pu] of Object.entries(room.powerups)) {
      if (circleCircle(player.x, player.y, PLAYER_RADIUS, pu.x, pu.y, pu.radius)) {
        if (pu.type === "health") player.health = Math.min(MAX_HEALTH, player.health + 40);
        if (pu.type === "shield") player.shield = 300;
        if (pu.type === "speed") player.speedBoost = 300;
        delete room.powerups[pid];
        io.to(room.id).emit("powerupCollected", { playerId: player.id, type: pu.type });
      }
    }
  }

  // Bullets
  for (const [bid, bullet] of Object.entries(room.bullets)) {
    bullet.x += bullet.vx;
    bullet.y += bullet.vy;
    bullet.life--;

    // Wall
    if (bullet.x < 0 || bullet.x > ARENA_WIDTH || bullet.y < 0 || bullet.y > ARENA_HEIGHT) {
      toDelete.push(bid);
      continue;
    }
    // Obstacle collision
    let hitObstacle = false;
    for (const obs of OBSTACLE_LAYOUT) {
      if (circleRect(bullet.x, bullet.y, BULLET_RADIUS, obs.x, obs.y, obs.w, obs.h)) {
        hitObstacle = true;
        break;
      }
    }
    if (hitObstacle || bullet.life <= 0) {
      toDelete.push(bid);
      continue;
    }

    // Player collision
    for (const player of Object.values(room.players)) {
      if (!player.alive || player.id === bullet.ownerId) continue;
      if (circleCircle(bullet.x, bullet.y, BULLET_RADIUS, player.x, player.y, PLAYER_RADIUS)) {
        if (player.shield <= 0) {
          const dmg = BULLET_DAMAGE;
          player.health -= dmg;
          player.regenTimer = REGEN_DELAY;
          io.to(room.id).emit("hit", { targetId: player.id, damage: dmg, x: bullet.x, y: bullet.y });

          if (player.health <= 0) {
            player.alive = false;
            player.deaths++;
            player.respawnTimer = 180;
            player.trail = [];
            const shooter = room.players[bullet.ownerId];
            if (shooter) shooter.kills++;
            const killMsg = {
              killer: shooter ? shooter.name : "?",
              victim: player.name,
              killerColor: shooter ? shooter.color : "#fff",
              tick: room.tick,
            };
            room.killFeed.unshift(killMsg);
            if (room.killFeed.length > 6) room.killFeed.pop();
            io.to(room.id).emit("playerKilled", killMsg);
          }
        } else {
          // Shield absorbed
          io.to(room.id).emit("shieldHit", { targetId: player.id, x: bullet.x, y: bullet.y });
        }
        toDelete.push(bid);
        break;
      }
    }
  }

  for (const bid of toDelete) delete room.bullets[bid];

  // Build leaderboard
  room.leaderboard = Object.values(room.players)
    .map((p) => ({ id: p.id, name: p.name, color: p.color, kills: p.kills, deaths: p.deaths }))
    .sort((a, b) => b.kills - a.kills);

  // Emit state
  io.to(room.id).emit("gameState", {
    players: room.players,
    bullets: room.bullets,
    powerups: room.powerups,
    killFeed: room.killFeed,
    leaderboard: room.leaderboard,
    tick: room.tick,
  });
}

// ─── Socket Handlers ───────────────────────────────────────────────────────────
io.on("connection", (socket) => {
  console.log(`[+] Connected: ${socket.id}`);

  socket.on("joinRoom", ({ roomId, playerName }) => {
    const rid = roomId || "global";
    if (!rooms[rid]) rooms[rid] = createRoom(rid);
    const room = rooms[rid];

    const colorIdx = Object.keys(room.players).length;
    const player = spawnPlayer(socket.id, playerName, colorIdx);
    room.players[socket.id] = player;
    playerRooms[socket.id] = rid;

    socket.join(rid);
    socket.emit("joined", {
      playerId: socket.id,
      roomId: rid,
      obstacles: OBSTACLE_LAYOUT,
      arenaWidth: ARENA_WIDTH,
      arenaHeight: ARENA_HEIGHT,
      player,
    });

    io.to(rid).emit("playerJoined", { id: socket.id, name: player.name, color: player.color });

    if (!room.started) {
      room.started = true;
      room.interval = setInterval(() => tickRoom(room), TICK_MS);
      console.log(`[>] Room ${rid} started`);
    }
  });

  socket.on("input", ({ keys, angle, firing }) => {
    const rid = playerRooms[socket.id];
    if (!rid || !rooms[rid]) return;
    const player = rooms[rid].players[socket.id];
    if (!player) return;
    if (keys) player.keys = keys;
    if (typeof angle === "number") player.angle = angle;
    if (typeof firing === "boolean") player.firing = firing;
  });

  socket.on("disconnect", () => {
    const rid = playerRooms[socket.id];
    if (rid && rooms[rid]) {
      const room = rooms[rid];
      const player = room.players[socket.id];
      delete room.players[socket.id];
      delete playerRooms[socket.id];
      io.to(rid).emit("playerLeft", { id: socket.id, name: player?.name });

      if (Object.keys(room.players).length === 0) {
        clearInterval(room.interval);
        delete rooms[rid];
        console.log(`[x] Room ${rid} closed`);
      }
    }
    console.log(`[-] Disconnected: ${socket.id}`);
  });
});

app.get("/health", (_, res) => res.json({ status: "ok", rooms: Object.keys(rooms).length }));

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => console.log(`Arena server running on :${PORT}`));
