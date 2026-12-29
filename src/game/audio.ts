import type { MaterialId } from './types';

export class SkyboundAudio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private muted = false;
  private unlocked = false;

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.windGain && this.ctx) {
      this.windGain.gain.setTargetAtTime(mute ? 0 : 0.03, this.ctx.currentTime, 0.15);
    }
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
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

      // Ambient altitude wind bed
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 280;
      filter.Q.value = 0.65;
      const gain = this.ctx.createGain();
      gain.gain.value = this.muted ? 0 : 0.024;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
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
        : Math.min(0.11, 0.018 + altitudeRatio * 0.045 + Math.min(1, speed / 18) * 0.032);
    const targetFreq = 220 + altitudeRatio * 480 + Math.min(1, speed / 18) * 260;
    this.windGain.gain.setTargetAtTime(targetGain, t, 0.12);
    this.windFilter.frequency.setTargetAtTime(targetFreq, t, 0.12);
  }

  private pitchJitter(): number {
    return 0.92 + Math.random() * 0.16;
  }

  playStep(material: MaterialId = 'travertine'): void {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = material === 'timber' ? 'lowpass' : 'bandpass';
    const baseFreq =
      material === 'copper' || material === 'steel'
        ? 1150
        : material === 'timber'
          ? 340
          : material === 'marble' || material === 'obsidian'
            ? 880
            : 620;
    filter.frequency.value = baseFreq * this.pitchJitter();
    filter.Q.value = material === 'copper' || material === 'steel' ? 4.5 : 1.6;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.055, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(t, Math.random() * 1.4, 0.08);
  }

  playJump(): void {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const j = this.pitchJitter();
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160 * j, t);
    osc.frequency.exponentialRampToValueAtTime(340 * j, t + 0.12);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.09, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  playDash(): void {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, t);
    filter.frequency.exponentialRampToValueAtTime(240, t + 0.22);
    filter.Q.value = 1.4;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(t, 0.2, 0.26);
  }

  playLand(intensity: number, material: MaterialId = 'travertine'): void {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const vol = Math.min(0.24, 0.06 + intensity * 0.16);
    const osc = this.ctx.createOscillator();
    osc.type = material === 'timber' ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime((material === 'copper' ? 190 : 115) * this.pitchJitter(), t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  playMantle(): void {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(210, t);
    osc.frequency.exponentialRampToValueAtTime(410, t + 0.1);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.08, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.13);
  }

  playBounce(): void {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const notes = [240, 360, 520];
    notes.forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f * 0.8, t + idx * 0.025);
      osc.frequency.exponentialRampToValueAtTime(f * 1.45, t + 0.28 + idx * 0.04);
      const gain = this.ctx!.createGain();
      gain.gain.setValueAtTime(0.08, t + idx * 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.34 + idx * 0.04);
      osc.connect(gain);
      gain.connect(this.ctx!.destination);
      osc.start(t + idx * 0.025);
      osc.stop(t + 0.36 + idx * 0.04);
    });
  }

  playCrumble(): void {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, t);
    filter.frequency.exponentialRampToValueAtTime(140, t + 0.38);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(t, 0.4, 0.45);
  }

  playCheckpoint(): void {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + i * 0.075);
      const gain = this.ctx!.createGain();
      gain.gain.setValueAtTime(0.09, t + i * 0.075);
      gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.075 + 0.55);
      osc.connect(gain);
      gain.connect(this.ctx!.destination);
      osc.start(t + i * 0.075);
      osc.stop(t + i * 0.075 + 0.6);
    });
  }

  playSummit(): void {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const notes = [392.0, 493.88, 587.33, 783.99, 987.77, 1174.66];
    notes.forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      osc.type = i % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t + i * 0.09);
      const gain = this.ctx!.createGain();
      gain.gain.setValueAtTime(0.095, t + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.09 + 1.45);
      osc.connect(gain);
      gain.connect(this.ctx!.destination);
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
