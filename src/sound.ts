// A few synthesised noises. No files: everything is an oscillator or a burst of noise.

export class Sound {
  muted = false;
  private ac: AudioContext | null = null;

  /** Browsers only allow sound after a key or a tap. */
  unlock(): void {
    if (this.ac === null) {
      try {
        this.ac = new AudioContext();
      } catch {
        return;
      }
    }
    if (this.ac.state === 'suspended') void this.ac.resume();
  }

  private tone(type: OscillatorType, from: number, to: number, dur: number, vol: number, delay = 0, vibrato = 0): void {
    const ac = this.ac;
    if (ac === null || this.muted) return;
    const t = ac.currentTime + delay;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    if (vibrato > 0) {
      const l = ac.createOscillator();
      const lg = ac.createGain();
      l.frequency.value = 28;
      lg.gain.value = vibrato;
      l.connect(lg).connect(o.frequency);
      l.start(t);
      l.stop(t + dur);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ac.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private hiss(dur: number, vol: number, freq: number): void {
    const ac = this.ac;
    if (ac === null || this.muted) return;
    const buf = ac.createBuffer(1, Math.floor(ac.sampleRate * dur), ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
    const src = ac.createBufferSource();
    src.buffer = buf;
    const f = ac.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = freq;
    const g = ac.createGain();
    g.gain.value = vol;
    src.connect(f).connect(g).connect(ac.destination);
    src.start();
  }

  tick(speed: number): void {
    this.tone('triangle', 260 + Math.abs(speed) * 30, 180, 0.06, 0.07);
  }

  thud(): void {
    this.tone('sine', 110, 45, 0.18, 0.3);
    this.hiss(0.12, 0.12, 900);
  }

  squawk(): void {
    this.tone('sawtooth', 720, 240, 0.42, 0.16, 0, 90);
    this.tone('square', 380, 150, 0.3, 0.07, 0.05, 60);
    this.thud();
  }

  splash(): void {
    this.hiss(0.7, 0.35, 1800);
    this.tone('sine', 300, 60, 0.4, 0.15);
  }

  fanfare(): void {
    [523, 659, 784, 1047].forEach((f, i) => this.tone('triangle', f, f, 0.22, 0.14, i * 0.11));
  }
}
