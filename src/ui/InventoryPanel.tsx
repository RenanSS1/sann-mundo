/**
 * Painel de Inventário (20 slots) e Equipamentos Reais (Paper Doll) — Fase 2.
 * Substitui o painel de teste da Fase 1. Permite equipar/desequipar itens,
 * usar consumíveis e acompanhar durabilidade (60/60, Inutilizável em 0).
 */

import { useState } from 'react';
import { ITEMS, type EquipSlot } from '../game/catalog';
import {
  INVENTORY_SIZE,
  type EquippedSlotsState,
  type InventoryItemInstance,
} from '../game/progression';
import type { PlayerHudStatus } from '../game/types';
import { ItemIcon } from './ItemIcon';

interface InventoryPanelProps {
  status: PlayerHudStatus;
  inventory: Array<InventoryItemInstance | null>;
  equipped: EquippedSlotsState;
  onEquipFromInventory: (slotIndex: number) => void;
  onUnequipSlot: (slot: EquipSlot) => void;
  onUseConsumable: (slotIndex: number) => void;
}

const EQUIP_SLOT_META: Array<{ slot: EquipSlot; label: string }> = [
  { slot: 'head', label: 'Cabeça' },
  { slot: 'armor', label: 'Armadura' },
  { slot: 'cape', label: 'Mochila' },
  { slot: 'mainhand', label: 'Mão Principal' },
  { slot: 'offhand', label: 'Mão Secundária' },
];

const ANIM_LABELS: Record<PlayerHudStatus['animation'], string> = {
  idle: 'Parado',
  walk: 'Andando',
  work: 'Trabalhando',
};

export function InventoryPanel({
  status,
  inventory,
  equipped,
  onEquipFromInventory,
  onUnequipSlot,
  onUseConsumable,
}: InventoryPanelProps) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const selectedItem = selectedIndex !== null ? inventory[selectedIndex] : null;
  const selectedDef = selectedItem ? ITEMS[selectedItem.itemId] : null;

  const usedSlots = inventory.filter(Boolean).length;

  return (
    <aside className="inventory-panel">
      <header className="panel-header">
        <div>
          <h2>Equipamento &amp; Mochila</h2>
          <p>
            {ANIM_LABELS[status.animation]} · Dir {status.direction}
            {status.targetLabel ? ` · ${status.targetLabel}` : ''}
          </p>
        </div>
        <span className="slot-counter">
          {usedSlots}/{INVENTORY_SIZE}
        </span>
      </header>

      {/* Slots Reais do Paper Doll */}
      <section className="doll-slots-section">
        <div className="section-caption">Paper Doll (Clique para desequipar)</div>
        <div className="doll-slots-grid">
          {EQUIP_SLOT_META.map(({ slot, label }) => {
            const inst = equipped[slot];
            const def = inst ? ITEMS[inst.itemId] : null;
            const dur = inst?.durability ?? 0;
            const maxDur = inst?.maxDurability ?? 60;
            const isBroken = Boolean(inst && dur <= 0);
            const durPct = inst ? Math.max(0, Math.min(100, (dur / maxDur) * 100)) : 0;

            return (
              <button
                key={slot}
                type="button"
                className={`doll-slot-btn ${inst ? 'has-item' : ''} ${isBroken ? 'is-broken' : ''}`}
                onClick={() => inst && onUnequipSlot(slot)}
                disabled={!inst}
                title={
                  def
                    ? `${def.name} (${dur}/${maxDur})${isBroken ? ' — Inutilizável! Repare na Bancada.' : ''}`
                    : `${label}: vazio`
                }
              >
                <div className="doll-slot-top">
                  <span className="doll-slot-name">{label}</span>
                  {inst && (
                    <span className={`dur-text ${isBroken ? 'is-zero' : ''}`}>
                      {isBroken ? 'Inutilizável' : `${dur}/${maxDur}`}
                    </span>
                  )}
                </div>
                <div className="doll-slot-content">
                  {def ? (
                    <>
                      <ItemIcon itemId={def.id} alt={def.name} size={24} />
                      <span className="doll-item-label">{def.name}</span>
                    </>
                  ) : (
                    <span className="doll-empty">— Vazio —</span>
                  )}
                </div>
                {inst && (
                  <div className="dur-bar">
                    <div
                      className={`dur-bar-fill ${isBroken ? 'is-zero' : durPct < 25 ? 'is-low' : ''}`}
                      style={{ width: `${durPct}%` }}
                    />
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Grade de 20 slots do Inventário */}
      <section className="inv-grid-section">
        <div className="section-caption">Inventário (20 slots)</div>
        <div className="inv-grid">
          {inventory.map((slot, idx) => {
            const def = slot ? ITEMS[slot.itemId] : null;
            const isSelected = selectedIndex === idx;
            const dur = slot?.durability ?? 0;
            const maxDur = slot?.maxDurability ?? 60;
            const isBroken = Boolean(slot && slot.maxDurability && dur <= 0);

            return (
              <button
                key={idx}
                type="button"
                className={`inv-slot ${slot ? 'is-filled' : ''} ${isSelected ? 'is-selected' : ''} ${isBroken ? 'is-broken' : ''}`}
                onClick={() => {
                  setSelectedIndex(slot ? idx : null);
                }}
                onDoubleClick={() => {
                  if (!slot || !def) return;
                  if (def.category === 'equipment') onEquipFromInventory(idx);
                  else if (def.category === 'consumable') onUseConsumable(idx);
                }}
                title={
                  def
                    ? `${def.name}${slot && slot.quantity > 1 ? ` x${slot.quantity}` : ''}${slot?.maxDurability ? ` (${dur}/${maxDur})` : ''}`
                    : 'Slot vazio'
                }
              >
                {slot && def && (
                  <>
                    <ItemIcon itemId={def.id} alt={def.name} size={28} />
                    {slot.quantity > 1 && <span className="inv-qty">{slot.quantity}</span>}
                    {slot.maxDurability !== undefined && (
                      <div className="inv-dur-bar">
                        <div
                          className={`dur-bar-fill ${isBroken ? 'is-zero' : ''}`}
                          style={{ width: `${Math.max(0, (dur / maxDur) * 100)}%` }}
                        />
                      </div>
                    )}
                  </>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Detalhe e ação rápida do item selecionado */}
      <div className="inv-detail-box">
        {selectedItem && selectedDef ? (
          <>
            <div className="inv-detail-head">
              <ItemIcon itemId={selectedDef.id} alt={selectedDef.name} size={28} />
              <div>
                <div className="inv-detail-title">{selectedDef.name}</div>
                <div className="inv-detail-sub">
                  {selectedItem.maxDurability !== undefined
                    ? `Durabilidade: ${selectedItem.durability}/${selectedItem.maxDurability}${
                        (selectedItem.durability ?? 0) <= 0 ? ' (Inutilizável)' : ''
                      }`
                    : `Quantidade: ${selectedItem.quantity}`}
                </div>
              </div>
            </div>
            <p className="inv-detail-desc">{selectedDef.description}</p>
            <div className="inv-detail-actions">
              {selectedDef.category === 'equipment' && (
                <button
                  type="button"
                  className="action-btn-primary"
                  onClick={() => {
                    if (selectedIndex !== null) onEquipFromInventory(selectedIndex);
                  }}
                >
                  Equipar no Paper Doll
                </button>
              )}
              {selectedDef.category === 'consumable' && (
                <button
                  type="button"
                  className="action-btn-primary"
                  onClick={() => {
                    if (selectedIndex !== null) onUseConsumable(selectedIndex);
                  }}
                >
                  Usar Item
                </button>
              )}
            </div>
          </>
        ) : (
          <div className="inv-detail-empty">
            Clique em um item do inventário para inspecionar, equipar ou usar.
          </div>
        )}
      </div>
    </aside>
  );
}
