// TV (big screen). Shows the shared game; all input happens on phones.
import { createConnection, store, emoji, esc } from '../shared/net.js';
import { makeT, LANG_LABELS, GAME_NAME } from '../shared/strings.js';
import { loadMap, ShowMap, pinMarkup } from '../shared/map.js';
import { Globe } from './globe.js';
import { initAudio, sfx, music, setMuted, isMuted, audioReady } from './audio.js';
import './tv.css';

const root = document.getElementById('tv');
let S = null, lang = store.get('ma:tvlang') || 'pt', key = '';
const t = makeT(function () { return lang; });
let globe = null, smap = null, timers = [], raf = null, lastBeep = -1;
let prevPlayers = {};

function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
function clearScene() {
  timers.forEach(clearTimeout); timers = [];
  cancelAnimationFrame(raf);
  if (globe) { globe.destroy(); globe = null; }
  smap = null;
}
const host = location.host;
const LOCALE = { pt: 'pt-BR', en: 'en-US', es: 'es' };
function fmt(n) { try { return Number(n).toLocaleString(LOCALE[lang]); } catch (e) { return String(n); } }

// ---------------- connection ----------------
const conn = createConnection({
  onState: function (s) { const prev = S; S = s; lang = s.lang || lang; render(prev); },
  onStatus: function (st) { const el = document.getElementById('net'); if (el) el.className = 'net net-' + st; },
  onLost: function () { store.del('ma:tv'); S = null; key = ''; home(); },
  onOutdated: function (kind) {
    let el = document.getElementById('outdated');
    if (!el) { el = document.createElement('button'); el.id = 'outdated'; el.className = 'outdated'; document.body.appendChild(el); }
    el.textContent = t(kind === 'page' ? 'outdatedPage' : 'outdatedServer');
    el.onclick = function () { location.reload(); };
  },
});

setTimeout(function () {
  if (conn.socket.connected) return;
  conn.diagnose().then(function (d) {
    if (d.kind === 'ok' || conn.socket.connected) return;
    let el = document.getElementById('outdated');
    if (!el) { el = document.createElement('button'); el.id = 'outdated'; el.className = 'outdated'; document.body.appendChild(el); }
    el.textContent = d.kind === 'static' ? t('diagStatic', { host: location.host }) : d.kind === 'blocked' ? t('diagBlocked', { err: d.err || '?' }) : t('diagDown', { host: location.host });
    el.onclick = function () { location.reload(); };
  });
}, 6000);
(function boot() {
  const saved = store.get('ma:tv');
  if (saved && Date.now() - saved.t < 8 * 3600e3) {
    conn.setIdentity({ code: saved.code, token: saved.token, role: 'tv' });
    root.innerHTML = '<div class="home"><canvas class="globe"></canvas></div>';
    globe = new Globe(root.querySelector('canvas'));
    conn.call('hello', { code: saved.code, token: saved.token, role: 'tv' }).then(function (r) {
      if (r && r.ok) conn.accept(r.state); else { store.del('ma:tv'); home(); }
    }).catch(function () { /* the connect handler retries */ });
  } else home();
})();

function home() {
  clearScene(); key = 'home';
  root.innerHTML = '<div class="home"><div class="home-globe"><canvas class="globe"></canvas></div><h1 class="title">' + GAME_NAME + '</h1><p class="tag">' + t('tagline') + '</p>' +
    '<div class="chips">' + ['pt', 'en', 'es'].map(function (l) { return '<button class="chip' + (l === lang ? ' on' : '') + '" data-homelang="' + l + '">' + LANG_LABELS[l] + '</button>'; }).join('') + '</div>' +
    '<button class="cta" data-act="create">' + emoji('✈️') + ' ' + t('createGame') + '</button></div>' + controls();
  globe = new Globe(root.querySelector('canvas'));
}
function createGame() {
  initAudio();
  conn.call('create', { lang: lang }).then(function (r) {
    if (!r || !r.ok) return;
    store.set('ma:tv', { code: r.code, token: r.token, t: Date.now() });
    conn.setIdentity({ code: r.code, token: r.token, role: 'tv' });
    key = '';
    conn.accept(r.state);
  });
}

// ---------------- render loop ----------------
function sceneKey(s) { return [s.phase, s.round, s.question ? s.question.id : '', lang].join('|'); }
function render(prev) {
  if (!S) return;
  const k = sceneKey(S);
  if (k !== key) {
    key = k; clearScene();
    root.innerHTML = topbar(S) + '<div class="stage st-' + S.phase + '">' + scene(S) + '</div>' + controls() + '<div id="net" class="net net-' + conn.status + '"></div><div id="pause"></div>' + soundGate();
    enter(S, prev);
  }
  update(S, prev);
  const p = document.getElementById('pause');
  if (p) p.innerHTML = S.paused ? '<div class="paused"><div>' + emoji('⏸️') + '<h2>' + t('paused') + '</h2></div></div>' : '';
  prevPlayers = {};
  (S.players || []).forEach(function (pl) { prevPlayers[pl.id] = pl; });
}
function soundGate() { return audioReady() ? '' : '<button class="soundgate" data-act="unmute">' + emoji('🔊') + ' ' + t('sound') + '</button>'; }
function topbar(s) {
  if (s.phase === 'lobby') return '';
  return '<div class="top"><span class="brand">' + emoji('🌎') + ' ' + GAME_NAME + '</span>' +
    (s.round ? '<span class="round">' + t('round', { n: Math.min(s.round, s.totalRounds), m: s.totalRounds }) + '</span>' : '') +
    '<span class="joinhint">' + esc(host) + ' · <b>' + s.code + '</b></span></div>';
}
function controls() {
  return '<div class="ctl">' +
    (S && S.phase !== 'lobby' && S.phase !== 'podium' ? '<button data-act="' + (S.paused ? 'resume' : 'pause') + '">' + emoji(S.paused ? '▶️' : '⏸️') + '</button><button data-act="skip">' + emoji('⏭️') + '</button><button data-act="end">' + t('end') + '</button>' : '') +
    '<button data-act="mute">' + emoji(isMuted() ? '🔇' : '🔊') + '</button><button data-act="fs">⛶</button></div>';
}
function av(p, cls) { return '<span class="av ' + (cls || '') + '" style="--c:' + p.color + '">' + emoji(p.avatar) + '</span>'; }
function playerById(id) { return (S.players || []).filter(function (p) { return p.id === id; })[0]; }
function catChip(c) { return c ? '<span class="catchip" style="--c:' + c.color + '">' + emoji(c.icon) + ' ' + esc(c.name) + '</span>' : ''; }

function scene(s) {
  switch (s.phase) {
    case 'lobby': return lobby(s);
    case 'intro': return '<div class="intro"><div class="intro-globe"><canvas class="globe"></canvas></div><h1 class="title pop">' + t('getReady') + '</h1><div class="lineup">' + s.players.map(function (p, i) { return '<div class="lu" style="animation-delay:' + (0.2 + i * 0.12) + 's">' + av(p, 'big') + '<b>' + esc(p.name) + '</b></div>'; }).join('') + '</div></div>';
    case 'spin': return '<div class="spinscene"><div class="spin-globe"><canvas class="globe"></canvas></div><div class="tiles">' + s.cats.map(function (c, i) { return '<div class="tile" data-i="' + i + '" style="--c:' + c.color + '">' + emoji(c.icon) + '<b>' + esc(c.name) + '</b></div>'; }).join('') + '</div><div id="spinres"></div></div>';
    case 'bonusIntro': case 'finalIntro': return splash(s);
    case 'question': return question(s);
    case 'reveal': return reveal(s);
    case 'stamps': return stamps(s);
    case 'podium': return podium(s);
    default: return '';
  }
}

// ---------------- lobby ----------------
function lobby(s) {
  return '<div class="lobby"><div class="l-left">' +
    '<div class="l-brand"><div class="l-globe"><canvas class="globe"></canvas></div><div><h1 class="title">' + GAME_NAME + '</h1><p class="tag">' + t('tagline') + '</p></div></div>' +
    '<div class="joinbox"><div class="jb-text"><small>' + t('joinOn') + '</small><p>' + t('goTo') + ' <b>' + esc(host) + '</b></p><small>' + t('code') + '</small><div class="bigcode">' + s.code.split('').map(function (c) { return '<i>' + c + '</i>'; }).join('') + '</div></div>' +
    '<div class="qr"><img src="/qr/' + s.code + '.svg" alt=""><small>' + t('scan') + '</small></div></div></div>' +
    '<div class="l-right"><div id="slots" class="slots"></div><p id="aud" class="aud"></p><div id="settings" class="settings"></div>' +
    '<button class="cta" data-act="start" id="startbtn">' + t('start') + '</button><p class="hint">' + t('startHint') + '</p></div></div>';
}
function lobbyUpdate(s) {
  const slots = document.getElementById('slots');
  if (!slots) return;
  let html = '';
  for (let i = 0; i < 8; i++) {
    const p = s.players[i];
    if (p) html += '<div class="slot on' + (prevPlayers[p.id] ? '' : ' new') + (p.connected ? '' : ' off') + '" style="--c:' + p.color + '">' + av(p, 'big') + '<b>' + esc(p.name) + '</b><small>' + t('lv' + p.level) + ' · ' + p.lang.toUpperCase() + (p.vip ? ' · ' + t('vipBadge') : '') + '</small><button class="kick" data-kick="' + p.id + '">×</button></div>';
    else html += '<div class="slot"><span class="av big empty">?</span><small>' + t('empty') + '</small></div>';
  }
  slots.innerHTML = html;
  s.players.forEach(function (p) { if (!prevPlayers[p.id]) sfx('join'); });
  document.getElementById('aud').innerHTML = s.audienceCount ? emoji('👀') + ' ' + t('audienceN', { n: s.audienceCount }) : '';
  const st = s.settings;
  const chip = function (k, v, label) { return '<button class="chip' + (st[k] === v ? ' on' : '') + '" data-set="' + k + '" data-v="' + v + '">' + label + '</button>'; };
  document.getElementById('settings').innerHTML =
    '<div><small>' + t('pack') + '</small>' + chip('pack', 'world', emoji('🌍') + ' ' + t('packWorld')) + chip('pack', 'brazil', emoji('🇧🇷') + ' ' + t('packBrazil')) + '</div>' +
    '<div><small>' + t('length') + '</small>' + chip('length', 'short', t('lenShort') + ' <i>' + t('minutes', { n: 10 }) + '</i>') + chip('length', 'normal', t('lenNormal') + ' <i>' + t('minutes', { n: 15 }) + '</i>') + chip('length', 'long', t('lenLong') + ' <i>' + t('minutes', { n: 20 }) + '</i>') + '</div>' +
    '<div><small>' + t('tvLanguage') + '</small>' + ['pt', 'en', 'es'].map(function (l) { return chip('tvLang', l, LANG_LABELS[l]); }).join('') + '</div>';
  document.getElementById('startbtn').disabled = !s.players.length;
}

// ---------------- splash (bonus / final) ----------------
function splash(s) {
  const c = s.spin.cat;
  if (s.phase === 'finalIntro') {
    const qs = (s.spin.qualifiers || []).map(playerById).filter(Boolean);
    return '<div class="splash final" style="--c:' + c.color + '"><div class="plane">' + emoji('✈️') + '</div><h1 class="title pop">' + esc(c.name) + '</h1>' +
      '<div class="lineup">' + qs.map(function (p) { return '<div class="lu">' + av(p, 'big') + '<b>' + esc(p.name) + '</b></div>'; }).join('') + '</div>' +
      '<p class="rules">' + t(qs.length > 1 ? 'finalWhoMany' : 'finalWho', { names: qs.map(function (p) { return esc(p.name); }).join(', ') }) + ' ' + t('rulesFinal') + '</p></div>';
  }
  return '<div class="splash" style="--c:' + c.color + '"><p class="kicker pop">' + t('bonus') + '</p><div class="splash-icon pop">' + emoji(c.icon) + '</div><h1 class="title pop">' + esc(c.name) + '</h1><p class="rules">' + (c.id === 'hop' ? t('rulesHop') : t('rulesHot')) + '</p></div>';
}

// ---------------- question ----------------
function visual(q) {
  const v = q.visual || {};
  switch (v.type) {
    case 'flag': return '<img class="tv-flag pop" src="/flags/' + v.code.toLowerCase() + '.svg" alt="">';
    case 'shape': return '<svg class="tv-shape pop" viewBox="0 0 200 200"><path d="' + v.d + '"/></svg>' + (v.label ? '<h2 class="vis-label">' + esc(v.label) + '</h2>' : '');
    case 'emoji': return '<div class="tv-emoji pop">' + emoji(v.emoji) + '</div>';
    case 'name': return '<div class="tv-name pop">' + (v.sub && v.sub.flag ? '<img src="/flags/' + v.sub.flag.toLowerCase() + '.svg" alt="">' : '') + '<b>' + esc(v.text) + '</b></div>';
    case 'pair': return '<div class="pair">' + v.items.map(function (o, i) { return (i ? '<b class="vs">VS</b>' : '') + '<div class="card pop" style="animation-delay:' + i * 0.15 + 's">' + (o.flag ? '<img src="/flags/' + o.flag.toLowerCase() + '.svg" alt="">' : o.shape ? '<svg viewBox="0 0 200 200"><path d="' + o.shape + '"/></svg>' : '') + '<b>' + esc(o.label) + '</b></div>'; }).join('') + '</div>';
    case 'order': return '<div class="ordercards">' + v.items.map(function (o, i) { return '<div class="card pop" style="animation-delay:' + i * 0.12 + 's">' + (o.flag ? '<img src="/flags/' + o.flag.toLowerCase() + '.svg" alt="">' : o.shape ? '<svg viewBox="0 0 200 200"><path d="' + o.shape + '"/></svg>' : '') + '<b>' + esc(o.label) + '</b></div>'; }).join('') + '</div>';
    case 'pin': case 'hop': return '<div id="smap" class="smap"></div>' + (v.emoji ? '<div class="pin-emoji pop">' + emoji(v.emoji) + '</div>' : '');
    default: return '';
  }
}
function question(s) {
  const q = s.question;
  return '<div class="q' + (q.kind === 'pin' || q.kind === 'hop' ? ' q-map' : '') + '"><div class="q-head">' + catChip(q.catInfo) + '<h1 class="prompt">' + esc(q.prompt) + '</h1></div>' +
    '<div class="q-mid">' + visual(q) + '</div>' +
    '<div class="q-foot"><div id="who" class="who"></div><div class="ring"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" class="r-bg"/><circle id="ringfg" cx="50" cy="50" r="44" class="r-fg"/></svg><b id="secs"></b></div></div>' +
    (q.turbulence ? '<div class="turb-banner">' + emoji('💨') + ' ' + t('turbFor', { name: esc((playerById(q.turbulence.pid) || {}).name || '') }) + '</div>' : '') +
    '</div>';
}
function whoUpdate(s) {
  const el = document.getElementById('who');
  if (!el) return;
  const q = s.question;
  const list = q.final ? s.players.filter(function (p) { return (q.qualifiers || []).indexOf(p.id) >= 0; }) : s.players;
  el.innerHTML = list.map(function (p) {
    return '<div class="w' + (p.answered ? ' done' : '') + (p.connected ? '' : ' off') + '">' + av(p) + (p.answered ? '<i>✓</i>' : '') + '<small>' + esc(p.name) + '</small></div>';
  }).join('') + '<p class="cnt">' + t('answered', { n: list.filter(function (p) { return p.answered; }).length, m: list.length }) + '</p>';
  s.players.forEach(function (p) { const old = prevPlayers[p.id]; if (p.answered && old && !old.answered) sfx('answered'); });
}
function timerLoop() {
  const fg = document.getElementById('ringfg'), secs = document.getElementById('secs');
  if (!fg || !S || S.phase !== 'question') return;
  const C = 2 * Math.PI * 44;
  fg.style.strokeDasharray = C;
  (function loop() {
    if (!S || S.phase !== 'question') return;
    const left = S.paused ? S.pausedLeft : Math.max(0, S.deadline - conn.serverNow());
    const frac = Math.max(0, Math.min(1, left / Math.max(1, S.dur)));
    fg.style.strokeDashoffset = C * (1 - frac);
    fg.setAttribute('class', 'r-fg' + (frac < 0.25 ? ' low' : ''));
    const sec = Math.ceil(left / 1000);
    secs.textContent = sec;
    if (!S.paused && sec <= 5 && sec >= 1 && sec !== lastBeep) { lastBeep = sec; sfx(sec === 1 ? 'lastBeep' : 'beep'); }
    raf = requestAnimationFrame(loop);
  })();
}

// ---------------- reveal ----------------
function reveal(s) {
  const r = s.reveal, q = s.question;
  const fact = '<div class="factcard"><small>' + emoji('⭐') + ' ' + t('didYouKnow') + '</small><p>' + esc(r.fact) + '</p></div>';
  const flag = r.flag && s.pack === 'world' ? '<img src="/flags/' + r.flag.toLowerCase() + '.svg" alt="">' : '';
  if (r.kind === 'pin' || r.kind === 'hop') {
    return '<div class="rv rv-map"><div id="smap" class="smap"></div><div class="rv-side"><div class="answerbox pop"><small>' + t('theAnswer') + '</small><b>' + flag + esc(r.answer) + '</b></div><div id="dist" class="dist"></div>' + (r.final ? '<div id="finalmsg"></div>' : '') + fact + '</div></div>';
  }
  const res = r.results.map(function (x) { return { r: x, p: playerById(x.pid) }; }).filter(function (x) { return x.p; });
  const good = res.filter(function (x) { return x.r.correct; }), bad = res.filter(function (x) { return !x.r.correct; });
  let crowd = '';
  if (r.crowd && r.crowd.kind === 'mc') crowd = '<p class="crowd">' + emoji('👀') + ' ' + t('crowd') + ': ' + Math.round((100 * r.crowd.right) / r.crowd.n) + '% ✓</p>';
  let ans = '<div class="answerbox big pop"><small>' + t('theAnswer') + '</small><b>' + (q.optStyle === 'flag' || q.cat === 'flags' ? flag : '') + esc(r.answer) + '</b></div>';
  if (r.kind === 'order') ans = '<div class="answerbox big pop"><small>' + t('theAnswer') + '</small><ol>' + r.order.map(function (id) { const it = q.visual.items.filter(function (o) { return o.id === id; })[0]; return '<li>' + (it && it.flag ? '<img src="/flags/' + it.flag.toLowerCase() + '.svg" alt="">' : '') + esc(it ? it.label : id) + '</li>'; }).join('') + '</ol></div>';
  return '<div class="rv">' + ans +
    '<div class="groups"><div class="grp ok"><h3>' + emoji('✅') + ' ' + t('correct') + '</h3>' + (good.length ? '' : '<p class="nobody">' + t('nobody') + '</p>') + good.map(function (x, i) { return '<div class="res pop" style="animation-delay:' + (0.6 + i * 0.15) + 's">' + av(x.p) + '<b>' + esc(x.p.name) + '</b><i>+' + x.r.points + '</i></div>'; }).join('') + '</div>' +
    '<div class="grp bad"><h3>' + emoji('❌') + '</h3>' + bad.map(function (x, i) { return '<div class="res pop" style="animation-delay:' + (0.6 + i * 0.15) + 's">' + av(x.p) + '<b>' + esc(x.p.name) + '</b><small>' + (x.r.none ? t('noAnswer') : r.kind === 'order' ? x.r.good + '/4' : esc(x.r.label)) + '</small>' + (x.r.points ? '<i>+' + x.r.points + '</i>' : '') + '</div>'; }).join('') + '</div></div>' +
    crowd + fact + '</div>';
}
function mapEnter(s, phase) {
  const q = s.question;
  loadMap(q.map).then(function (m) {
    const el = document.getElementById('smap');
    if (!el || sceneKey(S) !== key) return;
    smap = new ShowMap(el, m);
    if (phase === 'question') {
      if (q.kind === 'hop') {
        smap.highlight([q.from], 'hl-from'); smap.highlight([q.to], 'hl-to');
        later(function () { const b = bboxOf([q.from, q.to]); if (b) smap.flyTo(b, 1500, 1.8); }, 300);
      }
      return;
    }
    const r = s.reveal;
    if (r.kind === 'hop') return hopReveal(s, r);
    pinReveal(s, r);
  });
}
function bboxOf(ids) {
  let box = null;
  // Main-landmass boxes come with the map data (so France's box doesn't include French Guiana).
  ids.forEach(function (id) {
    const c = smap.m.countries.filter(function (x) { return x.id === id; })[0];
    if (!c || !c.b) return;
    const b = { x: c.b[0], y: c.b[1], width: c.b[2], height: c.b[3] };
    box = box ? [Math.min(box[0], b.x), Math.min(box[1], b.y), Math.max(box[2], b.x + b.width), Math.max(box[3], b.y + b.height)] : [b.x, b.y, b.x + b.width, b.y + b.height];
  });
  return box ? [box[0], box[1], box[2] - box[0], box[3] - box[1]] : null;
}
function pinReveal(s, r) {
  const tb = r.target.box;
  const tx = r.target.xy ? r.target.xy[0] : (tb[0][0] + tb[1][0]) / 2, ty = r.target.xy ? r.target.xy[1] : (tb[0][1] + tb[1][1]) / 2;
  if (r.target.id) smap.highlight([r.target.id], 'hl-target');
  // Camera: target plus every pin, so nobody's pin is off screen.
  let x0 = tb[0][0], y0 = tb[0][1], x1 = tb[1][0], y1 = tb[1][1];
  const pins = r.results.filter(function (x) { return x.xy; }).sort(function (a, b) { return b.km - a.km; });
  pins.forEach(function (x) { x0 = Math.min(x0, x.xy[0]); y0 = Math.min(y0, x.xy[1]); x1 = Math.max(x1, x.xy[0]); y1 = Math.max(y1, x.xy[1]); });
  if (r.crowd && r.crowd.xy) { x0 = Math.min(x0, r.crowd.xy[0]); y0 = Math.min(y0, r.crowd.xy[1]); x1 = Math.max(x1, r.crowd.xy[0]); y1 = Math.max(y1, r.crowd.xy[1]); }
  smap.flyTo([x0, y0, Math.max(8, x1 - x0), Math.max(8, y1 - y0)], 1400, 1.35);
  const scale = function () { return smap.scale(); };
  later(function () {
    const k = scale();
    if (r.target.xy) smap.pinsG.insertAdjacentHTML('beforeend', '<g class="star" transform="translate(' + tx + ',' + ty + ') scale(' + k + ')"><circle r="16" class="star-c"/>' + '<text y="7" text-anchor="middle" font-size="20">★</text></g>');
    sfx('land');
  }, 1400);
  const gap = r.cat === 'hotcold' ? 800 : 420;
  const dist = document.getElementById('dist');
  pins.forEach(function (x, i) {
    later(function () {
      const p = playerById(x.pid); if (!p) return;
      const k = scale();
      smap.lines.insertAdjacentHTML('beforeend', '<line x1="' + x.xy[0] + '" y1="' + x.xy[1] + '" x2="' + tx + '" y2="' + ty + '" stroke="' + p.color + '" stroke-width="' + 2.5 * k + '" stroke-dasharray="' + 6 * k + ' ' + 4 * k + '"/>');
      smap.pinsG.insertAdjacentHTML('beforeend', '<g class="drop" transform="translate(' + x.xy[0] + ',' + x.xy[1] + ') scale(' + k * 1.3 + ')">' + pinMarkup(p.color) + '<text y="-48" text-anchor="middle" font-size="16">' + esc(p.name) + '</text></g>');
      sfx('pin');
      if (dist) dist.insertAdjacentHTML('afterbegin', '<div class="d pop' + (x.correct ? ' ok' : '') + '">' + av(p) + '<b>' + esc(p.name) + '</b><span>' + (x.km === 0 ? t('onTarget') : t('kmAway', { n: fmt(x.km) })) + '</span><i>+' + x.points + '</i></div>');
    }, 1700 + i * gap);
  });
  const endAt = 1700 + pins.length * gap;
  if (r.crowd && r.crowd.xy) later(function () {
    const k = scale();
    smap.pinsG.insertAdjacentHTML('beforeend', '<g class="drop" transform="translate(' + r.crowd.xy[0] + ',' + r.crowd.xy[1] + ') scale(' + k * 1.1 + ')">' + pinMarkup('#8338ec') + '<text y="-48" text-anchor="middle" font-size="15">' + t('crowd') + '</text></g>');
    if (dist) dist.insertAdjacentHTML('beforeend', '<div class="d">' + emoji('👀') + ' <b>' + t('crowd') + '</b><span>' + t('kmAway', { n: fmt(r.crowd.km || 0) }) + '</span></div>');
  }, endAt);
  later(function () {
    if (r.final) {
      const w = r.final.winner && playerById(r.final.winner);
      const el = document.getElementById('finalmsg');
      if (el) el.innerHTML = '<div class="finalmsg pop">' + (w ? av(w, 'big') + t('finalWon', { name: esc(w.name) }) : t('finalMissed')) + '</div>';
      sfx(w ? 'fanfare' : 'wrong');
    } else sfx(pins.some(function (x) { return x.correct; }) ? 'correct' : 'wrong');
  }, endAt + 300);
}
function hopReveal(s, r) {
  const ids = r.optimal;
  smap.highlight([ids[0]], 'hl-from'); smap.highlight([ids[ids.length - 1]], 'hl-to');
  const b = bboxOf(ids); if (b) smap.flyTo(b, 1200, 1.5);
  ids.forEach(function (id, i) {
    later(function () {
      const el = smap.svg.querySelector('[data-id="' + id + '"]');
      if (el) el.classList.add('hl-path');
      sfx('tick');
    }, 1300 + i * 450);
  });
  const dist = document.getElementById('dist');
  const res = r.results.map(function (x) { return { r: x, p: playerById(x.pid) }; }).filter(function (x) { return x.p; }).sort(function (a, b) { return b.r.points - a.r.points; });
  later(function () {
    if (dist) dist.innerHTML = res.map(function (x) { return '<div class="d pop' + (x.r.correct ? ' ok' : '') + '">' + av(x.p) + '<b>' + esc(x.p.name) + '</b><span>' + (x.r.none ? t('noAnswer') : (x.r.hops || 0) + ' ' + t('hops') + (x.r.correct ? ' ✓' : '')) + '</span><i>+' + x.r.points + '</i></div>'; }).join('');
    sfx(res.some(function (x) { return x.r.correct; }) ? 'correct' : 'wrong');
  }, 1500 + ids.length * 450);
}

// ---------------- stamps ----------------
function stamps(s) {
  const ranked = s.players.slice().sort(function (a, b) { return b.stamps.length - a.stamps.length || b.score - a.score; });
  const fresh = {};
  (s.stamps.awarded || []).forEach(function (a) { fresh[a.pid + a.cat] = true; });
  let n = 0;
  const cards = ranked.map(function (p, i) {
    return '<div class="pp" style="--c:' + p.color + ';animation-delay:' + i * 0.08 + 's"><div class="pp-head"><span class="rk">' + (i + 1) + '</span>' + av(p) + '<b>' + esc(p.name) + '</b><i>' + p.score + '</i></div><div class="pp-stamps">' +
      s.cats.map(function (c) {
        const has = p.stamps.indexOf(c.id) >= 0, isNew = fresh[p.id + c.id];
        return '<span class="ps' + (has ? ' on' : '') + (isNew ? ' fresh' : '') + '" style="--sc:' + c.color + (isNew ? ';animation-delay:' + (0.8 + n++ * 0.35) + 's' : '') + '">' + emoji(c.icon) + '</span>';
      }).join('') + '</div></div>';
  }).join('');
  return '<div class="stamps"><h1 class="title">' + emoji('🧳') + ' ' + t('stampsTitle') + '</h1><div class="pps' + (ranked.length <= 3 ? ' few' : '') + '">' + cards + '</div><div id="vote"></div></div>';
}
function voteUpdate(s) {
  const el = document.getElementById('vote');
  if (!el) return;
  if (!s.vote) { el.innerHTML = ''; return; }
  const total = Object.keys(s.vote.tally).reduce(function (a, k) { return a + s.vote.tally[k]; }, 0) || 1;
  el.innerHTML = '<div class="votebox"><small>' + emoji('📣') + ' ' + t('audienceVoting') + '</small>' + s.vote.options.map(function (c) {
    const n = s.vote.tally[c.id] || 0;
    return '<div class="vbar" style="--c:' + c.color + '">' + emoji(c.icon) + '<b>' + esc(c.name) + '</b><span><i style="width:' + (100 * n) / total + '%"></i></span><em>' + n + '</em></div>';
  }).join('') + '</div>';
}

// ---------------- podium ----------------
function podium(s) {
  const list = (s.podium || []).map(function (x) { return { x: x, p: playerById(x.pid) }; }).filter(function (o) { return o.p; });
  const top = [list[1], list[0], list[2]];
  const heights = [32, 44, 24];
  let conf = '';
  const colors = ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93', '#ff924c'];
  for (let i = 0; i < 70; i++) conf += '<i style="left:' + Math.random() * 100 + '%;background:' + colors[i % 6] + ';animation-delay:' + Math.random() * 3 + 's;animation-duration:' + (3 + Math.random() * 3) + 's"></i>';
  return '<div class="podium"><div class="confetti">' + conf + '</div><h1 class="title pop">' + emoji('🏆') + ' ' + t('winner') + '</h1>' +
    '<div class="blocks">' + top.map(function (o, i) {
      if (!o) return '<div class="blk empty"></div>';
      const place = i === 1 ? 1 : i === 0 ? 2 : 3;
      return '<div class="blk p' + place + '" style="--h:' + heights[i] + '%;--c:' + o.p.color + '"><div class="who-top pop" style="animation-delay:' + (place === 1 ? 1.6 : place === 2 ? 1 : 0.5) + 's">' + (place === 1 ? '<span class="crown">' + emoji('👑') + '</span>' : '') + av(o.p, 'huge') + '<b>' + esc(o.p.name) + '</b><small>' + o.x.score + ' · ' + emoji('🧳') + o.x.stamps + '/6</small></div><div class="col"><span>' + emoji(place === 1 ? '🥇' : place === 2 ? '🥈' : '🥉') + '</span></div></div>';
    }).join('') + '</div>' +
    (list.length > 3 ? '<div class="rest">' + list.slice(3).map(function (o) { return '<span>' + o.x.rank + '. ' + av(o.p) + esc(o.p.name) + ' · ' + o.x.score + '</span>'; }).join('') + '</div>' : '') +
    '<div class="podium-btns"><button class="cta" data-act="again">' + emoji('🎉') + ' ' + t('playAgain') + '</button><button class="chip" data-act="newgame">' + t('newGame') + '</button></div></div>';
}

// ---------------- scene entry: animations + sound ----------------
function enter(s, prev) {
  const ph = s.phase;
  const g = root.querySelector('canvas.globe');
  if (g) globe = new Globe(g);
  if (ph === 'lobby') { music('lobby'); prevPlayers = {}; (s.players || []).forEach(function (p) { prevPlayers[p.id] = p; }); }
  if (ph === 'intro') { music('party'); if (globe) globe.spin(0.6); sfx('whoosh'); }
  if (ph === 'spin') spinAnim(s);
  if (ph === 'bonusIntro') { music(null); sfx('whoosh'); later(function () { sfx('land'); }, 500); }
  if (ph === 'finalIntro') { music('final'); sfx('plane'); later(function () { sfx('drumroll'); }, 2500); }
  if (ph === 'question') {
    lastBeep = -1;
    music(s.question.final ? 'final' : 'think');
    if (s.question.kind === 'pin' || s.question.kind === 'hop') mapEnter(s, 'question');
    if (s.question.turbulence) later(function () { sfx('whoosh'); }, 300);
    timerLoop();
  }
  if (ph === 'reveal') {
    music(null);
    if (s.reveal.kind === 'pin' || s.reveal.kind === 'hop') mapEnter(s, 'reveal');
    else later(function () { sfx(s.reveal.results.some(function (r) { return r.correct; }) ? 'correct' : 'wrong'); }, 400);
  }
  if (ph === 'stamps') {
    music('party');
    const n = (s.stamps.awarded || []).length;
    for (let i = 0; i < n; i++) later(function () { sfx('stamp'); }, 800 + i * 350);
  }
  if (ph === 'podium') { music('party'); later(function () { sfx('drumroll'); }, 100); later(function () { sfx('fanfare'); }, 1600); }
}
function spinAnim(s) {
  music(null);
  if (globe) globe.spin(2.2);
  const tiles = root.querySelectorAll('.tile');
  const target = s.cats.map(function (c) { return c.id; }).indexOf(s.spin.cat.id);
  // Decelerating highlight that lands on the chosen category at ~3.8 s.
  const steps = 18 + ((target - 18 % tiles.length) + tiles.length * 4) % tiles.length;
  let tAcc = 0;
  for (let i = 0; i <= steps; i++) {
    const d = 60 + Math.pow(i / steps, 2.4) * 380;
    tAcc += d;
    (function (i, at) {
      later(function () {
        for (let k = 0; k < tiles.length; k++) tiles[k].classList.toggle('lit', k === i % tiles.length);
        if (i === steps) {
          tiles[i % tiles.length].classList.add('chosen'); sfx('land'); if (globe) globe.spin(0.1);
          const res = document.getElementById('spinres');
          let html = '<div class="spin-result pop" style="--c:' + s.spin.cat.color + '">' + emoji(s.spin.cat.icon) + '<b>' + esc(s.spin.cat.name) + '</b></div>';
          if (s.spin.audiencePick) html += '<p class="sub pop">' + emoji('📣') + ' ' + t('audiencePick') + '</p>';
          if (s.spin.turbulence) { const p = playerById(s.spin.turbulence.pid); if (p) html += '<div class="turb-banner pop">' + emoji('💨') + ' ' + t('turbFor', { name: esc(p.name) }) + '</div>'; }
          if (res) res.innerHTML = html;
          if (s.spin.turbulence) later(function () { sfx('whoosh'); }, 400);
        } else sfx('tick');
      }, at);
    })(i, tAcc);
  }
}
function update(s, prev) {
  if (s.phase === 'lobby') lobbyUpdate(s);
  if (s.phase === 'question') whoUpdate(s);
  if (s.phase === 'stamps') voteUpdate(s);
  const ctl = root.querySelector('.ctl');
  if (ctl) ctl.outerHTML = controls();
  void prev;
}

// ---------------- input ----------------
let idle = null;
document.addEventListener('mousemove', function () {
  document.body.classList.add('mouse');
  clearTimeout(idle); idle = setTimeout(function () { document.body.classList.remove('mouse'); }, 2500);
});
root.addEventListener('click', function (e) {
  let el = e.target;
  while (el && el !== root && !(el.getAttribute && (el.getAttribute('data-act') || el.getAttribute('data-set') || el.getAttribute('data-kick') || el.getAttribute('data-homelang')))) el = el.parentNode;
  initAudio();
  const gate = root.querySelector('.soundgate'); if (gate && audioReady()) gate.parentNode.removeChild(gate);
  if (!el || el === root || el.disabled) return;
  if (el.getAttribute('data-homelang')) { lang = el.getAttribute('data-homelang'); store.set('ma:tvlang', lang); return home(); }
  if (el.getAttribute('data-set')) {
    const msg = { type: 'settings' }; msg[el.getAttribute('data-set')] = el.getAttribute('data-v');
    if (msg.tvLang) store.set('ma:tvlang', msg.tvLang);
    sfx('click');
    return conn.act(msg);
  }
  if (el.getAttribute('data-kick')) return conn.act({ type: 'kick', pid: el.getAttribute('data-kick') });
  const a = el.getAttribute('data-act');
  if (a === 'create') return createGame();
  if (a === 'unmute') { initAudio(); key = ''; return render(S); }
  if (a === 'mute') { setMuted(!isMuted()); const c = root.querySelector('.ctl'); if (c) c.outerHTML = controls(); return; }
  if (a === 'fs') {
    const d = document.documentElement;
    const req = d.requestFullscreen || d.webkitRequestFullscreen;
    if (document.fullscreenElement || document.webkitFullscreenElement) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); } else if (req) req.call(d);
    return;
  }
  if (a === 'newgame') { store.del('ma:tv'); conn.setIdentity(null); S = null; key = ''; return createGame(); }
  if (a) { sfx('click'); conn.act({ type: a }); }
});
document.addEventListener('keydown', function (e) {
  if (!S) return;
  if (e.key === ' ' || e.key === 'p') conn.act({ type: S.paused ? 'resume' : 'pause' });
  if (e.key === 'n' || e.key === 'ArrowRight') conn.act({ type: 'skip' });
  if (e.key === 'm') setMuted(!isMuted());
  if (e.key === 'f') root.querySelector('[data-act="fs"]').click();
});
