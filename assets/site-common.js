// أدوات مشتركة بين صفحتي التسجيل وحذف الحساب في موقع عبو.
// لا تحفظ هذه الأدوات أي بيانات، ولا تتصل بأي خادم بنفسها.
(function () {
  'use strict';

  function fetchWithTimeout(url, options, timeoutMs) {
    var opts = options || {};
    var ms = timeoutMs || 30000;
    if (typeof AbortController === 'undefined') return fetch(url, opts);
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, ms);
    var merged = {};
    Object.keys(opts).forEach(function (key) { merged[key] = opts[key]; });
    merged.signal = controller.signal;
    return fetch(url, merged).finally(function () { clearTimeout(timer); });
  }

  function hasArabic(text) {
    return /[\u0600-\u06FF]/.test(String(text || ''));
  }

  // رسائل الخادم العربية وحدها تصل إلى المستخدم؛ أي رسالة تقنية
  // بلغة أخرى تُستبدل برسالة عربية تسمي الخطوة التالية.
  function safeErrorMessage(error, fallback) {
    var message = error && error.message ? String(error.message) : '';
    if (message && hasArabic(message)) return message;
    return fallback || 'تعذر تنفيذ الطلب. راجع الاتصال ثم أعد المحاولة.';
  }

  function authErrorMessage(error, fallback) {
    var code = error && error.code ? String(error.code) : '';
    var messages = {
      'auth/popup-blocked': 'منع المتصفح نافذة تسجيل الدخول. اسمح بالنوافذ المنبثقة لهذا الموقع، أو استعمل زر الدخول بإعادة التوجيه، أو افتح الصفحة في متصفح الجهاز لا داخل تطبيق تواصل.',
      'auth/popup-closed-by-user': 'أُغلقت نافذة تسجيل الدخول قبل إكمالها، فلم يتغير شيء في حسابك. أعد المحاولة عند الجاهزية.',
      'auth/cancelled-popup-request': 'أُلغيت محاولة تسجيل الدخول لأن محاولة أخرى بدأت. انتظر لحظة ثم أعد المحاولة مرة واحدة.',
      'auth/network-request-failed': 'تعذر الاتصال بخدمة تسجيل الدخول. راجع اتصال الإنترنت ثم أعد المحاولة.',
      'auth/user-token-expired': 'انتهى تسجيل دخولك. سجّل الدخول من جديد ثم حاول مرة أخرى.',
      'auth/requires-recent-login': 'يلزم إثبات هويتك من جديد قبل هذا الإجراء. أعد تسجيل الدخول بالحساب نفسه ثم حاول مجدداً.',
      'auth/unauthorized-domain': 'تسجيل الدخول غير متاح من هذا العنوان. افتح الموقع عبر obbo.ly ثم أعد المحاولة.',
      'auth/operation-not-allowed': 'طريقة تسجيل الدخول هذه غير متاحة حالياً من الموقع. جرّب الطريقة الأخرى، أو تواصل مع إدارة OBBO عبر البريد الإلكتروني obbolibya@gmail.com.',
      'auth/invalid-email': 'البريد الإلكتروني غير صحيح. راجعه ثم أعد المحاولة.',
      'auth/email-already-in-use': 'هذا البريد مسجل فعلاً. ادخل به وكلمة سره، أو استعمل «نسيت كلمة السر؟» إن نسيتها.',
      'auth/weak-password': 'كلمة السر ضعيفة. اختر كلمة سر من ستة أحرف على الأقل.',
      'auth/user-not-found': 'لا يوجد حساب بهذا البريد وكلمة السر. راجع البيانات، أو أنشئ حساباً جديداً.',
      'auth/wrong-password': 'البريد أو كلمة السر غير صحيحة. راجع البيانات ثم أعد المحاولة.',
      'auth/invalid-credential': 'البريد أو كلمة السر غير صحيحة. راجع البيانات ثم أعد المحاولة.',
      'auth/user-disabled': 'هذا الحساب موقوف. تواصل مع إدارة OBBO عبر البريد الإلكتروني obbolibya@gmail.com.',
      'auth/too-many-requests': 'تكررت محاولات تسجيل الدخول في وقت قصير. انتظر قليلاً ثم أعد المحاولة.'
    };
    if (messages[code]) return messages[code];
    return safeErrorMessage(error, fallback || 'تعذر تسجيل الدخول. راجع الاتصال ثم أعد المحاولة.');
  }

  function deletionPending(data) {
    if (!data) return false;
    if (data.pending === true || data.deletion_pending === true) return true;
    var status = data.deletion_status ||
      (data.deletion && (data.deletion.deletion_status || data.deletion.status));
    return status === 'pending';
  }

  // تحويل طابع الخادم إلى تاريخ مع توحيد الوحدة: الرقم الأصغر
  // من 10^12 ثوانٍ منذ بداية التوقيت العالمي، والأكبر ميلي ثانية.
  // النص الرقمي يعامل بالمعاملة نفسها، وطابع Firestore بثوانيه.
  function timestampToDate(raw) {
    if (raw === null || raw === undefined || raw === '') return null;
    var date = null;
    if (typeof raw === 'number' && isFinite(raw)) {
      date = new Date(Math.abs(raw) < 1e12 ? raw * 1000 : raw);
    } else if (typeof raw === 'string') {
      var trimmed = raw.trim();
      if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
        var numeric = Number(trimmed);
        date = new Date(Math.abs(numeric) < 1e12 ? numeric * 1000 : numeric);
      } else {
        date = new Date(trimmed);
      }
    } else if (raw && typeof raw.toDate === 'function') {
      date = raw.toDate();
    } else if (raw && (raw._seconds !== undefined || raw.seconds !== undefined)) {
      var seconds = Number(raw._seconds !== undefined ? raw._seconds : raw.seconds);
      var nanos = Number(raw._nanoseconds !== undefined ? raw._nanoseconds : (raw.nanoseconds || 0));
      if (isFinite(seconds)) date = new Date(seconds * 1000 + Math.floor(nanos / 1e6));
    }
    return date && !isNaN(date.getTime()) ? date : null;
  }

  // الخادم يميز صراحة بين إلغاء وقع فعلاً وطلب ما زال معلقاً
  // لأن الدخول الحالي جلسة محفوظة لا دخول تفاعلي جديد بجوجل:
  // عندها cancelled=false وpending=true وهذا العلم، فتعرض
  // الصفحة شاشة انتظار ولا تفترض أن الحذف أُلغي.
  function requiresInteractiveSignIn(data) {
    return !!(data && data.requires_interactive_sign_in === true);
  }

  function deletionScheduledAt(data) {
    if (!data) return null;
    var raw = data.deletion_scheduled_at || data.scheduled_at || data.scheduledAt ||
      (data.deletion && (data.deletion.scheduled_at || data.deletion.deletion_scheduled_at));
    return timestampToDate(raw);
  }

  function serverNow(data) {
    if (!data) return null;
    return timestampToDate(data.server_now || data.server_time || data.now ||
      (data.deletion && (data.deletion.server_now || data.deletion.server_time)));
  }

  // انتهاء المهلة يُحسم بساعة الخادم وحدها: إما علم صريح من
  // الخادم، وإما مقارنة موعد التنفيذ بوقت خادم مرسل مع الرد.
  // ساعة جهاز المستخدم لا تعلن انتهاء المهلة ولا تنفيه؛ إن غاب
  // وقت الخادم بقي الحسم لرد الخادم عند طلب الإلغاء نفسه.
  function deletionExpired(data) {
    if (!data) return false;
    if (data.expired === true || data.deletion_expired === true) return true;
    if (data.expired === false || data.deletion_expired === false) return false;
    var scheduled = deletionScheduledAt(data);
    var now = serverNow(data);
    return !!(scheduled && now && scheduled.getTime() <= now.getTime());
  }

  function deletionDateText(date) {
    return date ? date.toLocaleDateString('ar', {
      year: 'numeric', month: 'long', day: 'numeric'
    }) : null;
  }

  window.ObboCommon = {
    fetchWithTimeout: fetchWithTimeout,
    safeErrorMessage: safeErrorMessage,
    authErrorMessage: authErrorMessage,
    deletionPending: deletionPending,
    requiresInteractiveSignIn: requiresInteractiveSignIn,
    timestampToDate: timestampToDate,
    deletionScheduledAt: deletionScheduledAt,
    deletionExpired: deletionExpired,
    deletionDateText: deletionDateText
  };
})();
