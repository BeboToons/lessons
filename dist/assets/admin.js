(function () {
  var cfg = window.APP_CONFIG;
  var sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey);

  var loginView = document.getElementById('login-view');
  var appView = document.getElementById('app-view');
  var loginForm = document.getElementById('login-form');
  var loginError = document.getElementById('login-error');
  var logoutBtn = document.getElementById('logout-btn');
  var lessonForm = document.getElementById('lesson-form');
  var formError = document.getElementById('form-error');
  var saveBtn = document.getElementById('save-btn');
  var listEl = document.getElementById('admin-list');
  var toastEl = document.getElementById('toast');

  var ytBox = document.getElementById('yt-box');
  var fileBox = document.getElementById('file-box');
  var toastTimer;

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 3500);
  }
  function showErr(el, msg) { el.textContent = msg; el.hidden = false; }
  function hideErr(el) { el.hidden = true; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function safeExt(name) {
    var m = String(name || '').match(/\.([A-Za-z0-9]{1,8})$/);
    return m ? '.' + m[1].toLowerCase() : '';
  }

  async function upload(bucket, file) {
    var path = Date.now() + '-' + Math.random().toString(36).slice(2, 8) + safeExt(file.name);
    var res = await sb.storage.from(bucket).upload(path, file, { cacheControl: '3600', upsert: false });
    if (res.error) throw new Error('رفع الملف فشل (' + file.name + '): ' + res.error.message);
    return sb.storage.from(bucket).getPublicUrl(path).data.publicUrl;
  }

  function renderList(rows) {
    if (!rows.length) {
      listEl.innerHTML = '<li class="empty" style="padding:16px">لسه مفيش دروس. أضف أول درس من الفورم فوق.</li>';
      return;
    }
    listEl.innerHTML = rows.map(function (l) {
      return '<li class="admin-item">' +
        '<div class="t"><b>' + esc(l.title) + '</b><span>' + esc(l.subject) + ' · ' + esc(l.teacher) + '</span></div>' +
        '<a class="btn ghost small" href="lesson.html?id=' + encodeURIComponent(l.id) + '" target="_blank">عرض</a>' +
        '<button class="btn danger small" data-del="' + esc(l.id) + '">حذف</button>' +
      '</li>';
    }).join('');
  }

  async function loadLessons() {
    var res = await sb.from('lessons').select('id,title,subject,teacher,created_at').order('created_at', { ascending: false });
    if (res.error) { listEl.innerHTML = '<li class="error-box">' + esc(res.error.message) + '</li>'; return; }
    renderList(res.data || []);
    var subjects = [], teachers = [];
    (res.data || []).forEach(function (l) {
      if (l.subject && subjects.indexOf(l.subject) < 0) subjects.push(l.subject);
      if (l.teacher && teachers.indexOf(l.teacher) < 0) teachers.push(l.teacher);
    });
    document.getElementById('subjects-list').innerHTML = subjects.map(function (s) { return '<option value="' + esc(s) + '">'; }).join('');
    document.getElementById('teachers-list').innerHTML = teachers.map(function (t) { return '<option value="' + esc(t) + '">'; }).join('');
  }

  function showApp() {
    loginView.hidden = true;
    appView.hidden = false;
    logoutBtn.hidden = false;
    loadLessons();
  }
  function showLogin() {
    loginView.hidden = false;
    appView.hidden = true;
    logoutBtn.hidden = true;
  }

  // --- auth ---
  sb.auth.getSession().then(function (res) {
    if (res.data && res.data.session) showApp(); else showLogin();
  });

  loginForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    hideErr(loginError);
    var btn = document.getElementById('login-btn');
    btn.disabled = true; btn.textContent = 'جاري الدخول…';
    var res = await sb.auth.signInWithPassword({
      email: document.getElementById('email').value.trim(),
      password: document.getElementById('password').value
    });
    btn.disabled = false; btn.textContent = 'دخول';
    if (res.error) { showErr(loginError, 'الدخول فشل: ' + res.error.message); return; }
    loginForm.reset();
    showApp();
    toast('أهلاً بيك 👋');
  });

  logoutBtn.addEventListener('click', async function () {
    await sb.auth.signOut();
    showLogin();
  });

  // --- video type toggle ---
  document.querySelectorAll('input[name=vtype]').forEach(function (r) {
    r.addEventListener('change', function () {
      var isFile = document.querySelector('input[name=vtype]:checked').value === 'file';
      ytBox.hidden = isFile;
      fileBox.hidden = !isFile;
    });
  });

  // --- add lesson ---
  lessonForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    hideErr(formError);
    var title = document.getElementById('f-title').value.trim();
    var subject = document.getElementById('f-subject').value.trim();
    var teacher = document.getElementById('f-teacher').value.trim();
    var duration = parseInt(document.getElementById('f-duration').value, 10);
    var description = document.getElementById('f-desc').value.trim();
    var vtype = document.querySelector('input[name=vtype]:checked').value;
    var yt = document.getElementById('f-yt').value.trim();
    var videoFile = document.getElementById('f-video').files[0];
    var thumbFile = document.getElementById('f-thumb').files[0];
    var noteFiles = Array.prototype.slice.call(document.getElementById('f-notes').files);

    if (!title || !subject || !teacher) return showErr(formError, 'العنوان والمادة والمدرّس مطلوبين.');
    if (vtype === 'youtube' && !yt) return showErr(formError, 'حط لينك الفيديو على يوتيوب، أو اختار رفع فيديو.');
    if (vtype === 'file' && !videoFile) return showErr(formError, 'اختار ملف الفيديو، أو بدّل للينك يوتيوب.');

    saveBtn.disabled = true;
    saveBtn.textContent = 'جاري النشر…';
    try {
      var thumbUrl = thumbFile ? await upload('thumbnails', thumbFile) : null;
      var videoUrl = vtype === 'file' ? await upload('videos', videoFile) : yt;
      var notes = [];
      for (var i = 0; i < noteFiles.length; i++) {
        notes.push({ name: noteFiles[i].name, url: await upload('notes', noteFiles[i]) });
      }
      var ins = await sb.from('lessons').insert({
        title: title,
        subject: subject,
        teacher: teacher,
        duration_minutes: isNaN(duration) ? null : duration,
        description: description || null,
        thumbnail_url: thumbUrl,
        video_type: vtype,
        video_url: videoUrl,
        notes: notes
      }).select('id').single();
      if (ins.error) throw new Error(ins.error.message);
      lessonForm.reset();
      document.querySelector('input[name=vtype][value=youtube]').checked = true;
      ytBox.hidden = false; fileBox.hidden = true;
      toast('الدرس اتنشر ✅');
      loadLessons();
      setTimeout(function () { window.scrollTo({ top: 0, behavior: 'smooth' }); }, 300);
    } catch (err) {
      showErr(formError, err.message || 'حصلت مشكلة، جرّب تاني.');
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = 'نشر الدرس';
    }
  });

  listEl.addEventListener('click', async function (e) {
    var btn = e.target.closest('[data-del]');
    if (!btn) return;
    if (!confirm('متأكد إنك عايز تحذف الدرس ده؟')) return;
    btn.disabled = true;
    var res = await sb.from('lessons').delete().eq('id', btn.getAttribute('data-del'));
    if (res.error) { toast('الحذف فشل: ' + res.error.message); btn.disabled = false; return; }
    toast('الدرس اتحذف');
    loadLessons();
  });
})();
