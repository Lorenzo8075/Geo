// No-TV mode test: one phone creates the room, an optional friend joins, both play to the end
// tapping "Continue". Also checks auto-pause when every phone disconnects.
// Usage: GAME_SPEED=4 npm start & node scripts/bots-notv.mjs [url] [players]
import { io } from 'socket.io-client';
const URL = process.argv[2] || 'http://localhost:3000';
const N = +(process.argv[3] || 1);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const emit = (s, ev, msg) => new Promise((res, rej) => s.timeout(4000).emit(ev, msg, (e, r) => (e ? rej(e) : res(r))));
const log = (...a) => console.log(new Date().toISOString().slice(14, 23), ...a);
let aid = 0, errors = 0;
const bots = [];
function attach(b) {
  b.s.on('state', (st) => { b.state = st; tick(b); });
}
async function act(b, msg) { try { return await emit(b.s, 'act', { aid: 'n' + ++aid, ...msg }); } catch { return { ok: false }; } }
let lastKey = '';
function tick(b) {
  const st = b.state;
  if (b.i === 0) {
    const k = st.phase + st.round;
    if (k !== lastKey) { lastKey = k; log(`R${st.round}/${st.totalRounds} ${st.phase}${st.paused ? ' (paused)' : ''}${st.question ? ' ' + st.question.cat : ''}${st.reveal && st.reveal.me ? ' me:' + st.reveal.me.points : ''}`); }
  }
  if (st.paused) return;
  if (['intro', 'spin', 'bonusIntro', 'finalIntro', 'reveal', 'stamps'].includes(st.phase)) {
    const k = st.phase + st.round;
    if (b.readyFor !== k) { b.readyFor = k; setTimeout(() => act(b, { type: 'ready' }), 1500); }
  }
  if (st.phase === 'question' && b.answered !== st.question.id && !st.myAnswer) {
    b.answered = st.question.id;
    const q = st.question;
    setTimeout(async () => {
      if (q.kind === 'mc') await act(b, { type: 'answer', qid: q.id, value: q.typed ? q.typed[0][0] : q.options[0].id });
      else if (q.kind === 'pin') await act(b, { type: 'answer', qid: q.id, value: { x: q.view[0] + q.view[2] / 2, y: q.view[1] + q.view[3] / 2 } });
      else if (q.kind === 'order') await act(b, { type: 'answer', qid: q.id, value: q.items.map((o) => o.id) });
      else if (q.kind === 'hop') { const nb = q.graph[q.from] || []; if (nb.length) await act(b, { type: 'hop', qid: q.id, to: nb.includes(q.to) ? q.to : nb[0] }); }
    }, 400);
  }
}
const s0 = io(URL);
const r = await emit(s0, 'createSolo', { name: 'Solo', lang: 'pt', level: 1 });
log('created', r.code, 'phase', r.state.phase, 'noTv', r.state.noTv, 'vip', r.state.me.vip);
const b0 = { i: 0, s: s0, token: r.token, state: r.state };
attach(b0); bots.push(b0);
for (let i = 1; i < N; i++) {
  const s = io(URL);
  const j = await emit(s, 'join', { code: r.code, name: 'Amigo' + i, lang: 'en', level: 2 });
  const b = { i, s, token: j.token, state: j.state }; attach(b); bots.push(b);
}
log('settings by VIP', (await act(b0, { type: 'settings', pack: 'brazil', length: 'short' })).ok);
log('start', (await act(b0, { type: 'start' })).ok);
// auto-pause test: everyone disconnects for 4 s mid-game
setTimeout(async () => {
  const before = b0.state.phase + b0.state.round;
  log('>>> all phones disconnect during', before);
  bots.forEach((b) => b.s.disconnect());
  await sleep(9000);
  for (const b of bots) {
    const s = io(URL);
    const h = await emit(s, 'hello', { code: r.code, token: b.token, role: 'player' });
    const after = h.state.phase + h.state.round;
    log('<<< back', b.i, 'game was at', after, '(same as before =', after === before, ')');
    if (b.i === 0 && after !== before && h.state.phase !== 'question') { log('EXPECTED the game to wait while everyone was away'); errors++; }
    b.s = s; b.state = h.state; attach(b);
  }
  await sleep(1500);
  log('after return paused =', b0.state.paused);
  if (b0.state.paused) { log('EXPECTED auto-resume'); errors++; }
}, 12000);
const t0 = Date.now();
while (b0.state.phase !== 'podium') { await sleep(400); if (Date.now() - t0 > 400000) { log('TIMEOUT'); errors++; break; } }
log('podium', JSON.stringify(b0.state.podium), 'minutes', ((Date.now() - t0) / 60000).toFixed(1));
log(errors ? 'FAIL' : 'PASS');
process.exit(errors ? 1 : 0);
