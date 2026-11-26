import { useEffect, useRef, useState } from 'react';

interface LoadingSlide {
  src: string;
  alt: string;
  caption: string;
  district: string;
}

const LOADING_SLIDES: LoadingSlide[] = [
  {
    src: '/src/assets/images/loading_gangster_crew_1795597473910.jpg',
    alt: 'Three streetwise gangster crewmates standing beside a dark SUV at sunset',
    caption: 'The Crew · Marc, Miggy & Zach',
    district: 'Ocean Avenue',
  },
  {
    src: '/src/assets/images/loading_muscle_getaway_1795597474214.jpg',
    alt: 'Black classic muscle car speeding down a palm-lined boulevard at dusk',
    caption: 'High-Speed Getaway',
    district: 'Downtown Strip',
  },
  {
    src: '/src/assets/images/loading_pier_boss_1795597474196.jpg',
    alt: 'Gangster boss leaning against a classic coastal cruiser near the illuminated pier',
    caption: 'Marc · Coastal Territory',
    district: 'Ocean Beach & Pier',
  },
  {
    src: '/src/assets/images/loading_skyline_heist_1795597474633.jpg',
    alt: 'Armed enforcer standing beside a silver sports coupe overlooking the harbor',
    caption: 'Eastside Heavy Hitters',
    district: 'Harbor Docks & Industrial',
  },
];

const LOADING_STAGES = [
  'Loading San Palma Bay',
  'Streaming Coastal Districts & Roads',
  'Staging Crew, Vehicles & Aircraft',
  'Entering Ocean Avenue',
];

interface LoadingScreenProps {
  onComplete: () => void;
}

export function LoadingScreen({ onComplete }: LoadingScreenProps) {
  const [progress, setProgress] = useState(0);
  const [slideIndex, setSlideIndex] = useState(0);
  const [prevSlideIndex, setPrevSlideIndex] = useState(0);
  const [failedSlides, setFailedSlides] = useState<Record<number, boolean>>({});
  const slideIndexRef = useRef(0);
  const completedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const totalDurationMs = 6000;
    const startMs = performance.now();
    let rafId = 0;
    let finishTimer = 0;

    const step = (now: number) => {
      const elapsed = Math.max(0, now - startMs);
      const raw = Math.max(0, Math.min(1, elapsed / totalDurationMs));
      // Natural slightly eased loading curve that reaches 100% cleanly
      const eased = raw < 0.85 ? (raw / 0.85) * 0.9 : 0.9 + ((raw - 0.85) / 0.15) * 0.1;
      const pct = Math.max(0, Math.min(100, Math.round(eased * 100)));
      setProgress(pct);

      const nextSlide = Math.max(
        0,
        Math.min(
          LOADING_SLIDES.length - 1,
          Math.floor(raw * LOADING_SLIDES.length),
        ),
      );
      if (nextSlide !== slideIndexRef.current) {
        setPrevSlideIndex(slideIndexRef.current);
        slideIndexRef.current = nextSlide;
        setSlideIndex(nextSlide);
      }

      if (raw < 1) {
        rafId = window.requestAnimationFrame(step);
      } else if (!completedRef.current) {
        completedRef.current = true;
        setProgress(100);
        finishTimer = window.setTimeout(() => {
          onCompleteRef.current();
        }, 280);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(finishTimer);
    };
  }, []);

  // Preload only the upcoming slide rather than decoding all 4 bitmaps at once
  useEffect(() => {
    const nextSlide = LOADING_SLIDES[slideIndex + 1];
    if (!nextSlide) return;
    const img = new Image();
    img.src = nextSlide.src;
  }, [slideIndex]);

  const currentSlide = LOADING_SLIDES[slideIndex] ?? LOADING_SLIDES[0];
  const stageIdx = Math.max(
    0,
    Math.min(
      LOADING_STAGES.length - 1,
      Math.floor((progress / 100) * LOADING_STAGES.length),
    ),
  );

  return (
    <div className="fixed inset-0 z-40 flex flex-col justify-end overflow-hidden bg-slate-950 text-white select-none">
      {/* Fallback Styled Gradient Backdrop */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-slate-950 via-slate-900 to-amber-950/70" />

      {/* Rotating Gangster Loading Screen Pictures with Crossfade + Subtle Motion */}
      {LOADING_SLIDES.map((slide, idx) => {
        const active = idx === slideIndex;
        const keepMounted = active || idx === prevSlideIndex;
        if (!keepMounted || failedSlides[idx]) return null;
        return (
          <img
            key={slide.src}
            src={slide.src}
            alt={slide.alt}
            referrerPolicy="no-referrer"
            decoding="async"
            onError={() =>
              setFailedSlides((prev) => ({
                ...prev,
                [idx]: true,
              }))
            }
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center transition-[opacity,transform] duration-1000 ease-out"
            style={{
              opacity: active ? 1 : 0,
              transform: active ? 'scale(1.04)' : 'scale(1)',
            }}
          />
        );
      })}

      {/* Contrast Scrims */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/92 via-black/42 to-black/25" />

      {/* Top Title Header */}
      <div className="pointer-events-none absolute top-6 left-6 right-6 flex items-center justify-between sm:top-8 sm:left-12 sm:right-12">
        <span className="font-display text-sm font-bold tracking-widest uppercase text-amber-300">
          San Palma Bay
        </span>
        <span className="text-xs font-medium text-slate-300">
          {currentSlide?.caption ?? 'The Crew'} · {currentSlide?.district ?? 'San Palma Bay'}
        </span>
      </div>

      {/* Bottom Loading Bar & Status */}
      <div className="relative z-10 w-full px-6 pb-8 sm:px-12 sm:pb-10">
        <div className="mx-auto max-w-5xl">
          <div className="mb-2.5 flex items-baseline justify-between gap-4">
            <span className="text-sm font-semibold tracking-wide text-slate-100">
              {LOADING_STAGES[stageIdx]}
            </span>
            <span className="font-mono text-sm font-bold text-amber-300 tabular-nums">
              {progress}%
            </span>
          </div>

          <div
            role="progressbar"
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Game loading progress"
            className="h-2.5 w-full overflow-hidden rounded-full bg-white/15"
          >
            <div
              className="h-full w-full origin-left rounded-full bg-gradient-to-r from-amber-500 via-orange-400 to-amber-300 transition-transform duration-150 ease-out"
              style={{ transform: `scaleX(${Math.max(0.02, progress / 100)})` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
