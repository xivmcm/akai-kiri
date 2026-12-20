import { ArenaId } from '../types';

export type MusicIntensity = 'menu' | 'duel' | 'boss';

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private sfxVolume = 0.72;
  private musicVolume = 0.45;
  private musicTimer: number | null = null;
  private ambienceTimer: number | null = null;

  private ambienceNode: AudioBufferSourceNode | null = null;
  private ambienceFilter: BiquadFilterNode | null = null;
  private ambienceGain: GainNode | null = null;
  private ambienceLfo: OscillatorNode | null = null;
  private ambienceLfoGain: GainNode | null = null;

  private currentArena: ArenaId = 'moonlit_bridge';
  private intensity: MusicIntensity = 'menu';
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

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.sfxGain = this.ctx.createGain();
    this.musicGain = this.ctx.createGain();
    this.sfxGain.gain.value = this.sfxVolume;
    this.musicGain.gain.value = this.musicVolume;
    this.sfxGain.connect(this.ctx.destination);
    this.musicGain.connect(this.ctx.destination);

    this.noiseBuffer = this.createNoiseBuffer(3.0);
    this.unlocked = true;

    this.startAmbience();
    this.applyArenaAmbienceParams();
    this.startMusicLoop();
    this.startAmbienceDetailsLoop();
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

  public setArenaAmbience(arena: ArenaId): void {
    this.currentArena = arena;
    this.applyArenaAmbienceParams();
  }

  public setMusicIntensity(mode: MusicIntensity): void {
    if (this.intensity === mode) return;
    this.intensity = mode;
    if (this.unlocked) {
      this.restartMusicLoop();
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
      last = (last + 0.08 * white) / 1.08;
      data[i] = white * 0.68 + last * 0.92;
    }
    return buffer;
  }

  private startAmbience(): void {
    if (!this.ctx || !this.musicGain || !this.noiseBuffer || this.ambienceNode) return;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 420;
    filter.Q.value = 1.6;

    const g = this.ctx.createGain();
    g.gain.value = 0.045;

    // Gentle wind/gust modulation LFO on filter frequency
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.value = 0.18;
    lfoGain.gain.value = 110;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.musicGain);

    src.start();
    lfo.start();

    this.ambienceNode = src;
    this.ambienceFilter = filter;
    this.ambienceGain = g;
    this.ambienceLfo = lfo;
    this.ambienceLfoGain = lfoGain;
  }

  private applyArenaAmbienceParams(): void {
    if (!this.ctx || !this.ambienceFilter || !this.ambienceGain || !this.ambienceLfo || !this.ambienceLfoGain) {
      return;
    }
    const now = this.ctx.currentTime;
    const f = this.ambienceFilter;
    const g = this.ambienceGain;

    switch (this.currentArena) {
      case 'bamboo_sunset':
        f.type = 'bandpass';
        f.frequency.setTargetAtTime(380, now, 0.4);
        f.Q.setTargetAtTime(1.8, now, 0.4);
        g.gain.setTargetAtTime(0.05, now, 0.4);
        this.ambienceLfo.frequency.setTargetAtTime(0.16, now, 0.4);
        this.ambienceLfoGain.gain.setTargetAtTime(120, now, 0.4);
        break;
      case 'moonlit_bridge':
        f.type = 'bandpass';
        f.frequency.setTargetAtTime(860, now, 0.4);
        f.Q.setTargetAtTime(1.2, now, 0.4);
        g.gain.setTargetAtTime(0.045, now, 0.4);
        this.ambienceLfo.frequency.setTargetAtTime(0.12, now, 0.4);
        this.ambienceLfoGain.gain.setTargetAtTime(160, now, 0.4);
        break;
      case 'snowy_torii':
        // Eerie whistling mountain blizzard gusts
        f.type = 'bandpass';
        f.frequency.setTargetAtTime(640, now, 0.4);
        f.Q.setTargetAtTime(3.6, now, 0.4);
        g.gain.setTargetAtTime(0.075, now, 0.4);
        this.ambienceLfo.frequency.setTargetAtTime(0.24, now, 0.4);
        this.ambienceLfoGain.gain.setTargetAtTime(260, now, 0.4);
        break;
      case 'burning_dojo':
        // Warm roaring hearth low-pass bed
        f.type = 'lowpass';
        f.frequency.setTargetAtTime(230, now, 0.4);
        f.Q.setTargetAtTime(1.0, now, 0.4);
        g.gain.setTargetAtTime(0.12, now, 0.4);
        this.ambienceLfo.frequency.setTargetAtTime(0.7, now, 0.4);
        this.ambienceLfoGain.gain.setTargetAtTime(65, now, 0.4);
        break;
      case 'crimson_pagoda':
        // Crisp driving storm rain sheet
        f.type = 'bandpass';
        f.frequency.setTargetAtTime(1950, now, 0.35);
        f.Q.setTargetAtTime(0.65, now, 0.35);
        g.gain.setTargetAtTime(0.11, now, 0.35);
        this.ambienceLfo.frequency.setTargetAtTime(0.32, now, 0.4);
        this.ambienceLfoGain.gain.setTargetAtTime(380, now, 0.4);
        break;
    }
  }

  private startAmbienceDetailsLoop(): void {
    if (this.ambienceTimer !== null) return;
    this.ambienceTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || this.ctx.state !== 'running') return;
      if (this.musicVolume <= 0.01) return;
      const now = this.ctx.currentTime;

      if (this.currentArena === 'burning_dojo' && Math.random() < 0.72) {
        // Organic wood fire crackles & ember pops!
        this.playFireCrackle(now);
        if (Math.random() < 0.45) this.playFireCrackle(now + 0.09 + Math.random() * 0.14);
      } else if (this.currentArena === 'bamboo_sunset' && Math.random() < 0.14) {
        // Serene distant Japanese windchime (Furin)
        this.playWindchime(now);
      }
    }, 340);
  }

  private playFireCrackle(now: number): void {
    if (!this.ctx || !this.musicGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.value = 1800 + Math.random() * 2400;
    hp.Q.value = 4.5;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.06 + Math.random() * 0.06, now + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.032 + Math.random() * 0.03);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.musicGain);
    src.start(now, Math.random() * 1.5, 0.08);
  }

  private playWindchime(now: number): void {
    if (!this.ctx || !this.musicGain) return;
    const notes = [880, 1174.66, 1318.51, 1760];
    const freq = notes[Math.floor(Math.random() * notes.length)];
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.045, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 1.4);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(now);
    osc.stop(now + 1.45);
  }

  private restartMusicLoop(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.startMusicLoop();
  }

  private startMusicLoop(): void {
    if (this.musicTimer !== null) return;
    const calmPattern = [0, 3, 5, 4, 2, 3, 7, 5, 3, 1, 0, 5, 8, 7, 5, 3];
    const bossPattern = [0, 0, 5, 4, 3, 5, 7, 8, 5, 4, 2, 0, 7, 9, 8, 5];
    const intervalMs =
      this.intensity === 'boss' ? 450 : this.intensity === 'duel' ? 610 : 780;

    const step = () => {
      if (!this.ctx || !this.musicGain || this.ctx.state !== 'running') return;
      if (this.musicVolume <= 0.01) return;

      const now = this.ctx.currentTime;
      const pat = this.intensity === 'boss' ? bossPattern : calmPattern;
      const idx = pat[this.noteIndex % pat.length];
      const freq = this.hirajoshi[idx];

      // Pluck Koto / Shamisen note
      this.playKotoNote(freq, now, this.intensity === 'boss' ? 0.16 : 0.13);

      // Bass drone & Boss Taiko pulse!
      if (this.noteIndex % 4 === 0) {
        this.playKotoNote(this.hirajoshi[0] * 0.5, now, 0.16);
        if (this.intensity === 'boss') {
          this.playMusicTaiko(now, 0.24);
        }
      } else if (this.intensity === 'boss' && this.noteIndex % 4 === 2) {
        this.playMusicTaiko(now, 0.13);
      }

      // Subtle wooden Hyoshigi percussion tick in duel/boss tension
      if (this.intensity !== 'menu' && this.noteIndex % 8 === 6) {
        this.playHyoshigi(now);
      }

      // Airy Shakuhachi breath flute phrases
      if (this.noteIndex % 8 === 4) {
        const fluteFreq = this.hirajoshi[Math.min(this.hirajoshi.length - 1, idx + 3)];
        this.playShakuhachi(fluteFreq, now + 0.08, this.intensity === 'boss' ? 1.1 : 1.5);
      }

      this.noteIndex++;
    };

    this.musicTimer = window.setInterval(step, intervalMs);
  }

  private playMusicTaiko(now: number, vol: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(102, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.34);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.38);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  private playHyoshigi(now: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1520, now);
    osc.frequency.exponentialRampToValueAtTime(1280, now + 0.035);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.045, now + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 0.055);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(now);
    osc.stop(now + 0.06);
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
    osc.frequency.setValueAtTime(freq * 0.96, startTime);
    osc.frequency.exponentialRampToValueAtTime(freq, startTime + 0.22);

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(0.072, startTime + 0.35);
    gain.gain.exponentialRampToValueAtTime(0.0008, startTime + dur);

    const breath = this.ctx.createBufferSource();
    breath.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = freq * 2;
    bp.Q.value = 6;
    const bg = this.ctx.createGain();
    bg.gain.setValueAtTime(0.001, startTime);
    bg.gain.linearRampToValueAtTime(0.036, startTime + 0.25);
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
    const jitter = 0.94 + Math.random() * 0.12;

    switch (sound) {
      case 'deflect':
        this.playSteelRing(now, true, jitter);
        break;
      case 'clash':
        this.playSteelRing(now, true, jitter * 0.9);
        this.playSteelRing(now + 0.02, false, jitter * 1.15);
        this.playNoiseSweep(now, 2600, 900, 0.15, 0.22);
        break;
      case 'block':
        this.playSteelRing(now, false, jitter);
        break;

      // Weapon-specific swing weights & acoustic profiles!
      case 'swing':
      case 'swing_katana':
        this.playNoiseSweep(now, 1800 * jitter, 460, 0.14, 0.25, 2.5);
        break;
      case 'heavy_swing':
      case 'heavy_katana':
        this.playThud(now, 140, 52, 0.12, 0.16);
        this.playNoiseSweep(now, 1250 * jitter, 260, 0.21, 0.34, 2.0);
        break;
      case 'swing_odachi':
        this.playThud(now, 125, 42, 0.16, 0.22);
        this.playNoiseSweep(now, 880 * jitter, 180, 0.23, 0.36, 1.5);
        break;
      case 'heavy_odachi':
        this.playThud(now, 105, 34, 0.24, 0.32);
        this.playNoiseSweep(now, 720 * jitter, 130, 0.28, 0.42, 1.3);
        break;
      case 'swing_wakizashi':
        this.playNoiseSweep(now, 2900 * jitter, 980, 0.095, 0.22, 3.0);
        break;
      case 'heavy_wakizashi':
        this.playNoiseSweep(now, 2400 * jitter, 720, 0.13, 0.28, 2.6);
        break;
      case 'swing_naginata':
        this.playNoiseSweep(now, 1450 * jitter, 340, 0.18, 0.28, 3.4);
        break;
      case 'heavy_naginata':
        this.playThud(now, 130, 48, 0.14, 0.18);
        this.playNoiseSweep(now, 1200 * jitter, 240, 0.24, 0.36, 3.0);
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
      case 'guard_break':
        this.playThud(now, 165, 38, 0.26, 0.44);
        this.playSteelRing(now, false, 0.72);
        this.playNoiseSweep(now, 1600, 280, 0.22, 0.3);
        break;
      case 'shove_hit':
        this.playThud(now, 138, 44, 0.19, 0.4);
        this.playNoiseSweep(now, 540, 180, 0.1, 0.18);
        break;
      case 'shove_whiff':
        this.playNoiseSweep(now, 520, 220, 0.11, 0.15);
        break;
      case 'unsheathe':
        this.playSayaClick(now);
        break;
      case 'chiburi':
        this.playNoiseSweep(now, 2800, 1300, 0.12, 0.18, 3.2);
        this.playSayaClick(now + 0.36);
        break;
      case 'dash':
        this.playNoiseSweep(now, 720 * jitter, 240, 0.14, 0.2);
        break;
      case 'feint':
        this.playNoiseSweep(now, 1950 * jitter, 980, 0.065, 0.11, 3.2);
        break;
      case 'footstep':
        this.playSurfaceFootstep(now, jitter);
        break;
      case 'smoke':
        this.playThud(now, 160, 55, 0.14, 0.2);
        this.playNoiseSweep(now, 820, 140, 0.34, 0.3);
        break;
      case 'exhausted':
        // Breathy samurai gasp on stamina depletion
        this.playNoiseSweep(now, 920, 420, 0.24, 0.16, 4.2);
        break;
      case 'weapon_drop':
        // Dropped sword clattering / sticking into ground
        this.playThud(now, 180, 62, 0.09, 0.16);
        this.playSteelRing(now, false, 1.35 * jitter);
        break;
      case 'thunder':
        this.playThunder(now);
        break;
      case 'iai_dash':
        this.playNoiseSweep(now, 3600, 380, 0.24, 0.36, 2.2);
        this.playSteelRing(now, true, 1.25);
        break;
      case 'iai_cut':
        this.playSteelRing(now, true, 1.12);
        this.playTaiko(now + 0.015, 0.48);
        this.playFleshCut(now + 0.025, true);
        break;
      case 'taiko':
        this.playTaiko(now, 0.56);
        break;
      case 'ui_hover':
        this.playThud(now, 320, 180, 0.035, 0.06);
        break;
      case 'ui_click':
        this.playTaiko(now, 0.28);
        break;
    }
  }

  private playSurfaceFootstep(now: number, jitter: number): void {
    switch (this.currentArena) {
      case 'snowy_torii':
        // Crisp snow crunch
        this.playNoiseSweep(now, 2400 * jitter, 1100, 0.065, 0.085, 2.0);
        break;
      case 'moonlit_bridge':
      case 'burning_dojo':
        // Hollow wooden plank tap
        this.playThud(now, 155 * jitter, 68, 0.048, 0.095);
        break;
      case 'crimson_pagoda':
        // Wet slate roof tile splash-tap
        this.playThud(now, 210 * jitter, 90, 0.035, 0.075);
        this.playNoiseSweep(now, 3400, 1500, 0.045, 0.065, 2.4);
        break;
      default:
        // Gravel / earth path step
        this.playThud(now, 105 * jitter, 46, 0.045, 0.08);
        this.playNoiseSweep(now, 1400, 650, 0.04, 0.04, 1.8);
        break;
    }
  }

  private playThunder(now: number): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    // Slight natural light-to-sound delay (0.15s) then booming rolling thunder!
    const start = now + 0.15;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(340, start);
    lp.frequency.exponentialRampToValueAtTime(68, start + 1.85);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, start);
    g.gain.linearRampToValueAtTime(0.42, start + 0.08);
    g.gain.linearRampToValueAtTime(0.24, start + 0.45);
    g.gain.linearRampToValueAtTime(0.32, start + 0.72); // Secondary echo roll
    g.gain.exponentialRampToValueAtTime(0.0008, start + 2.1);

    src.connect(lp);
    lp.connect(g);
    g.connect(this.sfxGain);

    src.start(start);
    src.stop(start + 2.15);
  }

  private playSteelRing(now: number, perfect: boolean, pitchMult: number = 1): void {
    const ctx = this.ctx!;
    const out = this.sfxGain!;
    // Rich inharmonic Japanese tamahagane steel partials + subtle beating pair!
    const freqs = perfect
      ? [1840, 1854, 2765, 3910, 5240]
      : [890, 1410, 2140];
    const dur = perfect ? 0.58 : 0.22;

    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      const base = f * pitchMult * (0.985 + Math.random() * 0.03);
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(base * 0.965, now + dur);

      const peak = (perfect ? 0.21 : 0.13) / (idx * 0.75 + 1);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(peak, now + 0.0025);
      g.gain.exponentialRampToValueAtTime(0.0008, now + dur);

      osc.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    });

    this.playNoiseSweep(now, perfect ? 5200 : 2200, 1400, 0.085, perfect ? 0.26 : 0.16, 2.8);
  }

  private playNoiseSweep(
    now: number,
    startFreq: number,
    endFreq: number,
    dur: number,
    vol: number,
    q: number = 2.2
  ): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = q;
    filter.frequency.setValueAtTime(Math.max(80, startFreq), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(60, endFreq), now + dur);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + dur * 0.16);
    g.gain.exponentialRampToValueAtTime(0.0008, now + dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);

    src.start(now, Math.random() * 1.2);
    src.stop(now + dur + 0.03);
  }

  private playFleshCut(now: number, fatal: boolean): void {
    // Deep meaty impact + sharp tearing slice + arterial spray hiss on fatal!
    this.playThud(now, fatal ? 155 : 124, 34, fatal ? 0.3 : 0.16, fatal ? 0.5 : 0.3);
    this.playNoiseSweep(now, fatal ? 2600 : 1700, 280, fatal ? 0.26 : 0.15, fatal ? 0.4 : 0.26, 1.8);
    if (fatal) {
      this.playNoiseSweep(now + 0.05, 4200, 1400, 0.22, 0.16, 1.4);
    }
  }

  private playArmorShatter(now: number): void {
    this.playThud(now, 195, 56, 0.24, 0.44);
    this.playSteelRing(now, false, 0.92);
    this.playSteelRing(now + 0.04, false, 1.24);
    this.playSteelRing(now + 0.085, false, 1.55);
    this.playNoiseSweep(now, 3400, 580, 0.25, 0.32, 1.9);
  }

  private playSayaClick(now: number): void {
    this.playThud(now, 640, 220, 0.038, 0.24);
    this.playNoiseSweep(now + 0.025, 4800, 2100, 0.22, 0.17, 3.8);
  }

  private playThud(now: number, startHz: number, endHz: number, dur: number, vol: number): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startHz, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, endHz), now + dur);

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0008, now + dur);

    osc.connect(g);
    g.connect(this.sfxGain!);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  private playTaiko(now: number, vol: number): void {
    this.playThud(now, 118, 44, 0.58, vol);
    this.playThud(now, 215, 82, 0.16, vol * 0.46);
    this.playNoiseSweep(now, 960, 250, 0.075, vol * 0.36, 1.6);
  }
}
