import * as THREE from 'three';
import {
  CAR_COUNT,
  CarKinematicState,
  MonacoTrack,
  RaceState
} from '../core/CircuitPhysics';
import { F1CarAnchors } from '../car/F1Car';
import { CameraMotionState } from '../animation/Timeline';
import { SeededRandom, smoothstep } from '../core/SeededRandom';

export interface RainAndSparksRig {
  group: THREE.Group;
  update: (
    state: RaceState,
    carAnchors: F1CarAnchors[],
    camMotion: CameraMotionState
  ) => void;
}

/**
 * Physically-Grounded 6-Car World-Space Motorsport VFX Engine (3 GPU draw calls total -> 60+ FPS!):
 *  1. 600 Curved-Path Aerodynamic Rooster-Tail Water Spray Plumes + Front-Tire Threshold Braking Lockup Vapor!
 *  2. 720 True World-Space Curved Ballistic Titanium Floor-Plank Spark Streaks (follow tangential corner trajectories
 *     from exact historical emission point s_emit with gravity & asphalt bounce restitution — ZERO stiff broomstick trails!)
 *  3. 3,600 Camera-Relative Multi-Depth Diagonal Pouring Night Raindrop Needles (accurately masked by camera tunnel status!)
 */
export function createRainAndSparks(track: MonacoTrack): RainAndSparksRig {
  const group = new THREE.Group();
  group.name = 'MonacoRainAndSparks';
  const rng = new SeededRandom(1644);

  // =========================================================================
  // 1. 600 ROOSTER-TAIL SPRAY PLUMES + FRONT-TIRE LOCKUP VAPOR (6 CARS!)
  // =========================================================================
  const SPRAY_PER_CAR = 100;
  const TOTAL_SPRAY = SPRAY_PER_CAR * CAR_COUNT;
  const baseQuad = new THREE.PlaneGeometry(1, 1);

  const sprayGeo = new THREE.InstancedBufferGeometry();
  sprayGeo.index = baseQuad.index;
  sprayGeo.attributes.position = baseQuad.attributes.position;
  sprayGeo.attributes.uv = baseQuad.attributes.uv;

  const spPos = new Float32Array(TOTAL_SPRAY * 3);
  const spParam = new Float32Array(TOTAL_SPRAY * 4); // x: size, y: alpha, z: rot, w: isLockupSmoke
  const spSeed = new Float32Array(TOTAL_SPRAY);
  const spMeta = new Float32Array(TOTAL_SPRAY * 4);
  for (let i = 0; i < TOTAL_SPRAY; i++) {
    spSeed[i] = rng.range(0, 100);
    spMeta[i * 4 + 0] = (i % SPRAY_PER_CAR) / SPRAY_PER_CAR;
    const localSlot = i % SPRAY_PER_CAR;
    // Slots 0..87: Rear tires & central diffuser rooster-tail; Slots 88..99: Front tire braking lockup smoke!
    spMeta[i * 4 + 1] = localSlot >= 88 ? (localSlot % 2 === 0 ? 3 : 4) : (localSlot % 3);
    spMeta[i * 4 + 2] = rng.range(-1, 1);
    spMeta[i * 4 + 3] = rng.range(0, Math.PI * 2);
  }

  const spPosAttr = new THREE.InstancedBufferAttribute(spPos, 3);
  spPosAttr.setUsage(THREE.DynamicDrawUsage);
  const spParamAttr = new THREE.InstancedBufferAttribute(spParam, 4);
  spParamAttr.setUsage(THREE.DynamicDrawUsage);

  sprayGeo.setAttribute('aPos', spPosAttr);
  sprayGeo.setAttribute('aParam', spParamAttr);
  sprayGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(spSeed, 1));
  sprayGeo.instanceCount = TOTAL_SPRAY;

  const sprayUniforms = {
    uTime: { value: 0 },
    uRainPos: { value: Array.from({ length: CAR_COUNT }, () => new THREE.Vector3()) },
    uRainPulse: { value: new Array<number>(CAR_COUNT).fill(1.0) },
    uLightning: { value: 0.0 }
  };

  const sprayMat = new THREE.ShaderMaterial({
    uniforms: sprayUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec3 aPos;
      attribute vec4 aParam;
      attribute float aSeed;
      varying vec2 vUv;
      varying float vAlpha;
      varying float vSeed;
      varying float vLockup;
      varying vec3 vWp;

      void main() {
        vUv = uv;
        vAlpha = aParam.y;
        vSeed = aSeed;
        vLockup = aParam.w;

        float sz = aParam.x;
        float ca = cos(aParam.z);
        float sa = sin(aParam.z);
        vec2 rp = vec2(position.x * ca - position.y * sa, position.x * sa + position.y * ca) * sz;

        vec3 camR = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 camU = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec3 wp = aPos + camR * rp.x + camU * rp.y;
        vWp = wp;
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uRainPos[${CAR_COUNT}];
      uniform float uRainPulse[${CAR_COUNT}];
      uniform float uLightning;

      varying vec2 vUv;
      varying float vAlpha;
      varying float vSeed;
      varying float vLockup;
      varying vec3 vWp;

      float h2(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.5);
        return fract(p.x * p.y);
      }
      float n2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x),
          mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      float mistField(vec2 p) {
        float v = 0.0;
        float a = 0.55;
        for (int i = 0; i < 3; i++) {
          v += a * n2(p);
          p = p * 2.2 + vec2(5.7, 3.3);
          a *= 0.48;
        }
        return v;
      }

      void main() {
        if (vAlpha <= 0.004) discard;
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;

        vec2 q = vUv * 4.8 + vec2(vSeed, vSeed * 0.53) + vec2(uTime * 0.55, -uTime * 0.85);
        float m = mistField(q);
        float fineDrops = n2(q * 3.2);
        float shape = smoothstep(0.92, 0.30, r + (0.50 - m) * 0.66);
        float alpha = pow(shape, 1.45) * (0.68 + 0.48 * fineDrops) * vAlpha;
        if (alpha < 0.008) discard;

        vec3 rainCol = vec3(0.15, 0.21, 0.31) * (0.58 + 0.62 * m);
        vec3 smokeCol = vec3(0.46, 0.49, 0.54) * (0.65 + 0.50 * m);
        vec3 baseCol = mix(rainCol, smokeCol, vLockup) + vec3(0.22, 0.30, 0.44) * uLightning;

        float redGlow = 0.0;
        for (int i = 0; i < ${CAR_COUNT}; i++) {
          float d = length(vWp - uRainPos[i]);
          redGlow += exp(-d * 0.96) * (0.40 + 0.66 * uRainPulse[i]);
        }

        vec3 col = baseCol + vec3(1.22, 0.07, 0.04) * min(redGlow, 1.65) * (1.0 - 0.75 * vLockup) * (0.45 + 0.70 * m);
        gl_FragColor = vec4(col, alpha);
      }
    `
  });

  const sprayMesh = new THREE.Mesh(sprayGeo, sprayMat);
  sprayMesh.frustumCulled = false;
  sprayMesh.renderOrder = 8;
  group.add(sprayMesh);

  // =========================================================================
  // 2. 720 TRUE WORLD-SPACE BALLISTIC TITANIUM FLOOR-PLANK SPARKS (6 CARS!)
  // =========================================================================
  const SPARKS_PER_CAR = 120;
  const TOTAL_SPARKS = SPARKS_PER_CAR * CAR_COUNT;
  const sparkGeo = new THREE.InstancedBufferGeometry();
  sparkGeo.index = baseQuad.index;
  sparkGeo.attributes.position = baseQuad.attributes.position;
  sparkGeo.attributes.uv = baseQuad.attributes.uv;

  const skStart = new Float32Array(TOTAL_SPARKS * 3);
  const skEnd = new Float32Array(TOTAL_SPARKS * 3);
  const skLife = new Float32Array(TOTAL_SPARKS * 2);
  const skMeta = new Float32Array(TOTAL_SPARKS * 4);
  for (let i = 0; i < TOTAL_SPARKS; i++) {
    skMeta[i * 4 + 0] = rng.range(0, 0.62);
    skMeta[i * 4 + 1] = rng.range(-1, 1);
    skMeta[i * 4 + 2] = rng.range(0.35, 1.50);
    skMeta[i * 4 + 3] = rng.range(0.55, 1.35);
  }

  const skStartAttr = new THREE.InstancedBufferAttribute(skStart, 3);
  skStartAttr.setUsage(THREE.DynamicDrawUsage);
  const skEndAttr = new THREE.InstancedBufferAttribute(skEnd, 3);
  skEndAttr.setUsage(THREE.DynamicDrawUsage);
  const skLifeAttr = new THREE.InstancedBufferAttribute(skLife, 2);
  skLifeAttr.setUsage(THREE.DynamicDrawUsage);

  sparkGeo.setAttribute('aStart', skStartAttr);
  sparkGeo.setAttribute('aEnd', skEndAttr);
  sparkGeo.setAttribute('aLife', skLifeAttr);
  sparkGeo.instanceCount = TOTAL_SPARKS;

  const sparkMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec3 aStart;
      attribute vec3 aEnd;
      attribute vec2 aLife;
      varying vec2 vUv;
      varying vec2 vLife;

      void main() {
        vUv = uv;
        vLife = aLife;
        vec3 seg = aEnd - aStart;
        vec3 mid = (aStart + aEnd) * 0.5;
        vec3 viewDir = normalize(cameraPosition - mid);
        vec3 sideDir = normalize(cross(seg, viewDir) + vec3(0.0001));
        float width = mix(0.042, 0.014, aLife.x);
        vec3 wp = mix(aStart, aEnd, uv.y) + sideDir * (position.x * width);
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying vec2 vLife;

      void main() {
        if (vLife.y <= 0.01) discard;
        float across = 1.0 - abs(vUv.x * 2.0 - 1.0);
        float along = smoothstep(0.0, 0.20, vUv.y) * smoothstep(1.0, 0.12, vUv.y);
        float fade = smoothstep(0.0, 0.05, vLife.x) * pow(max(1.0 - vLife.x, 0.0001), 1.3);
        float core = pow(max(across, 0.0), 1.5) * along * fade * vLife.y;
        vec3 col = mix(vec3(5.4, 3.9, 1.9), vec3(3.8, 1.15, 0.12), smoothstep(0.08, 0.85, vLife.x));
        gl_FragColor = vec4(col * core, clamp(core, 0.0, 1.0));
      }
    `
  });

  const sparkMesh = new THREE.Mesh(sparkGeo, sparkMat);
  sparkMesh.frustumCulled = false;
  sparkMesh.renderOrder = 10;
  group.add(sparkMesh);

  // =========================================================================
  // 3. 3,600 CAMERA-RELATIVE MULTI-DEPTH DIAGONAL POURING NIGHT RAINDROPS!
  // =========================================================================
  const RAIN_COUNT = 3600;
  const rainGeo = new THREE.InstancedBufferGeometry();
  rainGeo.index = baseQuad.index;
  rainGeo.attributes.position = baseQuad.attributes.position;
  rainGeo.attributes.uv = baseQuad.attributes.uv;

  const rainOffsets = new Float32Array(RAIN_COUNT * 4);
  for (let i = 0; i < RAIN_COUNT; i++) {
    rainOffsets[i * 4 + 0] = rng.range(-0.5, 0.5);
    rainOffsets[i * 4 + 1] = rng.range(-0.5, 0.5);
    rainOffsets[i * 4 + 2] = rng.range(-0.5, 0.5);
    rainOffsets[i * 4 + 3] = rng.range(0.75, 1.35);
  }
  rainGeo.setAttribute('aDrop', new THREE.InstancedBufferAttribute(rainOffsets, 4));
  rainGeo.instanceCount = RAIN_COUNT;

  const rainUniforms = {
    uTime: { value: 0 },
    uCamPos: { value: new THREE.Vector3() },
    uRainVis: { value: 1.0 },
    uLightning: { value: 0.0 }
  };

  const rainMat = new THREE.ShaderMaterial({
    uniforms: rainUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec4 aDrop;
      uniform float uTime;
      uniform vec3 uCamPos;
      varying vec2 vUv;
      varying float vDistFade;

      void main() {
        vUv = uv;
        vec3 box = vec3(36.0, 20.0, 36.0);
        vec3 fall = vec3(-uTime * 4.2 * aDrop.w, -uTime * 25.0 * aDrop.w, -uTime * 2.8 * aDrop.w);
        vec3 worldBase = aDrop.xyz * box + fall;
        vec3 rel = mod(worldBase - uCamPos + box * 0.5, box) - box * 0.5;
        vec3 wp = uCamPos + rel;

        vec3 camR = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 streakDir = normalize(vec3(-0.17, -1.0, -0.11));
        vec3 finalPos = wp + camR * (position.x * 0.022) + streakDir * (position.y * 0.96);

        float d = length(rel);
        vDistFade = smoothstep(22.0, 3.8, d) * smoothstep(1.1, 2.8, d);
        gl_Position = projectionMatrix * viewMatrix * vec4(finalPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uRainVis;
      uniform float uLightning;
      varying vec2 vUv;
      varying float vDistFade;

      void main() {
        if (uRainVis <= 0.01) discard;
        float across = 1.0 - abs(vUv.x * 2.0 - 1.0);
        float along = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.22, vUv.y);
        float a = across * along * vDistFade * uRainVis * (0.44 + 0.42 * uLightning);
        gl_FragColor = vec4(vec3(0.68, 0.82, 1.04) * a, a);
      }
    `
  });

  const rainMesh = new THREE.Mesh(rainGeo, rainMat);
  rainMesh.frustumCulled = false;
  rainMesh.renderOrder = 11;
  group.add(rainMesh);

  const _tmpFr = track.sampleAtS(10.0);

  const updateCarEffects = (
    carState: CarKinematicState,
    anchors: F1CarAnchors,
    carIndex: number,
    t: number,
    roadWetness: number
  ) => {
    const sprayOffset = carIndex * SPRAY_PER_CAR;
    const sparkOffset = carIndex * SPARKS_PER_CAR;
    const speedNorm = smoothstep(18.0, 78.0, carState.speed);

    // --- A. 100 True 1:1 Curved-Track Spray Plumes + Front-Tire Braking Lockup Vapor ---
    const sprayMaxDist = 26.0 + 22.0 * speedNorm;
    for (let i = 0; i < SPRAY_PER_CAR; i++) {
      const idx = sprayOffset + i;
      const baseSlot = spMeta[idx * 4 + 0];
      const emitter = Math.floor(spMeta[idx * 4 + 1]);
      const spread = spMeta[idx * 4 + 2];
      const rot = spMeta[idx * 4 + 3];

      // Front tire threshold-braking lockup vapor puffs (emitters 3 & 4)
      if (emitter >= 3) {
        if (carState.lockupSmoke < 0.15) {
          spParam[idx * 4 + 1] = 0.0;
          continue;
        }
        const ln = (baseSlot * 3.0 + t * 2.8) % 1.0;
        const contact = anchors.wheelContactPositions[emitter === 3 ? 0 : 1];
        const backM = ln * 3.8;
        spPos[idx * 3 + 0] = contact.x - anchors.forwardDir.x * backM + anchors.leftDir.x * spread * 0.45 * ln;
        spPos[idx * 3 + 1] = contact.y + 0.12 + ln * 0.95;
        spPos[idx * 3 + 2] = contact.z - anchors.forwardDir.z * backM + anchors.leftDir.z * spread * 0.45 * ln;
        spParam[idx * 4 + 0] = 0.35 + ln * 1.15;
        spParam[idx * 4 + 1] = carState.lockupSmoke * smoothstep(0.0, 0.1, ln) * (1.0 - ln) * 0.26;
        spParam[idx * 4 + 2] = rot + t * 3.0;
        spParam[idx * 4 + 3] = 1.0;
        continue;
      }

      const ln = (baseSlot + t * (1.45 + 0.85 * speedNorm)) % 1.0;
      const backMeters = 3.2 + ln * sprayMaxDist;
      // TRUE 1:1 METRIC historical track position (follows exact road curves cleanly!)
      const trailS = Math.max(2.0, carState.s - backMeters);
      const fr = track.sampleAtS(trailS, _tmpFr);

      // Rooster-tail water spray ONLY appears once the cloudburst actually wets the road (ZERO mist in dry Acts I-III!)
      const localWet = roadWetness * (1.0 - smoothstep(0.15, 0.55, fr.inTunnel));
      if (localWet <= 0.01) {
        spParam[idx * 4 + 1] = 0.0;
        continue;
      }

      let emitLat = 0.0;
      let emitY = 0.44;
      if (emitter === 0) { emitLat = 0.80; emitY = 0.28; }
      else if (emitter === 1) { emitLat = -0.80; emitY = 0.28; }
      else { emitLat = spread * 0.36; emitY = 0.50; }

      // Aerodynamic wake upwash & drag expansion
      const liftY = emitY + Math.pow(ln, 0.78) * (1.75 + 1.15 * speedNorm) + Math.sin(rot + t * 5.0) * 0.18 * ln;
      const fanLat = carState.lateralOffset + emitLat + spread * (0.28 + 2.15 * Math.pow(ln, 0.88));

      spPos[idx * 3 + 0] = fr.pos.x + fr.left.x * fanLat;
      spPos[idx * 3 + 1] = fr.pos.y + liftY;
      spPos[idx * 3 + 2] = fr.pos.z + fr.left.z * fanLat;

      const sz = (0.44 + 2.15 * Math.pow(ln, 0.72)) * (0.68 + 0.42 * speedNorm);
      const alpha =
        localWet *
        (0.28 + 0.72 * speedNorm) *
        smoothstep(0.0, 0.08, ln) *
        Math.pow(1.0 - ln, 1.55) *
        (emitter === 2 ? 0.16 : 0.11);

      spParam[idx * 4 + 0] = sz;
      spParam[idx * 4 + 1] = alpha;
      spParam[idx * 4 + 2] = rot + t * 2.2 * spread;
      spParam[idx * 4 + 3] = 0.0;
    }

    // --- B. 120 True World-Space Curved Ballistic Titanium Floor Sparks per Car ---
    // Each spark originates at historical track coordinate s_emit = s - v*age and flies tangentially with real air drag & asphalt bounce!
    const sparkLife = 0.62;
    const sparkPower = carState.sparkIntensity;
    for (let j = 0; j < SPARKS_PER_CAR; j++) {
      const idx = sparkOffset + j;
      const phase = skMeta[idx * 4 + 0];
      const latS = skMeta[idx * 4 + 1];
      const upS = skMeta[idx * 4 + 2];
      const spdS = skMeta[idx * 4 + 3];

      const age = ((t + phase) % sparkLife + sparkLife) % sparkLife;
      const ln = age / sparkLife;

      if (sparkPower < 0.05) {
        skLife[idx * 2 + 0] = 1.0;
        skLife[idx * 2 + 1] = 0.0;
        continue;
      }

      // Historical emission point on the curved track where the titanium skid block actually struck the asphalt!
      const sEmit = Math.max(2.0, carState.s - 1.2 - carState.speed * age);
      const frE = track.sampleAtS(sEmit, _tmpFr);

      // True aerodynamic drag slows lightweight glowing titanium flecks relative to the moving car!
      const dragK = 2.6;
      const sparkTravel = (carState.speed * 0.42 * spdS) * (1.0 - Math.exp(-dragK * age)) / dragK;
      const latSpread = latS * (0.28 + age * 3.4);

      // Vertical ballistic parabola with real double asphalt bounce restitution (e = 0.46)!
      const vy0 = 2.6 * upS;
      const g = 12.8;
      const tHit1 = (2.0 * vy0) / g;
      let yRel: number;
      if (age < tHit1) {
        yRel = Math.max(0.03, 0.05 + vy0 * age - 0.5 * g * age * age);
      } else {
        const dtB = age - tHit1;
        const vy1 = vy0 * 0.46;
        const tHit2 = (2.0 * vy1) / g;
        if (dtB < tHit2) {
          yRel = Math.max(0.03, 0.04 + vy1 * dtB - 0.5 * g * dtB * dtB);
        } else {
          const dtB2 = dtB - tHit2;
          yRel = Math.max(0.03, 0.04 + (vy1 * 0.42) * dtB2 - 0.5 * g * dtB2 * dtB2);
        }
      }

      const x0 = frE.pos.x + frE.left.x * (carState.lateralOffset + latSpread) + frE.forward.x * sparkTravel;
      const y0 = frE.pos.y + yRel;
      const z0 = frE.pos.z + frE.left.z * (carState.lateralOffset + latSpread) + frE.forward.z * sparkTravel;

      // Velocity-stretched glowing streak aligned along the spark's true tangential flight vector!
      const streakLen = (0.75 + 1.55 * speedNorm) * Math.exp(-dragK * age * 0.45);
      skStart[idx * 3 + 0] = x0;
      skStart[idx * 3 + 1] = y0;
      skStart[idx * 3 + 2] = z0;
      skEnd[idx * 3 + 0] = x0 - frE.forward.x * streakLen - frE.left.x * latS * 0.16;
      skEnd[idx * 3 + 1] = Math.max(frE.pos.y + 0.02, y0 - 0.08 * ln);
      skEnd[idx * 3 + 2] = z0 - frE.forward.z * streakLen - frE.left.z * latS * 0.16;

      skLife[idx * 2 + 0] = ln;
      skLife[idx * 2 + 1] = sparkPower * 1.15;
    }
  };

  const update = (
    state: RaceState,
    carAnchors: F1CarAnchors[],
    camMotion: CameraMotionState
  ) => {
    const t = state.time;
    sprayUniforms.uTime.value = t;
    sprayUniforms.uLightning.value = state.lightningFlash;

    for (let i = 0; i < CAR_COUNT; i++) {
      sprayUniforms.uRainPos.value[i].copy(carAnchors[i].rainLightWorldPos);
      sprayUniforms.uRainPulse.value[i] = state.cars[i].rainLightPulse;
      updateCarEffects(state.cars[i], carAnchors[i], i, t, state.roadWetness);
    }

    spPosAttr.needsUpdate = true;
    spParamAttr.needsUpdate = true;
    skStartAttr.needsUpdate = true;
    skEndAttr.needsUpdate = true;
    skLifeAttr.needsUpdate = true;

    // Rain only falls during the dramatic final-act cloudburst (0.0 during dry Acts I-III -> 1.0 pouring storm at the end!)
    const camInTunnel = camMotion.isTracksideFixed ? 0.0 : state.hero.inTunnel;
    rainUniforms.uTime.value = t;
    rainUniforms.uCamPos.value.copy(camMotion.cameraPos);
    rainUniforms.uRainVis.value = state.rainIntensity * (1.0 - camInTunnel);
    rainUniforms.uLightning.value = state.lightningFlash;
  };

  return { group, update };
}
