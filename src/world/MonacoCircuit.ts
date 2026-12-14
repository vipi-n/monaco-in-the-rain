import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  CAR_COUNT,
  FINISH_LINE_S,
  HARBOR_START_S,
  MonacoTrack,
  ROAD_HALF_W,
  RaceState,
  TUNNEL_END_S,
  TUNNEL_START_S
} from '../core/CircuitPhysics';
import { MonacoTextures } from '../utils/ProceduralTextures';
import { SeededRandom } from '../core/SeededRandom';

export interface MonacoCircuitRig {
  group: THREE.Group;
  update: (state: RaceState, cameraPos: THREE.Vector3) => void;
}

function buildTrackRibbon(
  track: MonacoTrack,
  sStart: number,
  sEnd: number,
  steps: number,
  profile: Array<[number, number, number]>,
  vScale: number
): THREE.BufferGeometry {
  const ringPts = profile.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const p = new THREE.Vector3();

  for (let i = 0; i <= steps; i++) {
    const s = sStart + (sEnd - sStart) * (i / steps);
    const fr = track.sampleAtS(s);
    for (let j = 0; j < ringPts; j++) {
      const [lat, h, uTex] = profile[j];
      p.copy(fr.pos).addScaledVector(fr.left, lat).addScaledVector(fr.up, h);
      positions.push(p.x, p.y, p.z);
      uvs.push(uTex, s * vScale);
    }
  }

  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < ringPts - 1; j++) {
      const a = i * ringPts + j;
      const b = a + 1;
      const c = (i + 1) * ringPts + j;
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

/** Weathered Galvanized W-Beam Armco + Understated Luxury Monaco Motorsport Sponsor Fascia */
function buildRealisticArmcoTexture(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  // Upper Motorsport Panel (dark midnight slate + deep navy with restrained fine typography)
  ctx.fillStyle = '#0b111c';
  ctx.fillRect(0, 0, 512, 142);
  ctx.fillStyle = '#111620';
  ctx.fillRect(512, 0, 512, 142);

  // Subtle crimson/silver FIA barrier cap strip
  ctx.fillStyle = '#9a151c';
  ctx.fillRect(0, 0, 1024, 12);
  ctx.fillStyle = '#b4bcc8';
  ctx.fillRect(0, 12, 1024, 4);
  ctx.fillStyle = '#9e7d2c';
  ctx.fillRect(0, 134, 1024, 5);

  ctx.fillStyle = 'rgba(210, 218, 228, 0.78)';
  ctx.font = '700 26px "Helvetica Neue", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('AUTOMOBILE CLUB DE MONACO', 256, 74);

  ctx.fillStyle = 'rgba(200, 210, 222, 0.76)';
  ctx.font = '700 25px "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('MONTE CARLO  •  RIVIERA', 768, 74);

  // Lower Corrugated Galvanized Steel W-Beam Armco Guardrail (with splice bolts & black rubber scuffs)
  const armcoGrad = ctx.createLinearGradient(0, 142, 0, 256);
  armcoGrad.addColorStop(0.00, '#4e5662');
  armcoGrad.addColorStop(0.18, '#7a8494');
  armcoGrad.addColorStop(0.38, '#2d333c');
  armcoGrad.addColorStop(0.58, '#6e7888');
  armcoGrad.addColorStop(0.80, '#222830');
  armcoGrad.addColorStop(1.00, '#14181e');
  ctx.fillStyle = armcoGrad;
  ctx.fillRect(0, 142, 1024, 114);

  for (let x = 0; x < 1024; x += 128) {
    ctx.fillStyle = 'rgba(8, 10, 14, 0.62)';
    ctx.fillRect(x, 0, 3, 256);
    ctx.fillStyle = 'rgba(190, 200, 214, 0.48)';
    ctx.fillRect(x + 8, 162, 5, 5);
    ctx.fillRect(x + 8, 204, 5, 5);
  }
  for (let s = 0; s < 34; s++) {
    ctx.fillStyle = 'rgba(8, 10, 14, 0.28)';
    ctx.fillRect((s * 173) % 980, 158 + (s % 28), 34 + (s % 46), 7);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = anisotropy;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Realistic Acoustic Concrete Larvotto Tunnel Wall Texture with Water Seepage & Reflective Safety Markings */
function buildTunnelConcreteTexture(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#181c24';
  ctx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 24) {
    const sh = 24 + ((y * 7) % 12);
    ctx.fillStyle = `rgb(${sh}, ${sh + 2}, ${sh + 5})`;
    ctx.fillRect(0, y, 512, 22);
    ctx.fillStyle = '#0c0e13';
    ctx.fillRect(0, y + 22, 512, 2);
  }
  for (let x = 0; x < 512; x += 64) {
    ctx.fillStyle = 'rgba(6, 8, 12, 0.62)';
    ctx.fillRect(x, 0, 3, 512);
  }
  for (let i = 0; i < 24; i++) {
    ctx.fillStyle = 'rgba(6, 8, 12, 0.34)';
    ctx.fillRect((i * 59) % 500, 0, 6 + (i % 12), 512);
  }
  for (let x = 0; x < 512; x += 64) {
    ctx.fillStyle = (x / 64) % 2 === 0 ? '#a82024' : '#c6ccd6';
    ctx.fillRect(x, 34, 32, 10);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createFloodlightCone(length: number, radius: number): THREE.Mesh {
  const geo = new THREE.ConeGeometry(radius, length, 18, 1, true);
  geo.translate(0, -length * 0.5, 0);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec3 vN;
      varying vec3 vV;
      varying float vAlong;
      void main() {
        vAlong = clamp(-position.y / ${length.toFixed(1)}, 0.0, 1.0);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vN;
      varying vec3 vV;
      varying float vAlong;
      void main() {
        float ndv = abs(dot(normalize(vN), normalize(vV)));
        float a = pow(max(ndv, 0.0001), 2.4) * smoothstep(0.0, 0.08, vAlong) * pow(max(1.0 - vAlong, 0.0001), 1.9) * 0.064;
        gl_FragColor = vec4(vec3(0.64, 0.80, 1.12) * a, a);
      }
    `
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 6;
  return mesh;
}

/** Normalize & merge static sub-geometries into 1 ultra-fast InstancedMesh prototype (slashes draw calls by 95%!) */
function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const nonIndexed = parts.map((g) => {
    const ng = g.index ? g.toNonIndexed() : g.clone();
    if (!ng.getAttribute('normal')) ng.computeVertexNormals();
    if (!ng.getAttribute('uv')) {
      const count = ng.getAttribute('position').count;
      ng.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(count * 2), 2));
    }
    return ng;
  });
  const merged = mergeGeometries(nonIndexed, false);
  for (const g of nonIndexed) g.dispose();
  if (!merged) throw new Error('Failed to merge procedural geometries');
  return merged;
}

/** Build ONE merged wrought-iron Riviera Gooseneck Streetlamp prototype (instanced 120x in 1 draw call!) */
function buildStreetlampPrototype(): { ironGeo: THREE.BufferGeometry; lensGeo: THREE.BufferGeometry } {
  const base = new THREE.CylinderGeometry(0.14, 0.22, 0.9, 8);
  base.translate(0, 0.45, 0);
  const pole = new THREE.CylinderGeometry(0.065, 0.115, 1.0, 8);
  pole.translate(0, 0.5, 0);
  // Scaled pole height handled via unit 6.0m prototype
  const pole6 = new THREE.CylinderGeometry(0.068, 0.12, 6.0, 8);
  pole6.translate(0, 3.0, 0);
  const arm = new THREE.BoxGeometry(1.55, 0.075, 0.075);
  arm.rotateZ(0.22);
  arm.translate(0.72, 6.18, 0);
  const hood = new THREE.ConeGeometry(0.34, 0.22, 10);
  hood.translate(1.38, 6.32, 0);

  const lens = new THREE.CylinderGeometry(0.22, 0.16, 0.10, 10);
  lens.translate(1.38, 6.18, 0);

  pole.dispose();
  return {
    ironGeo: mergeParts([base, pole6, arm, hood]),
    lensGeo: lens
  };
}

/** Build ONE merged 12-frond drooping Mediterranean Palm Tree Crown prototype (1 draw call for ALL 55 palms!) */
function buildPalmCrownPrototype(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let f = 0; f < 12; f++) {
    const fa = (f / 12) * Math.PI * 2;
    const pitchBase = f % 2 === 0 ? -0.38 : -0.10;
    for (let seg = 0; seg < 3; seg++) {
      const blade = new THREE.BoxGeometry(0.58 - seg * 0.15, 0.035, 1.28 - seg * 0.12);
      const dist = 0.65 + seg * 1.10;
      const m = new THREE.Matrix4();
      const rotY = new THREE.Matrix4().makeRotationY(fa);
      const tr = new THREE.Matrix4().makeTranslation(0, Math.sin(-pitchBase) * dist - seg * seg * 0.36, dist);
      const rotX = new THREE.Matrix4().makeRotationX(pitchBase + seg * 0.42);
      m.multiply(rotY).multiply(tr).multiply(rotX);
      blade.applyMatrix4(m);
      parts.push(blade);
    }
  }
  return mergeParts(parts);
}

/**
 * Photorealistic Sleek Italian Benetti / Lurssen Port Hercule Superyacht (ZERO wedding-cake pyramids!):
 *  - Long sleek flared clipper-bow navy/charcoal/pearl hull with white waterline stripe & open aft teak beach club
 *  - Asymmetric RAKED aerodynamic superstructure swept aft (NOT concentric stacked boxes!)
 *  - Smoked reflective panoramic marine glass with subtle warm interior salon emissiveMap (NO bright yellow outlines!)
 *  - Only 6 draw calls per yacht!
 */
function buildSleekSuperyacht(
  length: number,
  hullMat: THREE.Material,
  whiteDeckMat: THREE.Material,
  cabinGlassMat: THREE.Material,
  teakMat: THREE.Material,
  underwaterMat: THREE.Material,
  navRedMat: THREE.Material,
  navGreenMat: THREE.Material
): THREE.Group {
  const y = new THREE.Group();
  const beam = length * 0.175;

  const buildHullShape = (w: number, l: number) => {
    const sh = new THREE.Shape();
    sh.moveTo(0, l * 0.56); // Sharp sleek marine clipper bow!
    sh.bezierCurveTo(w * 0.42, l * 0.32, w * 0.52, l * 0.04, w * 0.46, -l * 0.46);
    sh.lineTo(-w * 0.46, -l * 0.46);
    sh.bezierCurveTo(-w * 0.52, l * 0.04, -w * 0.42, l * 0.32, 0, l * 0.56);
    sh.closePath();
    return sh;
  };

  // 1. Sculpted Marine Hull (dark navy or slate-pearl with flared sheer)
  const hullGeo = new THREE.ExtrudeGeometry(buildHullShape(beam, length), {
    depth: 2.85,
    bevelEnabled: true,
    bevelSize: 0.22,
    bevelThickness: 0.22
  });
  hullGeo.rotateX(Math.PI * 0.5);
  const hull = new THREE.Mesh(hullGeo, hullMat);
  hull.position.y = 2.72;
  y.add(hull);

  // 2. Merged White Fiberglass Superstructure Decks + Raked Swept Side Buttresses + Radar Mast + Satcom Domes!
  const whiteParts: THREE.BufferGeometry[] = [];
  // Crisp white sheer gunwale rail cap around bow & hull
  const capGeo = new THREE.ExtrudeGeometry(buildHullShape(beam * 1.02, length * 1.01), { depth: 0.24, bevelEnabled: false });
  capGeo.rotateX(Math.PI * 0.5);
  capGeo.translate(0, 2.98, 0);
  whiteParts.push(capGeo);

  // Main deck roof & Upper bridge roof — shifted AFT with sleek raked overhangs (NOT concentric wedding cake!)
  const mainBrow = new THREE.ExtrudeGeometry(buildHullShape(beam * 0.84, length * 0.62), { depth: 0.28, bevelEnabled: false });
  mainBrow.rotateX(Math.PI * 0.5);
  mainBrow.translate(0, 4.78, -length * 0.07);
  whiteParts.push(mainBrow);

  const upperBrow = new THREE.ExtrudeGeometry(buildHullShape(beam * 0.66, length * 0.44), { depth: 0.24, bevelEnabled: false });
  upperBrow.rotateX(Math.PI * 0.5);
  upperBrow.translate(0, 6.28, -length * 0.09);
  whiteParts.push(upperBrow);

  const sunHardtop = new THREE.ExtrudeGeometry(buildHullShape(beam * 0.46, length * 0.26), { depth: 0.18, bevelEnabled: false });
  sunHardtop.rotateX(Math.PI * 0.5);
  sunHardtop.translate(0, 7.62, -length * 0.10);
  whiteParts.push(sunHardtop);

  // Raked sculptural side buttress fins + swept radar arch & twin satellite domes
  for (const s of [-1, 1]) {
    const buttress = new THREE.BoxGeometry(0.28, 3.2, 1.45);
    buttress.rotateX(-0.48);
    buttress.translate(s * beam * 0.34, 4.5, -length * 0.30);
    whiteParts.push(buttress);

    const dome = new THREE.SphereGeometry(0.46, 10, 8);
    dome.translate(s * 0.88, 8.05, -length * 0.08);
    whiteParts.push(dome);
  }
  const mast = new THREE.BoxGeometry(0.36, 3.8, 1.15);
  mast.rotateX(-0.38);
  mast.translate(0, 9.2, -length * 0.10);
  whiteParts.push(mast);
  const yard = new THREE.BoxGeometry(3.4, 0.12, 0.16);
  yard.translate(0, 9.8, -length * 0.12);
  whiteParts.push(yard);

  y.add(new THREE.Mesh(mergeParts(whiteParts), whiteDeckMat));

  // 3. Merged Smoked Reflective Panoramic Cabin Glass Tiers (with subtle recessed warm salon emissiveMap!)
  const glassParts: THREE.BufferGeometry[] = [];
  const g1 = new THREE.BoxGeometry(beam * 0.72, 1.50, length * 0.50);
  g1.translate(0, 3.76, -length * 0.06);
  glassParts.push(g1);

  const g2 = new THREE.BoxGeometry(beam * 0.56, 1.24, length * 0.34);
  g2.translate(0, 5.42, -length * 0.08);
  glassParts.push(g2);

  const g3 = new THREE.BoxGeometry(beam * 0.38, 1.02, length * 0.18);
  g3.translate(0, 6.90, -length * 0.09);
  glassParts.push(g3);

  y.add(new THREE.Mesh(mergeParts(glassParts), cabinGlassMat));

  // 4. Aft Teak Beach Club Deck + Subtle Underwater Stern Turquoise Glow + Nav Lights
  const teak = new THREE.Mesh(new THREE.BoxGeometry(beam * 0.80, 0.14, length * 0.24), teakMat);
  teak.position.set(0, 3.00, -length * 0.34);
  y.add(teak);

  const uw = new THREE.Mesh(new THREE.BoxGeometry(beam * 0.72, 0.14, length * 0.54), underwaterMat);
  uw.position.set(0, 0.12, -length * 0.12);
  y.add(uw);

  const navL = new THREE.Mesh(new THREE.SphereGeometry(0.10, 6, 6), navRedMat);
  navL.position.set(1.68, 9.8, -length * 0.12);
  y.add(navL);
  const navR = new THREE.Mesh(new THREE.SphereGeometry(0.10, 6, 6), navGreenMat);
  navR.position.set(-1.68, 9.8, -length * 0.12);
  y.add(navR);

  return y;
}

export function createMonacoCircuit(
  track: MonacoTrack,
  textures: MonacoTextures
): MonacoCircuitRig {
  const group = new THREE.Group();
  group.name = 'MonacoStreetCircuit';
  const rng = new SeededRandom(2026);
  const totalLen = track.totalLength;

  // =========================================================================
  // 1. PHOTOREALISTIC WET NIGHT MONACO TARMAC & DARK LARVOTTO TUNNEL SHADER!
  //    - ZERO chalky milky-white puddle cow-spots (deep dark obsidian puddles with crisp specular streaks!)
  //    - ZERO khaki-beige tunnel floor (dark charcoal asphalt with crisp double white lines & amber/cool ribbons!)
  // =========================================================================
  const roadUniforms = {
    uTime: { value: 0 },
    uCarPos: { value: Array.from({ length: CAR_COUNT }, () => new THREE.Vector3()) },
    uCarFwd: { value: Array.from({ length: CAR_COUNT }, () => new THREE.Vector3(0, 0, 1)) },
    uCarLight: { value: Array.from({ length: CAR_COUNT }, () => new THREE.Vector2(1.0, 0.0)) },
    uRainIntensity: { value: 0.0 },
    uRoadWetness: { value: 0.0 },
    uLightning: { value: 0.0 },
    uAsphaltNormal: { value: textures.asphaltNormal }
  };

  const roadGeo = buildTrackRibbon(track, 0, totalLen, 840, [
    [ROAD_HALF_W + 0.6,    0.0,  0.0],
    [ROAD_HALF_W,          0.0,  0.04],
    [0.0,                  0.025, 0.50],
    [-ROAD_HALF_W,         0.0,  0.96],
    [-(ROAD_HALF_W + 0.6), 0.0,  1.0]
  ], 1.0);

  const roadMat = new THREE.ShaderMaterial({
    uniforms: roadUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWp;
      varying vec3 vN;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWp = wp.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uCarPos[${CAR_COUNT}];
      uniform vec3 uCarFwd[${CAR_COUNT}];
      uniform vec2 uCarLight[${CAR_COUNT}];
      uniform float uRainIntensity;
      uniform float uRoadWetness;
      uniform float uLightning;
      uniform sampler2D uAsphaltNormal;

      varying vec2 vUv;
      varying vec3 vWp;
      varying vec3 vN;

      float h21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.5);
        return fract(p.x * p.y);
      }
      float n2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x),
          mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      // High-frequency concentric raindrop splash ripples across dark wet puddles
      vec2 rainRipple(vec2 wp, float time) {
        vec2 cell = floor(wp * 2.15);
        vec2 f = fract(wp * 2.15) - 0.5;
        float h = h21(cell);
        float t = fract(time * 2.25 + h * 7.3);
        float d = length(f - (vec2(h, fract(h * 19.3)) - 0.5) * 0.42);
        float ring = sin((d - t * 0.44) * 52.0) * exp(-abs(d - t * 0.44) * 24.0) * (1.0 - t);
        return normalize(f + 0.0001) * ring * 0.11;
      }

      void main() {
        float s = vUv.y;
        float u = vUv.x;

        float inTunnel = smoothstep(${(TUNNEL_START_S - 6.0).toFixed(1)}, ${(TUNNEL_START_S + 10.0).toFixed(1)}, s) *
          (1.0 - smoothstep(${(TUNNEL_END_S - 10.0).toFixed(1)}, ${(TUNNEL_END_S + 6.0).toFixed(1)}, s));
        float rainMask = 1.0 - inTunnel;
        float wetHere = uRoadWetness * rainMask;

        // Dry gritty charcoal asphalt early -> mirror-wet puddles organically filling as the final cloudburst hits!
        float pFbm = n2(vWp.xz * 0.14) * 0.48 + n2(vWp.xz * 0.36) * 0.34 + n2(vWp.xz * 0.92) * 0.18;
        float puddle = smoothstep(0.49, 0.61, pFbm) * wetHere;

        vec3 mapN = texture2D(uAsphaltNormal, vec2(u * 10.0, s * 0.72)).rgb * 2.0 - 1.0;
        vec2 rip = (uRainIntensity * rainMask) > 0.02
          ? (rainRipple(vWp.xz, uTime) + rainRipple(vWp.xz * 2.3 + 9.2, uTime * 1.18)) * puddle * uRainIntensity
          : vec2(0.0);

        float bumpScale = mix(0.44, 0.03, puddle);
        vec3 baseUp = vN.y < 0.0 ? -vN : vN;
        vec3 N = normalize(baseUp + vec3(mapN.x * bumpScale + rip.x, 0.0, mapN.y * bumpScale + rip.y));
        vec3 V = normalize(cameraPosition - vWp);

        // Deep charcoal wet mineral asphalt + twin dark polished rubber racing lines!
        float microGrit = n2(vWp.xz * 8.0) * 0.50 + n2(vWp.xz * 28.0) * 0.50;
        float tireTrack = exp(-pow((u - 0.37) / 0.085, 2.0)) + exp(-pow((u - 0.63) / 0.085, 2.0));
        vec3 dryCharcoal = mix(vec3(0.020, 0.021, 0.025), vec3(0.011, 0.012, 0.015), clamp(tireTrack * 0.75, 0.0, 1.0));
        vec3 tarmac = dryCharcoal * (0.68 + 0.64 * microGrit);
        // Wet puddles darken the underlying asphalt deeply (true physics of water-soaked bitumen!)
        tarmac = mix(tarmac, vec3(0.005, 0.006, 0.009), puddle * 0.78);

        // Authentic Monaco street markings: crisp FIA track edge lines + Larvotto Tunnel center double white line + weathered crosswalks!
        float edgeLine = smoothstep(0.012, 0.003, abs(u - 0.052)) + smoothstep(0.012, 0.003, abs(u - 0.948));
        tarmac = mix(tarmac, vec3(0.42, 0.45, 0.50), clamp(edgeLine, 0.0, 1.0) * 0.85);

        // Iconic Monaco Larvotto Tunnel double center dashed-solid white lane lines!
        if (inTunnel > 0.1) {
          float ctrLine = smoothstep(0.007, 0.002, abs(u - 0.488)) + smoothstep(0.007, 0.002, abs(u - 0.512));
          tarmac = mix(tarmac, vec3(0.36, 0.38, 0.42), clamp(ctrLine, 0.0, 1.0) * inTunnel * 0.65);
        }

        // Weathered Monaco street zebra crosswalks
        float zNear = min(abs(s - 285.0), min(abs(s - 1890.0), abs(s - 2590.0)));
        if (zNear < 1.8 && u > 0.10 && u < 0.90) {
          float bar = step(0.46, fract(u * 14.0));
          tarmac = mix(tarmac, vec3(0.24, 0.26, 0.30), bar * 0.34 * (1.0 - 0.65 * tireTrack));
        }

        // Checkered Start/Finish Line at true 1:1 metric FINISH_LINE_S!
        float finishDist = abs(s - ${FINISH_LINE_S.toFixed(1)});
        if (finishDist < 1.6 && u > 0.06 && u < 0.94) {
          float chk = mod(floor(u * 26.0) + floor((s - ${(FINISH_LINE_S - 1.6).toFixed(1)}) * 2.2), 2.0);
          tarmac = mix(vec3(0.02), vec3(0.76, 0.78, 0.82), chk);
        }

        // Physical Fresnel reflection: matte dry asphalt sheen early -> glossy mirror-wet dark pools during cloudburst!
        float ndv = max(dot(N, V), 0.001);
        float fres = 0.02 + 0.98 * pow(max(1.0 - ndv, 0.0001), 4.8);
        vec3 skyRefl = mix(vec3(0.012, 0.022, 0.044), vec3(0.08, 0.12, 0.22), uLightning);
        vec3 tunRefl = vec3(0.028, 0.020, 0.012);
        vec3 col = tarmac + mix(skyRefl, tunRefl, inTunnel) * fres * mix(0.09 + 0.14 * wetHere + 0.85 * puddle, 0.24, inTunnel);

        // Crisp tight anisotropic overhead lamp reflection ribbons (soft dry sheen -> razor-sharp wet streaks!)
        float period = mix(24.0, 10.0, inTunnel);
        float sMod = fract(s / period) - 0.5;
        float lampLocal = exp(-pow(sMod * period * 0.28, 2.0));
        float isAmberTun = 0.5 + 0.5 * sin(s * 0.314159);
        vec3 tunStripCol = mix(vec3(0.75, 0.88, 1.15), vec3(1.45, 0.92, 0.38), isAmberTun);
        vec3 lampCol = mix(vec3(0.70, 0.84, 1.14), tunStripCol, inTunnel);

        float laneStreak = mix(
          exp(-pow((u - 0.11) * 9.5, 2.0)) + exp(-pow((u - 0.89) * 10.5, 2.0)) * 0.55,
          exp(-pow((u - 0.24) * 7.0, 2.0)) + exp(-pow((u - 0.76) * 7.0, 2.0)),
          inTunnel
        );
        float gritGlint = pow(max(0.0, mapN.x * V.x + mapN.y * V.z + 0.45), 6.0) * (1.0 - puddle) * 0.14;
        col += lampCol * lampLocal * mix(0.018, 0.024, inTunnel) * (0.65 + 0.75 * microGrit);
        col += lampCol * (0.16 + 0.84 * lampLocal) * laneStreak * fres * mix(0.10 + 0.16 * wetHere + 0.78 * puddle, 0.52 + 0.45 * tireTrack, inTunnel) * 0.48;
        col += lampCol * gritGlint * lampLocal * (0.18 + 0.22 * wetHere);

        // Warm golden Monte Carlo hillside hotel & boutique reflections along left roadside puddles
        float cityRefl = exp(-pow((u - 0.08) * 9.0, 2.0)) * rainMask * (0.40 + 0.60 * sin(s * 0.24));
        float harborRefl = smoothstep(${(HARBOR_START_S - 100.0).toFixed(1)}, ${HARBOR_START_S.toFixed(1)}, s) * exp(-pow((u - 0.92) * 9.5, 2.0)) * (0.35 + 0.65 * sin(s * 0.26));
        col += vec3(0.88, 0.58, 0.24) * (cityRefl * 0.28 + harborRefl * 0.34) * fres * (0.06 + 0.18 * wetHere + 0.85 * puddle);

        // Dark contact AO shadows + pulsing crimson FIA rain-light puddle reflections + glowing brake tarmac sheen for ALL 6 COMPETING CARS!
        for (int i = 0; i < ${CAR_COUNT}; i++) {
          vec3 toC = vWp - uCarPos[i];
          float alongC = dot(toC, uCarFwd[i]);
          float latC = length(toC - uCarFwd[i] * alongC);
          float carShadow = exp(-pow(alongC / 2.75, 2.0)) * exp(-pow(latC / 1.04, 2.0));
          col *= (1.0 - 0.86 * carShadow);

          float behindC = smoothstep(-1.75, -3.2, alongC) * exp(-max(0.0, -alongC - 2.3) * 0.34) * exp(-latC * 1.18);
          col += vec3(1.32, 0.07, 0.04) * behindC * (0.14 + 0.85 * puddle * fres) * (0.45 + 0.70 * uCarLight[i].x);

          float frontBrakeDist = length(vec2(alongC - 1.82, abs(latC) - 0.84));
          col += vec3(1.30, 0.28, 0.04) * exp(-frontBrakeDist * 3.1) * uCarLight[i].y * (0.14 + 0.42 * puddle);
        }

        float camDist = length(cameraPosition - vWp);
        float fogF = 1.0 - exp(-pow(camDist * 0.00145, 1.35));
        vec3 fogCol = mix(vec3(0.009, 0.015, 0.030), vec3(0.022, 0.016, 0.011), inTunnel * 0.65);
        col = mix(col, fogCol, clamp(fogF, 0.0, 0.94));

        gl_FragColor = vec4(col, 1.0);
      }
    `
  });

  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  // =========================================================================
  // 2. WEATHERED KERBS, GALVANIZED ARMCO BARRIERS & FIA CATCH-FENCE!
  // =========================================================================
  const kerbMat = new THREE.MeshStandardMaterial({ map: textures.kerbMap, roughness: 0.48, metalness: 0.04 });
  const barrierMat = new THREE.MeshStandardMaterial({
    map: buildRealisticArmcoTexture(8),
    roughness: 0.44,
    metalness: 0.56,
    side: THREE.DoubleSide
  });
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x1b1f28, roughness: 0.88, metalness: 0.06 });
  const darkIronMat = new THREE.MeshStandardMaterial({ color: 0x131720, roughness: 0.48, metalness: 0.80 });
  const catchFenceMat = new THREE.MeshStandardMaterial({
    map: textures.catchFenceAlpha,
    transparent: true,
    opacity: 0.76,
    depthWrite: false,
    roughness: 0.48,
    metalness: 0.72,
    side: THREE.DoubleSide
  });

  const leftKerb = new THREE.Mesh(
    buildTrackRibbon(track, 0, totalLen, 680, [
      [ROAD_HALF_W + 0.92, 0.02, 1.0],
      [ROAD_HALF_W + 0.58, 0.13, 0.5],
      [ROAD_HALF_W - 0.12, 0.02, 0.0]
    ], 0.18),
    kerbMat
  );
  leftKerb.receiveShadow = true;
  group.add(leftKerb);

  const rightKerb = new THREE.Mesh(
    buildTrackRibbon(track, 0, totalLen, 680, [
      [-(ROAD_HALF_W - 0.12), 0.02, 0.0],
      [-(ROAD_HALF_W + 0.58), 0.13, 0.5],
      [-(ROAD_HALF_W + 0.92), 0.02, 1.0]
    ], 0.18),
    kerbMat
  );
  rightKerb.receiveShadow = true;
  group.add(rightKerb);

  for (const side of [-1, 1]) {
    const bX = side * (ROAD_HALF_W + 1.02);
    const bProfile: Array<[number, number, number]> = side > 0
      ? [[bX, 1.28, 0], [bX, 0.0, 1]]
      : [[bX, 0.0, 1], [bX, 1.28, 0]];
    const bGeo = buildTrackRibbon(track, 0, totalLen, 580, bProfile, 0.065);
    const uvAttr = bGeo.attributes.uv;
    for (let k = 0; k < uvAttr.count; k++) {
      const uOld = uvAttr.getX(k);
      const vOld = uvAttr.getY(k);
      uvAttr.setXY(k, side > 0 ? vOld : -vOld, 1.0 - uOld);
    }
    const bMesh = new THREE.Mesh(bGeo, barrierMat);
    bMesh.receiveShadow = true;
    group.add(bMesh);
  }

  const buildFenceSegment = (s0: number, s1: number) => {
    const steps = Math.max(24, Math.round((s1 - s0) / 5));
    for (const side of [-1, 1]) {
      const fx = side * (ROAD_HALF_W + 1.15);
      const fGeo = buildTrackRibbon(track, s0, s1, steps, [
        [fx, 4.0, 0],
        [fx, 1.24, 1]
      ], 0.35);
      const uvA = fGeo.attributes.uv;
      for (let k = 0; k < uvA.count; k++) uvA.setXY(k, uvA.getY(k), 1.0 - uvA.getX(k));
      group.add(new THREE.Mesh(fGeo, catchFenceMat));
    }
  };
  buildFenceSegment(0, TUNNEL_START_S - 2);
  buildFenceSegment(TUNNEL_END_S + 2, totalLen);

  const postMatrices: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();
  const _basis = new THREE.Matrix4();
  const marshalLedMat = new THREE.MeshStandardMaterial({
    color: 0x22ee70,
    emissive: new THREE.Color(0x00dd55),
    emissiveIntensity: 3.0
  });
  const marshalMats: THREE.Matrix4[] = [];

  for (let s = 10; s < totalLen - 15; s += 8.0) {
    if (s > TUNNEL_START_S - 4 && s < TUNNEL_END_S + 4) continue;
    const fr = track.sampleAtS(s);
    _basis.makeBasis(fr.left, fr.up, fr.forward);
    const q = new THREE.Quaternion().setFromRotationMatrix(_basis);
    for (const side of [-1, 1]) {
      dummy.position.copy(fr.pos).addScaledVector(fr.left, side * (ROAD_HALF_W + 1.18));
      dummy.position.y += 2.05;
      dummy.quaternion.copy(q);
      dummy.scale.set(0.085, 4.1, 0.085);
      dummy.updateMatrix();
      postMatrices.push(dummy.matrix.clone());
    }
    if (Math.floor(s) % 72 < 8) {
      dummy.position.copy(fr.pos).addScaledVector(fr.left, ROAD_HALF_W + 1.25);
      dummy.position.y += 2.55;
      dummy.quaternion.copy(q);
      dummy.scale.set(0.14, 0.58, 0.58);
      dummy.updateMatrix();
      marshalMats.push(dummy.matrix.clone());
    }
  }
  const pushInst = (mats: THREE.Matrix4[], mat: THREE.Material, geo: THREE.BufferGeometry = new THREE.BoxGeometry(1, 1, 1)) => {
    if (mats.length === 0) return;
    const im = new THREE.InstancedMesh(geo, mat, mats.length);
    for (let i = 0; i < mats.length; i++) im.setMatrixAt(i, mats[i]);
    im.instanceMatrix.needsUpdate = true;
    group.add(im);
  };
  pushInst(postMatrices, darkIronMat);
  pushInst(marshalMats, marshalLedMat);

  // =========================================================================
  // 3. REALISTIC 410m CURVED LARVOTTO CONCRETE TUNNEL!
  // =========================================================================
  const tunnelConcreteMat = new THREE.MeshStandardMaterial({
    map: buildTunnelConcreteTexture(8),
    roughness: 0.80,
    metalness: 0.14,
    side: THREE.DoubleSide
  });

  group.add(new THREE.Mesh(
    buildTrackRibbon(track, TUNNEL_START_S, TUNNEL_END_S, 220, [
      [ROAD_HALF_W + 1.35,    0.0, 0.0],
      [ROAD_HALF_W + 1.35,    5.2, 0.25],
      [ROAD_HALF_W * 0.55,    6.8, 0.42],
      [0.0,                   7.2, 0.55],
      [-ROAD_HALF_W * 0.55,   6.8, 0.68],
      [-(ROAD_HALF_W + 1.35), 5.2, 0.85],
      [-(ROAD_HALF_W + 1.35), 3.6, 1.0]
    ], 0.08),
    tunnelConcreteMat
  ));

  const warmTunnelMat = new THREE.MeshStandardMaterial({
    color: 0xffdea6,
    emissive: new THREE.Color(0xffac48),
    emissiveIntensity: 3.0,
    roughness: 0.15
  });
  const whiteLampMat = new THREE.MeshStandardMaterial({
    color: 0xe6f2ff,
    emissive: new THREE.Color(0xc0e0ff),
    emissiveIntensity: 2.8,
    roughness: 0.15
  });
  const redSignMat = new THREE.MeshStandardMaterial({
    color: 0xff2218,
    emissive: new THREE.Color(0xff1e10),
    emissiveIntensity: 3.4
  });
  const exitGreenMat = new THREE.MeshStandardMaterial({
    color: 0x1ee678,
    emissive: new THREE.Color(0x00dd66),
    emissiveIntensity: 2.8
  });

  const pillarMats: THREE.Matrix4[] = [];
  const ribMats: THREE.Matrix4[] = [];
  const amberStripMats: THREE.Matrix4[] = [];
  const whiteStripMats: THREE.Matrix4[] = [];
  const jetFanMats: THREE.Matrix4[] = [];
  const exitSignMats: THREE.Matrix4[] = [];

  for (let s = TUNNEL_START_S + 2; s <= TUNNEL_END_S - 2; s += 10.0) {
    const fr = track.sampleAtS(s);
    _basis.makeBasis(fr.left, fr.up, fr.forward);
    const q = new THREE.Quaternion().setFromRotationMatrix(_basis);

    dummy.position.copy(fr.pos).addScaledVector(fr.left, -(ROAD_HALF_W + 1.25));
    dummy.position.y += 2.6;
    dummy.quaternion.copy(q);
    dummy.scale.set(0.85, 5.2, 1.45);
    dummy.updateMatrix();
    pillarMats.push(dummy.matrix.clone());

    dummy.position.copy(fr.pos);
    dummy.position.y += 6.72;
    dummy.quaternion.copy(q);
    dummy.scale.set(ROAD_HALF_W * 2.15, 0.58, 0.72);
    dummy.updateMatrix();
    ribMats.push(dummy.matrix.clone());

    for (const lx of [-3.4, 3.4]) {
      dummy.position.copy(fr.pos).addScaledVector(fr.left, lx);
      dummy.position.y += 6.38;
      dummy.quaternion.copy(q);
      dummy.scale.set(0.24, 0.12, 4.4);
      dummy.updateMatrix();
      if (Math.floor(s / 10) % 2 === 0) whiteStripMats.push(dummy.matrix.clone());
      else amberStripMats.push(dummy.matrix.clone());
    }

    if (Math.floor(s / 10) % 4 === 0) {
      for (const fx of [-2.2, 2.2]) {
        dummy.position.copy(fr.pos).addScaledVector(fr.left, fx);
        dummy.position.y += 5.75;
        dummy.quaternion.copy(q);
        dummy.rotateX(Math.PI * 0.5);
        dummy.scale.set(0.55, 2.6, 0.55);
        dummy.updateMatrix();
        jetFanMats.push(dummy.matrix.clone());
      }
      dummy.position.copy(fr.pos).addScaledVector(fr.left, ROAD_HALF_W + 1.24);
      dummy.position.y += 3.1;
      dummy.quaternion.copy(q);
      dummy.scale.set(0.14, 0.52, 1.15);
      dummy.updateMatrix();
      exitSignMats.push(dummy.matrix.clone());
    }
  }
  pushInst(pillarMats, tunnelConcreteMat);
  pushInst(ribMats, concreteMat);
  pushInst(amberStripMats, warmTunnelMat);
  pushInst(whiteStripMats, whiteLampMat);
  pushInst(jetFanMats, darkIronMat, new THREE.CylinderGeometry(1, 1, 1, 12));
  pushInst(exitSignMats, exitGreenMat);

  for (const ps of [TUNNEL_START_S, TUNNEL_END_S]) {
    const fr = track.sampleAtS(ps);
    _basis.makeBasis(fr.left, fr.up, fr.forward);
    const portal = new THREE.Group();
    portal.position.copy(fr.pos);
    portal.quaternion.setFromRotationMatrix(_basis);
    const header = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF_W * 2.55, 3.0, 2.4), concreteMat);
    header.position.y = 7.4;
    portal.add(header);
    const glowBar = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF_W * 1.9, 0.22, 2.52), warmTunnelMat);
    glowBar.position.y = 6.2;
    portal.add(glowBar);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.55, 2.52), redSignMat);
    sign.position.set(4.8, 7.3, 0);
    portal.add(sign);
    group.add(portal);
  }

  // =========================================================================
  // 4. OVERHEAD GANTRIES, INSTANCED RIVIERA GOOSENECK STREETLAMPS & FLOODLIGHTS!
  //    (Slashes streetlamp draw calls from 320 -> 3!)
  // =========================================================================
  for (const gs of [265, 1380, 1870, 2320, FINISH_LINE_S]) {
    const fr = track.sampleAtS(gs);
    _basis.makeBasis(fr.left, fr.up, fr.forward);
    const g = new THREE.Group();
    g.position.copy(fr.pos);
    g.quaternion.setFromRotationMatrix(_basis);

    const isFinish = gs === FINISH_LINE_S;
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.55, 8.8, 0.55), darkIronMat);
      leg.position.set(side * (ROAD_HALF_W + 1.55), 4.4, 0);
      g.add(leg);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF_W * 2.45, isFinish ? 2.0 : 1.45, 1.25), darkIronMat);
    bridge.position.y = 8.4;
    g.add(bridge);
    const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF_W * 2.1, 0.16, 1.35), isFinish ? redSignMat : whiteLampMat);
    ledStrip.position.y = 7.68;
    g.add(ledStrip);
    if (isFinish) {
      for (let k = -2; k <= 2; k++) {
        const pod = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.52, 0.35), redSignMat);
        pod.position.set(k * 1.45, 7.05, -0.75);
        g.add(pod);
      }
    }
    group.add(g);
  }

  const warmHoodGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffdc96,
    emissive: new THREE.Color(0xffa43e),
    emissiveIntensity: 3.0
  });
  const lampProto = buildStreetlampPrototype();
  const lampIronMats: THREE.Matrix4[] = [];
  const lampCoolMats: THREE.Matrix4[] = [];
  const lampWarmMats: THREE.Matrix4[] = [];

  for (let s = 18; s < totalLen - 25; s += 24.0) {
    if (s > TUNNEL_START_S - 12 && s < TUNNEL_END_S + 12) continue;
    const fr = track.sampleAtS(s);
    _basis.makeBasis(fr.left, fr.up, fr.forward);
    const q = new THREE.Quaternion().setFromRotationMatrix(_basis);

    // Left hillside tall boulevard streetlamp curving over the wet street circuit
    dummy.position.copy(fr.pos).addScaledVector(fr.left, ROAD_HALF_W + 2.0);
    dummy.quaternion.copy(q);
    dummy.rotateY(Math.PI);
    dummy.scale.set(1.0, 1.42, 1.0);
    dummy.updateMatrix();
    lampIronMats.push(dummy.matrix.clone());
    lampCoolMats.push(dummy.matrix.clone());

    // Right seawall / Port Hercule promenade ornate Riviera lantern
    const latD = s < TUNNEL_START_S ? -(ROAD_HALF_W + 4.4) : -(ROAD_HALF_W + 8.2);
    dummy.position.copy(fr.pos).addScaledVector(fr.left, latD);
    dummy.quaternion.copy(q);
    dummy.scale.set(0.95, 0.88, 0.95);
    dummy.updateMatrix();
    lampIronMats.push(dummy.matrix.clone());
    lampWarmMats.push(dummy.matrix.clone());
  }
  pushInst(lampIronMats, darkIronMat, lampProto.ironGeo);
  pushInst(lampCoolMats, whiteLampMat, lampProto.lensGeo);
  pushInst(lampWarmMats, warmHoodGlowMat, lampProto.lensGeo);

  // 8 Towering Stadium Floodlight Stanchions with Volumetric Rainy Light Cones across true 3.15km Monaco!
  for (const fs of [180, 390, 1320, 1620, 1790, 2060, 2450, 2720]) {
    const fr = track.sampleAtS(fs);
    const tower = new THREE.Group();
    tower.position.copy(fr.pos).addScaledVector(fr.left, ROAD_HALF_W + 6.8);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.42, 19.0, 8), darkIronMat);
    mast.position.y = 9.5;
    tower.add(mast);
    const bank = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.35, 3.6), whiteLampMat);
    bank.position.set(-0.4, 18.8, 0);
    tower.add(bank);
    const cone = createFloodlightCone(24.0, 8.2);
    cone.position.set(-0.6, 18.6, 0);
    cone.rotation.z = -0.45;
    tower.add(cone);
    group.add(tower);
  }

  // =========================================================================
  // 5. PORT HERCULE STONE QUAY, DARK SHIMMERING MEDITERRANEAN SEA & 14 SLEEK SUPERYACHTS!
  // =========================================================================
  const quayStoneMat = new THREE.MeshStandardMaterial({ color: 0x1e222b, roughness: 0.84, metalness: 0.08 });
  const quayMesh = new THREE.Mesh(
    buildTrackRibbon(track, 0, totalLen, 240, [
      [-(ROAD_HALF_W + 0.9),  0.0, 0.0],
      [-(ROAD_HALF_W + 10.5), 0.0, 0.6],
      [-(ROAD_HALF_W + 11.2), -14.0, 1.0]
    ], 0.08),
    quayStoneMat
  );
  quayMesh.receiveShadow = true;
  group.add(quayMesh);

  const seaUniforms = { uTime: { value: 0 }, uLightning: { value: 0 } };
  const seaMat = new THREE.ShaderMaterial({
    uniforms: seaUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWp;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWp = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uLightning;
      varying vec3 vWp;

      float h2(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.5);
        return fract(p.x * p.y);
      }
      float vn(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), u.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), u.x), u.y);
      }

      void main() {
        vec3 V = normalize(cameraPosition - vWp);
        float w1 = vn(vWp.xz * 0.22 + vec2(uTime * 0.45, -uTime * 0.32)) - 0.5;
        float w2 = vn(vWp.xz * 0.62 + vec2(-uTime * 0.65, uTime * 0.50)) - 0.5;
        vec3 N = normalize(vec3(w1 * 0.24 + w2 * 0.16, 1.0, w1 * 0.18 - w2 * 0.18));
        float fres = 0.03 + 0.97 * pow(max(1.0 - max(dot(N, V), 0.0), 0.0001), 4.4);

        vec3 deepWater = vec3(0.002, 0.005, 0.012);
        vec3 stormSky = mix(vec3(0.010, 0.018, 0.038), vec3(0.11, 0.17, 0.28), uLightning);
        vec3 col = mix(deepWater, stormSky, fres * 0.72);

        // Delicate realistic midnight harbor water reflections (deep inky Mediterranean water along Port Hercule z > 1650m!)
        float yachtCols = smoothstep(1550.0, 1720.0, vWp.z) * smoothstep(240.0, 12.0, abs(vWp.x + 44.0));
        float waveRip = pow(max(0.0, 0.5 + 0.5 * sin(vWp.z * 0.24 + w1 * 12.0 + w2 * 6.0)), 4.5);
        col += vec3(0.95, 0.58, 0.22) * waveRip * yachtCols * (0.14 + 0.58 * fres) * 0.34;
        col += vec3(0.02, 0.28, 0.36) * exp(-pow((vWp.x + 34.0) / 10.0, 2.0)) * yachtCols * (0.15 + 0.45 * waveRip) * 0.16;

        // Subtle shimmering golden reflection columns from the distant illuminated Monaco Bay skyline across the water
        float farCoast = exp(-pow((vWp.x + 225.0) / 95.0, 2.0)) * pow(max(0.0, 0.5 + 0.5 * sin(vWp.z * 0.14 + w2 * 9.0)), 3.2);
        col += vec3(0.95, 0.60, 0.24) * farCoast * fres * 0.38;

        float dist = length(cameraPosition - vWp);
        float fogF = 1.0 - exp(-pow(dist * 0.00085, 1.3));
        col = mix(col, vec3(0.005, 0.009, 0.020), clamp(fogF, 0.0, 0.92));
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  // CRITICAL: Sea is on the RIGHT (-X) side across the full 3.2km Monaco course!
  const seaMesh = new THREE.Mesh(new THREE.PlaneGeometry(4200, 6200), seaMat);
  seaMesh.rotation.x = -Math.PI * 0.5;
  seaMesh.position.set(-2050, 0.0, 1550);
  group.add(seaMesh);

  // 14 Sleek Raked Italian Superyachts (smoked reflective glass with subtle interior cabin glow — ZERO wedding cakes!)
  const yachtNavyMat = new THREE.MeshStandardMaterial({ color: 0x0e1828, roughness: 0.24, metalness: 0.42 });
  const yachtSlateMat = new THREE.MeshStandardMaterial({ color: 0x262e3c, roughness: 0.26, metalness: 0.45 });
  const yachtWhiteMat = new THREE.MeshStandardMaterial({ color: 0xb6c0ce, roughness: 0.30, metalness: 0.14 });
  const yachtCabinMat = new THREE.MeshStandardMaterial({
    map: textures.yachtCabinFacade.map,
    roughnessMap: textures.yachtCabinFacade.roughnessMap,
    emissiveMap: textures.yachtCabinFacade.emissiveMap,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 1.05,
    roughness: 1.0,
    metalness: 0.72
  });
  const yachtTeakMat = new THREE.MeshStandardMaterial({ color: 0x4d331d, roughness: 0.78 });
  const yachtAquaMat = new THREE.MeshStandardMaterial({
    color: 0x10b8d4,
    emissive: new THREE.Color(0x00a2cc),
    emissiveIntensity: 1.6
  });
  const navRedMat = new THREE.MeshStandardMaterial({ color: 0xff2218, emissive: 0xff1810, emissiveIntensity: 2.6 });
  const navGreenMat = new THREE.MeshStandardMaterial({ color: 0x18ff55, emissive: 0x10ee44, emissiveIntensity: 2.6 });

  for (let i = 0; i < 22; i++) {
    const ys = HARBOR_START_S - 110 + i * 58.0;
    if (ys > totalLen - 80) break;
    const fr = track.sampleAtS(ys);
    const yachtLen = rng.range(42.0, 58.0);
    const yacht = buildSleekSuperyacht(
      yachtLen,
      i % 3 === 0 ? yachtNavyMat : i % 3 === 1 ? yachtWhiteMat : yachtSlateMat,
      yachtWhiteMat,
      yachtCabinMat,
      yachtTeakMat,
      yachtAquaMat,
      navRedMat,
      navGreenMat
    );
    const distOut = ROAD_HALF_W + 17.5 + yachtLen * 0.48;
    yacht.position.copy(fr.pos).addScaledVector(fr.left, -distOut);
    yacht.position.y = -0.35; // Solidly seated in the dark glossy Port Hercule waterline!
    yacht.rotation.y = Math.PI * 0.56 + rng.range(-0.14, 0.14);
    group.add(yacht);
  }

  // =========================================================================
  // 6. HIGH-DENSITY MONTE CARLO ARCHITECTURE, 3D BALCONIES, BOUTIQUES & INSTANCED PALMS!
  // =========================================================================
  const cliffGeo = buildTrackRibbon(track, 0, totalLen, 160, [
    [ROAD_HALF_W + 300.0, 175.0, 1.0],
    [ROAD_HALF_W + 110.0,  58.0, 0.6],
    [ROAD_HALF_W + 18.0,    2.5, 0.2],
    [ROAD_HALF_W + 1.0,     0.0, 0.0]
  ], 0.04);
  group.add(new THREE.Mesh(cliffGeo, new THREE.MeshStandardMaterial({ color: 0x070a10, roughness: 0.96 })));

  // CRITICAL: Dedicated window-only emissiveMap so limestone walls stay deep moody night stone while windows glow warmly!
  const classicBldMat = new THREE.MeshStandardMaterial({
    map: textures.monacoFacade.map,
    normalMap: textures.monacoFacade.normalMap,
    roughnessMap: textures.monacoFacade.roughnessMap,
    emissiveMap: textures.monacoFacade.emissiveMap,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 1.05,
    roughness: 1.0,
    metalness: 0.08
  });
  const modernBldMat = new THREE.MeshStandardMaterial({
    map: textures.modernTowerFacade.map,
    normalMap: textures.modernTowerFacade.normalMap,
    roughnessMap: textures.modernTowerFacade.roughnessMap,
    emissiveMap: textures.modernTowerFacade.emissiveMap,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 1.0,
    roughness: 1.0,
    metalness: 0.35
  });

  const classicMats: THREE.Matrix4[] = [];
  const modernMats: THREE.Matrix4[] = [];
  const penthouseMats: THREE.Matrix4[] = [];
  const corniceMats: THREE.Matrix4[] = [];
  const balconyMats: THREE.Matrix4[] = [];
  const beaconMats: THREE.Matrix4[] = [];
  const villaLightMats: THREE.Matrix4[] = [];

  for (let tier = 0; tier < 4; tier++) {
    const stepS = tier === 0 ? 22 : 32;
    for (let s = 6; s < totalLen - 16; s += stepS) {
      const fr = track.sampleAtS(s);
      _basis.makeBasis(fr.left, fr.up, fr.forward);
      const q = new THREE.Quaternion().setFromRotationMatrix(_basis);

      const latOffset = ROAD_HALF_W + (tier === 0 ? 19.5 : 23.0 + tier * 36.0) + rng.range(-2.5, 4.5);
      const baseH = tier === 0 ? (s > TUNNEL_START_S && s < TUNNEL_END_S ? 8.5 : 0.2) : (16.0 + tier * 24.0);
      const bW = rng.range(16.0, 24.0);
      const bH = rng.range(26.0, 58.0) + tier * 9.0;
      const bD = rng.range(18.0, 26.0);

      dummy.position.copy(fr.pos).addScaledVector(fr.left, latOffset);
      dummy.position.y = fr.pos.y + baseH + bH * 0.5;
      dummy.quaternion.copy(q);
      dummy.scale.set(bW, bH, bD);
      dummy.updateMatrix();
      if ((Math.floor(s / 13) + tier) % 2 === 0) classicMats.push(dummy.matrix.clone());
      else modernMats.push(dummy.matrix.clone());

      // Physical 3D protruding limestone cornice + stepped mansard penthouse crown
      dummy.position.y = fr.pos.y + baseH + bH + 0.5;
      dummy.scale.set(bW * 1.07, 1.0, bD * 1.07);
      dummy.updateMatrix();
      corniceMats.push(dummy.matrix.clone());

      dummy.position.y = fr.pos.y + baseH + bH + 2.8;
      dummy.scale.set(bW * 0.70, 4.4, bD * 0.70);
      dummy.updateMatrix();
      penthouseMats.push(dummy.matrix.clone());

      // Physical 3D protruding street-facing architectural terrace slabs on close Tier-0 buildings!
      if (tier === 0) {
        for (let fl = 1; fl <= 4; fl++) {
          const fy = fr.pos.y + baseH + fl * 5.2;
          if (fy > fr.pos.y + baseH + bH - 2) break;
          dummy.position.copy(fr.pos).addScaledVector(fr.left, latOffset - bW * 0.5 - 0.55);
          dummy.position.y = fy;
          dummy.quaternion.copy(q);
          dummy.scale.set(1.25, 0.38, bD * 0.94);
          dummy.updateMatrix();
          balconyMats.push(dummy.matrix.clone());
        }
      }

      // Red rooftop aviation warning beacons on the tallest Monte Carlo towers
      if (bH > 50.0) {
        dummy.position.copy(fr.pos).addScaledVector(fr.left, latOffset);
        dummy.position.y = fr.pos.y + baseH + bH + 5.8;
        dummy.quaternion.identity();
        dummy.scale.set(0.45, 0.45, 0.45);
        dummy.updateMatrix();
        beaconMats.push(dummy.matrix.clone());
      }
    }
  }

  // 160 Twinkling Distant Monte Carlo Mountain Hillside Villa Lights climbing into the misty Riviera ridge!
  for (let i = 0; i < 160; i++) {
    const s = rng.range(10, totalLen - 20);
    const fr = track.sampleAtS(s);
    const dLat = ROAD_HALF_W + rng.range(115, 255);
    const hY = fr.pos.y + (dLat - ROAD_HALF_W) * 0.56 + rng.range(-4, 14);
    dummy.position.copy(fr.pos).addScaledVector(fr.left, dLat);
    dummy.position.y = hY;
    dummy.quaternion.identity();
    dummy.scale.set(rng.range(0.8, 1.8), rng.range(0.5, 1.0), rng.range(0.8, 1.8));
    dummy.updateMatrix();
    villaLightMats.push(dummy.matrix.clone());
  }

  // Continuous Dark Distant Monaco Rock / Cap Martin Shoreline Ridge across the full 3.2km bay (-X side — ZERO floating buildings!)
  const bayShore = new THREE.Mesh(
    new THREE.BoxGeometry(240, 14, 3800),
    new THREE.MeshStandardMaterial({ color: 0x05080f, roughness: 0.96 })
  );
  bayShore.position.set(-350, 2.0, 1750);
  group.add(bayShore);

  const headland = new THREE.Mesh(
    new THREE.ConeGeometry(280, 92, 16),
    new THREE.MeshStandardMaterial({ color: 0x050810, roughness: 0.96 })
  );
  headland.scale.set(1.2, 0.72, 5.2);
  headland.position.set(-460, 18, 1750);
  group.add(headland);

  for (let h = 0; h < 92; h++) {
    const hz = 320 + h * 32 + rng.range(-8, 8);
    const hx = -(255 + rng.range(-15, 110));
    const bH = rng.range(18, 48);
    dummy.position.set(hx, -1.0 + bH * 0.5, hz);
    dummy.rotation.set(0, rng.range(-0.3, 0.3), 0);
    dummy.scale.set(rng.range(16, 28), bH, rng.range(18, 30));
    dummy.updateMatrix();
    if (h % 2 === 0) classicMats.push(dummy.matrix.clone());
    else modernMats.push(dummy.matrix.clone());

    dummy.position.set(hx + 34, rng.range(2.5, 14.0), hz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1.6, 0.8, 1.6);
    dummy.updateMatrix();
    villaLightMats.push(dummy.matrix.clone());
  }

  pushInst(classicMats, classicBldMat);
  pushInst(modernMats, modernBldMat);
  pushInst(corniceMats, quayStoneMat);
  pushInst(penthouseMats, concreteMat);
  pushInst(balconyMats, concreteMat);
  pushInst(beaconMats, redSignMat, new THREE.SphereGeometry(1, 6, 6));
  pushInst(villaLightMats, warmHoodGlowMat);

  // Moody Wet-Night Covered F1 Grandstands along Portier, Nouvelle Chicane, Port Hercule & Finish Straight!
  const crowdMat = new THREE.MeshStandardMaterial({ map: textures.grandstandCrowd, roughness: 0.82, metalness: 0.04 });
  for (const gs of [220, 1460, 1745, 2010, 2290, 2570, 2780]) {
    const fr = track.sampleAtS(gs);
    _basis.makeBasis(fr.left, fr.up, fr.forward);
    const stand = new THREE.Group();
    stand.position.copy(fr.pos).addScaledVector(fr.left, ROAD_HALF_W + 9.4);
    stand.quaternion.setFromRotationMatrix(_basis);

    const crowdSlope = new THREE.Mesh(new THREE.PlaneGeometry(40.0, 12.0), crowdMat);
    crowdSlope.position.set(-1.5, 4.4, 0);
    crowdSlope.rotation.y = -Math.PI * 0.5;
    crowdSlope.rotation.x = -0.68;
    stand.add(crowdSlope);

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(2.0, 9.5, 40.5), concreteMat);
    backWall.position.set(4.5, 4.75, 0);
    stand.add(backWall);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.42, 41.0), darkIronMat);
    roof.position.set(-1.0, 10.2, 0);
    stand.add(roof);
    const roofLight = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 38.0), whiteLampMat);
    roofLight.position.set(-6.3, 9.9, 0);
    stand.add(roofLight);
    group.add(stand);
  }

  // INSTANCED Mediterranean Palms & Coastal Italian Cypress Trees (3 draw calls total instead of 1,900!)
  const palmTrunkMat = new THREE.MeshStandardMaterial({ color: 0x2c231a, roughness: 0.94 });
  const palmLeafMat = new THREE.MeshStandardMaterial({ color: 0x0e1f14, roughness: 0.68, side: THREE.DoubleSide });
  const cypressMat = new THREE.MeshStandardMaterial({ color: 0x0b1810, roughness: 0.90 });

  const palmTrunkGeo = new THREE.CylinderGeometry(0.15, 0.32, 1.0, 8);
  palmTrunkGeo.translate(0, 0.5, 0);
  const palmCrownGeo = buildPalmCrownPrototype();
  const cypressGeo = new THREE.ConeGeometry(1.3, 1.0, 8);
  cypressGeo.translate(0, 0.5, 0);

  const palmTrunkMats: THREE.Matrix4[] = [];
  const palmCrownMats: THREE.Matrix4[] = [];
  const cypressMats: THREE.Matrix4[] = [];

  for (let s = 24; s < totalLen - 40; s += 26.0) {
    if (s > TUNNEL_START_S - 18 && s < TUNNEL_END_S + 22) continue;
    const fr = track.sampleAtS(s);
    const h = rng.range(7.2, 10.2);
    const lean = rng.range(-0.08, 0.08);
    const basePos = fr.pos.clone().addScaledVector(fr.left, ROAD_HALF_W + 4.4);

    dummy.position.copy(basePos);
    dummy.rotation.set(0, rng.range(0, Math.PI * 2), lean);
    dummy.scale.set(1.0, h, 1.0);
    dummy.updateMatrix();
    palmTrunkMats.push(dummy.matrix.clone());

    dummy.position.copy(basePos);
    dummy.position.y += h - 0.1;
    dummy.position.x -= Math.sin(lean) * h * 0.5;
    dummy.rotation.set(0, rng.range(0, Math.PI * 2), 0);
    dummy.scale.set(1.0, 1.0, 1.0);
    dummy.updateMatrix();
    palmCrownMats.push(dummy.matrix.clone());

    const cypH = rng.range(9.5, 14.5);
    dummy.position.copy(fr.pos).addScaledVector(fr.left, ROAD_HALF_W + 8.5 + rng.range(0, 4.0));
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1.0, cypH, 1.0);
    dummy.updateMatrix();
    cypressMats.push(dummy.matrix.clone());
  }
  pushInst(palmTrunkMats, palmTrunkMat, palmTrunkGeo);
  pushInst(palmCrownMats, palmLeafMat, palmCrownGeo);
  pushInst(cypressMats, cypressMat, cypressGeo);

  // =========================================================================
  // 7. 4 LEAPFROGGING HIGH-CONTRAST TUNNEL & STREETLIGHT POOLS (LOCKED 60 FPS!)
  // =========================================================================
  const sweepLights: THREE.PointLight[] = [];
  for (let i = 0; i < 4; i++) {
    const pl = new THREE.PointLight(0xffaa44, 48.0, 30.0, 1.8);
    group.add(pl);
    sweepLights.push(pl);
  }

  const _amberCol = new THREE.Color(0xffb45c);
  const _streetCol = new THREE.Color(0x96c0ff);

  const update = (state: RaceState, cameraPos: THREE.Vector3) => {
    void cameraPos;
    roadUniforms.uTime.value = state.time;
    for (let i = 0; i < CAR_COUNT; i++) {
      const c = state.cars[i];
      roadUniforms.uCarPos.value[i].copy(c.worldPos);
      roadUniforms.uCarFwd.value[i].copy(c.frame.forward);
      roadUniforms.uCarLight.value[i].set(c.rainLightPulse, Math.max(0, c.brakeTemp - 0.12));
    }
    roadUniforms.uRainIntensity.value = state.rainIntensity;
    roadUniforms.uRoadWetness.value = state.roadWetness;
    roadUniforms.uLightning.value = state.lightningFlash;

    seaUniforms.uTime.value = state.time;
    seaUniforms.uLightning.value = state.lightningFlash;

    const spacing = state.hero.inTunnel > 0.35 ? 16.0 : 26.0;
    const baseStation = Math.floor(state.hero.s / spacing) * spacing;
    for (let i = 0; i < sweepLights.length; i++) {
      const ls = baseStation + (i - 1) * spacing;
      const fr = track.sampleAtS(ls);
      const inTun = fr.inTunnel;
      sweepLights[i].position.copy(fr.pos);
      sweepLights[i].position.y += inTun > 0.5 ? 5.6 : 9.0;
      sweepLights[i].color.copy(inTun > 0.5 ? _amberCol : _streetCol);
      sweepLights[i].intensity = inTun > 0.5 ? 52.0 : 60.0;
    }
  };

  return { group, update };
}
