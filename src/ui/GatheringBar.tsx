/**
 * Barra de progresso da ação ativa (Coleta ou Manufatura),
 * com alternância entre Modo Ativo (60s) e Modo AFK (120s),
 * além de botão de aceleração de foco (-10s) no Modo Ativo.
 */

import type { GatherMode } from '../game/progression';
import { ItemIcon } from './ItemIcon';

export interface ActiveTaskView {
  kind: 'gather' | 'craft' | 'train';
  label: string;
  itemId: string;
  mode: GatherMode;
  elapsed: number;
  duration: number;
  waitingRespawn?: boolean;
  seriesCount?: number;
}

interface GatheringBarProps {
  task: ActiveTaskView | null;
  focusCooldown: number;
  onToggleMode: (mode: GatherMode) => void;
  onFocusBoost: () => void;
  onCancel: () => void;
}

export function GatheringBar({
  task,
  focusCooldown,
  onToggleMode,
  onFocusBoost,
  onCancel,
}: GatheringBarProps) {
  if (!task) return null;

  const pct = task.waitingRespawn
    ? 0
    : Math.min(100, (task.elapsed / Math.max(0.1, task.duration)) * 100);
  const remaining = Math.max(0, task.duration - task.elapsed);

  return (
    <div className="gathering-bar-wrap">
      <div className="gathering-bar-card">
        <div className="gathering-bar-top">
          <div className="gathering-task-info">
            <ItemIcon itemId={task.itemId} alt={task.label} size={26} />
            <div>
              <div className="gathering-task-title">
                {task.kind === 'gather'
                  ? 'Coletando: '
                  : task.kind === 'train'
                  ? 'Treinando: '
                  : 'Produzindo: '}
                <strong>{task.label}</strong>
                {task.kind === 'craft' && task.mode === 'afk' && (
                  <span className="series-badge">Em Série</span>
                )}
              </div>
              <div className="gathering-task-sub">
                {task.waitingRespawn
                  ? 'Aguardando brotação suave do recurso...'
                  : `${remaining.toFixed(1)}s restantes · +1 XP`}
              </div>
            </div>
          </div>

          <div className="gathering-controls">
            {task.kind === 'gather' && (
              <div className="mode-toggle" role="group" aria-label="Modo de coleta">
                <button
                  type="button"
                  className={`mode-btn ${task.mode === 'active' ? 'is-active' : ''}`}
                  onClick={() => onToggleMode('active')}
                  title="Modo Ativo: 60s por ciclo + ponto de foco (-10s)"
                >
                  Ativo (60s)
                </button>
                <button
                  type="button"
                  className={`mode-btn ${task.mode === 'afk' ? 'is-active' : ''}`}
                  onClick={() => onToggleMode('afk')}
                  title="Modo AFK: 120s por ciclo automático"
                >
                  AFK (120s)
                </button>
              </div>
            )}

            {task.mode === 'active' && !task.waitingRespawn && (
              <button
                type="button"
                className={`focus-spark-btn ${focusCooldown > 0 ? 'is-cooling' : ''}`}
                disabled={focusCooldown > 0}
                onClick={onFocusBoost}
                title="Clique no brilho de foco para acelerar o ciclo atual em -10s"
              >
                ✦ Foco -10s
              </button>
            )}

            <button
              type="button"
              className="cancel-action-btn"
              onClick={onCancel}
              title="Cancelar ação atual"
            >
              Parar
            </button>
          </div>
        </div>

        <div className="gathering-progress-track">
          <div
            className={`gathering-progress-fill ${task.mode === 'afk' ? 'is-afk' : 'is-active'}`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    </div>
  );
}
