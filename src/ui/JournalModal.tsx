/**
 * Diário do Conhecimento (Wiki Viva) — Tecla J ou botão na HUD.
 * 4 Abas obrigatórias:
 * 1. Recursos & Coleta (Maestria: 60 ciclos -> +5% chance de recurso extra)
 * 2. Receitas & Manufatura (Maestria: 30 unidades -> micro-bônus permanente)
 * 3. Bestiário & Criaturas
 * 4. Regiões & Marcos
 */

import { useState } from 'react';
import {
  ITEMS,
  JOURNAL_BESTIARY,
  JOURNAL_REGIONS,
  JOURNAL_RESOURCE_IDS,
  RECIPES,
  VOCATIONS,
} from '../game/catalog';
import {
  hasRecipeMastery,
  hasResourceMastery,
  isRecipeRevealed,
  type JournalProgress,
} from '../game/progression';
import { ItemIcon } from './ItemIcon';

type JournalTab = 'resources' | 'recipes' | 'bestiary' | 'regions';

interface JournalModalProps {
  journal: JournalProgress;
  onClose: () => void;
}

export function JournalModal({ journal, onClose }: JournalModalProps) {
  const [tab, setTab] = useState<JournalTab>('resources');

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <section
        className="modal-card journal-modal"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Diário do Conhecimento"
      >
        <header className="modal-header">
          <div className="modal-title-group">
            <ItemIcon src="/assets/icons/Misc/Book.png" alt="Diário" size={28} />
            <div>
              <h2>Diário do Conhecimento</h2>
              <p>Wiki Viva · Descoberta na 1ª interação e Maestria permanente</p>
            </div>
          </div>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Fechar">
            ✕
          </button>
        </header>

        <nav className="modal-tabs">
          <button
            type="button"
            className={`modal-tab ${tab === 'resources' ? 'is-active' : ''}`}
            onClick={() => setTab('resources')}
          >
            Recursos &amp; Coleta
          </button>
          <button
            type="button"
            className={`modal-tab ${tab === 'recipes' ? 'is-active' : ''}`}
            onClick={() => setTab('recipes')}
          >
            Receitas &amp; Manufatura
          </button>
          <button
            type="button"
            className={`modal-tab ${tab === 'bestiary' ? 'is-active' : ''}`}
            onClick={() => setTab('bestiary')}
          >
            Bestiário &amp; Criaturas
          </button>
          <button
            type="button"
            className={`modal-tab ${tab === 'regions' ? 'is-active' : ''}`}
            onClick={() => setTab('regions')}
          >
            Regiões &amp; Marcos
          </button>
        </nav>

        <div className="modal-body">
          {tab === 'resources' && (
            <div className="journal-grid">
              {JOURNAL_RESOURCE_IDS.map((itemId) => {
                const def = ITEMS[itemId];
                const discovered = journal.discoveredItems.includes(itemId);
                const cycles = journal.resourceCycles[itemId] ?? 0;
                const target = def.masteryTarget ?? 60;
                const mastered = hasResourceMastery(journal, itemId);
                const pct = Math.min(100, (cycles / target) * 100);
                const vocName =
                  VOCATIONS.find((v) => v.id === def.gatherVocation)?.shortName ?? 'Coleta';
                const toolName = def.requiredToolId ? ITEMS[def.requiredToolId]?.name : null;

                return (
                  <article
                    key={itemId}
                    className={`journal-card ${discovered ? 'is-discovered' : 'is-locked'}`}
                  >
                    <div className="journal-card-head">
                      <ItemIcon itemId={itemId} alt={discovered ? def.name : '???'} size={32} />
                      <div className="journal-card-titles">
                        <h3>{discovered ? def.name : '??? (Não Descoberto)'}</h3>
                        <span className="journal-tag">
                          {vocName}
                          {toolName ? ` · Requer ${toolName}` : ' · Coleta Manual'}
                        </span>
                      </div>
                      {mastered && <span className="mastery-chip">★ Maestria</span>}
                    </div>

                    <p className="journal-desc">
                      {discovered
                        ? def.description
                        : 'Colete este material na Clareira Inicial pela 1ª vez para desbloquear esta página.'}
                    </p>

                    <div className="journal-mastery-box">
                      <div className="journal-mastery-top">
                        <span>Estudo de Campo</span>
                        <span>
                          {Math.min(cycles, target)} / {target} ciclos
                        </span>
                      </div>
                      <div className="journal-bar">
                        <div className="journal-bar-fill" style={{ width: `${pct}%` }} />
                      </div>
                      <div className={`journal-bonus ${mastered ? 'is-unlocked' : ''}`}>
                        {mastered ? '✔ Ativo: ' : 'Meta Maestria: '}
                        {def.masteryBonusText}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {tab === 'recipes' && (
            <div className="journal-grid">
              {RECIPES.map((recipe) => {
                const outDef = ITEMS[recipe.outputItemId];
                const craftedDiscovered = journal.discoveredRecipes.includes(recipe.id);
                const revealed = isRecipeRevealed(journal, recipe);
                const count = journal.recipeCrafted[recipe.id] ?? 0;
                const mastered = hasRecipeMastery(journal, recipe.id);
                const pct = Math.min(100, (count / recipe.masteryTarget) * 100);
                const vocName =
                  VOCATIONS.find((v) => v.id === recipe.vocation)?.shortName ?? recipe.vocation;

                return (
                  <article
                    key={recipe.id}
                    className={`journal-card ${
                      craftedDiscovered
                        ? 'is-discovered'
                        : revealed
                          ? 'is-revealed'
                          : 'is-locked'
                    }`}
                  >
                    <div className="journal-card-head">
                      <ItemIcon
                        itemId={outDef.id}
                        alt={revealed ? outDef.name : '???'}
                        size={32}
                      />
                      <div className="journal-card-titles">
                        <h3>{revealed ? outDef.name : '??? (Receita Desconhecida)'}</h3>
                        <span className="journal-tag">
                          {vocName} · {recipe.station === 'campfire' ? 'Fogueira' : 'Bancada'}
                        </span>
                      </div>
                      {mastered && <span className="mastery-chip">★ Maestria</span>}
                    </div>

                    {revealed ? (
                      <>
                        <p className="journal-desc">{outDef.description}</p>
                        <div className="journal-ingredients-line">
                          {recipe.ingredients
                            .map((ing) => `${ing.amount}x ${ITEMS[ing.itemId].name}`)
                            .join(' + ')}
                        </div>
                      </>
                    ) : (
                      <p className="journal-desc">
                        Encontre novos materiais na clareira para revelar os ingredientes desta
                        receita.
                      </p>
                    )}

                    <div className="journal-mastery-box">
                      <div className="journal-mastery-top">
                        <span>Maestria de Produção</span>
                        <span>
                          {Math.min(count, recipe.masteryTarget)} / {recipe.masteryTarget} unid.
                        </span>
                      </div>
                      <div className="journal-bar">
                        <div className="journal-bar-fill" style={{ width: `${pct}%` }} />
                      </div>
                      <div className={`journal-bonus ${mastered ? 'is-unlocked' : ''}`}>
                        {mastered ? '✔ Ativo: ' : 'Meta Maestria: '}
                        {recipe.masteryBonusText}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {tab === 'bestiary' && (
            <div className="journal-grid">
              {JOURNAL_BESTIARY.map((mob) => (
                <article key={mob.id} className="journal-card is-locked">
                  <div className="journal-card-head">
                    <ItemIcon src="/assets/icons/Monster Part/Skull.png" alt={mob.name} size={32} />
                    <div className="journal-card-titles">
                      <h3>{mob.name}</h3>
                      <span className="journal-tag">
                        {mob.levelRange} · {mob.habitat}
                      </span>
                    </div>
                  </div>
                  <p className="journal-desc">{mob.description}</p>
                  <div className="journal-bonus">
                    Drops conhecidos: {mob.drops} (Encontros disponíveis nas próximas fases)
                  </div>
                </article>
              ))}
            </div>
          )}

          {tab === 'regions' && (
            <div className="journal-grid">
              {JOURNAL_REGIONS.map((reg) => {
                const discovered = journal.discoveredRegions.includes(reg.id);
                return (
                  <article
                    key={reg.id}
                    className={`journal-card ${discovered ? 'is-discovered' : 'is-locked'}`}
                  >
                    <div className="journal-card-head">
                      <ItemIcon
                        src="/assets/icons/Misc/Map.png"
                        alt={discovered ? reg.name : '???'}
                        size={32}
                      />
                      <div className="journal-card-titles">
                        <h3>{discovered ? reg.name : '??? (Região Inexplorada)'}</h3>
                        <span className="journal-tag">{reg.kind}</span>
                      </div>
                    </div>
                    <p className="journal-desc">{reg.description}</p>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
