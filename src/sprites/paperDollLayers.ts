/**
 * Desenho procedural em grade lógica 32x48 (ampliada 2x para 64x96 px) das
 * 6 camadas do sistema Paper Doll. Cada camada recebe exatamente a mesma pose
 * (direção base + animação + frame) para manter sincronia absoluta.
 */

import { PALETTE } from './paperDollPalette';
import type {
  AnimationName,
  ArmorItemId,
  BaseDirection,
  CapeItemId,
  HeadItemId,
  MainhandItemId,
  OffhandItemId,
} from './paperDollTypes';

/** Pose calculada por frame compartilhada por todas as 6 camadas */
export interface FramePose {
  dir: BaseDirection;
  anim: AnimationName;
  frame: number;
  /** Deslocamento vertical do corpo (em unidades lógicas 32x48) */
  bodyBobY: number;
  /** Deslocamento vertical da cabeça */
  headBobY: number;
  /** Offset das pernas para caminhada (-1, 0, +1) */
  leftLegY: number;
  rightLegY: number;
  leftLegX: number;
  rightLegX: number;
  /** Offset dos braços (-1..+2) */
  mainArmOffsetX: number;
  mainArmOffsetY: number;
  offArmOffsetX: number;
  offArmOffsetY: number;
  /** Ângulo discreto da ferramenta/arma na animação de trabalho (0=preparo, 1=erguido, 2=golpe, 3=retorno) */
  workPhase: 0 | 1 | 2 | 3;
  /** Pisca os olhos no idle */
  blink: boolean;
}

/** Calcula a pose determinística para cada combinação (direção, animação, frame) */
export function computePose(
  dir: BaseDirection,
  anim: AnimationName,
  frame: number
): FramePose {
  const pose: FramePose = {
    dir,
    anim,
    frame,
    bodyBobY: 0,
    headBobY: 0,
    leftLegY: 0,
    rightLegY: 0,
    leftLegX: 0,
    rightLegX: 0,
    mainArmOffsetX: 0,
    mainArmOffsetY: 0,
    offArmOffsetX: 0,
    offArmOffsetY: 0,
    workPhase: 0,
    blink: false,
  };

  if (anim === 'idle') {
    const breath = frame === 1 || frame === 2 ? -1 : 0;
    pose.bodyBobY = frame === 2 ? 1 : 0;
    pose.headBobY = frame === 2 ? 1 : 0;
    pose.mainArmOffsetY = breath === -1 ? 0 : 1;
    pose.offArmOffsetY = breath === -1 ? 0 : 1;
    pose.blink = frame === 3;
    return pose;
  }

  if (anim === 'walk') {
    // Ciclo de 6 frames bem marcado e fluido
    const cycleY = [0, -1, 0, 0, -1, 0][frame] ?? 0;
    pose.bodyBobY = cycleY;
    pose.headBobY = cycleY;
    const stride = [1, 2, 1, -1, -2, -1][frame] ?? 0;
    pose.leftLegY = frame < 3 ? -1 : 0;
    pose.rightLegY = frame >= 3 ? -1 : 0;
    pose.leftLegX = dir === 'E' || dir === 'SE' || dir === 'NE' ? stride : 0;
    pose.rightLegX = dir === 'E' || dir === 'SE' || dir === 'NE' ? -stride : 0;
    pose.mainArmOffsetX = -Math.sign(stride);
    pose.offArmOffsetX = Math.sign(stride);
    pose.mainArmOffsetY = stride > 0 ? 1 : 0;
    pose.offArmOffsetY = stride < 0 ? 1 : 0;
    return pose;
  }

  // Animação Work (4 frames): 0 = prepara, 1 = topo do balanço, 2 = impacto, 3 = recuperação
  const workPhase = (frame % 4) as 0 | 1 | 2 | 3;
  pose.workPhase = workPhase;
  if (workPhase === 0) {
    pose.bodyBobY = 0;
    pose.mainArmOffsetX = -1;
    pose.mainArmOffsetY = -1;
  } else if (workPhase === 1) {
    pose.bodyBobY = -1;
    pose.headBobY = -1;
    pose.mainArmOffsetX = -1;
    pose.mainArmOffsetY = -3;
  } else if (workPhase === 2) {
    pose.bodyBobY = 1;
    pose.headBobY = 1;
    pose.mainArmOffsetX = 2;
    pose.mainArmOffsetY = 1;
    pose.offArmOffsetX = -1;
  } else {
    pose.bodyBobY = 0;
    pose.mainArmOffsetX = 1;
    pose.mainArmOffsetY = 0;
  }

  return pose;
}

/** Pinta um retângulo em coordenadas lógicas 32x48 dentro do frame (ox, oy) em 64x96 */
function px(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  lx: number,
  ly: number,
  lw: number,
  lh: number,
  color: string
): void {
  ctx.fillStyle = color;
  ctx.fillRect(ox + lx * 2, oy + ly * 2, lw * 2, lh * 2);
}

/** Pinta um pixel real 1x1 dentro do bloco (útil para contorno suave e brilhos) */
function subPx(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
  color: string
): void {
  ctx.fillStyle = color;
  ctx.fillRect(ox + rx, oy + ry, rw, rh);
}

/**
 * Desenha contorno suave ao redor dos pixels já pintados em um frame isolado
 * usando um canvas temporário 64x96 para garantir contorno consistente estilo pixel art.
 */
export function applySoftOutline(
  frameCanvas: HTMLCanvasElement,
  outlineColor: string = PALETTE.outline
): void {
  const ctx = frameCanvas.getContext('2d');
  if (!ctx) return;

  const w = frameCanvas.width;
  const h = frameCanvas.height;
  const img = ctx.getImageData(0, 0, w, h);
  const src = new Uint8ClampedArray(img.data);
  const dst = img.data;

  // Analisa vizinhos ortogonais em passos de 2px (grid lógico) para manter pixel-art limpo
  const hex = outlineColor.replace('#', '');
  const r = Number.parseInt(hex.slice(0, 2), 16);
  const g = Number.parseInt(hex.slice(2, 4), 16);
  const b = Number.parseInt(hex.slice(4, 6), 16);

  const hasPixel = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    return src[(y * w + x) * 4 + 3] > 20;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      if (src[idx + 3] > 20) continue;

      const cardinal =
        hasPixel(x - 1, y) ||
        hasPixel(x + 1, y) ||
        hasPixel(x, y - 1) ||
        hasPixel(x, y + 1);

      if (cardinal) {
        dst[idx] = r;
        dst[idx + 1] = g;
        dst[idx + 2] = b;
        dst[idx + 3] = 235;
      }
    }
  }

  ctx.putImageData(img, 0, 0);
}

/**
 * Calcula a posição âncora do torso/mão para manter todas as camadas alinhadas.
 */
function getAnchors(pose: FramePose) {
  const by = pose.bodyBobY;
  const hy = pose.headBobY;

  // Posição das mãos por direção
  let mainHand = { x: 20, y: 29 + by };
  let offHand = { x: 10, y: 29 + by };

  if (pose.dir === 'S') {
    mainHand = { x: 21 + pose.mainArmOffsetX, y: 29 + by + pose.mainArmOffsetY };
    offHand = { x: 10 + pose.offArmOffsetX, y: 29 + by + pose.offArmOffsetY };
  } else if (pose.dir === 'SE') {
    mainHand = { x: 19 + pose.mainArmOffsetX, y: 29 + by + pose.mainArmOffsetY };
    offHand = { x: 11 + pose.offArmOffsetX, y: 28 + by + pose.offArmOffsetY };
  } else if (pose.dir === 'E') {
    mainHand = { x: 17 + pose.mainArmOffsetX, y: 29 + by + pose.mainArmOffsetY };
    offHand = { x: 15 + pose.offArmOffsetX, y: 28 + by + pose.offArmOffsetY };
  } else if (pose.dir === 'NE') {
    mainHand = { x: 19 + pose.mainArmOffsetX, y: 28 + by + pose.mainArmOffsetY };
    offHand = { x: 11 + pose.offArmOffsetX, y: 28 + by + pose.offArmOffsetY };
  } else {
    // N
    mainHand = { x: 21 + pose.mainArmOffsetX, y: 28 + by + pose.mainArmOffsetY };
    offHand = { x: 10 + pose.offArmOffsetX, y: 28 + by + pose.offArmOffsetY };
  }

  return { by, hy, mainHand, offHand };
}

/** Camada 1: Capa / Mochila */
export function drawCapeLayer(
  ctx: CanvasRenderingContext2D,
  pose: FramePose,
  item: CapeItemId
): void {
  if (item === 'none') return;
  const { by } = getAnchors(pose);

  if (pose.dir === 'S') {
    // Mochila aparece atrás dos ombros (alças e rolo superior)
    px(ctx, 0, 0, 10, 22 + by, 12, 3, PALETTE.bedroll);
    px(ctx, 0, 0, 10, 24 + by, 12, 1, PALETTE.bedrollShadow);
    px(ctx, 0, 0, 10, 25 + by, 2, 7, PALETTE.pack);
    px(ctx, 0, 0, 20, 25 + by, 2, 7, PALETTE.packShadow);
  } else if (pose.dir === 'SE') {
    px(ctx, 0, 0, 9, 23 + by, 5, 9, PALETTE.pack);
    px(ctx, 0, 0, 9, 22 + by, 6, 2, PALETTE.bedroll);
    px(ctx, 0, 0, 9, 29 + by, 4, 3, PALETTE.packShadow);
  } else if (pose.dir === 'E') {
    px(ctx, 0, 0, 9, 24 + by, 5, 10, PALETTE.pack);
    px(ctx, 0, 0, 9, 22 + by, 5, 2, PALETTE.bedroll);
    px(ctx, 0, 0, 10, 27 + by, 3, 2, PALETTE.packLight);
    px(ctx, 0, 0, 9, 31 + by, 5, 3, PALETTE.packShadow);
  } else if (pose.dir === 'NE') {
    px(ctx, 0, 0, 10, 24 + by, 8, 10, PALETTE.pack);
    px(ctx, 0, 0, 10, 22 + by, 8, 2, PALETTE.bedroll);
    px(ctx, 0, 0, 11, 26 + by, 6, 3, PALETTE.packLight);
    px(ctx, 0, 0, 11, 31 + by, 6, 3, PALETTE.packShadow);
    px(ctx, 0, 0, 13, 27 + by, 2, 2, PALETTE.buckle);
  } else {
    // N (costas completas)
    px(ctx, 0, 0, 11, 22 + by, 10, 2, PALETTE.bedroll);
    px(ctx, 0, 0, 11, 24 + by, 10, 10, PALETTE.pack);
    px(ctx, 0, 0, 12, 25 + by, 8, 3, PALETTE.packLight);
    px(ctx, 0, 0, 12, 31 + by, 8, 3, PALETTE.packShadow);
    px(ctx, 0, 0, 15, 28 + by, 2, 2, PALETTE.buckle);
  }
}

/** Camada 2: Corpo Base (cabeça estilo Ragnarok, cabelo, torso neutro, pernas e pés) */
export function drawBodyLayer(
  ctx: CanvasRenderingContext2D,
  pose: FramePose
): void {
  const { by, hy, mainHand, offHand } = getAnchors(pose);

  // --- Pernas e Botas ---
  const leftFootY = 40 + pose.leftLegY;
  const rightFootY = 40 + pose.rightLegY;
  if (pose.dir === 'E') {
    const lx = 14 + pose.leftLegX;
    const rx = 15 + pose.rightLegX;
    px(ctx, 0, 0, rx, 35, 3, 5, PALETTE.basePantsShadow);
    px(ctx, 0, 0, rx, rightFootY, 4, 3, PALETTE.bootsShadow);
    px(ctx, 0, 0, lx, 35, 3, 5, PALETTE.basePants);
    px(ctx, 0, 0, lx, leftFootY, 4, 3, PALETTE.boots);
  } else {
    px(ctx, 0, 0, 12 + pose.leftLegX, 35, 3, 5, PALETTE.basePants);
    px(ctx, 0, 0, 12 + pose.leftLegX, leftFootY, 3, 3, PALETTE.boots);
    px(ctx, 0, 0, 17 + pose.rightLegX, 35, 3, 5, PALETTE.basePants);
    px(ctx, 0, 0, 17 + pose.rightLegX, rightFootY, 3, 3, PALETTE.boots);
  }

  // --- Tronco base ---
  const torsoX = pose.dir === 'E' ? 12 : 11;
  const torsoW = pose.dir === 'E' ? 8 : 10;
  px(ctx, 0, 0, torsoX, 25 + by, torsoW, 10, PALETTE.baseShirt);
  px(ctx, 0, 0, torsoX, 32 + by, torsoW, 3, PALETTE.baseShirtShadow);

  // Braços / Mãos de pele
  px(ctx, 0, 0, offHand.x, offHand.y, 2, 4, PALETTE.skinShadow);
  px(ctx, 0, 0, mainHand.x, mainHand.y, 2, 4, PALETTE.skin);

  // --- Cabeça acolhedora ---
  px(ctx, 0, 0, 10, 13 + hy, 12, 11, PALETTE.skin);
  px(ctx, 0, 0, 11, 22 + hy, 10, 2, PALETTE.skinShadow);

  // Cabelo base + rosto por direção
  if (pose.dir === 'S') {
    px(ctx, 0, 0, 10, 11 + hy, 12, 4, PALETTE.hair);
    px(ctx, 0, 0, 11, 11 + hy, 10, 2, PALETTE.hairLight);
    px(ctx, 0, 0, 10, 15 + hy, 2, 3, PALETTE.hair);
    px(ctx, 0, 0, 20, 15 + hy, 2, 3, PALETTE.hair);
    // Franja leve
    px(ctx, 0, 0, 13, 14 + hy, 2, 2, PALETTE.hair);
    px(ctx, 0, 0, 17, 14 + hy, 2, 2, PALETTE.hair);
    // Olhos e bochechas
    if (!pose.blink) {
      px(ctx, 0, 0, 13, 18 + hy, 1, 2, PALETTE.eye);
      px(ctx, 0, 0, 18, 18 + hy, 1, 2, PALETTE.eye);
      subPx(ctx, 0, 0, 13 * 2, (18 + hy) * 2, 1, 1, '#ffffff');
      subPx(ctx, 0, 0, 18 * 2, (18 + hy) * 2, 1, 1, '#ffffff');
    } else {
      px(ctx, 0, 0, 13, 19 + hy, 1, 1, PALETTE.outlineSoft);
      px(ctx, 0, 0, 18, 19 + hy, 1, 1, PALETTE.outlineSoft);
    }
    px(ctx, 0, 0, 12, 20 + hy, 1, 1, PALETTE.blush);
    px(ctx, 0, 0, 19, 20 + hy, 1, 1, PALETTE.blush);
  } else if (pose.dir === 'SE') {
    px(ctx, 0, 0, 10, 11 + hy, 12, 4, PALETTE.hair);
    px(ctx, 0, 0, 11, 11 + hy, 9, 2, PALETTE.hairLight);
    px(ctx, 0, 0, 10, 15 + hy, 3, 6, PALETTE.hair);
    if (!pose.blink) {
      px(ctx, 0, 0, 15, 18 + hy, 1, 2, PALETTE.eye);
      px(ctx, 0, 0, 19, 18 + hy, 1, 2, PALETTE.eye);
    } else {
      px(ctx, 0, 0, 15, 19 + hy, 1, 1, PALETTE.outlineSoft);
      px(ctx, 0, 0, 19, 19 + hy, 1, 1, PALETTE.outlineSoft);
    }
    px(ctx, 0, 0, 14, 20 + hy, 1, 1, PALETTE.blush);
  } else if (pose.dir === 'E') {
    px(ctx, 0, 0, 10, 11 + hy, 11, 4, PALETTE.hair);
    px(ctx, 0, 0, 10, 14 + hy, 6, 8, PALETTE.hair);
    px(ctx, 0, 0, 11, 12 + hy, 6, 2, PALETTE.hairLight);
    if (!pose.blink) {
      px(ctx, 0, 0, 18, 18 + hy, 1, 2, PALETTE.eye);
    } else {
      px(ctx, 0, 0, 18, 19 + hy, 1, 1, PALETTE.outlineSoft);
    }
    px(ctx, 0, 0, 17, 20 + hy, 1, 1, PALETTE.blush);
  } else if (pose.dir === 'NE') {
    px(ctx, 0, 0, 10, 11 + hy, 12, 11, PALETTE.hair);
    px(ctx, 0, 0, 11, 11 + hy, 8, 3, PALETTE.hairLight);
    px(ctx, 0, 0, 18, 17 + hy, 4, 6, PALETTE.skinShadow);
  } else {
    // N
    px(ctx, 0, 0, 10, 11 + hy, 12, 12, PALETTE.hair);
    px(ctx, 0, 0, 11, 12 + hy, 10, 3, PALETTE.hairLight);
    px(ctx, 0, 0, 11, 20 + hy, 10, 3, PALETTE.hairShadow);
  }
}

/** Camada 3: Armadura */
export function drawArmorLayer(
  ctx: CanvasRenderingContext2D,
  pose: FramePose,
  item: ArmorItemId
): void {
  if (item === 'none') return;
  const { by } = getAnchors(pose);

  const torsoX = pose.dir === 'E' ? 12 : 11;
  const torsoW = pose.dir === 'E' ? 8 : 10;

  if (item === 'fiber_tunic') {
    px(ctx, 0, 0, torsoX, 25 + by, torsoW, 11, PALETTE.fiber);
    px(ctx, 0, 0, torsoX + 1, 25 + by, torsoW - 2, 2, PALETTE.fiberLight);
    px(ctx, 0, 0, torsoX, 33 + by, torsoW, 3, PALETTE.fiberShadow);
    // Cinto de corda
    px(ctx, 0, 0, torsoX, 31 + by, torsoW, 1, PALETTE.rope);
  } else if (item === 'leather_armor') {
    px(ctx, 0, 0, torsoX, 25 + by, torsoW, 11, PALETTE.leather);
    px(ctx, 0, 0, torsoX, 32 + by, torsoW, 4, PALETTE.leatherShadow);
    // Ombreiras reforçadas
    px(ctx, 0, 0, torsoX - 1, 25 + by, 3, 3, PALETTE.leatherLight);
    px(ctx, 0, 0, torsoX + torsoW - 2, 25 + by, 3, 3, PALETTE.leatherLight);
    // Cinto e fivela de latão
    px(ctx, 0, 0, torsoX, 31 + by, torsoW, 2, PALETTE.leatherShadow);
    if (pose.dir !== 'N') {
      px(ctx, 0, 0, torsoX + Math.floor(torsoW / 2) - 1, 31 + by, 2, 2, PALETTE.buckle);
    }
  }
}

/** Camada 4: Cabeça / Elmo */
export function drawHeadLayer(
  ctx: CanvasRenderingContext2D,
  pose: FramePose,
  item: HeadItemId
): void {
  if (item === 'none') return;
  const { hy } = getAnchors(pose);

  if (item === 'hood') {
    // Capuz acolhedor cobrindo topo e contornando a face conforme a direção
    px(ctx, 0, 0, 9, 10 + hy, 14, 5, PALETTE.hood);
    px(ctx, 0, 0, 11, 9 + hy, 10, 2, PALETTE.hoodLight);

    if (pose.dir === 'S') {
      px(ctx, 0, 0, 9, 15 + hy, 2, 9, PALETTE.hoodShadow);
      px(ctx, 0, 0, 21, 15 + hy, 2, 9, PALETTE.hoodShadow);
      px(ctx, 0, 0, 11, 14 + hy, 10, 1, PALETTE.hoodShadow);
    } else if (pose.dir === 'SE') {
      px(ctx, 0, 0, 9, 15 + hy, 4, 9, PALETTE.hood);
      px(ctx, 0, 0, 8, 17 + hy, 2, 6, PALETTE.hoodShadow);
    } else if (pose.dir === 'E') {
      px(ctx, 0, 0, 9, 14 + hy, 6, 10, PALETTE.hood);
      px(ctx, 0, 0, 8, 18 + hy, 2, 5, PALETTE.hoodShadow);
    } else if (pose.dir === 'NE') {
      px(ctx, 0, 0, 9, 14 + hy, 12, 10, PALETTE.hood);
      px(ctx, 0, 0, 10, 19 + hy, 6, 5, PALETTE.hoodShadow);
    } else {
      // N
      px(ctx, 0, 0, 9, 14 + hy, 14, 10, PALETTE.hood);
      px(ctx, 0, 0, 12, 21 + hy, 8, 4, PALETTE.hoodShadow);
    }
  }
}

/** Camada 5: Mão Secundária (Escudo de Casca) */
export function drawOffhandLayer(
  ctx: CanvasRenderingContext2D,
  pose: FramePose,
  item: OffhandItemId
): void {
  if (item === 'none') return;
  const { offHand } = getAnchors(pose);

  if (item === 'bark_shield') {
    const sx = offHand.x - 2;
    const sy = offHand.y - 3;
    if (pose.dir === 'E' || pose.dir === 'SE') {
      px(ctx, 0, 0, sx, sy, 5, 8, PALETTE.bark);
      px(ctx, 0, 0, sx + 1, sy + 1, 3, 6, PALETTE.barkLight);
      px(ctx, 0, 0, sx, sy + 3, 5, 1, PALETTE.vine);
    } else {
      px(ctx, 0, 0, sx - 1, sy, 6, 8, PALETTE.bark);
      px(ctx, 0, 0, sx, sy + 1, 4, 6, PALETTE.barkLight);
      px(ctx, 0, 0, sx, sy + 5, 4, 2, PALETTE.barkShadow);
      px(ctx, 0, 0, sx - 1, sy + 3, 6, 1, PALETTE.vine);
    }
  }
}

/** Camada 6: Mão Principal (Machado de Pedra, Picareta, Lança Primitiva) */
export function drawMainhandLayer(
  ctx: CanvasRenderingContext2D,
  pose: FramePose,
  item: MainhandItemId
): void {
  if (item === 'none') return;
  const { mainHand } = getAnchors(pose);
  const hx = mainHand.x;
  const hy = mainHand.y;

  // Ângulo da arma na animação de trabalho: erguida (0/1) vs golpe frontal (2) vs neutro (idle/walk/3)
  const swingingUp = pose.anim === 'work' && (pose.workPhase === 0 || pose.workPhase === 1);
  const striking = pose.anim === 'work' && pose.workPhase === 2;

  if (item === 'stone_axe') {
    if (swingingUp) {
      // Cabo erguido para trás/cima
      px(ctx, 0, 0, hx, hy - 9, 2, 10, PALETTE.wood);
      px(ctx, 0, 0, hx - 3, hy - 11, 5, 4, PALETTE.stone);
      px(ctx, 0, 0, hx - 3, hy - 11, 3, 2, PALETTE.stoneLight);
      px(ctx, 0, 0, hx, hy - 9, 2, 2, PALETTE.rope);
    } else if (striking) {
      // Golpe horizontal à frente
      px(ctx, 0, 0, hx, hy, 9, 2, PALETTE.wood);
      px(ctx, 0, 0, hx + 6, hy - 1, 4, 5, PALETTE.stone);
      px(ctx, 0, 0, hx + 7, hy + 2, 3, 2, PALETTE.stoneLight);
      px(ctx, 0, 0, hx + 6, hy, 2, 2, PALETTE.rope);
    } else {
      // Pose padrão inclinada
      px(ctx, 0, 0, hx + 1, hy - 6, 2, 9, PALETTE.wood);
      px(ctx, 0, 0, hx + 2, hy - 7, 4, 4, PALETTE.stone);
      px(ctx, 0, 0, hx + 3, hy - 7, 3, 2, PALETTE.stoneLight);
      px(ctx, 0, 0, hx + 1, hy - 6, 2, 2, PALETTE.rope);
    }
    return;
  }

  if (item === 'pickaxe') {
    if (swingingUp) {
      px(ctx, 0, 0, hx, hy - 9, 2, 10, PALETTE.wood);
      px(ctx, 0, 0, hx - 4, hy - 10, 9, 2, PALETTE.iron);
      px(ctx, 0, 0, hx - 4, hy - 9, 2, 2, PALETTE.ironShadow);
      px(ctx, 0, 0, hx + 3, hy - 9, 2, 2, PALETTE.ironLight);
    } else if (striking) {
      px(ctx, 0, 0, hx, hy, 9, 2, PALETTE.wood);
      px(ctx, 0, 0, hx + 7, hy - 3, 2, 8, PALETTE.iron);
      px(ctx, 0, 0, hx + 8, hy + 3, 2, 2, PALETTE.ironLight);
    } else {
      px(ctx, 0, 0, hx + 1, hy - 6, 2, 9, PALETTE.wood);
      px(ctx, 0, 0, hx - 2, hy - 7, 8, 2, PALETTE.iron);
      px(ctx, 0, 0, hx + 4, hy - 6, 2, 2, PALETTE.ironLight);
      px(ctx, 0, 0, hx - 2, hy - 6, 2, 1, PALETTE.ironShadow);
    }
    return;
  }

  if (item === 'primitive_spear') {
    if (striking) {
      // Estocada horizontal
      px(ctx, 0, 0, hx - 3, hy, 13, 2, PALETTE.wood);
      px(ctx, 0, 0, hx + 9, hy - 1, 4, 3, PALETTE.stone);
      px(ctx, 0, 0, hx + 10, hy, 3, 1, PALETTE.stoneLight);
      px(ctx, 0, 0, hx + 8, hy, 2, 2, PALETTE.rope);
    } else {
      // Lança longa vertical inclinada
      px(ctx, 0, 0, hx + 1, hy - 13, 2, 18, PALETTE.wood);
      px(ctx, 0, 0, hx + 1, hy - 17, 2, 4, PALETTE.stone);
      px(ctx, 0, 0, hx + 2, hy - 17, 1, 3, PALETTE.stoneLight);
      px(ctx, 0, 0, hx + 1, hy - 13, 2, 2, PALETTE.rope);
    }
    return;
  }

  if (item === 'flint_dagger') {
    if (striking) {
      // Golpe de punhal à frente
      px(ctx, 0, 0, hx, hy, 8, 2, PALETTE.wood);
      px(ctx, 0, 0, hx + 5, hy - 2, 4, 4, PALETTE.stone);
      px(ctx, 0, 0, hx + 7, hy, 2, 2, PALETTE.stoneLight);
      px(ctx, 0, 0, hx + 5, hy, 2, 2, PALETTE.rope);
    } else {
      // Adaga inclinada para baixo
      px(ctx, 0, 0, hx + 1, hy - 6, 2, 8, PALETTE.wood);
      px(ctx, 0, 0, hx + 3, hy - 8, 3, 3, PALETTE.stone);
      px(ctx, 0, 0, hx + 5, hy - 7, 2, 2, PALETTE.stoneLight);
      px(ctx, 0, 0, hx + 3, hy - 6, 2, 2, PALETTE.rope);
    }
    return;
  }

  if (item === 'fiber_sling') {
    if (striking) {
      // Funda em movimento (corda girando)
      px(ctx, 0, 0, hx, hy, 2, 10, PALETTE.rope);
      px(ctx, 0, 0, hx + 1, hy - 3, 3, 3, PALETTE.fiber);
      px(ctx, 0, 0, hx + 3, hy - 2, 2, 2, PALETTE.fiberLight);
    } else {
      // Funda descansada
      px(ctx, 0, 0, hx + 1, hy - 8, 2, 10, PALETTE.rope);
      px(ctx, 0, 0, hx + 2, hy - 5, 3, 3, PALETTE.fiber);
      px(ctx, 0, 0, hx + 4, hy - 4, 2, 2, PALETTE.fiberLight);
    }
    return;
  }

  if (item === 'wooden_club') {
    if (striking) {
      // Clava golpeando horizontal
      px(ctx, 0, 0, hx, hy, 10, 2, PALETTE.wood);
      px(ctx, 0, 0, hx + 7, hy - 2, 4, 4, PALETTE.wood);
      px(ctx, 0, 0, hx + 9, hy, 3, 2, PALETTE.woodLight);
      px(ctx, 0, 0, hx + 6, hy - 1, 2, 2, PALETTE.rope);
    } else {
      // Clava inclinada para baixo
      px(ctx, 0, 0, hx + 1, hy - 8, 2, 10, PALETTE.wood);
      px(ctx, 0, 0, hx + 3, hy - 6, 4, 4, PALETTE.wood);
      px(ctx, 0, 0, hx + 6, hy - 5, 2, 2, PALETTE.woodLight);
      px(ctx, 0, 0, hx + 2, hy - 7, 2, 2, PALETTE.rope);
    }
    return;
  }
}
