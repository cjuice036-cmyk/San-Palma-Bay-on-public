import * as THREE from 'three';
import { buildEnterableBuilding, InteriorLightEntry } from './interiors';
import { ProceduralTexturePack } from './textures';
import {
  BuildingCollider,
  ElevatorPortal,
  GroundSurface,
  GymStation,
  InteriorZone,
  LemonadeStandInfo,
  RampCollider,
  RooftopDeck,
  WorldQuery,
} from './types';

const SHARED_WORLD_UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);

export interface WorldBuildResult {
  group: THREE.Group;
  query: WorldQuery;
  interiorLights: InteriorLightEntry[];
  setShadowsEnabled: (enabled: boolean) => void;
  updateWater: (elapsed: number) => void;
  updateAtmosphere: (
    nightFactor: number,
    wetness: number,
    waterColor: THREE.Color,
  ) => void;
  getDistrictName: (x: number, z: number) => string;
  dispose: () => void;
}

export function buildSanPalmaWorld(
  textures: ProceduralTexturePack,
  isSoftwareGl: boolean,
  lowShader = isSoftwareGl,
  castShadows = !isSoftwareGl,
): WorldBuildResult {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const shadowMeshes: THREE.Mesh[] = [];
  const shadowInstanced: THREE.InstancedMesh[] = [];
  const interiorLights: InteriorLightEntry[] = [];
  const markShadowCaster = <T extends THREE.Mesh>(m: T): T => {
    m.castShadow = castShadows;
    shadowMeshes.push(m);
    return m;
  };

  const WATER_LEVEL = -0.35;
  const BEACH_TOP_X = -75;
  const WORLD_MIN_X = -250;
  const WORLD_MAX_X = 500;
  const WORLD_MIN_Z = -355;
  const WORLD_MAX_Z = 355;
  const WORLD_MIN = -355;
  const WORLD_MAX = 500;

  const roadCoordsX = [-60, 0, 60, 120, 180, 240, 300, 360];
  const roadCoordsZ = [-300, -240, -180, -120, -60, 0, 60, 120, 180, 240, 300];

  const AIRPORT_BOUNDS = {
    minX: 204,
    maxX: 468,
    minZ: 68,
    maxZ: 270,
  };

  const buildings: BuildingCollider[] = [];
  const interiors: InteriorZone[] = [];
  const rooftopDecks: RooftopDeck[] = [];
  const elevatorPortals: ElevatorPortal[] = [];
  const gymStations: GymStation[] = [];
  let savePoint: { x: number; y: number; z: number } | null = null;
  let saveIconPivot: THREE.Group | null = null;
  let hospitalPoint: { x: number; y: number; z: number } | null = null;
  let hospitalIconPivot: THREE.Group | null = null;
  let lemonadeStand: LemonadeStandInfo | null = null;
  const ramps: RampCollider[] = [
    // 1. Harbor Pier Stunt Ramp launching west into the bay
    {
      x: -148,
      z: 39,
      width: 8,
      length: 14,
      height: 3.4,
      dirX: -1,
      dirZ: 0,
    },
    // 2. Downtown Avenue Stunt Ramp (facing North -Z)
    {
      x: 0,
      z: -86,
      width: 6.5,
      length: 13,
      height: 2.9,
      dirX: 0,
      dirZ: -1,
    },
    // 3. Midtown Boulevard Stunt Ramp (facing South +Z)
    {
      x: 120,
      z: 34,
      width: 6.5,
      length: 13,
      height: 2.9,
      dirX: 0,
      dirZ: 1,
    },
    // 4. Airport Perimeter Stunt Ramp (facing East toward Crosswind Runway)
    {
      x: 180,
      z: 145,
      width: 7.0,
      length: 13,
      height: 3.1,
      dirX: 1,
      dirZ: 0,
    },
  ];

  // Ground height function (continuous & deterministic)
  const getGroundHeight = (x: number, z: number): number => {
    // Pier deck check
    if (x >= -156 && x <= -74 && z >= 33 && z <= 45) {
      let pierY = 0.9;
      const r0 = ramps[0];
      const dx = x - r0.x;
      const dz = z - r0.z;
      if (Math.abs(dz) <= r0.width * 0.5 && Math.abs(dx) <= r0.length * 0.5) {
        const t = THREE.MathUtils.clamp((r0.length * 0.5 - dx) / r0.length, 0, 1);
        pierY = Math.max(pierY, 0.9 + t * r0.height);
      }
      return pierY;
    }

    // Check land stunt ramps
    for (let i = 1; i < ramps.length; i++) {
      const r = ramps[i];
      const rx = x - r.x;
      const rz = z - r.z;
      const along = rx * r.dirX + rz * r.dirZ;
      const across = Math.abs(-rx * r.dirZ + rz * r.dirX);
      if (across <= r.width * 0.5 && Math.abs(along) <= r.length * 0.5) {
        const t = (along + r.length * 0.5) / r.length;
        return 0.02 + t * r.height;
      }
    }

    // Airport tarmac & runways remain dead-flat at y = 0
    if (
      x >= AIRPORT_BOUNDS.minX &&
      x <= AIRPORT_BOUNDS.maxX &&
      z >= AIRPORT_BOUNDS.minZ &&
      z <= AIRPORT_BOUNDS.maxZ
    ) {
      return 0;
    }

    // Sloped coastal beach & seabed west of BEACH_TOP_X (-75)
    if (x < BEACH_TOP_X) {
      const dist = BEACH_TOP_X - x;
      const slope = Math.min(4.2, dist * 0.055);
      return -slope;
    }

    // Sidewalk curb height inside expanded city blocks (outside 14m wide roads & dirt lot)
    if (
      x > -53 &&
      x < 367 &&
      z > -307 &&
      z < 307 &&
      !(x > 187 && z > 67) &&
      !(x >= 127 && x <= 173 && z >= 127 && z <= 173)
    ) {
      let minDx = Infinity;
      for (let i = 0; i < roadCoordsX.length; i++) {
        const rx = roadCoordsX[i];
        if (rx > 180 && z > 67) continue;
        const d = Math.abs(x - rx);
        if (d < minDx) minDx = d;
      }
      let minDz = Infinity;
      for (let i = 0; i < roadCoordsZ.length; i++) {
        const rz = roadCoordsZ[i];
        if (rz > 60 && x > 187) continue;
        const d = Math.abs(z - rz);
        if (d < minDz) minDz = d;
      }
      const curbDist = Math.min(minDx - 7.0, minDz - 7.0);
      if (curbDist > 0) {
        return 0.14 * Math.min(1, curbDist / 0.26);
      }
    }

    return 0;
  };

  const getWaterDepth = (x: number, z: number): number => {
    const gh = getGroundHeight(x, z);
    if (x < BEACH_TOP_X - 4 && gh < WATER_LEVEL) {
      return WATER_LEVEL - gh;
    }
    return 0;
  };

  // 1. Extended Land Terrain (east of beach top) + Sloped Beach Mesh
  const landGeo = new THREE.PlaneGeometry(1400, 1600);
  landGeo.rotateX(-Math.PI / 2);
  const landMat = new THREE.MeshStandardMaterial({
    map: textures.grass,
    roughness: 0.92,
    metalness: 0.0,
  });
  textures.grass.repeat.set(24, 24);
  disposables.push(landGeo, landMat);
  const landMesh = new THREE.Mesh(landGeo, landMat);
  landMesh.position.set(BEACH_TOP_X + 700, -0.02, 0);
  landMesh.receiveShadow = true;
  group.add(landMesh);

  // Beach sand strip (-75 to -60 flat boardwalk/sand + sloped seabed -75 to -255)
  const beachFlatGeo = new THREE.PlaneGeometry(24, 1600);
  beachFlatGeo.rotateX(-Math.PI / 2);
  const sandMat = new THREE.MeshStandardMaterial({
    map: textures.sand,
    roughness: 0.9,
    metalness: 0.02,
  });
  disposables.push(beachFlatGeo, sandMat);
  const beachFlat = new THREE.Mesh(beachFlatGeo, sandMat);
  beachFlat.position.set(-63, -0.005, 0);
  beachFlat.receiveShadow = true;
  group.add(beachFlat);

  // Unpaved Dirt & Gravel Zones (Airport Perimeter, Eastside Yard, East Offroad Lot, North Coastal Trail)
  const dirtMat = new THREE.MeshStandardMaterial({
    map: textures.dirt,
    roughness: 0.96,
    metalness: 0.0,
  });
  const dirtZones: [number, number, number, number][] = [
    [150, 150, 46, 46], // Eastside Dirt & Gravel Yard
    [196, 169, 18, 202], // Airport Perimeter Dirt Shoulder
    [412, -10, 76, 124], // Eastside Off-Road Dirt Track / Lot
    [1, -322.5, 108, 25], // North Coastal Dirt Trail
  ];
  disposables.push(dirtMat);
  for (const [dx, dz, dw, dd] of dirtZones) {
    const dGeo = new THREE.PlaneGeometry(dw, dd);
    dGeo.rotateX(-Math.PI / 2);
    disposables.push(dGeo);
    const dMesh = new THREE.Mesh(dGeo, dirtMat);
    dMesh.position.set(dx, 0.004, dz);
    dMesh.receiveShadow = true;
    group.add(dMesh);
  }

  // Sloped beach & ocean floor
  const slopeGeo = new THREE.PlaneGeometry(180, 1600, 24, 1);
  slopeGeo.rotateX(-Math.PI / 2);
  const posAttr = slopeGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const lx = posAttr.getX(i);
    const wx = -165 + lx;
    const dist = Math.max(0, BEACH_TOP_X - wx);
    posAttr.setY(i, -Math.min(4.2, dist * 0.055));
  }
  slopeGeo.computeVertexNormals();
  disposables.push(slopeGeo);
  const slopeMesh = new THREE.Mesh(slopeGeo, sandMat);
  slopeMesh.position.set(-165, 0, 0);
  slopeMesh.receiveShadow = true;
  group.add(slopeMesh);

  // Deep ocean seabed horizon extension
  const seabedGeo = new THREE.PlaneGeometry(950, 1800);
  seabedGeo.rotateX(-Math.PI / 2);
  const seabedMat = new THREE.MeshStandardMaterial({
    color: 0x0c4a6e,
    roughness: 0.95,
  });
  disposables.push(seabedGeo, seabedMat);
  const seabed = new THREE.Mesh(seabedGeo, seabedMat);
  seabed.position.set(-720, -4.2, 0);
  group.add(seabed);

  // 2. Animated Ocean Water Surface (PBR MeshPhysicalMaterial or MeshStandardMaterial on lowShader + vertex wave)
  const waterSegs = lowShader ? 32 : 56;
  const waterGeo = new THREE.PlaneGeometry(1300, 1800, waterSegs, waterSegs);
  waterGeo.rotateX(-Math.PI / 2);
  const waterUniforms = { uTime: { value: 0 } };
  const waterMat =
    lowShader || isSoftwareGl
      ? new THREE.MeshStandardMaterial({
          color: 0x0ea5e9,
          map: textures.waterRipple,
          roughness: 0.16,
          metalness: 0.12,
          transparent: true,
          opacity: 0.84,
        })
      : new THREE.MeshPhysicalMaterial({
          color: 0x0ea5e9,
          map: textures.waterRipple,
          roughness: 0.14,
          metalness: 0.12,
          clearcoat: 0.85,
          clearcoatRoughness: 0.12,
          transparent: true,
          opacity: 0.84,
        });
  waterMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = waterUniforms.uTime;
    shader.vertexShader =
      `uniform float uTime;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         float wave1 = sin(position.x * 0.09 + uTime * 1.6) * 0.11;
         float wave2 = cos(position.z * 0.07 + uTime * 1.2) * 0.09;
         transformed.y += wave1 + wave2;`,
      );
  };
  disposables.push(waterGeo, waterMat);
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(-700, WATER_LEVEL, 0);
  waterMesh.receiveShadow = true;
  group.add(waterMesh);

  // 3. Harbor Pier & Pilings
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x78553a,
    roughness: 0.86,
    metalness: 0.04,
  });
  const pierDeckGeo = new THREE.BoxGeometry(82, 0.35, 12);
  const pilingGeo = new THREE.CylinderGeometry(0.28, 0.3, 5.2, 8);
  disposables.push(woodMat, pierDeckGeo, pilingGeo);
  const pierDeck = markShadowCaster(new THREE.Mesh(pierDeckGeo, woodMat));
  pierDeck.position.set(-115, 0.725, 39);
  pierDeck.receiveShadow = true;
  group.add(pierDeck);

  for (let px = -152; px <= -78; px += 9) {
    for (const pz of [34, 44]) {
      const piling = new THREE.Mesh(pilingGeo, woodMat);
      piling.position.set(px, -1.6, pz);
      group.add(piling);
    }
  }

  // 4. Expanded Asphalt Road Network (shared material + UV-scaled road segments)
  const scalePlaneUvY = (geo: THREE.PlaneGeometry, repY: number) => {
    const uv = geo.attributes.uv;
    for (let k = 0; k < uv.count; k++) {
      uv.setY(k, uv.getY(k) * repY);
    }
  };
  textures.roadAsphalt.repeat.set(1, 1);
  const roadMat = new THREE.MeshStandardMaterial({
    map: textures.roadAsphalt,
    roughness: 0.84,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  disposables.push(roadMat);

  // North-South Avenues (x = 240, 300, 360 stop at z = 67 Terminal Boulevard)
  for (const rx of roadCoordsX) {
    const isEastTerminalAve = rx > 180;
    const len = isEastTerminalAve ? 374 : 614; // [-307..67] or [-307..307]
    const centerZ = isEastTerminalAve ? -120 : 0;
    const geo = new THREE.PlaneGeometry(14, len);
    scalePlaneUvY(geo, Math.round(len / 15));
    geo.rotateX(-Math.PI / 2);
    disposables.push(geo);
    const mesh = new THREE.Mesh(geo, roadMat);
    mesh.position.set(rx, 0.015, centerZ);
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // East-West Cross Streets (z >= 120 stop at x = 187 West Airport Perimeter Ave)
  for (const rz of roadCoordsZ) {
    const isSouthOfAirportTop = rz > 60;
    const len = isSouthOfAirportTop ? 254 : 434; // [-67..187] or [-67..367]
    const centerX = isSouthOfAirportTop ? 60 : 150;
    const geo = new THREE.PlaneGeometry(14, len);
    scalePlaneUvY(geo, Math.round(len / 15));
    geo.rotateX(-Math.PI / 2);
    geo.rotateY(Math.PI / 2);
    disposables.push(geo);
    const mesh = new THREE.Mesh(geo, roadMat);
    mesh.position.set(centerX, 0.02, rz);
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // Instanced intersection dark asphalt patches (prevent overlapping double-stripes)
  const interGeo = new THREE.PlaneGeometry(14.2, 14.2);
  interGeo.rotateX(-Math.PI / 2);
  const interMat = new THREE.MeshStandardMaterial({
    color: 0x252932,
    roughness: 0.85,
  });
  disposables.push(interGeo, interMat);
  const interCoords: [number, number][] = [];
  for (const rx of roadCoordsX) {
    for (const rz of roadCoordsZ) {
      if (rx > 180 && rz > 60) continue;
      interCoords.push([rx, rz]);
    }
  }
  if (interCoords.length > 0) {
    const interMesh = new THREE.InstancedMesh(interGeo, interMat, interCoords.length);
    interMesh.receiveShadow = true;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < interCoords.length; i++) {
      dummy.position.set(interCoords[i][0], 0.028, interCoords[i][1]);
      dummy.updateMatrix();
      interMesh.setMatrixAt(i, dummy.matrix);
    }
    interMesh.instanceMatrix.needsUpdate = true;
    interMesh.computeBoundingSphere();
    group.add(interMesh);
  }

  // 5. City Blocks, Sidewalks & Architectural Buildings
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: textures.sidewalk,
    roughness: 0.88,
    metalness: 0.02,
  });
  const blockGeo = new THREE.BoxGeometry(46, 0.16, 46);
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.85,
  });
  disposables.push(sidewalkMat, blockGeo, roofMat);

  const glassMat = new THREE.MeshStandardMaterial({
    map: textures.facadeGlass,
    emissiveMap: textures.facadeGlassGlow,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.08,
    roughness: 0.22,
    metalness: 0.72,
  });
  const stuccoColors = [0xfde68a, 0xfecdd3, 0xa7f3d0, 0xbae6fd, 0xfed7aa];
  const brickColors = [0xc28578, 0xd6a68d, 0xb98b82];
  const stuccoMatCache = new Map<number, THREE.MeshStandardMaterial>();
  const brickMatCache = new Map<number, THREE.MeshStandardMaterial>();
  const airportStuccoMat = new THREE.MeshStandardMaterial({
    map: textures.facadeStucco,
    color: 0xe2e8f0,
    roughness: 0.68,
  });
  const industrialFacadeMat = new THREE.MeshStandardMaterial({
    map: textures.facadeIndustrial,
    roughness: 0.55,
    metalness: 0.45,
  });
  const policeFacadeMat = new THREE.MeshStandardMaterial({
    map: textures.facadeStucco,
    color: 0x334155,
    roughness: 0.62,
    metalness: 0.14,
  });
  const hospitalFacadeMat = new THREE.MeshStandardMaterial({
    map: textures.facadeStucco,
    color: 0xf1f5f9,
    roughness: 0.45,
    metalness: 0.06,
  });
  disposables.push(
    glassMat,
    airportStuccoMat,
    industrialFacadeMat,
    policeFacadeMat,
    hospitalFacadeMat,
  );

  const palmPositions: [number, number][] = [];
  const lampPositions: [number, number][] = [];

  for (let xi = 0; xi < roadCoordsX.length - 1; xi++) {
    for (let zi = 0; zi < roadCoordsZ.length - 1; zi++) {
      const cx = (roadCoordsX[xi] + roadCoordsX[xi + 1]) * 0.5;
      const cz = (roadCoordsZ[zi] + roadCoordsZ[zi + 1]) * 0.5;

      // Reserve the South-East Quadrant (x >= 200, z >= 70) for San Palma International Airport
      if (cx >= 200 && cz >= 70) {
        continue;
      }

      // Raised sidewalk pad
      const sw = new THREE.Mesh(blockGeo, sidewalkMat);
      sw.position.set(cx, 0.06, cz);
      sw.receiveShadow = true;
      group.add(sw);

      // Streetlights on corners
      lampPositions.push([cx - 21, cz - 21], [cx + 21, cz + 21]);

      // Central Plaza Park at (30, 30)
      if (cx === 30 && cz === 30) {
        const parkGrassGeo = new THREE.BoxGeometry(36, 0.06, 36);
        const parkGrassMat = new THREE.MeshStandardMaterial({
          map: textures.grass,
          roughness: 0.9,
        });
        const fountainBaseGeo = new THREE.CylinderGeometry(4.5, 5, 0.7, 20);
        const fountainWaterGeo = new THREE.CylinderGeometry(4.0, 4.0, 0.5, 20);
        const fountainStoneMat = new THREE.MeshStandardMaterial({
          color: 0xcbd5e1,
          roughness: 0.7,
        });
        disposables.push(
          parkGrassGeo,
          parkGrassMat,
          fountainBaseGeo,
          fountainWaterGeo,
          fountainStoneMat,
        );

        const park = new THREE.Mesh(parkGrassGeo, parkGrassMat);
        park.position.set(cx, 0.16, cz);
        park.receiveShadow = true;
        group.add(park);

        const fBase = markShadowCaster(new THREE.Mesh(fountainBaseGeo, fountainStoneMat));
        fBase.position.set(cx, 0.5, cz);
        fBase.receiveShadow = true;
        const fWater = new THREE.Mesh(fountainWaterGeo, waterMat);
        fWater.position.set(cx, 0.65, cz);
        group.add(fBase, fWater);

        palmPositions.push(
          [cx - 14, cz - 14],
          [cx + 14, cz - 14],
          [cx - 14, cz + 14],
          [cx + 14, cz + 14],
        );
        continue;
      }

      // Uptown Plaza Park at (90, -210)
      if (cx === 90 && cz === -210) {
        const upGrassGeo = new THREE.BoxGeometry(36, 0.06, 36);
        const upGrassMat = new THREE.MeshStandardMaterial({
          map: textures.grass,
          roughness: 0.9,
        });
        disposables.push(upGrassGeo, upGrassMat);
        const upPark = new THREE.Mesh(upGrassGeo, upGrassMat);
        upPark.position.set(cx, 0.16, cz);
        upPark.receiveShadow = true;
        group.add(upPark);
        palmPositions.push(
          [cx - 14, cz - 14],
          [cx + 14, cz - 14],
          [cx - 14, cz + 14],
          [cx + 14, cz + 14],
        );
        continue;
      }

      // Open Parking Lot at (-30, 30) near the pier & beach
      if (cx === -30 && cz === 30) {
        const lotGeo = new THREE.PlaneGeometry(36, 36);
        lotGeo.rotateX(-Math.PI / 2);
        const lotMat = new THREE.MeshStandardMaterial({
          color: 0x334155,
          roughness: 0.85,
        });
        disposables.push(lotGeo, lotMat);
        const lot = new THREE.Mesh(lotGeo, lotMat);
        lot.position.set(cx, 0.15, cz);
        lot.receiveShadow = true;
        group.add(lot);
        palmPositions.push([cx - 20, cz - 20], [cx - 20, cz + 20]);
        continue;
      }

      // Eastside Dirt & Gravel Yard at (150, 150) — keep open unpaved dirt surface
      if (cx === 150 && cz === 150) {
        continue;
      }

      // Generate 1-2 architectural buildings per city block (dedicated single civic block for Police HQ, Hospital & Apex Financial Tower)
      const isPoliceBlock = cx === 30 && cz === -270;
      const isHospitalBlock = cx === 30 && cz === 270;
      const isFinancialTowerBlock = cx === 90 && cz === 30;
      const isOceanfront = cx < 0;
      const isUptown = cz <= -130 && cx >= 0 && cx <= 260;
      const isDowntown = cx >= 0 && cx <= 90 && Math.abs(cz) <= 90;
      const isAirportHotels = cx >= 200 && cx < 300;
      const isIndustrial = cx > 120 && cx < 200;

      const buildCount =
        isPoliceBlock || isHospitalBlock || isFinancialTowerBlock
          ? 1
          : isDowntown || isUptown
            ? 2
            : 1;
      for (let bi = 0; bi < buildCount; bi++) {
        const bw =
          buildCount === 2
            ? 15 + ((Math.abs(xi) + Math.abs(zi) + bi) % 3) * 1.5
            : 26 + ((Math.abs(xi) * 7 + Math.abs(zi)) % 6);
        const bd =
          buildCount === 2
            ? 28 + ((Math.abs(xi) + bi) % 2) * 4
            : 26 + ((Math.abs(zi) * 5 + Math.abs(xi)) % 6);
        const bx = isFinancialTowerBlock
          ? 85
          : buildCount === 2
            ? cx + (bi === 0 ? -9.5 : 9.5)
            : cx;
        const bz = cz;

        let bh = 10;
        let facadeMat: THREE.MeshStandardMaterial;

        if (isDowntown || isUptown) {
          bh = isUptown
            ? 24 + ((Math.abs(xi) * 13 + Math.abs(zi) * 5 + bi * 11) % 28)
            : 22 + ((Math.abs(xi) * 11 + Math.abs(zi) * 7 + bi * 13) % 24);
          facadeMat = glassMat;
        } else if (isOceanfront) {
          bh = 9 + ((Math.abs(xi) * 3 + Math.abs(zi) * 5) % 10);
          const col = stuccoColors[Math.abs(xi + zi) % stuccoColors.length];
          let cached = stuccoMatCache.get(col);
          if (!cached) {
            cached = new THREE.MeshStandardMaterial({
              map: textures.facadeStucco,
              color: col,
              roughness: 0.78,
            });
            stuccoMatCache.set(col, cached);
            disposables.push(cached);
          }
          facadeMat = cached;
        } else if (isAirportHotels) {
          bh = 12 + ((Math.abs(xi) * 4 + Math.abs(zi) * 7) % 11);
          facadeMat = bi === 0 ? glassMat : airportStuccoMat;
        } else if (isIndustrial) {
          bh = 7 + ((Math.abs(xi) + Math.abs(zi)) % 5);
          facadeMat = industrialFacadeMat;
        } else {
          bh = 10 + ((Math.abs(xi) * 5 + Math.abs(zi) * 3) % 10);
          const col = brickColors[Math.abs(xi + zi) % brickColors.length];
          let cached = brickMatCache.get(col);
          if (!cached) {
            cached = new THREE.MeshStandardMaterial({
              map: textures.facadeBrick,
              color: col,
              roughness: 0.82,
            });
            brickMatCache.set(col, cached);
            disposables.push(cached);
          }
          facadeMat = cached;
        }

        // Landmark buildings get full walk-in 3D interiors & open storefronts
        const isCafe = cx === -30 && cz === -30 && bi === 0;
        const isGym = cx === -30 && cz === -90 && bi === 0;
        const isSafehouse = cx === -30 && cz === -150 && bi === 0;
        const isBank = cx === 30 && cz === -30 && bi === 0;
        const isShowroom = cx === -30 && cz === 90 && bi === 0;
        const isMart = cx === 30 && cz === 90 && bi === 0;
        const isPoliceStation = isPoliceBlock && bi === 0;
        const isHospital = isHospitalBlock && bi === 0;
        const isFinancialTower = isFinancialTowerBlock && bi === 0;
        const isLandingTower = cx === 90 && cz === -30 && bi === 0;

        if (isLandingTower) {
          bh = 22;
        }

        if (
          isCafe ||
          isGym ||
          isSafehouse ||
          isBank ||
          isShowroom ||
          isMart ||
          isPoliceStation ||
          isHospital ||
          isFinancialTower
        ) {
          const interiorSpec = isCafe
            ? {
                id: 'cafe' as const,
                name: 'Palma Beach Café',
                bw: 24,
                bd: 22,
                groundH: 4.5,
                totalH: 12,
                doorSide: 'N' as const,
                doorWidth: 4.2,
                doorHeight: 3.4,
              }
            : isGym
              ? {
                  id: 'gym' as const,
                  name: 'San Palma Iron Gym',
                  bw: 24,
                  bd: 22,
                  groundH: 4.6,
                  totalH: 11,
                  doorSide: 'N' as const,
                  doorWidth: 4.4,
                  doorHeight: 3.4,
                }
              : isSafehouse
                ? {
                    id: 'safehouse' as const,
                    name: "Marc's Safehouse",
                    bw: 20,
                    bd: 18,
                    groundH: 4.2,
                    totalH: 4.2,
                    doorSide: 'W' as const,
                    doorWidth: 3.6,
                    doorHeight: 3.1,
                  }
                : isBank
                  ? {
                      id: 'bank' as const,
                      name: 'San Palma National Bank',
                      bw: 16,
                      bd: 26,
                      groundH: 5.0,
                      totalH: 29,
                      doorSide: 'W' as const,
                      doorWidth: 3.8,
                      doorHeight: 3.6,
                    }
                  : isShowroom
                    ? {
                        id: 'showroom' as const,
                        name: 'Bay Motors Showroom',
                        bw: 26,
                        bd: 24,
                        groundH: 5.0,
                        totalH: 12,
                        doorSide: 'S' as const,
                        doorWidth: 5.4,
                        doorHeight: 3.8,
                      }
                    : isPoliceStation
                      ? {
                          id: 'police' as const,
                          name: 'San Palma Police Dept. HQ',
                          bw: 28,
                          bd: 24,
                          groundH: 5.2,
                          totalH: 14,
                          doorSide: 'N' as const,
                          doorWidth: 4.8,
                          doorHeight: 3.6,
                        }
                      : isHospital
                        ? {
                            id: 'hospital' as const,
                            name: 'San Palma General Hospital',
                            bw: 30,
                            bd: 24,
                            groundH: 5.2,
                            totalH: 22,
                            doorSide: 'S' as const,
                            doorWidth: 5.0,
                            doorHeight: 3.8,
                          }
                        : isFinancialTower
                          ? {
                              id: 'financial_tower' as const,
                              name: 'Apex Financial Tower',
                              bw: 20,
                              bd: 26,
                              groundH: 5.4,
                              totalH: 22,
                              doorSide: 'W' as const,
                              doorWidth: 5.2,
                              doorHeight: 4.0,
                            }
                          : {
                              id: 'mart' as const,
                              name: 'Palma 24/7 Mart',
                              bw: 17,
                              bd: 24,
                              groundH: 4.4,
                              totalH: 14,
                              doorSide: 'S' as const,
                              doorWidth: 3.8,
                              doorHeight: 3.4,
                            };

          buildEnterableBuilding(
            {
              group,
              buildings,
              interiors,
              rooftopDecks,
              elevatorPortals,
              gymStations,
              disposables,
              textures,
              roofMat,
              interiorLights,
              shadowMeshes,
              lowShader,
              castShadows,
              onSavePoint: (pt, pivot) => {
                savePoint = pt;
                saveIconPivot = pivot;
              },
              onHospitalPoint: (pt, pivot) => {
                hospitalPoint = pt;
                hospitalIconPivot = pivot;
              },
            },
            {
              ...interiorSpec,
              bx,
              bz,
              outerWallMat: isPoliceStation
                ? policeFacadeMat
                : isHospital
                  ? hospitalFacadeMat
                  : facadeMat,
              upperTowerMat: isPoliceStation
                ? policeFacadeMat
                : isHospital
                  ? glassMat
                  : facadeMat,
              isSoftwareGl,
            },
          );
          continue;
        }

        const bMesh = markShadowCaster(
          new THREE.Mesh(SHARED_WORLD_UNIT_BOX, [
            facadeMat,
            facadeMat,
            roofMat,
            roofMat,
            facadeMat,
            facadeMat,
          ]),
        );
        bMesh.scale.set(bw, bh, bd);
        bMesh.position.set(bx, 0.14 + bh * 0.5, bz);
        bMesh.receiveShadow = true;
        group.add(bMesh);

        if (isLandingTower) {
          // Flat Helipad Rooftop on the Other Downtown Financial Tower (80.5, 22.14, -30)
          const lRoofY = 0.14 + bh;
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
          const padMesh = new THREE.Mesh(padGeo, padMat);
          padMesh.position.set(bx, lRoofY + 0.04, bz);
          group.add(padMesh);

          const liftRingGeo = new THREE.RingGeometry(0.85, 1.15, 24);
          liftRingGeo.rotateX(-Math.PI / 2);
          const liftMat = new THREE.MeshStandardMaterial({
            color: 0x22d3ee,
            emissive: 0x06b6d4,
            emissiveIntensity: 1.4,
          });
          const liftRing = new THREE.Mesh(liftRingGeo, liftMat);
          liftRing.position.set(bx - bw * 0.5 + 1.8, lRoofY + 0.05, bz + 9.5);
          group.add(liftRing);

          // Safety parapet walls along rooftop rim
          const parH = 1.05;
          const parT = 0.45;
          for (const [pw, pd, px, pz] of [
            [bw, parT, bx, bz - bd * 0.5 + parT * 0.5],
            [bw, parT, bx, bz + bd * 0.5 - parT * 0.5],
            [parT, bd, bx - bw * 0.5 + parT * 0.5, bz],
            [parT, bd, bx + bw * 0.5 - parT * 0.5, bz],
          ] as const) {
            const pm = new THREE.Mesh(SHARED_WORLD_UNIT_BOX, roofMat);
            pm.scale.set(pw, parH, pd);
            pm.position.set(px, lRoofY + parH * 0.5, pz);
            group.add(pm);
            buildings.push({
              minX: px - pw * 0.5,
              maxX: px + pw * 0.5,
              minZ: pz - pd * 0.5,
              maxZ: pz + pd * 0.5,
              height: lRoofY + parH,
              minY: lRoofY,
            });
          }
          disposables.push(padTex, padGeo, padMat, liftRingGeo, liftMat);

          rooftopDecks.push({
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
          elevatorPortals.push({
            id: 'other_roof_down',
            label: 'Take Lift to Downtown Street',
            fromX: bx - bw * 0.5 + 1.8,
            fromY: lRoofY,
            fromZ: bz + 9.5,
            toX: bx - bw * 0.5 - 3.0,
            toY: 0.14,
            toZ: bz + 9.5,
            toYaw: -Math.PI * 0.5,
          });
        } else {
          const pent = markShadowCaster(new THREE.Mesh(SHARED_WORLD_UNIT_BOX, roofMat));
          pent.scale.set(bw * 0.42, 1.6, bd * 0.42);
          pent.position.set(bx, 0.14 + bh + 0.8, bz);
          group.add(pent);
        }

        buildings.push({
          minX: bx - bw * 0.5,
          maxX: bx + bw * 0.5,
          minZ: bz - bd * 0.5,
          maxZ: bz + bd * 0.5,
          height: 0.14 + bh,
        });
      }

      if (isOceanfront) {
        palmPositions.push([cx - 20, cz - 14], [cx - 20, cz + 14]);
      } else if (isAirportHotels) {
        palmPositions.push([cx - 20, cz + 18], [cx + 20, cz + 18]);
      }
    }
  }

  // Kirs's Lemonade Stand on the Eastside Industrial South Sidewalk (x: 144, z: 109.2, facing South +Z)
  {
    const standX = 144;
    const standY = 0.14;
    const standZ = 109.2;
    const standGroup = new THREE.Group();
    standGroup.position.set(standX, standY, standZ);
    group.add(standGroup);

    const yellowWoodMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.72,
    });
    const creamWoodMat = new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      roughness: 0.68,
    });
    const timberPostMat = new THREE.MeshStandardMaterial({
      color: 0x92400e,
      roughness: 0.82,
    });
    const glassPitcherMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      roughness: 0.2,
      metalness: 0.08,
      transparent: true,
      opacity: 0.86,
    });
    const cupMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      roughness: 0.55,
    });
    const strawMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      roughness: 0.45,
    });
    const lemonMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.48,
    });

    // Painted front counter sign ("KIRS'S LEMONADE · $5")
    const signCanvas = document.createElement('canvas');
    signCanvas.width = 512;
    signCanvas.height = 192;
    const sCtx = signCanvas.getContext('2d');
    if (sCtx) {
      sCtx.fillStyle = '#fef08a';
      sCtx.fillRect(0, 0, 512, 192);
      sCtx.strokeStyle = '#ca8a04';
      sCtx.lineWidth = 10;
      sCtx.strokeRect(8, 8, 496, 176);
      sCtx.fillStyle = '#854d0e';
      sCtx.font = 'bold 42px system-ui, sans-serif';
      sCtx.textAlign = 'center';
      sCtx.fillText("KIRS'S LEMONADE", 256, 78);
      sCtx.fillStyle = '#15803d';
      sCtx.font = 'bold 34px system-ui, sans-serif';
      sCtx.fillText('FRESH & ICE COLD · $5', 256, 136);
    }
    const signTex = new THREE.CanvasTexture(signCanvas);
    signTex.colorSpace = THREE.SRGBColorSpace;
    const signMat = new THREE.MeshStandardMaterial({
      map: signTex,
      roughness: 0.5,
    });

    // Striped canopy awning texture
    const awningCanvas = document.createElement('canvas');
    awningCanvas.width = 256;
    awningCanvas.height = 64;
    const aCtx = awningCanvas.getContext('2d');
    if (aCtx) {
      for (let i = 0; i < 8; i++) {
        aCtx.fillStyle = i % 2 === 0 ? '#facc15' : '#fef9c3';
        aCtx.fillRect(i * 32, 0, 32, 64);
      }
    }
    const awningTex = new THREE.CanvasTexture(awningCanvas);
    awningTex.colorSpace = THREE.SRGBColorSpace;
    const awningMat = new THREE.MeshStandardMaterial({
      map: awningTex,
      roughness: 0.65,
    });

    const signGeo = new THREE.PlaneGeometry(1.96, 0.72);
    const pitcherGeo = new THREE.CylinderGeometry(0.12, 0.14, 0.34, 12);
    const cupGeo = new THREE.CylinderGeometry(0.055, 0.042, 0.13, 10);
    const strawGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.17, 6);
    const lemonGeo = new THREE.SphereGeometry(0.055, 10, 8);

    disposables.push(
      yellowWoodMat,
      creamWoodMat,
      timberPostMat,
      glassPitcherMat,
      cupMat,
      strawMat,
      lemonMat,
      signTex,
      signMat,
      awningTex,
      awningMat,
      signGeo,
      pitcherGeo,
      cupGeo,
      strawGeo,
      lemonGeo,
    );

    // Base counter
    const baseMesh = markShadowCaster(new THREE.Mesh(SHARED_WORLD_UNIT_BOX, yellowWoodMat));
    baseMesh.scale.set(2.2, 0.96, 1.0);
    baseMesh.position.set(0, 0.48, 0);
    baseMesh.receiveShadow = true;
    standGroup.add(baseMesh);

    // Countertop slab
    const topMesh = markShadowCaster(new THREE.Mesh(SHARED_WORLD_UNIT_BOX, creamWoodMat));
    topMesh.scale.set(2.34, 0.08, 1.12);
    topMesh.position.set(0, 1.0, 0);
    topMesh.receiveShadow = true;
    standGroup.add(topMesh);

    // Front sign facing South (+Z)
    const signMesh = new THREE.Mesh(signGeo, signMat);
    signMesh.position.set(0, 0.48, 0.51);
    standGroup.add(signMesh);

    // Timber corner posts & striped canopy awning
    for (const px of [-1.02, 1.02]) {
      const post = markShadowCaster(new THREE.Mesh(SHARED_WORLD_UNIT_BOX, timberPostMat));
      post.scale.set(0.09, 2.28, 0.09);
      post.position.set(px, 1.14, 0.42);
      standGroup.add(post);
    }

    const awning = markShadowCaster(new THREE.Mesh(SHARED_WORLD_UNIT_BOX, awningMat));
    awning.scale.set(2.5, 0.12, 1.55);
    awning.position.set(0, 2.32, 0.06);
    awning.rotation.x = 0.1;
    standGroup.add(awning);

    // Top marquee header
    const header = new THREE.Mesh(signGeo, signMat);
    header.scale.set(1.05, 0.46, 1);
    header.position.set(0, 2.15, 0.84);
    standGroup.add(header);

    // Glass lemonade pitcher
    const pitcher = new THREE.Mesh(pitcherGeo, glassPitcherMat);
    pitcher.position.set(-0.48, 1.21, 0.1);
    standGroup.add(pitcher);

    // Four paper cups with red straws
    for (let ci = 0; ci < 4; ci++) {
      const cxCup = -0.05 + ci * 0.18;
      const czCup = ci % 2 === 0 ? 0.16 : -0.04;
      const cup = new THREE.Mesh(cupGeo, cupMat);
      cup.position.set(cxCup, 1.105, czCup);
      standGroup.add(cup);

      const straw = new THREE.Mesh(strawGeo, strawMat);
      straw.position.set(cxCup + 0.012, 1.15, czCup);
      straw.rotation.z = -0.22;
      standGroup.add(straw);
    }

    // Wooden lemon crate + fresh lemons on right end of counter
    const crate = new THREE.Mesh(SHARED_WORLD_UNIT_BOX, timberPostMat);
    crate.scale.set(0.42, 0.14, 0.34);
    crate.position.set(0.78, 1.11, 0.06);
    standGroup.add(crate);

    const lemonOffsets: [number, number, number][] = [
      [0.7, 1.2, 0.02],
      [0.8, 1.2, 0.1],
      [0.87, 1.2, 0.01],
      [0.76, 1.26, 0.05],
    ];
    for (const [lx, ly, lz] of lemonOffsets) {
      const lemon = new THREE.Mesh(lemonGeo, lemonMat);
      lemon.scale.set(1.22, 0.92, 0.92);
      lemon.position.set(lx, ly, lz);
      standGroup.add(lemon);
    }

    buildings.push({
      minX: standX - 1.15,
      maxX: standX + 1.15,
      minZ: standZ - 0.56,
      maxZ: standZ + 0.56,
      height: 2.5,
    });

    lemonadeStand = {
      x: standX,
      y: standY,
      z: standZ + 1.7,
      vendorX: standX,
      vendorZ: standZ - 1.05,
      vendorYaw: 0,
    };
  }

  // Coastal Ocean Boulevard Palm Trees (extended north & south)
  for (let pz = -305; pz <= 305; pz += 26) {
    if (Math.abs(pz - 39) > 10) {
      palmPositions.push([-71, pz]);
    }
  }

  // 5B. SAN PALMA INTERNATIONAL AIRPORT (SPX) — x: 204..468, z: 68..270
  const airportGroup = new THREE.Group();
  group.add(airportGroup);

  // Concrete Tarmac Apron
  const apronGeo = new THREE.PlaneGeometry(260, 194);
  apronGeo.rotateX(-Math.PI / 2);
  const apronMat = new THREE.MeshStandardMaterial({
    map: textures.airportApron,
    roughness: 0.88,
    metalness: 0.04,
  });
  disposables.push(apronGeo, apronMat);
  const apronMesh = new THREE.Mesh(apronGeo, apronMat);
  apronMesh.position.set(335, 0.012, 169);
  apronMesh.receiveShadow = true;
  airportGroup.add(apronMesh);

  // Main Runway 09/27 & Crosswind Runway sharing runway material via UV Y scaling
  textures.runwayAsphalt.repeat.set(1, 1);
  const rwMat = new THREE.MeshStandardMaterial({
    map: textures.runwayAsphalt,
    roughness: 0.78,
    metalness: 0.06,
  });
  const rwMainGeo = new THREE.PlaneGeometry(26, 224);
  scalePlaneUvY(rwMainGeo, 14);
  rwMainGeo.rotateX(-Math.PI / 2);
  rwMainGeo.rotateY(Math.PI / 2);
  const rwCrossGeo = new THREE.PlaneGeometry(18, 136);
  scalePlaneUvY(rwCrossGeo, 9);
  rwCrossGeo.rotateX(-Math.PI / 2);
  disposables.push(rwMat, rwMainGeo, rwCrossGeo);

  const rwMainMesh = new THREE.Mesh(rwMainGeo, rwMat);
  rwMainMesh.position.set(334, 0.025, 216);
  rwMainMesh.receiveShadow = true;
  airportGroup.add(rwMainMesh);

  const rwCrossMesh = new THREE.Mesh(rwCrossGeo, rwMat);
  rwCrossMesh.position.set(426, 0.022, 152);
  rwCrossMesh.receiveShadow = true;
  airportGroup.add(rwCrossMesh);

  // Runway Piano-Key Threshold Bars & Yellow Taxiway Lines
  const stripeWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.72,
  });
  const taxiYellowMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.65,
  });
  const pianoKeyGeo = new THREE.PlaneGeometry(5.5, 1.3);
  pianoKeyGeo.rotateX(-Math.PI / 2);
  const taxiStripXGeo = new THREE.PlaneGeometry(180, 1.1);
  taxiStripXGeo.rotateX(-Math.PI / 2);
  const taxiStripZGeo = new THREE.PlaneGeometry(1.1, 76);
  taxiStripZGeo.rotateX(-Math.PI / 2);
  disposables.push(
    stripeWhiteMat,
    taxiYellowMat,
    pianoKeyGeo,
    taxiStripXGeo,
    taxiStripZGeo,
  );

  for (const endX of [227, 441]) {
    for (let k = -3; k <= 3; k++) {
      if (k === 0) continue;
      const bar = new THREE.Mesh(pianoKeyGeo, stripeWhiteMat);
      bar.position.set(endX, 0.032, 216 + k * 2.8);
      airportGroup.add(bar);
    }
  }
  const taxiMainLine = new THREE.Mesh(taxiStripXGeo, taxiYellowMat);
  taxiMainLine.position.set(318, 0.028, 162);
  airportGroup.add(taxiMainLine);

  for (const tzX of [246, 326, 382]) {
    const conn = new THREE.Mesh(taxiStripZGeo, taxiYellowMat);
    conn.position.set(tzX, 0.028, 174);
    airportGroup.add(conn);
  }

  // Runway Edge & Threshold Approach Lights
  const rwEdgeLightGeo = new THREE.CylinderGeometry(0.14, 0.18, 0.36, 8);
  const rwWhiteLightMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfde047,
    emissiveIntensity: 1.4,
  });
  const rwGreenLightMat = new THREE.MeshStandardMaterial({
    color: 0x4ade80,
    emissive: 0x22c55e,
    emissiveIntensity: 1.6,
  });
  const rwBlueLightMat = new THREE.MeshStandardMaterial({
    color: 0x60a5fa,
    emissive: 0x3b82f6,
    emissiveIntensity: 1.3,
  });
  disposables.push(
    rwEdgeLightGeo,
    rwWhiteLightMat,
    rwGreenLightMat,
    rwBlueLightMat,
  );

  const rwWhiteCoords: [number, number][] = [];
  const rwGreenCoords: [number, number][] = [];
  const rwBlueCoords: [number, number][] = [];
  for (let lx = 224; lx <= 444; lx += 22) {
    for (const lz of [202.2, 229.8]) {
      if (lx === 224 || lx === 444) rwGreenCoords.push([lx, lz]);
      else rwWhiteCoords.push([lx, lz]);
    }
  }
  for (let lz = 88; lz <= 212; lz += 20) {
    for (const lx of [416.2, 435.8]) {
      rwBlueCoords.push([lx, lz]);
    }
  }
  const addRwLightInstances = (coords: [number, number][], mat: THREE.Material) => {
    if (coords.length === 0) return;
    const im = new THREE.InstancedMesh(rwEdgeLightGeo, mat, coords.length);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < coords.length; i++) {
      dummy.position.set(coords[i][0], 0.18, coords[i][1]);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
    }
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    airportGroup.add(im);
  };
  addRwLightInstances(rwWhiteCoords, rwWhiteLightMat);
  addRwLightInstances(rwGreenCoords, rwGreenLightMat);
  addRwLightInstances(rwBlueCoords, rwBlueLightMat);

  // Airport Terminal Concourse (x = 256, z = 86) + Departure Canopy + 2 Jetbridges
  const termWallMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.45,
    metalness: 0.25,
  });
  const termGlassMat = new THREE.MeshStandardMaterial({
    map: textures.facadeGlass,
    emissiveMap: textures.facadeGlassGlow,
    emissive: new THREE.Color(0x93c5fd),
    emissiveIntensity: 0.35,
    roughness: 0.18,
    metalness: 0.78,
  });
  const termRoofMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.55,
    metalness: 0.5,
  });
  const termSignMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.9,
  });
  const termBodyGeo = new THREE.BoxGeometry(52, 10.5, 22);
  const termGlassGeo = new THREE.BoxGeometry(52.3, 6.2, 18);
  const termRoofGeo = new THREE.BoxGeometry(56, 1.1, 26);
  const termCanopyGeo = new THREE.BoxGeometry(36, 0.6, 8);
  const termSignGeo = new THREE.BoxGeometry(24, 1.6, 0.5);
  const jetBridgeGeo = new THREE.BoxGeometry(3.4, 3.2, 11);
  disposables.push(
    termWallMat,
    termGlassMat,
    termRoofMat,
    termSignMat,
    termBodyGeo,
    termGlassGeo,
    termRoofGeo,
    termCanopyGeo,
    termSignGeo,
    jetBridgeGeo,
  );

  const termBody = markShadowCaster(new THREE.Mesh(termBodyGeo, termWallMat));
  termBody.position.set(256, 5.25, 86);
  termBody.receiveShadow = true;
  const termGlass = new THREE.Mesh(termGlassGeo, termGlassMat);
  termGlass.position.set(256, 5.6, 86);
  const termRoof = markShadowCaster(new THREE.Mesh(termRoofGeo, termRoofMat));
  termRoof.position.set(256, 11.0, 86);
  const termCanopy = new THREE.Mesh(termCanopyGeo, termRoofMat);
  termCanopy.position.set(256, 4.6, 72);
  const termSign = new THREE.Mesh(termSignGeo, termSignMat);
  termSign.position.set(256, 9.2, 74.8);
  airportGroup.add(termBody, termGlass, termRoof, termCanopy, termSign);

  buildings.push({
    minX: 256 - 26,
    maxX: 256 + 26,
    minZ: 86 - 11,
    maxZ: 86 + 11,
    height: 11.5,
  });

  // Two Jetbridges protruding onto the Apron
  for (const jx of [240, 272]) {
    const jb = markShadowCaster(new THREE.Mesh(jetBridgeGeo, termWallMat));
    jb.position.set(jx, 4.0, 102);
    airportGroup.add(jb);
    buildings.push({
      minX: jx - 1.7,
      maxX: jx + 1.7,
      minZ: 102 - 5.5,
      maxZ: 102 + 5.5,
      height: 5.8,
    });
  }

  // ATC Control Tower (x = 304, z = 84) with Rotating Radar Dish & Pulsing Beacon
  const atcShaftGeo = new THREE.CylinderGeometry(3.2, 4.6, 22, 12);
  const atcCabGeo = new THREE.CylinderGeometry(5.8, 4.2, 4.2, 12);
  const atcRoofGeo = new THREE.CylinderGeometry(6.2, 6.2, 0.8, 12);
  const radarMastGeo = new THREE.CylinderGeometry(0.18, 0.22, 3.2, 8);
  const radarBarGeo = new THREE.BoxGeometry(3.8, 0.75, 0.55);
  const beaconGeo = new THREE.SphereGeometry(0.45, 10, 10);
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 1.8,
  });
  disposables.push(
    atcShaftGeo,
    atcCabGeo,
    atcRoofGeo,
    radarMastGeo,
    radarBarGeo,
    beaconGeo,
    beaconMat,
  );

  const atcShaft = markShadowCaster(new THREE.Mesh(atcShaftGeo, termWallMat));
  atcShaft.position.set(304, 11, 84);
  const atcCab = markShadowCaster(new THREE.Mesh(atcCabGeo, termGlassMat));
  atcCab.position.set(304, 23.8, 84);
  const atcRoof = new THREE.Mesh(atcRoofGeo, termRoofMat);
  atcRoof.position.set(304, 26.2, 84);
  const radarPivot = new THREE.Group();
  radarPivot.position.set(304, 27.6, 84);
  const radarMast = new THREE.Mesh(radarMastGeo, termRoofMat);
  const radarBar = new THREE.Mesh(radarBarGeo, termWallMat);
  radarBar.position.y = 1.4;
  const atcBeacon = new THREE.Mesh(beaconGeo, beaconMat);
  atcBeacon.position.y = 2.4;
  radarPivot.add(radarMast, radarBar, atcBeacon);
  airportGroup.add(atcShaft, atcCab, atcRoof, radarPivot);

  buildings.push({
    minX: 304 - 4.8,
    maxX: 304 + 4.8,
    minZ: 84 - 4.8,
    maxZ: 84 + 4.8,
    height: 27,
  });

  // Two Open-Front Aircraft Hangars (open facing +Z runway/apron so planes park inside!)
  const hangarWallMat = new THREE.MeshStandardMaterial({
    map: textures.facadeIndustrial,
    color: 0x94a3b8,
    roughness: 0.58,
    metalness: 0.42,
  });
  const hangarSideGeo = new THREE.BoxGeometry(0.9, 9.2, 22);
  const hangarBackGeo = new THREE.BoxGeometry(24, 9.2, 0.9);
  const hangarRoofGeo = new THREE.BoxGeometry(25.2, 1.0, 23);
  disposables.push(hangarWallMat, hangarSideGeo, hangarBackGeo, hangarRoofGeo);

  for (const hx of [344, 382]) {
    const hz = 88;
    const leftWall = markShadowCaster(new THREE.Mesh(hangarSideGeo, hangarWallMat));
    leftWall.position.set(hx - 11.5, 4.6, hz);
    const rightWall = markShadowCaster(new THREE.Mesh(hangarSideGeo, hangarWallMat));
    rightWall.position.set(hx + 11.5, 4.6, hz);
    const backWall = markShadowCaster(new THREE.Mesh(hangarBackGeo, hangarWallMat));
    backWall.position.set(hx, 4.6, hz - 10.6);
    const hRoof = markShadowCaster(new THREE.Mesh(hangarRoofGeo, termRoofMat));
    hRoof.position.set(hx, 9.7, hz);
    airportGroup.add(leftWall, rightWall, backWall, hRoof);

    // Individual wall colliders so planes & players can freely enter/exit the open front!
    buildings.push(
      { minX: hx - 12.0, maxX: hx - 11.0, minZ: hz - 11, maxZ: hz + 11, height: 10 },
      { minX: hx + 11.0, maxX: hx + 12.0, minZ: hz - 11, maxZ: hz + 11, height: 10 },
      { minX: hx - 12.0, maxX: hx + 12.0, minZ: hz - 11.1, maxZ: hz - 10.1, height: 10 },
    );
  }

  // Animated Windsock near Runway 09 threshold
  const wsPoleGeo = new THREE.CylinderGeometry(0.08, 0.1, 6.2, 8);
  const wsConeGeo = new THREE.ConeGeometry(0.45, 2.4, 10);
  wsConeGeo.rotateZ(-Math.PI / 2);
  wsConeGeo.translate(1.2, 0, 0);
  const wsMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    roughness: 0.7,
  });
  disposables.push(wsPoleGeo, wsConeGeo, wsMat);
  const wsPole = new THREE.Mesh(wsPoleGeo, termRoofMat);
  wsPole.position.set(226, 3.1, 186);
  const windsockPivot = new THREE.Group();
  windsockPivot.position.set(226, 5.9, 186);
  const wsCone = new THREE.Mesh(wsConeGeo, wsMat);
  windsockPivot.add(wsCone);
  airportGroup.add(wsPole, windsockPivot);

  // 6. Stunt Ramps (3-part procedural wedge with hazard stripes)
  const rampSideMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.8,
  });
  const rampDeckMat = new THREE.MeshStandardMaterial({
    map: textures.rampChevron,
    roughness: 0.65,
    metalness: 0.15,
  });
  disposables.push(rampSideMat, rampDeckMat);

  for (let i = 0; i < ramps.length; i++) {
    const r = ramps[i];
    const baseY = i === 0 ? 0.9 : 0.02;
    const hyp = Math.hypot(r.length, r.height);
    const angle = Math.atan2(r.height, r.length);

    const shape = new THREE.Shape();
    shape.moveTo(-r.length * 0.5, 0);
    shape.lineTo(r.length * 0.5, 0);
    shape.lineTo(r.length * 0.5, r.height);
    shape.closePath();

    const wedgeGeo = new THREE.ExtrudeGeometry(shape, {
      depth: r.width,
      bevelEnabled: false,
    });
    wedgeGeo.translate(0, 0, -r.width * 0.5);
    const yaw = Math.atan2(-r.dirZ, r.dirX);
    const wedge = markShadowCaster(new THREE.Mesh(wedgeGeo, rampSideMat));
    wedge.position.set(r.x, baseY, r.z);
    wedge.rotation.y = yaw;
    wedge.receiveShadow = true;

    const deckGeo = new THREE.BoxGeometry(hyp, 0.1, r.width - 0.1);
    const deck = new THREE.Mesh(deckGeo, rampDeckMat);
    deck.position.set(0, r.height * 0.5 + 0.02, 0);
    deck.rotation.z = angle;
    wedge.add(deck);

    disposables.push(wedgeGeo, deckGeo);
    group.add(wedge);
  }

  // 7. Instanced Palm Trees (trunk + layered fronds)
  const palmCount = palmPositions.length;
  if (palmCount > 0) {
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.34, 7.2, 8);
    trunkGeo.translate(0, 3.6, 0);
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x7c5b43,
      roughness: 0.9,
    });
    const frondGeo = new THREE.ConeGeometry(2.5, 2.2, 7);
    frondGeo.translate(0, 7.6, 0);
    const frondMat = new THREE.MeshStandardMaterial({
      color: 0x228b22,
      roughness: 0.72,
    });
    disposables.push(trunkGeo, trunkMat, frondGeo, frondMat);

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, palmCount);
    const fronds = new THREE.InstancedMesh(frondGeo, frondMat, palmCount);
    trunks.castShadow = castShadows;
    fronds.castShadow = castShadows;
    shadowInstanced.push(trunks, fronds);

    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();
    for (let i = 0; i < palmCount; i++) {
      const [px, pz] = palmPositions[i];
      const py = getGroundHeight(px, pz);
      const scale = 0.88 + ((i * 17) % 30) * 0.01;
      dummy.position.set(px, py, pz);
      dummy.rotation.set(
        ((i % 5) - 2) * 0.03,
        i * 1.1,
        (((i + 2) % 5) - 2) * 0.03,
      );
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      fronds.setMatrixAt(i, dummy.matrix);

      tint.setHSL(0.31 + ((i % 7) - 3) * 0.012, 0.58, 0.34);
      fronds.setColorAt(i, tint);
    }
    trunks.instanceMatrix.needsUpdate = true;
    fronds.instanceMatrix.needsUpdate = true;
    if (fronds.instanceColor) fronds.instanceColor.needsUpdate = true;
    trunks.computeBoundingSphere();
    fronds.computeBoundingSphere();
    group.add(trunks, fronds);
  }

  // 8. Instanced Streetlights + Night Ground Glow Pools
  let bulbMat: THREE.MeshStandardMaterial | null = null;
  let lampGlowMat: THREE.MeshBasicMaterial | null = null;
  let lampGlowMesh: THREE.InstancedMesh | null = null;

  if (lampPositions.length > 0) {
    const poleGeo = new THREE.CylinderGeometry(0.08, 0.12, 6.2, 6);
    poleGeo.translate(0, 3.1, 0);
    const poleMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.7,
      roughness: 0.35,
    });
    const bulbGeo = new THREE.BoxGeometry(0.55, 0.14, 0.28);
    bulbGeo.translate(0.25, 6.2, 0);
    bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfde68a,
      emissiveIntensity: 0.25,
    });
    const lampGlowGeo = new THREE.PlaneGeometry(10.5, 10.5);
    lampGlowGeo.rotateX(-Math.PI / 2);
    lampGlowMat = new THREE.MeshBasicMaterial({
      map: textures.lightGlow,
      color: 0xfde68a,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    disposables.push(poleGeo, poleMat, bulbGeo, bulbMat, lampGlowGeo, lampGlowMat);

    const poles = new THREE.InstancedMesh(poleGeo, poleMat, lampPositions.length);
    const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, lampPositions.length);
    lampGlowMesh = new THREE.InstancedMesh(lampGlowGeo, lampGlowMat, lampPositions.length);
    lampGlowMesh.visible = false;

    const dummy = new THREE.Object3D();
    for (let i = 0; i < lampPositions.length; i++) {
      const [lx, lz] = lampPositions[i];
      const ly = getGroundHeight(lx, lz);
      dummy.position.set(lx, ly, lz);
      dummy.rotation.set(0, (i % 4) * (Math.PI * 0.5), 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      poles.setMatrixAt(i, dummy.matrix);
      bulbs.setMatrixAt(i, dummy.matrix);

      dummy.position.set(lx, ly + 0.04, lz);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      lampGlowMesh.setMatrixAt(i, dummy.matrix);
    }
    poles.instanceMatrix.needsUpdate = true;
    bulbs.instanceMatrix.needsUpdate = true;
    lampGlowMesh.instanceMatrix.needsUpdate = true;
    poles.computeBoundingSphere();
    bulbs.computeBoundingSphere();
    lampGlowMesh.computeBoundingSphere();
    group.add(poles, bulbs, lampGlowMesh);
  }

  const dryAsphaltCol = new THREE.Color(0xffffff);
  const wetAsphaltCol = new THREE.Color(0xb8c4d4);
  const dryInterCol = new THREE.Color(0x252932);
  const wetInterCol = new THREE.Color(0x161b24);

  const getDistrictName = (x: number, z: number): string => {
    for (let i = 0; i < interiors.length; i++) {
      const zone = interiors[i];
      if (x >= zone.minX && x <= zone.maxX && z >= zone.minZ && z <= zone.maxZ) {
        return zone.name;
      }
    }
    if (
      x >= AIRPORT_BOUNDS.minX - 6 &&
      x <= AIRPORT_BOUNDS.maxX + 12 &&
      z >= AIRPORT_BOUNDS.minZ - 6 &&
      z <= AIRPORT_BOUNDS.maxZ + 12
    ) {
      return "San Palma Int'l Airport";
    }
    if (x < BEACH_TOP_X - 6) return 'San Palma Bay';
    if (x < -30) return 'Ocean Beach & Pier';
    if (z < -247 && x >= 0) return 'North Bay Civic Heights';
    if (z < -125 && x >= 0) return 'Uptown Skyline';
    if (z > 247 && x >= -30) return 'South Bay Medical District';
    if (x > 307 && z <= 67) return 'Eastside Boulevard';
    if (x >= 0 && x <= 115 && Math.abs(z) <= 100) return 'Downtown Financial';
    if (x > 180) return 'Eastside Airport District';
    if (x > 115) return 'Eastside Industrial';
    return 'Midtown Palms';
  };

  const getGroundSurface = (x: number, z: number): GroundSurface => {
    if (getWaterDepth(x, z) > 0.16) return 'water';

    // Harbor Pier wooden planks (outside west stunt ramp)
    if (x >= -156 && x <= -74 && z >= 33 && z <= 45) {
      const r0 = ramps[0];
      if (
        Math.abs(z - r0.z) <= r0.width * 0.5 &&
        Math.abs(x - r0.x) <= r0.length * 0.5
      ) {
        return 'asphalt';
      }
      return 'wood';
    }

    // Stunt ramps
    for (let i = 1; i < ramps.length; i++) {
      const r = ramps[i];
      const rx = x - r.x;
      const rz = z - r.z;
      const along = rx * r.dirX + rz * r.dirZ;
      const across = Math.abs(-rx * r.dirZ + rz * r.dirX);
      if (across <= r.width * 0.5 && Math.abs(along) <= r.length * 0.5) {
        return 'asphalt';
      }
    }

    // Walk-in building interior floors
    for (let i = 0; i < interiors.length; i++) {
      const zone = interiors[i];
      if (x >= zone.minX && x <= zone.maxX && z >= zone.minZ && z <= zone.maxZ) {
        return zone.id === 'cafe' || zone.id === 'safehouse' ? 'wood' : 'tile';
      }
    }

    // Airport concrete/asphalt apron & runways
    if (
      x >= AIRPORT_BOUNDS.minX &&
      x <= AIRPORT_BOUNDS.maxX &&
      z >= AIRPORT_BOUNDS.minZ &&
      z <= AIRPORT_BOUNDS.maxZ
    ) {
      return 'asphalt';
    }

    // Unpaved dirt & gravel zones
    if (
      (x >= 127 && x <= 173 && z >= 127 && z <= 173) ||
      (x >= 187 && x < 204 && z >= 68 && z <= 270) ||
      (x >= 374 && x <= 450 && z >= -72 && z <= 52) ||
      (x >= -53 && x <= 55 && z >= -335 && z <= -310)
    ) {
      return 'dirt';
    }

    // Beach sand
    if (x < -67 || (x < -53 && (z < -307 || z > 307))) {
      return 'sand';
    }

    // City Parks (grass) & Open Beach Parking Lot (asphalt)
    if (x >= 12 && x <= 48 && z >= 12 && z <= 48) {
      return Math.hypot(x - 30, z - 30) <= 5.1 ? 'concrete' : 'grass';
    }
    if (x >= 72 && x <= 108 && z >= -228 && z <= -192) {
      return 'grass';
    }
    if (x >= -48 && x <= -12 && z >= 12 && z <= 48) {
      return 'asphalt';
    }

    // Road grid (14m wide)
    if (x >= -67 && x <= 367 && z >= -307 && z <= 307) {
      for (let i = 0; i < roadCoordsX.length; i++) {
        const rx = roadCoordsX[i];
        if (rx > 180 && z > 67) continue;
        if (Math.abs(x - rx) <= 7.0) return 'asphalt';
      }
      for (let i = 0; i < roadCoordsZ.length; i++) {
        const rz = roadCoordsZ[i];
        if (rz > 60 && x > 187) continue;
        if (Math.abs(z - rz) <= 7.0) return 'asphalt';
      }
      if (x > -53 && x < 367 && !(x > 187 && z > 67)) {
        return 'concrete';
      }
    }

    return 'grass';
  };

  return {
    group,
    interiorLights,
    setShadowsEnabled: (enabled: boolean) => {
      for (let i = 0; i < shadowMeshes.length; i++) {
        shadowMeshes[i].castShadow = enabled;
      }
      for (let i = 0; i < shadowInstanced.length; i++) {
        shadowInstanced[i].castShadow = enabled;
      }
    },
    query: {
      waterLevel: WATER_LEVEL,
      beachLineX: BEACH_TOP_X,
      getGroundHeight,
      getWaterDepth,
      getGroundSurface,
      buildings,
      ramps,
      interiors,
      rooftopDecks,
      elevatorPortals,
      gymStations,
      savePoint,
      hospitalPoint,
      lemonadeStand,
      roadCoordsX,
      roadCoordsZ,
      airportBounds: AIRPORT_BOUNDS,
      worldMin: WORLD_MIN,
      worldMax: WORLD_MAX,
      worldMinX: WORLD_MIN_X,
      worldMaxX: WORLD_MAX_X,
      worldMinZ: WORLD_MIN_Z,
      worldMaxZ: WORLD_MAX_Z,
    },
    updateWater: (elapsed: number) => {
      waterUniforms.uTime.value = elapsed;
      textures.waterRipple.offset.x = (elapsed * 0.018) % 1;
      textures.waterRipple.offset.y = (elapsed * 0.011) % 1;
      radarPivot.rotation.y = elapsed * 1.45;
      beaconMat.emissiveIntensity = 0.6 + Math.max(0, Math.sin(elapsed * 4.5)) * 2.2;
      windsockPivot.rotation.y = 0.25 + Math.sin(elapsed * 1.8) * 0.14;
      windsockPivot.rotation.z = -0.06 + Math.sin(elapsed * 3.1) * 0.05;
      if (saveIconPivot && savePoint) {
        saveIconPivot.rotation.y = elapsed * 1.85;
        saveIconPivot.position.y = savePoint.y + Math.sin(elapsed * 2.8) * 0.14;
      }
      if (hospitalIconPivot && hospitalPoint) {
        hospitalIconPivot.rotation.y = -elapsed * 1.7;
        hospitalIconPivot.position.y = hospitalPoint.y + Math.sin(elapsed * 2.6 + 1.0) * 0.14;
      }
    },
    updateAtmosphere: (
      nightFactor: number,
      wetness: number,
      waterColor: THREE.Color,
    ) => {
      const nf = THREE.MathUtils.clamp(nightFactor, 0, 1);
      const wet = THREE.MathUtils.clamp(wetness, 0, 1);

      waterMat.color.copy(waterColor);
      glassMat.emissiveIntensity = 0.08 + nf * 1.15;
      termGlassMat.emissiveIntensity = 0.35 + nf * 1.25;

      const rwGlow = 0.8 + nf * 2.2;
      rwWhiteLightMat.emissiveIntensity = rwGlow;
      rwGreenLightMat.emissiveIntensity = rwGlow;
      rwBlueLightMat.emissiveIntensity = rwGlow;

      if (bulbMat) {
        bulbMat.emissiveIntensity = 0.25 + nf * 2.45;
      }
      if (lampGlowMat && lampGlowMesh) {
        lampGlowMesh.visible = nf > 0.04;
        lampGlowMat.opacity = nf * (0.28 + wet * 0.14);
      }

      const roadRough = THREE.MathUtils.lerp(0.84, 0.26, wet);
      const roadMetal = THREE.MathUtils.lerp(0.04, 0.22, wet);
      roadMat.roughness = roadRough;
      roadMat.metalness = roadMetal;
      roadMat.color.copy(dryAsphaltCol).lerp(wetAsphaltCol, wet);
      interMat.roughness = roadRough;
      interMat.metalness = roadMetal;
      interMat.color.copy(dryInterCol).lerp(wetInterCol, wet);
      sidewalkMat.roughness = THREE.MathUtils.lerp(0.88, 0.44, wet);
    },
    getDistrictName,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
