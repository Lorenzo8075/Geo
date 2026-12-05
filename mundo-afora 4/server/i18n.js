// Server-side localization: everything the server generates (questions, answers, facts)
// is produced per language. pt = Brazilian Portuguese.
export const LANGS = ['en', 'pt', 'es'];
const LOCALE = { en: 'en', pt: 'pt-BR', es: 'es' };
export const safeLang = (l) => (LANGS.includes(l) ? l : 'en');

// ---------- Country names (CLDR via Intl, with kid-friendly overrides) ----------
const NAME_OVERRIDES = {
  en: { CD: 'DR Congo', CG: 'Republic of the Congo', CI: 'Ivory Coast', BA: 'Bosnia and Herzegovina', VC: 'Saint Vincent and the Grenadines', KN: 'Saint Kitts and Nevis', LC: 'Saint Lucia', ST: 'São Tomé and Príncipe', TT: 'Trinidad and Tobago', AG: 'Antigua and Barbuda', US: 'United States', GB: 'United Kingdom' },
  pt: { CD: 'República Democrática do Congo', CG: 'República do Congo' },
  es: { CI: 'Costa de Marfil', CG: 'República del Congo' },
};
const regionNames = {};
export function countryName(id, lang) {
  lang = safeLang(lang);
  const o = NAME_OVERRIDES[lang][id];
  if (o) return o;
  regionNames[lang] = regionNames[lang] || new Intl.DisplayNames([LOCALE[lang]], { type: 'region' });
  let n = regionNames[lang].of(id) || id;
  return n.replace(/\s*\(.*\)\s*/, '').replace(/ & /g, lang === 'en' ? ' and ' : lang === 'pt' ? ' e ' : ' y ');
}

const langNames = {}, curNames = {};
export function languageName(code, lang) {
  lang = safeLang(lang);
  langNames[lang] = langNames[lang] || new Intl.DisplayNames([LOCALE[lang]], { type: 'language' });
  try { return langNames[lang].of(code); } catch { return code; }
}
export function currencyName(code, lang) {
  lang = safeLang(lang);
  curNames[lang] = curNames[lang] || new Intl.DisplayNames([LOCALE[lang]], { type: 'currency' });
  try { return curNames[lang].of(code); } catch { return code; }
}

// ---------- Capitals (only names that differ from English are listed) ----------
const CAPITALS = {
  pt: { Kabul: 'Cabul', Vienna: 'Viena', Brussels: 'Bruxelas', Dhaka: 'Daca', Sofia: 'Sófia', Bern: 'Berna', Beijing: 'Pequim', Yaoundé: 'Iaundé', Havana: 'Havana', Nicosia: 'Nicósia', Prague: 'Praga', Berlin: 'Berlim', Copenhagen: 'Copenhague', Algiers: 'Argel', Cairo: 'Cairo', Tallinn: 'Tallinn', 'Addis Ababa': 'Adis Abeba', Helsinki: 'Helsinque', London: 'Londres', Tbilisi: 'Tbilisi', Accra: 'Acra', Athens: 'Atenas', 'Guatemala City': 'Cidade da Guatemala', Zagreb: 'Zagreb', 'Port-au-Prince': 'Porto Príncipe', Budapest: 'Budapeste', Jakarta: 'Jacarta', 'New Delhi': 'Nova Délhi', Dublin: 'Dublin', Tehran: 'Teerã', Baghdad: 'Bagdá', Reykjavik: 'Reykjavík', Rome: 'Roma', Amman: 'Amã', Tokyo: 'Tóquio', Seoul: 'Seul', 'Kuwait City': 'Cidade do Kuwait', Beirut: 'Beirute', Tripoli: 'Trípoli', Vilnius: 'Vilnius', Luxembourg: 'Luxemburgo', Riga: 'Riga', Monaco: 'Mônaco', Chișinău: 'Chisinau', 'Mexico City': 'Cidade do México', Valletta: 'Valeta', 'Ulan Bator': 'Ulan Bator', Kathmandu: 'Katmandu', Muscat: 'Mascate', Islamabad: 'Islamabad', 'Panama City': 'Cidade do Panamá', Manila: 'Manila', Warsaw: 'Varsóvia', Pyongyang: 'Pyongyang', Lisbon: 'Lisboa', Asunción: 'Assunção', Bucharest: 'Bucareste', Moscow: 'Moscou', Riyadh: 'Riade', Khartoum: 'Cartum', Dakar: 'Dacar', Singapore: 'Singapura', Mogadishu: 'Mogadíscio', Belgrade: 'Belgrado', Stockholm: 'Estocolmo', Damascus: 'Damasco', "N'Djamena": 'Jamena', Bangkok: 'Bangcoc', 'Port of Spain': 'Porto de Espanha', Tunis: 'Túnis', Ankara: 'Ancara', Kyiv: 'Kiev', Montevideo: 'Montevidéu', 'Washington D.C.': 'Washington', Tashkent: 'Tashkent', Hanoi: 'Hanói', 'Cape Town': 'Cidade do Cabo', 'Phnom Penh': 'Phnom Penh', Canberra: 'Camberra', Bogotá: 'Bogotá', 'Santo Domingo': 'Santo Domingo', Yerevan: 'Ierevan', Baku: 'Baku', 'Andorra la Vella': 'Andorra-a-Velha', Minsk: 'Minsk', Thimphu: 'Timbu', Brazzaville: 'Brazzaville', Antananarivo: 'Antananarivo', Skopje: 'Escópia', Naypyidaw: 'Naypyidaw', Podgorica: 'Podgorica', Windhoek: 'Windhoek', Niamey: 'Niamey', Abuja: 'Abuja', Managua: 'Manágua', Amsterdam: 'Amsterdã', Oslo: 'Oslo', Wellington: 'Wellington', 'Port Moresby': 'Port Moresby', Doha: 'Doha', Kigali: 'Kigali', 'San Salvador': 'San Salvador', Paramaribo: 'Paramaribo', Bratislava: 'Bratislava', Ljubljana: 'Liubliana', Dushanbe: 'Duchambé', Ashgabat: 'Asgabate', Dodoma: 'Dodoma', Kampala: 'Kampala', Lusaka: 'Lusaka', Harare: 'Harare', 'San José': 'San José', Ottawa: 'Ottawa', Santiago: 'Santiago', Quito: 'Quito', Madrid: 'Madri', Paris: 'Paris', Georgetown: 'Georgetown', Tegucigalpa: 'Tegucigalpa', Kingston: 'Kingston', Astana: 'Astana', Nairobi: 'Nairóbi', Bishkek: 'Bisqueque', Vientiane: 'Vienciana', Colombo: 'Colombo', Rabat: 'Rabat', Bamako: 'Bamako', Maputo: 'Maputo', 'Kuala Lumpur': 'Kuala Lumpur', Lima: 'Lima', Caracas: 'Caracas', Pretoria: 'Pretória', Luanda: 'Luanda', Tirana: 'Tirana', 'Abu Dhabi': 'Abu Dhabi', 'Buenos Aires': 'Buenos Aires', Nassau: 'Nassau', Sarajevo: 'Sarajevo', Gaborone: 'Gaborone', Kinshasa: 'Kinshasa', Praia: 'Praia', Suva: 'Suva', Yamoussoukro: 'Yamoussoukro' },
  es: { Kabul: 'Kabul', Vienna: 'Viena', Brussels: 'Bruselas', Dhaka: 'Daca', Bern: 'Berna', Beijing: 'Pekín', Yaoundé: 'Yaundé', Havana: 'La Habana', Nicosia: 'Nicosia', Prague: 'Praga', Berlin: 'Berlín', Copenhagen: 'Copenhague', Algiers: 'Argel', Cairo: 'El Cairo', 'Addis Ababa': 'Adís Abeba', London: 'Londres', Tbilisi: 'Tiflis', Accra: 'Acra', Athens: 'Atenas', 'Guatemala City': 'Ciudad de Guatemala', 'Port-au-Prince': 'Puerto Príncipe', Jakarta: 'Yakarta', 'New Delhi': 'Nueva Delhi', Dublin: 'Dublín', Tehran: 'Teherán', Baghdad: 'Bagdad', Reykjavik: 'Reikiavik', Rome: 'Roma', Amman: 'Amán', Tokyo: 'Tokio', Seoul: 'Seúl', 'Kuwait City': 'Kuwait', Beirut: 'Beirut', Tripoli: 'Trípoli', Vilnius: 'Vilna', Luxembourg: 'Luxemburgo', Monaco: 'Mónaco', Chișinău: 'Chisináu', 'Mexico City': 'Ciudad de México', Valletta: 'La Valeta', 'Ulan Bator': 'Ulán Bator', Kathmandu: 'Katmandú', Muscat: 'Mascate', 'Panama City': 'Ciudad de Panamá', Warsaw: 'Varsovia', Lisbon: 'Lisboa', Bucharest: 'Bucarest', Moscow: 'Moscú', Riyadh: 'Riad', Khartoum: 'Jartum', Dakar: 'Dakar', Singapore: 'Singapur', Mogadishu: 'Mogadiscio', Belgrade: 'Belgrado', Stockholm: 'Estocolmo', Damascus: 'Damasco', "N'Djamena": 'Yamena', Tunis: 'Túnez', Ankara: 'Ankara', Kyiv: 'Kiev', 'Washington D.C.': 'Washington D. C.', Tashkent: 'Taskent', Hanoi: 'Hanói', 'Cape Town': 'Ciudad del Cabo', 'Phnom Penh': 'Nom Pen', Yerevan: 'Ereván', Baku: 'Bakú', 'Andorra la Vella': 'Andorra la Vieja', Thimphu: 'Timbu', Skopje: 'Skopie', Naypyidaw: 'Naipyidó', Amsterdam: 'Ámsterdam', Ljubljana: 'Liubliana', Dushanbe: 'Dusambé', Ashgabat: 'Asjabad', Nairobi: 'Nairobi', Bishkek: 'Biskek', Vientiane: 'Vientián', Pretoria: 'Pretoria', 'Port of Spain': 'Puerto España', Brasília: 'Brasilia', Asunción: 'Asunción', Bogotá: 'Bogotá', Paris: 'París', Helsinki: 'Helsinki', Ottawa: 'Ottawa', Canberra: 'Canberra', Wellington: 'Wellington' },
};
export function capitalName(cap, lang) {
  lang = safeLang(lang);
  if (lang === 'en') return cap === 'Washington D.C.' ? 'Washington, D.C.' : cap;
  return (CAPITALS[lang] && CAPITALS[lang][cap]) || cap;
}

// ---------- Places ----------
// Values include the preposition so they read naturally: "is in South America" / "fica na América do Sul".
export const SUBREGION = {
  'Southern Asia': ['in Southern Asia', 'no Sul da Ásia', 'en el sur de Asia'],
  'Middle Africa': ['in Central Africa', 'na África Central', 'en África Central'],
  'Southeast Europe': ['in Southeast Europe', 'no Sudeste da Europa', 'en el sudeste de Europa'],
  'Southern Europe': ['in Southern Europe', 'no Sul da Europa', 'en el sur de Europa'],
  'Western Asia': ['in Western Asia', 'no Oeste da Ásia', 'en Asia Occidental'],
  'South America': ['in South America', 'na América do Sul', 'en América del Sur'],
  Caribbean: ['in the Caribbean', 'no Caribe', 'en el Caribe'],
  'Australia and New Zealand': ['in Oceania', 'na Oceania', 'en Oceanía'],
  'Central Europe': ['in Central Europe', 'na Europa Central', 'en Europa Central'],
  'Eastern Africa': ['in East Africa', 'na África Oriental', 'en África Oriental'],
  'Western Europe': ['in Western Europe', 'na Europa Ocidental', 'en Europa Occidental'],
  'Western Africa': ['in West Africa', 'na África Ocidental', 'en África Occidental'],
  'Eastern Europe': ['in Eastern Europe', 'no Leste Europeu', 'en Europa del Este'],
  'Central America': ['in Central America', 'na América Central', 'en Centroamérica'],
  'South-Eastern Asia': ['in Southeast Asia', 'no Sudeste Asiático', 'en el Sudeste Asiático'],
  'Southern Africa': ['in Southern Africa', 'na África Austral', 'en África Austral'],
  'North America': ['in North America', 'na América do Norte', 'en América del Norte'],
  'Eastern Asia': ['in East Asia', 'no Leste da Ásia', 'en Asia Oriental'],
  'Northern Europe': ['in Northern Europe', 'no Norte da Europa', 'en el norte de Europa'],
  'Northern Africa': ['in North Africa', 'no Norte da África', 'en el norte de África'],
  Melanesia: ['in Melanesia, in Oceania', 'na Melanésia, na Oceania', 'en Melanesia, en Oceanía'],
  Micronesia: ['in Micronesia, in Oceania', 'na Micronésia, na Oceania', 'en Micronesia, en Oceanía'],
  'Central Asia': ['in Central Asia', 'na Ásia Central', 'en Asia Central'],
  Polynesia: ['in Polynesia, in Oceania', 'na Polinésia, na Oceania', 'en Polinesia, en Oceanía'],
};
const LI = { en: 0, pt: 1, es: 2 };
export const subregionName = (s, lang) => (SUBREGION[s] ? SUBREGION[s][LI[safeLang(lang)]] : s);

export const BR_REGIONS = {
  N: ['North', 'Norte', 'Norte'],
  NE: ['Northeast', 'Nordeste', 'Nordeste'],
  CO: ['Center-West', 'Centro-Oeste', 'Centro-Oeste'],
  SE: ['Southeast', 'Sudeste', 'Sudeste'],
  S: ['South', 'Sul', 'Sur'],
};
export const brRegionName = (r, lang) => BR_REGIONS[r][LI[safeLang(lang)]];


// ---------- Grammar: articles and contractions ----------
// Portuguese needs articles with most place names ("o Brasil", "do Brasil", "no Brasil").
// pt rule: plural/explicit table first, then no-article list, then gender by first word.
const PT_EXPLICIT = { US: 'os', NL: 'os', AE: 'os', PH: 'as', BS: 'as', MV: 'as', MH: 'as', SB: 'as', SC: 'as', KM: 'as', KH: 'o', LK: 'o', KE: 'o', BW: 'o', GN: 'a', GQ: 'a', GW: 'a', DO: 'a', CD: 'a', CG: 'a', CF: 'a' };
const PT_NONE = new Set(['PT', 'AO', 'MZ', 'CV', 'ST', 'TL', 'CU', 'MC', 'AD', 'MT', 'MG', 'HN', 'SG', 'OM', 'CY', 'BB', 'GD', 'LC', 'VC', 'KN', 'AG', 'TT', 'BZ', 'KI', 'TV', 'NR', 'PW', 'VU', 'WS', 'TO', 'FJ', 'MM', 'BD', 'BN', 'LU', 'LI', 'SM', 'ME', 'GH', 'RW', 'BI', 'MU', 'CM', 'SV', 'DJ', 'DM', 'UG', 'IL', 'MW']);
// Brazilian states.
const BR_ART = { AC: 'o', AP: 'o', AM: 'o', CE: 'o', DF: 'o', ES: 'o', MA: 'o', PA: 'o', PR: 'o', PI: 'o', RJ: 'o', RN: 'o', RS: 'o', TO: 'o', BA: 'a', PB: 'a' };
const EN_THE = new Set(['US', 'GB', 'NL', 'PH', 'BS', 'AE', 'CD', 'CG', 'CF', 'DO', 'GM', 'MV', 'MH', 'SB', 'KM', 'SC']);
const ES_ART = { GB: 'el', AE: 'los', NL: 'los', DO: 'la', CD: 'la', CG: 'la', CF: 'la', US: '', IN: '' };
const DE = { o: 'do', a: 'da', os: 'dos', as: 'das', '': 'de' };
const EM = { o: 'no', a: 'na', os: 'nos', as: 'nas', '': 'em' };
const cap1 = (s) => s.charAt(0).toUpperCase() + s.slice(1);
function ptArticle(id, name, kind) {
  if (kind === 'state') return BR_ART[id] || '';
  if (PT_EXPLICIT[id] !== undefined) return PT_EXPLICIT[id];
  if (PT_NONE.has(id)) return '';
  const first = name.split(' ')[0];
  return /a$/.test(first) ? 'a' : 'o';
}
// Returns template variables for a place, optionally prefixed (a, b) for two-place templates.
export function placeVars(id, name, kind, lang, prefix = 'c') {
  lang = safeLang(lang);
  let c = name, de, em, plural = false;
  if (lang === 'pt') {
    const art = ptArticle(id, name, kind);
    plural = art === 'os' || art === 'as';
    c = art ? art + ' ' + name : name;
    de = DE[art] + ' ' + name;
    em = EM[art] + ' ' + name;
  } else if (lang === 'en') {
    c = kind === 'country' && EN_THE.has(id) ? 'the ' + name : name;
    de = 'of ' + c; em = 'in ' + c;
  } else {
    const art = kind === 'country' ? ES_ART[id] || '' : '';
    c = art ? art + ' ' + name : name;
    de = (art === 'el' ? 'del' : art ? 'de ' + art : 'de') + ' ' + name;
    em = 'en ' + c;
    plural = art === 'los';
  }
  const P = prefix;
  return {
    [P]: c, [P.toUpperCase()]: cap1(c), [P + '_de']: de, [P + '_em']: em, [P.toUpperCase() + '_em']: cap1(em), [P + '_name']: name,
    ['é_' + P]: plural ? 'são' : 'é', ['tem_' + P]: plural ? 'têm' : 'tem', ['faz_' + P]: plural ? 'fazem' : 'faz', ['fica_' + P]: plural ? 'ficam' : 'fica',
  };
}

// Pick the right string from an {en, pt, es} object.
export const pick = (obj, lang) => (obj ? obj[safeLang(lang)] || obj.en : '');

// ---------- Templates ----------
const T = {
  en: {
    q_flag: 'Which country has this flag?',
    q_flag_rev: 'Which one is the flag of {c}?',
    q_capital: 'What is the capital of {c}?',
    q_capital_rev: '{cap} is the capital of which country?',
    q_shape: 'Which country has this shape?',
    q_shape_state: 'Which state has this shape?',
    q_pin: 'Find {c} on the map!',
    q_pin_state: 'Find the state of {c} on the map!',
    q_bigger: 'Which one is BIGGER?',
    q_morepeople: 'Which one has MORE PEOPLE?',
    q_order: 'Put them in order: biggest first!',
    q_state_capital: 'What is the capital of {c}?',
    q_state_capital_rev: '{cap} is the capital of which state?',
    q_region: 'Which region of Brazil is {c} in?',
    q_hotcold: 'Where is {c}?',
    q_hop: 'Travel from {a} to {b} crossing borders!',
    q_hop_state: 'Travel from {a} to {b} crossing state borders!',
    q_final: 'FINAL FLIGHT: find {c}!',
    f_capital: 'The capital of {c} is {cap}.',
    f_rank: '{C} is the {n} largest country in the world.',
    f_rank_state: '{C} is the {n} largest state in Brazil.',
    f_pop: 'About {pop} million people live in {c}.',
    f_borders: '{C} shares borders with {n} countries.',
    f_borders_state: '{C} shares borders with {n} other states.',
    f_island: '{C} has no land borders with other countries.',
    f_landlocked: '{C} has no coastline. It is landlocked!',
    f_where: '{C} is {r}.',
    f_region_state: '{C} is in the {r} region of Brazil.',
    f_lang: 'In {c}, people speak {l}.',
    f_money: 'The money of {c} is the {m}.',
    f_borders_1: '{C} shares a border with just one country.',
    f_borders_state_1: '{C} shares a border with just one state.',
    f_pop_k: 'About {k} thousand people live in {c}.',
    f_area: '{A} is about {x} times bigger than {b}!',
    f_more_people: '{A} has about {x} times more people than {b}.',
    f_hop: 'The shortest trip has {n} hops: {path}.',
    km: '{n} km away',
    inside: 'Right on target!',
  },
  pt: {
    q_flag: 'De qual país é esta bandeira?',
    q_flag_rev: 'Qual é a bandeira {c_de}?',
    q_capital: 'Qual é a capital {c_de}?',
    q_capital_rev: '{cap} é a capital de qual país?',
    q_shape: 'Qual país tem este formato?',
    q_shape_state: 'Qual estado tem este formato?',
    q_pin: 'Encontre {c} no mapa!',
    q_pin_state: 'Encontre o estado {c_de} no mapa!',
    q_bigger: 'Qual é MAIOR?',
    q_morepeople: 'Qual tem MAIS GENTE?',
    q_order: 'Coloque em ordem: do maior para o menor!',
    q_state_capital: 'Qual é a capital {c_de}?',
    q_state_capital_rev: '{cap} é a capital de qual estado?',
    q_region: 'Em qual região do Brasil fica {c}?',
    q_hotcold: 'Onde fica {c}?',
    q_hop: 'Viaje {a_de} até {b} cruzando fronteiras!',
    q_hop_state: 'Viaje {a_de} até {b} passando pelos estados vizinhos!',
    q_final: 'VOO FINAL: encontre {c}!',
    f_capital: 'A capital {c_de} é {cap}.',
    f_rank: '{C} {é_c} o {n} maior país do mundo.',
    f_rank_state: '{C} {é_c} o {n} maior estado do Brasil.',
    f_pop: 'Cerca de {pop} milhões de pessoas vivem {c_em}.',
    f_borders: '{C} {faz_c} fronteira com {n} países.',
    f_borders_state: '{C} {faz_c} divisa com {n} estados.',
    f_island: '{C} não {tem_c} fronteira terrestre com nenhum país.',
    f_landlocked: '{C} não {tem_c} litoral: não {tem_c} saída para o mar!',
    f_where: '{C} {fica_c} {r}.',
    f_region_state: '{C} {fica_c} na região {r} do Brasil.',
    f_lang: '{C_em}, as pessoas falam {l}.',
    f_money: 'A moeda {c_de} se chama {m}.',
    f_borders_1: '{C} só {faz_c} fronteira com um país.',
    f_borders_state_1: '{C} só {faz_c} divisa com um estado.',
    f_pop_k: 'Cerca de {k} mil pessoas vivem {c_em}.',
    f_area: '{A} {é_a} cerca de {x} vezes maior que {b}!',
    f_more_people: '{A} {tem_a} cerca de {x} vezes mais gente que {b}.',
    f_hop: 'A viagem mais curta tem {n} pulos: {path}.',
    km: 'a {n} km',
    inside: 'Na mosca!',
  },
  es: {
    q_flag: '¿De qué país es esta bandera?',
    q_flag_rev: '¿Cuál es la bandera {c_de}?',
    q_capital: '¿Cuál es la capital {c_de}?',
    q_capital_rev: '{cap} es la capital de ¿qué país?',
    q_shape: '¿Qué país tiene esta forma?',
    q_shape_state: '¿Qué estado tiene esta forma?',
    q_pin: '¡Encuentra {c} en el mapa!',
    q_pin_state: '¡Encuentra el estado de {c} en el mapa!',
    q_bigger: '¿Cuál es MÁS GRANDE?',
    q_morepeople: '¿Cuál tiene MÁS GENTE?',
    q_order: '¡Ordénalos: del más grande al más pequeño!',
    q_state_capital: '¿Cuál es la capital {c_de}?',
    q_state_capital_rev: '{cap} es la capital de ¿qué estado?',
    q_region: '¿En qué región de Brasil está {c}?',
    q_hotcold: '¿Dónde está {c}?',
    q_hop: '¡Viaja {a_de} a {b} cruzando fronteras!',
    q_hop_state: '¡Viaja {a_de} a {b} pasando por estados vecinos!',
    q_final: 'VUELO FINAL: ¡encuentra {c}!',
    f_capital: 'La capital {c_de} es {cap}.',
    f_rank: '{C} es el {n} país más grande del mundo.',
    f_rank_state: '{C} es el {n} estado más grande de Brasil.',
    f_pop: 'Unos {pop} millones de personas viven {c_em}.',
    f_borders: '{C} tiene frontera con {n} países.',
    f_borders_state: '{C} limita con {n} estados.',
    f_island: '{C} no tiene fronteras terrestres con otros países.',
    f_landlocked: '{C} no tiene costa: ¡no tiene salida al mar!',
    f_where: '{C} está {r}.',
    f_region_state: '{C} está en la región {r} de Brasil.',
    f_lang: '{C_em} se habla {l}.',
    f_money: 'La moneda {c_de} se llama {m}.',
    f_borders_1: '{C} solo tiene frontera con un país.',
    f_borders_state_1: '{C} solo limita con un estado.',
    f_pop_k: 'Unas {k} mil personas viven {c_em}.',
    f_area: '¡{A} es unas {x} veces más grande que {b}!',
    f_more_people: '{A} tiene unas {x} veces más gente que {b}.',
    f_hop: 'El viaje más corto tiene {n} saltos: {path}.',
    km: 'a {n} km',
    inside: '¡Justo en el blanco!',
  },
};
export function t(lang, key, vars = {}) {
  const s = T[safeLang(lang)][key] || T.en[key] || key;
  return s.replace(/\{([\w\u00C0-\u00FF]+)\}/g, (_, k) => (vars[k] !== undefined ? vars[k] : '')).replace(/ {2,}/g, ' ');
}
export function ordinal(n, lang) {
  lang = safeLang(lang);
  if (n === 1) return lang === 'en' ? '' : '';
  if (lang === 'en') {
    const s = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th';
    return n + s;
  }
  return lang === 'pt' ? n + 'º' : n + '.º';
}
export const fmtNum = (n, lang) => new Intl.NumberFormat(LOCALE[safeLang(lang)], { maximumFractionDigits: n < 10 ? 1 : 0 }).format(n);
