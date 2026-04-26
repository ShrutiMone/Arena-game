import React, { useState, useEffect, useRef, useCallback } from 'react';
import { io } from 'socket.io-client';
import GameCanvas from './GameCanvas';
import Lobby from './Lobby';
import HUD from './HUD';
import './App.css';

const SERVER_URL = process.env.REACT_APP_SERVER_URL || 'http://localhost:3001';

export default function App() {
  const [phase, setPhase] = useState('lobby'); // lobby | game
  const [gameData, setGameData] = useState(null); // { playerId, roomId, obstacles, arenaWidth, arenaHeight }
  const [gameState, setGameState] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const socketRef = useRef(null);
  const keysRef = useRef({ up: false, down: false, left: false, right: false });
  const mouseRef = useRef({ angle: 0, firing: false });

  // Push a HUD notification
  const notify = useCallback((msg, color = '#00f5ff') => {
    const id = Date.now() + Math.random();
    setNotifications(n => [{ id, msg, color }, ...n].slice(0, 6));
    setTimeout(() => setNotifications(n => n.filter(x => x.id !== id)), 3200);
  }, []);

  const connect = useCallback((playerName, roomId) => {
    if (socketRef.current) socketRef.current.disconnect();
    const socket = io(SERVER_URL, { transports: ['websocket'] });
    socketRef.current = socket;

    socket.on('connect', () => {
      socket.emit('joinRoom', { roomId: roomId || 'global', playerName });
    });

    socket.on('joined', (data) => {
      setGameData(data);
      setPhase('game');
    });

    socket.on('gameState', (state) => {
      setGameState(state);
    });

    socket.on('playerKilled', ({ killer, victim, killerColor }) => {
      notify(`${killer} eliminated ${victim}`, killerColor);
    });

    socket.on('powerupCollected', ({ type }) => {
      const msgs = { health: '❤ HEALTH RESTORED', shield: '🛡 SHIELD ACTIVE', speed: '⚡ SPEED BOOST', damage: '💥 DAMAGE UP' };
      notify(msgs[type] || type, '#ffe600');
    });

    socket.on('playerJoined', ({ name }) => notify(`${name} joined the arena`));
    socket.on('playerLeft', ({ name }) => notify(`${name} left`, '#ff003c'));
    socket.on('disconnect', () => notify('Disconnected from server', '#ff003c'));
  }, [notify]);

  // Send inputs at 60hz
  useEffect(() => {
    if (phase !== 'game' || !socketRef.current) return;
    const interval = setInterval(() => {
      socketRef.current?.emit('input', {
        keys: keysRef.current,
        angle: mouseRef.current.angle,
        firing: mouseRef.current.firing,
      });
    }, 16);
    return () => clearInterval(interval);
  }, [phase]);

  // Keyboard
  useEffect(() => {
    if (phase !== 'game') return;
    const keyMap = {
      ArrowUp: 'up', w: 'up', W: 'up',
      ArrowDown: 'down', s: 'down', S: 'down',
      ArrowLeft: 'left', a: 'left', A: 'left',
      ArrowRight: 'right', d: 'right', D: 'right',
    };
    const down = e => { if (keyMap[e.key]) { e.preventDefault(); keysRef.current[keyMap[e.key]] = true; } };
    const up = e => { if (keyMap[e.key]) keysRef.current[keyMap[e.key]] = false; };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  }, [phase]);

  const handleCanvasMouse = useCallback((angle, firing) => {
    if (typeof angle === 'number') mouseRef.current.angle = angle;
    if (typeof firing === 'boolean') mouseRef.current.firing = firing;
  }, []);

  return (
    <div className="app-root">
      {phase === 'lobby' && <Lobby onJoin={connect} />}
      {phase === 'game' && gameData && (
        <div className="game-wrapper">
          <GameCanvas
            gameData={gameData}
            gameState={gameState}
            onMouse={handleCanvasMouse}
          />
          <HUD
            gameData={gameData}
            gameState={gameState}
            notifications={notifications}
          />
        </div>
      )}
    </div>
  );
}
