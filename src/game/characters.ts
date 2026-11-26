import { HumanoidAppearance } from './humanoid';
import { CharacterHudProfile, CharacterId } from './types';

export interface CharacterSpec {
  id: CharacterId;
  name: string;
  title: string;
  perk: string;
  accentColor: string;
  shirtHex: string;
  hairHex: string;
  skinHex: string;
  appearance: HumanoidAppearance;
  maxHealth: number;
  staminaScale: number;
  speedMultiplier: number;
  damageMultiplier: number;
  meleeMultiplier: number;
  spreadMultiplier: number;
  damageResistance: number; // incoming damage multiplier (< 1 = tougher)
  powerStat: number;
  toughnessStat: number;
  speedStat: number;
  homeDistrict: string;
  homePos: [number, number];
  homeYaw: number;
}

export const CHARACTER_ORDER: CharacterId[] = ['marc', 'miggy', 'zach'];

export const CHARACTER_SPECS: Record<CharacterId, CharacterSpec> = {
  marc: {
    id: 'marc',
    name: 'Marc',
    title: 'Bayline Hustler',
    perk: 'Balanced street fighter · +20% Melee & All-Terrain Agility',
    accentColor: '#22d3ee',
    shirtHex: '#06b6d4',
    hairHex: '#1c1917',
    skinHex: '#d99b66',
    appearance: {
      skinColor: 0xd99b66,
      shirtColor: 0x06b6d4,
      pantsColor: 0x1e293b,
      shoeColor: 0xf8fafc,
      hairColor: 0x1c1917,
      gender: 'male',
      hairStyle: 'short',
      hasSunglasses: false,
    },
    maxHealth: 120,
    staminaScale: 1.15,
    speedMultiplier: 1.06,
    damageMultiplier: 1.18,
    meleeMultiplier: 1.25,
    spreadMultiplier: 0.92,
    damageResistance: 0.88,
    powerStat: 78,
    toughnessStat: 76,
    speedStat: 84,
    homeDistrict: 'Ocean Beach & Pier',
    homePos: [-42, 26],
    homeYaw: Math.PI * 0.5,
  },
  miggy: {
    id: 'miggy',
    name: 'Miggy',
    title: 'Heavy Enforcer',
    perk: 'Powerhouse Brawler · +75% Melee, +45% Gun Power & Heavy Armor',
    accentColor: '#f97316',
    shirtHex: '#dc2626',
    hairHex: '#0f0f0f',
    skinHex: '#c68642',
    appearance: {
      skinColor: 0xc68642,
      shirtColor: 0xdc2626,
      pantsColor: 0x111827,
      shoeColor: 0x0f172a,
      hairColor: 0x0f0f0f,
      gender: 'male',
      hairStyle: 'short',
      hasSunglasses: false,
    },
    maxHealth: 160,
    staminaScale: 1.2,
    speedMultiplier: 1.04,
    damageMultiplier: 1.45,
    meleeMultiplier: 1.75,
    spreadMultiplier: 0.85,
    damageResistance: 0.72,
    powerStat: 96,
    toughnessStat: 95,
    speedStat: 78,
    homeDistrict: 'Eastside Industrial',
    homePos: [129, 18],
    homeYaw: -Math.PI * 0.35,
  },
  zach: {
    id: 'zach',
    name: 'Zach',
    title: 'Apex Marksman',
    perk: 'High-Speed Tactician · Deadeye Accuracy, +18% Speed & Stamina',
    accentColor: '#a855f7',
    shirtHex: '#7c3aed',
    hairHex: '#5c3a21',
    skinHex: '#f1c27d',
    appearance: {
      skinColor: 0xf1c27d,
      shirtColor: 0x7c3aed,
      pantsColor: 0x334155,
      shoeColor: 0xe2e8f0,
      hairColor: 0x5c3a21,
      gender: 'male',
      hairStyle: 'short',
      hasSunglasses: false,
    },
    maxHealth: 140,
    staminaScale: 1.5,
    speedMultiplier: 1.18,
    damageMultiplier: 1.38,
    meleeMultiplier: 1.35,
    spreadMultiplier: 0.58,
    damageResistance: 0.78,
    powerStat: 92,
    toughnessStat: 84,
    speedStat: 97,
    homeDistrict: 'Uptown Skyline',
    homePos: [90, -206],
    homeYaw: 0,
  },
};

export function toCharacterHudProfiles(): CharacterHudProfile[] {
  return CHARACTER_ORDER.map((id) => {
    const c = CHARACTER_SPECS[id];
    return {
      id: c.id,
      name: c.name,
      title: c.title,
      perk: c.perk,
      accentColor: c.accentColor,
      shirtHex: c.shirtHex,
      hairHex: c.hairHex,
      skinHex: c.skinHex,
      powerStat: c.powerStat,
      toughnessStat: c.toughnessStat,
      speedStat: c.speedStat,
      maxHealth: c.maxHealth,
      district: c.homeDistrict,
    };
  });
}
