import './style.css';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import { CAR_COUNT, DURATION, GRID_TEAMS, MonacoTrack, RaceState, evaluateRaceState } from './core/CircuitPhysics';
import { createMonacoTextures } from './utils/ProceduralTextures';
import { createF1Car } from './car/F1Car';
import { createMonacoCircuit } from './world/MonacoCircuit';
import { createMonacoAtmosphere } from './atmosphere/MonacoSky';
import { createRainAndSparks } from './effects/RainAndSparks';
import { createMonacoTimeline } from './animation/Timeline';
import { ProceduralMonacoAudio } from './audio/ProceduralAudio';
import { createMinimalControls } from './ui/Controls';

/** GLSL ES 1.00 Safe Half-Float NaN/Inf Sanitizer before UnrealBloomPass */
const SanitizeShader = {
  uniforms: { tDiffuse: { value: null } },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    varying vec2 vUv;
    float cleanVal(float v) {
      return (v >= 0.0 && v <= 20.0) ? v : (v > 20.0 ? 20.0 : 0.0);
    }
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      gl_FragColor = vec4(cleanVal(c.r), cleanVal(c.g), cleanVal(c.b), 1.0);
    }
  `
};

/**
 * Wet-Night Cinema 70mm Film Grade:
 * Deep midnight Riviera teal-navy shadows, crisp warm amber tunnel & yacht highlights,
 * subtle anamorphic wet-lens vignette, and fine cinema film grain!
 */
const FilmicGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uTunnel: { value: 0 },
    uSpeedBlur: { value: 0 }
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uTunnel;
    uniform float uSpeedBlur;
    varying vec2 vUv;

    float rand(vec2 co) {
      return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      // Subtle peripheral radial speed sensation at 250-305 km/h (center stays 100% razor-sharp!)
      vec2 centered = vUv - 0.5;
      float r2 = dot(centered, centered);
      float blurAmt = smoothstep(0.08, 0.42, r2) * uSpeedBlur * 0.0045;
      vec3 col = texture2D(tDiffuse, vUv).rgb;
      if (blurAmt > 0.0002) {
        col = col * 0.56
          + texture2D(tDiffuse, vUv - centered * blurAmt).rgb * 0.26
          + texture2D(tDiffuse, vUv - centered * blurAmt * 2.1).rgb * 0.18;
      }
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));

      vec3 shadowTint = mix(vec3(0.92, 0.98, 1.08), vec3(1.03, 0.96, 0.90), uTunnel * 0.65);
      vec3 hiTint = mix(vec3(1.05, 1.01, 0.95), vec3(1.10, 1.00, 0.88), uTunnel * 0.6);
      col *= mix(shadowTint, hiTint, smoothstep(0.06, 0.62, luma));

      col = mix(vec3(dot(col, vec3(0.299, 0.587, 0.114))), col, 1.11);

      float vig = smoothstep(0.96, 0.28, length(centered * vec2(1.15, 1.0)));
      col *= mix(0.74, 1.0, vig);

      float grain = (rand(vUv * 1200.0 + fract(uTime * 23.1)) - 0.5) * 0.014;
      col = max(col + grain, vec3(0.0));

      gl_FragColor = vec4(col, 1.0);
    }
  `
};

declare global {
  interface Window {
    __MONACO__: {
      seek: (t: number) => void;
      pause: () => void;
      play: () => void;
      getTime: () => number;
      getDuration: () => number;
      getAudioState: () => string;
      getStats: () => { time: number; kmh: number; gear: number; rpm: number; s: number; inTunnel: number };
    };
  }
}

function bootstrap() {
  const canvas = document.getElementById('scene-canvas') as HTMLCanvasElement;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance'
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.25, 4200);

  // 1. Permanently High-Quality 2048px/1024px Procedural F1 & Monaco PBR Textures
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const textures = createMonacoTextures(maxAniso);

  // 2. Authoritative Monaco Street Circuit Spline + Wet Tarmac + Larvotto Tunnel + Port Hercule Mega-Yachts!
  const track = new MonacoTrack();
  const circuit = createMonacoCircuit(track, textures);
  scene.add(circuit.group);

  // 3. Stormy Midnight Riviera Atmosphere, Volumetric Storm Clouds & Wet-City PMREM IBL!
  const atmosphere = createMonacoAtmosphere(scene, renderer);

  // 4. Full Pack of 6 Competing Museum-Grade 2025 Formula 1 Cars (#16, #1, #4, #44, #14, #10)!
  const f1Cars = GRID_TEAMS.map((teamId, idx) => {
    const car = createF1Car(textures, teamId, idx === 0);
    scene.add(car.group);
    return car;
  });
  const carAnchors = f1Cars.map((c) => c.anchors);

  // 5. Extreme Wet Rooster-Tail Spray, Ballistic Titanium Floor Sparks & Diagonal Night Rain!
  const rainAndSparks = createRainAndSparks(track);
  scene.add(rainAndSparks.group);

  // 6. 8-Camera Real Broadcast & 70mm IMAX Physics-Driven Camera Choreography
  const timeline = createMonacoTimeline(track);

  // 7. Default-On Screaming V10 Formula 1 & Monaco Night Rain Stereo Web Audio
  const audio = new ProceduralMonacoAudio();
  audio.startAlwaysOn();

  // 8. 4x MSAA Half-Float Post-Processing Pipeline (Wet Night Bloom + Filmic Grade!)
  const w0 = Math.max(1, window.innerWidth);
  const h0 = Math.max(1, window.innerHeight);
  const dpr = renderer.getPixelRatio();
  const rt = new THREE.WebGLRenderTarget(w0 * dpr, h0 * dpr, {
    type: THREE.HalfFloatType,
    samples: 4
  });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new ShaderPass(SanitizeShader));

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(w0, h0),
    0.21, // crisp wet-night optical bloom ONLY around true bright light sources (rain light, sparks, brake rotors, lamps!)
    0.42,
    1.25
  );
  composer.addPass(bloomPass);

  const filmicPass = new ShaderPass(FilmicGradeShader);
  composer.addPass(filmicPass);
  composer.addPass(new OutputPass());

  let simTime = 0.0;
  let isPlaying = true;
  let lastNow = performance.now();
  const raceState: RaceState = evaluateRaceState(track, 0);

  const controls = createMinimalControls({
    onTogglePlay: () => {
      isPlaying = !isPlaying;
      lastNow = performance.now();
    },
    onRestart: () => {
      simTime = 0.0;
      isPlaying = true;
      lastNow = performance.now();
    }
  });

  const renderAtTime = (t: number) => {
    evaluateRaceState(track, t, raceState);
    renderer.toneMappingExposure = raceState.exposure;

    for (let i = 0; i < CAR_COUNT; i++) {
      f1Cars[i].update(raceState.cars[i]);
    }
    timeline.update(raceState, camera);

    atmosphere.update(raceState, camera.position);
    circuit.update(raceState, camera.position);
    rainAndSparks.update(raceState, carAnchors, timeline.motion);

    audio.update(raceState, timeline.motion, isPlaying);
    canvas.dataset.audioState = audio.getAudioState();

    filmicPass.uniforms.uTime.value = t;
    filmicPass.uniforms.uTunnel.value = raceState.hero.inTunnel;
    filmicPass.uniforms.uSpeedBlur.value = timeline.motion.speedBlur;
    controls.updateProgress(t);

    composer.render();
  };

  window.addEventListener('resize', () => {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    bloomPass.setSize(w, h);
  });

  window.__MONACO__ = {
    seek: (t: number) => {
      isPlaying = false;
      simTime = Math.max(0, Math.min(DURATION, t));
      renderAtTime(simTime);
    },
    pause: () => { isPlaying = false; },
    play: () => { isPlaying = true; lastNow = performance.now(); },
    getTime: () => simTime,
    getDuration: () => DURATION,
    getAudioState: () => audio.getAudioState(),
    getStats: () => ({
      time: Number(simTime.toFixed(2)),
      kmh: Math.round(raceState.hero.kmh),
      gear: raceState.hero.gear,
      rpm: Math.round(raceState.hero.rpm),
      s: Math.round(raceState.hero.s),
      inTunnel: Number(raceState.hero.inTunnel.toFixed(2))
    })
  };

  const animate = (now: number) => {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, Math.max(0, (now - lastNow) * 0.001));
    lastNow = now;
    if (isPlaying) {
      simTime += dt;
      if (simTime >= DURATION) simTime = simTime % DURATION;
    }
    renderAtTime(simTime);
  };

  renderAtTime(0);
  requestAnimationFrame(animate);
}

bootstrap();
