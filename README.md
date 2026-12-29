# موقع عبو OBBO — واجهة جديدة

واجهة ثابتة عربية RTL بلا إطار عمل وبلا خطوة بناء، تعمل على نفس حسابات
Firebase ونفس دوال الخادم الحالية (Netlify Functions)، فلا يضيع أي حساب مسجل.

## البنية

- `index.html` — الرئيسية: ترويسة ظاهرة دائمًا، هيرو يشرح الخدمة، كيف يعمل،
  للتاجر، للسائق، الثقة والتوثيق، إحصائيات حية من `config/public_stats`،
  أسئلة شائعة، فوتر كامل.
- `register.html` + `assets/register.js` — التسجيل المسبق: موافقة، دخول
  Google (إعادة توجيه) وبريد/كلمة سر، اختيار نوع الحساب، نماذج سائق/تاجر
  كاملة، حالة الحساب، ومعالجة الحظر والإيقاف وطلب الحذف المعلّق.
  يشمل خريطة Leaflet/OpenStreetMap لموقع نشاط التاجر (ضغط لتحديد النقطة،
  موقعي الحالي، عكس ترميز Nominatim لملء العنوان، وإدخال يدوي بديل عند
  فشل الخريطة)، ومسودات محفوظة على الجهاز (نصوص في localStorage وصور في
  IndexedDB) تُستعاد عند العودة وتُمسح بعد نجاح التسجيل أو تسجيل الخروج،
  وإدارة شاحنات السائق المكتمل (عرض/إضافة/تعديل وإعادة تقديم/حذف/تسمية).
- `assets/liveness.js` — تحدي حيوية وجه السائق بالكاميرا الأمامية
  (MediaPipe Face Landmarker داخل المتصفح، ثلاث حركات بترتيب عشوائي،
  صورة مواجهة 720×720). عند رفض الكاميرا أو غيابها يظهر مخرج صريح
  للمتابعة برفع صورة كبديل موثّق في الواجهة لا يثبت الحيوية.
- `privacy.html` / `terms.html` — النصوص القانونية الحالية حرفيًا بتصميم جديد.
- `delete-account.html` + `assets/delete-account.js` — طلب حذف الحساب وإلغاؤه
  بنفس عقد `accountDeletionRequest`.
- `404.html` — صفحة غير موجودة.
- `assets/site.css` — نظام التصميم المشترك (برتقالي #FF7A00، كحلي #0B1F3A،
  خط IBM Plex Sans Arabic).
- `assets/*.webp` و`logo.png` — صور الموقع الحالية.
- `tests/check.mjs` — فحص آلي: الصفحات، الروابط الداخلية، أزرار بلا معالج.

## عقود الخادم المحفوظة

- Firebase Auth (Google + بريد) وFirestore (`users`، `truckTypes`،
  `config/public_stats`) بنفس إعداد المشروع الحالي.
- `userAccess` action `create_profile` مع `userType`.
- `registerAccount` بنفس حمولة السائق والتاجر ومفتاح `idempotency_key`.
- `uploadImage` بنفس kinds: `driver_face`، `driver_license`، `truck_booklet`،
  `truck_photo`، `trailer_photo`، `trader_license`.
- `accountDeletionRequest` actions: `check` / `request` / `cancel` مع
  `source: 'website'`.
- شاحنات إضافية بنفس عقد Firestore الحالي: كتابة `trucks` مع حجز
  `plate_numbers/{plate}` في دفعة واحدة، وحذف الحجز عند حذف الشاحنة
  أو تغيير لوحتها.
- Google Analytics بمعرّف القياس الحالي `G-BYRSJQ7VN1` في كل الصفحات.
- `publicStats` لتحديث الإحصائيات عند قدمها.

## النشر

الموقع ثابت: انسخ محتويات هذا المجلد إلى الاستضافة الحالية (Cloudflare Pages
أو GitHub Pages) كما هو، دون أي خطوة بناء. تأكد أن نطاق النشر مضاف إلى
النطاقات المصرّحة في Firebase Auth حتى يعمل دخول Google.

## الفحص

```sh
node tests/check.mjs
node --check assets/register.js
node --check assets/liveness.js
node --check assets/delete-account.js
```

## قصور معروف مقارنة بالموقع القديم

- لا تحرير لحساب مكتمل من الموقع بقرار صاحب المشروع؛ الحساب المكتمل
  يعرض حالته، وللسائق إدارة شاحناته فقط.
- رفع صورة وجه كبديل عن تحدي الحيوية متاح فقط عند تعذر الكاميرا،
  وهو موثّق في الواجهة بأنه لا يثبت الحيوية.
- لم يُختبر التدفق حيًا ضد Firebase/الخادم أو الكاميرا أو الخريطة
  من هذه البيئة؛ العقود مطابقة للمصدر الحالي وتحتاج تجربة حية
  بحساب تجريبي وهاتف قبل الإطلاق.
