/**
 * HUD Superior da Fase 2:
 * - Nível Geral e XP Geral (1:1 com vocações) + HP (base 50 +10/nível)
 * - Buff ativo de Chá Revigorante (+15% coleta)
 * - Seletor discreto de Simulação: 1x (Real) | 30x (Teste)
 * - Botões rápidos: Diário (J), Inventário (I), Resetar Save
 * - Barra compacta das 5 vocações ativas começando no Lv 0 (meta Lv 0 -> 1 = 240 XP)
 */

import { VOCATIONS, WEAPON_FAMILIES } from '../game/catalog';
import {
  getMaxHp,
  xpRequiredForLevel,
  type PlayerSaveState,
  type SimSpeed,
} from '../game/progression';
import { ItemIcon } from './ItemIcon';

interface TopHudProps {
  save: PlayerSaveState;
  showInventory: boolean;
  onToggleInventory: () => void;
  onOpenJournal: () => void;
  onChangeSimSpeed: (speed: SimSpeed) => void;
  onResetSave: () => void;
  showWeapons: boolean;
  onToggleWeaponView: () => void;
}

function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, '0')}`;
}

export function TopHud({
  save,
  showInventory,
  onToggleInventory,
  onOpenJournal,
  onChangeSimSpeed,
  onResetSave,
  showWeapons,
  onToggleWeaponView,
}: TopHudProps) {
  const maxHp = getMaxHp(save.generalLevel);
  const genGoal = xpRequiredForLevel(save.generalLevel);
  const genPct = Math.min(100, (save.generalXp / genGoal) * 100);
  const hpPct = Math.min(100, (save.hp / maxHp) * 100);

  return (
    <header className="top-hud">
      <div className="top-hud-main">
        {/* Status Geral do Personagem */}
        <div className="char-summary">
          <div className="char-badge">
            <span className="char-lv-label">Geral</span>
            <span className="char-lv-num">Lv {save.generalLevel}</span>
          </div>
          <div className="char-bars">
            <div className="bar-row">
              <span className="bar-label">HP</span>
              <div className="bar-track bar-hp">
                <div className="bar-fill" style={{ width: `${hpPct}%` }} />
                <span className="bar-text">
                  {save.hp} / {maxHp}
                </span>
              </div>
            </div>
            <div className="bar-row">
              <span className="bar-label">XP</span>
              <div className="bar-track bar-xp">
                <div className="bar-fill" style={{ width: `${genPct}%` }} />
                <span className="bar-text">
                  {save.generalXp} / {genGoal}
                </span>
              </div>
            </div>
          </div>

          {save.teaBuffRemainingSeconds > 0 && (
            <div
              className="buff-pill"
              title="Chá Revigorante: +15% velocidade de coleta"
            >
              <ItemIcon itemId="invigorating_tea" alt="Chá Revigorante" size={18} />
              <span>+15% Coleta · {formatDuration(save.teaBuffRemainingSeconds)}</span>
            </div>
          )}
        </div>

        {/* Controles discretos à direita */}
        <div className="top-hud-actions">
          <div className="sim-selector" role="group" aria-label="Velocidade da simulação">
            <span className="sim-label">Simulação:</span>
            <button
              type="button"
              className={`sim-btn ${save.simSpeed === 1 ? 'is-active' : ''}`}
              onClick={() => onChangeSimSpeed(1)}
            >
              1x (Real)
            </button>
            <button
              type="button"
              className={`sim-btn ${save.simSpeed === 30 ? 'is-active' : ''}`}
              onClick={() => onChangeSimSpeed(30)}
            >
              30x (Teste)
            </button>
          </div>

          {/* Alternar exibição entre barras de Vocações e Armas */}
          <button
            type="button"
            className={`hud-btn ${showWeapons ? 'is-active' : ''}`}
            onClick={onToggleWeaponView}
            title={showWeapons ? 'Mostrar Vocações' : 'Mostrar Perícias de Armas'}
          >
            <ItemIcon
              src={showWeapons ? '/assets/icons/Weapon & Tool/Wooden Staff.png' : '/assets/icons/Misc/Book.png'}
              alt={showWeapons ? 'Armas' : 'Vocações'}
              size={18}
            />
            <span>{showWeapons ? 'Vocações (7)' : 'Armas (4)'}</span>
          </button>

          <button type="button" className="hud-btn" onClick={onOpenJournal}>
            <ItemIcon src="/assets/icons/Misc/Book.png" alt="Diário" size={18} />
            <span>Diário (J)</span>
          </button>

          <button
            type="button"
            className={`hud-btn ${showInventory ? 'is-active' : ''}`}
            onClick={onToggleInventory}
          >
            <ItemIcon src="/assets/icons/Equipment/Bag.png" alt="Inventário" size={18} />
            <span>Inventário (I)</span>
          </button>

          <button
            type="button"
            className="hud-btn hud-btn-danger"
            onClick={onResetSave}
            title="Apagar progresso salvo e reiniciar do Lv 0"
          >
            Resetar Save
          </button>
        </div>
      </div>

      {/* Faixa compacta: Vocações (5) ou Perícias de Armas (4) */}
      <div className="vocations-strip">
        {showWeapons ? (
          WEAPON_FAMILIES.map((fam) => {
            const prog = save.weaponFamilies[fam.id];
            const goal = xpRequiredForLevel(prog.level);
            const pct = Math.min(100, (prog.xp / goal) * 100);
            return (
              <div key={fam.id} className="vocation-pill" title={fam.description}>
                <ItemIcon src={fam.iconPath} alt={fam.name} size={18} />
                <div className="vocation-meta">
                  <div className="vocation-head">
                    <span className="vocation-name">{fam.shortName}</span>
                    <span className="vocation-lv">Lv {prog.level}</span>
                  </div>
                  <div className="vocation-bar">
                    <div
                      className="vocation-bar-fill"
                      style={{ width: `${pct}%`, background: fam.color }}
                    />
                  </div>
                  <div className="vocation-xp-text">
                    {prog.xp} / {goal} XP
                  </div>
                </div>
              </div>
            );
          })
        ) : (
          VOCATIONS.map((voc) => {
            const prog = save.vocations[voc.id];
            const goal = xpRequiredForLevel(prog.level);
            const pct = Math.min(100, (prog.xp / goal) * 100);
            return (
              <div key={voc.id} className="vocation-pill" title={voc.description}>
                <ItemIcon src={voc.iconPath} alt={voc.name} size={18} />
                <div className="vocation-meta">
                  <div className="vocation-head">
                    <span className="vocation-name">{voc.shortName}</span>
                    <span className="vocation-lv">Lv {prog.level}</span>
                  </div>
                  <div className="vocation-bar">
                    <div
                      className="vocation-bar-fill"
                      style={{ width: `${pct}%`, background: voc.color }}
                    />
                  </div>
                  <div className="vocation-xp-text">
                    {prog.xp} / {goal} XP
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </header>
  );
}
