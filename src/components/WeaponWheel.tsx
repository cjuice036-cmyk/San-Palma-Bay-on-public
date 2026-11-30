import { useEffect, useRef, useState } from 'react';
import { WeaponHudSlot, WeaponId } from '../game/types';

export function WeaponSilhouette({
  id,
  className = 'h-7 w-12',
}: {
  id: WeaponId;
  className?: string;
}) {
  if (id === 'fists') {
    return (
      <svg viewBox="0 0 64 40" className={className} fill="none" aria-hidden="true">
        <path
          d="M21 15c0-2.5 2-4.5 4.5-4.5h13c2.5 0 4.5 2 4.5 4.5v5.5c0 4.5-3.2 8-8 8h-6c-4.8 0-8-3.5-8-8V15z"
          fill="currentColor"
          opacity="0.92"
        />
        <path
          d="M25.5 11v6M30 10.5v6.5M34.5 10.5v6.5M39 11v6M21 19.5h22"
          stroke="#0f172a"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <rect x="25" y="28" width="14" height="5" rx="2" fill="currentColor" opacity="0.72" />
      </svg>
    );
  }
  if (id === 'bat') {
    return (
      <svg viewBox="0 0 64 40" className={className} fill="none" aria-hidden="true">
        <path
          d="M11 28.5L47 9.5c1.8-1 4 0.3 4.6 2 0.7 1.8-0.3 3.8-2.2 4.4L13.5 31.5c-1.4 0.6-2.9-0.2-3.3-1.4-0.4-1 0-2 0.8-2.6z"
          fill="currentColor"
        />
        <path d="M12.5 27.5l8-3.8" stroke="#0f172a" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'pistol') {
    return (
      <svg viewBox="0 0 64 40" className={className} fill="none" aria-hidden="true">
        <path
          d="M15 11h33v6.5H31l-1.5 3.5h-5l-3.2 11.5h-7.2L17.5 19H15v-8z"
          fill="currentColor"
        />
        <rect x="48" y="12.5" width="3.5" height="3" rx="0.6" fill="currentColor" opacity="0.85" />
        <path d="M24.5 17.5h4.5l-1 4.5h-4.5" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    );
  }
  if (id === 'smg') {
    return (
      <svg viewBox="0 0 64 40" className={className} fill="none" aria-hidden="true">
        <path
          d="M10 14h6v-2.5h26v6h9v3h-9v2H32l-1.2 12h-4.6l1.2-12h-6l-2.8 9.5h-5.8L16 20.5H10V14z"
          fill="currentColor"
        />
        <rect x="19.5" y="21" width="5" height="3.5" rx="0.8" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    );
  }
  if (id === 'shotgun') {
    return (
      <svg viewBox="0 0 64 40" className={className} fill="none" aria-hidden="true">
        <path
          d="M6 25l12-8h40v3.2H36v2.2h18v2.2H32l-3.5 3.5H20l-9.5 5.5L6 25z"
          fill="currentColor"
        />
        <rect x="34" y="20.2" width="13" height="3.2" rx="1" fill="#0f172a" opacity="0.45" />
      </svg>
    );
  }
  if (id === 'minigun') {
    return (
      <svg viewBox="0 0 64 40" className={className} fill="none" aria-hidden="true">
        <path
          d="M6 17h12v-5h11v4h29v2.2H29v1.5h29v2.2H29v1.5h29v2.1H29v2H16v4H9v-5.5H6v-9z"
          fill="currentColor"
        />
        <rect x="19" y="10" width="9" height="3" rx="1" fill="currentColor" opacity="0.85" />
        <rect x="44" y="14.5" width="3" height="12.5" rx="0.8" fill="currentColor" opacity="0.9" />
      </svg>
    );
  }
  // rifle / carbine
  return (
    <svg viewBox="0 0 64 40" className={className} fill="none" aria-hidden="true">
      <path
        d="M5 18l9-2.5h9v-2.5h11v2.5h15v2.2h10v2.5H49v2.3H34l2.5 10.5h-5l-2.4-10.5h-5.5l-2.2 8.5h-5l2-8.5H14L5 25v-7z"
        fill="currentColor"
      />
      <rect x="25.5" y="10.2" width="7" height="2.8" rx="0.8" fill="currentColor" opacity="0.9" />
    </svg>
  );
}

interface WeaponWheelProps {
  weapons: WeaponHudSlot[];
  equippedWeapon: WeaponId;
  isPhone?: boolean;
  onSelectWeapon: (id: WeaponId) => void;
  onHoverWeapon?: (id: WeaponId) => void;
  onClose: () => void;
}

const SIZE = 380;
const CX = SIZE / 2;
const CY = SIZE / 2;
const INNER_R = 76;
const OUTER_R = 176;
const ICON_R = 128;

function polarToXY(cx: number, cy: number, radius: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + Math.cos(rad) * radius,
    y: cy + Math.sin(rad) * radius,
  };
}

function buildWedgePath(startDeg: number, endDeg: number): string {
  const gapDeg = 2.4;
  const a0 = startDeg + gapDeg;
  const a1 = endDeg - gapDeg;
  const pOut0 = polarToXY(CX, CY, OUTER_R, a0);
  const pOut1 = polarToXY(CX, CY, OUTER_R, a1);
  const pIn1 = polarToXY(CX, CY, INNER_R, a1);
  const pIn0 = polarToXY(CX, CY, INNER_R, a0);
  return [
    `M ${pOut0.x.toFixed(2)} ${pOut0.y.toFixed(2)}`,
    `A ${OUTER_R} ${OUTER_R} 0 0 1 ${pOut1.x.toFixed(2)} ${pOut1.y.toFixed(2)}`,
    `L ${pIn1.x.toFixed(2)} ${pIn1.y.toFixed(2)}`,
    `A ${INNER_R} ${INNER_R} 0 0 0 ${pIn0.x.toFixed(2)} ${pIn0.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

export function WeaponWheel({
  weapons,
  equippedWeapon,
  isPhone = false,
  onSelectWeapon,
  onHoverWeapon,
  onClose,
}: WeaponWheelProps) {
  const [hoveredId, setHoveredId] = useState<WeaponId>(equippedWeapon);
  const wheelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setHoveredId(equippedWeapon);
  }, [equippedWeapon]);

  const updateHovered = (id: WeaponId) => {
    setHoveredId(id);
    onHoverWeapon?.(id);
  };

  const count = weapons.length || 6;
  const stepDeg = 360 / count;
  // Center index 0 at top (-90 deg)
  const startOffset = -90 - stepDeg / 2;

  const activeSlot =
    weapons.find((w) => w.id === hoveredId) ??
    weapons.find((w) => w.id === equippedWeapon) ??
    weapons[0];

  const handlePointerMove = (clientX: number, clientY: number) => {
    const el = wheelRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const dx = clientX - (rect.left + rect.width / 2);
    const dy = clientY - (rect.top + rect.height / 2);
    const dist = Math.hypot(dx, dy);
    if (dist < rect.width * 0.16) return;
    const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
    let rel = (deg - startOffset) % 360;
    if (rel < 0) rel += 360;
    const idx = Math.floor(rel / stepDeg) % count;
    if (weapons[idx]) {
      updateHovered(weapons[idx].id);
    }
  };

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center p-4 select-none"
      style={{ backgroundColor: 'rgba(6, 9, 16, 0.72)' }}
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={wheelRef}
        className="relative flex items-center justify-center"
        style={
          isPhone
            ? { width: 'min(80vw, 74dvh, 256px)', height: 'min(80vw, 74dvh, 256px)' }
            : { width: 'min(88vw, 380px)', height: 'min(88vw, 380px)' }
        }
        onPointerMove={(e) => handlePointerMove(e.clientX, e.clientY)}
      >
        <svg
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          className="h-full w-full overflow-visible drop-shadow-2xl"
        >
          {weapons.map((slot, index) => {
            const a0 = startOffset + index * stepDeg;
            const a1 = a0 + stepDeg;
            const mid = a0 + stepDeg / 2;
            const pos = polarToXY(CX, CY, ICON_R, mid);
            const isHovered = activeSlot?.id === slot.id;
            const isEquipped = equippedWeapon === slot.id;
            const empty = !slot.infiniteAmmo && slot.clipAmmo === 0 && slot.reserveAmmo === 0;

            return (
              <g
                key={slot.id}
                className="cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectWeapon(slot.id);
                }}
                onPointerEnter={() => updateHovered(slot.id)}
              >
                <path
                  d={buildWedgePath(a0, a1)}
                  fill={
                    isHovered
                      ? 'rgba(245, 158, 11, 0.34)'
                      : isEquipped
                        ? 'rgba(56, 189, 248, 0.22)'
                        : 'rgba(13, 19, 33, 0.92)'
                  }
                  stroke={
                    isHovered
                      ? '#fbbf24'
                      : isEquipped
                        ? '#38bdf8'
                        : 'rgba(255, 255, 255, 0.14)'
                  }
                  strokeWidth={isHovered ? 2.4 : 1.3}
                />

                {/* Hotkey pill badge */}
                <text
                  x={pos.x}
                  y={pos.y - 22}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="700"
                  fill={isHovered ? '#fde68a' : '#94a3b8'}
                >
                  [{index + 1}] {slot.shortName}
                </text>

                {/* Ammo counter */}
                <text
                  x={pos.x}
                  y={pos.y + 27}
                  textAnchor="middle"
                  fontSize="10.5"
                  fontWeight="700"
                  fill={
                    empty
                      ? '#f87171'
                      : slot.infiniteAmmo
                        ? '#94a3b8'
                        : isHovered
                          ? '#ffffff'
                          : '#cbd5e1'
                  }
                >
                  {slot.infiniteAmmo
                    ? '∞'
                    : `${slot.clipAmmo} / ${slot.reserveAmmo}`}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Positioned crisp HTML SVG Weapon Silhouettes inside each radial slot */}
        {weapons.map((slot, index) => {
          const mid = startOffset + index * stepDeg + stepDeg / 2;
          const pos = polarToXY(CX, CY, ICON_R, mid);
          const isHovered = activeSlot?.id === slot.id;
          return (
            <button
              key={`icon-${slot.id}`}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelectWeapon(slot.id);
              }}
              onPointerEnter={() => updateHovered(slot.id)}
              aria-label={`Equip ${slot.name}`}
              className={`pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 transition-transform ${
                isHovered ? 'scale-110 text-amber-200' : 'text-slate-100'
              }`}
              style={{
                left: `${(pos.x / SIZE) * 100}%`,
                top: `${(pos.y / SIZE) * 100}%`,
              }}
            >
              <WeaponSilhouette
                id={slot.id}
                className={isPhone ? 'h-5 w-9' : 'h-7 w-13 sm:h-8 sm:w-14'}
              />
            </button>
          );
        })}

        {/* Central Weapon Details & Stat Bars Hub */}
        {activeSlot && (
          <div
            className={`pointer-events-none absolute flex flex-col items-center justify-center rounded-full border border-white/15 text-center shadow-xl ${
              isPhone ? 'h-[37%] w-[37%] px-2' : 'h-[142px] w-[142px] px-3'
            }`}
            style={{ backgroundColor: 'rgba(9, 13, 22, 0.96)' }}
          >
            <div
              className={`font-bold uppercase tracking-widest text-amber-400 ${
                isPhone ? 'text-[7px]' : 'text-[9px]'
              }`}
            >
              {activeSlot.category}
            </div>
            <div
              className={`font-display mt-0.5 font-bold text-white leading-tight ${
                isPhone ? 'text-[10px]' : 'text-xs sm:text-sm'
              }`}
            >
              {activeSlot.name}
            </div>
            <div
              className={`mt-0.5 font-semibold tabular-nums text-slate-300 ${
                isPhone ? 'text-[8px]' : 'text-[10px]'
              }`}
            >
              {activeSlot.infiniteAmmo
                ? 'Melee · ∞'
                : `${activeSlot.clipAmmo}/${activeSlot.reserveAmmo}`}
            </div>

            {!isPhone && (
              <div className="mt-2 flex w-full flex-col gap-1 px-2">
                <StatRow label="DMG" value={activeSlot.damageStat} color="bg-amber-400" />
                <StatRow label="ROF" value={activeSlot.fireRateStat} color="bg-sky-400" />
                <StatRow label="RNG" value={activeSlot.rangeStat} color="bg-emerald-400" />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom close hint */}
      <div
        className={`pointer-events-none fixed left-1/2 -translate-x-1/2 rounded-lg border border-white/10 font-medium text-slate-200 shadow-lg whitespace-nowrap ${
          isPhone ? 'bottom-2.5 px-3 py-1 text-[10px]' : 'bottom-8 px-4 py-1.5 text-xs'
        }`}
        style={{ backgroundColor: 'rgba(9, 13, 22, 0.9)' }}
      >
        {isPhone ? (
          <span>Tap a weapon or tap outside to close</span>
        ) : (
          <>
            Click a weapon or press <strong className="text-amber-300">1–7</strong> ·{' '}
            <strong className="text-white">Q / Esc</strong> to close
          </>
        )}
      </div>
    </div>
  );
}

function StatRow({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: string;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="w-6 text-left text-[8.5px] font-semibold text-slate-400">
        {label}
      </span>
      <div className="h-1 flex-1 overflow-hidden rounded-full bg-slate-800">
        <div
          className={`h-full ${color}`}
          style={{ width: `${Math.max(5, Math.min(100, value))}%` }}
        />
      </div>
    </div>
  );
}
