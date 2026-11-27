/**
 * Camada de efeitos flutuantes da Fase 2:
 * - Textos flutuantes sobre o personagem (+1 XP, +1 Pedra Bruta, avisos de ferramenta)
 * - Brilho interativo na tela (Modo Ativo: acelera o ciclo atual em -10s ao clicar)
 * - Aviso dourado de Descoberta no Diário do Conhecimento
 */

import { ItemIcon } from './ItemIcon';

export interface FloatingTextEntry {
  id: number;
  text: string;
  tone: 'xp' | 'loot' | 'warn' | 'gold';
  offsetX: number;
}

export interface DiscoveryToastEntry {
  id: number;
  title: string;
  subtitle: string;
  itemId?: string;
}

interface FloatingEffectsProps {
  floatingTexts: FloatingTextEntry[];
  discoveryToasts: DiscoveryToastEntry[];
  showActiveSpark: boolean;
  focusCooldown: number;
  sparkOffset: { x: number; y: number };
  onClickSpark: () => void;
}

export function FloatingEffects({
  floatingTexts,
  discoveryToasts,
  showActiveSpark,
  focusCooldown,
  sparkOffset,
  onClickSpark,
}: FloatingEffectsProps) {
  return (
    <>
      {/* Números e avisos flutuantes ancorados sobre o personagem */}
      <div className="player-floating-layer" aria-hidden="true">
        {floatingTexts.map((entry) => (
          <div
            key={entry.id}
            className={`floating-text tone-${entry.tone}`}
            style={{ marginLeft: `${entry.offsetX}px` }}
          >
            {entry.text}
          </div>
        ))}
      </div>

      {/* Ponto de interação brilhante em Modo Ativo (-10s) próximo ao personagem */}
      {showActiveSpark && focusCooldown <= 0 && (
        <button
          type="button"
          className="world-focus-spark"
          style={{
            transform: `translate(calc(-50% + ${sparkOffset.x}px), calc(-50% + ${sparkOffset.y}px))`,
          }}
          onClick={onClickSpark}
          title="Clique no brilho de concentração para acelerar o ciclo atual em -10s!"
        >
          <span className="spark-core">✦</span>
          <span className="spark-tag">-10s</span>
        </button>
      )}

      {/* Avisos dourados de Descoberta / Maestria */}
      {discoveryToasts.length > 0 && (
        <div className="discovery-toast-stack" role="status" aria-live="polite">
          {discoveryToasts.map((toast) => (
            <div key={toast.id} className="discovery-toast">
              {toast.itemId ? (
                <ItemIcon itemId={toast.itemId} alt={toast.title} size={28} />
              ) : (
                <ItemIcon src="/assets/icons/Misc/Book.png" alt="Diário" size={28} />
              )}
              <div>
                <div className="discovery-toast-title">{toast.title}</div>
                <div className="discovery-toast-sub">{toast.subtitle}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
