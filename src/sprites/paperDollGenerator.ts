/**
 * Gerador procedural de spritesheets 64x96 (5 direções x 14 frames = 896x480 px)
 * para as 6 camadas do Paper Doll, com suporte automático a substituição por PNGs
 * em public/assets/paperdoll/ e fallback silencioso caso a pasta esteja vazia.
 */

import * as THREE from 'three';
import {
  applySoftOutline,
  computePose,
  drawArmorLayer,
  drawBodyLayer,
  drawCapeLayer,
  drawHeadLayer,
  drawMainhandLayer,
  drawOffhandLayer,
  type FramePose,
} from './paperDollLayers';
import {
  ANIMATIONS,
  BASE_DIRECTIONS,
  SHEET_COLS,
  SHEET_ROWS,
  SPRITE_HEIGHT,
  SPRITE_WIDTH,
  type AnimationName,
  type ArmorItemId,
  type CapeItemId,
  type HeadItemId,
  type MainhandItemId,
  type OffhandItemId,
  type PaperDollLayer,
} from './paperDollTypes';

const sheetCanvasCache = new Map<string, HTMLCanvasElement>();
const externalChecked = new Set<string>();
const iconCache = new Map<string, string>();

/** Renderiza uma camada específica para uma pose em um canvas temporário 64x96 */
function renderLayerFrame(
  layer: PaperDollLayer,
  itemId: string,
  pose: FramePose
): HTMLCanvasElement {
  const frameCanvas = document.createElement('canvas');
  frameCanvas.width = SPRITE_WIDTH;
  frameCanvas.height = SPRITE_HEIGHT;
  const ctx = frameCanvas.getContext('2d');
  if (!ctx) return frameCanvas;
  ctx.imageSmoothingEnabled = false;

  switch (layer) {
    case 'cape':
      drawCapeLayer(ctx, pose, itemId as CapeItemId);
      break;
    case 'body':
      drawBodyLayer(ctx, pose);
      break;
    case 'armor':
      drawArmorLayer(ctx, pose, itemId as ArmorItemId);
      break;
    case 'head':
      drawHeadLayer(ctx, pose, itemId as HeadItemId);
      break;
    case 'offhand':
      drawOffhandLayer(ctx, pose, itemId as OffhandItemId);
      break;
    case 'mainhand':
      drawMainhandLayer(ctx, pose, itemId as MainhandItemId);
      break;
  }

  // Aplica contorno suave pixel art apenas se houver conteúdo desenhado na camada
  if (itemId !== 'none' || layer === 'body') {
    applySoftOutline(frameCanvas);
  }
  return frameCanvas;
}

/** Constrói a spritesheet completa (14 colunas x 5 linhas = 896x480 px) para (camada, item) */
function buildProceduralSheet(layer: PaperDollLayer, itemId: string): HTMLCanvasElement {
  const cacheKey = `${layer}:${itemId}`;
  const cached = sheetCanvasCache.get(cacheKey);
  if (cached) return cached;

  const sheet = document.createElement('canvas');
  sheet.width = SHEET_COLS * SPRITE_WIDTH;
  sheet.height = SHEET_ROWS * SPRITE_HEIGHT;
  const ctx = sheet.getContext('2d');
  if (!ctx) return sheet;
  ctx.imageSmoothingEnabled = false;

  if (itemId === 'none' && layer !== 'body') {
    sheetCanvasCache.set(cacheKey, sheet);
    return sheet;
  }

  const animOrder: AnimationName[] = ['idle', 'walk', 'work'];

  BASE_DIRECTIONS.forEach((dir, rowIdx) => {
    for (const animName of animOrder) {
      const def = ANIMATIONS[animName];
      for (let f = 0; f < def.frameCount; f++) {
        const colIdx = def.startCol + f;
        const pose = computePose(dir, animName, f);
        const frameCanvas = renderLayerFrame(layer, itemId, pose);
        ctx.drawImage(
          frameCanvas,
          colIdx * SPRITE_WIDTH,
          rowIdx * SPRITE_HEIGHT
        );
      }
    }
  });

  sheetCanvasCache.set(cacheKey, sheet);
  return sheet;
}

/**
 * Tenta carregar um PNG externo em /assets/paperdoll/{layer}_{itemId}.png.
 * Se existir (content-type de imagem), substitui o conteúdo do canvas em tempo real.
 */
function tryUpgradeWithExternalPng(
  layer: PaperDollLayer,
  itemId: string,
  targetCanvas: HTMLCanvasElement,
  texture: THREE.CanvasTexture
): void {
  if (itemId === 'none') return;
  const key = `${layer}_${itemId}`;
  if (externalChecked.has(key)) return;
  externalChecked.add(key);

  const url = `/assets/paperdoll/${key}.png`;
  fetch(url, { method: 'GET' })
    .then(async (res) => {
      if (!res.ok) return;
      const contentType = res.headers.get('content-type') ?? '';
      if (!contentType.startsWith('image/')) return;
      const blob = await res.blob();
      const bitmap = await createImageBitmap(blob);
      const ctx = targetCanvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(bitmap, 0, 0, targetCanvas.width, targetCanvas.height);
      bitmap.close();
      texture.needsUpdate = true;
    })
    .catch(() => {
      // Fallback procedural permanece ativo silenciosamente
    });
}

/**
 * Cria uma THREE.CanvasTexture configurada com THREE.NearestFilter para uma camada/item.
 * Cada camada recebe sua própria instância de textura para permitir UV offset independente.
 */
export function createPaperDollLayerTexture(
  layer: PaperDollLayer,
  itemId: string
): THREE.CanvasTexture {
  const sheetCanvas = buildProceduralSheet(layer, itemId);
  const texture = new THREE.CanvasTexture(sheetCanvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.repeat.set(1 / SHEET_COLS, 1 / SHEET_ROWS);
  texture.offset.set(0, 1 - 1 / SHEET_ROWS);
  texture.needsUpdate = true;

  tryUpgradeWithExternalPng(layer, itemId, sheetCanvas, texture);
  return texture;
}

/**
 * Gera um mini-ícone 32x32 em DataURL para exibição no painel React de equipamentos,
 * recortando a região relevante do sprite procedural da camada.
 */
export function getLayerItemIconUrl(layer: PaperDollLayer, itemId: string): string {
  const key = `${layer}:${itemId}`;
  const cached = iconCache.get(key);
  if (cached) return cached;

  const iconCanvas = document.createElement('canvas');
  iconCanvas.width = 32;
  iconCanvas.height = 32;
  const ctx = iconCanvas.getContext('2d');
  if (!ctx) return '';
  ctx.imageSmoothingEnabled = false;

  if (itemId === 'none') {
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(8, 24);
    ctx.lineTo(24, 8);
    ctx.stroke();
    const url = iconCanvas.toDataURL();
    iconCache.set(key, url);
    return url;
  }

  const pose = computePose(layer === 'cape' ? 'N' : 'S', 'idle', 0);
  const frame = renderLayerFrame(layer, itemId, pose);

  let sx = 12;
  let sy = 20;
  let sw = 40;
  let sh = 40;
  if (layer === 'head') {
    sx = 14;
    sy = 14;
    sw = 36;
    sh = 36;
  } else if (layer === 'armor' || layer === 'cape') {
    sx = 14;
    sy = 38;
    sw = 36;
    sh = 36;
  } else if (layer === 'mainhand') {
    sx = 28;
    sy = 24;
    sw = 32;
    sh = 44;
  } else if (layer === 'offhand') {
    sx = 10;
    sy = 42;
    sw = 28;
    sh = 28;
  }

  ctx.drawImage(frame, sx, sy, sw, sh, 2, 2, 28, 28);
  const dataUrl = iconCanvas.toDataURL();
  iconCache.set(key, dataUrl);
  return dataUrl;
}
