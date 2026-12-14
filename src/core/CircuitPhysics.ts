import * as THREE from 'three';
import { clamp, lerp, smoothstep } from './SeededRandom';

export const DURATION = 45.0;
export const CAR_COUNT = 6;
export const ROAD_WIDTH = 13.0;          // Authentic Monaco wet street circuit width
export const ROAD_HALF_W = ROAD_WIDTH * 0.5;

// TRUE 1:1 METRIC MONACO CIRCUIT LANDMARKS (~3,150m real Circuit de Monaco scale -> 1m/s = 1.0m on track!)
export const TUNNEL_START_S = 510.0;     // Portier sweep diving into Larvotto Tunnel (t ≈ 7.3s)
export const TUNNEL_END_S = 1220.0;      // 710m curved illuminated Larvotto Tunnel (~8.9s flat-out at 305 km/h!)
export const CHICANE_APEX_S = 1775.0;    // Nouvelle Chicane heavy braking (307 -> 85 km/h) & apex kerb (t ≈ 24.6s!)
export const HARBOR_START_S = 1835.0;    // Port Hercule Superyacht harborfront straight (t ≈ 26.6s!)
export const SWIM_POOL_S = 2460.0;       // High-speed Swimming Pool S-chicane kerbs (t ≈ 37.4s!)
export const FINISH_LINE_S = 2860.0;     // Grand illuminated Monaco Start/Finish Gantry (t ≈ 43.8s!)

export type F1TeamId = 'scuderia' | 'veloce' | 'papaya' | 'silver' | 'emerald' | 'alpine';

export const GRID_TEAMS: readonly F1TeamId[] = [
  'scuderia', // #16 Hero Crimson Rosso Corsa (charges P4 -> P1 across Monaco!)
  'veloce',   // #1  Midnight Navy / Red / Gold (Race Leader battled wheel-to-wheel at Port Hercule & Photo Finish!)
  'papaya',   // #4  Papaya Orange & Raw Carbon (Out-braked side-by-side at Nouvelle Chicane!)
  'silver',   // #44 Brushed Silver / Obsidian & Petronas Teal (Overtaken at 300 km/h inside Larvotto Tunnel!)
  'emerald',  // #14 British Racing Emerald & Lime (Hunting tightly through the Portier spray!)
  'alpine'    // #10 Electric Cobalt Blue & Magenta Carbon (Charging through the 6-car pack!)
] as const;

export interface TrackFrame {
  s: number;
  u: number;
  pos: THREE.Vector3;
  forward: THREE.Vector3; // Local +Z (track tangent)
  up: THREE.Vector3;      // Local +Y
  left: THREE.Vector3;    // Local +X = cross(up, forward) -> guaranteed right-handed det = +1! (+X = Hillside, -X = Sea/Yachts!)
  curvature: number;      // Signed turning curvature (rad/m, + = left turn, - = right turn)
  inTunnel: number;       // 0 = pouring rain outside, 1 = dry/damp sheltered inside concrete tunnel
}

export interface CarKinematicState {
  carIndex: number;
  team: F1TeamId;
  s: number;
  lateralOffset: number;  // + = left toward hillside, - = right toward sea/yachts
  speed: number;          // True 1:1 metric speed (m/s)
  kmh: number;
  rpm: number;            // 6,800 .. 17,400 screaming V10 RPM
  gear: number;           // 2 .. 8
  throttle: number;       // 0 .. 1
  brake: number;          // 0 .. 1
  brakeTemp: number;      // 0 .. 1 glowing carbon-ceramic rotor heat
  lockupSmoke: number;    // 0 .. 1 front tire wet lockup vapor under threshold braking!
  steerAngle: number;     // Front wheel angle (includes real countersteer during wet oversteer!)
  yawSlip: number;        // True rear-end oversteer slip angle relative to velocity vector!
  pitchDive: number;      // Spring-damped longitudinal suspension dive/squat (radians)
  bodyRoll: number;       // True physical lateral weight-transfer body roll (radians)
  heaveBounce: number;    // Physical vertical suspension compression + kerb rumble bounce (meters)
  wheelSpin: number;      // EXACT physical cumulative wheel angle = s / R_wheel (zero sliding!)
  sparkIntensity: number; // Titanium skid-block sparks at high aero downforce + kerb strikes!
  backfirePop: number;    // 0 .. 1 exhaust overrun flame pop during violent downshifts
  rainLightPulse: number; // Authentic rapid FIA flashing rear rain light
  inTunnel: number;       // 0 .. 1
  frame: TrackFrame;
  worldPos: THREE.Vector3;
  velocity: THREE.Vector3; // TRUE 3D metric world velocity vector (m/s) for ballistic sparks & Doppler audio!
  quaternion: THREE.Quaternion; // Aligned to TRUE velocity heading + slip/pitch/roll (ZERO crab-walking!)
}

export interface RaceState {
  time: number;
  cars: CarKinematicState[];
  hero: CarKinematicState;
  rival: CarKinematicState;
  closestPackDist: number;
  closestPackSpeedDiff: number;
  rainIntensity: number;  // 0.0 (dry night 0..27s) -> 1.0 (sudden Monaco cloudburst 27..45s!)
  roadWetness: number;    // 0.0 (dry tarmac 0..28s) -> 1.0 (soaked mirror puddles 28..45s!)
  lightningFlash: number;
  exposure: number;
}

/**
 * True 1:1 Metric Monaco Street Circuit Spline (~2,720m real-scale course):
 *  - Portier sweeping entry (0..470m) -> 640m Curved Larvotto Concrete Tunnel (470..1110m)
 *  - Steep Downhill Braking Zone (1110..1460m) -> Tight Nouvelle Chicane S-Bend (1460..1555m)
 *  - Port Hercule Superyacht Waterfront Straight & Tabac (1555..2010m)
 *  - Fast Swimming Pool S-Chicane (2010..2190m) -> Start/Finish Straight & Gantry (2430m..2720m)
 * Ultra-dense 6,000-segment arc-length LUT (~0.45m/bin) guarantees buttery zero-jitter derivatives!
 */
export class MonacoTrack {
  public readonly curve: THREE.CatmullRomCurve3;
  public readonly totalLength: number;

  constructor() {
    const pts: THREE.Vector3[] = [
      // Pre-entry run-in (-120m -> 0m) so track & cars extend cleanly behind camera at t = 0
      new THREE.Vector3(-74, 15.6, -120),
      new THREE.Vector3(-62, 14.8,    0),
      // Portier coastal boulevard curving gracefully toward the Larvotto Tunnel mouth (s ≈ 510m)
      new THREE.Vector3(-44, 13.6,  160),
      new THREE.Vector3(-24, 12.4,  330),
      new THREE.Vector3(  0, 11.4,  495),   // TUNNEL ENTRY (~510m)
      // Iconic 710m Curved Larvotto Concrete Tunnel sweeping right along the Mediterranean cliff!
      new THREE.Vector3( 32, 10.6,  680),
      new THREE.Vector3( 60,  9.9,  870),
      new THREE.Vector3( 66,  9.1, 1055),
      new THREE.Vector3( 52,  7.9, 1215),   // TUNNEL EXIT (~1220m) -> fast downhill blast!
      // Steep Downhill Braking Straight into Nouvelle Chicane (1220..1740m)
      new THREE.Vector3( 34,  5.6, 1400),
      new THREE.Vector3( 18,  3.6, 1580),
      new THREE.Vector3(  8,  2.7, 1715),
      // Iconic Nouvelle Chicane (sharp Left -> Right harborfront S-bend at s ≈ 1775m!)
      new THREE.Vector3( 26,  2.6, 1770),   // Chicane Left Apex (~1775m)
      new THREE.Vector3( 12,  2.6, 1835),   // Chicane Right Exit onto Port Hercule (~1835m)!
      // Port Hercule Mega-Yacht Harborfront Straight & Tabac Corner (1835..2420m)
      new THREE.Vector3( 14,  2.6, 2020),
      new THREE.Vector3( 24,  2.6, 2210),   // Tabac sweeping corner
      new THREE.Vector3( 18,  2.6, 2380),
      // Iconic High-Speed Swimming Pool S-Chicane (s ≈ 2460m!)
      new THREE.Vector3(  2,  2.6, 2455),   // Swimming Pool right-left flick
      new THREE.Vector3( 20,  2.6, 2535),
      new THREE.Vector3( 14,  2.6, 2655),
      // Final full-throttle sprint under the glowing Monaco Start/Finish Gantry (s ≈ 2860m)!
      new THREE.Vector3( 12,  2.6, 2855),
      new THREE.Vector3( 10,  2.6, 3040),
      new THREE.Vector3(  8,  2.6, 3220)
    ];

    this.curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.45);
    this.curve.arcLengthDivisions = 7200;
    this.totalLength = this.curve.getLength();
  }

  public sampleAtS(s: number, out?: TrackFrame): TrackFrame {
    const clampedS = clamp(s, 1.0, this.totalLength - 1.0);
    const u = clampedS / this.totalLength;
    const uPrev = clamp((clampedS - 5.0) / this.totalLength, 0, 1);
    const uNext = clamp((clampedS + 5.0) / this.totalLength, 0, 1);

    const pos = out ? out.pos : new THREE.Vector3();
    const fwd = out ? out.forward : new THREE.Vector3();
    const up = out ? out.up : new THREE.Vector3();
    const left = out ? out.left : new THREE.Vector3();

    this.curve.getPointAt(u, pos);
    this.curve.getTangentAt(u, fwd).normalize();

    const tPrev = this.curve.getTangentAt(uPrev).normalize();
    const tNext = this.curve.getTangentAt(uNext).normalize();
    // Positive crossY = left turn (+left), Negative = right turn (-left)
    const crossY = tPrev.z * tNext.x - tPrev.x * tNext.z;
    const curvature = clamp(crossY / 10.0, -0.045, 0.045);

    up.set(0, 1, 0);
    left.crossVectors(up, fwd).normalize();
    up.crossVectors(fwd, left).normalize();

    const inTunnel =
      smoothstep(TUNNEL_START_S - 8.0, TUNNEL_START_S + 10.0, clampedS) *
      (1.0 - smoothstep(TUNNEL_END_S - 10.0, TUNNEL_END_S + 8.0, clampedS));

    if (out) {
      out.s = clampedS;
      out.u = u;
      out.curvature = curvature;
      out.inTunnel = inTunnel;
      return out;
    }
    return { s: clampedS, u, pos, forward: fwd, up, left, curvature, inTunnel };
  }
}

function samplePiecewise(keys: Array<[number, number]>, t: number): number {
  const ct = clamp(t, 0, DURATION);
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, v0] = keys[i];
    const [t1, v1] = keys[i + 1];
    if (ct >= t0 && ct <= t1) {
      return lerp(v0, v1, smoothstep(t0, t1, ct));
    }
  }
  return keys[keys.length - 1][1];
}

/**
 * True 1:1 Metric Speed Profile (m/s) calibrated so exact integral ∫v(t)dt hits EVERY Monaco landmark!
 *  - t =  0.0s -> s =   75m (Portier exit accelerating hard at 175 -> 265 km/h)
 *  - t =  7.8s -> s ≈  470m (BLASTS INTO LARVOTTO TUNNEL AT 272 km/h!)
 *  - t = 14.2s -> s ≈  990m (Deep inside curved Larvotto Tunnel hitting 303 km/h!)
 *  - t = 15.8s -> s ≈ 1110m (EXPLODES OUT OF TUNNEL EXIT INTO POURING RAIN AT 306 km/h!)
 *  - t = 21.0..25.8s -> s ≈ 1430..1535m (VIOLENT 4.8G BRAKING 306 -> 84 km/h INTO NOUVELLE CHICANE!)
 *  - t = 28.5..35.5s -> s ≈ 1620..2020m (EXPLOSIVE ACCELERATION PAST PORT HERCULE SUPERYACHTS 130 -> 265 km/h!)
 *  - t = 36.5..39.5s -> s ≈ 2050..2190m (HIGH-SPEED SWIMMING POOL S-CHICANE KERB FLICK 265 -> 175 -> 215 km/h!)
 *  - t = 42.5..44.5s -> s ≈ 2380..2530m (FLAT-OUT PHOTO-FINISH BLAST UNDER GLOWING 2430m MONACO GANTRY AT 295 km/h!)
 */
const HERO_SPEED_KEYS: Array<[number, number]> = [
  [0.0,  47.0],
  [3.5,  58.0],
  [7.8,  74.5],
  [12.0, 82.0],
  [15.8, 85.2], // 307 km/h exiting Larvotto Tunnel!
  [19.2, 85.5], // Peak speed before Nouvelle Chicane braking board!
  [21.6, 60.0], // Heavy threshold braking!
  [23.6, 30.0],
  [24.8, 23.5], // 85 km/h Nouvelle Chicane tight apex!
  [26.4, 34.0], // Wet traction fight on chicane exit!
  [30.5, 58.0], // Accelerating hard along Port Hercule yachts!
  [35.2, 73.0], // 263 km/h approaching Swimming Pool S!
  [37.2, 52.0], // Dab of brakes flicking into Swimming Pool kerbs!
  [38.8, 49.0],
  [41.8, 69.0],
  [45.0, 82.5]  // 297 km/h across Finish Gantry!
];

function sampleHeroSpeed(t: number): number {
  return samplePiecewise(HERO_SPEED_KEYS, t);
}

/**
 * Independent Human-Driven Rival Longitudinal Offsets deltaS(t) (meters along true 1:1 spline!).
 * Each driver has DIFFERENT braking timing, slipstream draft surge, and corner-exit traction
 * so the 6 cars surge, compress under braking, fan out, and battle organically (ZERO robotic lockstep!):
 *  - Braking compression: cars bunch tightly together under heavy braking into Nouvelle Chicane (t=21..25s)!
 *  - Traction stretch: cars with better wet traction surge ahead cleanly out of Chicane & Swimming Pool!
 */
const RIVAL_DELTA_S_KEYS: Array<Array<[number, number]>> = [
  // 0: Hero #16 Scuderia Rosso Corsa
  [[0, 0], [45, 0]],
  // 1: #1 Veloce Navy/Red/Gold (Race Leader -> defends inside Portier/Tunnel -> compressed at Chicane -> wheel-to-wheel at Port Hercule -> photo finish!)
  [
    [0.0,  26.0],
    [6.5,  22.5],
    [13.5, 17.5],
    [19.0, 15.0],
    [24.4,  8.5], // Braking compression!
    [28.5,  6.2],
    [33.5,  2.8], // Wheel-to-wheel along Port Hercule Superyachts!
    [38.0,  2.4], // Fighting side-by-side through Swimming Pool S!
    [42.2,  1.6], // Neck-and-neck approaching Monaco Finish Gantry!
    [44.2, -2.2], // #16 edges ahead across the checkered line!
    [45.0, -3.5]
  ],
  // 2: #4 Papaya Orange/Carbon (P2 -> brakes slightly early into Chicane -> out-braked side-by-side by #16 -> fights back to P3!)
  [
    [0.0,  16.5],
    [7.5,  13.5],
    [13.5,  9.5],
    [19.2,  7.2],
    [23.2,  2.6], // Braking early -> #16 dives inside!
    [24.8,  0.4], // DEAD SIDE-BY-SIDE AT NOUVELLE CHICANE APEX!
    [27.8, -5.8], // #16 gets better wet exit traction!
    [33.5, -5.5], // Hunting right behind #16 & #1 past yachts!
    [38.5, -5.2],
    [42.2, -4.8], // 3-car photo finish!
    [45.0, -6.4]
  ],
  // 3: #44 Apex GP Silver/Teal (P3 -> overtaken at 300 km/h in Larvotto Tunnel slipstream -> hunts right behind Chicane duel!)
  [
    [0.0,   9.8],
    [6.0,   8.2],
    [11.2,  3.2],
    [13.8, -0.6], // #16 blasts past #44 side-by-side at 298 km/h inside Larvotto Tunnel!
    [18.8, -7.2],
    [24.4, -7.5], // Compressed right behind Chicane battle!
    [33.5, -13.0],
    [42.2, -12.5],
    [45.0, -14.8]
  ],
  // 4: #14 Britannia Emerald/Lime (P5 -> charging inches off #16's spray in Portier & Chicane!)
  [
    [0.0,  -8.4],
    [5.5,  -7.8],
    [13.5, -11.5],
    [19.5, -15.0],
    [24.4, -14.2],
    [33.5, -20.5],
    [42.2, -20.0],
    [45.0, -22.5]
  ],
  // 5: #10 Riviera Alpine Cobalt (P6 -> tail of the furious 6-car pack!)
  [
    [0.0,  -16.2],
    [5.5,  -15.4],
    [13.5, -20.2],
    [24.4, -21.8],
    [33.5, -28.5],
    [42.2, -27.8],
    [45.0, -30.5]
  ]
];

/**
 * Authentic Human Racing-Line Lateral Trajectories (+X = hillside left, -X = sea/yachts right)
 * Includes real outside -> inside-apex kerb clip -> wide exit sweeps AND clean >= 3.0m overtake separation!
 */
const CAR_LAT_KEYS: Array<Array<[number, number]>> = [
  // 0: Hero #16 (Outside-in Portier -> Left slipstream pass in Tunnel -> Deep inside-left Chicane kerb clip -> Harbor battle -> Swimming Pool kerb flick -> Finish!)
  [
    [0.0,   0.8],
    [5.2,   1.6],
    [8.2,  -0.6], // Hugs right apex entering curved Tunnel
    [11.5,  2.1], // Pulls decisively LEFT out of #44's spray inside Tunnel!
    [16.5,  2.2],
    [19.5,  1.2],
    [22.4,  2.5], // Commits inside-left braking into Nouvelle Chicane!
    [24.8,  3.8], // CLIPS THE LEFT RED-WHITE CHICANE APEX KERB!
    [26.6, -2.6], // Cuts tight across right exit kerb onto Port Hercule!
    [30.5,  1.5], // Sets up left-center alongside #1 past Superyachts
    [35.5,  1.8],
    [37.4, -3.2], // Clips Swimming Pool right apex kerb!
    [39.2,  2.4], // Snaps left over Swimming Pool exit kerb!
    [42.2, -1.7], // Blasts right-center side-by-side with #1 toward Finish Gantry!
    [45.0, -1.2]
  ],
  // 1: #1 Veloce Navy (Takes classic Monaco racing line -> defends outside-right past Port Hercule Superyachts -> inside left at Finish!)
  [
    [0.0,  -0.8],
    [7.5,  -1.4],
    [13.5,  0.4],
    [19.0, -0.8],
    [23.8,  3.2], // Clips Chicane left apex ahead of battle
    [26.2, -2.4],
    [30.0, -2.1], // Seaside lane right in front of Superyachts!
    [35.8, -2.1],
    [37.8,  2.2],
    [40.2,  1.8],
    [42.5,  1.9],
    [45.0,  2.0]
  ],
  // 2: #4 Papaya (Forced slightly wide outside-right at Nouvelle Chicane braking -> charges right behind #16 & #1!)
  [
    [0.0,   1.5],
    [8.5,   1.8],
    [14.5, -1.2],
    [21.2, -2.2], // Holds outside-right braking line while #16 dives inside!
    [24.8, -1.6], // Wide outside arc through Chicane!
    [27.8, -2.0],
    [33.5, -1.9],
    [38.2,  1.6],
    [42.2,  0.2],
    [45.0,  0.1]
  ],
  // 3: #44 Apex GP Silver (Defends right line through Larvotto Tunnel while #16 blasts past on the left!)
  [
    [0.0,  -2.0],
    [7.8,  -2.2],
    [13.8, -2.1],
    [19.0, -1.8],
    [24.4, -1.5],
    [33.5, -1.9],
    [42.2,  1.8],
    [45.0,  1.9]
  ],
  // 4: #14 Britannia Emerald (Hunts right-rear in Portier -> switches left in Tunnel -> wide Chicane chase!)
  [
    [0.0,  -1.9],
    [5.5,  -1.7],
    [12.5,  1.9],
    [24.4,  2.1],
    [33.5,  0.5],
    [42.2, -2.0],
    [45.0, -1.9]
  ],
  // 5: #10 Riviera Alpine (Left-rear of pack in Portier -> right in Tunnel -> chasing hard!)
  [
    [0.0,   2.2],
    [5.5,   2.1],
    [13.5, -1.9],
    [24.4, -2.2],
    [33.5,  2.1],
    [42.2,  0.3],
    [45.0,  0.4]
  ]
];

const TABLE_SAMPLES = 1800; // 40 Hz pre-integrated exact 2nd-order physics & suspension tables!
const heroSTable = new Float32Array(TABLE_SAMPLES + 1);
const carBrakeTempTables: Float32Array[] = Array.from({ length: CAR_COUNT }, () => new Float32Array(TABLE_SAMPLES + 1));
const carPitchTables: Float32Array[] = Array.from({ length: CAR_COUNT }, () => new Float32Array(TABLE_SAMPLES + 1));
const carRollTables: Float32Array[] = Array.from({ length: CAR_COUNT }, () => new Float32Array(TABLE_SAMPLES + 1));
const carHeaveTables: Float32Array[] = Array.from({ length: CAR_COUNT }, () => new Float32Array(TABLE_SAMPLES + 1));

function sampleCarDeltaS(carIdx: number, t: number): number {
  return samplePiecewise(RIVAL_DELTA_S_KEYS[carIdx], t);
}

/** True 1:1 metric instantaneous speed (m/s) matching exact ds/dt! */
function sampleCarSpeed(carIdx: number, t: number): number {
  const baseV = sampleHeroSpeed(t);
  if (carIdx === 0) return baseV;
  const eps = 0.04;
  const t0 = Math.max(0, t - eps);
  const t1 = Math.min(DURATION, t + eps);
  const dDeltaSdt = (sampleCarDeltaS(carIdx, t1) - sampleCarDeltaS(carIdx, t0)) / Math.max(0.0001, t1 - t0);
  return clamp(baseV + dDeltaSdt, 18.0, 92.0);
}

/** Organic subtle human micro-weave & wet road-imperfection drift so cars never look welded to rails! */
function sampleCarLateral(carIdx: number, t: number): number {
  const base = samplePiecewise(CAR_LAT_KEYS[carIdx], t);
  // Subtle organic driver steering adjustments (different phase/period per driver, quiet during tight overtakes!)
  const micro =
    Math.sin(t * (1.35 + carIdx * 0.21) + carIdx * 1.9) * 0.14 +
    Math.sin(t * (2.85 + carIdx * 0.37) + carIdx * 4.1) * 0.05;
  return clamp(base + micro, -4.4, 4.4);
}

let tablesBuilt = false;
function buildPhysicsTables(track: MonacoTrack): void {
  if (tablesBuilt) return;
  tablesBuilt = true;
  const dt = DURATION / TABLE_SAMPLES;
  let sH = 75.0; // Exact Portier start calibrated so all 5 landmarks align with true 1:1 metric speed!

  const bt = new Float32Array(CAR_COUNT).fill(0.04);
  // 2nd-order damped spring suspension states (pos & vel) per car for pitch, roll & vertical heave!
  const pPos = new Float32Array(CAR_COUNT);
  const pVel = new Float32Array(CAR_COUNT);
  const rPos = new Float32Array(CAR_COUNT);
  const rVel = new Float32Array(CAR_COUNT);
  const hPos = new Float32Array(CAR_COUNT);
  const hVel = new Float32Array(CAR_COUNT);

  const tmpFr = track.sampleAtS(75.0);

  for (let i = 0; i <= TABLE_SAMPLES; i++) {
    const t = i * dt;
    heroSTable[i] = sH;

    for (let c = 0; c < CAR_COUNT; c++) {
      carBrakeTempTables[c][i] = bt[c];
      carPitchTables[c][i] = pPos[c];
      carRollTables[c][i] = rPos[c];
      carHeaveTables[c][i] = hPos[c];

      const sC = clamp(sH + sampleCarDeltaS(c, t), 5.0, track.totalLength - 5.0);
      const v0 = sampleCarSpeed(c, t);
      const v1 = sampleCarSpeed(c, Math.min(DURATION, t + dt));
      const accel = (v1 - v0) / dt; // True longitudinal acceleration (m/s^2)!
      const decel = Math.max(0, -accel);
      const brake = clamp(decel / 22.0, 0, 1);

      // Authentic carbon-ceramic brake thermal integration
      bt[c] = clamp(bt[c] + brake * dt * 2.5 - (0.36 + v0 * 0.004) * dt * bt[c], 0.02, 1.0);

      // True lateral G-force = v^2 * curvature + d2(lat)/dt2
      track.sampleAtS(sC, tmpFr);
      const lat0 = sampleCarLateral(c, Math.max(0, t - dt));
      const lat1 = sampleCarLateral(c, t);
      const lat2 = sampleCarLateral(c, Math.min(DURATION, t + dt));
      const latAccel = (lat2 - 2 * lat1 + lat0) / (dt * dt);
      const totalLatG = clamp((v0 * v0 * tmpFr.curvature + latAccel) / 9.81, -4.5, 4.5);

      // 2nd-order stiff F1 pushrod suspension ODE (k = 180, zeta = 18 -> snappy physical weight transfer, zero stiff rail!)
      const targetPitch = clamp(-accel * 0.00145, -0.014, 0.032);
      pVel[c] += ((targetPitch - pPos[c]) * 180.0 - pVel[c] * 18.0) * dt;
      pPos[c] += pVel[c] * dt;

      const targetRoll = clamp(-totalLatG * 0.012, -0.048, 0.048);
      rVel[c] += ((targetRoll - rPos[c]) * 165.0 - rVel[c] * 16.5) * dt;
      rPos[c] += rVel[c] * dt;

      // High-speed aerodynamic downforce squat (-2.5cm at 300 km/h) + REAL KERB STRIKE BOUNCE when clipping |lat| > 3.1m!
      const aeroSquat = -0.026 * clamp((v0 / 85.0) * (v0 / 85.0), 0, 1);
      const onKerb = smoothstep(3.0, 3.85, Math.abs(lat1));
      const kerbRumble = onKerb * (0.024 + 0.018 * Math.sin(sC * 3.8));
      const roadBump = Math.sin(sC * 0.31 + c * 1.7) * 0.006 * clamp(v0 / 60.0, 0, 1);
      const targetHeave = aeroSquat + kerbRumble + roadBump;
      hVel[c] += ((targetHeave - hPos[c]) * 240.0 - hVel[c] * 18.0) * dt;
      hPos[c] += hVel[c] * dt;
    }

    // TRUE 1:1 METRIC INTEGRATION (ds = v * dt — ZERO artificial 0.50 scaling!)
    sH += sampleHeroSpeed(t) * dt;
  }
}

function lookupTable(table: Float32Array, t: number): number {
  const f = clamp(t / DURATION, 0, 1) * TABLE_SAMPLES;
  const i0 = Math.min(TABLE_SAMPLES - 1, Math.floor(f));
  const frac = f - i0;
  return lerp(table[i0], table[i0 + 1], frac);
}

function computeGearAndRPM(speedMs: number, brake: number): { gear: number; rpm: number } {
  const kmh = speedMs * 3.6;
  const tops = [0, 78, 118, 158, 198, 236, 268, 294, 330];
  let gear = 2;
  for (let g = 2; g <= 8; g++) {
    if (kmh <= tops[g]) {
      gear = g;
      break;
    }
    gear = 8;
  }
  const low = tops[gear - 1] * 0.72;
  const high = tops[gear];
  const frac = clamp((kmh - low) / Math.max(15, high - low), 0, 1);
  const blip = brake > 0.35 ? Math.pow(Math.max(0, Math.sin(frac * Math.PI * 3.0)), 6.0) * 1500 : 0;
  const rpm = clamp(7600 + frac * 9400 + blip, 6800, 17400);
  return { gear, rpm };
}

const _basisMat = new THREE.Matrix4();
const _yawQuat = new THREE.Quaternion();
const _pitchQuat = new THREE.Quaternion();
const _rollQuat = new THREE.Quaternion();
const _yAxis = new THREE.Vector3(0, 1, 0);
const _xAxis = new THREE.Vector3(1, 0, 0);
const _zAxis = new THREE.Vector3(0, 0, 1);
const _pPrev = new THREE.Vector3();
const _pNext = new THREE.Vector3();
const _trueFwd = new THREE.Vector3();
const _trueLeft = new THREE.Vector3();
const _trueUp = new THREE.Vector3();
const _frTmp = {
  s: 0,
  u: 0,
  pos: new THREE.Vector3(),
  forward: new THREE.Vector3(),
  up: new THREE.Vector3(),
  left: new THREE.Vector3(),
  curvature: 0,
  inTunnel: 0
};

function evaluateWorldPosAt(track: MonacoTrack, carIndex: number, t: number, outPos: THREE.Vector3): void {
  const sH = lookupTable(heroSTable, t);
  const sC = clamp(sH + sampleCarDeltaS(carIndex, t), 4.0, track.totalLength - 4.0);
  const lat = sampleCarLateral(carIndex, t);
  track.sampleAtS(sC, _frTmp);
  outPos.copy(_frTmp.pos).addScaledVector(_frTmp.left, lat);
}

function evaluateSingleCar(
  track: MonacoTrack,
  t: number,
  carIndex: number,
  heroS: number,
  rainIntensity: number,
  roadWetness: number,
  out?: CarKinematicState
): CarKinematicState {
  const s = clamp(heroS + sampleCarDeltaS(carIndex, t), 4.0, track.totalLength - 4.0);
  const speed = sampleCarSpeed(carIndex, t);
  const speedNext = sampleCarSpeed(carIndex, Math.min(DURATION, t + 0.06));
  const accel = (speedNext - speed) / 0.06;
  const brake = clamp(-accel / 22.0, 0, 1);
  const throttle = brake > 0.12 ? 0.0 : clamp(0.45 + accel / 14.0, 0.15, 1.0);
  const brakeTemp = lookupTable(carBrakeTempTables[carIndex], t);
  const pitchDive = lookupTable(carPitchTables[carIndex], t);
  const bodyRoll = lookupTable(carRollTables[carIndex], t);
  const heaveBounce = lookupTable(carHeaveTables[carIndex], t);
  const { gear, rpm } = computeGearAndRPM(speed, brake);

  const frame = track.sampleAtS(s, out?.frame);
  const lateralOffset = sampleCarLateral(carIndex, t);

  // TRUE 3D WORLD POSITION + EXACT VELOCITY VECTOR V(t) = (P(t+dt) - P(t-dt)) / (2*dt)!
  // Eliminates ALL robotic crab-walking: the chassis ALWAYS points along its true motion vector!
  const epsT = 0.04;
  const t0 = Math.max(0, t - epsT);
  const t1 = Math.min(DURATION, t + epsT);
  evaluateWorldPosAt(track, carIndex, t0, _pPrev);
  evaluateWorldPosAt(track, carIndex, t1, _pNext);

  const worldPos = out ? out.worldPos : new THREE.Vector3();
  worldPos.copy(frame.pos).addScaledVector(frame.left, lateralOffset);
  worldPos.y += heaveBounce; // Physical aero squat + kerb strike hop!

  const velocity = out ? out.velocity : new THREE.Vector3();
  velocity.subVectors(_pNext, _pPrev).divideScalar(Math.max(0.001, t1 - t0));

  _trueFwd.copy(velocity);
  if (_trueFwd.lengthSq() < 0.01) _trueFwd.copy(frame.forward);
  else _trueFwd.normalize();

  _trueUp.set(0, 1, 0);
  _trueLeft.crossVectors(_trueUp, _trueFwd).normalize();
  _trueUp.crossVectors(_trueFwd, _trueLeft).normalize();

  // REAL OVERSTEER SLIP & COUNTERSTEERING (tight dry grip early -> dramatic wet oversteer snap through Swimming Pool once cloudburst soaks track!)
  const wetSnap =
    (1.0 - frame.inTunnel) *
    throttle *
    (Math.exp(-Math.pow((t - 26.3) / 0.85, 2.0)) * (0.30 + 0.85 * roadWetness) * (carIndex === 0 ? 1.15 : 0.75) +
     Math.exp(-Math.pow((t - 38.6) / 0.80, 2.0)) * (0.25 + 1.05 * roadWetness));
  const baseSlip = frame.curvature * speed * (0.011 + 0.010 * roadWetness) * (1.0 - 0.55 * frame.inTunnel);
  const yawSlip = clamp(baseSlip + Math.sign(frame.curvature || 1) * wetSnap * 0.075, -0.11, 0.11);

  // Front wheels turn cleanly into corners AND visibly countersteer opposite to rear oversteer snap!
  const latVel = (sampleCarLateral(carIndex, Math.min(DURATION, t + 0.12)) - lateralOffset) / 0.12;
  const steerAngle = clamp(
    frame.curvature * 10.5 + (latVel / Math.max(15, speed)) * 1.4 - yawSlip * 1.35,
    -0.36,
    0.36
  );

  // Dry front-tire threshold braking lockup smoke puff into Nouvelle Chicane (21..25s) & damp lockup!
  const lockupSmoke =
    (1.0 - frame.inTunnel) *
    smoothstep(0.66, 0.95, brake) *
    (0.45 + 0.55 * Math.sin(t * 14.0 + carIndex * 2.1));

  // EXACT 1:1 PHYSICAL WHEEL SPIN: theta = s / R_wheel (R = 0.36m -> ZERO tire slipping on road!)
  const wheelSpin = s / 0.36;

  // Titanium floor plank sparks erupt at high aero compression (> 210 km/h) + kerb strikes!
  const highSpeed = smoothstep(56.0, 76.0, speed);
  const kerbHit = smoothstep(3.1, 3.8, Math.abs(lateralOffset));
  const bumpWave = Math.pow(0.5 + 0.5 * Math.sin(s * 0.16 + carIndex * 1.45), 1.5);
  const sparkIntensity = clamp(highSpeed * (0.45 + 0.55 * bumpWave) + kerbHit * 0.85, 0, 1.2);

  // Exhaust overrun flame pops during violent downshifts
  const popOsc = Math.pow(Math.max(0, Math.sin(t * 28.0 + carIndex * 1.35)), 10.0);
  const backfirePop = brake > 0.36 ? popOsc * brake : 0.0;

  // Authentic FIA rear light: subtle steady harvesting glow in dry night -> rapid 4 Hz bright strobe once rain hits!
  const strobe = Math.sin(t * 25.0 + carIndex * 1.15) > -0.15 ? 1.0 : 0.14;
  const rainLightPulse = lerp(0.32 + 0.18 * brake, 0.42 + 0.58 * strobe, Math.max(rainIntensity, frame.inTunnel * 0.65));

  // Chassis quaternion aligned to TRUE VELOCITY HEADING + physical slip + spring-damped pitch dive & body roll!
  _basisMat.makeBasis(_trueLeft, _trueUp, _trueFwd);
  const quat = out ? out.quaternion : new THREE.Quaternion();
  quat.setFromRotationMatrix(_basisMat);

  if (Math.abs(yawSlip) > 0.0004) {
    _yawQuat.setFromAxisAngle(_yAxis, yawSlip);
    quat.multiply(_yawQuat);
  }
  if (Math.abs(pitchDive) > 0.0004) {
    _pitchQuat.setFromAxisAngle(_xAxis, pitchDive);
    quat.multiply(_pitchQuat);
  }
  if (Math.abs(bodyRoll) > 0.0004) {
    _rollQuat.setFromAxisAngle(_zAxis, bodyRoll);
    quat.multiply(_rollQuat);
  }

  if (out) {
    out.carIndex = carIndex;
    out.team = GRID_TEAMS[carIndex];
    out.s = s;
    out.lateralOffset = lateralOffset;
    out.speed = speed;
    out.kmh = speed * 3.6;
    out.rpm = rpm;
    out.gear = gear;
    out.throttle = throttle;
    out.brake = brake;
    out.brakeTemp = brakeTemp;
    out.lockupSmoke = lockupSmoke;
    out.steerAngle = steerAngle;
    out.yawSlip = yawSlip;
    out.pitchDive = pitchDive;
    out.bodyRoll = bodyRoll;
    out.heaveBounce = heaveBounce;
    out.wheelSpin = wheelSpin;
    out.sparkIntensity = sparkIntensity;
    out.backfirePop = backfirePop;
    out.rainLightPulse = rainLightPulse;
    out.inTunnel = frame.inTunnel;
    return out;
  }

  return {
    carIndex,
    team: GRID_TEAMS[carIndex],
    s,
    lateralOffset,
    speed,
    kmh: speed * 3.6,
    rpm,
    gear,
    throttle,
    brake,
    brakeTemp,
    lockupSmoke,
    steerAngle,
    yawSlip,
    pitchDive,
    bodyRoll,
    heaveBounce,
    wheelSpin,
    sparkIntensity,
    backfirePop,
    rainLightPulse,
    inTunnel: frame.inTunnel,
    frame,
    worldPos,
    velocity,
    quaternion: quat
  };
}

export function evaluateRaceState(track: MonacoTrack, time: number, out?: RaceState): RaceState {
  buildPhysicsTables(track);
  const t = clamp(time, 0, DURATION);
  const heroS = lookupTable(heroSTable, t);
  const cars: CarKinematicState[] = out ? out.cars : new Array<CarKinematicState>(CAR_COUNT);

  // Dramatic 2023-Monaco-style Late Cloudburst Weather Arc:
  //  - 0.0s .. 27.0s (Portier, Larvotto Tunnel & Nouvelle Chicane): CRISP DRY MONACO NIGHT (rain = 0, road = dry!)
  //  - 27.0s .. 33.5s (Port Hercule Superyachts): Sudden lightning herald -> skies open into torrential rain!
  //  - 33.5s .. 45.0s (Swimming Pool S & Photo-Finish Gantry): FULL POURING MONACO NIGHT CLOUDBURST!
  const rainIntensity = smoothstep(27.0, 33.0, t);
  const roadWetness = smoothstep(28.2, 35.5, t);

  for (let i = 0; i < CAR_COUNT; i++) {
    cars[i] = evaluateSingleCar(track, t, i, heroS, rainIntensity, roadWetness, out ? out.cars[i] : undefined);
  }

  const hero = cars[0];
  let closestDist = 999.0;
  let closestSpeedDiff = 0.0;
  for (let i = 1; i < CAR_COUNT; i++) {
    const d = hero.worldPos.distanceTo(cars[i].worldPos);
    if (d < closestDist) {
      closestDist = d;
      closestSpeedDiff = cars[i].speed - hero.speed;
    }
  }

  // Lightning flash heralding the sudden cloudburst at t ≈ 27.2s & storm climax at t ≈ 37.8s!
  const l1 = Math.exp(-Math.pow((t - 27.2) / 0.15, 2.0)) * 0.90 + Math.exp(-Math.pow((t - 27.55) / 0.09, 2.0)) * 0.60;
  const l2 = Math.exp(-Math.pow((t - 37.8) / 0.14, 2.0)) * 0.78;
  const lightningFlash = clamp(l1 + l2, 0, 1);
  const exposure = 1.06 - 0.14 * hero.inTunnel + 0.08 * lightningFlash;

  if (out) {
    out.time = t;
    out.hero = cars[0];
    out.rival = cars[1];
    out.closestPackDist = closestDist;
    out.closestPackSpeedDiff = closestSpeedDiff;
    out.rainIntensity = rainIntensity;
    out.roadWetness = roadWetness;
    out.lightningFlash = lightningFlash;
    out.exposure = exposure;
    return out;
  }

  return {
    time: t,
    cars,
    hero,
    rival: cars[1],
    closestPackDist: closestDist,
    closestPackSpeedDiff: closestSpeedDiff,
    rainIntensity,
    roadWetness,
    lightningFlash,
    exposure
  };
}
