import * as THREE from 'three';
import { HumanoidRig } from './humanoid';
import { getDefaultStationForVehicle, RadioStationId } from './radio';
import {
  ParticleSystem,
  VehicleSpec,
  VehicleType,
  WorldQuery,
} from './types';

export const VEHICLE_SPECS: Record<VehicleType, VehicleSpec> = {
  sports: {
    type: 'sports',
    label: 'Banshee GT',
    length: 4.35,
    width: 1.94,
    height: 1.24,
    maxSpeed: 41, // ~148 km/h
    accel: 23,
    brakeDecel: 34,
    turnRate: 2.65,
    grip: 10.2,
    driftGrip: 2.5,
    mass: 1350,
    wheelRadius: 0.35,
    wheelBase: 2.68,
    trackWidth: 1.72,
  },
  muscle: {
    type: 'muscle',
    label: 'Sabre V8',
    length: 4.5,
    width: 1.98,
    height: 1.32,
    maxSpeed: 37,
    accel: 21,
    brakeDecel: 29,
    turnRate: 2.4,
    grip: 8.1,
    driftGrip: 2.0,
    mass: 1550,
    wheelRadius: 0.37,
    wheelBase: 2.75,
    trackWidth: 1.76,
  },
  sedan: {
    type: 'sedan',
    label: 'Palma Sedan',
    length: 4.45,
    width: 1.88,
    height: 1.4,
    maxSpeed: 30,
    accel: 14.5,
    brakeDecel: 26,
    turnRate: 2.25,
    grip: 9.2,
    driftGrip: 2.9,
    mass: 1450,
    wheelRadius: 0.34,
    wheelBase: 2.7,
    trackWidth: 1.66,
  },
  taxi: {
    type: 'taxi',
    label: 'Bay Cab',
    length: 4.45,
    width: 1.88,
    height: 1.44,
    maxSpeed: 29,
    accel: 14.5,
    brakeDecel: 26,
    turnRate: 2.3,
    grip: 9.2,
    driftGrip: 2.9,
    mass: 1480,
    wheelRadius: 0.34,
    wheelBase: 2.7,
    trackWidth: 1.66,
  },
  suv: {
    type: 'suv',
    label: 'Rancher XL',
    length: 4.7,
    width: 2.04,
    height: 1.72,
    maxSpeed: 31,
    accel: 15.5,
    brakeDecel: 24,
    turnRate: 2.05,
    grip: 8.4,
    driftGrip: 3.1,
    mass: 2100,
    wheelRadius: 0.42,
    wheelBase: 2.88,
    trackWidth: 1.8,
  },
  police: {
    type: 'police',
    label: 'SPPD Interceptor',
    length: 4.55,
    width: 1.92,
    height: 1.44,
    maxSpeed: 38,
    accel: 22,
    brakeDecel: 32,
    turnRate: 2.55,
    grip: 10.0,
    driftGrip: 2.8,
    mass: 1620,
    wheelRadius: 0.36,
    wheelBase: 2.76,
    trackWidth: 1.72,
  },
  ambulance: {
    type: 'ambulance',
    label: 'San Palma EMS',
    length: 5.35,
    width: 2.12,
    height: 2.24,
    maxSpeed: 33,
    accel: 17,
    brakeDecel: 28,
    turnRate: 2.15,
    grip: 9.2,
    driftGrip: 3.0,
    mass: 2600,
    wheelRadius: 0.41,
    wheelBase: 3.16,
    trackWidth: 1.82,
  },
  sportbike: {
    type: 'sportbike',
    label: 'Vortex RR',
    length: 2.18,
    width: 0.78,
    height: 1.12,
    maxSpeed: 47, // ~169 km/h
    accel: 29,
    brakeDecel: 38,
    turnRate: 3.15,
    grip: 11.4,
    driftGrip: 4.4,
    mass: 220,
    wheelRadius: 0.31,
    wheelBase: 1.44,
    trackWidth: 0,
  },
  chopper: {
    type: 'chopper',
    label: 'Palma Cruiser',
    length: 2.42,
    width: 0.86,
    height: 1.16,
    maxSpeed: 37, // ~133 km/h
    accel: 22.5,
    brakeDecel: 31,
    turnRate: 2.6,
    grip: 9.8,
    driftGrip: 3.8,
    mass: 310,
    wheelRadius: 0.33,
    wheelBase: 1.66,
    trackWidth: 0,
  },
  scooter: {
    type: 'scooter',
    label: "Kirsney's Lemonade Scooter",
    length: 1.98,
    width: 0.74,
    height: 1.12,
    maxSpeed: 29,
    accel: 18,
    brakeDecel: 28,
    turnRate: 3.15,
    grip: 10.6,
    driftGrip: 3.9,
    mass: 145,
    wheelRadius: 0.25,
    wheelBase: 1.32,
    trackWidth: 0,
  },
};

export interface VehicleControlInput {
  throttle: number; // -1..1
  steer: number; // -1..1 (+1 = turn left)
  handbrake: boolean;
  horn?: boolean;
}

const SHARED_UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
const SHARED_SHIFTER_STALK_GEO = new THREE.CylinderGeometry(0.015, 0.018, 0.14, 8);
const SHARED_SHIFTER_KNOB_GEO = new THREE.SphereGeometry(0.032, 6, 6);
const SHARED_EXHAUST_GEO = new THREE.CylinderGeometry(0.045, 0.045, 0.14, 8);
const SHARED_BEAM_CONE_GEO = (() => {
  const g = new THREE.ConeGeometry(1.15, 7.2, 10, 1, true);
  g.translate(0, -3.6, 0);
  g.rotateX(-Math.PI * 0.5);
  return g;
})();
const SHARED_STEER_RIM_GEO = (() => {
  const g = new THREE.TorusGeometry(0.155, 0.022, 6, 14);
  g.rotateX(Math.PI * 0.5);
  return g;
})();
const SHARED_STEER_HUB_GEO = new THREE.CylinderGeometry(0.045, 0.045, 0.045, 8);
const SHARED_STEER_SPOKE_GEO = new THREE.BoxGeometry(0.29, 0.02, 0.032);
const SHARED_STEER_SPOKE_BOTTOM_GEO = new THREE.BoxGeometry(0.032, 0.02, 0.145);
const SHARED_STEER_COLUMN_SHAFT_GEO = new THREE.CylinderGeometry(0.03, 0.038, 1, 8);
const SHARED_BIKE_TANK_GEO = (() => {
  const g = new THREE.CapsuleGeometry(0.135, 0.28, 4, 8);
  g.rotateX(Math.PI * 0.5);
  return g;
})();
const SHARED_BIKE_FORK_TUBE_GEO = new THREE.CylinderGeometry(0.021, 0.023, 0.48, 8);
const SHARED_BIKE_HANDLEBAR_GEO = (() => {
  const g = new THREE.CylinderGeometry(0.015, 0.015, 0.62, 8);
  g.rotateZ(Math.PI * 0.5);
  return g;
})();
const SHARED_BIKE_GRIP_GEO = (() => {
  const g = new THREE.CylinderGeometry(0.022, 0.022, 0.13, 8);
  g.rotateZ(Math.PI * 0.5);
  return g;
})();
const SHARED_BIKE_EXHAUST_GEO = (() => {
  const g = new THREE.CylinderGeometry(0.034, 0.042, 0.72, 8);
  g.rotateX(Math.PI * 0.5);
  return g;
})();
const SHARED_BIKE_HEADLIGHT_GEO = (() => {
  const g = new THREE.CylinderGeometry(0.082, 0.072, 0.09, 10);
  g.rotateX(Math.PI * 0.5);
  return g;
})();
const SHARED_BIKE_ENGINE_CYL_GEO = new THREE.CylinderGeometry(0.066, 0.06, 0.2, 8);

const SHARED_WELL_GEO_BY_TYPE = new Map<VehicleType, THREE.CylinderGeometry>();
const SHARED_WHEEL_GEO_BY_TYPE = new Map<VehicleType, THREE.CylinderGeometry>();
const SHARED_RIM_GEO_BY_TYPE = new Map<VehicleType, THREE.CylinderGeometry>();
const SHARED_HUB_GEO_BY_TYPE = new Map<VehicleType, THREE.BoxGeometry>();
const SHARED_SH_GEO_BY_TYPE = new Map<VehicleType, THREE.PlaneGeometry>();

function getVehicleGeos(type: VehicleType, s: VehicleSpec) {
  const isBike = type === 'sportbike' || type === 'chopper' || type === 'scooter';
  const tireW = type === 'scooter' ? 0.13 : isBike ? 0.15 : 0.24;
  const rimW = type === 'scooter' ? 0.145 : isBike ? 0.165 : 0.255;
  const hubW = type === 'scooter' ? 0.155 : isBike ? 0.175 : 0.265;
  let well = SHARED_WELL_GEO_BY_TYPE.get(type);
  if (!well) {
    well = new THREE.CylinderGeometry(s.wheelRadius * 1.18, s.wheelRadius * 1.18, tireW, 10);
    SHARED_WELL_GEO_BY_TYPE.set(type, well);
  }
  let wheel = SHARED_WHEEL_GEO_BY_TYPE.get(type);
  if (!wheel) {
    wheel = new THREE.CylinderGeometry(s.wheelRadius, s.wheelRadius, tireW, 14);
    wheel.rotateZ(Math.PI / 2);
    SHARED_WHEEL_GEO_BY_TYPE.set(type, wheel);
  }
  let rim = SHARED_RIM_GEO_BY_TYPE.get(type);
  if (!rim) {
    rim = new THREE.CylinderGeometry(s.wheelRadius * 0.62, s.wheelRadius * 0.62, rimW, 8);
    rim.rotateZ(Math.PI / 2);
    SHARED_RIM_GEO_BY_TYPE.set(type, rim);
  }
  let hub = SHARED_HUB_GEO_BY_TYPE.get(type);
  if (!hub) {
    hub = new THREE.BoxGeometry(hubW, s.wheelRadius * 1.05, 0.06);
    SHARED_HUB_GEO_BY_TYPE.set(type, hub);
  }
  let sh = SHARED_SH_GEO_BY_TYPE.get(type);
  if (!sh) {
    sh = new THREE.PlaneGeometry(s.width * (isBike ? 1.25 : 1.35), s.length * (isBike ? 1.08 : 1.18));
    SHARED_SH_GEO_BY_TYPE.set(type, sh);
  }
  return { well, wheel, rim, hub, sh };
}

const SHARED_DARK_TRIM_MAT = new THREE.MeshStandardMaterial({
  color: 0x161a22,
  roughness: 0.75,
  metalness: 0.25,
});
const SHARED_INTERIOR_TRIM_MAT = new THREE.MeshStandardMaterial({
  color: 0x1e2430,
  roughness: 0.86,
  metalness: 0.08,
});
const SHARED_CHROME_MAT = new THREE.MeshStandardMaterial({
  color: 0xe2e8f0,
  roughness: 0.18,
  metalness: 0.92,
});
const SHARED_TIRE_MAT = new THREE.MeshStandardMaterial({
  color: 0x111318,
  roughness: 0.88,
  metalness: 0.05,
});
const SHARED_TAXI_SIGN_MAT = new THREE.MeshStandardMaterial({
  color: 0xfef08a,
  emissive: 0xfacc15,
  emissiveIntensity: 0.9,
});
const SHARED_GLASS_MAT_HIGH = new THREE.MeshPhysicalMaterial({
  color: 0x0f172a,
  roughness: 0.12,
  metalness: 0.15,
  transparent: true,
  opacity: 0.42,
  depthWrite: false,
  side: THREE.DoubleSide,
});
const SHARED_GLASS_MAT_LOW = new THREE.MeshStandardMaterial({
  color: 0x0f172a,
  roughness: 0.14,
  metalness: 0.22,
  transparent: true,
  opacity: 0.46,
  depthWrite: false,
  side: THREE.DoubleSide,
});
const SHARED_WHITE_DOOR_MAT_HIGH = new THREE.MeshPhysicalMaterial({
  color: 0xf8fafc,
  metalness: 0.3,
  roughness: 0.25,
  clearcoat: 0.9,
});
const SHARED_WHITE_DOOR_MAT_LOW = new THREE.MeshStandardMaterial({
  color: 0xf8fafc,
  metalness: 0.28,
  roughness: 0.28,
});
const SHARED_SEAT_MAT_MAP = new Map<number, THREE.MeshStandardMaterial>();
function getSharedSeatMat(type: VehicleType): THREE.MeshStandardMaterial {
  const color =
    type === 'sports'
      ? 0x262932
      : type === 'muscle'
        ? 0x452a1b
        : type === 'suv'
          ? 0x3b2f26
          : 0x222630;
  let mat = SHARED_SEAT_MAT_MAP.get(color);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.78,
      metalness: 0.05,
    });
    SHARED_SEAT_MAT_MAP.set(color, mat);
  }
  return mat;
}
const SHARED_DASH_GAUGE_MAT_MAP = new Map<number, THREE.MeshStandardMaterial>();
function getSharedDashMat(type: VehicleType): THREE.MeshStandardMaterial {
  const emissive = type === 'sports' ? 0x38bdf8 : type === 'muscle' ? 0xf59e0b : 0x22d3ee;
  let mat = SHARED_DASH_GAUGE_MAT_MAP.get(emissive);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive,
      emissiveIntensity: 0.95,
      roughness: 0.25,
    });
    SHARED_DASH_GAUGE_MAT_MAP.set(emissive, mat);
  }
  return mat;
}

export class Vehicle {
  public readonly id: number;
  public readonly spec: VehicleSpec;
  public readonly paintColor: number;
  public readonly isMotorcycle: boolean;
  public readonly root = new THREE.Group();
  public readonly bodyPivot = new THREE.Group();
  public readonly driverSeat = new THREE.Group();
  public readonly passengerSeat = new THREE.Group();
  public readonly rearPassengerSeat = new THREE.Group();
  public readonly rearPassengerSeat2 = new THREE.Group();
  public readonly patientSeat = new THREE.Group();
  private shadowMeshes: THREE.Mesh[] = [];

  private wheelSteerPivots: THREE.Group[] = [];
  private wheelSpinMeshes: THREE.Object3D[] = [];
  private wheelAllPivots: THREE.Group[] = [];
  private wheelLocalOffsets: [number, number][] = [];
  private prevWheelGroundY = [0, 0, 0, 0];
  private wheelGroundInitialized = false;
  private wheelVisualOffsetY = [0, 0, 0, 0];
  private steeringWheelSpin: THREE.Group;
  private bikeForkSteerPivot: THREE.Group | null = null;
  private driverDoorPivot = new THREE.Group();
  private driverDoorAngle = 0;
  private driverDoorTargetAngle = 0;
  private rearLeftDoorPivot = new THREE.Group();
  private rearRightDoorPivot = new THREE.Group();
  private rearDoorAngle = 0;
  private rearDoorTargetAngle = 0;
  private cabinZ = -0.1;

  private headlightMat: THREE.MeshStandardMaterial;
  private headlightBeamGroup = new THREE.Group();
  private headlightBeamMat: THREE.MeshBasicMaterial;
  private nightLightLevel = 0;
  private brakeMat: THREE.MeshStandardMaterial;
  private policeRedMat: THREE.MeshStandardMaterial | null = null;
  private policeBlueMat: THREE.MeshStandardMaterial | null = null;
  private contactShadow: THREE.Mesh;

  // Physics & suspension state
  public pos = new THREE.Vector3();
  public vel = new THREE.Vector3();
  public vy = 0;
  public yaw = 0;
  public yawRate = 0;
  public pitch = 0;
  public roll = 0;
  public suspOffsetY = 0;
  public suspVelY = 0;
  public prevForwardSpeed = 0;
  public grounded = true;
  public wheelSpinAngle = 0;
  public currentSteer = 0;
  public isDrifting = false;
  public waterlogged = false;

  // Occupant & AI
  public driver: 'player' | 'npc' | 'police' | 'crew' | null = null;
  public npcDriverRig: HumanoidRig | null = null;
  public npcPassengerRig: HumanoidRig | null = null;
  public aiMode: 'parked' | 'traffic' | 'police' = 'parked';
  public aiTargetSpeed = 12;
  public aiAxis: 'x' | 'z' = 'z';
  public aiDir: 1 | -1 = 1;
  public aiTurnCooldown = 0;
  public radioStation: RadioStationId;

  private disposables: { dispose: () => void }[] = [];

  constructor(
    id: number,
    type: VehicleType,
    paintColor: number,
    shadowTexture: THREE.Texture,
    isSoftwareGl: boolean,
    lowShader = isSoftwareGl,
    castShadows = !isSoftwareGl,
  ) {
    this.id = id;
    this.spec = VEHICLE_SPECS[type];
    this.paintColor = paintColor;
    this.isMotorcycle = type === 'sportbike' || type === 'chopper' || type === 'scooter';
    this.radioStation = getDefaultStationForVehicle(type, id);
    const s = this.spec;
    const { well: wellGeo, wheel: wheelGeo, rim: rimGeo, hub: hubGeo, sh: shGeo } = getVehicleGeos(type, s);

    this.root.add(this.bodyPivot);
    if (this.isMotorcycle) {
      this.roll = -0.14;
      this.bodyPivot.rotation.z = this.roll;
    }

    // Materials (per-vehicle mutable + shared static)
    const paintMat = lowShader
      ? new THREE.MeshStandardMaterial({
          color: paintColor,
          metalness: 0.65,
          roughness: 0.28,
        })
      : new THREE.MeshPhysicalMaterial({
          color: paintColor,
          metalness: 0.72,
          roughness: 0.24,
          clearcoat: isSoftwareGl ? 0.4 : 1.0,
          clearcoatRoughness: 0.08,
        });
    const darkTrimMat = SHARED_DARK_TRIM_MAT;
    const interiorTrimMat = SHARED_INTERIOR_TRIM_MAT;
    const seatMat = getSharedSeatMat(type);
    const dashGaugeMat = getSharedDashMat(type);
    const chromeMat = SHARED_CHROME_MAT;
    const glassMat = lowShader ? SHARED_GLASS_MAT_LOW : SHARED_GLASS_MAT_HIGH;
    const tireMat = SHARED_TIRE_MAT;
    this.headlightMat = new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: 0xfef08a,
      emissiveIntensity: 0.15,
      roughness: 0.2,
    });
    this.headlightBeamMat = new THREE.MeshBasicMaterial({
      color: 0xfef3c7,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.brakeMat = new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      emissive: 0xef4444,
      emissiveIntensity: 0.45,
      roughness: 0.25,
    });

    this.disposables.push(
      paintMat,
      this.headlightMat,
      this.headlightBeamMat,
      this.brakeMat,
    );

    const addPart = (
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      x: number,
      y: number,
      z: number,
      rx = 0,
      ry = 0,
      rz = 0,
      castShadow = true,
      parent: THREE.Object3D = this.bodyPivot,
    ) => {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      mesh.rotation.set(rx, ry, rz);
      if (castShadow) {
        this.shadowMeshes.push(mesh);
        mesh.castShadow = castShadows;
      }
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };

    const addBox = (
      w: number,
      h: number,
      d: number,
      mat: THREE.Material,
      x: number,
      y: number,
      z: number,
      rx = 0,
      ry = 0,
      rz = 0,
      castShadow = true,
      parent: THREE.Object3D = this.bodyPivot,
    ) => {
      const mesh = addPart(SHARED_UNIT_BOX, mat, x, y, z, rx, ry, rz, castShadow, parent);
      mesh.scale.set(w, h, d);
      return mesh;
    };

    // Contact shadow
    const shMat = new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    });
    this.disposables.push(shMat);
    this.contactShadow = new THREE.Mesh(shGeo, shMat);
    this.contactShadow.rotation.x = -Math.PI / 2;
    this.contactShadow.position.y = 0.03;
    this.root.add(this.contactShadow);

    this.steeringWheelSpin = new THREE.Group();

    if (this.isMotorcycle) {
      const isChopper = type === 'chopper';
      const isScooter = type === 'scooter';
      const frontZ = s.wheelBase * 0.5;
      const rearZ = -s.wheelBase * 0.5;

      if (isScooter) {
        // Step-through Scooter Chassis, Floorboard, Leg Shield, Saddle & Strapped Rear Lemonade Box
        const creamMat = new THREE.MeshStandardMaterial({
          color: 0xfef9c3,
          roughness: 0.38,
          metalness: 0.15,
        });
        const strapMat = new THREE.MeshStandardMaterial({
          color: 0x0f172a,
          roughness: 0.85,
          metalness: 0.1,
        });
        const lemonBoxMat = new THREE.MeshStandardMaterial({
          color: 0xfacc15,
          roughness: 0.48,
          metalness: 0.08,
        });
        const latchRedMat = new THREE.MeshStandardMaterial({
          color: 0xef4444,
          roughness: 0.35,
          metalness: 0.25,
        });
        const signCanvas = document.createElement('canvas');
        signCanvas.width = 256;
        signCanvas.height = 160;
        const sCtx = signCanvas.getContext('2d');
        if (sCtx) {
          sCtx.fillStyle = '#fef08a';
          sCtx.fillRect(0, 0, 256, 160);
          sCtx.strokeStyle = '#ca8a04';
          sCtx.lineWidth = 8;
          sCtx.strokeRect(6, 6, 244, 148);
          sCtx.fillStyle = '#eab308';
          sCtx.beginPath();
          sCtx.ellipse(42, 80, 18, 13, -0.25, 0, Math.PI * 2);
          sCtx.fill();
          sCtx.fillStyle = '#15803d';
          sCtx.beginPath();
          sCtx.ellipse(54, 65, 8, 4, -0.5, 0, Math.PI * 2);
          sCtx.fill();
          sCtx.fillStyle = '#854d0e';
          sCtx.font = 'bold 28px system-ui, sans-serif';
          sCtx.textAlign = 'center';
          sCtx.fillText('LEMONADE', 148, 72);
          sCtx.fillStyle = '#15803d';
          sCtx.font = 'bold 26px system-ui, sans-serif';
          sCtx.fillText('ICE COLD · $5', 148, 114);
        }
        const boxSignTex = new THREE.CanvasTexture(signCanvas);
        boxSignTex.colorSpace = THREE.SRGBColorSpace;
        const boxSignMat = new THREE.MeshStandardMaterial({
          map: boxSignTex,
          roughness: 0.45,
        });
        const boxSignGeo = new THREE.PlaneGeometry(0.38, 0.25);
        this.disposables.push(
          creamMat,
          strapMat,
          lemonBoxMat,
          latchRedMat,
          boxSignTex,
          boxSignMat,
          boxSignGeo,
        );

        // Floorboard, lower frame & center stand
        addBox(0.34, 0.06, 0.56, darkTrimMat, 0, 0.26, 0.08, 0, 0, 0, true);
        addBox(0.38, 0.09, 0.62, creamMat, 0, 0.22, 0.08, 0, 0, 0, true);
        addBox(0.14, 0.16, 0.42, darkTrimMat, 0, 0.32, -0.32, 0, 0, 0, true);
        addPart(SHARED_BIKE_EXHAUST_GEO, chromeMat, -0.15, 0.26, -0.34, -0.05, 0, 0, true).scale.set(0.82, 0.82, 0.68);
        addBox(0.03, 0.2, 0.03, darkTrimMat, 0.15, 0.14, -0.06, 0.15, 0, -0.4, false);

        // Rear bulbous scooter bodywork + front leg shield apron + fender + taillight
        addBox(0.36, 0.32, 0.66, paintMat, 0, 0.48, -0.34, 0.04, 0, 0, true);
        addBox(0.38, 0.07, 0.62, creamMat, 0, 0.42, -0.34, 0.04, 0, 0, false);
        addBox(0.36, 0.54, 0.12, paintMat, 0, 0.55, 0.42, -0.22, 0, 0, true);
        addBox(0.28, 0.48, 0.04, creamMat, 0, 0.53, 0.35, -0.22, 0, 0, false);
        addBox(0.16, 0.06, 0.04, this.brakeMat, 0, 0.58, -0.7, 0, 0, 0, false);

        // Cushioned scooter bench seat
        addBox(0.29, 0.09, 0.54, seatMat, 0, 0.68, -0.14, -0.02, 0, 0, true);
        this.driverSeat.position.set(0, 0.61, -0.04);
        this.passengerSeat.position.set(0, 0.65, -0.32);

        // Rear luggage rack + Lemonade Delivery Box STRAPPED to the back of the scooter
        const boxZ = -0.58;
        addBox(0.38, 0.035, 0.42, chromeMat, 0, 0.72, boxZ, 0, 0, 0, true);
        for (const sx of [-1, 1]) {
          addBox(0.03, 0.18, 0.03, chromeMat, sx * 0.16, 0.63, boxZ - 0.14, -0.22, 0, 0, false);
          addBox(0.03, 0.18, 0.03, chromeMat, sx * 0.16, 0.63, boxZ + 0.12, 0.18, 0, 0, false);
        }

        // Insulated Yellow Lemonade Box & Cream Lid
        addBox(0.46, 0.36, 0.44, lemonBoxMat, 0, 0.92, boxZ, 0, 0, 0, true);
        addBox(0.49, 0.06, 0.47, creamMat, 0, 1.12, boxZ, 0, 0, 0, true);
        addBox(0.08, 0.06, 0.035, latchRedMat, 0, 1.07, boxZ - 0.23, 0, 0, 0, false);

        // Side & Rear Painted "LEMONADE · ICE COLD $5" Signs
        const rightSign = new THREE.Mesh(boxSignGeo, boxSignMat);
        rightSign.rotation.y = Math.PI * 0.5;
        rightSign.position.set(0.234, 0.92, boxZ);
        this.bodyPivot.add(rightSign);

        const leftSign = new THREE.Mesh(boxSignGeo, boxSignMat);
        leftSign.rotation.y = -Math.PI * 0.5;
        leftSign.position.set(-0.234, 0.92, boxZ);
        this.bodyPivot.add(leftSign);

        const backSign = new THREE.Mesh(boxSignGeo, boxSignMat);
        backSign.rotation.y = Math.PI;
        backSign.position.set(0, 0.92, boxZ - 0.224);
        this.bodyPivot.add(backSign);

        // Two dark nylon ratchet straps wrapped over the top & sides down to the rack, with chrome buckles!
        for (const sz of [boxZ - 0.13, boxZ + 0.13]) {
          addBox(0.51, 0.025, 0.04, strapMat, 0, 1.155, sz, 0, 0, 0, false);
          for (const sx of [-1, 1]) {
            addBox(0.025, 0.44, 0.04, strapMat, sx * 0.248, 0.935, sz, 0, 0, 0, false);
            addBox(0.036, 0.05, 0.055, chromeMat, sx * 0.252, 0.84, sz, 0, 0, 0, false);
          }
        }
      } else {
        // 1. Frame, Engine Block, Swingarm, Exhaust & Kickstand
        addBox(0.16, 0.14, s.wheelBase * 0.68, darkTrimMat, 0, 0.52, 0.02, 0.1, 0, 0, true);
        addBox(0.14, 0.26, 0.1, darkTrimMat, 0, 0.58, 0.36, -0.35, 0, 0, true);
        addBox(0.28, 0.24, 0.34, darkTrimMat, 0, 0.42, 0.12, 0, 0, 0, true);
        addBox(0.32, 0.14, 0.24, chromeMat, 0, 0.38, 0.12, 0, 0, 0, false);

        if (isChopper) {
          // V-Twin angled chrome cylinders
          addPart(SHARED_BIKE_ENGINE_CYL_GEO, chromeMat, 0, 0.54, 0.2, 0.36, 0, 0, true);
          addPart(SHARED_BIKE_ENGINE_CYL_GEO, chromeMat, 0, 0.54, 0.06, -0.36, 0, 0, true);
          // Long twin chrome shotgun pipes
          for (const sx of [-1, 1]) {
            addPart(SHARED_BIKE_EXHAUST_GEO, chromeMat, sx * 0.15, 0.28, -0.26, 0.02, 0, 0, true).scale.set(0.95, 0.95, 1.35);
            // Forward cruiser footpegs
            addBox(0.12, 0.03, 0.05, chromeMat, sx * 0.22, 0.25, 0.36, 0, 0, 0, false);
          }
        } else {
          // Sportbike underbelly fairing + upswept GP exhaust + rearset footpegs
          addBox(0.28, 0.18, 0.56, darkTrimMat, 0, 0.29, 0.18, 0.08, 0, 0, true);
          addPart(SHARED_BIKE_EXHAUST_GEO, chromeMat, -0.15, 0.43, -0.44, -0.32, -0.06, 0, true).scale.set(1.05, 1.05, 0.78);
          for (const sx of [-1, 1]) {
            addBox(0.1, 0.028, 0.045, chromeMat, sx * 0.2, 0.28, -0.06, 0, 0, 0, false);
          }
        }

        // Rear swingarm & shocks
        for (const sx of [-1, 1]) {
          addBox(0.045, 0.06, s.wheelBase * 0.44, darkTrimMat, sx * 0.11, 0.34, rearZ + s.wheelBase * 0.22, -0.05, 0, 0, true);
          addBox(0.036, 0.26, 0.036, chromeMat, sx * 0.1, 0.48, rearZ + 0.22, 0.36, 0, 0, false);
        }

        // Left kickstand strut
        addBox(0.03, 0.26, 0.03, darkTrimMat, 0.14, 0.17, -0.06, 0.15, 0, -0.45, false);

        // 2. Fuel Tank, Saddle, Fairing / Tail & Brake Taillight
        const tank = addPart(
          SHARED_BIKE_TANK_GEO,
          paintMat,
          0,
          isChopper ? 0.8 : 0.82,
          isChopper ? 0.18 : 0.22,
          isChopper ? -0.14 : -0.06,
          0,
          0,
          true,
        );
        tank.scale.set(isChopper ? 1.05 : 0.96, isChopper ? 0.86 : 0.82, isChopper ? 1.05 : 1.1);
        addBox(0.055, 0.025, 0.055, chromeMat, 0, isChopper ? 0.91 : 0.93, isChopper ? 0.2 : 0.24, 0, 0, 0, false);

        if (isChopper) {
          // Low cruiser saddle + sissy bar + rear fender
          addBox(0.28, 0.09, 0.42, seatMat, 0, 0.65, -0.16, -0.06, 0, 0, true);
          addBox(0.24, 0.12, 0.46, paintMat, 0, 0.62, rearZ + 0.12, 0.34, 0, 0, true);
          addBox(0.18, 0.32, 0.035, chromeMat, 0, 0.84, -0.56, -0.22, 0, 0, true);
          addBox(0.12, 0.06, 0.05, this.brakeMat, 0, 0.6, rearZ - 0.14, 0, 0, 0, false);
          this.driverSeat.position.set(0, 0.59, -0.16);
          this.passengerSeat.position.set(0, 0.65, -0.46);
        } else {
          // Sportbike stepped saddle + pillion + upswept tail cowl
          addBox(0.25, 0.085, 0.4, seatMat, 0, 0.72, -0.14, 0.02, 0, 0, true);
          addBox(0.22, 0.12, 0.56, paintMat, 0, 0.78, -0.58, 0.22, 0, 0, true);
          addBox(0.19, 0.075, 0.26, seatMat, 0, 0.82, -0.46, 0.14, 0, 0, true);
          addBox(0.14, 0.05, 0.04, this.brakeMat, 0, 0.84, -0.87, 0.2, 0, 0, false);
          this.driverSeat.position.set(0, 0.64, -0.14);
          this.passengerSeat.position.set(0, 0.72, -0.46);
        }
      }
      this.bodyPivot.add(this.driverSeat);
      this.bodyPivot.add(this.passengerSeat);
      this.rearPassengerSeat.position.copy(this.passengerSeat.position);
      this.bodyPivot.add(this.rearPassengerSeat);
      this.rearPassengerSeat2.position.copy(this.passengerSeat.position);
      this.bodyPivot.add(this.rearPassengerSeat2);

      // 3. Steerable Front Fork (tilted steering head -> coaxial steer pivot -> fork legs, fender, bars & front wheel)
      const forkHeadY = isScooter ? 0.74 : isChopper ? 0.84 : 0.76;
      const forkHeadZ = isScooter ? 0.44 : isChopper ? 0.46 : 0.48;
      const dyAxle = s.wheelRadius - forkHeadY;
      const dzAxle = frontZ - forkHeadZ;
      const forkLen = Math.hypot(dyAxle, dzAxle);
      const rakeAngle = -Math.atan2(dzAxle, -dyAxle);

      const forkHeadTiltGroup = new THREE.Group();
      forkHeadTiltGroup.position.set(0, forkHeadY, forkHeadZ);
      forkHeadTiltGroup.rotation.x = rakeAngle;
      this.bodyPivot.add(forkHeadTiltGroup);

      const forkPivot = new THREE.Group();
      forkHeadTiltGroup.add(forkPivot);
      this.bikeForkSteerPivot = forkPivot;

      // Triple tree clamp + twin fork tubes aligned along the steering axis
      addBox(0.26, 0.045, 0.09, chromeMat, 0, 0, 0, 0, 0, 0, false, forkPivot);
      for (const sx of [-1, 1]) {
        const tube = addPart(
          SHARED_BIKE_FORK_TUBE_GEO,
          chromeMat,
          sx * 0.11,
          -forkLen * 0.5,
          0,
          0,
          0,
          0,
          true,
          forkPivot,
        );
        tube.scale.set(1, forkLen / 0.48, 1);
      }

      // Front fender level above the front tire crown inside the steered fork
      const frontFenderMount = new THREE.Group();
      frontFenderMount.position.set(0, -forkLen, 0);
      frontFenderMount.rotation.x = -rakeAngle;
      forkPivot.add(frontFenderMount);
      addBox(
        0.18,
        0.04,
        0.36,
        paintMat,
        0,
        s.wheelRadius + 0.048,
        0.02,
        0.22,
        0,
        0,
        true,
        frontFenderMount,
      );

      // Handlebars, grips, gauges & headlight (counter-raked so controls sit level at zero steer)
      const forkTopMount = new THREE.Group();
      forkTopMount.rotation.x = -rakeAngle;
      forkPivot.add(forkTopMount);

      if (isScooter) {
        // Compact scooter handlebar cowl, chrome bar, retro round headlamp & speedometer
        addBox(0.24, 0.14, 0.16, paintMat, 0, 0.12, 0.04, 0.15, 0, 0, true, forkTopMount);
        addPart(SHARED_BIKE_HANDLEBAR_GEO, chromeMat, 0, 0.16, -0.02, 0, 0, 0, false, forkTopMount).scale.set(0.84, 1, 1);
        for (const sx of [-1, 1]) {
          addPart(SHARED_BIKE_GRIP_GEO, darkTrimMat, sx * 0.24, 0.16, -0.04, 0, sx * 0.15, 0, false, forkTopMount);
        }
        addPart(SHARED_BIKE_HEADLIGHT_GEO, chromeMat, 0, 0.12, 0.13, 0, 0, 0, false, forkTopMount);
        addBox(0.11, 0.11, 0.03, this.headlightMat, 0, 0.12, 0.175, 0, 0, 0, false, forkTopMount);
        addBox(0.09, 0.035, 0.08, dashGaugeMat, 0, 0.19, 0.02, -0.45, 0, 0, false, forkTopMount);
      } else if (isChopper) {
        // Tall risers + high swept cruiser bar + round chrome headlamp
        for (const sx of [-1, 1]) {
          addBox(0.03, 0.24, 0.03, chromeMat, sx * 0.08, 0.14, -0.05, -0.25, 0, 0, false, forkTopMount);
          addPart(SHARED_BIKE_GRIP_GEO, darkTrimMat, sx * 0.31, 0.26, -0.1, 0, sx * 0.22, 0, false, forkTopMount);
        }
        addPart(SHARED_BIKE_HANDLEBAR_GEO, chromeMat, 0, 0.26, -0.08, 0, 0, 0, false, forkTopMount).scale.set(1.12, 1, 1);
        addPart(SHARED_BIKE_HEADLIGHT_GEO, chromeMat, 0, 0.02, 0.12, 0, 0, 0, false, forkTopMount);
        addBox(0.11, 0.11, 0.03, this.headlightMat, 0, 0.02, 0.165, 0, 0, 0, false, forkTopMount);
        addBox(0.08, 0.04, 0.08, dashGaugeMat, 0, 0.14, 0.02, -0.5, 0, 0, false, forkTopMount);
      } else {
        // Sportbike clip-on bars, aerodynamic nose fairing, windscreen & digital dash
        addBox(0.32, 0.22, 0.34, paintMat, 0, 0.03, 0.1, 0.26, 0, 0, true, forkTopMount);
        addBox(0.26, 0.18, 0.03, glassMat, 0, 0.21, 0.12, -0.78, 0, 0, false, forkTopMount);
        addBox(0.16, 0.07, 0.03, dashGaugeMat, 0, 0.12, 0.03, -0.65, 0, 0, false, forkTopMount);
        addBox(0.22, 0.065, 0.035, this.headlightMat, 0, 0.02, 0.27, 0.22, 0, 0, false, forkTopMount);
        addPart(SHARED_BIKE_HANDLEBAR_GEO, darkTrimMat, 0, 0.09, -0.04, 0, 0, 0, false, forkTopMount).scale.set(0.92, 1, 1);
        for (const sx of [-1, 1]) {
          addPart(SHARED_BIKE_GRIP_GEO, darkTrimMat, sx * 0.27, 0.09, -0.05, 0, sx * 0.18, -sx * 0.1, false, forkTopMount);
        }
      }

      // Single central headlight beam cone (mounted on steering fork)
      this.headlightBeamGroup.visible = false;
      forkTopMount.add(this.headlightBeamGroup);
      const bikeCone = new THREE.Mesh(SHARED_BEAM_CONE_GEO, this.headlightBeamMat);
      bikeCone.position.set(0, 0.02, isChopper ? 0.18 : 0.28);
      bikeCone.rotation.x = 0.08;
      this.headlightBeamGroup.add(bikeCone);

      // 4. Two centered motorcycle wheels moving & leaning cleanly with the fork and swingarm
      const frontWheelCarrier = new THREE.Group();
      frontWheelCarrier.position.set(0, -forkLen, 0);
      forkPivot.add(frontWheelCarrier);
      const frontSpinGroup = new THREE.Group();
      const frontTire = new THREE.Mesh(wheelGeo, tireMat);
      frontTire.castShadow = castShadows;
      this.shadowMeshes.push(frontTire);
      frontSpinGroup.add(
        frontTire,
        new THREE.Mesh(rimGeo, chromeMat),
        new THREE.Mesh(hubGeo, darkTrimMat),
      );
      frontWheelCarrier.add(frontSpinGroup);
      this.wheelSpinMeshes.push(frontSpinGroup);
      this.wheelLocalOffsets.push([0, frontZ]);

      const rearWheelMount = new THREE.Group();
      rearWheelMount.position.set(0, s.wheelRadius, rearZ);
      this.bodyPivot.add(rearWheelMount);
      const rearSpinGroup = new THREE.Group();
      const rearTire = new THREE.Mesh(wheelGeo, tireMat);
      rearTire.castShadow = castShadows;
      this.shadowMeshes.push(rearTire);
      rearSpinGroup.add(
        rearTire,
        new THREE.Mesh(rimGeo, chromeMat),
        new THREE.Mesh(hubGeo, darkTrimMat),
      );
      rearWheelMount.add(rearSpinGroup);
      this.wheelSpinMeshes.push(rearSpinGroup);
      this.wheelLocalOffsets.push([0, rearZ]);
      return;
    }

    const isAmbulance = type === 'ambulance';
    const clearance = s.wheelRadius * 0.72;
    const lowerH = isAmbulance ? 0.68 : s.height * 0.42;
    const lowerY = clearance + lowerH * 0.5;
    const cabinLen = isAmbulance
      ? 1.48
      : type === 'suv'
        ? s.length * 0.66
        : type === 'sports'
          ? s.length * 0.46
          : s.length * 0.52;
    const cabinH = isAmbulance ? 0.72 : s.height * 0.44;
    const cabinY = clearance + lowerH + cabinH * 0.45;
    const cabinZ = isAmbulance ? s.length * 0.5 - 1.56 : type === 'sports' ? -0.22 : -0.1;
    this.cabinZ = cabinZ;
    const cabinFrontZ = cabinZ + cabinLen * 0.5;
    const cabinRearZ = cabinZ - cabinLen * 0.5;
    const doorLen = Math.min(1.12, cabinLen * (isAmbulance ? 0.76 : 0.58));
    const doorHingeZ = cabinFrontZ - 0.04;
    const doorRearZ = doorHingeZ - doorLen;

    // 1. Hollow Lower Chassis: Hood Block + Trunk Block (or Ambulance Box) + Cabin Floor Pan + Side Walls + Hinged Driver Door
    const hoodLen = Math.max(0.45, s.length * 0.5 - cabinFrontZ);
    addBox(s.width * 0.94, lowerH, hoodLen, paintMat, 0, lowerY, cabinFrontZ + hoodLen * 0.5);

    if (!isAmbulance) {
      const trunkLen = Math.max(0.45, cabinRearZ + s.length * 0.5);
      addBox(s.width * 0.94, lowerH, trunkLen, paintMat, 0, lowerY, -s.length * 0.5 + trunkLen * 0.5);
    }

    // Cabin carpeted floor pan + rocker sills
    addBox(s.width * 0.88, 0.09, cabinLen + 0.06, interiorTrimMat, 0, clearance + 0.045, cabinZ, 0, 0, 0, false);
    for (const sx of [-1, 1]) {
      addBox(0.11, 0.14, s.length * 0.56, darkTrimMat, sx * (s.width * 0.44), clearance + 0.07, cabinZ);
    }

    // Right side body door wall (-X passenger side)
    addBox(0.1, lowerH, cabinLen + 0.04, paintMat, -s.width * 0.42, lowerY, cabinZ);
    // Passenger side interior door trim card & armrest
    addBox(0.035, lowerH * 0.72, cabinLen * 0.88, interiorTrimMat, -s.width * 0.365, lowerY + 0.02, cabinZ, 0, 0, 0, false);
    addBox(0.07, 0.055, cabinLen * 0.48, seatMat, -s.width * 0.34, lowerY + 0.03, cabinZ, 0, 0, 0, false);

    // Left rear quarter / rear door panel behind the hinged driver door (+X)
    const leftRearLen = Math.max(0.06, doorRearZ - cabinRearZ);
    if (leftRearLen > 0.08) {
      addBox(0.1, lowerH, leftRearLen, paintMat, s.width * 0.42, lowerY, cabinRearZ + leftRearLen * 0.5);
      addBox(
        0.035,
        lowerH * 0.72,
        Math.max(0.04, leftRearLen - 0.08),
        interiorTrimMat,
        s.width * 0.365,
        lowerY + 0.02,
        cabinRearZ + leftRearLen * 0.5,
        0,
        0,
        0,
        false,
      );
    }

    // Hinged Left Driver Door (+X side, pivots outward around front A-pillar seam)
    this.driverDoorPivot.position.set(s.width * 0.43, lowerY, doorHingeZ);
    this.bodyPivot.add(this.driverDoorPivot);

    addBox(0.08, lowerH, doorLen, paintMat, 0, 0, -doorLen * 0.5, 0, 0, 0, true, this.driverDoorPivot);
    addBox(0.035, lowerH * 0.74, doorLen * 0.88, interiorTrimMat, -0.045, 0.01, -doorLen * 0.5, 0, 0, 0, false, this.driverDoorPivot);
    addBox(0.06, 0.055, doorLen * 0.55, seatMat, -0.068, 0.02, -doorLen * 0.46, 0, 0, 0, false, this.driverDoorPivot);
    addBox(0.035, 0.032, 0.14, chromeMat, 0.048, lowerH * 0.28, -doorLen * 0.8, 0, 0, 0, false, this.driverDoorPivot);
    addBox(0.03, 0.028, 0.1, chromeMat, -0.068, lowerH * 0.24, -doorLen * 0.74, 0, 0, 0, false, this.driverDoorPivot);
    addBox(0.022, cabinH * 0.82, doorLen * 0.86, glassMat, -0.02, lowerH * 0.5 + cabinH * 0.41, -doorLen * 0.52, 0, 0, 0, false, this.driverDoorPivot);
    addBox(0.045, cabinH * 0.86, 0.055, darkTrimMat, -0.02, lowerH * 0.5 + cabinH * 0.43, -doorLen + 0.03, 0, 0, 0, true, this.driverDoorPivot);
    addBox(0.045, 0.045, doorLen * 0.92, darkTrimMat, -0.02, lowerH * 0.5 + cabinH * 0.86, -doorLen * 0.5, 0, 0, 0, true, this.driverDoorPivot);

    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addPart(
          wellGeo,
          darkTrimMat,
          sx * (s.trackWidth * 0.46),
          s.wheelRadius + 0.03,
          sz * (s.wheelBase * 0.5),
          0,
          0,
          Math.PI * 0.5,
          false,
        );
      }
    }

    // Police white doors contrast panels
    if (type === 'police') {
      const whiteDoorMat = lowShader ? SHARED_WHITE_DOOR_MAT_LOW : SHARED_WHITE_DOOR_MAT_HIGH;
      addBox(0.02, lowerH * 0.86, doorLen * 0.96, whiteDoorMat, 0.042, 0, -doorLen * 0.5, 0, 0, 0, true, this.driverDoorPivot);
      if (leftRearLen > 0.14) {
        addBox(0.02, lowerH * 0.86, leftRearLen * 0.85, whiteDoorMat, s.width * 0.472, lowerY, cabinRearZ + leftRearLen * 0.5);
      }
      addBox(0.02, lowerH * 0.86, cabinLen * 0.84, whiteDoorMat, -s.width * 0.472, lowerY, cabinZ);
    }

    // 2. Open Cabin Greenhouse: Windshield, Rear Window, Side Windows, Roof, Headliner & Mirror
    addBox(s.width * 0.78, cabinH * 0.95, 0.025, glassMat, 0, cabinY, cabinFrontZ - 0.1, -0.25, 0, 0, false);
    if (!isAmbulance) {
      addBox(s.width * 0.78, cabinH * 0.95, 0.025, glassMat, 0, cabinY, cabinRearZ + 0.09, 0.2, 0, 0, false);
    }
    addBox(0.022, cabinH * 0.84, cabinLen * 0.78, glassMat, -s.width * 0.4, cabinY - 0.02, cabinZ, 0, 0, 0, false);
    if (!isAmbulance && leftRearLen > 0.18) {
      addBox(0.022, cabinH * 0.82, Math.max(0.1, leftRearLen - 0.12), glassMat, s.width * 0.4, cabinY - 0.02, cabinRearZ + leftRearLen * 0.5, 0, 0, 0, false);
    }

    // Roof panel (painted outer) + dark interior headliner underneath
    addBox(s.width * 0.8, 0.06, cabinLen * 0.86, type === 'police' ? chromeMat : paintMat, 0, cabinY + cabinH * 0.5, cabinZ);
    addBox(s.width * 0.74, 0.025, cabinLen * 0.8, interiorTrimMat, 0, cabinY + cabinH * 0.5 - 0.036, cabinZ, 0, 0, 0, false);
    addBox(0.22, 0.055, 0.03, darkTrimMat, 0, cabinY + cabinH * 0.32, cabinFrontZ - 0.16, 0.1, 0, 0, false);

    // A/B/C pillars
    for (const sx of [-1, 1]) {
      addBox(0.075, cabinH, 0.085, darkTrimMat, sx * (s.width * 0.39), cabinY, cabinZ + cabinLen * 0.44, -0.25);
      addBox(0.075, cabinH, 0.085, darkTrimMat, sx * (s.width * 0.39), cabinY, cabinZ - cabinLen * 0.44, 0.2);
    }

    // 3. Front & Rear Bumpers, Grille & Dual Exhausts
    addBox(s.width * 0.98, 0.22, 0.16, darkTrimMat, 0, clearance + 0.11, s.length * 0.5 + 0.03);
    addBox(s.width * 0.98, 0.22, 0.16, darkTrimMat, 0, clearance + 0.13, -s.length * 0.5 - 0.03);
    addBox(s.width * 0.52, 0.17, 0.06, chromeMat, 0, lowerY - 0.04, s.length * 0.5 + 0.01);
    for (const sx of [-1, 1]) {
      addPart(SHARED_EXHAUST_GEO, chromeMat, sx * (s.width * 0.28), clearance + 0.06, -s.length * 0.5 - 0.08, Math.PI * 0.5);
    }

    // 4. Headlights, Taillights & Forward Headlight Cones
    this.headlightBeamGroup.visible = false;
    this.bodyPivot.add(this.headlightBeamGroup);

    for (const sx of [-1, 1]) {
      addBox(0.3, 0.12, 0.06, this.headlightMat, sx * (s.width * 0.32), lowerY + 0.05, s.length * 0.5 + 0.01, 0, 0, 0, false);
      const cone = new THREE.Mesh(SHARED_BEAM_CONE_GEO, this.headlightBeamMat);
      cone.position.set(sx * (s.width * 0.32), lowerY + 0.04, s.length * 0.5 + 0.04);
      cone.rotation.x = 0.09;
      this.headlightBeamGroup.add(cone);
      addBox(0.34, 0.13, 0.06, this.brakeMat, sx * (s.width * 0.31), lowerY + 0.07, -s.length * 0.5 - 0.01, 0, 0, 0, false);
      if (sx === 1) {
        addBox(0.16, 0.09, 0.12, paintMat, 0.06, lowerH * 0.5 + 0.04, -0.16, 0, 0, 0, true, this.driverDoorPivot);
      } else {
        addBox(0.16, 0.09, 0.12, paintMat, -s.width * 0.46, cabinY - 0.08, cabinZ + cabinLen * 0.26);
      }
    }

    // 5. Type-specific trim: spoiler, hood scoop, taxi sign, police lightbar, or ambulance medical module
    if (type === 'sports') {
      addBox(s.width * 0.86, 0.05, 0.26, darkTrimMat, 0, clearance + lowerH + 0.2, -s.length * 0.44, -0.1);
      for (const sx of [-1, 1]) {
        addBox(0.06, 0.18, 0.1, darkTrimMat, sx * (s.width * 0.26), clearance + lowerH + 0.1, -s.length * 0.44);
      }
    } else if (type === 'muscle') {
      addBox(0.56, 0.12, 0.85, darkTrimMat, 0, clearance + lowerH + 0.04, s.length * 0.22);
    } else if (type === 'taxi') {
      addBox(0.54, 0.16, 0.24, SHARED_TAXI_SIGN_MAT, 0, cabinY + cabinH * 0.5 + 0.11, cabinZ + 0.1);
    } else if (type === 'police') {
      this.policeRedMat = new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xef4444,
        emissiveIntensity: 0.2,
      });
      this.policeBlueMat = new THREE.MeshStandardMaterial({
        color: 0x3b82f6,
        emissive: 0x3b82f6,
        emissiveIntensity: 0.2,
      });
      this.disposables.push(this.policeRedMat, this.policeBlueMat);
      addBox(0.46, 0.11, 0.22, this.policeRedMat, 0.25, cabinY + cabinH * 0.5 + 0.09, cabinZ);
      addBox(0.46, 0.11, 0.22, this.policeBlueMat, -0.25, cabinY + cabinH * 0.5 + 0.09, cabinZ);
      addBox(s.width * 0.5, 0.32, 0.14, darkTrimMat, 0, lowerY, s.length * 0.5 + 0.1);
    } else if (isAmbulance) {
      const emsRedMat = new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        roughness: 0.38,
        metalness: 0.15,
      });
      const emsCabinetMat = new THREE.MeshStandardMaterial({
        color: 0x0d9488,
        roughness: 0.48,
      });
      const emsBayLightMat = new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        emissive: 0xe0f2fe,
        emissiveIntensity: 1.4,
      });
      this.policeRedMat = new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xef4444,
        emissiveIntensity: 0.25,
      });
      this.policeBlueMat = new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        emissive: 0xffffff,
        emissiveIntensity: 0.25,
      });
      this.disposables.push(
        emsRedMat,
        emsCabinetMat,
        emsBayLightMat,
        this.policeRedMat,
        this.policeBlueMat,
      );

      // Rear EMS Medical Patient Box Module (hollow inside with cabinets, roof lights & double rear doors)
      const boxFrontZ = cabinRearZ + 0.04;
      const boxRearZ = -s.length * 0.5 + 0.04;
      const boxLen = boxFrontZ - boxRearZ;
      const boxCenterZ = (boxFrontZ + boxRearZ) * 0.5;
      const boxW = s.width * 0.97;
      const boxH = 1.66;
      const boxFloorY = clearance + 0.06;
      const boxMidY = boxFloorY + boxH * 0.5;
      const boxTopY = boxFloorY + boxH;

      // Floor pan + roof + front bulkhead + left/right side walls
      addBox(boxW, 0.1, boxLen, interiorTrimMat, 0, boxFloorY, boxCenterZ);
      addBox(boxW, 0.1, boxLen, paintMat, 0, boxTopY, boxCenterZ);
      addBox(boxW * 0.86, 0.05, boxLen * 0.84, emsBayLightMat, 0, boxTopY - 0.06, boxCenterZ, 0, 0, 0, false);
      addBox(boxW, boxH, 0.1, paintMat, 0, boxMidY, boxFrontZ - 0.05);
      for (const sx of [-1, 1]) {
        addBox(0.11, boxH, boxLen, paintMat, sx * (boxW * 0.5 - 0.05), boxMidY, boxCenterZ);
        // Bright red EMS stripe + 3D Red Cross on each side
        addBox(0.03, 0.22, boxLen * 0.96, emsRedMat, sx * (boxW * 0.5 + 0.015), boxFloorY + 0.52, boxCenterZ, 0, 0, 0, false);
        addBox(0.03, 0.54, 0.18, emsRedMat, sx * (boxW * 0.5 + 0.02), boxMidY + 0.16, boxCenterZ, 0, 0, 0, false);
        addBox(0.03, 0.18, 0.54, emsRedMat, sx * (boxW * 0.5 + 0.02), boxMidY + 0.16, boxCenterZ, 0, 0, 0, false);
      }
      // Interior medical supply cabinet along left inner wall
      addBox(0.36, 1.05, boxLen * 0.72, emsCabinetMat, boxW * 0.5 - 0.28, boxFloorY + 0.58, boxCenterZ + 0.15, 0, 0, 0, false);

      // Hinged Double Rear Doors (hinge outward on left +X and right -X edges)
      const rearDoorW = boxW * 0.47;
      const rearDoorH = boxH - 0.12;
      this.rearLeftDoorPivot.position.set(boxW * 0.47, boxMidY, boxRearZ);
      this.rearRightDoorPivot.position.set(-boxW * 0.47, boxMidY, boxRearZ);
      this.bodyPivot.add(this.rearLeftDoorPivot, this.rearRightDoorPivot);

      // Left Rear Door (+X hinge -> extends toward -X)
      addBox(rearDoorW, rearDoorH, 0.08, paintMat, -rearDoorW * 0.5, 0, 0, 0, 0, 0, true, this.rearLeftDoorPivot);
      addBox(rearDoorW * 0.92, 0.2, 0.02, emsRedMat, -rearDoorW * 0.5, -rearDoorH * 0.18, -0.045, 0, 0, 0, false, this.rearLeftDoorPivot);
      addBox(rearDoorW * 0.52, 0.42, 0.02, glassMat, -rearDoorW * 0.5, rearDoorH * 0.22, -0.04, 0, 0, 0, false, this.rearLeftDoorPivot);
      addBox(0.06, 0.18, 0.04, chromeMat, -rearDoorW + 0.1, -0.05, -0.05, 0, 0, 0, false, this.rearLeftDoorPivot);

      // Right Rear Door (-X hinge -> extends toward +X)
      addBox(rearDoorW, rearDoorH, 0.08, paintMat, rearDoorW * 0.5, 0, 0, 0, 0, 0, true, this.rearRightDoorPivot);
      addBox(rearDoorW * 0.92, 0.2, 0.02, emsRedMat, rearDoorW * 0.5, -rearDoorH * 0.18, -0.045, 0, 0, 0, false, this.rearRightDoorPivot);
      addBox(rearDoorW * 0.52, 0.42, 0.02, glassMat, rearDoorW * 0.5, rearDoorH * 0.22, -0.04, 0, 0, 0, false, this.rearRightDoorPivot);

      // Cab roof & rear box emergency flashing red/white beacons
      addBox(0.52, 0.14, 0.24, this.policeRedMat, 0.28, cabinY + cabinH * 0.5 + 0.1, cabinZ);
      addBox(0.52, 0.14, 0.24, this.policeBlueMat, -0.28, cabinY + cabinH * 0.5 + 0.1, cabinZ);
      addBox(0.32, 0.14, 0.14, this.policeRedMat, 0.65, boxTopY + 0.08, boxFrontZ - 0.18, 0, 0, 0, false);
      addBox(0.32, 0.14, 0.14, this.policeBlueMat, -0.65, boxTopY + 0.08, boxFrontZ - 0.18, 0, 0, 0, false);
      addBox(0.28, 0.14, 0.12, this.policeRedMat, 0.68, boxTopY + 0.08, boxRearZ + 0.14, 0, 0, 0, false);
      addBox(0.28, 0.14, 0.12, this.policeBlueMat, -0.68, boxTopY + 0.08, boxRearZ + 0.14, 0, 0, 0, false);

      // Patient stretcher mount inside rear bay
      this.patientSeat.position.set(-0.1, boxFloorY + 0.14, boxCenterZ + 0.05);
      this.bodyPivot.add(this.patientSeat);
    }

    // 6. Detailed Car Interior: Dashboard, Gauge Cluster, Infotainment Screen, Center Console, Seats & Steering Wheel
    const dashZ = cabinFrontZ - 0.22;
    const dashY = clearance + lowerH * 0.86;
    addBox(s.width * 0.74, 0.16, 0.34, interiorTrimMat, 0, dashY, dashZ, 0, 0, 0, false);
    addBox(0.38, 0.12, 0.18, darkTrimMat, 0.4, dashY + 0.1, dashZ + 0.02, 0, 0, 0, false);
    addBox(0.3, 0.08, 0.03, dashGaugeMat, 0.4, dashY + 0.095, dashZ - 0.06, -0.12, 0, 0, false);
    addBox(0.24, 0.13, 0.03, dashGaugeMat, 0, dashY + 0.05, dashZ - 0.15, -0.18, 0, 0, false);
    addBox(0.22, 0.04, 0.03, chromeMat, -0.4, dashY + 0.02, dashZ - 0.16, 0, 0, 0, false);

    // Center Console Tunnel + Armrest + Gear Shifter
    const consoleLen = Math.min(1.1, cabinLen * 0.56);
    addBox(0.22, 0.22, consoleLen, interiorTrimMat, 0, clearance + 0.2, cabinZ + 0.14, 0, 0, 0, false);
    addPart(SHARED_SHIFTER_STALK_GEO, chromeMat, 0, clearance + 0.36, cabinZ + 0.42, -0.16, 0, 0, false);
    addPart(SHARED_SHIFTER_KNOB_GEO, darkTrimMat, 0, clearance + 0.43, cabinZ + 0.4, 0, 0, 0, false);

    // Sculpted Front Bucket Seats
    const seatZ = cabinZ + 0.12;
    const cushionY = clearance + 0.2;
    for (const sx of [1, -1]) {
      const seatX = sx * 0.4;
      addBox(0.44, 0.1, 0.46, seatMat, seatX, cushionY, seatZ + 0.04, 0, 0, 0, false);
      addBox(0.42, 0.48, 0.1, seatMat, seatX, cushionY + 0.27, seatZ - 0.18, -0.2, 0, 0, false);
      addBox(0.22, 0.15, 0.085, seatMat, seatX, cushionY + 0.58, seatZ - 0.24, -0.12, 0, 0, false);
    }

    // Rear Bench Seat
    if (!isAmbulance && type !== 'sports' && cabinLen > 1.8) {
      const rearZ = cabinZ - 0.62;
      addBox(s.width * 0.72, 0.11, 0.42, seatMat, 0, cushionY + 0.01, rearZ, 0, 0, 0, false);
      addBox(s.width * 0.72, 0.44, 0.1, seatMat, 0, cushionY + 0.26, rearZ - 0.18, -0.16, 0, 0, false);
      for (const sx of [-0.36, 0.36]) {
        addBox(0.2, 0.13, 0.08, seatMat, sx, cushionY + 0.54, rearZ - 0.22, -0.1, 0, 0, false);
      }
    }

    // Driver seat, Passenger seat, Rear seat & Steering wheel inside cabin
    this.driverSeat.position.set(0.4, clearance + 0.12, cabinZ + 0.15);
    this.bodyPivot.add(this.driverSeat);
    this.passengerSeat.position.set(-0.4, clearance + 0.12, cabinZ + 0.15);
    this.bodyPivot.add(this.passengerSeat);
    this.rearPassengerSeat.position.set(-0.36, clearance + 0.12, cabinZ - 0.62);
    this.bodyPivot.add(this.rearPassengerSeat);
    this.rearPassengerSeat2.position.set(0.36, clearance + 0.12, cabinZ - 0.62);
    this.bodyPivot.add(this.rearPassengerSeat2);

    const wheelY = Math.min(dashY + 0.035, clearance + 0.6);
    const wheelZ = Math.min(dashZ - 0.2, cabinZ + 0.6);

    const colEndY = dashY - 0.06;
    const colEndZ = dashZ;
    const colDy = colEndY - wheelY;
    const colDz = colEndZ - wheelZ;
    const colLen = Math.hypot(colDy, colDz);
    const colShaft = new THREE.Mesh(SHARED_STEER_COLUMN_SHAFT_GEO, darkTrimMat);
    colShaft.position.set(0.4, (wheelY + colEndY) * 0.5, (wheelZ + colEndZ) * 0.5);
    colShaft.rotation.x = Math.PI * 0.5 - Math.atan2(colDy, colDz);
    colShaft.scale.set(1, colLen, 1);
    this.bodyPivot.add(colShaft);

    const steerColumn = new THREE.Group();
    steerColumn.position.set(0.4, wheelY, wheelZ);
    steerColumn.rotation.x = -Math.PI * 0.34;
    this.bodyPivot.add(steerColumn);

    this.steeringWheelSpin = new THREE.Group();
    steerColumn.add(this.steeringWheelSpin);

    const steerRim = new THREE.Mesh(SHARED_STEER_RIM_GEO, darkTrimMat);
    const steerHub = new THREE.Mesh(SHARED_STEER_HUB_GEO, chromeMat);
    const steerSpoke = new THREE.Mesh(SHARED_STEER_SPOKE_GEO, darkTrimMat);
    const steerSpokeBottom = new THREE.Mesh(SHARED_STEER_SPOKE_BOTTOM_GEO, darkTrimMat);
    steerSpokeBottom.position.set(0, 0, -0.0725);
    this.steeringWheelSpin.add(steerRim, steerHub, steerSpoke, steerSpokeBottom);

    // 7. Four articulated suspension wheels (FL, FR, RL, RR)
    const wheelPositions: [number, number, boolean][] = [
      [s.trackWidth * 0.48, s.wheelBase * 0.5, true], // FL
      [-s.trackWidth * 0.48, s.wheelBase * 0.5, true], // FR
      [s.trackWidth * 0.48, -s.wheelBase * 0.5, false], // RL
      [-s.trackWidth * 0.48, -s.wheelBase * 0.5, false], // RR
    ];

    for (const [wx, wz, isFront] of wheelPositions) {
      const steerPivot = new THREE.Group();
      steerPivot.position.set(wx, s.wheelRadius, wz);
      this.root.add(steerPivot);

      const spinGroup = new THREE.Group();
      const tire = new THREE.Mesh(wheelGeo, tireMat);
      tire.castShadow = castShadows;
      this.shadowMeshes.push(tire);
      const rim = new THREE.Mesh(rimGeo, chromeMat);
      const spoke = new THREE.Mesh(hubGeo, darkTrimMat);
      spinGroup.add(tire, rim, spoke);
      steerPivot.add(spinGroup);

      if (isFront) this.wheelSteerPivots.push(steerPivot);
      this.wheelSpinMeshes.push(spinGroup);
      this.wheelAllPivots.push(steerPivot);
      this.wheelLocalOffsets.push([wx, wz]);
    }
  }

  public setCastShadow(enabled: boolean): void {
    for (let i = 0; i < this.shadowMeshes.length; i++) {
      this.shadowMeshes[i].castShadow = enabled;
    }
  }

  public hasRearSeats(): boolean {
    return !this.isMotorcycle && this.spec.type !== 'sports' && this.spec.type !== 'ambulance';
  }

  public setDriverDoorAngle(targetAngle: number): void {
    this.driverDoorTargetAngle = THREE.MathUtils.clamp(targetAngle, 0, 1.26);
  }

  public joltCabin(vyImpulse = -0.85, rollImpulse = 0): void {
    this.suspVelY += vyImpulse;
    this.roll += rollImpulse;
  }

  public setRearDoorsAngle(targetAngle: number): void {
    this.rearDoorTargetAngle = THREE.MathUtils.clamp(targetAngle, 0, 1.85);
  }

  public updateDoorAnimation(dt: number): void {
    if (
      Math.abs(this.driverDoorAngle - this.driverDoorTargetAngle) > 0.002
    ) {
      this.driverDoorAngle = THREE.MathUtils.damp(
        this.driverDoorAngle,
        this.driverDoorTargetAngle,
        17,
        dt,
      );
      if (Math.abs(this.driverDoorAngle - this.driverDoorTargetAngle) <= 0.004) {
        this.driverDoorAngle = this.driverDoorTargetAngle;
      }
      this.driverDoorPivot.rotation.y = -this.driverDoorAngle;
    }
    if (Math.abs(this.rearDoorAngle - this.rearDoorTargetAngle) > 0.002) {
      this.rearDoorAngle = THREE.MathUtils.damp(
        this.rearDoorAngle,
        this.rearDoorTargetAngle,
        12,
        dt,
      );
      if (Math.abs(this.rearDoorAngle - this.rearDoorTargetAngle) <= 0.004) {
        this.rearDoorAngle = this.rearDoorTargetAngle;
      }
      this.rearLeftDoorPivot.rotation.y = -this.rearDoorAngle;
      this.rearRightDoorPivot.rotation.y = this.rearDoorAngle;
    }
  }

  public syncCutsceneDrive(signedDistance: number, dt: number): void {
    this.root.position.copy(this.pos);
    this.root.rotation.y = this.yaw;
    this.wheelSpinAngle += signedDistance / Math.max(0.2, this.spec.wheelRadius);
    for (let i = 0; i < this.wheelSpinMeshes.length; i++) {
      this.wheelSpinMeshes[i].rotation.x = this.wheelSpinAngle;
    }
    this.updateDoorAnimation(dt);
  }

  public getDoorStandPosition(): THREE.Vector3 {
    const sideDist = this.isMotorcycle
      ? this.spec.width * 0.5 + 0.38
      : this.spec.width * 0.5 + 0.58;
    const fx = Math.sin(this.yaw);
    const fz = Math.cos(this.yaw);
    const rx = Math.cos(this.yaw);
    const rz = -Math.sin(this.yaw);
    const localZ = this.isMotorcycle ? -0.14 : this.cabinZ + 0.04;
    return new THREE.Vector3(
      this.pos.x + rx * sideDist + fx * localZ,
      this.pos.y,
      this.pos.z + rz * sideDist + fz * localZ,
    );
  }

  public setPoliceLights(active: boolean, elapsed: number): void {
    if (!this.policeRedMat || !this.policeBlueMat) return;
    if (!active) {
      this.policeRedMat.emissiveIntensity = 0.2;
      this.policeBlueMat.emissiveIntensity = 0.2;
      return;
    }
    const flash = Math.sin(elapsed * 18) > 0;
    this.policeRedMat.emissiveIntensity = flash ? 3.2 : 0.15;
    this.policeBlueMat.emissiveIntensity = flash ? 0.15 : 3.2;
  }

  public setNightLightFactor(factor: number): void {
    const f = THREE.MathUtils.clamp(factor, 0, 1);
    this.nightLightLevel = f;
    const active = this.driver !== null && !this.waterlogged;
    const headlightsOn = active && f > 0.15;
    this.headlightMat.emissiveIntensity = headlightsOn ? 0.8 + f * 2.2 : 0.15;
    this.headlightBeamGroup.visible = headlightsOn;
    this.headlightBeamMat.opacity = headlightsOn ? f * 0.14 : 0;
  }

  public getForwardSpeed(): number {
    const fx = Math.sin(this.yaw);
    const fz = Math.cos(this.yaw);
    return this.vel.x * fx + this.vel.z * fz;
  }

  public getSpeed(): number {
    return Math.hypot(this.vel.x, this.vel.z);
  }

  public getExitPosition(side: 1 | -1 = 1): THREE.Vector3 {
    const rx = Math.cos(this.yaw) * side * (this.spec.width * 0.5 + 0.72);
    const rz = -Math.sin(this.yaw) * side * (this.spec.width * 0.5 + 0.72);
    return new THREE.Vector3(this.pos.x + rx, this.pos.y, this.pos.z + rz);
  }

  public updatePhysics(
    dt: number,
    input: VehicleControlInput,
    world: WorldQuery,
    particles: ParticleSystem,
    roadGripMultiplier = 1,
  ): { hitStrength: number; splashed: boolean; bumpStrength: number } {
    const stepDt = Math.min(dt, 0.04);
    const s = this.spec;
    let hitStrength = 0;
    let splashed = false;
    let bumpStrength = 0;

    const fx = Math.sin(this.yaw);
    const fz = Math.cos(this.yaw);
    const rx = Math.cos(this.yaw);
    const rz = -Math.sin(this.yaw);

    let forwardSpeed = this.vel.x * fx + this.vel.z * fz;
    let lateralSpeed = this.vel.x * rx + this.vel.z * rz;

    // Speed-sensitive steering rack with progressive response
    const speedAbs0 = Math.abs(forwardSpeed);
    const steerResponse = 11 - Math.min(4.5, speedAbs0 * 0.1);
    this.currentSteer = THREE.MathUtils.damp(
      this.currentSteer,
      input.steer,
      steerResponse,
      stepDt,
    );

    const waterDepth = world.getWaterDepth(this.pos.x, this.pos.z);
    if (waterDepth > 0.85 && this.pos.y < world.waterLevel + 0.15) {
      if (!this.waterlogged && this.getSpeed() > 3) {
        splashed = true;
        particles.spawnSplash(this.pos, 2.2);
      }
      this.waterlogged = true;
    }

    const effectiveThrottle = this.waterlogged ? 0 : input.throttle;

    // 1. Sample wheel ground elevations BEFORE integration to detect curb climbs
    const numWheels = this.wheelLocalOffsets.length;
    let sumGround = 0;
    let gFL = 0;
    let gFR = 0;
    let gRL = 0;
    let gRR = 0;
    let curbYawKick = 0;
    let curbRollKick = 0;
    let curbPitchKick = 0;
    let curbSpeedScrub = 0;

    for (let wi = 0; wi < numWheels; wi++) {
      const [lx, lz] = this.wheelLocalOffsets[wi];
      // Note: local +X is left (rx, rz), local +Z is forward (fx, fz)
      const wx = this.pos.x + rx * lx + fx * lz;
      const wz = this.pos.z + rz * lx + fz * lz;
      const gy = world.getGroundHeight(wx, wz);

      if (wi === 0) gFL = gy;
      else if (wi === 1) gFR = gy;
      else if (wi === 2) gRL = gy;
      else gRR = gy;
      sumGround += gy;

      if (!this.wheelGroundInitialized) {
        this.prevWheelGroundY[wi] = gy;
      } else if (this.grounded) {
        const stepH = gy - this.prevWheelGroundY[wi];
        // Curb / bump hit when wheel rises or drops > 3.5cm in a single step
        if (Math.abs(stepH) > 0.035 && Math.abs(stepH) < 0.35 && this.getSpeed() > 2.2) {
          const speedScale = THREE.MathUtils.clamp(this.getSpeed() / 16, 0.25, 1.35);
          bumpStrength = Math.max(bumpStrength, Math.abs(stepH) * 5.2 * speedScale);

          if (stepH > 0) {
            // Climbing up a curb: wheel compresses spring, kicks corner upward, scrubs slight speed,
            // and applies subtle yaw pull toward the hitting side!
            this.suspVelY += 1.35 * speedScale;
            curbSpeedScrub += 0.55 * speedScale;
            const sideSign = lx > 0 ? 1 : lx < 0 ? -1 : 0; // +1 left wheel, -1 right wheel
            const axleSign = lz > 0 ? 1 : -1; // +1 front, -1 rear
            curbYawKick += sideSign * axleSign * 0.22 * speedScale;
            curbRollKick -= sideSign * 0.045 * speedScale;
            curbPitchKick -= axleSign * 0.035 * speedScale;
          } else {
            // Dropping off a curb: wheel drops down, chassis rebounds softly
            this.suspVelY -= 0.75 * speedScale;
          }
        }
      }
      this.prevWheelGroundY[wi] = gy;
    }
    this.wheelGroundInitialized = true;

    const avgGroundY = sumGround / numWheels;

    if (this.grounded) {
      // 2. Longitudinal Traction, Torque Curve, Engine Braking & Aerodynamic Drag
      if (effectiveThrottle > 0.05) {
        if (forwardSpeed < -1.0) {
          forwardSpeed += s.brakeDecel * stepDt;
        } else {
          // Low-end launch torque tapering smoothly toward top speed
          const norm = Math.abs(forwardSpeed) / s.maxSpeed;
          const torqueCurve = Math.max(0.12, 1 - Math.pow(norm, 1.35));
          forwardSpeed += effectiveThrottle * s.accel * torqueCurve * stepDt;
        }
      } else if (effectiveThrottle < -0.05) {
        if (forwardSpeed > 1.0) {
          forwardSpeed -= s.brakeDecel * stepDt;
        } else {
          const revScale = this.isMotorcycle ? 0.14 : 0.42;
          forwardSpeed = Math.max(
            -s.maxSpeed * revScale,
            forwardSpeed + effectiveThrottle * s.accel * (this.isMotorcycle ? 0.3 : 0.62) * stepDt,
          );
        }
      } else {
        // Natural rolling resistance + quadratic aerodynamic drag
        const dragDecel = 1.15 + 0.0045 * forwardSpeed * forwardSpeed;
        const sign = Math.sign(forwardSpeed);
        forwardSpeed -= sign * Math.min(Math.abs(forwardSpeed), dragDecel * stepDt);
      }

      if (input.handbrake) {
        forwardSpeed *= Math.exp(-3.1 * stepDt);
      }

      if (curbSpeedScrub > 0 && Math.abs(forwardSpeed) > 1.5) {
        forwardSpeed -= Math.sign(forwardSpeed) * Math.min(Math.abs(forwardSpeed) * 0.15, curbSpeedScrub);
      }

      // Water drag in shallow/deep water
      if (waterDepth > 0.15 && this.pos.y <= world.waterLevel + 0.25) {
        forwardSpeed *= Math.exp(-3.5 * stepDt);
      }

      // 3. Longitudinal Weight Transfer & Progressive Tire Slip Cornering
      const accelG = (forwardSpeed - this.prevForwardSpeed) / Math.max(stepDt, 0.005);
      this.prevForwardSpeed = forwardSpeed;

      const speedAbs = Math.abs(forwardSpeed);
      const steerFactor = THREE.MathUtils.clamp(speedAbs / 4.2, 0, 1);
      const reverseSign = forwardSpeed >= -0.3 ? 1 : -1;

      // High-speed steering lock taper (prevents twitchy snap steering at 130+ km/h)
      const highSpeedStability = 1 / (1 + speedAbs * 0.028);
      const driftTurnBoost = input.handbrake ? 1.36 : 1.0;

      // Self-aligning counter-steer assist when tail steps out & driver lets off wheel
      let effectiveSteer = this.currentSteer;
      if (Math.abs(input.steer) < 0.08 && Math.abs(lateralSpeed) > 2.2 && speedAbs > 6) {
        const slipRatio = THREE.MathUtils.clamp(lateralSpeed / speedAbs, -0.6, 0.6);
        effectiveSteer -= slipRatio * 0.48;
      }

      const targetYawRate =
        effectiveSteer *
          s.turnRate *
          steerFactor *
          highSpeedStability *
          driftTurnBoost *
          reverseSign +
        curbYawKick;

      this.yawRate = THREE.MathUtils.damp(this.yawRate, targetYawRate, 13, stepDt);
      this.yaw += this.yawRate * stepDt;

      // Progressive slip-angle lateral grip:
      // Braking shifts weight forward (rear gets lighter -> easier trail-braking rotation);
      // Muscle cars & hard cornering smoothly lose rear bite into controllable drift!
      const brakeWeightShift = accelG < -4 ? 0.72 : 1.0;
      const slipAngle = Math.atan2(Math.abs(lateralSpeed), Math.max(2.5, speedAbs));
      const tireSaturation = 1 / (1 + slipAngle * 1.15);
      const baseGrip =
        (input.handbrake
          ? s.driftGrip
          : s.grip * brakeWeightShift * (0.52 + 0.48 * tireSaturation)) *
        roadGripMultiplier;

      lateralSpeed *= Math.exp(-baseGrip * stepDt);

      this.isDrifting =
        this.grounded &&
        (Math.abs(lateralSpeed) > 3.0 ||
          (input.handbrake && speedAbs > 6.5 && Math.abs(this.currentSteer) > 0.15));

      if (this.isDrifting && Math.random() < 0.65) {
        const rearX = this.pos.x - Math.sin(this.yaw) * (s.wheelBase * 0.5);
        const rearZ = this.pos.z - Math.cos(this.yaw) * (s.wheelBase * 0.5);
        const jitter = this.isMotorcycle ? 0.14 : 1.1;
        particles.spawnSmoke(
          new THREE.Vector3(
            rearX + (Math.random() - 0.5) * jitter,
            this.pos.y + 0.18,
            rearZ + (Math.random() - 0.5) * jitter,
          ),
          new THREE.Vector3(
            -this.vel.x * 0.15,
            0.7 + Math.random() * 0.6,
            -this.vel.z * 0.15,
          ),
        );
      }

      // Reconstruct world velocity along updated heading
      const nfx = Math.sin(this.yaw);
      const nfz = Math.cos(this.yaw);
      const nrx = Math.cos(this.yaw);
      const nrz = -Math.sin(this.yaw);
      this.vel.x = nfx * forwardSpeed + nrx * lateralSpeed;
      this.vel.z = nfz * forwardSpeed + nrz * lateralSpeed;
    } else {
      // Airborne air drag
      this.isDrifting = false;
      this.prevForwardSpeed = forwardSpeed;
      this.vel.x *= Math.exp(-0.18 * stepDt);
      this.vel.z *= Math.exp(-0.18 * stepDt);
    }

    // 4. Horizontal Position Integration & Collisions
    this.pos.x += this.vel.x * stepDt;
    this.pos.z += this.vel.z * stepDt;

    const radius = s.width * 0.48;
    const halfSpan = s.length * 0.28;
    for (let k = -1; k <= 1; k += 2) {
      const cx = this.pos.x + Math.sin(this.yaw) * halfSpan * k;
      const cz = this.pos.z + Math.cos(this.yaw) * halfSpan * k;
      for (let i = 0; i < world.buildings.length; i++) {
        const b = world.buildings[i];
        if (this.pos.y > b.height || this.pos.y + 1.8 < (b.minY ?? 0)) continue;
        const nearX = THREE.MathUtils.clamp(cx, b.minX, b.maxX);
        const nearZ = THREE.MathUtils.clamp(cz, b.minZ, b.maxZ);
        const dx = cx - nearX;
        const dz = cz - nearZ;
        const distSq = dx * dx + dz * dz;
        if (distSq < radius * radius) {
          const dist = Math.sqrt(distSq) || 0.001;
          const nx = dx / dist;
          const nz = dz / dist;
          const overlap = radius - dist;
          this.pos.x += nx * overlap;
          this.pos.z += nz * overlap;

          const vn = this.vel.x * nx + this.vel.z * nz;
          if (vn < 0) {
            hitStrength = Math.max(hitStrength, Math.abs(vn) / 14);
            this.vel.x -= 1.32 * vn * nx;
            this.vel.z -= 1.32 * vn * nz;
            this.vel.multiplyScalar(0.84);
            if (Math.abs(vn) > 6) {
              particles.spawnSpark(
                new THREE.Vector3(nearX, this.pos.y + 0.5, nearZ),
                new THREE.Vector3(nx * 4, 3, nz * 4),
              );
            }
          }
        }
      }
    }

    // World boundary clamp
    const pad = 6;
    if (this.pos.x < world.worldMinX + pad) {
      this.pos.x = world.worldMinX + pad;
      this.vel.x = Math.max(0, this.vel.x);
    } else if (this.pos.x > world.worldMaxX - pad) {
      this.pos.x = world.worldMaxX - pad;
      this.vel.x = Math.min(0, this.vel.x);
    }
    if (this.pos.z < world.worldMinZ + pad) {
      this.pos.z = world.worldMinZ + pad;
      this.vel.z = Math.max(0, this.vel.z);
    } else if (this.pos.z > world.worldMaxZ - pad) {
      this.pos.z = world.worldMaxZ - pad;
      this.vel.z = Math.min(0, this.vel.z);
    }

    // 5. Re-sample wheel post-move ground height for Spring-Damper Suspension & Ramp Launches
    const postFx = Math.sin(this.yaw);
    const postFz = Math.cos(this.yaw);
    const postRx = Math.cos(this.yaw);
    const postRz = -Math.sin(this.yaw);

    const postGrounds = [0, 0, 0, 0];
    let postAvgGround = 0;
    for (let wi = 0; wi < numWheels; wi++) {
      const [lx, lz] = this.wheelLocalOffsets[wi];
      const wx = this.pos.x + postRx * lx + postFx * lz;
      const wz = this.pos.z + postRz * lx + postFz * lz;
      const gy = world.getGroundHeight(wx, wz);
      postGrounds[wi] = gy;
      postAvgGround += gy;
    }
    postAvgGround /= numWheels;

    if (this.grounded) {
      const groundDrop = postAvgGround - avgGroundY;
      // Only launch airborne when driving off a real ramp (> 0.35m drop), NOT a 14cm sidewalk curb!
      if (groundDrop < -0.35 && this.getSpeed() > 10) {
        this.grounded = false;
        this.vy = Math.max(3.5, Math.min(13, this.getSpeed() * 0.34));
        this.suspOffsetY = 0;
        this.suspVelY = 0;
      } else {
        // Spring-damper body suspension reacts smoothly to curbs & uneven ground!
        const suspStiffness =
          this.isMotorcycle || s.type === 'sports' ? 195 : s.type === 'suv' ? 125 : 155;
        const suspDamping = this.isMotorcycle || s.type === 'sports' ? 22 : 17;
        const deltaGround = postAvgGround - this.pos.y;
        // Shift reference so chassis tracks terrain smoothly on springs
        this.suspOffsetY -= deltaGround;
        const springForce = -suspStiffness * this.suspOffsetY - suspDamping * this.suspVelY;
        this.suspVelY += springForce * stepDt;
        this.suspOffsetY = THREE.MathUtils.clamp(
          this.suspOffsetY + this.suspVelY * stepDt,
          -0.18,
          0.22,
        );
        this.pos.y = postAvgGround;
        this.vy = 0;
      }
    } else {
      this.vy -= 21 * stepDt;
      this.pos.y += this.vy * stepDt;
      if (this.pos.y <= postAvgGround) {
        if (this.vy < -7) {
          hitStrength = Math.max(hitStrength, Math.abs(this.vy) / 16);
        }
        this.suspVelY = THREE.MathUtils.clamp(this.vy * 0.45, -4.5, 0);
        this.suspOffsetY = 0;
        this.pos.y = postAvgGround;
        this.vy = 0;
        this.grounded = true;
      }
    }

    // 6. Brake Lights, Terrain Pitch/Roll + Weight-Transfer Body Lean (or Motorcycle Lean!)
    const isBraking =
      (input.throttle < -0.1 && forwardSpeed > 1) || input.handbrake;
    this.brakeMat.emissiveIntensity = isBraking
      ? 2.9
      : 0.35 + this.nightLightLevel * 0.85;

    const frontG = this.isMotorcycle ? postGrounds[0] : (postGrounds[0] + postGrounds[1]) * 0.5;
    const rearG = this.isMotorcycle ? postGrounds[1] : (postGrounds[2] + postGrounds[3]) * 0.5;
    const leftG = this.isMotorcycle ? postAvgGround : (postGrounds[0] + postGrounds[2]) * 0.5;
    const rightG = this.isMotorcycle ? postAvgGround : (postGrounds[1] + postGrounds[3]) * 0.5;

    const terrainPitch = this.grounded
      ? THREE.MathUtils.clamp(-Math.atan2(frontG - rearG, s.wheelBase), -0.45, 0.45)
      : 0;
    const terrainRoll =
      this.grounded && !this.isMotorcycle
        ? THREE.MathUtils.clamp(Math.atan2(leftG - rightG, s.trackWidth), -0.26, 0.26)
        : 0;

    // Weight transfer dive/squat & cornering lean
    const pitchBoost = this.isMotorcycle ? 0.08 : 0.045;
    const weightPitch = this.grounded
      ? THREE.MathUtils.clamp(-effectiveThrottle * pitchBoost, -0.11, 0.09) +
        (isBraking && forwardSpeed > 2 ? (this.isMotorcycle ? 0.085 : 0.055) : 0) +
        curbPitchKick
      : THREE.MathUtils.clamp(-this.vy * 0.028, -0.25, 0.25);

    let targetRoll = 0;
    if (this.isMotorcycle) {
      if (!this.driver && this.grounded && Math.abs(forwardSpeed) < 0.5) {
        targetRoll = -0.14; // Parked on left kickstand
      } else if (this.grounded) {
        targetRoll = THREE.MathUtils.clamp(-this.yawRate * forwardSpeed * 0.024, -0.54, 0.54);
      } else {
        targetRoll = 0;
      }
    } else {
      const rollScale = s.type === 'suv' ? 0.14 : s.type === 'sports' ? 0.075 : 0.11;
      const lateralG = (this.yawRate * forwardSpeed) / 22;
      const weightRoll = this.grounded
        ? THREE.MathUtils.clamp(lateralG * rollScale, -0.14, 0.14) + curbRollKick
        : 0;
      targetRoll = terrainRoll + weightRoll;
    }

    this.pitch = THREE.MathUtils.damp(this.pitch, terrainPitch + weightPitch, 12, stepDt);
    this.roll = THREE.MathUtils.damp(this.roll, targetRoll, this.isMotorcycle ? 10 : 12, stepDt);

    // 7. Sync Vehicle & Individual Wheel Suspension Transforms
    this.root.position.copy(this.pos);
    this.root.rotation.y = this.yaw;
    this.bodyPivot.position.y = this.suspOffsetY;
    this.bodyPivot.rotation.set(this.pitch, 0, this.roll);

    // Contact shadow tracks average ground height cleanly
    const shMat = this.contactShadow.material as THREE.MeshBasicMaterial;
    const airH = Math.max(0, this.pos.y - postAvgGround);
    shMat.opacity = THREE.MathUtils.clamp(0.55 - airH * 0.12, 0.05, 0.55);
    this.contactShadow.position.y = -airH + 0.03;

    // Front wheel steer + steering wheel / motorcycle fork steer
    for (let i = 0; i < this.wheelSteerPivots.length; i++) {
      this.wheelSteerPivots[i].rotation.y = this.currentSteer * 0.44;
    }
    if (this.bikeForkSteerPivot) {
      this.bikeForkSteerPivot.rotation.y = this.currentSteer * 0.42;
    } else {
      this.steeringWheelSpin.rotation.y = this.currentSteer * 1.5;
    }

    // Each car wheel sits on its own ground patch (motorcycle wheels lean with bodyPivot)
    for (let wi = 0; wi < this.wheelAllPivots.length; wi++) {
      const targetWheelOffset = this.grounded
        ? THREE.MathUtils.clamp(postGrounds[wi] - this.pos.y, -0.14, 0.2)
        : -0.12;
      this.wheelVisualOffsetY[wi] = THREE.MathUtils.damp(
        this.wheelVisualOffsetY[wi],
        targetWheelOffset,
        24,
        stepDt,
      );
      this.wheelAllPivots[wi].position.y =
        s.wheelRadius + this.wheelVisualOffsetY[wi];
    }

    // Wheel rotation from rolling distance
    this.wheelSpinAngle += (forwardSpeed / s.wheelRadius) * stepDt;
    for (let i = 0; i < this.wheelSpinMeshes.length; i++) {
      this.wheelSpinMeshes[i].rotation.x = this.wheelSpinAngle;
    }

    return { hitStrength, splashed, bumpStrength };
  }

  public dispose(): void {
    for (const d of this.disposables) d.dispose();
  }
}
