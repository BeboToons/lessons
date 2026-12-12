(function () {
  var APP = window.APP;
  var sb = APP.sb;
  var esc = APP.esc;
  var statusEl = document.getElementById('status');
  var contentEl = document.getElementById('content');
  var gateEl = document.getElementById('gate');

  function durationText(m) {
    if (!m) return '';
    if (m < 60) return m + ' دقيقة';
    var h = Math.floor(m / 60), r = m % 60;
    return r ? h + ' س ' + r + ' د' : h + ' ساعة';
  }
  function ytId(url) {
    if (!url) return null;
    var m = String(url).match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/|\/live\/)([A-Za-z0-9_-]{11})/);
    if (m) return m[1];
    if (/^[A-Za-z0-9_-]{11}$/.test(String(url).trim())) return String(url).trim();
    return null;
  }
  function ext(name) {
    var p = String(name || '').split('.');
    return p.length > 1 ? p.pop().slice(0, 5).toUpperCase() : 'ملف';
  }

  var id = new URLSearchParams(location.search).get('id');

  function showGate() {
    statusEl.hidden = true;
    contentEl.hidden = true;
    gateEl.hidden = false;
    var link = document.getElementById('gate-login');
    if (link) link.href = 'student.html?next=' + encodeURIComponent('/lesson.html?id=' + encodeURIComponent(id || ''));
  }

  if (!id) {
    statusEl.className = 'error-box';
    statusEl.textContent = 'الدرس غير موجود.';
    return;
  }

  APP.session().then(function (session) {
    APP.mountAuthSlot(session);
    if (!session) { showGate(); return; }

    sb.from('lessons').select('*').eq('id', id).maybeSingle().then(function (res) {
      if (res.error || !res.data) {
        if (!res.data && !res.error) { showGate(); return; }
        statusEl.className = 'error-box';
        statusEl.textContent = 'مش لاقي الدرس ده. يمكن اتشال أو اللينك غلط.';
        return;
      }
      var l = res.data;
      document.title = l.title + ' · ' + APP.cfg.siteName;

      var video;
      if (l.video_type === 'file' && l.video_url) {
        video = '<video controls playsinline poster="' + esc(l.thumbnail_url || '') + '" src="' + esc(l.video_url) + '"></video>';
      } else {
        var yid = ytId(l.video_url);
        video = yid
          ? '<iframe src="https://www.youtube-nocookie.com/embed/' + esc(yid) + '" title="' + esc(l.title) + '" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>'
          : '<div style="position:absolute;inset:0;display:grid;place-items:center;color:#fff;font-size:14px">لينك الفيديو مش صحيح</div>';
      }

      var notes = Array.isArray(l.notes) ? l.notes : [];
      var notesHtml = notes.length
        ? '<div class="panel"><h2>ملفات وملاحظات الدرس</h2><ul class="notes">' + notes.map(function (n) {
            return '<li><a href="' + esc(n.url) + '" target="_blank" rel="noopener" download>' +
              '<span class="ext">' + esc(ext(n.name)) + '</span><span>' + esc(n.name) + '</span></a></li>';
          }).join('') + '</ul></div>'
        : '';

      contentEl.innerHTML =
        '<div class="video-wrap">' + video + '</div>' +
        '<div class="lesson-head">' +
          '<h1>' + esc(l.title) + '</h1>' +
          '<div class="lesson-meta">' +
            '<span class="chip">' + esc(l.subject) + '</span>' +
            '<span>' + esc(l.teacher) + '</span>' +
            (l.duration_minutes ? '<span>· ' + esc(durationText(l.duration_minutes)) + '</span>' : '') +
          '</div>' +
        '</div>' +
        (l.description ? '<div class="panel"><h2>عن الدرس</h2><p class="desc">' + esc(l.description) + '</p></div>' : '') +
        notesHtml;
      statusEl.hidden = true;
      gateEl.hidden = true;
      contentEl.hidden = false;
    });
  });
})();
