// Hand-curated source data. Edit here, then run `npm run data`.

export const MAP = { W: 1000, H: 520, BR: 800 };

// Left out of the game entirely (disputed status).
export const EXCLUDE = ['TW', 'XK', 'EH', 'PS', 'IL'];

// Countries whose outline includes contested borders: no "guess the shape" questions.
export const NO_SHAPE = ['IN', 'PK', 'CN', 'MA', 'RU', 'UA', 'CY', 'SO', 'GE', 'AZ', 'AM', 'SD', 'SS', 'KP', 'KR', 'SY', 'LB'];

// Difficulty tiers. Tier 1 = well known (Mirim), tier 2 = Explorador, everything else = Mestre.
export const TIERS = {
  easy: ['BR', 'AR', 'US', 'CA', 'MX', 'CL', 'PE', 'CO', 'VE', 'UY', 'PY', 'BO', 'EC', 'CU', 'GB', 'FR', 'DE', 'IT', 'ES', 'PT', 'NL', 'BE', 'CH', 'SE', 'NO', 'GR', 'RU', 'UA', 'PL', 'IE', 'TR', 'EG', 'ZA', 'NG', 'KE', 'MA', 'ET', 'CN', 'JP', 'IN', 'KR', 'AU', 'NZ', 'SA', 'ID', 'TH', 'IS', 'DK', 'FI', 'AT', 'JM'],
  medium: ['VN', 'PH', 'MY', 'SG', 'PK', 'BD', 'IR', 'IQ', 'AF', 'NP', 'MN', 'KZ', 'UZ', 'AE', 'QA', 'JO', 'LB', 'SY', 'CZ', 'HU', 'RO', 'BG', 'RS', 'HR', 'SK', 'SI', 'BA', 'AL', 'MK', 'ME', 'LT', 'LV', 'EE', 'BY', 'MD', 'GE', 'AM', 'AZ', 'CY', 'MT', 'LU', 'DZ', 'TN', 'LY', 'SD', 'GH', 'SN', 'CI', 'CM', 'AO', 'MZ', 'TZ', 'UG', 'MG', 'ZW', 'ZM', 'BW', 'NA', 'CD', 'CG', 'ML', 'NE', 'TD', 'SO', 'RW', 'GT', 'HN', 'SV', 'NI', 'CR', 'PA', 'DO', 'HT', 'BS', 'TT', 'GY', 'SR', 'KP', 'MM', 'KH', 'LA', 'LK', 'PG', 'FJ', 'BT', 'OM', 'YE', 'KW', 'TM', 'KG', 'TJ', 'CV', 'AD', 'MC'],
};

// Approximate population, millions (~2023). Verify before public release.
export const POPULATION = {
  CN: 1410, IN: 1430, US: 335, ID: 278, PK: 240, NG: 224, BR: 216, BD: 172, RU: 144, MX: 129, ET: 127, JP: 124, PH: 115, EG: 112, CD: 102, VN: 99, IR: 89, TR: 85, DE: 84, TH: 72, GB: 68, FR: 68, TZ: 67, ZA: 62, IT: 59, KE: 55, MM: 54, CO: 52, KR: 52, SD: 48, ES: 48, UG: 48, AR: 46, DZ: 45, IQ: 45, AF: 41, CA: 40, PL: 37, MA: 37, SA: 36, UA: 37, AO: 36, UZ: 36, PE: 34, MY: 34, MZ: 33, GH: 34, NP: 30, VE: 28, AU: 26, KP: 26, CM: 28, CI: 28, MG: 30, NE: 27, LK: 22, CL: 19.6, KZ: 19.6, RO: 19, NL: 17.9, EC: 18, ZM: 20, ZW: 16, SN: 17.8, GT: 18, KH: 17, BO: 12.2, BE: 11.7, CU: 11, SE: 10.5, PT: 10.4, GR: 10.4, CZ: 10.5, DO: 11.3, HT: 11.7, HU: 9.6, AT: 9.1, CH: 8.8, AE: 9.4, PY: 6.8, DK: 5.9, FI: 5.6, NO: 5.5, IE: 5.2, NZ: 5.2, SG: 5.9, CR: 5.2, PA: 4.5, UY: 3.4, JM: 2.8, IS: 0.38, MN: 3.4, QA: 2.7, MT: 0.53, LU: 0.66,
};

// Brazil pack: state, capital, region, area (km²), population (millions, Censo 2022).
// Regions: N = Norte, NE = Nordeste, CO = Centro-Oeste, SE = Sudeste, S = Sul.
export const BR_STATES = {
  AC: { name: 'Acre', capital: 'Rio Branco', region: 'N', area: 164124, pop: 0.83 },
  AL: { name: 'Alagoas', capital: 'Maceió', region: 'NE', area: 27830, pop: 3.13 },
  AP: { name: 'Amapá', capital: 'Macapá', region: 'N', area: 142470, pop: 0.73 },
  AM: { name: 'Amazonas', capital: 'Manaus', region: 'N', area: 1559256, pop: 3.94 },
  BA: { name: 'Bahia', capital: 'Salvador', region: 'NE', area: 564760, pop: 14.14 },
  CE: { name: 'Ceará', capital: 'Fortaleza', region: 'NE', area: 148894, pop: 8.79 },
  DF: { name: 'Distrito Federal', capital: 'Brasília', region: 'CO', area: 5760, pop: 2.82 },
  ES: { name: 'Espírito Santo', capital: 'Vitória', region: 'SE', area: 46074, pop: 3.83 },
  GO: { name: 'Goiás', capital: 'Goiânia', region: 'CO', area: 340203, pop: 7.06 },
  MA: { name: 'Maranhão', capital: 'São Luís', region: 'NE', area: 329651, pop: 6.78 },
  MT: { name: 'Mato Grosso', capital: 'Cuiabá', region: 'CO', area: 903207, pop: 3.66 },
  MS: { name: 'Mato Grosso do Sul', capital: 'Campo Grande', region: 'CO', area: 357145, pop: 2.76 },
  MG: { name: 'Minas Gerais', capital: 'Belo Horizonte', region: 'SE', area: 586513, pop: 20.54 },
  PA: { name: 'Pará', capital: 'Belém', region: 'N', area: 1245870, pop: 8.12 },
  PB: { name: 'Paraíba', capital: 'João Pessoa', region: 'NE', area: 56467, pop: 3.97 },
  PR: { name: 'Paraná', capital: 'Curitiba', region: 'S', area: 199298, pop: 11.44 },
  PE: { name: 'Pernambuco', capital: 'Recife', region: 'NE', area: 98068, pop: 9.06 },
  PI: { name: 'Piauí', capital: 'Teresina', region: 'NE', area: 251756, pop: 3.27 },
  RJ: { name: 'Rio de Janeiro', capital: 'Rio de Janeiro', region: 'SE', area: 43750, pop: 16.05 },
  RN: { name: 'Rio Grande do Norte', capital: 'Natal', region: 'NE', area: 52809, pop: 3.3 },
  RS: { name: 'Rio Grande do Sul', capital: 'Porto Alegre', region: 'S', area: 281707, pop: 10.88 },
  RO: { name: 'Rondônia', capital: 'Porto Velho', region: 'N', area: 237765, pop: 1.58 },
  RR: { name: 'Roraima', capital: 'Boa Vista', region: 'N', area: 223644, pop: 0.64 },
  SC: { name: 'Santa Catarina', capital: 'Florianópolis', region: 'S', area: 95730, pop: 7.61 },
  SP: { name: 'São Paulo', capital: 'São Paulo', region: 'SE', area: 248219, pop: 44.41 },
  SE: { name: 'Sergipe', capital: 'Aracaju', region: 'NE', area: 21938, pop: 2.21 },
  TO: { name: 'Tocantins', capital: 'Palmas', region: 'N', area: 277423, pop: 1.51 },
};
