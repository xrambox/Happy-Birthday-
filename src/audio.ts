/**
 * All sound is synthesised with the Web Audio API: a music-box voice, a soft
 * pad, a few effects, and a microphone "blow" detector for the candles.
 * No audio files are needed (an optional mp3 can be set in content.ts).
 */

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

/** "Happy Birthday to You" in F major. It has exactly 25 notes. */
export const MELODY = [
  72, 72, 74, 72, 77, 76, // Hap-py birth-day to you
  72, 72, 74, 72, 79, 77, // Hap-py birth-day to you
  72, 72, 84, 81, 77, 76, 74, // Hap-py birth-day dear Bu-bu
  82, 82, 81, 77, 79, 77, // Hap-py birth-day to you
];
/** Note lengths in beats (3/4 time, with the last line slowing down). */
const BEATS = [
  0.75, 0.25, 1, 1, 1, 2,
  0.75, 0.25, 1, 1, 1, 2,
  0.75, 0.25, 1, 1, 1, 1, 2,
  0.75, 0.25, 1.06, 1.14, 1.34, 3,
];
/** Chord changes, keyed by the melody note they land on. */
const CHORDS: Record<number, number[]> = {
  2: [53, 60, 65, 69], // F
  5: [52, 55, 60, 67], // C
  8: [52, 55, 60, 67], // C
  11: [53, 60, 65, 69], // F
  14: [53, 60, 65, 69], // F
  17: [53, 58, 62, 65], // Bb
  21: [53, 60, 65, 69], // F
  23: [52, 58, 60, 67], // C7
  24: [53, 60, 65, 69, 72], // F
};

const DRONE = [[41, 53, 60], [41, 53, 60, 67]];
const FINALE = [
  [53, 60, 64, 67], // Fmaj9-ish
  [50, 57, 60, 65], // Dm7
  [46, 58, 62, 65], // Bb
  [48, 55, 60, 64], // C
];
const PENTATONIC = [72, 74, 77, 79, 81, 84, 86, 89];

type AmbientMode = 'off' | 'drone' | 'finale';

export class AudioEngine {
  ctx: AudioContext | null = null;
  private main!: GainNode;
  private amb!: GainNode;
  private reverb!: GainNode;
  private noise!: AudioBuffer;
  private ambientMode: AmbientMode = 'off';
  private ambientTimer = 0;
  private ambientStep = 0;
  private track: HTMLAudioElement | null = null;

  /** Must be called from a tap/click. Safe to call repeatedly. */
  unlock(): void {
    if (!this.ctx) {
      const Ctor: typeof AudioContext = window.AudioContext || (window as any).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor({ latencyHint: 'interactive' });
      this.build(this.ctx);
      // iOS: play through the speaker even when the ringer switch is on silent.
      try {
        const session = (navigator as any).audioSession;
        if (session) session.type = 'playback';
      } catch {
        /* not supported */
      }
    }
    if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {});
  }

  suspend(): void {
    if (this.ctx?.state === 'running') void this.ctx.suspend().catch(() => {});
    this.track?.pause();
  }

  resume(): void {
    if (this.ctx && this.ctx.state !== 'running') void this.ctx.resume().catch(() => {});
    if (this.track && this.track.dataset.playing === '1') void this.track.play().catch(() => {});
  }

  private build(ctx: AudioContext): void {
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 5;
    comp.attack.value = 0.004;
    comp.release.value = 0.25;
    const master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(comp).connect(ctx.destination);

    this.main = ctx.createGain();
    this.main.connect(master);

    this.amb = ctx.createGain();
    this.amb.gain.value = 1;
    this.amb.connect(this.main);

    // A generated impulse response gives a soft, roomy reverb.
    const len = Math.floor(ctx.sampleRate * 3.2);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.4);
    }
    const conv = ctx.createConvolver();
    conv.buffer = ir;
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 5200;
    this.reverb = ctx.createGain();
    this.reverb.gain.value = 0.42;
    this.reverb.connect(conv).connect(tone).connect(master);
    this.main.connect(this.reverb);

    const nlen = ctx.sampleRate * 2;
    this.noise = ctx.createBuffer(1, nlen, ctx.sampleRate);
    const nd = this.noise.getChannelData(0);
    for (let i = 0; i < nlen; i++) nd[i] = Math.random() * 2 - 1;
  }

  /** Music-box note. `when` is seconds from now. */
  bell(midi: number, when = 0, gain = 0.5, decay = 2.6, ambient = false): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + Math.max(0, when) + 0.005;
    const f = mtof(midi);
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(gain, t + 0.006);
    out.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    out.connect(ambient ? this.amb : this.main);

    // fundamental + a few partials; the high inharmonic one is the "tine" click
    const partials: [number, number, number][] = [
      [1, 1, 1],
      [2, 0.32, 0.7],
      [3.01, 0.1, 0.45],
      [5.4, 0.16, 0.08],
    ];
    for (const [ratio, amp, life] of partials) {
      if (f * ratio > 16000) continue;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f * ratio;
      const g = ctx.createGain();
      g.gain.setValueAtTime(amp, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + decay * life);
      osc.connect(g).connect(out);
      osc.start(t);
      osc.stop(t + decay + 0.05);
    }
  }

  /** Soft sustained chord. */
  pad(notes: number[], when: number, dur: number, gain = 0.07, attack = 0.5, ambient = false): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + Math.max(0, when) + 0.005;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(700, t);
    filter.frequency.linearRampToValueAtTime(1500, t + attack);
    filter.frequency.linearRampToValueAtTime(800, t + dur);
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.linearRampToValueAtTime(gain, t + attack);
    out.gain.setValueAtTime(gain, t + Math.max(attack, dur - 1.2));
    out.gain.linearRampToValueAtTime(0.0001, t + dur);
    filter.connect(out).connect(ambient ? this.amb : this.main);
    for (const n of notes) {
      for (const [type, detune] of [['triangle', -7], ['sawtooth', 6]] as [OscillatorType, number][]) {
        const osc = ctx.createOscillator();
        osc.type = type;
        osc.frequency.value = mtof(n);
        osc.detune.value = detune;
        const g = ctx.createGain();
        g.gain.value = type === 'sawtooth' ? 0.22 : 0.6;
        osc.connect(g).connect(filter);
        osc.start(t);
        osc.stop(t + dur + 0.05);
      }
    }
  }

  private noiseBurst(
    when: number,
    dur: number,
    gain: number,
    type: BiquadFilterType,
    f0: number,
    f1: number,
    q = 1,
  ): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + when + 0.005;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(f0, t);
    filter.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + Math.min(0.4, dur * 0.35));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(g).connect(this.main);
    src.start(t, Math.random());
    src.stop(t + dur + 0.05);
  }

  whoosh(dur = 2.4): void {
    this.noiseBurst(0, dur, 0.16, 'bandpass', 260, 2600, 0.8);
  }

  puff(): void {
    this.noiseBurst(0, 0.22, 0.05, 'bandpass', 2400, 900, 0.7);
  }

  tick(): void {
    this.bell(93 + Math.floor(Math.random() * 8), 0, 0.045, 0.35);
  }

  sparkle(count = 7, gain = 0.1): void {
    for (let i = 0; i < count; i++) {
      const n = PENTATONIC[Math.floor(Math.random() * PENTATONIC.length)] + 12;
      this.bell(n, i * 0.06 + Math.random() * 0.05, gain * (0.5 + Math.random() * 0.5), 1.2);
    }
  }

  boom(when = 0): void {
    this.noiseBurst(when, 0.9, 0.5, 'lowpass', 420, 60);
    this.noiseBurst(when + 0.12, 1.1, 0.07, 'highpass', 3000, 6000);
  }

  /** The big final chord. */
  chord(): void {
    [53, 60, 65, 69, 72, 77, 81, 84].forEach((n, i) => this.bell(n, i * 0.035, 0.22, 4.5));
    this.pad([41, 53, 60, 65, 69], 0, 7, 0.09, 0.3);
  }

  /**
   * Plays the song back with harmony. Returns when each of the 25 notes
   * sounds (seconds from now) so the stars can flash in time.
   */
  playSong(lead = 0.3, beat = 0.6): { onsets: number[]; end: number } {
    const onsets: number[] = [];
    let t = lead;
    for (let i = 0; i < MELODY.length; i++) {
      onsets.push(t);
      t += BEATS[i] * beat;
    }
    const end = t;
    MELODY.forEach((m, i) => {
      const last = i === MELODY.length - 1;
      this.bell(m, onsets[i], 0.5, last ? 5 : 2.4);
      this.bell(m + 12, onsets[i], 0.09, 1.4);
    });
    const keys = Object.keys(CHORDS).map(Number).sort((a, b) => a - b);
    keys.forEach((k, j) => {
      const start = onsets[k];
      const stop = j + 1 < keys.length ? onsets[keys[j + 1]] : end + 2.5;
      this.pad(CHORDS[k], start, stop - start + 0.9, 0.075, 0.18);
      // a soft harp-like strum on each change
      CHORDS[k].forEach((n, s) => this.bell(n, start + 0.02 + s * 0.045, 0.07, 1.8));
    });
    return { onsets, end };
  }

  /** Background bed: 'drone' under the star-lighting, 'finale' for the letter. */
  ambient(mode: AmbientMode): void {
    if (mode === this.ambientMode) return;
    this.ambientMode = mode;
    window.clearTimeout(this.ambientTimer);
    if (mode !== 'off') this.ambientTick();
  }

  private ambientTick = (): void => {
    if (this.ambientMode === 'off' || !this.ctx) return;
    const finale = this.ambientMode === 'finale';
    const set = finale ? FINALE : DRONE;
    const chord = set[this.ambientStep++ % set.length];
    const period = finale ? 6.5 : 9;
    if (this.ctx.state === 'running') {
      this.pad(chord, 0, period + 3, finale ? 0.06 : 0.05, 3, true);
      if (finale) {
        const hits = 3 + Math.floor(Math.random() * 3);
        for (let i = 0; i < hits; i++) {
          const n = PENTATONIC[Math.floor(Math.random() * PENTATONIC.length)];
          this.bell(n, 0.4 + Math.random() * (period - 1), 0.05 + Math.random() * 0.07, 3.2, true);
        }
      }
    }
    this.ambientTimer = window.setTimeout(this.ambientTick, period * 1000);
  };

  /** Fade the ambient bed up or down (used to go quiet while she blows). */
  duck(level: number, seconds = 1): void {
    if (!this.ctx) return;
    const g = this.amb.gain;
    g.cancelScheduledValues(this.ctx.currentTime);
    g.setTargetAtTime(level, this.ctx.currentTime, seconds / 3);
  }

  /** Optional mp3 for the letter. Must be started from a tap. Resolves false if it cannot play. */
  async playTrack(src: string, volume: number): Promise<boolean> {
    try {
      const el = new Audio(src);
      el.loop = true;
      el.volume = 0;
      (el as any).playsInline = true;
      await el.play();
      el.dataset.playing = '1';
      this.track = el;
      const start = performance.now();
      const fade = () => {
        const k = Math.min(1, (performance.now() - start) / 4000);
        el.volume = volume * k;
        if (k < 1) requestAnimationFrame(fade);
      };
      fade();
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Listens on the microphone for someone blowing. Calls `onLevel` every
   * frame with 0 (quiet) to 1 (a strong blow). Resolves with a function
   * that stops listening and releases the mic. Rejects if the mic is
   * unavailable or she says no.
   */
  async listenForBlow(onLevel: (level: number) => void): Promise<() => void> {
    const ctx = this.ctx;
    if (!ctx || !navigator.mediaDevices?.getUserMedia) throw new Error('no microphone support');
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
    if (ctx.state !== 'running') await ctx.resume().catch(() => {});

    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    analyser.minDecibels = -85;
    analyser.maxDecibels = -20;
    analyser.smoothingTimeConstant = 0.55;
    source.connect(analyser); // never connected to the speakers

    const bins = new Uint8Array(analyser.frequencyBinCount);
    const hz = ctx.sampleRate / analyser.fftSize;
    const lo = Math.max(1, Math.round(70 / hz));
    const hi = Math.max(lo + 2, Math.round(520 / hz));

    // Breath on a mic is a loud low-frequency rumble. We measure the room
    // for half a second, then look for energy well above that.
    let ambient = 0;
    let samples = 0;
    const began = performance.now();
    let raf = 0;
    let stopped = false;

    const loop = () => {
      if (stopped) return;
      analyser.getByteFrequencyData(bins);
      let sum = 0;
      for (let i = lo; i <= hi; i++) sum += bins[i];
      const energy = sum / (hi - lo + 1) / 255;
      if (performance.now() - began < 500) {
        ambient += energy;
        samples++;
        onLevel(0);
      } else {
        const floor = samples ? ambient / samples : 0.2;
        const threshold = Math.min(0.78, Math.max(0.42, floor + 0.24));
        onLevel(Math.min(1, Math.max(0, (energy - threshold) / 0.22)));
      }
      raf = requestAnimationFrame(loop);
    };
    loop();

    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      source.disconnect();
      stream.getTracks().forEach((track) => track.stop());
      try {
        const session = (navigator as any).audioSession;
        if (session) session.type = 'playback';
      } catch {
        /* not supported */
      }
    };
  }
}
