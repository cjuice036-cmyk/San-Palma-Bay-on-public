import * as THREE from 'three';
import { ResolvedQualityTier, WeatherType } from './types';

interface SkyKeyframe {
  hour: number;
  sky: THREE.Color;
  sun: THREE.Color;
  sunIntensity: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  rimColor: THREE.Color;
  rimIntensity: number;
  water: THREE.Color;
  exposure: number;
}

const KEYFRAMES: SkyKeyframe[] = [
  {
    hour: 0,
    sky: new THREE.Color(0x091124),
    sun: new THREE.Color(0x93c5fd),
    sunIntensity: 0.34,
    hemiSky: new THREE.Color(0x1e3a5f),
    hemiGround: new THREE.Color(0x0f172a),
    hemiIntensity: 0.44,
    rimColor: new THREE.Color(0x38bdf8),
    rimIntensity: 0.22,
    water: new THREE.Color(0x06243e),
    exposure: 1.15,
  },
  {
    hour: 5.2,
    sky: new THREE.Color(0x362f52),
    sun: new THREE.Color(0xfb923c),
    sunIntensity: 0.48,
    hemiSky: new THREE.Color(0x7c6f9f),
    hemiGround: new THREE.Color(0x27232c),
    hemiIntensity: 0.54,
    rimColor: new THREE.Color(0xfdba74),
    rimIntensity: 0.32,
    water: new THREE.Color(0x0a3958),
    exposure: 1.12,
  },
  {
    hour: 7.2,
    sky: new THREE.Color(0x9fd0eb),
    sun: new THREE.Color(0xffe4b5),
    sunIntensity: 1.48,
    hemiSky: new THREE.Color(0xbae6fd),
    hemiGround: new THREE.Color(0x57534e),
    hemiIntensity: 0.68,
    rimColor: new THREE.Color(0x93c5fd),
    rimIntensity: 0.42,
    water: new THREE.Color(0x0284c7),
    exposure: 1.08,
  },
  {
    hour: 12.5,
    sky: new THREE.Color(0x8bc8f0),
    sun: new THREE.Color(0xfff5dc),
    sunIntensity: 1.92,
    hemiSky: new THREE.Color(0xbae6fd),
    hemiGround: new THREE.Color(0x57534e),
    hemiIntensity: 0.74,
    rimColor: new THREE.Color(0x93c5fd),
    rimIntensity: 0.46,
    water: new THREE.Color(0x0ea5e9),
    exposure: 1.08,
  },
  {
    hour: 17.5,
    sky: new THREE.Color(0xf2b580),
    sun: new THREE.Color(0xffad5c),
    sunIntensity: 1.42,
    hemiSky: new THREE.Color(0xfde68a),
    hemiGround: new THREE.Color(0x44403c),
    hemiIntensity: 0.64,
    rimColor: new THREE.Color(0xfb923c),
    rimIntensity: 0.44,
    water: new THREE.Color(0x0c749e),
    exposure: 1.08,
  },
  {
    hour: 19.3,
    sky: new THREE.Color(0x4a3158),
    sun: new THREE.Color(0xf97316),
    sunIntensity: 0.56,
    hemiSky: new THREE.Color(0x9d6b99),
    hemiGround: new THREE.Color(0x1f2937),
    hemiIntensity: 0.48,
    rimColor: new THREE.Color(0xf59e0b),
    rimIntensity: 0.3,
    water: new THREE.Color(0x083454),
    exposure: 1.12,
  },
  {
    hour: 21.0,
    sky: new THREE.Color(0x0b152b),
    sun: new THREE.Color(0x93c5fd),
    sunIntensity: 0.35,
    hemiSky: new THREE.Color(0x1e3a5f),
    hemiGround: new THREE.Color(0x0f172a),
    hemiIntensity: 0.44,
    rimColor: new THREE.Color(0x38bdf8),
    rimIntensity: 0.22,
    water: new THREE.Color(0x06243e),
    exposure: 1.15,
  },
  {
    hour: 24.0,
    sky: new THREE.Color(0x091124),
    sun: new THREE.Color(0x93c5fd),
    sunIntensity: 0.34,
    hemiSky: new THREE.Color(0x1e3a5f),
    hemiGround: new THREE.Color(0x0f172a),
    hemiIntensity: 0.44,
    rimColor: new THREE.Color(0x38bdf8),
    rimIntensity: 0.22,
    water: new THREE.Color(0x06243e),
    exposure: 1.15,
  },
];

const WEATHER_LABELS: Record<WeatherType, string> = {
  clear: 'Clear Skies',
  overcast: 'Overcast',
  foggy: 'Coastal Fog',
  rain: 'Rain',
  storm: 'Thunderstorm',
};

const WEATHER_ORDER: WeatherType[] = [
  'clear',
  'overcast',
  'foggy',
  'rain',
  'storm',
];

const OVERCAST_SKY_COLOR = new THREE.Color(0x64748b);
const NIGHT_STORM_SKY_COLOR = new THREE.Color(0x0b1220);
const FOG_DAY_COLOR = new THREE.Color(0xcbd5e1);
const FOG_NIGHT_COLOR = new THREE.Color(0x1e293b);
const LIGHTNING_COLOR = new THREE.Color(0xe0f2fe);
const STORM_WATER_COLOR = new THREE.Color(0x1e3a4c);
const CLOUD_DAY_COLOR = new THREE.Color(0xf8fafc);
const CLOUD_SUNSET_COLOR = new THREE.Color(0xfdba74);
const CLOUD_STORM_COLOR = new THREE.Color(0x475569);
const CLOUD_NIGHT_COLOR = new THREE.Color(0x1e293b);

export interface AtmosphereOutput {
  timeOfDay: number;
  timeString: string;
  timePhase: string;
  isNight: boolean;
  nightFactor: number;
  weather: WeatherType;
  weatherLabel: string;
  rainIntensity: number;
  wetness: number;
  roadGripMultiplier: number;
  vehicleLightFactor: number;
  waterColor: THREE.Color;
  sunDir: THREE.Vector3;
}

export class AtmosphereSystem {
  public readonly skyGroup = new THREE.Group();
  public readonly rainLines: THREE.LineSegments;

  public timeOfDay = 10.25; // 10:15 AM start
  public timeRateHoursPerSec = 1 / 10.5; // ~4.2 min full 24h cycle
  public weather: WeatherType = 'clear';

  private cloudCover = 0.22;
  private rainIntensity = 0;
  private fogDensityFactor = 1.0;
  private windStrength = 0.25;
  private wetness = 0;

  private weatherChangeTimer = 38;
  private thunderCooldown = 5.5;
  private flashIntensity = 0;
  private pendingThunderDelay = -1;
  private pendingThunderStrength = 0.8;

  private sunMesh: THREE.Mesh;
  private sunHaloMat: THREE.SpriteMaterial;
  private sunHalo: THREE.Sprite;
  private moonMesh: THREE.Mesh;
  private starMat: THREE.PointsMaterial;
  private stars: THREE.Points;
  private cloudMesh: THREE.InstancedMesh;
  private cloudMat: THREE.MeshBasicMaterial;
  private cloudSeeds: { angle: number; radius: number; y: number; sx: number; sy: number; speed: number }[] = [];

  private rainCount = 900;
  private activeRainLimit = 900;
  private activeCloudCount = 34;
  private rainPositions: Float32Array;
  private rainDropSeeds: Float32Array;
  private rainMat: THREE.LineBasicMaterial;

  private disposables: { dispose: () => void }[] = [];

  // Reusable scratch objects (zero per-frame allocations)
  private _skyColor = new THREE.Color();
  private _sunColor = new THREE.Color();
  private _hemiSky = new THREE.Color();
  private _hemiGround = new THREE.Color();
  private _rimColor = new THREE.Color();
  private _waterColor = new THREE.Color();
  private _cloudColor = new THREE.Color();
  private _sunDir = new THREE.Vector3();
  private _moonDir = new THREE.Vector3();
  private _dummy = new THREE.Object3D();

  constructor(lightGlowTex: THREE.Texture) {
    // 1. Celestial Sky Group (Sun, Moon, Star Dome, Drifting Clouds)
    const sunGeo = new THREE.SphereGeometry(14, 16, 12);
    const sunMat = new THREE.MeshBasicMaterial({
      color: 0xfff7d6,
      fog: false,
    });
    this.sunMesh = new THREE.Mesh(sunGeo, sunMat);
    this.disposables.push(sunGeo, sunMat);

    this.sunHaloMat = new THREE.SpriteMaterial({
      map: lightGlowTex,
      color: 0xfde68a,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
    this.sunHalo = new THREE.Sprite(this.sunHaloMat);
    this.sunHalo.scale.set(92, 92, 1);
    this.sunMesh.add(this.sunHalo);
    this.disposables.push(this.sunHaloMat);

    const moonGeo = new THREE.SphereGeometry(9, 14, 12);
    const moonMat = new THREE.MeshBasicMaterial({
      color: 0xe2e8f0,
      fog: false,
    });
    this.moonMesh = new THREE.Mesh(moonGeo, moonMat);
    this.disposables.push(moonGeo, moonMat);

    // Starfield dome
    const starCount = 420;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(0.12 + Math.random() * 0.88); // upper hemisphere
      const r = 470;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.starMat = new THREE.PointsMaterial({
      color: 0xf8fafc,
      size: 2.4,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false,
    });
    this.stars = new THREE.Points(starGeo, this.starMat);
    this.disposables.push(starGeo, this.starMat);

    // Drifting sky clouds (InstancedMesh)
    const cloudCount = 34;
    const cloudGeo = new THREE.DodecahedronGeometry(16, 1);
    this.cloudMat = new THREE.MeshBasicMaterial({
      color: 0xf8fafc,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      fog: true,
    });
    this.cloudMesh = new THREE.InstancedMesh(cloudGeo, this.cloudMat, cloudCount);
    this.cloudMesh.frustumCulled = false;
    this.disposables.push(cloudGeo, this.cloudMat);

    for (let i = 0; i < cloudCount; i++) {
      this.cloudSeeds.push({
        angle: (i / cloudCount) * Math.PI * 2 + Math.random() * 0.25,
        radius: 170 + (i % 5) * 48,
        y: 132 + (i % 4) * 14,
        sx: 1.8 + (i % 3) * 0.75,
        sy: 0.45 + (i % 2) * 0.16,
        speed: 0.008 + (i % 4) * 0.003,
      });
    }

    this.skyGroup.add(this.stars, this.sunMesh, this.moonMesh, this.cloudMesh);

    // 2. 3D Rain Streak Volume (LineSegments updated in-place)
    this.rainPositions = new Float32Array(this.rainCount * 6);
    this.rainDropSeeds = new Float32Array(this.rainCount * 4);
    for (let i = 0; i < this.rainCount; i++) {
      this.rainDropSeeds[i * 4] = (Math.random() - 0.5) * 56;     // x offset
      this.rainDropSeeds[i * 4 + 1] = Math.random() * 26;         // y height
      this.rainDropSeeds[i * 4 + 2] = (Math.random() - 0.5) * 56; // z offset
      this.rainDropSeeds[i * 4 + 3] = 22 + Math.random() * 12;    // fall speed
    }

    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(this.rainPositions, 3),
    );
    this.rainMat = new THREE.LineBasicMaterial({
      color: 0xcbd5e1,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(rainGeo, this.rainMat);
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;
    this.disposables.push(rainGeo, this.rainMat);
  }

  public setQualityTier(tier: ResolvedQualityTier): void {
    this.activeCloudCount = tier === 'low' ? 16 : tier === 'medium' ? 24 : 34;
    this.activeRainLimit = tier === 'low' ? 260 : tier === 'medium' ? 520 : 900;
    this.cloudMesh.count = this.activeCloudCount;
  }

  public cycleTimePreset(): { label: string; timeString: string } {
    // Snap forward to next iconic GTA time-of-day milestone
    const presets: [number, string][] = [
      [6.1, 'Dawn'],
      [11.5, 'Midday'],
      [17.6, 'Golden Sunset'],
      [22.5, 'Midnight'],
    ];
    let chosen = presets[0];
    for (let i = 0; i < presets.length; i++) {
      if (this.timeOfDay < presets[i][0] - 0.35) {
        chosen = presets[i];
        break;
      }
    }
    this.timeOfDay = chosen[0];
    return { label: chosen[1], timeString: this.formatTimeString(this.timeOfDay) };
  }

  public cycleWeather(): { weather: WeatherType; label: string } {
    const idx = WEATHER_ORDER.indexOf(this.weather);
    const next = WEATHER_ORDER[(idx + 1) % WEATHER_ORDER.length];
    this.weather = next;
    this.weatherChangeTimer = 65; // hold chosen weather a while before auto-shifting
    if (next === 'storm') {
      this.thunderCooldown = 1.2;
    }
    return { weather: next, label: WEATHER_LABELS[next] };
  }

  public setTimeAndWeather(timeOfDay: number, weather: WeatherType): void {
    this.timeOfDay = ((timeOfDay % 24) + 24) % 24;
    this.weather = WEATHER_ORDER.includes(weather) ? weather : 'clear';
    this.weatherChangeTimer = 55;
    if (this.weather === 'rain' || this.weather === 'storm') {
      this.rainIntensity = this.weather === 'storm' ? 0.95 : 0.65;
      this.wetness = 0.7;
    } else {
      this.rainIntensity = 0;
      this.wetness = 0;
    }
  }

  private pickNextDynamicWeather(): void {
    const roll = Math.random();
    if (this.weather === 'clear') {
      this.weather = roll < 0.55 ? 'overcast' : roll < 0.8 ? 'foggy' : 'rain';
    } else if (this.weather === 'overcast') {
      this.weather = roll < 0.38 ? 'clear' : roll < 0.78 ? 'rain' : 'storm';
    } else if (this.weather === 'foggy') {
      this.weather = roll < 0.55 ? 'clear' : 'overcast';
    } else if (this.weather === 'rain') {
      this.weather = roll < 0.42 ? 'storm' : roll < 0.75 ? 'overcast' : 'clear';
    } else {
      this.weather = roll < 0.65 ? 'rain' : 'overcast';
    }
    this.weatherChangeTimer = 42 + Math.random() * 34;
  }

  private formatTimeString(hour: number): string {
    const h24 = ((hour % 24) + 24) % 24;
    const hInt = Math.floor(h24);
    const mins = Math.floor((h24 - hInt) * 60);
    const suffix = hInt >= 12 ? 'PM' : 'AM';
    const h12 = hInt % 12 === 0 ? 12 : hInt % 12;
    return `${h12}:${mins.toString().padStart(2, '0')} ${suffix}`;
  }

  private getTimePhase(hour: number): string {
    if (hour >= 5 && hour < 7.5) return 'Dawn';
    if (hour >= 7.5 && hour < 12) return 'Morning';
    if (hour >= 12 && hour < 17) return 'Afternoon';
    if (hour >= 17 && hour < 19.2) return 'Sunset';
    if (hour >= 19.2 && hour < 21) return 'Dusk';
    return 'Night';
  }

  public update(
    dt: number,
    elapsed: number,
    focusPos: THREE.Vector3,
    inInterior: boolean,
    scene: THREE.Scene,
    renderer: THREE.WebGLRenderer,
    sunLight: THREE.DirectionalLight,
    hemiLight: THREE.HemisphereLight,
    rimLight: THREE.DirectionalLight,
    onWeatherShift?: (label: string) => void,
    onThunder?: (strength: number) => void,
  ): AtmosphereOutput {
    // 1. Advance Time of Day
    this.timeOfDay = (this.timeOfDay + dt * this.timeRateHoursPerSec) % 24;

    // 2. Dynamic Weather Transitions
    this.weatherChangeTimer -= dt;
    if (this.weatherChangeTimer <= 0) {
      this.pickNextDynamicWeather();
      onWeatherShift?.(`Weather changing to ${WEATHER_LABELS[this.weather]}`);
    }

    const targetCloud =
      this.weather === 'clear'
        ? 0.22
        : this.weather === 'foggy'
          ? 0.65
          : this.weather === 'overcast'
            ? 0.85
            : this.weather === 'rain'
              ? 0.94
              : 1.0;
    const targetRain =
      this.weather === 'rain' ? 0.72 : this.weather === 'storm' ? 1.0 : 0;
    const targetFog =
      this.weather === 'clear'
        ? 1.0
        : this.weather === 'overcast'
          ? 1.65
          : this.weather === 'rain'
            ? 2.35
            : this.weather === 'storm'
              ? 3.1
              : 4.7;
    const targetWind =
      this.weather === 'clear'
        ? 0.25
        : this.weather === 'foggy'
          ? 0.15
          : this.weather === 'overcast'
            ? 0.45
            : this.weather === 'rain'
              ? 0.7
              : 1.0;

    this.cloudCover = THREE.MathUtils.damp(this.cloudCover, targetCloud, 0.45, dt);
    this.rainIntensity = THREE.MathUtils.damp(this.rainIntensity, targetRain, 0.55, dt);
    this.fogDensityFactor = THREE.MathUtils.damp(this.fogDensityFactor, targetFog, 0.45, dt);
    this.windStrength = THREE.MathUtils.damp(this.windStrength, targetWind, 0.55, dt);

    if (this.rainIntensity > 0.1) {
      this.wetness = Math.min(1, this.wetness + dt * 0.16 * this.rainIntensity);
    } else {
      this.wetness = Math.max(0, this.wetness - dt * 0.045);
    }

    // 3. Lightning & Thunder during Storms
    if (this.flashIntensity > 0) {
      this.flashIntensity = Math.max(0, this.flashIntensity - dt * 3.8);
    }
    if (this.pendingThunderDelay >= 0) {
      this.pendingThunderDelay -= dt;
      if (this.pendingThunderDelay < 0) {
        onThunder?.(this.pendingThunderStrength);
      }
    }
    if (this.weather === 'storm') {
      this.thunderCooldown -= dt;
      if (this.thunderCooldown <= 0) {
        this.thunderCooldown = 4.5 + Math.random() * 6.5;
        this.flashIntensity = 0.9 + Math.random() * 0.35;
        this.pendingThunderDelay = 0.25 + Math.random() * 0.65;
        this.pendingThunderStrength = 0.65 + Math.random() * 0.35;
      }
    }

    // 4. Interpolate Sky / Sun / Hemisphere / Water Keyframes
    let k0 = KEYFRAMES[0];
    let k1 = KEYFRAMES[1];
    for (let i = 0; i < KEYFRAMES.length - 1; i++) {
      if (this.timeOfDay >= KEYFRAMES[i].hour && this.timeOfDay <= KEYFRAMES[i + 1].hour) {
        k0 = KEYFRAMES[i];
        k1 = KEYFRAMES[i + 1];
        break;
      }
    }
    const span = Math.max(0.001, k1.hour - k0.hour);
    const alpha = THREE.MathUtils.smoothstep(
      (this.timeOfDay - k0.hour) / span,
      0,
      1,
    );

    this._skyColor.copy(k0.sky).lerp(k1.sky, alpha);
    this._sunColor.copy(k0.sun).lerp(k1.sun, alpha);
    this._hemiSky.copy(k0.hemiSky).lerp(k1.hemiSky, alpha);
    this._hemiGround.copy(k0.hemiGround).lerp(k1.hemiGround, alpha);
    this._rimColor.copy(k0.rimColor).lerp(k1.rimColor, alpha);
    this._waterColor.copy(k0.water).lerp(k1.water, alpha);

    let sunInt = THREE.MathUtils.lerp(k0.sunIntensity, k1.sunIntensity, alpha);
    let hemiInt = THREE.MathUtils.lerp(k0.hemiIntensity, k1.hemiIntensity, alpha);
    const rimInt = THREE.MathUtils.lerp(k0.rimIntensity, k1.rimIntensity, alpha);
    const exposure = THREE.MathUtils.lerp(k0.exposure, k1.exposure, alpha);

    // Compute Sun & Moon orbital directions
    const sunAngle = ((this.timeOfDay - 6) / 24) * Math.PI * 2;
    const sunY = Math.sin(sunAngle);
    const sunX = Math.cos(sunAngle);
    this._sunDir.set(sunX * 0.92, sunY, 0.34).normalize();
    this._moonDir.copy(this._sunDir).negate();

    // Night factor (0 = full day, 1 = full night)
    const nightFactor = THREE.MathUtils.smoothstep(-sunY, -0.08, 0.25);

    // Apply Weather Mood (cloud overcast darkening + coastal fog haze + storm lightning)
    const weatherDim = Math.max(0, (this.cloudCover - 0.25) / 0.75);
    if (this.weather === 'foggy') {
      const fogMix = (1 - nightFactor) * 0.65;
      this._skyColor.lerp(FOG_DAY_COLOR, fogMix);
      this._skyColor.lerp(FOG_NIGHT_COLOR, nightFactor * 0.55);
    } else {
      this._skyColor.lerp(OVERCAST_SKY_COLOR, weatherDim * (1 - nightFactor) * 0.68);
      this._skyColor.lerp(NIGHT_STORM_SKY_COLOR, weatherDim * nightFactor * 0.65);
    }
    this._waterColor.lerp(STORM_WATER_COLOR, weatherDim * 0.52);

    sunInt *= 1 - weatherDim * 0.55;
    hemiInt *= 1 - weatherDim * 0.22;

    if (this.flashIntensity > 0.01) {
      const f = Math.min(1, this.flashIntensity);
      this._skyColor.lerp(LIGHTNING_COLOR, f * 0.65);
      this._hemiSky.lerp(LIGHTNING_COLOR, f * 0.75);
      sunInt += f * 1.9;
      hemiInt += f * 0.95;
    }

    // Apply to Scene Sky, Fog, Lights & Exposure
    if (scene.background instanceof THREE.Color) {
      scene.background.copy(this._skyColor);
    }
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.copy(this._skyColor);
      const baseDensity = 0.0022 * this.fogDensityFactor;
      scene.fog.density = inInterior ? Math.min(baseDensity, 0.0022) : baseDensity;
    }

    const activeDir = sunY > -0.05 ? this._sunDir : this._moonDir;
    const clampedY = Math.max(0.24, activeDir.y);
    sunLight.position.set(
      focusPos.x + activeDir.x * 95,
      clampedY * 115,
      focusPos.z + activeDir.z * 95,
    );
    sunLight.color.copy(this._sunColor);
    sunLight.intensity = sunInt;

    hemiLight.color.copy(this._hemiSky);
    hemiLight.groundColor.copy(this._hemiGround);
    hemiLight.intensity = hemiInt;

    rimLight.color.copy(this._rimColor);
    rimLight.intensity = rimInt;

    renderer.toneMappingExposure = exposure - weatherDim * 0.08 + this.flashIntensity * 0.2;

    // 5. Update Celestial Sky Dome (Sun, Moon, Stars, Drifting Clouds)
    this.skyGroup.position.set(focusPos.x, 0, focusPos.z);

    this.sunMesh.position.copy(this._sunDir).multiplyScalar(440);
    this.sunMesh.visible = this._sunDir.y > -0.08 && this.cloudCover < 0.85;
    const sunHaloFade = THREE.MathUtils.clamp((this._sunDir.y + 0.05) * 4, 0, 1) * (1 - weatherDim);
    this.sunHaloMat.opacity = 0.7 * sunHaloFade;

    this.moonMesh.position.copy(this._moonDir).multiplyScalar(430);
    this.moonMesh.visible = this._moonDir.y > -0.04 && this.cloudCover < 0.82;

    this.starMat.opacity = nightFactor * (1 - weatherDim * 0.92) * 0.9;
    this.stars.visible = this.starMat.opacity > 0.03;

    // Update Drifting Clouds
    const sunsetWarmth = THREE.MathUtils.clamp(1 - Math.abs(sunY) * 3.8, 0, 1);
    this._cloudColor
      .copy(CLOUD_DAY_COLOR)
      .lerp(CLOUD_SUNSET_COLOR, sunsetWarmth * 0.8)
      .lerp(CLOUD_STORM_COLOR, weatherDim * 0.85)
      .lerp(CLOUD_NIGHT_COLOR, nightFactor * 0.88);
    this.cloudMat.color.copy(this._cloudColor);
    this.cloudMat.opacity = THREE.MathUtils.lerp(0.28, 0.78, this.cloudCover);

    const cloudScaleBoost = 0.85 + this.cloudCover * 0.75;
    for (let i = 0; i < this.activeCloudCount; i++) {
      const c = this.cloudSeeds[i];
      const ang = c.angle + elapsed * c.speed * (0.6 + this.windStrength * 1.8);
      this._dummy.position.set(
        Math.cos(ang) * c.radius,
        c.y,
        Math.sin(ang) * c.radius,
      );
      this._dummy.rotation.set(0, -ang, 0);
      this._dummy.scale.set(
        c.sx * cloudScaleBoost,
        c.sy,
        c.sx * 0.72 * cloudScaleBoost,
      );
      this._dummy.updateMatrix();
      this.cloudMesh.setMatrixAt(i, this._dummy.matrix);
    }
    this.cloudMesh.instanceMatrix.needsUpdate = true;

    // 6. Update 3D Rain Streaks around Camera Focus (disabled inside building interiors)
    const showRain = this.rainIntensity > 0.03 && !inInterior;
    this.rainLines.visible = showRain;
    if (showRain) {
      this.rainMat.opacity = 0.22 + this.rainIntensity * 0.42;
      const activeStreaks = Math.floor(this.activeRainLimit * (0.25 + this.rainIntensity * 0.75));
      const windX = this.windStrength * 4.5;
      const windZ = this.windStrength * 2.0;

      for (let i = 0; i < activeStreaks; i++) {
        const idx6 = i * 6;
        const sIdx = i * 4;
        let rx = this.rainDropSeeds[sIdx];
        let ry = this.rainDropSeeds[sIdx + 1];
        let rz = this.rainDropSeeds[sIdx + 2];
        const fallSpd = this.rainDropSeeds[sIdx + 3] * (0.85 + this.rainIntensity * 0.4);

        rx += windX * dt;
        ry -= fallSpd * dt;
        rz += windZ * dt;

        if (ry < 0) ry += 26;
        if (rx > 28) rx -= 56;
        else if (rx < -28) rx += 56;
        if (rz > 28) rz -= 56;
        else if (rz < -28) rz += 56;

        this.rainDropSeeds[sIdx] = rx;
        this.rainDropSeeds[sIdx + 1] = ry;
        this.rainDropSeeds[sIdx + 2] = rz;

        const wx = focusPos.x + rx;
        const wy = Math.max(0, focusPos.y - 1) + ry;
        const wz = focusPos.z + rz;
        const streakLen = 0.65 + this.rainIntensity * 0.55;

        this.rainPositions[idx6] = wx;
        this.rainPositions[idx6 + 1] = wy;
        this.rainPositions[idx6 + 2] = wz;
        this.rainPositions[idx6 + 3] = wx - windX * 0.035;
        this.rainPositions[idx6 + 4] = wy + streakLen;
        this.rainPositions[idx6 + 5] = wz - windZ * 0.035;
      }
      this.rainLines.geometry.setDrawRange(0, activeStreaks * 2);
      const posAttr = this.rainLines.geometry.attributes.position as THREE.BufferAttribute;
      posAttr.needsUpdate = true;
    }

    const vehicleLightFactor = Math.max(
      nightFactor,
      this.rainIntensity * 0.85,
      this.weather === 'foggy' ? 0.72 : 0,
    );

    return {
      timeOfDay: this.timeOfDay,
      timeString: this.formatTimeString(this.timeOfDay),
      timePhase: this.getTimePhase(this.timeOfDay),
      isNight: nightFactor > 0.45,
      nightFactor,
      weather: this.weather,
      weatherLabel: WEATHER_LABELS[this.weather],
      rainIntensity: this.rainIntensity,
      wetness: this.wetness,
      roadGripMultiplier: 1 - this.wetness * 0.22,
      vehicleLightFactor,
      waterColor: this._waterColor,
      sunDir: this._sunDir,
    };
  }

  public dispose(): void {
    for (const d of this.disposables) d.dispose();
  }
}
