const firebaseConfig={apiKey:'AIzaSyBpAzoyBcDqKMw9Rj3GW1LST3sOtElN2rs',appId:'1:138414394669:web:8495731c9920dcb23517a4',messagingSenderId:'138414394669',projectId:'obbo-6679c',authDomain:'auth.obbo.ly',databaseURL:'https://obbo-6679c-default-rtdb.asia-southeast1.firebasedatabase.app',storageBucket:'obbo-6679c.firebasestorage.app',measurementId:'G-BYRSJQ7VN1'};
if(typeof firebase==='undefined'||!window.ObboCommon)throw new Error('firebase-unavailable');
firebase.initializeApp(firebaseConfig);
const auth=firebase.auth(),db=firebase.firestore(),provider=new firebase.auth.GoogleAuthProvider();
// جلسة الموقع لجلسة المتصفح وحدها: لا تبقى بعد إغلاق المتصفح
// على جهاز مشترك، وإعادة الدخول الفعلية بعدها هي ما يلغي طلب
// حذف معلّقاً. اختيار الحساب صريح عند كل دخول جديد.
provider.setCustomParameters({prompt:'select_account'});
auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).catch(()=>{});
let selectedRole='', currentUser=null, currentData=null;
const message=document.getElementById('message'),loadingView=document.getElementById('loadingView'),consentView=document.getElementById('consentView'),loginView=document.getElementById('loginView'),verifyEmailView=document.getElementById('verifyEmailView'),accountView=document.getElementById('accountView');
// بوابة إطلاق البريد: تبقى مغلقة حتى تُنشر قواعد Firestore
// والدوال ويُفرض email_verified (أُلغي فرضه؛ التأكيد اختياري) عند الخادم ويُفعَّل مزود
// Email/Password، حتى لا تُنشأ حسابات Auth يتيمة بلا ملف.
// ترتيب الفتح: القواعد أولاً، ثم الدوال، ثم المزود والواجهة.
const EMAIL_AUTH_ENABLED=true;
async function appCheckHeader(){try{if(!appCheck)return{};const r=await appCheck.getToken();return r&&r.token?{'X-Firebase-AppCheck':r.token}:{};}catch(e){return{};}}
const RECAPTCHA_SITE_KEY='6LenTlQuAAAAAJz8XFSIaNCLpCQpATXsEVRy8lgy';let appCheck=null;try{if(RECAPTCHA_SITE_KEY&&firebase.appCheck){appCheck=firebase.appCheck();appCheck.activate(RECAPTCHA_SITE_KEY,true);}}catch(e){appCheck=null;} // مفتاح reCAPTCHA v3 العام: يُملأ بعد إنشائه مجانًا لنطاق obbo.ly وتسجيله في Firebase App Check فيُفعَّل App Check تلقائيًا ويُبعث رمزه مع نداءات الخادم
let loadingWatchdog=null;function startLoadingWatchdog(){clearTimeout(loadingWatchdog);document.getElementById('loadingTimeout').classList.add('hidden');loadingWatchdog=setTimeout(()=>{if(!loadingView.classList.contains('hidden')){document.getElementById('loadingTimeout').classList.remove('hidden');showMessage('تأخر تجهيز صفحة التسجيل. راجع اتصال الإنترنت ثم أعد تحميل الصفحة، وإن استمر التعليق فافتحها في متصفح الجهاز لا داخل تطبيق تواصل.','error')}},12000)}
startLoadingWatchdog();function showOnly(view){[loadingView,consentView,loginView,verifyEmailView,accountView].forEach(v=>v.classList.toggle('hidden',v!==view));if(view===loadingView)startLoadingWatchdog();else if(loadingWatchdog){clearTimeout(loadingWatchdog);loadingWatchdog=null}if(view===consentView)syncConsentButton()}
const PRIVACY_VERSION=4;
// موافقة الخصوصية شرط استمرار في هذه الجلسة وحدها ولا تُحفظ
// في الجهاز ولا عند الخادم: تُطلب عند كل فتح جديد للصفحة،
// فلا يرثها شخص آخر على الجهاز نفسه.
localStorage.removeItem('obbo_privacy_consent');const TERMS_VERSION='terms-3-privacy-4';const CONSENT_KEY='obbo-terms-consent';function hasStoredConsent(){try{const c=JSON.parse(localStorage.getItem(CONSENT_KEY)||'null');return !!(c&&c.version===TERMS_VERSION&&c.acceptedAt);}catch(_){return false;}}let privacyConsentGiven=hasStoredConsent();
function privacyAccepted(){return privacyConsentGiven===true}
function syncConsentButton(){const box=document.getElementById('acceptTerms');document.getElementById('consentBtn').disabled=!box.checked}
function showMessage(text,type='error'){message.textContent=text;message.className='message '+(type==='success'?'success':type==='info'?'info':'error');if(type==='error'){message.scrollIntoView({behavior:'smooth',block:'center'})}}
function safeError(e,fallback){return window.ObboCommon.safeErrorMessage(e,fallback)}
// تطبيع رقم هاتف التواصل كما في التطبيق حرفياً: ليبي محلي أو
// دولي لأي دولة بمفتاحها المعيّن فعلاً في خطة الترقيم الدولية.
const CALLING_CODES=new Set(['1','7','20','27','30','31','32','33','34','36','39','40','41','43','44','45','46','47','48','49','51','52','53','54','55','56','57','58','60','61','62','63','64','65','66','81','82','84','86','90','91','92','93','94','95','98','211','212','213','216','218','220','221','222','223','224','225','226','227','228','229','230','231','232','233','234','235','236','237','238','239','240','241','242','243','244','245','246','247','248','249','250','251','252','253','254','255','256','257','258','260','261','262','263','264','265','266','267','268','269','290','291','297','298','299','350','351','352','353','354','355','356','357','358','359','370','371','372','373','374','375','376','377','378','379','380','381','382','383','385','386','387','389','420','421','423','500','501','502','503','504','505','506','507','508','509','590','591','592','593','594','595','596','597','598','599','670','672','673','674','675','676','677','678','679','680','681','682','683','685','686','687','688','689','690','691','692','850','852','853','855','856','880','886','960','961','962','963','964','965','966','967','968','970','971','972','973','974','975','976','977','992','993','994','995','996','998']);
function normalizePhone(value){let p=String(value||'').replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[\s().-]/g,'');if(p.startsWith('00'))p='+'+p.slice(2);else if(/^09\d{8}$/.test(p))p='+218'+p.slice(1);else if(/^9\d{8}$/.test(p))p='+218'+p;else if(/^218\d+$/.test(p))p='+'+p;if(p.startsWith('+2180'))p='+218'+p.slice(5);let ok=/^\+[1-9]\d{7,14}$/.test(p);if(ok&&p.startsWith('+218'))ok=/^\+2189\d{8}$/.test(p);else if(ok){const digits=p.slice(1);ok=false;for(let len=3;len>=1;len--){if(digits.length<=len)continue;const code=digits.slice(0,len);if(!CALLING_CODES.has(code))continue;const national=digits.slice(len);if(code==='1')ok=/^[2-9]\d{2}[2-9]\d{6}$/.test(national);else if(code==='7')ok=national.length===10;else{const nationalLengths={'20':[10,10],'212':[9,9],'213':[9,9],'216':[8,8],'249':[9,9],'33':[9,9],'34':[9,9],'39':[9,10],'44':[10,10],'49':[10,11],'90':[10,10],'962':[9,9],'963':[9,9],'964':[10,10],'965':[8,8],'966':[9,9],'967':[9,9],'968':[8,8],'970':[9,9],'971':[9,9],'972':[8,9],'973':[8,8],'974':[8,8]};const range=nationalLengths[code];ok=range?(national.length>=range[0]&&national.length<=range[1]):national.length>=6}break;}}if(!ok)throw new Error('أدخل رقم هاتف صحيحاً');return p}
function nameParts(value,min){const name=String(value||'').trim().replace(/\s+/g,' ');const parts=name.split(' ').filter(Boolean);const label='الاسم الثلاثي (ثلاث كلمات على الأقل)';if(name.length>80||parts.length<min||parts.some(part=>part.length<2||!/^[\u0621-\u064A\u066E-\u06D3A-Za-z'’-]+$/.test(part)))throw new Error('اكتب '+label+' بحروف فقط، وكل كلمة حرفان على الأقل، كما في مستندك الرسمي.');return name}
function localDateText(date){return date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0')+'-'+String(date.getDate()).padStart(2,'0')}
function birthDateValid(value,minAge){const age=minAge||18;const match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value||''));if(!match)throw new Error('أدخل تاريخ ميلاد صحيحاً، ويجب أن يكون العمر '+age+' عاماً فأكثر.');const year=Number(match[1]),month=Number(match[2]),day=Number(match[3]);const check=new Date(Date.UTC(year,month-1,day));if(check.getUTCFullYear()!==year||check.getUTCMonth()!==month-1||check.getUTCDate()!==day)throw new Error('أدخل تاريخ ميلاد صحيحاً، ويجب أن يكون العمر '+age+' عاماً فأكثر.');const now=new Date();const latest=new Date(now.getFullYear()-age,now.getMonth(),now.getDate());const enteredLocal=new Date(year,month-1,day);if(enteredLocal>latest||year<1940)throw new Error('يجب أن يكون العمر '+age+' عاماً فأكثر، وأدخل تاريخ ميلاد صحيحاً.');return new Date(Date.UTC(year,month-1,day,12,0,0))}
function storedBirthDate(value){const date=window.ObboCommon.timestampToDate(value);if(!date)return null;const text=/^\d{4}-\d{2}-\d{2}$/.test(String(value||''))?String(value):localDateText(date);try{return{date:birthDateValid(text,18),text}}catch(_){return null}}
function normalizePlate(value){return String(value||'').replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).trim().replace(/[\s-]/g,'').toUpperCase()}
function validPlate(value){const plate=normalizePlate(value);if(!/^[A-Z0-9\u0600-\u06FF]{3,12}$/.test(plate)||!/[0-9]/.test(plate))throw new Error('رقم اللوحة غير صحيح الصيغة: حروف وأرقام فقط، من 3 إلى 12 رمزاً، وفيه رقم واحد على الأقل، بلا شرطات مائلة أو نقاط.');return plate}
function validBusinessPage(value){let page=String(value||'').trim();if(!page)return{page:'',host:''};if(page.length>2048||/\s/.test(page))throw new Error('رابط صفحة النشاط غير صحيح أو أطول من اللازم.');if(/^http:\/\//i.test(page))throw new Error('رابط صفحة النشاط يجب أن يبدأ بـ https لا http.');if(!/^https:\/\//i.test(page)){if(/^[a-z][a-z0-9+.-]*:/i.test(page))throw new Error('رابط صفحة النشاط غير صحيح: استعمل رابط https فقط.');page='https://'+page}let url;try{url=new URL(page)}catch(_){throw new Error('رابط صفحة النشاط غير صحيح.')}if(url.username||url.password)throw new Error('رابط صفحة النشاط لا يجوز أن يحتوي على اسم مستخدم أو كلمة مرور داخله.');if(url.port&&url.port!=='443')throw new Error('رابط صفحة النشاط بمنفذ غير معتاد غير مقبول.');const host=url.hostname.toLowerCase();const parts=host.split('.');if(parts.length<2||parts.some(part=>!part)||parts[parts.length-1].length<2||host==='localhost'||host.endsWith('.local')||host.endsWith('.internal')||/^\d{1,3}(\.\d{1,3}){3}$/.test(host)||host.includes(':'))throw new Error('رابط صفحة النشاط يجب أن يكون نطاقاً عاماً معروفاً، لا عنواناً رقمياً أو داخلياً.');return{page:url.href,host}}
async function imageMagicOk(file){try{const bytes=new Uint8Array(await file.slice(0,12).arrayBuffer());const jpeg=bytes[0]===0xFF&&bytes[1]===0xD8&&bytes[2]===0xFF;const png=bytes[0]===0x89&&bytes[1]===0x50&&bytes[2]===0x4E&&bytes[3]===0x47;const webp=bytes[0]===0x52&&bytes[1]===0x49&&bytes[2]===0x46&&bytes[3]===0x46&&bytes[8]===0x57&&bytes[9]===0x45&&bytes[10]===0x42&&bytes[11]===0x50;return jpeg||png||webp}catch(_){return false}}
async function compressImage(file,opts={}){
 const name=String(file.name||'').toLowerCase();
 if(file.type==='image/heic'||file.type==='image/heif'||/\.(heic|heif)$/.test(name))throw new Error('صيغة الصورة هذه غير مقبولة هنا. حوّل الصورة أولاً إلى JPG أو PNG أو WebP ثم اخترها من جديد.');
 if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw new Error('الصورة يجب أن تكون بصيغة JPG أو PNG أو WebP.');
 if(file.size>10*1024*1024)throw new Error('حجم الصورة يجب ألا يتجاوز 10 ميجابايت.');
 if(!(await imageMagicOk(file)))throw new Error('الملف المختار ليس صورة JPG أو PNG أو WebP فعلية. اختر صورة صحيحة.');
 let bitmap;
 try{bitmap=await createImageBitmap(file,{imageOrientation:'from-image'})}catch(_){try{bitmap=await createImageBitmap(file)}catch(__){throw new Error('تعذر قراءة الصورة في هذا المتصفح. اختر صورة أخرى بصيغة JPG أو PNG أو WebP.')}}
 if(!bitmap.width||!bitmap.height||bitmap.width>8000||bitmap.height>8000||bitmap.width*bitmap.height>40000000){if(bitmap.close)bitmap.close();throw new Error('أبعاد الصورة أكبر من اللازم. اختر صورة بأبعاد أصغر.')}
 let maxSide=opts.maxSide||1600,quality=opts.quality||0.88,blob=null;
 for(let attempt=0;attempt<4;attempt++){
  const scale=Math.min(1,maxSide/Math.max(bitmap.width,bitmap.height));
  const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  const context=canvas.getContext('2d');context.fillStyle='#ffffff';context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(bitmap,0,0,canvas.width,canvas.height);
  blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));
  if(blob&&blob.size<=5*1024*1024)break;
  maxSide=Math.round(maxSide*0.75);quality=Math.max(0.6,quality-0.1);
 }
 if(bitmap.close)bitmap.close();
 if(!blob)throw new Error('تعذر ضغط الصورة. أعد المحاولة بصورة أخرى.');
 if(blob.size>5*1024*1024)throw new Error('الصورة بعد الضغط ما تزال أكبر من 5 ميجابايت. اختر صورة أصغر.');
 return new File([blob],'image.jpg',{type:'image/jpeg'});
}
const uploadCache=new Map();
async function uploadImage(file,kind){
 const cacheKey=kind+'|'+file.name+'|'+file.size+'|'+file.lastModified;
 if(uploadCache.has(cacheKey))return uploadCache.get(cacheKey);
 const compressed=await compressImage(file);
 const user=auth.currentUser;if(!user)throw new Error('انتهى تسجيل دخولك. سجّل الدخول من جديد ثم حاول مرة أخرى.');
 const token=await user.getIdToken();
 const form=new FormData();form.append('file',compressed,'image.jpg');form.append('kind',kind);
 let response;
 try{response=await window.ObboCommon.fetchWithTimeout('https://artiatech-obbo-api.netlify.app/.netlify/functions/uploadImage',{method:'POST',headers:{...(await appCheckHeader()),Authorization:'Bearer '+token},body:form},90000)}
 catch(e){throw new Error(e&&e.name==='AbortError'?'انتهت مهلة رفع الصورة بسبب بطء الاتصال. أعد المحاولة، ولن تُرفع الصور التي نجح رفعها من قبل من جديد.':'تعذر رفع الصورة. راجع اتصال الإنترنت ثم أعد المحاولة.')}
 let data=null;try{data=await response.json()}catch(_){data=null}
 if(!response.ok||!data||!data.success||!data.url){
  if(response.status===413)throw new Error('الصورة أكبر من الحجم المسموح. اختر صورة أصغر ثم حاول مرة أخرى.');
  if(response.status===429)throw new Error('تكررت طلبات الرفع في وقت قصير. انتظر قليلاً ثم أعد المحاولة.');
  throw new Error(safeError(data&&data.message?new Error(data.message):null,'تعذر رفع الصورة . أعد المحاولة بعد قليل.'));
 }
 uploadCache.set(cacheKey,data.url);
 return data.url;
}
const ACCOUNT_DELETION_URL='https://artiatech-obbo-api.netlify.app/.netlify/functions/accountDeletionRequest';
// طلب الحذف الذاتي وإلغاؤه بإعادة تسجيل الدخول والتحقق من
// الحظر كلها عند الخادم:
// العميل لا يكتب طوابع الحذف في قاعدة البيانات مباشرة،
// والمهلة تُحسب.
async function accountDeletionRequest(action,expectedUid){
 const user=auth.currentUser;
 if(expectedUid&&(!user||user.uid!==expectedUid))throw new Error('تغيّر الحساب أثناء التنفيذ، فأُوقف الطلب. أعد المحاولة بالحساب نفسه.');
 if(!user)throw new Error('سجّل الدخول أولاً ثم أعد المحاولة.');
 const token=await user.getIdToken();
 let response;
 try{
  response=await window.ObboCommon.fetchWithTimeout(ACCOUNT_DELETION_URL,{method:'POST',headers:{...(await appCheckHeader()),Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({action:action,source:'website'})},30000);
 }catch(_){throw new Error('تعذّر الاتصال. تحقق من الإنترنت ثم حاول مرة أخرى.');}
 let data=null;
 try{data=await response.json();}catch(_){data=null;}
 if(!response.ok||(data&&data.success===false)){
  throw new Error(safeError(data&&data.message?new Error(data.message):null,'تعذر تنفيذ الطلب . أعد المحاولة بعد قليل.'));
 }
 return data||{};
}

const USER_ACCESS_URL='https://artiatech-obbo-api.netlify.app/.netlify/functions/userAccess';
// إنشاء ملف الحساب الجديد ومزامنة مرآة الصلاحيات عند الخادم:
// هو يفحص سجل حظر الهوية قبل الكتابة فالمحظور يُنشأ موقوفاً،
// وقواعد Firestore تمنع إنشاء مستند المستخدم من العميل أصلاً.
async function userAccessRequest(action,extra,expectedUid){
 const user=auth.currentUser;
 if(expectedUid&&(!user||user.uid!==expectedUid))throw new Error('تغيّر الحساب أثناء التنفيذ، فأُوقف الطلب. أعد المحاولة بالحساب نفسه.');
 if(!user)throw new Error('سجّل الدخول أولاً ثم أعد المحاولة.');
 const token=await user.getIdToken();
 let response;
 try{
  response=await window.ObboCommon.fetchWithTimeout(USER_ACCESS_URL,{method:'POST',headers:{...(await appCheckHeader()),Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({action:action,...(extra||{})})},30000);
 }catch(_){throw new Error('تعذّر الاتصال. تحقق من الإنترنت ثم حاول مرة أخرى.');}
 let data=null;
 try{data=await response.json();}catch(_){data=null;}
 if(!response.ok||(data&&data.success===false)){
  throw new Error(safeError(data&&data.message?new Error(data.message):null,'تعذر تنفيذ الطلب . أعد المحاولة بعد قليل.'));
 }
 return data||{};
}
const REGISTER_ACCOUNT_URL='https://artiatech-obbo-api.netlify.app/.netlify/functions/registerAccount';
// إكمال التسجيل الأول عند الخادم وحده بدالة registerAccount:
// معاملة واحدة تكتب مستند المستخدم وشاحنة السائق وحجز لوحتها
// ومحفظته الصفرية معاً، فلا كتابة مباشرة من المتصفح في
// Firestore عند التسجيل، ولا حساب ناقصاً إن انقطع الاتصال.
// مفتاح عدم التكرار يثبت لإعادة إرسال الجسم نفسه فيعيد
// الخادم النتيجة نفسها، ويتغير إن تغير أي بيان في النموذج.
let registerIdempotencyKey=null,registerIdempotencyBody='';
function registerBodyWithKey(body){
 const text=JSON.stringify(body);
 if(text!==registerIdempotencyBody||!registerIdempotencyKey){
  registerIdempotencyBody=text;
  registerIdempotencyKey=(window.crypto&&crypto.randomUUID)?crypto.randomUUID():('site-'+Date.now()+'-'+Math.random().toString(36).slice(2));
 }
 return {...body,idempotency_key:registerIdempotencyKey};
}
async function registerAccountRequest(body,expectedUid){
 const user=auth.currentUser;
 if(expectedUid&&(!user||user.uid!==expectedUid))throw new Error('تغيّر الحساب أثناء التنفيذ، فأُوقف الطلب. أعد المحاولة بالحساب نفسه.');
 if(!user)throw new Error('سجّل الدخول أولاً ثم أعد المحاولة.');
 const token=await user.getIdToken();
 let response;
 try{
  response=await window.ObboCommon.fetchWithTimeout(REGISTER_ACCOUNT_URL,{method:'POST',headers:{...(await appCheckHeader()),Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(registerBodyWithKey(body))},60000);
 }catch(_){throw new Error('تعذّر الاتصال لإكمال التسجيل. تحقق من الإنترنت ثم حاول مرة أخرى؛ إعادة الإرسال آمنة ولن يتكرر حسابك.');}
 let data=null;
 try{data=await response.json();}catch(_){data=null;}
 if(!response.ok||!data||data.success===false||data.registered!==true){
  throw new Error(safeError(data&&data.message?new Error(data.message):null,'تعذّر إكمال التسجيل . أعد المحاولة بعد قليل.'));
 }
 return data;
}
// بعد نجاح التسجيل عند الخادم تُقرأ نسخة الحساب من جديد
// قراءة فقط لتحديث الواجهة بحالته الفعلية.
async function reloadCurrentData(){
 try{
  const snap=await db.collection('users').doc(currentUser.uid).get();
  if(snap.exists)currentData=snap.data();
 }catch(_){}
 return currentData;
}
const deletionPending=window.ObboCommon.deletionPending;
const deletionScheduledAt=window.ObboCommon.deletionScheduledAt;
const deletionDateText=window.ObboCommon.deletionDateText;
const deletionExpired=window.ObboCommon.deletionExpired;
const previewUrls=new WeakMap();
function setPreview(previewInput,src){const old=previewUrls.get(previewInput);if(old&&old.startsWith('blob:'))URL.revokeObjectURL(old);if(src){previewUrls.set(previewInput,src);previewInput.src=src;previewInput.classList.remove('hidden')}else{previewUrls.delete(previewInput);previewInput.removeAttribute('src');previewInput.classList.add('hidden')}}
function setPhotoNote(id,source){const n=document.getElementById(id);if(!n)return;if(!source){n.classList.add('hidden');return}n.textContent=source==='draft'?'صورة من مسودة جهازك، لم تُرسل بعد. لاستبدالها اختر صورة جديدة، أو امسحها من زر المسح أسفل.':(id==='faceExistingNote'?'صورة وجهك المحفوظة ظاهرة أعلاه. لاستبدالها أعد تحدي الحيوية.':'الصورة المحفوظة ظاهرة أعلاه. لاستبدالها اختر صورة جديدة، أو امسحها من زر المسح أسفل.');n.classList.remove('hidden')}
function preview(fileInput,previewInput,clearBtn){const sync=()=>{if(clearBtn)clearBtn.classList.toggle('hidden',!fileInput.files[0]&&previewInput.classList.contains('hidden'));};fileInput.addEventListener('change',async()=>{let file=fileInput.files&&fileInput.files[0];if(file){try{const small=await compressImage(file,{maxSide:fileInput.id.startsWith('truck')?1280:1600,quality:.82});if(small&&small!==file){try{const dt=new DataTransfer();dt.items.add(small);fileInput.files=dt.files}catch(_){}file=small}try{await draftPhotoPut(fileInput.id,file)}catch(_){showDraftError('تعذّر حفظ الصورة في مسودة الجهاز. الصورة ظاهرة الآن، لكنها قد تضيع إن أُغلقت الصفحة.')}const noteId={licenseFile:'licenseExistingNote',traderLicense:'traderLicenseExistingNote'}[fileInput.id];if(noteId)setPhotoNote(noteId,'draft')}catch(e){fileInput.value='';setPreview(previewInput,null);showMessage(safeError(e,'تعذّرت قراءة الصورة. اختر صورة JPG أو PNG أو WebP.'),'error');sync();return}setPreview(previewInput,URL.createObjectURL(file))}sync()});if(clearBtn)clearBtn.addEventListener('click',()=>{fileInput.value='';setPreview(previewInput,null);clearBtn.classList.add('hidden');draftPhotoDelete(fileInput.id);const noteId={licenseFile:'licenseExistingNote',traderLicense:'traderLicenseExistingNote'}[fileInput.id];if(noteId)setPhotoNote(noteId,null)});sync()}

document.querySelectorAll('.role').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('.role').forEach(x=>{x.classList.remove('selected');x.setAttribute('aria-pressed','false')});b.classList.add('selected');b.setAttribute('aria-pressed','true');selectedRole=b.dataset.role;message.className='message hidden'}));
document.getElementById('acceptTerms').addEventListener('change',syncConsentButton);window.addEventListener('pageshow',syncConsentButton);
document.getElementById('consentBtn').addEventListener('click',async()=>{if(!document.getElementById('acceptTerms').checked)return;privacyConsentGiven=true;try{localStorage.setItem(CONSENT_KEY,JSON.stringify({version:TERMS_VERSION,acceptedAt:new Date().toISOString()}));}catch(_){}try{await routeCurrentUser()}catch(e){showMessage(safeError(e,'تعذر تحميل ملف الحساب. سجّل الخروج ثم أعد الدخول.'),'error')}});
let googleBusy=false;
async function googleSignIn(useRedirect){
 if(googleBusy)return;googleBusy=true;
 const btn=document.getElementById('googleBtn'),redirectBtn=document.getElementById('googleRedirectBtn');
 btn.disabled=true;redirectBtn.disabled=true;btn.textContent='جارٍ المتابعة...';
 try{
  if(useRedirect){await auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL);await auth.signInWithRedirect(provider);return}
  await auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL);await auth.signInWithRedirect(provider);
 }catch(e){
  if(e&&e.code!=='auth/popup-closed-by-user'&&e.code!=='auth/cancelled-popup-request')showMessage(window.ObboCommon.authErrorMessage(e),'error');
 }finally{googleBusy=false;btn.disabled=false;redirectBtn.disabled=false;btn.textContent='المتابعة باستخدام Google'}
}
document.getElementById('googleBtn').addEventListener('click',()=>googleSignIn(false));
document.getElementById('googleRedirectBtn').addEventListener('click',()=>googleSignIn(true));
document.getElementById('switchAccountBtn').addEventListener('click',async()=>{try{await auth.signOut()}catch(_){}googleSignIn(false)});
auth.getRedirectResult().catch(e=>{if(e&&e.code)showMessage(window.ObboCommon.authErrorMessage(e),'error')});
let emailAuthMode='login',emailAuthBusy=false;
function syncEmailAuthMode(){
 const creating=emailAuthMode==='create';
 document.getElementById('authTitle').textContent=creating?'إنشاء حساب':'مرحباً بك';
 document.getElementById('confirmPasswordField').classList.toggle('hidden',!creating);
 document.getElementById('emailAuthSubmit').textContent=creating?'إنشاء حساب':'الدخول بالبريد الإلكتروني';
 document.getElementById('authPassword').autocomplete=creating?'new-password':'current-password';
 document.getElementById('forgotPasswordBtn').classList.toggle('hidden',creating);
 document.getElementById('authSwitchText').textContent=creating?'لديك حساب فعلاً؟':'ليس لديك حساب؟';
 document.getElementById('authModeToggle').textContent=creating?'الدخول بالبريد الإلكتروني':'إنشاء حساب';
 message.className='message hidden';
}
function syncEmailAuthGate(){
 document.getElementById('emailAuthNote').classList.toggle('hidden',EMAIL_AUTH_ENABLED);
 ['authEmail','authPassword','authPasswordConfirm','emailAuthSubmit','forgotPasswordBtn'].forEach(id=>{document.getElementById(id).disabled=!EMAIL_AUTH_ENABLED});
}
document.getElementById('authModeToggle').addEventListener('click',()=>{emailAuthMode=emailAuthMode==='create'?'login':'create';syncEmailAuthMode()});
[['authPassword','authPasswordToggle'],['authPasswordConfirm','authPasswordConfirmToggle']].forEach(([inputId,btnId])=>{
 document.getElementById(btnId).addEventListener('click',()=>{
  const input=document.getElementById(inputId),btn=document.getElementById(btnId),show=input.type==='password';
  input.type=show?'text':'password';btn.textContent=show?'إخفاء':'إظهار';btn.setAttribute('aria-pressed',show?'true':'false');input.focus();
 });
});
function validAuthEmail(email){return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)}
document.getElementById('emailAuthForm').addEventListener('submit',async e=>{
 e.preventDefault();
 if(emailAuthBusy||!EMAIL_AUTH_ENABLED)return;
 const email=document.getElementById('authEmail').value.trim().toLowerCase();
 const password=document.getElementById('authPassword').value;
 const creating=emailAuthMode==='create';
 if(!validAuthEmail(email)){showMessage('اكتب بريداً إلكترونياً صحيحاً.','error');document.getElementById('authEmail').focus();return}
 if(password.length<6){showMessage('كلمة السر ستة أحرف على الأقل.','error');document.getElementById('authPassword').focus();return}
 if(creating&&password!==document.getElementById('authPasswordConfirm').value){showMessage('كلمتا السر غير متطابقتين.','error');document.getElementById('authPasswordConfirm').focus();return}
 emailAuthBusy=true;
 const submit=document.getElementById('emailAuthSubmit'),original=submit.textContent;
 submit.disabled=true;submit.textContent=creating?'جارٍ إنشاء الحساب...':'جارٍ الدخول...';
 try{
  await auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL);
  if(creating){
   const cred=await auth.createUserWithEmailAndPassword(email,password);
   await cred.user.sendEmailVerification();
   showMessage('أُنشئ حسابك وأرسلنا رسالة تحقق إلى بريدك. تأكيد البريد اختياري، ويمكنك إكمال التسجيل الآن.','success');
  }else{
   await auth.signInWithEmailAndPassword(email,password);
  }
  document.getElementById('authPassword').value='';document.getElementById('authPasswordConfirm').value='';
 }catch(err){
  showMessage(window.ObboCommon.authErrorMessage(err,creating?'تعذر إنشاء الحساب بالبريد الإلكتروني. راجع البيانات ثم أعد المحاولة.':'تعذر الدخول بالبريد الإلكتروني. راجع البيانات ثم أعد المحاولة.'),'error');
 }finally{emailAuthBusy=false;submit.textContent=original;syncEmailAuthGate()}
});
document.getElementById('forgotPasswordBtn').addEventListener('click',async()=>{
 if(emailAuthBusy||!EMAIL_AUTH_ENABLED)return;
 const email=document.getElementById('authEmail').value.trim().toLowerCase();
 if(!validAuthEmail(email)){showMessage('اكتب بريدك الإلكتروني أولاً، ثم اضغط «نسيت كلمة السر؟».','error');document.getElementById('authEmail').focus();return}
 emailAuthBusy=true;
 try{
  await auth.sendPasswordResetEmail(email);
  showMessage('إن كان لهذا البريد حساب في عبو، فستصله رسالة لتعيين كلمة سر جديدة.','success');
 }catch(err){
  showMessage(window.ObboCommon.authErrorMessage(err,'تعذر إرسال رسالة تعيين كلمة السر. راجع البريد ثم أعد المحاولة.'),'error');
 }finally{emailAuthBusy=false}
});
document.getElementById('verifyEmailCheckBtn').addEventListener('click',async()=>{
 const user=auth.currentUser;if(!user){showOnly(loginView);return}
 try{
  await user.reload();
  if(auth.currentUser&&auth.currentUser.emailVerified){await routeCurrentUser()}
  else showMessage('لم يظهر تأكيد بريدك بعد. افتح رابط التحقق في الرسالة ثم اضغط «تحققت، تابع».','error');
 }catch(err){showMessage(safeError(err,'تعذر التحقق من تأكيد البريد. راجع الاتصال ثم أعد المحاولة.'),'error')}
});
document.getElementById('verifyEmailResendBtn').addEventListener('click',async()=>{
 const user=auth.currentUser;if(!user){showOnly(loginView);return}
 try{await user.sendEmailVerification();showMessage('أعدنا إرسال رسالة التحقق إلى بريدك.','success')}
 catch(err){showMessage(window.ObboCommon.authErrorMessage(err,'تعذر إعادة إرسال رسالة التحقق. انتظر قليلاً ثم أعد المحاولة.'),'error')}
});
document.getElementById('verifyEmailLogoutBtn').addEventListener('click',async()=>{try{await auth.signOut()}catch(_){}location.reload()});
syncEmailAuthMode();syncEmailAuthGate();
let loggingOut=false;async function logoutAndReload(){if(loggingOut)return;loggingOut=true;accountNotice=editingComplete?'حُفظت تعديلاتك بنجاح.':'';justCompleted=!editingComplete;editingComplete=false;clearDraft();await draftPhotoClear();if(currentData&&currentData.is_complete===true)renderAccountSummary();privacyConsentGiven=false;try{localStorage.removeItem(CONSENT_KEY);}catch(_){}try{await auth.signOut()}catch(_){}location.reload()}
document.getElementById('logoutBtn').addEventListener('click',logoutAndReload);
 let editingComplete=false,justCompleted=false,accountNotice='';let hasTruck=false,truckTypesLoaded=false,pendingDeletion=false,trucksCache=[],editingTruckId=null,addingTruck=false,profileCreated=true;let truckStatusKnown=false,truckBlocked=false,formDirty=false,traderLicenseCleared=false;const DRAFT_FIELDS=['driverName','truckName','trailerType','otherType','maxPayload','traderName','businessName','businessType','businessLocation','latitude','longitude','businessPage'];function draftKey(role){return currentUser?'obbo_draft_'+currentUser.uid+'_'+(role||selectedRole||'new'):null}
function draftDb(){return new Promise((res,rej)=>{const r=indexedDB.open('obbo-drafts',1);r.onupgradeneeded=()=>r.result.createObjectStore('photos');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}async function draftPhotoPut(id,file){if(!currentUser||!file)return;try{const small=(file.type==='image/jpeg'&&file.size<=900000)?file:await compressImage(file,{maxSide:id==='livenessFace'?720:(id.startsWith('truck')?1280:1600),quality:.82});const db=await draftDb();await new Promise((res,rej)=>{const tx=db.transaction('photos','readwrite');tx.objectStore('photos').put(small,currentUser.uid+':'+id);tx.oncomplete=res;tx.onerror=()=>rej(tx.error)});showDraftError('')}catch(e){showDraftError('تعذّر حفظ الصورة في مسودة الجهاز. الصورة ظاهرة الآن، لكنها قد تضيع إن أُغلقت الصفحة؛ حرّر مساحة على الجهاز ثم اخترها من جديد.');throw e}}
async function draftPhotoGet(id){if(!currentUser)return null;try{const db=await draftDb();return await new Promise((res,rej)=>{const rq=db.transaction('photos').objectStore('photos').get(currentUser.uid+':'+id);rq.onsuccess=()=>res(rq.result||null);rq.onerror=()=>rej(rq.error)})}catch(e){return null}} async function draftPhotoDelete(id){if(!currentUser)return;try{const db=await draftDb();await new Promise((res,rej)=>{const tx=db.transaction('photos','readwrite');tx.objectStore('photos').delete(currentUser.uid+':'+id);tx.oncomplete=res;tx.onerror=()=>rej(tx.error)})}catch(e){}} async function draftPhotoClear(){if(!currentUser)return;try{const db=await draftDb();const keys=await new Promise((res,rej)=>{const rq=db.transaction('photos').objectStore('photos').getAllKeys();rq.onsuccess=()=>res(rq.result||[]);rq.onerror=()=>rej(rq.error)});await Promise.all(keys.filter(k=>String(k).startsWith(currentUser.uid+':')).map(k=>draftPhotoDelete(String(k).slice(currentUser.uid.length+1))))}catch(e){}} async function restoreDraftFiles(){const form=document.getElementById(selectedRole==='driver'?'driverForm':'traderForm');if(form)for(const input of form.querySelectorAll('input[type="file"]')){if(input.files&&input.files[0])continue;const file=await draftPhotoGet(input.id);if(!file)continue;try{const dt=new DataTransfer();dt.items.add(file);input.files=dt.files;input.dispatchEvent(new Event('change',{bubbles:true}))}catch(e){showDraftError('تعذّرت استعادة صورة من مسودة الجهاز؛ اخترها من جديد.')}} if(selectedRole==='driver'&&!capturedFaceFile){const face=await draftPhotoGet('livenessFace');if(face){capturedFaceFile=face;if(capturedFaceUrl)URL.revokeObjectURL(capturedFaceUrl);capturedFaceUrl=URL.createObjectURL(face);const pv=livenessEls.facePreview;if(pv){pv.src=capturedFaceUrl;pv.classList.remove('hidden')}livenessEls.faceRemoveBtn.classList.remove('hidden');setPhotoNote('faceExistingNote','draft')}}} function showDraftError(msg){const s=document.getElementById('draftStatus');if(!s)return;s.textContent=msg||'';s.classList.toggle('hidden',!msg)} function saveDraft(){const key=draftKey();if(!key||pendingDeletion||!selectedRole||loggingOut)return;try{const data={_role:selectedRole,_savedAt:Date.now()};const form=document.getElementById(selectedRole==='driver'?'driverForm':'traderForm');if(form)form.querySelectorAll('input,select,textarea').forEach(el=>{if(el.id&&el.type!=='file'&&el.type!=='password')data[el.id]=el.type==='checkbox'?el.checked:el.value});localStorage.setItem(key,JSON.stringify(data));localStorage.setItem('obbo_draft_role_'+currentUser.uid,selectedRole);showDraftError('')}catch(e){showDraftError('تعذّر حفظ المسودة على هذا الجهاز. بياناتك ظاهرة الآن، لكنها قد تضيع إن أُغلقت الصفحة؛ حرّر مساحة على الجهاز ثم عدّل أي حقل لإعادة الحفظ.')}}
function restoreDraft(){const key=draftKey();if(!key)return;try{const raw=localStorage.getItem(key)||sessionStorage.getItem(key)||sessionStorage.getItem('obbo_draft_'+currentUser.uid);if(!raw)return;const data=JSON.parse(raw);const form=document.getElementById(selectedRole==='driver'?'driverForm':'traderForm');if(form)form.querySelectorAll('input,select,textarea').forEach(el=>{if(!el.id||el.type==='file'||!(el.id in data))return;if(el.type==='checkbox')el.checked=!!data[el.id];else el.value=data[el.id]});if(data.trailerType==='other')document.getElementById('otherTypeField').classList.remove('hidden')}catch(e){showDraftError('تعذّرت قراءة مسودة هذا الجهاز. أكمل البيانات من جديد، ولن تُرسل إلا عند الضغط على حفظ.')}}
function clearDraft(){if(currentUser)try{['driver','trader','new'].forEach(r=>{localStorage.removeItem('obbo_draft_'+currentUser.uid+'_'+r);sessionStorage.removeItem('obbo_draft_'+currentUser.uid+'_'+r)});localStorage.removeItem('obbo_draft_role_'+currentUser.uid);sessionStorage.removeItem('obbo_draft_'+currentUser.uid);showDraftError('')}catch(_){}formDirty=false}
['driverForm','traderForm'].forEach(formId=>{const form=document.getElementById(formId);form.addEventListener('input',()=>{formDirty=true;saveDraft()});form.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target&&e.target.tagName!=='TEXTAREA'&&e.target.tagName!=='BUTTON')e.preventDefault()})});
window.addEventListener('pagehide',saveDraft);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')saveDraft()});
function restrictPendingDeletion(scheduled,expired,requiresInteractive){
 pendingDeletion=true;
 const statusView=document.getElementById('statusView');
 statusView.classList.remove('hidden');
 const dateText=deletionDateText(scheduled);
 // شاشة انتظار صريحة: الطلب ما زال معلقاً ولم يُلغَ، وفتح
 // الصفحة دون إعادة تسجيل الدخول لا يلغيه؛ الإلغاء بإعادة تسجيل
 // الدخول فعلياً بحساب جوجل خلال المهلة.
 statusView.textContent=expired
  ?'انتهت مهلة انتظار حذف حسابك، والحذف النهائي قيد التنفيذ . تواصل مع إدارة OBBO عبر البريد الإلكتروني obbolibya@gmail.com.'
  :('طلب حذف حسابك ما زال معلّقاً ولم يُلغَ'+(dateText?'، وسيُحذف حسابك نهائياً بعد '+dateText+'':'، وسيُحذف حسابك نهائياً عند انقضاء مهلة الانتظار')+'. فتح الصفحة دون إعادة تسجيل الدخول لا يلغي الطلب، فلا يمكنك تعديل ملفك الآن. لإلغاء الحذف سجّل الخروج ثم أعد تسجيل الدخول فعلياً بالحساب نفسه خلال مهلة الانتظار، فيُلغى طلب الحذف تلقائياً، أو تواصل مع إدارة OBBO عبر البريد الإلكتروني obbolibya@gmail.com.'+((currentData&&currentData.status==='suspended')?' حسابك موقوف أيضاً من الإدارة، وإلغاء طلب الحذف لا يرفع الإيقاف.':''));
 if(!expired){
  const actions=document.createElement('div');actions.className='actions';
  const btn=document.createElement('button');btn.className='primary';btn.type='button';
  btn.textContent='تسجيل الخروج ثم إعادة الدخول لإلغاء الحذف';
  btn.addEventListener('click',logoutAndReload);
  actions.appendChild(btn);statusView.appendChild(actions);
 }
 document.getElementById('driverForm').classList.add('hidden');
 document.getElementById('traderForm').classList.add('hidden');
}
function clearLocalDeletionFields(){
 pendingDeletion=false;
 if(currentData){delete currentData.deletion_status;delete currentData.deletion_source;delete currentData.deletion_requested_at;delete currentData.deletion_scheduled_at;}
}
// إعادة تسجيل الدخول خلال مهلة الحذف الذاتي تلغي الطلب
// تلقائياً عند الخادم، بلا زر صريح وبلا علامة إضافية،
// للموقوف وغيره، وإلغاء الحذف لا يرفع الإيقاف. يرجع true
// إن بقي الحساب مقيّداً (مهلة منقضية أو تعذّر الإلغاء)،
// وfalse إن لم يوجد طلب معلّق أو أُلغي الطلب فيكمل الدخول
// عادياً إلى بقية الإجراءات.
async function handlePendingDeletionOnLogin(check){
 const pending=deletionPending(check)||(currentData&&currentData.deletion_status==='pending');
 if(!pending)return false;
 const scheduled=deletionScheduledAt(check)||deletionScheduledAt(currentData);
 if(deletionExpired(check)||deletionExpired(currentData)){
  showOnly(accountView);document.getElementById('accountSkeleton').classList.remove('hidden');document.getElementById('driverForm').classList.add('hidden');document.getElementById('traderForm').classList.add('hidden');document.getElementById('accountSummary').classList.add('hidden');document.getElementById('roleSwitch').classList.add('hidden');restrictPendingDeletion(scheduled,true);return true;
 }
 let actuallyCancelled=false;
 try{
  const result=await accountDeletionRequest('cancel');
  actuallyCancelled=!!(result&&result.cancelled===true);
  if(!actuallyCancelled){
   // رد الخادم الصريح cancelled=false مع pending=true يعني
   // أن الدخول الحالي جلسة محفوظة لا دخولاً تفاعلياً جديداً
   // بجوجل، فالطلب قائم: شاشة انتظار، ولا افتراض للإلغاء.
   if(result&&result.cancelled===false&&deletionPending(result)){
    showOnly(accountView);document.getElementById('accountSkeleton').classList.remove('hidden');document.getElementById('driverForm').classList.add('hidden');document.getElementById('traderForm').classList.add('hidden');document.getElementById('accountSummary').classList.add('hidden');document.getElementById('roleSwitch').classList.add('hidden');
    restrictPendingDeletion(deletionScheduledAt(result)||scheduled,deletionExpired(result),window.ObboCommon.requiresInteractiveSignIn(result));
    return true;
   }
   // أي رد آخر غير حاسم يُحسم بفحص جديد عند الخادم: لا
   // يُكمل الدخول إلا بفحص صريح pending=false، وإن بقي
   // طلب معلّق أو تعذر الفحص بقي الحساب في شاشة الانتظار.
   let recheck=null;try{recheck=await accountDeletionRequest('check');}catch(_){}
   if(!recheck||recheck.pending!==false||deletionPending(recheck)){
    showOnly(accountView);document.getElementById('accountSkeleton').classList.remove('hidden');document.getElementById('driverForm').classList.add('hidden');document.getElementById('traderForm').classList.add('hidden');document.getElementById('accountSummary').classList.add('hidden');document.getElementById('roleSwitch').classList.add('hidden');
    restrictPendingDeletion(deletionScheduledAt(recheck)||scheduled,deletionExpired(recheck),window.ObboCommon.requiresInteractiveSignIn(recheck));
    return true;
   }
  }
 }catch(e){
  showOnly(accountView);document.getElementById('accountSkeleton').classList.remove('hidden');document.getElementById('driverForm').classList.add('hidden');document.getElementById('traderForm').classList.add('hidden');document.getElementById('accountSummary').classList.add('hidden');document.getElementById('roleSwitch').classList.add('hidden');restrictPendingDeletion(scheduled,false);
  showMessage(safeError(e,'تعذّر إلغاء طلب حذف حسابك تلقائياً. سجّل الخروج ثم أعد تسجيل الدخول، أو تواصل مع إدارة OBBO عبر البريد الإلكتروني obbolibya@gmail.com.'),'error');
  return true;
 }
 clearLocalDeletionFields();
 // إشعار واضح مرة واحدة عند الإلغاء الفعلي وحده: إن كان
 // الطلب قد أُلغي من قبل (cancelled=false والفحص الجديد
 // بلا طلب معلّق) يكمل الدخول بلا إشعار مكرر.
 if(actuallyCancelled)showMessage('لقد تم إلغاء حذف حسابك. أعدت تسجيل الدخول خلال مهلة الانتظار، فأُلغي طلب حذف حسابك تلقائياً ولن يُحذف حسابك.'+((currentData&&currentData.status==='suspended')?' حسابك موقوف أيضاً من الإدارة، وإلغاء طلب الحذف لا يرفع الإيقاف.':''),'success');
 return false;
}
// ترتيب الإجراءات كما في التطبيق: موافقة الخصوصية أولاً، ثم
// الدخول بجوجل، ثم اختيار نوع الحساب للحساب الجديد، ثم إكمال
// الملف. الدور لا يُختار قبل التسجيل أبداً.
async function routeCurrentUser(){
 if(!privacyAccepted()){showOnly(consentView);return}
 const user=auth.currentUser;
 if(!user){showOnly(loginView);return}
 const isPasswordUser=(user.providerData||[]).some(p=>p.providerId==='password');
 { // تأكيد البريد اختياري: لا يمنع إكمال التسجيل؛ تنبيه اختياري في الحساب مع إعادة إرسال
  document.getElementById('verifyEmailAddress').textContent=user.email||'';
  const ov=document.getElementById('optionalVerifyBanner');if(ov)ov.hidden=!(isPasswordUser&&!user.emailVerified);
 }
 await loadAccount(user);
}
async function loadAccount(user){showOnly(loadingView);
 currentUser=user;
 const snap=await db.collection('users').doc(user.uid).get();
 currentData=snap.exists?snap.data():null;
 if(currentData&&currentData.deletion_status==='pending'){
  let check=null;try{check=await accountDeletionRequest('check');}catch(_){}
  if(await handlePendingDeletionOnLogin(check))return;
  // أُلغي الطلب بإعادة تسجيل الدخول: يكمل التوجيه عادياً أسفل.
 }
 if(!currentData||!currentData.user_type){
  // الجديد يختار نوع حسابه أولاً، ولا يُفتح نموذج ولا يُنشأ
  // ملف قبل اختياره. المسودة المحفوظة تُستعاد بعد الاختيار.
  profileCreated=false;selectedRole='';
  showOnly(accountView);
  document.getElementById('accountTitle').textContent='اختر نوع حسابك';
  document.getElementById('accountSkeleton').classList.add('hidden');
  document.getElementById('driverForm').classList.add('hidden');
  document.getElementById('traderForm').classList.add('hidden');
  document.getElementById('accountSummary').classList.add('hidden');
  document.getElementById('statusView').classList.add('hidden');
  const roleSwitch=document.getElementById('roleSwitch');
  roleSwitch.classList.remove('hidden');
  roleSwitch.querySelectorAll('[data-role]').forEach(b=>{b.classList.remove('selected');b.setAttribute('aria-pressed','false')});
  return;
 } selectedRole=currentData.user_type;
 await proceedExistingAccount(user,false);
}
// بدء التسجيل بعد اختيار الدور: فحص الحظر وإنشاء الملف عند
// الخادم وحده، كما في التطبيق، فالمحظور يُنشأ موقوفاً.
async function enterCompletion(role){if(profileCreated||editingComplete||(currentData&&currentData.is_complete))return;if(selectedRole&&selectedRole!==role)saveDraft();selectedRole=role;profileCreated=false;currentData={uid:currentUser.uid,email:currentUser.email||'',user_type:role,status:'pending',is_complete:false};try{localStorage.setItem('obbo_draft_role_'+currentUser.uid,role)}catch(_){}await proceedExistingAccount(currentUser,true)} document.querySelectorAll('#roleSwitch [data-role]').forEach(btn=>btn.addEventListener('click',()=>{if(profileCreated||editingComplete||(currentData&&currentData.is_complete))return;const form=document.getElementById(btn.dataset.role==='driver'?'driverForm':'traderForm');if(currentData&&currentData.user_type===btn.dataset.role&&form&&!form.classList.contains('hidden'))return;enterCompletion(btn.dataset.role)})); async function startCompletion(role){const user=currentUser;const deletion=await accountDeletionRequest('check',user.uid);if(deletion&&deletion.pending){await handlePendingDeletionOnLogin(deletion);return}profileCreated=false;currentData={uid:user.uid,email:user.email||'',user_type:role,status:'pending',is_complete:false};await proceedExistingAccount(user,true)}async function ensureProfileCreated(){if(profileCreated)return;await userAccessRequest('create_profile',{userType:selectedRole},currentUser.uid);profileCreated=true;document.getElementById('roleSwitch').classList.add('hidden');await reloadCurrentData();if(currentData.status==='suspended')throw new Error('حسابك موقوف. تواصل مع الدعم.')}async function beginOnboarding(role){
 const user=auth.currentUser;
 if(!user)throw new Error('سجّل الدخول أولاً');
 if(role!=='driver'&&role!=='trader')throw new Error('اختر نوع الحساب للمتابعة');
 const uid=user.uid;
 let banned=false;
 if(!currentData||currentData.status!=='suspended'){
  const check=await accountDeletionRequest('check');
  banned=!!(check&&check.banned===true);
  if(await handlePendingDeletionOnLogin(check))return;
 }
 const created=await userAccessRequest('create_profile',{userType:role},uid);
 banned=banned||created.status==='suspended';
 const snap=await db.collection('users').doc(user.uid).get();
 currentData=snap.exists?snap.data():{uid:user.uid,email:user.email||'',user_type:role,status:created.status||'pending',is_complete:false};
 selectedRole=currentData.user_type||role;
 if(banned||currentData.status==='suspended'){
  showOnly(accountView);document.getElementById('accountSkeleton').classList.remove('hidden');document.getElementById('driverForm').classList.add('hidden');document.getElementById('traderForm').classList.add('hidden');document.getElementById('accountSummary').classList.add('hidden');document.getElementById('roleSwitch').classList.add('hidden');
  const statusView=document.getElementById('statusView');statusView.classList.remove('hidden');
  statusView.textContent=banned?'حُظر هذا الحساب من استخدام OBBO بسبب إيقاف سابق، ولا يمكنك إنشاء حساب جديد أو استعمال الخدمة بهذه الهوية ما دام الحظر قائماً. إن كنت ترى أن هذا خطأ، أو أردت الاستئناف، تواصل مع إدارة OBBO عبر البريد الإلكتروني obbolibya@gmail.com.':'حسابك موقوف من الإدارة، فلا يمكنك تعديل الملف من الموقع. أمامك 60 يوماً من تاريخ الإيقاف لمراجعة أسباب الإيقاف والاستئناف عبر البريد الإلكتروني obbolibya@gmail.com، وبعد انقضاء هذه المهلة تُحذف سجلاتك وتبقى بصمة هويتك محظورة. ويستطيع صاحب الحساب الموقوف أن يطلب حذف حسابه بنفسه من صفحة حذف الحساب.';
  document.getElementById('driverForm').classList.add('hidden');document.getElementById('traderForm').classList.add('hidden');
  return;
 }
 await enterCompletion(role);
}
function updateStatusView(status,banned){
 const statusView=document.getElementById('statusView');statusView.classList.remove('hidden');
 if(status==='suspended')statusView.textContent=banned?'حُظر هذا الحساب من استخدام OBBO بسبب إيقاف سابق، ولا يمكنك إنشاء حساب جديد أو استعمال الخدمة بهذه الهوية ما دام الحظر قائماً. إن كنت ترى أن هذا خطأ، أو أردت الاستئناف، تواصل مع إدارة OBBO عبر البريد الإلكتروني obbolibya@gmail.com.':'حسابك موقوف من الإدارة، فلا يمكنك تعديل الملف من الموقع. أمامك 60 يوماً من تاريخ الإيقاف لمراجعة أسباب الإيقاف والاستئناف عبر البريد الإلكتروني obbolibya@gmail.com، وبعد انقضاء هذه المهلة تُحذف سجلاتك وتبقى بصمة هويتك محظورة. ويستطيع صاحب الحساب الموقوف أن يطلب حذف حسابه بنفسه من صفحة حذف الحساب.';
 else if(status==='rejected')statusView.textContent=verificationLabel();
 else if(status==='pending')statusView.textContent=verificationLabel();
 else if(status==='verified')statusView.textContent=verificationLabel();
 else statusView.textContent='حالة حسابك غير معروفة في الموقع، فلا يمكن تعديل الملف من هنا حتى تراجعها الإدارة. سجّل الخروج، أو تواصل مع إدارة OBBO عبر البريد الإلكتروني obbolibya@gmail.com.';
 return statusView;
}
function verificationLabel(){const s=currentData&&currentData.status;return 'حالة التوثيق: '+(s==='verified'?'موثق':s==='rejected'?('مرفوض'+(currentData.rejection_reason?': '+currentData.rejection_reason:'')):'في الانتظار')} function renderAccountSummary(){const box=document.getElementById('accountSummary');const form=document.getElementById(selectedRole==='driver'?'driverForm':'traderForm');document.getElementById('accountVerification').textContent=verificationLabel();const note=document.getElementById('accountCompleteNote');note.textContent=accountNotice||(justCompleted?'اكتمل تسجيلك بنجاح.':'تسجيلك مكتمل.');note.classList.remove('hidden');const rows=[];if(form)form.querySelectorAll('input,select,textarea').forEach(el=>{if(!el.id||el.type==='file'||el.type==='hidden'||el.type==='password')return;const value=el.type==='checkbox'?(el.checked?'نعم':'لا'):(el.tagName==='SELECT'?(el.options[el.selectedIndex]?el.options[el.selectedIndex].text:''):el.value);if(!value)return;let label='';const lab=el.closest('label')||document.querySelector('label[for="'+el.id+'"]');if(lab)label=lab.textContent.replace(value,'').trim();rows.push('<p><strong>'+escHtml(label||el.id)+':</strong> '+escHtml(value)+'</p>')});document.getElementById('accountDetails').innerHTML=rows.join('');document.getElementById('accountSkeleton').classList.add('hidden');box.classList.remove('hidden');document.getElementById('driverForm').classList.add('hidden');document.getElementById('traderForm').classList.add('hidden');document.getElementById('roleSwitch').classList.add('hidden');document.getElementById('statusView').classList.add('hidden')} document.getElementById('editAccountBtn').addEventListener('click',()=>{editingComplete=true;justCompleted=false;accountNotice='';proceedExistingAccount(currentUser,false)}); document.getElementById('accountLogoutBtn').addEventListener('click',()=>logoutAndReload()); async function proceedExistingAccount(user,isNewAccount){
 showOnly(accountView);document.getElementById('accountTitle').textContent=editingComplete?'تعديل بيانات الحساب':'إكمال بيانات الحساب';document.getElementById('accountSkeleton').classList.remove('hidden');document.getElementById('driverForm').classList.add('hidden');document.getElementById('traderForm').classList.add('hidden');document.getElementById('accountSummary').classList.add('hidden');document.getElementById('roleSwitch').classList.add('hidden');
 let banned=false,deletionCheck=null;document.getElementById('logoutBtn').classList.remove('hidden');const roleLocked=profileCreated||currentData.is_complete===true||editingComplete;if(roleLocked&&currentData.user_type)selectedRole=currentData.user_type;const roleSwitch=document.getElementById('roleSwitch');roleSwitch.classList.toggle('hidden',roleLocked);roleSwitch.querySelectorAll('[data-role]').forEach(b=>{b.classList.toggle('selected',b.dataset.role===selectedRole);b.setAttribute('aria-pressed',b.dataset.role===selectedRole?'true':'false')});
 if(!isNewAccount){
  try{await userAccessRequest('sync',null,user.uid);}catch(_){}
  try{deletionCheck=await accountDeletionRequest('check',user.uid);banned=!!(deletionCheck&&deletionCheck.banned===true);}catch(e){}
  if(await handlePendingDeletionOnLogin(deletionCheck))return;
 }
 const role=currentData.user_type;
 const status=currentData.status===undefined||currentData.status===null||currentData.status===''?'pending':currentData.status;
 updateStatusView(status,banned);document.getElementById('accountSummary').classList.add('hidden');document.getElementById('accountSkeleton').classList.add('hidden');const submitBtn=document.getElementById(role==='driver'?'saveDriver':'saveTrader');if(submitBtn)submitBtn.textContent=editingComplete?'حفظ التعديلات':'حفظ ومتابعة';if(currentData.is_complete===true&&!editingComplete&&status!=='suspended'){if(role==='driver')fillDriver();else fillTrader();renderAccountSummary();return}
 document.getElementById('driverForm').classList.add('hidden');
 document.getElementById('traderForm').classList.add('hidden');
 if(role!=='driver'&&role!=='trader'){
  document.getElementById('statusView').textContent='نوع حسابك غير معروف في الموقع، فلا يمكن فتح نموذج تعديله من هنا. سجّل الخروج، أو تواصل مع إدارة OBBO عبر البريد الإلكتروني obbolibya@gmail.com لمراجعة نوع الحساب.';
  return;
 }
 if(!['suspended','rejected','pending','verified'].includes(status))return;
 if(status==='suspended')return;
 if(role==='driver'){
  document.getElementById('driverForm').classList.remove('hidden');fillDriver();restoreDraft();restoreDraftFiles();
  loadTruckTypes();
  await loadTruckStatus(user);
 }else{
  document.getElementById('traderForm').classList.remove('hidden');fillTrader();restoreDraft();restoreDraftFiles();updateBusinessPageHost();
  requestAnimationFrame(()=>{ensureLeaflet().then(()=>initBusinessMap()).catch(()=>showMapFallback())});
 }
}
function escHtml(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}function renderTrucks(){const list=document.getElementById('trucksList');list.innerHTML=trucksCache.map(t=>{const st=t.status==='verified'?['موثّقة','verified']:t.status==='rejected'?['مرفوضة','rejected']:['قيد المراجعة','pending'];return `<div class="truck-card"><h3>${escHtml(t.name||'شاحنة')}</h3><span class="truck-badge ${st[1]}">${st[0]}</span><p>اللوحة: ${escHtml(t.plate_number||'—')} · نوع المقطورة: ${escHtml(t.trailer_type_name||t.trailer_type_other||'—')} · أقصى حمولة: ${escHtml(t.max_payload_kg??'—')} كجم</p>${t.status==='rejected'&&t.rejection_reason?`<p class="note">سبب الرفض: ${escHtml(t.rejection_reason)}</p>`:''}<div class="truck-actions"><button type="button" class="secondary" data-truck-act="rename" data-truck-id="${t.id}">تغيير الاسم الرمزي</button>${st[1]!=='verified'?`<button type="button" class="secondary" data-truck-act="edit" data-truck-id="${t.id}">تعديل وإعادة تقديم</button>`:''}<button type="button" class="danger" data-truck-act="delete" data-truck-id="${t.id}">حذف الشاحنة</button></div></div>`}).join('');document.getElementById('trucksListSection').classList.toggle('hidden',!trucksCache.length);if(trucksCache.length&&!editingTruckId&&!addingTruck)document.getElementById('truckSection').classList.add('hidden');if(!trucksCache.length)document.getElementById('truckSection').classList.remove('hidden')}async function truckAction(act,id){const t=trucksCache.find(x=>x.id===id);if(!t||!currentUser)return;try{if(act==='rename'){const n=prompt('الاسم الرمزي للشاحنة',t.name||'');if(n&&n.trim()){await db.collection('trucks').doc(id).update({name:n.trim(),updated_at:firebase.firestore.FieldValue.serverTimestamp()});await loadTruckStatus(currentUser)}}else if(act==='delete'){if(!confirm('حذف هذه الشاحنة؟ يمكنك كتابتها من جديد بعد الحذف.'))return;const b=db.batch();b.delete(db.collection('trucks').doc(id));if(t.plate_number)b.delete(db.collection('plate_numbers').doc(t.plate_number));await b.commit();editingTruckId=null;addingTruck=false, profileCreated=true;await loadTruckStatus(currentUser);showMessage('حُذفت الشاحنة. يمكنك إضافتها من جديد.','success')}else if(act==='edit'){editingTruckId=id;addingTruck=false, profileCreated=true;document.getElementById('truckName').value=t.name||'';document.getElementById('plateNumber').value=t.plate_number||'';document.getElementById('maxPayload').value=t.max_payload_kg?t.max_payload_kg/1000:'';const sel=document.getElementById('trailerType');if(t.trailer_type_id&&[...sel.options].some(o=>o.value===t.trailer_type_id)){sel.value=t.trailer_type_id;document.getElementById('otherType').value=''}else{sel.value='other';document.getElementById('otherType').value=t.trailer_type_other||t.trailer_type_name||''}document.getElementById('ownership').checked=true;document.getElementById('otherTypeField').classList.toggle('hidden',sel.value!=='other');document.getElementById('truckSection').classList.remove('hidden');document.getElementById('truckSection').scrollIntoView({behavior:'smooth'});showMessage('عدّل بيانات الشاحنة ثم اضغط حفظ التعديلات لإعادة تقديمها للمراجعة. الصور اختيارية عند التعديل إن لم تتغير.','success')}}catch(e){console.error(e);showMessage('تعذّر تنفيذ العملية على الشاحنة. حاول مرة أخرى.','error')}}document.getElementById('trucksList').addEventListener('click',e=>{const b=e.target.closest('[data-truck-act]');if(b)truckAction(b.dataset.truckAct,b.dataset.truckId)});document.getElementById('addTruckBtn').addEventListener('click',()=>{editingTruckId=null;addingTruck=true;['truckName','plateNumber','maxPayload','otherType'].forEach(id=>document.getElementById(id).value='');document.getElementById('ownership').checked=false;document.getElementById('trailerType').value='';document.getElementById('otherTypeField').classList.add('hidden');['bookletFile','truckFile','trailerFile'].forEach(id=>{document.getElementById(id).value='';draftPhotoDelete(id)});['bookletPreview','truckPreview','trailerPreview'].forEach(id=>setPreview(document.getElementById(id),null));['bookletClearBtn','truckClearBtn','trailerClearBtn'].forEach(id=>document.getElementById(id).classList.add('hidden'));document.getElementById('truckSection').classList.remove('hidden');document.getElementById('truckSection').scrollIntoView({behavior:'smooth'})});async function loadTruckStatus(user){
 truckStatusKnown=false;truckBlocked=false;hasTruck=false;
 const loading=document.getElementById('truckLoading'),errorBox=document.getElementById('truckError');
 loading.classList.remove('hidden');errorBox.classList.add('hidden');
 document.getElementById('truckSection').classList.add('hidden');
 document.getElementById('truckNote').classList.add('hidden');
 try{
  const snap=await db.collection('trucks').where('driver_id','==',user.uid).get();
  const trucks=[];snap.forEach(doc=>trucks.push({id:doc.id,...doc.data()}));trucksCache=trucks;renderTrucks();
  const active=trucks.find(t=>t.status==='verified'||t.status==='pending');
  const rejected=trucks.find(t=>t.status==='rejected');
  const unknown=trucks.find(t=>!['verified','pending','rejected'].includes(t.status));
  truckStatusKnown=true;
  loading.classList.add('hidden');
  if(active){
   hasTruck=true;
   const note=document.getElementById('truckNote');
   note.textContent='';
   note.classList.remove('hidden');
  }else if(unknown){
   truckBlocked=true;
   document.getElementById('truckErrorText').textContent='حالة شاحنتك المسجلة غير معروفة في الموقع، فقسم الشاحنة مقفل حتى لا تُنشأ شاحنة مكررة. تواصل مع إدارة OBBO عبر البريد الإلكتروني obbolibya@gmail.com.';
   errorBox.classList.remove('hidden');
  }else{
   hasTruck=false;
   document.getElementById('truckSection').classList.remove('hidden');
   if(rejected){
    const note=document.getElementById('truckNote');
    note.textContent='شاحنتك السابقة مرفوضة'+(rejected.rejection_reason?': '+rejected.rejection_reason:'')+'. أدخل بيانات شاحنة جديدة أسفل لاستبدالها.';
    note.classList.remove('hidden');
   }
  }
 }catch(e){
  loading.classList.add('hidden');
  document.getElementById('truckErrorText').textContent='تعذر التحقق من شاحنتك المسجلة، فقسم الشاحنة والحفظ مقفلان حتى ينجح التحقق حتى لا تُنشأ شاحنة مكررة. راجع الاتصال ثم أعد التحقق.';
  errorBox.classList.remove('hidden');
 }
}
document.getElementById('truckRetryBtn').addEventListener('click',()=>{if(currentUser)loadTruckStatus(currentUser)});
function fillDriver(){
 const verified=currentData.status==='verified';
 setPhotoNote('faceExistingNote',currentData.photo_url?'stored':null);
 if(currentData.photo_url)setPreview(document.getElementById('facePreview'),currentData.photo_url);
 const now=new Date();
 const birthInput=document.getElementById('birthDate');
 birthInput.max=localDateText(new Date(now.getFullYear()-18,now.getMonth(),now.getDate()));birthInput.min='1940-01-01';
 const stored=storedBirthDate(currentData.birth_date);
 birthInput.value=stored?stored.text:'';
 document.getElementById('driverName').value=currentData.full_name||'';
 document.getElementById('driverName').disabled=verified&&!!currentData.full_name;
 birthInput.disabled=verified&&!!stored;
 document.getElementById('driverPhone').value=currentData.phone||'';
 if(currentData.id_document_url){
  setPreview(document.getElementById('licensePreview'),currentData.id_document_url);
  setPhotoNote('licenseExistingNote','stored');
  document.getElementById('licenseClearBtn').classList.remove('hidden');
 }
}
function fillTrader(){
 const verified=currentData.status==='verified';
 document.getElementById('traderName').value=currentData.full_name||'';
 document.getElementById('traderName').disabled=verified&&!!currentData.full_name;
 document.getElementById('traderPhone').value=currentData.phone||'';
 document.getElementById('businessName').value=currentData.business_name||'';
 document.getElementById('businessType').value=currentData.business_type||'';
 document.getElementById('businessLocation').value=currentData.business_location||'';
 document.getElementById('latitude').value=currentData.business_latitude??'';
 document.getElementById('longitude').value=currentData.business_longitude??'';
 document.getElementById('businessPage').value=currentData.business_page_url||'';
 traderLicenseCleared=false;
 if(currentData.id_document_url){
  setPreview(document.getElementById('traderLicensePreview'),currentData.id_document_url);
  setPhotoNote('traderLicenseExistingNote','stored');
  document.getElementById('traderLicenseClearBtn').classList.remove('hidden');
 }
}
function updateBusinessPageHost(){
 const hostEl=document.getElementById('businessPageHost');
 try{const result=validBusinessPage(document.getElementById('businessPage').value);hostEl.textContent=result.host||'لم يُدخل رابط بعد'}
 catch(_){hostEl.textContent='رابط غير صحيح بعد'}
}
document.getElementById('businessPage').addEventListener('input',updateBusinessPageHost);
document.getElementById('businessPage').addEventListener('blur',updateBusinessPageHost);
async function loadTruckTypes(){
 if(truckTypesLoaded)return;
 const select=document.getElementById('trailerType'),status=document.getElementById('truckTypesStatus'),retry=document.getElementById('truckTypesRetryBtn');
 let previous=select.value;if(!previous){try{const key=draftKey();const draft=key?JSON.parse(localStorage.getItem(key)||sessionStorage.getItem(key)||'{}'):{};previous=draft.trailerType||''}catch(_){}}
 status.textContent='جارٍ تحميل أنواع المقطورات…';retry.classList.add('hidden');
 try{
  const snap=await db.collection('truckTypes').get();
  const names=[];
  snap.forEach(doc=>{const d=doc.data();if(d.name)names.push({id:doc.id,name:d.name,imageUrl:d.imageUrl||''})});
  select.innerHTML='';const placeholder=document.createElement('option');placeholder.value='';placeholder.textContent='اختر النوع';select.appendChild(placeholder);
  names.forEach(item=>{const o=document.createElement('option');o.value=item.id;o.textContent=item.name;o.dataset.image=item.imageUrl;select.appendChild(o)});
  const other=document.createElement('option');other.value='other';other.textContent='أخرى';select.appendChild(other);
  if(previous&&[...select.options].some(o=>o.value===previous))select.value=previous;
  document.getElementById('otherTypeField').classList.toggle('hidden',select.value!=='other');
  truckTypesLoaded=true;
  status.textContent=names.length?'':'لا توجد أنواع مقطورات مسجلة بعد. اختر «أخرى» واكتب النوع، أو أعد المحاولة لاحقاً.';
  retry.classList.toggle('hidden',names.length>0);
 }catch(e){
  truckTypesLoaded=false;
  if(![...select.options].some(o=>o.value==='other')){const other=document.createElement('option');other.value='other';other.textContent='أخرى';select.appendChild(other)}
  status.textContent='تعذر تحميل أنواع المقطورات. راجع الاتصال ثم أعد تحميلها من الزر أسفل دون إعادة تحميل الصفحة، حتى لا تفقد ما أدخلته.';
  retry.classList.remove('hidden');
 }
}
document.getElementById('truckTypesRetryBtn').addEventListener('click',loadTruckTypes);
document.getElementById('trailerType').addEventListener('change',e=>document.getElementById('otherTypeField').classList.toggle('hidden',e.target.value!=='other'));
preview(document.getElementById('licenseFile'),document.getElementById('licensePreview'),document.getElementById('licenseClearBtn'));
preview(document.getElementById('bookletFile'),document.getElementById('bookletPreview'),document.getElementById('bookletClearBtn'));
preview(document.getElementById('truckFile'),document.getElementById('truckPreview'),document.getElementById('truckClearBtn'));
preview(document.getElementById('trailerFile'),document.getElementById('trailerPreview'),document.getElementById('trailerClearBtn'));
preview(document.getElementById('traderLicense'),document.getElementById('traderLicensePreview'),document.getElementById('traderLicenseClearBtn'));
document.getElementById('traderLicenseClearBtn').addEventListener('click',()=>{traderLicenseCleared=true;document.getElementById('traderLicenseExistingNote').classList.add('hidden')});
document.getElementById('licenseClearBtn').addEventListener('click',()=>{if(currentData&&currentData.id_document_url&&!document.getElementById('licenseFile').files[0]){setPreview(document.getElementById('licensePreview'),currentData.id_document_url);setPhotoNote('licenseExistingNote','stored')}});

let businessMap,businessMarker,leafletPromise=null,nominatimSeq=0;
function showMapFallback(){
 document.getElementById('mapStatus').textContent='تعذر تحميل الخريطة. أعد تحميلها من الزر أسفل.';
 document.getElementById('mapRetryBtn').classList.remove('hidden');
}
function ensureLeaflet(){
 if(typeof L!=='undefined')return Promise.resolve();
 if(leafletPromise)return leafletPromise;
 leafletPromise=new Promise((resolve,reject)=>{
  const css=document.createElement('link');
  css.rel='stylesheet';css.href='https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
  css.integrity='sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=';css.crossOrigin='';
  document.head.appendChild(css);
  const script=document.createElement('script');
  script.src='https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
  script.integrity='sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=';script.crossOrigin='';
  script.onload=()=>resolve();
  script.onerror=()=>{leafletPromise=null;reject(new Error('leaflet-load-failed'))};
  document.head.appendChild(script);
 });
 return leafletPromise;
}
document.getElementById('mapRetryBtn').addEventListener('click',()=>{
 document.getElementById('mapRetryBtn').classList.add('hidden');
 ensureLeaflet().then(()=>initBusinessMap()).catch(()=>showMapFallback());
});
function setBusinessPoint(lat,lon,sourceText){
 document.getElementById('latitude').value=Number(lat).toFixed(6);
 document.getElementById('longitude').value=Number(lon).toFixed(6);
 formDirty=true;saveDraft();
 if(businessMap&&typeof L!=='undefined'){
  if(businessMarker)businessMarker.setLatLng([lat,lon]);
  else businessMarker=L.marker([lat,lon]).addTo(businessMap);
  businessMap.setView([lat,lon],Math.max(businessMap.getZoom(),16));
 }
 if(sourceText)document.getElementById('mapStatus').textContent=sourceText;
}
async function reverseGeocode(lat,lon){
 const seq=++nominatimSeq;
 try{
  const r=await window.ObboCommon.fetchWithTimeout('https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat='+encodeURIComponent(lat)+'&lon='+encodeURIComponent(lon)+'&accept-language=ar',{headers:{Accept:'application/json'}},8000);
  if(seq!==nominatimSeq)return;
  if(!r.ok)throw new Error('nominatim');
  const j=await r.json();
  if(seq!==nominatimSeq)return;
  const a=j.address||{};
  const place=a.city||a.town||a.village||a.state||j.display_name||'';
  if(place)document.getElementById('businessLocation').value=place;
  document.getElementById('mapStatus').textContent=place?'حُددت نقطة النشاط.':'حُددت نقطة النشاط.';
 }catch(_){
  if(seq!==nominatimSeq)return;
  document.getElementById('mapStatus').textContent='حُددت نقطة النشاط.';
 }
}
function refreshBusinessMap(){
 if(!businessMap)return;
 requestAnimationFrame(()=>{
  businessMap.invalidateSize();
  const lat=parseFloat(document.getElementById('latitude').value),lon=parseFloat(document.getElementById('longitude').value);
  if(isFinite(lat)&&isFinite(lon)){
   if(businessMarker)businessMarker.setLatLng([lat,lon]);
   else businessMarker=L.marker([lat,lon]).addTo(businessMap);
   businessMap.setView([lat,lon],Math.max(businessMap.getZoom(),16));
  }
 });
 setTimeout(()=>businessMap&&businessMap.invalidateSize(),350);
}
function initBusinessMap(){
 if(typeof L==='undefined'){showMapFallback();return}
 if(businessMap){refreshBusinessMap();return}
 const mapEl=document.getElementById('businessMap');
 if(!mapEl||mapEl.offsetParent===null)return;
 const latValue=parseFloat(document.getElementById('latitude').value),lonValue=parseFloat(document.getElementById('longitude').value);
 const hasPoint=isFinite(latValue)&&isFinite(lonValue);
 businessMap=L.map('businessMap').setView(hasPoint?[latValue,lonValue]:[27,17],hasPoint?13:6);
 L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap contributors'}).addTo(businessMap);
 if(hasPoint)businessMarker=L.marker([latValue,lonValue]).addTo(businessMap);
 businessMap.on('click',e=>{if(businessMap.getZoom()<10){businessMap.setView(e.latlng,11);return;}
  setBusinessPoint(e.latlng.lat,e.latlng.lng,'حُددت نقطة النشاط.');
  reverseGeocode(e.latlng.lat,e.latlng.lng);
 });
 refreshBusinessMap();
}
window.addEventListener('resize',()=>{if(businessMap)businessMap.invalidateSize()});
['latitude','longitude'].forEach(id=>document.getElementById(id).addEventListener('change',()=>{
 const lat=parseFloat(document.getElementById('latitude').value),lon=parseFloat(document.getElementById('longitude').value);
 if(isFinite(lat)&&isFinite(lon))setBusinessPoint(lat,lon,'حُددت نقطة النشاط.');
}));
document.getElementById('useMyLocationBtn').addEventListener('click',()=>{
 const status=document.getElementById('mapStatus');
 if(!navigator.geolocation){status.textContent='متصفحك لا يدعم تحديد الموقع. اختر النقطة من الخريطة.';return}
 status.textContent='جارٍ طلب موقع جهازك الحالي بعد ضغطك الزر… إن كان هذا موقع منزلك لا موقع نشاطك، فلا تحفظه واختر نقطة النشاط من الخريطة بدلاً منه.';
 navigator.geolocation.getCurrentPosition(p=>{
  setBusinessPoint(p.coords.latitude,p.coords.longitude,'استُعمل موقع جهازك الحالي نقطةً للنشاط.');
  reverseGeocode(p.coords.latitude,p.coords.longitude);
 },()=>{
  status.textContent='تعذر الحصول على موقع جهازك أو رُفض الإذن. اختر نقطة النشاط من الخريطة.';
 },{timeout:10000,maximumAge:0});
});

async function ensureWallet(uid){const ref=db.collection('wallets').doc(uid);const snap=await ref.get();if(!snap.exists)await ref.set({balance:0,updatedAt:firebase.firestore.FieldValue.serverTimestamp()})}

// ----------------------------------------------------------------
// تحدي حيوية وجه السائق في المتصفح
// المكتبة: MediaPipe Face Landmarker من حزمة
// @mediapipe/tasks-vision (ترخيص Apache-2.0)، تعمل على جهاز
// السائق داخل المتصفح: لا فيديو ولا إطارات ولا بيانات وجه
// تخرج إلى أي خادم، ولا قالب حيوي يُحفظ. تُحمَّل عند وصول
// السائق إلى صورة الوجه فقط، فلا تثقل الزائر ولا التاجر.
// حجم أول تحميل مقيس: حزمة الجافاسكربت نحو 137 كيلوبايت،
// وملف WebAssembly نحو 9.4 ميجابايت، وملف النموذج نحو
// 3.8 ميجابايت، قبل ضغط النقل، ثم تُخبأ في المتصفح.
// الحركات والمهلات والعتبات بمحاذاة تحدي التطبيق: ثلاث
// حركات مختلفة بترتيب عشوائي من لف يمين ولف يسار ورمش
// وابتسامة، ورجوع للوضع المحايد بينها، ومهلة تموضع
// 90 ثانية وحركة 60 ثانية ورجوع محايد 45 ثانية ومحاولة
// كلها 5 دقائق، ووجه بعرض 22٪ إلى 88٪ من الإطار.
// اتجاه اللف من وجهة نظر السائق نفسه: المعاينة معكوسة
// كالمرآة، والإحداثيات الخام للكاميرا معاكسة لها، فلف
// السائق رأسه إلى يمينه يحرّك أنفه في الصورة الخام إلى
// اليسار، وعلى هذا بُنيت إشارة الإزاحة أدناه.
// ----------------------------------------------------------------
let capturedFaceFile=null,capturedFaceUrl=null;
const LIVENESS={positioningMs:90000,actionMs:60000,neutralMs:45000,attemptMs:300000,
 minFaceWidth:0.22,maxFaceWidth:0.88,neutralYaw:0.18,turnYaw:0.38,
 blinkClosed:0.50,blinkOpen:0.30,smile:0.50,neutralSmile:0.30,stableFrames:3};
const livenessEls={};
['livenessBox','livenessIntro','livenessStage','livenessPreviewStage','livenessErrorStage','livenessVideo','livenessProgress','livenessInstruction','livenessHint','livenessPreview','livenessError','faceStartBtn','faceRemoveBtn','facePreview','faceExistingNote'].forEach(id=>livenessEls[id]=document.getElementById(id));
let landmarkerPromise=null,livenessStream=null,livenessRaf=null,livenessTimer=null,livenessGeneration=0,livenessBusy=false;
let livenessState=null,livenessPreviewUrl=null,pendingFaceFile=null;

function loadFaceLandmarker(){
 if(landmarkerPromise)return landmarkerPromise;
 landmarkerPromise=(async()=>{
  if(typeof WebAssembly==='undefined')throw new Error('unsupported');
  const vision=await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs');
  const fileset=await vision.FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm');
  const options={baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',delegate:'GPU'},
   runningMode:'VIDEO',numFaces:2,minFaceDetectionConfidence:0.5,minFacePresenceConfidence:0.5,minTrackingConfidence:0.5,
   outputFaceBlendshapes:true,outputFacialTransformationMatrixes:false};
  try{return await vision.FaceLandmarker.createFromOptions(fileset,options)}
  catch(_){options.baseOptions.delegate='CPU';return await vision.FaceLandmarker.createFromOptions(fileset,options)}
 })().catch(e=>{landmarkerPromise=null;throw e});
 return landmarkerPromise;
}
function livenessStage(name){
 [['livenessIntro','intro'],['livenessStage','stage'],['livenessPreviewStage','preview'],['livenessErrorStage','error']]
  .forEach(([id,key])=>livenessEls[id].classList.toggle('hidden',key!==name));
}
function stopLivenessCamera(){
 if(livenessRaf)cancelAnimationFrame(livenessRaf);livenessRaf=null;
 if(livenessTimer){clearInterval(livenessTimer);livenessTimer=null}
 if(livenessStream){livenessStream.getTracks().forEach(t=>t.stop());livenessStream=null}
 const video=livenessEls.livenessVideo;video.pause();video.srcObject=null;
}
function setLivenessBusy(busy){
 livenessBusy=busy;
 ['livenessBeginBtn','livenessRetryBtn','livenessRedoBtn'].forEach(id=>{document.getElementById(id).disabled=busy});
}
function closeLiveness(){
 livenessGeneration++;setLivenessBusy(false);
 stopLivenessCamera();livenessState=null;pendingFaceFile=null;
 livenessEls.livenessBox.classList.add('hidden');
}
function failLiveness(text){
 livenessGeneration++;setLivenessBusy(false);
 stopLivenessCamera();livenessState=null;
 livenessEls.livenessError.textContent=text;livenessStage('error');
}
function shuffleActions(){
 const all=['turnRight','turnLeft','blink','smile'];
 for(let i=all.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[all[i],all[j]]=[all[j],all[i]]}
 return all.slice(0,3);
}
const ACTION_TEXT={turnRight:'لف رأسك إلى اليمين',turnLeft:'لف رأسك إلى اليسار',blink:'ارمش',smile:'ابتسم'};
const ACTION_HINT={turnRight:'أدر رأسك إلى يمينك أكثر قليلاً.',turnLeft:'أدر رأسك إلى يسارك أكثر قليلاً.',blink:'أغمض عينيك لحظة ثم افتحهما.',smile:'ابتسم ابتسامة أوضح للكاميرا.'};
const ORDINALS=['الحركة الأولى من ثلاث','الحركة الثانية من ثلاث','الحركة الثالثة من ثلاث'];
function setLivenessText(instruction,hint,progress){
 livenessEls.livenessInstruction.textContent=instruction;
 livenessEls.livenessHint.textContent=hint||'';
 if(progress!==undefined)livenessEls.livenessProgress.textContent=progress;
}
async function beginLiveness(){
 if(livenessBusy)return;
 const generation=++livenessGeneration;
 setLivenessBusy(true);
 stopLivenessCamera();livenessState=null;
 livenessEls.livenessBox.classList.remove('hidden');
 livenessStage('stage');
 setLivenessText('الكاميرا…','جارٍ تجهيز فحص الوجه على جهازك…','');
 if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){
  failLiveness('متصفحك لا يدعم تشغيل الكاميرا داخل الصفحة. استعمل متصفحاً حديثاً أو جهازاً آخر، ولا تُقبل صورة وجه جاهزة بديلاً عن التحدي.');return;
 }
 let landmarker;
 try{landmarker=await loadFaceLandmarker()}
 catch(e){console.error('Face landmarker load error:',e);
  if(generation!==livenessGeneration)return;
  failLiveness('تعذر تحميل فحص الوجه في هذا المتصفح. تحقق من اتصال الإنترنت واستعمل متصفحاً حديثاً ثم أعد المحاولة، أو أكمل التسجيل من التطبيق.');return;}
 if(generation!==livenessGeneration)return;
 let stream;
 try{
  stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'user'},width:{ideal:720},height:{ideal:960}},audio:false});
 }catch(e){console.error('Camera error:',e&&e.name);
  if(generation!==livenessGeneration)return;
  if(e&&(e.name==='NotAllowedError'||e.name==='SecurityError'))
   failLiveness('إذن الكاميرا لازم لإثبات الحيوية. اسمح بالكاميرا لهذا الموقع من إعدادات المتصفح ثم أعد المحاولة، ولا تُقبل صورة وجه جاهزة بديلاً عن التحدي.');
  else if(e&&(e.name==='NotFoundError'||e.name==='OverconstrainedError'))
   failLiveness('لم تُوجد كاميرا أمامية في هذا الجهاز. استعمل جهازاً فيه كاميرا أمامية، ولا تُقبل صورة وجه جاهزة بديلاً عن التحدي.');
  else failLiveness('تعذر تشغيل الكاميرا. أغلق أي تطبيق آخر يستعملها ثم أعد المحاولة.');
  return;
 }
 if(generation!==livenessGeneration){stream.getTracks().forEach(t=>t.stop());return}
 livenessStream=stream;
 const track=livenessStream.getVideoTracks()[0];
 if(track)track.onended=()=>{if(livenessState)failLiveness('انقطعت الكاميرا أثناء تحدي الحيوية وأُطفئت. صل الكاميرا أو أغلق ما يستعملها ثم أعد المحاولة، ولم تُرفع أي صورة.')};
 const facing=track&&track.getSettings?track.getSettings().facingMode:null;
 if(facing==='environment'){stopLivenessCamera();
  failLiveness('لم تُوجد كاميرا أمامية في هذا الجهاز. استعمل جهازاً فيه كاميرا أمامية، ولا تُقبل صورة وجه جاهزة بديلاً عن التحدي.');return;}
 const video=livenessEls.livenessVideo;
 video.srcObject=livenessStream;
 try{await video.play()}catch(_){}
 if(generation!==livenessGeneration){stopLivenessCamera();return}
 setLivenessBusy(false);
 const now=Date.now();
 livenessState={landmarker,phase:'positioning',actions:shuffleActions(),index:0,stable:0,blinkClosedSeen:false,
  attemptDeadline:now+LIVENESS.attemptMs,phaseDeadline:now+LIVENESS.positioningMs,lastAnalysis:0,lastMetrics:null};
 setLivenessText('واجه الكاميرا','ضع وجهك داخل الإطار وانظر إلى الكاميرا مباشرة.','');
 livenessTimer=setInterval(checkLivenessDeadlines,500);
 livenessRaf=requestAnimationFrame(livenessFrame);
}
function checkLivenessDeadlines(){
 const st=livenessState;if(!st)return;
 const now=Date.now();
 if(now>st.attemptDeadline){failLiveness('انتهت مهلة محاولة التحقق. أعد المحاولة في إضاءة أوضح، ولم تُرفع أي صورة.');return}
 if(now>st.phaseDeadline){
  const text=st.phase==='positioning'?'تعذر ضبط وجهك أمام الكاميرا في المهلة. حسّن الإضاءة وضع وجهاً واحداً فقط داخل الإطار ثم أعد المحاولة، ولم تُرفع أي صورة.'
   :st.phase==='action'?'انتهت مهلة الحركة المطلوبة. أعد المحاولة وسيظهر ترتيب حركات جديد، ولم تُرفع أي صورة.'
   :'تعذر الرجوع إلى مواجهة الكاميرا في المهلة. أعد المحاولة، ولم تُرفع أي صورة.';
  failLiveness(text);
 }
}
function faceMetrics(result){
 const faces=result&&result.faceLandmarks?result.faceLandmarks:[];
 if(!faces.length)return{count:0};
 if(faces.length>1)return{count:faces.length};
 const lm=faces[0];
 let minX=1,maxX=0,minY=1,maxY=0;
 for(const point of lm){if(point.x<minX)minX=point.x;if(point.x>maxX)maxX=point.x;if(point.y<minY)minY=point.y;if(point.y>maxY)maxY=point.y}
 const nose=lm[1],eyeA=lm[33],eyeB=lm[263];
 const eyeMidX=(eyeA.x+eyeB.x)/2,eyeDist=Math.max(0.001,Math.abs(eyeB.x-eyeA.x));
 const shapes={};
 const categories=result.faceBlendshapes&&result.faceBlendshapes[0]?result.faceBlendshapes[0].categories:[];
 for(const c of categories)shapes[c.categoryName]=c.score;
 return{count:1,minX,maxX,minY,maxY,width:maxX-minX,centerX:(minX+maxX)/2,centerY:(minY+maxY)/2,
  yaw:(nose.x-eyeMidX)/eyeDist,
  blink:((shapes.eyeBlinkLeft||0)+(shapes.eyeBlinkRight||0))/2,
  smile:((shapes.mouthSmileLeft||0)+(shapes.mouthSmileRight||0))/2};
}
function positionHint(m){
 if(m.count===0)return'ضع وجهك داخل الإطار، وحسّن الإضاءة إن كانت ضعيفة.';
 if(m.count>1)return'يجب أن يبقى شخص واحد فقط أمام الكاميرا.';
 if(m.width<LIVENESS.minFaceWidth)return'قرّب وجهك من الكاميرا حتى يملأ الإطار.';
 if(m.width>LIVENESS.maxFaceWidth)return'أبعد وجهك قليلاً عن الكاميرا.';
 if(m.centerX<0.22||m.centerX>0.78||m.centerY<0.18||m.centerY>0.82)return'ضع وجهك في منتصف الإطار.';
 return null;
}
function isNeutral(m){
 return !positionHint(m)&&Math.abs(m.yaw)<=LIVENESS.neutralYaw&&m.blink<=LIVENESS.blinkOpen&&m.smile<=LIVENESS.neutralSmile;
}
function neutralHint(m){
 const pos=positionHint(m);if(pos)return pos;
 if(Math.abs(m.yaw)>LIVENESS.neutralYaw)return'واجه الكاميرا مباشرة دون إمالة رأسك.';
 if(m.blink>LIVENESS.blinkOpen)return'افتح عينيك وانظر إلى الكاميرا.';
 return'أعد وجهك إلى وضع طبيعي وواجه الكاميرا.';
}
function beginCurrentAction(){
 const st=livenessState;if(!st)return;
 st.phase='action';st.stable=0;st.blinkClosedSeen=false;
 st.phaseDeadline=Date.now()+LIVENESS.actionMs;
 const action=st.actions[st.index];
 setLivenessText(ACTION_TEXT[action],ACTION_HINT[action],ORDINALS[st.index]);
}
function actionDone(m){
 const st=livenessState,action=st.actions[st.index];
 if(positionHint(m))return false;
 if(action==='turnRight')return m.yaw<=-LIVENESS.turnYaw;
 if(action==='turnLeft')return m.yaw>=LIVENESS.turnYaw;
 if(action==='smile')return m.smile>=LIVENESS.smile;
 if(action==='blink'){
  if(!st.blinkClosedSeen){
   if(m.blink>=LIVENESS.blinkClosed){st.blinkClosedSeen=true;setLivenessText('ارمش','افتح عينيك الآن.',ORDINALS[st.index])}
   return false;
  }
  return m.blink<=LIVENESS.blinkOpen;
 }
 return false;
}
function livenessFrame(timestamp){
 const st=livenessState;if(!st)return;
 livenessRaf=requestAnimationFrame(livenessFrame);
 if(timestamp-st.lastAnalysis<100)return;
 st.lastAnalysis=timestamp;
 const video=livenessEls.livenessVideo;
 if(video.readyState<2||!video.videoWidth)return;
 let result;
 try{result=st.landmarker.detectForVideo(video,performance.now())}
 catch(e){console.error('Face detection error:',e);failLiveness('تعذر فحص الوجه في هذا المتصفح. أعد المحاولة، أو أكمل التسجيل من التطبيق.');return}
 const m=faceMetrics(result);
 st.lastMetrics=m;
 if(st.phase==='positioning'||st.phase==='returningNeutral'||st.phase==='finalNeutral'){
  if(isNeutral(m)){
   st.stable++;
   setLivenessText('واجه الكاميرا','ثبّت وجهك لحظة…',st.phase==='positioning'?'':ORDINALS[Math.min(st.index,2)]);
   if(st.stable>=LIVENESS.stableFrames){
    if(st.phase==='finalNeutral'){captureFacePhoto(m);return}
    if(st.phase==='returningNeutral')st.index++;
    beginCurrentAction();
   }
  }else{
   st.stable=0;
   setLivenessText('واجه الكاميرا',neutralHint(m),st.phase==='positioning'?'':ORDINALS[Math.min(st.index,2)]);
  }
  return;
 }
 if(st.phase==='action'){
  const pos=positionHint(m);
  if(pos){st.stable=0;setLivenessText(ACTION_TEXT[st.actions[st.index]],pos,ORDINALS[st.index]);return}
  if(actionDone(m)){
   st.stable++;
   if(st.stable>=2||st.actions[st.index]==='blink'){
    const isLast=st.index>=st.actions.length-1;
    st.phase=isLast?'finalNeutral':'returningNeutral';
    st.stable=0;st.blinkClosedSeen=false;
    st.phaseDeadline=Date.now()+LIVENESS.neutralMs;
    setLivenessText('واجه الكاميرا','أعد وجهك إلى مواجهة الكاميرا مباشرة.',ORDINALS[st.index]);
   }
  }else st.stable=0;
 }
}
function captureFacePhoto(m){
 const video=livenessEls.livenessVideo;
 const width=video.videoWidth,height=video.videoHeight;
 const faceW=(m.maxX-m.minX)*width,faceH=(m.maxY-m.minY)*height;
 const side=Math.min(width,height,Math.max(faceW,faceH)*1.9);
 const centerX=m.centerX*width,centerY=m.centerY*height;
 const sx=Math.min(Math.max(centerX-side/2,0),width-side);
 const sy=Math.min(Math.max(centerY-side/2,0),height-side);
 const canvas=document.createElement('canvas');canvas.width=720;canvas.height=720;
 canvas.getContext('2d').drawImage(video,sx,sy,side,side,0,0,720,720);
 stopLivenessCamera();livenessState=null;setLivenessBusy(false);
 canvas.toBlob(blob=>{
  if(!blob){failLiveness('تعذر التقاط صورة الوجه. أعد المحاولة، ولم تُرفع أي صورة.');return}
  pendingFaceFile=new File([blob],'driver-face.jpg',{type:'image/jpeg'});
  if(livenessPreviewUrl)URL.revokeObjectURL(livenessPreviewUrl);
  livenessPreviewUrl=URL.createObjectURL(blob);
  livenessEls.livenessPreview.src=livenessPreviewUrl;
  livenessStage('preview');
 },'image/jpeg',0.9);
}
livenessEls.faceStartBtn.addEventListener('click',()=>{
 livenessEls.livenessBox.classList.remove('hidden');
 livenessStage('intro');
 livenessEls.livenessBox.scrollIntoView({behavior:'smooth',block:'center'});
});
livenessEls.faceRemoveBtn.addEventListener('click',()=>{
 capturedFaceFile=null;if(capturedFaceUrl)URL.revokeObjectURL(capturedFaceUrl);capturedFaceUrl=null;draftPhotoDelete('livenessFace');
 if(currentData&&currentData.photo_url){setPreview(livenessEls.facePreview,currentData.photo_url);setPhotoNote('faceExistingNote','stored')}
 else{livenessEls.facePreview.classList.add('hidden');setPhotoNote('faceExistingNote',null)}
 livenessEls.faceRemoveBtn.classList.add('hidden');
});
document.getElementById('livenessBeginBtn').addEventListener('click',beginLiveness);
document.getElementById('livenessRetryBtn').addEventListener('click',beginLiveness);
document.getElementById('livenessRedoBtn').addEventListener('click',beginLiveness);
document.getElementById('livenessCancelBtn').addEventListener('click',closeLiveness);
document.getElementById('livenessBackBtn').addEventListener('click',closeLiveness);
document.getElementById('livenessStopBtn').addEventListener('click',closeLiveness);
document.getElementById('livenessAcceptBtn').addEventListener('click',()=>{
 if(!pendingFaceFile)return;
 capturedFaceFile=pendingFaceFile;capturedFaceUrl=livenessPreviewUrl;pendingFaceFile=null;
 livenessEls.facePreview.src=livenessPreviewUrl;if(capturedFaceFile)draftPhotoPut('livenessFace',capturedFaceFile).catch(()=>{});
 livenessEls.facePreview.classList.remove('hidden');
 livenessEls.faceRemoveBtn.classList.remove('hidden');
 setPhotoNote('faceExistingNote','draft');
 closeLiveness();
 showMessage('قُبلت صورة وجهك الملتقطة. ستُرفع عند حفظ بياناتك وإرسالها للمراجعة.','success');
});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&livenessState)failLiveness('توقفت محاولة التحقق لأن صفحة التسجيل أُخفيت، وأُطفئت الكاميرا. أعد المحاولة، ولم تُرفع أي صورة.');
});
window.addEventListener('pagehide',stopLivenessCamera);

function clearFileField(inputId,previewId,clearId){
 const input=document.getElementById(inputId);input.value='';draftPhotoDelete(inputId);
 if(previewId)setPreview(document.getElementById(previewId),null);
 if(clearId)document.getElementById(clearId).classList.add('hidden');
}
document.getElementById('driverForm').addEventListener('submit',async e=>{
 e.preventDefault();const button=document.getElementById('saveDriver');button.disabled=true;
 const originalText=button.textContent;
 try{
  if(livenessState||livenessBusy)throw new Error('أكمل تحدي الحيوية واقبل صورة وجهك أو ألغِ التحدي أولاً.');
  if(pendingDeletion||(currentData&&currentData.deletion_status==='pending'))throw new Error('لديك طلب حذف حساب معلّق، فلا يمكنك تعديل ملفك. سجّل الخروج ثم أعد تسجيل الدخول فعلياً بحساب جوجل خلال مهلة الانتظار لإلغاء الطلب تلقائياً، ففتح الصفحة دون إعادة تسجيل الدخول لا يلغيه.');
  if(currentData&&currentData.status==='suspended')throw new Error('حسابك موقوف. لا يمكنك تعديل الملف من الموقع.');
  if(!truckStatusKnown||truckBlocked)throw new Error('لم ينجح التحقق من شاحنتك المسجلة بعد، فالحفظ مقفل حتى لا تُنشأ شاحنة مكررة. أعد التحقق من الشاحنة ثم احفظ.');
  const verified=currentData.status==='verified';
  const name=(verified&&currentData.full_name)?currentData.full_name:nameParts(document.getElementById('driverName').value,3);
  const storedBirth=storedBirthDate(currentData.birth_date);
  let birth=null,birthOmitted=false;
  if(verified&&storedBirth)birth=storedBirth.date;
  else if(verified&&!document.getElementById('birthDate').value){birthOmitted=true}
  else birth=birthDateValid(document.getElementById('birthDate').value,18);
  const phone=normalizePhone(document.getElementById('driverPhone').value);
  const face=capturedFaceFile;
  const license=document.getElementById('licenseFile').files[0];
  if(!currentData.photo_url&&!face)throw new Error('صورة الوجه مطلوبة: أكمل تحدي الحيوية بالكاميرا.');
  if(!currentData.id_document_url&&!license)throw new Error('صورة رخصة القيادة مطلوبة');
  let truck=null;
  if(!document.getElementById('truckSection').classList.contains('hidden')){
   const truckName=document.getElementById('truckName').value.trim();
   const plateRaw=document.getElementById('plateNumber').value;
   const type=document.getElementById('trailerType').value;
   const other=document.getElementById('otherType').value.trim();
   const payloadRaw=String(document.getElementById('maxPayload').value).trim().replace(',','.');
   if(!/^\d+(\.\d)?$/.test(payloadRaw))throw new Error('الحمولة القصوى يجب أن تكون رقماً بخانة عشرية واحدة على الأكثر، مثل 12.5 طن.');
   const payload=Number(payloadRaw);
   const booklet=document.getElementById('bookletFile').files[0],truckPhoto=document.getElementById('truckFile').files[0],trailerPhoto=document.getElementById('trailerFile').files[0];
   if(truckName.length<2||truckName.length>60)throw new Error('اكتب اسماً للشاحنة يميزها، من حرفين إلى 60 حرفاً.');
   const plate=validPlate(plateRaw);
   if(!type)throw new Error('اختر نوع المقطورة، أو أعد تحميل الأنواع إن تعذر تحميلها.');
   if(!isFinite(payload)||payload<0.1||payload>100)throw new Error('الحمولة القصوى يجب أن تكون بين 0.1 و100 طن.');
   if(!document.getElementById('ownership').checked)throw new Error('قم بتأكيد ملكية الشاحنة أو التفويض بالاستفادة منها.');
   if(type==='other'&&(other.length<2||other.length>60))throw new Error('اكتب نوع المقطورة عند اختيار «أخرى».');
   if(!editingTruckId&&(!booklet||!truckPhoto||!trailerPhoto))throw new Error('أرفق صورة الكتيّب وصورة الشاحنة وصورة المقطورة.');
   truck={truckName,plate,type,other,payload,booklet,truckPhoto,trailerPhoto,old:trucksCache.find(t=>t.id===editingTruckId)||null};
  }
  // التسجيل الأول (حساب غير مكتمل) عند الخادم وحده بدالة
  // registerAccount، بلا أي كتابة مباشرة من المتصفح: لا
  // مستند مستخدم ولا شاحنة ولا حجز لوحة ولا محفظة ولا شارة
  // توثيق. تعديل حساب مكتمل قائم يبقى بمساره الحالي أسفل،
  // فالدالة لا تعدّل حساباً مكتملاً بل ترجع already_registered.
  if(currentData.is_complete!==true){
   if(!birth)throw new Error('أدخل تاريخ ميلادك لإكمال التسجيل، ويجب أن يكون العمر 18 عاماً فأكثر.');
   if(!truck)throw new Error('شاحنتك مسجلة من قبل وحسابك غير مكتمل، فلا يمكن إكمال التسجيل من الموقع حتى لا تُنشأ شاحنة ثانية. تواصل مع إدارة OBBO عبر البريد الإلكتروني obbolibya@gmail.com لإكمال حسابك.');
   button.textContent='جارٍ إنشاء حسابك…';await ensureProfileCreated();button.textContent='جارٍ رفع صورة الوجه…';
   const photoUrl=face?await uploadImage(face,'driver_face'):currentData.photo_url;
   button.textContent='جارٍ رفع صورة رخصة القيادة…';
   const idDocumentUrl=license?await uploadImage(license,'driver_license'):currentData.id_document_url;
   button.textContent='جارٍ رفع صور الشاحنة…';
   const bookletUrl=truck.booklet?await uploadImage(truck.booklet,'truck_booklet'):(truck.old&&truck.old.booklet_photo_url),truckUrl=truck.truckPhoto?await uploadImage(truck.truckPhoto,'truck_photo'):(truck.old&&truck.old.truck_photo_url),trailerUrl=truck.trailerPhoto?await uploadImage(truck.trailerPhoto,'trailer_photo'):(truck.old&&truck.old.trailer_photo_url);
   button.textContent='جارٍ إكمال التسجيل …';
   const result=await registerAccountRequest({
    user_type:'driver',full_name:name,birth_date_ms:birth.getTime(),phone:phone,
    photo_url:photoUrl,id_document_url:idDocumentUrl,
    truck:{name:truck.truckName,trailer_type_id:truck.type,
     trailer_type_name:truck.type==='other'?null:(document.getElementById('trailerType').selectedOptions[0]?.textContent||null),
     trailer_type_other:truck.type==='other'?truck.other:null,
     plate_number:truck.plate,max_payload_kg:Math.round(truck.payload*1000),
     booklet_photo_url:bookletUrl,truck_photo_url:truckUrl,trailer_photo_url:trailerUrl,
     ownership_confirmed:true}
   },currentUser.uid);
   await reloadCurrentData();await proceedExistingAccount(currentUser,false);
   hasTruck=true;truckStatusKnown=true;
   document.getElementById('truckSection').classList.add('hidden');
   const note=document.getElementById('truckNote');note.textContent='';editingTruckId=null;addingTruck=false, profileCreated=true;await loadTruckStatus(currentUser);note.classList.remove('hidden');
   capturedFaceFile=null;if(capturedFaceUrl)URL.revokeObjectURL(capturedFaceUrl);capturedFaceUrl=null;draftPhotoDelete('livenessFace');
   document.getElementById('faceRemoveBtn').classList.add('hidden');
   setPhotoNote('faceExistingNote','stored');
   if(currentData.photo_url)setPreview(document.getElementById('facePreview'),currentData.photo_url);
   clearFileField('licenseFile',null,'licenseClearBtn');
   if(currentData.id_document_url){setPreview(document.getElementById('licensePreview'),currentData.id_document_url);setPhotoNote('licenseExistingNote','stored')}
   clearFileField('bookletFile','bookletPreview','bookletClearBtn');
   clearFileField('truckFile','truckPreview','truckClearBtn');
   clearFileField('trailerFile','trailerPreview','trailerClearBtn');
   updateStatusView(currentData.status||'pending',false);
   accountNotice=editingComplete?'حُفظت تعديلاتك بنجاح.':'';justCompleted=!editingComplete;editingComplete=false;clearDraft();draftPhotoClear();if(currentData&&currentData.is_complete===true)renderAccountSummary();
   showMessage(result.already_registered?'حسابك مسجل مكتملاً من قبل، فلم تُكتب بيانات جديدة.':'تم إكمال تسجيلك سائقاً وإرسال بياناتك وشاحنتك للمراجعة.','success');
   return;
  }
  const newStatus=(verified&&!face&&!license)?'verified':'pending';
  const update={full_name:name,phone,status:newStatus,is_complete:true,rejection_reason:firebase.firestore.FieldValue.delete()};
  if(birth)update.birth_date=firebase.firestore.Timestamp.fromDate(birth);
  if(face){
   button.textContent='جارٍ إنشاء حسابك…';await ensureProfileCreated();button.textContent='جارٍ رفع صورة الوجه…';
   update.photo_url=await uploadImage(face,'driver_face');
  }
  if(license){button.textContent='جارٍ رفع صورة رخصة القيادة…';update.id_document_url=await uploadImage(license,'driver_license')}
  button.textContent='جارٍ حفظ بياناتك…';
  await db.collection('users').doc(currentUser.uid).set(update,{merge:true});
  if(truck){
   button.textContent='جارٍ رفع صور الشاحنة…';
   const bookletUrl=truck.booklet?await uploadImage(truck.booklet,'truck_booklet'):(truck.old&&truck.old.booklet_photo_url),truckUrl=truck.truckPhoto?await uploadImage(truck.truckPhoto,'truck_photo'):(truck.old&&truck.old.truck_photo_url),trailerUrl=truck.trailerPhoto?await uploadImage(truck.trailerPhoto,'trailer_photo'):(truck.old&&truck.old.trailer_photo_url);
   const truckRef=editingTruckId?db.collection('trucks').doc(editingTruckId):db.collection('trucks').doc();
   const batch=db.batch();
   batch.set(truckRef,{driver_id:currentUser.uid,name:truck.truckName,trailer_type_id:truck.type,trailer_type_name:truck.type==='other'?null:(document.getElementById('trailerType').selectedOptions[0]?.textContent||null),trailer_type_other:truck.type==='other'?truck.other:null,plate_number:truck.plate,max_payload_kg:Math.round(truck.payload*1000),booklet_photo_url:bookletUrl,truck_photo_url:truckUrl,trailer_photo_url:trailerUrl,ownership_confirmed:true,status:'pending',rejection_reason:null,created_at:firebase.firestore.FieldValue.serverTimestamp(),updated_at:firebase.firestore.FieldValue.serverTimestamp()});
   batch.set(db.collection('plate_numbers').doc(truck.plate),{driver_id:currentUser.uid,truck_id:truckRef.id,created_at:firebase.firestore.FieldValue.serverTimestamp()});if(truck.old&&truck.old.plate_number&&truck.old.plate_number!==truck.plate)batch.delete(db.collection('plate_numbers').doc(truck.old.plate_number));
   try{await batch.commit()}catch(batchError){throw new Error('تعذر حفظ الشاحنة. تحقق من رقم اللوحة ومن اتصالك ثم أعد المحاولة؛ وإن كان الرقم محجوزاً لشاحنة أخرى فستحتاج إلى تصحيحه أو التواصل مع الإدارة.')}
   hasTruck=true;truckStatusKnown=true;
   document.getElementById('truckSection').classList.add('hidden');
   const note=document.getElementById('truckNote');note.textContent='';editingTruckId=null;addingTruck=false, profileCreated=true;await loadTruckStatus(currentUser);note.classList.remove('hidden');
   const userSnap=await db.collection('users').doc(currentUser.uid).get();
   
  }
  await ensureWallet(currentUser.uid);
  await db.collection('public_verification').doc(currentUser.uid).set({verified:newStatus==='verified'});
  currentData={...currentData,...update,status:newStatus};
  capturedFaceFile=null;if(capturedFaceUrl)URL.revokeObjectURL(capturedFaceUrl);capturedFaceUrl=null;draftPhotoDelete('livenessFace');
  document.getElementById('faceRemoveBtn').classList.add('hidden');
  setPhotoNote('faceExistingNote','stored');
  if(currentData.photo_url)setPreview(document.getElementById('facePreview'),currentData.photo_url);
  clearFileField('licenseFile',null,'licenseClearBtn');
  if(currentData.id_document_url){setPreview(document.getElementById('licensePreview'),currentData.id_document_url);setPhotoNote('licenseExistingNote','stored')}
  clearFileField('bookletFile','bookletPreview','bookletClearBtn');
  clearFileField('truckFile','truckPreview','truckClearBtn');
  clearFileField('trailerFile','trailerPreview','trailerClearBtn');
  updateStatusView(newStatus,false);
  accountNotice=editingComplete?'حُفظت تعديلاتك بنجاح.':'';justCompleted=!editingComplete;editingComplete=false;clearDraft();draftPhotoClear();if(currentData&&currentData.is_complete===true)renderAccountSummary();
  showMessage((newStatus==='verified'?'تم حفظ التعديل وبقي حسابك موثّقاً.':'تم حفظ بيانات السائق وإرسالها للمراجعة.')+(birthOmitted?' تاريخ ميلادك المسجل ناقص أو بصيغة لا يقرأها الموقع، فحُفظ تعديلك دون تغييره؛ تواصل مع الإدارة لتصحيحه.':''),'success');
 }catch(e){showMessage(safeError(e,'تعذر حفظ البيانات. راجع الحقول وأعد المحاولة.'),'error')}
 finally{button.disabled=false;button.textContent=originalText}
});

document.getElementById('traderForm').addEventListener('submit',async e=>{
 e.preventDefault();const button=document.getElementById('saveTrader');button.disabled=true;
 const originalText=button.textContent;
 try{
  if(pendingDeletion||(currentData&&currentData.deletion_status==='pending'))throw new Error('لديك طلب حذف حساب معلّق، فلا يمكنك تعديل ملفك. سجّل الخروج ثم أعد تسجيل الدخول فعلياً بحساب جوجل خلال مهلة الانتظار لإلغاء الطلب تلقائياً، ففتح الصفحة دون إعادة تسجيل الدخول لا يلغيه.');
  if(currentData&&currentData.status==='suspended')throw new Error('حسابك موقوف. لا يمكنك تعديل الملف من الموقع.');
  const verified=currentData.status==='verified';
  const name=(verified&&currentData.full_name)?currentData.full_name:nameParts(document.getElementById('traderName').value,3);
  const phone=normalizePhone(document.getElementById('traderPhone').value);
  const businessName=document.getElementById('businessName').value.trim().replace(/\s+/g,' ');
  const businessType=document.getElementById('businessType').value.trim().replace(/\s+/g,' ');
  const location=document.getElementById('businessLocation').value.trim().replace(/\s+/g,' ');
  if(businessName.length<2||businessName.length>100)throw new Error('اكتب اسم النشاط، من حرفين إلى 100 حرف.');
  if(businessType.length<2||businessType.length>60)throw new Error('اكتب نوع النشاط، من حرفين إلى 60 حرفاً.');
  if(location.length<2||location.length>120)throw new Error('اكتب مكان النشاط نصاً، أو اختر نقطته من الخريطة لاستخراج اسمه.');
  const latRaw=document.getElementById('latitude').value,lonRaw=document.getElementById('longitude').value;
  if(latRaw===''||lonRaw==='')throw new Error('حدد نقطة النشاط من الخريطة.');
  const lat=Number(latRaw),lon=Number(lonRaw);
  if(!isFinite(lat)||lat<-90||lat>90||!isFinite(lon)||lon<-180||lon>180||(lat===0&&lon===0))throw new Error('إحداثيات مكان النشاط غير صحيحة. حدد النقطة من جديد.');
  const inLibya=lat>=19&&lat<=33.6&&lon>=9&&lon<=25.6;
  if(!inLibya&&!window.confirm('نقطة النشاط التي حددتها خارج حدود ليبيا التقريبية. إن كان نشاطك خارج ليبيا فعلاً فتابع، وإلا فارجع وصحح النقطة. هل تتابع الحفظ بهذه النقطة؟'))throw new Error('أُلغي الحفظ لمراجعة نقطة النشاط. صحح النقطة ثم احفظ من جديد.');
  const pageResult=validBusinessPage(document.getElementById('businessPage').value);
  const page=pageResult.page;
  const license=document.getElementById('traderLicense').files[0];
  const normText=value=>String(value||'').trim().replace(/\s+/g,' ');
  let storedPage='';try{storedPage=validBusinessPage(currentData.business_page_url||'').page}catch(_){storedPage=String(currentData.business_page_url||'')}
  const storedLat=Number(currentData.business_latitude),storedLon=Number(currentData.business_longitude);
  const businessUnchanged=normText(name)===normText(currentData.full_name)&&businessName===normText(currentData.business_name)&&businessType===normText(currentData.business_type)&&location===normText(currentData.business_location)&&isFinite(storedLat)&&isFinite(storedLon)&&Math.abs(lat-storedLat)<=0.000001&&Math.abs(lon-storedLon)<=0.000001&&page===storedPage;
  const licenseChanged=!!license||(traderLicenseCleared&&!!currentData.id_document_url);
  // التسجيل الأول عند الخادم وحده بدالة registerAccount،
  // بلا كتابة مباشرة من المتصفح. تعديل حساب مكتمل قائم
  // يبقى بمساره الحالي أسفل كما في نموذج السائق.
  if(currentData.is_complete!==true){
   let idDocumentUrl=null;button.textContent='جارٍ إنشاء حسابك…';await ensureProfileCreated();
   if(license){button.textContent='جارٍ رفع صورة السجل التجاري…';idDocumentUrl=await uploadImage(license,'trader_license')}
   else if(!traderLicenseCleared&&currentData.id_document_url)idDocumentUrl=currentData.id_document_url;
   button.textContent='جارٍ إكمال التسجيل …';
   const result=await registerAccountRequest({
    user_type:'trader',full_name:name,phone:phone,
    business_name:businessName,business_type:businessType,business_location:location,
    business_latitude:Math.round(lat*1e6)/1e6,business_longitude:Math.round(lon*1e6)/1e6,
    business_page_url:page||null,id_document_url:idDocumentUrl
   },currentUser.uid);
   await reloadCurrentData();await proceedExistingAccount(currentUser,false);
   traderLicenseCleared=false;
   clearFileField('traderLicense',null,'traderLicenseClearBtn');
   if(currentData.id_document_url){setPreview(document.getElementById('traderLicensePreview'),currentData.id_document_url);setPhotoNote('traderLicenseExistingNote','stored')}
   updateStatusView(currentData.status||'pending',false);
   accountNotice=editingComplete?'حُفظت تعديلاتك بنجاح.':'';justCompleted=!editingComplete;editingComplete=false;clearDraft();draftPhotoClear();if(currentData&&currentData.is_complete===true)renderAccountSummary();
   showMessage(result.already_registered?'حسابك مسجل مكتملاً من قبل، فلم تُكتب بيانات جديدة.':'تم إكمال تسجيلك تاجراً وإرسال بياناتك للمراجعة.','success');
   return;
  }
  const newStatus=(verified&&businessUnchanged&&!licenseChanged)?'verified':'pending';
  const update={full_name:name,phone,business_name:businessName,business_type:businessType,business_location:location,business_latitude:Math.round(lat*1e6)/1e6,business_longitude:Math.round(lon*1e6)/1e6,business_page_url:page||null,status:newStatus,is_complete:true,rejection_reason:firebase.firestore.FieldValue.delete()};
  if(license){button.textContent='جارٍ رفع صورة السجل التجاري…';update.id_document_url=await uploadImage(license,'trader_license')}
  else if(traderLicenseCleared)update.id_document_url=firebase.firestore.FieldValue.delete();
  button.textContent='جارٍ حفظ بياناتك…';
  await db.collection('users').doc(currentUser.uid).set(update,{merge:true});
  await db.collection('public_verification').doc(currentUser.uid).set({verified:newStatus==='verified'});
  currentData={...currentData,...update,status:newStatus};
  if(traderLicenseCleared&&!license){delete currentData.id_document_url;setPreview(document.getElementById('traderLicensePreview'),null);document.getElementById('traderLicenseExistingNote').classList.add('hidden')}
  traderLicenseCleared=false;
  clearFileField('traderLicense',null,'traderLicenseClearBtn');
  if(currentData.id_document_url){setPreview(document.getElementById('traderLicensePreview'),currentData.id_document_url);setPhotoNote('traderLicenseExistingNote','stored')}
  updateStatusView(newStatus,false);
  accountNotice=editingComplete?'حُفظت تعديلاتك بنجاح.':'';justCompleted=!editingComplete;editingComplete=false;clearDraft();draftPhotoClear();if(currentData&&currentData.is_complete===true)renderAccountSummary();
  showMessage(newStatus==='verified'?'تم حفظ التعديل وبقي حسابك موثّقاً.':'تم حفظ بيانات التاجر وإرسالها للمراجعة.','success');
 }catch(e){showMessage(safeError(e,'تعذر حفظ البيانات. راجع الحقول وأعد المحاولة.'),'error')}
 finally{button.disabled=false;button.textContent=originalText}
});

let routing=false,queuedAuthUser=undefined;
async function runRouting(user){
 routing=true;
 try{
  document.getElementById('switchAccountBtn').classList.toggle('hidden',!user);
  if(user)await user.reload();
  await routeCurrentUser();
 }catch(e){showMessage(safeError(e,'تعذر تحميل ملف الحساب. سجّل الخروج ثم أعد الدخول.'),'error')}
 finally{
  routing=false;
  if(queuedAuthUser!==undefined){
   const next=queuedAuthUser;queuedAuthUser=undefined;
   if((next&&next.uid)!==(auth.currentUser&&auth.currentUser.uid)||next!==user)runRouting(next);
  }
 }
}
const optionalVerifyBtn=document.getElementById('optionalVerifyBtn');if(optionalVerifyBtn)optionalVerifyBtn.addEventListener('click',()=>showOnly(verifyEmailView));
const verifySkipBtn=document.getElementById('verifySkipBtn');if(verifySkipBtn)verifySkipBtn.addEventListener('click',()=>runRouting(auth.currentUser));
auth.onAuthStateChanged(user=>{
 if(routing){queuedAuthUser=user;return}
 runRouting(user);
});
