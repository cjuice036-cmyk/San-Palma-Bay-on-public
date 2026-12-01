import Peer, { type DataConnection } from 'peerjs';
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
const MP_ROOM_SAVE_PREFIX = 'san_palma_mp_room_save_v1_';
const MP_HOST_SAVES_PREFIX = 'san_palma_mp_host_saves_v1_';
const PEER_ID_PREFIX = 'sanpalma-bay-room-v1-';
const ROOM_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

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
  if (typeof window === 'undefined') return '';
  try {
    const saved = window.localStorage.getItem(MP_PLAYER_NAME_KEY);
    if (saved && saved.trim() && saved.trim().toLowerCase() !== 'player') {
      return saved.trim().slice(0, 20);
    }
  } catch {
    // Ignore storage errors
  }
  return '';
}

export function saveMultiplayerPlayerName(name: string): void {
  if (typeof window === 'undefined') return;
  try {
    const cleaned = name.trim().slice(0, 20);
    if (cleaned.length >= 2) {
      window.localStorage.setItem(MP_PLAYER_NAME_KEY, cleaned);
    }
  } catch {
    // Ignore storage errors
  }
}

export function normalizeServerCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
}

export function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += ROOM_LETTERS[Math.floor(Math.random() * ROOM_LETTERS.length)];
  }
  return code;
}

export async function checkMultiplayerOnline(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return false;
  }
  return true;
}

function readRoomPlayerSave(roomCode: string, clientId: string): MultiplayerServerSave | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`${MP_ROOM_SAVE_PREFIX}${roomCode}_${clientId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<MultiplayerServerSave>;
    if (parsed && typeof parsed.cash === 'number') {
      return parsed as MultiplayerServerSave;
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

function writeRoomPlayerSave(roomCode: string, save: MultiplayerServerSave): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      `${MP_ROOM_SAVE_PREFIX}${roomCode}_${save.clientId}`,
      JSON.stringify(save),
    );
  } catch {
    // Ignore storage errors
  }
}

function readHostRoomSaves(roomCode: string): Record<string, MultiplayerServerSave> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(`${MP_HOST_SAVES_PREFIX}${roomCode}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, MultiplayerServerSave>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeHostRoomSaves(
  roomCode: string,
  saves: Record<string, MultiplayerServerSave>,
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${MP_HOST_SAVES_PREFIX}${roomCode}`, JSON.stringify(saves));
  } catch {
    // Ignore storage errors
  }
}

function sanitizeLabel(raw: unknown, fallback: string, maxLen: number): string {
  const cleaned = String(raw ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .trim()
    .slice(0, maxLen);
  return cleaned || fallback;
}

function sanitizeCharacter(raw: unknown): CharacterId {
  if (raw === 'miggy' || raw === 'zach') return raw;
  return 'marc';
}

export interface MultiplayerCallbacks {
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
  onStatusChange: (connected: boolean, errorMessage?: string) => void;
}

export interface MultiplayerConnectResult {
  client: PeerMultiplayerClient;
  playerId: string;
  server: MultiplayerServerInfo;
  restoredSave: MultiplayerServerSave | null;
  players: RemotePlayerSnapshot[];
  isHost: boolean;
}

export class PeerMultiplayerClient {
  private peer: Peer | null = null;
  private hostConn: DataConnection | null = null;
  private guestConns = new Map<string, DataConnection>();
  private remotePlayers = new Map<string, RemotePlayerSnapshot>();
  private callbacks: MultiplayerCallbacks | null = null;
  private bufferedChats: MultiplayerChatMessage[] = [];
  private closedByUser = false;
  private connected = false;
  private lastStateSentMs = 0;

  private selfPlayerId = '';
  private selfClientId = getOrCreateMultiplayerClientId();
  private selfState: RemotePlayerSnapshot;
  private hostSaves: Record<string, MultiplayerServerSave> = {};

  constructor(
    public readonly role: 'host' | 'guest',
    private serverCode: string,
    private serverName: string,
    private readonly playerName: string,
    private readonly character: CharacterId,
    initialRestoredSave: MultiplayerServerSave | null = null,
  ) {
    this.selfState = {
      id: '',
      clientId: this.selfClientId,
      name: this.playerName,
      character: initialRestoredSave ? sanitizeCharacter(initialRestoredSave.character) : this.character,
      x: initialRestoredSave?.x ?? -42,
      y: initialRestoredSave?.y ?? 0.6,
      z: initialRestoredSave?.z ?? 26,
      yaw: initialRestoredSave?.yaw ?? Math.PI * 0.5,
      locomotion: 'idle',
      speed: 0,
      weapon: initialRestoredSave?.equippedWeapon ?? 'fists',
      crouched: false,
      inVehicle: false,
      vehicleType: 'sedan',
      vehicleColor: 0x38bdf8,
      vehicleYaw: initialRestoredSave?.yaw ?? Math.PI * 0.5,
      health: 100,
      talking: false,
      cash: initialRestoredSave?.cash ?? 500,
      respect: initialRestoredSave?.respect ?? 0,
    };
  }

  public getRoomCode(): string {
    return this.serverCode;
  }

  public getServerInfo(): MultiplayerServerInfo {
    return {
      code: this.serverCode,
      name: this.serverName,
      hostName: this.role === 'host' ? this.playerName : 'Host',
      onlineCount: 1 + this.remotePlayers.size,
      savedPlayersCount: Object.keys(this.hostSaves).length,
      createdAt: new Date().toISOString(),
    };
  }

  public getPlayers(): RemotePlayerSnapshot[] {
    return Array.from(this.remotePlayers.values());
  }

  public isConnected(): boolean {
    return this.connected;
  }

  public attachCallbacks(callbacks: MultiplayerCallbacks): void {
    this.callbacks = callbacks;
    callbacks.onStatusChange(this.connected);
    for (const p of this.remotePlayers.values()) {
      callbacks.onPlayerJoin(p);
    }
    if (this.bufferedChats.length > 0) {
      for (const msg of this.bufferedChats) {
        callbacks.onChat(msg);
      }
      this.bufferedChats = [];
    }
  }

  public async connectHost(allowAutoRetryCode: boolean): Promise<MultiplayerConnectResult> {
    if (typeof window === 'undefined') {
      throw new Error('Multiplayer requires a browser environment.');
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      throw new Error('You are offline. Reconnect to host a game.');
    }

    let attemptsLeft = allowAutoRetryCode ? 4 : 1;
    let activeCode = this.serverCode;

    while (attemptsLeft > 0) {
      attemptsLeft -= 1;
      try {
        const result = await this.openHostPeer(activeCode);
        return result;
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (allowAutoRetryCode && attemptsLeft > 0 && msg.includes('already in use')) {
          activeCode = generateRoomCode();
          this.serverCode = activeCode;
          continue;
        }
        throw err;
      }
    }

    throw new Error('Could not open host room. Please try again.');
  }

  private openHostPeer(code: string): Promise<MultiplayerConnectResult> {
    return new Promise((resolve, reject) => {
      let settled = false;
      const peerId = `${PEER_ID_PREFIX}${code}`;
      const peer = new Peer(peerId, { config: RTC_CONFIG });
      this.peer = peer;

      const timer = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          try {
            peer.destroy();
          } catch {
            // Ignore
          }
          reject(new Error('Timed out registering PeerJS room. Check your connection and try again.'));
        }
      }, 12000);

      peer.on('open', (assignedId) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        this.serverCode = code;
        this.selfPlayerId = assignedId;
        this.selfState.id = assignedId;
        this.connected = true;
        this.hostSaves = readHostRoomSaves(code);

        const localSave = readRoomPlayerSave(code, this.selfClientId);
        const hostSaved = this.hostSaves[this.selfClientId] ?? null;
        const restoredSave = localSave ?? hostSaved;
        if (restoredSave) {
          this.selfState.cash = restoredSave.cash;
          this.selfState.respect = restoredSave.respect;
          this.selfState.character = sanitizeCharacter(restoredSave.character);
        }

        this.bindHostEvents(peer);

        resolve({
          client: this,
          playerId: assignedId,
          server: this.getServerInfo(),
          restoredSave,
          players: [],
          isHost: true,
        });
      });

      peer.on('error', (err) => {
        const errType = String((err as { type?: string })?.type ?? '');
        if (!settled) {
          settled = true;
          window.clearTimeout(timer);
          try {
            peer.destroy();
          } catch {
            // Ignore
          }
          if (errType === 'unavailable-id') {
            reject(new Error(`Room code "${code}" is already in use.`));
          } else {
            reject(new Error(err.message || 'Could not start PeerJS host session.'));
          }
        } else if (!this.closedByUser && errType === 'network') {
          this.connected = false;
          this.callbacks?.onStatusChange(false, 'Lost connection to PeerJS signaling.');
        }
      });
    });
  }

  private bindHostEvents(peer: Peer): void {
    peer.on('connection', (conn) => {
      conn.on('data', (raw) => {
        this.handleHostIncoming(conn, raw as Record<string, unknown>);
      });
      conn.on('close', () => {
        this.handleHostGuestDisconnect(conn.peer);
      });
      conn.on('error', () => {
        this.handleHostGuestDisconnect(conn.peer);
      });
    });

    peer.on('disconnected', () => {
      if (!this.closedByUser && !peer.destroyed) {
        try {
          peer.reconnect();
        } catch {
          // Ignore reconnect error
        }
      }
    });
  }

  private handleHostIncoming(conn: DataConnection, msg: Record<string, unknown>): void {
    if (!msg || typeof msg !== 'object') return;
    const type = String(msg.type ?? '');
    const peerId = conn.peer;

    if (type === 'join') {
      const name = sanitizeLabel(msg.name, '', 20);
      if (name.length < 2) {
        conn.send({
          type: 'error',
          message: 'Please enter a multiplayer name (at least 2 characters).',
        });
        return;
      }

      const clientId = sanitizeLabel(msg.clientId, peerId, 64);
      const character = sanitizeCharacter(msg.character);
      const restoredSave = this.hostSaves[clientId] ?? null;

      const snapshot: RemotePlayerSnapshot = {
        id: peerId,
        clientId,
        name,
        character: restoredSave ? sanitizeCharacter(restoredSave.character) : character,
        x: restoredSave?.x ?? -42 + (Math.random() - 0.5) * 6,
        y: restoredSave?.y ?? 0.6,
        z: restoredSave?.z ?? 26 + (Math.random() - 0.5) * 6,
        yaw: restoredSave?.yaw ?? Math.PI * 0.5,
        locomotion: 'idle',
        speed: 0,
        weapon: restoredSave?.equippedWeapon ?? 'fists',
        crouched: false,
        inVehicle: false,
        vehicleType: 'sedan',
        vehicleColor: 0x38bdf8,
        vehicleYaw: restoredSave?.yaw ?? Math.PI * 0.5,
        health: 100,
        talking: false,
        cash: restoredSave?.cash ?? 500,
        respect: restoredSave?.respect ?? 0,
      };

      const existingPlayers: RemotePlayerSnapshot[] = [
        this.selfState,
        ...Array.from(this.remotePlayers.values()),
      ];

      this.guestConns.set(peerId, conn);
      this.remotePlayers.set(peerId, snapshot);

      conn.send({
        type: 'welcome',
        playerId: peerId,
        server: this.getServerInfo(),
        restoredSave,
        players: existingPlayers,
      });

      this.broadcastFromHost({ type: 'player:join', player: snapshot }, peerId);
      this.callbacks?.onPlayerJoin(snapshot);
      return;
    }

    const existing = this.remotePlayers.get(peerId);
    if (!existing) return;

    if (type === 'state') {
      const num = (v: unknown, fb: number) =>
        typeof v === 'number' && Number.isFinite(v) ? v : fb;

      existing.x = num(msg.x, existing.x);
      existing.y = num(msg.y, existing.y);
      existing.z = num(msg.z, existing.z);
      existing.yaw = num(msg.yaw, existing.yaw);
      existing.locomotion = sanitizeLabel(msg.locomotion, existing.locomotion, 20);
      existing.speed = Math.max(0, Math.min(120, num(msg.speed, existing.speed)));
      existing.character = sanitizeCharacter(msg.character ?? existing.character);
      existing.weapon = sanitizeLabel(msg.weapon, existing.weapon, 20) as WeaponId;
      existing.crouched = Boolean(msg.crouched);
      existing.inVehicle = Boolean(msg.inVehicle);
      existing.vehicleType = sanitizeLabel(
        msg.vehicleType,
        existing.vehicleType,
        20,
      ) as RemotePlayerSnapshot['vehicleType'];
      existing.vehicleColor = num(msg.vehicleColor, existing.vehicleColor);
      existing.vehicleYaw = num(msg.vehicleYaw, existing.vehicleYaw);
      existing.health = Math.max(0, Math.min(200, num(msg.health, existing.health)));
      existing.talking = Boolean(msg.talking);
      if (typeof msg.cash === 'number' && Number.isFinite(msg.cash)) {
        existing.cash = Math.max(0, Math.round(msg.cash));
      }
      if (typeof msg.respect === 'number' && Number.isFinite(msg.respect)) {
        existing.respect = Math.max(0, Math.round(msg.respect));
      }

      this.callbacks?.onPlayerState(existing);
      this.broadcastFromHost({ type: 'player:state', player: existing }, peerId);
      return;
    }

    if (type === 'shoot') {
      const origin = Array.isArray(msg.origin)
        ? (msg.origin.slice(0, 3) as [number, number, number])
        : null;
      const dir = Array.isArray(msg.dir)
        ? (msg.dir.slice(0, 3) as [number, number, number])
        : null;
      if (!origin || !dir) return;
      const weapon = sanitizeLabel(msg.weapon, 'pistol', 20) as WeaponId;
      this.callbacks?.onPlayerShoot({ id: peerId, origin, dir, weapon });
      this.broadcastFromHost(
        { type: 'player:shoot', id: peerId, origin, dir, weapon },
        peerId,
      );
      return;
    }

    if (type === 'chat') {
      const text = sanitizeLabel(msg.text, '', 160);
      if (!text) return;
      const chatMsg: MultiplayerChatMessage = {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        senderName: existing.name,
        text,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      this.deliverChat(chatMsg);
      this.broadcastFromHost({ type: 'chat', msg: chatMsg });
      return;
    }

    if (type === 'autosave') {
      const cash =
        typeof msg.cash === 'number' && Number.isFinite(msg.cash)
          ? Math.max(0, Math.round(msg.cash))
          : 500;
      const respect =
        typeof msg.respect === 'number' && Number.isFinite(msg.respect)
          ? Math.max(0, Math.round(msg.respect))
          : 0;
      const now = new Date().toISOString();
      const save: MultiplayerServerSave = {
        clientId: existing.clientId,
        playerName: existing.name,
        cash,
        respect,
        equippedWeapon: sanitizeLabel(msg.equippedWeapon, 'fists', 20) as WeaponId,
        weaponAmmo:
          (msg.weaponAmmo as Record<WeaponId, { clip: number; reserve: number }>) ??
          ({} as Record<WeaponId, { clip: number; reserve: number }>),
        character: sanitizeCharacter(msg.character),
        fitness:
          (msg.fitness as Record<CharacterId, number>) ?? { marc: 10, miggy: 10, zach: 10 },
        x: typeof msg.x === 'number' && Number.isFinite(msg.x) ? Number(msg.x.toFixed(2)) : -42,
        y: typeof msg.y === 'number' && Number.isFinite(msg.y) ? Number(msg.y.toFixed(2)) : 0.6,
        z: typeof msg.z === 'number' && Number.isFinite(msg.z) ? Number(msg.z.toFixed(2)) : 26,
        yaw: typeof msg.yaw === 'number' && Number.isFinite(msg.yaw) ? Number(msg.yaw.toFixed(3)) : 0,
        updatedAt: now,
      };
      this.hostSaves[existing.clientId] = save;
      writeHostRoomSaves(this.serverCode, this.hostSaves);

      existing.cash = cash;
      existing.respect = respect;
      this.callbacks?.onPlayerState(existing);
      this.broadcastFromHost({ type: 'player:state', player: existing }, peerId);
      conn.send({ type: 'autosave:ack', code: this.serverCode, cash, updatedAt: now });
    }
  }

  private handleHostGuestDisconnect(peerId: string): void {
    this.guestConns.delete(peerId);
    if (!this.remotePlayers.has(peerId)) return;
    this.remotePlayers.delete(peerId);
    this.callbacks?.onPlayerLeave(peerId);
    this.broadcastFromHost({ type: 'player:leave', id: peerId });
  }

  private broadcastFromHost(payload: Record<string, unknown>, excludePeerId?: string): void {
    for (const [id, conn] of this.guestConns.entries()) {
      if (excludePeerId && id === excludePeerId) continue;
      if (conn.open) {
        try {
          conn.send(payload);
        } catch {
          // Ignore send errors on closing peer
        }
      }
    }
  }

  public connectGuest(): Promise<MultiplayerConnectResult> {
    if (typeof window === 'undefined') {
      return Promise.reject(new Error('Multiplayer requires a browser environment.'));
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return Promise.reject(new Error('You are offline. Reconnect to join a game.'));
    }
    const cleanCode = normalizeServerCode(this.serverCode);
    if (cleanCode.length !== 4) {
      return Promise.reject(new Error('Please enter a 4-letter Room Code.'));
    }
    this.serverCode = cleanCode;

    return new Promise((resolve, reject) => {
      let settled = false;
      const peer = new Peer({ config: RTC_CONFIG });
      this.peer = peer;

      const timer = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          this.disconnect();
          reject(
            new Error(
              `Could not reach room "${cleanCode}". Make sure the host has clicked Host Game.`,
            ),
          );
        }
      }, 12000);

      const failOnce = (message: string) => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timer);
          this.disconnect();
          reject(new Error(message));
        }
      };

      peer.on('open', () => {
        const hostPeerId = `${PEER_ID_PREFIX}${cleanCode}`;
        const conn = peer.connect(hostPeerId, { reliable: true });
        this.hostConn = conn;

        conn.on('open', () => {
          conn.send({
            type: 'join',
            clientId: this.selfClientId,
            name: this.playerName,
            character: this.character,
          });
        });

        conn.on('data', (raw) => {
          const msg = raw as Record<string, unknown>;
          if (!msg || typeof msg !== 'object') return;
          const type = String(msg.type ?? '');

          if (type === 'welcome' && !settled) {
            settled = true;
            window.clearTimeout(timer);
            const assignedId = String(msg.playerId ?? peer.id);
            const server = msg.server as MultiplayerServerInfo;
            const hostRestored = (msg.restoredSave as MultiplayerServerSave | null) ?? null;
            const localRestored = readRoomPlayerSave(cleanCode, this.selfClientId);
            const restoredSave = localRestored ?? hostRestored;
            const players = ((msg.players as RemotePlayerSnapshot[]) ?? []).filter(
              (p) => p.id !== assignedId,
            );

            this.selfPlayerId = assignedId;
            this.selfState.id = assignedId;
            this.serverCode = server.code;
            this.serverName = server.name;
            this.connected = true;

            for (const p of players) {
              this.remotePlayers.set(p.id, p);
            }

            resolve({
              client: this,
              playerId: assignedId,
              server,
              restoredSave,
              players,
              isHost: false,
            });
            return;
          }

          if (type === 'error' && !settled) {
            failOnce(String(msg.message ?? 'Could not join room.'));
            return;
          }

          this.handleGuestIncoming(msg);
        });

        conn.on('close', () => {
          this.connected = false;
          if (!settled) {
            failOnce(`Connection to room "${cleanCode}" closed.`);
          } else if (!this.closedByUser) {
            this.callbacks?.onStatusChange(false, 'Disconnected from host.');
          }
        });

        conn.on('error', () => {
          if (!settled) {
            failOnce(`Unable to connect to room "${cleanCode}".`);
          } else if (!this.closedByUser) {
            this.connected = false;
            this.callbacks?.onStatusChange(false, 'Lost connection to host.');
          }
        });
      });

      peer.on('error', (err) => {
        const errType = String((err as { type?: string })?.type ?? '');
        if (!settled) {
          if (errType === 'peer-unavailable') {
            failOnce(
              `Room "${cleanCode}" not found. Ask the host to click Host Game first.`,
            );
          } else {
            failOnce(err.message || 'PeerJS connection failed.');
          }
        } else if (!this.closedByUser) {
          this.connected = false;
          this.callbacks?.onStatusChange(false, 'Peer connection interrupted.');
        }
      });
    });
  }

  private handleGuestIncoming(msg: Record<string, unknown>): void {
    const type = String(msg.type ?? '');
    if (type === 'player:join' && msg.player) {
      const p = msg.player as RemotePlayerSnapshot;
      if (p.id === this.selfPlayerId) return;
      this.remotePlayers.set(p.id, p);
      this.callbacks?.onPlayerJoin(p);
    } else if (type === 'player:state' && msg.player) {
      const p = msg.player as RemotePlayerSnapshot;
      if (p.id === this.selfPlayerId) return;
      this.remotePlayers.set(p.id, p);
      this.callbacks?.onPlayerState(p);
    } else if (type === 'player:leave') {
      const id = String(msg.id ?? '');
      this.remotePlayers.delete(id);
      this.callbacks?.onPlayerLeave(id);
    } else if (type === 'player:shoot') {
      this.callbacks?.onPlayerShoot({
        id: String(msg.id ?? ''),
        origin: (msg.origin as [number, number, number]) ?? [0, 0, 0],
        dir: (msg.dir as [number, number, number]) ?? [0, 0, 1],
        weapon: (msg.weapon as WeaponId) ?? 'pistol',
      });
    } else if (type === 'chat' && msg.msg) {
      this.deliverChat(msg.msg as MultiplayerChatMessage);
    } else if (type === 'autosave:ack') {
      this.callbacks?.onAutosaveAck({
        code: String(msg.code ?? this.serverCode),
        cash: Number(msg.cash ?? 0),
        updatedAt: String(msg.updatedAt ?? ''),
      });
    } else if (type === 'host:closed') {
      this.connected = false;
      this.callbacks?.onStatusChange(false, String(msg.message ?? 'Host ended the session.'));
    } else if (type === 'error') {
      this.callbacks?.onStatusChange(false, String(msg.message ?? 'Connection error.'));
    }
  }

  private deliverChat(msg: MultiplayerChatMessage): void {
    if (this.callbacks) {
      this.callbacks.onChat(msg);
    } else {
      this.bufferedChats = [...this.bufferedChats.slice(-20), msg];
    }
  }

  public sendState(state: Omit<RemotePlayerSnapshot, 'id' | 'clientId' | 'name'>): void {
    if (!this.connected) return;
    const now = performance.now();
    if (now - this.lastStateSentMs < 65) return; // ~15 Hz smooth WebRTC DataChannel sync
    this.lastStateSentMs = now;

    this.selfState = {
      ...state,
      id: this.selfPlayerId,
      clientId: this.selfClientId,
      name: this.playerName,
    };

    if (this.role === 'host') {
      this.broadcastFromHost({ type: 'player:state', player: this.selfState });
    } else if (this.hostConn?.open) {
      this.hostConn.send({ type: 'state', ...state });
    }
  }

  public sendShoot(
    origin: [number, number, number],
    dir: [number, number, number],
    weapon: WeaponId,
  ): void {
    if (!this.connected) return;
    if (this.role === 'host') {
      this.broadcastFromHost({
        type: 'player:shoot',
        id: this.selfPlayerId,
        origin,
        dir,
        weapon,
      });
    } else if (this.hostConn?.open) {
      this.hostConn.send({ type: 'shoot', origin, dir, weapon });
    }
  }

  public sendChat(text: string): void {
    if (!this.connected) return;
    const cleaned = text.trim().slice(0, 160);
    if (!cleaned) return;
    if (this.role === 'host') {
      const chatMsg: MultiplayerChatMessage = {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        senderName: this.playerName,
        text: cleaned,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      this.deliverChat(chatMsg);
      this.broadcastFromHost({ type: 'chat', msg: chatMsg });
    } else if (this.hostConn?.open) {
      this.hostConn.send({ type: 'chat', text: cleaned });
    }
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
    const now = new Date().toISOString();
    const save: MultiplayerServerSave = {
      clientId: this.selfClientId,
      playerName: this.playerName,
      cash: payload.cash,
      respect: payload.respect,
      equippedWeapon: payload.equippedWeapon,
      weaponAmmo: payload.weaponAmmo,
      character: payload.character,
      fitness: payload.fitness,
      x: Number(payload.x.toFixed(2)),
      y: Number(payload.y.toFixed(2)),
      z: Number(payload.z.toFixed(2)),
      yaw: Number(payload.yaw.toFixed(3)),
      updatedAt: now,
    };
    writeRoomPlayerSave(this.serverCode, save);

    this.selfState.cash = payload.cash;
    this.selfState.respect = payload.respect;

    if (this.role === 'host') {
      this.hostSaves[this.selfClientId] = save;
      writeHostRoomSaves(this.serverCode, this.hostSaves);
      this.broadcastFromHost({ type: 'player:state', player: this.selfState });
      this.callbacks?.onAutosaveAck({
        code: this.serverCode,
        cash: payload.cash,
        updatedAt: now,
      });
    } else if (this.hostConn?.open) {
      this.hostConn.send({ type: 'autosave', ...payload });
    }
  }

  public disconnect(): void {
    this.closedByUser = true;
    this.connected = false;
    if (this.role === 'host') {
      this.broadcastFromHost({
        type: 'host:closed',
        message: `${this.playerName} ended the room.`,
      });
      for (const conn of this.guestConns.values()) {
        try {
          conn.close();
        } catch {
          // Ignore close errors
        }
      }
      this.guestConns.clear();
    } else if (this.hostConn) {
      try {
        this.hostConn.close();
      } catch {
        // Ignore close errors
      }
      this.hostConn = null;
    }
    this.remotePlayers.clear();
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // Ignore peer destroy errors
      }
      this.peer = null;
    }
  }
}

export async function hostMultiplayerGame(params: {
  roomCode?: string;
  serverName?: string;
  playerName: string;
  character?: CharacterId;
}): Promise<MultiplayerConnectResult> {
  const custom = params.roomCode ? normalizeServerCode(params.roomCode) : '';
  if (params.roomCode && custom.length > 0 && custom.length !== 4) {
    throw new Error('Room Code must be exactly 4 letters (e.g. PALM).');
  }
  const code = custom.length === 4 ? custom : generateRoomCode();
  const cleanName = params.playerName.trim().slice(0, 20);
  const serverName = (params.serverName?.trim() || `${cleanName}'s Room`).slice(0, 36);
  const client = new PeerMultiplayerClient(
    'host',
    code,
    serverName,
    cleanName,
    params.character ?? 'marc',
  );
  return client.connectHost(custom.length !== 4);
}

export async function joinMultiplayerGame(params: {
  roomCode: string;
  playerName: string;
  character?: CharacterId;
}): Promise<MultiplayerConnectResult> {
  const code = normalizeServerCode(params.roomCode);
  if (code.length !== 4) {
    throw new Error('Please enter a 4-letter Room Code (e.g. PALM).');
  }
  const cleanName = params.playerName.trim().slice(0, 20);
  const client = new PeerMultiplayerClient(
    'guest',
    code,
    `Room ${code}`,
    cleanName,
    params.character ?? 'marc',
  );
  return client.connectGuest();
}
