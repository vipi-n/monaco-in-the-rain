import * as THREE from 'three';
import { CAR_COUNT, RaceState } from '../core/CircuitPhysics';
import { CameraMotionState } from '../animation/Timeline';

/**
 * 100% Procedural, Default-On Physical Acoustic Doppler Stereo Formula 1 V10 & Monaco Night Rain Engine:
 *  - Auto-starts immediately on page load without clicking
 *  - TRUE PHYSICAL ACOUSTIC DOPPLER SHIFT (f_obs = f_src * c / (c + v_radial), c = 343 m/s) +
 *    LEFT-TO-RIGHT STEREO PANNING as the 6-car pack screams past fixed trackside cameras at 300 km/h!
 *  - Dual multi-harmonic V10 engine banks (Hero #16 + Nearest Competing Rival Pack) with warm titanium-exhaust formants
 *  - Live multi-tap stereo concrete Larvotto Tunnel echo reverb, seamless gear upshift cuts & downshift overrun pops
 *  - Independent decorrelated stereo pouring rain & wet-tire spray hiss!
 */
export class ProceduralMonacoAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;

  // Hero V10 Engine multi-harmonic voice bank + stereo panner
  private oscMain: OscillatorNode | null = null;
  private oscSub: OscillatorNode | null = null;
  private oscHarm: OscillatorNode | null = null;
  private exhaustFormant1: BiquadFilterNode | null = null;
  private exhaustFormant2: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private heroPanner: StereoPannerNode | null = null;
  private exhaustRushGain: GainNode | null = null;
  private exhaustRushBP: BiquadFilterNode | null = null;

  // Competing Pack Doppler V10 Engine Layer + independent stereo panner
  private packOsc1: OscillatorNode | null = null;
  private packOsc2: OscillatorNode | null = null;
  private packBP: BiquadFilterNode | null = null;
  private packGain: GainNode | null = null;
  private packPanner: StereoPannerNode | null = null;

  // Concrete Tunnel Acoustic Stereo Echo Send
  private tunnelSendGain: GainNode | null = null;

  // Pouring Monaco Night Rain & Wet Tire Spray Hiss
  private rainGain: GainNode | null = null;
  private tireSprayGain: GainNode | null = null;
  private tireSprayBP: BiquadFilterNode | null = null;

  private popNoiseBuf: AudioBuffer | null = null;
  private initialized = false;
  private lastGear = 4;
  private lastTime = 0;
  private shiftCutUntil = 0;

  private readonly _toCar = new THREE.Vector3();
  private readonly _relVel = new THREE.Vector3();

  public startAlwaysOn(): void {
    const tryStart = () => {
      this.ensureInitialized();
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    };

    tryStart();

    const autoEvents = ['DOMContentLoaded', 'load', 'pageshow', 'focus', 'visibilitychange'];
    const onAuto = () => {
      tryStart();
      if (this.ctx && this.ctx.state === 'running') {
        for (const ev of autoEvents) window.removeEventListener(ev, onAuto);
      }
    };
    for (const ev of autoEvents) window.addEventListener(ev, onAuto, { passive: true });

    let retries = 0;
    const timer = window.setInterval(() => {
      tryStart();
      retries++;
      if ((this.ctx && this.ctx.state === 'running') || retries >= 15) {
        window.clearInterval(timer);
      }
    }, 300);

    const gestureEvents = ['pointerdown', 'mousedown', 'click', 'keydown', 'touchstart', 'wheel'];
    const onGesture = () => {
      tryStart();
      if (this.ctx && this.ctx.state === 'running') {
        for (const ev of gestureEvents) window.removeEventListener(ev, onGesture);
      }
    };
    for (const ev of gestureEvents) window.addEventListener(ev, onGesture, { passive: true });
  }

  public getAudioState(): string {
    return this.ctx ? this.ctx.state : 'uninitialized';
  }

  private createSeamlessStereoNoise(
    ctx: AudioContext,
    seconds: number,
    brownW: number,
    pinkW: number,
    whiteW: number
  ): AudioBuffer {
    const sr = ctx.sampleRate;
    const len = Math.floor(sr * seconds);
    const fade = Math.floor(sr * 0.45);
    const rawLen = len + fade;
    const buf = ctx.createBuffer(2, len, sr);

    for (let ch = 0; ch < 2; ch++) {
      const tmp = new Float32Array(rawLen);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      let brown = 0;
      for (let i = 0; i < rawLen; i++) {
        const w = Math.random() * 2 - 1;
        brown = brown * 0.992 + w * 0.055;
        b0 = 0.99886 * b0 + w * 0.0555179;
        b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.96900 * b2 + w * 0.1538520;
        b3 = 0.86650 * b3 + w * 0.3104856;
        b4 = 0.55000 * b4 + w * 0.5329522;
        b5 = -0.7616 * b5 - w * 0.0168980;
        const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
        b6 = w * 0.115926;
        tmp[i] = Math.max(-1, Math.min(1, brown * brownW + pink * pinkW + w * whiteW));
      }
      const out = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) out[i] = tmp[i];
      for (let i = 0; i < fade; i++) {
        const u = i / fade;
        out[i] = tmp[i] * Math.sin(u * Math.PI * 0.5) + tmp[len + i] * Math.cos(u * Math.PI * 0.5);
      }
    }
    return buf;
  }

  private ensureInitialized(): void {
    if (this.initialized) return;
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.knee.value = 20;
      comp.ratio.value = 4.0;
      comp.attack.value = 0.008;
      comp.release.value = 0.18;
      comp.connect(ctx.destination);

      const masterLP = ctx.createBiquadFilter();
      masterLP.type = 'lowpass';
      masterLP.frequency.value = 6800;
      masterLP.Q.value = 0.5;
      masterLP.connect(comp);

      const master = ctx.createGain();
      master.gain.value = 0.64;
      master.connect(masterLP);
      this.masterGain = master;

      const rainBuf = this.createSeamlessStereoNoise(ctx, 11, 0.22, 1.05, 0.16);
      const sprayBuf = this.createSeamlessStereoNoise(ctx, 12, 0.35, 1.15, 0.08);
      const rushBuf = this.createSeamlessStereoNoise(ctx, 10, 0.95, 0.85, 0.04);
      this.popNoiseBuf = this.createSeamlessStereoNoise(ctx, 1.5, 1.25, 0.95, 0.10);

      // 1. HERO V10 ENGINE + STEREO DOPPLER PANNER
      const engMix = ctx.createGain();
      engMix.gain.value = 0.24;
      const heroPan = ctx.createStereoPanner();
      heroPan.pan.value = 0;

      const shaper = ctx.createWaveShaper();
      const curve = new Float32Array(256);
      for (let i = 0; i < 256; i++) {
        const x = (i / 128) - 1;
        curve[i] = Math.tanh(x * 2.2) * 0.85;
      }
      shaper.curve = curve;

      const oscMain = ctx.createOscillator();
      oscMain.type = 'sawtooth';
      oscMain.frequency.value = 620;
      const gMain = ctx.createGain();
      gMain.gain.value = 0.52;
      oscMain.connect(gMain).connect(shaper);
      oscMain.start();

      const oscSub = ctx.createOscillator();
      oscSub.type = 'triangle';
      oscSub.frequency.value = 310;
      const gSub = ctx.createGain();
      gSub.gain.value = 0.44;
      oscSub.connect(gSub).connect(shaper);
      oscSub.start();

      const oscHarm = ctx.createOscillator();
      oscHarm.type = 'sawtooth';
      oscHarm.frequency.value = 930;
      const gHarm = ctx.createGain();
      gHarm.gain.value = 0.22;
      oscHarm.connect(gHarm).connect(shaper);
      oscHarm.start();

      const f1 = ctx.createBiquadFilter();
      f1.type = 'bandpass';
      f1.frequency.value = 380;
      f1.Q.value = 1.45;

      const f2 = ctx.createBiquadFilter();
      f2.type = 'bandpass';
      f2.frequency.value = 1150;
      f2.Q.value = 1.85;

      const lpEng = ctx.createBiquadFilter();
      lpEng.type = 'lowpass';
      lpEng.frequency.value = 2400;
      lpEng.Q.value = 0.65;

      shaper.connect(f1).connect(engMix);
      shaper.connect(f2).connect(engMix);
      shaper.connect(lpEng);
      const lpEngGain = ctx.createGain();
      lpEngGain.gain.value = 0.35;
      lpEng.connect(lpEngGain).connect(engMix);
      engMix.connect(heroPan).connect(master);

      this.oscMain = oscMain;
      this.oscSub = oscSub;
      this.oscHarm = oscHarm;
      this.exhaustFormant1 = f1;
      this.exhaustFormant2 = f2;
      this.engineGain = engMix;
      this.heroPanner = heroPan;

      const rushSrc = ctx.createBufferSource();
      rushSrc.buffer = rushBuf;
      rushSrc.loop = true;
      const rushBP = ctx.createBiquadFilter();
      rushBP.type = 'bandpass';
      rushBP.frequency.value = 520;
      rushBP.Q.value = 0.65;
      const rushGain = ctx.createGain();
      rushGain.gain.value = 0.16;
      rushSrc.connect(rushBP).connect(rushGain).connect(heroPan);
      rushSrc.start();
      this.exhaustRushBP = rushBP;
      this.exhaustRushGain = rushGain;

      // 2. COMPETING PACK DOPPLER V10 ENGINE + INDEPENDENT STEREO PANNER
      const pOsc1 = ctx.createOscillator();
      pOsc1.type = 'sawtooth';
      pOsc1.frequency.value = 580;
      const pOsc2 = ctx.createOscillator();
      pOsc2.type = 'triangle';
      pOsc2.frequency.value = 290;
      const pBP = ctx.createBiquadFilter();
      pBP.type = 'bandpass';
      pBP.frequency.value = 820;
      pBP.Q.value = 1.25;
      const pGain = ctx.createGain();
      pGain.gain.value = 0.001;
      const pPan = ctx.createStereoPanner();
      pPan.pan.value = 0;
      pOsc1.connect(pBP);
      pOsc2.connect(pBP);
      pBP.connect(pGain).connect(pPan).connect(master);
      pOsc1.start();
      pOsc2.start();
      this.packOsc1 = pOsc1;
      this.packOsc2 = pOsc2;
      this.packBP = pBP;
      this.packGain = pGain;
      this.packPanner = pPan;

      // 3. STEREO CONCRETE LARVOTTO TUNNEL ECHO REVERB SEND
      const tunSend = ctx.createGain();
      tunSend.gain.value = 0.0001;
      engMix.connect(tunSend);
      rushGain.connect(tunSend);
      pGain.connect(tunSend);

      const dlyL = ctx.createDelay(0.4);
      dlyL.delayTime.value = 0.068;
      const dlyR = ctx.createDelay(0.4);
      dlyR.delayTime.value = 0.104;

      const fbL = ctx.createGain();
      fbL.gain.value = 0.42;
      const fbR = ctx.createGain();
      fbR.gain.value = 0.40;

      const tunFilter = ctx.createBiquadFilter();
      tunFilter.type = 'bandpass';
      tunFilter.frequency.value = 840;
      tunFilter.Q.value = 0.75;

      tunSend.connect(tunFilter);
      tunFilter.connect(dlyL);
      tunFilter.connect(dlyR);
      dlyL.connect(fbL).connect(dlyR);
      dlyR.connect(fbR).connect(dlyL);
      dlyL.connect(master);
      dlyR.connect(master);
      this.tunnelSendGain = tunSend;

      // 4. POURING MONACO NIGHT RAIN & WET-TIRE ROOSTER-TAIL SPRAY HISS
      const rSrc = ctx.createBufferSource();
      rSrc.buffer = rainBuf;
      rSrc.loop = true;
      const rBP = ctx.createBiquadFilter();
      rBP.type = 'bandpass';
      rBP.frequency.value = 1850;
      rBP.Q.value = 0.48;
      const rGain = ctx.createGain();
      rGain.gain.value = 0.16;
      rSrc.connect(rBP).connect(rGain).connect(master);
      rSrc.start(0, 1.3);
      this.rainGain = rGain;

      const spSrc = ctx.createBufferSource();
      spSrc.buffer = sprayBuf;
      spSrc.loop = true;
      const spBP = ctx.createBiquadFilter();
      spBP.type = 'bandpass';
      spBP.frequency.value = 1200;
      spBP.Q.value = 0.55;
      const spGain = ctx.createGain();
      spGain.gain.value = 0.14;
      spSrc.connect(spBP).connect(spGain).connect(master);
      spSrc.start(0, 3.7);
      this.tireSprayBP = spBP;
      this.tireSprayGain = spGain;

      this.initialized = true;
    } catch {
      // Headless environment without audio hardware ignores cleanly
    }
  }

  private triggerExhaustPop(now: number, strength = 1.0): void {
    if (!this.ctx || !this.masterGain || !this.popNoiseBuf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.popNoiseBuf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(340, now);
    bp.frequency.exponentialRampToValueAtTime(110, now + 0.11);
    bp.Q.value = 1.2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.45 * strength, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    src.connect(bp).connect(g).connect(this.masterGain);
    src.start(now, Math.random() * 0.4);
    src.stop(now + 0.16);
  }

  /** Compute true physical acoustic Doppler ratio, stereo pan, and distance attenuation for a car relative to camera! */
  private computeAcousticSpatial(
    carPos: THREE.Vector3,
    carVel: THREE.Vector3,
    cam: CameraMotionState
  ): { doppler: number; pan: number; atten: number; dist: number } {
    this._toCar.subVectors(carPos, cam.cameraPos);
    const dist = Math.max(2.0, this._toCar.length());
    this._toCar.divideScalar(dist); // unit vector camera -> car

    this._relVel.subVectors(carVel, cam.cameraVel);
    // Positive vRadial = moving AWAY from camera (pitch drops); Negative = approaching camera (pitch rises!)
    const vRadial = this._relVel.dot(this._toCar);
    const doppler = Math.max(0.72, Math.min(1.36, 343.0 / (343.0 + vRadial)));
    const pan = Math.max(-0.88, Math.min(0.88, this._toCar.dot(cam.cameraRight) * 1.15));
    const atten = cam.isTracksideFixed
      ? Math.max(0.18, 1.0 / (1.0 + dist * 0.024))
      : Math.max(0.35, 1.0 / (1.0 + Math.max(0, dist - 7.0) * 0.025));
    return { doppler, pan, atten, dist };
  }

  public update(state: RaceState, cam: CameraMotionState, isPlaying: boolean): void {
    if (!this.initialized || !this.ctx || !this.masterGain) return;
    if (this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(isPlaying ? 0.66 : 0.0005, now, 0.06);
    if (!isPlaying) return;

    const h = state.hero;
    if (state.time < this.lastTime - 1.0) this.lastGear = h.gear;
    this.lastTime = state.time;

    if (h.gear !== this.lastGear) {
      if (h.gear < this.lastGear) this.triggerExhaustPop(now, 0.95);
      else this.shiftCutUntil = now + 0.045;
      this.lastGear = h.gear;
    }

    const heroSpatial = this.computeAcousticSpatial(h.worldPos, h.velocity, cam);
    const rpmNorm = Math.max(0, Math.min(1, (h.rpm - 6500) / 11000));
    const f0 = (h.rpm / 60.0) * 2.55 * heroSpatial.doppler;
    const cutMul = now < this.shiftCutUntil ? 0.36 : 1.0;

    if (this.oscMain && this.oscSub && this.oscHarm) {
      this.oscMain.frequency.setTargetAtTime(f0, now, 0.03);
      this.oscSub.frequency.setTargetAtTime(f0 * 0.501, now, 0.03);
      this.oscHarm.frequency.setTargetAtTime(f0 * 1.499, now, 0.03);
    }

    if (this.exhaustFormant1 && this.exhaustFormant2 && this.engineGain && this.heroPanner) {
      this.exhaustFormant1.frequency.setTargetAtTime((320 + rpmNorm * 480) * heroSpatial.doppler, now, 0.04);
      this.exhaustFormant2.frequency.setTargetAtTime((920 + rpmNorm * 1150) * heroSpatial.doppler, now, 0.04);
      const loadGain = (0.14 + 0.14 * h.throttle + 0.06 * rpmNorm) * cutMul * heroSpatial.atten;
      this.engineGain.gain.setTargetAtTime(loadGain, now, 0.035);
      this.heroPanner.pan.setTargetAtTime(heroSpatial.pan, now, 0.04);
    }

    if (this.exhaustRushGain && this.exhaustRushBP) {
      this.exhaustRushGain.gain.setTargetAtTime(
        (0.11 + 0.22 * rpmNorm) * (0.65 + 0.35 * h.throttle) * heroSpatial.atten,
        now,
        0.05
      );
      this.exhaustRushBP.frequency.setTargetAtTime((340 + 780 * rpmNorm) * heroSpatial.doppler, now, 0.05);
    }

    // Track the closest rival car TO THE CAMERA for unmistakable multi-car Doppler pass-by!
    let bestRivalIdx = 1;
    let bestDist = 9999;
    for (let i = 1; i < CAR_COUNT; i++) {
      const d = state.cars[i].worldPos.distanceTo(cam.cameraPos);
      if (d < bestDist) {
        bestDist = d;
        bestRivalIdx = i;
      }
    }
    const rCar = state.cars[bestRivalIdx];
    const rivalSpatial = this.computeAcousticSpatial(rCar.worldPos, rCar.velocity, cam);

    if (this.packOsc1 && this.packOsc2 && this.packBP && this.packGain && this.packPanner) {
      const fPack = (rCar.rpm / 60.0) * 2.42 * rivalSpatial.doppler;
      this.packOsc1.frequency.setTargetAtTime(fPack, now, 0.035);
      this.packOsc2.frequency.setTargetAtTime(fPack * 0.502, now, 0.035);
      this.packBP.frequency.setTargetAtTime((620 + 820 * rpmNorm) * rivalSpatial.doppler, now, 0.045);
      this.packGain.gain.setTargetAtTime(0.02 + rivalSpatial.atten * 0.18, now, 0.04);
      this.packPanner.pan.setTargetAtTime(rivalSpatial.pan, now, 0.04);
    }

    // Concrete Larvotto Tunnel stereo echo reverb booms when inside tunnel!
    const tunAmt = cam.isTracksideFixed ? h.inTunnel * 0.35 : h.inTunnel;
    if (this.tunnelSendGain) {
      this.tunnelSendGain.gain.setTargetAtTime(0.06 + 0.62 * tunAmt, now, 0.09);
    }

    const outdoorRain = (1.0 - 0.82 * tunAmt) * state.rainIntensity;
    if (this.rainGain) {
      this.rainGain.gain.setTargetAtTime(0.0005 + 0.22 * outdoorRain, now, 0.14);
    }

    if (this.tireSprayGain && this.tireSprayBP) {
      const spdN = Math.min(1.0, h.speed / 84.0);
      const wetFactor = state.roadWetness * (1.0 - 0.78 * tunAmt);
      this.tireSprayGain.gain.setTargetAtTime(
        (0.0005 + (0.06 + 0.24 * spdN) * wetFactor) * heroSpatial.atten,
        now,
        0.10
      );
      this.tireSprayBP.frequency.setTargetAtTime((850 + 1350 * spdN) * heroSpatial.doppler, now, 0.07);
    }
  }
}
