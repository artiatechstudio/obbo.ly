// التسجيل المسبق في OBBO — نفس نموذج التطبيق وحقوله وحالاته.
// الحساب حقيقي في مشروع Firebase نفسه: مستند users/{uid} بنفس
// الحقول وحالة pending، وشاحنة السائق في trucks، ومراجعتهما في
// لوحة تحكم المشرفين الموجودة. لا حسابات منفصلة للموقع.

import {
  auth,
  db,
  googleProvider,
  signInWithPopup,
  onAuthStateChanged,
  signOut,
  doc,
  collection,
  getDoc,
  getDocs,
  runTransaction,
  writeBatch,
  serverTimestamp,
  Timestamp,
  arabicAuthError,
  normalizePhone,
  IMAGE_UPLOAD_ENDPOINT,
} from './firebase-app.js';

const $ = (id) => document.getElementById(id);
const steps = {
  type: $('stepType'),
  driver: $('stepDriver'),
  trader: $('stepTrader'),
  done: $('stepDone'),
};

let currentUser = null;
let selectedType = null;
let trailerTypes = [];
let truckDocId = null; // يُولَّد مرة واحدة فيُعاد استعماله عند إعادة المحاولة
const photos = {}; // مفتاح الصورة ← ملف مختار
let businessPoint = null; // { lat, lng }
let map = null;
let mapMarker = null;

function showStep(name) {
  for (const [key, el] of Object.entries(steps)) el.hidden = key !== name;
  window.scrollTo({ top: 0 });
}

function showFormError(id, message) {
  const el = $(id);
  el.textContent = message || '';
  el.classList.toggle('show', Boolean(message));
}

function setFieldError(key, message) {
  const wrap = document.querySelector(`[data-field="${key}"]`);
  if (!wrap) return;
  wrap.classList.toggle('invalid', Boolean(message));
  const errorEl = wrap.querySelector('.error');
  if (errorEl) errorEl.textContent = message || '';
}

function setPhotoError(key, message) {
  const wrap = document.querySelector(`[data-photo="${key}"]`);
  if (!wrap) return;
  wrap.classList.toggle('invalid', Boolean(message));
  const errorEl = wrap.querySelector('.error');
  if (errorEl) errorEl.textContent = message || '';
}

function accountLine(user, typeLabel) {
  const email = user && user.email ? user.email : '';
  return `الحساب: ${email}${typeLabel ? ` — نوع الحساب: ${typeLabel}` : ''}`;
}

// ---------- اختيار نوع الحساب ----------
document.querySelectorAll('.type-card').forEach((card) => {
  card.addEventListener('click', () => {
    selectedType = card.dataset.type;
    document.querySelectorAll('.type-card').forEach((c) => {
      const active = c === card;
      c.classList.toggle('selected', active);
      c.setAttribute('aria-checked', active ? 'true' : 'false');
    });
    showFormError('typeError', '');
  });
});

// ---------- حقول الصور: كاميرا أو معرض ----------
document.querySelectorAll('[data-photo]').forEach((wrap) => {
  const key = wrap.dataset.photo;
  const box = wrap.querySelector('.photo-box');
  const capture = key === 'face' ? 'user' : 'environment';

  const cameraInput = document.createElement('input');
  cameraInput.type = 'file';
  cameraInput.accept = 'image/*';
  cameraInput.setAttribute('capture', capture);
  cameraInput.hidden = true;

  const galleryInput = document.createElement('input');
  galleryInput.type = 'file';
  galleryInput.accept = 'image/*';
  galleryInput.hidden = true;

  const placeholder = document.createElement('div');
  placeholder.textContent = 'اضغط لإضافة الصورة';

  const preview = document.createElement('img');
  preview.className = 'preview';
  preview.alt = 'معاينة الصورة المختارة';
  preview.hidden = true;

  const actions = document.createElement('div');
  actions.className = 'photo-actions';
  const cameraBtn = document.createElement('button');
  cameraBtn.type = 'button';
  cameraBtn.className = 'small-btn';
  cameraBtn.textContent = 'التقاط بالكاميرا';
  cameraBtn.addEventListener('click', () => cameraInput.click());
  const galleryBtn = document.createElement('button');
  galleryBtn.type = 'button';
  galleryBtn.className = 'small-btn alt';
  galleryBtn.textContent = 'اختيار من المعرض';
  galleryBtn.addEventListener('click', () => galleryInput.click());
  const removeBtn = document.createElement('button');
  removeBtn.type = 'button';
  removeBtn.className = 'small-btn alt';
  removeBtn.textContent = 'إزالة الصورة';
  removeBtn.hidden = true;
  actions.append(cameraBtn, galleryBtn, removeBtn);

  box.append(placeholder, preview, actions, cameraInput, galleryInput);

  function onPick(input) {
    const file = input.files && input.files[0];
    input.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setPhotoError(key, 'اختر ملف صورة صحيحاً');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setPhotoError(key, 'حجم الصورة كبير جداً، اختر صورة أصغر');
      return;
    }
    photos[key] = file;
    preview.src = URL.createObjectURL(file);
    preview.hidden = false;
    placeholder.hidden = true;
    removeBtn.hidden = false;
    setPhotoError(key, '');
  }
  cameraInput.addEventListener('change', () => onPick(cameraInput));
  galleryInput.addEventListener('change', () => onPick(galleryInput));
  removeBtn.addEventListener('click', () => {
    delete photos[key];
    preview.hidden = true;
    preview.removeAttribute('src');
    placeholder.hidden = false;
    removeBtn.hidden = true;
  });
});

// ضغط الصورة قبل الرفع كما في التطبيق: عرض أقصاه 1600 وجودة 85.
async function compressImage(file) {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.type === 'image/jpeg') return file;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.85),
    );
    return blob || file;
  } catch (_) {
    return file;
  }
}

// رفع الصورة عبر الدالة الوسيطة فقط — الموقع لا يحمل أي مفتاح رفع.
// عقد الوسيط موثق في proxy/README.md: POST بصيغة multipart فيه
// الحقلان file وkind، وترويسة Authorization: Bearer <رمز الدخول>،
// والرد JSON فيه { "url": "https://…" }.
async function uploadPhoto(file, kind) {
  if (!IMAGE_UPLOAD_ENDPOINT) {
    throw new Error(
      'رفع الصور غير مفعّل بعد على هذا الموقع، فلا يمكن إتمام التسجيل الآن. حاول لاحقاً أو سجّل من التطبيق عند إطلاقه.',
    );
  }
  const token = await currentUser.getIdToken();
  const body = new FormData();
  body.append('file', await compressImage(file), `${kind}.jpg`);
  body.append('kind', kind);
  let response;
  try {
    response = await fetch(IMAGE_UPLOAD_ENDPOINT, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body,
    });
  } catch (_) {
    throw new Error('تعذّر رفع الصورة، تحقق من الاتصال وحاول مرة أخرى');
  }
  let data = null;
  try {
    data = await response.json();
  } catch (_) {
    data = null;
  }
  if (!response.ok || !data || typeof data.url !== 'string' || !data.url.startsWith('https://')) {
    throw new Error('تعذّر رفع الصورة، حاول مرة أخرى');
  }
  return data.url;
}

// ---------- بدء التسجيل: مسودة الدور (كما في UserService) ----------
async function beginOnboarding(userType) {
  const user = currentUser;
  if (!user) return 'سجّل الدخول عبر Google أولاً';
  if (userType !== 'driver' && userType !== 'trader') {
    return 'نوع الحساب غير صحيح';
  }
  const ref = doc(db, 'users', user.uid);
  try {
    return await runTransaction(db, async (transaction) => {
      const snapshot = await transaction.get(ref);
      const data = snapshot.exists() ? snapshot.data() : null;
      if (data && data.status === 'suspended') {
        return 'هذا الحساب موقوف، تواصل مع الدعم.';
      }
      const existingType = data ? data.user_type : null;
      if (existingType === 'driver' || existingType === 'trader') {
        if (existingType !== userType) {
          return 'نوع الحساب لهذا المستخدم محدد مسبقاً.';
        }
        return null;
      }
      const googleEmail =
        (user.providerData.find((p) => p.providerId === 'google.com') || {})
          .email ||
        user.email ||
        '';
      if (!snapshot.exists()) {
        transaction.set(ref, {
          uid: user.uid,
          email: googleEmail,
          user_type: userType,
          status: 'pending',
          is_complete: false,
          created_at: serverTimestamp(),
        });
      } else {
        transaction.update(ref, {
          user_type: userType,
          status: 'pending',
          is_complete: false,
        });
      }
      return null;
    });
  } catch (_) {
    return 'تعذّر حفظ اختيار نوع الحساب، تحقق من الاتصال وحاول مرة أخرى';
  }
}

// ---------- التوجيه حسب حالة الحساب ----------
const STATUS_LABELS = {
  pending: 'بانتظار مراجعة المشرفين',
  verified: 'حساب موثق',
  rejected: 'رُفض التوثيق — راجع بياناتك من التطبيق',
  suspended: 'حساب موقوف',
};

async function routeAfterAuth() {
  if (!currentUser) {
    $('googleBtnText').textContent = 'المتابعة باستخدام Google';
    $('typeLogoutRow').hidden = true;
    showStep('type');
    return;
  }
  let data = null;
  try {
    const snapshot = await getDoc(doc(db, 'users', currentUser.uid));
    data = snapshot.exists() ? snapshot.data() : null;
  } catch (_) {
    showFormError(
      'typeError',
      'تعذّر تحميل بيانات الحساب. تحقق من اتصال الإنترنت وأعد المحاولة.',
    );
    showStep('type');
    return;
  }

  const type = data ? data.user_type : null;
  const typeLabel = type === 'driver' ? 'سائق' : type === 'trader' ? 'تاجر' : '';

  if (data && data.status === 'suspended') {
    $('doneTitle').textContent = 'هذا الحساب موقوف';
    $('doneText').textContent = 'هذا الحساب موقوف، تواصل مع الدعم.';
    $('doneStatus').textContent = STATUS_LABELS.suspended;
    $('doneAccountLine').textContent = accountLine(currentUser, typeLabel);
    showStep('done');
    return;
  }

  if (data && data.is_complete === true) {
    $('doneTitle').textContent = 'حسابك مسجل في OBBO';
    $('doneText').textContent =
      data.status === 'verified'
        ? 'حسابك موثق وجاهز. عند إطلاق التطبيق ستدخل بنفس حساب Google هذا.'
        : 'بياناتك مكتملة وبانتظار مراجعة المشرفين من لوحة التحكم. عند إطلاق التطبيق ستدخل بنفس حساب Google هذا.';
    $('doneStatus').textContent =
      STATUS_LABELS[data.status] || STATUS_LABELS.pending;
    $('doneAccountLine').textContent = accountLine(currentUser, typeLabel);
    showStep('done');
    return;
  }

  if (type === 'driver' || type === 'trader') {
    const phone = data.phone && normalizePhone(data.phone) ? data.phone : '';
    if (type === 'driver') {
      $('driverAccountLine').textContent = accountLine(currentUser, typeLabel);
      if (phone && !$('d_phone').value) $('d_phone').value = phone;
      showStep('driver');
      loadTrailerTypes();
    } else {
      $('traderAccountLine').textContent = accountLine(currentUser, typeLabel);
      if (phone && !$('tr_phone').value) $('tr_phone').value = phone;
      showStep('trader');
      initBusinessMap();
    }
    return;
  }

  // مسجل عبر Google ولا دور له بعد: يختار النوع ثم يتابع.
  $('googleBtnText').textContent = 'متابعة';
  $('typeLogoutRow').hidden = false;
  showStep('type');
}

$('googleBtn').addEventListener('click', async () => {
  showFormError('typeError', '');
  if (!selectedType) {
    showFormError('typeError', 'اختر نوع الحساب للمتابعة');
    return;
  }
  if (!$('agreeCheck').checked) {
    showFormError('typeError', 'وافق على شروط الاستخدام وسياسة الخصوصية للمتابعة');
    return;
  }
  const btn = $('googleBtn');
  btn.disabled = true;
  try {
    if (!currentUser) {
      const result = await signInWithPopup(auth, googleProvider);
      currentUser = result.user;
    }
    // الموجود يدخل بحالته الحالية، والجديد تُنشأ له مسودة الدور.
    const snapshot = await getDoc(doc(db, 'users', currentUser.uid));
    const data = snapshot.exists() ? snapshot.data() : null;
    const existingType = data ? data.user_type : null;
    if (existingType !== 'driver' && existingType !== 'trader') {
      const error = await beginOnboarding(selectedType);
      if (error) {
        showFormError('typeError', error);
        return;
      }
    }
    await routeAfterAuth();
  } catch (error) {
    showFormError('typeError', arabicAuthError(error));
  } finally {
    btn.disabled = false;
  }
});

async function logout() {
  try {
    await signOut(auth);
  } catch (_) {
    // الخروج المحلي يتم حتى عند تعذر الاتصال.
  }
  currentUser = null;
  selectedType = null;
  document.querySelectorAll('.type-card').forEach((c) => {
    c.classList.remove('selected');
    c.setAttribute('aria-checked', 'false');
  });
  await routeAfterAuth();
}
$('typeLogoutBtn').addEventListener('click', logout);
document.querySelectorAll('[data-logout]').forEach((btn) =>
  btn.addEventListener('click', logout),
);

onAuthStateChanged(auth, async (user) => {
  currentUser = user;
  await routeAfterAuth();
});

// ---------- أنواع المقطورات من مجموعة truckTypes كما في التطبيق ----------
async function loadTrailerTypes() {
  const select = $('t_trailer_type');
  try {
    const snapshot = await getDocs(collection(db, 'truckTypes'));
    trailerTypes = snapshot.docs
      .map((d) => ({ id: d.id, name: String(d.data().name || '').trim() }))
      .filter((t) => t.name);
  } catch (_) {
    trailerTypes = [];
    select.innerHTML = '<option value="">تعذّر تحميل أنواع المقطورات، حاول مرة أخرى</option>';
    return;
  }
  const previous = select.value;
  select.innerHTML = '';
  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = 'نوع المقطورة';
  select.appendChild(placeholder);
  for (const type of trailerTypes) {
    const option = document.createElement('option');
    option.value = type.id;
    option.textContent = type.name;
    select.appendChild(option);
  }
  const other = document.createElement('option');
  other.value = 'other';
  other.textContent = 'أخرى';
  select.appendChild(other);
  if (previous) select.value = previous;
  toggleTrailerOther();
}

function toggleTrailerOther() {
  $('trailerOtherWrap').hidden = $('t_trailer_type').value !== 'other';
}
$('t_trailer_type').addEventListener('change', toggleTrailerOther);

// ---------- خريطة مكان نشاط التاجر ----------
function setBusinessPoint(lat, lng, moveMap) {
  businessPoint = { lat, lng };
  $('tr_latitude').value = lat.toFixed(6);
  $('tr_longitude').value = lng.toFixed(6);
  $('pointHint').textContent = 'حُددت نقطة النشاط على الخريطة.';
  setFieldError('tr_business_point', '');
  if (map && window.L) {
    if (!mapMarker) {
      mapMarker = window.L.marker([lat, lng]).addTo(map);
    } else {
      mapMarker.setLatLng([lat, lng]);
    }
    if (moveMap) map.setView([lat, lng], Math.max(map.getZoom(), 14));
  }
}

function initBusinessMap() {
  if (map) {
    setTimeout(() => map.invalidateSize(), 50);
    return;
  }
  if (!window.L) {
    $('pointHint').textContent =
      'تعذّر تحميل الخريطة — أدخل إحداثيات مكان النشاط يدوياً من القسم أسفل الخريطة.';
    return;
  }
  // مركز ليبيا والتكبير نفسهما في منتقي نقاط الخريطة بالتطبيق.
  map = window.L.map('businessMap').setView([27.0, 17.0], 6);
  window.L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; مساهمو OpenStreetMap',
  }).addTo(map);
  map.on('click', (event) =>
    setBusinessPoint(event.latlng.lat, event.latlng.lng, false),
  );
  setTimeout(() => map.invalidateSize(), 50);
}

function onManualCoords() {
  const lat = parseFloat($('tr_latitude').value);
  const lng = parseFloat($('tr_longitude').value);
  if (Number.isFinite(lat) && Number.isFinite(lng)) {
    businessPoint = { lat, lng };
    $('pointHint').textContent = 'حُددت نقطة النشاط بالإحداثيات المدخلة.';
    if (map && window.L) {
      if (!mapMarker) mapMarker = window.L.marker([lat, lng]).addTo(map);
      else mapMarker.setLatLng([lat, lng]);
    }
  } else {
    businessPoint = null;
  }
}
$('tr_latitude').addEventListener('input', onManualCoords);
$('tr_longitude').addEventListener('input', onManualCoords);

// ---------- التحقق المشترك ----------
function validateWords(value, count, message) {
  const trimmed = value.trim();
  if (!trimmed) return 'هذا الحقل مطلوب';
  return trimmed.split(/\s+/).length === count ? '' : message;
}

function validatePhoneField(value) {
  if (!value.trim()) return 'رقم الهاتف مطلوب';
  return normalizePhone(value) ? '' : 'أدخل رقم هاتف صحيحاً';
}

async function guardIncompleteProfile(expectedType) {
  const snapshot = await getDoc(doc(db, 'users', currentUser.uid));
  const data = snapshot.exists() ? snapshot.data() : null;
  if (!data || data.user_type !== expectedType) {
    return 'ابدأ باختيار نوع الحساب قبل إكمال الملف.';
  }
  if (data.status === 'suspended') return 'هذا الحساب موقوف، تواصل مع الدعم.';
  if (data.status === 'verified') {
    return 'حسابك موثَّق أصلاً، ولا يمكن إعادة إكمال الملف أو استبدال وثائقه.';
  }
  if (data.is_complete === true) return 'ملفك مكتمل أصلاً، ولا يمكن إعادة إكماله.';
  return null;
}

function showDoneAfterSubmit(typeLabel) {
  $('doneTitle').textContent = 'تم استلام تسجيلك';
  $('doneText').textContent =
    'اكتملت بياناتك وهي الآن بانتظار مراجعة المشرفين من لوحة التحكم. عند إطلاق التطبيق ستدخل بنفس حساب Google هذا دون تسجيل جديد.';
  $('doneStatus').textContent = STATUS_LABELS.pending;
  $('doneAccountLine').textContent = accountLine(currentUser, typeLabel);
  showStep('done');
}

// ---------- إرسال نموذج السائق ----------
$('driverForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  showFormError('driverError', '');
  if (!currentUser) {
    showFormError('driverError', 'سجل دخولك أولاً');
    return;
  }

  const fullName = $('d_full_name').value;
  const birthValue = $('d_birth_date').value;
  const phoneRaw = $('d_phone').value;
  const truckName = $('t_name').value;
  const trailerTypeId = $('t_trailer_type').value;
  const trailerOther = $('t_trailer_other').value;
  const plate = $('t_plate').value;
  const ownership = $('t_ownership').checked;

  let valid = true;
  const check = (key, message) => {
    setFieldError(key, message);
    if (message) valid = false;
  };
  check('d_full_name', validateWords(fullName, 3, 'اكتب الاسم الثلاثي (ثلاث كلمات)'));
  let birthDate = null;
  if (!birthValue) {
    check('d_birth_date', 'تاريخ الميلاد مطلوب');
  } else {
    const [y, m, d] = birthValue.split('-').map(Number);
    birthDate = new Date(y, m - 1, d);
    const today = new Date();
    today.setHours(23, 59, 59, 999);
    check(
      'd_birth_date',
      birthDate.getFullYear() < 1940 || birthDate > today
        ? 'اختر تاريخ ميلاد صحيحاً'
        : '',
    );
  }
  check('d_phone', validatePhoneField(phoneRaw));
  check('t_name', truckName.trim() ? '' : 'يرجى إدخال اسم الشاحنة');
  check('t_trailer_type', trailerTypeId ? '' : 'يرجى اختيار نوع المقطورة');
  if (trailerTypeId === 'other') {
    check('t_trailer_other', trailerOther.trim() ? '' : 'يرجى كتابة نوع المقطورة');
  } else {
    setFieldError('t_trailer_other', '');
  }
  check('t_plate', plate.trim() ? '' : 'يرجى إدخال رقم اللوحة');
  check(
    't_ownership',
    ownership ? '' : 'يرجى تأكيد ملكية الشاحنة أو التفويض بالاستفادة منها',
  );
  const photoChecks = [
    ['face', 'صورة الوجه مطلوبة'],
    ['driver_license', 'صورة الرخصة مطلوبة'],
    ['booklet', 'يرجى رفع صورة الكتيب'],
    ['truck', 'يرجى رفع صورة الشاحنة'],
    ['trailer', 'يرجى رفع صورة المقطورة'],
  ];
  for (const [key, message] of photoChecks) {
    const missing = !photos[key];
    setPhotoError(key, missing ? message : '');
    if (missing) valid = false;
  }
  if (!valid) return;

  const submit = $('driverSubmit');
  submit.disabled = true;
  try {
    const guardError = await guardIncompleteProfile('driver');
    if (guardError) {
      showFormError('driverError', guardError);
      return;
    }

    submit.textContent = 'جارٍ رفع الصور…';
    const faceUrl = await uploadPhoto(photos.face, 'driver_face');
    const licenseUrl = await uploadPhoto(photos.driver_license, 'driver_license');
    const bookletUrl = await uploadPhoto(photos.booklet, 'truck_booklet');
    const truckUrl = await uploadPhoto(photos.truck, 'truck_photo');
    const trailerUrl = await uploadPhoto(photos.trailer, 'trailer_photo');

    submit.textContent = 'جارٍ الحفظ…';
    const userRef = doc(db, 'users', currentUser.uid);
    const userSnapshot = await getDoc(userRef);
    const userData = userSnapshot.exists() ? userSnapshot.data() : {};
    const walletRef = doc(db, 'wallets', currentUser.uid);
    const walletSnapshot = await getDoc(walletRef);

    if (!truckDocId) truckDocId = doc(collection(db, 'trucks')).id;
    const truckRef = doc(db, 'trucks', truckDocId);
    const typeName =
      trailerTypeId === 'other'
        ? null
        : (trailerTypes.find((t) => t.id === trailerTypeId) || {}).name || null;

    // كتابة واحدة ذرية: ملف السائق وشاحنته ومحفظته معاً،
    // فلا يبقى حساب مكتمل بلا شاحنة عند أي فشل.
    const batch = writeBatch(db);
    const userUpdate = {
      full_name: fullName.trim(),
      birth_date: Timestamp.fromDate(birthDate),
      photo_url: faceUrl,
      id_document_url: licenseUrl,
      phone: normalizePhone(phoneRaw),
      is_complete: true,
    };
    if (!userData.active_truck_id) userUpdate.active_truck_id = truckDocId;
    batch.set(userRef, userUpdate, { merge: true });
    batch.set(truckRef, {
      driver_id: currentUser.uid,
      name: truckName.trim(),
      trailer_type_id: trailerTypeId,
      trailer_type_name: typeName ? typeName.trim() : null,
      trailer_type_other: trailerTypeId === 'other' ? trailerOther.trim() : null,
      plate_number: plate.trim(),
      booklet_photo_url: bookletUrl,
      truck_photo_url: truckUrl,
      trailer_photo_url: trailerUrl,
      ownership_confirmed: ownership,
      status: 'pending',
      rejection_reason: null,
      created_at: serverTimestamp(),
      updated_at: serverTimestamp(),
    });
    // محفظة السائق برصيد صفر كما في التطبيق، وتُنشأ فقط إن لم توجد
    // حتى لا يُمس رصيد قائم أبداً.
    if (!walletSnapshot.exists()) {
      batch.set(walletRef, { balance: 0, updatedAt: serverTimestamp() });
    }
    await batch.commit();
    showDoneAfterSubmit('سائق');
  } catch (error) {
    showFormError(
      'driverError',
      error && error.message ? error.message : 'تعذّر حفظ البيانات، حاول مرة أخرى',
    );
  } finally {
    submit.disabled = false;
    submit.textContent = 'حفظ ومتابعة';
  }
});

// ---------- إرسال نموذج التاجر ----------
$('traderForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  showFormError('traderError', '');
  if (!currentUser) {
    showFormError('traderError', 'سجل دخولك أولاً');
    return;
  }

  const fullName = $('tr_full_name').value;
  const businessName = $('tr_business_name').value;
  const businessType = $('tr_business_type').value;
  const businessLocation = $('tr_business_location').value;
  const linkRaw = $('tr_business_page_url').value.trim();
  const phoneRaw = $('tr_phone').value;

  let valid = true;
  const check = (key, message) => {
    setFieldError(key, message);
    if (message) valid = false;
  };
  check('tr_full_name', validateWords(fullName, 4, 'اكتب الاسم الرباعي (أربع كلمات)'));
  check('tr_business_name', businessName.trim() ? '' : 'هذا الحقل مطلوب');
  check('tr_business_type', businessType.trim() ? '' : 'هذا الحقل مطلوب');
  check(
    'tr_business_location',
    businessLocation.trim() ? '' : 'هذا الحقل مطلوب',
  );
  if (!businessPoint) {
    check('tr_business_point', 'اختر موقع النشاط من الخريطة');
  } else if (
    !Number.isFinite(businessPoint.lat) ||
    businessPoint.lat < -90 ||
    businessPoint.lat > 90
  ) {
    check('tr_business_point', 'خط عرض موقع النشاط غير صحيح');
  } else if (
    !Number.isFinite(businessPoint.lng) ||
    businessPoint.lng < -180 ||
    businessPoint.lng > 180
  ) {
    check('tr_business_point', 'خط طول موقع النشاط غير صحيح');
  } else {
    setFieldError('tr_business_point', '');
  }
  let businessPageUrl = '';
  if (!linkRaw) {
    check('tr_business_page_url', 'هذا الحقل مطلوب');
  } else {
    businessPageUrl = linkRaw.includes('://') ? linkRaw : `https://${linkRaw}`;
    let linkOk = false;
    try {
      const url = new URL(businessPageUrl);
      linkOk = url.hostname.includes('.') && !linkRaw.includes(' ');
    } catch (_) {
      linkOk = false;
    }
    check('tr_business_page_url', linkOk ? '' : 'الرابط غير صحيح');
  }
  check('tr_phone', validatePhoneField(phoneRaw));
  if (!valid) return;

  const submit = $('traderSubmit');
  submit.disabled = true;
  try {
    const guardError = await guardIncompleteProfile('trader');
    if (guardError) {
      showFormError('traderError', guardError);
      return;
    }

    let idDocumentUrl = null;
    if (photos.trader_license) {
      submit.textContent = 'جارٍ رفع الصورة…';
      idDocumentUrl = await uploadPhoto(photos.trader_license, 'trader_license');
    }

    submit.textContent = 'جارٍ الحفظ…';
    const userUpdate = {
      full_name: fullName.trim(),
      business_name: businessName.trim(),
      business_type: businessType.trim(),
      business_location: businessLocation.trim(),
      business_latitude: businessPoint.lat,
      business_longitude: businessPoint.lng,
      business_page_url: businessPageUrl,
      phone: normalizePhone(phoneRaw),
      is_complete: true,
    };
    if (idDocumentUrl) userUpdate.id_document_url = idDocumentUrl;

    const batch = writeBatch(db);
    batch.set(doc(db, 'users', currentUser.uid), userUpdate, { merge: true });
    await batch.commit();
    showDoneAfterSubmit('تاجر');
  } catch (error) {
    showFormError(
      'traderError',
      error && error.message ? error.message : 'تعذّر حفظ البيانات، حاول مرة أخرى',
    );
  } finally {
    submit.disabled = false;
    submit.textContent = 'حفظ ومتابعة';
  }
});

// تاريخ الميلاد: لا مستقبل، كما في منتقي التطبيق.
$('d_birth_date').max = new Date().toISOString().slice(0, 10);
