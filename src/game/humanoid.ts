import * as THREE from 'three';
import type { ShirtBrandId } from './clothes';
import { LocomotionState, WorldQuery } from './types';

export interface HumanoidAppearance {
  skinColor: number;
  shirtColor: number;
  pantsColor: number;
  shoeColor: number;
  hairColor: number;
  shirtBrand?: ShirtBrandId;
  gender?: 'male' | 'female';
  hairStyle?: 'short' | 'long' | 'ponytail' | 'bob';
  hasSunglasses?: boolean;
  isPolice?: boolean;
  hasCap?: boolean;
  capColor?: number;
}

export interface RagdollNode {
  pos: THREE.Vector3;
  prev: THREE.Vector3;
  mass: number;
}

interface RagdollConstraint {
  a: number;
  b: number;
  len: number;
  stiffness: number;
}

// Node indices in ragdoll solver
const N_PELVIS = 0;
const N_CHEST = 1;
const N_HEAD = 2;
const N_L_SHOULDER = 3;
const N_R_SHOULDER = 4;
const N_L_ELBOW = 5;
const N_R_ELBOW = 6;
const N_L_HAND = 7;
const N_R_HAND = 8;
const N_L_KNEE = 9;
const N_R_KNEE = 10;
const N_L_FOOT = 11;
const N_R_FOOT = 12;

const SHARED_HUMANOID_GEOS = new Map<string, THREE.BufferGeometry>();
const SHARED_HUMANOID_MATS = new Map<string, THREE.Material>();

function getSharedGeo<T extends THREE.BufferGeometry>(
  key: string,
  factory: () => T,
): T {
  let geo = SHARED_HUMANOID_GEOS.get(key) as T | undefined;
  if (!geo) {
    geo = factory();
    SHARED_HUMANOID_GEOS.set(key, geo);
  }
  return geo;
}

function getSharedMat<T extends THREE.Material>(
  key: string,
  factory: () => T,
): T {
  let mat = SHARED_HUMANOID_MATS.get(key) as T | undefined;
  if (!mat) {
    mat = factory();
    SHARED_HUMANOID_MATS.set(key, mat);
  }
  return mat;
}

function getShirtBrandMaterial(brand: ShirtBrandId): THREE.MeshStandardMaterial | null {
  if (brand === 'none') return null;
  return getSharedMat(`shirt-brand-back-${brand}`, () => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, 256, 256);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      if (brand === 'marcieros') {
        // Dark high-contrast emblem plate behind bold gold/cream typography
        ctx.fillStyle = 'rgba(9, 13, 22, 0.78)';
        ctx.beginPath();
        ctx.roundRect(14, 38, 228, 176, 16);
        ctx.fill();
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 5;
        ctx.strokeRect(20, 44, 216, 164);

        // Diamond crown mark
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.moveTo(128, 60);
        ctx.lineTo(148, 84);
        ctx.lineTo(128, 108);
        ctx.lineTo(108, 84);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(42, 118, 172, 4);

        ctx.fillStyle = '#f8fafc';
        ctx.font = '900 31px system-ui, sans-serif';
        ctx.fillText('MARCIEROS', 128, 148);
        ctx.fillStyle = '#fbbf24';
        ctx.font = '700 15px system-ui, sans-serif';
        ctx.fillText('SAN PALMA · EST. 96', 128, 182);
      } else if (brand === 'palma_club') {
        ctx.fillStyle = 'rgba(6, 30, 38, 0.78)';
        ctx.beginPath();
        ctx.arc(128, 126, 94, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#2dd4bf';
        ctx.lineWidth = 6;
        ctx.stroke();

        ctx.fillStyle = '#2dd4bf';
        ctx.font = '900 26px system-ui, sans-serif';
        ctx.fillText('PALMA', 128, 108);
        ctx.fillStyle = '#f8fafc';
        ctx.font = '900 28px system-ui, sans-serif';
        ctx.fillText('CLUB', 128, 140);
        ctx.fillStyle = '#99f6e4';
        ctx.font = '700 13px system-ui, sans-serif';
        ctx.fillText('OCEAN BEACH', 128, 174);
      } else if (brand === 'bay_athletics') {
        ctx.fillStyle = 'rgba(12, 24, 48, 0.78)';
        ctx.beginPath();
        ctx.roundRect(18, 46, 220, 160, 14);
        ctx.fill();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 5;
        ctx.strokeRect(24, 52, 208, 148);

        ctx.fillStyle = '#38bdf8';
        ctx.font = '900 44px system-ui, sans-serif';
        ctx.fillText('BAY', 128, 100);
        ctx.fillStyle = '#f8fafc';
        ctx.font = '900 48px system-ui, sans-serif';
        ctx.fillText('88', 128, 150);
        ctx.fillStyle = '#bae6fd';
        ctx.font = '700 13px system-ui, sans-serif';
        ctx.fillText('ATHLETICS DEPT', 128, 184);
      } else if (brand === 'crown_co') {
        ctx.fillStyle = 'rgba(18, 16, 12, 0.8)';
        ctx.beginPath();
        ctx.roundRect(18, 44, 220, 168, 16);
        ctx.fill();
        ctx.strokeStyle = '#eab308';
        ctx.lineWidth = 4;
        ctx.strokeRect(24, 50, 208, 156);

        // Crown silhouette
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.moveTo(82, 112);
        ctx.lineTo(90, 72);
        ctx.lineTo(112, 94);
        ctx.lineTo(128, 66);
        ctx.lineTo(144, 94);
        ctx.lineTo(166, 72);
        ctx.lineTo(174, 112);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#fef9c3';
        ctx.font = '800 28px Georgia, serif';
        ctx.fillText('CROWN CO.', 128, 146);
        ctx.fillStyle = '#eab308';
        ctx.font = '700 13px system-ui, sans-serif';
        ctx.fillText('UPTOWN ATELIER', 128, 180);
      } else if (brand === 'sunset_supply') {
        ctx.fillStyle = 'rgba(24, 10, 22, 0.78)';
        ctx.beginPath();
        ctx.roundRect(18, 44, 220, 166, 16);
        ctx.fill();

        ctx.fillStyle = '#fb7185';
        ctx.fillRect(36, 66, 184, 14);
        ctx.fillStyle = '#f97316';
        ctx.fillRect(36, 86, 184, 10);
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(36, 102, 184, 7);

        ctx.fillStyle = '#ffffff';
        ctx.font = '900 34px system-ui, sans-serif';
        ctx.fillText('SUNSET', 128, 144);
        ctx.fillStyle = '#fda4af';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.fillText('WEST COAST SUPPLY', 128, 178);
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({
      map: tex,
      transparent: true,
      alphaTest: 0.08,
      roughness: 0.72,
      metalness: 0.06,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
  });
}

export class HumanoidRig {
  public readonly root = new THREE.Group();
  // Animated hierarchy
  public readonly animRoot = new THREE.Group();
  public readonly pelvis = new THREE.Group();
  public readonly torso = new THREE.Group();
  public readonly head = new THREE.Group();
  public readonly lShoulder = new THREE.Group();
  public readonly lElbow = new THREE.Group();
  public readonly rShoulder = new THREE.Group();
  public readonly rElbow = new THREE.Group();
  public readonly lHip = new THREE.Group();
  public readonly lKnee = new THREE.Group();
  public readonly lAnkle = new THREE.Group();
  public readonly rHip = new THREE.Group();
  public readonly rKnee = new THREE.Group();
  public readonly rAnkle = new THREE.Group();

  // Ragdoll visual group (lazily built on first startRagdoll call to save ~2000 startup meshes/geometries)
  public readonly ragdollGroup = new THREE.Group();
  private rdPelvisMesh: THREE.Mesh | null = null;
  private rdTorsoMesh: THREE.Mesh | null = null;
  private rdHeadGroup: THREE.Group | null = null;
  private rdLimbMeshes: { mesh: THREE.Mesh; a: number; b: number; len: number; slot?: 'shirt' | 'pants' }[] = [];
  private rdVisualsBuilt = false;

  // Ragdoll physics state
  public ragdollActive = false;
  public ragdollNodes: RagdollNode[] = [];
  private ragdollConstraints: RagdollConstraint[] = [];
  public ragdollSettleTime = 0;
  public ragdollTotalTime = 0;

  // Weapon attachment & combat pose state
  public readonly weaponMount = new THREE.Group();
  private weaponHoldMode: 'none' | 'melee' | 'oneHand' | 'twoHand' = 'none';
  private weaponAiming = false;
  private weaponAimPitch = 0;
  private weaponAimYaw = 0;
  private weaponReloading = false;
  private recoilTimer = 0;
  private recoilDuration = 0.14;
  private recoilStrength = 0.25;
  private meleeSwingTimer = 0;
  private meleeSwingDuration = 0.36;

  // Character identity & animation state
  public readonly gender: 'male' | 'female';
  public phase = 0;
  public punchTimer = 0;
  public punchDuration = 0.34;
  public punchSide: 1 | -1 = -1;
  private doorReach = 0;
  private carjackGrab = 0;
  private stealAction: 'none' | 'elbow_smash' | 'reach_unlock' | 'yank_driver' | 'climb_car' | 'climb_bike' = 'none';
  private stealActionProgress = 0;
  private readonly idleSeed = Math.random() * 14;
  private umbrellaGroup: THREE.Group | null = null;
  private umbrellaCanopy: THREE.Mesh | null = null;
  private umbrellaActive = false;
  private umbrellaOpenAmt = 0;
  private umbrellaColorIdx = 0;
  private talkEmotion: 'calm' | 'angry' = 'calm';
  private startleTimer = 0;
  private contactShadow: THREE.Mesh;
  private mouthJawMesh!: THREE.Mesh;
  private mouthCavityMesh!: THREE.Mesh;
  private mouthBaseY = 0.17 - 0.058;
  private mouthOpenAmount = 0;
  private chestMesh!: THREE.Mesh;
  private shoulderBar!: THREE.Mesh;
  private lUpperArmMesh!: THREE.Mesh;
  private rUpperArmMesh!: THREE.Mesh;
  private backStickerMesh!: THREE.Mesh;
  private shirtBrand: ShirtBrandId = 'none';
  private pantsMeshes: THREE.Mesh[] = [];
  private shoeMeshes: THREE.Mesh[] = [];
  private torsoSkinGroup = new THREE.Group();
  private torsoSkinBuilt = false;
  private abBlocks: THREE.Mesh[] = [];
  private abContourMat: THREE.MeshStandardMaterial | null = null;
  private fitnessLevel = 0;
  private baseChestScaleX = 1.12;
  private baseChestScaleZ = 0.72;
  private torsoFitScaleX = 1;
  private torsoFitScaleZ = 1;
  private appearance: HumanoidAppearance;
  private castShadowEnabled: boolean;
  private shadowMeshes: THREE.Mesh[] = [];
  private sharedPalette!: {
    skinMat: THREE.MeshStandardMaterial;
    shirtMat: THREE.MeshStandardMaterial;
    pantsMat: THREE.MeshStandardMaterial;
    shoeMat: THREE.MeshStandardMaterial;
    hairMat: THREE.MeshStandardMaterial;
    glassMat: THREE.MeshStandardMaterial;
    scleraMat: THREE.MeshStandardMaterial;
    pupilMat: THREE.MeshStandardMaterial;
    lipMat: THREE.MeshStandardMaterial;
    mouthCavityMat: THREE.MeshStandardMaterial;
  };
  private disposables: { dispose: () => void }[] = [];

  // Smoothed joint angles for seamless blending
  private j = {
    pelvisY: 0.92,
    pelvisRotX: 0,
    pelvisRotY: 0,
    pelvisRotZ: 0,
    torsoX: 0,
    torsoY: 0,
    torsoZ: 0,
    headX: 0,
    headY: 0,
    headZ: 0,
    lShX: 0,
    lShY: 0,
    lShZ: 0.08,
    lElX: -0.15,
    rShX: 0,
    rShY: 0,
    rShZ: -0.08,
    rElX: -0.15,
    lHipX: 0,
    lHipZ: 0,
    lKneeX: 0,
    lAnkleX: 0,
    rHipX: 0,
    rHipZ: 0,
    rKneeX: 0,
    rAnkleX: 0,
  };

  constructor(
    appearance: HumanoidAppearance,
    shadowTexture: THREE.Texture,
    castShadow = true,
  ) {
    this.appearance = appearance;
    this.castShadowEnabled = castShadow;
    this.gender = appearance.gender ?? 'male';
    const isFemale = this.gender === 'female';
    const hairStyle =
      appearance.hairStyle ?? (isFemale ? 'long' : 'short');

    const skinMat = getSharedMat(
      `skin-${appearance.skinColor}`,
      () =>
        new THREE.MeshStandardMaterial({
          color: appearance.skinColor,
          roughness: 0.65,
          metalness: 0.02,
        }),
    );
    const shirtMat = getSharedMat(
      `shirt-${appearance.shirtColor}`,
      () =>
        new THREE.MeshStandardMaterial({
          color: appearance.shirtColor,
          roughness: 0.85,
          metalness: 0.05,
        }),
    );
    const pantsMat = getSharedMat(
      `pants-${appearance.pantsColor}`,
      () =>
        new THREE.MeshStandardMaterial({
          color: appearance.pantsColor,
          roughness: 0.88,
          metalness: 0.04,
        }),
    );
    const shoeMat = getSharedMat(
      `shoe-${appearance.shoeColor}`,
      () =>
        new THREE.MeshStandardMaterial({
          color: appearance.shoeColor,
          roughness: 0.5,
          metalness: 0.08,
        }),
    );
    const hairMat = getSharedMat(
      `hair-${appearance.hairColor}`,
      () =>
        new THREE.MeshStandardMaterial({
          color: appearance.hairColor,
          roughness: 0.82,
          metalness: 0.05,
        }),
    );
    const glassMat = getSharedMat(
      'glass',
      () =>
        new THREE.MeshStandardMaterial({
          color: 0x0f172a,
          roughness: 0.15,
          metalness: 0.85,
        }),
    );
    const badgeMat = getSharedMat(
      'badge',
      () =>
        new THREE.MeshStandardMaterial({
          color: 0xfacc15,
          roughness: 0.25,
          metalness: 0.9,
        }),
    );
    const scleraMat = getSharedMat(
      'sclera',
      () =>
        new THREE.MeshStandardMaterial({
          color: 0xf8fafc,
          roughness: 0.25,
        }),
    );
    const pupilMat = getSharedMat(
      'pupil',
      () =>
        new THREE.MeshStandardMaterial({
          color: 0x0f172a,
          roughness: 0.18,
        }),
    );
    const lipMat = getSharedMat(
      isFemale ? 'lip-f' : 'lip-m',
      () =>
        new THREE.MeshStandardMaterial({
          color: isFemale ? 0xc85269 : 0x9f5a4a,
          roughness: isFemale ? 0.45 : 0.6,
        }),
    );
    const mouthCavityMat = getSharedMat(
      'mouth-cavity',
      () =>
        new THREE.MeshStandardMaterial({
          color: 0x2b0a0e,
          roughness: 0.92,
        }),
    );

    this.sharedPalette = {
      skinMat,
      shirtMat,
      pantsMat,
      shoeMat,
      hairMat,
      glassMat,
      scleraMat,
      pupilMat,
      lipMat,
      mouthCavityMat,
    };

    const makeShadowed = (geo: THREE.BufferGeometry, mat: THREE.Material) => {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = this.castShadowEnabled;
      m.receiveShadow = true;
      this.shadowMeshes.push(m);
      return m;
    };

    const addFaceFeatures = (
      targetGroup: THREE.Group,
      centerY: number,
      captureAnimatedMouth: boolean,
    ) => {
      const earGeo = getSharedGeo('ear', () => new THREE.SphereGeometry(0.026, 6, 5));
      for (const sx of [-1, 1]) {
        const ear = makeShadowed(earGeo, skinMat);
        ear.scale.set(0.45, 1.0, 0.75);
        ear.position.set(sx * 0.11, centerY - 0.005, 0.0);
        targetGroup.add(ear);
      }

      const nose = makeShadowed(
        getSharedGeo(isFemale ? 'nose-f' : 'nose-m', () =>
          new THREE.ConeGeometry(isFemale ? 0.019 : 0.022, 0.05, 5),
        ),
        skinMat,
      );
      nose.rotation.x = Math.PI * 0.38;
      nose.position.set(0, centerY - 0.01, 0.121);
      targetGroup.add(nose);

      const scleraGeo = getSharedGeo('sclera', () => new THREE.SphereGeometry(0.02, 6, 5));
      const pupilGeo = getSharedGeo('pupil', () => new THREE.SphereGeometry(0.011, 5, 4));
      const lashGeo = getSharedGeo('lash', () => new THREE.BoxGeometry(0.036, 0.006, 0.012));
      const browGeo = getSharedGeo(isFemale ? 'brow-f' : 'brow-m', () =>
        new THREE.BoxGeometry(0.035, isFemale ? 0.0075 : 0.011, 0.018),
      );
      for (const sx of [-1, 1]) {
        const sclera = makeShadowed(scleraGeo, scleraMat);
        sclera.scale.set(1.1, isFemale ? 0.82 : 0.75, 0.55);
        sclera.position.set(sx * 0.043, centerY + 0.018, 0.106);
        targetGroup.add(sclera);

        const pupil = makeShadowed(pupilGeo, pupilMat);
        pupil.scale.set(1, 1, 0.6);
        pupil.position.set(sx * 0.043, centerY + 0.018, 0.114);
        targetGroup.add(pupil);

        if (isFemale) {
          const lash = makeShadowed(lashGeo, pupilMat);
          lash.position.set(sx * 0.043, centerY + 0.029, 0.111);
          lash.rotation.z = sx * -0.08;
          targetGroup.add(lash);
        }

        const brow = makeShadowed(browGeo, hairMat);
        brow.position.set(sx * 0.043, centerY + (isFemale ? 0.048 : 0.045), 0.108);
        brow.rotation.z = sx * (isFemale ? -0.13 : -0.1);
        targetGroup.add(brow);
      }

      const mouthCavity = makeShadowed(
        getSharedGeo('mouth-cav', () => new THREE.BoxGeometry(0.04, 0.022, 0.012)),
        mouthCavityMat,
      );
      mouthCavity.position.set(0, centerY - 0.054, 0.1075);
      mouthCavity.visible = false;
      targetGroup.add(mouthCavity);

      const upperLip = makeShadowed(
        getSharedGeo(isFemale ? 'ulip-f' : 'ulip-m', () =>
          new THREE.BoxGeometry(isFemale ? 0.044 : 0.048, 0.008, 0.014),
        ),
        lipMat,
      );
      upperLip.position.set(0, centerY - 0.049, 0.109);
      targetGroup.add(upperLip);

      const lowerLip = makeShadowed(
        getSharedGeo(isFemale ? 'llip-f' : 'llip-m', () =>
          new THREE.BoxGeometry(isFemale ? 0.04 : 0.044, 0.0085, 0.014),
        ),
        lipMat,
      );
      lowerLip.position.set(0, centerY - 0.058, 0.109);
      targetGroup.add(lowerLip);

      if (captureAnimatedMouth) {
        this.mouthCavityMesh = mouthCavity;
        this.mouthJawMesh = lowerLip;
        this.mouthBaseY = centerY - 0.058;
      }
    };

    const addHairStyle = (targetGroup: THREE.Group, centerY: number) => {
      const cap = makeShadowed(
        getSharedGeo('hair-cap', () =>
          new THREE.SphereGeometry(0.126, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.58),
        ),
        hairMat,
      );
      cap.scale.set(0.95, 1.08, 1.02);
      cap.position.set(0, centerY + 0.02, -0.015);
      cap.rotation.x = -0.22;
      targetGroup.add(cap);

      if (hairStyle === 'long') {
        const backCurtain = makeShadowed(
          getSharedGeo('hair-long-back', () => new THREE.CapsuleGeometry(0.095, 0.18, 4, 8)),
          hairMat,
        );
        backCurtain.scale.set(1.12, 1.0, 0.45);
        backCurtain.position.set(0, centerY - 0.08, -0.092);
        backCurtain.rotation.x = 0.08;
        targetGroup.add(backCurtain);

        const lockGeo = getSharedGeo('hair-long-lock', () => new THREE.CapsuleGeometry(0.034, 0.17, 3, 6));
        for (const sx of [-1, 1]) {
          const lock = makeShadowed(lockGeo, hairMat);
          lock.position.set(sx * 0.096, centerY - 0.065, -0.012);
          lock.rotation.z = sx * 0.06;
          targetGroup.add(lock);
        }
      } else if (hairStyle === 'ponytail') {
        const tie = makeShadowed(
          getSharedGeo('hair-tie', () => new THREE.SphereGeometry(0.032, 6, 5)),
          shirtMat,
        );
        tie.position.set(0, centerY + 0.03, -0.125);
        targetGroup.add(tie);

        const tail = makeShadowed(
          getSharedGeo('hair-tail', () => new THREE.CapsuleGeometry(0.036, 0.19, 4, 6)),
          hairMat,
        );
        tail.position.set(0, centerY - 0.055, -0.155);
        tail.rotation.x = 0.34;
        targetGroup.add(tail);
      } else if (hairStyle === 'bob') {
        const backBob = makeShadowed(
          getSharedGeo('hair-bob-back', () => new THREE.CapsuleGeometry(0.095, 0.09, 4, 8)),
          hairMat,
        );
        backBob.scale.set(1.16, 1.0, 0.5);
        backBob.position.set(0, centerY - 0.04, -0.088);
        targetGroup.add(backBob);

        const sideBobGeo = getSharedGeo('hair-bob-side', () => new THREE.CapsuleGeometry(0.038, 0.1, 3, 6));
        for (const sx of [-1, 1]) {
          const sideBob = makeShadowed(sideBobGeo, hairMat);
          sideBob.position.set(sx * 0.096, centerY - 0.035, -0.01);
          targetGroup.add(sideBob);
        }
      }
    };

    // Contact shadow disc (shared geometry + material across all humanoids)
    const shGeo = getSharedGeo('contact-shadow-plane', () => new THREE.PlaneGeometry(0.95, 0.95));
    const shMat = getSharedMat(`contact-shadow-${shadowTexture.uuid}`, () =>
      new THREE.MeshBasicMaterial({
        map: shadowTexture,
        transparent: true,
        depthWrite: false,
        opacity: 0.55,
      }),
    );
    this.contactShadow = new THREE.Mesh(shGeo, shMat);
    this.contactShadow.rotation.x = -Math.PI / 2;
    this.contactShadow.position.y = 0.02;
    this.root.add(this.contactShadow);

    // Build articulated animated hierarchy
    this.root.add(this.animRoot);
    this.pelvis.position.set(0, 0.92, 0);
    this.animRoot.add(this.pelvis);

    const pelvisMesh = makeShadowed(
      getSharedGeo(isFemale ? 'pelvis-f' : 'pelvis-m', () =>
        new THREE.CapsuleGeometry(isFemale ? 0.148 : 0.145, 0.08, 4, 8),
      ),
      pantsMat,
    );
    pelvisMesh.scale.set(isFemale ? 1.2 : 1.18, 0.85, isFemale ? 0.92 : 0.88);
    this.pelvis.add(pelvisMesh);
    this.pantsMeshes.push(pelvisMesh);

    // Torso
    this.torso.position.set(0, 0.08, 0);
    this.pelvis.add(this.torso);

    const chestMesh = makeShadowed(
      getSharedGeo(isFemale ? 'chest-f' : 'chest-m', () =>
        new THREE.CylinderGeometry(
          isFemale ? 0.158 : 0.19,
          isFemale ? 0.124 : 0.145,
          0.44,
          9,
        ),
      ),
      shirtMat,
    );
    this.baseChestScaleX = isFemale ? 1.06 : 1.12;
    this.baseChestScaleZ = isFemale ? 0.74 : 0.72;
    chestMesh.scale.set(this.baseChestScaleX, 1, this.baseChestScaleZ);
    chestMesh.position.y = 0.24;
    this.torso.add(chestMesh);
    this.chestMesh = chestMesh;

    // Back-of-shirt curved brand print/sticker mesh (visible cleanly on shirt back -Z)
    this.shirtBrand = appearance.shirtBrand ?? 'none';
    const initialBrandMat = getShirtBrandMaterial(this.shirtBrand);
    const backStickerGeo = getSharedGeo(
      isFemale ? 'back-sticker-f' : 'back-sticker-m',
      () =>
        new THREE.CylinderGeometry(
          isFemale ? 0.151 : 0.181,
          isFemale ? 0.130 : 0.154,
          0.26,
          12,
          1,
          true,
          Math.PI - 0.62,
          1.24,
        ),
    );
    this.backStickerMesh = new THREE.Mesh(
      backStickerGeo,
      initialBrandMat ?? shirtMat,
    );
    this.backStickerMesh.position.y = 0.27;
    this.backStickerMesh.scale.set(
      this.baseChestScaleX * 1.04,
      1,
      this.baseChestScaleZ * 1.05,
    );
    this.backStickerMesh.visible = Boolean(initialBrandMat);
    this.backStickerMesh.receiveShadow = true;
    this.torso.add(this.backStickerMesh);

    const shoulderBar = makeShadowed(
      getSharedGeo(isFemale ? 'shbar-f' : 'shbar-m', () =>
        new THREE.CapsuleGeometry(isFemale ? 0.072 : 0.085, isFemale ? 0.21 : 0.28, 4, 8),
      ),
      shirtMat,
    );
    shoulderBar.rotation.z = Math.PI / 2;
    shoulderBar.position.y = 0.43;
    this.torso.add(shoulderBar);
    this.shoulderBar = shoulderBar;

    this.torsoFitScaleX = isFemale ? 0.86 : 1;
    this.torsoFitScaleZ = isFemale ? 0.87 : 1;
    this.torsoSkinGroup.visible = false;
    this.torso.add(this.torsoSkinGroup);

    if (appearance.isPolice) {
      const badge = makeShadowed(
        getSharedGeo('badge', () => new THREE.CylinderGeometry(0.032, 0.032, 0.015, 6)),
        badgeMat,
      );
      badge.rotation.x = Math.PI / 2;
      badge.position.set(0.085, 0.34, 0.125);
      this.torso.add(badge);
    }

    // Head + Neck + Hair + Glasses/Cap
    this.head.position.set(0, 0.5, 0);
    this.torso.add(this.head);

    const neck = makeShadowed(
      getSharedGeo(isFemale ? 'neck-f' : 'neck-m', () =>
        new THREE.CylinderGeometry(isFemale ? 0.048 : 0.055, isFemale ? 0.056 : 0.065, 0.1, 8),
      ),
      skinMat,
    );
    neck.position.y = 0.03;
    this.head.add(neck);

    const cranium = makeShadowed(
      getSharedGeo('cranium', () => new THREE.SphereGeometry(0.12, 10, 8)),
      skinMat,
    );
    cranium.scale.set(isFemale ? 0.9 : 0.92, 1.12, 0.98);
    cranium.position.y = 0.17;
    this.head.add(cranium);

    addHairStyle(this.head, 0.17);

    if (appearance.isPolice || appearance.hasCap) {
      const capColor = appearance.capColor ?? appearance.shirtColor;
      const capMat = appearance.capColor !== undefined
        ? getSharedMat(`cap-${capColor}`, () =>
            new THREE.MeshStandardMaterial({
              color: capColor,
              roughness: 0.78,
              metalness: 0.08,
            }),
          )
        : shirtMat;
      if (appearance.hasCap) {
        const capCrown = makeShadowed(
          getSharedGeo('cap-crown', () => new THREE.SphereGeometry(0.125, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55)),
          capMat,
        );
        capCrown.position.set(0, 0.2, 0);
        this.head.add(capCrown);
      }
      const capBrim = makeShadowed(
        getSharedGeo('cap-brim', () => new THREE.BoxGeometry(0.2, 0.02, 0.14)),
        capMat,
      );
      capBrim.position.set(0, 0.24, 0.1);
      this.head.add(capBrim);
    }

    addFaceFeatures(this.head, 0.17, true);

    if (appearance.hasSunglasses) {
      const shades = makeShadowed(
        getSharedGeo('shades', () => new THREE.BoxGeometry(0.17, 0.036, 0.028)),
        glassMat,
      );
      shades.position.set(0, 0.188, 0.118);
      this.head.add(shades);
    }

    // Arms helper (shared geometries per gender)
    const upperArmGeo = getSharedGeo(isFemale ? 'uarm-f' : 'uarm-m', () =>
      new THREE.CapsuleGeometry(isFemale ? 0.044 : 0.052, 0.2, 4, 8),
    );
    const foreArmGeo = getSharedGeo(isFemale ? 'farm-f' : 'farm-m', () =>
      new THREE.CapsuleGeometry(isFemale ? 0.036 : 0.042, 0.18, 4, 8),
    );
    const handGeo = getSharedGeo(isFemale ? 'hand-f' : 'hand-m', () =>
      new THREE.SphereGeometry(isFemale ? 0.041 : 0.046, 6, 5),
    );

    const buildArm = (
      side: 1 | -1,
      shoulderPivot: THREE.Group,
      elbowPivot: THREE.Group,
    ) => {
      shoulderPivot.position.set(side * (isFemale ? 0.205 : 0.24), 0.43, 0);
      this.torso.add(shoulderPivot);

      const upper = makeShadowed(upperArmGeo, shirtMat);
      upper.position.y = -0.14;
      shoulderPivot.add(upper);
      if (side === 1) this.lUpperArmMesh = upper;
      else this.rUpperArmMesh = upper;

      elbowPivot.position.set(0, -0.28, 0);
      shoulderPivot.add(elbowPivot);

      const fore = makeShadowed(foreArmGeo, skinMat);
      fore.position.y = -0.12;
      elbowPivot.add(fore);

      const hand = makeShadowed(handGeo, skinMat);
      hand.scale.set(0.85, 1.2, 0.65);
      hand.position.y = -0.26;
      elbowPivot.add(hand);
    };

    buildArm(1, this.lShoulder, this.lElbow);
    buildArm(-1, this.rShoulder, this.rElbow);

    // Mount weapon anchor on right hand (+Z forward when arm raised to -PI/2)
    this.weaponMount.position.set(0, -0.26, 0.02);
    this.weaponMount.rotation.x = Math.PI * 0.5;
    this.rElbow.add(this.weaponMount);

    // Legs helper (shared geometries)
    const thighGeo = getSharedGeo('thigh', () => new THREE.CapsuleGeometry(0.072, 0.28, 4, 8));
    const shinGeo = getSharedGeo('shin', () => new THREE.CapsuleGeometry(0.056, 0.28, 4, 8));
    const shoeGeo = getSharedGeo('shoe', () => new THREE.BoxGeometry(0.11, 0.08, 0.22));

    const buildLeg = (
      side: 1 | -1,
      hipPivot: THREE.Group,
      kneePivot: THREE.Group,
      anklePivot: THREE.Group,
    ) => {
      hipPivot.position.set(side * 0.105, -0.04, 0);
      this.pelvis.add(hipPivot);

      const thigh = makeShadowed(thighGeo, pantsMat);
      thigh.position.y = -0.21;
      hipPivot.add(thigh);
      this.pantsMeshes.push(thigh);

      kneePivot.position.set(0, -0.42, 0);
      hipPivot.add(kneePivot);

      const shin = makeShadowed(shinGeo, pantsMat);
      shin.position.y = -0.2;
      kneePivot.add(shin);
      this.pantsMeshes.push(shin);

      anklePivot.position.set(0, -0.41, 0);
      kneePivot.add(anklePivot);

      const shoe = makeShadowed(shoeGeo, shoeMat);
      shoe.position.set(0, -0.02, 0.045);
      anklePivot.add(shoe);
      this.shoeMeshes.push(shoe);
    };

    buildLeg(1, this.lHip, this.lKnee, this.lAnkle);
    buildLeg(-1, this.rHip, this.rKnee, this.rAnkle);

    // Ragdoll physics nodes & bone constraints (lightweight math only; meshes are lazily built on first startRagdoll)
    this.ragdollGroup.visible = false;
    for (let i = 0; i < 13; i++) {
      this.ragdollNodes.push({
        pos: new THREE.Vector3(),
        prev: new THREE.Vector3(),
        mass: i <= 2 ? 1.8 : 1.0,
      });
    }

    this.ragdollConstraints = [
      // Primary skeleton bones
      { a: N_PELVIS, b: N_CHEST, len: 0.42, stiffness: 1.0 },
      { a: N_CHEST, b: N_HEAD, len: 0.34, stiffness: 1.0 },
      { a: N_CHEST, b: N_L_SHOULDER, len: 0.24, stiffness: 1.0 },
      { a: N_CHEST, b: N_R_SHOULDER, len: 0.24, stiffness: 1.0 },
      { a: N_L_SHOULDER, b: N_R_SHOULDER, len: 0.46, stiffness: 0.95 },
      { a: N_L_SHOULDER, b: N_L_ELBOW, len: 0.28, stiffness: 1.0 },
      { a: N_R_SHOULDER, b: N_R_ELBOW, len: 0.28, stiffness: 1.0 },
      { a: N_L_ELBOW, b: N_L_HAND, len: 0.26, stiffness: 1.0 },
      { a: N_R_ELBOW, b: N_R_HAND, len: 0.26, stiffness: 1.0 },
      { a: N_PELVIS, b: N_L_KNEE, len: 0.42, stiffness: 1.0 },
      { a: N_PELVIS, b: N_R_KNEE, len: 0.42, stiffness: 1.0 },
      { a: N_L_KNEE, b: N_L_FOOT, len: 0.41, stiffness: 1.0 },
      { a: N_R_KNEE, b: N_R_FOOT, len: 0.41, stiffness: 1.0 },
      // Structural posture braces (keep spine/hips from folding inside-out)
      { a: N_PELVIS, b: N_L_SHOULDER, len: 0.48, stiffness: 0.7 },
      { a: N_PELVIS, b: N_R_SHOULDER, len: 0.48, stiffness: 0.7 },
      { a: N_PELVIS, b: N_HEAD, len: 0.74, stiffness: 0.55 },
      { a: N_L_KNEE, b: N_R_KNEE, len: 0.24, stiffness: 0.12 },
    ];
  }

  public setCastShadow(enabled: boolean): void {
    if (this.castShadowEnabled === enabled) return;
    this.castShadowEnabled = enabled;
    for (let i = 0; i < this.shadowMeshes.length; i++) {
      this.shadowMeshes[i].castShadow = enabled;
    }
  }

  private ensureTorsoSkinBuilt(): void {
    if (this.torsoSkinBuilt) return;
    this.torsoSkinBuilt = true;
    const { shirtMat } = this.sharedPalette;
    const shirtBaseCol = new THREE.Color(this.appearance.shirtColor);
    const abContourColor =
      shirtBaseCol.r + shirtBaseCol.g + shirtBaseCol.b < 0.22
        ? shirtBaseCol.clone().lerp(new THREE.Color(0x475569), 0.28)
        : shirtBaseCol.clone().multiplyScalar(0.72);
    this.abContourMat = new THREE.MeshStandardMaterial({
      color: abContourColor,
      roughness: 0.88,
      metalness: 0.04,
      transparent: true,
      opacity: 0.68,
    });
    this.disposables.push(this.abContourMat);

    const makeFit = (geo: THREE.BufferGeometry, mat: THREE.Material) => {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = this.castShadowEnabled;
      m.receiveShadow = true;
      this.shadowMeshes.push(m);
      return m;
    };

    const pecGeo = getSharedGeo('fit-pec', () => new THREE.BoxGeometry(0.082, 0.072, 0.028));
    for (const sx of [-1, 1]) {
      const pec = makeFit(pecGeo, shirtMat);
      pec.position.set(sx * 0.056, 0.345, 0.116);
      pec.rotation.y = sx * -0.14;
      this.torsoSkinGroup.add(pec);
      this.abBlocks.push(pec);
    }

    const centerCrease = makeFit(
      getSharedGeo('fit-ccrease', () => new THREE.BoxGeometry(0.011, 0.21, 0.012)),
      this.abContourMat,
    );
    centerCrease.position.set(0, 0.175, 0.113);
    this.torsoSkinGroup.add(centerCrease);

    const abBrickGeo = getSharedGeo('fit-ab', () => new THREE.CapsuleGeometry(0.022, 0.018, 3, 6));
    const hCreaseGeo = getSharedGeo('fit-hcrease', () => new THREE.BoxGeometry(0.106, 0.0085, 0.012));
    const abRowsY = [0.245, 0.175, 0.105];
    for (let r = 0; r < abRowsY.length; r++) {
      const rowW = 0.044 - r * 0.004;
      const rowZ = 0.114 - r * 0.005;
      for (const sx of [-1, 1]) {
        const abBrick = makeFit(abBrickGeo, shirtMat);
        abBrick.scale.set(rowW / 0.024, 0.88, 0.55);
        abBrick.position.set(sx * 0.036, abRowsY[r], rowZ);
        abBrick.rotation.y = sx * -0.12;
        this.torsoSkinGroup.add(abBrick);
        this.abBlocks.push(abBrick);
      }
      if (r < 2) {
        const hCrease = makeFit(hCreaseGeo, this.abContourMat);
        hCrease.position.set(0, abRowsY[r] - 0.035, rowZ + 0.002);
        this.torsoSkinGroup.add(hCrease);
      }
    }

    const obGeo = getSharedGeo('fit-oblique', () => new THREE.CapsuleGeometry(0.015, 0.14, 3, 6));
    for (const sx of [-1, 1]) {
      const ob = makeFit(obGeo, this.abContourMat);
      ob.position.set(sx * 0.094, 0.175, 0.092);
      ob.rotation.z = sx * 0.16;
      this.torsoSkinGroup.add(ob);
    }
  }

  private ensureRagdollVisuals(): void {
    if (this.rdVisualsBuilt) return;
    this.rdVisualsBuilt = true;
    const isFemale = this.gender === 'female';
    const hairStyle = this.appearance.hairStyle ?? (isFemale ? 'long' : 'short');
    const {
      skinMat,
      shirtMat,
      pantsMat,
      hairMat,
      glassMat,
      scleraMat,
      pupilMat,
      lipMat,
      mouthCavityMat,
    } = this.sharedPalette;

    const makeRdMesh = (geo: THREE.BufferGeometry, mat: THREE.Material) => {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = this.castShadowEnabled;
      m.receiveShadow = true;
      this.shadowMeshes.push(m);
      return m;
    };

    this.rdPelvisMesh = makeRdMesh(
      getSharedGeo('rd-pelvis', () => new THREE.CapsuleGeometry(0.14, 0.08, 4, 8)),
      pantsMat,
    );
    this.rdTorsoMesh = makeRdMesh(
      getSharedGeo(isFemale ? 'rd-torso-f' : 'rd-torso-m', () =>
        new THREE.CylinderGeometry(
          isFemale ? 0.155 : 0.185,
          isFemale ? 0.12 : 0.14,
          0.44,
          8,
        ),
      ),
      shirtMat,
    );
    if (this.fitnessLevel > 0) {
      const t = THREE.MathUtils.clamp((this.fitnessLevel - 10) / 90, 0, 1);
      this.rdTorsoMesh.scale.set(1 + t * 0.14, 1, 1 + t * 0.12);
    }

    this.rdHeadGroup = new THREE.Group();
    const rdCranium = makeRdMesh(
      getSharedGeo('cranium', () => new THREE.SphereGeometry(0.12, 10, 8)),
      skinMat,
    );
    rdCranium.scale.set(isFemale ? 0.9 : 0.92, 1.12, 0.98);
    this.rdHeadGroup.add(rdCranium);

    const cap = makeRdMesh(
      getSharedGeo('hair-cap', () =>
        new THREE.SphereGeometry(0.126, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.58),
      ),
      hairMat,
    );
    cap.scale.set(0.95, 1.08, 1.02);
    cap.position.set(0, 0.02, -0.015);
    cap.rotation.x = -0.22;
    this.rdHeadGroup.add(cap);

    if (hairStyle === 'long') {
      const backCurtain = makeRdMesh(
        getSharedGeo('hair-long-back', () => new THREE.CapsuleGeometry(0.095, 0.18, 4, 8)),
        hairMat,
      );
      backCurtain.scale.set(1.12, 1.0, 0.45);
      backCurtain.position.set(0, -0.08, -0.092);
      backCurtain.rotation.x = 0.08;
      this.rdHeadGroup.add(backCurtain);
    } else if (hairStyle === 'ponytail') {
      const tail = makeRdMesh(
        getSharedGeo('hair-tail', () => new THREE.CapsuleGeometry(0.036, 0.19, 4, 6)),
        hairMat,
      );
      tail.position.set(0, -0.055, -0.155);
      tail.rotation.x = 0.34;
      this.rdHeadGroup.add(tail);
    } else if (hairStyle === 'bob') {
      const backBob = makeRdMesh(
        getSharedGeo('hair-bob-back', () => new THREE.CapsuleGeometry(0.095, 0.09, 4, 8)),
        hairMat,
      );
      backBob.scale.set(1.16, 1.0, 0.5);
      backBob.position.set(0, -0.04, -0.088);
      this.rdHeadGroup.add(backBob);
    }

    const scleraGeo = getSharedGeo('sclera', () => new THREE.SphereGeometry(0.02, 6, 5));
    const pupilGeo = getSharedGeo('pupil', () => new THREE.SphereGeometry(0.011, 5, 4));
    for (const sx of [-1, 1]) {
      const sclera = makeRdMesh(scleraGeo, scleraMat);
      sclera.scale.set(1.1, isFemale ? 0.82 : 0.75, 0.55);
      sclera.position.set(sx * 0.043, 0.018, 0.106);
      this.rdHeadGroup.add(sclera);
      const pupil = makeRdMesh(pupilGeo, pupilMat);
      pupil.scale.set(1, 1, 0.6);
      pupil.position.set(sx * 0.043, 0.018, 0.114);
      this.rdHeadGroup.add(pupil);
    }
    const rdLip = makeRdMesh(
      getSharedGeo(isFemale ? 'ulip-f' : 'ulip-m', () =>
        new THREE.BoxGeometry(isFemale ? 0.044 : 0.048, 0.008, 0.014),
      ),
      lipMat,
    );
    rdLip.position.set(0, -0.052, 0.109);
    this.rdHeadGroup.add(rdLip);
    void mouthCavityMat;

    if (this.appearance.hasSunglasses) {
      const rdShades = makeRdMesh(
        getSharedGeo('shades', () => new THREE.BoxGeometry(0.17, 0.036, 0.028)),
        glassMat,
      );
      rdShades.position.set(0, 0.018, 0.118);
      this.rdHeadGroup.add(rdShades);
    }

    this.ragdollGroup.add(this.rdPelvisMesh, this.rdTorsoMesh, this.rdHeadGroup);

    const addRdLimb = (
      a: number,
      b: number,
      radius: number,
      len: number,
      mat: THREE.Material,
      slot?: 'shirt' | 'pants',
    ) => {
      const key = `rd-limb-${radius.toFixed(3)}-${len.toFixed(2)}`;
      const mesh = makeRdMesh(
        getSharedGeo(
          key,
          () => new THREE.CapsuleGeometry(radius, Math.max(0.05, len - radius * 1.4), 4, 6),
        ),
        mat,
      );
      this.ragdollGroup.add(mesh);
      this.rdLimbMeshes.push({ mesh, a, b, len, slot });
    };

    addRdLimb(N_L_SHOULDER, N_L_ELBOW, 0.05, 0.28, shirtMat, 'shirt');
    addRdLimb(N_R_SHOULDER, N_R_ELBOW, 0.05, 0.28, shirtMat, 'shirt');
    addRdLimb(N_L_ELBOW, N_L_HAND, 0.042, 0.26, skinMat);
    addRdLimb(N_R_ELBOW, N_R_HAND, 0.042, 0.26, skinMat);
    addRdLimb(N_PELVIS, N_L_KNEE, 0.072, 0.42, pantsMat, 'pants');
    addRdLimb(N_PELVIS, N_R_KNEE, 0.072, 0.42, pantsMat, 'pants');
    addRdLimb(N_L_KNEE, N_L_FOOT, 0.056, 0.41, pantsMat, 'pants');
    addRdLimb(N_R_KNEE, N_R_FOOT, 0.056, 0.41, pantsMat, 'pants');
  }

  public startRagdoll(
    worldVelocity: THREE.Vector3,
    angularImpulse = new THREE.Vector3(),
  ): void {
    this.ensureRagdollVisuals();
    this.root.updateMatrixWorld(true);

    const wp = (obj: THREE.Object3D, out: THREE.Vector3, yOff = 0) => {
      _tmpVec.set(0, yOff, 0);
      obj.localToWorld(_tmpVec);
      out.copy(_tmpVec);
    };

    const p = this.ragdollNodes;
    wp(this.pelvis, p[N_PELVIS].pos);
    wp(this.torso, p[N_CHEST].pos, 0.36);
    wp(this.head, p[N_HEAD].pos, 0.17);
    wp(this.lShoulder, p[N_L_SHOULDER].pos);
    wp(this.rShoulder, p[N_R_SHOULDER].pos);
    wp(this.lElbow, p[N_L_ELBOW].pos);
    wp(this.rElbow, p[N_R_ELBOW].pos);
    wp(this.lElbow, p[N_L_HAND].pos, -0.26);
    wp(this.rElbow, p[N_R_HAND].pos, -0.26);
    wp(this.lKnee, p[N_L_KNEE].pos);
    wp(this.rKnee, p[N_R_KNEE].pos);
    wp(this.lAnkle, p[N_L_FOOT].pos);
    wp(this.rAnkle, p[N_R_FOOT].pos);

    const dtStep = 1 / 60;
    const com = p[N_PELVIS].pos;
    for (let i = 0; i < p.length; i++) {
      // Linear velocity + angular tumble cross product + slight limb spread jitter
      _rel.subVectors(p[i].pos, com);
      _angVel.crossVectors(angularImpulse, _rel);
      p[i].prev
        .copy(p[i].pos)
        .addScaledVector(worldVelocity, -dtStep)
        .addScaledVector(_angVel, -dtStep);
      // Tiny perturbation so limbs flail naturally
      p[i].prev.x += (Math.random() - 0.5) * 0.015;
      p[i].prev.z += (Math.random() - 0.5) * 0.015;
    }

    this.ragdollActive = true;
    this.ragdollSettleTime = 0;
    this.ragdollTotalTime = 0;
    this.animRoot.visible = false;
    this.contactShadow.visible = false;
    this.ragdollGroup.visible = true;
    this.syncRagdollMeshes();
  }

  public stopRagdoll(): THREE.Vector3 {
    const pelvisPos = this.ragdollNodes[N_PELVIS].pos.clone();
    this.ragdollActive = false;
    this.ragdollGroup.visible = false;
    this.animRoot.visible = true;
    this.contactShadow.visible = true;

    // Orient root toward chest-to-pelvis facing or keep current yaw
    this.j.pelvisY = 0.42;
    this.j.pelvisRotX = 0.55;
    this.j.lHipX = -0.65;
    this.j.lKneeX = 1.1;
    this.j.rHipX = -0.45;
    this.j.rKneeX = 0.9;
    return pelvisPos;
  }

  public stepRagdoll(dt: number, world: WorldQuery): { speed: number; waterHit: boolean } {
    const stepDt = Math.min(dt, 0.033);
    const nodes = this.ragdollNodes;
    let totalSpeed = 0;
    let waterHit = false;

    const gravity = -22.0;

    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      _vel.subVectors(n.pos, n.prev);
      const speed = _vel.length() / Math.max(stepDt, 0.001);
      totalSpeed += speed;

      const waterDepth = world.getWaterDepth(n.pos.x, n.pos.z);
      const submerged = n.pos.y < world.waterLevel && waterDepth > 0.05;

      // Air or water drag
      const drag = submerged ? 0.88 : 0.992;
      _vel.multiplyScalar(drag);

      n.prev.copy(n.pos);
      n.pos.add(_vel);

      if (submerged) {
        // Buoyancy pushes body toward water surface
        const depthBelow = world.waterLevel - n.pos.y;
        const buoyancy = Math.min(28, depthBelow * 34);
        n.pos.y += (gravity + buoyancy) * stepDt * stepDt;
        if (speed > 4.5 && n.pos.y > world.waterLevel - 0.35) {
          waterHit = true;
        }
      } else {
        n.pos.y += gravity * stepDt * stepDt;
      }
    }

    // Solve bone distance constraints & environmental collisions
    const radius = 0.11;
    for (let iter = 0; iter < 8; iter++) {
      for (let c = 0; c < this.ragdollConstraints.length; c++) {
        const con = this.ragdollConstraints[c];
        const na = nodes[con.a];
        const nb = nodes[con.b];
        _delta.subVectors(nb.pos, na.pos);
        const dist = _delta.length();
        if (dist < 0.0001) continue;

        // For hip spread constraint, only push apart if too close
        if (con.a === N_L_KNEE && con.b === N_R_KNEE && dist >= con.len) {
          continue;
        }

        const diff = ((dist - con.len) / dist) * con.stiffness;
        const invMassA = 1 / na.mass;
        const invMassB = 1 / nb.mass;
        const sumInv = invMassA + invMassB;
        const wA = invMassA / sumInv;
        const wB = invMassB / sumInv;

        na.pos.addScaledVector(_delta, diff * wA);
        nb.pos.addScaledVector(_delta, -diff * wB);
      }

      // Ground + building collision for every node
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const gh = world.getGroundHeight(n.pos.x, n.pos.z) + radius;
        if (n.pos.y < gh) {
          const vy = n.pos.y - n.prev.y;
          n.pos.y = gh;
          // Asphalt friction on contact
          const vx = (n.pos.x - n.prev.x) * 0.84;
          const vz = (n.pos.z - n.prev.z) * 0.84;
          n.prev.x = n.pos.x - vx;
          n.prev.z = n.pos.z - vz;
          // Slight bounce
          if (vy < -0.08) {
            n.prev.y = n.pos.y + vy * 0.25;
          }
        }

        // Building AABB collisions
        for (let b = 0; b < world.buildings.length; b++) {
          const bld = world.buildings[b];
          if (n.pos.y > bld.height || n.pos.y < (bld.minY ?? 0)) continue;
          const pad = radius + 0.04;
          if (
            n.pos.x > bld.minX - pad &&
            n.pos.x < bld.maxX + pad &&
            n.pos.z > bld.minZ - pad &&
            n.pos.z < bld.maxZ + pad
          ) {
            const dxL = Math.abs(n.pos.x - (bld.minX - pad));
            const dxR = Math.abs(bld.maxX + pad - n.pos.x);
            const dzF = Math.abs(n.pos.z - (bld.minZ - pad));
            const dzB = Math.abs(bld.maxZ + pad - n.pos.z);
            const m = Math.min(dxL, dxR, dzF, dzB);
            if (m === dxL) n.pos.x = bld.minX - pad;
            else if (m === dxR) n.pos.x = bld.maxX + pad;
            else if (m === dzF) n.pos.z = bld.minZ - pad;
            else n.pos.z = bld.maxZ + pad;
          }
        }

        // Clamp world bounds
        n.pos.x = THREE.MathUtils.clamp(n.pos.x, world.worldMin + 4, world.worldMax - 4);
        n.pos.z = THREE.MathUtils.clamp(n.pos.z, world.worldMin + 4, world.worldMax - 4);
      }
    }

    this.ragdollTotalTime += stepDt;
    const avgSpeed = totalSpeed / nodes.length;
    if (avgSpeed < 0.75) {
      this.ragdollSettleTime += stepDt;
    } else {
      this.ragdollSettleTime = Math.max(0, this.ragdollSettleTime - stepDt * 0.5);
    }

    this.syncRagdollMeshes();
    return { speed: avgSpeed, waterHit };
  }

  private syncRagdollMeshes(): void {
    if (!this.rdPelvisMesh || !this.rdTorsoMesh || !this.rdHeadGroup) return;
    const p = this.ragdollNodes;
    // Pelvis
    this.rdPelvisMesh.position.copy(p[N_PELVIS].pos);
    orientBetween(this.rdPelvisMesh, p[N_PELVIS].pos, p[N_CHEST].pos);

    // Torso midpoint between pelvis and chest
    this.rdTorsoMesh.position
      .copy(p[N_PELVIS].pos)
      .lerp(p[N_CHEST].pos, 0.55);
    orientBetween(this.rdTorsoMesh, p[N_PELVIS].pos, p[N_CHEST].pos);

    // Head
    this.rdHeadGroup.position.copy(p[N_HEAD].pos);
    orientBetween(this.rdHeadGroup, p[N_CHEST].pos, p[N_HEAD].pos);

    // Limbs
    for (let i = 0; i < this.rdLimbMeshes.length; i++) {
      const limb = this.rdLimbMeshes[i];
      const pa = p[limb.a].pos;
      const pb = p[limb.b].pos;
      limb.mesh.position.copy(pa).lerp(pb, 0.5);
      orientBetween(limb.mesh, pa, pb);
    }
  }

  public triggerPunch(): void {
    this.punchSide = this.punchSide === 1 ? -1 : 1;
    this.punchTimer = this.punchDuration;
  }

  public setFirstPersonHidden(hidden: boolean): void {
    this.head.visible = !hidden;
  }

  public setDoorReach(amount: number): void {
    this.doorReach = THREE.MathUtils.clamp(amount, 0, 1);
  }

  public setCarjackGrab(amount: number): void {
    this.carjackGrab = THREE.MathUtils.clamp(amount, 0, 1);
  }

  public setStealAnimation(
    action: 'none' | 'elbow_smash' | 'reach_unlock' | 'yank_driver' | 'climb_car' | 'climb_bike',
    progress: number,
  ): void {
    this.stealAction = action;
    this.stealActionProgress = THREE.MathUtils.clamp(progress, 0, 1);
  }

  public setTalkEmotion(emotion: 'calm' | 'angry'): void {
    this.talkEmotion = emotion;
  }

  public triggerStartle(durationSec = 1.35): void {
    this.startleTimer = Math.max(this.startleTimer, durationSec);
  }

  public setUmbrella(active: boolean, colorSeed = 0): void {
    this.umbrellaActive = active;
    if (active) {
      this.umbrellaColorIdx = Math.abs(colorSeed) % 6;
      this.ensureUmbrellaBuilt();
    }
  }

  private ensureUmbrellaBuilt(): void {
    if (this.umbrellaGroup) {
      if (this.umbrellaCanopy) {
        const canopyColors = [0x1e293b, 0x1d4ed8, 0x991b1b, 0x0f766e, 0xb45309, 0x6d28d9];
        const col = canopyColors[this.umbrellaColorIdx % canopyColors.length];
        this.umbrellaCanopy.material = getSharedMat(`umb-canopy-${col.toString(16)}`, () =>
          new THREE.MeshStandardMaterial({
            color: col,
            roughness: 0.58,
            metalness: 0.08,
            side: THREE.DoubleSide,
          }),
        );
      }
      return;
    }

    const umbGroup = new THREE.Group();
    // Anchored in left hand (0, -0.26, 0.015) tilted slightly inward over the head
    umbGroup.position.set(0, -0.26, 0.015);
    umbGroup.rotation.set(Math.PI * 0.48, 0, 0.22);

    const handleMat = getSharedMat('umb-handle', () =>
      new THREE.MeshStandardMaterial({ color: 0x3f2e21, roughness: 0.65, metalness: 0.08 }),
    );
    const shaftMat = getSharedMat('umb-shaft', () =>
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.72 }),
    );
    const canopyColors = [0x1e293b, 0x1d4ed8, 0x991b1b, 0x0f766e, 0xb45309, 0x6d28d9];
    const col = canopyColors[this.umbrellaColorIdx % canopyColors.length];
    const canopyMat = getSharedMat(`umb-canopy-${col.toString(16)}`, () =>
      new THREE.MeshStandardMaterial({
        color: col,
        roughness: 0.58,
        metalness: 0.08,
        side: THREE.DoubleSide,
      }),
    );

    const handleGeo = getSharedGeo('umb-handle', () =>
      new THREE.CylinderGeometry(0.015, 0.015, 0.14, 6),
    );
    const shaftGeo = getSharedGeo('umb-shaft', () =>
      new THREE.CylinderGeometry(0.0085, 0.0085, 0.92, 6),
    );
    const canopyGeo = getSharedGeo('umb-canopy', () =>
      new THREE.ConeGeometry(0.56, 0.2, 8, 1, true),
    );
    const tipGeo = getSharedGeo('umb-tip', () =>
      new THREE.ConeGeometry(0.018, 0.07, 6),
    );

    const handle = new THREE.Mesh(handleGeo, handleMat);
    handle.position.y = -0.02;
    umbGroup.add(handle);

    const shaft = new THREE.Mesh(shaftGeo, shaftMat);
    shaft.position.y = 0.48;
    umbGroup.add(shaft);

    const canopy = new THREE.Mesh(canopyGeo, canopyMat);
    canopy.position.y = 0.86;
    canopy.castShadow = false;
    canopy.receiveShadow = true;
    umbGroup.add(canopy);

    const tip = new THREE.Mesh(tipGeo, shaftMat);
    tip.position.y = 0.99;
    umbGroup.add(tip);

    umbGroup.visible = false;
    this.lElbow.add(umbGroup);
    this.umbrellaGroup = umbGroup;
    this.umbrellaCanopy = canopy;
  }

  public setWeaponPose(
    holdMode: 'none' | 'melee' | 'oneHand' | 'twoHand',
    aiming: boolean,
    aimPitch: number,
    reloading: boolean,
    aimYaw = 0,
  ): void {
    this.weaponHoldMode = holdMode;
    this.weaponAiming = aiming;
    this.weaponAimPitch = aimPitch;
    this.weaponReloading = reloading;
    this.weaponAimYaw = aimYaw;
  }

  public triggerRecoil(strength = 0.25): void {
    this.recoilStrength = strength;
    this.recoilTimer = this.recoilDuration;
  }

  public triggerMeleeSwing(): void {
    this.meleeSwingTimer = this.meleeSwingDuration;
  }

  public setClothingStyle(style: {
    shirtColor: number;
    pantsColor: number;
    shoeColor: number;
    shirtBrand: ShirtBrandId;
  }): void {
    this.appearance.shirtColor = style.shirtColor;
    this.appearance.pantsColor = style.pantsColor;
    this.appearance.shoeColor = style.shoeColor;
    this.appearance.shirtBrand = style.shirtBrand;
    this.shirtBrand = style.shirtBrand;

    const shirtMat = getSharedMat(
      `shirt-${style.shirtColor}`,
      () =>
        new THREE.MeshStandardMaterial({
          color: style.shirtColor,
          roughness: 0.85,
          metalness: 0.05,
        }),
    );
    const pantsMat = getSharedMat(
      `pants-${style.pantsColor}`,
      () =>
        new THREE.MeshStandardMaterial({
          color: style.pantsColor,
          roughness: 0.88,
          metalness: 0.04,
        }),
    );
    const shoeMat = getSharedMat(
      `shoe-${style.shoeColor}`,
      () =>
        new THREE.MeshStandardMaterial({
          color: style.shoeColor,
          roughness: 0.5,
          metalness: 0.08,
        }),
    );

    this.sharedPalette.shirtMat = shirtMat;
    this.sharedPalette.pantsMat = pantsMat;
    this.sharedPalette.shoeMat = shoeMat;

    this.chestMesh.material = shirtMat;
    this.shoulderBar.material = shirtMat;
    this.lUpperArmMesh.material = shirtMat;
    this.rUpperArmMesh.material = shirtMat;
    for (let i = 0; i < this.abBlocks.length; i++) {
      this.abBlocks[i].material = shirtMat;
    }
    if (this.abContourMat) {
      const shirtBaseCol = new THREE.Color(style.shirtColor);
      const abContourColor =
        shirtBaseCol.r + shirtBaseCol.g + shirtBaseCol.b < 0.22
          ? shirtBaseCol.clone().lerp(new THREE.Color(0x475569), 0.28)
          : shirtBaseCol.clone().multiplyScalar(0.72);
      this.abContourMat.color.copy(abContourColor);
    }

    for (let i = 0; i < this.pantsMeshes.length; i++) {
      this.pantsMeshes[i].material = pantsMat;
    }
    for (let i = 0; i < this.shoeMeshes.length; i++) {
      this.shoeMeshes[i].material = shoeMat;
    }

    if (this.rdTorsoMesh) {
      this.rdTorsoMesh.material = shirtMat;
    }
    if (this.rdPelvisMesh) {
      this.rdPelvisMesh.material = pantsMat;
    }
    for (let i = 0; i < this.rdLimbMeshes.length; i++) {
      const item = this.rdLimbMeshes[i];
      if (item.slot === 'shirt') item.mesh.material = shirtMat;
      else if (item.slot === 'pants') item.mesh.material = pantsMat;
    }

    const brandMat = getShirtBrandMaterial(style.shirtBrand);
    if (brandMat) {
      this.backStickerMesh.material = brandMat;
      this.backStickerMesh.visible = true;
    } else {
      this.backStickerMesh.visible = false;
    }
  }

  public setFitnessLevel(level: number): void {
    this.fitnessLevel = THREE.MathUtils.clamp(level, 0, 100);
    const t = THREE.MathUtils.clamp((this.fitnessLevel - 10) / 90, 0, 1);

    // Broaden chest, shoulders & upper arms slightly with strength training
    this.chestMesh.scale.set(
      this.baseChestScaleX * (1 + t * 0.12),
      1,
      this.baseChestScaleZ * (1 + t * 0.1),
    );
    this.backStickerMesh.scale.set(
      this.baseChestScaleX * (1 + t * 0.12) * 1.04,
      1,
      this.baseChestScaleZ * (1 + t * 0.1) * 1.05,
    );
    this.shoulderBar.scale.set(1 + t * 0.12, 1 + t * 0.14, 1 + t * 0.12);
    this.lUpperArmMesh.scale.set(1 + t * 0.24, 1, 1 + t * 0.24);
    this.rUpperArmMesh.scale.set(1 + t * 0.24, 1, 1 + t * 0.24);
    if (this.rdTorsoMesh) {
      this.rdTorsoMesh.scale.set(1 + t * 0.14, 1, 1 + t * 0.12);
    }

    if (this.fitnessLevel < 12) {
      this.torsoSkinGroup.visible = false;
      return;
    }

    this.ensureTorsoSkinBuilt();
    this.torsoSkinGroup.visible = true;
    const visT = THREE.MathUtils.clamp((this.fitnessLevel - 12) / 88, 0.08, 1);
    this.torsoSkinGroup.scale.set(
      this.torsoFitScaleX * (1 + t * 0.12),
      1,
      this.torsoFitScaleZ * (1 + t * 0.1),
    );
    if (this.abContourMat) {
      this.abContourMat.opacity = 0.24 + visT * 0.58;
    }
    for (let i = 0; i < this.abBlocks.length; i++) {
      const blk = this.abBlocks[i];
      if (i < 2) {
        blk.scale.set(0.86 + visT * 0.22, 0.88 + visT * 0.16, 0.42 + visT * 0.72);
      } else {
        const row = Math.floor((i - 2) / 2);
        const rowW = 0.044 - row * 0.004;
        blk.scale.set(
          (rowW / 0.024) * (0.86 + visT * 0.18),
          0.86 + visT * 0.14,
          0.36 + visT * 0.62,
        );
      }
    }
  }

  public updateAnimation(
    state: LocomotionState,
    dt: number,
    horizontalSpeed: number,
    elapsed: number,
    steerInput = 0,
    groundBelow = 0,
    isTalking = false,
    handsUp = false,
    chestClutch = false,
    exerciseKind: 'curls' | 'bag' | 'situps' | null = null,
    driveStyle: 'car' | 'sportbike' | 'chopper' = 'car',
    isHugging = false,
    carryStretcher = false,
  ): void {
    if (this.ragdollActive) return;

    const damp = (cur: number, tgt: number, lambda: number) =>
      THREE.MathUtils.damp(cur, tgt, lambda, dt);

    // Contact shadow fades when airborne, swimming, driving, or lying on stretcher/bed
    const heightAboveGround = Math.max(0, this.root.position.y - groundBelow);
    const inWater =
      state === 'treadWater' || state === 'swim' || state === 'swimSprint';
    const shMat = this.contactShadow.material as THREE.MeshBasicMaterial;
    shMat.opacity =
      inWater || state === 'drive' || state === 'lying'
        ? 0
        : THREE.MathUtils.clamp(0.55 - heightAboveGround * 0.25, 0, 0.55);
    this.contactShadow.position.y = -heightAboveGround + 0.025;

    // Target joint poses
    let tPelvisY = 0.92;
    let tPelvisRotX = 0;
    let tPelvisRotY = 0;
    let tPelvisRotZ = 0;
    let tTorsoX = 0;
    let tTorsoY = 0;
    let tTorsoZ = 0;
    let tHeadX = 0;
    let tHeadY = 0;
    let tHeadZ = 0;

    let tLShX = 0;
    let tLShY = 0;
    let tLShZ = 0.09;
    let tLElX = -0.14;

    let tRShX = 0;
    let tRShY = 0;
    let tRShZ = -0.09;
    let tRElX = -0.14;

    let tLHipX = 0;
    let tLHipZ = 0.02;
    let tLKneeX = 0.04;
    let tLAnkleX = 0;

    let tRHipX = 0;
    let tRHipZ = -0.02;
    let tRKneeX = 0.04;
    let tRAnkleX = 0;

    let blendRate = 14;

    if (chestClutch) {
      // Shot in the heart: double over in chest pain & clutch heart with both hands until death
      const tremble = Math.sin(elapsed * 12) * 0.05;
      const sway = Math.sin(elapsed * 4.2);
      tPelvisY = 0.82 + Math.sin(elapsed * 8.4) * 0.025;
      tPelvisRotX = 0.12;
      tPelvisRotZ = sway * 0.06;
      tTorsoX = 0.34 + Math.sin(elapsed * 6.8) * 0.05;
      tTorsoY = -0.14 + sway * 0.08;
      tTorsoZ = sway * 0.07;
      tHeadX = 0.24 + tremble;
      tHeadY = sway * 0.14;

      // Both hands press tightly against the upper-left chest / heart
      tLShX = -0.96 + tremble;
      tLShY = -0.25;
      tLShZ = -0.34;
      tLElX = -1.68;

      tRShX = -1.08 - tremble;
      tRShY = 0.32;
      tRShZ = 0.52;
      tRElX = -1.56;

      tLHipX = -0.26;
      tLKneeX = 0.46;
      tRHipX = -0.16;
      tRKneeX = 0.34;
      blendRate = 20;
    } else if (isHugging) {
      // Warm friendly embrace: lean chest gently forward and wrap both arms around friend
      const pat = Math.sin(elapsed * 5.2) * 0.06;
      tPelvisY = 0.91;
      tTorsoX = 0.15;
      tHeadX = 0.08;
      tHeadY = 0.16;

      tLShX = -1.32 + pat;
      tLShY = 0.32;
      tLShZ = -0.44;
      tLElX = -1.02 - pat * 0.5;

      tRShX = -1.32 - pat;
      tRShY = -0.32;
      tRShZ = 0.44;
      tRElX = -1.02 + pat * 0.5;

      tLHipZ = 0.05;
      tRHipZ = -0.05;
      blendRate = 13;
    } else if (exerciseKind) {
      if (exerciseKind === 'curls') {
        const repL = Math.sin(elapsed * 5.2);
        const repR = Math.sin(elapsed * 5.2 + Math.PI * 0.85);
        tPelvisY = 0.91 + Math.abs(repL) * 0.012;
        tTorsoX = 0.04;
        tLShX = -0.18;
        tLShZ = 0.18;
        tLElX = -1.05 - repL * 0.85;
        tRShX = -0.18;
        tRShZ = -0.18;
        tRElX = -1.05 - repR * 0.85;
        tLKneeX = 0.08;
        tRKneeX = 0.08;
      } else if (exerciseKind === 'bag') {
        const combo = Math.sin(elapsed * 8.5);
        const snapL = Math.max(0, combo);
        const snapR = Math.max(0, -combo);
        tPelvisY = 0.89;
        tPelvisRotY = -0.28 + combo * 0.12;
        tTorsoX = 0.16;
        tTorsoY = (snapR - snapL) * 0.45;
        tLShX = THREE.MathUtils.lerp(-0.95, -1.62, snapL);
        tLShZ = 0.16;
        tLElX = THREE.MathUtils.lerp(-1.55, -0.12, snapL);
        tRShX = THREE.MathUtils.lerp(-0.95, -1.62, snapR);
        tRShZ = -0.16;
        tRElX = THREE.MathUtils.lerp(-1.55, -0.12, snapR);
        tLHipX = -0.22;
        tLKneeX = 0.34;
        tRHipX = 0.12;
        tRKneeX = 0.22;
      } else {
        // Situps / Ab Crunches
        const crunch = (Math.sin(elapsed * 4.4) + 1) * 0.5;
        tPelvisY = 0.34;
        tPelvisRotX = -1.12;
        tTorsoX = 0.65 - crunch * 0.85;
        tHeadX = 0.35 - crunch * 0.22;
        tLShX = -1.75;
        tLShZ = 0.45;
        tLElX = -1.85;
        tRShX = -1.75;
        tRShZ = -0.45;
        tRElX = -1.85;
        tLHipX = -0.82;
        tLKneeX = 1.68;
        tRHipX = -0.82;
        tRKneeX = 1.68;
      }
      blendRate = 18;
    } else if (state === 'idle') {
      const tIdle = elapsed + this.idleSeed;
      const breath = Math.sin(tIdle * 2.15);
      const deepBreath = Math.sin(tIdle * 0.92);
      const weightShift = Math.sin(tIdle * 0.68);
      const stanceBias = Math.sin(tIdle * 0.34);

      tPelvisY = 0.916 + breath * 0.009 + Math.abs(weightShift) * 0.005;
      tPelvisRotY = stanceBias * 0.055;
      tPelvisRotZ = weightShift * 0.028;
      tTorsoX = 0.024 + breath * 0.018 + deepBreath * 0.01;
      tTorsoY = -stanceBias * 0.045;
      tTorsoZ = -weightShift * 0.024;

      // Natural asymmetric idle leg stance (weight shifts gently between feet)
      const shiftL = Math.max(0, weightShift);
      const shiftR = Math.max(0, -weightShift);
      tLHipX = -0.04 - shiftR * 0.055;
      tLHipZ = 0.032 + shiftR * 0.012;
      tLKneeX = 0.06 + shiftR * 0.095;
      tLAnkleX = -0.02 - shiftR * 0.04;

      tRHipX = -0.04 - shiftL * 0.055;
      tRHipZ = -0.032 - shiftL * 0.012;
      tRKneeX = 0.06 + shiftL * 0.095;
      tRAnkleX = -0.02 - shiftL * 0.04;

      if (handsUp) {
        const tremble = Math.sin(elapsed * 9.5) * 0.06;
        tTorsoX = -0.06;
        tHeadX = -0.05;
        tHeadY = Math.sin(elapsed * 3.1) * 0.14;
        tLShX = -2.35 + tremble;
        tLShZ = 0.42;
        tLElX = -0.82;
        tRShX = -2.35 - tremble;
        tRShZ = -0.42;
        tRElX = -0.82;
        blendRate = 18;
      } else if (isTalking) {
        const angry = this.talkEmotion === 'angry';
        tHeadX = Math.sin(elapsed * (angry ? 7.6 : 5.2)) * (angry ? 0.12 : 0.08);
        tHeadY = Math.sin(elapsed * (angry ? 3.8 : 2.6)) * (angry ? 0.24 : 0.16);
        tHeadZ = Math.sin(elapsed * (angry ? 3.0 : 1.9)) * (angry ? 0.07 : 0.04);
        tTorsoY = Math.sin(elapsed * (angry ? 4.2 : 2.2)) * (angry ? 0.15 : 0.06);
        tRShX = (angry ? -0.92 : -0.42) + Math.sin(elapsed * (angry ? 7.2 : 4.3)) * (angry ? 0.34 : 0.16);
        tRShZ = angry ? -0.24 : -0.16;
        tRElX = (angry ? -0.78 : -1.08) + Math.cos(elapsed * (angry ? 7.2 : 4.3)) * (angry ? 0.42 : 0.26);
        tLShX = (angry ? -0.68 : -0.22) + Math.cos(elapsed * (angry ? 6.0 : 3.4)) * (angry ? 0.28 : 0.1);
        tLShZ = angry ? 0.22 : 0.14;
        tLElX = (angry ? -0.82 : -0.78) + Math.sin(elapsed * (angry ? 6.0 : 3.4)) * (angry ? 0.32 : 0.18);
      } else {
        // Relaxed street idle cycle (~10s): casual head scan & shoulder loosen roll (no wrist/watch glance)
        const cycle = tIdle % 10.2;
        const lookWave = Math.sin(tIdle * 0.58) * 0.14 + Math.sin(tIdle * 0.27) * 0.09;
        tHeadX = breath * 0.015;
        tHeadY = lookWave;
        tHeadZ = -weightShift * 0.035;

        // Relaxed arms gently breathing & swinging with torso weight shift
        tLShX = 0.04 + Math.sin(tIdle * 1.1) * 0.03 - weightShift * 0.025;
        tLShZ = 0.11 + breath * 0.016;
        tLElX = -0.22 - Math.max(0, breath) * 0.04;

        tRShX = 0.04 - Math.sin(tIdle * 1.1) * 0.03 + weightShift * 0.025;
        tRShZ = -0.11 - breath * 0.016;
        tRElX = -0.22 - Math.max(0, -breath) * 0.04;

        if (this.weaponHoldMode === 'none' && cycle > 6.5 && cycle < 8.6) {
          // Loosen neck & roll right shoulder back while scanning the street
          const sRoll = Math.sin(((cycle - 6.5) / 2.1) * Math.PI);
          tTorsoY += sRoll * 0.09;
          tHeadY = THREE.MathUtils.lerp(tHeadY, -0.28, sRoll);
          tHeadZ = THREE.MathUtils.lerp(tHeadZ, 0.09, sRoll);
          tRShX = THREE.MathUtils.lerp(tRShX, -0.22, sRoll);
          tRShZ = THREE.MathUtils.lerp(tRShZ, -0.21, sRoll);
          tRElX = THREE.MathUtils.lerp(tRElX, -0.65, sRoll);
        }
        blendRate = 9;
      }
    } else if (state === 'walk' || state === 'wade') {
      const isWade = state === 'wade';
      const cadence = Math.max(1.9, horizontalSpeed * (isWade ? 2.45 : 2.95));
      this.phase += dt * cadence;
      const p = this.phase;
      const s = Math.sin(p);
      const c = Math.cos(p);

      // Revamped figure-8 human gait with crisp counter-rotation & hip drop
      tPelvisY = (isWade ? 0.87 : 0.918) + Math.abs(c) * 0.042;
      tPelvisRotY = s * 0.085;
      tPelvisRotZ = c * 0.052;
      tTorsoX = isWade ? 0.15 : 0.075;
      tTorsoY = -s * 0.115;
      tTorsoZ = -c * 0.032;
      tHeadX = -tTorsoX * 0.55;
      tHeadZ = c * 0.015;

      const strideAmp = isWade ? 0.6 : 0.54;
      tLHipX = -s * strideAmp;
      tRHipX = s * strideAmp;

      tLKneeX = Math.max(0.06, c * (isWade ? 1.08 : 0.78) + 0.14);
      tRKneeX = Math.max(0.06, -c * (isWade ? 1.08 : 0.78) + 0.14);

      tLAnkleX = s * 0.29 - tLKneeX * 0.24;
      tRAnkleX = -s * 0.29 - tRKneeX * 0.24;

      const armAmp = isWade ? 0.54 : 0.48;
      tLShX = s * armAmp;
      tRShX = -s * armAmp;
      tLShZ = isWade ? 0.34 : 0.11;
      tRShZ = isWade ? -0.34 : -0.11;
      tLElX = -0.28 - Math.max(0, -s) * 0.38;
      tRElX = -0.28 - Math.max(0, s) * 0.38;

      if (isTalking) {
        const angry = this.talkEmotion === 'angry';
        tHeadX += Math.sin(elapsed * (angry ? 7.0 : 5.0)) * (angry ? 0.1 : 0.07);
        tHeadY += Math.sin(elapsed * (angry ? 3.4 : 2.5)) * (angry ? 0.2 : 0.14);
      }
      blendRate = 16;
    } else if (state === 'run') {
      const cadence = Math.max(6.8, horizontalSpeed * 1.9);
      this.phase += dt * cadence;
      const p = this.phase;
      const s = Math.sin(p);
      const c = Math.cos(p);

      tPelvisY = 0.885 + Math.abs(c) * 0.082;
      tPelvisRotY = s * 0.16;
      tPelvisRotZ = c * 0.06;
      tTorsoX = 0.31; // Athletic forward drive lean
      tTorsoY = -s * 0.22;
      tTorsoZ = -c * 0.045;
      tHeadX = -0.23;

      // Explosive knee drive & push-off extension
      tLHipX = -s * 0.94 - 0.12;
      tRHipX = s * 0.94 - 0.12;
      tLKneeX = Math.max(0.12, c * 1.24 + 0.34);
      tRKneeX = Math.max(0.12, -c * 1.24 + 0.34);
      tLAnkleX = s * 0.36 - 0.14;
      tRAnkleX = -s * 0.36 - 0.14;

      // Pumping 90-degree bent sprint arms
      tLShX = s * 1.02;
      tRShX = -s * 1.02;
      tLShZ = 0.15;
      tRShZ = -0.15;
      tLElX = -1.42 + s * 0.26;
      tRElX = -1.42 - s * 0.26;
      blendRate = 18;
    } else if (state === 'jump' || state === 'fall') {
      tPelvisY = 0.94;
      tTorsoX = 0.2;
      tTorsoZ = state === 'fall' ? Math.sin(elapsed * 7.5) * 0.04 : 0;
      tHeadX = -0.1;
      tLHipX = -0.58;
      tLKneeX = 0.94;
      tRHipX = -0.22;
      tRKneeX = 0.5;
      tLShX = -0.82;
      tLShZ = 0.56;
      tLElX = -0.65;
      tRShX = -0.52;
      tRShZ = -0.56;
      tRElX = -0.65;
      blendRate = 11;
    } else if (state === 'treadWater') {
      this.phase += dt * 3.6;
      const p = this.phase;
      const bob = Math.sin(p * 0.8) * 0.05;
      tPelvisY = 0.32 + bob;
      tPelvisRotX = 0.14;
      tTorsoX = 0.1;
      tHeadX = -0.18;

      // Gentle scissor / flutter kick underwater
      tLHipX = Math.sin(p) * 0.42 - 0.15;
      tRHipX = -Math.sin(p) * 0.42 - 0.15;
      tLKneeX = 0.48 + Math.cos(p) * 0.32;
      tRKneeX = 0.48 - Math.cos(p) * 0.32;

      // Sculling hands out to sides
      tLShX = -0.45 + Math.sin(p) * 0.25;
      tLShZ = 0.65 + Math.cos(p) * 0.22;
      tLElX = -0.75;
      tRShX = -0.45 - Math.sin(p) * 0.25;
      tRShZ = -0.65 - Math.cos(p) * 0.22;
      tRElX = -0.75;
      blendRate = 8;
    } else if (state === 'swim' || state === 'swimSprint') {
      const fast = state === 'swimSprint';
      const strokeSpeed = fast ? 6.2 : 4.4;
      this.phase += dt * strokeSpeed;
      const p = this.phase;

      // Horizontal freestyle crawl body orientation right at water surface
      tPelvisY = 0.38 + Math.sin(p * 2) * 0.03;
      tPelvisRotX = 1.34; // Pitch body horizontal (+Y torso points forward +Z)
      tPelvisRotZ = Math.sin(p) * 0.34; // Natural shoulder/hip roll per stroke
      tTorsoX = 0.06;
      tTorsoY = Math.cos(p) * 0.12;
      // Lift head slightly & turn gently to breathe every stroke
      tHeadX = -0.82;
      tHeadY = Math.max(0, Math.sin(p)) * 0.28;

      // Alternating 360-degree freestyle crawl arm strokes
      const armCrawl = (phaseOffset: number, side: 1 | -1) => {
        const a = p + phaseOffset;
        const s = Math.sin(a);
        const c = Math.cos(a);
        // s > 0: recovery phase above water; s < 0: underwater pull phase
        const shX = -Math.PI * 0.5 - a % (Math.PI * 2);
        // Smooth continuous circular pitch using sin/cos reconstruction:
        // Use unwrapped angle? Simpler: atan2(sin, cos) is continuous if passed directly to quaternion,
        // OR use direct continuous circular motion via rotX = -a!
        // Since joint damping tracks target, continuous wrapping would jump at 2PI.
        // Instead drive shoulder pitch directly around -1.4..+0.9 with outward sweep:
        const pitch = -1.15 - c * 1.45;
        const abduct = side * (0.28 + Math.max(0, s) * 0.45);
        const elbow = -0.22 - Math.max(0, s) * 1.15 - Math.max(0, -c) * 0.35;
        return { pitch, abduct, elbow };
      };

      const lArm = armCrawl(0, 1);
      const rArm = armCrawl(Math.PI, -1);

      tLShX = lArm.pitch;
      tLShZ = lArm.abduct;
      tLElX = lArm.elbow;

      tRShX = rArm.pitch;
      tRShZ = rArm.abduct;
      tRElX = rArm.elbow;

      // High-frequency rhythmic flutter kick
      const kick = Math.sin(p * 3);
      const kickCos = Math.cos(p * 3);
      tLHipX = kick * 0.32;
      tRHipX = -kick * 0.32;
      tLKneeX = 0.22 + Math.max(0, kickCos) * 0.36;
      tRKneeX = 0.22 + Math.max(0, -kickCos) * 0.36;
      tLAnkleX = 0.35; // Pointed swimmer toes
      tRAnkleX = 0.35;
      blendRate = 10;
    } else if (state === 'drive') {
      if (driveStyle === 'sportbike') {
        const stopped = horizontalSpeed < 0.85;
        tPelvisY = 0.44;
        tTorsoX = 0.46; // Aggressive forward tuck
        tHeadX = -0.36;
        tHeadY = steerInput * 0.14;

        // Straddle tank + rearset footpegs (left foot plants on asphalt when stopped)
        tLHipX = stopped ? -0.52 : -1.05;
        tLHipZ = stopped ? 0.42 : 0.34;
        tLKneeX = stopped ? 0.58 : 1.62;
        tLAnkleX = stopped ? -0.06 : -0.25;

        tRHipX = -1.05;
        tRHipZ = -0.34;
        tRKneeX = 1.62;
        tRAnkleX = -0.25;

        // Hands on low clip-on handlebars
        tLShX = -1.12 + steerInput * 0.14;
        tLShZ = 0.12;
        tLElX = -0.42;
        tRShX = -1.12 - steerInput * 0.14;
        tRShZ = -0.12;
        tRElX = -0.42;
        blendRate = 18;
      } else if (driveStyle === 'chopper') {
        const stopped = horizontalSpeed < 0.85;
        tPelvisY = 0.42;
        tTorsoX = -0.06; // Laid-back cruiser posture
        tHeadX = 0.05;
        tHeadY = steerInput * 0.16;

        // Forward cruiser pegs (left boot touches down when stopped)
        tLHipX = stopped ? -0.54 : -1.18;
        tLHipZ = stopped ? 0.44 : 0.36;
        tLKneeX = stopped ? 0.6 : 0.92;
        tLAnkleX = stopped ? -0.06 : -0.15;

        tRHipX = -1.18;
        tRHipZ = -0.36;
        tRKneeX = 0.92;
        tRAnkleX = -0.15;

        // Hands up on wide cruiser bars
        tLShX = -1.12 + steerInput * 0.16;
        tLShZ = 0.24;
        tLElX = -0.38;
        tRShX = -1.12 - steerInput * 0.16;
        tRShZ = -0.24;
        tRElX = -0.38;
        blendRate = 18;
      } else {
        tPelvisY = 0.46;
        tTorsoX = -0.14; // Reclined in car seat
        tHeadX = 0.1;
        tHeadY = steerInput * 0.18;

        tLHipX = -1.42;
        tLKneeX = 1.38;
        tRHipX = -1.42;
        tRKneeX = 1.38;

        // Hands on steering wheel
        tLShX = -0.82 + steerInput * 0.22;
        tLShZ = -0.12;
        tLElX = -0.52;
        tRShX = -0.82 - steerInput * 0.22;
        tRShZ = 0.12;
        tRElX = -0.52;
        blendRate = 18;
      }
    } else if (state === 'crouch') {
      const peeking = this.weaponAiming || this.recoilTimer > 0;
      const crouchMoving = horizontalSpeed > 0.25;
      if (crouchMoving) {
        this.phase += dt * Math.max(2.2, horizontalSpeed * 2.4);
      }
      const crouchStride = crouchMoving ? Math.sin(this.phase) : 0;
      const crouchOpp = -crouchStride;
      const crouchLiftL = crouchMoving ? Math.max(0, Math.cos(this.phase)) : 0;
      const crouchLiftR = crouchMoving ? Math.max(0, -Math.cos(this.phase)) : 0;
      const breath = Math.sin(elapsed * 2.4) * 0.008;
      tPelvisY =
        (peeking ? 0.69 : crouchMoving ? 0.56 + Math.abs(crouchStride) * 0.028 : 0.54) +
        breath;
      tPelvisRotX = peeking ? 0.08 : 0.14;
      tPelvisRotZ = crouchMoving ? crouchStride * 0.04 : 0;
      tTorsoX = peeking ? 0.16 : crouchMoving ? 0.36 : 0.34;
      tTorsoY = crouchMoving ? -crouchStride * 0.1 : 0;
      tHeadX = peeking ? -0.14 : -0.22;
      tHeadY = isTalking ? Math.sin(elapsed * 4.5) * 0.18 : 0;

      // Low bent stance behind cover, or smooth crouch-walk stride when moving
      tLHipX = (peeking ? -0.92 : -1.24) + crouchStride * 0.42;
      tLKneeX = (peeking ? 1.48 : 1.92) - crouchLiftL * 0.32;
      tLAnkleX = (peeking ? -0.42 : -0.52) - crouchStride * 0.16;

      tRHipX = (peeking ? -0.62 : -0.82) + crouchOpp * 0.42;
      tRKneeX = (peeking ? 1.28 : 1.72) - crouchLiftR * 0.32;
      tRAnkleX = (peeking ? -0.45 : -0.56) - crouchOpp * 0.16;

      tLShX = -0.35 + crouchOpp * 0.22;
      tLShZ = 0.16;
      tLElX = -0.95;
      tRShX = -0.35 + crouchStride * 0.22;
      tRShZ = -0.16;
      tRElX = -0.95;
      blendRate = crouchMoving ? 14 : 16;
    } else if (state === 'getUp') {
      tPelvisY = 0.78;
      tPelvisRotX = 0.22;
      tTorsoX = 0.25;
      tLHipX = -0.45;
      tLKneeX = 0.75;
      tRHipX = -0.25;
      tRKneeX = 0.45;
      tLShX = -0.35;
      tRShX = -0.35;
      blendRate = 7;
    } else if (state === 'lying') {
      // Supine patient resting face-up on ambulance stretcher or hospital bed
      const breath = Math.sin(elapsed * 2.2) * 0.015;
      tPelvisY = 0.17;
      tPelvisRotX = -Math.PI * 0.5;
      tTorsoX = 0.02 + breath;
      tHeadX = -0.06;
      tLShX = 0.08;
      tLShZ = 0.16;
      tLElX = -0.18;
      tRShX = 0.08;
      tRShZ = -0.16;
      tRElX = -0.18;
      tLHipX = -0.02;
      tLKneeX = 0.06;
      tRHipX = -0.02;
      tRKneeX = 0.06;
      blendRate = 18;
    }

    if (carryStretcher && (state === 'idle' || state === 'walk' || state === 'run')) {
      const bob = state === 'idle' ? 0 : Math.sin(this.phase * 2) * 0.03;
      tLShX = -0.82 + bob;
      tLShZ = 0.14;
      tLElX = -0.58;
      tRShX = -0.82 + bob;
      tRShZ = -0.14;
      tRElX = -0.58;
      blendRate = 18;
    }

    // Upper-body Punch Combo Overlay (works standing, walking, or running)
    if (this.punchTimer > 0) {
      this.punchTimer = Math.max(0, this.punchTimer - dt);
      const progress = 1 - this.punchTimer / this.punchDuration; // 0 -> 1
      // Strike curve: quick snap forward peaking around progress = 0.42
      const snap =
        progress < 0.42
          ? Math.sin((progress / 0.42) * (Math.PI * 0.5))
          : Math.cos(((progress - 0.42) / 0.58) * (Math.PI * 0.5));

      const isLeft = this.punchSide === 1;
      tPelvisRotY += (isLeft ? -0.18 : 0.18) * snap;
      tTorsoX += 0.26 * snap;
      tTorsoY += (isLeft ? -0.68 : 0.68) * snap;
      tHeadY += (isLeft ? 0.28 : -0.28) * snap;

      if (isLeft) {
        tLShX = THREE.MathUtils.lerp(tLShX, -1.64, snap);
        tLShZ = THREE.MathUtils.lerp(tLShZ, -0.14, snap);
        tLElX = THREE.MathUtils.lerp(tLElX, -0.05, snap);
        // Right hand guards chin
        tRShX = THREE.MathUtils.lerp(tRShX, -0.88, snap);
        tRShZ = THREE.MathUtils.lerp(tRShZ, -0.18, snap);
        tRElX = THREE.MathUtils.lerp(tRElX, -1.82, snap);
      } else {
        tRShX = THREE.MathUtils.lerp(tRShX, -1.64, snap);
        tRShZ = THREE.MathUtils.lerp(tRShZ, 0.14, snap);
        tRElX = THREE.MathUtils.lerp(tRElX, -0.05, snap);
        // Left hand guards chin
        tLShX = THREE.MathUtils.lerp(tLShX, -0.88, snap);
        tLShZ = THREE.MathUtils.lerp(tLShZ, 0.18, snap);
        tLElX = THREE.MathUtils.lerp(tLElX, -1.82, snap);
      }
      blendRate = 28;
    }

    if (this.doorReach > 0.01) {
      const dr = this.doorReach;
      tTorsoX += 0.16 * dr;
      tTorsoY += 0.22 * dr;
      tLShX = THREE.MathUtils.lerp(tLShX, -1.14, dr);
      tLShZ = THREE.MathUtils.lerp(tLShZ, 0.24, dr);
      tLElX = THREE.MathUtils.lerp(tLElX, -0.42, dr);
      blendRate = Math.max(blendRate, 20);
    }

    if (this.carjackGrab > 0.01) {
      const cg = this.carjackGrab;
      tTorsoX += 0.28 * cg;
      tTorsoY -= 0.42 * cg;
      tHeadX -= 0.1 * cg;
      tHeadY += 0.22 * cg;
      tLShX = THREE.MathUtils.lerp(tLShX, -1.48, cg);
      tLShZ = THREE.MathUtils.lerp(tLShZ, 0.05, cg);
      tLElX = THREE.MathUtils.lerp(tLElX, -0.82, cg);
      tRShX = THREE.MathUtils.lerp(tRShX, -1.42, cg);
      tRShZ = THREE.MathUtils.lerp(tRShZ, -0.08, cg);
      tRElX = THREE.MathUtils.lerp(tRElX, -0.78, cg);
      blendRate = Math.max(blendRate, 24);
    }

    if (this.stealAction !== 'none') {
      const p = this.stealActionProgress;
      if (this.stealAction === 'elbow_smash') {
        // Cock back shoulder, then smash right elbow straight through the window glass
        const windup = p < 0.35 ? p / 0.35 : 1;
        const strike = p < 0.35 ? 0 : Math.sin(Math.min(1, (p - 0.35) / 0.42) * Math.PI);
        const follow = Math.max(0, (p - 0.6) / 0.4);
        tPelvisY = 0.88 - strike * 0.04;
        tPelvisRotY = -0.22 * windup + 0.56 * strike;
        tLHipX = -0.34;
        tLKneeX = 0.48;
        tRHipX = 0.22;
        tRKneeX = 0.24;
        tTorsoX = 0.14 + 0.22 * strike;
        tTorsoY = -0.45 * windup + 0.92 * strike - 0.2 * follow;
        tHeadX = -0.14 + 0.16 * strike;
        tHeadY = -0.18 * strike;
        tRShX = THREE.MathUtils.lerp(-0.92, -1.48, strike);
        tRShZ = THREE.MathUtils.lerp(-0.46, 0.16, strike);
        tRElX = THREE.MathUtils.lerp(-1.95, -1.55, strike);
        tLShX = -0.78;
        tLShZ = 0.22;
        tLElX = -1.15;
        blendRate = 28;
      } else if (this.stealAction === 'reach_unlock') {
        // Reach right arm inside shattered window to pop interior door handle & brace left hand on roof
        const reach = Math.sin(Math.min(1, p) * Math.PI);
        tPelvisY = 0.87;
        tTorsoX = 0.24 * reach;
        tTorsoY = -0.22 * reach;
        tHeadX = 0.18 * reach;
        tRShX = THREE.MathUtils.lerp(tRShX, -1.32, reach);
        tRShZ = THREE.MathUtils.lerp(tRShZ, -0.08, reach);
        tRElX = THREE.MathUtils.lerp(tRElX, -0.38, reach);
        tLShX = THREE.MathUtils.lerp(tLShX, -1.08, reach);
        tLShZ = THREE.MathUtils.lerp(tLShZ, 0.22, reach);
        tLElX = THREE.MathUtils.lerp(tLElX, -0.62, reach);
        tLHipX = -0.22;
        tLKneeX = 0.36;
        blendRate = 22;
      } else if (this.stealAction === 'yank_driver') {
        // Two-handed aggressive driver grab + rotational rip sideways out of cabin
        const grip = Math.min(1, p / 0.28);
        const rip = THREE.MathUtils.smoothstep(p, 0.22, 0.78);
        const brace = Math.sin(p * Math.PI);
        tPelvisY = 0.85 - brace * 0.04;
        tPelvisRotY = THREE.MathUtils.lerp(0.18, -0.68, rip) * grip;
        tPelvisRotZ = -0.09 * rip;
        tLHipX = -0.42 * brace;
        tLKneeX = 0.64 * brace;
        tRHipX = 0.16 * brace;
        tRKneeX = 0.32 * brace;
        tTorsoX = 0.32 * brace - 0.16 * rip;
        tTorsoY = THREE.MathUtils.lerp(0.38, -0.78, rip) * grip;
        tHeadX = -0.1 * brace;
        tHeadY = THREE.MathUtils.lerp(-0.2, 0.38, rip);
        tLShX = THREE.MathUtils.lerp(tLShX, -1.48 + rip * 0.42, grip);
        tLShZ = THREE.MathUtils.lerp(tLShZ, 0.08, grip);
        tLElX = THREE.MathUtils.lerp(tLElX, -0.72 - rip * 0.45, grip);
        tRShX = THREE.MathUtils.lerp(tRShX, -1.46 + rip * 0.36, grip);
        tRShZ = THREE.MathUtils.lerp(tRShZ, -0.12, grip);
        tRElX = THREE.MathUtils.lerp(tRElX, -0.68 - rip * 0.45, grip);
        blendRate = 28;
      } else if (this.stealAction === 'climb_car') {
        // Leg-first duck under roofline + smooth pivot into bucket seat
        const duck = Math.sin(p * Math.PI);
        const sit = THREE.MathUtils.smoothstep(p, 0.25, 1.0);
        const stepLeg = Math.sin(Math.min(1, p / 0.62) * Math.PI);
        tPelvisY = THREE.MathUtils.lerp(0.86, 0.48, sit);
        tPelvisRotY = THREE.MathUtils.lerp(-0.45, 0, sit);
        tTorsoX = 0.32 * duck - 0.12 * sit;
        tTorsoY = 0.24 * duck * (1 - sit);
        tHeadX = 0.24 * duck + 0.08 * sit;
        // Right leg leads over doorsill, left leg follows cleanly
        tRHipX = THREE.MathUtils.lerp(-0.45, -1.4, sit) - stepLeg * 0.32;
        tRKneeX = THREE.MathUtils.lerp(0.75, 1.38, sit) + stepLeg * 0.35;
        tLHipX = THREE.MathUtils.lerp(-0.18, -1.4, sit);
        tLKneeX = THREE.MathUtils.lerp(0.32, 1.38, sit);
        // Right arm grabs wheel/dash while left arm reaches to pull door shut
        tRShX = THREE.MathUtils.lerp(-0.55, -0.84, sit);
        tRShZ = 0.08;
        tRElX = -0.62;
        tLShX = THREE.MathUtils.lerp(-0.98, -0.82, sit);
        tLShZ = THREE.MathUtils.lerp(0.34, -0.12, sit);
        tLElX = THREE.MathUtils.lerp(-0.48, -0.54, sit);
        blendRate = 22;
      } else if (this.stealAction === 'climb_bike') {
        // High leg-over-saddle mount onto motorcycle/scooter
        const legArc = Math.sin(p * Math.PI);
        const seatDrop = THREE.MathUtils.smoothstep(p, 0.35, 1.0);
        tPelvisY = THREE.MathUtils.lerp(0.88, 0.44, seatDrop) + legArc * 0.08;
        tTorsoX = 0.24 * legArc;
        tRHipX = THREE.MathUtils.lerp(-0.35, -1.08, seatDrop) - legArc * 0.45;
        tRHipZ = -0.34 - legArc * 0.58;
        tRKneeX = THREE.MathUtils.lerp(0.45, 1.45, seatDrop);
        tLHipX = THREE.MathUtils.lerp(-0.2, -1.02, seatDrop);
        tLHipZ = 0.36;
        tLKneeX = THREE.MathUtils.lerp(0.25, 1.4, seatDrop);
        tLShX = -1.08;
        tLShZ = 0.18;
        tLElX = -0.45;
        tRShX = -1.08;
        tRShZ = -0.18;
        tRElX = -0.45;
        blendRate = 22;
      }
    }

    // Startle flinch overlay (reacting to loud horns, revving engines, tire screeches, crashes)
    if (this.startleTimer > 0) {
      this.startleTimer = Math.max(0, this.startleTimer - dt);
      const flinch = Math.min(1, this.startleTimer * 2.2);
      tTorsoX = THREE.MathUtils.lerp(tTorsoX, -0.14, flinch * 0.8);
      tHeadX = THREE.MathUtils.lerp(tHeadX, -0.18, flinch * 0.85);
      tHeadY += Math.sin(elapsed * 11) * 0.12 * flinch;
      if (this.punchTimer <= 0 && this.weaponHoldMode === 'none') {
        tRShX = THREE.MathUtils.lerp(tRShX, -1.16, flinch * 0.9);
        tRShZ = THREE.MathUtils.lerp(tRShZ, -0.18, flinch * 0.9);
        tRElX = THREE.MathUtils.lerp(tRElX, -1.68, flinch * 0.9);
      }
      blendRate = Math.max(blendRate, 20);
    }

    // Rain Umbrella Pose Overlay (left arm holds upright overhead while dry/calm)
    const canShowUmbrella =
      this.umbrellaActive &&
      (state === 'idle' || state === 'walk' || state === 'wade' || state === 'run') &&
      !handsUp &&
      !chestClutch &&
      !exerciseKind &&
      this.punchTimer <= 0 &&
      this.weaponHoldMode === 'none' &&
      this.doorReach <= 0.01;
    this.umbrellaOpenAmt = damp(this.umbrellaOpenAmt, canShowUmbrella ? 1 : 0, 12);
    if (this.umbrellaGroup) {
      const showUmb = this.umbrellaOpenAmt > 0.04;
      this.umbrellaGroup.visible = showUmb;
      if (showUmb && this.umbrellaCanopy) {
        const canopyScale = 0.28 + 0.72 * this.umbrellaOpenAmt;
        this.umbrellaCanopy.scale.set(canopyScale, 1, canopyScale);
      }
    }
    if (canShowUmbrella) {
      const walkBob = state === 'walk' || state === 'run' ? Math.sin(this.phase) * 0.04 : 0;
      tLShX = -0.82 + walkBob;
      tLShY = 0;
      tLShZ = 0.08;
      tLElX = -0.75 - walkBob * 0.5;
    }

    // Upper-body Weapon Hold / Aim / Recoil / Reload / Bat Swing Overlay
    if (this.recoilTimer > 0) this.recoilTimer = Math.max(0, this.recoilTimer - dt);
    if (this.meleeSwingTimer > 0) this.meleeSwingTimer = Math.max(0, this.meleeSwingTimer - dt);

    const canHoldWeaponPose =
      state === 'idle' ||
      state === 'walk' ||
      state === 'run' ||
      state === 'crouch' ||
      state === 'wade' ||
      state === 'jump' ||
      state === 'fall';

    if (
      state === 'drive' &&
      this.weaponHoldMode !== 'none' &&
      (this.weaponAiming || this.weaponReloading)
    ) {
      const recoilNorm = this.recoilTimer > 0 ? this.recoilTimer / this.recoilDuration : 0;
      const recoilKick = Math.sin(recoilNorm * Math.PI) * this.recoilStrength;
      const clampedPitch = THREE.MathUtils.clamp(this.weaponAimPitch, -0.55, 0.55);
      const aimYaw = THREE.MathUtils.clamp(this.weaponAimYaw, -Math.PI, Math.PI);

      // Left hand keeps steady on steering wheel / handlebar while right arm aims/reloads
      tLShX = (driveStyle === 'car' ? -0.82 : -1.12) + steerInput * 0.18;
      tLShZ = driveStyle === 'car' ? -0.12 : driveStyle === 'chopper' ? 0.24 : 0.12;
      tLElX = driveStyle === 'car' ? -0.52 : -0.4;

      if (this.weaponReloading) {
        const pulse = Math.sin(elapsed * 14) * 0.14;
        tTorsoX = 0.04;
        tTorsoY = 0.12;
        tRShX = -0.88;
        tRShZ = 0.26;
        tRElX = -1.18 + pulse;
      } else {
        // Seated driver/passenger swivels upper body out the window toward target
        const pelvisSwivel = THREE.MathUtils.clamp(aimYaw * 0.34, -0.95, 0.95);
        const torsoSwivel = THREE.MathUtils.clamp((aimYaw - pelvisSwivel) * 0.58, -1.1, 1.1);
        const armResidual = THREE.MathUtils.clamp(
          aimYaw - pelvisSwivel - torsoSwivel,
          -1.45,
          1.45,
        );

        tPelvisRotY = pelvisSwivel;
        tTorsoX = 0.06;
        tTorsoY = torsoSwivel;
        tHeadX = clampedPitch * 0.35;
        tHeadY = THREE.MathUtils.clamp(
          (aimYaw - pelvisSwivel - torsoSwivel) * 0.4,
          -0.6,
          0.6,
        );

        tRShX = -1.52 + clampedPitch - recoilKick;
        tRShZ = armResidual;
        tRElX = -0.06 - recoilKick * 0.45;
      }
      blendRate = 20;
    } else if (canHoldWeaponPose && this.weaponHoldMode !== 'none' && this.punchTimer <= 0) {
      const recoilNorm = this.recoilTimer > 0 ? this.recoilTimer / this.recoilDuration : 0;
      const recoilKick = Math.sin(recoilNorm * Math.PI) * this.recoilStrength;
      const clampedPitch = THREE.MathUtils.clamp(this.weaponAimPitch, -0.55, 0.55);

      if (this.weaponReloading) {
        const pulse = Math.sin(elapsed * 14) * 0.14;
        tTorsoX += 0.08;
        tRShX = -0.82;
        tRShZ = 0.22;
        tRElX = -1.18 + pulse;
        tLShX = -0.94;
        tLShZ = -0.32;
        tLElX = -1.25 - pulse;
        blendRate = 18;
      } else if (this.weaponHoldMode === 'melee') {
        if (this.meleeSwingTimer > 0) {
          const p = 1 - this.meleeSwingTimer / this.meleeSwingDuration;
          // Wind up right, then whip bat horizontally across body
          const swingArc =
            p < 0.28
              ? THREE.MathUtils.lerp(0, 0.85, p / 0.28)
              : THREE.MathUtils.lerp(0.85, -1.25, Math.min(1, (p - 0.28) / 0.42));
          tTorsoX += 0.18;
          tTorsoY += -swingArc * 0.55;
          tRShX = -1.32;
          tRShY = swingArc * 0.75;
          tRShZ = -0.38;
          tRElX = -0.24;
          tLShX = -0.65;
          tLShZ = 0.32;
          tLElX = -1.15;
          blendRate = 28;
        } else if (state === 'idle') {
          tRShX = -0.18;
          tRShZ = -0.22;
          tRElX = -0.52;
        } else {
          tRShX = tRShX * 0.45 - 0.25;
          tRShZ = -0.22;
          tRElX = -0.58;
        }
      } else if (this.weaponHoldMode === 'oneHand') {
        if (this.weaponAiming || recoilNorm > 0) {
          tTorsoY += 0.12;
          tHeadX += clampedPitch * 0.35 - recoilKick * 0.2;
          tRShX = -1.52 + clampedPitch - recoilKick;
          tRShZ = 0.04;
          tRElX = -0.06 - recoilKick * 0.45;
          tLShX = -0.38;
          tLShZ = 0.18;
          tLElX = -0.92;
          blendRate = 24;
        } else {
          // Relaxed pistol carry by right hip
          tRShX = tRShX * 0.35 - 0.18;
          tRShZ = -0.16;
          tRElX = -0.44;
        }
      } else if (this.weaponHoldMode === 'twoHand') {
        if (this.weaponAiming || recoilNorm > 0) {
          // Tactical two-handed shouldered aim
          tTorsoY += 0.26;
          tTorsoX += 0.05;
          tHeadX += clampedPitch * 0.3 - recoilKick * 0.18;
          tHeadY -= 0.18;
          tRShX = -1.36 + clampedPitch - recoilKick * 0.85;
          tRShZ = 0.24;
          tRElX = -0.24 - recoilKick * 0.35;
          tLShX = -1.24 + clampedPitch - recoilKick * 0.65;
          tLShZ = -0.38;
          tLElX = -0.68;
          blendRate = 24;
        } else {
          // Low-ready patrol carry across chest/hip
          tTorsoY += 0.12;
          tRShX = -0.52;
          tRShZ = 0.16;
          tRElX = -0.78;
          tLShX = -0.68;
          tLShZ = -0.34;
          tLElX = -0.98;
          blendRate = 16;
        }
      }
    }

    // Smoothly damp all joint transforms
    this.j.pelvisY = damp(this.j.pelvisY, tPelvisY, blendRate);
    this.j.pelvisRotX = damp(this.j.pelvisRotX, tPelvisRotX, blendRate);
    this.j.pelvisRotY = damp(this.j.pelvisRotY, tPelvisRotY, blendRate);
    this.j.pelvisRotZ = damp(this.j.pelvisRotZ, tPelvisRotZ, blendRate);
    this.j.torsoX = damp(this.j.torsoX, tTorsoX, blendRate);
    this.j.torsoY = damp(this.j.torsoY, tTorsoY, blendRate);
    this.j.torsoZ = damp(this.j.torsoZ, tTorsoZ, blendRate);
    this.j.headX = damp(this.j.headX, tHeadX, blendRate);
    this.j.headY = damp(this.j.headY, tHeadY, blendRate);
    this.j.headZ = damp(this.j.headZ, tHeadZ, blendRate);

    this.j.lShX = damp(this.j.lShX, tLShX, blendRate);
    this.j.lShY = damp(this.j.lShY, tLShY, blendRate);
    this.j.lShZ = damp(this.j.lShZ, tLShZ, blendRate);
    this.j.lElX = damp(this.j.lElX, tLElX, blendRate);

    this.j.rShX = damp(this.j.rShX, tRShX, blendRate);
    this.j.rShY = damp(this.j.rShY, tRShY, blendRate);
    this.j.rShZ = damp(this.j.rShZ, tRShZ, blendRate);
    this.j.rElX = damp(this.j.rElX, tRElX, blendRate);

    this.j.lHipX = damp(this.j.lHipX, tLHipX, blendRate);
    this.j.lHipZ = damp(this.j.lHipZ, tLHipZ, blendRate);
    this.j.lKneeX = damp(this.j.lKneeX, tLKneeX, blendRate);
    this.j.lAnkleX = damp(this.j.lAnkleX, tLAnkleX, blendRate);

    this.j.rHipX = damp(this.j.rHipX, tRHipX, blendRate);
    this.j.rHipZ = damp(this.j.rHipZ, tRHipZ, blendRate);
    this.j.rKneeX = damp(this.j.rKneeX, tRKneeX, blendRate);
    this.j.rAnkleX = damp(this.j.rAnkleX, tRAnkleX, blendRate);

    // Apply transforms
    this.pelvis.position.y = this.j.pelvisY;
    this.pelvis.rotation.set(this.j.pelvisRotX, this.j.pelvisRotY, this.j.pelvisRotZ);
    this.torso.rotation.set(this.j.torsoX, this.j.torsoY, this.j.torsoZ);
    this.head.rotation.set(this.j.headX, this.j.headY, this.j.headZ);

    this.lShoulder.rotation.set(this.j.lShX, this.j.lShY, this.j.lShZ);
    this.lElbow.rotation.set(this.j.lElX, 0, 0);
    this.rShoulder.rotation.set(this.j.rShX, this.j.rShY, this.j.rShZ);
    this.rElbow.rotation.set(this.j.rElX, 0, 0);

    this.lHip.rotation.set(this.j.lHipX, 0, this.j.lHipZ);
    this.lKnee.rotation.set(this.j.lKneeX, 0, 0);
    this.lAnkle.rotation.set(this.j.lAnkleX, 0, 0);
    this.rHip.rotation.set(this.j.rHipX, 0, this.j.rHipZ);
    this.rKnee.rotation.set(this.j.rKneeX, 0, 0);
    this.rAnkle.rotation.set(this.j.rAnkleX, 0, 0);

    // Animate moving mouth (lower lip/jaw + dark cavity) whenever character is speaking or gasping in chest pain
    let targetOpen = 0;
    if (chestClutch) {
      targetOpen = 0.45 + Math.abs(Math.sin(elapsed * 6.5)) * 0.4;
    } else if (isTalking) {
      const syllable =
        Math.sin(elapsed * 16.5) * 0.5 +
        Math.sin(elapsed * 26.0 + 1.1) * 0.35 +
        Math.cos(elapsed * 9.5) * 0.15;
      targetOpen = THREE.MathUtils.clamp(0.45 + syllable * 0.65, 0.08, 1.0);
    }
    this.mouthOpenAmount = damp(this.mouthOpenAmount, targetOpen, isTalking ? 28 : 22);
    if (this.mouthJawMesh && this.mouthCavityMesh) {
      const open = this.mouthOpenAmount;
      this.mouthJawMesh.position.y = this.mouthBaseY - open * 0.018;
      this.mouthJawMesh.scale.y = 1 + open * 0.25;
      this.mouthCavityMesh.visible = open > 0.05;
      this.mouthCavityMesh.scale.y = Math.max(0.1, open * 1.25);
      this.mouthCavityMesh.position.y = this.mouthBaseY + 0.005 - open * 0.007;
    }
  }

  public dispose(): void {
    for (const d of this.disposables) d.dispose();
  }
}

const _up = new THREE.Vector3(0, 1, 0);
const _dir = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _tmpVec = new THREE.Vector3();
const _rel = new THREE.Vector3();
const _angVel = new THREE.Vector3();
const _vel = new THREE.Vector3();
const _delta = new THREE.Vector3();

function orientBetween(
  obj: THREE.Object3D,
  from: THREE.Vector3,
  to: THREE.Vector3,
): void {
  _dir.subVectors(to, from);
  const len = _dir.length();
  if (len < 0.0001) return;
  _dir.divideScalar(len);
  _quat.setFromUnitVectors(_up, _dir);
  obj.quaternion.copy(_quat);
}
