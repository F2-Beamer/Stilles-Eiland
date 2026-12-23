/**
 * Türklang, vollständig berechnet: Kleine Stöße (Falle, ruckelnde Scharniere, Anschlag) regen die
 * Eigentöne von Türblatt und Beschlag an, danach folgt ein kurzer Raumhall.
 */
type Mode = [freq: number, decay: number, gain: number];
const PANEL: Mode[] = [[96, 0.1, 0.45], [151, 0.09, 0.65], [238, 0.075, 0.8], [367, 0.055, 0.75], [540, 0.042, 0.6], [810, 0.03, 0.42], [1240, 0.018, 0.26], [1900, 0.011, 0.14]];
const HINGE: Mode[] = [[285, 0.02, 0.5], [430, 0.022, 0.9], [655, 0.018, 1], [940, 0.014, 0.75], [1380, 0.012, 0.6], [2050, 0.009, 0.34], [2900, 0.006, 0.16]];
const LATCH: Mode[] = [[620, 0.016, 0.7], [1130, 0.02, 0.8], [1890, 0.022, 0.55], [2740, 0.016, 0.32], [4100, 0.01, 0.12]];

/** Schickt die Stöße durch schwingende Resonatoren und mischt das Ergebnis dazu. */
function ring(out: Float32Array, hits: Float32Array, modes: Mode[], pitch: number, rate: number, gain: number) {
  for (const [f, d, g] of modes) {
    const w = (2 * Math.PI * f * pitch) / rate, r = Math.exp(-1 / (d * rate)), a = 2 * r * Math.cos(w), b = r * r, k = Math.sin(w) * g * gain; let y1 = 0, y2 = 0;
    for (let i = 0; i < out.length; i++) { const y = hits[i] * k + a * y1 - b * y2; y2 = y1; y1 = y; out[i] += y; }
  }
}
/** Weicher Stoß von `ms` Millisekunden mit etwas Rauschen. */
function hit(buf: Float32Array, at: number, ms: number, gain: number, rate: number, rnd: () => number) {
  const s = Math.round(at * rate), n = Math.max(2, Math.round((ms / 1000) * rate));
  for (let i = 0; i < n && s + i < buf.length; i++) buf[s + i] += (Math.sin((Math.PI * i) / n) * (0.75 + rnd() * 0.5) * gain * 24) / n;
}
/** Gefiltertes Rauschen: Luftzug und Reiben. */
function air(out: Float32Array, at: number, dur: number, cut: number, gain: number, rate: number, rnd: () => number) {
  const s = Math.round(at * rate), n = Math.round(dur * rate), k = 1 - Math.exp((-2 * Math.PI * cut) / rate); let a = 0, b = 0;
  for (let i = 0; i < n && s + i < out.length; i++) { a += k * (rnd() * 2 - 1 - a); b += k * (a - b); out[s + i] += b * gain * Math.sin((Math.PI * i) / n) ** 2; }
}
/** Haften und Rutschen: Die Stoßfolge wird schneller und wieder langsamer, einzelne Rucke fallen aus. */
function creak(buf: Float32Array, at: number, dur: number, slow: number, fast: number, gain: number, rate: number, rnd: () => number) {
  let drift = 0;
  for (let t = 0; t < dur;) {
    const k = t / dur, arc = Math.sin(Math.PI * k); drift = drift * 0.85 + (rnd() - 0.5) * 0.12;
    if (rnd() > 0.06) hit(buf, at + t, 0.9 + rnd() * 0.5, gain * Math.pow(arc, 0.7) * (0.65 + rnd() * 0.35), rate, rnd);
    t += 1 / ((slow + (fast - slow) * arc) * (1 + drift));
  }
}
function room(dry: Float32Array, rate: number, wet: number): Float32Array {
  const sum = new Float32Array(dry.length);
  for (const [ms, fb] of [[23.7, 0.62], [29.3, 0.58], [34.1, 0.55], [41.9, 0.5]]) {
    const d = Math.round((ms / 1000) * rate), line = new Float32Array(d); let lp = 0;
    for (let i = 0; i < dry.length; i++) { const v = line[i % d]; lp += 0.35 * (v - lp); line[i % d] = dry[i] + lp * fb; sum[i] += v * 0.25; }
  }
  return dry.map((v, i) => v + sum[i] * wet);
}

export function doorSound(kind: 'open' | 'close', rate: number, rnd: () => number = Math.random): Float32Array<ArrayBuffer> {
  const n = Math.round((kind === 'open' ? 1.15 : 0.95) * rate), out = new Float32Array(n), panel = new Float32Array(n), hinge = new Float32Array(n), latch = new Float32Array(n), p = 0.95 + rnd() * 0.1;
  if (kind === 'open') {
    // Klinke drücken, Falle springt zurück, Tür schwingt auf und läuft weich aus.
    hit(latch, 0.004, 1.2, 0.35, rate, rnd); hit(latch, 0.062, 0.7, 0.8, rate, rnd); hit(latch, 0.079, 0.9, 0.4, rate, rnd); hit(panel, 0.064, 4, 0.3, rate, rnd);
    creak(hinge, 0.13, 0.36 + rnd() * 0.06, 34, 78, 0.5, rate, rnd); creak(hinge, 0.56, 0.17, 26, 44, 0.24, rate, rnd);
    air(out, 0.08, 0.7, 520, 0.35, rate, rnd); hit(panel, 0.76, 7, 0.22, rate, rnd);
  } else {
    // Kurzer Schwung, satter Anschlag im Rahmen, die Falle schnappt ein, das Blatt federt leise nach.
    creak(hinge, 0, 0.11, 48, 85, 0.2, rate, rnd); air(out, 0, 0.16, 520, 0.6, rate, rnd);
    hit(panel, 0.13, 1.6, 1.3, rate, rnd); hit(panel, 0.131, 0.5, 0.55, rate, rnd); air(out, 0.125, 0.06, 1900, 1.8, rate, rnd); hit(panel, 0.187, 4, 0.3, rate, rnd);
    hit(latch, 0.156, 0.5, 1.1, rate, rnd); hit(latch, 0.178, 0.7, 0.65, rate, rnd);
  }
  ring(out, panel, PANEL, p, rate, 1); ring(out, hinge, HINGE, p, rate, 0.55); ring(out, hinge, PANEL, p * 1.3, rate, 0.06); ring(out, latch, LATCH, p, rate, 0.95);
  const wet = room(out, rate, 0.5), peak = wet.reduce((m, v) => Math.max(m, Math.abs(v)), 0), top = kind === 'open' ? 0.5 : 0.75, fade = Math.round(0.12 * rate);
  for (let i = 0; i < n; i++) wet[i] *= (top / peak) * Math.min(1, i / 24, (n - 1 - i) / fade);
  return wet as Float32Array<ArrayBuffer>;
}
