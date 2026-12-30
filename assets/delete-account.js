'use strict';
const firebaseConfig = {apiKey:'AIzaSyBpAzoyBcDqKMw9Rj3GW1LST3sOtElN2rs',appId:'1:138414394669:web:8495731c9920dcb23517a4',messagingSenderId:'138414394669',projectId:'obbo-6679c',authDomain:'auth.obbo.ly',databaseURL:'https://obbo-6679c-default-rtdb.asia-southeast1.firebasedatabase.app',storageBucket:'obbo-6679c.firebasestorage.app',measurementId:'G-BYRSJQ7VN1'};
const API='https://artiatech-obbo-api.netlify.app/.netlify/functions/accountDeletionRequest';
const $=id=>document.getElementById(id);
function msg(t,type){const m=$('deleteMessage');m.textContent=t||'';m.className='message'+(t?' '+(type||'error'):' hidden');}
function show(id,on){$(id).classList.toggle('hidden',!on);}
if(typeof firebase==='undefined'){$('deleteStatus').textContent='تعذر تحميل خدمة تسجيل الدخول. راجع الاتصال ثم أعد تحميل الصفحة.';throw new Error('firebase-unavailable');}
firebase.initializeApp(firebaseConfig); let appCheck=null; try { if (firebase.appCheck) { appCheck=firebase.appCheck(); appCheck.activate('6LenTlQuAAAAAJz8XFSIaNCLpCQpATXsEVRy8lgy', true); } } catch (_) { appCheck=null; } async function appCheckHeader(){ try { if (!appCheck) return {}; const r=await appCheck.getToken(false); return r&&r.token ? {'X-Firebase-AppCheck':r.token} : {}; } catch(_){ return {}; } }
const auth=firebase.auth();
const provider=new firebase.auth.GoogleAuthProvider();
provider.setCustomParameters({prompt:'select_account'});
async function call(action){
  const user=auth.currentUser; if(!user) throw new Error('سجّل الدخول أولاً.');
  const token=await user.getIdToken();
  const ctrl=new AbortController(); const timer=setTimeout(()=>ctrl.abort(),30000);
  let res;
  try{res=await fetch(API,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json',...(await appCheckHeader())},body:JSON.stringify({action:action,source:'website'}),signal:ctrl.signal});}
  catch(_){throw new Error('تعذّر الاتصال بالخادم. تحقق من الإنترنت ثم حاول مرة أخرى.');}
  finally{clearTimeout(timer);}
  let data=null; try{data=await res.json();}catch(_){}
  if(!res.ok||(data&&data.success===false)) throw new Error((data&&data.message&&/[\u0600-\u06FF]/.test(data.message))?data.message:'تعذر تنفيذ الطلب. أعد المحاولة بعد قليل.');
  return data||{};
}
let pending=false;let freshSignIn=false;sessionStorage.removeItem('obbo-delete-fresh-signin');let justRequested=false;let reauthenticatedUid=null;let reauthenticatedAt=0;function markReauthenticated(user){freshSignIn=true;reauthenticatedUid=user?user.uid:null;reauthenticatedAt=Date.now();}function isReauthenticated(user){return !!user&&reauthenticatedUid===user.uid&&Date.now()-reauthenticatedAt<=10*60*1000;}
function deletionDetails(c){if(!c)return '';const parts=[];const date=window.ObboCommon?ObboCommon.deletionDateText(ObboCommon.deletionScheduledAt(c)):null;if(date)parts.push('موعد الحذف: '+date);const bal=(typeof c.balance==='number'&&isFinite(c.balance))?c.balance:null;if(bal!==undefined&&bal!==null)parts.push('الرصيد المعلّق: '+bal.toLocaleString('ar-LY',{style:'currency',currency:'LYD'}));if(c.banned===true)parts.push('الحساب محظور'+(c.ban_reason?': '+c.ban_reason:''));return parts.length?' '+parts.join('، ')+'.':'';}
async function refresh(user){
  show('deleteLoginBtn',!user); show('deleteEmailForm',!user); show('deleteDivider',!user); show('deleteLogoutBtn',!!user);
  show('deleteRequestBtn',false); show('deleteCancelBtn',false);
  if(!user){$('deleteStatus').textContent='سجّل الدخول بحسابك في عبو، بجوجل أو بالبريد الإلكتروني وكلمة السر، لطلب الحذف أو إلغائه.';return;}
  $('deleteStatus').textContent='جارٍ التحقق من حالة حسابك…';
  try{
    const check=await call('check');
    pending=window.ObboCommon?ObboCommon.deletionPending(check):(check.pending===true||check.deletion_pending===true);const interactive=window.ObboCommon?ObboCommon.requiresInteractiveSignIn(check):check.requires_interactive_sign_in===true;
    if(pending){
      let statusText='لديك طلب حذف معلّق. سيُحذف حسابك نهائيًا بعد انقضاء مهلة الانتظار ما لم تُلغِ الطلب.'+deletionDetails(check);
      if(freshSignIn&&!justRequested&&!interactive){try{const r=await call('cancel');if(r&&r.cancelled===true){pending=false;freshSignIn=false;$('deleteStatus').textContent='أُلغي طلب حذف حسابك المعلّق لأنك سجلت الدخول مجددًا.';show('deleteRequestBtn',true);show('deleteCancelBtn',false);return;}statusText='طلب حذف حسابك ما زال معلّقًا ولم يُلغَ.'+deletionDetails(check);msg('لم يُلغَ طلب الحذف المعلّق. يمكنك إلغاؤه بالزر أدناه.','error');}catch(e){statusText='طلب حذف حسابك ما زال معلّقًا، وتعذر إلغاؤه تلقائيًا.'+deletionDetails(check);msg('تعذر إلغاء طلب الحذف المعلّق تلقائيًا. يمكنك إلغاؤه بالزر أدناه.','error');}}
      $('deleteStatus').textContent=statusText;
      freshSignIn=false;show('deleteCancelBtn',true);
    }else if(isReauthenticated(user)){
      $('deleteStatus').textContent='أنت مسجل الدخول. طلب الحذف يبدأ مهلة انتظار 15 يومًا قبل الحذف النهائي، ويمكنك إلغاؤه خلالها بإعادة تسجيل الدخول فعليًا أو بزر الإلغاء هنا.'+deletionDetails(check);
      show('deleteRequestBtn',true);
    }else{
      show('deleteLoginBtn',true);show('deleteEmailForm',true);show('deleteDivider',true);
      $('deleteStatus').textContent='أنت مسجل الدخول، لكن لحماية حسابك يجب إعادة تسجيل الدخول فعليًا هنا قبل طلب الحذف؛ لا تكفي الجلسة القائمة.'+deletionDetails(check);
      show('deleteRequestBtn',false);
    }
  }catch(e){$('deleteStatus').textContent='تعذر التحقق من حالة الحساب.';msg(e.message,'error');show('deleteRequestBtn',false);show('deleteCancelBtn',false);}
}
$('deleteLoginBtn').addEventListener('click',async()=>{
  try{await auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL);sessionStorage.removeItem('obbo-delete-fresh-signin');if(auth.currentUser&&!isReauthenticated(auth.currentUser)){await auth.currentUser.reauthenticateWithRedirect(provider);}else{auth.signInWithRedirect(provider);}}
  catch(e){msg('تعذر بدء تسجيل الدخول. أعد المحاولة.','error');}
});
auth.getRedirectResult().then(r=>{if(r&&r.user){markReauthenticated(r.user);refresh(r.user);}}).catch(()=>{freshSignIn=false;sessionStorage.removeItem('obbo-delete-fresh-signin');});
const DELETE_AUTH_ERRORS={
 'auth/invalid-credential':'البريد أو كلمة السر غير صحيحة. راجع البيانات ثم أعد المحاولة.',
 'auth/wrong-password':'البريد أو كلمة السر غير صحيحة. راجع البيانات ثم أعد المحاولة.',
 'auth/user-not-found':'لا يوجد حساب بهذا البريد. راجع البريد أو ادخل بجوجل إن كان حسابك به.',
 'auth/invalid-email':'اكتب بريدًا إلكترونيًا صحيحًا.',
 'auth/user-disabled':'هذا الحساب موقوف. تواصل مع إدارة عبو.',
 'auth/too-many-requests':'تكررت المحاولات في وقت قصير. انتظر قليلاً ثم أعد المحاولة.',
 'auth/network-request-failed':'تعذر الاتصال بخدمة تسجيل الدخول. راجع الإنترنت ثم أعد المحاولة.',
 'auth/operation-not-allowed':'الدخول بالبريد غير متاح حاليًا. جرّب جوجل أو راسل إدارة عبو.'
};
$('deleteEmailForm').addEventListener('submit',async e=>{
  e.preventDefault();
  const email=$('deleteEmail').value.trim().toLowerCase();
  const password=$('deletePassword').value;
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){msg('اكتب بريدًا إلكترونيًا صحيحًا.','error');$('deleteEmail').focus();return;}
  if(!password){msg('اكتب كلمة السر.','error');$('deletePassword').focus();return;}
  const btn=$('deleteEmailBtn'),original=btn.textContent;
  btn.disabled=true;btn.textContent='جارٍ الدخول…';
  try{
    await auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL);
    if(auth.currentUser&&!isReauthenticated(auth.currentUser)){if(!auth.currentUser.email||auth.currentUser.email.toLowerCase()!==email)throw{code:'auth/user-mismatch'};const credential=firebase.auth.EmailAuthProvider.credential(email,password);const result=await auth.currentUser.reauthenticateWithCredential(credential);markReauthenticated(result.user);}else{const result=await auth.signInWithEmailAndPassword(email,password);markReauthenticated(result.user);}if(auth.currentUser)refresh(auth.currentUser);
    $('deletePassword').value='';
    msg('');
  }catch(err){freshSignIn=false;msg(DELETE_AUTH_ERRORS[err&&err.code]||'تعذر تسجيل الدخول. راجع البيانات والاتصال ثم أعد المحاولة.','error');}
  finally{btn.disabled=false;btn.textContent=original;}
});
$('deleteRequestBtn').addEventListener('click',async()=>{
  if(!isReauthenticated(auth.currentUser)){show('deleteLoginBtn',true);show('deleteEmailForm',true);show('deleteDivider',true);show('deleteRequestBtn',false);$('deleteStatus').textContent='يجب إعادة تسجيل الدخول فعليًا هنا قبل طلب الحذف؛ لا تكفي الجلسة القائمة.';return;}
  if(!window.confirm('تأكيد طلب حذف حسابك؟ ستبدأ مهلة انتظار 15 يومًا، وبعدها يُحذف الحساب نهائيًا ما لم تُلغِ الطلب بإعادة تسجيل الدخول.'))return;
  $('deleteRequestBtn').disabled=true;
  try{justRequested=true;await call('request');msg('سُجّل طلب حذف حسابك وبدأت مهلة الانتظار. لإلغائه أعد تسجيل الدخول خلال المهلة أو اضغط زر الإلغاء هنا.','success');await refresh(auth.currentUser);}
  catch(e){msg(e.message,'error');}
  finally{$('deleteRequestBtn').disabled=false;}
});
$('deleteCancelBtn').addEventListener('click',async()=>{
  $('deleteCancelBtn').disabled=true;
  try{const r=await call('cancel');msg(r.cancelled===true?'أُلغي طلب حذف حسابك. لن يُحذف حسابك.':'لم يُلغَ الطلب بعد. سجّل الخروج ثم أعد تسجيل الدخول فعليًا لإلغائه.',r.cancelled===true?'success':'error');await refresh(auth.currentUser);}
  catch(e){msg(e.message,'error');}
  finally{$('deleteCancelBtn').disabled=false;}
});
$('deleteLogoutBtn').addEventListener('click',async()=>{try{await auth.signOut();}catch(_){}location.reload();});
auth.onAuthStateChanged(refresh);
$('deleteResetBtn').addEventListener('click', async () => { const email = $('deleteEmail').value.trim().toLowerCase(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { msg('أدخل بريدك الإلكتروني أولاً لإرسال رابط إعادة تعيين كلمة السر.', 'error'); return; } try { await auth.sendPasswordResetEmail(email); msg('أرسلنا رابط إعادة تعيين كلمة السر إلى بريدك إن كان مسجلاً لدينا.', 'ok'); } catch (_) { msg('تعذّر إرسال رابط إعادة تعيين كلمة السر، حاول مرة أخرى.', 'error'); } });
