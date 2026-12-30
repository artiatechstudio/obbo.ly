'use strict';
/* عبو — تحدي حيوية وجه السائق داخل المتصفح.
   MediaPipe Face Landmarker (@mediapipe/tasks-vision) يعمل على جهاز
   السائق: لا فيديو ولا إطارات ولا بيانات وجه تخرج إلى خادم، ولا
   قالب حيوي يُحفظ. يُحمَّل عند بدء التحدي فقط.
   ثلاث حركات مختلفة بترتيب عشوائي (لف يمين/يسار، رمش، ابتسامة)
   مع رجوع للوضع المحايد بينها، ثم التقاط صورة مواجهة 720×720.
   عند رفض الكاميرا أو غيابها يظهر مخرج صريح: المتابعة برفع صورة
   كبديل، وتوثّق الواجهة أن الصورة لم تمر بتحدي حيوية. */
(function () {
  const CFG = {
    positioningMs: 90000, actionMs: 60000, neutralMs: 45000, attemptMs: 300000,
    minFaceWidth: 0.22, maxFaceWidth: 0.88, neutralYaw: 0.18, turnYaw: 0.38,
    blinkClosed: 0.50, blinkOpen: 0.30, smile: 0.50, neutralSmile: 0.30, stableFrames: 3
  };
  const ACTION_TEXT = { turnRight: 'لف رأسك إلى اليمين', turnLeft: 'لف رأسك إلى اليسار', blink: 'ارمش', smile: 'ابتسم' };
  const ACTION_HINT = { turnRight: 'أدر رأسك إلى يمينك أكثر قليلًا.', turnLeft: 'أدر رأسك إلى يسارك أكثر قليلًا.', blink: 'أغمض عينيك لحظة ثم افتحهما.', smile: 'ابتسم ابتسامة أوضح للكاميرا.' };
  const ORDINALS = ['الحركة الأولى من ثلاث', 'الحركة الثانية من ثلاث', 'الحركة الثالثة من ثلاث'];

  let landmarkerPromise = null;
  function loadLandmarker() {
    if (landmarkerPromise) return landmarkerPromise;
    landmarkerPromise = (async () => {
      if (typeof WebAssembly === 'undefined') throw new Error('unsupported');
      const vision = await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs');
      const fileset = await vision.FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm');
      const options = {
        baseOptions: { modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task', delegate: 'GPU' },
        runningMode: 'VIDEO', numFaces: 2, minFaceDetectionConfidence: 0.5,
        minFacePresenceConfidence: 0.5, minTrackingConfidence: 0.5,
        outputFaceBlendshapes: true, outputFacialTransformationMatrixes: false
      };
      try { return await vision.FaceLandmarker.createFromOptions(fileset, options); }
      catch (_) { options.baseOptions.delegate = 'CPU'; return vision.FaceLandmarker.createFromOptions(fileset, options); }
    })().catch(e => { landmarkerPromise = null; throw e; });
    return landmarkerPromise;
  }

  function metrics(result) {
    const faces = (result && result.faceLandmarks) || [];
    if (!faces.length) return { count: 0 };
    if (faces.length > 1) return { count: faces.length };
    const lm = faces[0];
    let minX = 1, maxX = 0, minY = 1, maxY = 0;
    for (const p of lm) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); }
    const nose = lm[1], eyeA = lm[33], eyeB = lm[263];
    const eyeMidX = (eyeA.x + eyeB.x) / 2, eyeDist = Math.max(0.001, Math.abs(eyeB.x - eyeA.x));
    const shapes = {};
    const cats = (result.faceBlendshapes && result.faceBlendshapes[0] && result.faceBlendshapes[0].categories) || [];
    for (const c of cats) shapes[c.categoryName] = c.score;
    return {
      count: 1, minX, maxX, minY, maxY, width: maxX - minX,
      centerX: (minX + maxX) / 2, centerY: (minY + maxY) / 2,
      yaw: (nose.x - eyeMidX) / eyeDist,
      blink: ((shapes.eyeBlinkLeft || 0) + (shapes.eyeBlinkRight || 0)) / 2,
      smile: ((shapes.mouthSmileLeft || 0) + (shapes.mouthSmileRight || 0)) / 2
    };
  }
  function positionHint(m) {
    if (m.count === 0) return 'ضع وجهك داخل الإطار، وحسّن الإضاءة إن كانت ضعيفة.';
    if (m.count > 1) return 'يجب أن يبقى شخص واحد فقط أمام الكاميرا.';
    if (m.width < CFG.minFaceWidth) return 'قرّب وجهك من الكاميرا حتى يملأ الإطار.';
    if (m.width > CFG.maxFaceWidth) return 'أبعد وجهك قليلًا عن الكاميرا.';
    if (m.centerX < 0.22 || m.centerX > 0.78 || m.centerY < 0.18 || m.centerY > 0.82) return 'ضع وجهك في منتصف الإطار.';
    return null;
  }
  const isNeutral = m => !positionHint(m) && Math.abs(m.yaw) <= CFG.neutralYaw && m.blink <= CFG.blinkOpen && m.smile <= CFG.neutralSmile;
  function neutralHint(m) {
    const pos = positionHint(m); if (pos) return pos;
    if (Math.abs(m.yaw) > CFG.neutralYaw) return 'واجه الكاميرا مباشرة دون إمالة رأسك.';
    if (m.blink > CFG.blinkOpen) return 'افتح عينيك وانظر إلى الكاميرا.';
    return 'أعد وجهك إلى وضع طبيعي وواجه الكاميرا.';
  }
  function shuffleActions() {
    const all = ['turnRight', 'turnLeft', 'blink', 'smile'];
    for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
    return all.slice(0, 3);
  }

  /* واجهة التحدي تُبنى داخل الحاوية الممررة.
     opts: { onAccept(file), onFallback() } */
  function mount(container, opts) {
    container.innerHTML =
      '<div class="liveness-box">' +
      '<div data-lv="intro"><p>ستعمل الكاميرا الأمامية داخل متصفحك لإثبات أن شخصًا حيًا أمامها: ثلاث حركات يطلبها الموقع، ثم صورة وجه مواجهة. لا يُسجل فيديو ولا تُرسل إطارات الكاميرا إلينا؛ الصورة الوحيدة التي تُرفع عند إرسال بياناتك هي صورة الوجه الملتقطة.</p>' +
      '<div class="actions"><button class="btn btn-primary" type="button" data-lv-btn="begin">بدء التحقق بالكاميرا</button>' +
      '<button class="btn btn-outline" type="button" data-lv-btn="fallback">لا أستطيع استعمال الكاميرا — رفع صورة بدلًا من ذلك</button></div>' +
      '<small>رفع صورة جاهزة بديل موثّق هنا، لكنه لا يثبت الحيوية وقد يطلب فريق التوثيق إعادة التحقق بالكاميرا.</small></div>' +
      '<div data-lv="stage" class="hidden"><video data-lv-video playsinline muted></video>' +
      '<p class="liveness-progress" data-lv-progress></p><p class="liveness-instruction" data-lv-instruction>الكاميرا…</p><p data-lv-hint></p>' +
      '<div class="actions"><button class="btn btn-outline" type="button" data-lv-btn="stop">إلغاء التحدي</button></div></div>' +
      '<div data-lv="preview" class="hidden"><img class="preview" data-lv-preview alt="معاينة صورة الوجه الملتقطة">' +
      '<p>هذه صورة وجهك الملتقطة بعد نجاح التحدي. قبولها يبقيها للإرسال مع بياناتك، وإعادة الالتقاط تعني إعادة التحدي كاملًا بترتيب حركات جديد.</p>' +
      '<div class="actions"><button class="btn btn-primary" type="button" data-lv-btn="accept">قبول الصورة والمتابعة</button>' +
      '<button class="btn btn-outline" type="button" data-lv-btn="redo">إعادة الالتقاط</button></div></div>' +
      '<div data-lv="error" class="hidden"><p class="message error" data-lv-error></p>' +
      '<div class="actions"><button class="btn btn-primary" type="button" data-lv-btn="retry">إعادة المحاولة بالكاميرا</button>' +
      '<button class="btn btn-outline" type="button" data-lv-btn="fallback">المتابعة برفع صورة بدلًا من ذلك</button></div>' +
      '<small>الصورة المرفوعة بدلًا من التحدي لا تثبت الحيوية، وقد يطلب فريق التوثيق إعادة التحقق.</small></div>' +
      '</div>';

    const el = name => container.querySelector('[data-lv="' + name + '"]');
    const video = container.querySelector('[data-lv-video]');
    let stream = null, raf = null, timer = null, state = null, generation = 0, busy = false, pendingFile = null, previewUrl = null;

    function stage(name) { ['intro', 'stage', 'preview', 'error'].forEach(n => el(n).classList.toggle('hidden', n !== name)); }
    function setText(instruction, hint, progress) {
      container.querySelector('[data-lv-instruction]').textContent = instruction;
      container.querySelector('[data-lv-hint]').textContent = hint || '';
      if (progress !== undefined) container.querySelector('[data-lv-progress]').textContent = progress;
    }
    function stopCamera() {
      if (raf) cancelAnimationFrame(raf); raf = null;
      if (timer) { clearInterval(timer); timer = null; }
      if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
      video.pause(); video.srcObject = null;
    }
    function fail(text) {
      generation++; busy = false; stopCamera(); state = null;
      container.querySelector('[data-lv-error]').textContent = text;
      stage('error');
    }
    function close() { generation++; busy = false; stopCamera(); state = null; pendingFile = null; container.classList.add('hidden'); }

    async function begin() {
      if (busy) return;
      const gen = ++generation;
      busy = true; stopCamera(); state = null;
      container.classList.remove('hidden'); stage('stage');
      setText('الكاميرا…', 'جارٍ تجهيز فحص الوجه على جهازك…', '');
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        fail('متصفحك لا يدعم تشغيل الكاميرا داخل الصفحة. استعمل متصفحًا حديثًا أو جهازًا آخر، أو تابع برفع صورة كبديل موثّق أدناه.'); return;
      }
      let landmarker;
      try { landmarker = await loadLandmarker(); }
      catch (_) { if (gen === generation) fail('تعذر تحميل فحص الوجه في هذا المتصفح. تحقق من الإنترنت واستعمل متصفحًا حديثًا ثم أعد المحاولة، أو تابع برفع صورة.'); return; }
      if (gen !== generation) return;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'user' }, width: { ideal: 720 }, height: { ideal: 960 } }, audio: false });
      } catch (e) {
        if (gen !== generation) return;
        if (e && (e.name === 'NotAllowedError' || e.name === 'SecurityError'))
          fail('رفضت إذن الكاميرا أو حجبه المتصفح. اسمح بالكاميرا لهذا الموقع من إعدادات المتصفح ثم أعد المحاولة، أو تابع برفع صورة كبديل موثّق أدناه.');
        else if (e && (e.name === 'NotFoundError' || e.name === 'OverconstrainedError'))
          fail('لم تُوجد كاميرا أمامية في هذا الجهاز. استعمل جهازًا فيه كاميرا أمامية، أو تابع برفع صورة كبديل موثّق أدناه.');
        else fail('تعذر تشغيل الكاميرا. أغلق أي تطبيق آخر يستعملها ثم أعد المحاولة، أو تابع برفع صورة.');
        return;
      }
      if (gen !== generation) { stream.getTracks().forEach(t => t.stop()); stream = null; return; }
      const track = stream.getVideoTracks()[0];
      if (track) track.onended = () => { if (state) fail('انقطعت الكاميرا أثناء التحدي وأُطفئت. صل الكاميرا ثم أعد المحاولة، ولم تُرفع أي صورة.'); };
      if (track && track.getSettings && track.getSettings().facingMode === 'environment') {
        stopCamera(); fail('لم تُوجد كاميرا أمامية في هذا الجهاز. استعمل جهازًا فيه كاميرا أمامية، أو تابع برفع صورة كبديل موثّق أدناه.'); return;
      }
      video.srcObject = stream;
      try { await video.play(); } catch (_) {}
      if (gen !== generation) { stopCamera(); return; }
      busy = false;
      const now = Date.now();
      state = { landmarker, phase: 'positioning', actions: shuffleActions(), index: 0, stable: 0, blinkClosedSeen: false,
        attemptDeadline: now + CFG.attemptMs, phaseDeadline: now + CFG.positioningMs, lastAnalysis: 0 };
      setText('واجه الكاميرا', 'ضع وجهك داخل الإطار وانظر إلى الكاميرا مباشرة دون نظارة شمسية أو قبعة.', '');
      timer = setInterval(checkDeadlines, 500);
      raf = requestAnimationFrame(frame);
    }
    function checkDeadlines() {
      if (!state) return;
      const now = Date.now();
      if (now > state.attemptDeadline) { fail('انتهت مهلة محاولة التحقق. أعد المحاولة في إضاءة أوضح، ولم تُرفع أي صورة.'); return; }
      if (now > state.phaseDeadline) {
        fail(state.phase === 'positioning'
          ? 'تعذر ضبط وجهك أمام الكاميرا في المهلة. حسّن الإضاءة وضع وجهًا واحدًا فقط داخل الإطار ثم أعد المحاولة، ولم تُرفع أي صورة.'
          : state.phase === 'action'
            ? 'انتهت مهلة الحركة المطلوبة. أعد المحاولة وسيظهر ترتيب حركات جديد، ولم تُرفع أي صورة.'
            : 'تعذر الرجوع إلى مواجهة الكاميرا في المهلة. أعد المحاولة، ولم تُرفع أي صورة.');
      }
    }
    function beginAction() {
      state.phase = 'action'; state.stable = 0; state.blinkClosedSeen = false;
      state.phaseDeadline = Date.now() + CFG.actionMs;
      const action = state.actions[state.index];
      setText(ACTION_TEXT[action], ACTION_HINT[action], ORDINALS[state.index]);
    }
    function actionDone(m) {
      const action = state.actions[state.index];
      if (positionHint(m)) return false;
      if (action === 'turnRight') return m.yaw <= -CFG.turnYaw;
      if (action === 'turnLeft') return m.yaw >= CFG.turnYaw;
      if (action === 'smile') return m.smile >= CFG.smile;
      if (action === 'blink') {
        if (!state.blinkClosedSeen) {
          if (m.blink >= CFG.blinkClosed) { state.blinkClosedSeen = true; setText('ارمش', 'افتح عينيك الآن.', ORDINALS[state.index]); }
          return false;
        }
        return m.blink <= CFG.blinkOpen;
      }
      return false;
    }
    function frame(timestamp) {
      if (!state) return;
      raf = requestAnimationFrame(frame);
      if (timestamp - state.lastAnalysis < 100) return;
      state.lastAnalysis = timestamp;
      if (video.readyState < 2 || !video.videoWidth) return;
      let result;
      try { result = state.landmarker.detectForVideo(video, performance.now()); }
      catch (_) { fail('تعذر فحص الوجه في هذا المتصفح. أعد المحاولة، أو تابع برفع صورة.'); return; }
      const m = metrics(result);
      if (state.phase === 'positioning' || state.phase === 'returningNeutral' || state.phase === 'finalNeutral') {
        if (isNeutral(m)) {
          state.stable++;
          setText('واجه الكاميرا', 'ثبّت وجهك لحظة…', state.phase === 'positioning' ? '' : ORDINALS[Math.min(state.index, 2)]);
          if (state.stable >= CFG.stableFrames) {
            if (state.phase === 'finalNeutral') { capture(m); return; }
            if (state.phase === 'returningNeutral') state.index++;
            beginAction();
          }
        } else {
          state.stable = 0;
          setText('واجه الكاميرا', neutralHint(m), state.phase === 'positioning' ? '' : ORDINALS[Math.min(state.index, 2)]);
        }
        return;
      }
      if (state.phase === 'action') {
        const pos = positionHint(m);
        if (pos) { state.stable = 0; setText(ACTION_TEXT[state.actions[state.index]], pos, ORDINALS[state.index]); return; }
        if (actionDone(m)) {
          state.stable++;
          if (state.stable >= 2 || state.actions[state.index] === 'blink') {
            const isLast = state.index >= state.actions.length - 1;
            state.phase = isLast ? 'finalNeutral' : 'returningNeutral';
            state.stable = 0; state.blinkClosedSeen = false;
            state.phaseDeadline = Date.now() + CFG.neutralMs;
            setText('واجه الكاميرا', 'أعد وجهك إلى مواجهة الكاميرا مباشرة.', ORDINALS[state.index]);
          }
        } else state.stable = 0;
      }
    }
    function capture(m) {
      const width = video.videoWidth, height = video.videoHeight;
      const faceW = (m.maxX - m.minX) * width, faceH = (m.maxY - m.minY) * height;
      const side = Math.min(width, height, Math.max(faceW, faceH) * 1.9);
      const sx = Math.min(Math.max(m.centerX * width - side / 2, 0), width - side);
      const sy = Math.min(Math.max(m.centerY * height - side / 2, 0), height - side);
      const canvas = document.createElement('canvas'); canvas.width = 720; canvas.height = 720;
      canvas.getContext('2d').drawImage(video, sx, sy, side, side, 0, 0, 720, 720);
      stopCamera(); state = null; busy = false;
      canvas.toBlob(blob => {
        if (!blob) { fail('تعذر التقاط صورة الوجه. أعد المحاولة، ولم تُرفع أي صورة.'); return; }
        pendingFile = new File([blob], 'driver-face.jpg', { type: 'image/jpeg' });
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        previewUrl = URL.createObjectURL(blob);
        container.querySelector('[data-lv-preview]').src = previewUrl;
        stage('preview');
      }, 'image/jpeg', 0.9);
    }

    container.addEventListener('click', e => {
      const btn = e.target.closest('[data-lv-btn]');
      if (!btn) return;
      const act = btn.dataset.lvBtn;
      if (act === 'begin' || act === 'retry' || act === 'redo') begin();
      else if (act === 'stop') close();
      else if (act === 'fallback') { close(); if (opts.onFallback) opts.onFallback(); }
      else if (act === 'accept') {
        if (!pendingFile) return;
        const file = pendingFile; pendingFile = null;
        close();
        if (opts.onAccept) opts.onAccept(file);
      }
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && state) fail('توقفت محاولة التحقق لأن الصفحة أُخفيت، وأُطفئت الكاميرا. أعد المحاولة، ولم تُرفع أي صورة.');
    });
    window.addEventListener('pagehide', stopCamera);

    return {
      open() { container.classList.remove('hidden'); stage('intro'); container.scrollIntoView({ behavior: 'smooth', block: 'center' }); },
      close,
      isBusy: () => busy || !!state
    };
  }

  window.ObboLiveness = { mount };
})();
