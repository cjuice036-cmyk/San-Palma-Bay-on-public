import {
  ChevronLeft,
  ChevronRight,
  ListMusic,
  Power,
  Radio,
} from 'lucide-react';
import { useState } from 'react';
import {
  RADIO_STATION_ORDER,
  RADIO_STATIONS,
  RadioStationId,
} from '../game/radio';

function EqualizerBars({
  active,
  accentColor,
}: {
  active: boolean;
  accentColor: string;
}) {
  return (
    <div
      className="flex h-3.5 items-end gap-[2px]"
      aria-hidden="true"
    >
      {[0.45, 0.9, 0.65, 1.0].map((heightRatio, idx) => (
        <span
          key={idx}
          className={`w-[3px] rounded-xs transition-all ${
            active ? 'animate-pulse' : ''
          }`}
          style={{
            height: active ? `${Math.round(heightRatio * 14)}px` : '3px',
            backgroundColor: active ? accentColor : '#475569',
            animationDelay: `${idx * 130}ms`,
            animationDuration: '680ms',
          }}
        />
      ))}
    </div>
  );
}

interface RadioBannerProps {
  station: RadioStationId;
  hasToastAbove: boolean;
}

export function RadioNotificationBanner({
  station,
  hasToastAbove,
}: RadioBannerProps) {
  const spec = RADIO_STATIONS[station];
  const isOff = station === 'off';

  return (
    <div
      className={`pointer-events-none fixed left-1/2 z-20 -translate-x-1/2 transition-all duration-200 ${
        hasToastAbove ? 'top-29' : 'top-20'
      }`}
    >
      <div
        className="flex items-center gap-3 rounded-xl border px-3.5 py-2 shadow-2xl"
        style={{
          backgroundColor: 'rgba(9, 13, 22, 0.92)',
          borderColor: isOff ? 'rgba(100, 116, 139, 0.45)' : `${spec.accentColor}80`,
        }}
      >
        <div
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10"
          style={{
            backgroundColor: isOff ? 'rgba(51, 65, 85, 0.45)' : `${spec.accentColor}22`,
            color: spec.accentColor,
          }}
        >
          <Radio className="h-4 w-4" />
        </div>

        <div className="min-w-0 leading-tight">
          <div className="flex items-center gap-2">
            <span
              className="font-display text-xs font-extrabold tracking-wider uppercase"
              style={{ color: spec.accentColor }}
            >
              {spec.frequency}
            </span>
            <span className="text-xs font-bold text-white truncate">
              {spec.name}
            </span>
          </div>
          <div className="mt-0.5 text-[11px] text-slate-300 truncate">
            {isOff ? 'Audio Muted' : `${spec.genre} · ${spec.nowPlaying}`}
          </div>
        </div>

        <EqualizerBars active={!isOff} accentColor={spec.accentColor} />
      </div>
    </div>
  );
}

interface RadioHudWidgetProps {
  station: RadioStationId;
  compact?: boolean;
  onSelectStation: (station: RadioStationId) => void;
  onCycleStation: (delta: 1 | -1) => void;
  onTogglePower: () => void;
}

export function RadioHudWidget({
  station,
  compact = false,
  onSelectStation,
  onCycleStation,
  onTogglePower,
}: RadioHudWidgetProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const spec = RADIO_STATIONS[station];
  const isOff = station === 'off';

  return (
    <div className="pointer-events-auto relative flex flex-col items-end">
      {pickerOpen && (
        <div
          className={`absolute ${
            compact ? 'top-full mt-1.5' : 'bottom-full mb-1.5'
          } right-0 z-30 w-56 rounded-xl border border-white/15 p-1.5 shadow-2xl`}
          style={{ backgroundColor: 'rgba(9, 13, 22, 0.96)' }}
        >
          <div className="flex items-center justify-between px-2 py-1 text-[10px] font-bold tracking-wider uppercase text-slate-400">
            <span>FM Stations</span>
            <span>Genre</span>
          </div>
          <div className="flex flex-col gap-0.5">
            {RADIO_STATION_ORDER.map((id) => {
              const item = RADIO_STATIONS[id];
              const selected = id === station;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    onSelectStation(id);
                    setPickerOpen(false);
                  }}
                  className={`flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left transition-colors ${
                    selected
                      ? 'bg-white/15 text-white'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: item.accentColor }}
                    />
                    <div className="min-w-0 leading-tight">
                      <div className="truncate text-[11px] font-bold">
                        {id === 'off' ? 'Turn Off Radio' : item.name}
                      </div>
                      <div className="truncate text-[9px] text-slate-400">
                        {item.frequency}
                      </div>
                    </div>
                  </div>
                  <span
                    className="shrink-0 text-[9px] font-semibold"
                    style={{ color: id === 'off' ? '#94a3b8' : item.accentColor }}
                  >
                    {id === 'off' ? 'OFF' : item.genre}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div
        className={`flex flex-col gap-1.5 rounded-xl border px-3 py-2 shadow-lg ${
          compact ? 'min-w-[184px]' : 'min-w-[210px]'
        }`}
        style={{
          backgroundColor: 'rgba(9, 13, 22, 0.86)',
          borderColor: isOff ? 'rgba(255, 255, 255, 0.1)' : `${spec.accentColor}55`,
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setPickerOpen((prev) => !prev)}
            title="Choose Radio Station"
            aria-label={`Vehicle radio: ${spec.name} (${spec.genre}). Click to pick station`}
            className="flex min-w-0 flex-1 items-center gap-2 text-left transition-opacity hover:opacity-90"
          >
            <EqualizerBars active={!isOff} accentColor={spec.accentColor} />
            <div className="min-w-0 leading-tight">
              <div className="flex items-center gap-1.5">
                <span
                  className="font-display text-[10px] font-extrabold tracking-wider uppercase"
                  style={{ color: spec.accentColor }}
                >
                  {spec.frequency}
                </span>
                <span className="truncate text-xs font-bold text-white">
                  {spec.name}
                </span>
              </div>
              <div className="truncate text-[10px] text-slate-300">
                {isOff ? 'Radio turned off' : spec.genre}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setPickerOpen((prev) => !prev)}
            aria-label="Open station list"
            title="Station List"
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-white/10 bg-white/5 text-slate-300 transition-colors hover:bg-white/15 hover:text-white"
          >
            <ListMusic className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex items-center justify-between gap-1.5 pt-0.5">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onCycleStation(-1)}
              aria-label="Previous radio station"
              title="Previous Station (B)"
              className="flex h-6 w-7 items-center justify-center rounded-md border border-white/10 bg-white/5 text-slate-200 transition-colors hover:bg-white/15 hover:text-white"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onCycleStation(1)}
              aria-label="Next radio station"
              title="Next Station (N)"
              className="flex h-6 w-7 items-center justify-center rounded-md border border-white/10 bg-white/5 text-slate-200 transition-colors hover:bg-white/15 hover:text-white"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={onTogglePower}
            aria-label={isOff ? 'Turn on radio' : 'Turn off radio'}
            title={isOff ? 'Turn On Radio (0)' : 'Turn Off Radio (0)'}
            className={`flex h-6 items-center gap-1 rounded-md border px-2 text-[10px] font-bold transition-colors ${
              isOff
                ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                : 'border-rose-400/45 bg-rose-500/20 text-rose-200 hover:bg-rose-500/30'
            }`}
          >
            <Power className="h-3 w-3" />
            <span>{isOff ? 'Turn On' : 'Turn Off'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
