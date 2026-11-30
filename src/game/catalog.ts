/**
 * Catálogo central de dados da Fase 2 do SannMundo:
 * - Vocações ativas
 * - Itens (recursos, insumos, equipamentos com 60 durabilidade e consumíveis)
 * - Receitas primitivas Lv 0-1 (Bancada e Fogueira)
 * - Definições de nós de coleta e entradas do Diário do Conhecimento
 */

import type { EquipmentState, PaperDollLayer } from '../sprites/paperDollTypes';

export type VocationId =
  | 'mining'
  | 'woodcutting'
  | 'smithing'
  | 'carpentry'
  | 'alchemy';

export interface VocationDef {
  id: VocationId;
  name: string;
  shortName: string;
  description: string;
  color: string;
  iconPath: string;
}

export const VOCATIONS: readonly VocationDef[] = [
  {
    id: 'mining',
    name: 'Mineração',
    shortName: 'Mineração',
    description: 'Extração de pedras brutas e blocos minerais em afloramentos.',
    color: '#7cc4e8',
    iconPath: '/assets/icons/Weapon & Tool/Pickaxe.png',
  },
  {
    id: 'woodcutting',
    name: 'Corte & Extração Vegetal',
    shortName: 'Corte & Extração',
    description: 'Coleta de gravetos, fibras, ervas e corte de árvores jovens.',
    color: '#88d474',
    iconPath: '/assets/icons/Weapon & Tool/Axe.png',
  },
  {
    id: 'smithing',
    name: 'Ferraria & Metalurgia',
    shortName: 'Ferraria (Lítico)',
    description: 'Trabalho lítico em lascas de pedra, pontas e ferramentas primitivas.',
    color: '#e69b5c',
    iconPath: '/assets/icons/Weapon & Tool/Hammer.png',
  },
  {
    id: 'carpentry',
    name: 'Carpintaria & Curtume',
    shortName: 'Carpintaria',
    description: 'Trançado de cordas, cabos de madeira, lanças e escudos de casca.',
    color: '#c99b63',
    iconPath: '/assets/icons/Material/Wood Log.png',
  },
  {
    id: 'alchemy',
    name: 'Alquimia & Culinária',
    shortName: 'Alquimia',
    description: 'Preparo de pastas herbais, emplastros e chás na fogueira.',
    color: '#a8e07c',
    iconPath: '/assets/icons/Potion/Green Potion.png',
  },
];

export type ItemCategory = 'resource' | 'component' | 'equipment' | 'consumable';

export type EquipSlot = Exclude<PaperDollLayer, 'body'>;

export interface ItemDef {
  id: string;
  name: string;
  category: ItemCategory;
  description: string;
  iconPath: string;
  stackable: boolean;
  maxStack: number;
  equipSlot?: EquipSlot;
  paperDollId?: string;
  maxDurability?: number;
  /** Bônus ou efeito ao consumir */
  consumeEffect?: {
    healHp?: number;
    gatherSpeedBuffPct?: number;
    durationSeconds?: number;
  };
  /** Para o Diário do Conhecimento (recursos) */
  gatherVocation?: VocationId;
  requiredToolId?: string;
  masteryTarget?: number;
  masteryBonusText?: string;
  /** Família de perícia de arma a que este item pertence (para treinamento no Boneco de Treino) */
  weaponFamily?: WeaponFamilyId;
}

export const ITEMS: Record<string, ItemDef> = {
  // --- Recursos Coletáveis ---
  raw_stone: {
    id: 'raw_stone',
    name: 'Pedra Bruta',
    category: 'resource',
    description: 'Fragmento de rocha encontrado no solo. Base do trabalho lítico e reparos.',
    iconPath: '/assets/icons/Ore & Gem/Obsidian.png',
    stackable: true,
    maxStack: 99,
    gatherVocation: 'mining',
    masteryTarget: 60,
    masteryBonusText: '+5% de chance de obter +1 Pedra Bruta extra na coleta.',
  },
  stone_block: {
    id: 'stone_block',
    name: 'Bloco de Pedra',
    category: 'resource',
    description: 'Bloco sólido extraído de afloramentos rochosos com picareta.',
    iconPath: '/assets/icons/Ore & Gem/Coal.png',
    stackable: true,
    maxStack: 99,
    gatherVocation: 'mining',
    requiredToolId: 'stone_pickaxe',
    masteryTarget: 60,
    masteryBonusText: '+5% de chance de obter +1 Bloco de Pedra extra.',
  },
  long_stick: {
    id: 'long_stick',
    name: 'Graveto Longo',
    category: 'resource',
    description: 'Galho firme e reto ideal para esculpir cabos de ferramentas e lanças.',
    iconPath: '/assets/icons/Weapon & Tool/Wooden Staff.png',
    stackable: true,
    maxStack: 99,
    gatherVocation: 'woodcutting',
    masteryTarget: 60,
    masteryBonusText: '+5% de chance de obter +1 Graveto Longo extra.',
  },
  dry_twig: {
    id: 'dry_twig',
    name: 'Graveto Seco',
    category: 'resource',
    description: 'Graveto ressecado usado como acendedor e combustível leve na fogueira.',
    iconPath: '/assets/icons/Misc/Torch.png',
    stackable: true,
    maxStack: 99,
    gatherVocation: 'woodcutting',
    masteryTarget: 60,
    masteryBonusText: '+5% de chance de obter +1 Graveto Seco extra.',
  },
  plant_fiber: {
    id: 'plant_fiber',
    name: 'Fibra Vegetal',
    category: 'resource',
    description: 'Fios resistentes colhidos de tufos rasteiros para amarrações e cordas.',
    iconPath: '/assets/icons/Material/String.png',
    stackable: true,
    maxStack: 99,
    gatherVocation: 'woodcutting',
    masteryTarget: 60,
    masteryBonusText: '+5% de chance de obter +1 Fibra Vegetal extra.',
  },
  wild_herb: {
    id: 'wild_herb',
    name: 'Erva Silvestre',
    category: 'resource',
    description: 'Folha aromática da clareira com propriedades restauradoras.',
    iconPath: '/assets/icons/Food/Mushroom.png',
    stackable: true,
    maxStack: 99,
    gatherVocation: 'woodcutting',
    masteryTarget: 60,
    masteryBonusText: '+5% de chance de obter +1 Erva Silvestre extra.',
  },
  young_log: {
    id: 'young_log',
    name: 'Tora de Madeira Jovem',
    category: 'resource',
    description: 'Madeira resistente e casca flexível obtida ao derrubar árvores jovens.',
    iconPath: '/assets/icons/Material/Wood Log.png',
    stackable: true,
    maxStack: 99,
    gatherVocation: 'woodcutting',
    requiredToolId: 'stone_axe',
    masteryTarget: 60,
    masteryBonusText: '+5% de chance de obter +1 Tora de Madeira Jovem extra.',
  },

  // --- Insumos Manufaturados ---
  chipped_blade: {
    id: 'chipped_blade',
    name: 'Lâmina de Pedra Lascada',
    category: 'component',
    description: 'Pedra lascada com fio rústico, pronta para encaixe em machados.',
    iconPath: '/assets/icons/Weapon & Tool/Knife.png',
    stackable: true,
    maxStack: 99,
  },
  stone_point: {
    id: 'stone_point',
    name: 'Ponta de Pedra',
    category: 'component',
    description: 'Ponta afilada de rocha dura para picaretas e lanças primitivas.',
    iconPath: '/assets/icons/Weapon & Tool/Arrow.png',
    stackable: true,
    maxStack: 99,
  },
  fiber_rope: {
    id: 'fiber_rope',
    name: 'Corda de Fibra',
    category: 'component',
    description: 'Corda trançada que une firmemente cabos de madeira e pontas de pedra.',
    iconPath: '/assets/icons/Material/Rope.png',
    stackable: true,
    maxStack: 99,
  },
  wooden_handle: {
    id: 'wooden_handle',
    name: 'Cabo de Madeira',
    category: 'component',
    description: 'Empunhadura equilibrada entalhada a partir de um graveto longo.',
    iconPath: '/assets/icons/Material/Wooden Plank.png',
    stackable: true,
    maxStack: 99,
  },
  herb_paste: {
    id: 'herb_paste',
    name: 'Pasta de Ervas',
    category: 'component',
    description: 'Maceração espessa de ervas silvestres usada em curativos.',
    iconPath: '/assets/icons/Potion/Green Potion.png',
    stackable: true,
    maxStack: 99,
  },

  // --- Equipamentos & Ferramentas (60 Durabilidade) ---
  stone_axe: {
    id: 'stone_axe',
    name: 'Machado de Pedra Lascada',
    category: 'equipment',
    description: 'Necessário para cortar Árvores Jovens. Gasta 1 de durabilidade por ciclo.',
    iconPath: '/assets/icons/Weapon & Tool/Axe.png',
    stackable: false,
    maxStack: 1,
    equipSlot: 'mainhand',
    paperDollId: 'stone_axe',
    maxDurability: 60,
  },
  stone_pickaxe: {
    id: 'stone_pickaxe',
    name: 'Picareta de Pedra Pontuda',
    category: 'equipment',
    description: 'Necessária para minerar Afloramentos Rochosos. Gasta 1 de durabilidade por ciclo.',
    iconPath: '/assets/icons/Weapon & Tool/Pickaxe.png',
    stackable: false,
    maxStack: 1,
    equipSlot: 'mainhand',
    paperDollId: 'pickaxe',
    maxDurability: 60,
  },
  primitive_spear: {
    id: 'primitive_spear',
    name: 'Lança Primitiva',
    category: 'equipment',
    description: 'Arma simples de longo alcance para defesa inicial na clareira.',
    iconPath: '/assets/icons/Weapon & Tool/Wooden Sword.png',
    stackable: false,
    maxStack: 1,
    equipSlot: 'mainhand',
    paperDollId: 'primitive_spear',
    maxDurability: 60,
    weaponFamily: 'spears',
  },
  flint_dagger: {
    id: 'flint_dagger',
    name: 'Adaga de Sílex',
    category: 'equipment',
    description: 'Adaga curta de sílex para combate corpo a corpo.',
    iconPath: '/assets/icons/Weapon & Tool/Knife.png',
    stackable: false,
    maxStack: 1,
    equipSlot: 'mainhand',
    paperDollId: 'flint_dagger',
    maxDurability: 60,
    weaponFamily: 'swords',
  },
  fiber_sling: {
    id: 'fiber_sling',
    name: 'Funda de Fibra',
    category: 'equipment',
    description: 'Funda trançada de fibra vegetal para ataques à distância.',
    iconPath: '/assets/icons/Weapon & Tool/Wooden Staff.png',
    stackable: false,
    maxStack: 1,
    equipSlot: 'mainhand',
    paperDollId: 'fiber_sling',
    maxDurability: 60,
    weaponFamily: 'bows',
  },
  wooden_club: {
    id: 'wooden_club',
    name: 'Clava de Madeira',
    category: 'equipment',
    description: 'Clava simples de madeira para golpes contundentes.',
    iconPath: '/assets/icons/Weapon & Tool/Wooden Staff.png',
    stackable: false,
    maxStack: 1,
    equipSlot: 'mainhand',
    paperDollId: 'wooden_club',
    maxDurability: 60,
    weaponFamily: 'clubs',
  },
  bark_shield: {
    id: 'bark_shield',
    name: 'Escudo de Casca',
    category: 'equipment',
    description: 'Escudo leve de casca e madeira jovem amarrada com corda de fibra.',
    iconPath: '/assets/icons/Weapon & Tool/Wooden Shield.png',
    stackable: false,
    maxStack: 1,
    equipSlot: 'offhand',
    paperDollId: 'bark_shield',
    maxDurability: 60,
  },
  backpack: {
    id: 'backpack',
    name: 'Mochila de Explorador',
    category: 'equipment',
    description: 'Mochila básica para carregar os primeiros recursos da jornada.',
    iconPath: '/assets/icons/Equipment/Bag.png',
    stackable: false,
    maxStack: 1,
    equipSlot: 'cape',
    paperDollId: 'backpack',
    maxDurability: 60,
  },
  fiber_tunic: {
    id: 'fiber_tunic',
    name: 'Túnica de Fibra',
    category: 'equipment',
    description: 'Veste simples trançada com fibras vegetais.',
    iconPath: '/assets/icons/Equipment/Wooden Armor.png',
    stackable: false,
    maxStack: 1,
    equipSlot: 'armor',
    paperDollId: 'fiber_tunic',
    maxDurability: 60,
  },
  leather_armor: {
    id: 'leather_armor',
    name: 'Armadura de Couro',
    category: 'equipment',
    description: 'Proteção reforçada para futuros exploradores.',
    iconPath: '/assets/icons/Equipment/Leather Armor.png',
    stackable: false,
    maxStack: 1,
    equipSlot: 'armor',
    paperDollId: 'leather_armor',
    maxDurability: 60,
  },
  traveler_hood: {
    id: 'traveler_hood',
    name: 'Capuz de Viajante',
    category: 'equipment',
    description: 'Capuz leve para proteger do sol e da brisa da clareira.',
    iconPath: '/assets/icons/Equipment/Leather Helmet.png',
    stackable: false,
    maxStack: 1,
    equipSlot: 'head',
    paperDollId: 'hood',
    maxDurability: 60,
  },

  // --- Consumíveis ---
  primitive_poultice: {
    id: 'primitive_poultice',
    name: 'Emplastro Primitivo',
    category: 'consumable',
    description: 'Curativo de ervas e fibra que restaura +20 HP imediatamente.',
    iconPath: '/assets/icons/Potion/Red Potion.png',
    stackable: true,
    maxStack: 99,
    consumeEffect: {
      healHp: 20,
    },
  },
  invigorating_tea: {
    id: 'invigorating_tea',
    name: 'Chá Revigorante',
    category: 'consumable',
    description: 'Infusão quente que concede +15% de velocidade de coleta por 5 minutos.',
    iconPath: '/assets/icons/Potion/Green Potion 2.png',
    stackable: true,
    maxStack: 99,
    consumeEffect: {
      gatherSpeedBuffPct: 15,
      durationSeconds: 300,
    },
  },
};

export interface RecipeIngredient {
  itemId: string;
  amount: number;
}

export type CraftingStation = 'workbench' | 'campfire';

export interface RecipeDef {
  id: string;
  outputItemId: string;
  outputAmount: number;
  vocation: VocationId;
  station: CraftingStation;
  ingredients: readonly RecipeIngredient[];
  masteryTarget: 30;
  masteryBonusText: string;
}

export const RECIPES: readonly RecipeDef[] = [
  // --- Trabalho Lítico (Ferraria & Metalurgia - Bancada) ---
  {
    id: 'recipe_chipped_blade',
    outputItemId: 'chipped_blade',
    outputAmount: 1,
    vocation: 'smithing',
    station: 'workbench',
    ingredients: [{ itemId: 'raw_stone', amount: 2 }],
    masteryTarget: 30,
    masteryBonusText: '+5% de chance de produzir +1 Lâmina extra.',
  },
  {
    id: 'recipe_stone_point',
    outputItemId: 'stone_point',
    outputAmount: 1,
    vocation: 'smithing',
    station: 'workbench',
    ingredients: [{ itemId: 'raw_stone', amount: 2 }],
    masteryTarget: 30,
    masteryBonusText: '+5% de chance de produzir +1 Ponta extra.',
  },
  {
    id: 'recipe_stone_axe',
    outputItemId: 'stone_axe',
    outputAmount: 1,
    vocation: 'smithing',
    station: 'workbench',
    ingredients: [
      { itemId: 'wooden_handle', amount: 1 },
      { itemId: 'chipped_blade', amount: 1 },
      { itemId: 'fiber_rope', amount: 1 },
    ],
    masteryTarget: 30,
    masteryBonusText: '+5% de chance de não gastar durabilidade ao cortar.',
  },
  {
    id: 'recipe_stone_pickaxe',
    outputItemId: 'stone_pickaxe',
    outputAmount: 1,
    vocation: 'smithing',
    station: 'workbench',
    ingredients: [
      { itemId: 'wooden_handle', amount: 1 },
      { itemId: 'stone_point', amount: 1 },
      { itemId: 'fiber_rope', amount: 1 },
    ],
    masteryTarget: 30,
    masteryBonusText: '+5% de chance de não gastar durabilidade ao minerar.',
  },

  // --- Receitas de Armas Primitivas (Carpintaria & Ferraria - Bancada) ---
  {
    id: 'recipe_flint_dagger',
    outputItemId: 'flint_dagger',
    outputAmount: 1,
    vocation: 'smithing',
    station: 'workbench',
    ingredients: [
      { itemId: 'chipped_blade', amount: 1 },
      { itemId: 'wooden_handle', amount: 1 },
      { itemId: 'fiber_rope', amount: 1 },
    ],
    masteryTarget: 30,
    masteryBonusText: '+5% de precisão em combate corpo a corpo.',
  },
  {
    id: 'recipe_fiber_sling',
    outputItemId: 'fiber_sling',
    outputAmount: 1,
    vocation: 'carpentry',
    station: 'workbench',
    ingredients: [
      { itemId: 'fiber_rope', amount: 2 },
      { itemId: 'plant_fiber', amount: 1 },
    ],
    masteryTarget: 30,
    masteryBonusText: '+5% de alcance em ataques à distância.',
  },
  {
    id: 'recipe_wooden_club',
    outputItemId: 'wooden_club',
    outputAmount: 1,
    vocation: 'carpentry',
    station: 'workbench',
    ingredients: [
      { itemId: 'long_stick', amount: 2 },
      { itemId: 'raw_stone', amount: 1 },
      { itemId: 'fiber_rope', amount: 1 },
    ],
    masteryTarget: 30,
    masteryBonusText: '+5% de dano contundente.',
  },

  // --- Carpintaria & Curtume (Bancada) ---
  {
    id: 'recipe_fiber_rope',
    outputItemId: 'fiber_rope',
    outputAmount: 1,
    vocation: 'carpentry',
    station: 'workbench',
    ingredients: [{ itemId: 'plant_fiber', amount: 3 }],
    masteryTarget: 30,
    masteryBonusText: '+5% de chance de produzir +1 Corda de Fibra extra.',
  },
  {
    id: 'recipe_wooden_handle',
    outputItemId: 'wooden_handle',
    outputAmount: 1,
    vocation: 'carpentry',
    station: 'workbench',
    ingredients: [{ itemId: 'long_stick', amount: 1 }],
    masteryTarget: 30,
    masteryBonusText: '+5% de chance de produzir +1 Cabo extra.',
  },
  {
    id: 'recipe_primitive_spear',
    outputItemId: 'primitive_spear',
    outputAmount: 1,
    vocation: 'carpentry',
    station: 'workbench',
    ingredients: [
      { itemId: 'wooden_handle', amount: 1 },
      { itemId: 'stone_point', amount: 1 },
      { itemId: 'fiber_rope', amount: 1 },
    ],
    masteryTarget: 30,
    masteryBonusText: '+5% de durabilidade preservada em combate futuro.',
  },
  {
    id: 'recipe_bark_shield',
    outputItemId: 'bark_shield',
    outputAmount: 1,
    vocation: 'carpentry',
    station: 'workbench',
    ingredients: [
      { itemId: 'young_log', amount: 2 },
      { itemId: 'wooden_handle', amount: 1 },
      { itemId: 'fiber_rope', amount: 1 },
    ],
    masteryTarget: 30,
    masteryBonusText: '+5% de resistência em bloqueio futuro.',
  },

  // --- Alquimia & Culinária (Fogueira) ---
  {
    id: 'recipe_herb_paste',
    outputItemId: 'herb_paste',
    outputAmount: 1,
    vocation: 'alchemy',
    station: 'campfire',
    ingredients: [{ itemId: 'wild_herb', amount: 2 }],
    masteryTarget: 30,
    masteryBonusText: '+5% de chance de produzir +1 Pasta de Ervas extra.',
  },
  {
    id: 'recipe_primitive_poultice',
    outputItemId: 'primitive_poultice',
    outputAmount: 1,
    vocation: 'alchemy',
    station: 'campfire',
    ingredients: [
      { itemId: 'herb_paste', amount: 1 },
      { itemId: 'plant_fiber', amount: 1 },
    ],
    masteryTarget: 30,
    masteryBonusText: '+5% de chance de produzir +1 Emplastro extra.',
  },
  {
    id: 'recipe_invigorating_tea',
    outputItemId: 'invigorating_tea',
    outputAmount: 1,
    vocation: 'alchemy',
    station: 'campfire',
    ingredients: [
      { itemId: 'wild_herb', amount: 2 },
      { itemId: 'dry_twig', amount: 1 },
    ],
    masteryTarget: 30,
    masteryBonusText: '+5% de chance de preparar +1 Chá Revigorante extra.',
  },
];

/** ========================================================================
 *  Famílias de Armas (Fase 3A — Perícias de Combate)
 *  Cada personagem começa no Lv 0 nas 4 famílias. XP em qualquer família
 *  alimenta o XP Geral do Personagem 1:1 (+10 HP máximo por nível geral).
 *  ======================================================================== */

export type WeaponFamilyId = 'spears' | 'bows' | 'swords' | 'clubs';

export interface WeaponFamilyDef {
  id: WeaponFamilyId;
  name: string;
  shortName: string;
  description: string;
  color: string;
  iconPath: string;
}

export const WEAPON_FAMILIES: readonly WeaponFamilyDef[] = [
  {
    id: 'spears',
    name: 'Lanças & Hastes',
    shortName: 'Lanças',
    description: 'Armas de haste longa para estocada e alcance (alcance 2 células no boneco).',
    color: '#8ad6eb',
    iconPath: '/assets/icons/Weapon & Tool/Wooden Staff.png',
  },
  {
    id: 'bows',
    name: 'Arcos & Projéteis',
    shortName: 'Arcos',
    description: 'Armas de ataque à distância com arco e flecha.',
    color: '#c99b63',
    iconPath: '/assets/icons/Weapon & Tool/Bow.png',
  },
  {
    id: 'swords',
    name: 'Espadas & Lâminas Curtas',
    shortName: 'Espadas',
    description: 'Armas corpo a corpo de lâmina afiada (alcance 1 célula no boneco).',
    color: '#a8e07c',
    iconPath: '/assets/icons/Weapon & Tool/Iron Sword.png',
  },
  {
    id: 'clubs',
    name: 'Clavas & Cajados',
    shortName: 'Clavas',
    description: 'Armas contundentes e cajados — família padrão quando desarmado (alcance 1 célula).',
    color: '#e69b5c',
    iconPath: '/assets/icons/Weapon & Tool/Wooden Staff.png',
  },
];

/**
 * Mapeia o item equipado na mão principal para a família de perícia de arma.
 * Lê do campo explícito `weaponFamily` do item. Qualquer item sem família definida
 * (ferramentas, mãos livres) → Clavas & Cajados.
 */
export function weaponFamilyForMainhand(itemId: string | null): WeaponFamilyId {
  if (!itemId) return 'clubs';
  return ITEMS[itemId]?.weaponFamily ?? 'clubs';
}

/** Retorna o alcance (em células do mundo) para interagir com o Boneco de Treino. */
export function weaponReachCells(itemId: string | null): number {
  const fam = weaponFamilyForMainhand(itemId);
  return fam === 'spears' ? 2 : 1;
}

export interface BestiaryEntry {
  id: string;
  name: string;
  levelRange: string;
  habitat: string;
  description: string;
  drops: string;
  unlockedInPhase: boolean;
}

export const JOURNAL_BESTIARY: readonly BestiaryEntry[] = [
  {
    id: 'creature_moss_slime',
    name: 'Slime de Musgo',
    levelRange: 'Lv 1–2',
    habitat: 'Bordas úmidas da Clareira',
    description: 'Criatura gelatinosa pacífica que absorve folhas caídas. Avistada apenas nos limites externos.',
    drops: 'Gel de Musgo, Fibra Vegetal',
    unlockedInPhase: false,
  },
  {
    id: 'creature_young_boar',
    name: 'Javali Jovem',
    levelRange: 'Lv 2–3',
    habitat: 'Trilha do Bosque Norte',
    description: 'Animal territorial que fuça raízes e cascas. Fonte futura para Caça & Esfola.',
    drops: 'Couro Rústico, Carne Crua, Osso',
    unlockedInPhase: false,
  },
  {
    id: 'creature_ash_wolf',
    name: 'Lobo Cinzento',
    levelRange: 'Lv 3–5',
    habitat: 'Bosque Sombrio',
    description: 'Predador ágil que caça em matilha fora da proteção da fogueira.',
    drops: 'Pele Cinzenta, Presa Afiada',
    unlockedInPhase: false,
  },
];

export interface RegionEntry {
  id: string;
  name: string;
  kind: string;
  description: string;
  discoveredByDefault: boolean;
}

export const JOURNAL_REGIONS: readonly RegionEntry[] = [
  {
    id: 'region_starting_clearing',
    name: 'Clareira Inicial',
    kind: 'Zona Segura (Lv 0–1)',
    description: 'Refúgio cercado por árvores jovens, afloramentos e ervas silvestres ao redor de uma fogueira acolhedora.',
    discoveredByDefault: true,
  },
  {
    id: 'landmark_campfire',
    name: 'Fogueira Central',
    kind: 'Marco & Estação de Alquimia',
    description: 'Chama permanente usada para ferver chás revigorantes e preparar pastas e emplastros de ervas.',
    discoveredByDefault: true,
  },
  {
    id: 'landmark_workbench',
    name: 'Bancada Primitiva',
    kind: 'Marco & Estação de Manufatura',
    description: 'Mesa rústica de madeira onde ferramentas líticas, cabos, cordas e escudos são montados e reparados.',
    discoveredByDefault: true,
  },
  {
    id: 'region_whispering_woods',
    name: 'Bosque Sussurrante',
    kind: 'Zona Futura (Lv 2+)',
    description: 'Mata densa além dos arbustos da clareira, lar de criaturas selvagens e veios de cobre.',
    discoveredByDefault: false,
  },
];

/** Converte um mapa de equipamentos equipados no estado PaperDollSprite */
export function buildPaperDollEquipment(
  equipped: Partial<Record<EquipSlot, { itemId: string } | null>>
): EquipmentState {
  const getDoll = (slot: EquipSlot) => {
    const entry = equipped[slot];
    if (!entry) return 'none';
    return ITEMS[entry.itemId]?.paperDollId ?? 'none';
  };
  return {
    cape: getDoll('cape') as EquipmentState['cape'],
    armor: getDoll('armor') as EquipmentState['armor'],
    head: getDoll('head') as EquipmentState['head'],
    offhand: getDoll('offhand') as EquipmentState['offhand'],
    mainhand: getDoll('mainhand') as EquipmentState['mainhand'],
  };
}

/** Lista de IDs de recursos coletáveis que aparecem no Diário na aba Recursos & Coleta */
export const JOURNAL_RESOURCE_IDS: readonly string[] = [
  'raw_stone',
  'long_stick',
  'dry_twig',
  'plant_fiber',
  'wild_herb',
  'young_log',
  'stone_block',
];
