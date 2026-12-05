// Connection manager shared by phones and the TV.
// Rules that fix the "stuck on a question" bug:
//  1. The server's latest state is the only truth. We never keep local game state.
//  2. Every action waits for a confirmation; no confirmation in 2.5 s -> retry (same id, so no double answers).
//  3. Any drop (screen lock, Wi-Fi blip, app switch) -> reconnect + "hello" -> full fresh state.
//  4. A watchdog forces a reconnect if the server goes quiet.
import { io } from 'socket.io-client';

let seq = 0;
const newId = () => Date.now().toString(36) + '-' + (++seq) + '-' + Math.random().toString(36).slice(2, 6);

export function createConnection(opts) {
  const onState = opts.onState, onStatus = opts.onStatus || function () {}, onLost = opts.onLost || function () {};
  const onOutdated = opts.onOutdated || function () {};
  let gotVersion = false, versionTimer = null;
  const socket = io({ transports: ['polling', 'websocket'], reconnectionDelay: 400, reconnectionDelayMax: 2000, timeout: 8000 });
  let identity = null;
  let last = null;
  let offset = 0;
  let status = 'connecting';
  let lastHeard = Date.now();
  let pendingActs = 0;

  function setStatus(s) { if (s !== status) { status = s; onStatus(s); } }
  function accept(state) {
    if (!state) return;
    lastHeard = Date.now();
    if (last && state.now < last.now) return; // older than what we already show
    offset = state.now - Date.now();
    last = state;
    onState(state);
  }
  function call(ev, msg, timeout) {
    return new Promise(function (resolve, reject) {
      socket.timeout(timeout || 4000).emit(ev, msg, function (err, r) { if (err) reject(err); else resolve(r); });
    });
  }
  function waitConnected(ms) {
    if (socket.connected) return Promise.resolve(true);
    return new Promise(function (resolve) {
      const done = function () { clearTimeout(timer); socket.off('connect', done); resolve(socket.connected); };
      const timer = setTimeout(done, ms);
      socket.on('connect', done);
    });
  }
  function forceReconnect() {
    setStatus('connecting');
    socket.disconnect();
    setTimeout(function () { socket.connect(); }, 150);
  }

  socket.on('state', accept);
  socket.on('kicked', function () { identity = null; onLost('kicked'); });
  // Page and server must be the same build. An old server (no 'version' message, or an older id)
  // means it wasn't restarted/redeployed; an older page means the browser needs a reload.
  socket.on('version', function (v) {
    gotVersion = true; clearTimeout(versionTimer);
    if (typeof __BUILD__ === 'undefined' || !v || v === '0' || v === __BUILD__) return;
    onOutdated(Number(v) > Number(__BUILD__) ? 'page' : 'server');
  });
  socket.on('connect', function () {
    lastHeard = Date.now();
    if (!gotVersion) { clearTimeout(versionTimer); versionTimer = setTimeout(function () { if (!gotVersion && socket.connected) onOutdated('server'); }, 4000); }
    if (!identity) { setStatus('online'); return; }
    call('hello', identity, 5000).then(function (r) {
      if (r && r.ok) { setStatus('online'); accept(r.state); } else { setStatus('online'); onLost(r ? r.err : 'unknown'); }
    }).catch(function () { forceReconnect(); });
  });
  socket.on('disconnect', function () { setStatus('connecting'); });
  let lastError = '';
  socket.on('connect_error', function (e) { lastError = (e && (e.message || e.type)) || 'error'; });

  // Works out WHY we can't connect, so the page can say something useful:
  //  'static'  -> this address serves the pages but no game server (static hosting, or the Vite dev server alone)
  //  'blocked' -> the game server answers, but the live connection is blocked (VPN, proxy, firewall)
  //  'down'    -> nothing answers at all
  function diagnose() {
    return new Promise(function (resolve) {
      if (socket.connected) return resolve({ kind: 'ok' });
      const x = new XMLHttpRequest();
      x.open('GET', '/healthz?' + Date.now());
      x.timeout = 6000;
      x.onload = function () {
        if (x.status === 200 && String(x.responseText).trim() === 'ok') resolve({ kind: 'blocked', err: lastError });
        else resolve({ kind: 'static', err: 'HTTP ' + x.status });
      };
      x.onerror = x.ontimeout = function () { resolve({ kind: 'down', err: lastError }); };
      x.send();
    });
  }
  socket.io.on('reconnect_attempt', function () { setStatus('connecting'); });
  socket.io.on('ping', function () { lastHeard = Date.now(); });

  // Watchdog: the server pings every 6 s. 14 s of silence while visible means a dead connection.
  setInterval(function () {
    if (document.visibilityState === 'hidden') return;
    if (socket.connected && Date.now() - lastHeard > 14000) forceReconnect();
  }, 3000);

  function resync() {
    if (!socket.connected) { socket.connect(); return; }
    if (!identity) return;
    call('sync', {}, 4000).then(function (r) { if (r && r.ok) accept(r.state); else if (r && r.err === 'no_room') forceReconnect(); }).catch(forceReconnect);
  }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') resync(); });
  window.addEventListener('pageshow', function (e) { if (e.persisted) resync(); }); // iOS back/forward cache
  window.addEventListener('online', resync);
  window.addEventListener('offline', function () { setStatus('connecting'); });
  window.addEventListener('focus', resync);

  async function act(msg) {
    const payload = Object.assign({ aid: newId() }, msg);
    pendingActs++;
    try {
      for (let attempt = 0; attempt < 5; attempt++) {
        if (!socket.connected) { setStatus('connecting'); await waitConnected(6000); }
        try {
          const r = await call('act', payload, 2500);
          if (r && r.state) accept(r.state);
          if (status === 'slow') setStatus('online');
          return r || { ok: false };
        } catch (e) {
          setStatus('slow');
          if (attempt === 2) forceReconnect();
        }
      }
      return { ok: false, err: 'timeout' };
    } finally { pendingActs--; }
  }

  return {
    socket: socket,
    diagnose: diagnose,
    act: act,
    call: async function (ev, msg) { await waitConnected(8000); return call(ev, msg, 6000); },
    setIdentity: function (id) { identity = id; },
    getIdentity: function () { return identity; },
    serverNow: function () { return Date.now() + offset; },
    accept: accept,
    get status() { return status; },
    get busy() { return pendingActs > 0; },
  };
}

// Small storage wrapper: private mode and some in-app browsers throw on localStorage.
export const store = {
  get: function (k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
  set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } },
  del: function (k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } },
};

// Keep the screen awake during a game (Android Chrome, iOS 16.4+). Silently does nothing elsewhere.
let lock = null;
export function keepAwake() {
  try {
    if (!('wakeLock' in navigator) || lock) return;
    navigator.wakeLock.request('screen').then(function (l) { lock = l; l.addEventListener('release', function () { lock = null; }); }).catch(function () {});
  } catch (e) { /* ignore */ }
}
document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') { lock = null; keepAwake(); } });

export function emoji(ch, cls) {
  const cps = Array.from(ch).map(function (c) { return c.codePointAt(0).toString(16); });
  const name = (cps.indexOf('200d') >= 0 ? cps : cps.filter(function (c) { return c !== 'fe0f'; })).join('-');
  return '<img class="emo ' + (cls || '') + '" src="/emoji/' + name + '.svg" alt="' + ch + '" draggable="false">';
}
export function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
}
// Load JSON with XHR (works on very old browsers without fetch).
const jsonCache = {};
export function loadJSON(url) {
  if (!jsonCache[url]) {
    jsonCache[url] = new Promise(function (resolve, reject) {
      const x = new XMLHttpRequest();
      x.open('GET', url);
      x.onload = function () { try { resolve(JSON.parse(x.responseText)); } catch (e) { reject(e); } };
      x.onerror = function () { delete jsonCache[url]; reject(new Error('load ' + url)); };
      x.send();
    });
  }
  return jsonCache[url];
}
