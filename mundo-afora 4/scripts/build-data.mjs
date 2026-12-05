// Builds every data file the game needs from open map/country datasets.
// Output:
//   data/world.json   -> server-side country data (+ shape paths, geometry for scoring)
//   data/brazil.json  -> server-side Brazil pack data
//   public/maps/world.json, public/maps/brazil.json -> light, pre-projected maps for phones + TV
//   public/flags/*.svg -> country flags
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import * as d3 from 'd3-geo';
import * as topo from 'topojson-client';
import * as simp from 'topojson-simplify';
import { topology } from 'topojson-server';
import { MAP, TIERS, POPULATION, EXCLUDE, NO_SHAPE, BR_STATES } from './source-data.mjs';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(decodeURIComponent(new URL(import.meta.url).pathname)), '..');const out = (p) => path.join(root, p);
fs.mkdirSync(out('data'), { recursive: true });
fs.mkdirSync(out('public/maps'), { recursive: true });
fs.mkdirSync(out('public/flags'), { recursive: true });

const round = (n) => Math.round(n * 10) / 10;
// Compact a path string: one decimal place.
const compact = (d) => (d || '').replace(/-?\d+\.\d+/g, (m) => String(round(parseFloat(m))));

// ---------- WORLD ----------
const countries = require('world-countries/countries.json');
const atlas50 = require('world-atlas/countries-50m.json');

// Simplify the 50m topology to a phone-friendly weight.
let t = simp.presimplify(atlas50);
t = simp.simplify(t, simp.quantile(t, 0.1));
const skip = (f) => f.properties.name !== 'Ashmore and Cartier Is.'; // shares Australia's id
const feats = topo.feature(t, t.objects.countries).features.filter(skip);
const featsFull = topo.feature(atlas50, atlas50.objects.countries).features.filter(skip);
const byNum = new Map(feats.map((f) => [f.id, f]));
const byNumFull = new Map(featsFull.map((f) => [f.id, f]));

const projection = d3.geoNaturalEarth1().fitExtent([[4, 4], [MAP.W - 4, MAP.H - 4]], { type: 'Sphere' });
const pathGen = d3.geoPath(projection);
const sphereD = compact(pathGen({ type: 'Sphere' }));
const graticuleD = compact(pathGen(d3.geoGraticule10 ? d3.geoGraticule10() : null));

// Largest polygon bounds (avoids antimeridian-spanning islands blowing up bounds).
function mainBounds(feature, gen) {
  const g = feature.geometry;
  const polys = g.type === 'MultiPolygon' ? g.coordinates : [g.coordinates];
  let best = null, bestA = -1;
  for (const p of polys) {
    const f = { type: 'Feature', geometry: { type: 'Polygon', coordinates: p } };
    let a = d3.geoArea(f);
    if (a > 2 * Math.PI) a = 4 * Math.PI - a; // ring wound the "wrong" way
    if (a > bestA) { bestA = a; best = f; }
  }
  return gen.bounds(best);
}

// Polygons that cross the 180° line get split by the projection; fix their view box by hand.
const BOUNDS_OVERRIDE = { RU: [[520, 22], [900, 135]], FJ: [[960, 300], [995, 330]] };
const tierOf = (cca2) => (TIERS.easy.includes(cca2) ? 1 : TIERS.medium.includes(cca2) ? 2 : 3);
const pool = countries.filter((c) => c.unMember && !EXCLUDE.includes(c.cca2));
const poolCca3 = new Set(pool.map((c) => c.cca3));
const cca3to2 = new Map(countries.map((c) => [c.cca3, c.cca2]));

const worldData = { projection: { scale: projection.scale(), translate: projection.translate() }, countries: [] };
const mapCountries = [];
const regionBoxes = {};
const subregionBoxes = {};
const growBox = (store, key, b) => {
  const cur = store[key];
  store[key] = cur ? [[Math.min(cur[0][0], b[0][0]), Math.min(cur[0][1], b[0][1])], [Math.max(cur[1][0], b[1][0]), Math.max(cur[1][1], b[1][1])]] : b;
};

for (const c of pool) {
  const f = byNum.get(c.ccn3);
  const ff = byNumFull.get(c.ccn3);
  const hasGeo = !!(f && ff);
  let shape = null, bounds = null, area2d = 0;
  if (hasGeo) {
    bounds = BOUNDS_OVERRIDE[c.cca2] || mainBounds(ff, pathGen).map((p) => p.map(round));
    area2d = (bounds[1][0] - bounds[0][0]) * (bounds[1][1] - bounds[0][1]);
    growBox(regionBoxes, c.region, bounds);
    growBox(subregionBoxes, c.subregion || c.region, bounds);
    if (!NO_SHAPE.includes(c.cca2)) {
      // Shape outline: own projection centered on the country, fitted into 200x200.
      const centroid = d3.geoCentroid(ff);
      const proj = d3.geoAzimuthalEqualArea().rotate([-centroid[0], -centroid[1]]);
      // Use only polygons near the main landmass so far islands don't shrink the outline.
      const g = ff.geometry;
      const polys = g.type === 'MultiPolygon' ? g.coordinates : [g.coordinates];
      const areas = polys.map((p) => { const a = d3.geoArea({ type: 'Polygon', coordinates: p }); return a > 2 * Math.PI ? 4 * Math.PI - a : a; });
      const maxA = Math.max(...areas);
      const kept = polys.filter((p, i) => areas[i] > maxA * 0.02 && d3.geoDistance(d3.geoCentroid({ type: 'Polygon', coordinates: p }), centroid) < 0.35);
      const geom = { type: 'MultiPolygon', coordinates: kept.length ? kept : polys };
      proj.fitExtent([[10, 10], [190, 190]], geom);
      shape = compact(d3.geoPath(proj)(geom));
    }
    mapCountries.push({ id: c.cca2, d: compact(pathGen(f)), b: [bounds[0][0], bounds[0][1], round(bounds[1][0] - bounds[0][0]), round(bounds[1][1] - bounds[0][1])] });
  }
  worldData.countries.push({
    id: c.cca2,
    cca3: c.cca3,
    capital: (c.capital || [])[0] || null,
    latlng: c.latlng,
    area: c.area,
    region: c.region,
    subregion: c.subregion || c.region,
    landlocked: c.landlocked,
    borders: (c.borders || []).filter((b) => poolCca3.has(b)).map((b) => cca3to2.get(b)),
    languages: Object.keys(c.languages || {}),
    currency: Object.keys(c.currencies || {})[0] || null,
    tier: tierOf(c.cca2),
    pop: POPULATION[c.cca2] || null,
    hasFlag: fs.existsSync(path.join(root, 'node_modules/flag-icons/flags/4x3', c.cca2.toLowerCase() + '.svg')),
    hasGeo,
    bounds,
    smallOnMap: hasGeo ? area2d < 30 : true,
    shape,
    geometry: hasGeo ? ff.geometry : null,
  });
}
// Countries that exist on the map but aren't in the question pool still get drawn (grey).
const drawn = new Set(mapCountries.map((m) => m.id));
const numTo2 = new Map(countries.map((c) => [c.ccn3, c.cca2]));
for (const f of feats) {
  const id = numTo2.get(f.id) || 'X' + f.properties.name.replace(/\W/g, '');
  if (!drawn.has(id) && id !== 'AQ') mapCountries.push({ id, d: compact(pathGen(f)), x: 1 });
  if (id === 'AQ') mapCountries.push({ id, d: compact(pathGen(f)), x: 1 });
}
const roundBox = (o) => Object.fromEntries(Object.entries(o).map(([k, b]) => [k, b.map((p) => p.map(round))]));
worldData.regionBoxes = roundBox(regionBoxes);
worldData.subregionBoxes = roundBox(subregionBoxes);
fs.writeFileSync(out('data/world.json'), JSON.stringify(worldData));
const worldMap = { w: MAP.W, h: MAP.H, sphere: sphereD, grid: graticuleD, countries: mapCountries };
fs.writeFileSync(out('public/maps/world.json'), JSON.stringify(worldMap));
// Land outline for the spinning globe on the TV.
fs.copyFileSync(path.join(root, 'node_modules/world-atlas/land-110m.json'), out('public/maps/land-110m.json'));

// Flags
for (const c of pool) {
  const src = path.join(root, 'node_modules/flag-icons/flags/4x3', c.cca2.toLowerCase() + '.svg');
  if (fs.existsSync(src)) fs.copyFileSync(src, out('public/flags/' + c.cca2.toLowerCase() + '.svg'));
}

// ---------- BRAZIL ----------
const brGeo = JSON.parse(fs.readFileSync(out('data/raw/brazil-states.geojson'), 'utf8'));
// Build a topology so we can simplify AND compute which states share borders.
let bt = topology({ states: brGeo }, 1e5);
bt = simp.presimplify(bt);
bt = simp.simplify(bt, simp.quantile(bt, 0.04));
const brFeats = topo.feature(bt, bt.objects.states).features;
const neighbors = topo.neighbors(bt.objects.states.geometries);
const brProj = d3.geoMercator().fitExtent([[10, 10], [MAP.BR - 10, MAP.BR - 10]], { type: 'FeatureCollection', features: brFeats });
const brPath = d3.geoPath(brProj);
const brData = { projection: { scale: brProj.scale(), translate: brProj.translate(), center: brProj.center() }, states: [] };
const brMap = { w: MAP.BR, h: MAP.BR, countries: [] };
// Neighboring countries, drawn in grey so the land around Brazil doesn't look like sea.
const nbProj = d3.geoMercator().scale(brProj.scale()).translate(brProj.translate()).clipExtent([[-40, -40], [MAP.BR + 40, MAP.BR + 40]]);
const nbPath = d3.geoPath(nbProj);
for (const f of feats) {
  if (f.id === '076') continue;
  const b = nbPath.bounds(f);
  if (!isFinite(b[0][0]) || b[1][0] < 0 || b[0][0] > MAP.BR || b[1][1] < 0 || b[0][1] > MAP.BR) continue;
  const d = nbPath(f);
  if (d) brMap.countries.push({ id: 'X' + f.properties.name.replace(/\W/g, ''), d: compact(d), x: 1 });
}
brFeats.forEach((f, i) => {
  const sigla = f.properties.sigla;
  const info = BR_STATES[sigla];
  if (!info) throw new Error('missing state ' + sigla);
  const proj = d3.geoMercator().fitExtent([[10, 10], [190, 190]], f);
  brData.states.push({
    id: sigla,
    ...info,
    borders: neighbors[i].map((j) => brFeats[j].properties.sigla),
    bounds: brPath.bounds(f).map((p) => p.map(round)),
    shape: compact(d3.geoPath(proj)(f)),
    geometry: f.geometry,
    computedArea: Math.round(d3.geoArea(f) * 6371 * 6371),
  });
  const bb = brPath.bounds(f).map((p) => p.map(round));
  brMap.countries.push({ id: sigla, d: compact(brPath(f)), b: [bb[0][0], bb[0][1], round(bb[1][0] - bb[0][0]), round(bb[1][1] - bb[0][1])] });
});
fs.writeFileSync(out('data/brazil.json'), JSON.stringify(brData));
fs.writeFileSync(out('public/maps/brazil.json'), JSON.stringify(brMap));

const kb = (p) => (fs.statSync(out(p)).size / 1024).toFixed(0) + 'KB';
console.log('world pool:', worldData.countries.length, 'with geo:', worldData.countries.filter((c) => c.hasGeo).length);
console.log('files:', 'world map', kb('public/maps/world.json'), '| brazil map', kb('public/maps/brazil.json'), '| server world', kb('data/world.json'));
console.log('brazil area check:', brData.states.map((s) => `${s.id}:${Math.round((100 * s.computedArea) / s.area)}%`).join(' '));

// ---------- EMOJI (Twemoji SVGs, so every phone shows the same pictures) ----------
// Twemoji graphics: CC-BY 4.0, https://github.com/jdecked/twemoji
const { WORLD_CULTURE, BR_CULTURE, WORLD_LANDMARKS, BR_LANDMARKS } = await import('../server/content.js');
const { CATEGORIES } = await import('../server/packs.js');
const { AVATARS } = await import('../client/shared/strings.js');
const EXTRA = ['📺', '📱', '✈️', '⭐', '🏆', '🥇', '🥈', '🥉', '🎉', '📍', '🌎', '✅', '❌', '⏱️', '🔥', '❄️', '🧳', '🎟️', '👀', '📣', '🔇', '🔊', '⏸️', '▶️', '⏭️', '⚙️', '🌍', '🇧🇷', '👑', '💨', '🎯', '🙌'];
const all = new Set([...AVATARS, ...Object.values(CATEGORIES).map((c) => c.icon), ...[...WORLD_CULTURE, ...BR_CULTURE, ...WORLD_LANDMARKS, ...BR_LANDMARKS].map((x) => x.e), ...EXTRA]);
fs.mkdirSync(out('public/emoji'), { recursive: true });
let missing = [];
for (const e of all) {
  const cps = [...e].map((ch) => ch.codePointAt(0).toString(16));
  const name = (cps.includes('200d') ? cps : cps.filter((c) => c !== 'fe0f')).join('-');
  const src = path.join(root, 'node_modules/@twemoji/svg', name + '.svg');
  if (fs.existsSync(src)) fs.copyFileSync(src, out('public/emoji/' + name + '.svg'));
  else missing.push(e + ' ' + name);
}
console.log('emoji copied:', all.size - missing.length, missing.length ? 'missing: ' + missing.join(', ') : '');

// ---------- FONT (Baloo 2, SIL Open Font License) ----------
for (const sub of ['latin', 'latin-ext']) for (const w of [600, 800]) {
  const f = `baloo-2-${sub}-${w}-normal.woff2`;
  fs.copyFileSync(path.join(root, 'node_modules/@fontsource/baloo-2/files', f), out('public/' + f));
}
