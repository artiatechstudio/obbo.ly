// تهيئة Firebase للموقع — المشروع نفسه المستعمل في التطبيق،
// فالحساب الذي يُنشأ هنا هو حساب التطبيق نفسه (users/{uid}).

import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  reauthenticateWithPopup,
  onAuthStateChanged,
  signOut,
  deleteUser,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {
  getFirestore,
  doc,
  collection,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  runTransaction,
  writeBatch,
  serverTimestamp,
  Timestamp,
  deleteField,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import {
  getDatabase,
  ref,
  query as rtdbQuery,
  orderByChild,
  equalTo,
  get as rtdbGet,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';
import { FIREBASE_CONFIG, IMAGE_UPLOAD_ENDPOINT } from './config.js';

const app = initializeApp(FIREBASE_CONFIG);
const auth = getAuth(app);
const db = getFirestore(app);
const rtdb = getDatabase(app);
const googleProvider = new GoogleAuthProvider();

export {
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
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  runTransaction,
  writeBatch,
  serverTimestamp,
  Timestamp,
  deleteField,
  ref,
  rtdbQuery,
  orderByChild,
  equalTo,
  rtdbGet,
  IMAGE_UPLOAD_ENDPOINT,
};

// ترجمة أخطاء Firebase إلى رسائل عربية فصحى، بالصياغات نفسها في التطبيق.
export function arabicAuthError(error) {
  const code = error && error.code ? error.code : '';
  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'أُلغي تسجيل الدخول قبل إتمامه';
    case 'auth/invalid-credential':
      return 'بيانات الدخول غير صحيحة، تأكد من بياناتك مرة أخرى';
    case 'auth/account-exists-with-different-credential':
      return 'هذا البريد مرتبط بطريقة دخول أخرى، تواصل مع الدعم';
    case 'auth/network-request-failed':
      return 'لا يوجد إنترنت، تأكد من الاتصال وحاول مرة أخرى';
    case 'auth/too-many-requests':
      return 'محاولات كثيرة، انتظر قليلاً وحاول مرة أخرى';
    case 'auth/requires-recent-login':
      return 'سجل دخولك من جديد وحاول مرة أخرى';
    case 'auth/unauthorized-domain':
      return 'نطاق هذا الموقع غير مصرح به بعد لتسجيل الدخول عبر Google';
    default:
      return 'حدث خطأ ما، حاول مرة أخرى';
  }
}

// تطبيع رقم الهاتف بالمنطق نفسه في التطبيق (utils/contact_phone.dart):
// يقبل 09... و218... و00218... والأرقام العربية، ويحفظ بصيغة +218.
export function normalizePhone(value) {
  if (value == null) return null;
  const western = String(value)
    .trim()
    .replace(/[٠-٩۰-۹]/g, (ch) => {
      const code = ch.codePointAt(0);
      const zero = code >= 0x06f0 ? 0x06f0 : 0x0660;
      return String.fromCharCode(0x30 + code - zero);
    });
  let phone = western.replace(/[\s().-]/g, '');
  if (phone.startsWith('00')) {
    phone = '+' + phone.substring(2);
  } else if (/^0\d+$/.test(phone)) {
    phone = '+218' + phone.substring(1);
  } else if (/^218\d+$/.test(phone)) {
    phone = '+' + phone;
  }
  return /^\+[1-9]\d{7,14}$/.test(phone) ? phone : null;
}
