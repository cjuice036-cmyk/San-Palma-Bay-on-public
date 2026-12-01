import {
  ArrowLeft,
  Check,
  Copy,
  FolderOpen,
  Globe,
  Play,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Users,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  createMultiplayerServer,
  fetchMultiplayerServers,
  loadMultiplayerPlayerName,
  lookupMultiplayerServer,
  normalizeServerCode,
  saveMultiplayerPlayerName,
} from '../game/multiplayerClient';
import type {
  MultiplayerServerInfo,
  QualityPreset,
  ResolvedQualityTier,
  SanPalmaSaveData,
} from '../game/types';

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
  isOnline: boolean;
  qualityPreset: QualityPreset;
  resolvedQualityTier: ResolvedQualityTier;
  savedGame: SanPalmaSaveData | null;
  onPlay: () => void;
  onLoadSave: () => void;
  onStartMultiplayer: (cfg: {
    serverCode: string;
    serverName: string;
    playerName: string;
  }) => void;
  onRefreshOnline: () => void;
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
  isOnline,
  qualityPreset,
  resolvedQualityTier,
  savedGame,
  onPlay,
  onLoadSave,
  onStartMultiplayer,
  onRefreshOnline,
  onChangeVolume,
  onToggleMute,
  onTestVolume,
  onToggleTouchControls,
  onChangeQualityPreset,
}: MainMenuProps) {
  const [view, setView] = useState<'home' | 'settings' | 'multiplayer'>('home');
  const [heroLoaded, setHeroLoaded] = useState(true);
  const [playerName, setPlayerName] = useState<string>(loadMultiplayerPlayerName);
  const [serverNameInput, setServerNameInput] = useState('San Palma Free Roam');
  const [customCodeInput, setCustomCodeInput] = useState('');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [servers, setServers] = useState<MultiplayerServerInfo[]>([]);
  const [serversLoading, setServersLoading] = useState(false);
  const [mpBusy, setMpBusy] = useState(false);
  const [mpError, setMpError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const volumePct = Math.round(volume * 100);

  const loadServers = useCallback(async () => {
    if (!isOnline) {
      setServers([]);
      return;
    }
    setServersLoading(true);
    setMpError(null);
    try {
      const list = await fetchMultiplayerServers();
      setServers(list);
    } catch (err) {
      setMpError(err instanceof Error ? err.message : 'Unable to reach multiplayer servers.');
    } finally {
      setServersLoading(false);
    }
  }, [isOnline]);

  useEffect(() => {
    if (view === 'multiplayer') {
      onRefreshOnline();
      void loadServers();
    }
  }, [view, onRefreshOnline, loadServers]);

  const handleOpenMultiplayer = () => {
    onRefreshOnline();
    if (!isOnline) {
      setMpError('You are offline. Reconnect to the internet to create or join a Multiplayer server.');
    } else {
      setMpError(null);
    }
    setView('multiplayer');
  };

  const handleCreateAndJoin = async () => {
    if (!isOnline) {
      setMpError('You are offline. Only offline single-player is available right now.');
      return;
    }
    const cleanPlayer = playerName.trim().slice(0, 20) || 'Player';
    saveMultiplayerPlayerName(cleanPlayer);
    setMpBusy(true);
    setMpError(null);
    try {
      const created = await createMultiplayerServer({
        serverName: serverNameInput.trim() || `${cleanPlayer}'s Server`,
        customCode: normalizeServerCode(customCodeInput) || undefined,
        hostName: cleanPlayer,
      });
      onStartMultiplayer({
        serverCode: created.code,
        serverName: created.name,
        playerName: cleanPlayer,
      });
    } catch (err) {
      setMpError(err instanceof Error ? err.message : 'Failed to create server.');
    } finally {
      setMpBusy(false);
    }
  };

  const handleJoinByCode = async (overrideCode?: string) => {
    if (!isOnline) {
      setMpError('You are offline. Only offline single-player is available right now.');
      return;
    }
    const code = normalizeServerCode(overrideCode ?? joinCodeInput);
    if (!code) {
      setMpError('Enter a server code to join.');
      return;
    }
    const cleanPlayer = playerName.trim().slice(0, 20) || 'Player';
    saveMultiplayerPlayerName(cleanPlayer);
    setMpBusy(true);
    setMpError(null);
    try {
      const found = await lookupMultiplayerServer(code);
      onStartMultiplayer({
        serverCode: found.code,
        serverName: found.name,
        playerName: cleanPlayer,
      });
    } catch (err) {
      setMpError(err instanceof Error ? err.message : `Server "${code}" not found.`);
    } finally {
      setMpBusy(false);
    }
  };

  const handleCopyCode = (code: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(code).catch(() => {});
    }
    setCopiedCode(code);
    window.setTimeout(() => {
      setCopiedCode((prev) => (prev === code ? null : prev));
    }, 1500);
  };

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

              <div className={`flex flex-wrap items-center ${isPhone ? 'gap-2' : 'gap-3'}`}>
                <button
                  type="button"
                  onClick={handleOpenMultiplayer}
                  className={`flex items-center gap-2 rounded-lg border font-bold shadow-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 whitespace-nowrap shrink-0 ${
                    isOnline
                      ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-100 hover:bg-cyan-500/35'
                      : 'border-rose-400/35 bg-slate-900/75 text-slate-400 hover:border-rose-400/60'
                  } ${
                    isPhone
                      ? 'min-h-[38px] px-4 py-1.5 text-sm'
                      : 'min-h-[44px] px-5 py-2.5 text-sm sm:text-base'
                  }`}
                >
                  {isOnline ? (
                    <Globe className="h-4 w-4 text-cyan-300" />
                  ) : (
                    <WifiOff className="h-4 w-4 text-rose-400" />
                  )}
                  <span>Multiplayer</span>
                  {!isOnline && (
                    <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase text-rose-300">
                      Offline
                    </span>
                  )}
                </button>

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
              {!isOnline && (
                <p className={`text-rose-300/90 ${isPhone ? 'text-[10.5px]' : 'text-xs'}`}>
                  You are currently offline — only single-player Offline mode is available.
                </p>
              )}
            </div>
          </div>
        ) : view === 'multiplayer' ? (
          <div
            className={`w-full max-w-2xl rounded-2xl border border-cyan-400/25 shadow-2xl ${
              isPhone ? 'max-h-[80dvh] overflow-y-auto p-3.5' : 'max-h-[82dvh] overflow-y-auto p-5 sm:p-7'
            }`}
            style={{ backgroundColor: 'rgba(9, 13, 22, 0.94)' }}
          >
            <div
              className={`flex items-center justify-between gap-3 border-b border-white/10 ${
                isPhone ? 'pb-2.5' : 'pb-4'
              }`}
            >
              <div>
                <h2
                  className={`flex items-center gap-2 font-display font-bold tracking-tight text-white ${
                    isPhone ? 'text-lg' : 'text-2xl'
                  }`}
                >
                  <Users className="h-5 w-5 text-cyan-300" />
                  <span>Multiplayer Servers</span>
                </h2>
                <p className={`text-slate-400 ${isPhone ? 'text-[10.5px]' : 'text-xs'}`}>
                  Free Roam &amp; Side Missions · Big money autosaves per server only
                </p>
              </div>
              <button
                type="button"
                onClick={() => setView('home')}
                className={`flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 font-semibold text-slate-200 transition-colors hover:bg-white/10 hover:text-white whitespace-nowrap shrink-0 ${
                  isPhone ? 'min-h-[34px] px-2.5 py-1 text-xs' : 'min-h-[40px] px-3.5 py-2 text-sm'
                }`}
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Back</span>
              </button>
            </div>

            {!isOnline ? (
              <div className="mt-5 flex flex-col items-center gap-3 rounded-xl border border-rose-500/40 bg-rose-950/30 p-6 text-center">
                <WifiOff className="h-9 w-9 text-rose-400" />
                <div className="text-base font-bold text-white">Offline Mode Active</div>
                <p className="max-w-md text-xs text-slate-300">
                  Multiplayer requires an active internet connection. You can still play Offline single-player using Play or Load Saved Game.
                </p>
                <div className="mt-1 flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      onRefreshOnline();
                      void loadServers();
                    }}
                    className="flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-4 py-2 text-xs font-bold text-white hover:bg-white/15"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Retry Connection</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setView('home')}
                    className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
                  >
                    Play Offline
                  </button>
                </div>
              </div>
            ) : (
              <div className={`flex flex-col ${isPhone ? 'mt-3 gap-3' : 'mt-5 gap-5'}`}>
                {mpError && (
                  <div className="rounded-lg border border-rose-400/50 bg-rose-500/15 px-3 py-2 text-xs font-medium text-rose-200">
                    {mpError}
                  </div>
                )}

                {/* Player Name */}
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="mp-player-name"
                    className="text-xs font-semibold uppercase tracking-wider text-slate-300"
                  >
                    Your Name
                  </label>
                  <input
                    id="mp-player-name"
                    type="text"
                    maxLength={20}
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    placeholder="Player"
                    className="rounded-lg border border-white/15 bg-slate-900/90 px-3 py-2 text-sm text-white outline-none focus:border-cyan-400"
                  />
                </div>

                {/* Create vs Join by Code */}
                <div className={`grid grid-cols-1 sm:grid-cols-2 ${isPhone ? 'gap-2.5' : 'gap-4'}`}>
                  <div className="flex flex-col justify-between rounded-xl border border-cyan-400/30 bg-slate-900/60 p-3.5">
                    <div>
                      <div className="text-sm font-bold text-cyan-300">Create Your Server</div>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        Share the code so anyone can join your room.
                      </p>
                      <div className="mt-2.5 flex flex-col gap-2">
                        <input
                          type="text"
                          maxLength={36}
                          value={serverNameInput}
                          onChange={(e) => setServerNameInput(e.target.value)}
                          placeholder="Server Name"
                          className="rounded-lg border border-white/15 bg-slate-950/90 px-2.5 py-1.5 text-xs text-white outline-none focus:border-cyan-400"
                        />
                        <input
                          type="text"
                          maxLength={10}
                          value={customCodeInput}
                          onChange={(e) => setCustomCodeInput(normalizeServerCode(e.target.value))}
                          placeholder="Custom Code (optional, e.g. BAY99)"
                          className="rounded-lg border border-white/15 bg-slate-950/90 px-2.5 py-1.5 font-mono text-xs uppercase text-amber-200 outline-none focus:border-cyan-400"
                        />
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={mpBusy}
                      onClick={() => void handleCreateAndJoin()}
                      className="mt-3 flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-cyan-400 px-3 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-cyan-300 disabled:opacity-50"
                    >
                      <Plus className="h-4 w-4" />
                      <span>{mpBusy ? 'Creating...' : 'Create & Join Server'}</span>
                    </button>
                  </div>

                  <div className="flex flex-col justify-between rounded-xl border border-amber-400/30 bg-slate-900/60 p-3.5">
                    <div>
                      <div className="text-sm font-bold text-amber-300">Join with Server Code</div>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        Enter a room code to join and auto-load your money saved on that server.
                      </p>
                      <div className="mt-2.5">
                        <input
                          type="text"
                          maxLength={10}
                          value={joinCodeInput}
                          onChange={(e) => setJoinCodeInput(normalizeServerCode(e.target.value))}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              void handleJoinByCode();
                            }
                          }}
                          placeholder="Enter Code (e.g. SPAB12)"
                          className="w-full rounded-lg border border-white/15 bg-slate-950/90 px-3 py-2 font-mono text-sm font-bold tracking-widest uppercase text-white outline-none focus:border-amber-400"
                        />
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={mpBusy}
                      onClick={() => void handleJoinByCode()}
                      className="mt-3 flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-400 disabled:opacity-50"
                    >
                      <Play className="h-3.5 w-3.5 fill-slate-950" />
                      <span>{mpBusy ? 'Joining...' : 'Join Server'}</span>
                    </button>
                  </div>
                </div>

                {/* Active Open Servers */}
                <div className="rounded-xl border border-white/10 bg-slate-900/50 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                      Open Servers ({servers.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => void loadServers()}
                      disabled={serversLoading}
                      className="flex items-center gap-1 rounded border border-white/15 bg-white/5 px-2 py-1 text-[11px] font-semibold text-slate-200 hover:bg-white/10"
                    >
                      <RefreshCw className={`h-3 w-3 ${serversLoading ? 'animate-spin' : ''}`} />
                      <span>Refresh</span>
                    </button>
                  </div>

                  {servers.length === 0 ? (
                    <p className="mt-2.5 text-xs text-slate-400">
                      {serversLoading
                        ? 'Checking active servers...'
                        : 'No servers created yet — create one above and share the code!'}
                    </p>
                  ) : (
                    <div className="mt-2.5 flex max-h-40 flex-col gap-2 overflow-y-auto pr-1">
                      {servers.map((srv) => (
                        <div
                          key={srv.code}
                          className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-slate-950/75 px-3 py-2"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="truncate text-xs font-bold text-white">
                                {srv.name}
                              </span>
                              <span className="rounded bg-cyan-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-cyan-300">
                                {srv.code}
                              </span>
                            </div>
                            <div className="mt-0.5 text-[10.5px] text-slate-400">
                              Host: {srv.hostName} · {srv.onlineCount} online
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleCopyCode(srv.code)}
                              title="Copy Server Code"
                              className="flex h-7 w-7 items-center justify-center rounded border border-white/15 bg-white/5 text-slate-300 hover:text-white"
                            >
                              {copiedCode === srv.code ? (
                                <Check className="h-3.5 w-3.5 text-emerald-400" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              disabled={mpBusy}
                              onClick={() => void handleJoinByCode(srv.code)}
                              className="rounded-lg bg-emerald-500 px-3 py-1 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                            >
                              Join
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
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
