import { RADIO_STATIONS, RadioStationId } from './radio';
import type { GroundSurface, VehicleType } from './types';

function createSoftDriveCurve(drive: number, asym = 0): Float32Array<ArrayBuffer> {
  const n = 512;
  const curve = new Float32Array(new ArrayBuffer(n * 4));
  const zeroOffset = Math.tanh(asym);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / (n - 1) - 1;
    curve[i] = Math.tanh(x * drive + asym) - zeroOffset;
  }
  return curve;
}

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;

  // Realistic multi-layer vehicle & aircraft propulsion chain
  private engineSubOsc: OscillatorNode | null = null;
  private engineSubGain: GainNode | null = null;
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineHarmGain: GainNode | null = null;
  private engineShaper: WaveShaperNode | null = null;
  private engineIntakeOsc: OscillatorNode | null = null;
  private engineIntakeFilter: BiquadFilterNode | null = null;
  private engineIntakeGain: GainNode | null = null;
  private engineRumbleSource: AudioBufferSourceNode | null = null;
  private engineRumbleFilter: BiquadFilterNode | null = null;
  private engineRumbleGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  // Vehicle gearbox & overrun state
  private simGear = 1;
  private simRpm = 0.14;
  private shiftCutUntil = 0;
  private prevThrottle = 0;
  private lastExhaustPopTime = 0;
  private wasInVehicle = false;

  // Tire road roll + dual-band drift squeal
  private roadSource: AudioBufferSourceNode | null = null;
  private roadFilter: BiquadFilterNode | null = null;
  private roadGain: GainNode | null = null;

  private screechSource: AudioBufferSourceNode | null = null;
  private screechFilter: BiquadFilterNode | null = null;
  private screechFilter2: BiquadFilterNode | null = null;
  private screechGain: GainNode | null = null;

  // Dual-tone pursuit siren
  private sirenOsc: OscillatorNode | null = null;
  private sirenOsc2: OscillatorNode | null = null;
  private sirenFilter: BiquadFilterNode | null = null;
  private sirenGain: GainNode | null = null;

  private rainSource: AudioBufferSourceNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;

  // Helicopter twin-turbine + rotor blade thump
  private heliNoiseSource: AudioBufferSourceNode | null = null;
  private heliFilter: BiquadFilterNode | null = null;
  private heliGain: GainNode | null = null;
  private heliLfo: OscillatorNode | null = null;
  private heliLfoGain: GainNode | null = null;
  private heliBassOsc: OscillatorNode | null = null;
  private heliBassGain: GainNode | null = null;

  private radioGain: GainNode | null = null;
  private radioFilter: BiquadFilterNode | null = null;
  private activeRadioStation: RadioStationId = 'off';
  private radioInVehicle = false;
  private radioIntervalId: number | null = null;
  private radioNextStepTime = 0;
  private radioStep = 0;

  // Cinematic loading screen music bus & 64-step sequencer
  private loadingMusicGain: GainNode | null = null;
  private loadingMusicComp: DynamicsCompressorNode | null = null;
  private loadingMusicActive = false;
  private loadingMusicIntervalId: number | null = null;
  private loadingMusicNextStepTime = 0;
  private loadingMusicStep = 0;

  private noiseBuffer: AudioBuffer | null = null;
  private gunShaper: WaveShaperNode | null = null;
  private footstepIdx = 0;
  private muted = false;
  private masterVolume = 0.72;
  private initialized = false;
  private lastVoiceMs = 0;
  private cachedVoices: SpeechSynthesisVoice[] = [];
  private activeUtterance: SpeechSynthesisUtterance | null = null;
  private pendingSpeakTimer: number | null = null;
  private voiceSafetyTimer: number | null = null;
  private voiceToken = 0;
  private ttsActive = false;
  private voicesListenerAttached = false;

  private refreshVoices(): SpeechSynthesisVoice[] {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return [];
    }
    try {
      const synth = window.speechSynthesis;
      if (!this.voicesListenerAttached) {
        this.voicesListenerAttached = true;
        synth.addEventListener?.('voiceschanged', () => {
          try {
            const updated = synth.getVoices();
            if (updated.length > 0) this.cachedVoices = updated;
          } catch {
            // Ignore voiceschanged error
          }
        });
      }
      const live = synth.getVoices();
      if (live.length > 0) {
        this.cachedVoices = live;
      }
      return this.cachedVoices;
    } catch {
      return this.cachedVoices;
    }
  }

  public stopAllVoice(): void {
    this.voiceToken++;
    this.ttsActive = false;
    this.activeUtterance = null;
    if (this.pendingSpeakTimer !== null) {
      window.clearTimeout(this.pendingSpeakTimer);
      this.pendingSpeakTimer = null;
    }
    if (this.voiceSafetyTimer !== null) {
      window.clearTimeout(this.voiceSafetyTimer);
      this.voiceSafetyTimer = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore TTS cancel errors
      }
    }
  }

  public unlock(): void {
    this.refreshVoices();
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : this.masterVolume * 0.55;
      master.connect(ctx.destination);
      this.masterGain = master;

      // Create shared noise buffer (2s, slightly warm/pink-weighted spectral balance + crisp white)
      const bufSize = ctx.sampleRate * 2;
      const noiseBuf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = noiseBuf;

      // Shared firearm transient waveshaper
      const gunShaper = ctx.createWaveShaper();
      gunShaper.curve = createSoftDriveCurve(3.6, 0.05);
      gunShaper.oversample = '2x';
      gunShaper.connect(master);
      this.gunShaper = gunShaper;

      // Realistic multi-layer vehicle engine graph
      const engGain = ctx.createGain();
      engGain.gain.value = 0;
      engGain.connect(master);

      const engFilter = ctx.createBiquadFilter();
      engFilter.type = 'lowpass';
      engFilter.frequency.value = 210;
      engFilter.Q.value = 2.2;
      engFilter.connect(engGain);

      const engShaper = ctx.createWaveShaper();
      engShaper.curve = createSoftDriveCurve(2.2, 0.14);
      engShaper.connect(engFilter);

      const subOsc = ctx.createOscillator();
      subOsc.type = 'sine';
      subOsc.frequency.value = 28;
      const subGain = ctx.createGain();
      subGain.gain.value = 0.68;
      subOsc.connect(subGain);
      subGain.connect(engFilter);

      const osc1 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc1.frequency.value = 56;
      osc1.connect(engShaper);

      const osc2 = ctx.createOscillator();
      osc2.type = 'sawtooth';
      osc2.frequency.value = 112;
      const harmGain = ctx.createGain();
      harmGain.gain.value = 0.42;
      osc2.connect(harmGain);
      harmGain.connect(engShaper);

      // Intake induction / supercharger whine path
      const intakeOsc = ctx.createOscillator();
      intakeOsc.type = 'triangle';
      intakeOsc.frequency.value = 280;
      const intakeFilter = ctx.createBiquadFilter();
      intakeFilter.type = 'bandpass';
      intakeFilter.frequency.value = 720;
      intakeFilter.Q.value = 1.6;
      const intakeGain = ctx.createGain();
      intakeGain.gain.value = 0;
      intakeOsc.connect(intakeFilter);
      intakeFilter.connect(intakeGain);
      intakeGain.connect(engGain);

      // Combustion exhaust noise texture
      const rumbleSrc = ctx.createBufferSource();
      rumbleSrc.buffer = noiseBuf;
      rumbleSrc.loop = true;
      const rumbleFilter = ctx.createBiquadFilter();
      rumbleFilter.type = 'bandpass';
      rumbleFilter.frequency.value = 105;
      rumbleFilter.Q.value = 1.1;
      const rumbleGain = ctx.createGain();
      rumbleGain.gain.value = 0.16;
      rumbleSrc.connect(rumbleFilter);
      rumbleFilter.connect(rumbleGain);
      rumbleGain.connect(engGain);

      subOsc.start();
      osc1.start();
      osc2.start();
      intakeOsc.start();
      rumbleSrc.start();

      this.engineSubOsc = subOsc;
      this.engineSubGain = subGain;
      this.engineOsc1 = osc1;
      this.engineOsc2 = osc2;
      this.engineHarmGain = harmGain;
      this.engineShaper = engShaper;
      this.engineIntakeOsc = intakeOsc;
      this.engineIntakeFilter = intakeFilter;
      this.engineIntakeGain = intakeGain;
      this.engineRumbleSource = rumbleSrc;
      this.engineRumbleFilter = rumbleFilter;
      this.engineRumbleGain = rumbleGain;
      this.engineFilter = engFilter;
      this.engineGain = engGain;

      // Continuous tire-on-surface road rolling noise
      const roadSrc = ctx.createBufferSource();
      roadSrc.buffer = noiseBuf;
      roadSrc.loop = true;
      const roadFilter = ctx.createBiquadFilter();
      roadFilter.type = 'bandpass';
      roadFilter.frequency.value = 340;
      roadFilter.Q.value = 0.85;
      const roadGain = ctx.createGain();
      roadGain.gain.value = 0;
      roadSrc.connect(roadFilter);
      roadFilter.connect(roadGain);
      roadGain.connect(master);
      roadSrc.start();
      this.roadSource = roadSrc;
      this.roadFilter = roadFilter;
      this.roadGain = roadGain;

      // Dual-resonance tire screech / gravel skid loop
      const screechSrc = ctx.createBufferSource();
      screechSrc.buffer = noiseBuf;
      screechSrc.loop = true;

      const screechFilter = ctx.createBiquadFilter();
      screechFilter.type = 'bandpass';
      screechFilter.frequency.value = 1350;
      screechFilter.Q.value = 5.5;

      const screechFilter2 = ctx.createBiquadFilter();
      screechFilter2.type = 'bandpass';
      screechFilter2.frequency.value = 2350;
      screechFilter2.Q.value = 6.5;

      const screechGain = ctx.createGain();
      screechGain.gain.value = 0;

      screechSrc.connect(screechFilter);
      screechSrc.connect(screechFilter2);
      screechFilter.connect(screechGain);
      screechFilter2.connect(screechGain);
      screechGain.connect(master);
      screechSrc.start();

      this.screechSource = screechSrc;
      this.screechFilter = screechFilter;
      this.screechFilter2 = screechFilter2;
      this.screechGain = screechGain;

      // Dual-harmonic filtered pursuit police siren
      const sirenOsc = ctx.createOscillator();
      sirenOsc.type = 'sawtooth';
      sirenOsc.frequency.value = 650;
      const sirenOsc2 = ctx.createOscillator();
      sirenOsc2.type = 'triangle';
      sirenOsc2.frequency.value = 975;
      const sirenFilter = ctx.createBiquadFilter();
      sirenFilter.type = 'bandpass';
      sirenFilter.frequency.value = 1150;
      sirenFilter.Q.value = 1.4;
      const sirenGain = ctx.createGain();
      sirenGain.gain.value = 0;
      sirenOsc.connect(sirenFilter);
      sirenOsc2.connect(sirenFilter);
      sirenFilter.connect(sirenGain);
      sirenGain.connect(master);
      sirenOsc.start();
      sirenOsc2.start();

      this.sirenOsc = sirenOsc;
      this.sirenOsc2 = sirenOsc2;
      this.sirenFilter = sirenFilter;
      this.sirenGain = sirenGain;

      // Continuous rain hiss loop
      const rainSrc = ctx.createBufferSource();
      rainSrc.buffer = noiseBuf;
      rainSrc.loop = true;

      const rainFilter = ctx.createBiquadFilter();
      rainFilter.type = 'lowpass';
      rainFilter.frequency.value = 1800;

      const rainGain = ctx.createGain();
      rainGain.gain.value = 0;

      rainSrc.connect(rainFilter);
      rainFilter.connect(rainGain);
      rainGain.connect(master);
      rainSrc.start();

      this.rainSource = rainSrc;
      this.rainFilter = rainFilter;
      this.rainGain = rainGain;

      // Helicopter rotor blade chop + turbine bass
      const heliSrc = ctx.createBufferSource();
      heliSrc.buffer = noiseBuf;
      heliSrc.loop = true;

      const heliFilter = ctx.createBiquadFilter();
      heliFilter.type = 'bandpass';
      heliFilter.frequency.value = 165;
      heliFilter.Q.value = 1.6;

      const heliGain = ctx.createGain();
      heliGain.gain.value = 0;

      const heliLfo = ctx.createOscillator();
      heliLfo.type = 'triangle';
      heliLfo.frequency.value = 15.5;
      const heliLfoGain = ctx.createGain();
      heliLfoGain.gain.value = 0.08;
      heliLfo.connect(heliLfoGain);
      heliLfoGain.connect(heliGain.gain);

      const heliBassOsc = ctx.createOscillator();
      heliBassOsc.type = 'sawtooth';
      heliBassOsc.frequency.value = 62;
      const heliBassGain = ctx.createGain();
      heliBassGain.gain.value = 0;

      heliSrc.connect(heliFilter);
      heliFilter.connect(heliGain);
      heliGain.connect(master);
      heliBassOsc.connect(heliFilter);
      heliBassGain.connect(master);

      heliSrc.start();
      heliLfo.start();
      heliBassOsc.start();

      this.heliNoiseSource = heliSrc;
      this.heliFilter = heliFilter;
      this.heliGain = heliGain;
      this.heliLfo = heliLfo;
      this.heliLfoGain = heliLfoGain;
      this.heliBassOsc = heliBassOsc;
      this.heliBassGain = heliBassGain;

      // Dedicated vehicle radio bus (filtered cleanly beneath SFX & speech)
      const radioFilter = ctx.createBiquadFilter();
      radioFilter.type = 'lowpass';
      radioFilter.frequency.value = 6800;
      const radioGain = ctx.createGain();
      radioGain.gain.value = 0;
      radioFilter.connect(radioGain);
      radioGain.connect(master);
      this.radioFilter = radioFilter;
      this.radioGain = radioGain;

      // Dedicated glued compressor + gain bus for loading screen theme
      const loadingComp = ctx.createDynamicsCompressor();
      loadingComp.threshold.value = -16;
      loadingComp.knee.value = 12;
      loadingComp.ratio.value = 4.5;
      loadingComp.attack.value = 0.004;
      loadingComp.release.value = 0.16;
      const loadingGain = ctx.createGain();
      loadingGain.gain.value = 0;
      loadingComp.connect(loadingGain);
      loadingGain.connect(master);
      this.loadingMusicComp = loadingComp;
      this.loadingMusicGain = loadingGain;

      this.initialized = true;

      if (this.radioInVehicle && this.activeRadioStation !== 'off') {
        this.startRadioLoop();
      }
      if (this.loadingMusicActive) {
        this.beginLoadingMusicLoop();
      }
    } catch {
      // Ignore Web Audio failures in restricted environments
    }
  }

  public setMasterVolume(volume: number): void {
    const v = Math.max(0, Math.min(1, volume));
    this.masterVolume = v;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : this.masterVolume * 0.55,
        this.ctx.currentTime,
        0.04,
      );
    }
  }

  public getMasterVolume(): number {
    return this.masterVolume;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (mute) {
      this.stopAllVoice();
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        mute ? 0 : this.masterVolume * 0.55,
        this.ctx.currentTime,
        0.04,
      );
    }
  }

  public playUiTestTone(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted || this.masterVolume <= 0.01) return;
    try {
      const t = this.ctx.currentTime;
      const freqs = [523.25, 659.25];
      freqs.forEach((f, idx) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, t + idx * 0.055);
        gain.gain.setValueAtTime(0.14, t + idx * 0.055);
        gain.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.055 + 0.14);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t + idx * 0.055);
        osc.stop(t + idx * 0.055 + 0.15);
      });
    } catch {
      // Ignore WebAudio error
    }
  }

  public playSaveConfirm(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted || this.masterVolume <= 0.01) return;
    try {
      const t = this.ctx.currentTime;
      const notes = [587.33, 880, 1174.66];
      notes.forEach((f, idx) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        const start = t + idx * 0.07;
        osc.frequency.setValueAtTime(f, start);
        gain.gain.setValueAtTime(0.16, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(start);
        osc.stop(start + 0.25);
      });
    } catch {
      // Ignore WebAudio error
    }
  }

  public playCheckpointChime(isLapComplete = false): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted || this.masterVolume <= 0.01) return;
    try {
      const t = this.ctx.currentTime;
      const notes = isLapComplete ? [523.25, 659.25, 783.99, 1046.5] : [659.25, 880];
      notes.forEach((f, idx) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        const start = t + idx * 0.06;
        osc.frequency.setValueAtTime(f, start);
        gain.gain.setValueAtTime(0.14, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.18);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(start);
        osc.stop(start + 0.19);
      });
    } catch {
      // Ignore WebAudio error
    }
  }

  public playMissionPassed(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted || this.masterVolume <= 0.01) return;
    try {
      const t = this.ctx.currentTime;
      const melody: [number, number, number][] = [
        [392.0, 0, 0.18],
        [493.88, 0.12, 0.18],
        [587.33, 0.24, 0.22],
        [783.99, 0.38, 0.65],
        [392.0, 0.38, 0.65],
        [493.88, 0.38, 0.65],
      ];
      melody.forEach(([freq, offset, dur]) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        const start = t + offset;
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(0.14, start + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(start);
        osc.stop(start + dur + 0.02);
      });
    } catch {
      // Ignore WebAudio error
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private playGearShift(upshift: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(upshift ? 95 : 135, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.065);
    gain.gain.setValueAtTime(upshift ? 0.14 : 0.1, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.075);
  }

  private playExhaustPop(intensity = 0.7): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const bursts = Math.random() < 0.55 ? 2 : 1;
    for (let i = 0; i < bursts; i++) {
      const start = t + i * (0.045 + Math.random() * 0.045);
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(420 + Math.random() * 260, start);
      filter.frequency.exponentialRampToValueAtTime(140, start + 0.07);
      filter.Q.value = 1.6;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.16 * intensity, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.085);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      src.start(start);
      src.stop(start + 0.09);
    }
  }

  public updateContinuous(
    inVehicle: boolean,
    speedNorm: number,
    throttle: number,
    isDrifting: boolean,
    sirenIntensity: number,
    elapsed: number,
    aircraftMode: 'none' | 'prop' | 'jet' = 'none',
    vehicleType: VehicleType = 'sedan',
    surface: GroundSurface = 'asphalt',
    braking = false,
  ): void {
    if (!this.initialized || !this.ctx) return;
    const t = this.ctx.currentTime;

    if (
      this.engineOsc1 &&
      this.engineOsc2 &&
      this.engineSubOsc &&
      this.engineSubGain &&
      this.engineHarmGain &&
      this.engineIntakeOsc &&
      this.engineIntakeFilter &&
      this.engineIntakeGain &&
      this.engineRumbleFilter &&
      this.engineRumbleGain &&
      this.engineFilter &&
      this.engineGain
    ) {
      if (aircraftMode === 'prop') {
        const rpm = 0.35 + speedNorm * 0.55 + throttle * 0.25;
        const baseFreq = 30 + rpm * 44;
        this.engineSubOsc.frequency.setTargetAtTime(baseFreq * 0.5, t, 0.06);
        this.engineSubGain.gain.setTargetAtTime(0.55, t, 0.06);
        this.engineOsc1.frequency.setTargetAtTime(baseFreq, t, 0.06);
        this.engineOsc2.frequency.setTargetAtTime(baseFreq * 2.02, t, 0.06);
        this.engineHarmGain.gain.setTargetAtTime(0.45, t, 0.06);
        this.engineIntakeGain.gain.setTargetAtTime(0.04, t, 0.08);
        this.engineRumbleFilter.frequency.setTargetAtTime(75 + rpm * 95, t, 0.06);
        this.engineRumbleGain.gain.setTargetAtTime(0.24 + throttle * 0.1, t, 0.06);
        this.engineFilter.frequency.setTargetAtTime(210 + rpm * 540, t, 0.06);
        this.engineFilter.Q.setTargetAtTime(1.8, t, 0.08);
        this.engineGain.gain.setTargetAtTime(
          0.16 + throttle * 0.08 + speedNorm * 0.05,
          t,
          0.08,
        );
        this.wasInVehicle = false;
      } else if (aircraftMode === 'jet') {
        const spool = 0.32 + speedNorm * 0.6 + throttle * 0.28;
        const turbineFreq = 125 + spool * 210;
        this.engineSubOsc.frequency.setTargetAtTime(52 + spool * 40, t, 0.08);
        this.engineSubGain.gain.setTargetAtTime(0.32, t, 0.08);
        this.engineOsc1.frequency.setTargetAtTime(turbineFreq, t, 0.08);
        this.engineOsc2.frequency.setTargetAtTime(turbineFreq * 1.49, t, 0.08);
        this.engineHarmGain.gain.setTargetAtTime(0.35, t, 0.08);
        this.engineIntakeOsc.frequency.setTargetAtTime(turbineFreq * 2.6, t, 0.08);
        this.engineIntakeFilter.frequency.setTargetAtTime(900 + spool * 1800, t, 0.08);
        this.engineIntakeGain.gain.setTargetAtTime(0.09 + spool * 0.07, t, 0.08);
        this.engineRumbleFilter.frequency.setTargetAtTime(240 + spool * 520, t, 0.08);
        this.engineRumbleGain.gain.setTargetAtTime(0.28 + throttle * 0.14, t, 0.08);
        this.engineFilter.frequency.setTargetAtTime(420 + spool * 1450, t, 0.08);
        this.engineFilter.Q.setTargetAtTime(1.4, t, 0.08);
        this.engineGain.gain.setTargetAtTime(
          0.14 + throttle * 0.06 + speedNorm * 0.06,
          t,
          0.08,
        );
        this.wasInVehicle = false;
      } else if (inVehicle) {
        // Vehicle-specific internal combustion acoustic profile
        const prof =
          vehicleType === 'muscle'
            ? {
                idleF: 26,
                redF: 112,
                gears: 5,
                harmRatio: 1.5,
                subWt: 0.92,
                harmWt: 0.56,
                intakeRatio: 3.1,
                intakeWt: 0.055,
                cutoffMin: 185,
                cutoffSpan: 1180,
                q: 2.8,
                lopeAmp: 0.045,
                rumbleGain: 0.24,
                pops: true,
              }
            : vehicleType === 'sports'
              ? {
                  idleF: 36,
                  redF: 168,
                  gears: 6,
                  harmRatio: 2.0,
                  subWt: 0.58,
                  harmWt: 0.62,
                  intakeRatio: 4.5,
                  intakeWt: 0.11,
                  cutoffMin: 240,
                  cutoffSpan: 1650,
                  q: 3.1,
                  lopeAmp: 0.014,
                  rumbleGain: 0.19,
                  pops: true,
                }
              : vehicleType === 'suv'
                ? {
                    idleF: 24,
                    redF: 94,
                    gears: 5,
                    harmRatio: 1.5,
                    subWt: 0.95,
                    harmWt: 0.44,
                    intakeRatio: 2.8,
                    intakeWt: 0.04,
                    cutoffMin: 155,
                    cutoffSpan: 780,
                    q: 2.1,
                    lopeAmp: 0.025,
                    rumbleGain: 0.22,
                    pops: false,
                  }
                : vehicleType === 'police'
                  ? {
                      idleF: 31,
                      redF: 136,
                      gears: 5,
                      harmRatio: 1.75,
                      subWt: 0.78,
                      harmWt: 0.52,
                      intakeRatio: 3.8,
                      intakeWt: 0.075,
                      cutoffMin: 210,
                      cutoffSpan: 1320,
                      q: 2.6,
                      lopeAmp: 0.02,
                      rumbleGain: 0.2,
                      pops: true,
                    }
                  : vehicleType === 'ambulance'
                    ? {
                        idleF: 23,
                        redF: 88,
                        gears: 5,
                        harmRatio: 1.5,
                        subWt: 0.96,
                        harmWt: 0.44,
                        intakeRatio: 2.6,
                        intakeWt: 0.045,
                        cutoffMin: 150,
                        cutoffSpan: 720,
                        q: 2.0,
                        lopeAmp: 0.025,
                        rumbleGain: 0.24,
                        pops: false,
                      }
                    : vehicleType === 'sportbike'
                      ? {
                          idleF: 52,
                          redF: 235,
                          gears: 6,
                          harmRatio: 2.0,
                          subWt: 0.42,
                          harmWt: 0.68,
                          intakeRatio: 4.8,
                          intakeWt: 0.13,
                          cutoffMin: 310,
                          cutoffSpan: 2150,
                          q: 3.4,
                          lopeAmp: 0.012,
                          rumbleGain: 0.14,
                          pops: true,
                        }
                          : vehicleType === 'chopper'
                            ? {
                                idleF: 21,
                                redF: 96,
                                gears: 5,
                                harmRatio: 1.5,
                                subWt: 0.96,
                                harmWt: 0.58,
                                intakeRatio: 2.9,
                                intakeWt: 0.06,
                                cutoffMin: 165,
                                cutoffSpan: 980,
                                q: 2.9,
                                lopeAmp: 0.085,
                                rumbleGain: 0.25,
                                pops: true,
                              }
                            : vehicleType === 'scooter'
                              ? {
                                  idleF: 38,
                                  redF: 128,
                                  gears: 1,
                                  harmRatio: 2.0,
                                  subWt: 0.34,
                                  harmWt: 0.56,
                                  intakeRatio: 3.8,
                                  intakeWt: 0.09,
                                  cutoffMin: 280,
                                  cutoffSpan: 1450,
                                  q: 2.4,
                                  lopeAmp: 0.015,
                                  rumbleGain: 0.1,
                                  pops: false,
                                }
                              : {
                                  // sedan / taxi
                            idleF: 32,
                            redF: 118,
                            gears: 4,
                            harmRatio: 1.995,
                            subWt: 0.54,
                            harmWt: 0.36,
                            intakeRatio: 3.4,
                            intakeWt: 0.035,
                            cutoffMin: 165,
                            cutoffSpan: 860,
                            q: 1.8,
                            lopeAmp: 0.01,
                            rumbleGain: 0.13,
                            pops: false,
                          };

        if (!this.wasInVehicle) {
          this.simGear = 1;
          this.simRpm = 0.14;
          this.wasInVehicle = true;
        }

        // Realistic gear ratio progression with shift hysteresis
        const sClamped = Math.max(0, Math.min(1, speedNorm));
        const gearTops =
          prof.gears === 6
            ? [0.16, 0.31, 0.48, 0.67, 0.85, 1.04]
            : prof.gears === 5
              ? [0.19, 0.37, 0.58, 0.79, 1.04]
              : [0.24, 0.48, 0.74, 1.04];

        const curTop = gearTops[this.simGear - 1];
        const prevTop = this.simGear > 1 ? gearTops[this.simGear - 2] : 0;

        if (this.simGear < prof.gears && sClamped > curTop && throttle > 0.1) {
          this.simGear += 1;
          this.shiftCutUntil = elapsed + 0.095;
          this.playGearShift(true);
          if (prof.pops && elapsed - this.lastExhaustPopTime > 0.35) {
            this.lastExhaustPopTime = elapsed;
            this.playExhaustPop(0.55);
          }
        } else if (this.simGear > 1 && sClamped < prevTop * 0.78) {
          this.simGear -= 1;
          this.playGearShift(false);
        }

        const gearFloor = this.simGear > 1 ? gearTops[this.simGear - 2] * 0.58 : 0;
        const gearRange = Math.max(0.12, gearTops[this.simGear - 1] - gearFloor);
        const gearProgress = Math.max(0, Math.min(1.02, (sClamped - gearFloor) / gearRange));
        const loadBias = throttle * 0.18 + (isDrifting && throttle > 0.1 ? 0.14 : 0);
        const targetRpm = Math.max(0.08, Math.min(1, 0.09 + gearProgress * 0.76 + loadBias));
        this.simRpm += (targetRpm - this.simRpm) * 0.24;

        // Exhaust overrun burbles on sudden lift-off from high RPM
        if (
          prof.pops &&
          this.prevThrottle > 0.4 &&
          throttle <= 0.05 &&
          this.simRpm > 0.48 &&
          elapsed - this.lastExhaustPopTime > 0.75
        ) {
          this.lastExhaustPopTime = elapsed;
          this.playExhaustPop(0.75);
        }
        this.prevThrottle = throttle;

        const idleLope =
          this.simRpm < 0.26 ? Math.sin(elapsed * 23) * prof.lopeAmp * (1 - this.simRpm * 3) : 0;
        const freq = prof.idleF + (prof.redF - prof.idleF) * this.simRpm * (1 + idleLope);

        const shiftDipped = elapsed < this.shiftCutUntil;
        const loadFactor = shiftDipped ? 0.42 : 0.74 + throttle * 0.32 + (braking ? 0.05 : 0);

        this.engineSubOsc.frequency.setTargetAtTime(freq * 0.5, t, 0.035);
        this.engineSubGain.gain.setTargetAtTime(prof.subWt, t, 0.04);
        this.engineOsc1.frequency.setTargetAtTime(freq, t, 0.035);
        this.engineOsc2.frequency.setTargetAtTime(freq * prof.harmRatio, t, 0.035);
        this.engineHarmGain.gain.setTargetAtTime(prof.harmWt, t, 0.04);

        this.engineIntakeOsc.frequency.setTargetAtTime(freq * prof.intakeRatio, t, 0.04);
        this.engineIntakeFilter.frequency.setTargetAtTime(
          520 + this.simRpm * 1950,
          t,
          0.04,
        );
        this.engineIntakeGain.gain.setTargetAtTime(
          prof.intakeWt * (0.25 + throttle * 0.75) * (0.3 + this.simRpm * 0.8),
          t,
          0.05,
        );

        this.engineRumbleFilter.frequency.setTargetAtTime(70 + this.simRpm * 165, t, 0.04);
        this.engineRumbleGain.gain.setTargetAtTime(
          prof.rumbleGain * (0.55 + throttle * 0.55),
          t,
          0.04,
        );

        const cutoff =
          prof.cutoffMin +
          Math.pow(this.simRpm, 1.25) * prof.cutoffSpan * (0.62 + throttle * 0.48);
        this.engineFilter.frequency.setTargetAtTime(cutoff, t, 0.04);
        this.engineFilter.Q.setTargetAtTime(prof.q + throttle * 0.7, t, 0.04);

        const baseGain =
          (vehicleType === 'sedan' || vehicleType === 'taxi' ? 0.14 : 0.19) +
          this.simRpm * 0.08 +
          throttle * 0.07;
        this.engineGain.gain.setTargetAtTime(baseGain * loadFactor, t, 0.045);
      } else {
        this.wasInVehicle = false;
        this.engineGain.gain.setTargetAtTime(0, t, 0.08);
      }
    }

    // Tire rolling sound + surface gravel/sand spray
    if (this.roadGain && this.roadFilter) {
      if (inVehicle && speedNorm > 0.03) {
        const offroad = surface === 'dirt' || surface === 'sand' || surface === 'grass';
        const roadVol = offroad
          ? Math.min(0.22, speedNorm * 0.28)
          : Math.min(0.11, speedNorm * 0.13);
        const roadFreq =
          surface === 'dirt'
            ? 780 + speedNorm * 720
            : surface === 'sand'
              ? 620 + speedNorm * 480
              : surface === 'grass'
                ? 1100 + speedNorm * 650
                : 240 + speedNorm * 420;
        this.roadFilter.frequency.setTargetAtTime(roadFreq, t, 0.06);
        this.roadFilter.Q.setTargetAtTime(offroad ? 0.65 : 0.9, t, 0.06);
        this.roadGain.gain.setTargetAtTime(roadVol, t, 0.06);
      } else if (aircraftMode !== 'none' && speedNorm > 0.05) {
        // Airflow rush in flight
        this.roadFilter.frequency.setTargetAtTime(420 + speedNorm * 850, t, 0.08);
        this.roadFilter.Q.setTargetAtTime(0.6, t, 0.08);
        this.roadGain.gain.setTargetAtTime(Math.min(0.14, speedNorm * 0.14), t, 0.08);
      } else {
        this.roadGain.gain.setTargetAtTime(0, t, 0.06);
      }
    }

    // Drift tire rubber squeal (paved) vs loose gravel/sand skid
    if (this.screechGain && this.screechFilter && this.screechFilter2) {
      const offroad = surface === 'dirt' || surface === 'sand' || surface === 'grass';
      const targetScreech =
        aircraftMode === 'jet' && speedNorm > 0.2
          ? Math.min(0.085, speedNorm * 0.09)
          : inVehicle && isDrifting && speedNorm > 0.14
            ? Math.min(offroad ? 0.19 : 0.14, speedNorm * (offroad ? 0.24 : 0.18))
            : 0;
      this.screechGain.gain.setTargetAtTime(targetScreech, t, 0.04);
      if (aircraftMode === 'jet') {
        this.screechFilter.frequency.setTargetAtTime(520 + speedNorm * 700, t, 0.05);
        this.screechFilter2.frequency.setTargetAtTime(980 + speedNorm * 900, t, 0.05);
      } else if (offroad) {
        this.screechFilter.frequency.setTargetAtTime(520 + speedNorm * 320, t, 0.05);
        this.screechFilter.Q.setTargetAtTime(1.2, t, 0.05);
        this.screechFilter2.frequency.setTargetAtTime(1450 + speedNorm * 500, t, 0.05);
        this.screechFilter2.Q.setTargetAtTime(1.5, t, 0.05);
      } else {
        const wobble = Math.sin(elapsed * 37) * 70;
        this.screechFilter.frequency.setTargetAtTime(1180 + speedNorm * 580 + wobble, t, 0.04);
        this.screechFilter.Q.setTargetAtTime(5.5, t, 0.05);
        this.screechFilter2.frequency.setTargetAtTime(2220 + speedNorm * 720 - wobble, t, 0.04);
        this.screechFilter2.Q.setTargetAtTime(6.8, t, 0.05);
      }
    }

    // Dual-harmonic pursuit siren
    if (this.sirenOsc && this.sirenOsc2 && this.sirenFilter && this.sirenGain) {
      if (sirenIntensity > 0.01) {
        const phase = Math.floor(elapsed * 0.18) % 2;
        const mod =
          phase === 0
            ? Math.sin(elapsed * 3.8) * 0.5 + 0.5 // Classic wail
            : Math.sin(elapsed * 16.5) * 0.5 + 0.5; // Fast pursuit yelp
        const f = 590 + mod * 440;
        this.sirenOsc.frequency.setTargetAtTime(f, t, 0.025);
        this.sirenOsc2.frequency.setTargetAtTime(f * 1.498, t, 0.025);
        this.sirenFilter.frequency.setTargetAtTime(950 + mod * 550, t, 0.03);
        this.sirenGain.gain.setTargetAtTime(
          Math.min(0.11, sirenIntensity * 0.11),
          t,
          0.08,
        );
      } else {
        this.sirenGain.gain.setTargetAtTime(0, t, 0.08);
      }
    }
  }

  public updateWeather(rainIntensity: number, sheltered = false): void {
    if (!this.initialized || !this.ctx || !this.rainGain || !this.rainFilter) return;
    const t = this.ctx.currentTime;
    const clamped = Math.max(0, Math.min(1, rainIntensity));
    const gainVal = clamped * (sheltered ? 0.055 : 0.16);
    const cutoff = sheltered ? 650 : 1200 + clamped * 1600;
    this.rainGain.gain.setTargetAtTime(gainVal, t, 0.25);
    this.rainFilter.frequency.setTargetAtTime(cutoff, t, 0.25);
  }

  public updateHelicopterAudio(active: boolean, volumeScale = 1): void {
    if (!this.initialized || !this.ctx || !this.heliGain || !this.heliLfoGain || !this.heliBassGain || !this.heliFilter || !this.heliLfo) {
      return;
    }
    const t = this.ctx.currentTime;
    if (!active || this.muted) {
      this.heliGain.gain.setTargetAtTime(0, t, 0.14);
      this.heliLfoGain.gain.setTargetAtTime(0, t, 0.14);
      this.heliBassGain.gain.setTargetAtTime(0, t, 0.14);
      return;
    }
    const v = Math.max(0.08, Math.min(1.1, volumeScale));
    this.heliFilter.frequency.setTargetAtTime(140 + v * 75, t, 0.12);
    this.heliLfo.frequency.setTargetAtTime(14.5 + v * 2.5, t, 0.12);
    this.heliGain.gain.setTargetAtTime(0.11 * v, t, 0.12);
    this.heliLfoGain.gain.setTargetAtTime(0.075 * v, t, 0.12);
    this.heliBassGain.gain.setTargetAtTime(0.032 * v, t, 0.12);
  }

  public playHeartMonitorBeep(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(980, t);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.07, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.16);
  }

  public playThunder(strength = 0.85): void {
    if (!this.initialized || !this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) {
      return;
    }
    const t = this.ctx.currentTime;
    const amp = Math.min(0.55, Math.max(0.15, strength * 0.48));

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, t);
    filter.frequency.exponentialRampToValueAtTime(75, t + 2.4);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(amp, t + 0.08);
    gain.gain.exponentialRampToValueAtTime(amp * 0.45, t + 0.55);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 2.6);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(t);
    src.stop(t + 2.7);
  }

  public playCarDoor(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    // 1. Metallic latch click
    if (this.noiseBuffer) {
      const lSrc = this.ctx.createBufferSource();
      lSrc.buffer = this.noiseBuffer;
      const lFilter = this.ctx.createBiquadFilter();
      lFilter.type = 'bandpass';
      lFilter.frequency.value = 2600;
      lFilter.Q.value = 3.2;
      const lGain = this.ctx.createGain();
      lGain.gain.setValueAtTime(0.18, t);
      lGain.gain.exponentialRampToValueAtTime(0.001, t + 0.025);
      lSrc.connect(lFilter);
      lFilter.connect(lGain);
      lGain.connect(this.masterGain);
      lSrc.start(t);
      lSrc.stop(t + 0.03);
    }
    // 2. Heavy damped door seal thump
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(118, t + 0.016);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.115);
    gain.gain.setValueAtTime(0.38, t + 0.016);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t + 0.016);
    osc.stop(t + 0.14);
  }

  public playCarDoorLatch(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    if (this.noiseBuffer) {
      const lSrc = this.ctx.createBufferSource();
      lSrc.buffer = this.noiseBuffer;
      const lFilter = this.ctx.createBiquadFilter();
      lFilter.type = 'bandpass';
      lFilter.frequency.value = 2100;
      lFilter.Q.value = 3.5;
      const lGain = this.ctx.createGain();
      lGain.gain.setValueAtTime(0.16, t);
      lGain.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
      lSrc.connect(lFilter);
      lFilter.connect(lGain);
      lGain.connect(this.masterGain);
      lSrc.start(t);
      lSrc.stop(t + 0.05);
    }
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(210, t + 0.01);
    osc.frequency.exponentialRampToValueAtTime(88, t + 0.08);
    gain.gain.setValueAtTime(0.14, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t + 0.01);
    osc.stop(t + 0.095);
  }

  public playCarBreakIn(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    // Elbow thump + glass/lock pop
    if (this.noiseBuffer) {
      const nSrc = this.ctx.createBufferSource();
      nSrc.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(3400, t + 0.02);
      bp.frequency.exponentialRampToValueAtTime(1400, t + 0.14);
      bp.Q.value = 1.6;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.24, t + 0.02);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      nSrc.connect(bp);
      bp.connect(nGain);
      nGain.connect(this.masterGain);
      nSrc.start(t + 0.02);
      nSrc.stop(t + 0.16);
    }
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(145, t);
    osc.frequency.exponentialRampToValueAtTime(48, t + 0.1);
    gain.gain.setValueAtTime(0.26, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  public playDrinkLemonade(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    // Ice clinks + refreshing chime
    for (const [offset, freq] of [
      [0, 1480],
      [0.075, 1920],
      [0.16, 1046.5],
      [0.24, 1318.5],
    ] as const) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = offset < 0.15 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, t + offset);
      gain.gain.setValueAtTime(offset < 0.15 ? 0.11 : 0.14, t + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.18);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t + offset);
      osc.stop(t + offset + 0.19);
    }
  }

  public playBikeKickstand(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420, t);
    osc.frequency.exponentialRampToValueAtTime(145, t + 0.065);
    gain.gain.setValueAtTime(0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.08);
  }

  public playHorn(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const freqs = [340, 425];
    for (const f of freqs) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, t);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1300;

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.12, t + 0.02);
      gain.gain.setValueAtTime(0.12, t + 0.22);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.3);
    }
  }

  public playImpact(strength: number): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const amp = Math.min(0.45, Math.max(0.06, strength * 0.35));
    const t = this.ctx.currentTime;

    // Low thud
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, t);
    osc.frequency.exponentialRampToValueAtTime(28, t + 0.18);
    gain.gain.setValueAtTime(amp, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.22);

    // Metallic crunch burst
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 650;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(amp * 0.65, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      src.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.masterGain);
      src.start(t);
      src.stop(t + 0.16);
    }
  }

  public playSuspensionBump(strength: number): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const amp = Math.min(0.24, Math.max(0.04, strength * 0.22));
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(92, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.085);
    gain.gain.setValueAtTime(amp, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  public playSplash(intensity: number): void {
    if (
      !this.initialized ||
      !this.ctx ||
      !this.masterGain ||
      !this.noiseBuffer ||
      this.muted
    ) {
      return;
    }
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(950, t);
    filter.frequency.exponentialRampToValueAtTime(320, t + 0.38);
    filter.Q.value = 1.2;

    const gain = this.ctx.createGain();
    const vol = Math.min(0.32, Math.max(0.05, intensity * 0.25));
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(t);
    src.stop(t + 0.45);
  }

  public playFootstep(
    surfaceOrSand: GroundSurface | boolean,
    speedNorm = 0.5,
    isWet = false,
  ): void {
    if (
      !this.initialized ||
      !this.ctx ||
      !this.masterGain ||
      !this.noiseBuffer ||
      this.muted
    ) {
      return;
    }
    const surface: GroundSurface =
      typeof surfaceOrSand === 'boolean'
        ? surfaceOrSand
          ? 'sand'
          : 'asphalt'
        : surfaceOrSand;

    if (surface === 'water') {
      this.playSplash(0.18 + speedNorm * 0.12);
      return;
    }

    const t = this.ctx.currentTime;
    this.footstepIdx = (this.footstepIdx + 1) & 1;
    const isLeft = this.footstepIdx === 0;
    const gaitPitch = (isLeft ? 0.91 : 1.09) * (0.96 + Math.random() * 0.08);
    const spdScale = 0.72 + Math.min(1, Math.max(0, speedNorm)) * 0.58;
    const offset = Math.random() * 0.7;

    const spawnNoiseBurst = (
      start: number,
      dur: number,
      filterType: BiquadFilterType,
      freqStart: number,
      freqEnd: number,
      q: number,
      peakGain: number,
      attack = 0.004,
    ) => {
      if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(freqStart * gaitPitch, start);
      if (freqEnd !== freqStart) {
        filter.frequency.exponentialRampToValueAtTime(
          Math.max(40, freqEnd * gaitPitch),
          start + dur,
        );
      }
      filter.Q.value = q;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(peakGain * spdScale, start + attack);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      src.start(start, (offset + Math.random() * 0.35) % 1.4, dur + 0.02);
      src.stop(start + dur + 0.025);
    };

    const spawnThump = (
      start: number,
      dur: number,
      fStart: number,
      fEnd: number,
      peakGain: number,
      wave: OscillatorType = 'sine',
    ) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(fStart * gaitPitch, start);
      osc.frequency.exponentialRampToValueAtTime(Math.max(24, fEnd * gaitPitch), start + dur);
      gain.gain.setValueAtTime(peakGain * spdScale, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + dur + 0.01);
    };

    if (surface === 'sand') {
      // Soft damped heel sink + shifting silica grain crunch + gentle toe release
      spawnThump(t, 0.055, 88, 36, 0.065, 'sine');
      spawnNoiseBurst(t, 0.11, 'bandpass', 1550, 2900, 1.35, 0.08, 0.016);
      spawnNoiseBurst(t + 0.018, 0.085, 'highpass', 3600, 2600, 0.8, 0.042, 0.014);
      spawnNoiseBurst(t + 0.048, 0.065, 'bandpass', 2300, 1400, 1.6, 0.036, 0.01);
    } else if (surface === 'grass') {
      // Muffled turf compression + dual leafy blade-swish rustle
      spawnThump(t, 0.045, 96, 40, 0.055, 'sine');
      spawnNoiseBurst(t, 0.05, 'lowpass', 320, 160, 0.7, 0.05, 0.006);
      spawnNoiseBurst(t + 0.008, 0.095, 'bandpass', 2700, 4200, 1.9, 0.068, 0.014);
      spawnNoiseBurst(t + 0.034, 0.085, 'highpass', 4800, 3200, 0.9, 0.046, 0.012);
    } else if (surface === 'dirt') {
      // Packed earth thud + discrete pebble/gravel pops + gritty slide
      spawnThump(t, 0.05, 118, 44, 0.095, 'triangle');
      spawnNoiseBurst(t, 0.06, 'lowpass', 480, 210, 0.8, 0.075, 0.004);
      const grains = [0, 0.014, 0.029, 0.045];
      for (let i = 0; i < grains.length; i++) {
        const gf = 1650 + Math.random() * 2100;
        spawnNoiseBurst(t + grains[i], 0.022, 'bandpass', gf, gf * 0.72, 2.7, 0.072, 0.002);
      }
      spawnNoiseBurst(t + 0.02, 0.075, 'bandpass', 1050, 720, 1.1, 0.05, 0.008);
    } else if (surface === 'wood') {
      // Hollow boardwalk / timber resonance + boot sole tap
      spawnThump(t, 0.075, 168, 86, 0.125, 'triangle');
      spawnNoiseBurst(t, 0.065, 'bandpass', 330, 210, 3.4, 0.09, 0.003);
      spawnNoiseBurst(t + 0.024, 0.028, 'bandpass', 1420, 960, 1.8, 0.055, 0.002);
    } else if (surface === 'tile') {
      // Crisp hard indoor sole click + tight room reflection
      spawnThump(t, 0.032, 210, 75, 0.085, 'triangle');
      spawnNoiseBurst(t, 0.024, 'bandpass', 1750, 1100, 2.2, 0.085, 0.002);
      spawnNoiseBurst(t + 0.032, 0.026, 'bandpass', 2200, 1450, 2.4, 0.05, 0.002);
    } else {
      // Asphalt / Concrete: crisp heel strike -> forefoot push-off with subtle grit
      const toeDelay = speedNorm > 0.65 ? 0.032 : 0.048;
      const isConcrete = surface === 'concrete';
      spawnThump(t, 0.045, isConcrete ? 142 : 126, 44, isConcrete ? 0.135 : 0.125, 'sine');
      spawnNoiseBurst(
        t,
        0.034,
        'bandpass',
        isConcrete ? 1150 : 880,
        isConcrete ? 660 : 500,
        1.25,
        isConcrete ? 0.115 : 0.105,
        0.002,
      );
      spawnNoiseBurst(
        t + toeDelay,
        0.03,
        'bandpass',
        isConcrete ? 1620 : 1320,
        880,
        1.45,
        isConcrete ? 0.085 : 0.078,
        0.002,
      );
    }

    if (isWet && surface !== 'tile' && surface !== 'wood') {
      // Shallow rain puddle splatter layer
      spawnNoiseBurst(t + 0.005, 0.068, 'bandpass', 2800, 1150, 1.1, 0.052, 0.004);
    }
  }

  public playPunchSwing(): void {
    if (
      !this.initialized ||
      !this.ctx ||
      !this.masterGain ||
      !this.noiseBuffer ||
      this.muted
    ) {
      return;
    }
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(750, t);
    filter.frequency.exponentialRampToValueAtTime(280, t + 0.11);
    filter.Q.value = 1.8;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.14, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(t);
    src.stop(t + 0.13);
  }

  public playPunchHit(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(165, t);
    osc.frequency.exponentialRampToValueAtTime(48, t + 0.11);
    gain.gain.setValueAtTime(0.36, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.14);

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1200;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.18, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      src.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.masterGain);
      src.start(t);
      src.stop(t + 0.09);
    }
  }

  public playBulletFleshHit(critical = false): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(critical ? 240 : 140, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.09);
    gain.gain.setValueAtTime(critical ? 0.34 : 0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.11);
  }

  public playGymRep(kind: 'curls' | 'bag' | 'situps', isComplete = false): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    if (isComplete) {
      const freqs = [523.25, 659.25, 783.99];
      freqs.forEach((f, idx) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, t + idx * 0.06);
        g.gain.setValueAtTime(0.14, t + idx * 0.06);
        g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.06 + 0.22);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(t + idx * 0.06);
        osc.stop(t + idx * 0.06 + 0.24);
      });
      return;
    }

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = kind === 'bag' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(kind === 'bag' ? 140 : 210, t);
    osc.frequency.exponentialRampToValueAtTime(kind === 'bag' ? 52 : 110, t + 0.08);
    gain.gain.setValueAtTime(kind === 'bag' ? 0.28 : 0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  public playHeavyMgShot(volumeScale = 1): void {
    if (
      !this.initialized ||
      !this.ctx ||
      !this.masterGain ||
      !this.noiseBuffer ||
      !this.gunShaper ||
      this.muted
    ) {
      return;
    }
    const vol = Math.max(0.1, Math.min(1.15, volumeScale));
    const t = this.ctx.currentTime;
    const nOff = Math.random() * 0.65;

    const cSrc = this.ctx.createBufferSource();
    cSrc.buffer = this.noiseBuffer;
    const cFilter = this.ctx.createBiquadFilter();
    cFilter.type = 'bandpass';
    cFilter.frequency.setValueAtTime(1750, t);
    cFilter.Q.value = 1.1;
    const cGain = this.ctx.createGain();
    cGain.gain.setValueAtTime(0.55 * vol, t);
    cGain.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
    cSrc.connect(cFilter);
    cFilter.connect(cGain);
    cGain.connect(this.gunShaper);
    cSrc.start(t, nOff, 0.1);
    cSrc.stop(t + 0.11);

    const pOsc = this.ctx.createOscillator();
    const pGain = this.ctx.createGain();
    pOsc.type = 'sawtooth';
    pOsc.frequency.setValueAtTime(155, t);
    pOsc.frequency.exponentialRampToValueAtTime(42, t + 0.09);
    pGain.gain.setValueAtTime(0.42 * vol, t);
    pGain.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
    pOsc.connect(pGain);
    pGain.connect(this.gunShaper);
    pOsc.start(t);
    pOsc.stop(t + 0.1);
  }

  public playExplosion(volumeScale = 1): void {
    if (
      !this.initialized ||
      !this.ctx ||
      !this.masterGain ||
      !this.noiseBuffer ||
      this.muted
    ) {
      return;
    }
    const vol = Math.max(0.15, Math.min(1.2, volumeScale));
    const t = this.ctx.currentTime;

    // Deep sub-bass concussion thump
    const subOsc = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(115, t);
    subOsc.frequency.exponentialRampToValueAtTime(24, t + 0.72);
    subGain.gain.setValueAtTime(0.85 * vol, t);
    subGain.gain.exponentialRampToValueAtTime(0.001, t + 0.88);
    subOsc.connect(subGain);
    subGain.connect(this.masterGain);
    subOsc.start(t);
    subOsc.stop(t + 0.9);

    // Filtered roaring blast noise tail
    const nSrc = this.ctx.createBufferSource();
    nSrc.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1400, t);
    lp.frequency.exponentialRampToValueAtTime(180, t + 1.25);
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.75 * vol, t);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + 1.35);
    nSrc.connect(lp);
    lp.connect(nGain);
    nGain.connect(this.masterGain);
    nSrc.start(t, 0, 1.4);
    nSrc.stop(t + 1.42);
  }

  public playGunshot(
    weaponId: 'pistol' | 'smg' | 'shotgun' | 'rifle',
    volumeScale = 1,
    indoors = false,
  ): void {
    if (
      !this.initialized ||
      !this.ctx ||
      !this.masterGain ||
      !this.noiseBuffer ||
      !this.gunShaper ||
      this.muted
    ) {
      return;
    }
    const vol = Math.max(0.08, Math.min(1.25, volumeScale));
    const t = this.ctx.currentTime;
    const nOff = Math.random() * 0.65;

    const cfg =
      weaponId === 'shotgun'
        ? {
            punchF0: 148,
            punchF1: 31,
            punchDur: 0.16,
            punchGain: 0.68,
            crackFreq: 1850,
            crackDur: 0.032,
            crackGain: 0.72,
            roarF0: 2150,
            roarF1: 210,
            roarDur: 0.32,
            roarGain: 0.66,
            boltFreq: 2700,
            boltGain: 0.22,
            echoGain: 0.24,
          }
        : weaponId === 'rifle'
          ? {
              punchF0: 205,
              punchF1: 40,
              punchDur: 0.11,
              punchGain: 0.54,
              crackFreq: 2950,
              crackDur: 0.022,
              crackGain: 0.78,
              roarF0: 3100,
              roarF1: 300,
              roarDur: 0.21,
              roarGain: 0.56,
              boltFreq: 3800,
              boltGain: 0.24,
              echoGain: 0.22,
            }
          : weaponId === 'smg'
            ? {
                punchF0: 225,
                punchF1: 52,
                punchDur: 0.075,
                punchGain: 0.4,
                crackFreq: 2650,
                crackDur: 0.016,
                crackGain: 0.56,
                roarF0: 2800,
                roarF1: 380,
                roarDur: 0.13,
                roarGain: 0.4,
                boltFreq: 4200,
                boltGain: 0.26,
                echoGain: 0.14,
              }
            : {
                // pistol
                punchF0: 210,
                punchF1: 46,
                punchDur: 0.095,
                punchGain: 0.48,
                crackFreq: 2450,
                crackDur: 0.019,
                crackGain: 0.64,
                roarF0: 2600,
                roarF1: 320,
                roarDur: 0.16,
                roarGain: 0.48,
                boltFreq: 3500,
                boltGain: 0.22,
                echoGain: 0.18,
              };

    // Layer 1: Supersonic muzzle blast transient crack (waveshaped for real snap)
    const cSrc = this.ctx.createBufferSource();
    cSrc.buffer = this.noiseBuffer;
    const cFilter = this.ctx.createBiquadFilter();
    cFilter.type = 'highpass';
    cFilter.frequency.setValueAtTime(cfg.crackFreq * 0.55, t);
    const cGain = this.ctx.createGain();
    cGain.gain.setValueAtTime(cfg.crackGain * vol, t);
    cGain.gain.exponentialRampToValueAtTime(0.001, t + cfg.crackDur);
    cSrc.connect(cFilter);
    cFilter.connect(cGain);
    cGain.connect(this.gunShaper);
    cSrc.start(t, nOff, cfg.crackDur + 0.02);
    cSrc.stop(t + cfg.crackDur + 0.025);

    // Layer 2: Chamber pressure chest thump (saturated sine + triangle body)
    const pOsc = this.ctx.createOscillator();
    const pGain = this.ctx.createGain();
    pOsc.type = 'triangle';
    pOsc.frequency.setValueAtTime(cfg.punchF0, t);
    pOsc.frequency.exponentialRampToValueAtTime(cfg.punchF1, t + cfg.punchDur);
    pGain.gain.setValueAtTime(cfg.punchGain * vol, t);
    pGain.gain.exponentialRampToValueAtTime(0.001, t + cfg.punchDur);
    pOsc.connect(pGain);
    pGain.connect(this.gunShaper);
    pOsc.start(t);
    pOsc.stop(t + cfg.punchDur + 0.015);

    // Layer 3: Propellant roar & mid-body sweep
    const rSrc = this.ctx.createBufferSource();
    rSrc.buffer = this.noiseBuffer;
    const rFilter = this.ctx.createBiquadFilter();
    rFilter.type = 'lowpass';
    rFilter.frequency.setValueAtTime(cfg.roarF0, t);
    rFilter.frequency.exponentialRampToValueAtTime(cfg.roarF1, t + cfg.roarDur);
    rFilter.Q.value = 0.85;
    const rGain = this.ctx.createGain();
    rGain.gain.setValueAtTime(cfg.roarGain * vol, t);
    rGain.gain.exponentialRampToValueAtTime(0.001, t + cfg.roarDur);
    rSrc.connect(rFilter);
    rFilter.connect(rGain);
    rGain.connect(this.masterGain);
    rSrc.start(t, (nOff + 0.35) % 1.2, cfg.roarDur + 0.02);
    rSrc.stop(t + cfg.roarDur + 0.03);

    // Layer 4: Mechanical bolt/slide clack (+ shotgun pump action after shot)
    const bSrc = this.ctx.createBufferSource();
    bSrc.buffer = this.noiseBuffer;
    const bFilter = this.ctx.createBiquadFilter();
    bFilter.type = 'bandpass';
    bFilter.frequency.value = cfg.boltFreq;
    bFilter.Q.value = 4.2;
    const bGain = this.ctx.createGain();
    bGain.gain.setValueAtTime(cfg.boltGain * vol, t + 0.012);
    bGain.gain.exponentialRampToValueAtTime(0.001, t + 0.042);
    bSrc.connect(bFilter);
    bFilter.connect(bGain);
    bGain.connect(this.masterGain);
    bSrc.start(t + 0.012, (nOff + 0.7) % 1.4, 0.04);
    bSrc.stop(t + 0.055);

    if (weaponId === 'shotgun' && vol > 0.35) {
      // Crisp 12-gauge pump-action rack-rack
      for (const [dtPump, pf] of [
        [0.34, 2400],
        [0.45, 2950],
      ] as const) {
        const ps = this.ctx.createBufferSource();
        ps.buffer = this.noiseBuffer;
        const pFilt = this.ctx.createBiquadFilter();
        pFilt.type = 'bandpass';
        pFilt.frequency.value = pf;
        pFilt.Q.value = 3.8;
        const pGn = this.ctx.createGain();
        pGn.gain.setValueAtTime(0.14 * vol, t + dtPump);
        pGn.gain.exponentialRampToValueAtTime(0.001, t + dtPump + 0.042);
        ps.connect(pFilt);
        pFilt.connect(pGn);
        pGn.connect(this.masterGain);
        ps.start(t + dtPump, 0.2, 0.05);
        ps.stop(t + dtPump + 0.055);
      }
    }

    // Layer 5: Urban canyon / indoor slapback acoustic reflections
    const taps = indoors
      ? [
          { delay: 0.032, cutoff: 1450, dur: 0.11, gain: cfg.echoGain * 0.9 },
          { delay: 0.078, cutoff: 950, dur: 0.14, gain: cfg.echoGain * 0.45 },
        ]
      : [
          { delay: 0.095, cutoff: 1150, dur: 0.18, gain: cfg.echoGain * 0.85 },
          { delay: 0.215, cutoff: 760, dur: 0.24, gain: cfg.echoGain * 0.5 },
          { delay: 0.365, cutoff: 520, dur: 0.28, gain: cfg.echoGain * 0.25 },
        ];
    for (let i = 0; i < taps.length; i++) {
      const tap = taps[i];
      const eStart = t + tap.delay;
      const eSrc = this.ctx.createBufferSource();
      eSrc.buffer = this.noiseBuffer;
      const eFilt = this.ctx.createBiquadFilter();
      eFilt.type = 'lowpass';
      eFilt.frequency.setValueAtTime(tap.cutoff, eStart);
      eFilt.frequency.exponentialRampToValueAtTime(160, eStart + tap.dur);
      const eGain = this.ctx.createGain();
      eGain.gain.setValueAtTime(0.001, eStart);
      eGain.gain.linearRampToValueAtTime(tap.gain * vol, eStart + 0.012);
      eGain.gain.exponentialRampToValueAtTime(0.001, eStart + tap.dur);
      eSrc.connect(eFilt);
      eFilt.connect(eGain);
      eGain.connect(this.masterGain);
      eSrc.start(eStart, (nOff + i * 0.27) % 1.2, tap.dur + 0.02);
      eSrc.stop(eStart + tap.dur + 0.03);
    }
  }

  public playShellCasing(surface: GroundSurface = 'asphalt', delaySec = 0.36): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    if (surface === 'water' || surface === 'sand' || surface === 'grass') return;
    const t = this.ctx.currentTime + delaySec;
    const isHard = surface === 'asphalt' || surface === 'concrete' || surface === 'tile';
    const bounces = isHard ? [0, 0.085] : [0];
    for (let i = 0; i < bounces.length; i++) {
      const start = t + bounces[i];
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const baseF = (isHard ? 4300 : 1850) + Math.random() * 650;
      osc.frequency.setValueAtTime(baseF, start);
      osc.frequency.exponentialRampToValueAtTime(baseF * 0.86, start + 0.038);
      gain.gain.setValueAtTime((isHard ? 0.042 : 0.022) * (i === 0 ? 1 : 0.55), start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.04);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.045);
    }
  }

  public playBulletImpact(
    surface: GroundSurface | 'metal',
    distanceMeters = 10,
  ): void {
    if (!this.initialized || !this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) {
      return;
    }
    const atten = Math.max(0.1, Math.min(1, 1 - distanceMeters / 55));
    const t = this.ctx.currentTime;

    if (surface === 'water') {
      this.playSplash(0.28 * atten);
      return;
    }

    if (surface === 'metal') {
      // Sharp metallic ricochet ping + clang
      const ping = this.ctx.createOscillator();
      const pGain = this.ctx.createGain();
      ping.type = 'sine';
      const f0 = 2200 + Math.random() * 1400;
      ping.frequency.setValueAtTime(f0, t);
      ping.frequency.exponentialRampToValueAtTime(f0 * (Math.random() < 0.5 ? 1.45 : 0.55), t + 0.14);
      pGain.gain.setValueAtTime(0.11 * atten, t);
      pGain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      ping.connect(pGain);
      pGain.connect(this.masterGain);
      ping.start(t);
      ping.stop(t + 0.16);
    }

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const isSoft = surface === 'sand' || surface === 'dirt' || surface === 'grass';
    filter.frequency.setValueAtTime(isSoft ? 780 : 2100, t);
    filter.frequency.exponentialRampToValueAtTime(isSoft ? 260 : 620, t + 0.065);
    filter.Q.value = isSoft ? 1.0 : 1.8;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime((isSoft ? 0.12 : 0.16) * atten, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(t, Math.random() * 0.8, 0.08);
    src.stop(t + 0.085);
  }

  public playBatSwing(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) {
      return;
    }
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(480, t);
    filter.frequency.exponentialRampToValueAtTime(190, t + 0.16);
    filter.Q.value = 1.4;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.2, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(t);
    src.stop(t + 0.19);
  }

  public playBatHit(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    this.playPunchHit();

    // Distinct aluminum ping
    const ping = this.ctx.createOscillator();
    const pGain = this.ctx.createGain();
    ping.type = 'sine';
    ping.frequency.setValueAtTime(980, t);
    ping.frequency.exponentialRampToValueAtTime(640, t + 0.14);
    pGain.gain.setValueAtTime(0.22, t);
    pGain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    ping.connect(pGain);
    pGain.connect(this.masterGain);
    ping.start(t);
    ping.stop(t + 0.17);
  }

  public playReload(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    // Stage 1: Mag release click -> Stage 2: Mag insert thud -> Stage 3: Metallic slide/bolt rack
    const stages = [
      { delay: 0, freq: 2400, dur: 0.025, vol: 0.11 },
      { delay: 0.19, freq: 520, dur: 0.048, vol: 0.16 },
      { delay: 0.39, freq: 3100, dur: 0.035, vol: 0.14 },
      { delay: 0.44, freq: 2200, dur: 0.032, vol: 0.12 },
    ];
    for (let i = 0; i < stages.length; i++) {
      const st = stages[i];
      const start = t + st.delay;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = st.freq;
      filter.Q.value = 3.2;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(st.vol, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + st.dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      src.start(start, i * 0.21, st.dur + 0.01);
      src.stop(start + st.dur + 0.015);
    }
  }

  public playEmptyClick(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1150, t);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.025);
    gain.gain.setValueAtTime(0.09, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.035);
  }

  public playPoliceRadioChirp(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1650, t);
    osc.frequency.setValueAtTime(1250, t + 0.035);
    gain.gain.setValueAtTime(0.05, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.075);
  }

  public speakProtagonistLine(
    characterId: 'marc' | 'miggy' | 'zach',
    text: string,
    urgent = true,
    distanceMeters = 0,
    callbacks?: { onStart?: () => void; onEnd?: () => void },
  ): boolean {
    const speakerId =
      characterId === 'marc' ? -101 : characterId === 'miggy' ? -102 : -103;
    return this.speakNpcLine(
      text,
      speakerId,
      'gangster',
      distanceMeters,
      urgent,
      'male',
      characterId,
      callbacks,
    );
  }

  public speakNpcLine(
    text: string,
    speakerId: number,
    tone: 'calm' | 'panicked' | 'police' | 'angry' | 'gangster',
    distanceMeters: number,
    urgent = false,
    gender: 'male' | 'female' = 'male',
    voiceProfile?: 'marc' | 'miggy' | 'zach',
    callbacks?: { onStart?: () => void; onEnd?: () => void },
  ): boolean {
    if (this.muted) return false;
    const now = performance.now();
    if (!urgent && now - this.lastVoiceMs < 2100) return false;
    if (urgent && now - this.lastVoiceMs < 550) return false;
    this.lastVoiceMs = now;

    if (tone === 'police') {
      this.playPoliceRadioChirp();
    }

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return false;
    }
    try {
      const synth = window.speechSynthesis;
      if (
        !urgent &&
        (synth.speaking ||
          synth.pending ||
          this.pendingSpeakTimer !== null ||
          this.ttsActive)
      ) {
        return false;
      }

      if (this.pendingSpeakTimer !== null) {
        window.clearTimeout(this.pendingSpeakTimer);
        this.pendingSpeakTimer = null;
      }
      if (this.voiceSafetyTimer !== null) {
        window.clearTimeout(this.voiceSafetyTimer);
        this.voiceSafetyTimer = null;
      }

      const token = ++this.voiceToken;
      const utter = new SpeechSynthesisUtterance(text);
      const voices = this.refreshVoices();
      const englishVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
      const pool = englishVoices.length > 0 ? englishVoices : voices;

      if (pool.length > 0) {
        const femalePattern =
          /(\bfemale\b|\bwoman\b|\bgirl\b|samantha|victoria|karen|moira|tessa|fiona|veena|zira|hazel|susan|heera|aria|jenny|libby|sonia|natasha|ava|allison|serena|kate|amelie|audrey|catherine|nicole|paulina|monica|laura|emma|olivia|emily|sarah|claire|hannah|grace|eva|alice|chloe|sophia|maya|elena)/i;
        const malePattern =
          /(\bmale\b|\bman\b|\bboy\b|daniel|alex|david|mark|george|fred|arthur|oliver|ryan|thomas|james|guy|richard|sean|rishi|aaron|albert|bruce|jorge|diego|liam|noah|ethan|mason|lucas|william|benjamin|henry|carlos|marco|christopher|matthew|andrew|paul)/i;
        const deepMalePattern =
          /(daniel|david|alex|fred|george|arthur|christopher|matthew|richard|guy|bruce|mark|aaron|\bmale\b)/i;

        const femaleVoices = pool.filter((v) => femalePattern.test(v.name));
        const maleVoices = pool.filter(
          (v) => !femalePattern.test(v.name) && malePattern.test(v.name),
        );
        const deepMaleVoices = maleVoices.filter((v) => deepMalePattern.test(v.name));

        if (tone === 'gangster' || voiceProfile) {
          const gangPool =
            deepMaleVoices.length > 0
              ? deepMaleVoices
              : maleVoices.length > 0
                ? maleVoices
                : pool;
          const profileOffset =
            voiceProfile === 'marc' ? 0 : voiceProfile === 'miggy' ? 1 : 2;
          utter.voice = gangPool[profileOffset % gangPool.length];
        } else {
          const genderPool =
            gender === 'female'
              ? femaleVoices.length > 0
                ? femaleVoices
                : pool
              : maleVoices.length > 0
                ? maleVoices
                : pool;

          utter.voice = genderPool[Math.abs(speakerId) % genderPool.length];
        }
      }

      const distFactor = Math.max(0.22, Math.min(1, 1 - distanceMeters / 28));
      const baseVol =
        tone === 'gangster' || voiceProfile
          ? Math.min(1, 0.96 * Math.max(0.4, distFactor))
          : 0.72 * distFactor;
      utter.volume = Math.max(0, Math.min(1, baseVol * this.masterVolume));

      const idxMod = Math.abs(speakerId) % 4;
      let pitchBase: number;
      let rateBase = tone === 'panicked' || tone === 'angry' ? 1.14 : 1.03;

      if (tone === 'gangster' || voiceProfile) {
        if (voiceProfile === 'miggy') {
          pitchBase = 0.58; // Heavy, deep enforcer bass
          rateBase = tone === 'angry' ? 0.98 : 0.87;
        } else if (voiceProfile === 'zach') {
          pitchBase = 0.71; // Cold, clipped tactical gangster
          rateBase = tone === 'angry' ? 1.05 : 0.94;
        } else {
          // Marc: serious, ice-cold gangster shot-caller
          pitchBase = 0.65;
          rateBase = tone === 'angry' ? 1.02 : 0.90;
        }
      } else if (gender === 'female') {
        pitchBase =
          tone === 'police'
            ? 1.15
            : tone === 'panicked'
              ? 1.32
              : tone === 'angry'
                ? 1.18
                : 1.18 + idxMod * 0.05;
      } else {
        pitchBase =
          tone === 'police'
            ? 0.84
            : tone === 'panicked'
              ? 0.98
              : tone === 'angry'
                ? 0.82
                : 0.82 + idxMod * 0.04;
      }

      utter.pitch = Math.max(0.52, Math.min(1.45, pitchBase));
      utter.rate = Math.max(0.75, Math.min(1.3, rateBase));

      let started = false;
      let ended = false;
      const handleStart = () => {
        if (token !== this.voiceToken || started) return;
        started = true;
        this.ttsActive = true;
        callbacks?.onStart?.();
      };
      const handleEnd = () => {
        if (ended) return;
        ended = true;
        if (this.voiceSafetyTimer !== null) {
          window.clearTimeout(this.voiceSafetyTimer);
          this.voiceSafetyTimer = null;
        }
        if (token === this.voiceToken) {
          this.ttsActive = false;
          this.activeUtterance = null;
        }
        callbacks?.onEnd?.();
      };

      utter.onstart = handleStart;
      utter.onend = handleEnd;
      utter.onerror = handleEnd;

      // Retain strong reference so Android WebView GC doesn't drop onstart/onend callbacks
      this.activeUtterance = utter;
      this.ttsActive = true;

      // Safety timeout in case a restricted WebView fails to emit onend
      const maxVoiceMs = Math.max(4800, text.length * 115 + 2600);
      this.voiceSafetyTimer = window.setTimeout(() => {
        if (token === this.voiceToken) {
          handleEnd();
        }
      }, maxVoiceMs);

      const startSpeaking = () => {
        if (token !== this.voiceToken) return;
        try {
          if (synth.paused) synth.resume();
          synth.speak(utter);
        } catch {
          handleEnd();
        }
      };

      // Android WebView drops or stalls utterances if cancel() + speak() happen synchronously
      if (synth.speaking || synth.pending) {
        synth.cancel();
        this.pendingSpeakTimer = window.setTimeout(() => {
          this.pendingSpeakTimer = null;
          startSpeaking();
        }, 55);
      } else {
        startSpeaking();
      }
      return true;
    } catch {
      this.ttsActive = false;
      this.activeUtterance = null;
      return false;
    }
  }

  public isSpeakingVoice(): boolean {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
    try {
      return Boolean(
        this.ttsActive ||
          this.pendingSpeakTimer !== null ||
          window.speechSynthesis.speaking ||
          window.speechSynthesis.pending,
      );
    } catch {
      return this.ttsActive || this.pendingSpeakTimer !== null;
    }
  }

  public playCameraShutter(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    try {
      const t = this.ctx.currentTime;
      for (const offset of [0, 0.055]) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(offset === 0 ? 1850 : 1240, t + offset);
        osc.frequency.exponentialRampToValueAtTime(420, t + offset + 0.032);
        gain.gain.setValueAtTime(0.16, t + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.036);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t + offset);
        osc.stop(t + offset + 0.04);
      }
    } catch {
      // Ignore WebAudio error
    }
  }

  public playPhoneBeep(high = true): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(high ? 880 : 620, t);
      osc.frequency.setValueAtTime(high ? 1175 : 520, t + 0.055);
      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.14);
    } catch {
      // Ignore WebAudio error
    }
  }

  public setVehicleRadio(
    station: RadioStationId,
    inVehicle: boolean,
    playTuneFx = false,
  ): void {
    const changed =
      this.activeRadioStation !== station || this.radioInVehicle !== inVehicle;
    this.activeRadioStation = station;
    this.radioInVehicle = inVehicle;

    if (!this.initialized || !this.ctx || !this.radioGain) {
      return;
    }

    const t = this.ctx.currentTime;
    if (playTuneFx && !this.muted && inVehicle) {
      this.playRadioTuneClick(station === 'off');
    }

    if (!inVehicle || station === 'off') {
      this.stopRadioLoop();
      this.radioGain.gain.setTargetAtTime(0, t, 0.045);
      return;
    }

    this.radioGain.gain.setTargetAtTime(0.42, t, 0.08);
    if (changed || this.radioIntervalId === null) {
      this.radioStep = 0;
      this.radioNextStepTime = Math.max(t + 0.04, this.radioNextStepTime);
      this.startRadioLoop();
    }
  }

  private playRadioTuneClick(turningOff: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(turningOff ? 520 : 980, t);
      osc.frequency.exponentialRampToValueAtTime(turningOff ? 180 : 1420, t + 0.035);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.05);

      if (!turningOff && this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 2400;
        filter.Q.value = 1.4;
        const nGain = this.ctx.createGain();
        nGain.gain.setValueAtTime(0.1, t);
        nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
        src.connect(filter);
        filter.connect(nGain);
        nGain.connect(this.masterGain);
        src.start(t);
        src.stop(t + 0.095);
      }
    } catch {
      // Ignore WebAudio error
    }
  }

  private startRadioLoop(): void {
    if (typeof window === 'undefined' || !this.ctx || !this.radioFilter) return;
    if (this.radioIntervalId !== null) {
      window.clearInterval(this.radioIntervalId);
      this.radioIntervalId = null;
    }
    this.radioNextStepTime = this.ctx.currentTime + 0.04;
    this.radioIntervalId = window.setInterval(() => {
      this.scheduleRadioSteps();
    }, 35);
  }

  private stopRadioLoop(): void {
    if (typeof window !== 'undefined' && this.radioIntervalId !== null) {
      window.clearInterval(this.radioIntervalId);
      this.radioIntervalId = null;
    }
  }

  private scheduleRadioSteps(): void {
    if (
      !this.ctx ||
      !this.radioFilter ||
      !this.radioInVehicle ||
      this.activeRadioStation === 'off' ||
      this.muted ||
      this.ctx.state !== 'running'
    ) {
      return;
    }

    const spec = RADIO_STATIONS[this.activeRadioStation];
    const stepDur = 60 / Math.max(60, spec.bpm) / 4; // 16th note duration
    const horizon = this.ctx.currentTime + 0.14;
    if (this.radioNextStepTime < this.ctx.currentTime - 0.15) {
      this.radioNextStepTime = this.ctx.currentTime + 0.02;
    }

    while (this.radioNextStepTime < horizon) {
      this.triggerRadioStep(
        this.activeRadioStation,
        this.radioStep % 32,
        this.radioNextStepTime,
        stepDur,
      );
      this.radioNextStepTime += stepDur;
      this.radioStep = (this.radioStep + 1) % 64;
    }
  }

  private radioDrumKick(t: number, punch = 1, pitchStart = 128, pitchEnd = 38): void {
    if (!this.ctx || !this.radioFilter) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitchStart, t);
    osc.frequency.exponentialRampToValueAtTime(pitchEnd, t + 0.13);
    g.gain.setValueAtTime(0.42 * punch, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
    osc.connect(g);
    g.connect(this.radioFilter);
    osc.start(t);
    osc.stop(t + 0.18);
  }

  private radioDrumSnare(t: number, vol = 0.24, toneFreq = 190, dur = 0.14): void {
    if (!this.ctx || !this.radioFilter) return;
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(toneFreq, t);
    osc.frequency.exponentialRampToValueAtTime(95, t + 0.08);
    og.gain.setValueAtTime(vol * 0.7, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(og);
    og.connect(this.radioFilter);
    osc.start(t);
    osc.stop(t + 0.1);

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'highpass';
      filt.frequency.value = 1100;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(vol, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(filt);
      filt.connect(ng);
      ng.connect(this.radioFilter);
      src.start(t);
      src.stop(t + dur + 0.01);
    }
  }

  private radioHat(t: number, vol = 0.09, cutoff = 6200, dur = 0.045): void {
    if (!this.ctx || !this.radioFilter || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'highpass';
    filt.frequency.value = cutoff;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.radioFilter);
    src.start(t);
    src.stop(t + dur + 0.01);
  }

  private radioSynthTone(
    t: number,
    freq: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    cutoff = 2400,
    attack = 0.008,
  ): void {
    if (!this.ctx || !this.radioFilter || freq <= 0) return;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);

    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(cutoff, t);
    filt.frequency.exponentialRampToValueAtTime(Math.max(220, cutoff * 0.45), t + dur);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);

    osc.connect(filt);
    filt.connect(g);
    g.connect(this.radioFilter);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private triggerRadioStep(
    station: RadioStationId,
    step: number,
    t: number,
    stepDur: number,
  ): void {
    if (station === 'synthwave') {
      // 112 BPM: Cm -> Ab -> Bb -> G (8 steps per chord)
      const roots = [65.41, 51.91, 58.27, 49.0];
      const chords = [
        [261.63, 311.13, 392.0],
        [207.65, 261.63, 311.13],
        [233.08, 293.66, 349.23],
        [196.0, 246.94, 293.66],
      ];
      const barIdx = Math.floor(step / 8);
      const bassFreq = roots[barIdx] * (step % 2 === 1 ? 2 : 1);
      this.radioSynthTone(t, bassFreq, stepDur * 0.85, 'sawtooth', 0.2, 1150, 0.005);

      if (step % 8 === 0) {
        const tri = chords[barIdx];
        for (const f of tri) {
          this.radioSynthTone(t, f, stepDur * 7.6, 'sawtooth', 0.075, 1900, 0.04);
        }
      }
      const leadPattern = [523.25, 0, 622.25, 0, 783.99, 622.25, 587.33, 0];
      const lead = leadPattern[step % 8];
      if (lead > 0 && step >= 16) {
        this.radioSynthTone(t, lead, stepDur * 1.4, 'square', 0.06, 2600, 0.01);
      }
      if (step % 4 === 0) this.radioDrumKick(t, 1.0, 138, 40);
      if (step % 8 === 4) this.radioDrumSnare(t, 0.24, 195, 0.17);
      if (step % 2 === 1) this.radioHat(t, 0.07, 6800, 0.04);
      return;
    }

    if (station === 'hiphop') {
      // 92 BPM West Coast G-Funk (Gm)
      const kickSteps = [0, 3, 8, 10, 16, 19, 24, 26, 30];
      const bassNotes: Record<number, number> = {
        0: 49.0,
        8: 49.0,
        10: 58.27,
        16: 38.89,
        24: 43.65,
        28: 36.71,
      };
      if (kickSteps.includes(step)) this.radioDrumKick(t, 1.05, 118, 34);
      if (bassNotes[step]) {
        this.radioSynthTone(t, bassNotes[step], stepDur * 4.2, 'triangle', 0.3, 420, 0.01);
      }
      if (step % 8 === 4) this.radioDrumSnare(t, 0.22, 230, 0.12);
      if (step % 2 === 0 || step === 15 || step === 31) {
        this.radioHat(t, 0.075, 7600, 0.035);
      }
      // G-funk high portamento whistle
      const gFunkLead: Record<number, [number, number]> = {
        0: [783.99, 3.2],
        4: [932.33, 2.4],
        8: [1174.66, 3.5],
        12: [1046.5, 2.8],
        16: [932.33, 3.4],
        20: [783.99, 3.0],
        24: [698.46, 2.5],
        28: [783.99, 3.5],
      };
      const lead = gFunkLead[step];
      if (lead) {
        this.radioSynthTone(t, lead[0], stepDur * lead[1], 'sine', 0.11, 3200, 0.03);
      }
      return;
    }

    if (station === 'rock') {
      // 138 BPM Garage / Surf Rock (E5 - G5 - A5 - D5)
      const riffBars = [82.41, 82.41, 98.0, 110.0, 82.41, 82.41, 73.42, 98.0];
      const root = riffBars[Math.floor(step / 4)];
      if (step % 2 === 0) {
        // Crunchy guitar power chord (root + fifth)
        this.radioSynthTone(t, root, stepDur * 1.6, 'sawtooth', 0.14, 1850, 0.004);
        this.radioSynthTone(t, root * 1.5, stepDur * 1.6, 'square', 0.08, 1700, 0.004);
      }
      const surfMelody: Record<number, number> = {
        0: 329.63,
        2: 392.0,
        4: 440.0,
        6: 493.88,
        8: 440.0,
        10: 392.0,
        12: 329.63,
        16: 329.63,
        18: 392.0,
        20: 493.88,
        22: 587.33,
        24: 493.88,
        26: 440.0,
        28: 392.0,
      };
      if (surfMelody[step]) {
        this.radioSynthTone(t, surfMelody[step], stepDur * 1.7, 'triangle', 0.14, 2800, 0.006);
      }
      if ([0, 6, 8, 14, 16, 22, 24, 30].includes(step)) {
        this.radioDrumKick(t, 0.95, 132, 42);
      }
      if (step % 8 === 4) this.radioDrumSnare(t, 0.25, 185, 0.14);
      if (step % 2 === 0) this.radioHat(t, 0.08, 5200, 0.05);
      return;
    }

    if (station === 'latin') {
      // 100 BPM Tropical Reggaeton / Dembow (Am - F - C - G)
      if (step % 4 === 0) this.radioDrumKick(t, 1.05, 125, 42);
      if ([3, 6, 11, 14, 19, 22, 27, 30].includes(step)) {
        this.radioDrumSnare(t, 0.22, 260, 0.09);
      }
      if (step % 4 === 2) this.radioHat(t, 0.06, 6500, 0.035);

      const bassRoots = [110.0, 87.31, 130.81, 98.0];
      const bar = Math.floor(step / 8);
      if (step % 4 === 0 || step % 8 === 6) {
        this.radioSynthTone(t, bassRoots[bar] * 0.5, stepDur * 1.8, 'triangle', 0.24, 650, 0.008);
      }

      const marimbaSteps: Record<number, number> = {
        0: 440.0,
        3: 523.25,
        6: 659.25,
        8: 349.23,
        11: 440.0,
        14: 523.25,
        16: 523.25,
        19: 659.25,
        22: 783.99,
        24: 392.0,
        27: 493.88,
        30: 587.33,
      };
      const mFreq = marimbaSteps[step];
      if (mFreq) {
        this.radioSynthTone(t, mFreq, stepDur * 1.3, 'sine', 0.16, 3600, 0.004);
        this.radioSynthTone(t, mFreq * 2, stepDur * 0.45, 'sine', 0.05, 4200, 0.003);
      }
      return;
    }

    // 'lofi' (78 BPM Jazzhop: Fmaj7 -> Em7 -> Dm7 -> Cmaj7)
    const lofiChords = [
      [174.61, 220.0, 261.63, 329.63],
      [164.81, 196.0, 246.94, 293.66],
      [146.83, 174.61, 220.0, 261.63],
      [130.81, 164.81, 196.0, 246.94],
    ];
    const chordIdx = Math.floor(step / 8);
    if (step % 8 === 0 || step % 8 === 5) {
      const dur = step % 8 === 0 ? stepDur * 4.4 : stepDur * 2.5;
      for (const f of lofiChords[chordIdx]) {
        this.radioSynthTone(t, f, dur, 'triangle', 0.085, 1350, 0.02);
      }
    }
    if (step % 8 === 0) {
      this.radioSynthTone(t, lofiChords[chordIdx][0] * 0.5, stepDur * 6.5, 'sine', 0.22, 480, 0.015);
    }
    if ([0, 6, 8, 11, 16, 22, 24, 29].includes(step)) {
      this.radioDrumKick(t, 0.78, 96, 36);
    }
    if (step % 8 === 4) this.radioDrumSnare(t, 0.14, 175, 0.09);
    if (step % 2 === 0) this.radioHat(t, 0.045, 4200, 0.04);
  }

  public startLoadingMusic(): void {
    this.loadingMusicActive = true;
    this.unlock();
    if (!this.initialized || !this.ctx || !this.loadingMusicGain || !this.loadingMusicComp) {
      return;
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.beginLoadingMusicLoop();
  }

  private beginLoadingMusicLoop(): void {
    if (typeof window === 'undefined' || !this.ctx || !this.loadingMusicGain) return;
    if (this.loadingMusicIntervalId !== null) {
      window.clearInterval(this.loadingMusicIntervalId);
      this.loadingMusicIntervalId = null;
    }
    const t = this.ctx.currentTime;
    this.loadingMusicGain.gain.cancelScheduledValues(t);
    this.loadingMusicGain.gain.setValueAtTime(0.01, t);
    this.loadingMusicGain.gain.linearRampToValueAtTime(0.64, t + 0.08);
    this.loadingMusicStep = 0;
    this.loadingMusicNextStepTime = t + 0.03;
    this.scheduleLoadingMusicSteps();
    this.loadingMusicIntervalId = window.setInterval(() => {
      this.scheduleLoadingMusicSteps();
    }, 30);
  }

  public stopLoadingMusic(fadeMs = 850): void {
    this.loadingMusicActive = false;
    if (typeof window !== 'undefined' && this.loadingMusicIntervalId !== null) {
      window.clearInterval(this.loadingMusicIntervalId);
      this.loadingMusicIntervalId = null;
    }
    if (!this.ctx || !this.loadingMusicGain) return;
    try {
      const t = this.ctx.currentTime;
      const fadeSec = Math.max(0.06, fadeMs / 1000);
      this.loadingMusicGain.gain.cancelScheduledValues(t);
      this.loadingMusicGain.gain.setValueAtTime(Math.max(0.0001, this.loadingMusicGain.gain.value), t);
      this.loadingMusicGain.gain.exponentialRampToValueAtTime(0.0001, t + fadeSec);
    } catch {
      // Ignore WebAudio fade error
    }
  }

  private scheduleLoadingMusicSteps(): void {
    if (
      !this.ctx ||
      !this.loadingMusicComp ||
      !this.loadingMusicActive ||
      this.muted ||
      this.ctx.state !== 'running'
    ) {
      return;
    }

    const bpm = 96; // Heavy 96 BPM coastal crime-epic groove
    const stepDur = 60 / bpm / 4; // 16th note (~0.15625s; 32 steps = 5.0s)
    const horizon = this.ctx.currentTime + 0.16;
    if (this.loadingMusicNextStepTime < this.ctx.currentTime - 0.15) {
      this.loadingMusicNextStepTime = this.ctx.currentTime + 0.02;
    }

    while (this.loadingMusicNextStepTime < horizon) {
      this.triggerLoadingMusicStep(
        this.loadingMusicStep % 64,
        this.loadingMusicNextStepTime,
        stepDur,
      );
      this.loadingMusicNextStepTime += stepDur;
      this.loadingMusicStep = (this.loadingMusicStep + 1) % 64;
    }
  }

  private loadingKick(t: number, punch = 1.0): void {
    if (!this.ctx || !this.loadingMusicComp) return;
    // Sub 808 body + click attack
    const sub = this.ctx.createOscillator();
    const subG = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(148, t);
    sub.frequency.exponentialRampToValueAtTime(42, t + 0.085);
    sub.frequency.exponentialRampToValueAtTime(32, t + 0.34);
    subG.gain.setValueAtTime(0.001, t);
    subG.gain.linearRampToValueAtTime(0.62 * punch, t + 0.005);
    subG.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
    sub.connect(subG);
    subG.connect(this.loadingMusicComp);
    sub.start(t);
    sub.stop(t + 0.4);

    const click = this.ctx.createOscillator();
    const clickG = this.ctx.createGain();
    click.type = 'triangle';
    click.frequency.setValueAtTime(320, t);
    click.frequency.exponentialRampToValueAtTime(75, t + 0.03);
    clickG.gain.setValueAtTime(0.26 * punch, t);
    clickG.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
    click.connect(clickG);
    clickG.connect(this.loadingMusicComp);
    click.start(t);
    click.stop(t + 0.04);
  }

  private loadingSnareClap(t: number, accent = 1.0): void {
    if (!this.ctx || !this.loadingMusicComp) return;
    const body = this.ctx.createOscillator();
    const bodyG = this.ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(215, t);
    body.frequency.exponentialRampToValueAtTime(112, t + 0.09);
    bodyG.gain.setValueAtTime(0.28 * accent, t);
    bodyG.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    body.connect(bodyG);
    bodyG.connect(this.loadingMusicComp);
    body.start(t);
    body.stop(t + 0.12);

    if (this.noiseBuffer) {
      // Tight layered clap + crisp snare tail
      for (const [offset, hp, vol, dur] of [
        [0, 1450, 0.32 * accent, 0.17],
        [0.014, 2100, 0.2 * accent, 0.14],
      ] as const) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filt = this.ctx.createBiquadFilter();
        filt.type = 'bandpass';
        filt.frequency.value = hp;
        filt.Q.value = 0.9;
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(vol, t + offset);
        ng.gain.exponentialRampToValueAtTime(0.001, t + offset + dur);
        src.connect(filt);
        filt.connect(ng);
        ng.connect(this.loadingMusicComp);
        src.start(t + offset);
        src.stop(t + offset + dur + 0.02);
      }
    }
  }

  private loadingHat(t: number, vol = 0.09, dur = 0.045, cutoff = 7200): void {
    if (!this.ctx || !this.loadingMusicComp || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'highpass';
    filt.frequency.value = cutoff;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.loadingMusicComp);
    src.start(t);
    src.stop(t + dur + 0.015);
  }

  private loadingImpactCrash(t: number): void {
    if (!this.ctx || !this.loadingMusicComp || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(4800, t);
    filt.frequency.exponentialRampToValueAtTime(1600, t + 1.2);
    filt.Q.value = 0.65;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.25);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.loadingMusicComp);
    src.start(t);
    src.stop(t + 1.3);
  }

  private loadingReeseBass(t: number, freq: number, dur: number, vol = 0.24): void {
    if (!this.ctx || !this.loadingMusicComp || freq <= 0) return;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(640, t);
    filt.frequency.exponentialRampToValueAtTime(155, t + dur);
    filt.Q.value = 2.8;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.014);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    filt.connect(g);
    g.connect(this.loadingMusicComp);

    for (const detune of [-7, 7]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      osc.detune.setValueAtTime(detune, t);
      osc.connect(filt);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }

    // Sub reinforcement
    const sub = this.ctx.createOscillator();
    const subG = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(freq, t);
    subG.gain.setValueAtTime(0.001, t);
    subG.gain.linearRampToValueAtTime(vol * 0.9, t + 0.012);
    subG.gain.exponentialRampToValueAtTime(0.001, t + dur);
    sub.connect(subG);
    subG.connect(this.loadingMusicComp);
    sub.start(t);
    sub.stop(t + dur + 0.02);
  }

  private loadingDarkBrassChord(t: number, notes: number[], dur: number, vol = 0.085): void {
    if (!this.ctx || !this.loadingMusicComp) return;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(220, t);
    filt.frequency.exponentialRampToValueAtTime(2200, t + 0.08);
    filt.frequency.exponentialRampToValueAtTime(620, t + dur);
    filt.Q.value = 1.4;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    filt.connect(g);
    g.connect(this.loadingMusicComp);

    for (const f of notes) {
      for (const det of [-5, 5]) {
        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(f, t);
        osc.detune.setValueAtTime(det, t);
        osc.connect(filt);
        osc.start(t);
        osc.stop(t + dur + 0.03);
      }
    }
  }

  private loadingLeadHook(
    t: number,
    freq: number,
    glideFrom: number,
    dur: number,
    vol = 0.12,
  ): void {
    if (!this.ctx || !this.loadingMusicComp || freq <= 0) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(glideFrom > 0 ? glideFrom : freq, t);
    if (glideFrom > 0 && glideFrom !== freq) {
      osc.frequency.exponentialRampToValueAtTime(freq, t + 0.045);
    }

    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(glideFrom > 0 ? glideFrom * 2 : freq * 2, t);
    if (glideFrom > 0 && glideFrom !== freq) {
      sub.frequency.exponentialRampToValueAtTime(freq * 2, t + 0.045);
    }

    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(2900, t);
    filt.frequency.exponentialRampToValueAtTime(1150, t + dur);
    filt.Q.value = 2.2;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.015);
    g.gain.setValueAtTime(vol * 0.85, Math.max(t + 0.02, t + dur * 0.65));
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);

    osc.connect(filt);
    sub.connect(filt);
    filt.connect(g);
    g.connect(this.loadingMusicComp);
    osc.start(t);
    sub.start(t);
    osc.stop(t + dur + 0.025);
    sub.stop(t + dur + 0.025);
  }

  private loadingNoirPluck(t: number, freq: number, dur: number, vol = 0.08): void {
    if (!this.ctx || !this.loadingMusicComp || freq <= 0) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);

    osc.connect(g);
    g.connect(this.loadingMusicComp);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private triggerLoadingMusicStep(step: number, t: number, stepDur: number): void {
    // 4-bar 64-step dark coastal crime anthem in C minor (Cm -> Ab -> Fm -> G7)
    const bar = Math.floor(step / 16);
    const localStep = step % 16;

    // 1. Sub/Reese Bass Progression
    const bassMap: Record<number, [number, number]> = {
      0: [65.41, 4.5], // C2
      6: [65.41, 2.2],
      10: [77.78, 2.0], // Eb2
      12: [98.0, 2.5], // G2
      16: [51.91, 4.5], // Ab1
      22: [51.91, 2.2],
      26: [58.27, 2.5], // Bb1
      30: [65.41, 1.8], // C2
      32: [43.65, 4.5], // F1
      38: [43.65, 2.2],
      42: [51.91, 2.0], // Ab1
      44: [65.41, 2.5], // C2
      48: [49.0, 4.5], // G1
      54: [49.0, 2.2],
      58: [58.27, 2.0], // Bb1
      60: [61.74, 3.2], // B1 sinister pull back to Cm
    };
    const bass = bassMap[step];
    if (bass) {
      this.loadingReeseBass(t, bass[0], stepDur * bass[1], 0.25);
    }

    // 2. Dark Cinematic Brass / Synth Pad Chords
    if (localStep === 0) {
      const chords: number[][] = [
        [130.81, 155.56, 196.0, 293.66], // Cm9
        [103.83, 130.81, 155.56, 246.94], // Abmaj7
        [87.31, 130.81, 155.56, 196.0], // Fm9
        [98.0, 123.47, 146.83, 174.61], // G7
      ];
      this.loadingDarkBrassChord(t, chords[bar], stepDur * 11.5, 0.085);
      if (bar === 0 || bar === 2) {
        this.loadingImpactCrash(t);
      }
    } else if (localStep === 10 && (bar === 1 || bar === 3)) {
      const stabs = bar === 1 ? [116.54, 146.83, 174.61] : [98.0, 123.47, 155.56];
      this.loadingDarkBrassChord(t, stabs, stepDur * 3.8, 0.075);
    }

    // 3. Heavy Boom-Bap / Trap-Hybrid Percussion
    const kickSteps = [0, 3, 7, 10, 14];
    if (kickSteps.includes(localStep)) {
      const punch = localStep === 0 ? 1.08 : localStep === 10 ? 0.96 : 0.78;
      this.loadingKick(t, punch);
    }
    if (localStep === 4 || localStep === 12) {
      this.loadingSnareClap(t, 1.0);
    } else if (step === 63) {
      this.loadingSnareClap(t, 0.65);
    }

    // Crisp hi-hats + triplet roll at bar 2 & bar 4 turnarounds
    if (localStep % 2 === 0) {
      this.loadingHat(t, localStep % 4 === 0 ? 0.09 : 0.055, 0.04, 7400);
    }
    if (localStep === 14 && (bar === 1 || bar === 3)) {
      // Rapid 32nd trap hat roll into the drop
      this.loadingHat(t, 0.07, 0.03, 8600);
      this.loadingHat(t + stepDur * 0.5, 0.085, 0.03, 9000);
      this.loadingHat(t + stepDur, 0.095, 0.03, 9400);
      this.loadingHat(t + stepDur * 1.5, 0.11, 0.035, 9800);
    } else if (localStep === 6 || localStep === 10) {
      this.loadingHat(t + stepDur * 0.5, 0.05, 0.06, 6200);
    }

    // 4. Noir Pluck Arpeggio Texture (dark electric piano / guitar feel)
    const arpNotes = [
      [523.25, 622.25, 783.99, 622.25], // Cm
      [415.3, 523.25, 622.25, 523.25], // Ab
      [349.23, 415.3, 523.25, 622.25], // Fm
      [392.0, 493.88, 587.33, 493.88], // G7
    ];
    if (localStep % 2 === 0) {
      const f = arpNotes[bar][(localStep / 2) % 4];
      this.loadingNoirPluck(t, f, stepDur * 1.7, 0.065);
    }

    // 5. Iconic Gangster Synth Lead Melody (smooth portamento glides)
    const leadMap: Record<number, [number, number, number]> = {
      0: [523.25, 493.88, 3.2], // C5
      4: [622.25, 587.33, 2.4], // Eb5
      8: [783.99, 622.25, 3.6], // G5
      12: [698.46, 783.99, 2.8], // F5
      16: [622.25, 698.46, 3.4], // Eb5
      20: [587.33, 622.25, 2.5], // D5
      24: [523.25, 587.33, 3.8], // C5
      28: [493.88, 523.25, 2.8], // B4
      32: [698.46, 523.25, 3.2], // F5
      36: [622.25, 698.46, 2.4], // Eb5
      40: [523.25, 622.25, 3.6], // C5
      44: [783.99, 698.46, 2.8], // G5
      48: [739.99, 783.99, 3.4], // F#5 blue note tension
      52: [698.46, 739.99, 2.6], // F5
      56: [587.33, 622.25, 3.4], // D5
      60: [493.88, 587.33, 3.5], // B4 -> resolves into C5!
    };
    const lead = leadMap[step];
    if (lead) {
      this.loadingLeadHook(t, lead[0], lead[1], stepDur * lead[2], 0.115);
    }
  }

  public dispose(): void {
    try {
      this.stopLoadingMusic(50);
      this.stopRadioLoop();
      this.stopAllVoice();
      this.engineSubOsc?.stop();
      this.engineOsc1?.stop();
      this.engineOsc2?.stop();
      this.engineIntakeOsc?.stop();
      this.engineRumbleSource?.stop();
      this.roadSource?.stop();
      this.screechSource?.stop();
      this.sirenOsc?.stop();
      this.sirenOsc2?.stop();
      this.rainSource?.stop();
      this.heliNoiseSource?.stop();
      this.heliLfo?.stop();
      this.heliBassOsc?.stop();
      if (this.ctx && this.ctx.state !== 'closed') {
        void this.ctx.close();
      }
    } catch {
      // Ignore cleanup errors
    }
  }
}
