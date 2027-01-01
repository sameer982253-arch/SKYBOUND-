import type { MaterialId } from './types';

export class SkyboundAudio {
  private ctx: AudioContext | null = null;
  private output: AudioNode | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private muted = false;
  private unlocked = false;
  private sfxScale = 1.0;
  private windScale = 0.55;

  setVolumes(sfxVolume: number, windVolume: number): void {
    this.sfxScale = Math.max(0, Math.min(1, sfxVolume));
    this.windScale = Math.max(0, Math.min(1, windVolume));
    if (this.windGain && this.ctx) {
      this.windGain.gain.setTargetAtTime(
        this.muted ? 0 : 0.014 * this.windScale * 2.4,
        this.ctx.currentTime,
        0.12,
      );
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 2.85, this.ctx.currentTime, 0.05);
    }
    if (this.windGain && this.ctx) {
      this.windGain.gain.setTargetAtTime(
        mute ? 0 : 0.014 * this.windScale * 2.4,
        this.ctx.currentTime,
        0.15,
      );
    }
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private get out(): AudioNode | null {
    return this.output ?? this.ctx?.destination ?? null;
  }

  unlock(): void {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.unlocked = true;

      // Master loudness boost bus + soft limiter so SFX sound bold & punchy without distortion
      const master = this.ctx.createGain();
      master.gain.value = this.muted ? 0 : 2.85;
      const limiter = this.ctx.createDynamicsCompressor();
      limiter.threshold.value = -4;
      limiter.knee.value = 12;
      limiter.ratio.value = 8;
      limiter.attack.value = 0.004;
      limiter.release.value = 0.14;
      master.connect(limiter);
      limiter.connect(this.ctx.destination);
      this.masterGain = master;
      this.output = master;

      // Build 2s pink-ish noise buffer once
      const sr = this.ctx.sampleRate;
      const len = sr * 2;
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.08) * 1.4));
      }
      this.noiseBuffer = buf;

      // Ambient altitude wind bed routed through master bus
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 230;
      filter.Q.value = 0.95;
      const gain = this.ctx.createGain();
      gain.gain.value = this.muted ? 0 : 0.014;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      src.start();
      this.windFilter = filter;
      this.windGain = gain;
    } catch {
      // ignore audio init failures
    }
  }

  updateWind(altitudeRatio: number, speed: number, active: boolean): void {
    if (!this.ctx || !this.windGain || !this.windFilter) return;
    const t = this.ctx.currentTime;
    const targetGain =
      this.muted || !active
        ? 0
        : Math.min(
            0.075,
            (0.012 + altitudeRatio * 0.024 + Math.min(1, speed / 18) * 0.022) * this.windScale * 1.6,
          );
    const targetFreq = 190 + altitudeRatio * 280 + Math.min(1, speed / 18) * 160;
    this.windGain.gain.setTargetAtTime(targetGain, t, 0.15);
    this.windFilter.frequency.setTargetAtTime(targetFreq, t, 0.15);
  }

  private pitchJitter(): number {
    return 0.92 + Math.random() * 0.16;
  }

  playStep(material: MaterialId = 'travertine'): void {
    if (this.muted || !this.ctx || !this.noiseBuffer || this.sfxScale <= 0.01) return;
    const t = this.ctx.currentTime;
    const j = this.pitchJitter();
    const s = this.sfxScale;

    // 1) Low heel body thump (makes steps feel grounded & physical)
    const heel = this.ctx.createOscillator();
    heel.type = 'sine';
    heel.frequency.setValueAtTime((material === 'timber' ? 98 : 118) * j, t);
    heel.frequency.exponentialRampToValueAtTime(46 * j, t + 0.055);
    const hGain = this.ctx.createGain();
    hGain.gain.setValueAtTime((material === 'timber' ? 0.075 : 0.055) * s, t);
    hGain.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
    heel.connect(hGain);
    hGain.connect(this.out!);
    heel.start(t);
    heel.stop(t + 0.07);

    // 2) Material-specific surface grit / tap transient
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = material === 'timber' ? 'lowpass' : 'bandpass';
    const baseFreq =
      material === 'copper' || material === 'steel'
        ? 1480
        : material === 'timber'
          ? 380
          : material === 'marble' || material === 'obsidian'
            ? 1050
            : 720;
    filter.frequency.value = baseFreq * j;
    filter.Q.value = material === 'copper' || material === 'steel' ? 5.2 : 1.8;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.068 * s, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.075);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.out!);
    src.start(t, Math.random() * 1.4, 0.085);

    // 3) Subtle metallic resonance ring on steel/copper bridges
    if (material === 'copper' || material === 'steel') {
      const ping = this.ctx.createOscillator();
      ping.type = 'triangle';
      ping.frequency.setValueAtTime((material === 'copper' ? 520 : 690) * j, t);
      const pGain = this.ctx.createGain();
      pGain.gain.setValueAtTime(0.022 * s, t);
      pGain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      ping.connect(pGain);
      pGain.connect(this.out!);
      ping.start(t);
      ping.stop(t + 0.1);
    }
  }

  playJump(): void {
    if (this.muted || !this.ctx || this.sfxScale <= 0.01) return;
    const t = this.ctx.currentTime;
    const j = this.pitchJitter();
    const s = this.sfxScale;

    // 1) Grounded athletic boot push-off thump
    const thump = this.ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(148 * j, t);
    thump.frequency.exponentialRampToValueAtTime(52 * j, t + 0.095);
    const thumpGain = this.ctx.createGain();
    thumpGain.gain.setValueAtTime(0.18 * s, t);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    thump.connect(thumpGain);
    thumpGain.connect(this.out!);
    thump.start(t);
    thump.stop(t + 0.12);

    // 2) Boot grit scrape + realistic cloth/air upward whoosh
    if (this.noiseBuffer) {
      const scrape = this.ctx.createBufferSource();
      scrape.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(950 * j, t);
      const sGain = this.ctx.createGain();
      sGain.gain.setValueAtTime(0.065 * s, t);
      sGain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      scrape.connect(hp);
      hp.connect(sGain);
      sGain.connect(this.out!);
      scrape.start(t, Math.random() * 1.1, 0.07);

      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(380 * j, t);
      bp.frequency.exponentialRampToValueAtTime(1550 * j, t + 0.15);
      bp.Q.value = 1.25;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.001, t);
      nGain.gain.linearRampToValueAtTime(0.12 * s, t + 0.032);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
      noise.connect(bp);
      bp.connect(nGain);
      nGain.connect(this.out!);
      noise.start(t, Math.random() * 0.9, 0.2);
    }

    // 3) Subtle kinetic upward lift resonance
    const lift = this.ctx.createOscillator();
    lift.type = 'triangle';
    lift.frequency.setValueAtTime(200 * j, t + 0.015);
    lift.frequency.exponentialRampToValueAtTime(390 * j, t + 0.12);
    const lGain = this.ctx.createGain();
    lGain.gain.setValueAtTime(0.042 * s, t + 0.015);
    lGain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    lift.connect(lGain);
    lGain.connect(this.out!);
    lift.start(t + 0.015);
    lift.stop(t + 0.14);
  }

  playDash(): void {
    if (this.muted || !this.ctx || !this.noiseBuffer || this.sfxScale <= 0.01) return;
    const t = this.ctx.currentTime;
    const s = this.sfxScale;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1150, t);
    filter.frequency.exponentialRampToValueAtTime(260, t + 0.24);
    filter.Q.value = 1.2;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.24 * s, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.out!);
    src.start(t, 0.2, 0.28);

    // Crisp kinetic burst snap
    const snap = this.ctx.createOscillator();
    snap.type = 'triangle';
    snap.frequency.setValueAtTime(520, t);
    snap.frequency.exponentialRampToValueAtTime(160, t + 0.14);
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.11 * s, t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    snap.connect(sg);
    sg.connect(this.out!);
    snap.start(t);
    snap.stop(t + 0.17);
  }

  playSprintToggle(active: boolean): void {
    if (this.muted || !this.ctx || this.sfxScale <= 0.01) return;
    const t = this.ctx.currentTime;
    const s = this.sfxScale;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(active ? 320 : 420, t);
    osc.frequency.exponentialRampToValueAtTime(active ? 640 : 240, t + 0.11);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.09 * s, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    osc.connect(g);
    g.connect(this.out!);
    osc.start(t);
    osc.stop(t + 0.14);
  }

  playLand(intensity: number, material: MaterialId = 'travertine'): void {
    if (this.muted || !this.ctx || this.sfxScale <= 0.01) return;
    const t = this.ctx.currentTime;
    const j = this.pitchJitter();
    const vol = Math.min(0.26, 0.07 + intensity * 0.18) * this.sfxScale;

    // Heavy body impact thud
    const osc = this.ctx.createOscillator();
    osc.type = material === 'timber' ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime((material === 'copper' ? 185 : material === 'timber' ? 98 : 118) * j, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.13);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(gain);
    gain.connect(this.out!);
    osc.start(t);
    osc.stop(t + 0.17);

    // Boot grit scatter noise scaled by impact velocity
    if (this.noiseBuffer) {
      const grit = this.ctx.createBufferSource();
      grit.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime((material === 'copper' || material === 'steel' ? 1300 : 620) * j, t);
      bp.Q.value = 1.1;
      const gGain = this.ctx.createGain();
      gGain.gain.setValueAtTime(vol * 0.65, t);
      gGain.gain.exponentialRampToValueAtTime(0.001, t + 0.08 + intensity * 0.07);
      grit.connect(bp);
      bp.connect(gGain);
      gGain.connect(this.out!);
      grit.start(t, Math.random() * 1.2, 0.16);
    }
  }

  playBoost(): void {
    if (this.muted || !this.ctx || this.sfxScale <= 0.01) return;
    const t = this.ctx.currentTime;
    const s = this.sfxScale;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(520, t + 0.24);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(900, t);
    lp.frequency.exponentialRampToValueAtTime(2600, t + 0.24);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.085 * s, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    osc.connect(lp);
    lp.connect(gain);
    gain.connect(this.out!);
    osc.start(t);
    osc.stop(t + 0.32);
    if (this.noiseBuffer) {
      const jet = this.ctx.createBufferSource();
      jet.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(600, t);
      bp.frequency.exponentialRampToValueAtTime(2200, t + 0.25);
      const jGain = this.ctx.createGain();
      jGain.gain.setValueAtTime(0.14 * s, t);
      jGain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      jet.connect(bp);
      bp.connect(jGain);
      jGain.connect(this.out!);
      jet.start(t, 0.1, 0.32);
    }
  }

  playRingGate(): void {
    if (this.muted || !this.ctx || this.sfxScale <= 0.01) return;
    const t = this.ctx.currentTime;
    const notes = [659.25, 880, 1318.5];
    notes.forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t + idx * 0.04);
      const gain = this.ctx!.createGain();
      gain.gain.setValueAtTime(0.085 * this.sfxScale, t + idx * 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.04 + 0.38);
      osc.connect(gain);
      gain.connect(this.out!);
      osc.start(t + idx * 0.04);
      osc.stop(t + idx * 0.04 + 0.42);
    });
  }

  playSweeperHit(): void {
    if (this.muted || !this.ctx || this.sfxScale <= 0.01) return;
    const t = this.ctx.currentTime;
    const clang = this.ctx.createOscillator();
    clang.type = 'triangle';
    clang.frequency.setValueAtTime(280, t);
    clang.frequency.exponentialRampToValueAtTime(64, t + 0.18);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.22 * this.sfxScale, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    clang.connect(gain);
    gain.connect(this.out!);
    clang.start(t);
    clang.stop(t + 0.22);
  }

  playGeyser(): void {
    if (this.muted || !this.ctx || this.sfxScale <= 0.01) return;
    const t = this.ctx.currentTime;
    const s = this.sfxScale;
    const boom = this.ctx.createOscillator();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(92, t);
    boom.frequency.exponentialRampToValueAtTime(34, t + 0.34);
    const bGain = this.ctx.createGain();
    bGain.gain.setValueAtTime(0.26 * s, t);
    bGain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
    boom.connect(bGain);
    bGain.connect(this.out!);
    boom.start(t);
    boom.stop(t + 0.38);

    if (this.noiseBuffer) {
      const steam = this.ctx.createBufferSource();
      steam.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(360, t);
      bp.frequency.exponentialRampToValueAtTime(1650, t + 0.32);
      bp.Q.value = 0.85;
      const stGain = this.ctx.createGain();
      stGain.gain.setValueAtTime(0.001, t);
      stGain.gain.linearRampToValueAtTime(0.2 * s, t + 0.04);
      stGain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      steam.connect(bp);
      bp.connect(stGain);
      stGain.connect(this.out!);
      steam.start(t, Math.random() * 0.6, 0.45);
    }
  }

  playPendulumHit(): void {
    if (this.muted || !this.ctx || this.sfxScale <= 0.01) return;
    const t = this.ctx.currentTime;
    const s = this.sfxScale;
    // Heavy forged-iron anvil clang + sub punch
    const ring = this.ctx.createOscillator();
    ring.type = 'sawtooth';
    ring.frequency.setValueAtTime(420, t);
    ring.frequency.exponentialRampToValueAtTime(195, t + 0.28);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(720, t);
    bp.Q.value = 3.2;
    const rGain = this.ctx.createGain();
    rGain.gain.setValueAtTime(0.16 * s, t);
    rGain.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
    ring.connect(bp);
    bp.connect(rGain);
    rGain.connect(this.out!);
    ring.start(t);
    ring.stop(t + 0.34);

    const punch = this.ctx.createOscillator();
    punch.type = 'sine';
    punch.frequency.setValueAtTime(140, t);
    punch.frequency.exponentialRampToValueAtTime(40, t + 0.16);
    const pGain = this.ctx.createGain();
    pGain.gain.setValueAtTime(0.28 * s, t);
    pGain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    punch.connect(pGain);
    pGain.connect(this.out!);
    punch.start(t);
    punch.stop(t + 0.2);
  }

  playSearchlightAlert(): void {
    if (this.muted || !this.ctx || this.sfxScale <= 0.01) return;
    const t = this.ctx.currentTime;
    const s = this.sfxScale;
    // Tense eerie two-tone watcher siren + sub pulse (INSIDE / Little Nightmares vibe)
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, t);
    osc.frequency.linearRampToValueAtTime(132, t + 0.28);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(640, t);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.14 * s, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
    osc.connect(lp);
    lp.connect(gain);
    gain.connect(this.out!);
    osc.start(t);
    osc.stop(t + 0.36);

    const buzz = this.ctx.createOscillator();
    buzz.type = 'square';
    buzz.frequency.setValueAtTime(520, t);
    buzz.frequency.exponentialRampToValueAtTime(220, t + 0.16);
    const bGain = this.ctx.createGain();
    bGain.gain.setValueAtTime(0.055 * s, t);
    bGain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    buzz.connect(bGain);
    bGain.connect(this.out!);
    buzz.start(t);
    buzz.stop(t + 0.2);
  }

  playPistonSlam(): void {
    if (this.muted || !this.ctx || this.sfxScale <= 0.01) return;
    const t = this.ctx.currentTime;
    const s = this.sfxScale;
    const boom = this.ctx.createOscillator();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(115, t);
    boom.frequency.exponentialRampToValueAtTime(28, t + 0.28);
    const bGain = this.ctx.createGain();
    bGain.gain.setValueAtTime(0.32 * s, t);
    bGain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    boom.connect(bGain);
    bGain.connect(this.out!);
    boom.start(t);
    boom.stop(t + 0.32);

    if (this.noiseBuffer) {
      const crunch = this.ctx.createBufferSource();
      crunch.buffer = this.noiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(880, t);
      const cGain = this.ctx.createGain();
      cGain.gain.setValueAtTime(0.18 * s, t);
      cGain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      crunch.connect(lp);
      lp.connect(cGain);
      cGain.connect(this.out!);
      crunch.start(t, Math.random() * 0.5, 0.25);
    }
  }

  playShockwaveHit(): void {
    if (this.muted || !this.ctx || this.sfxScale <= 0.01) return;
    const t = this.ctx.currentTime;
    const s = this.sfxScale;
    const pulse = this.ctx.createOscillator();
    pulse.type = 'triangle';
    pulse.frequency.setValueAtTime(340, t);
    pulse.frequency.exponentialRampToValueAtTime(48, t + 0.28);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.24 * s, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    pulse.connect(gain);
    gain.connect(this.out!);
    pulse.start(t);
    pulse.stop(t + 0.32);
  }

  playMantle(): void {
    if (this.muted || !this.ctx || this.sfxScale <= 0.01) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(210, t);
    osc.frequency.exponentialRampToValueAtTime(410, t + 0.1);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.08 * this.sfxScale, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(gain);
    gain.connect(this.out!);
    osc.start(t);
    osc.stop(t + 0.13);
  }

  playBounce(): void {
    if (this.muted || !this.ctx || this.sfxScale <= 0.01) return;
    const t = this.ctx.currentTime;
    const notes = [240, 360, 520];
    notes.forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f * 0.8, t + idx * 0.025);
      osc.frequency.exponentialRampToValueAtTime(f * 1.45, t + 0.28 + idx * 0.04);
      const gain = this.ctx!.createGain();
      gain.gain.setValueAtTime(0.08 * this.sfxScale, t + idx * 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.34 + idx * 0.04);
      osc.connect(gain);
      gain.connect(this.out!);
      osc.start(t + idx * 0.025);
      osc.stop(t + 0.36 + idx * 0.04);
    });
  }

  playCrumble(): void {
    if (this.muted || !this.ctx || !this.noiseBuffer || this.sfxScale <= 0.01) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, t);
    filter.frequency.exponentialRampToValueAtTime(140, t + 0.38);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.14 * this.sfxScale, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.out!);
    src.start(t, 0.4, 0.45);
  }

  playCheckpoint(): void {
    if (this.muted || !this.ctx || this.sfxScale <= 0.01) return;
    const t = this.ctx.currentTime;
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + i * 0.075);
      const gain = this.ctx!.createGain();
      gain.gain.setValueAtTime(0.09 * this.sfxScale, t + i * 0.075);
      gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.075 + 0.55);
      osc.connect(gain);
      gain.connect(this.out!);
      osc.start(t + i * 0.075);
      osc.stop(t + i * 0.075 + 0.6);
    });
  }

  playSummit(): void {
    if (this.muted || !this.ctx || this.sfxScale <= 0.01) return;
    const t = this.ctx.currentTime;
    const notes = [392.0, 493.88, 587.33, 783.99, 987.77, 1174.66];
    notes.forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      osc.type = i % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t + i * 0.09);
      const gain = this.ctx!.createGain();
      gain.gain.setValueAtTime(0.095 * this.sfxScale, t + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.09 + 1.45);
      osc.connect(gain);
      gain.connect(this.out!);
      osc.start(t + i * 0.09);
      osc.stop(t + i * 0.09 + 1.5);
    });
  }

  dispose(): void {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
