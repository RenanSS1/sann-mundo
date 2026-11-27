/**
 * Carregador de texturas pixel art para a Clareira Inicial.
 * Garante obrigatoriamente THREE.NearestFilter (sem borrão) em todas as texturas,
 * carregando de public/assets/tiles/ quando disponível ou usando fallback procedural.
 */

import * as THREE from 'three';

export type TileTextureKey = 'ground' | 'stone' | 'bark' | 'leaves' | 'wood';

/** Configura nitidez pixel art obrigatória conforme docs/REGRAS.md e docs/ASSETS.md */
export function applyPixelArtFilter(texture: THREE.Texture): THREE.Texture {
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/** Gerador determinístico simples para variar pixels sem ruído aleatório instável */
function hash2d(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

/**
 * Gera o mapa pixel art completo da Clareira Inicial (256x256 px lógicos)
 * combinando grama acolhedora, tufos sutis, florzinhas e uma trilha de terra orgânica
 * ligando a fogueira central aos recursos.
 */
function buildGroundCanvas(): HTMLCanvasElement {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const grassPalette = ['#5e8c45', '#68994d', '#54803d', '#73a656'];
  const dirtPalette = ['#9e7c56', '#8f6e49', '#ad8a62', '#7d5f3d'];
  const pebbleColors = ['#8c877c', '#6e6a61', '#a8a296'];

  // Área do mundo é [-12, +12], então cada pixel representa ~0.09375 unidades
  const toWorld = (pxCoord: number) => (pxCoord / size - 0.5) * 24;

  for (let py = 0; py < size; py++) {
    for (let pxCoord = 0; pxCoord < size; pxCoord++) {
      const wx = toWorld(pxCoord);
      const wz = toWorld(py);
      const r = hash2d(pxCoord, py);

      // Distância até o anel central ao redor da fogueira e trilhas até os pontos de interesse
      const distCenter = Math.hypot(wx, wz);
      const distPathTreeA = Math.abs(wx * 0.58 - wz * 0.81) + (wx > 0 ? 10 : 0);
      const distPathRockB = Math.abs(wx * 0.65 - wz * 0.76) + (wx < 0 ? 10 : 0);
      const distWorkbench = Math.hypot(wx - 2.4, wz + 1.5);

      const jitter = (hash2d(Math.floor(pxCoord / 2), Math.floor(py / 2)) - 0.5) * 0.45;
      const isDirt =
        distCenter < 2.2 + jitter ||
        distWorkbench < 1.2 + jitter * 0.5 ||
        (distCenter < 7.2 && distPathTreeA < 0.75 + jitter * 0.4) ||
        (distCenter < 7.2 && distPathRockB < 0.75 + jitter * 0.4);

      if (isDirt) {
        const idx = Math.floor(r * dirtPalette.length);
        ctx.fillStyle = dirtPalette[idx];
        ctx.fillRect(pxCoord, py, 1, 1);

        // Pedregulhos esparsos na trilha
        if (r > 0.965) {
          ctx.fillStyle = pebbleColors[Math.floor(hash2d(pxCoord + 7, py) * pebbleColors.length)];
          ctx.fillRect(pxCoord, py, 2, 2);
        }
      } else {
        const idx = Math.floor(r * grassPalette.length);
        ctx.fillStyle = grassPalette[idx];
        ctx.fillRect(pxCoord, py, 1, 1);

        // Pequenos detalhes de folhinhas e florzinhas da clareira
        if (r > 0.985) {
          ctx.fillStyle = '#8abf67';
          ctx.fillRect(pxCoord, py, 1, 2);
        } else if (r < 0.004 && distCenter > 3.2) {
          ctx.fillStyle = hash2d(pxCoord, py + 3) > 0.5 ? '#f2dc79' : '#e8edf2';
          ctx.fillRect(pxCoord, py, 2, 2);
        }
      }
    }
  }

  return canvas;
}

/** Gera textura 64x64 pixel art para pedra, casca de árvore, folhagem ou madeira */
function buildTileCanvas(kind: Exclude<TileTextureKey, 'ground'>): HTMLCanvasElement {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const palettes: Record<Exclude<TileTextureKey, 'ground'>, string[]> = {
    stone: ['#7e858c', '#6c737a', '#9199a1', '#5a6066'],
    bark: ['#69482e', '#593b24', '#7a5538', '#4a301c'],
    leaves: ['#4f853b', '#5e9946', '#3e6e2e', '#72ad57'],
    wood: ['#9e7144', '#8a5f36', '#b08253', '#754e2a'],
  };

  const colors = palettes[kind];

  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const r = hash2d(x, y);
      let colorIdx = Math.floor(r * colors.length);

      if (kind === 'bark') {
        // Estrias verticais de casca
        colorIdx = Math.floor(hash2d(Math.floor(x / 2), Math.floor(y / 6)) * colors.length);
      } else if (kind === 'wood') {
        // Tábuas horizontais de madeira
        colorIdx = y % 16 === 0 ? 3 : Math.floor(hash2d(Math.floor(x / 6), Math.floor(y / 2)) * 3);
      }

      ctx.fillStyle = colors[colorIdx];
      ctx.fillRect(x, y, 2, 2);
    }
  }

  return canvas;
}

/**
 * Tenta carregar um arquivo real de `public/assets/tiles/{filename}` verificando
 * o content-type (evita fallback HTML do Vite SPA) e atualiza a textura preservando NearestFilter.
 */
function tryLoadExternalTile(
  filename: string,
  targetCanvas: HTMLCanvasElement,
  texture: THREE.CanvasTexture
): void {
  fetch(`/assets/tiles/${filename}`, { method: 'GET' })
    .then(async (res) => {
      if (!res.ok) return;
      const contentType = res.headers.get('content-type') ?? '';
      if (!contentType.startsWith('image/')) return;
      const blob = await res.blob();
      const bitmap = await createImageBitmap(blob);
      const ctx = targetCanvas.getContext('2d');
      if (!ctx) return;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);
      ctx.drawImage(bitmap, 0, 0, targetCanvas.width, targetCanvas.height);
      bitmap.close();
      applyPixelArtFilter(texture);
    })
    .catch(() => {
      // Mantém fallback procedural silenciosamente
    });
}

export interface WorldTileTextures {
  ground: THREE.CanvasTexture;
  stone: THREE.CanvasTexture;
  bark: THREE.CanvasTexture;
  leaves: THREE.CanvasTexture;
  wood: THREE.CanvasTexture;
  dispose: () => void;
}

/** Cria e retorna o conjunto completo de texturas da Clareira Inicial */
export function createWorldTileTextures(): WorldTileTextures {
  const groundCanvas = buildGroundCanvas();
  const stoneCanvas = buildTileCanvas('stone');
  const barkCanvas = buildTileCanvas('bark');
  const leavesCanvas = buildTileCanvas('leaves');
  const woodCanvas = buildTileCanvas('wood');

  const ground = new THREE.CanvasTexture(groundCanvas);
  const stone = new THREE.CanvasTexture(stoneCanvas);
  const bark = new THREE.CanvasTexture(barkCanvas);
  const leaves = new THREE.CanvasTexture(leavesCanvas);
  const wood = new THREE.CanvasTexture(woodCanvas);

  for (const tex of [ground, stone, bark, leaves, wood]) {
    applyPixelArtFilter(tex);
  }

  stone.wrapS = stone.wrapT = THREE.RepeatWrapping;
  bark.wrapS = bark.wrapT = THREE.RepeatWrapping;
  leaves.wrapS = leaves.wrapT = THREE.RepeatWrapping;
  wood.wrapS = wood.wrapT = THREE.RepeatWrapping;

  // Suporte automático para substituição por PNGs em public/assets/tiles/
  tryLoadExternalTile('ground.png', groundCanvas, ground);
  tryLoadExternalTile('stone.png', stoneCanvas, stone);
  tryLoadExternalTile('bark.png', barkCanvas, bark);
  tryLoadExternalTile('leaves.png', leavesCanvas, leaves);
  tryLoadExternalTile('wood.png', woodCanvas, wood);

  return {
    ground,
    stone,
    bark,
    leaves,
    wood,
    dispose: () => {
      ground.dispose();
      stone.dispose();
      bark.dispose();
      leaves.dispose();
      wood.dispose();
    },
  };
}
