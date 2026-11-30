import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ITEMS,
  RECIPES,
  WEAPON_FAMILIES,
  buildPaperDollEquipment,
  type CraftingStation,
  type EquipSlot,
  type RecipeDef,
  type VocationId,
  type WeaponFamilyId,
  weaponFamilyForMainhand,
  weaponReachCells,
} from './game/catalog';
import type { SceneInteractTarget } from './game/ClearanceScene';
import {
  addItemToInventory,
  applyVocationXp,
  applyWeaponXp,
  canAddItemToInventory,
  canCraftRecipe,
  clearSaveState,
  countInventoryItem,
  createInitialSaveState,
  getCycleDurationSeconds,
  getMaxHp,
  hasRecipeMastery,
  hasResourceMastery,
  loadSaveState,
  persistSaveState,
  recordItemDiscovery,
  removeItemFromInventory,
  type GatherMode,
  type PlayerSaveState,
  type SimSpeed,
} from './game/progression';
import type { InteractableKind, PlayerHudStatus } from './game/types';
import { DEFAULT_EQUIPMENT } from './sprites/paperDollTypes';
import { CraftingModal } from './ui/CraftingModal';
import {
  FloatingEffects,
  type DiscoveryToastEntry,
  type FloatingTextEntry,
} from './ui/FloatingEffects';
import { GameViewport, type GameViewportHandle } from './ui/GameViewport';
import { GatheringBar, type ActiveTaskView } from './ui/GatheringBar';
import { InventoryPanel } from './ui/InventoryPanel';
import { JournalModal } from './ui/JournalModal';
import { TopHud } from './ui/TopHud';
import './App.css';

interface InternalActiveTask {
  kind: 'gather' | 'craft' | 'train';
  targetId: string;
  propKind?: InteractableKind;
  itemId: string;
  label: string;
  vocation: VocationId;
  weaponFamilyId?: WeaponFamilyId;
  recipeId?: string;
  mode: GatherMode;
  elapsed: number;
  strikeElapsed: number;
  waitingRespawn: boolean;
}

export default function App() {
  const [save, setSave] = useState<PlayerSaveState>(() => loadSaveState());
  const [hudStatus, setHudStatus] = useState<PlayerHudStatus>({
    animation: 'idle',
    direction: 'S',
    targetLabel: null,
    equipment: DEFAULT_EQUIPMENT,
  });

  const [showInventory, setShowInventory] = useState(true);
  const [showWeapons, setShowWeapons] = useState(false);
  const [craftingStation, setCraftingStation] = useState<CraftingStation | null>(null);
  const [journalOpen, setJournalOpen] = useState(false);

  const [activeTask, setActiveTask] = useState<InternalActiveTask | null>(null);
  const [focusCooldown, setFocusCooldown] = useState(0);
  const [sparkOffset, setSparkOffset] = useState({ x: 38, y: -12 });

  const [floatingTexts, setFloatingTexts] = useState<FloatingTextEntry[]>([]);
  const [discoveryToasts, setDiscoveryToasts] = useState<DiscoveryToastEntry[]>([]);

  const viewportRef = useRef<GameViewportHandle | null>(null);
  const saveRef = useRef(save);
  const taskRef = useRef(activeTask);
  const floatIdRef = useRef(1);
  const toastIdRef = useRef(1);

  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  // Grava progresso no localStorage com throttle leve e ao fechar a aba
  useEffect(() => {
    const timer = window.setTimeout(() => {
      persistSaveState(save);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [save]);

  useEffect(() => {
    const flushSave = () => persistSaveState(saveRef.current);
    window.addEventListener('beforeunload', flushSave);
    return () => window.removeEventListener('beforeunload', flushSave);
  }, []);

  useEffect(() => {
    taskRef.current = activeTask;
  }, [activeTask]);

  const paperDollEquipment = useMemo(
    () => buildPaperDollEquipment(save.equipped),
    [save.equipped]
  );

  const pushFloatingText = useCallback(
    (text: string, tone: FloatingTextEntry['tone'], offsetX = 0) => {
      const id = floatIdRef.current++;
      setFloatingTexts((prev) => [...prev.slice(-8), { id, text, tone, offsetX }]);
      window.setTimeout(() => {
        setFloatingTexts((prev) => prev.filter((item) => item.id !== id));
      }, 1450);
    },
    []
  );

  const pushDiscoveryToast = useCallback(
    (title: string, subtitle: string, itemId?: string) => {
      const id = toastIdRef.current++;
      setDiscoveryToasts((prev) => [...prev.slice(-2), { id, title, subtitle, itemId }]);
      window.setTimeout(() => {
        setDiscoveryToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  /** Conclui 1 ciclo de coleta ou manufatura com estado atualizado */
  const completeOneCycle = useCallback(
    (task: InternalActiveTask) => {
      const cur = saveRef.current;

      if (task.kind === 'gather') {
        const itemDef = ITEMS[task.itemId];
        if (!itemDef) return;

        // Valida ferramenta se for árvore ou rocha
        let updatedEquipped = cur.equipped;
        let toolBroke = false;
        if (task.propKind === 'tree' || task.propKind === 'rock') {
          const neededId = task.propKind === 'tree' ? 'stone_axe' : 'stone_pickaxe';
          const mainTool = cur.equipped.mainhand;
          if (!mainTool || mainTool.itemId !== neededId || (mainTool.durability ?? 0) <= 0) {
            pushFloatingText('Ferramenta ausente ou inutilizável!', 'warn');
            setActiveTask(null);
            return;
          }

          // Micro-bônus de maestria da ferramenta: 5% chance de preservar durabilidade
          const toolRecipeId = task.propKind === 'tree' ? 'recipe_stone_axe' : 'recipe_stone_pickaxe';
          const preserve = hasRecipeMastery(cur.journal, toolRecipeId) && Math.random() < 0.05;
          const nextDur = preserve
            ? mainTool.durability ?? 60
            : Math.max(0, (mainTool.durability ?? 60) - 1);

          updatedEquipped = {
            ...cur.equipped,
            mainhand: { ...mainTool, durability: nextDur },
          };
          if (nextDur === 0) {
            toolBroke = true;
          }
        }

        // Bônus de maestria do recurso: +5% chance de recurso extra
        const masteredBefore = hasResourceMastery(cur.journal, task.itemId);
        const yieldAmount = masteredBefore && Math.random() < 0.05 ? 2 : 1;

        const invResult = addItemToInventory(cur.inventory, task.itemId, yieldAmount);
        if (invResult.added === 0) {
          pushFloatingText('Inventário cheio!', 'warn');
          setActiveTask(null);
          return;
        }

        const prevCycles = cur.journal.resourceCycles[task.itemId] ?? 0;
        const nextCycles = prevCycles + 1;
        const masteryTarget = itemDef.masteryTarget ?? 60;
        const justMastered = prevCycles < masteryTarget && nextCycles >= masteryTarget;

        const disc = recordItemDiscovery(
          {
            ...cur.journal,
            resourceCycles: {
              ...cur.journal.resourceCycles,
              [task.itemId]: nextCycles,
            },
          },
          task.itemId
        );

        let nextState: PlayerSaveState = {
          ...cur,
          equipped: updatedEquipped,
          inventory: invResult.inventory,
          journal: disc.journal,
        };

        const xpRes = applyVocationXp(nextState, task.vocation, 1);
        nextState = xpRes.next;

        saveRef.current = nextState;
        setSave(nextState);
        viewportRef.current?.notifyGatherCycleComplete(task.targetId);

        pushFloatingText(`+1 XP`, 'xp', -22);
        pushFloatingText(`+${invResult.added} ${itemDef.name}`, 'loot', 22);

        if (xpRes.generalLeveledUp) {
          pushFloatingText(`Nível Geral ${nextState.generalLevel}! (+10 HP Máx)`, 'gold', 0);
        }
        if (toolBroke) {
          pushFloatingText(`${ITEMS[updatedEquipped.mainhand!.itemId].name} Inutilizável!`, 'warn', 0);
        }

        for (const newItemId of disc.newlyDiscoveredItems) {
          const dItem = ITEMS[newItemId];
          pushDiscoveryToast(
            `Descoberta: ${dItem.name}`,
            disc.newlyRevealedRecipes.length > 0
              ? `Página desbloqueada e ${disc.newlyRevealedRecipes.length} receita(s) revelada(s)!`
              : 'Página registrada no Diário do Conhecimento (J).',
            newItemId
          );
        }

        if (justMastered) {
          pushDiscoveryToast(
            `Maestria: ${itemDef.name}`,
            itemDef.masteryBonusText ?? 'Micro-bônus permanente ativado!',
            task.itemId
          );
        }

        if (toolBroke || !canAddItemToInventory(nextState.inventory, task.itemId, 1)) {
          setActiveTask(null);
          return;
        }

        setActiveTask((prev) =>
          prev
            ? {
                ...prev,
                elapsed: 0,
                waitingRespawn: prev.propKind === 'ground_node',
              }
            : null
        );
        return;
      }

      // --- Ciclo de Crafting ---
      if (task.kind === 'craft') {
        const recipe = RECIPES.find((r) => r.id === task.recipeId);
        if (!recipe) {
          setActiveTask(null);
          return;
        }

        if (!canCraftRecipe(cur.inventory, recipe)) {
          pushFloatingText('Materiais ou espaço insuficientes!', 'warn');
          setActiveTask(null);
          return;
        }

        let nextInv = cur.inventory;
        for (const ing of recipe.ingredients) {
          nextInv = removeItemFromInventory(nextInv, ing.itemId, ing.amount);
        }

        const outDef = ITEMS[recipe.outputItemId];
        const masteredBefore = hasRecipeMastery(cur.journal, recipe.id);
        const extraProc =
          outDef.stackable && masteredBefore && Math.random() < 0.05 ? 1 : 0;
        const totalProduced = recipe.outputAmount + extraProc;

        const addedRes = addItemToInventory(nextInv, recipe.outputItemId, totalProduced);
        nextInv = addedRes.inventory;

        const prevCount = cur.journal.recipeCrafted[recipe.id] ?? 0;
        const nextCount = prevCount + addedRes.added;
        const justMastered = prevCount < recipe.masteryTarget && nextCount >= recipe.masteryTarget;

        const discoveredRecipes = cur.journal.discoveredRecipes.includes(recipe.id)
          ? cur.journal.discoveredRecipes
          : [...cur.journal.discoveredRecipes, recipe.id];

        const disc = recordItemDiscovery(
          {
            ...cur.journal,
            discoveredRecipes,
            recipeCrafted: {
              ...cur.journal.recipeCrafted,
              [recipe.id]: nextCount,
            },
          },
          recipe.outputItemId
        );

        let nextState: PlayerSaveState = {
          ...cur,
          inventory: nextInv,
          journal: disc.journal,
        };
        const xpRes = applyVocationXp(nextState, recipe.vocation, 1);
        nextState = xpRes.next;
        saveRef.current = nextState;
        setSave(nextState);

        pushFloatingText('+1 XP', 'xp', -22);
        pushFloatingText(`+${addedRes.added} ${outDef.name}`, 'loot', 22);

        if (xpRes.generalLeveledUp) {
          pushFloatingText(`Nível Geral ${nextState.generalLevel}! (+10 HP Máx)`, 'gold', 0);
        }

        for (const newItemId of disc.newlyDiscoveredItems) {
          const dItem = ITEMS[newItemId];
          pushDiscoveryToast(
            `Novo Item: ${dItem.name}`,
            disc.newlyRevealedRecipes.length > 0
              ? `${disc.newlyRevealedRecipes.length} nova(s) receita(s) revelada(s)!`
              : 'Registrado no Diário do Conhecimento (J).',
            newItemId
          );
        }

        if (justMastered) {
          pushDiscoveryToast(
            `Maestria: ${outDef.name}`,
            recipe.masteryBonusText,
            outDef.id
          );
        }

        // Se 1x (Ativo), termina após 1 unidade; se Em Série (AFK), continua enquanto houver insumos
        if (task.mode === 'active') {
          setActiveTask(null);
        } else if (canCraftRecipe(nextState.inventory, recipe)) {
          setActiveTask((prev) => (prev ? { ...prev, elapsed: 0 } : null));
        } else {
          pushFloatingText('Série AFK concluída', 'gold', 0);
          setActiveTask(null);
        }
      }

      // --- Ciclo de Treino no Boneco ---
      if (task.kind === 'train') {
      const cur = saveRef.current;
      const famId = task.weaponFamilyId!;
      const famDef = WEAPON_FAMILIES.find((f) => f.id === famId);
      const mainhand = cur.equipped.mainhand;

      // Concede +1 XP na família da arma
      const xpRes = applyWeaponXp(cur, famId, 1);
      let nextState = xpRes.next;

      // Consome 1 de durabilidade da arma equipada (se houver)
      if (mainhand && (mainhand.durability ?? 0) > 0) {
        const nextDur = Math.max(0, (mainhand.durability ?? 0) - 1);
        nextState = {
          ...nextState,
          equipped: {
            ...nextState.equipped,
            mainhand: { ...mainhand, durability: nextDur },
          },
        };
        if (nextDur === 0) {
          pushFloatingText(`${ITEMS[mainhand.itemId].name} Inutilizável!`, 'warn', 0);
        }
      }

      saveRef.current = nextState;
      setSave(nextState);

      pushFloatingText(`+1 XP ${famDef?.name}`, 'xp', -22);
      if (xpRes.familyLeveledUp) {
        pushFloatingText(`${famDef?.name} Lv ${nextState.weaponFamilies[famId].level}!`, 'gold', 0);
      }
      if (xpRes.generalLeveledUp) {
        pushFloatingText(`Nível Geral ${nextState.generalLevel}! (+10 HP Máx)`, 'gold', 0);
      }

      // Para ao atingir Lv 1 na família da arma
      const famProgress = nextState.weaponFamilies[famId];
      if (famProgress.level >= 1) {
        setActiveTask(null);
        pushFloatingText(`Perícia ${famDef?.name} atingiu Lv 1. Treino concluído.`, 'gold');
        return;
      }

      // Continua treino (reseta ciclo de XP)
      setActiveTask((prev) => (prev ? { ...prev, elapsed: 0, strikeElapsed: 0 } : null));
    }
  },
  [pushDiscoveryToast, pushFloatingText]
);

  // Loop contínuo da simulação (progressão, respawns e buffs)
  useEffect(() => {
    let lastTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const realDt = Math.min((now - lastTime) / 1000, 0.25);
      lastTime = now;

      const curSave = saveRef.current;
      const simDt = realDt * curSave.simSpeed;

      if (curSave.teaBuffRemainingSeconds > 0) {
        const nextTea = Math.max(0, curSave.teaBuffRemainingSeconds - simDt);
        const nextWithTea = { ...curSave, teaBuffRemainingSeconds: nextTea };
        saveRef.current = nextWithTea;
        setSave((prev) =>
          prev.teaBuffRemainingSeconds > 0
            ? { ...prev, teaBuffRemainingSeconds: nextTea }
            : prev
        );
      }

      setFocusCooldown((prev) => (prev > 0 ? Math.max(0, prev - realDt) : 0));

      const task = taskRef.current;
      if (!task) return;

      if (task.waitingRespawn) {
        const stillRespawning = viewportRef.current?.isNodeRespawning(task.targetId) ?? false;
        if (!stillRespawning) {
          setActiveTask((prev) => (prev ? { ...prev, waitingRespawn: false, elapsed: 0 } : null));
        }
        return;
      }

      // --- Treino contínuo: golpe a cada 2,5s + ciclo de XP a cada 60s (Ativo) / 120s (AFK) ---
      if (task.kind === 'train') {
        // Golpe de arma a cada 2,5s (tempo de simulação)
        const nextStrike = task.strikeElapsed + simDt;
        if (nextStrike >= 2.5) {
          viewportRef.current?.notifyTrainingStrike(task.targetId);
          // Dano flutuante de 4 a 8 a cada golpe
          const dmg = 4 + Math.floor(Math.random() * 5);
          pushFloatingText(`-${dmg}`, 'loot', 18);
          setActiveTask((prev) => (prev ? { ...prev, strikeElapsed: 0 } : null));
        } else {
          setActiveTask((prev) => (prev ? { ...prev, strikeElapsed: nextStrike } : null));
        }
        // Animação de trabalho já é controlada pelos props isWorking/workingTargetId do GameViewport
      }

      const duration = getCycleDurationSeconds(task.mode, curSave.teaBuffRemainingSeconds);
      const nextElapsed = task.elapsed + simDt;

      if (nextElapsed >= duration) {
        completeOneCycle(task);
      } else {
        setActiveTask((prev) => (prev ? { ...prev, elapsed: nextElapsed } : null));
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [completeOneCycle]);

  // Atalhos de teclado globais (J = Diário, I = Inventário, ESC = fechar modais)
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      const key = e.key.toLowerCase();
      if (key === 'j') {
        setJournalOpen((v) => !v);
        setCraftingStation(null);
      } else if (key === 'i') {
        setShowInventory((v) => !v);
      } else if (key === 'escape') {
        setJournalOpen(false);
        setCraftingStation(null);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  /** Callback disparado quando o personagem chega até um objeto clicado no mundo 3D */
  const handleArriveAtInteractable = useCallback(
    (target: SceneInteractTarget) => {
      const cur = saveRef.current;

      if (target.kind === 'workbench') {
        setActiveTask(null);
        setJournalOpen(false);
        setCraftingStation('workbench');
        return;
      }
      if (target.kind === 'campfire') {
        setActiveTask(null);
        setJournalOpen(false);
        setCraftingStation('campfire');
        return;
      }

      if (target.kind === 'training_dummy') {
        const cur = saveRef.current;
        const mainhand = cur.equipped.mainhand;
        const familyId = weaponFamilyForMainhand(mainhand ? mainhand.itemId : null);

        // Não treina com ferramentas (machado/picareta) — apenas armas ou mãos livres
        if (mainhand && (mainhand.itemId === 'stone_axe' || mainhand.itemId === 'stone_pickaxe')) {
          pushFloatingText('Use uma arma ou esteja desarmado para treinar.', 'warn');
          return;
        }

        const reachCells = weaponReachCells(mainhand ? mainhand.itemId : null);

        setActiveTask(null);
        setJournalOpen(false);
        setCraftingStation(null);
        setActiveTask({
          kind: 'train',
          targetId: target.id,
          itemId: mainhand ? mainhand.itemId : 'none',
          label: 'Treinando no Boneco',
          vocation: 'smithing', // placeholder; armas usam weaponFamilyId
          weaponFamilyId: familyId,
          mode: cur.gatherMode,
          elapsed: 0,
          strikeElapsed: 0,
          waitingRespawn: false,
        });
        pushFloatingText(
          `Treino iniciado: ${WEAPON_FAMILIES.find((f) => f.id === familyId)?.name} (alcançe ${reachCells} célula${reachCells > 1 ? 's' : ''})`,
          'gold'
        );
        return;
      }

      if (target.kind === 'tree') {
        const tool = cur.equipped.mainhand;
        if (!tool || tool.itemId !== 'stone_axe') {
          pushFloatingText('Requer Machado de Pedra', 'warn');
          return;
        }
        if ((tool.durability ?? 0) <= 0) {
          pushFloatingText('Machado Inutilizável! Repare na Bancada', 'warn');
          return;
        }
      }

      if (target.kind === 'rock') {
        const tool = cur.equipped.mainhand;
        if (!tool || tool.itemId !== 'stone_pickaxe') {
          pushFloatingText('Requer Picareta de Pedra', 'warn');
          return;
        }
        if ((tool.durability ?? 0) <= 0) {
          pushFloatingText('Picareta Inutilizável! Repare na Bancada', 'warn');
          return;
        }
      }

      const itemId = target.resourceItemId;
      if (!itemId) return;
      const itemDef = ITEMS[itemId];
      if (!itemDef?.gatherVocation) return;

      if (!canAddItemToInventory(cur.inventory, itemId, 1)) {
        pushFloatingText('Inventário cheio!', 'warn');
        return;
      }

      const respawning = viewportRef.current?.isNodeRespawning(target.id) ?? false;
      setActiveTask({
        kind: 'gather',
        targetId: target.id,
        propKind: target.kind,
        itemId,
        label: itemDef.name,
        vocation: itemDef.gatherVocation,
        mode: cur.gatherMode,
        elapsed: 0,
        strikeElapsed: 0,
        waitingRespawn: respawning,
      });
    },
    [pushFloatingText]
  );

  const handleCancelCurrentAction = useCallback(() => {
    setActiveTask(null);
    setCraftingStation(null);
  }, []);

  /** Acelera o ciclo atual em -10s no Modo Ativo */
  const handleFocusBoost = useCallback(() => {
    const task = taskRef.current;
    if (!task || task.mode !== 'active' || task.waitingRespawn || focusCooldown > 0) return;

    setFocusCooldown(1.0);
    setSparkOffset({
      x: Math.round((Math.random() - 0.5) * 96),
      y: Math.round((Math.random() - 0.5) * 44 - 16),
    });
    pushFloatingText('✦ Foco -10s', 'gold', 0);

    const duration = getCycleDurationSeconds('active', saveRef.current.teaBuffRemainingSeconds);
    const nextElapsed = task.elapsed + 10;
    if (nextElapsed >= duration) {
      completeOneCycle(task);
    } else {
      setActiveTask((prev) => (prev ? { ...prev, elapsed: nextElapsed } : null));
    }
  }, [completeOneCycle, focusCooldown, pushFloatingText]);

  const handleToggleGatherMode = useCallback((mode: GatherMode) => {
    setSave((prev) => ({ ...prev, gatherMode: mode }));
    setActiveTask((prev) => (prev && prev.kind === 'gather' ? { ...prev, mode } : prev));
  }, []);

  const handleStartCraft = useCallback(
    (recipe: RecipeDef, mode: 'active' | 'afk') => {
      const outDef = ITEMS[recipe.outputItemId];
      if (!outDef || !canCraftRecipe(saveRef.current.inventory, recipe)) return;

      setCraftingStation(null);
      setActiveTask({
        kind: 'craft',
        targetId: recipe.station === 'campfire' ? 'campfire-center' : 'workbench-1',
        itemId: outDef.id,
        label: outDef.name,
        vocation: recipe.vocation,
        recipeId: recipe.id,
        mode,
        elapsed: 0,
        strikeElapsed: 0,
        waitingRespawn: false,
      });
    },
    []
  );

  /** Equipa um item do inventário no Paper Doll (trocando caso o slot esteja ocupado) */
  const handleEquipFromInventory = useCallback(
    (slotIndex: number) => {
      setSave((prev) => {
        const inst = prev.inventory[slotIndex];
        if (!inst) return prev;
        const def = ITEMS[inst.itemId];
        if (!def || def.category !== 'equipment' || !def.equipSlot) return prev;

        const targetSlot = def.equipSlot;
        const previouslyEquipped = prev.equipped[targetSlot];
        const nextInv = prev.inventory.map((s) => (s ? { ...s } : null));
        nextInv[slotIndex] = previouslyEquipped ? { ...previouslyEquipped } : null;

        return {
          ...prev,
          inventory: nextInv,
          equipped: {
            ...prev.equipped,
            [targetSlot]: { ...inst },
          },
        };
      });
    },
    []
  );

  /** Desequipa um item do Paper Doll de volta para um slot livre do inventário */
  const handleUnequipSlot = useCallback(
    (slot: EquipSlot) => {
      const cur = saveRef.current;
      const equippedInst = cur.equipped[slot];
      if (!equippedInst) return;

      const freeIdx = cur.inventory.findIndex((s) => s === null);
      if (freeIdx === -1) {
        pushFloatingText('Inventário cheio para desequipar!', 'warn');
        return;
      }

      setSave((prev) => {
        const currentItem = prev.equipped[slot];
        if (!currentItem) return prev;
        const idx = prev.inventory.findIndex((s) => s === null);
        if (idx === -1) return prev;
        const nextInv = prev.inventory.map((s) => (s ? { ...s } : null));
        nextInv[idx] = { ...currentItem };
        return {
          ...prev,
          inventory: nextInv,
          equipped: {
            ...prev.equipped,
            [slot]: null,
          },
        };
      });
    },
    [pushFloatingText]
  );

  /** Consome Emplastro Primitivo ou Chá Revigorante do inventário */
  const handleUseConsumable = useCallback(
    (slotIndex: number) => {
      const cur = saveRef.current;
      const inst = cur.inventory[slotIndex];
      if (!inst) return;
      const def = ITEMS[inst.itemId];
      if (!def || def.category !== 'consumable' || !def.consumeEffect) return;

      const maxHp = getMaxHp(cur.generalLevel);
      let nextHp = cur.hp;
      let nextTea = cur.teaBuffRemainingSeconds;

      if (def.consumeEffect.healHp) {
        nextHp = Math.min(maxHp, cur.hp + def.consumeEffect.healHp);
        pushFloatingText(`+${nextHp - cur.hp} HP`, 'loot');
      }
      if (def.consumeEffect.durationSeconds) {
        nextTea = def.consumeEffect.durationSeconds;
        pushFloatingText('+15% Coleta (5m)', 'gold');
      }

      setSave((prev) => {
        const target = prev.inventory[slotIndex];
        if (!target) return prev;
        const nextInv = prev.inventory.map((s) => (s ? { ...s } : null));
        if (target.quantity <= 1) {
          nextInv[slotIndex] = null;
        } else {
          nextInv[slotIndex] = { ...target, quantity: target.quantity - 1 };
        }
        return {
          ...prev,
          hp: nextHp,
          teaBuffRemainingSeconds: nextTea,
          inventory: nextInv,
        };
      });
    },
    [pushFloatingText]
  );

  /** Repara equipamento equipado na Bancada Primitiva com 1 Pedra Bruta */
  const handleRepairEquipped = useCallback(
    (slot: EquipSlot) => {
      const cur = saveRef.current;
      const inst = cur.equipped[slot];
      if (!inst || countInventoryItem(cur.inventory, 'raw_stone') < 1) return;

      setSave((prev) => {
        const target = prev.equipped[slot];
        if (!target || countInventoryItem(prev.inventory, 'raw_stone') < 1) return prev;
        const nextInv = removeItemFromInventory(prev.inventory, 'raw_stone', 1);
        return {
          ...prev,
          inventory: nextInv,
          equipped: {
            ...prev.equipped,
            [slot]: { ...target, durability: target.maxDurability ?? 60 },
          },
        };
      });
      pushFloatingText(`${ITEMS[inst.itemId].name} reparado!`, 'gold');
    },
    [pushFloatingText]
  );

  /** Repara ferramenta no inventário na Bancada Primitiva com 1 Pedra Bruta */
  const handleRepairInventory = useCallback(
    (slotIndex: number) => {
      const cur = saveRef.current;
      const inst = cur.inventory[slotIndex];
      if (!inst || countInventoryItem(cur.inventory, 'raw_stone') < 1) return;

      setSave((prev) => {
        const target = prev.inventory[slotIndex];
        if (!target || countInventoryItem(prev.inventory, 'raw_stone') < 1) return prev;
        const nextInv = removeItemFromInventory(prev.inventory, 'raw_stone', 1);
        const repairedTarget = nextInv[slotIndex];
        if (repairedTarget && repairedTarget.uid === target.uid) {
          repairedTarget.durability = repairedTarget.maxDurability ?? 60;
        }
        return {
          ...prev,
          inventory: nextInv,
        };
      });
      pushFloatingText(`${ITEMS[inst.itemId].name} reparado!`, 'gold');
    },
    [pushFloatingText]
  );

  const handleChangeSimSpeed = useCallback((speed: SimSpeed) => {
    setSave((prev) => ({ ...prev, simSpeed: speed }));
  }, []);

  const handleResetSave = useCallback(() => {
    if (!window.confirm('Deseja resetar o save e recomeçar no Lv 0?')) return;
    clearSaveState();
    setActiveTask(null);
    setCraftingStation(null);
    setJournalOpen(false);
    setSave(createInitialSaveState());
    pushFloatingText('Save reiniciado (Lv 0)', 'gold');
  }, [pushFloatingText]);

  const activeTaskView: ActiveTaskView | null = activeTask
    ? {
        kind: activeTask.kind,
        label: activeTask.label,
        itemId: activeTask.itemId,
        mode: activeTask.mode,
        elapsed: activeTask.elapsed,
        duration: getCycleDurationSeconds(activeTask.mode, save.teaBuffRemainingSeconds),
        waitingRespawn: activeTask.waitingRespawn,
      }
    : null;

  return (
    <main className="app-shell">
      <GameViewport
        ref={viewportRef}
        equipment={paperDollEquipment}
        simSpeed={save.simSpeed}
        isWorking={Boolean(activeTask && !activeTask.waitingRespawn)}
        workingTargetId={activeTask?.targetId ?? null}
        onStatusChange={setHudStatus}
        onArriveAtInteractable={handleArriveAtInteractable}
        onCancelCurrentAction={handleCancelCurrentAction}
      />

      <TopHud
        save={save}
        showInventory={showInventory}
        onToggleInventory={() => setShowInventory((v) => !v)}
        onOpenJournal={() => {
          setCraftingStation(null);
          setJournalOpen(true);
        }}
        onChangeSimSpeed={handleChangeSimSpeed}
        onResetSave={handleResetSave}
        showWeapons={showWeapons}
        onToggleWeaponView={() => setShowWeapons((v) => !v)}
      />

      {showInventory && (
        <InventoryPanel
          status={hudStatus}
          inventory={save.inventory}
          equipped={save.equipped}
          onEquipFromInventory={handleEquipFromInventory}
          onUnequipSlot={handleUnequipSlot}
          onUseConsumable={handleUseConsumable}
        />
      )}

      <GatheringBar
        task={activeTaskView}
        focusCooldown={focusCooldown}
        onToggleMode={handleToggleGatherMode}
        onFocusBoost={handleFocusBoost}
        onCancel={handleCancelCurrentAction}
      />

      <FloatingEffects
        floatingTexts={floatingTexts}
        discoveryToasts={discoveryToasts}
        showActiveSpark={Boolean(
          activeTask && activeTask.mode === 'active' && !activeTask.waitingRespawn
        )}
        focusCooldown={focusCooldown}
        sparkOffset={sparkOffset}
        onClickSpark={handleFocusBoost}
      />

      {craftingStation && (
        <CraftingModal
          station={craftingStation}
          save={save}
          onClose={() => setCraftingStation(null)}
          onStartCraft={handleStartCraft}
          onRepairEquipped={handleRepairEquipped}
          onRepairInventory={handleRepairInventory}
        />
      )}

      {journalOpen && (
        <JournalModal
          journal={save.journal}
          onClose={() => setJournalOpen(false)}
        />
      )}

      <div className="controls-hint">
        <span><strong>Chão / WASD:</strong> mover</span>
        <span><strong>Recursos no chão / Árvores / Rochas:</strong> coletar</span>
        <span><strong>Bancada / Fogueira:</strong> criar &amp; reparar</span>
        <span><strong>J:</strong> Diário · <strong>I:</strong> Inventário</span>
      </div>
    </main>
  );
}
