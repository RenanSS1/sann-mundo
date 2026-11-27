/**
 * Janela limpa de Crafting Primitivo (Bancada Primitiva e Fogueira):
 * - Abas por vocação: Trabalho Lítico (Ferraria), Carpintaria e Alquimia & Culinária
 * - Opção de produzir 1x (Ativo) ou Em Série (AFK)
 * - Seção de Reparo na Bancada usando 1 Pedra Bruta para restaurar durabilidade (60/60)
 */

import { useState } from 'react';
import {
  ITEMS,
  RECIPES,
  type CraftingStation,
  type EquipSlot,
  type RecipeDef,
  type VocationId,
} from '../game/catalog';
import {
  canCraftRecipe,
  countInventoryItem,
  hasRecipeMastery,
  isRecipeRevealed,
  type PlayerSaveState,
} from '../game/progression';
import { ItemIcon } from './ItemIcon';

interface CraftingModalProps {
  station: CraftingStation;
  save: PlayerSaveState;
  onClose: () => void;
  onStartCraft: (recipe: RecipeDef, mode: 'active' | 'afk') => void;
  onRepairEquipped: (slot: EquipSlot) => void;
  onRepairInventory: (slotIndex: number) => void;
}

const TABS: Array<{ id: VocationId; label: string; station: CraftingStation }> = [
  { id: 'smithing', label: 'Trabalho Lítico (Ferraria)', station: 'workbench' },
  { id: 'carpentry', label: 'Carpintaria & Curtume', station: 'workbench' },
  { id: 'alchemy', label: 'Alquimia & Culinária', station: 'campfire' },
];

export function CraftingModal({
  station,
  save,
  onClose,
  onStartCraft,
  onRepairEquipped,
  onRepairInventory,
}: CraftingModalProps) {
  const defaultTab: VocationId = station === 'campfire' ? 'alchemy' : 'smithing';
  const [activeTab, setActiveTab] = useState<VocationId>(defaultTab);

  const tabRecipes = RECIPES.filter((r) => r.vocation === activeTab);
  const revealedRecipes = tabRecipes.filter((r) => isRecipeRevealed(save.journal, r));
  const hiddenCount = tabRecipes.length - revealedRecipes.length;
  const rawStoneCount = countInventoryItem(save.inventory, 'raw_stone');

  // Lista ferramentas/equipamentos com desgaste para reparo na Bancada
  const damagedEquipped: Array<{ slot: EquipSlot; itemId: string; dur: number; max: number }> = [];
  for (const slot of ['mainhand', 'offhand', 'armor', 'head', 'cape'] as EquipSlot[]) {
    const inst = save.equipped[slot];
    if (inst && inst.maxDurability && (inst.durability ?? 0) < inst.maxDurability) {
      damagedEquipped.push({
        slot,
        itemId: inst.itemId,
        dur: inst.durability ?? 0,
        max: inst.maxDurability,
      });
    }
  }

  const damagedInventory: Array<{ index: number; itemId: string; dur: number; max: number }> = [];
  save.inventory.forEach((inst, index) => {
    if (inst && inst.maxDurability && (inst.durability ?? 0) < inst.maxDurability) {
      damagedInventory.push({
        index,
        itemId: inst.itemId,
        dur: inst.durability ?? 0,
        max: inst.maxDurability,
      });
    }
  });

  const hasAnyDamaged = damagedEquipped.length > 0 || damagedInventory.length > 0;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <section
        className="modal-card crafting-modal"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Manufatura Primitiva"
      >
        <header className="modal-header">
          <div className="modal-title-group">
            <ItemIcon
              src={
                station === 'campfire'
                  ? '/assets/icons/Misc/Torch.png'
                  : '/assets/icons/Weapon & Tool/Hammer.png'
              }
              alt={station}
              size={28}
            />
            <div>
              <h2>
                {station === 'campfire' ? 'Fogueira Central' : 'Bancada Primitiva'}
              </h2>
              <p>
                {station === 'campfire'
                  ? 'Alquimia & Culinária · Produção Ativa (60s) ou Em Série (120s)'
                  : 'Trabalho Lítico, Carpintaria & Reparos · Produção Ativa ou AFK'}
              </p>
            </div>
          </div>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Fechar">
            ✕
          </button>
        </header>

        {/* Abas por vocação */}
        <nav className="modal-tabs">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`modal-tab ${activeTab === tab.id ? 'is-active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              <span>{tab.label}</span>
              {tab.station !== station && (
                <span className="tab-station-tag">
                  {tab.station === 'campfire' ? 'Fogueira' : 'Bancada'}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="modal-body">
          {/* Seção de Reparo (disponível na Bancada Primitiva) */}
          {station === 'workbench' && hasAnyDamaged && (
            <div className="repair-box">
              <div className="repair-header">
                <strong>Reparo de Ferramentas e Equipamentos</strong>
                <span>Custo: 1 Pedra Bruta (Você possui: {rawStoneCount})</span>
              </div>
              <div className="repair-list">
                {damagedEquipped.map((entry) => {
                  const def = ITEMS[entry.itemId];
                  return (
                    <div key={`eq-${entry.slot}`} className="repair-row">
                      <ItemIcon itemId={entry.itemId} alt={def.name} size={22} />
                      <span className="repair-name">
                        {def.name} <em>(Equipado)</em>
                      </span>
                      <span className={`repair-dur ${entry.dur <= 0 ? 'is-zero' : ''}`}>
                        {entry.dur}/{entry.max}
                      </span>
                      <button
                        type="button"
                        className="action-btn-secondary"
                        disabled={rawStoneCount < 1}
                        onClick={() => onRepairEquipped(entry.slot)}
                      >
                        Reparar (1 Pedra)
                      </button>
                    </div>
                  );
                })}
                {damagedInventory.map((entry) => {
                  const def = ITEMS[entry.itemId];
                  return (
                    <div key={`inv-${entry.index}`} className="repair-row">
                      <ItemIcon itemId={entry.itemId} alt={def.name} size={22} />
                      <span className="repair-name">{def.name}</span>
                      <span className={`repair-dur ${entry.dur <= 0 ? 'is-zero' : ''}`}>
                        {entry.dur}/{entry.max}
                      </span>
                      <button
                        type="button"
                        className="action-btn-secondary"
                        disabled={rawStoneCount < 1}
                        onClick={() => onRepairInventory(entry.index)}
                      >
                        Reparar (1 Pedra)
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Lista de Receitas da Vocação */}
          <div className="recipe-list">
            {revealedRecipes.map((recipe) => {
              const outDef = ITEMS[recipe.outputItemId];
              const canCraft = canCraftRecipe(save.inventory, recipe);
              const stationMismatch = recipe.station !== station;
              const mastered = hasRecipeMastery(save.journal, recipe.id);
              const craftedCount = save.journal.recipeCrafted[recipe.id] ?? 0;

              return (
                <div key={recipe.id} className="recipe-card">
                  <div className="recipe-main">
                    <div className="recipe-icon-wrap">
                      <ItemIcon itemId={outDef.id} alt={outDef.name} size={32} />
                    </div>
                    <div className="recipe-info">
                      <div className="recipe-title-row">
                        <strong>{outDef.name}</strong>
                        {mastered && (
                          <span className="mastery-chip" title={recipe.masteryBonusText}>
                            ★ Maestria
                          </span>
                        )}
                        <span className="recipe-study-count">
                          Estudo: {Math.min(craftedCount, recipe.masteryTarget)}/{recipe.masteryTarget}
                        </span>
                      </div>
                      <p className="recipe-desc">{outDef.description}</p>
                      <div className="recipe-ingredients">
                        {recipe.ingredients.map((ing) => {
                          const ingDef = ITEMS[ing.itemId];
                          const have = countInventoryItem(save.inventory, ing.itemId);
                          const ok = have >= ing.amount;
                          return (
                            <span
                              key={ing.itemId}
                              className={`ingredient-pill ${ok ? 'is-ok' : 'is-missing'}`}
                            >
                              <ItemIcon itemId={ing.itemId} alt={ingDef.name} size={16} />
                              <span>
                                {ingDef.name}: {have}/{ing.amount}
                              </span>
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="recipe-actions">
                    {stationMismatch ? (
                      <span className="station-warning">
                        Requer {recipe.station === 'campfire' ? 'Fogueira' : 'Bancada'}
                      </span>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="action-btn-primary"
                          disabled={!canCraft}
                          onClick={() => onStartCraft(recipe, 'active')}
                          title="Produz 1 unidade em Modo Ativo (60s, acelerável em -10s)"
                        >
                          1x (Ativo)
                        </button>
                        <button
                          type="button"
                          className="action-btn-secondary"
                          disabled={!canCraft}
                          onClick={() => onStartCraft(recipe, 'afk')}
                          title="Produz em série automaticamente (120s por unidade)"
                        >
                          Em Série (AFK)
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}

            {hiddenCount > 0 && (
              <div className="recipe-locked-hint">
                <span>
                  🔒 {hiddenCount}{' '}
                  {hiddenCount === 1
                    ? 'receita oculta nesta vocação.'
                    : 'receitas ocultas nesta vocação.'}{' '}
                  Colete ou crie novos materiais para revelá-las no Diário!
                </span>
              </div>
            )}

            {revealedRecipes.length === 0 && hiddenCount > 0 && (
              <div className="empty-state-box">
                Nenhuma receita revelada ainda nesta aba. Explore a clareira e colete materiais no
                chão!
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
