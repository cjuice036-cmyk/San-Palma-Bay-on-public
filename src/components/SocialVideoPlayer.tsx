import { Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ProceduralVideoScene } from '../game/types';

interface SocialVideoPlayerProps {
  videoUrl?: string;
  posterDataUrl?: string;
  videoScene?: ProceduralVideoScene;
  durationSec?: number;
  className?: string;
  autoPlay?: boolean;
  compact?: boolean;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

export function SocialVideoPlayer({
  videoUrl,
  posterDataUrl,
  videoScene,
  durationSec = 8,
  className = 'h-48 w-full',
  autoPlay = true,
  compact = false,
}: SocialVideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [playing, setPlaying] = useState(autoPlay);
  const [muted, setMuted] = useState(true);
  const [progress, setProgress] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [totalSec, setTotalSec] = useState(durationSec);
  const simTimeRef = useRef(0);

  // Sync real HTML5 <video> element state
  useEffect(() => {
    const vid = videoRef.current;
    if (!videoUrl || !vid) return;
    vid.muted = muted;
    if (playing) {
      vid.play().catch(() => {});
    } else {
      vid.pause();
    }
  }, [videoUrl, playing, muted]);

  // Procedural animated video loop when playing seeded San Palma Bay video clips
  useEffect(() => {
    if (videoUrl || !videoScene) return;
    let rafId = 0;
    let lastTs = performance.now();

    const drawFrame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      if (playing) {
        simTimeRef.current = (simTimeRef.current + dt) % Math.max(1, totalSec);
        const t = simTimeRef.current;
        setElapsedSec(t);
        setProgress(t / Math.max(1, totalSec));
      }

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        renderSceneFrame(ctx, canvas.width, canvas.height, videoScene, simTimeRef.current, totalSec);
      }
      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(rafId);
  }, [videoUrl, videoScene, playing, totalSec]);

  const togglePlay = () => {
    setPlaying((prev) => !prev);
  };

  return (
    <div className={`relative overflow-hidden bg-slate-950 select-none ${className}`}>
      {videoUrl ? (
        <video
          ref={videoRef}
          src={videoUrl}
          poster={posterDataUrl}
          loop
          muted={muted}
          playsInline
          onClick={togglePlay}
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) setTotalSec(Math.round(d));
          }}
          onTimeUpdate={(e) => {
            const v = e.currentTarget;
            if (v.duration && Number.isFinite(v.duration)) {
              setElapsedSec(v.currentTime);
              setProgress(v.currentTime / v.duration);
            }
          }}
          className="h-full w-full cursor-pointer object-cover"
        />
      ) : (
        <canvas
          ref={canvasRef}
          width={480}
          height={290}
          onClick={togglePlay}
          className="h-full w-full cursor-pointer object-cover"
        />
      )}

      {/* Top Left VIDEO Badge */}
      <div className="pointer-events-none absolute top-2 left-2 flex items-center gap-1.5 rounded bg-black/65 px-2 py-0.5 text-[9px] font-extrabold tracking-wider text-white">
        <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
        <span>VIDEO</span>
      </div>

      {/* Center Play Indicator when paused */}
      {!playing && (
        <button
          type="button"
          onClick={togglePlay}
          aria-label="Play video"
          className="absolute inset-0 flex items-center justify-center bg-black/35 text-white transition-colors hover:bg-black/45"
        >
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-slate-950 shadow-lg">
            <Play className="h-5 w-5 fill-slate-950 ml-0.5" />
          </div>
        </button>
      )}

      {/* Bottom Video Controls Strip */}
      <div className="absolute inset-x-0 bottom-0 flex flex-col gap-1 bg-gradient-to-t from-black/85 via-black/40 to-transparent px-2.5 pt-4 pb-2">
        <div
          className="h-1 w-full cursor-pointer overflow-hidden rounded-full bg-white/25"
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
            if (videoUrl && videoRef.current && videoRef.current.duration) {
              videoRef.current.currentTime = frac * videoRef.current.duration;
            } else {
              simTimeRef.current = frac * totalSec;
            }
            setElapsedSec(frac * totalSec);
            setProgress(frac);
          }}
        >
          <div
            className="h-full bg-sky-400"
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </div>

        <div className="flex items-center justify-between text-[10px] font-semibold text-white">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={togglePlay}
              aria-label={playing ? 'Pause video' : 'Play video'}
              className="flex h-5 w-5 items-center justify-center rounded bg-white/15 hover:bg-white/30"
            >
              {playing ? (
                <Pause className="h-3 w-3" />
              ) : (
                <Play className="h-3 w-3 ml-0.5" />
              )}
            </button>
            <span className="tabular-nums text-slate-200">
              {formatClock(elapsedSec)} / {formatClock(totalSec)}
            </span>
          </div>

          {!compact && (
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? 'Unmute video' : 'Mute video'}
              className="flex h-5 w-5 items-center justify-center rounded bg-white/15 hover:bg-white/30"
            >
              {muted ? (
                <VolumeX className="h-3 w-3 text-slate-300" />
              ) : (
                <Volume2 className="h-3 w-3 text-emerald-300" />
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function renderSceneFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  scene: ProceduralVideoScene,
  t: number,
  duration: number,
): void {
  const phase = (t % duration) / duration;

  if (scene === 'stunt_harbor') {
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.65);
    sky.addColorStop(0, '#0284c7');
    sky.addColorStop(1, '#bae6fd');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Bay water & dock
    ctx.fillStyle = '#0369a1';
    ctx.fillRect(0, h * 0.62, w, h * 0.38);
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, h * 0.72, w, h * 0.28);

    // Harbor cranes / containers
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(w * 0.1, h * 0.52, 56, 48);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(w * 0.24, h * 0.56, 48, 36);
    ctx.fillStyle = '#0f766e';
    ctx.fillRect(w * 0.72, h * 0.54, 64, 44);

    // Ramp
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(w * 0.28, h * 0.72);
    ctx.lineTo(w * 0.44, h * 0.58);
    ctx.lineTo(w * 0.44, h * 0.72);
    ctx.closePath();
    ctx.fill();

    // Jumping sports car arc
    const carT = (phase * 1.4) % 1;
    const cx = w * (0.12 + carT * 0.8);
    const jumpArc = carT > 0.3 ? Math.sin(Math.min(1, (carT - 0.3) / 0.55) * Math.PI) : 0;
    const cy = h * 0.68 - jumpArc * h * 0.36;
    const tilt = carT > 0.3 && carT < 0.85 ? -0.28 + (carT - 0.3) * 0.7 : 0;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tilt);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-26, -12, 52, 16);
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(-14, -20, 26, 9);
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.arc(-15, 5, 6, 0, Math.PI * 2);
    ctx.arc(15, 5, 6, 0, Math.PI * 2);
    ctx.fill();
    // Exhaust trail sparks
    ctx.fillStyle = '#fde047';
    ctx.fillRect(-38 - (t * 20) % 10, -4, 12, 4);
    ctx.restore();
    return;
  }

  if (scene === 'pier_sunset') {
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.65);
    sky.addColorStop(0, '#4c1d95');
    sky.addColorStop(0.5, '#db2777');
    sky.addColorStop(1, '#fb923c');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Sun glowing near horizon
    const sunY = h * (0.44 + Math.sin(phase * Math.PI * 2) * 0.03);
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(w * 0.68, sunY, 36, 0, Math.PI * 2);
    ctx.fill();

    // Animated ocean waves
    ctx.fillStyle = '#0c4a6e';
    ctx.fillRect(0, h * 0.56, w, h * 0.44);
    ctx.fillStyle = 'rgba(251, 146, 60, 0.35)';
    for (let row = 0; row < 6; row++) {
      const y = h * (0.6 + row * 0.065);
      const shift = Math.sin(t * 2.4 + row) * 18;
      ctx.fillRect(w * 0.48 + shift, y, 120 - row * 12, 3);
    }

    // Sailboat gliding
    const bx = w * (0.2 + phase * 0.55);
    const by = h * 0.64 + Math.sin(t * 3) * 3;
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(bx - 18, by);
    ctx.lineTo(bx + 18, by);
    ctx.lineTo(bx + 10, by + 9);
    ctx.lineTo(bx - 12, by + 9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.moveTo(bx, by - 28);
    ctx.lineTo(bx + 15, by - 2);
    ctx.lineTo(bx, by - 2);
    ctx.closePath();
    ctx.fill();

    // Wooden Pier & Palms silhouette on left
    ctx.fillStyle = '#1e1b4b';
    ctx.fillRect(0, h * 0.74, w * 0.45, h * 0.26);
    for (let p = 0; p < 3; p++) {
      const px = 42 + p * 52;
      const sway = Math.sin(t * 1.8 + p) * 5;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(px, h * 0.75);
      ctx.quadraticCurveTo(px + sway, h * 0.54, px + 8 + sway, h * 0.42);
      ctx.stroke();
    }
    return;
  }

  if (scene === 'downtown_cruise') {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#020617');
    sky.addColorStop(1, '#1e1b4b');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Parallax scrolling skyscrapers
    const scroll = (t * 95) % 120;
    for (let i = -1; i < 6; i++) {
      const x = i * 110 - scroll;
      const bh = 85 + ((i * 37) % 60);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x, h * 0.62 - bh, 86, bh);
      ctx.fillStyle = '#38bdf8';
      for (let wy = h * 0.62 - bh + 12; wy < h * 0.6 - 10; wy += 16) {
        ctx.fillRect(x + 12, wy, 10, 6);
        ctx.fillRect(x + 36, wy, 10, 6);
        ctx.fillRect(x + 60, wy, 10, 6);
      }
    }

    // Wet neon asphalt
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, h * 0.62, w, h * 0.38);
    ctx.fillStyle = '#facc15';
    const dashOffset = (t * 240) % 64;
    for (let dx = -64; dx < w + 64; dx += 64) {
      ctx.fillRect(dx - dashOffset, h * 0.81, 32, 4);
    }

    // Cruising muscle car + glowing tail-light streaks
    const cy = h * 0.76 + Math.sin(t * 4.5) * 2;
    ctx.fillStyle = 'rgba(239, 68, 68, 0.45)';
    ctx.fillRect(w * 0.15, cy - 4, w * 0.32, 6);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(w * 0.46, cy - 16, 86, 22);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(w * 0.49, cy - 26, 44, 11);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(w * 0.46, cy - 10, 6, 6);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(w * 0.46 + 80, cy - 10, 6, 6);
    return;
  }

  // robbery_cctv scene
  ctx.fillStyle = '#0b1320';
  ctx.fillRect(0, 0, w, h);

  // Store interior shelves & counter
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(20, 44, w - 40, h * 0.56);
  ctx.fillStyle = '#475569';
  ctx.fillRect(40, h * 0.6, w - 80, 26);

  // Cashier with hands up
  const shake = Math.sin(t * 9) * 2;
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(w * 0.68, h * 0.44 + shake, 22, 34);
  ctx.fillStyle = '#f1c27d';
  ctx.beginPath();
  ctx.arc(w * 0.68 + 11, h * 0.39 + shake, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(w * 0.68, h * 0.48 + shake);
  ctx.lineTo(w * 0.68 - 10, h * 0.34 + shake);
  ctx.moveTo(w * 0.68 + 22, h * 0.48 + shake);
  ctx.lineTo(w * 0.68 + 32, h * 0.34 + shake);
  ctx.stroke();

  // Masked robber with duffel bag
  const stepX = w * (0.28 + Math.sin(phase * Math.PI * 2) * 0.05);
  ctx.fillStyle = '#334155';
  ctx.fillRect(stepX, h * 0.46, 24, 38);
  ctx.fillStyle = '#090d16'; // ski mask
  ctx.beginPath();
  ctx.arc(stepX + 12, h * 0.41, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#14532d'; // loot duffel
  ctx.fillRect(stepX - 10, h * 0.52, 14, 20);

  // Flashing red/blue SPPD strobe reflection through storefront window
  const sirenRed = Math.floor(t * 5) % 2 === 0;
  ctx.fillStyle = sirenRed ? 'rgba(239, 68, 68, 0.16)' : 'rgba(59, 130, 246, 0.16)';
  ctx.fillRect(0, 0, w, h);

  // CCTV Scanlines & Timestamp
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let y = 0; y < h; y += 6) {
    ctx.fillRect(0, y, w, 1);
  }
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 12px monospace';
  ctx.fillText(`CCTV CAM-02 · STORE HOLDUP · 00:${Math.floor(t).toString().padStart(2, '0')}`, 20, h - 18);
}
