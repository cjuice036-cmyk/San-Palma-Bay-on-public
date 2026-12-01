import * as THREE from 'three';
import type { ClothingLoadout, ShirtBrandId } from './clothes';
import { ProjectedSpeechBubble } from './dialogue';
import type { RadioStationId } from './radio';

export type LocomotionState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'fall'
  | 'wade'
  | 'treadWater'
  | 'swim'
  | 'swimSprint'
  | 'drive'
  | 'fly'
  | 'crouch'
  | 'ragdoll'
  | 'getUp'
  | 'lying';

export type VehicleType =
  | 'sports'
  | 'muscle'
  | 'sedan'
  | 'taxi'
  | 'suv'
  | 'police'
  | 'ambulance'
  | 'sportbike'
  | 'chopper'
  | 'scooter';

export type AircraftType = 'cessna' | 'boeing' | 'jet' | 'biplane';

export interface AircraftSpec {
  type: AircraftType;
  label: string;
  category: 'prop' | 'jet';
  length: number;
  wingspan: number;
  height: number;
  wheelHeight: number;
  takeoffSpeed: number; // m/s
  cruiseSpeed: number; // m/s
  maxSpeed: number; // m/s
  accel: number;
  decel: number;
  turnRate: number;
  pitchRate: number;
  rollRate: number;
  cameraDistance: number;
}

export interface VehicleSpec {
  type: VehicleType;
  label: string;
  length: number;
  width: number;
  height: number;
  maxSpeed: number; // m/s
  accel: number;
  brakeDecel: number;
  turnRate: number;
  grip: number;
  driftGrip: number;
  mass: number;
  wheelRadius: number;
  wheelBase: number;
  trackWidth: number;
}

export interface BuildingCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
  minY?: number;
  allowBullets?: boolean;
}

export interface RampCollider {
  x: number;
  z: number;
  width: number;
  length: number;
  height: number;
  dirX: number; // unit vector pointing up the ramp
  dirZ: number;
}

export interface RoadSegment {
  axis: 'x' | 'z';
  coord: number; // x if axis==='z', z if axis==='x'
  min: number;
  max: number;
  width: number;
}

export interface MinimapBlip {
  x: number;
  z: number;
  kind:
    | 'car'
    | 'police'
    | 'ped'
    | 'ramp'
    | 'interior'
    | 'gym'
    | 'plane'
    | 'airport'
    | 'crew'
    | 'safehouse'
    | 'mission'
    | 'side_mission'
    | 'check'
    | 'enemy'
    | 'lemonade'
    | 'police_station'
    | 'hospital'
    | 'clothes';
  heading?: number;
  color?: string;
}

export interface GymStation {
  id: string;
  label: string;
  kind: 'curls' | 'bag' | 'situps';
  x: number;
  z: number;
  yaw: number;
}

export interface LemonadeStandInfo {
  x: number;
  y: number;
  z: number;
  vendorX: number;
  vendorZ: number;
  vendorYaw: number;
}

export interface InteriorZone {
  id: string;
  name: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  ceilingY: number;
  doorX: number;
  doorZ: number;
}

export interface RooftopDeck {
  id: string;
  name: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  y: number;
  helipadX: number;
  helipadZ: number;
}

export interface ElevatorPortal {
  id: string;
  label: string;
  fromX: number;
  fromY: number;
  fromZ: number;
  toX: number;
  toY: number;
  toZ: number;
  toYaw: number;
}

export type WeatherType = 'clear' | 'overcast' | 'foggy' | 'rain' | 'storm';

export type QualityPreset = 'auto' | 'low' | 'medium' | 'high';
export type ResolvedQualityTier = 'low' | 'medium' | 'high';

export type WeaponId =
  | 'fists'
  | 'bat'
  | 'pistol'
  | 'smg'
  | 'shotgun'
  | 'rifle'
  | 'minigun';

export type WeaponCategory =
  | 'melee'
  | 'handgun'
  | 'smg'
  | 'shotgun'
  | 'rifle'
  | 'heavy';

export interface WeaponHudSlot {
  id: WeaponId;
  name: string;
  shortName: string;
  category: WeaponCategory;
  clipAmmo: number;
  maxClip: number;
  reserveAmmo: number;
  infiniteAmmo: boolean;
  damageStat: number;
  fireRateStat: number;
  rangeStat: number;
}

export type CharacterId = 'marc' | 'miggy' | 'zach';

export interface CharacterHudProfile {
  id: CharacterId;
  name: string;
  title: string;
  perk: string;
  accentColor: string;
  shirtHex: string;
  hairHex: string;
  skinHex: string;
  powerStat: number;
  toughnessStat: number;
  speedStat: number;
  maxHealth: number;
  district: string;
}

export type CameraFilter = 'normal' | 'coastal' | 'sunset' | 'noir' | 'vivid';

export type SocialAppId = 'baygram' | 'chirpbay' | 'palmatok';

export type PhoneAppId =
  | 'home'
  | 'camera'
  | 'gallery'
  | 'baygram'
  | 'chirpbay'
  | 'palmatok'
  | 'contacts';

export type ProceduralVideoScene =
  | 'stunt_harbor'
  | 'pier_sunset'
  | 'downtown_cruise'
  | 'robbery_cctv';

export interface CapturedPhoto {
  id: string;
  dataUrl: string;
  timestamp: string;
  district: string;
  filter: CameraFilter;
  caption: string;
  isRobberyEvidence?: boolean;
}

export interface CapturedVideo {
  id: string;
  videoUrl: string;
  posterDataUrl: string;
  durationSec: number;
  timestamp: string;
  district: string;
  filter: CameraFilter;
  caption: string;
  isRobberyEvidence?: boolean;
}

export interface SocialComment {
  id: string;
  author: string;
  handle: string;
  text: string;
  time: string;
}

export interface SocialPost {
  id: string;
  app: SocialAppId;
  authorName: string;
  handle: string;
  avatarColor: string;
  district: string;
  time: string;
  caption: string;
  mediaType?: 'photo' | 'video';
  photoDataUrl?: string;
  videoUrl?: string;
  posterDataUrl?: string;
  videoScene?: ProceduralVideoScene;
  videoDurationSec?: number;
  accentGradient?: string;
  tag?: string;
  likes: number;
  likedByPlayer: boolean;
  comments: SocialComment[];
}

export interface RobberyEventFeedItem {
  id: string;
  storeName: string;
  robberName: string;
  phase: 'started' | 'stopped' | 'escaped';
  time: string;
}

export interface HudSnapshot {
  health: number;
  maxHealth: number;
  stamina: number;
  cash: number;
  wantedLevel: number;
  wantedFlashing: boolean;
  locomotion: LocomotionState;
  inVehicle: boolean;
  inAircraft: boolean;
  aircraftAirborne: boolean;
  altitudeMeters: number;
  vehicleName: string;
  speedKmh: number;
  gear: number;
  isDrifting: boolean;
  actionPrompt: string | null;
  actionDanger: boolean;
  canTalkNpc: boolean;
  talkChoiceTarget: { name: string; isPolice: boolean; isCrew: boolean } | null;
  speechBubbles: ProjectedSpeechBubble[];
  activeSubtitle: { speakerName: string; text: string; tone: string } | null;
  wasted: boolean;
  district: string;
  playerX: number;
  playerZ: number;
  playerHeading: number;
  blips: MinimapBlip[];
  toastMessage: string | null;
  timeString: string;
  timePhase: string;
  isNight: boolean;
  weather: WeatherType;
  weatherLabel: string;
  equippedWeapon: WeaponId;
  weapons: WeaponHudSlot[];
  weaponWheelOpen: boolean;
  isAiming: boolean;
  reloading: boolean;
  hitMarkerActive: boolean;
  activeCharacter: CharacterId;
  activeCharacterName: string;
  characters: CharacterHudProfile[];
  characterWheelOpen: boolean;
  phoneOpen: boolean;
  activeRobberyStore: string | null;
  nearbyRobberyActive: boolean;
  latestRobberyEvent: RobberyEventFeedItem | null;
  fitnessLevel: number;
  punchPowerMultiplier: number;
  nearGymStation: string | null;
  isExercising: boolean;
  radioStation: RadioStationId;
  radioBannerVisible: boolean;
  crouched: boolean;
  firstPerson: boolean;
  introActive: boolean;
  introFadeOpacity: number;
  introCanSkip: boolean;
  respect: number;
  missionTitle: string | null;
  missionObjective: string | null;
  missionCutsceneActive: boolean;
  missionCanSkip: boolean;
  missionRewardBanner: {
    title: string;
    respectText: string;
    cashBonus: number;
  } | null;
  nearSavePoint: boolean;
  nearLemonadeStand: boolean;
  nearHospitalAid: boolean;
  nearClothesShop: boolean;
  clothesShopOpen: boolean;
  activeClothing: ClothingLoadout;
  ownedOutfits: string[];
  ownedBrands: ShirtBrandId[];
  nearElevatorLabel: string | null;
  kirsMissionStatus: 'available' | 'active' | 'completed';
  kirsLemonadesSold: number;
  canInteractKirsMission: boolean;
  deathCutsceneActive: boolean;
  deathCutsceneStageLabel: string | null;
  inHelicopterGunner: boolean;
  multiplayerActive: boolean;
  multiplayerServerCode: string | null;
  multiplayerServerName: string | null;
  multiplayerOnlineCount: number;
  multiplayerConnected: boolean;
  multiplayerLastAutosaveAt: string | null;
  remotePlayerTags: RemotePlayerTag[];
  multiplayerChat: MultiplayerChatMessage[];
  multiplayerLeaderboard: MultiplayerLeaderboardEntry[];
}

export interface MultiplayerLeaderboardEntry {
  id: string;
  name: string;
  character: CharacterId;
  cash: number;
  respect: number;
  isSelf: boolean;
}

export interface MultiplayerServerInfo {
  code: string;
  name: string;
  hostName: string;
  onlineCount: number;
  savedPlayersCount: number;
  createdAt: string;
}

export interface MultiplayerChatMessage {
  id: string;
  senderName: string;
  text: string;
  time: string;
  isSystem?: boolean;
}

export interface RemotePlayerTag {
  id: string;
  name: string;
  character: CharacterId;
  screenX: number;
  screenY: number;
  visible: boolean;
  inVehicle: boolean;
}

export interface MultiplayerServerSave {
  clientId: string;
  playerName: string;
  cash: number;
  respect: number;
  equippedWeapon: WeaponId;
  weaponAmmo: Record<WeaponId, { clip: number; reserve: number }>;
  character: CharacterId;
  fitness: Record<CharacterId, number>;
  x: number;
  y: number;
  z: number;
  yaw: number;
  updatedAt: string;
}

export interface RemotePlayerSnapshot {
  id: string;
  clientId: string;
  name: string;
  character: CharacterId;
  x: number;
  y: number;
  z: number;
  yaw: number;
  locomotion: string;
  speed: number;
  weapon: WeaponId;
  crouched: boolean;
  inVehicle: boolean;
  vehicleType: VehicleType;
  vehicleColor: number;
  vehicleYaw: number;
  health: number;
  talking: boolean;
  cash: number;
  respect: number;
  shirtBrand?: ShirtBrandId;
  shirtColor?: number;
  pantsColor?: number;
  shoeColor?: number;
}

export interface SanPalmaSaveData {
  version: 1;
  savedAt: string;
  activeCharacter: CharacterId;
  district: string;
  cash: number;
  respect: number;
  equippedWeapon: WeaponId;
  weaponAmmo: Record<WeaponId, { clip: number; reserve: number }>;
  characterFitness: Record<CharacterId, number>;
  protagonists: Record<
    CharacterId,
    {
      x: number;
      y: number;
      z: number;
      yaw: number;
      health: number;
      stamina: number;
      equippedWeapon: WeaponId;
    }
  >;
  timeOfDay: number;
  weather: WeatherType;
  industrialTourCompleted: boolean;
  corruptionCompleted?: boolean;
  corruptionWorseCompleted?: boolean;
  fullCorruptCompleted?: boolean;
  kirsMet?: boolean;
  kirsScooterMissionCompleted?: boolean;
  characterClothes?: Record<CharacterId, ClothingLoadout>;
  ownedOutfits?: string[];
  ownedBrands?: ShirtBrandId[];
}

export type GroundSurface =
  | 'asphalt'
  | 'concrete'
  | 'sand'
  | 'grass'
  | 'dirt'
  | 'wood'
  | 'tile'
  | 'water';

export interface WorldQuery {
  waterLevel: number;
  beachLineX: number;
  getGroundHeight: (x: number, z: number) => number;
  getWaterDepth: (x: number, z: number) => number;
  getGroundSurface: (x: number, z: number) => GroundSurface;
  buildings: BuildingCollider[];
  ramps: RampCollider[];
  interiors: InteriorZone[];
  rooftopDecks: RooftopDeck[];
  elevatorPortals: ElevatorPortal[];
  gymStations: GymStation[];
  savePoint: { x: number; y: number; z: number } | null;
  hospitalPoint: { x: number; y: number; z: number } | null;
  clothesPoint: { x: number; y: number; z: number } | null;
  lemonadeStand: LemonadeStandInfo | null;
  roadCoordsX: number[];
  roadCoordsZ: number[];
  airportBounds: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
  };
  worldMin: number;
  worldMax: number;
  worldMinX: number;
  worldMaxX: number;
  worldMinZ: number;
  worldMaxZ: number;
}

export interface ParticleSystem {
  spawnSplash: (pos: THREE.Vector3, intensity: number) => void;
  spawnSmoke: (pos: THREE.Vector3, vel: THREE.Vector3, color?: number) => void;
  spawnSpark: (pos: THREE.Vector3, vel: THREE.Vector3) => void;
  spawnBlood: (pos: THREE.Vector3, dir: THREE.Vector3, intensity?: number) => void;
}
