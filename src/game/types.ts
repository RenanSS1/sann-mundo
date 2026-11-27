/**
 * Tipos compartilhados da cena 3D e do estado de interação da Clareira Inicial (Fase 2).
 */

import type * as THREE from 'three';
import type { AnimationName, Direction8, EquipmentState } from '../sprites/paperDollTypes';

export type PropKind =
  | 'campfire'
  | 'tree'
  | 'rock'
  | 'workbench'
  | 'border'
  | 'ground_node'
  | 'training_dummy';

export type InteractableKind =
  | 'tree'
  | 'rock'
  | 'ground_node'
  | 'workbench'
  | 'campfire'
  | 'training_dummy';

export interface CircleCollider {
  id: string;
  kind: PropKind;
  x: number;
  z: number;
  radius: number;
}

export interface InteractableProp {
  id: string;
  kind: InteractableKind;
  label: string;
  /** ID do item produzido ao coletar (para árvore, rocha e nós no chão) */
  resourceItemId?: string;
  x: number;
  z: number;
  colliderRadius: number;
  interactRadius: number;
  meshGroup: THREE.Group;
  hitShakeTimer: number;
  /** Controle de respawn suave para nós de coleta no chão */
  respawnTimer: number;
  respawnDuration: number;
}

export interface PlayerHudStatus {
  animation: AnimationName;
  direction: Direction8;
  targetLabel: string | null;
  equipment: EquipmentState;
}
