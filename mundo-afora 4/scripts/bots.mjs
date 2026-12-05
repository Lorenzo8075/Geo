// Plays full games with simulated phones to test the server.
// Usage: GAME_SPEED=10 node server/index.js  &  node scripts/bots.mjs [url] [players] [pack]
import { io } from 'socket.io-client';
const URL = process.argv[2] || 'http://localhost:3000';
const N = +(process.argv[3] || 6);
const PACK = process.argv[4] || 'world';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(new Date().toISOString().slice(14, 23), ...a);
const emit = (s, ev, msg) => new Promise((res, rej) => s.timeout(4000).emit(ev, msg, (err, r) => (err ? rej(err) : res(r))));
let aid = 0;
const phases = {};
let errors = 0;

const tv = io(URL, { transports: ['polling', 'websocket'] });
const created = await emit(tv, 'create', { lang: 'pt' });
const code = created.code;
log('room', code);
await emit(tv, 'act', { type: 'settings', pack: PACK, length: 'short' });
let tvState = null, lastPhaseKey = '';
tv.on('state', (s) => {
  tvState = s;
  const key = s.phase + s.round;
  if (key !== lastPhaseKey) {
    lastPhaseKey = key; phases[s.phase] = (phases[s.phase] || 0) + 1;
    let extra = '';
    if (s.phase === 'question') extra = `${s.question.cat} ${s.question.kind}: ${s.question.prompt}`;
    if (s.phase === 'reveal') extra = `answer=${s.reveal.answer} | ${s.reveal.fact} | correct=${s.reveal.results.filter((r) => r.correct).length}/${s.reveal.results.length}` + (s.reveal.final ? ' FINAL winner=' + s.reveal.final.winner : '');
    if (s.phase === 'stamps') extra = 'stamps: ' + s.players.map((p) => p.name + ':' + p.stamps.length + '/' + p.score).join(' ') + (s.vote ? ' VOTE ' + s.vote.options.map((o) => o.id) : '');
    if (s.phase === 'podium') extra = JSON.stringify(s.podium.slice(0, 3));
    if (s.phase === 'spin') extra = s.spin.cat.id + (s.spin.turbulence ? ' TURBULENCE ' + s.spin.turbulence.effect : '') + (s.spin.audiencePick ? ' (audience pick)' : '');
    log(`[TV] R${s.round}/${s.totalRounds} ${s.phase} ${extra}`);
  }
});

const langs = ['pt', 'en', 'es'];
async function makeBot(i, asAudience) {
  const s = io(URL, { transports: ['polling', 'websocket'] });
  const r = await emit(s, 'join', { code, name: (asAudience ? 'Fan' : 'Bot') + i, lang: langs[i % 3], level: 1 + (i % 3), asAudience });
  const bot = { s, token: r.token, role: r.role, i, answeredQ: null, state: r.state, skill: 0.4 + 0.1 * i };
  s.on('state', (st) => { bot.state = st; onState(bot); });
  return bot;
}
async function act(bot, msg) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try { const r = await emit(bot.s, 'act', { aid: 'b' + bot.i + '-' + ++aid, ...msg }); if (!r.ok && r.err !== 'late') { log('act err', bot.i, msg.type, r.err); } return r; }
    catch { log('retry', bot.i); }
  }
}
function onState(bot) {
  const st = bot.state;
  if (st.phase === 'stamps' && st.vote && bot.role === 'audience' && !st.vote.mine) act(bot, { type: 'vote', cat: st.vote.options[0].id });
  if (st.phase !== 'question' || !st.question || bot.answeredQ === st.question.id) return;
  const q = st.question;
  if (bot.role === 'player' && q.final && !(q.qualifiers || []).includes(st.me.id)) { bot.answeredQ = q.id; }
  bot.answeredQ = q.id;
  const delay = 300 + Math.random() * 1200;
  setTimeout(async () => {
    const good = Math.random() < bot.skill;
    if (q.kind === 'mc') {
      let value;
      if (q.typed) value = q.typed[Math.floor(Math.random() * q.typed.length)][0];
      else value = q.options[Math.floor(Math.random() * q.options.length)].id;
      await act(bot, { type: 'answer', qid: q.id, value });
    } else if (q.kind === 'pin') {
      const [x, y, w, h] = q.view;
      await act(bot, { type: 'answer', qid: q.id, value: { x: x + w * (good ? 0.5 : Math.random()), y: y + h * (good ? 0.5 : Math.random()) } });
    } else if (q.kind === 'order') {
      const ids = q.items.map((o) => o.id);
      await act(bot, { type: 'answer', qid: q.id, value: Math.random() < 0.5 ? ids : ids.reverse() });
    } else if (q.kind === 'hop' && bot.role === 'player') {
      // Greedy random walk; stops at target or after 8 hops.
      for (let k = 0; k < 8; k++) {
        const path = bot.state.myPath || [q.from];
        const last = path[path.length - 1];
        if (last === q.to || bot.state.phase !== 'question') break;
        const nb = q.graph[last] || [];
        const next = nb.includes(q.to) ? q.to : nb[Math.floor(Math.random() * nb.length)];
        await act(bot, { type: 'hop', qid: q.id, to: next });
        await sleep(150);
      }
    }
  }, delay);
}

const bots = [];
for (let i = 0; i < N; i++) bots.push(await makeBot(i, false));
const fans = [await makeBot(100, true), await makeBot(101, true)];
log('players', tvState.players.length, 'audience', tvState.audienceCount);
// VIP (first player) starts the game from the phone.
const startRes = await act(bots[0], { type: 'start' });
log('start by VIP', startRes.ok);

// Chaos: a phone drops mid-game and comes back with its token.
setTimeout(async () => {
  const b = bots[1];
  log('>>> bot1 disconnects');
  b.s.disconnect();
  await sleep(1500);
  const s2 = io(URL, { transports: ['polling'] });
  const r = await emit(s2, 'hello', { code, token: b.token, role: 'player' });
  log('<<< bot1 rejoined', r.ok, 'phase', r.state.phase, 'score', r.state.me.score);
  b.s = s2; b.state = r.state;
  s2.on('state', (st) => { b.state = st; onState(b); });
}, 8000);
// TV reload: re-attach with the host token.
setTimeout(async () => {
  log('>>> TV reloads');
  const t2 = io(URL);
  const r = await emit(t2, 'hello', { code, token: created.token, role: 'tv' });
  log('<<< TV re-attached', r.ok, r.state.phase);
  t2.close();
}, 12000);
// Pause / resume.
setTimeout(async () => { await emit(tv, 'act', { type: 'pause' }); log('paused'); await sleep(1500); await emit(tv, 'act', { type: 'resume' }); log('resumed'); }, 15000);

const t0 = Date.now();
while (!tvState || tvState.phase !== 'podium') {
  await sleep(500);
  if (Date.now() - t0 > 600000) { log('TIMEOUT'); errors++; break; }
}
// Validate every player's last state.
for (const b of bots) if (b.state.phase !== 'podium') { log('bot not on podium', b.i, b.state.phase); errors++; }
log('phases seen', JSON.stringify(phases));
log(errors ? 'FAIL' : 'PASS');
process.exit(errors ? 1 : 0);
