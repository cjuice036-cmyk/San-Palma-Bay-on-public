import { ArrowLeft, FolderOpen, Play, SlidersHorizontal, Volume2, VolumeX } from 'lucide-react';
import { useState } from 'react';
import type { QualityPreset, ResolvedQualityTier, SanPalmaSaveData } from '../game/types';

const MENU_HERO_IMG = '/src/assets/images/menu_san_palma_hero_1795597472999.jpg';

const QUALITY_OPTIONS: { id: QualityPreset; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'low', label: 'Low' },
  { id: 'medium', label: 'Medium' },
  { id: 'high', label: 'High' },
];

const TIER_HINTS: Record<ResolvedQualityTier, string> = {
  low: 'Low · Best for <8 GB RAM & older devices',
  medium: 'Medium · Balanced shadows & frame rate',
  high: 'High · Full shadows, particles & sharp resolution',
};

interface MainMenuProps {
  volume: number;
  muted: boolean;
  touchControls: boolean;
  isPhone?: boolean;
  qualityPreset: QualityPreset;
  resolvedQualityTier: ResolvedQualityTier;
  savedGame: SanPalmaSaveData | null;
  onPlay: () => void;
  onLoadSave: () => void;
  onChangeVolume: (volume: number) => void;
  onToggleMute: () => void;
  onTestVolume: () => void;
  onToggleTouchControls: () => void;
  onChangeQualityPreset: (preset: QualityPreset) => void;
}

export function MainMenu({
  volume,
  muted,
  touchControls,
  isPhone = false,
  qualityPreset,
  resolvedQualityTier,
  savedGame,
  onPlay,
  onLoadSave,
  onChangeVolume,
  onToggleMute,
  onTestVolume,
  onToggleTouchControls,
  onChangeQualityPreset,
}: MainMenuProps) {
  const [view, setView] = useState<'home' | 'settings'>('home');
  const [heroLoaded, setHeroLoaded] = useState(true);
  const volumePct = Math.round(volume * 100);

  return (
    <div className="fixed inset-0 z-40 flex flex-col justify-between overflow-hidden bg-slate-950 text-white select-none">
      {/* Background Key Art + Atmospheric Fallback Gradient */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 75% 28%, rgba(245, 158, 11, 0.28), transparent 48%), radial-gradient(circle at 22% 80%, rgba(14, 116, 144, 0.25), transparent 55%), linear-gradient(135deg, #020617 0%, #0f172a 52%, #451a03 100%)',
        }}
      />
      {heroLoaded && (
        <img
          src={MENU_HERO_IMG}
          alt="San Palma Bay coastal skyline and boulevard at golden hour"
          referrerPolicy="no-referrer"
          onError={() => setHeroLoaded(false)}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
        />
      )}

      {/* Measured Contrast Scrim */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-slate-950/92 via-slate-950/72 to-slate-950/30" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/90 via-transparent to-slate-950/55" />

      {/* Top Margin Spacer / Clean Header Metadata */}
      <header
        className={`relative z-10 flex items-center justify-between ${
          isPhone ? 'px-4 pt-3' : 'px-6 pt-6 sm:px-12 sm:pt-9'
        }`}
      >
        <span
          className={`font-display font-bold tracking-widest uppercase text-amber-300 whitespace-nowrap shrink-0 ${
            isPhone ? 'text-xs' : 'text-sm'
          }`}
        >
          San Palma Bay
        </span>
        <span className="hidden sm:inline text-xs font-medium text-slate-300 whitespace-nowrap shrink-0">
          Ocean Beach · Eastside Industrial · Uptown Skyline
        </span>
      </header>

      {/* Main Content Area */}
      <div
        className={`relative z-10 flex flex-1 items-center ${
          isPhone ? 'px-4 py-3 overflow-y-auto' : 'px-6 py-8 sm:px-12'
        }`}
      >
        {view === 'home' ? (
          <div className="max-w-xl">
            <h1
              className={`font-display font-extrabold tracking-tight text-white leading-[1.05] text-balance ${
                isPhone ? 'text-3xl' : 'text-4xl sm:text-6xl'
              }`}
            >
              San Palma Bay
            </h1>
            <p
              className={`max-w-md text-slate-200 ${
                isPhone
                  ? 'mt-2 text-xs leading-snug'
                  : 'mt-3 text-sm sm:text-base leading-relaxed'
              }`}
            >
              Three crewmates across a sunlit coastal city. Take the wheel, claim your turf, and own every district from Ocean Beach to the airport runway.
            </p>

            <div
              className={`flex flex-col items-start ${
                isPhone ? 'mt-4 gap-2.5' : 'mt-8 gap-4'
              }`}
            >
              {savedGame ? (
                <>
                  <div className={`flex flex-wrap items-center ${isPhone ? 'gap-2' : 'gap-3'}`}>
                    <button
                      type="button"
                      onClick={onLoadSave}
                      className={`flex items-center gap-2 rounded-lg bg-amber-500 font-bold text-slate-950 shadow-xl transition-colors hover:bg-amber-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 whitespace-nowrap shrink-0 ${
                        isPhone
                          ? 'min-h-[40px] px-4 py-2 text-sm'
                          : 'min-h-[48px] px-7 py-3 text-base'
                      }`}
                    >
                      <FolderOpen className="h-4 w-4" />
                      <span>Load Saved Game</span>
                    </button>

                    <button
                      type="button"
                      onClick={onPlay}
                      className={`flex items-center gap-2 rounded-lg border border-white/25 bg-slate-900/80 font-semibold text-white shadow-lg transition-colors hover:border-amber-400/70 hover:text-amber-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 whitespace-nowrap shrink-0 ${
                        isPhone
                          ? 'min-h-[40px] px-4 py-2 text-sm'
                          : 'min-h-[48px] px-6 py-3 text-base'
                      }`}
                    >
                      <Play className="h-4 w-4" />
                      <span>New Game</span>
                    </button>
                  </div>

                  <p
                    className={`font-medium text-slate-300 tabular-nums ${
                      isPhone ? 'text-[11px]' : 'text-xs'
                    }`}
                  >
                    Saved: {savedGame.activeCharacter.toUpperCase()} · {savedGame.district} · $
                    {savedGame.cash.toLocaleString()} · Respect {savedGame.respect}
                  </p>
                </>
              ) : (
                <button
                  type="button"
                  onClick={onPlay}
                  className={`flex items-center gap-2 rounded-lg bg-amber-500 font-bold text-slate-950 shadow-xl transition-colors hover:bg-amber-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 whitespace-nowrap shrink-0 ${
                    isPhone
                      ? 'min-h-[40px] px-6 py-2 text-sm'
                      : 'min-h-[48px] px-8 py-3 text-base'
                  }`}
                >
                  <Play className="h-4 w-4 fill-slate-950" />
                  <span>Play</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setView('settings')}
                className={`group flex items-center gap-2 px-1 font-semibold text-slate-200 transition-colors hover:text-amber-300 focus-visible:outline-2 focus-visible:outline-amber-400 whitespace-nowrap shrink-0 ${
                  isPhone ? 'min-h-[34px] py-1 text-sm' : 'min-h-[42px] py-2 text-base'
                }`}
              >
                <SlidersHorizontal className="h-4 w-4 text-slate-400 transition-colors group-hover:text-amber-300" />
                <span className="underline decoration-white/25 underline-offset-4 transition-colors group-hover:decoration-amber-300">
                  Settings
                </span>
              </button>
            </div>
          </div>
        ) : (
          <div
            className={`w-full max-w-lg rounded-2xl border border-white/15 shadow-2xl ${
              isPhone ? 'max-h-[78dvh] overflow-y-auto p-4' : 'p-6 sm:p-8'
            }`}
            style={{ backgroundColor: 'rgba(9, 13, 22, 0.92)' }}
          >
            <div
              className={`flex items-center justify-between gap-4 border-b border-white/10 ${
                isPhone ? 'pb-2.5' : 'pb-4'
              }`}
            >
              <h2
                className={`font-display font-bold tracking-tight text-white ${
                  isPhone ? 'text-lg' : 'text-2xl'
                }`}
              >
                Settings
              </h2>
              <button
                type="button"
                onClick={() => setView('home')}
                className={`flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 font-semibold text-slate-200 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-amber-400 whitespace-nowrap shrink-0 ${
                  isPhone ? 'min-h-[34px] px-2.5 py-1 text-xs' : 'min-h-[40px] px-3.5 py-2 text-sm'
                }`}
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Back</span>
              </button>
            </div>

            <div className={`flex flex-col ${isPhone ? 'mt-3.5 gap-4' : 'mt-6 gap-6'}`}>
              {/* Volume Loudness Control */}
              <div>
                <div className="flex items-center justify-between gap-3">
                  <label
                    htmlFor="menu-volume-slider"
                    className="text-sm font-semibold text-white"
                  >
                    Volume Loudness
                  </label>
                  <span className="font-mono text-sm font-semibold text-amber-300 tabular-nums">
                    {muted ? 'Muted' : `${volumePct}%`}
                  </span>
                </div>

                <div className="mt-3 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={onToggleMute}
                    aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-slate-200 transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-amber-400"
                  >
                    {muted || volumePct === 0 ? (
                      <VolumeX className="h-4 w-4 text-rose-400" />
                    ) : (
                      <Volume2 className="h-4 w-4 text-amber-300" />
                    )}
                  </button>

                  <input
                    id="menu-volume-slider"
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={muted ? 0 : volumePct}
                    onChange={(e) => onChangeVolume(Number(e.target.value) / 100)}
                    className="h-2 w-full cursor-pointer accent-amber-400"
                    aria-label="Volume loudness"
                  />

                  <button
                    type="button"
                    onClick={onTestVolume}
                    className="min-h-[40px] shrink-0 rounded-lg border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-2 focus-visible:outline-amber-400 whitespace-nowrap"
                  >
                    Test Sound
                  </button>
                </div>

                <p className="mt-2 text-xs text-slate-400">
                  Adjusts engine, gunfire, footsteps, vehicle music radio, and voice loudness.
                </p>
              </div>

              <div className="border-t border-white/10 pt-5">
                <div className="flex items-center justify-between gap-3">
                  <div className="text-sm font-semibold text-white">Graphics Quality</div>
                  <span className="text-xs font-semibold text-amber-300 capitalize">
                    {qualityPreset === 'auto' ? `Auto · ${resolvedQualityTier}` : resolvedQualityTier}
                  </span>
                </div>

                <div
                  role="radiogroup"
                  aria-label="Graphics quality preset"
                  className="mt-3 grid grid-cols-4 gap-2"
                >
                  {QUALITY_OPTIONS.map((opt) => {
                    const selected = qualityPreset === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => onChangeQualityPreset(opt.id)}
                        className={`min-h-[38px] rounded-lg border px-2 py-1.5 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 whitespace-nowrap ${
                          selected
                            ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                            : 'border-white/15 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                <p className="mt-2 text-xs text-slate-400">
                  {TIER_HINTS[resolvedQualityTier]}
                </p>
              </div>

              <div className="border-t border-white/10 pt-5 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-semibold text-white">Touch Controls</div>
                  <div className="mt-0.5 text-xs text-slate-400">
                    Show on-screen joystick and driving buttons
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onToggleTouchControls}
                  aria-pressed={touchControls}
                  className={`min-h-[40px] rounded-lg border px-4 py-2 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 whitespace-nowrap shrink-0 ${
                    touchControls
                      ? 'border-amber-400/70 bg-amber-500/20 text-amber-200'
                      : 'border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {touchControls ? 'Enabled' : 'Disabled'}
                </button>
              </div>
            </div>

            <div className="mt-7 flex items-center justify-end gap-3 border-t border-white/10 pt-5">
              <button
                type="button"
                onClick={() => setView('home')}
                className="min-h-[42px] rounded-lg border border-white/15 bg-white/5 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-amber-400 whitespace-nowrap"
              >
                Save &amp; Back
              </button>
              <button
                type="button"
                onClick={onPlay}
                className="flex min-h-[42px] items-center gap-2 rounded-lg bg-amber-500 px-5 py-2 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400 focus-visible:outline-2 focus-visible:outline-amber-300 whitespace-nowrap"
              >
                <Play className="h-3.5 w-3.5 fill-slate-950" />
                <span>Play</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Quiet Footer */}
      <footer
        className={`relative z-10 flex items-center justify-between text-slate-400 ${
          isPhone ? 'px-4 pb-3 text-[10px]' : 'px-6 pb-5 text-xs sm:px-12 sm:pb-7'
        }`}
      >
        <span>Marc · Miggy · Zach</span>
        <span>{savedGame ? 'Load Saved Game or start New Game' : 'Press Play to begin'}</span>
      </footer>
    </div>
  );
}
