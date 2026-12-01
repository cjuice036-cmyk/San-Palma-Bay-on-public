import { useEffect, useRef } from 'react';
import { MinimapBlip } from '../game/types';

interface MinimapProps {
  playerX: number;
  playerZ: number;
  playerHeading: number;
  wantedFlashing: boolean;
  wantedLevel: number;
  blips: MinimapBlip[];
  size?: number;
}

const ROAD_X = [-60, 0, 60, 120, 180, 240, 300, 360];
const ROAD_Z = [-300, -240, -180, -120, -60, 0, 60, 120, 180, 240, 300];

export function Minimap({
  playerX,
  playerZ,
  playerHeading,
  wantedFlashing,
  wantedLevel,
  blips,
  size = 164,
}: MinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const half = size * 0.5;
    const scale = 0.72 * (size / 164); // pixels per meter

    ctx.clearRect(0, 0, size, size);
    ctx.save();

    // Circular radar mask
    ctx.beginPath();
    ctx.arc(half, half, half - 2, 0, Math.PI * 2);
    ctx.clip();

    // Land background
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, size, size);

    const toMap = (wx: number, wz: number): [number, number] => [
      half + (wx - playerX) * scale,
      half + (wz - playerZ) * scale,
    ];

    // Ocean Bay west of beachLineX (-85)
    const [beachEdgeX] = toMap(-85, playerZ);
    ctx.fillStyle = '#0c4a6e';
    ctx.fillRect(0, 0, Math.max(0, beachEdgeX), size);

    // Sandy beach strip (-85 to -67)
    const [sandEndX] = toMap(-67, playerZ);
    ctx.fillStyle = '#a1885d';
    ctx.fillRect(
      beachEdgeX,
      0,
      Math.max(0, sandEndX - beachEdgeX),
      size,
    );

    // Harbor Pier
    const [pierLeft, pierTop] = toMap(-156, 33);
    ctx.fillStyle = '#78553a';
    ctx.fillRect(pierLeft, pierTop, 82 * scale, 12 * scale);

    // San Palma International Airport concrete apron & runways
    const [apronX, apronY] = toMap(205, 72);
    ctx.fillStyle = '#334155';
    ctx.fillRect(apronX, apronY, 260 * scale, 194 * scale);

    // Main Runway 09/27
    const [rw1X, rw1Y] = toMap(222, 203);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(rw1X, rw1Y, 224 * scale, 26 * scale);
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.55)';
    ctx.lineWidth = Math.max(1, 1.4 * scale);
    ctx.setLineDash([5 * scale, 4 * scale]);
    ctx.beginPath();
    ctx.moveTo(rw1X + 4 * scale, rw1Y + 13 * scale);
    ctx.lineTo(rw1X + 220 * scale, rw1Y + 13 * scale);
    ctx.stroke();
    ctx.setLineDash([]);

    // Crosswind Runway 18/36
    const [rw2X, rw2Y] = toMap(417, 84);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(rw2X, rw2Y, 18 * scale, 136 * scale);
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.45)';
    ctx.setLineDash([4 * scale, 4 * scale]);
    ctx.beginPath();
    ctx.moveTo(rw2X + 9 * scale, rw2Y + 4 * scale);
    ctx.lineTo(rw2X + 9 * scale, rw2Y + 132 * scale);
    ctx.stroke();
    ctx.setLineDash([]);

    // Road Grid (avenues > 180 stop at Airport northern perimeter z=67; cross streets > 60 stop at x=187)
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = Math.max(2, 14 * scale);
    for (const rx of ROAD_X) {
      const zMax = rx > 180 ? 67 : 307;
      const [mx, my1] = toMap(rx, -307);
      const [, my2] = toMap(rx, zMax);
      ctx.beginPath();
      ctx.moveTo(mx, my1);
      ctx.lineTo(mx, my2);
      ctx.stroke();
    }
    for (const rz of ROAD_Z) {
      const xMax = rz > 60 ? 187 : 367;
      const [mx1, my] = toMap(-67, rz);
      const [mx2] = toMap(xMax, rz);
      ctx.beginPath();
      ctx.moveTo(mx1, my);
      ctx.lineTo(mx2, my);
      ctx.stroke();
    }

    // Blips (Ramps, Airport, Airplanes, Vehicles, Police, Separated Crewmates)
    const policeFlash = Math.floor(Date.now() / 220) % 2 === 0;
    for (let i = 0; i < blips.length; i++) {
      const b = blips[i];
      const [rawX, rawY] = toMap(b.x, b.z);

      if (
        b.kind === 'crew' ||
        b.kind === 'mission' ||
        b.kind === 'side_mission' ||
        b.kind === 'check' ||
        b.kind === 'safehouse' ||
        b.kind === 'enemy' ||
        b.kind === 'lemonade' ||
        b.kind === 'police_station' ||
        b.kind === 'hospital' ||
        b.kind === 'clothes'
      ) {
        const dx = rawX - half;
        const dy = rawY - half;
        const dist = Math.hypot(dx, dy);
        const maxR = half - 10;
        const bx = dist > maxR && dist > 0.001 ? half + (dx / dist) * maxR : rawX;
        const by = dist > maxR && dist > 0.001 ? half + (dy / dist) * maxR : rawY;

        if (b.kind === 'mission') {
          ctx.fillStyle = '#f59e0b';
          ctx.strokeStyle = '#090d16';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(bx, by, 6.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#090d16';
          ctx.font = 'bold 8.5px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('M', bx, by + 0.5);
        } else if (b.kind === 'side_mission') {
          ctx.fillStyle = '#10b981';
          ctx.strokeStyle = '#090d16';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(bx, by, 6.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#090d16';
          ctx.font = 'bold 8.5px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('S', bx, by + 0.5);
        } else if (b.kind === 'check') {
          ctx.fillStyle = '#22d3ee';
          ctx.strokeStyle = '#090d16';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(bx, by, 6.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#090d16';
          ctx.font = 'bold 9px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('✓', bx, by + 0.5);
        } else if (b.kind === 'safehouse') {
          ctx.fillStyle = '#10b981';
          ctx.strokeStyle = '#090d16';
          ctx.lineWidth = 1.5;
          ctx.fillRect(bx - 5.5, by - 5.5, 11, 11);
          ctx.strokeRect(bx - 5.5, by - 5.5, 11, 11);
          ctx.fillStyle = '#090d16';
          ctx.font = 'bold 8px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('H', bx, by + 0.5);
        } else if (b.kind === 'police_station') {
          ctx.fillStyle = '#2563eb';
          ctx.strokeStyle = '#e0f2fe';
          ctx.lineWidth = 1.4;
          ctx.fillRect(bx - 5.5, by - 5.5, 11, 11);
          ctx.strokeRect(bx - 5.5, by - 5.5, 11, 11);
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 8.5px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('P', bx, by + 0.5);
        } else if (b.kind === 'hospital') {
          ctx.fillStyle = '#f8fafc';
          ctx.strokeStyle = '#dc2626';
          ctx.lineWidth = 1.5;
          ctx.fillRect(bx - 5.5, by - 5.5, 11, 11);
          ctx.strokeRect(bx - 5.5, by - 5.5, 11, 11);
          ctx.fillStyle = '#dc2626';
          ctx.fillRect(bx - 3.6, by - 1.2, 7.2, 2.4);
          ctx.fillRect(bx - 1.2, by - 3.6, 2.4, 7.2);
        } else if (b.kind === 'clothes') {
          ctx.fillStyle = '#f59e0b';
          ctx.strokeStyle = '#090d16';
          ctx.lineWidth = 1.5;
          ctx.fillRect(bx - 5.5, by - 5.5, 11, 11);
          ctx.strokeRect(bx - 5.5, by - 5.5, 11, 11);
          ctx.fillStyle = '#090d16';
          ctx.font = 'bold 8.5px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('C', bx, by + 0.5);
        } else if (b.kind === 'lemonade') {
          ctx.fillStyle = '#fde047';
          ctx.strokeStyle = '#090d16';
          ctx.lineWidth = 1.5;
          ctx.fillRect(bx - 5.2, by - 5.2, 10.4, 10.4);
          ctx.strokeRect(bx - 5.2, by - 5.2, 10.4, 10.4);
          ctx.fillStyle = '#090d16';
          ctx.font = 'bold 8px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('L', bx, by + 0.5);
        } else if (b.kind === 'enemy') {
          ctx.fillStyle = '#ef4444';
          ctx.strokeStyle = '#090d16';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(bx, by, 4.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.fillStyle = b.color ?? '#f59e0b';
          ctx.strokeStyle = '#090d16';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(bx, by, 4.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        continue;
      }

      const bx = rawX;
      const by = rawY;
      if (bx < 2 || bx > size - 2 || by < 2 || by > size - 2) continue;

      if (b.kind === 'ramp') {
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(bx - 3, by - 3, 6, 6);
      } else if (b.kind === 'airport') {
        ctx.fillStyle = '#0ea5e9';
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 1.2;
        ctx.fillRect(bx - 4.5, by - 4.5, 9, 9);
        ctx.strokeRect(bx - 4.5, by - 4.5, 9, 9);
      } else if (b.kind === 'gym') {
        ctx.fillStyle = '#f97316';
        ctx.strokeStyle = '#fff7ed';
        ctx.lineWidth = 1.2;
        ctx.fillRect(bx - 4, by - 4, 8, 8);
        ctx.strokeRect(bx - 4, by - 4, 8, 8);
      } else if (b.kind === 'interior') {
        ctx.fillStyle = '#10b981';
        ctx.strokeStyle = '#ecfdf5';
        ctx.lineWidth = 1;
        ctx.fillRect(bx - 3.5, by - 3.5, 7, 7);
        ctx.strokeRect(bx - 3.5, by - 3.5, 7, 7);
      } else if (b.kind === 'police' && wantedLevel > 0) {
        ctx.fillStyle = policeFlash ? '#ef4444' : '#3b82f6';
        ctx.beginPath();
        ctx.arc(bx, by, 4, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.kind === 'plane') {
        ctx.save();
        ctx.translate(bx, by);
        const h = b.heading ?? 0;
        ctx.rotate(-Math.atan2(Math.sin(h), Math.cos(h)) + Math.PI);
        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(0, -4.5);
        ctx.lineTo(4.2, 2.2);
        ctx.lineTo(0.9, 1.6);
        ctx.lineTo(0.9, 4);
        ctx.lineTo(-0.9, 4);
        ctx.lineTo(-0.9, 1.6);
        ctx.lineTo(-4.2, 2.2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (b.kind === 'car') {
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath();
        ctx.arc(bx, by, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Player Arrow at center
    ctx.save();
    ctx.translate(half, half);
    const angle = Math.atan2(Math.sin(playerHeading), Math.cos(playerHeading));
    ctx.rotate(-angle + Math.PI);
    ctx.fillStyle = '#22d3ee';
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -6.5);
    ctx.lineTo(4.5, 5.5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-4.5, 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();

    // Wanted border ring
    ctx.strokeStyle =
      wantedLevel > 0
        ? wantedFlashing && policeFlash
          ? '#ef4444'
          : '#3b82f6'
        : 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = wantedLevel > 0 ? 3 : 2;
    ctx.beginPath();
    ctx.arc(half, half, half - 2, 0, Math.PI * 2);
    ctx.stroke();
  }, [playerX, playerZ, playerHeading, wantedFlashing, wantedLevel, blips, size]);

  return (
    <div
      className="relative rounded-full shadow-2xl"
      style={{
        width: size,
        height: size,
        backgroundColor: 'rgba(9, 13, 22, 0.88)',
      }}
    >
      <canvas
        ref={canvasRef}
        width={size}
        height={size}
        className="block rounded-full"
      />
      <span className="absolute top-1 left-1/2 -translate-x-1/2 text-[9px] font-bold tracking-wider text-slate-300">
        N
      </span>
    </div>
  );
}
