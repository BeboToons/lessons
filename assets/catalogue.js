(function () {
  var sb = window.supabase.createClient(window.APP_CONFIG.supabaseUrl, window.APP_CONFIG.supabaseKey);
  var all = [];
  var statusEl = document.getElementById('status');
  var gridEl = document.getElementById('grid');
  var subjectSel = document.getElementById('f-subject');
  var teacherSel = document.getElementById('f-teacher');

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function durationText(m) {
    if (!m) return '';
    if (m < 60) return m + ' دقيقة';
    var h = Math.floor(m / 60), r = m % 60;
    return r ? h + ' س ' + r + ' د' : h + ' ساعة';
  }
  function fillSelect(sel, values, allLabel) {
    var current = sel.value;
    sel.innerHTML = '<option value="">' + allLabel + '</option>' +
      values.map(function (v) { return '<option value="' + esc(v) + '">' + esc(v) + '</option>'; }).join('');
    if (values.indexOf(current) >= 0) sel.value = current;
  }
  function card(l) {
    var thumb = l.thumbnail_url
      ? '<img src="' + esc(l.thumbnail_url) + '" alt="' + esc(l.title) + '" loading="lazy">'
      : '<div class="letter">' + esc((l.subject || 'د').trim().charAt(0)) + '</div>';
    var dur = l.duration_minutes ? '<span class="dur">' + esc(durationText(l.duration_minutes)) + '</span>' : '';
    return '<a class="card" href="lesson.html?id=' + encodeURIComponent(l.id) + '">' +
      '<div class="thumb">' + thumb + dur + '</div>' +
      '<div class="card-body">' +
        '<h2 class="card-title">' + esc(l.title) + '</h2>' +
        '<div class="card-meta">' +
          '<span class="chip">' + esc(l.subject) + '</span>' +
          '<span>' + esc(l.teacher) + '</span>' +
        '</div>' +
      '</div></a>';
  }
  function render() {
    var s = subjectSel.value, t = teacherSel.value;
    var rows = all.filter(function (l) {
      return (!s || l.subject === s) && (!t || l.teacher === t);
    });
    if (!rows.length) {
      gridEl.innerHTML = '';
      statusEl.hidden = false;
      statusEl.className = 'empty';
      statusEl.textContent = all.length
        ? 'مفيش دروس مطابقة للفلتر ده. جرّب مادة أو مدرّس تاني.'
        : 'لسه مفيش دروس منشورة. أول درس هيتضاف هيظهر هنا على طول.';
      return;
    }
    statusEl.hidden = true;
    gridEl.innerHTML = rows.map(card).join('');
  }
  function unique(key) {
    var out = [];
    all.forEach(function (l) { if (l[key] && out.indexOf(l[key]) < 0) out.push(l[key]); });
    return out.sort(function (a, b) { return a.localeCompare(b, 'ar'); });
  }

  sb.from('lessons')
    .select('id,title,teacher,subject,duration_minutes,thumbnail_url,created_at')
    .order('created_at', { ascending: false })
    .then(function (res) {
      if (res.error) {
        statusEl.className = 'error-box';
        statusEl.textContent = 'حصلت مشكلة في تحميل الدروس: ' + res.error.message;
        return;
      }
      all = res.data || [];
      fillSelect(subjectSel, unique('subject'), 'كل المواد');
      fillSelect(teacherSel, unique('teacher'), 'كل المدرّسين');
      render();
    });

  subjectSel.addEventListener('change', render);
  teacherSel.addEventListener('change', render);
})();
