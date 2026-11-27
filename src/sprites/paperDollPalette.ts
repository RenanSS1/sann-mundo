/**
 * Paleta de cores acolhedora estilo Ragnarok para geração procedural 64x96.
 * Usa contornos quentes escuros (em vez de preto puro) para suavizar a leitura.
 */
export const PALETTE = {
  // Contorno suave quente
  outline: '#2e201a',
  outlineSoft: '#493329',

  // Pele e rosto
  skin: '#f4c7a1',
  skinShadow: '#d99e77',
  skinLight: '#ffdfc2',
  eye: '#2d2236',
  blush: '#e8968a',

  // Cabelo base
  hair: '#6b4228',
  hairLight: '#8c5a38',
  hairShadow: '#4d2d1a',

  // Roupa íntima/base (quando sem armadura)
  baseShirt: '#d9cfc1',
  baseShirtShadow: '#b8aa99',
  basePants: '#4f463f',
  basePantsShadow: '#38312c',
  boots: '#5c3c28',
  bootsShadow: '#3f281a',

  // Túnica de Fibra
  fiberLight: '#8fb36b',
  fiber: '#6f944d',
  fiberShadow: '#4f6d35',
  rope: '#c7a46b',

  // Armadura de Couro
  leatherLight: '#a66d43',
  leather: '#85512d',
  leatherShadow: '#5e361c',
  buckle: '#d9b25f',

  // Capuz
  hoodLight: '#6e8c58',
  hood: '#526e40',
  hoodShadow: '#394f2b',

  // Mochila
  packLight: '#b38252',
  pack: '#8f6239',
  packShadow: '#664324',
  bedroll: '#c9be9b',
  bedrollShadow: '#9e9270',

  // Escudo de Casca
  barkLight: '#8f6340',
  bark: '#6b472b',
  barkShadow: '#4a2f1b',
  vine: '#678c45',

  // Armas e ferramentas
  woodLight: '#b88b58',
  wood: '#8f653a',
  woodShadow: '#634323',
  stoneLight: '#a9b3ba',
  stone: '#7f8991',
  stoneShadow: '#586169',
  ironLight: '#c9d4de',
  iron: '#919eab',
  ironShadow: '#5f6b78',
} as const;
