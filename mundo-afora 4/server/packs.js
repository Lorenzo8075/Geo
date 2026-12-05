// Question packs (World, Brasil) and question generators.
// A generated question is language-neutral: text fields are functions of the language,
// so every phone (and the TV) gets the question in its own language.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as d3 from 'd3-geo';
import { placeVars, countryName, capitalName, languageName, currencyName, subregionName, brRegionName, BR_REGIONS, pick, t, ordinal, fmtNum, LANGS } from './i18n.js';
import { WORLD_CULTURE, BR_CULTURE, WORLD_LANDMARKS, BR_LANDMARKS } from './content.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const load = (f) => JSON.parse(fs.readFileSync(path.join(here, '..', 'data', f), 'utf8'));

// ---------- helpers ----------
export const rnd = (a) => a[Math.floor(Math.random() * a.length)];
export function shuffle(a) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const R = 6371;
function haversine([lon1, lat1], [lon2, lat2]) {
  const toR = Math.PI / 180;
  const dLat = (lat2 - lat1) * toR, dLon = (lon2 - lon1) * toR;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * toR) * Math.cos(lat2 * toR) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}
function distanceToGeometry(lonlat, geometry) {
  if (d3.geoContains({ type: 'Feature', geometry }, lonlat)) return 0;
  let best = Infinity;
  const polys = geometry.type === 'MultiPolygon' ? geometry.coordinates : [geometry.coordinates];
  for (const poly of polys) for (const ring of poly) for (const p of ring) { const d = haversine(lonlat, p); if (d < best) best = d; }
  return best;
}
const ratioText = (x) => (x >= 10 ? Math.round(x) : Math.round(x * 10) / 10);

// Tier weights for picking question targets, by the room's level (lowest level among players).
const TIER_WEIGHTS = { 1: [0.8, 0.2, 0], 2: [0.4, 0.5, 0.1], 3: [0.2, 0.4, 0.4] };
function pickTarget(list, roomLevel, used) {
  const w = TIER_WEIGHTS[roomLevel] || TIER_WEIGHTS[1];
  for (let attempt = 0; attempt < 40; attempt++) {
    const r = Math.random();
    const tier = r < w[0] ? 1 : r < w[0] + w[1] ? 2 : 3;
    const cands = list.filter((p) => p.tier === tier && !used.has(p.id));
    if (cands.length) return rnd(cands);
  }
  const rest = list.filter((p) => !used.has(p.id));
  return rnd(rest.length ? rest : list);
}

// Options by level: Mirim 3, Explorador 4, Mestre 6 (or typed with autocomplete).
// distractors must be ordered easiest first.
function levelOptions(answerOpt, distractors) {
  const d = distractors.slice(0, 5);
  return {
    1: shuffle([answerOpt, d[0], d[1]].filter(Boolean)),
    2: shuffle([answerOpt, d[0], d[2] || d[1], d[3] || d[1]].filter((x, i, a) => x && a.indexOf(x) === i)),
    3: shuffle([answerOpt, ...d].filter((x, i, a) => x && a.indexOf(x) === i)),
  };
}
// Easy distractors come from other parts of the world and are well known; hard ones are neighbors.
function pickDistractors(answer, pool, n = 5, sameKey = 'subregion') {
  const others = pool.filter((p) => p.id !== answer.id);
  const far = shuffle(others.filter((p) => p.region !== answer.region && p.tier === 1));
  const near = shuffle(others.filter((p) => p[sameKey] === answer[sameKey]));
  const mid = shuffle(others.filter((p) => p.region === answer.region && p[sameKey] !== answer[sameKey]));
  if (far.length < 2) far.push(...mid.splice(0, 2 - far.length));
  const out = [];
  const add = (p) => { if (p && !out.includes(p) && out.length < n) out.push(p); };
  add(far[0]); add(far[1]); add(mid[0] || far[2]); add(near[0] || mid[1]); add(near[1] || mid[2] || far[3]);
  for (const p of shuffle(others)) add(p);
  return out;
}

// ---------- WORLD pack ----------
const W = load('world.json');
const worldPlaces = W.countries.map((c) => ({ ...c, kind: 'country', name: (l) => countryName(c.id, l), capName: (l) => (c.capital ? capitalName(c.capital, l) : '') }));
const byArea = worldPlaces.slice().sort((a, b) => b.area - a.area);
worldPlaces.forEach((p) => { p.areaRank = byArea.indexOf(p) + 1; });
const worldById = new Map(worldPlaces.map((p) => [p.id, p]));
const NO_CAPITAL_Q = new Set(['BO', 'YE', 'CI', 'ZA', 'NL', 'MC', 'SG', 'VA', 'KW', 'LU']);
const flagPool = worldPlaces.filter((p) => p.hasFlag);
const capitalPool = worldPlaces.filter((p) => p.capital && !NO_CAPITAL_Q.has(p.id) && p.capName('en') !== p.name('en'));
const shapePool = worldPlaces.filter((p) => p.shape && p.tier <= 2 && !p.smallOnMap);
const pinPool = worldPlaces.filter((p) => p.hasGeo && !p.smallOnMap);
const finalPool = pinPool.filter((p) => p.tier <= 2);
const worldProj = d3.geoNaturalEarth1().scale(W.projection.scale).translate(W.projection.translate);

// ---------- BRAZIL pack ----------
const B = load('brazil.json');
const BR_TIER = { SP: 1, RJ: 1, MG: 1, BA: 1, AM: 1, RS: 1, PR: 1, SC: 1, PE: 1, CE: 1, DF: 1, PA: 1, GO: 1, MT: 2, MS: 2, ES: 2, MA: 2, RN: 2, PB: 2, AL: 2, SE: 2, PI: 2, TO: 2, AC: 3, AP: 3, RO: 3, RR: 3 };
const brPlaces = B.states.map((s) => ({ ...s, kind: 'state', tier: BR_TIER[s.id] || 2, subregion: s.region, regionKey: s.region, region: 'BR', name: () => s.name, capName: () => s.capital }));
const brByArea = brPlaces.slice().sort((a, b) => b.area - a.area);
brPlaces.forEach((p) => { p.areaRank = brByArea.indexOf(p) + 1; });
const brById = new Map(brPlaces.map((p) => [p.id, p]));
const brProj = d3.geoMercator().scale(B.projection.scale).translate(B.projection.translate);

const V = (p, l, prefix) => placeVars(p.id, p.name(l), p.kind, l, prefix);

// ---------- facts ----------
const popFact = (p, c, lang) => (p.pop < 1 ? t(lang, 'f_pop_k', { ...c, k: fmtNum(Math.round(p.pop * 100) * 10, lang) }) : t(lang, 'f_pop', { ...c, pop: fmtNum(p.pop, lang) }));
function worldFactKey(p, avoid) {
  const keys = [];
  if (p.capital && avoid !== 'capital' && !NO_CAPITAL_Q.has(p.id)) keys.push('capital');
  if (p.areaRank <= 20) keys.push('rank', 'rank');
  if (p.pop) keys.push('pop');
  if (p.landlocked) keys.push('landlocked', 'landlocked');
  else if (!p.borders.length) keys.push('island');
  else keys.push('borders');
  keys.push('where');
  if (p.tier <= 2 && p.languages.length && p.languages[0] !== 'eng') keys.push('lang');
  if (p.tier <= 2 && p.currency) keys.push('money');
  return rnd(keys);
}
function worldFact(p, key, lang) {
  const c = V(p, lang);
  switch (key) {
    case 'capital': return t(lang, 'f_capital', { ...c, cap: p.capName(lang) });
    case 'rank': return t(lang, 'f_rank', { ...c, n: ordinal(p.areaRank, lang) });
    case 'pop': return popFact(p, c, lang);
    case 'landlocked': return t(lang, 'f_landlocked', { ...c });
    case 'island': return t(lang, 'f_island', { ...c });
    case 'borders': return t(lang, p.borders.length === 1 ? 'f_borders_1' : 'f_borders', { ...c, n: p.borders.length });
    case 'lang': return t(lang, 'f_lang', { ...c, l: languageName(p.languages[0], lang) });
    case 'money': return t(lang, 'f_money', { ...c, m: lang === 'en' ? currencyName(p.currency, lang) : currencyName(p.currency, lang).toLowerCase() });
    default: return t(lang, 'f_where', { ...c, r: subregionName(p.subregion, lang) });
  }
}
function brFactKey(p, avoid) {
  const keys = ['pop', 'borders', 'region'];
  if (p.areaRank <= 8) keys.push('rank');
  if (avoid !== 'capital' && p.capital !== p.name()) keys.push('capital', 'capital');
  if (avoid === 'region') keys.splice(keys.indexOf('region'), 1);
  return rnd(keys);
}
function brFact(p, key, lang) {
  const c = V(p, lang);
  switch (key) {
    case 'capital': return t(lang, 'f_capital', { ...c, cap: p.capital });
    case 'rank': return t(lang, 'f_rank_state', { ...c, n: ordinal(p.areaRank, lang) });
    case 'pop': return popFact(p, c, lang);
    case 'borders': return t(lang, p.borders.length === 1 ? 'f_borders_state_1' : 'f_borders_state', { ...c, n: p.borders.length });
    default: return t(lang, 'f_region_state', { ...c, r: brRegionName(p.regionKey, lang) });
  }
}

// ---------- packs ----------
const CAT = {
  flags: { icon: '🚩', color: '#e8505b', name: { en: 'Flags', pt: 'Bandeiras', es: 'Banderas' } },
  capitals: { icon: '🏛️', color: '#7b5cff', name: { en: 'Capitals', pt: 'Capitais', es: 'Capitales' } },
  pin: { icon: '📍', color: '#ff9f1c', name: { en: 'Pin It!', pt: 'Crava no Mapa', es: '¡Márcalo!' } },
  shapes: { icon: '🗺️', color: '#2ec4b6', name: { en: 'Shapes', pt: 'Formatos', es: 'Formas' } },
  compare: { icon: '📊', color: '#3a86ff', name: { en: 'Bigger or Smaller', pt: 'Maior ou Menor', es: 'Mayor o Menor' } },
  culture: { icon: '🌮', color: '#43aa8b', name: { en: 'Culture', pt: 'Cultura', es: 'Cultura' } },
  regions: { icon: '🧭', color: '#e8505b', name: { en: 'Regions', pt: 'Regiões', es: 'Regiones' } },
  hotcold: { icon: '🔥', color: '#ff006e', name: { en: 'Hot & Cold', pt: 'Quente ou Frio', es: 'Frío o Caliente' }, bonus: true },
  hop: { icon: '🦘', color: '#8338ec', name: { en: 'Border Hop', pt: 'Pula Fronteira', es: 'Salta Fronteras' }, bonus: true },
  final: { icon: '✈️', color: '#ffbe0b', name: { en: 'Final Flight', pt: 'Voo Final', es: 'Vuelo Final' } },
};
export const CATEGORIES = CAT;

export const PACKS = {
  world: { id: 'world', map: 'world', categories: ['flags', 'capitals', 'pin', 'shapes', 'compare', 'culture'], places: worldPlaces, byId: worldById, proj: worldProj, mapW: 1000, mapH: 520 },
  brazil: { id: 'brazil', map: 'brazil', categories: ['capitals', 'pin', 'shapes', 'regions', 'compare', 'culture'], places: brPlaces, byId: brById, proj: brProj, mapW: 800, mapH: 800 },
};
PACKS.world.fact = (p, key, l) => worldFact(p, key, l);
PACKS.world.factKey = worldFactKey;
PACKS.brazil.fact = (p, key, l) => brFact(p, key, l);
PACKS.brazil.factKey = brFactKey;

const placeOpt = (p) => ({ id: p.id, label: (l) => p.name(l) });
const capOpt = (p) => ({ id: p.id, label: (l) => p.capName(l) });

// Pin views: a focus box the phone zooms to, with the target placed off-center at random.
function focusBox(pack, target, level) {
  const [W0, H0] = [pack.mapW, pack.mapH];
  const sizes = pack.id === 'world' ? { 1: 320, 2: 540, 3: W0 } : { 1: 460, 2: 640, 3: W0 };
  const w = sizes[level], h = pack.id === 'world' ? w * 0.52 : w;
  if (w >= W0) return [0, 0, W0, H0];
  const [[x0, y0], [x1, y1]] = target;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const ox = (Math.random() - 0.5) * w * 0.5, oy = (Math.random() - 0.5) * h * 0.5;
  let bx = cx - w / 2 + ox, by = cy - h / 2 + oy;
  bx = Math.max(0, Math.min(W0 - w, bx)); by = Math.max(0, Math.min(H0 - h, by));
  return [bx, by, w, h].map((n) => Math.round(n));
}

let QID = 1;
const base = (pack, cat, extra) => ({ id: QID++, pack: pack.id, cat, duration: 20000, ...extra });

// ---- generators ----
function genFlags(pack, ctx) {
  const p = pickTarget(flagPool, ctx.level, ctx.used);
  const ds = pickDistractors(p, flagPool);
  const factKey = pack.factKey(p);
  const common = { answer: p.id, answerLabel: (l) => p.name(l), flag: p.id, fact: (l) => pack.fact(p, factKey, l), place: p.id };
  if (Math.random() < 0.7) {
    return base(pack, 'flags', { kind: 'mc', prompt: (l) => t(l, 'q_flag'), visual: { type: 'flag', code: p.id }, options: levelOptions(placeOpt(p), ds.map(placeOpt)), typed: 'countries', ...common });
  }
  const fo = (x) => ({ id: x.id, flag: x.id, label: (l) => x.name(l) });
  return base(pack, 'flags', { kind: 'mc', optStyle: 'flag', prompt: (l) => t(l, 'q_flag_rev', V(p, l)), visual: { type: 'name', text: (l) => p.name(l) }, options: levelOptions(fo(p), ds.map(fo)), ...common });
}

function genCapitals(pack, ctx) {
  const pool = pack.id === 'world' ? capitalPool : pack.places.filter((s) => s.capital !== s.name());
  const p = pickTarget(pool, ctx.level, ctx.used);
  const ds = pickDistractors(p, pool);
  const fk = pack.factKey(p, 'capital');
  const fact = (l) => pack.fact(p, fk, l);
  const reverseOk = p.capName('en') !== p.name('en');
  const state = pack.id === 'brazil';
  if (Math.random() < 0.55 || !reverseOk) {
    return base(pack, 'capitals', { kind: 'mc', prompt: (l) => t(l, state ? 'q_state_capital' : 'q_capital', V(p, l)), visual: { type: 'name', text: (l) => p.name(l), sub: state ? null : { flag: p.id } }, options: levelOptions(capOpt(p), ds.map(capOpt)), typed: state ? 'brCapitals' : 'capitals', answer: p.id, answerLabel: (l) => p.capName(l), fact, place: p.id, flag: state ? null : p.id });
  }
  return base(pack, 'capitals', { kind: 'mc', prompt: (l) => t(l, state ? 'q_state_capital_rev' : 'q_capital_rev', { cap: p.capName(l) }), visual: { type: 'name', text: (l) => p.capName(l) }, options: levelOptions(placeOpt(p), ds.map(placeOpt)), typed: state ? 'states' : 'countries', answer: p.id, answerLabel: (l) => p.name(l), fact, place: p.id, flag: state ? null : p.id });
}

function genShapes(pack, ctx) {
  const pool = pack.id === 'world' ? shapePool : pack.places;
  const p = pickTarget(pool, ctx.level, ctx.used);
  const ds = pickDistractors(p, pool);
  const fk = pack.factKey(p);
  return base(pack, 'shapes', { kind: 'mc', prompt: (l) => t(l, pack.id === 'brazil' ? 'q_shape_state' : 'q_shape'), visual: { type: 'shape', d: p.shape }, options: levelOptions(placeOpt(p), ds.map(placeOpt)), typed: pack.id === 'brazil' ? 'states' : 'countries', answer: p.id, answerLabel: (l) => p.name(l), fact: (l) => pack.fact(p, fk, l), place: p.id, flag: pack.id === 'world' ? p.id : null });
}

function genPin(pack, ctx, opts = {}) {
  const pool = opts.final ? (pack.id === 'world' ? finalPool : pack.places.filter((p) => p.tier <= 2)) : pack.id === 'world' ? pinPool : pack.places;
  const p = pickTarget(pool, ctx.level, ctx.used);
  const fk = pack.factKey(p);
  const tol = pack.id === 'world' ? { 1: 2500, 2: 1800, 3: 1200 } : { 1: 700, 2: 500, 3: 350 };
  const finalRadius = pack.id === 'world' ? { 1: 400, 2: 200, 3: 0 } : { 1: 150, 2: 60, 3: 0 };
  const views = { 1: focusBox(pack, p.bounds, 1), 2: focusBox(pack, p.bounds, 2), 3: focusBox(pack, p.bounds, 3) };
  const key = opts.final ? 'q_final' : pack.id === 'brazil' ? 'q_pin_state' : 'q_pin';
  return base(pack, opts.final ? 'final' : 'pin', {
    kind: 'pin', duration: 25000, map: pack.map, final: !!opts.final,
    prompt: (l) => t(l, key, V(p, l)), visual: { type: 'pin', text: (l) => p.name(l) },
    target: { id: p.id, geometry: p.geometry, box: p.bounds }, views, tol, finalRadius,
    answer: p.id, answerLabel: (l) => p.name(l), fact: (l) => pack.fact(p, fk, l), place: p.id, flag: pack.id === 'world' ? p.id : null,
  });
}

function genHotCold(pack, ctx) {
  const list = pack.id === 'world' ? WORLD_LANDMARKS : BR_LANDMARKS;
  const lm = rnd(list.filter((x) => !ctx.used.has('lm:' + x.n.en)).length ? list.filter((x) => !ctx.used.has('lm:' + x.n.en)) : list);
  const [lat, lng] = lm.ll;
  const xy = pack.proj([lng, lat]);
  const box = [[xy[0] - 2, xy[1] - 2], [xy[0] + 2, xy[1] + 2]];
  const tol = pack.id === 'world' ? { 1: 3000, 2: 2200, 3: 1500 } : { 1: 900, 2: 600, 3: 400 };
  return base(pack, 'hotcold', {
    kind: 'pin', bonus: true, duration: 25000, map: pack.map, emoji: lm.e, usedKey: 'lm:' + lm.n.en,
    prompt: (l) => t(l, 'q_hotcold', { c: pick(lm.n, l) }), visual: { type: 'pin', text: (l) => pick(lm.n, l), emoji: lm.e },
    target: { ll: [lng, lat], xy, box }, views: { 1: focusBox(pack, box, 1), 2: focusBox(pack, box, 2), 3: focusBox(pack, box, 3) }, tol,
    answerLabel: (l) => { const s = pick(lm.n, l); return s.charAt(0).toUpperCase() + s.slice(1); }, fact: (l) => pick(lm.f, l),
  });
}

function genCompare(pack, ctx) {
  const pool = pack.places.filter((p) => p.tier <= Math.max(2, ctx.level) && (pack.id === 'brazil' || (p.hasGeo && p.area > 5000)));
  const r = Math.random();
  if (r < 0.3) return genOrder(pack, ctx, pool);
  const byPop = r < 0.6;
  const cand = byPop ? pool.filter((p) => p.pop) : pool;
  const minRatio = ctx.level === 1 ? 2 : 1.3;
  for (let i = 0; i < 60; i++) {
    const a = pickTarget(cand, ctx.level, ctx.used), b = rnd(cand);
    if (a.id === b.id) continue;
    const va = byPop ? a.pop : a.area, vb = byPop ? b.pop : b.area;
    const ratio = Math.max(va, vb) / Math.min(va, vb);
    if (ratio < minRatio || ratio > 40) continue;
    const win = va > vb ? a : b, lose = va > vb ? b : a;
    const items = shuffle([a, b]).map((p) => ({ id: p.id, label: (l) => p.name(l), flag: pack.id === 'world' ? p.id : null, shape: p.shape || null }));
    return base(pack, 'compare', {
      kind: 'mc', optStyle: 'pair', prompt: (l) => t(l, byPop ? 'q_morepeople' : 'q_bigger'), visual: { type: 'pair', items, metric: byPop ? 'pop' : 'area' },
      options: { 1: items, 2: items, 3: items }, answer: win.id, answerLabel: (l) => win.name(l), place: win.id,
      fact: (l) => t(l, byPop ? 'f_more_people' : 'f_area', { ...V(win, l, 'a'), ...V(lose, l, 'b'), x: fmtNum(ratioText(ratio), l) }),
    });
  }
  return genOrder(pack, ctx, pool);
}

function genOrder(pack, ctx, pool) {
  for (let i = 0; i < 200; i++) {
    const picked = shuffle(pool).slice(0, 4).sort((a, b) => b.area - a.area);
    let ok = true;
    for (let k = 0; k < 3; k++) if (picked[k].area / picked[k + 1].area < 1.4) ok = false;
    if (picked[0].area / picked[3].area > 300) ok = false;
    if (!ok) continue;
    const items = shuffle(picked).map((p) => ({ id: p.id, label: (l) => p.name(l), flag: pack.id === 'world' ? p.id : null, shape: p.shape || null }));
    const big = picked[0];
    return base(pack, 'compare', {
      kind: 'order', duration: 30000, prompt: (l) => t(l, 'q_order'), visual: { type: 'order', items },
      items, order: picked.map((p) => p.id), answerLabel: (l) => picked.map((p) => p.name(l)).join(' › '),
      fact: (l) => t(l, 'f_area', { ...V(big, l, 'a'), ...V(picked[3], l, 'b'), x: fmtNum(ratioText(big.area / picked[3].area), l) }),
    });
  }
  throw new Error('could not build order question');
}

function genCulture(pack, ctx) {
  const list = pack.id === 'world' ? WORLD_CULTURE : BR_CULTURE;
  const fresh = list.filter((x) => !ctx.used.has('cu:' + x.q.en));
  const item = rnd(fresh.length ? fresh : list);
  const P = (id) => pack.byId.get(id);
  const ans = P(item.a);
  const wrong = item.w.map(P).filter(Boolean);
  const extra = pickDistractors(ans, pack.places).filter((p) => !wrong.includes(p));
  const all = [wrong[0], wrong[1], wrong[2], extra[0], extra[1]].filter(Boolean).map(placeOpt);
  return base(pack, 'culture', {
    kind: 'mc', emoji: item.e, usedKey: 'cu:' + item.q.en, prompt: (l) => pick(item.q, l), visual: { type: 'emoji', emoji: item.e },
    options: { 1: shuffle([placeOpt(ans), all[0], all[1]]), 2: shuffle([placeOpt(ans), all[0], all[1], all[2]]), 3: shuffle([placeOpt(ans), ...all]) },
    answer: ans.id, answerLabel: (l) => ans.name(l), fact: (l) => pick(item.f, l), flag: pack.id === 'world' ? ans.id : null,
  });
}

function genRegions(pack, ctx) {
  const p = pickTarget(pack.places.filter((s) => s.id !== 'DF'), ctx.level, ctx.used);
  const regs = Object.keys(BR_REGIONS);
  const ro = (r) => ({ id: r, label: (l) => brRegionName(r, l) });
  const others = shuffle(regs.filter((r) => r !== p.regionKey));
  const fk = pack.factKey(p, 'region');
  return base(pack, 'regions', {
    kind: 'mc', prompt: (l) => t(l, 'q_region', V(p, l)), visual: { type: 'shape', d: p.shape, label: (l) => p.name(l) },
    options: { 1: shuffle([ro(p.regionKey), ro(others[0]), ro(others[1])]), 2: shuffle([ro(p.regionKey), ...others.slice(0, 3).map(ro)]), 3: shuffle([ro(p.regionKey), ...others.map(ro)]) },
    answer: p.regionKey, answerLabel: (l) => brRegionName(p.regionKey, l), fact: (l) => pack.fact(p, fk, l), place: p.id,
  });
}

// Border Hop: shortest path between two places through shared borders.
function bfs(graph, from) {
  const dist = new Map([[from, 0]]), prev = new Map();
  const q = [from];
  while (q.length) {
    const u = q.shift();
    for (const v of graph[u] || []) if (!dist.has(v)) { dist.set(v, dist.get(u) + 1); prev.set(v, u); q.push(v); }
  }
  return { dist, prev };
}
function genHop(pack, ctx) {
  // Micro-states are left out: too small to see on the TV map.
  const nodes = pack.places.filter((p) => (pack.id === 'brazil' || (p.hasGeo && !p.smallOnMap)) && p.borders.length);
  const nodeIds = new Set(nodes.map((p) => p.id));
  const graph = {};
  nodes.forEach((p) => { graph[p.id] = p.borders.filter((b) => nodeIds.has(b)); });
  const [minD, maxD] = ctx.level === 1 ? [2, 3] : [3, 5];
  for (let i = 0; i < 300; i++) {
    const a = pickTarget(nodes, Math.min(ctx.level, 2), new Set());
    const { dist, prev } = bfs(graph, a.id);
    const targets = [...dist.entries()].filter(([id, d]) => d >= minD && d <= maxD && pack.byId.get(id).tier <= Math.max(ctx.level, 2)).map(([id]) => id);
    if (!targets.length) continue;
    const b = pack.byId.get(rnd(targets));
    const path = [b.id];
    while (path[0] !== a.id) path.unshift(prev.get(path[0]));
    const opt = path.length - 1;
    // Only send the part of the graph near the route to phones.
    const sub = {};
    for (const [id, d] of dist) if (d <= opt + 2) sub[id] = graph[id];
    const state = pack.id === 'brazil';
    return base(pack, 'hop', {
      kind: 'hop', bonus: true, duration: 60000, map: pack.map,
      prompt: (l) => t(l, state ? 'q_hop_state' : 'q_hop', { ...V(a, l, 'a'), ...V(b, l, 'b') }), visual: { type: 'hop', from: a.id, to: b.id },
      from: a.id, to: b.id, graph: sub, optimal: path, dist: bfs(graph, b.id).dist,
      answerLabel: (l) => path.map((id) => pack.byId.get(id).name(l)).join(' › '),
      fact: (l) => t(l, 'f_hop', { n: opt, path: path.map((id) => pack.byId.get(id).name(l)).join(' › ') }),
    });
  }
  return genHotCold(pack, ctx);
}

const GEN = { flags: genFlags, capitals: genCapitals, shapes: genShapes, pin: genPin, compare: genCompare, culture: genCulture, regions: genRegions, hotcold: genHotCold, hop: genHop, final: (p, c) => genPin(p, c, { final: true }) };
export function generate(packId, cat, ctx) {
  const pack = PACKS[packId];
  const q = GEN[cat](pack, ctx);
  if (q.place) ctx.used.add(q.place);
  if (q.usedKey) ctx.used.add(q.usedKey);
  return q;
}

// ---------- typed answer lists (Mestre level) ----------
const listCache = {};
export function typedList(kind, lang) {
  const k = kind + ':' + lang;
  if (listCache[k]) return listCache[k];
  let list;
  if (kind === 'countries') list = worldPlaces.map((p) => [p.id, p.name(lang)]);
  else if (kind === 'capitals') list = capitalPool.map((p) => [p.id, p.capName(lang)]);
  else if (kind === 'states') list = brPlaces.map((p) => [p.id, p.name(lang)]);
  else list = brPlaces.map((p) => [p.id, p.capital]);
  list.sort((a, b) => a[1].localeCompare(b[1], lang));
  return (listCache[k] = list);
}

// ---------- localized views ----------
const optView = (o, lang) => ({ id: o.id, label: o.label(lang), flag: o.flag || undefined, shape: o.shape || undefined });
export function questionView(q, lang, level, forTv) {
  const pack = PACKS[q.pack];
  const v = { id: q.id, cat: q.cat, kind: q.kind, pack: q.pack, map: q.map, prompt: q.prompt(lang), emoji: q.emoji, optStyle: q.optStyle, bonus: !!q.bonus, final: !!q.final };
  const vis = q.visual || {};
  v.visual = { ...vis, text: vis.text ? vis.text(lang) : undefined, label: vis.label ? vis.label(lang) : undefined, items: vis.items ? vis.items.map((o) => optView(o, lang)) : undefined };
  if (q.kind === 'mc') {
    if (!forTv) {
      if (level === 3 && q.typed) v.typed = typedList(q.typed, lang);
      else v.options = q.options[level].map((o) => optView(o, lang));
    }
  } else if (q.kind === 'order') v.items = q.items.map((o) => optView(o, lang));
  else if (q.kind === 'pin') {
    // The TV shows the whole map during the question so it gives nobody a hint.
    v.view = forTv ? [0, 0, pack.mapW, pack.mapH] : q.views[level];
  } else if (q.kind === 'hop') {
    v.from = q.from; v.to = q.to;
    if (!forTv) {
      v.graph = q.graph;
      v.names = Object.fromEntries(Object.keys(q.graph).map((id) => [id, pack.byId.get(id).name(lang)]));
    }
    v.fromName = pack.byId.get(q.from).name(lang); v.toName = pack.byId.get(q.to).name(lang);
  }
  return v;
}

// ---------- scoring ----------
// Returns { points, correct, km?, xy?, label? } for one answer. frac = share of time left (0..1).
export function scoreAnswer(q, ans, level, frac) {
  const pack = PACKS[q.pack];
  if (q.kind === 'mc') {
    const correct = ans === q.answer;
    return { correct, points: correct ? Math.round(600 + 400 * frac) : 0 };
  }
  if (q.kind === 'order') {
    const n = Array.isArray(ans) ? ans.filter((id, i) => q.order[i] === id).length : 0;
    return { correct: n === q.order.length, points: n * 200 + (n === q.order.length ? Math.round(200 * frac) : 0), good: n };
  }
  if (q.kind === 'pin') {
    if (!ans || typeof ans.x !== 'number') return { correct: false, points: 0 };
    const lonlat = pack.proj.invert([ans.x, ans.y]);
    if (!lonlat || isNaN(lonlat[0])) return { correct: false, points: 0 };
    const km = q.target.geometry ? distanceToGeometry(lonlat, q.target.geometry) : haversine(lonlat, q.target.ll);
    const tol = q.tol[level] || q.tol[2];
    let points = km === 0 ? 1000 : Math.round(1000 * Math.max(0, 1 - km / tol));
    let correct = km === 0 || points >= 500;
    if (q.final) correct = km <= q.finalRadius[level];
    if (q.bonus) points *= 2;
    return { correct, points, km: Math.round(km), xy: [Math.round(ans.x * 10) / 10, Math.round(ans.y * 10) / 10] };
  }
  if (q.kind === 'hop') {
    const path = ans || [q.from];
    const last = path[path.length - 1];
    const opt = q.optimal.length - 1;
    const hops = path.length - 1;
    if (last === q.to) return { correct: true, points: Math.round(400 + 600 * Math.min(1, opt / hops) + 200 * frac), hops };
    const left = q.dist.get(last);
    const progress = left === undefined ? 0 : Math.max(0, (opt - left) / opt);
    return { correct: false, points: Math.round(300 * progress), hops, left };
  }
  return { correct: false, points: 0 };
}

export function placeName(packId, id, lang) {
  const p = PACKS[packId].byId.get(id);
  return p ? p.name(lang) : id;
}
export const ALL_LANGS = LANGS;
