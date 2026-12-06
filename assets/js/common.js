// مَجاز — shared chrome (nav + footer) and small helpers
const PAGES = [
  ['index.html', 'الرئيسية'],
  ['simulator.html', 'المحاكي'],
  ['how.html', 'كيف يعمل'],
  ['device.html', 'السوار'],
  ['app.html', 'التطبيق'],
  ['plan.html', 'الخطة والفريق'],
];

export const LOGO = `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M22 34 A38 38 0 1 1 30 82" fill="none" stroke="#5A34C8" stroke-width="14" stroke-linecap="round"/><path d="M62 56 A22 22 0 1 1 30 46" fill="none" stroke="#8B6CF0" stroke-width="12" stroke-linecap="round"/></svg>`;

export const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function chrome() {
  const here = (location.pathname.split('/').pop() || 'index.html');
  const nav = document.getElementById('nav');
  if (nav) {
    nav.className = 'nav';
    nav.innerHTML = `<div class="wrap">
      <a class="brand" href="index.html">${LOGO}<span>مَجاز</span><small>MIJAZ</small></a>
      <div class="nav-links" role="navigation" aria-label="صفحات الموقع">
        ${PAGES.map(([h, t]) => `<a href="${h}"${h === here ? ' aria-current="page"' : ''}>${t}</a>`).join('')}
      </div>
      <a class="btn btn-primary btn-sm" href="simulator.html">افتح المحاكي</a>
      <button class="menu-btn" aria-expanded="false" aria-controls="mnav" aria-label="القائمة"><span></span><span></span></button>
    </div>
    <div class="mnav" id="mnav" hidden>${PAGES.map(([h, t]) => `<a href="${h}"${h === here ? ' aria-current="page"' : ''}>${t}</a>`).join('')}<a class="btn btn-primary" href="simulator.html">افتح المحاكي</a></div>`;
    const mb = nav.querySelector('.menu-btn'), mn = nav.querySelector('.mnav');
    mb.addEventListener('click', () => { const open = mb.getAttribute('aria-expanded') !== 'true'; mb.setAttribute('aria-expanded', open); mn.hidden = !open; document.body.classList.toggle('menu-open', open); });
  }
  const foot = document.getElementById('foot');
  if (foot) {
    foot.className = 'foot';
    foot.innerHTML = `<div class="wrap">
      <div>
        <a class="brand" href="index.html">${LOGO}<span>مَجاز</span></a>
        <p style="margin-top:14px;max-width:40ch">منظومة ذكية قابلة للارتداء تميّز الحركة المقصودة من غير المقصودة، لتمكين من يواجهون صعوبات حركية من التفاعل مع أجهزتهم باستقلالية وأمان.</p>
      </div>
      <div><h4>الصفحات</h4>${PAGES.map(([h, t]) => `<a href="${h}">${t}</a>`).join('')}</div>
      <div><h4>مواد المشروع</h4>
        <a href="docs/MIJAZ-Health-Project-File.pdf">ملف المشروع (PDF)</a>
        <a href="https://github.com/Sattam-AL/MIJAZ">الكود على GitHub</a>
        <a href="https://github.com/Sattam-AL/MIJAZ/tree/main/prototype">النموذج البرمجي الأولي</a>
      </div>
      <p class="fine">مَجاز نظام مساعد لتحسين التفاعل مع الأجهزة والمهام اليومية، وليس جهازًا لتشخيص الأمراض أو علاجها. المحاكاة في هذا الموقع توضيحية، ولا تمثل نتائج اختبار فعلية. فريق مَجاز: لمى، سطام الشمري، أريام التمياط. معرض الابتكار الصحي السابع، 2026.</p>
    </div>`;
  }
}
chrome();

// haptics: mirror the bracelet's pattern on phones that support vibration
let hapticsOn = true;
export function setHaptics(v) { hapticsOn = v; }
export const PATTERNS = {
  accept: [90],
  confirm: [420],
  reject: [80, 110, 80],
  cancel: [70, 90, 70, 90, 70],
};
// haptic sound for screens that cannot vibrate (laptops at the exhibition)
let soundOn = true, actx = null;
export function setSound(v) { soundOn = v; }
function buzz(kind) {
  if (!soundOn) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
    const seq = PATTERNS[kind] || PATTERNS.accept; let t = actx.currentTime + 0.01;
    const out = actx.createGain(); out.gain.value = 0.22; out.connect(actx.destination);
    const lp = actx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520; lp.connect(out);
    seq.forEach((d, i) => {
      const dur = d / 1000;
      if (i % 2 === 0) {
        const o = actx.createOscillator(), g = actx.createGain(), am = actx.createOscillator(), amg = actx.createGain();
        o.type = 'sawtooth'; o.frequency.value = kind === 'reject' ? 120 : kind === 'confirm' ? 150 : 175;
        am.frequency.value = 38; amg.gain.value = 0.35; am.connect(amg); amg.connect(g.gain);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.65, t + 0.012); g.gain.setValueAtTime(0.65, t + dur - 0.02); g.gain.linearRampToValueAtTime(0, t + dur);
        o.connect(g); g.connect(lp); o.start(t); am.start(t); o.stop(t + dur + 0.02); am.stop(t + dur + 0.02);
      }
      t += dur;
    });
  } catch (e) { /* audio unavailable */ }
}
export function vibrate(kind) {
  buzz(kind);
  if (!hapticsOn || !('vibrate' in navigator)) return;
  try { navigator.vibrate(PATTERNS[kind] || 0); } catch (e) { /* not allowed */ }
}

// run callback only while element is on screen
export function whenVisible(el, onShow, onHide) {
  const io = new IntersectionObserver(es => es.forEach(e => (e.isIntersecting ? onShow : onHide)?.()), { threshold: 0.05 });
  io.observe(el);
  return io;
}

// ---------- Arabic narration (Web Speech API, uses the device's own voices) ----------
let voices = [];
function loadVoices() { try { voices = speechSynthesis.getVoices(); } catch (e) { voices = []; } }
if ('speechSynthesis' in window) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }
export function arabicVoice() {
  const ar = voices.filter(v => /^ar/i.test(v.lang));
  return ar.find(v => /SA/i.test(v.lang)) || ar.find(v => /(Google|Microsoft|Maged|Majed|Hoda|Naayf|Hamed|Zariyah|Laila|Tarik)/i.test(v.name)) || ar[0] || null;
}
export const canSpeak = () => 'speechSynthesis' in window;
export function speak(text, onend) {
  if (!canSpeak()) { onend?.(); return false; }
  const u = new SpeechSynthesisUtterance(text);
  const v = arabicVoice(); if (v) u.voice = v;
  u.lang = v ? v.lang : 'ar-SA'; u.rate = 0.98; u.pitch = 1;
  u.onend = () => onend?.(); u.onerror = () => onend?.();
  speechSynthesis.speak(u);
  return true;
}
export function stopSpeaking() { try { speechSynthesis.cancel(); } catch (e) {} }
export const speaking = () => canSpeak() && (speechSynthesis.speaking || speechSynthesis.pending);

// ---------- environment sounds for the simulated room ----------
export function sfx(kind) {
  if (!soundOn) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
    const t0 = actx.currentTime + 0.01, out = actx.createGain(); out.gain.value = 0.25; out.connect(actx.destination);
    const click = (t, f = 2400, d = 0.025, v = 0.9) => {
      const len = Math.floor(actx.sampleRate * d), buf = actx.createBuffer(1, len, actx.sampleRate), ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 4);
      const s = actx.createBufferSource(), bp = actx.createBiquadFilter(), g = actx.createGain();
      bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 1.4; g.gain.value = v;
      s.buffer = buf; s.connect(bp); bp.connect(g); g.connect(out); s.start(t);
    };
    const tone = (t, f, d, v = 0.35) => {
      const o = actx.createOscillator(), g = actx.createGain(); o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + d);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + d + 0.05);
    };
    if (kind === 'switch') { click(t0, 3000, 0.02); click(t0 + 0.05, 1800, 0.03, 0.6); }
    else if (kind === 'unlock') { click(t0, 1400, 0.04); click(t0 + 0.09, 2200, 0.03); tone(t0 + 0.16, 880, 0.35, 0.18); tone(t0 + 0.26, 1320, 0.45, 0.14); }
    else if (kind === 'lock') { click(t0, 1200, 0.05); click(t0 + 0.07, 900, 0.05, 0.7); }
  } catch (e) { /* audio unavailable */ }
}

// ---------- recorded English narration (same voice on every device) ----------
const clipCache = {}; let curClip = null;
export function preloadClips(names) { names.forEach(n => { if (!clipCache[n]) { const a = new Audio(`assets/audio/${n}.mp3`); a.preload = 'auto'; clipCache[n] = a; } }); }
export function playClip(name, onend) {
  stopClip();
  const a = clipCache[name] || (clipCache[name] = new Audio(`assets/audio/${name}.mp3`));
  a.currentTime = 0; curClip = a;
  a.onended = () => { if (curClip === a) curClip = null; onend?.(); };
  a.play().catch(() => { curClip = null; onend?.(); });
}
export function stopClip() { if (curClip) { curClip.pause(); curClip.onended = null; curClip = null; } }
export const clipPlaying = () => !!curClip && !curClip.paused && !curClip.ended;
const clipQueue = [];
export function queueClip(name) {
  if (clipPlaying()) { clipQueue.push(name); return; }
  const next = () => { const n = clipQueue.shift(); if (n) playClip(n, next); };
  playClip(name, next);
}
export function clearClips() { clipQueue.length = 0; stopClip(); }
export const clipBusy = () => clipPlaying() || clipQueue.length > 0;
