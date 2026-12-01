import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { AircraftControlInput, Airplane } from './aircraft';
import { SoundEngine } from './audio';
import {
  CHARACTER_ORDER,
  CHARACTER_SPECS,
  toCharacterHudProfiles,
} from './characters';
import {
  ActiveNpcSpeech,
  getNpcSpeakerName,
  NpcDialogueCategory,
  NpcGender,
  NpcVoiceTone,
  pickNpcConversationScript,
  pickNpcDialogue,
  pickProtagonistLine,
  ProjectedSpeechBubble,
  PROTAGONIST_GANGSTER_LINES,
} from './dialogue';
import {
  ArmyHelicopter,
  createArmySoldierAppearance,
} from './helicopter';
import { HumanoidAppearance, HumanoidRig } from './humanoid';
import { AtmosphereOutput, AtmosphereSystem } from './environment';
import { PooledParticles } from './particles';
import {
  RadioStationId,
  stepRadioStation,
} from './radio';
import { createProceduralTextures, ProceduralTexturePack } from './textures';
import {
  AircraftType,
  CameraFilter,
  CharacterHudProfile,
  CharacterId,
  ElevatorPortal,
  GymStation,
  HudSnapshot,
  LocomotionState,
  MinimapBlip,
  MultiplayerChatMessage,
  MultiplayerLeaderboardEntry,
  MultiplayerServerSave,
  QualityPreset,
  RemotePlayerSnapshot,
  RemotePlayerTag,
  ResolvedQualityTier,
  RobberyEventFeedItem,
  SanPalmaSaveData,
  VehicleType,
  WeaponHudSlot,
  WeaponId,
} from './types';
import {
  CLOTHES_BRANDS,
  CLOTHES_OUTFITS,
  ClothingLoadout,
  getDefaultClothingForCharacter,
  PANTS_COLOR_SWATCHES,
  SHIRT_COLOR_SWATCHES,
  ShirtBrandId,
} from './clothes';
import {
  type MultiplayerConnectResult,
  PeerMultiplayerClient,
} from './multiplayerClient';
import { Vehicle, VehicleControlInput } from './vehicles';
import {
  TracerPool,
  WEAPON_ORDER,
  WEAPON_SPECS,
  WeaponRigAttachment,
} from './weapons';
import { buildSanPalmaWorld, WorldBuildResult } from './world';

interface Pedestrian {
  id: number;
  rig: HumanoidRig;
  gender: NpcGender;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  targetYaw: number;
  speed: number;
  state: LocomotionState;
  panicTimer: number;
  wanderTimer: number;
  getUpTimer: number;
  alive: boolean;
  hitCooldown: number;
  talkCooldown: number;
  talkPauseTimer: number;
  convoPartnerId: number | null;
  isActivelySpeakingUntil: number;
  stationary?: boolean;
  lastSpokeText?: string;
  isPolice?: boolean;
  hp: number;
  maxHp: number;
  weaponAttachment?: WeaponRigAttachment | null;
  equippedGun?: WeaponId;
  fireCooldown?: number;
  respawnTimer?: number;
  isRobber?: boolean;
  robberPhase?:
    | 'approaching'
    | 'browsing'
    | 'leaving'
    | 'threatening'
    | 'grabbing'
    | 'fleeing';
  robberTargetZoneId?: string;
  robberCashierId?: number;
  robberPhaseTimer?: number;
  robberWayStep?: number;
  robberMaskMesh?: THREE.Group;
  robberBagMesh?: THREE.Mesh;
  robberRewarded?: boolean;
  robberReported?: boolean;
  robberPhotographed?: boolean;
  heartShotTimer?: number;
  bloodDripTimer?: number;
  deadRagdollFrozen?: boolean;
  hasUmbrella?: boolean;
  loudNoiseCooldown?: number;
  startleTimer?: number;
  angryAtPlayerTimer?: number;
  talkEmotion?: 'calm' | 'angry';
  isCorruptedAttacker?: boolean;
  corruptionStage?:
    | 'ambush'
    | 'patrol'
    | 'ground_worse'
    | 'air_worse'
    | 'fc_ground'
    | 'fc_air'
    | 'fc_helipad'
    | 'mp_bounty';
  enemyKind?: 'corrupted' | 'dealer';
  cwCountedDead?: boolean;
  corpseDisposeTimer?: number;
  lemonadeState?: 'none' | 'attracted';
  lemonadeTimer?: number;
  lemonadeCooldown?: number;
  hostileMode?: 'punch' | 'gun';
  hostileTimer?: number;
  attackCooldown?: number;
  punchHitDelay?: number;
}

interface NpcConversation {
  pedAId: number;
  pedBId: number;
  lines: string[];
  tone: NpcVoiceTone;
  kind: 'chat' | 'rain' | 'argue';
  turnIndex: number;
  nextTurnAt: number;
}

interface ProtagonistState {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  grounded: boolean;
  locomotion: LocomotionState;
  health: number;
  stamina: number;
  equippedWeapon: WeaponId;
  vehicle: Vehicle | null;
  aircraft: Airplane | null;
  camYaw: number;
  camPitch: number;
}

const PED_PALETTE: HumanoidAppearance[] = [
  { skinColor: 0xe0ac69, shirtColor: 0xef4444, pantsColor: 0x1e293b, shoeColor: 0xf8fafc, hairColor: 0x1e1b18, gender: 'male', hairStyle: 'short' },
  { skinColor: 0xf1c27d, shirtColor: 0xf43f5e, pantsColor: 0x1e293b, shoeColor: 0xf8fafc, hairColor: 0x3b2314, gender: 'female', hairStyle: 'long' },
  { skinColor: 0xc68642, shirtColor: 0x38bdf8, pantsColor: 0x334155, shoeColor: 0x0f172a, hairColor: 0x0f0f0f, gender: 'male', hairStyle: 'short', hasSunglasses: true },
  { skinColor: 0x8d5524, shirtColor: 0xfacc15, pantsColor: 0x0f172a, shoeColor: 0xfafaf9, hairColor: 0x171717, gender: 'female', hairStyle: 'ponytail' },
  { skinColor: 0xf1c27d, shirtColor: 0xfacc15, pantsColor: 0x1e3a8a, shoeColor: 0xe2e8f0, hairColor: 0x78350f, gender: 'male', hairStyle: 'short' },
  { skinColor: 0xffdbac, shirtColor: 0xec4899, pantsColor: 0x334155, shoeColor: 0xf8fafc, hairColor: 0xd97706, gender: 'female', hairStyle: 'bob' },
  { skinColor: 0x8d5524, shirtColor: 0x10b981, pantsColor: 0x111827, shoeColor: 0xfafaf9, hairColor: 0x171717, gender: 'male', hairStyle: 'short' },
  { skinColor: 0xe0ac69, shirtColor: 0x06b6d4, pantsColor: 0x1e293b, shoeColor: 0xf1f5f9, hairColor: 0x1c1917, gender: 'female', hairStyle: 'long', hasSunglasses: true },
  { skinColor: 0xc68642, shirtColor: 0xf8fafc, pantsColor: 0x0f172a, shoeColor: 0xef4444, hairColor: 0x27272a, gender: 'male', hairStyle: 'short' },
  { skinColor: 0xc68642, shirtColor: 0xa855f7, pantsColor: 0x1e293b, shoeColor: 0xf8fafc, hairColor: 0x18181b, gender: 'female', hairStyle: 'ponytail' },
];

const CAR_COLORS = [
  0xdc2626, // Racing Red
  0x0284c7, // Ocean Blue
  0xf59e0b, // Sunset Amber
  0x10b981, // Emerald
  0xe2e8f0, // Pearl White
  0x1e293b, // Obsidian
  0x7c3aed, // Midnight Violet
  0xf97316, // Tangerine
];

export const SAVE_STORAGE_KEY = 'san_palma_save_v1';

const INDUSTRIAL_MISSION_POS = { x: 148, z: 148 };
const SKYLINE_MISSION_POS = { x: 89.5, z: -195.0 };
const DOWNTOWN_WORSE_MISSION_POS = { x: 70.5, z: 30.0 };
const FULL_CORRUPT_MISSION_POS = { x: 70.5, z: 19.5 };

const TOUR_CHECKPOINTS: { x: number; z: number; label: string }[] = [
  { x: 180, z: 60, label: 'Eastside Industrial' },
  { x: 240, z: -180, label: 'Eastside Heights' },
  { x: 60, z: -180, label: 'Uptown Skyline' },
  { x: -60, z: -120, label: 'North Ocean Beach' },
  { x: -60, z: 120, label: 'South Harbor & Pier' },
  { x: 120, z: 180, label: 'Midtown Industrial' },
];

export function detectRecommendedQualityTier(): ResolvedQualityTier {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return 'high';
  }
  const nav = navigator as Navigator & { deviceMemory?: number };
  const mem = typeof nav.deviceMemory === 'number' ? nav.deviceMemory : undefined;
  const cores =
    typeof navigator.hardwareConcurrency === 'number'
      ? navigator.hardwareConcurrency
      : undefined;
  const isMobile =
    window.matchMedia?.('(pointer: coarse)')?.matches ?? false;

  if (
    (mem !== undefined && mem <= 4) ||
    (cores !== undefined && cores <= 4) ||
    (mem !== undefined && mem < 8 && isMobile)
  ) {
    return 'low';
  }
  if (
    (mem !== undefined && mem < 8) ||
    (cores !== undefined && cores <= 6) ||
    isMobile
  ) {
    return 'medium';
  }
  return 'high';
}

export function resolveQualityPreset(preset: QualityPreset): ResolvedQualityTier {
  return preset === 'auto' ? detectRecommendedQualityTier() : preset;
}

export class SanPalmaEngine {
  private container: HTMLElement;
  private onHudUpdate: (hud: HudSnapshot) => void;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private playerHeadlight: THREE.SpotLight;
  private textures: ProceduralTexturePack;
  private world: WorldBuildResult;
  private atmosphere: AtmosphereSystem;
  private particles: PooledParticles;
  public readonly audio = new SoundEngine();

  private isSoftwareGl: boolean;
  private qualityPreset: QualityPreset = 'auto';
  private qualityTier: ResolvedQualityTier = 'high';
  private hudEmitInterval = 0.05;
  private frameCounter = 0;
  private roadGripMultiplier = 1;
  private vehicleLightFactor = 0;
  private lastAtmo: AtmosphereOutput | null = null;
  private frameId = 0;
  private disposed = false;
  private timer = new THREE.Timer();
  private elapsed = 0;

  // Opening Intro Cutscene (Marc, Miggy & Zach ambush shootout -> getaway car escape)
  private introActive = true;
  private introElapsed = 0;
  private introFadeOpacity = 0;
  private introPostFadeTimer = 0;
  private introPostFadeDuration = 0.65;
  private introPostFadePeak = 1;
  private introCar: Vehicle | null = null;
  private introAttackers: {
    id: number;
    rig: HumanoidRig;
    weapon: WeaponRigAttachment;
    pos: THREE.Vector3;
    yaw: number;
    hp: number;
    alive: boolean;
    clutchTimer: number;
    shootCooldown: number;
    targetX: number;
    targetZ: number;
    deadFrozen: boolean;
  }[] = [];
  private introMiggyWeapon: WeaponRigAttachment | null = null;
  private introZachWeapon: WeaponRigAttachment | null = null;
  private introShouted = false;
  private introMiggySpoke = false;
  private introZachSpoke = false;
  private introGetInShouted = false;
  private introMarcSeated = false;
  private introMiggySeated = false;
  private introZachSeated = false;
  private introShotMarc = 0;
  private introShotMiggy = 0;
  private introShotZach = 0;
  private introBeatTriggeredAt = 0;
  private introDisposables: { dispose: () => void }[] = [];

  // Player state & Protagonist Crew (Marc, Miggy, Zach)
  private characterRigs: Record<CharacterId, HumanoidRig>;
  private protagonistStates!: Record<CharacterId, ProtagonistState>;
  private protagonistTalkUntil: Record<CharacterId, number> = {
    marc: 0,
    miggy: 0,
    zach: 0,
  };
  private activeCharacter: CharacterId = 'marc';
  private playerRig: HumanoidRig;
  private playerPos = new THREE.Vector3(-42, 0, 26);
  private playerVel = new THREE.Vector3();
  private playerYaw = Math.PI * 0.5;
  private playerGrounded = true;
  private playerLocomotion: LocomotionState = 'idle';
  private crouched = false;
  private firstPerson = false;
  private playerVehicle: Vehicle | null = null;
  private playerAircraft: Airplane | null = null;
  private vehicleTransition: {
    phase: 'entering' | 'carjack' | 'parked_steal' | 'exiting';
    vehicle: Vehicle;
    timer: number;
    duration: number;
    startPos: THREE.Vector3;
    startYaw: number;
    doorOpenedPlayed: boolean;
    doorClosedPlayed: boolean;
    seatedInCabin: boolean;
    hijackPulledDriver?: boolean;
    breakInPlayed?: boolean;
  } | null = null;
  private ownedVehicleIds = new Set<number>();
  private bailDoorTimers = new Map<Vehicle, number>();
  private playerGetUpTimer = 0;
  private footstepTimer = 0.82;
  private swimStrokeTimer = 0;

  // Player stats & Gym Muscle Fitness
  private health = CHARACTER_SPECS.marc.maxHealth;
  private maxHealth = CHARACTER_SPECS.marc.maxHealth;
  private stamina = 100;
  private characterFitness: Record<CharacterId, number> = {
    marc: 10,
    miggy: 28,
    zach: 18,
  };
  private exerciseTimer = 0;
  private exerciseKind: 'curls' | 'bag' | 'situps' | null = null;
  private exerciseRepTimer = 0;
  private cash = 500;
  private respect = 0;
  private wantedLevel = 0;
  private wantedCooldown = 0;
  private wasted = false;
  private wastedTimer = 0;
  private deathCutsceneActive = false;
  private deathCutscenePhase:
    | 'wasted_impact'
    | 'ambulance_arrive'
    | 'load_ambulance'
    | 'hospital_arrive'
    | 'hospital_bed' = 'wasted_impact';
  private deathStageElapsed = 0;
  private deathInsideHospital = false;
  private deathAmbulance: Vehicle | null = null;
  private deathParamedic1: HumanoidRig | null = null;
  private deathParamedic2: HumanoidRig | null = null;
  private deathStretcher: THREE.Group | null = null;
  private deathStretcherMount: THREE.Group | null = null;
  private deathDisposables: { dispose: () => void }[] = [];
  private deathPickupPos = new THREE.Vector3();
  private deathAmbStartPos = new THREE.Vector3();
  private deathAmbStopPos = new THREE.Vector3();
  private deathAmbExitPos = new THREE.Vector3();
  private deathAmbYaw = 0;
  private deathAmbRearOpenPlayed = false;
  private deathAmbRearClosePlayed = false;
  private deathHospRearOpenPlayed = false;
  private deathSpokeLoad = false;
  private deathSpokeHospital = false;
  private deathBeepTimer = 0;
  private toastMessage: string | null = null;
  private toastTimer = 0;
  private radioBannerTimer = 0;
  private lastActiveRadioStation: RadioStationId = 'synthwave';
  private menuHolding = false;

  // Industrial Reunion Mission & 2-Lap City Tour + Safehouse Save Point
  private industrialTourPhase: 'available' | 'cutscene' | 'tour' | 'finish' | 'completed' = 'available';
  private reunionCutsceneTime = 0;
  private reunionBeat1 = false;
  private reunionBeat2 = false;
  private reunionBeat3 = false;
  private reunionBeat4 = false;
  private reunionBeat5 = false;
  private reunionBeatTriggeredAt = 0;
  private reunionHugDone = false;
  private reunionTalkDone = false;
  private reunionBoardStart = 10.3;
  private reunionHugActive = false;
  private reunionMiggySeated = false;
  private reunionZachSeated = false;
  private reunionMarcSeated = false;
  private tourLap = 1;
  private tourCheckpointIdx = 0;
  private tourVehicle: Vehicle | null = null;
  private missionRewardBanner: { title: string; respectText: string; cashBonus: number } | null = null;
  private missionRewardTimer = 0;
  private nearSavePoint = false;
  private nearHospitalAid = false;
  private nearClothesShop = false;
  private clothesShopOpen = false;
  private ownedOutfits = new Set<string>(['default']);
  private ownedBrands = new Set<ShirtBrandId>(['none']);
  private ownedShirtColors = new Set<number>([
    CHARACTER_SPECS.marc.appearance.shirtColor,
    CHARACTER_SPECS.miggy.appearance.shirtColor,
    CHARACTER_SPECS.zach.appearance.shirtColor,
  ]);
  private ownedPantsColors = new Set<number>([
    CHARACTER_SPECS.marc.appearance.pantsColor,
    CHARACTER_SPECS.miggy.appearance.pantsColor,
    CHARACTER_SPECS.zach.appearance.pantsColor,
  ]);
  private characterClothes: Record<CharacterId, ClothingLoadout> = {
    marc: getDefaultClothingForCharacter('marc'),
    miggy: getDefaultClothingForCharacter('miggy'),
    zach: getDefaultClothingForCharacter('zach'),
  };
  private missionMarkerGroup!: THREE.Group;
  private missionMarkerRing!: THREE.Mesh;
  private tourCheckpointGroup!: THREE.Group;
  private tourCheckpointRing!: THREE.Mesh;
  private tourCheckpointMat!: THREE.MeshBasicMaterial;
  private tourCheckpointRingMat!: THREE.MeshBasicMaterial;
  private missionMarkerDisposables: { dispose: () => void }[] = [];

  // Kirs & Industrial Sidewalks Lemonade Stand
  private kirsRig: HumanoidRig | null = null;
  private kirsPos = new THREE.Vector3(144, 0.14, 108.15);
  private kirsYaw = 0;
  private kirsTalkUntil = 0;
  private kirsMetBefore = false;
  private kirsDialoguePhase: 'idle' | 'beat1' | 'beat2' | 'beat3' = 'idle';
  private kirsDialogueTimer = 0;
  private kirsDialogueBeatAt = 0;
  private nearLemonadeStand = false;
  private kirsScooter: Vehicle | null = null;
  private kirsScooterMissionPhase: 'available' | 'active' | 'completed' = 'available';
  private kirsScooterAutoAsked = false;
  private kirsLemonadesSold = 0;
  private kirsScooterScanTimer = 0;
  private canInteractKirsMission = false;
  private kirsScooterMarkerGroup: THREE.Group | null = null;
  private kirsScooterMarkerRing: THREE.Mesh | null = null;

  // Mission: "corruption starts..." (Uptown Skyline Ambush -> Miggy Shootout -> Drive-By Hunt)
  private corruptionPhase:
    | 'available'
    | 'cutscene'
    | 'ambush_fight'
    | 'driveby_hunt'
    | 'done_marker'
    | 'completed' = 'available';
  private corruptionCar: Vehicle | null = null;
  private skylineCrewStaged = true;
  private corruptionCutsceneTime = 0;
  private corruptionBeat1 = false;
  private corruptionBeatTriggeredAt = 0;
  private corruptionAmbushElapsed = 0;
  private corruptionAmbushMarcSpoke = false;
  private corruptionTransitionTimer = 0;
  private corruptionMarcFireCooldown = 0;
  private corruptionZachFireCooldown = 0;
  private corruptionDrivebyCooldown = 0;
  private corruptionMarcWeapon: WeaponRigAttachment | null = null;
  private corruptionZachWeapon: WeaponRigAttachment | null = null;
  private corruptionMiggyWeapon: WeaponRigAttachment | null = null;
  private nextCorruptedId = 900;
  private skylineMarkerGroup!: THREE.Group;
  private skylineMarkerRing!: THREE.Mesh;

  // Mission: "corruption becomes worse" (Downtown Financial Tower -> 50 Enemies -> Roof Heli -> 100 Enemies -> Other Tower)
  private corruptionWorsePhase:
    | 'available'
    | 'cutscene_intro'
    | 'building_fight'
    | 'go_to_roof'
    | 'heli_arrive'
    | 'heli_fight'
    | 'heli_land'
    | 'post_dialogue'
    | 'completed' = 'available';
  private downtownMarkerGroup!: THREE.Group;
  private downtownMarkerRing!: THREE.Mesh;
  private rooftopBeaconGroup!: THREE.Group;
  private rooftopBeaconRing!: THREE.Mesh;
  private rooftopBeaconMat!: THREE.MeshBasicMaterial;
  private rooftopBeaconRingMat!: THREE.MeshBasicMaterial;
  private nearElevatorPortal: ElevatorPortal | null = null;
  private elevatorCooldown = 0;
  private armyHeli: ArmyHelicopter | null = null;
  private escortHeli: ArmyHelicopter | null = null;
  private armyPilotRig: HumanoidRig | null = null;
  private armyGunnerRig: HumanoidRig | null = null;
  private escortPilotRig: HumanoidRig | null = null;
  private cwGroundSpawned = 0;
  private cwGroundKills = 0;
  private cwAirSpawned = 0;
  private cwAirKills = 0;
  private cwCutsceneTimer = 0;
  private cwCutsceneBeat = 0;
  private cwBeatTriggeredAt = 0;
  private cwHeliFlightTime = 0;
  private cwHeliFireCooldown = 0;
  private cwMiggyHeliCooldown = 0;
  private cwMarcGroundCooldown = 0;
  private cwZachGroundCooldown = 0;
  private cwMarcAirSpoke = false;
  private cwArmyKirsSpoke = false;
  private cwPostDialogueStep = 0;
  private cwPostDialogueTimer = 0;
  private cwHeliCleanupTimer = 0;
  private cwHeliStartPos = new THREE.Vector3();
  private cwHeliStartYaw = 0;
  private cwHeliAimPos = new THREE.Vector3();

  // Mission: "full of corrupt"
  private fullCorruptPhase:
    | 'available'
    | 'cutscene_intro'
    | 'building_fight'
    | 'go_to_roof'
    | 'roof_dialogue'
    | 'heli_arrive'
    | 'heli_fight'
    | 'heli_boss'
    | 'heli_explosion_dialogue'
    | 'helipad_clear'
    | 'heli_land_exhausted'
    | 'elevator_prompt'
    | 'elevator_cutscene'
    | 'going_home'
    | 'completed' = 'available';
  private fullCorruptMarkerGroup!: THREE.Group;
  private fullCorruptMarkerRing!: THREE.Mesh;
  private fcKirsRig: HumanoidRig | null = null;
  private fcMackenzieRig: HumanoidRig | null = null;
  private fcEnemyHeli: ArmyHelicopter | null = null;
  private fcEnemyHeliPassengers: HumanoidRig[] = [];
  private fcEnemyHeliHp = 900;
  private fcEnemyHeliMaxHp = 900;
  private fcEnemyHeliAngle = 0;
  private fcEnemyHeliFireCooldown = 0;
  private fcEnemyHeliOnFireTriggered = false;
  private fcGroundSpawned = 0;
  private fcGroundKills = 0;
  private fcAirSpawned = 0;
  private fcAirKills = 0;
  private fcHelipadSpawned = 0;
  private fcHelipadKills = 0;
  private fcCutsceneTimer = 0;
  private fcCutsceneBeat = 0;
  private fcBeatTriggeredAt = 0;
  private fcHeliFlightTime = 0;
  private fcMiggyGroundCooldown = 0;
  private fcZachGroundCooldown = 0;
  private fcElevatorCabin: THREE.Group | null = null;
  private fcPhoneMarc: THREE.Group | null = null;
  private fcPhoneMiggy: THREE.Group | null = null;
  private fcElevatorDisposables: { dispose: () => void }[] = [];
  private fcCrewCar: Vehicle | null = null;
  private fcTaxiCar: Vehicle | null = null;
  private fcTaxiDriverRig: HumanoidRig | null = null;
  private fcGoingHomeTimer = 0;
  private fcCrewStep = 0;
  private fcCrewSubTimer = 0;
  private fcCrewWayIdx = 0;
  private fcTaxiStep = 0;
  private fcTaxiWayIdx = 0;
  private fcCameraShake = 0;

  // Multiplayer Mode, Remote Players, Server-Scoped Autosave & Side Missions
  private multiplayerMode = false;
  private mpClient: PeerMultiplayerClient | null = null;
  private mpPlayerId: string | null = null;
  private mpServerCode: string | null = null;
  private mpServerName: string | null = null;
  private mpPlayerName = 'Player';
  private mpConnected = false;
  private mpLastAutosaveAt: string | null = null;
  private mpAutosaveTimer = 0;
  private mpLastSavedCash = 500;
  private mpLastSavedRespect = 0;
  private mpBigMoneyAnnounced = false;
  private mpChatMessages: MultiplayerChatMessage[] = [];
  private remotePlayers = new Map<
    string,
    {
      snapshot: RemotePlayerSnapshot;
      rig: HumanoidRig;
      weaponRig: WeaponRigAttachment;
      car: Vehicle | null;
      smoothPos: THREE.Vector3;
      smoothYaw: number;
    }
  >();
  private remotePlayerTagsCache: RemotePlayerTag[] = [];
  private multiplayerLeaderboardCache: MultiplayerLeaderboardEntry[] = [];
  private mpSideMissionId: 'vip_taxi' | 'harbor_bounty' | 'stash_run' | null = null;
  private mpSideMissionStep = 0;
  private mpSideBountyKills = 0;
  private mpSideMarkers: {
    id: 'vip_taxi' | 'harbor_bounty' | 'stash_run';
    title: string;
    x: number;
    z: number;
    reward: number;
    group: THREE.Group;
    ring: THREE.Mesh;
  }[] = [];
  private mpSideObjectiveGroup: THREE.Group | null = null;
  private mpSideObjectiveRing: THREE.Mesh | null = null;
  private mpSideVipRig: HumanoidRig | null = null;
  private mpSideVipPos = new THREE.Vector3();
  private mpSideVipInCar = false;
  private mpSideDisposables: { dispose: () => void }[] = [];

  // World entities
  private vehicles: Vehicle[] = [];
  private airplanes: Airplane[] = [];
  private pedestrians: Pedestrian[] = [];
  private nextVehicleId = 1;
  private nextAircraftId = 1;
  private activeSpeeches: ActiveNpcSpeech[] = [];
  private activeConversations: NpcConversation[] = [];
  private lastConvoScriptIdx = -1;
  private pairCheckTimer = 1.4;
  private ambientChatTimer = 3.5;
  private policeChatTimer = 4.5;
  private vehicleNoiseScanTimer = 0.2;
  private talkChoicePedId: number | null = null;
  private talkChoiceCrewId: CharacterId | null = null;
  private talkChoiceTimeout = 0;
  private pendingNpcReply: {
    pedId?: number;
    crewId?: CharacterId;
    mode: 'good' | 'shit';
    triggerAt: number;
    maxWaitAt: number;
  } | null = null;

  // Camera state
  private camYaw = Math.PI * 0.5;
  private camPitch = 0.28;
  private camPos = new THREE.Vector3(-50, 4, 26);
  private camTarget = new THREE.Vector3(-42, 1.5, 26);
  private mouseDragActive = false;
  private lastMouseLookTime = -10;

  // Input
  private keys: Record<string, boolean> = {};
  private virtualMoveX = 0; // -1 left .. +1 right
  private virtualMoveY = 0; // -1 back .. +1 forward
  private virtualSprint = false;
  private virtualThrottle = 0;
  private virtualSteer = 0;
  private virtualHandbrake = false;
  private virtualFlightPitch = 0;
  private punchCooldown = 0;
  private punchHitDelay = -1;
  private activeCamPointerId: number | null = null;
  private hudEmitTimer = 0;
  private blipsCache: MinimapBlip[] = [];
  private speechBubblesCache: ProjectedSpeechBubble[] = [];

  // Weapons & Weapon Wheel
  private weaponAttachment: WeaponRigAttachment;
  private tracers: TracerPool;
  private equippedWeapon: WeaponId = 'fists';
  private weaponAmmo: Record<WeaponId, { clip: number; reserve: number }> = {
    fists: { clip: 0, reserve: 0 },
    bat: { clip: 0, reserve: 0 },
    pistol: { clip: WEAPON_SPECS.pistol.clipSize, reserve: WEAPON_SPECS.pistol.startReserve },
    smg: { clip: WEAPON_SPECS.smg.clipSize, reserve: WEAPON_SPECS.smg.startReserve },
    shotgun: { clip: WEAPON_SPECS.shotgun.clipSize, reserve: WEAPON_SPECS.shotgun.startReserve },
    rifle: { clip: WEAPON_SPECS.rifle.clipSize, reserve: WEAPON_SPECS.rifle.startReserve },
    minigun: { clip: WEAPON_SPECS.minigun.clipSize, reserve: WEAPON_SPECS.minigun.startReserve },
  };
  private weaponWheelOpen = false;
  private wheelKeyDownAt = 0;
  private wheelHoveredWeapon: WeaponId | null = null;
  private reloadTimer = 0;
  private aimHoldTimer = 0;
  private rightMouseAim = false;
  private virtualAim = false;
  private leftMouseDown = false;
  private virtualFire = false;
  private meleeIsBat = false;
  private hitMarkerTimer = 0;
  private weaponSlotsCache: WeaponHudSlot[] = [];

  // Character Wheel, Police Shooters, Robbers & Phone
  private characterWheelOpen = false;
  private charWheelKeyDownAt = 0;
  private wheelHoveredCharacter: CharacterId | null = null;
  private characterProfilesCache: CharacterHudProfile[] = toCharacterHudProfiles();
  private policeCarWeapons = new Map<number, WeaponRigAttachment>();
  private policeCarFireTimers = new Map<number, number>();
  private nextPoliceId = 500;
  private phoneOpen = false;
  private robberSpawnTimer = 18;
  private nextRobberId = 700;
  private latestRobberyEvent: RobberyEventFeedItem | null = null;
  private robberySeq = 1;
  private robberDisposables: { dispose: () => void }[] = [];
  private videoRecordCanvas: HTMLCanvasElement | null = null;
  private videoRecordCtx: CanvasRenderingContext2D | null = null;
  private videoRecordFilter: CameraFilter = 'normal';
  private mediaRecorder: MediaRecorder | null = null;
  private recordedChunks: BlobPart[] = [];
  private recordStartedAt = 0;
  private recordPosterDataUrl = '';
  private recordSawRobbery = false;

  // Reusable scratch vectors
  private _v1 = new THREE.Vector3();
  private _v2 = new THREE.Vector3();
  private _v3 = new THREE.Vector3();
  private _projVec = new THREE.Vector3();
  private _rayOrigin = new THREE.Vector3();
  private _rayDir = new THREE.Vector3();
  private _muzzlePos = new THREE.Vector3();
  private _hitPos = new THREE.Vector3();
  private _q1 = new THREE.Quaternion();

  constructor(
    container: HTMLElement,
    onHudUpdate: (hud: HudSnapshot) => void,
    options?: {
      startInMenu?: boolean;
      initialVolume?: number;
      initialQualityPreset?: QualityPreset;
    },
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.menuHolding = Boolean(options?.startInMenu);
    if (typeof options?.initialVolume === 'number') {
      this.audio.setMasterVolume(options.initialVolume);
    }
    this.qualityPreset = options?.initialQualityPreset ?? 'auto';

    // 1. Software WebGL detection
    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.qualityTier = this.isSoftwareGl
      ? 'low'
      : resolveQualityPreset(this.qualityPreset);
    const initialTier = this.qualityTier;
    const lowShader = this.isLowShaderMode();
    const castShadows = this.shouldCastShadows();

    // 2. Renderer setup
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && initialTier === 'high',
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(this.getTargetPixelRatio());
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = castShadows;
    this.renderer.shadowMap.type =
      initialTier === 'medium' ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    // 3. Scene, Camera, Atmosphere & Studio PMREM Reflections
    this.scene = new THREE.Scene();
    const skyColor = new THREE.Color(0x9ec5e6);
    this.scene.background = skyColor;
    this.scene.fog = new THREE.FogExp2(0x9ec5e6, 0.0024);

    this.camera = new THREE.PerspectiveCamera(
      62,
      width / height,
      0.2,
      initialTier === 'low' ? 680 : initialTier === 'medium' ? 920 : 1350,
    );

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(
      new RoomEnvironment(),
      0.04,
    ).texture;
    pmremGenerator.dispose();

    // 4. Warm Sun + Cool Sky Hemisphere Lighting
    const hemi = new THREE.HemisphereLight(0xbae6fd, 0x57534e, 0.72);
    this.hemiLight = hemi;
    this.scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight(0xfff3d6, 1.85);
    this.sunLight.position.set(60, 95, 45);
    this.sunLight.castShadow = castShadows;
    const initShadowMap = initialTier === 'medium' ? 1024 : 2048;
    this.sunLight.shadow.mapSize.set(initShadowMap, initShadowMap);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 220;
    const d = initialTier === 'medium' ? 38 : 55;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.45);
    rimLight.position.set(-70, 40, -60);
    this.rimLight = rimLight;
    this.scene.add(rimLight);

    this.playerHeadlight = new THREE.SpotLight(
      0xfffbeb,
      0,
      58,
      Math.PI * 0.25,
      0.55,
      1.35,
    );
    this.playerHeadlight.castShadow = false;
    this.scene.add(this.playerHeadlight);
    this.scene.add(this.playerHeadlight.target);

    // 5. Textures, World, Atmosphere & Particles
    this.textures = createProceduralTextures(
      this.renderer.capabilities.getMaxAnisotropy(),
      initialTier === 'low',
    );
    this.world = buildSanPalmaWorld(
      this.textures,
      this.isSoftwareGl,
      lowShader,
      castShadows,
    );
    this.scene.add(this.world.group);

    this.atmosphere = new AtmosphereSystem(this.textures.lightGlow);
    this.scene.add(this.atmosphere.skyGroup);
    this.scene.add(this.atmosphere.rainLines);

    this.particles = new PooledParticles(140);
    this.scene.add(this.particles.group);

    // 6. Playable Protagonists Crew (Marc, Miggy, Zach)
    this.characterRigs = {
      marc: new HumanoidRig(
        CHARACTER_SPECS.marc.appearance,
        this.textures.contactShadow,
        castShadows,
      ),
      miggy: new HumanoidRig(
        CHARACTER_SPECS.miggy.appearance,
        this.textures.contactShadow,
        castShadows,
      ),
      zach: new HumanoidRig(
        CHARACTER_SPECS.zach.appearance,
        this.textures.contactShadow,
        castShadows,
      ),
    };
    for (const id of CHARACTER_ORDER) {
      this.characterRigs[id].setFitnessLevel(this.characterFitness[id]);
      this.characterRigs[id].setClothingStyle(this.characterClothes[id]);
      this.scene.add(this.characterRigs[id].ragdollGroup);
    }
    this.protagonistStates = this.createInitialProtagonistStates();
    this.playerRig = this.characterRigs[this.activeCharacter];
    this.playerPos.copy(this.protagonistStates[this.activeCharacter].pos);
    this.playerYaw = this.protagonistStates[this.activeCharacter].yaw;
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.scene.add(this.playerRig.root);

    this.weaponAttachment = new WeaponRigAttachment();
    this.playerRig.weaponMount.add(this.weaponAttachment.root);
    this.weaponAttachment.setEquipped(this.equippedWeapon);

    this.tracers = new TracerPool(36);
    this.scene.add(this.tracers.group);

    // 6b. 3D Mission Markers & Tour Checkpoint Beacon
    this.initMissionMarkers();

    this.corruptionMarcWeapon = new WeaponRigAttachment();
    this.corruptionMarcWeapon.setEquipped('rifle');
    this.corruptionMarcWeapon.root.visible = false;
    this.corruptionZachWeapon = new WeaponRigAttachment();
    this.corruptionZachWeapon.setEquipped('smg');
    this.corruptionZachWeapon.root.visible = false;
    this.corruptionMiggyWeapon = new WeaponRigAttachment();
    this.corruptionMiggyWeapon.setEquipped('rifle');
    this.corruptionMiggyWeapon.root.visible = false;

    // 7. Spawn Parked Hero Vehicles + AI Traffic + Pedestrians
    this.spawnInitialWorldPopulation();

    // 7b. Stage Opening Intro Cutscene (Crouching behind SUV -> Shootout -> Escape)
    this.startIntroCutscene();
    this.applyQualitySettings(true);
    this.updateInteriorLightsVisibility(this.camTarget.x, this.camTarget.z);

    // Pre-warm shaders on higher-tier GPUs
    if (!this.isSoftwareGl && initialTier !== 'low') {
      this.renderer.compile(this.scene, this.camera);
    }

    // 8. Bind Events & Start Loop (or hold static frame while in Main Menu / Loading)
    this.timer.connect(document);
    this.bindEvents();
    this.emitHud();
    if (this.menuHolding) {
      this.renderer.render(this.scene, this.camera);
    } else {
      this.startLoop();
    }
  }

  private getTargetPixelRatio(): number {
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    if (this.isSoftwareGl || this.qualityTier === 'low') return 1;
    if (this.qualityTier === 'medium') return Math.min(dpr, 1.25);
    return Math.min(dpr, 1.75);
  }

  private isLowShaderMode(): boolean {
    return this.isSoftwareGl || this.qualityTier !== 'high';
  }

  private shouldCastShadows(): boolean {
    return !this.isSoftwareGl && this.qualityTier !== 'low';
  }

  private spawnVehicle(
    type: VehicleType,
    color: number,
    x: number,
    z: number,
    yaw: number,
    aiMode: 'parked' | 'traffic' | 'police',
    axis: 'x' | 'z' = 'z',
    dir: 1 | -1 = 1,
  ): Vehicle {
    const v = new Vehicle(
      this.nextVehicleId++,
      type,
      color,
      this.textures.contactShadow,
      this.isSoftwareGl,
      this.isLowShaderMode(),
      this.shouldCastShadows(),
    );
    v.pos.set(x, this.world.query.getGroundHeight(x, z), z);
    v.yaw = yaw;
    v.aiMode = aiMode;
    v.aiAxis = axis;
    v.aiDir = dir;
    v.aiTargetSpeed =
      type === 'sports' || type === 'sportbike' ? 16 : type === 'police' ? 22 : 12;
    v.root.position.copy(v.pos);
    v.root.rotation.y = yaw;

    if (aiMode === 'traffic' || aiMode === 'police') {
      const appearance: HumanoidAppearance =
        type === 'police' || aiMode === 'police'
          ? {
              skinColor: v.id % 2 === 0 ? 0xf1c27d : 0xe0ac69,
              shirtColor: 0x1e3a8a,
              pantsColor: 0x0f172a,
              shoeColor: 0x111827,
              hairColor: 0x1c1917,
              gender: v.id % 3 === 0 ? 'female' : 'male',
              hairStyle: v.id % 3 === 0 ? 'ponytail' : 'short',
              hasSunglasses: true,
              isPolice: true,
            }
          : PED_PALETTE[v.id % PED_PALETTE.length];

      const driverRig = new HumanoidRig(
        appearance,
        this.textures.contactShadow,
        false,
      );
      v.driver = type === 'police' || aiMode === 'police' ? 'police' : 'npc';
      v.npcDriverRig = driverRig;
      v.driverSeat.add(driverRig.root);
      driverRig.root.position.set(0, -0.32, 0);
      driverRig.root.rotation.set(0, 0, 0);
      driverRig.updateAnimation(
        'drive',
        0.5,
        v.isMotorcycle ? 10 : 0,
        0,
        0,
        0,
        false,
        false,
        false,
        null,
        this.getVehicleDriveStyle(v),
      );
      this.scene.add(driverRig.ragdollGroup);

      // Police cruisers also carry an armed passenger officer who aims a gun at the player!
      if (type === 'police') {
        const passengerRig = new HumanoidRig(
          {
            skinColor: v.id % 2 === 0 ? 0xe0ac69 : 0xc68642,
            shirtColor: 0x1e3a8a,
            pantsColor: 0x0f172a,
            shoeColor: 0x111827,
            hairColor: 0x1c1917,
            gender: v.id % 4 === 0 ? 'female' : 'male',
            hairStyle: v.id % 4 === 0 ? 'ponytail' : 'short',
            hasSunglasses: false,
            isPolice: true,
          },
          this.textures.contactShadow,
          false,
        );
        const gunAttach = new WeaponRigAttachment();
        gunAttach.setEquipped('pistol');
        passengerRig.weaponMount.add(gunAttach.root);
        passengerRig.setWeaponPose('oneHand', false, 0, false, 0);

        v.npcPassengerRig = passengerRig;
        v.passengerSeat.add(passengerRig.root);
        passengerRig.root.position.set(0, -0.32, 0);
        passengerRig.root.rotation.set(0, 0, 0);
        passengerRig.updateAnimation('drive', 0.016, 0, 0, 0, 0);
        this.scene.add(passengerRig.ragdollGroup);
        this.policeCarWeapons.set(v.id, gunAttach);
        this.policeCarFireTimers.set(v.id, 0.7 + Math.random() * 0.6);
      }
    }

    this.scene.add(v.root);
    this.vehicles.push(v);
    return v;
  }

  private spawnAircraft(
    type: AircraftType,
    primaryColor: number,
    accentColor: number,
    x: number,
    z: number,
    yaw: number,
  ): Airplane {
    const plane = new Airplane(
      this.nextAircraftId++,
      type,
      primaryColor,
      accentColor,
      this.textures.contactShadow,
      this.isSoftwareGl,
      this.isLowShaderMode(),
      this.shouldCastShadows(),
    );
    const groundY = this.world.query.getGroundHeight(x, z);
    plane.pos.set(x, groundY, z);
    plane.yaw = yaw;
    plane.root.position.copy(plane.pos);
    plane.root.rotation.y = yaw;
    this.scene.add(plane.root);
    this.airplanes.push(plane);
    return plane;
  }

  private spawnWalkingPoliceOfficer(x: number, z: number, yaw: number): Pedestrian {
    const id = this.nextPoliceId++;
    const isFemale = id % 4 === 0;
    const appearance: HumanoidAppearance = {
      skinColor: id % 3 === 0 ? 0xe0ac69 : id % 2 === 0 ? 0xf1c27d : 0xc68642,
      shirtColor: 0x1e3a8a,
      pantsColor: 0x0f172a,
      shoeColor: 0x111827,
      hairColor: 0x1c1917,
      gender: isFemale ? 'female' : 'male',
      hairStyle: isFemale ? 'ponytail' : 'short',
      hasSunglasses: id % 2 === 0,
      isPolice: true,
    };
    const rig = new HumanoidRig(
      appearance,
      this.textures.contactShadow,
      this.shouldCastShadows(),
    );
    const py = this.world.query.getGroundHeight(x, z);
    rig.root.position.set(x, py, z);
    rig.root.rotation.y = yaw;

    const gunAttach = new WeaponRigAttachment();
    const gunId: WeaponId = this.wantedLevel >= 3 ? 'rifle' : 'pistol';
    gunAttach.setEquipped(gunId);
    rig.weaponMount.add(gunAttach.root);
    rig.setWeaponPose(
      WEAPON_SPECS[gunId].holdMode,
      false,
      0,
      false,
      0,
    );

    this.scene.add(rig.root);
    this.scene.add(rig.ragdollGroup);

    const officer: Pedestrian = {
      id,
      rig,
      gender: rig.gender,
      pos: new THREE.Vector3(x, py, z),
      vel: new THREE.Vector3(),
      yaw,
      targetYaw: yaw,
      speed: 1.75,
      state: 'walk',
      panicTimer: 0,
      wanderTimer: 2.5 + Math.random() * 3,
      getUpTimer: 0,
      alive: true,
      hitCooldown: 0,
      talkCooldown: 1 + Math.random() * 2,
      talkPauseTimer: 0,
      convoPartnerId: null,
      isActivelySpeakingUntil: 0,
      stationary: false,
      isPolice: true,
      hp: 100,
      maxHp: 100,
      weaponAttachment: gunAttach,
      equippedGun: gunId,
      fireCooldown: 0.4 + Math.random() * 0.5,
      respawnTimer: 0,
    };
    this.pedestrians.push(officer);
    return officer;
  }

  private spawnInitialWorldPopulation(): void {
    // Parked sports, muscle cars & motorcycles near player spawn & landmarks
    this.spawnVehicle('sports', 0xef4444, -34, 24, Math.PI * 0.5, 'parked');
    this.spawnVehicle('sportbike', 0xdc2626, -28, 29, Math.PI * 0.35, 'parked');
    this.spawnVehicle('chopper', 0x18181b, -38, 21, Math.PI * 0.65, 'parked');
    this.spawnVehicle('muscle', 0xf59e0b, -34, 34, Math.PI * 0.5, 'parked');
    this.spawnVehicle('suv', 0x0f172a, -22, 24, -Math.PI * 0.5, 'parked');
    this.spawnVehicle('sports', 0x06b6d4, -54, 48, 0, 'parked');
    this.spawnVehicle('sportbike', 0x2563eb, -72, 38, Math.PI * 0.5, 'parked');
    this.spawnVehicle('taxi', 0xfacc15, -54, -46, Math.PI, 'parked');
    this.spawnVehicle('sedan', 0xe2e8f0, 30, -12, Math.PI * 0.5, 'parked');
    this.spawnVehicle('chopper', 0x991b1b, 46, -22, -Math.PI * 0.4, 'parked');
    this.spawnVehicle('muscle', 0x7c3aed, 54, 42, 0, 'parked');
    this.spawnVehicle('police', 0x0f172a, 6, 48, Math.PI, 'parked');
    // San Palma Police Dept. HQ (North Bay Civic Heights) parked cruisers
    this.spawnVehicle('police', 0x0f172a, 18, -250, 0, 'parked');
    this.spawnVehicle('police', 0x0f172a, 42, -250, 0, 'parked');
    // San Palma General Hospital (South Bay Medical District) parked EMS Ambulance
    this.spawnVehicle('ambulance', 0xf8fafc, 16, 250, Math.PI, 'parked');
    // Airport Terminal Taxi, Sports Car & Motorcycle awaiting pickup
    this.spawnVehicle('taxi', 0xfacc15, 244, 67, Math.PI * 0.5, 'parked');
    this.spawnVehicle('sports', 0x10b981, 268, 67, Math.PI * 0.5, 'parked');
    this.spawnVehicle('sportbike', 0xf97316, 255, 67, Math.PI * 0.5, 'parked');
    // Eastside Industrial (near Miggy & Reunion Mission) + Uptown Skyline (near Zach) parked rides
    this.spawnVehicle('muscle', 0xf97316, 124, 24, 0, 'parked');
    this.spawnVehicle('chopper', 0x0f172a, 118, 18, Math.PI * 0.25, 'parked');
    this.spawnVehicle('suv', 0x1e293b, 158, 144, -Math.PI * 0.5, 'parked');
    this.spawnVehicle('sports', 0x7c3aed, 72, -184, Math.PI * 0.5, 'parked');
    this.spawnVehicle('sportbike', 0x10b981, 66, -184, Math.PI * 0.5, 'parked');
    this.corruptionCar = this.spawnVehicle('suv', 0x0f172a, 90, -193, Math.PI * 0.5, 'parked');

    // Parked & Runway-Ready Aircraft Fleet at San Palma Int'l Airport (SPX)
    // 1. Cessna 172 Skyhawk inside Hangar 1 (facing South out onto the Apron)
    this.spawnAircraft('cessna', 0xf8fafc, 0x0284c7, 344, 90, 0);
    // 2. Eagle Stunt Biplane inside Hangar 2 (facing South)
    this.spawnAircraft('biplane', 0xdc2626, 0xfacc15, 382, 90, 0);
    // 3. Boeing 737-800 Airliner parked at Terminal Gate 1
    this.spawnAircraft('boeing', 0xf8fafc, 0x0369a1, 240, 128, Math.PI * 0.15);
    // 4. Learjet 45 Executive parked at VIP Terminal Gate 2
    this.spawnAircraft('jet', 0xf1f5f9, 0x0f172a, 278, 124, Math.PI * 0.25);
    // 5. Boeing 737-800 lined up on Main Runway 09 Threshold (facing East for immediate takeoff!)
    this.spawnAircraft('boeing', 0xf8fafc, 0xef4444, 244, 216, Math.PI * 0.5);
    // 6. Cessna 172 Skyhawk on GA Crosswind Runway 36 Apron (facing South)
    this.spawnAircraft('cessna', 0xfef3c7, 0x059669, 426, 108, 0);

    // Moving AI Traffic Cars, Motorcycles & Patrolling SPPD Cruisers across expanded city avenues
    const trafficDefs: [VehicleType, number, number, 'x' | 'z', 1 | -1][] = [
      ['taxi', -60, -80, 'z', 1],
      ['sedan', -60, 90, 'z', -1],
      ['sportbike', -60, 118, 'z', 1],
      ['police', -60, 52, 'z', -1],
      ['sports', 0, -190, 'z', 1],
      ['chopper', 0, -45, 'z', -1],
      ['suv', 0, 75, 'z', -1],
      ['muscle', 60, -30, 'z', 1],
      ['police', 60, -90, 'z', 1],
      ['taxi', 60, 185, 'z', -1],
      ['sedan', 120, -150, 'z', 1],
      ['suv', 120, 140, 'z', -1],
      ['sports', 180, -90, 'z', 1],
      ['taxi', 240, -140, 'z', 1],
      ['sedan', 300, -80, 'z', -1],
      ['sports', -20, 0, 'x', 1],
      ['sportbike', 45, 0, 'x', -1],
      ['sedan', 140, 0, 'x', -1],
      ['taxi', -25, -180, 'x', 1],
      ['chopper', 85, -120, 'x', 1],
      ['muscle', 210, 60, 'x', -1],
      ['police', 60, -280, 'z', -1],
      ['sedan', 360, -140, 'z', 1],
      ['sports', 150, -300, 'x', 1],
      ['taxi', 40, 300, 'x', -1],
    ];

    trafficDefs.forEach(([type, x, z, axis, dir], idx) => {
      const laneOffset = dir === 1 ? 3.2 : -3.2;
      const sx = axis === 'z' ? x + laneOffset : x;
      const sz = axis === 'x' ? z - laneOffset : z;
      const yaw =
        axis === 'z'
          ? dir === 1
            ? 0
            : Math.PI
          : dir === 1
            ? Math.PI * 0.5
            : -Math.PI * 0.5;
      const color =
        type === 'taxi'
          ? 0xfacc15
          : CAR_COLORS[(idx * 3 + 1) % CAR_COLORS.length];
      this.spawnVehicle(type, color, sx, sz, yaw, 'traffic', axis, dir);
    });

    // Spawn 38 Pedestrians on sidewalks, boardwalk, Uptown, Expanded Districts & Airport Terminal Plaza
    for (let i = 0; i < 38; i++) {
      const appearance = PED_PALETTE[i % PED_PALETTE.length];
      const rig = new HumanoidRig(
        appearance,
        this.textures.contactShadow,
        false,
      );
      let px = -50 + ((i * 41) % 390);
      let pz = -280 + ((i * 59) % 560);
      // Avoid airport active runways for wandering peds
      if (px > 196 && pz > 68) {
        px = 238 + (i % 5) * 10;
        pz = 64;
      }
      // Keep on sidewalk edges near roads
      const nearestRx = this.nearestCoord(px, this.world.query.roadCoordsX);
      if (Math.abs(px - nearestRx) < 8 && !(px > 196 && pz > 62)) {
        px = nearestRx + (i % 2 === 0 ? 9.5 : -9.5);
      }
      if (i < 4) {
        px = -67 + (i % 2) * 3;
        pz = [-50, -34, 34, 62][i];
      } else if (i === 24) {
        px = -46.5;
        pz = 34.0;
      } else if (i === 25) {
        px = -44.8;
        pz = 34.9;
      } else if (i >= 30) {
        // Travelers outside Airport Terminal Drop-off
        px = 240 + (i - 30) * 11;
        pz = 71;
      }
      const py = this.world.query.getGroundHeight(px, pz);
      const yaw = (i * 1.3) % (Math.PI * 2);
      rig.root.position.set(px, py, pz);
      rig.root.rotation.y = yaw;
      this.scene.add(rig.root);
      this.scene.add(rig.ragdollGroup);

      this.pedestrians.push({
        id: i + 1,
        rig,
        gender: rig.gender,
        pos: new THREE.Vector3(px, py, pz),
        vel: new THREE.Vector3(),
        yaw,
        targetYaw: yaw,
        speed: 1.55 + (i % 3) * 0.25,
        state: 'walk',
        panicTimer: 0,
        wanderTimer: 2 + (i % 5),
        getUpTimer: 0,
        alive: true,
        hitCooldown: 0,
        talkCooldown: i >= 24 ? 0 : (i % 4) * 1.5,
        talkPauseTimer: 0,
        convoPartnerId: null,
        isActivelySpeakingUntil: 0,
        stationary: false,
        hasUmbrella: i % 5 !== 0,
        loudNoiseCooldown: 0,
        startleTimer: 0,
        hp: 60,
        maxHp: 60,
      });
    }

    // Spawn 3 additional sidewalk pedestrians along Eastside Industrial near Kirs's Stand
    const industrialWalkers: [number, number, number][] = [
      [131, 112.5, Math.PI * 0.45],
      [158, 112.5, -Math.PI * 0.52],
      [131, 78, 0.2],
    ];
    industrialWalkers.forEach(([ix, iz, iyaw], idx) => {
      const appearance = PED_PALETTE[(idx + 3) % PED_PALETTE.length];
      const rig = new HumanoidRig(
        appearance,
        this.textures.contactShadow,
        false,
      );
      const iy = this.world.query.getGroundHeight(ix, iz);
      rig.root.position.set(ix, iy, iz);
      rig.root.rotation.y = iyaw;
      this.scene.add(rig.root);
      this.scene.add(rig.ragdollGroup);
      this.pedestrians.push({
        id: 50 + idx,
        rig,
        gender: rig.gender,
        pos: new THREE.Vector3(ix, iy, iz),
        vel: new THREE.Vector3(),
        yaw: iyaw,
        targetYaw: iyaw,
        speed: 1.65 + idx * 0.12,
        state: 'walk',
        panicTimer: 0,
        wanderTimer: 2.5 + idx,
        getUpTimer: 0,
        alive: true,
        hitCooldown: 0,
        talkCooldown: 2 + idx,
        talkPauseTimer: 0,
        convoPartnerId: null,
        isActivelySpeakingUntil: 0,
        stationary: false,
        hasUmbrella: true,
        loudNoiseCooldown: 0,
        startleTimer: 0,
        hp: 60,
        maxHp: 60,
      });
    });

    // Spawn Walking SPPD Patrol Officers on sidewalks, Uptown, Police HQ & Airport Terminal
    const patrolLocations: [number, number, number][] = [
      [-48, 12, 0.3],        // Ocean Beach Plaza patrol
      [-66, 52, Math.PI],    // Ocean Boardwalk patrol
      [-51, -18, 0.8],       // Ocean Ave café block
      [-9, 22, -0.4],        // Downtown Plaza
      [11, -22, Math.PI],    // Bank corner
      [51, 8, 0.2],          // Central Avenue
      [90, -170, 0.6],       // Uptown Skyline Boulevard
      [252, 70, Math.PI],    // Airport Terminal Security
      [26, -252, 0],         // San Palma Police Dept. HQ Entrance
      [26.4, -268.2, 0],     // Inside Police Station Dispatch Desk
    ];
    for (const [px, pz, pyaw] of patrolLocations) {
      this.spawnWalkingPoliceOfficer(px, pz, pyaw);
    }

    // Spawn Interior NPCs inside Café, Bank, Bay Motors Showroom, 24/7 Mart, Iron Gym & General Hospital
    const interiorNpcs: [number, number, number, boolean, number][] = [
      [-30, -34.2, 0, true, 1],             // Palma Beach Café barista (female)
      [-26.5, -24.5, 0.8, false, 0],        // Café patron (male)
      [22.6, -30, -Math.PI * 0.5, true, 5], // San Palma National Bank teller (female)
      [-25.5, 94.5, Math.PI, true, 4],      // Bay Motors mechanic (male)
      [15.4, 86.5, Math.PI * 0.5, true, 7], // 24/7 Mart clerk (female)
      [-23.2, -85.2, Math.PI, true, 6],     // San Palma Iron Gym trainer (male)
      [23.2, 265.4, Math.PI, true, 1],      // San Palma General Hospital ER Nurse (female)
    ];
    interiorNpcs.forEach(([ix, iz, iyaw, isStaff, paletteIdx], idx) => {
      const appearance = PED_PALETTE[paletteIdx % PED_PALETTE.length];
      const rig = new HumanoidRig(
        appearance,
        this.textures.contactShadow,
        false,
      );
      const iy = this.world.query.getGroundHeight(ix, iz);
      rig.root.position.set(ix, iy, iz);
      rig.root.rotation.y = iyaw;
      this.scene.add(rig.root);
      this.scene.add(rig.ragdollGroup);
      this.pedestrians.push({
        id: 100 + idx,
        rig,
        gender: rig.gender,
        pos: new THREE.Vector3(ix, iy, iz),
        vel: new THREE.Vector3(),
        yaw: iyaw,
        targetYaw: iyaw,
        speed: 1.5,
        state: 'idle',
        panicTimer: 0,
        wanderTimer: 4,
        getUpTimer: 0,
        alive: true,
        hitCooldown: 0,
        talkCooldown: 0,
        talkPauseTimer: 0,
        convoPartnerId: null,
        isActivelySpeakingUntil: 0,
        stationary: isStaff,
        hasUmbrella: !isStaff,
        loudNoiseCooldown: 0,
        startleTimer: 0,
        hp: 60,
        maxHp: 60,
      });
    });

    // Spawn 2 Secret Store Robbers keeping it hidden outside until they enter their target stores
    this.spawnSecretRobber('cafe', true);
    this.spawnSecretRobber('mart', false);

    // Spawn Kirs behind her Eastside Industrial Lemonade Stand
    const stand = this.world.query.lemonadeStand;
    if (stand) {
      this.kirsRig = new HumanoidRig(
        {
          skinColor: 0xf1c27d,
          shirtColor: 0xfacc15,
          pantsColor: 0x1d4ed8,
          shoeColor: 0xf8fafc,
          hairColor: 0x3b2314,
          gender: 'female',
          hairStyle: 'ponytail',
        },
        this.textures.contactShadow,
        false,
      );
      this.kirsPos.set(stand.vendorX, stand.y, stand.vendorZ);
      this.kirsYaw = stand.vendorYaw;
      this.kirsRig.root.position.copy(this.kirsPos);
      this.kirsRig.root.rotation.set(0, this.kirsYaw, 0);
      this.scene.add(this.kirsRig.root);

      // Kirsney's Lemonade Delivery Scooter with lemonade box strapped on the rear rack
      this.kirsScooter = this.spawnVehicle(
        'scooter',
        0xfacc15,
        141.2,
        110.6,
        -Math.PI * 0.38,
        'parked',
      );
      this.ownedVehicleIds.add(this.kirsScooter.id);
    }
  }

  private getStoreOutsidePoint(zone: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
    doorX: number;
    doorZ: number;
  }): { x: number; z: number } {
    if (zone.doorZ >= zone.maxZ - 1.2) {
      return { x: zone.doorX, z: zone.doorZ + 3.4 };
    }
    if (zone.doorZ <= zone.minZ + 1.2) {
      return { x: zone.doorX, z: zone.doorZ - 3.4 };
    }
    return { x: zone.doorX - 3.4, z: zone.doorZ };
  }

  private getCashierIdForStore(zoneId: string): number {
    if (zoneId === 'cafe') return 100;
    if (zoneId === 'bank') return 102;
    if (zoneId === 'showroom') return 103;
    return 104;
  }

  private spawnSecretRobber(preferredZoneId?: string, startNear = false): void {
    if (this.isAnyMissionActive()) return;
    const zones = this.world.query.interiors.filter((z) => z.id !== 'gym');
    if (zones.length === 0) return;
    const zone =
      zones.find((z) => z.id === preferredZoneId) ??
      zones[Math.floor(Math.random() * zones.length)];
    const cashierId = this.getCashierIdForStore(zone.id);
    const outPt = this.getStoreOutsidePoint(zone);

    // Spawn naturally on sidewalk/plaza outside the store (keeping robbery secret!)
    const offsetSide = (Math.random() < 0.5 ? -1 : 1) * (startNear ? 6.5 : 14 + Math.random() * 10);
    const distBack = startNear ? 12 : 22 + Math.random() * 10;
    const dirX = outPt.x - zone.doorX;
    const dirZ = outPt.z - zone.doorZ;
    const len = Math.hypot(dirX, dirZ) || 1;
    const ux = dirX / len;
    const uz = dirZ / len;
    const px = THREE.MathUtils.clamp(
      outPt.x + ux * distBack + -uz * offsetSide,
      this.world.query.beachLineX + 12,
      this.world.query.worldMaxX - 12,
    );
    const pz = THREE.MathUtils.clamp(
      outPt.z + uz * distBack + ux * offsetSide,
      this.world.query.worldMinZ + 12,
      this.world.query.worldMaxZ - 12,
    );
    const py = this.world.query.getGroundHeight(px, pz);

    const robberAppearances: HumanoidAppearance[] = [
      {
        skinColor: 0xc68642,
        shirtColor: 0x334155,
        pantsColor: 0x0f172a,
        shoeColor: 0x111827,
        hairColor: 0x18181b,
        gender: 'male',
        hairStyle: 'short',
      },
      {
        skinColor: 0xe0ac69,
        shirtColor: 0x3f3f46,
        pantsColor: 0x1e293b,
        shoeColor: 0x0f172a,
        hairColor: 0x27272a,
        gender: 'male',
        hairStyle: 'short',
      },
    ];
    const appearance = robberAppearances[this.nextRobberId % robberAppearances.length];
    const rig = new HumanoidRig(appearance, this.textures.contactShadow, this.shouldCastShadows());

    // Attach concealed dark ski mask on head & loot duffel bag on torso (hidden until inside store!)
    const maskMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.92,
      metalness: 0.04,
    });
    const bagMat = new THREE.MeshStandardMaterial({
      color: 0x14532d,
      roughness: 0.85,
      metalness: 0.08,
    });
    const maskGroup = new THREE.Group();
    const maskHoodGeo = new THREE.SphereGeometry(0.128, 12, 10);
    const maskWrapGeo = new THREE.CylinderGeometry(0.115, 0.112, 0.11, 10);
    const bagGeo = new THREE.BoxGeometry(0.16, 0.34, 0.24);
    this.robberDisposables.push(maskMat, bagMat, maskHoodGeo, maskWrapGeo, bagGeo);

    const hood = new THREE.Mesh(maskHoodGeo, maskMat);
    hood.scale.set(0.95, 1.15, 1.02);
    hood.position.set(0, 0.175, -0.005);
    const wrap = new THREE.Mesh(maskWrapGeo, maskMat);
    wrap.position.set(0, 0.12, 0.015);
    maskGroup.add(hood, wrap);
    maskGroup.visible = false;
    rig.head.add(maskGroup);

    const bagMesh = new THREE.Mesh(bagGeo, bagMat);
    bagMesh.position.set(-0.08, 0.24, -0.18);
    bagMesh.rotation.z = 0.24;
    bagMesh.visible = false;
    rig.torso.add(bagMesh);

    const gunAttach = new WeaponRigAttachment();
    gunAttach.setEquipped('pistol');
    gunAttach.root.visible = false; // Weapon kept concealed until inside store!
    rig.weaponMount.add(gunAttach.root);

    const yaw = Math.atan2(outPt.x - px, outPt.z - pz);
    rig.root.position.set(px, py, pz);
    rig.root.rotation.y = yaw;
    this.scene.add(rig.root);
    this.scene.add(rig.ragdollGroup);

    const id = this.nextRobberId++;
    this.pedestrians.push({
      id,
      rig,
      gender: rig.gender,
      pos: new THREE.Vector3(px, py, pz),
      vel: new THREE.Vector3(),
      yaw,
      targetYaw: yaw,
      speed: 1.78,
      state: 'walk',
      panicTimer: 0,
      wanderTimer: 4,
      getUpTimer: 0,
      alive: true,
      hitCooldown: 0,
      talkCooldown: 2,
      talkPauseTimer: 0,
      convoPartnerId: null,
      isActivelySpeakingUntil: 0,
      stationary: false,
      isRobber: true,
      robberPhase: 'approaching',
      robberTargetZoneId: zone.id,
      robberCashierId: cashierId,
      robberPhaseTimer: 0,
      robberWayStep: 0,
      robberMaskMesh: maskGroup,
      robberBagMesh: bagMesh,
      robberRewarded: false,
      robberReported: false,
      hp: 95,
      maxHp: 95,
      weaponAttachment: gunAttach,
      equippedGun: 'pistol',
      fireCooldown: 0.9,
    });
  }

  private nearestCoord(val: number, list: number[]): number {
    let best = list[0];
    let bestD = Infinity;
    for (let i = 0; i < list.length; i++) {
      const d = Math.abs(val - list[i]);
      if (d < bestD) {
        bestD = d;
        best = list[i];
      }
    }
    return best;
  }

  private bindEvents(): void {
    const canvas = this.renderer.domElement;

    const onKeyDown = (e: KeyboardEvent) => {
      if (this.menuHolding) return;
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      this.audio.unlock();
      if (
        ['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(
          e.code,
        )
      ) {
        e.preventDefault();
      }
      const wasDown = this.keys[e.code];
      this.keys[e.code] = true;

      if (!wasDown) {
        if (this.introActive) {
          if (e.code === 'Escape') {
            this.skipIntroCutscene();
          }
          return;
        }
        if (this.deathCutsceneActive) {
          if (e.code === 'Escape') {
            this.respawnPlayer();
          }
          return;
        }
        if (this.industrialTourPhase === 'cutscene' || this.corruptionPhase === 'cutscene') {
          if (e.code === 'Escape') {
            this.skipReunionCutscene();
          }
          return;
        }
        if (this.clothesShopOpen) {
          if (e.code === 'Escape') {
            this.closeClothesShop();
          }
          return;
        }
        if (e.code === 'KeyP') {
          this.setPhoneOpen(!this.phoneOpen);
        } else if (e.code === 'KeyQ' || e.code === 'Tab') {
          this.characterWheelOpen = false;
          this.phoneOpen = false;
          if (this.weaponWheelOpen) {
            this.weaponWheelOpen = false;
            this.wheelKeyDownAt = 0;
          } else if (!this.wasted) {
            this.weaponWheelOpen = true;
            this.wheelKeyDownAt = performance.now();
            this.wheelHoveredWeapon = this.equippedWeapon;
          }
          this.emitHud();
        } else if (e.code === 'KeyG') {
          this.weaponWheelOpen = false;
          this.phoneOpen = false;
          if (this.characterWheelOpen) {
            this.characterWheelOpen = false;
            this.charWheelKeyDownAt = 0;
          } else if (!this.wasted && this.playerLocomotion !== 'ragdoll') {
            this.characterWheelOpen = true;
            this.charWheelKeyDownAt = performance.now();
            this.wheelHoveredCharacter = this.activeCharacter;
          }
          this.emitHud();
        } else if (e.code === 'Digit1') {
          if (this.characterWheelOpen) {
            this.selectCharacter('marc');
          } else if (
            !this.phoneOpen &&
            (this.talkChoicePedId !== null || this.talkChoiceCrewId !== null)
          ) {
            this.selectTalkOption('good');
          } else if (!this.phoneOpen) {
            this.selectWeapon('fists');
          }
        } else if (e.code === 'Digit2') {
          if (this.characterWheelOpen) {
            this.selectCharacter('miggy');
          } else if (
            !this.phoneOpen &&
            (this.talkChoicePedId !== null || this.talkChoiceCrewId !== null)
          ) {
            this.selectTalkOption('shit');
          } else if (!this.phoneOpen) {
            this.selectWeapon('bat');
          }
        } else if (e.code === 'Digit3') {
          if (this.characterWheelOpen) {
            this.selectCharacter('zach');
          } else if (!this.phoneOpen) {
            this.selectWeapon('pistol');
          }
        } else if (e.code === 'Digit4' && !this.phoneOpen) {
          this.selectWeapon('smg');
        } else if (e.code === 'Digit5' && !this.phoneOpen) {
          this.selectWeapon('shotgun');
        } else if (e.code === 'Digit6' && !this.phoneOpen) {
          this.selectWeapon('rifle');
        } else if (e.code === 'Digit7' && !this.phoneOpen) {
          this.selectWeapon('minigun');
        } else if (e.code === 'KeyX' && !this.phoneOpen) {
          this.triggerReload();
        } else if (e.code === 'KeyZ' && !this.phoneOpen) {
          this.toggleAim();
        } else if (e.code === 'KeyF' && !this.phoneOpen) {
          this.handleInteractVehicle();
        } else if (e.code === 'KeyE' && !this.phoneOpen) {
          if (this.playerAircraft) {
            // Reserved for Pitch Down (Dive) while flying; use [F] to exit/eject
          } else if (this.isInHeliGunnerMode()) {
            this.fireHelicopterMg();
          } else if (this.playerVehicle && this.playerVehicle === this.kirsScooter && this.canInteractKirsMission) {
            this.interactKirsScooterMission();
          } else if (!this.playerVehicle && this.nearSavePoint) {
            this.saveGameAtSafehouse();
          } else if (!this.playerVehicle && this.nearHospitalAid) {
            this.healAtHospital();
          } else if (!this.playerVehicle && this.nearClothesShop) {
            this.openClothesShop();
          } else if (!this.playerVehicle && this.nearLemonadeStand) {
            this.interactLemonadeStand();
          } else if (!this.playerVehicle && this.nearElevatorPortal) {
            this.useElevatorPortal(this.nearElevatorPortal);
          } else if (!this.playerVehicle && this.findNearestGymStation()) {
            this.triggerGymExercise();
          } else {
            this.handleInteractVehicle();
          }
        } else if (e.code === 'KeyT' && !this.phoneOpen) {
          this.triggerTalkNpc();
        } else if (
          e.code === 'KeyY' &&
          !this.phoneOpen &&
          (this.talkChoicePedId !== null || this.talkChoiceCrewId !== null)
        ) {
          this.selectTalkOption('good');
        } else if (
          (e.code === 'KeyC' ||
            e.code === 'ControlLeft' ||
            e.code === 'ControlRight') &&
          !this.phoneOpen
        ) {
          this.toggleCrouch();
        } else if (e.code === 'KeyV' && !this.phoneOpen) {
          this.toggleFirstPerson();
        } else if (e.code === 'KeyU' && !this.phoneOpen) {
          this.cycleTimeOfDay();
        } else if (e.code === 'KeyI' && !this.phoneOpen) {
          this.cycleWeather();
        } else if (e.code === 'KeyR' && !this.phoneOpen) {
          this.handleManualRagdoll();
        } else if (e.code === 'Space' && !this.phoneOpen) {
          this.handleJumpOrBrake();
        } else if (e.code === 'KeyH' && !this.phoneOpen) {
          this.handleHorn();
        } else if (
          e.code === 'KeyN' &&
          !this.phoneOpen &&
          !this.playerVehicle &&
          !this.playerAircraft &&
          (this.talkChoicePedId !== null || this.talkChoiceCrewId !== null)
        ) {
          this.selectTalkOption('shit');
        } else if (
          e.code === 'KeyN' &&
          !this.phoneOpen &&
          (this.playerVehicle || this.playerAircraft) &&
          !this.wasted
        ) {
          this.cycleRadioStation(e.shiftKey ? -1 : 1);
        } else if (
          e.code === 'KeyB' &&
          !this.phoneOpen &&
          (this.playerVehicle || this.playerAircraft) &&
          !this.wasted
        ) {
          this.cycleRadioStation(-1);
        } else if (
          e.code === 'Digit0' &&
          !this.phoneOpen &&
          (this.playerVehicle || this.playerAircraft) &&
          !this.wasted
        ) {
          this.toggleRadioPower();
        } else if (e.code === 'KeyJ' && !this.phoneOpen) {
          this.fireEquippedWeapon();
        } else if (
          e.code === 'Escape' &&
          (this.weaponWheelOpen ||
            this.characterWheelOpen ||
            this.phoneOpen ||
            this.talkChoicePedId !== null ||
            this.talkChoiceCrewId !== null)
        ) {
          this.weaponWheelOpen = false;
          this.characterWheelOpen = false;
          this.phoneOpen = false;
          this.closeTalkChoice();
          this.emitHud();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      this.keys[e.code] = false;
      if ((e.code === 'KeyQ' || e.code === 'Tab') && this.weaponWheelOpen) {
        const heldMs = performance.now() - this.wheelKeyDownAt;
        if (this.wheelKeyDownAt > 0 && heldMs > 240) {
          if (this.wheelHoveredWeapon) {
            this.selectWeapon(this.wheelHoveredWeapon);
          } else {
            this.weaponWheelOpen = false;
            this.emitHud();
          }
        }
      } else if (e.code === 'KeyG' && this.characterWheelOpen) {
        const heldMs = performance.now() - this.charWheelKeyDownAt;
        if (this.charWheelKeyDownAt > 0 && heldMs > 240) {
          if (this.wheelHoveredCharacter) {
            this.selectCharacter(this.wheelHoveredCharacter);
          } else {
            this.characterWheelOpen = false;
            this.emitHud();
          }
        }
      }
    };

    let lastPx = 0;
    let lastPy = 0;
    let downPx = 0;
    let downPy = 0;

    const onPointerDown = (e: PointerEvent) => {
      if (this.menuHolding || this.clothesShopOpen) return;
      this.audio.unlock();
      if (this.introActive) return;
      if (e.button === 2) {
        if (!this.wasted && !this.weaponWheelOpen && !this.characterWheelOpen && !this.phoneOpen) {
          if (this.playerVehicle && WEAPON_SPECS[this.equippedWeapon].category === 'melee') {
            this.equipDriveByFirearm();
          }
          this.rightMouseAim = true;
        }
        return;
      }
      if (e.button === 0 || e.pointerType === 'touch') {
        if (e.button === 0) {
          this.leftMouseDown = true;
          if (
            (this.rightMouseAim || this.isInHeliGunnerMode()) &&
            !this.weaponWheelOpen &&
            !this.characterWheelOpen &&
            !this.phoneOpen
          ) {
            this.fireEquippedWeapon();
          }
        }
        this.activeCamPointerId = e.pointerId;
        this.mouseDragActive = true;
        lastPx = e.clientX;
        lastPy = e.clientY;
        downPx = e.clientX;
        downPy = e.clientY;
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.button === 2) {
        this.rightMouseAim = false;
        return;
      }
      if (e.button === 0) {
        this.leftMouseDown = false;
      }
      if (this.introActive) {
        this.activeCamPointerId = null;
        this.mouseDragActive = false;
        return;
      }
      if (this.activeCamPointerId === e.pointerId) {
        const canQuickTapFire =
          !this.playerVehicle || WEAPON_SPECS[this.equippedWeapon].category !== 'melee';
        // Quick left-click on desktop (no drag, not already fired in ADS) fires/attacks
        if (
          e.pointerType === 'mouse' &&
          e.button === 0 &&
          !this.rightMouseAim &&
          !this.isInHeliGunnerMode() &&
          !this.weaponWheelOpen &&
          !this.characterWheelOpen &&
          !this.phoneOpen &&
          Math.hypot(e.clientX - downPx, e.clientY - downPy) < 6 &&
          canQuickTapFire
        ) {
          this.fireEquippedWeapon();
        }
        this.activeCamPointerId = null;
        this.mouseDragActive = false;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (this.menuHolding || this.introActive || this.clothesShopOpen) return;
      if (
        document.pointerLockElement === canvas ||
        (this.mouseDragActive && this.activeCamPointerId === e.pointerId)
      ) {
        const dx = e.movementX || (this.mouseDragActive ? e.clientX - lastPx : 0);
        const dy = e.movementY || (this.mouseDragActive ? e.clientY - lastPy : 0);
        lastPx = e.clientX;
        lastPy = e.clientY;
        this.camYaw -= dx * 0.0042;
        const minPitch =
          this.firstPerson || this.isInHeliGunnerMode() ? -0.95 : -0.18;
        this.camPitch = THREE.MathUtils.clamp(
          this.camPitch + dy * 0.0035,
          minPitch,
          1.15,
        );
        this.lastMouseLookTime = this.elapsed;
      }
    };

    const onResize = () => {
      if (this.disposed) return;
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setPixelRatio(this.getTargetPixelRatio());
      this.renderer.setSize(w, h);
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };

    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    const onWindowBlur = () => {
      this.rightMouseAim = false;
      this.leftMouseDown = false;
      this.virtualFire = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    window.addEventListener('resize', onResize);
    window.addEventListener('blur', onWindowBlur);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('webglcontextlost', onContextLost);

    this.cleanupListeners = () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('blur', onWindowBlur);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('webglcontextlost', onContextLost);
    };
  }

  private cleanupListeners: () => void = () => {};

  public respawnPlayer(): void {
    const spec = CHARACTER_SPECS[this.activeCharacter];
    const wasDeathCutscene = this.deathCutsceneActive;
    this.cleanupDeathCutscene();
    this.wasted = false;
    this.maxHealth = spec.maxHealth;
    this.health = spec.maxHealth;
    this.stamina = 100;
    this.wantedLevel = 0;
    this.wantedCooldown = 0;
    this.weaponWheelOpen = false;
    this.characterWheelOpen = false;
    this.phoneOpen = false;
    this.rightMouseAim = false;
    this.virtualAim = false;
    this.leftMouseDown = false;
    this.virtualFire = false;
    this.reloadTimer = 0;
    this.crouched = false;
    this.kirsDialoguePhase = 'idle';
    this.cancelVehicleTransition();
    this.bailDoorTimers.clear();
    if (this.playerVehicle) {
      this.playerVehicle.driverSeat.remove(this.playerRig.root);
      this.playerVehicle.driver = null;
      this.playerVehicle.setDriverDoorAngle(0);
    }
    if (this.playerAircraft) {
      this.playerAircraft.driverSeat.remove(this.playerRig.root);
      this.playerAircraft.driver = null;
    }
    if (this.playerRig.root.parent !== this.scene) {
      this.playerRig.root.parent?.remove(this.playerRig.root);
      this.scene.add(this.playerRig.root);
    }
    this.playerVehicle = null;
    this.playerAircraft = null;
    this.playerRig.setDoorReach(0);
    this.weaponAttachment.setEquipped(this.equippedWeapon);
    this.weaponAttachment.root.visible = this.equippedWeapon !== 'fists';
    this.radioBannerTimer = 0;
    this.audio.setVehicleRadio('off', false, false);
    this.playerRig.stopRagdoll();
    this.playerRig.root.visible = true;
    this.playerRig.animRoot.visible = true;
    this.playerRig.setFirstPersonHidden(this.firstPerson);
    const isMissionRetry =
      this.corruptionPhase === 'ambush_fight' ||
      this.corruptionPhase === 'driveby_hunt' ||
      this.corruptionPhase === 'done_marker';
    const [hx, hz] = [30, 251.5] as const;
    const hy = this.world.query.getGroundHeight(hx, hz);
    this.playerPos.set(hx, hy, hz);
    this.playerYaw = Math.PI;
    this.playerVel.set(0, 0, 0);
    this.playerLocomotion = 'idle';
    this.playerGrounded = true;
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.set(0, this.playerYaw, 0);
    this.playerRig.updateAnimation('idle', 0.016, 0, this.elapsed, 0, hy);
    this.camYaw = this.playerYaw;
    this.camPitch = this.firstPerson ? 0.04 : 0.28;
    this.snapCameraToPlayer();
    if (wasDeathCutscene) {
      this.introPostFadeDuration = 0.65;
      this.introPostFadePeak = 1;
      this.introFadeOpacity = 1;
      this.introPostFadeTimer = 0.65;
    } else {
      this.introPostFadeTimer = 0;
      this.introFadeOpacity = 0;
    }
    if (isMissionRetry) {
      this.resetCorruptionMissionToAvailable();
      this.showToast('Treated at San Palma General Hospital — return to Uptown Skyline to retry');
    } else {
      this.showToast(`${spec.name} treated at San Palma General Hospital`);
    }
  }

  private showToast(msg: string): void {
    this.toastMessage = msg;
    this.toastTimer = 2.8;
  }

  private addWanted(levelGain: number): void {
    if (this.isCorruptionWorseActive() || this.isFullCorruptCombatActive()) {
      this.wantedLevel = 0;
      this.wantedCooldown = 0;
      return;
    }
    const prev = this.wantedLevel;
    this.wantedLevel = Math.min(5, Math.max(this.wantedLevel, levelGain));
    if (levelGain >= 1 && this.wantedLevel === prev && this.wantedLevel < 5 && Math.random() < 0.35) {
      this.wantedLevel++;
    }
    this.wantedCooldown = 14;
    if (this.wantedLevel > 0) {
      // Any patrolling SPPD cruisers switch immediately to pursuit mode
      for (let i = 0; i < this.vehicles.length; i++) {
        const v = this.vehicles[i];
        if (v.spec.type === 'police' && v.driver === 'police' && !v.waterlogged) {
          v.aiMode = 'police';
        }
      }
    }
    if (this.wantedLevel > prev) {
      this.ensurePolicePursuitCount();
    }
  }

  private ensurePolicePursuitCount(): void {
    if (this.isCorruptionWorseActive() || this.isFullCorruptCombatActive()) return;
    const activePoliceCars = this.vehicles.filter((v) => v.aiMode === 'police').length;
    const desiredCars = Math.min(3, this.wantedLevel);
    if (activePoliceCars < desiredCars) {
      const coordsX = this.world.query.roadCoordsX;
      const coordsZ = this.world.query.roadCoordsZ;
      const spawnX = this.nearestCoord(this.playerPos.x + 65, coordsX);
      const spawnZ = this.nearestCoord(
        this.playerPos.z + (Math.random() > 0.5 ? 60 : -60),
        coordsZ,
      );
      const cop = this.spawnVehicle(
        'police',
        0x0f172a,
        spawnX,
        spawnZ,
        0,
        'police',
      );
      cop.vel.set(0, 0, 0);
    }

    // Ensure armed walking SPPD backup responds on foot as well
    const nearbyFootCops = this.pedestrians.filter(
      (p) =>
        p.isPolice &&
        p.alive &&
        p.pos.distanceTo(this.playerPos) < 75,
    ).length;
    const desiredFootCops = Math.min(4, 1 + this.wantedLevel);
    if (nearbyFootCops < desiredFootCops) {
      const angle = Math.random() * Math.PI * 2;
      const spawnDist = 34 + Math.random() * 14;
      const sx = THREE.MathUtils.clamp(
        this.playerPos.x + Math.cos(angle) * spawnDist,
        this.world.query.beachLineX + 18,
        this.world.query.worldMaxX - 12,
      );
      const sz = THREE.MathUtils.clamp(
        this.playerPos.z + Math.sin(angle) * spawnDist,
        this.world.query.worldMinZ + 12,
        this.world.query.worldMaxZ - 12,
      );
      const roadX = this.nearestCoord(sx, this.world.query.roadCoordsX);
      const sidewalkX = Math.abs(sx - roadX) < 7 ? roadX + 9.2 : sx;
      this.spawnWalkingPoliceOfficer(sidewalkX, sz, angle + Math.PI);
    }
  }

  private findNearestStealableVehicle(): Vehicle | null {
    let best: Vehicle | null = null;
    let bestDist = 4.4;
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (v === this.playerVehicle || v.waterlogged) continue;
      const d = Math.hypot(v.pos.x - this.playerPos.x, v.pos.z - this.playerPos.z);
      if (d < bestDist && Math.abs(v.pos.y - this.playerPos.y) < 2.8) {
        bestDist = d;
        best = v;
      }
    }
    return best;
  }

  private findNearestEnterableAircraft(): Airplane | null {
    let best: Airplane | null = null;
    let bestDist = Infinity;
    for (let i = 0; i < this.airplanes.length; i++) {
      const a = this.airplanes[i];
      if (a === this.playerAircraft || a.waterlogged) continue;
      const reach = Math.max(4.8, a.spec.wingspan * 0.48);
      const d = Math.hypot(a.pos.x - this.playerPos.x, a.pos.z - this.playerPos.z);
      if (d < reach && d < bestDist && Math.abs(a.pos.y - this.playerPos.y) < 4.5) {
        bestDist = d;
        best = a;
      }
    }
    return best;
  }

  private getVehicleDriveStyle(v: Vehicle): 'car' | 'sportbike' | 'chopper' {
    return v.spec.type === 'sportbike'
      ? 'sportbike'
      : v.spec.type === 'chopper' || v.spec.type === 'scooter'
        ? 'chopper'
        : 'car';
  }

  private cancelVehicleTransition(): void {
    const tr = this.vehicleTransition;
    if (!tr) return;
    tr.vehicle.setDriverDoorAngle(0);
    if (
      this.playerRig.root.parent !== this.scene &&
      this.playerVehicle !== tr.vehicle &&
      !this.playerAircraft
    ) {
      this.playerRig.root.parent?.remove(this.playerRig.root);
      this.scene.add(this.playerRig.root);
      const safeExit = tr.vehicle.getExitPosition(1);
      safeExit.y = Math.max(
        safeExit.y,
        this.world.query.getGroundHeight(safeExit.x, safeExit.z),
      );
      this.resolveCircleBuildings(safeExit, 0.42);
      this.playerPos.copy(safeExit);
      this.playerYaw = tr.vehicle.yaw;
      this.playerRig.root.position.copy(this.playerPos);
      this.playerRig.root.rotation.set(0, this.playerYaw, 0);
      this.playerRig.root.visible = true;
      this.playerRig.animRoot.visible = true;
    }
    if (tr.vehicle.driver === 'player' && this.playerVehicle !== tr.vehicle) {
      if (tr.phase === 'carjack' && !tr.hijackPulledDriver && tr.vehicle.npcDriverRig) {
        tr.vehicle.driver = tr.vehicle.spec.type === 'police' ? 'police' : 'npc';
        tr.vehicle.aiMode = tr.vehicle.spec.type === 'police' ? 'police' : 'traffic';
      } else {
        tr.vehicle.driver = null;
      }
    }
    this.playerRig.setDoorReach(0);
    this.playerRig.setCarjackGrab(0);
    this.playerRig.setStealAnimation('none', 0);
    this.vehicleTransition = null;
  }

  private handleInteractVehicle(): void {
    if (
      this.introActive ||
      this.industrialTourPhase === 'cutscene' ||
      this.corruptionPhase === 'cutscene' ||
      this.corruptionWorsePhase === 'cutscene_intro' ||
      this.corruptionWorsePhase === 'heli_arrive' ||
      this.corruptionWorsePhase === 'heli_fight' ||
      this.corruptionWorsePhase === 'heli_land' ||
      (this.isFullCorruptActive() && this.fullCorruptPhase !== 'go_to_roof' && this.fullCorruptPhase !== 'elevator_prompt') ||
      this.wasted ||
      this.playerLocomotion === 'ragdoll' ||
      this.vehicleTransition
    ) {
      return;
    }

    // 1A. Exiting / Ejecting from current Aircraft
    if (this.playerAircraft) {
      const plane = this.playerAircraft;
      const planeSpeed = plane.getSpeed();
      const exitPos = plane.getExitPosition(1);
      const groundY = this.world.query.getGroundHeight(exitPos.x, exitPos.z);
      const altAboveGround = Math.max(0, plane.pos.y - groundY);

      this.playerRig.root.parent?.remove(this.playerRig.root);
      this.scene.add(this.playerRig.root);
      this.playerRig.root.visible = true;
      this.playerRig.animRoot.visible = true;
      this.playerRig.root.position.set(
        exitPos.x,
        Math.max(exitPos.y, groundY + 0.1),
        exitPos.z,
      );
      this.playerRig.root.rotation.set(0, plane.yaw, 0);
      this.playerPos.copy(this.playerRig.root.position);
      this.playerYaw = plane.yaw;
      plane.driver = null;
      this.playerAircraft = null;
      this.virtualThrottle = 0;
      this.virtualSteer = 0;
      this.virtualHandbrake = false;
      this.virtualFlightPitch = 0;
      this.radioBannerTimer = 0;
      this.audio.setVehicleRadio('off', false, false);
      this.audio.playCarDoor();

      if (plane.airborne || altAboveGround > 2.2 || planeSpeed > 8.5) {
        const sideX = Math.cos(plane.yaw) * 4.5;
        const sideZ = -Math.sin(plane.yaw) * 4.5;
        const ejectVel = new THREE.Vector3(
          plane.vel.x * 0.65 + sideX,
          Math.max(3.2, plane.vel.y * 0.5 + 3.0),
          plane.vel.z * 0.65 + sideZ,
        );
        this.playerRig.startRagdoll(
          ejectVel,
          new THREE.Vector3((Math.random() - 0.5) * 8, 4, (Math.random() - 0.5) * 8),
        );
        this.playerLocomotion = 'ragdoll';
        this.showToast(
          altAboveGround > 3
            ? `Ejected at ${Math.round(altAboveGround)}m altitude!`
            : `Bailed out at ${Math.round(planeSpeed * 3.6)} km/h!`,
        );
      } else {
        this.playerVel.set(0, 0, 0);
        const depth = this.world.query.getWaterDepth(this.playerPos.x, this.playerPos.z);
        this.playerLocomotion = depth > 1.05 ? 'treadWater' : 'idle';
        this.playerGrounded = depth <= 1.05;
      }
      this.emitHud();
      return;
    }

    // 1B. Exiting current vehicle
    if (this.playerVehicle) {
      const car = this.playerVehicle;
      const carSpeed = car.getSpeed();

      this.virtualThrottle = 0;
      this.virtualSteer = 0;
      this.virtualHandbrake = false;
      this.rightMouseAim = false;
      this.virtualAim = false;
      this.aimHoldTimer = 0;
      this.radioBannerTimer = 0;
      this.audio.setVehicleRadio('off', false, false);
      this.weaponAttachment.root.visible = false;
      this.playerRig.setWeaponPose('none', false, 0, false, 0);

      // HIGH-SPEED BAIL OUT -> REALISTIC ARTICULATED RAGDOLL!
      if (carSpeed > 6.5) {
        const exitPos = car.getExitPosition(1);
        const groundY = this.world.query.getGroundHeight(exitPos.x, exitPos.z);
        this.playerRig.root.parent?.remove(this.playerRig.root);
        this.scene.add(this.playerRig.root);
        this.playerRig.root.visible = true;
        this.playerRig.animRoot.visible = true;
        this.playerRig.root.position.set(
          exitPos.x,
          Math.max(exitPos.y + 0.15, groundY),
          exitPos.z,
        );
        this.playerRig.root.rotation.set(0, car.yaw, 0);
        this.playerPos.copy(this.playerRig.root.position);
        this.playerYaw = car.yaw;
        car.driver = null;
        this.playerVehicle = null;
        this.ownedVehicleIds.add(car.id);
        if (car.isMotorcycle) {
          this.audio.playBikeKickstand();
        } else {
          car.setDriverDoorAngle(1.08);
          this.bailDoorTimers.set(car, 0.88);
          this.audio.playCarDoorLatch();
        }

        const sideX = Math.cos(car.yaw) * 4.2;
        const sideZ = -Math.sin(car.yaw) * 4.2;
        const ejectVel = new THREE.Vector3(
          car.vel.x * 0.92 + sideX,
          Math.max(2.6, Math.min(6.0, carSpeed * 0.22)),
          car.vel.z * 0.92 + sideZ,
        );
        const tumbleSpin = new THREE.Vector3(
          (Math.random() - 0.5) * 9,
          (Math.random() - 0.5) * 7,
          (Math.random() - 0.5) * 9,
        );
        this.playerRig.startRagdoll(ejectVel, tumbleSpin);
        this.playerLocomotion = 'ragdoll';
        this.audio.playImpact(Math.min(1, carSpeed / 25));
        this.showToast(`Bailed out at ${Math.round(carSpeed * 3.6)} km/h!`);
      } else {
        // Animated exit: push door open (or kick stand down on bike), step out, close door
        car.driver = null;
        this.playerVehicle = null;
        this.ownedVehicleIds.add(car.id);
        if (car.isMotorcycle) {
          this.audio.playBikeKickstand();
        } else {
          car.setDriverDoorAngle(1.08);
          this.audio.playCarDoorLatch();
        }
        this.vehicleTransition = {
          phase: 'exiting',
          vehicle: car,
          timer: 0,
          duration: car.isMotorcycle ? 0.56 : 0.92,
          startPos: car.pos.clone(),
          startYaw: car.yaw,
          doorOpenedPlayed: true,
          doorClosedPlayed: false,
          seatedInCabin: true,
        };
        this.emitHud();
      }
      return;
    }

    // 2. Boarding nearest Aircraft or Vehicle (pick closer)
    const nearPlane = this.findNearestEnterableAircraft();
    const target = this.findNearestStealableVehicle();
    if (nearPlane && (!target || nearPlane.pos.distanceTo(this.playerPos) <= target.pos.distanceTo(this.playerPos) + 1.5)) {
      this.vacateCrewFromCraft(null, nearPlane);
      this.virtualMoveX = 0;
      this.virtualMoveY = 0;
      this.virtualSprint = false;
      this.crouched = false;
      this.audio.playCarDoor();

      nearPlane.driver = 'player';
      this.playerAircraft = nearPlane;
      this.playerLocomotion = 'fly';
      this.rightMouseAim = false;
      this.virtualAim = false;
      this.aimHoldTimer = 0;
      this.weaponAttachment.root.visible = false;

      this.scene.remove(this.playerRig.root);
      nearPlane.driverSeat.add(this.playerRig.root);
      this.playerRig.root.position.set(0, -0.32, 0);
      this.playerRig.root.rotation.set(0, 0, 0);
      this.playerRig.updateAnimation('drive', 0.016, 0, this.elapsed, 0, 0);

      if (nearPlane.radioStation !== 'off') {
        this.lastActiveRadioStation = nearPlane.radioStation;
      }
      this.radioBannerTimer = 3.6;
      this.audio.setVehicleRadio(nearPlane.radioStation, true, false);
      this.showToast(`Boarded ${nearPlane.spec.label} — W Throttle · Space Takeoff`);
      this.emitHud();
      return;
    }

    if (!target) return;

    const wasCrewOwned = target.driver === 'crew';
    if (wasCrewOwned) {
      this.vacateCrewFromCraft(target, null);
      this.ownedVehicleIds.add(target.id);
    }

    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.virtualSprint = false;
    this.crouched = false;
    this.bailDoorTimers.delete(target);

    const hasNpcDriver = Boolean(target.npcDriverRig);
    const needsBreakIn =
      !hasNpcDriver && !wasCrewOwned && !this.ownedVehicleIds.has(target.id);

    if (wasCrewOwned) {
      this.showToast(`Took the wheel of ${target.spec.label}`);
    } else if (!hasNpcDriver && !needsBreakIn) {
      this.showToast(`${target.isMotorcycle ? 'Mounted' : 'Entered'} ${target.spec.label}`);
    } else if (needsBreakIn && target.spec.type === 'police') {
      this.addWanted(1);
    }

    target.driver = 'player';
    target.aiMode = 'parked';
    this.rightMouseAim = false;
    this.virtualAim = false;
    this.aimHoldTimer = 0;
    this.weaponAttachment.root.visible = false;
    this.playerRig.setWeaponPose('none', false, 0, false, 0);
    this.playerVel.set(0, 0, 0);

    const transitionPhase: 'entering' | 'carjack' | 'parked_steal' = hasNpcDriver
      ? 'carjack'
      : needsBreakIn
        ? 'parked_steal'
        : 'entering';
    const transitionDuration = hasNpcDriver
      ? target.isMotorcycle
        ? 1.04
        : 1.48
      : needsBreakIn
        ? target.isMotorcycle
          ? 0.84
          : 1.34
        : target.isMotorcycle
          ? 0.64
          : 0.96;

    // Start animated steal (carjack / window break-in) or normal entry sequence
    this.vehicleTransition = {
      phase: transitionPhase,
      vehicle: target,
      timer: 0,
      duration: transitionDuration,
      startPos: this.playerPos.clone(),
      startYaw: this.playerYaw,
      doorOpenedPlayed: false,
      doorClosedPlayed: false,
      seatedInCabin: false,
      hijackPulledDriver: false,
      breakInPlayed: false,
    };
    this.emitHud();
  }

  private executeCarjackEjection(target: Vehicle): void {
    if (!target.npcDriverRig) return;
    const npcRig = target.npcDriverRig;
    const wasPolice = target.spec.type === 'police' || target.driver === 'police';
    const doorPos = target.getExitPosition(1);
    target.driverSeat.remove(npcRig.root);
    this.scene.add(npcRig.root);
    npcRig.root.position.set(doorPos.x, doorPos.y + 0.2, doorPos.z);
    npcRig.root.rotation.set(0, target.yaw, 0);

    const sideX = Math.cos(target.yaw) * 5.6;
    const sideZ = -Math.sin(target.yaw) * 5.6;
    npcRig.startRagdoll(
      new THREE.Vector3(target.vel.x * 0.65 + sideX, 2.9, target.vel.z * 0.65 + sideZ),
      new THREE.Vector3(4.5, 3.2, -4.5),
    );

    let driverWeaponAttach: WeaponRigAttachment | null = null;
    if (wasPolice) {
      driverWeaponAttach = new WeaponRigAttachment();
      driverWeaponAttach.setEquipped('pistol');
      npcRig.weaponMount.add(driverWeaponAttach.root);
    }

    const pedId = 900 + target.id * 2;
    const hijackedPed: Pedestrian = {
      id: pedId,
      rig: npcRig,
      gender: npcRig.gender,
      pos: doorPos.clone(),
      vel: new THREE.Vector3(),
      yaw: target.yaw,
      targetYaw: target.yaw + Math.PI,
      speed: wasPolice ? 1.85 : 1.9,
      state: 'ragdoll',
      panicTimer: 12,
      wanderTimer: 3,
      getUpTimer: 0,
      alive: true,
      hitCooldown: 1.0,
      talkCooldown: 3.5,
      talkPauseTimer: 0,
      convoPartnerId: null,
      isActivelySpeakingUntil: 0,
      isPolice: wasPolice,
      hp: wasPolice ? 100 : 60,
      maxHp: wasPolice ? 100 : 60,
      weaponAttachment: driverWeaponAttach,
      equippedGun: wasPolice ? 'pistol' : undefined,
      fireCooldown: 0.7,
    };
    this.pedestrians.push(hijackedPed);
    this.speakFromPedestrian(
      hijackedPed,
      wasPolice ? 'police' : 'carjack',
      wasPolice ? 'police' : 'angry',
      true,
      wasPolice,
    );
    target.npcDriverRig = null;

    if (target.npcPassengerRig) {
      const passRig = target.npcPassengerRig;
      const passDoorPos = target.getExitPosition(-1);
      target.passengerSeat.remove(passRig.root);
      this.scene.add(passRig.root);
      passRig.root.position.set(passDoorPos.x, passDoorPos.y + 0.2, passDoorPos.z);
      passRig.root.rotation.set(0, target.yaw, 0);
      passRig.startRagdoll(
        new THREE.Vector3(target.vel.x * 0.65 - sideX, 2.8, target.vel.z * 0.65 - sideZ),
        new THREE.Vector3(-4, 3, 4),
      );
      const existingGun = this.policeCarWeapons.get(target.id) ?? null;
      this.policeCarWeapons.delete(target.id);
      this.policeCarFireTimers.delete(target.id);

      this.pedestrians.push({
        id: pedId + 1,
        rig: passRig,
        gender: passRig.gender,
        pos: passDoorPos.clone(),
        vel: new THREE.Vector3(),
        yaw: target.yaw,
        targetYaw: target.yaw + Math.PI,
        speed: 1.85,
        state: 'ragdoll',
        panicTimer: 12,
        wanderTimer: 3,
        getUpTimer: 0,
        alive: true,
        hitCooldown: 1.0,
        talkCooldown: 4.5,
        talkPauseTimer: 0,
        convoPartnerId: null,
        isActivelySpeakingUntil: 0,
        isPolice: true,
        hp: 100,
        maxHp: 100,
        weaponAttachment: existingGun,
        equippedGun: 'pistol',
        fireCooldown: 0.85,
      });
      target.npcPassengerRig = null;
    }

    this.cash += wasPolice ? 500 : 250;
    this.addWanted(wasPolice ? 2 : 1);
    this.audio.playImpact(0.55);
    this.showToast(`Hijacked ${target.spec.label}!`);
  }

  private handleManualRagdoll(): void {
    if (
      this.wasted ||
      this.playerVehicle ||
      this.playerAircraft ||
      this.vehicleTransition ||
      this.playerLocomotion === 'ragdoll'
    ) {
      return;
    }
    this.crouched = false;
    const fx = Math.sin(this.playerYaw);
    const fz = Math.cos(this.playerYaw);
    const diveVel = new THREE.Vector3(
      this.playerVel.x + fx * 6.5,
      4.2,
      this.playerVel.z + fz * 6.5,
    );
    this.playerRig.startRagdoll(
      diveVel,
      new THREE.Vector3(Math.cos(this.playerYaw) * 6, 1.5, -Math.sin(this.playerYaw) * 6),
    );
    this.playerLocomotion = 'ragdoll';
  }

  private handleJumpOrBrake(): void {
    if (
      this.wasted ||
      this.playerVehicle ||
      this.playerAircraft ||
      this.vehicleTransition ||
      this.playerLocomotion === 'ragdoll'
    ) {
      return;
    }
    const waterDepth = this.world.query.getWaterDepth(this.playerPos.x, this.playerPos.z);
    if (this.playerGrounded && waterDepth <= 1.05) {
      this.crouched = false;
      this.playerVel.y = 7.4;
      this.playerGrounded = false;
      this.playerLocomotion = 'jump';
    }
  }

  private handleHorn(): void {
    if (!this.playerVehicle) return;
    this.audio.playHorn();
    this.triggerLoudVehicleNoise(this.playerVehicle.pos, 20, 'horn');
  }

  private findNearestTalkablePedestrian(maxDist = 4.6): Pedestrian | null {
    if (this.playerVehicle || this.wasted || this.playerLocomotion === 'ragdoll') {
      return null;
    }
    let best: Pedestrian | null = null;
    let bestD = maxDist;
    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];
      if (
        !p.alive ||
        p.state === 'ragdoll' ||
        p.state === 'getUp' ||
        p.hostileMode ||
        this.isNpcHiddenByMission(p)
      ) {
        continue;
      }
      const d = Math.hypot(p.pos.x - this.playerPos.x, p.pos.z - this.playerPos.z);
      if (d < bestD && Math.abs(p.pos.y - this.playerPos.y) < 2.2) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  private getProtagonistSpeakerId(id: CharacterId): number {
    return id === 'marc' ? -101 : id === 'miggy' ? -102 : -103;
  }

  private findNearestTalkableCrew(maxDist = 4.6): CharacterId | null {
    if (
      this.introActive ||
      this.playerVehicle ||
      this.playerAircraft ||
      this.wasted ||
      this.playerLocomotion === 'ragdoll'
    ) {
      return null;
    }
    let best: CharacterId | null = null;
    let bestD = maxDist;
    for (const id of CHARACTER_ORDER) {
      if (id === this.activeCharacter) continue;
      const st = this.protagonistStates[id];
      if (!st || st.vehicle || st.aircraft) continue;
      const d = Math.hypot(st.pos.x - this.playerPos.x, st.pos.z - this.playerPos.z);
      if (d < bestD && Math.abs(st.pos.y - this.playerPos.y) < 2.2) {
        bestD = d;
        best = id;
      }
    }
    return best;
  }

  private speakProtagonist(
    id: CharacterId,
    text: string,
    urgent = true,
    durationSec = 2.7,
    tone: NpcVoiceTone = 'gangster',
  ): void {
    const pos =
      id === this.activeCharacter
        ? this.playerPos
        : this.protagonistStates[id]?.pos ?? this.playerPos;
    if (id === this.activeCharacter) {
      this.playerRig.setTalkEmotion(tone === 'angry' ? 'angry' : 'calm');
    } else {
      this.characterRigs[id]?.setTalkEmotion(tone === 'angry' ? 'angry' : 'calm');
    }
    this.speakLine(
      this.getProtagonistSpeakerId(id),
      CHARACTER_SPECS[id].name,
      text,
      tone,
      pos.x,
      pos.y + 2.08,
      pos.z,
      durationSec,
      urgent,
      true,
      'male',
      id,
    );
  }

  private activateSpeechMouth(s: ActiveNpcSpeech, duration: number): void {
    if (s.voiceProfile) {
      this.protagonistTalkUntil[s.voiceProfile] = Math.max(
        this.protagonistTalkUntil[s.voiceProfile],
        this.elapsed + duration,
      );
      if (s.speakerName === 'Miggy & Zach') {
        const other: CharacterId = s.voiceProfile === 'miggy' ? 'zach' : 'miggy';
        this.protagonistTalkUntil[other] = Math.max(
          this.protagonistTalkUntil[other],
          this.elapsed + duration,
        );
      }
    } else if (s.speakerId === -404) {
      this.kirsTalkUntil = Math.max(this.kirsTalkUntil, this.elapsed + duration);
    } else if (s.speakerId > 0) {
      const ped = this.pedestrians.find((p) => p.id === s.speakerId);
      if (ped) {
        ped.isActivelySpeakingUntil = Math.max(
          ped.isActivelySpeakingUntil,
          this.elapsed + duration,
        );
      }
    }
  }

  private clampSpeechMouthEnd(s: ActiveNpcSpeech): void {
    if (s.voiceProfile) {
      this.protagonistTalkUntil[s.voiceProfile] = Math.min(
        this.protagonistTalkUntil[s.voiceProfile],
        this.elapsed + 0.12,
      );
      if (s.speakerName === 'Miggy & Zach') {
        const other: CharacterId = s.voiceProfile === 'miggy' ? 'zach' : 'miggy';
        this.protagonistTalkUntil[other] = Math.min(
          this.protagonistTalkUntil[other],
          this.elapsed + 0.12,
        );
      }
    } else if (s.speakerId === -404) {
      this.kirsTalkUntil = Math.min(this.kirsTalkUntil, this.elapsed + 0.12);
    } else if (s.speakerId > 0) {
      const ped = this.pedestrians.find((p) => p.id === s.speakerId);
      if (ped) {
        ped.isActivelySpeakingUntil = Math.min(
          ped.isActivelySpeakingUntil,
          this.elapsed + 0.12,
        );
      }
    }
  }

  private stepSpeechEntry(s: ActiveNpcSpeech): boolean {
    let becameVisible = false;
    if (!s.visible && this.elapsed >= s.fallbackAt) {
      s.visible = true;
      s.startedAt = this.elapsed;
      s.expiresAt = this.elapsed + s.durationSec;
      this.activateSpeechMouth(s, s.durationSec);
      becameVisible = true;
    }
    if (s.visible && s.utteranceActive && s.expiresAt < this.elapsed + 0.55) {
      s.expiresAt = Math.min(s.startedAt + 12, this.elapsed + 0.55);
      this.activateSpeechMouth(s, 0.45);
    }
    if (becameVisible) {
      this.emitHud();
    }
    return this.elapsed >= s.expiresAt;
  }

  private speakLine(
    speakerId: number,
    speakerName: string,
    text: string,
    tone: NpcVoiceTone,
    worldX: number,
    worldY: number,
    worldZ: number,
    durationSec: number,
    urgent: boolean,
    audible = true,
    gender: NpcGender = 'male',
    voiceProfile?: CharacterId,
  ): void {
    // Replace existing bubble for same speaker
    for (let i = this.activeSpeeches.length - 1; i >= 0; i--) {
      if (this.activeSpeeches[i].speakerId === speakerId) {
        this.activeSpeeches.splice(i, 1);
      }
    }

    const speech: ActiveNpcSpeech = {
      speakerId,
      speakerName,
      text,
      tone,
      worldX,
      worldY,
      worldZ,
      visible: false,
      durationSec,
      startedAt: this.elapsed,
      fallbackAt: this.elapsed + 1.45,
      expiresAt: this.elapsed + 1.65 + durationSec,
      utteranceActive: false,
      voiceProfile,
    };
    this.activeSpeeches.push(speech);
    if (this.activeSpeeches.length > 6) {
      this.activeSpeeches.shift();
    }

    const revealSpeech = (fromVoiceStart: boolean) => {
      if (!this.activeSpeeches.includes(speech)) return;
      if (!speech.visible) {
        speech.visible = true;
        speech.startedAt = this.elapsed;
        speech.expiresAt = this.elapsed + speech.durationSec;
      } else if (fromVoiceStart) {
        speech.startedAt = this.elapsed;
        speech.expiresAt = Math.max(
          speech.expiresAt,
          this.elapsed + speech.durationSec,
        );
      }
      this.activateSpeechMouth(speech, speech.durationSec);
      this.emitHud();
    };

    let voiceQueued = false;
    if (audible) {
      const dist = Math.hypot(
        worldX - this.playerPos.x,
        worldZ - this.playerPos.z,
      );
      voiceQueued = this.audio.speakNpcLine(
        text,
        speakerId,
        tone,
        dist,
        urgent,
        gender,
        voiceProfile,
        {
          onStart: () => {
            speech.utteranceActive = true;
            revealSpeech(true);
          },
          onEnd: () => {
            speech.utteranceActive = false;
            if (!this.activeSpeeches.includes(speech)) return;
            if (!speech.visible) {
              revealSpeech(false);
              return;
            }
            speech.expiresAt = Math.max(
              this.elapsed + 0.45,
              speech.startedAt + Math.min(1.15, speech.durationSec),
            );
            this.clampSpeechMouthEnd(speech);
          },
        },
      );
    }

    if (!voiceQueued) {
      revealSpeech(false);
    }
  }

  private isPointIndoors(x: number, z: number, y?: number): boolean {
    const interiors = this.world.query.interiors;
    for (let i = 0; i < interiors.length; i++) {
      const zne = interiors[i];
      if (
        (y === undefined || y <= zne.ceilingY + 0.45) &&
        x >= zne.minX &&
        x <= zne.maxX &&
        z >= zne.minZ &&
        z <= zne.maxZ
      ) {
        return true;
      }
    }
    return false;
  }

  private isPointOnAsphaltRoad(x: number, z: number): boolean {
    const w = this.world.query;
    if (x > w.airportBounds.minX - 4 && z > w.airportBounds.minZ - 4) {
      return false;
    }
    const rx = this.nearestCoord(x, w.roadCoordsX);
    if (Math.abs(x - rx) < 6.8 && z >= -307 && z <= (rx > 180 ? 67 : 307)) {
      return true;
    }
    const rz = this.nearestCoord(z, w.roadCoordsZ);
    if (Math.abs(z - rz) < 6.8 && x >= -67 && x <= (rz > 60 ? 187 : 367)) {
      return true;
    }
    return false;
  }

  private triggerLoudVehicleNoise(
    origin: THREE.Vector3,
    radius: number,
    kind: 'horn' | 'engine' | 'drift' | 'crash',
  ): void {
    let shoutedCount = 0;
    const maxShouters = kind === 'crash' ? 2 : 1;
    let closestSpokeCandidate: Pedestrian | null = null;
    let closestDist = radius;

    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];
      if (
        !p.alive ||
        p.state === 'ragdoll' ||
        p.state === 'getUp' ||
        p.stationary ||
        p.isPolice ||
        p.isRobber ||
        this.isNpcHiddenByMission(p)
      ) {
        continue;
      }
      if (Math.abs(p.pos.y - origin.y) > 4) continue;
      const d = Math.hypot(p.pos.x - origin.x, p.pos.z - origin.z);
      if (d > radius) continue;

      if ((p.loudNoiseCooldown ?? 0) > 0 && kind !== 'horn' && kind !== 'crash') {
        continue;
      }
      if (p.convoPartnerId !== null) {
        this.clearPedConversation(p.id);
      }

      p.loudNoiseCooldown = kind === 'horn' ? 3.2 : kind === 'crash' ? 4.5 : 7.0;
      const startleDur = kind === 'crash' ? 1.85 : kind === 'horn' ? 1.45 : 1.25;
      p.startleTimer = Math.max(p.startleTimer ?? 0, startleDur);
      p.rig.triggerStartle(startleDur);

      const shouldScatter =
        kind === 'crash' ||
        (kind === 'horn' && d < 12) ||
        d < Math.min(10.5, radius * 0.55);

      if (shouldScatter) {
        p.talkPauseTimer = 0;
        p.panicTimer = Math.max(p.panicTimer, kind === 'crash' ? 4.8 : 3.8);
        p.targetYaw = Math.atan2(p.pos.x - origin.x, p.pos.z - origin.z);
      } else {
        // Turn and flinch toward the loud car briefly
        p.talkPauseTimer = Math.max(p.talkPauseTimer, 1.3);
        p.targetYaw = Math.atan2(origin.x - p.pos.x, origin.z - p.pos.z);
      }

      if (p.talkCooldown <= 0 && d < closestDist) {
        if (shoutedCount < maxShouters && kind === 'crash') {
          shoutedCount++;
          const cat: NpcDialogueCategory = Math.random() < 0.6 ? 'loud_noise' : 'panic';
          this.speakFromPedestrian(p, cat, 'angry', true);
        } else {
          closestDist = d;
          closestSpokeCandidate = p;
        }
      }
    }

    if (closestSpokeCandidate && shoutedCount < maxShouters) {
      const cat: NpcDialogueCategory = kind === 'horn' ? 'honk' : 'loud_noise';
      this.speakFromPedestrian(
        closestSpokeCandidate,
        cat,
        'angry',
        kind === 'horn' || closestDist < 12,
      );
    }
  }

  private speakFromPedestrian(
    ped: Pedestrian,
    category: NpcDialogueCategory,
    tone: NpcVoiceTone,
    urgent: boolean,
    isPolice = false,
  ): void {
    const text = pickNpcDialogue(category, ped.lastSpokeText);
    ped.lastSpokeText = text;
    ped.talkCooldown = urgent ? 2.4 : 6.0;
    ped.isActivelySpeakingUntil = this.elapsed + 2.4;
    ped.talkEmotion = tone === 'angry' || tone === 'panicked' ? 'angry' : 'calm';
    const name = getNpcSpeakerName(ped.id, isPolice, ped.gender);
    this.speakLine(
      ped.id,
      name,
      text,
      tone,
      ped.pos.x,
      ped.pos.y + 2.08,
      ped.pos.z,
      3.4,
      urgent,
      true,
      ped.gender,
    );
  }

  private clearPedConversation(pedId: number): void {
    for (let i = this.activeConversations.length - 1; i >= 0; i--) {
      const c = this.activeConversations[i];
      if (c.pedAId === pedId || c.pedBId === pedId) {
        const pA = this.pedestrians.find((p) => p.id === c.pedAId);
        const pB = this.pedestrians.find((p) => p.id === c.pedBId);
        if (pA) {
          pA.convoPartnerId = null;
          pA.talkPauseTimer = 0;
          pA.talkEmotion = 'calm';
          pA.talkCooldown = Math.max(pA.talkCooldown, 8);
          pA.targetYaw += 1.4;
        }
        if (pB) {
          pB.convoPartnerId = null;
          pB.talkPauseTimer = 0;
          pB.talkEmotion = 'calm';
          pB.talkCooldown = Math.max(pB.talkCooldown, 8);
          pB.targetYaw -= 1.4;
        }
        this.activeConversations.splice(i, 1);
      }
    }
  }

  public closeTalkChoice(emit = true): void {
    const hadChoice = this.talkChoicePedId !== null || this.talkChoiceCrewId !== null;
    if (this.talkChoicePedId !== null) {
      const ped = this.pedestrians.find((p) => p.id === this.talkChoicePedId);
      if (ped && ped.convoPartnerId === null && this.elapsed >= ped.isActivelySpeakingUntil) {
        ped.talkPauseTimer = Math.min(ped.talkPauseTimer, 0.4);
      }
    }
    this.talkChoicePedId = null;
    this.talkChoiceCrewId = null;
    this.talkChoiceTimeout = 0;
    if (emit && hadChoice) {
      this.emitHud();
    }
  }

  public triggerTalkNpc(): void {
    this.audio.unlock();
    if (
      !this.playerAircraft &&
      this.canInteractKirsMission &&
      (!this.playerVehicle || this.playerVehicle === this.kirsScooter)
    ) {
      this.interactKirsScooterMission();
      return;
    }
    if (this.talkChoicePedId !== null || this.talkChoiceCrewId !== null) {
      this.closeTalkChoice();
      this.emitHud();
      return;
    }

    const nearCrew = this.findNearestTalkableCrew(4.8);
    const ped = this.findNearestTalkablePedestrian(4.8);
    if (nearCrew) {
      const st = this.protagonistStates[nearCrew];
      const crewDist = Math.hypot(st.pos.x - this.playerPos.x, st.pos.z - this.playerPos.z);
      const pedDist = ped
        ? Math.hypot(ped.pos.x - this.playerPos.x, ped.pos.z - this.playerPos.z)
        : Infinity;
      if (crewDist <= pedDist) {
        st.yaw = Math.atan2(this.playerPos.x - st.pos.x, this.playerPos.z - st.pos.z);
        this.talkChoiceCrewId = nearCrew;
        this.talkChoicePedId = null;
        this.talkChoiceTimeout = 7.5;
        this.emitHud();
        return;
      }
    }
    if (!ped) return;
    if (ped.convoPartnerId !== null) {
      this.clearPedConversation(ped.id);
    }
    ped.panicTimer = 0;
    ped.talkPauseTimer = 7.5;
    ped.targetYaw = Math.atan2(
      this.playerPos.x - ped.pos.x,
      this.playerPos.z - ped.pos.z,
    );
    this.talkChoicePedId = ped.id;
    this.talkChoiceCrewId = null;
    this.talkChoiceTimeout = 7.5;
    this.emitHud();
  }

  public selectTalkOption(mode: 'good' | 'shit'): void {
    this.audio.unlock();
    const crewId = this.talkChoiceCrewId;
    const pedId = this.talkChoicePedId;
    this.talkChoiceCrewId = null;
    this.talkChoicePedId = null;
    this.talkChoiceTimeout = 0;

    if (crewId) {
      const st = this.protagonistStates[crewId];
      if (!st) {
        this.emitHud();
        return;
      }
      this.playerYaw = Math.atan2(st.pos.x - this.playerPos.x, st.pos.z - this.playerPos.z);
      st.yaw = Math.atan2(this.playerPos.x - st.pos.x, this.playerPos.z - st.pos.z);

      const playerLine = pickProtagonistLine(
        this.activeCharacter,
        mode === 'good' ? 'goodTalkLines' : 'shitTalkLines',
      );
      this.speakProtagonist(
        this.activeCharacter,
        playerLine,
        true,
        2.3,
        mode === 'shit' ? 'angry' : 'gangster',
      );
      this.pendingNpcReply = {
        crewId,
        mode,
        triggerAt: this.elapsed + 1.15,
        maxWaitAt: this.elapsed + 6.0,
      };
      this.emitHud();
      return;
    }

    if (pedId !== null) {
      const ped = this.pedestrians.find((p) => p.id === pedId);
      if (!ped || !ped.alive || ped.state === 'ragdoll') {
        this.emitHud();
        return;
      }
      if (ped.convoPartnerId !== null) {
        this.clearPedConversation(ped.id);
      }
      this.playerYaw = Math.atan2(ped.pos.x - this.playerPos.x, ped.pos.z - this.playerPos.z);
      ped.targetYaw = Math.atan2(this.playerPos.x - ped.pos.x, this.playerPos.z - ped.pos.z);
      ped.panicTimer = 0;
      ped.talkPauseTimer = 5.6;

      const playerLine = pickProtagonistLine(
        this.activeCharacter,
        mode === 'good' ? 'goodTalkLines' : 'shitTalkLines',
      );
      this.speakProtagonist(
        this.activeCharacter,
        playerLine,
        true,
        2.3,
        mode === 'shit' ? 'angry' : 'gangster',
      );
      this.pendingNpcReply = {
        pedId: ped.id,
        mode,
        triggerAt: this.elapsed + 1.15,
        maxWaitAt: this.elapsed + 6.0,
      };
      this.emitHud();
    }
  }

  public cycleTimeOfDay(): void {
    this.audio.unlock();
    const { label, timeString } = this.atmosphere.cycleTimePreset();
    this.showToast(`Time: ${label} (${timeString})`);
    this.emitHud();
  }

  public cycleWeather(): void {
    this.audio.unlock();
    const { label } = this.atmosphere.cycleWeather();
    this.showToast(`Weather: ${label}`);
    this.emitHud();
  }

  // Public Mobile & Touch Controls API
  public setVirtualJoystick(x: number, y: number): void {
    this.audio.unlock();
    this.virtualMoveX = THREE.MathUtils.clamp(x, -1, 1);
    this.virtualMoveY = THREE.MathUtils.clamp(y, -1, 1);
  }

  public setVirtualSprint(active: boolean): void {
    this.audio.unlock();
    this.virtualSprint = active;
  }

  public setVirtualDrive(throttle: number, steer: number, handbrake: boolean): void {
    this.audio.unlock();
    this.virtualThrottle = THREE.MathUtils.clamp(throttle, -1, 1);
    this.virtualSteer = THREE.MathUtils.clamp(steer, -1, 1);
    this.virtualHandbrake = handbrake;
  }

  public setVirtualFlightPitch(pitch: number): void {
    this.virtualFlightPitch = THREE.MathUtils.clamp(pitch, -1, 1);
  }

  public triggerInteractVehicle(): void {
    this.audio.unlock();
    this.handleInteractVehicle();
  }

  public triggerJump(): void {
    this.audio.unlock();
    this.handleJumpOrBrake();
  }

  public setCrouched(active: boolean): void {
    this.audio.unlock();
    if (
      this.introActive ||
      this.wasted ||
      this.playerVehicle ||
      this.playerAircraft ||
      this.vehicleTransition ||
      this.playerLocomotion === 'ragdoll' ||
      this.exerciseTimer > 0
    ) {
      this.crouched = false;
      this.emitHud();
      return;
    }
    const waterDepth = this.world.query.getWaterDepth(this.playerPos.x, this.playerPos.z);
    if (active && waterDepth > 1.05) {
      this.crouched = false;
      this.emitHud();
      return;
    }
    this.crouched = active;
    if (this.playerGrounded) {
      this.playerLocomotion = active ? 'crouch' : 'idle';
    }
    this.emitHud();
  }

  public toggleCrouch(): void {
    this.setCrouched(!this.crouched);
  }

  public setFirstPerson(active: boolean): void {
    this.audio.unlock();
    if (this.firstPerson === active) return;
    this.firstPerson = active;
    if (this.firstPerson) {
      this.camPitch = THREE.MathUtils.clamp(this.camPitch - 0.14, -0.95, 1.15);
    } else {
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + 0.14, -0.18, 1.15);
    }
    this.camera.near = this.firstPerson ? 0.12 : 0.2;
    this.camera.updateProjectionMatrix();
    const hideHead =
      this.firstPerson &&
      !this.introActive &&
      !this.wasted &&
      this.playerLocomotion !== 'ragdoll' &&
      this.exerciseTimer <= 0;
    this.playerRig.setFirstPersonHidden(hideHead);
    if (!this.introActive) {
      this.snapCameraToPlayer();
      this.showToast(this.firstPerson ? 'First Person View' : 'Third Person View');
    }
    this.emitHud();
  }

  public toggleFirstPerson(): void {
    this.setFirstPerson(!this.firstPerson);
  }

  public triggerRagdollDive(): void {
    this.audio.unlock();
    this.handleManualRagdoll();
  }

  public triggerHorn(): void {
    this.audio.unlock();
    this.handleHorn();
  }

  public cycleRadioStation(delta: 1 | -1 = 1): void {
    const activeCraft = this.playerVehicle ?? this.playerAircraft;
    if (!activeCraft || this.wasted) return;
    const next = stepRadioStation(activeCraft.radioStation, delta);
    this.setRadioStation(next);
  }

  public setRadioStation(station: RadioStationId): void {
    this.audio.unlock();
    const activeCraft = this.playerVehicle ?? this.playerAircraft;
    if (!activeCraft || this.wasted) return;
    activeCraft.radioStation = station;
    if (station !== 'off') {
      this.lastActiveRadioStation = station;
    }
    this.radioBannerTimer = 3.4;
    this.audio.setVehicleRadio(station, true, true);
    this.emitHud();
  }

  public toggleRadioPower(): void {
    const activeCraft = this.playerVehicle ?? this.playerAircraft;
    if (!activeCraft || this.wasted) return;
    if (activeCraft.radioStation !== 'off') {
      this.setRadioStation('off');
    } else {
      this.setRadioStation(this.lastActiveRadioStation);
    }
  }

  public beginFromMenu(): void {
    if (!this.menuHolding || this.disposed) return;
    this.cleanupMultiplayer();
    this.multiplayerMode = false;
    this.menuHolding = false;
    this.audio.unlock();
    this.timer.update();
    this.introElapsed = 0;
    this.emitHud();
    this.startLoop();
  }

  public beginFromSavedGame(save: SanPalmaSaveData): void {
    if (!this.menuHolding || this.disposed) return;
    this.cleanupMultiplayer();
    this.multiplayerMode = false;
    this.menuHolding = false;
    this.audio.unlock();
    this.finishIntroCutscene();

    this.cash = typeof save.cash === 'number' ? save.cash : 500;
    this.respect = typeof save.respect === 'number' ? save.respect : 0;
    this.industrialTourPhase = save.industrialTourCompleted ? 'completed' : 'available';
    this.clearCorruptedAttackers();
    this.cleanupCorruptionWorseEntities();
    this.cleanupFullCorruptEntities();
    this.corruptionPhase = save.corruptionCompleted ? 'completed' : 'available';
    this.corruptionWorsePhase = save.corruptionWorseCompleted ? 'completed' : 'available';
    this.fullCorruptPhase = save.fullCorruptCompleted ? 'completed' : 'available';
    this.skylineCrewStaged = this.corruptionPhase === 'available';
    this.kirsMetBefore = Boolean(save.kirsMet);
    this.kirsDialoguePhase = 'idle';
    this.kirsScooterMissionPhase = save.kirsScooterMissionCompleted ? 'completed' : 'available';
    this.kirsScooterAutoAsked = Boolean(save.kirsScooterMissionCompleted);
    this.kirsLemonadesSold = 0;
    this.ownedVehicleIds.clear();
    if (this.kirsScooter) {
      this.ownedVehicleIds.add(this.kirsScooter.id);
    }

    if (save.characterFitness) {
      for (const id of CHARACTER_ORDER) {
        if (typeof save.characterFitness[id] === 'number') {
          this.characterFitness[id] = THREE.MathUtils.clamp(save.characterFitness[id], 0, 100);
        }
      }
    }
    if (Array.isArray(save.ownedOutfits)) {
      this.ownedOutfits = new Set(['default', ...save.ownedOutfits]);
    } else {
      this.ownedOutfits = new Set(['default']);
    }
    if (Array.isArray(save.ownedBrands)) {
      this.ownedBrands = new Set(['none', ...save.ownedBrands]);
    } else {
      this.ownedBrands = new Set(['none']);
    }
    if (save.characterClothes) {
      for (const id of CHARACTER_ORDER) {
        const savedCloth = save.characterClothes[id];
        if (savedCloth) {
          this.characterClothes[id] = { ...getDefaultClothingForCharacter(id), ...savedCloth };
        }
      }
    }
    if (save.weaponAmmo) {
      for (const wId of WEAPON_ORDER) {
        const entry = save.weaponAmmo[wId];
        if (entry && typeof entry.clip === 'number' && typeof entry.reserve === 'number') {
          this.weaponAmmo[wId] = { clip: entry.clip, reserve: entry.reserve };
        }
      }
    }

    if (typeof save.timeOfDay === 'number' && save.weather) {
      this.atmosphere.setTimeAndWeather(save.timeOfDay, save.weather);
    }

    const w = this.world.query;
    for (const id of CHARACTER_ORDER) {
      const savedP = save.protagonists?.[id];
      const st = this.protagonistStates[id];
      const rig = this.characterRigs[id];
      rig.stopRagdoll();
      rig.setFitnessLevel(this.characterFitness[id]);
      rig.setClothingStyle(this.characterClothes[id]);
      if (savedP) {
        const sx = THREE.MathUtils.clamp(savedP.x, w.worldMinX + 6, w.worldMaxX - 6);
        const sz = THREE.MathUtils.clamp(savedP.z, w.worldMinZ + 6, w.worldMaxZ - 6);
        const sy = Math.max(savedP.y ?? 0, w.getGroundHeight(sx, sz));
        st.pos.set(sx, sy, sz);
        st.yaw = savedP.yaw ?? st.yaw;
        st.health = THREE.MathUtils.clamp(savedP.health ?? CHARACTER_SPECS[id].maxHealth, 15, CHARACTER_SPECS[id].maxHealth);
        st.stamina = THREE.MathUtils.clamp(savedP.stamina ?? 100, 10, 100);
        st.equippedWeapon = savedP.equippedWeapon ?? 'fists';
        st.vehicle = null;
        st.aircraft = null;
        st.locomotion = 'idle';
        rig.root.position.copy(st.pos);
        rig.root.rotation.set(0, st.yaw, 0);
        rig.updateAnimation('idle', 0.016, 0, this.elapsed, 0, st.pos.y);
        if (rig.root.parent !== this.scene) {
          this.scene.add(rig.root);
        }
      }
    }

    const targetId: CharacterId = CHARACTER_ORDER.includes(save.activeCharacter)
      ? save.activeCharacter
      : 'marc';
    const prevRig = this.playerRig;
    if (prevRig !== this.characterRigs[targetId]) {
      prevRig.weaponMount.remove(this.weaponAttachment.root);
    }
    this.activeCharacter = targetId;
    this.playerRig = this.characterRigs[targetId];
    const activeState = this.protagonistStates[targetId];
    this.playerPos.copy(activeState.pos);
    this.playerYaw = activeState.yaw;
    this.playerVel.set(0, 0, 0);
    this.playerGrounded = true;
    this.playerLocomotion = 'idle';
    this.playerVehicle = null;
    this.playerAircraft = null;
    this.equippedWeapon = save.equippedWeapon ?? activeState.equippedWeapon ?? 'fists';
    this.weaponAttachment.setEquipped(this.equippedWeapon);
    this.weaponAttachment.root.visible = this.equippedWeapon !== 'fists';
    this.playerRig.weaponMount.add(this.weaponAttachment.root);
    this.maxHealth = CHARACTER_SPECS[targetId].maxHealth;
    this.health = activeState.health;
    this.stamina = activeState.stamina;
    this.camYaw = this.playerYaw;
    this.camPitch = 0.24;
    this.introPostFadeTimer = 0.45;
    this.introFadeOpacity = 0.7;
    this.snapCameraToPlayer();

    this.timer.update();
    this.showToast(`Loaded save · ${CHARACTER_SPECS[targetId].name} (${this.world.getDistrictName(this.playerPos.x, this.playerPos.z)})`);
    this.emitHud();
    this.startLoop();
  }

  public saveGameAtSafehouse(): boolean {
    if (this.multiplayerMode) {
      this.showToast('Multiplayer autosaves automatically to this server only!');
      return false;
    }
    if (
      this.introActive ||
      this.industrialTourPhase === 'cutscene' ||
      this.corruptionPhase === 'cutscene' ||
      this.isFullCorruptActive() ||
      this.wasted
    ) {
      return false;
    }
    const sp = this.world.query.savePoint;
    if (!sp || Math.hypot(this.playerPos.x - sp.x, this.playerPos.z - sp.z) > 3.2) {
      return false;
    }

    const buildProtagonistEntry = (id: CharacterId) => {
      if (id === this.activeCharacter) {
        return {
          x: Number(this.playerPos.x.toFixed(2)),
          y: Number(this.playerPos.y.toFixed(2)),
          z: Number(this.playerPos.z.toFixed(2)),
          yaw: Number(this.playerYaw.toFixed(3)),
          health: Math.round(this.health),
          stamina: Math.round(this.stamina),
          equippedWeapon: this.equippedWeapon,
        };
      }
      const st = this.protagonistStates[id];
      const p = st.vehicle ? st.vehicle.pos : st.aircraft ? st.aircraft.pos : st.pos;
      return {
        x: Number(p.x.toFixed(2)),
        y: Number(p.y.toFixed(2)),
        z: Number(p.z.toFixed(2)),
        yaw: Number(st.yaw.toFixed(3)),
        health: Math.round(st.health),
        stamina: Math.round(st.stamina),
        equippedWeapon: st.equippedWeapon,
      };
    };

    const payload: SanPalmaSaveData = {
      version: 1,
      savedAt: new Date().toISOString(),
      activeCharacter: this.activeCharacter,
      district: this.world.getDistrictName(this.playerPos.x, this.playerPos.z),
      cash: this.cash,
      respect: this.respect,
      equippedWeapon: this.equippedWeapon,
      weaponAmmo: { ...this.weaponAmmo },
      characterFitness: { ...this.characterFitness },
      characterClothes: {
        marc: { ...this.characterClothes.marc },
        miggy: { ...this.characterClothes.miggy },
        zach: { ...this.characterClothes.zach },
      },
      ownedOutfits: Array.from(this.ownedOutfits),
      ownedBrands: Array.from(this.ownedBrands),
      protagonists: {
        marc: buildProtagonistEntry('marc'),
        miggy: buildProtagonistEntry('miggy'),
        zach: buildProtagonistEntry('zach'),
      },
      timeOfDay: Number(this.atmosphere.timeOfDay.toFixed(3)),
      weather: this.lastAtmo?.weather ?? 'clear',
      industrialTourCompleted: this.industrialTourPhase === 'completed',
      corruptionCompleted: this.corruptionPhase === 'completed',
      corruptionWorseCompleted: this.corruptionWorsePhase === 'completed',
      fullCorruptCompleted: this.fullCorruptPhase === 'completed',
      kirsMet: this.kirsMetBefore,
      kirsScooterMissionCompleted: this.kirsScooterMissionPhase === 'completed',
    };

    try {
      window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(payload));
      this.audio.playSaveConfirm();
      this.showToast("Progress saved at Marc's Safehouse!");
      this.emitHud();
      return true;
    } catch {
      this.showToast('Unable to access browser save storage.');
      return false;
    }
  }

  public healAtHospital(): boolean {
    if (
      this.introActive ||
      this.industrialTourPhase === 'cutscene' ||
      this.corruptionPhase === 'cutscene' ||
      this.wasted ||
      this.playerVehicle ||
      this.playerAircraft
    ) {
      return false;
    }
    const hpPt = this.world.query.hospitalPoint;
    if (!hpPt || Math.hypot(this.playerPos.x - hpPt.x, this.playerPos.z - hpPt.z) > 3.4) {
      return false;
    }
    this.health = this.maxHealth;
    this.stamina = 100;
    this.audio.playSaveConfirm();
    this.showToast('San Palma General Hospital: Health fully restored!');
    this.emitHud();
    return true;
  }

  public openClothesShop(): void {
    if (
      this.introActive ||
      this.wasted ||
      this.playerVehicle ||
      this.playerAircraft ||
      this.playerLocomotion === 'ragdoll'
    ) {
      return;
    }
    this.audio.unlock();
    this.phoneOpen = false;
    this.weaponWheelOpen = false;
    this.characterWheelOpen = false;
    this.rightMouseAim = false;
    this.virtualAim = false;
    this.leftMouseDown = false;
    this.virtualFire = false;
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.virtualSprint = false;
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    this.clothesShopOpen = true;
    this.audio.playPhoneBeep(true);
    this.emitHud();
  }

  public closeClothesShop(): void {
    if (!this.clothesShopOpen) return;
    this.clothesShopOpen = false;
    this.audio.playPhoneBeep(false);
    this.emitHud();
  }

  public buyOrEquipOutfit(outfitId: string): void {
    const item = CLOTHES_OUTFITS.find((o) => o.id === outfitId);
    if (!item) return;
    const loadout = this.characterClothes[this.activeCharacter];
    if (item.id === 'default') {
      const def = getDefaultClothingForCharacter(this.activeCharacter);
      loadout.outfitId = 'default';
      loadout.shirtColor = def.shirtColor;
      loadout.pantsColor = def.pantsColor;
      loadout.shoeColor = def.shoeColor;
      this.playerRig.setClothingStyle(loadout);
      this.audio.playSaveConfirm();
      this.showToast(`Equipped ${item.name}`);
      this.emitHud();
      return;
    }
    if (!this.ownedOutfits.has(item.id)) {
      if (this.cash < item.price) {
        this.showToast(`Need $${item.price} for ${item.name}`);
        return;
      }
      this.cash -= item.price;
      this.ownedOutfits.add(item.id);
      this.ownedShirtColors.add(item.shirtColor);
      this.ownedPantsColors.add(item.pantsColor);
      this.showToast(`Purchased ${item.name} (-$${item.price})`);
    } else {
      this.showToast(`Equipped ${item.name}`);
    }
    loadout.outfitId = item.id;
    loadout.shirtColor = item.shirtColor;
    loadout.pantsColor = item.pantsColor;
    loadout.shoeColor = item.shoeColor;
    this.playerRig.setClothingStyle(loadout);
    this.audio.playSaveConfirm();
    this.emitHud();
  }

  public buyOrEquipBrand(brandId: ShirtBrandId): void {
    const brand = CLOTHES_BRANDS.find((b) => b.id === brandId);
    if (!brand) return;
    const loadout = this.characterClothes[this.activeCharacter];
    if (brand.price > 0 && !this.ownedBrands.has(brand.id)) {
      if (this.cash < brand.price) {
        this.showToast(`Need $${brand.price} for ${brand.name} back print`);
        return;
      }
      this.cash -= brand.price;
      this.ownedBrands.add(brand.id);
      this.showToast(`Purchased ${brand.name} back sticker (-$${brand.price})`);
    } else {
      this.showToast(
        brand.id === 'none'
          ? 'Removed shirt back sticker (Plain back)'
          : `Equipped ${brand.name} on shirt back`,
      );
    }
    loadout.shirtBrand = brand.id;
    this.playerRig.setClothingStyle(loadout);
    this.audio.playSaveConfirm();
    this.emitHud();
  }

  public buyOrEquipShirtColor(color: number): void {
    const swatch = SHIRT_COLOR_SWATCHES.find((s) => s.color === color);
    const loadout = this.characterClothes[this.activeCharacter];
    const charDef = getDefaultClothingForCharacter(this.activeCharacter).shirtColor;
    const price = color === charDef ? 0 : (swatch?.price ?? 80);
    if (price > 0 && !this.ownedShirtColors.has(color)) {
      if (this.cash < price) {
        this.showToast(`Need $${price} for ${swatch?.name ?? 'Shirt Color'}`);
        return;
      }
      this.cash -= price;
      this.ownedShirtColors.add(color);
      this.showToast(`Purchased ${swatch?.name ?? 'Shirt'} (-$${price})`);
    } else {
      this.showToast(`Equipped ${swatch?.name ?? 'Shirt Color'}`);
    }
    loadout.outfitId = 'custom';
    loadout.shirtColor = color;
    this.playerRig.setClothingStyle(loadout);
    this.audio.playSaveConfirm();
    this.emitHud();
  }

  public buyOrEquipPantsColor(color: number): void {
    const swatch = PANTS_COLOR_SWATCHES.find((s) => s.color === color);
    const loadout = this.characterClothes[this.activeCharacter];
    const charDef = getDefaultClothingForCharacter(this.activeCharacter).pantsColor;
    const price = color === charDef ? 0 : (swatch?.price ?? 70);
    if (price > 0 && !this.ownedPantsColors.has(color)) {
      if (this.cash < price) {
        this.showToast(`Need $${price} for ${swatch?.name ?? 'Pants Color'}`);
        return;
      }
      this.cash -= price;
      this.ownedPantsColors.add(color);
      this.showToast(`Purchased ${swatch?.name ?? 'Pants'} (-$${price})`);
    } else {
      this.showToast(`Equipped ${swatch?.name ?? 'Pants Color'}`);
    }
    loadout.outfitId = 'custom';
    loadout.pantsColor = color;
    this.playerRig.setClothingStyle(loadout);
    this.audio.playSaveConfirm();
    this.emitHud();
  }

  public skipReunionCutscene(): void {
    if (this.industrialTourPhase === 'cutscene') {
      this.audio.unlock();
      this.finishReunionCutscene();
      return;
    }
    if (this.corruptionPhase === 'cutscene') {
      this.audio.unlock();
      this.beginCorruptionAmbushFight();
      return;
    }
    if (this.corruptionWorsePhase === 'cutscene_intro') {
      this.audio.unlock();
      this.beginCorruptionWorseBuildingFight();
      return;
    }
    if (this.corruptionWorsePhase === 'heli_arrive') {
      this.audio.unlock();
      this.beginCorruptionWorseHeliFight();
      return;
    }
    if (this.fullCorruptPhase === 'cutscene_intro') {
      this.audio.unlock();
      this.beginFullCorruptBuildingFight();
      return;
    }
    if (this.fullCorruptPhase === 'roof_dialogue') {
      this.audio.unlock();
      this.triggerFullCorruptHeliArrive();
      return;
    }
    if (this.fullCorruptPhase === 'heli_arrive') {
      this.audio.unlock();
      this.beginFullCorruptHeliFight();
      return;
    }
    if (this.fullCorruptPhase === 'heli_explosion_dialogue') {
      this.audio.unlock();
      this.beginFullCorruptHelipadClear();
      return;
    }
    if (this.fullCorruptPhase === 'elevator_cutscene') {
      this.audio.unlock();
      this.finishFullCorruptElevatorCutscene();
      return;
    }
    if (this.fullCorruptPhase === 'going_home') {
      this.audio.unlock();
      this.completeFullCorruptGoingHomeImmediately();
    }
  }

  public setVolume(volume: number): void {
    this.audio.setMasterVolume(volume);
  }

  public getVolume(): number {
    return this.audio.getMasterVolume();
  }

  public playVolumeTest(): void {
    this.audio.playUiTestTone();
  }

  public setQualityPreset(preset: QualityPreset): void {
    this.qualityPreset = preset;
    this.applyQualitySettings(false);
  }

  public getQualityPreset(): QualityPreset {
    return this.qualityPreset;
  }

  public getQualityTier(): ResolvedQualityTier {
    return this.qualityTier;
  }

  private applyQualitySettings(initial = false): void {
    const tier: ResolvedQualityTier = this.isSoftwareGl
      ? 'low'
      : resolveQualityPreset(this.qualityPreset);
    this.qualityTier = tier;

    const shadowsOn = !this.isSoftwareGl && tier !== 'low';
    this.renderer.shadowMap.enabled = shadowsOn;
    this.renderer.shadowMap.type =
      tier === 'medium' ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    this.sunLight.castShadow = shadowsOn;

    const mapSize = tier === 'medium' ? 1024 : 2048;
    if (
      this.sunLight.shadow.mapSize.x !== mapSize ||
      this.sunLight.shadow.mapSize.y !== mapSize
    ) {
      this.sunLight.shadow.mapSize.set(mapSize, mapSize);
      this.sunLight.shadow.map?.dispose();
      this.sunLight.shadow.map = null;
    }
    const frustumHalf = tier === 'medium' ? 38 : 55;
    this.sunLight.shadow.camera.left = -frustumHalf;
    this.sunLight.shadow.camera.right = frustumHalf;
    this.sunLight.shadow.camera.top = frustumHalf;
    this.sunLight.shadow.camera.bottom = -frustumHalf;
    this.sunLight.shadow.camera.updateProjectionMatrix();
    this.renderer.shadowMap.needsUpdate = true;

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setPixelRatio(this.getTargetPixelRatio());
    this.renderer.setSize(w, h);
    this.camera.far = tier === 'low' ? 680 : tier === 'medium' ? 920 : 1350;
    this.camera.updateProjectionMatrix();

    this.atmosphere.setQualityTier(tier);
    this.particles.setMaxActive(
      tier === 'low' ? 65 : tier === 'medium' ? 105 : 140,
    );
    this.hudEmitInterval =
      tier === 'low' ? 0.1 : tier === 'medium' ? 0.07 : 0.05;

    if (!initial) {
      this.world.setShadowsEnabled(shadowsOn);
      for (let i = 0; i < this.vehicles.length; i++) {
        this.vehicles[i].setCastShadow(shadowsOn);
      }
      if (this.introCar) {
        this.introCar.setCastShadow(shadowsOn);
      }
      for (let i = 0; i < this.airplanes.length; i++) {
        this.airplanes[i].setCastShadow(shadowsOn);
      }
      for (const id of CHARACTER_ORDER) {
        this.characterRigs[id].setCastShadow(shadowsOn);
      }
      for (let i = 0; i < this.pedestrians.length; i++) {
        const p = this.pedestrians[i];
        p.rig.setCastShadow(shadowsOn && Boolean(p.isPolice || p.isRobber));
      }
      for (let i = 0; i < this.introAttackers.length; i++) {
        this.introAttackers[i].rig.setCastShadow(shadowsOn);
      }
      if (this.menuHolding) {
        this.renderer.render(this.scene, this.camera);
      }
    }
  }

  private updateInteriorLightsVisibility(refX: number, refZ: number): void {
    const lights = this.world.interiorLights;
    const maxDistSq = 42 * 42;
    for (let i = 0; i < lights.length; i++) {
      const entry = lights[i];
      const dx = entry.x - refX;
      const dz = entry.z - refZ;
      entry.light.visible = dx * dx + dz * dz < maxDistSq;
    }
  }

  public setPhoneOpen(open: boolean): void {
    this.audio.unlock();
    if (open) {
      this.weaponWheelOpen = false;
      this.characterWheelOpen = false;
      this.rightMouseAim = false;
      this.virtualAim = false;
    } else if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      try {
        this.mediaRecorder.stop();
      } catch {
        // Ignore stop errors when closing phone
      }
      this.mediaRecorder = null;
      this.videoRecordCanvas = null;
      this.videoRecordCtx = null;
      this.recordedChunks = [];
    }
    this.phoneOpen = open;
    this.audio.playPhoneBeep(open);
    this.emitHud();
  }

  private isActiveRobberPhase(phase?: Pedestrian['robberPhase']): boolean {
    return (
      phase === 'threatening' ||
      phase === 'grabbing' ||
      phase === 'fleeing'
    );
  }

  private isCorruptionWorseActive(): boolean {
    return (
      this.corruptionWorsePhase !== 'available' &&
      this.corruptionWorsePhase !== 'completed'
    );
  }

  private isFullCorruptActive(): boolean {
    return (
      this.fullCorruptPhase !== 'available' &&
      this.fullCorruptPhase !== 'completed'
    );
  }

  private isFullCorruptCombatActive(): boolean {
    return this.isFullCorruptActive() && this.fullCorruptPhase !== 'going_home';
  }

  private isInHeliGunnerMode(): boolean {
    return (
      this.corruptionWorsePhase === 'heli_fight' ||
      this.fullCorruptPhase === 'heli_fight' ||
      this.fullCorruptPhase === 'heli_boss' ||
      this.fullCorruptPhase === 'helipad_clear'
    );
  }

  private isAnyMissionActive(): boolean {
    return (
      this.industrialTourPhase === 'cutscene' ||
      this.industrialTourPhase === 'tour' ||
      this.industrialTourPhase === 'finish' ||
      this.corruptionPhase === 'cutscene' ||
      this.corruptionPhase === 'ambush_fight' ||
      this.corruptionPhase === 'driveby_hunt' ||
      this.corruptionPhase === 'done_marker' ||
      this.isCorruptionWorseActive() ||
      this.isFullCorruptActive() ||
      this.kirsScooterMissionPhase === 'active'
    );
  }

  private isNpcHiddenByMission(ped: Pedestrian): boolean {
    return (
      (this.isCorruptionWorseActive() || this.isFullCorruptCombatActive()) &&
      !ped.isCorruptedAttacker
    );
  }

  private clearActiveRobbers(): void {
    let removedAny = false;
    for (let i = this.pedestrians.length - 1; i >= 0; i--) {
      const p = this.pedestrians[i];
      if (!p.isRobber) continue;
      removedAny = true;
      if (p.convoPartnerId !== null) {
        this.clearPedConversation(p.id);
      }
      if (this.talkChoicePedId === p.id) {
        this.closeTalkChoice(false);
      }
      if (p.weaponAttachment) {
        p.rig.weaponMount.remove(p.weaponAttachment.root);
        p.weaponAttachment.dispose();
      }
      this.scene.remove(p.rig.root);
      this.scene.remove(p.rig.ragdollGroup);
      p.rig.dispose();
      this.pedestrians.splice(i, 1);
    }
    if (removedAny) {
      for (let i = 0; i < this.pedestrians.length; i++) {
        const ped = this.pedestrians[i];
        if (ped.stationary && ped.panicTimer > 0) {
          ped.panicTimer = 0;
        }
      }
      this.activeSpeeches = this.activeSpeeches.filter(
        (s) => s.speakerId <= 0 || this.pedestrians.some((p) => p.id === s.speakerId),
      );
    }
    this.recordSawRobbery = false;
    this.latestRobberyEvent = null;
    this.robberSpawnTimer = 18;
  }

  private setNonEnemyNpcsSuppressed(suppressed: boolean): void {
    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];
      if (p.isCorruptedAttacker) continue;
      if (suppressed) {
        p.rig.setUmbrella(false, p.id);
        p.rig.root.visible = false;
        p.rig.ragdollGroup.visible = false;
      } else {
        p.rig.root.visible = true;
        p.rig.ragdollGroup.visible = p.state === 'ragdoll';
      }
    }
    if (this.kirsRig) {
      this.kirsRig.root.visible = !suppressed;
    }
    for (let i = 0; i < this.vehicles.length; i++) {
      const car = this.vehicles[i];
      if (car === this.playerVehicle) continue;
      if (suppressed && (car.aiMode === 'traffic' || car.aiMode === 'police')) {
        car.root.visible = false;
        if (car.npcDriverRig) car.npcDriverRig.root.visible = false;
        if (car.npcPassengerRig) car.npcPassengerRig.root.visible = false;
      } else if (!suppressed) {
        if (car.npcDriverRig) car.npcDriverRig.root.visible = true;
        if (car.npcPassengerRig) car.npcPassengerRig.root.visible = true;
      }
    }
    if (suppressed) {
      this.activeConversations.length = 0;
      this.pendingNpcReply = null;
      this.closeTalkChoice(false);
      this.wantedLevel = 0;
      this.wantedCooldown = 0;
    }
  }

  private getCssFilterString(filter: CameraFilter): string {
    if (filter === 'coastal') return 'saturate(1.24) contrast(1.06) brightness(1.03)';
    if (filter === 'sunset') return 'sepia(0.32) saturate(1.42) contrast(1.08)';
    if (filter === 'noir') return 'grayscale(1) contrast(1.28)';
    if (filter === 'vivid') return 'saturate(1.55) contrast(1.12)';
    return 'none';
  }

  private drawWebglFrameToCanvas(
    ctx: CanvasRenderingContext2D,
    outW: number,
    outH: number,
    filter: CameraFilter,
  ): void {
    const srcCanvas = this.renderer.domElement;
    ctx.filter = this.getCssFilterString(filter);
    const srcAspect = srcCanvas.width / Math.max(1, srcCanvas.height);
    const dstAspect = outW / outH;
    let sx = 0;
    let sy = 0;
    let sw = srcCanvas.width;
    let sh = srcCanvas.height;
    if (srcAspect > dstAspect) {
      sw = srcCanvas.height * dstAspect;
      sx = (srcCanvas.width - sw) * 0.5;
    } else {
      sh = srcCanvas.width / dstAspect;
      sy = (srcCanvas.height - sh) * 0.5;
    }
    ctx.drawImage(srcCanvas, sx, sy, sw, sh, 0, 0, outW, outH);
    ctx.filter = 'none';
    const grad = ctx.createRadialGradient(
      outW * 0.5,
      outH * 0.5,
      outW * 0.28,
      outW * 0.5,
      outH * 0.5,
      outW * 0.65,
    );
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.34)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, outW, outH);
  }

  public capturePhotoDataUrl(filter: CameraFilter): string {
    this.audio.unlock();
    this.renderer.render(this.scene, this.camera);
    const outW = 560;
    const outH = 340;
    const offscreen = document.createElement('canvas');
    offscreen.width = outW;
    offscreen.height = outH;
    const ctx = offscreen.getContext('2d');
    if (ctx) {
      this.drawWebglFrameToCanvas(ctx, outW, outH, filter);
    }
    this.audio.playCameraShutter();
    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];
      if (
        p.isRobber &&
        p.alive &&
        this.isActiveRobberPhase(p.robberPhase) &&
        !p.robberPhotographed &&
        p.pos.distanceTo(this.playerPos) < 36
      ) {
        p.robberPhotographed = true;
        this.cash += 150;
        this.showToast('Robbery Evidence Captured! +$150 Tip');
        this.emitHud();
        break;
      }
    }
    return offscreen.toDataURL('image/jpeg', 0.84);
  }

  public startVideoRecording(filter: CameraFilter): boolean {
    this.audio.unlock();
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      return false;
    }
    const canvas = document.createElement('canvas');
    canvas.width = 560;
    canvas.height = 340;
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;

    this.renderer.render(this.scene, this.camera);
    this.drawWebglFrameToCanvas(ctx, 560, 340, filter);
    this.recordPosterDataUrl = canvas.toDataURL('image/jpeg', 0.82);

    this.videoRecordCanvas = canvas;
    this.videoRecordCtx = ctx;
    this.videoRecordFilter = filter;
    this.recordedChunks = [];
    this.recordStartedAt = performance.now();
    this.recordSawRobbery = this.pedestrians.some(
      (p) =>
        p.isRobber &&
        p.alive &&
        this.isActiveRobberPhase(p.robberPhase) &&
        p.pos.distanceTo(this.playerPos) < 36,
    );

    if (typeof MediaRecorder === 'undefined' || !canvas.captureStream) {
      this.videoRecordCanvas = null;
      this.videoRecordCtx = null;
      return false;
    }

    const stream = canvas.captureStream(24);
    const mimeCandidates = [
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm',
    ];
    const mimeType = mimeCandidates.find((m) =>
      MediaRecorder.isTypeSupported(m),
    );
    try {
      const rec = mimeType
        ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 1_500_000 })
        : new MediaRecorder(stream);
      rec.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          this.recordedChunks.push(ev.data);
        }
      };
      rec.start(250);
      this.mediaRecorder = rec;
      this.audio.playPhoneBeep(true);
      return true;
    } catch {
      this.videoRecordCanvas = null;
      this.videoRecordCtx = null;
      return false;
    }
  }

  public stopVideoRecording(): Promise<{
    videoUrl: string;
    posterDataUrl: string;
    durationSec: number;
    robberyEvidence: boolean;
  } | null> {
    this.audio.unlock();
    const rec = this.mediaRecorder;
    const posterDataUrl = this.recordPosterDataUrl;
    const durationSec = Math.max(
      1,
      Math.round((performance.now() - this.recordStartedAt) / 1000),
    );
    const robberyEvidence =
      this.recordSawRobbery ||
      this.pedestrians.some(
        (p) =>
          p.isRobber &&
          p.alive &&
          this.isActiveRobberPhase(p.robberPhase) &&
          p.pos.distanceTo(this.playerPos) < 36,
      );

    if (!rec || rec.state === 'inactive') {
      this.videoRecordCanvas = null;
      this.videoRecordCtx = null;
      this.mediaRecorder = null;
      return Promise.resolve(null);
    }

    return new Promise((resolve) => {
      rec.onstop = () => {
        const blob = new Blob(this.recordedChunks, {
          type: rec.mimeType || 'video/webm',
        });
        this.recordedChunks = [];
        this.mediaRecorder = null;
        this.videoRecordCanvas = null;
        this.videoRecordCtx = null;
        rec.stream.getTracks().forEach((track) => track.stop());
        this.audio.playPhoneBeep(false);

        if (robberyEvidence) {
          for (let i = 0; i < this.pedestrians.length; i++) {
            const p = this.pedestrians[i];
            if (
              p.isRobber &&
              p.alive &&
              this.isActiveRobberPhase(p.robberPhase) &&
              !p.robberPhotographed &&
              p.pos.distanceTo(this.playerPos) < 36
            ) {
              p.robberPhotographed = true;
              this.cash += 150;
              this.showToast('Robbery Video Captured! +$150 Tip');
              this.emitHud();
              break;
            }
          }
        }

        if (blob.size === 0) {
          resolve(null);
          return;
        }
        const videoUrl = URL.createObjectURL(blob);
        resolve({
          videoUrl,
          posterDataUrl,
          durationSec,
          robberyEvidence,
        });
      };
      rec.stop();
    });
  }

  public reportRobberyToPolice(): void {
    this.audio.unlock();
    const activeRobber = this.isAnyMissionActive()
      ? undefined
      : this.pedestrians.find(
          (p) =>
            p.isRobber &&
            p.alive &&
            this.isActiveRobberPhase(p.robberPhase),
        );
    this.audio.playPhoneBeep(true);
    if (!activeRobber) {
      this.showToast('911 Dispatch: No active store robbery reported right now.');
      return;
    }
    const zone = this.world.query.interiors.find(
      (z) => z.id === activeRobber.robberTargetZoneId,
    );
    const storeName = zone ? zone.name : 'local store';
    if (!activeRobber.robberReported) {
      activeRobber.robberReported = true;
      this.cash += 100;
      if (zone) {
        const outPt = this.getStoreOutsidePoint(zone);
        this.spawnWalkingPoliceOfficer(
          outPt.x + (Math.random() - 0.5) * 3,
          outPt.z + (Math.random() - 0.5) * 3,
          Math.atan2(zone.doorX - outPt.x, zone.doorZ - outPt.z),
        );
      }
      this.showToast(`911 Dispatched to ${storeName}! +$100 Tip`);
    } else {
      this.showToast(`SPPD units already responding to ${storeName}!`);
    }
    this.emitHud();
  }

  public callCrewMate(id: CharacterId): void {
    this.audio.unlock();
    this.audio.playPhoneBeep(true);
    const district = this.getProtagonistDistrict(id);
    const reply = PROTAGONIST_GANGSTER_LINES[id].callReply;
    let shown = false;
    const showCallToast = () => {
      if (shown) return;
      shown = true;
      this.showToast(`${CHARACTER_SPECS[id].name} (${district}): "${reply}"`);
      this.emitHud();
    };
    const queued = this.audio.speakProtagonistLine(id, reply, true, 0, {
      onStart: showCallToast,
    });
    if (!queued) {
      showCallToast();
    } else {
      window.setTimeout(showCallToast, 1400);
    }
  }

  public setWeaponWheelOpen(open: boolean): void {
    this.audio.unlock();
    if (open) {
      this.characterWheelOpen = false;
      this.phoneOpen = false;
    }
    if (this.wasted) {
      this.weaponWheelOpen = false;
    } else {
      this.weaponWheelOpen = open;
      if (open) {
        this.wheelHoveredWeapon = this.equippedWeapon;
      }
    }
    this.emitHud();
  }

  public setWheelHoveredWeapon(id: WeaponId): void {
    this.wheelHoveredWeapon = id;
  }

  public selectWeapon(id: WeaponId): void {
    this.audio.unlock();
    if (this.equippedWeapon !== id) {
      this.equippedWeapon = id;
      this.reloadTimer = 0;
      if (WEAPON_SPECS[id].category === 'melee') {
        this.virtualAim = false;
      }
      this.weaponAttachment.setEquipped(id);
      this.showToast(`Equipped: ${WEAPON_SPECS[id].name}`);
    }
    this.weaponWheelOpen = false;
    this.emitHud();
  }

  public setCharacterWheelOpen(open: boolean): void {
    this.audio.unlock();
    if (open) {
      this.weaponWheelOpen = false;
      this.phoneOpen = false;
    }
    if (this.wasted || this.playerLocomotion === 'ragdoll') {
      this.characterWheelOpen = false;
    } else {
      this.characterWheelOpen = open;
      if (open) {
        this.wheelHoveredCharacter = this.activeCharacter;
      }
    }
    this.emitHud();
  }

  public setWheelHoveredCharacter(id: CharacterId): void {
    this.wheelHoveredCharacter = id;
  }

  private createInitialProtagonistStates(): Record<CharacterId, ProtagonistState> {
    const makeState = (id: CharacterId): ProtagonistState => {
      const spec = CHARACTER_SPECS[id];
      const [hx, hz] = spec.homePos;
      const hy = this.world.query.getGroundHeight(hx, hz);
      return {
        pos: new THREE.Vector3(hx, hy, hz),
        vel: new THREE.Vector3(),
        yaw: spec.homeYaw,
        grounded: true,
        locomotion: 'idle',
        health: spec.maxHealth,
        stamina: 100,
        equippedWeapon: 'fists',
        vehicle: null,
        aircraft: null,
        camYaw: spec.homeYaw,
        camPitch: 0.28,
      };
    };
    return {
      marc: makeState('marc'),
      miggy: makeState('miggy'),
      zach: makeState('zach'),
    };
  }

  private getProtagonistDistrict(id: CharacterId): string {
    if (id === this.activeCharacter) {
      return this.world.getDistrictName(this.playerPos.x, this.playerPos.z);
    }
    const st = this.protagonistStates[id];
    const p = st.vehicle ? st.vehicle.pos : st.aircraft ? st.aircraft.pos : st.pos;
    return this.world.getDistrictName(p.x, p.z);
  }

  private snapCameraToPlayer(): void {
    if (
      this.firstPerson &&
      !this.introActive &&
      !this.wasted &&
      this.playerLocomotion !== 'ragdoll' &&
      this.exerciseTimer <= 0
    ) {
      if (this.playerAircraft) {
        this.playerAircraft.cockpitCameraAnchor.getWorldPosition(this.camPos);
        this.camYaw = this.playerAircraft.yaw;
        this.camPitch = -this.playerAircraft.pitch;
        this._v3
          .set(0, 1, 0)
          .applyQuaternion(this.playerAircraft.bodyPivot.getWorldQuaternion(this._q1));
        this.camera.up.copy(this._v3).normalize();
      } else {
        this.camera.up.set(0, 1, 0);
        const eyeH = this.playerVehicle
          ? 1.25
          : this.crouched
            ? 0.98
            : 1.56;
        const fwdPush = this.playerVehicle ? 0.12 : 0.16;
        this.camPos.set(
          this.playerPos.x + Math.sin(this.camYaw) * fwdPush,
          this.playerPos.y + eyeH,
          this.playerPos.z + Math.cos(this.camYaw) * fwdPush,
        );
      }
      const cosP = Math.cos(this.camPitch);
      const sinP = Math.sin(this.camPitch);
      this.camTarget.set(
        this.camPos.x + Math.sin(this.camYaw) * cosP * 12,
        this.camPos.y - sinP * 12,
        this.camPos.z + Math.cos(this.camYaw) * cosP * 12,
      );
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camTarget);
      return;
    }
    this.camera.up.set(0, 1, 0);
    const dist = this.playerAircraft
      ? this.playerAircraft.spec.cameraDistance
      : this.playerVehicle
        ? 6.8
        : 4.6;
    const lookH =
      this.playerVehicle || this.playerAircraft
        ? 1.15
        : this.crouched
          ? 0.96
          : 1.45;
    this.camTarget.set(this.playerPos.x, this.playerPos.y + lookH, this.playerPos.z);
    const cosP = Math.cos(this.camPitch);
    const sinP = Math.sin(this.camPitch);
    this.camPos.set(
      this.camTarget.x - Math.sin(this.camYaw) * cosP * dist,
      this.camTarget.y + sinP * dist + 0.65,
      this.camTarget.z - Math.cos(this.camYaw) * cosP * dist,
    );
    const w = this.world.query;
    for (let step = 1; step <= 8; step++) {
      const t = step / 8;
      const sx = THREE.MathUtils.lerp(this.camTarget.x, this.camPos.x, t);
      const sy = THREE.MathUtils.lerp(this.camTarget.y, this.camPos.y, t);
      const sz = THREE.MathUtils.lerp(this.camTarget.z, this.camPos.z, t);
      let blocked = false;
      for (let bIdx = 0; bIdx < w.buildings.length; bIdx++) {
        const b = w.buildings[bIdx];
        if (sy < (b.minY ?? 0) - 0.15 || sy > b.height + 0.15) continue;
        if (
          sx >= b.minX - 0.24 &&
          sx <= b.maxX + 0.24 &&
          sz >= b.minZ - 0.24 &&
          sz <= b.maxZ + 0.24
        ) {
          blocked = true;
          break;
        }
      }
      if (blocked) {
        const safeT = Math.max(0.22, (step - 1) / 8);
        this.camPos.set(
          THREE.MathUtils.lerp(this.camTarget.x, this.camPos.x, safeT),
          THREE.MathUtils.lerp(this.camTarget.y, this.camPos.y, safeT),
          THREE.MathUtils.lerp(this.camTarget.z, this.camPos.z, safeT),
        );
        break;
      }
    }
    const snapFloor = Math.max(
      this.getWalkableSurfaceY(this.camPos.x, this.camPos.z, Math.max(this.camPos.y, this.playerPos.y)),
      w.waterLevel,
    );
    if (this.camPos.y < snapFloor + 0.55) {
      this.camPos.y = snapFloor + 0.55;
    }
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);
  }

  private vacateCrewFromCraft(vehicle: Vehicle | null, aircraft: Airplane | null): void {
    for (const cid of CHARACTER_ORDER) {
      if (cid === this.activeCharacter) continue;
      const st = this.protagonistStates[cid];
      if (vehicle && st.vehicle === vehicle) {
        const rig = this.characterRigs[cid];
        const exitPos = vehicle.getExitPosition(cid === 'zach' ? 1 : -1);
        const gy = this.world.query.getGroundHeight(exitPos.x, exitPos.z);
        vehicle.driverSeat.remove(rig.root);
        vehicle.passengerSeat.remove(rig.root);
        vehicle.rearPassengerSeat.remove(rig.root);
        vehicle.rearPassengerSeat2.remove(rig.root);
        this.scene.add(rig.root);
        st.pos.set(exitPos.x, Math.max(exitPos.y, gy), exitPos.z);
        st.yaw = vehicle.yaw;
        st.locomotion = 'idle';
        st.vehicle = null;
        if (vehicle.driver === 'crew') vehicle.driver = null;
        rig.root.position.copy(st.pos);
        rig.root.rotation.set(0, st.yaw, 0);
        rig.updateAnimation('idle', 0.016, 0, this.elapsed, 0, st.pos.y);
      }
      if (aircraft && st.aircraft === aircraft) {
        const rig = this.characterRigs[cid];
        const exitPos = aircraft.getExitPosition(-1);
        const gy = this.world.query.getGroundHeight(exitPos.x, exitPos.z);
        aircraft.driverSeat.remove(rig.root);
        this.scene.add(rig.root);
        st.pos.set(exitPos.x, Math.max(exitPos.y, gy), exitPos.z);
        st.yaw = aircraft.yaw;
        st.locomotion = 'idle';
        st.aircraft = null;
        aircraft.driver = null;
        rig.root.position.copy(st.pos);
        rig.root.rotation.set(0, st.yaw, 0);
        rig.updateAnimation('idle', 0.016, 0, this.elapsed, 0, st.pos.y);
      }
    }
  }

  public selectCharacter(id: CharacterId): void {
    this.audio.unlock();
    if (
      this.introActive ||
      this.industrialTourPhase === 'cutscene' ||
      this.corruptionPhase === 'cutscene' ||
      this.corruptionPhase === 'ambush_fight' ||
      this.corruptionPhase === 'driveby_hunt' ||
      (this.corruptionWorsePhase !== 'available' &&
        this.corruptionWorsePhase !== 'completed' &&
        this.corruptionWorsePhase !== 'post_dialogue') ||
      this.wasted ||
      this.playerLocomotion === 'ragdoll'
    ) {
      this.characterWheelOpen = false;
      this.emitHud();
      return;
    }
    if (this.activeCharacter !== id) {
      if (this.corruptionPhase === 'available' && (id === 'miggy' || id === 'zach')) {
        this.skylineCrewStaged = false;
        this.hideCorruptionCrewWeapons();
      }
      this.cancelVehicleTransition();
      const prevId = this.activeCharacter;
      const nextSpec = CHARACTER_SPECS[id];
      const oldRig = this.playerRig;
      const newRig = this.characterRigs[id];

      // Clear transient active actions before parking outgoing character
      this.exerciseTimer = 0;
      this.exerciseKind = null;
      this.crouched = false;
      this.reloadTimer = 0;
      this.rightMouseAim = false;
      this.virtualAim = false;
      this.leftMouseDown = false;
      this.virtualFire = false;
      this.aimHoldTimer = 0;
      this.virtualMoveX = 0;
      this.virtualMoveY = 0;
      this.virtualSprint = false;
      this.virtualThrottle = 0;
      this.virtualSteer = 0;
      this.virtualHandbrake = false;
      this.virtualFlightPitch = 0;
      this.radioBannerTimer = 0;
      this.audio.setVehicleRadio('off', false, false);

      oldRig.setFirstPersonHidden(false);
      oldRig.weaponMount.remove(this.weaponAttachment.root);
      oldRig.setWeaponPose('none', false, 0, false, 0);

      // Save outgoing protagonist state right at their current world location
      const prevState = this.protagonistStates[prevId];
      if (this.playerVehicle) {
        prevState.pos.copy(this.playerVehicle.pos);
        prevState.yaw = this.playerVehicle.yaw;
        prevState.locomotion = 'drive';
        this.playerVehicle.driver = 'crew';
        this.playerVehicle.aiMode = 'parked';
      } else if (this.playerAircraft) {
        prevState.pos.copy(this.playerAircraft.pos);
        prevState.yaw = this.playerAircraft.yaw;
        prevState.locomotion = 'fly';
        this.playerAircraft.driver = 'crew';
      } else {
        prevState.pos.copy(this.playerPos);
        prevState.yaw = this.playerYaw;
        const depth = this.world.query.getWaterDepth(this.playerPos.x, this.playerPos.z);
        prevState.locomotion = depth > 1.05 ? 'treadWater' : 'idle';
        oldRig.root.position.copy(prevState.pos);
        oldRig.root.rotation.set(0, prevState.yaw, 0);
        oldRig.updateAnimation(prevState.locomotion, 0.016, 0, this.elapsed, 0, prevState.pos.y);
      }
      prevState.vel.set(0, 0, 0);
      prevState.grounded = this.playerGrounded;
      prevState.health = this.health;
      prevState.stamina = this.stamina;
      prevState.equippedWeapon = this.equippedWeapon;
      prevState.vehicle = this.playerVehicle;
      prevState.aircraft = this.playerAircraft;
      prevState.camYaw = this.camYaw;
      prevState.camPitch = this.camPitch;

      // Activate incoming protagonist at their own separated location
      const next = this.protagonistStates[id];
      this.activeCharacter = id;
      this.playerRig = newRig;
      newRig.stopRagdoll();
      newRig.setFitnessLevel(this.characterFitness[id]);
      newRig.setClothingStyle(this.characterClothes[id]);

      if (next.vehicle && !next.vehicle.waterlogged) {
        this.playerVehicle = next.vehicle;
        this.playerAircraft = null;
        next.vehicle.driver = 'player';
        next.vehicle.aiMode = 'parked';
        this.playerPos.copy(next.vehicle.pos);
        this.playerYaw = next.vehicle.yaw;
        this.playerGrounded = true;
        this.playerLocomotion = 'drive';
        if (next.vehicle.driverSeat !== newRig.root.parent) {
          this.scene.remove(newRig.root);
          next.vehicle.driverSeat.add(newRig.root);
          newRig.root.position.set(0, -0.32, 0);
          newRig.root.rotation.set(0, 0, 0);
        }
        this.audio.setVehicleRadio(next.vehicle.radioStation, true, false);
        this.radioBannerTimer = 2.8;
      } else if (next.aircraft && !next.aircraft.waterlogged) {
        this.playerAircraft = next.aircraft;
        this.playerVehicle = null;
        next.aircraft.driver = 'player';
        this.playerPos.copy(next.aircraft.pos);
        this.playerYaw = next.aircraft.yaw;
        this.playerGrounded = !next.aircraft.airborne;
        this.playerLocomotion = 'fly';
        if (next.aircraft.driverSeat !== newRig.root.parent) {
          this.scene.remove(newRig.root);
          next.aircraft.driverSeat.add(newRig.root);
          newRig.root.position.set(0, -0.32, 0);
          newRig.root.rotation.set(0, 0, 0);
        }
        this.audio.setVehicleRadio(next.aircraft.radioStation, true, false);
        this.radioBannerTimer = 2.8;
      } else {
        this.playerVehicle = null;
        this.playerAircraft = null;
        next.vehicle = null;
        next.aircraft = null;
        if (newRig.root.parent !== this.scene) {
          this.scene.add(newRig.root);
        }
        const gy = this.world.query.getGroundHeight(next.pos.x, next.pos.z);
        this.playerPos.set(next.pos.x, Math.max(next.pos.y, gy), next.pos.z);
        this.playerVel.set(0, 0, 0);
        this.playerYaw = next.yaw;
        this.playerGrounded = next.grounded;
        this.playerLocomotion = next.locomotion;
        newRig.root.position.copy(this.playerPos);
        newRig.root.rotation.set(0, this.playerYaw, 0);
      }

      this.equippedWeapon = next.equippedWeapon;
      this.weaponAttachment.setEquipped(this.equippedWeapon);
      this.weaponAttachment.root.visible = !this.playerAircraft;
      newRig.weaponMount.add(this.weaponAttachment.root);

      this.maxHealth = nextSpec.maxHealth;
      this.health = Math.min(nextSpec.maxHealth, Math.max(15, next.health));
      this.stamina = Math.min(100, Math.max(this.stamina, next.stamina, 80));

      this.camYaw = next.camYaw;
      this.camPitch = this.firstPerson
        ? THREE.MathUtils.clamp(next.camPitch - 0.14, -0.95, 1.15)
        : next.camPitch;
      newRig.setFirstPersonHidden(this.firstPerson);
      this.snapCameraToPlayer();

      this.introPostFadeDuration = 0.24;
      this.introPostFadePeak = 0.62;
      this.introPostFadeTimer = 0.24;
      this.introFadeOpacity = 0.62;

      const district = this.world.getDistrictName(this.playerPos.x, this.playerPos.z);
      this.showToast(`Playing as ${nextSpec.name} — ${district}`);
      this.speakProtagonist(id, pickProtagonistLine(id, 'switchLines'), true, 2.7);
    }
    this.characterWheelOpen = false;
    this.emitHud();
  }

  private getPunchPowerMultiplier(id: CharacterId): number {
    const fit = this.characterFitness[id];
    return CHARACTER_SPECS[id].meleeMultiplier * (1 + (fit / 100) * 1.45);
  }

  private findNearestGymStation(): GymStation | null {
    if (
      this.playerVehicle ||
      this.playerAircraft ||
      this.wasted ||
      this.playerLocomotion === 'ragdoll'
    ) {
      return null;
    }
    const stations = this.world.query.gymStations;
    let best: GymStation | null = null;
    let bestDist = 2.65;
    for (let i = 0; i < stations.length; i++) {
      const s = stations[i];
      const d = Math.hypot(s.x - this.playerPos.x, s.z - this.playerPos.z);
      if (d < bestDist) {
        bestDist = d;
        best = s;
      }
    }
    return best;
  }

  public triggerGymExercise(): void {
    this.audio.unlock();
    if (
      this.playerVehicle ||
      this.wasted ||
      this.playerLocomotion === 'ragdoll' ||
      this.exerciseTimer > 0
    ) {
      return;
    }
    const station = this.findNearestGymStation();
    if (!station) return;
    const gy = this.world.query.getGroundHeight(station.x, station.z);
    this.playerPos.set(station.x, gy, station.z);
    this.playerYaw = station.yaw;
    this.playerVel.set(0, 0, 0);
    this.crouched = false;
    this.playerLocomotion = 'idle';
    this.exerciseKind = station.kind;
    this.exerciseTimer = 2.6;
    this.exerciseRepTimer = 0.25;
    this.weaponAttachment.root.visible = false;
    this.showToast(`Training at ${station.label}...`);
    this.emitHud();
  }

  private equipDriveByFirearm(): boolean {
    if (WEAPON_SPECS[this.equippedWeapon].category !== 'melee') return true;
    const order: WeaponId[] = ['pistol', 'smg', 'rifle', 'shotgun'];
    let chosen: WeaponId = 'pistol';
    for (let i = 0; i < order.length; i++) {
      const id = order[i];
      const ammo = this.weaponAmmo[id];
      if (ammo.clip > 0 || ammo.reserve > 0) {
        chosen = id;
        break;
      }
    }
    this.equippedWeapon = chosen;
    this.reloadTimer = 0;
    this.weaponAttachment.setEquipped(chosen);
    this.showToast(`Drive-By: ${WEAPON_SPECS[chosen].name}`);
    return true;
  }

  public setVirtualAim(active: boolean): void {
    this.audio.unlock();
    if (this.wasted) {
      this.virtualAim = false;
      this.emitHud();
      return;
    }
    if (active && this.playerVehicle && WEAPON_SPECS[this.equippedWeapon].category === 'melee') {
      this.equipDriveByFirearm();
    }
    if (WEAPON_SPECS[this.equippedWeapon].category === 'melee') {
      this.virtualAim = false;
    } else {
      this.virtualAim = active;
    }
    this.emitHud();
  }

  public toggleAim(): void {
    this.setVirtualAim(!this.virtualAim);
  }

  private isAdsActive(): boolean {
    return (
      WEAPON_SPECS[this.equippedWeapon].category !== 'melee' &&
      (this.rightMouseAim || this.virtualAim)
    );
  }

  public triggerReload(): void {
    this.audio.unlock();
    if (this.wasted || this.reloadTimer > 0) return;
    const spec = WEAPON_SPECS[this.equippedWeapon];
    if (spec.infiniteAmmo) return;
    const ammo = this.weaponAmmo[this.equippedWeapon];
    if (ammo.clip >= spec.clipSize || ammo.reserve <= 0) return;

    this.reloadTimer = spec.reloadTime;
    this.audio.playReload();
    this.emitHud();
  }

  public setVirtualFire(active: boolean): void {
    this.audio.unlock();
    this.virtualFire = active;
    if (active) {
      this.fireEquippedWeapon();
    }
  }

  public triggerPunch(): void {
    this.fireEquippedWeapon();
  }

  public fireEquippedWeapon(): void {
    this.audio.unlock();
    if (this.isInHeliGunnerMode()) {
      this.fireHelicopterMg();
      return;
    }
    if (
      this.wasted ||
      this.playerAircraft ||
      this.vehicleTransition ||
      this.weaponWheelOpen ||
      this.characterWheelOpen ||
      this.playerLocomotion === 'ragdoll' ||
      this.playerLocomotion === 'getUp' ||
      this.punchCooldown > 0
    ) {
      return;
    }
    if (!this.playerVehicle) {
      const waterDepth = this.world.query.getWaterDepth(this.playerPos.x, this.playerPos.z);
      if (waterDepth > 1.05) return;
    } else if (WEAPON_SPECS[this.equippedWeapon].category === 'melee') {
      this.equipDriveByFirearm();
    }

    const spec = WEAPON_SPECS[this.equippedWeapon];
    if (spec.category === 'melee') {
      this.meleeIsBat = this.equippedWeapon === 'bat';
      this.punchCooldown = spec.fireInterval;
      this.punchHitDelay = this.meleeIsBat ? 0.13 : 0.09;
      if (this.meleeIsBat) {
        this.playerRig.triggerMeleeSwing();
        this.audio.playBatSwing();
      } else {
        this.playerRig.triggerPunch();
        this.audio.playPunchSwing();
      }
      return;
    }

    if (this.reloadTimer > 0) return;

    const ammo = this.weaponAmmo[this.equippedWeapon];
    if (ammo.clip <= 0) {
      if (ammo.reserve > 0) {
        this.triggerReload();
      } else {
        this.punchCooldown = 0.25;
        this.audio.playEmptyClick();
        this.showToast(`${spec.shortName} out of ammo`);
      }
      return;
    }

    // Consume 1 round & fire firearm (on foot OR drive-by inside vehicle)
    ammo.clip -= 1;
    this.punchCooldown = spec.fireInterval;
    this.aimHoldTimer = 1.65;
    if (this.playerVehicle) {
      const car = this.playerVehicle;
      const localAimYaw = normalizeAngle(this.camYaw - car.yaw);
      const aimPitch = THREE.MathUtils.clamp(-this.camPitch * 0.72, -0.45, 0.45);
      this.weaponAttachment.root.visible = true;
      this.playerRig.setWeaponPose(spec.holdMode, true, aimPitch, false, localAimYaw);
      car.root.updateMatrixWorld(true);
    } else {
      this.playerYaw = this.camYaw;
      this.playerRig.root.rotation.y = this.playerYaw;
      this.playerRig.root.updateMatrixWorld(true);
    }

    const recoilKick =
      this.equippedWeapon === 'shotgun'
        ? 0.42
        : this.equippedWeapon === 'rifle'
          ? 0.22
          : this.equippedWeapon === 'minigun'
            ? 0.09
            : this.equippedWeapon === 'pistol'
              ? 0.24
              : 0.14;
    this.playerRig.triggerRecoil(recoilKick);
    this.weaponAttachment.triggerMuzzleFlash(
      this.equippedWeapon === 'shotgun'
        ? 1.55
        : this.equippedWeapon === 'minigun'
          ? 1.25
          : this.equippedWeapon === 'smg'
            ? 0.85
            : 1.05,
    );
    const inInterior = this.world.query.interiors.some(
      (z) =>
        this.playerPos.y <= z.ceilingY + 0.5 &&
        this.playerPos.x >= z.minX &&
        this.playerPos.x <= z.maxX &&
        this.playerPos.z >= z.minZ &&
        this.playerPos.z <= z.maxZ,
    );
    if (this.equippedWeapon === 'minigun') {
      this.audio.playHeavyMgShot(0.95);
    } else {
      const gunId = this.equippedWeapon as 'pistol' | 'smg' | 'shotgun' | 'rifle';
      this.audio.playGunshot(gunId, 1, inInterior);
      if (!this.playerVehicle) {
        this.audio.playShellCasing(
          this.world.query.getGroundSurface(this.playerPos.x, this.playerPos.z),
          gunId === 'shotgun' ? 0.42 : 0.32,
        );
      }
    }

    // Compute camera center-reticle aim ray
    this._rayDir.set(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    this._rayOrigin.copy(this.camera.position);
    this.weaponAttachment.getMuzzleWorldPos(this._muzzlePos);

    if (this._muzzlePos.distanceToSquared(this.playerPos) > 12) {
      const aimAngle = this.playerVehicle ? this.camYaw : this.playerYaw;
      this._muzzlePos.set(
        this.playerPos.x + Math.sin(aimAngle) * 0.85,
        this.playerPos.y + (this.playerVehicle ? 1.2 : 1.4),
        this.playerPos.z + Math.cos(aimAngle) * 0.85,
      );
    }

    // Slight recoil kick on camera pitch
    this.camPitch = THREE.MathUtils.clamp(
      this.camPitch - (this.equippedWeapon === 'shotgun' ? 0.022 : this.equippedWeapon === 'minigun' ? 0.0025 : 0.006),
      -0.18,
      1.15,
    );

    let anyHit = false;
    const charSpec = CHARACTER_SPECS[this.activeCharacter];
    const spreadScale =
      (this.isAdsActive() ? 0.55 : 1.0) * charSpec.spreadMultiplier;
    for (let p = 0; p < spec.pellets; p++) {
      const sx = (Math.random() - 0.5) * spec.spread * spreadScale;
      const sy = (Math.random() - 0.5) * spec.spread * spreadScale;
      const sz = (Math.random() - 0.5) * spec.spread * spreadScale;
      this._v3.set(this._rayDir.x + sx, this._rayDir.y + sy, this._rayDir.z + sz).normalize();
      if (this.castBallisticShot(this._rayOrigin, this._v3, this._muzzlePos, spec)) {
        anyHit = true;
      }
    }

    if (anyHit) {
      this.hitMarkerTimer = 0.14;
    }

    if (this.multiplayerMode && this.mpClient) {
      this.mpClient.sendShoot(
        [this._muzzlePos.x, this._muzzlePos.y, this._muzzlePos.z],
        [this._rayDir.x, this._rayDir.y, this._rayDir.z],
        this.equippedWeapon,
      );
    }

    this.alertNearbyPedestriansOnGunfire(26);
    if (
      this.wantedLevel === 0 &&
      this.corruptionPhase !== 'ambush_fight' &&
      this.corruptionPhase !== 'driveby_hunt' &&
      !this.isFullCorruptCombatActive()
    ) {
      this.addWanted(1);
    }

    if (ammo.clip <= 0 && ammo.reserve > 0) {
      this.reloadTimer = spec.reloadTime;
      this.audio.playReload();
    }
  }

  private castBallisticShot(
    rayOrigin: THREE.Vector3,
    rayDir: THREE.Vector3,
    muzzlePos: THREE.Vector3,
    spec: (typeof WEAPON_SPECS)[WeaponId],
  ): boolean {
    const maxDist = spec.range + 6;
    let bestT = maxDist;
    let hitType: 'none' | 'building' | 'ground' | 'water' | 'ped' | 'vehicle' = 'none';
    let hitPed: Pedestrian | null = null;
    let hitZone: 'head' | 'heart' | 'body' = 'body';
    let hitCar: Vehicle | null = null;

    const camToPlayer = this._v1.copy(this.playerPos).sub(rayOrigin).dot(rayDir);
    const minT = this.playerVehicle
      ? Math.max(0.5, camToPlayer - 1.1)
      : Math.max(0.5, camToPlayer - 0.2);

    // 1. Buildings AABB intersection
    const blds = this.world.query.buildings;
    for (let i = 0; i < blds.length; i++) {
      const b = blds[i];
      if (b.allowBullets) continue;
      const t = intersectRayAABB(
        rayOrigin.x,
        rayOrigin.y,
        rayOrigin.z,
        rayDir.x,
        rayDir.y,
        rayDir.z,
        b.minX,
        b.minY ?? 0,
        b.minZ,
        b.maxX,
        b.height,
        b.maxZ,
      );
      if (t !== null && t > minT && t < bestT) {
        bestT = t;
        hitType = 'building';
      }
    }

    // 2. Ground & Water ray march
    const w = this.world.query;
    for (let dist = minT + 1.5; dist <= bestT; dist += 2.0) {
      const gx = rayOrigin.x + rayDir.x * dist;
      const gy = rayOrigin.y + rayDir.y * dist;
      const gz = rayOrigin.z + rayDir.z * dist;
      const gh = w.getGroundHeight(gx, gz);
      const surfY = Math.max(gh, w.waterLevel);
      if (gy <= surfY) {
        bestT = Math.max(minT, dist - 0.8);
        hitType = w.waterLevel > gh + 0.08 ? 'water' : 'ground';
        break;
      }
    }

    // 3. Pedestrians (Exact Head Sphere, Heart/Chest Zone, and Body/Legs)
    for (let i = 0; i < this.pedestrians.length; i++) {
      const ped = this.pedestrians[i];
      if (this.isNpcHiddenByMission(ped)) continue;
      if (ped.state !== 'ragdoll') {
        // 3a. Precise Head Sphere check (center pos.y + 1.66, radius 0.24)
        const hx = rayOrigin.x - ped.pos.x;
        const hy = rayOrigin.y - (ped.pos.y + 1.66);
        const hz = rayOrigin.z - ped.pos.z;
        const b = hx * rayDir.x + hy * rayDir.y + hz * rayDir.z;
        const c = hx * hx + hy * hy + hz * hz - 0.24 * 0.24;
        const disc = b * b - c;
        if (disc >= 0) {
          const tHead = -b - Math.sqrt(disc);
          if (tHead >= minT && tHead < bestT) {
            bestT = tHead;
            hitType = 'ped';
            hitPed = ped;
            hitZone = 'head';
            hitCar = null;
            continue;
          }
        }

        // 3b. Upright Torso & Legs Cylinder check
        const cy = ped.pos.y + 0.78;
        const ox = ped.pos.x - rayOrigin.x;
        const oy = cy - rayOrigin.y;
        const oz = ped.pos.z - rayOrigin.z;
        const proj = ox * rayDir.x + oy * rayDir.y + oz * rayDir.z;
        if (proj < minT || proj > bestT) continue;
        const px = rayOrigin.x + rayDir.x * proj - ped.pos.x;
        const py = rayOrigin.y + rayDir.y * proj - cy;
        const pz = rayOrigin.z + rayDir.z * proj - ped.pos.z;
        if (px * px + pz * pz < 0.44 * 0.44 && Math.abs(py) < 0.78) {
          bestT = proj;
          hitType = 'ped';
          hitPed = ped;
          hitCar = null;
          const hitLocalY = rayOrigin.y + rayDir.y * proj - ped.pos.y;
          const radialDist = Math.hypot(px, pz);
          hitZone =
            hitLocalY >= 1.08 && hitLocalY <= 1.46 && radialDist < 0.31
              ? 'heart'
              : 'body';
        }
      } else {
        // Ragdoll on ground
        const cy = ped.pos.y + 0.42;
        const ox = ped.pos.x - rayOrigin.x;
        const oy = cy - rayOrigin.y;
        const oz = ped.pos.z - rayOrigin.z;
        const proj = ox * rayDir.x + oy * rayDir.y + oz * rayDir.z;
        if (proj < minT || proj > bestT) continue;
        const px = rayOrigin.x + rayDir.x * proj - ped.pos.x;
        const py = rayOrigin.y + rayDir.y * proj - cy;
        const pz = rayOrigin.z + rayDir.z * proj - ped.pos.z;
        if (px * px + pz * pz < 0.65 * 0.65 && Math.abs(py) < 0.65) {
          bestT = proj;
          hitType = 'ped';
          hitPed = ped;
          hitZone = 'body';
          hitCar = null;
        }
      }
    }

    // 4. Vehicles (oriented bounding box so shots aimed over hood/roof clear cover cleanly)
    for (let i = 0; i < this.vehicles.length; i++) {
      const car = this.vehicles[i];
      if (car === this.playerVehicle) continue;
      const cy = Math.cos(car.yaw);
      const sy = Math.sin(car.yaw);
      const dx = rayOrigin.x - car.pos.x;
      const dz = rayOrigin.z - car.pos.z;
      const lox = dx * cy - dz * sy;
      const loz = dx * sy + dz * cy;
      const ldx = rayDir.x * cy - rayDir.z * sy;
      const ldz = rayDir.x * sy + rayDir.z * cy;
      const halfW = car.spec.width * 0.52;
      const halfL = car.spec.length * 0.52;
      const coverTop = car.pos.y + car.spec.height * 0.92;
      const t = intersectRayAABB(
        lox,
        rayOrigin.y,
        loz,
        ldx,
        rayDir.y,
        ldz,
        -halfW,
        car.pos.y,
        -halfL,
        halfW,
        coverTop,
        halfL,
      );
      if (t !== null && t >= minT && t < bestT) {
        bestT = t;
        hitType = 'vehicle';
        hitCar = car;
        hitPed = null;
      }
    }

    this._hitPos.set(
      rayOrigin.x + rayDir.x * bestT,
      rayOrigin.y + rayDir.y * bestT,
      rayOrigin.z + rayDir.z * bestT,
    );

    this.tracers.spawn(muzzlePos, this._hitPos, this.equippedWeapon === 'shotgun' ? 0.85 : 1.15);

    if (hitType === 'ped' && hitPed) {
      const fx = rayDir.x;
      const fz = rayDir.z;
      const fLen = Math.hypot(fx, fz) || 1;
      const nx = fx / fLen;
      const nz = fz / fLen;
      const charMult = CHARACTER_SPECS[this.activeCharacter].damageMultiplier;
      const dmg = spec.damage * charMult;
      const kb = spec.knockback * charMult;

      // Always bleed & play bullet flesh reaction on hit
      this.particles.spawnBlood(
        this._hitPos,
        this._v2.set(nx, 0.35, nz),
        hitZone === 'head' ? 2.2 : hitZone === 'heart' ? 1.7 : 1.25,
      );
      this.audio.playBulletFleshHit(hitZone !== 'body');

      if (!hitPed.alive) {
        // Already dead: keep corpse motionless while bleeding at impact point
        return true;
      }

      if (hitZone === 'head') {
        // Headshot: instant death, stops moving & collapses motionless immediately
        const wasHostilePed = Boolean(hitPed.hostileMode);
        hitPed.hp = 0;
        hitPed.alive = false;
        hitPed.heartShotTimer = 0;
        hitPed.hostileMode = undefined;
        hitPed.hostileTimer = 0;
        hitPed.punchHitDelay = 0;
        hitPed.deadRagdollFrozen = false;
        hitPed.isActivelySpeakingUntil = 0;
        hitPed.respawnTimer = 24;
        this.activeSpeeches = this.activeSpeeches.filter((s) => s.speakerId !== hitPed!.id);
        if (hitPed.weaponAttachment) hitPed.weaponAttachment.root.visible = false;
        hitPed.rig.setWeaponPose('none', false, 0, false, 0);

        if (hitPed.state !== 'ragdoll') {
          hitPed.state = 'ragdoll';
          hitPed.rig.startRagdoll(
            new THREE.Vector3(nx * Math.min(5.5, kb * 0.45), 0.7, nz * Math.min(5.5, kb * 0.45)),
            new THREE.Vector3((Math.random() - 0.5) * 4, 1.4, (Math.random() - 0.5) * 4),
          );
        }

        if (hitPed.isPolice) {
          this.cash += 200;
          this.addWanted(2);
        } else if (hitPed.isCorruptedAttacker) {
          this.cash += 120;
        } else if (hitPed.isRobber && this.isActiveRobberPhase(hitPed.robberPhase)) {
          this.handleRobberStopped(hitPed);
        } else {
          this.cash += 90;
          if (!wasHostilePed) {
            this.addWanted(2);
          }
        }
        if (
          this.corruptionPhase !== 'ambush_fight' &&
          this.elapsed > this.protagonistTalkUntil[this.activeCharacter] + 3.5 &&
          Math.random() < 0.35
        ) {
          this.speakProtagonist(
            this.activeCharacter,
            pickProtagonistLine(this.activeCharacter, 'actionLines'),
            false,
            2.3,
          );
        }
        return true;
      }

      if (hitZone === 'heart' && hitPed.state !== 'ragdoll') {
        if ((hitPed.heartShotTimer ?? 0) <= 0) {
          const wasHostilePed = Boolean(hitPed.hostileMode);
          hitPed.hostileMode = undefined;
          hitPed.hostileTimer = 0;
          hitPed.punchHitDelay = 0;
          // Heart shot: victim clutches chest in pain & bleeds continuously until death
          hitPed.heartShotTimer = 3.2;
          hitPed.bloodDripTimer = 0.14;
          hitPed.panicTimer = 10;
          hitPed.fireCooldown = 99;
          hitPed.talkPauseTimer = 0;
          hitPed.hp = Math.min(hitPed.hp, 70);
          if (hitPed.weaponAttachment) hitPed.weaponAttachment.root.visible = false;
          hitPed.rig.setWeaponPose('none', false, 0, false, 0);
          if (!hitPed.isCorruptedAttacker) {
            this.speakFromPedestrian(hitPed, 'chest_pain', 'panicked', true, false);
          }

          if (hitPed.isRobber && this.isActiveRobberPhase(hitPed.robberPhase)) {
            this.handleRobberStopped(hitPed);
          } else if (hitPed.isCorruptedAttacker) {
            this.cash += 100;
          } else {
            this.cash += hitPed.isPolice ? 160 : 75;
            if (!wasHostilePed) {
              this.addWanted(hitPed.isPolice ? 2 : 1);
            }
          }
          return true;
        }
        // Second heart shot finishes them cleanly
        hitPed.heartShotTimer = 0;
        hitPed.hp = 0;
        hitPed.alive = false;
        hitPed.deadRagdollFrozen = false;
        hitPed.respawnTimer = 22;
        hitPed.state = 'ragdoll';
        hitPed.rig.startRagdoll(
          new THREE.Vector3(nx * kb * 0.5, 1.2, nz * kb * 0.5),
          new THREE.Vector3((Math.random() - 0.5) * 5, 2, (Math.random() - 0.5) * 5),
        );
        return true;
      }

      // Standard body/limb shot: bleed, react in pain, ragdoll knockback
      const wasHostilePed = Boolean(hitPed.hostileMode);
      hitPed.hp = Math.max(0, hitPed.hp - dmg);
      if (hitPed.state !== 'ragdoll') {
        hitPed.state = 'ragdoll';
        hitPed.panicTimer = 12;
        hitPed.hitCooldown = 0.65;
        hitPed.hostileMode = undefined;
        hitPed.hostileTimer = 0;
        hitPed.punchHitDelay = 0;
        if (hitPed.weaponAttachment && !hitPed.isPolice) {
          hitPed.weaponAttachment.root.visible = false;
        }
        hitPed.rig.setWeaponPose('none', false, 0, false, 0);
        hitPed.rig.startRagdoll(
          new THREE.Vector3(
            nx * kb,
            Math.min(4.8, kb * 0.34),
            nz * kb,
          ),
          new THREE.Vector3((Math.random() - 0.5) * 10, 4, (Math.random() - 0.5) * 10),
        );
        if (hitPed.hp <= 0) {
          hitPed.alive = false;
          hitPed.deadRagdollFrozen = false;
          hitPed.respawnTimer = 22;
        }
        if (hitPed.isPolice) {
          if (hitPed.hp <= 0) {
            this.cash += 150;
            this.addWanted(2);
          } else {
            this.speakFromPedestrian(hitPed, 'police', 'police', true, true);
            this.addWanted(2);
          }
        } else if (hitPed.isCorruptedAttacker) {
          if (hitPed.hp <= 0) {
            this.cash += 100;
            if (hitPed.weaponAttachment) hitPed.weaponAttachment.root.visible = false;
          }
        } else if (hitPed.isRobber && this.isActiveRobberPhase(hitPed.robberPhase)) {
          this.handleRobberStopped(hitPed);
        } else {
          this.speakFromPedestrian(hitPed, 'hurt', 'panicked', true);
          this.cash += 65;
          if (!wasHostilePed) {
            this.addWanted(2);
          }
        }
      } else if (hitPed.hp <= 0) {
        hitPed.alive = false;
        hitPed.deadRagdollFrozen = false;
        hitPed.respawnTimer = 22;
        if (hitPed.isRobber && this.isActiveRobberPhase(hitPed.robberPhase)) {
          this.handleRobberStopped(hitPed);
        }
      }
      return true;
    }

    if (hitType === 'vehicle' && hitCar) {
      const push = spec.knockback * 0.24 * CHARACTER_SPECS[this.activeCharacter].damageMultiplier;
      hitCar.vel.x += rayDir.x * push;
      hitCar.vel.z += rayDir.z * push;
      this.particles.spawnSpark(
        this._hitPos,
        this._v2.set(-rayDir.x * 3.5, 2.8, -rayDir.z * 3.5),
      );
      this.particles.spawnSmoke(
        this._hitPos,
        this._v2.set(0, 1.4, 0),
      );
      if (hitCar.spec.type === 'police' || hitCar.aiMode === 'police') {
        this.addWanted(2);
      }
      this.audio.playBulletImpact('metal', this._hitPos.distanceTo(this.playerPos));
      return true;
    }

    const impactDist = this._hitPos.distanceTo(this.playerPos);
    if (hitType === 'water') {
      this.particles.spawnSplash(this._hitPos, 0.7);
      this.audio.playBulletImpact('water', impactDist);
    } else if (hitType === 'building') {
      this.particles.spawnSpark(
        this._hitPos,
        this._v2.set(-rayDir.x * 2.4, 2.2, -rayDir.z * 2.4),
      );
      this.audio.playBulletImpact('concrete', impactDist);
    } else if (hitType === 'ground') {
      this.particles.spawnSpark(
        this._hitPos,
        this._v2.set(-rayDir.x * 2.4, 2.2, -rayDir.z * 2.4),
      );
      this.audio.playBulletImpact(
        this.world.query.getGroundSurface(this._hitPos.x, this._hitPos.z),
        impactDist,
      );
    }
    return false;
  }

  private firePoliceShot(
    origin: THREE.Vector3,
    targetPos: THREE.Vector3,
    gunType: 'pistol' | 'rifle',
    spread: number,
    baseDamage: number,
  ): void {
    const dist = origin.distanceTo(targetPos);
    const volScale = THREE.MathUtils.clamp(1.0 - dist / 65, 0.15, 0.95);
    this.audio.playGunshot(gunType, volScale);

    const dir = new THREE.Vector3().subVectors(targetPos, origin).normalize();
    dir.x += (Math.random() - 0.5) * spread;
    dir.y += (Math.random() - 0.5) * spread * 0.55;
    dir.z += (Math.random() - 0.5) * spread;
    dir.normalize();

    const maxRange = 64;
    let bestT = maxRange;
    let hitTarget: 'none' | 'building' | 'vehicle' | 'player' = 'none';

    const blds = this.world.query.buildings;
    for (let i = 0; i < blds.length; i++) {
      const b = blds[i];
      if (b.allowBullets) continue;
      const t = intersectRayAABB(
        origin.x,
        origin.y,
        origin.z,
        dir.x,
        dir.y,
        dir.z,
        b.minX,
        b.minY ?? 0,
        b.minZ,
        b.maxX,
        b.height,
        b.maxZ,
      );
      if (t !== null && t > 0.6 && t < bestT) {
        bestT = t;
        hitTarget = 'building';
      }
    }

    // Check ray against solid vehicles (cars/SUVs act as bullet shields for cover)
    for (let i = 0; i < this.vehicles.length; i++) {
      const car = this.vehicles[i];
      if (car === this.playerVehicle || car.isMotorcycle) continue;
      const cy = Math.cos(car.yaw);
      const sy = Math.sin(car.yaw);
      const dx = origin.x - car.pos.x;
      const dz = origin.z - car.pos.z;
      const lox = dx * cy - dz * sy;
      const loz = dx * sy + dz * cy;
      const ldx = dir.x * cy - dir.z * sy;
      const ldz = dir.x * sy + dir.z * cy;
      const t = intersectRayAABB(
        lox,
        origin.y,
        loz,
        ldx,
        dir.y,
        ldz,
        -car.spec.width * 0.54,
        car.pos.y,
        -car.spec.length * 0.52,
        car.spec.width * 0.54,
        car.pos.y + car.spec.height * 0.96,
        car.spec.length * 0.52,
      );
      if (t !== null && t > 0.45 && t < bestT) {
        bestT = t;
        hitTarget = 'vehicle';
      }
    }

    // Check ray against player (on foot, crouched behind cover, or in playerVehicle)
    const pCenterY = this.playerVehicle
      ? this.playerVehicle.pos.y + this.playerVehicle.spec.height * 0.5
      : this.crouched
        ? this.playerPos.y + 0.62
        : this.playerPos.y + 1.05;
    const ox = this.playerPos.x - origin.x;
    const oy = pCenterY - origin.y;
    const oz = this.playerPos.z - origin.z;
    const proj = ox * dir.x + oy * dir.y + oz * dir.z;
    if (proj > 0.6 && proj < bestT) {
      const rx = origin.x + dir.x * proj - this.playerPos.x;
      const ry = origin.y + dir.y * proj - pCenterY;
      const rz = origin.z + dir.z * proj - this.playerPos.z;
      const hitRad = this.playerVehicle ? 1.45 : 0.58;
      const hitHalfH = this.playerVehicle ? 0.95 : this.crouched ? 0.54 : 0.98;
      if (rx * rx + rz * rz < hitRad * hitRad && Math.abs(ry) < hitHalfH) {
        bestT = proj;
        hitTarget = 'player';
      }
    }

    const endPos = new THREE.Vector3(
      origin.x + dir.x * bestT,
      origin.y + dir.y * bestT,
      origin.z + dir.z * bestT,
    );
    this.tracers.spawn(origin, endPos, 1.0);

    if (hitTarget === 'player') {
      const dmg = this.playerVehicle ? baseDamage * 0.42 : baseDamage;
      this.damagePlayer(dmg);
      this.particles.spawnSpark(
        endPos,
        this._v2.set(-dir.x * 2.5, 2.0, -dir.z * 2.5),
      );
    } else if (hitTarget === 'vehicle') {
      this.particles.spawnSpark(
        endPos,
        this._v2.set(-dir.x * 2.8, 2.2, -dir.z * 2.8),
      );
      this.audio.playBulletImpact('metal', endPos.distanceTo(this.playerPos));
    } else if (hitTarget === 'building') {
      this.particles.spawnSpark(
        endPos,
        this._v2.set(-dir.x * 2.0, 1.8, -dir.z * 2.0),
      );
    }
  }

  private alertNearbyPedestriansOnGunfire(radius: number): void {
    let shouted = false;
    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];
      if (!p.alive || p.state === 'ragdoll' || this.isNpcHiddenByMission(p)) continue;
      if (p.isPolice || p.hostileMode) continue; // Police and armed/brawling NPCs don't flee like bystanders!
      const d = p.pos.distanceTo(this.playerPos);
      if (d < radius) {
        p.panicTimer = 9;
        p.talkPauseTimer = 0;
        p.targetYaw = Math.atan2(
          p.pos.x - this.playerPos.x,
          p.pos.z - this.playerPos.z,
        );
        if (!shouted && p.talkCooldown <= 0 && d < 16) {
          shouted = true;
          this.speakFromPedestrian(p, 'panic', 'panicked', false);
        }
      }
    }
  }

  private evaluatePunchHit(): void {
    const fx = Math.sin(this.playerYaw);
    const fz = Math.cos(this.playerYaw);
    const isBat = this.meleeIsBat;
    const meleeMult = this.getPunchPowerMultiplier(this.activeCharacter);
    const reach = isBat ? 2.65 : 1.95;
    const impulse = (isBat ? 12.8 : 7.8) * meleeMult;
    const meleeDmg = (isBat ? 48 : 28) * meleeMult;

    for (let i = 0; i < this.pedestrians.length; i++) {
      const ped = this.pedestrians[i];
      if (ped.state === 'ragdoll' || !ped.alive || this.isNpcHiddenByMission(ped)) continue;
      const dx = ped.pos.x - this.playerPos.x;
      const dz = ped.pos.z - this.playerPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < reach && Math.abs(ped.pos.y - this.playerPos.y) < 1.7) {
        const nx = dist > 0.01 ? dx / dist : fx;
        const nz = dist > 0.01 ? dz / dist : fz;
        const dot = nx * fx + nz * fz;
        if (dot > (isBat ? 0.05 : 0.25) || dist < 0.9) {
          const wasHostilePed = Boolean(ped.hostileMode);
          ped.hp = Math.max(0, ped.hp - meleeDmg);
          ped.state = 'ragdoll';
          ped.panicTimer = 10;
          ped.hitCooldown = 0.6;
          ped.hostileMode = undefined;
          ped.hostileTimer = 0;
          ped.punchHitDelay = 0;
          if (ped.weaponAttachment && !ped.isPolice) {
            ped.weaponAttachment.root.visible = false;
          }
          ped.rig.setWeaponPose('none', false, 0, false, 0);
          ped.rig.startRagdoll(
            new THREE.Vector3(fx * impulse, isBat ? 4.4 : 2.8 + (meleeMult - 1) * 1.6, fz * impulse),
            new THREE.Vector3((Math.random() - 0.5) * 11, 6, (Math.random() - 0.5) * 11),
          );
          if (ped.hp <= 0) {
            ped.alive = false;
            ped.deadRagdollFrozen = false;
            ped.respawnTimer = 22;
          }
          if (ped.isPolice) {
            if (ped.hp > 0) {
              this.speakFromPedestrian(ped, 'police', 'police', true, true);
            }
          } else if (ped.isRobber && this.isActiveRobberPhase(ped.robberPhase)) {
            this.handleRobberStopped(ped);
          } else if (ped.hp > 0) {
            this.speakFromPedestrian(ped, 'hurt', 'panicked', true);
          }
          if (isBat) {
            this.audio.playBatHit();
          } else {
            this.audio.playPunchHit();
          }
          this.particles.spawnSpark(
            this._v1.set(ped.pos.x, ped.pos.y + 1.35, ped.pos.z),
            this._v2.set(fx * 2.5, 2, fz * 2.5),
          );
          if (meleeDmg >= 38) {
            this.particles.spawnBlood(
              this._v1.set(ped.pos.x, ped.pos.y + 1.45, ped.pos.z),
              this._v2.set(fx, 0.4, fz),
              0.85,
            );
          }
          this.hitMarkerTimer = 0.14;
          if (
            !ped.isCorruptedAttacker &&
            (!ped.isRobber || !this.isActiveRobberPhase(ped.robberPhase))
          ) {
            this.cash += ped.isPolice ? 120 : isBat ? 75 : 55;
            if (!wasHostilePed) {
              this.addWanted(ped.isPolice ? 2 : 1);
            }
          }
          return;
        }
      }
    }

    for (let i = 0; i < this.vehicles.length; i++) {
      const car = this.vehicles[i];
      const dx = car.pos.x - this.playerPos.x;
      const dz = car.pos.z - this.playerPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < car.spec.length * 0.55 + (isBat ? 1.5 : 1.15)) {
        if (isBat) {
          this.audio.playBatHit();
        } else {
          this.audio.playPunchHit();
        }
        car.vel.x += fx * (isBat ? 2.6 : 1.4) * meleeMult;
        car.vel.z += fz * (isBat ? 2.6 : 1.4) * meleeMult;
        this.particles.spawnSpark(
          this._v1.set(this.playerPos.x + fx * 0.9, this.playerPos.y + 1.25, this.playerPos.z + fz * 0.9),
          this._v2.set(-fx * 2.5, 2.2, -fz * 2.5),
        );
        if (car.spec.type === 'police' || car.aiMode === 'police') {
          this.addWanted(1);
        }
        return;
      }
    }
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      this.timer.update();
      const dt = Math.min(this.timer.getDelta(), 0.05);
      this.elapsed += dt;

      this.update(dt);
      this.renderer.render(this.scene, this.camera);
      if (this.videoRecordCtx && this.videoRecordCanvas) {
        this.drawWebglFrameToCanvas(
          this.videoRecordCtx,
          this.videoRecordCanvas.width,
          this.videoRecordCanvas.height,
          this.videoRecordFilter,
        );
      }

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startIntroCutscene(): void {
    this.introActive = true;
    this.introElapsed = 0;
    this.introFadeOpacity = 0;
    this.introPostFadeTimer = 0;
    this.introShouted = false;
    this.introMiggySpoke = false;
    this.introZachSpoke = false;
    this.introGetInShouted = false;
    this.introBeatTriggeredAt = 0;
    this.protagonistTalkUntil = { marc: 0, miggy: 0, zach: 0 };
    this.introMarcSeated = false;
    this.introMiggySeated = false;
    this.introZachSeated = false;
    this.introShotMarc = 0.35;
    this.introShotMiggy = 0.22;
    this.introShotZach = 0.12;

    // 0. Keep the Ocean Avenue ambush arena clear of stray parked/traffic vehicles & peds
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (v.pos.x >= -73 && v.pos.x <= -50 && v.pos.z >= -24 && v.pos.z <= 24) {
        const safeZ = v.pos.z >= 0 ? 38 + (i % 4) * 7 : -38 - (i % 4) * 7;
        const gy = this.world.query.getGroundHeight(v.pos.x, safeZ);
        v.pos.set(v.pos.x, gy, safeZ);
        v.root.position.copy(v.pos);
      }
    }
    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];
      if (p.pos.x >= -71 && p.pos.x <= -50 && p.pos.z >= -24 && p.pos.z <= 24) {
        const safeZ = p.pos.z >= 0 ? 36 + (i % 5) * 4 : -36 - (i % 5) * 4;
        const gy = this.world.query.getGroundHeight(p.pos.x, safeZ);
        p.pos.set(p.pos.x, gy, safeZ);
        p.rig.root.position.copy(p.pos);
      }
    }

    // 1. Park the Getaway SUV sideways on Ocean Avenue to provide cover from the north
    const car = new Vehicle(
      9990,
      'suv',
      0x0f172a,
      this.textures.contactShadow,
      this.isSoftwareGl,
      this.isLowShaderMode(),
      this.shouldCastShadows(),
    );
    const carGroundY = this.world.query.getGroundHeight(-59.2, 10.5);
    car.pos.set(-59.2, carGroundY, 10.5);
    car.yaw = Math.PI * 0.36;
    car.root.position.copy(car.pos);
    car.root.rotation.y = car.yaw;
    car.setNightLightFactor(this.vehicleLightFactor);
    this.scene.add(car.root);
    this.introCar = car;

    // 2. Position all 3 protagonists (Marc, Miggy, Zach) crouching behind the south side of the SUV
    const marc = this.characterRigs.marc;
    const miggy = this.characterRigs.miggy;
    const zach = this.characterRigs.zach;

    const mY = this.world.query.getGroundHeight(-58.8, 12.7);
    marc.root.position.set(-58.8, mY, 12.7);
    marc.root.rotation.set(0, Math.PI, 0);
    this.playerPos.copy(marc.root.position);
    this.playerYaw = Math.PI;
    this.playerLocomotion = 'crouch';
    this.weaponAttachment.setEquipped('pistol');
    this.weaponAttachment.root.visible = true;
    marc.setWeaponPose('oneHand', false, 0, false, 0);
    marc.updateAnimation('crouch', 0.45, 0, 0, 0, mY);

    const migY = this.world.query.getGroundHeight(-56.9, 12.35);
    miggy.root.position.set(-56.9, migY, 12.35);
    miggy.root.rotation.set(0, Math.PI, 0);
    this.scene.add(miggy.root);
    const migWep = new WeaponRigAttachment();
    migWep.setEquipped('rifle');
    miggy.weaponMount.add(migWep.root);
    this.introMiggyWeapon = migWep;
    miggy.setWeaponPose('twoHand', false, 0, false, 0);
    miggy.updateAnimation('crouch', 0.45, 0, 0, 0, migY);

    const zachY = this.world.query.getGroundHeight(-60.6, 12.45);
    zach.root.position.set(-60.6, zachY, 12.45);
    zach.root.rotation.set(0, Math.PI, 0);
    this.scene.add(zach.root);
    const zachWep = new WeaponRigAttachment();
    zachWep.setEquipped('smg');
    zach.weaponMount.add(zachWep.root);
    this.introZachWeapon = zachWep;
    zach.setWeaponPose('twoHand', false, 0, false, 0);
    zach.updateAnimation('crouch', 0.45, 0, 0, 0, zachY);

    // 3. Spawn 4 armed attackers approaching from North up Ocean Avenue
    const attackerConfigs: [number, number, number, number, number, WeaponId][] = [
      [-62.6, -13.5, -62.2, -3.2, 0x991b1b, 'pistol'],
      [-59.6, -15.5, -59.5, -2.4, 0x18181b, 'rifle'],
      [-56.8, -14.2, -57.1, -3.0, 0x7f1d1d, 'pistol'],
      [-54.4, -16.8, -54.8, -4.1, 0x27272a, 'smg'],
    ];
    this.introAttackers = attackerConfigs.map(([sx, sz, tx, tz, shirt, gun], idx) => {
      const rig = new HumanoidRig(
        {
          skinColor: idx % 2 === 0 ? 0xe0ac69 : 0xc68642,
          shirtColor: shirt,
          pantsColor: 0x0f172a,
          shoeColor: 0x111827,
          hairColor: 0x09090b,
          gender: 'male',
          hairStyle: 'short',
          hasSunglasses: true,
        },
        this.textures.contactShadow,
        this.shouldCastShadows(),
      );
      const sy = this.world.query.getGroundHeight(sx, sz);
      rig.root.position.set(sx, sy, sz);
      rig.root.rotation.y = 0;

      const gunAttach = new WeaponRigAttachment();
      gunAttach.setEquipped(gun);
      rig.weaponMount.add(gunAttach.root);
      rig.setWeaponPose(WEAPON_SPECS[gun].holdMode, true, 0, false, 0);
      rig.updateAnimation('walk', 0.016, 3.2, 0, 0, sy);

      this.scene.add(rig.root);
      this.scene.add(rig.ragdollGroup);
      return {
        id: 8800 + idx,
        rig,
        weapon: gunAttach,
        pos: new THREE.Vector3(sx, sy, sz),
        yaw: 0,
        hp: 100,
        alive: true,
        clutchTimer: 0,
        shootCooldown: 1.9 + idx * 0.28,
        targetX: tx,
        targetZ: tz,
        deadFrozen: false,
      };
    });

    // 4. Initial framing low behind the crouching trio
    this.camPos.set(-62.4, 1.38, 16.0);
    this.camTarget.set(-58.8, 0.95, 7.5);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);
  }

  public skipIntroCutscene(): void {
    if (!this.introActive) return;
    this.audio.unlock();
    this.finishIntroCutscene();
  }

  private finishIntroCutscene(): void {
    if (!this.introActive) return;
    this.introActive = false;

    const marc = this.characterRigs.marc;
    const miggy = this.characterRigs.miggy;
    const zach = this.characterRigs.zach;

    if (this.introMiggyWeapon) {
      miggy.weaponMount.remove(this.introMiggyWeapon.root);
      this.introMiggyWeapon.dispose();
      this.introMiggyWeapon = null;
    }
    if (this.introZachWeapon) {
      zach.weaponMount.remove(this.introZachWeapon.root);
      this.introZachWeapon.dispose();
      this.introZachWeapon = null;
    }

    if (this.introCar) {
      this.introCar.driverSeat.remove(marc.root);
      this.introCar.passengerSeat.remove(miggy.root);
      this.introCar.rearPassengerSeat.remove(zach.root);
      this.scene.remove(this.introCar.root);
      this.introCar.dispose();
      this.introCar = null;
    }

    this.scene.remove(miggy.root);
    this.scene.remove(zach.root);
    miggy.stopRagdoll();
    zach.stopRagdoll();
    miggy.setWeaponPose('none', false, 0, false, 0);
    zach.setWeaponPose('none', false, 0, false, 0);
    miggy.root.position.set(0, 0, 0);
    miggy.root.rotation.set(0, 0, 0);
    zach.root.position.set(0, 0, 0);
    zach.root.rotation.set(0, 0, 0);

    for (const atk of this.introAttackers) {
      atk.rig.weaponMount.remove(atk.weapon.root);
      atk.weapon.dispose();
      this.scene.remove(atk.rig.root);
      this.scene.remove(atk.rig.ragdollGroup);
      atk.rig.dispose();
    }
    this.introAttackers = [];
    for (const d of this.introDisposables) d.dispose();
    this.introDisposables = [];

    // Separate the 3 protagonists across San Palma Bay:
    // Marc -> Ocean Beach & Pier, Miggy -> Eastside Industrial, Zach -> Uptown Skyline
    this.protagonistStates = this.createInitialProtagonistStates();
    for (const id of CHARACTER_ORDER) {
      const rig = this.characterRigs[id];
      const st = this.protagonistStates[id];
      rig.stopRagdoll();
      rig.setFitnessLevel(this.characterFitness[id]);
      rig.setWeaponPose('none', false, 0, false, 0);
      rig.root.position.copy(st.pos);
      rig.root.rotation.set(0, st.yaw, 0);
      rig.updateAnimation('idle', 0.016, 0, this.elapsed, 0, st.pos.y);
      if (rig.root.parent !== this.scene) {
        this.scene.add(rig.root);
      }
    }

    // Activate Marc cleanly at Ocean Beach & Pier
    const marcState = this.protagonistStates.marc;
    this.activeCharacter = 'marc';
    this.playerRig = marc;
    this.playerVehicle = null;
    this.playerAircraft = null;
    this.equippedWeapon = 'fists';
    this.weaponAttachment.setEquipped('fists');
    this.weaponAttachment.root.visible = true;
    marc.weaponMount.add(this.weaponAttachment.root);

    this.playerPos.copy(marcState.pos);
    this.playerVel.set(0, 0, 0);
    this.playerYaw = marcState.yaw;
    this.playerGrounded = true;
    this.playerLocomotion = 'idle';
    this.maxHealth = CHARACTER_SPECS.marc.maxHealth;
    this.health = marcState.health;
    this.stamina = marcState.stamina;

    this.camYaw = marcState.camYaw;
    this.camPitch = marcState.camPitch;
    this.camera.fov = 62;
    this.camera.updateProjectionMatrix();
    this.snapCameraToPlayer();

    this.activeSpeeches.length = 0;
    this.audio.stopAllVoice();
    this.audio.updateContinuous(false, 0, 0, false, 0, this.elapsed);

    // Smooth fade back in from black into live San Palma Bay
    this.introPostFadeDuration = 0.65;
    this.introPostFadePeak = 1.0;
    this.introFadeOpacity = 1;
    this.introPostFadeTimer = 0.65;
    this.showToast('Crew split up: Marc (Beach), Miggy (Eastside), Zach (Uptown) · Press G');
    this.emitHud();
  }

  private updateIntroCutscene(dt: number): void {
    const car = this.introCar;
    if (!car) {
      this.finishIntroCutscene();
      return;
    }

    this.introElapsed += dt;
    const t = this.introElapsed;
    const w = this.world.query;

    const marc = this.characterRigs.marc;
    const miggy = this.characterRigs.miggy;
    const zach = this.characterRigs.zach;

    // Expire old speech bubbles during cutscene & keep them anchored to moving heads
    for (let i = this.activeSpeeches.length - 1; i >= 0; i--) {
      const s = this.activeSpeeches[i];
      if (this.stepSpeechEntry(s)) {
        this.activeSpeeches.splice(i, 1);
      } else if (s.speakerId === -101) {
        s.worldX = this.introMarcSeated ? car.pos.x : marc.root.position.x;
        s.worldY = (this.introMarcSeated ? car.pos.y : marc.root.position.y) + 1.85;
        s.worldZ = this.introMarcSeated ? car.pos.z : marc.root.position.z;
      } else if (s.speakerId === -102) {
        s.worldX = this.introMiggySeated ? car.pos.x : miggy.root.position.x;
        s.worldY = (this.introMiggySeated ? car.pos.y : miggy.root.position.y) + 1.85;
        s.worldZ = this.introMiggySeated ? car.pos.z : miggy.root.position.z;
      } else if (s.speakerId === -103) {
        s.worldX = this.introZachSeated ? car.pos.x : zach.root.position.x;
        s.worldY = (this.introZachSeated ? car.pos.y : zach.root.position.y) + 1.85;
        s.worldZ = this.introZachSeated ? car.pos.z : zach.root.position.z;
      }
    }

    // 1. Update Attackers (approach, fire warning shots off car, take multiple hits -> ragdoll dead)
    let anyAlive = false;
    for (let i = 0; i < this.introAttackers.length; i++) {
      const atk = this.introAttackers[i];
      atk.weapon.update(dt);

      if (!atk.alive) {
        if (!atk.deadFrozen) {
          atk.rig.stepRagdoll(dt, w);
          atk.pos.copy(atk.rig.ragdollNodes[0].pos);
          if (atk.rig.ragdollSettleTime > 0.35 || atk.rig.ragdollTotalTime > 2.2) {
            atk.deadFrozen = true;
          }
        }
        continue;
      }

      anyAlive = true;
      if (atk.clutchTimer > 0) atk.clutchTimer = Math.max(0, atk.clutchTimer - dt);

      const dx = atk.targetX - atk.pos.x;
      const dz = atk.targetZ - atk.pos.z;
      const distToLine = Math.hypot(dx, dz);
      const moving = distToLine > 0.35;

      if (moving) {
        const moveSpd = t < 1.6 ? 2.6 : 4.2;
        const step = Math.min(distToLine, moveSpd * dt);
        atk.pos.x += (dx / distToLine) * step;
        atk.pos.z += (dz / distToLine) * step;
        atk.pos.y = w.getGroundHeight(atk.pos.x, atk.pos.z);
        atk.yaw = Math.atan2(car.pos.x - atk.pos.x, car.pos.z - atk.pos.z);
      } else {
        atk.yaw = dampAngle(
          atk.yaw,
          Math.atan2(car.pos.x - atk.pos.x, car.pos.z - atk.pos.z),
          10,
          dt,
        );
      }

      atk.rig.root.position.copy(atk.pos);
      atk.rig.root.rotation.y = atk.yaw;
      atk.rig.setWeaponPose(
        WEAPON_SPECS[i % 2 === 1 ? 'rifle' : 'pistol'].holdMode,
        true,
        0,
        false,
        0,
      );
      atk.rig.updateAnimation(
        moving ? (t < 1.6 ? 'walk' : 'run') : 'idle',
        dt,
        moving ? (t < 1.6 ? 2.6 : 4.2) : 0,
        this.elapsed + i * 0.4,
        0,
        atk.pos.y,
        false,
        false,
        atk.clutchTimer > 0,
      );

      // Attackers fire warning bursts at the SUV hood/roof between 1.8s and 6.2s
      atk.shootCooldown -= dt;
      if (t >= 1.8 && t <= 6.2 && atk.shootCooldown <= 0) {
        atk.shootCooldown = 0.72 + (i % 2) * 0.25;
        atk.weapon.triggerMuzzleFlash(0.85);
        atk.rig.triggerRecoil(0.24);
        atk.weapon.getMuzzleWorldPos(this._muzzlePos);
        this._hitPos.set(
          car.pos.x + (Math.random() - 0.5) * 2.2,
          car.pos.y + 0.85 + Math.random() * 0.45,
          car.pos.z + (Math.random() - 0.5) * 0.8,
        );
        this.tracers.spawn(this._muzzlePos, this._hitPos, 0.95);
        this.particles.spawnSpark(
          this._hitPos,
          this._v2.set((Math.random() - 0.5) * 3, 2.2, 2.5),
        );
        this.audio.playGunshot('pistol', 0.5);
      }
    }

    // 2. Crew cold gangster dialogue beats during the ambush & firefight
    if (t >= 1.95 && !this.introShouted) {
      this.introShouted = true;
      this.introBeatTriggeredAt = this.elapsed;
      this.speakLine(
        -101,
        'Marc',
        "They're coming, SHOOT THOSE ASSHOLES!",
        'gangster',
        marc.root.position.x,
        marc.root.position.y + 1.85,
        marc.root.position.z,
        2.7,
        true,
        true,
        'male',
        'marc',
      );
    }

    if (
      t >= 4.75 &&
      this.introShouted &&
      !this.introMiggySpoke &&
      (!this.audio.isSpeakingVoice() ||
        this.elapsed - this.introBeatTriggeredAt >= 4.0)
    ) {
      this.introMiggySpoke = true;
      this.introBeatTriggeredAt = this.elapsed;
      this.speakLine(
        -102,
        'Miggy',
        "Stay behind the steel—drop every last one of 'em!",
        'gangster',
        miggy.root.position.x,
        miggy.root.position.y + 1.85,
        miggy.root.position.z,
        2.55,
        true,
        true,
        'male',
        'miggy',
      );
    }

    if (
      t >= 7.45 &&
      this.introMiggySpoke &&
      !this.introZachSpoke &&
      (!this.audio.isSpeakingVoice() ||
        this.elapsed - this.introBeatTriggeredAt >= 4.0)
    ) {
      this.introZachSpoke = true;
      this.introBeatTriggeredAt = this.elapsed;
      this.speakLine(
        -103,
        'Zach',
        "Dead men walking. Keep firing till they don't move.",
        'gangster',
        zach.root.position.x,
        zach.root.position.y + 1.85,
        zach.root.position.z,
        2.55,
        true,
        true,
        'male',
        'zach',
      );
    }

    // Helper for any protagonist firing at a chosen living attacker
    const pickTargetAttacker = (preferredIdx: number) => {
      const aliveList = this.introAttackers.filter((a) => a.alive);
      if (aliveList.length === 0) return null;
      const pref = this.introAttackers[preferredIdx];
      if (pref && pref.alive) return pref;
      return aliveList[0];
    };

    const fireCrewShot = (
      rig: HumanoidRig,
      weapon: WeaponRigAttachment,
      gunType: 'pistol' | 'smg' | 'rifle',
      targetAtk: (typeof this.introAttackers)[number],
      dmg: number,
      vol: number,
    ) => {
      weapon.triggerMuzzleFlash(gunType === 'rifle' ? 1.15 : 0.95);
      rig.triggerRecoil(gunType === 'rifle' ? 0.3 : 0.22);
      weapon.getMuzzleWorldPos(this._muzzlePos);
      this._hitPos.set(
        targetAtk.pos.x + (Math.random() - 0.5) * 0.14,
        targetAtk.pos.y + 1.18 + (Math.random() - 0.5) * 0.2,
        targetAtk.pos.z,
      );
      this.tracers.spawn(this._muzzlePos, this._hitPos, 1.12);
      this.audio.playGunshot(gunType, vol);
      const shotDir = this._v1.subVectors(this._hitPos, this._muzzlePos).normalize();
      this.particles.spawnBlood(this._hitPos, shotDir, 1.45);

      targetAtk.hp -= dmg;
      targetAtk.clutchTimer = 0.42;
      if (targetAtk.hp <= 0 && targetAtk.alive) {
        targetAtk.alive = false;
        targetAtk.weapon.root.visible = false;
        this.particles.spawnBlood(this._hitPos, shotDir, 2.2);
        targetAtk.rig.startRagdoll(
          new THREE.Vector3(shotDir.x * 5.2, 2.4, shotDir.z * 5.2),
          new THREE.Vector3((Math.random() - 0.5) * 6, 3.0, -5),
        );
      }
    };

    // 3. Protagonist Phases: Crouch & Hide -> Firefight -> Board SUV -> Escape
    this.weaponAttachment.update(dt);
    this.introMiggyWeapon?.update(dt);
    this.introZachWeapon?.update(dt);

    if (t < 10.1) {
      // Phase A & B: Crouching behind the car, then peeking & shooting attackers multiple times till dead
      const combatReady = t >= 2.85 && anyAlive;

      const targetM = pickTargetAttacker(t < 5.6 ? 1 : 3);
      const targetMig = pickTargetAttacker(t < 6.8 ? 2 : 0);
      const targetZ = pickTargetAttacker(t < 6.0 ? 0 : 3);

      const aimAt = (rig: HumanoidRig, tgt: (typeof this.introAttackers)[number] | null) => {
        if (!tgt) return Math.PI;
        return Math.atan2(tgt.pos.x - rig.root.position.x, tgt.pos.z - rig.root.position.z);
      };

      marc.root.rotation.y = dampAngle(
        marc.root.rotation.y,
        combatReady ? aimAt(marc, targetM) : t >= 2.1 && t < 2.9 ? Math.PI - 0.45 : Math.PI,
        12,
        dt,
      );
      miggy.root.rotation.y = dampAngle(
        miggy.root.rotation.y,
        combatReady ? aimAt(miggy, targetMig) : Math.PI,
        12,
        dt,
      );
      zach.root.rotation.y = dampAngle(
        zach.root.rotation.y,
        combatReady ? aimAt(zach, targetZ) : Math.PI,
        12,
        dt,
      );

      marc.setWeaponPose('oneHand', combatReady, -0.02, false, 0);
      miggy.setWeaponPose('twoHand', combatReady, -0.02, false, 0);
      zach.setWeaponPose('twoHand', combatReady, -0.02, false, 0);

      marc.updateAnimation(
        'crouch',
        dt,
        0,
        this.elapsed,
        0,
        marc.root.position.y,
        this.elapsed < this.protagonistTalkUntil.marc,
      );
      miggy.updateAnimation(
        'crouch',
        dt,
        0,
        this.elapsed + 0.3,
        0,
        miggy.root.position.y,
        this.elapsed < this.protagonistTalkUntil.miggy,
      );
      zach.updateAnimation(
        'crouch',
        dt,
        0,
        this.elapsed + 0.6,
        0,
        zach.root.position.y,
        this.elapsed < this.protagonistTalkUntil.zach,
      );

      if (combatReady) {
        this.introShotMarc -= dt;
        this.introShotMiggy -= dt;
        this.introShotZach -= dt;

        // Finish all remaining attackers smoothly before boarding starts around 9.7s
        const finisherBoost = t > 8.6 ? 55 : 0;

        if (this.introShotMarc <= 0 && targetM) {
          this.introShotMarc = 0.42;
          fireCrewShot(marc, this.weaponAttachment, 'pistol', targetM, 30 + finisherBoost, 0.9);
        }
        if (this.introShotMiggy <= 0 && targetMig) {
          this.introShotMiggy = 0.34;
          if (this.introMiggyWeapon) {
            fireCrewShot(miggy, this.introMiggyWeapon, 'rifle', targetMig, 28 + finisherBoost, 0.85);
          }
        }
        if (this.introShotZach <= 0 && targetZ) {
          this.introShotZach = 0.28;
          if (this.introZachWeapon) {
            fireCrewShot(zach, this.introZachWeapon, 'smg', targetZ, 24 + finisherBoost, 0.8);
          }
        }
      }
    } else if (t < 13.0) {
      // Phase C: All attackers dead — Marc runs to Driver seat, Miggy & Zach go inside Passenger & Rear seats
      if (
        !this.introGetInShouted &&
        (!this.audio.isSpeakingVoice() ||
          this.elapsed - this.introBeatTriggeredAt >= 4.0)
      ) {
        this.introGetInShouted = true;
        this.introBeatTriggeredAt = this.elapsed;
        this.weaponAttachment.root.visible = false;
        if (this.introMiggyWeapon) this.introMiggyWeapon.root.visible = false;
        if (this.introZachWeapon) this.introZachWeapon.root.visible = false;
        marc.setWeaponPose('none', false, 0, false, 0);
        miggy.setWeaponPose('none', false, 0, false, 0);
        zach.setWeaponPose('none', false, 0, false, 0);
        this.speakLine(
          -101,
          'Marc',
          "They're finished. Get in the car, let's roll.",
          'gangster',
          marc.root.position.x,
          marc.root.position.y + 1.9,
          marc.root.position.z,
          2.3,
          true,
          true,
          'male',
          'marc',
        );
      }

      const driverDoor = car.getExitPosition(1);
      const passDoor = car.getExitPosition(-1);
      const rearDoor = car.getExitPosition(-1);
      rearDoor.x -= Math.sin(car.yaw) * 0.9;
      rearDoor.z -= Math.cos(car.yaw) * 0.9;

      // Waypoint around front bumper for Marc so he doesn't clip through SUV body
      const marcTarget =
        t < 11.15
          ? new THREE.Vector3(car.pos.x + Math.sin(car.yaw) * 2.95, car.pos.y, car.pos.z + Math.cos(car.yaw) * 2.95)
          : driverDoor;

      if (!this.introMarcSeated) {
        const mdx = marcTarget.x - marc.root.position.x;
        const mdz = marcTarget.z - marc.root.position.z;
        const md = Math.hypot(mdx, mdz);
        if (t >= 12.2 || (t >= 11.15 && md < 0.72)) {
          this.introMarcSeated = true;
          this.scene.remove(marc.root);
          car.driverSeat.add(marc.root);
          marc.root.position.set(0, -0.32, 0);
          marc.root.rotation.set(0, 0, 0);
          marc.updateAnimation('drive', 0.016, 0, this.elapsed, 0, 0);
          this.audio.playCarDoor();
        } else {
          const step = Math.min(md, 4.9 * dt);
          if (md > 0.01) {
            marc.root.position.x += (mdx / md) * step;
            marc.root.position.z += (mdz / md) * step;
            marc.root.position.y = w.getGroundHeight(marc.root.position.x, marc.root.position.z);
            marc.root.rotation.y = dampAngle(marc.root.rotation.y, Math.atan2(mdx, mdz), 14, dt);
          }
          marc.updateAnimation('run', dt, 4.9, this.elapsed, 0, marc.root.position.y);
        }
      } else {
        marc.updateAnimation('drive', dt, 0, this.elapsed, 0, 0);
      }

      if (!this.introMiggySeated) {
        const mdx = passDoor.x - miggy.root.position.x;
        const mdz = passDoor.z - miggy.root.position.z;
        const md = Math.hypot(mdx, mdz);
        if (t >= 11.8 || md < 0.65) {
          this.introMiggySeated = true;
          this.scene.remove(miggy.root);
          car.passengerSeat.add(miggy.root);
          miggy.root.position.set(0, -0.32, 0);
          miggy.root.rotation.set(0, 0, 0);
          miggy.updateAnimation('drive', 0.016, 0, this.elapsed, 0, 0);
          this.audio.playCarDoor();
        } else {
          const step = Math.min(md, 4.4 * dt);
          miggy.root.position.x += (mdx / md) * step;
          miggy.root.position.z += (mdz / md) * step;
          miggy.root.position.y = w.getGroundHeight(miggy.root.position.x, miggy.root.position.z);
          miggy.root.rotation.y = dampAngle(miggy.root.rotation.y, Math.atan2(mdx, mdz), 14, dt);
          miggy.updateAnimation('run', dt, 4.4, this.elapsed + 0.2, 0, miggy.root.position.y);
        }
      } else {
        miggy.updateAnimation('drive', dt, 0, this.elapsed, 0, 0);
      }

      if (!this.introZachSeated) {
        const zdx = rearDoor.x - zach.root.position.x;
        const zdz = rearDoor.z - zach.root.position.z;
        const zd = Math.hypot(zdx, zdz);
        if (t >= 12.1 || zd < 0.65) {
          this.introZachSeated = true;
          this.scene.remove(zach.root);
          car.rearPassengerSeat.add(zach.root);
          zach.root.position.set(0, -0.32, 0);
          zach.root.rotation.set(0, 0, 0);
          zach.updateAnimation('drive', 0.016, 0, this.elapsed, 0, 0);
          this.audio.playCarDoor();
        } else {
          const step = Math.min(zd, 4.6 * dt);
          zach.root.position.x += (zdx / zd) * step;
          zach.root.position.z += (zdz / zd) * step;
          zach.root.position.y = w.getGroundHeight(zach.root.position.x, zach.root.position.z);
          zach.root.rotation.y = dampAngle(zach.root.rotation.y, Math.atan2(zdx, zdz), 14, dt);
          zach.updateAnimation('run', dt, 4.6, this.elapsed + 0.4, 0, zach.root.position.y);
        }
      } else {
        zach.updateAnimation('drive', dt, 0, this.elapsed, 0, 0);
      }
    } else {
      // Phase D: Marc drives off with Miggy & Zach inside and they escape down Ocean Ave, then fade out
      if (!this.introMarcSeated) {
        this.introMarcSeated = true;
        this.scene.remove(marc.root);
        car.driverSeat.add(marc.root);
        marc.root.position.set(0, -0.32, 0);
        marc.root.rotation.set(0, 0, 0);
      }
      if (!this.introMiggySeated) {
        this.introMiggySeated = true;
        this.scene.remove(miggy.root);
        car.passengerSeat.add(miggy.root);
        miggy.root.position.set(0, -0.32, 0);
        miggy.root.rotation.set(0, 0, 0);
      }
      if (!this.introZachSeated) {
        this.introZachSeated = true;
        this.scene.remove(zach.root);
        car.rearPassengerSeat.add(zach.root);
        zach.root.position.set(0, -0.32, 0);
        zach.root.rotation.set(0, 0, 0);
      }

      car.driver = 'player';
      const targetEscapeYaw = Math.atan2(-60 - car.pos.x, 42);
      const yawErr = normalizeAngle(targetEscapeYaw - car.yaw);
      const steer = THREE.MathUtils.clamp(yawErr * 1.9, -1, 1);

      car.updatePhysics(
        dt,
        { throttle: 1, steer, handbrake: false },
        w,
        this.particles,
        1,
      );
      car.setNightLightFactor(this.vehicleLightFactor);

      marc.updateAnimation('drive', dt, 0, this.elapsed, steer, 0);
      miggy.updateAnimation('drive', dt, 0, this.elapsed, 0, 0);
      zach.updateAnimation('drive', dt, 0, this.elapsed, 0, 0);

      if (t < 13.8 && Math.random() < 0.45) {
        this.particles.spawnSmoke(
          this._v1.set(car.pos.x - Math.sin(car.yaw) * 1.9, car.pos.y + 0.25, car.pos.z - Math.cos(car.yaw) * 1.9),
          this._v2.set((Math.random() - 0.5) * 1.2, 0.8, -1.5),
        );
      }

      const speedNorm = Math.min(1, car.getSpeed() / car.spec.maxSpeed);
      this.audio.updateContinuous(
        true,
        speedNorm,
        1,
        t < 13.7,
        0,
        this.elapsed,
        'none',
        car.spec.type,
        w.getGroundSurface(car.pos.x, car.pos.z),
        false,
      );

      if (t >= 14.9) {
        this.introFadeOpacity = THREE.MathUtils.clamp((t - 14.9) / 1.45, 0, 1);
      }
      if (t >= 16.4) {
        this.finishIntroCutscene();
        return;
      }
    }

    // 4. Cinematic Moving Camera Rig
    const desiredEye = this._v1;
    const desiredLook = this._v2;
    if (t < 2.2) {
      const k = THREE.MathUtils.smoothstep(t, 0, 2.2);
      desiredEye.set(
        THREE.MathUtils.lerp(-62.8, -54.8, k),
        THREE.MathUtils.lerp(1.32, 1.55, k),
        THREE.MathUtils.lerp(16.0, 15.1, k),
      );
      desiredLook.set(-58.8, 1.05, THREE.MathUtils.lerp(6.5, -2.0, k));
    } else if (t < 4.0) {
      const k = THREE.MathUtils.smoothstep(t, 2.2, 4.0);
      desiredEye.set(
        THREE.MathUtils.lerp(-54.8, -61.8, k),
        THREE.MathUtils.lerp(1.55, 1.48, k),
        THREE.MathUtils.lerp(15.1, 14.2, k),
      );
      desiredLook.set(-58.6, 1.15, THREE.MathUtils.lerp(4.0, -5.0, k));
    } else if (t < 10.1) {
      const k = THREE.MathUtils.clamp((t - 4.0) / 6.1, 0, 1);
      // Dynamic sweeping dolly arc across the firefight while attackers fall
      const arcAngle = -0.8 + k * 2.15;
      const radius = 9.5 + Math.sin(k * Math.PI) * 3.5;
      const midX = -58.6;
      const midZ = 4.0;
      desiredEye.set(
        midX + Math.sin(arcAngle) * radius,
        1.85 + Math.sin(k * Math.PI) * 0.75,
        midZ + Math.cos(arcAngle) * radius,
      );
      desiredLook.set(-58.5, 1.0, THREE.MathUtils.lerp(1.5, -3.5, k));
    } else if (t < 13.0) {
      const k = THREE.MathUtils.smoothstep(t, 10.1, 13.0);
      desiredEye.set(
        THREE.MathUtils.lerp(-52.8, -54.6, k),
        THREE.MathUtils.lerp(2.25, 1.95, k),
        THREE.MathUtils.lerp(14.8, 15.8, k),
      );
      desiredLook.set(car.pos.x, car.pos.y + 1.05, car.pos.z);
    } else {
      const k = THREE.MathUtils.smoothstep(t, 13.0, 16.4);
      desiredEye.set(
        THREE.MathUtils.lerp(-54.6, -54.0, k),
        THREE.MathUtils.lerp(1.95, 2.55, k),
        THREE.MathUtils.lerp(15.8, 18.5, k),
      );
      desiredLook.set(car.pos.x, car.pos.y + 0.9, car.pos.z);
    }

    const camRate = t < 2.2 ? 6.5 : 4.8;
    this.camPos.x = THREE.MathUtils.damp(this.camPos.x, desiredEye.x, camRate, dt);
    this.camPos.y = THREE.MathUtils.damp(this.camPos.y, desiredEye.y, camRate, dt);
    this.camPos.z = THREE.MathUtils.damp(this.camPos.z, desiredEye.z, camRate, dt);
    this.camTarget.x = THREE.MathUtils.damp(this.camTarget.x, desiredLook.x, 7.5, dt);
    this.camTarget.y = THREE.MathUtils.damp(this.camTarget.y, desiredLook.y, 7.5, dt);
    this.camTarget.z = THREE.MathUtils.damp(this.camTarget.z, desiredLook.z, 7.5, dt);

    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);
    this.playerPos.copy(marc.root.position.x === 0 && this.introMarcSeated ? car.pos : marc.root.position);

    // Keep world atmosphere, water, particles, and tracers alive during the intro
    const atmo = this.atmosphere.update(
      dt,
      this.elapsed,
      this.camTarget,
      false,
      this.scene,
      this.renderer,
      this.sunLight,
      this.hemiLight,
      this.rimLight,
      () => {},
      (strength) => this.audio.playThunder(strength),
    );
    this.lastAtmo = atmo;
    this.vehicleLightFactor = atmo.vehicleLightFactor;
    car.setNightLightFactor(this.vehicleLightFactor);
    this.world.updateWater(this.elapsed);
    this.world.updateAtmosphere(atmo.nightFactor, atmo.wetness, atmo.waterColor);
    this.particles.update(dt);
    this.tracers.update(dt);
    this.sunLight.target.position.copy(this.camTarget);
    this.sunLight.target.updateMatrixWorld();
    this.updateInteriorLightsVisibility(this.camTarget.x, this.camTarget.z);

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= this.hudEmitInterval) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private update(dt: number): void {
    this.frameCounter = (this.frameCounter + 1) | 0;
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastMessage = null;
    }
    if (this.radioBannerTimer > 0) {
      this.radioBannerTimer = Math.max(0, this.radioBannerTimer - dt);
    }
    if (this.missionRewardTimer > 0) {
      this.missionRewardTimer = Math.max(0, this.missionRewardTimer - dt);
      if (this.missionRewardTimer <= 0) {
        this.missionRewardBanner = null;
      }
    }

    if (this.introActive) {
      this.updateIntroCutscene(dt);
      return;
    }

    if (this.industrialTourPhase === 'cutscene') {
      this.updateReunionCutscene(dt);
      return;
    }

    if (this.corruptionPhase === 'cutscene') {
      this.updateCorruptionCutscene(dt);
      return;
    }

    if (this.corruptionWorsePhase === 'cutscene_intro') {
      this.updateCorruptionWorseIntroCutscene(dt);
      return;
    }

    if (this.corruptionWorsePhase === 'heli_arrive') {
      this.updateCorruptionWorseHeliArrive(dt);
      return;
    }

    if (this.corruptionWorsePhase === 'heli_land') {
      this.updateCorruptionWorseHeliLand(dt);
      return;
    }

    if (this.fullCorruptPhase === 'cutscene_intro') {
      this.updateFullCorruptIntroCutscene(dt);
      return;
    }

    if (this.fullCorruptPhase === 'roof_dialogue') {
      this.updateFullCorruptRoofDialogue(dt);
      return;
    }

    if (this.fullCorruptPhase === 'heli_arrive') {
      this.updateFullCorruptHeliArrive(dt);
      return;
    }

    if (this.fullCorruptPhase === 'heli_explosion_dialogue') {
      this.updateFullCorruptExplosionDialogue(dt);
      return;
    }

    if (this.fullCorruptPhase === 'heli_land_exhausted') {
      this.updateFullCorruptHeliLandExhausted(dt);
      return;
    }

    if (this.fullCorruptPhase === 'elevator_cutscene') {
      this.updateFullCorruptElevatorCutscene(dt);
      return;
    }

    if (this.fullCorruptPhase === 'going_home') {
      this.updateFullCorruptGoingHome(dt);
      return;
    }

    if (this.introPostFadeTimer > 0) {
      this.introPostFadeTimer = Math.max(0, this.introPostFadeTimer - dt);
      this.introFadeOpacity = THREE.MathUtils.clamp(
        (this.introPostFadeTimer / Math.max(0.01, this.introPostFadeDuration)) *
          this.introPostFadePeak,
        0,
        1,
      );
    } else if (
      this.introFadeOpacity !== 0 &&
      this.corruptionWorsePhase !== 'post_dialogue' &&
      this.fullCorruptPhase !== 'elevator_prompt'
    ) {
      this.introFadeOpacity = 0;
    }

    if (this.deathCutsceneActive) {
      this.updateDeathCutscene(dt);
      return;
    }

    if (this.wasted) {
      this.wastedTimer += dt;
      if (this.playerRig.ragdollActive) {
        this.playerRig.stepRagdoll(dt, this.world.query);
      }
      this.world.updateWater(this.elapsed);
      this.particles.update(dt);
      this.audio.updateContinuous(false, 0, 0, false, 0, this.elapsed);
      this.updateCamera(dt);
      this.updateInteriorLightsVisibility(this.camTarget.x, this.camTarget.z);
      this.hudEmitTimer += dt;
      if (this.hudEmitTimer >= Math.max(0.06, this.hudEmitInterval)) {
        this.hudEmitTimer = 0;
        this.emitHud();
      }
      return;
    }

    // 1. Update Player (Flying, Driving, On-Foot, Swimming, or Ragdoll) & Inactive Crewmates
    this.updatePlayer(dt);
    this.updateInactiveProtagonists(dt);

    // 2. Update All Vehicles & Airplanes
    this.updateVehicles(dt);
    this.updateAircraft(dt);

    // 3. Update Vehicle-to-Vehicle & Vehicle-to-Pedestrian/Player Collisions
    this.updateCollisions(dt);

    // 4. Update Pedestrians (Sidewalk walk, panic sprint, ragdoll, getUp & speech)
    this.updatePedestrians(dt);
    this.updateNpcSpeech(dt);

    // 4b. Missions (disabled in Multiplayer; Multiplayer runs Side Missions + live sync) + Safehouse / Portals
    this.updateIndustrialTourMission(dt);
    this.updateCorruptionMission(dt);
    this.updateCorruptionWorseMission(dt);
    this.updateFullCorruptMission(dt);
    if (this.multiplayerMode) {
      this.updateMultiplayer(dt);
      this.updateMultiplayerSideMissions(dt);
    }
    this.corruptionMarcWeapon?.update(dt);
    this.corruptionZachWeapon?.update(dt);
    this.corruptionMiggyWeapon?.update(dt);
    this.armyHeli?.update(dt);
    this.escortHeli?.update(dt);
    this.fcEnemyHeli?.update(dt);
    if (this.elevatorCooldown > 0) {
      this.elevatorCooldown = Math.max(0, this.elevatorCooldown - dt);
    }
    this.nearElevatorPortal = this.findNearestElevatorPortal();
    if (
      (this.corruptionWorsePhase === 'go_to_roof' || this.fullCorruptPhase === 'go_to_roof') &&
      this.nearElevatorPortal?.id === 'fin_up' &&
      this.elevatorCooldown <= 0
    ) {
      this.useElevatorPortal(this.nearElevatorPortal);
    }
    const sp = this.world.query.savePoint;
    this.nearSavePoint = Boolean(
      !this.multiplayerMode &&
        sp &&
        !this.playerVehicle &&
        !this.playerAircraft &&
        !this.vehicleTransition &&
        this.playerLocomotion !== 'ragdoll' &&
        Math.hypot(this.playerPos.x - sp.x, this.playerPos.z - sp.z) < 2.65,
    );
    const hpPt = this.world.query.hospitalPoint;
    this.nearHospitalAid = Boolean(
      hpPt &&
        !this.playerVehicle &&
        !this.playerAircraft &&
        !this.vehicleTransition &&
        this.playerLocomotion !== 'ragdoll' &&
        Math.hypot(this.playerPos.x - hpPt.x, this.playerPos.z - hpPt.z) < 2.9,
    );
    const clPt = this.world.query.clothesPoint;
    this.nearClothesShop = Boolean(
      clPt &&
        !this.playerVehicle &&
        !this.playerAircraft &&
        !this.vehicleTransition &&
        this.playerLocomotion !== 'ragdoll' &&
        Math.hypot(this.playerPos.x - clPt.x, this.playerPos.z - clPt.z) < 3.1,
    );
    if (!this.nearClothesShop && this.clothesShopOpen) {
      this.clothesShopOpen = false;
    }
    this.updateKirsLemonadeStand(dt);

    // 5. Wanted Level Cooling & Police Spawning
    this.updateWantedSystem(dt);

    // 6. World Water Waves, Day/Night Timecycle, Dynamic Weather, Particles & Audio
    const inInterior = this.isPlayerInInterior();
    const atmo = this.atmosphere.update(
      dt,
      this.elapsed,
      this.playerPos,
      inInterior,
      this.scene,
      this.renderer,
      this.sunLight,
      this.hemiLight,
      this.rimLight,
      (msg) => this.showToast(msg),
      (strength) => this.audio.playThunder(strength),
    );
    // Soften fog slightly at high flight altitude so the skyline & bay remain crisp
    if (this.playerAircraft && this.scene.fog instanceof THREE.FogExp2) {
      const altFade = THREE.MathUtils.clamp(1 - Math.max(0, this.playerPos.y - 12) / 140, 0.42, 1);
      this.scene.fog.density *= altFade;
    }
    this.lastAtmo = atmo;
    this.roadGripMultiplier = atmo.roadGripMultiplier;
    this.vehicleLightFactor = atmo.vehicleLightFactor;

    this.world.updateWater(this.elapsed);
    this.world.updateAtmosphere(atmo.nightFactor, atmo.wetness, atmo.waterColor);
    this.particles.update(dt);
    this.weaponAttachment.update(dt);
    this.tracers.update(dt);
    this.updateAudio();
    this.audio.updateWeather(
      atmo.rainIntensity,
      inInterior || Boolean(this.playerVehicle) || Boolean(this.playerAircraft),
    );

    // 7. Follow Camera, Player Headlight & Sun/Moon Shadow Target
    this.updateCamera(dt);
    if (this.playerVehicle && !this.playerVehicle.waterlogged && atmo.vehicleLightFactor > 0.15) {
      const car = this.playerVehicle;
      const fx = Math.sin(car.yaw);
      const fz = Math.cos(car.yaw);
      this.playerHeadlight.position.set(
        car.pos.x + fx * (car.spec.length * 0.45),
        car.pos.y + 0.85,
        car.pos.z + fz * (car.spec.length * 0.45),
      );
      this.playerHeadlight.target.position.set(
        car.pos.x + fx * 18,
        car.pos.y + 0.1,
        car.pos.z + fz * 18,
      );
      this.playerHeadlight.target.updateMatrixWorld();
      this.playerHeadlight.intensity = atmo.vehicleLightFactor * 52;
    } else {
      this.playerHeadlight.intensity = 0;
    }

    this.sunLight.target.position.copy(this.camTarget);
    this.sunLight.target.updateMatrixWorld();
    this.updateInteriorLightsVisibility(this.playerPos.x, this.playerPos.z);

    // 8. Throttled React HUD Sync (10Hz on Low -> 20Hz on High)
    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= this.hudEmitInterval) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private updateInactiveProtagonists(dt: number): void {
    for (let i = 0; i < CHARACTER_ORDER.length; i++) {
      const id = CHARACTER_ORDER[i];
      if (id === this.activeCharacter) continue;
      if (
        this.corruptionPhase === 'ambush_fight' &&
        (id === 'marc' || id === 'zach')
      ) {
        continue;
      }
      if (this.corruptionPhase === 'driveby_hunt' && id === 'miggy') {
        continue;
      }
      if (
        (this.corruptionWorsePhase === 'building_fight' ||
          this.corruptionWorsePhase === 'heli_fight' ||
          this.isFullCorruptActive()) &&
        (id === 'miggy' || id === 'zach')
      ) {
        continue;
      }
      const st = this.protagonistStates[id];
      const rig = this.characterRigs[id];
      const isTalking =
        this.corruptionPhase === 'ambush_fight'
          ? false
          : this.elapsed < this.protagonistTalkUntil[id];
      if (st.aircraft) {
        st.pos.copy(st.aircraft.pos);
        st.yaw = st.aircraft.yaw;
        rig.updateAnimation('drive', dt, 0, this.elapsed + i * 0.9, 0, 0, isTalking);
      } else if (st.vehicle) {
        st.pos.copy(st.vehicle.pos);
        st.yaw = st.vehicle.yaw;
        rig.updateAnimation(
          'drive',
          dt,
          st.vehicle.isMotorcycle ? st.vehicle.getSpeed() : 0,
          this.elapsed + i * 0.9,
          0,
          0,
          isTalking,
          false,
          false,
          null,
          this.getVehicleDriveStyle(st.vehicle),
        );
      } else {
        const gh = this.getWalkableSurfaceY(st.pos.x, st.pos.z, st.pos.y);
        st.pos.y = gh;
        rig.root.position.copy(st.pos);
        rig.root.rotation.set(0, st.yaw, 0);
        rig.updateAnimation(st.locomotion, dt, 0, this.elapsed + i * 1.3, 0, gh, isTalking);
      }
    }
  }

  private updateVehicleTransition(dt: number): void {
    const tr = this.vehicleTransition;
    if (!tr) return;

    const w = this.world.query;
    const car = tr.vehicle;
    const driveStyle = this.getVehicleDriveStyle(car);
    tr.timer += dt;
    const t = Math.min(1, tr.timer / tr.duration);

    this.weaponAttachment.root.visible = false;
    this.playerRig.setWeaponPose('none', false, 0, false, 0);

    const seatWorld = this._v1;
    car.driverSeat.getWorldPosition(seatWorld);
    seatWorld.y -= 0.32;

    const standPos = car.getDoorStandPosition();
    standPos.y = Math.max(standPos.y, w.getGroundHeight(standPos.x, standPos.z));

    const exitPos = car.getExitPosition(1);
    exitPos.y = Math.max(exitPos.y, w.getGroundHeight(exitPos.x, exitPos.z));
    this.resolveCircleBuildings(exitPos, 0.42);
    exitPos.x = THREE.MathUtils.clamp(exitPos.x, w.worldMinX + 4, w.worldMaxX - 4);
    exitPos.z = THREE.MathUtils.clamp(exitPos.z, w.worldMinZ + 4, w.worldMaxZ - 4);

    if (tr.phase === 'entering' || tr.phase === 'carjack' || tr.phase === 'parked_steal') {
      if (car.waterlogged) {
        this.cancelVehicleTransition();
        const depth = w.getWaterDepth(this.playerPos.x, this.playerPos.z);
        this.playerLocomotion = depth > 1.05 ? 'treadWater' : 'idle';
        this.playerGrounded = depth <= 1.05;
        this.showToast('Vehicle flooded!');
        this.emitHud();
        return;
      }

      if (tr.phase === 'carjack') {
        car.vel.multiplyScalar(Math.max(0, 1 - 6.5 * dt));

        if (t < 0.22) {
          const p = THREE.MathUtils.smoothstep(t, 0, 0.22);
          this.playerPos.lerpVectors(tr.startPos, standPos, p);
          const faceDoorYaw = car.yaw - Math.PI * 0.5;
          this.playerYaw = dampAngle(this.playerYaw, faceDoorYaw, 20, dt);
          if (t >= 0.08 && !tr.doorOpenedPlayed) {
            tr.doorOpenedPlayed = true;
            if (!car.isMotorcycle) {
              car.setDriverDoorAngle(1.24);
              this.audio.playCarDoorLatch();
            }
          }
          this.playerRig.setStealAnimation('none', 0);
          this.playerRig.setCarjackGrab(0);
          this.playerRig.setDoorReach(
            car.isMotorcycle ? 0 : Math.sin(Math.min(1, t / 0.22) * Math.PI) * 0.98,
          );
          this.playerRig.root.position.copy(this.playerPos);
          this.playerRig.root.rotation.set(0, this.playerYaw, 0);
          const moveDist = tr.startPos.distanceTo(standPos);
          const loco: LocomotionState = moveDist > 0.22 && p < 0.88 ? 'run' : 'idle';
          this.playerLocomotion = loco;
          this.playerRig.updateAnimation(
            loco,
            dt,
            loco === 'run' ? 4.6 : 0,
            this.elapsed,
            0,
            this.playerPos.y,
          );
          return;
        } else if (t < 0.56) {
          const yankP = (t - 0.22) / 0.34;
          if (t >= 0.35 && !tr.hijackPulledDriver) {
            tr.hijackPulledDriver = true;
            this.executeCarjackEjection(car);
            car.joltCabin(-1.1, 0.08);
          }
          this.playerPos.copy(standPos).lerp(seatWorld, 0.18 * Math.sin(yankP * Math.PI));
          const yankYaw = dampAngle(
            car.yaw - Math.PI * 0.48,
            car.yaw - Math.PI * 0.25,
            8,
            dt,
          );
          this.playerYaw = dampAngle(this.playerYaw, yankYaw, 18, dt);
          this.playerRig.setDoorReach(0);
          this.playerRig.setCarjackGrab(0);
          this.playerRig.setStealAnimation('yank_driver', yankP);
          this.playerRig.root.position.copy(this.playerPos);
          this.playerRig.root.rotation.set(0, this.playerYaw, 0);
          this.playerLocomotion = 'idle';
          this.playerRig.updateAnimation('idle', dt, 0, this.elapsed, 0, this.playerPos.y);
          return;
        } else if (t < 0.86) {
          this.playerRig.setCarjackGrab(0);
          const climbP = THREE.MathUtils.smoothstep(t, 0.56, 0.86);
          this.playerPos.lerpVectors(standPos, seatWorld, climbP);
          if (car.isMotorcycle) {
            this.playerPos.y += Math.sin(climbP * Math.PI) * 0.28;
          }
          this.playerYaw = dampAngle(this.playerYaw, car.yaw, 16, dt);
          this.playerRig.setDoorReach(0);
          this.playerRig.setStealAnimation(car.isMotorcycle ? 'climb_bike' : 'climb_car', climbP);
          this.playerRig.root.position.copy(this.playerPos);
          this.playerRig.root.rotation.set(0, this.playerYaw, 0);
          this.playerLocomotion = 'drive';
          this.playerRig.updateAnimation(
            'idle',
            dt,
            0,
            this.elapsed,
            car.currentSteer,
            this.playerPos.y,
            false,
            false,
            false,
            null,
            driveStyle,
          );
          return;
        }
      } else if (tr.phase === 'parked_steal') {
        if (t < 0.22) {
          const p = THREE.MathUtils.smoothstep(t, 0, 0.22);
          this.playerPos.lerpVectors(tr.startPos, standPos, p);
          const faceDoorYaw = car.yaw - Math.PI * 0.5;
          this.playerYaw = dampAngle(this.playerYaw, faceDoorYaw, 20, dt);
          this.playerRig.setDoorReach(0);
          this.playerRig.setStealAnimation('none', 0);
          this.playerRig.root.position.copy(this.playerPos);
          this.playerRig.root.rotation.set(0, this.playerYaw, 0);
          const moveDist = tr.startPos.distanceTo(standPos);
          const loco: LocomotionState = moveDist > 0.22 && p < 0.88 ? 'run' : 'idle';
          this.playerLocomotion = loco;
          this.playerRig.updateAnimation(
            loco,
            dt,
            loco === 'run' ? 4.2 : 0,
            this.elapsed,
            0,
            this.playerPos.y,
          );
          return;
        } else if (t < 0.46) {
          const smashP = (t - 0.22) / 0.24;
          this.playerPos.copy(standPos);
          const faceDoorYaw = car.yaw - Math.PI * 0.5;
          this.playerYaw = dampAngle(this.playerYaw, faceDoorYaw, 20, dt);
          if (t >= 0.31 && !tr.breakInPlayed) {
            tr.breakInPlayed = true;
            if (!car.isMotorcycle) {
              this.audio.playCarBreakIn();
              car.joltCabin(-0.85, 0.06);
              const glassPos = this._v2.copy(standPos).lerp(seatWorld, 0.45);
              glassPos.y = car.pos.y + 1.12;
              const outVel = new THREE.Vector3(Math.cos(car.yaw) * 1.9, 2.3, -Math.sin(car.yaw) * 1.9);
              this.particles.spawnSpark(glassPos, outVel);
              this.particles.spawnSpark(glassPos, outVel.clone().multiplyScalar(0.65));
              this.particles.spawnSpark(glassPos, outVel.clone().multiplyScalar(-0.45));
            }
          }
          this.playerRig.setDoorReach(0);
          this.playerRig.setStealAnimation(car.isMotorcycle ? 'none' : 'elbow_smash', smashP);
          this.playerRig.root.position.copy(this.playerPos);
          this.playerRig.root.rotation.set(0, this.playerYaw, 0);
          this.playerLocomotion = 'idle';
          this.playerRig.updateAnimation('idle', dt, 0, this.elapsed, 0, this.playerPos.y);
          return;
        } else if (t < 0.62) {
          const unlockP = (t - 0.46) / 0.16;
          this.playerPos.copy(standPos);
          const faceDoorYaw = car.yaw - Math.PI * 0.5;
          this.playerYaw = dampAngle(this.playerYaw, faceDoorYaw, 18, dt);
          if (unlockP >= 0.35 && !tr.doorOpenedPlayed) {
            tr.doorOpenedPlayed = true;
            if (!car.isMotorcycle) {
              car.setDriverDoorAngle(1.22);
              this.audio.playCarDoorLatch();
            }
          }
          this.playerRig.setDoorReach(0);
          this.playerRig.setStealAnimation(car.isMotorcycle ? 'none' : 'reach_unlock', unlockP);
          this.playerRig.root.position.copy(this.playerPos);
          this.playerRig.root.rotation.set(0, this.playerYaw, 0);
          this.playerLocomotion = 'idle';
          this.playerRig.updateAnimation('idle', dt, 0, this.elapsed, 0, this.playerPos.y);
          return;
        } else if (t < 0.88) {
          const climbP = THREE.MathUtils.smoothstep(t, 0.62, 0.88);
          this.playerPos.lerpVectors(standPos, seatWorld, climbP);
          if (car.isMotorcycle) {
            this.playerPos.y += Math.sin(climbP * Math.PI) * 0.26;
          }
          this.playerYaw = dampAngle(this.playerYaw, car.yaw, 16, dt);
          this.playerRig.setDoorReach(0);
          this.playerRig.setStealAnimation(car.isMotorcycle ? 'climb_bike' : 'climb_car', climbP);
          this.playerRig.root.position.copy(this.playerPos);
          this.playerRig.root.rotation.set(0, this.playerYaw, 0);
          this.playerLocomotion = 'drive';
          this.playerRig.updateAnimation(
            'idle',
            dt,
            0,
            this.elapsed,
            car.currentSteer,
            this.playerPos.y,
            false,
            false,
            false,
            null,
            driveStyle,
          );
          return;
        }
      } else {
        if (t < 0.32) {
          const p = THREE.MathUtils.smoothstep(t, 0, 0.32);
          this.playerPos.lerpVectors(tr.startPos, standPos, p);
          const faceDoorYaw = car.yaw - Math.PI * 0.5;
          this.playerYaw = dampAngle(this.playerYaw, faceDoorYaw, 18, dt);
          if (tr.timer >= 0.06 && !tr.doorOpenedPlayed) {
            tr.doorOpenedPlayed = true;
            if (!car.isMotorcycle) {
              car.setDriverDoorAngle(1.12);
              this.audio.playCarDoorLatch();
            }
          }
          const reach = car.isMotorcycle
            ? 0
            : Math.sin(Math.min(1, t / 0.32) * Math.PI) * 0.95;
          this.playerRig.setStealAnimation('none', 0);
          this.playerRig.setDoorReach(reach);
          this.playerRig.root.position.copy(this.playerPos);
          this.playerRig.root.rotation.set(0, this.playerYaw, 0);
          const moveDist = tr.startPos.distanceTo(standPos);
          const loco: LocomotionState = moveDist > 0.25 && p < 0.88 ? 'walk' : 'idle';
          this.playerLocomotion = loco;
          this.playerRig.updateAnimation(
            loco,
            dt,
            loco === 'walk' ? 2.6 : 0,
            this.elapsed,
            0,
            this.playerPos.y,
          );
          return;
        } else if (t < 0.78) {
          const climbP = THREE.MathUtils.smoothstep(t, 0.32, 0.78);
          this.playerPos.lerpVectors(standPos, seatWorld, climbP);
          if (car.isMotorcycle) {
            this.playerPos.y += Math.sin(climbP * Math.PI) * 0.26;
          }
          this.playerYaw = dampAngle(this.playerYaw, car.yaw, 16, dt);
          this.playerRig.setDoorReach(0);
          this.playerRig.setStealAnimation(car.isMotorcycle ? 'climb_bike' : 'climb_car', climbP);
          this.playerRig.root.position.copy(this.playerPos);
          this.playerRig.root.rotation.set(0, this.playerYaw, 0);
          this.playerLocomotion = 'drive';
          this.playerRig.updateAnimation(
            'idle',
            dt,
            0,
            this.elapsed,
            car.currentSteer,
            this.playerPos.y,
            false,
            false,
            false,
            null,
            driveStyle,
          );
          return;
        }
      }

      // Final seating + door slam shared across entering, carjack, and parked_steal
      if (!tr.seatedInCabin) {
        tr.seatedInCabin = true;
        this.playerRig.setCarjackGrab(0);
        this.playerRig.setStealAnimation('none', 0);
        this.scene.remove(this.playerRig.root);
        car.driverSeat.add(this.playerRig.root);
        this.playerRig.root.position.set(0, -0.32, 0);
        this.playerRig.root.rotation.set(0, 0, 0);
        if (!car.isMotorcycle) {
          car.setDriverDoorAngle(0);
          car.joltCabin(-0.55, -0.04);
        } else {
          this.audio.playBikeKickstand();
          car.joltCabin(-0.45, 0.05);
        }
        if (car.radioStation !== 'off') {
          this.lastActiveRadioStation = car.radioStation;
        }
        this.radioBannerTimer = 3.6;
        this.audio.setVehicleRadio(car.radioStation, true, false);
      }
      this.playerPos.copy(car.pos);
      this.playerYaw = car.yaw;
      this.playerLocomotion = 'drive';
      this.playerRig.setDoorReach(!car.isMotorcycle && t < 0.93 ? 0.65 : 0);
      this.playerRig.setStealAnimation('none', 0);
      this.playerRig.updateAnimation(
        'drive',
        dt,
        0,
        this.elapsed,
        car.currentSteer,
        0,
        false,
        false,
        false,
        null,
        driveStyle,
      );
      if (t >= 0.89 && !tr.doorClosedPlayed) {
        tr.doorClosedPlayed = true;
        if (!car.isMotorcycle) {
          this.audio.playCarDoor();
        }
      }
      if (t >= 1) {
        this.playerRig.setDoorReach(0);
        this.playerRig.setCarjackGrab(0);
        this.playerRig.setStealAnimation('none', 0);
        this.ownedVehicleIds.add(car.id);
        if (tr.phase === 'parked_steal') {
          this.showToast(`Stole ${car.spec.label}!`);
        }
        this.playerVehicle = car;
        this.playerGrounded = true;
        this.vehicleTransition = null;
        if (
          (this.industrialTourPhase === 'tour' || this.industrialTourPhase === 'finish') &&
          car.hasRearSeats()
        ) {
          this.seatTourPassengersInVehicle(car);
        } else if (
          (this.corruptionPhase === 'driveby_hunt' || this.corruptionPhase === 'done_marker') &&
          car.hasRearSeats()
        ) {
          this.seatCorruptionCrewInVehicle(car);
        }
        this.emitHud();
      }
      return;
    }

    // Exiting phase
    if (t < 0.26) {
      this.playerPos.copy(car.pos);
      this.playerYaw = car.yaw;
      this.playerLocomotion = 'drive';
      this.playerRig.setDoorReach(
        car.isMotorcycle ? 0 : THREE.MathUtils.smoothstep(t, 0, 0.26) * 0.9,
      );
      this.playerRig.updateAnimation(
        'drive',
        dt,
        0,
        this.elapsed,
        car.currentSteer,
        0,
        false,
        false,
        false,
        null,
        driveStyle,
      );
      return;
    }

    // Always detach from vehicle seat as soon as exit clears cabin (prevents lag spikes skipping detach)
    if (tr.seatedInCabin || this.playerRig.root.parent !== this.scene) {
      tr.seatedInCabin = false;
      this.playerRig.root.parent?.remove(this.playerRig.root);
      this.scene.add(this.playerRig.root);
      this.playerRig.root.visible = true;
      this.playerRig.animRoot.visible = true;
      tr.startPos.copy(seatWorld);
      tr.startYaw = car.yaw;
    }

    if (t < 0.68) {
      const p = THREE.MathUtils.smoothstep(t, 0.26, 0.68);
      this.playerPos.lerpVectors(tr.startPos, exitPos, p);
      if (car.isMotorcycle) {
        this.playerPos.y += Math.sin(p * Math.PI) * 0.2;
      }
      this.playerYaw = dampAngle(this.playerYaw, car.yaw + 0.35, 12, dt);
      this.playerRig.setDoorReach(
        car.isMotorcycle ? 0 : Math.max(0, 0.85 - p * 0.9),
      );
      this.playerRig.root.position.copy(this.playerPos);
      this.playerRig.root.rotation.set(0, this.playerYaw, 0);
      const loco: LocomotionState = p < 0.4 ? 'crouch' : 'walk';
      this.playerLocomotion = loco;
      this.playerRig.updateAnimation(
        loco,
        dt,
        2.5,
        this.elapsed,
        0,
        exitPos.y,
      );
    } else {
      if (!car.isMotorcycle) {
        car.setDriverDoorAngle(0);
      }
      this.playerPos.copy(exitPos);
      this.playerRig.root.position.copy(this.playerPos);
      this.playerRig.root.rotation.set(0, this.playerYaw, 0);
      this.playerRig.setDoorReach(!car.isMotorcycle && t < 0.8 ? 0.45 : 0);
      const depth = w.getWaterDepth(exitPos.x, exitPos.z);
      const endLoco: LocomotionState = depth > 1.05 ? 'treadWater' : 'idle';
      this.playerLocomotion = endLoco;
      this.playerRig.updateAnimation(endLoco, dt, 0, this.elapsed, 0, exitPos.y);
      if (t >= 0.82 && !tr.doorClosedPlayed) {
        tr.doorClosedPlayed = true;
        if (!car.isMotorcycle) {
          this.audio.playCarDoor();
        }
      }
      if (t >= 1) {
        this.playerRig.root.visible = true;
        this.playerRig.animRoot.visible = true;
        this.playerRig.setDoorReach(0);
        this.playerVel.set(0, 0, 0);
        this.playerLocomotion = endLoco;
        this.playerGrounded = depth <= 1.05;
        this.vehicleTransition = null;
        this.emitHud();
      }
    }
  }

  private updatePlayer(dt: number): void {
    const w = this.world.query;

    // Tick weapon cooldowns, hit marker, aim hold, reload & automatic fire (both driving & on foot)
    if (this.punchCooldown > 0) this.punchCooldown = Math.max(0, this.punchCooldown - dt);
    if (this.hitMarkerTimer > 0) this.hitMarkerTimer = Math.max(0, this.hitMarkerTimer - dt);
    if (this.aimHoldTimer > 0) this.aimHoldTimer = Math.max(0, this.aimHoldTimer - dt);
    if (this.reloadTimer > 0) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.reloadTimer = 0;
        const spec = WEAPON_SPECS[this.equippedWeapon];
        const ammo = this.weaponAmmo[this.equippedWeapon];
        if (!spec.infiniteAmmo && ammo.reserve > 0) {
          const needed = spec.clipSize - ammo.clip;
          const transfer = Math.min(needed, ammo.reserve);
          ammo.clip += transfer;
          ammo.reserve -= transfer;
        }
      }
    }

    if (this.isInHeliGunnerMode()) {
      return;
    }

    if (this.vehicleTransition) {
      this.updateVehicleTransition(dt);
      return;
    }

    const eqSpecTick = WEAPON_SPECS[this.equippedWeapon];
    const autoFireHeld =
      !this.clothesShopOpen &&
      (this.keys['KeyJ'] ||
        this.virtualFire ||
        (this.rightMouseAim && this.leftMouseDown));
    if (
      eqSpecTick.automatic &&
      autoFireHeld &&
      !this.playerAircraft &&
      this.punchCooldown <= 0 &&
      this.reloadTimer <= 0 &&
      this.playerLocomotion !== 'ragdoll' &&
      this.playerLocomotion !== 'getUp'
    ) {
      this.fireEquippedWeapon();
    }

    // A0. Gym Workout Set (animated reps -> visible abs + stronger punch power)
    if (
      this.exerciseTimer > 0 &&
      this.exerciseKind &&
      !this.playerVehicle &&
      !this.playerAircraft
    ) {
      this.exerciseTimer -= dt;
      this.exerciseRepTimer -= dt;
      if (this.exerciseRepTimer <= 0) {
        this.exerciseRepTimer = 0.48;
        this.audio.playGymRep(this.exerciseKind, false);
        const repFit = Math.min(100, this.characterFitness[this.activeCharacter] + 3);
        this.characterFitness[this.activeCharacter] = repFit;
        this.playerRig.setFitnessLevel(repFit);
      }
      const gh = w.getGroundHeight(this.playerPos.x, this.playerPos.z);
      this.playerPos.y = gh;
      this.playerLocomotion = 'idle';
      this.weaponAttachment.root.visible = false;
      this.playerRig.setWeaponPose('none', false, 0, false, 0);
      this.playerRig.root.position.copy(this.playerPos);
      this.playerRig.root.rotation.y = this.playerYaw;
      this.playerRig.updateAnimation(
        'idle',
        dt,
        0,
        this.elapsed,
        0,
        gh,
        false,
        false,
        false,
        this.exerciseKind,
      );

      if (this.exerciseTimer <= 0) {
        const prevFit = this.characterFitness[this.activeCharacter];
        const nextFit = Math.min(100, prevFit + 3);
        this.characterFitness[this.activeCharacter] = nextFit;
        this.playerRig.setFitnessLevel(nextFit);
        this.health = Math.min(this.maxHealth, this.health + 20);
        this.stamina = 100;
        this.audio.playGymRep(this.exerciseKind, true);
        const pwr = this.getPunchPowerMultiplier(this.activeCharacter);
        this.showToast(
          nextFit >= 100
            ? `Max Shredded Abs (100%)! Punch Power ${pwr.toFixed(2)}x`
            : `Workout Complete! Abs ${nextFit}% · Punch Power ${pwr.toFixed(2)}x`,
        );
        this.exerciseKind = null;
        this.exerciseTimer = 0;
        this.emitHud();
      }
      return;
    }

    // A-FLY. Piloting Airplane Mode
    if (this.playerAircraft) {
      const plane = this.playerAircraft;
      this.playerPos.copy(plane.pos);
      this.playerYaw = plane.yaw;
      this.playerLocomotion = 'fly';
      this.weaponAttachment.root.visible = false;
      this.playerRig.setWeaponPose('none', false, 0, false, 0);
      this.playerRig.updateAnimation(
        'drive',
        dt,
        0,
        this.elapsed,
        -plane.roll * 1.4,
        0,
      );

      if (plane.waterlogged) {
        this.showToast('Aircraft ditched in the bay — bailing out!');
        this.handleInteractVehicle();
      }
      return;
    }

    // A. Driving Mode (with 360-degree Drive-By support)
    if (this.playerVehicle) {
      const car = this.playerVehicle;
      this.playerPos.copy(car.pos);
      this.playerYaw = car.yaw;
      this.playerLocomotion = 'drive';

      const isGun = eqSpecTick.category !== 'melee';
      const driveByActive =
        isGun && (this.isAdsActive() || this.aimHoldTimer > 0 || this.reloadTimer > 0);
      if (driveByActive) {
        this.weaponAttachment.root.visible = true;
        const localAimYaw = normalizeAngle(this.camYaw - car.yaw);
        const aimPitch = THREE.MathUtils.clamp(-this.camPitch * 0.72, -0.45, 0.45);
        this.playerRig.setWeaponPose(
          eqSpecTick.holdMode,
          true,
          aimPitch,
          this.reloadTimer > 0,
          localAimYaw,
        );
      } else {
        this.weaponAttachment.root.visible = false;
        this.playerRig.setWeaponPose('none', false, 0, false, 0);
      }
      this.playerRig.updateAnimation(
        'drive',
        dt,
        car.isMotorcycle ? car.getSpeed() : 0,
        this.elapsed,
        car.currentSteer,
        0,
        false,
        false,
        false,
        null,
        this.getVehicleDriveStyle(car),
      );

      // If car drove deep into the bay, force player out to swim!
      if (car.waterlogged) {
        this.showToast('Vehicle flooded — bailing out!');
        this.handleInteractVehicle();
      }
      return;
    }

    // B. Active Ragdoll Mode
    if (this.playerLocomotion === 'ragdoll') {
      const { speed, waterHit } = this.playerRig.stepRagdoll(dt, w);
      const pelvis = this.playerRig.ragdollNodes[0].pos;
      this.playerPos.copy(pelvis);
      if (waterHit) {
        this.particles.spawnSplash(pelvis, 1.3);
        this.audio.playSplash(0.8);
      }

      const settled =
        this.playerRig.ragdollSettleTime > 0.95 ||
        this.playerRig.ragdollTotalTime > 4.2;
      if (settled && speed < 2.2) {
        const recovered = this.playerRig.stopRagdoll();
        const gh = w.getGroundHeight(recovered.x, recovered.z);
        const depth = w.getWaterDepth(recovered.x, recovered.z);
        this.playerPos.set(
          recovered.x,
          depth > 1.05 ? w.waterLevel - 0.38 : gh,
          recovered.z,
        );
        this.playerVel.set(0, 0, 0);
        if (depth > 1.05) {
          this.playerLocomotion = 'treadWater';
          this.playerGrounded = false;
        } else {
          this.playerLocomotion = 'getUp';
          this.playerGetUpTimer = 0.42;
          this.playerGrounded = true;
        }
      }
      return;
    }

    // C. Getting up recovery pose
    if (this.playerLocomotion === 'getUp') {
      this.playerGetUpTimer -= dt;
      this.playerRig.root.position.copy(this.playerPos);
      this.playerRig.root.rotation.y = this.playerYaw;
      this.playerRig.updateAnimation(
        'getUp',
        dt,
        0,
        this.elapsed,
        0,
        w.getGroundHeight(this.playerPos.x, this.playerPos.z),
      );
      if (this.playerGetUpTimer <= 0) {
        this.playerLocomotion = 'idle';
      }
      return;
    }

    if (this.punchHitDelay >= 0) {
      this.punchHitDelay -= dt;
      if (this.punchHitDelay < 0) {
        this.evaluatePunchHit();
      }
    }

    // D. On-Foot & Swimming Locomotion (Keyboard + Mobile Joystick)
    const inputBlocked = this.clothesShopOpen;
    const kbFwd = inputBlocked
      ? 0
      : (this.keys['KeyW'] || this.keys['ArrowUp'] ? 1 : 0) -
        (this.keys['KeyS'] || this.keys['ArrowDown'] ? 1 : 0);
    const kbRight = inputBlocked
      ? 0
      : (this.keys['KeyD'] || this.keys['ArrowRight'] ? 1 : 0) -
        (this.keys['KeyA'] || this.keys['ArrowLeft'] ? 1 : 0);
    const fwd = inputBlocked ? 0 : THREE.MathUtils.clamp(kbFwd + this.virtualMoveY, -1, 1);
    const right = inputBlocked ? 0 : THREE.MathUtils.clamp(kbRight + this.virtualMoveX, -1, 1);
    const sprintHeld = Boolean(
      !inputBlocked &&
        (this.keys['ShiftLeft'] || this.keys['ShiftRight'] || this.virtualSprint),
    );

    // Camera-relative movement direction
    const sinC = Math.sin(this.camYaw);
    const cosC = Math.cos(this.camYaw);
    // Forward direction from camera to player: (sinC, cosC) when cam sits at -sinC, -cosC
    let moveX = sinC * fwd - cosC * right;
    let moveZ = cosC * fwd + sinC * right;
    const moveMag = Math.hypot(moveX, moveZ);
    const moving = moveMag > 0.08;
    const inputStrength = Math.min(1, moveMag);
    if (moving) {
      moveX /= moveMag;
      moveZ /= moveMag;
    }

    const charSpec = CHARACTER_SPECS[this.activeCharacter];
    const isExhausted = this.fullCorruptPhase === 'elevator_prompt';
    const canSprint = sprintHeld && this.stamina > 2 && moving && !isExhausted;
    if (isExhausted) {
      this.stamina = Math.min(this.stamina, 16);
    } else if (canSprint) {
      this.stamina = Math.max(0, this.stamina - (16 / charSpec.staminaScale) * dt);
    } else {
      this.stamina = Math.min(100, this.stamina + 20 * dt);
    }

    const groundY = this.getWalkableSurfaceY(this.playerPos.x, this.playerPos.z, this.playerPos.y);
    void groundY;
    const waterDepth = w.getWaterDepth(this.playerPos.x, this.playerPos.z);
    const isDeepWater = waterDepth > 1.05;
    const isWading = waterDepth > 0.16 && waterDepth <= 1.05;

    if (isDeepWater) {
      this.crouched = false;
      // Swimming physics!
      const targetSpeed = moving ? (canSprint ? 6.6 : 4.1) * charSpec.speedMultiplier : 0;
      this.playerVel.x = THREE.MathUtils.damp(
        this.playerVel.x,
        moveX * targetSpeed,
        6,
        dt,
      );
      this.playerVel.z = THREE.MathUtils.damp(
        this.playerVel.z,
        moveZ * targetSpeed,
        6,
        dt,
      );

      // Buoyant spring to water surface
      const targetWaterY = w.waterLevel - 0.36;
      if (this.playerPos.y < targetWaterY - 0.1 && this.playerVel.y < -4) {
        this.particles.spawnSplash(this.playerPos, 1.4);
        this.audio.playSplash(0.9);
      }
      this.playerPos.y = THREE.MathUtils.damp(
        this.playerPos.y,
        targetWaterY,
        7,
        dt,
      );
      this.playerVel.y = 0;
      this.playerGrounded = false;

      if (moving) {
        const targetYaw = this.firstPerson ? this.camYaw : Math.atan2(moveX, moveZ);
        this.playerYaw = dampAngle(this.playerYaw, targetYaw, this.firstPerson ? 24 : 9, dt);
        this.playerLocomotion = canSprint ? 'swimSprint' : 'swim';
        this.swimStrokeTimer += dt * (canSprint ? 2.6 : 1.7);
        if (this.swimStrokeTimer >= 1) {
          this.swimStrokeTimer = 0;
          this.particles.spawnSplash(
            this._v1.set(this.playerPos.x, w.waterLevel, this.playerPos.z),
            0.55,
          );
          this.audio.playSplash(0.32);
        }
      } else {
        if (this.firstPerson) {
          this.playerYaw = dampAngle(this.playerYaw, this.camYaw, 24, dt);
        }
        this.playerLocomotion = 'treadWater';
      }
    } else {
      // Land / Wading / Crouch Locomotion
      const exhaustedMult = isExhausted ? 0.72 : 1.0;
      const baseSpeed =
        (this.crouched
          ? (isWading ? 1.85 : 2.35 * Math.max(0.5, inputStrength)) * charSpec.speedMultiplier
          : (isWading ? 2.5 : canSprint ? 7.8 : 3.7 * Math.max(0.45, inputStrength)) *
            charSpec.speedMultiplier) * exhaustedMult;
      const targetSpeed = moving ? baseSpeed : 0;
      const accelLambda = this.playerGrounded ? 13 : 4;
      this.playerVel.x = THREE.MathUtils.damp(
        this.playerVel.x,
        moveX * targetSpeed,
        accelLambda,
        dt,
      );
      this.playerVel.z = THREE.MathUtils.damp(
        this.playerVel.z,
        moveZ * targetSpeed,
        accelLambda,
        dt,
      );

      if (this.firstPerson) {
        this.playerYaw = dampAngle(this.playerYaw, this.camYaw, 32, dt);
      } else if (moving && !(this.isAdsActive() || this.aimHoldTimer > 0)) {
        const targetYaw = Math.atan2(moveX, moveZ);
        this.playerYaw = dampAngle(this.playerYaw, targetYaw, 14, dt);
      } else if (
        (this.isAdsActive() || this.aimHoldTimer > 0) &&
        eqSpecTick.category !== 'melee'
      ) {
        this.playerYaw = dampAngle(this.playerYaw, this.camYaw, 22, dt);
      }

      if (!this.playerGrounded) {
        this.playerVel.y -= 21 * dt;
      }

      this.playerPos.y += this.playerVel.y * dt;

      const newGroundY = this.getWalkableSurfaceY(
        this.playerPos.x,
        this.playerPos.z,
        this.playerPos.y,
      );
      const isRainWet = Boolean(this.lastAtmo && this.lastAtmo.rainIntensity > 0.18);
      if (this.playerPos.y <= newGroundY + 0.04 && this.playerVel.y <= 0) {
        if (!this.playerGrounded) {
          if (this.playerVel.y < -12) {
            this.damagePlayer(Math.abs(this.playerVel.y) * 1.4);
          } else if (this.playerVel.y < -3.2) {
            const landSurface = w.getGroundSurface(this.playerPos.x, this.playerPos.z);
            this.audio.playFootstep(landSurface, 0.9, isRainWet);
          }
        }
        this.playerPos.y = newGroundY;
        this.playerVel.y = 0;
        this.playerGrounded = true;
      } else if (this.playerPos.y > newGroundY + 0.16) {
        this.playerGrounded = false;
      }

      const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
      if (!this.playerGrounded) {
        this.playerLocomotion = this.playerVel.y > 0 ? 'jump' : 'fall';
      } else if (this.crouched) {
        this.playerLocomotion = 'crouch';
      } else if (horizSpeed < 0.35) {
        this.playerLocomotion = 'idle';
      } else if (isWading) {
        this.playerLocomotion = 'wade';
      } else if (horizSpeed > 5.0) {
        this.playerLocomotion = 'run';
      } else {
        this.playerLocomotion = 'walk';
      }

      if (this.playerGrounded && horizSpeed > 0.8) {
        const animCadence = this.crouched
          ? Math.max(1.6, horizSpeed * 2.1)
          : isWading
            ? Math.max(1.8, horizSpeed * 2.4)
            : horizSpeed > 5.0
              ? Math.max(6.5, horizSpeed * 1.85)
              : Math.max(1.8, horizSpeed * 2.9);
        const stepsPerSec = animCadence / Math.PI; // 2 steps (left + right) per 2*PI stride cycle
        this.footstepTimer += dt * stepsPerSec;
        if (this.footstepTimer >= 1) {
          this.footstepTimer -= 1;
          if (isWading) {
            this.particles.spawnSplash(this.playerPos, 0.4);
            this.audio.playSplash(0.22);
          } else {
            const surface = w.getGroundSurface(this.playerPos.x, this.playerPos.z);
            const speedNorm = THREE.MathUtils.clamp((horizSpeed - 0.8) / 8.0, 0.15, 1);
            this.audio.playFootstep(
              surface,
              this.crouched ? speedNorm * 0.48 : speedNorm,
              isRainWet,
            );
          }
        }
      } else {
        this.footstepTimer = 0.82;
      }
    }

    // Apply horizontal displacement & resolve building/world collisions
    this.playerPos.x += this.playerVel.x * dt;
    this.playerPos.z += this.playerVel.z * dt;
    this.resolveCircleBuildings(this.playerPos, 0.42);
    this.playerPos.x = THREE.MathUtils.clamp(
      this.playerPos.x,
      w.worldMinX + 4,
      w.worldMaxX - 4,
    );
    this.playerPos.z = THREE.MathUtils.clamp(
      this.playerPos.z,
      w.worldMinZ + 4,
      w.worldMaxZ - 4,
    );

    if (isDeepWater) {
      this.virtualAim = false;
    }

    // Sync Weapon Attachment & Upper-Body Pose
    const canShowWeapon =
      !isDeepWater && this.equippedWeapon !== 'fists';
    this.weaponAttachment.root.visible = canShowWeapon;
    const isActivelyAiming =
      canShowWeapon &&
      eqSpecTick.category !== 'melee' &&
      (this.isAdsActive() || this.aimHoldTimer > 0);
    this.playerRig.setWeaponPose(
      canShowWeapon ? eqSpecTick.holdMode : 'none',
      isActivelyAiming,
      this.camPitch - 0.14,
      this.reloadTimer > 0,
    );

    // Sync Rig (guarantee on-foot player rig is parented to scene & visible)
    if (this.playerRig.root.parent !== this.scene) {
      this.playerRig.root.parent?.remove(this.playerRig.root);
      this.scene.add(this.playerRig.root);
    }
    if (!this.playerRig.ragdollActive) {
      this.playerRig.root.visible = true;
      this.playerRig.animRoot.visible = true;
    }
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.set(0, this.playerYaw, 0);
    this.playerRig.updateAnimation(
      this.playerLocomotion,
      dt,
      Math.hypot(this.playerVel.x, this.playerVel.z),
      this.elapsed,
      0,
      groundY,
      this.elapsed < this.protagonistTalkUntil[this.activeCharacter],
    );
  }

  private getWalkableSurfaceY(x: number, z: number, currentY: number): number {
    const w = this.world.query;
    const decks = w.rooftopDecks;
    for (let i = 0; i < decks.length; i++) {
      const d = decks[i];
      if (
        currentY >= d.y - 2.2 &&
        x >= d.minX &&
        x <= d.maxX &&
        z >= d.minZ &&
        z <= d.maxZ
      ) {
        return d.y;
      }
    }
    return w.getGroundHeight(x, z);
  }

  private findNearestElevatorPortal(): ElevatorPortal | null {
    if (
      this.playerVehicle ||
      this.playerAircraft ||
      this.vehicleTransition ||
      this.wasted ||
      this.playerLocomotion === 'ragdoll'
    ) {
      return null;
    }
    const portals = this.world.query.elevatorPortals;
    let best: ElevatorPortal | null = null;
    let bestD = 2.2;
    for (let i = 0; i < portals.length; i++) {
      const p = portals[i];
      if (Math.abs(this.playerPos.y - p.fromY) > 2.4) continue;
      const d = Math.hypot(this.playerPos.x - p.fromX, this.playerPos.z - p.fromZ);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  private useElevatorPortal(portal: ElevatorPortal): void {
    if (this.elevatorCooldown > 0) return;
    if (this.fullCorruptPhase === 'elevator_prompt' && portal.id === 'other_roof_down') {
      this.elevatorCooldown = 1.8;
      this.startFullCorruptElevatorCutscene();
      return;
    }
    this.elevatorCooldown = 1.8;
    this.playerPos.set(portal.toX, portal.toY, portal.toZ);
    this.playerVel.set(0, 0, 0);
    this.playerYaw = portal.toYaw;
    this.camYaw = portal.toYaw;
    this.camPitch = 0.16;
    this.playerGrounded = true;
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.set(0, this.playerYaw, 0);
    this.introPostFadeDuration = 0.45;
    this.introPostFadePeak = 0.85;
    this.introPostFadeTimer = 0.45;
    this.introFadeOpacity = 0.85;
    this.audio.playSaveConfirm();

    if (
      (this.corruptionWorsePhase === 'go_to_roof' || this.fullCorruptPhase === 'go_to_roof') &&
      portal.id === 'fin_up'
    ) {
      const migSt = this.protagonistStates.miggy;
      const zacSt = this.protagonistStates.zach;
      migSt.pos.set(portal.toX - 0.85, portal.toY, portal.toZ - 1.65);
      migSt.yaw = Math.PI * 0.5;
      migSt.locomotion = 'idle';
      this.characterRigs.miggy.root.position.copy(migSt.pos);
      this.characterRigs.miggy.root.rotation.set(0, migSt.yaw, 0);
      zacSt.pos.set(portal.toX - 0.85, portal.toY, portal.toZ + 1.65);
      zacSt.yaw = Math.PI * 0.5;
      zacSt.locomotion = 'idle';
      this.characterRigs.zach.root.position.copy(zacSt.pos);
      this.characterRigs.zach.root.rotation.set(0, zacSt.yaw, 0);
      this.showToast('Reached the top floor! Step outside onto the rooftop helipad!');
    } else {
      this.showToast(portal.label);
    }
    this.nearElevatorPortal = this.findNearestElevatorPortal();
    this.snapCameraToPlayer();
    this.emitHud();
  }

  public useNearestElevator(): void {
    this.audio.unlock();
    const portal = this.nearElevatorPortal ?? this.findNearestElevatorPortal();
    if (portal) {
      this.useElevatorPortal(portal);
    }
  }

  private resolveCircleBuildings(pos: THREE.Vector3, radius: number): void {
    const blds = this.world.query.buildings;
    for (let i = 0; i < blds.length; i++) {
      const b = blds[i];
      if (pos.y >= b.height - 0.25 || pos.y + 1.6 <= (b.minY ?? 0)) continue;
      const nx = THREE.MathUtils.clamp(pos.x, b.minX, b.maxX);
      const nz = THREE.MathUtils.clamp(pos.z, b.minZ, b.maxZ);
      const dx = pos.x - nx;
      const dz = pos.z - nz;
      const dSq = dx * dx + dz * dz;
      if (dSq < radius * radius) {
        const d = Math.sqrt(dSq) || 0.001;
        pos.x += (dx / d) * (radius - d);
        pos.z += (dz / d) * (radius - d);
      }
    }
  }

  private updateVehicles(dt: number): void {
    const w = this.world.query;

    for (const [bailCar, rem] of this.bailDoorTimers) {
      const next = rem - dt;
      if (next <= 0) {
        this.bailDoorTimers.delete(bailCar);
        bailCar.setDriverDoorAngle(0);
        this.audio.playCarDoor();
      } else {
        this.bailDoorTimers.set(bailCar, next);
      }
    }

    const vCullSq =
      this.qualityTier === 'low'
        ? 145 * 145
        : this.qualityTier === 'medium'
          ? 220 * 220
          : Infinity;

    const cwActive = this.isCorruptionWorseActive() || this.isFullCorruptCombatActive();
    for (let i = 0; i < this.vehicles.length; i++) {
      const car = this.vehicles[i];
      const vDx = car.pos.x - this.playerPos.x;
      const vDz = car.pos.z - this.playerPos.z;
      const vDistSq = vDx * vDx + vDz * vDz;
      const isActiveTransitionCar = Boolean(
        this.vehicleTransition && this.vehicleTransition.vehicle === car,
      );
      const isPlayerCar = car === this.playerVehicle;
      if (
        cwActive &&
        !isPlayerCar &&
        !isActiveTransitionCar &&
        (car.aiMode === 'traffic' || car.aiMode === 'police')
      ) {
        car.root.visible = false;
        if (car.npcDriverRig) car.npcDriverRig.root.visible = false;
        if (car.npcPassengerRig) car.npcPassengerRig.root.visible = false;
        continue;
      }
      if (car.npcDriverRig) car.npcDriverRig.root.visible = !cwActive;
      if (car.npcPassengerRig) car.npcPassengerRig.root.visible = !cwActive;
      car.root.visible = isPlayerCar || isActiveTransitionCar || vDistSq < vCullSq;

      car.updateDoorAnimation(dt);
      const input: VehicleControlInput = {
        throttle: 0,
        steer: 0,
        handbrake: false,
      };

      if (isActiveTransitionCar) {
        input.throttle = 0;
        input.steer = 0;
        input.handbrake = true;
      } else if (isPlayerCar) {
        const kbThrottle =
          (this.keys['KeyW'] || this.keys['ArrowUp'] ? 1 : 0) -
          (this.keys['KeyS'] || this.keys['ArrowDown'] ? 1 : 0);
        const kbSteer =
          (this.keys['KeyA'] || this.keys['ArrowLeft'] ? 1 : 0) -
          (this.keys['KeyD'] || this.keys['ArrowRight'] ? 1 : 0);
        input.throttle = THREE.MathUtils.clamp(kbThrottle + this.virtualThrottle, -1, 1);
        input.steer = THREE.MathUtils.clamp(kbSteer + this.virtualSteer, -1, 1);
        input.handbrake = Boolean(this.keys['Space'] || this.virtualHandbrake);
      } else if (car.aiMode === 'traffic' && !car.waterlogged) {
        this.computeTrafficAI(car, dt, input);
      } else if (car.aiMode === 'police' && !car.waterlogged) {
        this.computePoliceAI(car, dt, input);
      }

      if (car.root.visible) {
        if (car.spec.type === 'police') {
          car.setPoliceLights(
            car.aiMode === 'police' && this.wantedLevel > 0,
            this.elapsed,
          );
        }
        car.setNightLightFactor(this.vehicleLightFactor);
      }

      const settledDistantParked =
        !isPlayerCar &&
        !isActiveTransitionCar &&
        car.aiMode === 'parked' &&
        !car.driver &&
        !car.waterlogged &&
        vDistSq > 45 * 45 &&
        Math.abs(car.suspOffsetY) < 0.005 &&
        car.vel.lengthSq() < 0.0025 &&
        ((i + this.frameCounter) & 7) !== 0;

      if (!settledDistantParked) {
        const { hitStrength, splashed, bumpStrength } = car.updatePhysics(
          dt,
          input,
          w,
          this.particles,
          this.roadGripMultiplier,
        );
        if (splashed) this.audio.playSplash(1.2);
        if (hitStrength > 0.45 && (isPlayerCar || vDistSq < 36 * 36)) {
          this.triggerLoudVehicleNoise(car.pos, 24, 'crash');
        }
        if (hitStrength > 0.25 && isPlayerCar) {
          this.audio.playImpact(hitStrength);
          if (car.isMotorcycle && hitStrength > 1.25 && !this.wasted) {
            const seatWorld = this._v1;
            car.driverSeat.getWorldPosition(seatWorld);
            car.driverSeat.remove(this.playerRig.root);
            this.scene.add(this.playerRig.root);
            this.playerRig.root.position.set(seatWorld.x, seatWorld.y + 0.25, seatWorld.z);
            this.playerRig.root.rotation.set(0, car.yaw, 0);
            this.playerPos.copy(this.playerRig.root.position);
            this.playerYaw = car.yaw;
            car.driver = null;
            this.playerVehicle = null;
            this.radioBannerTimer = 0;
            this.audio.setVehicleRadio('off', false, false);
            this.weaponAttachment.root.visible = false;
            this.playerRig.setWeaponPose('none', false, 0, false, 0);
            const launchSpeed = Math.max(8, hitStrength * 11);
            this.playerRig.startRagdoll(
              new THREE.Vector3(
                Math.sin(car.yaw) * launchSpeed + (Math.random() - 0.5) * 3,
                Math.min(7.5, 3.2 + hitStrength * 1.4),
                Math.cos(car.yaw) * launchSpeed + (Math.random() - 0.5) * 3,
              ),
              new THREE.Vector3((Math.random() - 0.5) * 10, 6, (Math.random() - 0.5) * 10),
            );
            this.playerLocomotion = 'ragdoll';
            this.damagePlayer(Math.min(35, hitStrength * 14));
            this.showToast(`Thrown off ${car.spec.label}!`);
          }
        }
        if (bumpStrength > 0.08 && isPlayerCar) {
          this.audio.playSuspensionBump(bumpStrength);
        }
      }

      if (car.isMotorcycle && car.npcDriverRig && car.root.visible && car.driver === 'npc') {
        car.npcDriverRig.updateAnimation(
          'drive',
          dt,
          car.getSpeed(),
          this.elapsed + car.id,
          car.currentSteer,
          0,
          false,
          false,
          false,
          null,
          this.getVehicleDriveStyle(car),
        );
      }

      // Riding Police Officer inside Police Cars points gun at player & fires when wanted!
      if (car.npcPassengerRig && car.driver === 'police' && !car.waterlogged) {
        const passRig = car.npcPassengerRig;
        const gunAttach = this.policeCarWeapons.get(car.id) ?? null;
        if (gunAttach) gunAttach.update(dt);

        const seatPos = this._v1.set(
          car.pos.x - Math.cos(car.yaw) * 0.42,
          car.pos.y + 1.15,
          car.pos.z + Math.sin(car.yaw) * 0.42,
        );
        const dx = this.playerPos.x - seatPos.x;
        const dz = this.playerPos.z - seatPos.z;
        const dist = Math.hypot(dx, dz);

        const shouldPointGun =
          !this.wasted &&
          dist < 56 &&
          (this.wantedLevel > 0 || (this.isAdsActive() && dist < 24));

        if (shouldPointGun) {
          const targetWorldYaw = Math.atan2(dx, dz);
          const localAimYaw = normalizeAngle(targetWorldYaw - car.yaw);
          const targetY = this.playerVehicle
            ? this.playerVehicle.pos.y + 0.95
            : this.playerPos.y + 1.25;
          const aimPitch = THREE.MathUtils.clamp(
            -Math.atan2(targetY - seatPos.y, Math.max(1, dist)),
            -0.45,
            0.45,
          );
          passRig.setWeaponPose('oneHand', true, aimPitch, false, localAimYaw);
          passRig.updateAnimation('drive', dt, 0, this.elapsed, 0, 0, false);

          if (this.wantedLevel > 0 && dist < 44) {
            const curCd = (this.policeCarFireTimers.get(car.id) ?? 0.8) - dt;
            if (curCd <= 0) {
              this.policeCarFireTimers.set(
                car.id,
                Math.max(0.55, 1.18 - this.wantedLevel * 0.11) + Math.random() * 0.38,
              );
              passRig.triggerRecoil(0.26);
              if (gunAttach) {
                gunAttach.triggerMuzzleFlash(0.95);
                gunAttach.getMuzzleWorldPos(this._muzzlePos);
              } else {
                this._muzzlePos.copy(seatPos);
              }
              this._v2.set(this.playerPos.x, targetY, this.playerPos.z);
              this.firePoliceShot(this._muzzlePos, this._v2, 'pistol', 0.105, 7);
            } else {
              this.policeCarFireTimers.set(car.id, curCd);
            }
          }
        } else {
          passRig.setWeaponPose('oneHand', false, 0, false, 0);
          passRig.updateAnimation('drive', dt, 0, this.elapsed, 0, 0, false);
        }
      }
    }

    // Periodic scan for loud vehicles (drifting/screeching, motorcycles/sports revving, high-speed flybys)
    this.vehicleNoiseScanTimer -= dt;
    if (this.vehicleNoiseScanTimer <= 0) {
      this.vehicleNoiseScanTimer = 0.2;
      for (let i = 0; i < this.vehicles.length; i++) {
        const car = this.vehicles[i];
        if (!car.root.visible || car.waterlogged) continue;
        const speed = car.getSpeed();
        const isPlayerRevving =
          car === this.playerVehicle &&
          (Math.abs(this.keys['KeyW'] ? 1 : 0) > 0 || Math.abs(this.virtualThrottle) > 0.65) &&
          (car.isMotorcycle || car.spec.type === 'sports' || car.spec.type === 'muscle');
        if (car.isDrifting) {
          this.triggerLoudVehicleNoise(car.pos, 21, 'drift');
        } else if ((car.isMotorcycle && (speed > 14 || isPlayerRevving)) || speed > 18.5 || isPlayerRevving) {
          this.triggerLoudVehicleNoise(car.pos, car.isMotorcycle ? 18 : 16.5, 'engine');
        }
      }
    }
  }

  private updateAircraft(dt: number): void {
    const w = this.world.query;
    for (let i = 0; i < this.airplanes.length; i++) {
      const plane = this.airplanes[i];
      const input: AircraftControlInput = {
        throttle: 0,
        steerYaw: 0,
        pitchInput: 0,
        brake: false,
      };
      if (plane === this.playerAircraft) {
        const kbThrottle =
          (this.keys['KeyW'] || this.keys['ArrowUp'] ? 1 : 0) -
          (this.keys['KeyS'] || this.keys['ArrowDown'] ? 1 : 0);
        const kbYaw =
          (this.keys['KeyA'] || this.keys['ArrowLeft'] ? 1 : 0) -
          (this.keys['KeyD'] || this.keys['ArrowRight'] ? 1 : 0);
        const kbPitch =
          (this.keys['Space'] ? 1 : 0) -
          (this.keys['ShiftLeft'] || this.keys['ShiftRight'] || this.keys['KeyE'] ? 1 : 0);
        input.throttle = THREE.MathUtils.clamp(kbThrottle + this.virtualThrottle, -1, 1);
        input.steerYaw = THREE.MathUtils.clamp(kbYaw + this.virtualSteer, -1, 1);
        input.pitchInput = THREE.MathUtils.clamp(kbPitch + this.virtualFlightPitch, -1, 1);
        input.brake = Boolean(this.virtualHandbrake);
      }
      plane.setNightLightFactor(this.vehicleLightFactor);
      const { hitStrength, splashed } = plane.updatePhysics(dt, input, w, this.particles);
      if (splashed) this.audio.playSplash(1.6);
      if (hitStrength > 0.25 && plane === this.playerAircraft) {
        this.audio.playImpact(hitStrength);
      }
    }
  }

  private computeTrafficAI(
    car: Vehicle,
    dt: number,
    out: VehicleControlInput,
  ): void {
    car.aiTurnCooldown = Math.max(0, car.aiTurnCooldown - dt);
    const w = this.world.query;

    // Reverse / wrap around at expanded city boundaries & keep ground AI off the airport runways
    const inAirportRestricted =
      car.pos.x >= w.airportBounds.minX - 6 && car.pos.z >= w.airportBounds.minZ - 4;
    if (
      car.pos.x < -75 ||
      car.pos.x > 366 ||
      car.pos.z < -306 ||
      car.pos.z > 306 ||
      inAirportRestricted
    ) {
      car.aiDir = car.aiDir === 1 ? -1 : 1;
      car.yaw += Math.PI;
      car.vel.multiplyScalar(0.3);
      car.aiTurnCooldown = 2.0;
    }

    // Check intersections to occasionally turn (avoid turning onto stubs into the airport)
    if (car.aiTurnCooldown <= 0) {
      const nearX = this.nearestCoord(car.pos.x, w.roadCoordsX);
      const nearZ = this.nearestCoord(car.pos.z, w.roadCoordsZ);
      if (Math.abs(car.pos.x - nearX) < 3.6 && Math.abs(car.pos.z - nearZ) < 3.6) {
        const nearAirportEdge = nearX > 180 || nearZ > 60;
        if (Math.random() < (nearAirportEdge ? 0.2 : 0.42)) {
          car.aiAxis = car.aiAxis === 'z' ? 'x' : 'z';
          car.aiDir = Math.random() > 0.5 ? 1 : -1;
        }
        car.aiTurnCooldown = 3.2;
      }
    }

    // Target lane center
    const laneOffset = car.aiDir === 1 ? 3.2 : -3.2;
    let targetYaw = 0;
    let laneError = 0;
    if (car.aiAxis === 'z') {
      const roadX = this.nearestCoord(car.pos.x, w.roadCoordsX) + laneOffset;
      targetYaw = car.aiDir === 1 ? 0 : Math.PI;
      laneError = (roadX - car.pos.x) * (car.aiDir === 1 ? 1 : -1);
    } else {
      const roadZ = this.nearestCoord(car.pos.z, w.roadCoordsZ) - laneOffset;
      targetYaw = car.aiDir === 1 ? Math.PI * 0.5 : -Math.PI * 0.5;
      laneError = (car.pos.z - roadZ) * (car.aiDir === 1 ? 1 : -1);
    }

    const desiredYaw = targetYaw + THREE.MathUtils.clamp(laneError * 0.08, -0.45, 0.45);
    const yawDiff = normalizeAngle(desiredYaw - car.yaw);
    out.steer = THREE.MathUtils.clamp(yawDiff * 1.8, -1, 1);

    // Obstacle check ahead (other cars or player)
    const fx = Math.sin(car.yaw);
    const fz = Math.cos(car.yaw);
    let blocked = false;
    for (let j = 0; j < this.vehicles.length; j++) {
      const other = this.vehicles[j];
      if (other === car) continue;
      const dx = other.pos.x - car.pos.x;
      const dz = other.pos.z - car.pos.z;
      const fwdDot = dx * fx + dz * fz;
      const sideDot = Math.abs(dx * fz - dz * fx);
      if (fwdDot > 0 && fwdDot < 13 && sideDot < 2.6) {
        blocked = true;
        break;
      }
    }
    const pDx = this.playerPos.x - car.pos.x;
    const pDz = this.playerPos.z - car.pos.z;
    const pFwd = pDx * fx + pDz * fz;
    const pSide = Math.abs(pDx * fz - pDz * fx);
    if (!this.playerVehicle && pFwd > 0 && pFwd < 9 && pSide < 2.1) {
      blocked = true;
    }

    const speed = car.getForwardSpeed();
    if (blocked) {
      out.throttle = speed > 1 ? -0.8 : 0;
      out.handbrake = speed > 4;
    } else {
      out.throttle = speed < car.aiTargetSpeed ? 0.58 : 0;
    }
  }

  private computePoliceAI(
    car: Vehicle,
    _dt: number,
    out: VehicleControlInput,
  ): void {
    if (this.wantedLevel <= 0) {
      car.aiMode = 'traffic';
      return;
    }
    const dx = this.playerPos.x - car.pos.x;
    const dz = this.playerPos.z - car.pos.z;
    const dist = Math.hypot(dx, dz);
    const targetYaw = Math.atan2(dx, dz);
    const yawDiff = normalizeAngle(targetYaw - car.yaw);
    out.steer = THREE.MathUtils.clamp(yawDiff * 2.1, -1, 1);

    const fwdSpeed = car.getForwardSpeed();
    if (Math.abs(yawDiff) > 1.7 && fwdSpeed > 6) {
      out.handbrake = true;
      out.throttle = -0.3;
    } else if (dist > 7) {
      out.throttle = fwdSpeed < 27 ? 0.85 : 0.2;
    } else {
      out.throttle = 0.25;
    }
  }

  private updateCollisions(dt: number): void {
    const cwActive = this.isCorruptionWorseActive();
    // 1. Vehicle-to-Vehicle collisions
    for (let i = 0; i < this.vehicles.length; i++) {
      const a = this.vehicles[i];
      if (cwActive && a !== this.playerVehicle && (a.aiMode === 'traffic' || a.aiMode === 'police')) {
        continue;
      }
      for (let j = i + 1; j < this.vehicles.length; j++) {
        const b = this.vehicles[j];
        if (cwActive && b !== this.playerVehicle && (b.aiMode === 'traffic' || b.aiMode === 'police')) {
          continue;
        }
        const dx = b.pos.x - a.pos.x;
        const dz = b.pos.z - a.pos.z;
        const minDist =
          a.isMotorcycle || b.isMotorcycle
            ? (a.spec.width + b.spec.width) * 0.58 + 0.32
            : (a.spec.length + b.spec.length) * 0.36;
        const dSq = dx * dx + dz * dz;
        if (dSq < minDist * minDist && dSq > 0.0001) {
          const d = Math.sqrt(dSq);
          const nx = dx / d;
          const nz = dz / d;
          const overlap = minDist - d;
          a.pos.x -= nx * overlap * 0.5;
          a.pos.z -= nz * overlap * 0.5;
          b.pos.x += nx * overlap * 0.5;
          b.pos.z += nz * overlap * 0.5;

          const rvx = b.vel.x - a.vel.x;
          const rvz = b.vel.z - a.vel.z;
          const vn = rvx * nx + rvz * nz;
          if (vn < 0) {
            const jImp = -(1 + 0.45) * vn * 0.5;
            a.vel.x -= jImp * nx;
            a.vel.z -= jImp * nz;
            b.vel.x += jImp * nx;
            b.vel.z += jImp * nz;
            if (Math.abs(vn) > 6 && (a === this.playerVehicle || b === this.playerVehicle)) {
              this.audio.playImpact(Math.min(1, Math.abs(vn) / 18));
              this.triggerLoudVehicleNoise(a.pos, 24, 'crash');
              this.particles.spawnSpark(
                this._v1.set((a.pos.x + b.pos.x) * 0.5, a.pos.y + 0.6, (a.pos.z + b.pos.z) * 0.5),
                this._v2.set(nx * 3, 3, nz * 3),
              );
              if (b.aiMode === 'police' || a.aiMode === 'police') {
                this.addWanted(2);
              }
            }
          }
        }
      }
    }

    // 2. Vehicles hitting Pedestrians (launches pedestrian into realistic Ragdoll!)
    for (let i = 0; i < this.vehicles.length; i++) {
      const car = this.vehicles[i];
      if (cwActive && car !== this.playerVehicle && (car.aiMode === 'traffic' || car.aiMode === 'police')) {
        continue;
      }
      const carSpeed = car.getSpeed();
      if (carSpeed < 3.2) continue;

      for (let j = 0; j < this.pedestrians.length; j++) {
        const ped = this.pedestrians[j];
        if (ped.hitCooldown > 0 || ped.state === 'ragdoll' || this.isNpcHiddenByMission(ped)) continue;
        const dx = ped.pos.x - car.pos.x;
        const dz = ped.pos.z - car.pos.z;
        const hitR = car.spec.width * 0.62 + 0.45;
        if (dx * dx + dz * dz < hitR * hitR && Math.abs(ped.pos.y - car.pos.y) < 1.8) {
          const wasHostilePed = Boolean(ped.hostileMode);
          ped.hitCooldown = 1.2;
          ped.state = 'ragdoll';
          ped.panicTimer = 10;
          ped.hostileMode = undefined;
          ped.hostileTimer = 0;
          ped.punchHitDelay = 0;
          if (ped.weaponAttachment && !ped.isPolice) {
            ped.weaponAttachment.root.visible = false;
          }
          ped.rig.setWeaponPose('none', false, 0, false, 0);

          const invD = 1 / (Math.hypot(dx, dz) || 1);
          ped.rig.startRagdoll(
            this._v1.set(
              car.vel.x * 0.95 + dx * invD * 4.5,
              Math.min(7.5, 2.5 + carSpeed * 0.28),
              car.vel.z * 0.95 + dz * invD * 4.5,
            ),
            this._v2.set((Math.random() - 0.5) * 12, 6, (Math.random() - 0.5) * 12),
          );
          this.speakFromPedestrian(
            ped,
            ped.isPolice ? 'police' : 'hurt',
            ped.isPolice ? 'police' : 'panicked',
            true,
            Boolean(ped.isPolice),
          );

          if (car === this.playerVehicle) {
            ped.hp = Math.max(0, ped.hp - Math.round(carSpeed * 6));
            if ((ped.isPolice || ped.isCorruptedAttacker) && ped.hp <= 0) {
              ped.alive = false;
              ped.respawnTimer = 14;
              if (ped.weaponAttachment) ped.weaponAttachment.root.visible = false;
            }
            this.audio.playImpact(Math.min(1, carSpeed / 16));
            this.cash += ped.isPolice ? 150 : ped.isCorruptedAttacker ? 100 : 75;
            if (!ped.isCorruptedAttacker && !wasHostilePed) {
              this.addWanted(ped.isPolice ? 2 : 1);
            }
          }
        }
      }

      // 3. AI Vehicle hitting Player on foot
      if (
        !this.playerVehicle &&
        car !== this.playerVehicle &&
        this.playerLocomotion !== 'ragdoll'
      ) {
        const dx = this.playerPos.x - car.pos.x;
        const dz = this.playerPos.z - car.pos.z;
        const hitR = car.spec.width * 0.58 + 0.42;
        if (dx * dx + dz * dz < hitR * hitR && Math.abs(this.playerPos.y - car.pos.y) < 1.7) {
          this.playerRig.startRagdoll(
            this._v1.set(
              car.vel.x * 1.05 + dx * 2,
              Math.min(6.5, 2.2 + carSpeed * 0.25),
              car.vel.z * 1.05 + dz * 2,
            ),
            this._v2.set(6, 4, -6),
          );
          this.playerLocomotion = 'ragdoll';
          this.audio.playImpact(Math.min(1, carSpeed / 16));
          this.damagePlayer(Math.min(28, carSpeed * 1.6));
          void dt;
        }
      }
    }
  }

  private damagePlayer(amount: number): void {
    if (
      this.wasted ||
      this.deathCutsceneActive ||
      this.introActive ||
      this.industrialTourPhase === 'cutscene' ||
      this.corruptionPhase === 'cutscene' ||
      this.corruptionWorsePhase === 'cutscene_intro' ||
      this.corruptionWorsePhase === 'heli_arrive' ||
      this.corruptionWorsePhase === 'heli_land' ||
      this.corruptionWorsePhase === 'post_dialogue' ||
      this.fullCorruptPhase === 'cutscene_intro' ||
      this.fullCorruptPhase === 'roof_dialogue' ||
      this.fullCorruptPhase === 'heli_arrive' ||
      this.fullCorruptPhase === 'heli_explosion_dialogue' ||
      this.fullCorruptPhase === 'heli_land_exhausted' ||
      this.fullCorruptPhase === 'elevator_cutscene' ||
      this.fullCorruptPhase === 'going_home'
    ) {
      return;
    }
    const missionScale =
      this.corruptionWorsePhase === 'building_fight' || this.fullCorruptPhase === 'building_fight'
        ? 0.34
        : this.isInHeliGunnerMode()
          ? 0.08
          : 1.0;
    const resisted = amount * missionScale * CHARACTER_SPECS[this.activeCharacter].damageResistance;
    this.health = Math.max(0, this.health - resisted);
    if (this.health <= 0) {
      this.cleanupCorruptionWorseOnWasted();
      this.cleanupFullCorruptOnWasted();
      this.startDeathCutscene();
    }
  }

  private startDeathCutscene(): void {
    this.wasted = true;
    this.wastedTimer = 0;
    this.deathCutsceneActive = true;
    this.deathCutscenePhase = 'wasted_impact';
    this.deathStageElapsed = 0;
    this.deathSpokeLoad = false;
    this.deathSpokeHospital = false;
    this.deathAmbRearOpenPlayed = false;
    this.deathAmbRearClosePlayed = false;
    this.deathHospRearOpenPlayed = false;
    this.deathBeepTimer = 0.25;
    this.weaponWheelOpen = false;
    this.characterWheelOpen = false;
    this.phoneOpen = false;
    this.rightMouseAim = false;
    this.virtualAim = false;
    this.leftMouseDown = false;
    this.virtualFire = false;
    this.reloadTimer = 0;
    this.crouched = false;
    this.firstPerson = false;
    this.kirsDialoguePhase = 'idle';
    this.exerciseTimer = 0;
    this.radioBannerTimer = 0;
    this.audio.setVehicleRadio('off', false, false);
    this.cancelVehicleTransition();
    this.bailDoorTimers.clear();
    this.activeSpeeches.length = 0;

    if (this.playerVehicle) {
      const car = this.playerVehicle;
      const dropPos = car.getDoorStandPosition();
      const gy = this.world.query.getGroundHeight(dropPos.x, dropPos.z);
      this.vacateCrewFromCraft(car, null);
      car.driverSeat.remove(this.playerRig.root);
      car.driver = null;
      car.setDriverDoorAngle(0.75);
      this.scene.add(this.playerRig.root);
      this.playerVehicle = null;
      this.playerPos.set(dropPos.x, Math.max(dropPos.y, gy), dropPos.z);
    }
    if (this.playerAircraft) {
      const plane = this.playerAircraft;
      const px = plane.pos.x + Math.cos(plane.yaw) * 2.4;
      const pz = plane.pos.z - Math.sin(plane.yaw) * 2.4;
      const gy = this.world.query.getGroundHeight(px, pz);
      this.vacateCrewFromCraft(null, plane);
      plane.driverSeat.remove(this.playerRig.root);
      plane.driver = null;
      this.scene.add(this.playerRig.root);
      this.playerAircraft = null;
      this.playerPos.set(px, gy, pz);
    }
    if (this.playerRig.root.parent !== this.scene) {
      this.playerRig.root.parent?.remove(this.playerRig.root);
      this.scene.add(this.playerRig.root);
    }

    this.playerRig.setDoorReach(0);
    this.playerRig.setWeaponPose('none', false, 0, false, 0);
    this.weaponAttachment.root.visible = false;
    this.playerRig.root.visible = true;
    this.playerRig.animRoot.visible = true;
    this.playerRig.setFirstPersonHidden(false);
    this.playerRig.root.position.copy(this.playerPos);

    const interior = this.world.query.interiors.find(
      (z) =>
        this.playerPos.y <= z.ceilingY + 0.5 &&
        this.playerPos.x >= z.minX &&
        this.playerPos.x <= z.maxX &&
        this.playerPos.z >= z.minZ &&
        this.playerPos.z <= z.maxZ,
    );
    this.deathInsideHospital = interior?.id === 'hospital';

    // Determine clean outdoor pickup coordinate (beach fallback for deep ocean, street curb for interiors)
    let px = this.playerPos.x;
    let pz = this.playerPos.z;
    if (interior && interior.id !== 'hospital') {
      const roadX = this.nearestCoord(px, this.world.query.roadCoordsX);
      const roadZ = this.nearestCoord(pz, this.world.query.roadCoordsZ);
      if (Math.abs(px - roadX) <= Math.abs(pz - roadZ)) {
        px = roadX + (px >= roadX ? 4.2 : -4.2);
      } else {
        pz = roadZ + (pz >= roadZ ? 4.2 : -4.2);
      }
    } else if (this.world.query.getWaterDepth(px, pz) > 0.25) {
      px = Math.max(-72.5, px);
      pz = THREE.MathUtils.clamp(pz, -295, 295);
    }
    const py = this.world.query.getGroundHeight(px, pz);
    this.deathPickupPos.set(px, py, pz);

    if (!this.playerRig.ragdollActive) {
      this.playerRig.startRagdoll(this._v1.set(0, 1.8, 0), this._v2.set(3, 1, 2));
    }
    this.playerLocomotion = 'ragdoll';
    this.emitHud();
  }

  private isClearForAmbulance(cx: number, cz: number, pad: number): boolean {
    const w = this.world.query;
    if (cx < -72 || cx > 460 || cz < -315 || cz > 315) return false;
    if (w.getWaterDepth(cx, cz) > 0.15) return false;
    for (let i = 0; i < w.buildings.length; i++) {
      const b = w.buildings[i];
      if ((b.minY ?? 0) > 2.2) continue;
      if (
        cx >= b.minX - pad &&
        cx <= b.maxX + pad &&
        cz >= b.minZ - pad &&
        cz <= b.maxZ + pad
      ) {
        return false;
      }
    }
    return true;
  }

  private findAmbulanceApproachPath(targetX: number, targetZ: number): void {
    const yawCandidates = [
      0,
      Math.PI * 0.5,
      Math.PI,
      -Math.PI * 0.5,
      Math.PI * 0.25,
      -Math.PI * 0.25,
      Math.PI * 0.75,
      -Math.PI * 0.75,
    ];
    for (let yi = 0; yi < yawCandidates.length; yi++) {
      const yaw = yawCandidates[yi];
      const fx = Math.sin(yaw);
      const fz = Math.cos(yaw);
      const rx = Math.cos(yaw);
      const rz = -Math.sin(yaw);
      for (const side of [1, -1]) {
        const stopX = targetX + fx * 3.8 + rx * 2.25 * side;
        const stopZ = targetZ + fz * 3.8 + rz * 2.25 * side;
        const startX = stopX - fx * 21;
        const startZ = stopZ - fz * 21;
        const exitX = stopX + fx * 22;
        const exitZ = stopZ + fz * 22;
        let ok = true;
        for (let s = -21; s <= 22; s += 2.5) {
          if (!this.isClearForAmbulance(stopX + fx * s, stopZ + fz * s, 1.75)) {
            ok = false;
            break;
          }
        }
        if (ok) {
          this.deathAmbYaw = yaw;
          this.deathAmbStartPos.set(
            startX,
            this.world.query.getGroundHeight(startX, startZ),
            startZ,
          );
          this.deathAmbStopPos.set(
            stopX,
            this.world.query.getGroundHeight(stopX, stopZ),
            stopZ,
          );
          this.deathAmbExitPos.set(
            exitX,
            this.world.query.getGroundHeight(exitX, exitZ),
            exitZ,
          );
          return;
        }
      }
    }

    // Fallback to nearest clear road intersection if player died tucked deep inside alleys
    const roadX = this.nearestCoord(targetX, this.world.query.roadCoordsX);
    const roadZ = this.nearestCoord(targetZ, this.world.query.roadCoordsZ);
    const py = this.world.query.getGroundHeight(roadX - 2.3, roadZ);
    this.deathPickupPos.set(roadX - 2.3, py, roadZ);
    this.deathAmbYaw = 0;
    this.deathAmbStartPos.set(roadX, this.world.query.getGroundHeight(roadX, roadZ - 18), roadZ - 18);
    this.deathAmbStopPos.set(roadX, this.world.query.getGroundHeight(roadX, roadZ + 3.6), roadZ + 3.6);
    this.deathAmbExitPos.set(roadX, this.world.query.getGroundHeight(roadX, roadZ + 26), roadZ + 26);
  }

  private buildStretcherProp(): { group: THREE.Group; mount: THREE.Group } {
    const group = new THREE.Group();
    const mount = new THREE.Group();
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.78,
      roughness: 0.25,
    });
    const orangeMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      roughness: 0.45,
      metalness: 0.15,
    });
    const padMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.72,
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.85,
    });
    const wheelGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.04, 10);
    wheelGeo.rotateZ(Math.PI / 2);
    const legGeo = new THREE.BoxGeometry(0.04, 0.56, 0.04);
    const railGeo = new THREE.BoxGeometry(0.05, 0.05, 1.94);
    const crossGeo = new THREE.BoxGeometry(0.62, 0.05, 0.05);
    const mattressGeo = new THREE.BoxGeometry(0.58, 0.11, 1.86);
    const pillowGeo = new THREE.BoxGeometry(0.46, 0.09, 0.34);
    const strapGeo = new THREE.BoxGeometry(0.6, 0.13, 0.14);
    const sideRailGeo = new THREE.BoxGeometry(0.03, 0.14, 1.15);
    this.deathDisposables.push(
      frameMat,
      orangeMat,
      padMat,
      darkMat,
      wheelGeo,
      legGeo,
      railGeo,
      crossGeo,
      mattressGeo,
      pillowGeo,
      strapGeo,
      sideRailGeo,
    );

    for (const sx of [-0.26, 0.26]) {
      for (const sz of [-0.72, 0.72]) {
        const w = new THREE.Mesh(wheelGeo, darkMat);
        w.position.set(sx, 0.08, sz);
        group.add(w);
        const leg = new THREE.Mesh(legGeo, frameMat);
        leg.position.set(sx, 0.34, sz);
        group.add(leg);
      }
      const rail = new THREE.Mesh(railGeo, frameMat);
      rail.position.set(sx * 1.15, 0.56, 0);
      group.add(rail);
      const sideRail = new THREE.Mesh(sideRailGeo, orangeMat);
      sideRail.position.set(sx * 1.24, 0.68, 0.04);
      group.add(sideRail);
    }
    for (const sz of [-0.95, 0.95]) {
      const bar = new THREE.Mesh(crossGeo, frameMat);
      bar.position.set(0, 0.56, sz);
      group.add(bar);
    }
    // Push handle at foot end (-Z) for paramedic hands
    const handleBar = new THREE.Mesh(crossGeo, orangeMat);
    handleBar.position.set(0, 0.88, -0.96);
    group.add(handleBar);
    for (const sx of [-0.26, 0.26]) {
      const post = new THREE.Mesh(legGeo, frameMat);
      post.scale.set(1, 0.58, 1);
      post.position.set(sx, 0.72, -0.95);
      group.add(post);
    }

    const mattress = new THREE.Mesh(mattressGeo, padMat);
    mattress.position.set(0, 0.6, 0);
    group.add(mattress);

    const pillow = new THREE.Mesh(pillowGeo, padMat);
    pillow.position.set(0, 0.69, 0.66);
    group.add(pillow);

    const strap = new THREE.Mesh(strapGeo, orangeMat);
    strap.position.set(0, 0.61, 0.05);
    group.add(strap);

    mount.position.set(0, 0.66, 0.02);
    group.add(mount);
    return { group, mount };
  }

  private spawnDeathCutsceneCrew(): void {
    const lowShader = this.isLowShaderMode();
    const castShadows = this.shouldCastShadows();

    this.findAmbulanceApproachPath(this.deathPickupPos.x, this.deathPickupPos.z);

    const amb = new Vehicle(
      9992,
      'ambulance',
      0xf8fafc,
      this.textures.contactShadow,
      this.isSoftwareGl,
      lowShader,
      castShadows,
    );
    amb.pos.copy(this.deathAmbStartPos);
    amb.yaw = this.deathAmbYaw;
    amb.root.position.copy(amb.pos);
    amb.root.rotation.y = amb.yaw;
    amb.setNightLightFactor(this.vehicleLightFactor);
    this.scene.add(amb.root);
    this.deathAmbulance = amb;

    const p1 = new HumanoidRig(
      {
        skinColor: 0xd99b76,
        shirtColor: 0xf8fafc,
        pantsColor: 0x0f172a,
        shoeColor: 0x111827,
        hairColor: 0x261c15,
        gender: 'male',
        hairStyle: 'short',
      },
      this.textures.contactShadow,
      castShadows,
    );
    const p2 = new HumanoidRig(
      {
        skinColor: 0x8d5524,
        shirtColor: 0xf8fafc,
        pantsColor: 0x0f172a,
        shoeColor: 0x111827,
        hairColor: 0x1a1412,
        gender: 'female',
        hairStyle: 'ponytail',
      },
      this.textures.contactShadow,
      castShadows,
    );
    p1.root.visible = false;
    p2.root.visible = false;
    this.scene.add(p1.root, p2.root);
    this.deathParamedic1 = p1;
    this.deathParamedic2 = p2;

    const stretcher = this.buildStretcherProp();
    stretcher.group.visible = false;
    this.scene.add(stretcher.group);
    this.deathStretcher = stretcher.group;
    this.deathStretcherMount = stretcher.mount;
  }

  private cleanupDeathCutscene(): void {
    this.deathCutsceneActive = false;
    this.introFadeOpacity = 0;

    if (this.playerRig.root.parent && this.playerRig.root.parent !== this.scene) {
      this.playerRig.root.parent.remove(this.playerRig.root);
      this.scene.add(this.playerRig.root);
    }
    if (this.deathAmbulance) {
      this.scene.remove(this.deathAmbulance.root);
      this.deathAmbulance.dispose();
      this.deathAmbulance = null;
    }
    if (this.deathParamedic1) {
      this.scene.remove(this.deathParamedic1.root);
      this.deathParamedic1.dispose();
      this.deathParamedic1 = null;
    }
    if (this.deathParamedic2) {
      this.scene.remove(this.deathParamedic2.root);
      this.deathParamedic2.dispose();
      this.deathParamedic2 = null;
    }
    if (this.deathStretcher) {
      this.deathStretcher.parent?.remove(this.deathStretcher);
      this.deathStretcher = null;
    }
    this.deathStretcherMount = null;
    for (const d of this.deathDisposables) d.dispose();
    this.deathDisposables = [];
    this.activeSpeeches.length = 0;
  }

  private finishDeathCutscene(): void {
    this.respawnPlayer();
  }

  private updateDeathCutscene(dt: number): void {
    this.wastedTimer += dt;
    this.deathStageElapsed += dt;
    const t = this.deathStageElapsed;
    const w = this.world.query;

    // Step active speech bubbles & anchor to paramedics
    for (let i = this.activeSpeeches.length - 1; i >= 0; i--) {
      const s = this.activeSpeeches[i];
      if (this.stepSpeechEntry(s)) {
        this.activeSpeeches.splice(i, 1);
      } else if (s.speakerId === -201 && this.deathParamedic1) {
        s.worldX = this.deathParamedic1.root.position.x;
        s.worldY = this.deathParamedic1.root.position.y + 1.88;
        s.worldZ = this.deathParamedic1.root.position.z;
      } else if (s.speakerId === -202 && this.deathParamedic2) {
        s.worldX = this.deathParamedic2.root.position.x;
        s.worldY = this.deathParamedic2.root.position.y + 1.88;
        s.worldZ = this.deathParamedic2.root.position.z;
      }
    }

    const desiredEye = this._v1;
    const desiredLook = this._v2;
    let ambSpeedNorm = 0;
    let ambThrottle = 0;
    let siren = 0;
    let ambActiveAudio = false;
    let inHospitalInterior = false;

    if (this.deathCutscenePhase === 'wasted_impact') {
      if (this.playerRig.ragdollActive) {
        this.playerRig.stepRagdoll(dt, w);
        this.playerPos.copy(this.playerRig.ragdollNodes[0].pos);
      }
      const focus = this.playerRig.ragdollActive
        ? this.playerRig.ragdollNodes[0].pos
        : this.playerPos;
      const orbit = this.playerYaw + 0.55 + t * 0.25;
      desiredLook.set(focus.x, focus.y + 0.3, focus.z);
      desiredEye.set(
        focus.x + Math.sin(orbit) * (4.2 + t * 0.8),
        focus.y + 2.1 + t * 0.45,
        focus.z + Math.cos(orbit) * (4.2 + t * 0.8),
      );
      if (t > 0.65 && !this.deathInsideHospital) {
        siren = 0.35;
      }
      if (t >= 1.5 && t <= 1.85 && this.deathInsideHospital) {
        this.introFadeOpacity = THREE.MathUtils.clamp((t - 1.5) / 0.35, 0, 1);
      }
      if (t >= 1.85) {
        if (this.playerRig.ragdollActive) {
          this.playerRig.stopRagdoll();
        }
        this.playerLocomotion = 'lying';
        this.playerPos.copy(this.deathPickupPos);
        this.playerRig.root.position.set(
          this.deathPickupPos.x,
          this.deathPickupPos.y + 0.05,
          this.deathPickupPos.z,
        );
        this.playerRig.root.rotation.set(0, this.playerYaw, 0);
        this.playerRig.updateAnimation('lying', 0.016, 0, this.elapsed, 0, this.deathPickupPos.y);

        this.spawnDeathCutsceneCrew();
        this.deathStageElapsed = 0;
        if (this.deathInsideHospital) {
          this.deathCutscenePhase = 'hospital_bed';
          this.introFadeOpacity = 1;
        } else {
          this.deathCutscenePhase = 'ambulance_arrive';
          this.introFadeOpacity = 0;
        }
      }
    } else if (this.deathCutscenePhase === 'ambulance_arrive') {
      const amb = this.deathAmbulance!;
      const p1 = this.deathParamedic1!;
      const p2 = this.deathParamedic2!;
      const stretcher = this.deathStretcher!;
      const fx = Math.sin(this.deathAmbYaw);
      const fz = Math.cos(this.deathAmbYaw);
      const rx = Math.cos(this.deathAmbYaw);
      const rz = -Math.sin(this.deathAmbYaw);

      const driveDur = 2.15;
      if (t <= driveDur) {
        const u = THREE.MathUtils.clamp(t / driveDur, 0, 1);
        const eased = 1 - Math.pow(1 - u, 3);
        const prevX = amb.pos.x;
        const prevZ = amb.pos.z;
        const nx = THREE.MathUtils.lerp(this.deathAmbStartPos.x, this.deathAmbStopPos.x, eased);
        const nz = THREE.MathUtils.lerp(this.deathAmbStartPos.z, this.deathAmbStopPos.z, eased);
        amb.pos.set(nx, w.getGroundHeight(nx, nz), nz);
        const stepDist = Math.hypot(nx - prevX, nz - prevZ);
        amb.syncCutsceneDrive(stepDist, dt);
        ambActiveAudio = true;
        ambSpeedNorm = THREE.MathUtils.clamp((1 - u) * 0.72, 0.06, 0.72);
        ambThrottle = u < 0.75 ? 0.55 : 0;
        siren = THREE.MathUtils.lerp(0.68, 0.2, u);
      } else {
        amb.syncCutsceneDrive(0, dt);
        ambActiveAudio = true;
        ambSpeedNorm = 0;
        siren = 0.14;
      }
      amb.setPoliceLights(true, this.elapsed);

      if (t >= 2.05) {
        if (!this.deathAmbRearOpenPlayed) {
          this.deathAmbRearOpenPlayed = true;
          amb.setRearDoorsAngle(1.68);
          this.audio.playCarDoorLatch();
        }
        const sub = THREE.MathUtils.clamp((t - 2.05) / 0.7, 0, 1);
        const stX = this.deathAmbStopPos.x - fx * THREE.MathUtils.lerp(2.3, 3.25, sub);
        const stZ = this.deathAmbStopPos.z - fz * THREE.MathUtils.lerp(2.3, 3.25, sub);
        const stY = w.getGroundHeight(stX, stZ);
        stretcher.visible = true;
        stretcher.position.set(stX, stY, stZ);
        stretcher.rotation.set(0, this.deathAmbYaw, 0);

        p1.root.visible = true;
        p1.root.position.set(stX - fx * 1.15, stY, stZ - fz * 1.15);
        p1.root.rotation.set(0, this.deathAmbYaw, 0);
        p1.updateAnimation('walk', dt, 2.2, this.elapsed, 0, stY, false, false, false, null, 'car', false, true);

        p2.root.visible = true;
        p2.root.position.set(stX + rx * 0.75, stY, stZ + rz * 0.75);
        p2.root.rotation.set(0, this.deathAmbYaw, 0);
        p2.updateAnimation('walk', dt, 2.2, this.elapsed + 0.3, 0, stY);
      }

      this.playerRig.updateAnimation('lying', dt, 0, this.elapsed, 0, this.deathPickupPos.y);

      desiredLook.set(
        THREE.MathUtils.lerp(this.deathPickupPos.x, amb.pos.x, 0.42),
        this.deathPickupPos.y + 0.85,
        THREE.MathUtils.lerp(this.deathPickupPos.z, amb.pos.z, 0.42),
      );
      desiredEye.set(
        this.deathPickupPos.x - rx * 5.8 + fx * 2.2,
        this.deathPickupPos.y + 2.85,
        this.deathPickupPos.z - rz * 5.8 + fz * 2.2,
      );

      if (t >= 2.75) {
        this.deathCutscenePhase = 'load_ambulance';
        this.deathStageElapsed = 0;
      }
    } else if (this.deathCutscenePhase === 'load_ambulance') {
      const amb = this.deathAmbulance!;
      const p1 = this.deathParamedic1!;
      const p2 = this.deathParamedic2!;
      const stretcher = this.deathStretcher!;
      const mount = this.deathStretcherMount!;
      const fx = Math.sin(this.deathAmbYaw);
      const fz = Math.cos(this.deathAmbYaw);
      const rx = Math.cos(this.deathAmbYaw);
      const rz = -Math.sin(this.deathAmbYaw);
      const stStartX = this.deathAmbStopPos.x - fx * 3.25;
      const stStartZ = this.deathAmbStopPos.z - fz * 3.25;
      const stSideX = this.deathPickupPos.x;
      const stSideZ = this.deathPickupPos.z;
      const strYaw = Math.atan2(fx, fz);

      amb.setPoliceLights(true, this.elapsed);
      ambActiveAudio = true;

      if (t < 1.05) {
        const u = THREE.MathUtils.clamp(t / 1.05, 0, 1);
        const sx = THREE.MathUtils.lerp(stStartX, stSideX, u);
        const sz = THREE.MathUtils.lerp(stStartZ, stSideZ, u);
        const sy = w.getGroundHeight(sx, sz);
        stretcher.position.set(sx, sy, sz);
        stretcher.rotation.set(0, this.deathAmbYaw, 0);

        p1.root.position.set(sx - fx * 1.15, sy, sz - fz * 1.15);
        p1.root.rotation.set(0, this.deathAmbYaw, 0);
        p1.updateAnimation('walk', dt, 2.4, this.elapsed, 0, sy, false, false, false, null, 'car', false, true);

        p2.root.position.set(sx + rx * 0.85, sy, sz + rz * 0.85);
        p2.root.rotation.set(0, Math.atan2(this.deathPickupPos.x - p2.root.position.x, this.deathPickupPos.z - p2.root.position.z), 0);
        p2.updateAnimation('walk', dt, 2.4, this.elapsed + 0.3, 0, sy);

        this.playerRig.updateAnimation('lying', dt, 0, this.elapsed, 0, this.deathPickupPos.y);
      } else if (t < 1.95) {
        const sy = w.getGroundHeight(stSideX, stSideZ);
        stretcher.position.set(stSideX, sy, stSideZ);
        stretcher.rotation.set(0, strYaw, 0);
        if (!this.deathSpokeLoad) {
          this.deathSpokeLoad = true;
          this.speakLine(
            -201,
            'Paramedic',
            'We got you — lifting onto the stretcher on three!',
            'calm',
            p1.root.position.x,
            p1.root.position.y + 1.88,
            p1.root.position.z,
            2.2,
            false,
            true,
            'male',
          );
        }
        const liftU = THREE.MathUtils.clamp((t - 1.1) / 0.65, 0, 1);
        if (liftU < 1) {
          this.playerRig.root.position.set(
            stSideX,
            THREE.MathUtils.lerp(sy + 0.05, sy + 0.66, liftU),
            stSideZ,
          );
          this.playerRig.root.rotation.set(0, this.deathAmbYaw + Math.PI, 0);
        } else if (this.playerRig.root.parent !== mount) {
          this.scene.remove(this.playerRig.root);
          mount.add(this.playerRig.root);
          this.playerRig.root.position.set(0, 0, 0);
          this.playerRig.root.rotation.set(0, Math.PI, 0);
        }
        this.playerRig.updateAnimation('lying', dt, 0, this.elapsed, 0, sy);
        p1.updateAnimation('idle', dt, 0, this.elapsed, 0, sy, this.activeSpeeches.length > 0, false, false, null, 'car', false, true);
        p2.updateAnimation('idle', dt, 0, this.elapsed + 0.3, 0, sy, false, false, false, null, 'car', false, true);
      } else if (t < 3.05) {
        const pushU = THREE.MathUtils.clamp((t - 1.95) / 0.85, 0, 1);
        if (pushU < 1) {
          const sx = THREE.MathUtils.lerp(stSideX, this.deathAmbStopPos.x - fx * 2.1, pushU);
          const sz = THREE.MathUtils.lerp(stSideZ, this.deathAmbStopPos.z - fz * 2.1, pushU);
          const sy = w.getGroundHeight(sx, sz);
          stretcher.position.set(sx, THREE.MathUtils.lerp(sy, this.deathAmbStopPos.y + 0.25, pushU), sz);
          stretcher.rotation.set(0, this.deathAmbYaw, 0);
          p1.root.position.set(sx - fx * 1.12, sy, sz - fz * 1.12);
          p1.root.rotation.set(0, this.deathAmbYaw, 0);
          p1.updateAnimation('walk', dt, 2.2, this.elapsed, 0, sy, false, false, false, null, 'car', false, true);
          p2.root.position.set(sx + rx * 0.9, sy, sz + rz * 0.9);
          p2.updateAnimation('walk', dt, 2.0, this.elapsed + 0.3, 0, sy);
        } else {
          if (stretcher.parent !== amb.patientSeat) {
            this.scene.remove(stretcher);
            amb.patientSeat.add(stretcher);
            stretcher.position.set(0, -0.44, 0);
            stretcher.rotation.set(0, 0, 0);
          }
          if (!this.deathAmbRearClosePlayed) {
            this.deathAmbRearClosePlayed = true;
            amb.setRearDoorsAngle(0);
            this.audio.playCarDoorLatch();
          }
          p2.root.visible = false;
          const sy = this.deathAmbStopPos.y;
          p1.root.position.set(this.deathAmbStopPos.x - fx * 3.3, sy, this.deathAmbStopPos.z - fz * 3.3);
          p1.updateAnimation('idle', dt, 0, this.elapsed, 0, sy);
        }
        this.playerRig.updateAnimation('lying', dt, 0, this.elapsed, 0, this.deathAmbStopPos.y);
      } else {
        p1.root.visible = false;
        p2.root.visible = false;
        const driveU = THREE.MathUtils.clamp((t - 3.05) / 1.05, 0, 1);
        const eased = driveU * driveU;
        const prevX = amb.pos.x;
        const prevZ = amb.pos.z;
        const nx = THREE.MathUtils.lerp(this.deathAmbStopPos.x, this.deathAmbExitPos.x, eased);
        const nz = THREE.MathUtils.lerp(this.deathAmbStopPos.z, this.deathAmbExitPos.z, eased);
        amb.pos.set(nx, w.getGroundHeight(nx, nz), nz);
        amb.syncCutsceneDrive(Math.hypot(nx - prevX, nz - prevZ), dt);
        ambSpeedNorm = THREE.MathUtils.clamp(driveU * 0.85, 0.1, 0.85);
        ambThrottle = 0.85;
        siren = 0.65;
        this.introFadeOpacity = THREE.MathUtils.clamp((t - 3.45) / 0.65, 0, 1);
      }

      amb.syncCutsceneDrive(0, dt);
      desiredLook.set(amb.pos.x - fx * 1.4, amb.pos.y + 1.15, amb.pos.z - fz * 1.4);
      desiredEye.set(
        amb.pos.x - fx * 6.2 - rx * 3.8,
        amb.pos.y + 2.55,
        amb.pos.z - fz * 6.2 - rz * 3.8,
      );
      this.playerPos.copy(amb.pos);

      if (t >= 4.1) {
        this.deathCutscenePhase = 'hospital_arrive';
        this.deathStageElapsed = 0;
        // Setup Ambulance arriving at San Palma General Hospital ER (30, 248.5) facing South (yaw=PI) so rear doors face +Z ER doorway
        amb.yaw = Math.PI;
        amb.pos.set(30, w.getGroundHeight(30, 224), 224);
        amb.root.position.copy(amb.pos);
        amb.root.rotation.y = Math.PI;
        amb.setRearDoorsAngle(0);
        if (stretcher.parent !== amb.patientSeat) {
          this.scene.remove(stretcher);
          amb.patientSeat.add(stretcher);
          stretcher.position.set(0, -0.44, 0);
          stretcher.rotation.set(0, 0, 0);
        }
        if (this.playerRig.root.parent !== mount) {
          this.playerRig.root.parent?.remove(this.playerRig.root);
          mount.add(this.playerRig.root);
          this.playerRig.root.position.set(0, 0, 0);
          this.playerRig.root.rotation.set(0, Math.PI, 0);
        }
      }
    } else if (this.deathCutscenePhase === 'hospital_arrive') {
      const amb = this.deathAmbulance!;
      const p1 = this.deathParamedic1!;
      const p2 = this.deathParamedic2!;
      const stretcher = this.deathStretcher!;
      ambActiveAudio = true;
      amb.setPoliceLights(true, this.elapsed);

      if (t < 0.55) {
        this.introFadeOpacity = THREE.MathUtils.clamp(1 - t / 0.55, 0, 1);
      } else if (t < 2.75) {
        this.introFadeOpacity = 0;
      } else {
        this.introFadeOpacity = THREE.MathUtils.clamp((t - 2.75) / 0.5, 0, 1);
      }

      if (t <= 1.75) {
        const u = THREE.MathUtils.clamp(t / 1.75, 0, 1);
        const eased = 1 - Math.pow(1 - u, 3);
        const prevZ = amb.pos.z;
        const nz = THREE.MathUtils.lerp(224, 248.5, eased);
        amb.pos.set(30, w.getGroundHeight(30, nz), nz);
        amb.syncCutsceneDrive(Math.abs(nz - prevZ), dt);
        ambSpeedNorm = (1 - u) * 0.7;
        siren = THREE.MathUtils.lerp(0.6, 0.1, u);
      } else {
        amb.pos.set(30, w.getGroundHeight(30, 248.5), 248.5);
        amb.syncCutsceneDrive(0, dt);
        if (!this.deathHospRearOpenPlayed) {
          this.deathHospRearOpenPlayed = true;
          amb.setRearDoorsAngle(1.68);
          this.audio.playCarDoorLatch();
        }
        const rollU = THREE.MathUtils.clamp((t - 1.85) / 1.35, 0, 1);
        if (stretcher.parent !== this.scene) {
          amb.patientSeat.remove(stretcher);
          this.scene.add(stretcher);
        }
        const sz = THREE.MathUtils.lerp(251.4, 258.5, rollU);
        const sy = w.getGroundHeight(30, sz);
        stretcher.visible = true;
        stretcher.position.set(30, sy, sz);
        stretcher.rotation.set(0, 0, 0);

        p1.root.visible = true;
        p1.root.position.set(30, sy, sz - 1.15);
        p1.root.rotation.set(0, 0, 0);
        p1.updateAnimation('walk', dt, 2.5, this.elapsed, 0, sy, false, false, false, null, 'car', false, true);

        p2.root.visible = true;
        p2.root.position.set(30.9, sy, sz + 0.6);
        p2.root.rotation.set(0, 0, 0);
        p2.updateAnimation('walk', dt, 2.5, this.elapsed + 0.3, 0, sy);
      }

      this.playerRig.updateAnimation('lying', dt, 0, this.elapsed, 0, amb.pos.y);
      this.playerPos.set(30, amb.pos.y, THREE.MathUtils.lerp(245, 254, Math.min(1, t / 2.6)));
      desiredLook.set(30, 1.4, 254);
      desiredEye.set(22.5, 3.6, 246.5);

      if (t >= 3.25) {
        this.deathCutscenePhase = 'hospital_bed';
        this.deathStageElapsed = 0;
        amb.root.visible = false;
      }
    } else if (this.deathCutscenePhase === 'hospital_bed') {
      inHospitalInterior = true;
      const p1 = this.deathParamedic1!;
      const p2 = this.deathParamedic2!;
      const stretcher = this.deathStretcher!;
      const mount = this.deathStretcherMount!;
      const floorY = 0.14;

      if (t < 0.55) {
        this.introFadeOpacity = THREE.MathUtils.clamp(1 - t / 0.55, 0, 1);
      } else if (t < 3.05) {
        this.introFadeOpacity = 0;
      } else {
        this.introFadeOpacity = THREE.MathUtils.clamp((t - 3.05) / 0.7, 0, 1);
      }

      // Position stretcher beside ER Patient Bay #2 (bedX = 37.8, bayZ = 270.7)
      stretcher.visible = true;
      if (stretcher.parent !== this.scene) {
        stretcher.parent?.remove(stretcher);
        this.scene.add(stretcher);
      }
      stretcher.position.set(35.6, floorY, 270.7);
      stretcher.rotation.set(0, Math.PI * 0.5, 0); // Head end (+Z) toward +X pillow

      p1.root.visible = true;
      p1.root.position.set(35.5, floorY, 269.45);
      p1.root.rotation.set(0, Math.atan2(37.8 - 35.5, 270.7 - 269.45), 0);
      p1.updateAnimation('idle', dt, 0, this.elapsed, 0, floorY);

      p2.root.visible = true;
      p2.root.position.set(36.3, floorY, 272.05);
      p2.root.rotation.set(0, Math.atan2(37.8 - 36.3, 270.7 - 272.05), 0);
      p2.updateAnimation('idle', dt, 0, this.elapsed + 0.3, 0, floorY, this.activeSpeeches.length > 0);

      // Transfer player smoothly from stretcher onto Hospital ER Bed #2 (head on pillow at +X = 38.95)
      const xferU = THREE.MathUtils.clamp((t - 0.55) / 0.85, 0, 1);
      if (this.playerRig.root.parent === mount) {
        mount.remove(this.playerRig.root);
        this.scene.add(this.playerRig.root);
      }
      this.playerRig.root.position.set(
        THREE.MathUtils.lerp(35.6, 37.65, xferU),
        THREE.MathUtils.lerp(floorY + 0.66, 0.85, xferU),
        270.7,
      );
      this.playerRig.root.rotation.set(0, -Math.PI * 0.5, 0);
      this.playerRig.updateAnimation('lying', dt, 0, this.elapsed, 0, 0.85);
      this.playerPos.copy(this.playerRig.root.position);

      if (t >= 1.05 && !this.deathSpokeHospital) {
        this.deathSpokeHospital = true;
        this.speakLine(
          -202,
          'ER Paramedic',
          'Vitals are steady — doctor cleared you for discharge.',
          'calm',
          p2.root.position.x,
          p2.root.position.y + 1.88,
          p2.root.position.z,
          2.3,
          false,
          true,
          'female',
        );
      }

      this.deathBeepTimer -= dt;
      if (this.deathBeepTimer <= 0) {
        this.deathBeepTimer = 0.92;
        this.audio.playHeartMonitorBeep();
      }

      desiredLook.set(37.5, 1.15, 270.7);
      desiredEye.set(32.5, 2.72, 267.3);

      if (t >= 3.75) {
        this.finishDeathCutscene();
        return;
      }
    }

    // Smooth camera tracking (snap immediately on cross-scene transitions)
    const camSnap =
      (this.deathCutscenePhase === 'hospital_arrive' || this.deathCutscenePhase === 'hospital_bed') &&
      t < 0.08;
    if (camSnap) {
      this.camPos.copy(desiredEye);
      this.camTarget.copy(desiredLook);
    } else {
      this.camPos.x = THREE.MathUtils.damp(this.camPos.x, desiredEye.x, 5.5, dt);
      this.camPos.y = THREE.MathUtils.damp(this.camPos.y, desiredEye.y, 5.5, dt);
      this.camPos.z = THREE.MathUtils.damp(this.camPos.z, desiredEye.z, 5.5, dt);
      this.camTarget.x = THREE.MathUtils.damp(this.camTarget.x, desiredLook.x, 6.5, dt);
      this.camTarget.y = THREE.MathUtils.damp(this.camTarget.y, desiredLook.y, 6.5, dt);
      this.camTarget.z = THREE.MathUtils.damp(this.camTarget.z, desiredLook.z, 6.5, dt);
    }
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);

    const atmo = this.atmosphere.update(
      dt,
      this.elapsed,
      this.camTarget,
      inHospitalInterior,
      this.scene,
      this.renderer,
      this.sunLight,
      this.hemiLight,
      this.rimLight,
      () => {},
      (strength) => this.audio.playThunder(strength),
    );
    this.lastAtmo = atmo;
    this.vehicleLightFactor = atmo.vehicleLightFactor;
    if (this.deathAmbulance) {
      this.deathAmbulance.setNightLightFactor(this.vehicleLightFactor);
    }
    this.world.updateWater(this.elapsed);
    this.world.updateAtmosphere(atmo.nightFactor, atmo.wetness, atmo.waterColor);
    this.particles.update(dt);
    this.audio.updateContinuous(
      ambActiveAudio,
      ambSpeedNorm,
      ambThrottle,
      false,
      siren,
      this.elapsed,
      'none',
      'ambulance',
    );
    this.audio.updateWeather(atmo.rainIntensity, inHospitalInterior);
    this.sunLight.target.position.copy(this.camTarget);
    this.sunLight.target.updateMatrixWorld();
    this.updateInteriorLightsVisibility(this.camTarget.x, this.camTarget.z);

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= Math.max(0.05, this.hudEmitInterval)) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private updatePedestrians(dt: number): void {
    const w = this.world.query;
    const missionActive = this.isAnyMissionActive();
    if (missionActive && this.pedestrians.some((p) => p.isRobber)) {
      this.clearActiveRobbers();
    }
    const cwActive = this.isCorruptionWorseActive();
    const isRaining =
      this.lastAtmo?.weather === 'rain' || this.lastAtmo?.weather === 'storm';
    const pedCullDist =
      this.qualityTier === 'low' ? 88 : this.qualityTier === 'medium' ? 125 : 190;
    const pedCullSq = pedCullDist * pedCullDist;

    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];
      if (cwActive && !p.isCorruptedAttacker) {
        p.rig.setUmbrella(false, p.id);
        p.rig.root.visible = false;
        p.rig.ragdollGroup.visible = false;
        continue;
      }

      if (p.hitCooldown > 0) p.hitCooldown -= dt;
      if (p.talkCooldown > 0) p.talkCooldown -= dt;
      if (p.talkPauseTimer > 0) p.talkPauseTimer -= dt;
      if ((p.loudNoiseCooldown ?? 0) > 0) p.loudNoiseCooldown = (p.loudNoiseCooldown ?? 0) - dt;
      if ((p.startleTimer ?? 0) > 0) p.startleTimer = Math.max(0, (p.startleTimer ?? 0) - dt);
      if ((p.angryAtPlayerTimer ?? 0) > 0) {
        p.angryAtPlayerTimer = Math.max(0, (p.angryAtPlayerTimer ?? 0) - dt);
      }
      if (
        this.elapsed >= p.isActivelySpeakingUntil &&
        p.convoPartnerId === null &&
        (p.angryAtPlayerTimer ?? 0) <= 0
      ) {
        p.talkEmotion = 'calm';
      }

      if (p.weaponAttachment) {
        p.weaponAttachment.update(dt);
      }
      if (p.fireCooldown !== undefined && p.fireCooldown > 0) {
        p.fireCooldown -= dt;
      }

      const pDx = p.pos.x - this.playerPos.x;
      const pDz = p.pos.z - this.playerPos.z;
      const pDistSq = pDx * pDx + pDz * pDz;
      const farAmbientPed =
        pDistSq > pedCullSq &&
        !p.isPolice &&
        !p.isRobber &&
        !p.isCorruptedAttacker &&
        !p.hostileMode &&
        p.alive &&
        p.state !== 'ragdoll' &&
        p.state !== 'getUp' &&
        p.convoPartnerId === null &&
        p.panicTimer <= 0 &&
        (p.heartShotTimer ?? 0) <= 0;

      const useUmbrella = Boolean(
        isRaining &&
          p.hasUmbrella &&
          p.alive &&
          p.state !== 'ragdoll' &&
          p.state !== 'getUp' &&
          !p.isPolice &&
          !p.isRobber &&
          !p.isCorruptedAttacker &&
          !p.hostileMode &&
          !p.stationary &&
          p.panicTimer <= 0 &&
          (p.startleTimer ?? 0) <= 0 &&
          !this.isPointIndoors(p.pos.x, p.pos.z, p.pos.y),
      );
      p.rig.setUmbrella(useUmbrella, p.id);
      p.rig.setTalkEmotion(p.talkEmotion ?? 'calm');
      p.rig.ragdollGroup.visible = p.state === 'ragdoll';

      if (farAmbientPed) {
        p.rig.root.visible = false;
        if (((i + this.frameCounter) & 3) !== 0) {
          continue;
        }
      } else if (p.stationary && pDistSq > 55 * 55 && p.panicTimer <= 0 && p.alive && p.state !== 'ragdoll') {
        p.rig.root.visible = false;
        continue;
      } else {
        p.rig.root.visible = true;
      }

      const stepDt = farAmbientPed ? dt * 4 : dt;

      if (p.state === 'ragdoll') {
        if (!p.alive) {
          if (!p.deadRagdollFrozen) {
            const { waterHit } = p.rig.stepRagdoll(dt, w);
            p.pos.copy(p.rig.ragdollNodes[0].pos);
            if (waterHit) this.particles.spawnSplash(p.pos, 0.9);
            if (p.rig.ragdollSettleTime > 0.35 || p.rig.ragdollTotalTime > 2.4) {
              p.deadRagdollFrozen = true;
            }
          }
          if (p.corpseDisposeTimer !== undefined) {
            p.corpseDisposeTimer -= dt;
            if (p.corpseDisposeTimer <= 0) {
              if (p.weaponAttachment) {
                p.rig.weaponMount.remove(p.weaponAttachment.root);
                p.weaponAttachment.dispose();
              }
              this.scene.remove(p.rig.root);
              this.scene.remove(p.rig.ragdollGroup);
              p.rig.dispose();
              this.pedestrians.splice(i, 1);
              i--;
              continue;
            }
          }
          p.respawnTimer = (p.respawnTimer ?? 22) - dt;
          if (p.respawnTimer <= 0 && p.isPolice) {
            const dFromPlayer = Math.hypot(p.pos.x - this.playerPos.x, p.pos.z - this.playerPos.z);
            if (dFromPlayer > 30) {
              p.alive = true;
              p.deadRagdollFrozen = false;
              p.hp = p.maxHp;
              p.rig.stopRagdoll();
              const angle = Math.random() * Math.PI * 2;
              const rx = THREE.MathUtils.clamp(
                this.playerPos.x + Math.cos(angle) * 58,
                w.beachLineX + 18,
                w.worldMaxX - 12,
              );
              const rz = THREE.MathUtils.clamp(
                this.playerPos.z + Math.sin(angle) * 58,
                w.worldMinZ + 12,
                w.worldMaxZ - 12,
              );
              p.pos.set(rx, w.getGroundHeight(rx, rz), rz);
              p.state = 'walk';
              p.rig.root.position.copy(p.pos);
            }
          }
          continue;
        }

        const { speed, waterHit } = p.rig.stepRagdoll(dt, w);
        p.pos.copy(p.rig.ragdollNodes[0].pos);
        if (waterHit) this.particles.spawnSplash(p.pos, 0.9);

        if (
          (p.rig.ragdollSettleTime > 1.1 || p.rig.ragdollTotalTime > 4.2) &&
          speed < 1.8
        ) {
          const recovered = p.rig.stopRagdoll();
          const gh = w.getGroundHeight(recovered.x, recovered.z);
          p.pos.set(recovered.x, gh, recovered.z);
          p.state = 'getUp';
          p.getUpTimer = 0.45;
          if (p.talkCooldown <= 0) {
            this.speakFromPedestrian(
              p,
              p.isPolice ? 'police' : 'recover',
              p.isPolice ? 'police' : 'angry',
              false,
              Boolean(p.isPolice),
            );
          }
        }
        continue;
      }

      // Heart-Shot Agony State: clutches chest in pain & bleeds continuously until death
      if (p.alive && (p.heartShotTimer ?? 0) > 0) {
        p.heartShotTimer = (p.heartShotTimer ?? 0) - dt;
        p.bloodDripTimer = (p.bloodDripTimer ?? 0) - dt;
        p.hp = Math.max(0, p.hp - 36 * dt);
        const stumbleSpeed = 0.42;
        const bx = p.pos.x - Math.sin(p.yaw) * stumbleSpeed * dt;
        const bz = p.pos.z - Math.cos(p.yaw) * stumbleSpeed * dt;
        if (w.getWaterDepth(bx, bz) <= 0.35 && Math.abs(bx) <= 205 && Math.abs(bz) <= 205) {
          p.pos.x = bx;
          p.pos.z = bz;
        }
        this.resolveCircleBuildings(p.pos, 0.38);
        const gh = w.getGroundHeight(p.pos.x, p.pos.z);
        p.pos.y = gh;
        if ((p.bloodDripTimer ?? 0) <= 0) {
          p.bloodDripTimer = 0.18;
          this.particles.spawnBlood(
            this._v1.set(
              p.pos.x + Math.sin(p.yaw) * 0.12,
              p.pos.y + 1.24,
              p.pos.z + Math.cos(p.yaw) * 0.12,
            ),
            this._v2.set(Math.sin(p.yaw) * 0.5, 0.15, Math.cos(p.yaw) * 0.5),
            0.75,
          );
        }
        p.rig.root.position.copy(p.pos);
        p.rig.root.rotation.y = p.yaw;
        p.rig.updateAnimation(
          'idle',
          dt,
          0,
          this.elapsed + p.id,
          0,
          gh,
          true,
          false,
          true,
        );
        if ((p.heartShotTimer ?? 0) <= 0 || p.hp <= 0) {
          p.heartShotTimer = 0;
          p.hp = 0;
          p.alive = false;
          p.deadRagdollFrozen = false;
          p.respawnTimer = 22;
          p.isActivelySpeakingUntil = 0;
          p.state = 'ragdoll';
          p.rig.startRagdoll(
            this._v1.set(-Math.sin(p.yaw) * 1.1, 0.4, -Math.cos(p.yaw) * 1.1),
            this._v2.set(2.4, 0.5, -1.6),
          );
        }
        continue;
      }

      if (p.state === 'getUp') {
        p.getUpTimer -= dt;
        p.rig.root.position.copy(p.pos);
        p.rig.root.rotation.y = p.yaw;
        p.rig.updateAnimation(
          'getUp',
          dt,
          0,
          this.elapsed + p.id,
          0,
          p.pos.y,
          this.elapsed < p.isActivelySpeakingUntil,
        );
        if (p.getUpTimer <= 0) {
          p.state = 'run';
          p.panicTimer = 6;
        }
        continue;
      }

      // Walking SPPD Police Officer AI: patrols calmly until crime/wanted, then sprints & shoots!
      if (p.isPolice && p.alive) {
        const dxToPlayer = this.playerPos.x - p.pos.x;
        const dzToPlayer = this.playerPos.z - p.pos.z;
        const distToPlayer = Math.hypot(dxToPlayer, dzToPlayer);

        // Aiming a firearm directly at a nearby officer triggers a crime response
        if (
          this.wantedLevel === 0 &&
          !this.wasted &&
          this.isAdsActive() &&
          distToPlayer < 16
        ) {
          const aimDx = Math.sin(this.camYaw);
          const aimDz = Math.cos(this.camYaw);
          const dot =
            ((-dxToPlayer / Math.max(0.1, distToPlayer)) * aimDx +
              (-dzToPlayer / Math.max(0.1, distToPlayer)) * aimDz);
          if (dot > 0.85) {
            this.addWanted(1);
            this.speakFromPedestrian(p, 'police', 'police', true, true);
          }
        }

        const desiredGun: WeaponId = this.wantedLevel >= 3 ? 'rifle' : 'pistol';
        if (p.equippedGun !== desiredGun && p.weaponAttachment) {
          p.equippedGun = desiredGun;
          p.weaponAttachment.setEquipped(desiredGun);
        }
        const gunHold = WEAPON_SPECS[p.equippedGun ?? 'pistol'].holdMode;

        if (this.wantedLevel > 0 && !this.wasted && distToPlayer < 82) {
          p.talkPauseTimer = 0;
          if (p.convoPartnerId !== null) {
            this.clearPedConversation(p.id);
          }
          p.targetYaw = Math.atan2(dxToPlayer, dzToPlayer);
          p.yaw = dampAngle(p.yaw, p.targetYaw, 11, dt);

          const copSpeed = distToPlayer > 14 ? 5.9 : distToPlayer > 8.5 ? 2.5 : 0;
          const cfx = Math.sin(p.yaw);
          const cfz = Math.cos(p.yaw);
          if (copSpeed > 0.1) {
            const nx = p.pos.x + cfx * copSpeed * dt;
            const nz = p.pos.z + cfz * copSpeed * dt;
            if (w.getWaterDepth(nx, nz) <= 0.35 && Math.abs(nx) <= 205 && Math.abs(nz) <= 205) {
              p.pos.x = nx;
              p.pos.z = nz;
            }
          }
          this.resolveCircleBuildings(p.pos, 0.38);
          const gh = w.getGroundHeight(p.pos.x, p.pos.z);
          p.pos.y = gh;
          p.state = copSpeed > 4.5 ? 'run' : copSpeed > 0.5 ? 'walk' : 'idle';

          const targetY = this.playerVehicle
            ? this.playerVehicle.pos.y + 0.95
            : this.playerPos.y + 1.25;
          const aimPitch = THREE.MathUtils.clamp(
            -Math.atan2(targetY - (p.pos.y + 1.4), Math.max(1, distToPlayer)),
            -0.48,
            0.48,
          );
          const aimingNow = distToPlayer < 46;
          p.rig.setWeaponPose(gunHold, aimingNow, aimPitch, false, 0);

          if (p.talkCooldown <= 0 && distToPlayer < 26) {
            this.speakFromPedestrian(p, 'police', 'police', false, true);
          }

          p.rig.root.position.copy(p.pos);
          p.rig.root.rotation.y = p.yaw;
          p.rig.updateAnimation(
            p.state,
            dt,
            copSpeed,
            this.elapsed + p.id,
            0,
            gh,
            this.elapsed < p.isActivelySpeakingUntil,
          );

          if (aimingNow && (p.fireCooldown ?? 0) <= 0) {
            const gunType: 'pistol' | 'rifle' =
              p.equippedGun === 'rifle' ? 'rifle' : 'pistol';
            p.fireCooldown =
              (gunType === 'rifle' ? 0.34 : Math.max(0.5, 1.05 - this.wantedLevel * 0.1)) +
              Math.random() * 0.35;
            p.rig.triggerRecoil(gunType === 'rifle' ? 0.2 : 0.26);
            p.rig.root.updateMatrixWorld(true);
            if (p.weaponAttachment) {
              p.weaponAttachment.triggerMuzzleFlash(0.95);
              p.weaponAttachment.getMuzzleWorldPos(this._muzzlePos);
            } else {
              this._muzzlePos.set(p.pos.x + cfx * 0.6, p.pos.y + 1.4, p.pos.z + cfz * 0.6);
            }
            this._v2.set(this.playerPos.x, targetY, this.playerPos.z);
            this.firePoliceShot(
              this._muzzlePos,
              this._v2,
              gunType,
              gunType === 'rifle' ? 0.068 : 0.085,
              gunType === 'rifle' ? 9 : 8,
            );
          }
          continue;
        }

        // Calm walking patrol when no active wanted pursuit
        p.rig.setWeaponPose(gunHold, false, 0, false, 0);
      }

      // Corrupted Attackers & Drug Dealers AI ("corruption starts..." & "corruption becomes worse")
      if (p.isCorruptedAttacker && p.alive) {
        let targetX = this.playerPos.x;
        let targetY = this.playerVehicle
          ? this.playerVehicle.pos.y + 0.95
          : this.playerPos.y + 1.25;
        let targetZ = this.playerPos.z;
        let distToTarget = Math.hypot(targetX - p.pos.x, targetZ - p.pos.z);

        if (
          this.corruptionPhase === 'ambush_fight' &&
          p.corruptionStage === 'ambush'
        ) {
          const dMarc = Math.hypot(
            this.protagonistStates.marc.pos.x - p.pos.x,
            this.protagonistStates.marc.pos.z - p.pos.z,
          );
          const dZach = Math.hypot(
            this.protagonistStates.zach.pos.x - p.pos.x,
            this.protagonistStates.zach.pos.z - p.pos.z,
          );
          if (dMarc < distToTarget) {
            distToTarget = dMarc;
            targetX = this.protagonistStates.marc.pos.x;
            targetY = this.protagonistStates.marc.pos.y + 1.2;
            targetZ = this.protagonistStates.marc.pos.z;
          }
          if (dZach < distToTarget) {
            distToTarget = dZach;
            targetX = this.protagonistStates.zach.pos.x;
            targetY = this.protagonistStates.zach.pos.y + 1.2;
            targetZ = this.protagonistStates.zach.pos.z;
          }
        } else if (
          (this.corruptionWorsePhase === 'building_fight' &&
            p.corruptionStage === 'ground_worse') ||
          (this.fullCorruptPhase === 'building_fight' &&
            p.corruptionStage === 'fc_ground')
        ) {
          // Drug dealers & corrupted shoot all 3 protagonists inside/near Apex Financial Tower!
          const dMiggy = Math.hypot(
            this.protagonistStates.miggy.pos.x - p.pos.x,
            this.protagonistStates.miggy.pos.z - p.pos.z,
          );
          const dZach = Math.hypot(
            this.protagonistStates.zach.pos.x - p.pos.x,
            this.protagonistStates.zach.pos.z - p.pos.z,
          );
          if (dMiggy < distToTarget) {
            distToTarget = dMiggy;
            targetX = this.protagonistStates.miggy.pos.x;
            targetY = this.protagonistStates.miggy.pos.y + 1.15;
            targetZ = this.protagonistStates.miggy.pos.z;
          }
          if (dZach < distToTarget) {
            distToTarget = dZach;
            targetX = this.protagonistStates.zach.pos.x;
            targetY = this.protagonistStates.zach.pos.y + 1.15;
            targetZ = this.protagonistStates.zach.pos.z;
          }
        }

        const isWorseGround =
          p.corruptionStage === 'ground_worse' || p.corruptionStage === 'fc_ground';
        const isWorseAir =
          p.corruptionStage === 'air_worse' || p.corruptionStage === 'fc_air';
        const isFcHelipad = p.corruptionStage === 'fc_helipad';
        const engaged =
          p.corruptionStage === 'ambush' ||
          isWorseGround ||
          isWorseAir ||
          isFcHelipad ||
          distToTarget < 52;
        const gunHold = WEAPON_SPECS[p.equippedGun ?? 'smg'].holdMode;

        if (engaged && !this.wasted) {
          p.targetYaw = Math.atan2(targetX - p.pos.x, targetZ - p.pos.z);
          p.yaw = dampAngle(p.yaw, p.targetYaw, 10, dt);
          const atkSpeed = isFcHelipad
            ? distToTarget > 14.0
              ? 2.2
              : 0
            : isWorseGround
              ? distToTarget > 19.5
                ? 4.6
                : distToTarget > 12.5
                  ? 2.1
                  : 0
              : isWorseAir
                ? p.id % 2 === 0
                  ? 3.2
                  : 0
                : p.corruptionStage === 'ambush'
                  ? distToTarget > 13.5
                    ? 4.4
                    : distToTarget > 10.5
                      ? 1.8
                      : 0
                  : distToTarget > 16
                    ? 4.4
                    : distToTarget > 9
                      ? 2.0
                      : 0;
          const afx = Math.sin(p.yaw);
          const afz = Math.cos(p.yaw);
          if (atkSpeed > 0.1) {
            let nx = p.pos.x + afx * atkSpeed * dt;
            let nz = p.pos.z + afz * atkSpeed * dt;
            if (isFcHelipad) {
              nx = THREE.MathUtils.clamp(nx, 83.4, 96.5);
              nz = THREE.MathUtils.clamp(nz, -43.0, -17.0);
            } else if (isWorseAir) {
              // Patrol street/avenue back and forth in front of circling gunship
              const strafe = p.yaw + Math.sin(this.elapsed * 0.9 + p.id) * 0.9;
              nx = p.pos.x + Math.sin(strafe) * atkSpeed * dt;
              nz = p.pos.z + Math.cos(strafe) * atkSpeed * dt;
            } else if (isWorseGround && nx > 72.4) {
              // Hold the plaza/doorway killzone outside Apex Financial entrance so bullets shoot straight inside cleanly
              nx = 72.4;
            }
            if (p.corruptionStage === 'ambush') {
              // Keep ambush corrupted attackers on the right (+Z) side of the car shield
              nz = Math.max(nz, -189.0);
            }
            if (w.getWaterDepth(nx, nz) <= 0.35 && Math.abs(nx) <= 215 && Math.abs(nz) <= 235) {
              p.pos.x = nx;
              p.pos.z = nz;
            }
          }
          this.resolveCircleBuildings(p.pos, 0.38);
          const gh = isFcHelipad
            ? this.getWalkableSurfaceY(p.pos.x, p.pos.z, p.pos.y)
            : w.getGroundHeight(p.pos.x, p.pos.z);
          p.pos.y = gh;
          p.state = atkSpeed > 3.6 ? 'run' : atkSpeed > 0.4 ? 'walk' : 'idle';
          const aimPitch = THREE.MathUtils.clamp(
            -Math.atan2(targetY - (p.pos.y + 1.4), Math.max(1, distToTarget)),
            -0.95,
            0.48,
          );
          const aimingNow = distToTarget < (isWorseAir || isFcHelipad ? 68 : 42);
          if (p.weaponAttachment) {
            p.weaponAttachment.root.visible = true;
          }
          p.rig.setWeaponPose(gunHold, aimingNow, aimPitch, false, 0);
          p.rig.root.position.copy(p.pos);
          p.rig.root.rotation.y = p.yaw;
          p.rig.updateAnimation(p.state, dt, atkSpeed, this.elapsed + p.id, 0, gh, false);

          if (aimingNow && (p.fireCooldown ?? 0) <= 0) {
            const gunType: 'pistol' | 'rifle' =
              p.equippedGun === 'rifle' ? 'rifle' : 'pistol';
            p.fireCooldown = isFcHelipad
              ? 0.8 + Math.random() * 0.7
              : isWorseAir
                ? 0.72 + Math.random() * 0.78
                : isWorseGround
                  ? 0.75 + Math.random() * 0.65
                  : 0.65 + Math.random() * 0.55;
            p.rig.triggerRecoil(0.2);
            p.rig.root.updateMatrixWorld(true);
            if (p.weaponAttachment) {
              p.weaponAttachment.triggerMuzzleFlash(0.85);
              p.weaponAttachment.getMuzzleWorldPos(this._muzzlePos);
            } else {
              this._muzzlePos.set(p.pos.x + afx * 0.6, p.pos.y + 1.4, p.pos.z + afz * 0.6);
            }
            if (p.corruptionStage === 'fc_ground') {
              // Aim directly at chosen target (so pillars physically block shots aimed at Miggy & Zach!)
              this._v2.set(targetX, targetY, targetZ);
            } else {
              const shootTargetY =
                isWorseAir || isFcHelipad
                  ? this.playerPos.y + 0.5
                  : this.playerVehicle
                    ? this.playerVehicle.pos.y + 0.95
                    : this.crouched
                      ? this.playerPos.y + 0.72
                      : this.playerPos.y + 1.25;
              this._v2.set(this.playerPos.x, shootTargetY, this.playerPos.z);
            }
            this.firePoliceShot(
              this._muzzlePos,
              this._v2,
              gunType,
              isWorseAir || isFcHelipad ? 0.16 : isWorseGround ? 0.13 : 0.115,
              4,
            );
          }
        } else {
          // Patrol pacing in place while waiting to be found across San Palma Bay
          if (p.wanderTimer <= 0) {
            p.wanderTimer = 2.5 + Math.random() * 3.0;
            p.targetYaw += (Math.random() - 0.5) * 2.4;
          }
          p.yaw = dampAngle(p.yaw, p.targetYaw, 6, dt);
          const gh = w.getGroundHeight(p.pos.x, p.pos.z);
          p.pos.y = gh;
          p.state = 'idle';
          if (p.weaponAttachment) p.weaponAttachment.root.visible = true;
          p.rig.setWeaponPose(gunHold, false, 0, false, 0);
          p.rig.root.position.copy(p.pos);
          p.rig.root.rotation.y = p.yaw;
          p.rig.updateAnimation('idle', dt, 0, this.elapsed + p.id, 0, gh, false);
        }
        continue;
      }

      // Hostile Civilian NPC AI (after talking shit: fistfight/knockout attempt OR draws a gun & shoots!)
      if (p.hostileMode && p.alive) {
        p.hostileTimer = (p.hostileTimer ?? 0) - dt;
        const dxToPlayer = this.playerPos.x - p.pos.x;
        const dzToPlayer = this.playerPos.z - p.pos.z;
        const distToPlayer = Math.hypot(dxToPlayer, dzToPlayer);
        const maxChaseDist = p.hostileMode === 'gun' ? 52 : 36;

        if (
          this.wasted ||
          this.deathCutsceneActive ||
          (p.hostileTimer ?? 0) <= 0 ||
          distToPlayer > maxChaseDist
        ) {
          p.hostileMode = undefined;
          p.hostileTimer = 0;
          p.punchHitDelay = 0;
          p.angryAtPlayerTimer = 0;
          if (p.weaponAttachment) p.weaponAttachment.root.visible = false;
          p.rig.setWeaponPose('none', false, 0, false, 0);
        } else if (p.hostileMode === 'gun') {
          p.talkPauseTimer = 0;
          p.panicTimer = 0;
          if (p.convoPartnerId !== null) {
            this.clearPedConversation(p.id);
          }
          p.targetYaw = Math.atan2(dxToPlayer, dzToPlayer);
          p.yaw = dampAngle(p.yaw, p.targetYaw, 11, dt);

          const gunSpeed = distToPlayer > 16 ? 4.9 : distToPlayer > 8.5 ? 2.3 : 0;
          const gfx = Math.sin(p.yaw);
          const gfz = Math.cos(p.yaw);
          if (gunSpeed > 0.1) {
            const nx = p.pos.x + gfx * gunSpeed * dt;
            const nz = p.pos.z + gfz * gunSpeed * dt;
            if (w.getWaterDepth(nx, nz) <= 0.35 && Math.abs(nx) <= 205 && Math.abs(nz) <= 205) {
              p.pos.x = nx;
              p.pos.z = nz;
            }
          }
          this.resolveCircleBuildings(p.pos, 0.38);
          const gh = w.getGroundHeight(p.pos.x, p.pos.z);
          p.pos.y = gh;
          p.state = gunSpeed > 4.0 ? 'run' : gunSpeed > 0.4 ? 'walk' : 'idle';

          if (p.weaponAttachment) p.weaponAttachment.root.visible = true;
          const targetY = this.playerVehicle
            ? this.playerVehicle.pos.y + 0.95
            : this.crouched
              ? this.playerPos.y + 0.72
              : this.playerPos.y + 1.25;
          const aimPitch = THREE.MathUtils.clamp(
            -Math.atan2(targetY - (p.pos.y + 1.4), Math.max(1, distToPlayer)),
            -0.48,
            0.48,
          );
          const aimingNow = distToPlayer < 42;
          p.rig.setWeaponPose('oneHand', aimingNow, aimPitch, false, 0);
          p.rig.root.position.copy(p.pos);
          p.rig.root.rotation.y = p.yaw;
          p.rig.updateAnimation(
            p.state,
            dt,
            gunSpeed,
            this.elapsed + p.id,
            0,
            gh,
            this.elapsed < p.isActivelySpeakingUntil,
          );

          if (aimingNow && (p.fireCooldown ?? 0) <= 0) {
            p.fireCooldown = 0.65 + Math.random() * 0.45;
            p.rig.triggerRecoil(0.25);
            p.rig.root.updateMatrixWorld(true);
            if (p.weaponAttachment) {
              p.weaponAttachment.triggerMuzzleFlash(0.95);
              p.weaponAttachment.getMuzzleWorldPos(this._muzzlePos);
            } else {
              this._muzzlePos.set(p.pos.x + gfx * 0.6, p.pos.y + 1.4, p.pos.z + gfz * 0.6);
            }
            this._v2.set(this.playerPos.x, targetY, this.playerPos.z);
            this.firePoliceShot(this._muzzlePos, this._v2, 'pistol', 0.095, 9);
          }
          continue;
        } else {
          // Hostile Fistfight AI: sprints up & throws punches trying to knock the player out
          p.talkPauseTimer = 0;
          p.panicTimer = 0;
          if (p.convoPartnerId !== null) {
            this.clearPedConversation(p.id);
          }
          p.targetYaw = Math.atan2(dxToPlayer, dzToPlayer);
          p.yaw = dampAngle(p.yaw, p.targetYaw, 11, dt);

          const playerKnockedDown =
            this.playerLocomotion === 'ragdoll' || this.playerLocomotion === 'getUp';
          const stopDist = playerKnockedDown ? 2.1 : 1.45;
          const meleeSpeed =
            distToPlayer > 2.4 ? 5.25 : distToPlayer > stopDist ? 3.15 : 0;
          const mfx = Math.sin(p.yaw);
          const mfz = Math.cos(p.yaw);
          if (meleeSpeed > 0.1) {
            const nx = p.pos.x + mfx * meleeSpeed * dt;
            const nz = p.pos.z + mfz * meleeSpeed * dt;
            if (w.getWaterDepth(nx, nz) <= 0.35 && Math.abs(nx) <= 205 && Math.abs(nz) <= 205) {
              p.pos.x = nx;
              p.pos.z = nz;
            }
          }
          this.resolveCircleBuildings(p.pos, 0.38);
          const gh = w.getGroundHeight(p.pos.x, p.pos.z);
          p.pos.y = gh;
          p.state = meleeSpeed > 4.0 ? 'run' : meleeSpeed > 0.4 ? 'walk' : 'idle';
          p.rig.setWeaponPose('none', false, 0, false, 0);

          if ((p.attackCooldown ?? 0) > 0) {
            p.attackCooldown = Math.max(0, (p.attackCooldown ?? 0) - dt);
          }

          if (
            !this.playerVehicle &&
            !this.playerAircraft &&
            !playerKnockedDown &&
            distToPlayer <= 2.15 &&
            Math.abs(this.playerPos.y - p.pos.y) < 1.9 &&
            (p.attackCooldown ?? 0) <= 0 &&
            (p.punchHitDelay ?? 0) <= 0
          ) {
            p.rig.triggerPunch();
            this.audio.playPunchSwing();
            p.attackCooldown = 0.88 + Math.random() * 0.32;
            p.punchHitDelay = 0.12;
          }

          if ((p.punchHitDelay ?? 0) > 0) {
            p.punchHitDelay = (p.punchHitDelay ?? 0) - dt;
            if ((p.punchHitDelay ?? 0) <= 0) {
              p.punchHitDelay = 0;
              const hitDx = this.playerPos.x - p.pos.x;
              const hitDz = this.playerPos.z - p.pos.z;
              const hitDist = Math.hypot(hitDx, hitDz);
              if (
                !this.wasted &&
                !this.playerVehicle &&
                !this.playerAircraft &&
                this.playerLocomotion !== 'ragdoll' &&
                hitDist <= 2.45 &&
                Math.abs(this.playerPos.y - p.pos.y) < 2.0
              ) {
                const invD = hitDist > 0.01 ? 1 / hitDist : 1;
                const pushX = hitDx * invD;
                const pushZ = hitDz * invD;
                this.audio.playPunchHit();
                this.particles.spawnSpark(
                  this._v1.set(
                    this.playerPos.x,
                    this.playerPos.y + (this.crouched ? 0.9 : 1.35),
                    this.playerPos.z,
                  ),
                  this._v2.set(pushX * 2.4, 2.0, pushZ * 2.4),
                );
                this.playerVel.x += pushX * 3.8;
                this.playerVel.z += pushZ * 3.8;
                const punchDmg = 16 + Math.floor(Math.random() * 7);
                this.damagePlayer(punchDmg);
                if (
                  !this.wasted &&
                  (Math.random() < 0.28 || this.health <= 28)
                ) {
                  this.crouched = false;
                  this.playerRig.startRagdoll(
                    new THREE.Vector3(pushX * 5.2, 2.6, pushZ * 5.2),
                    new THREE.Vector3((Math.random() - 0.5) * 6, 2.2, (Math.random() - 0.5) * 6),
                  );
                  this.playerLocomotion = 'ragdoll';
                }
              }
            }
          }

          p.rig.root.position.copy(p.pos);
          p.rig.root.rotation.y = p.yaw;
          p.rig.updateAnimation(
            p.state,
            dt,
            meleeSpeed,
            this.elapsed + p.id,
            0,
            gh,
            this.elapsed < p.isActivelySpeakingUntil,
          );
          continue;
        }
      }

      if (p.panicTimer > 0) p.panicTimer -= dt;
      p.wanderTimer -= dt;

      // Avoid fast incoming cars (civilians)
      if (!p.isPolice && p.panicTimer <= 0 && this.playerVehicle && this.playerVehicle.getSpeed() > 12) {
        const distToCar = p.pos.distanceTo(this.playerVehicle.pos);
        if (distToCar < 12) {
          p.panicTimer = 4.5;
          p.talkPauseTimer = 0;
          p.targetYaw = Math.atan2(
            p.pos.x - this.playerVehicle.pos.x,
            p.pos.z - this.playerVehicle.pos.z,
          );
          if (p.talkCooldown <= 0) {
            this.speakFromPedestrian(p, 'panic', 'panicked', false);
          }
        }
      }

      if (p.panicTimer > 0 && p.convoPartnerId !== null) {
        this.clearPedConversation(p.id);
      }

      // Pause, walk up to conversation partner, and turn toward them or player
      if (p.talkPauseTimer > 0 && p.panicTimer <= 0) {
        let lookX = this.playerPos.x;
        let lookZ = this.playerPos.z;
        let walkToPartnerSpeed = 0;
        if (p.convoPartnerId !== null) {
          const partner = this.pedestrians.find((other) => other.id === p.convoPartnerId);
          if (partner && partner.state !== 'ragdoll' && partner.panicTimer <= 0) {
            lookX = partner.pos.x;
            lookZ = partner.pos.z;
            const pairDist = Math.hypot(lookX - p.pos.x, lookZ - p.pos.z);
            if (pairDist > 1.55 && pairDist < 6.5) {
              walkToPartnerSpeed = p.speed * 0.92;
            }
          } else {
            this.clearPedConversation(p.id);
          }
        }
        p.targetYaw = Math.atan2(lookX - p.pos.x, lookZ - p.pos.z);
        p.yaw = dampAngle(p.yaw, p.targetYaw, 8, dt);
        if (walkToPartnerSpeed > 0.1) {
          const nx = p.pos.x + Math.sin(p.yaw) * walkToPartnerSpeed * dt;
          const nz = p.pos.z + Math.cos(p.yaw) * walkToPartnerSpeed * dt;
          if (w.getWaterDepth(nx, nz) <= 0.35 && Math.abs(nx) <= 205 && Math.abs(nz) <= 205) {
            p.pos.x = nx;
            p.pos.z = nz;
          }
          this.resolveCircleBuildings(p.pos, 0.36);
        }
        const gh = w.getGroundHeight(p.pos.x, p.pos.z);
        p.pos.y = gh;
        p.state = walkToPartnerSpeed > 0.1 ? 'walk' : 'idle';
        p.rig.root.position.copy(p.pos);
        p.rig.root.rotation.y = p.yaw;
        const activelyTalking = this.elapsed < p.isActivelySpeakingUntil;
        p.rig.updateAnimation(
          p.state,
          dt,
          walkToPartnerSpeed,
          this.elapsed + p.id,
          0,
          gh,
          activelyTalking,
        );
        continue;
      }

      // Secret Store Robber AI: keeps it 100% hidden outside, then puts on mask, draws gun, threatens cashier & steals!
      if (p.isRobber && p.alive) {
        const zone = this.world.query.interiors.find((z) => z.id === p.robberTargetZoneId);
        const cashier = this.pedestrians.find((c) => c.id === p.robberCashierId);
        if (zone) {
          const outPt = this.getStoreOutsidePoint(zone);
          const inStore =
            p.pos.x >= zone.minX + 1.0 &&
            p.pos.x <= zone.maxX - 1.0 &&
            p.pos.z >= zone.minZ + 1.0 &&
            p.pos.z <= zone.maxZ - 1.0;

          if (p.robberPhase === 'approaching') {
            // Keep disguise & weapon hidden outside!
            if (p.robberMaskMesh) p.robberMaskMesh.visible = false;
            if (p.robberBagMesh) p.robberBagMesh.visible = false;
            if (p.weaponAttachment) p.weaponAttachment.root.visible = false;
            p.rig.setWeaponPose('none', false, 0, false, 0);

            if (p.talkPauseTimer > 0) {
              p.yaw = dampAngle(
                p.yaw,
                Math.atan2(this.playerPos.x - p.pos.x, this.playerPos.z - p.pos.z),
                8,
                dt,
              );
              const gh = w.getGroundHeight(p.pos.x, p.pos.z);
              p.pos.y = gh;
              p.state = 'idle';
              p.rig.root.position.copy(p.pos);
              p.rig.root.rotation.y = p.yaw;
              p.rig.updateAnimation(
                'idle',
                dt,
                0,
                this.elapsed + p.id,
                0,
                gh,
                this.elapsed < p.isActivelySpeakingUntil,
              );
              continue;
            }

            const stepTargetX =
              p.robberWayStep === 0
                ? outPt.x
                : zone.doorX + (zone.doorX - outPt.x) * 0.75;
            const stepTargetZ =
              p.robberWayStep === 0
                ? outPt.z
                : zone.doorZ + (zone.doorZ - outPt.z) * 0.75;
            const dx = stepTargetX - p.pos.x;
            const dz = stepTargetZ - p.pos.z;
            const dStep = Math.hypot(dx, dz);
            if (p.robberWayStep === 0 && dStep < 1.6) {
              p.robberWayStep = 1;
            }
            p.targetYaw = Math.atan2(dx, dz);
            p.yaw = dampAngle(p.yaw, p.targetYaw, 8, dt);
            const rSpeed = p.speed;
            p.pos.x += Math.sin(p.yaw) * rSpeed * dt;
            p.pos.z += Math.cos(p.yaw) * rSpeed * dt;
            this.resolveCircleBuildings(p.pos, 0.36);
            const gh = w.getGroundHeight(p.pos.x, p.pos.z);
            p.pos.y = gh;
            p.state = 'walk';
            p.rig.root.position.copy(p.pos);
            p.rig.root.rotation.y = p.yaw;
            p.rig.updateAnimation(
              'walk',
              dt,
              rSpeed,
              this.elapsed + p.id,
              0,
              gh,
              this.elapsed < p.isActivelySpeakingUntil,
            );

            // Moment they step inside the store -> 20% chance to rob, 80% normal customer!
            if (inStore) {
              const willRob = Math.random() < 0.2;
              if (willRob) {
                p.robberPhase = 'threatening';
                p.robberPhaseTimer = 5.4;
                if (p.robberMaskMesh) p.robberMaskMesh.visible = true;
                if (p.weaponAttachment) p.weaponAttachment.root.visible = true;
                this.speakFromPedestrian(p, 'robber_threat', 'angry', true, false);
                if (cashier && cashier.alive && cashier.state !== 'ragdoll') {
                  cashier.panicTimer = 11;
                  this.speakFromPedestrian(cashier, 'cashier_fear', 'panicked', true, false);
                }
                this.latestRobberyEvent = {
                  id: `rob-${this.robberySeq++}`,
                  storeName: zone.name,
                  robberName: getNpcSpeakerName(p.id, false, p.gender),
                  phase: 'started',
                  time: this.lastAtmo?.timeString ?? '10:15 AM',
                };
                if (p.pos.distanceTo(this.playerPos) < 42) {
                  this.showToast(`Robbery in progress at ${zone.name}!`);
                }
              } else {
                p.robberPhase = 'browsing';
                p.robberPhaseTimer = 5.5 + Math.random() * 4;
                if (p.pos.distanceTo(this.playerPos) < 16) {
                  this.speakFromPedestrian(p, 'chat', 'calm', false, false);
                }
              }
            }
            continue;
          }

          if (p.robberPhase === 'browsing') {
            p.robberPhaseTimer = (p.robberPhaseTimer ?? 4) - dt;
            if (p.robberMaskMesh) p.robberMaskMesh.visible = false;
            if (p.robberBagMesh) p.robberBagMesh.visible = false;
            if (p.weaponAttachment) p.weaponAttachment.root.visible = false;
            p.rig.setWeaponPose('none', false, 0, false, 0);

            const cx = cashier ? cashier.pos.x : zone.doorX;
            const cz = cashier ? cashier.pos.z : zone.doorZ;
            const toDoorX = zone.doorX - cx;
            const toDoorZ = zone.doorZ - cz;
            const dLen = Math.hypot(toDoorX, toDoorZ) || 1;
            const standX = cx + (toDoorX / dLen) * 2.5;
            const standZ = cz + (toDoorZ / dLen) * 2.5;
            const dxStand = standX - p.pos.x;
            const dzStand = standZ - p.pos.z;
            const distStand = Math.hypot(dxStand, dzStand);
            let rSpeed = 0;
            if (distStand > 0.6) {
              rSpeed = 1.65;
              p.targetYaw = Math.atan2(dxStand, dzStand);
              p.pos.x += Math.sin(p.targetYaw) * rSpeed * dt;
              p.pos.z += Math.cos(p.targetYaw) * rSpeed * dt;
              this.resolveCircleBuildings(p.pos, 0.36);
            } else {
              p.targetYaw = Math.atan2(cx - p.pos.x, cz - p.pos.z);
            }
            p.yaw = dampAngle(p.yaw, p.targetYaw, 8, dt);
            const gh = w.getGroundHeight(p.pos.x, p.pos.z);
            p.pos.y = gh;
            p.state = rSpeed > 0.2 ? 'walk' : 'idle';
            p.rig.root.position.copy(p.pos);
            p.rig.root.rotation.y = p.yaw;
            p.rig.updateAnimation(
              p.state,
              dt,
              rSpeed,
              this.elapsed + p.id,
              0,
              gh,
              this.elapsed < p.isActivelySpeakingUntil,
            );
            if ((p.robberPhaseTimer ?? 0) <= 0) {
              p.robberPhase = 'leaving';
              p.robberPhaseTimer = 14;
              p.robberWayStep = 0;
            }
            continue;
          }

          if (p.robberPhase === 'leaving') {
            p.robberPhaseTimer = (p.robberPhaseTimer ?? 10) - dt;
            if (p.robberMaskMesh) p.robberMaskMesh.visible = false;
            if (p.robberBagMesh) p.robberBagMesh.visible = false;
            if (p.weaponAttachment) p.weaponAttachment.root.visible = false;
            p.rig.setWeaponPose('none', false, 0, false, 0);

            if (p.robberWayStep === 0) {
              const dx = outPt.x - p.pos.x;
              const dz = outPt.z - p.pos.z;
              p.targetYaw = Math.atan2(dx, dz);
              if (Math.hypot(dx, dz) < 1.8) {
                p.robberWayStep = 1;
                p.targetYaw = Math.atan2(outPt.x - zone.doorX, outPt.z - zone.doorZ) + 0.4;
              }
            }
            p.yaw = dampAngle(p.yaw, p.targetYaw, 8, dt);
            const leaveSpeed = p.speed;
            const nx = p.pos.x + Math.sin(p.yaw) * leaveSpeed * dt;
            const nz = p.pos.z + Math.cos(p.yaw) * leaveSpeed * dt;
            if (w.getWaterDepth(nx, nz) > 0.35 || Math.abs(nx) > 205 || Math.abs(nz) > 205) {
              p.targetYaw += Math.PI * 0.85;
            } else {
              p.pos.x = nx;
              p.pos.z = nz;
            }
            this.resolveCircleBuildings(p.pos, 0.36);
            const gh = w.getGroundHeight(p.pos.x, p.pos.z);
            p.pos.y = gh;
            p.state = 'walk';
            p.rig.root.position.copy(p.pos);
            p.rig.root.rotation.y = p.yaw;
            p.rig.updateAnimation(
              'walk',
              dt,
              leaveSpeed,
              this.elapsed + p.id,
              0,
              gh,
              this.elapsed < p.isActivelySpeakingUntil,
            );
            const distPlayer = Math.hypot(this.playerPos.x - p.pos.x, this.playerPos.z - p.pos.z);
            if ((p.robberPhaseTimer ?? 0) <= 0 && distPlayer > 28) {
              p.alive = false;
              this.scene.remove(p.rig.root);
              this.scene.remove(p.rig.ragdollGroup);
              p.weaponAttachment?.dispose();
              p.rig.dispose();
              this.pedestrians.splice(i, 1);
            }
            continue;
          }

          if (p.robberPhase === 'threatening' || p.robberPhase === 'grabbing') {
            p.robberPhaseTimer = (p.robberPhaseTimer ?? 3) - dt;
            if (p.robberMaskMesh) p.robberMaskMesh.visible = true;
            if (p.weaponAttachment) p.weaponAttachment.root.visible = true;
            if (p.robberPhase === 'grabbing' && p.robberBagMesh) {
              p.robberBagMesh.visible = true;
            }

            const cx = cashier ? cashier.pos.x : zone.doorX;
            const cz = cashier ? cashier.pos.z : zone.doorZ;
            const toDoorX = zone.doorX - cx;
            const toDoorZ = zone.doorZ - cz;
            const dLen = Math.hypot(toDoorX, toDoorZ) || 1;
            const standX = cx + (toDoorX / dLen) * 2.25;
            const standZ = cz + (toDoorZ / dLen) * 2.25;
            const dxStand = standX - p.pos.x;
            const dzStand = standZ - p.pos.z;
            const distStand = Math.hypot(dxStand, dzStand);

            const dxPlayer = this.playerPos.x - p.pos.x;
            const dzPlayer = this.playerPos.z - p.pos.z;
            const distPlayer = Math.hypot(dxPlayer, dzPlayer);
            const playerThreatening =
              !this.wasted &&
              distPlayer < 13 &&
              (this.isAdsActive() || this.aimHoldTimer > 0 || p.hp < p.maxHp);

            let rSpeed = 0;
            if (distStand > 0.55) {
              rSpeed = 3.2;
              p.targetYaw = Math.atan2(dxStand, dzStand);
              p.pos.x += Math.sin(p.targetYaw) * rSpeed * dt;
              p.pos.z += Math.cos(p.targetYaw) * rSpeed * dt;
              this.resolveCircleBuildings(p.pos, 0.36);
            } else if (playerThreatening) {
              p.targetYaw = Math.atan2(dxPlayer, dzPlayer);
            } else {
              p.targetYaw = Math.atan2(cx - p.pos.x, cz - p.pos.z);
            }
            p.yaw = dampAngle(p.yaw, p.targetYaw, 10, dt);
            const gh = w.getGroundHeight(p.pos.x, p.pos.z);
            p.pos.y = gh;
            p.state = rSpeed > 0.2 ? 'walk' : 'idle';
            p.rig.setWeaponPose('oneHand', true, 0, false, 0);
            p.rig.root.position.copy(p.pos);
            p.rig.root.rotation.y = p.yaw;
            p.rig.updateAnimation(
              p.state,
              dt,
              rSpeed,
              this.elapsed + p.id,
              0,
              gh,
              this.elapsed < p.isActivelySpeakingUntil,
            );

            if (cashier && cashier.alive && cashier.state !== 'ragdoll') {
              cashier.panicTimer = Math.max(cashier.panicTimer, 4.5);
              if (cashier.talkCooldown <= 0 && distPlayer < 26) {
                this.speakFromPedestrian(cashier, 'cashier_fear', 'panicked', false, false);
              }
            }

            if (p.talkCooldown <= 0 && distPlayer < 24) {
              this.speakFromPedestrian(
                p,
                p.robberPhase === 'grabbing' ? 'robber_grab' : 'robber_threat',
                'angry',
                false,
                false,
              );
            }

            // Robber shoots at player if confronted closely with a weapon or damaged
            if (playerThreatening && (p.fireCooldown ?? 0) <= 0) {
              p.fireCooldown = 0.85 + Math.random() * 0.4;
              p.rig.triggerRecoil(0.24);
              p.rig.root.updateMatrixWorld(true);
              if (p.weaponAttachment) {
                p.weaponAttachment.triggerMuzzleFlash(0.9);
                p.weaponAttachment.getMuzzleWorldPos(this._muzzlePos);
              } else {
                this._muzzlePos.set(p.pos.x, p.pos.y + 1.4, p.pos.z);
              }
              this._v2.set(this.playerPos.x, this.playerPos.y + 1.25, this.playerPos.z);
              this.firePoliceShot(this._muzzlePos, this._v2, 'pistol', 0.095, 7);
            }

            if ((p.robberPhaseTimer ?? 0) <= 0) {
              if (p.robberPhase === 'threatening') {
                p.robberPhase = 'grabbing';
                p.robberPhaseTimer = 3.0;
                if (p.robberBagMesh) p.robberBagMesh.visible = true;
                this.speakFromPedestrian(p, 'robber_grab', 'angry', true, false);
              } else {
                p.robberPhase = 'fleeing';
                p.robberPhaseTimer = 14;
                p.robberWayStep = 0;
                this.speakFromPedestrian(p, 'robber_flee', 'angry', true, false);
              }
            }
            continue;
          }

          if (p.robberPhase === 'fleeing') {
            p.robberPhaseTimer = (p.robberPhaseTimer ?? 10) - dt;
            if (p.robberMaskMesh) p.robberMaskMesh.visible = true;
            if (p.robberBagMesh) p.robberBagMesh.visible = true;
            if (p.weaponAttachment) p.weaponAttachment.root.visible = true;

            if (p.robberWayStep === 0) {
              const dx = outPt.x - p.pos.x;
              const dz = outPt.z - p.pos.z;
              p.targetYaw = Math.atan2(dx, dz);
              if (Math.hypot(dx, dz) < 1.8) {
                p.robberWayStep = 1;
                p.targetYaw = Math.atan2(outPt.x - zone.doorX, outPt.z - zone.doorZ);
              }
            }

            p.yaw = dampAngle(p.yaw, p.targetYaw, 10, dt);
            const fleeSpeed = 5.6;
            const nx = p.pos.x + Math.sin(p.yaw) * fleeSpeed * dt;
            const nz = p.pos.z + Math.cos(p.yaw) * fleeSpeed * dt;
            if (w.getWaterDepth(nx, nz) > 0.35 || Math.abs(nx) > 205 || Math.abs(nz) > 205) {
              p.targetYaw += Math.PI * 0.85;
            } else {
              p.pos.x = nx;
              p.pos.z = nz;
            }
            this.resolveCircleBuildings(p.pos, 0.36);
            const gh = w.getGroundHeight(p.pos.x, p.pos.z);
            p.pos.y = gh;
            p.state = 'run';
            p.rig.setWeaponPose('oneHand', false, 0, false, 0);
            p.rig.root.position.copy(p.pos);
            p.rig.root.rotation.y = p.yaw;
            p.rig.updateAnimation(
              'run',
              dt,
              fleeSpeed,
              this.elapsed + p.id,
              0,
              gh,
              this.elapsed < p.isActivelySpeakingUntil,
            );

            const distPlayer = Math.hypot(this.playerPos.x - p.pos.x, this.playerPos.z - p.pos.z);
            if ((p.robberPhaseTimer ?? 0) <= 0 && distPlayer > 34) {
              p.alive = false;
              this.scene.remove(p.rig.root);
              this.scene.remove(p.rig.ragdollGroup);
              p.weaponAttachment?.dispose();
              p.rig.dispose();
              this.pedestrians.splice(i, 1);
              this.latestRobberyEvent = {
                id: `rob-${this.robberySeq++}`,
                storeName: zone.name,
                robberName: getNpcSpeakerName(p.id, false, p.gender),
                phase: 'escaped',
                time: this.lastAtmo?.timeString ?? '10:15 AM',
              };
            }
            continue;
          }
        }
      }

      if ((p.lemonadeCooldown ?? 0) > 0) {
        p.lemonadeCooldown = Math.max(0, (p.lemonadeCooldown ?? 0) - stepDt);
      }

      // Stationary interior staff hold their post calmly (or raise hands if threatened during a robbery!)
      if (p.stationary) {
        const dPlayer = Math.hypot(
          this.playerPos.x - p.pos.x,
          this.playerPos.z - p.pos.z,
        );
        if (p.panicTimer <= 0 && dPlayer < 5.5) {
          p.targetYaw = Math.atan2(
            this.playerPos.x - p.pos.x,
            this.playerPos.z - p.pos.z,
          );
        }
        p.yaw = dampAngle(p.yaw, p.targetYaw, 6, dt);
        const gh = w.getGroundHeight(p.pos.x, p.pos.z);
        p.pos.y = gh;
        p.state = 'idle';
        p.rig.root.position.copy(p.pos);
        p.rig.root.rotation.y = p.yaw;
        const activelyTalking = this.elapsed < p.isActivelySpeakingUntil;
        p.rig.updateAnimation(
          'idle',
          dt,
          0,
          this.elapsed + p.id,
          0,
          gh,
          activelyTalking,
          p.panicTimer > 0,
        );
        continue;
      }

      // Attracted lemonade buyers walk toward Kirsney's scooter & complete purchases!
      if (p.lemonadeState === 'attracted') {
        const sc = this.kirsScooter;
        if (
          !sc ||
          sc.waterlogged ||
          this.kirsScooterMissionPhase !== 'active' ||
          this.playerVehicle !== sc ||
          p.panicTimer > 0
        ) {
          p.lemonadeState = 'none';
          p.lemonadeTimer = 0;
        } else {
          p.lemonadeTimer = (p.lemonadeTimer ?? 0) - stepDt;
          const dxS = sc.pos.x - p.pos.x;
          const dzS = sc.pos.z - p.pos.z;
          const distS = Math.hypot(dxS, dzS);
          if ((p.lemonadeTimer ?? 0) <= 0 || distS > 28) {
            p.lemonadeState = 'none';
            p.lemonadeCooldown = 16;
          } else if (distS < 3.25 && sc.getSpeed() < 9.0) {
            p.lemonadeState = 'none';
            p.lemonadeTimer = 0;
            p.lemonadeCooldown = 45;
            p.talkPauseTimer = 2.6;
            p.targetYaw = Math.atan2(dxS, dzS);
            p.yaw = dampAngle(p.yaw, p.targetYaw, 10, stepDt);
            this.kirsLemonadesSold += 1;
            this.audio.playCheckpointChime(false);
            const buyerThanks = [
              'Mmm, refreshing! Thanks!',
              'Best lemonade in San Palma! Here is $5!',
              'Ice cold! Thanks for rolling by!',
              'Awesome lemonade stand on wheels!',
            ];
            const reply = buyerThanks[this.kirsLemonadesSold % buyerThanks.length];
            const buyerName = getNpcSpeakerName(p.id, false, p.gender);
            p.isActivelySpeakingUntil = this.elapsed + 2.4;
            this.speakLine(
              p.id,
              buyerName,
              reply,
              'calm',
              p.pos.x,
              p.pos.y + 2.08,
              p.pos.z,
              2.6,
              true,
              true,
              p.gender,
            );
            this.showToast(
              `Sold Lemonade #${this.kirsLemonadesSold}! Come back to Kirsney anytime for $100`,
            );
            this.emitHud();
            p.rig.root.position.copy(p.pos);
            p.rig.root.rotation.y = p.yaw;
            p.rig.updateAnimation('idle', stepDt, 0, this.elapsed + p.id, 0, p.pos.y, true);
            continue;
          } else {
            p.targetYaw = Math.atan2(dxS, dzS);
            p.yaw = dampAngle(p.yaw, p.targetYaw, 8, stepDt);
            const attractSpeed = 3.55;
            const nx = p.pos.x + Math.sin(p.yaw) * attractSpeed * stepDt;
            const nz = p.pos.z + Math.cos(p.yaw) * attractSpeed * stepDt;
            if (w.getWaterDepth(nx, nz) <= 0.35) {
              p.pos.x = nx;
              p.pos.z = nz;
            }
            this.resolveCircleBuildings(p.pos, 0.38);
            const gh = w.getGroundHeight(p.pos.x, p.pos.z);
            p.pos.y = gh;
            p.state = 'walk';
            p.rig.root.position.copy(p.pos);
            p.rig.root.rotation.y = p.yaw;
            p.rig.updateAnimation(
              'walk',
              stepDt,
              attractSpeed,
              this.elapsed + p.id,
              0,
              gh,
              this.elapsed < p.isActivelySpeakingUntil,
            );
            continue;
          }
        }
      }

      if (p.wanderTimer <= 0) {
        p.wanderTimer = 3 + Math.random() * 4;
        p.targetYaw += (Math.random() - 0.5) * 1.6;
      }

      p.yaw = dampAngle(p.yaw, p.targetYaw, 6, stepDt);
      const rainHurry = isRaining && !p.hasUmbrella && !p.isPolice ? 1.32 : 1.0;
      const moveSpeed = p.panicTimer > 0 && !p.isPolice ? 5.6 : p.speed * rainHurry;
      const fx = Math.sin(p.yaw);
      const fz = Math.cos(p.yaw);

      const nextX = p.pos.x + fx * moveSpeed * stepDt;
      const nextZ = p.pos.z + fz * moveSpeed * stepDt;

      // Turn away from deep water or world edges
      if (w.getWaterDepth(nextX, nextZ) > 0.35 || Math.abs(nextX) > 205 || Math.abs(nextZ) > 205) {
        p.targetYaw += Math.PI * 0.85;
      } else {
        // Keep calm sidewalk walkers from drifting down the middle of asphalt highways
        if (
          !p.isPolice &&
          !p.isRobber &&
          p.panicTimer <= 0 &&
          !farAmbientPed &&
          this.isPointOnAsphaltRoad(nextX, nextZ) &&
          !this.isPointOnAsphaltRoad(p.pos.x, p.pos.z)
        ) {
          p.targetYaw += (p.id % 2 === 0 ? 1 : -1) * 1.35;
        } else {
          p.pos.x = nextX;
          p.pos.z = nextZ;
        }
      }

      if (!farAmbientPed) {
        this.resolveCircleBuildings(p.pos, 0.38);
        const gh = w.getGroundHeight(p.pos.x, p.pos.z);
        p.pos.y = gh;
        p.state = p.panicTimer > 0 && !p.isPolice ? 'run' : 'walk';

        p.rig.root.position.copy(p.pos);
        p.rig.root.rotation.y = p.yaw;
        p.rig.updateAnimation(
          p.state,
          stepDt,
          moveSpeed,
          this.elapsed + p.id,
          0,
          gh,
          this.elapsed < p.isActivelySpeakingUntil,
        );
      }
    }

    // Periodically send a store visitor (20% chance to rob once inside) if fewer than 3 are active (disabled during missions)
    if (!missionActive) {
      this.robberSpawnTimer -= dt;
      if (this.robberSpawnTimer <= 0) {
        this.robberSpawnTimer = 18;
        const activeRobbers = this.pedestrians.filter((p) => p.isRobber && p.alive).length;
        if (activeRobbers < 3) {
          this.spawnSecretRobber();
        }
      }
    } else {
      this.robberSpawnTimer = 18;
    }
  }

  private handleRobberStopped(ped: Pedestrian): void {
    if (ped.robberRewarded) return;
    ped.robberRewarded = true;
    this.cash += 450;
    const zone = this.world.query.interiors.find((z) => z.id === ped.robberTargetZoneId);
    const storeName = zone ? zone.name : 'the store';
    this.showToast(`Stopped Store Robber at ${storeName}! +$450 Bounty`);
    const cashier = this.pedestrians.find((c) => c.id === ped.robberCashierId);
    if (cashier && cashier.alive && cashier.state !== 'ragdoll') {
      cashier.panicTimer = 0;
      this.speakFromPedestrian(cashier, 'hero_praise', 'calm', true, false);
    }
    this.latestRobberyEvent = {
      id: `rob-${this.robberySeq++}`,
      storeName,
      robberName: getNpcSpeakerName(ped.id, false, ped.gender),
      phase: 'stopped',
      time: this.lastAtmo?.timeString ?? '10:15 AM',
    };
  }

  private updateNpcSpeech(dt: number): void {
    // 0. Validate active Talk Choice menu & deliver delayed NPC replies after player finishes speaking
    if (this.talkChoicePedId !== null || this.talkChoiceCrewId !== null) {
      this.talkChoiceTimeout -= dt;
      let valid =
        this.talkChoiceTimeout > 0 &&
        !this.wasted &&
        !this.phoneOpen &&
        !this.playerVehicle &&
        !this.playerAircraft &&
        this.playerLocomotion !== 'ragdoll';
      if (valid && this.talkChoiceCrewId) {
        const st = this.protagonistStates[this.talkChoiceCrewId];
        if (!st || st.vehicle || st.aircraft) {
          valid = false;
        } else {
          const d = Math.hypot(st.pos.x - this.playerPos.x, st.pos.z - this.playerPos.z);
          if (d > 6.2) valid = false;
        }
      } else if (valid && this.talkChoicePedId !== null) {
        const ped = this.pedestrians.find((p) => p.id === this.talkChoicePedId);
        if (!ped || !ped.alive || ped.state === 'ragdoll') {
          valid = false;
        } else {
          const d = Math.hypot(ped.pos.x - this.playerPos.x, ped.pos.z - this.playerPos.z);
          if (d > 6.2) valid = false;
        }
      }
      if (!valid) {
        this.closeTalkChoice(false);
      }
    }

    if (this.pendingNpcReply) {
      const reply = this.pendingNpcReply;
      const readyByTime = this.elapsed >= reply.triggerAt;
      const voiceClear = !this.audio.isSpeakingVoice() || this.elapsed >= reply.maxWaitAt;
      if (readyByTime && voiceClear) {
        this.pendingNpcReply = null;
        if (reply.crewId) {
          const st = this.protagonistStates[reply.crewId];
          if (st) {
            st.yaw = Math.atan2(this.playerPos.x - st.pos.x, this.playerPos.z - st.pos.z);
            this.speakProtagonist(
              reply.crewId,
              pickProtagonistLine(
                reply.crewId,
                reply.mode === 'good' ? 'talkLines' : 'shitTalkLines',
              ),
              true,
              2.6,
              reply.mode === 'shit' ? 'angry' : 'gangster',
            );
          }
        } else if (reply.pedId !== undefined) {
          const ped = this.pedestrians.find((p) => p.id === reply.pedId);
          if (ped && ped.alive && ped.state !== 'ragdoll') {
            ped.targetYaw = Math.atan2(this.playerPos.x - ped.pos.x, this.playerPos.z - ped.pos.z);
            ped.talkPauseTimer = 3.2;
            if (ped.isRobber && ped.robberPhase === 'approaching') {
              this.speakFromPedestrian(ped, 'robber_secret', 'calm', true, false);
            } else if (ped.isRobber && this.isActiveRobberPhase(ped.robberPhase)) {
              this.speakFromPedestrian(ped, 'robber_flee', 'angry', true, false);
            } else if (reply.mode === 'good') {
              ped.angryAtPlayerTimer = 0;
              ped.panicTimer = 0;
              ped.talkEmotion = 'calm';
              const cat: NpcDialogueCategory = ped.isPolice
                ? 'greet'
                : Math.random() < 0.72
                  ? 'good_reply'
                  : 'greet';
              this.speakFromPedestrian(ped, cat, 'calm', true, Boolean(ped.isPolice));
            } else {
              ped.talkEmotion = 'angry';
              if (ped.isPolice) {
                if ((ped.angryAtPlayerTimer ?? 0) > 0) {
                  ped.angryAtPlayerTimer = 20;
                  this.addWanted(1);
                  this.speakFromPedestrian(ped, 'police', 'police', true, true);
                } else {
                  ped.angryAtPlayerTimer = 18;
                  this.speakFromPedestrian(ped, 'police_insult_warn', 'angry', true, true);
                }
              } else if (!ped.stationary && !this.isAnyMissionActive()) {
                const roll = Math.random();
                if (roll < 0.4) {
                  // Stays verbal only (argues angrily without attacking)
                  ped.angryAtPlayerTimer = 18;
                  ped.talkPauseTimer = 3.6;
                  this.speakFromPedestrian(ped, 'insult_angry', 'angry', true, false);
                } else if (roll < 0.82) {
                  // Snaps and chases player throwing punches to knock them out
                  ped.hostileMode = 'punch';
                  ped.hostileTimer = 28;
                  ped.attackCooldown = 0.28;
                  ped.punchHitDelay = 0;
                  ped.angryAtPlayerTimer = 28;
                  ped.talkPauseTimer = 0;
                  ped.panicTimer = 0;
                  this.speakFromPedestrian(ped, 'fight_threat', 'angry', true, false);
                } else {
                  // Pulls out a concealed pistol and starts shooting at the player
                  if (!ped.weaponAttachment) {
                    const gunAttach = new WeaponRigAttachment();
                    gunAttach.setEquipped('pistol');
                    ped.rig.weaponMount.add(gunAttach.root);
                    ped.weaponAttachment = gunAttach;
                  } else {
                    ped.weaponAttachment.setEquipped('pistol');
                  }
                  ped.weaponAttachment.root.visible = true;
                  ped.equippedGun = 'pistol';
                  ped.hostileMode = 'gun';
                  ped.hostileTimer = 32;
                  ped.fireCooldown = 0.65;
                  ped.angryAtPlayerTimer = 32;
                  ped.talkPauseTimer = 0;
                  ped.panicTimer = 0;
                  this.speakFromPedestrian(ped, 'gun_draw', 'angry', true, false);
                }
              } else {
                ped.angryAtPlayerTimer = 18;
                ped.talkPauseTimer = 3.6;
                this.speakFromPedestrian(ped, 'insult_angry', 'angry', true, false);
              }
            }
          }
        }
      }
    }

    // 1. Update live speaker world positions & prune expired speeches
    for (let i = this.activeSpeeches.length - 1; i >= 0; i--) {
      const s = this.activeSpeeches[i];
      if (this.stepSpeechEntry(s)) {
        this.activeSpeeches.splice(i, 1);
        continue;
      }
      if (s.speakerId <= -101 && s.speakerId >= -103) {
        const pid: CharacterId =
          s.speakerId === -101 ? 'marc' : s.speakerId === -102 ? 'miggy' : 'zach';
        const pPos =
          pid === this.activeCharacter
            ? this.playerPos
            : this.protagonistStates[pid]?.pos;
        if (pPos) {
          s.worldX = pPos.x;
          s.worldY = pPos.y + 2.08;
          s.worldZ = pPos.z;
        }
      } else if (s.speakerId === -404) {
        s.worldX = this.kirsPos.x;
        s.worldY = this.kirsPos.y + 2.08;
        s.worldZ = this.kirsPos.z;
      } else if (s.speakerId < 0) {
        const carId = -s.speakerId;
        const car = this.vehicles.find((v) => v.id === carId);
        if (car) {
          s.worldX = car.pos.x;
          s.worldY = car.pos.y + car.spec.height + 0.55;
          s.worldZ = car.pos.z;
        }
      } else {
        const ped = this.pedestrians.find((p) => p.id === s.speakerId);
        if (ped) {
          s.worldX = ped.pos.x;
          s.worldY = ped.pos.y + 2.08;
          s.worldZ = ped.pos.z;
        }
      }
    }

    if (this.isCorruptionWorseActive()) {
      return;
    }

    const isRaining =
      this.lastAtmo?.weather === 'rain' || this.lastAtmo?.weather === 'storm';

    // 2. Step active NPC-to-NPC multi-turn conversations
    for (let i = this.activeConversations.length - 1; i >= 0; i--) {
      const convo = this.activeConversations[i];
      const pA = this.pedestrians.find((p) => p.id === convo.pedAId);
      const pB = this.pedestrians.find((p) => p.id === convo.pedBId);
      if (
        !pA ||
        !pB ||
        pA.state === 'ragdoll' ||
        pB.state === 'ragdoll' ||
        pA.panicTimer > 0 ||
        pB.panicTimer > 0 ||
        pA.pos.distanceTo(pB.pos) > 6.8
      ) {
        this.clearPedConversation(convo.pedAId);
        continue;
      }

      if (this.elapsed >= convo.nextTurnAt) {
        if (convo.turnIndex >= convo.lines.length) {
          this.clearPedConversation(convo.pedAId);
          continue;
        }
        const speaker = convo.turnIndex % 2 === 0 ? pA : pB;
        const line = convo.lines[convo.turnIndex];
        speaker.lastSpokeText = line;
        speaker.isActivelySpeakingUntil = this.elapsed + 2.4;
        speaker.talkEmotion = convo.tone === 'angry' ? 'angry' : 'calm';
        const distToPlayer = Math.hypot(
          speaker.pos.x - this.playerPos.x,
          speaker.pos.z - this.playerPos.z,
        );
        this.speakLine(
          speaker.id,
          getNpcSpeakerName(speaker.id, false, speaker.gender),
          line,
          convo.tone,
          speaker.pos.x,
          speaker.pos.y + 2.08,
          speaker.pos.z,
          2.9,
          false,
          distToPlayer < 18,
          speaker.gender,
        );
        convo.turnIndex++;
        convo.nextTurnAt =
          this.elapsed + (convo.turnIndex >= convo.lines.length ? 2.4 : 2.35);
      }
    }

    // 3. Pair nearby calm NPCs on sidewalks to walk up, stop, and interact (chat, rain chat, or argue)
    this.pairCheckTimer -= dt;
    if (this.pairCheckTimer <= 0) {
      this.pairCheckTimer = 0.95;
      if (this.activeConversations.length < 4) {
        let bestA: Pedestrian | null = null;
        let bestB: Pedestrian | null = null;
        let bestPlayerDist = 38;
        for (let i = 0; i < this.pedestrians.length; i++) {
          const a = this.pedestrians[i];
          if (
            !a.alive ||
            a.state !== 'walk' ||
            a.panicTimer > 0 ||
            a.isPolice ||
            a.isRobber ||
            a.convoPartnerId !== null ||
            a.talkCooldown > 0 ||
            a.talkPauseTimer > 0 ||
            this.isPointOnAsphaltRoad(a.pos.x, a.pos.z)
          ) {
            continue;
          }
          for (let j = i + 1; j < this.pedestrians.length; j++) {
            const b = this.pedestrians[j];
            if (
              !b.alive ||
              b.state !== 'walk' ||
              b.panicTimer > 0 ||
              b.isPolice ||
              b.isRobber ||
              b.convoPartnerId !== null ||
              b.talkCooldown > 0 ||
              b.talkPauseTimer > 0 ||
              this.isPointOnAsphaltRoad(b.pos.x, b.pos.z)
            ) {
              continue;
            }
            const pairDist = a.pos.distanceTo(b.pos);
            if (pairDist >= 0.8 && pairDist <= 5.6 && Math.abs(a.pos.y - b.pos.y) < 1.2) {
              const pDist = Math.hypot(
                a.pos.x - this.playerPos.x,
                a.pos.z - this.playerPos.z,
              );
              if (pDist < bestPlayerDist) {
                bestPlayerDist = pDist;
                bestA = a;
                bestB = b;
              }
            }
          }
        }
        if (bestA && bestB) {
          const { index, lines, tone, kind } = pickNpcConversationScript(
            this.lastConvoScriptIdx,
            isRaining,
          );
          this.lastConvoScriptIdx = index;
          bestA.convoPartnerId = bestB.id;
          bestB.convoPartnerId = bestA.id;
          bestA.talkEmotion = tone === 'angry' ? 'angry' : 'calm';
          bestB.talkEmotion = tone === 'angry' ? 'angry' : 'calm';
          const totalPause = lines.length * 2.5 + 1.8;
          bestA.talkPauseTimer = totalPause;
          bestB.talkPauseTimer = totalPause;
          this.activeConversations.push({
            pedAId: bestA.id,
            pedBId: bestB.id,
            lines,
            tone,
            kind,
            turnIndex: 0,
            nextTurnAt: this.elapsed + 0.55,
          });
        }
      }
    }

    // 4. Solo ambient sidewalk chatter & passing sidewalk greetings/bumps near player
    this.ambientChatTimer -= dt;
    if (this.ambientChatTimer <= 0) {
      this.ambientChatTimer = 5.5 + Math.random() * 3.5;
      const carSpeed = this.playerVehicle ? this.playerVehicle.getSpeed() : 0;
      if (carSpeed < 9 && this.activeSpeeches.length < 4) {
        let bestPed: Pedestrian | null = null;
        let bestD = 12.5;
        for (let i = 0; i < this.pedestrians.length; i++) {
          const p = this.pedestrians[i];
          if (
            !p.alive ||
            p.state === 'ragdoll' ||
            p.state === 'getUp' ||
            p.convoPartnerId !== null ||
            p.talkCooldown > 0
          ) {
            continue;
          }
          const d = Math.hypot(p.pos.x - this.playerPos.x, p.pos.z - this.playerPos.z);
          if (d < bestD && Math.abs(p.pos.y - this.playerPos.y) < 2.2) {
            bestD = d;
            bestPed = p;
          }
        }
        if (bestPed) {
          const cat: NpcDialogueCategory =
            bestPed.panicTimer > 0
              ? 'panic'
              : isRaining && !bestPed.isPolice && Math.random() < 0.58
                ? 'rain_chat'
                : 'chat';
          this.speakFromPedestrian(
            bestPed,
            cat,
            bestPed.panicTimer > 0 ? 'panicked' : 'calm',
            false,
            Boolean(bestPed.isPolice),
          );
        }
      }
    }

    // 3. Police pursuit megaphone chatter
    if (this.wantedLevel > 0) {
      this.policeChatTimer -= dt;
      if (this.policeChatTimer <= 0) {
        this.policeChatTimer = 6.2 + Math.random() * 3.0;
        let closestCop: Vehicle | null = null;
        let closestD = 42;
        for (let i = 0; i < this.vehicles.length; i++) {
          const v = this.vehicles[i];
          if (v.aiMode !== 'police' || v.waterlogged) continue;
          const d = Math.hypot(v.pos.x - this.playerPos.x, v.pos.z - this.playerPos.z);
          if (d < closestD) {
            closestD = d;
            closestCop = v;
          }
        }
        if (closestCop) {
          const line = pickNpcDialogue('police');
          const copGender: NpcGender =
            closestCop.npcDriverRig?.gender ??
            (closestCop.id % 3 === 0 ? 'female' : 'male');
          this.speakLine(
            -closestCop.id,
            'SPPD Cruiser',
            line,
            'police',
            closestCop.pos.x,
            closestCop.pos.y + closestCop.spec.height + 0.55,
            closestCop.pos.z,
            3.6,
            false,
            true,
            copGender,
          );
        }
      }
    }
  }

  private updateWantedSystem(dt: number): void {
    if (this.isCorruptionWorseActive()) {
      this.wantedLevel = 0;
      this.wantedCooldown = 0;
      return;
    }
    if (this.wantedLevel <= 0) return;

    this.ensurePolicePursuitCount();

    let closestCop = Infinity;
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (v.aiMode === 'police') {
        const d = v.pos.distanceTo(this.playerPos);
        if (d < closestCop) closestCop = d;
      }
    }
    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];
      if (p.isPolice && p.alive) {
        const d = p.pos.distanceTo(this.playerPos);
        if (d < closestCop) closestCop = d;
      }
    }

    if (closestCop > 58) {
      this.wantedCooldown -= dt;
      if (this.wantedCooldown <= 0) {
        this.wantedLevel = 0;
        this.showToast('Wanted level cleared');
      }
    } else {
      this.wantedCooldown = 14;
    }
  }

  private updateAudio(): void {
    const car = this.playerVehicle;
    const plane = this.playerAircraft;
    const speedNorm = plane
      ? Math.min(1, plane.getSpeed() / plane.spec.maxSpeed)
      : car
        ? Math.min(1, car.getSpeed() / car.spec.maxSpeed)
        : 0;
    const throttle =
      (car || plane) && (this.keys['KeyW'] || this.keys['ArrowUp'] || this.virtualThrottle > 0.05)
        ? 1
        : 0;

    let sirenIntensity = 0;
    if (this.wantedLevel > 0) {
      let minCopDist = 200;
      for (let i = 0; i < this.vehicles.length; i++) {
        const v = this.vehicles[i];
        if (v.aiMode === 'police') {
          const d = v.pos.distanceTo(this.playerPos);
          if (d < minCopDist) minCopDist = d;
        }
      }
      sirenIntensity = THREE.MathUtils.clamp(1 - minCopDist / 110, 0, 1);
    }

    const braking = Boolean(
      car &&
        (this.keys['KeyS'] ||
          this.keys['ArrowDown'] ||
          this.keys['Space'] ||
          this.virtualThrottle < -0.1 ||
          this.virtualHandbrake),
    );
    const carSurface = car
      ? this.world.query.getGroundSurface(car.pos.x, car.pos.z)
      : 'asphalt';

    this.audio.updateContinuous(
      Boolean(car),
      speedNorm,
      throttle,
      Boolean(car?.isDrifting),
      sirenIntensity,
      this.elapsed,
      plane ? plane.spec.category : 'none',
      car?.spec.type ?? 'sedan',
      carSurface,
      braking,
    );
    const heliActive = Boolean(
      (this.armyHeli &&
        (this.corruptionWorsePhase === 'heli_arrive' ||
          this.corruptionWorsePhase === 'heli_fight' ||
          this.corruptionWorsePhase === 'heli_land' ||
          this.fullCorruptPhase === 'heli_arrive' ||
          this.fullCorruptPhase === 'heli_fight' ||
          this.fullCorruptPhase === 'heli_boss' ||
          this.fullCorruptPhase === 'heli_explosion_dialogue' ||
          this.fullCorruptPhase === 'helipad_clear' ||
          this.fullCorruptPhase === 'heli_land_exhausted' ||
          this.cwHeliCleanupTimer > 0)) ||
        this.fcEnemyHeli,
    );
    const heliVol =
      this.isInHeliGunnerMode()
        ? 0.96
        : this.corruptionWorsePhase === 'heli_arrive' ||
            this.corruptionWorsePhase === 'heli_land' ||
            this.fullCorruptPhase === 'heli_arrive' ||
            this.fullCorruptPhase === 'heli_explosion_dialogue' ||
            this.fullCorruptPhase === 'heli_land_exhausted'
          ? 0.82
          : 0.45;
    this.audio.updateHelicopterAudio(heliActive, heliVol);
  }

  private updateCamera(dt: number): void {
    const activeCar =
      this.playerVehicle ??
      (this.vehicleTransition && this.vehicleTransition.seatedInCabin
        ? this.vehicleTransition.vehicle
        : null);
    const inCar = Boolean(activeCar);
    const inPlane = Boolean(this.playerAircraft);
    const car = activeCar;
    const plane = this.playerAircraft;
    const w = this.world.query;

    // Detect whether player is currently inside a walk-in building interior (respecting ceiling height so rooftops never match)
    let activeInterior = null;
    for (let i = 0; i < w.interiors.length; i++) {
      const z = w.interiors[i];
      if (
        this.playerPos.y <= z.ceilingY + 0.35 &&
        this.playerPos.x >= z.minX &&
        this.playerPos.x <= z.maxX &&
        this.playerPos.z >= z.minZ &&
        this.playerPos.z <= z.maxZ
      ) {
        activeInterior = z;
        break;
      }
    }

    const isGunEquipped = WEAPON_SPECS[this.equippedWeapon].category !== 'melee';
    const isDriveByAds = inCar && isGunEquipped && this.isAdsActive();
    const isDriveByActive =
      inCar && isGunEquipped && (this.isAdsActive() || this.aimHoldTimer > 0);
    const isAds = !inCar && !inPlane && isGunEquipped && this.isAdsActive();

    if (this.isInHeliGunnerMode() && this.armyHeli) {
      this.armyHeli.root.updateMatrixWorld(true);
      this.playerRig.setFirstPersonHidden(true);
      if (Math.abs(this.camera.near - 0.12) > 0.005) {
        this.camera.near = 0.12;
        this.camera.updateProjectionMatrix();
      }
      this.camera.up.set(0, 1, 0);
      this.armyHeli.gunnerEyeAnchor.getWorldPosition(this.camPos);
      if (this.fcCameraShake > 0.002) {
        this.camPos.x += (Math.random() - 0.5) * this.fcCameraShake;
        this.camPos.y += (Math.random() - 0.5) * this.fcCameraShake;
        this.camPos.z += (Math.random() - 0.5) * this.fcCameraShake;
        this.fcCameraShake = Math.max(0, this.fcCameraShake - dt * 1.1);
      }
      const cosP = Math.cos(this.camPitch);
      const sinP = Math.sin(this.camPitch);
      this.camTarget.set(
        this.camPos.x + Math.sin(this.camYaw) * cosP * 24,
        this.camPos.y - sinP * 24,
        this.camPos.z + Math.cos(this.camYaw) * cosP * 24,
      );
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camTarget);
      this.cwHeliAimPos.copy(this.camTarget);
      this.armyHeli.aimGunWorld('marc', this.cwHeliAimPos);

      if (Math.abs(this.camera.fov - 64) > 0.05) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 64, 10, dt);
        this.camera.updateProjectionMatrix();
      }
      return;
    }

    const useFirstPerson =
      this.firstPerson &&
      !this.introActive &&
      !this.wasted &&
      this.playerLocomotion !== 'ragdoll' &&
      this.exerciseTimer <= 0;
    this.playerRig.setFirstPersonHidden(useFirstPerson);
    const desiredNear = useFirstPerson ? 0.12 : 0.2;
    if (Math.abs(this.camera.near - desiredNear) > 0.005) {
      this.camera.near = desiredNear;
      this.camera.updateProjectionMatrix();
    }

    // Gentle auto-align behind car or airplane unless drive-by aiming or actively orbiting mouse
    if (
      !useFirstPerson &&
      inPlane &&
      plane &&
      this.elapsed - this.lastMouseLookTime > 1.2 &&
      !this.mouseDragActive
    ) {
      this.camYaw = dampAngle(this.camYaw, plane.yaw, 3.2, dt);
      const targetFlightPitch = THREE.MathUtils.clamp(-plane.pitch * 0.55 + 0.2, -0.1, 0.72);
      this.camPitch = THREE.MathUtils.damp(this.camPitch, targetFlightPitch, 2.5, dt);
    } else if (
      inCar &&
      car &&
      !isDriveByActive &&
      this.elapsed - this.lastMouseLookTime > 1.2 &&
      !this.mouseDragActive
    ) {
      const speed = car.getForwardSpeed();
      const targetYaw = speed >= -1.5 ? car.yaw : car.yaw + Math.PI;
      this.camYaw = dampAngle(this.camYaw, targetYaw, 2.6, dt);
    }

    if (useFirstPerson) {
      if (inPlane && plane) {
        if (
          this.elapsed - this.lastMouseLookTime > 1.2 &&
          !this.mouseDragActive
        ) {
          this.camYaw = dampAngle(this.camYaw, plane.yaw, 5.0, dt);
          this.camPitch = THREE.MathUtils.damp(this.camPitch, -plane.pitch, 5.0, dt);
        }
        plane.cockpitCameraAnchor.getWorldPosition(this.camPos);
        this._v3
          .set(0, 1, 0)
          .applyQuaternion(plane.bodyPivot.getWorldQuaternion(this._q1));
        this.camera.up.lerp(this._v3, 1 - Math.exp(-12 * dt)).normalize();
      } else {
        this.camera.up.set(0, 1, 0);
        if (inCar && car) {
          car.driverSeat.getWorldPosition(this._v1);
          const fpOffY =
            car.spec.type === 'sportbike'
              ? 0.6
              : car.spec.type === 'scooter'
                ? 0.68
                : car.spec.type === 'chopper'
                  ? 0.72
                  : 0.72;
          const fpOffZ = car.spec.type === 'sportbike' ? 0.26 : car.spec.type === 'scooter' ? 0.16 : 0.14;
          this._v2.set(0, fpOffY, fpOffZ).applyQuaternion(car.root.quaternion);
          this.camPos.copy(this._v1).add(this._v2);
        } else {
          const swimming =
            this.playerLocomotion === 'swim' ||
            this.playerLocomotion === 'swimSprint' ||
            this.playerLocomotion === 'treadWater';
          const eyeY = swimming
            ? Math.max(this.playerPos.y + 0.62, w.waterLevel + 0.36)
            : this.crouched || this.playerLocomotion === 'crouch'
              ? this.playerPos.y + 0.98
              : this.playerPos.y + 1.56;
          const fwdOffset = isAds ? 0.14 : 0.18;
          this.camPos.set(
            this.playerPos.x + Math.sin(this.camYaw) * fwdOffset,
            eyeY,
            this.playerPos.z + Math.cos(this.camYaw) * fwdOffset,
          );
        }
      }

      const cosP = Math.cos(this.camPitch);
      const sinP = Math.sin(this.camPitch);
      this.camTarget.set(
        this.camPos.x + Math.sin(this.camYaw) * cosP * 14,
        this.camPos.y - sinP * 14,
        this.camPos.z + Math.cos(this.camYaw) * cosP * 14,
      );
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camTarget);

      const fpTargetFov = isAds
        ? 52
        : inPlane && plane
          ? 76 + Math.min(14, plane.getSpeed() * 0.18)
          : inCar && car
            ? (car.isMotorcycle ? 80 : 76) + Math.min(12, car.getSpeed() * 0.28)
            : 74;
      if (Math.abs(this.camera.fov - fpTargetFov) > 0.05) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, fpTargetFov, 12, dt);
        this.camera.updateProjectionMatrix();
      }
      return;
    }

    this.camera.up.set(0, 1, 0);
    const onBike = Boolean(inCar && car?.isMotorcycle);
    const focusY = inPlane && plane
      ? plane.spec.height * 0.42
      : inCar
        ? (onBike ? (isDriveByAds ? 1.32 : 1.18) : isDriveByAds ? 1.52 : 1.35) +
          (car ? car.suspOffsetY * 0.4 : 0)
        : this.playerLocomotion === 'swim' || this.playerLocomotion === 'treadWater'
          ? 0.65
          : this.playerLocomotion === 'crouch'
            ? (isAds ? 1.04 : 0.94)
            : isAds
              ? 1.54
              : 1.45;
    const shoulderOffset = isAds
      ? 0.56
      : isDriveByAds
        ? 0.42
        : !inCar && !inPlane && isGunEquipped
          ? 0.28
          : 0;
    const rightX = -Math.cos(this.camYaw) * shoulderOffset;
    const rightZ = Math.sin(this.camYaw) * shoulderOffset;
    this._v1.set(
      this.playerPos.x + rightX,
      this.playerPos.y + focusY,
      this.playerPos.z + rightZ,
    );

    const dist = activeInterior
      ? inCar
        ? isDriveByAds
          ? 3.9
          : 4.4
        : isAds
          ? 2.05
          : 2.85
      : inPlane && plane
        ? plane.spec.cameraDistance
        : inCar
          ? onBike
            ? isDriveByAds
              ? 4.4
              : 5.4
            : isDriveByAds
              ? 5.8
              : 7.6
          : isAds
            ? 2.75
            : 4.6;
    const effPitch = activeInterior
      ? THREE.MathUtils.clamp(this.camPitch, -0.05, 0.32)
      : this.camPitch;
    const horiz = Math.cos(effPitch) * dist;
    const vert =
      Math.sin(effPitch) * dist +
      (activeInterior
        ? 0.25
        : inPlane
          ? 1.25
          : inCar
            ? onBike
              ? isDriveByAds
                ? 0.38
                : 0.56
              : isDriveByAds
                ? 0.48
                : 0.8
            : isAds
              ? 0.12
              : 0.45);

    this._v2.set(
      this._v1.x - Math.sin(this.camYaw) * horiz,
      this._v1.y + vert,
      this._v1.z - Math.cos(this.camYaw) * horiz,
    );

    if (activeInterior && this._v2.y > activeInterior.ceilingY - 0.38) {
      this._v2.y = activeInterior.ceilingY - 0.38;
    }

    for (let step = 1; step <= 8; step++) {
      const t = step / 8;
      const sx = THREE.MathUtils.lerp(this._v1.x, this._v2.x, t);
      const sy = THREE.MathUtils.lerp(this._v1.y, this._v2.y, t);
      const sz = THREE.MathUtils.lerp(this._v1.z, this._v2.z, t);
      let blocked = false;
      for (let bIdx = 0; bIdx < w.buildings.length; bIdx++) {
        const b = w.buildings[bIdx];
        if (sy < (b.minY ?? 0) - 0.15 || sy > b.height + 0.15) continue;
        if (
          sx >= b.minX - 0.24 &&
          sx <= b.maxX + 0.24 &&
          sz >= b.minZ - 0.24 &&
          sz <= b.maxZ + 0.24
        ) {
          blocked = true;
          break;
        }
      }
      if (blocked) {
        const safeT = Math.max(0.18, (step - 1) / 8);
        this._v2.set(
          THREE.MathUtils.lerp(this._v1.x, this._v2.x, safeT),
          THREE.MathUtils.lerp(this._v1.y, this._v2.y, safeT),
          THREE.MathUtils.lerp(this._v1.z, this._v2.z, safeT),
        );
        break;
      }
    }

    const camGround = Math.max(
      this.getWalkableSurfaceY(this._v2.x, this._v2.z, Math.max(this._v2.y, this.playerPos.y)),
      w.waterLevel,
    );
    if (this._v2.y < camGround + 0.55) {
      this._v2.y = camGround + 0.55;
    }

    const camLambda = inPlane ? 9.5 : inCar ? 11 : isAds ? 20 : 14;
    this.camPos.x = THREE.MathUtils.damp(this.camPos.x, this._v2.x, camLambda, dt);
    this.camPos.y = THREE.MathUtils.damp(this.camPos.y, this._v2.y, camLambda, dt);
    this.camPos.z = THREE.MathUtils.damp(this.camPos.z, this._v2.z, camLambda, dt);

    this.camTarget.x = THREE.MathUtils.damp(this.camTarget.x, this._v1.x, 18, dt);
    this.camTarget.y = THREE.MathUtils.damp(this.camTarget.y, this._v1.y, 18, dt);
    this.camTarget.z = THREE.MathUtils.damp(this.camTarget.z, this._v1.z, 18, dt);

    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);

    const targetFov =
      inPlane && plane
        ? 62 + Math.min(20, plane.getSpeed() * 0.26)
        : inCar && car
          ? isDriveByAds
            ? 56
            : 62 + Math.min(18, car.getSpeed() * 0.46)
          : isAds
            ? 52
            : 62;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 10, dt);
      this.camera.updateProjectionMatrix();
    }
  }

  private emitHud(): void {
    const car = this.playerVehicle;
    const plane = this.playerAircraft;
    const speedKmh = plane
      ? Math.round(plane.getSpeed() * 3.6)
      : car
        ? Math.round(car.getSpeed() * 3.6)
        : 0;
    const altitudeMeters = plane
      ? Math.max(0, Math.round(plane.pos.y - this.world.query.getGroundHeight(plane.pos.x, plane.pos.z)))
      : 0;
    const gear = car
      ? Math.min(5, Math.max(1, Math.ceil((speedKmh + 1) / 28)))
      : 1;

    let actionPrompt: string | null = null;
    let actionDanger = false;
    let canTalkNpc = false;
    const nearGym = this.findNearestGymStation();
    const nearGymStation = this.exerciseTimer <= 0 && nearGym ? nearGym.label : null;
    if (this.isInHeliGunnerMode()) {
      actionPrompt = null;
    } else if (plane) {
      if (plane.airborne || altitudeMeters > 2) {
        actionPrompt = '[F] Eject (Parachute Ragdoll)';
        actionDanger = true;
      } else {
        actionPrompt = '[F] Exit Aircraft · Space Takeoff';
      }
    } else if (
      car &&
      car === this.kirsScooter &&
      this.canInteractKirsMission &&
      this.kirsScooterMissionPhase === 'active'
    ) {
      canTalkNpc = true;
      actionPrompt =
        this.kirsLemonadesSold > 0
          ? `[E / T] Deliver to Kirsney (${this.kirsLemonadesSold} sold · Collect $100)`
          : '[E / T] Talk to Kirsney · Sell Lemonades First';
    } else if (car) {
      if (car.getSpeed() > 6.5) {
        actionPrompt = '[F] Bail Out (Ragdoll)';
        actionDanger = true;
      } else {
        actionPrompt = car.isMotorcycle ? '[F] Dismount Bike' : '[F] Exit Vehicle';
      }
    } else if (this.vehicleTransition) {
      actionPrompt = null;
    } else if (this.exerciseTimer > 0 && this.exerciseKind) {
      actionPrompt = 'Working out... building abs & punch power!';
    } else if (this.playerLocomotion !== 'ragdoll' && !this.wasted) {
      const nearPlane = this.findNearestEnterableAircraft();
      const nearCar = this.findNearestStealableVehicle();
      const nearCrew = this.findNearestTalkableCrew(4.6);
      const nearPed = this.findNearestTalkablePedestrian(4.6);
      canTalkNpc = Boolean(nearCrew || nearPed || this.canInteractKirsMission);
      const talkTargetName = nearCrew
        ? CHARACTER_SPECS[nearCrew].name
        : nearPed
          ? getNpcSpeakerName(nearPed.id, Boolean(nearPed.isPolice), nearPed.gender)
          : null;
      const enterVerb = nearCar?.isMotorcycle ? 'Ride' : 'Drive';
      if (this.nearSavePoint) {
        actionPrompt = '[E] Save Game Progress';
      } else if (this.nearHospitalAid) {
        actionPrompt = '[E] Hospital Triage · Restore Health';
      } else if (this.nearClothesShop) {
        actionPrompt = '[E] Browse Clothes & Brands';
      } else if (this.nearElevatorPortal) {
        actionPrompt = `[E] ${this.nearElevatorPortal.label}`;
      } else if (this.nearLemonadeStand) {
        actionPrompt = this.kirsMetBefore
          ? '[E] Buy Lemonade ($5)'
          : '[E] Talk to Kirs · Buy Lemonade ($5)';
      } else if (nearGymStation) {
        actionPrompt = `[E] Exercise · ${nearGymStation}`;
      } else if (nearPlane && (!nearCar || nearPlane.pos.distanceTo(this.playerPos) <= nearCar.pos.distanceTo(this.playerPos) + 1.5)) {
        actionPrompt = `[F] Fly ${nearPlane.spec.label}`;
      } else if (nearCar && talkTargetName) {
        actionPrompt =
          nearCar.driver && nearCar.driver !== 'crew'
            ? `[F] Steal ${nearCar.spec.label} · [T] Talk`
            : `[F] ${enterVerb} ${nearCar.spec.label} · [T] Talk`;
      } else if (nearCar) {
        actionPrompt =
          nearCar.driver && nearCar.driver !== 'crew'
            ? `[F] Steal ${nearCar.spec.label}`
            : `[F] ${enterVerb} ${nearCar.spec.label}`;
      } else if (talkTargetName) {
        actionPrompt = `[T] Talk to ${talkTargetName}`;
      }
    }

    // Project active NPC speech bubbles into viewport percentages
    this.speechBubblesCache.length = 0;
    let activeSubtitle: { speakerName: string; text: string; tone: string } | null = null;
    for (let i = this.activeSpeeches.length - 1; i >= 0; i--) {
      const s = this.activeSpeeches[i];
      if (!s.visible) continue;
      const dist = Math.hypot(
        s.worldX - this.playerPos.x,
        s.worldZ - this.playerPos.z,
      );
      if (dist > 34) continue;
      if (!activeSubtitle) {
        activeSubtitle = {
          speakerName: s.speakerName,
          text: s.text,
          tone: s.tone,
        };
      }
      if (dist <= 24 && this.speechBubblesCache.length < 3) {
        this._projVec.set(s.worldX, s.worldY, s.worldZ).project(this.camera);
        if (this._projVec.z > -1 && this._projVec.z < 1) {
          const sx = (this._projVec.x * 0.5 + 0.5) * 100;
          const sy = (-this._projVec.y * 0.5 + 0.5) * 100;
          if (sx >= 6 && sx <= 94 && sy >= 8 && sy <= 82) {
            const fade = Math.min(1, Math.max(0, (s.expiresAt - this.elapsed) / 0.45));
            this.speechBubblesCache.push({
              id: s.speakerId,
              speakerName: s.speakerName,
              text: s.text,
              tone: s.tone,
              screenX: sx,
              screenY: sy,
              opacity: fade,
            });
          }
        }
      }
    }

    this.blipsCache.length = 0;
    this.blipsCache.push({ x: 315, z: 162, kind: 'airport' });
    for (let i = 0; i < this.airplanes.length; i++) {
      const a = this.airplanes[i];
      if (a === plane) continue;
      this.blipsCache.push({
        x: a.pos.x,
        z: a.pos.z,
        kind: 'plane',
        heading: a.yaw,
      });
    }
    const cwActiveHud = this.isCorruptionWorseActive() || this.isFullCorruptCombatActive();
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (v === car) continue;
      if (cwActiveHud && (v.aiMode === 'traffic' || v.aiMode === 'police')) continue;
      this.blipsCache.push({
        x: v.pos.x,
        z: v.pos.z,
        kind:
          this.wantedLevel > 0 && v.spec.type === 'police' && v.driver === 'police'
            ? 'police'
            : 'car',
        heading: v.yaw,
      });
    }
    if (this.wantedLevel > 0 && !cwActiveHud) {
      for (let i = 0; i < this.pedestrians.length; i++) {
        const p = this.pedestrians[i];
        if (p.isPolice && p.alive) {
          this.blipsCache.push({
            x: p.pos.x,
            z: p.pos.z,
            kind: 'police',
          });
        }
      }
    }
    for (let i = 0; i < this.world.query.ramps.length; i++) {
      const r = this.world.query.ramps[i];
      this.blipsCache.push({ x: r.x, z: r.z, kind: 'ramp' });
    }
    for (let i = 0; i < this.world.query.interiors.length; i++) {
      const z = this.world.query.interiors[i];
      this.blipsCache.push({
        x: z.doorX,
        z: z.doorZ,
        kind:
          z.id === 'gym'
            ? 'gym'
            : z.id === 'safehouse'
              ? 'safehouse'
              : z.id === 'police'
                ? 'police_station'
                : z.id === 'hospital'
                  ? 'hospital'
                  : z.id === 'clothes'
                    ? 'clothes'
                    : 'interior',
      });
    }
    if (this.world.query.lemonadeStand) {
      this.blipsCache.push({
        x: this.world.query.lemonadeStand.x,
        z: this.world.query.lemonadeStand.z,
        kind: 'lemonade',
      });
      if (this.kirsScooterMissionPhase === 'active' && this.kirsLemonadesSold > 0) {
        this.blipsCache.push({
          x: this.world.query.lemonadeStand.x,
          z: this.world.query.lemonadeStand.z,
          kind: 'check',
        });
      }
    }
    if (!this.multiplayerMode && this.industrialTourPhase === 'available') {
      this.blipsCache.push({
        x: INDUSTRIAL_MISSION_POS.x,
        z: INDUSTRIAL_MISSION_POS.z,
        kind: 'mission',
      });
    } else if (!this.multiplayerMode && this.industrialTourPhase === 'tour') {
      const cp = TOUR_CHECKPOINTS[this.tourCheckpointIdx];
      if (cp) {
        this.blipsCache.push({
          x: cp.x,
          z: cp.z,
          kind: 'check',
        });
      }
    } else if (!this.multiplayerMode && this.industrialTourPhase === 'finish') {
      this.blipsCache.push({
        x: INDUSTRIAL_MISSION_POS.x,
        z: INDUSTRIAL_MISSION_POS.z,
        kind: 'check',
      });
    }
    if (
      !this.multiplayerMode &&
      this.corruptionPhase === 'available' &&
      this.industrialTourPhase !== 'cutscene' &&
      this.industrialTourPhase !== 'tour' &&
      this.industrialTourPhase !== 'finish'
    ) {
      this.blipsCache.push({
        x: SKYLINE_MISSION_POS.x,
        z: SKYLINE_MISSION_POS.z,
        kind: 'mission',
      });
    } else if (
      !this.multiplayerMode &&
      (this.corruptionPhase === 'ambush_fight' || this.corruptionPhase === 'driveby_hunt')
    ) {
      for (let i = 0; i < this.pedestrians.length; i++) {
        const p = this.pedestrians[i];
        if (p.isCorruptedAttacker && p.alive) {
          this.blipsCache.push({
            x: p.pos.x,
            z: p.pos.z,
            kind: 'enemy',
          });
        }
      }
    } else if (!this.multiplayerMode && this.corruptionPhase === 'done_marker') {
      this.blipsCache.push({
        x: SKYLINE_MISSION_POS.x,
        z: SKYLINE_MISSION_POS.z,
        kind: 'check',
      });
    }
    if (
      !this.multiplayerMode &&
      this.corruptionWorsePhase === 'available' &&
      this.industrialTourPhase !== 'cutscene' &&
      this.industrialTourPhase !== 'tour' &&
      this.industrialTourPhase !== 'finish' &&
      this.corruptionPhase !== 'cutscene' &&
      this.corruptionPhase !== 'ambush_fight' &&
      this.corruptionPhase !== 'driveby_hunt' &&
      this.corruptionPhase !== 'done_marker'
    ) {
      this.blipsCache.push({
        x: DOWNTOWN_WORSE_MISSION_POS.x,
        z: DOWNTOWN_WORSE_MISSION_POS.z,
        kind: 'mission',
      });
    } else if (
      !this.multiplayerMode &&
      (this.corruptionWorsePhase === 'building_fight' ||
        this.corruptionWorsePhase === 'heli_fight')
    ) {
      for (let i = 0; i < this.pedestrians.length; i++) {
        const p = this.pedestrians[i];
        if (
          p.isCorruptedAttacker &&
          p.alive &&
          (p.corruptionStage === 'ground_worse' || p.corruptionStage === 'air_worse')
        ) {
          this.blipsCache.push({
            x: p.pos.x,
            z: p.pos.z,
            kind: 'enemy',
          });
        }
      }
    } else if (!this.multiplayerMode && this.corruptionWorsePhase === 'go_to_roof') {
      if (this.playerPos.y < 15) {
        this.blipsCache.push({ x: 92.7, z: 30.0, kind: 'check' });
      } else {
        this.blipsCache.push({ x: 87.2, z: 30.0, kind: 'check' });
      }
    }
    const otherMissionBusy =
      this.industrialTourPhase === 'cutscene' ||
      this.industrialTourPhase === 'tour' ||
      this.industrialTourPhase === 'finish' ||
      this.corruptionPhase === 'cutscene' ||
      this.corruptionPhase === 'ambush_fight' ||
      this.corruptionPhase === 'driveby_hunt' ||
      this.corruptionPhase === 'done_marker' ||
      this.isCorruptionWorseActive();
    if (!this.multiplayerMode && this.fullCorruptPhase === 'available' && !otherMissionBusy) {
      this.blipsCache.push({
        x: FULL_CORRUPT_MISSION_POS.x,
        z: FULL_CORRUPT_MISSION_POS.z,
        kind: 'mission',
      });
    } else if (
      !this.multiplayerMode &&
      (this.fullCorruptPhase === 'building_fight' ||
        this.fullCorruptPhase === 'heli_fight' ||
        this.fullCorruptPhase === 'helipad_clear')
    ) {
      for (let i = 0; i < this.pedestrians.length; i++) {
        const p = this.pedestrians[i];
        if (
          p.isCorruptedAttacker &&
          p.alive &&
          (p.corruptionStage === 'fc_ground' ||
            p.corruptionStage === 'fc_air' ||
            p.corruptionStage === 'fc_helipad')
        ) {
          this.blipsCache.push({
            x: p.pos.x,
            z: p.pos.z,
            kind: 'enemy',
          });
        }
      }
    } else if (!this.multiplayerMode && this.fullCorruptPhase === 'heli_boss' && this.fcEnemyHeli) {
      this.blipsCache.push({
        x: this.fcEnemyHeli.pos.x,
        z: this.fcEnemyHeli.pos.z,
        kind: 'enemy',
      });
    } else if (!this.multiplayerMode && this.fullCorruptPhase === 'go_to_roof') {
      if (this.playerPos.y < 15) {
        this.blipsCache.push({ x: 92.7, z: 30.0, kind: 'check' });
      } else {
        this.blipsCache.push({ x: 87.2, z: 30.0, kind: 'check' });
      }
    } else if (!this.multiplayerMode && this.fullCorruptPhase === 'elevator_prompt') {
      this.blipsCache.push({ x: 84.3, z: -20.5, kind: 'check' });
    }
    if (this.multiplayerMode) {
      if (!this.mpSideMissionId) {
        for (const m of this.mpSideMarkers) {
          this.blipsCache.push({ x: m.x, z: m.z, kind: 'side_mission' });
        }
      } else if (this.mpSideMissionId === 'vip_taxi') {
        if (this.mpSideMissionStep === 0) {
          this.blipsCache.push({ x: this.mpSideVipPos.x, z: this.mpSideVipPos.z, kind: 'check' });
        } else {
          this.blipsCache.push({ x: 235, z: 92, kind: 'check' });
        }
      } else if (this.mpSideMissionId === 'harbor_bounty') {
        for (let i = 0; i < this.pedestrians.length; i++) {
          const p = this.pedestrians[i];
          if (p.isCorruptedAttacker && p.alive && p.corruptionStage === 'mp_bounty') {
            this.blipsCache.push({ x: p.pos.x, z: p.pos.z, kind: 'enemy' });
          }
        }
      } else if (this.mpSideMissionId === 'stash_run') {
        this.blipsCache.push({ x: 86, z: -182, kind: 'check' });
      }
      for (const rp of this.remotePlayers.values()) {
        this.blipsCache.push({
          x: rp.smoothPos.x,
          z: rp.smoothPos.z,
          kind: 'crew',
          color: '#22d3ee',
        });
      }
    }
    if (!this.introActive) {
      for (const id of CHARACTER_ORDER) {
        if (id === this.activeCharacter) continue;
        const st = this.protagonistStates[id];
        const cp = st.vehicle ? st.vehicle.pos : st.aircraft ? st.aircraft.pos : st.pos;
        this.blipsCache.push({
          x: cp.x,
          z: cp.z,
          kind: 'crew',
          color: CHARACTER_SPECS[id].accentColor,
        });
      }
    }
    for (let i = 0; i < this.characterProfilesCache.length; i++) {
      const prof = this.characterProfilesCache[i];
      const liveDistrict = this.introActive
        ? CHARACTER_SPECS[prof.id].homeDistrict
        : this.getProtagonistDistrict(prof.id);
      if (prof.district !== liveDistrict) {
        this.characterProfilesCache[i] = { ...prof, district: liveDistrict };
      }
    }

    this.weaponSlotsCache.length = 0;
    for (let i = 0; i < WEAPON_ORDER.length; i++) {
      const id = WEAPON_ORDER[i];
      const spec = WEAPON_SPECS[id];
      const ammo = this.weaponAmmo[id];
      this.weaponSlotsCache.push({
        id,
        name: spec.name,
        shortName: spec.shortName,
        category: spec.category,
        clipAmmo: ammo.clip,
        maxClip: spec.clipSize,
        reserveAmmo: ammo.reserve,
        infiniteAmmo: spec.infiniteAmmo,
        damageStat: spec.damageStat,
        fireRateStat: spec.fireRateStat,
        rangeStat: spec.rangeStat,
      });
    }

    const missionActiveHud = this.isAnyMissionActive();
    let activeRobberyStore: string | null = null;
    let nearbyRobberyActive = false;
    if (!missionActiveHud) {
      for (let i = 0; i < this.pedestrians.length; i++) {
        const p = this.pedestrians[i];
        if (p.isRobber && p.alive && this.isActiveRobberPhase(p.robberPhase)) {
          const zone = this.world.query.interiors.find((z) => z.id === p.robberTargetZoneId);
          activeRobberyStore = zone ? zone.name : 'Store';
          if (p.pos.distanceTo(this.playerPos) < 36) {
            nearbyRobberyActive = true;
          }
          break;
        }
      }
    }

    let talkChoiceTarget: { name: string; isPolice: boolean; isCrew: boolean } | null = null;
    if (this.talkChoiceCrewId) {
      talkChoiceTarget = {
        name: CHARACTER_SPECS[this.talkChoiceCrewId].name,
        isPolice: false,
        isCrew: true,
      };
    } else if (this.talkChoicePedId !== null) {
      const targetPed = this.pedestrians.find((p) => p.id === this.talkChoicePedId);
      if (targetPed && targetPed.alive) {
        talkChoiceTarget = {
          name: getNpcSpeakerName(targetPed.id, Boolean(targetPed.isPolice), targetPed.gender),
          isPolice: Boolean(targetPed.isPolice),
          isCrew: false,
        };
      }
    }
    if (talkChoiceTarget) {
      actionPrompt = null;
    }

    const missionCutsceneActive =
      this.industrialTourPhase === 'cutscene' ||
      this.corruptionPhase === 'cutscene' ||
      this.corruptionWorsePhase === 'cutscene_intro' ||
      this.corruptionWorsePhase === 'heli_arrive' ||
      this.corruptionWorsePhase === 'heli_land' ||
      this.fullCorruptPhase === 'cutscene_intro' ||
      this.fullCorruptPhase === 'roof_dialogue' ||
      this.fullCorruptPhase === 'heli_arrive' ||
      this.fullCorruptPhase === 'heli_explosion_dialogue' ||
      this.fullCorruptPhase === 'heli_land_exhausted' ||
      this.fullCorruptPhase === 'elevator_cutscene' ||
      this.fullCorruptPhase === 'going_home';
    const missionCanSkip =
      this.industrialTourPhase === 'cutscene' ||
      this.corruptionPhase === 'cutscene' ||
      this.corruptionWorsePhase === 'cutscene_intro' ||
      this.corruptionWorsePhase === 'heli_arrive' ||
      this.fullCorruptPhase === 'cutscene_intro' ||
      this.fullCorruptPhase === 'roof_dialogue' ||
      this.fullCorruptPhase === 'heli_arrive' ||
      this.fullCorruptPhase === 'heli_explosion_dialogue' ||
      this.fullCorruptPhase === 'elevator_cutscene' ||
      this.fullCorruptPhase === 'going_home';
    let aliveCorruptedCount = 0;
    if (
      this.corruptionPhase === 'ambush_fight' ||
      this.corruptionPhase === 'driveby_hunt'
    ) {
      for (let i = 0; i < this.pedestrians.length; i++) {
        const p = this.pedestrians[i];
        if (p.isCorruptedAttacker && p.alive) aliveCorruptedCount++;
      }
    }
    const distToDowntownWorse = Math.hypot(
      this.playerPos.x - DOWNTOWN_WORSE_MISSION_POS.x,
      this.playerPos.z - DOWNTOWN_WORSE_MISSION_POS.z,
    );
    const distToFullCorrupt = Math.hypot(
      this.playerPos.x - FULL_CORRUPT_MISSION_POS.x,
      this.playerPos.z - FULL_CORRUPT_MISSION_POS.z,
    );
    const closerToSkyline =
      this.industrialTourPhase !== 'available' ||
      Math.hypot(
        this.playerPos.x - SKYLINE_MISSION_POS.x,
        this.playerPos.z - SKYLINE_MISSION_POS.z,
      ) <=
        Math.hypot(
          this.playerPos.x - INDUSTRIAL_MISSION_POS.x,
          this.playerPos.z - INDUSTRIAL_MISSION_POS.z,
        );

    let missionTitle: string | null = null;
    let missionObjective: string | null = null;
    if (this.isFullCorruptActive()) {
      missionTitle = 'full of corrupt';
      if (this.fullCorruptPhase === 'building_fight') {
        missionObjective = `Wipe out drug dealers & corrupted with Marc's minigun (${this.fcGroundKills}/40)`;
      } else if (this.fullCorruptPhase === 'go_to_roof') {
        missionObjective =
          this.playerPos.y < 15
            ? 'Take the back elevator up to the rooftop'
            : 'Step out onto the rooftop helipad';
      } else if (this.fullCorruptPhase === 'heli_fight') {
        missionObjective = `Shoot the 100 corrupted people & drug dealers from the helicopter (${this.fcAirKills}/100)`;
      } else if (this.fullCorruptPhase === 'heli_boss') {
        missionObjective = this.fcEnemyHeliOnFireTriggered
          ? 'Enemy helicopter is burning! Finish it before it blows!'
          : `Shoot down the corrupted helicopter (${Math.max(0, Math.round((this.fcEnemyHeliHp / this.fcEnemyHeliMaxHp) * 100))}% HP)`;
      } else if (this.fullCorruptPhase === 'helipad_clear') {
        missionObjective = `Clear the corrupted blocking the helipad (${this.fcHelipadKills}/14)`;
      } else if (this.fullCorruptPhase === 'heli_land_exhausted') {
        missionObjective = 'Landing on the Bayview Corp Tower helipad...';
      } else if (this.fullCorruptPhase === 'elevator_prompt') {
        missionObjective = 'Exhausted — walk to the rooftop door and press "Take an elevator"';
      } else if (this.fullCorruptPhase === 'elevator_cutscene') {
        missionObjective = 'Taking the elevator down to the 1st floor...';
      } else if (this.fullCorruptPhase === 'going_home') {
        missionObjective = 'Zach & Miggy heading home · Marc riding taxi home...';
      }
    } else if (
      this.corruptionWorsePhase === 'cutscene_intro' ||
      this.corruptionWorsePhase === 'building_fight' ||
      this.corruptionWorsePhase === 'go_to_roof' ||
      this.corruptionWorsePhase === 'heli_arrive' ||
      this.corruptionWorsePhase === 'heli_fight' ||
      this.corruptionWorsePhase === 'heli_land' ||
      this.corruptionWorsePhase === 'post_dialogue'
    ) {
      missionTitle = 'corruption becomes worse';
      if (this.corruptionWorsePhase === 'building_fight') {
        missionObjective = `Shoot the corrupted people & drug dealers from inside the building (${this.cwGroundKills}/50)`;
      } else if (this.corruptionWorsePhase === 'go_to_roof') {
        missionObjective =
          this.playerPos.y < 15
            ? 'Go to the back elevator to reach the top of the building'
            : 'Step outside onto the rooftop helipad';
      } else if (this.corruptionWorsePhase === 'heli_fight') {
        missionObjective = `Shoot the drug dealers & corrupted people from the Army helicopter (${this.cwAirKills}/100)`;
      } else if (this.corruptionWorsePhase === 'heli_land') {
        missionObjective = 'Landing on the Downtown North Tower...';
      }
    } else if (
      this.corruptionPhase === 'cutscene' ||
      this.corruptionPhase === 'ambush_fight' ||
      this.corruptionPhase === 'driveby_hunt' ||
      this.corruptionPhase === 'done_marker'
    ) {
      missionTitle = 'corruption starts...';
      if (this.corruptionPhase === 'ambush_fight') {
        missionObjective = `Shoot the corrupted attackers with Marc & Zach (${aliveCorruptedCount} left)`;
      } else if (this.corruptionPhase === 'driveby_hunt') {
        missionObjective = `Explore the map — Miggy will shoot corrupted attackers (${aliveCorruptedCount} left)`;
      } else if (this.corruptionPhase === 'done_marker') {
        missionObjective = 'Go to the Done Marker at Uptown Skyline';
      }
    } else if (
      this.industrialTourPhase === 'cutscene' ||
      this.industrialTourPhase === 'tour' ||
      this.industrialTourPhase === 'finish'
    ) {
      missionTitle = 'Eastside Reunion Tour';
      missionObjective =
        this.industrialTourPhase === 'tour'
          ? `Circle the city (${this.tourLap}/2) · ${TOUR_CHECKPOINTS[this.tourCheckpointIdx]?.label ?? 'Checkpoint'} (${this.tourCheckpointIdx + 1}/${TOUR_CHECKPOINTS.length})`
          : this.industrialTourPhase === 'finish'
            ? 'Drive to the Check Marker in Eastside Industrial'
            : null;
    } else if (
      this.kirsScooterMissionPhase === 'active' &&
      (car === this.kirsScooter ||
        (this.corruptionPhase !== 'available' && this.industrialTourPhase !== 'available') ||
        this.kirsLemonadesSold > 0)
    ) {
      missionTitle = "Kirsney's Lemonade Scooter";
      if (this.kirsLemonadesSold > 0) {
        missionObjective = `Sold ${this.kirsLemonadesSold} lemonade${this.kirsLemonadesSold === 1 ? '' : 's'} (No timer) · Return to Kirsney anytime for $100`;
      } else if (car === this.kirsScooter) {
        missionObjective =
          'Cruise past pedestrians on Kirsney\'s scooter — people will get attracted and buy lemonade (No timer)';
      } else {
        missionObjective =
          'Hop on Kirsney\'s yellow scooter beside her stand & sell lemonades';
      }
    } else if (
      this.fullCorruptPhase === 'available' &&
      (this.corruptionWorsePhase === 'completed' || distToFullCorrupt < 26)
    ) {
      missionTitle = 'full of corrupt';
      missionObjective = 'Go to the M marker beside Apex Financial Tower';
    } else if (
      this.corruptionWorsePhase === 'available' &&
      (this.corruptionPhase === 'completed' || distToDowntownWorse < 68)
    ) {
      missionTitle = 'corruption becomes worse';
      missionObjective = 'Go to the M marker at Downtown Financial Tower';
    } else if (this.corruptionPhase === 'available' && closerToSkyline) {
      missionTitle = 'corruption starts...';
      missionObjective = 'Go to the M marker at Uptown Skyline';
    } else if (this.industrialTourPhase === 'available') {
      missionTitle = 'Reunion at Industrial';
      missionObjective = 'Go to the M marker in Eastside Industrial';
    }

    if (this.multiplayerMode) {
      missionTitle = null;
      missionObjective = null;
      if (this.mpSideMissionId === 'vip_taxi') {
        missionTitle = 'Side Mission · VIP Taxi Run';
        missionObjective =
          this.mpSideMissionStep === 0
            ? 'Pick up the VIP at Ocean Avenue (-18, 22) in a vehicle (+$2,500)'
            : 'Drive the VIP safely to San Palma Airport drop-off (+$2,500)';
      } else if (this.mpSideMissionId === 'harbor_bounty') {
        missionTitle = 'Side Mission · Harbor Gang Bounty';
        missionObjective = `Eliminate the Harbor gang targets (${this.mpSideBountyKills}/10) · +$4,500`;
      } else if (this.mpSideMissionId === 'stash_run') {
        missionTitle = 'Side Mission · Armored Stash Run';
        missionObjective = 'Deliver the armored stash to Uptown Skyline drop-off (+$6,500)';
      } else if (this.kirsScooterMissionPhase === 'active') {
        missionTitle = "Side Mission · Kirsney's Lemonade";
        missionObjective =
          this.kirsLemonadesSold > 0
            ? `Sold ${this.kirsLemonadesSold} lemonade(s) · Return to Kirsney for $100`
            : 'Ride Kirsney\'s yellow scooter to sell lemonades';
      } else {
        missionTitle = 'Multiplayer · Free Roam & Side Missions';
        missionObjective = 'Visit any S Side Mission marker or L Lemonade Stand to earn big money';
      }
    }

    // Project remote player floating nametags
    this.remotePlayerTagsCache.length = 0;
    if (this.multiplayerMode) {
      for (const [id, rp] of this.remotePlayers.entries()) {
        const dist = rp.smoothPos.distanceTo(this.playerPos);
        if (dist > 75) continue;
        this._projVec.set(rp.smoothPos.x, rp.smoothPos.y + 2.15, rp.smoothPos.z).project(this.camera);
        if (this._projVec.z > -1 && this._projVec.z < 1) {
          const sx = (this._projVec.x * 0.5 + 0.5) * 100;
          const sy = (-this._projVec.y * 0.5 + 0.5) * 100;
          if (sx >= 2 && sx <= 98 && sy >= 4 && sy <= 90) {
            this.remotePlayerTagsCache.push({
              id,
              name: rp.snapshot.name,
              character: rp.snapshot.character,
              screenX: sx,
              screenY: sy,
              visible: true,
              inVehicle: rp.snapshot.inVehicle,
            });
          }
        }
      }
    }

    this.multiplayerLeaderboardCache.length = 0;
    if (this.multiplayerMode) {
      this.multiplayerLeaderboardCache.push({
        id: this.mpPlayerId ?? 'self',
        name: this.mpPlayerName,
        character: this.activeCharacter,
        cash: this.cash,
        respect: this.respect,
        isSelf: true,
      });
      for (const [id, rp] of this.remotePlayers.entries()) {
        this.multiplayerLeaderboardCache.push({
          id,
          name: rp.snapshot.name,
          character: rp.snapshot.character,
          cash: typeof rp.snapshot.cash === 'number' ? rp.snapshot.cash : 500,
          respect: typeof rp.snapshot.respect === 'number' ? rp.snapshot.respect : 0,
          isSelf: false,
        });
      }
      this.multiplayerLeaderboardCache.sort((a, b) => {
        if (b.cash !== a.cash) return b.cash - a.cash;
        if (b.respect !== a.respect) return b.respect - a.respect;
        return a.name.localeCompare(b.name);
      });
    }

    const activeCraft = car ?? plane;
    this.onHudUpdate({
      health: Math.round(this.health),
      maxHealth: this.maxHealth,
      stamina: Math.round(this.stamina),
      cash: this.cash,
      respect: this.respect,
      wantedLevel: this.wantedLevel,
      wantedFlashing: this.wantedLevel > 0 && this.wantedCooldown < 10,
      locomotion: this.playerLocomotion,
      inVehicle: Boolean(activeCraft),
      inAircraft: Boolean(plane),
      inHelicopterGunner: this.isInHeliGunnerMode(),
      aircraftAirborne: Boolean(plane?.airborne),
      altitudeMeters,
      vehicleName: plane ? plane.spec.label : car ? car.spec.label : '',
      speedKmh,
      gear,
      isDrifting: Boolean(car?.isDrifting),
      actionPrompt,
      actionDanger,
      canTalkNpc,
      talkChoiceTarget,
      speechBubbles: this.speechBubblesCache,
      activeSubtitle,
      wasted: this.wasted && !this.deathCutsceneActive,
      district: this.world.getDistrictName(this.playerPos.x, this.playerPos.z),
      playerX: this.playerPos.x,
      playerZ: this.playerPos.z,
      playerHeading: this.playerYaw,
      blips: this.blipsCache,
      toastMessage: this.toastMessage,
      timeString: this.lastAtmo?.timeString ?? '10:15 AM',
      timePhase: this.lastAtmo?.timePhase ?? 'Morning',
      isNight: this.lastAtmo?.isNight ?? false,
      weather: this.lastAtmo?.weather ?? 'clear',
      weatherLabel: this.lastAtmo?.weatherLabel ?? 'Clear Skies',
      equippedWeapon: this.equippedWeapon,
      weapons: this.weaponSlotsCache,
      weaponWheelOpen: this.weaponWheelOpen,
      isAiming: this.isAdsActive(),
      reloading: this.reloadTimer > 0,
      hitMarkerActive: this.hitMarkerTimer > 0,
      activeCharacter: this.activeCharacter,
      activeCharacterName: CHARACTER_SPECS[this.activeCharacter].name,
      characters: this.characterProfilesCache,
      characterWheelOpen: this.characterWheelOpen,
      phoneOpen: this.phoneOpen,
      activeRobberyStore,
      nearbyRobberyActive,
      latestRobberyEvent: missionActiveHud ? null : this.latestRobberyEvent,
      fitnessLevel: this.characterFitness[this.activeCharacter],
      punchPowerMultiplier: Number(this.getPunchPowerMultiplier(this.activeCharacter).toFixed(2)),
      nearGymStation,
      isExercising: this.exerciseTimer > 0,
      radioStation: activeCraft ? activeCraft.radioStation : 'off',
      radioBannerVisible: Boolean(activeCraft && this.radioBannerTimer > 0),
      crouched: this.crouched,
      firstPerson: this.firstPerson,
      introActive: this.introActive,
      introFadeOpacity: this.introFadeOpacity,
      introCanSkip: this.introActive,
      missionTitle,
      missionObjective,
      missionCutsceneActive,
      missionCanSkip,
      deathCutsceneActive: this.deathCutsceneActive,
      deathCutsceneStageLabel: this.deathCutsceneActive
        ? this.deathCutscenePhase === 'wasted_impact'
          ? 'Emergency Dispatched'
          : this.deathCutscenePhase === 'ambulance_arrive'
            ? 'Ambulance Arriving'
            : this.deathCutscenePhase === 'load_ambulance'
              ? 'Loading Onto Stretcher'
              : this.deathCutscenePhase === 'hospital_arrive'
                ? 'Arriving at San Palma General'
                : 'ER Treatment Bay'
        : null,
      missionRewardBanner: this.missionRewardBanner,
      nearSavePoint: this.nearSavePoint,
      nearLemonadeStand: this.nearLemonadeStand,
      nearHospitalAid: this.nearHospitalAid,
      nearClothesShop: this.nearClothesShop,
      clothesShopOpen: this.clothesShopOpen,
      activeClothing: { ...this.characterClothes[this.activeCharacter] },
      ownedOutfits: Array.from(this.ownedOutfits),
      ownedBrands: Array.from(this.ownedBrands),
      nearElevatorLabel: this.nearElevatorPortal ? this.nearElevatorPortal.label : null,
      kirsMissionStatus: this.kirsScooterMissionPhase,
      kirsLemonadesSold: this.kirsLemonadesSold,
      canInteractKirsMission: this.canInteractKirsMission,
      multiplayerActive: this.multiplayerMode,
      multiplayerServerCode: this.mpServerCode,
      multiplayerServerName: this.mpServerName,
      multiplayerOnlineCount: this.multiplayerMode ? 1 + this.remotePlayers.size : 0,
      multiplayerConnected: this.mpConnected,
      multiplayerLastAutosaveAt: this.mpLastAutosaveAt,
      remotePlayerTags: this.remotePlayerTagsCache,
      multiplayerChat: this.mpChatMessages,
      multiplayerLeaderboard: this.multiplayerLeaderboardCache,
    });
  }

  private initMissionMarkers(): void {
    // 1. Golden Mission Marker at Eastside Industrial (148, 148)
    this.missionMarkerGroup = new THREE.Group();
    this.missionMarkerGroup.position.set(
      INDUSTRIAL_MISSION_POS.x,
      this.world.query.getGroundHeight(INDUSTRIAL_MISSION_POS.x, INDUSTRIAL_MISSION_POS.z),
      INDUSTRIAL_MISSION_POS.z,
    );
    const missionColGeo = new THREE.CylinderGeometry(1.15, 1.35, 7.5, 20, 1, true);
    const missionColMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const missionRingGeo = new THREE.RingGeometry(1.5, 2.05, 28);
    missionRingGeo.rotateX(-Math.PI / 2);
    const missionRingMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    const colMesh = new THREE.Mesh(missionColGeo, missionColMat);
    colMesh.position.y = 3.75;
    this.missionMarkerRing = new THREE.Mesh(missionRingGeo, missionRingMat);
    this.missionMarkerRing.position.y = 0.08;
    this.missionMarkerGroup.add(colMesh, this.missionMarkerRing);
    this.scene.add(this.missionMarkerGroup);

    // 2. Tour Checkpoint & Final Check Marker Beacon
    this.tourCheckpointGroup = new THREE.Group();
    this.tourCheckpointGroup.visible = false;
    const cpColGeo = new THREE.CylinderGeometry(3.2, 3.6, 12, 24, 1, true);
    this.tourCheckpointMat = new THREE.MeshBasicMaterial({
      color: 0x06b6d4,
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const cpRingGeo = new THREE.RingGeometry(3.8, 4.7, 32);
    cpRingGeo.rotateX(-Math.PI / 2);
    this.tourCheckpointRingMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    });
    const cpColMesh = new THREE.Mesh(cpColGeo, this.tourCheckpointMat);
    cpColMesh.position.y = 6.0;
    this.tourCheckpointRing = new THREE.Mesh(cpRingGeo, this.tourCheckpointRingMat);
    this.tourCheckpointRing.position.y = 0.09;
    this.tourCheckpointGroup.add(cpColMesh, this.tourCheckpointRing);
    this.scene.add(this.tourCheckpointGroup);

    // 3. Golden Mission Marker at Uptown Skyline (86, -182) for "corruption starts..."
    this.skylineMarkerGroup = new THREE.Group();
    this.skylineMarkerGroup.position.set(
      SKYLINE_MISSION_POS.x,
      this.world.query.getGroundHeight(SKYLINE_MISSION_POS.x, SKYLINE_MISSION_POS.z),
      SKYLINE_MISSION_POS.z,
    );
    const skyColMesh = new THREE.Mesh(missionColGeo, missionColMat);
    skyColMesh.position.y = 3.75;
    this.skylineMarkerRing = new THREE.Mesh(missionRingGeo, missionRingMat);
    this.skylineMarkerRing.position.y = 0.08;
    this.skylineMarkerGroup.add(skyColMesh, this.skylineMarkerRing);
    this.scene.add(this.skylineMarkerGroup);

    // 4. Kirsney's Lemonade Scooter Side Mission Ring & Beacon
    this.kirsScooterMarkerGroup = new THREE.Group();
    this.kirsScooterMarkerGroup.visible = false;
    const kirsRingGeo = new THREE.RingGeometry(1.45, 1.95, 28);
    kirsRingGeo.rotateX(-Math.PI / 2);
    const kirsRingMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    const kirsColGeo = new THREE.CylinderGeometry(0.95, 1.15, 5.5, 18, 1, true);
    const kirsColMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.kirsScooterMarkerRing = new THREE.Mesh(kirsRingGeo, kirsRingMat);
    this.kirsScooterMarkerRing.position.y = 0.08;
    const kirsColMesh = new THREE.Mesh(kirsColGeo, kirsColMat);
    kirsColMesh.position.y = 2.75;
    this.kirsScooterMarkerGroup.add(kirsColMesh, this.kirsScooterMarkerRing);
    this.scene.add(this.kirsScooterMarkerGroup);

    // 5. Golden Mission Marker at Downtown Financial Tower (70.5, 30) for "corruption becomes worse"
    this.downtownMarkerGroup = new THREE.Group();
    this.downtownMarkerGroup.position.set(
      DOWNTOWN_WORSE_MISSION_POS.x,
      this.world.query.getGroundHeight(DOWNTOWN_WORSE_MISSION_POS.x, DOWNTOWN_WORSE_MISSION_POS.z),
      DOWNTOWN_WORSE_MISSION_POS.z,
    );
    const dwColMesh = new THREE.Mesh(missionColGeo, missionColMat);
    dwColMesh.position.y = 3.75;
    this.downtownMarkerRing = new THREE.Mesh(missionRingGeo, missionRingMat);
    this.downtownMarkerRing.position.y = 0.08;
    this.downtownMarkerGroup.add(dwColMesh, this.downtownMarkerRing);
    this.scene.add(this.downtownMarkerGroup);

    // 5b. Golden Mission Marker at Downtown Financial (70.5, 19.5) for "full of corrupt"
    this.fullCorruptMarkerGroup = new THREE.Group();
    this.fullCorruptMarkerGroup.position.set(
      FULL_CORRUPT_MISSION_POS.x,
      this.world.query.getGroundHeight(FULL_CORRUPT_MISSION_POS.x, FULL_CORRUPT_MISSION_POS.z),
      FULL_CORRUPT_MISSION_POS.z,
    );
    const fcColMesh = new THREE.Mesh(missionColGeo, missionColMat);
    fcColMesh.position.y = 3.75;
    this.fullCorruptMarkerRing = new THREE.Mesh(missionRingGeo, missionRingMat);
    this.fullCorruptMarkerRing.position.y = 0.08;
    this.fullCorruptMarkerGroup.add(fcColMesh, this.fullCorruptMarkerRing);
    this.scene.add(this.fullCorruptMarkerGroup);

    // 6. Cyan Objective Beacon for Apex Financial Rooftop Elevator / Helipad
    this.rooftopBeaconGroup = new THREE.Group();
    this.rooftopBeaconGroup.visible = false;
    const rbColGeo = new THREE.CylinderGeometry(1.4, 1.7, 6.5, 20, 1, true);
    this.rooftopBeaconMat = new THREE.MeshBasicMaterial({
      color: 0x06b6d4,
      transparent: true,
      opacity: 0.3,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const rbRingGeo = new THREE.RingGeometry(1.75, 2.3, 28);
    rbRingGeo.rotateX(-Math.PI / 2);
    this.rooftopBeaconRingMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    });
    const rbColMesh = new THREE.Mesh(rbColGeo, this.rooftopBeaconMat);
    rbColMesh.position.y = 3.25;
    this.rooftopBeaconRing = new THREE.Mesh(rbRingGeo, this.rooftopBeaconRingMat);
    this.rooftopBeaconRing.position.y = 0.08;
    this.rooftopBeaconGroup.add(rbColMesh, this.rooftopBeaconRing);
    this.scene.add(this.rooftopBeaconGroup);

    // 7. Multiplayer Repeatable Side Mission Markers (Cyan/Emerald 'S' Beacons)
    const sideSpecs: {
      id: 'vip_taxi' | 'harbor_bounty' | 'stash_run';
      title: string;
      x: number;
      z: number;
      reward: number;
    }[] = [
      { id: 'vip_taxi', title: 'VIP Taxi Run', x: -18, z: 22, reward: 2500 },
      { id: 'harbor_bounty', title: 'Harbor Gang Bounty', x: 152, z: 95, reward: 4500 },
      { id: 'stash_run', title: 'Armored Stash Run', x: 64, z: -14, reward: 6500 },
    ];
    const sideColGeo = new THREE.CylinderGeometry(1.15, 1.35, 6.8, 20, 1, true);
    const sideColMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const sideRingGeo = new THREE.RingGeometry(1.5, 2.05, 28);
    sideRingGeo.rotateX(-Math.PI / 2);
    const sideRingMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    });
    this.mpSideDisposables.push(sideColGeo, sideColMat, sideRingGeo, sideRingMat);
    for (const s of sideSpecs) {
      const g = new THREE.Group();
      g.visible = false;
      g.position.set(s.x, this.world.query.getGroundHeight(s.x, s.z), s.z);
      const cm = new THREE.Mesh(sideColGeo, sideColMat);
      cm.position.y = 3.4;
      const rm = new THREE.Mesh(sideRingGeo, sideRingMat);
      rm.position.y = 0.08;
      g.add(cm, rm);
      this.scene.add(g);
      this.mpSideMarkers.push({ ...s, group: g, ring: rm });
    }

    this.mpSideObjectiveGroup = new THREE.Group();
    this.mpSideObjectiveGroup.visible = false;
    const objColGeo = new THREE.CylinderGeometry(2.2, 2.5, 9.0, 20, 1, true);
    const objColMat = new THREE.MeshBasicMaterial({
      color: 0x06b6d4,
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const objRingGeo = new THREE.RingGeometry(2.7, 3.4, 28);
    objRingGeo.rotateX(-Math.PI / 2);
    const objRingMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    });
    this.mpSideDisposables.push(objColGeo, objColMat, objRingGeo, objRingMat);
    const ocm = new THREE.Mesh(objColGeo, objColMat);
    ocm.position.y = 4.5;
    this.mpSideObjectiveRing = new THREE.Mesh(objRingGeo, objRingMat);
    this.mpSideObjectiveRing.position.y = 0.09;
    this.mpSideObjectiveGroup.add(ocm, this.mpSideObjectiveRing);
    this.scene.add(this.mpSideObjectiveGroup);

    this.missionMarkerDisposables.push(
      missionColGeo,
      missionColMat,
      missionRingGeo,
      missionRingMat,
      cpColGeo,
      this.tourCheckpointMat,
      cpRingGeo,
      this.tourCheckpointRingMat,
      kirsRingGeo,
      kirsRingMat,
      kirsColGeo,
      kirsColMat,
      rbColGeo,
      this.rooftopBeaconMat,
      rbRingGeo,
      this.rooftopBeaconRingMat,
    );
  }

  private seatTourPassengersInVehicle(car: Vehicle): void {
    const miggy = this.characterRigs.miggy;
    const zach = this.characterRigs.zach;
    const miggyState = this.protagonistStates.miggy;
    const zachState = this.protagonistStates.zach;

    for (const [rig, st, seat] of [
      [miggy, miggyState, car.rearPassengerSeat] as const,
      [zach, zachState, car.rearPassengerSeat2] as const,
    ]) {
      rig.stopRagdoll();
      rig.setWeaponPose('none', false, 0, false, 0);
      rig.root.parent?.remove(rig.root);
      seat.add(rig.root);
      rig.root.position.set(0, -0.32, 0);
      rig.root.rotation.set(0, 0, 0);
      rig.updateAnimation('drive', 0.016, 0, this.elapsed, 0, 0);
      st.vehicle = car;
      st.aircraft = null;
      st.locomotion = 'drive';
      st.pos.copy(car.pos);
      st.yaw = car.yaw;
    }
    this.tourVehicle = car;
  }

  private releaseTourPassengers(car: Vehicle | null): void {
    const w = this.world.query;
    const offsets: [CharacterId, -1 | 1, number][] = [
      ['miggy', -1, -0.75],
      ['zach', 1, -0.75],
    ];
    for (const [cid, side, backOff] of offsets) {
      const rig = this.characterRigs[cid];
      const st = this.protagonistStates[cid];
      rig.root.parent?.remove(rig.root);
      this.scene.add(rig.root);
      let ex = INDUSTRIAL_MISSION_POS.x + side * 2.2;
      let ez = INDUSTRIAL_MISSION_POS.z + backOff * 2.0;
      if (car) {
        const pt = car.getExitPosition(side);
        ex = pt.x - Math.sin(car.yaw) * 0.9;
        ez = pt.z - Math.cos(car.yaw) * 0.9;
      }
      const ey = w.getGroundHeight(ex, ez);
      st.vehicle = null;
      st.aircraft = null;
      st.locomotion = 'idle';
      st.pos.set(ex, ey, ez);
      st.yaw = car ? car.yaw : 0;
      rig.root.position.copy(st.pos);
      rig.root.rotation.set(0, st.yaw, 0);
      rig.updateAnimation('idle', 0.016, 0, this.elapsed, 0, ey);
    }
  }

  private findOrCreateTourVehicle(): Vehicle {
    if (this.playerVehicle && this.playerVehicle.hasRearSeats() && !this.playerVehicle.waterlogged) {
      return this.playerVehicle;
    }
    let best: Vehicle | null = null;
    let bestDist = 45;
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (!v.hasRearSeats() || v.waterlogged || (v.driver && v.driver !== 'player' && v.driver !== 'crew')) {
        continue;
      }
      const d = Math.hypot(v.pos.x - INDUSTRIAL_MISSION_POS.x, v.pos.z - INDUSTRIAL_MISSION_POS.z);
      if (d < bestDist) {
        bestDist = d;
        best = v;
      }
    }
    if (best) return best;
    return this.spawnVehicle('suv', 0x1e293b, 158, 144, -Math.PI * 0.5, 'parked');
  }

  private startReunionCutscene(): void {
    this.hideCorruptionCrewWeapons();
    this.clearActiveRobbers();
    this.kirsDialoguePhase = 'idle';
    this.cancelVehicleTransition();
    this.closeTalkChoice(false);
    this.weaponWheelOpen = false;
    this.characterWheelOpen = false;
    this.phoneOpen = false;
    this.rightMouseAim = false;
    this.virtualAim = false;
    this.leftMouseDown = false;
    this.virtualFire = false;
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.virtualThrottle = 0;
    this.virtualSteer = 0;
    this.virtualHandbrake = false;
    this.crouched = false;
    this.exerciseTimer = 0;
    this.exerciseKind = null;

    const tourCar = this.findOrCreateTourVehicle();
    if (this.playerVehicle) {
      this.playerVehicle.driverSeat.remove(this.playerRig.root);
      this.playerVehicle.driver = null;
      this.scene.add(this.playerRig.root);
      this.playerVehicle = null;
    }
    this.audio.setVehicleRadio('off', false, false);
    this.radioBannerTimer = 0;

    // Position the 4-door tour car cleanly beside the Eastside Yard reunion spot
    const carY = this.world.query.getGroundHeight(156.5, 145.5);
    tourCar.pos.set(156.5, carY, 145.5);
    tourCar.vel.set(0, 0, 0);
    tourCar.yaw = -Math.PI * 0.5;
    tourCar.driver = null;
    tourCar.aiMode = 'parked';
    tourCar.root.position.copy(tourCar.pos);
    tourCar.root.rotation.set(0, tourCar.yaw, 0);
    this.tourVehicle = tourCar;

    // Ensure Marc is active on foot & bring Miggy and Zach right in front of him
    if (this.activeCharacter !== 'marc') {
      this.playerRig.weaponMount.remove(this.weaponAttachment.root);
      this.activeCharacter = 'marc';
      this.playerRig = this.characterRigs.marc;
      this.playerRig.weaponMount.add(this.weaponAttachment.root);
    }
    this.equippedWeapon = 'fists';
    this.weaponAttachment.setEquipped('fists');
    this.weaponAttachment.root.visible = false;
    this.playerRig.setFirstPersonHidden(false);

    const w = this.world.query;
    for (const cid of CHARACTER_ORDER) {
      const rig = this.characterRigs[cid];
      rig.stopRagdoll();
      rig.setWeaponPose('none', false, 0, false, 0);
      rig.root.parent?.remove(rig.root);
      this.scene.add(rig.root);
    }

    const marcY = w.getGroundHeight(144.8, 148.2);
    const miggyY = w.getGroundHeight(150.6, 146.2);
    const zachY = w.getGroundHeight(151.0, 148.4);

    this.playerPos.set(144.8, marcY, 148.2);
    this.playerYaw = Math.atan2(148.5 - 144.8, 147.2 - 148.2);
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.set(0, this.playerYaw, 0);

    this.protagonistStates.miggy.vehicle = null;
    this.protagonistStates.miggy.aircraft = null;
    this.protagonistStates.miggy.pos.set(150.6, miggyY, 146.2);
    this.protagonistStates.miggy.yaw = Math.atan2(144.8 - 150.6, 148.2 - 146.2);
    this.characterRigs.miggy.root.position.copy(this.protagonistStates.miggy.pos);
    this.characterRigs.miggy.root.rotation.set(0, this.protagonistStates.miggy.yaw, 0);

    this.protagonistStates.zach.vehicle = null;
    this.protagonistStates.zach.aircraft = null;
    this.protagonistStates.zach.pos.set(151.0, zachY, 148.4);
    this.protagonistStates.zach.yaw = Math.atan2(144.8 - 151.0, 148.2 - 148.4);
    this.characterRigs.zach.root.position.copy(this.protagonistStates.zach.pos);
    this.characterRigs.zach.root.rotation.set(0, this.protagonistStates.zach.yaw, 0);

    this.industrialTourPhase = 'cutscene';
    this.missionMarkerGroup.visible = false;
    this.reunionCutsceneTime = 0;
    this.reunionBeat1 = false;
    this.reunionBeat2 = false;
    this.reunionBeat3 = false;
    this.reunionBeat4 = false;
    this.reunionBeat5 = false;
    this.reunionBeatTriggeredAt = 0;
    this.reunionHugDone = false;
    this.reunionTalkDone = false;
    this.reunionBoardStart = 10.3;
    this.reunionHugActive = false;
    this.reunionMiggySeated = false;
    this.reunionZachSeated = false;
    this.reunionMarcSeated = false;
    this.activeSpeeches.length = 0;
    this.audio.stopAllVoice();
    this.audio.updateContinuous(false, 0, 0, false, 0, this.elapsed);

    this.camPos.set(147.8, 2.35, 154.2);
    this.camTarget.set(148.2, 1.25, 147.2);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);
    this.emitHud();
  }

  private finishReunionCutscene(): void {
    if (this.industrialTourPhase !== 'cutscene') return;
    const car = this.tourVehicle ?? this.findOrCreateTourVehicle();
    this.tourVehicle = car;

    const marc = this.characterRigs.marc;
    marc.stopRagdoll();
    marc.setWeaponPose('none', false, 0, false, 0);
    marc.root.parent?.remove(marc.root);
    car.driverSeat.add(marc.root);
    marc.root.position.set(0, -0.32, 0);
    marc.root.rotation.set(0, 0, 0);
    marc.updateAnimation('drive', 0.016, 0, this.elapsed, 0, 0);

    car.driver = 'player';
    car.aiMode = 'parked';
    car.setDriverDoorAngle(0);
    this.playerVehicle = car;
    this.playerPos.copy(car.pos);
    this.playerYaw = car.yaw;
    this.playerLocomotion = 'drive';
    this.playerGrounded = true;

    this.seatTourPassengersInVehicle(car);

    this.industrialTourPhase = 'tour';
    this.tourLap = 1;
    this.tourCheckpointIdx = 0;
    this.tourCheckpointGroup.visible = true;
    this.activeSpeeches.length = 0;
    this.audio.stopAllVoice();

    if (car.radioStation !== 'off') {
      this.lastActiveRadioStation = car.radioStation;
    }
    this.audio.setVehicleRadio(car.radioStation, true, false);
    this.radioBannerTimer = 2.8;

    this.camYaw = car.yaw;
    this.camPitch = 0.25;
    this.snapCameraToPlayer();
    this.showToast('Circle San Palma Bay 2 times with Miggy & Zach!');
    this.emitHud();
  }

  private updateReunionCutscene(dt: number): void {
    this.reunionCutsceneTime += dt;
    const t = this.reunionCutsceneTime;
    const w = this.world.query;
    const car = this.tourVehicle ?? this.findOrCreateTourVehicle();
    this.tourVehicle = car;

    const marc = this.characterRigs.marc;
    const miggy = this.characterRigs.miggy;
    const zach = this.characterRigs.zach;
    const miggySt = this.protagonistStates.miggy;
    const zachSt = this.protagonistStates.zach;

    // Keep speech bubbles attached to moving heads
    for (let i = this.activeSpeeches.length - 1; i >= 0; i--) {
      const s = this.activeSpeeches[i];
      if (this.stepSpeechEntry(s)) {
        this.activeSpeeches.splice(i, 1);
      } else if (s.speakerId === -101) {
        const p = this.reunionMarcSeated ? car.pos : this.playerPos;
        s.worldX = p.x;
        s.worldY = p.y + 1.95;
        s.worldZ = p.z;
      } else if (s.speakerId === -102) {
        const p = this.reunionMiggySeated ? car.pos : miggySt.pos;
        s.worldX = p.x;
        s.worldY = p.y + 1.95;
        s.worldZ = p.z;
      } else if (s.speakerId === -103) {
        const p = this.reunionZachSeated ? car.pos : zachSt.pos;
        s.worldX = p.x;
        s.worldY = p.y + 1.95;
        s.worldZ = p.z;
      }
    }

    const moveRigToward = (
      rig: HumanoidRig,
      pos: THREE.Vector3,
      yawRef: { yaw: number },
      tx: number,
      tz: number,
      speed: number,
      timeOffset: number,
      talking: boolean,
    ): boolean => {
      const dx = tx - pos.x;
      const dz = tz - pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.14) {
        const step = Math.min(dist, speed * dt);
        pos.x += (dx / dist) * step;
        pos.z += (dz / dist) * step;
        pos.y = w.getGroundHeight(pos.x, pos.z);
        yawRef.yaw = dampAngle(yawRef.yaw, Math.atan2(dx, dz), 12, dt);
        rig.root.position.copy(pos);
        rig.root.rotation.set(0, yawRef.yaw, 0);
        rig.updateAnimation(speed > 3.2 ? 'run' : 'walk', dt, speed, this.elapsed + timeOffset, 0, pos.y, talking);
        return false;
      }
      pos.y = w.getGroundHeight(pos.x, pos.z);
      rig.root.position.copy(pos);
      rig.root.rotation.set(0, yawRef.yaw, 0);
      return true;
    };

    if (t < 1.8) {
      // Phase 1: Marc walks up, Zach & Miggy run/walk straight toward Marc for a hug
      const mYaw = { yaw: this.playerYaw };
      moveRigToward(marc, this.playerPos, mYaw, 147.6, 147.2, 2.35, 0, false);
      this.playerYaw = mYaw.yaw;

      const migYaw = { yaw: miggySt.yaw };
      moveRigToward(miggy, miggySt.pos, migYaw, 148.32, 146.78, 2.95, 0.2, false);
      miggySt.yaw = migYaw.yaw;

      const zachYaw = { yaw: zachSt.yaw };
      moveRigToward(zach, zachSt.pos, zachYaw, 148.32, 147.62, 2.95, 0.4, false);
      zachSt.yaw = zachYaw.yaw;
    } else if (!this.reunionHugDone) {
      // Phase 2: Group Hug! Wait until hug lines finish speaking before breaking hug
      this.reunionHugActive = true;
      const mYaw = { yaw: this.playerYaw };
      const marcAt = moveRigToward(marc, this.playerPos, mYaw, 147.78, 147.2, 2.2, 0, this.elapsed < this.protagonistTalkUntil.marc);
      this.playerYaw = dampAngle(mYaw.yaw, Math.atan2(148.35 - this.playerPos.x, 147.2 - this.playerPos.z), 12, dt);
      marc.root.rotation.set(0, this.playerYaw, 0);
      if (marcAt) {
        marc.updateAnimation('idle', dt, 0, this.elapsed, 0, this.playerPos.y, this.elapsed < this.protagonistTalkUntil.marc, false, false, null, 'car', true);
      }

      const migYaw = { yaw: miggySt.yaw };
      const migAt = moveRigToward(miggy, miggySt.pos, migYaw, 148.3, 146.85, 2.4, 0.2, this.elapsed < this.protagonistTalkUntil.miggy);
      miggySt.yaw = dampAngle(migYaw.yaw, Math.atan2(this.playerPos.x - miggySt.pos.x, this.playerPos.z - miggySt.pos.z), 12, dt);
      miggy.root.rotation.set(0, miggySt.yaw, 0);
      if (migAt) {
        miggy.updateAnimation('idle', dt, 0, this.elapsed + 0.2, 0, miggySt.pos.y, this.elapsed < this.protagonistTalkUntil.miggy, false, false, null, 'car', true);
      }

      const zachYaw = { yaw: zachSt.yaw };
      const zachAt = moveRigToward(zach, zachSt.pos, zachYaw, 148.3, 147.55, 2.4, 0.4, this.elapsed < this.protagonistTalkUntil.zach);
      zachSt.yaw = dampAngle(zachYaw.yaw, Math.atan2(this.playerPos.x - zachSt.pos.x, this.playerPos.z - zachSt.pos.z), 12, dt);
      zach.root.rotation.set(0, zachSt.yaw, 0);
      if (zachAt) {
        zach.updateAnimation('idle', dt, 0, this.elapsed + 0.4, 0, zachSt.pos.y, this.elapsed < this.protagonistTalkUntil.zach, false, false, null, 'car', true);
      }

      if (t >= 2.0 && !this.reunionBeat1) {
        this.reunionBeat1 = true;
        this.reunionBeatTriggeredAt = this.elapsed;
        this.speakLine(
          -102,
          'Miggy & Zach',
          'We miss you my friend, welcome back!',
          'gangster',
          miggySt.pos.x,
          miggySt.pos.y + 1.95,
          miggySt.pos.z,
          2.3,
          true,
          true,
          'male',
          'miggy',
        );
      }

      const sinceBeat = this.elapsed - this.reunionBeatTriggeredAt;
      if (
        this.reunionBeat1 &&
        !this.reunionBeat2 &&
        sinceBeat >= 1.5 &&
        (!this.audio.isSpeakingVoice() || sinceBeat >= 4.2)
      ) {
        this.reunionBeat2 = true;
        this.reunionBeatTriggeredAt = this.elapsed;
        this.speakProtagonist('marc', 'Yo I also miss you all guys!', true, 2.1, 'gangster');
      }

      if (
        this.reunionBeat2 &&
        sinceBeat >= 1.4 &&
        (!this.audio.isSpeakingVoice() || sinceBeat >= 3.8)
      ) {
        this.reunionHugDone = true;
        this.reunionHugActive = false;
        this.reunionBeatTriggeredAt = this.elapsed;
      }
    } else if (!this.reunionTalkDone) {
      // Phase 3: Break hug slightly & talk about taking a ride around the city
      this.reunionHugActive = false;
      const mYaw = { yaw: this.playerYaw };
      const marcAt = moveRigToward(marc, this.playerPos, mYaw, 147.3, 147.2, 1.8, 0, this.elapsed < this.protagonistTalkUntil.marc);
      this.playerYaw = dampAngle(mYaw.yaw, Math.atan2(148.8 - this.playerPos.x, 147.2 - this.playerPos.z), 10, dt);
      marc.root.rotation.set(0, this.playerYaw, 0);
      if (marcAt) {
        marc.updateAnimation('idle', dt, 0, this.elapsed, 0, this.playerPos.y, this.elapsed < this.protagonistTalkUntil.marc);
      }

      const migYaw = { yaw: miggySt.yaw };
      const migAt = moveRigToward(miggy, miggySt.pos, migYaw, 148.8, 146.5, 1.8, 0.2, this.elapsed < this.protagonistTalkUntil.miggy);
      miggySt.yaw = dampAngle(migYaw.yaw, Math.atan2(this.playerPos.x - miggySt.pos.x, this.playerPos.z - miggySt.pos.z), 10, dt);
      miggy.root.rotation.set(0, miggySt.yaw, 0);
      if (migAt) {
        miggy.updateAnimation('idle', dt, 0, this.elapsed + 0.2, 0, miggySt.pos.y, this.elapsed < this.protagonistTalkUntil.miggy);
      }

      const zachYaw = { yaw: zachSt.yaw };
      const zachAt = moveRigToward(zach, zachSt.pos, zachYaw, 148.8, 147.9, 1.8, 0.4, this.elapsed < this.protagonistTalkUntil.zach);
      zachSt.yaw = dampAngle(zachYaw.yaw, Math.atan2(this.playerPos.x - zachSt.pos.x, this.playerPos.z - zachSt.pos.z), 10, dt);
      zach.root.rotation.set(0, zachSt.yaw, 0);
      if (zachAt) {
        zach.updateAnimation('idle', dt, 0, this.elapsed + 0.4, 0, zachSt.pos.y, this.elapsed < this.protagonistTalkUntil.zach);
      }

      const sinceBeat = this.elapsed - this.reunionBeatTriggeredAt;
      if (!this.reunionBeat3 && sinceBeat >= 0.25) {
        this.reunionBeat3 = true;
        this.reunionBeatTriggeredAt = this.elapsed;
        this.speakProtagonist(
          'miggy',
          'Anyways can you give us a ride too, let me see all the towns and cities!',
          true,
          2.9,
          'gangster',
        );
      } else if (
        this.reunionBeat3 &&
        !this.reunionBeat4 &&
        sinceBeat >= 1.8 &&
        (!this.audio.isSpeakingVoice() || sinceBeat >= 6.2)
      ) {
        this.reunionBeat4 = true;
        this.reunionBeatTriggeredAt = this.elapsed;
        this.speakProtagonist('marc', 'Sure! Wanna go for a ride guys?', true, 2.0, 'gangster');
      } else if (
        this.reunionBeat4 &&
        !this.reunionBeat5 &&
        sinceBeat >= 1.4 &&
        (!this.audio.isSpeakingVoice() || sinceBeat >= 4.0)
      ) {
        this.reunionBeat5 = true;
        this.reunionBeatTriggeredAt = this.elapsed;
        this.speakLine(
          -103,
          'Miggy & Zach',
          'Yes!',
          'gangster',
          zachSt.pos.x,
          zachSt.pos.y + 1.95,
          zachSt.pos.z,
          1.5,
          true,
          true,
          'male',
          'zach',
        );
      } else if (
        this.reunionBeat5 &&
        sinceBeat >= 1.0 &&
        (!this.audio.isSpeakingVoice() || sinceBeat >= 2.6)
      ) {
        this.reunionTalkDone = true;
        this.reunionBoardStart = t;
      }
    } else {
      // Phase 4: Miggy and Zach climb into the back seats, Marc gets in driver seat
      const boardT = t - this.reunionBoardStart;
      const backLeftDoor = car.getExitPosition(-1);
      backLeftDoor.x -= Math.sin(car.yaw) * 0.85;
      backLeftDoor.z -= Math.cos(car.yaw) * 0.85;
      const backRightDoor = car.getExitPosition(1);
      backRightDoor.x -= Math.sin(car.yaw) * 0.85;
      backRightDoor.z -= Math.cos(car.yaw) * 0.85;
      const driverDoor = car.getExitPosition(1);

      if (!this.reunionMiggySeated) {
        const mdx = backLeftDoor.x - miggySt.pos.x;
        const mdz = backLeftDoor.z - miggySt.pos.z;
        const md = Math.hypot(mdx, mdz);
        if (boardT >= 1.9 || md < 0.72) {
          this.reunionMiggySeated = true;
          this.scene.remove(miggy.root);
          car.rearPassengerSeat.add(miggy.root);
          miggy.root.position.set(0, -0.32, 0);
          miggy.root.rotation.set(0, 0, 0);
          miggy.updateAnimation('drive', 0.016, 0, this.elapsed, 0, 0);
          this.audio.playCarDoor();
        } else {
          const mYaw = { yaw: miggySt.yaw };
          moveRigToward(miggy, miggySt.pos, mYaw, backLeftDoor.x, backLeftDoor.z, 4.3, 0.1, false);
          miggySt.yaw = mYaw.yaw;
        }
      } else {
        miggy.updateAnimation('drive', dt, 0, this.elapsed, 0, 0);
      }

      if (!this.reunionZachSeated) {
        const zdx = backRightDoor.x - zachSt.pos.x;
        const zdz = backRightDoor.z - zachSt.pos.z;
        const zd = Math.hypot(zdx, zdz);
        if (boardT >= 2.1 || zd < 0.72) {
          this.reunionZachSeated = true;
          this.scene.remove(zach.root);
          car.rearPassengerSeat2.add(zach.root);
          zach.root.position.set(0, -0.32, 0);
          zach.root.rotation.set(0, 0, 0);
          zach.updateAnimation('drive', 0.016, 0, this.elapsed, 0, 0);
          this.audio.playCarDoor();
        } else {
          const zYaw = { yaw: zachSt.yaw };
          moveRigToward(zach, zachSt.pos, zYaw, backRightDoor.x, backRightDoor.z, 4.3, 0.3, false);
          zachSt.yaw = zYaw.yaw;
        }
      } else {
        zach.updateAnimation('drive', dt, 0, this.elapsed, 0, 0);
      }

      if (!this.reunionMarcSeated) {
        const cdx = driverDoor.x - this.playerPos.x;
        const cdz = driverDoor.z - this.playerPos.z;
        const cd = Math.hypot(cdx, cdz);
        if (boardT >= 2.35 || cd < 0.72) {
          this.reunionMarcSeated = true;
          this.scene.remove(marc.root);
          car.driverSeat.add(marc.root);
          marc.root.position.set(0, -0.32, 0);
          marc.root.rotation.set(0, 0, 0);
          marc.updateAnimation('drive', 0.016, 0, this.elapsed, 0, 0);
          this.audio.playCarDoor();
        } else {
          const mYaw = { yaw: this.playerYaw };
          moveRigToward(marc, this.playerPos, mYaw, driverDoor.x, driverDoor.z, 4.4, 0, false);
          this.playerYaw = mYaw.yaw;
        }
      } else {
        marc.updateAnimation('drive', dt, 0, this.elapsed, 0, 0);
      }

      if (boardT >= 2.85) {
        this.finishReunionCutscene();
        return;
      }
    }

    // Cinematic camera framing during reunion cutscene
    const desiredEye = this._v1;
    const desiredLook = this._v2;
    if (!this.reunionHugDone) {
      const k = THREE.MathUtils.smoothstep(t, 0, 5.2);
      desiredEye.set(
        THREE.MathUtils.lerp(147.6, 146.2, k),
        THREE.MathUtils.lerp(2.25, 1.78, k),
        THREE.MathUtils.lerp(153.6, 150.6, k),
      );
      desiredLook.set(148.1, 1.25, 147.2);
    } else if (!this.reunionTalkDone) {
      const k = THREE.MathUtils.smoothstep(t, 5.2, 11.5);
      desiredEye.set(
        THREE.MathUtils.lerp(146.2, 149.2, k),
        1.85,
        THREE.MathUtils.lerp(150.6, 151.4, k),
      );
      desiredLook.set(148.1, 1.28, 147.2);
    } else {
      const k = THREE.MathUtils.smoothstep(t - this.reunionBoardStart, 0, 2.85);
      desiredEye.set(
        THREE.MathUtils.lerp(149.2, 152.5, k),
        THREE.MathUtils.lerp(1.9, 2.6, k),
        THREE.MathUtils.lerp(151.4, 152.8, k),
      );
      desiredLook.set(car.pos.x, car.pos.y + 1.0, car.pos.z);
    }

    this.camPos.x = THREE.MathUtils.damp(this.camPos.x, desiredEye.x, 5.2, dt);
    this.camPos.y = THREE.MathUtils.damp(this.camPos.y, desiredEye.y, 5.2, dt);
    this.camPos.z = THREE.MathUtils.damp(this.camPos.z, desiredEye.z, 5.2, dt);
    this.camTarget.x = THREE.MathUtils.damp(this.camTarget.x, desiredLook.x, 7.0, dt);
    this.camTarget.y = THREE.MathUtils.damp(this.camTarget.y, desiredLook.y, 7.0, dt);
    this.camTarget.z = THREE.MathUtils.damp(this.camTarget.z, desiredLook.z, 7.0, dt);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);

    const atmo = this.atmosphere.update(
      dt,
      this.elapsed,
      this.camTarget,
      false,
      this.scene,
      this.renderer,
      this.sunLight,
      this.hemiLight,
      this.rimLight,
      () => {},
      (strength) => this.audio.playThunder(strength),
    );
    this.lastAtmo = atmo;
    this.world.updateWater(this.elapsed);
    this.world.updateAtmosphere(atmo.nightFactor, atmo.wetness, atmo.waterColor);
    this.sunLight.target.position.copy(this.camTarget);
    this.sunLight.target.updateMatrixWorld();

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= this.hudEmitInterval) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private updateIndustrialTourMission(dt: number): void {
    if (this.multiplayerMode) {
      this.missionMarkerGroup.visible = false;
      return;
    }
    // Animate golden mission marker when available
    this.missionMarkerGroup.visible = this.industrialTourPhase === 'available';
    if (this.missionMarkerGroup.visible) {
      this.missionMarkerRing.rotation.z = this.elapsed * 1.4;
      const pulse = 1 + Math.sin(this.elapsed * 3.5) * 0.08;
      this.missionMarkerRing.scale.set(pulse, pulse, 1);

      if (
        !this.wasted &&
        !this.playerAircraft &&
        Math.hypot(
          this.playerPos.x - INDUSTRIAL_MISSION_POS.x,
          this.playerPos.z - INDUSTRIAL_MISSION_POS.z,
        ) < 4.8
      ) {
        this.startReunionCutscene();
        return;
      }
    }

    if (this.industrialTourPhase === 'tour') {
      const cp = TOUR_CHECKPOINTS[this.tourCheckpointIdx];
      if (!cp) return;
      this.tourCheckpointGroup.visible = true;
      const cpY = this.world.query.getGroundHeight(cp.x, cp.z);
      this.tourCheckpointGroup.position.set(cp.x, cpY, cp.z);
      this.tourCheckpointMat.color.setHex(0x06b6d4);
      this.tourCheckpointRingMat.color.setHex(0x22d3ee);
      const s = 1 + Math.sin(this.elapsed * 4.2) * 0.08;
      this.tourCheckpointRing.scale.set(s, s, 1);

      if (Math.hypot(this.playerPos.x - cp.x, this.playerPos.z - cp.z) < 15.0) {
        this.tourCheckpointIdx++;
        if (this.tourCheckpointIdx >= TOUR_CHECKPOINTS.length) {
          if (this.tourLap < 2) {
            this.tourLap = 2;
            this.tourCheckpointIdx = 0;
            this.audio.playCheckpointChime(true);
            this.showToast('Lap 1 Complete! Circle San Palma Bay one more time!');
            this.speakProtagonist(
              'miggy',
              'San Palma looks insane! One more lap around the whole city!',
              true,
              2.6,
              'gangster',
            );
          } else {
            this.industrialTourPhase = 'finish';
            this.audio.playCheckpointChime(true);
            this.showToast('2 Laps Complete! Head to the Check Marker in Eastside Industrial!');
            this.speakProtagonist(
              'zach',
              'Whole map cleared twice! Pull into the check marker in Eastside!',
              true,
              2.6,
              'gangster',
            );
          }
        } else {
          this.audio.playCheckpointChime(false);
        }
      }
    } else if (this.industrialTourPhase === 'finish') {
      this.tourCheckpointGroup.visible = true;
      const fy = this.world.query.getGroundHeight(
        INDUSTRIAL_MISSION_POS.x,
        INDUSTRIAL_MISSION_POS.z,
      );
      this.tourCheckpointGroup.position.set(
        INDUSTRIAL_MISSION_POS.x,
        fy,
        INDUSTRIAL_MISSION_POS.z,
      );
      this.tourCheckpointMat.color.setHex(0x10b981);
      this.tourCheckpointRingMat.color.setHex(0x34d399);
      const s = 1 + Math.sin(this.elapsed * 5.0) * 0.1;
      this.tourCheckpointRing.scale.set(s, s, 1);

      if (
        Math.hypot(
          this.playerPos.x - INDUSTRIAL_MISSION_POS.x,
          this.playerPos.z - INDUSTRIAL_MISSION_POS.z,
        ) < 9.0
      ) {
        this.industrialTourPhase = 'completed';
        this.tourCheckpointGroup.visible = false;
        this.releaseTourPassengers(this.playerVehicle ?? this.tourVehicle);
        this.tourVehicle = null;
        if (this.corruptionPhase === 'available') {
          this.skylineCrewStaged = true;
        }

        this.cash += 100;
        this.respect += 25;
        this.audio.playMissionPassed();
        this.missionRewardBanner = {
          title: 'EASTSIDE REUNION COMPLETE',
          respectText: 'RESPECT +',
          cashBonus: 100,
        };
        this.missionRewardTimer = 6.0;
        this.showToast('Mission Passed! Respect + & +$100 Bonus');
        this.speakProtagonist(
          'marc',
          'Good rolling with you guys again. Anytime.',
          true,
          2.6,
          'gangster',
        );
      }
    } else {
      this.tourCheckpointGroup.visible = false;
    }

    // Keep unused dt referenced safely
    void dt;
  }

  private hideCorruptionCrewWeapons(): void {
    if (this.corruptionMarcWeapon) {
      this.corruptionMarcWeapon.root.parent?.remove(this.corruptionMarcWeapon.root);
      this.corruptionMarcWeapon.root.visible = false;
    }
    if (this.corruptionZachWeapon) {
      this.corruptionZachWeapon.root.parent?.remove(this.corruptionZachWeapon.root);
      this.corruptionZachWeapon.root.visible = false;
    }
    if (this.corruptionMiggyWeapon) {
      this.corruptionMiggyWeapon.root.parent?.remove(this.corruptionMiggyWeapon.root);
      this.corruptionMiggyWeapon.root.visible = false;
    }
  }

  private clearCorruptedAttackers(): void {
    for (let i = this.pedestrians.length - 1; i >= 0; i--) {
      const p = this.pedestrians[i];
      if (!p.isCorruptedAttacker) continue;
      if (p.weaponAttachment) {
        p.rig.weaponMount.remove(p.weaponAttachment.root);
        p.weaponAttachment.dispose();
      }
      this.scene.remove(p.rig.root);
      this.scene.remove(p.rig.ragdollGroup);
      p.rig.dispose();
      this.pedestrians.splice(i, 1);
    }
  }

  private spawnCorruptedAttacker(
    x: number,
    z: number,
    yaw: number,
    stage: 'ambush' | 'patrol',
    idx: number,
  ): Pedestrian {
    const id = this.nextCorruptedId++;
    const isFemale = idx % 4 === 3;
    const appearance: HumanoidAppearance = {
      skinColor: idx % 3 === 0 ? 0xe0ac69 : idx % 2 === 0 ? 0xc68642 : 0xf1c27d,
      shirtColor: idx % 2 === 0 ? 0x18181b : 0x7f1d1d,
      pantsColor: 0x090d16,
      shoeColor: 0x0f172a,
      hairColor: 0x171717,
      gender: isFemale ? 'female' : 'male',
      hairStyle: isFemale ? 'ponytail' : 'short',
      hasSunglasses: true,
    };
    const rig = new HumanoidRig(
      appearance,
      this.textures.contactShadow,
      this.shouldCastShadows(),
    );
    const py = this.world.query.getGroundHeight(x, z);
    rig.root.position.set(x, py, z);
    rig.root.rotation.y = yaw;

    const gunId: WeaponId = idx % 2 === 0 ? 'smg' : 'pistol';
    const gunAttach = new WeaponRigAttachment();
    gunAttach.setEquipped(gunId);
    gunAttach.root.visible = true;
    rig.weaponMount.add(gunAttach.root);
    rig.setWeaponPose(WEAPON_SPECS[gunId].holdMode, false, 0, false, 0);

    this.scene.add(rig.root);
    this.scene.add(rig.ragdollGroup);

    const hp = stage === 'ambush' ? 105 : 88;
    const ped: Pedestrian = {
      id,
      rig,
      gender: rig.gender,
      pos: new THREE.Vector3(x, py, z),
      vel: new THREE.Vector3(),
      yaw,
      targetYaw: yaw,
      speed: 2.4,
      state: 'walk',
      panicTimer: 0,
      wanderTimer: 2 + (idx % 3),
      getUpTimer: 0,
      alive: true,
      hitCooldown: 0,
      talkCooldown: 99,
      talkPauseTimer: 0,
      convoPartnerId: null,
      isActivelySpeakingUntil: 0,
      stationary: false,
      hp,
      maxHp: hp,
      weaponAttachment: gunAttach,
      equippedGun: gunId,
      fireCooldown: 0.7 + (idx % 3) * 0.28,
      isCorruptedAttacker: true,
      corruptionStage: stage,
    };
    this.pedestrians.push(ped);
    return ped;
  }

  private ensureCorruptionCar(): Vehicle {
    if (this.corruptionCar && !this.corruptionCar.waterlogged) {
      return this.corruptionCar;
    }
    this.corruptionCar = this.spawnVehicle('suv', 0x0f172a, 90, -193, Math.PI * 0.5, 'parked');
    return this.corruptionCar;
  }

  private stageSkylineCrewPositions(): void {
    const car = this.ensureCorruptionCar();
    const w = this.world.query;
    const fx = Math.sin(car.yaw);
    const fz = Math.cos(car.yaw);
    // Left side of vehicle in local space (+X in car frame -> North -Z when car faces East)
    const lx = Math.cos(car.yaw);
    const lz = -Math.sin(car.yaw);
    // Facing across the car shield toward the right side (-X in car frame -> South yaw=0)
    const rightFacingYaw = normalizeAngle(car.yaw - Math.PI * 0.5);

    const miggySt = this.protagonistStates.miggy;
    const zachSt = this.protagonistStates.zach;
    const miggyRig = this.characterRigs.miggy;
    const zachRig = this.characterRigs.zach;

    if (!miggySt.vehicle && !miggySt.aircraft) {
      const mx = car.pos.x - fx * 1.1 + lx * 2.0;
      const mz = car.pos.z - fz * 1.1 + lz * 2.0;
      const my = w.getGroundHeight(mx, mz);
      miggySt.pos.set(mx, my, mz);
      miggySt.yaw = rightFacingYaw;
      miggySt.locomotion = 'crouch';
      miggyRig.root.position.copy(miggySt.pos);
      miggyRig.root.rotation.set(0, miggySt.yaw, 0);
      if (this.corruptionMiggyWeapon) {
        if (this.corruptionMiggyWeapon.root.parent !== miggyRig.weaponMount) {
          this.corruptionMiggyWeapon.setEquipped('rifle');
          miggyRig.weaponMount.add(this.corruptionMiggyWeapon.root);
        }
        this.corruptionMiggyWeapon.root.visible = true;
      }
      miggyRig.setWeaponPose('twoHand', true, 0.04, false, 0);
    }

    if (!zachSt.vehicle && !zachSt.aircraft) {
      const zx = car.pos.x + fx * 0.8 + lx * 2.0;
      const zz = car.pos.z + fz * 0.8 + lz * 2.0;
      const zy = w.getGroundHeight(zx, zz);
      zachSt.pos.set(zx, zy, zz);
      zachSt.yaw = rightFacingYaw;
      zachSt.locomotion = 'crouch';
      zachRig.root.position.copy(zachSt.pos);
      zachRig.root.rotation.set(0, zachSt.yaw, 0);
      if (this.corruptionZachWeapon) {
        if (this.corruptionZachWeapon.root.parent !== zachRig.weaponMount) {
          this.corruptionZachWeapon.setEquipped('smg');
          zachRig.weaponMount.add(this.corruptionZachWeapon.root);
        }
        this.corruptionZachWeapon.root.visible = true;
      }
      zachRig.setWeaponPose('twoHand', true, 0.04, false, 0);
    }
  }

  private resetCorruptionMissionToAvailable(): void {
    this.clearCorruptedAttackers();
    this.hideCorruptionCrewWeapons();
    this.releaseTourPassengers(this.corruptionCar);
    this.corruptionPhase = 'available';
    this.skylineCrewStaged = true;
    const car = this.ensureCorruptionCar();
    const gy = this.world.query.getGroundHeight(90, -193);
    car.pos.set(90, gy, -193);
    car.vel.set(0, 0, 0);
    car.yaw = Math.PI * 0.5;
    car.driver = null;
    car.aiMode = 'parked';
    car.root.position.copy(car.pos);
    car.root.rotation.set(0, car.yaw, 0);
    this.stageSkylineCrewPositions();
  }

  private seatCorruptionCrewInVehicle(car: Vehicle): void {
    const miggy = this.characterRigs.miggy;
    const zach = this.characterRigs.zach;
    const miggySt = this.protagonistStates.miggy;
    const zachSt = this.protagonistStates.zach;

    miggy.stopRagdoll();
    miggy.root.parent?.remove(miggy.root);
    car.passengerSeat.add(miggy.root);
    miggy.root.position.set(0, -0.32, 0);
    miggy.root.rotation.set(0, 0, 0);
    if (this.corruptionMiggyWeapon) {
      this.corruptionMiggyWeapon.setEquipped('smg');
      if (this.corruptionMiggyWeapon.root.parent !== miggy.weaponMount) {
        miggy.weaponMount.add(this.corruptionMiggyWeapon.root);
      }
      this.corruptionMiggyWeapon.root.visible = true;
    }
    miggy.setWeaponPose('twoHand', false, 0, false, 0);
    miggy.updateAnimation('drive', 0.016, 0, this.elapsed, 0, 0);
    miggySt.vehicle = car;
    miggySt.aircraft = null;
    miggySt.locomotion = 'drive';
    miggySt.pos.copy(car.pos);
    miggySt.yaw = car.yaw;

    zach.stopRagdoll();
    zach.setWeaponPose('none', false, 0, false, 0);
    zach.root.parent?.remove(zach.root);
    car.rearPassengerSeat2.add(zach.root);
    zach.root.position.set(0, -0.32, 0);
    zach.root.rotation.set(0, 0, 0);
    zach.updateAnimation('drive', 0.016, 0, this.elapsed, 0, 0);
    zachSt.vehicle = car;
    zachSt.aircraft = null;
    zachSt.locomotion = 'drive';
    zachSt.pos.copy(car.pos);
    zachSt.yaw = car.yaw;
  }

  private switchActiveCharacterSilent(id: CharacterId): void {
    if (this.activeCharacter === id) return;
    const prevId = this.activeCharacter;
    const oldRig = this.playerRig;
    const newRig = this.characterRigs[id];
    const nextSpec = CHARACTER_SPECS[id];

    oldRig.setFirstPersonHidden(false);
    oldRig.weaponMount.remove(this.weaponAttachment.root);
    oldRig.setWeaponPose('none', false, 0, false, 0);

    const prevSt = this.protagonistStates[prevId];
    prevSt.pos.copy(this.playerPos);
    prevSt.yaw = this.playerYaw;
    prevSt.vel.set(0, 0, 0);
    prevSt.grounded = this.playerGrounded;
    prevSt.health = this.health;
    prevSt.stamina = this.stamina;
    prevSt.equippedWeapon = this.equippedWeapon;
    prevSt.vehicle = this.playerVehicle;
    prevSt.aircraft = this.playerAircraft;
    prevSt.locomotion = this.playerLocomotion;

    this.activeCharacter = id;
    this.playerRig = newRig;
    newRig.stopRagdoll();
    newRig.setFitnessLevel(this.characterFitness[id]);
    newRig.setClothingStyle(this.characterClothes[id]);
    newRig.setFirstPersonHidden(this.firstPerson);
    newRig.weaponMount.add(this.weaponAttachment.root);

    this.maxHealth = nextSpec.maxHealth;
    this.health = nextSpec.maxHealth;
    this.stamina = 100;
  }

  private startCorruptionCutscene(): void {
    this.cancelVehicleTransition();
    this.closeTalkChoice(false);
    this.weaponWheelOpen = false;
    this.characterWheelOpen = false;
    this.phoneOpen = false;
    this.rightMouseAim = false;
    this.virtualAim = false;
    this.leftMouseDown = false;
    this.virtualFire = false;
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.virtualThrottle = 0;
    this.virtualSteer = 0;
    this.virtualHandbrake = false;
    this.crouched = false;
    this.exerciseTimer = 0;
    this.exerciseKind = null;
    this.wantedLevel = 0;
    this.wantedCooldown = 0;

    const car = this.ensureCorruptionCar();
    if (this.playerVehicle) {
      this.playerVehicle.driverSeat.remove(this.playerRig.root);
      this.playerVehicle.driver = null;
      this.scene.add(this.playerRig.root);
      this.playerVehicle = null;
    }
    this.audio.setVehicleRadio('off', false, false);
    this.radioBannerTimer = 0;

    const w = this.world.query;
    const carY = w.getGroundHeight(90, -193);
    car.pos.set(90, carY, -193);
    car.vel.set(0, 0, 0);
    car.yaw = Math.PI * 0.5;
    car.driver = null;
    car.aiMode = 'parked';
    car.setDriverDoorAngle(0);
    car.root.position.copy(car.pos);
    car.root.rotation.set(0, car.yaw, 0);

    // Ensure Marc is active for the opening Skyline confrontation before switching to Miggy
    this.switchActiveCharacterSilent('marc');
    this.equippedWeapon = 'fists';
    this.weaponAttachment.setEquipped('fists');
    this.weaponAttachment.root.visible = false;
    this.playerRig.setFirstPersonHidden(false);

    for (const cid of CHARACTER_ORDER) {
      const rig = this.characterRigs[cid];
      rig.stopRagdoll();
      rig.root.parent?.remove(rig.root);
      this.scene.add(rig.root);
      this.protagonistStates[cid].vehicle = null;
      this.protagonistStates[cid].aircraft = null;
    }

    // Crew hides crouched on the LEFT side (-Z) of the SUV, using the car as a shield while facing RIGHT (+Z, yaw=0)
    const marcY = w.getGroundHeight(92.0, -194.85);
    const miggyY = w.getGroundHeight(88.8, -195.0);
    const zachY = w.getGroundHeight(90.6, -195.0);

    this.playerPos.set(92.0, marcY, -194.85);
    this.playerYaw = 0;
    this.playerLocomotion = 'crouch';
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.set(0, this.playerYaw, 0);
    if (this.corruptionMarcWeapon) {
      this.corruptionMarcWeapon.setEquipped('rifle');
      this.playerRig.weaponMount.add(this.corruptionMarcWeapon.root);
      this.corruptionMarcWeapon.root.visible = true;
    }
    this.playerRig.setWeaponPose('twoHand', true, 0.03, false, 0);

    this.protagonistStates.miggy.pos.set(88.8, miggyY, -195.0);
    this.protagonistStates.miggy.yaw = 0;
    this.protagonistStates.miggy.locomotion = 'crouch';
    this.characterRigs.miggy.root.position.copy(this.protagonistStates.miggy.pos);
    this.characterRigs.miggy.root.rotation.set(0, this.protagonistStates.miggy.yaw, 0);
    if (this.corruptionMiggyWeapon) {
      this.corruptionMiggyWeapon.setEquipped('rifle');
      this.characterRigs.miggy.weaponMount.add(this.corruptionMiggyWeapon.root);
      this.corruptionMiggyWeapon.root.visible = true;
    }
    this.characterRigs.miggy.setWeaponPose('twoHand', true, 0.04, false, 0);

    this.protagonistStates.zach.pos.set(90.6, zachY, -195.0);
    this.protagonistStates.zach.yaw = 0;
    this.protagonistStates.zach.locomotion = 'crouch';
    this.characterRigs.zach.root.position.copy(this.protagonistStates.zach.pos);
    this.characterRigs.zach.root.rotation.set(0, this.protagonistStates.zach.yaw, 0);
    if (this.corruptionZachWeapon) {
      this.corruptionZachWeapon.setEquipped('smg');
      this.characterRigs.zach.weaponMount.add(this.corruptionZachWeapon.root);
      this.corruptionZachWeapon.root.visible = true;
    }
    this.characterRigs.zach.setWeaponPose('twoHand', true, 0.04, false, 0);

    // Spawn 5 corrupted attackers coming from the city on the RIGHT side (+Z) of the car shield
    this.clearActiveRobbers();
    this.clearCorruptedAttackers();
    const ambushCoords: [number, number][] = [
      [85.5, -172.0],
      [88.5, -170.5],
      [91.5, -171.5],
      [94.5, -173.0],
      [90.0, -168.0],
    ];
    ambushCoords.forEach(([ax, az], idx) => {
      this.spawnCorruptedAttacker(ax, az, Math.PI, 'ambush', idx);
    });

    this.corruptionPhase = 'cutscene';
    this.skylineCrewStaged = false;
    this.skylineMarkerGroup.visible = false;
    this.corruptionCutsceneTime = 0;
    this.corruptionBeat1 = false;
    this.corruptionBeatTriggeredAt = 0;
    this.activeSpeeches.length = 0;
    this.audio.stopAllVoice();
    this.audio.updateContinuous(false, 0, 0, false, 0, this.elapsed);

    this.camPos.set(85.5, 2.35, -198.8);
    this.camTarget.set(90.0, 1.25, -184.0);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);
    this.emitHud();
  }

  private updateCorruptionCutscene(dt: number): void {
    this.corruptionCutsceneTime += dt;
    const t = this.corruptionCutsceneTime;
    const w = this.world.query;

    const marc = this.characterRigs.marc;
    const miggy = this.characterRigs.miggy;
    const zach = this.characterRigs.zach;
    const miggySt = this.protagonistStates.miggy;
    const zachSt = this.protagonistStates.zach;

    for (let i = this.activeSpeeches.length - 1; i >= 0; i--) {
      const s = this.activeSpeeches[i];
      if (this.stepSpeechEntry(s)) {
        this.activeSpeeches.splice(i, 1);
      }
    }

    marc.updateAnimation(
      'crouch',
      dt,
      0,
      this.elapsed,
      0,
      this.playerPos.y,
      this.elapsed < this.protagonistTalkUntil.marc,
    );
    miggy.updateAnimation(
      'crouch',
      dt,
      0,
      this.elapsed + 0.3,
      0,
      miggySt.pos.y,
      this.elapsed < this.protagonistTalkUntil.miggy,
    );
    zach.updateAnimation(
      'crouch',
      dt,
      0,
      this.elapsed + 0.6,
      0,
      zachSt.pos.y,
      this.elapsed < this.protagonistTalkUntil.zach,
    );

    // Corrupted attackers walk ominously from the city on the right side toward the SUV shield
    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];
      if (!p.isCorruptedAttacker || p.corruptionStage !== 'ambush') continue;
      p.pos.z = Math.max(-185.5, p.pos.z - 2.1 * dt);
      p.pos.y = w.getGroundHeight(p.pos.x, p.pos.z);
      p.yaw = dampAngle(p.yaw, Math.PI, 8, dt);
      p.rig.root.position.copy(p.pos);
      p.rig.root.rotation.set(0, p.yaw, 0);
      p.rig.setWeaponPose(WEAPON_SPECS[p.equippedGun ?? 'smg'].holdMode, true, 0.04, false, 0);
      p.rig.updateAnimation('walk', dt, 2.1, this.elapsed + p.id, 0, p.pos.y, false);
    }

    if (t >= 0.85 && !this.corruptionBeat1) {
      this.corruptionBeat1 = true;
      this.corruptionBeatTriggeredAt = this.elapsed;
      this.speakProtagonist(
        'miggy',
        'Oh shit, those assholes are coming again! Shit shit shit!, be prepared!',
        true,
        3.6,
        'gangster',
      );
    }

    const sinceBeat = this.elapsed - this.corruptionBeatTriggeredAt;
    if (
      this.corruptionBeat1 &&
      sinceBeat >= 1.8 &&
      (!this.audio.isSpeakingVoice() || sinceBeat >= 6.4)
    ) {
      this.beginCorruptionAmbushFight();
      return;
    }

    const k = THREE.MathUtils.smoothstep(t, 0, 5.0);
    const desiredEye = this._v1.set(
      THREE.MathUtils.lerp(85.5, 87.8, k),
      THREE.MathUtils.lerp(2.35, 1.92, k),
      THREE.MathUtils.lerp(-198.8, -198.2, k),
    );
    const desiredLook = this._v2.set(
      THREE.MathUtils.lerp(90.0, 90.0, k),
      1.25,
      THREE.MathUtils.lerp(-184.0, -185.0, k),
    );
    this.camPos.x = THREE.MathUtils.damp(this.camPos.x, desiredEye.x, 4.5, dt);
    this.camPos.y = THREE.MathUtils.damp(this.camPos.y, desiredEye.y, 4.5, dt);
    this.camPos.z = THREE.MathUtils.damp(this.camPos.z, desiredEye.z, 4.5, dt);
    this.camTarget.x = THREE.MathUtils.damp(this.camTarget.x, desiredLook.x, 5.5, dt);
    this.camTarget.y = THREE.MathUtils.damp(this.camTarget.y, desiredLook.y, 5.5, dt);
    this.camTarget.z = THREE.MathUtils.damp(this.camTarget.z, desiredLook.z, 5.5, dt);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);

    const atmo = this.atmosphere.update(
      dt,
      this.elapsed,
      this.camTarget,
      false,
      this.scene,
      this.renderer,
      this.sunLight,
      this.hemiLight,
      this.rimLight,
      () => {},
      (strength) => this.audio.playThunder(strength),
    );
    this.lastAtmo = atmo;
    this.world.updateWater(this.elapsed);
    this.world.updateAtmosphere(atmo.nightFactor, atmo.wetness, atmo.waterColor);
    this.sunLight.target.position.copy(this.camTarget);
    this.sunLight.target.updateMatrixWorld();

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= this.hudEmitInterval) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private beginCorruptionAmbushFight(): void {
    const w = this.world.query;
    // Remove temporary cutscene weapon on Miggy so player weaponAttachment owns his hand
    if (this.corruptionMiggyWeapon) {
      this.corruptionMiggyWeapon.root.parent?.remove(this.corruptionMiggyWeapon.root);
      this.corruptionMiggyWeapon.root.visible = false;
    }

    // Switch control to Miggy crouched behind the left side of the SUV shield
    this.switchActiveCharacterSilent('miggy');
    this.equippedWeapon = 'rifle';
    this.weaponAmmo.rifle.clip = Math.max(this.weaponAmmo.rifle.clip, WEAPON_SPECS.rifle.clipSize);
    this.weaponAmmo.rifle.reserve = Math.max(this.weaponAmmo.rifle.reserve, 150);
    this.weaponAttachment.setEquipped('rifle');
    this.weaponAttachment.root.visible = true;
    this.playerVehicle = null;
    this.playerAircraft = null;
    this.crouched = true;

    const my = w.getGroundHeight(88.8, -195.0);
    this.playerPos.set(88.8, my, -195.0);
    this.playerYaw = 0;
    this.playerLocomotion = 'crouch';
    this.playerGrounded = true;
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.set(0, this.playerYaw, 0);

    // Position Marc & Zach crouched beside Miggy on the left side of the SUV shield facing right
    const marcY = w.getGroundHeight(92.0, -194.85);
    this.protagonistStates.marc.pos.set(92.0, marcY, -194.85);
    this.protagonistStates.marc.yaw = 0;
    this.protagonistStates.marc.locomotion = 'crouch';
    this.characterRigs.marc.root.position.copy(this.protagonistStates.marc.pos);
    this.characterRigs.marc.root.rotation.set(0, this.protagonistStates.marc.yaw, 0);
    if (this.corruptionMarcWeapon) {
      this.corruptionMarcWeapon.setEquipped('rifle');
      if (this.corruptionMarcWeapon.root.parent !== this.characterRigs.marc.weaponMount) {
        this.characterRigs.marc.weaponMount.add(this.corruptionMarcWeapon.root);
      }
      this.corruptionMarcWeapon.root.visible = true;
    }

    const zachY = w.getGroundHeight(90.6, -195.0);
    this.protagonistStates.zach.pos.set(90.6, zachY, -195.0);
    this.protagonistStates.zach.yaw = 0;
    this.protagonistStates.zach.locomotion = 'crouch';
    this.characterRigs.zach.root.position.copy(this.protagonistStates.zach.pos);
    this.characterRigs.zach.root.rotation.set(0, this.protagonistStates.zach.yaw, 0);
    if (this.corruptionZachWeapon) {
      this.corruptionZachWeapon.setEquipped('smg');
      if (this.corruptionZachWeapon.root.parent !== this.characterRigs.zach.weaponMount) {
        this.characterRigs.zach.weaponMount.add(this.corruptionZachWeapon.root);
      }
      this.corruptionZachWeapon.root.visible = true;
    }

    this.corruptionPhase = 'ambush_fight';
    this.corruptionAmbushElapsed = 0;
    this.corruptionAmbushMarcSpoke = false;
    this.corruptionTransitionTimer = 0;
    this.corruptionMarcFireCooldown = 0.45;
    this.corruptionZachFireCooldown = 0.35;
    this.wantedLevel = 0;
    this.wantedCooldown = 0;
    this.activeSpeeches.length = 0;
    this.audio.stopAllVoice();

    this.camYaw = 0;
    this.camPitch = 0.08;
    this.snapCameraToPlayer();
    this.showToast('Playing as Miggy — Use the SUV as cover and shoot the corrupted attackers!');
    this.emitHud();
  }

  private fireAllyShotAtTarget(
    shooterRig: HumanoidRig,
    weapon: WeaponRigAttachment | null,
    targetPed: Pedestrian,
    gunType: 'rifle' | 'smg',
    damage: number,
  ): void {
    shooterRig.triggerRecoil(gunType === 'rifle' ? 0.2 : 0.16);
    shooterRig.root.updateMatrixWorld(true);
    if (weapon) {
      weapon.triggerMuzzleFlash(1.0);
      weapon.getMuzzleWorldPos(this._muzzlePos);
    } else {
      this._muzzlePos.set(
        shooterRig.root.position.x,
        shooterRig.root.position.y + 1.38,
        shooterRig.root.position.z,
      );
    }

    const hitPos = new THREE.Vector3(
      targetPed.pos.x + (Math.random() - 0.5) * 0.25,
      targetPed.pos.y + 1.22 + (Math.random() - 0.5) * 0.2,
      targetPed.pos.z + (Math.random() - 0.5) * 0.25,
    );
    const dist = this._muzzlePos.distanceTo(hitPos);
    this.audio.playGunshot(gunType, THREE.MathUtils.clamp(1 - dist / 65, 0.25, 0.9));
    this.tracers.spawn(this._muzzlePos, hitPos, 1.0);

    const dirX = hitPos.x - this._muzzlePos.x;
    const dirZ = hitPos.z - this._muzzlePos.z;
    const len = Math.hypot(dirX, dirZ) || 1;
    const nx = dirX / len;
    const nz = dirZ / len;
    this.particles.spawnBlood(hitPos, this._v2.set(nx, 0.35, nz), 1.0);

    targetPed.hp = Math.max(0, targetPed.hp - damage);
    if (targetPed.hp <= 0 && targetPed.alive) {
      targetPed.alive = false;
      targetPed.deadRagdollFrozen = false;
      targetPed.isActivelySpeakingUntil = 0;
      if (targetPed.weaponAttachment) targetPed.weaponAttachment.root.visible = false;
      if (targetPed.state !== 'ragdoll') {
        targetPed.state = 'ragdoll';
        targetPed.rig.startRagdoll(
          new THREE.Vector3(nx * 4.2, 1.2, nz * 4.2),
          new THREE.Vector3((Math.random() - 0.5) * 5, 2, (Math.random() - 0.5) * 5),
        );
      }
      this.cash += 100;
    }
  }

  private findClosestCorruptedAttacker(
    fromPos: THREE.Vector3,
    stage: 'ambush' | 'patrol',
    maxDist = Infinity,
  ): Pedestrian | null {
    let best: Pedestrian | null = null;
    let bestD = maxDist;
    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];
      if (!p.isCorruptedAttacker || !p.alive || p.corruptionStage !== stage) continue;
      const d = Math.hypot(p.pos.x - fromPos.x, p.pos.z - fromPos.z);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  private updateCorruptionAmbushFight(dt: number): void {
    this.corruptionAmbushElapsed += dt;

    if (!this.corruptionAmbushMarcSpoke && this.corruptionAmbushElapsed >= 1.3) {
      const anyAlive = Boolean(this.findClosestCorruptedAttacker(this.playerPos, 'ambush'));
      if (anyAlive) {
        this.corruptionAmbushMarcSpoke = true;
        this.speakProtagonist(
          'marc',
          "We ain't stoppin' if they are still going towards us!",
          true,
          3.0,
          'gangster',
        );
      }
    }

    // Update Marc & Zach AI teammates (Marc speaks his line and shoots again; Zach & Miggy say nothing and shoot)
    this.corruptionMarcFireCooldown -= dt;
    this.corruptionZachFireCooldown -= dt;

    const allies: {
      id: 'marc' | 'zach';
      gun: 'rifle' | 'smg';
      weapon: WeaponRigAttachment | null;
      cooldown: number;
      isMarc: boolean;
    }[] = [
      {
        id: 'marc',
        gun: 'rifle',
        weapon: this.corruptionMarcWeapon,
        cooldown: this.corruptionMarcFireCooldown,
        isMarc: true,
      },
      {
        id: 'zach',
        gun: 'smg',
        weapon: this.corruptionZachWeapon,
        cooldown: this.corruptionZachFireCooldown,
        isMarc: false,
      },
    ];

    for (const ally of allies) {
      const st = this.protagonistStates[ally.id];
      const rig = this.characterRigs[ally.id];
      const target = this.findClosestCorruptedAttacker(st.pos, 'ambush');
      const gh = this.world.query.getGroundHeight(st.pos.x, st.pos.z);
      st.pos.y = gh;
      rig.root.position.copy(st.pos);

      if (target) {
        const dx = target.pos.x - st.pos.x;
        const dz = target.pos.z - st.pos.z;
        const d = Math.max(1, Math.hypot(dx, dz));
        st.yaw = dampAngle(st.yaw, Math.atan2(dx, dz), 10, dt);
        rig.root.rotation.set(0, st.yaw, 0);
        const aimPitch = THREE.MathUtils.clamp(
          -Math.atan2(target.pos.y + 1.25 - (st.pos.y + 1.15), d),
          -0.45,
          0.45,
        );
        if (ally.weapon) ally.weapon.root.visible = true;
        rig.setWeaponPose('twoHand', true, aimPitch, false, 0);
        rig.updateAnimation(
          'crouch',
          dt,
          0,
          this.elapsed + (ally.isMarc ? 0.1 : 0.5),
          0,
          gh,
          ally.isMarc && this.elapsed < this.protagonistTalkUntil.marc,
        );

        if (ally.cooldown <= 0) {
          this.fireAllyShotAtTarget(rig, ally.weapon, target, ally.gun, ally.isMarc ? 22 : 18);
          if (ally.isMarc) {
            this.corruptionMarcFireCooldown = 0.52 + Math.random() * 0.25;
          } else {
            this.corruptionZachFireCooldown = 0.44 + Math.random() * 0.25;
          }
        }
      } else {
        rig.root.rotation.set(0, st.yaw, 0);
        rig.setWeaponPose('twoHand', false, 0, false, 0);
        rig.updateAnimation(
          'crouch',
          dt,
          0,
          this.elapsed + (ally.isMarc ? 0.1 : 0.5),
          0,
          gh,
          ally.isMarc && this.elapsed < this.protagonistTalkUntil.marc,
        );
      }
    }

    const remainingAmbush = this.findClosestCorruptedAttacker(this.playerPos, 'ambush');
    if (!remainingAmbush) {
      this.corruptionTransitionTimer += dt;
      if (this.corruptionTransitionTimer >= 1.0) {
        this.beginCorruptionDrivebyHunt();
      }
    }
  }

  private beginCorruptionDrivebyHunt(): void {
    this.hideCorruptionCrewWeapons();
    this.clearCorruptedAttackers();

    // Switch control back to Marc seated driving the crew car
    this.switchActiveCharacterSilent('marc');
    this.equippedWeapon = 'smg';
    this.weaponAmmo.smg.clip = Math.max(this.weaponAmmo.smg.clip, WEAPON_SPECS.smg.clipSize);
    this.weaponAmmo.smg.reserve = Math.max(this.weaponAmmo.smg.reserve, 180);
    this.weaponAttachment.setEquipped('smg');
    this.weaponAttachment.root.visible = false;

    const car = this.ensureCorruptionCar();
    if (car.waterlogged) {
      const cy = this.world.query.getGroundHeight(90, -193);
      car.waterlogged = false;
      car.pos.set(90, cy, -193);
      car.vel.set(0, 0, 0);
      car.yaw = Math.PI * 0.5;
    }

    const marc = this.characterRigs.marc;
    marc.stopRagdoll();
    marc.setWeaponPose('none', false, 0, false, 0);
    marc.root.parent?.remove(marc.root);
    car.driverSeat.add(marc.root);
    marc.root.position.set(0, -0.32, 0);
    marc.root.rotation.set(0, 0, 0);
    marc.updateAnimation('drive', 0.016, 0, this.elapsed, 0, 0);

    car.driver = 'player';
    car.aiMode = 'parked';
    car.setDriverDoorAngle(0);
    this.playerVehicle = car;
    this.playerAircraft = null;
    this.playerPos.copy(car.pos);
    this.playerYaw = car.yaw;
    this.playerLocomotion = 'drive';
    this.playerGrounded = true;

    this.seatCorruptionCrewInVehicle(car);

    if (car.radioStation !== 'off') {
      this.lastActiveRadioStation = car.radioStation;
    }
    this.audio.setVehicleRadio(car.radioStation, true, false);
    this.radioBannerTimer = 2.8;

    // Spawn corrupted attacker squads across the whole San Palma Bay map for drive-by hunt
    const patrolSpawns: [number, number][] = [
      [26, -34],
      [32, -38],
      [28, -42], // Downtown San Palma
      [-54, 58],
      [-58, 64],
      [-50, 62], // Ocean Beach
      [108, 72],
      [114, 76],
      [104, 78], // Midtown / Harbor
      [182, 8],
      [186, 14],
      [178, 12], // Eastside Industrial / Airport Rd
    ];
    patrolSpawns.forEach(([px, pz], idx) => {
      this.spawnCorruptedAttacker(px, pz, idx * 0.9, 'patrol', idx);
    });

    this.corruptionPhase = 'driveby_hunt';
    this.corruptionDrivebyCooldown = 0.25;
    this.wantedLevel = 0;
    this.wantedCooldown = 0;
    this.camYaw = car.yaw;
    this.camPitch = 0.25;
    this.snapCameraToPlayer();
    this.showToast('Drive across San Palma Bay — Miggy will shoot corrupted attackers!');
    this.emitHud();
  }

  private updateCorruptionDrivebyHunt(dt: number): void {
    this.corruptionDrivebyCooldown -= dt;
    const car = this.playerVehicle ?? this.corruptionCar;
    const miggy = this.characterRigs.miggy;
    const miggySt = this.protagonistStates.miggy;

    if (car && miggySt.vehicle === car) {
      miggySt.pos.copy(car.pos);
      miggySt.yaw = car.yaw;
      const target = this.playerVehicle
        ? this.findClosestCorruptedAttacker(car.pos, 'patrol', 38)
        : null;

      if (target) {
        const dx = target.pos.x - car.pos.x;
        const dz = target.pos.z - car.pos.z;
        const worldAngle = Math.atan2(dx, dz);
        const localAimYaw = normalizeAngle(worldAngle - car.yaw);
        const d = Math.max(1, Math.hypot(dx, dz));
        const aimPitch = THREE.MathUtils.clamp(
          -Math.atan2(target.pos.y + 1.2 - (car.pos.y + 1.25), d),
          -0.45,
          0.45,
        );
        if (this.corruptionMiggyWeapon) {
          this.corruptionMiggyWeapon.root.visible = true;
        }
        miggy.setWeaponPose('twoHand', true, aimPitch, false, localAimYaw);
        miggy.updateAnimation(
          'drive',
          dt,
          0,
          this.elapsed + 0.9,
          0,
          0,
          false,
          false,
          false,
          null,
          this.getVehicleDriveStyle(car),
        );

        if (this.corruptionDrivebyCooldown <= 0) {
          this.fireAllyShotAtTarget(miggy, this.corruptionMiggyWeapon, target, 'smg', 36);
          this.corruptionDrivebyCooldown = 0.24;
        }
      } else {
        miggy.setWeaponPose('twoHand', false, 0, false, 0);
        miggy.updateAnimation(
          'drive',
          dt,
          0,
          this.elapsed + 0.9,
          0,
          0,
          false,
          false,
          false,
          null,
          this.getVehicleDriveStyle(car),
        );
      }
    }

    const anyRemaining = this.findClosestCorruptedAttacker(this.playerPos, 'patrol');
    if (!anyRemaining) {
      this.corruptionPhase = 'done_marker';
      this.audio.playCheckpointChime(true);
      this.showToast('All corrupted attackers killed! Head to the Done Marker at Uptown Skyline!');
    }
  }

  private updateCorruptionMission(dt: number): void {
    if (this.multiplayerMode) {
      this.skylineMarkerGroup.visible = false;
      return;
    }
    const reunionBlocking =
      this.industrialTourPhase === 'cutscene' ||
      this.industrialTourPhase === 'tour' ||
      this.industrialTourPhase === 'finish';

    this.skylineMarkerGroup.visible =
      this.corruptionPhase === 'available' && !reunionBlocking;

    if (this.skylineMarkerGroup.visible) {
      this.skylineMarkerRing.rotation.z = this.elapsed * 1.4;
      const pulse = 1 + Math.sin(this.elapsed * 3.5) * 0.08;
      this.skylineMarkerRing.scale.set(pulse, pulse, 1);

      if (this.skylineCrewStaged && this.activeCharacter === 'marc') {
        this.stageSkylineCrewPositions();
      }

      if (
        !this.wasted &&
        !this.playerAircraft &&
        Math.hypot(
          this.playerPos.x - SKYLINE_MISSION_POS.x,
          this.playerPos.z - SKYLINE_MISSION_POS.z,
        ) < 5.0
      ) {
        this.startCorruptionCutscene();
        return;
      }
    }

    if (this.corruptionPhase === 'ambush_fight') {
      this.updateCorruptionAmbushFight(dt);
    } else if (this.corruptionPhase === 'driveby_hunt') {
      this.updateCorruptionDrivebyHunt(dt);
    } else if (this.corruptionPhase === 'done_marker') {
      this.tourCheckpointGroup.visible = true;
      const fy = this.world.query.getGroundHeight(
        SKYLINE_MISSION_POS.x,
        SKYLINE_MISSION_POS.z,
      );
      this.tourCheckpointGroup.position.set(
        SKYLINE_MISSION_POS.x,
        fy,
        SKYLINE_MISSION_POS.z,
      );
      this.tourCheckpointMat.color.setHex(0x10b981);
      this.tourCheckpointRingMat.color.setHex(0x34d399);
      const s = 1 + Math.sin(this.elapsed * 5.0) * 0.1;
      this.tourCheckpointRing.scale.set(s, s, 1);

      if (
        Math.hypot(
          this.playerPos.x - SKYLINE_MISSION_POS.x,
          this.playerPos.z - SKYLINE_MISSION_POS.z,
        ) < 9.5
      ) {
        this.corruptionPhase = 'completed';
        this.tourCheckpointGroup.visible = false;
        this.hideCorruptionCrewWeapons();
        this.clearCorruptedAttackers();
        this.releaseTourPassengers(this.playerVehicle ?? this.corruptionCar);

        this.cash += 1000;
        this.respect += 50;
        this.audio.playMissionPassed();
        this.missionRewardBanner = {
          title: 'CORRUPTION STARTS... COMPLETE',
          respectText: 'RESPECT +',
          cashBonus: 1000,
        };
        this.missionRewardTimer = 6.5;
        this.showToast('Mission Passed! Respect + & +$1,000 Bonus');
        this.emitHud();
      }
    }
  }

  private spawnCorruptionWorseEnemy(
    stage: 'ground_worse' | 'air_worse',
    index: number,
  ): Pedestrian {
    const isDealer = index % 2 === 1;
    let x = 58;
    let z = 0;

    if (stage === 'ground_worse') {
      // Spawn outside Apex Financial Tower West Plaza & Downtown Avenue cleanly in view of the open lobby
      const lane = index % 6;
      const zOffsets = [-9.5, -5.8, -2.2, 2.2, 5.8, 9.5];
      x = 49.5 + (index % 4) * 4.5 + (Math.random() - 0.5) * 2.2;
      z = 30.0 + zOffsets[lane] + (Math.random() - 0.5) * 1.6;
    } else {
      // Spawn along wide-open Downtown avenues directly below the circling Army Helicopter (y = 12.2)
      const zone = index % 3;
      if (zone === 0) {
        // Main N-S Downtown Avenue (x = 49.5..70.5, z = -34..+36)
        x = 50.5 + Math.random() * 19.5;
        z = -32 + Math.random() * 64;
      } else if (zone === 1) {
        // E-W Downtown Intersection Corridor (x = 18..71, z = -9.5..+9.5)
        x = 22 + Math.random() * 47;
        z = -9.2 + Math.random() * 18.4;
      } else {
        // West plaza right in front of Apex Financial & Other Tower (x = 53..73.5, z = -30..+36)
        x = 53.5 + Math.random() * 19.5;
        z = -28 + Math.random() * 62;
      }
    }

    const yaw = Math.atan2(82 - x, 30 - z);
    const id = this.nextCorruptedId++;
    const appearance: HumanoidAppearance = isDealer
      ? {
          skinColor: index % 3 === 0 ? 0x8d5524 : index % 2 === 0 ? 0xc68642 : 0xe0ac69,
          shirtColor: index % 4 === 1 ? 0x581c87 : 0x064e3b, // Purple/emerald drug syndicate jackets
          pantsColor: 0x111827,
          shoeColor: 0x090d16,
          hairColor: 0x171717,
          gender: 'male',
          hairStyle: 'short',
          hasSunglasses: true,
          hasCap: index % 3 !== 0,
          capColor: 0x1e1b4b,
        }
      : {
          skinColor: index % 3 === 0 ? 0xe0ac69 : index % 2 === 0 ? 0xc68642 : 0xf1c27d,
          shirtColor: index % 2 === 0 ? 0x18181b : 0x7f1d1d,
          pantsColor: 0x090d16,
          shoeColor: 0x0f172a,
          hairColor: 0x171717,
          gender: index % 5 === 4 ? 'female' : 'male',
          hairStyle: index % 5 === 4 ? 'ponytail' : 'short',
          hasSunglasses: true,
        };

    const rig = new HumanoidRig(
      appearance,
      this.textures.contactShadow,
      this.shouldCastShadows(),
    );
    const py = this.world.query.getGroundHeight(x, z);
    rig.root.position.set(x, py, z);
    rig.root.rotation.y = yaw;

    const gunId: WeaponId = isDealer ? 'rifle' : index % 3 === 0 ? 'smg' : 'pistol';
    const gunAttach = new WeaponRigAttachment();
    gunAttach.setEquipped(gunId);
    gunAttach.root.visible = true;
    rig.weaponMount.add(gunAttach.root);
    rig.setWeaponPose(WEAPON_SPECS[gunId].holdMode, true, 0, false, 0);

    this.scene.add(rig.root);
    this.scene.add(rig.ragdollGroup);

    const hp = stage === 'ground_worse' ? 68 : 62;
    const ped: Pedestrian = {
      id,
      rig,
      gender: rig.gender,
      pos: new THREE.Vector3(x, py, z),
      vel: new THREE.Vector3(),
      yaw,
      targetYaw: yaw,
      speed: 2.8,
      state: 'walk',
      panicTimer: 0,
      wanderTimer: 2 + (index % 3),
      getUpTimer: 0,
      alive: true,
      hitCooldown: 0,
      talkCooldown: 99,
      talkPauseTimer: 0,
      convoPartnerId: null,
      isActivelySpeakingUntil: 0,
      stationary: false,
      hp,
      maxHp: hp,
      weaponAttachment: gunAttach,
      equippedGun: gunId,
      fireCooldown: 0.65 + (index % 4) * 0.24,
      isCorruptedAttacker: true,
      corruptionStage: stage,
      enemyKind: isDealer ? 'dealer' : 'corrupted',
      cwCountedDead: false,
    };
    this.pedestrians.push(ped);
    return ped;
  }

  private startCorruptionWorseCutscene(): void {
    this.cancelVehicleTransition();
    this.closeTalkChoice(false);
    this.weaponWheelOpen = false;
    this.characterWheelOpen = false;
    this.phoneOpen = false;
    this.rightMouseAim = false;
    this.virtualAim = false;
    this.leftMouseDown = false;
    this.virtualFire = false;
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.virtualThrottle = 0;
    this.virtualSteer = 0;
    this.virtualHandbrake = false;
    this.crouched = false;
    this.exerciseTimer = 0;
    this.exerciseKind = null;
    this.wantedLevel = 0;
    this.wantedCooldown = 0;

    if (this.playerVehicle) {
      this.playerVehicle.driverSeat.remove(this.playerRig.root);
      this.playerVehicle.driver = null;
      this.scene.add(this.playerRig.root);
      this.playerVehicle = null;
    }
    this.audio.setVehicleRadio('off', false, false);
    this.radioBannerTimer = 0;

    // Switch control to Marc inside Apex Financial Tower lobby
    this.switchActiveCharacterSilent('marc');
    this.equippedWeapon = 'rifle';
    this.weaponAmmo.rifle.clip = Math.max(this.weaponAmmo.rifle.clip, WEAPON_SPECS.rifle.clipSize);
    this.weaponAmmo.rifle.reserve = Math.max(this.weaponAmmo.rifle.reserve, 240);
    this.weaponAttachment.setEquipped('rifle');
    this.weaponAttachment.root.visible = true;
    this.playerRig.setFirstPersonHidden(false);

    for (const cid of CHARACTER_ORDER) {
      const rig = this.characterRigs[cid];
      rig.stopRagdoll();
      rig.root.parent?.remove(rig.root);
      this.scene.add(rig.root);
      this.protagonistStates[cid].vehicle = null;
      this.protagonistStates[cid].aircraft = null;
    }

    const w = this.world.query;
    const marcY = w.getGroundHeight(79.4, 29.8);
    const miggyY = w.getGroundHeight(79.8, 32.1);
    const zachY = w.getGroundHeight(80.1, 27.6);

    // Teamed up crouched behind Apex Financial interior lobby cover facing West (-PI/2) out the entrance
    this.playerPos.set(79.4, marcY, 29.8);
    this.playerYaw = -Math.PI * 0.5;
    this.playerLocomotion = 'crouch';
    this.playerGrounded = true;
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.set(0, this.playerYaw, 0);
    this.playerRig.setWeaponPose('twoHand', true, 0.02, false, 0);

    this.protagonistStates.miggy.pos.set(79.8, miggyY, 32.1);
    this.protagonistStates.miggy.yaw = -Math.PI * 0.5;
    this.protagonistStates.miggy.locomotion = 'crouch';
    this.characterRigs.miggy.root.position.copy(this.protagonistStates.miggy.pos);
    this.characterRigs.miggy.root.rotation.set(0, this.protagonistStates.miggy.yaw, 0);
    if (this.corruptionMiggyWeapon) {
      this.corruptionMiggyWeapon.setEquipped('rifle');
      this.characterRigs.miggy.weaponMount.add(this.corruptionMiggyWeapon.root);
      this.corruptionMiggyWeapon.root.visible = true;
    }
    this.characterRigs.miggy.setWeaponPose('twoHand', true, 0.02, false, 0);

    this.protagonistStates.zach.pos.set(80.1, zachY, 27.6);
    this.protagonistStates.zach.yaw = -Math.PI * 0.5;
    this.protagonistStates.zach.locomotion = 'crouch';
    this.characterRigs.zach.root.position.copy(this.protagonistStates.zach.pos);
    this.characterRigs.zach.root.rotation.set(0, this.protagonistStates.zach.yaw, 0);
    if (this.corruptionZachWeapon) {
      this.corruptionZachWeapon.setEquipped('smg');
      this.characterRigs.zach.weaponMount.add(this.corruptionZachWeapon.root);
      this.corruptionZachWeapon.root.visible = true;
    }
    this.characterRigs.zach.setWeaponPose('twoHand', true, 0.02, false, 0);

    // Reset counters and pre-spawn first street wave of 50 armed corrupted & drug dealers
    this.clearActiveRobbers();
    this.clearCorruptedAttackers();
    this.cwGroundSpawned = 0;
    this.cwGroundKills = 0;
    this.cwAirSpawned = 0;
    this.cwAirKills = 0;
    for (let i = 0; i < 12; i++) {
      this.spawnCorruptionWorseEnemy('ground_worse', this.cwGroundSpawned++);
    }

    this.corruptionWorsePhase = 'cutscene_intro';
    this.setNonEnemyNpcsSuppressed(true);
    this.downtownMarkerGroup.visible = false;
    this.cwCutsceneTimer = 0;
    this.cwCutsceneBeat = 0;
    this.cwBeatTriggeredAt = 0;
    this.activeSpeeches.length = 0;
    this.audio.stopAllVoice();
    this.audio.updateContinuous(false, 0, 0, false, 0, this.elapsed);

    // Camera inside lobby looking over crew shoulders out toward the overrun street
    this.camPos.set(83.2, 2.25, 30.2);
    this.camTarget.set(66.0, 1.35, 30.0);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);
    this.emitHud();
  }

  private updateCorruptionWorseIntroCutscene(dt: number): void {
    this.cwCutsceneTimer += dt;
    const t = this.cwCutsceneTimer;
    const w = this.world.query;

    const marc = this.characterRigs.marc;
    const miggy = this.characterRigs.miggy;
    const zach = this.characterRigs.zach;

    for (let i = this.activeSpeeches.length - 1; i >= 0; i--) {
      if (this.stepSpeechEntry(this.activeSpeeches[i])) {
        this.activeSpeeches.splice(i, 1);
      }
    }

    marc.updateAnimation('crouch', dt, 0, this.elapsed, 0, this.playerPos.y, this.elapsed < this.protagonistTalkUntil.marc);
    miggy.updateAnimation('crouch', dt, 0, this.elapsed + 0.3, 0, this.protagonistStates.miggy.pos.y, this.elapsed < this.protagonistTalkUntil.miggy);
    zach.updateAnimation('crouch', dt, 0, this.elapsed + 0.6, 0, this.protagonistStates.zach.pos.y, this.elapsed < this.protagonistTalkUntil.zach);

    // March initial enemies visibly toward the entrance during opening beat
    for (let i = 0; i < this.pedestrians.length; i++) {
      const atk = this.pedestrians[i];
      if (!atk.isCorruptedAttacker || atk.corruptionStage !== 'ground_worse') continue;
      if (atk.pos.x < 68.5) {
        atk.pos.x += 2.6 * dt;
      }
      atk.yaw = Math.atan2(80 - atk.pos.x, 30 - atk.pos.z);
      const ay = w.getGroundHeight(atk.pos.x, atk.pos.z);
      atk.pos.y = ay;
      atk.rig.root.position.copy(atk.pos);
      atk.rig.root.rotation.set(0, atk.yaw, 0);
      atk.rig.setWeaponPose(WEAPON_SPECS[atk.equippedGun ?? 'rifle'].holdMode, true, 0, false, 0);
      atk.rig.updateAnimation(atk.pos.x < 68.5 ? 'walk' : 'idle', dt, 2.4, this.elapsed + atk.id, 0, ay, false);
    }

    if (this.cwCutsceneBeat === 0 && t >= 0.7) {
      this.cwCutsceneBeat = 1;
      this.cwBeatTriggeredAt = t;
      this.speakProtagonist(
        'miggy',
        'Fuck those stupid idiots! Why do they always come again!',
        true,
        4.0,
        'angry',
      );
      this.emitHud();
    } else if (
      this.cwCutsceneBeat === 1 &&
      t - this.cwBeatTriggeredAt >= 1.5 &&
      (!this.audio.isSpeakingVoice() || t - this.cwBeatTriggeredAt >= 4.4)
    ) {
      this.cwCutsceneBeat = 2;
      this.cwBeatTriggeredAt = t;
      this.speakProtagonist(
        'marc',
        'Oh fuck, there are so many of them!',
        true,
        3.6,
        'angry',
      );
      this.emitHud();
    }

    // Smooth camera pan framing outside threats -> trio hunkered inside
    const pan = THREE.MathUtils.clamp(t / 7.5, 0, 1);
    this.camPos.set(
      THREE.MathUtils.lerp(82.8, 84.5, pan),
      THREE.MathUtils.lerp(2.2, 2.5, pan),
      THREE.MathUtils.lerp(30.2, 28.4, pan),
    );
    this.camTarget.set(
      THREE.MathUtils.lerp(66.0, 74.0, pan),
      1.32,
      30.0,
    );
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);

    const atmo = this.atmosphere.update(
      dt,
      this.elapsed,
      this.camTarget,
      true,
      this.scene,
      this.renderer,
      this.sunLight,
      this.hemiLight,
      this.rimLight,
      () => {},
      (strength) => this.audio.playThunder(strength),
    );
    this.lastAtmo = atmo;
    this.world.updateWater(this.elapsed);
    this.world.updateAtmosphere(atmo.nightFactor, atmo.wetness, atmo.waterColor);
    this.particles.update(dt);
    this.tracers.update(dt);
    this.sunLight.target.position.copy(this.camTarget);
    this.sunLight.target.updateMatrixWorld();
    this.updateInteriorLightsVisibility(this.playerPos.x, this.playerPos.z);

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= this.hudEmitInterval) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }

    if (
      this.cwCutsceneBeat === 2 &&
      t - this.cwBeatTriggeredAt >= 1.4 &&
      (!this.audio.isSpeakingVoice() || t - this.cwBeatTriggeredAt >= 4.2)
    ) {
      this.beginCorruptionWorseBuildingFight();
    }
  }

  private beginCorruptionWorseBuildingFight(): void {
    this.switchActiveCharacterSilent('marc');
    this.equippedWeapon = 'rifle';
    this.weaponAmmo.rifle.clip = Math.max(this.weaponAmmo.rifle.clip, WEAPON_SPECS.rifle.clipSize);
    this.weaponAmmo.rifle.reserve = Math.max(this.weaponAmmo.rifle.reserve, 280);
    this.weaponAttachment.setEquipped('rifle');
    this.weaponAttachment.root.visible = true;
    this.crouched = false;

    const w = this.world.query;
    this.playerPos.set(79.4, this.getWalkableSurfaceY(79.4, 29.8, 0.5), 29.8);
    this.playerYaw = -Math.PI * 0.5;
    this.playerLocomotion = 'idle';
    this.playerGrounded = true;
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.set(0, this.playerYaw, 0);

    // Position Miggy & Zach holding cover inside the lobby firing out the entrance
    this.protagonistStates.miggy.pos.set(79.2, w.getGroundHeight(79.2, 32.3), 32.3);
    this.protagonistStates.miggy.yaw = -Math.PI * 0.5;
    this.protagonistStates.miggy.locomotion = 'crouch';
    if (this.corruptionMiggyWeapon) {
      this.corruptionMiggyWeapon.setEquipped('rifle');
      if (this.corruptionMiggyWeapon.root.parent !== this.characterRigs.miggy.weaponMount) {
        this.characterRigs.miggy.weaponMount.add(this.corruptionMiggyWeapon.root);
      }
      this.corruptionMiggyWeapon.root.visible = true;
    }

    this.protagonistStates.zach.pos.set(79.6, w.getGroundHeight(79.6, 27.6), 27.6);
    this.protagonistStates.zach.yaw = -Math.PI * 0.5;
    this.protagonistStates.zach.locomotion = 'crouch';
    if (this.corruptionZachWeapon) {
      this.corruptionZachWeapon.setEquipped('smg');
      if (this.corruptionZachWeapon.root.parent !== this.characterRigs.zach.weaponMount) {
        this.characterRigs.zach.weaponMount.add(this.corruptionZachWeapon.root);
      }
      this.corruptionZachWeapon.root.visible = true;
    }

    this.corruptionWorsePhase = 'building_fight';
    this.cwMarcGroundCooldown = 0.35;
    this.cwZachGroundCooldown = 0.45;
    this.wantedLevel = 0;
    this.wantedCooldown = 0;
    this.activeSpeeches.length = 0;
    this.audio.stopAllVoice();
    this.camYaw = -Math.PI * 0.5;
    this.camPitch = 0.08;
    this.snapCameraToPlayer();
    this.showToast('Hold Apex Financial lobby! Eliminate 50 corrupted attackers & drug dealers!');
    this.emitHud();
  }

  private findClosestCorruptionWorseEnemy(
    fromPos: THREE.Vector3,
    stage: 'ground_worse' | 'air_worse',
    maxDist = Infinity,
  ): Pedestrian | null {
    let best: Pedestrian | null = null;
    let bestD = maxDist;
    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];
      if (!p.isCorruptedAttacker || !p.alive || p.corruptionStage !== stage) continue;
      const d = Math.hypot(p.pos.x - fromPos.x, p.pos.z - fromPos.z);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  private updateCorruptionWorseBuildingFight(dt: number): void {
    // 1. Count newly killed 'ground_worse' enemies and mark corpses for clean disposal
    let activeAlive = 0;
    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];
      if (!p.isCorruptedAttacker || p.corruptionStage !== 'ground_worse') continue;
      if (p.alive) {
        activeAlive++;
      } else if (!p.cwCountedDead) {
        p.cwCountedDead = true;
        p.corpseDisposeTimer = 2.6;
        this.cwGroundKills++;
      }
    }

    // 2. Top up active enemy pool from off-screen up to 50 total
    while (activeAlive < 12 && this.cwGroundSpawned < 50) {
      this.spawnCorruptionWorseEnemy('ground_worse', this.cwGroundSpawned++);
      activeAlive++;
    }

    // Keep Marc topped up on rifle reserve if needed during 50-enemy siege
    if (this.weaponAmmo.rifle.reserve < 60) {
      this.weaponAmmo.rifle.reserve = 180;
    }

    // 3. Miggy & Zach AI fighting alongside Marc inside the building
    this.cwMarcGroundCooldown -= dt;
    this.cwZachGroundCooldown -= dt;
    const allies: {
      id: 'miggy' | 'zach';
      gun: 'rifle' | 'smg';
      weapon: WeaponRigAttachment | null;
      ready: boolean;
      phaseOff: number;
    }[] = [
      {
        id: 'miggy',
        gun: 'rifle',
        weapon: this.corruptionMiggyWeapon,
        ready: this.cwMarcGroundCooldown <= 0,
        phaseOff: 0.2,
      },
      {
        id: 'zach',
        gun: 'smg',
        weapon: this.corruptionZachWeapon,
        ready: this.cwZachGroundCooldown <= 0,
        phaseOff: 0.65,
      },
    ];

    for (const ally of allies) {
      const st = this.protagonistStates[ally.id];
      const rig = this.characterRigs[ally.id];
      const target = this.findClosestCorruptionWorseEnemy(st.pos, 'ground_worse', 52);
      const gh = this.getWalkableSurfaceY(st.pos.x, st.pos.z, st.pos.y);
      st.pos.y = gh;
      rig.root.position.copy(st.pos);
      if (target) {
        const dx = target.pos.x - st.pos.x;
        const dz = target.pos.z - st.pos.z;
        const d = Math.max(1, Math.hypot(dx, dz));
        st.yaw = dampAngle(st.yaw, Math.atan2(dx, dz), 10, dt);
        rig.root.rotation.set(0, st.yaw, 0);
        const aimPitch = THREE.MathUtils.clamp(
          -Math.atan2(target.pos.y + 1.25 - (st.pos.y + 1.1), d),
          -0.45,
          0.45,
        );
        if (ally.weapon) ally.weapon.root.visible = true;
        rig.setWeaponPose('twoHand', true, aimPitch, false, 0);
        rig.updateAnimation('crouch', dt, 0, this.elapsed + ally.phaseOff, 0, gh, false);
        if (ally.ready) {
          this.fireAllyShotAtTarget(rig, ally.weapon, target, ally.gun, ally.id === 'miggy' ? 18 : 16);
          if (ally.id === 'miggy') {
            this.cwMarcGroundCooldown = 0.65 + Math.random() * 0.3;
          } else {
            this.cwZachGroundCooldown = 0.58 + Math.random() * 0.3;
          }
        }
      } else {
        rig.root.rotation.set(0, st.yaw, 0);
        rig.setWeaponPose('twoHand', false, 0, false, 0);
        rig.updateAnimation('crouch', dt, 0, this.elapsed + ally.phaseOff, 0, gh, false);
      }
    }

    // 4. Advance once all 50 ground attackers are eliminated!
    if (this.cwGroundKills >= 50 || (this.cwGroundSpawned >= 50 && activeAlive === 0)) {
      this.cwGroundKills = 50;
      this.clearCorruptedAttackers();
      this.corruptionWorsePhase = 'go_to_roof';
      this.audio.playCheckpointChime(true);
      this.speakProtagonist(
        'marc',
        'All 50 are down! Head to the back elevator and get to the rooftop!',
        true,
        3.8,
        'gangster',
      );
      this.showToast('50 enemies eliminated! Take the back elevator to the top of the building!');
      this.emitHud();
    }
  }

  private triggerCorruptionWorseHeliArrive(): void {
    this.clearCorruptedAttackers();
    this.hideCorruptionCrewWeapons();
    this.cancelVehicleTransition();
    this.leftMouseDown = false;
    this.virtualFire = false;
    this.rightMouseAim = false;
    this.virtualAim = false;
    this.crouched = false;
    this.weaponWheelOpen = false;
    this.characterWheelOpen = false;

    const w = this.world.query;
    const apexRoof = w.rooftopDecks.find((d) => d.id === 'financial_tower_roof');
    const roofY = apexRoof?.y ?? 22.14;
    const heliX = apexRoof?.helipadX ?? 87.2;
    const heliZ = apexRoof?.helipadZ ?? 30.0;

    // Ensure Marc, Miggy & Zach are standing visibly together near the rooftop vestibule exit watching helicopter land
    for (const cid of CHARACTER_ORDER) {
      const rig = this.characterRigs[cid];
      rig.stopRagdoll();
      rig.root.parent?.remove(rig.root);
      this.scene.add(rig.root);
      this.protagonistStates[cid].vehicle = null;
      this.protagonistStates[cid].aircraft = null;
    }
    this.switchActiveCharacterSilent('marc');
    this.weaponAttachment.root.visible = false;
    this.playerRig.setWeaponPose('none', false, 0, false, 0);
    this.playerRig.setFirstPersonHidden(false);

    this.playerPos.set(heliX - 4.4, roofY, heliZ);
    this.playerYaw = Math.PI * 0.5;
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.set(0, this.playerYaw, 0);

    this.protagonistStates.miggy.pos.set(heliX - 4.6, roofY, heliZ + 1.5);
    this.protagonistStates.miggy.yaw = Math.PI * 0.5;
    this.characterRigs.miggy.root.position.copy(this.protagonistStates.miggy.pos);
    this.characterRigs.miggy.root.rotation.set(0, Math.PI * 0.5, 0);
    this.characterRigs.miggy.setWeaponPose('none', false, 0, false, 0);

    this.protagonistStates.zach.pos.set(heliX - 4.6, roofY, heliZ - 1.5);
    this.protagonistStates.zach.yaw = Math.PI * 0.5;
    this.characterRigs.zach.root.position.copy(this.protagonistStates.zach.pos);
    this.characterRigs.zach.root.rotation.set(0, Math.PI * 0.5, 0);
    this.characterRigs.zach.setWeaponPose('none', false, 0, false, 0);

    // Build Army Helicopter & Army Crew (Pilot + Door Soldier sitting beside Marc)
    if (this.armyHeli) {
      this.scene.remove(this.armyHeli.root);
      this.armyHeli.dispose();
    }
    this.armyHeli = new ArmyHelicopter(this.shouldCastShadows(), 'ARMY · SP-08');
    this.armyHeli.pos.set(42, 46, 18);
    this.armyHeli.yaw = Math.atan2(heliX - 42, heliZ - 18);
    this.armyHeli.syncTransform();
    this.scene.add(this.armyHeli.root);

    this.armyPilotRig?.dispose();
    this.armyPilotRig = new HumanoidRig(
      createArmySoldierAppearance(0),
      this.textures.contactShadow,
      this.shouldCastShadows(),
    );
    this.armyHeli.pilotSeat.add(this.armyPilotRig.root);
    this.armyPilotRig.root.position.set(0, -0.34, 0);
    this.armyPilotRig.updateAnimation('drive', 0.016, 0, 0, 0, 0);

    this.armyGunnerRig?.dispose();
    this.armyGunnerRig = new HumanoidRig(
      createArmySoldierAppearance(1),
      this.textures.contactShadow,
      this.shouldCastShadows(),
    );
    this.armyHeli.armySeat.add(this.armyGunnerRig.root);
    this.armyGunnerRig.root.position.set(0, -0.34, 0);
    this.armyGunnerRig.updateAnimation('drive', 0.016, 0, 0.3, 0, 0);

    // Spawn 2nd Army Helicopter carrying Kirs safely nearby in Downtown skies
    if (this.escortHeli) {
      this.scene.remove(this.escortHeli.root);
      this.escortHeli.dispose();
    }
    this.escortHeli = new ArmyHelicopter(this.shouldCastShadows(), 'ARMY · K-02');
    this.escortHeli.pos.set(58, 34, -8);
    this.escortHeli.yaw = 0.4;
    this.escortHeli.syncTransform();
    this.scene.add(this.escortHeli.root);

    this.escortPilotRig?.dispose();
    this.escortPilotRig = new HumanoidRig(
      createArmySoldierAppearance(0),
      this.textures.contactShadow,
      this.shouldCastShadows(),
    );
    this.escortHeli.pilotSeat.add(this.escortPilotRig.root);
    this.escortPilotRig.root.position.set(0, -0.34, 0);
    this.escortPilotRig.updateAnimation('drive', 0.016, 0, 0.5, 0, 0);

    this.corruptionWorsePhase = 'heli_arrive';
    this.rooftopBeaconGroup.visible = false;
    this.cwCutsceneTimer = 0;
    this.cwCutsceneBeat = 0;
    this.cwBeatTriggeredAt = 0;
    this.activeSpeeches.length = 0;
    this.audio.stopAllVoice();
    this.camPos.set(heliX - 10.5, roofY + 3.8, heliZ + 11.0);
    this.camTarget.set(heliX - 1.5, roofY + 4.5, heliZ);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);
    this.emitHud();
  }

  private updateCorruptionWorseHeliArrive(dt: number): void {
    this.cwCutsceneTimer += dt;
    const t = this.cwCutsceneTimer;
    const heli = this.armyHeli;
    if (!heli) return;

    const apexRoof = this.world.query.rooftopDecks.find((d) => d.id === 'financial_tower_roof');
    const roofY = apexRoof?.y ?? 22.14;
    const heliX = apexRoof?.helipadX ?? 87.2;
    const heliZ = apexRoof?.helipadZ ?? 30.0;

    for (let i = this.activeSpeeches.length - 1; i >= 0; i--) {
      if (this.stepSpeechEntry(this.activeSpeeches[i])) {
        this.activeSpeeches.splice(i, 1);
      }
    }

    // 1. Flight path: Approach (0..3.6s) -> Landed on helipad (3.6..7.4s) -> Lift off toward Downtown (7.4..9.4s)
    if (t < 3.6) {
      const p = THREE.MathUtils.smoothstep(t / 3.6, 0, 1);
      heli.pos.set(
        THREE.MathUtils.lerp(42, heliX, p),
        THREE.MathUtils.lerp(45, roofY + 0.08, p),
        THREE.MathUtils.lerp(16, heliZ, p),
      );
      heli.yaw = dampAngle(heli.yaw, 0.12, 3.2, dt);
      heli.pitch = THREE.MathUtils.lerp(0.18, -0.05, Math.min(1, p * 1.15));
      heli.roll = THREE.MathUtils.lerp(-0.12, 0, p);
      this.camPos.set(heliX - 9.8, roofY + 3.6, heliZ + 10.5);
      this.camTarget.lerp(this._v1.set(heli.pos.x - 1.2, heli.pos.y + 1.8, heli.pos.z), 0.14);
    } else if (t < 7.4) {
      heli.pos.set(heliX, roofY + 0.05, heliZ);
      heli.yaw = dampAngle(heli.yaw, 0.0, 5, dt);
      heli.pitch = THREE.MathUtils.damp(heli.pitch, 0, 6, dt);
      heli.roll = THREE.MathUtils.damp(heli.roll, 0, 6, dt);
      // Climb aboard at t >= 3.85s
      if (this.cwCutsceneBeat === 0 && t >= 3.85) {
        this.cwCutsceneBeat = 1;
        this.cwBeatTriggeredAt = t;
        this.seatCrewInArmyHelicopter(heli);
        this.audio.playCarDoorLatch();
        const armyWorld = new THREE.Vector3();
        this.armyGunnerRig?.root.getWorldPosition(armyWorld);
        this.speakLine(
          -501,
          'Army Soldier',
          'Shoot the drug dealers and corrupted people! There are 100 more!',
          'angry',
          armyWorld.x,
          armyWorld.y + 1.9,
          armyWorld.z,
          4.2,
          true,
          true,
          'male',
        );
        this.emitHud();
      }
      // Close-up framing inside open helicopter door showing Marc & the Army soldier sitting together
      this.camPos.lerp(this._v1.set(heliX - 4.4, roofY + 2.05, heliZ + 2.3), 1 - Math.exp(-4.5 * dt));
      this.camTarget.lerp(this._v2.set(heliX - 0.5, roofY + 1.45, heliZ - 0.25), 1 - Math.exp(-5.0 * dt));
    } else {
      const p = THREE.MathUtils.smoothstep((t - 7.4) / 2.0, 0, 1);
      heli.pos.set(
        THREE.MathUtils.lerp(heliX, 60.5, p),
        THREE.MathUtils.lerp(roofY + 0.05, 13.8, p) + Math.sin(p * Math.PI) * 3.5,
        THREE.MathUtils.lerp(heliZ, 4.0, p),
      );
      heli.yaw = dampAngle(heli.yaw, 0.15, 3, dt);
      heli.pitch = 0.12 * Math.sin(p * Math.PI);
      heli.roll = -0.14 * p;
      this.camPos.set(heli.pos.x - 7.2, heli.pos.y + 2.4, heli.pos.z + 5.6);
      this.camTarget.set(heli.pos.x, heli.pos.y + 1.3, heli.pos.z);
    }
    heli.syncTransform();

    if (this.cwCutsceneBeat === 0) {
      this.playerRig.updateAnimation('idle', dt, 0, this.elapsed, 0, roofY, false);
      this.characterRigs.miggy.updateAnimation('idle', dt, 0, this.elapsed + 0.3, 0, roofY, false);
      this.characterRigs.zach.updateAnimation('idle', dt, 0, this.elapsed + 0.6, 0, roofY, false);
    } else {
      this.playerRig.updateAnimation('drive', dt, 0, this.elapsed, 0, 0);
      this.characterRigs.miggy.updateAnimation('drive', dt, 0, this.elapsed + 0.3, 0, 0);
      this.characterRigs.zach.updateAnimation('drive', dt, 0, this.elapsed + 0.6, 0, 0);
    }
    this.armyPilotRig?.updateAnimation('drive', dt, 0, this.elapsed + 0.2, 0, 0);
    this.armyGunnerRig?.updateAnimation('drive', dt, 0, this.elapsed + 0.7, 0, 0, this.cwCutsceneBeat === 1);

    if (this.escortHeli) {
      this.escortHeli.pos.set(
        58 + Math.cos(this.elapsed * 0.45) * 6,
        28.5 + Math.sin(this.elapsed * 0.7) * 0.6,
        -14 + Math.sin(this.elapsed * 0.45) * 8,
      );
      this.escortHeli.yaw += 0.2 * dt;
      this.escortHeli.syncTransform();
    }

    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);
    const atmo = this.atmosphere.update(
      dt,
      this.elapsed,
      this.camTarget,
      false,
      this.scene,
      this.renderer,
      this.sunLight,
      this.hemiLight,
      this.rimLight,
      () => {},
      (strength) => this.audio.playThunder(strength),
    );
    this.lastAtmo = atmo;
    this.world.updateWater(this.elapsed);
    this.world.updateAtmosphere(atmo.nightFactor, atmo.wetness, atmo.waterColor);
    this.particles.update(dt);
    this.tracers.update(dt);
    heli.update(dt);
    this.escortHeli?.update(dt);
    this.updateAudio();
    this.sunLight.target.position.copy(this.camTarget);
    this.sunLight.target.updateMatrixWorld();

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= this.hudEmitInterval) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }

    if (t >= 9.4) {
      this.beginCorruptionWorseHeliFight();
    }
  }

  private seatCrewInArmyHelicopter(heli: ArmyHelicopter): void {
    this.weaponAttachment.root.visible = false;
    this.hideCorruptionCrewWeapons();

    const seats: { id: CharacterId; seat: THREE.Group; phase: number }[] = [
      { id: 'marc', seat: heli.marcSeat, phase: 0 },
      { id: 'miggy', seat: heli.miggySeat, phase: 0.35 },
      { id: 'zach', seat: heli.zachSeat, phase: 0.7 },
    ];
    for (const s of seats) {
      const rig = this.characterRigs[s.id];
      rig.stopRagdoll();
      rig.setWeaponPose('none', false, 0, false, 0);
      rig.root.parent?.remove(rig.root);
      s.seat.add(rig.root);
      rig.root.position.set(0, -0.34, 0);
      rig.root.rotation.set(0, 0, 0);
      rig.updateAnimation('drive', 0.016, 0, this.elapsed + s.phase, 0, 0);
      this.protagonistStates[s.id].vehicle = null;
      this.protagonistStates[s.id].aircraft = null;
      this.protagonistStates[s.id].locomotion = 'drive';
    }
  }

  private beginCorruptionWorseHeliFight(): void {
    this.switchActiveCharacterSilent('marc');
    this.playerVehicle = null;
    this.playerAircraft = null;
    this.crouched = false;

    const heli = this.armyHeli;
    if (heli) {
      this.seatCrewInArmyHelicopter(heli);
      // Lower altitude right above Downtown Financial street battleground so Marc can shoot quickly!
      heli.pos.set(60.5, 12.2, 4.0);
      heli.yaw = 0.0;
      heli.pitch = 0.04;
      heli.roll = -0.14;
      heli.syncTransform();
      heli.marcSeat.getWorldPosition(this.playerPos);
    }

    this.clearCorruptedAttackers();
    this.cwAirSpawned = 0;
    this.cwAirKills = 0;
    for (let i = 0; i < 16; i++) {
      this.spawnCorruptionWorseEnemy('air_worse', this.cwAirSpawned++);
    }

    this.corruptionWorsePhase = 'heli_fight';
    this.cwHeliFlightTime = 0;
    this.cwHeliFireCooldown = 0;
    this.cwMiggyHeliCooldown = 0.25;
    this.cwMarcAirSpoke = false;
    this.cwArmyKirsSpoke = false;
    this.wantedLevel = 0;
    this.wantedCooldown = 0;
    this.activeSpeeches.length = 0;
    this.audio.stopAllVoice();

    // Point gunner crosshair directly down onto the overrun Downtown street below
    this.camYaw = -Math.PI * 0.5;
    this.camPitch = 0.56;
    this.updateCamera(0.016);
    this.showToast('Man the Army Machine Gun! Shoot all 100 corrupted people & drug dealers!');
    this.emitHud();
  }

  private fireHelicopterMg(): void {
    const heli = this.armyHeli;
    if (
      !heli ||
      !this.isInHeliGunnerMode() ||
      this.wasted ||
      this.cwHeliFireCooldown > 0
    ) {
      return;
    }

    this.cwHeliFireCooldown = 0.075;
    heli.triggerMuzzleFlash('marc');
    heli.getMuzzleWorldPos('marc', this._muzzlePos);
    this.audio.playHeavyMgShot(1.0);

    // Raycast directly along center crosshair toward streets, rooftop, or boss helicopter
    this._rayDir.set(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    this._rayDir.x += (Math.random() - 0.5) * 0.014;
    this._rayDir.y += (Math.random() - 0.5) * 0.014;
    this._rayDir.z += (Math.random() - 0.5) * 0.014;
    this._rayDir.normalize();
    this._rayOrigin.copy(this.camera.position);

    const maxDist = 125;
    let bestT = maxDist;
    let hitPed: Pedestrian | null = null;
    let hitType: 'none' | 'building' | 'ground' | 'ped' | 'heli' = 'none';

    const blds = this.world.query.buildings;
    for (let i = 0; i < blds.length; i++) {
      const b = blds[i];
      if (b.allowBullets) continue;
      const t = intersectRayAABB(
        this._rayOrigin.x,
        this._rayOrigin.y,
        this._rayOrigin.z,
        this._rayDir.x,
        this._rayDir.y,
        this._rayDir.z,
        b.minX,
        b.minY ?? 0,
        b.minZ,
        b.maxX,
        b.height,
        b.maxZ,
      );
      if (t !== null && t > 2.0 && t < bestT) {
        bestT = t;
        hitType = 'building';
      }
    }

    const w = this.world.query;
    for (let dist = 2.5; dist <= bestT; dist += 2.0) {
      const gx = this._rayOrigin.x + this._rayDir.x * dist;
      const gy = this._rayOrigin.y + this._rayDir.y * dist;
      const gz = this._rayOrigin.z + this._rayDir.z * dist;
      const gh = w.getGroundHeight(gx, gz);
      if (gy <= gh) {
        bestT = dist;
        hitType = 'ground';
        break;
      }
    }

    if (this.fullCorruptPhase === 'heli_boss' && this.fcEnemyHeli) {
      const center = this.fcEnemyHeli.getCenterWorldPos(this._v1);
      const radius = this.fcEnemyHeli.getHitRadius();
      const ox = center.x - this._rayOrigin.x;
      const oy = center.y - this._rayOrigin.y;
      const oz = center.z - this._rayOrigin.z;
      const proj = ox * this._rayDir.x + oy * this._rayDir.y + oz * this._rayDir.z;
      if (proj > 3.0 && proj < bestT) {
        const px = this._rayOrigin.x + this._rayDir.x * proj - center.x;
        const py = this._rayOrigin.y + this._rayDir.y * proj - center.y;
        const pz = this._rayOrigin.z + this._rayDir.z * proj - center.z;
        if (px * px + py * py + pz * pz <= radius * radius) {
          bestT = proj;
          hitType = 'heli';
        }
      }
    }

    const expectedStage: Pedestrian['corruptionStage'] =
      this.fullCorruptPhase === 'heli_fight'
        ? 'fc_air'
        : this.fullCorruptPhase === 'helipad_clear'
          ? 'fc_helipad'
          : this.corruptionWorsePhase === 'heli_fight'
            ? 'air_worse'
            : undefined;
    if (expectedStage) {
      for (let i = 0; i < this.pedestrians.length; i++) {
        const ped = this.pedestrians[i];
        if (!ped.alive || !ped.isCorruptedAttacker || ped.corruptionStage !== expectedStage) {
          continue;
        }
        const cy = ped.pos.y + 0.95;
        const ox = ped.pos.x - this._rayOrigin.x;
        const oy = cy - this._rayOrigin.y;
        const oz = ped.pos.z - this._rayOrigin.z;
        const proj = ox * this._rayDir.x + oy * this._rayDir.y + oz * this._rayDir.z;
        if (proj < 2.0 || proj > bestT) continue;
        const px = this._rayOrigin.x + this._rayDir.x * proj - ped.pos.x;
        const py = this._rayOrigin.y + this._rayDir.y * proj - cy;
        const pz = this._rayOrigin.z + this._rayDir.z * proj - ped.pos.z;
        if (px * px + pz * pz < 0.72 * 0.72 && Math.abs(py) < 1.1) {
          bestT = proj;
          hitType = 'ped';
          hitPed = ped;
        }
      }
    }

    this._hitPos.set(
      this._rayOrigin.x + this._rayDir.x * bestT,
      this._rayOrigin.y + this._rayDir.y * bestT,
      this._rayOrigin.z + this._rayDir.z * bestT,
    );
    this.tracers.spawn(this._muzzlePos, this._hitPos, 1.35);

    if (hitType === 'heli' && this.fcEnemyHeli) {
      this.hitMarkerTimer = 0.12;
      this.particles.spawnSpark(
        this._hitPos,
        this._v2.set(-this._rayDir.x * 3.0, 2.5, -this._rayDir.z * 3.0),
      );
      this.audio.playBulletImpact('metal', this._hitPos.distanceTo(this.playerPos));
      this.fcEnemyHeliHp = Math.max(0, this.fcEnemyHeliHp - 36);
      if (this.fcEnemyHeliHp <= 450 && !this.fcEnemyHeliOnFireTriggered) {
        this.fcEnemyHeliOnFireTriggered = true;
        this.fcEnemyHeli.setOnFire(true);
        this.fcCameraShake = 0.18;
        this.showToast("Corrupted helicopter is on fire! We're speeding away — finish it off!");
      }
      if (this.fcEnemyHeliHp <= 0) {
        this.triggerFullCorruptHeliExplosion();
      }
    } else if (hitType === 'ped' && hitPed) {
      this.hitMarkerTimer = 0.12;
      const fLen = Math.hypot(this._rayDir.x, this._rayDir.z) || 1;
      const nx = this._rayDir.x / fLen;
      const nz = this._rayDir.z / fLen;
      this.particles.spawnBlood(this._hitPos, this._v2.set(nx, 0.35, nz), 1.6);
      this.audio.playBulletFleshHit(true);
      hitPed.hp = Math.max(0, hitPed.hp - 75);
      if (hitPed.hp <= 0 && hitPed.alive) {
        hitPed.alive = false;
        hitPed.deadRagdollFrozen = false;
        hitPed.isActivelySpeakingUntil = 0;
        if (hitPed.weaponAttachment) hitPed.weaponAttachment.root.visible = false;
        if (hitPed.state !== 'ragdoll') {
          hitPed.state = 'ragdoll';
          hitPed.rig.startRagdoll(
            new THREE.Vector3(nx * 5.8, 1.6, nz * 5.8),
            new THREE.Vector3((Math.random() - 0.5) * 6, 3, (Math.random() - 0.5) * 6),
          );
        }
        this.cash += 80;
      }
    } else if (hitType === 'ground' || hitType === 'building') {
      this.particles.spawnSpark(
        this._hitPos,
        this._v2.set(-this._rayDir.x * 2.5, 2.4, -this._rayDir.z * 2.5),
      );
      this.audio.playBulletImpact('concrete', this._hitPos.distanceTo(this.playerPos));
    }
  }

  private updateCorruptionWorseHeliFight(dt: number): void {
    const heli = this.armyHeli;
    if (!heli) return;

    this.cwHeliFlightTime += dt;
    if (this.cwHeliFireCooldown > 0) this.cwHeliFireCooldown -= dt;

    // Low gunship orbit over open Downtown Financial avenues (x=59.5 ± 5.2, y=12.2, z=-22..+22)
    const orbitT = this.cwHeliFlightTime * 0.34;
    const hx = 59.5 + Math.sin(orbitT) * 5.2;
    const hz = Math.sin(orbitT * 0.55) * 20.0;
    const hy = 12.2 + Math.sin(this.cwHeliFlightTime * 1.4) * 0.35;
    heli.pos.set(hx, hy, hz);
    // Keep Marc's open -X door oriented smoothly toward the street battleground around (48, 0)
    const dxCenter = 48 - hx;
    const dzCenter = 0 - hz;
    const desiredYaw = Math.atan2(dzCenter, -dxCenter);
    heli.yaw = dampAngle(heli.yaw, desiredYaw, 2.4, dt);
    heli.pitch = 0.04;
    heli.roll = -0.16;
    heli.syncTransform();

    heli.marcSeat.getWorldPosition(this.playerPos);
    this.playerYaw = this.camYaw;
    this.playerLocomotion = 'drive';
    this.playerGrounded = false;

    this.playerRig.updateAnimation('drive', dt, 0, this.elapsed, 0, 0);
    this.characterRigs.miggy.updateAnimation('drive', dt, 0, this.elapsed + 0.35, 0, 0);
    this.characterRigs.zach.updateAnimation('drive', dt, 0, this.elapsed + 0.7, 0, 0);
    this.armyPilotRig?.updateAnimation('drive', dt, 0, this.elapsed + 0.2, 0, 0);
    this.armyGunnerRig?.updateAnimation(
      'drive',
      dt,
      0,
      this.elapsed + 0.8,
      0,
      0,
      this.cwArmyKirsSpoke && this.cwHeliFlightTime < 10.5,
    );

    if (this.escortHeli) {
      this.escortHeli.pos.set(
        58 + Math.cos(this.elapsed * 0.45) * 6.5,
        24.5 + Math.sin(this.elapsed * 0.8) * 0.5,
        -18 + Math.sin(this.elapsed * 0.45) * 9.0,
      );
      this.escortHeli.yaw += 0.24 * dt;
      this.escortHeli.roll = -0.14;
      this.escortHeli.syncTransform();
    }

    // Automatic firing when player holds fire button / J / E / Touch Fire
    if (
      this.leftMouseDown ||
      this.keys['KeyJ'] ||
      this.keys['KeyE'] ||
      this.virtualFire
    ) {
      this.fireHelicopterMg();
    }

    // Mid-fight scripted radio/cabin exchange about Kirs
    if (!this.cwMarcAirSpoke && this.cwHeliFlightTime >= 1.8) {
      this.cwMarcAirSpoke = true;
      this.speakProtagonist(
        'marc',
        "This is like World War 8! Shit, what is wrong with these people! And I'm wondering, WHERE'S KIRS?!",
        true,
        5.0,
        'angry',
      );
    } else if (
      this.cwMarcAirSpoke &&
      !this.cwArmyKirsSpoke &&
      this.cwHeliFlightTime >= 7.2 &&
      (!this.audio.isSpeakingVoice() || this.cwHeliFlightTime >= 8.2)
    ) {
      this.cwArmyKirsSpoke = true;
      const armyWorld = new THREE.Vector3();
      this.armyGunnerRig?.root.getWorldPosition(armyWorld);
      this.speakLine(
        -501,
        'Army Soldier',
        "She's inside in the other helicopter, don't worry she's not dead.",
        'calm',
        armyWorld.x,
        armyWorld.y + 1.9,
        armyWorld.z,
        4.2,
        true,
        true,
        'male',
      );
    }

    // Count kills & top up 100 street enemies in batches of 16
    let activeAlive = 0;
    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];
      if (!p.isCorruptedAttacker || p.corruptionStage !== 'air_worse') continue;
      if (p.alive) {
        activeAlive++;
      } else if (!p.cwCountedDead) {
        p.cwCountedDead = true;
        p.corpseDisposeTimer = 2.6;
        this.cwAirKills++;
      }
    }
    while (activeAlive < 16 && this.cwAirSpawned < 100) {
      this.spawnCorruptionWorseEnemy('air_worse', this.cwAirSpawned++);
      activeAlive++;
    }

    // Miggy fires his helicopter-mounted machine gun fast at enemies below!
    this.cwMiggyHeliCooldown -= dt;
    const miggyTarget = this.findClosestCorruptionWorseEnemy(heli.pos, 'air_worse', 75);
    if (miggyTarget) {
      heli.aimGunWorld('miggy', this._v1.set(miggyTarget.pos.x, miggyTarget.pos.y + 1.1, miggyTarget.pos.z));
      if (this.cwMiggyHeliCooldown <= 0) {
        this.cwMiggyHeliCooldown = 0.24;
        heli.triggerMuzzleFlash('miggy');
        heli.getMuzzleWorldPos('miggy', this._muzzlePos);
        this.audio.playHeavyMgShot(0.45);
        this._hitPos.set(
          miggyTarget.pos.x + (Math.random() - 0.5) * 0.2,
          miggyTarget.pos.y + 1.15,
          miggyTarget.pos.z + (Math.random() - 0.5) * 0.2,
        );
        this.tracers.spawn(this._muzzlePos, this._hitPos, 1.15);
        const dirX = this._hitPos.x - this._muzzlePos.x;
        const dirZ = this._hitPos.z - this._muzzlePos.z;
        const fLen = Math.hypot(dirX, dirZ) || 1;
        this.particles.spawnBlood(this._hitPos, this._v2.set(dirX / fLen, 0.35, dirZ / fLen), 1.1);
        miggyTarget.hp = Math.max(0, miggyTarget.hp - 48);
        if (miggyTarget.hp <= 0 && miggyTarget.alive) {
          miggyTarget.alive = false;
          miggyTarget.deadRagdollFrozen = false;
          miggyTarget.isActivelySpeakingUntil = 0;
          if (miggyTarget.weaponAttachment) miggyTarget.weaponAttachment.root.visible = false;
          if (miggyTarget.state !== 'ragdoll') {
            miggyTarget.state = 'ragdoll';
            miggyTarget.rig.startRagdoll(
              new THREE.Vector3((dirX / fLen) * 4.5, 1.2, (dirZ / fLen) * 4.5),
              new THREE.Vector3((Math.random() - 0.5) * 5, 2, (Math.random() - 0.5) * 5),
            );
          }
          this.cash += 60;
        }
      }
    }

    if (this.cwAirKills >= 100 || (this.cwAirSpawned >= 100 && activeAlive === 0)) {
      this.cwAirKills = 100;
      this.beginCorruptionWorseHeliLand();
    }
  }

  private beginCorruptionWorseHeliLand(): void {
    this.clearCorruptedAttackers();
    this.leftMouseDown = false;
    this.virtualFire = false;
    this.playerRig.setFirstPersonHidden(false);

    if (this.armyHeli) {
      this.cwHeliStartPos.copy(this.armyHeli.pos);
      this.cwHeliStartYaw = this.armyHeli.yaw;
    }
    this.corruptionWorsePhase = 'heli_land';
    this.cwCutsceneTimer = 0;
    this.cwCutsceneBeat = 0;
    this.activeSpeeches.length = 0;
    this.audio.stopAllVoice();
    this.emitHud();
  }

  private updateCorruptionWorseHeliLand(dt: number): void {
    this.cwCutsceneTimer += dt;
    const t = this.cwCutsceneTimer;
    const heli = this.armyHeli;
    if (!heli) return;

    const otherRoof = this.world.query.rooftopDecks.find((d) => d.id === 'other_tower_roof');
    const landX = otherRoof?.helipadX ?? 80.5;
    const landY = otherRoof?.y ?? 22.14;
    const landZ = otherRoof?.helipadZ ?? -30.0;

    if (t <= 4.2) {
      const p = THREE.MathUtils.smoothstep(t / 4.2, 0, 1);
      heli.pos.set(
        THREE.MathUtils.lerp(this.cwHeliStartPos.x, landX, p),
        THREE.MathUtils.lerp(this.cwHeliStartPos.y, landY + 0.06, p) + Math.sin(p * Math.PI) * 9.5,
        THREE.MathUtils.lerp(this.cwHeliStartPos.z, landZ, p),
      );
      heli.yaw = dampAngle(this.cwHeliStartYaw, Math.PI * 0.9, 2.2 * dt * 60, dt);
      heli.pitch = 0.08 * Math.sin(p * Math.PI);
      heli.roll = -0.1 * (1 - p);
      heli.syncTransform();
      this.camPos.set(landX - 14.5, landY + 6.5, landZ + 12.5);
      this.camTarget.set(heli.pos.x, heli.pos.y + 1.4, heli.pos.z);
    } else {
      heli.pos.set(landX, landY + 0.05, landZ);
      heli.pitch = 0;
      heli.roll = 0;
      heli.syncTransform();
      this.camPos.set(landX - 9.0, landY + 3.2, landZ + 8.5);
      this.camTarget.set(landX, landY + 1.4, landZ);

      // Award $9,000 + RESPECT + banner on touchdown, then fade screen cleanly!
      if (this.cwCutsceneBeat === 0) {
        this.cwCutsceneBeat = 1;
        this.cash += 9000;
        this.respect += 100;
        this.audio.playMissionPassed();
        this.missionRewardBanner = {
          title: 'CORRUPTION BECOMES WORSE',
          respectText: 'RESPECT +',
          cashBonus: 9000,
        };
        this.missionRewardTimer = 6.5;
        this.showToast('Mission Passed! Respect + & +$9,000 Bonus');
        this.emitHud();
      }
      if (t >= 4.7 && t < 5.7) {
        this.introFadeOpacity = THREE.MathUtils.clamp((t - 4.7) / 1.0, 0, 1);
      } else if (t >= 5.7) {
        this.finishHeliLandingToRooftop(landX, landY, landZ);
        return;
      }
    }

    this.playerRig.updateAnimation('drive', dt, 0, this.elapsed, 0, 0);
    this.characterRigs.miggy.updateAnimation('drive', dt, 0, this.elapsed + 0.35, 0, 0);
    this.characterRigs.zach.updateAnimation('drive', dt, 0, this.elapsed + 0.7, 0, 0);
    this.armyPilotRig?.updateAnimation('drive', dt, 0, this.elapsed + 0.2, 0, 0);
    this.armyGunnerRig?.updateAnimation('drive', dt, 0, this.elapsed + 0.8, 0, 0);

    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);
    const atmo = this.atmosphere.update(
      dt,
      this.elapsed,
      this.camTarget,
      false,
      this.scene,
      this.renderer,
      this.sunLight,
      this.hemiLight,
      this.rimLight,
      () => {},
      (strength) => this.audio.playThunder(strength),
    );
    this.lastAtmo = atmo;
    this.world.updateWater(this.elapsed);
    this.world.updateAtmosphere(atmo.nightFactor, atmo.wetness, atmo.waterColor);
    this.particles.update(dt);
    this.tracers.update(dt);
    heli.update(dt);
    this.escortHeli?.update(dt);
    this.updateAudio();
    this.sunLight.target.position.copy(this.camTarget);
    this.sunLight.target.updateMatrixWorld();

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= this.hudEmitInterval) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private finishHeliLandingToRooftop(landX: number, landY: number, landZ: number): void {
    // Dismount Marc, Miggy & Zach cleanly onto the Downtown North Tower rooftop beside the Army helicopter
    for (const cid of CHARACTER_ORDER) {
      const rig = this.characterRigs[cid];
      rig.stopRagdoll();
      rig.root.parent?.remove(rig.root);
      this.scene.add(rig.root);
      this.protagonistStates[cid].vehicle = null;
      this.protagonistStates[cid].aircraft = null;
      this.protagonistStates[cid].locomotion = 'idle';
    }
    this.switchActiveCharacterSilent('marc');
    this.playerPos.set(landX - 4.2, landY, landZ + 1.0);
    this.playerYaw = Math.PI * 0.5;
    this.playerGrounded = true;
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.set(0, this.playerYaw, 0);
    this.playerRig.setFirstPersonHidden(this.firstPerson);
    this.weaponAttachment.setEquipped('rifle');
    this.weaponAttachment.root.visible = true;

    this.protagonistStates.miggy.pos.set(landX - 4.8, landY, landZ + 3.2);
    this.protagonistStates.miggy.yaw = Math.PI * 0.65;
    this.characterRigs.miggy.root.position.copy(this.protagonistStates.miggy.pos);
    this.characterRigs.miggy.root.rotation.set(0, this.protagonistStates.miggy.yaw, 0);

    this.protagonistStates.zach.pos.set(landX - 4.8, landY, landZ - 1.2);
    this.protagonistStates.zach.yaw = Math.PI * 0.35;
    this.characterRigs.zach.root.position.copy(this.protagonistStates.zach.pos);
    this.characterRigs.zach.root.rotation.set(0, this.protagonistStates.zach.yaw, 0);

    this.corruptionWorsePhase = 'post_dialogue';
    this.cwPostDialogueStep = 0;
    this.cwPostDialogueTimer = 0;
    this.cwHeliCleanupTimer = 0;
    this.introFadeOpacity = 1.0;
    this.introPostFadeTimer = 1.0;
    this.introPostFadeDuration = 1.0;
    this.introPostFadePeak = 1.0;
    this.camYaw = -Math.PI * 0.5;
    this.camPitch = 0.24;
    this.snapCameraToPlayer();
    this.emitHud();
  }

  private updateCorruptionWorsePostDialogue(dt: number): void {
    this.cwPostDialogueTimer += dt;
    this.cwHeliCleanupTimer += dt;
    this.introFadeOpacity = Math.max(0, this.introFadeOpacity - dt * 1.15);

    if (this.cwPostDialogueStep === 0 && this.cwPostDialogueTimer >= 0.45) {
      this.cwPostDialogueStep = 1;
      this.speakProtagonist(
        'marc',
        "I'm sweating right now and that shit was crazy!",
        true,
        3.6,
        'calm',
      );
    } else if (
      this.cwPostDialogueStep === 1 &&
      this.cwPostDialogueTimer >= 4.2 &&
      (!this.audio.isSpeakingVoice() || this.cwPostDialogueTimer >= 5.0)
    ) {
      this.cwPostDialogueStep = 2;
      this.speakProtagonist(
        'zach',
        'Very crazy my friend!',
        true,
        3.0,
        'calm',
      );
    } else if (
      this.cwPostDialogueStep === 2 &&
      this.cwPostDialogueTimer >= 7.6 &&
      (!this.audio.isSpeakingVoice() || this.cwPostDialogueTimer >= 8.5)
    ) {
      this.cwPostDialogueStep = 3;
      this.speakProtagonist(
        'miggy',
        "If the army didn't help us, then we are all gonna die!",
        true,
        4.2,
        'angry',
      );
    }

    // Lift Army & Escort helicopters off neatly after the trio disembarks & talks
    if (this.cwPostDialogueStep >= 3 && this.cwPostDialogueTimer >= 12.2) {
      const dep = (this.cwPostDialogueTimer - 12.2) * 8.5;
      if (this.armyHeli) {
        this.armyHeli.pos.y += dep * dt * 1.4;
        this.armyHeli.pos.x -= dep * dt * 0.6;
        this.armyHeli.syncTransform();
      }
      if (this.escortHeli) {
        this.escortHeli.pos.y += dep * dt * 1.2;
        this.escortHeli.syncTransform();
      }
    }

    if (this.cwPostDialogueStep >= 3 && this.cwPostDialogueTimer >= 15.5) {
      this.cleanupCorruptionWorseEntities();
      this.corruptionWorsePhase = 'completed';
      this.setNonEnemyNpcsSuppressed(false);
      this.emitHud();
    }
  }

  private updateCorruptionWorseMission(dt: number): void {
    if (this.multiplayerMode) {
      if (this.downtownMarkerGroup) this.downtownMarkerGroup.visible = false;
      return;
    }
    const blockingMission =
      this.industrialTourPhase === 'cutscene' ||
      this.industrialTourPhase === 'tour' ||
      this.industrialTourPhase === 'finish' ||
      this.corruptionPhase === 'cutscene' ||
      this.corruptionPhase === 'ambush_fight' ||
      this.corruptionPhase === 'driveby_hunt' ||
      this.corruptionPhase === 'done_marker';

    if (this.downtownMarkerGroup) {
      this.downtownMarkerGroup.visible =
        this.corruptionWorsePhase === 'available' && !blockingMission;
      if (this.downtownMarkerGroup.visible) {
        this.downtownMarkerRing.rotation.z = this.elapsed * 1.4;
        const pulse = 1 + Math.sin(this.elapsed * 3.5) * 0.08;
        this.downtownMarkerRing.scale.set(pulse, pulse, 1);
        if (
          !this.wasted &&
          !this.playerAircraft &&
          Math.hypot(
            this.playerPos.x - DOWNTOWN_WORSE_MISSION_POS.x,
            this.playerPos.z - DOWNTOWN_WORSE_MISSION_POS.z,
          ) < 4.5
        ) {
          this.startCorruptionWorseCutscene();
          return;
        }
      }
    }

    if (this.rooftopBeaconGroup) {
      this.rooftopBeaconGroup.visible = this.corruptionWorsePhase === 'go_to_roof';
      if (this.rooftopBeaconGroup.visible) {
        if (this.playerPos.y < 15) {
          this.rooftopBeaconGroup.position.set(92.7, 0.14, 30.0);
        } else {
          this.rooftopBeaconGroup.position.set(87.2, 22.14, 30.0);
        }
        this.rooftopBeaconRing.rotation.z = this.elapsed * 1.6;
        const pulse = 1 + Math.sin(this.elapsed * 4.0) * 0.1;
        this.rooftopBeaconRing.scale.set(pulse, pulse, 1);
      }
    }

    if (this.corruptionWorsePhase === 'building_fight') {
      this.updateCorruptionWorseBuildingFight(dt);
    } else if (this.corruptionWorsePhase === 'go_to_roof') {
      // Trigger helicopter arrival when player exits the rooftop vestibule out onto open Apex Financial helipad!
      if (
        !this.wasted &&
        this.playerPos.y >= 20.0 &&
        this.playerPos.x >= 81.8 &&
        Math.abs(this.playerPos.z - 30.0) <= 13.0
      ) {
        this.triggerCorruptionWorseHeliArrive();
      }
    } else if (this.corruptionWorsePhase === 'heli_fight') {
      this.updateCorruptionWorseHeliFight(dt);
    } else if (this.corruptionWorsePhase === 'post_dialogue') {
      this.updateCorruptionWorsePostDialogue(dt);
    }
  }

  private cleanupCorruptionWorseEntities(): void {
    this.hideCorruptionCrewWeapons();
    this.clearCorruptedAttackers();
    for (const cid of CHARACTER_ORDER) {
      const rig = this.characterRigs[cid];
      if (rig.root.parent && rig.root.parent !== this.scene) {
        rig.root.parent.remove(rig.root);
        this.scene.add(rig.root);
      }
      this.protagonistStates[cid].vehicle = null;
      this.protagonistStates[cid].aircraft = null;
    }
    if (this.armyPilotRig) {
      this.armyPilotRig.root.parent?.remove(this.armyPilotRig.root);
      this.armyPilotRig.dispose();
      this.armyPilotRig = null;
    }
    if (this.armyGunnerRig) {
      this.armyGunnerRig.root.parent?.remove(this.armyGunnerRig.root);
      this.armyGunnerRig.dispose();
      this.armyGunnerRig = null;
    }
    if (this.escortPilotRig) {
      this.escortPilotRig.root.parent?.remove(this.escortPilotRig.root);
      this.escortPilotRig.dispose();
      this.escortPilotRig = null;
    }
    if (this.armyHeli) {
      this.scene.remove(this.armyHeli.root);
      this.armyHeli.dispose();
      this.armyHeli = null;
    }
    if (this.escortHeli) {
      this.scene.remove(this.escortHeli.root);
      this.escortHeli.dispose();
      this.escortHeli = null;
    }
    if (this.rooftopBeaconGroup) {
      this.rooftopBeaconGroup.visible = false;
    }
  }

  private cleanupCorruptionWorseOnWasted(): void {
    if (
      this.corruptionWorsePhase === 'available' ||
      this.corruptionWorsePhase === 'completed'
    ) {
      return;
    }
    this.cleanupCorruptionWorseEntities();
    this.playerRig.setFirstPersonHidden(false);
    this.introFadeOpacity = 0;
    this.corruptionWorsePhase = 'available';
    this.setNonEnemyNpcsSuppressed(false);
    this.cwGroundSpawned = 0;
    this.cwGroundKills = 0;
    this.cwAirSpawned = 0;
    this.cwAirKills = 0;
  }

  // ==================== MISSION: "full of corrupt" ====================

  private spawnFullCorruptEnemy(
    stage: 'fc_ground' | 'fc_air' | 'fc_helipad',
    index: number,
  ): Pedestrian {
    const isDealer = index % 2 === 1;
    let x = 58;
    let z = 0;
    let py = 0;

    if (stage === 'fc_ground') {
      const lane = index % 6;
      const zOffsets = [-9.5, -5.8, -2.2, 2.2, 5.8, 9.5];
      x = 49.5 + (index % 4) * 4.5 + (Math.random() - 0.5) * 2.2;
      z = 30.0 + zOffsets[lane] + (Math.random() - 0.5) * 1.6;
      py = this.world.query.getGroundHeight(x, z);
    } else if (stage === 'fc_air') {
      const zone = index % 3;
      if (zone === 0) {
        x = 50.5 + Math.random() * 19.5;
        z = -32 + Math.random() * 64;
      } else if (zone === 1) {
        x = 22 + Math.random() * 47;
        z = -9.2 + Math.random() * 18.4;
      } else {
        x = 53.5 + Math.random() * 19.5;
        z = -28 + Math.random() * 62;
      }
      py = this.world.query.getGroundHeight(x, z);
    } else {
      const otherRoof = this.world.query.rooftopDecks.find((d) => d.id === 'other_tower_roof');
      const rx = otherRoof?.helipadX ?? 90;
      const rz = otherRoof?.helipadZ ?? -30;
      py = otherRoof?.y ?? 22.14;
      const angle = (index / 14) * Math.PI * 2;
      const rad = 1.6 + (index % 3) * 1.8;
      x = THREE.MathUtils.clamp(rx + Math.cos(angle) * rad, 84.2, 95.8);
      z = THREE.MathUtils.clamp(rz + Math.sin(angle) * (rad + 2.2), -41.5, -18.5);
    }

    const yaw = Math.atan2(82 - x, 30 - z);
    const id = this.nextCorruptedId++;
    const appearance: HumanoidAppearance = isDealer
      ? {
          skinColor: index % 3 === 0 ? 0x8d5524 : index % 2 === 0 ? 0xc68642 : 0xe0ac69,
          shirtColor: index % 4 === 1 ? 0x581c87 : 0x064e3b,
          pantsColor: 0x111827,
          shoeColor: 0x090d16,
          hairColor: 0x171717,
          gender: 'male',
          hairStyle: 'short',
          hasSunglasses: true,
          hasCap: index % 3 !== 0,
          capColor: 0x1e1b4b,
        }
      : {
          skinColor: index % 3 === 0 ? 0xe0ac69 : index % 2 === 0 ? 0xc68642 : 0xf1c27d,
          shirtColor: index % 2 === 0 ? 0x18181b : 0x7f1d1d,
          pantsColor: 0x090d16,
          shoeColor: 0x0f172a,
          hairColor: 0x171717,
          gender: index % 5 === 4 ? 'female' : 'male',
          hairStyle: index % 5 === 4 ? 'ponytail' : 'short',
          hasSunglasses: true,
        };

    const rig = new HumanoidRig(
      appearance,
      this.textures.contactShadow,
      this.shouldCastShadows(),
    );
    rig.root.position.set(x, py, z);
    rig.root.rotation.y = yaw;

    const gunId: WeaponId = isDealer ? 'rifle' : index % 3 === 0 ? 'smg' : 'pistol';
    const gunAttach = new WeaponRigAttachment();
    gunAttach.setEquipped(gunId);
    gunAttach.root.visible = true;
    rig.weaponMount.add(gunAttach.root);
    rig.setWeaponPose(WEAPON_SPECS[gunId].holdMode, true, 0, false, 0);

    this.scene.add(rig.root);
    this.scene.add(rig.ragdollGroup);

    const hp = stage === 'fc_ground' ? 74 : stage === 'fc_helipad' ? 68 : 62;
    const ped: Pedestrian = {
      id,
      rig,
      gender: rig.gender,
      pos: new THREE.Vector3(x, py, z),
      vel: new THREE.Vector3(),
      yaw,
      targetYaw: yaw,
      speed: 2.8,
      state: 'walk',
      panicTimer: 0,
      wanderTimer: 2 + (index % 3),
      getUpTimer: 0,
      alive: true,
      hitCooldown: 0,
      talkCooldown: 99,
      talkPauseTimer: 0,
      convoPartnerId: null,
      isActivelySpeakingUntil: 0,
      stationary: false,
      hp,
      maxHp: hp,
      weaponAttachment: gunAttach,
      equippedGun: gunId,
      fireCooldown: 0.65 + (index % 4) * 0.24,
      isCorruptedAttacker: true,
      corruptionStage: stage,
      enemyKind: isDealer ? 'dealer' : 'corrupted',
      cwCountedDead: false,
    };
    this.pedestrians.push(ped);
    return ped;
  }

  private findClosestFullCorruptEnemy(
    fromPos: THREE.Vector3,
    stage: 'fc_ground' | 'fc_air' | 'fc_helipad',
    maxDist = Infinity,
  ): Pedestrian | null {
    let best: Pedestrian | null = null;
    let bestD = maxDist;
    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];
      if (!p.isCorruptedAttacker || !p.alive || p.corruptionStage !== stage) continue;
      const d = Math.hypot(p.pos.x - fromPos.x, p.pos.z - fromPos.z);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  private startFullCorruptCutscene(): void {
    this.cancelVehicleTransition();
    this.closeTalkChoice(false);
    this.weaponWheelOpen = false;
    this.characterWheelOpen = false;
    this.phoneOpen = false;
    this.rightMouseAim = false;
    this.virtualAim = false;
    this.leftMouseDown = false;
    this.virtualFire = false;
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.virtualThrottle = 0;
    this.virtualSteer = 0;
    this.virtualHandbrake = false;
    this.crouched = false;
    this.exerciseTimer = 0;
    this.exerciseKind = null;
    this.wantedLevel = 0;
    this.wantedCooldown = 0;

    if (this.playerVehicle) {
      this.playerVehicle.driverSeat.remove(this.playerRig.root);
      this.playerVehicle.driver = null;
      this.scene.add(this.playerRig.root);
      this.playerVehicle = null;
    }
    this.audio.setVehicleRadio('off', false, false);
    this.radioBannerTimer = 0;

    this.switchActiveCharacterSilent('marc');
    this.equippedWeapon = 'minigun';
    this.weaponAmmo.minigun.clip = Math.max(this.weaponAmmo.minigun.clip, WEAPON_SPECS.minigun.clipSize);
    this.weaponAmmo.minigun.reserve = Math.max(this.weaponAmmo.minigun.reserve, 999);
    this.weaponAttachment.setEquipped('minigun');
    this.weaponAttachment.root.visible = true;
    this.playerRig.setFirstPersonHidden(false);

    for (const cid of CHARACTER_ORDER) {
      const rig = this.characterRigs[cid];
      rig.stopRagdoll();
      rig.root.parent?.remove(rig.root);
      this.scene.add(rig.root);
      this.protagonistStates[cid].vehicle = null;
      this.protagonistStates[cid].aircraft = null;
    }

    const w = this.world.query;
    // Marc positioned center-lobby armed with M134 Minigun; Miggy & Zach crouch behind the 2 rectangular cover pillars at x=79.4, z=25.2 & 34.8
    this.playerPos.set(78.6, w.getGroundHeight(78.6, 30.0), 30.0);
    this.playerYaw = -Math.PI * 0.5;
    this.playerLocomotion = 'idle';
    this.playerGrounded = true;
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.set(0, this.playerYaw, 0);
    this.playerRig.setWeaponPose('twoHand', true, 0.02, false, 0);

    this.protagonistStates.miggy.pos.set(81.05, w.getGroundHeight(81.05, 34.8), 34.8);
    this.protagonistStates.miggy.yaw = -Math.PI * 0.5;
    this.protagonistStates.miggy.locomotion = 'crouch';
    this.characterRigs.miggy.root.position.copy(this.protagonistStates.miggy.pos);
    this.characterRigs.miggy.root.rotation.set(0, -Math.PI * 0.5, 0);
    if (this.corruptionMiggyWeapon) {
      this.corruptionMiggyWeapon.setEquipped('rifle');
      this.characterRigs.miggy.weaponMount.add(this.corruptionMiggyWeapon.root);
      this.corruptionMiggyWeapon.root.visible = true;
    }
    this.characterRigs.miggy.setWeaponPose('twoHand', true, 0.02, false, 0);

    this.protagonistStates.zach.pos.set(81.05, w.getGroundHeight(81.05, 25.2), 25.2);
    this.protagonistStates.zach.yaw = -Math.PI * 0.5;
    this.protagonistStates.zach.locomotion = 'crouch';
    this.characterRigs.zach.root.position.copy(this.protagonistStates.zach.pos);
    this.characterRigs.zach.root.rotation.set(0, -Math.PI * 0.5, 0);
    if (this.corruptionZachWeapon) {
      this.corruptionZachWeapon.setEquipped('smg');
      this.characterRigs.zach.weaponMount.add(this.corruptionZachWeapon.root);
      this.corruptionZachWeapon.root.visible = true;
    }
    this.characterRigs.zach.setWeaponPose('twoHand', true, 0.02, false, 0);

    this.clearActiveRobbers();
    this.clearCorruptedAttackers();
    this.fcGroundSpawned = 0;
    this.fcGroundKills = 0;
    this.fcAirSpawned = 0;
    this.fcAirKills = 0;
    this.fcHelipadSpawned = 0;
    this.fcHelipadKills = 0;
    for (let i = 0; i < 12; i++) {
      this.spawnFullCorruptEnemy('fc_ground', this.fcGroundSpawned++);
    }

    this.fullCorruptPhase = 'cutscene_intro';
    this.setNonEnemyNpcsSuppressed(true);
    this.fullCorruptMarkerGroup.visible = false;
    this.fcCutsceneTimer = 0;
    this.fcCutsceneBeat = 0;
    this.fcBeatTriggeredAt = 0;
    this.activeSpeeches.length = 0;
    this.audio.stopAllVoice();
    this.audio.updateContinuous(false, 0, 0, false, 0, this.elapsed);

    this.camPos.set(83.8, 2.4, 30.2);
    this.camTarget.set(68.0, 1.3, 30.0);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);
    this.emitHud();
  }

  private updateFullCorruptIntroCutscene(dt: number): void {
    this.fcCutsceneTimer += dt;
    const t = this.fcCutsceneTimer;
    const w = this.world.query;

    for (let i = this.activeSpeeches.length - 1; i >= 0; i--) {
      if (this.stepSpeechEntry(this.activeSpeeches[i])) {
        this.activeSpeeches.splice(i, 1);
      }
    }

    this.characterRigs.marc.updateAnimation('idle', dt, 0, this.elapsed, 0, this.playerPos.y, this.elapsed < this.protagonistTalkUntil.marc);
    this.characterRigs.miggy.updateAnimation('crouch', dt, 0, this.elapsed + 0.3, 0, this.protagonistStates.miggy.pos.y, this.elapsed < this.protagonistTalkUntil.miggy);
    this.characterRigs.zach.updateAnimation('crouch', dt, 0, this.elapsed + 0.6, 0, this.protagonistStates.zach.pos.y, this.elapsed < this.protagonistTalkUntil.zach);

    for (let i = 0; i < this.pedestrians.length; i++) {
      const atk = this.pedestrians[i];
      if (!atk.isCorruptedAttacker || atk.corruptionStage !== 'fc_ground') continue;
      if (atk.pos.x < 68.5) atk.pos.x += 2.6 * dt;
      atk.yaw = Math.atan2(80 - atk.pos.x, 30 - atk.pos.z);
      const ay = w.getGroundHeight(atk.pos.x, atk.pos.z);
      atk.pos.y = ay;
      atk.rig.root.position.copy(atk.pos);
      atk.rig.root.rotation.set(0, atk.yaw, 0);
      atk.rig.setWeaponPose(WEAPON_SPECS[atk.equippedGun ?? 'rifle'].holdMode, true, 0, false, 0);
      atk.rig.updateAnimation(atk.pos.x < 68.5 ? 'walk' : 'idle', dt, 2.4, this.elapsed + atk.id, 0, ay, false);
    }

    if (this.fcCutsceneBeat === 0 && t >= 0.6) {
      this.fcCutsceneBeat = 1;
      this.fcBeatTriggeredAt = t;
      this.speakProtagonist(
        'marc',
        "I stayed ready this time. Miggy, Zach, hold behind the pillars — let's shred them!",
        true,
        3.6,
        'gangster',
      );
      this.emitHud();
    }

    const pan = THREE.MathUtils.clamp(t / 4.2, 0, 1);
    this.camPos.set(THREE.MathUtils.lerp(83.8, 84.8, pan), 2.45, THREE.MathUtils.lerp(30.2, 28.0, pan));
    this.camTarget.set(THREE.MathUtils.lerp(68.0, 75.0, pan), 1.32, 30.0);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);

    const atmo = this.atmosphere.update(
      dt,
      this.elapsed,
      this.camTarget,
      true,
      this.scene,
      this.renderer,
      this.sunLight,
      this.hemiLight,
      this.rimLight,
      () => {},
      (strength) => this.audio.playThunder(strength),
    );
    this.lastAtmo = atmo;
    this.world.updateWater(this.elapsed);
    this.world.updateAtmosphere(atmo.nightFactor, atmo.wetness, atmo.waterColor);
    this.particles.update(dt);
    this.tracers.update(dt);
    this.sunLight.target.position.copy(this.camTarget);
    this.sunLight.target.updateMatrixWorld();
    this.updateInteriorLightsVisibility(this.playerPos.x, this.playerPos.z);

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= this.hudEmitInterval) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }

    if (
      this.fcCutsceneBeat === 1 &&
      t - this.fcBeatTriggeredAt >= 1.4 &&
      (!this.audio.isSpeakingVoice() || t - this.fcBeatTriggeredAt >= 4.0)
    ) {
      this.beginFullCorruptBuildingFight();
    }
  }

  private beginFullCorruptBuildingFight(): void {
    this.switchActiveCharacterSilent('marc');
    this.equippedWeapon = 'minigun';
    this.weaponAmmo.minigun.clip = Math.max(this.weaponAmmo.minigun.clip, WEAPON_SPECS.minigun.clipSize);
    this.weaponAmmo.minigun.reserve = Math.max(this.weaponAmmo.minigun.reserve, 999);
    this.weaponAttachment.setEquipped('minigun');
    this.weaponAttachment.root.visible = true;
    this.crouched = false;

    const w = this.world.query;
    this.playerPos.set(78.6, this.getWalkableSurfaceY(78.6, 30.0, 0.5), 30.0);
    this.playerYaw = -Math.PI * 0.5;
    this.playerLocomotion = 'idle';
    this.playerGrounded = true;
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.set(0, this.playerYaw, 0);

    // Miggy & Zach crouch safely behind the two rectangular marble cover pillars (x=79.4, z=34.8 & z=25.2)
    this.protagonistStates.miggy.pos.set(81.05, w.getGroundHeight(81.05, 34.8), 34.8);
    this.protagonistStates.miggy.yaw = -Math.PI * 0.5;
    this.protagonistStates.miggy.locomotion = 'crouch';
    if (this.corruptionMiggyWeapon) {
      this.corruptionMiggyWeapon.setEquipped('rifle');
      if (this.corruptionMiggyWeapon.root.parent !== this.characterRigs.miggy.weaponMount) {
        this.characterRigs.miggy.weaponMount.add(this.corruptionMiggyWeapon.root);
      }
      this.corruptionMiggyWeapon.root.visible = true;
    }

    this.protagonistStates.zach.pos.set(81.05, w.getGroundHeight(81.05, 25.2), 25.2);
    this.protagonistStates.zach.yaw = -Math.PI * 0.5;
    this.protagonistStates.zach.locomotion = 'crouch';
    if (this.corruptionZachWeapon) {
      this.corruptionZachWeapon.setEquipped('smg');
      if (this.corruptionZachWeapon.root.parent !== this.characterRigs.zach.weaponMount) {
        this.characterRigs.zach.weaponMount.add(this.corruptionZachWeapon.root);
      }
      this.corruptionZachWeapon.root.visible = true;
    }

    this.fullCorruptPhase = 'building_fight';
    this.fcMiggyGroundCooldown = 0.35;
    this.fcZachGroundCooldown = 0.45;
    this.wantedLevel = 0;
    this.wantedCooldown = 0;
    this.activeSpeeches.length = 0;
    this.audio.stopAllVoice();
    this.camYaw = -Math.PI * 0.5;
    this.camPitch = 0.08;
    this.snapCameraToPlayer();
    this.showToast('Use the Minigun! Eliminate all 40 corrupted attackers & drug dealers!');
    this.emitHud();
  }

  private updateFullCorruptBuildingFight(dt: number): void {
    let activeAlive = 0;
    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];
      if (!p.isCorruptedAttacker || p.corruptionStage !== 'fc_ground') continue;
      if (p.alive) {
        activeAlive++;
      } else if (!p.cwCountedDead) {
        p.cwCountedDead = true;
        p.corpseDisposeTimer = 2.6;
        this.fcGroundKills++;
      }
    }

    while (activeAlive < 12 && this.fcGroundSpawned < 40) {
      this.spawnFullCorruptEnemy('fc_ground', this.fcGroundSpawned++);
      activeAlive++;
    }

    if (this.weaponAmmo.minigun.reserve < 200) {
      this.weaponAmmo.minigun.reserve = 600;
    }

    this.fcMiggyGroundCooldown -= dt;
    this.fcZachGroundCooldown -= dt;
    const allies: {
      id: 'miggy' | 'zach';
      gun: 'rifle' | 'smg';
      weapon: WeaponRigAttachment | null;
      ready: boolean;
      phaseOff: number;
    }[] = [
      {
        id: 'miggy',
        gun: 'rifle',
        weapon: this.corruptionMiggyWeapon,
        ready: this.fcMiggyGroundCooldown <= 0,
        phaseOff: 0.2,
      },
      {
        id: 'zach',
        gun: 'smg',
        weapon: this.corruptionZachWeapon,
        ready: this.fcZachGroundCooldown <= 0,
        phaseOff: 0.65,
      },
    ];

    for (const ally of allies) {
      const st = this.protagonistStates[ally.id];
      const rig = this.characterRigs[ally.id];
      const target = this.findClosestFullCorruptEnemy(st.pos, 'fc_ground', 54);
      const gh = this.getWalkableSurfaceY(st.pos.x, st.pos.z, st.pos.y);
      st.pos.y = gh;
      rig.root.position.copy(st.pos);
      if (target) {
        const dx = target.pos.x - st.pos.x;
        const dz = target.pos.z - st.pos.z;
        const d = Math.max(1, Math.hypot(dx, dz));
        st.yaw = dampAngle(st.yaw, Math.atan2(dx, dz), 10, dt);
        rig.root.rotation.set(0, st.yaw, 0);
        const aimPitch = THREE.MathUtils.clamp(
          -Math.atan2(target.pos.y + 1.25 - (st.pos.y + 1.1), d),
          -0.45,
          0.45,
        );
        if (ally.weapon) ally.weapon.root.visible = true;
        rig.setWeaponPose('twoHand', true, aimPitch, false, 0);
        rig.updateAnimation('crouch', dt, 0, this.elapsed + ally.phaseOff, 0, gh, false);
        if (ally.ready) {
          this.fireAllyShotAtTarget(rig, ally.weapon, target, ally.gun, ally.id === 'miggy' ? 18 : 16);
          if (ally.id === 'miggy') {
            this.fcMiggyGroundCooldown = 0.62 + Math.random() * 0.28;
          } else {
            this.fcZachGroundCooldown = 0.56 + Math.random() * 0.28;
          }
        }
      } else {
        rig.root.rotation.set(0, st.yaw, 0);
        rig.setWeaponPose('twoHand', false, 0, false, 0);
        rig.updateAnimation('crouch', dt, 0, this.elapsed + ally.phaseOff, 0, gh, false);
      }
    }

    if (this.fcGroundKills >= 40 || (this.fcGroundSpawned >= 40 && activeAlive === 0)) {
      this.fcGroundKills = 40;
      this.clearCorruptedAttackers();
      this.fullCorruptPhase = 'go_to_roof';
      this.audio.playCheckpointChime(true);
      this.speakProtagonist(
        'marc',
        "They're down! Let's get up to the rooftop now!",
        true,
        3.4,
        'gangster',
      );
      this.showToast('All enemies dead! Take the back elevator to the rooftop!');
      this.emitHud();
    }
  }

  private triggerFullCorruptRoofDialogue(): void {
    this.clearCorruptedAttackers();
    this.hideCorruptionCrewWeapons();
    this.cancelVehicleTransition();
    this.leftMouseDown = false;
    this.virtualFire = false;
    this.rightMouseAim = false;
    this.virtualAim = false;
    this.crouched = false;
    this.weaponWheelOpen = false;
    this.characterWheelOpen = false;

    const w = this.world.query;
    const apexRoof = w.rooftopDecks.find((d) => d.id === 'financial_tower_roof');
    const roofY = apexRoof?.y ?? 22.14;
    const heliX = apexRoof?.helipadX ?? 87.2;
    const heliZ = apexRoof?.helipadZ ?? 30.0;

    for (const cid of CHARACTER_ORDER) {
      const rig = this.characterRigs[cid];
      rig.stopRagdoll();
      rig.root.parent?.remove(rig.root);
      this.scene.add(rig.root);
      this.protagonistStates[cid].vehicle = null;
      this.protagonistStates[cid].aircraft = null;
    }
    this.switchActiveCharacterSilent('marc');
    this.weaponAttachment.root.visible = false;
    this.playerRig.setWeaponPose('none', false, 0, false, 0);
    this.playerRig.setFirstPersonHidden(false);

    this.playerPos.set(heliX - 4.4, roofY, heliZ);
    this.playerYaw = Math.PI * 0.5;
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.set(0, this.playerYaw, 0);

    this.protagonistStates.miggy.pos.set(heliX - 4.6, roofY, heliZ + 1.5);
    this.protagonistStates.miggy.yaw = Math.PI * 0.5;
    this.characterRigs.miggy.root.position.copy(this.protagonistStates.miggy.pos);
    this.characterRigs.miggy.root.rotation.set(0, Math.PI * 0.5, 0);
    this.characterRigs.miggy.setWeaponPose('none', false, 0, false, 0);

    this.protagonistStates.zach.pos.set(heliX - 4.6, roofY, heliZ - 1.5);
    this.protagonistStates.zach.yaw = Math.PI * 0.5;
    this.characterRigs.zach.root.position.copy(this.protagonistStates.zach.pos);
    this.characterRigs.zach.root.rotation.set(0, Math.PI * 0.5, 0);
    this.characterRigs.zach.setWeaponPose('none', false, 0, false, 0);

    this.fullCorruptPhase = 'roof_dialogue';
    this.rooftopBeaconGroup.visible = false;
    this.fcCutsceneTimer = 0;
    this.fcCutsceneBeat = 0;
    this.fcBeatTriggeredAt = 0;
    this.activeSpeeches.length = 0;
    this.audio.stopAllVoice();
    this.camPos.set(heliX - 8.2, roofY + 2.4, heliZ + 3.8);
    this.camTarget.set(heliX - 4.4, roofY + 1.35, heliZ);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);
    this.emitHud();
  }

  private updateFullCorruptRoofDialogue(dt: number): void {
    this.fcCutsceneTimer += dt;
    const t = this.fcCutsceneTimer;
    const apexRoof = this.world.query.rooftopDecks.find((d) => d.id === 'financial_tower_roof');
    const roofY = apexRoof?.y ?? 22.14;
    const heliX = apexRoof?.helipadX ?? 87.2;
    const heliZ = apexRoof?.helipadZ ?? 30.0;

    for (let i = this.activeSpeeches.length - 1; i >= 0; i--) {
      if (this.stepSpeechEntry(this.activeSpeeches[i])) {
        this.activeSpeeches.splice(i, 1);
      }
    }

    const since = t - this.fcBeatTriggeredAt;
    if (this.fcCutsceneBeat === 0 && t >= 0.4) {
      this.fcCutsceneBeat = 1;
      this.fcBeatTriggeredAt = t;
      this.speakProtagonist(
        'marc',
        'WHY DOES THIS KEEP HAPPENING! IT ALWAYS HAPPENS!',
        true,
        3.6,
        'angry',
      );
      this.emitHud();
    } else if (
      this.fcCutsceneBeat === 1 &&
      since >= 1.4 &&
      (!this.audio.isSpeakingVoice() || since >= 3.8)
    ) {
      this.fcCutsceneBeat = 2;
      this.fcBeatTriggeredAt = t;
      this.speakProtagonist('miggy', "I don't know!", true, 2.2, 'angry');
      this.emitHud();
    } else if (
      this.fcCutsceneBeat === 2 &&
      since >= 1.2 &&
      (!this.audio.isSpeakingVoice() || since >= 2.6)
    ) {
      this.fcCutsceneBeat = 3;
      this.fcBeatTriggeredAt = t;
      this.speakProtagonist('zach', "Can't we get peace?!", true, 2.6, 'angry');
      this.emitHud();
    } else if (
      this.fcCutsceneBeat === 3 &&
      since >= 1.3 &&
      (!this.audio.isSpeakingVoice() || since >= 3.0)
    ) {
      this.triggerFullCorruptHeliArrive();
      return;
    }

    this.playerRig.updateAnimation('idle', dt, 0, this.elapsed, 0, roofY, this.elapsed < this.protagonistTalkUntil.marc);
    this.characterRigs.miggy.updateAnimation('idle', dt, 0, this.elapsed + 0.3, 0, roofY, this.elapsed < this.protagonistTalkUntil.miggy);
    this.characterRigs.zach.updateAnimation('idle', dt, 0, this.elapsed + 0.6, 0, roofY, this.elapsed < this.protagonistTalkUntil.zach);

    this.camPos.lerp(this._v1.set(heliX - 7.8, roofY + 2.2, heliZ + 3.2), 1 - Math.exp(-3.5 * dt));
    this.camTarget.set(heliX - 4.4, roofY + 1.35, heliZ);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);

    const atmo = this.atmosphere.update(
      dt,
      this.elapsed,
      this.camTarget,
      false,
      this.scene,
      this.renderer,
      this.sunLight,
      this.hemiLight,
      this.rimLight,
      () => {},
      (strength) => this.audio.playThunder(strength),
    );
    this.lastAtmo = atmo;
    this.world.updateWater(this.elapsed);
    this.world.updateAtmosphere(atmo.nightFactor, atmo.wetness, atmo.waterColor);
    this.sunLight.target.position.copy(this.camTarget);
    this.sunLight.target.updateMatrixWorld();

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= this.hudEmitInterval) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private triggerFullCorruptHeliArrive(): void {
    const apexRoof = this.world.query.rooftopDecks.find((d) => d.id === 'financial_tower_roof');
    const roofY = apexRoof?.y ?? 22.14;
    const heliX = apexRoof?.helipadX ?? 87.2;
    const heliZ = apexRoof?.helipadZ ?? 30.0;

    if (this.armyHeli) {
      this.scene.remove(this.armyHeli.root);
      this.armyHeli.dispose();
    }
    this.armyHeli = new ArmyHelicopter(this.shouldCastShadows(), {
      variant: 'big_army',
      labelText: 'HEAVY  ·  SP-99',
    });
    this.armyHeli.pos.set(40, 48, 16);
    this.armyHeli.yaw = Math.atan2(heliX - 40, heliZ - 16);
    this.armyHeli.syncTransform();
    this.scene.add(this.armyHeli.root);

    // Mackenzie (returning army soldier piloting the bigger helicopter) and Kirs wearing a pink shirt!
    this.fcMackenzieRig?.dispose();
    this.fcMackenzieRig = new HumanoidRig(
      createArmySoldierAppearance(1),
      this.textures.contactShadow,
      this.shouldCastShadows(),
    );
    this.armyHeli.pilotSeat.add(this.fcMackenzieRig.root);
    this.fcMackenzieRig.root.position.set(0, -0.34, 0);
    this.fcMackenzieRig.updateAnimation('drive', 0.016, 0, 0.3, 0, 0);

    this.fcKirsRig?.dispose();
    this.fcKirsRig = new HumanoidRig(
      {
        skinColor: 0xf1c27d,
        shirtColor: 0xec4899, // Pink shirt!
        pantsColor: 0x1e293b,
        shoeColor: 0xf8fafc,
        hairColor: 0x3b2314,
        gender: 'female',
        hairStyle: 'ponytail',
      },
      this.textures.contactShadow,
      this.shouldCastShadows(),
    );
    this.armyHeli.kirsSeat.add(this.fcKirsRig.root);
    this.fcKirsRig.root.position.set(0, -0.34, 0);
    this.fcKirsRig.updateAnimation('drive', 0.016, 0, 0.5, 0, 0);

    this.fullCorruptPhase = 'heli_arrive';
    this.fcCutsceneTimer = 0;
    this.fcCutsceneBeat = 0;
    this.fcBeatTriggeredAt = 0;
    this.activeSpeeches.length = 0;
    this.audio.stopAllVoice();
    this.camPos.set(heliX - 11.2, roofY + 4.2, heliZ + 11.8);
    this.camTarget.set(heliX - 1.5, roofY + 4.5, heliZ);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);
    this.emitHud();
  }

  private updateFullCorruptHeliArrive(dt: number): void {
    this.fcCutsceneTimer += dt;
    const t = this.fcCutsceneTimer;
    const heli = this.armyHeli;
    if (!heli) return;

    const apexRoof = this.world.query.rooftopDecks.find((d) => d.id === 'financial_tower_roof');
    const roofY = apexRoof?.y ?? 22.14;
    const heliX = apexRoof?.helipadX ?? 87.2;
    const heliZ = apexRoof?.helipadZ ?? 30.0;

    for (let i = this.activeSpeeches.length - 1; i >= 0; i--) {
      if (this.stepSpeechEntry(this.activeSpeeches[i])) {
        this.activeSpeeches.splice(i, 1);
      }
    }

    const since = t - this.fcBeatTriggeredAt;

    if (t < 3.4) {
      // Bigger helicopter swoops in onto rooftop
      const p = THREE.MathUtils.smoothstep(t / 3.4, 0, 1);
      heli.pos.set(
        THREE.MathUtils.lerp(40, heliX, p),
        THREE.MathUtils.lerp(47, roofY + 0.08, p),
        THREE.MathUtils.lerp(16, heliZ, p),
      );
      heli.yaw = dampAngle(heli.yaw, 0.08, 3.2, dt);
      heli.pitch = THREE.MathUtils.lerp(0.18, -0.05, Math.min(1, p * 1.15));
      heli.roll = THREE.MathUtils.lerp(-0.12, 0, p);
      this.camPos.set(heliX - 11.2, roofY + 4.2, heliZ + 11.8);
      this.camTarget.lerp(this._v1.set(heli.pos.x - 1.2, heli.pos.y + 1.8, heli.pos.z), 0.14);
    } else if (this.fcCutsceneBeat < 2) {
      // Landed — Kirs (pink shirt) calls them over, then 3 of them climb aboard!
      heli.pos.set(heliX, roofY + 0.05, heliZ);
      heli.yaw = dampAngle(heli.yaw, 0.0, 5, dt);
      heli.pitch = THREE.MathUtils.damp(heli.pitch, 0, 6, dt);
      heli.roll = THREE.MathUtils.damp(heli.roll, 0, 6, dt);

      if (this.fcCutsceneBeat === 0 && t >= 3.55) {
        this.fcCutsceneBeat = 1;
        this.fcBeatTriggeredAt = t;
        const kPos = new THREE.Vector3();
        this.fcKirsRig?.root.getWorldPosition(kPos);
        this.speakLine(
          -404,
          'Kirs',
          "Come here guys! We don't have much time!",
          'angry',
          kPos.x,
          kPos.y + 1.9,
          kPos.z,
          3.4,
          true,
          true,
          'female',
        );
        this.emitHud();
      } else if (
        this.fcCutsceneBeat === 1 &&
        since >= 1.5 &&
        (!this.audio.isSpeakingVoice() || since >= 3.5)
      ) {
        this.fcCutsceneBeat = 2;
        this.fcBeatTriggeredAt = t;
        this.seatCrewInArmyHelicopter(heli);
        this.audio.playCarDoorLatch();
        this.emitHud();
      }
      this.camPos.lerp(this._v1.set(heliX - 4.8, roofY + 2.25, heliZ + 2.6), 1 - Math.exp(-4.5 * dt));
      this.camTarget.lerp(this._v2.set(heliX - 0.2, roofY + 1.55, heliZ - 0.1), 1 - Math.exp(-5.0 * dt));
    } else {
      // Helicopter takes off and keeps moving while Mackenzie & Marc speak!
      const moveT = Math.max(0, t - 7.1);
      const liftP = THREE.MathUtils.clamp(moveT / 2.6, 0, 1);
      heli.pos.set(
        THREE.MathUtils.lerp(heliX, 59.5, liftP) + Math.sin(moveT * 0.4) * 3.5 * liftP,
        THREE.MathUtils.lerp(roofY + 0.05, 13.8, liftP) + Math.sin(liftP * Math.PI) * 3.2,
        THREE.MathUtils.lerp(heliZ, 6.0, liftP) + Math.cos(moveT * 0.35) * 4.0 * liftP,
      );
      heli.yaw = dampAngle(heli.yaw, 0.15, 3, dt);
      heli.pitch = 0.08;
      heli.roll = -0.14 * liftP;
      this.camPos.lerp(this._v1.set(heli.pos.x - 5.2, heli.pos.y + 2.0, heli.pos.z + 3.2), 1 - Math.exp(-5.0 * dt));
      this.camTarget.lerp(this._v2.set(heli.pos.x, heli.pos.y + 1.5, heli.pos.z), 1 - Math.exp(-6.0 * dt));

      if (this.fcCutsceneBeat === 2 && since >= 0.9) {
        this.fcCutsceneBeat = 3;
        this.fcBeatTriggeredAt = t;
        const mPos = new THREE.Vector3();
        this.fcMackenzieRig?.root.getWorldPosition(mPos);
        this.speakLine(
          -502,
          'Mackenzie',
          'My name is Mackenzie, I trained in the army because I knew it was coming.',
          'calm',
          mPos.x,
          mPos.y + 1.9,
          mPos.z,
          4.4,
          true,
          true,
          'male',
        );
        this.emitHud();
      } else if (
        this.fcCutsceneBeat === 3 &&
        since >= 1.8 &&
        (!this.audio.isSpeakingVoice() || since >= 4.7)
      ) {
        this.fcCutsceneBeat = 4;
        this.fcBeatTriggeredAt = t;
        this.speakProtagonist(
          'marc',
          "I don't know you, but at least you already know what's about to happen.",
          true,
          3.9,
          'calm',
        );
        this.emitHud();
      } else if (
        this.fcCutsceneBeat === 4 &&
        since >= 1.6 &&
        (!this.audio.isSpeakingVoice() || since >= 4.2)
      ) {
        this.fcCutsceneBeat = 5;
        this.fcBeatTriggeredAt = t;
        const mPos = new THREE.Vector3();
        this.fcMackenzieRig?.root.getWorldPosition(mPos);
        this.speakLine(
          -502,
          'Mackenzie',
          'Shoot it, we know we want to survive!',
          'angry',
          mPos.x,
          mPos.y + 1.9,
          mPos.z,
          3.2,
          true,
          true,
          'male',
        );
        this.emitHud();
      } else if (
        this.fcCutsceneBeat === 5 &&
        since >= 1.4 &&
        (!this.audio.isSpeakingVoice() || since >= 3.4)
      ) {
        this.beginFullCorruptHeliFight();
        return;
      }
    }

    heli.syncTransform();

    if (this.fcCutsceneBeat < 2) {
      this.playerRig.updateAnimation('idle', dt, 0, this.elapsed, 0, roofY, false);
      this.characterRigs.miggy.updateAnimation('idle', dt, 0, this.elapsed + 0.3, 0, roofY, false);
      this.characterRigs.zach.updateAnimation('idle', dt, 0, this.elapsed + 0.6, 0, roofY, false);
    } else {
      this.playerRig.updateAnimation('drive', dt, 0, this.elapsed, 0, 0, this.fcCutsceneBeat === 4);
      this.characterRigs.miggy.updateAnimation('drive', dt, 0, this.elapsed + 0.3, 0, 0);
      this.characterRigs.zach.updateAnimation('drive', dt, 0, this.elapsed + 0.6, 0, 0);
    }
    this.fcMackenzieRig?.updateAnimation('drive', dt, 0, this.elapsed + 0.7, 0, 0, this.fcCutsceneBeat === 3 || this.fcCutsceneBeat === 5);
    this.fcKirsRig?.updateAnimation('drive', dt, 0, this.elapsed + 0.9, 0, 0, this.fcCutsceneBeat === 1);

    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);
    const atmo = this.atmosphere.update(
      dt,
      this.elapsed,
      this.camTarget,
      false,
      this.scene,
      this.renderer,
      this.sunLight,
      this.hemiLight,
      this.rimLight,
      () => {},
      (strength) => this.audio.playThunder(strength),
    );
    this.lastAtmo = atmo;
    this.world.updateWater(this.elapsed);
    this.world.updateAtmosphere(atmo.nightFactor, atmo.wetness, atmo.waterColor);
    this.particles.update(dt);
    this.tracers.update(dt);
    heli.update(dt);
    this.updateAudio();
    this.sunLight.target.position.copy(this.camTarget);
    this.sunLight.target.updateMatrixWorld();

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= this.hudEmitInterval) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private beginFullCorruptHeliFight(): void {
    this.switchActiveCharacterSilent('marc');
    this.playerVehicle = null;
    this.playerAircraft = null;
    this.crouched = false;

    const heli = this.armyHeli;
    if (heli) {
      this.seatCrewInArmyHelicopter(heli);
      heli.pos.set(60.5, 12.2, 4.0);
      heli.yaw = 0.0;
      heli.pitch = 0.04;
      heli.roll = -0.14;
      heli.syncTransform();
      heli.marcSeat.getWorldPosition(this.playerPos);
    }

    this.clearCorruptedAttackers();
    this.fcAirSpawned = 0;
    this.fcAirKills = 0;
    for (let i = 0; i < 16; i++) {
      this.spawnFullCorruptEnemy('fc_air', this.fcAirSpawned++);
    }

    this.fullCorruptPhase = 'heli_fight';
    this.fcHeliFlightTime = 0;
    this.cwHeliFireCooldown = 0;
    this.cwMiggyHeliCooldown = 0.25;
    this.wantedLevel = 0;
    this.wantedCooldown = 0;
    this.activeSpeeches.length = 0;
    this.audio.stopAllVoice();

    this.camYaw = -Math.PI * 0.5;
    this.camPitch = 0.56;
    this.updateCamera(0.016);
    this.showToast('Man the turret! Shoot all 100 corrupted people & drug dealers!');
    this.emitHud();
  }

  private updateFullCorruptHeliFight(dt: number): void {
    const heli = this.armyHeli;
    if (!heli) return;

    this.fcHeliFlightTime += dt;
    if (this.cwHeliFireCooldown > 0) this.cwHeliFireCooldown -= dt;

    const orbitT = this.fcHeliFlightTime * 0.34;
    const hx = 59.5 + Math.sin(orbitT) * 5.2;
    const hz = Math.sin(orbitT * 0.55) * 20.0;
    const hy = 12.2 + Math.sin(this.fcHeliFlightTime * 1.4) * 0.35;
    heli.pos.set(hx, hy, hz);
    const desiredYaw = Math.atan2(0 - hz, -(48 - hx));
    heli.yaw = dampAngle(heli.yaw, desiredYaw, 2.4, dt);
    heli.pitch = 0.04;
    heli.roll = -0.16;
    heli.syncTransform();

    heli.marcSeat.getWorldPosition(this.playerPos);
    this.playerYaw = this.camYaw;
    this.playerLocomotion = 'drive';
    this.playerGrounded = false;

    this.playerRig.updateAnimation('drive', dt, 0, this.elapsed, 0, 0);
    this.characterRigs.miggy.updateAnimation('drive', dt, 0, this.elapsed + 0.35, 0, 0);
    this.characterRigs.zach.updateAnimation('drive', dt, 0, this.elapsed + 0.7, 0, 0);
    this.fcMackenzieRig?.updateAnimation('drive', dt, 0, this.elapsed + 0.8, 0, 0);
    this.fcKirsRig?.updateAnimation('drive', dt, 0, this.elapsed + 0.95, 0, 0);

    if (this.leftMouseDown || this.keys['KeyJ'] || this.keys['KeyE'] || this.virtualFire) {
      this.fireHelicopterMg();
    }

    let activeAlive = 0;
    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];
      if (!p.isCorruptedAttacker || p.corruptionStage !== 'fc_air') continue;
      if (p.alive) {
        activeAlive++;
      } else if (!p.cwCountedDead) {
        p.cwCountedDead = true;
        p.corpseDisposeTimer = 2.6;
        this.fcAirKills++;
      }
    }
    while (activeAlive < 16 && this.fcAirSpawned < 100) {
      this.spawnFullCorruptEnemy('fc_air', this.fcAirSpawned++);
      activeAlive++;
    }

    this.cwMiggyHeliCooldown -= dt;
    const miggyTarget = this.findClosestFullCorruptEnemy(heli.pos, 'fc_air', 75);
    if (miggyTarget) {
      heli.aimGunWorld('miggy', this._v1.set(miggyTarget.pos.x, miggyTarget.pos.y + 1.1, miggyTarget.pos.z));
      if (this.cwMiggyHeliCooldown <= 0) {
        this.cwMiggyHeliCooldown = 0.24;
        heli.triggerMuzzleFlash('miggy');
        heli.getMuzzleWorldPos('miggy', this._muzzlePos);
        this.audio.playHeavyMgShot(0.45);
        this._hitPos.set(
          miggyTarget.pos.x + (Math.random() - 0.5) * 0.2,
          miggyTarget.pos.y + 1.15,
          miggyTarget.pos.z + (Math.random() - 0.5) * 0.2,
        );
        this.tracers.spawn(this._muzzlePos, this._hitPos, 1.15);
        const dirX = this._hitPos.x - this._muzzlePos.x;
        const dirZ = this._hitPos.z - this._muzzlePos.z;
        const fLen = Math.hypot(dirX, dirZ) || 1;
        this.particles.spawnBlood(this._hitPos, this._v2.set(dirX / fLen, 0.35, dirZ / fLen), 1.1);
        miggyTarget.hp = Math.max(0, miggyTarget.hp - 48);
        if (miggyTarget.hp <= 0 && miggyTarget.alive) {
          miggyTarget.alive = false;
          miggyTarget.deadRagdollFrozen = false;
          miggyTarget.isActivelySpeakingUntil = 0;
          if (miggyTarget.weaponAttachment) miggyTarget.weaponAttachment.root.visible = false;
          if (miggyTarget.state !== 'ragdoll') {
            miggyTarget.state = 'ragdoll';
            miggyTarget.rig.startRagdoll(
              new THREE.Vector3((dirX / fLen) * 4.5, 1.2, (dirZ / fLen) * 4.5),
              new THREE.Vector3((Math.random() - 0.5) * 5, 2, (Math.random() - 0.5) * 5),
            );
          }
          this.cash += 60;
        }
      }
    }

    if (this.fcAirKills >= 100 || (this.fcAirSpawned >= 100 && activeAlive === 0)) {
      this.fcAirKills = 100;
      this.beginFullCorruptHeliBoss();
    }
  }

  private beginFullCorruptHeliBoss(): void {
    this.clearCorruptedAttackers();
    if (this.fcEnemyHeli) {
      this.scene.remove(this.fcEnemyHeli.root);
      this.fcEnemyHeli.dispose();
    }
    for (const r of this.fcEnemyHeliPassengers) r.dispose();
    this.fcEnemyHeliPassengers = [];

    this.fcEnemyHeli = new ArmyHelicopter(this.shouldCastShadows(), {
      variant: 'corrupted',
      labelText: 'CORRUPT  ·  66',
    });
    this.fcEnemyHeli.pos.set(22, 17, 14);
    this.fcEnemyHeli.yaw = 0.5;
    this.fcEnemyHeli.syncTransform();
    this.scene.add(this.fcEnemyHeli.root);

    // Seat 6 armed corrupted passengers inside enemy helicopter
    for (let i = 0; i < this.fcEnemyHeli.corruptedSeats.length; i++) {
      const rig = new HumanoidRig(
        {
          skinColor: i % 2 === 0 ? 0xe0ac69 : 0xc68642,
          shirtColor: i % 2 === 0 ? 0x18181b : 0x7f1d1d,
          pantsColor: 0x090d16,
          shoeColor: 0x0f172a,
          hairColor: 0x171717,
          gender: 'male',
          hairStyle: 'short',
          hasSunglasses: true,
        },
        this.textures.contactShadow,
        false,
      );
      this.fcEnemyHeli.corruptedSeats[i].add(rig.root);
      rig.root.position.set(0, -0.34, 0);
      rig.updateAnimation('drive', 0.016, 0, i * 0.4, 0, 0);
      this.fcEnemyHeliPassengers.push(rig);
    }

    this.fcEnemyHeliHp = 900;
    this.fcEnemyHeliMaxHp = 900;
    this.fcEnemyHeliAngle = 0;
    this.fcEnemyHeliFireCooldown = 0.9;
    this.fcEnemyHeliOnFireTriggered = false;
    this.fullCorruptPhase = 'heli_boss';
    this.fcHeliFlightTime = 0;
    this.camYaw = -Math.PI * 0.5;
    this.camPitch = 0.06;
    this.audio.playCheckpointChime(true);
    this.speakProtagonist(
      'marc',
      'Whoa! Another helicopter filled with corrupted people! Shoot it down!',
      true,
      3.5,
      'angry',
    );
    this.showToast('Another corrupted helicopter! Shoot it until it catches fire and explodes!');
    this.emitHud();
  }

  private updateFullCorruptHeliBoss(dt: number): void {
    const heli = this.armyHeli;
    const enemyHeli = this.fcEnemyHeli;
    if (!heli || !enemyHeli) return;

    this.fcHeliFlightTime += dt;
    if (this.cwHeliFireCooldown > 0) this.cwHeliFireCooldown -= dt;

    // Speed up our bigger helicopter once enemy helicopter catches fire!
    const speedFactor = this.fcEnemyHeliOnFireTriggered ? 1.85 : 1.0;
    this.fcEnemyHeliAngle += dt * 0.48 * speedFactor;

    const hx = 56.0 + Math.sin(this.fcEnemyHeliAngle * 0.65) * (this.fcEnemyHeliOnFireTriggered ? 11.5 : 5.5);
    const hz = Math.cos(this.fcEnemyHeliAngle * 0.45) * (this.fcEnemyHeliOnFireTriggered ? 19.0 : 12.0);
    const hy = 15.5 + Math.sin(this.fcHeliFlightTime * 1.6) * 0.6;
    heli.pos.set(hx, hy, hz);

    // Position enemy corrupted helicopter clearly west of our open turret door so aiming is intuitive
    const ex = 27.5 + Math.cos(this.fcEnemyHeliAngle) * 7.5;
    const ez = hz * 0.72 + Math.sin(this.fcEnemyHeliAngle * 1.15) * 9.5;
    const ey = 16.2 + Math.cos(this.fcHeliFlightTime * 1.8) * 0.9;
    enemyHeli.pos.set(ex, ey, ez);
    enemyHeli.yaw = dampAngle(enemyHeli.yaw, Math.atan2(hx - ex, hz - ez), 3.0, dt);
    enemyHeli.pitch = 0.08;
    enemyHeli.roll = -0.14;
    enemyHeli.syncTransform();

    // Keep our open -X turret door oriented toward the enemy helicopter
    const desiredYaw = Math.atan2(ez - hz, -(ex - hx));
    heli.yaw = dampAngle(heli.yaw, desiredYaw, 3.6, dt);
    heli.pitch = this.fcEnemyHeliOnFireTriggered ? 0.14 : 0.04;
    heli.roll = this.fcEnemyHeliOnFireTriggered ? -0.26 : -0.14;
    heli.syncTransform();

    heli.marcSeat.getWorldPosition(this.playerPos);
    this.playerYaw = this.camYaw;
    this.playerLocomotion = 'drive';
    this.playerGrounded = false;

    this.playerRig.updateAnimation('drive', dt, 0, this.elapsed, 0, 0);
    this.characterRigs.miggy.updateAnimation('drive', dt, 0, this.elapsed + 0.35, 0, 0);
    this.characterRigs.zach.updateAnimation('drive', dt, 0, this.elapsed + 0.7, 0, 0);
    this.fcMackenzieRig?.updateAnimation('drive', dt, 0, this.elapsed + 0.8, 0, 0);
    this.fcKirsRig?.updateAnimation('drive', dt, 0, this.elapsed + 0.95, 0, 0);

    // Enemy helicopter fires tracers back
    this.fcEnemyHeliFireCooldown -= dt;
    if (this.fcEnemyHeliFireCooldown <= 0) {
      this.fcEnemyHeliFireCooldown = 0.42 + Math.random() * 0.28;
      enemyHeli.getCenterWorldPos(this._muzzlePos);
      this._v2.copy(heli.pos).add(new THREE.Vector3(0, 1.4, 0));
      this.firePoliceShot(this._muzzlePos, this._v2, 'rifle', 0.2, 4);
    }

    if (this.leftMouseDown || this.keys['KeyJ'] || this.keys['KeyE'] || this.virtualFire) {
      this.fireHelicopterMg();
    }
  }

  private triggerFullCorruptHeliExplosion(): void {
    const enemyHeli = this.fcEnemyHeli;
    const expPos = new THREE.Vector3();
    if (enemyHeli) {
      enemyHeli.getCenterWorldPos(expPos);
      for (let i = 0; i < 6; i++) {
        this.particles.spawnSpark(
          expPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 3)),
          new THREE.Vector3((Math.random() - 0.5) * 14, 3 + Math.random() * 6, (Math.random() - 0.5) * 14),
        );
        this.particles.spawnSmoke(
          expPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3.5, Math.random() * 2, (Math.random() - 0.5) * 3.5)),
          new THREE.Vector3((Math.random() - 0.5) * 6, 3 + Math.random() * 4, (Math.random() - 0.5) * 6),
        );
      }
      this.scene.remove(enemyHeli.root);
      enemyHeli.dispose();
      this.fcEnemyHeli = null;
    }
    for (const r of this.fcEnemyHeliPassengers) r.dispose();
    this.fcEnemyHeliPassengers = [];

    this.audio.playExplosion(1.15);
    this.fcCameraShake = 0.55;
    this.leftMouseDown = false;
    this.virtualFire = false;
    this.playerRig.setFirstPersonHidden(false);

    this.fullCorruptPhase = 'heli_explosion_dialogue';
    this.fcCutsceneTimer = 0;
    this.fcCutsceneBeat = 0;
    this.fcBeatTriggeredAt = 0;
    this.activeSpeeches.length = 0;
    this.audio.stopAllVoice();

    if (this.armyHeli) {
      this.cwHeliStartPos.copy(this.armyHeli.pos);
    }
    this.emitHud();
  }

  private updateFullCorruptExplosionDialogue(dt: number): void {
    this.fcCutsceneTimer += dt;
    const t = this.fcCutsceneTimer;
    const heli = this.armyHeli;
    if (!heli) return;

    for (let i = this.activeSpeeches.length - 1; i >= 0; i--) {
      if (this.stepSpeechEntry(this.activeSpeeches[i])) {
        this.activeSpeeches.splice(i, 1);
      }
    }

    // Helicopter banks away fast toward the other tower helipad during shocked reactions
    const flyP = THREE.MathUtils.clamp(t / 7.5, 0, 1);
    const targetHoverX = 76.0;
    const targetHoverY = 29.2;
    const targetHoverZ = -38.0;
    heli.pos.set(
      THREE.MathUtils.lerp(this.cwHeliStartPos.x, targetHoverX, flyP),
      THREE.MathUtils.lerp(this.cwHeliStartPos.y, targetHoverY, flyP),
      THREE.MathUtils.lerp(this.cwHeliStartPos.z, targetHoverZ, flyP),
    );
    heli.yaw = dampAngle(heli.yaw, Math.atan2(-30 - heli.pos.z, -(90 - heli.pos.x)), 2.5, dt);
    heli.pitch = 0.1 * (1 - flyP * 0.6);
    heli.roll = -0.18 * (1 - flyP * 0.5);
    heli.syncTransform();

    const since = t - this.fcBeatTriggeredAt;
    if (this.fcCutsceneBeat === 0 && t >= 0.4) {
      this.fcCutsceneBeat = 1;
      this.fcBeatTriggeredAt = t;
      this.speakProtagonist('marc', 'What the fuck was that!', true, 2.5, 'angry');
      this.emitHud();
    } else if (
      this.fcCutsceneBeat === 1 &&
      since >= 1.2 &&
      (!this.audio.isSpeakingVoice() || since >= 2.6)
    ) {
      this.fcCutsceneBeat = 2;
      this.fcBeatTriggeredAt = t;
      this.speakProtagonist('miggy', 'That was fucking crazy!', true, 2.5, 'angry');
      this.emitHud();
    } else if (
      this.fcCutsceneBeat === 2 &&
      since >= 1.2 &&
      (!this.audio.isSpeakingVoice() || since >= 2.6)
    ) {
      this.fcCutsceneBeat = 3;
      this.fcBeatTriggeredAt = t;
      this.speakProtagonist('zach', 'What the fuck!', true, 2.3, 'angry');
      this.emitHud();
    } else if (
      this.fcCutsceneBeat === 3 &&
      since >= 1.2 &&
      (!this.audio.isSpeakingVoice() || since >= 2.6)
    ) {
      this.beginFullCorruptHelipadClear();
      return;
    }

    this.playerRig.updateAnimation('drive', dt, 0, this.elapsed, 0, 0, this.fcCutsceneBeat === 1);
    this.characterRigs.miggy.updateAnimation('drive', dt, 0, this.elapsed + 0.35, 0, 0, this.fcCutsceneBeat === 2);
    this.characterRigs.zach.updateAnimation('drive', dt, 0, this.elapsed + 0.7, 0, 0, this.fcCutsceneBeat === 3);
    this.fcMackenzieRig?.updateAnimation('drive', dt, 0, this.elapsed + 0.8, 0, 0);
    this.fcKirsRig?.updateAnimation('drive', dt, 0, this.elapsed + 0.95, 0, 0);

    this.camPos.set(heli.pos.x - 5.5, heli.pos.y + 2.1, heli.pos.z + 3.4);
    this.camTarget.set(heli.pos.x, heli.pos.y + 1.4, heli.pos.z);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);

    const atmo = this.atmosphere.update(
      dt,
      this.elapsed,
      this.camTarget,
      false,
      this.scene,
      this.renderer,
      this.sunLight,
      this.hemiLight,
      this.rimLight,
      () => {},
      (strength) => this.audio.playThunder(strength),
    );
    this.lastAtmo = atmo;
    this.world.updateWater(this.elapsed);
    this.world.updateAtmosphere(atmo.nightFactor, atmo.wetness, atmo.waterColor);
    this.particles.update(dt);
    this.tracers.update(dt);
    heli.update(dt);
    this.updateAudio();
    this.sunLight.target.position.copy(this.camTarget);
    this.sunLight.target.updateMatrixWorld();

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= this.hudEmitInterval) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private beginFullCorruptHelipadClear(): void {
    this.switchActiveCharacterSilent('marc');
    this.clearCorruptedAttackers();

    const heli = this.armyHeli;
    if (heli) {
      heli.pos.set(76.0, 29.2, -38.0);
      heli.yaw = Math.atan2(-30 - -38.0, -(90 - 76.0));
      heli.pitch = 0.04;
      heli.roll = -0.1;
      heli.syncTransform();
      heli.marcSeat.getWorldPosition(this.playerPos);
    }

    this.fcHelipadSpawned = 0;
    this.fcHelipadKills = 0;
    for (let i = 0; i < 14; i++) {
      this.spawnFullCorruptEnemy('fc_helipad', this.fcHelipadSpawned++);
    }

    this.fullCorruptPhase = 'helipad_clear';
    this.fcHeliFlightTime = 0;
    this.cwHeliFireCooldown = 0;

    // Aim turret down at the Bayview Corp Tower helipad (90, 22.14, -30)
    const dx = 90 - (heli?.pos.x ?? 76);
    const dz = -30 - (heli?.pos.z ?? -38);
    this.camYaw = Math.atan2(dx, dz);
    this.camPitch = 0.42;
    this.updateCamera(0.016);
    this.showToast('The other helipad is blocked by corrupted people! Shoot them all down!');
    this.emitHud();
  }

  private updateFullCorruptHelipadClear(dt: number): void {
    const heli = this.armyHeli;
    if (!heli) return;

    this.fcHeliFlightTime += dt;
    if (this.cwHeliFireCooldown > 0) this.cwHeliFireCooldown -= dt;

    // Gentle hover orbit right beside/above other_tower_roof helipad (90, 22.14, -30)
    const hx = 76.0 + Math.sin(this.fcHeliFlightTime * 0.5) * 2.2;
    const hz = -36.0 + Math.cos(this.fcHeliFlightTime * 0.4) * 5.0;
    const hy = 29.0 + Math.sin(this.fcHeliFlightTime * 1.4) * 0.35;
    heli.pos.set(hx, hy, hz);
    const desiredYaw = Math.atan2(-30 - hz, -(90 - hx));
    heli.yaw = dampAngle(heli.yaw, desiredYaw, 3.0, dt);
    heli.pitch = 0.04;
    heli.roll = -0.12;
    heli.syncTransform();

    heli.marcSeat.getWorldPosition(this.playerPos);
    this.playerYaw = this.camYaw;
    this.playerLocomotion = 'drive';
    this.playerGrounded = false;

    this.playerRig.updateAnimation('drive', dt, 0, this.elapsed, 0, 0);
    this.characterRigs.miggy.updateAnimation('drive', dt, 0, this.elapsed + 0.35, 0, 0);
    this.characterRigs.zach.updateAnimation('drive', dt, 0, this.elapsed + 0.7, 0, 0);
    this.fcMackenzieRig?.updateAnimation('drive', dt, 0, this.elapsed + 0.8, 0, 0);
    this.fcKirsRig?.updateAnimation('drive', dt, 0, this.elapsed + 0.95, 0, 0);

    if (this.leftMouseDown || this.keys['KeyJ'] || this.keys['KeyE'] || this.virtualFire) {
      this.fireHelicopterMg();
    }

    let activeAlive = 0;
    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];
      if (!p.isCorruptedAttacker || p.corruptionStage !== 'fc_helipad') continue;
      if (p.alive) {
        activeAlive++;
      } else if (!p.cwCountedDead) {
        p.cwCountedDead = true;
        p.corpseDisposeTimer = 2.4;
        this.fcHelipadKills++;
      }
    }

    if (this.fcHelipadKills >= 14 || activeAlive === 0) {
      this.fcHelipadKills = 14;
      this.beginFullCorruptHeliLandExhausted();
    }
  }

  private beginFullCorruptHeliLandExhausted(): void {
    this.clearCorruptedAttackers();
    this.leftMouseDown = false;
    this.virtualFire = false;
    this.playerRig.setFirstPersonHidden(false);

    if (this.armyHeli) {
      this.cwHeliStartPos.copy(this.armyHeli.pos);
      this.cwHeliStartYaw = this.armyHeli.yaw;
    }
    this.fullCorruptPhase = 'heli_land_exhausted';
    this.fcCutsceneTimer = 0;
    this.fcCutsceneBeat = 0;
    this.activeSpeeches.length = 0;
    this.audio.stopAllVoice();
    this.emitHud();
  }

  private updateFullCorruptHeliLandExhausted(dt: number): void {
    this.fcCutsceneTimer += dt;
    const t = this.fcCutsceneTimer;
    const heli = this.armyHeli;
    if (!heli) return;

    const otherRoof = this.world.query.rooftopDecks.find((d) => d.id === 'other_tower_roof');
    const landX = otherRoof?.helipadX ?? 90.0;
    const landY = otherRoof?.y ?? 22.14;
    const landZ = otherRoof?.helipadZ ?? -30.0;

    if (t <= 3.6) {
      const p = THREE.MathUtils.smoothstep(t / 3.6, 0, 1);
      heli.pos.set(
        THREE.MathUtils.lerp(this.cwHeliStartPos.x, landX, p),
        THREE.MathUtils.lerp(this.cwHeliStartPos.y, landY + 0.06, p),
        THREE.MathUtils.lerp(this.cwHeliStartPos.z, landZ, p),
      );
      heli.yaw = dampAngle(this.cwHeliStartYaw, 0.0, 4.0, dt);
      heli.pitch = 0.06 * Math.sin(p * Math.PI);
      heli.roll = -0.1 * (1 - p);
      heli.syncTransform();
      this.camPos.set(landX - 11.5, landY + 5.2, landZ + 11.0);
      this.camTarget.set(heli.pos.x, heli.pos.y + 1.4, heli.pos.z);
    } else {
      heli.pos.set(landX, landY + 0.05, landZ);
      heli.pitch = 0;
      heli.roll = 0;
      heli.syncTransform();
      if (t >= 3.8 && t < 4.7) {
        this.introFadeOpacity = THREE.MathUtils.clamp((t - 3.8) / 0.9, 0, 1);
      } else if (t >= 4.7) {
        this.finishFullCorruptHeliToExhaustedRooftop(landX, landY, landZ);
        return;
      }
      this.camPos.set(landX - 9.0, landY + 3.2, landZ + 8.5);
      this.camTarget.set(landX, landY + 1.4, landZ);
    }

    this.playerRig.updateAnimation('drive', dt, 0, this.elapsed, 0, 0);
    this.characterRigs.miggy.updateAnimation('drive', dt, 0, this.elapsed + 0.35, 0, 0);
    this.characterRigs.zach.updateAnimation('drive', dt, 0, this.elapsed + 0.7, 0, 0);
    this.fcMackenzieRig?.updateAnimation('drive', dt, 0, this.elapsed + 0.8, 0, 0);
    this.fcKirsRig?.updateAnimation('drive', dt, 0, this.elapsed + 0.95, 0, 0);

    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);
    const atmo = this.atmosphere.update(
      dt,
      this.elapsed,
      this.camTarget,
      false,
      this.scene,
      this.renderer,
      this.sunLight,
      this.hemiLight,
      this.rimLight,
      () => {},
      (strength) => this.audio.playThunder(strength),
    );
    this.lastAtmo = atmo;
    this.world.updateWater(this.elapsed);
    this.world.updateAtmosphere(atmo.nightFactor, atmo.wetness, atmo.waterColor);
    this.particles.update(dt);
    this.tracers.update(dt);
    heli.update(dt);
    this.updateAudio();
    this.sunLight.target.position.copy(this.camTarget);
    this.sunLight.target.updateMatrixWorld();

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= this.hudEmitInterval) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private finishFullCorruptHeliToExhaustedRooftop(landX: number, landY: number, landZ: number): void {
    // Cleanup bigger helicopter now that Kirs & Mackenzie safely dropped off the trio
    for (const cid of CHARACTER_ORDER) {
      const rig = this.characterRigs[cid];
      rig.stopRagdoll();
      rig.root.parent?.remove(rig.root);
      this.scene.add(rig.root);
      this.protagonistStates[cid].vehicle = null;
      this.protagonistStates[cid].aircraft = null;
      this.protagonistStates[cid].locomotion = 'idle';
    }
    this.fcMackenzieRig?.root.parent?.remove(this.fcMackenzieRig.root);
    this.fcMackenzieRig?.dispose();
    this.fcMackenzieRig = null;
    this.fcKirsRig?.root.parent?.remove(this.fcKirsRig.root);
    this.fcKirsRig?.dispose();
    this.fcKirsRig = null;
    if (this.armyHeli) {
      this.scene.remove(this.armyHeli.root);
      this.armyHeli.dispose();
      this.armyHeli = null;
    }

    this.switchActiveCharacterSilent('marc');
    this.equippedWeapon = 'fists';
    this.weaponAttachment.setEquipped('fists');
    this.weaponAttachment.root.visible = false;
    this.playerRig.setWeaponPose('none', false, 0, false, 0);
    this.playerRig.setFirstPersonHidden(this.firstPerson);
    this.stamina = 16; // Marc is exhausted & tired!

    this.playerPos.set(landX - 3.6, landY, landZ - 1.5);
    this.playerYaw = 0.0;
    this.playerGrounded = true;
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.set(0, this.playerYaw, 0);

    this.protagonistStates.miggy.pos.set(landX - 4.4, landY, landZ - 3.3);
    this.protagonistStates.miggy.yaw = 0;
    this.characterRigs.miggy.root.position.copy(this.protagonistStates.miggy.pos);
    this.characterRigs.miggy.root.rotation.set(0, 0, 0);
    this.characterRigs.miggy.setWeaponPose('none', false, 0, false, 0);

    this.protagonistStates.zach.pos.set(landX - 2.6, landY, landZ - 3.3);
    this.protagonistStates.zach.yaw = 0;
    this.characterRigs.zach.root.position.copy(this.protagonistStates.zach.pos);
    this.characterRigs.zach.root.rotation.set(0, 0, 0);
    this.characterRigs.zach.setWeaponPose('none', false, 0, false, 0);

    this.fullCorruptPhase = 'elevator_prompt';
    this.introFadeOpacity = 1.0;
    this.introPostFadeTimer = 0.9;
    this.introPostFadeDuration = 0.9;
    this.introPostFadePeak = 1.0;
    this.camYaw = 0;
    this.camPitch = 0.24;
    this.snapCameraToPlayer();
    this.speakProtagonist(
      'marc',
      "Ugh... I'm completely exhausted... Let's take the elevator down.",
      true,
      3.6,
      'calm',
    );
    this.showToast('Marc is exhausted! Head to the rooftop beacon and press "Take an elevator"');
    this.emitHud();
  }

  private updateFullCorruptCrewFollow(dt: number): void {
    const offsets: { id: 'miggy' | 'zach'; side: number; back: number }[] = [
      { id: 'miggy', side: -1.35, back: 1.7 },
      { id: 'zach', side: 1.35, back: 1.7 },
    ];
    for (const entry of offsets) {
      const st = this.protagonistStates[entry.id];
      const rig = this.characterRigs[entry.id];
      const tx = this.playerPos.x - Math.sin(this.playerYaw) * entry.back + Math.cos(this.playerYaw) * entry.side;
      const tz = this.playerPos.z - Math.cos(this.playerYaw) * entry.back - Math.sin(this.playerYaw) * entry.side;
      const dx = tx - st.pos.x;
      const dz = tz - st.pos.z;
      const d = Math.hypot(dx, dz);
      let spd = 0;
      if (d > 0.65) {
        spd = d > 3.2 ? 4.4 : 2.6;
        st.pos.x += (dx / d) * spd * dt;
        st.pos.z += (dz / d) * spd * dt;
        st.yaw = dampAngle(st.yaw, Math.atan2(dx, dz), 10, dt);
        st.locomotion = spd > 3.6 ? 'run' : 'walk';
      } else {
        st.yaw = dampAngle(st.yaw, this.playerYaw, 6, dt);
        st.locomotion = 'idle';
      }
      const gy = this.getWalkableSurfaceY(st.pos.x, st.pos.z, st.pos.y);
      st.pos.y = gy;
      rig.root.position.copy(st.pos);
      rig.root.rotation.set(0, st.yaw, 0);
      rig.updateAnimation(st.locomotion, dt, spd, this.elapsed + (entry.id === 'miggy' ? 0.3 : 0.7), 0, gy, false);
    }
  }

  private startFullCorruptElevatorCutscene(): void {
    this.cancelVehicleTransition();
    this.leftMouseDown = false;
    this.virtualFire = false;
    this.rightMouseAim = false;
    this.virtualAim = false;
    this.crouched = false;
    this.weaponWheelOpen = false;
    this.characterWheelOpen = false;
    this.rooftopBeaconGroup.visible = false;
    this.nearElevatorPortal = null;

    for (const d of this.fcElevatorDisposables) d.dispose();
    this.fcElevatorDisposables = [];
    if (this.fcElevatorCabin) {
      this.scene.remove(this.fcElevatorCabin);
      this.fcElevatorCabin = null;
    }

    // Build descending 3D glass-and-steel elevator cabin at Bayview Corp Tower
    const cabin = new THREE.Group();
    const floorGeo = new THREE.BoxGeometry(3.8, 0.2, 3.8);
    const frameGeo = new THREE.BoxGeometry(0.14, 2.8, 0.14);
    const wallGeo = new THREE.BoxGeometry(3.8, 2.8, 0.1);
    const phoneBodyGeo = new THREE.BoxGeometry(0.08, 0.15, 0.018);
    const phoneScreenGeo = new THREE.PlaneGeometry(0.068, 0.125);

    const floorMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.5 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.85 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.32, roughness: 0.12 });
    const phoneBodyMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.3, metalness: 0.7 });
    const phoneScreenMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

    this.fcElevatorDisposables.push(
      floorGeo,
      frameGeo,
      wallGeo,
      phoneBodyGeo,
      phoneScreenGeo,
      floorMat,
      steelMat,
      glassMat,
      phoneBodyMat,
      phoneScreenMat,
    );

    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.position.y = -0.1;
    cabin.add(floorMesh);

    const backWall = new THREE.Mesh(wallGeo, steelMat);
    backWall.position.set(0, 1.4, -1.85);
    cabin.add(backWall);

    const sideWallL = new THREE.Mesh(wallGeo, glassMat);
    sideWallL.rotation.y = Math.PI * 0.5;
    sideWallL.position.set(-1.85, 1.4, 0);
    const sideWallR = new THREE.Mesh(wallGeo, glassMat);
    sideWallR.rotation.y = Math.PI * 0.5;
    sideWallR.position.set(1.85, 1.4, 0);
    cabin.add(sideWallL, sideWallR);

    for (const [fx, fz] of [[-1.85, -1.85], [1.85, -1.85], [-1.85, 1.85], [1.85, 1.85]]) {
      const post = new THREE.Mesh(frameGeo, steelMat);
      post.position.set(fx, 1.4, fz);
      cabin.add(post);
    }

    cabin.position.set(94.2, 22.14, -30.0);
    this.scene.add(cabin);
    this.fcElevatorCabin = cabin;

    // Seat/stand Marc, Miggy & Zach inside descending elevator; attach glowing phones to Marc & Miggy
    const buildPhoneMesh = () => {
      const g = new THREE.Group();
      const b = new THREE.Mesh(phoneBodyGeo, phoneBodyMat);
      const s = new THREE.Mesh(phoneScreenGeo, phoneScreenMat);
      s.position.z = 0.011;
      g.add(b, s);
      return g;
    };

    this.fcPhoneMarc = buildPhoneMesh();
    this.fcPhoneMiggy = buildPhoneMesh();

    for (const cid of CHARACTER_ORDER) {
      const rig = this.characterRigs[cid];
      rig.stopRagdoll();
      rig.setWeaponPose('none', false, 0, false, 0);
      rig.root.parent?.remove(rig.root);
      this.scene.add(rig.root);
      rig.setFirstPersonHidden(false);
    }
    this.weaponAttachment.root.visible = false;

    this.fcPhoneMarc.position.set(0, -0.24, 0.08);
    this.fcPhoneMarc.rotation.set(-0.95, 0, 0);
    this.characterRigs.marc.rElbow.add(this.fcPhoneMarc);

    this.fcPhoneMiggy.position.set(0, -0.24, 0.08);
    this.fcPhoneMiggy.rotation.set(-0.95, 0, 0);
    this.characterRigs.miggy.rElbow.add(this.fcPhoneMiggy);

    this.fullCorruptPhase = 'elevator_cutscene';
    this.fcCutsceneTimer = 0;
    this.fcCutsceneBeat = 0;
    this.fcBeatTriggeredAt = 0;
    this.activeSpeeches.length = 0;
    this.audio.stopAllVoice();
    this.audio.playSaveConfirm();
    this.emitHud();
  }

  private updateFullCorruptElevatorCutscene(dt: number): void {
    this.fcCutsceneTimer += dt;
    const t = this.fcCutsceneTimer;
    const cabin = this.fcElevatorCabin;
    if (!cabin) return;

    for (let i = this.activeSpeeches.length - 1; i >= 0; i--) {
      if (this.stepSpeechEntry(this.activeSpeeches[i])) {
        this.activeSpeeches.splice(i, 1);
      }
    }

    const p = THREE.MathUtils.smoothstep(t / 8.5, 0, 1);
    const elevY = THREE.MathUtils.lerp(22.14, 0.14, p);
    cabin.position.set(94.2, elevY, -30.0);

    // Position trio neatly inside descending cabin facing West (-PI/2)
    this.playerPos.set(93.8, elevY, -29.2);
    this.playerYaw = -Math.PI * 0.5;
    this.characterRigs.marc.root.position.copy(this.playerPos);
    this.characterRigs.marc.root.rotation.set(0, this.playerYaw, 0);

    this.protagonistStates.miggy.pos.set(94.6, elevY, -30.2);
    this.protagonistStates.miggy.yaw = -Math.PI * 0.5;
    this.characterRigs.miggy.root.position.copy(this.protagonistStates.miggy.pos);
    this.characterRigs.miggy.root.rotation.set(0, -Math.PI * 0.5, 0);

    this.protagonistStates.zach.pos.set(93.9, elevY, -31.1);
    this.protagonistStates.zach.yaw = -Math.PI * 0.5;
    this.characterRigs.zach.root.position.copy(this.protagonistStates.zach.pos);
    this.characterRigs.zach.root.rotation.set(0, -Math.PI * 0.5, 0);

    this.characterRigs.marc.updateAnimation('idle', dt, 0, this.elapsed, 0, elevY, this.elapsed < this.protagonistTalkUntil.marc);
    this.characterRigs.miggy.updateAnimation('idle', dt, 0, this.elapsed + 0.4, 0, elevY, false);
    this.characterRigs.zach.updateAnimation('idle', dt, 0, this.elapsed + 0.8, 0, elevY, this.elapsed < this.protagonistTalkUntil.zach);

    // Marc & Miggy scrolling on their phones inside elevator!
    this.characterRigs.marc.head.rotation.x = 0.34;
    this.characterRigs.marc.rShoulder.rotation.set(-0.82, 0.25, 0);
    this.characterRigs.marc.rElbow.rotation.set(-0.96 + Math.sin(this.elapsed * 12) * 0.08, 0, 0);

    this.characterRigs.miggy.head.rotation.x = 0.36;
    this.characterRigs.miggy.rShoulder.rotation.set(-0.84, 0.25, 0);
    this.characterRigs.miggy.rElbow.rotation.set(-0.98 + Math.cos(this.elapsed * 11) * 0.08, 0, 0);

    const since = t - this.fcBeatTriggeredAt;
    if (this.fcCutsceneBeat === 0 && t >= 1.1) {
      this.fcCutsceneBeat = 1;
      this.fcBeatTriggeredAt = t;
      this.speakProtagonist('marc', 'That was a tough situation.', true, 3.0, 'calm');
      this.emitHud();
    } else if (
      this.fcCutsceneBeat === 1 &&
      since >= 1.5 &&
      (!this.audio.isSpeakingVoice() || since >= 3.2)
    ) {
      this.fcCutsceneBeat = 2;
      this.fcBeatTriggeredAt = t;
      this.speakProtagonist('zach', 'Yeah man, Miggy, I agree with you.', true, 3.2, 'calm');
      this.emitHud();
    }

    // Smooth camera inside descending glass elevator facing Marc & Miggy scrolling their phones
    this.camPos.set(91.4, elevY + 1.85, -28.6);
    this.camTarget.set(94.1, elevY + 1.28, -30.1);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);

    const atmo = this.atmosphere.update(
      dt,
      this.elapsed,
      this.camTarget,
      elevY < 4.5,
      this.scene,
      this.renderer,
      this.sunLight,
      this.hemiLight,
      this.rimLight,
      () => {},
      (strength) => this.audio.playThunder(strength),
    );
    this.lastAtmo = atmo;
    this.world.updateWater(this.elapsed);
    this.world.updateAtmosphere(atmo.nightFactor, atmo.wetness, atmo.waterColor);
    this.updateInteriorLightsVisibility(94.2, -30.0);
    this.sunLight.target.position.copy(this.camTarget);
    this.sunLight.target.updateMatrixWorld();

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= this.hudEmitInterval) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }

    if (t >= 8.6 && this.fcCutsceneBeat >= 2 && (!this.audio.isSpeakingVoice() || t >= 10.2)) {
      this.finishFullCorruptElevatorCutscene();
    }
  }

  private finishFullCorruptElevatorCutscene(): void {
    if (this.fcPhoneMarc) {
      this.fcPhoneMarc.parent?.remove(this.fcPhoneMarc);
      this.fcPhoneMarc = null;
    }
    if (this.fcPhoneMiggy) {
      this.fcPhoneMiggy.parent?.remove(this.fcPhoneMiggy);
      this.fcPhoneMiggy = null;
    }
    if (this.fcElevatorCabin) {
      this.scene.remove(this.fcElevatorCabin);
      this.fcElevatorCabin = null;
    }
    for (const d of this.fcElevatorDisposables) d.dispose();
    this.fcElevatorDisposables = [];

    this.characterRigs.marc.head.rotation.x = 0;
    this.characterRigs.miggy.head.rotation.x = 0;
    this.beginFullCorruptGoingHome();
  }

  private beginFullCorruptGoingHome(): void {
    // Cutscene ends inside Bayview Corp Tower 1st-floor interior; restore city NPCs & traffic
    this.setNonEnemyNpcsSuppressed(false);

    const floorY = 0.14;
    this.playerPos.set(91.5, floorY, -28.8);
    this.playerYaw = -Math.PI * 0.5;
    this.characterRigs.marc.root.position.copy(this.playerPos);
    this.characterRigs.marc.root.rotation.set(0, this.playerYaw, 0);

    this.protagonistStates.miggy.pos.set(91.2, floorY, -30.2);
    this.protagonistStates.miggy.yaw = -Math.PI * 0.5;
    this.characterRigs.miggy.root.position.copy(this.protagonistStates.miggy.pos);
    this.characterRigs.miggy.root.rotation.set(0, -Math.PI * 0.5, 0);

    this.protagonistStates.zach.pos.set(91.2, floorY, -31.5);
    this.protagonistStates.zach.yaw = -Math.PI * 0.5;
    this.characterRigs.zach.root.position.copy(this.protagonistStates.zach.pos);
    this.characterRigs.zach.root.rotation.set(0, -Math.PI * 0.5, 0);

    // Spawn Zach & Miggy's car at curb (68.5, -30) and Marc's yellow Taxi at curb (68.5, -22.5)
    this.fcCrewCar?.dispose();
    this.fcCrewCar = new Vehicle(
      this.nextVehicleId++,
      'sedan',
      0x334155,
      this.textures.contactShadow,
      this.isSoftwareGl,
      this.isLowShaderMode(),
      this.shouldCastShadows(),
    );
    this.fcCrewCar.pos.set(68.5, this.world.query.getGroundHeight(68.5, -30.0), -30.0);
    this.fcCrewCar.yaw = Math.PI;
    this.fcCrewCar.root.position.copy(this.fcCrewCar.pos);
    this.fcCrewCar.root.rotation.y = this.fcCrewCar.yaw;
    this.scene.add(this.fcCrewCar.root);

    this.fcTaxiCar?.dispose();
    this.fcTaxiCar = new Vehicle(
      this.nextVehicleId++,
      'sedan',
      0xfacc15,
      this.textures.contactShadow,
      this.isSoftwareGl,
      this.isLowShaderMode(),
      this.shouldCastShadows(),
    );
    const taxiSignGeo = new THREE.BoxGeometry(0.62, 0.2, 0.34);
    const taxiSignMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfacc15,
      emissiveIntensity: 0.75,
      roughness: 0.3,
    });
    this.fcElevatorDisposables.push(taxiSignGeo, taxiSignMat);
    const taxiRoofSign = new THREE.Mesh(taxiSignGeo, taxiSignMat);
    taxiRoofSign.position.set(0, 1.54, -0.05);
    this.fcTaxiCar.bodyPivot.add(taxiRoofSign);
    this.fcTaxiCar.pos.set(68.5, this.world.query.getGroundHeight(68.5, -22.5), -22.5);
    this.fcTaxiCar.yaw = Math.PI;
    this.fcTaxiCar.root.position.copy(this.fcTaxiCar.pos);
    this.fcTaxiCar.root.rotation.y = this.fcTaxiCar.yaw;
    this.scene.add(this.fcTaxiCar.root);

    this.fcTaxiDriverRig?.dispose();
    this.fcTaxiDriverRig = new HumanoidRig(
      {
        skinColor: 0xc68642,
        shirtColor: 0xf59e0b,
        pantsColor: 0x0f172a,
        shoeColor: 0x111827,
        hairColor: 0x171717,
        gender: 'male',
        hairStyle: 'short',
        hasCap: true,
        capColor: 0x1e293b,
      },
      this.textures.contactShadow,
      false,
    );
    this.fcTaxiCar.driverSeat.add(this.fcTaxiDriverRig.root);
    this.fcTaxiDriverRig.root.position.set(0, -0.34, 0);
    this.fcTaxiDriverRig.updateAnimation('drive', 0.016, 0, 0, 0, 0);

    this.fullCorruptPhase = 'going_home';
    this.fcGoingHomeTimer = 0;
    this.fcCrewStep = 0; // 0: walk out interior to car, 1: drive to Zach & Miggy's House, 2: walk inside house, 3: done
    this.fcCrewSubTimer = 0;
    this.fcCrewWayIdx = 1;
    this.fcTaxiStep = 0; // 0: walk out interior to taxi, 1: taxi drives to Marc's Safehouse, 2: step out, 3: done
    this.fcTaxiWayIdx = 1;
    this.activeSpeeches.length = 0;
    this.audio.stopAllVoice();

    this.camPos.set(85.0, 2.5, -27.5);
    this.camTarget.set(91.0, 1.2, -30.0);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);
    this.showToast('Zach & Miggy heading home · Marc catching a taxi home...');
    this.emitHud();
  }

  private updateFullCorruptGoingHome(dt: number): void {
    this.fcGoingHomeTimer += dt;
    const t = this.fcGoingHomeTimer;
    const w = this.world.query;

    for (let i = this.activeSpeeches.length - 1; i >= 0; i--) {
      if (this.stepSpeechEntry(this.activeSpeeches[i])) {
        this.activeSpeeches.splice(i, 1);
      }
    }

    // 1. Bot-controlled Zach & Miggy -> exit building -> ride car -> arrive at Zach & Miggy's House -> walk inside!
    const crewCar = this.fcCrewCar;
    const zachRig = this.characterRigs.zach;
    const miggyRig = this.characterRigs.miggy;
    const zachSt = this.protagonistStates.zach;
    const miggySt = this.protagonistStates.miggy;

    if (this.fcCrewStep === 0 && crewCar) {
      // Walk from interior cleanly through West door (82.5, -30) -> car at (68.5, -30)
      const targetX = 68.5;
      const targetZ = -30.0;
      let arrived = true;
      for (const [rig, st, zOff] of [
        [zachRig, zachSt, -0.75] as const,
        [miggyRig, miggySt, 0.75] as const,
      ]) {
        const destX = st.pos.x > 81.2 ? 81.0 : targetX;
        const destZ = st.pos.x > 81.2 ? -30.0 + zOff * 0.4 : targetZ + zOff;
        const dx = destX - st.pos.x;
        const dz = destZ - st.pos.z;
        const d = Math.hypot(dx, dz);
        if (st.pos.x > 81.2 || d > 1.25) {
          arrived = false;
          const spd = 4.2;
          if (d > 0.05) {
            st.pos.x += (dx / d) * spd * dt;
            st.pos.z += (dz / d) * spd * dt;
            st.pos.y = w.getGroundHeight(st.pos.x, st.pos.z);
            st.yaw = dampAngle(st.yaw, Math.atan2(dx, dz), 10, dt);
          }
          rig.root.position.copy(st.pos);
          rig.root.rotation.set(0, st.yaw, 0);
          rig.updateAnimation('walk', dt, spd, this.elapsed + zOff, 0, st.pos.y, false);
        }
      }
      if (arrived || t >= 6.8) {
        this.fcCrewStep = 1;
        this.fcCrewWayIdx = 1;
        zachRig.root.parent?.remove(zachRig.root);
        crewCar.driverSeat.add(zachRig.root);
        zachRig.root.position.set(0, -0.32, 0);
        zachRig.root.rotation.set(0, 0, 0);

        miggyRig.root.parent?.remove(miggyRig.root);
        crewCar.passengerSeat.add(miggyRig.root);
        miggyRig.root.position.set(0, -0.32, 0);
        miggyRig.root.rotation.set(0, 0, 0);
        this.audio.playCarDoor();
      }
    } else if (this.fcCrewStep === 1 && crewCar) {
      const crewRoute: [number, number][] = [
        [68.5, -30.0],
        [60.0, -30.0],
        [60.0, -120.0],
        [120.0, -120.0],
        [120.0, -90.0],
        [126.5, -90.0],
      ];
      const wp = crewRoute[this.fcCrewWayIdx];
      if (wp) {
        const dx = wp[0] - crewCar.pos.x;
        const dz = wp[1] - crewCar.pos.z;
        const d = Math.hypot(dx, dz);
        const driveSpd = 21.0;
        const step = Math.min(d, driveSpd * dt);
        if (d > 0.4) {
          crewCar.pos.x += (dx / d) * step;
          crewCar.pos.z += (dz / d) * step;
          crewCar.pos.y = w.getGroundHeight(crewCar.pos.x, crewCar.pos.z);
          crewCar.yaw = dampAngle(crewCar.yaw, Math.atan2(dx, dz), 8, dt);
        }
        crewCar.syncCutsceneDrive(step, dt);
        zachSt.pos.copy(crewCar.pos);
        miggySt.pos.copy(crewCar.pos);
        if (d < 1.1) this.fcCrewWayIdx++;
      } else {
        // Arrived in front of Zach & Miggy's House -> dismount and bot-walk inside door (139, -90)!
        this.fcCrewStep = 2;
        this.fcCrewSubTimer = 0;
        zachRig.root.parent?.remove(zachRig.root);
        this.scene.add(zachRig.root);
        zachSt.pos.set(128.5, w.getGroundHeight(128.5, -91.0), -91.0);
        zachRig.root.position.copy(zachSt.pos);

        miggyRig.root.parent?.remove(miggyRig.root);
        this.scene.add(miggyRig.root);
        miggySt.pos.set(128.5, w.getGroundHeight(128.5, -89.0), -89.0);
        miggyRig.root.position.copy(miggySt.pos);
        this.audio.playCarDoor();
      }
      zachRig.updateAnimation('drive', dt, 0, this.elapsed, 0, 0);
      miggyRig.updateAnimation('drive', dt, 0, this.elapsed + 0.3, 0, 0);
    } else if (this.fcCrewStep === 2) {
      this.fcCrewSubTimer += dt;
      // Walk through Zach & Miggy's House West door (139, -90) inside to living room!
      const targets: [HumanoidRig, ProtagonistState, number, number][] = [
        [zachRig, zachSt, 144.5, -91.8],
        [miggyRig, miggySt, 144.5, -88.4],
      ];
      let allInside = true;
      for (const [rig, st, gx, gz] of targets) {
        const destX = st.pos.x < 138.0 ? 139.0 : gx;
        const destZ = st.pos.x < 138.0 ? -90.0 + (gz + 90) * 0.25 : gz;
        const dx = destX - st.pos.x;
        const dz = destZ - st.pos.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.45) {
          allInside = false;
          const spd = 4.0;
          st.pos.x += (dx / d) * spd * dt;
          st.pos.z += (dz / d) * spd * dt;
          st.pos.y = w.getGroundHeight(st.pos.x, st.pos.z);
          st.yaw = dampAngle(st.yaw, Math.atan2(dx, dz), 10, dt);
          rig.root.position.copy(st.pos);
          rig.root.rotation.set(0, st.yaw, 0);
          rig.updateAnimation('walk', dt, spd, this.elapsed, 0, st.pos.y, false);
        } else {
          rig.updateAnimation('idle', dt, 0, this.elapsed, 0, st.pos.y, false);
        }
      }
      if (allInside || this.fcCrewSubTimer >= 5.5) {
        this.fcCrewStep = 3;
      }
    } else {
      zachRig.updateAnimation('idle', dt, 0, this.elapsed, 0, zachSt.pos.y, false);
      miggyRig.updateAnimation('idle', dt, 0, this.elapsed + 0.3, 0, miggySt.pos.y, false);
    }

    // 2. Marc walks through West door (82.5, -30) to waiting Taxi -> Taxi drives to Marc's Safehouse -> Marc gets out!
    const taxiCar = this.fcTaxiCar;
    const marcRig = this.characterRigs.marc;
    if (this.fcTaxiStep === 0 && taxiCar) {
      const destX = this.playerPos.x > 81.2 ? 81.0 : 68.5;
      const destZ = this.playerPos.x > 81.2 ? -30.0 : -22.5;
      const dx = destX - this.playerPos.x;
      const dz = destZ - this.playerPos.z;
      const d = Math.hypot(dx, dz);
      if ((this.playerPos.x > 81.2 || d > 1.3) && t < 7.2) {
        const spd = 4.0;
        if (d > 0.05) {
          this.playerPos.x += (dx / d) * spd * dt;
          this.playerPos.z += (dz / d) * spd * dt;
          this.playerPos.y = w.getGroundHeight(this.playerPos.x, this.playerPos.z);
          this.playerYaw = dampAngle(this.playerYaw, Math.atan2(dx, dz), 10, dt);
        }
        marcRig.root.position.copy(this.playerPos);
        marcRig.root.rotation.set(0, this.playerYaw, 0);
        marcRig.updateAnimation('walk', dt, spd, this.elapsed, 0, this.playerPos.y, false);
      } else {
        this.fcTaxiStep = 1;
        this.fcTaxiWayIdx = 1;
        marcRig.root.parent?.remove(marcRig.root);
        taxiCar.rearPassengerSeat.add(marcRig.root);
        marcRig.root.position.set(0, -0.32, 0);
        marcRig.root.rotation.set(0, 0, 0);
        this.audio.playCarDoor();
      }
    } else if (this.fcTaxiStep === 1 && taxiCar) {
      const taxiRoute: [number, number][] = [
        [68.5, -22.5],
        [60.0, -22.5],
        [60.0, -180.0],
        [-60.0, -180.0],
        [-60.0, -150.0],
        [-54.0, -150.0],
      ];
      const wp = taxiRoute[this.fcTaxiWayIdx];
      if (wp) {
        const dx = wp[0] - taxiCar.pos.x;
        const dz = wp[1] - taxiCar.pos.z;
        const d = Math.hypot(dx, dz);
        const driveSpd = 26.5;
        const step = Math.min(d, driveSpd * dt);
        if (d > 0.4) {
          taxiCar.pos.x += (dx / d) * step;
          taxiCar.pos.z += (dz / d) * step;
          taxiCar.pos.y = w.getGroundHeight(taxiCar.pos.x, taxiCar.pos.z);
          taxiCar.yaw = dampAngle(taxiCar.yaw, Math.atan2(dx, dz), 8, dt);
        }
        taxiCar.syncCutsceneDrive(step, dt);
        this.playerPos.copy(taxiCar.pos);
        this.playerYaw = taxiCar.yaw;
        if (d < 1.2) this.fcTaxiWayIdx++;
      } else {
        this.fcTaxiStep = 2;
        marcRig.root.parent?.remove(marcRig.root);
        this.scene.add(marcRig.root);
        this.playerPos.set(-50.5, w.getGroundHeight(-50.5, -150.0), -150.0);
        this.playerYaw = Math.PI * 0.5;
        marcRig.root.position.copy(this.playerPos);
        marcRig.root.rotation.set(0, this.playerYaw, 0);
        this.audio.playCarDoor();
      }
      marcRig.updateAnimation('drive', dt, 0, this.elapsed, 0, 0);
      this.fcTaxiDriverRig?.updateAnimation('drive', dt, 0, this.elapsed + 0.5, 0, 0);
    } else {
      marcRig.updateAnimation('idle', dt, 0, this.elapsed, 0, this.playerPos.y, false);
      this.fcTaxiDriverRig?.updateAnimation('drive', dt, 0, this.elapsed + 0.5, 0, 0);
    }

    // Smooth camera follows Marc's departure & taxi arrival at his house
    if (this.fcTaxiStep === 0) {
      this.camPos.lerp(this._v1.set(63.0, 4.2, -22.5), 1 - Math.exp(-3.5 * dt));
      this.camTarget.lerp(this._v2.set(this.playerPos.x, 1.3, -27.0), 1 - Math.exp(-4.5 * dt));
    } else if (this.fcTaxiStep === 1 && taxiCar) {
      const fx = Math.sin(taxiCar.yaw);
      const fz = Math.cos(taxiCar.yaw);
      this.camPos.lerp(
        this._v1.set(taxiCar.pos.x - fx * 9.5, taxiCar.pos.y + 4.0, taxiCar.pos.z - fz * 9.5),
        1 - Math.exp(-5.0 * dt),
      );
      this.camTarget.lerp(
        this._v2.set(taxiCar.pos.x, taxiCar.pos.y + 1.1, taxiCar.pos.z),
        1 - Math.exp(-7.0 * dt),
      );
    } else {
      this.camPos.lerp(this._v1.set(-57.0, 3.2, -145.5), 1 - Math.exp(-4.5 * dt));
      this.camTarget.lerp(this._v2.set(-48.5, 1.25, -150.0), 1 - Math.exp(-5.5 * dt));
    }

    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);
    const atmo = this.atmosphere.update(
      dt,
      this.elapsed,
      this.camTarget,
      this.fcTaxiStep === 0 && this.playerPos.x > 82.5,
      this.scene,
      this.renderer,
      this.sunLight,
      this.hemiLight,
      this.rimLight,
      () => {},
      (strength) => this.audio.playThunder(strength),
    );
    this.lastAtmo = atmo;
    this.world.updateWater(this.elapsed);
    this.world.updateAtmosphere(atmo.nightFactor, atmo.wetness, atmo.waterColor);
    this.particles.update(dt);
    this.tracers.update(dt);
    this.updateInteriorLightsVisibility(this.camTarget.x, this.camTarget.z);
    this.sunLight.target.position.copy(this.camTarget);
    this.sunLight.target.updateMatrixWorld();
    this.audio.updateContinuous(false, 0, 0, false, 0, this.elapsed);

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= this.hudEmitInterval) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }

    if (this.fcTaxiStep >= 2 && this.fcCrewStep >= 3) {
      this.completeFullCorruptMission();
    }
  }

  private completeFullCorruptGoingHomeImmediately(): void {
    const w = this.world.query;
    this.setNonEnemyNpcsSuppressed(false);
    for (const cid of CHARACTER_ORDER) {
      const rig = this.characterRigs[cid];
      rig.root.parent?.remove(rig.root);
      this.scene.add(rig.root);
    }
    this.protagonistStates.zach.pos.set(144.5, w.getGroundHeight(144.5, -91.8), -91.8);
    this.characterRigs.zach.root.position.copy(this.protagonistStates.zach.pos);
    this.protagonistStates.miggy.pos.set(144.5, w.getGroundHeight(144.5, -88.4), -88.4);
    this.characterRigs.miggy.root.position.copy(this.protagonistStates.miggy.pos);

    this.playerPos.set(-50.5, w.getGroundHeight(-50.5, -150.0), -150.0);
    this.playerYaw = Math.PI * 0.5;
    this.characterRigs.marc.root.position.copy(this.playerPos);
    this.characterRigs.marc.root.rotation.set(0, this.playerYaw, 0);
    this.completeFullCorruptMission();
  }

  private completeFullCorruptMission(): void {
    this.cleanupFullCorruptEntities();
    this.fullCorruptPhase = 'completed';
    this.setNonEnemyNpcsSuppressed(false);
    this.stamina = 100;
    this.camYaw = Math.PI * 0.5;
    this.camPitch = 0.24;
    this.snapCameraToPlayer();

    this.cash += 12000;
    this.respect += 150;
    this.audio.playMissionPassed();
    this.missionRewardBanner = {
      title: 'FULL OF CORRUPT',
      respectText: 'RESPECT +',
      cashBonus: 12000,
    };
    this.missionRewardTimer = 6.5;
    this.showToast('Mission Passed! Zach & Miggy made it home & Marc got home! +$12,000');
    this.emitHud();
  }

  private updateFullCorruptMission(dt: number): void {
    if (this.multiplayerMode) {
      if (this.fullCorruptMarkerGroup) this.fullCorruptMarkerGroup.visible = false;
      return;
    }
    const blockingMission =
      this.industrialTourPhase === 'cutscene' ||
      this.industrialTourPhase === 'tour' ||
      this.industrialTourPhase === 'finish' ||
      this.corruptionPhase === 'cutscene' ||
      this.corruptionPhase === 'ambush_fight' ||
      this.corruptionPhase === 'driveby_hunt' ||
      this.corruptionPhase === 'done_marker' ||
      this.isCorruptionWorseActive();

    if (this.fullCorruptMarkerGroup) {
      this.fullCorruptMarkerGroup.visible =
        this.fullCorruptPhase === 'available' && !blockingMission;
      if (this.fullCorruptMarkerGroup.visible) {
        this.fullCorruptMarkerRing.rotation.z = this.elapsed * 1.4;
        const pulse = 1 + Math.sin(this.elapsed * 3.5) * 0.08;
        this.fullCorruptMarkerRing.scale.set(pulse, pulse, 1);
        if (
          !this.wasted &&
          !this.playerAircraft &&
          Math.hypot(
            this.playerPos.x - FULL_CORRUPT_MISSION_POS.x,
            this.playerPos.z - FULL_CORRUPT_MISSION_POS.z,
          ) < 4.5
        ) {
          this.startFullCorruptCutscene();
          return;
        }
      }
    }

    if (this.rooftopBeaconGroup && !this.isCorruptionWorseActive()) {
      this.rooftopBeaconGroup.visible =
        this.fullCorruptPhase === 'go_to_roof' ||
        this.fullCorruptPhase === 'elevator_prompt';
      if (this.rooftopBeaconGroup.visible) {
        if (this.fullCorruptPhase === 'elevator_prompt') {
          this.rooftopBeaconGroup.position.set(84.3, 22.14, -20.5);
        } else if (this.playerPos.y < 15) {
          this.rooftopBeaconGroup.position.set(92.7, 0.14, 30.0);
        } else {
          this.rooftopBeaconGroup.position.set(87.2, 22.14, 30.0);
        }
        this.rooftopBeaconRing.rotation.z = this.elapsed * 1.6;
        const pulse = 1 + Math.sin(this.elapsed * 4.0) * 0.1;
        this.rooftopBeaconRing.scale.set(pulse, pulse, 1);
      }
    }

    if (this.fullCorruptPhase === 'building_fight') {
      this.updateFullCorruptBuildingFight(dt);
    } else if (this.fullCorruptPhase === 'go_to_roof') {
      if (
        !this.wasted &&
        this.playerPos.y >= 20.0 &&
        this.playerPos.x >= 81.8 &&
        Math.abs(this.playerPos.z - 30.0) <= 13.0
      ) {
        this.triggerFullCorruptRoofDialogue();
      }
    } else if (this.fullCorruptPhase === 'heli_fight') {
      this.updateFullCorruptHeliFight(dt);
    } else if (this.fullCorruptPhase === 'heli_boss') {
      this.updateFullCorruptHeliBoss(dt);
    } else if (this.fullCorruptPhase === 'helipad_clear') {
      this.updateFullCorruptHelipadClear(dt);
    } else if (this.fullCorruptPhase === 'elevator_prompt') {
      this.updateFullCorruptCrewFollow(dt);
    }
  }

  private cleanupFullCorruptEntities(): void {
    this.hideCorruptionCrewWeapons();
    this.clearCorruptedAttackers();
    if (this.fcPhoneMarc) {
      this.fcPhoneMarc.parent?.remove(this.fcPhoneMarc);
      this.fcPhoneMarc = null;
    }
    if (this.fcPhoneMiggy) {
      this.fcPhoneMiggy.parent?.remove(this.fcPhoneMiggy);
      this.fcPhoneMiggy = null;
    }
    this.characterRigs.marc.head.rotation.x = 0;
    this.characterRigs.miggy.head.rotation.x = 0;

    for (const cid of CHARACTER_ORDER) {
      const rig = this.characterRigs[cid];
      if (rig.root.parent && rig.root.parent !== this.scene) {
        rig.root.parent.remove(rig.root);
        this.scene.add(rig.root);
      }
      this.protagonistStates[cid].vehicle = null;
      this.protagonistStates[cid].aircraft = null;
    }
    if (this.fcKirsRig) {
      this.fcKirsRig.root.parent?.remove(this.fcKirsRig.root);
      this.fcKirsRig.dispose();
      this.fcKirsRig = null;
    }
    if (this.fcMackenzieRig) {
      this.fcMackenzieRig.root.parent?.remove(this.fcMackenzieRig.root);
      this.fcMackenzieRig.dispose();
      this.fcMackenzieRig = null;
    }
    for (const r of this.fcEnemyHeliPassengers) {
      r.root.parent?.remove(r.root);
      r.dispose();
    }
    this.fcEnemyHeliPassengers = [];
    if (this.fcEnemyHeli) {
      this.scene.remove(this.fcEnemyHeli.root);
      this.fcEnemyHeli.dispose();
      this.fcEnemyHeli = null;
    }
    if (this.fcElevatorCabin) {
      this.scene.remove(this.fcElevatorCabin);
      this.fcElevatorCabin = null;
    }
    for (const d of this.fcElevatorDisposables) d.dispose();
    this.fcElevatorDisposables = [];

    if (this.fcTaxiDriverRig) {
      this.fcTaxiDriverRig.root.parent?.remove(this.fcTaxiDriverRig.root);
      this.fcTaxiDriverRig.dispose();
      this.fcTaxiDriverRig = null;
    }
    if (this.fcCrewCar) {
      this.scene.remove(this.fcCrewCar.root);
      this.fcCrewCar.dispose();
      this.fcCrewCar = null;
    }
    if (this.fcTaxiCar) {
      this.scene.remove(this.fcTaxiCar.root);
      this.fcTaxiCar.dispose();
      this.fcTaxiCar = null;
    }
    if (!this.isCorruptionWorseActive()) {
      if (this.armyHeli) {
        this.scene.remove(this.armyHeli.root);
        this.armyHeli.dispose();
        this.armyHeli = null;
      }
      if (this.rooftopBeaconGroup) {
        this.rooftopBeaconGroup.visible = false;
      }
    }
  }

  private cleanupFullCorruptOnWasted(): void {
    if (!this.isFullCorruptActive()) return;
    this.cleanupFullCorruptEntities();
    this.playerRig.setFirstPersonHidden(false);
    this.introFadeOpacity = 0;
    this.fullCorruptPhase = 'available';
    this.setNonEnemyNpcsSuppressed(false);
    this.fcGroundSpawned = 0;
    this.fcGroundKills = 0;
    this.fcAirSpawned = 0;
    this.fcAirKills = 0;
    this.fcHelipadSpawned = 0;
    this.fcHelipadKills = 0;
  }

  private isPlayerInInterior(): boolean {
    const zones = this.world.query.interiors;
    for (let i = 0; i < zones.length; i++) {
      const z = zones[i];
      if (
        this.playerPos.x >= z.minX &&
        this.playerPos.x <= z.maxX &&
        this.playerPos.z >= z.minZ &&
        this.playerPos.z <= z.maxZ
      ) {
        return true;
      }
    }
    return false;
  }

  public interactLemonadeStand(): void {
    if (
      this.introActive ||
      this.industrialTourPhase === 'cutscene' ||
      this.corruptionPhase === 'cutscene' ||
      this.wasted ||
      this.playerVehicle ||
      this.playerAircraft ||
      this.vehicleTransition ||
      !this.nearLemonadeStand
    ) {
      return;
    }
    this.audio.unlock();
    if (this.kirsDialoguePhase !== 'idle') return;

    if (this.cash < 5) {
      this.showToast('Need $5 to buy a lemonade!');
      this.emitHud();
      return;
    }

    this.playerYaw = Math.atan2(
      this.kirsPos.x - this.playerPos.x,
      this.kirsPos.z - this.playerPos.z,
    );
    this.playerRig.root.rotation.set(0, this.playerYaw, 0);

    if (!this.kirsMetBefore) {
      this.kirsDialoguePhase = 'beat1';
      this.kirsDialogueTimer = 0;
      this.kirsDialogueBeatAt = 0;
      this.speakProtagonist(
        this.activeCharacter,
        'Hi, who are you? I just wanted to buy lemonades.',
        true,
        3.2,
        'calm',
      );
      this.emitHud();
      return;
    }

    this.completeLemonadePurchase(false);
    this.emitHud();
  }

  private completeLemonadePurchase(firstTime: boolean): void {
    if (this.cash < 5) {
      this.showToast('Need $5 for lemonade!');
      return;
    }
    this.cash -= 5;
    this.health = Math.min(this.maxHealth, this.health + 25);
    this.stamina = Math.min(100, this.stamina + 35);
    this.audio.playDrinkLemonade();
    if (firstTime) {
      this.kirsMetBefore = true;
      this.showToast("Bought Kirs's Lemonade (-$5) · +25 HP & +35 Stamina");
    } else {
      this.speakLine(
        -404,
        'Kirs',
        'One fresh ice-cold lemonade coming right up!',
        'calm',
        this.kirsPos.x,
        this.kirsPos.y + 2.08,
        this.kirsPos.z,
        2.4,
        true,
        true,
        'female',
      );
      this.kirsTalkUntil = Math.max(this.kirsTalkUntil, this.elapsed + 2.4);
      this.showToast('Bought Lemonade (-$5) · +25 HP & +35 Stamina');
    }
  }

  public interactKirsScooterMission(): void {
    if (
      this.introActive ||
      this.industrialTourPhase === 'cutscene' ||
      this.corruptionPhase === 'cutscene' ||
      this.wasted ||
      this.playerAircraft
    ) {
      return;
    }
    this.audio.unlock();
    const stand = this.world.query.lemonadeStand;
    if (!stand) return;

    if (this.kirsScooterMissionPhase === 'active') {
      if (this.kirsLemonadesSold > 0) {
        const soldCount = this.kirsLemonadesSold;
        this.cash += 100;
        this.respect += 75;
        this.kirsScooterMissionPhase = 'completed';
        this.kirsScooterAutoAsked = true;
        this.kirsLemonadesSold = 0;
        for (const p of this.pedestrians) {
          if (p.lemonadeState === 'attracted') {
            p.lemonadeState = 'none';
            p.lemonadeTimer = 0;
          }
        }
        this.audio.playMissionPassed();
        this.missionRewardBanner = {
          title: "KIRSNEY'S LEMONADE RUN",
          respectText: 'RESPECT +',
          cashBonus: 100,
        };
        this.missionRewardTimer = 6.0;
        this.speakLine(
          -404,
          'Kirsney',
          `Woohoo! You sold ${soldCount} lemonade${soldCount === 1 ? '' : 's'}! Here's your $100, thank you so much!`,
          'calm',
          this.kirsPos.x,
          this.kirsPos.y + 2.08,
          this.kirsPos.z,
          4.2,
          true,
          true,
          'female',
        );
        this.kirsTalkUntil = Math.max(this.kirsTalkUntil, this.elapsed + 4.2);
        this.showToast(`Side Mission Complete! +$100 & Respect + (${soldCount} lemonades sold)`);
        this.emitHud();
        return;
      }

      this.speakLine(
        -404,
        'Kirsney',
        'Hop on my yellow scooter right beside the stand and ride around town — people will see the lemonade box and buy some, then come back anytime!',
        'calm',
        this.kirsPos.x,
        this.kirsPos.y + 2.08,
        this.kirsPos.z,
        5.0,
        true,
        true,
        'female',
      );
      this.kirsTalkUntil = Math.max(this.kirsTalkUntil, this.elapsed + 5.0);
      this.showToast("Ride Kirsney's yellow scooter around town to sell lemonades!");
      this.emitHud();
      return;
    }

    // Start (or replay) Kirsney's Lemonade Scooter side mission
    this.kirsScooterAutoAsked = true;
    this.kirsScooterMissionPhase = 'active';
    this.clearActiveRobbers();
    this.kirsLemonadesSold = 0;
    if (!this.kirsScooter || this.kirsScooter.waterlogged) {
      this.kirsScooter = this.spawnVehicle(
        'scooter',
        0xfacc15,
        141.2,
        110.6,
        -Math.PI * 0.38,
        'parked',
      );
      this.ownedVehicleIds.add(this.kirsScooter.id);
    }
    this.speakLine(
      -404,
      'Kirsney',
      "Hey, I need help, can you take my scooter and sell lemonades so people will get attracted and they will buy it and I'll get so much money? There is no timer just sell lemonades, come back anytime and I will also give you $100, it's easy, ride my scooter and people will see it sometimes they'll get attracted and buy it.",
      'calm',
      this.kirsPos.x,
      this.kirsPos.y + 2.08,
      this.kirsPos.z,
      9.2,
      true,
      true,
      'female',
    );
    this.kirsTalkUntil = Math.max(this.kirsTalkUntil, this.elapsed + 9.2);
    this.showToast("Side Mission Active: Ride Kirsney's Scooter & sell lemonades (No timer · $100 reward)");
    this.emitHud();
  }

  private updateKirsScooterSales(dt: number): void {
    const sc = this.kirsScooter;
    if (
      !sc ||
      sc.waterlogged ||
      this.kirsScooterMissionPhase !== 'active' ||
      this.playerVehicle !== sc
    ) {
      return;
    }
    if (sc.getSpeed() > 18.5) return;

    this.kirsScooterScanTimer -= dt;
    if (this.kirsScooterScanTimer > 0) return;
    this.kirsScooterScanTimer = 0.6;

    let activeAttracted = 0;
    for (let i = 0; i < this.pedestrians.length; i++) {
      if (this.pedestrians[i].lemonadeState === 'attracted') {
        activeAttracted++;
      }
    }
    if (activeAttracted >= 2) return;

    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];
      if (
        !p.alive ||
        p.stationary ||
        p.isPolice ||
        p.isRobber ||
        p.isCorruptedAttacker ||
        p.state !== 'walk' ||
        p.panicTimer > 0 ||
        p.lemonadeState === 'attracted' ||
        (p.lemonadeCooldown ?? 0) > 0
      ) {
        continue;
      }
      const d = Math.hypot(p.pos.x - sc.pos.x, p.pos.z - sc.pos.z);
      if (d < 3.6 || d > 20.5) continue;

      // Sometimes pedestrians notice the lemonade box and get attracted!
      if (Math.random() < 0.45) {
        if (p.convoPartnerId !== null) {
          this.clearPedConversation(p.id);
        }
        p.lemonadeState = 'attracted';
        p.lemonadeTimer = 11.0;
        p.talkPauseTimer = 0;
        p.isActivelySpeakingUntil = this.elapsed + 2.4;
        const lines = [
          'Ooh, lemonade! Hold up!',
          'Hey! Ice-cold lemonade on that scooter!',
          'Wait up! Can I buy a lemonade?',
          'Whoa, lemonade delivery! Let me get one!',
        ];
        const line = lines[Math.floor(Math.random() * lines.length)];
        const buyerName = getNpcSpeakerName(p.id, false, p.gender);
        this.speakLine(
          p.id,
          buyerName,
          line,
          'calm',
          p.pos.x,
          p.pos.y + 2.08,
          p.pos.z,
          2.6,
          true,
          true,
          p.gender,
        );
        activeAttracted++;
        if (activeAttracted >= 2) break;
      } else {
        // Brief cooldown so we don't roll every frame on the same passerby
        p.lemonadeCooldown = 4.5;
      }
    }
  }

  private updateKirsLemonadeStand(dt: number): void {
    const stand = this.world.query.lemonadeStand;
    if (this.isCorruptionWorseActive() || this.isFullCorruptCombatActive()) {
      if (this.kirsRig) {
        this.kirsRig.root.visible = false;
      }
      this.nearLemonadeStand = false;
      this.canInteractKirsMission = false;
      this.kirsDialoguePhase = 'idle';
      return;
    }
    if (this.kirsRig) {
      this.kirsRig.root.visible = true;
    }
    this.nearLemonadeStand = Boolean(
      stand &&
        !this.playerVehicle &&
        !this.playerAircraft &&
        !this.vehicleTransition &&
        this.playerLocomotion !== 'ragdoll' &&
        !this.wasted &&
        Math.hypot(this.playerPos.x - stand.x, this.playerPos.z - stand.z) < 2.9,
    );

    const distToStand = stand
      ? Math.hypot(this.playerPos.x - stand.x, this.playerPos.z - stand.z)
      : Infinity;
    this.canInteractKirsMission = Boolean(
      stand &&
        !this.introActive &&
        this.industrialTourPhase !== 'cutscene' &&
        this.corruptionPhase !== 'cutscene' &&
        !this.wasted &&
        !this.playerAircraft &&
        !this.vehicleTransition &&
        this.playerLocomotion !== 'ragdoll' &&
        (!this.playerVehicle || this.playerVehicle === this.kirsScooter) &&
        distToStand < (this.playerVehicle === this.kirsScooter ? 5.2 : 3.2),
    );

    // Auto-pitch Kirsney's Scooter Side Mission on first arrival or boarding her scooter
    if (
      !this.introActive &&
      this.industrialTourPhase !== 'cutscene' &&
      this.corruptionPhase !== 'cutscene' &&
      !this.wasted &&
      this.kirsScooterMissionPhase === 'available' &&
      !this.kirsScooterAutoAsked &&
      this.kirsDialoguePhase === 'idle' &&
      !this.audio.isSpeakingVoice() &&
      (this.nearLemonadeStand || (this.kirsScooter !== null && this.playerVehicle === this.kirsScooter))
    ) {
      this.interactKirsScooterMission();
    }

    this.updateKirsScooterSales(dt);

    if (this.kirsScooterMarkerGroup) {
      const showScooterBeacon =
        this.kirsScooterMissionPhase === 'active' &&
        this.kirsScooter !== null &&
        !this.kirsScooter.waterlogged &&
        this.playerVehicle !== this.kirsScooter;
      const showReturnBeacon =
        stand !== null &&
        this.kirsScooterMissionPhase === 'active' &&
        this.kirsLemonadesSold > 0 &&
        this.playerVehicle === this.kirsScooter;
      this.kirsScooterMarkerGroup.visible = showScooterBeacon || showReturnBeacon;
      if (this.kirsScooterMarkerGroup.visible) {
        if (showReturnBeacon && stand) {
          this.kirsScooterMarkerGroup.position.set(stand.x, stand.y, stand.z + 0.5);
        } else if (this.kirsScooter) {
          this.kirsScooterMarkerGroup.position.set(
            this.kirsScooter.pos.x,
            this.world.query.getGroundHeight(this.kirsScooter.pos.x, this.kirsScooter.pos.z),
            this.kirsScooter.pos.z,
          );
        }
        if (this.kirsScooterMarkerRing) {
          const s = 1 + Math.sin(this.elapsed * 4.5) * 0.1;
          this.kirsScooterMarkerRing.scale.set(s, 1, s);
        }
      }
    }

    if (this.kirsRig && stand) {
      const d = Math.hypot(this.playerPos.x - this.kirsPos.x, this.playerPos.z - this.kirsPos.z);
      const targetYaw =
        d < 6.5
          ? THREE.MathUtils.clamp(
              Math.atan2(this.playerPos.x - this.kirsPos.x, this.playerPos.z - this.kirsPos.z),
              -0.85,
              0.85,
            )
          : stand.vendorYaw;
      this.kirsYaw = dampAngle(this.kirsYaw, targetYaw, 6, dt);
      this.kirsRig.root.position.copy(this.kirsPos);
      this.kirsRig.root.rotation.set(0, this.kirsYaw, 0);
      this.kirsRig.setTalkEmotion('calm');
      const talking = this.kirsTalkUntil > this.elapsed;
      this.kirsRig.updateAnimation(
        'idle',
        dt,
        0,
        this.elapsed + 0.7,
        0,
        this.kirsPos.y,
        talking,
      );
    }

    if (this.kirsDialoguePhase === 'idle') return;
    if (
      this.wasted ||
      this.playerVehicle ||
      this.playerAircraft ||
      !stand ||
      Math.hypot(this.playerPos.x - stand.x, this.playerPos.z - stand.z) > 9.5
    ) {
      this.kirsDialoguePhase = 'idle';
      return;
    }

    this.kirsDialogueTimer += dt;
    const sinceBeat = this.kirsDialogueTimer - this.kirsDialogueBeatAt;

    if (
      this.kirsDialoguePhase === 'beat1' &&
      sinceBeat >= 1.5 &&
      (!this.audio.isSpeakingVoice() || sinceBeat >= 4.4)
    ) {
      this.kirsDialoguePhase = 'beat2';
      this.kirsDialogueBeatAt = this.kirsDialogueTimer;
      this.speakLine(
        -404,
        'Kirs',
        "Hi, I'm Kirs! Do you want to drink lemonade? It costs $5!",
        'calm',
        this.kirsPos.x,
        this.kirsPos.y + 2.08,
        this.kirsPos.z,
        3.6,
        true,
        true,
        'female',
      );
      this.kirsTalkUntil = Math.max(this.kirsTalkUntil, this.elapsed + 3.6);
      this.emitHud();
    } else if (
      this.kirsDialoguePhase === 'beat2' &&
      sinceBeat >= 1.6 &&
      (!this.audio.isSpeakingVoice() || sinceBeat >= 4.8)
    ) {
      this.kirsDialoguePhase = 'idle';
      const replyText =
        this.activeCharacter === 'marc'
          ? 'Oh, you were my classmate before! Anyway, I want one.'
          : "Oh, you were Marc's classmate before! Anyway, I want one.";
      this.speakProtagonist(this.activeCharacter, replyText, true, 3.4, 'calm');
      this.completeLemonadePurchase(true);
      this.emitHud();
    }
  }

  public beginMultiplayer(
    config: MultiplayerConnectResult & {
      playerName: string;
    },
  ): void {
    if (this.disposed) {
      config.client.disconnect();
      return;
    }
    this.cleanupMultiplayer();
    this.menuHolding = false;
    this.multiplayerMode = true;
    this.mpClient = config.client;
    this.mpPlayerId = config.playerId;
    this.mpServerCode = config.server.code;
    this.mpServerName = config.server.name;
    this.mpPlayerName = config.playerName.trim() || 'Player';
    this.mpConnected = config.client.isConnected();
    this.mpLastAutosaveAt = null;
    this.mpAutosaveTimer = 0;
    this.mpBigMoneyAnnounced = false;
    this.mpChatMessages = [
      {
        id: `sys-${Date.now()}`,
        senderName: 'Room',
        text: config.isHost
          ? `Hosting ${config.server.name} · Share 4-letter Room Code: ${config.server.code}`
          : `Joined ${config.server.name} (Room Code: ${config.server.code}) via WebRTC`,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        isSystem: true,
      },
    ];

    // Multiplayer has no main story missions — only Free Roam & Side Missions
    this.finishIntroCutscene();
    this.clearCorruptedAttackers();
    this.cleanupCorruptionWorseEntities();
    this.cleanupFullCorruptEntities();
    this.industrialTourPhase = 'completed';
    this.corruptionPhase = 'completed';
    this.corruptionWorsePhase = 'completed';
    this.fullCorruptPhase = 'completed';
    this.skylineCrewStaged = false;
    this.kirsScooterMissionPhase = 'available';
    this.kirsLemonadesSold = 0;

    // Reset starting wallet for the target room until that room provides a room-scoped autosave
    this.cash = 500;
    this.respect = 0;
    this.mpLastSavedCash = 500;
    this.mpLastSavedRespect = 0;
    this.equippedWeapon = 'fists';
    this.weaponAttachment.setEquipped('fists');
    this.weaponAttachment.root.visible = false;
    for (const wId of WEAPON_ORDER) {
      const s = WEAPON_SPECS[wId];
      this.weaponAmmo[wId] = { clip: s.clipSize, reserve: s.startReserve };
    }
    this.switchActiveCharacterSilent('marc');
    this.health = this.maxHealth;
    this.stamina = 100;

    if (config.restoredSave) {
      this.applyMultiplayerServerSave(config.restoredSave);
      this.showToast(
        `Room ${config.server.code} · Restored $${this.cash.toLocaleString()} room autosave`,
      );
      this.pushMultiplayerChat({
        id: `sys-restore-${Date.now()}`,
        senderName: 'Room',
        text: `Restored your room autosave ($${this.cash.toLocaleString()}) in ${config.server.code}.`,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        isSystem: true,
      });
    } else {
      this.showToast(
        config.isHost
          ? `Hosting Room ${config.server.code} · Share code with friends!`
          : `Joined Room ${config.server.code} · Play Side Missions to earn big money!`,
      );
    }

    for (const p of config.players) {
      if (p.id !== this.mpPlayerId) {
        this.upsertRemotePlayer(p);
      }
    }

    this.mpClient.attachCallbacks({
      onPlayerJoin: (player) => {
        if (player.id === this.mpPlayerId) return;
        const isNew = !this.remotePlayers.has(player.id);
        this.upsertRemotePlayer(player);
        if (isNew) {
          this.pushMultiplayerChat({
            id: `sys-pjoin-${Date.now()}-${player.id}`,
            senderName: 'Room',
            text: `${player.name} joined the room.`,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            isSystem: true,
          });
        }
        this.emitHud();
      },
      onPlayerState: (player) => {
        if (player.id === this.mpPlayerId) return;
        this.upsertRemotePlayer(player);
      },
      onPlayerLeave: (id) => {
        const existing = this.remotePlayers.get(id);
        if (existing) {
          this.pushMultiplayerChat({
            id: `sys-pleave-${Date.now()}-${id}`,
            senderName: 'Room',
            text: `${existing.snapshot.name} left the room.`,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            isSystem: true,
          });
        }
        this.removeRemotePlayer(id);
        this.emitHud();
      },
      onPlayerShoot: ({ id, origin, dir, weapon }) => {
        if (id === this.mpPlayerId) return;
        const rp = this.remotePlayers.get(id);
        const start = new THREE.Vector3(origin[0], origin[1], origin[2]);
        const end = start
          .clone()
          .add(new THREE.Vector3(dir[0], dir[1], dir[2]).multiplyScalar(42));
        this.tracers.spawn(start, end, 0x38bdf8);
        if (rp) {
          rp.rig.triggerRecoil(0.2);
          const dist = start.distanceTo(this.playerPos);
          if (dist < 65 && weapon !== 'fists' && weapon !== 'bat') {
            const g = weapon === 'minigun' ? 'rifle' : (weapon as 'pistol' | 'smg' | 'shotgun' | 'rifle');
            this.audio.playGunshot(g, Math.max(0.15, 1 - dist / 65), false);
          }
        }
      },
      onChat: (msg) => {
        this.pushMultiplayerChat(msg);
        this.emitHud();
      },
      onAutosaveAck: ({ code, cash, updatedAt }) => {
        this.mpLastAutosaveAt = updatedAt;
        if (cash >= 2000 && !this.mpBigMoneyAnnounced) {
          this.mpBigMoneyAnnounced = true;
          this.showToast(
            `Big money ($${cash.toLocaleString()}) autosaved for room ${code} only!`,
          );
        }
        this.emitHud();
      },
      onStatusChange: (connected, errorMessage) => {
        this.mpConnected = connected;
        if (errorMessage) {
          this.showToast(errorMessage);
        }
        this.emitHud();
      },
    });

    this.audio.unlock();
    this.timer.update();
    this.emitHud();
    this.startLoop();
  }

  private applyMultiplayerServerSave(save: MultiplayerServerSave): void {
    this.cash = typeof save.cash === 'number' ? save.cash : 500;
    this.respect = typeof save.respect === 'number' ? save.respect : 0;
    this.mpLastSavedCash = this.cash;
    this.mpLastSavedRespect = this.respect;
    this.mpLastAutosaveAt = save.updatedAt;
    if (this.cash >= 2000) {
      this.mpBigMoneyAnnounced = true;
    }

    if (save.fitness) {
      for (const id of CHARACTER_ORDER) {
        if (typeof save.fitness[id] === 'number') {
          this.characterFitness[id] = THREE.MathUtils.clamp(save.fitness[id], 0, 100);
          this.characterRigs[id].setFitnessLevel(this.characterFitness[id]);
        }
      }
    }
    if (save.weaponAmmo) {
      for (const wId of WEAPON_ORDER) {
        const entry = save.weaponAmmo[wId];
        if (entry && typeof entry.clip === 'number' && typeof entry.reserve === 'number') {
          this.weaponAmmo[wId] = { clip: entry.clip, reserve: entry.reserve };
        }
      }
    }

    const targetChar: CharacterId = CHARACTER_ORDER.includes(save.character)
      ? save.character
      : 'marc';
    this.switchActiveCharacterSilent(targetChar);
    const w = this.world.query;
    const sx = THREE.MathUtils.clamp(save.x ?? -42, w.worldMinX + 6, w.worldMaxX - 6);
    const sz = THREE.MathUtils.clamp(save.z ?? 26, w.worldMinZ + 6, w.worldMaxZ - 6);
    const sy = Math.max(save.y ?? 0, w.getGroundHeight(sx, sz));
    this.playerPos.set(sx, sy, sz);
    this.playerYaw = save.yaw ?? Math.PI * 0.5;
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.set(0, this.playerYaw, 0);

    const weaponId = WEAPON_ORDER.includes(save.equippedWeapon) ? save.equippedWeapon : 'fists';
    this.equippedWeapon = weaponId;
    this.weaponAttachment.setEquipped(weaponId);
    this.weaponAttachment.root.visible = weaponId !== 'fists';
    this.snapCameraToPlayer();
  }

  public sendMultiplayerChat(text: string): void {
    if (!this.multiplayerMode || !this.mpClient) return;
    this.mpClient.sendChat(text);
  }

  public leaveMultiplayerToMenu(): void {
    if (this.multiplayerMode) {
      this.sendMultiplayerAutosave();
    }
    this.cleanupMultiplayer();
    this.multiplayerMode = false;
    this.menuHolding = true;
    this.emitHud();
  }

  private pushMultiplayerChat(msg: MultiplayerChatMessage): void {
    this.mpChatMessages = [...this.mpChatMessages.slice(-24), msg];
  }

  private upsertRemotePlayer(snap: RemotePlayerSnapshot): void {
    let entry = this.remotePlayers.get(snap.id);
    if (!entry) {
      const appearance = {
        ...CHARACTER_SPECS[snap.character].appearance,
        ...(snap.shirtColor !== undefined ? { shirtColor: snap.shirtColor } : {}),
        ...(snap.pantsColor !== undefined ? { pantsColor: snap.pantsColor } : {}),
        ...(snap.shoeColor !== undefined ? { shoeColor: snap.shoeColor } : {}),
        ...(snap.shirtBrand !== undefined ? { shirtBrand: snap.shirtBrand } : {}),
      };
      const rig = new HumanoidRig(appearance, this.textures.contactShadow, this.shouldCastShadows());
      const weaponRig = new WeaponRigAttachment();
      rig.weaponMount.add(weaponRig.root);
      weaponRig.setEquipped(snap.weapon);
      weaponRig.root.visible = snap.weapon !== 'fists';
      rig.root.position.set(snap.x, snap.y, snap.z);
      rig.root.rotation.set(0, snap.yaw, 0);
      this.scene.add(rig.root);
      entry = {
        snapshot: snap,
        rig,
        weaponRig,
        car: null,
        smoothPos: new THREE.Vector3(snap.x, snap.y, snap.z),
        smoothYaw: snap.yaw,
      };
      this.remotePlayers.set(snap.id, entry);
    } else {
      const prev = entry.snapshot;
      entry.snapshot = snap;
      entry.weaponRig.setEquipped(snap.weapon);
      entry.weaponRig.root.visible = !snap.inVehicle && snap.weapon !== 'fists';
      if (
        prev.shirtBrand !== snap.shirtBrand ||
        prev.shirtColor !== snap.shirtColor ||
        prev.pantsColor !== snap.pantsColor ||
        prev.shoeColor !== snap.shoeColor
      ) {
        const def = CHARACTER_SPECS[snap.character].appearance;
        entry.rig.setClothingStyle({
          shirtColor: snap.shirtColor ?? def.shirtColor,
          pantsColor: snap.pantsColor ?? def.pantsColor,
          shoeColor: snap.shoeColor ?? def.shoeColor,
          shirtBrand: snap.shirtBrand ?? 'none',
        });
      }
    }
  }

  private removeRemotePlayer(id: string): void {
    const entry = this.remotePlayers.get(id);
    if (!entry) return;
    if (entry.car) {
      this.scene.remove(entry.car.root);
      entry.car.dispose();
      entry.car = null;
    }
    entry.rig.root.parent?.remove(entry.rig.root);
    entry.weaponRig.dispose();
    entry.rig.dispose();
    this.remotePlayers.delete(id);
  }

  private sendMultiplayerAutosave(): void {
    if (!this.multiplayerMode || !this.mpClient || !this.mpConnected) return;
    // Autosaves automatically to the current server only when you earn/hold big money ($2,000+)
    // or have progress already saved on this server — never leaks to other servers!
    if (this.cash < 2000 && !this.mpLastAutosaveAt) {
      return;
    }
    this.mpLastSavedCash = this.cash;
    this.mpLastSavedRespect = this.respect;
    this.mpClient.sendAutosave({
      cash: this.cash,
      respect: this.respect,
      equippedWeapon: this.equippedWeapon,
      weaponAmmo: { ...this.weaponAmmo },
      character: this.activeCharacter,
      fitness: { ...this.characterFitness },
      x: this.playerPos.x,
      y: this.playerPos.y,
      z: this.playerPos.z,
      yaw: this.playerYaw,
    });
  }

  private updateMultiplayer(dt: number): void {
    if (!this.mpClient) return;
    const activeCloth = this.characterClothes[this.activeCharacter];
    this.mpClient.sendState({
      character: this.activeCharacter,
      x: Number(this.playerPos.x.toFixed(2)),
      y: Number(this.playerPos.y.toFixed(2)),
      z: Number(this.playerPos.z.toFixed(2)),
      yaw: Number((this.playerVehicle ? this.playerVehicle.yaw : this.playerYaw).toFixed(3)),
      locomotion: this.playerLocomotion,
      speed: Number(
        (this.playerVehicle ? this.playerVehicle.vel.length() : this.playerVel.length()).toFixed(
          2,
        ),
      ),
      weapon: this.equippedWeapon,
      crouched: this.crouched,
      inVehicle: Boolean(this.playerVehicle),
      vehicleType: this.playerVehicle ? this.playerVehicle.spec.type : 'sedan',
      vehicleColor: this.playerVehicle ? this.playerVehicle.paintColor : 0x38bdf8,
      vehicleYaw: Number((this.playerVehicle ? this.playerVehicle.yaw : this.playerYaw).toFixed(3)),
      health: Math.round(this.health),
      talking: this.elapsed < (this.protagonistTalkUntil[this.activeCharacter] ?? 0),
      cash: this.cash,
      respect: this.respect,
      shirtBrand: activeCloth.shirtBrand,
      shirtColor: activeCloth.shirtColor,
      pantsColor: activeCloth.pantsColor,
      shoeColor: activeCloth.shoeColor,
    });

    this.mpAutosaveTimer += dt;
    const cashGrownToBigMoney = this.cash >= 2000 && this.cash !== this.mpLastSavedCash;
    if (cashGrownToBigMoney || this.mpAutosaveTimer >= 6.0) {
      this.mpAutosaveTimer = 0;
      this.sendMultiplayerAutosave();
    }

    // Interpolate and animate all remote players in the room
    const lerpAlpha = 1 - Math.exp(-12 * dt);
    for (const rp of this.remotePlayers.values()) {
      const s = rp.snapshot;
      rp.smoothPos.x = THREE.MathUtils.lerp(rp.smoothPos.x, s.x, lerpAlpha);
      rp.smoothPos.y = THREE.MathUtils.lerp(rp.smoothPos.y, s.y, lerpAlpha);
      rp.smoothPos.z = THREE.MathUtils.lerp(rp.smoothPos.z, s.z, lerpAlpha);
      rp.smoothYaw = dampAngle(rp.smoothYaw, s.yaw, 12, dt);

      if (s.inVehicle) {
        if (!rp.car) {
          rp.car = new Vehicle(
            this.nextVehicleId++,
            s.vehicleType || 'sedan',
            s.vehicleColor || 0x38bdf8,
            this.textures.contactShadow,
            this.isSoftwareGl,
            this.isLowShaderMode(),
            this.shouldCastShadows(),
          );
          this.scene.add(rp.car.root);
          rp.rig.root.parent?.remove(rp.rig.root);
          rp.car.driverSeat.add(rp.rig.root);
          rp.rig.root.position.set(0, -0.32, 0);
          rp.rig.root.rotation.set(0, 0, 0);
        }
        rp.car.pos.copy(rp.smoothPos);
        rp.car.yaw = dampAngle(rp.car.yaw, s.vehicleYaw, 12, dt);
        rp.car.syncCutsceneDrive(s.speed * dt, dt);
        rp.rig.updateAnimation('drive', dt, 0, this.elapsed, 0, 0, s.talking);
      } else {
        if (rp.car) {
          rp.rig.root.parent?.remove(rp.rig.root);
          this.scene.add(rp.rig.root);
          this.scene.remove(rp.car.root);
          rp.car.dispose();
          rp.car = null;
        }
        rp.rig.root.position.copy(rp.smoothPos);
        rp.rig.root.rotation.set(0, rp.smoothYaw, 0);
        const loco = (s.locomotion || 'idle') as LocomotionState;
        rp.rig.updateAnimation(loco, dt, s.speed, this.elapsed, 0, rp.smoothPos.y, s.talking);
      }
      rp.weaponRig.update(dt);
    }
  }

  private updateMultiplayerSideMissions(dt: number): void {
    const w = this.world.query;
    const hideAllMarkers = Boolean(this.mpSideMissionId);
    for (const m of this.mpSideMarkers) {
      m.group.visible = !hideAllMarkers;
      if (m.group.visible) {
        m.ring.rotation.z = this.elapsed * 1.6;
        const pulse = 1 + Math.sin(this.elapsed * 4.0) * 0.1;
        m.ring.scale.set(pulse, pulse, 1);

        if (!this.wasted && !this.playerAircraft && Math.hypot(this.playerPos.x - m.x, this.playerPos.z - m.z) < 4.5) {
          this.startMultiplayerSideMission(m.id);
          return;
        }
      }
    }

    if (!this.mpSideMissionId) {
      if (this.mpSideObjectiveGroup) this.mpSideObjectiveGroup.visible = false;
      return;
    }

    if (this.mpSideMissionId === 'vip_taxi') {
      if (this.mpSideObjectiveGroup && this.mpSideObjectiveRing) {
        this.mpSideObjectiveGroup.visible = true;
        const tx = this.mpSideMissionStep === 0 ? this.mpSideVipPos.x : 235;
        const tz = this.mpSideMissionStep === 0 ? this.mpSideVipPos.z : 92;
        this.mpSideObjectiveGroup.position.set(tx, w.getGroundHeight(tx, tz), tz);
        const p = 1 + Math.sin(this.elapsed * 4.4) * 0.1;
        this.mpSideObjectiveRing.scale.set(p, p, 1);
      }
      if (this.mpSideMissionStep === 0) {
        if (this.mpSideVipRig) {
          this.mpSideVipRig.updateAnimation('idle', dt, 0, this.elapsed, 0, this.mpSideVipPos.y, false);
        }
        const dist = Math.hypot(
          this.playerPos.x - this.mpSideVipPos.x,
          this.playerPos.z - this.mpSideVipPos.z,
        );
        if (dist < 6.5 && this.playerVehicle) {
          this.mpSideMissionStep = 1;
          this.mpSideVipInCar = true;
          if (this.mpSideVipRig) {
            this.mpSideVipRig.root.parent?.remove(this.mpSideVipRig.root);
            this.playerVehicle.passengerSeat.add(this.mpSideVipRig.root);
            this.mpSideVipRig.root.position.set(0, -0.32, 0);
            this.mpSideVipRig.root.rotation.set(0, 0, 0);
          }
          this.audio.playCheckpointChime(true);
          this.showToast('VIP boarded! Drive to San Palma Airport drop-off (+$2,500)!');
          this.emitHud();
        }
      } else {
        if (this.mpSideVipRig && this.playerVehicle && this.mpSideVipInCar) {
          this.mpSideVipRig.updateAnimation('drive', dt, 0, this.elapsed, 0, 0, false);
        }
        if (Math.hypot(this.playerPos.x - 235, this.playerPos.z - 92) < 9.5) {
          this.completeMultiplayerSideMission('VIP Taxi Run', 2500, 40);
        }
      }
    } else if (this.mpSideMissionId === 'harbor_bounty') {
      if (this.mpSideObjectiveGroup) this.mpSideObjectiveGroup.visible = false;
      let aliveCount = 0;
      for (const p of this.pedestrians) {
        if (!p.isCorruptedAttacker || p.corruptionStage !== 'mp_bounty') continue;
        if (p.alive) aliveCount++;
        else if (!p.cwCountedDead) {
          p.cwCountedDead = true;
          this.mpSideBountyKills++;
        }
      }
      if (this.mpSideBountyKills >= 10 || aliveCount === 0) {
        this.completeMultiplayerSideMission('Harbor Gang Bounty', 4500, 60);
      }
    } else if (this.mpSideMissionId === 'stash_run') {
      if (this.mpSideObjectiveGroup && this.mpSideObjectiveRing) {
        this.mpSideObjectiveGroup.visible = true;
        this.mpSideObjectiveGroup.position.set(86, w.getGroundHeight(86, -182), -182);
        const p = 1 + Math.sin(this.elapsed * 4.5) * 0.1;
        this.mpSideObjectiveRing.scale.set(p, p, 1);
      }
      if (Math.hypot(this.playerPos.x - 86, this.playerPos.z + 182) < 7.5) {
        this.completeMultiplayerSideMission('Armored Stash Run', 6500, 80);
      }
    }
  }

  private startMultiplayerSideMission(id: 'vip_taxi' | 'harbor_bounty' | 'stash_run'): void {
    this.clearCorruptedAttackers();
    if (this.mpSideVipRig) {
      this.mpSideVipRig.root.parent?.remove(this.mpSideVipRig.root);
      this.mpSideVipRig.dispose();
      this.mpSideVipRig = null;
    }
    this.mpSideMissionId = id;
    this.mpSideMissionStep = 0;
    this.mpSideBountyKills = 0;
    this.mpSideVipInCar = false;
    this.audio.playCheckpointChime(true);

    if (id === 'vip_taxi') {
      this.mpSideVipPos.set(-18, this.world.query.getGroundHeight(-18, 22), 22);
      this.mpSideVipRig = new HumanoidRig(
        {
          skinColor: 0xe0ac69,
          shirtColor: 0x0f766e,
          pantsColor: 0x0f172a,
          shoeColor: 0x111827,
          hairColor: 0x1e293b,
          gender: 'male',
          hairStyle: 'short',
        },
        this.textures.contactShadow,
        this.shouldCastShadows(),
      );
      this.mpSideVipRig.root.position.copy(this.mpSideVipPos);
      this.scene.add(this.mpSideVipRig.root);
      this.showToast('Side Mission: VIP Taxi Run — Pick up the VIP in any vehicle!');
    } else if (id === 'harbor_bounty') {
      for (let i = 0; i < 10; i++) {
        const ang = (i / 10) * Math.PI * 2;
        const rad = 8 + (i % 3) * 4.5;
        const gx = 152 + Math.cos(ang) * rad;
        const gz = 95 + Math.sin(ang) * rad;
        this.spawnMultiplayerBountyEnemy(gx, gz, i, 'dealer');
      }
      this.showToast('Side Mission: Harbor Gang Bounty — Take down all 10 targets (+$4,500)!');
    } else if (id === 'stash_run') {
      for (let i = 0; i < 4; i++) {
        const gx = 74 + (i % 2) * 14;
        const gz = -168 - Math.floor(i / 2) * 14;
        this.spawnMultiplayerBountyEnemy(gx, gz, i, 'corrupted');
      }
      this.showToast('Side Mission: Armored Stash Run — Race the stash to Uptown Skyline (+$6,500)!');
    }
    this.emitHud();
  }

  private spawnMultiplayerBountyEnemy(
    x: number,
    z: number,
    index: number,
    enemyKind: 'dealer' | 'corrupted',
  ): Pedestrian {
    const yaw = Math.atan2(this.playerPos.x - x, this.playerPos.z - z);
    const id = this.nextCorruptedId++;
    const isDealer = enemyKind === 'dealer';
    const appearance: HumanoidAppearance = isDealer
      ? {
          skinColor: index % 3 === 0 ? 0x8d5524 : index % 2 === 0 ? 0xc68642 : 0xe0ac69,
          shirtColor: index % 4 === 1 ? 0x581c87 : 0x064e3b,
          pantsColor: 0x111827,
          shoeColor: 0x090d16,
          hairColor: 0x171717,
          gender: 'male',
          hairStyle: 'short',
          hasSunglasses: true,
          hasCap: index % 3 !== 0,
          capColor: 0x1e1b4b,
        }
      : {
          skinColor: index % 3 === 0 ? 0xe0ac69 : index % 2 === 0 ? 0xc68642 : 0xf1c27d,
          shirtColor: index % 2 === 0 ? 0x18181b : 0x7f1d1d,
          pantsColor: 0x090d16,
          shoeColor: 0x0f172a,
          hairColor: 0x171717,
          gender: index % 5 === 4 ? 'female' : 'male',
          hairStyle: index % 5 === 4 ? 'ponytail' : 'short',
          hasSunglasses: true,
        };

    const rig = new HumanoidRig(
      appearance,
      this.textures.contactShadow,
      this.shouldCastShadows(),
    );
    const py = this.world.query.getGroundHeight(x, z);
    rig.root.position.set(x, py, z);
    rig.root.rotation.y = yaw;

    const gunId: WeaponId = isDealer ? 'smg' : 'pistol';
    const gunAttach = new WeaponRigAttachment();
    gunAttach.setEquipped(gunId);
    gunAttach.root.visible = true;
    rig.weaponMount.add(gunAttach.root);
    rig.setWeaponPose(WEAPON_SPECS[gunId].holdMode, true, 0, false, 0);

    this.scene.add(rig.root);
    this.scene.add(rig.ragdollGroup);

    const ped: Pedestrian = {
      id,
      rig,
      gender: rig.gender,
      pos: new THREE.Vector3(x, py, z),
      vel: new THREE.Vector3(),
      yaw,
      targetYaw: yaw,
      speed: 2.8,
      state: 'walk',
      panicTimer: 0,
      wanderTimer: 2 + (index % 3),
      getUpTimer: 0,
      alive: true,
      hitCooldown: 0,
      talkCooldown: 99,
      talkPauseTimer: 0,
      convoPartnerId: null,
      isActivelySpeakingUntil: 0,
      stationary: false,
      hp: 60,
      maxHp: 60,
      weaponAttachment: gunAttach,
      equippedGun: gunId,
      fireCooldown: 0.75 + (index % 4) * 0.25,
      isCorruptedAttacker: true,
      corruptionStage: 'mp_bounty',
      enemyKind,
      cwCountedDead: false,
    };
    this.pedestrians.push(ped);
    return ped;
  }

  private completeMultiplayerSideMission(title: string, cashReward: number, respectGain: number): void {
    this.clearCorruptedAttackers();
    if (this.mpSideVipRig) {
      this.mpSideVipRig.root.parent?.remove(this.mpSideVipRig.root);
      this.mpSideVipRig.dispose();
      this.mpSideVipRig = null;
    }
    if (this.mpSideObjectiveGroup) {
      this.mpSideObjectiveGroup.visible = false;
    }
    this.mpSideMissionId = null;
    this.mpSideMissionStep = 0;
    this.mpSideBountyKills = 0;
    this.mpSideVipInCar = false;

    this.cash += cashReward;
    this.respect += respectGain;
    this.audio.playMissionPassed();
    this.missionRewardBanner = {
      title: title.toUpperCase(),
      respectText: 'SIDE MISSION COMPLETE',
      cashBonus: cashReward,
    };
    this.missionRewardTimer = 5.5;
    this.sendMultiplayerAutosave();
    this.showToast(`${title} Complete! +$${cashReward.toLocaleString()} (Autosaved on server ${this.mpServerCode ?? ''})`);
    this.emitHud();
  }

  private cleanupMultiplayer(): void {
    if (this.mpClient) {
      this.mpClient.disconnect();
      this.mpClient = null;
    }
    for (const id of Array.from(this.remotePlayers.keys())) {
      this.removeRemotePlayer(id);
    }
    if (this.mpSideVipRig) {
      this.mpSideVipRig.root.parent?.remove(this.mpSideVipRig.root);
      this.mpSideVipRig.dispose();
      this.mpSideVipRig = null;
    }
    if (this.mpSideObjectiveGroup) {
      this.mpSideObjectiveGroup.visible = false;
    }
    for (const m of this.mpSideMarkers) {
      m.group.visible = false;
    }
    this.mpSideMissionId = null;
    this.mpConnected = false;
    this.mpServerCode = null;
    this.mpServerName = null;
    this.mpPlayerId = null;
    this.mpLastAutosaveAt = null;
    this.mpChatMessages = [];
    this.remotePlayerTagsCache.length = 0;
    this.multiplayerLeaderboardCache.length = 0;
  }

  public dispose(): void {
    this.disposed = true;
    this.cleanupMultiplayer();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.timer.disconnect();
    this.timer.dispose();
    this.cleanupListeners();
    this.audio.dispose();
    this.weaponAttachment.dispose();
    this.corruptionMarcWeapon?.dispose();
    this.corruptionZachWeapon?.dispose();
    this.corruptionMiggyWeapon?.dispose();
    this.cleanupCorruptionWorseEntities();
    this.cleanupFullCorruptEntities();
    this.cleanupDeathCutscene();
    this.introMiggyWeapon?.dispose();
    this.introZachWeapon?.dispose();
    if (this.introCar) {
      this.introCar.dispose();
      this.introCar = null;
    }
    for (const atk of this.introAttackers) {
      atk.weapon.dispose();
      atk.rig.dispose();
    }
    this.introAttackers = [];
    for (const d of this.introDisposables) d.dispose();
    this.introDisposables = [];
    this.tracers.dispose();
    for (const id of CHARACTER_ORDER) {
      this.characterRigs[id].dispose();
    }
    this.kirsRig?.dispose();
    for (const gun of this.policeCarWeapons.values()) gun.dispose();
    this.policeCarWeapons.clear();
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      try {
        this.mediaRecorder.stop();
      } catch {
        // Ignore recorder cleanup errors on unmount
      }
    }
    this.mediaRecorder = null;
    this.videoRecordCanvas = null;
    this.videoRecordCtx = null;
    for (const d of this.robberDisposables) d.dispose();
    this.robberDisposables = [];
    for (const d of this.mpSideDisposables) d.dispose();
    this.mpSideDisposables = [];
    for (const d of this.missionMarkerDisposables) d.dispose();
    this.missionMarkerDisposables = [];
    for (const v of this.vehicles) v.dispose();
    for (const a of this.airplanes) a.dispose();
    for (const p of this.pedestrians) {
      p.weaponAttachment?.dispose();
      p.rig.dispose();
    }
    this.atmosphere.dispose();
    this.world.dispose();
    this.particles.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

function normalizeAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  const diff = normalizeAngle(target - current);
  return current + diff * (1 - Math.exp(-lambda * dt));
}

function intersectRayAABB(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  minX: number,
  minY: number,
  minZ: number,
  maxX: number,
  maxY: number,
  maxZ: number,
): number | null {
  let tmin = -Infinity;
  let tmax = Infinity;

  if (Math.abs(dx) > 1e-6) {
    const tx1 = (minX - ox) / dx;
    const tx2 = (maxX - ox) / dx;
    tmin = Math.max(tmin, Math.min(tx1, tx2));
    tmax = Math.min(tmax, Math.max(tx1, tx2));
  } else if (ox < minX || ox > maxX) {
    return null;
  }

  if (Math.abs(dy) > 1e-6) {
    const ty1 = (minY - oy) / dy;
    const ty2 = (maxY - oy) / dy;
    tmin = Math.max(tmin, Math.min(ty1, ty2));
    tmax = Math.min(tmax, Math.max(ty1, ty2));
  } else if (oy < minY || oy > maxY) {
    return null;
  }

  if (Math.abs(dz) > 1e-6) {
    const tz1 = (minZ - oz) / dz;
    const tz2 = (maxZ - oz) / dz;
    tmin = Math.max(tmin, Math.min(tz1, tz2));
    tmax = Math.min(tmax, Math.max(tz1, tz2));
  } else if (oz < minZ || oz > maxZ) {
    return null;
  }

  if (tmax >= Math.max(0, tmin)) {
    return tmin >= 0 ? tmin : tmax;
  }
  return null;
}
