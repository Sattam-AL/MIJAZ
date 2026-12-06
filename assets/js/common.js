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
    </div>`;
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
export function vibrate(kind) {
  if (!hapticsOn || !('vibrate' in navigator)) return;
  try { navigator.vibrate(PATTERNS[kind] || 0); } catch (e) { /* not allowed */ }
}

// run callback only while element is on screen
export function whenVisible(el, onShow, onHide) {
  const io = new IntersectionObserver(es => es.forEach(e => (e.isIntersecting ? onShow : onHide)?.()), { threshold: 0.05 });
  io.observe(el);
  return io;
}
