// مَجاز — motion signal simulator, feature-based intent classifier and trace renderer
// Illustrative model only: shows the decision logic; not trained on real patient data.

export const FS = 100; // samples per second

function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const sigmoid = z => 1 / (1 + Math.exp(-z));
const bell = u => (u <= 0 || u >= 1) ? 0 : 30 * u * u * (1 - u) * (1 - u) / 1.875; // min-jerk velocity, peak 1
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

export const EPISODES = {
  intent:      { dur: 1.5, name: 'حركة مقصودة' },
  intentTremor:{ dur: 1.5, name: 'حركة مقصودة مع رعشة' },
  tremor:      { dur: 1.6, name: 'رعشة' },
  ambiguous:   { dur: 1.5, name: 'حركة غير واضحة' },
  bump:        { dur: 1.2, name: 'حركة عشوائية' },
};

export class MotionSim {
  constructor(params = {}) {
    this.p = Object.assign({ tremorAmp: 0.35, tremorFreq: 5.5, gestureGain: 1, restTremor: true }, params);
    this.t = 0; this.rand = rng(7); this.ep = null; this.phase = 0; this.drift = 0; this.walk = 0;
    this.seconds = 6; this.n = this.seconds * FS;
    this.imu = new Float32Array(this.n); this.emg = new Float32Array(this.n); this.tag = new Int16Array(this.n).fill(-1);
    this.head = 0; this.count = 0; this.epId = 0; this.onEpisodeEnd = null;
  }
  trigger(type) {
    if (this.ep) return false;
    this.ep = { type, t0: this.t, dur: EPISODES[type].dur, id: ++this.epId, seed: Math.floor(this.rand() * 1e6) };
    this.ep.r = rng(this.ep.seed);
    this.ep.startIdx = this.count;
    return this.ep.id;
  }
  busy() { return !!this.ep; }
  noise(a) { return (this.rand() - 0.5) * 2 * a; }
  step() {
    const p = this.p, t = this.t, dt = 1 / FS;
    let tremA = p.restTremor ? p.tremorAmp * 0.22 : 0;
    let gest = 0, emg = 0.05 + Math.abs(this.noise(0.03)), irregular = 0, emgBurst = 0;
    const ep = this.ep;
    if (ep) {
      const u = (t - ep.t0) / ep.dur;
      const env = smoothstep(0, 0.12, u) * (1 - smoothstep(0.85, 1, u));
      if (ep.type === 'intent' || ep.type === 'intentTremor') {
        const g = bell((u - 0.12) / 0.66) * 0.95 * p.gestureGain;
        gest = g;
        emg += 0.72 * p.gestureGain * smoothstep(0.08, 0.2, u) * (1 - smoothstep(0.72, 0.86, u)) + this.noise(0.04);
        if (ep.type === 'intentTremor') tremA = Math.max(tremA, Math.max(p.tremorAmp, 0.35) * 0.75 * env);
      } else if (ep.type === 'tremor') {
        tremA = Math.max(tremA, Math.max(p.tremorAmp, 0.35) * env);
        emgBurst = 0.5 * Math.max(p.tremorAmp, 0.35) * env;
      } else if (ep.type === 'ambiguous') {
        gest = bell((u - 0.2) / 0.38) * 0.42 * p.gestureGain;
        irregular = 0.22 * env;
        emg += 0.32 * bell((u - 0.18) / 0.4) + this.noise(0.06);
        tremA = Math.max(tremA, p.tremorAmp * 0.45 * env);
      } else if (ep.type === 'bump') {
        gest = (u > 0.3 && u < 0.42) ? 0.65 * Math.sin((u - 0.3) / 0.12 * Math.PI) : 0;
        irregular = 0.12 * env;
        emg += 0.18 * bell((u - 0.28) / 0.2);
      }
      if (u >= 1) { const done = this.ep; this.ep = null; this.onEpisodeEnd?.(done); }
    }
    // tremor oscillator with slight frequency jitter and amplitude modulation
    this.phase += 2 * Math.PI * p.tremorFreq * (1 + this.noise(0.015)) * dt;
    const am = 0.8 + 0.2 * Math.sin(t * 1.3);
    const trem = tremA * am * Math.sin(this.phase);
    if (emgBurst) emg += emgBurst * Math.pow(Math.max(0, Math.sin(this.phase)), 2) + this.noise(0.03);
    else if (tremA > 0.05) emg += tremA * 0.25 * Math.pow(Math.max(0, Math.sin(this.phase)), 2);
    this.walk = this.walk * 0.93 + this.noise(1) * irregular;
    this.drift = this.drift * 0.998 + this.noise(0.002);
    const imu = gest + trem + this.walk + this.drift + this.noise(0.018);

    this.imu[this.head] = imu; this.emg[this.head] = clamp(emg, 0, 1.2);
    this.tag[this.head] = ep ? ep.id : -1;
    this.head = (this.head + 1) % this.n; this.count++; this.t += dt;
  }
  advance(seconds) { const k = Math.round(seconds * FS); for (let i = 0; i < k; i++) this.step(); }
  // last k samples, oldest first
  window(k) {
    k = Math.min(k, this.n, this.count);
    const a = new Float32Array(k), b = new Float32Array(k);
    for (let i = 0; i < k; i++) { const j = (this.head - k + i + this.n) % this.n; a[i] = this.imu[j]; b[i] = this.emg[j]; }
    return { imu: a, emg: b };
  }
}

// ---------- features + classifier ----------
function movingAvg(x, w) {
  const y = new Float32Array(x.length); let s = 0;
  for (let i = 0; i < x.length; i++) { s += x[i]; if (i >= w) s -= x[i - w]; y[i] = s / Math.min(i + 1, w); }
  // centre the window
  const h = Math.floor(w / 2), z = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) z[i] = y[Math.min(x.length - 1, i + h)];
  return z;
}
function autocorrPeak(x, lagMin, lagMax) {
  const n = x.length; let m = 0; for (const v of x) m += v; m /= n;
  let d = 0; for (const v of x) d += (v - m) * (v - m);
  if (d < 1e-6) return { r: 0, lag: 0 };
  let best = 0, lag = 0;
  for (let L = lagMin; L <= lagMax; L++) {
    let s = 0; for (let i = 0; i + L < n; i++) s += (x[i] - m) * (x[i + L] - m);
    const r = s / d * (n / (n - L));
    if (r > best) { best = r; lag = L; }
  }
  return { r: clamp(best), lag };
}
function rms(x) { let s = 0; for (const v of x) s += v * v; return Math.sqrt(s / x.length); }

export function features(win, calib = null) {
  const { imu, emg } = win;
  const slow = movingAvg(imu, 22);
  const fast = new Float32Array(imu.length); for (let i = 0; i < imu.length; i++) fast[i] = imu[i] - slow[i];
  let mn = Infinity, mx = -Infinity; for (const v of slow) { if (v < mn) mn = v; if (v > mx) mx = v; }
  const gesture = clamp((mx - mn) / 0.85);
  const ac = autocorrPeak(fast, Math.round(FS / 13), Math.round(FS / 3));
  const tremPow = clamp(rms(fast) / 0.16);
  const rhythm = ac.r * tremPow;
  const tremorHz = ac.lag ? FS / ac.lag : 0;
  // longest sustained EMG run above threshold
  const th = calib ? calib.emgTh : 0.34;
  let run = 0, best = 0; for (const v of movingAvg(emg, 6)) { run = v > th ? run + 1 : 0; if (run > best) best = run; }
  const sustain = clamp(best / (0.55 * FS));
  const emgRhythm = autocorrPeak(movingAvg(emg, 3), Math.round(FS / 13), Math.round(FS / 3)).r * clamp(rms(emg) / 0.2);
  return { gesture, rhythm, sustain, emgRhythm, tremorHz };
}

export function classify(f, calib = null) {
  const k = calib ? 1.35 : 1;               // personal calibration sharpens the separation
  const z = k * (-3.1 + 4.3 * f.gesture + 3.1 * f.sustain - 2.4 * f.rhythm - 1.1 * f.emgRhythm) + (calib ? calib.bias : 0);
  return clamp(sigmoid(z), 0.01, 0.99);
}

export function decide(conf, { sensitive = false, calib = null } = {}) {
  const low = calib ? calib.low : 0.45;
  const high = sensitive ? Math.max(0.92, calib ? calib.high : 0.85) : (calib ? calib.high : 0.85);
  if (conf >= high) return { kind: 'accept', label: 'تم التنفيذ', low, high };
  if (conf >= low) return { kind: 'confirm', label: 'يحتاج تأكيدًا', low, high };
  return { kind: 'reject', label: 'لم يُنفَّذ', low, high };
}

// ---------- trace renderer (newest sample on the left, time flows right) ----------
export class TraceView {
  constructor(canvas, opts = {}) {
    this.c = canvas; this.g = canvas.getContext('2d');
    this.o = Object.assign({ seconds: 5, theme: 'dark', channels: ['imu', 'emg'] }, opts);
    this.marks = []; // {endCount, startCount, kind}
    this.resize(); new ResizeObserver(() => this.resize()).observe(canvas);
  }
  resize() {
    const r = this.c.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2);
    this.w = Math.max(10, r.width); this.h = Math.max(10, r.height);
    this.c.width = this.w * d; this.c.height = this.h * d; this.g.setTransform(d, 0, 0, d, 0, 0);
  }
  mark(startCount, endCount, kind) { this.marks.push({ startCount, endCount, kind }); if (this.marks.length > 20) this.marks.shift(); }
  draw(sim) {
    const g = this.g, w = this.w, h = this.h, o = this.o, dark = o.theme === 'dark';
    const k = Math.min(sim.count, o.seconds * FS), px = w / (o.seconds * FS);
    g.clearRect(0, 0, w, h);
    const COL = { accept: '25,192,143', confirm: '242,177,36', reject: '240,80,110' };
    // decision bands
    this.marks.forEach(m => {
      const x0 = (sim.count - m.endCount) * px, x1 = (sim.count - m.startCount) * px;
      if (x0 > w) return;
      g.fillStyle = `rgba(${COL[m.kind]},${dark ? 0.16 : 0.14})`; g.fillRect(x0, 0, x1 - x0, h);
      g.fillStyle = `rgba(${COL[m.kind]},.9)`; g.fillRect(x0, 0, x1 - x0, 2.5);
    });
    const lanes = o.channels.length, laneH = h / lanes;
    o.channels.forEach((ch, li) => {
      const y0 = laneH * li, mid = y0 + laneH * (ch === 'emg' ? 0.82 : 0.55), scale = laneH * (ch === 'emg' ? 0.62 : 0.4);
      // baseline
      g.strokeStyle = dark ? 'rgba(164,157,204,.18)' : 'rgba(81,74,112,.15)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(0, mid); g.lineTo(w, mid); g.stroke();
      const arr = ch === 'emg' ? sim.emg : sim.imu;
      g.lineWidth = ch === 'emg' ? 1.6 : 2;
      g.strokeStyle = ch === 'emg' ? (dark ? '#F2B124' : '#B07A00') : (dark ? '#B9A6FF' : '#5A34C8');
      g.lineJoin = 'round'; g.beginPath();
      for (let i = 0; i < k; i++) {
        const j = (sim.head - 1 - i + sim.n) % sim.n;
        const x = i * px, y = mid - arr[j] * scale;
        i ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.stroke();
      if (ch === 'emg') { // soft fill under EMG envelope
        g.lineTo((k - 1) * px, mid); g.lineTo(0, mid); g.closePath();
        g.fillStyle = dark ? 'rgba(242,177,36,.10)' : 'rgba(176,122,0,.08)'; g.fill();
      }
    });
  }
}
