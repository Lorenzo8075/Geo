// Room + game state machine. The server is the single source of truth:
// phones and the TV only render the latest state they receive.
import crypto from 'node:crypto';
import { generate, questionView, scoreAnswer, PACKS, CATEGORIES, shuffle, rnd, placeName, typedList } from './packs.js';
import { safeLang, pick, brRegionName, BR_REGIONS } from './i18n.js';

export const MAX_PLAYERS = 8;
const AVATARS = ['🦜', '🐆', '🐒', '🐢', '🦥', '🐬', '🦩', '🐸', '🦁', '🐧', '🦊', '🐼', '🐨', '🦒', '🐙', '🦄'];
const COLORS = ['#ff595e', '#ff924c', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93', '#f15bb5', '#00bbf9'];
const ROUNDS = { short: 15, normal: 24, long: 32 };
const DUR = { intro: 4500, spin: 5200, bonusIntro: 6000, finalIntro: 6500, reveal: 9000, revealPin: 11000, revealHotcold: 14000, stamps: 6500, grace: 900 };
// No-TV rooms: phones show everything themselves, intros are quicker, and players tap
// "Continue" to move on (the longer timers are only a fallback).
const DUR_NOTV = { intro: 2500, spin: 2600, bonusIntro: 5000, finalIntro: 5000, reveal: 20000, revealPin: 25000, revealHotcold: 25000, stamps: 12000, grace: 900 };
const SPEED = Number(process.env.GAME_SPEED || 1); // tests run games faster
const BLOCK = /(merda|porra|caralho|puta|buceta|cu\b|foda|fdp|shit|fuck|bitch|dick|cunt|ass\b|mierda|puta|coño|pendejo|verga)/i;

const id = (n = 6) => crypto.randomBytes(n).toString('base64url').slice(0, n);
const now = () => Date.now();

export function cleanName(name, fallback) {
  let n = String(name || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 12);
  if (!n || BLOCK.test(n)) n = fallback;
  return n;
}

export class Room {
  constructor(code, onChange, opts = {}) {
    this.code = code;
    this.noTv = !!opts.noTv;
    this.hostToken = id(16);
    this.onChange = onChange;
    this.created = now();
    this.lastActivity = now();
    this.settings = { tvLang: 'pt', pack: 'world', length: this.noTv ? 'short' : 'normal', noTv: this.noTv };
    this.players = new Map();
    this.audience = new Map();
    this.tvConnected = 0;
    this.resetGame();
  }

  resetGame() {
    this.phase = 'lobby';
    this.endsAt = 0; this.deadline = 0;
    this.paused = false; this.pausedLeft = 0;
    this.round = 0;
    this.totalRounds = ROUNDS[this.settings.length] || ROUNDS.normal;
    this.queue = [];
    this.used = new Set();
    this.cur = null;
    this.spin = null;
    this.stampsAwarded = [];
    this.vote = null;
    this.nextCat = null;
    this.lastFinalRound = -99;
    this.lastTurbulence = -99;
    this.finalResult = null;
    this.bonusToggle = Math.random() < 0.5;
    for (const p of this.players.values()) { p.score = 0; p.stamps = new Set(); p.stats = { correct: 0, total: 0, km: [] }; }
  }

  touch() { this.lastActivity = now(); this.onChange(this); }

  // ---------- membership ----------
  addPlayer({ name, avatar, lang, level, asAudience }) {
    const active = [...this.players.values()];
    const token = id(16);
    if (asAudience || active.length >= MAX_PLAYERS) {
      const a = { id: 'a' + id(5), token, name: cleanName(name, 'Fã'), lang: safeLang(lang), connected: false, sockets: new Set(), votes: 0 };
      this.audience.set(a.id, a);
      this.touch();
      return { token, role: 'audience', id: a.id };
    }
    const used = new Set(active.map((p) => p.avatar));
    const av = AVATARS.includes(avatar) && !used.has(avatar) ? avatar : AVATARS.find((x) => !used.has(x));
    const usedColors = new Set(active.map((p) => p.color));
    const p = {
      id: 'p' + id(5), token, name: cleanName(name, av), avatar: av, color: COLORS.find((c) => !usedColors.has(c)) || rnd(COLORS),
      lang: safeLang(lang), level: [1, 2, 3].includes(+level) ? +level : 1,
      score: 0, stamps: new Set(), stats: { correct: 0, total: 0, km: [] }, connected: false, sockets: new Set(), joinedAt: now(),
    };
    this.players.set(p.id, p);
    this.touch();
    return { token, role: 'player', id: p.id };
  }
  findByToken(token) {
    for (const p of this.players.values()) if (p.token === token) return { role: 'player', who: p };
    for (const a of this.audience.values()) if (a.token === token) return { role: 'audience', who: a };
    return null;
  }
  get vip() {
    // Longest-connected player is the VIP who can start the game from their phone.
    const list = [...this.players.values()].sort((a, b) => a.joinedAt - b.joinedAt);
    return list.find((p) => p.connected) || list[0] || null;
  }
  roomLevel() {
    const lv = [...this.players.values()].map((p) => p.level);
    return lv.length ? Math.min(...lv) : 1;
  }

  get D() { return this.noTv ? DUR_NOTV : DUR; }

  // ---------- timing ----------
  setPhase(phase, duration, extra = {}) {
    this.phase = phase;
    this.ready = new Set();
    const t = now();
    duration = duration / SPEED;
    this.deadline = duration ? t + duration : 0;
    this.endsAt = duration ? t + duration + (extra.grace || 0) / SPEED : 0;
    this.phaseStart = t;
    this.touch();
  }
  tick() {
    if (this.paused || !this.endsAt) return;
    if (now() >= this.endsAt) this.advance();
  }
  pause() {
    if (this.paused || !this.endsAt) return;
    this.paused = true; this.pausedLeft = this.endsAt - now(); this.pausedDeadlineLeft = this.deadline - now();
    this.touch();
  }
  resume() {
    if (!this.paused) return;
    this.paused = false;
    const t = now();
    const pausedFor = t - (this.endsAt - this.pausedLeft);
    if (this.cur && this.phase === 'question') this.cur.started += pausedFor;
    this.phaseStart += pausedFor;
    this.endsAt = t + this.pausedLeft; this.deadline = t + this.pausedDeadlineLeft;
    this.touch();
  }

  // No-TV rooms pause by themselves when every phone is gone (screen locked, app closed)
  // and carry on when someone comes back.
  presenceChanged() {
    if (!this.noTv) return;
    const anyone = [...this.players.values()].some((p) => p.connected);
    if (!anyone && this.endsAt && !this.paused) { this.pause(); this.autoPaused = true; }
    else if (anyone && this.paused && this.autoPaused) { this.autoPaused = false; this.resume(); }
  }

  // ---------- flow ----------
  start() {
    if (this.phase !== 'lobby' && this.phase !== 'podium') return false;
    if (!this.players.size) return false;
    this.resetGame();
    this.setPhase('intro', this.D.intro);
    return true;
  }
  advance() {
    switch (this.phase) {
      case 'intro': return this.nextRound();
      case 'spin': case 'bonusIntro': case 'finalIntro': return this.ask();
      case 'question': return this.reveal();
      case 'reveal': return this.cur && this.cur.q.final ? this.afterFinal() : this.showStamps();
      case 'stamps': this.closeVote(); return this.nextRound();
      default: return undefined;
    }
  }
  catsForPack() { return PACKS[this.settings.pack].categories; }
  nextRound() {
    if (this.round >= this.totalRounds) return this.toPodium();
    if (process.env.FORCE_CATS) return this.forcedRound(process.env.FORCE_CATS.split(','));
    // Final Flight: someone has all six stamps.
    const qualifiers = [...this.players.values()].filter((p) => p.stamps.size >= 6);
    if (qualifiers.length && this.round - this.lastFinalRound >= 2) {
      this.round++;
      this.lastFinalRound = this.round;
      this.finalQualifiers = qualifiers.map((p) => p.id);
      this.spin = { cat: 'final' };
      return this.setPhase('finalIntro', this.D.finalIntro);
    }
    this.round++;
    if (this.round % 4 === 0) {
      this.bonusToggle = !this.bonusToggle;
      this.spin = { cat: this.bonusToggle ? 'hop' : 'hotcold' };
      return this.setPhase('bonusIntro', this.D.bonusIntro);
    }
    let cat = this.nextCat;
    this.nextCat = null;
    if (!this.queue.length) this.queue = shuffle(this.catsForPack());
    if (cat) this.queue = this.queue.filter((c) => c !== cat);
    else cat = this.queue.shift();
    // Turbulence: a playful handicap for the leader on visual rounds.
    let turbulence = null;
    const ranked = [...this.players.values()].sort((a, b) => b.score - a.score);
    const effect = { flags: 'blur', shapes: 'spin', pin: 'noborders' }[cat];
    if (effect && ranked.length >= 2 && ranked[0].score > ranked[1].score && this.round - this.lastTurbulence >= 3 && Math.random() < 0.4) {
      turbulence = { pid: ranked[0].id, effect };
      this.lastTurbulence = this.round;
    }
    this.spin = { cat, turbulence, audiencePick: !!this.votedCat };
    this.votedCat = null;
    this.setPhase('spin', this.D.spin);
  }
  // Test helper: FORCE_CATS=pin,hop,final runs those categories in order.
  forcedRound(list) {
    const cat = list[this.round % list.length];
    this.round++;
    if (cat === 'final') {
      this.finalQualifiers = [...this.players.keys()];
      this.spin = { cat: 'final' };
      return this.setPhase('finalIntro', this.D.finalIntro);
    }
    this.spin = { cat };
    if (cat === 'hop' || cat === 'hotcold') return this.setPhase('bonusIntro', this.D.bonusIntro);
    this.setPhase('spin', this.D.spin);
  }
  ask() {
    const cat = this.spin.cat;
    const q = generate(this.settings.pack, cat, { level: this.roomLevel(), used: this.used });
    this.cur = { q, answers: new Map(), crowd: new Map(), started: now(), turbulence: this.spin.turbulence || null, hop: new Map() };
    this.setPhase('question', q.duration, { grace: this.D.grace });
  }
  connectedPlayers() { return [...this.players.values()].filter((p) => p.connected); }
  maybeEndEarly() {
    if (this.phase !== 'question') return;
    const cps = this.connectedPlayers();
    const need = this.cur.q.final ? cps.filter((p) => this.finalQualifiers.includes(p.id)) : cps;
    if (need.length && need.every((p) => this.cur.answers.has(p.id))) {
      const t = now() + 1200;
      if (t < this.deadline) { this.deadline = t; this.endsAt = t; }
    }
  }
  reveal() {
    const { q, answers } = this.cur;
    const results = [];
    for (const p of this.players.values()) {
      let a = answers.get(p.id);
      if (q.kind === 'hop' && !a) {
        const path = this.cur.hop.get(p.id);
        if (path && path.length > 1) a = { value: path, at: now() };
      }
      if (!a) { results.push({ pid: p.id, points: 0, correct: false, none: true }); continue; }
      const frac = Math.max(0, Math.min(1, 1 - (a.at - this.cur.started) / (q.duration / SPEED)));
      const r = scoreAnswer(q, a.value, p.level, frac);
      const qualifies = !q.final || this.finalQualifiers.includes(p.id);
      if (q.final) r.points = 0;
      p.score += r.points;
      p.stats.total++;
      if (r.correct) p.stats.correct++;
      if (r.km !== undefined) p.stats.km.push(r.km);
      if (r.correct && !q.bonus && !q.final && this.catsForPack().includes(q.cat) && !p.stamps.has(q.cat)) {
        p.stamps.add(q.cat);
        r.stamp = q.cat;
      }
      results.push({ pid: p.id, value: a.value, qualifies, ...r });
    }
    // Crowd (audience) answers.
    let crowd = null;
    if (this.cur.crowd.size) {
      if (q.kind === 'mc') {
        const dist = {};
        for (const v of this.cur.crowd.values()) dist[v] = (dist[v] || 0) + 1;
        crowd = { kind: 'mc', dist, n: this.cur.crowd.size, right: dist[q.answer] || 0 };
      } else if (q.kind === 'pin') {
        const pts = [...this.cur.crowd.values()].filter((v) => v && typeof v.x === 'number');
        if (pts.length) {
          const x = pts.reduce((s, p) => s + p.x, 0) / pts.length, y = pts.reduce((s, p) => s + p.y, 0) / pts.length;
          const r = scoreAnswer(q, { x, y }, 2, 0);
          crowd = { kind: 'pin', xy: [x, y], km: r.km, n: pts.length };
        }
      }
    }
    this.cur.results = results;
    this.cur.crowdResult = crowd;
    if (q.final) {
      const winners = results.filter((r) => r.qualifies && r.correct).sort((a, b) => a.km - b.km);
      this.finalResult = winners.length ? { winner: winners[0].pid } : { winner: null };
    }
    const d = q.cat === 'hotcold' ? this.D.revealHotcold : q.kind === 'pin' || q.kind === 'hop' ? this.D.revealPin : this.D.reveal;
    this.setPhase('reveal', d);
  }
  showStamps() {
    this.stampsAwarded = this.cur.results.filter((r) => r.stamp).map((r) => ({ pid: r.pid, cat: r.stamp }));
    // Audience votes on the next category every other round.
    this.vote = null;
    if (this.audience.size && this.round % 2 === 1 && this.round < this.totalRounds) {
      // Offer categories still waiting in this cycle, so every category keeps coming up.
      let pool = this.queue.slice();
      if (pool.length < 3) pool = pool.concat(shuffle(this.catsForPack().filter((c) => !pool.includes(c))));
      const options = shuffle(pool.slice(0, 4)).slice(0, 3);
      this.vote = { options, tally: Object.fromEntries(options.map((c) => [c, 0])), voters: new Map() };
    }
    this.setPhase('stamps', this.D.stamps);
  }
  closeVote() {
    if (!this.vote) return;
    const entries = Object.entries(this.vote.tally).sort((a, b) => b[1] - a[1]);
    if (entries[0] && entries[0][1] > 0) { this.nextCat = entries[0][0]; this.votedCat = entries[0][0]; }
    this.vote = null;
  }
  afterFinal() {
    if (this.finalResult && this.finalResult.winner) return this.toPodium();
    this.finalResult = null;
    this.showStamps();
  }
  toPodium() {
    const winner = this.finalResult && this.finalResult.winner;
    const list = [...this.players.values()].sort((a, b) => (b.id === winner) - (a.id === winner) || b.stamps.size - a.stamps.size || b.score - a.score);
    this.podium = list.map((p, i) => ({ pid: p.id, rank: i + 1, score: p.score, stamps: p.stamps.size, correct: p.stats.correct, total: p.stats.total }));
    this.podiumWinnerByFlight = !!winner;
    this.setPhase('podium', 0);
  }

  // ---------- actions ----------
  act(role, who, msg) {
    const type = msg && msg.type;
    this.lastActivity = now();
    if (role === 'tv') return this.tvAct(msg);
    if (type === 'profile') {
      if (msg.lang) who.lang = safeLang(msg.lang);
      if (role === 'player' && [1, 2, 3].includes(+msg.level) && this.phase !== 'question') who.level = +msg.level;
      this.touch();
      return { ok: true };
    }
    if (role === 'player' && this.noTv) {
      const isVip = this.vip === who;
      if (type === 'ready') {
        if (!['intro', 'spin', 'bonusIntro', 'finalIntro', 'reveal', 'stamps'].includes(this.phase) || this.paused) return { ok: false, err: 'late' };
        this.ready.add(who.id);
        const everyone = this.connectedPlayers().every((p) => this.ready.has(p.id));
        if (everyone && now() - this.phaseStart > 1200) { if (this.phase === 'stamps') this.closeVote(); this.advance(); }
        else this.touch();
        return { ok: true };
      }
      if (type === 'settings' && isVip && (this.phase === 'lobby' || this.phase === 'podium')) {
        if (PACKS[msg.pack]) this.settings.pack = msg.pack;
        if (ROUNDS[msg.length]) { this.settings.length = msg.length; this.totalRounds = ROUNDS[msg.length]; }
        this.touch();
        return { ok: true };
      }
      if ((type === 'pause' || type === 'resume') && isVip) {
        this.autoPaused = false;
        if (type === 'pause') this.pause(); else this.resume();
        return { ok: true };
      }
    }
    if (role === 'player' && (type === 'start' || type === 'again')) {
      if (this.vip !== who) return { ok: false, err: 'not_vip' };
      if (type === 'again') { this.resetGame(); this.touch(); return { ok: true }; }
      return { ok: this.start() };
    }
    if (role === 'audience' && type === 'vote') {
      if (this.phase !== 'stamps' || !this.vote || !(msg.cat in this.vote.tally)) return { ok: false, err: 'late' };
      const prev = this.vote.voters.get(who.id);
      if (prev) this.vote.tally[prev]--;
      this.vote.tally[msg.cat]++;
      this.vote.voters.set(who.id, msg.cat);
      this.touch();
      return { ok: true };
    }
    if (this.phase !== 'question' || !this.cur || msg.qid !== this.cur.q.id) return { ok: false, err: 'late' };
    const q = this.cur.q;
    if (role === 'audience') {
      if (type === 'answer') { this.cur.crowd.set(who.id, msg.value); this.touch(); }
      return { ok: true };
    }
    if (this.cur.answers.has(who.id)) return { ok: true, dup: true };
    if (q.kind === 'hop') {
      const path = this.cur.hop.get(who.id) || [q.from];
      const last = path[path.length - 1];
      if (type === 'hop') {
        if (!(q.graph[last] || []).includes(msg.to)) return { ok: false, err: 'not_neighbor' };
        path.push(msg.to);
        this.cur.hop.set(who.id, path);
        if (msg.to === q.to) { this.cur.answers.set(who.id, { value: path.slice(), at: now() }); this.maybeEndEarly(); }
      } else if (type === 'hopBack') {
        if (path.length > 1) path.pop();
        this.cur.hop.set(who.id, path);
      }
      this.touch();
      return { ok: true };
    }
    if (type !== 'answer' || !validAnswer(q, msg.value)) return { ok: false, err: 'bad_answer' };
    this.cur.answers.set(who.id, { value: msg.value, at: now() });
    this.maybeEndEarly();
    this.touch();
    return { ok: true };
  }
  tvAct(msg) {
    switch (msg.type) {
      case 'settings':
        if (msg.tvLang) this.settings.tvLang = safeLang(msg.tvLang);
        if (this.phase === 'lobby' || this.phase === 'podium') {
          if (PACKS[msg.pack]) this.settings.pack = msg.pack;
          if (ROUNDS[msg.length]) { this.settings.length = msg.length; this.totalRounds = ROUNDS[msg.length]; }
        }
        break;
      case 'start': return { ok: this.start() };
      case 'pause': this.pause(); break;
      case 'resume': this.resume(); break;
      case 'skip': if (!this.paused && this.endsAt) this.advance(); break;
      case 'again': this.resetGame(); break;
      case 'end': if (this.phase !== 'lobby') this.toPodium(); break;
      case 'kick': {
        const p = this.players.get(msg.pid);
        if (p) { this.players.delete(p.id); for (const s of p.sockets) s.emit('kicked'); }
        break;
      }
      default: return { ok: false, err: 'unknown' };
    }
    this.touch();
    return { ok: true };
  }

  // ---------- views ----------
  timing() { return { phase: this.phase, deadline: this.deadline, dur: this.deadline ? this.deadline - this.phaseStart : 0, now: now(), paused: this.paused, pausedLeft: this.paused ? this.pausedDeadlineLeft : 0, round: this.round, totalRounds: this.totalRounds }; }
  catList(lang) {
    return this.catsForPack().map((c) => ({ id: c, icon: CATEGORIES[c].icon, color: CATEGORIES[c].color, name: pick(CATEGORIES[c].name, lang) }));
  }
  catInfo(c, lang) { const C = CATEGORIES[c]; return C ? { id: c, icon: C.icon, color: C.color, name: pick(C.name, lang), bonus: !!C.bonus } : null; }
  playerSummary(p) {
    return { id: p.id, name: p.name, avatar: p.avatar, color: p.color, score: p.score, stamps: [...p.stamps], connected: p.connected, level: p.level, lang: p.lang,
      answered: !!(this.phase === 'question' && this.cur && (this.cur.answers.has(p.id))), vip: this.vip === p };
  }
  answerText(q, value, lang) {
    if (value === undefined || value === null) return '';
    if (q.kind === 'mc') {
      for (const lv of [1, 2, 3]) { const o = q.options[lv].find((x) => x.id === value); if (o) return o.label(lang); }
      if (q.cat === 'regions' && BR_REGIONS[value]) return brRegionName(value, lang);
      if (q.typed) { const hit = typedList(q.typed, lang).find(([i]) => i === value); if (hit) return hit[1]; }
      return placeName(q.pack, value, lang);
    }
    if (q.kind === 'order' && Array.isArray(value)) return value.map((v) => placeName(q.pack, v, lang)).join(' › ');
    return '';
  }
  revealView(lang, forPid) {
    const { q, results, crowdResult } = this.cur;
    const v = {
      answer: q.answerLabel(lang), fact: q.fact(lang), kind: q.kind, cat: q.cat, answerId: q.answer, flag: q.flag || null,
      results: results.map((r) => ({ pid: r.pid, points: r.points, correct: r.correct, km: r.km, xy: r.xy, hops: r.hops, stamp: r.stamp, none: r.none, good: r.good, qualifies: r.qualifies, label: this.answerText(q, r.value, lang) })),
      crowd: crowdResult,
    };
    if (q.kind === 'pin') v.target = { id: q.target.id || null, xy: q.target.xy || null, box: q.target.box };
    if (q.kind === 'order') v.order = q.order;
    if (q.kind === 'hop') { v.optimal = q.optimal; v.optimalNames = q.optimal.map((id) => placeName(q.pack, id, lang)); }
    if (q.final) v.final = this.finalResult;
    if (forPid) v.me = v.results.find((r) => r.pid === forPid) || null;
    return v;
  }
  common(lang) {
    return { code: this.code, noTv: this.noTv, pack: this.settings.pack, map: PACKS[this.settings.pack].map, settings: this.settings, cats: this.catList(lang), ...this.timing() };
  }
  tvView() {
    const lang = this.settings.tvLang;
    const v = { role: 'tv', ...this.common(lang), lang, players: [...this.players.values()].map((p) => this.playerSummary(p)), audienceCount: this.audience.size, audienceOnline: [...this.audience.values()].filter((a) => a.connected).length };
    this.phaseData(v, lang, null);
    return v;
  }
  playerView(p) {
    const lang = p.lang;
    const players = [...this.players.values()];
    // Ranking rule everywhere: most stamps first, points break ties.
    const ranked = players.slice().sort((a, b) => b.stamps.size - a.stamps.size || b.score - a.score);
    const v = { role: 'player', ...this.common(lang), lang, me: { ...this.playerSummary(p), rank: ranked.indexOf(p) + 1 }, playerCount: players.length, players: players.map((x) => ({ id: x.id, name: x.name, avatar: x.avatar, color: x.color, vip: this.vip === x, score: x.score, stamps: [...x.stamps], connected: x.connected, ready: !!(this.ready && this.ready.has(x.id)) })) };
    this.phaseData(v, lang, p);
    return v;
  }
  audienceView(a) {
    const v = { role: 'audience', ...this.common(a.lang), lang: a.lang, me: { id: a.id, name: a.name, lang: a.lang }, playerCount: this.players.size, players: [...this.players.values()].map((x) => ({ id: x.id, name: x.name, avatar: x.avatar, color: x.color, score: x.score, stamps: [...x.stamps] })) };
    this.phaseData(v, a.lang, null, a);
    return v;
  }
  phaseData(v, lang, player, aud) {
    const ph = this.phase;
    if (ph === 'spin' || ph === 'bonusIntro' || ph === 'finalIntro') {
      v.spin = { cat: this.catInfo(this.spin.cat, lang), turbulence: this.spin.turbulence || null, audiencePick: !!this.spin.audiencePick };
      if (ph === 'finalIntro') v.spin.qualifiers = this.finalQualifiers;
    }
    if ((ph === 'question' || ph === 'reveal') && this.cur) {
      const q = this.cur.q;
      const level = player ? player.level : 2;
      v.question = questionView(q, lang, level, !player && !aud);
      v.question.catInfo = this.catInfo(q.cat, lang);
      v.question.answeredCount = this.cur.answers.size;
      if (q.final) v.question.qualifiers = this.finalQualifiers;
      if (this.cur.turbulence) v.question.turbulence = this.cur.turbulence;
      if (player) {
        const a = this.cur.answers.get(player.id);
        v.myAnswer = a ? { value: a.value, locked: true } : null;
        if (q.kind === 'hop') v.myPath = this.cur.hop.get(player.id) || [q.from];
      }
      if (aud) v.myAnswer = this.cur.crowd.has(aud.id) ? { value: this.cur.crowd.get(aud.id), locked: true } : null;
    }
    if (ph === 'reveal' && this.cur && this.cur.results) v.reveal = this.revealView(lang, player && player.id);
    if (ph === 'stamps') {
      v.stamps = { awarded: this.stampsAwarded };
      if (this.vote) v.vote = { options: this.vote.options.map((c) => this.catInfo(c, lang)), tally: this.vote.tally, mine: aud ? this.vote.voters.get(aud.id) || null : null };
    }
    if (ph === 'podium') { v.podium = this.podium; v.byFlight = this.podiumWinnerByFlight; }
  }
}

function validAnswer(q, value) {
  if (q.kind === 'mc') return typeof value === 'string' && value.length < 8;
  if (q.kind === 'pin') return value && typeof value.x === 'number' && typeof value.y === 'number' && isFinite(value.x) && isFinite(value.y);
  if (q.kind === 'order') return Array.isArray(value) && value.length === q.order.length && q.order.every((id) => value.includes(id));
  return false;
}
