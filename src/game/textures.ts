import * as THREE from 'three';

export interface ProceduralTexturePack {
  roadAsphalt: THREE.CanvasTexture;
  sidewalk: THREE.CanvasTexture;
  sand: THREE.CanvasTexture;
  grass: THREE.CanvasTexture;
  dirt: THREE.CanvasTexture;
  facadeGlass: THREE.CanvasTexture;
  facadeGlassGlow: THREE.CanvasTexture;
  facadeStucco: THREE.CanvasTexture;
  facadeBrick: THREE.CanvasTexture;
  facadeIndustrial: THREE.CanvasTexture;
  rampChevron: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  lightGlow: THREE.CanvasTexture;
  waterRipple: THREE.CanvasTexture;
  floorTile: THREE.CanvasTexture;
  floorWood: THREE.CanvasTexture;
  runwayAsphalt: THREE.CanvasTexture;
  airportApron: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(
  maxAnisotropy: number,
  lowMemory = false,
): ProceduralTexturePack {
  const aniso = Math.min(lowMemory ? 2 : 4, Math.max(1, maxAnisotropy));
  const created: THREE.CanvasTexture[] = [];
  const sz = lowMemory ? 128 : 256;
  const sc = sz / 256;

  // 1. Road Asphalt with lane dashes & subtle noise
  const [roadCanvas, roadCtx] = makeCanvas(sz, sz);
  roadCtx.fillStyle = '#252932';
  roadCtx.fillRect(0, 0, sz, sz);
  const roadNoise = lowMemory ? 900 : 2800;
  for (let i = 0; i < roadNoise; i++) {
    const x = Math.random() * sz;
    const y = Math.random() * sz;
    const v = 30 + Math.floor(Math.random() * 26);
    roadCtx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    roadCtx.fillRect(x, y, 2 * sc, 2 * sc);
  }
  // Subtle shoulder lines
  roadCtx.fillStyle = '#cbd5e1';
  roadCtx.fillRect(10 * sc, 0, Math.max(2, 5 * sc), sz);
  roadCtx.fillRect(241 * sc, 0, Math.max(2, 5 * sc), sz);
  // Double amber center dashed line
  roadCtx.fillStyle = '#eab308';
  for (let y = 12 * sc; y < sz; y += 64 * sc) {
    roadCtx.fillRect(123 * sc, y, Math.max(2, 4 * sc), 34 * sc);
    roadCtx.fillRect(130 * sc, y, Math.max(2, 4 * sc), 34 * sc);
  }
  const roadAsphalt = finalizeColorTexture(roadCanvas, aniso);
  created.push(roadAsphalt);

  // 2. Concrete Sidewalk Pavers
  const [swCanvas, swCtx] = makeCanvas(sz, sz);
  swCtx.fillStyle = '#9ca3af';
  swCtx.fillRect(0, 0, sz, sz);
  const swNoise = lowMemory ? 500 : 1400;
  for (let i = 0; i < swNoise; i++) {
    const v = 138 + Math.floor(Math.random() * 34);
    swCtx.fillStyle = `rgb(${v},${v + 2},${v + 4})`;
    swCtx.fillRect(Math.random() * sz, Math.random() * sz, 2 * sc, 2 * sc);
  }
  swCtx.strokeStyle = 'rgba(55, 65, 81, 0.45)';
  swCtx.lineWidth = Math.max(1.5, 3 * sc);
  for (let i = 0; i <= sz; i += 64 * sc) {
    swCtx.beginPath();
    swCtx.moveTo(i, 0);
    swCtx.lineTo(i, sz);
    swCtx.stroke();
    swCtx.beginPath();
    swCtx.moveTo(0, i);
    swCtx.lineTo(sz, i);
    swCtx.stroke();
  }
  const sidewalk = finalizeColorTexture(swCanvas, aniso, 2, 2);
  created.push(sidewalk);

  // 3. Coastal Sand
  const [sandCanvas, sandCtx] = makeCanvas(sz, sz);
  sandCtx.fillStyle = '#e5cf9b';
  sandCtx.fillRect(0, 0, sz, sz);
  const groundNoise = lowMemory ? 1100 : 3200;
  for (let i = 0; i < groundNoise; i++) {
    const r = 212 + Math.floor(Math.random() * 32);
    const g = 188 + Math.floor(Math.random() * 30);
    const b = 136 + Math.floor(Math.random() * 28);
    sandCtx.fillStyle = `rgb(${r},${g},${b})`;
    sandCtx.fillRect(Math.random() * sz, Math.random() * sz, 2 * sc, 2 * sc);
  }
  const sand = finalizeColorTexture(sandCanvas, aniso, 16, 16);
  created.push(sand);

  // 4. Tropical Grass
  const [grassCanvas, grassCtx] = makeCanvas(sz, sz);
  grassCtx.fillStyle = '#3d6e44';
  grassCtx.fillRect(0, 0, sz, sz);
  for (let i = 0; i < groundNoise; i++) {
    const r = 46 + Math.floor(Math.random() * 36);
    const g = 96 + Math.floor(Math.random() * 44);
    const b = 52 + Math.floor(Math.random() * 30);
    grassCtx.fillStyle = `rgb(${r},${g},${b})`;
    grassCtx.fillRect(Math.random() * sz, Math.random() * sz, 2 * sc, 3 * sc);
  }
  const grass = finalizeColorTexture(grassCanvas, aniso, 14, 14);
  created.push(grass);

  // 4B. Packed Dirt & Loose Gravel
  const [dirtCanvas, dirtCtx] = makeCanvas(sz, sz);
  dirtCtx.fillStyle = '#7c5c3e';
  dirtCtx.fillRect(0, 0, sz, sz);
  for (let i = 0; i < groundNoise; i++) {
    const r = 92 + Math.floor(Math.random() * 48);
    const g = 66 + Math.floor(Math.random() * 36);
    const b = 42 + Math.floor(Math.random() * 26);
    dirtCtx.fillStyle = `rgb(${r},${g},${b})`;
    const pSz = (Math.random() > 0.88 ? 3 : 2) * sc;
    dirtCtx.fillRect(Math.random() * sz, Math.random() * sz, pSz, pSz);
  }
  const dirt = finalizeColorTexture(dirtCanvas, aniso, 8, 8);
  created.push(dirt);

  // 5. Glass Skyscraper Facade + Night Window Emissive Map
  const gW = sz;
  const gH = sz * 2;
  const [glassCanvas, glassCtx] = makeCanvas(gW, gH);
  const [glassGlowCanvas, glassGlowCtx] = makeCanvas(gW, gH);
  glassCtx.fillStyle = '#162436';
  glassCtx.fillRect(0, 0, gW, gH);
  glassGlowCtx.fillStyle = '#000000';
  glassGlowCtx.fillRect(0, 0, gW, gH);
  for (let row = 0; row < 16; row++) {
    for (let col = 0; col < 8; col++) {
      const lit = Math.random();
      if (lit > 0.62) {
        const warm = lit > 0.78;
        glassCtx.fillStyle = warm ? '#fef08a' : '#bae6fd';
        glassGlowCtx.fillStyle = warm ? '#fde047' : '#7dd3fc';
        glassGlowCtx.fillRect((col * 32 + 4) * sc, (row * 32 + 5) * sc, 24 * sc, 22 * sc);
      } else if (lit > 0.3) {
        glassCtx.fillStyle = '#3b6d96';
      } else {
        glassCtx.fillStyle = '#1f3a52';
      }
      glassCtx.fillRect((col * 32 + 4) * sc, (row * 32 + 5) * sc, 24 * sc, 22 * sc);
    }
    // Horizontal mullion spandrel
    glassCtx.fillStyle = '#0f172a';
    glassCtx.fillRect(0, row * 32 * sc, gW, Math.max(2, 4 * sc));
  }
  const facadeGlass = finalizeColorTexture(glassCanvas, aniso);
  const facadeGlassGlow = finalizeColorTexture(glassGlowCanvas, aniso);
  created.push(facadeGlass, facadeGlassGlow);

  // 6. Pastel Coastal Stucco Facade
  const [stuccoCanvas, stuccoCtx] = makeCanvas(sz, sz);
  stuccoCtx.fillStyle = '#e7ddd0';
  stuccoCtx.fillRect(0, 0, sz, sz);
  const stuccoNoise = lowMemory ? 400 : 1000;
  for (let i = 0; i < stuccoNoise; i++) {
    const v = 215 + Math.floor(Math.random() * 25);
    stuccoCtx.fillStyle = `rgba(${v},${v - 8},${v - 18},0.4)`;
    stuccoCtx.fillRect(Math.random() * sz, Math.random() * sz, 2 * sc, 2 * sc);
  }
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      stuccoCtx.fillStyle = '#334155';
      stuccoCtx.fillRect((col * 64 + 14) * sc, (row * 64 + 14) * sc, 36 * sc, 36 * sc);
      stuccoCtx.fillStyle = Math.random() > 0.65 ? '#fde68a' : '#475569';
      stuccoCtx.fillRect((col * 64 + 18) * sc, (row * 64 + 18) * sc, 28 * sc, 28 * sc);
      stuccoCtx.fillStyle = '#cbd5e1';
      stuccoCtx.fillRect((col * 64 + 11) * sc, (row * 64 + 50) * sc, 42 * sc, Math.max(2, 4 * sc));
    }
  }
  const facadeStucco = finalizeColorTexture(stuccoCanvas, aniso);
  created.push(facadeStucco);

  // 7. Midtown Brick Facade
  const [brickCanvas, brickCtx] = makeCanvas(sz, sz);
  brickCtx.fillStyle = '#7c3f34';
  brickCtx.fillRect(0, 0, sz, sz);
  for (let y = 0; y < sz; y += 16 * sc) {
    const offset = Math.round(y / (16 * sc)) % 2 === 0 ? 0 : 16 * sc;
    for (let x = -16 * sc; x < sz; x += 32 * sc) {
      const shade = Math.floor(Math.random() * 26) - 13;
      brickCtx.fillStyle = `rgb(${128 + shade},${64 + Math.floor(shade / 2)},${52 + Math.floor(shade / 2)})`;
      brickCtx.fillRect(x + offset + 1, y + 1, Math.max(4, 30 * sc - 1), Math.max(3, 14 * sc - 1));
    }
  }
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      brickCtx.fillStyle = '#1e293b';
      brickCtx.fillRect((col * 64 + 16) * sc, (row * 64 + 12) * sc, 32 * sc, 38 * sc);
      brickCtx.fillStyle = Math.random() > 0.6 ? '#fef3c7' : '#334155';
      brickCtx.fillRect((col * 64 + 20) * sc, (row * 64 + 16) * sc, 24 * sc, 30 * sc);
    }
  }
  const facadeBrick = finalizeColorTexture(brickCanvas, aniso);
  created.push(facadeBrick);

  // 8. Industrial Corrugated Metal Facade
  const [indCanvas, indCtx] = makeCanvas(sz, sz);
  indCtx.fillStyle = '#475569';
  indCtx.fillRect(0, 0, sz, sz);
  const stepX = Math.max(4, 8 * sc);
  for (let x = 0; x < sz; x += stepX) {
    indCtx.fillStyle = Math.round(x / stepX) % 2 === 0 ? '#334155' : '#64748b';
    indCtx.fillRect(x, 0, Math.max(2, stepX * 0.5), sz);
  }
  indCtx.fillStyle = '#1e293b';
  indCtx.fillRect(24 * sc, 32 * sc, 208 * sc, 42 * sc);
  indCtx.fillStyle = '#94a3b8';
  for (let x = 36 * sc; x < 220 * sc; x += 48 * sc) {
    indCtx.fillRect(x, 40 * sc, 34 * sc, 26 * sc);
  }
  const facadeIndustrial = finalizeColorTexture(indCanvas, aniso);
  created.push(facadeIndustrial);

  // 9. Stunt Ramp Hazard Chevrons
  const [rampCanvas, rampCtx] = makeCanvas(sz, sz);
  rampCtx.fillStyle = '#f59e0b';
  rampCtx.fillRect(0, 0, sz, sz);
  rampCtx.fillStyle = '#111827';
  for (let i = -sz; i < sz * 2; i += 48 * sc) {
    rampCtx.beginPath();
    rampCtx.moveTo(i, 0);
    rampCtx.lineTo(i + 24 * sc, 0);
    rampCtx.lineTo(i + 24 * sc + sz, sz);
    rampCtx.lineTo(i + sz, sz);
    rampCtx.closePath();
    rampCtx.fill();
  }
  const rampChevron = finalizeColorTexture(rampCanvas, aniso, 1, 2);
  created.push(rampChevron);

  // 10. Soft Radial Contact Shadow
  const radSz = lowMemory ? 64 : 128;
  const rMid = radSz * 0.5;
  const [shCanvas, shCtx] = makeCanvas(radSz, radSz);
  const grad = shCtx.createRadialGradient(rMid, rMid, 3, rMid, rMid, rMid - 2);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.58)');
  grad.addColorStop(0.6, 'rgba(0, 0, 0, 0.25)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  shCtx.fillStyle = grad;
  shCtx.fillRect(0, 0, radSz, radSz);
  const contactShadow = finalizeColorTexture(shCanvas, 1);
  contactShadow.wrapS = THREE.ClampToEdgeWrapping;
  contactShadow.wrapT = THREE.ClampToEdgeWrapping;
  created.push(contactShadow);

  // 10b. Soft Radial Additive Light Glow (for night streetlamps & vehicle headlights)
  const [lgCanvas, lgCtx] = makeCanvas(radSz, radSz);
  const lgGrad = lgCtx.createRadialGradient(rMid, rMid, 2, rMid, rMid, rMid - 1);
  lgGrad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
  lgGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.36)');
  lgGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  lgCtx.fillStyle = lgGrad;
  lgCtx.fillRect(0, 0, radSz, radSz);
  const lightGlow = finalizeColorTexture(lgCanvas, 1);
  lightGlow.wrapS = THREE.ClampToEdgeWrapping;
  lightGlow.wrapT = THREE.ClampToEdgeWrapping;
  created.push(lightGlow);

  // 11. Water Ripple Albedo Pattern
  const [watCanvas, watCtx] = makeCanvas(sz, sz);
  watCtx.fillStyle = '#0e7490';
  watCtx.fillRect(0, 0, sz, sz);
  const ripCount = lowMemory ? 95 : 180;
  for (let i = 0; i < ripCount; i++) {
    const x = Math.random() * sz;
    const y = Math.random() * sz;
    const w = (18 + Math.random() * 36) * sc;
    watCtx.fillStyle =
      Math.random() > 0.5 ? 'rgba(103, 232, 249, 0.16)' : 'rgba(8, 51, 68, 0.22)';
    watCtx.beginPath();
    watCtx.ellipse(x, y, w, (4 + Math.random() * 5) * sc, 0.2, 0, Math.PI * 2);
    watCtx.fill();
  }
  const waterRipple = finalizeColorTexture(watCanvas, aniso, 18, 18);
  created.push(waterRipple);

  // 12. Interior Checkered Tile Floor
  const [tileCanvas, tileCtx] = makeCanvas(sz, sz);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const dark = (row + col) % 2 === 0;
      tileCtx.fillStyle = dark ? '#1e293b' : '#e2e8f0';
      tileCtx.fillRect(col * 64 * sc, row * 64 * sc, 64 * sc, 64 * sc);
      tileCtx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
      tileCtx.lineWidth = Math.max(1, 2 * sc);
      tileCtx.strokeRect(col * 64 * sc, row * 64 * sc, 64 * sc, 64 * sc);
    }
  }
  const floorTile = finalizeColorTexture(tileCanvas, aniso, 5, 5);
  created.push(floorTile);

  // 13. Interior Warm Hardwood Floor
  const [woodCanvas, woodCtx] = makeCanvas(sz, sz);
  woodCtx.fillStyle = '#7c4a2d';
  woodCtx.fillRect(0, 0, sz, sz);
  for (let row = 0; row < 8; row++) {
    const shade = (row % 3) * 8 - 8;
    woodCtx.fillStyle = `rgb(${124 + shade},${74 + Math.floor(shade * 0.6)},${45 + Math.floor(shade * 0.4)})`;
    woodCtx.fillRect(0, (row * 32 + 1) * sc, sz, 30 * sc);
    const seam = ((row % 2) * 128 + 64) * sc;
    woodCtx.fillStyle = '#4a2916';
    woodCtx.fillRect(seam, row * 32 * sc, Math.max(1, 2 * sc), 32 * sc);
  }
  const floorWood = finalizeColorTexture(woodCanvas, aniso, 4, 4);
  created.push(floorWood);

  // 14. Airport Runway Asphalt (dark grooved tarmac + crisp white centerline & edges)
  const [rwCanvas, rwCtx] = makeCanvas(sz, sz);
  rwCtx.fillStyle = '#1b1f27';
  rwCtx.fillRect(0, 0, sz, sz);
  for (let i = 0; i < roadNoise; i++) {
    const v = 22 + Math.floor(Math.random() * 24);
    rwCtx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    rwCtx.fillRect(Math.random() * sz, Math.random() * sz, 2 * sc, 2 * sc);
  }
  rwCtx.fillStyle = 'rgba(10, 12, 16, 0.34)';
  rwCtx.fillRect(92 * sc, 0, 24 * sc, sz);
  rwCtx.fillRect(140 * sc, 0, 24 * sc, sz);
  rwCtx.fillStyle = '#f8fafc';
  rwCtx.fillRect(8 * sc, 0, Math.max(2, 8 * sc), sz);
  rwCtx.fillRect(240 * sc, 0, Math.max(2, 8 * sc), sz);
  for (let y = 16 * sc; y < sz; y += 84 * sc) {
    rwCtx.fillRect(122 * sc, y, Math.max(3, 12 * sc), 48 * sc);
  }
  const runwayAsphalt = finalizeColorTexture(rwCanvas, aniso, 1, 14);
  created.push(runwayAsphalt);

  // 15. Airport Concrete Apron Slabs
  const [apCanvas, apCtx] = makeCanvas(sz, sz);
  apCtx.fillStyle = '#6b7280';
  apCtx.fillRect(0, 0, sz, sz);
  for (let i = 0; i < swNoise; i++) {
    const v = 96 + Math.floor(Math.random() * 28);
    apCtx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    apCtx.fillRect(Math.random() * sz, Math.random() * sz, 2 * sc, 2 * sc);
  }
  apCtx.strokeStyle = 'rgba(30, 41, 59, 0.42)';
  apCtx.lineWidth = Math.max(1, 2 * sc);
  for (let i = 0; i <= sz; i += 64 * sc) {
    apCtx.beginPath();
    apCtx.moveTo(i, 0);
    apCtx.lineTo(i, sz);
    apCtx.stroke();
    apCtx.beginPath();
    apCtx.moveTo(0, i);
    apCtx.lineTo(sz, i);
    apCtx.stroke();
  }
  const airportApron = finalizeColorTexture(apCanvas, aniso, 18, 12);
  created.push(airportApron);

  return {
    roadAsphalt,
    sidewalk,
    sand,
    grass,
    dirt,
    facadeGlass,
    facadeGlassGlow,
    facadeStucco,
    facadeBrick,
    facadeIndustrial,
    rampChevron,
    contactShadow,
    lightGlow,
    waterRipple,
    floorTile,
    floorWood,
    runwayAsphalt,
    airportApron,
    dispose: () => {
      for (const tex of created) tex.dispose();
    },
  };
}
