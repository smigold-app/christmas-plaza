/* 100% synthesized sound: winter ambience, carol bells, footsteps, snowballs.
   No external audio files, no licensing concerns. */

const NOTE_OFFSETS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

function midiOf(note) {
  const match = /^([A-G])(#|b)?(-?\d)$/.exec(note);
  if (!match) return null;
  let semitone = NOTE_OFFSETS[match[1]];
  if (match[2] === '#') semitone += 1;
  if (match[2] === 'b') semitone -= 1;
  const octave = parseInt(match[3], 10);
  return 12 * (octave + 1) + semitone;
}

function freqOf(note) {
  const midi = midiOf(note);
  return midi == null ? 440 : 440 * Math.pow(2, (midi - 69) / 12);
}

/* Short, recognizable carol melodies. [note|'-', beats] */
const SONGS = {
  jingle: {
    name: '징글벨',
    bpm: 112,
    bass: ['C3', 'C3', 'F3', 'G3'],
    melody: [
      ['E4', 1], ['E4', 1], ['E4', 2],
      ['E4', 1], ['E4', 1], ['E4', 2],
      ['E4', 1], ['G4', 1], ['C4', 1], ['D4', 1], ['E4', 3], ['-', 1],
      ['F4', 1], ['F4', 1], ['F4', 2],
      ['F4', 1], ['E4', 1], ['E4', 1], ['E4', 0.5], ['E4', 0.5], ['E4', 2],
      ['E4', 1], ['D4', 1], ['D4', 1], ['E4', 1], ['D4', 2], ['G4', 2],
      ['E4', 1], ['E4', 1], ['E4', 2],
      ['E4', 1], ['E4', 1], ['E4', 2],
      ['E4', 1], ['G4', 1], ['C4', 1], ['D4', 1], ['E4', 3], ['-', 1],
      ['F4', 1], ['F4', 1], ['F4', 2],
      ['F4', 1], ['E4', 1], ['E4', 1], ['E4', 0.5], ['E4', 0.5], ['E4', 2],
      ['G4', 1], ['G4', 1], ['F4', 1], ['D4', 1], ['C4', 4], ['-', 2],
    ],
  },
  silent: {
    name: '고요한 밤',
    bpm: 74,
    bass: ['C3', 'C3', 'F3', 'C3', 'G3', 'C3', 'F3', 'C3'],
    melody: [
      ['G4', 2], ['A4', 1], ['G4', 1], ['E4', 4],
      ['G4', 2], ['A4', 1], ['G4', 1], ['E4', 4],
      ['D5', 2], ['D5', 1], ['B4', 3], ['C5', 2], ['C5', 1], ['G4', 4],
      ['A4', 2], ['A4', 1], ['C5', 3], ['B4', 2], ['A4', 1], ['G4', 4],
      ['A4', 2], ['A4', 1], ['C5', 3], ['B4', 2], ['A4', 1], ['G4', 4],
      ['D5', 2], ['D5', 1], ['F5', 3], ['D5', 2], ['B4', 1], ['C5', 4],
      ['E5', 2], ['C5', 1], ['G4', 3], ['G4', 2], ['F4', 1], ['D4', 4],
      ['C5', 2], ['C5', 1], ['G4', 3], ['E4', 2], ['G4', 1], ['C4', 4], ['-', 2],
    ],
  },
  otree: {
    name: '아름다운 크리스마스 트리',
    bpm: 96,
    bass: ['G3', 'C3', 'G3', 'D3', 'G3', 'C3', 'D3', 'G3'],
    melody: [
      ['G4', 1], ['C5', 1], ['C5', 1], ['C5', 1], ['D5', 1], ['C5', 1], ['B4', 1], ['A4', 1],
      ['A4', 1], ['D5', 1], ['D5', 1], ['D5', 1], ['E5', 1], ['D5', 1], ['C5', 1], ['B4', 1],
      ['G4', 1], ['C5', 1], ['C5', 1], ['C5', 1], ['D5', 1], ['C5', 1], ['B4', 1], ['A4', 1],
      ['A4', 1], ['D5', 1], ['D5', 1], ['D5', 1], ['E5', 1], ['D5', 1], ['C5', 1], ['B4', 1],
      ['G4', 1], ['C5', 1], ['C5', 1], ['C5', 1], ['D5', 1], ['C5', 1], ['B4', 1], ['A4', 1],
      ['G4', 1], ['C5', 1], ['C5', 1], ['C5', 1], ['B4', 1], ['A4', 1], ['B4', 1], ['C5', 1],
      ['E5', 1], ['D5', 1], ['C5', 1], ['B4', 1], ['A4', 1], ['G4', 1], ['A4', 1], ['B4', 1],
      ['C5', 2], ['G4', 2], ['C5', 4], ['-', 2],
    ],
  },
  wewish: {
    name: '우리 함께 메리 크리스마스',
    bpm: 104,
    bass: ['C3', 'C3', 'F3', 'C3', 'G3', 'C3', 'F3', 'G3'],
    melody: [
      ['D4', 1], ['G4', 1], ['G4', 1], ['A4', 1], ['G4', 2], ['B4', 1], ['C5', 2], ['-', 1],
      ['D5', 1], ['D5', 1], ['D5', 1], ['E5', 1], ['D5', 1], ['B4', 1], ['G4', 1], ['A4', 1],
      ['G4', 1], ['G4', 1], ['A4', 1], ['G4', 1], ['B4', 1], ['A4', 1], ['G4', 2],
      ['D5', 1], ['D5', 1], ['D5', 1], ['E5', 1], ['D5', 1], ['B4', 1], ['C5', 2], ['-', 1],
      ['G4', 1], ['G4', 1], ['A4', 1], ['G4', 1], ['B4', 1], ['A4', 1], ['G4', 2],
      ['C5', 1], ['C5', 1], ['C5', 1], ['B4', 1], ['A4', 1], ['G4', 1], ['A4', 1], ['B4', 1],
      ['G4', 1], ['G4', 1], ['A4', 1], ['G4', 1], ['B4', 1], ['A4', 1], ['G4', 2],
      ['C5', 2], ['B4', 2], ['C5', 4], ['-', 2],
    ],
  },
};

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.volumes = { master: 0.7, ambient: 0.6, music: 0.55, sfx: 0.65 };
    this.playing = null;
    this.muted = false;
    this._timer = null;
    this._step = 0;
    this._nextNoteTime = 0;
    this._song = null;
    this._noiseBuffer = null;
    this._lastStep = 0;
    this._stepTimer = 0;
  }

  async init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        try {
          await this.ctx.resume();
        } catch (err) {}
      }
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    this.ctx = new Ctx();
    this._buildGraph();
    this._buildNoise();
    this._startAmbience();
    this.ready = true;
  }

  _buildGraph() {
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : this.volumes.master;
    this.master.connect(ctx.destination);

    this.ambientBus = ctx.createGain();
    this.ambientBus.gain.value = this.volumes.ambient;
    this.ambientBus.connect(this.master);

    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = this.volumes.music;
    this.musicBus.connect(this.master);

    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = this.volumes.sfx;
    this.sfxBus.connect(this.master);

    // generated reverb
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this._impulse(2.6, 2.6);
    this.reverbGain = ctx.createGain();
    this.reverbGain.gain.value = 0.5;
    this.reverb.connect(this.reverbGain);
    this.reverbGain.connect(this.master);

    this.musicSend = ctx.createGain();
    this.musicSend.gain.value = 0.45;
    this.musicSend.connect(this.reverb);
  }

  _impulse(seconds, decay) {
    const ctx = this.ctx;
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * seconds);
    const buffer = ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
      }
    }
    return buffer;
  }

  _buildNoise() {
    const ctx = this.ctx;
    const length = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    this._noiseBuffer = buffer;
  }

  _startAmbience() {
    const ctx = this.ctx;

    // winter wind: filtered noise with slow gusting
    const wind = ctx.createBufferSource();
    wind.buffer = this._noiseBuffer;
    wind.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 420;
    windFilter.Q.value = 0.7;
    const windGain = ctx.createGain();
    windGain.gain.value = 0.16;

    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.08;
    lfo.connect(lfoGain);
    lfoGain.connect(windGain.gain);

    const lfo2 = ctx.createOscillator();
    lfo2.frequency.value = 0.045;
    const lfo2Gain = ctx.createGain();
    lfo2Gain.gain.value = 220;
    lfo2.connect(lfo2Gain);
    lfo2Gain.connect(windFilter.frequency);

    wind.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(this.ambientBus);
    wind.start();
    lfo.start();
    lfo2.start();

    // soft snow hiss
    const hiss = ctx.createBufferSource();
    hiss.buffer = this._noiseBuffer;
    hiss.loop = true;
    const hissFilter = ctx.createBiquadFilter();
    hissFilter.type = 'highpass';
    hissFilter.frequency.value = 5200;
    const hissGain = ctx.createGain();
    hissGain.gain.value = 0.028;
    hiss.connect(hissFilter);
    hissFilter.connect(hissGain);
    hissGain.connect(this.ambientBus);
    hiss.start();

    // distant bell every ~40s for atmosphere
    const chime = () => {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime + 0.05;
      this._bell(t, freqOf('C5'), 3.2, 0.05, this.ambientBus);
      this._bell(t + 0.42, freqOf('G4'), 3.6, 0.04, this.ambientBus);
    };
    this._chimeTimer = setInterval(chime, 38000);
  }

  setVolume(bus, value) {
    this.volumes[bus] = value;
    if (!this.ctx) return;
    const target =
      bus === 'master'
        ? this.master
        : bus === 'ambient'
        ? this.ambientBus
        : bus === 'music'
        ? this.musicBus
        : this.sfxBus;
    if (!target) return;
    target.gain.setTargetAtTime(this.muted && bus === 'master' ? 0 : value, this.ctx.currentTime, 0.05);
  }

  setMuted(muted) {
    this.muted = muted;
    if (!this.ctx) return;
    this.master.gain.setTargetAtTime(muted ? 0 : this.volumes.master, this.ctx.currentTime, 0.08);
  }

  /* ---------------- carols ---------------- */
  playCarol(id) {
    if (!this.ctx) return;
    const song = SONGS[id];
    if (!song) return;
    this.stopCarol(true);
    this._song = song;
    this._step = 0;
    this._nextNoteTime = this.ctx.currentTime + 0.12;
    this.playing = id;
    this._timer = setInterval(() => this._schedule(), 30);
    this._schedule();
  }

  stopCarol(immediate) {
    if (this._timer) {
      clearInterval(this._timer);
      this._timer = null;
    }
    this.playing = null;
    this._song = null;
  }

  _schedule() {
    if (!this.ctx || !this._song) return;
    const ctx = this.ctx;
    const beat = 60 / this._song.bpm;
    let guard = 0;
    while (this._nextNoteTime < ctx.currentTime + 0.25 && guard++ < 32) {
      const melody = this._song.melody;
      const index = this._step % melody.length;
      const [note, beats] = melody[index];
      const duration = beats * beat;
      if (note !== '-') {
        this._bell(this._nextNoteTime, freqOf(note), Math.max(0.35, duration * 1.6), 0.1, this.musicBus);
      }
      if (this._step % 4 === 0) {
        const bass = this._song.bass[Math.floor(this._step / 4) % this._song.bass.length];
        this._pad(this._nextNoteTime, freqOf(bass) / 2, beat * 3.4);
      }
      this._nextNoteTime += duration;
      this._step++;
      if (this._step % melody.length === 0) this._nextNoteTime += beat * 2;
    }
  }

  _bell(time, freq, duration, gainValue, bus) {
    const ctx = this.ctx;
    const out = bus || this.musicBus;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.exponentialRampToValueAtTime(gainValue, time + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    env.connect(out);
    if (bus !== this.ambientBus) env.connect(this.musicSend);

    const partials = [
      { ratio: 1, gain: 1, type: 'sine' },
      { ratio: 2.01, gain: 0.32, type: 'sine' },
      { ratio: 2.98, gain: 0.13, type: 'triangle' },
    ];
    for (const p of partials) {
      const osc = ctx.createOscillator();
      osc.type = p.type;
      osc.frequency.value = freq * p.ratio;
      const g = ctx.createGain();
      g.gain.value = p.gain;
      osc.connect(g);
      g.connect(env);
      osc.start(time);
      osc.stop(time + duration + 0.1);
    }
  }

  _pad(time, freq, duration) {
    const ctx = this.ctx;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.exponentialRampToValueAtTime(0.05, time + 0.35);
    env.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    env.connect(this.musicBus);
    env.connect(this.musicSend);
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    osc.connect(env);
    osc.start(time);
    osc.stop(time + duration + 0.05);
  }

  /* ---------------- effects ---------------- */
  _noiseBurst({ duration = 0.15, freq = 1200, q = 0.8, type = 'bandpass', gain = 0.2, sweepTo = null }) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this._noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, now);
    if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, now + duration);
    filter.Q.value = q;
    const env = ctx.createGain();
    env.gain.setValueAtTime(gain, now);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter);
    filter.connect(env);
    env.connect(this.sfxBus);
    src.start(now, Math.random() * 1.5, duration + 0.05);
  }

  footstep() {
    if (!this.ctx) return;
    this._noiseBurst({
      duration: 0.11,
      freq: 900 + Math.random() * 700,
      q: 1.1,
      gain: 0.09,
    });
    this._noiseBurst({ duration: 0.06, freq: 2600, type: 'highpass', gain: 0.03 });
  }

  bell() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + 0.02;
    this._bell(t, freqOf('E5'), 1.1, 0.14, this.sfxBus);
    this._bell(t + 0.16, freqOf('A5'), 1.4, 0.1, this.sfxBus);
  }

  throwSnowball() {
    if (!this.ctx) return;
    this._noiseBurst({ duration: 0.28, freq: 500, sweepTo: 2200, q: 0.9, gain: 0.12 });
  }

  snowHit() {
    if (!this.ctx) return;
    this._noiseBurst({ duration: 0.16, freq: 320, type: 'lowpass', gain: 0.18 });
    this._noiseBurst({ duration: 0.1, freq: 1800, gain: 0.06 });
  }

  jump() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.18);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(0.07, now + 0.02);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    osc.connect(env);
    env.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  click() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = 760;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.05, now);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
    osc.connect(env);
    env.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  /* ---------------- event sounds ---------------- */
  warning() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.linearRampToValueAtTime(880, now + 0.12);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(0.07, now + 0.02);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
    osc.connect(env);
    env.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  treeFall() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // deep boom
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 1.4);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(0.42, now + 0.06);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 1.8);
    osc.connect(env);
    env.connect(this.master);
    osc.start(now);
    osc.stop(now + 1.9);

    // rumble + crack
    this._noiseBurst({ duration: 1.1, freq: 260, type: 'lowpass', gain: 0.28 });
    this._noiseBurst({ duration: 0.18, freq: 2400, gain: 0.12 });
    this._bell(now + 0.1, freqOf('C4'), 2.2, 0.08, this.sfxBus);
  }

  magic() {
    if (!this.ctx) return;
    const notes = ['G4', 'B4', 'D5', 'G5', 'B5', 'D6'];
    notes.forEach((n, i) => {
      const t = this.ctx.currentTime + i * 0.09;
      this._bell(t, freqOf(n), 1.8, 0.055, this.sfxBus);
    });
  }

  magicRise() {
    if (!this.ctx) return;
    const notes = ['C5', 'E5', 'G5', 'C6', 'E6', 'G6'];
    notes.forEach((n, i) => {
      const t = this.ctx.currentTime + i * 0.1;
      this._bell(t, freqOf(n), 2.0, 0.07, this.sfxBus);
    });
    this._noiseBurst({ duration: 1.2, freq: 500, sweepTo: 3200, q: 0.7, gain: 0.05 });
  }

  celebrate() {
    if (!this.ctx) return;
    const notes = ['C5', 'E5', 'G5', 'C6'];
    notes.forEach((n, i) => {
      const t = this.ctx.currentTime + i * 0.12;
      this._bell(t, freqOf(n), 1.4, 0.09, this.sfxBus);
    });
  }
}

export const CAROL_IDS = Object.keys(SONGS);
