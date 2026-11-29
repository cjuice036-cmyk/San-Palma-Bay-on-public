import * as THREE from 'three';
import { RadioStationId } from './radio';
import { AircraftSpec, AircraftType, ParticleSystem, WorldQuery } from './types';

export const AIRCRAFT_SPECS: Record<AircraftType, AircraftSpec> = {
  cessna: {
    type: 'cessna',
    label: 'Cessna 172 Skyhawk',
    category: 'prop',
    length: 7.6,
    wingspan: 10.6,
    height: 2.5,
    wheelHeight: 0.32,
    takeoffSpeed: 16,
    cruiseSpeed: 36,
    maxSpeed: 58,
    accel: 14,
    decel: 12,
    turnRate: 1.45,
    pitchRate: 1.05,
    rollRate: 1.85,
    cameraDistance: 11.5,
  },
  boeing: {
    type: 'boeing',
    label: 'Boeing 737-800 Airliner',
    category: 'jet',
    length: 17.5,
    wingspan: 18.8,
    height: 5.2,
    wheelHeight: 0.55,
    takeoffSpeed: 24,
    cruiseSpeed: 54,
    maxSpeed: 88,
    accel: 16,
    decel: 13,
    turnRate: 0.92,
    pitchRate: 0.78,
    rollRate: 1.25,
    cameraDistance: 23.0,
  },
  jet: {
    type: 'jet',
    label: 'Learjet 45 Executive',
    category: 'jet',
    length: 11.6,
    wingspan: 12.8,
    height: 3.4,
    wheelHeight: 0.38,
    takeoffSpeed: 20,
    cruiseSpeed: 48,
    maxSpeed: 78,
    accel: 18,
    decel: 13,
    turnRate: 1.25,
    pitchRate: 0.98,
    rollRate: 1.68,
    cameraDistance: 15.5,
  },
  biplane: {
    type: 'biplane',
    label: 'Eagle Stunt Biplane',
    category: 'prop',
    length: 6.6,
    wingspan: 8.6,
    height: 2.4,
    wheelHeight: 0.3,
    takeoffSpeed: 13,
    cruiseSpeed: 34,
    maxSpeed: 54,
    accel: 16,
    decel: 13,
    turnRate: 1.75,
    pitchRate: 1.32,
    rollRate: 2.35,
    cameraDistance: 10.5,
  },
};

const DEFAULT_AIRCRAFT_RADIO: Record<AircraftType, RadioStationId> = {
  cessna: 'rock',
  boeing: 'lofi',
  jet: 'synthwave',
  biplane: 'latin',
};

export interface AircraftControlInput {
  throttle: number; // -1..1
  steerYaw: number; // +1 left .. -1 right
  pitchInput: number; // +1 climb .. -1 dive
  brake: boolean;
}

function createAvionicsTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#070b14';
    ctx.fillRect(0, 0, 256, 128);

    // 1. Primary Flight Display (Left panel: Artificial horizon + airspeed/alt tapes)
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(6, 10, 80, 108);
    ctx.fillStyle = '#0284c7'; // Sky
    ctx.fillRect(22, 20, 48, 42);
    ctx.fillStyle = '#78350f'; // Ground
    ctx.fillRect(22, 62, 48, 42);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(22, 62);
    ctx.lineTo(70, 62);
    ctx.stroke();
    // Pitch ladder & flight director chevron
    ctx.strokeStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(36, 62);
    ctx.lineTo(43, 62);
    ctx.lineTo(46, 66);
    ctx.lineTo(49, 62);
    ctx.lineTo(56, 62);
    ctx.stroke();
    // Speed & altitude tapes
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(9, 20, 11, 84);
    ctx.fillRect(72, 20, 11, 84);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(10, 56, 9, 10);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(73, 56, 9, 10);

    // 2. Navigation / Radar MFD (Center panel)
    ctx.fillStyle = '#0b1322';
    ctx.fillRect(92, 10, 76, 108);
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(130, 74, 30, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(130, 74, 18, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#e879f9';
    ctx.beginPath();
    ctx.moveTo(130, 74);
    ctx.lineTo(130, 32);
    ctx.stroke();
    // Dual engine N1 / RPM arcs
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(114, 96, 10, Math.PI * 0.8, Math.PI * 1.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(146, 96, 10, Math.PI * 0.8, Math.PI * 1.9);
    ctx.stroke();

    // 3. Standby Analog Dials (Right panel)
    const dials: [number, number, string, number][] = [
      [194, 38, '#38bdf8', -0.6],
      [230, 38, '#facc15', 0.2],
      [194, 88, '#4ade80', 0.9],
      [230, 88, '#fb7185', -1.2],
    ];
    for (const [cx, cy, accent, needleAngle] of dials) {
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.arc(cx, cy, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.strokeStyle = accent;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(needleAngle) * 11, cy + Math.sin(needleAngle) * 11);
      ctx.stroke();
    }

    // Top annunciator LEDs
    const leds = ['#22c55e', '#38bdf8', '#facc15', '#22c55e', '#f97316'];
    leds.forEach((c, idx) => {
      ctx.fillStyle = c;
      ctx.fillRect(10 + idx * 14, 12, 8, 3);
    });
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const SHARED_UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
const SHARED_NAV_LIGHT_GEO = new THREE.SphereGeometry(0.11, 6, 6);
const SHARED_AVIONICS_TEX = createAvionicsTexture();

const SHARED_DARK_METAL_MAT = new THREE.MeshStandardMaterial({
  color: 0x1e293b,
  roughness: 0.45,
  metalness: 0.78,
});
const SHARED_CHROME_MAT = new THREE.MeshStandardMaterial({
  color: 0xdbeafe,
  roughness: 0.18,
  metalness: 0.88,
});
const SHARED_TIRE_MAT = new THREE.MeshStandardMaterial({
  color: 0x111827,
  roughness: 0.85,
  metalness: 0.08,
});
const SHARED_COCKPIT_TRIM_MAT = new THREE.MeshStandardMaterial({
  color: 0x1f2937,
  roughness: 0.74,
  metalness: 0.14,
});
const SHARED_CABIN_WALL_MAT = new THREE.MeshStandardMaterial({
  color: 0xd6d3cd,
  roughness: 0.8,
  metalness: 0.06,
});
const SHARED_CARPET_MAT = new THREE.MeshStandardMaterial({
  color: 0x334155,
  roughness: 0.92,
  metalness: 0.02,
});
const SHARED_SEAT_TAN_MAT = new THREE.MeshStandardMaterial({
  color: 0x92400e,
  roughness: 0.7,
  metalness: 0.06,
});
const SHARED_SEAT_BLUE_MAT = new THREE.MeshStandardMaterial({
  color: 0x1e3a8a,
  roughness: 0.78,
  metalness: 0.05,
});
const SHARED_SEAT_SLATE_MAT = new THREE.MeshStandardMaterial({
  color: 0x374151,
  roughness: 0.76,
  metalness: 0.08,
});
const SHARED_THROTTLE_KNOB_MAT = new THREE.MeshStandardMaterial({
  color: 0xdc2626,
  roughness: 0.42,
  metalness: 0.25,
});
const SHARED_AVIONICS_MAT = new THREE.MeshStandardMaterial({
  color: 0x0b1220,
  map: SHARED_AVIONICS_TEX,
  emissiveMap: SHARED_AVIONICS_TEX,
  emissive: new THREE.Color(0xffffff),
  emissiveIntensity: 0.95,
  roughness: 0.24,
  metalness: 0.18,
});
const SHARED_NAV_RED_MAT = new THREE.MeshStandardMaterial({
  color: 0xef4444,
  emissive: 0xef4444,
  emissiveIntensity: 1.6,
});
const SHARED_NAV_GREEN_MAT = new THREE.MeshStandardMaterial({
  color: 0x22c55e,
  emissive: 0x22c55e,
  emissiveIntensity: 1.6,
});
// Clear double-sided outer glass (no transmission pass so performance stays high & interiors stay crystal clear)
const SHARED_GLASS_MAT_HIGH = new THREE.MeshPhysicalMaterial({
  color: 0xbae6fd,
  roughness: 0.08,
  metalness: 0.1,
  clearcoat: 1.0,
  clearcoatRoughness: 0.08,
  transparent: true,
  opacity: 0.26,
  depthWrite: false,
  side: THREE.DoubleSide,
});
const SHARED_GLASS_MAT_LOW = new THREE.MeshStandardMaterial({
  color: 0xbae6fd,
  roughness: 0.14,
  metalness: 0.18,
  transparent: true,
  opacity: 0.26,
  depthWrite: false,
  side: THREE.DoubleSide,
});
const SHARED_CABIN_WINDOW_MAT = new THREE.MeshStandardMaterial({
  color: 0x7dd3fc,
  roughness: 0.12,
  metalness: 0.28,
  transparent: true,
  opacity: 0.34,
  depthWrite: false,
  side: THREE.DoubleSide,
});

export class Airplane {
  public readonly id: number;
  public readonly spec: AircraftSpec;
  public readonly root: THREE.Group;
  public readonly bodyPivot: THREE.Group;
  public readonly driverSeat: THREE.Group;
  public readonly cockpitCameraAnchor: THREE.Group;

  public pos = new THREE.Vector3();
  public vel = new THREE.Vector3();
  public yaw = 0;
  public pitch = 0;
  public roll = 0;
  public forwardSpeed = 0;
  public airborne = false;
  public waterlogged = false;
  public driver: 'player' | 'crew' | null = null;
  public radioStation: RadioStationId;

  private rotors: THREE.Object3D[] = [];
  private propDiscs: THREE.Mesh[] = [];
  private gearWheels: THREE.Mesh[] = [];
  private shadowMeshes: THREE.Mesh[] = [];
  private yokeControls: { pitchPivot: THREE.Group; rollPivot: THREE.Group; isStick: boolean }[] = [];
  private throttleLevers: THREE.Group[] = [];
  private strobeMat: THREE.MeshStandardMaterial;
  private beaconMat: THREE.MeshStandardMaterial;
  private contactShadow: THREE.Mesh;
  private propSpinAngle = 0;
  private wheelSpinAngle = 0;
  private smoothYokeRoll = 0;
  private smoothYokePitch = 0;
  private smoothThrottle = 0.2;
  private takeoffGraceTimer = 0;
  private nightLightFactor = 0;
  private strobeClock = 0;
  private disposables: { dispose: () => void }[] = [];
  private _tmpPos = new THREE.Vector3();
  private _tmpVel = new THREE.Vector3();

  constructor(
    id: number,
    type: AircraftType,
    primaryColor: number,
    accentColor: number,
    shadowTexture: THREE.Texture,
    isSoftwareGl: boolean,
    lowShader = isSoftwareGl,
    castShadows = !isSoftwareGl,
  ) {
    this.id = id;
    this.spec = AIRCRAFT_SPECS[type];
    this.radioStation = DEFAULT_AIRCRAFT_RADIO[type];

    this.root = new THREE.Group();
    this.bodyPivot = new THREE.Group();
    this.bodyPivot.rotation.order = 'YXZ';
    this.root.add(this.bodyPivot);

    this.driverSeat = new THREE.Group();
    this.bodyPivot.add(this.driverSeat);

    this.cockpitCameraAnchor = new THREE.Group();
    this.bodyPivot.add(this.cockpitCameraAnchor);

    const track = <T extends { dispose: () => void }>(item: T): T => {
      this.disposables.push(item);
      return item;
    };

    const bodyMat = track(
      lowShader
        ? new THREE.MeshStandardMaterial({
            color: primaryColor,
            roughness: 0.28,
            metalness: 0.36,
          })
        : new THREE.MeshPhysicalMaterial({
            color: primaryColor,
            roughness: 0.24,
            metalness: 0.38,
            clearcoat: isSoftwareGl ? 0.15 : 0.85,
            clearcoatRoughness: 0.14,
          }),
    );
    const accentMat = track(
      new THREE.MeshStandardMaterial({
        color: accentColor,
        roughness: 0.34,
        metalness: 0.45,
      }),
    );
    const darkMetalMat = SHARED_DARK_METAL_MAT;
    const chromeMat = SHARED_CHROME_MAT;
    const tireMat = SHARED_TIRE_MAT;
    const cockpitTrimMat = SHARED_COCKPIT_TRIM_MAT;
    const cabinWallMat = SHARED_CABIN_WALL_MAT;
    const carpetMat = SHARED_CARPET_MAT;
    const seatTanMat = SHARED_SEAT_TAN_MAT;
    const seatBlueMat = SHARED_SEAT_BLUE_MAT;
    const seatSlateMat = SHARED_SEAT_SLATE_MAT;
    const throttleKnobMat = SHARED_THROTTLE_KNOB_MAT;
    const avionicsMat = SHARED_AVIONICS_MAT;
    const glassMat = lowShader || isSoftwareGl ? SHARED_GLASS_MAT_LOW : SHARED_GLASS_MAT_HIGH;
    const cabinWindowMat = SHARED_CABIN_WINDOW_MAT;

    const navRedMat = SHARED_NAV_RED_MAT;
    const navGreenMat = SHARED_NAV_GREEN_MAT;
    this.strobeMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        emissive: 0xffffff,
        emissiveIntensity: 1.0,
      }),
    );
    this.beaconMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xef4444,
        emissiveIntensity: 1.4,
      }),
    );

    const addBox = (
      sx: number,
      sy: number,
      sz: number,
      mat: THREE.Material,
      x: number,
      y: number,
      z: number,
      rx = 0,
      ry = 0,
      rz = 0,
      shadow = false,
      parent: THREE.Object3D = this.bodyPivot,
      renderOrder = 0,
    ) => {
      const m = new THREE.Mesh(SHARED_UNIT_BOX, mat);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = shadow && castShadows;
      if (renderOrder !== 0) m.renderOrder = renderOrder;
      if (m.castShadow) this.shadowMeshes.push(m);
      parent.add(m);
      return m;
    };

    const addPilotSeatMesh = (
      x: number,
      y: number,
      z: number,
      mat: THREE.Material,
      scale = 1,
      withArmrests = true,
    ) => {
      // Cushion
      addBox(0.42 * scale, 0.1 * scale, 0.44 * scale, mat, x, y + 0.05 * scale, z + 0.03 * scale);
      // Reclined backrest
      addBox(
        0.4 * scale,
        0.48 * scale,
        0.1 * scale,
        mat,
        x,
        y + 0.31 * scale,
        z - 0.17 * scale,
        -0.18,
      );
      // Headrest
      addBox(
        0.22 * scale,
        0.16 * scale,
        0.085 * scale,
        mat,
        x,
        y + 0.61 * scale,
        z - 0.23 * scale,
        -0.1,
      );
      if (withArmrests) {
        for (const ax of [-1, 1]) {
          addBox(
            0.055 * scale,
            0.045 * scale,
            0.28 * scale,
            cockpitTrimMat,
            x + ax * 0.22 * scale,
            y + 0.24 * scale,
            z + 0.02 * scale,
          );
        }
      }
    };

    const addControlYoke = (x: number, y: number, z: number, scale = 1, columnFloorY?: number) => {
      const basePivot = new THREE.Group();
      basePivot.position.set(x, y, z);
      this.bodyPivot.add(basePivot);

      const rollPivot = new THREE.Group();
      if (columnFloorY !== undefined) {
        // Floor-mounted Boeing/Jet style control column
        const colH = Math.max(0.25, y - columnFloorY);
        addBox(0.055 * scale, colH, 0.065 * scale, darkMetalMat, 0, -colH * 0.5, 0, 0, 0, 0, false, basePivot);
        rollPivot.position.set(0, 0, -0.04 * scale);
      } else {
        // Panel-mounted Cessna shaft extending toward pilot
        addBox(0.045 * scale, 0.045 * scale, 0.24 * scale, darkMetalMat, 0, 0, 0.12 * scale, 0, 0, 0, false, basePivot);
        rollPivot.position.set(0, 0, -0.02 * scale);
      }
      basePivot.add(rollPivot);

      // Center hub + dual ram-horn grips
      addBox(0.11 * scale, 0.075 * scale, 0.05 * scale, cockpitTrimMat, 0, 0, 0, 0, 0, 0, false, rollPivot);
      addBox(0.28 * scale, 0.036 * scale, 0.036 * scale, cockpitTrimMat, 0, -0.025 * scale, 0, 0, 0, 0, false, rollPivot);
      for (const gx of [-1, 1]) {
        addBox(
          0.038 * scale,
          0.14 * scale,
          0.038 * scale,
          cockpitTrimMat,
          gx * 0.135 * scale,
          0.045 * scale,
          0,
          0,
          0,
          gx * -0.14,
          false,
          rollPivot,
        );
      }
      this.yokeControls.push({ pitchPivot: basePivot, rollPivot, isStick: false });
    };

    const addThrottleLever = (x: number, y: number, z: number, len = 0.16, dual = true) => {
      const leverPivot = new THREE.Group();
      leverPivot.position.set(x, y, z);
      this.bodyPivot.add(leverPivot);
      const offsets = dual ? [-0.035, 0.035] : [0];
      for (const lx of offsets) {
        addBox(0.018, len, 0.022, chromeMat, lx, len * 0.5, 0, 0, 0, 0, false, leverPivot);
        addBox(0.042, 0.036, 0.045, throttleKnobMat, lx, len, 0, 0, 0, 0, false, leverPivot);
      }
      this.throttleLevers.push(leverPivot);
    };

    // Soft ground contact shadow
    const shGeo = track(new THREE.PlaneGeometry(this.spec.wingspan * 0.95, this.spec.length * 1.15));
    shGeo.rotateX(-Math.PI / 2);
    const shMat = track(
      new THREE.MeshBasicMaterial({
        map: shadowTexture,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
      }),
    );
    this.contactShadow = new THREE.Mesh(shGeo, shMat);
    this.contactShadow.position.y = 0.03;
    this.root.add(this.contactShadow);

    const addGearWheel = (
      x: number,
      y: number,
      z: number,
      radius: number,
      width: number,
      strutHeight: number,
    ) => {
      const strutGeo = track(new THREE.CylinderGeometry(radius * 0.22, radius * 0.28, strutHeight, 8));
      const strut = new THREE.Mesh(strutGeo, darkMetalMat);
      strut.position.set(x, y + strutHeight * 0.5, z);
      this.bodyPivot.add(strut);

      const wGeo = track(new THREE.CylinderGeometry(radius, radius, width, 12));
      wGeo.rotateZ(Math.PI / 2);
      const wheel = new THREE.Mesh(wGeo, tireMat);
      wheel.position.set(x, y, z);
      wheel.castShadow = castShadows;
      this.shadowMeshes.push(wheel);
      this.bodyPivot.add(wheel);
      this.gearWheels.push(wheel);
    };

    const addPropeller = (x: number, y: number, z: number, bladeLen: number) => {
      const hub = new THREE.Group();
      hub.position.set(x, y, z);

      const spinnerGeo = track(new THREE.ConeGeometry(0.18, 0.42, 12));
      spinnerGeo.rotateX(Math.PI / 2);
      const spinner = new THREE.Mesh(spinnerGeo, chromeMat);
      spinner.position.z = 0.14;
      hub.add(spinner);

      const bladeGeo = track(new THREE.BoxGeometry(0.14, bladeLen * 2, 0.04));
      const blade1 = new THREE.Mesh(bladeGeo, darkMetalMat);
      const blade2 = new THREE.Mesh(bladeGeo, darkMetalMat);
      blade2.rotation.z = Math.PI / 2;
      hub.add(blade1, blade2);

      const discGeo = track(new THREE.CircleGeometry(bladeLen, 20));
      const discMat = track(
        new THREE.MeshBasicMaterial({
          color: 0xe2e8f0,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      const disc = new THREE.Mesh(discGeo, discMat);
      disc.position.z = 0.04;
      hub.add(disc);
      this.propDiscs.push(disc);

      this.bodyPivot.add(hub);
      this.rotors.push(hub);
    };

    const addTurbofanPod = (x: number, y: number, z: number, rad: number, len: number) => {
      const nacelle = new THREE.Group();
      nacelle.position.set(x, y, z);

      const cowlGeo = track(new THREE.CylinderGeometry(rad, rad * 0.92, len, 16, 1, false));
      cowlGeo.rotateX(Math.PI / 2);
      const cowl = new THREE.Mesh(cowlGeo, bodyMat);
      cowl.castShadow = castShadows;
      this.shadowMeshes.push(cowl);
      nacelle.add(cowl);

      const lipGeo = track(new THREE.TorusGeometry(rad * 0.94, rad * 0.09, 8, 18));
      const lip = new THREE.Mesh(lipGeo, chromeMat);
      lip.position.z = len * 0.5;
      nacelle.add(lip);

      const coreGeo = track(new THREE.CylinderGeometry(rad * 0.5, rad * 0.35, len * 0.9, 12));
      coreGeo.rotateX(Math.PI / 2);
      const core = new THREE.Mesh(coreGeo, darkMetalMat);
      core.position.z = -len * 0.15;
      nacelle.add(core);

      const fanGroup = new THREE.Group();
      fanGroup.position.z = len * 0.42;
      const fanBladeGeo = track(new THREE.BoxGeometry(0.08, rad * 1.65, 0.03));
      for (let b = 0; b < 4; b++) {
        const fb = new THREE.Mesh(fanBladeGeo, chromeMat);
        fb.rotation.z = (b * Math.PI) / 4;
        fanGroup.add(fb);
      }
      nacelle.add(fanGroup);
      this.rotors.push(fanGroup);

      this.bodyPivot.add(nacelle);
    };

    const addWingNavLights = (halfSpan: number, y: number, z: number) => {
      const port = new THREE.Mesh(SHARED_NAV_LIGHT_GEO, navRedMat);
      port.position.set(halfSpan, y, z);
      const star = new THREE.Mesh(SHARED_NAV_LIGHT_GEO, navGreenMat);
      star.position.set(-halfSpan, y, z);
      this.bodyPivot.add(port, star);
    };

    if (type === 'cessna') {
      // CESSNA 172 SKYHAWK — Hollow Cabin + Dual Seats + Avionics Panel + Animated Yoke & Throttle
      this.driverSeat.position.set(0.26, 0.84, 0.42);
      this.cockpitCameraAnchor.position.set(0.26, 1.66, 0.58);

      // 1. Hollow Cabin Lower Hull, Floor Pan, Lower Side Doors, Aft Bulkhead & Forward Firewall
      addBox(1.12, 0.24, 2.25, bodyMat, 0, 0.69, 0.48, 0, 0, 0, true); // Belly hull
      addBox(1.02, 0.04, 2.15, carpetMat, 0, 0.81, 0.46); // Cabin carpet floor
      for (const sx of [-1, 1]) {
        // Exterior lower side fuselage doors
        addBox(0.08, 0.44, 2.22, bodyMat, sx * 0.56, 0.99, 0.48, 0, 0, 0, true);
        addBox(0.09, 0.1, 2.22, accentMat, sx * 0.565, 0.95, 0.48);
        // Interior cream door liner & armrest
        addBox(0.03, 0.36, 2.08, cabinWallMat, sx * 0.5, 1.0, 0.46);
        addBox(0.06, 0.045, 0.42, cockpitTrimMat, sx * 0.47, 1.06, 0.52);
        // Sloped front A-pillars & rear C-pillars
        addBox(0.06, 0.78, 0.06, bodyMat, sx * 0.51, 1.54, 1.32, -0.58, 0, sx * 0.06, true);
        addBox(0.07, 0.68, 0.08, bodyMat, sx * 0.5, 1.52, -0.52, 0.14);
        // Clear side cabin windows
        addBox(0.02, 0.56, 1.48, glassMat, sx * 0.54, 1.48, 0.36, 0, 0, 0, false, this.bodyPivot, 4);
      }
      // Clear sloped front windshield
      addBox(1.04, 0.74, 0.025, glassMat, 0, 1.54, 1.32, -0.58, 0, 0, false, this.bodyPivot, 4);
      // Aft baggage bulkhead & forward firewall
      addBox(1.04, 0.96, 0.1, cabinWallMat, 0, 1.3, -0.62);
      addBox(1.06, 0.62, 0.1, cockpitTrimMat, 0, 1.02, 1.56);

      // 2. Forward Engine Cowling & Tapered Tail Boom
      const cowlingGeo = track(new THREE.CylinderGeometry(0.46, 0.56, 1.82, 12));
      cowlingGeo.rotateX(Math.PI / 2);
      const cowl = new THREE.Mesh(cowlingGeo, accentMat);
      cowl.position.set(0, 1.03, 2.52);
      cowl.castShadow = castShadows;
      this.shadowMeshes.push(cowl);
      this.bodyPivot.add(cowl);

      const tailBoomGeo = track(new THREE.CylinderGeometry(0.16, 0.52, 3.35, 10));
      tailBoomGeo.rotateX(Math.PI / 2);
      const tailBoom = new THREE.Mesh(tailBoomGeo, bodyMat);
      tailBoom.position.set(0, 1.12, -2.35);
      tailBoom.castShadow = castShadows;
      this.shadowMeshes.push(tailBoom);
      this.bodyPivot.add(tailBoom);

      // 3. Detailed Cessna Cockpit Interior: Seats, Glare-Shield, Glowing Avionics, Pedestal, Throttle & Dual Yokes
      addPilotSeatMesh(0.26, 0.83, 0.42, seatTanMat, 0.92, true);
      addPilotSeatMesh(-0.26, 0.83, 0.42, seatTanMat, 0.92, true);
      // Rear cabin bench
      addBox(0.88, 0.1, 0.38, seatTanMat, 0, 0.89, -0.22);
      addBox(0.88, 0.4, 0.09, seatTanMat, 0, 1.12, -0.44, -0.15);

      // Dashboard & Glare-shield
      addBox(0.98, 0.34, 0.32, cockpitTrimMat, 0, 1.14, 1.24);
      addBox(1.02, 0.055, 0.38, cockpitTrimMat, 0, 1.32, 1.21, 0.05);
      addBox(0.86, 0.24, 0.025, avionicsMat, 0, 1.16, 1.075, -0.08);
      // Center pedestal + animated throttle/mixture quadrant + rudder pedals
      addBox(0.2, 0.32, 0.36, cockpitTrimMat, 0, 0.94, 1.06);
      addThrottleLever(0, 1.09, 1.04, 0.14, true);
      for (const rx of [-0.34, -0.18, 0.18, 0.34]) {
        addBox(0.08, 0.1, 0.03, darkMetalMat, rx, 0.88, 1.18, -0.35);
      }
      addControlYoke(0.26, 1.12, 0.88, 0.86);
      addControlYoke(-0.26, 1.12, 0.88, 0.86);

      // 4. High Wing + Cream Cabin Headliner + Diagonal Struts
      addBox(10.6, 0.14, 1.54, bodyMat, 0, 1.96, 0.42, 0, 0, 0, true);
      addBox(1.02, 0.04, 1.48, cabinWallMat, 0, 1.87, 0.42);
      addBox(10.62, 0.15, 0.28, accentMat, 0, 1.96, 0.87);

      const wingStrutGeo = track(new THREE.CylinderGeometry(0.04, 0.04, 2.38, 6));
      for (const side of [-1, 1]) {
        const ws = new THREE.Mesh(wingStrutGeo, darkMetalMat);
        ws.position.set(side * 1.65, 1.3, 0.55);
        ws.rotation.z = side * 0.9;
        this.bodyPivot.add(ws);
      }

      // Tail fin + horizontal stabilizer
      const vTailGeo = track(new THREE.BoxGeometry(0.12, 1.45, 1.05));
      const vTail = new THREE.Mesh(vTailGeo, accentMat);
      vTail.position.set(0, 1.85, -3.75);
      const hTailGeo = track(new THREE.BoxGeometry(3.2, 0.09, 0.72));
      const hTail = new THREE.Mesh(hTailGeo, bodyMat);
      hTail.position.set(0, 1.22, -3.85);
      this.bodyPivot.add(vTail, hTail);

      const bGeo = track(new THREE.SphereGeometry(0.11, 8, 8));
      const bMesh = new THREE.Mesh(bGeo, this.beaconMat);
      bMesh.position.set(0, 2.62, -3.75);
      this.bodyPivot.add(bMesh);

      addWingNavLights(5.28, 1.96, 0.45);
      addPropeller(0, 1.04, 3.52, 0.95);
      addGearWheel(0, 0.28, 2.45, 0.28, 0.18, 0.55);
      addGearWheel(0.95, 0.3, -0.25, 0.3, 0.2, 0.65);
      addGearWheel(-0.95, 0.3, -0.25, 0.3, 0.2, 0.65);
    } else if (type === 'boeing') {
      // BOEING 737-800 AIRLINER — Hollow Flight Deck + Glass Cockpit + Passenger Cabin
      this.driverSeat.position.set(0.38, 1.78, 5.95);
      this.cockpitCameraAnchor.position.set(0.38, 2.6, 6.12);

      // 1. Hollow Main Fuselage Shell (Belly Hull + Cabin Floor + Side Walls + Clear Window Strips + Upper Crown)
      addBox(2.42, 0.72, 11.4, bodyMat, 0, 1.28, 0.4, 0, 0, 0, true); // Lower belly & cargo hold
      addBox(2.38, 0.06, 12.1, carpetMat, 0, 1.67, 1.2); // Full deck floor (cabin + cockpit)
      addBox(2.3, 0.32, 11.4, bodyMat, 0, 3.24, 0.4, 0, 0, 0, true); // Upper fuselage crown
      addBox(2.1, 0.05, 11.4, cabinWallMat, 0, 3.06, 0.4); // Interior cabin ceiling liner

      for (const sx of [-1, 1]) {
        // Lower side fuselage wall + exterior airline cheatline + interior cabin wall
        addBox(0.14, 0.64, 11.4, bodyMat, sx * 1.24, 1.94, 0.4, 0, 0, 0, true);
        addBox(0.16, 0.28, 11.2, accentMat, sx * 1.25, 1.88, 0.4);
        addBox(0.04, 0.58, 10.6, cabinWallMat, sx * 1.15, 1.96, 0.2);
        // Upper window lintel wall
        addBox(0.14, 0.5, 11.4, bodyMat, sx * 1.2, 2.84, 0.4, 0, 0, 0, true);
        // Transparent passenger cabin window strip (shows interior seats from outside!)
        addBox(0.03, 0.36, 10.4, cabinWindowMat, sx * 1.24, 2.43, 0.15, 0, 0, 0, false, this.bodyPivot, 4);
      }

      // 2. Flight Deck Nose Section (Lower Nose, Cheek Walls, 6-Pane Angled Windshield & Overhead Brow)
      const noseRadomeGeo = track(new THREE.CylinderGeometry(0.38, 1.22, 2.25, 16));
      noseRadomeGeo.rotateX(Math.PI / 2);
      const noseRadome = new THREE.Mesh(noseRadomeGeo, bodyMat);
      noseRadome.position.set(0, 1.72, 7.82);
      const noseTipGeo = track(new THREE.SphereGeometry(0.38, 10, 8));
      const noseTip = new THREE.Mesh(noseTipGeo, darkMetalMat);
      noseTip.position.set(0, 1.68, 8.95);
      this.bodyPivot.add(noseRadome, noseTip);

      // Lower forward cockpit nose box below windshield sill
      addBox(2.08, 0.72, 1.8, bodyMat, 0, 1.86, 6.42, 0.08, 0, 0, true);
      for (const sx of [-1, 1]) {
        // Cockpit cheek walls + angled window pillars
        addBox(0.12, 0.68, 1.7, bodyMat, sx * 1.02, 2.02, 6.08, 0, sx * 0.18, 0, true);
        addBox(0.075, 0.76, 0.08, bodyMat, sx * 0.88, 2.6, 6.72, -0.58, sx * 0.28, 0, true);
        addBox(0.075, 0.68, 0.08, bodyMat, sx * 1.06, 2.62, 5.75, 0.05);
        // Clear side cockpit windows
        addBox(0.03, 0.56, 1.15, glassMat, sx * 0.98, 2.6, 6.24, 0, sx * 0.18, 0, false, this.bodyPivot, 4);
      }
      // Center windshield mullion + clear angled front windshield panes
      addBox(0.08, 0.78, 0.08, bodyMat, 0, 2.62, 6.84, -0.62, 0, 0, true);
      addBox(1.68, 0.76, 0.03, glassMat, 0, 2.62, 6.82, -0.62, 0, 0, false, this.bodyPivot, 4);
      // Flight deck roof brow & overhead switch panel
      addBox(1.86, 0.22, 1.65, bodyMat, 0, 3.06, 6.08, 0.08, 0, 0, true);
      addBox(1.25, 0.06, 0.95, avionicsMat, 0, 2.94, 6.18, 0.26);
      // Cockpit aft security bulkhead + door
      addBox(2.24, 1.38, 0.1, cabinWallMat, 0, 2.38, 5.15);
      addBox(0.68, 1.24, 0.12, cockpitTrimMat, 0, 2.32, 5.15);

      // 3. Detailed Boeing 737 Flight Deck: Captain & First Officer Seats, Glass Panel, Pedestal, Thrust Levers & Yokes
      addPilotSeatMesh(0.38, 1.72, 5.95, seatSlateMat, 0.96, true);
      addPilotSeatMesh(-0.38, 1.72, 5.95, seatSlateMat, 0.96, true);

      // Wide Boeing Glass Cockpit Main Instrument Panel & MCP Glare-shield
      addBox(1.76, 0.44, 0.42, cockpitTrimMat, 0, 2.02, 6.62);
      addBox(1.82, 0.075, 0.48, cockpitTrimMat, 0, 2.26, 6.56, 0.06);
      addBox(1.54, 0.3, 0.03, avionicsMat, 0, 2.04, 6.4, -0.1);
      // Center Thrust Quadrant Pedestal + Animated Twin Thrust Levers
      addBox(0.34, 0.46, 0.78, cockpitTrimMat, 0, 1.88, 6.26);
      addBox(0.28, 0.03, 0.44, avionicsMat, 0, 2.12, 6.24);
      addThrottleLever(0, 2.12, 6.32, 0.19, true);
      // Dual Boeing Control Columns & Yokes
      addControlYoke(0.38, 2.04, 6.34, 0.94, 1.68);
      addControlYoke(-0.38, 2.04, 6.34, 0.94, 1.68);

      // 4. Passenger Cabin Interior (Carpeted aisle + 6 rows of twin seats visible through cabin windows)
      addBox(0.55, 0.02, 9.6, accentMat, 0, 1.71, -0.1);
      for (let row = 0; row < 6; row++) {
        const rz = 4.2 - row * 1.62;
        for (const side of [-1, 1]) {
          addBox(0.68, 0.09, 0.42, seatBlueMat, side * 0.74, 1.94, rz);
          addBox(0.68, 0.48, 0.09, seatBlueMat, side * 0.74, 2.18, rz - 0.18, -0.14);
        }
      }

      // Tail cone
      const tailGeo = track(new THREE.CylinderGeometry(0.32, 1.32, 3.6, 16));
      tailGeo.rotateX(Math.PI / 2);
      const tail = new THREE.Mesh(tailGeo, bodyMat);
      tail.position.set(0, 2.25, -7.05);
      this.bodyPivot.add(tail);

      // Swept dihedral main wings + upturned winglets
      for (const side of [-1, 1]) {
        const wing = new THREE.Mesh(SHARED_UNIT_BOX, bodyMat);
        wing.scale.set(9.2, 0.24, 2.9);
        wing.position.set(side * 5.0, 1.62, -0.3);
        wing.rotation.y = side * -0.26;
        wing.rotation.z = side * 0.06;
        wing.castShadow = castShadows;
        this.shadowMeshes.push(wing);
        this.bodyPivot.add(wing);

        const wl = new THREE.Mesh(SHARED_UNIT_BOX, accentMat);
        wl.scale.set(0.16, 1.25, 0.95);
        wl.position.set(side * 9.3, 2.35, -1.4);
        wl.rotation.z = side * -0.18;
        this.bodyPivot.add(wl);
      }

      // Swept vertical stabilizer + horizontal tailplanes
      const vTailShape = new THREE.Shape();
      vTailShape.moveTo(0, 0);
      vTailShape.lineTo(2.9, 0);
      vTailShape.lineTo(1.2, 3.4);
      vTailShape.lineTo(-0.3, 3.4);
      vTailShape.closePath();
      const vTailGeo = track(
        new THREE.ExtrudeGeometry(vTailShape, { depth: 0.26, bevelEnabled: false }),
      );
      vTailGeo.rotateY(Math.PI / 2);
      vTailGeo.translate(-0.13, 3.0, -5.6);
      const vTail = new THREE.Mesh(vTailGeo, accentMat);
      vTail.castShadow = castShadows;
      this.shadowMeshes.push(vTail);
      this.bodyPivot.add(vTail);

      const hTailGeo = track(new THREE.BoxGeometry(6.4, 0.16, 1.45));
      const hTail = new THREE.Mesh(hTailGeo, bodyMat);
      hTail.position.set(0, 2.45, -7.85);
      this.bodyPivot.add(hTail);

      addTurbofanPod(3.45, 1.15, 0.95, 0.68, 2.6);
      addTurbofanPod(-3.45, 1.15, 0.95, 0.68, 2.6);

      const bGeo = track(new THREE.SphereGeometry(0.18, 8, 8));
      const topBeacon = new THREE.Mesh(bGeo, this.beaconMat);
      topBeacon.position.set(0, 3.55, 1.2);
      const tailStrobe = new THREE.Mesh(bGeo, this.strobeMat);
      tailStrobe.position.set(0, 2.35, -8.85);
      this.bodyPivot.add(topBeacon, tailStrobe);

      addWingNavLights(9.35, 1.95, -1.45);
      addGearWheel(0, 0.42, 6.4, 0.42, 0.28, 0.95);
      addGearWheel(1.9, 0.54, -0.4, 0.54, 0.42, 1.15);
      addGearWheel(-1.9, 0.54, -0.4, 0.54, 0.42, 1.15);
    } else if (type === 'jet') {
      // LEARJET 45 EXECUTIVE — Hollow Executive Flight Deck + VIP Club Cabin + Glass Avionics
      this.driverSeat.position.set(0.26, 1.12, 2.88);
      this.cockpitCameraAnchor.position.set(0.26, 1.92, 3.04);

      // 1. Hollow Cabin Hull, Floor, Side Walls, Window Strip & Roof Arch
      addBox(1.42, 0.36, 6.9, bodyMat, 0, 0.84, 0.25, 0, 0, 0, true);
      addBox(1.32, 0.04, 6.8, carpetMat, 0, 1.03, 0.3);
      addBox(1.28, 0.16, 6.0, bodyMat, 0, 2.08, -0.15, 0, 0, 0, true);
      addBox(1.18, 0.035, 5.9, cabinWallMat, 0, 1.98, -0.15);

      for (const sx of [-1, 1]) {
        addBox(0.08, 0.44, 6.85, bodyMat, sx * 0.72, 1.22, 0.25, 0, 0, 0, true);
        addBox(0.09, 0.16, 6.4, accentMat, sx * 0.73, 1.18, 0.2);
        addBox(0.03, 0.38, 6.4, cabinWallMat, sx * 0.66, 1.24, 0.2);
        addBox(0.08, 0.24, 5.8, bodyMat, sx * 0.67, 1.88, -0.15);
        // Clear cabin windows along VIP lounge
        addBox(0.025, 0.34, 4.9, cabinWindowMat, sx * 0.71, 1.6, -0.1, 0, 0, 0, false, this.bodyPivot, 4);
        // Swept cockpit A-pillars & clear side cockpit glass
        addBox(0.055, 0.74, 0.06, bodyMat, sx * 0.62, 1.72, 3.45, -0.68, sx * 0.12, 0, true);
        addBox(0.022, 0.52, 0.96, glassMat, sx * 0.66, 1.68, 3.08, 0, sx * 0.1, 0, false, this.bodyPivot, 4);
      }

      // Forward nose cone + center windshield spine + swept transparent canopy
      const noseGeo = track(new THREE.CylinderGeometry(0.18, 0.72, 2.15, 14));
      noseGeo.rotateX(Math.PI / 2);
      const nose = new THREE.Mesh(noseGeo, bodyMat);
      nose.position.set(0, 1.12, 4.78);
      const tailGeo = track(new THREE.CylinderGeometry(0.22, 0.76, 2.3, 12));
      tailGeo.rotateX(Math.PI / 2);
      const tail = new THREE.Mesh(tailGeo, bodyMat);
      tail.position.set(0, 1.46, -4.35);
      this.bodyPivot.add(nose, tail);

      addBox(0.06, 0.78, 0.06, bodyMat, 0, 1.72, 3.55, -0.72, 0, 0, true);
      addBox(1.14, 0.76, 0.025, glassMat, 0, 1.72, 3.54, -0.72, 0, 0, false, this.bodyPivot, 4);

      // 2. Learjet 45 Flight Deck Interior: Leather Pilot Seats, Glass Avionics, Pedestal, Twin Thrust Levers & Delta Yokes
      addPilotSeatMesh(0.26, 1.07, 2.88, seatTanMat, 0.88, true);
      addPilotSeatMesh(-0.26, 1.07, 2.88, seatTanMat, 0.88, true);

      addBox(1.16, 0.34, 0.36, cockpitTrimMat, 0, 1.32, 3.54);
      addBox(1.2, 0.055, 0.4, cockpitTrimMat, 0, 1.5, 3.5, 0.06);
      addBox(1.0, 0.24, 0.025, avionicsMat, 0, 1.33, 3.35, -0.1);
      addBox(0.22, 0.34, 0.62, cockpitTrimMat, 0, 1.2, 3.24);
      addThrottleLever(0, 1.37, 3.26, 0.15, true);
      addControlYoke(0.26, 1.35, 3.26, 0.84, 1.04);
      addControlYoke(-0.26, 1.35, 3.26, 0.84, 1.04);

      // 3. Executive VIP Club Cabin (4 facing tan leather chairs + mahogany center table)
      addBox(0.36, 0.26, 1.5, seatTanMat, 0, 1.2, 0.4); // Center console table
      for (const sx of [-1, 1]) {
        for (const cz of [1.2, -0.6]) {
          addBox(0.38, 0.1, 0.38, seatTanMat, sx * 0.42, 1.22, cz);
          addBox(0.36, 0.42, 0.09, seatTanMat, sx * 0.42, 1.44, cz + (cz > 0 ? 0.16 : -0.16));
        }
      }

      // Swept low wings
      for (const side of [-1, 1]) {
        const wing = new THREE.Mesh(SHARED_UNIT_BOX, bodyMat);
        wing.scale.set(6.3, 0.16, 1.8);
        wing.position.set(side * 3.3, 1.0, 0.0);
        wing.rotation.y = side * -0.24;
        wing.rotation.z = side * 0.04;
        wing.castShadow = castShadows;
        this.shadowMeshes.push(wing);
        this.bodyPivot.add(wing);
      }

      // T-Tail
      const vTail = new THREE.Mesh(SHARED_UNIT_BOX, accentMat);
      vTail.scale.set(0.16, 2.1, 1.45);
      vTail.position.set(0, 2.45, -4.35);
      const hTail = new THREE.Mesh(SHARED_UNIT_BOX, bodyMat);
      hTail.scale.set(4.2, 0.12, 0.95);
      hTail.position.set(0, 3.45, -4.6);
      this.bodyPivot.add(vTail, hTail);

      addTurbofanPod(1.06, 1.56, -2.95, 0.38, 2.1);
      addTurbofanPod(-1.06, 1.56, -2.95, 0.38, 2.1);

      const beacon = new THREE.Mesh(SHARED_NAV_LIGHT_GEO, this.beaconMat);
      beacon.scale.setScalar(1.2);
      beacon.position.set(0, 3.55, -4.6);
      this.bodyPivot.add(beacon);

      addWingNavLights(6.25, 1.15, -0.75);
      addGearWheel(0, 0.3, 4.1, 0.3, 0.2, 0.65);
      addGearWheel(1.15, 0.36, -0.25, 0.36, 0.24, 0.65);
      addGearWheel(-1.15, 0.36, -0.25, 0.36, 0.24, 0.65);
    } else {
      // EAGLE STUNT BIPLANE — True Open-Cockpit Tub + Quilted Seat + Analog Coaming + Control Stick
      this.driverSeat.position.set(0, 0.84, -0.15);
      this.cockpitCameraAnchor.position.set(0, 1.66, 0.02);

      // 1. Forward Engine Fuselage & Radial Cowl + Aft Tapered Tail Section
      const fwdFuseGeo = track(new THREE.CylinderGeometry(0.55, 0.56, 1.65, 12));
      fwdFuseGeo.rotateX(Math.PI / 2);
      const fwdFuse = new THREE.Mesh(fwdFuseGeo, bodyMat);
      fwdFuse.position.set(0, 1.02, 1.38);
      fwdFuse.castShadow = castShadows;
      this.shadowMeshes.push(fwdFuse);

      const cowlGeo = track(new THREE.CylinderGeometry(0.58, 0.58, 0.72, 12));
      cowlGeo.rotateX(Math.PI / 2);
      const cowl = new THREE.Mesh(cowlGeo, accentMat);
      cowl.position.set(0, 1.02, 2.55);

      const aftFuseGeo = track(new THREE.CylinderGeometry(0.24, 0.54, 1.9, 12));
      aftFuseGeo.rotateX(Math.PI / 2);
      const aftFuse = new THREE.Mesh(aftFuseGeo, bodyMat);
      aftFuse.position.set(0, 1.02, -1.78);
      aftFuse.castShadow = castShadows;
      this.shadowMeshes.push(aftFuse);
      this.bodyPivot.add(fwdFuse, cowl, aftFuse);

      // 2. Open Cockpit Tub (Belly Pan, Side Walls, Leather Coaming Rim & Swept Windscreen)
      addBox(0.92, 0.22, 1.46, bodyMat, 0, 0.68, -0.12, 0, 0, 0, true);
      addBox(0.8, 0.04, 1.38, carpetMat, 0, 0.8, -0.12);
      for (const sx of [-1, 1]) {
        addBox(0.08, 0.56, 1.46, bodyMat, sx * 0.46, 1.04, -0.12, 0, 0, 0, true);
        addBox(0.03, 0.46, 1.34, cabinWallMat, sx * 0.41, 1.04, -0.12);
        addBox(0.09, 0.065, 1.48, seatTanMat, sx * 0.44, 1.33, -0.12);
      }
      addBox(0.92, 0.065, 0.14, seatTanMat, 0, 1.33, 0.54);
      addBox(0.92, 0.065, 0.16, seatTanMat, 0, 1.33, -0.78);

      // Clear aerobatic windscreen + chrome frame
      addBox(0.68, 0.34, 0.025, glassMat, 0, 1.49, 0.46, -0.52, 0, 0, false, this.bodyPivot, 4);
      addBox(0.7, 0.03, 0.04, chromeMat, 0, 1.63, 0.37);

      // 3. Biplane Interior: Quilted Pilot Seat, Analog Dial Panel, Side Throttle & Center Flight Stick
      addPilotSeatMesh(0, 0.83, -0.15, seatTanMat, 0.9, false);
      addBox(0.72, 0.32, 0.2, cockpitTrimMat, 0, 1.14, 0.46);
      addBox(0.62, 0.22, 0.025, avionicsMat, 0, 1.15, 0.35, -0.08);
      addThrottleLever(0.35, 1.04, 0.16, 0.14, false);

      // Center floor-mounted aerobatic control stick
      const stickPitch = new THREE.Group();
      stickPitch.position.set(0, 0.82, 0.18);
      this.bodyPivot.add(stickPitch);
      const stickRoll = new THREE.Group();
      stickPitch.add(stickRoll);
      addBox(0.04, 0.42, 0.04, darkMetalMat, 0, 0.21, 0, 0, 0, 0, false, stickRoll);
      addBox(0.055, 0.11, 0.055, throttleKnobMat, 0, 0.44, 0, 0, 0, 0, false, stickRoll);
      this.yokeControls.push({ pitchPivot: stickPitch, rollPivot: stickRoll, isStick: true });

      // Lower & Upper Wings + Interplane Struts
      const lowerWing = new THREE.Mesh(SHARED_UNIT_BOX, bodyMat);
      lowerWing.scale.set(8.6, 0.12, 1.25);
      lowerWing.position.set(0, 0.85, 0.75);
      lowerWing.castShadow = castShadows;
      this.shadowMeshes.push(lowerWing);
      const upperWing = new THREE.Mesh(SHARED_UNIT_BOX, accentMat);
      upperWing.scale.set(8.6, 0.12, 1.25);
      upperWing.position.set(0, 2.08, 0.95);
      upperWing.castShadow = castShadows;
      this.shadowMeshes.push(upperWing);
      this.bodyPivot.add(lowerWing, upperWing);

      const interStrutGeo = track(new THREE.CylinderGeometry(0.04, 0.04, 1.25, 6));
      for (const sx of [-2.8, -0.7, 0.7, 2.8]) {
        const st = new THREE.Mesh(interStrutGeo, darkMetalMat);
        st.position.set(sx, 1.46, 0.85);
        this.bodyPivot.add(st);
      }

      const vTailGeo = track(new THREE.BoxGeometry(0.12, 1.25, 0.95));
      const vTail = new THREE.Mesh(vTailGeo, accentMat);
      vTail.position.set(0, 1.68, -2.25);
      const hTailGeo = track(new THREE.BoxGeometry(2.8, 0.09, 0.72));
      const hTail = new THREE.Mesh(hTailGeo, bodyMat);
      hTail.position.set(0, 1.14, -2.35);
      this.bodyPivot.add(vTail, hTail);

      addWingNavLights(4.28, 2.08, 0.95);
      addPropeller(0, 1.02, 2.96, 0.96);
      addGearWheel(0.78, 0.28, 1.45, 0.28, 0.2, 0.55);
      addGearWheel(-0.78, 0.28, 1.45, 0.28, 0.2, 0.55);
      addGearWheel(0, 0.16, -2.3, 0.16, 0.14, 0.85);
    }

    // Center strobe light on belly
    const bellyStrobe = new THREE.Mesh(SHARED_NAV_LIGHT_GEO, this.strobeMat);
    bellyStrobe.position.set(0, 0.55, 0);
    this.bodyPivot.add(bellyStrobe);
  }

  public setCastShadow(enabled: boolean): void {
    for (let i = 0; i < this.shadowMeshes.length; i++) {
      this.shadowMeshes[i].castShadow = enabled;
    }
  }

  public getSpeed(): number {
    return this.vel.length();
  }

  public getExitPosition(side = 1): THREE.Vector3 {
    const out = new THREE.Vector3(
      this.pos.x + Math.cos(this.yaw) * side * (this.spec.wingspan * 0.26 + 1.5),
      this.pos.y + 0.5,
      this.pos.z - Math.sin(this.yaw) * side * (this.spec.wingspan * 0.26 + 1.5),
    );
    return out;
  }

  public setNightLightFactor(factor: number): void {
    this.nightLightFactor = THREE.MathUtils.clamp(factor, 0, 1);
  }

  public updatePhysics(
    dt: number,
    input: AircraftControlInput,
    world: WorldQuery,
    particles: ParticleSystem,
  ): { hitStrength: number; splashed: boolean } {
    const stepDt = Math.min(dt, 0.045);
    const s = this.spec;
    let hitStrength = 0;
    let splashed = false;

    if (this.takeoffGraceTimer > 0) {
      this.takeoffGraceTimer = Math.max(0, this.takeoffGraceTimer - stepDt);
    }

    this.strobeClock += stepDt;
    const strobePulse = this.strobeClock % 1.4 < 0.12 ? 3.2 : 0.3;
    this.strobeMat.emissiveIntensity = strobePulse + this.nightLightFactor * 0.6;
    this.beaconMat.emissiveIntensity =
      0.7 + Math.max(0, Math.sin(this.strobeClock * 5.2)) * 2.2 + this.nightLightFactor * 0.5;

    const waterDepth = world.getWaterDepth(this.pos.x, this.pos.z);
    if (waterDepth > 0.65 && this.pos.y <= world.waterLevel + 0.35) {
      if (!this.waterlogged && this.getSpeed() > 3) {
        splashed = true;
        particles.spawnSplash(this.pos, 2.6);
      }
      this.waterlogged = true;
      this.airborne = false;
    }

    const effThrottle = this.waterlogged ? 0 : input.throttle;

    if (!this.airborne) {
      // GROUND TAXI & TAKEOFF RUN
      if (effThrottle > 0.05) {
        const norm = Math.max(0, this.forwardSpeed) / s.maxSpeed;
        const thrustCurve = Math.max(0.24, 1 - norm * 0.72);
        this.forwardSpeed = Math.min(
          s.maxSpeed,
          this.forwardSpeed + effThrottle * s.accel * thrustCurve * stepDt,
        );
      } else if (effThrottle < -0.05) {
        if (this.forwardSpeed > 1.0) {
          this.forwardSpeed = Math.max(0, this.forwardSpeed - s.decel * 1.65 * stepDt);
        } else {
          // Gentle ground reverse (helps back out of hangars/gates)
          this.forwardSpeed = Math.max(-7, this.forwardSpeed + effThrottle * 8.5 * stepDt);
        }
      } else {
        const sign = Math.sign(this.forwardSpeed);
        const drag = 2.6 + 0.008 * this.forwardSpeed * this.forwardSpeed;
        this.forwardSpeed -= sign * Math.min(Math.abs(this.forwardSpeed), drag * stepDt);
      }

      if (input.brake) {
        this.forwardSpeed *= Math.exp(-3.8 * stepDt);
      }

      // Ground nosewheel steering
      const speedAbs = Math.abs(this.forwardSpeed);
      const steerFactor = THREE.MathUtils.clamp(speedAbs / 2.0, 0, 1);
      const revSign = this.forwardSpeed >= -0.2 ? 1 : -1;
      const highSpeedDamp = 1 / (1 + speedAbs * 0.018);
      this.yaw += input.steerYaw * s.turnRate * steerFactor * highSpeedDamp * revSign * stepDt;

      this.pitch = THREE.MathUtils.damp(this.pitch, 0, 10, stepDt);
      this.roll = THREE.MathUtils.damp(this.roll, 0, 10, stepDt);

      this.vel.set(
        Math.sin(this.yaw) * this.forwardSpeed,
        0,
        Math.cos(this.yaw) * this.forwardSpeed,
      );

      // Takeoff rotation & liftoff with clean upward momentum (never re-snaps to ground!)
      const wantClimb = input.pitchInput > 0.08;
      const autoLift = effThrottle > 0.35 && this.forwardSpeed >= s.takeoffSpeed * 1.15;
      if (!this.waterlogged && this.forwardSpeed >= s.takeoffSpeed && (wantClimb || autoLift)) {
        this.airborne = true;
        this.takeoffGraceTimer = 0.45;
        this.pitch = Math.max(0.14, this.pitch);
        this.pos.y += 0.36;
        this.vel.y = Math.max(2.6, Math.sin(this.pitch) * this.forwardSpeed);
      }
    } else {
      // AIRBORNE FLIGHT AERODYNAMICS
      if (effThrottle > 0.05) {
        const norm = Math.max(0, this.forwardSpeed) / s.maxSpeed;
        const thrustCurve = Math.max(0.22, 1 - norm * 0.65);
        this.forwardSpeed = Math.min(
          s.maxSpeed,
          this.forwardSpeed + effThrottle * s.accel * 1.12 * thrustCurve * stepDt,
        );
      } else if (effThrottle < -0.05) {
        this.forwardSpeed = Math.max(
          s.takeoffSpeed * 0.62,
          this.forwardSpeed + effThrottle * s.decel * stepDt,
        );
      } else {
        const cruiseTarget = Math.max(s.takeoffSpeed * 1.08, Math.min(s.cruiseSpeed, this.forwardSpeed));
        this.forwardSpeed = THREE.MathUtils.damp(this.forwardSpeed, cruiseTarget, 0.45, stepDt);
      }

      if (input.brake) {
        this.forwardSpeed = Math.max(
          s.takeoffSpeed * 0.58,
          this.forwardSpeed - s.decel * 0.85 * stepDt,
        );
      }

      // Diving adds subtle airspeed, steep climbs gently trade a bit of energy
      this.forwardSpeed = THREE.MathUtils.clamp(
        this.forwardSpeed - Math.sin(this.pitch) * 6.5 * stepDt,
        s.takeoffSpeed * 0.56,
        s.maxSpeed * 1.08,
      );

      // Bank & coordinated turn
      const maxBank = s.type === 'biplane' ? 0.92 : s.type === 'boeing' ? 0.56 : 0.72;
      const targetRoll = input.steerYaw * maxBank;
      this.roll = THREE.MathUtils.damp(this.roll, targetRoll, s.rollRate * 2.4, stepDt);

      const turnAuthority = s.turnRate * (0.62 + 0.38 * Math.min(1, this.forwardSpeed / s.cruiseSpeed));
      this.yaw += (input.steerYaw * 0.65 + (this.roll / maxBank) * 0.45) * turnAuthority * stepDt;

      // Pitch climb / dive with altitude ceiling cushion
      const ceilingPitchClamp = this.pos.y > 225 ? Math.min(0, input.pitchInput) : input.pitchInput;
      if (Math.abs(ceilingPitchClamp) > 0.05) {
        this.pitch = THREE.MathUtils.clamp(
          this.pitch + ceilingPitchClamp * s.pitchRate * stepDt,
          -0.62,
          0.62,
        );
      } else {
        this.pitch = THREE.MathUtils.damp(this.pitch, 0, 1.35, stepDt);
      }

      const cosP = Math.cos(this.pitch);
      let sinkY = 0;
      if (this.forwardSpeed < s.takeoffSpeed * 0.88) {
        sinkY = -4.2 * (1 - this.forwardSpeed / (s.takeoffSpeed * 0.88));
      }
      this.vel.set(
        Math.sin(this.yaw) * cosP * this.forwardSpeed,
        Math.sin(this.pitch) * this.forwardSpeed + sinkY,
        Math.cos(this.yaw) * cosP * this.forwardSpeed,
      );
    }

    // Integrate 3D position
    this.pos.x += this.vel.x * stepDt;
    this.pos.y += this.vel.y * stepDt;
    this.pos.z += this.vel.z * stepDt;

    // Airspace soft boundary
    const minAirX = world.worldMinX - 180;
    const maxAirX = world.worldMaxX + 200;
    const minAirZ = world.worldMinZ - 180;
    const maxAirZ = world.worldMaxZ + 180;
    if (this.pos.x < minAirX) {
      this.pos.x = minAirX;
      this.vel.x = Math.max(0, this.vel.x);
      if (!this.airborne) this.forwardSpeed *= 0.4;
    } else if (this.pos.x > maxAirX) {
      this.pos.x = maxAirX;
      this.vel.x = Math.min(0, this.vel.x);
      if (!this.airborne) this.forwardSpeed *= 0.4;
    }
    if (this.pos.z < minAirZ) {
      this.pos.z = minAirZ;
      this.vel.z = Math.max(0, this.vel.z);
      if (!this.airborne) this.forwardSpeed *= 0.4;
    } else if (this.pos.z > maxAirZ) {
      this.pos.z = maxAirZ;
      this.vel.z = Math.min(0, this.vel.z);
      if (!this.airborne) this.forwardSpeed *= 0.4;
    }

    // Building collisions (nose, center, tail + wingtips)
    const fx = Math.sin(this.yaw);
    const fz = Math.cos(this.yaw);
    const rx = Math.cos(this.yaw);
    const rz = -Math.sin(this.yaw);
    const checkPoints: [number, number, number][] = [
      [0, 0, s.wingspan * 0.16],
      [0, s.length * 0.34, 1.3],
      [0, -s.length * 0.34, 1.1],
      [s.wingspan * 0.38, 0, 1.1],
      [-s.wingspan * 0.38, 0, 1.1],
    ];
    for (let c = 0; c < checkPoints.length; c++) {
      const [lx, lz, colR] = checkPoints[c];
      const wx = this.pos.x + rx * lx + fx * lz;
      const wz = this.pos.z + rz * lx + fz * lz;
      for (let i = 0; i < world.buildings.length; i++) {
        const b = world.buildings[i];
        if (this.pos.y > b.height || this.pos.y + 1.8 < (b.minY ?? 0)) continue;
        const nearX = THREE.MathUtils.clamp(wx, b.minX, b.maxX);
        const nearZ = THREE.MathUtils.clamp(wz, b.minZ, b.maxZ);
        const dx = wx - nearX;
        const dz = wz - nearZ;
        const dSq = dx * dx + dz * dz;
        if (dSq < colR * colR) {
          const d = Math.sqrt(dSq) || 0.001;
          const nx = dx / d;
          const nz = dz / d;
          const overlap = colR - d;
          this.pos.x += nx * overlap;
          this.pos.z += nz * overlap;

          const vn = this.vel.x * nx + this.vel.z * nz;
          if (vn < 0) {
            hitStrength = Math.max(hitStrength, Math.abs(vn) / 14);
            this.vel.x -= 1.25 * vn * nx;
            this.vel.z -= 1.25 * vn * nz;
            this.forwardSpeed *= 0.55;
            if (Math.abs(vn) > 5) {
              particles.spawnSpark(
                this._tmpPos.set(nearX, this.pos.y + 0.8, nearZ),
                this._tmpVel.set(nx * 4, 3, nz * 4),
              );
            }
          }
        }
      }
    }

    // Ground & Touchdown resolution
    const groundY = world.getGroundHeight(this.pos.x, this.pos.z);
    if (!this.airborne) {
      this.pos.y = groundY;
    } else if (this.takeoffGraceTimer <= 0 && this.pos.y <= groundY + 0.06 && this.vel.y <= 0.8) {
      const descentRate = -this.vel.y;
      if (descentRate > 12) {
        hitStrength = Math.max(hitStrength, descentRate / 18);
      }
      this.pos.y = groundY;
      this.airborne = false;
      this.pitch = 0;
      this.roll = 0;
      if (this.forwardSpeed > 6) {
        particles.spawnSmoke(
          this._tmpPos.set(this.pos.x, groundY + 0.2, this.pos.z),
          this._tmpVel.set(-this.vel.x * 0.1, 0.8, -this.vel.z * 0.1),
        );
      }
    }

    // Visual transforms & spinning propellers/turbofans
    this.root.position.copy(this.pos);
    this.root.rotation.y = this.yaw;
    this.bodyPivot.rotation.set(-this.pitch, 0, -this.roll);

    // Live interior cockpit control animation (yokes/stick & throttle quadrant)
    this.smoothYokeRoll = THREE.MathUtils.damp(this.smoothYokeRoll, input.steerYaw * 0.62, 11, stepDt);
    this.smoothYokePitch = THREE.MathUtils.damp(this.smoothYokePitch, input.pitchInput * 0.28, 11, stepDt);
    const targetThr = this.driver
      ? THREE.MathUtils.clamp(0.22 + effThrottle * 0.52 + (this.forwardSpeed / s.maxSpeed) * 0.3, 0, 1)
      : 0.08;
    this.smoothThrottle = THREE.MathUtils.damp(this.smoothThrottle, targetThr, 8, stepDt);
    for (let i = 0; i < this.yokeControls.length; i++) {
      const yc = this.yokeControls[i];
      yc.pitchPivot.rotation.x = -this.smoothYokePitch;
      yc.rollPivot.rotation.z = yc.isStick ? this.smoothYokeRoll * 0.65 : -this.smoothYokeRoll;
    }
    for (let i = 0; i < this.throttleLevers.length; i++) {
      this.throttleLevers[i].rotation.x = THREE.MathUtils.lerp(-0.28, 0.45, this.smoothThrottle);
    }

    const engineActivity = this.driver
      ? Math.max(0.28, Math.abs(effThrottle) * 0.8 + this.forwardSpeed / s.maxSpeed)
      : 0;
    const rotorRate = engineActivity * (s.category === 'prop' ? 38 : 26);
    this.propSpinAngle += rotorRate * stepDt;
    for (let i = 0; i < this.rotors.length; i++) {
      this.rotors[i].rotation.z = this.propSpinAngle;
    }
    const discAlpha = this.driver ? THREE.MathUtils.clamp((engineActivity - 0.25) * 0.42, 0.12, 0.34) : 0;
    for (let i = 0; i < this.propDiscs.length; i++) {
      (this.propDiscs[i].material as THREE.MeshBasicMaterial).opacity = discAlpha;
    }

    if (!this.airborne) {
      this.wheelSpinAngle += (this.forwardSpeed / Math.max(0.2, s.wheelHeight)) * stepDt;
      for (let i = 0; i < this.gearWheels.length; i++) {
        this.gearWheels[i].rotation.x = this.wheelSpinAngle;
      }
    }

    // Altitude-responsive contact shadow
    const airH = Math.max(0, this.pos.y - groundY);
    const shMat = this.contactShadow.material as THREE.MeshBasicMaterial;
    shMat.opacity = THREE.MathUtils.clamp(0.52 - airH * 0.015, 0.04, 0.52);
    const shScale = 1 + Math.min(1.6, airH * 0.02);
    this.contactShadow.scale.set(shScale, 1, shScale);
    this.contactShadow.position.y = -airH + 0.04;

    return { hitStrength, splashed };
  }

  public dispose(): void {
    for (const d of this.disposables) d.dispose();
  }
}
