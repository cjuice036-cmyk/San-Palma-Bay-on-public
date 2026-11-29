import {
  ArrowDown,
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  Car,
  Crosshair,
  CupSoda,
  Dumbbell,
  Focus,
  Footprints,
  Hand,
  HeartPulse,
  Megaphone,
  MessageCircle,
  PersonStanding,
  Plane,
  RotateCw,
  Save,
  Swords,
  Users,
} from 'lucide-react';
import { useCallback, useRef, useState } from 'react';
import { WeaponId } from '../game/types';

interface MobileControlsProps {
  inVehicle: boolean;
  inAircraft: boolean;
  inHelicopterGunner: boolean;
  canStealCar: boolean;
  canTalkNpc: boolean;
  bailOutDanger: boolean;
  equippedWeapon: WeaponId;
  isAiming: boolean;
  crouched: boolean;
  activeCharacterName: string;
  nearGymStation: string | null;
  nearSavePoint: boolean;
  nearLemonadeStand: boolean;
  nearHospitalAid: boolean;
  nearElevatorLabel: string | null;
  canInteractKirsMission: boolean;
  kirsMissionStatus: 'available' | 'active' | 'completed';
  kirsLemonadesSold: number;
  onJoystickChange: (x: number, y: number) => void;
  onSprintChange: (active: boolean) => void;
  onFireChange: (active: boolean) => void;
  onToggleAim: () => void;
  onToggleCrouch: () => void;
  onReload: () => void;
  onToggleWheel: () => void;
  onToggleCharWheel: () => void;
  onJump: () => void;
  onInteractCar: () => void;
  onExercise: () => void;
  onSaveGame: () => void;
  onBuyLemonade: () => void;
  onHospitalHeal: () => void;
  onUseElevator: () => void;
  onRagdollDive: () => void;
  onDriveInputChange: (throttle: number, steer: number, handbrake: boolean) => void;
  onFlightPitchChange: (pitch: number) => void;
  onHorn: () => void;
  onTalkNpc: () => void;
}

export function MobileControls({
  inVehicle,
  inAircraft,
  inHelicopterGunner,
  canStealCar,
  canTalkNpc,
  bailOutDanger,
  equippedWeapon,
  isAiming,
  crouched,
  activeCharacterName,
  nearGymStation,
  nearSavePoint,
  nearLemonadeStand,
  nearHospitalAid,
  nearElevatorLabel,
  canInteractKirsMission,
  kirsMissionStatus,
  kirsLemonadesSold,
  onJoystickChange,
  onSprintChange,
  onFireChange,
  onToggleAim,
  onToggleCrouch,
  onReload,
  onToggleWheel,
  onToggleCharWheel,
  onJump,
  onInteractCar,
  onExercise,
  onSaveGame,
  onBuyLemonade,
  onHospitalHeal,
  onUseElevator,
  onRagdollDive,
  onDriveInputChange,
  onFlightPitchChange,
  onHorn,
  onTalkNpc,
}: MobileControlsProps) {
  // Analog joystick state
  const joyBaseRef = useRef<HTMLDivElement | null>(null);
  const joyPointerId = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [sprintActive, setSprintActive] = useState(false);
  const pitchStateRef = useRef({ climb: false, dive: false });
  const [pitchUi, setPitchUi] = useState({ climb: false, dive: false });

  const setPitchFlag = useCallback(
    (key: 'climb' | 'dive', val: boolean) => {
      pitchStateRef.current[key] = val;
      const p = (pitchStateRef.current.climb ? 1 : 0) - (pitchStateRef.current.dive ? 1 : 0);
      onFlightPitchChange(p);
      setPitchUi({ ...pitchStateRef.current });
    },
    [onFlightPitchChange],
  );

  // Driving pedal multi-touch state
  const driveStateRef = useRef({
    gas: false,
    brake: false,
    left: false,
    right: false,
    handbrake: false,
  });
  const [driveUi, setDriveUi] = useState({
    gas: false,
    brake: false,
    left: false,
    right: false,
    handbrake: false,
  });

  const flushDrive = useCallback(() => {
    const d = driveStateRef.current;
    const throttle = (d.gas ? 1 : 0) - (d.brake ? 1 : 0);
    const steer = (d.left ? 1 : 0) - (d.right ? 1 : 0);
    onDriveInputChange(throttle, steer, d.handbrake);
    setDriveUi({ ...d });
  }, [onDriveInputChange]);

  const setDriveFlag = useCallback(
    (key: keyof typeof driveStateRef.current, val: boolean) => {
      driveStateRef.current[key] = val;
      flushDrive();
    },
    [flushDrive],
  );

  // Joystick pointer handlers
  const updateJoystickFromEvent = (clientX: number, clientY: number) => {
    const el = joyBaseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const maxR = rect.width * 0.38;

    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnobOffset({ x: dx, y: dy });
    onJoystickChange(dx / maxR, -dy / maxR);
  };

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    joyPointerId.current = e.pointerId;
    updateJoystickFromEvent(e.clientX, e.clientY);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    updateJoystickFromEvent(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    joyPointerId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onJoystickChange(0, 0);
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between px-4 pb-5 sm:px-7 sm:pb-7">
      {/* LEFT THUMB ZONE: Analog Stick, Steer Pad, or Gunner Aim Hint */}
      <div className="pointer-events-auto touch-none select-none">
        {inHelicopterGunner ? (
          <div
            className="pointer-events-none rounded-xl border border-emerald-400/40 px-3 py-2 text-[11px] font-bold text-emerald-200 shadow-lg"
            style={{ backgroundColor: 'rgba(9, 13, 22, 0.72)' }}
          >
            Drag Screen to Aim M134
          </div>
        ) : inVehicle ? (
          <div className="flex flex-col items-start gap-2.5">
            {/* Drive-By Action Row (hidden when piloting aircraft) */}
            {!inAircraft && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Drive-By Fire"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.currentTarget.setPointerCapture(e.pointerId);
                    onFireChange(true);
                  }}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    onFireChange(false);
                  }}
                  onPointerCancel={() => onFireChange(false)}
                  className="flex h-11 items-center gap-1 rounded-full border-2 border-red-400/80 px-3 text-[10px] font-extrabold text-red-100 shadow-lg active:scale-95"
                  style={{ backgroundColor: 'rgba(185, 28, 28, 0.72)' }}
                >
                  <Crosshair className="h-3.5 w-3.5" />
                  <span>FIRE</span>
                </button>
                <button
                  type="button"
                  aria-label={isAiming ? 'Exit Drive-By Aim' : 'Drive-By Aim'}
                  aria-pressed={isAiming}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onToggleAim();
                  }}
                  className={`flex h-10 items-center gap-1 rounded-full border px-2.5 text-[10px] font-bold active:scale-95 ${
                    isAiming
                      ? 'border-amber-400 bg-amber-500/40 text-amber-100'
                      : 'border-white/25 text-slate-100'
                  }`}
                  style={
                    isAiming ? undefined : { backgroundColor: 'rgba(9, 13, 22, 0.82)' }
                  }
                >
                  <Focus className="h-3.5 w-3.5" />
                  <span>{isAiming ? 'AIM ON' : 'AIM'}</span>
                </button>
                {equippedWeapon !== 'fists' && equippedWeapon !== 'bat' && (
                  <button
                    type="button"
                    aria-label="Reload Weapon"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onReload();
                    }}
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-sky-400/50 text-sky-100 active:scale-95"
                    style={{ backgroundColor: 'rgba(9, 13, 22, 0.82)' }}
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Open Weapon Wheel"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onToggleWheel();
                  }}
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-amber-400/55 text-amber-200 active:scale-95"
                  style={{ backgroundColor: 'rgba(9, 13, 22, 0.82)' }}
                >
                  <Swords className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            <div className="flex items-center gap-3">
              <button
                type="button"
                aria-label="Steer Left"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setDriveFlag('left', true);
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  setDriveFlag('left', false);
                }}
                onPointerCancel={() => setDriveFlag('left', false)}
                className={`flex h-16 w-16 items-center justify-center rounded-2xl border transition-transform active:scale-95 ${
                  driveUi.left
                    ? 'border-cyan-400 bg-cyan-500/35 text-white'
                    : 'border-white/20 text-slate-200'
                }`}
                style={
                  driveUi.left ? undefined : { backgroundColor: 'rgba(9, 13, 22, 0.78)' }
                }
              >
                <ArrowLeft className="h-7 w-7" />
              </button>
              <button
                type="button"
                aria-label="Steer Right"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setDriveFlag('right', true);
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  setDriveFlag('right', false);
                }}
                onPointerCancel={() => setDriveFlag('right', false)}
                className={`flex h-16 w-16 items-center justify-center rounded-2xl border transition-transform active:scale-95 ${
                  driveUi.right
                    ? 'border-cyan-400 bg-cyan-500/35 text-white'
                    : 'border-white/20 text-slate-200'
                }`}
                style={
                  driveUi.right ? undefined : { backgroundColor: 'rgba(9, 13, 22, 0.78)' }
                }
              >
                <ArrowRight className="h-7 w-7" />
              </button>
            </div>
          </div>
        ) : (
          <div
            ref={joyBaseRef}
            onPointerDown={handleJoyDown}
            onPointerMove={handleJoyMove}
            onPointerUp={handleJoyUp}
            onPointerCancel={handleJoyUp}
            aria-label="Movement Joystick"
            className="relative flex h-32 w-32 items-center justify-center rounded-full border-2 border-white/25 shadow-xl"
            style={{ backgroundColor: 'rgba(9, 13, 22, 0.62)' }}
          >
            {/* Inner guide ring */}
            <div className="pointer-events-none h-20 w-20 rounded-full border border-white/10" />
            {/* Movable Thumb Knob */}
            <div
              className="pointer-events-none absolute flex h-13 w-13 items-center justify-center rounded-full border-2 border-white/50 bg-slate-200/85 shadow-lg"
              style={{
                transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
              }}
            >
              <div className="h-4 w-4 rounded-full bg-slate-800/40" />
            </div>
          </div>
        )}
      </div>

      {/* RIGHT THUMB ZONE: Gunner Fire, Action Cluster, or Pedals */}
      <div className="pointer-events-auto touch-none select-none">
        {inHelicopterGunner ? (
          <div className="flex flex-col items-end gap-2">
            <button
              type="button"
              aria-label="Fire Helicopter Machine Gun"
              onPointerDown={(e) => {
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                onFireChange(true);
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                onFireChange(false);
              }}
              onPointerCancel={() => onFireChange(false)}
              className="flex h-20 w-20 flex-col items-center justify-center rounded-full border-2 border-red-400/85 text-xs font-extrabold tracking-wide text-red-100 shadow-2xl active:scale-90"
              style={{ backgroundColor: 'rgba(185, 28, 28, 0.78)' }}
            >
              <Crosshair className="h-7 w-7" />
              <span>FIRE MG</span>
            </button>
          </div>
        ) : inVehicle ? (
          <div className="flex flex-col items-end gap-3">
            {/* Upper driving/flight actions */}
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                aria-label="Open Character Wheel"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onToggleCharWheel();
                }}
                className="flex h-12 items-center gap-1 rounded-full border border-cyan-400/50 px-3 text-[10px] font-bold text-cyan-200 active:scale-95"
                style={{ backgroundColor: 'rgba(9, 13, 22, 0.78)' }}
              >
                <Users className="h-4 w-4" />
                <span>{activeCharacterName.toUpperCase()}</span>
              </button>

              {inAircraft ? (
                <>
                  <button
                    type="button"
                    aria-label="Pitch Dive"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      e.currentTarget.setPointerCapture(e.pointerId);
                      setPitchFlag('dive', true);
                    }}
                    onPointerUp={(e) => {
                      e.stopPropagation();
                      setPitchFlag('dive', false);
                    }}
                    onPointerCancel={() => setPitchFlag('dive', false)}
                    className={`flex h-13 w-13 flex-col items-center justify-center rounded-full border text-[10px] font-bold active:scale-95 ${
                      pitchUi.dive
                        ? 'border-amber-400 bg-amber-500/40 text-amber-100'
                        : 'border-white/20 text-slate-200'
                    }`}
                    style={
                      pitchUi.dive
                        ? undefined
                        : { backgroundColor: 'rgba(9, 13, 22, 0.78)' }
                    }
                  >
                    <ArrowDown className="h-4 w-4" />
                    <span>DIVE</span>
                  </button>
                  <button
                    type="button"
                    aria-label="Pitch Climb"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      e.currentTarget.setPointerCapture(e.pointerId);
                      setPitchFlag('climb', true);
                    }}
                    onPointerUp={(e) => {
                      e.stopPropagation();
                      setPitchFlag('climb', false);
                    }}
                    onPointerCancel={() => setPitchFlag('climb', false)}
                    className={`flex h-13 w-13 flex-col items-center justify-center rounded-full border text-[10px] font-bold active:scale-95 ${
                      pitchUi.climb
                        ? 'border-sky-400 bg-sky-500/40 text-sky-100'
                        : 'border-sky-400/50 text-sky-200'
                    }`}
                    style={
                      pitchUi.climb
                        ? undefined
                        : { backgroundColor: 'rgba(9, 13, 22, 0.78)' }
                    }
                  >
                    <ArrowUp className="h-4 w-4" />
                    <span>CLIMB</span>
                  </button>
                </>
              ) : (
                <>
                  {canInteractKirsMission && (
                    <button
                      type="button"
                      aria-label="Kirsney Scooter Delivery"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        onTalkNpc();
                      }}
                      className="flex h-12 items-center gap-1 rounded-full border border-amber-400 bg-amber-500/45 px-3 text-[10px] font-extrabold text-amber-100 shadow-lg active:scale-95"
                    >
                      <CupSoda className="h-3.5 w-3.5" />
                      <span>
                        {kirsMissionStatus === 'active' && kirsLemonadesSold > 0
                          ? 'COLLECT $100'
                          : 'KIRSNEY'}
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label="Horn"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onHorn();
                    }}
                    className="flex h-12 w-12 items-center justify-center rounded-full border border-white/20 text-slate-200 active:scale-95"
                    style={{ backgroundColor: 'rgba(9, 13, 22, 0.78)' }}
                  >
                    <Megaphone className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Handbrake Drift"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      e.currentTarget.setPointerCapture(e.pointerId);
                      setDriveFlag('handbrake', true);
                    }}
                    onPointerUp={(e) => {
                      e.stopPropagation();
                      setDriveFlag('handbrake', false);
                    }}
                    onPointerCancel={() => setDriveFlag('handbrake', false)}
                    className={`flex h-13 w-13 flex-col items-center justify-center rounded-full border text-[10px] font-bold tracking-wide active:scale-95 ${
                      driveUi.handbrake
                        ? 'border-amber-400 bg-amber-500/40 text-amber-100'
                        : 'border-white/20 text-slate-200'
                    }`}
                    style={
                      driveUi.handbrake
                        ? undefined
                        : { backgroundColor: 'rgba(9, 13, 22, 0.78)' }
                    }
                  >
                    <span>DRIFT</span>
                  </button>
                </>
              )}

              <button
                type="button"
                aria-label={bailOutDanger ? 'Eject / Bail Out' : 'Exit Craft'}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onInteractCar();
                }}
                className={`flex h-14 w-14 flex-col items-center justify-center rounded-full border text-[10px] font-bold active:scale-95 ${
                  bailOutDanger
                    ? 'border-amber-400 bg-amber-500/40 text-amber-100'
                    : 'border-cyan-400/50 bg-cyan-500/25 text-white'
                }`}
              >
                {inAircraft ? <Plane className="h-5 w-5" /> : <Car className="h-5 w-5" />}
                <span>{bailOutDanger ? (inAircraft ? 'EJECT' : 'BAIL') : 'EXIT'}</span>
              </button>
            </div>

            {/* Gas/Thrust & Brake Pedals */}
            <div className="flex items-end gap-3">
              <button
                type="button"
                aria-label={inAircraft ? 'Airbrake / Reverse' : 'Brake or Reverse'}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setDriveFlag('brake', true);
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  setDriveFlag('brake', false);
                }}
                onPointerCancel={() => setDriveFlag('brake', false)}
                className={`flex h-16 w-15 flex-col items-center justify-center rounded-2xl border text-[11px] font-bold active:scale-95 ${
                  driveUi.brake
                    ? 'border-red-400 bg-red-500/40 text-white'
                    : 'border-white/20 text-slate-200'
                }`}
                style={
                  driveUi.brake
                    ? undefined
                    : { backgroundColor: 'rgba(9, 13, 22, 0.8)' }
                }
              >
                <span>BRAKE</span>
              </button>
              <button
                type="button"
                aria-label={inAircraft ? 'Thrust' : 'Accelerate'}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setDriveFlag('gas', true);
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  setDriveFlag('gas', false);
                }}
                onPointerCancel={() => setDriveFlag('gas', false)}
                className={`flex h-20 w-16 flex-col items-center justify-center rounded-2xl border text-xs font-bold active:scale-95 ${
                  driveUi.gas
                    ? 'border-emerald-400 bg-emerald-500/40 text-white'
                    : 'border-emerald-400/40 text-emerald-200'
                }`}
                style={
                  driveUi.gas
                    ? undefined
                    : { backgroundColor: 'rgba(9, 13, 22, 0.82)' }
                }
              >
                <span>{inAircraft ? 'THRUST' : 'GAS'}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-end gap-2">
            <div className="flex items-center gap-2">
              {equippedWeapon !== 'fists' && equippedWeapon !== 'bat' && (
                <>
                  <button
                    type="button"
                    aria-label={isAiming ? 'Exit Aim' : 'Toggle Aim'}
                    aria-pressed={isAiming}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onToggleAim();
                    }}
                    className={`flex h-10 items-center gap-1 rounded-full border px-3 text-[10px] font-bold active:scale-95 ${
                      isAiming
                        ? 'border-amber-400 bg-amber-500/40 text-amber-100 shadow-lg'
                        : 'border-white/25 text-slate-100'
                    }`}
                    style={
                      isAiming
                        ? undefined
                        : { backgroundColor: 'rgba(9, 13, 22, 0.84)' }
                    }
                  >
                    <Focus className="h-3.5 w-3.5" />
                    <span>{isAiming ? 'AIM ON' : 'AIM'}</span>
                  </button>
                  <button
                    type="button"
                    aria-label="Reload Weapon"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onReload();
                    }}
                    className="flex h-10 items-center gap-1 rounded-full border border-sky-400/50 px-3 text-[10px] font-bold text-sky-100 active:scale-95"
                    style={{ backgroundColor: 'rgba(9, 13, 22, 0.84)' }}
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                    <span>RELOAD</span>
                  </button>
                </>
              )}
              <button
                type="button"
                aria-label={crouched ? 'Stand Up' : 'Crouch'}
                aria-pressed={crouched}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onToggleCrouch();
                }}
                className={`flex h-10 items-center gap-1 rounded-full border px-3 text-[10px] font-bold active:scale-95 ${
                  crouched
                    ? 'border-amber-400 bg-amber-500/40 text-amber-100 shadow-lg'
                    : 'border-white/25 text-slate-100'
                }`}
                style={
                  crouched ? undefined : { backgroundColor: 'rgba(9, 13, 22, 0.84)' }
                }
              >
                <ArrowDownToLine className="h-3.5 w-3.5" />
                <span>{crouched ? 'STAND' : 'CROUCH'}</span>
              </button>
              <button
                type="button"
                aria-label="Open Weapon Wheel"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onToggleWheel();
                }}
                className="flex h-10 items-center gap-1 rounded-full border border-amber-400/55 px-3 text-[10px] font-bold text-amber-200 active:scale-95"
                style={{ backgroundColor: 'rgba(9, 13, 22, 0.84)' }}
              >
                <Swords className="h-3.5 w-3.5" />
                <span>WEAPONS</span>
              </button>
              {nearGymStation && (
                <button
                  type="button"
                  aria-label={`Train at ${nearGymStation}`}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onExercise();
                  }}
                  className="flex h-10 items-center gap-1 rounded-full border border-orange-400 bg-orange-500/40 px-3 text-[10px] font-extrabold text-orange-100 shadow-lg active:scale-95"
                >
                  <Dumbbell className="h-3.5 w-3.5" />
                  <span>TRAIN</span>
                </button>
              )}
              {nearSavePoint && (
                <button
                  type="button"
                  aria-label="Save Game Progress"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onSaveGame();
                  }}
                  className="flex h-10 items-center gap-1 rounded-full border border-cyan-400 bg-cyan-500/40 px-3 text-[10px] font-extrabold text-cyan-100 shadow-lg active:scale-95"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>SAVE</span>
                </button>
              )}
              {nearHospitalAid && (
                <button
                  type="button"
                  aria-label="Hospital Medical Aid"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onHospitalHeal();
                  }}
                  className="flex h-10 items-center gap-1 rounded-full border border-emerald-400 bg-emerald-500/40 px-3 text-[10px] font-extrabold text-emerald-100 shadow-lg active:scale-95"
                >
                  <HeartPulse className="h-3.5 w-3.5" />
                  <span>HEAL</span>
                </button>
              )}
              {nearElevatorLabel && (
                <button
                  type="button"
                  aria-label={nearElevatorLabel}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onUseElevator();
                  }}
                  className="flex h-10 items-center gap-1 rounded-full border border-cyan-400 bg-cyan-500/45 px-3 text-[10px] font-extrabold text-cyan-100 shadow-lg active:scale-95"
                >
                  <ArrowUpDown className="h-3.5 w-3.5" />
                  <span>{nearElevatorLabel.toLowerCase().includes('rooftop') ? 'LIFT UP' : 'LIFT DOWN'}</span>
                </button>
              )}
              {nearLemonadeStand && (
                <button
                  type="button"
                  aria-label="Buy Lemonade from Kirs"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onBuyLemonade();
                  }}
                  className="flex h-10 items-center gap-1 rounded-full border border-yellow-400 bg-yellow-500/40 px-3 text-[10px] font-extrabold text-yellow-100 shadow-lg active:scale-95"
                >
                  <CupSoda className="h-3.5 w-3.5" />
                  <span>BUY $5</span>
                </button>
              )}
              {canInteractKirsMission && (
                <button
                  type="button"
                  aria-label="Kirsney Scooter Side Mission"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onTalkNpc();
                  }}
                  className="flex h-10 items-center gap-1 rounded-full border border-amber-400 bg-amber-500/45 px-3 text-[10px] font-extrabold text-amber-100 shadow-lg active:scale-95"
                >
                  <CupSoda className="h-3.5 w-3.5" />
                  <span>
                    {kirsMissionStatus === 'active' && kirsLemonadesSold > 0
                      ? 'COLLECT $100'
                      : 'SCOOTER $100'}
                  </span>
                </button>
              )}
              <button
                type="button"
                aria-label="Switch Character"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onToggleCharWheel();
                }}
                className="flex h-10 items-center gap-1 rounded-full border border-cyan-400/55 px-3 text-[10px] font-bold text-cyan-200 active:scale-95"
                style={{ backgroundColor: 'rgba(9, 13, 22, 0.84)' }}
              >
                <Users className="h-3.5 w-3.5" />
                <span>{activeCharacterName.toUpperCase()}</span>
              </button>
            </div>

            <div className="grid grid-cols-3 items-end gap-2.5">
              {/* Row 1: Ragdoll Dive, Steal Car, Jump */}
              <button
                type="button"
                aria-label="Dive Ragdoll"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onRagdollDive();
                }}
                className="flex h-12 w-12 flex-col items-center justify-center justify-self-end rounded-full border border-white/20 text-[10px] font-bold text-slate-200 active:scale-95"
                style={{ backgroundColor: 'rgba(9, 13, 22, 0.78)' }}
              >
                <PersonStanding className="h-4 w-4" />
                <span>DIVE</span>
              </button>

              <button
                type="button"
                aria-label="Steal or Enter Car"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onInteractCar();
                }}
                className={`flex h-14 w-14 flex-col items-center justify-center justify-self-center rounded-full border text-[10px] font-bold active:scale-95 ${
                  canStealCar
                    ? 'border-amber-400 bg-amber-500/40 text-amber-100 shadow-lg'
                    : 'border-white/20 text-slate-300'
                }`}
                style={
                  canStealCar
                    ? undefined
                    : { backgroundColor: 'rgba(9, 13, 22, 0.76)' }
                }
              >
                <Car className="h-5 w-5" />
                <span>STEAL</span>
              </button>

              <button
                type="button"
                aria-label="Jump"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onJump();
                }}
                className="flex h-14 w-14 flex-col items-center justify-center rounded-full border border-white/20 text-[10px] font-bold text-slate-200 active:scale-95"
                style={{ backgroundColor: 'rgba(9, 13, 22, 0.78)' }}
              >
                <ArrowUp className="h-5 w-5" />
                <span>JUMP</span>
              </button>

              {/* Row 2: Talk to NPC, Hold-to-Run Button & Primary Attack/Fire Button */}
              <button
                type="button"
                aria-label="Talk to NPC"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onTalkNpc();
                }}
                className={`flex h-12 w-12 flex-col items-center justify-center justify-self-end rounded-full border text-[10px] font-bold active:scale-95 ${
                  canTalkNpc
                    ? 'border-emerald-400 bg-emerald-500/40 text-emerald-100 shadow-lg'
                    : 'border-white/15 text-slate-400'
                }`}
                style={
                  canTalkNpc
                    ? undefined
                    : { backgroundColor: 'rgba(9, 13, 22, 0.72)' }
                }
              >
                <MessageCircle className="h-4 w-4" />
                <span>TALK</span>
              </button>

              <button
                type="button"
                aria-label="Sprint / Run"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setSprintActive(true);
                  onSprintChange(true);
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  setSprintActive(false);
                  onSprintChange(false);
                }}
                onPointerCancel={() => {
                  setSprintActive(false);
                  onSprintChange(false);
                }}
                className={`flex h-15 w-15 flex-col items-center justify-center rounded-full border text-[10px] font-bold tracking-wide active:scale-95 ${
                  sprintActive
                    ? 'border-cyan-400 bg-cyan-500/45 text-white shadow-lg'
                    : 'border-white/25 text-slate-100'
                }`}
                style={
                  sprintActive
                    ? undefined
                    : { backgroundColor: 'rgba(9, 13, 22, 0.8)' }
                }
              >
                <Footprints className="h-5 w-5" />
                <span>RUN</span>
              </button>

              <button
                type="button"
                aria-label={
                  equippedWeapon === 'fists'
                    ? 'Punch'
                    : equippedWeapon === 'bat'
                      ? 'Swing Bat'
                      : 'Fire Weapon'
                }
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  onFireChange(true);
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  onFireChange(false);
                }}
                onPointerCancel={() => onFireChange(false)}
                className="flex h-17 w-17 flex-col items-center justify-center rounded-full border-2 border-red-400/75 text-[11px] font-extrabold tracking-wide text-red-100 shadow-xl active:scale-90"
                style={{ backgroundColor: 'rgba(185, 28, 28, 0.65)' }}
              >
                {equippedWeapon === 'fists' ? (
                  <Hand className="h-6 w-6" />
                ) : equippedWeapon === 'bat' ? (
                  <Swords className="h-6 w-6" />
                ) : (
                  <Crosshair className="h-6 w-6" />
                )}
                <span>
                  {equippedWeapon === 'fists'
                    ? 'PUNCH'
                    : equippedWeapon === 'bat'
                      ? 'SWING'
                      : 'FIRE'}
                </span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
