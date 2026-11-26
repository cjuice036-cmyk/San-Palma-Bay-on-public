import * as THREE from 'three';
import { ParticleSystem } from './types';

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
  grow: number;
  active: boolean;
}

export class PooledParticles implements ParticleSystem {
  public readonly group = new THREE.Group();
  private pool: Particle[] = [];
  private maxActive: number;
  private sharedGeo: THREE.IcosahedronGeometry;
  private splashMat: THREE.MeshStandardMaterial;
  private smokeMat: THREE.MeshStandardMaterial;
  private sparkMat: THREE.MeshBasicMaterial;
  private bloodMat: THREE.MeshStandardMaterial;

  constructor(maxParticles = 140) {
    this.maxActive = maxParticles;
    this.sharedGeo = new THREE.IcosahedronGeometry(0.18, 0);
    this.splashMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      roughness: 0.2,
      transparent: true,
      opacity: 0.78,
    });
    this.smokeMat = new THREE.MeshStandardMaterial({
      color: 0xd1d5db,
      roughness: 0.95,
      transparent: true,
      opacity: 0.52,
    });
    this.sparkMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
    });
    this.bloodMat = new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      roughness: 0.28,
      metalness: 0.06,
    });

    for (let i = 0; i < maxParticles; i++) {
      const mesh = new THREE.Mesh(this.sharedGeo, this.smokeMat);
      mesh.visible = false;
      this.group.add(mesh);
      this.pool.push({
        mesh,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        gravity: 0,
        grow: 1,
        active: false,
      });
    }
  }

  public setMaxActive(limit: number): void {
    this.maxActive = Math.max(16, Math.min(this.pool.length, limit));
  }

  private alloc(): Particle | null {
    for (let i = 0; i < this.maxActive; i++) {
      if (!this.pool[i].active) return this.pool[i];
    }
    return null;
  }

  public spawnSplash(pos: THREE.Vector3, intensity: number): void {
    const count = Math.min(12, Math.max(3, Math.round(intensity * 5)));
    for (let i = 0; i < count; i++) {
      const p = this.alloc();
      if (!p) break;
      const angle = Math.random() * Math.PI * 2;
      const spd = (1.2 + Math.random() * 2.8) * Math.min(2.2, intensity);
      p.active = true;
      p.life = 0;
      p.maxLife = 0.45 + Math.random() * 0.35;
      p.gravity = -15;
      p.grow = 1.6;
      p.mesh.material = this.splashMat;
      p.mesh.position.set(
        pos.x + (Math.random() - 0.5) * 0.6,
        pos.y + 0.15,
        pos.z + (Math.random() - 0.5) * 0.6,
      );
      p.mesh.scale.setScalar(0.5 + Math.random() * 0.6);
      p.mesh.visible = true;
      p.vel.set(
        Math.cos(angle) * spd,
        2.5 + Math.random() * 3.5 * Math.min(1.8, intensity),
        Math.sin(angle) * spd,
      );
    }
  }

  public spawnSmoke(pos: THREE.Vector3, vel: THREE.Vector3): void {
    const p = this.alloc();
    if (!p) return;
    p.active = true;
    p.life = 0;
    p.maxLife = 0.55 + Math.random() * 0.35;
    p.gravity = 0.4;
    p.grow = 2.8;
    p.mesh.material = this.smokeMat;
    p.mesh.position.copy(pos);
    p.mesh.scale.setScalar(0.8);
    p.mesh.visible = true;
    p.vel.copy(vel);
  }

  public spawnSpark(pos: THREE.Vector3, vel: THREE.Vector3): void {
    for (let i = 0; i < 4; i++) {
      const p = this.alloc();
      if (!p) break;
      p.active = true;
      p.life = 0;
      p.maxLife = 0.25 + Math.random() * 0.18;
      p.gravity = -18;
      p.grow = -1.2;
      p.mesh.material = this.sparkMat;
      p.mesh.position.copy(pos);
      p.mesh.scale.setScalar(0.45);
      p.mesh.visible = true;
      p.vel.set(
        vel.x + (Math.random() - 0.5) * 6,
        vel.y + Math.random() * 4,
        vel.z + (Math.random() - 0.5) * 6,
      );
    }
  }

  public spawnBlood(pos: THREE.Vector3, dir: THREE.Vector3, intensity = 1): void {
    const count = Math.min(16, Math.max(3, Math.round(intensity * 8)));
    for (let i = 0; i < count; i++) {
      const p = this.alloc();
      if (!p) break;
      p.active = true;
      p.life = 0;
      p.maxLife = 0.36 + Math.random() * 0.34;
      p.gravity = -16.5;
      p.grow = -0.8;
      p.mesh.material = this.bloodMat;
      p.mesh.position.set(
        pos.x + (Math.random() - 0.5) * 0.12,
        pos.y + (Math.random() - 0.5) * 0.12,
        pos.z + (Math.random() - 0.5) * 0.12,
      );
      p.mesh.scale.setScalar(0.28 + Math.random() * 0.36);
      p.mesh.visible = true;
      const spread = 1.6 + intensity * 1.4;
      p.vel.set(
        dir.x * (1.8 + Math.random() * 2.5) + (Math.random() - 0.5) * spread,
        dir.y * 1.6 + 0.8 + Math.random() * 2.3,
        dir.z * (1.8 + Math.random() * 2.5) + (Math.random() - 0.5) * spread,
      );
    }
  }

  public update(dt: number): void {
    for (let i = 0; i < this.pool.length; i++) {
      const p = this.pool[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vel.y += p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      const t = p.life / p.maxLife;
      const scale = Math.max(0.05, (1 - t * 0.4) * (1 + t * p.grow));
      p.mesh.scale.setScalar(scale);
    }
  }

  public dispose(): void {
    this.sharedGeo.dispose();
    this.splashMat.dispose();
    this.smokeMat.dispose();
    this.sparkMat.dispose();
    this.bloodMat.dispose();
  }
}
