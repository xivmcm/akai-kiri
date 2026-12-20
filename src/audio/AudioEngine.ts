export class AudioEngine {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private sfxVolume = 0.72;
  private musicVolume = 0.45;
  private musicTimer: number | null = null;
  private ambienceNode: AudioBufferSourceNode | null = null;
  private ambienceGain: GainNode | null = null;
  private noteIndex = 0;
  private unlocked = false;

  // Japanese Hirajoshi pentatonic scale frequencies (D minor pentatonic)
  private readonly hirajoshi = [
    146.83, // D3
    164.81, // E3
    174.61, // F3
    220.0,  // A3
    233.08, // Bb3
    293.66, // D4
    329.63, // E4
    349.23, // F4
    440.0,  // A4
    466.16, // Bb4
    587.33, // D5
  ];

  public unlock(): void {
    if (this.unlocked && this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.sfxGain = this.ctx.createGain();
    this.musicGain = this.ctx.createGain();
    this.sfxGain.gain.value = this.sfxVolume;
    this.musicGain.gain.value = this.musicVolume;
    this.sfxGain.connect(this.ctx.destination);
    this.musicGain.connect(this.ctx.destination);

    this.noiseBuffer = this.createNoiseBuffer(2.0);
    this.unlocked = true;

    this.startAmbience();
    this.startMusicLoop();
  }

  public setVolumes(sfx: number, music: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, sfx));
    this.musicVolume = Math.max(0, Math.min(1, music));
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.sfxVolume, this.ctx.currentTime, 0.03);
    }
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.musicVolume, this.ctx.currentTime, 0.05);
    }
  }

  private createNoiseBuffer(durationSec: number): AudioBuffer {
    const ctx = this.ctx!;
    const length = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      // Blend white + slightly pink for organic texture
      last = (last + 0.08 * white) / 1.08;
      data[i] = white * 0.7 + last * 0.9;
    }
    return buffer;
  }

  private startAmbience(): void {
    if (!this.ctx || !this.musicGain || !this.noiseBuffer) return;
    if (this.ambienceNode) return;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 420;
    filter.Q.value = 1.6;

    const g = this.ctx.createGain();
    g.gain.value = 0.045;

    src.connect(filter);
    filter.connect(g);
    g.connect(this.musicGain);
    src.start();

    this.ambienceNode = src;
    this.ambienceGain = g;
  }

  private startMusicLoop(): void {
    if (this.musicTimer !== null) return;
    const pattern = [0, 3, 5, 4, 2, 3, 7, 5, 3, 1, 0, 5, 8, 7, 5, 3];

    const step = () => {
      if (!this.ctx || !this.musicGain || this.ctx.state !== 'running') return;
      if (this.musicVolume <= 0.01) return;

      const now = this.ctx.currentTime;
      const idx = pattern[this.noteIndex % pattern.length];
      const freq = this.hirajoshi[idx];

      // Pluck Koto note
      this.playKotoNote(freq, now, 0.14);

      // Occasional low shamisen/koto drone bass
      if (this.noteIndex % 4 === 0) {
        this.playKotoNote(this.hirajoshi[0] * 0.5, now, 0.16);
      }

      // Occasional airy Shakuhachi breath flute phrase
      if (this.noteIndex % 8 === 4) {
        const fluteFreq = this.hirajoshi[Math.min(this.hirajoshi.length - 1, idx + 3)];
        this.playShakuhachi(fluteFreq, now + 0.1, 1.45);
      }

      this.noteIndex++;
    };

    this.musicTimer = window.setInterval(step, 760);
  }

  private playKotoNote(freq: number, startTime: number, vol: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc2.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, startTime);
    osc2.frequency.setValueAtTime(freq * 2.003, startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq * 6, startTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(120, freq * 1.1), startTime + 0.85);

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(vol, startTime + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0008, startTime + 1.15);

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);

    osc.start(startTime);
    osc2.start(startTime);
    osc.stop(startTime + 1.2);
    osc2.stop(startTime + 1.2);
  }

  private playShakuhachi(freq: number, startTime: number, dur: number): void {
    if (!this.ctx || !this.musicGain || !this.noiseBuffer) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    // Subtle Japanese micro-pitch bend up into note
    osc.frequency.setValueAtTime(freq * 0.96, startTime);
    osc.frequency.exponentialRampToValueAtTime(freq, startTime + 0.22);

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(0.07, startTime + 0.35);
    gain.gain.exponentialRampToValueAtTime(0.0008, startTime + dur);

    // Breathy bamboo air noise
    const breath = this.ctx.createBufferSource();
    breath.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = freq * 2;
    bp.Q.value = 6;
    const bg = this.ctx.createGain();
    bg.gain.setValueAtTime(0.001, startTime);
    bg.gain.linearRampToValueAtTime(0.035, startTime + 0.25);
    bg.gain.exponentialRampToValueAtTime(0.0008, startTime + dur);

    osc.connect(gain);
    gain.connect(this.musicGain);
    breath.connect(bp);
    bp.connect(bg);
    bg.connect(this.musicGain);

    osc.start(startTime);
    osc.stop(startTime + dur + 0.05);
    breath.start(startTime);
    breath.stop(startTime + dur + 0.05);
  }

  public play(sound: string): void {
    if (!this.unlocked) this.unlock();
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.005) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    const now = this.ctx.currentTime;
    switch (sound) {
      case 'deflect':
        this.playSteelRing(now, true);
        break;
      case 'clash':
        this.playSteelRing(now, true);
        this.playNoiseSweep(now, 2400, 900, 0.14, 0.2);
        break;
      case 'block':
        this.playSteelRing(now, false);
        break;
      case 'swing':
        this.playNoiseSweep(now, 1500, 420, 0.14, 0.24);
        break;
      case 'heavy_swing':
        this.playNoiseSweep(now, 950, 220, 0.22, 0.34);
        break;
      case 'hit_flesh':
        this.playFleshCut(now, false);
        break;
      case 'kill':
        this.playFleshCut(now, true);
        break;
      case 'armor_break':
        this.playArmorShatter(now);
        break;
      case 'shove_hit':
        this.playThud(now, 130, 45, 0.18, 0.38);
        break;
      case 'shove_whiff':
        this.playNoiseSweep(now, 520, 220, 0.11, 0.15);
        break;
      case 'unsheathe':
        this.playSayaClick(now);
        break;
      case 'chiburi':
        this.playNoiseSweep(now, 2600, 1200, 0.12, 0.16);
        this.playSayaClick(now + 0.35);
        break;
      case 'dash':
        this.playNoiseSweep(now, 680, 260, 0.14, 0.18);
        break;
      case 'feint':
        this.playNoiseSweep(now, 1800, 950, 0.07, 0.1);
        break;
      case 'footstep':
        this.playThud(now, 95, 42, 0.045, 0.08);
        break;
      case 'smoke':
        this.playNoiseSweep(now, 700, 140, 0.32, 0.28);
        break;
      case 'iai_dash':
        this.playNoiseSweep(now, 3200, 400, 0.22, 0.35);
        this.playSteelRing(now, true);
        break;
      case 'iai_cut':
        this.playSteelRing(now, true);
        this.playFleshCut(now + 0.02, true);
        break;
      case 'taiko':
        this.playTaiko(now, 0.55);
        break;
      case 'ui_hover':
        this.playThud(now, 320, 180, 0.035, 0.06);
        break;
      case 'ui_click':
        this.playTaiko(now, 0.28);
        break;
    }
  }

  private playSteelRing(now: number, perfect: boolean): void {
    const ctx = this.ctx!;
    const out = this.sfxGain!;
    const freqs = perfect ? [1840, 2765, 3910, 5240] : [920, 1430, 2180];
    const dur = perfect ? 0.52 : 0.22;

    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f * (0.98 + Math.random() * 0.04), now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.96, now + dur);

      const peak = (perfect ? 0.22 : 0.13) / (idx + 1);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(peak, now + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0008, now + dur);

      osc.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    });

    this.playNoiseSweep(now, perfect ? 4800 : 2200, 1400, 0.08, perfect ? 0.24 : 0.15);
  }

  private playNoiseSweep(
    now: number,
    startFreq: number,
    endFreq: number,
    dur: number,
    vol: number
  ): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 2.2;
    filter.frequency.setValueAtTime(startFreq, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(60, endFreq), now + dur);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + dur * 0.18);
    g.gain.exponentialRampToValueAtTime(0.0008, now + dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);

    src.start(now);
    src.stop(now + dur + 0.02);
  }

  private playFleshCut(now: number, fatal: boolean): void {
    this.playThud(now, fatal ? 145 : 120, 36, fatal ? 0.28 : 0.16, fatal ? 0.48 : 0.3);
    this.playNoiseSweep(now, fatal ? 2400 : 1600, 300, fatal ? 0.26 : 0.15, fatal ? 0.38 : 0.25);
  }

  private playArmorShatter(now: number): void {
    this.playThud(now, 190, 58, 0.22, 0.42);
    this.playSteelRing(now, false);
    this.playSteelRing(now + 0.045, false);
    this.playNoiseSweep(now, 3100, 620, 0.24, 0.3);
  }

  private playSayaClick(now: number): void {
    this.playThud(now, 620, 210, 0.04, 0.22);
    this.playNoiseSweep(now + 0.03, 4600, 2200, 0.22, 0.16);
  }

  private playThud(now: number, startHz: number, endHz: number, dur: number, vol: number): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startHz, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, endHz), now + dur);

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0008, now + dur);

    osc.connect(g);
    g.connect(this.sfxGain!);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  private playTaiko(now: number, vol: number): void {
    // Deep Japanese ceremonial Taiko drum body + taut leather slap
    this.playThud(now, 118, 44, 0.58, vol);
    this.playThud(now, 210, 82, 0.16, vol * 0.45);
    this.playNoiseSweep(now, 950, 260, 0.07, vol * 0.35);
  }
}
