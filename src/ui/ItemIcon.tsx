/**
 * Renderiza ícones 32x32 com nitidez pixel art (`image-rendering: pixelated`)
 * e fallback automático para o sprite procedural caso algum PNG falte em public/assets/.
 */

import { useState } from 'react';
import { ITEMS } from '../game/catalog';
import { getLayerItemIconUrl } from '../sprites/paperDollGenerator';

interface ItemIconProps {
  itemId?: string | null;
  src?: string;
  alt: string;
  size?: number;
  className?: string;
}

export function ItemIcon({ itemId, src, alt, size = 28, className = '' }: ItemIconProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const itemDef = itemId ? ITEMS[itemId] : undefined;
  const primarySrc = src ?? itemDef?.iconPath ?? '';
  const failed = failedSrc === primarySrc;

  if (!primarySrc || failed) {
    if (itemDef?.equipSlot && itemDef.paperDollId) {
      const fallbackUrl = getLayerItemIconUrl(itemDef.equipSlot, itemDef.paperDollId);
      return (
        <img
          src={fallbackUrl}
          alt={alt}
          width={size}
          height={size}
          className={`pixel-icon ${className}`}
        />
      );
    }
    return (
      <span
        className={`pixel-icon-fallback ${className}`}
        style={{ width: size, height: size }}
        aria-label={alt}
      >
        {alt.slice(0, 2).toUpperCase()}
      </span>
    );
  }

  return (
    <img
      src={primarySrc}
      alt={alt}
      width={size}
      height={size}
      className={`pixel-icon ${className}`}
      onError={() => setFailedSrc(primarySrc)}
    />
  );
}
