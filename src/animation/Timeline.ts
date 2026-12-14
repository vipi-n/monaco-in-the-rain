import * as THREE from 'three';
import {
  CHICANE_APEX_S,
  DURATION,
  FINISH_LINE_S,
  MonacoTrack,
  RaceState,
  SWIM_POOL_S,
  TUNNEL_END_S,
  TUNNEL_START_S
} from '../core/CircuitPhysics';
import { clamp, lerp, smoothstep } from '../core/SeededRandom';

export interface CameraMotionState {
  shotIndex: number;
  isTracksideFixed: boolean;
  cameraPos: THREE.Vector3;
  cameraVel: THREE.Vector3; // True 3D metric velocity (m/s) for physical acoustic Doppler shift!
  cameraRight: THREE.Vector3;
  cameraFwd: THREE.Vector3;
  speedBlur: number; // 0..1 subtle speed sensation drive
}

export interface MonacoCameraRig {
  motion: CameraMotionState;
  update: (state: RaceState, camera: THREE.PerspectiveCamera) => void;
}

/**
 * 8 Real Physical Broadcast & 70mm IMAX Formula 1 Cameras (ZERO robotic car-bolted drone look!):
 *  Shot 0 ( 0.0 –  6.2s): Low Russian-Arm Camera Car with real acceleration inertia (Portier Wet Pack Charge)
 *  Shot 1 ( 6.2 –  9.8s): FIXED Trackside Telephoto Kerb Cam at Larvotto Tunnel Mouth (275 km/h Doppler Whip-Pan!)
 *  Shot 2 ( 9.8 – 16.0s): Spring-Lagged Low Tunnel Chase Cam (300 km/h Side-by-Side Slipstream Pass on #44!)
 *  Shot 3 (16.0 – 20.6s): FIXED Low-Angle Trackside Cam at Larvotto Tunnel Exit (306 km/h Rain Explosion Whip-Pan!)
 *  Shot 4 (20.6 – 27.6s): FIXED Trackside Telephoto Cam at Nouvelle Chicane Apex (5-Car Heavy Braking & Kerb Hop!)
 *  Shot 5 (27.6 – 36.4s): Port Hercule Waterfront Helicopter Tracking Sweep (3-Wide Battle Past Superyachts!)
 *  Shot 6 (36.4 – 40.4s): FIXED Kerbside Telephoto Cam at Swimming Pool S-Chicane (Violent Kerb Flick Whip-Pan!)
 *  Shot 7 (40.4 – 45.0s): Low Photo-Finish Chase -> Release at 43.2s into FIXED Finish-Line Gantry Victory Cam!
 */
export function createMonacoTimeline(track: MonacoTrack): MonacoCameraRig {
  // Pre-compute exact world positions of all fixed FIA trackside kerb cameras (safely inside Armco, clear of racing line!)
  const makeTracksideAnchor = (s: number, lat: number, h: number): THREE.Vector3 => {
    const fr = track.sampleAtS(s);
    return fr.pos.clone().addScaledVector(fr.left, lat).addScaledVector(fr.up, h);
  };

  const camTunnelMouth = makeTracksideAnchor(TUNNEL_START_S - 14.0, -5.6, 1.55);
  const camTunnelExit  = makeTracksideAnchor(TUNNEL_END_S + 55.0,    5.5, 1.48);
  const camChicaneApex = makeTracksideAnchor(CHICANE_APEX_S + 22.0,  5.6, 1.88);
  const camSwimPool    = makeTracksideAnchor(SWIM_POOL_S + 42.0,    -5.5, 1.40);
  const camFinishLine  = makeTracksideAnchor(FINISH_LINE_S + 34.0,  -5.4, 1.65);

  const motion: CameraMotionState = {
    shotIndex: 0,
    isTracksideFixed: false,
    cameraPos: new THREE.Vector3(),
    cameraVel: new THREE.Vector3(),
    cameraRight: new THREE.Vector3(1, 0, 0),
    cameraFwd: new THREE.Vector3(0, 0, 1),
    speedBlur: 0
  };

  const _p0 = new THREE.Vector3();
  const _p1 = new THREE.Vector3();
  const _look = new THREE.Vector3();
  const _packCenter = new THREE.Vector3();
  const _tmpFr = track.sampleAtS(10.0);

  /** Pure deterministic camera evaluator (so seeking to ANY timestamp produces exact position & velocity!) */
  const evaluateShotAt = (
    state: RaceState,
    t: number,
    outPos: THREE.Vector3,
    outLook: THREE.Vector3
  ): { shotIndex: number; fov: number; fixed: boolean; roll: number } => {
    const h = state.hero;
    const fr = h.frame;

    // Gentle organic handheld/helicopter breathing (very low frequency 0.25-0.45 Hz, ZERO mechanical vibration!)
    const breatheY = Math.sin(t * 1.45) * 0.045 + Math.cos(t * 0.72) * 0.03;
    const breatheX = Math.sin(t * 0.95 + 1.2) * 0.06;

    // Real physical acceleration-lag spring offset along track: car surges closer into chase/arm lens under hard accel & braking!
    const accelOffset = clamp((h.speed - 62.0) * 0.042 + h.pitchDive * 28.0, -1.6, 1.6);

    // SHOT 0 (0.0 – 6.2s): Low Russian-Arm Camera Car with real acceleration lag (Portier Wet Pack Charge!)
    if (t < 6.2) {
      const f = smoothstep(0.0, 6.2, t);
      const fwd = lerp(6.9, 5.4, f) - accelOffset * 0.45;
      const up = lerp(1.52, 1.42, f) + breatheY;
      const left = lerp(1.9, -3.1, f) + breatheX;
      outPos
        .copy(h.worldPos)
        .addScaledVector(fr.forward, fwd)
        .addScaledVector(fr.up, up)
        .addScaledVector(fr.left, left);
      outLook
        .copy(h.worldPos)
        .addScaledVector(fr.forward, lerp(-1.8, -2.5, f))
        .addScaledVector(fr.up, 0.72)
        .addScaledVector(fr.left, lerp(-0.1, 0.55, f));
      return { shotIndex: 0, fov: lerp(40, 42, f), fixed: false, roll: -h.bodyRoll * 0.25 };
    }

    // SHOT 1 (6.2 – 9.8s): FIXED Trackside Telephoto Kerb Cam at Larvotto Tunnel Mouth (275 km/h Doppler Whip-Pan!)
    if (t < 9.8) {
      const f = smoothstep(6.2, 9.8, t);
      outPos.copy(camTunnelMouth);
      outPos.y += breatheY * 0.35;
      // Smooth telephoto operator tracking pan following the front of the 6-car pack diving into the Tunnel!
      _packCenter.copy(h.worldPos).lerp(state.cars[2].worldPos, 0.35);
      outLook.copy(_packCenter);
      outLook.y += 0.78;
      // Subtle telephoto zoom-out as the 6 cars roar right past the kerbside lens!
      const dist = outPos.distanceTo(outLook);
      const fov = clamp(24.0 + smoothstep(95.0, 14.0, dist) * 26.0, 24.0, 50.0);
      return { shotIndex: 1, fov, fixed: true, roll: (f - 0.5) * 0.025 };
    }

    // SHOT 2 (9.8 – 16.0s): Spring-Lagged Low Tunnel Chase Cam (300 km/h Side-by-Side Slipstream Pass on #44!)
    if (t < 16.0) {
      const f = smoothstep(9.8, 16.0, t);
      const fwd = lerp(-8.2, -6.8, f) - accelOffset * 0.55; // Car surges away slightly at 300 km/h!
      const up = lerp(1.62, 1.44, f) + breatheY * 0.6;
      const left = lerp(0.45, -1.65, f) + breatheX;
      outPos
        .copy(h.worldPos)
        .addScaledVector(fr.forward, fwd)
        .addScaledVector(fr.up, up)
        .addScaledVector(fr.left, left);
      outLook
        .copy(h.worldPos)
        .addScaledVector(fr.forward, 13.5)
        .addScaledVector(fr.up, 0.85)
        .addScaledVector(fr.left, -0.75);
      return { shotIndex: 2, fov: lerp(45.0, 50.0, f), fixed: false, roll: -h.bodyRoll * 0.45 };
    }

    // SHOT 3 (16.0 – 20.6s): FIXED Low-Angle Trackside Cam at Larvotto Tunnel Exit (306 km/h Rain Explosion Whip-Pan!)
    if (t < 20.6) {
      outPos.copy(camTunnelExit);
      outPos.y += breatheY * 0.35;
      _packCenter.copy(h.worldPos).lerp(state.cars[2].worldPos, 0.25);
      outLook.copy(_packCenter);
      outLook.y += 0.72;
      const dist = outPos.distanceTo(outLook);
      const fov = clamp(24.0 + smoothstep(115.0, 14.0, dist) * 26.0, 24.0, 50.0);
      return { shotIndex: 3, fov, fixed: true, roll: 0.0 };
    }

    // SHOT 4 (20.6 – 27.6s): FIXED Trackside Telephoto Cam at Nouvelle Chicane Apex (5-Car Heavy Braking & Kerb Hop!)
    if (t < 27.6) {
      outPos.copy(camChicaneApex);
      outPos.y += breatheY * 0.3;
      // Frame BOTH Hero #16 and Papaya #4 braking side-by-side right up the downhill straight into the Chicane kerb!
      _packCenter.copy(h.worldPos).lerp(state.cars[2].worldPos, 0.38);
      outLook.copy(_packCenter);
      outLook.y += 0.68;
      const dist = outPos.distanceTo(outLook);
      // Dynamic broadcast operator zoom: tight 28 deg telephoto down the hill -> opens smoothly to 46 deg as cars battle past the apex!
      const fov = clamp(28.0 + smoothstep(130.0, 18.0, dist) * 18.0, 28.0, 46.0);
      return { shotIndex: 4, fov, fixed: true, roll: 0.0 };
    }

    // SHOT 5 (27.6 – 36.4s): Port Hercule Waterfront Helicopter Tracking Sweep (3-Wide Battle Past Superyachts!)
    if (t < 36.4) {
      const f = smoothstep(27.6, 36.4, t);
      // Helicopter smoothly tracks slightly lagged along track center (NOT welded to Hero's lateral weave!)
      const heliS = h.s + lerp(-7.5, -10.5, f) - accelOffset * 0.8;
      track.sampleAtS(heliS, _tmpFr);
      const heliUp = lerp(5.4, 4.7, f) + Math.sin(t * 0.9) * 0.16;
      const heliLeft = lerp(7.8, 6.8, f) + Math.cos(t * 0.7) * 0.22;
      outPos
        .copy(_tmpFr.pos)
        .addScaledVector(_tmpFr.up, heliUp)
        .addScaledVector(_tmpFr.left, heliLeft);
      // Aim across the 3-wide pack (#16, #1, #4) right against the Port Hercule Superyachts & dark shimmering bay!
      _packCenter.copy(h.worldPos).lerp(state.cars[1].worldPos, 0.42);
      outLook.copy(_packCenter);
      outLook.y += 1.05;
      outLook.addScaledVector(fr.left, -1.6);
      return { shotIndex: 5, fov: lerp(45.0, 48.0, f), fixed: false, roll: 0.0 };
    }

    // SHOT 6 (36.4 – 40.4s): FIXED Kerbside Telephoto Cam at Swimming Pool S-Chicane (Violent Kerb Flick Whip-Pan!)
    if (t < 40.4) {
      outPos.copy(camSwimPool);
      outPos.y += breatheY * 0.35;
      _packCenter.copy(h.worldPos).lerp(state.cars[1].worldPos, 0.30);
      outLook.copy(_packCenter);
      outLook.y += 0.70;
      const dist = outPos.distanceTo(outLook);
      const fov = clamp(26.0 + smoothstep(105.0, 14.0, dist) * 24.0, 26.0, 50.0);
      return { shotIndex: 6, fov, fixed: true, roll: 0.0 };
    }

    // SHOT 7 (40.4 – 45.0s): Low Photo-Finish Chase (40.4–43.2s) -> Release into FIXED Finish-Line Victory Cam (43.2–45.0s)!
    if (t < 43.2) {
      const f = smoothstep(40.4, 43.2, t);
      const fwd = lerp(-9.4, -8.4, f) - accelOffset * 0.55;
      const up = lerp(2.25, 1.95, f) + breatheY * 0.5;
      const left = lerp(2.4, 1.7, f) + breatheX;
      outPos
        .copy(h.worldPos)
        .addScaledVector(fr.forward, fwd)
        .addScaledVector(fr.up, up)
        .addScaledVector(fr.left, left);
      outLook
        .copy(h.worldPos)
        .addScaledVector(fr.forward, 12.0)
        .addScaledVector(fr.up, 1.05)
        .addScaledVector(fr.left, 0.45);
      return { shotIndex: 7, fov: lerp(47.0, 49.0, f), fixed: false, roll: -h.bodyRoll * 0.35 };
    }

    // Final 1.8s (43.2 – 45.0s): FIXED Finish-Line Gantry Low Telephoto Photo-Finish Blast!
    outPos.copy(camFinishLine);
    outLook.copy(h.worldPos).lerp(state.cars[1].worldPos, 0.35);
    outLook.y += 0.75;
    const dist = outPos.distanceTo(outLook);
    const fov = clamp(28.0 + smoothstep(100.0, 12.0, dist) * 24.0, 28.0, 52.0);
    return { shotIndex: 8, fov, fixed: true, roll: 0.0 };
  };

  const _upTilt = new THREE.Vector3();

  const update = (state: RaceState, camera: THREE.PerspectiveCamera) => {
    const t = clamp(state.time, 0, DURATION);
    const info = evaluateShotAt(state, t, _p0, _look);

    // Compute exact camera velocity for physical Doppler audio (0 on fixed trackside cams -> HUGE authentic Doppler!)
    if (info.fixed) {
      motion.cameraVel.set(0, 0, 0);
    } else {
      // Tracking camera velocity matches Hero's smooth track velocity (so Doppler happens dynamically on overtaking rivals!)
      motion.cameraVel.copy(state.hero.velocity);
      if (info.shotIndex === 5) motion.cameraVel.multiplyScalar(0.92); // Helicopter slightly slower than pack surge!
    }

    camera.position.copy(_p0);
    if (Math.abs(camera.fov - info.fov) > 0.01) {
      camera.fov = info.fov;
      camera.updateProjectionMatrix();
    }

    // Subtle physical banking into corners on chase cameras (never stiff horizon lock!)
    _upTilt.set(0, 1, 0);
    if (Math.abs(info.roll) > 0.0005) {
      const fwdDir = _p1.subVectors(_look, _p0).normalize();
      const rightDir = new THREE.Vector3().crossVectors(fwdDir, _upTilt).normalize();
      _upTilt.addScaledVector(rightDir, info.roll).normalize();
    }
    camera.up.copy(_upTilt);
    camera.lookAt(_look);

    motion.shotIndex = info.shotIndex;
    motion.isTracksideFixed = info.fixed;
    motion.cameraPos.copy(_p0);
    motion.cameraFwd.subVectors(_look, _p0).normalize();
    motion.cameraRight.crossVectors(motion.cameraFwd, camera.up).normalize();
    motion.speedBlur = clamp((state.hero.speed - 52.0) / 36.0, 0, 1) * (info.fixed ? 0.55 : 0.85);
  };

  return { motion, update };
}
