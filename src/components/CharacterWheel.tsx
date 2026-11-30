import { useEffect, useRef, useState } from 'react';
import { CharacterHudProfile, CharacterId } from '../game/types';

export function CharacterPortrait({
  character,
  className = 'h-10 w-10',
}: {
  character: CharacterHudProfile;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
      <circle
        cx="24"
        cy="24"
        r="22"
        fill="#0f172a"
        stroke={character.accentColor}
        strokeWidth="2.2"
      />
      {/* Shoulders / Shirt */}
      <path
        d="M9 41c1.6-7.2 7.4-11 15-11s13.4 3.8 15 11"
        fill={character.shirtHex}
      />
      {/* Neck */}
      <rect x="20.5" y="25" width="7" height="6" rx="2" fill={character.skinHex} />
      {/* Head */}
      <ellipse cx="24" cy="19.5" rx="7.2" ry="8.4" fill={character.skinHex} />
      {/* Hair */}
      <path
        d="M16.5 18.2c0-5.4 3.4-8.8 7.5-8.8s7.5 3.4 7.5 8.8c-1.8-2.4-4.2-3.4-7.5-3.4s-5.7 1-7.5 3.4z"
        fill={character.hairHex}
      />
      {/* Eyes & Smile */}
      <circle cx="21.4" cy="19.8" r="1.15" fill="#0f172a" />
      <circle cx="26.6" cy="19.8" r="1.15" fill="#0f172a" />
      <path
        d="M21.5 23.6c1.5 1.1 3.5 1.1 5 0"
        stroke="#7c2d12"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

interface CharacterWheelProps {
  characters: CharacterHudProfile[];
  activeCharacter: CharacterId;
  isPhone?: boolean;
  onSelectCharacter: (id: CharacterId) => void;
  onHoverCharacter?: (id: CharacterId) => void;
  onClose: () => void;
}

const SIZE = 380;
const CX = SIZE / 2;
const CY = SIZE / 2;
const INNER_R = 78;
const OUTER_R = 176;
const ICON_R = 129;

function polarToXY(cx: number, cy: number, radius: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + Math.cos(rad) * radius,
    y: cy + Math.sin(rad) * radius,
  };
}

function buildWedgePath(startDeg: number, endDeg: number): string {
  const gapDeg = 3.0;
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

export function CharacterWheel({
  characters,
  activeCharacter,
  isPhone = false,
  onSelectCharacter,
  onHoverCharacter,
  onClose,
}: CharacterWheelProps) {
  const [hoveredId, setHoveredId] = useState<CharacterId>(activeCharacter);
  const wheelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setHoveredId(activeCharacter);
  }, [activeCharacter]);

  const updateHovered = (id: CharacterId) => {
    setHoveredId(id);
    onHoverCharacter?.(id);
  };

  const count = characters.length || 3;
  const stepDeg = 360 / count;
  // Center Marc (index 0) at top (-90 deg)
  const startOffset = -90 - stepDeg / 2;

  const activeSlot =
    characters.find((c) => c.id === hoveredId) ??
    characters.find((c) => c.id === activeCharacter) ??
    characters[0];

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
    if (characters[idx]) {
      updateHovered(characters[idx].id);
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
          {characters.map((char, index) => {
            const a0 = startOffset + index * stepDeg;
            const a1 = a0 + stepDeg;
            const mid = a0 + stepDeg / 2;
            const pos = polarToXY(CX, CY, ICON_R, mid);
            const isHovered = activeSlot?.id === char.id;
            const isActive = activeCharacter === char.id;

            return (
              <g
                key={char.id}
                className="cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectCharacter(char.id);
                }}
                onPointerEnter={() => updateHovered(char.id)}
              >
                <path
                  d={buildWedgePath(a0, a1)}
                  fill={
                    isHovered
                      ? 'rgba(245, 158, 11, 0.30)'
                      : isActive
                        ? 'rgba(56, 189, 248, 0.22)'
                        : 'rgba(13, 19, 33, 0.94)'
                  }
                  stroke={
                    isHovered
                      ? char.accentColor
                      : isActive
                        ? '#38bdf8'
                        : 'rgba(255, 255, 255, 0.16)'
                  }
                  strokeWidth={isHovered ? 2.6 : 1.4}
                />

                <text
                  x={pos.x}
                  y={pos.y - 26}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="700"
                  fill={isHovered ? '#fde68a' : '#94a3b8'}
                >
                  [{index + 1}] {isActive ? 'ACTIVE' : 'SWITCH'}
                </text>

                <text
                  x={pos.x}
                  y={pos.y + 30}
                  textAnchor="middle"
                  fontSize="12.5"
                  fontWeight="800"
                  fill="#ffffff"
                >
                  {char.name.toUpperCase()}
                </text>
                <text
                  x={pos.x}
                  y={pos.y + 42}
                  textAnchor="middle"
                  fontSize="8.2"
                  fontWeight="600"
                  fill={isHovered ? '#fef08a' : '#cbd5e1'}
                >
                  {char.district}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Character SVG Bust Portraits positioned inside each radial wedge */}
        {characters.map((char, index) => {
          const mid = startOffset + index * stepDeg + stepDeg / 2;
          const pos = polarToXY(CX, CY, ICON_R, mid);
          const isHovered = activeSlot?.id === char.id;
          return (
            <button
              key={`portrait-${char.id}`}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelectCharacter(char.id);
              }}
              onPointerEnter={() => updateHovered(char.id)}
              aria-label={`Switch to ${char.name}`}
              className={`pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 transition-transform ${
                isHovered ? 'scale-110' : 'scale-100'
              }`}
              style={{
                left: `${(pos.x / SIZE) * 100}%`,
                top: `${(pos.y / SIZE) * 100}%`,
              }}
            >
              <CharacterPortrait
                character={char}
                className={isPhone ? 'h-8 w-8' : 'h-11 w-11 sm:h-12 sm:w-12'}
              />
            </button>
          );
        })}

        {/* Central Character Bio & Stat Bars Hub */}
        {activeSlot && (
          <div
            className={`pointer-events-none absolute flex flex-col items-center justify-center rounded-full border border-white/15 text-center shadow-xl ${
              isPhone ? 'h-[39%] w-[39%] px-1.5' : 'h-[150px] w-[150px] px-3'
            }`}
            style={{ backgroundColor: 'rgba(9, 13, 22, 0.96)' }}
          >
            <div
              className={`font-bold uppercase tracking-widest ${
                isPhone ? 'text-[7px]' : 'text-[9px]'
              }`}
              style={{ color: activeSlot.accentColor }}
            >
              {activeSlot.title}
            </div>
            <div
              className={`font-display mt-0.5 font-extrabold text-white leading-tight ${
                isPhone ? 'text-xs' : 'text-sm'
              }`}
            >
              {activeSlot.name}
            </div>
            <div
              className={`mt-0.5 font-semibold text-cyan-200 leading-tight truncate ${
                isPhone ? 'text-[7.5px] max-w-[92px]' : 'text-[9px] max-w-[130px]'
              }`}
            >
              {activeSlot.district}
            </div>
            {!isPhone && (
              <>
                <div className="mt-0.5 text-[9px] font-medium text-slate-300 leading-tight line-clamp-1 px-1">
                  HP {activeSlot.maxHealth} · {activeSlot.perk.split('·')[0].trim()}
                </div>

                <div className="mt-2 flex w-full flex-col gap-1 px-2">
                  <StatRow label="PWR" value={activeSlot.powerStat} color="bg-amber-400" />
                  <StatRow label="TGH" value={activeSlot.toughnessStat} color="bg-emerald-400" />
                  <StatRow label="SPD" value={activeSlot.speedStat} color="bg-sky-400" />
                </div>
              </>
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
          <span>Tap a character or tap outside to close</span>
        ) : (
          <>
            Click a character or press <strong className="text-amber-300">1–3</strong> ·{' '}
            <strong className="text-white">G / Esc</strong> to close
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
