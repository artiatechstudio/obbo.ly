// سلوك مشترك لكل الصفحات: زر «الإعدادات» في الأعلى يظهر بعد تسجيل
// الدخول فقط، وقائمته فيها «حذف الحساب» فقط.

const settingsWrap = document.getElementById('settingsWrap');
const settingsBtn = document.getElementById('settingsBtn');
const settingsMenu = document.getElementById('settingsMenu');

if (settingsBtn && settingsMenu) {
  settingsBtn.addEventListener('click', (event) => {
    event.stopPropagation();
    const open = settingsMenu.classList.toggle('open');
    settingsBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  document.addEventListener('click', () => {
    settingsMenu.classList.remove('open');
    settingsBtn.setAttribute('aria-expanded', 'false');
  });
}

if (settingsWrap) {
  // تحميل Firebase عند الحاجة فقط؛ فشل التحميل (دون اتصال مثلاً)
  // لا يعطّل قراءة الصفحات التعريفية والقانونية.
  import('./firebase-app.js')
    .then(({ auth, onAuthStateChanged }) => {
      onAuthStateChanged(auth, (user) => {
        settingsWrap.hidden = !user;
        if (!user && settingsMenu) settingsMenu.classList.remove('open');
      });
    })
    .catch(() => {
      settingsWrap.hidden = true;
    });
}

// عدّاد الإطلاق في الرئيسية — الموعد نفسه في صفحة «قريباً» المنشورة:
// 1 يناير 2027، الساعة 7:00 صباحاً بتوقيت ليبيا.
const countdownEl = document.getElementById('launchCountdown');
if (countdownEl) {
  const launchDate = new Date('2027-01-01T07:00:00+02:00');
  const pad = (n) => String(n).padStart(2, '0');
  const tick = () => {
    const diff = launchDate - new Date();
    if (diff <= 0) {
      countdownEl.querySelector('.countdown-title').textContent = 'انطلق OBBO';
      ['cdDays', 'cdHours', 'cdMins', 'cdSecs'].forEach((id) => {
        document.getElementById(id).textContent = '00';
      });
      return;
    }
    document.getElementById('cdDays').textContent =
      Math.floor(diff / 86400000);
    document.getElementById('cdHours').textContent =
      pad(Math.floor(diff / 3600000) % 24);
    document.getElementById('cdMins').textContent =
      pad(Math.floor(diff / 60000) % 60);
    document.getElementById('cdSecs').textContent =
      pad(Math.floor(diff / 1000) % 60);
    setTimeout(tick, 1000);
  };
  tick();
}
