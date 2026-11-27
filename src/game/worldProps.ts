/**
 * Montagem da "Clareira Inicial" em 3D low-poly com texturas pixel art (NearestFilter):
 * - Chão 24x24 com grama e trilha de terra
 * - 1 fogueira central interativa (Alquimia & Culinária)
 * - 1 bancada primitiva interativa (Trabalho Lítico, Carpintaria & Reparo)
 * - 3 árvores jovens cortáveis (rendem Tora de Madeira Jovem com Machado)
 * - 2 afloramentos rochosos mineráveis (rendem Bloco de Pedra com Picareta)
 * - Nós de coleta no chão espalhados pela clareira (com respawns suaves):
 *   Pedra Bruta, Graveto Longo, Graveto Seco, Fibra Vegetal e Erva Silvestre
 */

import * as THREE from 'three';
import type { WorldTileTextures } from './textureLoader';
import type { CircleCollider, InteractableProp } from './types';

export interface ClearingWorld {
  root: THREE.Group;
  groundMesh: THREE.Mesh;
  colliders: CircleCollider[];
  interactables: InteractableProp[];
  campfireLight: THREE.PointLight;
  update: (elapsed: number, dt: number, simSpeed?: number) => void;
  triggerNodeRespawn: (id: string) => void;
}

/** Marca recursivamente toda uma subárvore de meshes com o ID do objeto interativo */
function tagInteractable(group: THREE.Group, id: string): void {
  group.traverse((obj) => {
    obj.userData.interactableId = id;
  });
}

/** Cria uma árvore jovem low-poly cortável */
function createYoungTree(
  id: string,
  x: number,
  z: number,
  scale: number,
  textures: WorldTileTextures
): { prop: InteractableProp; collider: CircleCollider } {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const trunkMat = new THREE.MeshStandardMaterial({
    map: textures.bark,
    roughness: 0.92,
  });
  const leavesMat = new THREE.MeshStandardMaterial({
    map: textures.leaves,
    roughness: 0.85,
  });

  const trunkGeo = new THREE.CylinderGeometry(0.18 * scale, 0.28 * scale, 1.35 * scale, 7);
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.position.y = 0.675 * scale;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  group.add(trunk);

  const lowerCrown = new THREE.Mesh(new THREE.ConeGeometry(1.05 * scale, 1.45 * scale, 7), leavesMat);
  lowerCrown.position.y = 1.65 * scale;
  lowerCrown.castShadow = true;
  group.add(lowerCrown);

  const upperCrown = new THREE.Mesh(new THREE.ConeGeometry(0.76 * scale, 1.15 * scale, 7), leavesMat);
  upperCrown.position.y = 2.38 * scale;
  upperCrown.rotation.y = 0.4;
  upperCrown.castShadow = true;
  group.add(upperCrown);

  const rootShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.72 * scale, 14),
    new THREE.MeshBasicMaterial({
      color: 0x1a2614,
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
    })
  );
  rootShadow.rotation.x = -Math.PI / 2;
  rootShadow.position.y = 0.015;
  group.add(rootShadow);

  tagInteractable(group, id);

  const colliderRadius = 0.62 * scale;
  return {
    prop: {
      id,
      kind: 'tree',
      label: 'Árvore Jovem',
      resourceItemId: 'young_log',
      x,
      z,
      colliderRadius,
      interactRadius: colliderRadius + 0.82,
      meshGroup: group,
      hitShakeTimer: 0,
      respawnTimer: 0,
      respawnDuration: 0,
    },
    collider: {
      id,
      kind: 'tree',
      x,
      z,
      radius: colliderRadius,
    },
  };
}

/** Cria um afloramento rochoso low-poly minerável */
function createRockOutcrop(
  id: string,
  x: number,
  z: number,
  rotationY: number,
  textures: WorldTileTextures
): { prop: InteractableProp; collider: CircleCollider } {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = rotationY;

  const rockMat = new THREE.MeshStandardMaterial({
    map: textures.stone,
    roughness: 0.94,
    flatShading: true,
  });
  const oreMat = new THREE.MeshStandardMaterial({
    color: 0x76b7c9,
    emissive: 0x1b3a44,
    roughness: 0.45,
    flatShading: true,
  });

  const mainRock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.72, 0), rockMat);
  mainRock.position.set(0, 0.42, 0);
  mainRock.scale.set(1.15, 0.85, 0.95);
  mainRock.castShadow = true;
  mainRock.receiveShadow = true;
  group.add(mainRock);

  const sideRock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 0), rockMat);
  sideRock.position.set(0.5, 0.26, 0.24);
  sideRock.scale.set(1, 0.78, 1);
  sideRock.castShadow = true;
  group.add(sideRock);

  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), oreMat);
  crystal.position.set(-0.22, 0.84, 0.16);
  crystal.rotation.set(0.3, 0.4, 0.2);
  group.add(crystal);

  tagInteractable(group, id);

  const colliderRadius = 0.86;
  return {
    prop: {
      id,
      kind: 'rock',
      label: 'Afloramento Rochoso',
      resourceItemId: 'stone_block',
      x,
      z,
      colliderRadius,
      interactRadius: colliderRadius + 0.78,
      meshGroup: group,
      hitShakeTimer: 0,
      respawnTimer: 0,
      respawnDuration: 0,
    },
    collider: {
      id,
      kind: 'rock',
      x,
      z,
      radius: colliderRadius,
    },
  };
}

/** Cria a bancada primitiva de madeira (interativa para Crafting e Reparo) */
function createWorkbench(
  x: number,
  z: number,
  textures: WorldTileTextures
): { prop: InteractableProp; collider: CircleCollider } {
  const id = 'workbench-1';
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = -0.35;

  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.wood,
    roughness: 0.88,
  });
  const barkMat = new THREE.MeshStandardMaterial({
    map: textures.bark,
    roughness: 0.92,
  });

  const top = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.14, 0.78), woodMat);
  top.position.y = 0.72;
  top.castShadow = true;
  top.receiveShadow = true;
  group.add(top);

  const legGeo = new THREE.BoxGeometry(0.14, 0.7, 0.14);
  const legOffsets: Array<[number, number]> = [
    [-0.52, -0.26],
    [0.52, -0.26],
    [-0.52, 0.26],
    [0.52, 0.26],
  ];
  for (const [lx, lz] of legOffsets) {
    const leg = new THREE.Mesh(legGeo, barkMat);
    leg.position.set(lx, 0.35, lz);
    leg.castShadow = true;
    group.add(leg);
  }

  const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.08, 0.52), barkMat);
  shelf.position.y = 0.24;
  group.add(shelf);

  const plankProp = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.06, 0.2),
    new THREE.MeshStandardMaterial({ color: 0xc29a68, roughness: 0.85 })
  );
  plankProp.position.set(-0.22, 0.82, 0.05);
  plankProp.rotation.y = 0.25;
  group.add(plankProp);

  // Halo sutil no chão indicando estação utilizável
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.84, 0.95, 24),
    new THREE.MeshBasicMaterial({
      color: 0xe6b86a,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  group.add(ring);

  tagInteractable(group, id);

  const colliderRadius = 0.82;
  return {
    prop: {
      id,
      kind: 'workbench',
      label: 'Bancada Primitiva',
      x,
      z,
      colliderRadius,
      interactRadius: colliderRadius + 0.95,
      meshGroup: group,
      hitShakeTimer: 0,
      respawnTimer: 0,
      respawnDuration: 0,
    },
    collider: {
      id,
      kind: 'workbench',
      x,
      z,
      radius: colliderRadius,
    },
  };
}

/**
 * Cria o Boneco de Treino (Boneco de Palha) — alvo de perícias de arma.
 * Visual pixel art em low-poly, com colisão leve. Posicionado perto da bancada.
 */
function createTrainingDummy(
  id: string,
  x: number,
  z: number
): { prop: InteractableProp; collider: CircleCollider } {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const strawMat = new THREE.MeshStandardMaterial({
    color: 0xe8c06a,
    roughness: 0.95,
    flatShading: true,
  });
  const ropeMat = new THREE.MeshStandardMaterial({
    color: 0x8b5a2b,
    roughness: 0.9,
    flatShading: true,
  });
  const burlapMat = new THREE.MeshStandardMaterial({
    color: 0xa68a64,
    roughness: 0.92,
    flatShading: true,
  });

  // Cabeça (bola de palha)
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 8), strawMat);
  head.position.set(0, 1.42, 0);
  head.castShadow = true;
  head.receiveShadow = true;
  group.add(head);

  // Olhos simples (pixel art)
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x3b2a1a });
  const leftEye = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.04), eyeMat);
  leftEye.position.set(-0.08, 1.44, 0.23);
  group.add(leftEye);
  const rightEye = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.04), eyeMat);
  rightEye.position.set(0.08, 1.44, 0.23);
  group.add(rightEye);

  // Corpo de palha (cilindro alongado)
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.95, 8), strawMat);
  body.position.set(0, 0.95, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Braços de palha cruzados
  const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.5, 6), strawMat);
  leftArm.position.set(-0.42, 0.95, 0);
  leftArm.rotation.z = 0.35;
  leftArm.castShadow = true;
  group.add(leftArm);
  const rightArm = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.5, 6), strawMat);
  rightArm.position.set(0.42, 0.95, 0);
  rightArm.rotation.z = -0.35;
  rightArm.castShadow = true;
  group.add(rightArm);

  // Perna de suporte (palo de madeira)
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.5, 6), ropeMat);
  pole.position.set(0, 0.35, 0);
  pole.castShadow = true;
  pole.receiveShadow = true;
  group.add(pole);

  // Cordas de amarração
  const rope1 = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.28, 5), ropeMat);
  rope1.position.set(-0.22, 1.05, 0);
  rope1.rotation.z = 0.4;
  group.add(rope1);
  const rope2 = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.28, 5), ropeMat);
  rope2.position.set(0.22, 1.05, 0);
  rope2.rotation.z = -0.4;
  group.add(rope2);

  // Base de burlap no chão
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.14, 10), burlapMat);
  base.position.y = 0.07;
  base.receiveShadow = true;
  group.add(base);

  // Sombra no chão
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.45, 16),
    new THREE.MeshBasicMaterial({
      color: 0x1a2614,
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  group.add(shadow);

  tagInteractable(group, id);

  const colliderRadius = 0.34;
  return {
    prop: {
      id,
      kind: 'training_dummy',
      label: 'Boneco de Treino',
      x,
      z,
      colliderRadius,
      interactRadius: 0, // será definido dinamicamente conforme a arma equipada
      meshGroup: group,
      hitShakeTimer: 0,
      respawnTimer: 0,
      respawnDuration: 0,
    },
    collider: {
      id,
      kind: 'training_dummy',
      x,
      z,
      radius: colliderRadius,
    },
  };
}

/** Cria a fogueira central com pedras, lenha, chama animada e interação de Alquimia */
function createCampfire(textures: WorldTileTextures): {
  prop: InteractableProp;
  light: THREE.PointLight;
  collider: CircleCollider;
  updateFlame: (elapsed: number) => void;
} {
  const id = 'campfire-center';
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stone,
    roughness: 0.95,
    flatShading: true,
  });
  const logMat = new THREE.MeshStandardMaterial({
    map: textures.bark,
    roughness: 0.92,
  });

  const stoneGeo = new THREE.DodecahedronGeometry(0.18, 0);
  for (let i = 0; i < 8; i++) {
    const angle = (Math.PI * 2 * i) / 8;
    const stone = new THREE.Mesh(stoneGeo, stoneMat);
    stone.position.set(Math.cos(angle) * 0.56, 0.11, Math.sin(angle) * 0.56);
    stone.scale.set(1.1, 0.72, 1);
    stone.rotation.y = angle;
    group.add(stone);
  }

  const logGeo = new THREE.CylinderGeometry(0.08, 0.09, 0.78, 6);
  for (let i = 0; i < 3; i++) {
    const log = new THREE.Mesh(logGeo, logMat);
    log.position.y = 0.14;
    log.rotation.z = Math.PI / 2 - 0.24;
    log.rotation.y = (Math.PI * i) / 3;
    group.add(log);
  }

  const outerFlame = new THREE.Mesh(
    new THREE.ConeGeometry(0.26, 0.62, 5),
    new THREE.MeshBasicMaterial({
      color: 0xff7b29,
      transparent: true,
      opacity: 0.92,
    })
  );
  outerFlame.position.y = 0.42;
  group.add(outerFlame);

  const innerFlame = new THREE.Mesh(
    new THREE.ConeGeometry(0.14, 0.38, 5),
    new THREE.MeshBasicMaterial({
      color: 0xffdf6b,
      transparent: true,
      opacity: 0.96,
    })
  );
  innerFlame.position.y = 0.34;
  group.add(innerFlame);

  const light = new THREE.PointLight(0xff8c38, 3.4, 12, 1.35);
  light.position.set(0, 0.95, 0);
  group.add(light);

  tagInteractable(group, id);

  const updateFlame = (elapsed: number) => {
    const flicker =
      Math.sin(elapsed * 7.5) * 0.12 +
      Math.sin(elapsed * 13.3) * 0.08 +
      Math.cos(elapsed * 4.2) * 0.05;
    light.intensity = 3.3 + flicker * 2.2;
    outerFlame.scale.set(1 + flicker * 0.35, 1 + flicker * 0.6, 1 + flicker * 0.35);
    outerFlame.rotation.y = elapsed * 1.4;
    innerFlame.scale.set(1 - flicker * 0.2, 1 + flicker * 0.8, 1 - flicker * 0.2);
  };

  const colliderRadius = 0.78;
  return {
    prop: {
      id,
      kind: 'campfire',
      label: 'Fogueira',
      x: 0,
      z: 0,
      colliderRadius,
      interactRadius: colliderRadius + 0.95,
      meshGroup: group,
      hitShakeTimer: 0,
      respawnTimer: 0,
      respawnDuration: 0,
    },
    light,
    collider: {
      id,
      kind: 'campfire',
      x: 0,
      z: 0,
      radius: colliderRadius,
    },
    updateFlame,
  };
}

type GroundNodeKind = 'raw_stone' | 'long_stick' | 'dry_twig' | 'plant_fiber' | 'wild_herb';

const GROUND_NODE_LABELS: Record<GroundNodeKind, string> = {
  raw_stone: 'Pedra Bruta',
  long_stick: 'Graveto Longo',
  dry_twig: 'Graveto Seco',
  plant_fiber: 'Fibra Vegetal',
  wild_herb: 'Erva Silvestre',
};

/** Cria um nó de coleta no chão (sem colisor para não travar a caminhada) */
function createGroundNode(
  id: string,
  resourceItemId: GroundNodeKind,
  x: number,
  z: number,
  rotationY: number,
  textures: WorldTileTextures
): InteractableProp {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = rotationY;

  // Base de hitbox invisível amigável ao clique do mouse
  const hitPad = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.42, 0.22, 10),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitPad.position.y = 0.11;
  group.add(hitPad);

  // Anel suave no chão indicando recurso coletável
  const ringColors: Record<GroundNodeKind, number> = {
    raw_stone: 0x9ec7db,
    long_stick: 0xd4a46a,
    dry_twig: 0xc28c55,
    plant_fiber: 0xa0db74,
    wild_herb: 0x74e0a0,
  };
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.28, 0.36, 16),
    new THREE.MeshBasicMaterial({
      color: ringColors[resourceItemId],
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  group.add(ring);

  if (resourceItemId === 'raw_stone') {
    const stoneMat = new THREE.MeshStandardMaterial({
      map: textures.stone,
      roughness: 0.92,
      flatShading: true,
    });
    const p1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.21, 0), stoneMat);
    p1.position.set(-0.04, 0.12, 0.03);
    p1.scale.set(1.15, 0.72, 0.95);
    p1.castShadow = true;
    group.add(p1);

    const p2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), stoneMat);
    p2.position.set(0.16, 0.08, -0.07);
    p2.scale.set(1, 0.65, 1.1);
    p2.castShadow = true;
    group.add(p2);
  } else if (resourceItemId === 'long_stick') {
    const barkMat = new THREE.MeshStandardMaterial({ map: textures.bark, roughness: 0.9 });
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.78, 6), barkMat);
    stick.position.set(0, 0.06, 0);
    stick.rotation.z = Math.PI / 2 - 0.06;
    stick.castShadow = true;
    group.add(stick);

    const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.24, 5), barkMat);
    branch.position.set(0.15, 0.11, 0.06);
    branch.rotation.set(0.4, 0.3, 0.7);
    group.add(branch);
  } else if (resourceItemId === 'dry_twig') {
    const dryMat = new THREE.MeshStandardMaterial({
      color: 0xa67c52,
      roughness: 0.94,
      flatShading: true,
    });
    for (let i = 0; i < 3; i++) {
      const twig = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.034, 0.44, 5), dryMat);
      twig.position.set((i - 1) * 0.06, 0.05 + i * 0.015, (i % 2 === 0 ? 1 : -1) * 0.04);
      twig.rotation.z = Math.PI / 2 - 0.08;
      twig.rotation.y = (i - 1) * 0.45;
      twig.castShadow = true;
      group.add(twig);
    }
  } else if (resourceItemId === 'plant_fiber') {
    const fiberMat = new THREE.MeshStandardMaterial({
      color: 0x8dc257,
      roughness: 0.88,
      flatShading: true,
    });
    for (let i = 0; i < 5; i++) {
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.34, 4), fiberMat);
      const angle = (Math.PI * 2 * i) / 5;
      blade.position.set(Math.cos(angle) * 0.09, 0.14, Math.sin(angle) * 0.09);
      blade.rotation.z = Math.cos(angle) * 0.38;
      blade.rotation.x = Math.sin(angle) * 0.38;
      blade.castShadow = true;
      group.add(blade);
    }
  } else {
    // Erva silvestre com folhagem vibrante e pequenas flores claras
    const herbMat = new THREE.MeshStandardMaterial({
      color: 0x4ca85a,
      roughness: 0.82,
      flatShading: true,
    });
    const flowerMat = new THREE.MeshStandardMaterial({
      color: 0xfff08a,
      emissive: 0x3b330e,
      roughness: 0.6,
    });
    for (let i = 0; i < 4; i++) {
      const angle = (Math.PI * 2 * i) / 4;
      const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 0), herbMat);
      leaf.position.set(Math.cos(angle) * 0.1, 0.11, Math.sin(angle) * 0.1);
      leaf.scale.set(1.2, 0.7, 0.85);
      leaf.castShadow = true;
      group.add(leaf);
    }
    const bud = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), flowerMat);
    bud.position.set(0, 0.22, 0);
    group.add(bud);
  }

  tagInteractable(group, id);

  return {
    id,
    kind: 'ground_node',
    label: GROUND_NODE_LABELS[resourceItemId],
    resourceItemId,
    x,
    z,
    colliderRadius: 0,
    interactRadius: 0.92,
    meshGroup: group,
    hitShakeTimer: 0,
    respawnTimer: 0,
    respawnDuration: 6.0, // 6s suave em 1x (0.2s em 30x)
  };
}

/** Constrói toda a cena da Clareira Inicial */
export function buildClearingWorld(textures: WorldTileTextures): ClearingWorld {
  const root = new THREE.Group();
  const colliders: CircleCollider[] = [];
  const interactables: InteractableProp[] = [];

  // Chão 24x24 com textura pixel art (THREE.NearestFilter)
  const groundGeo = new THREE.PlaneGeometry(24, 24);
  groundGeo.rotateX(-Math.PI / 2);
  const groundMat = new THREE.MeshStandardMaterial({
    map: textures.ground,
    roughness: 0.98,
    metalness: 0,
  });
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.receiveShadow = true;
  root.add(groundMesh);

  // 1 Fogueira central interativa
  const campfire = createCampfire(textures);
  root.add(campfire.prop.meshGroup);
  interactables.push(campfire.prop);
  colliders.push(campfire.collider);

  // 3 Árvores jovens cortáveis
  const treeSpecs: Array<[string, number, number, number]> = [
    ['tree-1', -4.8, -3.4, 1.0],
    ['tree-2', 5.2, -2.8, 1.08],
    ['tree-3', -3.6, 4.5, 0.94],
  ];
  for (const [id, x, z, scale] of treeSpecs) {
    const built = createYoungTree(id, x, z, scale, textures);
    root.add(built.prop.meshGroup);
    interactables.push(built.prop);
    colliders.push(built.collider);
  }

  // 2 Afloramentos rochosos mineráveis
  const rockSpecs: Array<[string, number, number, number]> = [
    ['rock-1', 4.6, 3.8, 0.5],
    ['rock-2', -5.6, 0.9, 2.1],
  ];
  for (const [id, x, z, rot] of rockSpecs) {
    const built = createRockOutcrop(id, x, z, rot, textures);
    root.add(built.prop.meshGroup);
    interactables.push(built.prop);
    colliders.push(built.collider);
  }

  // 1 Bancada primitiva interativa
  const workbench = createWorkbench(2.4, -1.5, textures);
  root.add(workbench.prop.meshGroup);
  interactables.push(workbench.prop);
  colliders.push(workbench.collider);

  // 1 Boneco de Treino perto da bancada primitiva
  const trainingDummy = createTrainingDummy('training-dummy-1', -0.8, -1.6);
  root.add(trainingDummy.prop.meshGroup);
  interactables.push(trainingDummy.prop);
  colliders.push(trainingDummy.collider);

  // Nós coletáveis espalhados no chão da Clareira Inicial (Lv 0)
  const groundSpecs: Array<[string, GroundNodeKind, number, number, number]> = [
    // Pedras Brutas
    ['node-stone-1', 'raw_stone', 2.8, 2.6, 0.4],
    ['node-stone-2', 'raw_stone', -3.2, -1.2, 1.8],
    ['node-stone-3', 'raw_stone', 6.4, 1.2, 2.7],
    // Gravetos Longos
    ['node-stick-1', 'long_stick', -2.6, -4.4, 0.7],
    ['node-stick-2', 'long_stick', 3.4, -4.6, 2.1],
    ['node-stick-3', 'long_stick', -1.8, 5.2, 1.2],
    // Gravetos Secos
    ['node-twig-1', 'dry_twig', -1.4, -2.5, 0.2],
    ['node-twig-2', 'dry_twig', 4.2, -0.4, 1.5],
    ['node-twig-3', 'dry_twig', 1.6, 4.8, 2.9],
    // Fibras Vegetais
    ['node-fiber-1', 'plant_fiber', -4.2, 2.4, 0.5],
    ['node-fiber-2', 'plant_fiber', 1.8, -3.8, 1.1],
    ['node-fiber-3', 'plant_fiber', 5.8, -5.0, 2.4],
    ['node-fiber-4', 'plant_fiber', -6.2, -5.2, 0.9],
    // Ervas Silvestres
    ['node-herb-1', 'wild_herb', -2.0, 2.1, 0.3],
    ['node-herb-2', 'wild_herb', 3.1, 1.4, 1.7],
    ['node-herb-3', 'wild_herb', -0.4, -4.8, 2.3],
    ['node-herb-4', 'wild_herb', 6.6, 5.2, 0.8],
  ];
  for (const [id, kind, gx, gz, rot] of groundSpecs) {
    const node = createGroundNode(id, kind, gx, gz, rot, textures);
    root.add(node.meshGroup);
    interactables.push(node);
  }

  // Arbustos decorativos sutis na borda externa da clareira
  const shrubMat = new THREE.MeshStandardMaterial({
    map: textures.leaves,
    roughness: 0.9,
  });
  const borderPositions: Array<[number, number]> = [
    [-9.4, -8.2],
    [8.8, -8.5],
    [9.2, 8.2],
    [-8.9, 8.6],
    [0.5, -9.8],
    [-9.8, -2.2],
  ];
  for (let i = 0; i < borderPositions.length; i++) {
    const [bx, bz] = borderPositions[i];
    const shrub = new THREE.Mesh(new THREE.DodecahedronGeometry(0.65, 0), shrubMat);
    shrub.position.set(bx, 0.35, bz);
    shrub.scale.set(1.2, 0.85, 1.1);
    root.add(shrub);
    colliders.push({
      id: `border-${i}`,
      kind: 'border',
      x: bx,
      z: bz,
      radius: 0.72,
    });
  }

  const triggerNodeRespawn = (id: string) => {
    const prop = interactables.find((p) => p.id === id);
    if (!prop || prop.kind !== 'ground_node') return;
    prop.respawnTimer = prop.respawnDuration;
    prop.meshGroup.scale.setScalar(0.05);
    prop.meshGroup.visible = false;
  };

  const update = (elapsed: number, dt: number, simSpeed = 1) => {
    campfire.updateFlame(elapsed);

    for (const prop of interactables) {
      // Respawn suave dos nós coletados no chão
      if (prop.kind === 'ground_node' && prop.respawnTimer > 0) {
        prop.respawnTimer = Math.max(0, prop.respawnTimer - dt * simSpeed);
        if (prop.respawnTimer === 0) {
          prop.meshGroup.visible = true;
          prop.meshGroup.scale.setScalar(1);
        } else if (prop.respawnTimer < 0.9) {
          // Brota suavemente nos últimos 0.9s
          prop.meshGroup.visible = true;
          const progress = 1 - prop.respawnTimer / 0.9;
          const easeOut = 1 - Math.pow(1 - progress, 3);
          prop.meshGroup.scale.setScalar(Math.max(0.08, easeOut));
        }
      }

      // Vibração leve (hit shake) nas árvores/rochas golpeadas
      if (prop.hitShakeTimer > 0) {
        prop.hitShakeTimer = Math.max(0, prop.hitShakeTimer - dt);
        const amp = prop.hitShakeTimer * 0.16;
        prop.meshGroup.rotation.z = Math.sin(elapsed * 48) * amp;
      } else {
        prop.meshGroup.rotation.z = 0;
      }
    }
  };

  return {
    root,
    groundMesh,
    colliders,
    interactables,
    campfireLight: campfire.light,
    update,
    triggerNodeRespawn,
  };
}
