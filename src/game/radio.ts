import { VehicleType } from './types';

export type RadioStationId =
  | 'off'
  | 'synthwave'
  | 'hiphop'
  | 'rock'
  | 'latin'
  | 'lofi';

export interface RadioStationSpec {
  id: RadioStationId;
  name: string;
  frequency: string;
  genre: string;
  nowPlaying: string;
  accentColor: string;
  bpm: number;
}

export const RADIO_STATION_ORDER: RadioStationId[] = [
  'synthwave',
  'hiphop',
  'rock',
  'latin',
  'lofi',
  'off',
];

export const ACTIVE_RADIO_STATIONS: RadioStationId[] = [
  'synthwave',
  'hiphop',
  'rock',
  'latin',
  'lofi',
];

export const RADIO_STATIONS: Record<RadioStationId, RadioStationSpec> = {
  synthwave: {
    id: 'synthwave',
    name: 'Wave Palma',
    frequency: '98.5 FM',
    genre: 'Synthwave',
    nowPlaying: 'Sunset Boulevard Run',
    accentColor: '#f472b6',
    bpm: 112,
  },
  hiphop: {
    id: 'hiphop',
    name: 'Bay Beats',
    frequency: '101.7 FM',
    genre: 'West Coast Hip-Hop',
    nowPlaying: 'Palma Lowrider',
    accentColor: '#f59e0b',
    bpm: 92,
  },
  rock: {
    id: 'rock',
    name: 'Riptide FM',
    frequency: '104.3 FM',
    genre: 'Surf & Garage Rock',
    nowPlaying: 'Coastline Overdrive',
    accentColor: '#ef4444',
    bpm: 138,
  },
  latin: {
    id: 'latin',
    name: 'Sol Latino',
    frequency: '93.9 FM',
    genre: 'Tropical Reggaeton',
    nowPlaying: 'Calor en la Playa',
    accentColor: '#10b981',
    bpm: 100,
  },
  lofi: {
    id: 'lofi',
    name: 'Harbor Chill',
    frequency: '88.1 FM',
    genre: 'Lo-Fi Jazzhop',
    nowPlaying: 'Midnight Pier Mist',
    accentColor: '#38bdf8',
    bpm: 78,
  },
  off: {
    id: 'off',
    name: 'Radio Off',
    frequency: 'OFF',
    genre: 'Silent Cabin',
    nowPlaying: 'Turned Off',
    accentColor: '#64748b',
    bpm: 0,
  },
};

export function getDefaultStationForVehicle(
  type: VehicleType,
  vehicleId: number,
): RadioStationId {
  if (type === 'sports') {
    return vehicleId % 3 === 0 ? 'hiphop' : 'synthwave';
  }
  if (type === 'muscle') {
    return vehicleId % 3 === 0 ? 'hiphop' : 'rock';
  }
  if (type === 'suv') {
    return vehicleId % 3 === 0 ? 'latin' : 'hiphop';
  }
  if (type === 'taxi') {
    return vehicleId % 3 === 0 ? 'lofi' : 'latin';
  }
  if (type === 'police' || type === 'ambulance') {
    return vehicleId % 2 === 0 ? 'rock' : 'synthwave';
  }
  if (type === 'sportbike') {
    return vehicleId % 2 === 0 ? 'synthwave' : 'rock';
  }
  if (type === 'chopper') {
    return vehicleId % 3 === 0 ? 'hiphop' : 'rock';
  }
  if (type === 'scooter') {
    return 'lofi';
  }
  // sedan
  return ACTIVE_RADIO_STATIONS[Math.abs(vehicleId) % ACTIVE_RADIO_STATIONS.length];
}

export function stepRadioStation(
  current: RadioStationId,
  delta: 1 | -1,
): RadioStationId {
  const idx = RADIO_STATION_ORDER.indexOf(current);
  const safeIdx = idx === -1 ? 0 : idx;
  const nextIdx =
    (safeIdx + delta + RADIO_STATION_ORDER.length) % RADIO_STATION_ORDER.length;
  return RADIO_STATION_ORDER[nextIdx];
}
