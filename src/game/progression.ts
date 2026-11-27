/**
 * Regras puras de progressão, XP cadenciado (1 min Ativo / 2 min AFK),
 * inventário real de 20 slots, durabilidade (60 pontos), reparo e persistência local.
 */

import {
  ITEMS,
  JOURNAL_REGIONS,
  RECIPES,
  VOCATIONS,
  WEAPON_FAMILIES,
  type EquipSlot,
  type RecipeDef,
  type VocationId,
  type WeaponFamilyId,
} from './catalog';

export const SAVE_STORAGE_KEY = 'sannmundo_phase2_save_v1';
export const INVENTORY_SIZE = 20;
export const BASE_HP = 50;
export const HP_PER_LEVEL = 10;
export const ACTIVE_CYCLE_SECONDS = 60;
export const AFK_CYCLE_SECONDS = 120;

export interface InventoryItemInstance {
  uid: string;
  itemId: string;
  quantity: number;
  durability?: number;
  maxDurability?: number;
}

export type EquippedSlotsState = Record<EquipSlot, InventoryItemInstance | null>;

export interface SkillProgress {
  level: number;
  xp: number;
}

export interface JournalProgress {
  discoveredItems: string[];
  discoveredRecipes: string[];
  discoveredRegions: string[];
  resourceCycles: Record<string, number>;
  recipeCrafted: Record<string, number>;
}

export type GatherMode = 'active' | 'afk';
export type SimSpeed = 1 | 30;

export interface PlayerSaveState {
  generalXp: number;
  generalLevel: number;
  hp: number;
  vocations: Record<VocationId, SkillProgress>;
  weaponFamilies: Record<WeaponFamilyId, SkillProgress>;
  inventory: Array<InventoryItemInstance | null>;
  equipped: EquippedSlotsState;
  journal: JournalProgress;
  gatherMode: GatherMode;
  simSpeed: SimSpeed;
  teaBuffRemainingSeconds: number;
}

let uidCounter = 1;
export function nextItemUid(): string {
  uidCounter += 1;
  return `itm_${Date.now().toString(36)}_${uidCounter}`;
}

/** Meta de XP para subir do nível `level` para `level + 1` (Lv 0 -> Lv 1 = 240 XP) */
export function xpRequiredForLevel(level: number): number {
  return 240 * (level + 1);
}

/** HP máximo baseado no nível geral (base 50 HP, +10 por nível) */
export function getMaxHp(generalLevel: number): number {
  return BASE_HP + generalLevel * HP_PER_LEVEL;
}

/** Cria o estado inicial de um personagem novo no Lv 0 */
export function createInitialSaveState(): PlayerSaveState {
  const vocations = {} as Record<VocationId, SkillProgress>;
  for (const voc of VOCATIONS) {
    vocations[voc.id] = { level: 0, xp: 0 };
  }

  const weaponFamilies = {} as Record<WeaponFamilyId, SkillProgress>;
  for (const fam of WEAPON_FAMILIES) {
    weaponFamilies[fam.id] = { level: 0, xp: 0 };
  }

  const inventory: Array<InventoryItemInstance | null> = Array.from(
    { length: INVENTORY_SIZE },
    () => null
  );

  // Personagem começa com mochila e túnica de fibra básicas equipadas (60/60 dur)
  const equipped: EquippedSlotsState = {
    cape: {
      uid: 'starter_cape',
      itemId: 'backpack',
      quantity: 1,
      durability: 60,
      maxDurability: 60,
    },
    armor: {
      uid: 'starter_armor',
      itemId: 'fiber_tunic',
      quantity: 1,
      durability: 60,
      maxDurability: 60,
    },
    head: null,
    offhand: null,
    mainhand: null,
  };

  return {
    generalXp: 0,
    generalLevel: 0,
    hp: BASE_HP,
    vocations,
    weaponFamilies,
    inventory,
    equipped,
    journal: {
      discoveredItems: [],
      discoveredRecipes: [],
      discoveredRegions: JOURNAL_REGIONS.filter((r) => r.discoveredByDefault).map((r) => r.id),
      resourceCycles: {},
      recipeCrafted: {},
    },
    gatherMode: 'active',
    simSpeed: 1,
    teaBuffRemainingSeconds: 0,
  };
}

/** Adiciona XP em uma vocação e alimenta o XP Geral 1:1 (regras Lv 0 -> Lv 1 = 240 XP) */
export function applyVocationXp(
  state: PlayerSaveState,
  vocationId: VocationId,
  amount: number
): {
  next: PlayerSaveState;
  vocationLeveledUp: boolean;
  generalLeveledUp: boolean;
} {
  const prevSkill = state.vocations[vocationId];
  let vocXp = prevSkill.xp + amount;
  let vocLv = prevSkill.level;
  let vocationLeveledUp = false;

  while (vocXp >= xpRequiredForLevel(vocLv)) {
    vocXp -= xpRequiredForLevel(vocLv);
    vocLv += 1;
    vocationLeveledUp = true;
  }

  let genXp = state.generalXp + amount;
  let genLv = state.generalLevel;
  let generalLeveledUp = false;

  while (genXp >= xpRequiredForLevel(genLv)) {
    genXp -= xpRequiredForLevel(genLv);
    genLv += 1;
    generalLeveledUp = true;
  }

  const newMaxHp = getMaxHp(genLv);
  const hp = generalLeveledUp ? newMaxHp : Math.min(state.hp, newMaxHp);

  return {
    next: {
      ...state,
      generalXp: genXp,
      generalLevel: genLv,
      hp,
      vocations: {
        ...state.vocations,
        [vocationId]: { level: vocLv, xp: vocXp },
      },
    },
    vocationLeveledUp,
    generalLeveledUp,
  };
}

/** Adiciona XP em uma família de arma e alimenta o XP Geral 1:1 (Lv 0 -> Lv 1 = 240 XP) */
export function applyWeaponXp(
  state: PlayerSaveState,
  familyId: WeaponFamilyId,
  amount: number
): {
  next: PlayerSaveState;
  familyLeveledUp: boolean;
  generalLeveledUp: boolean;
} {
  const prevSkill = state.weaponFamilies[familyId];
  let famXp = prevSkill.xp + amount;
  let famLv = prevSkill.level;
  let familyLeveledUp = false;

  while (famXp >= xpRequiredForLevel(famLv)) {
    famXp -= xpRequiredForLevel(famLv);
    famLv += 1;
    familyLeveledUp = true;
  }

  let genXp = state.generalXp + amount;
  let genLv = state.generalLevel;
  let generalLeveledUp = false;

  while (genXp >= xpRequiredForLevel(genLv)) {
    genXp -= xpRequiredForLevel(genLv);
    genLv += 1;
    generalLeveledUp = true;
  }

  const newMaxHp = getMaxHp(genLv);
  const hp = generalLeveledUp ? newMaxHp : Math.min(state.hp, newMaxHp);

  return {
    next: {
      ...state,
      generalXp: genXp,
      generalLevel: genLv,
      hp,
      weaponFamilies: {
        ...state.weaponFamilies,
        [familyId]: { level: famLv, xp: famXp },
      },
    },
    familyLeveledUp,
    generalLeveledUp,
  };
}

/** Retorna quantidade total de um item no inventário */
export function countInventoryItem(
  inventory: readonly (InventoryItemInstance | null)[],
  itemId: string
): number {
  let total = 0;
  for (const slot of inventory) {
    if (slot && slot.itemId === itemId) {
      total += slot.quantity;
    }
  }
  return total;
}

/** Verifica se o inventário comporta adicionar `amount` unidades do item */
export function canAddItemToInventory(
  inventory: readonly (InventoryItemInstance | null)[],
  itemId: string,
  amount = 1
): boolean {
  const def = ITEMS[itemId];
  if (!def || amount <= 0) return false;

  if (!def.stackable) {
    let freeSlots = 0;
    for (const slot of inventory) {
      if (!slot) freeSlots += 1;
    }
    return freeSlots >= amount;
  }

  let remaining = amount;
  for (const slot of inventory) {
    if (slot && slot.itemId === itemId && slot.quantity < def.maxStack) {
      remaining -= def.maxStack - slot.quantity;
      if (remaining <= 0) return true;
    }
  }
  for (const slot of inventory) {
    if (!slot) {
      remaining -= def.maxStack;
      if (remaining <= 0) return true;
    }
  }
  return false;
}

/** Adiciona um item ao inventário respeitando empilhamento ou instâncias com durabilidade */
export function addItemToInventory(
  inventory: readonly (InventoryItemInstance | null)[],
  itemId: string,
  amount = 1,
  customDurability?: number
): { inventory: Array<InventoryItemInstance | null>; added: number } {
  const def = ITEMS[itemId];
  if (!def || amount <= 0) {
    return { inventory: [...inventory], added: 0 };
  }

  const next = inventory.map((s) => (s ? { ...s } : null));
  let remaining = amount;

  if (def.stackable) {
    for (let i = 0; i < next.length && remaining > 0; i++) {
      const slot = next[i];
      if (slot && slot.itemId === itemId && slot.quantity < def.maxStack) {
        const space = def.maxStack - slot.quantity;
        const take = Math.min(space, remaining);
        slot.quantity += take;
        remaining -= take;
      }
    }
    for (let i = 0; i < next.length && remaining > 0; i++) {
      if (!next[i]) {
        const take = Math.min(def.maxStack, remaining);
        next[i] = {
          uid: nextItemUid(),
          itemId,
          quantity: take,
        };
        remaining -= take;
      }
    }
  } else {
    for (let i = 0; i < next.length && remaining > 0; i++) {
      if (!next[i]) {
        const maxDur = def.maxDurability ?? 60;
        next[i] = {
          uid: nextItemUid(),
          itemId,
          quantity: 1,
          durability: customDurability ?? maxDur,
          maxDurability: maxDur,
        };
        remaining -= 1;
      }
    }
  }

  return { inventory: next, added: amount - remaining };
}

/** Remove `amount` unidades de um item do inventário */
export function removeItemFromInventory(
  inventory: readonly (InventoryItemInstance | null)[],
  itemId: string,
  amount: number
): Array<InventoryItemInstance | null> {
  const next = inventory.map((s) => (s ? { ...s } : null));
  let remaining = amount;

  for (let i = next.length - 1; i >= 0 && remaining > 0; i--) {
    const slot = next[i];
    if (!slot || slot.itemId !== itemId) continue;
    if (slot.quantity <= remaining) {
      remaining -= slot.quantity;
      next[i] = null;
    } else {
      slot.quantity -= remaining;
      remaining = 0;
    }
  }

  return next;
}

/** Verifica se o jogador pode fabricar uma receita */
export function canCraftRecipe(
  inventory: readonly (InventoryItemInstance | null)[],
  recipe: RecipeDef
): boolean {
  for (const ing of recipe.ingredients) {
    if (countInventoryItem(inventory, ing.itemId) < ing.amount) {
      return false;
    }
  }
  return canAddItemToInventory(inventory, recipe.outputItemId, recipe.outputAmount);
}

/** Verifica se uma receita foi revelada pela descoberta de ao menos 1 ingrediente (ou da própria receita) */
export function isRecipeRevealed(journal: JournalProgress, recipe: RecipeDef): boolean {
  if (journal.discoveredRecipes.includes(recipe.id)) return true;
  return recipe.ingredients.some((ing) => journal.discoveredItems.includes(ing.itemId));
}

/** Verifica se um item de recurso atingiu a Maestria (60 ciclos) */
export function hasResourceMastery(journal: JournalProgress, itemId: string): boolean {
  const target = ITEMS[itemId]?.masteryTarget ?? 60;
  return (journal.resourceCycles[itemId] ?? 0) >= target;
}

/** Verifica se uma receita atingiu a Maestria (30 unidades) */
export function hasRecipeMastery(journal: JournalProgress, recipeId: string): boolean {
  const recipe = RECIPES.find((r) => r.id === recipeId);
  const target = recipe?.masteryTarget ?? 30;
  return (journal.recipeCrafted[recipeId] ?? 0) >= target;
}

/** Calcula duração de ciclo efetiva (60s Ativo / 120s AFK, acelerado por Chá Revigorante +15%) */
export function getCycleDurationSeconds(
  mode: GatherMode,
  teaBuffRemainingSeconds: number
): number {
  const base = mode === 'active' ? ACTIVE_CYCLE_SECONDS : AFK_CYCLE_SECONDS;
  return teaBuffRemainingSeconds > 0 ? base / 1.15 : base;
}

/** Registra descoberta de item e retorna avisos dourados gerados */
export function recordItemDiscovery(
  journal: JournalProgress,
  itemId: string
): { journal: JournalProgress; newlyDiscoveredItems: string[]; newlyRevealedRecipes: string[] } {
  const discoveredItems = [...journal.discoveredItems];
  const newlyDiscoveredItems: string[] = [];
  const newlyRevealedRecipes: string[] = [];

  if (!discoveredItems.includes(itemId)) {
    // Checa receitas reveladas ANTES de adicionar
    const previouslyRevealed = new Set(
      RECIPES.filter((r) => isRecipeRevealed(journal, r)).map((r) => r.id)
    );
    discoveredItems.push(itemId);
    newlyDiscoveredItems.push(itemId);

    const updatedJournal: JournalProgress = {
      ...journal,
      discoveredItems,
    };
    for (const r of RECIPES) {
      if (!previouslyRevealed.has(r.id) && isRecipeRevealed(updatedJournal, r)) {
        newlyRevealedRecipes.push(r.id);
      }
    }
    return {
      journal: updatedJournal,
      newlyDiscoveredItems,
      newlyRevealedRecipes,
    };
  }

  return {
    journal,
    newlyDiscoveredItems,
    newlyRevealedRecipes,
  };
}

/** Carrega save do localStorage com validação segura */
export function loadSaveState(): PlayerSaveState {
  const fallback = createInitialSaveState();
  try {
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PlayerSaveState>;
    if (!parsed || typeof parsed !== 'object') return fallback;

    const vocations = { ...fallback.vocations };
    if (parsed.vocations) {
      for (const voc of VOCATIONS) {
        const saved = parsed.vocations[voc.id];
        if (saved && typeof saved.level === 'number' && typeof saved.xp === 'number') {
          vocations[voc.id] = {
            level: Math.max(0, Math.floor(saved.level)),
            xp: Math.max(0, Math.floor(saved.xp)),
          };
        }
      }
    }

    const weaponFamilies = { ...fallback.weaponFamilies };
    if (parsed.weaponFamilies && typeof parsed.weaponFamilies === 'object') {
      for (const fam of WEAPON_FAMILIES) {
        const saved = parsed.weaponFamilies[fam.id];
        if (saved && typeof saved.level === 'number' && typeof saved.xp === 'number') {
          weaponFamilies[fam.id] = {
            level: Math.max(0, Math.floor(saved.level)),
            xp: Math.max(0, Math.floor(saved.xp)),
          };
        }
      }
    }

    const inventory = Array.from({ length: INVENTORY_SIZE }, (_, idx) => {
      const slot = parsed.inventory?.[idx];
      if (!slot || !ITEMS[slot.itemId]) return null;
      return {
        uid: String(slot.uid || nextItemUid()),
        itemId: slot.itemId,
        quantity: Math.max(1, Math.floor(slot.quantity || 1)),
        durability: slot.durability,
        maxDurability: slot.maxDurability,
      };
    });

    const equipped: EquippedSlotsState = { ...fallback.equipped };
    if (parsed.equipped) {
      for (const slotKey of ['cape', 'armor', 'head', 'offhand', 'mainhand'] as EquipSlot[]) {
        const entry = parsed.equipped[slotKey];
        if (entry === null) {
          equipped[slotKey] = null;
        } else if (entry && ITEMS[entry.itemId]) {
          equipped[slotKey] = {
            uid: String(entry.uid || nextItemUid()),
            itemId: entry.itemId,
            quantity: 1,
            durability: entry.durability ?? ITEMS[entry.itemId].maxDurability ?? 60,
            maxDurability: entry.maxDurability ?? ITEMS[entry.itemId].maxDurability ?? 60,
          };
        }
      }
    }

    const generalLevel = Math.max(0, Math.floor(parsed.generalLevel ?? 0));
    const maxHp = getMaxHp(generalLevel);

    return {
      generalXp: Math.max(0, Math.floor(parsed.generalXp ?? 0)),
      generalLevel,
      hp: Math.max(1, Math.min(maxHp, Math.floor(parsed.hp ?? maxHp))),
      vocations,
      weaponFamilies,
      inventory,
      equipped,
      journal: {
        discoveredItems: Array.isArray(parsed.journal?.discoveredItems)
          ? parsed.journal.discoveredItems.filter((id) => Boolean(ITEMS[id]))
          : fallback.journal.discoveredItems,
        discoveredRecipes: Array.isArray(parsed.journal?.discoveredRecipes)
          ? parsed.journal.discoveredRecipes
          : fallback.journal.discoveredRecipes,
        discoveredRegions: Array.isArray(parsed.journal?.discoveredRegions)
          ? Array.from(
              new Set([...fallback.journal.discoveredRegions, ...parsed.journal.discoveredRegions])
            )
          : fallback.journal.discoveredRegions,
        resourceCycles: parsed.journal?.resourceCycles ?? {},
        recipeCrafted: parsed.journal?.recipeCrafted ?? {},
      },
      gatherMode: parsed.gatherMode === 'afk' ? 'afk' : 'active',
      simSpeed: parsed.simSpeed === 30 ? 30 : 1,
      teaBuffRemainingSeconds: Math.max(0, Number(parsed.teaBuffRemainingSeconds ?? 0)),
    };
  } catch {
    return fallback;
  }
}

export function persistSaveState(state: PlayerSaveState): void {
  try {
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignora falha de quota em modo privado
  }
}

export function clearSaveState(): void {
  try {
    window.localStorage.removeItem(SAVE_STORAGE_KEY);
  } catch {
    // Ignora erro de storage
  }
}
