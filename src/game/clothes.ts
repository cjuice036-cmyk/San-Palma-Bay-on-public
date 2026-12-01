import { CHARACTER_SPECS } from './characters';
import type { CharacterId } from './types';

export type ShirtBrandId =
  | 'none'
  | 'marcieros'
  | 'palma_club'
  | 'bay_athletics'
  | 'crown_co'
  | 'sunset_supply';

export interface ClothingLoadout {
  outfitId: string;
  shirtColor: number;
  pantsColor: number;
  shoeColor: number;
  shirtBrand: ShirtBrandId;
}

export interface ClothesBrandItem {
  id: ShirtBrandId;
  name: string;
  collection: string;
  description: string;
  price: number;
  accentHex: string;
  badgeText: string;
  subText: string;
}

export interface ClothesOutfitItem {
  id: string;
  name: string;
  category: string;
  price: number;
  shirtColor: number;
  pantsColor: number;
  shoeColor: number;
  recommendedBrand?: ShirtBrandId;
}

export interface ColorSwatchItem {
  id: string;
  name: string;
  color: number;
  hex: string;
  price: number;
}

export const CLOTHES_BRANDS: ClothesBrandItem[] = [
  {
    id: 'none',
    name: 'No Sticker',
    collection: 'Clean',
    description: 'Plain minimal shirt back with zero print or stickers.',
    price: 0,
    accentHex: '#94a3b8',
    badgeText: '',
    subText: 'NO PRINT',
  },
  {
    id: 'marcieros',
    name: 'Marcieros',
    collection: 'Flagship',
    description: 'Signature heavy crest and bold MARCIEROS print across the upper back.',
    price: 350,
    accentHex: '#f59e0b',
    badgeText: 'MARCIEROS',
    subText: 'SAN PALMA · EST. 96',
  },
  {
    id: 'palma_club',
    name: 'Palma Club',
    collection: 'Coastal',
    description: 'Coastal emblem and crisp Palma Club back print.',
    price: 220,
    accentHex: '#2dd4bf',
    badgeText: 'PALMA CLUB',
    subText: 'OCEAN BEACH',
  },
  {
    id: 'bay_athletics',
    name: 'Bay Athletics',
    collection: 'Sport',
    description: 'Varsity arched BAY 88 athletic print for street training.',
    price: 180,
    accentHex: '#38bdf8',
    badgeText: 'BAY 88',
    subText: 'ATHLETICS DEPT',
  },
  {
    id: 'crown_co',
    name: 'Crown & Co.',
    collection: 'Atelier',
    description: 'Uptown tailored gold crown emblem with serif wordmark.',
    price: 420,
    accentHex: '#eab308',
    badgeText: 'CROWN CO.',
    subText: 'UPTOWN ATELIER',
  },
  {
    id: 'sunset_supply',
    name: 'Sunset Supply',
    collection: 'Street',
    description: 'Warm horizon bar graphic with bold SUNSET back typography.',
    price: 260,
    accentHex: '#fb7185',
    badgeText: 'SUNSET',
    subText: 'WEST COAST SUPPLY',
  },
];

export const CLOTHES_OUTFITS: ClothesOutfitItem[] = [
  {
    id: 'default',
    name: 'Signature Crew Look',
    category: 'Original',
    price: 0,
    shirtColor: 0x06b6d4,
    pantsColor: 0x1e293b,
    shoeColor: 0xf8fafc,
  },
  {
    id: 'marcieros_noir',
    name: 'Marcieros Noir Drop',
    category: 'Marcieros',
    price: 320,
    shirtColor: 0x141418,
    pantsColor: 0x27272a,
    shoeColor: 0xf8fafc,
    recommendedBrand: 'marcieros',
  },
  {
    id: 'ocean_linen',
    name: 'Ocean Linen Resort',
    category: 'Coastal',
    price: 240,
    shirtColor: 0xf3eadc,
    pantsColor: 0xa88f6c,
    shoeColor: 0x6b4423,
  },
  {
    id: 'crimson_heavy',
    name: 'Crimson Heavyweight',
    category: 'Street',
    price: 290,
    shirtColor: 0x991b1b,
    pantsColor: 0x1e293b,
    shoeColor: 0x18181b,
  },
  {
    id: 'emerald_track',
    name: 'Palma Emerald Set',
    category: 'Sport',
    price: 275,
    shirtColor: 0x065f46,
    pantsColor: 0x111827,
    shoeColor: 0xe2e8f0,
  },
  {
    id: 'cobalt_workwear',
    name: 'Cobalt Bay Workwear',
    category: 'Workwear',
    price: 310,
    shirtColor: 0x1d4ed8,
    pantsColor: 0x1e3a5f,
    shoeColor: 0xf1f5f9,
  },
  {
    id: 'uptown_gold',
    name: 'Uptown Amber Edition',
    category: 'Atelier',
    price: 480,
    shirtColor: 0xb45309,
    pantsColor: 0x09090b,
    shoeColor: 0x18181b,
  },
  {
    id: 'chalk_studio',
    name: 'Chalk Studio Essential',
    category: 'Minimal',
    price: 210,
    shirtColor: 0xf1f5f9,
    pantsColor: 0x475569,
    shoeColor: 0x1e293b,
  },
];

export const SHIRT_COLOR_SWATCHES: ColorSwatchItem[] = [
  { id: 'noir', name: 'Jet Black', color: 0x141418, hex: '#141418', price: 80 },
  { id: 'chalk', name: 'Chalk White', color: 0xf1f5f9, hex: '#f1f5f9', price: 80 },
  { id: 'crimson', name: 'Crimson', color: 0x991b1b, hex: '#991b1b', price: 80 },
  { id: 'cobalt', name: 'Cobalt Blue', color: 0x1d4ed8, hex: '#1d4ed8', price: 80 },
  { id: 'emerald', name: 'Emerald', color: 0x065f46, hex: '#065f46', price: 80 },
  { id: 'amber', name: 'Amber Gold', color: 0xb45309, hex: '#b45309', price: 80 },
  { id: 'sand', name: 'Warm Sand', color: 0xd6c4aa, hex: '#d6c4aa', price: 80 },
  { id: 'violet', name: 'Royal Violet', color: 0x6d28d9, hex: '#6d28d9', price: 80 },
];

export const PANTS_COLOR_SWATCHES: ColorSwatchItem[] = [
  { id: 'slate', name: 'Slate Denim', color: 0x1e293b, hex: '#1e293b', price: 70 },
  { id: 'charcoal', name: 'Charcoal Cargo', color: 0x27272a, hex: '#27272a', price: 70 },
  { id: 'obsidian', name: 'Obsidian', color: 0x09090b, hex: '#09090b', price: 70 },
  { id: 'khaki', name: 'Sand Chino', color: 0xa88f6c, hex: '#a88f6c', price: 70 },
  { id: 'indigo', name: 'Raw Indigo', color: 0x1e3a5f, hex: '#1e3a5f', price: 70 },
  { id: 'stone', name: 'Stone Grey', color: 0x475569, hex: '#475569', price: 70 },
];

export function getDefaultClothingForCharacter(characterId: CharacterId): ClothingLoadout {
  const app = CHARACTER_SPECS[characterId].appearance;
  return {
    outfitId: 'default',
    shirtColor: app.shirtColor,
    pantsColor: app.pantsColor,
    shoeColor: app.shoeColor,
    shirtBrand: 'none',
  };
}

export function numberToHexCss(color: number): string {
  return `#${Math.max(0, color & 0xffffff)
    .toString(16)
    .padStart(6, '0')}`;
}
