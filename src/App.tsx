import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHUD } from './components/GameHUD';
import { LoadingScreen } from './components/LoadingScreen';
import { MainMenu } from './components/MainMenu';
import { PhoneOverlay } from './components/PhoneOverlay';
import { CHARACTER_SPECS, toCharacterHudProfiles } from './game/characters';
import { getDefaultClothingForCharacter, type ShirtBrandId } from './game/clothes';
import {
  resolveQualityPreset,
  SanPalmaEngine,
  SAVE_STORAGE_KEY,
} from './game/engine';
import {
  checkMultiplayerOnline,
  type MultiplayerConnectResult,
} from './game/multiplayerClient';
import type { RadioStationId } from './game/radio';
import {
  CameraFilter,
  CapturedPhoto,
  CapturedVideo,
  CharacterId,
  HudSnapshot,
  QualityPreset,
  ResolvedQualityTier,
  SanPalmaSaveData,
  SocialAppId,
  SocialPost,
  WeaponId,
} from './game/types';
import { WEAPON_ORDER, WEAPON_SPECS } from './game/weapons';

const INITIAL_HUD: HudSnapshot = {
  health: CHARACTER_SPECS.marc.maxHealth,
  maxHealth: CHARACTER_SPECS.marc.maxHealth,
  stamina: 100,
  cash: 500,
  wantedLevel: 0,
  wantedFlashing: false,
  locomotion: 'idle',
  inVehicle: false,
  inAircraft: false,
  inHelicopterGunner: false,
  aircraftAirborne: false,
  altitudeMeters: 0,
  vehicleName: '',
  speedKmh: 0,
  gear: 1,
  isDrifting: false,
  actionPrompt: null,
  actionDanger: false,
  canTalkNpc: false,
  talkChoiceTarget: null,
  speechBubbles: [],
  activeSubtitle: null,
  wasted: false,
  district: 'Ocean Beach & Pier',
  playerX: -42,
  playerZ: 26,
  playerHeading: Math.PI * 0.5,
  blips: [],
  toastMessage: null,
  timeString: '10:15 AM',
  timePhase: 'Morning',
  isNight: false,
  weather: 'clear',
  weatherLabel: 'Clear Skies',
  equippedWeapon: 'fists',
  weapons: WEAPON_ORDER.map((id) => {
    const s = WEAPON_SPECS[id];
    return {
      id: s.id,
      name: s.name,
      shortName: s.shortName,
      category: s.category,
      clipAmmo: s.clipSize,
      maxClip: s.clipSize,
      reserveAmmo: s.startReserve,
      infiniteAmmo: s.infiniteAmmo,
      damageStat: s.damageStat,
      fireRateStat: s.fireRateStat,
      rangeStat: s.rangeStat,
    };
  }),
  weaponWheelOpen: false,
  isAiming: false,
  reloading: false,
  hitMarkerActive: false,
  activeCharacter: 'marc',
  activeCharacterName: 'Marc',
  characters: toCharacterHudProfiles(),
  characterWheelOpen: false,
  phoneOpen: false,
  activeRobberyStore: null,
  nearbyRobberyActive: false,
  latestRobberyEvent: null,
  fitnessLevel: 10,
  punchPowerMultiplier: 1.15,
  nearGymStation: null,
  isExercising: false,
  radioStation: 'off',
  radioBannerVisible: false,
  crouched: false,
  firstPerson: false,
  introActive: true,
  introFadeOpacity: 0,
  introCanSkip: true,
  respect: 0,
  missionTitle: null,
  missionObjective: null,
  missionCutsceneActive: false,
  missionCanSkip: false,
  deathCutsceneActive: false,
  deathCutsceneStageLabel: null,
  missionRewardBanner: null,
  nearSavePoint: false,
  nearLemonadeStand: false,
  nearHospitalAid: false,
  nearClothesShop: false,
  clothesShopOpen: false,
  activeClothing: getDefaultClothingForCharacter('marc'),
  ownedOutfits: ['default'],
  ownedBrands: ['none'],
  nearElevatorLabel: null,
  kirsMissionStatus: 'available',
  kirsLemonadesSold: 0,
  canInteractKirsMission: false,
  multiplayerActive: false,
  multiplayerServerCode: null,
  multiplayerServerName: null,
  multiplayerOnlineCount: 0,
  multiplayerConnected: false,
  multiplayerLastAutosaveAt: null,
  remotePlayerTags: [],
  multiplayerChat: [],
  multiplayerLeaderboard: [],
};

const INITIAL_SOCIAL_POSTS: SocialPost[] = [
  {
    id: 'seed-bg-1',
    app: 'baygram',
    authorName: 'Marc',
    handle: '@marc.bay',
    avatarColor: '#0284c7',
    district: 'Ocean Beach & Pier',
    time: '9:42 AM',
    caption: 'Golden hour reel from Palma Pier—sun hitting the bay waves right now!',
    mediaType: 'video',
    videoScene: 'pier_sunset',
    videoDurationSec: 8,
    tag: 'Pier Reel · 8s',
    likes: 48,
    likedByPlayer: false,
    comments: [
      {
        id: 'c-1',
        author: 'Miggy',
        handle: '@miggy.heavy',
        text: 'Pulling up in a sec, save me an espresso.',
        time: '9:45 AM',
      },
      {
        id: 'c-2',
        author: 'Zach',
        handle: '@zach.tactical',
        text: 'Keep eyes open around Downtown shops today—saw sketchy foot traffic.',
        time: '9:49 AM',
      },
    ],
  },
  {
    id: 'seed-bg-2',
    app: 'baygram',
    authorName: 'Palma Beach Café',
    handle: '@palmabeachcafe',
    avatarColor: '#f59e0b',
    district: 'Ocean Beach & Pier',
    time: '10:02 AM',
    caption: 'Fresh iced lattes & coastal pastries open all day. Step right inside the boardwalk!',
    accentGradient: 'bg-gradient-to-br from-amber-500 via-orange-600 to-rose-700',
    tag: 'Open Now · Boardwalk',
    likes: 31,
    likedByPlayer: false,
    comments: [],
  },
  {
    id: 'seed-cb-1',
    app: 'chirpbay',
    authorName: 'SPPD Traffic & Scanner',
    handle: '@sppd_dispatch',
    avatarColor: '#2563eb',
    district: 'Downtown San Palma',
    time: '9:55 AM',
    caption:
      'Citizens: Stay alert around Palma Beach Café, Palma 24/7 Mart & San Palma Bank. About 1 in 5 suspicious visitors may rob a shop once inside—report holdups via 911.',
    tag: 'ADVISORY',
    likes: 19,
    likedByPlayer: false,
    comments: [
      {
        id: 'c-3',
        author: 'Elena R.',
        handle: '@elena_palmabay',
        text: 'Wait really? Everything looked totally normal on the sidewalk!',
        time: '9:58 AM',
      },
    ],
  },
  {
    id: 'seed-cb-2',
    app: 'chirpbay',
    authorName: 'Miggy',
    handle: '@miggy.heavy',
    avatarColor: '#f59e0b',
    district: 'Downtown San Palma',
    time: '10:08 AM',
    caption: 'Dashcam clip cruising Downtown Strip tonight. Twin-turbo grip feels unreal.',
    mediaType: 'video',
    videoScene: 'downtown_cruise',
    videoDurationSec: 7,
    tag: 'DASHCAM',
    likes: 34,
    likedByPlayer: false,
    comments: [],
  },
  {
    id: 'seed-pt-1',
    app: 'palmatok',
    authorName: 'Zach',
    handle: '@zach.tactical',
    avatarColor: '#10b981',
    district: 'Harbor Docks',
    time: '9:30 AM',
    caption: 'Stunt ramp launch over Harbor Container Yards—clean landing on 4 wheels.',
    mediaType: 'video',
    videoScene: 'stunt_harbor',
    videoDurationSec: 8,
    tag: '#StuntJump',
    likes: 112,
    likedByPlayer: false,
    comments: [
      {
        id: 'c-4',
        author: 'Marc',
        handle: '@marc.bay',
        text: 'Cleanest landing on the bay!',
        time: '9:34 AM',
      },
    ],
  },
  {
    id: 'seed-pt-2',
    app: 'palmatok',
    authorName: 'DJ Sol Palma',
    handle: '@djsol_bay',
    avatarColor: '#ec4899',
    district: 'Ocean Beach & Pier',
    time: '10:05 AM',
    caption: 'Sunset waves hitting San Palma Pier. Record a 3D video on PalmaCam & post your best clip!',
    mediaType: 'video',
    videoScene: 'pier_sunset',
    videoDurationSec: 9,
    tag: '#SanPalmaVibes',
    likes: 84,
    likedByPlayer: false,
    comments: [],
  },
  {
    id: 'seed-pt-3',
    app: 'palmatok',
    authorName: 'Miggy',
    handle: '@miggy.heavy',
    avatarColor: '#f59e0b',
    district: 'Downtown San Palma',
    time: '10:12 AM',
    caption: 'Midnight boulevard run past the skyscrapers. Nothing catches this coupe.',
    mediaType: 'video',
    videoScene: 'downtown_cruise',
    videoDurationSec: 7,
    tag: '#NightCruise',
    likes: 69,
    likedByPlayer: false,
    comments: [],
  },
];

function detectTouchMode(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(pointer: coarse)').matches ||
    window.innerWidth < 900
  );
}

function detectPhoneViewport(): boolean {
  if (typeof window === 'undefined') return false;
  const minDim = Math.min(window.innerWidth, window.innerHeight);
  const maxDim = Math.max(window.innerWidth, window.innerHeight);
  return minDim < 500 && maxDim < 940;
}

const VOLUME_STORAGE_KEY = 'san_palma_volume';
const QUALITY_STORAGE_KEY = 'san_palma_quality';

function loadInitialVolume(): number {
  if (typeof window === 'undefined') return 0.72;
  try {
    const raw = window.localStorage.getItem(VOLUME_STORAGE_KEY);
    if (raw === null) return 0.72;
    const parsed = Number(raw);
    if (Number.isFinite(parsed)) {
      return Math.max(0, Math.min(1, parsed));
    }
  } catch {
    // Ignore storage access errors
  }
  return 0.72;
}

function loadInitialQualityPreset(): QualityPreset {
  if (typeof window === 'undefined') return 'auto';
  try {
    const raw = window.localStorage.getItem(QUALITY_STORAGE_KEY);
    if (raw === 'auto' || raw === 'low' || raw === 'medium' || raw === 'high') {
      return raw;
    }
  } catch {
    // Ignore storage access errors
  }
  return 'auto';
}

function readSavedGame(): SanPalmaSaveData | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SanPalmaSaveData>;
    if (parsed && parsed.version === 1 && parsed.protagonists) {
      return parsed as SanPalmaSaveData;
    }
  } catch {
    // Ignore storage/parse errors
  }
  return null;
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SanPalmaEngine | null>(null);
  const [screen, setScreen] = useState<'menu' | 'loading' | 'playing'>('menu');
  const [volume, setVolume] = useState<number>(loadInitialVolume);
  const [qualityPreset, setQualityPreset] = useState<QualityPreset>(loadInitialQualityPreset);
  const [resolvedQualityTier, setResolvedQualityTier] = useState<ResolvedQualityTier>(() =>
    resolveQualityPreset(loadInitialQualityPreset()),
  );
  const [savedGame, setSavedGame] = useState<SanPalmaSaveData | null>(readSavedGame);
  const pendingLoadSaveRef = useRef<SanPalmaSaveData | null>(null);
  const pendingMultiplayerRef = useRef<
    (MultiplayerConnectResult & {
      playerName: string;
    }) | null
  >(null);
  const initialVolumeRef = useRef(volume);
  const initialQualityRef = useRef(qualityPreset);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [muted, setMuted] = useState(false);
  const [touchControls, setTouchControls] = useState<boolean>(detectTouchMode);
  const [isPhone, setIsPhone] = useState<boolean>(detectPhoneViewport);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine !== false : true,
  );
  const [webglError, setWebglError] = useState<string | null>(null);
  const [photos, setPhotos] = useState<CapturedPhoto[]>([]);
  const [videos, setVideos] = useState<CapturedVideo[]>([]);
  const [posts, setPosts] = useState<SocialPost[]>(INITIAL_SOCIAL_POSTS);
  const seenRobberyIdsRef = useRef<Set<string>>(new Set());
  const videoUrlsRef = useRef<string[]>([]);

  const refreshOnlineStatus = useCallback(() => {
    void checkMultiplayerOnline().then((ok) => {
      setIsOnline(ok);
    });
  }, []);

  useEffect(() => {
    refreshOnlineStatus();
    const handleOnline = () => refreshOnlineStatus();
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [refreshOnlineStatus]);

  useEffect(() => {
    const updatePhoneState = () => {
      setIsPhone(detectPhoneViewport());
    };
    window.addEventListener('resize', updatePhoneState);
    window.addEventListener('orientationchange', updatePhoneState);
    return () => {
      window.removeEventListener('resize', updatePhoneState);
      window.removeEventListener('orientationchange', updatePhoneState);
    };
  }, []);

  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    try {
      const engine = new SanPalmaEngine(
        container,
        (snapshot) => {
          setHud({
            ...snapshot,
            blips: [...snapshot.blips],
            speechBubbles: [...snapshot.speechBubbles],
            weapons: [...snapshot.weapons],
            characters: [...snapshot.characters],
            remotePlayerTags: [...snapshot.remotePlayerTags],
            multiplayerChat: [...snapshot.multiplayerChat],
            multiplayerLeaderboard: [...snapshot.multiplayerLeaderboard],
            ownedOutfits: [...snapshot.ownedOutfits],
            ownedBrands: [...snapshot.ownedBrands],
            activeClothing: { ...snapshot.activeClothing },
          });
        },
        {
          startInMenu: true,
          initialVolume: initialVolumeRef.current,
          initialQualityPreset: initialQualityRef.current,
        },
      );
      engineRef.current = engine;
      setResolvedQualityTier(engine.getQualityTier());

      return () => {
        engine.dispose();
        engineRef.current = null;
        for (const u of videoUrlsRef.current) {
          URL.revokeObjectURL(u);
        }
        videoUrlsRef.current = [];
      };
    } catch (err) {
      setWebglError(
        err instanceof Error ? err.message : 'Unable to initialize 3D WebGL scene.',
      );
      return undefined;
    }
  }, []);

  // Automatically push live robbery updates from the 3D city into ChirpBay & BayGram
  useEffect(() => {
    const evt = hud.latestRobberyEvent;
    if (!evt || seenRobberyIdsRef.current.has(evt.id)) return;
    seenRobberyIdsRef.current.add(evt.id);

    if (evt.phase === 'started') {
      const alertPost: SocialPost = {
        id: `rob-cb-${evt.id}`,
        app: 'chirpbay',
        authorName: 'SPPD Scanner Live',
        handle: '@sppd_dispatch',
        avatarColor: '#dc2626',
        district: evt.storeName,
        time: evt.time,
        caption: `ALERT: Masked suspect just pulled a gun inside ${evt.storeName} and is threatening the cashier for cash! Watch live store CCTV or report via 911.`,
        mediaType: 'video',
        videoScene: 'robbery_cctv',
        videoDurationSec: 8,
        tag: 'HOLDUP CCTV',
        likes: 1,
        likedByPlayer: false,
        comments: [],
      };
      setPosts((prev) => [alertPost, ...prev]);
    } else if (evt.phase === 'stopped') {
      const heroName = hud.activeCharacterName || 'Citizen';
      const heroPost: SocialPost = {
        id: `rob-stop-${evt.id}`,
        app: 'chirpbay',
        authorName: 'San Palma Daily',
        handle: '@sanpalmadaily',
        avatarColor: '#10b981',
        district: evt.storeName,
        time: evt.time,
        caption: `BREAKING: ${heroName} stopped the armed robber at ${evt.storeName}! Cashier is safe and $450 hero bounty awarded.`,
        tag: 'HERO STOP',
        likes: 14,
        likedByPlayer: false,
        comments: [],
      };
      setPosts((prev) => [heroPost, ...prev]);
    } else if (evt.phase === 'escaped') {
      const escPost: SocialPost = {
        id: `rob-esc-${evt.id}`,
        app: 'chirpbay',
        authorName: 'SPPD Scanner Live',
        handle: '@sppd_dispatch',
        avatarColor: '#f59e0b',
        district: evt.storeName,
        time: evt.time,
        caption: `BOLO: Suspect wearing a dark ski mask fled ${evt.storeName} with a green duffel bag.`,
        tag: 'SUSPECT FLED',
        likes: 3,
        likedByPlayer: false,
        comments: [],
      };
      setPosts((prev) => [escPost, ...prev]);
    }
  }, [hud.latestRobberyEvent, hud.activeCharacterName]);

  const handleToggleMute = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.audio.unlock();
    const next = !engine.audio.isMuted();
    engine.audio.setMuted(next);
    setMuted(next);
  }, []);

  const handleToggleTouchControls = useCallback(() => {
    setTouchControls((prev) => !prev);
  }, []);

  const handleRespawn = useCallback(() => {
    engineRef.current?.respawnPlayer();
  }, []);

  const handleJoystickChange = useCallback((x: number, y: number) => {
    engineRef.current?.setVirtualJoystick(x, y);
  }, []);

  const handleSprintChange = useCallback((active: boolean) => {
    engineRef.current?.setVirtualSprint(active);
  }, []);

  const handleFireChange = useCallback((active: boolean) => {
    engineRef.current?.setVirtualFire(active);
  }, []);

  const handleToggleAim = useCallback(() => {
    engineRef.current?.toggleAim();
  }, []);

  const handleReload = useCallback(() => {
    engineRef.current?.triggerReload();
  }, []);

  const handleSelectWeapon = useCallback((id: WeaponId) => {
    engineRef.current?.selectWeapon(id);
  }, []);

  const handleHoverWeapon = useCallback((id: WeaponId) => {
    engineRef.current?.setWheelHoveredWeapon(id);
  }, []);

  const handleSetWeaponWheelOpen = useCallback((open: boolean) => {
    engineRef.current?.setWeaponWheelOpen(open);
  }, []);

  const handleSelectCharacter = useCallback((id: CharacterId) => {
    engineRef.current?.selectCharacter(id);
  }, []);

  const handleHoverCharacter = useCallback((id: CharacterId) => {
    engineRef.current?.setWheelHoveredCharacter(id);
  }, []);

  const handleSetCharacterWheelOpen = useCallback((open: boolean) => {
    engineRef.current?.setCharacterWheelOpen(open);
  }, []);

  const handleJump = useCallback(() => {
    engineRef.current?.triggerJump();
  }, []);

  const handleInteractCar = useCallback(() => {
    engineRef.current?.triggerInteractVehicle();
  }, []);

  const handleExercise = useCallback(() => {
    engineRef.current?.triggerGymExercise();
  }, []);

  const handleRagdollDive = useCallback(() => {
    engineRef.current?.triggerRagdollDive();
  }, []);

  const handleDriveInputChange = useCallback(
    (throttle: number, steer: number, handbrake: boolean) => {
      engineRef.current?.setVirtualDrive(throttle, steer, handbrake);
    },
    [],
  );

  const handleFlightPitchChange = useCallback((pitch: number) => {
    engineRef.current?.setVirtualFlightPitch(pitch);
  }, []);

  const handleHorn = useCallback(() => {
    engineRef.current?.triggerHorn();
  }, []);

  const handleTalkNpc = useCallback(() => {
    engineRef.current?.triggerTalkNpc();
  }, []);

  const handleSelectTalkOption = useCallback((mode: 'good' | 'shit') => {
    engineRef.current?.selectTalkOption(mode);
  }, []);

  const handleCancelTalkChoice = useCallback(() => {
    engineRef.current?.closeTalkChoice();
  }, []);

  const handleCycleTime = useCallback(() => {
    engineRef.current?.cycleTimeOfDay();
  }, []);

  const handleCycleWeather = useCallback(() => {
    engineRef.current?.cycleWeather();
  }, []);

  const handleTogglePhone = useCallback(() => {
    engineRef.current?.setPhoneOpen(!hud.phoneOpen);
  }, [hud.phoneOpen]);

  const handleClosePhone = useCallback(() => {
    engineRef.current?.setPhoneOpen(false);
  }, []);

  const handleCapturePhoto = useCallback(
    (filter: CameraFilter, caption?: string): CapturedPhoto | null => {
      const engine = engineRef.current;
      if (!engine) return null;
      const dataUrl = engine.capturePhotoDataUrl(filter);
      const photo: CapturedPhoto = {
        id: `photo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        dataUrl,
        timestamp: hud.timeString,
        district: hud.district,
        filter,
        caption: caption ?? '',
        isRobberyEvidence: hud.nearbyRobberyActive,
      };
      setPhotos((prev) => [photo, ...prev]);
      return photo;
    },
    [hud.timeString, hud.district, hud.nearbyRobberyActive],
  );

  const handleDeletePhoto = useCallback((id: string) => {
    setPhotos((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const handleStartVideoRecord = useCallback((filter: CameraFilter): boolean => {
    return engineRef.current?.startVideoRecording(filter) ?? false;
  }, []);

  const handleStopVideoRecord = useCallback(
    async (caption?: string): Promise<CapturedVideo | null> => {
      const engine = engineRef.current;
      if (!engine) return null;
      const result = await engine.stopVideoRecording();
      if (!result) return null;
      videoUrlsRef.current.push(result.videoUrl);
      const vid: CapturedVideo = {
        id: `video-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        videoUrl: result.videoUrl,
        posterDataUrl: result.posterDataUrl,
        durationSec: result.durationSec,
        timestamp: hud.timeString,
        district: hud.district,
        filter: 'normal',
        caption: caption ?? '',
        isRobberyEvidence: result.robberyEvidence || hud.nearbyRobberyActive,
      };
      setVideos((prev) => [vid, ...prev]);
      return vid;
    },
    [hud.timeString, hud.district, hud.nearbyRobberyActive],
  );

  const handleDeleteVideo = useCallback((id: string) => {
    setVideos((prev) => {
      const target = prev.find((v) => v.id === id);
      if (target) {
        URL.revokeObjectURL(target.videoUrl);
      }
      return prev.filter((v) => v.id !== id);
    });
  }, []);

  const handlePublishPost = useCallback(
    (
      app: SocialAppId,
      caption: string,
      media?: { photo?: CapturedPhoto; video?: CapturedVideo },
    ) => {
      const profile =
        hud.characters.find((c) => c.id === hud.activeCharacter) ??
        hud.characters[0];
      const photo = media?.photo;
      const video = media?.video;
      const newPost: SocialPost = {
        id: `post-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        app,
        authorName: profile?.name ?? hud.activeCharacterName,
        handle: `@${(profile?.id ?? hud.activeCharacter).toLowerCase()}.bay`,
        avatarColor: profile?.accentColor ?? '#38bdf8',
        district: video?.district ?? photo?.district ?? hud.district,
        time: hud.timeString,
        caption,
        mediaType: video ? 'video' : photo ? 'photo' : undefined,
        photoDataUrl: photo?.dataUrl,
        videoUrl: video?.videoUrl,
        posterDataUrl: video?.posterDataUrl,
        videoDurationSec: video?.durationSec,
        tag:
          video?.isRobberyEvidence || photo?.isRobberyEvidence
            ? 'EVIDENCE'
            : app === 'palmatok'
              ? '#SanPalmaBay'
              : undefined,
        likes: 1,
        likedByPlayer: true,
        comments: [],
      };
      setPosts((prev) => [newPost, ...prev]);
    },
    [hud.characters, hud.activeCharacter, hud.activeCharacterName, hud.district, hud.timeString],
  );

  const handleToggleLike = useCallback((postId: string) => {
    setPosts((prev) =>
      prev.map((post) => {
        if (post.id !== postId) return post;
        const nextLiked = !post.likedByPlayer;
        return {
          ...post,
          likedByPlayer: nextLiked,
          likes: Math.max(0, post.likes + (nextLiked ? 1 : -1)),
        };
      }),
    );
  }, []);

  const handleAddComment = useCallback(
    (postId: string, text: string) => {
      const profile =
        hud.characters.find((c) => c.id === hud.activeCharacter) ??
        hud.characters[0];
      setPosts((prev) =>
        prev.map((post) => {
          if (post.id !== postId) return post;
          return {
            ...post,
            comments: [
              ...post.comments,
              {
                id: `cmt-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                author: profile?.name ?? hud.activeCharacterName,
                handle: `@${(profile?.id ?? hud.activeCharacter).toLowerCase()}.bay`,
                text,
                time: hud.timeString,
              },
            ],
          };
        }),
      );
    },
    [hud.characters, hud.activeCharacter, hud.activeCharacterName, hud.timeString],
  );

  const handleReport911 = useCallback(() => {
    engineRef.current?.reportRobberyToPolice();
  }, []);

  const handleCallCrew = useCallback((id: CharacterId) => {
    engineRef.current?.callCrewMate(id);
  }, []);

  const handleSelectRadioStation = useCallback((station: RadioStationId) => {
    engineRef.current?.setRadioStation(station);
  }, []);

  const handleCycleRadioStation = useCallback((delta: 1 | -1) => {
    engineRef.current?.cycleRadioStation(delta);
  }, []);

  const handleToggleRadioPower = useCallback(() => {
    engineRef.current?.toggleRadioPower();
  }, []);

  const handleToggleCrouch = useCallback(() => {
    engineRef.current?.toggleCrouch();
  }, []);

  const handleToggleFirstPerson = useCallback(() => {
    engineRef.current?.toggleFirstPerson();
  }, []);

  const handleChangeVolume = useCallback(
    (nextVolume: number) => {
      const clamped = Math.max(0, Math.min(1, nextVolume));
      setVolume(clamped);
      try {
        window.localStorage.setItem(VOLUME_STORAGE_KEY, String(clamped));
      } catch {
        // Ignore storage errors
      }
      const engine = engineRef.current;
      if (engine) {
        engine.audio.unlock();
        engine.setVolume(clamped);
        if (muted && clamped > 0) {
          engine.audio.setMuted(false);
          setMuted(false);
        }
      }
    },
    [muted],
  );

  const handleTestVolume = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.audio.unlock();
    if (muted) {
      engine.audio.setMuted(false);
      setMuted(false);
    }
    engine.playVolumeTest();
  }, [muted]);

  const handleChangeQualityPreset = useCallback((nextPreset: QualityPreset) => {
    setQualityPreset(nextPreset);
    try {
      window.localStorage.setItem(QUALITY_STORAGE_KEY, nextPreset);
    } catch {
      // Ignore storage errors
    }
    const engine = engineRef.current;
    if (engine) {
      engine.setQualityPreset(nextPreset);
      setResolvedQualityTier(engine.getQualityTier());
    } else {
      setResolvedQualityTier(resolveQualityPreset(nextPreset));
    }
  }, []);

  const handlePlayFromMenu = useCallback(() => {
    engineRef.current?.audio.unlock();
    engineRef.current?.audio.startLoadingMusic();
    pendingLoadSaveRef.current = null;
    pendingMultiplayerRef.current = null;
    setScreen('loading');
  }, []);

  const handleLoadSavedGame = useCallback(() => {
    const latest = readSavedGame();
    if (!latest) return;
    engineRef.current?.audio.unlock();
    engineRef.current?.audio.startLoadingMusic();
    pendingLoadSaveRef.current = latest;
    pendingMultiplayerRef.current = null;
    setScreen('loading');
  }, []);

  const handleStartMultiplayer = useCallback(
    (session: MultiplayerConnectResult & { playerName: string }) => {
      engineRef.current?.audio.unlock();
      engineRef.current?.audio.startLoadingMusic();
      pendingLoadSaveRef.current = null;
      pendingMultiplayerRef.current?.client.disconnect();
      pendingMultiplayerRef.current = session;
      setScreen('loading');
    },
    [],
  );

  const handleLoadingComplete = useCallback(() => {
    engineRef.current?.audio.stopLoadingMusic(900);
    const pendingMp = pendingMultiplayerRef.current;
    const pendingSave = pendingLoadSaveRef.current;
    pendingMultiplayerRef.current = null;
    pendingLoadSaveRef.current = null;
    if (pendingMp) {
      engineRef.current?.beginMultiplayer(pendingMp);
    } else if (pendingSave) {
      engineRef.current?.beginFromSavedGame(pendingSave);
    } else {
      engineRef.current?.beginFromMenu();
    }
    setScreen('playing');
  }, []);

  const handleSkipIntro = useCallback(() => {
    engineRef.current?.skipIntroCutscene();
  }, []);

  const handleSkipMissionCutscene = useCallback(() => {
    engineRef.current?.skipReunionCutscene();
  }, []);

  const handleSaveGame = useCallback(() => {
    if (engineRef.current?.saveGameAtSafehouse()) {
      setSavedGame(readSavedGame());
    }
  }, []);

  const handleBuyLemonade = useCallback(() => {
    engineRef.current?.interactLemonadeStand();
  }, []);

  const handleHospitalHeal = useCallback(() => {
    engineRef.current?.healAtHospital();
  }, []);

  const handleOpenClothesShop = useCallback(() => {
    engineRef.current?.openClothesShop();
  }, []);

  const handleCloseClothesShop = useCallback(() => {
    engineRef.current?.closeClothesShop();
  }, []);

  const handleBuyOutfit = useCallback((outfitId: string) => {
    engineRef.current?.buyOrEquipOutfit(outfitId);
  }, []);

  const handleBuyBrand = useCallback((brandId: ShirtBrandId) => {
    engineRef.current?.buyOrEquipBrand(brandId);
  }, []);

  const handleBuyShirtColor = useCallback((color: number) => {
    engineRef.current?.buyOrEquipShirtColor(color);
  }, []);

  const handleBuyPantsColor = useCallback((color: number) => {
    engineRef.current?.buyOrEquipPantsColor(color);
  }, []);

  const handleUseElevator = useCallback(() => {
    engineRef.current?.useNearestElevator();
  }, []);

  const handleSendMultiplayerChat = useCallback((text: string) => {
    engineRef.current?.sendMultiplayerChat(text);
  }, []);

  const handleLeaveMultiplayer = useCallback(() => {
    engineRef.current?.leaveMultiplayerToMenu();
    setSavedGame(readSavedGame());
    refreshOnlineStatus();
    setScreen('menu');
  }, [refreshOnlineStatus]);

  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-slate-950 touch-none">
      {/* Dedicated isolated WebGL canvas container */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 h-full w-full touch-none cursor-grab active:cursor-grabbing"
      />

      {webglError ? (
        <div className="relative z-20 flex h-full w-full items-center justify-center p-6">
          <div className="max-w-md rounded-2xl border border-white/10 bg-slate-900 p-6 text-center shadow-2xl">
            <h2 className="font-display text-xl font-bold text-white">
              3D Renderer Unavailable
            </h2>
            <p className="mt-2 text-sm text-slate-300">{webglError}</p>
          </div>
        </div>
      ) : (
        <>
          {screen === 'menu' && (
            <MainMenu
              volume={volume}
              muted={muted}
              touchControls={touchControls}
              isPhone={isPhone}
              isOnline={isOnline}
              qualityPreset={qualityPreset}
              resolvedQualityTier={resolvedQualityTier}
              savedGame={savedGame}
              onPlay={handlePlayFromMenu}
              onLoadSave={handleLoadSavedGame}
              onStartMultiplayer={handleStartMultiplayer}
              onRefreshOnline={refreshOnlineStatus}
              onChangeVolume={handleChangeVolume}
              onToggleMute={handleToggleMute}
              onTestVolume={handleTestVolume}
              onToggleTouchControls={handleToggleTouchControls}
              onChangeQualityPreset={handleChangeQualityPreset}
            />
          )}

          {screen === 'loading' && (
            <LoadingScreen onComplete={handleLoadingComplete} />
          )}

          {screen === 'playing' && (
            <>
              <GameHUD
                hud={hud}
                muted={muted}
                touchControls={touchControls}
                isPhone={isPhone}
                onToggleTouchControls={handleToggleTouchControls}
                onToggleMute={handleToggleMute}
                onRespawn={handleRespawn}
                onJoystickChange={handleJoystickChange}
                onSprintChange={handleSprintChange}
                onFireChange={handleFireChange}
                onToggleAim={handleToggleAim}
                onReload={handleReload}
                onSelectWeapon={handleSelectWeapon}
                onHoverWeapon={handleHoverWeapon}
                onSetWeaponWheelOpen={handleSetWeaponWheelOpen}
                onSelectCharacter={handleSelectCharacter}
                onHoverCharacter={handleHoverCharacter}
                onSetCharacterWheelOpen={handleSetCharacterWheelOpen}
                onJump={handleJump}
                onInteractCar={handleInteractCar}
                onExercise={handleExercise}
                onRagdollDive={handleRagdollDive}
                onDriveInputChange={handleDriveInputChange}
                onFlightPitchChange={handleFlightPitchChange}
                onHorn={handleHorn}
                onTalkNpc={handleTalkNpc}
                onSelectTalkOption={handleSelectTalkOption}
                onCancelTalkChoice={handleCancelTalkChoice}
                onCycleTime={handleCycleTime}
                onCycleWeather={handleCycleWeather}
                onTogglePhone={handleTogglePhone}
                onSelectRadioStation={handleSelectRadioStation}
                onCycleRadioStation={handleCycleRadioStation}
                onToggleRadioPower={handleToggleRadioPower}
                onToggleCrouch={handleToggleCrouch}
                onToggleFirstPerson={handleToggleFirstPerson}
                onSkipIntro={handleSkipIntro}
                onSkipMissionCutscene={handleSkipMissionCutscene}
                onSaveGame={handleSaveGame}
                onBuyLemonade={handleBuyLemonade}
                onHospitalHeal={handleHospitalHeal}
                onOpenClothesShop={handleOpenClothesShop}
                onCloseClothesShop={handleCloseClothesShop}
                onBuyOutfit={handleBuyOutfit}
                onBuyBrand={handleBuyBrand}
                onBuyShirtColor={handleBuyShirtColor}
                onBuyPantsColor={handleBuyPantsColor}
                onUseElevator={handleUseElevator}
                onSendMultiplayerChat={handleSendMultiplayerChat}
                onLeaveMultiplayer={handleLeaveMultiplayer}
              />

              {hud.phoneOpen && !hud.wasted && !hud.introActive && !hud.missionCutsceneActive && (
                <PhoneOverlay
                  hud={hud}
                  isPhone={isPhone}
                  photos={photos}
                  videos={videos}
                  posts={posts}
                  onClose={handleClosePhone}
                  onCapturePhoto={handleCapturePhoto}
                  onStartVideoRecord={handleStartVideoRecord}
                  onStopVideoRecord={handleStopVideoRecord}
                  onDeletePhoto={handleDeletePhoto}
                  onDeleteVideo={handleDeleteVideo}
                  onPublishPost={handlePublishPost}
                  onToggleLike={handleToggleLike}
                  onAddComment={handleAddComment}
                  onReport911={handleReport911}
                  onCallCrew={handleCallCrew}
                />
              )}
            </>
          )}
        </>
      )}
    </main>
  );
}
