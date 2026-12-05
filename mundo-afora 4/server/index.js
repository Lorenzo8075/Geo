// Mundo Afora server: serves the TV + phone pages and runs every room over Socket.IO.
// Socket.IO starts on HTTP long-polling and upgrades to WebSocket when the network allows,
// so phones on strict Wi-Fi or carrier networks still connect.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import compression from 'compression';
import { Server } from 'socket.io';
import QRCode from 'qrcode';
import { Room } from './game.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(here, '..', 'dist');
const PORT = process.env.PORT || 3000;
const PUBLIC_URL = process.env.PUBLIC_URL || ''; // e.g. https://mundoafora.fly.dev
// Build id of the pages this server process started with (see vite.config.js).
let BUILD = '0';
try { BUILD = JSON.parse(fs.readFileSync(path.join(dist, 'version.json'), 'utf8')).build; } catch { /* dev */ }

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', true);
app.use(compression());
app.get('/healthz', (req, res) => res.send('ok'));

const baseUrl = (req) => PUBLIC_URL || `${req.protocol}://${req.get('host')}`;
app.get('/qr/:code.svg', async (req, res) => {
  const code = String(req.params.code).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
  const svg = await QRCode.toString(`${baseUrl(req)}/?r=${code}`, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#14213d', light: '#ffffff' } });
  res.type('image/svg+xml').set('Cache-Control', 'public, max-age=3600').send(svg);
});

app.use(express.static(dist, {
  index: false,
  setHeaders(res, file) {
    if (file.includes(`${path.sep}assets${path.sep}`)) res.set('Cache-Control', 'public, max-age=31536000, immutable');
    else if (/\.(json|svg|woff2)$/.test(file)) res.set('Cache-Control', 'public, max-age=86400');
  },
}));
const page = (file) => (req, res) => res.set('Cache-Control', 'no-cache').sendFile(path.join(dist, file));
app.get('/tv', page('tv.html'));
app.get('/', page('index.html'));
// Short links: /BCDF opens the phone page with the room code filled in.
app.get(/^\/([A-Za-z]{4})\/?$/, (req, res) => res.redirect(`/?r=${req.params[0].toUpperCase()}`));

const server = http.createServer(app);
const io = new Server(server, {
  pingInterval: 6000,
  pingTimeout: 5000,
  maxHttpBufferSize: 1e5,
  serveClient: false,
});

// ---------- rooms ----------
const rooms = new Map();
const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ'; // consonants only: no accidental words
function newCode() {
  for (let i = 0; i < 1000; i++) {
    let c = '';
    for (let k = 0; k < 4; k++) c += LETTERS[Math.floor(Math.random() * LETTERS.length)];
    if (!rooms.has(c)) return c;
  }
  throw new Error('no codes left');
}
const pending = new Set();
function scheduleBroadcast(room) {
  if (pending.has(room)) return;
  pending.add(room);
  setTimeout(() => { pending.delete(room); broadcast(room); }, 30);
}
function broadcast(room) {
  if (!rooms.has(room.code)) return;
  const sockets = io.sockets.adapter.rooms.get(room.code);
  if (!sockets) return;
  let tv = null;
  for (const sid of sockets) {
    const s = io.sockets.sockets.get(sid);
    if (!s || !s.data.role) continue;
    s.emit('state', viewFor(room, s, () => (tv = tv || room.tvView())));
  }
}
function viewFor(room, s, tvView) {
  const { role, who } = s.data;
  if (role === 'tv') return tvView();
  if (role === 'player') return room.players.has(who.id) ? room.playerView(who) : { role: 'gone' };
  return room.audienceView(who);
}
function bind(socket, room, role, who) {
  unbind(socket);
  socket.data = { code: room.code, role, who, acts: new Map(), rate: [] };
  socket.join(room.code);
  if (role === 'tv') room.tvConnected++;
  else { who.sockets.add(socket); who.connected = true; }
  room.presenceChanged();
  room.touch();
}
function unbind(socket) {
  const d = socket.data;
  if (!d || !d.code) return;
  const room = rooms.get(d.code);
  socket.leave(d.code);
  socket.data = {};
  if (!room) return;
  if (d.role === 'tv') room.tvConnected = Math.max(0, room.tvConnected - 1);
  else if (d.who) { d.who.sockets.delete(socket); d.who.connected = d.who.sockets.size > 0; }
  room.presenceChanged();
  room.touch();
}
const reply = (ack, v) => { if (typeof ack === 'function') ack(v); };

io.on('connection', (socket) => {
  socket.emit('version', BUILD);
  socket.data = {};

  // A room with no TV: the phone that creates it is the first player (and VIP).
  socket.on('createSolo', (msg, ack) => {
    const room = new Room(newCode(), scheduleBroadcast, { noTv: true });
    msg = msg || {};
    room.settings.tvLang = ['en', 'pt', 'es'].includes(msg.lang) ? msg.lang : 'pt';
    rooms.set(room.code, room);
    const r = room.addPlayer(msg);
    const found = room.findByToken(r.token);
    bind(socket, room, found.role, found.who);
    reply(ack, { ok: true, code: room.code, token: r.token, role: r.role, state: viewFor(room, socket, () => room.tvView()) });
  });

  socket.on('create', (msg, ack) => {
    const room = new Room(newCode(), scheduleBroadcast);
    if (msg && msg.lang) room.settings.tvLang = ['en', 'pt', 'es'].includes(msg.lang) ? msg.lang : 'pt';
    rooms.set(room.code, room);
    bind(socket, room, 'tv', null);
    reply(ack, { ok: true, code: room.code, token: room.hostToken, state: room.tvView() });
  });

  // Re-attach after a reload or a dropped connection.
  socket.on('hello', (msg, ack) => {
    const room = rooms.get(String((msg && msg.code) || '').toUpperCase());
    if (!room) return reply(ack, { ok: false, err: 'no_room' });
    if (msg.role === 'tv') {
      if (msg.token !== room.hostToken) return reply(ack, { ok: false, err: 'bad_token' });
      bind(socket, room, 'tv', null);
      return reply(ack, { ok: true, role: 'tv', state: room.tvView() });
    }
    const found = room.findByToken(msg.token);
    if (!found) return reply(ack, { ok: false, err: 'no_token' });
    bind(socket, room, found.role, found.who);
    reply(ack, { ok: true, role: found.role, state: viewFor(room, socket, () => room.tvView()) });
  });

  socket.on('peek', (msg, ack) => {
    const room = rooms.get(String((msg && msg.code) || '').toUpperCase());
    if (!room) return reply(ack, { ok: false, err: 'no_room' });
    const used = [...room.players.values()].map((p) => p.avatar);
    reply(ack, { ok: true, full: room.players.size >= 8, inGame: room.phase !== 'lobby', usedAvatars: used, tvLang: room.settings.tvLang });
  });

  socket.on('join', (msg, ack) => {
    const room = rooms.get(String((msg && msg.code) || '').toUpperCase());
    if (!room) return reply(ack, { ok: false, err: 'no_room' });
    const r = room.addPlayer(msg || {});
    const found = room.findByToken(r.token);
    bind(socket, room, found.role, found.who);
    reply(ack, { ok: true, token: r.token, role: r.role, state: viewFor(room, socket, () => room.tvView()) });
  });

  socket.on('act', (msg, ack) => {
    const d = socket.data;
    const room = d && rooms.get(d.code);
    if (!room) return reply(ack, { ok: false, err: 'no_room' });
    // Simple flood protection.
    const t = Date.now();
    d.rate = d.rate.filter((x) => t - x < 1000);
    if (d.rate.length > 25) return reply(ack, { ok: false, err: 'slow_down' });
    d.rate.push(t);
    // Retries carry the same action id; answer them with the first result.
    if (msg && msg.aid && d.acts.has(msg.aid)) return reply(ack, d.acts.get(msg.aid));
    let result;
    try { result = room.act(d.role, d.who, msg || {}); } catch (e) { console.error(e); result = { ok: false, err: 'server' }; }
    if (msg && msg.aid) { d.acts.set(msg.aid, result); if (d.acts.size > 60) d.acts.delete(d.acts.keys().next().value); }
    reply(ack, { ...result, state: viewFor(room, socket, () => room.tvView()) });
  });

  socket.on('sync', (msg, ack) => {
    const d = socket.data;
    const room = d && rooms.get(d.code);
    if (!room) return reply(ack, { ok: false, err: 'no_room' });
    reply(ack, { ok: true, state: viewFor(room, socket, () => room.tvView()) });
  });

  socket.on('leave', (msg, ack) => {
    const d = socket.data;
    const room = d && rooms.get(d.code);
    if (room && d.role === 'player' && room.phase === 'lobby') room.players.delete(d.who.id);
    if (room && d.role === 'audience') room.audience.delete(d.who.id);
    unbind(socket);
    if (room) room.touch();
    reply(ack, { ok: true });
  });

  socket.on('disconnect', () => unbind(socket));
});

setInterval(() => {
  for (const room of rooms.values()) {
    try { room.tick(); } catch (e) { console.error('tick', e); }
  }
}, 200);
// Rooms are deleted after 3 idle hours, or 30 minutes with nobody connected. Nothing is stored on disk.
setInterval(() => {
  const t = Date.now();
  for (const [code, room] of rooms) {
    const anyone = room.tvConnected || [...room.players.values(), ...room.audience.values()].some((p) => p.connected);
    if (t - room.lastActivity > 3 * 3600e3 || (!anyone && t - room.lastActivity > 30 * 60e3)) rooms.delete(code);
  }
}, 60e3);

server.listen(PORT, () => console.log(`Mundo Afora on http://localhost:${PORT}  (TV: /tv)`));
