# MONACO IN THE RAIN

A **100% procedural, zero-external-asset, real-time 3D Formula 1 night race** set on a full-scale **3.15 km Monaco street circuit**, built with **Three.js, custom GLSL shaders, TypeScript, Vite, and the Web Audio API** running at **60 FPS** in the browser.

No `.glb`/`.gltf` models, no external texture packs, no HDRIs, and no audio files — every F1 car, carbon-fiber weave, livery, tire tread, Monte Carlo building, superyacht, wet-tarmac puddle, ballistic spark, and Doppler V10 engine sound is generated procedurally in code.

![Monaco in the Rain — Port Hercule 3-Wide Cloudburst Battle](screenshots/04-port-hercule-cloudburst.png)

---

## Visual Highlights

| Portier Dry Opening Pack (`t = 3.2s`) | 302 km/h Larvotto Tunnel Slipstream (`t = 14.2s`) |
| :---: | :---: |
| ![Portier Opening Pack](screenshots/01-portier-pack.png) | ![Larvotto Tunnel 302 km/h](screenshots/02-larvotto-tunnel.png) |

| Nouvelle Chicane 6-Car Braking (`t = 24.4s`) | Finish Gantry Storm Photo Finish (`t = 42.0s`) |
| :---: | :---: |
| ![Nouvelle Chicane Braking](screenshots/03-nouvelle-chicane.png) | ![Finish Gantry Storm Photo Finish](screenshots/05-finish-gantry-storm.png) |

---

## Key Features

- **6 Competing 2025 Formula 1 Cars**:
  - Distinct team liveries (`#16 SCUDERIA`, `#1 VELOCE`, `#4 PAPAYA`, `#44 APEX GP`, `#14 BRITANNIA`, `#10 RIVIERA`) with unmirrored nose, engine-cover, sidepod, and rear-wing graphics generated via HTML5 Canvas PBR maps.
  - True 2025 FIA proportions (`5.63m × 2.00m × 0.95m`) with chiseled monocoque & spatula nose, shark-mouth overbite undercut sidepods, razor-thin 4-element sweeping front wing, spoon carbon rear wing + DRS flap, painted Halo, recessed cockpit with driver shoulders/gloves/helmet, curved carbon wheel brows, 18" BBS spun-carbon wheel covers, wider rear tires (`0.405m` vs `0.310m`), and cherry-red glowing carbon-ceramic brakes.
  - Shared geometry cache + `mergeGeometries` batching (~16 draw calls per car) for sustained **60 FPS** at `1920×1080`.
- **True 1:1 Metric Physics & Suspension**:
  - Full-scale `3.15 km` spline (`7,200` arc-length divisions) where `1 m/s = 1.0 m` traveled and wheel spin matches exact rolling distance (`θ = s / R`).
  - Velocity-aligned chassis heading (zero crab-walking), 2nd-order damped pushrod suspension ODEs (braking nose dive, acceleration squat, lateral body roll, aerodynamic squat, and physical apex-kerb bounce), wet-track oversteer slip with front-wheel countersteering, and front-tire threshold braking lockup smoke.
- **Dry-to-Cloudburst Weather Arc**:
  - **0–27s (Portier, Larvotto Tunnel, Nouvelle Chicane)**: Crystal-clear dry Monaco night with gritty charcoal tarmac, zero rain/spray, and pure V10 audio.
  - **27–45s (Port Hercule, Swimming Pool S, Finish Gantry)**: A lightning flash at `27.2s` unleashes a sudden late-race cloudburst — pouring diagonal rain needles, dark mirror-wet puddles with concentric raindrop ripples, 6-car crimson rooster-tail spray, strobing 4 Hz FIA rain lights, and storm audio.
- **8 Real Physical Broadcast & Cinema Cameras**:
  - Combines spring-lagged Russian-arm & tunnel chase shots, a Port Hercule waterfront helicopter sweep, and **5 fixed FIA kerbside telephoto whip-pan cameras** (Tunnel Mouth, Tunnel Exit, Nouvelle Chicane Apex, Swimming Pool S, and Finish Line).
- **Real-Time Monaco Night Circuit & Surroundings**:
  - Custom GLSL tarmac shader projecting contact AO shadows, pulsing rear rain-light mirror trails, and front brake glow for all 6 cars.
  - High-density Belle Époque & Marina high-rise facades (dedicated window-only `emissiveMap`), 3D balconies, rooftop beacons, 160 hillside villa lights, 710m curved Larvotto Tunnel with alternating sodium/LED strips and seaside arches, dark rain-rippled Mediterranean harbor water, 22 sleek smoked-glass Italian superyachts, instanced Riviera gooseneck streetlamps, galvanized Armco barriers, catch fencing, floodlight cones, grandstands, and instanced coastal palms & cypresses.
- **Physical Doppler Stereo Web Audio**:
  - Auto-starts on load without requiring a click — dual Hero + Nearest-Rival multi-harmonic V10 engines with true acoustic Doppler shift (`f_obs = f_src · 343 / (343 + v_radial)`) and `StereoPannerNode` left-to-right pass-by panning, stereo Larvotto Tunnel delay reverb, upshift ignition cuts, downshift exhaust pops, and dynamic rain & tire-spray noise.

---

## Tech Stack

- **Three.js (`0.172.0`)** — WebGL2 rendering, `EffectComposer`, 4× MSAA half-float render target, `UnrealBloomPass`, `PMREMGenerator` IBL, `InstancedMesh`, `BufferGeometryUtils`
- **GLSL** — Custom shaders for dry-to-wet tarmac, harbor sea, night sky, volumetric floodlights, world-space curved ballistic titanium sparks, rooster-tail spray, rain needles, exhaust flame pops, and 70mm filmic grading
- **TypeScript (`5.7`) + Vite (`6.4`)** — Modular architecture & fast production bundling
- **Web Audio API** — 100% synthesized stereo V10 Doppler & weather soundscape
- **Playwright** — Automated headless 1080p QA capture script (`scripts/capture_qa.mjs`)

---

## Quick Start

```bash
npm install
npm run dev
```

Open **http://127.0.0.1:5177/** in a WebGL2-capable browser.

### Production Build

```bash
npm run build
npm run preview
```

### Controls

The viewport is pure full-bleed cinema with zero buttons or text overlays (only a `2px` bottom progress bar):

- `Space` — Play / Pause
- `R` — Restart from `0:00`
- `F` — Toggle Fullscreen

---

## Project Structure

```text
monaco-in-the-rain/
├── index.html
├── package.json
├── tsconfig.json
├── prompt.md                       # Full architectural specification
├── screenshots/                    # Verified 1920x1080 real-time renders
├── scripts/
│   └── capture_qa.mjs              # Headless 1080p QA & FPS verification script
└── src/
    ├── main.ts                     # Renderer, post-processing pipeline & loop
    ├── style.css                   # Full-bleed viewport & 2px progress bar
    ├── animation/Timeline.ts       # 8-camera broadcast & cinema rig
    ├── atmosphere/MonacoSky.ts     # Night sky dome, lightning & PMREM IBL
    ├── audio/ProceduralAudio.ts    # Stereo Doppler V10, tunnel echo & storm audio
    ├── car/F1Car.ts                # 2025 F1 aero geometry, BBS wheels & batching
    ├── core/
    │   ├── CircuitPhysics.ts       # 3.15 km 1:1 spline, 6-car pack & suspension ODEs
    │   └── SeededRandom.ts         # Deterministic PRNG & noise helpers
    ├── effects/RainAndSparks.ts    # World-space ballistic sparks, spray & rain
    ├── ui/Controls.ts              # Minimal keyboard controls & progress hairline
    ├── utils/ProceduralTextures.ts # Runtime Canvas PBR & livery generator
    └── world/MonacoCircuit.ts      # Wet tarmac shader, tunnel, city & superyachts
```

---

## License

[MIT](LICENSE)
