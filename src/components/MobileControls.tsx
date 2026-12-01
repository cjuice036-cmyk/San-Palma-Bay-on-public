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
  Shirt,
  Swords,
  Users,
} from 'lucide-react';
import { useCallback, useRef, useState } from 'react';
import { WeaponId } from '../game/types';

interface MobileControlsProps {
  isPhone?: boolean;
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
  nearClothesShop: boolean;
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
  onOpenClothesShop: () => void;
  onUseElevator: () => void;
  onRagdollDive: () => void;
  onDriveInputChange: (throttle: number, steer: number, handbrake: boolean) => void;
  onFlightPitchChange: (pitch: number) => void;
  onHorn: () => void;
  onTalkNpc: () => void;
}

export function MobileControls({
  isPhone = false,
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
  nearClothesShop,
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
  onOpenClothesShop,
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
    <div
      className={`pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between ${
        isPhone ? 'px-2 pb-2.5' : 'px-5 pb-6 sm:px-8 sm:pb-7'
      }`}
    >
      {/* LEFT THUMB ZONE: Analog Stick, Steer Pad, or Gunner Aim Hint */}
      <div className="pointer-events-auto touch-none select-none">
        {inHelicopterGunner ? (
          <div
            className={`pointer-events-none rounded-xl border border-emerald-400/40 font-bold text-emerald-200 shadow-lg ${
              isPhone ? 'px-2 py-1 text-[9.5px]' : 'px-3.5 py-2.5 text-xs'
            }`}
            style={{ backgroundColor: 'rgba(9, 13, 22, 0.72)' }}
          >
            Drag Screen to Aim M134
          </div>
        ) : inVehicle ? (
          <div className={`flex flex-col items-start ${isPhone ? 'gap-1.5' : 'gap-3'}`}>
            {/* Drive-By Action Row (hidden when piloting aircraft) */}
            {!inAircraft && (
              <div className={`flex items-center ${isPhone ? 'gap-1' : 'gap-2.5'}`}>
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
                  className={`flex items-center gap-1.5 rounded-full border-2 border-red-400/80 font-extrabold text-red-100 shadow-lg active:scale-95 ${
                    isPhone ? 'h-8 px-2 text-[9px]' : 'h-13 px-4 text-xs'
                  }`}
                  style={{ backgroundColor: 'rgba(185, 28, 28, 0.72)' }}
                >
                  <Crosshair className={isPhone ? 'h-3 w-3' : 'h-4.5 w-4.5'} />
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
                  className={`flex items-center gap-1.5 rounded-full border font-bold active:scale-95 ${
                    isPhone ? 'h-7.5 px-2 text-[9px]' : 'h-12 px-3.5 text-xs'
                  } ${
                    isAiming
                      ? 'border-amber-400 bg-amber-500/40 text-amber-100'
                      : 'border-white/25 text-slate-100'
                  }`}
                  style={
                    isAiming ? undefined : { backgroundColor: 'rgba(9, 13, 22, 0.82)' }
                  }
                >
                  <Focus className={isPhone ? 'h-3 w-3' : 'h-4 w-4'} />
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
                    className={`flex items-center justify-center rounded-full border border-sky-400/50 text-sky-100 active:scale-95 ${
                      isPhone ? 'h-7.5 w-7.5' : 'h-12 w-12'
                    }`}
                    style={{ backgroundColor: 'rgba(9, 13, 22, 0.82)' }}
                  >
                    <RotateCw className={isPhone ? 'h-3 w-3' : 'h-4.5 w-4.5'} />
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Open Weapon Wheel"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onToggleWheel();
                  }}
                  className={`flex items-center justify-center rounded-full border border-amber-400/55 text-amber-200 active:scale-95 ${
                    isPhone ? 'h-7.5 w-7.5' : 'h-12 w-12'
                  }`}
                  style={{ backgroundColor: 'rgba(9, 13, 22, 0.82)' }}
                >
                  <Swords className={isPhone ? 'h-3 w-3' : 'h-4.5 w-4.5'} />
                </button>
              </div>
            )}

            <div className={`flex items-center ${isPhone ? 'gap-1.5' : 'gap-3.5'}`}>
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
                className={`flex items-center justify-center border transition-transform active:scale-95 ${
                  isPhone ? 'h-12 w-12 rounded-xl' : 'h-19 w-19 rounded-2xl'
                } ${
                  driveUi.left
                    ? 'border-cyan-400 bg-cyan-500/35 text-white'
                    : 'border-white/20 text-slate-200'
                }`}
                style={
                  driveUi.left ? undefined : { backgroundColor: 'rgba(9, 13, 22, 0.78)' }
                }
              >
                <ArrowLeft className={isPhone ? 'h-5 w-5' : 'h-8 w-8'} />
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
                className={`flex items-center justify-center border transition-transform active:scale-95 ${
                  isPhone ? 'h-12 w-12 rounded-xl' : 'h-19 w-19 rounded-2xl'
                } ${
                  driveUi.right
                    ? 'border-cyan-400 bg-cyan-500/35 text-white'
                    : 'border-white/20 text-slate-200'
                }`}
                style={
                  driveUi.right ? undefined : { backgroundColor: 'rgba(9, 13, 22, 0.78)' }
                }
              >
                <ArrowRight className={isPhone ? 'h-5 w-5' : 'h-8 w-8'} />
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
            className={`relative flex items-center justify-center rounded-full border-2 border-white/25 shadow-xl ${
              isPhone ? 'h-23 w-23' : 'h-36 w-36'
            }`}
            style={{ backgroundColor: 'rgba(9, 13, 22, 0.62)' }}
          >
            {/* Inner guide ring */}
            <div
              className={`pointer-events-none rounded-full border border-white/10 ${
                isPhone ? 'h-14 w-14' : 'h-22 w-22'
              }`}
            />
            {/* Movable Thumb Knob */}
            <div
              className={`pointer-events-none absolute flex items-center justify-center rounded-full border-2 border-white/50 bg-slate-200/85 shadow-lg ${
                isPhone ? 'h-9 w-9' : 'h-14 w-14'
              }`}
              style={{
                transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
              }}
            >
              <div
                className={`rounded-full bg-slate-800/40 ${
                  isPhone ? 'h-3 w-3' : 'h-4.5 w-4.5'
                }`}
              />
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
              className={`flex flex-col items-center justify-center rounded-full border-2 border-red-400/85 font-extrabold tracking-wide text-red-100 shadow-2xl active:scale-90 ${
                isPhone ? 'h-15 w-15 text-[10px]' : 'h-24 w-24 text-xs'
              }`}
              style={{ backgroundColor: 'rgba(185, 28, 28, 0.78)' }}
            >
              <Crosshair className={isPhone ? 'h-5 w-5' : 'h-8 w-8'} />
              <span>FIRE MG</span>
            </button>
          </div>
        ) : inVehicle ? (
          <div className={`flex flex-col items-end ${isPhone ? 'gap-1.5' : 'gap-3.5'}`}>
            {/* Upper driving/flight actions */}
            <div
              className={`flex items-center ${
                isPhone ? 'max-w-[56vw] flex-wrap justify-end gap-1' : 'gap-3'
              }`}
            >
              <button
                type="button"
                aria-label="Open Character Wheel"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onToggleCharWheel();
                }}
                className={`flex items-center gap-1.5 rounded-full border border-cyan-400/50 font-bold text-cyan-200 active:scale-95 ${
                  isPhone ? 'h-8 px-2 text-[9px]' : 'h-13 px-4 text-xs'
                }`}
                style={{ backgroundColor: 'rgba(9, 13, 22, 0.78)' }}
              >
                <Users className={isPhone ? 'h-3 w-3' : 'h-4.5 w-4.5'} />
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
                    className={`flex flex-col items-center justify-center rounded-full border font-bold active:scale-95 ${
                      isPhone ? 'h-9 w-9 text-[8.5px]' : 'h-15 w-15 text-[11px]'
                    } ${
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
                    <ArrowDown className={isPhone ? 'h-3 w-3' : 'h-5 w-5'} />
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
                    className={`flex flex-col items-center justify-center rounded-full border font-bold active:scale-95 ${
                      isPhone ? 'h-9 w-9 text-[8.5px]' : 'h-15 w-15 text-[11px]'
                    } ${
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
                    <ArrowUp className={isPhone ? 'h-3 w-3' : 'h-5 w-5'} />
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
                      className={`flex items-center gap-1.5 rounded-full border border-amber-400 bg-amber-500/45 font-extrabold text-amber-100 shadow-lg active:scale-95 ${
                        isPhone ? 'h-8 px-2 text-[9px]' : 'h-13 px-4 text-xs'
                      }`}
                    >
                      <CupSoda className={isPhone ? 'h-3 w-3' : 'h-4.5 w-4.5'} />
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
                    className={`flex items-center justify-center rounded-full border border-white/20 text-slate-200 active:scale-95 ${
                      isPhone ? 'h-8 w-8' : 'h-14 w-14'
                    }`}
                    style={{ backgroundColor: 'rgba(9, 13, 22, 0.78)' }}
                  >
                    <Megaphone className={isPhone ? 'h-3.5 w-3.5' : 'h-6 w-6'} />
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
                    className={`flex flex-col items-center justify-center rounded-full border font-bold tracking-wide active:scale-95 ${
                      isPhone ? 'h-9 w-9 text-[8.5px]' : 'h-15 w-15 text-[11px]'
                    } ${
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
                className={`flex flex-col items-center justify-center rounded-full border font-bold active:scale-95 ${
                  isPhone ? 'h-10 w-10 text-[8.5px]' : 'h-16 w-16 text-[11px]'
                } ${
                  bailOutDanger
                    ? 'border-amber-400 bg-amber-500/40 text-amber-100'
                    : 'border-cyan-400/50 bg-cyan-500/25 text-white'
                }`}
              >
                {inAircraft ? (
                  <Plane className={isPhone ? 'h-3.5 w-3.5' : 'h-6 w-6'} />
                ) : (
                  <Car className={isPhone ? 'h-3.5 w-3.5' : 'h-6 w-6'} />
                )}
                <span>{bailOutDanger ? (inAircraft ? 'EJECT' : 'BAIL') : 'EXIT'}</span>
              </button>
            </div>

            {/* Gas/Thrust & Brake Pedals */}
            <div className={`flex items-end ${isPhone ? 'gap-1.5' : 'gap-3.5'}`}>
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
                className={`flex flex-col items-center justify-center border font-bold active:scale-95 ${
                  isPhone
                    ? 'h-12 w-12 rounded-xl text-[9.5px]'
                    : 'h-19 w-18 rounded-2xl text-xs'
                } ${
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
                className={`flex flex-col items-center justify-center border font-bold active:scale-95 ${
                  isPhone
                    ? 'h-14 w-12 rounded-xl text-[10px]'
                    : 'h-23 w-19 rounded-2xl text-sm'
                } ${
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
          <div className={`flex flex-col items-end ${isPhone ? 'gap-1.5' : 'gap-2.5'}`}>
            <div
              className={`flex items-center ${
                isPhone ? 'max-w-[58vw] flex-wrap justify-end gap-1' : 'flex-wrap justify-end gap-2.5'
              }`}
            >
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
                    className={`flex items-center gap-1.5 rounded-full border font-bold active:scale-95 ${
                      isPhone ? 'h-7 px-2 text-[9px]' : 'h-12 px-4 text-xs'
                    } ${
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
                    <Focus className={isPhone ? 'h-3 w-3' : 'h-4 w-4'} />
                    <span>{isAiming ? 'AIM ON' : 'AIM'}</span>
                  </button>
                  <button
                    type="button"
                    aria-label="Reload Weapon"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onReload();
                    }}
                    className={`flex items-center gap-1.5 rounded-full border border-sky-400/50 font-bold text-sky-100 active:scale-95 ${
                      isPhone ? 'h-7 px-2 text-[9px]' : 'h-12 px-4 text-xs'
                    }`}
                    style={{ backgroundColor: 'rgba(9, 13, 22, 0.84)' }}
                  >
                    <RotateCw className={isPhone ? 'h-3 w-3' : 'h-4 w-4'} />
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
                className={`flex items-center gap-1.5 rounded-full border font-bold active:scale-95 ${
                  isPhone ? 'h-7 px-2 text-[9px]' : 'h-12 px-4 text-xs'
                } ${
                  crouched
                    ? 'border-amber-400 bg-amber-500/40 text-amber-100 shadow-lg'
                    : 'border-white/25 text-slate-100'
                }`}
                style={
                  crouched ? undefined : { backgroundColor: 'rgba(9, 13, 22, 0.84)' }
                }
              >
                <ArrowDownToLine className={isPhone ? 'h-3 w-3' : 'h-4 w-4'} />
                <span>{crouched ? 'STAND' : 'CROUCH'}</span>
              </button>
              <button
                type="button"
                aria-label="Open Weapon Wheel"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onToggleWheel();
                }}
                className={`flex items-center gap-1.5 rounded-full border border-amber-400/55 font-bold text-amber-200 active:scale-95 ${
                  isPhone ? 'h-7 px-2 text-[9px]' : 'h-12 px-4 text-xs'
                }`}
                style={{ backgroundColor: 'rgba(9, 13, 22, 0.84)' }}
              >
                <Swords className={isPhone ? 'h-3 w-3' : 'h-4 w-4'} />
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
                  className={`flex items-center gap-1.5 rounded-full border border-orange-400 bg-orange-500/40 font-extrabold text-orange-100 shadow-lg active:scale-95 ${
                    isPhone ? 'h-7 px-2 text-[9px]' : 'h-12 px-4 text-xs'
                  }`}
                >
                  <Dumbbell className={isPhone ? 'h-3 w-3' : 'h-4 w-4'} />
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
                  className={`flex items-center gap-1.5 rounded-full border border-cyan-400 bg-cyan-500/40 font-extrabold text-cyan-100 shadow-lg active:scale-95 ${
                    isPhone ? 'h-7 px-2 text-[9px]' : 'h-12 px-4 text-xs'
                  }`}
                >
                  <Save className={isPhone ? 'h-3 w-3' : 'h-4 w-4'} />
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
                  className={`flex items-center gap-1.5 rounded-full border border-emerald-400 bg-emerald-500/40 font-extrabold text-emerald-100 shadow-lg active:scale-95 ${
                    isPhone ? 'h-7 px-2 text-[9px]' : 'h-12 px-4 text-xs'
                  }`}
                >
                  <HeartPulse className={isPhone ? 'h-3 w-3' : 'h-4 w-4'} />
                  <span>HEAL</span>
                </button>
              )}
              {nearClothesShop && (
                <button
                  type="button"
                  aria-label="Open Clothes Shop"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    onOpenClothesShop();
                  }}
                  className={`touch-manipulation flex items-center gap-1.5 rounded-full border border-amber-400 bg-amber-500/40 font-extrabold text-amber-100 shadow-lg active:scale-95 ${
                    isPhone ? 'h-8 px-2.5 text-[10px]' : 'h-12 px-4 text-xs'
                  }`}
                >
                  <Shirt className={isPhone ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
                  <span>CLOTHES</span>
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
                  className={`flex items-center gap-1.5 rounded-full border border-cyan-400 bg-cyan-500/45 font-extrabold text-cyan-100 shadow-lg active:scale-95 ${
                    isPhone ? 'h-7 px-2 text-[9px]' : 'h-12 px-4 text-xs'
                  }`}
                >
                  <ArrowUpDown className={isPhone ? 'h-3 w-3' : 'h-4 w-4'} />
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
                  className={`flex items-center gap-1.5 rounded-full border border-yellow-400 bg-yellow-500/40 font-extrabold text-yellow-100 shadow-lg active:scale-95 ${
                    isPhone ? 'h-7 px-2 text-[9px]' : 'h-12 px-4 text-xs'
                  }`}
                >
                  <CupSoda className={isPhone ? 'h-3 w-3' : 'h-4 w-4'} />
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
                  className={`flex items-center gap-1.5 rounded-full border border-amber-400 bg-amber-500/45 font-extrabold text-amber-100 shadow-lg active:scale-95 ${
                    isPhone ? 'h-7 px-2 text-[9px]' : 'h-12 px-4 text-xs'
                  }`}
                >
                  <CupSoda className={isPhone ? 'h-3 w-3' : 'h-4 w-4'} />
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
                className={`flex items-center gap-1.5 rounded-full border border-cyan-400/55 font-bold text-cyan-200 active:scale-95 ${
                  isPhone ? 'h-7 px-2 text-[9px]' : 'h-12 px-4 text-xs'
                }`}
                style={{ backgroundColor: 'rgba(9, 13, 22, 0.84)' }}
              >
                <Users className={isPhone ? 'h-3 w-3' : 'h-4 w-4'} />
                <span>{activeCharacterName.toUpperCase()}</span>
              </button>
            </div>

            <div className={`grid grid-cols-3 items-end ${isPhone ? 'gap-1.5' : 'gap-3'}`}>
              {/* Row 1: Ragdoll Dive, Steal Car, Jump */}
              <button
                type="button"
                aria-label="Dive Ragdoll"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onRagdollDive();
                }}
                className={`flex flex-col items-center justify-center justify-self-end rounded-full border border-white/20 font-bold text-slate-200 active:scale-95 ${
                  isPhone ? 'h-9 w-9 text-[8px]' : 'h-14 w-14 text-[10.5px]'
                }`}
                style={{ backgroundColor: 'rgba(9, 13, 22, 0.78)' }}
              >
                <PersonStanding className={isPhone ? 'h-3.5 w-3.5' : 'h-5 w-5'} />
                <span>DIVE</span>
              </button>

              <button
                type="button"
                aria-label="Steal or Enter Car"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onInteractCar();
                }}
                className={`flex flex-col items-center justify-center justify-self-center rounded-full border font-bold active:scale-95 ${
                  isPhone ? 'h-10.5 w-10.5 text-[8.5px]' : 'h-16 w-16 text-[11px]'
                } ${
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
                <Car className={isPhone ? 'h-4 w-4' : 'h-6 w-6'} />
                <span>STEAL</span>
              </button>

              <button
                type="button"
                aria-label="Jump"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onJump();
                }}
                className={`flex flex-col items-center justify-center rounded-full border border-white/20 font-bold text-slate-200 active:scale-95 ${
                  isPhone ? 'h-10.5 w-10.5 text-[8.5px]' : 'h-16 w-16 text-[11px]'
                }`}
                style={{ backgroundColor: 'rgba(9, 13, 22, 0.78)' }}
              >
                <ArrowUp className={isPhone ? 'h-4 w-4' : 'h-6 w-6'} />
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
                className={`flex flex-col items-center justify-center justify-self-end rounded-full border font-bold active:scale-95 ${
                  isPhone ? 'h-9 w-9 text-[8px]' : 'h-14 w-14 text-[10.5px]'
                } ${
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
                <MessageCircle className={isPhone ? 'h-3.5 w-3.5' : 'h-5 w-5'} />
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
                className={`flex flex-col items-center justify-center rounded-full border font-bold tracking-wide active:scale-95 ${
                  isPhone ? 'h-11 w-11 text-[8.5px]' : 'h-18 w-18 text-[11px]'
                } ${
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
                <Footprints className={isPhone ? 'h-4 w-4' : 'h-6 w-6'} />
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
                className={`flex flex-col items-center justify-center rounded-full border-2 border-red-400/75 font-extrabold tracking-wide text-red-100 shadow-xl active:scale-90 ${
                  isPhone ? 'h-13 w-13 text-[9.5px]' : 'h-21 w-21 text-xs'
                }`}
                style={{ backgroundColor: 'rgba(185, 28, 28, 0.65)' }}
              >
                {equippedWeapon === 'fists' ? (
                  <Hand className={isPhone ? 'h-5 w-5' : 'h-7 w-7'} />
                ) : equippedWeapon === 'bat' ? (
                  <Swords className={isPhone ? 'h-5 w-5' : 'h-7 w-7'} />
                ) : (
                  <Crosshair className={isPhone ? 'h-5 w-5' : 'h-7 w-7'} />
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
