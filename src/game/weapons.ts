import * as THREE from 'three';
import { WeaponCategory, WeaponId } from './types';

export type WeaponHoldMode = 'none' | 'melee' | 'oneHand' | 'twoHand';

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  shortName: string;
  category: WeaponCategory;
  holdMode: WeaponHoldMode;
  automatic: boolean;
  fireInterval: number; // seconds between shots
  damage: number;
  pellets: number;
  range: number;
  spread: number;
  knockback: number;
  clipSize: number;
  startReserve: number;
  reloadTime: number;
  infiniteAmmo: boolean;
  muzzleLocalZ: number;
  muzzleLocalY: number;
  damageStat: number;
  fireRateStat: number;
  rangeStat: number;
}

export const WEAPON_ORDER: WeaponId[] = [
  'fists',
  'bat',
  'pistol',
  'smg',
  'shotgun',
  'rifle',
  'minigun',
];

export const WEAPON_SPECS: Record<WeaponId, WeaponSpec> = {
  fists: {
    id: 'fists',
    name: 'Unarmed Fists',
    shortName: 'Fists',
    category: 'melee',
    holdMode: 'none',
    automatic: false,
    fireInterval: 0.3,
    damage: 25,
    pellets: 1,
    range: 2.0,
    spread: 0,
    knockback: 7.8,
    clipSize: 0,
    startReserve: 0,
    reloadTime: 0,
    infiniteAmmo: true,
    muzzleLocalZ: 0.2,
    muzzleLocalY: 0,
    damageStat: 28,
    fireRateStat: 72,
    rangeStat: 10,
  },
  bat: {
    id: 'bat',
    name: 'Aluminum Bat',
    shortName: 'Bat',
    category: 'melee',
    holdMode: 'melee',
    automatic: false,
    fireInterval: 0.42,
    damage: 48,
    pellets: 1,
    range: 2.65,
    spread: 0,
    knockback: 12.8,
    clipSize: 0,
    startReserve: 0,
    reloadTime: 0,
    infiniteAmmo: true,
    muzzleLocalZ: 0.55,
    muzzleLocalY: 0.02,
    damageStat: 62,
    fireRateStat: 48,
    rangeStat: 16,
  },
  pistol: {
    id: 'pistol',
    name: '9mm Tactical',
    shortName: '9mm Pistol',
    category: 'handgun',
    holdMode: 'oneHand',
    automatic: false,
    fireInterval: 0.21,
    damage: 38,
    pellets: 1,
    range: 92,
    spread: 0.012,
    knockback: 6.4,
    clipSize: 12,
    startReserve: 144,
    reloadTime: 1.05,
    infiniteAmmo: false,
    muzzleLocalZ: 0.25,
    muzzleLocalY: 0.045,
    damageStat: 56,
    fireRateStat: 64,
    rangeStat: 62,
  },
  smg: {
    id: 'smg',
    name: 'Micro SMG',
    shortName: 'Micro SMG',
    category: 'smg',
    holdMode: 'twoHand',
    automatic: true,
    fireInterval: 0.088,
    damage: 22,
    pellets: 1,
    range: 68,
    spread: 0.032,
    knockback: 4.5,
    clipSize: 30,
    startReserve: 240,
    reloadTime: 1.25,
    infiniteAmmo: false,
    muzzleLocalZ: 0.34,
    muzzleLocalY: 0.048,
    damageStat: 44,
    fireRateStat: 96,
    rangeStat: 52,
  },
  shotgun: {
    id: 'shotgun',
    name: 'Pump Shotgun',
    shortName: 'Shotgun',
    category: 'shotgun',
    holdMode: 'twoHand',
    automatic: false,
    fireInterval: 0.72,
    damage: 24,
    pellets: 7,
    range: 46,
    spread: 0.082,
    knockback: 14.5,
    clipSize: 8,
    startReserve: 48,
    reloadTime: 1.5,
    infiniteAmmo: false,
    muzzleLocalZ: 0.68,
    muzzleLocalY: 0.046,
    damageStat: 96,
    fireRateStat: 28,
    rangeStat: 36,
  },
  rifle: {
    id: 'rifle',
    name: 'Carbine M4',
    shortName: 'Carbine',
    category: 'rifle',
    holdMode: 'twoHand',
    automatic: true,
    fireInterval: 0.112,
    damage: 32,
    pellets: 1,
    range: 135,
    spread: 0.014,
    knockback: 7.8,
    clipSize: 30,
    startReserve: 210,
    reloadTime: 1.4,
    infiniteAmmo: false,
    muzzleLocalZ: 0.7,
    muzzleLocalY: 0.05,
    damageStat: 76,
    fireRateStat: 84,
    rangeStat: 94,
  },
  minigun: {
    id: 'minigun',
    name: 'M134 Minigun',
    shortName: 'Minigun',
    category: 'heavy',
    holdMode: 'twoHand',
    automatic: true,
    fireInterval: 0.062,
    damage: 34,
    pellets: 1,
    range: 145,
    spread: 0.022,
    knockback: 9.2,
    clipSize: 200,
    startReserve: 800,
    reloadTime: 1.85,
    infiniteAmmo: false,
    muzzleLocalZ: 0.96,
    muzzleLocalY: 0.04,
    damageStat: 92,
    fireRateStat: 100,
    rangeStat: 90,
  },
};

export class WeaponRigAttachment {
  public readonly root = new THREE.Group();
  private models: Partial<Record<WeaponId, THREE.Group>> = {};
  private minigunBarrels: THREE.Group | null = null;
  private minigunSpinVel = 0;
  private muzzleFlash = new THREE.Group();
  private muzzleTimer = 0;
  private currentId: WeaponId = 'fists';
  private disposables: { dispose: () => void }[] = [];

  constructor() {
    const steelDark = new THREE.MeshStandardMaterial({
      color: 0x1e242c,
      roughness: 0.34,
      metalness: 0.85,
    });
    const gunMetal = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.28,
      metalness: 0.88,
    });
    const polymerMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.78,
      metalness: 0.12,
    });
    const alloyMat = new THREE.MeshStandardMaterial({
      color: 0xd1d5db,
      roughness: 0.24,
      metalness: 0.92,
    });
    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x6b3a1e,
      roughness: 0.68,
      metalness: 0.05,
    });
    const gripTapeMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.92,
      metalness: 0.04,
    });
    const opticLensMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0x991b1b,
      emissiveIntensity: 0.9,
      roughness: 0.15,
      metalness: 0.6,
    });
    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const flashCoreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.disposables.push(
      steelDark,
      gunMetal,
      polymerMat,
      alloyMat,
      woodMat,
      gripTapeMat,
      opticLensMat,
      flashMat,
      flashCoreMat,
    );

    const addPart = (
      parent: THREE.Group,
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      x: number,
      y: number,
      z: number,
      rx = 0,
      ry = 0,
      rz = 0,
    ): THREE.Mesh => {
      this.disposables.push(geo);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      mesh.rotation.set(rx, ry, rz);
      mesh.castShadow = false;
      parent.add(mesh);
      return mesh;
    };

    // 1. Aluminum Baseball Bat (points forward along +Z from hand grip)
    const batGroup = new THREE.Group();
    addPart(batGroup, new THREE.CylinderGeometry(0.017, 0.019, 0.22, 10), gripTapeMat, 0, 0, 0.04, Math.PI * 0.5);
    addPart(batGroup, new THREE.CylinderGeometry(0.023, 0.017, 0.18, 10), alloyMat, 0, 0, 0.24, Math.PI * 0.5);
    addPart(batGroup, new THREE.CylinderGeometry(0.034, 0.023, 0.34, 12), alloyMat, 0, 0, 0.49, Math.PI * 0.5);
    addPart(batGroup, new THREE.SphereGeometry(0.034, 10, 8), alloyMat, 0, 0, 0.66);
    addPart(batGroup, new THREE.CylinderGeometry(0.024, 0.024, 0.015, 10), polymerMat, 0, 0, -0.075, Math.PI * 0.5);
    batGroup.visible = false;
    this.root.add(batGroup);
    this.models.bat = batGroup;

    // 2. 9mm Tactical Pistol
    const pistolGroup = new THREE.Group();
    addPart(pistolGroup, new THREE.BoxGeometry(0.028, 0.105, 0.042), polymerMat, 0, -0.03, -0.01, -0.22);
    addPart(pistolGroup, new THREE.BoxGeometry(0.03, 0.026, 0.185), polymerMat, 0, 0.022, 0.065);
    addPart(pistolGroup, new THREE.BoxGeometry(0.032, 0.034, 0.205), gunMetal, 0, 0.048, 0.072);
    addPart(pistolGroup, new THREE.CylinderGeometry(0.009, 0.009, 0.05, 8), steelDark, 0, 0.045, 0.185, Math.PI * 0.5);
    addPart(pistolGroup, new THREE.BoxGeometry(0.01, 0.01, 0.016), alloyMat, 0, 0.068, 0.155);
    addPart(pistolGroup, new THREE.BoxGeometry(0.018, 0.024, 0.045), polymerMat, 0, 0.0, 0.042);
    pistolGroup.visible = false;
    this.root.add(pistolGroup);
    this.models.pistol = pistolGroup;

    // 3. Micro SMG
    const smgGroup = new THREE.Group();
    addPart(smgGroup, new THREE.BoxGeometry(0.03, 0.105, 0.042), polymerMat, 0, -0.032, -0.01, -0.18);
    addPart(smgGroup, new THREE.BoxGeometry(0.044, 0.068, 0.23), steelDark, 0, 0.038, 0.065);
    addPart(smgGroup, new THREE.BoxGeometry(0.024, 0.16, 0.032), gunMetal, 0, -0.045, 0.105, 0.08); // Extended stick mag
    addPart(smgGroup, new THREE.CylinderGeometry(0.014, 0.014, 0.14, 8), steelDark, 0, 0.045, 0.24, Math.PI * 0.5);
    addPart(smgGroup, new THREE.BoxGeometry(0.038, 0.042, 0.11), polymerMat, 0, 0.036, 0.18); // Foregrip shroud
    addPart(smgGroup, new THREE.BoxGeometry(0.022, 0.024, 0.12), gunMetal, 0, 0.048, -0.09); // Folding stock
    smgGroup.visible = false;
    this.root.add(smgGroup);
    this.models.smg = smgGroup;

    // 4. Pump-Action Shotgun
    const shotgunGroup = new THREE.Group();
    addPart(shotgunGroup, new THREE.BoxGeometry(0.034, 0.085, 0.24), woodMat, 0, -0.005, -0.12, 0.14); // Stock
    addPart(shotgunGroup, new THREE.BoxGeometry(0.044, 0.062, 0.22), steelDark, 0, 0.034, 0.08); // Receiver
    addPart(shotgunGroup, new THREE.CylinderGeometry(0.013, 0.013, 0.48, 8), gunMetal, 0, 0.048, 0.42, Math.PI * 0.5); // Long barrel
    addPart(shotgunGroup, new THREE.CylinderGeometry(0.011, 0.011, 0.4, 8), steelDark, 0, 0.022, 0.38, Math.PI * 0.5); // Tube mag
    addPart(shotgunGroup, new THREE.BoxGeometry(0.04, 0.044, 0.17), woodMat, 0, 0.018, 0.34); // Pump forend
    shotgunGroup.visible = false;
    this.root.add(shotgunGroup);
    this.models.shotgun = shotgunGroup;

    // 5. Carbine M4 Rifle
    const rifleGroup = new THREE.Group();
    addPart(rifleGroup, new THREE.BoxGeometry(0.034, 0.088, 0.22), polymerMat, 0, 0.022, -0.14); // Buttstock
    addPart(rifleGroup, new THREE.BoxGeometry(0.03, 0.098, 0.038), polymerMat, 0, -0.028, -0.005, -0.24); // Pistol grip
    addPart(rifleGroup, new THREE.BoxGeometry(0.044, 0.068, 0.25), steelDark, 0, 0.038, 0.085); // Receiver
    addPart(rifleGroup, new THREE.BoxGeometry(0.024, 0.145, 0.056), gunMetal, 0, -0.05, 0.135, 0.22); // Curved mag
    addPart(rifleGroup, new THREE.BoxGeometry(0.04, 0.048, 0.24), polymerMat, 0, 0.042, 0.32); // Rail handguard
    addPart(rifleGroup, new THREE.CylinderGeometry(0.011, 0.011, 0.24, 8), steelDark, 0, 0.046, 0.55, Math.PI * 0.5); // Barrel
    addPart(rifleGroup, new THREE.CylinderGeometry(0.015, 0.015, 0.045, 8), gunMetal, 0, 0.046, 0.67, Math.PI * 0.5); // Flash hider
    addPart(rifleGroup, new THREE.BoxGeometry(0.026, 0.028, 0.065), steelDark, 0, 0.086, 0.09); // Red dot optic
    addPart(rifleGroup, new THREE.BoxGeometry(0.018, 0.016, 0.01), opticLensMat, 0, 0.086, 0.123);
    rifleGroup.visible = false;
    this.root.add(rifleGroup);
    this.models.rifle = rifleGroup;

    // 6. M134 Handheld Rotary Minigun (6 spinning barrels, ammo drum, top carry handle)
    const minigunGroup = new THREE.Group();
    addPart(minigunGroup, new THREE.BoxGeometry(0.11, 0.13, 0.34), steelDark, 0, 0.03, 0.02); // Main electric motor housing
    addPart(minigunGroup, new THREE.BoxGeometry(0.08, 0.09, 0.14), polymerMat, 0, 0.11, 0.11); // Top chainsaw handle mount
    addPart(minigunGroup, new THREE.CylinderGeometry(0.016, 0.016, 0.12, 8), polymerMat, 0, 0.155, 0.11, 0, 0, Math.PI * 0.5); // Top cross grip
    addPart(minigunGroup, new THREE.BoxGeometry(0.036, 0.11, 0.05), gripTapeMat, 0, -0.04, -0.08, -0.2); // Rear trigger grip
    addPart(minigunGroup, new THREE.CylinderGeometry(0.085, 0.085, 0.14, 12), gunMetal, -0.09, -0.03, 0.05, 0, 0, Math.PI * 0.5); // Side ammo drum

    const barrelRotor = new THREE.Group();
    barrelRotor.position.set(0, 0.04, 0.2);
    const mgBarrelGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.72, 6);
    mgBarrelGeo.rotateX(Math.PI * 0.5);
    this.disposables.push(mgBarrelGeo);
    for (let bi = 0; bi < 6; bi++) {
      const ang = (bi / 6) * Math.PI * 2;
      const bMesh = new THREE.Mesh(mgBarrelGeo, gunMetal);
      bMesh.position.set(Math.cos(ang) * 0.036, Math.sin(ang) * 0.036, 0.38);
      barrelRotor.add(bMesh);
    }
    addPart(barrelRotor, new THREE.CylinderGeometry(0.055, 0.055, 0.04, 12), steelDark, 0, 0, 0.25, Math.PI * 0.5);
    addPart(barrelRotor, new THREE.CylinderGeometry(0.054, 0.054, 0.04, 12), steelDark, 0, 0, 0.66, Math.PI * 0.5);
    minigunGroup.add(barrelRotor);
    this.minigunBarrels = barrelRotor;

    minigunGroup.visible = false;
    this.root.add(minigunGroup);
    this.models.minigun = minigunGroup;

    // Muzzle flash star + forward cone
    const coneGeo = new THREE.ConeGeometry(0.06, 0.22, 6);
    const finGeo = new THREE.PlaneGeometry(0.18, 0.18);
    const coreGeo = new THREE.SphereGeometry(0.045, 8, 8);
    this.disposables.push(coneGeo, finGeo, coreGeo);

    const cone = new THREE.Mesh(coneGeo, flashMat);
    cone.rotation.x = Math.PI * 0.5;
    cone.position.z = 0.11;
    const fin1 = new THREE.Mesh(finGeo, flashMat);
    const fin2 = new THREE.Mesh(finGeo, flashMat);
    fin2.rotation.z = Math.PI * 0.5;
    const core = new THREE.Mesh(coreGeo, flashCoreMat);
    this.muzzleFlash.add(cone, fin1, fin2, core);
    this.muzzleFlash.visible = false;
    this.root.add(this.muzzleFlash);
  }

  public setEquipped(id: WeaponId): void {
    this.currentId = id;
    (Object.keys(this.models) as WeaponId[]).forEach((key) => {
      const m = this.models[key];
      if (m) m.visible = key === id;
    });
    const spec = WEAPON_SPECS[id];
    this.muzzleFlash.position.set(0, spec.muzzleLocalY, spec.muzzleLocalZ);
    this.muzzleFlash.visible = false;
    this.muzzleTimer = 0;
  }

  public triggerMuzzleFlash(scale = 1): void {
    this.muzzleTimer = 0.055;
    this.muzzleFlash.visible = true;
    this.muzzleFlash.rotation.z = Math.random() * Math.PI * 2;
    this.muzzleFlash.scale.setScalar(scale * (0.85 + Math.random() * 0.35));
    if (this.currentId === 'minigun') {
      this.minigunSpinVel = 38;
    }
  }

  public getMuzzleWorldPos(out: THREE.Vector3): THREE.Vector3 {
    const spec = WEAPON_SPECS[this.currentId];
    out.set(0, spec.muzzleLocalY, spec.muzzleLocalZ);
    this.root.localToWorld(out);
    return out;
  }

  public update(dt: number): void {
    if (this.muzzleTimer > 0) {
      this.muzzleTimer -= dt;
      if (this.muzzleTimer <= 0) {
        this.muzzleFlash.visible = false;
      }
    }
    if (this.minigunBarrels && this.minigunSpinVel > 0.05) {
      this.minigunBarrels.rotation.z += this.minigunSpinVel * dt;
      this.minigunSpinVel = Math.max(0, this.minigunSpinVel - 42 * dt);
    }
  }

  public dispose(): void {
    for (const d of this.disposables) d.dispose();
  }
}

interface TracerSlot {
  mesh: THREE.Mesh;
  active: boolean;
  age: number;
  life: number;
  start: THREE.Vector3;
  end: THREE.Vector3;
}

const _tracerDir = new THREE.Vector3();
const _tracerUp = new THREE.Vector3(0, 1, 0);
const _tracerQuat = new THREE.Quaternion();

export class TracerPool {
  public readonly group = new THREE.Group();
  private slots: TracerSlot[] = [];
  private sharedGeo: THREE.BufferGeometry;
  private sharedMat: THREE.MeshBasicMaterial;

  constructor(maxTracers = 36) {
    // Cylinder height 1 along Y; we scale Y to bolt length and orient Y along shot dir
    this.sharedGeo = new THREE.CylinderGeometry(0.015, 0.008, 1, 5);
    this.sharedMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    for (let i = 0; i < maxTracers; i++) {
      const mesh = new THREE.Mesh(this.sharedGeo, this.sharedMat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      this.slots.push({
        mesh,
        active: false,
        age: 0,
        life: 0.08,
        start: new THREE.Vector3(),
        end: new THREE.Vector3(),
      });
    }
  }

  public spawn(start: THREE.Vector3, end: THREE.Vector3, thickness = 1): void {
    let slot = this.slots.find((s) => !s.active);
    if (!slot) {
      slot = this.slots[0];
    }
    slot.active = true;
    slot.age = 0;
    const dist = start.distanceTo(end);
    slot.life = THREE.MathUtils.clamp(dist / 260, 0.045, 0.11);
    slot.start.copy(start);
    slot.end.copy(end);

    _tracerDir.subVectors(end, start);
    const len = _tracerDir.length();
    if (len < 0.05) {
      slot.active = false;
      slot.mesh.visible = false;
      return;
    }
    _tracerDir.divideScalar(len);
    _tracerQuat.setFromUnitVectors(_tracerUp, _tracerDir);
    slot.mesh.quaternion.copy(_tracerQuat);
    slot.mesh.scale.set(thickness, Math.min(len, 9), thickness);
    slot.mesh.position.copy(start).addScaledVector(_tracerDir, Math.min(len * 0.5, 4.5));
    slot.mesh.visible = true;
  }

  public update(dt: number): void {
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (!s.active) continue;
      s.age += dt;
      const t = s.age / s.life;
      if (t >= 1) {
        s.active = false;
        s.mesh.visible = false;
        continue;
      }
      _tracerDir.subVectors(s.end, s.start);
      const totalLen = _tracerDir.length();
      if (totalLen < 0.05) {
        s.active = false;
        s.mesh.visible = false;
        continue;
      }
      _tracerDir.divideScalar(totalLen);
      const boltLen = Math.min(totalLen, 7.5) * (1 - t * 0.45);
      const travelDist = THREE.MathUtils.lerp(
        boltLen * 0.5,
        Math.max(boltLen * 0.5, totalLen - boltLen * 0.35),
        t,
      );
      s.mesh.position.copy(s.start).addScaledVector(_tracerDir, travelDist);
      s.mesh.scale.y = Math.max(0.25, boltLen);
    }
  }

  public dispose(): void {
    this.sharedGeo.dispose();
    this.sharedMat.dispose();
  }
}
