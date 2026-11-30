/**
 * Tipos e constantes do sistema modular Paper Doll (64x96 px) do SannMundo.
 * Mantém exatamente 6 camadas sincronizadas em 5 direções espelhadas (= 8 direções).
 */

export const SPRITE_WIDTH = 64;
export const SPRITE_HEIGHT = 96;

/** Ordem oficial das 6 camadas Paper Doll definida em docs/REGRAS.md */
export type PaperDollLayer =
  | 'cape'
  | 'body'
  | 'armor'
  | 'head'
  | 'offhand'
  | 'mainhand';

export const PAPER_DOLL_LAYERS: readonly PaperDollLayer[] = [
  'cape',
  'body',
  'armor',
  'head',
  'offhand',
  'mainhand',
];

/** 5 direções base renderizadas na spritesheet (espelhadas para gerar 8 direções) */
export type BaseDirection = 'S' | 'SE' | 'E' | 'NE' | 'N';

export const BASE_DIRECTIONS: readonly BaseDirection[] = ['S', 'SE', 'E', 'NE', 'N'];

/** Todas as 8 direções do mundo isométrico */
export type Direction8 = 'S' | 'SE' | 'E' | 'NE' | 'N' | 'NW' | 'W' | 'SW';

/** Mapeamento das 8 direções para (direção base + espelhamento horizontal) */
export const DIRECTION_MAP: Record<Direction8, { base: BaseDirection; flipX: boolean }> = {
  S: { base: 'S', flipX: false },
  SE: { base: 'SE', flipX: false },
  E: { base: 'E', flipX: false },
  NE: { base: 'NE', flipX: false },
  N: { base: 'N', flipX: false },
  NW: { base: 'NE', flipX: true },
  W: { base: 'E', flipX: true },
  SW: { base: 'SE', flipX: true },
};

/** Animações suportadas na Fase 1 */
export type AnimationName = 'idle' | 'walk' | 'work';

export interface AnimationDef {
  name: AnimationName;
  frameCount: number;
  startCol: number;
  fps: number;
}

/**
 * Disposição de colunas na spritesheet 64x96:
 * Idle (4 frames: cols 0..3), Walk (6 frames: cols 4..9), Work (4 frames: cols 10..13).
 */
export const ANIMATIONS: Record<AnimationName, AnimationDef> = {
  idle: { name: 'idle', frameCount: 4, startCol: 0, fps: 4 },
  walk: { name: 'walk', frameCount: 6, startCol: 4, fps: 10 },
  work: { name: 'work', frameCount: 4, startCol: 10, fps: 8 },
};

export const SHEET_COLS = 14;
export const SHEET_ROWS = BASE_DIRECTIONS.length; // 5 linhas

/** Opções de equipamento da Fase 1 por camada */
export type CapeItemId = 'none' | 'backpack';
export type ArmorItemId = 'none' | 'fiber_tunic' | 'leather_armor';
export type HeadItemId = 'none' | 'hood';
export type OffhandItemId = 'none' | 'bark_shield';
export type MainhandItemId =
  | 'none'
  | 'stone_axe'
  | 'pickaxe'
  | 'primitive_spear'
  | 'flint_dagger'
  | 'fiber_sling'
  | 'wooden_club';

export interface EquipmentState {
  cape: CapeItemId;
  armor: ArmorItemId;
  head: HeadItemId;
  offhand: OffhandItemId;
  mainhand: MainhandItemId;
}

export const DEFAULT_EQUIPMENT: EquipmentState = {
  cape: 'backpack',
  armor: 'fiber_tunic',
  head: 'none',
  offhand: 'none',
  mainhand: 'stone_axe',
};
