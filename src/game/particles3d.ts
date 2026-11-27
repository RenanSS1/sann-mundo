/**
 * Sistema leve de partículas 3D para lascas de madeira, estilhaços de pedra,
 * folhas de coleta no chão e brasas suaves da fogueira central.
 */

import * as THREE from 'three';

interface ParticleItem {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  gravity: number;
  rotSpeed: number;
}

export type ImpactParticleKind = 'tree' | 'rock' | 'ground_node';

export class ParticleSystem3D {
  public readonly group: THREE.Group;
  private readonly particles: ParticleItem[] = [];
  private readonly chipGeo: THREE.BoxGeometry;
  private readonly woodMat: THREE.MeshStandardMaterial;
  private readonly stoneMat: THREE.MeshStandardMaterial;
  private readonly leafMat: THREE.MeshStandardMaterial;
  private readonly emberMat: THREE.MeshBasicMaterial;

  constructor() {
    this.group = new THREE.Group();
    this.chipGeo = new THREE.BoxGeometry(0.11, 0.08, 0.11);
    this.woodMat = new THREE.MeshStandardMaterial({
      color: 0xc89a64,
      roughness: 0.9,
      flatShading: true,
    });
    this.stoneMat = new THREE.MeshStandardMaterial({
      color: 0x9aa3ab,
      roughness: 0.95,
      flatShading: true,
    });
    this.leafMat = new THREE.MeshStandardMaterial({
      color: 0x7fd163,
      roughness: 0.85,
      flatShading: true,
    });
    this.emberMat = new THREE.MeshBasicMaterial({
      color: 0xffa33b,
      transparent: true,
      opacity: 0.9,
    });
  }

  /** Emite partículas no ponto de impacto conforme tipo de recurso */
  public emitImpact(kind: ImpactParticleKind, x: number, y: number, z: number): void {
    const mat =
      kind === 'tree'
        ? this.woodMat
        : kind === 'rock'
          ? this.stoneMat
          : this.leafMat;
    const count = kind === 'ground_node' ? 6 : 8;

    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const speed = 1.1 + Math.random() * 1.4;
      const mesh = new THREE.Mesh(this.chipGeo, mat);
      mesh.position.set(
        x + (Math.random() - 0.5) * 0.28,
        y + Math.random() * 0.22,
        z + (Math.random() - 0.5) * 0.28
      );
      const scale = 0.65 + Math.random() * 0.65;
      mesh.scale.set(scale, scale, scale);
      this.group.add(mesh);

      this.particles.push({
        mesh,
        vx: Math.cos(angle) * speed,
        vy: 1.9 + Math.random() * 1.6,
        vz: Math.sin(angle) * speed,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.22,
        gravity: 9.2,
        rotSpeed: (Math.random() - 0.5) * 10,
      });
    }
  }

  /** Emite uma brasa leve subindo da fogueira central */
  public emitEmber(x: number, z: number): void {
    const mesh = new THREE.Mesh(this.chipGeo, this.emberMat);
    mesh.position.set(
      x + (Math.random() - 0.5) * 0.35,
      0.35,
      z + (Math.random() - 0.5) * 0.35
    );
    mesh.scale.set(0.55, 0.55, 0.55);
    this.group.add(mesh);

    this.particles.push({
      mesh,
      vx: (Math.random() - 0.5) * 0.35,
      vy: 0.9 + Math.random() * 0.6,
      vz: (Math.random() - 0.5) * 0.35,
      life: 0,
      maxLife: 0.8 + Math.random() * 0.5,
      gravity: -0.2,
      rotSpeed: 2,
    });
  }

  public update(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.group.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }

      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y = Math.max(0.04, p.mesh.position.y + p.vy * dt);
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += p.rotSpeed * dt;
      p.mesh.rotation.y += p.rotSpeed * dt;

      const t = 1 - p.life / p.maxLife;
      p.mesh.scale.setScalar(Math.max(0.05, t * 0.85));
    }
  }

  public dispose(): void {
    for (const p of this.particles) {
      this.group.remove(p.mesh);
    }
    this.particles.length = 0;
    this.chipGeo.dispose();
    this.woodMat.dispose();
    this.stoneMat.dispose();
    this.leafMat.dispose();
    this.emberMat.dispose();
  }
}
