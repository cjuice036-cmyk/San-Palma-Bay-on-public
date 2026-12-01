import {
  ArrowDownToLine,
  Check,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  Copy,
  Eye,
  Focus,
  Gamepad2,
  LogOut,
  MessageSquare,
  Moon,
  RotateCcw,
  Send,
  SkipForward,
  Smartphone,
  Star,
  Sun,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useState } from 'react';
import {
  CharacterId,
  HudSnapshot,
  LocomotionState,
  WeaponId,
  WeatherType,
} from '../game/types';
import type { RadioStationId } from '../game/radio';
import type { ShirtBrandId } from '../game/clothes';
import { CharacterPortrait, CharacterWheel } from './CharacterWheel';
import { ClothesShopModal } from './ClothesShopModal';
import { Minimap } from './Minimap';
import { MobileControls } from './MobileControls';
import { RadioHudWidget, RadioNotificationBanner } from './RadioTuner';
import { WeaponSilhouette, WeaponWheel } from './WeaponWheel';

interface GameHUDProps {
  hud: HudSnapshot;
  muted: boolean;
  touchControls: boolean;
  isPhone?: boolean;
  onToggleTouchControls: () => void;
  onToggleMute: () => void;
  onRespawn: () => void;
  onJoystickChange: (x: number, y: number) => void;
  onSprintChange: (active: boolean) => void;
  onFireChange: (active: boolean) => void;
  onToggleAim: () => void;
  onReload: () => void;
  onSelectWeapon: (id: WeaponId) => void;
  onHoverWeapon: (id: WeaponId) => void;
  onSetWeaponWheelOpen: (open: boolean) => void;
  onSelectCharacter: (id: CharacterId) => void;
  onHoverCharacter: (id: CharacterId) => void;
  onSetCharacterWheelOpen: (open: boolean) => void;
  onJump: () => void;
  onInteractCar: () => void;
  onExercise: () => void;
  onRagdollDive: () => void;
  onDriveInputChange: (throttle: number, steer: number, handbrake: boolean) => void;
  onFlightPitchChange: (pitch: number) => void;
  onHorn: () => void;
  onTalkNpc: () => void;
  onSelectTalkOption: (mode: 'good' | 'shit') => void;
  onCancelTalkChoice: () => void;
  onCycleTime: () => void;
  onCycleWeather: () => void;
  onTogglePhone: () => void;
  onSelectRadioStation: (station: RadioStationId) => void;
  onCycleRadioStation: (delta: 1 | -1) => void;
  onToggleRadioPower: () => void;
  onToggleCrouch: () => void;
  onToggleFirstPerson: () => void;
  onSkipIntro: () => void;
  onSkipMissionCutscene: () => void;
  onSaveGame: () => void;
  onBuyLemonade: () => void;
  onHospitalHeal: () => void;
  onOpenClothesShop: () => void;
  onCloseClothesShop: () => void;
  onBuyOutfit: (outfitId: string) => void;
  onBuyBrand: (brandId: ShirtBrandId) => void;
  onBuyShirtColor: (color: number) => void;
  onBuyPantsColor: (color: number) => void;
  onUseElevator: () => void;
  onSendMultiplayerChat: (text: string) => void;
  onLeaveMultiplayer: () => void;
}

const LOCOMOTION_LABELS: Record<LocomotionState, string> = {
  idle: 'Standing',
  walk: 'Walking',
  run: 'Sprinting',
  crouch: 'Crouching',
  jump: 'Jumping',
  fall: 'Airborne',
  wade: 'Wading',
  treadWater: 'Treading Water',
  swim: 'Swimming',
  swimSprint: 'Fast Swim',
  drive: 'Driving',
  fly: 'Piloting',
  ragdoll: 'Ragdoll',
  getUp: 'Recovering',
  lying: 'Resting',
};

function WeatherIcon({ weather }: { weather: WeatherType }) {
  if (weather === 'storm') return <CloudLightning className="h-3.5 w-3.5 text-amber-300" />;
  if (weather === 'rain') return <CloudRain className="h-3.5 w-3.5 text-sky-300" />;
  if (weather === 'foggy') return <CloudFog className="h-3.5 w-3.5 text-slate-300" />;
  if (weather === 'overcast') return <Cloud className="h-3.5 w-3.5 text-slate-300" />;
  return <Sun className="h-3.5 w-3.5 text-amber-300" />;
}

export function GameHUD({
  hud,
  muted,
  touchControls,
  isPhone = false,
  onToggleTouchControls,
  onToggleMute,
  onRespawn,
  onJoystickChange,
  onSprintChange,
  onFireChange,
  onToggleAim,
  onReload,
  onSelectWeapon,
  onHoverWeapon,
  onSetWeaponWheelOpen,
  onSelectCharacter,
  onHoverCharacter,
  onSetCharacterWheelOpen,
  onJump,
  onInteractCar,
  onExercise,
  onRagdollDive,
  onDriveInputChange,
  onFlightPitchChange,
  onHorn,
  onTalkNpc,
  onSelectTalkOption,
  onCancelTalkChoice,
  onCycleTime,
  onCycleWeather,
  onTogglePhone,
  onSelectRadioStation,
  onCycleRadioStation,
  onToggleRadioPower,
  onToggleCrouch,
  onToggleFirstPerson,
  onSkipIntro,
  onSkipMissionCutscene,
  onSaveGame,
  onBuyLemonade,
  onHospitalHeal,
  onOpenClothesShop,
  onCloseClothesShop,
  onBuyOutfit,
  onBuyBrand,
  onBuyShirtColor,
  onBuyPantsColor,
  onUseElevator,
  onSendMultiplayerChat,
  onLeaveMultiplayer,
}: GameHUDProps) {
  const [controlsOpen, setControlsOpen] = useState(true);
  const [chatOpen, setChatOpen] = useState(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState<boolean | null>(null);
  const [chatDraft, setChatDraft] = useState('');
  const [copiedRoomCode, setCopiedRoomCode] = useState(false);

  const isLeaderboardOpen = leaderboardOpen ?? !isPhone;
  const selfLeaderboardRank =
    hud.multiplayerLeaderboard.findIndex((entry) => entry.isSelf) + 1;

  const handleCopyServerCode = () => {
    if (!hud.multiplayerServerCode) return;
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(hud.multiplayerServerCode).catch(() => {});
    }
    setCopiedRoomCode(true);
    window.setTimeout(() => setCopiedRoomCode(false), 1500);
  };

  const handleSubmitChat = () => {
    const trimmed = chatDraft.trim();
    if (!trimmed) return;
    onSendMultiplayerChat(trimmed);
    setChatDraft('');
  };
  const activeWeapon =
    hud.weapons.find((w) => w.id === hud.equippedWeapon) ?? hud.weapons[0];
  const isFirearm = Boolean(activeWeapon && !activeWeapon.infiniteAmmo);
  const activeCharacterProfile =
    hud.characters.find((c) => c.id === hud.activeCharacter) ?? hud.characters[0];
  const healthPct = Math.max(
    0,
    Math.min(100, (hud.health / Math.max(1, hud.maxHealth)) * 100),
  );

  if (hud.introActive || hud.missionCutsceneActive || hud.deathCutsceneActive) {
    const isIntro = hud.introActive;
    const isDeath = hud.deathCutsceneActive;
    const canSkip = isIntro ? hud.introCanSkip : isDeath ? true : hud.missionCanSkip;
    const cutsceneSubtitle = isIntro
      ? 'Ocean Ave Ambush'
      : isDeath
        ? hud.deathCutsceneStageLabel ?? 'Emergency Dispatch'
        : hud.missionTitle ?? 'Eastside Reunion';

    return (
      <>
        {/* Top Letterbox Bar */}
        <div
          className={`pointer-events-none fixed inset-x-0 top-0 z-20 flex items-center justify-between ${
            isPhone ? 'h-10 px-3' : 'h-14 sm:h-16 px-4 sm:px-6'
          }`}
          style={{ backgroundColor: 'rgba(4, 6, 11, 0.96)' }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`font-display font-bold tracking-widest uppercase text-white shrink-0 ${
                isPhone ? 'text-[11px]' : 'text-xs sm:text-sm'
              }`}
            >
              {isDeath ? 'San Palma EMS' : 'San Palma Bay'}
            </span>
            <span
              className={`font-medium tracking-wider uppercase truncate ${
                isPhone ? 'text-[9.5px]' : 'text-[11px]'
              } ${isDeath ? 'text-rose-400' : 'text-amber-300/90'}`}
            >
              {cutsceneSubtitle}
            </span>
          </div>
        </div>

        {/* Brief Non-Blocking WASTED Badge During Initial Impact */}
        {isDeath && hud.deathCutsceneStageLabel === 'Emergency Dispatched' && (
          <div
            className={`pointer-events-none fixed inset-x-0 z-20 flex justify-center ${
              isPhone ? 'top-12' : 'top-20 sm:top-24'
            }`}
          >
            <div
              className={`rounded-xl border border-red-500/60 shadow-2xl ${
                isPhone ? 'px-3.5 py-1' : 'px-5 py-2'
              }`}
              style={{ backgroundColor: 'rgba(15, 6, 10, 0.84)' }}
            >
              <span
                className={`font-display font-extrabold tracking-widest text-red-500 ${
                  isPhone ? 'text-xl' : 'text-2xl sm:text-3xl'
                }`}
              >
                WASTED
              </span>
            </div>
          </div>
        )}

        {/* Top-Right Skip Button */}
        {canSkip && (
          <button
            type="button"
            onClick={isIntro ? onSkipIntro : isDeath ? onRespawn : onSkipMissionCutscene}
            aria-label="Skip cutscene"
            className={`pointer-events-auto fixed z-30 flex items-center gap-1.5 rounded-lg border border-white/25 font-semibold text-white shadow-lg transition-colors hover:border-amber-400/75 hover:text-amber-200 focus-visible:outline-2 focus-visible:outline-amber-400 ${
              isPhone
                ? 'top-1.5 right-2 px-2.5 py-1 text-[11px]'
                : 'top-3 right-3 sm:top-4 sm:right-5 px-3.5 py-2 text-xs sm:text-sm'
            }`}
            style={{ backgroundColor: 'rgba(15, 23, 42, 0.92)' }}
          >
            <span>Skip</span>
            <SkipForward className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-amber-300" />
            {!touchControls && (
              <span className="ml-0.5 text-[10px] font-medium text-slate-400">[Esc]</span>
            )}
          </button>
        )}

        {/* 3D-Projected Floating Speech Bubbles during Cutscene */}
        {hud.speechBubbles.map((bubble) => {
          const borderClass =
            bubble.tone === 'police'
              ? 'border-blue-400/75 text-blue-100'
              : bubble.tone === 'gangster'
                ? 'border-red-500/80 text-slate-100'
                : bubble.tone === 'angry' || bubble.tone === 'panicked'
                  ? 'border-amber-400/75 text-amber-50'
                  : 'border-white/25 text-white';
          const nameColor =
            bubble.tone === 'police'
              ? 'text-blue-300'
              : bubble.tone === 'gangster'
                ? 'text-red-400'
                : bubble.tone === 'angry' || bubble.tone === 'panicked'
                  ? 'text-amber-300'
                  : 'text-emerald-300';
          return (
            <div
              key={bubble.id}
              className="pointer-events-none fixed z-10 -translate-x-1/2 -translate-y-full"
              style={{
                left: `${bubble.screenX}%`,
                top: `${bubble.screenY}%`,
                opacity: bubble.opacity,
              }}
            >
              <div
                className={`rounded-xl border shadow-xl ${
                  isPhone ? 'max-w-[160px] px-2 py-1' : 'max-w-[230px] px-3 py-1.5'
                } ${borderClass}`}
                style={{ backgroundColor: 'rgba(9, 13, 22, 0.92)' }}
              >
                <div
                  className={`font-bold tracking-wide uppercase ${
                    isPhone ? 'text-[8.5px]' : 'text-[10px]'
                  } ${nameColor}`}
                >
                  {bubble.speakerName}
                </div>
                <div
                  className={`font-semibold leading-snug ${
                    isPhone ? 'text-[10px]' : 'text-[11px] sm:text-xs'
                  }`}
                >
                  “{bubble.text}”
                </div>
              </div>
              <div
                className="mx-auto h-0 w-0 border-x-[6px] border-t-[7px] border-x-transparent"
                style={{ borderTopColor: 'rgba(9, 13, 22, 0.92)' }}
              />
            </div>
          );
        })}

        {/* Bottom Letterbox Bar + Centered Dialogue Subtitle */}
        <div
          className={`pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-center justify-center ${
            isPhone ? 'min-h-10 px-3 py-1.5' : 'min-h-14 sm:min-h-16 px-4 py-2.5'
          }`}
          style={{ backgroundColor: 'rgba(4, 6, 11, 0.96)' }}
        >
          {hud.activeSubtitle && (
            <div
              className={`max-w-xl text-center font-medium text-white ${
                isPhone ? 'text-[11px] leading-snug' : 'text-xs sm:text-sm'
              }`}
            >
              <span
                className={`mr-1.5 font-bold ${
                  hud.activeSubtitle.tone === 'police'
                    ? 'text-blue-400'
                    : hud.activeSubtitle.tone === 'gangster'
                      ? 'text-red-400'
                      : hud.activeSubtitle.tone === 'angry' ||
                          hud.activeSubtitle.tone === 'panicked'
                        ? 'text-amber-400'
                        : 'text-emerald-400'
                }`}
              >
                {hud.activeSubtitle.speakerName}:
              </span>
              <span>“{hud.activeSubtitle.text}”</span>
            </div>
          )}
        </div>

        {/* End-of-Cutscene Fade to Black */}
        {hud.introFadeOpacity > 0.005 && (
          <div
            className="pointer-events-none fixed inset-0 z-50 bg-black"
            style={{ opacity: Math.max(0, Math.min(1, hud.introFadeOpacity)) }}
          />
        )}
      </>
    );
  }

  return (
    <div
      className={`pointer-events-none fixed inset-0 z-10 flex flex-col justify-between ${
        isPhone ? 'p-1.5' : 'p-3 sm:p-5'
      }`}
    >
      {/* Top Row: Title + Time/Weather + Touch/Audio Toggles on Left, Wanted/Cash/Vitals on Right */}
      <div className={`flex items-start justify-between ${isPhone ? 'gap-1.5' : 'gap-3'}`}>
        <div className={`flex flex-col items-start min-w-0 ${isPhone ? 'gap-1' : 'gap-2.5'}`}>
          {/* Top-Left Title, Time & Weather Controls, Touch Pad Toggle & Audio Toggle */}
          <div
            className={`pointer-events-auto flex flex-wrap items-center border border-white/10 shadow-lg ${
              isPhone
                ? 'gap-1.5 rounded-lg px-2 py-1'
                : 'gap-2 sm:gap-2.5 rounded-xl px-3 py-2 sm:px-3.5 sm:py-2.5'
            }`}
            style={{ backgroundColor: 'rgba(9, 13, 22, 0.84)' }}
          >
            <div className="min-w-0">
              <h1
                className={`font-display font-bold tracking-wide text-white leading-tight ${
                  isPhone ? 'text-[11px]' : 'text-sm sm:text-base'
                }`}
              >
                San Palma Bay
              </h1>
              <div
                className={`flex items-center gap-1 text-slate-300 ${
                  isPhone ? 'max-w-[168px] truncate text-[9px]' : 'gap-1.5 text-[11px] sm:text-xs'
                }`}
              >
                <span className="truncate">{hud.district}</span>
                <span aria-hidden="true">·</span>
                <span className="shrink-0">{LOCOMOTION_LABELS[hud.locomotion]}</span>
              </div>
            </div>

            <div className={`flex items-center ${isPhone ? 'gap-1' : 'gap-1.5'}`}>
              <button
                type="button"
                onClick={onCycleTime}
                title="Cycle Time of Day (U)"
                aria-label={`Time ${hud.timeString} (${hud.timePhase}), click to advance`}
                className={`flex items-center rounded-lg border border-white/10 bg-white/5 font-medium text-slate-100 transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                  isPhone
                    ? 'h-6.5 gap-1 px-1.5 text-[9.5px]'
                    : touchControls
                      ? 'h-10 sm:h-11 gap-1.5 px-3 text-xs'
                      : 'h-8 sm:h-9 gap-1.5 px-2.5 text-[11px] sm:text-xs'
                }`}
              >
                {hud.isNight ? (
                  <Moon className={isPhone ? 'h-3 w-3 text-indigo-300' : 'h-4 w-4 text-indigo-300'} />
                ) : (
                  <Sun className={isPhone ? 'h-3 w-3 text-amber-300' : 'h-4 w-4 text-amber-300'} />
                )}
                <span className="tabular-nums">{hud.timeString}</span>
              </button>

              <button
                type="button"
                onClick={onCycleWeather}
                title="Cycle Dynamic Weather (I)"
                aria-label={`Weather ${hud.weatherLabel}, click to change`}
                className={`flex items-center justify-center rounded-lg border border-white/10 bg-white/5 font-medium text-slate-100 transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                  isPhone
                    ? 'h-6.5 w-6.5'
                    : touchControls
                      ? 'h-10 sm:h-11 gap-1.5 px-3 text-xs'
                      : 'h-8 sm:h-9 gap-1.5 px-2.5 text-[11px] sm:text-xs'
                }`}
              >
                <WeatherIcon weather={hud.weather} />
                {!isPhone && <span className="hidden sm:inline">{hud.weatherLabel}</span>}
              </button>

              <button
                type="button"
                onClick={onToggleFirstPerson}
                aria-pressed={hud.firstPerson}
                aria-label={hud.firstPerson ? 'Switch to Third Person View' : 'Switch to First Person View'}
                title="Toggle First Person View (V)"
                className={`flex items-center rounded-lg border font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 ${
                  isPhone
                    ? 'h-6.5 gap-1 px-1.5 text-[9.5px]'
                    : touchControls
                      ? 'h-10 sm:h-11 gap-1.5 px-3 text-xs'
                      : 'h-8 sm:h-9 gap-1.5 px-2 sm:px-2.5 text-[11px] sm:text-xs'
                } ${
                  hud.firstPerson
                    ? 'border-amber-400/75 bg-amber-500/25 text-amber-100'
                    : 'border-white/10 bg-white/5 text-slate-100 hover:bg-white/15'
                }`}
              >
                <Eye className={isPhone ? 'h-3 w-3 text-amber-300' : 'h-4 w-4 text-amber-300'} />
                <span>
                  {isPhone
                    ? hud.firstPerson
                      ? '1st'
                      : '3rd'
                    : hud.firstPerson
                      ? '1st Person'
                      : '3rd Person'}
                </span>
                {!touchControls && (
                  <span className="text-[10px] text-slate-400">[V]</span>
                )}
              </button>

              {!hud.inVehicle && !hud.inHelicopterGunner && (
                <button
                  type="button"
                  onClick={onToggleCrouch}
                  aria-pressed={hud.crouched}
                  aria-label={hud.crouched ? 'Stand Up' : 'Crouch'}
                  title="Toggle Crouch (Ctrl or C)"
                  className={`flex items-center justify-center rounded-lg border font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 ${
                    isPhone
                      ? 'h-6.5 w-6.5'
                      : touchControls
                        ? 'h-10 sm:h-11 gap-1.5 px-3 text-xs'
                        : 'h-8 sm:h-9 gap-1.5 px-2 sm:px-2.5 text-[11px] sm:text-xs'
                  } ${
                    hud.crouched
                      ? 'border-cyan-400/75 bg-cyan-500/25 text-cyan-100'
                      : 'border-white/10 bg-white/5 text-slate-100 hover:bg-white/15'
                  }`}
                >
                  <ArrowDownToLine className={isPhone ? 'h-3 w-3 text-cyan-300' : 'h-4 w-4 text-cyan-300'} />
                  {!isPhone && <span>Crouch</span>}
                  {!touchControls && (
                    <span className="text-[10px] text-slate-400">[C]</span>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={onToggleTouchControls}
                aria-label={touchControls ? 'Hide touch controls' : 'Show touch controls'}
                title={touchControls ? 'Hide Touch Controls' : 'Show Touch Controls'}
                className={`flex items-center justify-center rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 ${
                  isPhone
                    ? 'h-6.5 w-6.5'
                    : touchControls
                      ? 'h-10 w-10 sm:h-11 sm:w-11'
                      : 'h-8 w-8 sm:h-9 sm:w-9'
                } ${
                  touchControls
                    ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200'
                    : 'border-white/10 bg-white/5 text-slate-200 hover:bg-white/15'
                }`}
              >
                <Gamepad2 className={isPhone ? 'h-3.5 w-3.5' : touchControls ? 'h-5 w-5' : 'h-4 w-4'} />
              </button>

              <button
                type="button"
                onClick={onTogglePhone}
                aria-label={hud.phoneOpen ? 'Close phone' : 'Open phone'}
                title="Open Smartphone & Camera (P)"
                className={`relative flex items-center justify-center rounded-lg border font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 ${
                  isPhone
                    ? 'h-6.5 w-6.5'
                    : touchControls
                      ? 'h-10 sm:h-11 gap-1.5 px-3 text-xs'
                      : 'h-8 sm:h-9 gap-1.5 px-2 sm:px-2.5 text-[11px] sm:text-xs'
                } ${
                  hud.phoneOpen
                    ? 'border-sky-400/70 bg-sky-500/25 text-sky-100'
                    : 'border-white/10 bg-white/5 text-slate-100 hover:bg-white/15'
                }`}
              >
                <Smartphone className={isPhone ? 'h-3.5 w-3.5 text-sky-300' : touchControls ? 'h-4.5 w-4.5 text-sky-300' : 'h-4 w-4 text-sky-300'} />
                {!isPhone && <span className="hidden sm:inline">Phone</span>}
                {!touchControls && (
                  <span className="text-[10px] text-slate-400">[P]</span>
                )}
                {hud.activeRobberyStore && (
                  <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-amber-400 ring-2 ring-slate-950" />
                )}
              </button>

              <button
                type="button"
                onClick={onToggleMute}
                aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                className={`flex items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-200 transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                  isPhone
                    ? 'h-6.5 w-6.5'
                    : touchControls
                      ? 'h-10 w-10 sm:h-11 sm:w-11'
                      : 'h-8 w-8 sm:h-9 sm:w-9'
                }`}
              >
                {muted ? (
                  <VolumeX className={isPhone ? 'h-3.5 w-3.5' : touchControls ? 'h-5 w-5' : 'h-4 w-4'} />
                ) : (
                  <Volume2 className={isPhone ? 'h-3.5 w-3.5' : touchControls ? 'h-5 w-5' : 'h-4 w-4'} />
                )}
              </button>
            </div>
          </div>

          {/* Multiplayer Room Status Bar + Collapsible Chat */}
          {hud.multiplayerActive && (
            <div className="pointer-events-auto flex flex-col items-start gap-1.5">
              <div
                className={`flex flex-wrap items-center border border-cyan-400/35 shadow-lg ${
                  isPhone ? 'gap-1.5 rounded-lg px-2 py-1 text-[9.5px]' : 'gap-2 rounded-xl px-3 py-1.5 text-xs'
                }`}
                style={{ backgroundColor: 'rgba(9, 13, 22, 0.88)' }}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    hud.multiplayerConnected ? 'bg-emerald-400' : 'bg-rose-400 animate-pulse'
                  }`}
                />
                <span className="font-mono font-bold tracking-wider text-cyan-300">
                  {hud.multiplayerServerCode}
                </span>
                <button
                  type="button"
                  onClick={handleCopyServerCode}
                  title="Copy Room Code"
                  className="flex items-center gap-1 rounded border border-white/15 bg-white/5 px-1.5 py-0.5 text-[10px] font-semibold text-slate-200 hover:bg-white/15"
                >
                  {copiedRoomCode ? (
                    <Check className="h-3 w-3 text-emerald-400" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  {!isPhone && <span>{copiedRoomCode ? 'Copied' : 'Code'}</span>}
                </button>
                <span className="flex items-center gap-1 font-semibold text-slate-200 tabular-nums">
                  <Users className="h-3 w-3 text-cyan-300" />
                  <span>{hud.multiplayerOnlineCount}</span>
                </span>
                {!isPhone && (
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                      hud.multiplayerLastAutosaveAt
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-amber-500/15 text-amber-200'
                    }`}
                  >
                    {hud.multiplayerLastAutosaveAt ? 'Room Autosaved' : 'Save at $2,000+'}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setLeaderboardOpen((prev) => !(prev ?? !isPhone))}
                  title="Toggle Room Leaderboard"
                  className={`flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold transition-colors ${
                    isLeaderboardOpen
                      ? 'border-amber-400 bg-amber-500/25 text-amber-100'
                      : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/15'
                  }`}
                >
                  <Trophy className="h-3 w-3 text-amber-300" />
                  <span>
                    {isPhone
                      ? selfLeaderboardRank > 0
                        ? `#${selfLeaderboardRank}`
                        : 'Top'
                      : 'Leaderboard'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setChatOpen((prev) => !prev)}
                  className={`flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold transition-colors ${
                    chatOpen
                      ? 'border-cyan-400 bg-cyan-500/25 text-cyan-100'
                      : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/15'
                  }`}
                >
                  <MessageSquare className="h-3 w-3" />
                  <span>Chat</span>
                </button>
                <button
                  type="button"
                  onClick={onLeaveMultiplayer}
                  title="Leave Multiplayer Room"
                  className="flex items-center gap-1 rounded border border-rose-400/40 bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-rose-200 hover:bg-rose-500/30"
                >
                  <LogOut className="h-3 w-3" />
                  {!isPhone && <span>Leave</span>}
                </button>
              </div>

              {isLeaderboardOpen && hud.multiplayerLeaderboard.length > 0 && (
                <div
                  className={`flex flex-col border border-amber-400/35 shadow-2xl ${
                    isPhone ? 'w-56 rounded-lg p-2' : 'w-72 rounded-xl p-2.5'
                  }`}
                  style={{ backgroundColor: 'rgba(9, 13, 22, 0.9)' }}
                >
                  <div className="mb-1.5 flex items-center justify-between border-b border-white/10 pb-1">
                    <div className="flex items-center gap-1.5">
                      <Trophy className="h-3.5 w-3.5 text-amber-300" />
                      <span className="text-[10px] font-bold tracking-wider uppercase text-amber-200">
                        Room Leaderboard
                      </span>
                    </div>
                    <span className="text-[10px] font-semibold text-slate-400 tabular-nums">
                      {hud.multiplayerLeaderboard.length} Online
                    </span>
                  </div>
                  <div className="max-h-36 overflow-y-auto flex flex-col gap-1 pr-0.5">
                    {hud.multiplayerLeaderboard.map((entry, idx) => {
                      const rank = idx + 1;
                      const dotColor =
                        entry.character === 'miggy'
                          ? '#f43f5e'
                          : entry.character === 'zach'
                            ? '#10b981'
                            : '#38bdf8';
                      return (
                        <div
                          key={entry.id}
                          className={`flex items-center justify-between gap-2 rounded-lg px-2 py-1 text-[11px] ${
                            entry.isSelf
                              ? 'border border-cyan-400/40 bg-cyan-500/15'
                              : 'bg-white/5'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-1.5">
                            <span
                              className={`w-4 shrink-0 font-mono text-[10px] font-bold tabular-nums ${
                                rank === 1
                                  ? 'text-amber-300'
                                  : rank === 2
                                    ? 'text-slate-200'
                                    : rank === 3
                                      ? 'text-amber-500'
                                      : 'text-slate-400'
                              }`}
                            >
                              #{rank}
                            </span>
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: dotColor }}
                            />
                            <span className="truncate font-semibold text-white">
                              {entry.name}
                            </span>
                            {entry.isSelf && (
                              <span className="shrink-0 rounded bg-cyan-400/20 px-1 py-0.2 text-[8.5px] font-bold uppercase text-cyan-200">
                                You
                              </span>
                            )}
                          </div>
                          <div className="flex shrink-0 items-center gap-2 font-mono text-[10px] tabular-nums">
                            <span className="font-bold text-emerald-300">
                              ${entry.cash.toLocaleString()}
                            </span>
                            <span className="text-amber-300/90">
                              {entry.respect} RP
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {chatOpen && (
                <div
                  className={`flex flex-col border border-cyan-400/30 shadow-2xl ${
                    isPhone ? 'w-56 rounded-lg p-2' : 'w-72 rounded-xl p-2.5'
                  }`}
                  style={{ backgroundColor: 'rgba(9, 13, 22, 0.92)' }}
                >
                  <div className="max-h-32 overflow-y-auto flex flex-col gap-1 pr-1">
                    {hud.multiplayerChat.map((m) => (
                      <div key={m.id} className="text-[11px] leading-snug">
                        <span
                          className={`font-bold ${
                            m.isSystem ? 'text-cyan-300' : 'text-amber-300'
                          }`}
                        >
                          {m.senderName}:
                        </span>{' '}
                        <span className={m.isSystem ? 'text-slate-300' : 'text-white'}>
                          {m.text}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-2 flex items-center gap-1.5">
                    <input
                      type="text"
                      maxLength={160}
                      value={chatDraft}
                      onChange={(e) => setChatDraft(e.target.value)}
                      onKeyDown={(e) => {
                        e.stopPropagation();
                        if (e.key === 'Enter') {
                          handleSubmitChat();
                        } else if (e.key === 'Escape') {
                          setChatOpen(false);
                        }
                      }}
                      placeholder="Message room..."
                      className="min-w-0 flex-1 rounded border border-white/15 bg-slate-950/90 px-2 py-1 text-xs text-white outline-none focus:border-cyan-400"
                    />
                    <button
                      type="button"
                      onClick={handleSubmitChat}
                      aria-label="Send message"
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-cyan-400 text-slate-950 hover:bg-cyan-300"
                    >
                      <Send className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Active Mission Objective Banner */}
          {hud.missionObjective && !hud.wasted && (
            <div
              className={`pointer-events-none border border-amber-400/45 shadow-lg ${
                isPhone
                  ? 'max-w-[188px] rounded-lg px-2 py-1'
                  : 'max-w-xs sm:max-w-sm rounded-xl px-3.5 py-2'
              }`}
              style={{ backgroundColor: 'rgba(9, 13, 22, 0.88)' }}
            >
              {hud.missionTitle && (
                <div
                  className={`font-bold tracking-wider uppercase text-amber-300 ${
                    isPhone ? 'text-[8.5px]' : 'text-[10px]'
                  }`}
                >
                  {hud.missionTitle}
                </div>
              )}
              <div
                className={`mt-0.5 font-semibold text-white ${
                  isPhone ? 'text-[10px] leading-tight' : 'text-xs sm:text-[13px] leading-snug'
                }`}
              >
                {hud.missionObjective}
              </div>
            </div>
          )}

          {/* In Mobile/Touch mode, place radar minimap under top-left header like GTA SA Mobile */}
          {touchControls && (
            <div className="shrink-0">
              <Minimap
                size={isPhone ? 72 : 112}
                playerX={hud.playerX}
                playerZ={hud.playerZ}
                playerHeading={hud.playerHeading}
                wantedFlashing={hud.wantedFlashing}
                wantedLevel={hud.wantedLevel}
                blips={hud.blips}
              />
            </div>
          )}
        </div>

        {/* Top-Right GTA Stats: Character Badge, Wanted Stars, Cash, Health & Stamina */}
        <div className={`flex flex-col items-end shrink-0 ${isPhone ? 'gap-1' : 'gap-2'}`}>
          <div
            className={`flex flex-col items-end border border-white/10 shadow-lg ${
              isPhone
                ? 'gap-1 rounded-lg px-2 py-1.5'
                : 'gap-1.5 sm:gap-2 rounded-xl px-3 py-2.5 sm:px-4 sm:py-3'
            }`}
            style={{ backgroundColor: 'rgba(9, 13, 22, 0.84)' }}
          >
            {/* Active Character Badge (clickable to open Character Wheel) */}
            {activeCharacterProfile && (
              <button
                type="button"
                onClick={() => onSetCharacterWheelOpen(!hud.characterWheelOpen)}
                title="Switch Character (G)"
                aria-label={`Playing as ${hud.activeCharacterName}. Click to switch character`}
                className={`pointer-events-auto flex w-full items-center justify-between border border-white/10 bg-white/5 text-left transition-colors hover:border-cyan-400/60 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                  isPhone ? 'gap-1 rounded-md px-1.5 py-0.5' : 'gap-2 rounded-lg px-2 py-1'
                }`}
              >
                <div className={`flex items-center min-w-0 ${isPhone ? 'gap-1.5' : 'gap-2'}`}>
                  <CharacterPortrait
                    character={activeCharacterProfile}
                    className={isPhone ? 'h-4.5 w-4.5 shrink-0' : 'h-6 w-6 shrink-0'}
                  />
                  <div className="leading-tight min-w-0">
                    <div
                      className={`truncate font-extrabold tracking-wide text-white ${
                        isPhone ? 'text-[10px]' : 'text-[11px] sm:text-xs'
                      }`}
                    >
                      {hud.activeCharacterName}
                    </div>
                    {!isPhone && (
                      <div
                        className="truncate text-[9px] font-semibold uppercase tracking-wider"
                        style={{ color: activeCharacterProfile.accentColor }}
                      >
                        {activeCharacterProfile.title}
                      </div>
                    )}
                  </div>
                </div>
                {!touchControls && (
                  <span className="shrink-0 text-[10px] font-semibold text-slate-400">
                    [G]
                  </span>
                )}
              </button>
            )}

            {/* Wanted Stars */}
            <div
              className={`flex items-center ${isPhone ? 'gap-0.5' : 'gap-1'}`}
              aria-label={`Wanted level ${hud.wantedLevel} of 5`}
            >
              {[1, 2, 3, 4, 5].map((star) => {
                const active = star <= hud.wantedLevel;
                return (
                  <Star
                    key={star}
                    className={`transition-opacity ${
                      isPhone ? 'h-2.5 w-2.5' : 'h-3.5 w-3.5 sm:h-4 sm:w-4'
                    } ${
                      active
                        ? hud.wantedFlashing
                          ? 'fill-amber-400 text-amber-400 opacity-85'
                          : 'fill-amber-400 text-amber-400'
                        : 'text-slate-600'
                    }`}
                  />
                );
              })}
            </div>

            {/* Cash & Respect */}
            <div
              className={`font-display font-bold tracking-tight text-emerald-400 tabular-nums leading-none ${
                isPhone ? 'text-sm' : 'text-lg sm:text-xl'
              }`}
            >
              ${hud.cash.toLocaleString()}
            </div>
            <div
              className={`font-bold tracking-wider uppercase text-amber-300 tabular-nums leading-none ${
                isPhone ? 'text-[8.5px]' : 'text-[10px]'
              }`}
            >
              Respect {hud.respect}
            </div>

            {/* Health & Stamina Bars */}
            <div
              className={`flex flex-col ${
                isPhone ? 'w-22 gap-0.5 pt-0' : 'w-28 sm:w-40 gap-1.5 pt-0.5'
              }`}
            >
              <div className={`flex items-center ${isPhone ? 'gap-1' : 'gap-1.5 sm:gap-2'}`}>
                <span
                  className={`font-medium text-slate-300 ${
                    isPhone ? 'w-5 text-[8.5px]' : 'w-6 text-[10px] sm:text-[11px]'
                  }`}
                >
                  HP
                </span>
                <div
                  className={`flex-1 overflow-hidden rounded-sm bg-slate-800 ${
                    isPhone ? 'h-1.5' : 'h-2'
                  }`}
                >
                  <div
                    className="h-full bg-emerald-500 transition-[width] duration-150"
                    style={{ width: `${healthPct}%` }}
                  />
                </div>
              </div>
              <div className={`flex items-center ${isPhone ? 'gap-1' : 'gap-1.5 sm:gap-2'}`}>
                <span
                  className={`font-medium text-slate-300 ${
                    isPhone ? 'w-5 text-[8.5px]' : 'w-6 text-[10px] sm:text-[11px]'
                  }`}
                >
                  STM
                </span>
                <div
                  className={`flex-1 overflow-hidden rounded-sm bg-slate-800 ${
                    isPhone ? 'h-1' : 'h-1.5'
                  }`}
                >
                  <div
                    className="h-full bg-sky-400 transition-[width] duration-100"
                    style={{ width: `${Math.max(0, Math.min(100, hud.stamina))}%` }}
                  />
                </div>
              </div>
              <div
                className={`flex items-center ${isPhone ? 'gap-1' : 'gap-1.5 sm:gap-2'}`}
                title={`Visible Abs: ${hud.fitnessLevel}% · Punch Power: ${hud.punchPowerMultiplier}x`}
              >
                <span
                  className={`font-medium text-orange-300 ${
                    isPhone ? 'w-5 text-[8.5px]' : 'w-6 text-[10px] sm:text-[11px]'
                  }`}
                >
                  ABS
                </span>
                <div
                  className={`flex-1 overflow-hidden rounded-sm bg-slate-800 ${
                    isPhone ? 'h-1' : 'h-1.5'
                  }`}
                >
                  <div
                    className="h-full bg-orange-400 transition-[width] duration-150"
                    style={{ width: `${Math.max(0, Math.min(100, hud.fitnessLevel))}%` }}
                  />
                </div>
              </div>
              <div
                className={`flex justify-end font-semibold text-orange-300/90 tabular-nums ${
                  isPhone ? 'text-[8px]' : 'text-[9px]'
                }`}
              >
                Punch {hud.punchPowerMultiplier.toFixed(2)}x
              </div>
            </div>
          </div>

          {/* Equipped Weapon & Aim Toggle Button (On Foot & Drive-By in Car) */}
          {hud.inHelicopterGunner ? (
            <div
              className={`pointer-events-none flex items-center gap-2 border border-emerald-400/50 text-right shadow-lg ${
                isPhone ? 'rounded-lg px-2 py-1' : 'rounded-xl px-3 py-1.5'
              }`}
              style={{ backgroundColor: 'rgba(9, 13, 22, 0.88)' }}
            >
              <div className="flex flex-col items-end leading-tight">
                <span
                  className={`font-extrabold tracking-wide text-emerald-300 uppercase ${
                    isPhone ? 'text-[9.5px]' : 'text-[11px]'
                  }`}
                >
                  {isPhone ? 'M134 Gunner' : 'Army Helicopter M134'}
                </span>
                <span
                  className={`font-semibold text-slate-200 tabular-nums ${
                    isPhone ? 'text-[8.5px]' : 'text-[10px]'
                  }`}
                >
                  Heavy MG · ∞
                </span>
              </div>
            </div>
          ) : (
            activeWeapon && !hud.inAircraft && (
            <div className={`pointer-events-auto flex items-center ${isPhone ? 'gap-1' : 'gap-2'}`}>
              {(isFirearm || hud.inVehicle) && (
                <button
                  type="button"
                  onClick={onToggleAim}
                  title={
                    hud.inVehicle
                      ? 'Toggle Drive-By Aim (Z or Right Click)'
                      : 'Toggle Aim Down Sights (Z or Right Click)'
                  }
                  aria-label={hud.isAiming ? 'Exit Aim Mode' : 'Enter Aim Mode'}
                  aria-pressed={hud.isAiming}
                  className={`flex items-center border font-bold shadow-lg transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 ${
                    isPhone
                      ? 'gap-1 rounded-lg px-2 py-1 text-[9.5px]'
                      : touchControls
                        ? 'gap-2 rounded-xl px-4 py-2.5 text-xs'
                        : 'gap-1.5 rounded-xl px-3 py-2 text-[11px]'
                  } ${
                    hud.isAiming
                      ? 'border-amber-400 bg-amber-500/35 text-amber-100'
                      : 'border-white/10 text-slate-200 hover:border-amber-400/50 hover:text-white'
                  }`}
                  style={
                    hud.isAiming
                      ? undefined
                      : { backgroundColor: 'rgba(9, 13, 22, 0.84)' }
                  }
                >
                  <Focus className={isPhone ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
                  <span>{hud.isAiming ? 'AIM ON' : hud.inVehicle ? 'DRIVE-BY' : 'AIM'}</span>
                  {!touchControls && (
                    <span className="text-[10px] font-medium text-slate-400">[Z]</span>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => onSetWeaponWheelOpen(!hud.weaponWheelOpen)}
                title="Open Weapon Wheel (Q or Tab)"
                aria-label={`Equipped ${activeWeapon.name}, click to open weapon wheel`}
                className={`flex items-center border border-white/10 text-right shadow-lg transition-colors hover:border-amber-400/50 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                  isPhone ? 'gap-1.5 rounded-lg px-2 py-1' : 'gap-2.5 rounded-xl px-3 py-1.5'
                }`}
                style={{ backgroundColor: 'rgba(9, 13, 22, 0.84)' }}
              >
                <WeaponSilhouette
                  id={activeWeapon.id}
                  className={isPhone ? 'h-4 w-7 text-amber-300' : 'h-6 w-11 text-amber-300'}
                />
                <div className="flex flex-col items-end leading-tight">
                  <span
                    className={`font-bold text-white ${
                      isPhone ? 'text-[9.5px]' : 'text-[11px]'
                    }`}
                  >
                    {activeWeapon.shortName}
                  </span>
                  <span
                    className={`font-semibold tabular-nums text-slate-300 ${
                      isPhone ? 'text-[8.5px]' : 'text-[10px]'
                    }`}
                  >
                    {hud.reloading
                      ? 'RELOAD...'
                      : activeWeapon.infiniteAmmo
                        ? isPhone
                          ? 'MELEE'
                          : 'MELEE · [Q]'
                        : isPhone
                          ? `${activeWeapon.clipAmmo}/${activeWeapon.reserveAmmo}`
                          : `${activeWeapon.clipAmmo} / ${activeWeapon.reserveAmmo} · [Q]`}
                  </span>
                </div>
              </button>
            </div>
            )
          )}

          {touchControls && hud.inVehicle && !hud.wasted && (
            <div className={`flex flex-col items-end ${isPhone ? 'gap-1' : 'gap-2'}`}>
              <div
                className={`flex flex-col items-end border border-white/10 shadow-lg ${
                  isPhone ? 'rounded-lg px-2 py-1' : 'rounded-xl px-3 py-2'
                }`}
                style={{ backgroundColor: 'rgba(9, 13, 22, 0.84)' }}
              >
                <div
                  className={`font-medium text-slate-300 truncate ${
                    isPhone ? 'max-w-[116px] text-[9px]' : 'text-[11px]'
                  }`}
                >
                  {hud.vehicleName}
                </div>
                <div className="flex items-baseline gap-1">
                  <span
                    className={`font-display font-extrabold text-white tabular-nums leading-none ${
                      isPhone ? 'text-base' : 'text-2xl'
                    }`}
                  >
                    {hud.speedKmh}
                  </span>
                  <span
                    className={`font-semibold text-slate-400 ${
                      isPhone ? 'text-[8.5px]' : 'text-[10px]'
                    }`}
                  >
                    KM/H
                  </span>
                </div>
                {hud.inAircraft && (
                  <div
                    className={`mt-0.5 font-semibold text-sky-300 tabular-nums ${
                      isPhone ? 'text-[8.5px]' : 'text-[10px]'
                    }`}
                  >
                    ALT {hud.altitudeMeters}m · {hud.aircraftAirborne ? 'AIRBORNE' : 'TAXI'}
                  </div>
                )}
              </div>
              <RadioHudWidget
                station={hud.radioStation}
                compact
                isPhone={isPhone}
                onSelectStation={onSelectRadioStation}
                onCycleStation={onCycleRadioStation}
                onTogglePower={onToggleRadioPower}
              />
            </div>
          )}
        </div>
      </div>

      {/* Center Reticle Crosshair when holding a firearm OR manning Helicopter M134 */}
      {!hud.wasted &&
        !hud.inAircraft &&
        !hud.phoneOpen &&
        !hud.weaponWheelOpen &&
        !hud.characterWheelOpen &&
        (isFirearm || hud.inHelicopterGunner) &&
        hud.locomotion !== 'swim' &&
        hud.locomotion !== 'swimSprint' &&
        hud.locomotion !== 'treadWater' && (
          <div className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center">
            <div className="relative flex items-center justify-center">
              {/* Center dot */}
              <div
                className={`h-1.5 w-1.5 rounded-full ${
                  hud.hitMarkerActive ? 'bg-red-400' : 'bg-white'
                } shadow`}
              />
              {/* 4 crosshair ticks */}
              <div
                className={`absolute h-2.5 w-0.5 rounded-full transition-transform duration-75 ${
                  hud.hitMarkerActive ? 'bg-red-400' : 'bg-white/90'
                }`}
                style={{ transform: `translateY(${hud.isAiming ? -7 : -11}px)` }}
              />
              <div
                className={`absolute h-2.5 w-0.5 rounded-full transition-transform duration-75 ${
                  hud.hitMarkerActive ? 'bg-red-400' : 'bg-white/90'
                }`}
                style={{ transform: `translateY(${hud.isAiming ? 7 : 11}px)` }}
              />
              <div
                className={`absolute h-0.5 w-2.5 rounded-full transition-transform duration-75 ${
                  hud.hitMarkerActive ? 'bg-red-400' : 'bg-white/90'
                }`}
                style={{ transform: `translateX(${hud.isAiming ? -7 : -11}px)` }}
              />
              <div
                className={`absolute h-0.5 w-2.5 rounded-full transition-transform duration-75 ${
                  hud.hitMarkerActive ? 'bg-red-400' : 'bg-white/90'
                }`}
                style={{ transform: `translateX(${hud.isAiming ? 7 : 11}px)` }}
              />
              {hud.reloading && (
                <div
                  className="absolute top-5 whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-amber-300"
                  style={{ backgroundColor: 'rgba(9, 13, 22, 0.85)' }}
                >
                  RELOADING
                </div>
              )}
            </div>
          </div>
        )}

      {/* Radial Weapon Wheel Overlay */}
      {hud.weaponWheelOpen && !hud.characterWheelOpen && !hud.wasted && (
        <WeaponWheel
          weapons={hud.weapons}
          equippedWeapon={hud.equippedWeapon}
          isPhone={isPhone}
          onSelectWeapon={onSelectWeapon}
          onHoverWeapon={onHoverWeapon}
          onClose={() => onSetWeaponWheelOpen(false)}
        />
      )}

      {/* Radial Character Switch Wheel Overlay */}
      {hud.characterWheelOpen && !hud.wasted && (
        <CharacterWheel
          characters={hud.characters}
          activeCharacter={hud.activeCharacter}
          isPhone={isPhone}
          onSelectCharacter={onSelectCharacter}
          onHoverCharacter={onHoverCharacter}
          onClose={() => onSetCharacterWheelOpen(false)}
        />
      )}

      {/* Marcieros Clothes Shop Modal */}
      {hud.clothesShopOpen && !hud.wasted && (
        <ClothesShopModal
          characterName={hud.activeCharacterName}
          cash={hud.cash}
          activeClothing={hud.activeClothing}
          ownedOutfits={hud.ownedOutfits}
          ownedBrands={hud.ownedBrands}
          isPhone={isPhone}
          onClose={onCloseClothesShop}
          onSelectOutfit={onBuyOutfit}
          onSelectBrand={onBuyBrand}
          onSelectShirtColor={onBuyShirtColor}
          onSelectPantsColor={onBuyPantsColor}
        />
      )}

      {/* 3D-Projected Floating NPC Speech Bubbles */}
      {!hud.wasted &&
        hud.speechBubbles.map((bubble) => {
          const borderClass =
            bubble.tone === 'police'
              ? 'border-blue-400/75 text-blue-100'
              : bubble.tone === 'gangster'
                ? 'border-red-500/80 text-slate-100'
                : bubble.tone === 'angry' || bubble.tone === 'panicked'
                  ? 'border-amber-400/75 text-amber-50'
                  : 'border-white/25 text-white';
          const nameColor =
            bubble.tone === 'police'
              ? 'text-blue-300'
              : bubble.tone === 'gangster'
                ? 'text-red-400'
                : bubble.tone === 'angry' || bubble.tone === 'panicked'
                  ? 'text-amber-300'
                  : 'text-emerald-300';
          return (
            <div
              key={bubble.id}
              className="pointer-events-none fixed z-10 -translate-x-1/2 -translate-y-full"
              style={{
                left: `${bubble.screenX}%`,
                top: `${bubble.screenY}%`,
                opacity: bubble.opacity,
              }}
            >
              <div
                className={`rounded-xl border shadow-xl ${
                  isPhone ? 'max-w-[155px] px-2 py-1' : 'max-w-[210px] px-3 py-1.5'
                } ${borderClass}`}
                style={{ backgroundColor: 'rgba(9, 13, 22, 0.92)' }}
              >
                <div
                  className={`font-bold tracking-wide uppercase ${
                    isPhone ? 'text-[8.5px]' : 'text-[10px]'
                  } ${nameColor}`}
                >
                  {bubble.speakerName}
                </div>
                <div
                  className={`font-medium leading-snug ${
                    isPhone ? 'text-[10px]' : 'text-[11px] sm:text-xs'
                  }`}
                >
                  “{bubble.text}”
                </div>
              </div>
              <div
                className="mx-auto h-0 w-0 border-x-[6px] border-t-[7px] border-x-transparent"
                style={{ borderTopColor: 'rgba(9, 13, 22, 0.92)' }}
              />
            </div>
          );
        })}

      {/* 3D-Projected Remote Multiplayer Nametags */}
      {hud.multiplayerActive &&
        !hud.wasted &&
        hud.remotePlayerTags.map((tag) => {
          if (!tag.visible) return null;
          return (
            <div
              key={tag.id}
              className="pointer-events-none fixed z-10 -translate-x-1/2 -translate-y-full"
              style={{
                left: `${tag.screenX}%`,
                top: `${tag.screenY}%`,
              }}
            >
              <div
                className="flex items-center gap-1 rounded-md border border-cyan-400/60 px-2 py-0.5 text-[10px] font-bold text-cyan-100 shadow-lg whitespace-nowrap"
                style={{ backgroundColor: 'rgba(9, 13, 22, 0.88)' }}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                <span>{tag.name}</span>
              </div>
            </div>
          );
        })}

      {/* Transient Event Toast (Top Center, unobtrusive) */}
      {hud.toastMessage && !hud.wasted && (
        <div
          className={`pointer-events-none fixed left-1/2 -translate-x-1/2 ${
            isPhone ? 'top-13 max-w-[86vw]' : 'top-20'
          }`}
        >
          <div
            className={`rounded-lg border border-amber-400/30 font-semibold tracking-wide text-amber-200 shadow-lg ${
              isPhone
                ? 'px-2.5 py-1 text-[10px] truncate'
                : 'px-4 py-1.5 text-xs whitespace-nowrap'
            }`}
            style={{ backgroundColor: 'rgba(9, 13, 22, 0.88)' }}
          >
            {hud.toastMessage}
          </div>
        </div>
      )}

      {/* Vehicle Radio Station Banner */}
      {hud.inVehicle && hud.radioBannerVisible && !hud.wasted && (
        <RadioNotificationBanner
          station={hud.radioStation}
          hasToastAbove={Boolean(hud.toastMessage)}
          isPhone={isPhone}
        />
      )}

      {/* Mission Passed Reward Banner (Respect + Cash Bonus) */}
      {hud.missionRewardBanner && !hud.wasted && (
        <div
          className={`pointer-events-none fixed inset-x-0 z-30 flex justify-center ${
            isPhone ? 'top-16 px-3' : 'top-24 sm:top-28 px-4'
          }`}
        >
          <div
            className={`flex flex-col items-center border border-amber-400/75 text-center shadow-2xl ${
              isPhone ? 'rounded-xl px-4 py-2.5' : 'rounded-2xl px-7 py-4 sm:px-10 sm:py-5'
            }`}
            style={{ backgroundColor: 'rgba(9, 13, 22, 0.94)' }}
          >
            <div
              className={`font-display font-extrabold tracking-widest uppercase text-amber-400 ${
                isPhone ? 'text-lg' : 'text-2xl sm:text-3xl'
              }`}
            >
              Mission Passed
            </div>
            <div
              className={`mt-1 font-semibold text-white ${
                isPhone ? 'text-[11px]' : 'text-xs sm:text-sm'
              }`}
            >
              {hud.missionRewardBanner.title}
            </div>
            <div
              className={`flex items-center font-extrabold tracking-wide tabular-nums ${
                isPhone ? 'mt-1.5 gap-2 text-xs' : 'mt-2.5 gap-4 text-sm sm:text-base'
              }`}
            >
              <span className="text-amber-300">{hud.missionRewardBanner.respectText}</span>
              <span className="text-slate-500">·</span>
              <span className="text-emerald-400">
                +${hud.missionRewardBanner.cashBonus} Bonus
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Wasted Respawn Modal */}
      {hud.wasted && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/60 p-4">
          <div
            className={`flex flex-col items-center rounded-2xl border border-red-500/40 text-center shadow-2xl ${
              isPhone ? 'gap-2.5 px-6 py-5' : 'gap-4 px-10 py-8'
            }`}
            style={{ backgroundColor: 'rgba(12, 14, 20, 0.94)' }}
          >
            <h2
              className={`font-display font-extrabold tracking-widest text-red-500 ${
                isPhone ? 'text-3xl' : 'text-5xl'
              }`}
            >
              WASTED
            </h2>
            <p className={`max-w-xs text-slate-300 ${isPhone ? 'text-xs' : 'text-sm'}`}>
              You took too much damage in San Palma Bay.
            </p>
            <button
              type="button"
              onClick={onRespawn}
              className={`mt-1 flex items-center gap-2 rounded-lg bg-red-600 font-semibold text-white transition-colors hover:bg-red-500 focus-visible:outline-2 focus-visible:outline-white ${
                isPhone ? 'px-4 py-2 text-xs' : 'px-6 py-2.5 text-sm'
              }`}
            >
              <RotateCcw className="h-4 w-4" />
              <span>Respawn at Beach</span>
            </button>
          </div>
        </div>
      )}

      {/* Desktop Bottom Row (hidden in touch mode so joystick & buttons own the thumb zones) */}
      {!touchControls ? (
        <div className="flex items-end justify-between gap-4">
          {/* Bottom-Left Circular Radar Minimap */}
          <div className="shrink-0">
            <Minimap
              playerX={hud.playerX}
              playerZ={hud.playerZ}
              playerHeading={hud.playerHeading}
              wantedFlashing={hud.wantedFlashing}
              wantedLevel={hud.wantedLevel}
              blips={hud.blips}
            />
          </div>

          {/* Bottom-Center Subtitle, Context Action Prompt + Collapsible Controls Bar */}
          <div className="flex flex-col items-center gap-2">
            {hud.activeSubtitle && !hud.wasted && (
              <div
                className="max-w-lg rounded-lg border border-white/10 px-4 py-1.5 text-center text-xs sm:text-sm font-medium text-white shadow-lg"
                style={{ backgroundColor: 'rgba(9, 13, 22, 0.88)' }}
              >
                <span
                  className={`mr-1.5 font-bold ${
                    hud.activeSubtitle.tone === 'police'
                      ? 'text-blue-400'
                      : hud.activeSubtitle.tone === 'gangster'
                        ? 'text-red-400'
                        : hud.activeSubtitle.tone === 'angry' ||
                            hud.activeSubtitle.tone === 'panicked'
                          ? 'text-amber-400'
                          : 'text-emerald-400'
                  }`}
                >
                  {hud.activeSubtitle.speakerName}:
                </span>
                <span>{hud.activeSubtitle.text}</span>
              </div>
            )}

            {hud.talkChoiceTarget && !hud.wasted && (
              <div
                className="pointer-events-auto flex flex-col items-center gap-2 rounded-xl border border-white/15 px-4 py-2.5 shadow-2xl"
                style={{ backgroundColor: 'rgba(9, 13, 22, 0.94)' }}
              >
                <div className="flex w-full items-center justify-between gap-4 text-[11px] font-semibold tracking-wide text-slate-300">
                  <span>
                    Speak to{' '}
                    <span className="text-white">{hud.talkChoiceTarget.name}</span>
                  </span>
                  <button
                    type="button"
                    onClick={onCancelTalkChoice}
                    className="text-slate-400 transition-colors hover:text-white"
                  >
                    [T] Cancel
                  </button>
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onSelectTalkOption('good')}
                    className="rounded-lg border border-emerald-400/60 bg-emerald-500/20 px-3.5 py-1.5 text-xs font-bold text-emerald-200 transition-colors hover:bg-emerald-500/35"
                  >
                    [1 / Y] Good Talk
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectTalkOption('shit')}
                    className="rounded-lg border border-rose-400/60 bg-rose-500/20 px-3.5 py-1.5 text-xs font-bold text-rose-200 transition-colors hover:bg-rose-500/35"
                  >
                    [2 / N] Talk Shit
                  </button>
                </div>
              </div>
            )}

            {hud.actionPrompt && !hud.wasted && (
              hud.nearGymStation ? (
                <button
                  type="button"
                  onClick={onExercise}
                  className="pointer-events-auto rounded-lg border border-orange-400/70 px-4 py-2 text-sm font-semibold text-orange-200 shadow-lg transition-colors hover:bg-orange-500/25 focus-visible:outline-2 focus-visible:outline-orange-400"
                  style={{ backgroundColor: 'rgba(9, 13, 22, 0.9)' }}
                >
                  {hud.actionPrompt}
                </button>
              ) : hud.nearSavePoint ? (
                <button
                  type="button"
                  onClick={onSaveGame}
                  className="pointer-events-auto rounded-lg border border-cyan-400/75 px-4 py-2 text-sm font-semibold text-cyan-200 shadow-lg transition-colors hover:bg-cyan-500/25 focus-visible:outline-2 focus-visible:outline-cyan-400"
                  style={{ backgroundColor: 'rgba(9, 13, 22, 0.9)' }}
                >
                  {hud.actionPrompt}
                </button>
              ) : hud.nearHospitalAid ? (
                <button
                  type="button"
                  onClick={onHospitalHeal}
                  className="pointer-events-auto rounded-lg border border-emerald-400/80 px-4 py-2 text-sm font-semibold text-emerald-200 shadow-lg transition-colors hover:bg-emerald-500/25 focus-visible:outline-2 focus-visible:outline-emerald-400"
                  style={{ backgroundColor: 'rgba(9, 13, 22, 0.9)' }}
                >
                  {hud.actionPrompt}
                </button>
              ) : hud.nearClothesShop ? (
                <button
                  type="button"
                  onClick={onOpenClothesShop}
                  className="pointer-events-auto rounded-lg border border-amber-400/80 px-4 py-2 text-sm font-semibold text-amber-200 shadow-lg transition-colors hover:bg-amber-500/25 focus-visible:outline-2 focus-visible:outline-amber-400"
                  style={{ backgroundColor: 'rgba(9, 13, 22, 0.9)' }}
                >
                  {hud.actionPrompt}
                </button>
              ) : hud.nearElevatorLabel ? (
                <button
                  type="button"
                  onClick={onUseElevator}
                  className="pointer-events-auto rounded-lg border border-cyan-400/85 px-4 py-2 text-sm font-semibold text-cyan-200 shadow-lg transition-colors hover:bg-cyan-500/25 focus-visible:outline-2 focus-visible:outline-cyan-400"
                  style={{ backgroundColor: 'rgba(9, 13, 22, 0.9)' }}
                >
                  {hud.actionPrompt}
                </button>
              ) : hud.nearLemonadeStand ? (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={onBuyLemonade}
                    className="pointer-events-auto rounded-lg border border-yellow-400/80 px-4 py-2 text-sm font-semibold text-yellow-200 shadow-lg transition-colors hover:bg-yellow-500/25 focus-visible:outline-2 focus-visible:outline-yellow-400"
                    style={{ backgroundColor: 'rgba(9, 13, 22, 0.9)' }}
                  >
                    {hud.actionPrompt}
                  </button>
                  {hud.canInteractKirsMission && (
                    <button
                      type="button"
                      onClick={onTalkNpc}
                      className="pointer-events-auto rounded-lg border border-amber-400/85 px-4 py-2 text-sm font-semibold text-amber-200 shadow-lg transition-colors hover:bg-amber-500/25 focus-visible:outline-2 focus-visible:outline-amber-400"
                      style={{ backgroundColor: 'rgba(9, 13, 22, 0.9)' }}
                    >
                      {hud.kirsMissionStatus === 'active'
                        ? hud.kirsLemonadesSold > 0
                          ? `[T] Collect $100 from Kirsney (${hud.kirsLemonadesSold} sold)`
                          : '[T] Kirsney: Sell Lemonades on Scooter'
                        : hud.kirsMissionStatus === 'completed'
                          ? '[T] Replay Scooter Delivery ($100)'
                          : '[T] Help Kirsney · Scooter Job ($100)'}
                    </button>
                  )}
                </div>
              ) : hud.inVehicle && hud.canInteractKirsMission ? (
                <button
                  type="button"
                  onClick={onTalkNpc}
                  className="pointer-events-auto rounded-lg border border-amber-400/85 px-4 py-2 text-sm font-semibold text-amber-200 shadow-lg transition-colors hover:bg-amber-500/25 focus-visible:outline-2 focus-visible:outline-amber-400"
                  style={{ backgroundColor: 'rgba(9, 13, 22, 0.9)' }}
                >
                  {hud.actionPrompt}
                </button>
              ) : (
                <div
                  className={`rounded-lg border px-4 py-2 text-sm font-semibold shadow-lg ${
                    hud.actionDanger
                      ? 'border-amber-400/60 text-amber-300'
                      : 'border-cyan-400/45 text-white'
                  }`}
                  style={{ backgroundColor: 'rgba(9, 13, 22, 0.9)' }}
                >
                  {hud.actionPrompt}
                </div>
              )
            )}

            <div className="pointer-events-auto flex flex-col items-center">
              <button
                type="button"
                onClick={() => setControlsOpen((prev) => !prev)}
                className="flex items-center gap-1.5 rounded-t-lg border border-b-0 border-white/10 px-3 py-1 text-[11px] font-medium text-slate-300 transition-colors hover:text-white"
                style={{ backgroundColor: 'rgba(9, 13, 22, 0.86)' }}
              >
                {controlsOpen ? (
                  <>
                    <ChevronDown className="h-3.5 w-3.5" />
                    <span>Hide Controls</span>
                  </>
                ) : (
                  <>
                    <ChevronUp className="h-3.5 w-3.5" />
                    <span>Show Controls</span>
                  </>
                )}
              </button>

              {controlsOpen && (
                <div
                  className="hidden md:flex flex-wrap justify-center max-w-[660px] items-center gap-x-2 gap-y-1 rounded-xl border border-white/10 px-3.5 py-2 text-[11px] text-slate-300 shadow-xl"
                  style={{ backgroundColor: 'rgba(9, 13, 22, 0.88)' }}
                >
                  {hud.inHelicopterGunner ? (
                    <>
                      <span>
                        <strong className="font-semibold text-emerald-300">Mouse / Drag</strong> Aim Door Gun
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        <strong className="font-semibold text-amber-300">Hold Click / J / E</strong> Fire Heavy Machine Gun (∞)
                      </span>
                    </>
                  ) : hud.inAircraft ? (
                    <>
                      <span>
                        <strong className="font-semibold text-emerald-300">W / S</strong> Thrust / Brake
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        <strong className="font-semibold text-white">A / D</strong> Steer &amp; Bank
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        <strong className="font-semibold text-sky-300">Space</strong> Pitch Up (Climb)
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        <strong className="font-semibold text-amber-300">Shift / E</strong> Pitch Down (Dive)
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        <strong className="font-semibold text-amber-300">F</strong> Exit / Eject
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        <strong className="font-semibold text-pink-300">N / B</strong> Radio
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        <strong className="font-semibold text-rose-300">0</strong> Radio Off
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        <strong className="font-semibold text-amber-300">V</strong> 1st Person
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        <strong className="font-semibold text-cyan-300">G</strong> Crew
                      </span>
                    </>
                  ) : (
                    <>
                      <span>
                        <strong className="font-semibold text-white">WASD</strong> Move
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        <strong className="font-semibold text-cyan-300">Ctrl / C</strong> Crouch
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        <strong className="font-semibold text-amber-300">V</strong> 1st Person
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        <strong className="font-semibold text-amber-300">Q / Tab</strong> Weapons
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        <strong className="font-semibold text-cyan-300">G</strong> Crew
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        <strong className="font-semibold text-white">J / Click</strong> Fire
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        <strong className="font-semibold text-white">RMB / Z</strong> Aim
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        <strong className="font-semibold text-white">X</strong> Reload
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        <strong className="font-semibold text-white">Space</strong> Jump / Drift
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        <strong className="font-semibold text-amber-300">F</strong> Car / Plane
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        <strong className="font-semibold text-emerald-300">T</strong> Talk
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        <strong className="font-semibold text-white">R</strong> Dive
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        <strong className="font-semibold text-white">U / I</strong> Time / Weather
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        <strong className="font-semibold text-cyan-300">E</strong> Use / Lift
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        <strong className="font-semibold text-sky-300">P</strong> Phone
                      </span>
                      {hud.inVehicle && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>
                            <strong className="font-semibold text-pink-300">N / B</strong> Radio
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            <strong className="font-semibold text-rose-300">0</strong> Radio Off
                          </span>
                        </>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Bottom-Right Vehicle Radio + Speedometer/Altimeter or On-Foot Stance */}
          <div className="flex flex-col items-end gap-2">
            {hud.inVehicle && !hud.wasted && (
              <RadioHudWidget
                station={hud.radioStation}
                onSelectStation={onSelectRadioStation}
                onCycleStation={onCycleRadioStation}
                onTogglePower={onToggleRadioPower}
              />
            )}

            <div
              className="flex min-w-[168px] flex-col items-end rounded-xl border border-white/10 px-4 py-3 shadow-lg"
              style={{ backgroundColor: 'rgba(9, 13, 22, 0.84)' }}
            >
              {hud.inHelicopterGunner ? (
                <>
                  <div className="text-[11px] font-bold tracking-wider uppercase text-emerald-300">
                    ARMY UH-60 GUNNER
                  </div>
                  <div className="font-display mt-0.5 text-lg font-extrabold tracking-wide text-white">
                    Heavy MG · ∞
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-300">
                    Low-Altitude Support
                  </div>
                </>
              ) : hud.inVehicle ? (
                <>
                  <div className="text-xs font-medium text-slate-300 truncate max-w-[160px]">
                    {hud.vehicleName}
                  </div>
                  <div className="mt-0.5 flex items-baseline gap-1.5">
                    <span className="font-display text-3xl font-extrabold tracking-tight text-white tabular-nums leading-none">
                      {hud.speedKmh}
                    </span>
                    <span className="text-xs font-semibold text-slate-400">KM/H</span>
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-[11px] font-medium text-slate-400">
                    {hud.inAircraft ? (
                      <>
                        <span className="font-semibold text-sky-300 tabular-nums">
                          ALT {hud.altitudeMeters}m
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            hud.aircraftAirborne ? 'font-semibold text-emerald-300' : 'text-slate-400'
                          }
                        >
                          {hud.aircraftAirborne ? 'Airborne' : 'Taxi'}
                        </span>
                      </>
                    ) : (
                      <>
                        <span>Gear {hud.gear}</span>
                        {hud.isDrifting && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-amber-400">Drifting</span>
                          </>
                        )}
                      </>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <div className="text-[11px] font-medium text-slate-400">Stance</div>
                  <div className="font-display mt-0.5 text-lg font-bold tracking-wide text-white">
                    {LOCOMOTION_LABELS[hud.locomotion]}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-400">
                    {hud.locomotion === 'swim' ||
                    hud.locomotion === 'swimSprint' ||
                    hud.locomotion === 'treadWater'
                      ? 'San Palma Bay'
                      : 'On Foot'}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Mobile/Touch Mode: Subtitle + Context prompt centered above thumb controls + GTA SA Touch Overlay */
        <>
          {(hud.activeSubtitle || hud.actionPrompt || hud.talkChoiceTarget) && !hud.wasted && !hud.clothesShopOpen && (
            <div
              className={`pointer-events-none fixed left-1/2 z-20 flex -translate-x-1/2 flex-col items-center ${
                isPhone ? 'bottom-28 gap-1' : 'bottom-48 gap-2'
              }`}
            >
              {hud.activeSubtitle && (
                <div
                  className={`rounded-lg border border-white/10 text-center font-medium text-white shadow-lg ${
                    isPhone
                      ? 'max-w-[76vw] px-2.5 py-0.5 text-[10px]'
                      : 'max-w-[72vw] px-3.5 py-1.5 text-xs'
                  }`}
                  style={{ backgroundColor: 'rgba(9, 13, 22, 0.88)' }}
                >
                  <span
                    className={`mr-1 font-bold ${
                      hud.activeSubtitle.tone === 'police'
                        ? 'text-blue-400'
                        : hud.activeSubtitle.tone === 'gangster'
                          ? 'text-red-400'
                          : hud.activeSubtitle.tone === 'angry' ||
                              hud.activeSubtitle.tone === 'panicked'
                            ? 'text-amber-400'
                            : 'text-emerald-400'
                    }`}
                  >
                    {hud.activeSubtitle.speakerName}:
                  </span>
                  <span>{hud.activeSubtitle.text}</span>
                </div>
              )}

              {hud.talkChoiceTarget && (
                <div
                  className={`pointer-events-auto flex flex-col items-center rounded-xl border border-white/15 shadow-2xl ${
                    isPhone ? 'gap-1 px-2.5 py-1.5' : 'gap-2 px-4 py-2.5'
                  }`}
                  style={{ backgroundColor: 'rgba(9, 13, 22, 0.94)' }}
                >
                  <div
                    className={`flex w-full items-center justify-between gap-3 font-semibold text-slate-300 ${
                      isPhone ? 'text-[10px]' : 'text-xs'
                    }`}
                  >
                    <span>
                      Talk to{' '}
                      <span className="text-white">{hud.talkChoiceTarget.name}</span>
                    </span>
                    <button
                      type="button"
                      onClick={onCancelTalkChoice}
                      className="text-slate-400"
                    >
                      Cancel
                    </button>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => onSelectTalkOption('good')}
                      className={`rounded-lg border border-emerald-400/60 bg-emerald-500/20 font-bold text-emerald-200 active:scale-95 ${
                        isPhone ? 'px-2.5 py-1 text-[10.5px]' : 'px-4 py-2 text-sm'
                      }`}
                    >
                      Good Talk
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectTalkOption('shit')}
                      className={`rounded-lg border border-rose-400/60 bg-rose-500/20 font-bold text-rose-200 active:scale-95 ${
                        isPhone ? 'px-2.5 py-1 text-[10.5px]' : 'px-4 py-2 text-sm'
                      }`}
                    >
                      Talk Shit
                    </button>
                  </div>
                </div>
              )}

              {hud.actionPrompt && (
                hud.nearSavePoint ? (
                  <button
                    type="button"
                    onClick={onSaveGame}
                    className={`pointer-events-auto rounded-lg border border-cyan-400/75 font-semibold text-cyan-200 shadow-lg whitespace-nowrap ${
                      isPhone ? 'px-2.5 py-1 text-[10.5px]' : 'px-4 py-2 text-sm'
                    }`}
                    style={{ backgroundColor: 'rgba(9, 13, 22, 0.9)' }}
                  >
                    {hud.actionPrompt}
                  </button>
                ) : hud.nearHospitalAid ? (
                  <button
                    type="button"
                    onClick={onHospitalHeal}
                    className={`pointer-events-auto rounded-lg border border-emerald-400/80 font-semibold text-emerald-200 shadow-lg whitespace-nowrap ${
                      isPhone ? 'px-2.5 py-1 text-[10.5px]' : 'px-4 py-2 text-sm'
                    }`}
                    style={{ backgroundColor: 'rgba(9, 13, 22, 0.9)' }}
                  >
                    {hud.actionPrompt}
                  </button>
                ) : hud.nearClothesShop ? (
                  <button
                    type="button"
                    onClick={onOpenClothesShop}
                    className={`pointer-events-auto touch-manipulation rounded-lg border border-amber-400/80 font-semibold text-amber-200 shadow-lg whitespace-nowrap active:scale-95 ${
                      isPhone ? 'px-3 py-1.5 text-[11px]' : 'px-4 py-2.5 text-sm'
                    }`}
                    style={{ backgroundColor: 'rgba(9, 13, 22, 0.92)' }}
                  >
                    Tap to Open Clothes Shop
                  </button>
                ) : hud.nearElevatorLabel ? (
                  <button
                    type="button"
                    onClick={onUseElevator}
                    className={`pointer-events-auto rounded-lg border border-cyan-400/85 font-semibold text-cyan-200 shadow-lg whitespace-nowrap ${
                      isPhone ? 'px-2.5 py-1 text-[10.5px]' : 'px-4 py-2 text-sm'
                    }`}
                    style={{ backgroundColor: 'rgba(9, 13, 22, 0.9)' }}
                  >
                    {hud.actionPrompt}
                  </button>
                ) : hud.nearLemonadeStand ? (
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={onBuyLemonade}
                      className={`pointer-events-auto rounded-lg border border-yellow-400/80 font-semibold text-yellow-200 shadow-lg whitespace-nowrap ${
                        isPhone ? 'px-2.5 py-1 text-[10.5px]' : 'px-4 py-2 text-sm'
                      }`}
                      style={{ backgroundColor: 'rgba(9, 13, 22, 0.9)' }}
                    >
                      {hud.actionPrompt}
                    </button>
                    {hud.canInteractKirsMission && (
                      <button
                        type="button"
                        onClick={onTalkNpc}
                        className={`pointer-events-auto rounded-lg border border-amber-400/85 font-semibold text-amber-200 shadow-lg whitespace-nowrap ${
                          isPhone ? 'px-2.5 py-1 text-[10.5px]' : 'px-4 py-2 text-sm'
                        }`}
                        style={{ backgroundColor: 'rgba(9, 13, 22, 0.9)' }}
                      >
                        {hud.kirsMissionStatus === 'active'
                          ? hud.kirsLemonadesSold > 0
                            ? `Collect $100 (${hud.kirsLemonadesSold} sold)`
                            : 'Scooter Job'
                          : 'Scooter Job ($100)'}
                      </button>
                    )}
                  </div>
                ) : hud.inVehicle && hud.canInteractKirsMission ? (
                  <button
                    type="button"
                    onClick={onTalkNpc}
                    className={`pointer-events-auto rounded-lg border border-amber-400/85 font-semibold text-amber-200 shadow-lg whitespace-nowrap ${
                      isPhone ? 'px-2.5 py-1 text-[10.5px]' : 'px-4 py-2 text-sm'
                    }`}
                    style={{ backgroundColor: 'rgba(9, 13, 22, 0.9)' }}
                  >
                    {hud.actionPrompt}
                  </button>
                ) : (
                  <div
                    className={`rounded-lg border font-semibold shadow-lg whitespace-nowrap ${
                      isPhone ? 'px-2.5 py-1 text-[10.5px]' : 'px-4 py-2 text-sm'
                    } ${
                      hud.actionDanger
                        ? 'border-amber-400/60 text-amber-300'
                        : 'border-cyan-400/45 text-white'
                    }`}
                    style={{ backgroundColor: 'rgba(9, 13, 22, 0.9)' }}
                  >
                    {hud.actionPrompt}
                  </div>
                )
              )}
            </div>
          )}

          {!hud.wasted && !hud.clothesShopOpen && (
            <MobileControls
              isPhone={isPhone}
              inVehicle={hud.inVehicle}
              inAircraft={hud.inAircraft}
              inHelicopterGunner={hud.inHelicopterGunner}
              canStealCar={Boolean(hud.actionPrompt && !hud.inVehicle && hud.actionPrompt.includes('[F]'))}
              canTalkNpc={hud.canTalkNpc}
              bailOutDanger={hud.actionDanger}
              equippedWeapon={hud.equippedWeapon}
              isAiming={hud.isAiming}
              crouched={hud.crouched}
              activeCharacterName={hud.activeCharacterName}
              nearGymStation={hud.nearGymStation}
              nearSavePoint={hud.nearSavePoint}
              nearLemonadeStand={hud.nearLemonadeStand}
              nearHospitalAid={hud.nearHospitalAid}
              nearClothesShop={hud.nearClothesShop}
              nearElevatorLabel={hud.nearElevatorLabel}
              canInteractKirsMission={hud.canInteractKirsMission}
              kirsMissionStatus={hud.kirsMissionStatus}
              kirsLemonadesSold={hud.kirsLemonadesSold}
              onJoystickChange={onJoystickChange}
              onSprintChange={onSprintChange}
              onFireChange={onFireChange}
              onToggleAim={onToggleAim}
              onToggleCrouch={onToggleCrouch}
              onReload={onReload}
              onToggleWheel={() => onSetWeaponWheelOpen(!hud.weaponWheelOpen)}
              onToggleCharWheel={() => onSetCharacterWheelOpen(!hud.characterWheelOpen)}
              onJump={onJump}
              onInteractCar={onInteractCar}
              onExercise={onExercise}
              onSaveGame={onSaveGame}
              onBuyLemonade={onBuyLemonade}
              onHospitalHeal={onHospitalHeal}
              onOpenClothesShop={onOpenClothesShop}
              onUseElevator={onUseElevator}
              onRagdollDive={onRagdollDive}
              onDriveInputChange={onDriveInputChange}
              onFlightPitchChange={onFlightPitchChange}
              onHorn={onHorn}
              onTalkNpc={onTalkNpc}
            />
          )}
        </>
      )}

      {/* Post-Cutscene Smooth Fade-In Overlay */}
      {hud.introFadeOpacity > 0.005 && (
        <div
          className="pointer-events-none fixed inset-0 z-50 bg-black"
          style={{ opacity: Math.max(0, Math.min(1, hud.introFadeOpacity)) }}
        />
      )}
    </div>
  );
}
