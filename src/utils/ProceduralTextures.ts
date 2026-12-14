import * as THREE from 'three';
import { fbm2D } from '../core/SeededRandom';
import { F1TeamId, GRID_TEAMS } from '../core/CircuitPhysics';

export interface PBRSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap?: THREE.CanvasTexture;
}

export interface TeamPalette {
  id: F1TeamId;
  number: string;
  teamName: string;
  subBrand: string;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  stripeHex: string;
  helmetHex: string;
  helmetAccentHex: string;
  tCamHex: string;
  caliperHex: string;
  metalness: number;
  roughness: number;
}

export const TEAM_PALETTES: Record<F1TeamId, TeamPalette> = {
  scuderia: {
    id: 'scuderia',
    number: '16',
    teamName: 'SCUDERIA',
    subBrand: 'MONTE CARLO  •  HP',
    primaryHex: '#a40c14',
    secondaryHex: '#101319',
    accentHex: '#e6b822',
    stripeHex: '#edf1f7',
    helmetHex: '#b21018',
    helmetAccentHex: '#f0f4f8',
    tCamHex: '#151820',
    caliperHex: '#dca81c',
    metalness: 0.16,
    roughness: 0.34
  },
  veloce: {
    id: 'veloce',
    number: '1',
    teamName: 'VELOCE',
    subBrand: 'ORACLE  •  RACING',
    primaryHex: '#111a34',
    secondaryHex: '#b8101c',
    accentHex: '#f0bd18',
    stripeHex: '#d81a24',
    helmetHex: '#eef2f8',
    helmetAccentHex: '#d81c24',
    tCamHex: '#151820',
    caliperHex: '#d82026',
    metalness: 0.24,
    roughness: 0.38
  },
  papaya: {
    id: 'papaya',
    number: '4',
    teamName: 'PAPAYA',
    subBrand: 'AERO  •  TECH',
    primaryHex: '#df5c0c',
    secondaryHex: '#0e1116',
    accentHex: '#18a8e8',
    stripeHex: '#f4f7fb',
    helmetHex: '#d6f016',
    helmetAccentHex: '#12161e',
    tCamHex: '#e6ff1c',
    caliperHex: '#df5c0c',
    metalness: 0.18,
    roughness: 0.34
  },
  silver: {
    id: 'silver',
    number: '44',
    teamName: 'APEX GP',
    subBrand: 'PETRONAS  •  EQ',
    primaryHex: '#181e28',
    secondaryHex: '#929eac',
    accentHex: '#00ccb6',
    stripeHex: '#c6d0dc',
    helmetHex: '#e0ec18',
    helmetAccentHex: '#141820',
    tCamHex: '#e6ff1c',
    caliperHex: '#00ccb6',
    metalness: 0.56,
    roughness: 0.30
  },
  emerald: {
    id: 'emerald',
    number: '14',
    teamName: 'BRITANNIA',
    subBrand: 'ARAMCO  •  GT',
    primaryHex: '#0b4a3e',
    secondaryHex: '#0e1316',
    accentHex: '#b8e818',
    stripeHex: '#d8f028',
    helmetHex: '#1684d8',
    helmetAccentHex: '#f0c818',
    tCamHex: '#151820',
    caliperHex: '#b8e818',
    metalness: 0.42,
    roughness: 0.30
  },
  alpine: {
    id: 'alpine',
    number: '10',
    teamName: 'RIVIERA',
    subBrand: 'BWT  •  SPORT',
    primaryHex: '#104498',
    secondaryHex: '#0f131b',
    accentHex: '#e03c92',
    stripeHex: '#e8eef6',
    helmetHex: '#1850b0',
    helmetAccentHex: '#e83c96',
    tCamHex: '#e6ff1c',
    caliperHex: '#e03c92',
    metalness: 0.38,
    roughness: 0.32
  }
};

export interface TeamLiveryTextures {
  palette: TeamPalette;
  monocoqueMap: THREE.CanvasTexture; // 1024x1024 Top-centered nose, cockpit & engine-cover livery
  sidepodMap: THREE.CanvasTexture;   // 1024x512 Cleanly-aligned horizontal sidepod sponsor graphics
  rearWingMap: THREE.CanvasTexture;  // 1024x512 Right-side-up rear DRS flap sponsor branding
  wheelCoverMap: THREE.CanvasTexture;// 512x512 18" BBS spun-carbon aero wheel cover with team accent
}

export interface MonacoTextures {
  carbonFiber: PBRSet;
  bodyNormal: THREE.CanvasTexture;     // Shared 1024px panel-seam + raindrop micro-beading normal map
  bodyRoughness: THREE.CanvasTexture;  // Shared 1024px satin-matte F1 bodywork roughness map
  teams: Record<F1TeamId, TeamLiveryTextures>;
  wetTireTread: PBRSet;
  wetTireSidewall: PBRSet;
  wheelCoverNormal: THREE.CanvasTexture;
  brakeRotor: PBRSet;
  asphaltNormal: THREE.CanvasTexture;
  monacoFacade: PBRSet;
  modernTowerFacade: PBRSet;
  yachtCabinFacade: PBRSet;
  grandstandCrowd: THREE.CanvasTexture;
  catchFenceAlpha: THREE.CanvasTexture;
  kerbMap: THREE.CanvasTexture;
}

function finalizeTex(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repX = 1,
  repY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repX, repY);
  tex.anisotropy = anisotropy;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function heightToNormal(height: Float32Array, size: number, strength: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);

  const sample = (x: number, y: number) => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return height[wy * size + wx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sample(x - 1, y - 1);
      const t  = sample(x,     y - 1);
      const tr = sample(x + 1, y - 1);
      const l  = sample(x - 1, y);
      const r  = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b  = sample(x,     y + 1);
      const br = sample(x + 1, y + 1);

      const dX = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const dY = (bl + 2 * b + br) - (tl + 2 * t + tr);
      let nx = -dX * strength;
      let ny = -dY * strength;
      let nz = 1.0;
      const inv = 1.0 / Math.hypot(nx, ny, nz);
      nx *= inv;
      ny *= inv;
      nz *= inv;

      const idx = (y * size + x) * 4;
      img.data[idx]     = Math.round((nx * 0.5 + 0.5) * 255);
      img.data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      img.data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/** 1024px 45-degree 3K woven satin-matte motorsport carbon fiber */
function buildCarbonFiber(size: number, anisotropy: number): PBRSet {
  const cMap = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  cMap.width = cRough.width = size;
  cMap.height = cRough.height = size;
  const ctxM = cMap.getContext('2d')!;
  const ctxR = cRough.getContext('2d')!;
  const imgM = ctxM.createImageData(size, size);
  const imgR = ctxR.createImageData(size, size);
  const hField = new Float32Array(size * size);

  const cell = 8;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const cx = Math.floor(x / cell);
      const cy = Math.floor(y / cell);
      const fx = (x % cell) / cell;
      const fy = (y % cell) / cell;
      const twill = ((cx + cy) % 4) < 2;
      const strand = twill ? Math.sin(fx * Math.PI) : Math.sin(fy * Math.PI);
      const shade = 14 + strand * (twill ? 18 : 11);
      const idx = (y * size + x) * 4;
      imgM.data[idx]     = shade;
      imgM.data[idx + 1] = shade + 1;
      imgM.data[idx + 2] = shade + 3;
      imgM.data[idx + 3] = 255;

      hField[y * size + x] = 0.35 + strand * 0.55;
      const rb = Math.round((0.38 + (1 - strand) * 0.20) * 255);
      imgR.data[idx] = imgR.data[idx + 1] = imgR.data[idx + 2] = rb;
      imgR.data[idx + 3] = 255;
    }
  }
  ctxM.putImageData(imgM, 0, 0);
  ctxR.putImageData(imgR, 0, 0);
  return {
    map: finalizeTex(cMap, true, anisotropy, 6, 6),
    normalMap: finalizeTex(heightToNormal(hField, size, 1.9), false, anisotropy, 6, 6),
    roughnessMap: finalizeTex(cRough, false, anisotropy, 6, 6)
  };
}

/** Shared 1024px F1 Bodywork Panel-Seam + Micro-Raindrop Beading Normal & Satin-Matte Roughness Maps */
function buildSharedBodySurface(size: number, anisotropy: number): {
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const cRough = document.createElement('canvas');
  cRough.width = cRough.height = size;
  const ctxR = cRough.getContext('2d')!;
  const imgR = ctxR.createImageData(size, size);
  const hField = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const seam = (x % (size / 8)) < 2 || (y % (size / 8)) < 2;
      const n = fbm2D(u * 64, v * 64, 3, 2026);
      const drop = n > 0.78 ? (n - 0.78) * 1.9 : 0.0;
      let h = 0.5 + drop;
      if (seam) h -= 0.36;
      hField[y * size + x] = Math.max(0, Math.min(1, h));

      // Modern satin-matte F1 paint (0.32..0.44) with slick glossy water droplets (0.12)
      const rough = seam ? 0.65 : (0.34 - drop * 0.22 + (1 - n) * 0.08);
      const rb = Math.round(Math.max(0.10, Math.min(0.85, rough)) * 255);
      const idx = (y * size + x) * 4;
      imgR.data[idx] = imgR.data[idx + 1] = imgR.data[idx + 2] = rb;
      imgR.data[idx + 3] = 255;
    }
  }
  ctxR.putImageData(imgR, 0, 0);
  return {
    normal: finalizeTex(heightToNormal(hField, size, 1.5), false, anisotropy),
    roughness: finalizeTex(cRough, false, anisotropy)
  };
}

/**
 * 1024x1024 Top-Centered Monocoque, Nose Cone & Engine Cover Livery Map!
 * UV Convention from buildF1Loft:
 *   u = 0.50 -> TOP CENTERLINE of nose/airbox/engine cover!
 *   u = 0.25 -> RIGHT FLANK (-X), u = 0.75 -> LEFT FLANK (+X), u = 0/1 -> BOTTOM!
 *   v = 0.00 -> REAR TAIL (-Z), v = 1.00 -> FRONT NOSE TIP (+Z)!
 *   (Canvas Y = (1 - v) * size because Three.js CanvasTexture flipY = true!)
 */
function buildMonocoqueLivery(pal: TeamPalette, anisotropy: number): THREE.CanvasTexture {
  const s = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const ctx = c.getContext('2d')!;

  // Primary satin-matte team base paint
  ctx.fillStyle = pal.primaryHex;
  ctx.fillRect(0, 0, s, s);

  // Exposed raw carbon lower belly & flank undercut (u < 0.16 and u > 0.84)
  ctx.fillStyle = '#0d1016';
  ctx.fillRect(0, 0, s * 0.16, s);
  ctx.fillRect(s * 0.84, 0, s * 0.16, s);

  // Team-specific iconic 2025 F1 graphic blocks (Red Bull yellow nose tip, Silver nose fade, Papaya carbon nose, etc.)
  if (pal.id === 'veloce') {
    // Classic Red Bull solar-gold nose cone tip + crimson airbox slash!
    ctx.fillStyle = pal.accentHex;
    ctx.fillRect(s * 0.34, 0, s * 0.32, s * 0.11);
    ctx.fillStyle = pal.secondaryHex;
    ctx.fillRect(s * 0.30, s * 0.50, s * 0.40, s * 0.24);
  } else if (pal.id === 'silver') {
    // Mercedes brushed silver nose fading cleanly into stealth obsidian engine cover!
    const grad = ctx.createLinearGradient(0, 0, 0, s * 0.48);
    grad.addColorStop(0, '#aeb8c6');
    grad.addColorStop(0.55, '#7e8896');
    grad.addColorStop(1, '#181e28');
    ctx.fillStyle = grad;
    ctx.fillRect(s * 0.20, 0, s * 0.60, s * 0.48);
  } else if (pal.id === 'papaya') {
    // McLaren exposed carbon upper nose deck accent & cockpit shoulders
    ctx.fillStyle = '#11141c';
    ctx.fillRect(s * 0.16, s * 0.48, s * 0.16, s * 0.52);
    ctx.fillRect(s * 0.68, s * 0.48, s * 0.16, s * 0.52);
  } else if (pal.id === 'scuderia') {
    // Ferrari SF-25 sleek white + yellow aerodynamic racing stripes & crisp Italian tricolore pin-stripe!
    ctx.fillStyle = '#0c7c3c';
    ctx.fillRect(s * 0.486, s * 0.015, s * 0.009, s * 0.055);
    ctx.fillStyle = '#eef2f7';
    ctx.fillRect(s * 0.495, s * 0.015, s * 0.010, s * 0.055);
    ctx.fillStyle = '#c4121a';
    ctx.fillRect(s * 0.505, s * 0.015, s * 0.009, s * 0.055);
    ctx.fillStyle = '#e8ecf2';
    ctx.fillRect(s * 0.43, s * 0.148, s * 0.14, s * 0.010);
    ctx.fillStyle = '#e6b822';
    ctx.fillRect(s * 0.43, s * 0.160, s * 0.14, s * 0.009);
  }

  // Twin sleek longitudinal racing pinstripes hugging the nose & cockpit edges!
  for (const px of [s * 0.375, s * 0.618]) {
    ctx.fillStyle = pal.stripeHex;
    ctx.fillRect(px, s * 0.05, 6, s * 0.88);
    ctx.fillStyle = pal.accentHex;
    ctx.fillRect(px + (px < s * 0.5 ? -5 : 6), s * 0.05, 4, s * 0.88);
  }

  // CRISP NOSE TOP RACING NUMBER & SPONSOR MARK (scale(1, -1) so it reads 100% RIGHT-SIDE-UP & LEFT-TO-RIGHT from front hero view!)
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Sleek Scuderia / Team Shield Emblem cleanly spaced above racing number
  ctx.fillStyle = pal.accentHex;
  ctx.beginPath();
  ctx.moveTo(s * 0.50, s * 0.088);
  ctx.lineTo(s * 0.518, s * 0.112);
  ctx.lineTo(s * 0.50, s * 0.136);
  ctx.lineTo(s * 0.482, s * 0.112);
  ctx.closePath();
  ctx.fill();

  ctx.save();
  ctx.translate(s * 0.50, s * 0.225);
  ctx.scale(1, -1);
  ctx.fillStyle = pal.id === 'silver' ? '#10141c' : '#f4f7fb';
  ctx.font = '900 italic 76px "Arial Black", Impact, sans-serif';
  ctx.fillText(pal.number, 0, 0);
  ctx.restore();

  ctx.save();
  ctx.translate(s * 0.50, s * 0.315);
  ctx.scale(1, -1);
  ctx.fillStyle = pal.id === 'silver' ? '#111620' : '#f0f4f8';
  ctx.font = '900 29px "Arial Black", sans-serif';
  ctx.fillText(pal.teamName, 0, 0);
  ctx.restore();

  // Engine-cover flanks: crisp large driver number + partner mark (avoids repeating the giant sidepod wordmark twice!)
  for (const flankU of [0.27, 0.73]) {
    ctx.save();
    ctx.translate(s * flankU, s * 0.67);
    ctx.rotate(flankU < 0.5 ? -Math.PI * 0.5 : Math.PI * 0.5);
    ctx.scale(1, -1);
    ctx.fillStyle = '#eef2f7';
    ctx.font = '900 italic 66px "Arial Black", Impact, sans-serif';
    ctx.fillText(pal.number, -66, 4);
    ctx.fillStyle = pal.accentHex;
    ctx.font = '700 22px "Helvetica Neue", Arial, sans-serif';
    ctx.fillText(pal.subBrand, 48, 4);
    ctx.restore();
  }

  // Authentic FIA 'E' Fire Extinguisher & 'N' Neutral Safety Markings just ahead of cockpit
  for (const sx of [s * 0.43, s * 0.57]) {
    ctx.fillStyle = '#eef2f7';
    ctx.beginPath();
    ctx.arc(sx, s * 0.38, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c8141c';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#c8141c';
    ctx.font = '900 13px sans-serif';
    ctx.fillText('E', sx, s * 0.381);
  }

  // Crisp carbon bodywork shutlines & tiny titanium Dzus quarter-turn fasteners
  ctx.strokeStyle = 'rgba(6, 8, 12, 0.52)';
  ctx.lineWidth = 2;
  for (const sy of [0.16, 0.36, 0.54, 0.74]) {
    ctx.beginPath();
    ctx.moveTo(0, s * sy);
    ctx.lineTo(s, s * sy);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(195, 205, 220, 0.42)';
  for (let y = 80; y < s - 60; y += 64) {
    ctx.fillRect(s * 0.365, y, 3, 3);
    ctx.fillRect(s * 0.635, y, 3, 3);
  }

  return finalizeTex(c, true, anisotropy);
}

/**
 * 1024x512 Sidepod Flank Livery Map (Cleanly readable horizontal sponsor typography & carbon undercut!)
 * UV: u = 0..1 rear-to-front along Z, v = 0..1 bottom-to-top around outer sidepod flank!
 */
function buildSidepodLivery(pal: TeamPalette, anisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = pal.primaryHex;
  ctx.fillRect(0, 0, w, h);

  // Exposed raw carbon lower undercut belt + baked realistic concave ambient occlusion gradient!
  const aoGrad = ctx.createLinearGradient(0, h * 0.42, 0, h * 0.76);
  aoGrad.addColorStop(0.0, 'rgba(0, 0, 0, 0.0)');
  aoGrad.addColorStop(0.65, 'rgba(0, 0, 0, 0.28)');
  aoGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0.62)');
  ctx.fillStyle = aoGrad;
  ctx.fillRect(0, h * 0.42, w, h * 0.34);

  ctx.fillStyle = '#0d1016';
  ctx.fillRect(0, h * 0.72, w, h * 0.28);

  // Crisp motorsport speed stripes & rear coke-bottle accent collar
  ctx.fillStyle = pal.stripeHex;
  ctx.fillRect(0, h * 0.68, w, h * 0.024);
  ctx.fillStyle = pal.accentHex;
  ctx.fillRect(0, h * 0.706, w, h * 0.016);

  if (pal.id === 'veloce') {
    ctx.fillStyle = pal.secondaryHex;
    ctx.fillRect(w * 0.08, h * 0.14, w * 0.22, h * 0.52);
  } else if (pal.id === 'papaya') {
    ctx.fillStyle = '#0f1218';
    ctx.fillRect(0, 0, w * 0.26, h * 0.68);
  }

  // Bold horizontal F1 sidepod sponsor typography (crisp, never stretched!)
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f2f5fa';
  ctx.font = '900 96px "Arial Black", Impact, sans-serif';
  ctx.fillText(pal.teamName, w * 0.52, h * 0.36);

  ctx.fillStyle = pal.accentHex;
  ctx.font = '700 34px "Helvetica Neue", Arial, sans-serif';
  ctx.fillText(pal.subBrand, w * 0.52, h * 0.56);

  // Subtle dark cooling louver slot graphics along upper shoulder + bodywork panel seam lines
  ctx.fillStyle = 'rgba(8, 10, 14, 0.78)';
  for (let i = 0; i < 10; i++) {
    ctx.fillRect(w * 0.24 + i * 38, h * 0.06, 16, h * 0.09);
  }
  ctx.strokeStyle = 'rgba(6, 8, 12, 0.55)';
  ctx.lineWidth = 3;
  ctx.strokeRect(w * 0.18, 2, w * 0.64, h - 4);

  return finalizeTex(c, true, anisotropy);
}

/** 1024x512 Branded DRS Rear Wing Graphic (Flipped 180 deg so it reads right-side-up from trailing chase camera!) */
function buildRearWingLivery(pal: TeamPalette, anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#101319';
  ctx.fillRect(0, 0, 1024, 512);
  ctx.fillStyle = pal.primaryHex;
  ctx.fillRect(0, 58, 1024, 396);
  ctx.fillStyle = pal.accentHex;
  ctx.fillRect(0, 48, 1024, 14);
  ctx.fillRect(0, 450, 1024, 14);

  ctx.save();
  ctx.translate(1024, 512);
  ctx.rotate(Math.PI);
  ctx.fillStyle = '#f2f6fb';
  ctx.font = '900 132px "Arial Black", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(pal.teamName, 512, 224);

  ctx.fillStyle = pal.accentHex;
  ctx.font = '700 44px "Helvetica Neue", Arial, sans-serif';
  ctx.fillText(`${pal.subBrand}  •  ${pal.number}`, 512, 344);
  ctx.restore();

  return finalizeTex(c, true, anisotropy);
}

/** 512px Authentic 2025 FIA Spec 18" BBS Spun-Carbon Aero Wheel Cover Map & Normal! */
function buildWheelCoverTextures(
  pal: TeamPalette,
  anisotropy: number
): THREE.CanvasTexture {
  const s = 512;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const ctx = c.getContext('2d')!;
  const cx = s * 0.5;
  const cy = s * 0.5;

  // Deep satin matte-carbon spun disc
  const rg = ctx.createRadialGradient(cx, cy, s * 0.08, cx, cy, s * 0.5);
  rg.addColorStop(0.0, '#10131a');
  rg.addColorStop(0.55, '#191e28');
  rg.addColorStop(0.88, '#131720');
  rg.addColorStop(1.0, '#222834');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, s, s);

  // Subtle concentric CNC spun-carbon machining rings
  for (let r = s * 0.16; r < s * 0.46; r += 10) {
    ctx.strokeStyle = 'rgba(255,255,255,0.035)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 10 Sculpted radial aero cooling fins + dark brake-heat ventilation slots
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.fillStyle = '#07090d';
    ctx.fillRect(s * 0.24, -7, s * 0.17, 14);
    ctx.fillStyle = 'rgba(160, 175, 198, 0.12)';
    ctx.fillRect(s * 0.23, -11, s * 0.18, 3);
    ctx.restore();
  }

  // Authentic team wheel-cover livery accent arc (like McLaren / Ferrari / Aston 18" wheel covers!)
  ctx.strokeStyle = pal.accentHex;
  ctx.lineWidth = 9;
  for (const sa of [0.3, Math.PI + 0.3]) {
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.445, sa, sa + Math.PI * 0.42);
    ctx.stroke();
  }

  return finalizeTex(c, true, anisotropy);
}

function buildWheelCoverNormal(anisotropy: number): THREE.CanvasTexture {
  const s = 512;
  const h = new Float32Array(s * s);
  const cx = s * 0.5;
  const cy = s * 0.5;
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const r = Math.hypot(dx, dy) / (s * 0.5);
      const ang = Math.atan2(dy, dx);
      const fin = Math.sin(ang * 10.0) * 0.25 * (r > 0.35 && r < 0.85 ? 1 : 0);
      const dish = 0.5 + 0.35 * Math.cos(r * Math.PI) + fin;
      h[y * s + x] = Math.max(0, Math.min(1, dish));
    }
  }
  return finalizeTex(heightToNormal(h, s, 2.2), false, anisotropy);
}

/** 1024px Velvety Matte-Wet Pirelli Cinturato Full-Wet F1 Rain Tire Tread */
function buildWetTireTread(size: number, anisotropy: number): PBRSet {
  const cMap = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  cMap.width = cRough.width = size;
  cMap.height = cRough.height = size;
  const ctxM = cMap.getContext('2d')!;
  const ctxR = cRough.getContext('2d')!;
  const imgM = ctxM.createImageData(size, size);
  const imgR = ctxR.createImageData(size, size);
  const hField = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const centerDist = Math.abs(v - 0.5) * 2.0;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // Fine realistic Pirelli Full-Wet circumferential drainage channels + tight V-chevron sipes
      const circGroove =
        Math.abs(v - 0.5) < 0.015 ||
        Math.abs(v - 0.31) < 0.013 ||
        Math.abs(v - 0.69) < 0.013;
      const vPhase = ((u * 44.0 - centerDist * 1.85) % 1.0 + 1.0) % 1.0;
      const chevronGroove = (vPhase < 0.12 && centerDist > 0.07 && centerDist < 0.93);
      const isGroove = circGroove || chevronGroove;
      const micro = fbm2D(u * 52, v * 52, 3, 916);
      const rubber = isGroove ? 10 : 19 + micro * 9;

      const idx = (y * size + x) * 4;
      imgM.data[idx]     = rubber;
      imgM.data[idx + 1] = rubber;
      imgM.data[idx + 2] = rubber + 2;
      imgM.data[idx + 3] = 255;

      hField[y * size + x] = isGroove ? 0.10 : 0.85 + (micro - 0.5) * 0.12;
      // Velvety matte vulcanized rubber blocks (0.80..0.92) contrasting with wet glossy channels (0.40)
      const rb = Math.round((isGroove ? 0.40 : 0.80 + micro * 0.12) * 255);
      imgR.data[idx] = imgR.data[idx + 1] = imgR.data[idx + 2] = rb;
      imgR.data[idx + 3] = 255;
    }
  }
  ctxM.putImageData(imgM, 0, 0);
  ctxR.putImageData(imgR, 0, 0);
  return {
    map: finalizeTex(cMap, true, anisotropy),
    normalMap: finalizeTex(heightToNormal(hField, size, 2.3), false, anisotropy),
    roughnessMap: finalizeTex(cRough, false, anisotropy)
  };
}

/** 1024px Velvety Matte Rubber Sidewall with Slim Authentic Pirelli Cinturato Full-Wet Blue Arc */
function buildWetTireSidewall(size: number, anisotropy: number): PBRSet {
  const cMap = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  cMap.width = cRough.width = size;
  cMap.height = cRough.height = size;
  const ctxM = cMap.getContext('2d')!;
  const ctxR = cRough.getContext('2d')!;

  ctxM.fillStyle = '#131519';
  ctxM.fillRect(0, 0, size, size);
  ctxR.fillStyle = '#dadada'; // ~0.85 matte rubber
  ctxR.fillRect(0, 0, size, size);

  const cx = size * 0.5;
  const cy = size * 0.5;

  ctxM.strokeStyle = '#1484dc';
  ctxM.lineWidth = size * 0.020;
  for (const startA of [0.24, Math.PI + 0.24]) {
    ctxM.beginPath();
    ctxM.arc(cx, cy, size * 0.415, startA, startA + Math.PI * 0.58);
    ctxM.stroke();
  }

  ctxM.save();
  ctxM.translate(cx, cy);
  ctxM.fillStyle = '#c4d6ec';
  ctxM.font = `900 ${Math.round(size * 0.030)}px "Arial Black", sans-serif`;
  ctxM.textAlign = 'center';
  ctxM.textBaseline = 'middle';
  ctxM.fillText('P ZERO  •  FULL WET', 0, -size * 0.415);
  ctxM.rotate(Math.PI);
  ctxM.fillText('CINTURATO  •  18"', 0, -size * 0.415);
  ctxM.restore();

  const hField = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const r = Math.hypot(x - cx, y - cy) / (size * 0.5);
      hField[y * size + x] = 0.5 + 0.10 * Math.sin(r * 46.0);
    }
  }

  return {
    map: finalizeTex(cMap, true, anisotropy),
    normalMap: finalizeTex(heightToNormal(hField, size, 1.0), false, anisotropy),
    roughnessMap: finalizeTex(cRough, false, anisotropy)
  };
}

/** 512px Cross-Drilled Carbon-Ceramic F1 Brake Rotor */
function buildBrakeRotor(size: number, anisotropy: number): PBRSet {
  const cMap = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  cMap.width = cRough.width = size;
  cMap.height = cRough.height = size;
  const ctxM = cMap.getContext('2d')!;
  const ctxR = cRough.getContext('2d')!;

  ctxM.fillStyle = '#2a2d35';
  ctxM.fillRect(0, 0, size, size);
  ctxR.fillStyle = '#787878';
  ctxR.fillRect(0, 0, size, size);

  const cx = size * 0.5;
  const cy = size * 0.5;
  for (let r = size * 0.24; r < size * 0.48; r += 5) {
    ctxM.strokeStyle = 'rgba(180, 185, 200, 0.16)';
    ctxM.lineWidth = 1.5;
    ctxM.beginPath();
    ctxM.arc(cx, cy, r, 0, Math.PI * 2);
    ctxM.stroke();
  }
  ctxM.fillStyle = '#090a0d';
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    for (const rr of [0.29, 0.35, 0.42]) {
      const x = cx + Math.cos(a + rr * 0.4) * size * rr;
      const y = cy + Math.sin(a + rr * 0.4) * size * rr;
      ctxM.beginPath();
      ctxM.arc(x, y, size * 0.008, 0, Math.PI * 2);
      ctxM.fill();
    }
  }
  const hField = new Float32Array(size * size).fill(0.5);
  return {
    map: finalizeTex(cMap, true, anisotropy),
    normalMap: finalizeTex(heightToNormal(hField, size, 1.4), false, anisotropy),
    roughnessMap: finalizeTex(cRough, false, anisotropy)
  };
}

/** 1024px Coarse Mineral Asphalt Normal Map */
function buildAsphaltNormal(size: number, anisotropy: number): THREE.CanvasTexture {
  const hField = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const coarse = fbm2D(u * 26, v * 26, 3, 777);
      const fine = fbm2D(u * 108, v * 108, 2, 888);
      hField[y * size + x] = coarse * 0.50 + fine * 0.50;
    }
  }
  return finalizeTex(heightToNormal(hField, size, 2.6), false, anisotropy, 12, 12);
}

/** 1024px High-Density Belle Epoque Limestone Facade with Dedicated Window-Only EmissiveMap */
function buildMonacoFacade(size: number, anisotropy: number): PBRSet {
  const cMap = document.createElement('canvas');
  const cEmis = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  cMap.width = cEmis.width = cRough.width = size;
  cMap.height = cEmis.height = cRough.height = size;
  const ctxM = cMap.getContext('2d')!;
  const ctxE = cEmis.getContext('2d')!;
  const ctxR = cRough.getContext('2d')!;

  ctxM.fillStyle = '#1e1c22';
  ctxM.fillRect(0, 0, size, size);
  ctxE.fillStyle = '#000000';
  ctxE.fillRect(0, 0, size, size);
  ctxR.fillStyle = '#dcdcdc';
  ctxR.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 16) {
    ctxM.fillStyle = y % 32 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.08)';
    ctxM.fillRect(0, y, size, 2);
  }

  const cols = 14;
  const rows = 20;
  const cw = size / cols;
  const rh = size / rows;

  for (let r = 0; r < rows; r++) {
    ctxM.fillStyle = '#2d2a32';
    ctxM.fillRect(0, r * rh + rh * 0.80, size, rh * 0.14);
    ctxM.fillStyle = '#121318';
    ctxM.fillRect(0, r * rh + rh * 0.66, size, rh * 0.14);

    for (let c = 0; c < cols; c++) {
      const hash = ((r * 73 + c * 137 + r * c * 19 + 29) % 100) / 100;
      const wx = c * cw + cw * 0.24;
      const wy = r * rh + rh * 0.14;
      const ww = cw * 0.52;
      const wh = rh * 0.62;

      ctxM.fillStyle = '#2a2830';
      ctxM.fillRect(wx - 4, wy - 4, ww + 8, wh + 6);
      ctxM.fillStyle = '#161920';
      ctxM.fillRect(wx - 9, wy, 5, wh);
      ctxM.fillRect(wx + ww + 4, wy, 5, wh);

      if (r === rows - 1) {
        const isLitShop = (c % 3 !== 2);
        ctxM.fillStyle = isLitShop ? '#f5bd6e' : '#242b38';
        ctxM.fillRect(wx - 6, wy - 6, ww + 12, wh + 14);
        if (isLitShop) {
          const eg = ctxE.createLinearGradient(0, wy - 6, 0, wy + wh + 8);
          eg.addColorStop(0, '#ffd48a');
          eg.addColorStop(1, '#7a4d22');
          ctxE.fillStyle = eg;
          ctxE.fillRect(wx - 6, wy - 6, ww + 12, wh + 14);
        }
        ctxM.fillStyle = '#14161c';
        ctxE.fillStyle = '#000000';
        ctxM.fillRect(wx + ww * 0.48, wy - 6, 3, wh + 14);
        ctxE.fillRect(wx + ww * 0.48, wy - 6, 3, wh + 14);
        ctxR.fillStyle = '#181818';
        ctxR.fillRect(wx - 6, wy - 6, ww + 12, wh + 14);
        continue;
      }

      if (hash > 0.66) {
        const grad = ctxM.createLinearGradient(0, wy, 0, wy + wh);
        const eGrad = ctxE.createLinearGradient(0, wy, 0, wy + wh);
        if (hash > 0.90) {
          grad.addColorStop(0, '#ffe4b4');
          grad.addColorStop(1, '#7e5a32');
          eGrad.addColorStop(0, '#ffd694');
          eGrad.addColorStop(1, '#4c3218');
        } else if (hash > 0.74) {
          grad.addColorStop(0, '#e5a454');
          grad.addColorStop(1, '#4a2e16');
          eGrad.addColorStop(0, '#cf883a');
          eGrad.addColorStop(1, '#2a180a');
        } else {
          grad.addColorStop(0, '#84a8cc');
          grad.addColorStop(1, '#263648');
          eGrad.addColorStop(0, '#6a8fb8');
          eGrad.addColorStop(1, '#142030');
        }
        ctxM.fillStyle = grad;
        ctxM.fillRect(wx, wy, ww, wh);
        ctxE.fillStyle = eGrad;
        ctxE.fillRect(wx, wy, ww, wh);

        const drawMask = (x: number, y: number, w: number, h: number) => {
          ctxM.fillStyle = '#13151c';
          ctxM.fillRect(x, y, w, h);
          ctxE.fillStyle = '#000000';
          ctxE.fillRect(x, y, w, h);
        };
        drawMask(wx + ww * 0.48, wy, 2.5, wh);
        drawMask(wx, wy + wh * 0.45, ww, 2);
        if (hash < 0.80) drawMask(wx, wy, ww * 0.28, wh);
        if (hash > 0.82 && hash < 0.92) drawMask(wx + ww * 0.70, wy, ww * 0.30, wh);
        ctxR.fillStyle = '#1e1e1e';
        ctxR.fillRect(wx, wy, ww, wh);
      } else {
        ctxM.fillStyle = '#0b101b';
        ctxM.fillRect(wx, wy, ww, wh);
        ctxR.fillStyle = '#202020';
        ctxR.fillRect(wx, wy, ww, wh);
      }
    }

    ctxM.fillStyle = '#111318';
    ctxE.fillStyle = '#000000';
    for (let rx = 0; rx < size; rx += 6) {
      ctxM.fillRect(rx, r * rh + rh * 0.64, 2, rh * 0.16);
      ctxE.fillRect(rx, r * rh + rh * 0.64, 2, rh * 0.16);
    }
    ctxM.fillRect(0, r * rh + rh * 0.64, size, 2);
    ctxE.fillRect(0, r * rh + rh * 0.64, size, 2);
  }

  const hField = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const inLedge = (y % rh) > rh * 0.78;
    for (let x = 0; x < size; x++) hField[y * size + x] = inLedge ? 0.90 : 0.40;
  }

  return {
    map: finalizeTex(cMap, true, anisotropy),
    normalMap: finalizeTex(heightToNormal(hField, size, 2.4), false, anisotropy),
    roughnessMap: finalizeTex(cRough, false, anisotropy),
    emissiveMap: finalizeTex(cEmis, true, anisotropy)
  };
}

/** 1024px Modern Monaco Marina Glass & Concrete High-Rise Facade */
function buildModernTowerFacade(size: number, anisotropy: number): PBRSet {
  const cMap = document.createElement('canvas');
  const cEmis = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  cMap.width = cEmis.width = cRough.width = size;
  cMap.height = cEmis.height = cRough.height = size;
  const ctxM = cMap.getContext('2d')!;
  const ctxE = cEmis.getContext('2d')!;
  const ctxR = cRough.getContext('2d')!;

  ctxM.fillStyle = '#121822';
  ctxM.fillRect(0, 0, size, size);
  ctxE.fillStyle = '#000000';
  ctxE.fillRect(0, 0, size, size);
  ctxR.fillStyle = '#404040';
  ctxR.fillRect(0, 0, size, size);

  const floors = 22;
  const fh = size / floors;
  const bays = 12;
  const bw = size / bays;

  for (let r = 0; r < floors; r++) {
    ctxM.fillStyle = '#242a35';
    ctxM.fillRect(0, r * fh + fh * 0.76, size, fh * 0.24);
    ctxR.fillStyle = '#c0c0c0';
    ctxR.fillRect(0, r * fh + fh * 0.76, size, fh * 0.24);

    for (let c = 0; c < bays; c++) {
      const h = ((r * 89 + c * 43 + r * c * 11 + 7) % 100) / 100;
      const bx = c * bw + 3;
      const by = r * fh + 3;
      const w = bw - 6;
      const hh = fh * 0.70;
      if (h > 0.68) {
        const grad = ctxM.createLinearGradient(0, by, 0, by + hh);
        const eGrad = ctxE.createLinearGradient(0, by, 0, by + hh);
        if (h > 0.86) {
          grad.addColorStop(0, '#ffe0b0');
          grad.addColorStop(1, '#4a3520');
          eGrad.addColorStop(0, '#e8be7d');
          eGrad.addColorStop(1, '#2c1e10');
        } else if (h > 0.75) {
          grad.addColorStop(0, '#d69c56');
          grad.addColorStop(1, '#322214');
          eGrad.addColorStop(0, '#b57b3c');
          eGrad.addColorStop(1, '#1c120a');
        } else {
          grad.addColorStop(0, '#8ab4d8');
          grad.addColorStop(1, '#1e2c3e');
          eGrad.addColorStop(0, '#628cb4');
          eGrad.addColorStop(1, '#101824');
        }
        ctxM.fillStyle = grad;
        ctxM.fillRect(bx, by, w, hh);
        ctxE.fillStyle = eGrad;
        ctxE.fillRect(bx, by, w, hh);

        ctxM.fillStyle = '#111620';
        ctxE.fillStyle = '#000000';
        ctxM.fillRect(bx + w * 0.5, by, 2, hh);
        ctxE.fillRect(bx + w * 0.5, by, 2, hh);
        ctxR.fillStyle = '#181818';
        ctxR.fillRect(bx, by, w, hh);
      } else {
        ctxM.fillStyle = '#0a1220';
        ctxM.fillRect(bx, by, w, hh);
        ctxR.fillStyle = '#1c1c1c';
        ctxR.fillRect(bx, by, w, hh);
      }
    }
  }
  const hField = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const slab = (y % fh) > fh * 0.74;
    for (let x = 0; x < size; x++) hField[y * size + x] = slab ? 0.90 : 0.32;
  }
  return {
    map: finalizeTex(cMap, true, anisotropy),
    normalMap: finalizeTex(heightToNormal(hField, size, 2.2), false, anisotropy),
    roughnessMap: finalizeTex(cRough, false, anisotropy),
    emissiveMap: finalizeTex(cEmis, true, anisotropy)
  };
}

/** 1024x256 Superyacht Smoked Panoramic Cabin Glass + Recessed Warm Interior Salons */
function buildYachtCabinFacade(anisotropy: number): PBRSet {
  const w = 1024;
  const h = 256;
  const cMap = document.createElement('canvas');
  const cEmis = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  cMap.width = cEmis.width = cRough.width = w;
  cMap.height = cEmis.height = cRough.height = h;
  const ctxM = cMap.getContext('2d')!;
  const ctxE = cEmis.getContext('2d')!;
  const ctxR = cRough.getContext('2d')!;

  ctxM.fillStyle = '#060c16';
  ctxM.fillRect(0, 0, w, h);
  ctxE.fillStyle = '#000000';
  ctxE.fillRect(0, 0, w, h);
  ctxR.fillStyle = '#141414';
  ctxR.fillRect(0, 0, w, h);

  const panes = 10;
  const pw = w / panes;
  for (let i = 0; i < panes; i++) {
    const x = i * pw;
    ctxM.fillStyle = '#18202c';
    ctxM.fillRect(x, 0, 12, h);

    const lit = ((i * 37 + 13) % 10) > 4;
    if (lit) {
      const g = ctxE.createLinearGradient(0, 26, 0, h - 24);
      g.addColorStop(0.0, 'rgba(255, 206, 126, 0.85)');
      g.addColorStop(0.32, 'rgba(180, 118, 52, 0.45)');
      g.addColorStop(1.0, 'rgba(22, 16, 12, 0.08)');
      ctxE.fillStyle = g;
      ctxE.fillRect(x + 18, 28, pw - 26, h - 56);

      ctxM.fillStyle = 'rgba(120, 86, 46, 0.55)';
      ctxM.fillRect(x + 18, 28, pw - 26, h - 56);

      ctxE.fillStyle = '#000000';
      ctxE.fillRect(x + 18, 28, (pw - 26) * 0.16, h - 56);
    }
  }

  const hField = new Float32Array(256 * 256).fill(0.5);
  return {
    map: finalizeTex(cMap, true, anisotropy),
    normalMap: finalizeTex(heightToNormal(hField, 256, 1.0), false, anisotropy),
    roughnessMap: finalizeTex(cRough, false, anisotropy),
    emissiveMap: finalizeTex(cEmis, true, anisotropy)
  };
}

/** 1024px Moody Rain-Night F1 Grandstand Spectators */
function buildGrandstandCrowd(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0b0e16';
  ctx.fillRect(0, 0, 1024, 512);

  const rows = 18;
  const rh = 512 / rows;
  const colors = ['#38161a', '#16243a', '#262b36', '#3d3624', '#162b26', '#1c202a', '#481c20', '#2d3544'];
  for (let r = 0; r < rows; r++) {
    ctx.fillStyle = '#151923';
    ctx.fillRect(0, r * rh + rh * 0.80, 1024, rh * 0.20);
    for (let x = 6; x < 1018; x += 12) {
      const seed = (r * 131 + x * 37) % 97;
      if (seed < 16) continue;
      ctx.fillStyle = colors[seed % colors.length];
      ctx.fillRect(x, r * rh + rh * 0.36, 8, rh * 0.44);
      if (seed > 78) {
        ctx.fillStyle = seed > 88 ? '#363f4e' : '#1d2432';
        ctx.beginPath();
        ctx.arc(x + 4, r * rh + rh * 0.28, 6.5, Math.PI, 0);
        ctx.fill();
      } else {
        ctx.fillStyle = '#5c4b42';
        ctx.beginPath();
        ctx.arc(x + 4, r * rh + rh * 0.27, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
      if (seed === 41 || seed === 83) {
        ctx.fillStyle = 'rgba(220, 232, 250, 0.72)';
        ctx.fillRect(x + 3, r * rh + rh * 0.34, 2, 2);
      }
    }
  }
  return finalizeTex(c, true, anisotropy, 2, 1);
}

/** Transparent FIA Steel Debris Catch-Fence */
function buildCatchFenceAlpha(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(135, 148, 168, 0.32)';
  ctx.lineWidth = 1.6;
  const step = 16;
  for (let i = -256; i < 512; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 256, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i, 256);
    ctx.lineTo(i + 256, 0);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(175, 186, 202, 0.62)';
  ctx.lineWidth = 2.6;
  for (const y of [44, 128, 212]) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  return finalizeTex(c, true, anisotropy, 1, 1);
}

/** Weathered Rubber-Scuffed Wet Monaco Red/White Street Kerb */
function buildKerbMap(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const stripes = 4;
  const sh = 512 / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#9e1c20' : '#bfc5ce';
    ctx.fillRect(0, i * sh, 512, sh);
    ctx.fillStyle = 'rgba(12, 14, 18, 0.55)';
    ctx.fillRect(0, i * sh, 512, 4);
  }
  for (let k = 0; k < 28; k++) {
    ctx.fillStyle = 'rgba(14, 16, 20, 0.24)';
    ctx.fillRect((k * 43) % 440, (k * 67) % 490, 65, 12);
  }
  ctx.fillStyle = 'rgba(8, 10, 14, 0.38)';
  ctx.fillRect(0, 0, 42, 512);
  ctx.fillRect(470, 0, 42, 512);
  return finalizeTex(c, true, anisotropy, 1, 1);
}

export function createMonacoTextures(anisotropy: number): MonacoTextures {
  const sharedBody = buildSharedBodySurface(1024, anisotropy);
  const teams = {} as Record<F1TeamId, TeamLiveryTextures>;
  for (const teamId of GRID_TEAMS) {
    const pal = TEAM_PALETTES[teamId];
    teams[teamId] = {
      palette: pal,
      monocoqueMap: buildMonocoqueLivery(pal, anisotropy),
      sidepodMap: buildSidepodLivery(pal, anisotropy),
      rearWingMap: buildRearWingLivery(pal, anisotropy),
      wheelCoverMap: buildWheelCoverTextures(pal, anisotropy)
    };
  }

  return {
    carbonFiber: buildCarbonFiber(1024, anisotropy),
    bodyNormal: sharedBody.normal,
    bodyRoughness: sharedBody.roughness,
    teams,
    wetTireTread: buildWetTireTread(1024, anisotropy),
    wetTireSidewall: buildWetTireSidewall(1024, anisotropy),
    wheelCoverNormal: buildWheelCoverNormal(anisotropy),
    brakeRotor: buildBrakeRotor(512, anisotropy),
    asphaltNormal: buildAsphaltNormal(1024, anisotropy),
    monacoFacade: buildMonacoFacade(1024, anisotropy),
    modernTowerFacade: buildModernTowerFacade(1024, anisotropy),
    yachtCabinFacade: buildYachtCabinFacade(anisotropy),
    grandstandCrowd: buildGrandstandCrowd(anisotropy),
    catchFenceAlpha: buildCatchFenceAlpha(anisotropy),
    kerbMap: buildKerbMap(anisotropy)
  };
}
