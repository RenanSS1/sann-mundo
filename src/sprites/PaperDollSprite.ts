/**
 * Controlador 3D do personagem Paper Doll (billboard 64x96 em 6 camadas sincronizadas).
 * Mantém todas as 6 camadas no mesmo frame e direção, com física leve (squash & stretch)
 * e sombra projetada no chão 3D.
 */

import * as THREE from 'three';
import { createPaperDollLayerTexture } from './paperDollGenerator';
import {
  ANIMATIONS,
  BASE_DIRECTIONS,
  DEFAULT_EQUIPMENT,
  DIRECTION_MAP,
  PAPER_DOLL_LAYERS,
  SHEET_COLS,
  SHEET_ROWS,
  type AnimationName,
  type BaseDirection,
  type Direction8,
  type EquipmentState,
  type PaperDollLayer,
} from './paperDollTypes';

const BILLBOARD_WIDTH = 1.4;
const BILLBOARD_HEIGHT = 2.1; // Proporção exata 64:96 (2:3)

/** Cria textura radial suave para a sombra projetada no chão */
function createGroundShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    grad.addColorStop(0, 'rgba(20, 18, 14, 0.45)');
    grad.addColorStop(0.65, 'rgba(20, 18, 14, 0.22)');
    grad.addColorStop(1, 'rgba(20, 18, 14, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class PaperDollSprite {
  public readonly root: THREE.Group;
  private readonly billboardGroup: THREE.Group;
  private readonly shadowMesh: THREE.Mesh;
  private readonly layerMeshes: Record<PaperDollLayer, THREE.Mesh>;
  private readonly layerMaterials: Record<PaperDollLayer, THREE.MeshBasicMaterial>;
  private readonly layerTextures: Record<PaperDollLayer, THREE.CanvasTexture>;

  private equipment: EquipmentState;
  private direction: Direction8 = 'S';
  private animation: AnimationName = 'idle';
  private animTimer = 0;
  private currentFrame = 0;

  // Física leve de squash & stretch
  private stretchX = 1;
  private stretchY = 1;
  private targetStretchX = 1;
  private targetStretchY = 1;
  private lastWorkStrikeFrame = -1;

  constructor(initialEquipment: EquipmentState = DEFAULT_EQUIPMENT) {
    this.equipment = { ...initialEquipment };
    this.root = new THREE.Group();
    this.billboardGroup = new THREE.Group();
    this.root.add(this.billboardGroup);

    // Sombra projetada no chão 3D
    const shadowGeo = new THREE.CircleGeometry(0.45, 24);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: createGroundShadowTexture(),
      transparent: true,
      depthWrite: false,
    });
    this.shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    this.shadowMesh.position.y = 0.025;
    this.shadowMesh.renderOrder = 2;
    this.root.add(this.shadowMesh);

    // Geometria compartilhada com pivô nos pés do personagem (y = 0)
    const planeGeo = new THREE.PlaneGeometry(BILLBOARD_WIDTH, BILLBOARD_HEIGHT);
    planeGeo.translate(0, BILLBOARD_HEIGHT * 0.5 - 0.14, 0);

    this.layerMeshes = {} as Record<PaperDollLayer, THREE.Mesh>;
    this.layerMaterials = {} as Record<PaperDollLayer, THREE.MeshBasicMaterial>;
    this.layerTextures = {} as Record<PaperDollLayer, THREE.CanvasTexture>;

    for (let i = 0; i < PAPER_DOLL_LAYERS.length; i++) {
      const layer = PAPER_DOLL_LAYERS[i];
      const itemId = this.getItemIdForLayer(layer);
      const texture = createPaperDollLayerTexture(layer, itemId);
      const material = new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        alphaTest: 0.1,
        side: THREE.DoubleSide,
        depthWrite: true,
      });

      const mesh = new THREE.Mesh(planeGeo, material);
      mesh.position.z = i * 0.004;
      mesh.renderOrder = 20 + i;
      mesh.visible = layer === 'body' || itemId !== 'none';

      this.layerTextures[layer] = texture;
      this.layerMaterials[layer] = material;
      this.layerMeshes[layer] = mesh;
      this.billboardGroup.add(mesh);
    }

    this.syncAllLayers();
  }

  private getItemIdForLayer(layer: PaperDollLayer): string {
    if (layer === 'body') return 'default';
    return this.equipment[layer];
  }

  /** Atualiza os equipamentos vestidos em tempo real sem perder a sincronia */
  public setEquipment(next: EquipmentState): void {
    const changed =
      next.cape !== this.equipment.cape ||
      next.armor !== this.equipment.armor ||
      next.head !== this.equipment.head ||
      next.offhand !== this.equipment.offhand ||
      next.mainhand !== this.equipment.mainhand;

    if (!changed) return;
    this.equipment = { ...next };

    for (const layer of PAPER_DOLL_LAYERS) {
      if (layer === 'body') continue;
      const itemId = this.getItemIdForLayer(layer);
      const oldTex = this.layerTextures[layer];
      const newTex = createPaperDollLayerTexture(layer, itemId);

      this.layerTextures[layer] = newTex;
      this.layerMaterials[layer].map = newTex;
      this.layerMaterials[layer].needsUpdate = true;
      this.layerMeshes[layer].visible = itemId !== 'none';
      oldTex.dispose();
    }

    // Leve reação física ao trocar equipamento
    this.pulseSquash(1.06, 0.94);
    this.syncAllLayers();
  }

  public getEquipment(): EquipmentState {
    return { ...this.equipment };
  }

  public setDirection(dir: Direction8): void {
    if (this.direction === dir) return;
    this.direction = dir;
    this.syncAllLayers();
  }

  public getDirection(): Direction8 {
    return this.direction;
  }

  public setAnimation(anim: AnimationName): void {
    if (this.animation === anim) return;
    this.animation = anim;
    this.animTimer = 0;
    this.currentFrame = 0;
    this.lastWorkStrikeFrame = -1;

    if (anim === 'walk') {
      this.pulseSquash(0.95, 1.05);
    } else if (anim === 'work') {
      this.pulseSquash(0.94, 1.06);
    } else {
      this.pulseSquash(1.04, 0.96);
    }

    this.syncAllLayers();
  }

  public getAnimation(): AnimationName {
    return this.animation;
  }

  /** Aplica um impulso instantâneo de squash & stretch */
  public pulseSquash(sx: number, sy: number): void {
    this.stretchX = sx;
    this.stretchY = sy;
  }

  /**
   * Atualiza o loop da animação, squash & stretch, orientação billboard e sombra.
   * Retorna `true` exatamente no frame de impacto do trabalho (`work` frame 2).
   */
  public update(dt: number, camera: THREE.Camera): boolean {
    const def = ANIMATIONS[this.animation];
    this.animTimer += dt;
    const frameDuration = 1 / def.fps;

    let hitImpact = false;
    while (this.animTimer >= frameDuration) {
      this.animTimer -= frameDuration;
      this.currentFrame = (this.currentFrame + 1) % def.frameCount;

      if (this.animation === 'walk' && (this.currentFrame === 1 || this.currentFrame === 4)) {
        this.pulseSquash(1.03, 0.97);
      }

      if (this.animation === 'work') {
        if (this.currentFrame === 1) {
          this.pulseSquash(0.95, 1.06);
        } else if (this.currentFrame === 2 && this.lastWorkStrikeFrame !== 2) {
          this.pulseSquash(1.09, 0.91);
          hitImpact = true;
        }
        this.lastWorkStrikeFrame = this.currentFrame;
      }
    }

    // Amortecimento suave do squash & stretch de volta para (1, 1)
    const damp = 1 - Math.exp(-14 * dt);
    this.stretchX += (this.targetStretchX - this.stretchX) * damp;
    this.stretchY += (this.targetStretchY - this.stretchY) * damp;

    // Orienta o grupo billboard para a câmera ortográfica fixa
    this.billboardGroup.quaternion.copy(camera.quaternion);

    const { flipX } = DIRECTION_MAP[this.direction];
    this.billboardGroup.scale.set(
      (flipX ? -1 : 1) * this.stretchX,
      this.stretchY,
      1
    );

    // Sombra acompanha suavemente a compressão do personagem
    const shadowScale = 1 + (1 - this.stretchY) * 0.4;
    this.shadowMesh.scale.set(shadowScale, 1, shadowScale * 0.78);

    this.syncAllLayers();
    return hitImpact;
  }

  /**
   * Garante sincronia absoluta entre as 6 camadas: mesmo frame, mesma direção
   * e ordem de profundidade coerente quando o personagem vira de costas (N/NE).
   */
  private syncAllLayers(): void {
    const { base } = DIRECTION_MAP[this.direction];
    const rowIdx = BASE_DIRECTIONS.indexOf(base);
    const def = ANIMATIONS[this.animation];
    const colIdx = def.startCol + (this.currentFrame % def.frameCount);

    const offsetX = colIdx / SHEET_COLS;
    const offsetY = 1 - (rowIdx + 1) / SHEET_ROWS;
    const depthOrder = this.getDepthOrderForDirection(base);

    for (let i = 0; i < depthOrder.length; i++) {
      const layer = depthOrder[i];
      const tex = this.layerTextures[layer];
      tex.offset.set(offsetX, offsetY);

      const mesh = this.layerMeshes[layer];
      mesh.position.z = i * 0.004;
      mesh.renderOrder = 20 + i;
    }
  }

  /**
   * Ordem base 1..6; quando o personagem está de costas (N/NE), a Mochila (camada 1)
   * sobe à frente do torso/armadura para permanecer visível nas costas.
   */
  private getDepthOrderForDirection(base: BaseDirection): readonly PaperDollLayer[] {
    if (base === 'N' || base === 'NE') {
      return ['body', 'armor', 'cape', 'head', 'mainhand', 'offhand'];
    }
    return PAPER_DOLL_LAYERS;
  }

  public dispose(): void {
    for (const layer of PAPER_DOLL_LAYERS) {
      this.layerTextures[layer].dispose();
      this.layerMaterials[layer].dispose();
    }
  }
}
