import { doorSound } from './door';

/** Alle Klänge entstehen im Code; es gibt keine Tondateien. */
type Name = 'pick' | 'chop' | 'mine' | 'fall' | 'crumble' | 'place' | 'no' | 'craft' | 'eat' | 'open' | 'close' | 'lid' | 'find' | 'goal' | 'click' | 'splash' | 'swim' | 'dig' | 'piano' | 'cast' | 'bite' | 'reel' | 'snap' | 'dress' | 'bubble' | 'bell' | 'saw';
export interface Amb { night: number; rain: number; sea: number; high: number; forest: boolean; fire: boolean }

/** Verzögerung, bis das Werkzeug nach Beginn des Schwungs auftrifft. */
const HIT = 0.1;

export class Sound {
  private c: AudioContext | null = null;
  private out!: GainNode; private mus!: GainNode; private noise!: AudioBuffer;
  private doors: Record<'open' | 'close', AudioBuffer[]> = { open: [], close: [] };
  private beds: Record<string, GainNode> = {};
  private birdT = 2; private cricketT = 1; private noteT = 6; private crackT = 0; private vol = 0.7; private mvol = 0.5; private chord = 0;

  /** Browser erlauben Ton erst nach einem Klick. */
  start() {
    if (this.c) { if (this.c.state === 'suspended') void this.c.resume(); return; }
    const c = (this.c = new AudioContext()), comp = c.createDynamicsCompressor(); comp.connect(c.destination);
    this.out = c.createGain(); this.out.connect(comp);
    const n = c.sampleRate * 3; this.noise = c.createBuffer(1, n, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    for (const k of ['open', 'close'] as const) this.doors[k] = [0, 1, 2].map(() => { const d = doorSound(k, c.sampleRate), b = c.createBuffer(1, d.length, c.sampleRate); b.copyToChannel(d, 0); return b; });
    // Musik bekommt einen weichen Hall aus Echos.
    this.mus = c.createGain(); const del = c.createDelay(1), fb = c.createGain(), lp = c.createBiquadFilter(); del.delayTime.value = 0.43; fb.gain.value = 0.42; lp.frequency.value = 1500; this.mus.connect(comp); this.mus.connect(del); del.connect(lp); lp.connect(fb); fb.connect(del); fb.connect(comp);
    const bed = (k: string, type: BiquadFilterType, f: number, q: number) => { const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0; s.connect(fl).connect(g).connect(this.out); s.start(0, Math.random() * 2); this.beds[k] = g; };
    bed('wind', 'lowpass', 340, 0.4); bed('sea', 'lowpass', 620, 0.3); bed('rain', 'highpass', 1500, 0.2); bed('fire', 'bandpass', 420, 0.6);
    this.volume(this.vol, this.mvol);
  }
  volume(v: number, m: number) { this.vol = v; this.mvol = m; if (this.c) { this.out.gain.value = v; this.mus.gain.value = v * m; } }

  private hiss(dur: number, freq: number, gain: number, type: BiquadFilterType = 'bandpass', q = 1, at = 0, to = freq, attack = 0.006) {
    const c = this.c!, t = c.currentTime + at, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); s.connect(f).connect(g).connect(this.out); s.start(t, Math.random() * 2.5, dur + 0.05);
  }
  private tone(freq: number, dur: number, gain: number, type: OscillatorType = 'sine', at = 0, to = freq, dest: AudioNode = this.out, attack = 0.006) {
    const c = this.c!, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0006, t + dur); o.connect(g).connect(dest); o.start(t); o.stop(t + dur + 0.05);
  }
  /** Eigentöne eines angeschlagenen Körpers: [Frequenz, Lautstärke, Ausklang in Sekunden]. */
  private modes(list: number[][], pitch: number, gain: number, at: number) {
    for (const [f, g, d] of list) { const q = f * pitch * (0.985 + Math.random() * 0.03); this.tone(q, d, g * gain, 'sine', at, q, this.out, 0.001); }
  }
  /** Metall auf Stein: heller, kurzer Klang der Spitze, trockener Schlag im Fels, danach rieselnde Splitter. */
  private stoneHit(at: number) {
    const p = 0.95 + Math.random() * 0.1, g = 0.85 + Math.random() * 0.25;
    this.hiss(0.012, 6500, 0.55 * g, 'highpass', 0.7, at, 6500, 0.0008);
    this.modes([[1830, 0.13, 0.2], [2890, 0.15, 0.26], [4270, 0.1, 0.18], [5910, 0.06, 0.12], [7840, 0.03, 0.08]], p, g, at);
    this.hiss(0.045, 1250 * p, 0.75 * g, 'bandpass', 0.9, at, 900, 0.001);
    this.modes([[240, 0.28, 0.06], [515, 0.2, 0.045]], p, g, at);
    for (let i = 0; i < 3; i++) this.hiss(0.018, 2600 + Math.random() * 2600, 0.09 * Math.random(), 'bandpass', 3, at + 0.06 + Math.random() * 0.16, 2600, 0.001);
  }
  /** Schlag auf massives Holz: dumpfes, hohles Klopfen ohne Nachklingen. */
  private woodHit(at: number) {
    const p = 0.93 + Math.random() * 0.14, g = 0.85 + Math.random() * 0.25;
    this.hiss(0.014, 2400, 0.5 * g, 'bandpass', 0.6, at, 1500, 0.0008);
    this.modes([[172, 0.42, 0.15], [318, 0.4, 0.12], [545, 0.27, 0.085], [890, 0.15, 0.055], [1420, 0.07, 0.035]], p, g, at);
    this.hiss(0.05, 480 * p, 0.5 * g, 'lowpass', 0.8, at, 260, 0.001);
  }
  /** Knarren: Holz haftet und rutscht, also viele kleine, unregelmäßige Rucke statt eines Dauertons. */
  private creak(at: number, dur: number, gain: number) {
    const p = 0.9 + Math.random() * 0.2;
    for (let t = 0; t < dur;) { const k = t / dur, g = Math.sin(Math.PI * Math.min(1, k * 0.9 + 0.1)) * (0.6 + Math.random() * 0.4) * gain; this.modes([[410, 0.05, 0.03], [760, 0.045, 0.022], [1180, 0.025, 0.015]], p * (1 + k * 0.12), g, at + t); t += (0.024 - 0.009 * Math.sin(Math.PI * k)) * (0.75 + Math.random() * 0.5); }
  }
  /** Schweres Holz schlägt satt an. */
  private thud(at: number, gain: number) {
    const p = 0.95 + Math.random() * 0.1;
    this.hiss(0.09, 420 * p, 0.6 * gain, 'lowpass', 0.7, at, 160, 0.002);
    this.modes([[88, 0.42, 0.17], [147, 0.3, 0.12], [262, 0.16, 0.07], [430, 0.07, 0.04]], p, gain, at);
  }
  /** Eine von drei Fassungen, jedes Mal minimal anders gestimmt. */
  private door(k: 'open' | 'close') { const s = this.c!.createBufferSource(); s.buffer = this.doors[k][Math.floor(Math.random() * 3)]; s.playbackRate.value = 0.96 + Math.random() * 0.08; s.connect(this.out); s.start(); }
  play(n: Name) {
    if (!this.c) return; const v = 0.92 + Math.random() * 0.16;
    switch (n) {
      case 'pick': this.hiss(0.09, 2600 * v, 0.28); this.tone(520 * v, 0.09, 0.07, 'triangle', 0.02, 760 * v); break;
      case 'chop': this.woodHit(HIT); break;
      case 'mine': this.stoneHit(HIT); break;
      case 'fall': this.hiss(0.9, 1800, 0.25, 'bandpass', 0.7, 0.1, 500); this.hiss(0.35, 260, 0.9, 'lowpass', 1, 1.15); this.tone(80, 0.35, 0.4, 'sine', 1.15, 40); break;
      case 'crumble': for (let i = 0; i < 4; i++) this.hiss(0.12, 700 - i * 90, 0.38, 'lowpass', 1, i * 0.06); break;
      case 'place': this.hiss(0.08, 650, 0.5, 'lowpass'); this.tone(230 * v, 0.1, 0.26, 'triangle', 0, 150); this.tone(345 * v, 0.08, 0.1, 'triangle', 0.05); break;
      case 'no': this.tone(170, 0.12, 0.12, 'triangle', 0, 140); break;
      case 'craft': this.play('place'); this.tone(587, 0.18, 0.09, 'triangle', 0.1); this.tone(880, 0.25, 0.08, 'triangle', 0.19); break;
      case 'eat': for (let i = 0; i < 3; i++) this.hiss(0.07, 1300 * v, 0.24, 'bandpass', 1.5, i * 0.13); break;
      case 'dress': this.hiss(0.2, 1500 * v, 0.2, 'bandpass', 0.7, 0, 700); this.hiss(0.16, 1000 * v, 0.17, 'bandpass', 0.8, 0.17, 500); break;
      case 'open': case 'close': this.door(n); break;
      case 'lid': this.creak(0, 0.2, 0.7); this.thud(0.22, 0.4); break;
      case 'find': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.7, 0.1, 'triangle', i * 0.12)); break;
      case 'goal': [587, 740, 880].forEach((f, i) => this.tone(f, 0.55, 0.09, 'triangle', i * 0.1)); break;
      case 'click': this.tone(640, 0.04, 0.05, 'triangle'); break;
      case 'splash': this.hiss(0.5, 1500, 0.55, 'lowpass', 0.6, 0, 350); break;
      case 'cast': this.hiss(0.32, 900, 0.22, 'bandpass', 1.2, 0, 2600, 0.09); this.hiss(0.12, 1100, 0.3, 'lowpass', 0.8, 0.42, 400); this.tone(420, 0.1, 0.12, 'sine', 0.42, 180); break;
      case 'bite': this.tone(300, 0.13, 0.32, 'sine', 0, 110); this.hiss(0.2, 1300, 0.34, 'lowpass', 0.7, 0.02, 420); this.tone(260, 0.12, 0.22, 'sine', 0.2, 100); break;
      case 'reel': this.hiss(0.012, 3600 * v, 0.12, 'bandpass', 2.5, 0, 3600, 0.0008); this.tone(1500 * v, 0.02, 0.025, 'triangle'); break;
      case 'snap': this.hiss(0.05, 3000, 0.4, 'highpass', 0.8); this.tone(900, 0.16, 0.14, 'triangle', 0, 240); break;
      case 'dig': for (let i = 0; i < 4; i++) this.hiss(0.16, 900 * v, 0.4, 'bandpass', 0.8, i * 0.24, 420); break;
      case 'piano': {
        const tune = [[523, 0], [659, 0.3], [784, 0.6], [1047, 0.9], [988, 1.35], [784, 1.65], [880, 1.95], [659, 2.4], [698, 2.7], [587, 3.0], [659, 3.3], [523, 3.75], [262, 0], [330, 0.9], [349, 1.95], [392, 3.0], [262, 3.75]];
        for (const [f, t] of tune) { this.tone(f, 1.5, 0.11, 'triangle', t, f, this.out, 0.003); this.tone(f * 2, 0.8, 0.035, 'sine', t, f * 2, this.out, 0.002); } break;
      }
      case 'bubble': for (let i = 0; i < 4; i++) { const f = 320 + Math.random() * 420; this.tone(f, 0.07, 0.06, 'sine', i * 0.07 + Math.random() * 0.04, f * 1.7); } break;
      case 'bell': this.modes([[612, 0.26, 2.6], [1224, 0.13, 1.9], [1469, 0.1, 1.5], [1836, 0.07, 1.1], [2510, 0.05, 0.7], [306, 0.12, 2.2]], 1, 0.9, 0); this.hiss(0.015, 4200, 0.2, 'highpass', 0.7, 0, 4200, 0.0008); break;
      case 'saw': this.hiss(0.9, 1900 * v, 0.055, 'bandpass', 2.2, 0, 2500, 0.2); this.tone(118 * v, 0.9, 0.03, 'sawtooth', 0, 104, this.out, 0.15); break;
      case 'swim': this.hiss(0.35, 700, 0.16, 'lowpass', 0.6, 0, 300); break;
    }
  }
  step(s: 'grass' | 'sand' | 'wood' | 'stone' | 'snow') {
    if (!this.c) return; const v = 0.85 + Math.random() * 0.3;
    if (s === 'wood') { this.tone(125 * v, 0.07, 0.18, 'triangle', 0, 80); this.hiss(0.05, 600 * v, 0.14, 'lowpass'); }
    else if (s === 'stone') this.hiss(0.05, 1500 * v, 0.15, 'bandpass', 1.4);
    else if (s === 'snow') this.hiss(0.14, 2100 * v, 0.12, 'bandpass', 0.8, 0, 1100);
    else this.hiss(0.1, (s === 'sand' ? 800 : 1500) * v, 0.12, 'bandpass', 0.7);
  }
  ambience(dt: number, a: Amb) {
    if (!this.c || !this.beds.wind) return; const t = this.c.currentTime, set = (k: string, v: number) => this.beds[k].gain.setTargetAtTime(v, t, 0.6);
    set('wind', 0.045 + a.high * 0.13 + Math.sin(t * 0.23) * 0.018); set('sea', a.sea * (0.1 + Math.sin(t * 0.55) * 0.055)); set('rain', a.rain * 0.075); set('fire', a.fire ? 0.05 : 0);
    if (a.fire && (this.crackT -= dt) < 0) { this.crackT = 0.08 + Math.random() * 0.5; this.hiss(0.025, 2500 + Math.random() * 2500, 0.12, 'bandpass', 3); }
    if (a.forest && a.night < 0.4 && a.rain < 0.4 && (this.birdT -= dt) < 0) { this.birdT = 1.5 + Math.random() * 6; const f = 2100 + Math.random() * 1700, n = 2 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) this.tone(f * (1 + Math.random() * 0.15), 0.09, 0.022, 'sine', i * 0.13, f * (0.8 + Math.random() * 0.5)); }
    if (a.night > 0.6 && a.rain < 0.4 && a.high < 0.6 && (this.cricketT -= dt) < 0) { this.cricketT = 0.7 + Math.random() * 0.9; for (let i = 0; i < 3; i++) this.tone(4100, 0.04, 0.011, 'sine', i * 0.06); }
    if ((this.noteT -= dt) < 0) {
      // Ruhige, zufällige Fünftonmelodie über wechselnden Grundtönen.
      const roots = [220, 174.6, 196, 146.8], sc = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2]; const quiet = Math.random() < 0.12; this.noteT = quiet ? 14 : 1 + Math.random() * 2.4; if (Math.random() < 0.2) { this.chord = (this.chord + 1) % 4; for (const k of [0.5, 0.75]) this.tone(roots[this.chord] * k, 7, 0.05, 'sine', 0, roots[this.chord] * k, this.mus, 2); }
      const f = roots[this.chord] * sc[Math.floor(Math.random() * 6)] * (Math.random() < 0.4 ? 2 : 1); this.tone(f, 3.2, 0.065, 'sine', 0, f, this.mus, 0.02); this.tone(f * 2, 1.4, 0.018, 'triangle', 0, f * 2, this.mus, 0.01);
    }
  }
}
