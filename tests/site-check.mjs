// فحص ثابت بلا اعتماديات لصفحات موقع عبو: روابط داخلية موجودة،
// ووسوم أساسية في كل صفحة، ولا زر داخل رابط.
// التشغيل: node tests/site-check.mjs
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pages = ['index.html', 'register.html', 'delete-account.html', 'privacy.html', 'terms.html', '404.html'];
let failures = 0;

for (const page of pages) {
  const path = join(root, page);
  if (!existsSync(path)) {
    console.error(`missing page: ${page}`);
    failures++;
    continue;
  }
  const html = readFileSync(path, 'utf8');
  for (const needle of ['lang="ar"', 'dir="rtl"', '<title>', 'name="viewport"']) {
    if (!html.includes(needle)) {
      console.error(`${page}: missing ${needle}`);
      failures++;
    }
  }
  if (/<a\b[^>]*>\s*<button\b/i.test(html)) {
    console.error(`${page}: button nested inside link`);
    failures++;
  }
  const refs = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map((m) => m[1]);
  for (const ref of refs) {
    if (/^(https?:|mailto:|tel:|data:|#)/.test(ref)) continue;
    const clean = ref.split(/[?#]/)[0].replace(/^\//, '');
    if (!clean) continue;
    if (!existsSync(join(root, clean))) {
      console.error(`${page}: broken internal reference ${ref}`);
      failures++;
    }
  }
}

// فحوص مصاحبة دوال الخادم: التسجيل عند الخادم، الاسم ثلاث
// كلمات للطرفين، شاشة انتظار الحذف، مدد الاحتفاظ، نسبة
// الإنجاز وموعد الإطلاق، وغياب الكلمة المحظورة.
const read = (page) => readFileSync(join(root, page), 'utf8');
const checks = [
  ['index.html', 'id="statTraders"', true],
  ['index.html', "publicStats", true], ['index.html', '7 يناير 2027', false],
  ['assets/register.js', 'registerAccount', true],
  ['register.html', 'id="authEmail"', true],
  ['register.html', 'id="authPasswordConfirm"', true],
  ['assets/register.js', 'createUserWithEmailAndPassword', true],
  ['assets/register.js', 'sendEmailVerification', false],
  ['assets/register.js', 'signInWithEmailAndPassword', true],
  ['assets/register.js', 'showOnly(verifyEmailView);return;', false],
  ['assets/register.js', 'optionalVerifyBanner', false],
  ['assets/register.js', 'RECAPTCHA_SITE_KEY', true],
  ['assets/register.js', 'X-Firebase-AppCheck', true],
  ['register.html', 'id="verifySkipBtn"', false],
  ['register.html', 'firebase-app-check-compat.js', true],
  ['assets/register.js', 'userAccess', true],
  ['register.html', 'href="assets/site.css"', true],
  ['register.html', 'src="assets/register.js"', true],
  ['register.html', 'الاسم الرباعي', false], ['assets/register.js', 'الاسم الرباعي', false],
  ['register.html', 'أربع كلمات', false], ['assets/register.js', 'أربع كلمات', false],
  ['assets/delete-account.js', 'لم يُلغَ طلب الحذف', true],
  ['assets/delete-account.js', 'cancelled===true', true],
  ['privacy.html', 'سجلات الرحلات المسلّمة وحركات المحفظة المالية: نحتفظ بها خمس سنوات', true],
  ['privacy.html', 'سجلات الإشعارات: نحتفظ بها تسعين يوماً', true],
  ['privacy.html', 'وثائق التوثيق وصورها', true],
  ['privacy.html', 'النسخ الاحتياطية التقنية: نحتفظ بها ثلاثين يوماً', true],
  ['privacy.html', 'Artiatech Studio', false],
  ['delete-account.html', 'id="deleteEmailForm"', true],
  ['assets/delete-account.js', 'signInWithEmailAndPassword', true],
  ['register.html', 'id="editProfileBtn"', true],
  ['assets/register.js', 'saveDriverEdit', true],
  ['assets/register.js', 'active_truck_id', true],
  ['assets/register.js', 'truckOnTrip', true],
  ['assets/delete-account.js', 'deletionDetails', true],
  ['index.html', 'تواصل هاتفي بعد قبول العرض', true],
  ['index.html', 'تواصل صوتي داخل التطبيق', false],
  ['404.html', '/assets/site.css', true],
  ['assets/register.js', 'saveTraderEdit', true],
];
for (const [page, needle, wanted] of checks) {
  const found = read(page).includes(needle);
  if (found !== wanted) {
    console.error(`${page}: check ${wanted ? 'missing' : 'forbidden'} ${needle}`);
    failures++;
  }
}
const forbidden = 'عم' + 'ولة';
for (const page of [...pages, 'assets/delete-account.js', 'assets/register.js']) {
  if (read(page).includes(forbidden)) {
    console.error(`${page}: forbidden word present`);
    failures++;
  }
}

if (failures) {
  console.error(`site-check: ${failures} failure(s)`);
  process.exit(1);
}
console.log('site-check: ok');
