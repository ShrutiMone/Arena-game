import React, { useMemo } from 'react';
import './HUD.css';

export default function HUD({ gameData, gameState, notifications }) {
  const { playerId } = gameData || {};
  const me = gameState?.players?.[playerId];
  const leaderboard = gameState?.leaderboard || [];
  const killFeed = gameState?.killFeed || [];
  const tick = gameState?.tick || 0;

  const myRank = useMemo(() => {
    return leaderboard.findIndex(p => p.id === playerId) + 1;
  }, [leaderboard, playerId]);

  return (
    <div className="hud">
      {/* TOP LEFT - player status */}
      {me && (
        <div className="hud-panel status-panel">
          <div className="status-name" style={{ color: me.color }}>
            <span className="status-dot" style={{ background: me.color }} />
            {me.name}
          </div>
          <div className="status-bars">
            <div className="bar-row">
              <span className="bar-label">HP</span>
              <div className="bar-track">
                <div
                  className="bar-fill hp"
                  style={{
                    width: `${me.health}%`,
                    background: me.health > 60 ? '#4dffb4' : me.health > 30 ? '#ffe600' : '#ff4d6d',
                  }}
                />
              </div>
              <span className="bar-val">{Math.ceil(me.health)}</span>
            </div>
            {me.shield > 0 && (
              <div className="bar-row">
                <span className="bar-label">🛡</span>
                <div className="bar-track">
                  <div className="bar-fill shield" style={{ width: `${(me.shield / 300) * 100}%` }} />
                </div>
                <span className="bar-val">{Math.ceil(me.shield / 5)}s</span>
              </div>
            )}
            {me.speedBoost > 0 && (
              <div className="bar-row">
                <span className="bar-label">⚡</span>
                <div className="bar-track">
                  <div className="bar-fill speed" style={{ width: `${(me.speedBoost / 300) * 100}%` }} />
                </div>
                <span className="bar-val">{Math.ceil(me.speedBoost / 60)}s</span>
              </div>
            )}
          </div>
          <div className="kd-row">
            <div className="kd-stat"><span className="kd-val" style={{ color: '#4dffb4' }}>{me.kills}</span><span className="kd-label">KILLS</span></div>
            <div className="kd-divider" />
            <div className="kd-stat"><span className="kd-val" style={{ color: '#ff4d6d' }}>{me.deaths}</span><span className="kd-label">DEATHS</span></div>
            <div className="kd-divider" />
            <div className="kd-stat"><span className="kd-val" style={{ color: '#ffe600' }}>#{myRank}</span><span className="kd-label">RANK</span></div>
          </div>
        </div>
      )}

      {/* TOP RIGHT - leaderboard */}
      <div className="hud-panel leaderboard-panel">
        <div className="panel-title">◈ LEADERBOARD</div>
        {leaderboard.slice(0, 8).map((p, i) => (
          <div key={p.id} className={`lb-row ${p.id === playerId ? 'lb-me' : ''}`}>
            <span className="lb-rank" style={{ color: i === 0 ? '#ffe600' : i === 1 ? '#c0c0c0' : i === 2 ? '#cd7f32' : 'var(--dim)' }}>
              {i === 0 ? '▲' : `${i + 1}`}
            </span>
            <span className="lb-dot" style={{ background: p.color }} />
            <span className="lb-name">{p.name}</span>
            <span className="lb-kills" style={{ color: '#4dffb4' }}>{p.kills}K</span>
            <span className="lb-deaths" style={{ color: '#ff4d6d' }}>{p.deaths}D</span>
          </div>
        ))}
      </div>

      {/* BOTTOM RIGHT - kill feed */}
      {killFeed.length > 0 && (
        <div className="hud-panel killfeed-panel">
          {killFeed.map((k, i) => (
            <div key={i} className="kf-row" style={{ opacity: 1 - i * 0.15 }}>
              <span className="kf-killer" style={{ color: k.killerColor }}>{k.killer}</span>
              <span className="kf-icon">⊗</span>
              <span className="kf-victim">{k.victim}</span>
            </div>
          ))}
        </div>
      )}

      {/* TOP CENTER - notifications */}
      <div className="notifications">
        {notifications.map(n => (
          <div key={n.id} className="notif" style={{ borderColor: n.color, color: n.color }}>
            {n.msg}
          </div>
        ))}
      </div>

      {/* BOTTOM LEFT - tick / info */}
      <div className="hud-panel tick-panel">
        <span className="tick-label">TICK</span>
        <span className="tick-val">{tick.toLocaleString()}</span>
        <span className="tick-label" style={{ marginLeft: 12 }}>PLAYERS</span>
        <span className="tick-val">{Object.keys(gameState?.players || {}).length}</span>
      </div>

      {/* Crosshair overlay */}
      <div className="crosshair">
        <div className="ch-h" />
        <div className="ch-v" />
        <div className="ch-center" />
      </div>

      {/* Dead overlay */}
      {me && !me.alive && (
        <div className="dead-overlay">
          <div className="dead-msg">
            <span className="dead-skull">💀</span>
            <span className="dead-text">ELIMINATED</span>
            <span className="dead-sub">RESPAWNING...</span>
          </div>
        </div>
      )}
    </div>
  );
}
