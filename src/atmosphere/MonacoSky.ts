import * as THREE from 'three';
import { RaceState } from '../core/CircuitPhysics';

export interface MonacoAtmosphereRig {
  update: (state: RaceState, cameraPos: THREE.Vector3) => void;
  dispose: () => void;
}

/**
 * Deep Midnight Stormy Riviera Sky, Dark Moody Wet-Night PMREM Environment Reflections
 * (eliminates grey ambient fog wash!), & Tracking Shadow Rig!
 */
export function createMonacoAtmosphere(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer
): MonacoAtmosphereRig {
  const skyUniforms = {
    uTime: { value: 0 },
    uRain: { value: 0 },
    uLightning: { value: 0 }
  };

  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uRain;
      uniform float uLightning;
      varying vec3 vDir;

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
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.54;
        for (int i = 0; i < 4; i++) {
          v += a * n2(p);
          p = p * 2.06 + vec2(7.3, 11.1);
          a *= 0.48;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vDir);
        float y = max(d.y, 0.0);

        // Deep dramatic midnight Mediterranean sky (ZERO flat milky grey haze!)
        vec3 zenith = vec3(0.004, 0.008, 0.018);
        vec3 midSky = vec3(0.011, 0.020, 0.042);
        vec3 cityGlow = vec3(0.085, 0.056, 0.044);

        vec3 col = mix(midSky, zenith, pow(y, 0.55));
        float horizBand = exp(-y * 6.0);
        float hillsideGlow = smoothstep(-0.45, 0.65, d.x);
        col += cityGlow * horizBand * (0.24 + 0.85 * hillsideGlow);

        // Crisp clear Monaco night sky early -> thickening storm cloud deck as the late cloudburst rolls in!
        if (d.y > 0.015) {
          vec2 cuv = d.xz / (d.y + 0.18) * 1.18 + vec2(uTime * 0.014, -uTime * 0.008);
          float c = fbm(cuv);
          float cMask = smoothstep(mix(0.48, 0.28, uRain), 0.78, c) * smoothstep(0.015, 0.14, d.y);
          vec3 cloudDark = vec3(0.006, 0.011, 0.022);
          vec3 cloudUnderGlow = mix(vec3(0.068, 0.052, 0.048), vec3(0.32, 0.44, 0.68), uLightning);
          vec3 cloudCol = mix(cloudDark, cloudUnderGlow, smoothstep(0.25, 0.82, c) * (0.42 + 0.58 * horizBand + uLightning));
          col = mix(col, cloudCol, cMask * mix(0.55, 0.92, uRain));
        }

        // Distant Mediterranean sheet-lightning pulse high over the open seaward (-X) storm deck
        float bolt = uLightning * exp(-pow(d.x + 0.55, 2.0) * 6.0) * exp(-pow(d.y - 0.24, 2.0) * 12.0);
        col += vec3(0.50, 0.68, 1.10) * bolt;

        gl_FragColor = vec4(col, 1.0);
      }
    `
  });

  const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(2800, 32, 20), skyMat);
  skyMesh.frustumCulled = false;
  skyMesh.renderOrder = -10;
  scene.add(skyMesh);

  // High-Contrast Deep Midnight Wet-City PMREM Environment Map (crisp speculars on satin F1 paint & smoked glass!)
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x050912);
  const stripGeo = new THREE.PlaneGeometry(16, 1.4);
  const amberCard = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.4, 0.5), side: THREE.DoubleSide });
  const coolCard = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 1.9, 2.8), side: THREE.DoubleSide });
  const cityCard = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.85, 0.55, 0.30), side: THREE.DoubleSide });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const m = new THREE.Mesh(stripGeo, i % 2 === 0 ? amberCard : coolCard);
    m.position.set(Math.cos(a) * 12, 7.8, Math.sin(a) * 12);
    m.lookAt(0, 0, 0);
    envScene.add(m);
  }
  const horizonRing = new THREE.Mesh(new THREE.CylinderGeometry(16, 16, 2.0, 24, 1, true), cityCard);
  horizonRing.position.y = 0.5;
  envScene.add(horizonRing);
  const envRT = pmrem.fromScene(envScene, 0.03);
  scene.environment = envRT.texture;
  pmrem.dispose();

  // Deep moody rainy midnight Riviera haze (keeps yachts & Monte Carlo skyline crisp!)
  const fog = new THREE.FogExp2(0x040812, 0.00145);
  scene.fog = fog;

  const keyLight = new THREE.DirectionalLight(0x9ec0ff, 1.35);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 120;
  const sb = 16;
  keyLight.shadow.camera.left = -sb;
  keyLight.shadow.camera.right = sb;
  keyLight.shadow.camera.top = sb;
  keyLight.shadow.camera.bottom = -sb;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.03;
  scene.add(keyLight);
  scene.add(keyLight.target);

  const hemi = new THREE.HemisphereLight(0x3a5896, 0x1a1513, 0.72);
  scene.add(hemi);

  const _fogOut = new THREE.Color(0x040812);
  const _fogTun = new THREE.Color(0x100b07);

  const update = (state: RaceState, cameraPos: THREE.Vector3) => {
    skyMesh.position.copy(cameraPos);
    skyUniforms.uTime.value = state.time;
    skyUniforms.uRain.value = state.rainIntensity;
    skyUniforms.uLightning.value = state.lightningFlash;

    keyLight.target.position.copy(state.hero.worldPos);
    keyLight.position.copy(state.hero.worldPos).add(new THREE.Vector3(-18, 36, -14));
    keyLight.intensity = 1.20 + 1.8 * state.lightningFlash - 0.50 * state.hero.inTunnel;

    fog.color.lerpColors(_fogOut, _fogTun, state.hero.inTunnel * 0.72);
    fog.density = 0.00135 + 0.00045 * (1.0 - state.hero.inTunnel);
  };

  const dispose = () => {
    envRT.dispose();
  };

  return { update, dispose };
}
