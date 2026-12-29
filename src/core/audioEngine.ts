import { resolveBundledVoiceUrl } from './bundledVoices';
import { FormId, VoiceAsset, VoiceEventType } from './types';

export interface MusicSpectrumData {
  bass: number;
  mid: number;
  treble: number;
  energy: number;
  bins: Uint8Array;
}

class SelenaAudioEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private volume = 0.6;

  // Custom voice pack playback
  private voicePlayer: HTMLAudioElement | null = null;

  // Music visualizer playback
  private musicEl: HTMLAudioElement | null = null;
  private musicSource: MediaElementAudioSourceNode | null = null;
  private analyser: AnalyserNode | null = null;
  private freqBins: Uint8Array<ArrayBuffer> = new Uint8Array(64);
  private currentMusicUrl: string | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private ttsFallbackEnabled = false;
  private voiceLanguage: 'zh' | 'jp' = 'zh';

  public setConfig(
    enabled: boolean,
    volume: number,
    options?: { ttsFallbackEnabled?: boolean; voiceLanguage?: 'zh' | 'jp' },
  ) {
    this.enabled = enabled;
    this.volume = Math.max(0, Math.min(1, volume));
    if (options?.ttsFallbackEnabled !== undefined) {
      this.ttsFallbackEnabled = options.ttsFallbackEnabled;
    }
    if (options?.voiceLanguage !== undefined) {
      this.voiceLanguage = options.voiceLanguage;
    }
    if (this.musicEl) {
      this.musicEl.volume = this.volume;
    }
    if (this.voicePlayer) {
      this.voicePlayer.volume = this.volume;
    }
  }

  public stopSpeech() {
    if (this.voicePlayer) {
      this.voicePlayer.pause();
      this.voicePlayer.currentTime = 0;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore TTS cancel errors
      }
    }
  }

  /** Play an exact official voice line: 1) user custom lineId override -> 2) bundled official VA audio -> 3) event-level custom voice -> 4) form instrument chord + optional TTS */
  public playOfficialLine(params: {
    lineId: string;
    sourceId?: string;
    formId: FormId;
    textZh: string;
    textJp?: string;
    event?: VoiceEventType;
    voices: VoiceAsset[];
  }) {
    if (!this.enabled) return;
    const { lineId, sourceId, formId, textZh, textJp, event, voices } = params;

    // 1. Exact user custom lineId audio binding (highest priority override)
    const exactMatch = voices.find((v) => v.lineId === lineId);
    if (exactMatch) {
      this.playVoiceUrl(exactMatch.url);
      return;
    }

    // 2. Bundled official VA audio (respects voiceLanguage for bilingual Selena lines; FGO uses JP VA)
    const bundledUrl = resolveBundledVoiceUrl(lineId, sourceId, this.voiceLanguage);
    if (bundledUrl) {
      this.playVoiceUrl(bundledUrl);
      return;
    }

    // 3. Fallback to event-level custom voice binding
    if (event) {
      const eventMatches = voices.filter((v) => v.event === event && (!v.formId || v.formId === formId));
      if (eventMatches.length > 0) {
        const chosen = eventMatches[Math.floor(Math.random() * eventMatches.length)];
        this.playVoiceUrl(chosen.url);
        return;
      }
    }

    // 4. Soft signature instrument cue + optional gentle TTS vocal reading (unvoiced story lines)
    if (event?.startsWith('switch_')) {
      this.playFormChord(formId);
    } else if (event === 'touch_instrument') {
      this.playFormArpeggio(formId);
    } else if (event === 'pomodoro_done' || event === 'reminder') {
      this.playMusicBoxCadence(formId);
    } else {
      this.playGentlePluck(formId, [523.25, 659.25, 783.99]);
    }

    if (this.ttsFallbackEnabled) {
      const speakText = this.voiceLanguage === 'jp' && textJp ? textJp : textZh;
      const lang = this.voiceLanguage === 'jp' && textJp ? 'ja-JP' : 'zh-CN';
      this.speakGentleTts(speakText, lang);
    }
  }

  private speakGentleTts(text: string, lang: 'zh-CN' | 'ja-JP') {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = lang;
      utter.volume = Math.min(1, this.volume * 0.95);
      utter.rate = lang === 'ja-JP' ? 0.95 : 0.94;
      utter.pitch = 1.08;

      const allVoices = window.speechSynthesis.getVoices();
      const langPrefix = lang.slice(0, 2).toLowerCase();
      const preferredNames =
        lang === 'ja-JP'
          ? ['nanami', 'haruka', 'kyoko', 'ayumi', 'google 日本語']
          : ['xiaoxiao', 'xiaoyi', 'huihui', 'yaoyao', 'tingting', 'google 普通话'];
      const chosen =
        allVoices.find(
          (v) =>
            v.lang.toLowerCase().startsWith(langPrefix) &&
            preferredNames.some((p) => v.name.toLowerCase().includes(p)),
        ) || allVoices.find((v) => v.lang.toLowerCase().startsWith(langPrefix));
      if (chosen) utter.voice = chosen;
      window.speechSynthesis.speak(utter);
    } catch {
      // Gracefully ignore when browser lacks speech synthesis voices
    }
  }

  /** Play custom voice if bound to event, otherwise synthesize a soft form-authentic instrument chime */
  public playEventCue(
    event: VoiceEventType,
    formId: FormId,
    voices: VoiceAsset[],
  ) {
    if (!this.enabled) return;

    const matching = voices.filter((v) => v.event === event);
    if (matching.length > 0) {
      const chosen = matching[Math.floor(Math.random() * matching.length)];
      this.playVoiceUrl(chosen.url);
      return;
    }

    if (event.startsWith('switch_')) {
      this.playFormChord(formId);
    } else if (event === 'pat_head') {
      this.playGentlePluck(formId, [523.25, 659.25, 783.99]);
    } else if (event === 'touch_instrument') {
      this.playFormArpeggio(formId);
    } else if (event === 'pomodoro_done' || event === 'reminder') {
      this.playMusicBoxCadence(formId);
    } else {
      this.playGentlePluck(formId, [440, 554.37]);
    }
  }

  public playVoiceUrl(url: string) {
    if (!this.enabled) return;
    try {
      this.stopSpeech();
      const audio = new Audio(url);
      audio.volume = this.volume;
      this.voicePlayer = audio;
      void audio.play().catch(() => {
        // Autoplay restriction fallback: silently ignore until user interacts
      });
    } catch {
      // Ignore audio errors
    }
  }

  /** Synthesize an expressive chord matching each Selena form's signature instrument */
  public playFormChord(formId: FormId) {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.exponentialRampToValueAtTime(0.14 * this.volume + 0.001, now + 0.08);
    master.gain.exponentialRampToValueAtTime(0.0001, now + 1.45);
    master.connect(ctx.destination);

    const configs: Record<FormId, { freqs: number[]; type: OscillatorType; spread: number }> = {
      // Selena (PGR)
      tempest: { freqs: [130.81, 196.0, 293.66, 392.0], type: 'sawtooth', spread: 0.05 },
      capriccio: { freqs: [329.63, 392.0, 493.88, 659.25], type: 'sine', spread: 0.07 },
      pianissimo: { freqs: [293.66, 440.0, 554.37, 880.0], type: 'triangle', spread: 0.06 },
      opera: { freqs: [261.63, 329.63, 392.0, 587.33], type: 'triangle', spread: 0.04 },
      siren: { freqs: [146.83, 220.0, 261.63, 415.3], type: 'sine', spread: 0.09 },
      // Melusine Lancer (silvery crystalline dragon lance harmonics)
      melusine_lancer_1: { freqs: [329.63, 493.88, 659.25, 987.77], type: 'triangle', spread: 0.045 },
      melusine_lancer_2: { freqs: [293.66, 440.0, 587.33, 880.0], type: 'sine', spread: 0.055 },
      melusine_lancer_3: { freqs: [246.94, 369.99, 554.37, 987.77], type: 'sawtooth', spread: 0.04 },
      melusine_lancer_red: { freqs: [220.0, 329.63, 466.16, 880.0], type: 'sawtooth', spread: 0.038 },
      // Melusine Ruler (bright sunlit coastal azure sparkles)
      melusine_ruler_1: { freqs: [392.0, 493.88, 587.33, 783.99], type: 'sine', spread: 0.05 },
      melusine_ruler_2: { freqs: [349.23, 440.0, 523.25, 880.0], type: 'triangle', spread: 0.06 },
      melusine_ruler_3: { freqs: [329.63, 493.88, 659.25, 1046.5], type: 'triangle', spread: 0.045 },
      // Draco (imperial crimson-gold theater chords)
      draco_beast_1: { freqs: [174.61, 220.0, 261.63, 440.0], type: 'triangle', spread: 0.055 },
      draco_beast_2: { freqs: [146.83, 220.0, 293.66, 440.0], type: 'sawtooth', spread: 0.05 },
      draco_beast_3: { freqs: [130.81, 196.0, 261.63, 392.0, 523.25], type: 'sawtooth', spread: 0.045 },
      draco_alterego: { freqs: [196.0, 246.94, 329.63, 493.88], type: 'triangle', spread: 0.05 },
      draco_queen: { freqs: [110.0, 164.81, 233.08, 329.63], type: 'sawtooth', spread: 0.07 },
    };

    const cfg = configs[formId] ?? configs.pianissimo;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(
      formId === 'tempest' || formId.startsWith('draco_') ? 1350 : 2400,
      now,
    );
    filter.connect(master);

    cfg.freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const noteGain = ctx.createGain();
      osc.type = cfg.type;
      osc.frequency.setValueAtTime(freq, now + idx * cfg.spread);
      noteGain.gain.setValueAtTime(0.0001, now + idx * cfg.spread);
      noteGain.gain.linearRampToValueAtTime(0.32 / cfg.freqs.length, now + idx * cfg.spread + 0.05);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.35);
      osc.connect(noteGain);
      noteGain.connect(filter);
      osc.start(now + idx * cfg.spread);
      osc.stop(now + 1.5);
    });
  }

  public playFormArpeggio(formId: FormId) {
    const scales: Record<FormId, number[]> = {
      tempest: [196.0, 246.94, 293.66, 392.0, 493.88],
      capriccio: [392.0, 440.0, 523.25, 659.25, 783.99],
      pianissimo: [440.0, 554.37, 659.25, 880.0, 1108.73],
      opera: [329.63, 392.0, 493.88, 587.33, 659.25],
      siren: [220.0, 261.63, 329.63, 311.13, 440.0],
      melusine_lancer_1: [392.0, 493.88, 587.33, 783.99, 987.77],
      melusine_lancer_2: [349.23, 440.0, 523.25, 659.25, 880.0],
      melusine_lancer_3: [329.63, 493.88, 659.25, 987.77, 1318.5],
      melusine_lancer_red: [293.66, 349.23, 440.0, 587.33, 880.0],
      melusine_ruler_1: [440.0, 523.25, 659.25, 783.99, 1046.5],
      melusine_ruler_2: [392.0, 493.88, 659.25, 783.99, 987.77],
      melusine_ruler_3: [329.63, 440.0, 587.33, 880.0, 1174.66],
      draco_beast_1: [261.63, 329.63, 392.0, 493.88, 523.25],
      draco_beast_2: [220.0, 277.18, 329.63, 440.0, 554.37],
      draco_beast_3: [196.0, 261.63, 329.63, 392.0, 523.25],
      draco_alterego: [293.66, 369.99, 440.0, 587.33, 739.99],
      draco_queen: [174.61, 220.0, 277.18, 349.23, 440.0],
    };
    this.playGentlePluck(formId, scales[formId] ?? scales.pianissimo);
  }

  private playGentlePluck(formId: FormId, freqs: number[]) {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const wave: OscillatorType = formId === 'capriccio' || formId === 'siren' ? 'sine' : 'triangle';

    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(f, now + idx * 0.08);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.08);
      gain.gain.linearRampToValueAtTime(0.09 * this.volume, now + idx * 0.08 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.08 + 0.65);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.7);
    });
  }

  private playMusicBoxCadence(formId: FormId) {
    this.playGentlePluck(formId, [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5]);
  }

  // --- Music Visualizer & Local Track Player ---
  public loadMusicFile(file: File): { url: string; name: string } {
    const ctx = this.ensureContext();
    if (this.currentMusicUrl) {
      URL.revokeObjectURL(this.currentMusicUrl);
    }
    const url = URL.createObjectURL(file);
    this.currentMusicUrl = url;

    if (!this.musicEl) {
      const el = new Audio();
      el.crossOrigin = 'anonymous';
      el.loop = true;
      el.volume = this.volume;
      this.musicEl = el;
      if (ctx) {
        this.musicSource = ctx.createMediaElementSource(el);
        this.analyser = ctx.createAnalyser();
        this.analyser.fftSize = 128;
        this.analyser.smoothingTimeConstant = 0.8;
        this.freqBins = new Uint8Array(this.analyser.frequencyBinCount);
        this.musicSource.connect(this.analyser);
        this.analyser.connect(ctx.destination);
      }
    }

    this.musicEl.src = url;
    return { url, name: file.name.replace(/\.[^.]+$/, '') };
  }

  public async playMusic(): Promise<boolean> {
    this.ensureContext();
    if (!this.musicEl || !this.musicEl.src) return false;
    try {
      this.musicEl.volume = this.volume;
      await this.musicEl.play();
      return true;
    } catch {
      return false;
    }
  }

  public pauseMusic() {
    this.musicEl?.pause();
  }

  public isMusicPlaying(): boolean {
    return Boolean(this.musicEl && !this.musicEl.paused && this.musicEl.src);
  }

  public getMusicProgress(): { current: number; duration: number } {
    if (!this.musicEl) return { current: 0, duration: 0 };
    return {
      current: this.musicEl.currentTime || 0,
      duration: Number.isFinite(this.musicEl.duration) ? this.musicEl.duration : 0,
    };
  }

  public seekMusic(seconds: number) {
    if (this.musicEl && Number.isFinite(this.musicEl.duration)) {
      this.musicEl.currentTime = Math.max(0, Math.min(this.musicEl.duration, seconds));
    }
  }

  /** Synthesized ambient chamber-music demo loop so users can try Music Rhythm mode even without uploading an MP3 */
  private demoTimer: number | null = null;
  private demoRunning = false;
  private demoEnergy = 0;

  public startSynthDemo(formId: FormId) {
    this.stopSynthDemo();
    this.pauseMusic();
    this.ensureContext();
    this.demoRunning = true;

    const melodies: Record<FormId, number[]> = {
      tempest: [196, 293.66, 329.63, 392, 329.63, 293.66, 246.94, 293.66],
      capriccio: [392, 493.88, 587.33, 659.25, 587.33, 493.88, 440, 493.88],
      pianissimo: [440, 554.37, 659.25, 880, 659.25, 554.37, 493.88, 554.37],
      opera: [329.63, 392, 523.25, 587.33, 523.25, 392, 349.23, 392],
      siren: [220, 261.63, 311.13, 392, 311.13, 261.63, 246.94, 220],
      melusine_lancer_1: [329.63, 440, 493.88, 659.25, 587.33, 493.88, 440, 392],
      melusine_lancer_2: [392, 493.88, 587.33, 783.99, 659.25, 587.33, 493.88, 440],
      melusine_lancer_3: [293.66, 440, 587.33, 880, 739.99, 587.33, 493.88, 440],
      melusine_lancer_red: [246.94, 369.99, 440, 587.33, 554.37, 440, 369.99, 329.63],
      melusine_ruler_1: [392, 523.25, 587.33, 783.99, 659.25, 587.33, 523.25, 440],
      melusine_ruler_2: [440, 523.25, 659.25, 783.99, 880, 659.25, 587.33, 523.25],
      melusine_ruler_3: [349.23, 523.25, 659.25, 880, 783.99, 659.25, 523.25, 440],
      draco_beast_1: [261.63, 311.13, 392, 466.16, 392, 349.23, 311.13, 293.66],
      draco_beast_2: [220, 293.66, 349.23, 440, 415.3, 349.23, 293.66, 261.63],
      draco_beast_3: [261.63, 329.63, 392, 523.25, 587.33, 523.25, 392, 329.63],
      draco_alterego: [293.66, 369.99, 440, 587.33, 523.25, 440, 369.99, 329.63],
      draco_queen: [196, 233.08, 293.66, 369.99, 349.23, 293.66, 233.08, 220],
    };

    const notes = melodies[formId];
    let step = 0;
    const tick = () => {
      if (!this.demoRunning) return;
      const f = notes[step % notes.length];
      this.playGentlePluck(formId, [f, f * 0.5]);
      this.demoEnergy = 0.78 + (step % 2 === 0 ? 0.2 : 0);
      step += 1;
    };
    tick();
    this.demoTimer = window.setInterval(tick, 540);
  }

  public stopSynthDemo() {
    this.demoRunning = false;
    if (this.demoTimer !== null) {
      window.clearInterval(this.demoTimer);
      this.demoTimer = null;
    }
    this.demoEnergy = 0;
  }

  public isDemoPlaying(): boolean {
    return this.demoRunning;
  }

  public getSpectrum(): MusicSpectrumData {
    if (this.demoRunning) {
      this.demoEnergy *= 0.94;
      const t = performance.now() * 0.005;
      const e = Math.min(1, Math.max(0.18, this.demoEnergy));
      for (let i = 0; i < this.freqBins.length; i++) {
        this.freqBins[i] = Math.floor(
          Math.max(10, Math.min(255, (Math.sin(t + i * 0.35) * 0.4 + 0.6) * e * 220)),
        );
      }
      return {
        bass: e * 0.9,
        mid: e * 0.75,
        treble: e * 0.6,
        energy: e,
        bins: this.freqBins,
      };
    }

    if (!this.analyser || !this.isMusicPlaying()) {
      return { bass: 0, mid: 0, treble: 0, energy: 0, bins: this.freqBins };
    }

    this.analyser.getByteFrequencyData(this.freqBins);
    let bassSum = 0;
    let midSum = 0;
    let trebleSum = 0;
    const len = this.freqBins.length;
    const bassEnd = Math.max(4, Math.floor(len * 0.2));
    const midEnd = Math.max(bassEnd + 4, Math.floor(len * 0.6));

    for (let i = 0; i < len; i++) {
      const v = this.freqBins[i] / 255;
      if (i < bassEnd) bassSum += v;
      else if (i < midEnd) midSum += v;
      else trebleSum += v;
    }

    const bass = bassSum / bassEnd;
    const mid = midSum / (midEnd - bassEnd);
    const treble = trebleSum / Math.max(1, len - midEnd);
    const energy = bass * 0.45 + mid * 0.35 + treble * 0.2;

    return { bass, mid, treble, energy, bins: this.freqBins };
  }
}

export const audioEngine = new SelenaAudioEngine();
