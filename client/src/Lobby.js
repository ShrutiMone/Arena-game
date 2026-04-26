import React, { useState } from 'react';
import './Lobby.css';

export default function Lobby({ onJoin }) {
  const [name, setName] = useState('');
  const [room, setRoom] = useState('');

  const join = () => {
    const n = name.trim() || `Ghost${Math.floor(Math.random() * 9999)}`;
    onJoin(n, room.trim() || 'global');
  };

  return (
    <div className="lobby">
      <div className="lobby-bg-rings">
        {[...Array(5)].map((_, i) => <div key={i} className="ring" style={{ '--i': i }} />)}
      </div>

      <div className="lobby-card">
        <div className="lobby-title">
          <span className="title-line">◈ ARENA ◈</span>
          <span className="subtitle">DISTRIBUTED MULTIPLAYER COMBAT</span>
        </div>

        <div className="lobby-stats">
          <div className="stat"><span className="stat-val">∞</span><span className="stat-label">Players Online</span></div>
          <div className="stat"><span className="stat-val">60</span><span className="stat-label">Tick Rate Hz</span></div>
          <div className="stat"><span className="stat-val">Real-time</span><span className="stat-label">Sync Engine</span></div>
        </div>

        <div className="lobby-form">
          <div className="field">
            <label>CALLSIGN</label>
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Enter your name..."
              maxLength={18}
              onKeyDown={e => e.key === 'Enter' && join()}
              autoFocus
            />
          </div>
          <div className="field">
            <label>ROOM ID <span className="dim">(leave blank for global)</span></label>
            <input
              value={room}
              onChange={e => setRoom(e.target.value)}
              placeholder="global"
              maxLength={20}
              onKeyDown={e => e.key === 'Enter' && join()}
            />
          </div>
          <button className="join-btn" onClick={join}>
            <span>ENTER ARENA</span>
            <svg width="20" height="20" viewBox="0 0 20 20"><path d="M4 10h12M11 6l5 4-5 4" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round"/></svg>
          </button>
        </div>

        <div className="controls-hint">
          <div className="hint-row"><kbd>WASD</kbd><span>Move</span></div>
          <div className="hint-row"><kbd>Mouse</kbd><span>Aim</span></div>
          <div className="hint-row"><kbd>LMB</kbd><span>Fire</span></div>
          <div className="hint-row"><kbd>⬟</kbd><span>Collect powerups</span></div>
        </div>
      </div>
    </div>
  );
}
