// إعدادات موقع OBBO العامة.
// إعدادات Firebase أدناه هي إعدادات الويب العامة نفسها الموجودة في
// التطبيق (firebase_options.dart — قسم web). هذه القيم معرّفات عامة
// للمشروع وليست أسراراً؛ الحماية الفعلية تكون بقواعد Firestore
// وقواعد قاعدة البيانات الفورية، لا بإخفاء هذه القيم.
// ممنوع وضع أي مفتاح سري في هذا الملف أو في أي ملف بالموقع.

export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyBpAzoyBcDqKMw9Rj3GW1LST3sOtElN2rs',
  authDomain: 'obbo-6679c.firebaseapp.com',
  databaseURL:
    'https://obbo-6679c-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'obbo-6679c',
  storageBucket: 'obbo-6679c.firebasestorage.app',
  messagingSenderId: '138414394669',
  appId: '1:138414394669:web:8495731c9920dcb23517a4',
  measurementId: 'G-BYRSJQ7VN1',
};

// نقطة تكامل رفع الصور — دالة وسيطة على الخادم (انظر proxy/README.md).
// الموقع لا يرفع الصور مباشرة إلى خدمة استضافة الصور ولا يحمل مفتاحها؛
// يرسل الصورة مع رمز دخول Firebase إلى دالة uploadImage في مشروع
// Netlify الخاص بلوحة التحكم (admin.obbo.ly)، والدالة تتحقق من الرمز
// ثم ترفع إلى Cloudinary بنفس إعدادات التطبيق.
// ملاحظة نشر: الدالة تُرفع على GitHub أولاً، ونشرها على Netlify خطوة
// يدوية لاحقة (النشر يستهلك رصيد Netlify)؛ حتى يتم النشر يرد الرابط
// أدناه بخطأ ويعرض النموذج رسالة تعذّر الرفع، فلا يُنشر الموقع
// للعامة قبل نشر الدالة.
export const IMAGE_UPLOAD_ENDPOINT =
  'https://admin.obbo.ly/.netlify/functions/uploadImage';
