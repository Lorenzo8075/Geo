// Phone controller. Renders only from the server's latest state.
import { createConnection, store, keepAwake, emoji, esc } from '../shared/net.js';
import { makeT, guessLang, LANG_LABELS, AVATARS, GAME_NAME } from '../shared/strings.js';
import { loadMap, PinMap, ShowMap, pinMarkup } from '../shared/map.js';
import { initAudio, sfx, setMuted, isMuted } from '../tv/audio.js';
import './phone.css';

window.__booted = true;
const app = document.getElementById('app');
let lang = store.get('ma:lang') || guessLang();
const t = makeT(function () { return lang; });
let S = null;
let key = '';
let ui = {};
let pinMap = null;
let timerRaf = null;
let lostReason = null;
let sheetOpen = false;
if (store.get('ma:mute')) setMuted(true);
function shareCode() {
  const url = location.origin + '/?r=' + S.code;
  const text = t('shareText', { code: S.code });
  try {
    if (navigator.share) { navigator.share({ title: GAME_NAME, text: text, url: url }).catch(function () {}); return; }
  } catch (e) { /* fall through */ }
  const done = function () { const b = app.querySelector('[data-act="share"]'); if (b) b.textContent = t('copied'); };
  try { navigator.clipboard.writeText(text + ' ' + url).then(done, function () { window.prompt(t('share'), url); }); } catch (e) { window.prompt(t('share'), url); }
}
const LOCALE = { pt: 'pt-BR', en: 'en-US', es: 'es' };
function fmt(n) { try { return Number(n).toLocaleString(LOCALE[lang]); } catch (e) { return String(n); } }

function qs(name) {
  const m = new RegExp('[?&]' + name + '=([^&#]*)').exec(location.search);
  return m ? decodeURIComponent(m[1]) : '';
}
const inApp = /FBAN|FBAV|Instagram|Line\/|MicroMessenger|TikTok|Snapchat|musical_ly|Twitter/i.test(navigator.userAgent);

// ---------------- connection ----------------
const conn = createConnection({
  onState: function (s) {
    if (s.role === 'gone') return onLost('kicked');
    S = s;
    if (s.lang && s.lang !== lang) { lang = s.lang; store.set('ma:lang', lang); }
    render();
  },
  onStatus: function (st) {
    const el = document.getElementById('net');
    if (el) { el.className = 'net net-' + st; el.textContent = st === 'connecting' ? t('reconnecting') : st === 'slow' ? t('slow') : ''; }
  },
  onLost: onLost,
  onOutdated: function (kind) { outdated = kind; showOutdated(); },
});
let outdated = null;
// Turn "it didn't work" into a specific reason and a fix.
function explainFailure(show) {
  conn.diagnose().then(function (d) {
    if (d.kind === 'ok') return show(t(outdated === 'server' ? 'outdatedServer' : 'serverNoAnswer'));
    const msg = d.kind === 'static' ? t('diagStatic', { host: location.host }) : d.kind === 'blocked' ? t('diagBlocked', { err: d.err || '?' }) : t('diagDown', { host: location.host });
    show(msg);
  });
}
// If the page can't connect within a few seconds of opening, say why right away.
setTimeout(function () {
  if (conn.socket.connected) return;
  conn.diagnose().then(function (d) {
    if (d.kind === 'ok' || conn.socket.connected) return;
    outdated = d.kind === 'static' ? 'static' : d.kind === 'blocked' ? 'blocked' : 'down';
    let el = document.getElementById('outdated');
    if (!el) { el = document.createElement('button'); el.id = 'outdated'; el.type = 'button'; el.className = 'outdated'; document.body.appendChild(el); }
    el.textContent = d.kind === 'static' ? t('diagStatic', { host: location.host }) : d.kind === 'blocked' ? t('diagBlocked', { err: d.err || '?' }) : t('diagDown', { host: location.host });
    el.onclick = function () { location.reload(); };
  });
}, 6000);
function showOutdated() {
  if (!outdated) return;
  let el = document.getElementById('outdated');
  if (!el) { el = document.createElement('button'); el.id = 'outdated'; el.type = 'button'; el.className = 'outdated'; document.body.appendChild(el); }
  el.textContent = t(outdated === 'page' ? 'outdatedPage' : 'outdatedServer');
  el.onclick = function () { location.reload(); };
}
function onLost(reason) {
  lostReason = reason;
  store.del('ma:session');
  conn.setIdentity(null);
  S = null; key = '';
  showJoin(reason === 'kicked' ? t('gone') : reason === 'no_room' ? t('noRoom') : '');
}

// ---------------- boot ----------------
function boot() {
  const urlCode = qs('r').toUpperCase();
  const saved = store.get('ma:session');
  if (saved && (!urlCode || urlCode === saved.code) && Date.now() - saved.t < 6 * 3600e3) {
    conn.setIdentity({ code: saved.code, token: saved.token, role: saved.role });
    app.innerHTML = '<div class="boot">' + emoji('🌎', 'spin') + '</div><div id="net" class="net"></div>';
    conn.call('hello', { code: saved.code, token: saved.token, role: saved.role }).then(function (r) {
      if (r && r.ok) conn.accept(r.state); else onLost(r ? r.err : '');
    }).catch(function () { /* connect handler retries hello */ });
  } else showJoin('');
}

// ---------------- join screen ----------------
let join = { code: '', name: store.get('ma:name') || '', avatar: store.get('ma:avatar') || '', level: store.get('ma:level') || 1, used: [], msg: '' };
function showJoin(msg) {
  join.code = join.code || qs('r').toUpperCase().slice(0, 4);
  join.msg = msg || '';
  key = 'join';
  drawJoin();
  if (join.code.length === 4) peek();
}
function drawJoin() {
  const av = AVATARS.map(function (a) {
    const used = join.used.indexOf(a) >= 0;
    return '<button type="button" class="av' + (join.avatar === a ? ' on' : '') + (used ? ' used' : '') + '" data-av="' + a + '"' + (used ? ' disabled' : '') + '>' + emoji(a) + '</button>';
  }).join('');
  const langs = ['pt', 'en', 'es'].map(function (l) { return '<button type="button" class="chip' + (lang === l ? ' on' : '') + '" data-lang="' + l + '">' + LANG_LABELS[l] + '</button>'; }).join('');
  const levels = [1, 2, 3].map(function (n) {
    return '<button type="button" class="lvl' + (+join.level === n ? ' on' : '') + '" data-level="' + n + '"><b>' + t('lv' + n) + '</b><small>' + t('lv' + n + 'd') + '</small><span class="stars">' + '★★★'.slice(0, n) + '</span></button>';
  }).join('');
  app.innerHTML =
    '<div class="join">' +
    (inApp ? '<div class="warn">' + t('inApp') + '</div>' : '') +
    '<h1 class="logo">' + emoji('🌎') + ' ' + GAME_NAME + '</h1><p class="tag">' + t('tagline') + '</p>' +
    (join.msg ? '<div class="err">' + esc(join.msg) + '</div>' : '') +
    '<label>' + t('yourName') + '</label><input id="name" maxlength="12" autocomplete="off" value="' + esc(join.name) + '">' +
    '<label>' + t('pickAnimal') + '</label><div class="avs">' + av + '</div>' +
    '<label>' + t('language') + '</label><div class="chips">' + langs + '</div>' +
    '<label>' + t('level') + '</label><div class="lvls">' + levels + '</div>' +
    '<div class="tvbox"><label>' + emoji('📺') + ' ' + t('roomCode') + '</label><input id="code" class="code" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" value="' + esc(join.code) + '" placeholder="ABCD">' +
    '<button type="button" class="big go" data-act="join">' + t('play') + '</button>' +
    '<button type="button" class="link" data-act="watch">' + t('watch') + '</button></div>' +
    '<div class="or"><span>' + t('or') + '</span></div>' +
    '<button type="button" class="big notv" data-act="solo">' + emoji('📱') + ' ' + t('playNoTv') + '<small>' + t('playNoTvHint') + '</small></button>' +
    (join.soloMsg ? '<div class="err" id="solomsg">' + esc(join.soloMsg) + '</div>' : '') +
    '</div><div id="net" class="net"></div>';
  const code = document.getElementById('code'), name = document.getElementById('name');
  code.addEventListener('input', function () {
    const v = code.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
    if (code.value !== v) code.value = v;
    join.code = v;
    if (v.length === 4) peek();
  });
  name.addEventListener('input', function () { join.name = name.value; });
}
function peek() {
  conn.call('peek', { code: join.code }).then(function (r) {
    if (!r || !r.ok) { join.msg = t('noRoom'); join.used = []; }
    else { join.msg = r.full ? t('roomFull') : ''; join.used = r.usedAvatars || []; if (join.used.indexOf(join.avatar) >= 0) join.avatar = ''; }
    if (key === 'join') { syncJoinInputs(); drawJoin(); }
  }).catch(function () {});
}
function syncJoinInputs() {
  const c = document.getElementById('code'), n = document.getElementById('name');
  if (c) join.code = c.value.toUpperCase(); if (n) join.name = n.value;
}
function doJoin(asAudience) {
  syncJoinInputs();
  if (join.code.length !== 4) { join.msg = t('noRoom'); return drawJoin(); }
  if (!join.name.trim()) { join.msg = t('needName'); return drawJoin(); }
  store.set('ma:name', join.name); store.set('ma:avatar', join.avatar); store.set('ma:level', join.level); store.set('ma:lang', lang);
  const btn = app.querySelector('.go'); if (btn) { btn.disabled = true; btn.textContent = '…'; }
  conn.call('join', { code: join.code, name: join.name, avatar: join.avatar, lang: lang, level: join.level, asAudience: !!asAudience }).then(function (r) {
    if (!r || !r.ok) { join.msg = t('noRoom'); drawJoin(); return scrollTopMsg(); }
    store.set('ma:session', { code: join.code, token: r.token, role: r.role, t: Date.now() });
    conn.setIdentity({ code: join.code, token: r.token, role: r.role });
    keepAwake();
    key = '';
    conn.accept(r.state);
  }).catch(function () { explainFailure(function (m) { join.msg = m; drawJoin(); scrollTopMsg(); }); });
}
function scrollTopMsg() { const m = app.querySelector('.err'); if (m && m.scrollIntoView) m.scrollIntoView({ block: 'center' }); }

// Play without a TV: this phone creates the room and is its first player.
function soloError(msg) {
  join.soloMsg = msg; join.msg = '';
  drawJoin();
  const m = document.getElementById('solomsg');
  if (m && m.scrollIntoView) m.scrollIntoView({ block: 'center' });
}
function doSolo() {
  syncJoinInputs();
  join.soloMsg = '';
  if (!join.name.trim()) {
    join.msg = t('needName'); drawJoin();
    const n = document.getElementById('name');
    if (n) { n.className = 'need'; try { n.focus(); } catch (e) { /* ignore */ } if (n.scrollIntoView) n.scrollIntoView({ block: 'center' }); }
    return;
  }
  store.set('ma:name', join.name); store.set('ma:avatar', join.avatar); store.set('ma:level', join.level); store.set('ma:lang', lang);
  const btn = app.querySelector('.notv'); if (btn) { btn.disabled = true; btn.innerHTML = '<span class="spinner"></span> ' + t('creating'); }
  try { initAudio(); } catch (e) { /* sound is optional */ }
  if (outdated === 'server') return soloError(t('outdatedServer'));
  conn.call('createSolo', { name: join.name, avatar: join.avatar, lang: lang, level: join.level }).then(function (r) {
    if (!r || !r.ok) return explainFailure(soloError);
    store.set('ma:session', { code: r.code, token: r.token, role: r.role, t: Date.now() });
    conn.setIdentity({ code: r.code, token: r.token, role: r.role });
    keepAwake();
    key = '';
    conn.accept(r.state);
  }).catch(function () { if (outdated === 'server') return soloError(t('outdatedServer')); explainFailure(soloError); });
}

// ---------------- in-game rendering ----------------
function stateKey(s) {
  const q = s.question;
  let k = [s.role, s.phase, s.round, lang, q ? q.id : '', s.myAnswer ? 'L' : '', s.me && s.me.level, s.paused ? 'P' : ''].join('|');
  if (s.phase === 'lobby') k += '|' + s.playerCount + '|' + (s.me && s.me.vip) + '|' + (s.me && s.me.name) + '|' + s.settings.pack + s.settings.length + '|' + (s.players || []).map(function (p) { return p.id; }).join(',');
  if (s.noTv && s.me) { const mine = (s.players || []).filter(function (p) { return p.id === s.me.id; })[0]; k += '|' + (mine && mine.ready ? 'R' : ''); }
  if (s.myPath) k += '|' + s.myPath.join(',');
  if (s.vote) k += '|' + s.vote.mine;
  if (s.phase === 'podium') k += '|' + (s.me && s.me.vip);
  return k;
}
function render() {
  if (!S) return;
  const k = stateKey(S);
  if (k === key) return updateLive();
  key = k;
  if (pinMap) { pinMap.destroy(); pinMap = null; }
  ui = {};
  const body = screen(S);
  app.innerHTML = header(S) + '<main class="scr scr-' + S.phase + '">' + body + '</main><div id="net" class="net net-' + conn.status + '"></div>';
  after(S);
  if (sheetOpen) openSettings();
  updateLive();
}
function header(s) {
  if (s.role === 'audience') return '<header class="hd"><span class="who">' + emoji('👀') + ' ' + esc(s.me.name) + '</span><span class="code">' + s.code + '</span><button type="button" class="gear" data-act="settings">' + emoji('⚙️') + '</button></header>';
  const me = s.me;
  const stamps = s.cats.map(function (c) { return '<span class="st' + (me.stamps.indexOf(c.id) >= 0 ? ' on' : '') + '" style="--c:' + c.color + '">' + emoji(c.icon) + '</span>'; }).join('');
  return '<header class="hd" style="--me:' + me.color + '"><span class="who">' + emoji(me.avatar, 'me-av') + '<b>' + esc(me.name) + '</b></span><span class="stamps">' + stamps + '</span><span class="score">' + me.score + '</span>' + (s.noTv ? '<button type="button" class="gear" data-act="mute">' + emoji(isMuted() ? '🔇' : '🔊') + '</button>' : '') + '<button type="button" class="gear" data-act="settings">' + emoji('⚙️') + '</button></header>' +
    (s.phase === 'question' ? '<div class="timer"><i id="tbar"></i></div>' : '');
}
function catBadge(c) { return c ? '<div class="cat" style="--c:' + c.color + '">' + emoji(c.icon) + '<span>' + esc(c.name) + '</span></div>' : ''; }

function screen(s) {
  const me = s.me;
  if (s.paused) return '<div class="center"><div class="huge">' + emoji('⏸️') + '</div><h2>' + t('paused') + '</h2>' + (s.noTv && me && me.vip ? '<button type="button" class="big go" data-act="resume">' + t('resumeGame') + '</button>' : '') + '</div>';
  switch (s.phase) {
    case 'lobby':
      if (s.role === 'audience') return '<div class="center"><div class="huge">' + emoji('👀') + '</div><h2>' + t('audience') + '</h2><p>' + t('audienceHint') + '</p></div>';
      if (s.noTv) return lobbyNoTv(s);
      return '<div class="center"><div class="huge bob">' + emoji(me.avatar) + '</div><h2>' + t('youreIn') + '</h2><p>' + s.playerCount + ' ' + t('players') + ' · ' + t('waiting') + '</p>' +
        (me.vip ? '<p class="hint">' + t('vipHint') + '</p><button type="button" class="big go" data-act="start">' + t('startGame') + '</button>' : '<p class="hint">' + t('waitVip', { name: esc(vipName(s)) }) + '</p>') + '</div>';
    case 'intro':
      return '<div class="center"><div class="huge spin">' + emoji('🌎') + '</div><h2>' + t('getReady') + '</h2>' + tvHint(s) + '</div>';
    case 'spin': case 'bonusIntro': case 'finalIntro': {
      const sp = s.spin || {};
      let extra = '';
      if (sp.turbulence && me && sp.turbulence.pid === me.id) extra = '<div class="turb">' + emoji('💨') + ' ' + t('turbulence') + '</div>';
      if (s.phase === 'bonusIntro') extra += '<p class="hint">' + t(sp.cat && sp.cat.id === 'hop' ? 'rulesHop' : 'rulesHot') + '</p>';
      if (s.phase === 'finalIntro') {
        const mine = me && (sp.qualifiers || []).indexOf(me.id) >= 0;
        extra += '<p><b>' + (mine ? t('youFly') : t('cheer')) + '</b></p>';
      }
      if (sp.audiencePick) extra += '<p class="hint">' + emoji('📣') + ' ' + t('audiencePick') + '</p>';
      return '<div class="center">' + (s.phase === 'spin' ? '<p>' + t('spinning') + '</p>' : '') + '<div class="cat-big pop" style="--c:' + (sp.cat ? sp.cat.color : '#333') + '">' + emoji(sp.cat ? sp.cat.icon : '🌎') + '<span>' + esc(sp.cat ? sp.cat.name : '') + '</span></div>' + extra + tvHint(s) + (s.noTv && s.phase !== 'spin' ? continueBtn(s) : '') + '</div>';
    }
    case 'question': return questionScreen(s);
    case 'reveal': return revealScreen(s);
    case 'stamps': return stampsScreen(s);
    case 'podium': return podiumScreen(s);
    default: return '<div class="center">…</div>';
  }
}
function vipName(s) {
  const v = (s.players || []).filter(function (p) { return p.vip; })[0];
  return v ? v.name : '';
}

// ---------- question ----------
function visualMarkup(q, small) {
  const v = q.visual || {};
  if (v.type === 'flag') return '<div class="vis"><img class="flag-big" src="/flags/' + v.code.toLowerCase() + '.svg" alt=""></div>';
  if (v.type === 'shape') return '<div class="vis"><svg class="shape" viewBox="0 0 200 200"><path d="' + v.d + '"/></svg>' + (v.label ? '<b>' + esc(v.label) + '</b>' : '') + '</div>';
  if (v.type === 'emoji') return '<div class="vis">' + emoji(v.emoji, 'emo-big') + '</div>';
  if (v.type === 'name' && !small) return '<div class="vis name">' + (v.sub && v.sub.flag ? '<img class="flag-sm" src="/flags/' + v.sub.flag.toLowerCase() + '.svg" alt="">' : '') + '<b>' + esc(v.text) + '</b></div>';
  return '';
}
function lockedScreen(s, label) {
  return '<div class="center"><div class="huge pop">' + emoji('✅') + '</div><h2>' + t('locked') + '</h2>' + (label ? '<p class="mine">' + label + '</p>' : '') + '<p class="dim">' + t('waitOthers') + '</p></div>';
}
function questionScreen(s) {
  const q = s.question;
  const me = s.me;
  const turb = q.turbulence && me && q.turbulence.pid === me.id ? q.turbulence.effect : null;
  const head = catBadge(q.catInfo) + '<h2 class="prompt">' + esc(q.prompt) + '</h2>' + (turb ? '<div class="turb">' + emoji('💨') + ' ' + t('turbulence') + '</div>' : '');
  if (q.final && me && (q.qualifiers || []).indexOf(me.id) < 0 && q.kind !== 'pin') return head + '<p>' + t('cheer') + '</p>';
  if (s.myAnswer && s.myAnswer.locked) {
    let label = '';
    if (q.kind === 'mc') {
      const o = (q.options || []).filter(function (x) { return x.id === s.myAnswer.value; })[0];
      const ty = (q.typed || []).filter(function (x) { return x[0] === s.myAnswer.value; })[0];
      label = o ? (o.flag && q.optStyle === 'flag' ? '<img class="flag-sm" src="/flags/' + o.flag.toLowerCase() + '.svg" alt="">' : esc(o.label)) : ty ? esc(ty[1]) : '';
    } else if (q.kind === 'hop') label = emoji('🎯') + ' ' + t('arrived');
    else if (q.kind === 'pin') label = emoji('📍');
    return head + lockedScreen(s, label);
  }
  if (q.kind === 'mc') {
    if (q.typed) return head + visualMarkup(q, true) + '<div class="typed"><input id="search" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="' + t('typeSearch') + '"><div id="sugg" class="sugg"></div></div>';
    const cls = 'opts n' + q.options.length + (q.optStyle === 'flag' ? ' flags' : '') + (q.optStyle === 'pair' ? ' pair' : '') + (turb ? ' turb-' + turb : '');
    const opts = q.options.map(function (o, i) {
      let inner = esc(o.label);
      if (q.optStyle === 'flag') inner = '<img src="/flags/' + o.flag.toLowerCase() + '.svg" alt="">';
      else if (q.optStyle === 'pair') inner = (o.flag ? '<img class="flag-sm" src="/flags/' + o.flag.toLowerCase() + '.svg" alt="">' : o.shape ? '<svg class="shape-sm" viewBox="0 0 200 200"><path d="' + o.shape + '"/></svg>' : '') + '<span>' + esc(o.label) + '</span>';
      return '<button type="button" class="opt o' + i + '" data-ans="' + o.id + '">' + inner + '</button>';
    }).join('');
    return head + (q.optStyle === 'pair' ? '' : visualMarkup(q, true)) + '<div class="' + cls + '">' + opts + '</div>';
  }
  if (q.kind === 'pin') {
    return '<div class="pin-head">' + head + '</div><div id="pinmap" class="pinmap"></div><div class="pin-foot"><span id="pinhint" class="dim">' + t('pinHint') + '</span><button type="button" class="big go" id="lockpin" data-act="lockpin" disabled>' + t('lockIn') + '</button></div>';
  }
  if (q.kind === 'order') {
    if (s.role === 'audience') return head + '<p class="dim">' + t('lookTv') + '</p>';
    return head + '<p class="hint">' + t('orderHint') + '</p><div id="order" class="order"></div><div class="row"><button type="button" class="ghost" data-act="undo">' + t('undo') + '</button><button type="button" class="big go" id="sendorder" data-act="sendorder" disabled>' + t('send') + '</button></div>';
  }
  if (q.kind === 'hop') {
    if (s.role === 'audience') return head + '<p class="dim">' + t('lookTv') + '</p>';
    const path = s.myPath || [q.from];
    const cur = path[path.length - 1];
    const nb = (q.graph[cur] || []).slice().sort(function (a, b) { return q.names[a].localeCompare(q.names[b]); });
    const flagOf = function (id) { return s.pack === 'world' ? '<img class="flag-sm" src="/flags/' + id.toLowerCase() + '.svg" alt="">' : ''; };
    return head +
      '<div class="hop"><div class="hop-now"><small>' + t('hopYouAre') + '</small>' + flagOf(cur) + '<b>' + esc(q.names[cur]) + '</b></div>' +
      '<div class="hop-goal"><small>' + t('hopGoal') + '</small>' + flagOf(q.to) + '<b>' + esc(q.toName) + '</b></div></div>' +
      '<p class="trail">' + path.map(function (id) { return esc(q.names[id]); }).join(' › ') + ' <span class="dim">(' + (path.length - 1) + ' ' + t('hops') + ')</span></p>' +
      '<p class="hint">' + t('hopPick') + '</p><div class="opts hopopts">' + nb.map(function (id) {
        return '<button type="button" class="opt' + (id === q.to ? ' goal' : '') + (path.indexOf(id) >= 0 ? ' been' : '') + '" data-hop="' + id + '">' + flagOf(id) + '<span>' + esc(q.names[id]) + '</span></button>';
      }).join('') + '</div>' + (path.length > 1 ? '<button type="button" class="ghost" data-act="hopback">↩ ' + t('back') + '</button>' : '');
  }
  return head;
}

// ---------- reveal ----------
function revealScreen(s) {
  const r = s.reveal;
  const q = s.question;
  const me = r.me;
  let verdict, cls;
  if (s.role === 'audience' || !me) { verdict = ''; cls = ''; }
  else if (me.none) { verdict = t('noAnswer'); cls = 'none'; }
  else if (me.correct) { verdict = t('correct'); cls = 'ok'; }
  else if (me.points > 0) { verdict = t('nearly'); cls = 'near'; }
  else { verdict = t('wrong'); cls = 'bad'; }
  let detail = '';
  if (me && me.km !== undefined) detail = '<p class="km">' + (me.km === 0 ? t('onTarget') : t('kmAway', { n: fmt(me.km) })) + '</p>';
  if (me && me.hops !== undefined && r.kind === 'hop') detail = '<p class="km">' + me.hops + ' ' + t('hops') + '</p>';
  if (r.final) detail += '<p class="hint">' + (r.final.winner ? t('finalWon', { name: esc(nameOf(s, r.final.winner)) }) : t('finalMissed')) + '</p>';
  const flag = r.flag && s.pack === 'world' ? '<img class="flag-sm" src="/flags/' + r.flag.toLowerCase() + '.svg" alt="">' : '';
  return '<div class="center reveal ' + cls + '">' +
    (verdict ? '<div class="verdict pop">' + (cls === 'ok' ? emoji('🎉') : cls === 'near' ? emoji('🔥') : cls === 'none' ? emoji('⏱️') : emoji('❄️')) + '<h2>' + verdict + '</h2>' + (me && me.points ? '<b class="pts">+' + me.points + '</b>' : '') + '</div>' : '') +
    detail +
    (me && me.stamp ? '<div class="newstamp pop">' + emoji(catIcon(s, me.stamp)) + ' ' + t('newStamp') + '</div>' : '') +
    '<div class="answer"><small>' + t('theAnswer') + '</small><b>' + flag + esc(r.answer) + '</b>' + (me && me.label && !me.correct ? '<small class="dim">' + t('yourAnswer') + ': ' + esc(me.label) + '</small>' : '') + '</div>' +
    (s.noTv && (r.kind === 'pin') ? '<div id="revmap" class="revmap"></div>' : '') +
    '<div class="fact"><small>' + emoji('⭐') + ' ' + t('didYouKnow') + '</small><p>' + esc(r.fact) + '</p></div>' +
    (s.noTv ? othersResults(s) + continueBtn(s) : '') +
    '</div>';
}
function tvHint(s) { return s.noTv ? '' : '<p class="dim">' + t('lookTv') + '</p>'; }
function meReady(s) { const m = (s.players || []).filter(function (p) { return p.id === s.me.id; })[0]; return !!(m && m.ready); }
function continueBtn(s) {
  if (s.role !== 'player') return '';
  if (meReady(s)) return s.playerCount > 1 ? '<p class="dim waitrd">' + t('waitOthers') + '</p>' : '';
  return '<button type="button" class="big go cont" data-act="ready">' + t('continue') + ' ›</button>';
}
function lobbyNoTv(s) {
  const me = s.me, st = s.settings;
  const chip = function (k, v, label) { return '<button type="button" class="chip' + (st[k] === v ? ' on' : '') + '" data-nset="' + k + '" data-v="' + v + '"' + (me.vip ? '' : ' disabled') + '>' + label + '</button>'; };
  return '<div class="center"><div class="huge bob">' + emoji(me.avatar) + '</div><h2>' + t('youreIn') + '</h2>' +
    '<div class="roomcode"><small>' + t('inviteFriends') + '</small><b>' + s.code + '</b><button type="button" class="ghost sm" data-act="share">' + t('share') + '</button></div>' +
    '<div class="mini">' + (s.players || []).map(function (p) { return '<span class="mini-p" style="--c:' + p.color + '">' + emoji(p.avatar) + '<small>' + esc(p.name) + '</small></span>'; }).join('') + '</div>' +
    '<div class="nset"><label>' + t('pack') + '</label><div class="chips">' + chip('pack', 'world', emoji('🌍') + ' ' + t('packWorld')) + chip('pack', 'brazil', emoji('🇧🇷') + ' ' + t('packBrazil')) + '</div>' +
    '<label>' + t('length') + '</label><div class="chips">' + chip('length', 'short', t('lenShort')) + chip('length', 'normal', t('lenNormal')) + chip('length', 'long', t('lenLong')) + '</div></div>' +
    (me.vip ? '<button type="button" class="big go" data-act="start">' + t('soloStart') + '</button>' : '<p class="hint">' + t('waitVip', { name: esc(vipName(s)) }) + '</p>') + '</div>';
}
function othersResults(s) {
  const r = s.reveal;
  if (s.playerCount < 2) return '';
  return '<div class="lb">' + r.results.map(function (x) {
    const p = (s.players || []).filter(function (pl) { return pl.id === x.pid; })[0];
    if (!p) return '';
    const what = x.none ? t('noAnswer') : x.km !== undefined ? (x.km === 0 ? t('onTarget') : t('kmAway', { n: fmt(x.km) })) : x.hops !== undefined ? x.hops + ' ' + t('hops') : x.good !== undefined && !x.correct ? x.good + '/4' : esc(x.label || '');
    return '<div class="lb-row' + (x.correct ? ' ok' : '') + '"><span class="lb-av" style="--c:' + p.color + '">' + emoji(p.avatar) + '</span><b>' + esc(p.name) + '</b><span class="lb-what">' + (x.correct ? '✓ ' : '') + what + '</span><i>+' + x.points + '</i></div>';
  }).join('') + '</div>';
}
function leaderboard(s) {
  if (s.playerCount < 2) return '';
  const list = (s.players || []).slice().sort(function (a, b) { return b.stamps.length - a.stamps.length || b.score - a.score; });
  return '<div class="lb"><h3>' + t('scores') + '</h3>' + list.map(function (p, i) {
    return '<div class="lb-row' + (p.id === s.me.id ? ' me' : '') + '"><span class="lb-rk">' + (i + 1) + '</span><span class="lb-av" style="--c:' + p.color + '">' + emoji(p.avatar) + '</span><b>' + esc(p.name) + '</b><span class="lb-what">' + emoji('🧳') + ' ' + p.stamps.length + '/6</span><i>' + p.score + '</i></div>';
  }).join('') + '</div>';
}
function nameOf(s, pid) { const p = (s.players || []).filter(function (x) { return x.id === pid; })[0]; return p ? p.name : ''; }
function catIcon(s, id) { const c = s.cats.filter(function (x) { return x.id === id; })[0]; return c ? c.icon : '⭐'; }

// ---------- stamps ----------
function stampsScreen(s) {
  if (s.role === 'audience') {
    if (s.vote) {
      return '<div class="center"><h2>' + t('voteNext') + '</h2><div class="opts votes">' + s.vote.options.map(function (c) {
        return '<button type="button" class="opt vote' + (s.vote.mine === c.id ? ' on' : '') + '" style="--c:' + c.color + '" data-vote="' + c.id + '">' + emoji(c.icon) + '<span>' + esc(c.name) + '</span></button>';
      }).join('') + '</div>' + (s.vote.mine ? '<p class="hint">' + t('voted') + '</p>' : '') + '</div>';
    }
    return '<div class="center"><div class="huge">' + emoji('👀') + '</div><p>' + t('lookTv') + '</p></div>';
  }
  const me = s.me;
  const mine = (s.stamps.awarded || []).filter(function (a) { return a.pid === me.id; })[0];
  const book = s.cats.map(function (c) {
    const has = me.stamps.indexOf(c.id) >= 0;
    return '<div class="pp-st' + (has ? ' on' : '') + (mine && mine.cat === c.id ? ' fresh' : '') + '" style="--c:' + c.color + '">' + emoji(c.icon) + '<small>' + esc(c.name) + '</small></div>';
  }).join('');
  return '<div class="center"><h2>' + t('passport') + '</h2><div class="passport">' + book + '</div>' + (mine ? '<p class="newstamp pop">' + t('newStamp') + '</p>' : '') + '<p class="rank">' + (s.noTv && s.playerCount === 1 ? me.score + ' ' + t('points') : t('youAre', { n: me.rank }) + ' · ' + me.score + ' ' + t('points')) + '</p>' + (s.noTv ? leaderboard(s) + continueBtn(s) : '') + '</div>';
}

// ---------- podium ----------
function podiumScreen(s) {
  if (s.role === 'audience') return '<div class="center"><div class="huge">' + emoji('🏆') + '</div><h2>' + t('thanks') + '</h2></div>';
  const me = s.me;
  const row = (s.podium || []).filter(function (p) { return p.pid === me.id; })[0] || { rank: me.rank };
  const medal = row.rank === 1 ? '🥇' : row.rank === 2 ? '🥈' : row.rank === 3 ? '🥉' : '⭐';
  return '<div class="center"><div class="huge pop">' + emoji(medal) + '</div><h2>' + (row.rank === 1 ? t('winner') : t('youFinished', { n: row.rank })) + '</h2>' +
    '<p>' + me.score + ' ' + t('points') + ' · ' + t('learned', { n: row.correct || 0 }) + '</p>' + (s.noTv ? leaderboard(s) : '<p class="dim">' + t('thanks') + '</p>') +
    (me.vip ? '<button type="button" class="big go" data-act="again">' + t('playAgain') + '</button>' : '') + '</div>';
}

// ---------- after render: widgets ----------
function after(s) {
  if (s.noTv) phoneSounds(s);
  if (s.noTv && s.phase === 'reveal' && s.reveal && s.reveal.kind === 'pin') revealMap(s);
  const q = s.question;
  if (s.phase !== 'question' || !q || (s.myAnswer && s.myAnswer.locked)) {
    if (s.map && (s.phase === 'lobby' || s.phase === 'spin' || s.phase === 'stamps')) loadMap(s.map).catch(function () {}); // warm the cache
    return;
  }
  if (q.kind === 'mc' && q.typed) setupTyped(q);
  if (q.kind === 'pin') setupPin(s, q);
  if (q.kind === 'order' && s.role !== 'audience') { ui.order = []; drawOrder(q); }
}
// Map at the reveal (no TV): the target plus everyone's pins.
function revealMap(s) {
  const r = s.reveal, el = document.getElementById('revmap');
  if (!el) return;
  loadMap(s.question.map).then(function (m) {
    if (!document.getElementById('revmap')) return;
    const sm = new ShowMap(el, m);
    if (r.target.id) sm.highlight([r.target.id], 'hl-target');
    const tb = r.target.box;
    const tx = r.target.xy ? r.target.xy[0] : (tb[0][0] + tb[1][0]) / 2, ty = r.target.xy ? r.target.xy[1] : (tb[0][1] + tb[1][1]) / 2;
    let x0 = tb[0][0], y0 = tb[0][1], x1 = tb[1][0], y1 = tb[1][1];
    const pins = r.results.filter(function (x) { return x.xy; });
    pins.forEach(function (x) { x0 = Math.min(x0, x.xy[0]); y0 = Math.min(y0, x.xy[1]); x1 = Math.max(x1, x.xy[0]); y1 = Math.max(y1, x.xy[1]); });
    sm.view = sm.fitBox([x0, y0, Math.max(10, x1 - x0), Math.max(10, y1 - y0)], 1.5);
    sm.apply();
    const k = sm.scale();
    if (r.target.xy) sm.pinsG.insertAdjacentHTML('beforeend', '<g transform="translate(' + tx + ',' + ty + ') scale(' + k + ')"><circle r="12" fill="#ff006e" stroke="#fff" stroke-width="3"/></g>');
    pins.forEach(function (x) {
      const p = (s.players || []).filter(function (pl) { return pl.id === x.pid; })[0];
      if (!p) return;
      sm.lines.insertAdjacentHTML('beforeend', '<line x1="' + x.xy[0] + '" y1="' + x.xy[1] + '" x2="' + tx + '" y2="' + ty + '" stroke="' + p.color + '" stroke-width="' + 2 * k + '" stroke-dasharray="' + 5 * k + ' ' + 4 * k + '"/>');
      sm.pinsG.insertAdjacentHTML('beforeend', '<g class="drop" transform="translate(' + x.xy[0] + ',' + x.xy[1] + ') scale(' + k + ')">' + pinMarkup(p.color) + '</g>');
    });
  }).catch(function () {});
}
// Sound effects when there's no TV to play them (phones stay silent in TV games).
let lastSoundKey = '';
function phoneSounds(s) {
  const k = s.phase + s.round;
  if (k === lastSoundKey) return;
  lastSoundKey = k;
  const me = s.reveal && s.reveal.me;
  if (s.phase === 'spin' || s.phase === 'bonusIntro') sfx('land');
  if (s.phase === 'finalIntro') sfx('drumroll');
  if (s.phase === 'reveal' && me) sfx(me.correct ? 'correct' : me.points > 0 ? 'pin' : 'wrong');
  if (s.phase === 'reveal' && s.reveal.final && s.reveal.final.winner) sfx('fanfare', 0.4);
  if (s.phase === 'stamps' && (s.stamps.awarded || []).some(function (a) { return a.pid === s.me.id; })) sfx('stamp', 0.3);
  if (s.phase === 'podium') sfx('fanfare');
}
function norm(x) {
  x = String(x).toLowerCase();
  if (x.normalize) x = x.normalize('NFD').replace(/[̀-ͯ]/g, '');
  return x.replace(/[^a-z0-9 ]/g, '');
}
function setupTyped(q) {
  const input = document.getElementById('search'), box = document.getElementById('sugg');
  const list = q.typed.map(function (p) { return { id: p[0], label: p[1], n: norm(p[1]) }; });
  function draw() {
    const v = norm(input.value).trim();
    if (!v) { box.innerHTML = ''; return; }
    const starts = [], has = [];
    for (let i = 0; i < list.length; i++) {
      const it = list[i];
      if (it.n.indexOf(v) === 0 || it.n.indexOf(' ' + v) >= 0) starts.push(it); else if (it.n.indexOf(v) > 0) has.push(it);
    }
    const res = starts.concat(has).slice(0, 6);
    box.innerHTML = res.length ? res.map(function (it) { return '<button type="button" class="opt" data-ans="' + it.id + '">' + esc(it.label) + '</button>'; }).join('') : '<p class="dim">' + t('noMatch') + '</p>';
  }
  input.addEventListener('input', draw);
  setTimeout(function () { try { input.focus(); } catch (e) { /* ignore */ } }, 50);
}
function setupPin(s, q) {
  const el = document.getElementById('pinmap');
  const me = s.me;
  const noBorders = q.turbulence && me && q.turbulence.pid === me.id && q.turbulence.effect === 'noborders';
  loadMap(q.map).then(function (m) {
    if (!document.getElementById('pinmap') || key !== stateKey(S)) return;
    pinMap = new PinMap(el, m, {
      focus: q.view, noBorders: noBorders, color: me ? me.color : '#ff006e', minW: q.map === 'world' ? 25 : 40,
      onChange: function (p) {
        ui.pin = p;
        const b = document.getElementById('lockpin'); if (b) b.disabled = false;
        const h = document.getElementById('pinhint'); if (h) h.textContent = t('pinMove');
      },
    });
  }).catch(function () { el.innerHTML = '<p class="err">' + t('reconnecting') + '</p>'; });
}
function drawOrder(q) {
  const el = document.getElementById('order');
  el.innerHTML = q.items.map(function (o) {
    const n = ui.order.indexOf(o.id);
    return '<button type="button" class="ord' + (n >= 0 ? ' on' : '') + '" data-ord="' + o.id + '">' + (n >= 0 ? '<i>' + (n + 1) + '</i>' : '<i class="empty"></i>') +
      (o.flag ? '<img class="flag-sm" src="/flags/' + o.flag.toLowerCase() + '.svg" alt="">' : o.shape ? '<svg class="shape-sm" viewBox="0 0 200 200"><path d="' + o.shape + '"/></svg>' : '') + '<span>' + esc(o.label) + '</span></button>';
  }).join('');
  document.getElementById('sendorder').disabled = ui.order.length !== q.items.length;
}

// Countdown bar + small live bits, without re-rendering the screen.
function updateLive() {
  cancelAnimationFrame(timerRaf);
  if (!S || S.phase !== 'question') return;
  const bar = document.getElementById('tbar');
  if (!bar) return;
  (function loop() {
    if (!S || S.phase !== 'question') return;
    const left = S.paused ? S.pausedLeft : S.deadline - conn.serverNow();
    const frac = Math.max(0, Math.min(1, left / Math.max(1, S.dur)));
    bar.style.width = (frac * 100) + '%';
    bar.className = frac < 0.25 ? 'low' : '';
    if (S.noTv && !S.paused && !S.myAnswer) { const sec = Math.ceil(left / 1000); if (sec <= 5 && sec >= 1 && sec !== ui.beep) { ui.beep = sec; sfx(sec === 1 ? 'lastBeep' : 'beep'); } }
    timerRaf = requestAnimationFrame(loop);
  })();
}

// ---------------- input ----------------
function answer(value) {
  if (!S || !S.question || ui.sending) return;
  ui.sending = true;
  const btns = app.querySelectorAll('.opt, .big');
  for (let i = 0; i < btns.length; i++) btns[i].disabled = true;
  if (navigator.vibrate) try { navigator.vibrate(20); } catch (e) { /* ignore */ }
  conn.act({ type: 'answer', qid: S.question.id, value: value }).then(function (r) {
    ui.sending = false;
    if (!r.ok) { for (let i = 0; i < btns.length; i++) btns[i].disabled = false; }
  });
}
app.addEventListener('click', function (e) {
  if (S && S.noTv) initAudio();
  let el = e.target;
  while (el && el !== app && !(el.getAttribute && (el.getAttribute('data-act') || el.getAttribute('data-ans') || el.getAttribute('data-av') || el.getAttribute('data-lang') || el.getAttribute('data-level') || el.getAttribute('data-hop') || el.getAttribute('data-ord') || el.getAttribute('data-vote') || el.getAttribute('data-set') || el.getAttribute('data-nset')))) el = el.parentNode;
  if (!el || el === app || el.disabled) return;
  const a = el.getAttribute.bind(el);
  if (a('data-av')) { syncJoinInputs(); join.avatar = a('data-av'); return drawJoin(); }
  if (a('data-lang') && key === 'join') { syncJoinInputs(); lang = a('data-lang'); store.set('ma:lang', lang); return drawJoin(); }
  if (a('data-level') && key === 'join') { syncJoinInputs(); join.level = +a('data-level'); return drawJoin(); }
  if (a('data-set')) return settingsAction(a('data-set'), el.getAttribute('data-v'));
  if (a('data-nset')) { const m = { type: 'settings' }; m[a('data-nset')] = el.getAttribute('data-v'); return conn.act(m); }
  if (a('data-ans')) {
    el.className += ' picked';
    return answer(a('data-ans'));
  }
  if (a('data-hop')) {
    el.disabled = true;
    return conn.act({ type: 'hop', qid: S.question.id, to: a('data-hop') });
  }
  if (a('data-ord')) {
    const id = a('data-ord');
    if (ui.order.indexOf(id) < 0) ui.order.push(id);
    return drawOrder(S.question);
  }
  if (a('data-vote')) return conn.act({ type: 'vote', cat: a('data-vote') });
  switch (a('data-act')) {
    case 'solo': return doSolo();
    case 'ready': el.disabled = true; return conn.act({ type: 'ready' });
    case 'resume': el.disabled = true; return conn.act({ type: 'resume' });
    case 'pausegame': sheetOpen = false; return conn.act({ type: 'pause' });
    case 'mute': setMuted(!isMuted()); store.set('ma:mute', isMuted()); key = ''; return render();
    case 'share': return shareCode();
    case 'join': return doJoin(false);
    case 'watch': return doJoin(true);
    case 'start': el.disabled = true; return conn.act({ type: 'start' });
    case 'again': el.disabled = true; return conn.act({ type: 'again' });
    case 'lockpin': if (ui.pin) answer({ x: ui.pin.x, y: ui.pin.y }); return;
    case 'undo': ui.order.pop(); return drawOrder(S.question);
    case 'sendorder': return answer(ui.order.slice());
    case 'hopback': el.disabled = true; return conn.act({ type: 'hopBack', qid: S.question.id });
    case 'settings': sheetOpen = true; return openSettings();
    case 'closesheet': { sheetOpen = false; const sh = document.getElementById('sheet'); if (sh) sh.parentNode.removeChild(sh); return; }
    default: return undefined;
  }
});

// ---------------- settings sheet ----------------
function openSettings() {
  const old = document.getElementById('sheet'); if (old) old.parentNode.removeChild(old);
  const isPlayer = S && S.role === 'player';
  const lvl = isPlayer ? S.me.level : 0;
  const div = document.createElement('div');
  div.id = 'sheet'; div.className = 'sheet';
  div.innerHTML = '<div class="sheet-in"><h3>' + t('settings') + '</h3><label>' + t('language') + '</label><div class="chips">' +
    ['pt', 'en', 'es'].map(function (l) { return '<button type="button" class="chip' + (lang === l ? ' on' : '') + '" data-set="lang" data-v="' + l + '">' + LANG_LABELS[l] + '</button>'; }).join('') + '</div>' +
    (isPlayer ? '<label>' + t('level') + '</label><div class="chips">' + [1, 2, 3].map(function (n) { return '<button type="button" class="chip' + (lvl === n ? ' on' : '') + '" data-set="level" data-v="' + n + '"' + (S.phase === 'question' ? ' disabled' : '') + '>' + t('lv' + n) + '</button>'; }).join('') + '</div>' : '') +
    (S && S.noTv && S.me && S.me.vip && S.phase !== 'lobby' && S.phase !== 'podium' && !S.paused ? '<button type="button" class="ghost" data-act="pausegame">⏸ ' + t('pauseGame') + '</button>' : '') +
    '<div class="row"><button type="button" class="ghost" data-set="leave">' + t('leave') + '</button><button type="button" class="big" data-act="closesheet">' + t('close') + '</button></div></div>';
  app.appendChild(div);
}
function settingsAction(what, v) {
  if (what === 'lang') { lang = v; store.set('ma:lang', lang); conn.act({ type: 'profile', lang: v }); key = ''; }
  if (what === 'level') { conn.act({ type: 'profile', level: +v }); store.set('ma:level', +v); key = ''; }
  if (what === 'leave') {
    conn.call('leave', {}).catch(function () {});
    store.del('ma:session'); conn.setIdentity(null); S = null; key = ''; sheetOpen = false;
    return showJoin('');
  }
  openSettings();
}

boot();
