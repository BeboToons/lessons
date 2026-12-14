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
    if (link) link.href = 'student.html?next=' + encodeURIComponent('lesson.html?id=' + encodeURIComponent(id || ''));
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

      var notes = Array.isArray(l.notes) ? l.notes : [];

      function fileRef(value, fallbackBucket) {
        if (!value) return null;
        var s = String(value);
        var m = s.match(/\/storage\/v1\/object\/(?:public|sign|authenticated)\/([^\/]+)\/(.+?)(?:\?|#|$)/);
        if (m) return { bucket: m[1], path: decodeURIComponent(m[2]) };
        if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(s)) return null;
        var parts = s.split('/');
        if (parts.length > 1 && (parts[0] === 'videos' || parts[0] === 'notes')) {
          return { bucket: parts[0], path: parts.slice(1).join('/') };
        }
        return fallbackBucket ? { bucket: fallbackBucket, path: s } : null;
      }

      function signedLink(ref, seconds, downloadName) {
        return fetch(APP.cfg.supabaseUrl + '/functions/v1/lesson-file', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            apikey: APP.cfg.supabaseKey,
            Authorization: 'Bearer ' + session.access_token
          },
          body: JSON.stringify({ bucket: ref.bucket, path: ref.path, expires: seconds, download: downloadName || null })
        }).then(function (r) {
          if (!r.ok) return null;
          return r.json().then(function (d) { return (d && d.url) || null; });
        }).catch(function () { return null; });
      }

      var videoPromise;
      if (l.video_type === 'file' && l.video_url) {
        var vref = fileRef(l.video_url, 'videos');
        videoPromise = vref
          ? signedLink(vref, 3600).then(function (url) {
              return url
                ? '<video controls playsinline poster="' + esc(l.thumbnail_url || '') + '" src="' + esc(url) + '"></video>'
                : '<div style="position:absolute;inset:0;display:grid;place-items:center;color:#fff;font-size:14px">مش قادر أفتح الفيديو دلوقتي. حدّث الصفحة وجرّب تاني.</div>';
            })
          : Promise.resolve('<div style="position:absolute;inset:0;display:grid;place-items:center;color:#fff;font-size:14px">ملف الفيديو مش موجود.</div>');
      } else {
        var yid = ytId(l.video_url);
        videoPromise = Promise.resolve(yid
          ? '<iframe src="https://www.youtube-nocookie.com/embed/' + esc(yid) + '" title="' + esc(l.title) + '" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>'
          : '<div style="position:absolute;inset:0;display:grid;place-items:center;color:#fff;font-size:14px">لينك الفيديو مش صحيح</div>');
      }

      var notesPromise = Promise.all(notes.map(function (n) {
        var nref = fileRef(n.url, 'notes');
        if (!nref) return Promise.resolve({ name: n.name, url: n.url });
        return signedLink(nref, 600, n.name).then(function (url) {
          return { name: n.name, url: url || '' };
        });
      }));

      Promise.all([videoPromise, notesPromise]).then(function (out) {
        var video = out[0];
        var resolved = out[1];
        var notesHtml = resolved.length
          ? '<div class="panel"><h2>ملفات وملاحظات الدرس</h2><ul class="notes">' + resolved.map(function (n) {
              if (!n.url) {
                return '<li><span class="ext">' + esc(ext(n.name)) + '</span><span>' + esc(n.name) + ' — مش متاح دلوقتي، حدّث الصفحة.</span></li>';
              }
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
  });
})();
