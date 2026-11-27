/**
 * Orquestrador principal da cena 3D isométrica "Clareira Inicial" (Fase 2).
 * Gerencia câmera ortográfica fixa, iluminação suave, personagem Paper Doll,
 * partículas 3D, movimentação WASD + clique, coleta em nós/árvores/rochas e
 * abertura da Bancada Primitiva e Fogueira.
 */

import * as THREE from 'three';
import { PaperDollSprite } from '../sprites/PaperDollSprite';
import { DEFAULT_EQUIPMENT, type EquipmentState } from '../sprites/paperDollTypes';
import {
  PLAYER_SPEED,
  clampDestinationOutsideColliders,
  resolveCircleCollisions,
  screenInputToWorldVector,
  worldVectorToDirection8,
} from './movement';
import { weaponReachCells } from './catalog';
import { ParticleSystem3D } from './particles3d';
import { createWorldTileTextures, type WorldTileTextures } from './textureLoader';
import type { InteractableProp, PlayerHudStatus } from './types';
import { buildClearingWorld, type ClearingWorld } from './worldProps';

const CAMERA_FRUSTUM_SIZE = 12.5;
const CAMERA_OFFSET = new THREE.Vector3(16, 15, 16);

export interface SceneInteractTarget {
  id: string;
  kind: InteractableProp['kind'];
  label: string;
  resourceItemId?: string;
}

export interface ClearanceSceneCallbacks {
  onStatusChange: (status: PlayerHudStatus) => void;
  onArriveAtInteractable: (target: SceneInteractTarget) => void;
  onCancelCurrentAction: () => void;
}

export class ClearanceScene {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.OrthographicCamera;
  private readonly textures: WorldTileTextures;
  private readonly world: ClearingWorld;
  private readonly playerSprite: PaperDollSprite;
  private readonly particles: ParticleSystem3D;
  private readonly clickMarker: THREE.Mesh;

  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();
  private readonly pressedKeys = new Set<string>();
  private readonly projVec = new THREE.Vector3();

  private playerX = 0;
  private playerZ = 2.6;
  private cameraTarget = new THREE.Vector3(0, 0.6, 2.6);

  private moveTarget: { x: number; z: number } | null = null;
  private targetInteractable: InteractableProp | null = null;
  private arrivedTargetId: string | null = null;
  private isWorkingActive = false;
  private simSpeed = 1;
  private stuckTimer = 0;
  private emberTimer = 0;
  private markerAge = 0;
  private lastTime = performance.now();
  private elapsed = 0;
  private rafId = 0;

  // Partículas de palha dos golpes de treino (atualizadas no loop principal)
  private readonly trainingStrikeParticles: Array<{
    mesh: THREE.Mesh;
    vx: number;
    vy: number;
    vz: number;
    life: number;
    maxLife: number;
  }> = [];

  private readonly callbacks: ClearanceSceneCallbacks;
  private lastPublishedStatusKey = '';

  constructor(
    container: HTMLElement,
    callbacks: ClearanceSceneCallbacks,
    initialEquipment: EquipmentState = DEFAULT_EQUIPMENT
  ) {
    this.container = container;
    this.callbacks = callbacks;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x96b88e);
    this.scene.fog = new THREE.Fog(0x96b88e, 26, 46);

    const aspect = container.clientWidth / Math.max(1, container.clientHeight);
    this.camera = new THREE.OrthographicCamera(
      (-CAMERA_FRUSTUM_SIZE * aspect) / 2,
      (CAMERA_FRUSTUM_SIZE * aspect) / 2,
      CAMERA_FRUSTUM_SIZE / 2,
      -CAMERA_FRUSTUM_SIZE / 2,
      0.1,
      100
    );
    this.updateCameraPosition();

    const hemiLight = new THREE.HemisphereLight(0xdff2ff, 0x4f6e3a, 0.92);
    this.scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff1d6, 1.05);
    sunLight.position.set(10, 18, 8);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 42;
    sunLight.shadow.camera.left = -14;
    sunLight.shadow.camera.right = 14;
    sunLight.shadow.camera.top = 14;
    sunLight.shadow.camera.bottom = -14;
    sunLight.shadow.bias = -0.001;
    this.scene.add(sunLight);

    this.textures = createWorldTileTextures();
    this.world = buildClearingWorld(this.textures);
    this.scene.add(this.world.root);

    this.particles = new ParticleSystem3D();
    this.scene.add(this.particles.group);

    const markerGeo = new THREE.RingGeometry(0.18, 0.28, 16);
    markerGeo.rotateX(-Math.PI / 2);
    const markerMat = new THREE.MeshBasicMaterial({
      color: 0xf4e389,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
    });
    this.clickMarker = new THREE.Mesh(markerGeo, markerMat);
    this.clickMarker.position.y = 0.03;
    this.clickMarker.visible = false;
    this.scene.add(this.clickMarker);

    this.playerSprite = new PaperDollSprite(initialEquipment);
    this.playerSprite.root.position.set(this.playerX, 0, this.playerZ);
    this.scene.add(this.playerSprite.root);

    this.bindEvents();
    this.publishStatus(true);
    this.rafId = requestAnimationFrame(this.loop);
  }

  public setEquipment(next: EquipmentState): void {
    this.playerSprite.setEquipment(next);
    this.publishStatus(true);
  }

  public setSimSpeed(speed: number): void {
    this.simSpeed = speed;
  }

  /** Define se o personagem deve exibir animação de trabalho (coleta/crafting) */
  public setWorkingState(working: boolean, faceTargetId?: string | null): void {
    this.isWorkingActive = working;
    if (working && faceTargetId) {
      const prop = this.world.interactables.find((p) => p.id === faceTargetId);
      if (prop) {
        const dx = prop.x - this.playerX;
        const dz = prop.z - this.playerZ;
        if (Math.hypot(dx, dz) > 0.05) {
          this.playerSprite.setDirection(worldVectorToDirection8(dx, dz));
        }
      }
    }
    if (!working) {
      this.targetInteractable = null;
      this.arrivedTargetId = null;
    }
  }

  /** Emite partículas de palha no Boneco de Treino ao ocorrer um golpe de treino */
  public notifyTrainingStrike(targetId: string): void {
    const prop = this.world.interactables.find((p) => p.id === targetId);
    if (!prop || prop.kind !== 'training_dummy') return;

    const strawMat = new THREE.MeshStandardMaterial({
      color: 0xe8c06a,
      roughness: 0.9,
      flatShading: true,
    });

    const count = 8;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const speed = 1.0 + Math.random() * 1.2;
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.09, 0.06, 0.09),
        strawMat
      );
      mesh.position.set(
        prop.x + (Math.random() - 0.5) * 0.3,
        0.6 + Math.random() * 0.6,
        prop.z + (Math.random() - 0.5) * 0.3
      );
      mesh.scale.setScalar(0.5 + Math.random() * 0.5);
      this.scene.add(mesh);

      this.trainingStrikeParticles.push({
        mesh,
        vx: Math.cos(angle) * speed,
        vy: 1.6 + Math.random() * 1.2,
        vz: Math.sin(angle) * speed,
        life: 0,
        maxLife: 0.4 + Math.random() * 0.2,
      });
    }

    // Leve trepidação no boneco ao ser golpeado
    prop.hitShakeTimer = 0.18;
  }

  /** Dispara feedback visual ao concluir um ciclo de coleta */
  public notifyGatherCycleComplete(targetId: string): void {
    const prop = this.world.interactables.find((p) => p.id === targetId);
    if (!prop) return;

    if (prop.kind === 'ground_node') {
      this.particles.emitImpact('ground_node', prop.x, 0.2, prop.z);
      this.world.triggerNodeRespawn(prop.id);
    } else if (prop.kind === 'tree' || prop.kind === 'rock') {
      prop.hitShakeTimer = 0.28;
      this.particles.emitImpact(prop.kind, prop.x, prop.kind === 'tree' ? 0.85 : 0.45, prop.z);
    }
  }

  public isNodeRespawning(targetId: string): boolean {
    const prop = this.world.interactables.find((p) => p.id === targetId);
    return Boolean(prop && prop.kind === 'ground_node' && prop.respawnTimer > 0);
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('pointermove', this.handlePointerMove);
  }

  private unbindEvents(): void {
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('pointermove', this.handlePointerMove);
  }

  private handleResize = (): void => {
    const w = this.container.clientWidth;
    const h = Math.max(1, this.container.clientHeight);
    const aspect = w / h;

    this.camera.left = (-CAMERA_FRUSTUM_SIZE * aspect) / 2;
    this.camera.right = (CAMERA_FRUSTUM_SIZE * aspect) / 2;
    this.camera.top = CAMERA_FRUSTUM_SIZE / 2;
    this.camera.bottom = -CAMERA_FRUSTUM_SIZE / 2;
    this.camera.updateProjectionMatrix();

    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const targetEl = e.target as HTMLElement | null;
    if (targetEl && (targetEl.tagName === 'INPUT' || targetEl.tagName === 'TEXTAREA')) return;

    const key = e.key.toLowerCase();
    if (key === 'w' || key === 'a' || key === 's' || key === 'd') {
      this.pressedKeys.add(key);
      if (this.targetInteractable || this.isWorkingActive) {
        this.callbacks.onCancelCurrentAction();
      }
      this.moveTarget = null;
      this.targetInteractable = null;
      this.arrivedTargetId = null;
      this.isWorkingActive = false;
      this.clickMarker.visible = false;
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.pressedKeys.delete(e.key.toLowerCase());
  };

  private updatePointerNdc(clientX: number, clientY: number): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  }

  private handlePointerMove = (e: PointerEvent): void => {
    this.updatePointerNdc(e.clientX, e.clientY);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    const visibleGroups = this.world.interactables
      .filter((p) => p.meshGroup.visible)
      .map((p) => p.meshGroup);
    const hits = this.raycaster.intersectObjects(visibleGroups, true);
    this.renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'default';
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (e.button !== 0) return;
    this.updatePointerNdc(e.clientX, e.clientY);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    // 1. Verifica clique em prop interativo (árvore, rocha, nó no chão, bancada, fogueira)
    const visibleGroups = this.world.interactables
      .filter((p) => p.meshGroup.visible)
      .map((p) => p.meshGroup);
    const propHits = this.raycaster.intersectObjects(visibleGroups, true);
    if (propHits.length > 0) {
      const hitId = propHits[0].object.userData.interactableId as string | undefined;
      const found = this.world.interactables.find((p) => p.id === hitId) ?? null;
      if (found) {
        if (this.arrivedTargetId !== found.id || this.isWorkingActive) {
          this.callbacks.onCancelCurrentAction();
        }
        this.targetInteractable = found;
        this.arrivedTargetId = null;
        this.isWorkingActive = false;

        // Boneco de Treino: alcance dinâmico conforme arma equipada (2 células lança, 1 corpo a corpo / mãos livres)
        if (found.kind === 'training_dummy') {
          const equip = this.playerSprite.getEquipment();
          found.interactRadius = weaponReachCells(equip.mainhand as string | null);
        }

        this.moveTarget = { x: found.x, z: found.z };
        this.stuckTimer = 0;

        const markerColor =
          found.kind === 'tree' || found.kind === 'ground_node'
            ? 0x9de37d
            : found.kind === 'rock'
              ? 0x8ad6eb
              : 0xf7b955;
        this.showClickMarker(found.x, found.z, markerColor);
        return;
      }
    }

    // 2. Caso contrário, verifica clique no chão da clareira
    const groundHits = this.raycaster.intersectObject(this.world.groundMesh, false);
    if (groundHits.length > 0) {
      const pt = groundHits[0].point;
      const safeDest = clampDestinationOutsideColliders(
        pt.x,
        pt.z,
        this.playerX,
        this.playerZ,
        this.world.colliders
      );
      if (this.targetInteractable || this.isWorkingActive) {
        this.callbacks.onCancelCurrentAction();
      }
      this.targetInteractable = null;
      this.arrivedTargetId = null;
      this.isWorkingActive = false;
      this.moveTarget = safeDest;
      this.stuckTimer = 0;
      this.showClickMarker(safeDest.x, safeDest.z, 0xf4e389);
    }
  };

  private showClickMarker(x: number, z: number, colorHex: number): void {
    this.clickMarker.position.set(x, 0.03, z);
    (this.clickMarker.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
    this.clickMarker.visible = true;
    this.markerAge = 0;
  }

  private updateCameraPosition(): void {
    this.camera.position.copy(this.cameraTarget).add(CAMERA_OFFSET);
    this.camera.lookAt(this.cameraTarget);
  }

  private updatePlayerScreenCssVars(): void {
    const host = this.container.parentElement;
    if (!host) return;
    this.projVec.set(this.playerX, 2.05, this.playerZ);
    this.projVec.project(this.camera);
    const px = ((this.projVec.x + 1) * 0.5) * this.container.clientWidth;
    const py = ((-this.projVec.y + 1) * 0.5) * this.container.clientHeight;
    host.style.setProperty('--player-x', `${px.toFixed(1)}px`);
    host.style.setProperty('--player-y', `${py.toFixed(1)}px`);
  }

  private loop = (now: number): void => {
    this.rafId = requestAnimationFrame(this.loop);
    const dt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;
    this.elapsed += dt;

    this.stepMovement(dt);
    this.world.update(this.elapsed, dt, this.simSpeed);

    this.emberTimer += dt;
    if (this.emberTimer >= 0.24) {
      this.emberTimer = 0;
      this.particles.emitEmber(0, 0);
    }
    this.particles.update(dt);

    // Atualiza partículas de palha dos golpes de treino
    for (let i = this.trainingStrikeParticles.length - 1; i >= 0; i--) {
      const p = this.trainingStrikeParticles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        this.trainingStrikeParticles.splice(i, 1);
        continue;
      }
      p.vy -= 9.2 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y = Math.max(0.04, p.mesh.position.y + p.vy * dt);
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += dt * 4;
      p.mesh.rotation.y += dt * 4;
      const t = 1 - p.life / p.maxLife;
      p.mesh.scale.setScalar(Math.max(0.05, t * 0.85));
    }

    if (this.clickMarker.visible) {
      this.markerAge += dt;
      const pulse = 0.85 + Math.sin(this.markerAge * 8) * 0.15;
      this.clickMarker.scale.setScalar(pulse);
    }

    const camLerp = 1 - Math.exp(-8 * dt);
    this.cameraTarget.x += (this.playerX - this.cameraTarget.x) * camLerp;
    this.cameraTarget.z += (this.playerZ - this.cameraTarget.z) * camLerp;
    this.updateCameraPosition();
    this.updatePlayerScreenCssVars();

    const hitImpact = this.playerSprite.update(dt, this.camera);
    if (hitImpact && this.isWorkingActive && this.targetInteractable) {
      if (this.targetInteractable.kind === 'tree' || this.targetInteractable.kind === 'rock') {
        this.targetInteractable.hitShakeTimer = 0.24;
        this.particles.emitImpact(
          this.targetInteractable.kind,
          this.targetInteractable.x,
          this.targetInteractable.kind === 'tree' ? 0.85 : 0.45,
          this.targetInteractable.z
        );
      }
    }

    this.publishStatus(false);
    this.renderer.render(this.scene, this.camera);
  };

  private stepMovement(dt: number): void {
    // 1. Entrada WASD prioritária
    const inputRight =
      (this.pressedKeys.has('d') ? 1 : 0) - (this.pressedKeys.has('a') ? 1 : 0);
    const inputDown =
      (this.pressedKeys.has('s') ? 1 : 0) - (this.pressedKeys.has('w') ? 1 : 0);

    if (inputRight !== 0 || inputDown !== 0) {
      const { vx, vz } = screenInputToWorldVector(inputRight, inputDown);
      this.moveAndCollide(vx * PLAYER_SPEED * dt, vz * PLAYER_SPEED * dt);
      this.playerSprite.setDirection(worldVectorToDirection8(vx, vz));
      this.playerSprite.setAnimation('walk');
      return;
    }

    // 2. Verifica alcance do objeto alvo clicado
    if (this.targetInteractable) {
      const prop = this.targetInteractable;
      const dx = prop.x - this.playerX;
      const dz = prop.z - this.playerZ;
      const dist = Math.hypot(dx, dz);

      if (dist <= prop.interactRadius) {
        this.moveTarget = null;
        this.clickMarker.visible = false;
        if (dist > 0.05) {
          this.playerSprite.setDirection(worldVectorToDirection8(dx, dz));
        }

        if (this.arrivedTargetId !== prop.id) {
          this.arrivedTargetId = prop.id;
          this.callbacks.onArriveAtInteractable({
            id: prop.id,
            kind: prop.kind,
            label: prop.label,
            resourceItemId: prop.resourceItemId,
          });
        }

        this.playerSprite.setAnimation(this.isWorkingActive ? 'work' : 'idle');
        return;
      }
    }

    // 3. Trabalho ativo sem estar ligado a um alvo específico (ex: crafting na bancada/fogueira)
    if (this.isWorkingActive && !this.moveTarget) {
      this.playerSprite.setAnimation('work');
      return;
    }

    // 4. Caminhada por clique até o destino
    if (this.moveTarget) {
      const dx = this.moveTarget.x - this.playerX;
      const dz = this.moveTarget.z - this.playerZ;
      const dist = Math.hypot(dx, dz);

      if (dist <= 0.14) {
        this.moveTarget = null;
        this.clickMarker.visible = false;
        this.playerSprite.setAnimation('idle');
        return;
      }

      const stepDist = Math.min(dist, PLAYER_SPEED * dt);
      const nx = dx / dist;
      const nz = dz / dist;

      const prevX = this.playerX;
      const prevZ = this.playerZ;
      const resolved = this.moveAndCollide(nx * stepDist, nz * stepDist);

      const moved = Math.hypot(resolved.x - prevX, resolved.z - prevZ);
      if (moved < stepDist * 0.15) {
        this.stuckTimer += dt;
        if (this.stuckTimer > 0.35) {
          this.moveTarget = null;
          this.targetInteractable = null;
          this.arrivedTargetId = null;
          this.clickMarker.visible = false;
          this.playerSprite.setAnimation('idle');
          return;
        }
      } else {
        this.stuckTimer = 0;
      }

      this.playerSprite.setDirection(worldVectorToDirection8(nx, nz));
      this.playerSprite.setAnimation('walk');
      return;
    }

    // 5. Parado
    this.playerSprite.setAnimation('idle');
  }

  private moveAndCollide(dx: number, dz: number): { x: number; z: number } {
    const resolved = resolveCircleCollisions(
      this.playerX + dx,
      this.playerZ + dz,
      this.world.colliders
    );
    this.playerX = resolved.x;
    this.playerZ = resolved.z;
    this.playerSprite.root.position.set(this.playerX, 0, this.playerZ);
    return { x: resolved.x, z: resolved.z };
  }

  private publishStatus(force: boolean): void {
    const equip = this.playerSprite.getEquipment();
    const anim = this.playerSprite.getAnimation();
    const dir = this.playerSprite.getDirection();
    const label = this.targetInteractable?.label ?? null;

    const key = `${anim}|${dir}|${label ?? ''}|${equip.cape}|${equip.armor}|${equip.head}|${equip.offhand}|${equip.mainhand}`;
    if (!force && key === this.lastPublishedStatusKey) return;
    this.lastPublishedStatusKey = key;

    this.callbacks.onStatusChange({
      animation: anim,
      direction: dir,
      targetLabel: label,
      equipment: equip,
    });
  }

  public dispose(): void {
    cancelAnimationFrame(this.rafId);
    this.unbindEvents();
    this.playerSprite.dispose();
    this.particles.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
