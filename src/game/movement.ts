/**
 * Lógica pura de movimentação isométrica (WASD + clique no chão),
 * cálculo das 8 direções relativas à câmera fixa e resolução de colisões circulares
 * sem prender o personagem.
 */

import type { Direction8 } from '../sprites/paperDollTypes';
import type { CircleCollider } from './types';

export const PLAYER_RADIUS = 0.38;
export const PLAYER_SPEED = 4.1;
export const WORLD_BOUND = 10.6;

/**
 * Converte um vetor de movimento no plano XZ (dx, dz) para uma das 8 direções
 * visuais na tela da câmera ortográfica isométrica posicionada em (+X, +Y, +Z).
 */
export function worldVectorToDirection8(dx: number, dz: number): Direction8 {
  // Eixos de tela projetados no chão XZ para câmera em (+1, +y, +1)
  const screenRight = (dx - dz) * Math.SQRT1_2;
  const screenDown = (dx + dz) * Math.SQRT1_2;

  const angle = Math.atan2(screenDown, screenRight); // -PI..PI, 0 = E
  const octant = Math.round(angle / (Math.PI / 4));

  switch (octant) {
    case 0:
      return 'E';
    case 1:
      return 'SE';
    case 2:
      return 'S';
    case 3:
      return 'SW';
    case -1:
      return 'NE';
    case -2:
      return 'N';
    case -3:
      return 'NW';
    default:
      return 'W';
  }
}

/**
 * Converte teclas direcionais (eixos de tela W/S/A/D) para vetor unitário no plano XZ do mundo.
 */
export function screenInputToWorldVector(
  inputRight: number,
  inputDown: number
): { vx: number; vz: number } {
  if (inputRight === 0 && inputDown === 0) {
    return { vx: 0, vz: 0 };
  }
  // screenRight = (+1, -1)/sqrt(2), screenDown = (+1, +1)/sqrt(2)
  const rawX = inputRight + inputDown;
  const rawZ = -inputRight + inputDown;
  const len = Math.hypot(rawX, rawZ) || 1;
  return { vx: rawX / len, vz: rawZ / len };
}

/**
 * Ajusta o destino clicado no chão caso caia dentro de um colisor estático,
 * projetando-o suavemente para a borda externa do obstáculo.
 */
export function clampDestinationOutsideColliders(
  targetX: number,
  targetZ: number,
  fromX: number,
  fromZ: number,
  colliders: readonly CircleCollider[],
  ignoreColliderId?: string
): { x: number; z: number } {
  let x = Math.max(-WORLD_BOUND, Math.min(WORLD_BOUND, targetX));
  let z = Math.max(-WORLD_BOUND, Math.min(WORLD_BOUND, targetZ));

  for (const col of colliders) {
    if (col.id === ignoreColliderId) continue;
    const dx = x - col.x;
    const dz = z - col.z;
    const dist = Math.hypot(dx, dz);
    const minDist = col.radius + PLAYER_RADIUS + 0.08;
    if (dist < minDist) {
      let nx = dx;
      let nz = dz;
      let nLen = dist;
      if (nLen < 1e-4) {
        nx = fromX - col.x;
        nz = fromZ - col.z;
        nLen = Math.hypot(nx, nz) || 1;
      }
      x = col.x + (nx / nLen) * minDist;
      z = col.z + (nz / nLen) * minDist;
    }
  }

  return {
    x: Math.max(-WORLD_BOUND, Math.min(WORLD_BOUND, x)),
    z: Math.max(-WORLD_BOUND, Math.min(WORLD_BOUND, z)),
  };
}

/**
 * Resolve colisões circulares iterativamente para permitir deslizamento suave
 * ao longo das bordas de árvores, rochas, fogueira e bancada sem prender.
 */
export function resolveCircleCollisions(
  x: number,
  z: number,
  colliders: readonly CircleCollider[]
): { x: number; z: number; collided: boolean } {
  let px = x;
  let pz = z;
  let collided = false;

  for (let pass = 0; pass < 3; pass++) {
    for (const col of colliders) {
      const dx = px - col.x;
      const dz = pz - col.z;
      const dist = Math.hypot(dx, dz);
      const minDist = col.radius + PLAYER_RADIUS;

      if (dist < minDist) {
        collided = true;
        const nx = dist > 1e-5 ? dx / dist : 1;
        const nz = dist > 1e-5 ? dz / dist : 0;
        px = col.x + nx * minDist;
        pz = col.z + nz * minDist;
      }
    }

    px = Math.max(-WORLD_BOUND, Math.min(WORLD_BOUND, px));
    pz = Math.max(-WORLD_BOUND, Math.min(WORLD_BOUND, pz));
  }

  return { x: px, z: pz, collided };
}
