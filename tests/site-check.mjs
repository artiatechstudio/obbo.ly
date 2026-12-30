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
  ['privacy.html', 'قد يحفظ التطبيق مسودة تسجيل السائق على جهازك لاستكمالها لاحقاً، ولا تشمل هذه المسودة صور الوثائق.', true],
  ['privacy.html', 'أثناء التسجيل على الموقع قد تُحفظ على جهازك مسودة لبيانات التسجيل وصور الوثائق التي تختارها', true],
  ['privacy.html', 'لا يظهر رقم هاتف أي طرف للطرف الآخر قبل قبول الطلب، وبعد القبول يكون الاتصال بزر يفتح تطبيق الهاتف مباشرة دون إظهار الرقم صراحة في بطاقة الطرف الآخر، وإذا تعذّر فتح تطبيق الهاتف نُسخ الرقم إلى حافظة جهاز المتصل ليلصقه بنفسه في تطبيق الهاتف.', true],
  ['privacy.html', 'Google Analytics', true],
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

function expect(cond,label){if(!cond){console.error('behavior: '+label);failures++;}} const vm=await import('node:vm'); const sandbox={console}; sandbox.window=sandbox; vm.createContext(sandbox); vm.runInContext(read('assets/site-common.js'),sandbox); const C=sandbox.ObboCommon; expect(!!C,'site-common loads'); expect(C.deletionPending({pending:true})===true,'deletion pending'); expect(C.requiresInteractiveSignIn({requires_interactive_sign_in:true})===true,'interactive required'); expect(C.requiresInteractiveSignIn({})===false,'interactive default'); expect(!!C.deletionDateText(C.deletionScheduledAt({deletion_scheduled_at:'2030-01-02T00:00:00Z'})),'deletion date formatted'); const reg=read('assets/register.js'),del=read('assets/delete-account.js'); expect(reg.includes('const canCancel = freshSignIn'),'register fresh guard'); expect(!del.includes("setItem('obbo-delete-fresh-signin'"),'no pre-login flag'); expect(del.includes('freshSignIn&&!justRequested&&!interactive'),'delete fresh interactive guard'); expect(del.indexOf('await auth.signInWithEmailAndPassword')<del.lastIndexOf('markReauthenticated(result.user)'),'flag after email success'); expect(del.includes('reauthenticateWithRedirect(provider)'),'delete google reauth'); expect(del.includes('reauthenticateWithCredential(credential)'),'delete email reauth'); expect(del.indexOf('if(!isReauthenticated(auth.currentUser))')<del.indexOf('window.confirm'),'delete reauth before confirm'); expect(del.includes('else if(isReauthenticated(user))'),'delete existing session gated'); for(const page of pages){const html=read(page);expect(html.includes('Content-Security-Policy'),'csp '+page);for(const host of ['googletagmanager.com','gstatic.com','recaptcha.net','firebaseio.com','google-analytics.com',"object-src 'none'"])expect(html.includes(host),'csp '+host+' '+page);expect(!html.includes("'unsafe-eval'"),'csp no unsafe-eval '+page);} const phoneFn=reg.match(/const CALLING_CODES = \[[^\]]+\];/)[0]+reg.match(/function validCallingCode[\s\S]*?^}/m)[0]+reg.match(/function validPhone[\s\S]*?\n}/)[0]; const validPhoneFn=new Function(phoneFn+';return validPhone;')(); expect(validPhoneFn('+218912345678')==='+218912345678'&&validPhoneFn('+971501234567')==='+971501234567','calling codes'); const idx=read('index.html'); const sf=idx.slice(idx.indexOf('function statsFrom'),idx.indexOf('function show')); const statsFrom=new Function(sf+';return statsFrom;')(); expect(statsFrom({traders:{integerValue:'3'}})===null,'stats missing null'); expect(statsFrom({traders:1,drivers:2,active_orders:0}).active_orders===0,'stats valid zero'); if (failures) {
  console.error(`site-check: ${failures} failure(s)`);
  process.exit(1);
}
{ const reg = read('assets/register.js'); expect(reg.includes('UPLOAD_CACHE_TTL_MS'),'upload cache ttl'); expect(reg.includes('savedAt: Date.now()'),'upload cache savedAt'); expect(reg.includes('clearUploadCache(currentUser.uid);\n  try {'),'upload cache cleared with drafts'); expect(reg.includes('invalidateUploadCacheOnLinkError(err'),'upload cache link invalidation'); expect(!reg.includes("JSON.parse(localStorage.getItem('obbo-upload-cache:'"),'no raw upload cache reads'); }
{ const cspPages = ['index.html','register.html','delete-account.html','privacy.html','terms.html','404.html']; const code = ['assets/register.js','assets/delete-account.js','assets/site-common.js',...cspPages].map(read).join('\n'); const hosts = new Set([...code.matchAll(/https:\/\/([a-z0-9.-]+)/gi)].map(m => m[1].toLowerCase())); const ignore = new Set(['obbo.ly','www.w3.org','play.google.com','apps.apple.com','schema.org','github.com']); for (const page of cspPages) { const csp = (read(page).match(/Content-Security-Policy" content="([^"]+)"/) || [])[1] || ''; const dirs = {}; for (const part of csp.split(';')) { const t = part.trim().split(/\s+/); if (t[0]) dirs[t[0]] = t.slice(1); } const allowed = (dir, host) => (dirs[dir] || []).includes('https://' + host) || (dirs[dir] || []).includes('https:') || (dirs[dir] || []).some(v => v.startsWith('https://*.') && host.endsWith(v.slice(10))); for (const host of hosts) { if (!ignore.has(host)) expect(['connect-src','script-src','style-src','img-src','font-src','frame-src'].some(d => allowed(d, host)), page + ' CSP allows ' + host); } expect(!(dirs['connect-src'] || []).includes('https://obbo-api.netlify.app'), page + ' CSP no stale api host'); expect(allowed('connect-src','artiatech-obbo-api.netlify.app'), page + ' CSP api host'); expect(allowed('connect-src','nominatim.openstreetmap.org'), page + ' CSP nominatim'); expect(allowed('script-src','unpkg.com') && allowed('style-src','unpkg.com'), page + ' CSP leaflet'); expect(allowed('script-src','cdn.jsdelivr.net') && allowed('connect-src','cdn.jsdelivr.net') && allowed('connect-src','storage.googleapis.com'), page + ' CSP mediapipe'); } }
{ const reg = read('assets/register.js'); const src = reg.match(/const CALLING_CODES = \[[^\]]+\];/)[0] + reg.match(/function validPhone[\s\S]*?\n}/)[0]; const fn = new Function(src + '; return validPhone;')(); const ok = v => { try { return fn(v); } catch { return null; } }; expect(ok('+80012345678') === null, 'phone +800 rejected'); expect(ok('+38412345678') === null, 'phone +384 rejected'); expect(ok('+12125550123') === '+12125550123', 'phone +1 ok'); expect(ok('+1212555') === null, 'phone +1 short national'); expect(ok('+442071234567') === '+442071234567', 'phone +44 ok'); expect(ok('+38761234567') === '+38761234567', 'phone +387 ok'); expect(ok('0912345678') === '+218912345678', 'phone libya ok'); }
{ const reg = read('assets/register.js'); const src = reg.match(/function validPlate[\s\S]*?\n}/)[0]; const fn = new Function(src + '; return validPlate;')(); const ok = v => { try { return fn(v); } catch { return null; } }; expect(ok('1234-AB') === '1234AB', 'plate hyphen'); expect(ok('1234_AB.C/D') === '1234ABCD', 'plate separators'); expect(ok('(1234)،AB') === '1234AB', 'plate brackets arabic comma'); expect(ok('1234پ') === null, 'plate persian rejected'); expect(ok('1234چ') === null, 'plate persian2 rejected'); expect(ok('1234#AB') === null, 'plate no silent deletion'); expect(ok('١٢٣٤-أ') === '1234أ', 'plate arabic digits'); }
{ const reg = read('assets/register.js'); expect(reg.includes('idempotency_key: registrationIdempotencyKey(body)'), 'register idempotency key sent'); expect(reg.includes('registrationIdempotencyKeys.has(fingerprint)'), 'register idempotency key stable'); expect(reg.includes("body.user_type + '|' + JSON.stringify(body)"), 'register idempotency fingerprint'); }
{ const reg = read('assets/register.js'); expect(reg.includes('idempotency_key'),'register idempotency key'); expect(reg.includes('DRAFT_TTL_MS'),'draft ttl'); expect(reg.includes('stored.file || stored'),'draft photo wrapper'); expect(!reg.includes("'693'"),'phone unassigned 693 absent'); }
if (failures) { console.error('site-check: ' + failures + ' failure(s)'); process.exit(1); }
console.log('site-check: ok');
