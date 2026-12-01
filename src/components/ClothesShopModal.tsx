import { Check, Shirt, Sparkles, Tag, X } from 'lucide-react';
import { useState } from 'react';
import {
  CLOTHES_BRANDS,
  CLOTHES_OUTFITS,
  ClothingLoadout,
  numberToHexCss,
  PANTS_COLOR_SWATCHES,
  SHIRT_COLOR_SWATCHES,
  ShirtBrandId,
} from '../game/clothes';

interface ClothesShopModalProps {
  characterName: string;
  cash: number;
  activeClothing: ClothingLoadout;
  ownedOutfits: string[];
  ownedBrands: ShirtBrandId[];
  isPhone?: boolean;
  onClose: () => void;
  onSelectOutfit: (outfitId: string) => void;
  onSelectBrand: (brandId: ShirtBrandId) => void;
  onSelectShirtColor: (color: number) => void;
  onSelectPantsColor: (color: number) => void;
}

type ShopTab = 'outfits' | 'brands' | 'colors';

function ShirtBackPreviewSvg({
  shirtHex,
  pantsHex,
  brandId,
  compact = false,
}: {
  shirtHex: string;
  pantsHex: string;
  brandId: ShirtBrandId;
  compact?: boolean;
}) {
  const svgSize = compact ? 'h-20 w-18 sm:h-24 sm:w-22' : 'h-32 w-28';
  return (
    <div
      className={`grid grid-cols-2 rounded-lg border border-white/10 bg-slate-950/90 ${
        compact ? 'gap-2 p-2' : 'gap-3 p-3'
      }`}
    >
      {/* Front Silhouette */}
      <div className="flex flex-col items-center">
        <span className="mb-1 text-[10px] font-semibold tracking-wider uppercase text-slate-400">
          Front View
        </span>
        <svg viewBox="0 0 120 140" className={svgSize} aria-label="Shirt Front Preview">
          {/* Shirt Body Front */}
          <path
            d="M36 18 L14 32 L22 54 L34 48 L34 86 L86 86 L86 48 L98 54 L106 32 L84 18 Q60 28 36 18 Z"
            fill={shirtHex}
            stroke="rgba(255,255,255,0.22)"
            strokeWidth="2"
          />
          {/* Collar V */}
          <path
            d="M46 19 Q60 32 74 19"
            fill="none"
            stroke="rgba(0,0,0,0.45)"
            strokeWidth="2.5"
          />
          {/* Pants Front */}
          <path
            d="M36 86 L84 86 L88 134 L65 134 L60 105 L55 134 L32 134 Z"
            fill={pantsHex}
            stroke="rgba(255,255,255,0.16)"
            strokeWidth="1.6"
          />
        </svg>
      </div>

      {/* Back Silhouette (Shows Brand Sticker / Plain Back) */}
      <div className="flex flex-col items-center">
        <span className="mb-1 text-[10px] font-semibold tracking-wider uppercase text-amber-300">
          Back Print
        </span>
        <svg viewBox="0 0 120 140" className={svgSize} aria-label="Shirt Back Preview">
          {/* Shirt Body Back */}
          <path
            d="M36 18 L14 32 L22 54 L34 48 L34 86 L86 86 L86 48 L98 54 L106 32 L84 18 Q60 22 36 18 Z"
            fill={shirtHex}
            stroke="rgba(255,255,255,0.22)"
            strokeWidth="2"
          />
          {/* Pants Back */}
          <path
            d="M36 86 L84 86 L88 134 L65 134 L60 105 L55 134 L32 134 Z"
            fill={pantsHex}
            stroke="rgba(255,255,255,0.16)"
            strokeWidth="1.6"
          />

          {/* Brand Back Decal */}
          {brandId === 'marcieros' && (
            <g>
              <rect
                x="41"
                y="34"
                width="38"
                height="32"
                rx="3"
                fill="#090d16"
                fillOpacity="0.86"
                stroke="#f59e0b"
                strokeWidth="1.5"
              />
              <polygon points="60,38 64,43 60,48 56,43" fill="#f59e0b" />
              <rect x="46" y="50" width="28" height="1.4" fill="#dc2626" />
              <text
                x="60"
                y="58"
                textAnchor="middle"
                fill="#f8fafc"
                fontSize="5.4"
                fontWeight="900"
                fontFamily="system-ui, sans-serif"
              >
                MARCIEROS
              </text>
              <text
                x="60"
                y="63.5"
                textAnchor="middle"
                fill="#fbbf24"
                fontSize="2.7"
                fontWeight="700"
                fontFamily="system-ui, sans-serif"
              >
                SAN PALMA
              </text>
            </g>
          )}
          {brandId === 'palma_club' && (
            <g>
              <circle
                cx="60"
                cy="50"
                r="15"
                fill="#061e26"
                fillOpacity="0.86"
                stroke="#2dd4bf"
                strokeWidth="1.6"
              />
              <text
                x="60"
                y="48"
                textAnchor="middle"
                fill="#2dd4bf"
                fontSize="5"
                fontWeight="900"
                fontFamily="system-ui, sans-serif"
              >
                PALMA
              </text>
              <text
                x="60"
                y="54.5"
                textAnchor="middle"
                fill="#f8fafc"
                fontSize="5"
                fontWeight="900"
                fontFamily="system-ui, sans-serif"
              >
                CLUB
              </text>
            </g>
          )}
          {brandId === 'bay_athletics' && (
            <g>
              <rect
                x="42"
                y="35"
                width="36"
                height="30"
                rx="3"
                fill="#0c1830"
                fillOpacity="0.86"
                stroke="#38bdf8"
                strokeWidth="1.5"
              />
              <text
                x="60"
                y="47"
                textAnchor="middle"
                fill="#38bdf8"
                fontSize="7"
                fontWeight="900"
                fontFamily="system-ui, sans-serif"
              >
                BAY
              </text>
              <text
                x="60"
                y="58"
                textAnchor="middle"
                fill="#f8fafc"
                fontSize="9"
                fontWeight="900"
                fontFamily="system-ui, sans-serif"
              >
                88
              </text>
            </g>
          )}
          {brandId === 'crown_co' && (
            <g>
              <rect
                x="42"
                y="35"
                width="36"
                height="30"
                rx="3"
                fill="#12100c"
                fillOpacity="0.88"
                stroke="#eab308"
                strokeWidth="1.4"
              />
              <polygon
                points="51,48 53,40 57,44 60,39 63,44 67,40 69,48"
                fill="#facc15"
              />
              <text
                x="60"
                y="57"
                textAnchor="middle"
                fill="#fef9c3"
                fontSize="5.2"
                fontWeight="800"
                fontFamily="Georgia, serif"
              >
                CROWN CO.
              </text>
            </g>
          )}
          {brandId === 'sunset_supply' && (
            <g>
              <rect
                x="42"
                y="35"
                width="36"
                height="30"
                rx="3"
                fill="#180a16"
                fillOpacity="0.86"
              />
              <rect x="46" y="40" width="28" height="3" fill="#fb7185" />
              <rect x="46" y="44.5" width="28" height="2.2" fill="#f97316" />
              <rect x="46" y="48" width="28" height="1.8" fill="#fbbf24" />
              <text
                x="60"
                y="57.5"
                textAnchor="middle"
                fill="#ffffff"
                fontSize="6.4"
                fontWeight="900"
                fontFamily="system-ui, sans-serif"
              >
                SUNSET
              </text>
            </g>
          )}
        </svg>
      </div>
    </div>
  );
}

export function ClothesShopModal({
  characterName,
  cash,
  activeClothing,
  ownedOutfits,
  ownedBrands,
  isPhone = false,
  onClose,
  onSelectOutfit,
  onSelectBrand,
  onSelectShirtColor,
  onSelectPantsColor,
}: ClothesShopModalProps) {
  const [tab, setTab] = useState<ShopTab>('brands');

  const shirtHex = numberToHexCss(activeClothing.shirtColor);
  const pantsHex = numberToHexCss(activeClothing.pantsColor);
  const activeBrand =
    CLOTHES_BRANDS.find((b) => b.id === activeClothing.shirtBrand) ??
    CLOTHES_BRANDS[0];

  return (
    <div
      className="pointer-events-auto touch-auto fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2 sm:p-4 select-none"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onPointerDown={(e) => {
        e.stopPropagation();
      }}
    >
      <div
        className={`flex max-h-[94dvh] w-full flex-col overflow-hidden rounded-xl border border-white/15 bg-slate-900 text-slate-100 shadow-2xl ${
          isPhone ? 'max-w-2xl' : 'max-w-3xl'
        }`}
        onPointerDown={(e) => e.stopPropagation()}
      >
        {/* Top Storefront Bar */}
        <div
          className={`flex shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-slate-950 ${
            isPhone ? 'px-3 py-2' : 'px-4 py-3'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`flex shrink-0 items-center justify-center rounded-lg border border-amber-400/40 bg-amber-500/15 text-amber-300 ${
                isPhone ? 'h-8 w-8' : 'h-9 w-9'
              }`}
            >
              <Shirt className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display truncate text-sm font-extrabold tracking-wide uppercase text-white sm:text-base">
                Marcieros Clothes Shop
              </h2>
              <p className="truncate text-xs text-slate-400">
                Fitting Room · {characterName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-3 py-1.5 text-sm font-bold text-emerald-300 tabular-nums">
              ${cash.toLocaleString()}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Clothes Shop"
              className="touch-manipulation flex h-11 w-11 items-center justify-center rounded-lg border border-white/15 bg-slate-900 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white active:scale-95"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Main Content: Live Preview + Catalog */}
        <div
          className={`flex min-h-0 flex-1 overflow-hidden ${
            isPhone ? 'flex-col sm:flex-row' : 'flex-col md:flex-row'
          }`}
        >
          {/* Preview Column */}
          <div
            className={`shrink-0 border-white/10 bg-slate-900/70 ${
              isPhone
                ? 'border-b p-2 sm:w-48 sm:border-r sm:border-b-0 sm:p-3'
                : 'border-b p-3.5 md:w-64 md:border-r md:border-b-0 md:flex md:flex-col md:justify-between'
            }`}
          >
            <div>
              <ShirtBackPreviewSvg
                shirtHex={shirtHex}
                pantsHex={pantsHex}
                brandId={activeClothing.shirtBrand}
                compact={isPhone}
              />

              <div
                className={`rounded-lg border border-white/10 bg-slate-950/70 text-xs ${
                  isPhone ? 'mt-2 space-y-1 p-2 text-[11px]' : 'mt-3 space-y-2 p-3'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">Back Sticker</span>
                  <span className="truncate font-bold text-amber-300">
                    {activeBrand.name}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">Shirt Color</span>
                  <span className="flex items-center gap-1.5 font-medium text-slate-200">
                    <span
                      className="inline-block h-3 w-3 rounded-sm border border-white/25"
                      style={{ backgroundColor: shirtHex }}
                    />
                    {shirtHex.toUpperCase()}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">Pants Color</span>
                  <span className="flex items-center gap-1.5 font-medium text-slate-200">
                    <span
                      className="inline-block h-3 w-3 rounded-sm border border-white/25"
                      style={{ backgroundColor: pantsHex }}
                    />
                    {pantsHex.toUpperCase()}
                  </span>
                </div>
              </div>
            </div>

            {!isPhone && (
              <p className="mt-3 hidden md:block text-[11px] leading-relaxed text-slate-400">
                Purchases equip immediately on {characterName} and show live to
                other players. Press <strong className="text-slate-200">Esc</strong> to return.
              </p>
            )}
          </div>

          {/* Catalog Column */}
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            {/* Category Tabs */}
            <div className="grid shrink-0 grid-cols-3 border-b border-white/10 bg-slate-950/60 p-1.5 gap-1.5">
              <button
                type="button"
                onClick={() => setTab('brands')}
                className={`touch-manipulation flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs font-bold transition-colors whitespace-nowrap active:scale-95 ${
                  tab === 'brands'
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Tag className="h-3.5 w-3.5" />
                <span>Back Brands</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('outfits')}
                className={`touch-manipulation flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs font-bold transition-colors whitespace-nowrap active:scale-95 ${
                  tab === 'outfits'
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Shirt className="h-3.5 w-3.5" />
                <span>Outfits</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('colors')}
                className={`touch-manipulation flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs font-bold transition-colors whitespace-nowrap active:scale-95 ${
                  tab === 'colors'
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Colors</span>
              </button>
            </div>

            {/* Scrollable Items */}
            <div className="touch-pan-y overscroll-contain flex-1 overflow-y-auto p-3.5">
              {tab === 'brands' && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Back-of-Shirt Brand Prints &amp; No-Sticker Option</span>
                    <span className="tabular-nums">{CLOTHES_BRANDS.length} styles</span>
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {CLOTHES_BRANDS.map((brand) => {
                      const isEquipped = activeClothing.shirtBrand === brand.id;
                      const isOwned =
                        brand.price === 0 || ownedBrands.includes(brand.id);
                      const canAfford = cash >= brand.price;

                      return (
                        <div
                          key={brand.id}
                          className={`flex flex-col justify-between rounded-lg border p-3 transition-colors ${
                            isEquipped
                              ? 'border-amber-400 bg-amber-500/10'
                              : 'border-white/10 bg-slate-950/75'
                          }`}
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                                  {brand.collection}
                                </div>
                                <h3 className="text-sm font-extrabold text-white">
                                  {brand.name}
                                </h3>
                              </div>
                              <span className="text-xs font-bold tabular-nums text-emerald-300">
                                {brand.price === 0
                                  ? 'FREE'
                                  : isOwned
                                    ? 'OWNED'
                                    : `$${brand.price}`}
                              </span>
                            </div>
                            <p className="mt-1.5 text-xs leading-snug text-slate-400">
                              {brand.description}
                            </p>
                          </div>

                          <button
                            type="button"
                            disabled={!isOwned && !canAfford}
                            onClick={() => onSelectBrand(brand.id)}
                            className={`touch-manipulation mt-3 flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors active:scale-95 ${
                              isEquipped
                                ? 'bg-amber-500 text-slate-950'
                                : isOwned
                                  ? 'border border-white/15 bg-slate-800 text-white hover:bg-slate-700'
                                  : canAfford
                                    ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                                    : 'cursor-not-allowed border border-white/10 bg-slate-900 text-slate-500'
                            }`}
                          >
                            {isEquipped ? (
                              <>
                                <Check className="h-3.5 w-3.5" />
                                <span>Equipped</span>
                              </>
                            ) : isOwned ? (
                              <span>
                                {brand.id === 'none'
                                  ? 'Wear Plain Back'
                                  : 'Put On Back'}
                              </span>
                            ) : (
                              <span>
                                {canAfford
                                  ? `Buy Sticker $${brand.price}`
                                  : `Need $${brand.price}`}
                              </span>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {tab === 'outfits' && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Full Shirt, Pants &amp; Sneaker Sets</span>
                    <span className="tabular-nums">{CLOTHES_OUTFITS.length} sets</span>
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {CLOTHES_OUTFITS.map((outfit) => {
                      const isEquipped = activeClothing.outfitId === outfit.id;
                      const isOwned =
                        outfit.price === 0 || ownedOutfits.includes(outfit.id);
                      const canAfford = cash >= outfit.price;
                      const oShirtHex = numberToHexCss(outfit.shirtColor);
                      const oPantsHex = numberToHexCss(outfit.pantsColor);
                      const oShoeHex = numberToHexCss(outfit.shoeColor);

                      return (
                        <div
                          key={outfit.id}
                          className={`flex flex-col justify-between rounded-lg border p-3 transition-colors ${
                            isEquipped
                              ? 'border-amber-400 bg-amber-500/10'
                              : 'border-white/10 bg-slate-950/75'
                          }`}
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                                  {outfit.category}
                                </div>
                                <h3 className="text-sm font-extrabold text-white">
                                  {outfit.name}
                                </h3>
                              </div>
                              <span className="text-xs font-bold tabular-nums text-emerald-300">
                                {outfit.price === 0
                                  ? 'FREE'
                                  : isOwned
                                    ? 'OWNED'
                                    : `$${outfit.price}`}
                              </span>
                            </div>

                            <div className="mt-2.5 flex items-center gap-2 text-[11px] text-slate-400">
                              <span
                                className="inline-block h-4 w-4 rounded-sm border border-white/25"
                                style={{ backgroundColor: oShirtHex }}
                                title="Shirt"
                              />
                              <span
                                className="inline-block h-4 w-4 rounded-sm border border-white/25"
                                style={{ backgroundColor: oPantsHex }}
                                title="Pants"
                              />
                              <span
                                className="inline-block h-4 w-4 rounded-sm border border-white/25"
                                style={{ backgroundColor: oShoeHex }}
                                title="Shoes"
                              />
                              <span>Shirt · Pants · Kicks</span>
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={!isOwned && !canAfford}
                            onClick={() => onSelectOutfit(outfit.id)}
                            className={`touch-manipulation mt-3 flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors active:scale-95 ${
                              isEquipped
                                ? 'bg-amber-500 text-slate-950'
                                : isOwned
                                  ? 'border border-white/15 bg-slate-800 text-white hover:bg-slate-700'
                                  : canAfford
                                    ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                                    : 'cursor-not-allowed border border-white/10 bg-slate-900 text-slate-500'
                            }`}
                          >
                            {isEquipped ? (
                              <>
                                <Check className="h-3.5 w-3.5" />
                                <span>Equipped</span>
                              </>
                            ) : isOwned ? (
                              <span>Wear Outfit</span>
                            ) : (
                              <span>
                                {canAfford
                                  ? `Buy Outfit $${outfit.price}`
                                  : `Need $${outfit.price}`}
                              </span>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {tab === 'colors' && (
                <div className="space-y-4">
                  <div>
                    <div className="mb-2 flex items-center justify-between text-xs">
                      <span className="font-bold text-white">Shirt Colors</span>
                      <span className="text-slate-400 tabular-nums">$80 custom dye</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {SHIRT_COLOR_SWATCHES.map((sw) => {
                        const active = activeClothing.shirtColor === sw.color;
                        return (
                          <button
                            key={sw.id}
                            type="button"
                            onClick={() => onSelectShirtColor(sw.color)}
                            className={`touch-manipulation flex min-h-[44px] items-center gap-2 rounded-lg border px-2.5 text-left text-xs font-semibold transition-colors active:scale-95 ${
                              active
                                ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                                : 'border-white/10 bg-slate-950/75 text-slate-200 hover:bg-slate-800'
                            }`}
                          >
                            <span
                              className="h-4 w-4 shrink-0 rounded-sm border border-white/25"
                              style={{ backgroundColor: sw.hex }}
                            />
                            <span className="truncate">{sw.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="mb-2 flex items-center justify-between text-xs">
                      <span className="font-bold text-white">Pants Colors</span>
                      <span className="text-slate-400 tabular-nums">$70 custom fit</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {PANTS_COLOR_SWATCHES.map((sw) => {
                        const active = activeClothing.pantsColor === sw.color;
                        return (
                          <button
                            key={sw.id}
                            type="button"
                            onClick={() => onSelectPantsColor(sw.color)}
                            className={`touch-manipulation flex min-h-[44px] items-center gap-2 rounded-lg border px-2.5 text-left text-xs font-semibold transition-colors active:scale-95 ${
                              active
                                ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                                : 'border-white/10 bg-slate-950/75 text-slate-200 hover:bg-slate-800'
                            }`}
                          >
                            <span
                              className="h-4 w-4 shrink-0 rounded-sm border border-white/25"
                              style={{ backgroundColor: sw.hex }}
                            />
                            <span className="truncate">{sw.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
