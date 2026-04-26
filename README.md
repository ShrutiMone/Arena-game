# ◈ ARENA — Distributed Multiplayer Combat Game

A real-time multiplayer top-down arena shooter built with **Node.js**, **React**, and **Socket.io**.

## Quick Start

```bash
# 1. Install dependencies
cd server && npm install
cd ../client && npm install

# 2. Start the game server (terminal 1)
cd server && npm run dev

# 3. Start the React client (terminal 2)
cd client && npm start

# 4. Open multiple tabs at http://localhost:3000
```

To play in private rooms, add a Room ID in the lobby. Players in the same room compete together.

## Architecture

```
Browser Tab 1 ──→ ─────────────────────────────────────────────────
                  │         NODE.JS SERVER (port 3001)             │
Browser Tab 2 ──→ │   Socket.io ──→ Game Loop (60 Hz setInterval)  │
                  │   Physics Engine (collision, bullets, spawns)   │
Browser Tab 3 ──→ │   Room Manager (isolated game state per room)   │
                  └────────────────────────────────────────────────┘
                            ↕ Socket.io Events
                  ┌────────────────────────────────────────────────┐
                  │         REACT CLIENT                           │
                  │  GameCanvas.js — Canvas 2D renderer (RAF loop) │
                  │  HUD.js       — Overlay (HP, leaderboard, etc) │
                  │  App.js       — Socket glue + input polling    │
                  └────────────────────────────────────────────────┘
```

## Game Features

| Feature | Details |
|---|---|
| Tick rate | 60 Hz authoritative server loop |
| Physics | AABB + circle collision, obstacle resolution |
| Weapons | Auto-fire with cooldown, bullet lifetime |
| Powerups | Health ❤ / Shield 🛡 / Speed ⚡ — randomised spawns |
| Respawn | 3-second respawn timer after death |
| Regen | Passive HP regeneration after 3s without damage |
| Effects | Particle explosions, motion trails, glow rendering |
| Rooms | Isolated rooms via any custom Room ID |
| Leaderboard | Live kill/death ranking |

## Controls

| Input | Action |
|---|---|
| `WASD` or Arrow Keys | Move |
| Mouse | Aim |
| Left Mouse Button | Fire |
| Walk over powerup | Collect |

## Screen Recording

```bash
chmod +x record-arena.sh

# Record full screen
./record-arena.sh

# Auto-detect and record only the game window
./record-arena.sh --window

# Record specific pixel region
./record-arena.sh --region 1400x900+260+90

# Highlight reel at 2× speed, 30fps
./record-arena.sh --highlight --fps 30

# High quality, no audio
./record-arena.sh --crf 15 --no-audio
```

Recordings saved to `~/arena-recordings/`.

## Server Environment Variables

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3001` | Server port |

## Client Environment Variables (`.env` in `/client`)

| Variable | Default | Description |
|---|---|---|
| `REACT_APP_SERVER_URL` | `http://localhost:3001` | Server URL |
