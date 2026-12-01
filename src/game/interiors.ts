import * as THREE from 'three';
import { ProceduralTexturePack } from './textures';
import { BuildingCollider, ElevatorPortal, GymStation, InteriorZone, RooftopDeck } from './types';

const SHARED_UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);

const SHARED_TRIM_DARK_MAT = new THREE.MeshStandardMaterial({
  color: 0x1e293b,
  roughness: 0.45,
  metalness: 0.55,
});

const SHARED_WOOD_COUNTER_MAT = new THREE.MeshStandardMaterial({
  color: 0x7c3f1d,
  roughness: 0.58,
  metalness: 0.05,
});

const SHARED_STEEL_MAT = new THREE.MeshStandardMaterial({
  color: 0xcbd5e1,
  roughness: 0.22,
  metalness: 0.88,
});

const SHARED_WINDOW_GLASS_HIGH = new THREE.MeshPhysicalMaterial({
  color: 0x93c5fd,
  roughness: 0.08,
  metalness: 0.12,
  transparent: true,
  opacity: 0.32,
});

const SHARED_WINDOW_GLASS_LOW = new THREE.MeshStandardMaterial({
  color: 0x93c5fd,
  roughness: 0.14,
  metalness: 0.18,
  transparent: true,
  opacity: 0.34,
});

export interface InteriorLightEntry {
  light: THREE.PointLight;
  x: number;
  z: number;
}

export interface InteriorBuildContext {
  group: THREE.Group;
  buildings: BuildingCollider[];
  interiors: InteriorZone[];
  rooftopDecks?: RooftopDeck[];
  elevatorPortals?: ElevatorPortal[];
  gymStations: GymStation[];
  disposables: { dispose: () => void }[];
  textures: ProceduralTexturePack;
  roofMat: THREE.Material;
  interiorLights?: InteriorLightEntry[];
  shadowMeshes?: THREE.Mesh[];
  lowShader?: boolean;
  castShadows?: boolean;
  onSavePoint?: (point: { x: number; y: number; z: number }, pivot: THREE.Group) => void;
  onHospitalPoint?: (point: { x: number; y: number; z: number }, pivot: THREE.Group) => void;
  onClothesPoint?: (point: { x: number; y: number; z: number }, pivot: THREE.Group) => void;
}

export interface EnterableSpec {
  id:
    | 'cafe'
    | 'bank'
    | 'showroom'
    | 'mart'
    | 'gym'
    | 'safehouse'
    | 'police'
    | 'hospital'
    | 'financial_tower'
    | 'other_tower'
    | 'zach_miggy_house'
    | 'clothes';
  name: string;
  bx: number;
  bz: number;
  bw: number;
  bd: number;
  groundH: number;
  totalH: number;
  doorSide: 'N' | 'S' | 'W';
  doorWidth: number;
  doorHeight: number;
  outerWallMat: THREE.Material;
  upperTowerMat: THREE.Material;
  isSoftwareGl: boolean;
}

export function buildEnterableBuilding(
  ctx: InteriorBuildContext,
  spec: EnterableSpec,
): InteriorZone {
  const {
    id,
    name,
    bx,
    bz,
    bw,
    bd,
    groundH,
    totalH,
    doorSide,
    doorWidth,
    doorHeight,
    outerWallMat,
    upperTowerMat,
    isSoftwareGl,
  } = spec;

  const baseY = 0.14;
  const wallT = 0.55;
  const { group, buildings, interiors, gymStations, disposables, textures, roofMat } = ctx;
  const useLowShader = ctx.lowShader ?? isSoftwareGl;
  const allowShadows = ctx.castShadows ?? !isSoftwareGl;

  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    castShadow = true,
    receiveShadow = true,
  ): THREE.Mesh => {
    const m = new THREE.Mesh(SHARED_UNIT_BOX, mat);
    m.scale.set(w, h, d);
    m.position.set(x, y, z);
    m.castShadow = castShadow && allowShadows;
    m.receiveShadow = receiveShadow;
    if (castShadow && ctx.shadowMeshes) {
      ctx.shadowMeshes.push(m);
    }
    group.add(m);
    return m;
  };

  const addWallCollider = (
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    height = baseY + totalH,
    allowBullets = false,
    minY = 0,
  ) => {
    buildings.push({ minX, maxX, minZ, maxZ, height, minY, allowBullets });
  };

  // Shared interior materials (varied roughness/metalness)
  const innerWallMat = new THREE.MeshStandardMaterial({
    color:
      id === 'cafe'
        ? 0xfef3c7
        : id === 'safehouse'
          ? 0xfaf5ef
          : id === 'bank' || id === 'police'
            ? 0xe2e8f0
            : id === 'hospital'
              ? 0xf8fafc
              : id === 'showroom'
                ? 0x334155
                : id === 'gym'
                  ? 0x1e293b
                  : 0xf1f5f9,
    roughness: 0.85,
    metalness: 0.04,
  });
  const trimDarkMat = SHARED_TRIM_DARK_MAT;
  const woodCounterMat = SHARED_WOOD_COUNTER_MAT;
  const steelMat = SHARED_STEEL_MAT;
  const windowGlassMat = useLowShader ? SHARED_WINDOW_GLASS_LOW : SHARED_WINDOW_GLASS_HIGH;
  const warmCeilingMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive:
      id === 'bank' || id === 'police'
        ? 0xe0f2fe
        : id === 'hospital'
          ? 0xf0fdfa
          : id === 'showroom' || id === 'gym'
            ? 0xf0f9ff
            : 0xfef3c7,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  disposables.push(innerWallMat, warmCeilingMat);

  // 1. Interior Floor & Ground Ceiling Slab
  const floorMat = new THREE.MeshStandardMaterial({
    map:
      id === 'cafe' || id === 'safehouse' || id === 'zach_miggy_house' || id === 'clothes'
        ? textures.floorWood
        : textures.floorTile,
    color:
      id === 'bank'
        ? 0xf8fafc
        : id === 'hospital'
          ? 0xf0fdfa
          : id === 'police'
            ? 0xdbeafe
            : id === 'mart'
              ? 0xe2e8f0
              : id === 'gym'
                ? 0x334155
                : id === 'clothes'
                  ? 0xd6c7b2
                  : 0xffffff,
    roughness: id === 'bank' || id === 'showroom' || id === 'hospital' ? 0.24 : id === 'gym' ? 0.72 : 0.52,
    metalness: id === 'bank' || id === 'hospital' ? 0.1 : 0.04,
  });
  disposables.push(floorMat);
  addBox(bw - 0.2, 0.04, bd - 0.2, bx, baseY + 0.02, bz, floorMat, false, true);
  addBox(bw - 0.1, 0.22, bd - 0.1, bx, baseY + groundH - 0.11, bz, innerWallMat, true, true);

  // 2. Upper Stories (for multi-story buildings) OR Cozy Residential Roof (for safehouse)
  if (totalH > groundH + 0.5) {
    const upperH = Math.max(2, totalH - groundH);
    const upperMesh = new THREE.Mesh(SHARED_UNIT_BOX, [
      upperTowerMat,
      upperTowerMat,
      roofMat,
      innerWallMat,
      upperTowerMat,
      upperTowerMat,
    ]);
    upperMesh.scale.set(bw, upperH, bd);
    upperMesh.position.set(bx, baseY + groundH + upperH * 0.5, bz);
    upperMesh.castShadow = allowShadows;
    upperMesh.receiveShadow = true;
    if (ctx.shadowMeshes) ctx.shadowMeshes.push(upperMesh);
    group.add(upperMesh);

    if (id !== 'financial_tower' && id !== 'other_tower') {
      const pent = new THREE.Mesh(SHARED_UNIT_BOX, roofMat);
      pent.scale.set(bw * 0.42, 1.6, bd * 0.42);
      pent.position.set(bx, baseY + totalH + 0.8, bz);
      pent.castShadow = allowShadows;
      if (ctx.shadowMeshes) ctx.shadowMeshes.push(pent);
      group.add(pent);
    }
  } else {
    const terracottaMat = new THREE.MeshStandardMaterial({
      color: 0x9a3412,
      roughness: 0.78,
      metalness: 0.06,
    });
    disposables.push(terracottaMat);
    // Stepped coastal terracotta roof cap + eaves
    addBox(bw + 1.2, 0.35, bd + 1.2, bx, baseY + groundH + 0.18, bz, terracottaMat, true, true);
    addBox(bw * 0.78, 0.9, bd * 0.78, bx, baseY + groundH + 0.78, bz, terracottaMat, true, true);
    addBox(bw * 0.48, 0.8, bd * 0.48, bx, baseY + groundH + 1.55, bz, terracottaMat, true, true);
  }

  // 3. Exterior Ground-Floor Shell (3 solid walls + 1 storefront wall with open doorway + display windows)
  const buildSolidWallNS = (zPos: number, isOuterNorth: boolean) => {
    addBox(bw, groundH, wallT, bx, baseY + groundH * 0.5, zPos, outerWallMat);
    const innerZ = zPos + (isOuterNorth ? -wallT * 0.42 : wallT * 0.42);
    addBox(bw - wallT * 1.4, groundH - 0.3, 0.08, bx, baseY + groundH * 0.5, innerZ, innerWallMat, false, true);
    addWallCollider(bx - bw * 0.5, bx + bw * 0.5, zPos - wallT * 0.5, zPos + wallT * 0.5);
  };

  const buildSolidWallEW = (xPos: number, isOuterEast: boolean) => {
    addBox(wallT, groundH, bd, xPos, baseY + groundH * 0.5, bz, outerWallMat);
    const innerX = xPos + (isOuterEast ? -wallT * 0.42 : wallT * 0.42);
    addBox(0.08, groundH - 0.3, bd - wallT * 1.4, innerX, baseY + groundH * 0.5, bz, innerWallMat, false, true);
    addWallCollider(xPos - wallT * 0.5, xPos + wallT * 0.5, bz - bd * 0.5, bz + bd * 0.5);
  };

  let doorX = bx;
  let doorZ = bz;

  if (doorSide === 'N' || doorSide === 'S') {
    const isNorth = doorSide === 'N';
    const frontZ = bz + (isNorth ? bd * 0.5 - wallT * 0.5 : -bd * 0.5 + wallT * 0.5);
    const backZ = bz + (isNorth ? -bd * 0.5 + wallT * 0.5 : bd * 0.5 - wallT * 0.5);
    doorZ = frontZ;

    // Back wall + East/West walls
    buildSolidWallNS(backZ, !isNorth);
    buildSolidWallEW(bx - bw * 0.5 + wallT * 0.5, false);
    buildSolidWallEW(bx + bw * 0.5 - wallT * 0.5, true);

    // Front storefront split left & right of open doorway
    const wingW = (bw - doorWidth) * 0.5;
    const leftCx = bx - doorWidth * 0.5 - wingW * 0.5;
    const rightCx = bx + doorWidth * 0.5 + wingW * 0.5;
    const sillH = 0.85;
    const winH = doorHeight - sillH;
    const topH = groundH - doorHeight;

    for (const wx of [leftCx, rightCx]) {
      // Lower waist wall + window glass + corner pillar + header
      addBox(wingW, sillH, wallT, wx, baseY + sillH * 0.5, frontZ, outerWallMat);
      addBox(wingW - 0.8, winH, 0.1, wx, baseY + sillH + winH * 0.5, frontZ, windowGlassMat, false, false);
      addBox(wingW, topH, wallT, wx, baseY + doorHeight + topH * 0.5, frontZ, outerWallMat);
      addWallCollider(wx - wingW * 0.5, wx + wingW * 0.5, frontZ - wallT * 0.5, frontZ + wallT * 0.5);
    }
    // Outer corners & doorway pillars
    addBox(0.6, groundH, wallT + 0.08, bx - bw * 0.5 + 0.3, baseY + groundH * 0.5, frontZ, trimDarkMat);
    addBox(0.6, groundH, wallT + 0.08, bx + bw * 0.5 - 0.3, baseY + groundH * 0.5, frontZ, trimDarkMat);
    addBox(0.24, doorHeight, wallT + 0.12, bx - doorWidth * 0.5, baseY + doorHeight * 0.5, frontZ, trimDarkMat);
    addBox(0.24, doorHeight, wallT + 0.12, bx + doorWidth * 0.5, baseY + doorHeight * 0.5, frontZ, trimDarkMat);
    // Doorway transom above entrance
    addBox(doorWidth, topH, wallT, bx, baseY + doorHeight + topH * 0.5, frontZ, outerWallMat);
  } else {
    // West ('W') storefront facing -X
    const frontX = bx - bw * 0.5 + wallT * 0.5;
    const backX = bx + bw * 0.5 - wallT * 0.5;
    doorX = frontX;

    buildSolidWallEW(backX, true);
    buildSolidWallNS(bz + bd * 0.5 - wallT * 0.5, true);
    buildSolidWallNS(bz - bd * 0.5 + wallT * 0.5, false);

    const wingD = (bd - doorWidth) * 0.5;
    const northCz = bz + doorWidth * 0.5 + wingD * 0.5;
    const southCz = bz - doorWidth * 0.5 - wingD * 0.5;
    const sillH = 0.85;
    const winH = doorHeight - sillH;
    const topH = groundH - doorHeight;

    for (const wz of [northCz, southCz]) {
      addBox(wallT, sillH, wingD, frontX, baseY + sillH * 0.5, wz, outerWallMat);
      addBox(0.1, winH, wingD - 0.8, frontX, baseY + sillH + winH * 0.5, wz, windowGlassMat, false, false);
      addBox(wallT, topH, wingD, frontX, baseY + doorHeight + topH * 0.5, wz, outerWallMat);
      addWallCollider(
        frontX - wallT * 0.5,
        frontX + wallT * 0.5,
        wz - wingD * 0.5,
        wz + wingD * 0.5,
        baseY + totalH,
        id === 'financial_tower',
      );
    }
    addBox(wallT + 0.08, groundH, 0.6, frontX, baseY + groundH * 0.5, bz + bd * 0.5 - 0.3, trimDarkMat);
    addBox(wallT + 0.08, groundH, 0.6, frontX, baseY + groundH * 0.5, bz - bd * 0.5 + 0.3, trimDarkMat);
    addBox(wallT + 0.12, doorHeight, 0.24, frontX, baseY + doorHeight * 0.5, bz + doorWidth * 0.5, trimDarkMat);
    addBox(wallT + 0.12, doorHeight, 0.24, frontX, baseY + doorHeight * 0.5, bz - doorWidth * 0.5, trimDarkMat);
    addBox(wallT, topH, doorWidth, frontX, baseY + doorHeight + topH * 0.5, bz, outerWallMat);
  }

  // 4. Exterior Glowing Marquee Sign & Interior Ceiling Lights
  const signColor =
    id === 'cafe'
      ? 0x2dd4bf
      : id === 'safehouse'
        ? 0x38bdf8
        : id === 'bank'
          ? 0xfacc15
          : id === 'police'
            ? 0x3b82f6
            : id === 'hospital'
              ? 0xef4444
      : id === 'financial_tower' || id === 'other_tower'
        ? 0x38bdf8
        : id === 'zach_miggy_house'
          ? 0xa855f7
          : id === 'clothes'
            ? 0xf59e0b
            : id === 'showroom'
              ? 0x38bdf8
              : id === 'gym'
                ? 0xf97316
                : 0x4ade80;
  const signMat = new THREE.MeshStandardMaterial({
    color: signColor,
    emissive: signColor,
    emissiveIntensity: 1.4,
    roughness: 0.25,
  });
  disposables.push(signMat);

  if (doorSide === 'N' || doorSide === 'S') {
    const outZ = bz + (doorSide === 'N' ? bd * 0.5 + 0.35 : -bd * 0.5 - 0.35);
    addBox(doorWidth + 1.8, 0.55, 0.28, bx, baseY + doorHeight + 0.45, outZ, trimDarkMat);
    addBox(doorWidth + 1.4, 0.28, 0.32, bx, baseY + doorHeight + 0.45, outZ, signMat, false, false);
  } else {
    const outX = bx - bw * 0.5 - 0.35;
    addBox(0.28, 0.55, doorWidth + 1.8, outX, baseY + doorHeight + 0.45, bz, trimDarkMat);
    addBox(0.32, 0.28, doorWidth + 1.4, outX, baseY + doorHeight + 0.45, bz, signMat, false, false);
  }

  // Ceiling light strips
  for (const ox of [-bw * 0.22, bw * 0.22]) {
    addBox(1.8, 0.08, bd * 0.52, bx + ox, baseY + groundH - 0.24, bz, warmCeilingMat, false, false);
  }

  // Bounded interior PointLight (disabled castShadow for speed on all GPUs)
  const lightColor =
    id === 'cafe'
      ? 0xffedd5
      : id === 'bank' || id === 'police'
        ? 0xe0f2fe
        : id === 'hospital'
          ? 0xf0fdfa
          : id === 'showroom' || id === 'gym'
            ? 0xf8fafc
            : 0xfef9c3;
  const roomLight = new THREE.PointLight(
    lightColor,
    isSoftwareGl ? 1.8 : 2.6,
    24,
    1.5,
  );
  roomLight.position.set(bx, baseY + groundH - 0.65, bz);
  group.add(roomLight);
  if (ctx.interiorLights) {
    ctx.interiorLights.push({ light: roomLight, x: bx, z: bz });
  }

  // 5. Location-Specific Multi-Part Interior Furniture & Props
  if (id === 'cafe') {
    const accentMat = new THREE.MeshStandardMaterial({
      color: 0x0d9488,
      roughness: 0.5,
      metalness: 0.15,
    });
    const cushionMat = new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      roughness: 0.72,
    });
    const leafMat = new THREE.MeshStandardMaterial({
      color: 0x15803d,
      roughness: 0.75,
    });
    disposables.push(accentMat, cushionMat, leafMat);

    // Back espresso bar counter + espresso machine + glowing menu board
    const barZ = bz - 6.5;
    addBox(9.5, 1.05, 1.2, bx, baseY + 0.53, barZ, woodCounterMat);
    addBox(9.7, 0.08, 1.35, bx, baseY + 1.09, barZ, steelMat);
    addWallCollider(bx - 4.8, bx + 4.8, barZ - 0.7, barZ + 0.7, baseY + 1.3);

    // Espresso machine & pastry display
    addBox(1.4, 0.65, 0.7, bx - 2.2, baseY + 1.42, barZ, steelMat);
    addBox(1.8, 0.55, 0.85, bx + 1.8, baseY + 1.38, barZ, windowGlassMat, false, false);
    addBox(5.2, 1.4, 0.12, bx, baseY + 2.6, bz - bd * 0.5 + 0.65, trimDarkMat);
    addBox(4.8, 1.1, 0.14, bx, baseY + 2.6, bz - bd * 0.5 + 0.66, signMat, false, false);

    // 4 Barstools in front of counter
    for (let s = -1.5; s <= 1.5; s += 1) {
      const sx = bx + s * 2.1;
      const sz = barZ + 1.25;
      addBox(0.14, 0.72, 0.14, sx, baseY + 0.36, sz, steelMat);
      addBox(0.5, 0.1, 0.5, sx, baseY + 0.74, sz, cushionMat);
    }

    // 4 Cafe bistro tables & booths
    for (const tx of [bx - 7.0, bx + 7.0]) {
      for (const tz of [bz - 1.0, bz + 4.2]) {
        addBox(0.14, 0.76, 0.14, tx, baseY + 0.38, tz, trimDarkMat);
        addBox(1.45, 0.08, 1.45, tx, baseY + 0.78, tz, woodCounterMat);
        addWallCollider(tx - 0.8, tx + 0.8, tz - 0.8, tz + 0.8, baseY + 1.1);
        for (const cz of [-1.1, 1.1]) {
          addBox(0.65, 0.46, 0.55, tx, baseY + 0.23, tz + cz, accentMat);
        }
      }
    }

    // Corner potted palms
    for (const [px, pz] of [
      [bx - bw * 0.5 + 1.4, bz + bd * 0.5 - 1.4],
      [bx + bw * 0.5 - 1.4, bz + bd * 0.5 - 1.4],
    ]) {
      addBox(0.65, 0.7, 0.65, px, baseY + 0.35, pz, woodCounterMat);
      addBox(0.95, 1.1, 0.95, px, baseY + 1.25, pz, leafMat);
    }
  } else if (id === 'bank') {
    const marbleMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.2,
      metalness: 0.15,
    });
    const velvetMat = new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      roughness: 0.78,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.24,
      metalness: 0.88,
    });
    disposables.push(marbleMat, velvetMat, goldMat);

    // East teller counter & bulletproof glass partition
    const deskX = bx + 4.2;
    addBox(1.3, 1.12, 13.5, deskX, baseY + 0.56, bz, marbleMat);
    addBox(1.45, 0.08, 13.7, deskX, baseY + 1.15, bz, woodCounterMat);
    addBox(0.08, 1.25, 12.8, deskX - 0.45, baseY + 1.8, bz, windowGlassMat, false, false);
    addWallCollider(deskX - 0.75, deskX + 0.75, bz - 6.8, bz + 6.8, baseY + 1.4);

    // Bank Vault Door on South wall
    const vaultGeo = new THREE.CylinderGeometry(1.75, 1.75, 0.45, 20);
    vaultGeo.rotateX(Math.PI * 0.5);
    disposables.push(vaultGeo);
    const vaultDoor = new THREE.Mesh(vaultGeo, steelMat);
    vaultDoor.position.set(bx - 1.0, baseY + 1.85, bz - bd * 0.5 + 0.68);
    group.add(vaultDoor);
    addBox(0.85, 0.85, 0.15, bx - 1.0, baseY + 1.85, bz - bd * 0.5 + 0.94, goldMat);

    // Velvet rope stanchions in lobby center
    for (let rz = bz - 4.0; rz <= bz + 4.0; rz += 2.6) {
      addBox(0.12, 0.95, 0.12, bx + 0.5, baseY + 0.48, rz, goldMat);
    }
    addBox(0.06, 0.06, 8.0, bx + 0.5, baseY + 0.88, bz, velvetMat);

    // Leather waiting sofas along North wall
    addBox(4.2, 0.55, 1.3, bx - 1.5, baseY + 0.28, bz + bd * 0.5 - 1.6, trimDarkMat);
    addBox(4.2, 0.6, 0.35, bx - 1.5, baseY + 0.72, bz + bd * 0.5 - 1.1, trimDarkMat);
    addWallCollider(bx - 3.6, bx + 0.6, bz + bd * 0.5 - 2.3, bz + bd * 0.5 - 0.9, baseY + 1.1);
  } else if (id === 'showroom') {
    const redMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.35,
      metalness: 0.4,
    });
    const heroPaintMat = useLowShader
      ? new THREE.MeshStandardMaterial({
          color: 0x06b6d4,
          metalness: 0.65,
          roughness: 0.25,
        })
      : new THREE.MeshPhysicalMaterial({
          color: 0x06b6d4,
          metalness: 0.75,
          roughness: 0.2,
          clearcoat: 1.0,
        });
    const tireMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.88,
    });
    disposables.push(redMat, heroPaintMat, tireMat);

    // Display turntable podium in center
    const podiumGeo = new THREE.CylinderGeometry(3.5, 3.8, 0.22, 24);
    disposables.push(podiumGeo);
    const podium = new THREE.Mesh(podiumGeo, trimDarkMat);
    podium.position.set(bx - 1.5, baseY + 0.12, bz + 1.5);
    podium.receiveShadow = true;
    group.add(podium);

    // Elevated Showcase Display Coupe on Podium (3+ parts)
    const dispGroup = new THREE.Group();
    dispGroup.position.set(bx - 1.5, baseY + 0.24, bz + 1.5);
    dispGroup.rotation.y = 0.45;
    group.add(dispGroup);

    const chassisGeo = new THREE.BoxGeometry(1.9, 0.52, 4.3);
    const cabinGeo = new THREE.BoxGeometry(1.55, 0.5, 2.0);
    const dispWheelGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.24, 14);
    dispWheelGeo.rotateZ(Math.PI * 0.5);
    disposables.push(chassisGeo, cabinGeo, dispWheelGeo);

    const chassis = new THREE.Mesh(chassisGeo, heroPaintMat);
    chassis.position.y = 0.55;
    const cabin = new THREE.Mesh(cabinGeo, windowGlassMat);
    cabin.position.set(0, 1.04, -0.2);
    dispGroup.add(chassis, cabin);
    for (const [wx, wz] of [
      [-0.86, 1.3],
      [0.86, 1.3],
      [-0.86, -1.3],
      [0.86, -1.3],
    ]) {
      const wMesh = new THREE.Mesh(dispWheelGeo, tireMat);
      wMesh.position.set(wx, 0.35, wz);
      dispGroup.add(wMesh);
    }
    addWallCollider(bx - 3.9, bx + 0.9, bz - 0.9, bz + 3.9, baseY + 1.5);

    // Parts & service counter along North back wall
    addBox(8.5, 1.05, 1.3, bx + 1.0, baseY + 0.53, bz + 8.0, steelMat);
    addWallCollider(bx - 3.3, bx + 5.3, bz + 7.3, bz + 8.7, baseY + 1.2);

    // Mechanic tool chest + tire rack on East wall
    addBox(1.1, 1.35, 2.4, bx + bw * 0.5 - 1.4, baseY + 0.68, bz + 3.5, redMat);
    addBox(1.0, 1.8, 3.2, bx + bw * 0.5 - 1.3, baseY + 0.9, bz - 2.0, trimDarkMat);
    addWallCollider(bx + bw * 0.5 - 2.0, bx + bw * 0.5 - 0.6, bz - 3.6, bz + 4.8, baseY + 1.6);
  } else if (id === 'mart') {
    const shelfColors = [0xef4444, 0xf59e0b, 0x3b82f6, 0x10b981];
    const shelfMats = shelfColors.map((c) => {
      const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.65 });
      disposables.push(m);
      return m;
    });
    const coolerGlow = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.85,
      roughness: 0.2,
    });
    disposables.push(coolerGlow);

    // Checkout counter on West side
    addBox(1.3, 1.02, 5.2, bx - 6.5, baseY + 0.51, bz - 3.5, woodCounterMat);
    addBox(0.5, 0.35, 0.5, bx - 6.5, baseY + 1.18, bz - 2.0, trimDarkMat);
    addWallCollider(bx - 7.2, bx - 5.8, bz - 6.2, bz - 0.8, baseY + 1.2);

    // 3 Stocked merchandise shelf aisles
    for (let ai = 0; ai < 3; ai++) {
      const ax = bx - 1.5 + ai * 3.6;
      addBox(0.95, 1.7, 7.6, ax, baseY + 0.85, bz + 0.5, steelMat);
      for (let b = 0; b < 4; b++) {
        addBox(1.06, 0.38, 1.4, ax, baseY + 1.25, bz - 2.4 + b * 1.9, shelfMats[(ai + b) % shelfMats.length]);
      }
      addWallCollider(ax - 0.55, ax + 0.55, bz - 3.3, bz + 4.3, baseY + 1.6);
    }

    // Illuminated beverage cooler wall along North wall
    addBox(12.0, 2.4, 1.1, bx + 1.5, baseY + 1.2, bz + bd * 0.5 - 1.1, trimDarkMat);
    addBox(11.4, 1.85, 0.12, bx + 1.5, baseY + 1.25, bz + bd * 0.5 - 1.68, coolerGlow, false, false);
    addWallCollider(bx - 4.5, bx + 7.5, bz + bd * 0.5 - 1.7, bz + bd * 0.5 - 0.5, baseY + 2.2);
  } else if (id === 'gym') {
    const padRedMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.62,
      metalness: 0.08,
    });
    const matBlueMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.78,
      metalness: 0.04,
    });
    const ironPlateMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.42,
      metalness: 0.72,
    });
    const mirrorMat = new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      roughness: 0.08,
      metalness: 0.92,
    });
    const neonCyanMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.35,
      roughness: 0.2,
    });
    disposables.push(padRedMat, matBlueMat, ironPlateMat, mirrorMat, neonCyanMat);

    // Back Wall Gym Mirrors + Neon Energy Strip + "IRON GYM" Banner
    addBox(16.0, 2.5, 0.08, bx, baseY + 1.75, bz - bd * 0.5 + 0.65, mirrorMat, false, false);
    addBox(16.4, 0.12, 0.12, bx, baseY + 3.15, bz - bd * 0.5 + 0.68, signMat, false, false);
    addBox(8.0, 0.12, 0.12, bx, baseY + 3.45, bz - bd * 0.5 + 0.68, neonCyanMat, false, false);

    // 1. Barbell Squat / Bench Press Rack (Back West)
    const rackX = bx - 6.2;
    const rackZ = bz - 6.4;
    addBox(0.14, 2.4, 0.14, rackX - 1.0, baseY + 1.2, rackZ - 0.8, steelMat);
    addBox(0.14, 2.4, 0.14, rackX + 1.0, baseY + 1.2, rackZ - 0.8, steelMat);
    addBox(2.2, 0.14, 0.14, rackX, baseY + 2.35, rackZ - 0.8, steelMat);
    // Weight bench + barbell
    addBox(0.55, 0.48, 1.85, rackX, baseY + 0.24, rackZ + 0.2, padRedMat);
    const barGeo = new THREE.CylinderGeometry(0.032, 0.032, 2.8, 10);
    barGeo.rotateZ(Math.PI * 0.5);
    const plateGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.1, 14);
    plateGeo.rotateZ(Math.PI * 0.5);
    disposables.push(barGeo, plateGeo);
    const barMesh = new THREE.Mesh(barGeo, steelMat);
    barMesh.position.set(rackX, baseY + 1.22, rackZ - 0.45);
    group.add(barMesh);
    for (const px of [-1.15, -1.02, 1.02, 1.15]) {
      const pMesh = new THREE.Mesh(plateGeo, ironPlateMat);
      pMesh.position.set(rackX + px, baseY + 1.22, rackZ - 0.45);
      group.add(pMesh);
    }
    addWallCollider(rackX - 1.4, rackX + 1.4, rackZ - 1.1, rackZ + 1.2, baseY + 2.0);

    // 2. Dumbbell Rack & Mirror Curl Station (East Wall)
    const rackEastX = bx + 9.4;
    const rackEastZ = bz - 1.4;
    addBox(0.9, 0.95, 5.2, rackEastX, baseY + 0.48, rackEastZ, trimDarkMat);
    addBox(0.95, 2.4, 5.4, bx + bw * 0.5 - 0.65, baseY + 1.7, rackEastZ, mirrorMat, false, false);
    const dbGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.34, 8);
    dbGeo.rotateZ(Math.PI * 0.5);
    disposables.push(dbGeo);
    for (let d = -2.0; d <= 2.0; d += 0.8) {
      const db = new THREE.Mesh(dbGeo, ironPlateMat);
      db.position.set(rackEastX - 0.15, baseY + 1.02, rackEastZ + d);
      group.add(db);
    }
    addWallCollider(rackEastX - 0.55, rackEastX + 0.55, rackEastZ - 2.7, rackEastZ + 2.7, baseY + 1.2);
    gymStations.push({
      id: 'gym-curls',
      label: 'Dumbbell Curls Rack',
      kind: 'curls',
      x: rackEastX - 1.8,
      z: rackEastZ,
      yaw: Math.PI * 0.5,
    });

    // 3. Heavy Hanging Punching Bag Frame (Center-West)
    const bagX = bx - 6.8;
    const bagZ = bz + 0.8;
    addBox(0.16, 2.75, 0.16, bagX - 1.1, baseY + 1.38, bagZ, trimDarkMat);
    addBox(1.5, 0.14, 0.16, bagX - 0.42, baseY + 2.7, bagZ, trimDarkMat);
    const bagChainGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.55, 8);
    const heavyBagGeo = new THREE.CylinderGeometry(0.24, 0.24, 1.32, 12);
    disposables.push(bagChainGeo, heavyBagGeo);
    const chainMesh = new THREE.Mesh(bagChainGeo, steelMat);
    chainMesh.position.set(bagX + 0.15, baseY + 2.38, bagZ);
    const heavyBag = new THREE.Mesh(heavyBagGeo, padRedMat);
    heavyBag.position.set(bagX + 0.15, baseY + 1.48, bagZ);
    heavyBag.castShadow = allowShadows;
    if (ctx.shadowMeshes) ctx.shadowMeshes.push(heavyBag);
    group.add(chainMesh, heavyBag);
    addWallCollider(bagX - 1.3, bagX + 0.5, bagZ - 0.45, bagZ + 0.45, baseY + 2.6);
    gymStations.push({
      id: 'gym-bag',
      label: 'Heavy Punching Bag',
      kind: 'bag',
      x: bagX + 1.45,
      z: bagZ,
      yaw: -Math.PI * 0.5,
    });

    // 4. Ab Crunch Mats & Sit-Up Benches (Center Floor)
    const matX = bx + 2.6;
    const matZ = bz - 4.2;
    addBox(1.4, 0.08, 2.4, matX, baseY + 0.04, matZ, matBlueMat, false, true);
    addBox(1.4, 0.08, 2.4, matX + 2.2, baseY + 0.04, matZ, matBlueMat, false, true);
    gymStations.push({
      id: 'gym-situps',
      label: 'Ab Crunch Mat',
      kind: 'situps',
      x: matX,
      z: matZ,
      yaw: 0,
    });

    // 5. Two Cardio Treadmills (Front-West Corner)
    for (let ti = 0; ti < 2; ti++) {
      const tx = bx - 7.8 + ti * 2.1;
      const tz = bz + 6.4;
      addBox(1.1, 0.22, 2.3, tx, baseY + 0.11, tz, trimDarkMat);
      addBox(1.1, 1.25, 0.22, tx, baseY + 0.72, tz - 1.0, steelMat);
      addBox(0.9, 0.34, 0.12, tx, baseY + 1.32, tz - 0.9, neonCyanMat, false, false);
      addWallCollider(tx - 0.65, tx + 0.65, tz - 1.2, tz + 1.2, baseY + 1.5);
    }

    // 6. Protein Bar & Check-In Reception Counter (Front-East)
    const recX = bx + 6.8;
    const recZ = bz + 6.2;
    addBox(4.4, 1.04, 1.15, recX, baseY + 0.52, recZ, woodCounterMat);
    addBox(4.6, 0.08, 1.3, recX, baseY + 1.07, recZ, steelMat);
    addWallCollider(recX - 2.3, recX + 2.3, recZ - 0.7, recZ + 0.7, baseY + 1.25);
  } else if (id === 'safehouse') {
    const sofaMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.78,
      metalness: 0.05,
    });
    const cushionMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.74,
    });
    const rugMat = new THREE.MeshStandardMaterial({
      color: 0x7c2d12,
      roughness: 0.92,
    });
    const bedSheetMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      roughness: 0.82,
    });
    const blanketMat = new THREE.MeshStandardMaterial({
      color: 0x0369a1,
      roughness: 0.85,
    });
    const tvScreenMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive: 0x1e293b,
      emissiveIntensity: 0.8,
      roughness: 0.18,
    });
    const saveFloppyMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.95,
      roughness: 0.25,
      metalness: 0.35,
    });
    const saveRingMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });
    disposables.push(
      sofaMat,
      cushionMat,
      rugMat,
      bedSheetMat,
      blanketMat,
      tvScreenMat,
      saveFloppyMat,
      saveRingMat,
    );

    // Living Room Rug & Sofa + Coffee Table + TV Console (North side)
    addBox(6.8, 0.03, 5.2, bx - 1.5, baseY + 0.04, bz - 3.8, rugMat, false, true);
    // Sofa facing North wall TV
    addBox(3.8, 0.45, 1.1, bx - 1.5, baseY + 0.24, bz - 2.3, sofaMat);
    addBox(3.8, 0.55, 0.32, bx - 1.5, baseY + 0.65, bz - 1.85, sofaMat);
    addBox(0.32, 0.55, 1.1, bx - 3.25, baseY + 0.45, bz - 2.3, sofaMat);
    addBox(0.32, 0.55, 1.1, bx + 0.25, baseY + 0.45, bz - 2.3, sofaMat);
    addBox(0.6, 0.25, 0.25, bx - 2.6, baseY + 0.58, bz - 2.15, cushionMat);
    addBox(0.6, 0.25, 0.25, bx - 0.4, baseY + 0.58, bz - 2.15, cushionMat);
    addWallCollider(bx - 3.5, bx + 0.5, bz - 2.95, bz - 1.65, baseY + 1.0);

    // Coffee Table
    addBox(2.2, 0.08, 1.0, bx - 1.5, baseY + 0.42, bz - 4.0, woodCounterMat);
    addBox(0.12, 0.4, 0.12, bx - 2.4, baseY + 0.2, bz - 4.35, trimDarkMat);
    addBox(0.12, 0.4, 0.12, bx - 0.6, baseY + 0.2, bz - 4.35, trimDarkMat);
    addBox(0.12, 0.4, 0.12, bx - 2.4, baseY + 0.2, bz - 3.65, trimDarkMat);
    addBox(0.12, 0.4, 0.12, bx - 0.6, baseY + 0.2, bz - 3.65, trimDarkMat);
    addWallCollider(bx - 2.65, bx - 0.35, bz - 4.55, bz - 3.45, baseY + 0.6);

    // TV Credenza + Widescreen TV against North wall (bz - bd*0.5 + 1.1)
    const tvZ = bz - bd * 0.5 + 1.15;
    addBox(3.4, 0.65, 0.75, bx - 1.5, baseY + 0.33, tvZ, woodCounterMat);
    addBox(2.6, 1.35, 0.14, bx - 1.5, baseY + 1.48, tvZ - 0.12, trimDarkMat);
    addBox(2.4, 1.18, 0.16, bx - 1.5, baseY + 1.48, tvZ - 0.09, tvScreenMat, false, false);
    addWallCollider(bx - 3.3, bx + 0.3, tvZ - 0.45, tvZ + 0.45, baseY + 2.2);

    // Kitchenette Counter + Fridge + Dining Table (South-West & South-Center)
    const kitZ = bz + bd * 0.5 - 1.25;
    addBox(5.6, 0.96, 1.15, bx - 2.2, baseY + 0.48, kitZ, woodCounterMat);
    addBox(5.7, 0.08, 1.25, bx - 2.2, baseY + 0.99, kitZ, steelMat);
    addBox(1.25, 2.25, 1.2, bx - 6.0, baseY + 1.13, kitZ, steelMat);
    addWallCollider(bx - 6.7, bx + 0.7, kitZ - 0.7, kitZ + 0.7, baseY + 2.3);

    // Dining Table & 2 Chairs
    addBox(2.0, 0.08, 1.3, bx + 0.5, baseY + 0.78, bz + 3.4, woodCounterMat);
    addBox(0.16, 0.76, 0.16, bx + 0.5, baseY + 0.38, bz + 3.4, trimDarkMat);
    addBox(0.55, 0.46, 0.55, bx - 0.85, baseY + 0.23, bz + 3.4, cushionMat);
    addBox(0.55, 0.46, 0.55, bx + 1.85, baseY + 0.23, bz + 3.4, cushionMat);
    addWallCollider(bx - 0.6, bx + 1.6, bz + 2.7, bz + 4.1, baseY + 1.0);

    // Bedroom Area (East wing): Double Bed, Pillows & Nightstand
    const bedX = bx + 6.4;
    const bedZ = bz - 3.0;
    addBox(2.9, 0.44, 3.6, bedX, baseY + 0.22, bedZ, woodCounterMat);
    addBox(2.7, 0.28, 3.4, bedX, baseY + 0.56, bedZ, bedSheetMat);
    addBox(2.72, 0.29, 2.2, bedX, baseY + 0.58, bedZ + 0.55, blanketMat);
    addBox(2.95, 1.1, 0.22, bedX, baseY + 0.7, bedZ - 1.75, woodCounterMat);
    addBox(0.95, 0.18, 0.55, bedX - 0.65, baseY + 0.76, bedZ - 1.25, bedSheetMat);
    addBox(0.95, 0.18, 0.55, bedX + 0.65, baseY + 0.76, bedZ - 1.25, bedSheetMat);
    addBox(0.8, 0.62, 0.8, bedX - 2.15, baseY + 0.31, bedZ - 1.35, woodCounterMat);
    addBox(0.32, 0.38, 0.32, bedX - 2.15, baseY + 0.82, bedZ - 1.35, warmCeilingMat, false, false);
    addWallCollider(bedX - 1.6, bedX + 1.6, bedZ - 1.9, bedZ + 1.9, baseY + 1.2);

    // Floating Rotating 3D Save Icon (Floppy Diskette + Glowing Floor Ring) in Central Living Area
    const saveX = bx - 5.2;
    const saveZ = bz - 0.2;
    const ringGeo = new THREE.RingGeometry(0.68, 0.88, 28);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMesh = new THREE.Mesh(ringGeo, saveRingMat);
    ringMesh.position.set(saveX, baseY + 0.06, saveZ);
    group.add(ringMesh);
    disposables.push(ringGeo);

    const savePivot = new THREE.Group();
    savePivot.position.set(saveX, baseY + 1.28, saveZ);
    group.add(savePivot);

    const diskBodyGeo = new THREE.BoxGeometry(0.64, 0.68, 0.09);
    const diskShutterGeo = new THREE.BoxGeometry(0.34, 0.22, 0.105);
    const diskLabelGeo = new THREE.BoxGeometry(0.46, 0.28, 0.102);
    disposables.push(diskBodyGeo, diskShutterGeo, diskLabelGeo);

    const diskBody = new THREE.Mesh(diskBodyGeo, saveFloppyMat);
    const diskShutter = new THREE.Mesh(diskShutterGeo, steelMat);
    diskShutter.position.set(0.03, 0.21, 0);
    const diskLabel = new THREE.Mesh(diskLabelGeo, bedSheetMat);
    diskLabel.position.set(0, -0.14, 0);
    savePivot.add(diskBody, diskShutter, diskLabel);

    ctx.onSavePoint?.({ x: saveX, y: baseY + 1.28, z: saveZ }, savePivot);
  } else if (id === 'police') {
    const policeNavyMat = new THREE.MeshStandardMaterial({
      color: 0x1e3a8a,
      roughness: 0.48,
      metalness: 0.25,
    });
    const policeRedLightMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 1.7,
      roughness: 0.2,
    });
    const policeBlueLightMat = new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      emissive: 0x2563eb,
      emissiveIntensity: 1.9,
      roughness: 0.2,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.25,
      metalness: 0.85,
    });

    const signCanvas = document.createElement('canvas');
    signCanvas.width = 512;
    signCanvas.height = 128;
    const sCtx = signCanvas.getContext('2d');
    if (sCtx) {
      sCtx.fillStyle = '#0f172a';
      sCtx.fillRect(0, 0, 512, 128);
      sCtx.strokeStyle = '#3b82f6';
      sCtx.lineWidth = 8;
      sCtx.strokeRect(6, 6, 500, 116);
      sCtx.fillStyle = '#f8fafc';
      sCtx.font = 'bold 46px system-ui, sans-serif';
      sCtx.textAlign = 'center';
      sCtx.fillText('SAN PALMA POLICE', 256, 64);
      sCtx.fillStyle = '#60a5fa';
      sCtx.font = 'bold 28px system-ui, sans-serif';
      sCtx.fillText('SPPD PRECINCT HQ', 256, 102);
    }
    const pdSignTex = new THREE.CanvasTexture(signCanvas);
    pdSignTex.colorSpace = THREE.SRGBColorSpace;
    const pdSignGeo = new THREE.PlaneGeometry(11.0, 2.75);
    const pdSignMat = new THREE.MeshStandardMaterial({
      map: pdSignTex,
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.28,
      roughness: 0.35,
    });
    disposables.push(
      policeNavyMat,
      policeRedLightMat,
      policeBlueLightMat,
      goldMat,
      pdSignTex,
      pdSignGeo,
      pdSignMat,
    );

    // Exterior Precinct Entrance Canopy, Blue/Red Beacon & Facade Sign (facing +Z / doorSide N)
    const canopyZ = bz + bd * 0.5 + 2.1;
    addBox(doorWidth + 3.2, 0.32, 3.8, bx, baseY + doorHeight + 0.15, canopyZ, policeNavyMat);
    addBox(0.32, doorHeight, 0.32, bx - doorWidth * 0.5 - 1.2, baseY + doorHeight * 0.5, bz + bd * 0.5 + 3.7, steelMat);
    addBox(0.32, doorHeight, 0.32, bx + doorWidth * 0.5 + 1.2, baseY + doorHeight * 0.5, bz + bd * 0.5 + 3.7, steelMat);
    // Glowing precinct beacon strip on canopy edge
    addBox(2.0, 0.22, 0.28, bx - 1.2, baseY + doorHeight + 0.42, bz + bd * 0.5 + 3.9, policeRedLightMat, false, false);
    addBox(2.0, 0.22, 0.28, bx + 1.2, baseY + doorHeight + 0.42, bz + bd * 0.5 + 3.9, policeBlueLightMat, false, false);
    // Exterior Facade Sign Banner above ground floor
    const facadeBanner = new THREE.Mesh(pdSignGeo, pdSignMat);
    facadeBanner.position.set(bx, baseY + groundH + 1.9, bz + bd * 0.5 + 0.12);
    group.add(facadeBanner);

    // Interior: Precinct Front Desk & Dispatch Terminal (Center-West)
    const deskX = bx - 3.6;
    const deskZ = bz - 0.5;
    addBox(7.2, 1.08, 1.3, deskX, baseY + 0.54, deskZ, policeNavyMat);
    addBox(7.4, 0.08, 1.45, deskX, baseY + 1.12, deskZ, steelMat);
    addBox(0.08, 1.05, 6.8, deskX, baseY + 1.65, deskZ + 0.35, windowGlassMat, false, false);
    // Dual Dispatch Monitors on Desk
    for (const mx of [deskX - 1.6, deskX + 1.6]) {
      addBox(0.75, 0.5, 0.1, mx, baseY + 1.44, deskZ - 0.1, policeBlueLightMat, false, false);
    }
    addWallCollider(deskX - 3.7, deskX + 3.7, deskZ - 0.75, deskZ + 0.75, baseY + 1.4);

    // SPPD Wall Crest / Emblem Behind Dispatch Desk
    const wallCrest = new THREE.Mesh(pdSignGeo, pdSignMat);
    wallCrest.scale.set(0.62, 0.62, 1);
    wallCrest.position.set(deskX, baseY + 2.85, bz - bd * 0.5 + 0.66);
    group.add(wallCrest);
    addBox(0.85, 0.95, 0.12, deskX - 4.2, baseY + 2.75, bz - bd * 0.5 + 0.68, goldMat);

    // Interior: Holding Cell Block (North-East / Back-Right corner)
    const cellMinX = bx + 4.4;
    const cellMaxX = bx + bw * 0.5 - 0.8;
    const cellFrontZ = bz - 3.4;
    const cellBackZ = bz - bd * 0.5 + 0.8;
    // Steel bars along cell front (with doorway gap on left of cell)
    for (let barX = cellMinX + 1.8; barX <= cellMaxX; barX += 0.55) {
      addBox(0.09, groundH - 0.5, 0.09, barX, baseY + (groundH - 0.5) * 0.5, cellFrontZ, steelMat);
    }
    addBox(cellMaxX - cellMinX, 0.24, 0.16, (cellMinX + cellMaxX) * 0.5, baseY + 2.9, cellFrontZ, trimDarkMat);
    addWallCollider(cellMinX + 1.5, cellMaxX, cellFrontZ - 0.25, cellFrontZ + 0.25, baseY + groundH);
    // Cell Bench inside holding cell
    addBox(3.4, 0.45, 0.9, (cellMinX + cellMaxX) * 0.5 + 0.8, baseY + 0.23, cellBackZ + 1.0, steelMat);
    addWallCollider(cellMinX + 1.4, cellMaxX, cellBackZ + 0.5, cellBackZ + 1.6, baseY + 0.8);

    // Officer Lockers along West wall + Lobby Waiting Bench
    addBox(1.1, 2.4, 6.4, bx - bw * 0.5 + 1.25, baseY + 1.2, bz + 2.8, policeNavyMat);
    addWallCollider(bx - bw * 0.5 + 0.6, bx - bw * 0.5 + 1.9, bz - 0.5, bz + 6.1, baseY + 2.4);
    addBox(3.6, 0.5, 1.0, bx + 6.8, baseY + 0.25, bz + 4.6, woodCounterMat);
    addWallCollider(bx + 4.9, bx + 8.7, bz + 4.0, bz + 5.2, baseY + 0.8);
  } else if (id === 'hospital') {
    const medRedMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 1.5,
      roughness: 0.25,
    });
    const medTealMat = new THREE.MeshStandardMaterial({
      color: 0x0d9488,
      roughness: 0.48,
      metalness: 0.08,
    });
    const medWhiteMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.38,
      metalness: 0.06,
    });
    const monitorGlowMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.2,
      roughness: 0.2,
    });
    const healRingMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x16a34a,
      emissiveIntensity: 1.45,
      roughness: 0.2,
    });

    const erCanvas = document.createElement('canvas');
    erCanvas.width = 512;
    erCanvas.height = 128;
    const hCtx = erCanvas.getContext('2d');
    if (hCtx) {
      hCtx.fillStyle = '#f8fafc';
      hCtx.fillRect(0, 0, 512, 128);
      hCtx.strokeStyle = '#dc2626';
      hCtx.lineWidth = 8;
      hCtx.strokeRect(6, 6, 500, 116);
      hCtx.fillStyle = '#dc2626';
      hCtx.fillRect(28, 48, 56, 22);
      hCtx.fillRect(45, 31, 22, 56);
      hCtx.fillStyle = '#0f172a';
      hCtx.font = 'bold 36px system-ui, sans-serif';
      hCtx.textAlign = 'center';
      hCtx.fillText('SAN PALMA HOSPITAL', 282, 58);
      hCtx.fillStyle = '#0d9488';
      hCtx.font = 'bold 26px system-ui, sans-serif';
      hCtx.fillText('EMERGENCY · TRAUMA CENTER', 282, 98);
    }
    const erSignTex = new THREE.CanvasTexture(erCanvas);
    erSignTex.colorSpace = THREE.SRGBColorSpace;
    const erSignGeo = new THREE.PlaneGeometry(12.0, 3.0);
    const erSignMat = new THREE.MeshStandardMaterial({
      map: erSignTex,
      emissive: 0xf1f5f9,
      emissiveIntensity: 0.18,
      roughness: 0.35,
    });

    // Rooftop Helipad ("H" circle)
    const padCanvas = document.createElement('canvas');
    padCanvas.width = 256;
    padCanvas.height = 256;
    const pCtx = padCanvas.getContext('2d');
    if (pCtx) {
      pCtx.fillStyle = '#334155';
      pCtx.fillRect(0, 0, 256, 256);
      pCtx.strokeStyle = '#facc15';
      pCtx.lineWidth = 14;
      pCtx.beginPath();
      pCtx.arc(128, 128, 96, 0, Math.PI * 2);
      pCtx.stroke();
      pCtx.fillStyle = '#f8fafc';
      pCtx.font = 'bold 124px system-ui, sans-serif';
      pCtx.textAlign = 'center';
      pCtx.textBaseline = 'middle';
      pCtx.fillText('H', 128, 134);
    }
    const padTex = new THREE.CanvasTexture(padCanvas);
    padTex.colorSpace = THREE.SRGBColorSpace;
    const padGeo = new THREE.PlaneGeometry(12, 12);
    padGeo.rotateX(-Math.PI / 2);
    const padMat = new THREE.MeshStandardMaterial({ map: padTex, roughness: 0.72 });

    disposables.push(
      medRedMat,
      medTealMat,
      medWhiteMat,
      monitorGlowMat,
      healRingMat,
      erSignTex,
      erSignGeo,
      erSignMat,
      padTex,
      padGeo,
      padMat,
    );

    // Exterior ER Ambulance Port Canopy (facing -Z / doorSide S) + 3D Glowing Red Cross
    const canopyZ = bz - bd * 0.5 - 2.4;
    addBox(doorWidth + 4.0, 0.34, 4.4, bx, baseY + doorHeight + 0.16, canopyZ, medWhiteMat);
    addBox(0.36, doorHeight, 0.36, bx - doorWidth * 0.5 - 1.5, baseY + doorHeight * 0.5, bz - bd * 0.5 - 4.3, medWhiteMat);
    addBox(0.36, doorHeight, 0.36, bx + doorWidth * 0.5 + 1.5, baseY + doorHeight * 0.5, bz - bd * 0.5 - 4.3, medWhiteMat);
    // 3D Glowing Red Cross on Ambulance Canopy Face
    addBox(1.5, 0.42, 0.24, bx, baseY + doorHeight + 0.9, bz - bd * 0.5 - 4.55, medRedMat, false, false);
    addBox(0.42, 1.5, 0.24, bx, baseY + doorHeight + 0.9, bz - bd * 0.5 - 4.55, medRedMat, false, false);
    // Exterior Facade Sign Facing -Z Road
    const erBanner = new THREE.Mesh(erSignGeo, erSignMat);
    erBanner.rotation.y = Math.PI;
    erBanner.position.set(bx, baseY + groundH + 2.2, bz - bd * 0.5 - 0.12);
    group.add(erBanner);

    // Rooftop Helipad positioned beside penthouse
    const helipad = new THREE.Mesh(padGeo, padMat);
    helipad.position.set(bx + 7.2, baseY + totalH + 0.04, bz);
    group.add(helipad);

    // Interior: ER Triage Reception Counter (West side)
    const triX = bx - 6.8;
    const triZ = bz - 2.2;
    addBox(6.8, 1.04, 1.3, triX, baseY + 0.52, triZ, medWhiteMat);
    addBox(7.0, 0.08, 1.42, triX, baseY + 1.07, triZ, medTealMat);
    addBox(0.85, 0.52, 0.1, triX - 1.4, baseY + 1.38, triZ - 0.1, monitorGlowMat, false, false);
    addWallCollider(triX - 3.5, triX + 3.5, triZ - 0.75, triZ + 0.75, baseY + 1.35);

    // Interior: 3 ER Patient Bays along East side (Bed frame, Teal Blanket, Pillow, IV Stand, Heart Monitor)
    for (let bi = 0; bi < 3; bi++) {
      const bayZ = bz - 4.5 + bi * 5.2;
      const bedX = bx + 7.8;
      addBox(3.4, 0.48, 1.65, bedX, baseY + 0.24, bayZ, steelMat);
      addBox(3.2, 0.22, 1.48, bedX, baseY + 0.58, bayZ, medWhiteMat);
      addBox(2.2, 0.24, 1.5, bedX - 0.45, baseY + 0.6, bayZ, medTealMat);
      addBox(0.55, 0.16, 0.95, bedX + 1.15, baseY + 0.74, bayZ, medWhiteMat);
      // IV pole & glowing ECG monitor
      addBox(0.08, 2.1, 0.08, bedX + 1.4, baseY + 1.05, bayZ - 1.05, steelMat);
      addBox(0.5, 0.42, 0.14, bedX + 1.4, baseY + 1.55, bayZ + 1.05, monitorGlowMat, false, false);
      // Privacy partition curtain between bays
      if (bi < 2) {
        addBox(3.8, 2.2, 0.08, bedX, baseY + 1.45, bayZ + 2.6, windowGlassMat, false, false);
      }
      addWallCollider(bedX - 1.85, bedX + 1.85, bayZ - 0.95, bayZ + 0.95, baseY + 1.2);
    }

    // Waiting Room Seats near Front-Right entrance
    for (let wi = 0; wi < 3; wi++) {
      addBox(0.75, 0.48, 0.75, bx + 4.8 + wi * 1.1, baseY + 0.24, bz - 8.4, medTealMat);
    }
    addWallCollider(bx + 4.3, bx + 7.5, bz - 8.9, bz - 7.9, baseY + 0.8);

    // Floating Rotating 3D Medical Heal Cross + Glowing Floor Ring inside ER Lobby
    const healX = bx - 5.4;
    const healZ = bz + 3.4;
    const hRingGeo = new THREE.RingGeometry(0.68, 0.88, 28);
    hRingGeo.rotateX(-Math.PI / 2);
    const hRingMesh = new THREE.Mesh(hRingGeo, healRingMat);
    hRingMesh.position.set(healX, baseY + 0.06, healZ);
    group.add(hRingMesh);
    disposables.push(hRingGeo);

    const healPivot = new THREE.Group();
    healPivot.position.set(healX, baseY + 1.32, healZ);
    group.add(healPivot);

    const crossHGeo = new THREE.BoxGeometry(0.74, 0.24, 0.18);
    const crossVGeo = new THREE.BoxGeometry(0.24, 0.74, 0.18);
    disposables.push(crossHGeo, crossVGeo);
    const crossH = new THREE.Mesh(crossHGeo, healRingMat);
    const crossV = new THREE.Mesh(crossVGeo, healRingMat);
    healPivot.add(crossH, crossV);

    ctx.onHospitalPoint?.({ x: healX, y: baseY + 1.32, z: healZ }, healPivot);
  } else if (id === 'financial_tower') {
    // Apex Financial Tower (Downtown Financial) — spacious lobby with tactical cover + rooftop helipad deck
    const marbleMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.25,
      metalness: 0.14,
    });
    const darkGraniteMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.34,
      metalness: 0.22,
    });
    const liftCyanMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.45,
      roughness: 0.2,
    });

    // Rooftop Access Sign CanvasTexture
    const signCanvas = document.createElement('canvas');
    signCanvas.width = 512;
    signCanvas.height = 128;
    const sCtx = signCanvas.getContext('2d');
    if (sCtx) {
      sCtx.fillStyle = '#0f172a';
      sCtx.fillRect(0, 0, 512, 128);
      sCtx.strokeStyle = '#38bdf8';
      sCtx.lineWidth = 6;
      sCtx.strokeRect(5, 5, 502, 118);
      sCtx.fillStyle = '#38bdf8';
      sCtx.font = 'bold 34px system-ui, sans-serif';
      sCtx.textAlign = 'center';
      sCtx.fillText('APEX FINANCIAL TOWER', 256, 54);
      sCtx.fillStyle = '#fde047';
      sCtx.font = 'bold 28px system-ui, sans-serif';
      sCtx.fillText('ROOFTOP STAIRS & HELIPAD ↑', 256, 98);
    }
    const towerSignTex = new THREE.CanvasTexture(signCanvas);
    towerSignTex.colorSpace = THREE.SRGBColorSpace;
    const towerSignGeo = new THREE.PlaneGeometry(7.2, 1.8);
    const towerSignMat = new THREE.MeshStandardMaterial({
      map: towerSignTex,
      emissive: 0xffffff,
      emissiveMap: towerSignTex,
      emissiveIntensity: 0.35,
      roughness: 0.3,
    });

    // Rooftop Helipad ("H")
    const padCanvas = document.createElement('canvas');
    padCanvas.width = 256;
    padCanvas.height = 256;
    const pCtx = padCanvas.getContext('2d');
    if (pCtx) {
      pCtx.fillStyle = '#334155';
      pCtx.fillRect(0, 0, 256, 256);
      pCtx.strokeStyle = '#facc15';
      pCtx.lineWidth = 14;
      pCtx.beginPath();
      pCtx.arc(128, 128, 98, 0, Math.PI * 2);
      pCtx.stroke();
      pCtx.fillStyle = '#f8fafc';
      pCtx.font = 'bold 124px system-ui, sans-serif';
      pCtx.textAlign = 'center';
      pCtx.textBaseline = 'middle';
      pCtx.fillText('H', 128, 134);
    }
    const padTex = new THREE.CanvasTexture(padCanvas);
    padTex.colorSpace = THREE.SRGBColorSpace;
    const padGeo = new THREE.PlaneGeometry(13.2, 13.2);
    padGeo.rotateX(-Math.PI / 2);
    const padMat = new THREE.MeshStandardMaterial({ map: padTex, roughness: 0.72 });

    const liftRingGeo = new THREE.RingGeometry(0.95, 1.25, 28);
    liftRingGeo.rotateX(-Math.PI / 2);
    disposables.push(
      marbleMat,
      darkGraniteMat,
      liftCyanMat,
      towerSignTex,
      towerSignGeo,
      towerSignMat,
      padTex,
      padGeo,
      padMat,
      liftRingGeo,
    );

    // Exterior West Facade Banner over entrance
    const extSign = new THREE.Mesh(towerSignGeo, towerSignMat);
    extSign.rotation.y = -Math.PI * 0.5;
    extSign.position.set(bx - bw * 0.5 - 0.14, baseY + groundH + 1.8, bz);
    group.add(extSign);

    // Interior Cover: Security Desk facing West plaza + 4 Outer Marble Columns + 2 Tactical Rectangular Pillars
    const secX = bx - 0.2;
    addBox(1.3, 1.12, 4.8, secX, baseY + 0.56, bz, darkGraniteMat);
    addBox(1.45, 0.08, 5.0, secX, baseY + 1.16, bz, steelMat);
    addWallCollider(secX - 0.78, secX + 0.78, bz - 2.5, bz + 2.5, baseY + 1.45);

    // Front Rectangular Pillars where Miggy (North/South) & Zach crouch behind cover
    for (const pz of [bz - 4.8, bz + 4.8]) {
      const px = bx - 5.6;
      addBox(1.55, groundH - 0.16, 1.75, px, baseY + (groundH - 0.16) * 0.5, pz, marbleMat);
      addBox(1.66, 0.24, 1.86, px, baseY + 0.12, pz, darkGraniteMat);
      addWallCollider(px - 0.85, px + 0.85, pz - 0.95, pz + 0.95, baseY + groundH, false);
    }

    for (const px of [bx - 2.0, bx + 3.6]) {
      for (const pz of [bz - 8.6, bz + 8.6]) {
        addBox(1.1, groundH - 0.2, 1.1, px, baseY + (groundH - 0.2) * 0.5, pz, marbleMat);
        addWallCollider(px - 0.6, px + 0.6, pz - 0.6, pz + 0.6, baseY + groundH, false);
      }
    }

    // Back-East Elevator / Rooftop Stairwell Alcove inside Lobby
    const liftX = bx + bw * 0.5 - 2.3;
    addBox(0.3, 3.3, 4.4, bx + bw * 0.5 - 0.72, baseY + 1.65, bz, darkGraniteMat);
    addBox(0.18, 2.9, 3.2, bx + bw * 0.5 - 0.62, baseY + 1.45, bz, liftCyanMat, false, false);
    const innerSign = new THREE.Mesh(towerSignGeo, towerSignMat);
    innerSign.scale.set(0.55, 0.55, 1);
    innerSign.rotation.y = -Math.PI * 0.5;
    innerSign.position.set(bx + bw * 0.5 - 0.75, baseY + 3.85, bz);
    group.add(innerSign);

    const lobbyLiftRing = new THREE.Mesh(liftRingGeo, liftCyanMat);
    lobbyLiftRing.position.set(liftX, baseY + 0.06, bz);
    group.add(lobbyLiftRing);

    // Rooftop Deck (y = baseY + totalH) — West Rooftop Vestibule + Open Helipad + Safety Parapets
    const roofY = baseY + totalH;
    const heliX = bx + 2.2;
    const helipad = new THREE.Mesh(padGeo, padMat);
    helipad.position.set(heliX, roofY + 0.04, bz);
    group.add(helipad);

    // West-side Rooftop Stairwell Vestibule (enclosed on N, S, W; open East doorway facing Helipad!)
    const vestW = 5.0;
    const vestD = 7.4;
    const vestCx = bx - bw * 0.5 + vestW * 0.5 + 0.75;
    const vestH = 4.2;
    addBox(vestW, 0.25, vestD, vestCx, roofY + vestH, bz, roofMat); // vestibule roof
    addBox(0.45, vestH, vestD, vestCx - vestW * 0.5 + 0.22, roofY + vestH * 0.5, bz, outerWallMat);
    addBox(vestW, vestH, 0.45, vestCx, roofY + vestH * 0.5, bz - vestD * 0.5 + 0.22, outerWallMat);
    addBox(vestW, vestH, 0.45, vestCx, roofY + vestH * 0.5, bz + vestD * 0.5 - 0.22, outerWallMat);
    addWallCollider(vestCx - vestW * 0.5, vestCx - vestW * 0.5 + 0.5, bz - vestD * 0.5, bz + vestD * 0.5, roofY + vestH, false, roofY);
    addWallCollider(vestCx - vestW * 0.5, vestCx + vestW * 0.5, bz - vestD * 0.5, bz - vestD * 0.5 + 0.5, roofY + vestH, false, roofY);
    addWallCollider(vestCx - vestW * 0.5, vestCx + vestW * 0.5, bz + vestD * 0.5 - 0.5, bz + vestD * 0.5, roofY + vestH, false, roofY);

    // Return elevator beacon inside rooftop vestibule (for descending back to lobby anytime)
    const roofLiftRing = new THREE.Mesh(liftRingGeo, liftCyanMat);
    roofLiftRing.position.set(vestCx - 1.05, roofY + 0.05, bz);
    group.add(roofLiftRing);

    // Low Perimeter Safety Parapet Walls around Rooftop Rim
    const parH = 1.08;
    const parT = 0.5;
    addBox(bw, parH, parT, bx, roofY + parH * 0.5, bz - bd * 0.5 + parT * 0.5, darkGraniteMat);
    addBox(bw, parH, parT, bx, roofY + parH * 0.5, bz + bd * 0.5 - parT * 0.5, darkGraniteMat);
    addBox(parT, parH, bd, bx - bw * 0.5 + parT * 0.5, roofY + parH * 0.5, bz, darkGraniteMat);
    addBox(parT, parH, bd, bx + bw * 0.5 - parT * 0.5, roofY + parH * 0.5, bz, darkGraniteMat);
    addWallCollider(bx - bw * 0.5, bx + bw * 0.5, bz - bd * 0.5, bz - bd * 0.5 + parT, roofY + parH, false, roofY);
    addWallCollider(bx - bw * 0.5, bx + bw * 0.5, bz + bd * 0.5 - parT, bz + bd * 0.5, roofY + parH, false, roofY);
    addWallCollider(bx - bw * 0.5, bx - bw * 0.5 + parT, bz - bd * 0.5, bz + bd * 0.5, roofY + parH, false, roofY);
    addWallCollider(bx + bw * 0.5 - parT, bx + bw * 0.5, bz - bd * 0.5, bz + bd * 0.5, roofY + parH, false, roofY);

    ctx.rooftopDecks?.push({
      id: 'financial_tower_roof',
      name: 'Apex Financial Rooftop',
      minX: bx - bw * 0.5 + 0.45,
      maxX: bx + bw * 0.5 - 0.45,
      minZ: bz - bd * 0.5 + 0.45,
      maxZ: bz + bd * 0.5 - 0.45,
      y: roofY,
      helipadX: heliX,
      helipadZ: bz,
    });

    ctx.elevatorPortals?.push(
      {
        id: 'fin_up',
        label: 'Take Stairs / Lift to Rooftop',
        fromX: liftX,
        fromY: baseY,
        fromZ: bz,
        toX: vestCx + 1.65,
        toY: roofY,
        toZ: bz,
        toYaw: Math.PI * 0.5, // Facing East out onto the open Helipad!
      },
      {
        id: 'fin_down',
        label: 'Take Lift to Ground Lobby',
        fromX: vestCx - 1.05,
        fromY: roofY,
        fromZ: bz,
        toX: liftX - 2.6,
        toY: baseY,
        toZ: bz,
        toYaw: -Math.PI * 0.5,
      },
    );
  } else if (id === 'other_tower') {
    // Downtown North Helipad Tower (1st-Floor Interior + Elevator + Helipad Rooftop)
    const marbleMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.26,
      metalness: 0.12,
    });
    const darkSlateMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.36,
      metalness: 0.24,
    });
    const liftCyanMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });

    const signCanvas = document.createElement('canvas');
    signCanvas.width = 512;
    signCanvas.height = 128;
    const sCtx = signCanvas.getContext('2d');
    if (sCtx) {
      sCtx.fillStyle = '#0f172a';
      sCtx.fillRect(0, 0, 512, 128);
      sCtx.strokeStyle = '#38bdf8';
      sCtx.lineWidth = 6;
      sCtx.strokeRect(5, 5, 502, 118);
      sCtx.fillStyle = '#38bdf8';
      sCtx.font = 'bold 34px system-ui, sans-serif';
      sCtx.textAlign = 'center';
      sCtx.fillText('BAYVIEW CORP TOWER', 256, 54);
      sCtx.fillStyle = '#e2e8f0';
      sCtx.font = 'bold 26px system-ui, sans-serif';
      sCtx.fillText('1ST FLOOR LOBBY & HELIPAD', 256, 98);
    }
    const towerSignTex = new THREE.CanvasTexture(signCanvas);
    towerSignTex.colorSpace = THREE.SRGBColorSpace;
    const towerSignGeo = new THREE.PlaneGeometry(6.8, 1.7);
    const towerSignMat = new THREE.MeshStandardMaterial({
      map: towerSignTex,
      emissive: 0xffffff,
      emissiveMap: towerSignTex,
      emissiveIntensity: 0.3,
      roughness: 0.35,
    });

    const padCanvas = document.createElement('canvas');
    padCanvas.width = 256;
    padCanvas.height = 256;
    const pCtx = padCanvas.getContext('2d');
    if (pCtx) {
      pCtx.fillStyle = '#334155';
      pCtx.fillRect(0, 0, 256, 256);
      pCtx.strokeStyle = '#38bdf8';
      pCtx.lineWidth = 14;
      pCtx.beginPath();
      pCtx.arc(128, 128, 96, 0, Math.PI * 2);
      pCtx.stroke();
      pCtx.fillStyle = '#f8fafc';
      pCtx.font = 'bold 124px system-ui, sans-serif';
      pCtx.textAlign = 'center';
      pCtx.textBaseline = 'middle';
      pCtx.fillText('H', 128, 134);
    }
    const padTex = new THREE.CanvasTexture(padCanvas);
    padTex.colorSpace = THREE.SRGBColorSpace;
    const padGeo = new THREE.PlaneGeometry(12.2, 12.2);
    padGeo.rotateX(-Math.PI / 2);
    const padMat = new THREE.MeshStandardMaterial({ map: padTex, roughness: 0.72 });

    const liftRingGeo = new THREE.RingGeometry(0.85, 1.15, 24);
    liftRingGeo.rotateX(-Math.PI / 2);
    disposables.push(
      marbleMat,
      darkSlateMat,
      liftCyanMat,
      towerSignTex,
      towerSignGeo,
      towerSignMat,
      padTex,
      padGeo,
      padMat,
      liftRingGeo,
    );

    const extSign = new THREE.Mesh(towerSignGeo, towerSignMat);
    extSign.rotation.y = -Math.PI * 0.5;
    extSign.position.set(bx - bw * 0.5 - 0.14, baseY + groundH + 1.8, bz);
    group.add(extSign);

    // 1st-floor Lobby Reception Desk + 4 Interior Pillars + Elevator Alcove on East Wall
    addBox(1.2, 1.08, 4.4, bx - 0.2, baseY + 0.54, bz - 6.8, darkSlateMat);
    addBox(1.35, 0.08, 4.6, bx - 0.2, baseY + 1.12, bz - 6.8, steelMat);
    addWallCollider(bx - 0.9, bx + 0.55, bz - 9.2, bz - 4.4, baseY + 1.4);

    for (const pz of [bz - 9.2, bz + 9.2]) {
      for (const px of [bx - 2.6, bx + 2.4]) {
        addBox(0.9, groundH - 0.2, 0.9, px, baseY + (groundH - 0.2) * 0.5, pz, marbleMat);
        addWallCollider(px - 0.5, px + 0.5, pz - 0.5, pz + 0.5, baseY + groundH);
      }
    }

    // Back-East Elevator Doors & Glowing Floor Ring inside 1st-Floor Lobby
    const lobbyLiftX = bx + bw * 0.5 - 2.1;
    addBox(0.32, 3.2, 4.2, bx + bw * 0.5 - 0.72, baseY + 1.6, bz, darkSlateMat);
    addBox(0.18, 2.8, 2.8, bx + bw * 0.5 - 0.62, baseY + 1.4, bz, liftCyanMat, false, false);
    const lobbyLiftRing = new THREE.Mesh(liftRingGeo, liftCyanMat);
    lobbyLiftRing.position.set(lobbyLiftX, baseY + 0.05, bz);
    group.add(lobbyLiftRing);

    // Rooftop Helipad + Return Elevator Beacon + Parapet Rim
    const lRoofY = baseY + totalH;
    const padMesh = new THREE.Mesh(padGeo, padMat);
    padMesh.position.set(bx, lRoofY + 0.04, bz);
    group.add(padMesh);

    const roofLiftX = bx - bw * 0.5 + 1.8;
    const roofLiftZ = bz + 9.5;
    const roofLiftRing = new THREE.Mesh(liftRingGeo, liftCyanMat);
    roofLiftRing.position.set(roofLiftX, lRoofY + 0.05, roofLiftZ);
    group.add(roofLiftRing);

    const parH = 1.05;
    const parT = 0.45;
    addBox(bw, parH, parT, bx, lRoofY + parH * 0.5, bz - bd * 0.5 + parT * 0.5, roofMat);
    addBox(bw, parH, parT, bx, lRoofY + parH * 0.5, bz + bd * 0.5 - parT * 0.5, roofMat);
    addBox(parT, parH, bd, bx - bw * 0.5 + parT * 0.5, lRoofY + parH * 0.5, bz, roofMat);
    addBox(parT, parH, bd, bx + bw * 0.5 - parT * 0.5, lRoofY + parH * 0.5, bz, roofMat);
    addWallCollider(bx - bw * 0.5, bx + bw * 0.5, bz - bd * 0.5, bz - bd * 0.5 + parT, lRoofY + parH, false, lRoofY);
    addWallCollider(bx - bw * 0.5, bx + bw * 0.5, bz + bd * 0.5 - parT, bz + bd * 0.5, lRoofY + parH, false, lRoofY);
    addWallCollider(bx - bw * 0.5, bx - bw * 0.5 + parT, bz - bd * 0.5, bz + bd * 0.5, lRoofY + parH, false, lRoofY);
    addWallCollider(bx + bw * 0.5 - parT, bx + bw * 0.5, bz - bd * 0.5, bz + bd * 0.5, lRoofY + parH, false, lRoofY);

    ctx.rooftopDecks?.push({
      id: 'other_tower_roof',
      name: 'Downtown North Helipad Tower',
      minX: bx - bw * 0.5 + 0.45,
      maxX: bx + bw * 0.5 - 0.45,
      minZ: bz - bd * 0.5 + 0.45,
      maxZ: bz + bd * 0.5 - 0.45,
      y: lRoofY,
      helipadX: bx,
      helipadZ: bz,
    });

    ctx.elevatorPortals?.push(
      {
        id: 'other_roof_down',
        label: 'Take an elevator',
        fromX: roofLiftX,
        fromY: lRoofY,
        fromZ: roofLiftZ,
        toX: bx + 2.4,
        toY: baseY,
        toZ: bz,
        toYaw: -Math.PI * 0.5,
      },
      {
        id: 'other_up',
        label: 'Take an elevator to Helipad',
        fromX: lobbyLiftX,
        fromY: baseY,
        fromZ: bz,
        toX: roofLiftX + 2.2,
        toY: lRoofY,
        toZ: roofLiftZ - 1.8,
        toYaw: Math.PI * 0.25,
      },
    );
  } else if (id === 'zach_miggy_house') {
    const sofaMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.84,
    });
    const rugMat = new THREE.MeshStandardMaterial({
      color: 0x4c1d95,
      roughness: 0.92,
    });
    const bedSheetMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.82,
    });
    const zachBlanketMat = new THREE.MeshStandardMaterial({
      color: 0x7c3aed,
      roughness: 0.85,
    });
    const miggyBlanketMat = new THREE.MeshStandardMaterial({
      color: 0xea580c,
      roughness: 0.85,
    });
    const tvScreenMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive: 0x1e293b,
      emissiveIntensity: 0.85,
      roughness: 0.18,
    });

    const houseCanvas = document.createElement('canvas');
    houseCanvas.width = 512;
    houseCanvas.height = 128;
    const hCtx = houseCanvas.getContext('2d');
    if (hCtx) {
      hCtx.fillStyle = '#1e1b4b';
      hCtx.fillRect(0, 0, 512, 128);
      hCtx.strokeStyle = '#c084fc';
      hCtx.lineWidth = 8;
      hCtx.strokeRect(6, 6, 500, 116);
      hCtx.fillStyle = '#f8fafc';
      hCtx.font = 'bold 38px system-ui, sans-serif';
      hCtx.textAlign = 'center';
      hCtx.textBaseline = 'middle';
      hCtx.fillText("ZACH & MIGGY'S HOUSE", 256, 66);
    }
    const houseTex = new THREE.CanvasTexture(houseCanvas);
    houseTex.colorSpace = THREE.SRGBColorSpace;
    const houseSignGeo = new THREE.PlaneGeometry(7.2, 1.8);
    const houseSignMat = new THREE.MeshStandardMaterial({
      map: houseTex,
      emissive: 0xffffff,
      emissiveMap: houseTex,
      emissiveIntensity: 0.25,
      roughness: 0.4,
    });
    disposables.push(
      sofaMat,
      rugMat,
      bedSheetMat,
      zachBlanketMat,
      miggyBlanketMat,
      tvScreenMat,
      houseTex,
      houseSignGeo,
      houseSignMat,
    );

    const extSign = new THREE.Mesh(houseSignGeo, houseSignMat);
    extSign.rotation.y = -Math.PI * 0.5;
    extSign.position.set(bx - bw * 0.5 - 0.14, baseY + groundH + 0.55, bz);
    group.add(extSign);

    // Living Room Rug, Sofa, Coffee Table & TV against North Wall
    addBox(6.8, 0.03, 5.2, bx - 1.5, baseY + 0.04, bz - 3.8, rugMat, false, true);
    addBox(4.0, 0.46, 1.15, bx - 1.5, baseY + 0.24, bz - 2.1, sofaMat);
    addBox(4.0, 0.56, 0.32, bx - 1.5, baseY + 0.65, bz - 1.65, sofaMat);
    addWallCollider(bx - 3.6, bx + 0.6, bz - 2.8, bz - 1.4, baseY + 1.0);

    addBox(2.2, 0.08, 1.0, bx - 1.5, baseY + 0.42, bz - 3.9, woodCounterMat);
    addWallCollider(bx - 2.7, bx - 0.3, bz - 4.5, bz - 3.3, baseY + 0.6);

    const tvZ = bz - bd * 0.5 + 1.15;
    addBox(3.4, 0.65, 0.75, bx - 1.5, baseY + 0.33, tvZ, woodCounterMat);
    addBox(2.6, 1.35, 0.14, bx - 1.5, baseY + 1.48, tvZ - 0.12, trimDarkMat);
    addBox(2.4, 1.18, 0.16, bx - 1.5, baseY + 1.48, tvZ - 0.09, tvScreenMat, false, false);
    addWallCollider(bx - 3.3, bx + 0.3, tvZ - 0.45, tvZ + 0.45, baseY + 2.2);

    // Kitchenette & Fridge along South Wall
    const kitZ = bz + bd * 0.5 - 1.25;
    addBox(5.6, 0.96, 1.15, bx - 2.2, baseY + 0.48, kitZ, woodCounterMat);
    addBox(5.7, 0.08, 1.25, bx - 2.2, baseY + 0.99, kitZ, steelMat);
    addBox(1.25, 2.25, 1.2, bx - 6.0, baseY + 1.13, kitZ, steelMat);
    addWallCollider(bx - 6.7, bx + 0.7, kitZ - 0.7, kitZ + 0.7, baseY + 2.3);

    // East Bedroom Wing: Zach's Bed (North-East, purple blanket) & Miggy's Bed (South-East, orange blanket)
    const bedX = bx + 6.8;
    for (const [bedZ, blanketMat] of [
      [bz - 3.4, zachBlanketMat],
      [bz + 3.4, miggyBlanketMat],
    ] as const) {
      addBox(2.6, 0.42, 3.2, bedX, baseY + 0.21, bedZ, woodCounterMat);
      addBox(2.4, 0.26, 3.0, bedX, baseY + 0.54, bedZ, bedSheetMat);
      addBox(2.42, 0.28, 2.0, bedX, baseY + 0.56, bedZ + 0.45, blanketMat);
      addBox(0.85, 0.18, 0.5, bedX, baseY + 0.72, bedZ - 1.15, bedSheetMat);
      addWallCollider(bedX - 1.4, bedX + 1.4, bedZ - 1.7, bedZ + 1.7, baseY + 1.1);
    }
  } else if (id === 'clothes') {
    const obsidianMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.42,
      metalness: 0.22,
    });
    const amberGlowMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 1.4,
      roughness: 0.25,
    });
    const mirrorMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.08,
      metalness: 0.92,
    });
    const garmentColors = [0x141418, 0xf1f5f9, 0x991b1b, 0x1d4ed8, 0x065f46, 0xb45309];
    const garmentMats = garmentColors.map(
      (col) =>
        new THREE.MeshStandardMaterial({
          color: col,
          roughness: 0.8,
          metalness: 0.04,
        }),
    );

    const shopCanvas = document.createElement('canvas');
    shopCanvas.width = 512;
    shopCanvas.height = 128;
    const cCtx = shopCanvas.getContext('2d');
    if (cCtx) {
      cCtx.fillStyle = '#090d16';
      cCtx.fillRect(0, 0, 512, 128);
      cCtx.strokeStyle = '#f59e0b';
      cCtx.lineWidth = 7;
      cCtx.strokeRect(7, 7, 498, 114);
      cCtx.fillStyle = '#f8fafc';
      cCtx.font = '900 40px system-ui, sans-serif';
      cCtx.textAlign = 'center';
      cCtx.fillText('MARCIEROS', 256, 56);
      cCtx.fillStyle = '#fbbf24';
      cCtx.font = '700 22px system-ui, sans-serif';
      cCtx.fillText('CLOTHES & APPAREL SHOP', 256, 98);
    }
    const shopSignTex = new THREE.CanvasTexture(shopCanvas);
    shopSignTex.colorSpace = THREE.SRGBColorSpace;
    const shopSignGeo = new THREE.PlaneGeometry(8.2, 2.05);
    const shopSignMat = new THREE.MeshStandardMaterial({
      map: shopSignTex,
      emissive: 0xffffff,
      emissiveMap: shopSignTex,
      emissiveIntensity: 0.34,
      roughness: 0.32,
    });

    disposables.push(
      obsidianMat,
      amberGlowMat,
      mirrorMat,
      shopSignTex,
      shopSignGeo,
      shopSignMat,
      ...garmentMats,
    );

    // Exterior Sign Banner facing West (-X) above boutique storefront
    const facadeBanner = new THREE.Mesh(shopSignGeo, shopSignMat);
    facadeBanner.rotation.y = -Math.PI * 0.5;
    facadeBanner.position.set(bx - bw * 0.5 - 0.16, baseY + groundH + 0.9, bz);
    group.add(facadeBanner);

    // Interior Wall Branding Crest on East Wall
    const wallCrest = new THREE.Mesh(shopSignGeo, shopSignMat);
    wallCrest.rotation.y = -Math.PI * 0.5;
    wallCrest.scale.set(0.7, 0.7, 1);
    wallCrest.position.set(bx + bw * 0.5 - 0.68, baseY + 2.85, bz);
    group.add(wallCrest);

    // Checkout & Tailoring Counter near East Wall
    const counterX = bx + bw * 0.5 - 2.35;
    addBox(1.1, 1.05, 5.4, counterX, baseY + 0.53, bz, obsidianMat);
    addBox(1.22, 0.08, 5.5, counterX, baseY + 1.08, bz, woodCounterMat);
    addWallCollider(counterX - 0.65, counterX + 0.65, bz - 2.8, bz + 2.8, baseY + 1.4);

    // Central Display Island (folded shirt stacks)
    addBox(2.2, 0.85, 3.6, bx - 0.6, baseY + 0.43, bz, obsidianMat);
    addBox(2.35, 0.08, 3.75, bx - 0.6, baseY + 0.88, bz, woodCounterMat);
    for (let s = 0; s < 4; s++) {
      const sz = bz - 1.15 + s * 0.76;
      addBox(0.68, 0.14, 0.56, bx - 0.95, baseY + 0.99, sz, garmentMats[s % garmentMats.length]);
      addBox(0.68, 0.22, 0.56, bx - 0.2, baseY + 1.03, sz, garmentMats[(s + 2) % garmentMats.length]);
    }
    addWallCollider(bx - 1.8, bx + 0.6, bz - 1.9, bz + 1.9, baseY + 1.2);

    // Hanging Garment Racks along North & South interior walls
    for (const side of [-1, 1]) {
      const rackZ = bz + side * (bd * 0.5 - 1.8);
      for (const rx of [bx - 2.4, bx + 2.2]) {
        // Steel frame + rail
        addBox(3.4, 0.08, 0.08, rx, baseY + 1.85, rackZ, steelMat);
        addBox(0.08, 1.85, 0.55, rx - 1.65, baseY + 0.93, rackZ, trimDarkMat);
        addBox(0.08, 1.85, 0.55, rx + 1.65, baseY + 0.93, rackZ, trimDarkMat);
        for (let g = 0; g < 6; g++) {
          const gx = rx - 1.25 + g * 0.5;
          addBox(0.14, 0.88, 0.46, gx, baseY + 1.32, rackZ, garmentMats[(g + (side > 0 ? 1 : 3)) % garmentMats.length]);
        }
        addWallCollider(rx - 1.75, rx + 1.75, rackZ - 0.42, rackZ + 0.42, baseY + 1.9);
      }
    }

    // Fitting Mirror on South-East corner wall
    addBox(1.5, 2.35, 0.12, bx + 2.4, baseY + 1.35, bz + bd * 0.5 - 0.65, trimDarkMat);
    addBox(1.3, 2.15, 0.14, bx + 2.4, baseY + 1.35, bz + bd * 0.5 - 0.62, mirrorMat, false, false);

    // Floating Rotating 3D Wardrobe / Hanger Emblem + Glowing Floor Ring in Center-East Aisle
    const shopX = bx + 2.6;
    const shopZ = bz;
    const ringGeo = new THREE.RingGeometry(0.75, 0.98, 28);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMesh = new THREE.Mesh(ringGeo, amberGlowMat);
    ringMesh.position.set(shopX, baseY + 0.06, shopZ);
    group.add(ringMesh);
    disposables.push(ringGeo);

    const clothesPivot = new THREE.Group();
    clothesPivot.position.set(shopX, baseY + 1.34, shopZ);
    group.add(clothesPivot);

    const torsoPropGeo = new THREE.BoxGeometry(0.56, 0.62, 0.18);
    const sleevePropGeo = new THREE.BoxGeometry(0.92, 0.2, 0.16);
    const hangerHookGeo = new THREE.BoxGeometry(0.08, 0.22, 0.08);
    disposables.push(torsoPropGeo, sleevePropGeo, hangerHookGeo);

    const torsoProp = new THREE.Mesh(torsoPropGeo, amberGlowMat);
    const sleeveProp = new THREE.Mesh(sleevePropGeo, amberGlowMat);
    sleeveProp.position.set(0, 0.2, 0);
    const hangerHook = new THREE.Mesh(hangerHookGeo, steelMat);
    hangerHook.position.set(0, 0.42, 0);
    clothesPivot.add(torsoProp, sleeveProp, hangerHook);

    ctx.onClothesPoint?.({ x: shopX, y: baseY + 1.34, z: shopZ }, clothesPivot);
  }

  const zone: InteriorZone = {
    id,
    name,
    minX: bx - bw * 0.5 + 0.3,
    maxX: bx + bw * 0.5 - 0.3,
    minZ: bz - bd * 0.5 + 0.3,
    maxZ: bz + bd * 0.5 - 0.3,
    ceilingY: baseY + groundH - 0.15,
    doorX,
    doorZ,
  };
  interiors.push(zone);
  return zone;
}
