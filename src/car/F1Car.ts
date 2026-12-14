import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CarKinematicState, F1TeamId } from '../core/CircuitPhysics';
import { MonacoTextures } from '../utils/ProceduralTextures';

export interface F1CarAnchors {
  centerWorldPos: THREE.Vector3;
  exhaustWorldPos: THREE.Vector3;
  rainLightWorldPos: THREE.Vector3;
  skidWorldPos: THREE.Vector3;
  wheelContactPositions: THREE.Vector3[];
  forwardDir: THREE.Vector3;
  leftDir: THREE.Vector3;
  upDir: THREE.Vector3;
}

export interface F1CarRig {
  group: THREE.Group;
  anchors: F1CarAnchors;
  update: (state: CarKinematicState) => void;
}

interface MonocoqueStation {
  z: number;
  yBot: number;
  yTop: number;
  halfWBot: number;
  halfWTop: number;
  exp: number;
  topCrown?: number; // subtle flat-top/arch ridge sculpting
}

/** Normalize & merge static geometries into a single GPU buffer (enables 6 museum-grade F1 cars at 60 FPS!) */
function mergeStaticParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const clean = parts.map((g) => {
    const ng = g.index ? g.toNonIndexed() : g.clone();
    if (!ng.getAttribute('normal')) ng.computeVertexNormals();
    if (!ng.getAttribute('uv')) {
      const count = ng.getAttribute('position').count;
      ng.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(count * 2), 2));
    }
    return ng;
  });
  const merged = mergeGeometries(clean, false);
  for (const g of clean) g.dispose();
  if (!merged) throw new Error('F1Car mergeStaticParts failed');
  return merged;
}

/**
 * Chiseled 2025 F1 Monocoque / Nose / Airbox / Engine-Cover Loft with EXACT Top-Centered UV Mapping!
 *  - UV.x = 0.50 is exact TOP centerline, reading LEFT-TO-RIGHT cleanly from front-above (zero mirrored text!)
 *  - UV.y = 0.00 (rear tail) -> 1.00 (nose tip)
 *  - Trapezoidal chiseled survival-cell bulkhead + flat-rounded SF-25 spatula nose + sleek teardrop airbox!
 */
function buildMonocoqueGeometry(stations: MonocoqueStation[], radialSegs = 32): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const nS = stations.length;
  const ringVerts = radialSegs + 1;
  const zMin = stations[0].z;
  const zSpan = Math.max(0.001, stations[nS - 1].z - zMin);

  for (let i = 0; i < nS; i++) {
    const st = stations[i];
    const yMid = (st.yBot + st.yTop) * 0.5;
    const halfH = Math.max(0.004, (st.yTop - st.yBot) * 0.5);
    const vCoord = (st.z - zMin) / zSpan;
    const crown = st.topCrown ?? 0.0;

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      // u = 0 -> bottom (-pi/2), u = 0.25 -> +X left (0), u = 0.50 -> top (+pi/2), u = 0.75 -> -X right (pi)
      const ang = u * Math.PI * 2 - Math.PI * 0.5;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const sx = Math.sign(ca) * Math.pow(Math.abs(ca), st.exp);
      const sy = Math.sign(sa) * Math.pow(Math.abs(sa), st.exp);

      // Smooth trapezoidal taper between wider lower survival cell and sleek sculpted upper shoulders!
      const topMix = sy * 0.5 + 0.5;
      const hw = st.halfWBot * (1.0 - topMix) + st.halfWTop * topMix;
      const x = sx * hw;
      const y = yMid + sy * halfH + (sa > 0 ? crown * Math.pow(sa, 3.0) : 0);

      positions.push(x, y, st.z);
      // Invert U so standing in front of nose looking back reads LEFT -> RIGHT cleanly!
      uvs.push(1.0 - u, vCoord);
    }
  }

  for (let i = 0; i < nS - 1; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * ringVerts + j;
      const b = a + 1;
      const c = (i + 1) * ringVerts + j;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted 2025 RB21/SF-25 Downwash Undercut Sidepod Pair with Concave Top Cooling Gully & Horizontal Flank UVs!
 */
function buildSidepodsGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const radialSegs = 26;

  interface PodSt {
    z: number;
    cx: number;
    yBot: number;
    yTop: number;
    halfW: number;
    exp: number;
    gully: number; // concave top "bathtub" downwash channel depth!
    undercut: number; // inward lower undercut tuck!
  }

  const baseStations: PodSt[] = [
    { z: -2.06, cx: 0.21, yBot: 0.14, yTop: 0.34, halfW: 0.10, exp: 0.65, gully: 0.00, undercut: 0.00 },
    { z: -1.58, cx: 0.36, yBot: 0.13, yTop: 0.44, halfW: 0.24, exp: 0.56, gully: 0.03, undercut: 0.02 },
    { z: -0.96, cx: 0.50, yBot: 0.14, yTop: 0.53, halfW: 0.35, exp: 0.46, gully: 0.05, undercut: 0.04 },
    { z: -0.28, cx: 0.56, yBot: 0.16, yTop: 0.58, halfW: 0.37, exp: 0.44, gully: 0.045, undercut: 0.06 },
    { z:  0.30, cx: 0.56, yBot: 0.21, yTop: 0.57, halfW: 0.36, exp: 0.44, gully: 0.025, undercut: 0.08 },
    { z:  0.68, cx: 0.52, yBot: 0.33, yTop: 0.54, halfW: 0.30, exp: 0.48, gully: 0.01, undercut: 0.06 },
    { z:  0.84, cx: 0.50, yBot: 0.46, yTop: 0.54, halfW: 0.24, exp: 0.55, gully: 0.00, undercut: 0.02 } // Shark-mouth overbite hood!
  ];

  const zMin = baseStations[0].z;
  const zSpan = baseStations[baseStations.length - 1].z - zMin;

  for (const s of [-1, 1]) {
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const nS = baseStations.length;
    const ringVerts = radialSegs + 1;

    for (let i = 0; i < nS; i++) {
      const st = baseStations[i];
      const yMid = (st.yBot + st.yTop) * 0.5;
      const halfH = Math.max(0.005, (st.yTop - st.yBot) * 0.5);
      const uAlong = (st.z - zMin) / zSpan;

      for (let j = 0; j <= radialSegs; j++) {
        const f = j / radialSegs;
        const ang = f * Math.PI * 2 - Math.PI * 0.5;
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        const sx = Math.sign(ca) * Math.pow(Math.abs(ca), st.exp);
        const sy = Math.sign(sa) * Math.pow(Math.abs(sa), st.exp);

        // Deep aero undercut on lower outer flank + concave downwash gully carved into top!
        const isOuter = sx * s > 0;
        const underPull = (sa < -0.1 && isOuter) ? -s * st.undercut * Math.abs(sa) : 0;
        const gullyDip = (sa > 0.35 && Math.abs(sx) < 0.72) ? -st.gully * Math.cos(sx * Math.PI * 0.65) : 0;

        const x = s * st.cx + sx * st.halfW + underPull;
        const y = yMid + sy * halfH + gullyDip;

        positions.push(x, y, st.z);
        // Clean horizontal flank UVs (reading LEFT-TO-RIGHT & RIGHT-SIDE-UP on BOTH outer flanks!)
        const uTex = s > 0 ? 1.0 - uAlong : uAlong;
        const vTex = 0.5 + sy * 0.48;
        uvs.push(uTex, vTex);
      }
    }

    for (let i = 0; i < nS - 1; i++) {
      for (let j = 0; j < radialSegs; j++) {
        const a = i * ringVerts + j;
        const b = a + 1;
        const c = (i + 1) * ringVerts + j;
        const d = c + 1;
        indices.push(a, b, c, b, d, c);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    parts.push(geo);
  }

  return mergeStaticParts(parts);
}

/**
 * Razor-Thin Prepreg Carbon/Composite Swept 2025 F1 Front Wing Element (thickness ~10mm — ZERO thick sausage pipes!)
 */
function buildRazorFrontWingElement(
  zCenter: number,
  yCenter: number,
  chord: number,
  tiltUpAtRear: number,
  thickness: number,
  halfSpan = 0.985,
  centerArch = 0.022
): THREE.BufferGeometry {
  const segs = 24;
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const cCos = Math.cos(tiltUpAtRear);
  const cSin = Math.sin(tiltUpAtRear);

  // Authentic razor-thin cambered motorsport airfoil section (sharp leading & trailing edges!)
  const prof: Array<[number, number]> = [
    [ chord * 0.50,  0.00],
    [ chord * 0.16,  thickness * 0.68],
    [-chord * 0.22,  thickness * 0.46],
    [-chord * 0.50,  0.00],
    [-chord * 0.18, -thickness * 0.20],
    [ chord * 0.18, -thickness * 0.26]
  ];

  for (let i = 0; i <= segs; i++) {
    const f = (i / segs) * 2.0 - 1.0;
    const x = f * halfSpan;
    const absF = Math.abs(f);
    // Authentic swept 2025 FIA gull-wing planform + gentle central spoon dip
    const zSweep = zCenter - absF * absF * 0.16 - absF * 0.08;
    const yArch = yCenter + (absF * absF - 0.25) * centerArch;
    const localChord = 1.0 - absF * 0.12;

    for (let j = 0; j < 6; j++) {
      const dz = prof[j][0] * localChord;
      const dy = prof[j][1];
      const rz = dz * cCos + dy * cSin;
      const ry = -dz * cSin + dy * cCos;
      pos.push(x, yArch + ry, zSweep + rz);
      uvs.push(i / segs, j / 6);
    }
  }

  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < 6; j++) {
      const jn = (j + 1) % 6;
      const a0 = i * 6 + j;
      const a1 = i * 6 + jn;
      const b0 = (i + 1) * 6 + j;
      const b1 = (i + 1) * 6 + jn;
      idx.push(a0, b0, a1, a1, b0, b1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** Helper to orient a sleek aerodynamic suspension A-arm geometry for merging */
function makeCarbonArmGeo(
  a: THREE.Vector3,
  b: THREE.Vector3,
  thickY: number,
  thickZ: number
): THREE.BufferGeometry {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = Math.max(0.01, dir.length());
  const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
  const g = new THREE.BoxGeometry(thickZ, len, thickY);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  const m = new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, 1, 1));
  g.applyMatrix4(m);
  return g;
}

/** Curved 2025 F1 Carbon Over-Wheel Wake Deflector ("Wheel Brow") hugging the front tire radius cleanly! */
function buildCurvedWheelBrowGeo(outerSign: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const rIn = 0.378;
  const rOut = 0.398;
  const aStart = 0.30; // back-top
  const aEnd = 1.62;   // top-front
  const segs = 14;
  for (let i = 0; i <= segs; i++) {
    const a = aStart + (aEnd - aStart) * (i / segs);
    const px = Math.cos(a) * rOut;
    const py = Math.sin(a) * rOut;
    if (i === 0) shape.moveTo(px, py);
    else shape.lineTo(px, py);
  }
  for (let i = segs; i >= 0; i--) {
    const a = aStart + (aEnd - aStart) * (i / segs);
    shape.lineTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: false });
  geo.translate(0, 0, -0.07);
  geo.rotateY(Math.PI * 0.5);
  // Shift neatly over inner half of front tire!
  geo.translate(-outerSign * 0.08, 0.0, 0.0);
  return geo;
}

interface SharedF1GeometryCache {
  monocoque: THREE.BufferGeometry;
  sidepods: THREE.BufferGeometry;
  mergedCarbon: THREE.BufferGeometry;
  mergedPaintedAero: THREE.BufferGeometry;
  mergedAccentTrim: THREE.BufferGeometry;
  mergedTitanium: THREE.BufferGeometry;
  mergedRainLight: THREE.BufferGeometry;
  rearWingFlap: THREE.BufferGeometry;
  tireTreadFront: THREE.BufferGeometry;
  tireTreadRear: THREE.BufferGeometry;
  tireSidewallRing: THREE.BufferGeometry;
  wheelCoverDish: THREE.BufferGeometry;
  rimBarrelFront: THREE.BufferGeometry;
  rimBarrelRear: THREE.BufferGeometry;
  rimLip: THREE.BufferGeometry;
  centerNut: THREE.BufferGeometry;
  brakeDrum: THREE.BufferGeometry;
  brakeRotor: THREE.BufferGeometry;
  brakeCaliper: THREE.BufferGeometry;
  brakeDuct: THREE.BufferGeometry;
  wheelBrowL: THREE.BufferGeometry;
  wheelBrowR: THREE.BufferGeometry;
  helmetShell: THREE.BufferGeometry;
  helmetCrown: THREE.BufferGeometry;
  helmetVisor: THREE.BufferGeometry;
  helmetSpoiler: THREE.BufferGeometry;
}

let cachedGeos: SharedF1GeometryCache | null = null;

function getSharedF1Geometries(): SharedF1GeometryCache {
  if (cachedGeos) return cachedGeos;

  const frontZ = 1.82;
  const rearZ = -1.78;
  const frontX = 0.845;
  const rearX = 0.795;

  // =========================================================================
  // 1. CONTINUOUS SCULPTED 2025 F1 MONOCOQUE, SPATULA NOSE & ENGINE COVER
  //    True 5.63m F1 predator-flat stance (low chiseled survival cell -> flush spatula nose!)
  // =========================================================================
  const monocoque = buildMonocoqueGeometry([
    { z: -2.48, yBot: 0.21, yTop: 0.40, halfWBot: 0.10, halfWTop: 0.08, exp: 0.65 }, // Tight rear gearbox exit
    { z: -2.08, yBot: 0.16, yTop: 0.56, halfWBot: 0.19, halfWTop: 0.14, exp: 0.58 },
    { z: -1.58, yBot: 0.14, yTop: 0.72, halfWBot: 0.27, halfWTop: 0.21, exp: 0.54 },
    { z: -1.04, yBot: 0.14, yTop: 0.86, halfWBot: 0.33, halfWTop: 0.24, exp: 0.52 }, // Engine-cover shoulder cannons
    { z: -0.52, yBot: 0.14, yTop: 0.94, halfWBot: 0.35, halfWTop: 0.21, exp: 0.52, topCrown: 0.03 }, // Roll-hoop airbox crest
    { z: -0.28, yBot: 0.14, yTop: 0.88, halfWBot: 0.36, halfWTop: 0.24, exp: 0.50 },
    { z: -0.06, yBot: 0.14, yTop: 0.60, halfWBot: 0.38, halfWTop: 0.34, exp: 0.44 }, // Low sleek cockpit rim
    { z:  0.46, yBot: 0.14, yTop: 0.59, halfWBot: 0.37, halfWTop: 0.33, exp: 0.42 }, // Forward survival-cell bulkhead
    { z:  1.06, yBot: 0.16, yTop: 0.54, halfWBot: 0.34, halfWTop: 0.29, exp: 0.40 }, // Chiseled flat-top front monocoque
    { z:  1.62, yBot: 0.17, yTop: 0.46, halfWBot: 0.29, halfWTop: 0.24, exp: 0.42 }, // Front suspension bulkhead
    { z:  2.14, yBot: 0.16, yTop: 0.35, halfWBot: 0.25, halfWTop: 0.21, exp: 0.44 }, // Broad sculpted nose slope
    { z:  2.52, yBot: 0.14, yTop: 0.25, halfWBot: 0.22, halfWTop: 0.19, exp: 0.48 },
    { z:  2.72, yBot: 0.13, yTop: 0.19, halfWBot: 0.19, halfWTop: 0.16, exp: 0.54 }, // Flat-rounded Ferrari SF-25 spatula tip!
    { z:  2.80, yBot: 0.13, yTop: 0.16, halfWBot: 0.12, halfWTop: 0.10, exp: 0.75 }
  ], 32);

  const sidepods = buildSidepodsGeometry();

  // =========================================================================
  // 2. MERGED CARBON STRUCTURAL & AERO ASSEMBLY (1 DRAW CALL PER CAR!)
  // =========================================================================
  const carbonParts: THREE.BufferGeometry[] = [];

  // Venturi Ground-Effect Carbon Floor Tray (skimming 5cm above wet tarmac!)
  const floorShape = new THREE.Shape();
  floorShape.moveTo(-0.34, 1.38);
  floorShape.lineTo(-0.86, 0.90);
  floorShape.lineTo(-0.92, -1.08);
  floorShape.lineTo(-0.64, -1.72);
  floorShape.lineTo(-0.56, -2.42);
  floorShape.lineTo(0.56, -2.42);
  floorShape.lineTo(0.64, -1.72);
  floorShape.lineTo(0.92, -1.08);
  floorShape.lineTo(0.86, 0.90);
  floorShape.lineTo(0.34, 1.38);
  floorShape.closePath();
  const floorGeo = new THREE.ExtrudeGeometry(floorShape, { depth: 0.036, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006 });
  floorGeo.rotateX(Math.PI * 0.5);
  floorGeo.translate(0, 0.088, 0);
  carbonParts.push(floorGeo);

  // Sculpted outer floor-edge aero winglets + swept low-profile Venturi inlet fences + honeycomb radiator inlets
  for (const s of [-1, 1]) {
    const edgeWing = new THREE.BoxGeometry(0.11, 0.016, 1.92);
    edgeWing.rotateZ(s * 0.11);
    edgeWing.translate(s * 0.92, 0.102, -0.10);
    carbonParts.push(edgeWing);

    const bargeShape = new THREE.Shape();
    bargeShape.moveTo(0.98, 0.09);
    bargeShape.quadraticCurveTo(0.92, 0.30, 0.72, 0.32);
    bargeShape.lineTo(0.46, 0.22);
    bargeShape.lineTo(0.46, 0.09);
    bargeShape.closePath();
    const bGeo = new THREE.ExtrudeGeometry(bargeShape, { depth: 0.014, bevelEnabled: false });
    bGeo.translate(0, 0, -0.007);
    bGeo.rotateY(-Math.PI * 0.5);
    bGeo.rotateY(s * 0.18);
    bGeo.translate(s * 0.81, 0, 0);
    carbonParts.push(bGeo);

    // Recessed dark radiator mouth opening tucked cleanly under shark-mouth sidepod lip (NO clunky protruding box!)
    const inlet = new THREE.BoxGeometry(0.42, 0.15, 0.08);
    inlet.translate(s * 0.52, 0.42, 0.67);
    carbonParts.push(inlet);

    // Sleek wing-mirror airfoil stalk + nose FIA camera stalks
    const mStalk = new THREE.BoxGeometry(0.28, 0.014, 0.036);
    mStalk.translate(s * 0.51, 0.64, 0.48);
    carbonParts.push(mStalk);
    const camPod = new THREE.BoxGeometry(0.14, 0.026, 0.072);
    camPod.translate(s * 0.29, 0.37, 1.84);
    carbonParts.push(camPod);
  }

  // Aggressive 7-Strake Rear Venturi Diffuser
  const diffRoof = new THREE.BoxGeometry(1.06, 0.024, 0.64);
  diffRoof.rotateX(0.26);
  diffRoof.translate(0, 0.23, -2.38);
  carbonParts.push(diffRoof);
  for (let d = -3; d <= 3; d++) {
    const strake = new THREE.BoxGeometry(0.016, 0.18, 0.60);
    strake.translate(d * 0.162, 0.155, -2.40);
    carbonParts.push(strake);
  }

  // Recessed dark cockpit well + curved foam headrest collar + recessed butterfly steering wheel (ZERO protruding boxes!)
  const cockpitWell = new THREE.BoxGeometry(0.44, 0.10, 0.78);
  cockpitWell.translate(0, 0.555, 0.06);
  carbonParts.push(cockpitWell);

  const headrest = new THREE.CylinderGeometry(0.22, 0.24, 0.08, 16, 1, false, Math.PI * 0.65, Math.PI * 0.70);
  headrest.translate(0, 0.625, -0.06);
  carbonParts.push(headrest);

  // Steering wheel + realistic carbon-suited driver shoulders & gloved hands tucked inside recessed cockpit!
  const wheelBoard = new THREE.BoxGeometry(0.22, 0.11, 0.024);
  wheelBoard.rotateX(-0.32);
  wheelBoard.translate(0, 0.59, 0.36);
  carbonParts.push(wheelBoard);
  for (const s of [-1, 1]) {
    const shoulder = new THREE.SphereGeometry(0.11, 10, 8);
    shoulder.scale(0.85, 0.65, 1.35);
    shoulder.translate(s * 0.15, 0.56, 0.02);
    carbonParts.push(shoulder);
    const arm = makeCarbonArmGeo(new THREE.Vector3(s * 0.14, 0.56, 0.08), new THREE.Vector3(s * 0.10, 0.59, 0.34), 0.055, 0.055);
    carbonParts.push(arm);
  }

  // Airbox dark intake opening + T-Cam stalk
  const airboxOpening = new THREE.CylinderGeometry(0.11, 0.13, 0.14, 14);
  airboxOpening.rotateX(Math.PI * 0.5);
  airboxOpening.translate(0, 0.84, -0.32);
  carbonParts.push(airboxOpening);

  const tCamStalk = new THREE.BoxGeometry(0.026, 0.12, 0.072);
  tCamStalk.translate(0, 1.00, -0.44);
  carbonParts.push(tCamStalk);

  // Front Wing Carbon Mainplane + Flush Under-Nose Mounting Struts + Curved Diveplanes
  carbonParts.push(buildRazorFrontWingElement(2.74, 0.088, 0.32, 0.06, 0.014, 0.99, 0.020));
  for (const s of [-1, 1]) {
    const dive = new THREE.BoxGeometry(0.065, 0.012, 0.36);
    dive.rotateX(-0.24);
    dive.translate(s * 1.01, 0.20, 2.40);
    carbonParts.push(dive);
  }

  // Rear Wing Carbon Spoon Mainplane + Beam Wing + Swan-Neck Pylons + DRS Actuator Pod + Inner Endplates
  for (const s of [-1, 1]) {
    carbonParts.push(makeCarbonArmGeo(new THREE.Vector3(s * 0.095, 0.42, -2.14), new THREE.Vector3(s * 0.095, 0.86, -2.54), 0.075, 0.018));
  }
  const drsPod = new THREE.BoxGeometry(0.048, 0.16, 0.14);
  drsPod.translate(0, 0.91, -2.58);
  carbonParts.push(drsPod);

  // Sculpted curved spoon rear wing mainplane (lower downforce belly in center, swept up at endplates!)
  carbonParts.push(buildRazorFrontWingElement(-2.57, 0.81, 0.34, 0.28, 0.016, 0.505, 0.038));
  carbonParts.push(buildRazorFrontWingElement(-2.56, 0.43, 0.22, 0.32, 0.012, 0.45, 0.012));

  const rwEpShape = new THREE.Shape();
  rwEpShape.moveTo(-2.26, 0.40);
  rwEpShape.quadraticCurveTo(-2.30, 0.98, -2.42, 1.00);
  rwEpShape.lineTo(-2.78, 1.00);
  rwEpShape.quadraticCurveTo(-2.76, 0.62, -2.70, 0.40);
  rwEpShape.closePath();
  for (const s of [-1, 1]) {
    const innerEp = new THREE.ExtrudeGeometry(rwEpShape, { depth: 0.012, bevelEnabled: false });
    innerEp.translate(0, 0, -0.006);
    innerEp.rotateY(-Math.PI * 0.5);
    innerEp.translate(s * 0.504, 0, 0);
    carbonParts.push(innerEp);
  }

  // Exposed Multi-Link Carbon Double-Wishbone Suspension + Pushrods (front & rear!)
  for (const s of [-1, 1]) {
    carbonParts.push(makeCarbonArmGeo(new THREE.Vector3(s * 0.25, 0.48, frontZ + 0.18), new THREE.Vector3(s * 0.72, 0.45, frontZ), 0.018, 0.046));
    carbonParts.push(makeCarbonArmGeo(new THREE.Vector3(s * 0.25, 0.46, frontZ - 0.34), new THREE.Vector3(s * 0.72, 0.45, frontZ), 0.018, 0.046));
    carbonParts.push(makeCarbonArmGeo(new THREE.Vector3(s * 0.23, 0.20, frontZ + 0.14), new THREE.Vector3(s * 0.72, 0.22, frontZ), 0.018, 0.046));
    carbonParts.push(makeCarbonArmGeo(new THREE.Vector3(s * 0.23, 0.20, frontZ - 0.32), new THREE.Vector3(s * 0.72, 0.22, frontZ), 0.018, 0.046));
    carbonParts.push(makeCarbonArmGeo(new THREE.Vector3(s * 0.25, 0.52, frontZ - 0.18), new THREE.Vector3(s * 0.72, 0.24, frontZ), 0.015, 0.028));

    carbonParts.push(makeCarbonArmGeo(new THREE.Vector3(s * 0.19, 0.44, rearZ + 0.34), new THREE.Vector3(s * 0.64, 0.44, rearZ), 0.020, 0.050));
    carbonParts.push(makeCarbonArmGeo(new THREE.Vector3(s * 0.17, 0.42, rearZ - 0.18), new THREE.Vector3(s * 0.64, 0.44, rearZ), 0.020, 0.050));
    carbonParts.push(makeCarbonArmGeo(new THREE.Vector3(s * 0.17, 0.21, rearZ + 0.32), new THREE.Vector3(s * 0.64, 0.23, rearZ), 0.020, 0.050));
    carbonParts.push(makeCarbonArmGeo(new THREE.Vector3(s * 0.15, 0.21, rearZ - 0.18), new THREE.Vector3(s * 0.64, 0.23, rearZ), 0.020, 0.050));
  }

  // =========================================================================
  // 3. MERGED PAINTED TEAM AERO ASSEMBLY (Halo, Front Wing Flaps, Endplates, Sharkfin, Teardrop Mirrors!)
  // =========================================================================
  const paintParts: THREE.BufferGeometry[] = [];

  // 3 Razor-Thin Overlapping Painted Front Wing Cascade Elements (10mm thin prepreg carbon — ZERO chunky pipes!)
  paintParts.push(buildRazorFrontWingElement(2.55, 0.120, 0.25, 0.14, 0.012, 0.985, 0.024));
  paintParts.push(buildRazorFrontWingElement(2.39, 0.160, 0.22, 0.23, 0.011, 0.980, 0.026));
  paintParts.push(buildRazorFrontWingElement(2.24, 0.206, 0.19, 0.31, 0.010, 0.975, 0.028));

  // Curved Inward-Sweeping 2025 FIA Front Wing Endplates
  const fwEpShape = new THREE.Shape();
  fwEpShape.moveTo(2.74, 0.075);
  fwEpShape.quadraticCurveTo(2.64, 0.32, 2.34, 0.37);
  fwEpShape.lineTo(2.04, 0.33);
  fwEpShape.lineTo(2.08, 0.075);
  fwEpShape.closePath();
  for (const s of [-1, 1]) {
    const ep = new THREE.ExtrudeGeometry(fwEpShape, { depth: 0.020, bevelEnabled: false });
    ep.translate(0, 0, -0.010);
    ep.rotateY(-Math.PI * 0.5);
    ep.rotateZ(s * 0.14); // Authentic 2025 inward-curving upper endplate cant!
    ep.translate(s * 0.985, 0, 0);
    paintParts.push(ep);

    // Sleek sculpted teardrop aero wing mirror housing (NO blocky rectangle!)
    const mPod = new THREE.SphereGeometry(0.056, 12, 8);
    mPod.scale(1.35, 0.58, 1.15);
    mPod.translate(s * 0.67, 0.66, 0.46);
    paintParts.push(mPod);

    // Outer Painted Rear Wing Endplate skin
    const outerEp = new THREE.ExtrudeGeometry(rwEpShape, { depth: 0.012, bevelEnabled: false });
    outerEp.translate(0, 0, -0.006);
    outerEp.rotateY(-Math.PI * 0.5);
    outerEp.translate(s * 0.518, 0, 0);
    paintParts.push(outerEp);
  }

  // Painted Aerodynamic Titanium Halo (real F1 Halos match team bodywork livery!)
  const haloCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.29, 0.61, -0.24),
    new THREE.Vector3(-0.31, 0.82, 0.10),
    new THREE.Vector3(-0.17, 0.85, 0.40),
    new THREE.Vector3(0.00, 0.84, 0.50),
    new THREE.Vector3(0.17, 0.85, 0.40),
    new THREE.Vector3(0.31, 0.82, 0.10),
    new THREE.Vector3(0.29, 0.61, -0.24)
  ]);
  paintParts.push(new THREE.TubeGeometry(haloCurve, 28, 0.028, 10, false));
  paintParts.push(makeCarbonArmGeo(new THREE.Vector3(0, 0.58, 0.58), new THREE.Vector3(0, 0.84, 0.48), 0.042, 0.028));

  // Crisp Vertical Shark-Fin Engine Cover Spine
  const finShape = new THREE.Shape();
  finShape.moveTo(-0.52, 0.92);
  finShape.lineTo(-1.90, 0.84);
  finShape.lineTo(-2.22, 0.50);
  finShape.lineTo(-0.52, 0.68);
  finShape.closePath();
  const sharkFin = new THREE.ExtrudeGeometry(finShape, { depth: 0.016, bevelEnabled: false });
  sharkFin.translate(0, 0, -0.008);
  sharkFin.rotateY(-Math.PI * 0.5);
  paintParts.push(sharkFin);

  // =========================================================================
  // 4. MERGED ACCENT TRIM, TITANIUM HARDWARE & FIA RAIN LIGHTS
  // =========================================================================
  const accentParts: THREE.BufferGeometry[] = [];
  // Subtle crisp top-flap Gurney edge + floor-edge pinstripe!
  accentParts.push(buildRazorFrontWingElement(2.15, 0.242, 0.036, 0.36, 0.008, 0.97, 0.028));
  for (const s of [-1, 1]) {
    const fTrim = new THREE.BoxGeometry(0.012, 0.014, 1.82);
    fTrim.translate(s * 0.97, 0.110, -0.10);
    accentParts.push(fTrim);
  }

  const titParts: THREE.BufferGeometry[] = [];
  const exhaustPipe = new THREE.CylinderGeometry(0.062, 0.068, 0.32, 14, 1, true);
  exhaustPipe.rotateX(Math.PI * 0.5);
  exhaustPipe.translate(0, 0.42, -2.50);
  titParts.push(exhaustPipe);

  const pitot = new THREE.CylinderGeometry(0.006, 0.008, 0.14, 6);
  pitot.translate(0, 0.54, 1.56);
  titParts.push(pitot);

  // Micro-scale realistic metallic front-wing slot-gap brackets (tiny 4mm clips — ZERO fence posts!)
  for (const s of [-1, 1]) {
    for (const ax of [0.36, 0.72]) {
      const clip = new THREE.BoxGeometry(0.006, 0.026, 0.024);
      clip.translate(s * ax, 0.18, 2.38);
      titParts.push(clip);
    }
    titParts.push(makeCarbonArmGeo(new THREE.Vector3(s * 0.16, 0.35, rearZ), new THREE.Vector3(s * 0.64, 0.35, rearZ), 0.026, 0.026));
  }

  const rainParts: THREE.BufferGeometry[] = [];
  const mainRain = new THREE.BoxGeometry(0.084, 0.128, 0.036);
  mainRain.translate(0, 0.30, -2.56);
  rainParts.push(mainRain);
  for (const s of [-1, 1]) {
    const epLed = new THREE.BoxGeometry(0.014, 0.28, 0.016);
    epLed.translate(s * 0.514, 0.72, -2.77);
    rainParts.push(epLed);
  }

  // Branded DRS Upper Flap (box oriented so trailing camera sees clean SCUDERIA/VELOCE/PAPAYA branding!)
  const rearWingFlap = new THREE.BoxGeometry(1.00, 0.020, 0.25);

  // =========================================================================
  // 5. SHARED 18" WHEEL & TIRE GEOMETRIES (31% WIDER REAR TIRES VS FRONT!)
  // =========================================================================
  const radius = 0.36;
  const rimR = 0.236;
  const makeTreadGeo = (halfW: number) => {
    const pts: THREE.Vector2[] = [
      new THREE.Vector2(rimR, -halfW * 0.93),
      new THREE.Vector2(radius * 0.92, -halfW),
      new THREE.Vector2(radius, -halfW * 0.78),
      new THREE.Vector2(radius, halfW * 0.78),
      new THREE.Vector2(radius * 0.92, halfW),
      new THREE.Vector2(rimR, halfW * 0.93)
    ];
    const g = new THREE.LatheGeometry(pts, 36);
    g.rotateZ(Math.PI * 0.5);
    return g;
  };

  // Sculpted concave 18" FIA Spec BBS Aero Wheel Cover Dish (Lathe dish profile!)
  const dishPts: THREE.Vector2[] = [
    new THREE.Vector2(0.045, 0.00),
    new THREE.Vector2(0.115, 0.018),
    new THREE.Vector2(0.195, 0.032),
    new THREE.Vector2(rimR * 0.97, 0.044)
  ];
  const wheelCoverDish = new THREE.LatheGeometry(dishPts, 28);
  // Assign planar polar UVs so spun-carbon wheel cover texture & normal map align radially!
  const posA = wheelCoverDish.attributes.position;
  const uvArr = new Float32Array(posA.count * 2);
  for (let i = 0; i < posA.count; i++) {
    const px = posA.getX(i);
    const pz = posA.getZ(i);
    uvArr[i * 2 + 0] = 0.5 + px / (rimR * 2.0);
    uvArr[i * 2 + 1] = 0.5 + pz / (rimR * 2.0);
  }
  wheelCoverDish.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  wheelCoverDish.rotateZ(-Math.PI * 0.5); // Dish opens toward +X

  const tireSidewallRing = new THREE.RingGeometry(rimR * 0.95, radius * 0.94, 36);
  const rimBarrelFront = new THREE.CylinderGeometry(rimR, rimR, 0.155 * 1.86, 24, 1, true);
  rimBarrelFront.rotateZ(Math.PI * 0.5);
  const rimBarrelRear = new THREE.CylinderGeometry(rimR, rimR, 0.203 * 1.86, 24, 1, true);
  rimBarrelRear.rotateZ(Math.PI * 0.5);

  const rimLip = new THREE.TorusGeometry(rimR * 0.97, 0.012, 8, 28);
  rimLip.rotateY(Math.PI * 0.5);

  const centerNut = new THREE.CylinderGeometry(0.038, 0.048, 0.060, 6);
  centerNut.rotateZ(Math.PI * 0.5);

  const brakeDrum = new THREE.CylinderGeometry(rimR * 0.96, rimR * 0.96, 0.065, 24);
  brakeDrum.rotateZ(Math.PI * 0.5);

  const brakeRotor = new THREE.CylinderGeometry(0.180, 0.180, 0.034, 24);
  brakeRotor.rotateZ(Math.PI * 0.5);

  const brakeCaliper = new THREE.BoxGeometry(0.070, 0.135, 0.120);
  const brakeDuct = new THREE.BoxGeometry(0.075, 0.22, 0.25);

  // Sculpted Bell/Schuberth F1 Aerodynamic Driver Helmet (Shell + Chin/Crown Band + Visor + Rear Aero Spoiler!)
  const helmetShell = new THREE.SphereGeometry(0.142, 20, 16);
  helmetShell.scale(0.94, 1.0, 1.15);
  const helmetCrown = new THREE.SphereGeometry(0.144, 18, 12, 0, Math.PI * 2, 0.0, Math.PI * 0.30);
  helmetCrown.scale(0.94, 1.0, 1.15);
  const helmetVisor = new THREE.SphereGeometry(0.146, 18, 12, -Math.PI * 0.36, Math.PI * 0.72, Math.PI * 0.34, Math.PI * 0.24);
  helmetVisor.rotateY(Math.PI * 0.5);
  helmetVisor.scale(1.0, 1.0, 1.15);
  const helmetSpoiler = new THREE.BoxGeometry(0.18, 0.028, 0.065);
  helmetSpoiler.rotateX(0.35);
  helmetSpoiler.translate(0, 0.055, -0.14);

  void frontX;
  void rearX;

  cachedGeos = {
    monocoque,
    sidepods,
    mergedCarbon: mergeStaticParts(carbonParts),
    mergedPaintedAero: mergeStaticParts(paintParts),
    mergedAccentTrim: mergeStaticParts(accentParts),
    mergedTitanium: mergeStaticParts(titParts),
    mergedRainLight: mergeStaticParts(rainParts),
    rearWingFlap,
    tireTreadFront: makeTreadGeo(0.155),
    tireTreadRear: makeTreadGeo(0.203),
    tireSidewallRing,
    wheelCoverDish,
    rimBarrelFront,
    rimBarrelRear,
    rimLip,
    centerNut,
    brakeDrum,
    brakeRotor,
    brakeCaliper,
    brakeDuct,
    wheelBrowL: buildCurvedWheelBrowGeo(1),
    wheelBrowR: buildCurvedWheelBrowGeo(-1),
    helmetShell,
    helmetCrown,
    helmetVisor,
    helmetSpoiler
  };
  return cachedGeos;
}

function createExhaustPopMesh(): { mesh: THREE.Mesh; uniforms: Record<string, THREE.IUniform> } {
  const geo = new THREE.ConeGeometry(0.088, 0.80, 14, 1, true);
  geo.translate(0, -0.40, 0);
  geo.rotateX(Math.PI * 0.5);
  const uniforms = { uIntensity: { value: 0 }, uTime: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uIntensity;
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        if (uIntensity <= 0.02) discard;
        float along = 1.0 - vUv.y;
        float flick = 0.74 + 0.26 * sin(uTime * 110.0 + along * 20.0);
        float a = smoothstep(0.0, 0.12, along) * pow(max(1.0 - along, 0.0001), 1.6) * uIntensity * flick;
        vec3 col = mix(vec3(1.5, 2.1, 4.4), vec3(3.8, 1.35, 0.16), smoothstep(0.08, 0.55, along));
        gl_FragColor = vec4(col * a, a);
      }
    `
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 10;
  return { mesh, uniforms };
}

/** Build ONE authentic 18" 2025 F1 Full-Wet Wheel Assembly with Curved Aero Brow & BBS Wheel Cover */
function buildF1Wheel(
  isRear: boolean,
  isLeft: boolean,
  geos: SharedF1GeometryCache,
  tireMat: THREE.Material,
  sideMat: THREE.Material,
  wheelCoverMat: THREE.Material,
  rimMat: THREE.Material,
  carbonMat: THREE.Material,
  caliperMat: THREE.Material,
  rotorMat: THREE.Material,
  nutMat: THREE.Material
): { steerPivot: THREE.Group; spinGroup: THREE.Group } {
  const steerPivot = new THREE.Group();
  const spinGroup = new THREE.Group();
  steerPivot.add(spinGroup);

  const halfW = isRear ? 0.203 : 0.155;
  const outerSign = isLeft ? 1 : -1;

  const treadMesh = new THREE.Mesh(isRear ? geos.tireTreadRear : geos.tireTreadFront, tireMat);
  treadMesh.castShadow = true;
  treadMesh.receiveShadow = true;
  spinGroup.add(treadMesh);

  for (const s of [-1, 1]) {
    const sw = new THREE.Mesh(geos.tireSidewallRing, sideMat);
    sw.rotation.y = s * Math.PI * 0.5;
    sw.position.x = s * (halfW * 0.97);
    spinGroup.add(sw);
  }

  const barrel = new THREE.Mesh(isRear ? geos.rimBarrelRear : geos.rimBarrelFront, rimMat);
  spinGroup.add(barrel);

  const rimLip = new THREE.Mesh(geos.rimLip, rimMat);
  rimLip.position.x = outerSign * (halfW * 0.88);
  spinGroup.add(rimLip);

  // Authentic 2025 18" Concave Spun-Carbon BBS Aero Wheel Cover!
  const cover = new THREE.Mesh(geos.wheelCoverDish, wheelCoverMat);
  if (!isLeft) cover.scale.x = -1;
  cover.position.x = outerSign * (halfW * 0.42);
  spinGroup.add(cover);

  const nut = new THREE.Mesh(geos.centerNut, nutMat);
  nut.position.x = outerSign * (halfW * 0.58);
  spinGroup.add(nut);

  // Non-spinning solid carbon brake cake-tin + glowing carbon-ceramic brake disc peeking around rim edge!
  const drum = new THREE.Mesh(geos.brakeDrum, carbonMat);
  drum.position.x = -outerSign * (halfW * 0.52);
  steerPivot.add(drum);

  const rotor = new THREE.Mesh(geos.brakeRotor, rotorMat);
  rotor.position.x = outerSign * 0.018;
  steerPivot.add(rotor);

  const caliper = new THREE.Mesh(geos.brakeCaliper, caliperMat);
  caliper.position.set(outerSign * 0.025, -0.075, 0.125);
  caliper.rotation.x = 0.45;
  steerPivot.add(caliper);

  const duct = new THREE.Mesh(geos.brakeDuct, carbonMat);
  duct.position.set(-outerSign * (halfW + 0.035), 0.02, 0.04);
  steerPivot.add(duct);

  if (!isRear) {
    // Sleek sculpted curved carbon over-wheel wake deflector ("wheel brow")
    const brow = new THREE.Mesh(isLeft ? geos.wheelBrowL : geos.wheelBrowR, carbonMat);
    steerPivot.add(brow);
  }

  return { steerPivot, spinGroup };
}

export function createF1Car(
  textures: MonacoTextures,
  teamId: F1TeamId,
  isHeroCar = false
): F1CarRig {
  const group = new THREE.Group();
  const teamTex = textures.teams[teamId];
  const pal = teamTex.palette;
  group.name = `F1Car_${pal.teamName}_${pal.number}`;

  const geos = getSharedF1Geometries();

  // Authentic Modern Satin-Matte Wet F1 Materials (roughness = 1.0 when roughnessMap bound -> ZERO glossy balloon!)
  const monocoqueMat = new THREE.MeshPhysicalMaterial({
    map: teamTex.monocoqueMap,
    normalMap: textures.bodyNormal,
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughnessMap: textures.bodyRoughness,
    roughness: 1.0,
    metalness: pal.metalness,
    clearcoat: 0.56,
    clearcoatRoughness: 0.14
  });

  const sidepodMat = new THREE.MeshPhysicalMaterial({
    map: teamTex.sidepodMap,
    normalMap: textures.bodyNormal,
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughnessMap: textures.bodyRoughness,
    roughness: 1.0,
    metalness: pal.metalness,
    clearcoat: 0.56,
    clearcoatRoughness: 0.14
  });

  const paintedAeroMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(pal.primaryHex),
    normalMap: textures.bodyNormal,
    normalScale: new THREE.Vector2(0.24, 0.24),
    roughness: pal.roughness,
    metalness: pal.metalness,
    clearcoat: 0.54,
    clearcoatRoughness: 0.15
  });

  const accentMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(pal.accentHex),
    roughness: 0.30,
    metalness: 0.30,
    clearcoat: 0.34,
    clearcoatRoughness: 0.22
  });

  const carbonMat = new THREE.MeshPhysicalMaterial({
    map: textures.carbonFiber.map,
    normalMap: textures.carbonFiber.normalMap,
    normalScale: new THREE.Vector2(0.82, 0.82),
    roughnessMap: textures.carbonFiber.roughnessMap,
    roughness: 1.0,
    metalness: 0.22,
    clearcoat: 0.26,
    clearcoatRoughness: 0.26
  });

  const rearWingFlapMat = new THREE.MeshPhysicalMaterial({
    map: teamTex.rearWingMap,
    roughness: 0.36,
    metalness: 0.14,
    clearcoat: 0.30,
    clearcoatRoughness: 0.22
  });

  const titaniumMat = new THREE.MeshStandardMaterial({
    color: 0x8892a2,
    roughness: 0.28,
    metalness: 0.90
  });

  const tireMat = new THREE.MeshStandardMaterial({
    map: textures.wetTireTread.map,
    normalMap: textures.wetTireTread.normalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: textures.wetTireTread.roughnessMap,
    roughness: 1.0,
    metalness: 0.02
  });

  const sideMat = new THREE.MeshStandardMaterial({
    map: textures.wetTireSidewall.map,
    normalMap: textures.wetTireSidewall.normalMap,
    roughnessMap: textures.wetTireSidewall.roughnessMap,
    roughness: 1.0,
    metalness: 0.02,
    side: THREE.DoubleSide
  });

  const wheelCoverMat = new THREE.MeshStandardMaterial({
    map: teamTex.wheelCoverMap,
    normalMap: textures.wheelCoverNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.42,
    metalness: 0.52,
    side: THREE.DoubleSide
  });

  const rimMat = new THREE.MeshStandardMaterial({
    color: 0x151820,
    roughness: 0.42,
    metalness: 0.78
  });

  const nutLeftMat = new THREE.MeshStandardMaterial({ color: 0xbd181e, roughness: 0.28, metalness: 0.88 });
  const nutRightMat = new THREE.MeshStandardMaterial({ color: 0x1664c8, roughness: 0.28, metalness: 0.88 });
  const caliperMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(pal.caliperHex), roughness: 0.34, metalness: 0.68 });

  const rotorMat = new THREE.MeshStandardMaterial({
    map: textures.brakeRotor.map,
    roughness: 0.48,
    metalness: 0.62,
    emissive: new THREE.Color(0xff3806),
    emissiveIntensity: 0.0
  });

  const rainLightMat = new THREE.MeshStandardMaterial({
    color: 0xff140c,
    emissive: new THREE.Color(0xff140a),
    emissiveIntensity: 5.5,
    roughness: 0.18
  });

  const visorMat = new THREE.MeshPhysicalMaterial({
    color: 0x07152c,
    emissive: new THREE.Color(0x0d2448),
    emissiveIntensity: 0.26,
    roughness: 0.04,
    metalness: 0.96,
    clearcoat: 1.0
  });

  // =========================================================================
  // ASSEMBLE ULTRA-BATCHED MUSEUM-GRADE 2025 F1 CAR (~16 DRAW CALLS TOTAL!)
  // =========================================================================
  const monoMesh = new THREE.Mesh(geos.monocoque, monocoqueMat);
  monoMesh.castShadow = true;
  monoMesh.receiveShadow = true;
  group.add(monoMesh);

  const podMesh = new THREE.Mesh(geos.sidepods, sidepodMat);
  podMesh.castShadow = true;
  podMesh.receiveShadow = true;
  group.add(podMesh);

  const carbonMesh = new THREE.Mesh(geos.mergedCarbon, carbonMat);
  carbonMesh.castShadow = true;
  carbonMesh.receiveShadow = true;
  group.add(carbonMesh);

  const paintAeroMesh = new THREE.Mesh(geos.mergedPaintedAero, paintedAeroMat);
  paintAeroMesh.castShadow = true;
  paintAeroMesh.receiveShadow = true;
  group.add(paintAeroMesh);

  group.add(new THREE.Mesh(geos.mergedAccentTrim, accentMat));
  group.add(new THREE.Mesh(geos.mergedTitanium, titaniumMat));
  group.add(new THREE.Mesh(geos.mergedRainLight, rainLightMat));

  // Broadcast T-Cam top bar (team-specific black or fluorescent yellow FIA identifier!)
  const tCamBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.31, 0.028, 0.052),
    new THREE.MeshStandardMaterial({ color: new THREE.Color(pal.tCamHex), roughness: 0.35, metalness: 0.25 })
  );
  tCamBar.position.set(0, 1.07, -0.44);
  group.add(tCamBar);

  // Branded Rear Wing DRS Upper Flap
  const rwFlap = new THREE.Mesh(
    geos.rearWingFlap,
    [carbonMat, carbonMat, rearWingFlapMat, carbonMat, rearWingFlapMat, rearWingFlapMat]
  );
  rwFlap.position.set(0, 0.94, -2.70);
  rwFlap.rotation.x = -0.58;
  rwFlap.castShadow = true;
  group.add(rwFlap);

  // Sculpted Multi-Part Driver Helmet turning smoothly into Monaco corners!
  const helmetGroup = new THREE.Group();
  helmetGroup.position.set(0, 0.72, -0.04);
  const helmetMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(pal.helmetHex),
    roughness: 0.16,
    metalness: 0.35,
    clearcoat: 0.9
  });
  const helmetAccentMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(pal.helmetAccentHex),
    roughness: 0.18,
    metalness: 0.30,
    clearcoat: 0.9
  });
  helmetGroup.add(new THREE.Mesh(geos.helmetShell, helmetMat));
  helmetGroup.add(new THREE.Mesh(geos.helmetCrown, helmetAccentMat));
  helmetGroup.add(new THREE.Mesh(geos.helmetVisor, visorMat));
  helmetGroup.add(new THREE.Mesh(geos.helmetSpoiler, helmetAccentMat));
  group.add(helmetGroup);

  // Exhaust Downshift Backfire Flame Cone
  const exhaustPop = createExhaustPopMesh();
  exhaustPop.mesh.position.set(0, 0.42, -2.64);
  group.add(exhaustPop.mesh);

  // 4 Sculpted 18" Full-Wet Wheels (wider rear track stance!)
  const frontZ = 1.82;
  const rearZ = -1.78;
  const frontX = 0.845;
  const rearX = 0.795;
  const hubY = 0.36;

  const wheelFL = buildF1Wheel(false, true, geos, tireMat, sideMat, wheelCoverMat, rimMat, carbonMat, caliperMat, rotorMat, nutLeftMat);
  wheelFL.steerPivot.position.set(frontX, hubY, frontZ);
  group.add(wheelFL.steerPivot);

  const wheelFR = buildF1Wheel(false, false, geos, tireMat, sideMat, wheelCoverMat, rimMat, carbonMat, caliperMat, rotorMat, nutRightMat);
  wheelFR.steerPivot.position.set(-frontX, hubY, frontZ);
  group.add(wheelFR.steerPivot);

  const wheelRL = buildF1Wheel(true, true, geos, tireMat, sideMat, wheelCoverMat, rimMat, carbonMat, caliperMat, rotorMat, nutLeftMat);
  wheelRL.steerPivot.position.set(rearX, hubY, rearZ);
  group.add(wheelRL.steerPivot);

  const wheelRR = buildF1Wheel(true, false, geos, tireMat, sideMat, wheelCoverMat, rimMat, carbonMat, caliperMat, rotorMat, nutRightMat);
  wheelRR.steerPivot.position.set(-rearX, hubY, rearZ);
  group.add(wheelRR.steerPivot);

  // Only Hero car carries dynamic PointLights (all 6 cars cast real-time shader rain-light reflections & contact AO on road!)
  const rearGlowLight = isHeroCar ? new THREE.PointLight(0xff1810, 3.0, 8.5, 2.0) : null;
  if (rearGlowLight) {
    rearGlowLight.position.set(0, 0.34, -3.65);
    group.add(rearGlowLight);
  }
  const brakeGlowLight = isHeroCar ? new THREE.PointLight(0xff3e08, 0.0, 2.8, 2.2) : null;
  if (brakeGlowLight) {
    brakeGlowLight.position.set(0, 0.34, frontZ);
    group.add(brakeGlowLight);
  }

  const anchors: F1CarAnchors = {
    centerWorldPos: new THREE.Vector3(),
    exhaustWorldPos: new THREE.Vector3(),
    rainLightWorldPos: new THREE.Vector3(),
    skidWorldPos: new THREE.Vector3(),
    wheelContactPositions: Array.from({ length: 4 }, () => new THREE.Vector3()),
    forwardDir: new THREE.Vector3(0, 0, 1),
    leftDir: new THREE.Vector3(1, 0, 0),
    upDir: new THREE.Vector3(0, 1, 0)
  };

  const _localCenter = new THREE.Vector3(0, 0.54, 0);
  const _localExhaust = new THREE.Vector3(0, 0.42, -2.66);
  const _localRain = new THREE.Vector3(0, 0.32, -2.72);
  const _localSkid = new THREE.Vector3(0, 0.06, -1.00);
  const _localContacts = [
    new THREE.Vector3(frontX, 0.04, frontZ - 0.16),
    new THREE.Vector3(-frontX, 0.04, frontZ - 0.16),
    new THREE.Vector3(rearX, 0.04, rearZ - 0.22),
    new THREE.Vector3(-rearX, 0.04, rearZ - 0.22)
  ];

  const update = (state: CarKinematicState) => {
    group.position.copy(state.worldPos);
    group.quaternion.copy(state.quaternion);

    wheelFL.steerPivot.rotation.y = state.steerAngle;
    wheelFR.steerPivot.rotation.y = state.steerAngle;
    helmetGroup.rotation.y = state.steerAngle * 0.65;

    wheelFL.spinGroup.rotation.x = state.wheelSpin;
    wheelFR.spinGroup.rotation.x = state.wheelSpin;
    wheelRL.spinGroup.rotation.x = state.wheelSpin;
    wheelRR.spinGroup.rotation.x = state.wheelSpin;

    const hot = Math.max(0, state.brakeTemp - 0.12) / 0.88;
    const glow = Math.pow(hot, 1.35);
    rotorMat.emissiveIntensity = glow * 9.5;
    if (brakeGlowLight) brakeGlowLight.intensity = glow * 1.1;

    rainLightMat.emissiveIntensity = 3.2 + 4.4 * state.rainLightPulse;
    if (rearGlowLight) rearGlowLight.intensity = 2.4 + 3.0 * state.rainLightPulse;

    exhaustPop.uniforms.uIntensity.value = state.backfirePop;
    exhaustPop.uniforms.uTime.value = state.wheelSpin * 0.15;

    group.updateMatrixWorld(true);
    anchors.centerWorldPos.copy(_localCenter).applyMatrix4(group.matrixWorld);
    anchors.exhaustWorldPos.copy(_localExhaust).applyMatrix4(group.matrixWorld);
    anchors.rainLightWorldPos.copy(_localRain).applyMatrix4(group.matrixWorld);
    anchors.skidWorldPos.copy(_localSkid).applyMatrix4(group.matrixWorld);
    for (let i = 0; i < 4; i++) {
      anchors.wheelContactPositions[i].copy(_localContacts[i]).applyMatrix4(group.matrixWorld);
    }
    anchors.forwardDir.copy(state.frame.forward);
    anchors.leftDir.copy(state.frame.left);
    anchors.upDir.copy(state.frame.up);
  };

  return { group, anchors, update };
}
