# PROJECT: MONACO IN THE RAIN — Formula 1 Night Tunnel & Wet Street Circuit

**Category:** Procedural 3D Real-Time Multi-Car Motorsport Cinematic, True 1:1 Vehicle Dynamics, Broadcast Cinematography & Physical Doppler V10 Audio  
**Stack:** Three.js + Custom GLSL Shaders + TypeScript + Vite + Web Audio API  
**Constraint:** **100% Procedural — Zero External Assets** (no `.glb`/`.gltf`, no downloaded textures/HDRIs, no audio files)

---

## Master Prompt

Build **MONACO IN THE RAIN**, a **100% procedural, zero-external-asset, 45-second real-time 70mm IMAX & FIA Broadcast 3D cinematic** in Three.js + TypeScript + Vite + GLSL + Web Audio API depicting a **true 1:1 metric 3.15 km 6-car wet-night Formula 1 Grand Prix battle through Monaco's Portier sweep, 710m curved Larvotto Tunnel, Nouvelle Chicane heavy-braking kerb duel, Port Hercule Superyacht waterfront, Swimming Pool S-chicane, and Start/Finish gantry** at locked **60.7 FPS (`1920×1080`)**, with **zero on-screen buttons, zero on-screen text, and default-on physical Doppler stereo Web Audio without clicking**.

### 1. True 1:1 Metric Vehicle Dynamics & 6-Car Human Racing Pack (`CircuitPhysics.ts`)
- **Full-Scale 3.15 km Circuit de Monaco Spline (`7,200` arc-length divisions, `DIST_SCALE = 1.0`)**: Exact 1:1 metric integration (`ds = v·dt`, `θ_wheel = s / 0.36m`) so every kerb, puddle, tunnel light, and tire revolution matches real 85 → 307 km/h speed with zero sliding or spline vibration.
- **Velocity-Aligned Chassis Kinematics (Zero Crab-Walking)**: Each car's heading quaternion aligns to its exact 3D world velocity vector `V(t) = dP/dt`, layered with **2nd-order damped pushrod suspension ODEs** for longitudinal braking dive/squat, lateral G-force body roll, aerodynamic downforce squat, and real physical kerb-strike rumble bounce when clipping apex kerbs (`|lat| > 3.1m`), plus wet-track rear oversteer snap & front-wheel countersteering.
- **6 Distinct Competing F1 Drivers** (`#16 SCUDERIA`, `#1 VELOCE`, `#4 PAPAYA`, `#44 APEX GP`, `#14 BRITANNIA`, `#10 RIVIERA`) with independent braking points, braking-zone compression, organic human steering micro-corrections, outside-inside-outside cornering lines, and front-tire threshold braking lockup vapor.

### 2. Museum-Grade 2025 Formula 1 Aero & 18" BBS Wheels (`F1Car.ts`, `ProceduralTextures.ts`)
- **True 2025 FIA Proportions (`5.63m × 2.00m × 0.95m`)**: Chiseled trapezoidal monocoque tapering to a flat-rounded spatula nose, recessed dark cockpit with driver shoulders, gloved arms, butterfly steering wheel, curved foam headrest, painted aerodynamic Halo, and multi-part Bell/Schuberth helmet turning into corners.
- **Sculpted Aero & Razor-Thin Wings**: Shark-mouth overbite downwash sidepods with concave "bathtub" cooling gullies and baked undercut AO gradients, razor-thin (`10–14mm`) 4-element sweeping cambered front wing with inward-canted endplates and micro titanium slot clips, spoon carbon rear mainplane, branded right-side-up DRS flap, and 7-strake Venturi diffuser.
- **18" Wheels & Wide Rear Tires**: `31%` wider rear tires (`0.405m`) vs fronts (`0.310m`), velvety matte Pirelli Full-Wet rubber (`roughnessMap 0.80–0.92` with glossy wet channels), curved circular-arc carbon over-wheel wake deflectors ("wheel brows"), concave spun-carbon 18" BBS aero wheel covers, solid inner brake drums, and cross-drilled carbon-ceramic discs glowing cherry-red inside the rim under braking.
- **60+ FPS Shared Geometry Cache & `mergeGeometries` Batching**: ~16 draw calls per car with distinct non-repeating sponsor/number typography hierarchy across nose, engine cover, sidepods, and rear wing.

### 3. 8 Real Physical Broadcast & IMAX Cameras (`Timeline.ts`)
1. **Shot 0 (`0.0–6.2s`)**: Low Russian-Arm camera car with physical acceleration-lag spring inertia (Portier Wet Pack Charge).
2. **Shot 1 (`6.2–9.8s`)**: **Fixed trackside telephoto kerb camera** at Larvotto Tunnel mouth (`s = 496m`) whip-panning as all 6 cars blast past at 275 km/h.
3. **Shot 2 (`9.8–16.0s`)**: Spring-lagged low Larvotto Tunnel chase cam at 302 km/h (side-by-side slipstream pass on `#44`).
4. **Shot 3 (`16.0–20.6s`)**: **Fixed trackside low-angle camera** at Larvotto Tunnel exit (`s = 1275m`) watching all 6 cars explode into pouring rain at 306 km/h.
5. **Shot 4 (`20.6–27.6s`)**: **Fixed telephoto broadcast camera** at Nouvelle Chicane apex (`s = 1797m`) framing all 6 cars braking violently from 306 → 85 km/h and hopping the kerb.
6. **Shot 5 (`27.6–36.4s`)**: Port Hercule waterfront helicopter sweep framing the 3-wide `#16 / #1 / #4` battle against 22 glowing superyachts and shimmering midnight harbor water.
7. **Shot 6 (`36.4–40.4s`)**: **Fixed kerbside camera** at Swimming Pool S-chicane (`s = 2502m`) catching violent high-speed kerb flicks.
8. **Shot 7 (`40.4–45.0s`)**: Low 3-wide photo-finish chase releasing at `43.2s` into a **fixed Finish-Line Gantry telephoto victory camera** (`s = 2894m`).

### 4. True World-Space Ballistic VFX, 6-Car Wet Tarmac & Physical Doppler Audio
- **Dynamic Dry-to-Cloudburst Weather Arc**: Acts I–III (`0–27s`: Portier, Larvotto Tunnel, and Nouvelle Chicane) run completely **dry** with crisp charcoal asphalt, zero rain/spray, and pure unfiltered V10 audio; a lightning flash at `27.2s` triggers a dramatic **late Monaco cloudburst (`27–45s`)** across Port Hercule, Swimming Pool S, and the Finish Gantry as torrential rain, mirror-wet rain-rippled puddles, crimson rooster-tail spray, wet oversteer snaps, and storm audio swell in naturally.
- **World-Space Curved Ballistic Sparks & Lockup Smoke** (`RainAndSparks.ts`): `720` titanium sparks emitted from historical curved track points `s_emit = s - v·age` flying tangentially with exponential air drag and double asphalt bounce restitution (`e = 0.46`), `600` curved-track rooster-tail water plumes + front-tire braking lockup vapor puffs, and `3,600` diagonal pouring night rain needles (3 draw calls total).
- **6-Car Wet Monaco Tarmac & Full 3.15 km Surroundings** (`MonacoCircuit.ts`): All 6 cars project dark contact AO shadows, pulsing crimson rain-light mirror streaks, and front brake glow onto dark-obsidian rain-rippled puddles; high-density window-only emissive Monte Carlo towers, 22 sleek smoked-glass Italian Superyachts, dark Mediterranean harbor water, instanced gooseneck streetlamps, weathered galvanized Armco, and grounded Monaco Bay skyline visible behind the yachts and through the tunnel arches.
- **Default-On True Camera-Relative Doppler Stereo V10 Audio** (`ProceduralAudio.ts`): Dual Hero + Nearest-Rival V10 voices computing exact physical Doppler shift (`f_obs = f_src · 343 / (343 + v_radial)`) and real left-to-right `StereoPannerNode` pass-by panning on every fixed trackside camera, plus Larvotto Tunnel stereo echo reverb, gearshift ignition cuts, downshift overrun pops, and decorrelated stereo pouring rain & tire spray.
