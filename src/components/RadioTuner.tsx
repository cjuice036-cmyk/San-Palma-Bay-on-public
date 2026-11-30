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
  isPhone?: boolean;
}

export function RadioNotificationBanner({
  station,
  hasToastAbove,
  isPhone = false,
}: RadioBannerProps) {
  const spec = RADIO_STATIONS[station];
  const isOff = station === 'off';

  return (
    <div
      className={`pointer-events-none fixed left-1/2 z-20 -translate-x-1/2 transition-all duration-200 ${
        isPhone
          ? hasToastAbove
            ? 'top-21'
            : 'top-13'
          : hasToastAbove
            ? 'top-29'
            : 'top-20'
      }`}
    >
      <div
        className={`flex items-center rounded-xl border shadow-2xl ${
          isPhone ? 'gap-2 px-2.5 py-1.5' : 'gap-3 px-3.5 py-2'
        }`}
        style={{
          backgroundColor: 'rgba(9, 13, 22, 0.92)',
          borderColor: isOff ? 'rgba(100, 116, 139, 0.45)' : `${spec.accentColor}80`,
        }}
      >
        <div
          className={`flex shrink-0 items-center justify-center rounded-lg border border-white/10 ${
            isPhone ? 'h-6 w-6' : 'h-8 w-8'
          }`}
          style={{
            backgroundColor: isOff ? 'rgba(51, 65, 85, 0.45)' : `${spec.accentColor}22`,
            color: spec.accentColor,
          }}
        >
          <Radio className={isPhone ? 'h-3 w-3' : 'h-4 w-4'} />
        </div>

        <div className="min-w-0 leading-tight">
          <div className="flex items-center gap-1.5">
            <span
              className={`font-display font-extrabold tracking-wider uppercase ${
                isPhone ? 'text-[10px]' : 'text-xs'
              }`}
              style={{ color: spec.accentColor }}
            >
              {spec.frequency}
            </span>
            <span className={`font-bold text-white truncate ${isPhone ? 'text-[10px]' : 'text-xs'}`}>
              {spec.name}
            </span>
          </div>
          <div className={`mt-0.5 text-slate-300 truncate ${isPhone ? 'text-[9.5px]' : 'text-[11px]'}`}>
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
  isPhone?: boolean;
  onSelectStation: (station: RadioStationId) => void;
  onCycleStation: (delta: 1 | -1) => void;
  onTogglePower: () => void;
}

export function RadioHudWidget({
  station,
  compact = false,
  isPhone = false,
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
          } right-0 z-30 ${isPhone ? 'w-44 p-1' : 'w-56 p-1.5'} rounded-xl border border-white/15 shadow-2xl`}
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
        className={`flex flex-col border shadow-lg ${
          isPhone
            ? 'min-w-[134px] gap-1 rounded-lg px-2 py-1'
            : `gap-1.5 rounded-xl px-3 py-2 ${compact ? 'min-w-[184px]' : 'min-w-[210px]'}`
        }`}
        style={{
          backgroundColor: 'rgba(9, 13, 22, 0.86)',
          borderColor: isOff ? 'rgba(255, 255, 255, 0.1)' : `${spec.accentColor}55`,
        }}
      >
        <div className={`flex items-center justify-between ${isPhone ? 'gap-1.5' : 'gap-2'}`}>
          <button
            type="button"
            onClick={() => setPickerOpen((prev) => !prev)}
            title="Choose Radio Station"
            aria-label={`Vehicle radio: ${spec.name} (${spec.genre}). Click to pick station`}
            className={`flex min-w-0 flex-1 items-center text-left transition-opacity hover:opacity-90 ${
              isPhone ? 'gap-1.5' : 'gap-2'
            }`}
          >
            <EqualizerBars active={!isOff} accentColor={spec.accentColor} />
            <div className="min-w-0 leading-tight">
              <div className="flex items-center gap-1">
                <span
                  className={`font-display font-extrabold tracking-wider uppercase ${
                    isPhone ? 'text-[8.5px]' : 'text-[10px]'
                  }`}
                  style={{ color: spec.accentColor }}
                >
                  {spec.frequency}
                </span>
                <span
                  className={`truncate font-bold text-white ${
                    isPhone ? 'text-[10px] max-w-[68px]' : 'text-xs'
                  }`}
                >
                  {spec.name}
                </span>
              </div>
              {!isPhone && (
                <div className="truncate text-[10px] text-slate-300">
                  {isOff ? 'Radio turned off' : spec.genre}
                </div>
              )}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setPickerOpen((prev) => !prev)}
            aria-label="Open station list"
            title="Station List"
            className={`flex shrink-0 items-center justify-center rounded-md border border-white/10 bg-white/5 text-slate-300 transition-colors hover:bg-white/15 hover:text-white ${
              isPhone ? 'h-5 w-5' : compact ? 'h-7.5 w-7.5' : 'h-6 w-6'
            }`}
          >
            <ListMusic className={isPhone ? 'h-3 w-3' : compact ? 'h-4 w-4' : 'h-3.5 w-3.5'} />
          </button>
        </div>

        <div className="flex items-center justify-between gap-1 pt-0.5">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onCycleStation(-1)}
              aria-label="Previous radio station"
              title="Previous Station (B)"
              className={`flex items-center justify-center rounded-md border border-white/10 bg-white/5 text-slate-200 transition-colors hover:bg-white/15 hover:text-white ${
                isPhone ? 'h-5 w-5.5' : compact ? 'h-7.5 w-8.5' : 'h-6 w-7'
              }`}
            >
              <ChevronLeft className={isPhone ? 'h-3 w-3' : compact ? 'h-4 w-4' : 'h-3.5 w-3.5'} />
            </button>
            <button
              type="button"
              onClick={() => onCycleStation(1)}
              aria-label="Next radio station"
              title="Next Station (N)"
              className={`flex items-center justify-center rounded-md border border-white/10 bg-white/5 text-slate-200 transition-colors hover:bg-white/15 hover:text-white ${
                isPhone ? 'h-5 w-5.5' : compact ? 'h-7.5 w-8.5' : 'h-6 w-7'
              }`}
            >
              <ChevronRight className={isPhone ? 'h-3 w-3' : compact ? 'h-4 w-4' : 'h-3.5 w-3.5'} />
            </button>
          </div>

          <button
            type="button"
            onClick={onTogglePower}
            aria-label={isOff ? 'Turn on radio' : 'Turn off radio'}
            title={isOff ? 'Turn On Radio (0)' : 'Turn Off Radio (0)'}
            className={`flex items-center gap-1 rounded-md border font-bold transition-colors ${
              isPhone
                ? 'h-5 px-1.5 text-[9px]'
                : compact
                  ? 'h-7.5 px-2.5 text-[11px]'
                  : 'h-6 px-2 text-[10px]'
            } ${
              isOff
                ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                : 'border-rose-400/45 bg-rose-500/20 text-rose-200 hover:bg-rose-500/30'
            }`}
          >
            <Power className={isPhone ? 'h-2.5 w-2.5' : 'h-3.5 w-3.5'} />
            <span>{isPhone ? (isOff ? 'On' : 'Off') : isOff ? 'Turn On' : 'Turn Off'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
