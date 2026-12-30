'use strict';
/* عبو — تدفق التسجيل المسبق. نفس حسابات Firebase ونفس دوال الخادم الحالية. */
const firebaseConfig = {apiKey:'AIzaSyBpAzoyBcDqKMw9Rj3GW1LST3sOtElN2rs',appId:'1:138414394669:web:8495731c9920dcb23517a4',messagingSenderId:'138414394669',projectId:'obbo-6679c',authDomain:'auth.obbo.ly',databaseURL:'https://obbo-6679c-default-rtdb.asia-southeast1.firebasedatabase.app',storageBucket:'obbo-6679c.firebasestorage.app',measurementId:'G-BYRSJQ7VN1'};
const API = 'https://artiatech-obbo-api.netlify.app/.netlify/functions/';
const RECAPTCHA_SITE_KEY = '6LenTlQuAAAAAJz8XFSIaNCLpCQpATXsEVRy8lgy';
const CONSENT_KEY = 'obbo-terms-consent';
const TERMS_VERSION = 'terms-3-privacy-4';

const $ = id => document.getElementById(id);
const views = { loading: $('viewLoading'), consent: $('viewConsent'), login: $('viewLogin'), role: $('viewRole'), driver: $('viewDriver'), trader: $('viewTrader'), account: $('viewAccount'), blocked: $('viewBlocked') };
let watchdog = null;

function show(name, step) {
  Object.entries(views).forEach(([k, v]) => v.classList.toggle('hidden', k !== name));
  document.querySelectorAll('.steps-bar span').forEach(s => s.classList.toggle('on', s.dataset.step === step));
  if (name !== 'loading') { clearTimeout(watchdog); window.__obboReady = true; $('loadingError').classList.add('hidden'); }
}
function showLoading(text) {
  $('loadingText').textContent = text || 'جارٍ تجهيز صفحة التسجيل…';
  $('loadingError').classList.add('hidden');
  $('loadingSpinner').classList.remove('hidden');
  show('loading', null);
  clearTimeout(watchdog);
  watchdog = setTimeout(() => {
    if (!views.loading.classList.contains('hidden')) {
      $('loadingSpinner').classList.add('hidden');
      $('loadingText').textContent = 'تعذر إكمال التحميل.';
      $('loadingError').classList.remove('hidden');
    }
  }, 12000);
}
function message(text, type) {
  const m = $('message');
  m.textContent = text || '';
  m.className = 'message' + (text ? ' ' + (type || 'error') : ' hidden');
  if (text) m.scrollIntoView({ behavior: 'smooth', block: 'center' });
}
function withTimeout(promise, ms, label) {
  return Promise.race([promise, new Promise((_, rej) => setTimeout(() => rej(new Error(label || 'انتهت مهلة الاتصال. راجع الإنترنت ثم أعد المحاولة.')), ms))]);
}
function safeError(e, fallback) {
  const t = e && e.message ? String(e.message) : '';
  return /[\u0600-\u06FF]/.test(t) ? t : (fallback || 'تعذر تنفيذ الطلب. راجع الاتصال ثم أعد المحاولة.');
}

/* ---------- Firebase ---------- */
if (typeof firebase === 'undefined') {
  showLoading('تعذر تحميل خدمة تسجيل الدخول.');
  $('loadingError').classList.remove('hidden');
  throw new Error('firebase-unavailable');
}
firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();
const provider = new firebase.auth.GoogleAuthProvider();
provider.setCustomParameters({ prompt: 'select_account' });
auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).catch(() => {});
let appCheck = null;
try { if (RECAPTCHA_SITE_KEY && firebase.appCheck) { appCheck = firebase.appCheck(); appCheck.activate(RECAPTCHA_SITE_KEY, true); } } catch (_) { appCheck = null; }
async function appCheckHeader() {
  try { if (!appCheck) return {}; const r = await withTimeout(appCheck.getToken(), 5000, 'appcheck-timeout'); return r && r.token ? { 'X-Firebase-AppCheck': r.token } : {}; }
  catch (_) { return {}; }
}

let currentUser = null;
let currentData = null;
let selectedRole = new URLSearchParams(location.search).get('role') || '';

/* ---------- نداءات الخادم (نفس العقود الحالية) ---------- */
async function apiCall(fn, body, timeoutMs) {
  const user = auth.currentUser;
  if (!user) throw new Error('سجّل الدخول أولاً ثم أعد المحاولة.');
  const token = await withTimeout(user.getIdToken(), 15000);
  const acHeader = await appCheckHeader();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs || 30000);
  let res;
  try {
    res = await fetch(API + fn, {
      method: 'POST',
      headers: { ...acHeader, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify(body), signal: ctrl.signal
    });
  } catch (_) { throw new Error('تعذّر الاتصال بالخادم. تحقق من الإنترنت ثم حاول مرة أخرى.'); }
  finally { clearTimeout(timer); }
  let data = null; try { data = await res.json(); } catch (_) {}
  if (!res.ok || (data && data.success === false)) throw new Error(safeError(data && data.message ? new Error(data.message) : null, 'تعذر تنفيذ الطلب. أعد المحاولة بعد قليل.'));
  return data || {};
}
const accountDeletion = (action, timeoutMs) => apiCall('accountDeletionRequest', { action, source: 'website' }, timeoutMs || 30000);
const userAccess = (action, extra) => apiCall('userAccess', { action, ...(extra || {}) }, 30000); async function syncUserAccess() { try { const r = await userAccess('create_profile', { userType: currentData && currentData.user_type }); if (!r || r.success === false || (currentData && currentData.is_complete === true && r.is_complete === false)) throw new Error('sync-incomplete'); return true; } catch (e) { message('حُفظت بياناتك، لكن تعذرت مزامنة حالة الحساب مع الخادم. أعد فتح الصفحة أو حاول لاحقًا.', 'error'); return false; } }

const uploadedImages = new Map();
const UPLOAD_CACHE_TTL_MS = 2 * 60 * 60 * 1000;
function readUploadCache(uid) { try { const key = 'obbo-upload-cache:' + uid; const stored = JSON.parse(localStorage.getItem(key) || '{}'); const now = Date.now(); let changed = false; for (const k of Object.keys(stored)) { const e = stored[k]; if (!e || !e.url || !cleanUploadId(e.upload_id) || !e.savedAt || now - e.savedAt > UPLOAD_CACHE_TTL_MS) { delete stored[k]; changed = true; } } if (changed) { if (Object.keys(stored).length) localStorage.setItem(key, JSON.stringify(stored)); else localStorage.removeItem(key); } return stored; } catch (_) { return {}; } }
function clearUploadCache(uid) { try { if (uid) localStorage.removeItem('obbo-upload-cache:' + uid); } catch (_) {} for (const k of [...uploadedImages.keys()]) if (!uid || k.startsWith(uid + ':')) uploadedImages.delete(k); }
function invalidateUploadCacheOnLinkError(err, uid) { const t = String((err && err.message) || err || ''); if (/upload|link|bind|document|photo|image|رابط|ربط|وثيق|مستند|صورة/i.test(t)) clearUploadCache(uid); } function cleanUploadId(value) { if (typeof value !== 'string') return null; const clean = value.trim(); return /^[A-Za-z0-9._-]{1,256}$/.test(clean) ? clean : null; } function uploadIdFromResponse(data) { const direct = cleanUploadId(data && data.upload_id); if (direct) return direct; const publicId = data && typeof data.publicId === 'string' ? data.publicId : ''; return cleanUploadId(publicId.split('/').pop()); } function normalizeCity(value) { return String(value || '').replace(/[\u064B-\u0652]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').trim().replace(/\s+/g, ' '); }
const registrationIdempotencyKeys = new Map();
function registrationIdempotencyKey(body) { const fingerprint = (auth.currentUser ? auth.currentUser.uid : '') + '|' + body.user_type + '|' + JSON.stringify(body); if (!registrationIdempotencyKeys.has(fingerprint)) registrationIdempotencyKeys.set(fingerprint, 'reg-' + (crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(36).slice(2))); return registrationIdempotencyKeys.get(fingerprint); }
async function registerAccount(body) { const payload = { ...body, idempotency_key: registrationIdempotencyKey(body) }; const data = await apiCall('registerAccount', payload, 60000); if (data.registered !== true && !data.already_registered) throw new Error('تعذّر إكمال التسجيل. أعد المحاولة.'); return data; }

async function uploadImage(file, kind) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('الصورة يجب أن تكون بصيغة JPG أو PNG أو WebP.');
  if (file.size > 20 * 1024 * 1024) throw new Error('حجم الصورة قبل الضغط يجب ألا يتجاوز 20 ميجابايت.'); let cacheKey; try { const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer()); cacheKey = kind + '|' + [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join(''); } catch (_) { cacheKey = kind + '|' + file.name + '|' + file.size + '|' + file.lastModified + '|' + file.type; } if (uploadedImages.has(cacheKey)) return uploadedImages.get(cacheKey); try { const stored = readUploadCache(auth.currentUser.uid); if (stored[cacheKey] && stored[cacheKey].url && stored[cacheKey].upload_id) { uploadedImages.set(cacheKey, stored[cacheKey]); return stored[cacheKey]; } } catch (_) {}
  const compressed = await compress(file); if (compressed.size > 4 * 1024 * 1024) throw new Error('حجم الصورة بعد الضغط يجب ألا يتجاوز 4 ميجابايت، اختر صورة أصغر.');
  const user = auth.currentUser;
  if (!user) throw new Error('انتهى تسجيل دخولك. سجّل الدخول من جديد ثم حاول مرة أخرى.');
  const token = await withTimeout(user.getIdToken(), 15000);
  if (uploadedImages.has(cacheKey)) return uploadedImages.get(cacheKey); try { const stored = readUploadCache(user.uid); if (stored[cacheKey] && stored[cacheKey].url && stored[cacheKey].upload_id) { uploadedImages.set(cacheKey, stored[cacheKey]); return stored[cacheKey]; } } catch (_) {} const form = new FormData();
  form.append('kind', kind); form.append('file', compressed, kind + '.jpg');
  const acHeader = await appCheckHeader();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 90000);
  let res;
  try {
    res = await fetch(API + 'uploadImage', { method: 'POST', headers: { ...acHeader, Authorization: 'Bearer ' + token }, body: form, signal: ctrl.signal });
  } catch (_) { throw new Error('تعذر رفع الصورة. راجع اتصال الإنترنت ثم أعد المحاولة.'); }
  finally { clearTimeout(timer); }
  let data = null; try { data = await res.json(); } catch (_) {}
  if (!res.ok || !data || !data.success || !data.url) {
    if (res.status === 413) throw new Error('الصورة أكبر من الحجم المسموح. اختر صورة أصغر.');
    if (res.status === 429) throw new Error('تكررت طلبات الرفع في وقت قصير. انتظر قليلاً ثم أعد المحاولة.');
    throw new Error(safeError(data && data.message ? new Error(data.message) : null, 'تعذر رفع الصورة. أعد المحاولة بعد قليل.'));
  }
  const upload_id = uploadIdFromResponse(data); if (!upload_id) throw new Error('لم يصل معرّف رفع الصورة من الخادم، أعد رفع الصورة.'); const uploaded = { url: data.url, upload_id }; uploadedImages.set(cacheKey, uploaded); try { const key = 'obbo-upload-cache:' + user.uid; const stored = readUploadCache(user.uid); stored[cacheKey] = { ...uploaded, savedAt: Date.now() }; localStorage.setItem(key, JSON.stringify(stored)); } catch (_) {} return uploaded;
}
async function compress(file) {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bmp.width * scale));
    canvas.height = Math.max(1, Math.round(bmp.height * scale));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', 0.85));
    return blob ? new File([blob], 'image.jpg', { type: 'image/jpeg' }) : file;
  } catch (_) { return file; }
}

/* ---------- تحقق المدخلات ---------- */
function validName(v) {
  const name = String(v || '').trim().replace(/\s+/g, ' ');
  const parts = name.split(' ').filter(Boolean);
  if (name.length > 120 || parts.length < 3 || parts.some(p => p.length < 2 || !/^[\u0621-\u064A\u066E-\u06D3A-Za-z'’-]+$/.test(p)))
    throw new Error('اكتب الاسم الثلاثي (ثلاث كلمات على الأقل) بحروف فقط، وكل كلمة حرفان على الأقل، كما في مستندك الرسمي.');
  return name;
}
const CALLING_CODES = ['211','212','213','216','218','220','221','222','223','224','225','226','227','228','229','230','231','232','233','234','235','236','237','238','239','240','241','242','243','244','245','246','247','248','249','250','251','252','253','254','255','256','257','258','260','261','262','263','264','265','266','267','268','269','290','291','297','298','299','350','351','352','353','354','355','356','357','358','359','370','371','372','373','374','375','376','377','378','380','381','382','383','385','386','387','389','420','421','423','500','501','502','503','504','505','506','507','508','509','590','591','592','593','594','595','596','597','598','599','670','672','673','674','675','676','677','678','679','680','681','682','683','685','686','687','688','689','690','691','692','850','852','853','855','856','880','886','960','961','962','963','964','965','966','967','968','970','971','972','973','974','975','976','977','992','993','994','995','996','998','20','27','30','31','32','33','34','36','39','40','41','43','44','45','46','47','48','49','51','52','53','54','55','56','57','58','60','61','62','63','64','65','66','81','82','84','86','90','91','92','93','94','95','1','7']; function validCallingCode(p) { const digits = String(p || '').replace(/^\+/, ''); if (!/^[1-9]\d{6,14}$/.test(digits)) return false; const code = [...CALLING_CODES].sort((a, b) => b.length - a.length).find(c => digits.startsWith(c)); if (!code) return false; const national = digits.slice(code.length); if (code === '218') return /^9\d{8}$/.test(national); if (code === '1') return /^[2-9]\d{2}[2-9]\d{6}$/.test(national); if (code === '7') return national.length === 10; return national.length >= 4 && national.length <= 12; } function validPhone(v) {
  let p = String(v || '').replace(/[٠-٩۰-۹]/g, d => '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹'.indexOf(d) % 10).replace(/[\s().-]/g, '');
  if (p.startsWith('00')) p = '+' + p.slice(2);
  else if (/^09\d{8}$/.test(p)) p = '+218' + p.slice(1);
  else if (/^9\d{8}$/.test(p)) p = '+218' + p;
  else if (/^218\d+$/.test(p)) p = '+' + p;
  if (p.startsWith('+2180')) p = '+218' + p.slice(5);
  const digits = p.slice(1); const code = /^\+[1-9]\d+$/.test(p) ? CALLING_CODES.find(c => digits.startsWith(c)) : null; const national = code ? digits.slice(code.length) : ''; if (!code || digits.length > 15 || (code === '218' ? !/^9\d{8}$/.test(national) : code === '1' ? !/^[2-9]\d{2}[2-9]\d{6}$/.test(national) : code === '7' ? national.length !== 10 : national.length < 4 || national.length > 12))
    throw new Error('أدخل رقم هاتف صحيحًا، ليبيًا مثل 0912345678 أو دوليًا بمفتاح الدولة.');
  return p;
}
function validBirth(v) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v || ''));
  if (!m) throw new Error('أدخل تاريخ ميلاد صحيحًا، ويجب أن يكون العمر 18 عامًا فأكثر.');
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(y, mo - 1, d);
  const now = new Date();
  const latest = new Date(now.getFullYear() - 18, now.getMonth(), now.getDate());
  if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d || new Date(y, mo - 1, d) > latest || y < 1940)
    throw new Error('يجب أن يكون العمر 18 عامًا فأكثر، وأدخل تاريخ ميلاد صحيحًا.');
  return date;
}
function validPlate(v) {
  const plateRaw = String(v || '').trim(); if (!/^[A-Za-z0-9\u0621-\u063A\u0641-\u064A٠-٩۰-۹\s\-_./\\|()\[\]{}،,;:·ـ]+$/.test(plateRaw)) throw new Error('رقم اللوحة غير صحيح: حروف وأرقام فقط، من 3 إلى 12 رمزًا، وفيه رقم واحد على الأقل.'); const plate = plateRaw.replace(/[٠-٩۰-۹]/g, d => '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹'.indexOf(d) % 10).replace(/[\s\-_./\\|()\[\]{}،,;:·ـ]/g, '').toUpperCase();
  if (!/^[A-Z0-9\u0621-\u063A\u0641-\u064A]{3,12}$/.test(plate) || !/[0-9]/.test(plate))
    throw new Error('رقم اللوحة غير صحيح: حروف وأرقام فقط، من 3 إلى 12 رمزًا، وفيه رقم واحد على الأقل.');
  return plate;
}
function validBusinessPage(v) {
  let page = String(v || '').trim();
  if (!page) return null;
  if (page.length > 2048 || /\s/.test(page)) throw new Error('رابط صفحة النشاط غير صحيح أو أطول من اللازم.');
  if (/^http:\/\//i.test(page)) throw new Error('رابط صفحة النشاط يجب أن يبدأ بـ https لا http.');
  if (!/^https:\/\//i.test(page)) page = 'https://' + page;
  let url; try { url = new URL(page); } catch (_) { throw new Error('رابط صفحة النشاط غير صحيح.'); }
  if (url.username || url.password || (url.port && url.port !== '443')) throw new Error('رابط صفحة النشاط غير مقبول بصيغته الحالية.');
  const host = url.hostname.toLowerCase();
  if (!host.includes('.') || host === 'localhost' || /^\d+\.\d+\.\d+\.\d+$/.test(host)) throw new Error('رابط صفحة النشاط يجب أن يكون نطاقًا عامًا معروفًا.');
  return url.href;
}
function fileOf(id, required, label) {
  const f = $(id).files[0];
  if (!f && required) throw new Error(label + ' مطلوبة. اختر صورة واضحة بصيغة JPG أو PNG أو WebP.');
  return f || null;
}

/* ---------- الموافقة والدخول ---------- */
function hasConsent() {
  try { const c = JSON.parse(localStorage.getItem(CONSENT_KEY) || 'null'); return !!(c && c.version === TERMS_VERSION && c.acceptedAt); }
  catch (_) { return false; }
}
$('acceptTerms').addEventListener('change', e => { $('consentBtn').disabled = !e.target.checked; });
$('consentBtn').addEventListener('click', () => {
  try { localStorage.setItem(CONSENT_KEY, JSON.stringify({ version: TERMS_VERSION, acceptedAt: new Date().toISOString() })); } catch (_) {}
  runRouting(auth.currentUser);
});

let authMode = 'login', authBusy = false;
function syncAuthMode() {
  const creating = authMode === 'create';
  $('authTitle').textContent = creating ? 'إنشاء حساب جديد' : 'مرحبًا بك في عبو';
  $('confirmField').classList.toggle('hidden', !creating);
  $('emailSubmit').textContent = creating ? 'إنشاء حساب' : 'الدخول بالبريد الإلكتروني';
  $('authPassword').autocomplete = creating ? 'new-password' : 'current-password';
  $('forgotBtn').classList.toggle('hidden', creating);
  $('authSwitchText').textContent = creating ? 'لديك حساب فعلًا؟' : 'ليس لديك حساب؟';
  $('authModeToggle').textContent = creating ? 'الدخول بالبريد الإلكتروني' : 'إنشاء حساب';
  message('');
}
$('authModeToggle').addEventListener('click', () => { authMode = authMode === 'create' ? 'login' : 'create'; syncAuthMode(); });
const AUTH_ERRORS = {
  'auth/invalid-credential': 'البريد أو كلمة السر غير صحيحة. راجع البيانات ثم أعد المحاولة.',
  'auth/wrong-password': 'البريد أو كلمة السر غير صحيحة. راجع البيانات ثم أعد المحاولة.',
  'auth/user-not-found': 'لا يوجد حساب بهذا البريد. أنشئ حسابًا جديدًا أو راجع البريد.',
  'auth/email-already-in-use': 'هذا البريد مسجل فعلًا. ادخل به وكلمة سره، أو استعمل «نسيت كلمة السر؟».',
  'auth/weak-password': 'كلمة السر ضعيفة. اختر ستة أحرف على الأقل.',
  'auth/network-request-failed': 'تعذر الاتصال بخدمة تسجيل الدخول. راجع الإنترنت ثم أعد المحاولة.',
  'auth/too-many-requests': 'تكررت المحاولات في وقت قصير. انتظر قليلاً ثم أعد المحاولة.',
  'auth/unauthorized-domain': 'تسجيل الدخول غير متاح من هذا العنوان. افتح الموقع عبر obbo.ly.',
  'auth/operation-not-allowed': 'طريقة الدخول هذه غير متاحة حاليًا. جرّب الطريقة الأخرى أو راسل إدارة عبو.'
};
const authError = e => AUTH_ERRORS[e && e.code] || safeError(e, 'تعذر تسجيل الدخول. راجع الاتصال ثم أعد المحاولة.');

$('googleBtn').addEventListener('click', async () => {
  if (authBusy) return; authBusy = true;
  $('googleBtn').disabled = true; $('googleBtn').textContent = 'جارٍ التحويل إلى Google…';
  try { await auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL); await auth.signInWithRedirect(provider); }
  catch (e) { message(authError(e), 'error'); authBusy = false; $('googleBtn').disabled = false; $('googleBtn').textContent = 'المتابعة باستخدام Google'; }
});
auth.getRedirectResult().then(r => { if (r && r.user) { freshSignIn = true; runRouting(r.user); } }).catch(e => { freshSignIn = false; if (e && e.code) message(authError(e), 'error'); });

$('emailForm').addEventListener('submit', async e => {
  e.preventDefault();
  if (authBusy) return;
  const email = $('authEmail').value.trim().toLowerCase();
  const password = $('authPassword').value;
  const creating = authMode === 'create';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { message('اكتب بريدًا إلكترونيًا صحيحًا.', 'error'); $('authEmail').focus(); return; }
  if (password.length < 6) { message('كلمة السر ستة أحرف على الأقل.', 'error'); $('authPassword').focus(); return; }
  if (creating && password !== $('authPasswordConfirm').value) { message('كلمتا السر غير متطابقتين.', 'error'); $('authPasswordConfirm').focus(); return; }
  authBusy = true;
  const btn = $('emailSubmit'), original = btn.textContent;
  btn.disabled = true; btn.textContent = creating ? 'جارٍ إنشاء الحساب…' : 'جارٍ الدخول…';
  try {
    await auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL);
    if (creating) { await auth.createUserWithEmailAndPassword(email, password); }
    else { await auth.signInWithEmailAndPassword(email, password); } freshSignIn = true; if (auth.currentUser) runRouting(auth.currentUser);
    $('authPassword').value = ''; $('authPasswordConfirm').value = '';
  } catch (err) { message(authError(err), 'error'); }
  finally { authBusy = false; btn.disabled = false; btn.textContent = original; }
});
$('forgotBtn').addEventListener('click', async () => {
  const email = $('authEmail').value.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { message('اكتب بريدك الإلكتروني أولاً، ثم اضغط «نسيت كلمة السر؟».', 'error'); $('authEmail').focus(); return; }
  try { await auth.sendPasswordResetEmail(email); message('إن كان لهذا البريد حساب في عبو، فستصله رسالة لتعيين كلمة سر جديدة.', 'success'); }
  catch (err) { message(authError(err), 'error'); }
});

async function logout() {
  await clearDrafts();
  try { localStorage.removeItem(CONSENT_KEY); } catch (_) {}
  try { await auth.signOut(); } catch (_) {}
  location.href = 'register.html';
}
document.querySelectorAll('[data-logout]').forEach(b => b.addEventListener('click', logout));
$('loadingLogoutBtn').addEventListener('click', logout);
$('retryBtn').addEventListener('click', () => location.reload());

/* ---------- التوجيه وحالة الحساب ---------- */
function blocked(title, html) {
  $('blockedTitle').textContent = title;
  $('blockedBox').innerHTML = html;
  show('blocked', null);
}
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function route() {
  if (!hasConsent()) { show('consent', 'consent'); return; }
  const user = auth.currentUser;
  if (!user) { show('login', 'login'); return; }
  currentUser = user;
  showLoading('جارٍ تحميل ملف حسابك…');
  const snap = await withTimeout(db.collection('users').doc(user.uid).get(), 15000, 'انتهت مهلة تحميل ملف الحساب. راجع الإنترنت ثم أعد المحاولة.');
  currentData = snap.exists ? snap.data() : null;

  // طلب حذف معلّق أو حظر: الخادم وحده يحسم
  let check = null;
  try { check = await withTimeout(accountDeletion('check', 8000), 12000, 'deletion-check-timeout'); } catch (_) { show('login', 'login'); message('تعذر التحقق من حالة حذف الحساب. تحقق من الاتصال وحاول مجددًا.', 'error'); return; }
  if (check && check.banned === true) {
    blocked('حساب محظور', '<p>حُظر هذا الحساب من استخدام عبو بسبب إيقاف سابق، ولا يمكنك إنشاء حساب جديد بهذه الهوية ما دام الحظر قائمًا. للاستئناف راسل إدارة عبو على <a href="mailto:obbolibya@gmail.com">obbolibya@gmail.com</a>.</p>');
    return;
  }
  const pending = (window.ObboCommon ? ObboCommon.deletionPending(check) : (check && (check.pending === true || check.deletion_pending === true))) || (currentData && currentData.deletion_status === 'pending');
  if (pending) {
    let cancelled = false; const canCancel = freshSignIn && !(check && check.requires_interactive_sign_in === true); freshSignIn = false; if (canCancel)
    try { const r = await withTimeout(accountDeletion('cancel', 10000), 15000, 'deletion-cancel-timeout'); cancelled = !!(r && r.cancelled === true); } catch (_) {}
    if (!cancelled) {
      blocked('طلب حذف حسابك معلّق', '<p>طلب حذف حسابك ما زال معلّقًا ولم يُلغَ، فلا يمكنك تعديل ملفك الآن. لإلغاء الحذف سجّل الخروج ثم أعد تسجيل الدخول فعليًا بالحساب نفسه خلال مهلة الانتظار، أو راسل إدارة عبو على <a href="mailto:obbolibya@gmail.com">obbolibya@gmail.com</a>.</p>');
      return;
    }
    message('أُلغي طلب حذف حسابك لأنك أعدت تسجيل الدخول خلال مهلة الانتظار.', 'success');
    if (currentData) { delete currentData.deletion_status; }
  }
  if (currentData && currentData.status === 'suspended') {
    blocked('حسابك موقوف', '<p>حسابك موقوف من الإدارة، فلا يمكنك تعديل الملف من الموقع. للمراجعة والاستئناف راسل إدارة عبو على <a href="mailto:obbolibya@gmail.com">obbolibya@gmail.com</a>، ويمكنك طلب حذف حسابك من <a href="delete-account.html">صفحة حذف الحساب</a>.</p>');
    return;
  }
  if (!currentData || !currentData.user_type) { show('role', 'role'); markRole(); return; }
  selectedRole = currentData.user_type;
  if (currentData.is_complete === true) { renderAccount(); return; }
  enterForm(selectedRole);
}

function renderAccount() {
  const d = currentData || {};
  const statusText = d.status === 'verified' ? 'موثّق ✓' : d.status === 'rejected' ? 'مرفوض — راجع سبب الرفض أو راسل الإدارة' : 'قيد المراجعة';
  $('accountBox').innerHTML =
    '<p><b>الاسم:</b> ' + esc(d.full_name || '—') + '</p>' +
    '<p><b>نوع الحساب:</b> ' + (d.user_type === 'driver' ? 'سائق' : 'تاجر') + '</p>' +
    '<p><b>الحالة:</b> ' + esc(statusText) + '</p>' +
    (d.rejection_reason ? '<p><b>سبب الرفض:</b> ' + esc(d.rejection_reason) + '</p>' : '') +
    '<p>بياناتك مكتملة ومحفوظة. سنعلمك عند اكتمال المراجعة وإطلاق المنصة.</p>';
  show('account', 'form');
  const isDriver = d.user_type === 'driver';
  $('trucksSection').classList.toggle('hidden', !isDriver);
  if (isDriver) loadTrucks();
}

/* ---------- تعديل بيانات المكتمل (نفس قيود تحديث الملف في التطبيق) ---------- */
let editMode = false;
function storedDate(v) {
  if (!v) return null;
  if (typeof v.toDate === 'function') return v.toDate();
  if (typeof v === 'number') return new Date(Math.abs(v) < 1e12 ? v * 1000 : v);
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
}
function sameStored(a, b) {
  const da = storedDate(a), dbv = storedDate(b);
  if (da && dbv && (typeof a === 'object' || typeof b === 'object')) return da.getTime() === dbv.getTime();
  return a === b || (a == null && b == null);
}
async function updateProfileGuarded(keys, data) {
  const ref = db.collection('users').doc(currentUser.uid);
  const stored = currentData || {};
  const result = await withTimeout(db.runTransaction(async tx => {
    const fresh = (await tx.get(ref)).data();
    if (!fresh) return 'تغيّرت بيانات حسابك أثناء الحفظ، أعد فتح الصفحة وحاول مرة أخرى.';
    for (const k of keys) if (!sameStored(fresh[k], stored[k])) return 'تغيّرت بيانات حسابك أثناء الحفظ، أعد فتح الصفحة وحاول مرة أخرى.';
    tx.update(ref, data);
    return null;
  }), 30000, 'انتهت مهلة حفظ التعديلات. راجع الإنترنت ثم أعد المحاولة.');
  if (result) throw new Error(result);
  currentData = { ...stored, ...data };
  if (data.status === 'pending') await syncUserAccess();
}
const differs = (v, stored) => v != null && String(v).trim() !== String(stored ?? '').trim();
function enterEdit() {
  const d = currentData || {};
  if (d.is_complete !== true || !d.user_type) return;
  editMode = true;
  selectedRole = d.user_type;
  message('');
  draftStatus('');
  const verified = d.status === 'verified';
  if (d.user_type === 'driver') {
    $('driverTitle').textContent = 'تعديل بياناتي';
    $('saveDriver').textContent = 'حفظ التعديلات';
    $('cancelDriverEdit').classList.remove('hidden');
    $('driverTruckPart').classList.add('hidden');
    $('driverName').value = d.full_name || '';
    $('driverName').readOnly = verified;
    const birth = storedDate(d.birth_date);
    $('birthDate').value = birth ? birth.toISOString().slice(0, 10) : '';
    $('birthDate').readOnly = verified;
    $('driverPhone').value = d.phone || '';
    setCapturedFace(null);
    if (d.photo_url) { $('facePreview').src = d.photo_url; $('facePreview').classList.remove('hidden'); }
    $('licenseFile').value = '';
    if (d.id_document_url) { $('licensePreview').src = d.id_document_url; $('licensePreview').classList.remove('hidden'); }
    show('driver', 'form');
  } else {
    $('traderTitle').textContent = 'تعديل بياناتي';
    $('saveTrader').textContent = 'حفظ التعديلات';
    $('cancelTraderEdit').classList.remove('hidden');
    $('traderName').value = d.full_name || '';
    $('traderName').readOnly = verified;
    $('businessName').value = d.business_name || '';
    $('businessType').value = d.business_type || '';
    $('businessLocation').value = d.business_location || '';
    $('latitude').value = d.business_latitude ?? '';
    $('longitude').value = d.business_longitude ?? '';
    $('businessPage').value = d.business_page_url || '';
    $('traderPhone').value = d.phone || '';
    $('traderLicense').value = '';
    if (d.id_document_url) { $('traderLicensePreview').src = d.id_document_url; $('traderLicensePreview').classList.remove('hidden'); }
    show('trader', 'form');
    initMapSoon();
  }
  if (verified) message('حسابك موثّق: الاسم لا يتغير، وتعديل بيانات النشاط أو الوثائق يعيد حسابك إلى المراجعة.', 'info');
}
function cancelEdit() {
  editMode = false;
  message('');
  renderAccount();
}
$('editProfileBtn').addEventListener('click', enterEdit);
$('cancelDriverEdit').addEventListener('click', cancelEdit);
$('cancelTraderEdit').addEventListener('click', cancelEdit);
async function saveDriverEdit(btn) {
  const d = currentData || {};
  if (liveness && liveness.isBusy()) throw new Error('أكمل تحدي الحيوية واقبل صورة وجهك أو ألغِ التحدي أولًا.');
  const name = validName($('driverName').value);
  let birth = validBirth($('birthDate').value);
  const storedBirth = storedDate(d.birth_date);
  if (storedBirth && $('birthDate').value === storedBirth.toISOString().slice(0, 10)) birth = storedBirth;
  const phone = validPhone($('driverPhone').value);
  if (d.status === 'verified') {
    if (name !== String(d.full_name || '').trim()) throw new Error('لا يمكن تغيير الاسم بعد التوثيق.');
    const oldBirth = storedDate(d.birth_date);
    if (oldBirth && birth.getTime() !== oldBirth.getTime()) throw new Error('لا يمكن تغيير تاريخ الميلاد بعد التوثيق.');
  }
  const license = fileOf('licenseFile', false, 'صورة رخصة القيادة');
  btn.textContent = 'جارٍ حفظ التعديلات…';
  const photo = capturedFaceFile ? await uploadImage(capturedFaceFile, 'driver_face') : null;
  const idDoc = license ? await uploadImage(license, 'driver_license') : null;
  if (!photo && !d.photo_url) throw new Error('صورة الوجه مطلوبة. أكمل تحدي الحيوية.');
  if (!idDoc && !d.id_document_url) throw new Error('صورة رخصة القيادة مطلوبة.');
  const data = { full_name: name, phone, birth_date: firebase.firestore.Timestamp.fromDate(birth) };
  if (photo) { data.photo_url = photo.url; data.photo_upload_id = photo.upload_id; }
  if (idDoc) { data.id_document_url = idDoc.url; data.id_document_upload_id = idDoc.upload_id; }
  const oldBirth = storedDate(d.birth_date);
  const documentsChanged = differs(photo && photo.url, d.photo_url) || differs(idDoc && idDoc.url, d.id_document_url) || (oldBirth && birth.getTime() !== oldBirth.getTime());
  if (d.status === 'verified' && (documentsChanged || phone !== d.phone)) { data.status = 'pending'; data.rejection_reason = null; data.updated_at = firebase.firestore.FieldValue.serverTimestamp(); }
  if (d.status === 'rejected') { data.status = 'pending'; data.rejection_reason = null; data.updated_at = firebase.firestore.FieldValue.serverTimestamp(); } if (d.status === 'pending') { data.updated_at = firebase.firestore.FieldValue.serverTimestamp(); }
  await updateProfileGuarded(['user_type','status','deletion_status','full_name','phone','birth_date','photo_url','photo_upload_id','id_document_url','id_document_upload_id'], data);
  editMode = false;
  await refreshData();
  renderAccount();
  message(data.status === 'pending' ? 'حُفظت تعديلاتك ورجع حسابك إلى المراجعة لتغيّر وثائقك.' : 'حُفظت تعديلاتك.', 'success');
}
async function saveTraderEdit(btn) {
  const d = currentData || {};
  const name = validName($('traderName').value);
  const phone = validPhone($('traderPhone').value);
  const businessName = $('businessName').value.trim().replace(/\s+/g, ' ');
  const businessType = $('businessType').value.trim().replace(/\s+/g, ' ');
  const location = $('businessLocation').value.trim().replace(/\s+/g, ' ');
  if (businessName.length < 2 || businessName.length > 120) throw new Error('اكتب اسم النشاط، من حرفين إلى 120 حرف.');
  if (businessType.length < 2 || businessType.length > 80) throw new Error('اكتب نوع النشاط، من حرفين إلى 80 حرفًا.');
  if (location.length < 2 || location.length > 160) throw new Error('اكتب مكان النشاط نصًا واضحًا.');
  const lat = Number($('latitude').value), lon = Number($('longitude').value);
  if ($('latitude').value === '' || $('longitude').value === '' || !isFinite(lat) || !isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180 || (lat === 0 && lon === 0))
    throw new Error('حدد إحداثيات مكان النشاط بزر «استعمال موقعي الحالي» أو اكتبها يدويًا.');
  const inLibya = lat >= 19 && lat <= 33.6 && lon >= 9 && lon <= 25.6;
  if (!inLibya && !window.confirm('الإحداثيات خارج حدود ليبيا التقريبية. إن كان نشاطك خارج ليبيا فعلًا فتابع، وإلا صححها. هل تتابع؟'))
    throw new Error('أُلغي الحفظ لمراجعة إحداثيات النشاط.');
  if (d.status === 'verified' && name !== String(d.full_name || '').trim()) throw new Error('لا يمكن تغيير الاسم بعد التوثيق.');
  const page = validBusinessPage($('businessPage').value) || '';
  const license = fileOf('traderLicense', false, 'السجل التجاري');
  btn.textContent = 'جارٍ حفظ التعديلات…';
  const idDoc = license ? await uploadImage(license, 'trader_license') : null;
  const data = {
    full_name: name, phone, business_name: businessName, business_type: businessType,
    business_location: location, business_latitude: Math.round(lat * 1e6) / 1e6,
    business_longitude: Math.round(lon * 1e6) / 1e6, business_page_url: page
  };
  if (idDoc) { data.id_document_url = idDoc.url; data.id_document_upload_id = idDoc.upload_id; }
  const businessChanged = differs(businessName, d.business_name) || differs(businessType, d.business_type) ||
    differs(location, d.business_location) || differs(page, d.business_page_url) || differs(idDoc && idDoc.url, d.id_document_url) ||
    data.business_latitude !== Math.round((d.business_latitude ?? NaN) * 1e6) / 1e6 || data.business_longitude !== Math.round((d.business_longitude ?? NaN) * 1e6) / 1e6;
  if (d.status === 'verified' && (businessChanged || phone !== d.phone)) { data.status = 'pending'; data.rejection_reason = null; data.updated_at = firebase.firestore.FieldValue.serverTimestamp(); }
  if (d.status === 'rejected') { data.status = 'pending'; data.rejection_reason = null; data.updated_at = firebase.firestore.FieldValue.serverTimestamp(); } if (d.status === 'pending') { data.updated_at = firebase.firestore.FieldValue.serverTimestamp(); }
  await updateProfileGuarded(['user_type','status','deletion_status','full_name','phone','business_name','business_type','business_location','business_page_url','business_latitude','business_longitude','id_document_url','id_document_upload_id'], data);
  editMode = false;
  await refreshData();
  renderAccount();
  message(data.status === 'pending' ? 'حُفظت تعديلاتك ورجع حسابك إلى المراجعة لتغيّر بيانات النشاط.' : 'حُفظت تعديلاتك.', 'success');
}

function markRole() {
  document.querySelectorAll('.role-btn').forEach(b => b.classList.toggle('selected', b.dataset.role === selectedRole));
}
document.querySelectorAll('.role-btn').forEach(btn => btn.addEventListener('click', async () => {
  selectedRole = btn.dataset.role; markRole();
  document.querySelectorAll('.role-btn').forEach(b => b.disabled = true);
  showLoading('جارٍ إنشاء ملف حسابك…');
  try {
    const created = await userAccess('create_profile', { userType: selectedRole });
    if (created && created.status === 'suspended') {
      blocked('حساب محظور', '<p>هذا الحساب موقوف أو محظور، فلا يمكنك إكمال التسجيل. للاستئناف راسل إدارة عبو على <a href="mailto:obbolibya@gmail.com">obbolibya@gmail.com</a>.</p>');
      return;
    }
    currentData = { uid: currentUser.uid, email: currentUser.email || '', user_type: selectedRole, status: created.status || 'pending', is_complete: false };
    message('');
    enterForm(selectedRole);
  } catch (e) {
    show('role', 'role');
    message(safeError(e, 'تعذر إنشاء ملف الحساب. أعد المحاولة.'), 'error');
  } finally { document.querySelectorAll('.role-btn').forEach(b => b.disabled = false); }
}));

/* ---------- أنواع المقطورات ---------- */
let truckTypesLoaded = false;
async function loadTruckTypes() {
  if (truckTypesLoaded) return;
  const select = $('trailerType'), status = $('truckTypesStatus'), retry = $('truckTypesRetry');
  status.textContent = 'جارٍ تحميل أنواع المقطورات…'; retry.classList.add('hidden');
  try {
    const snap = await withTimeout(db.collection('truckTypes').get(), 15000);
    const names = [];
    snap.forEach(doc => { const d = doc.data(); if (d.name) names.push({ id: doc.id, name: d.name }); });
    select.innerHTML = '<option value="">اختر نوع المقطورة</option>' +
      names.map(n => '<option value="' + esc(n.id) + '">' + esc(n.name) + '</option>').join('') +
      '<option value="other">أخرى</option>';
    truckTypesLoaded = true;
    status.textContent = names.length ? '' : 'لا توجد أنواع مسجلة بعد؛ اختر «أخرى» واكتب النوع.';
  } catch (_) {
    select.innerHTML = '<option value="">تعذر تحميل الأنواع</option><option value="other">أخرى</option>';
    status.textContent = 'تعذر تحميل أنواع المقطورات. أعد تحميلها من الزر دون فقدان ما أدخلته، أو اختر «أخرى».';
    retry.classList.remove('hidden');
  }
}
$('truckTypesRetry').addEventListener('click', loadTruckTypes);
$('trailerType').addEventListener('change', e => $('otherTypeField').classList.toggle('hidden', e.target.value !== 'other'));

/* ---------- معاينة الصور ---------- */
[['licenseFile', 'licensePreview'], ['bookletFile', 'bookletPreview'], ['truckFile', 'truckPreview'], ['trailerFile', 'trailerPreview'], ['traderLicense', 'traderLicensePreview']].forEach(([input, img]) => {
  $(input).addEventListener('change', () => {
    const f = $(input).files[0];
    if (f) { $(img).src = URL.createObjectURL(f); $(img).classList.remove('hidden'); }
    else $(img).classList.add('hidden');
  });
});

/* ---------- إرسال السائق ---------- */
$('driverForm').addEventListener('submit', async e => {
  e.preventDefault();
  const btn = $('saveDriver'), original = btn.textContent;
  btn.disabled = true;
  try {
    if (editMode) { await saveDriverEdit(btn); return; }
    if (liveness && liveness.isBusy()) throw new Error('أكمل تحدي الحيوية واقبل صورة وجهك أو ألغِ التحدي أولًا.');
    const name = validName($('driverName').value);
    const birth = validBirth($('birthDate').value);
    const phone = validPhone($('driverPhone').value);
    const face = capturedFaceFile;
    if (!face && !(currentData && currentData.photo_url)) throw new Error('أكمل تحدي الحيوية أولًا.');
    const license = fileOf('licenseFile', !(currentData && currentData.id_document_url), 'صورة رخصة القيادة');
    const truckName = $('truckName').value.trim();
    if (truckName.length < 2 || truckName.length > 60) throw new Error('اكتب اسمًا للشاحنة يميزها، من حرفين إلى 80 حرفًا.');
    const type = $('trailerType').value;
    if (!type) throw new Error('اختر نوع المقطورة، أو أعد تحميل الأنواع إن تعذر تحميلها.');
    const other = $('otherType').value.trim();
    if (type === 'other' && (other.length < 2 || other.length > 60)) throw new Error('اكتب نوع المقطورة عند اختيار «أخرى».');
    const plate = validPlate($('plateNumber').value);
    const payload = Number(String($('maxPayload').value).replace(',', '.'));
    if (!isFinite(payload) || payload < 0.1 || payload > 100) throw new Error('الحمولة القصوى يجب أن تكون بين 0.1 و100 طن.');
    if (!$('ownership').checked) throw new Error('أكّد ملكية الشاحنة أو التفويض بالاستفادة منها.');
    const booklet = fileOf('bookletFile', true, 'صورة الكتيب');
    const truckPhoto = fileOf('truckFile', true, 'صورة الشاحنة');
    const trailerPhoto = fileOf('trailerFile', true, 'صورة المقطورة');

    btn.textContent = 'جارٍ رفع صورة الوجه…';
    const photo = face ? await uploadImage(face, 'driver_face') : { url: currentData.photo_url, upload_id: cleanUploadId(currentData.photo_upload_id) };
    btn.textContent = 'جارٍ رفع صورة الرخصة…';
    const idDoc = license ? await uploadImage(license, 'driver_license') : { url: currentData.id_document_url, upload_id: cleanUploadId(currentData.id_document_upload_id) };
    btn.textContent = 'جارٍ رفع صور الشاحنة…';
    const bookletImg = await uploadImage(booklet, 'truck_booklet');
    const truckImg = await uploadImage(truckPhoto, 'truck_photo');
    const trailerImg = await uploadImage(trailerPhoto, 'trailer_photo');
    btn.textContent = 'جارٍ إكمال التسجيل…';
    const result = await registerAccount({
      user_type: 'driver', full_name: name, birth_date_ms: birth.getTime(), phone,
      photo_url: photo.url, ...(photo.upload_id ? { photo_upload_id: photo.upload_id } : {}), id_document_url: idDoc.url, ...(idDoc.upload_id ? { id_document_upload_id: idDoc.upload_id } : {}),
      truck: {
        name: truckName, trailer_type_id: type,
        ...(type !== 'other' && $('trailerType').selectedOptions[0]?.textContent ? { trailer_type_name: $('trailerType').selectedOptions[0].textContent } : {}),
        ...(type === 'other' && other ? { trailer_type_other: other } : {}),
        plate_number: plate, max_payload_kg: Math.round(payload * 1000),
        booklet_photo_url: bookletImg.url, ...(bookletImg.upload_id ? { booklet_photo_upload_id: bookletImg.upload_id } : {}), truck_photo_url: truckImg.url, ...(truckImg.upload_id ? { truck_photo_upload_id: truckImg.upload_id } : {}), trailer_photo_url: trailerImg.url, ...(trailerImg.upload_id ? { trailer_photo_upload_id: trailerImg.upload_id } : {}),
        ownership_confirmed: true
      }
    });
    await clearDrafts();
    await refreshData();
    renderAccount();
    message(result.already_registered ? 'حسابك مسجل مكتملًا من قبل، فلم تُكتب بيانات جديدة.' : 'تم إكمال تسجيلك سائقًا وإرسال بياناتك وشاحنتك للمراجعة.', 'success');
  } catch (err) { invalidateUploadCacheOnLinkError(err, currentUser && currentUser.uid); message(safeError(err, 'تعذر حفظ البيانات. راجع الحقول وأعد المحاولة.'), 'error'); }
  finally { btn.disabled = false; btn.textContent = original; }
});

/* ---------- إرسال التاجر ---------- */
$('useLocationBtn').addEventListener('click', () => {
  if (!navigator.geolocation) { message('المتصفح لا يدعم تحديد الموقع. اكتب الإحداثيات يدويًا.', 'error'); return; }
  $('useLocationBtn').disabled = true;
  navigator.geolocation.getCurrentPosition(
    pos => {
      setBusinessPoint(pos.coords.latitude, pos.coords.longitude, 'حُدد موقعك الحالي على الخريطة. تأكد أنه موقع نشاطك لا منزلك.');
      reverseGeocode(pos.coords.latitude, pos.coords.longitude);
      $('useLocationBtn').disabled = false;
      message('حُدد موقعك الحالي. تأكد أن مكان النشاط المكتوب يطابقه.', 'success');
    },
    () => { $('useLocationBtn').disabled = false; message('تعذر تحديد الموقع. اسمح بالوصول للموقع أو اكتب الإحداثيات يدويًا.', 'error'); },
    { timeout: 10000 }
  );
});
$('traderForm').addEventListener('submit', async e => {
  e.preventDefault();
  const btn = $('saveTrader'), original = btn.textContent;
  btn.disabled = true;
  try {
    if (editMode) { await saveTraderEdit(btn); return; }
    const name = validName($('traderName').value);
    const phone = validPhone($('traderPhone').value);
    const businessName = $('businessName').value.trim().replace(/\s+/g, ' ');
    const businessType = $('businessType').value.trim().replace(/\s+/g, ' ');
    const location = $('businessLocation').value.trim().replace(/\s+/g, ' ');
    if (businessName.length < 2 || businessName.length > 120) throw new Error('اكتب اسم النشاط، من حرفين إلى 120 حرف.');
    if (businessType.length < 2 || businessType.length > 80) throw new Error('اكتب نوع النشاط، من حرفين إلى 80 حرفًا.');
    if (location.length < 2 || location.length > 160) throw new Error('اكتب مكان النشاط نصًا واضحًا.');
    const lat = Number($('latitude').value), lon = Number($('longitude').value);
    if ($('latitude').value === '' || $('longitude').value === '' || !isFinite(lat) || !isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180 || (lat === 0 && lon === 0))
      throw new Error('حدد إحداثيات مكان النشاط بزر «استعمال موقعي الحالي» أو اكتبها يدويًا.');
    const inLibya = lat >= 19 && lat <= 33.6 && lon >= 9 && lon <= 25.6;
    if (!inLibya && !window.confirm('الإحداثيات خارج حدود ليبيا التقريبية. إن كان نشاطك خارج ليبيا فعلًا فتابع، وإلا صححها. هل تتابع؟'))
      throw new Error('أُلغي الإرسال لمراجعة إحداثيات النشاط.');
    const page = validBusinessPage($('businessPage').value);
    const license = fileOf('traderLicense', false, 'السجل التجاري');
    let idDoc = { url: (currentData && currentData.id_document_url) || null, upload_id: cleanUploadId(currentData && currentData.id_document_upload_id) };
    if (license) { btn.textContent = 'جارٍ رفع السجل التجاري…'; idDoc = await uploadImage(license, 'trader_license'); }
    btn.textContent = 'جارٍ إكمال التسجيل…';
    const result = await registerAccount({
      user_type: 'trader', full_name: name, phone,
      business_name: businessName, business_type: businessType, business_location: location,
      business_latitude: Math.round(lat * 1e6) / 1e6, business_longitude: Math.round(lon * 1e6) / 1e6,
      ...(page ? { business_page_url: page } : {}), ...(idDoc.url ? { id_document_url: idDoc.url, ...(idDoc.upload_id ? { id_document_upload_id: idDoc.upload_id } : {}) } : {})
    });
    await clearDrafts();
    await refreshData();
    renderAccount();
    message(result.already_registered ? 'حسابك مسجل مكتملًا من قبل، فلم تُكتب بيانات جديدة.' : 'تم إكمال تسجيلك تاجرًا وإرسال بياناتك للمراجعة.', 'success');
  } catch (err) { invalidateUploadCacheOnLinkError(err, currentUser && currentUser.uid); message(safeError(err, 'تعذر حفظ البيانات. راجع الحقول وأعد المحاولة.'), 'error'); }
  finally { btn.disabled = false; btn.textContent = original; }
});

async function refreshData() {
  try {
    const snap = await withTimeout(db.collection('users').doc(currentUser.uid).get(), 15000);
    if (snap.exists) currentData = snap.data();
  } catch (_) {}
  if (!currentData) currentData = { user_type: selectedRole, status: 'pending', is_complete: true };
}


/* ---------- دخول النموذج: مسودة + خريطة/أنواع ---------- */
function enterForm(role) {
  editMode = false;
  $('driverTitle').textContent = 'إكمال بيانات السائق والشاحنة';
  $('traderTitle').textContent = 'إكمال بيانات التاجر والنشاط';
  $('saveDriver').textContent = 'إرسال البيانات للمراجعة';
  $('saveTrader').textContent = 'إرسال البيانات للمراجعة';
  $('cancelDriverEdit').classList.add('hidden');
  $('cancelTraderEdit').classList.add('hidden');
  $('driverTruckPart').classList.remove('hidden');
  $('driverName').readOnly = false; $('birthDate').readOnly = false; $('traderName').readOnly = false;
  show(role === 'driver' ? 'driver' : 'trader', 'form');
  restoreDraft(role);
  if (role === 'driver') loadTruckTypes();
  if (role === 'trader') initMapSoon();
}

/* ---------- مسودات الجهاز (نصوص localStorage، صور IndexedDB) ---------- */
const DRAFT_TEXT = {
  driver: ['driverName','birthDate','driverPhone','truckName','trailerType','otherType','plateNumber','maxPayload','ownership'],
  trader: ['traderName','businessName','businessType','businessLocation','latitude','longitude','businessPage','traderPhone']
};
const DRAFT_FILES = {
  driver: ['licenseFile','bookletFile','truckFile','trailerFile'],
  trader: ['traderLicense']
};
const DRAFT_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const draftKey = role => currentUser ? 'obbo_draft_' + currentUser.uid + '_' + role : null;
function draftStatus(text) {
  const el = $('draftStatus');
  el.querySelector('small').textContent = text || '';
  el.classList.toggle('hidden', !text);
}
function saveDraft(role) {
  if (editMode) return;
  const key = draftKey(role);
  if (!key) return;
  try {
    const data = { _savedAt: Date.now() };
    DRAFT_TEXT[role].forEach(id => { const el = $(id); if (el) data[id] = el.type === 'checkbox' ? el.checked : el.value; });
    localStorage.setItem(key, JSON.stringify(data));
    draftStatus('تُحفظ مسودة بياناتك على هذا الجهاز فقط لتستعيدها إن أُغلقت الصفحة، وتُمسح بعد إرسال التسجيل أو تسجيل الخروج.');
  } catch (_) {
    draftStatus('تعذّر حفظ المسودة على هذا الجهاز؛ بياناتك ظاهرة الآن لكنها قد تضيع إن أُغلقت الصفحة.');
  }
}
function draftDb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open('obbo-drafts', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('photos');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function draftPhotoPut(id, file) {
  if (!currentUser || !file) return;
  const small = (file.type === 'image/jpeg' && file.size <= 900000) ? file : await compress(file);
  const dbi = await draftDb();
  await new Promise((res, rej) => {
    const tx = dbi.transaction('photos', 'readwrite');
    tx.objectStore('photos').put({ file: small, savedAt: Date.now() }, currentUser.uid + ':' + id);
    tx.oncomplete = res; tx.onerror = () => rej(tx.error);
  });
}
async function draftPhotoGet(id) {
  if (!currentUser) return null;
  try {
    const dbi = await draftDb();
    const stored = await new Promise((res, rej) => {
      const rq = dbi.transaction('photos').objectStore('photos').get(currentUser.uid + ':' + id);
      rq.onsuccess = () => res(rq.result || null); rq.onerror = () => rej(rq.error);
    });
    if (!stored) return null;
    const file = stored.file || stored;
    const savedAt = stored.savedAt || 0;
    if (!savedAt || Date.now() - savedAt > DRAFT_TTL_MS) {
      try { dbi.transaction('photos', 'readwrite').objectStore('photos').delete(currentUser.uid + ':' + id); } catch (_) {}
      return null;
    }
    return file;
  } catch (_) { return null; }
}
async function clearDrafts() {
  if (!currentUser) return;
  clearUploadCache(currentUser.uid);
  try {
    ['driver','trader'].forEach(r => localStorage.removeItem(draftKey(r)));
    const dbi = await draftDb();
    const keys = await new Promise((res, rej) => {
      const rq = dbi.transaction('photos').objectStore('photos').getAllKeys();
      rq.onsuccess = () => res(rq.result || []); rq.onerror = () => rej(rq.error);
    });
    await Promise.all(keys.filter(k => String(k).startsWith(currentUser.uid + ':')).map(k => new Promise(res => {
      const tx = dbi.transaction('photos', 'readwrite');
      tx.objectStore('photos').delete(k); tx.oncomplete = res; tx.onerror = res;
    })));
  } catch (_) {}
  draftStatus('');
}
async function restoreDraft(role) {
  const key = draftKey(role);
  if (!key) return;
  let restored = false;
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const data = JSON.parse(raw);
      if (!data._savedAt || Date.now() - data._savedAt > DRAFT_TTL_MS) { localStorage.removeItem(key); await clearDrafts(); return; }
      DRAFT_TEXT[role].forEach(id => {
        const el = $(id);
        if (!el || !(id in data) || el.value) return;
        if (el.type === 'checkbox') el.checked = !!data[id]; else el.value = data[id];
        if (data[id]) restored = true;
      });
      if (role === 'driver') $('otherTypeField').classList.toggle('hidden', $('trailerType').value !== 'other');
    }
  } catch (_) {}
  for (const id of DRAFT_FILES[role]) {
    const input = $(id);
    if (!input || (input.files && input.files[0])) continue;
    const file = await draftPhotoGet(id);
    if (!file) continue;
    try {
      const dt = new DataTransfer(); dt.items.add(file); input.files = dt.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
      restored = true;
    } catch (_) {}
  }
  if (role === 'driver' && !capturedFaceFile) {
    const face = await draftPhotoGet('livenessFace');
    if (face) { setCapturedFace(face); restored = true; }
  }
  if (restored) draftStatus('استُعيدت مسودتك المحفوظة على هذا الجهاز. راجعها ثم أكمل الإرسال، وتُمسح المسودة بعد نجاح التسجيل أو تسجيل الخروج.');
}
['driver','trader'].forEach(role => {
  const form = $(role + 'Form');
  form.addEventListener('input', () => saveDraft(role));
  form.addEventListener('change', e => {
    saveDraft(role);
    const id = e.target && e.target.id;
    if (!editMode && DRAFT_FILES[role].includes(id) && e.target.files && e.target.files[0])
      draftPhotoPut(id, e.target.files[0]).catch(() => draftStatus('تعذّر حفظ صورة في مسودة الجهاز؛ الصورة ظاهرة الآن لكنها قد تضيع إن أُغلقت الصفحة.'));
  });
});

/* ---------- تحدي حيوية وجه السائق ---------- */
let capturedFaceFile = null, capturedFaceUrl = null, liveness = null;
function setCapturedFace(file) {
  capturedFaceFile = file;
  if (capturedFaceUrl) URL.revokeObjectURL(capturedFaceUrl);
  capturedFaceUrl = file ? URL.createObjectURL(file) : null;
  const img = $('facePreview');
  if (file) { img.src = capturedFaceUrl; img.classList.remove('hidden'); }
  else img.classList.add('hidden');
  $('faceRemoveBtn').classList.toggle('hidden', !file);
}
if (window.ObboLiveness) {
  liveness = window.ObboLiveness.mount($('livenessMount'), {
    onAccept(file) {
      setCapturedFace(file);
      if (!editMode) draftPhotoPut('livenessFace', file).catch(() => {});
    }
  });
}
$('faceStartBtn').addEventListener('click', () => {
  if (liveness) liveness.open();
  else message('تعذر تجهيز تحدي الحيوية في هذا المتصفح. أعد المحاولة.', 'error');
});
$('faceRemoveBtn').addEventListener('click', async () => {
  setCapturedFace(null);
  try {
    const dbi = await draftDb();
    const tx = dbi.transaction('photos', 'readwrite');
    if (!editMode) tx.objectStore('photos').delete(currentUser.uid + ':livenessFace');
  } catch (_) {}
});
/* ---------- خريطة موقع النشاط (Leaflet + OpenStreetMap) ---------- */
let businessMap = null, businessMarker = null, leafletPromise = null, geocodeSeq = 0;
function ensureLeaflet() {
  if (leafletPromise) return leafletPromise;
  leafletPromise = new Promise((resolve, reject) => {
    const css = document.createElement('link');
    css.rel = 'stylesheet'; css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
    document.head.appendChild(css);
    const script = document.createElement('script');
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.onload = () => resolve();
    script.onerror = () => { leafletPromise = null; reject(new Error('leaflet-load-failed')); };
    document.head.appendChild(script);
  });
  return leafletPromise;
}
function mapStatus(text) { $('mapStatus').querySelector('small').textContent = text; }
function setBusinessPoint(lat, lon, note) {
  $('latitude').value = Number(lat).toFixed(6);
  $('longitude').value = Number(lon).toFixed(6);
  saveDraft('trader');
  if (businessMap && typeof L !== 'undefined') {
    if (businessMarker) businessMarker.setLatLng([lat, lon]);
    else businessMarker = L.marker([lat, lon]).addTo(businessMap);
    businessMap.setView([lat, lon], Math.max(businessMap.getZoom(), 16));
  }
  if (note) mapStatus(note);
}
async function reverseGeocode(lat, lon) {
  const seq = ++geocodeSeq;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    const r = await fetch('https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=' + encodeURIComponent(lat) + '&lon=' + encodeURIComponent(lon) + '&accept-language=ar',
      { headers: { Accept: 'application/json' }, signal: ctrl.signal }).finally(() => clearTimeout(timer));
    if (seq !== geocodeSeq || !r.ok) return;
    const data = await r.json();
    if (seq !== geocodeSeq) return;
    const name = data && data.display_name ? String(data.display_name).slice(0, 120) : '';
    if (name && !$('businessLocation').value.trim()) {
      $('businessLocation').value = name;
      saveDraft('trader');
      mapStatus('حُددت النقطة ومُلئ مكان النشاط من الخريطة؛ عدّله إن لم يطابق عنوانك.');
    }
  } catch (_) { /* العنوان النصي يبقى يدويًا */ }
}
function initMapSoon() {
  requestAnimationFrame(() => ensureLeaflet().then(initBusinessMap).catch(showMapFallback));
}
function showMapFallback() {
  $('businessMap').classList.add('hidden');
  $('mapRetryBtn').classList.remove('hidden');
  mapStatus('تعذر تحميل الخريطة. استعمل زر موقعي الحالي أو اكتب الإحداثيات يدويًا، أو أعد تحميل الخريطة.');
}
$('mapRetryBtn').addEventListener('click', () => {
  $('businessMap').classList.remove('hidden');
  $('mapRetryBtn').classList.add('hidden');
  initMapSoon();
});
function initBusinessMap() {
  if (businessMap) { setTimeout(() => businessMap.invalidateSize(), 200); return; }
  const lat = Number($('latitude').value), lon = Number($('longitude').value);
  const hasPoint = $('latitude').value !== '' && isFinite(lat) && isFinite(lon) && !(lat === 0 && lon === 0);
  businessMap = L.map('businessMap').setView(hasPoint ? [lat, lon] : [27, 17], hasPoint ? 13 : 6);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap contributors' }).addTo(businessMap);
  if (hasPoint) businessMarker = L.marker([lat, lon]).addTo(businessMap);
  businessMap.on('click', e => {
    if (businessMap.getZoom() < 10) { businessMap.setView(e.latlng, 11); mapStatus('قرّب الخريطة أكثر ثم اضغط نقطة نشاطك بدقة.'); return; }
    setBusinessPoint(e.latlng.lat, e.latlng.lng, 'حُددت نقطة نشاطك على الخريطة ومُلئت الإحداثيات.');
    reverseGeocode(e.latlng.lat, e.latlng.lng);
  });
  setTimeout(() => businessMap.invalidateSize(), 300);
  mapStatus('اضغط على الخريطة لتحديد نقطة نشاطك، أو استعمل زر موقعي الحالي، أو اكتب الإحداثيات يدويًا.');
}
window.addEventListener('resize', () => { if (businessMap) businessMap.invalidateSize(); });

/* ---------- شاحنات السائق المكتمل (نفس عقود Firestore الحالية) ---------- */
let trucksCache = [], editingTruckId = null;
async function loadTrucks() {
  const status = $('trucksStatus').querySelector('small');
  status.textContent = 'جارٍ تحميل شاحناتك…';
  $('trucksRetryBtn').classList.add('hidden');
  try {
    const snap = await withTimeout(db.collection('trucks').where('driver_id', '==', currentUser.uid).get(), 15000);
    trucksCache = [];
    snap.forEach(doc => trucksCache.push({ id: doc.id, ...doc.data() }));
    renderTrucks();
    status.textContent = trucksCache.length ? '' : 'لا توجد شاحنات مسجلة بعد.';
  } catch (_) {
    status.textContent = 'تعذر تحميل شاحناتك. راجع الاتصال ثم أعد التحميل.';
    $('trucksRetryBtn').classList.remove('hidden');
  }
}
$('trucksRetryBtn').addEventListener('click', loadTrucks);
function truckOnTrip(t) { return !!(t && (t.is_on_trip || t.on_trip || t.current_trip_id || t.active_trip_id || t.trip_id || t.status === 'on_trip' || t.status === 'in_trip' || t.trip_status === 'active' || t.trip_status === 'on_trip')); }
function renderTrucks() {
  $('trucksList').innerHTML = trucksCache.map(t => {
    const st = t.status === 'verified' ? ['موثّقة', 'verified'] : t.status === 'rejected' ? ['مرفوضة', 'rejected'] : ['قيد المراجعة', 'pending'];
    return '<div class="truck-card"><h4>' + esc(t.name || 'شاحنة') + '</h4>' +
      '<span class="truck-badge ' + st[1] + '">' + st[0] + '</span>' +
      '<p>اللوحة: ' + esc(t.plate_number || '—') + ' · نوع المقطورة: ' + esc(t.trailer_type_name || t.trailer_type_other || '—') +
      ' · أقصى حمولة: ' + esc(t.max_payload_kg ?? '—') + ' كجم</p>' +
      (t.status === 'rejected' && t.rejection_reason ? '<p>سبب الرفض: ' + esc(t.rejection_reason) + '</p>' : '') +
      '<div class="actions"><button class="btn btn-outline" type="button" data-truck-act="rename" data-truck-id="' + esc(t.id) + '">تغيير الاسم</button>' +
      (st[1] !== 'verified' ? '<button class="btn btn-outline" type="button" data-truck-act="edit" data-truck-id="' + esc(t.id) + '">تعديل وإعادة تقديم</button>' : '') +
      ((t.status !== 'verified' && trucksCache.length > 1 && !truckOnTrip(t)) ? '<button class="btn btn-outline" type="button" data-truck-act="delete" data-truck-id="' + esc(t.id) + '">حذف الشاحنة</button>' : '') + '</div></div>';
  }).join('');
}
$('trucksList').addEventListener('click', async e => {
  const btn = e.target.closest('[data-truck-act]');
  if (!btn) return;
  const t = trucksCache.find(x => x.id === btn.dataset.truckId);
  if (!t) return;
  try {
    if (btn.dataset.truckAct === 'rename') {
      const name = window.prompt('اسم الشاحنة', t.name || '');
      if (name && name.trim()) {
        await db.collection('trucks').doc(t.id).update({ name: name.trim(), updated_at: firebase.firestore.FieldValue.serverTimestamp() });
        await loadTrucks();
      }
    } else if (btn.dataset.truckAct === 'delete') {
        if (t.status === 'verified') throw new Error('لا يمكن حذف شاحنة موثقة من الموقع. تواصل مع الإدارة.');
        if (trucksCache.length <= 1) throw new Error('لا يمكن حذف شاحنتك الوحيدة.');
        if (truckOnTrip(t)) throw new Error('لا يمكن حذف شاحنة في رحلة.');
      if (!window.confirm('حذف هذه الشاحنة؟ يمكنك إضافتها من جديد بعد الحذف.')) return;
      const batch = db.batch();
      batch.delete(db.collection('trucks').doc(t.id));
      let plateOwned = false; let plateDocId = null; try { plateDocId = validPlate(t.plate_number); } catch (_) { plateDocId = t.plate_number || null; } if (plateDocId) { const ps = await db.collection('plate_numbers').doc(plateDocId).get(); const p = ps.exists ? ps.data() || {} : {}; plateOwned = ps.exists && p.driver_id === currentUser.uid && (!p.truck_id || p.truck_id === t.id); }
        const nextTruck = trucksCache.find(x => x.id !== t.id && x.status === 'verified'); if (currentData && currentData.active_truck_id === t.id) batch.update(db.collection('users').doc(currentUser.uid), { active_truck_id: nextTruck ? nextTruck.id : null, updated_at: firebase.firestore.FieldValue.serverTimestamp() });
        if (plateOwned) batch.delete(db.collection('plate_numbers').doc(plateDocId));
      await batch.commit();
      if (currentData && currentData.active_truck_id === t.id) currentData = { ...currentData, active_truck_id: nextTruck ? nextTruck.id : null };
        message('حُذفت الشاحنة.', 'success');
      await loadTrucks();
    } else if (btn.dataset.truckAct === 'edit') {
      editingTruckId = t.id;
      $('addTruckTitle').textContent = 'تعديل الشاحنة وإعادة تقديمها';
      $('aTruckName').value = t.name || '';
      $('aPlateNumber').value = t.plate_number || '';
      $('aMaxPayload').value = t.max_payload_kg ? t.max_payload_kg / 1000 : '';
      await fillTruckTypeOptions($('aTrailerType'), $('aTruckTypesStatus'));
      const sel = $('aTrailerType');
      if (t.trailer_type_id && [...sel.options].some(o => o.value === t.trailer_type_id)) { sel.value = t.trailer_type_id; $('aOtherType').value = ''; }
      else { sel.value = 'other'; $('aOtherType').value = t.trailer_type_other || t.trailer_type_name || ''; }
      $('aOtherTypeField').classList.toggle('hidden', sel.value !== 'other');
      $('aOwnership').checked = true;
      $('addTruckForm').classList.remove('hidden');
      $('addTruckForm').scrollIntoView({ behavior: 'smooth' });
      message('عدّل بيانات الشاحنة ثم احفظ لإعادة تقديمها للمراجعة. الصور اختيارية عند التعديل إن لم تتغير.', 'info');
    }
  } catch (_) { message('تعذر تنفيذ العملية على الشاحنة. حاول مرة أخرى.', 'error'); }
});
async function fillTruckTypeOptions(select, statusEl) {
  if (select.options.length > 1) return;
  statusEl.textContent = 'جارٍ تحميل أنواع المقطورات…';
  try {
    const snap = await withTimeout(db.collection('truckTypes').get(), 15000);
    const names = [];
    snap.forEach(doc => { const d = doc.data(); if (d.name) names.push({ id: doc.id, name: d.name }); });
    select.innerHTML = '<option value="">اختر نوع المقطورة</option>' +
      names.map(n => '<option value="' + esc(n.id) + '">' + esc(n.name) + '</option>').join('') +
      '<option value="other">أخرى</option>';
    statusEl.textContent = '';
  } catch (_) {
    select.innerHTML = '<option value="">تعذر تحميل الأنواع</option><option value="other">أخرى</option>';
    statusEl.textContent = 'تعذر تحميل الأنواع؛ اختر «أخرى» واكتب النوع.';
  }
}
$('addTruckBtn').addEventListener('click', async () => {
  editingTruckId = null;
  $('addTruckTitle').textContent = 'إضافة شاحنة';
  ['aTruckName','aPlateNumber','aMaxPayload','aOtherType'].forEach(id => { $(id).value = ''; });
  ['aBookletFile','aTruckFile','aTrailerFile'].forEach(id => { $(id).value = ''; });
  $('aOwnership').checked = false;
  await fillTruckTypeOptions($('aTrailerType'), $('aTruckTypesStatus'));
  $('aTrailerType').value = '';
  $('aOtherTypeField').classList.add('hidden');
  $('addTruckForm').classList.remove('hidden');
  $('addTruckForm').scrollIntoView({ behavior: 'smooth' });
});
$('aTrailerType').addEventListener('change', e => $('aOtherTypeField').classList.toggle('hidden', e.target.value !== 'other'));
$('cancelTruckBtn').addEventListener('click', () => { editingTruckId = null; $('addTruckForm').classList.add('hidden'); });
$('addTruckForm').addEventListener('submit', async e => {
  e.preventDefault();
  const btn = $('saveTruckBtn'), original = btn.textContent;
  btn.disabled = true;
  try {
    const old = trucksCache.find(t => t.id === editingTruckId) || null;
    const name = $('aTruckName').value.trim();
    if (name.length < 2 || name.length > 60) throw new Error('اكتب اسمًا للشاحنة، من حرفين إلى 80 حرفًا.');
    const type = $('aTrailerType').value;
    if (!type) throw new Error('اختر نوع المقطورة.');
    const other = $('aOtherType').value.trim();
    if (type === 'other' && (other.length < 2 || other.length > 60)) throw new Error('اكتب نوع المقطورة عند اختيار «أخرى».');
    const plate = validPlate($('aPlateNumber').value);
    const payload = Number(String($('aMaxPayload').value).replace(',', '.'));
    if (!isFinite(payload) || payload < 0.1 || payload > 100) throw new Error('الحمولة القصوى يجب أن تكون بين 0.1 و100 طن.');
    if (!$('aOwnership').checked) throw new Error('أكّد ملكية الشاحنة أو التفويض بالاستفادة منها.');
    const booklet = fileOf('aBookletFile', !old, 'صورة الكتيب');
    const truckPhoto = fileOf('aTruckFile', !old, 'صورة الشاحنة');
    const trailerPhoto = fileOf('aTrailerFile', !old, 'صورة المقطورة');
    btn.textContent = 'جارٍ رفع صور الشاحنة…';
    const bookletImg = booklet ? await uploadImage(booklet, 'truck_booklet') : { url: old.booklet_photo_url, upload_id: cleanUploadId(old.booklet_photo_upload_id) };
    const truckImg = truckPhoto ? await uploadImage(truckPhoto, 'truck_photo') : { url: old.truck_photo_url, upload_id: cleanUploadId(old.truck_photo_upload_id) };
    const trailerImg = trailerPhoto ? await uploadImage(trailerPhoto, 'trailer_photo') : { url: old.trailer_photo_url, upload_id: cleanUploadId(old.trailer_photo_upload_id) };
    btn.textContent = 'جارٍ حفظ الشاحنة…';
    const ref = editingTruckId ? db.collection('trucks').doc(editingTruckId) : db.collection('trucks').doc();
    await db.runTransaction(async tx => { const plateSnap = await tx.get(db.collection('plate_numbers').doc(plate));
    if (plateSnap.exists) { const p = plateSnap.data() || {}; if (p.driver_id !== currentUser.uid) throw new Error('رقم اللوحة محجوز لشاحنة أخرى. تحقق من الرقم أو تواصل مع الإدارة.'); }
    if (plateSnap.exists) { const p2 = plateSnap.data() || {}; if (p2.driver_id === currentUser.uid && p2.truck_id && p2.truck_id !== ref.id) { const otherSnap = await tx.get(db.collection('trucks').doc(p2.truck_id)); const od = otherSnap.exists ? otherSnap.data() || {} : null; if (od && od.driver_id === currentUser.uid && od.plate_number === plate) throw new Error('plate-reserved-other-truck'); } } let oldPlateOwned = false;
    if (old && old.plate_number && old.plate_number !== plate) { const os = await tx.get(db.collection('plate_numbers').doc(old.plate_number)); const op = os.exists ? os.data() || {} : {}; oldPlateOwned = os.exists && op.driver_id === currentUser.uid && (!op.truck_id || op.truck_id === ref.id); }
    const batch = tx; const truckData = {
      driver_id: currentUser.uid, name, trailer_type_id: type,
      trailer_type_name: type === 'other' ? null : ($('aTrailerType').selectedOptions[0]?.textContent || null),
      trailer_type_other: type === 'other' ? other : null,
      plate_number: plate, max_payload_kg: Math.round(payload * 1000),
      booklet_photo_url: bookletImg.url, booklet_photo_upload_id: bookletImg.upload_id, truck_photo_url: truckImg.url, truck_photo_upload_id: truckImg.upload_id, trailer_photo_url: trailerImg.url, trailer_photo_upload_id: trailerImg.upload_id,
      ownership_confirmed: true, status: 'pending', rejection_reason: null,
      created_at: old && old.created_at ? old.created_at : firebase.firestore.FieldValue.serverTimestamp(),
      updated_at: firebase.firestore.FieldValue.serverTimestamp()
    };
    batch.set(ref, truckData, { merge: true }); batch.set(db.collection('plate_numbers').doc(plate), { driver_id: currentUser.uid, truck_id: ref.id, created_at: plateSnap.exists && plateSnap.data().created_at ? plateSnap.data().created_at : firebase.firestore.FieldValue.serverTimestamp(), updated_at: firebase.firestore.FieldValue.serverTimestamp() }, { merge: true });
    if (oldPlateOwned) batch.delete(db.collection('plate_numbers').doc(old.plate_number));
  });
    editingTruckId = null;
    $('addTruckForm').classList.add('hidden');
    clearUploadCache(currentUser.uid); message('حُفظت الشاحنة وأُرسلت للمراجعة.', 'success'); await syncUserAccess();
    await loadTrucks();
  } catch (err) { invalidateUploadCacheOnLinkError(err, currentUser && currentUser.uid); message(safeError(err, 'تعذر حفظ الشاحنة. راجع الحقول وأعد المحاولة.'), 'error'); }
  finally { btn.disabled = false; btn.textContent = original; }
});

/* ---------- بدء ---------- */
syncAuthMode();
showLoading();
let routing = false, queued = undefined, freshSignIn = false;
async function runRouting(user) {
  routing = true;
  try { await withTimeout(route(), 30000, 'انتهت مهلة تحميل ملف الحساب. راجع الإنترنت ثم أعد المحاولة.'); }
  catch (e) {
    if (!views.loading.classList.contains('hidden')) {
      $('loadingSpinner').classList.add('hidden');
      $('loadingText').textContent = 'تعذر تحميل ملف حسابك.';
      $('loadingError').classList.remove('hidden');
      message(safeError(e, 'تعذر تحميل ملف الحساب. أعد المحاولة، أو سجّل الخروج ثم أعد الدخول.'), 'error');
    }
  } finally {
    routing = false;
    if (queued !== undefined) { const next = queued; queued = undefined; if (freshSignIn || (next && next.uid) !== (auth.currentUser && auth.currentUser.uid)) runRouting(next || auth.currentUser); }
  }
}
auth.onAuthStateChanged(user => { if (routing) { queued = user; return; } runRouting(user); });
