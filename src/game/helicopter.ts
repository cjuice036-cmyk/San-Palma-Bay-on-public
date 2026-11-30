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

export type HelicopterVariant = 'army' | 'big_army' | 'corrupted';

export interface HelicopterOptions {
  variant?: HelicopterVariant;
  labelText?: string;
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
  public readonly kirsSeat = new THREE.Group();
  public readonly corruptedSeats: THREE.Group[] = [];
  public readonly gunnerEyeAnchor = new THREE.Object3D();

  public readonly variant: HelicopterVariant;
  private readonly marcGun: GunMountRig;
  private readonly miggyGun: GunMountRig;
  private readonly strobeLightMesh: THREE.Mesh;
  private readonly strobeMat: THREE.MeshStandardMaterial;
  private readonly fireGroup = new THREE.Group();
  private readonly flameMeshes: THREE.Mesh[] = [];
  private readonly smokeMeshes: THREE.Mesh[] = [];
  private onFire = false;

  public pos = new THREE.Vector3();
  public yaw = 0;
  public pitch = 0;
  public roll = 0;
  private rotorSpeed = 28;
  private elapsed = 0;
  private disposables: { dispose: () => void }[] = [];

  constructor(castShadows: boolean, labelOrOpts: string | HelicopterOptions = 'ARMY  ·  SP-08') {
    const opts: HelicopterOptions =
      typeof labelOrOpts === 'string' ? { labelText: labelOrOpts } : labelOrOpts;
    this.variant = opts.variant ?? 'army';
    const isBig = this.variant === 'big_army';
    const isCorrupted = this.variant === 'corrupted';
    const labelText =
      opts.labelText ??
      (isCorrupted ? 'CORRUPT  ·  66' : isBig ? 'HEAVY  ·  SP-99' : 'ARMY  ·  SP-08');

    this.root.add(this.bodyPivot);

    const hullScale = isBig ? 1.24 : 1.0;

    const oliveMat = new THREE.MeshStandardMaterial({
      color: isCorrupted ? 0x1e161d : isBig ? 0x3f4e32 : 0x4b5b3b,
      roughness: 0.62,
      metalness: 0.28,
    });
    const darkOliveMat = new THREE.MeshStandardMaterial({
      color: isCorrupted ? 0x7f1d1d : isBig ? 0x2b3622 : 0x36422a,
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
      color: isCorrupted ? 0x450a0a : 0x0f172a,
      roughness: 0.14,
      metalness: 0.72,
      transparent: true,
      opacity: isCorrupted ? 0.74 : 0.62,
    });
    const cabinFloorMat = new THREE.MeshStandardMaterial({
      color: 0x27272a,
      roughness: 0.85,
      metalness: 0.25,
    });
    const bladeTipMat = new THREE.MeshStandardMaterial({
      color: isCorrupted ? 0xef4444 : 0xfacc15,
      emissive: isCorrupted ? 0xb91c1c : 0xca8a04,
      emissiveIntensity: 0.4,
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
      color: isCorrupted ? 0xdc2626 : 0xef4444,
      emissive: isCorrupted ? 0xdc2626 : 0xef4444,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });

    // Stencil decal canvas
    const stencilCanvas = document.createElement('canvas');
    stencilCanvas.width = 512;
    stencilCanvas.height = 128;
    const sCtx = stencilCanvas.getContext('2d');
    if (sCtx) {
      sCtx.fillStyle = isCorrupted ? '#1e161d' : isBig ? '#3f4e32' : '#4b5b3b';
      sCtx.fillRect(0, 0, 512, 128);
      sCtx.fillStyle = isCorrupted ? '#ef4444' : '#e2e8f0';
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

      sCtx.fillStyle = isCorrupted ? '#fca5a5' : '#f8fafc';
      sCtx.font = 'bold 40px system-ui, sans-serif';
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

    const flameOuterMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.88,
    });
    const flameCoreMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.94,
    });
    const smokeMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.95,
      transparent: true,
      opacity: 0.72,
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
      flameOuterMat,
      flameCoreMat,
      smokeMat,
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

    const wMult = isBig ? 1.28 : 1.0;
    const lMult = isBig ? 1.24 : 1.0;
    const hMult = isBig ? 1.16 : 1.0;

    // 1. Lower Fuselage Deck & Troop Cabin Floor
    addPart(
      track(new THREE.BoxGeometry(2.65 * wMult, 0.32, 6.2 * lMult)),
      cabinFloorMat,
      0,
      0.72,
      0.1,
    );
    addPart(
      track(new THREE.BoxGeometry(2.35 * wMult, 1.45 * hMult, 0.18)),
      darkOliveMat,
      0,
      1.55 * hMult,
      1.55 * lMult,
    );
    addPart(
      track(new THREE.BoxGeometry(2.5 * wMult, 0.38, 5.2 * lMult)),
      oliveMat,
      0,
      2.38 * hMult,
      -0.15,
    );
    addPart(
      track(new THREE.BoxGeometry(2.35 * wMult, 1.45 * hMult, 0.32)),
      darkOliveMat,
      0,
      1.55 * hMult,
      -2.5 * lMult,
    );

    // Extra side weapon sponsons for the Big Army Heavy Transport
    if (isBig) {
      for (const sx of [-1.72, 1.72]) {
        addPart(track(new THREE.BoxGeometry(0.55, 0.36, 2.2)), darkOliveMat, sx, 0.92, -0.4);
      }
    }

    // Corner fuselage pillars framing wide open side gun doors
    for (const sx of [-1.22 * wMult, 1.22 * wMult]) {
      addPart(
        track(new THREE.BoxGeometry(0.18, 1.62 * hMult, 0.35)),
        oliveMat,
        sx,
        1.58 * hMult,
        1.55 * lMult,
      );
      addPart(
        track(new THREE.BoxGeometry(0.18, 1.62 * hMult, 0.45)),
        oliveMat,
        sx,
        1.58 * hMult,
        -2.25 * lMult,
      );
      addPart(
        track(new THREE.BoxGeometry(0.14, 0.28, 3.85 * lMult)),
        darkOliveMat,
        sx,
        0.96,
        -0.35 * lMult,
      );
    }

    // 2. Nose Cone, Cockpit Belly & Tinted Canopy
    addPart(
      track(new THREE.BoxGeometry(2.45 * wMult, 0.78 * hMult, 1.7 * lMult)),
      oliveMat,
      0,
      1.04 * hMult,
      2.45 * lMult,
      0.18,
      0,
      0,
    );
    addPart(
      track(new THREE.BoxGeometry(2.0 * wMult, 0.52 * hMult, 0.9)),
      darkOliveMat,
      0,
      0.96 * hMult,
      3.45 * lMult,
      0.3,
      0,
      0,
    );
    addPart(
      track(new THREE.BoxGeometry(2.32 * wMult, 0.92 * hMult, 1.45 * lMult)),
      canopyMat,
      0,
      1.78 * hMult,
      2.35 * lMult,
      -0.34,
      0,
      0,
    );
    addPart(
      track(new THREE.BoxGeometry(0.12, 0.95 * hMult, 1.35 * lMult)),
      darkOliveMat,
      -1.16 * wMult,
      1.76 * hMult,
      2.3 * lMult,
      -0.32,
      0,
      0,
    );
    addPart(
      track(new THREE.BoxGeometry(0.12, 0.95 * hMult, 1.35 * lMult)),
      darkOliveMat,
      1.16 * wMult,
      1.76 * hMult,
      2.3 * lMult,
      -0.32,
      0,
      0,
    );
    addPart(
      track(new THREE.SphereGeometry(0.32 * hullScale, 10, 8)),
      gunmetalMat,
      0,
      0.62,
      3.32 * lMult,
    );

    // 3. Twin Top Turbine Pods & Exhausts
    for (const sx of [-0.62 * wMult, 0.62 * wMult]) {
      addPart(
        track(new THREE.CylinderGeometry(0.32 * hullScale, 0.36 * hullScale, 2.4 * lMult, 12)),
        darkOliveMat,
        sx,
        2.72 * hMult,
        -0.35 * lMult,
        Math.PI * 0.5,
      );
      addPart(
        track(new THREE.CylinderGeometry(0.22 * hullScale, 0.26 * hullScale, 0.55, 10)),
        gunmetalMat,
        sx,
        2.72 * hMult,
        -1.65 * lMult,
        Math.PI * 0.5,
      );
    }

    // 4. Tail Boom, Stencil Panels & Vertical/Horizontal Stabilizers
    addPart(
      track(new THREE.BoxGeometry(0.92 * hullScale, 0.88 * hullScale, 5.4 * lMult)),
      oliveMat,
      0,
      1.62 * hMult,
      -5.15 * lMult,
      0.05,
      0,
      0,
    );
    const leftStencil = new THREE.Mesh(
      track(new THREE.PlaneGeometry(3.8 * lMult, 0.72 * hullScale)),
      stencilMat,
    );
    leftStencil.position.set(-0.48 * hullScale, 1.64 * hMult, -5.0 * lMult);
    leftStencil.rotation.y = -Math.PI * 0.5;
    this.bodyPivot.add(leftStencil);

    const rightStencil = new THREE.Mesh(
      track(new THREE.PlaneGeometry(3.8 * lMult, 0.72 * hullScale)),
      stencilMat,
    );
    rightStencil.position.set(0.48 * hullScale, 1.64 * hMult, -5.0 * lMult);
    rightStencil.rotation.y = Math.PI * 0.5;
    this.bodyPivot.add(rightStencil);

    addPart(
      track(new THREE.BoxGeometry(0.24, 2.05 * hullScale, 1.25 * hullScale)),
      oliveMat,
      0,
      2.45 * hMult,
      -7.55 * lMult,
      -0.26,
      0,
      0,
    );
    addPart(
      track(new THREE.BoxGeometry(3.1 * wMult, 0.14, 0.72)),
      darkOliveMat,
      0,
      1.56 * hMult,
      -7.4 * lMult,
    );

    // 5. Dual Landing Skids + Cross-Struts (rest cleanly at local y = 0!)
    for (const sx of [-1.26 * wMult, 1.26 * wMult]) {
      addPart(
        track(new THREE.CylinderGeometry(0.085, 0.085, 4.9 * lMult, 8)),
        gunmetalMat,
        sx,
        0.09,
        0.2,
        Math.PI * 0.5,
      );
      addPart(
        track(new THREE.CylinderGeometry(0.08, 0.085, 0.75, 8)),
        gunmetalMat,
        sx,
        0.24,
        2.85 * lMult,
        Math.PI * 0.34,
      );
      addPart(
        track(new THREE.CylinderGeometry(0.06, 0.06, 0.85, 8)),
        gunmetalMat,
        sx * 0.88,
        0.42,
        1.5 * lMult,
        0,
        0,
        sx > 0 ? 0.28 : -0.28,
      );
      addPart(
        track(new THREE.CylinderGeometry(0.06, 0.06, 0.85, 8)),
        gunmetalMat,
        sx * 0.88,
        0.42,
        -1.2 * lMult,
        0,
        0,
        sx > 0 ? 0.28 : -0.28,
      );
    }

    // 6. Spinning 4-Blade (or 5-Blade on Big Army) Main Rotor
    this.mainRotor.position.set(0, 3.12 * hMult, 0.05);
    this.bodyPivot.add(this.mainRotor);
    addPart(
      track(new THREE.CylinderGeometry(0.24 * hullScale, 0.28 * hullScale, 0.5, 12)),
      rotorMat,
      0,
      -0.18,
      0,
      0,
      0,
      0,
      this.mainRotor,
    );
    addPart(
      track(new THREE.CylinderGeometry(0.42 * hullScale, 0.42 * hullScale, 0.18, 12)),
      gunmetalMat,
      0,
      0.05,
      0,
      0,
      0,
      0,
      this.mainRotor,
    );
    const bladeCount = isBig ? 5 : 4;
    const bladeLen = isBig ? 6.35 : 5.2;
    const bladeGeo = track(new THREE.BoxGeometry(0.3, 0.04, bladeLen));
    const tipGeo = track(new THREE.BoxGeometry(0.31, 0.045, 0.55));
    for (let bi = 0; bi < bladeCount; bi++) {
      const arm = new THREE.Group();
      arm.rotation.y = (bi * Math.PI * 2) / bladeCount;
      const b = new THREE.Mesh(bladeGeo, rotorMat);
      b.position.z = bladeLen * 0.5 + 0.05;
      const tip = new THREE.Mesh(tipGeo, bladeTipMat);
      tip.position.z = bladeLen - 0.15;
      arm.add(b, tip);
      this.mainRotor.add(arm);
    }

    // 7. Spinning 4-Blade Tail Rotor
    this.tailRotor.position.set(0.28 * hullScale, 2.95 * hMult, -7.82 * lMult);
    this.bodyPivot.add(this.tailRotor);
    addPart(
      track(new THREE.CylinderGeometry(0.14, 0.14, 0.25, 10)),
      gunmetalMat,
      -0.08,
      0,
      0,
      0,
      0,
      Math.PI * 0.5,
      this.tailRotor,
    );
    const tailBladeGeo = track(new THREE.BoxGeometry(0.04, 1.05 * hullScale, 0.14));
    for (let ti = 0; ti < 4; ti++) {
      const tb = new THREE.Mesh(tailBladeGeo, rotorMat);
      tb.rotation.x = (ti * Math.PI) / 2;
      tb.position.set(
        0,
        Math.cos(tb.rotation.x) * 0.52 * hullScale,
        Math.sin(tb.rotation.x) * 0.52 * hullScale,
      );
      this.tailRotor.add(tb);
    }

    // Tail strobe beacon
    this.strobeLightMesh = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.13, 8, 8)),
      this.strobeMat,
    );
    this.strobeLightMesh.position.set(0, 3.48 * hMult, -7.85 * lMult);
    this.bodyPivot.add(this.strobeLightMesh);

    // 8. Interior Bench Seats & Character Anchors
    addPart(track(new THREE.BoxGeometry(0.56, 0.16, 0.56)), cabinFloorMat, 0.48 * wMult, 0.96, 2.05 * lMult);
    this.pilotSeat.position.set(0.48 * wMult, 1.06, 2.05 * lMult);
    this.bodyPivot.add(this.pilotSeat);

    this.marcSeat.position.set(-0.78 * wMult, 1.02, 0.28 * lMult);
    this.marcSeat.rotation.y = -Math.PI * 0.5;
    this.armySeat.position.set(-0.78 * wMult, 1.02, -0.78 * lMult);
    this.armySeat.rotation.y = -Math.PI * 0.5;
    this.miggySeat.position.set(0.76 * wMult, 1.02, -0.25 * lMult);
    this.miggySeat.rotation.y = Math.PI * 0.5;
    this.zachSeat.position.set(-0.68 * wMult, 1.02, -1.62 * lMult);
    this.zachSeat.rotation.y = -Math.PI * 0.5;
    // Kirs's seat visible right inside the cabin (front-right / mid-bay facing doorway)
    this.kirsSeat.position.set(0.72 * wMult, 1.02, 0.68 * lMult);
    this.kirsSeat.rotation.y = -Math.PI * 0.5;
    this.bodyPivot.add(this.marcSeat, this.armySeat, this.miggySeat, this.zachSeat, this.kirsSeat);

    // Corrupted gang passenger seats for enemy helicopter variant
    if (isCorrupted) {
      const corrCoords: [number, number, number][] = [
        [-0.78, 0.75, -Math.PI * 0.5],
        [-0.78, -0.25, -Math.PI * 0.5],
        [-0.78, -1.25, -Math.PI * 0.5],
        [0.78, 0.75, Math.PI * 0.5],
        [0.78, -0.25, Math.PI * 0.5],
        [0.78, -1.25, Math.PI * 0.5],
      ];
      for (const [cx, cz, ry] of corrCoords) {
        const seat = new THREE.Group();
        seat.position.set(cx, 1.02, cz);
        seat.rotation.y = ry;
        this.bodyPivot.add(seat);
        this.corruptedSeats.push(seat);
      }
    }

    // Gunner eye anchor right next to Marc's mounted M134
    this.gunnerEyeAnchor.position.set(-1.14 * wMult, 1.94, 0.44 * lMult);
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

      const post = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.045, 0.055, 0.52, 8)),
        gunmetalMat,
      );
      post.position.set(0, -0.26, 0);
      pivot.add(post);

      const recv = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.2, 0.56)), gunmetalMat);
      recv.position.set(0, 0.02, 0.16);
      const drum = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.22, 0.22)), darkOliveMat);
      drum.position.set(0.18, -0.02, 0.12);
      pivot.add(recv, drum);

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
      const clamp = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.065, 0.065, 0.06, 10)),
        gunmetalMat,
      );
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

    this.marcGun = buildMountedGun(-1.26 * wMult, 1.44, 0.32 * lMult, -Math.PI * 0.5);
    this.miggyGun = buildMountedGun(1.26 * wMult, 1.44, -0.25 * lMult, Math.PI * 0.5);

    // 10. Attachable Fire & Smoke Plume Group (for burning enemy helicopter stage)
    this.fireGroup.visible = false;
    this.bodyPivot.add(this.fireGroup);
    const fConeGeo = track(new THREE.ConeGeometry(0.65, 2.2, 7));
    const fCoreGeo = track(new THREE.ConeGeometry(0.36, 1.5, 6));
    const sPuffGeo = track(new THREE.SphereGeometry(0.65, 7, 6));
    const fireOffsets: [number, number, number][] = [
      [0, 2.65, -0.9],
      [-0.55, 2.4, -1.6],
      [0.55, 2.35, -0.2],
      [0, 1.9, -4.6],
    ];
    for (const [fx, fy, fz] of fireOffsets) {
      const outer = new THREE.Mesh(fConeGeo, flameOuterMat);
      outer.position.set(fx, fy + 0.55, fz);
      const core = new THREE.Mesh(fCoreGeo, flameCoreMat);
      core.position.set(fx, fy + 0.4, fz);
      const smoke = new THREE.Mesh(sPuffGeo, smokeMat);
      smoke.position.set(fx, fy + 1.85, fz - 0.5);
      this.fireGroup.add(outer, core, smoke);
      this.flameMeshes.push(outer, core);
      this.smokeMeshes.push(smoke);
    }
  }

  public setOnFire(active: boolean): void {
    this.onFire = active;
    this.fireGroup.visible = active;
  }

  public isOnFire(): boolean {
    return this.onFire;
  }

  public getCenterWorldPos(out: THREE.Vector3): THREE.Vector3 {
    out.set(this.pos.x, this.pos.y + 1.65, this.pos.z);
    return out;
  }

  public getHitRadius(): number {
    return this.variant === 'big_army' ? 4.4 : 3.5;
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

    if (this.onFire) {
      for (let i = 0; i < this.flameMeshes.length; i++) {
        const fm = this.flameMeshes[i];
        const fl = 0.85 + Math.sin(this.elapsed * 24 + i * 1.7) * 0.35;
        fm.scale.set(0.9 + (fl - 0.85) * 0.6, fl * 1.15, 0.9 + (fl - 0.85) * 0.6);
        fm.rotation.y += dt * 4.5;
      }
      for (let i = 0; i < this.smokeMeshes.length; i++) {
        const sm = this.smokeMeshes[i];
        const rise = ((this.elapsed * 1.8 + i * 0.4) % 1.0);
        sm.scale.setScalar(0.8 + rise * 1.15);
        sm.position.z = -0.5 - rise * 1.6;
      }
    }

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
