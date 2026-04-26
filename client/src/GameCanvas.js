import React, { useRef, useEffect, useCallback } from 'react';
import './GameCanvas.css';

const POWERUP_COLORS = {
  health: '#ff4d6d',
  shield: '#4d9fff',
  speed: '#ffe600',
  damage: '#ff6b35',
};

const POWERUP_ICONS = {
  health: '❤',
  shield: '🛡',
  speed: '⚡',
  damage: '💥',
};

export default function GameCanvas({ gameData, gameState, onMouse }) {
  const canvasRef = useRef(null);
  const particlesRef = useRef([]);
  const rafRef = useRef(null);
  const lastStateRef = useRef(null);

  const { obstacles = [], arenaWidth = 1400, arenaHeight = 900, playerId } = gameData || {};

  // Detect hits and spawn particles
  useEffect(() => {
    if (!gameState) return;
    const prev = lastStateRef.current;
    if (prev) {
      for (const [id, player] of Object.entries(gameState.players)) {
        const prevP = prev.players[id];
        if (prevP && player.health < prevP.health) {
          // Spawn damage particles
          const count = 8 + Math.floor((prevP.health - player.health) * 0.5);
          for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 1 + Math.random() * 4;
            particlesRef.current.push({
              x: player.x, y: player.y,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed,
              life: 1, decay: 0.04 + Math.random() * 0.04,
              r: 2 + Math.random() * 4,
              color: player.color,
              type: 'hit',
            });
          }
        }
        if (prevP && !player.alive && prevP.alive) {
          // Death explosion
          for (let i = 0; i < 30; i++) {
            const angle = (i / 30) * Math.PI * 2;
            const speed = 2 + Math.random() * 8;
            particlesRef.current.push({
              x: player.x, y: player.y,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed,
              life: 1, decay: 0.02 + Math.random() * 0.02,
              r: 2 + Math.random() * 6,
              color: player.color,
              type: 'death',
            });
          }
        }
      }
    }
    lastStateRef.current = gameState;
  }, [gameState]);

  // Mouse aim + fire
  const handleMouseMove = useCallback((e) => {
    const canvas = canvasRef.current;
    if (!canvas || !gameState || !playerId) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = arenaWidth / rect.width;
    const scaleY = arenaHeight / rect.height;
    const mx = (e.clientX - rect.left) * scaleX;
    const my = (e.clientY - rect.top) * scaleY;
    const player = gameState.players[playerId];
    if (!player) return;
    const angle = Math.atan2(my - player.y, mx - player.x);
    onMouse(angle, undefined);
  }, [gameState, playerId, arenaWidth, arenaHeight, onMouse]);

  const handleMouseDown = useCallback(() => onMouse(undefined, true), [onMouse]);
  const handleMouseUp = useCallback(() => onMouse(undefined, false), [onMouse]);

  // Render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const render = () => {
      rafRef.current = requestAnimationFrame(render);
      const state = gameState;
      const W = arenaWidth, H = arenaHeight;

      // Clear
      ctx.fillStyle = '#04060d';
      ctx.fillRect(0, 0, W, H);

      // Grid
      ctx.strokeStyle = 'rgba(0,245,255,0.04)';
      ctx.lineWidth = 1;
      for (let x = 0; x < W; x += 40) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
      }
      for (let y = 0; y < H; y += 40) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      }

      // Arena border glow
      const borderGlow = ctx.createLinearGradient(0, 0, W, 0);
      borderGlow.addColorStop(0, 'rgba(0,245,255,0.4)');
      borderGlow.addColorStop(0.5, 'rgba(0,245,255,0.1)');
      borderGlow.addColorStop(1, 'rgba(0,245,255,0.4)');
      ctx.strokeStyle = borderGlow;
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, W - 2, H - 2);

      // Corner brackets
      const bSize = 24;
      ctx.strokeStyle = 'rgba(0,245,255,0.7)';
      ctx.lineWidth = 2;
      [[0,0],[W,0],[0,H],[W,H]].forEach(([cx, cy]) => {
        const sx = cx === 0 ? 1 : -1, sy = cy === 0 ? 1 : -1;
        ctx.beginPath();
        ctx.moveTo(cx + sx * bSize, cy + sy * 1);
        ctx.lineTo(cx + sx * 1, cy + sy * 1);
        ctx.lineTo(cx + sx * 1, cy + sy * bSize);
        ctx.stroke();
      });

      if (!state) {
        // Connecting screen
        ctx.fillStyle = 'rgba(0,245,255,0.6)';
        ctx.font = `14px 'Share Tech Mono'`;
        ctx.textAlign = 'center';
        ctx.fillText('CONNECTING TO ARENA...', W / 2, H / 2);
        return;
      }

      // Obstacles
      for (const obs of obstacles) {
        ctx.save();
        ctx.fillStyle = 'rgba(0,30,60,0.95)';
        ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
        ctx.strokeStyle = 'rgba(0,245,255,0.5)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
        // Inner highlight
        ctx.fillStyle = 'rgba(0,245,255,0.04)';
        ctx.fillRect(obs.x + 2, obs.y + 2, obs.w - 4, obs.h - 4);
        ctx.restore();
      }

      // Powerups
      for (const pu of Object.values(state.powerups || {})) {
        const pulse = Math.sin(pu.pulse) * 0.15;
        const r = pu.radius * (1 + pulse);
        const color = POWERUP_COLORS[pu.type] || '#fff';

        ctx.save();
        ctx.shadowBlur = 20;
        ctx.shadowColor = color;

        // Outer ring
        ctx.beginPath();
        ctx.arc(pu.x, pu.y, r + 6, 0, Math.PI * 2);
        ctx.strokeStyle = color + '44';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Core
        const grad = ctx.createRadialGradient(pu.x, pu.y, 0, pu.x, pu.y, r);
        grad.addColorStop(0, color + 'cc');
        grad.addColorStop(1, color + '22');
        ctx.beginPath();
        ctx.arc(pu.x, pu.y, r, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.font = `${12 + Math.round(pulse * 4)}px serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(POWERUP_ICONS[pu.type] || '?', pu.x, pu.y);
        ctx.restore();
      }

      // Bullets
      for (const bullet of Object.values(state.bullets || {})) {
        ctx.save();
        ctx.shadowBlur = 12;
        ctx.shadowColor = bullet.ownerColor || '#fff';
        const grad = ctx.createRadialGradient(bullet.x, bullet.y, 0, bullet.x, bullet.y, 6);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.4, bullet.ownerColor || '#fff');
        grad.addColorStop(1, 'transparent');
        ctx.beginPath();
        ctx.arc(bullet.x, bullet.y, 6, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.restore();

        // Bullet trail
        ctx.save();
        ctx.strokeStyle = (bullet.ownerColor || '#fff') + '44';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(bullet.x, bullet.y);
        ctx.lineTo(bullet.x - bullet.vx * 5, bullet.y - bullet.vy * 5);
        ctx.stroke();
        ctx.restore();
      }

      // Players
      for (const player of Object.values(state.players || {})) {
        if (!player.alive) continue;
        const isMe = player.id === playerId;
        const { x, y, angle, color, health, shield, speedBoost, trail, name } = player;

        // Motion trail
        if (trail && trail.length > 1) {
          for (let i = 1; i < trail.length; i++) {
            const t = i / trail.length;
            ctx.save();
            ctx.globalAlpha = t * 0.3;
            ctx.beginPath();
            ctx.arc(trail[i].x, trail[i].y, 18 * t, 0, Math.PI * 2);
            ctx.fillStyle = color;
            ctx.fill();
            ctx.restore();
          }
        }

        ctx.save();

        // Shield effect
        if (shield > 0) {
          ctx.shadowBlur = 20;
          ctx.shadowColor = '#4d9fff';
          ctx.beginPath();
          ctx.arc(x, y, 26, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(77,159,255,${Math.min(1, shield / 60) * 0.8})`;
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.shadowBlur = 0;
        }

        // Speed boost aura
        if (speedBoost > 0) {
          ctx.save();
          ctx.globalAlpha = 0.3;
          const aura = ctx.createRadialGradient(x, y, 0, x, y, 30);
          aura.addColorStop(0, '#ffe600');
          aura.addColorStop(1, 'transparent');
          ctx.fillStyle = aura;
          ctx.beginPath();
          ctx.arc(x, y, 30, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Player glow
        ctx.shadowBlur = isMe ? 25 : 15;
        ctx.shadowColor = color;

        // Body
        const bodyGrad = ctx.createRadialGradient(x - 5, y - 5, 0, x, y, 18);
        bodyGrad.addColorStop(0, '#ffffff');
        bodyGrad.addColorStop(0.3, color);
        bodyGrad.addColorStop(1, color + '88');
        ctx.beginPath();
        ctx.arc(x, y, 18, 0, Math.PI * 2);
        ctx.fillStyle = bodyGrad;
        ctx.fill();

        // Me indicator ring
        if (isMe) {
          ctx.beginPath();
          ctx.arc(x, y, 22, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(255,255,255,0.4)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([4, 4]);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        ctx.shadowBlur = 0;

        // Barrel
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);
        ctx.fillStyle = color;
        ctx.shadowBlur = 8;
        ctx.shadowColor = color;
        ctx.fillRect(14, -4, 14, 8);
        ctx.shadowBlur = 0;
        ctx.restore();

        // Health bar
        const barW = 40, barH = 5, barX = x - barW / 2, barY = y - 30;
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(barX - 1, barY - 1, barW + 2, barH + 2);
        const hpRatio = health / 100;
        const hpColor = hpRatio > 0.6 ? '#4dffb4' : hpRatio > 0.3 ? '#ffe600' : '#ff4d6d';
        ctx.fillStyle = hpColor;
        ctx.fillRect(barX, barY, barW * hpRatio, barH);

        // Name
        ctx.fillStyle = isMe ? '#ffffff' : 'rgba(200,230,255,0.85)';
        ctx.font = `bold ${isMe ? 12 : 11}px 'Share Tech Mono'`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(name, x, y - 40);

        ctx.restore();
      }

      // Dead player markers
      for (const player of Object.values(state.players || {})) {
        if (player.alive) continue;
        ctx.save();
        ctx.globalAlpha = 0.4;
        ctx.font = '20px serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('💀', player.x, player.y);
        ctx.restore();
      }

      // Particles
      particlesRef.current = particlesRef.current.filter(p => p.life > 0);
      for (const p of particlesRef.current) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.1;
        p.vx *= 0.95;
        p.life -= p.decay;

        ctx.save();
        ctx.globalAlpha = p.life;
        ctx.shadowBlur = 6;
        ctx.shadowColor = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * p.life, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();
        ctx.restore();
      }
    };

    rafRef.current = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafRef.current);
  }, [gameState, obstacles, arenaWidth, arenaHeight, playerId]);

  return (
    <canvas
      ref={canvasRef}
      width={arenaWidth}
      height={arenaHeight}
      className="game-canvas"
      onMouseMove={handleMouseMove}
      onMouseDown={handleMouseDown}
      onMouseUp={handleMouseUp}
      onContextMenu={e => e.preventDefault()}
    />
  );
}
