import type {
  CharacterId,
  MultiplayerChatMessage,
  MultiplayerServerInfo,
  MultiplayerServerSave,
  RemotePlayerSnapshot,
  WeaponId,
} from './types';

const MP_CLIENT_ID_KEY = 'san_palma_mp_client_id';
const MP_PLAYER_NAME_KEY = 'san_palma_mp_player_name';

export function getOrCreateMultiplayerClientId(): string {
  if (typeof window === 'undefined') return 'mp_ssr';
  try {
    const existing = window.localStorage.getItem(MP_CLIENT_ID_KEY);
    if (existing && existing.length >= 6) return existing;
    const created = `spb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    window.localStorage.setItem(MP_CLIENT_ID_KEY, created);
    return created;
  } catch {
    return `spb_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export function loadMultiplayerPlayerName(): string {
  if (typeof window === 'undefined') return 'Player';
  try {
    const saved = window.localStorage.getItem(MP_PLAYER_NAME_KEY);
    if (saved && saved.trim()) return saved.trim().slice(0, 20);
  } catch {
    // Ignore storage errors
  }
  return 'Player';
}

export function saveMultiplayerPlayerName(name: string): void {
  if (typeof window === 'undefined') return;
  try {
    const cleaned = name.trim().slice(0, 20) || 'Player';
    window.localStorage.setItem(MP_PLAYER_NAME_KEY, cleaned);
  } catch {
    // Ignore storage errors
  }
}

export function normalizeServerCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
}

export async function checkMultiplayerOnline(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return false;
  }
  try {
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), 2500);
    const res = await fetch('/api/health', {
      cache: 'no-store',
      signal: ctrl.signal,
    });
    window.clearTimeout(timer);
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchMultiplayerServers(): Promise<MultiplayerServerInfo[]> {
  const res = await fetch('/api/multiplayer/servers', { cache: 'no-store' });
  if (!res.ok) {
    throw new Error('Unable to fetch servers.');
  }
  const data = (await res.json()) as { servers?: MultiplayerServerInfo[] };
  return data.servers ?? [];
}

export async function createMultiplayerServer(params: {
  serverName: string;
  customCode?: string;
  hostName: string;
}): Promise<MultiplayerServerInfo> {
  const res = await fetch('/api/multiplayer/servers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      serverName: params.serverName,
      customCode: params.customCode,
      hostName: params.hostName,
      clientId: getOrCreateMultiplayerClientId(),
    }),
  });
  const data = (await res.json()) as { server?: MultiplayerServerInfo; error?: string };
  if (!res.ok || !data.server) {
    throw new Error(data.error || 'Could not create server.');
  }
  return data.server;
}

export async function lookupMultiplayerServer(code: string): Promise<MultiplayerServerInfo> {
  const cleaned = normalizeServerCode(code);
  if (!cleaned) {
    throw new Error('Please enter a server code.');
  }
  const res = await fetch(`/api/multiplayer/servers/${encodeURIComponent(cleaned)}`, {
    cache: 'no-store',
  });
  const data = (await res.json()) as { server?: MultiplayerServerInfo; error?: string };
  if (!res.ok || !data.server) {
    throw new Error(data.error || `Server "${cleaned}" not found.`);
  }
  return data.server;
}

export type VoiceSignalPayload =
  | { kind: 'offer'; sdp: RTCSessionDescriptionInit }
  | { kind: 'answer'; sdp: RTCSessionDescriptionInit }
  | { kind: 'ice'; candidate: RTCIceCandidateInit };

export interface MultiplayerCallbacks {
  onWelcome: (payload: {
    playerId: string;
    server: MultiplayerServerInfo;
    restoredSave: MultiplayerServerSave | null;
    players: RemotePlayerSnapshot[];
  }) => void;
  onPlayerJoin: (player: RemotePlayerSnapshot) => void;
  onPlayerState: (player: RemotePlayerSnapshot) => void;
  onPlayerLeave: (id: string) => void;
  onPlayerShoot: (payload: {
    id: string;
    origin: [number, number, number];
    dir: [number, number, number];
    weapon: WeaponId;
  }) => void;
  onChat: (msg: MultiplayerChatMessage) => void;
  onAutosaveAck: (payload: { code: string; cash: number; updatedAt: string }) => void;
  onVoiceState?: (payload: { id: string; enabled: boolean; muted: boolean }) => void;
  onVoiceSpeaking?: (payload: { id: string; speaking: boolean }) => void;
  onVoiceSignal?: (payload: { from: string; signal: VoiceSignalPayload }) => void;
  onStatusChange: (connected: boolean, errorMessage?: string) => void;
}

export class MultiplayerSocketClient {
  private ws: WebSocket | null = null;
  private closedByUser = false;
  private reconnectTimer: number | null = null;
  private lastStateSentMs = 0;

  constructor(
    private readonly serverCode: string,
    private readonly playerName: string,
    private readonly character: CharacterId,
    private readonly callbacks: MultiplayerCallbacks,
  ) {}

  public connect(): void {
    this.closedByUser = false;
    this.openSocket();
  }

  private openSocket(): void {
    if (typeof window === 'undefined' || this.closedByUser) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this.callbacks.onStatusChange(false, 'You are offline.');
      return;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
    this.ws = ws;

    ws.addEventListener('open', () => {
      this.callbacks.onStatusChange(true);
      ws.send(
        JSON.stringify({
          type: 'join',
          code: this.serverCode,
          clientId: getOrCreateMultiplayerClientId(),
          name: this.playerName,
          character: this.character,
        }),
      );
    });

    ws.addEventListener('message', (evt) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(evt.data)) as Record<string, unknown>;
      } catch {
        return;
      }

      const type = String(msg.type ?? '');
      if (type === 'welcome') {
        this.callbacks.onWelcome({
          playerId: String(msg.playerId ?? ''),
          server: msg.server as MultiplayerServerInfo,
          restoredSave: (msg.restoredSave as MultiplayerServerSave | null) ?? null,
          players: (msg.players as RemotePlayerSnapshot[]) ?? [],
        });
      } else if (type === 'player:join' && msg.player) {
        this.callbacks.onPlayerJoin(msg.player as RemotePlayerSnapshot);
      } else if (type === 'player:state' && msg.player) {
        this.callbacks.onPlayerState(msg.player as RemotePlayerSnapshot);
      } else if (type === 'player:leave') {
        this.callbacks.onPlayerLeave(String(msg.id ?? ''));
      } else if (type === 'player:shoot') {
        this.callbacks.onPlayerShoot({
          id: String(msg.id ?? ''),
          origin: (msg.origin as [number, number, number]) ?? [0, 0, 0],
          dir: (msg.dir as [number, number, number]) ?? [0, 0, 1],
          weapon: (msg.weapon as WeaponId) ?? 'pistol',
        });
      } else if (type === 'chat') {
        this.callbacks.onChat({
          id: String(msg.id ?? Date.now()),
          senderName: String(msg.senderName ?? 'Player'),
          text: String(msg.text ?? ''),
          time: String(msg.time ?? ''),
        });
      } else if (type === 'autosave:ack') {
        this.callbacks.onAutosaveAck({
          code: String(msg.code ?? this.serverCode),
          cash: Number(msg.cash ?? 0),
          updatedAt: String(msg.updatedAt ?? ''),
        });
      } else if (type === 'voice:state') {
        this.callbacks.onVoiceState?.({
          id: String(msg.id ?? ''),
          enabled: Boolean(msg.enabled),
          muted: Boolean(msg.muted),
        });
      } else if (type === 'voice:speaking') {
        this.callbacks.onVoiceSpeaking?.({
          id: String(msg.id ?? ''),
          speaking: Boolean(msg.speaking),
        });
      } else if (type === 'voice:signal' && msg.signal) {
        this.callbacks.onVoiceSignal?.({
          from: String(msg.from ?? ''),
          signal: msg.signal as VoiceSignalPayload,
        });
      } else if (type === 'error') {
        this.callbacks.onStatusChange(false, String(msg.message ?? 'Connection error'));
      }
    });

    ws.addEventListener('close', () => {
      if (this.ws === ws) {
        this.ws = null;
      }
      this.callbacks.onStatusChange(false);
      if (!this.closedByUser) {
        this.scheduleReconnect();
      }
    });

    ws.addEventListener('error', () => {
      this.callbacks.onStatusChange(false);
    });
  }

  private scheduleReconnect(): void {
    if (typeof window === 'undefined' || this.closedByUser || this.reconnectTimer !== null) {
      return;
    }
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      if (!this.closedByUser) {
        this.openSocket();
      }
    }, 2500);
  }

  public sendState(state: Omit<RemotePlayerSnapshot, 'id' | 'clientId' | 'name'>): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    const now = performance.now();
    if (now - this.lastStateSentMs < 65) return; // ~15 Hz smooth sync
    this.lastStateSentMs = now;
    this.ws.send(JSON.stringify({ type: 'state', ...state }));
  }

  public sendShoot(
    origin: [number, number, number],
    dir: [number, number, number],
    weapon: WeaponId,
  ): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'shoot', origin, dir, weapon }));
  }

  public sendChat(text: string): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    const cleaned = text.trim().slice(0, 160);
    if (!cleaned) return;
    this.ws.send(JSON.stringify({ type: 'chat', text: cleaned }));
  }

  public sendAutosave(payload: {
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
  }): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'autosave', ...payload }));
  }

  public sendVoiceState(enabled: boolean, muted: boolean): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'voice:state', enabled, muted }));
  }

  public sendVoiceSpeaking(speaking: boolean): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'voice:speaking', speaking }));
  }

  public sendVoiceSignal(to: string, signal: VoiceSignalPayload): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'voice:signal', to, signal }));
  }

  public disconnect(): void {
    this.closedByUser = true;
    if (typeof window !== 'undefined' && this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // Ignore close errors
      }
      this.ws = null;
    }
  }
}
