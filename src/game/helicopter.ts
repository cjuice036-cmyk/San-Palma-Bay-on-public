import * as THREE from 'three';
import type { HumanoidAppearance } from './humanoid';

export function createArmySoldierAppearance(variant: 0 | 1 = 0): HumanoidAppearance {
  return {
    skinColor: variant === 0 ? 0xc68642 : 0xe0ac69,
    shirtColor: 0x4d5e3a, // Olive-drab army combat uniform
    pantsColor: 0x3b472b,
    shoeColor: 0x1c1917,
    hairColor: 0x1e1b18,
    gender: 'male',
    hairStyle: 'short',
    hasSunglasses: variant === 1,
    hasCap: true,
    capColor: 0x364427,
  };
}

interface GunMountRig {
  pivot: THREE.Group;
  muzzlePoint: THREE.Object3D;
  flashMesh: THREE.Mesh;
  flashTimer: number;
  barrelGroup: THREE.Group;
}

export class ArmyHelicopter {
  public readonly root = new THREE.Group();
  public readonly bodyPivot = new THREE.Group();
  public readonly mainRotor = new THREE.Group();
  public readonly tailRotor = new THREE.Group();

  public readonly pilotSeat = new THREE.Group();
  public readonly armySeat = new THREE.Group();
  public readonly marcSeat = new THREE.Group();
  public readonly miggySeat = new THREE.Group();
  public readonly zachSeat = new THREE.Group();
  public readonly gunnerEyeAnchor = new THREE.Object3D();

  private readonly marcGun: GunMountRig;
  private readonly miggyGun: GunMountRig;
  private readonly strobeLightMesh: THREE.Mesh;
  private readonly strobeMat: THREE.MeshStandardMaterial;

  public pos = new THREE.Vector3();
  public yaw = 0;
  public pitch = 0;
  public roll = 0;
  private rotorSpeed = 28;
  private elapsed = 0;
  private disposables: { dispose: () => void }[] = [];

  constructor(castShadows: boolean, labelText = 'ARMY  ·  SP-08') {
    this.root.add(this.bodyPivot);

    const oliveMat = new THREE.MeshStandardMaterial({
      color: 0x4b5b3b,
      roughness: 0.62,
      metalness: 0.28,
    });
    const darkOliveMat = new THREE.MeshStandardMaterial({
      color: 0x36422a,
      roughness: 0.68,
      metalness: 0.32,
    });
    const gunmetalMat = new THREE.MeshStandardMaterial({
      color: 0x1f2937,
      roughness: 0.36,
      metalness: 0.82,
    });
    const rotorMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.5,
      metalness: 0.65,
    });
    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.14,
      metalness: 0.72,
      transparent: true,
      opacity: 0.62,
    });
    const cabinFloorMat = new THREE.MeshStandardMaterial({
      color: 0x27272a,
      roughness: 0.85,
      metalness: 0.25,
    });
    const bladeTipMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xca8a04,
      emissiveIntensity: 0.35,
      roughness: 0.4,
    });
    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.strobeMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });

    // Olive canvas decal with Army star & tail number
    const stencilCanvas = document.createElement('canvas');
    stencilCanvas.width = 512;
    stencilCanvas.height = 128;
    const sCtx = stencilCanvas.getContext('2d');
    if (sCtx) {
      sCtx.fillStyle = '#4b5b3b';
      sCtx.fillRect(0, 0, 512, 128);
      // Army Star badge
      sCtx.fillStyle = '#e2e8f0';
      sCtx.beginPath();
      const cx = 68;
      const cy = 64;
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 34 : 14;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (i === 0) sCtx.moveTo(px, py);
        else sCtx.lineTo(px, py);
      }
      sCtx.closePath();
      sCtx.fill();

      sCtx.fillStyle = '#f8fafc';
      sCtx.font = 'bold 42px system-ui, sans-serif';
      sCtx.textAlign = 'left';
      sCtx.textBaseline = 'middle';
      sCtx.fillText(labelText, 124, 66);
    }
    const stencilTex = new THREE.CanvasTexture(stencilCanvas);
    stencilTex.colorSpace = THREE.SRGBColorSpace;
    const stencilMat = new THREE.MeshStandardMaterial({
      map: stencilTex,
      roughness: 0.6,
      metalness: 0.25,
    });

    this.disposables.push(
      oliveMat,
      darkOliveMat,
      gunmetalMat,
      rotorMat,
      canopyMat,
      cabinFloorMat,
      bladeTipMat,
      flashMat,
      this.strobeMat,
      stencilTex,
      stencilMat,
    );

    const track = <T extends THREE.BufferGeometry>(g: T): T => {
      this.disposables.push(g);
      return g;
    };

    const addPart = (
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      x: number,
      y: number,
      z: number,
      rx = 0,
      ry = 0,
      rz = 0,
      parent: THREE.Object3D = this.bodyPivot,
    ): THREE.Mesh => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = castShadows;
      m.receiveShadow = true;
      parent.add(m);
      return m;
    };

    // 1. Lower Fuselage Deck & Troop Cabin Floor (open sides so Marc, Miggy, Zach & Army crew sit visibly!)
    addPart(track(new THREE.BoxGeometry(2.65, 0.32, 6.2)), cabinFloorMat, 0, 0.72, 0.1);
    // Center bulkhead dividing cockpit & troop bay slightly while leaving wide visibility
    addPart(track(new THREE.BoxGeometry(2.35, 1.45, 0.18)), darkOliveMat, 0, 1.55, 1.55);
    // Overhead cabin roof & avionics spine
    addPart(track(new THREE.BoxGeometry(2.5, 0.36, 5.2)), oliveMat, 0, 2.38, -0.15);
    // Rear cabin bulkhead
    addPart(track(new THREE.BoxGeometry(2.35, 1.45, 0.32)), darkOliveMat, 0, 1.55, -2.5);

    // Corner fuselage pillars framing wide open side gun doors
    for (const sx of [-1.22, 1.22]) {
      addPart(track(new THREE.BoxGeometry(0.18, 1.62, 0.35)), oliveMat, sx, 1.58, 1.55);
      addPart(track(new THREE.BoxGeometry(0.18, 1.62, 0.45)), oliveMat, sx, 1.58, -2.25);
      // Low cabin sill rail
      addPart(track(new THREE.BoxGeometry(0.14, 0.28, 3.85)), darkOliveMat, sx, 0.96, -0.35);
    }

    // 2. Nose Cone, Cockpit Belly & Tinted Canopy
    addPart(track(new THREE.BoxGeometry(2.45, 0.78, 1.7)), oliveMat, 0, 1.04, 2.45, 0.18, 0, 0);
    addPart(track(new THREE.BoxGeometry(2.0, 0.52, 0.9)), darkOliveMat, 0, 0.96, 3.45, 0.3, 0, 0);
    addPart(track(new THREE.BoxGeometry(2.32, 0.92, 1.45)), canopyMat, 0, 1.78, 2.35, -0.34, 0, 0);
    // Cockpit side struts
    addPart(track(new THREE.BoxGeometry(0.12, 0.95, 1.35)), darkOliveMat, -1.16, 1.76, 2.3, -0.32, 0, 0);
    addPart(track(new THREE.BoxGeometry(0.12, 0.95, 1.35)), darkOliveMat, 1.16, 1.76, 2.3, -0.32, 0, 0);
    // Nose radar pod
    addPart(track(new THREE.SphereGeometry(0.32, 10, 8)), gunmetalMat, 0, 0.62, 3.32);

    // 3. Twin Top Turbine Pods & Exhausts
    for (const sx of [-0.62, 0.62]) {
      const pod = addPart(
        track(new THREE.CylinderGeometry(0.32, 0.36, 2.4, 12)),
        darkOliveMat,
        sx,
        2.72,
        -0.35,
        Math.PI * 0.5,
      );
      pod.castShadow = castShadows;
      addPart(
        track(new THREE.CylinderGeometry(0.22, 0.26, 0.55, 10)),
        gunmetalMat,
        sx,
        2.72,
        -1.65,
        Math.PI * 0.5,
      );
    }

    // 4. Tail Boom, Army Stencil Panels & Vertical/Horizontal Stabilizers
    addPart(track(new THREE.BoxGeometry(0.92, 0.88, 5.4)), oliveMat, 0, 1.62, -5.15, 0.05, 0, 0);
    const leftStencil = new THREE.Mesh(track(new THREE.PlaneGeometry(3.8, 0.72)), stencilMat);
    leftStencil.position.set(-0.48, 1.64, -5.0);
    leftStencil.rotation.y = -Math.PI * 0.5;
    this.bodyPivot.add(leftStencil);

    const rightStencil = new THREE.Mesh(track(new THREE.PlaneGeometry(3.8, 0.72)), stencilMat);
    rightStencil.position.set(0.48, 1.64, -5.0);
    rightStencil.rotation.y = Math.PI * 0.5;
    this.bodyPivot.add(rightStencil);

    // Vertical tail fin
    addPart(track(new THREE.BoxGeometry(0.24, 2.05, 1.25)), oliveMat, 0, 2.45, -7.55, -0.26, 0, 0);
    // Horizontal stabilizer wings
    addPart(track(new THREE.BoxGeometry(3.1, 0.14, 0.72)), darkOliveMat, 0, 1.56, -7.4);

    // 5. Dual Landing Skids + Cross-Struts (rest cleanly at local y = 0!)
    for (const sx of [-1.26, 1.26]) {
      addPart(
        track(new THREE.CylinderGeometry(0.08, 0.08, 4.9, 8)),
        gunmetalMat,
        sx,
        0.09,
        0.2,
        Math.PI * 0.5,
      );
      // Curved front skid tip
      addPart(
        track(new THREE.CylinderGeometry(0.075, 0.08, 0.75, 8)),
        gunmetalMat,
        sx,
        0.24,
        2.85,
        Math.PI * 0.34,
      );
      // Struts up into fuselage deck
      addPart(track(new THREE.CylinderGeometry(0.06, 0.06, 0.85, 8)), gunmetalMat, sx * 0.88, 0.42, 1.5, 0, 0, sx > 0 ? 0.28 : -0.28);
      addPart(track(new THREE.CylinderGeometry(0.06, 0.06, 0.85, 8)), gunmetalMat, sx * 0.88, 0.42, -1.2, 0, 0, sx > 0 ? 0.28 : -0.28);
    }

    // 6. Spinning 4-Blade Main Rotor
    this.mainRotor.position.set(0, 3.12, 0.05);
    this.bodyPivot.add(this.mainRotor);
    addPart(track(new THREE.CylinderGeometry(0.24, 0.28, 0.5, 12)), rotorMat, 0, -0.18, 0, 0, 0, 0, this.mainRotor);
    addPart(track(new THREE.CylinderGeometry(0.42, 0.42, 0.18, 12)), gunmetalMat, 0, 0.05, 0, 0, 0, 0, this.mainRotor);
    const bladeGeo = track(new THREE.BoxGeometry(0.28, 0.04, 5.2));
    const tipGeo = track(new THREE.BoxGeometry(0.29, 0.045, 0.52));
    for (let bi = 0; bi < 4; bi++) {
      const arm = new THREE.Group();
      arm.rotation.y = (bi * Math.PI) / 2;
      const b = new THREE.Mesh(bladeGeo, rotorMat);
      b.position.z = 2.65;
      const tip = new THREE.Mesh(tipGeo, bladeTipMat);
      tip.position.z = 5.05;
      arm.add(b, tip);
      this.mainRotor.add(arm);
    }

    // 7. Spinning 4-Blade Tail Rotor
    this.tailRotor.position.set(0.28, 2.95, -7.82);
    this.bodyPivot.add(this.tailRotor);
    addPart(track(new THREE.CylinderGeometry(0.14, 0.14, 0.25, 10)), gunmetalMat, -0.08, 0, 0, 0, 0, Math.PI * 0.5, this.tailRotor);
    const tailBladeGeo = track(new THREE.BoxGeometry(0.04, 1.05, 0.14));
    for (let ti = 0; ti < 4; ti++) {
      const tb = new THREE.Mesh(tailBladeGeo, rotorMat);
      tb.rotation.x = (ti * Math.PI) / 2;
      tb.position.set(0, Math.cos(tb.rotation.x) * 0.52, Math.sin(tb.rotation.x) * 0.52);
      this.tailRotor.add(tb);
    }

    // Tail strobe beacon
    this.strobeLightMesh = new THREE.Mesh(track(new THREE.SphereGeometry(0.12, 8, 8)), this.strobeMat);
    this.strobeLightMesh.position.set(0, 3.48, -7.85);
    this.bodyPivot.add(this.strobeLightMesh);

    // 8. Interior Bench Seats & Character Anchors
    // Pilot cockpit seat (Front-Left +X or Front-Right -X; Pilot sits front center-left)
    addPart(track(new THREE.BoxGeometry(0.56, 0.16, 0.56)), cabinFloorMat, 0.48, 0.96, 2.05);
    this.pilotSeat.position.set(0.48, 1.06, 2.05);
    this.bodyPivot.add(this.pilotSeat);

    // Cabin troop bench facing OUTWARD right (-X) and left (+X) so Army Soldier & Marc sit side-by-side at open gunner side, Miggy sits opposite/beside!
    // Right door gunner bench (faces -X outward at Downtown Financial below): Marc + Army Soldier sitting right beside him!
    this.marcSeat.position.set(-0.78, 1.02, 0.25);
    this.marcSeat.rotation.y = -Math.PI * 0.5;
    this.armySeat.position.set(-0.78, 1.02, -0.75);
    this.armySeat.rotation.y = -Math.PI * 0.5;
    // Left/rear troop positions for Miggy (at rear/left mounted gun) and Zach beside him
    this.miggySeat.position.set(0.76, 1.02, -0.25);
    this.miggySeat.rotation.y = Math.PI * 0.5;
    this.zachSeat.position.set(-0.68, 1.02, -1.62);
    this.zachSeat.rotation.y = -Math.PI * 0.5;
    this.bodyPivot.add(this.marcSeat, this.armySeat, this.miggySeat, this.zachSeat);

    // First-person / Over-shoulder Gunner Eye Anchor right next to Marc's mounted M134
    this.gunnerEyeAnchor.position.set(-1.12, 1.88, 0.42);
    this.bodyPivot.add(this.gunnerEyeAnchor);

    // 9. Twin Door-Mounted Heavy Machine Guns (Marc on Right Door -X, Miggy on Left Door +X)
    const buildMountedGun = (
      mountX: number,
      mountY: number,
      mountZ: number,
      baseYaw: number,
    ): GunMountRig => {
      const pivot = new THREE.Group();
      pivot.position.set(mountX, mountY, mountZ);
      pivot.rotation.y = baseYaw;
      this.bodyPivot.add(pivot);

      // Pintle post down to sill
      const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.045, 0.055, 0.52, 8)), gunmetalMat);
      post.position.set(0, -0.26, 0);
      pivot.add(post);

      // Receiver + Ammo drum
      const recv = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.2, 0.56)), gunmetalMat);
      recv.position.set(0, 0.02, 0.16);
      const drum = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.22, 0.22)), darkOliveMat);
      drum.position.set(0.18, -0.02, 0.12);
      pivot.add(recv, drum);

      // Multi-barrel rotary/heavy MG assembly pointing along +Z local
      const barrelGroup = new THREE.Group();
      barrelGroup.position.set(0, 0.02, 0.45);
      const bGeo = track(new THREE.CylinderGeometry(0.024, 0.024, 0.72, 8));
      bGeo.rotateX(Math.PI * 0.5);
      for (const [bx, by] of [
        [-0.032, 0.024],
        [0.032, 0.024],
        [0, -0.03],
      ]) {
        const bar = new THREE.Mesh(bGeo, gunmetalMat);
        bar.position.set(bx, by, 0.34);
        barrelGroup.add(bar);
      }
      const clamp = new THREE.Mesh(track(new THREE.CylinderGeometry(0.065, 0.065, 0.06, 10)), gunmetalMat);
      clamp.rotation.x = Math.PI * 0.5;
      clamp.position.set(0, 0, 0.58);
      barrelGroup.add(clamp);
      pivot.add(barrelGroup);

      const muzzlePoint = new THREE.Object3D();
      muzzlePoint.position.set(0, 0.02, 1.18);
      pivot.add(muzzlePoint);

      const flashGeo = track(new THREE.ConeGeometry(0.16, 0.44, 6));
      flashGeo.rotateX(Math.PI * 0.5);
      const flashMesh = new THREE.Mesh(flashGeo, flashMat);
      flashMesh.position.set(0, 0.02, 1.38);
      flashMesh.visible = false;
      pivot.add(flashMesh);

      return { pivot, muzzlePoint, flashMesh, flashTimer: 0, barrelGroup };
    };

    this.marcGun = buildMountedGun(-1.26, 1.44, 0.32, -Math.PI * 0.5);
    this.miggyGun = buildMountedGun(1.26, 1.44, -0.25, Math.PI * 0.5);
  }

  public setRotorSpeed(radPerSec: number): void {
    this.rotorSpeed = radPerSec;
  }

  public syncTransform(): void {
    this.root.position.copy(this.pos);
    this.root.rotation.set(0, this.yaw, 0);
    this.bodyPivot.rotation.set(this.pitch, 0, this.roll);
  }

  public aimGunWorld(gun: 'marc' | 'miggy', targetWorld: THREE.Vector3): void {
    const rig = gun === 'marc' ? this.marcGun : this.miggyGun;
    this.root.updateMatrixWorld(true);
    const origin = new THREE.Vector3();
    rig.pivot.getWorldPosition(origin);
    const dx = targetWorld.x - origin.x;
    const dy = targetWorld.y - origin.y;
    const dz = targetWorld.z - origin.z;
    const horiz = Math.max(0.25, Math.hypot(dx, dz));
    const worldYaw = Math.atan2(dx, dz);
    let localYaw = worldYaw - this.yaw;
    while (localYaw > Math.PI) localYaw -= Math.PI * 2;
    while (localYaw < -Math.PI) localYaw += Math.PI * 2;
    const localPitch = Math.max(-0.2, Math.min(1.18, -Math.atan2(dy, horiz)));
    rig.pivot.rotation.set(localPitch, localYaw, 0, 'YXZ');
  }

  public triggerMuzzleFlash(gun: 'marc' | 'miggy'): void {
    const rig = gun === 'marc' ? this.marcGun : this.miggyGun;
    rig.flashTimer = 0.055;
    rig.flashMesh.visible = true;
    rig.flashMesh.rotation.z = Math.random() * Math.PI * 2;
    const sc = 0.85 + Math.random() * 0.45;
    rig.flashMesh.scale.set(sc, sc, 0.9 + Math.random() * 0.5);
    rig.barrelGroup.rotation.z += 0.95;
  }

  public getMuzzleWorldPos(gun: 'marc' | 'miggy', out: THREE.Vector3): THREE.Vector3 {
    const rig = gun === 'marc' ? this.marcGun : this.miggyGun;
    this.root.updateMatrixWorld(true);
    return rig.muzzlePoint.getWorldPosition(out);
  }

  public update(dt: number): void {
    this.elapsed += dt;
    this.mainRotor.rotation.y += this.rotorSpeed * dt;
    this.tailRotor.rotation.x += this.rotorSpeed * 1.65 * dt;

    // Blinking anti-collision strobe light
    const pulse = Math.sin(this.elapsed * 9.0) > 0.75 ? 2.6 : 0.25;
    this.strobeMat.emissiveIntensity = pulse;

    for (const rig of [this.marcGun, this.miggyGun]) {
      if (rig.flashTimer > 0) {
        rig.flashTimer -= dt;
        if (rig.flashTimer <= 0) {
          rig.flashMesh.visible = false;
        }
      }
    }
  }

  public dispose(): void {
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables = [];
  }
}
