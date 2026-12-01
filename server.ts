import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const DATA_DIR = path.join(__dirname, '.data');
const STORE_PATH = path.join(DATA_DIR, 'mp-store.json');

type CharacterKind = 'marc' | 'miggy' | 'zach';

interface ServerPlayerSave {
  clientId: string;
  playerName: string;
  cash: number;
  respect: number;
  equippedWeapon: string;
  weaponAmmo: Record<string, { clip: number; reserve: number }>;
  character: CharacterKind;
  fitness: Record<CharacterKind, number>;
  x: number;
  y: number;
  z: number;
  yaw: number;
  updatedAt: string;
}

interface RoomRecord {
  code: string;
  name: string;
  hostName: string;
  hostClientId: string;
  createdAt: string;
  lastActiveAt: string;
  saves: Record<string, ServerPlayerSave>;
}

interface PersistedStore {
  version: 1;
  rooms: Record<string, RoomRecord>;
}

interface LivePlayerState {
  id: string;
  clientId: string;
  name: string;
  character: CharacterKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  locomotion: string;
  speed: number;
  weapon: string;
  crouched: boolean;
  inVehicle: boolean;
  vehicleType: string;
  vehicleColor: number;
  vehicleYaw: number;
  health: number;
  talking: boolean;
  voiceEnabled: boolean;
  voiceMuted: boolean;
  voiceSpeaking: boolean;
}

interface ConnectedClient {
  ws: WebSocket;
  playerId: string;
  clientId: string;
  roomCode: string | null;
  state: LivePlayerState | null;
}

const store: PersistedStore = {
  version: 1,
  rooms: {},
};

const liveRooms = new Map<string, Map<string, ConnectedClient>>();

function loadStoreFromDisk(): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(STORE_PATH)) {
      return;
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PersistedStore>;
    if (parsed && parsed.rooms && typeof parsed.rooms === 'object') {
      for (const [code, room] of Object.entries(parsed.rooms)) {
        if (room && typeof room.code === 'string') {
          store.rooms[normalizeCode(code)] = {
            code: normalizeCode(room.code),
            name: sanitizeLabel(room.name, 'San Palma Free Roam', 36),
            hostName: sanitizeLabel(room.hostName, 'Host', 20),
            hostClientId: String(room.hostClientId ?? ''),
            createdAt: String(room.createdAt ?? new Date().toISOString()),
            lastActiveAt: String(room.lastActiveAt ?? new Date().toISOString()),
            saves: room.saves && typeof room.saves === 'object' ? room.saves : {},
          };
        }
      }
    }
  } catch (err) {
    console.warn('[MP] Failed to load multiplayer store:', err);
  }
}

let flushTimer: ReturnType<typeof setTimeout> | null = null;
function scheduleFlushStore(): void {
  if (flushTimer) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    flushStoreSync();
  }, 450);
}

function flushStoreSync(): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpPath = `${STORE_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf8');
    fs.renameSync(tmpPath, STORE_PATH);
  } catch (err) {
    console.warn('[MP] Failed to persist store:', err);
  }
}

function normalizeCode(raw: unknown): string {
  return String(raw ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 10);
}

function sanitizeLabel(raw: unknown, fallback: string, maxLen: number): string {
  const cleaned = String(raw ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .trim()
    .slice(0, maxLen);
  return cleaned || fallback;
}

function sanitizeCharacter(raw: unknown): CharacterKind {
  if (raw === 'miggy' || raw === 'zach') return raw;
  return 'marc';
}

function generateServerCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 30; attempt++) {
    let code = 'SP';
    for (let i = 0; i < 4; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    if (!store.rooms[code]) return code;
  }
  return `SP${Date.now().toString(36).toUpperCase().slice(-4)}`;
}

function toRoomSummary(room: RoomRecord) {
  const activeSet = liveRooms.get(room.code);
  return {
    code: room.code,
    name: room.name,
    hostName: room.hostName,
    onlineCount: activeSet ? activeSet.size : 0,
    savedPlayersCount: Object.keys(room.saves).length,
    createdAt: room.createdAt,
  };
}

function broadcastToRoom(
  roomCode: string,
  payload: Record<string, unknown>,
  excludePlayerId?: string,
): void {
  const peers = liveRooms.get(roomCode);
  if (!peers) return;
  const serialized = JSON.stringify(payload);
  for (const peer of peers.values()) {
    if (excludePlayerId && peer.playerId === excludePlayerId) continue;
    if (peer.ws.readyState === WebSocket.OPEN) {
      peer.ws.send(serialized);
    }
  }
}

function removeClientFromRoom(client: ConnectedClient): void {
  const code = client.roomCode;
  if (!code) return;
  const peers = liveRooms.get(code);
  if (peers) {
    peers.delete(client.playerId);
    if (peers.size === 0) {
      liveRooms.delete(code);
    }
  }
  client.roomCode = null;
  broadcastToRoom(code, {
    type: 'player:leave',
    id: client.playerId,
  });
}

loadStoreFromDisk();

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, time: Date.now() });
  });

  app.get('/api/multiplayer/servers', (_req, res) => {
    const rooms = Object.values(store.rooms)
      .sort((a, b) => {
        const oa = liveRooms.get(a.code)?.size ?? 0;
        const ob = liveRooms.get(b.code)?.size ?? 0;
        if (ob !== oa) return ob - oa;
        return b.lastActiveAt.localeCompare(a.lastActiveAt);
      })
      .slice(0, 24)
      .map(toRoomSummary);
    res.json({ servers: rooms });
  });

  app.get('/api/multiplayer/servers/:code', (req, res) => {
    const code = normalizeCode(req.params.code);
    if (!code) {
      res.status(400).json({ error: 'Invalid server code.' });
      return;
    }
    const room = store.rooms[code];
    if (!room) {
      res.status(404).json({ error: `No server found with code "${code}".` });
      return;
    }
    res.json({ server: toRoomSummary(room) });
  });

  app.post('/api/multiplayer/servers', (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const serverName = sanitizeLabel(body.serverName, 'San Palma Free Roam', 36);
    const hostName = sanitizeLabel(body.hostName, 'Player', 20);
    const hostClientId = sanitizeLabel(body.clientId, `host_${Date.now()}`, 48);
    const requestedCode = normalizeCode(body.customCode);

    if (requestedCode && requestedCode.length < 3) {
      res.status(400).json({ error: 'Custom server code must be at least 3 letters/numbers.' });
      return;
    }

    const code = requestedCode || generateServerCode();
    if (store.rooms[code]) {
      res.status(409).json({
        error: `Server code "${code}" is already taken. Enter another code or join it instead.`,
      });
      return;
    }

    const now = new Date().toISOString();
    const room: RoomRecord = {
      code,
      name: serverName,
      hostName,
      hostClientId,
      createdAt: now,
      lastActiveAt: now,
      saves: {},
    };
    store.rooms[code] = room;
    scheduleFlushStore();

    res.status(201).json({ server: toRoomSummary(room) });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (req, socket, head) => {
    const urlPath = (req.url ?? '').split('?')[0];
    if (urlPath !== '/ws') {
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  });

  wss.on('connection', (ws) => {
    const playerId = `p_${Math.random().toString(36).slice(2, 9)}`;
    const client: ConnectedClient = {
      ws,
      playerId,
      clientId: '',
      roomCode: null,
      state: null,
    };

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw)) as Record<string, unknown>;
      } catch {
        return;
      }

      const type = String(msg.type ?? '');

      if (type === 'join') {
        const code = normalizeCode(msg.code);
        const room = store.rooms[code];
        if (!room) {
          ws.send(
            JSON.stringify({
              type: 'error',
              message: `Server code "${code || '?'}" not found.`,
            }),
          );
          return;
        }

        if (client.roomCode) {
          removeClientFromRoom(client);
        }

        const clientId = sanitizeLabel(msg.clientId, playerId, 64);
        const name = sanitizeLabel(msg.name, 'Player', 20);
        const character = sanitizeCharacter(msg.character);
        client.clientId = clientId;
        client.roomCode = code;
        room.lastActiveAt = new Date().toISOString();

        // Strictly per-server save lookup: only reads saves belonging to THIS server code!
        const restoredSave = room.saves[clientId] ?? null;

        const spawnX = restoredSave ? restoredSave.x : -42 + (Math.random() - 0.5) * 6;
        const spawnY = restoredSave ? restoredSave.y : 0.6;
        const spawnZ = restoredSave ? restoredSave.z : 26 + (Math.random() - 0.5) * 6;
        const spawnYaw = restoredSave ? restoredSave.yaw : Math.PI * 0.5;

        client.state = {
          id: playerId,
          clientId,
          name,
          character: restoredSave ? sanitizeCharacter(restoredSave.character) : character,
          x: spawnX,
          y: spawnY,
          z: spawnZ,
          yaw: spawnYaw,
          locomotion: 'idle',
          speed: 0,
          weapon: restoredSave?.equippedWeapon ?? 'fists',
          crouched: false,
          inVehicle: false,
          vehicleType: 'sedan',
          vehicleColor: 0x38bdf8,
          vehicleYaw: spawnYaw,
          health: 100,
          talking: false,
          voiceEnabled: false,
          voiceMuted: false,
          voiceSpeaking: false,
        };

        let peers = liveRooms.get(code);
        if (!peers) {
          peers = new Map();
          liveRooms.set(code, peers);
        }

        const existingPlayers: LivePlayerState[] = [];
        for (const peer of peers.values()) {
          if (peer.state && peer.playerId !== playerId) {
            existingPlayers.push(peer.state);
          }
        }
        peers.set(playerId, client);

        ws.send(
          JSON.stringify({
            type: 'welcome',
            playerId,
            server: toRoomSummary(room),
            restoredSave,
            players: existingPlayers,
          }),
        );

        broadcastToRoom(
          code,
          {
            type: 'player:join',
            player: client.state,
          },
          playerId,
        );
        scheduleFlushStore();
        return;
      }

      if (!client.roomCode || !client.state) return;

      if (type === 'state') {
        const s = client.state;
        const num = (v: unknown, fb: number) =>
          typeof v === 'number' && Number.isFinite(v) ? v : fb;
        s.x = num(msg.x, s.x);
        s.y = num(msg.y, s.y);
        s.z = num(msg.z, s.z);
        s.yaw = num(msg.yaw, s.yaw);
        s.locomotion = sanitizeLabel(msg.locomotion, s.locomotion, 20);
        s.speed = Math.max(0, Math.min(120, num(msg.speed, s.speed)));
        s.character = sanitizeCharacter(msg.character ?? s.character);
        s.weapon = sanitizeLabel(msg.weapon, s.weapon, 20);
        s.crouched = Boolean(msg.crouched);
        s.inVehicle = Boolean(msg.inVehicle);
        s.vehicleType = sanitizeLabel(msg.vehicleType, 'sedan', 20);
        s.vehicleColor = num(msg.vehicleColor, s.vehicleColor);
        s.vehicleYaw = num(msg.vehicleYaw, s.vehicleYaw);
        s.health = Math.max(0, Math.min(200, num(msg.health, s.health)));
        s.talking = Boolean(msg.talking);

        broadcastToRoom(
          client.roomCode,
          {
            type: 'player:state',
            player: s,
          },
          client.playerId,
        );
        return;
      }

      if (type === 'shoot') {
        const origin = Array.isArray(msg.origin) ? msg.origin.slice(0, 3) : null;
        const dir = Array.isArray(msg.dir) ? msg.dir.slice(0, 3) : null;
        if (!origin || !dir) return;
        broadcastToRoom(
          client.roomCode,
          {
            type: 'player:shoot',
            id: client.playerId,
            origin,
            dir,
            weapon: sanitizeLabel(msg.weapon, 'pistol', 20),
          },
          client.playerId,
        );
        return;
      }

      if (type === 'chat') {
        const text = sanitizeLabel(msg.text, '', 160);
        if (!text) return;
        const time = new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        });
        broadcastToRoom(client.roomCode, {
          type: 'chat',
          id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          senderId: client.playerId,
          senderName: client.state.name,
          text,
          time,
        });
        return;
      }

      if (type === 'voice:state') {
        client.state.voiceEnabled = Boolean(msg.enabled);
        client.state.voiceMuted = Boolean(msg.muted);
        if (!client.state.voiceEnabled || client.state.voiceMuted) {
          client.state.voiceSpeaking = false;
        }
        broadcastToRoom(
          client.roomCode,
          {
            type: 'voice:state',
            id: client.playerId,
            enabled: client.state.voiceEnabled,
            muted: client.state.voiceMuted,
          },
          client.playerId,
        );
        return;
      }

      if (type === 'voice:speaking') {
        client.state.voiceSpeaking =
          client.state.voiceEnabled && !client.state.voiceMuted && Boolean(msg.speaking);
        broadcastToRoom(
          client.roomCode,
          {
            type: 'voice:speaking',
            id: client.playerId,
            speaking: client.state.voiceSpeaking,
          },
          client.playerId,
        );
        return;
      }

      if (type === 'voice:signal') {
        const targetId = sanitizeLabel(msg.to, '', 48);
        if (!targetId || !msg.signal) return;
        const peers = liveRooms.get(client.roomCode);
        const target = peers?.get(targetId);
        if (target && target.ws.readyState === WebSocket.OPEN) {
          target.ws.send(
            JSON.stringify({
              type: 'voice:signal',
              from: client.playerId,
              signal: msg.signal,
            }),
          );
        }
        return;
      }

      if (type === 'autosave') {
        const room = store.rooms[client.roomCode];
        if (!room || !client.clientId) return;
        const cash = typeof msg.cash === 'number' && Number.isFinite(msg.cash)
          ? Math.max(0, Math.round(msg.cash))
          : 500;
        const respect = typeof msg.respect === 'number' && Number.isFinite(msg.respect)
          ? Math.max(0, Math.round(msg.respect))
          : 0;
        const existing = room.saves[client.clientId];

        // Multiplayer autosave persists per-server progress cleanly without affecting any other server!
        // Big money (>= $2,000) and all progress stay isolated strictly to this server room.
        const weaponAmmo =
          msg.weaponAmmo && typeof msg.weaponAmmo === 'object'
            ? (msg.weaponAmmo as Record<string, { clip: number; reserve: number }>)
            : existing?.weaponAmmo ?? {};
        const fitness =
          msg.fitness && typeof msg.fitness === 'object'
            ? (msg.fitness as Record<CharacterKind, number>)
            : existing?.fitness ?? { marc: 10, miggy: 10, zach: 10 };

        const now = new Date().toISOString();
        room.lastActiveAt = now;
        room.saves[client.clientId] = {
          clientId: client.clientId,
          playerName: client.state.name,
          cash,
          respect,
          equippedWeapon: sanitizeLabel(msg.equippedWeapon, 'fists', 20),
          weaponAmmo,
          character: sanitizeCharacter(msg.character),
          fitness,
          x: typeof msg.x === 'number' && Number.isFinite(msg.x) ? Number(msg.x.toFixed(2)) : -42,
          y: typeof msg.y === 'number' && Number.isFinite(msg.y) ? Number(msg.y.toFixed(2)) : 0.6,
          z: typeof msg.z === 'number' && Number.isFinite(msg.z) ? Number(msg.z.toFixed(2)) : 26,
          yaw: typeof msg.yaw === 'number' && Number.isFinite(msg.yaw) ? Number(msg.yaw.toFixed(3)) : 0,
          updatedAt: now,
        };
        scheduleFlushStore();

        if (ws.readyState === WebSocket.OPEN) {
          ws.send(
            JSON.stringify({
              type: 'autosave:ack',
              code: room.code,
              cash,
              updatedAt: now,
            }),
          );
        }
      }
    });

    ws.on('close', () => {
      removeClientFromRoom(client);
    });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`San Palma Bay server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
