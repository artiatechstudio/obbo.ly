// حذف حساب OBBO من الموقع — المنطق نفسه في التطبيق
// (AuthService.deleteAccount): منع الحذف مع شحنة جارية، إعادة
// إثبات الهوية عبر Google، حذف الشاحنات والملف وحساب الدخول.
// المحفظة وحركاتها تبقى سجلاً مالياً لدى الإدارة ولا تُحذف هنا.

import {
  auth,
  db,
  rtdb,
  googleProvider,
  signInWithPopup,
  reauthenticateWithPopup,
  onAuthStateChanged,
  signOut,
  deleteUser,
  doc,
  collection,
  getDoc,
  getDocs,
  deleteDoc,
  query,
  where,
  ref,
  rtdbQuery,
  orderByChild,
  equalTo,
  rtdbGet,
  arabicAuthError,
} from './firebase-app.js';

const $ = (id) => document.getElementById(id);
let currentUser = null;
let busy = false;

function showError(message) {
  const el = $('deleteError');
  el.textContent = message || '';
  el.classList.toggle('show', Boolean(message));
}

async function render() {
  showError('');
  $('deleteSuccess').hidden = true;
  if (!currentUser) {
    $('deleteState').textContent =
      'سجّل الدخول بحساب Google المرتبط بحسابك في OBBO لتنفيذ الحذف.';
    $('deleteAccountLine').hidden = true;
    $('deleteGoogleBtn').hidden = false;
    $('deleteConfirmRow').hidden = true;
    $('deleteBtn').hidden = true;
    $('deleteLogoutRow').hidden = true;
    return;
  }
  $('deleteGoogleBtn').hidden = true;
  $('deleteLogoutRow').hidden = false;
  let typeLabel = '';
  try {
    const snapshot = await getDoc(doc(db, 'users', currentUser.uid));
    if (snapshot.exists()) {
      const type = snapshot.data().user_type;
      typeLabel = type === 'driver' ? 'سائق' : type === 'trader' ? 'تاجر' : '';
    }
  } catch (_) {
    // عرض نوع الحساب توضيحي فقط؛ الحذف نفسه يعيد التحقق.
  }
  $('deleteState').textContent = 'أنت مسجل الدخول بالحساب التالي:';
  $('deleteAccountLine').hidden = false;
  $('deleteAccountLine').textContent = `الحساب: ${currentUser.email || ''}${
    typeLabel ? ` — نوع الحساب: ${typeLabel}` : ''
  }`;
  $('deleteConfirmRow').hidden = false;
  $('deleteBtn').hidden = false;
}

$('deleteGoogleBtn').addEventListener('click', async () => {
  showError('');
  $('deleteGoogleBtn').disabled = true;
  try {
    const result = await signInWithPopup(auth, googleProvider);
    currentUser = result.user;
    await render();
  } catch (error) {
    showError(arabicAuthError(error));
  } finally {
    $('deleteGoogleBtn').disabled = false;
  }
});

$('deleteLogoutBtn').addEventListener('click', async () => {
  try {
    await signOut(auth);
  } catch (_) {
    // الخروج المحلي يتم حتى عند تعذر الاتصال.
  }
  currentUser = null;
  await render();
});

async function hasActiveShipment(uid) {
  for (const field of ['driver_id', 'trader_id']) {
    const snapshot = await rtdbGet(
      rtdbQuery(ref(rtdb, 'orders'), orderByChild(field), equalTo(uid)),
    );
    const value = snapshot.val();
    if (value && typeof value === 'object') {
      for (const entry of Object.values(value)) {
        if (
          entry &&
          (entry.status === 'accepted' ||
            entry.status === 'shipping' ||
            entry.status === 'on_road')
        ) {
          return true;
        }
      }
    }
  }
  return false;
}

$('deleteBtn').addEventListener('click', async () => {
  if (busy || !currentUser) return;
  showError('');
  if (!$('deleteConfirmCheck').checked) {
    showError('أكّد فهمك لنتائج الحذف أولاً');
    return;
  }
  busy = true;
  const btn = $('deleteBtn');
  btn.disabled = true;
  btn.textContent = 'جارٍ الحذف…';
  const user = currentUser;
  try {
    if (await hasActiveShipment(user.uid)) {
      showError('لديك شحنة جارية الآن. أكملها أو ألغها أولاً ثم احذف حسابك.');
      return;
    }
    // إعادة إثبات الهوية بحساب Google نفسه المرتبط بالحساب.
    const expectedEmail = (
      (user.providerData.find((p) => p.providerId === 'google.com') || {})
        .email || ''
    ).toLowerCase();
    const reauth = await reauthenticateWithPopup(user, googleProvider);
    const actualEmail = (reauth.user.email || '').toLowerCase();
    if (!expectedEmail || actualEmail !== expectedEmail) {
      showError('اختر حساب Google المرتبط بهذا الحساب');
      return;
    }
    // حذف شاحنات السائق (إن وجدت) ثم ملف المستخدم ثم حساب الدخول.
    const trucks = await getDocs(
      query(collection(db, 'trucks'), where('driver_id', '==', user.uid)),
    );
    for (const truck of trucks.docs) {
      await deleteDoc(truck.ref);
    }
    await deleteDoc(doc(db, 'users', user.uid));
    await deleteUser(user);
    currentUser = null;
    $('deleteState').textContent = '';
    $('deleteAccountLine').hidden = true;
    $('deleteConfirmRow').hidden = true;
    $('deleteBtn').hidden = true;
    $('deleteLogoutRow').hidden = true;
    $('deleteGoogleBtn').hidden = true;
    const success = $('deleteSuccess');
    success.hidden = false;
    success.textContent =
      'حُذف حسابك وبياناتك نهائياً. السجلات المالية وسجلات الرحلات المكتملة يُحتفظ بها كما هو موضح في هذه الصفحة.';
  } catch (error) {
    showError(
      error && error.code
        ? arabicAuthError(error)
        : 'تعذّر حذف الحساب، حاول مرة أخرى',
    );
  } finally {
    busy = false;
    btn.disabled = false;
    btn.textContent = 'حذف حسابي نهائياً';
  }
});

onAuthStateChanged(auth, async (user) => {
  currentUser = user;
  await render();
});
