(function () {
  var cfg = window.APP_CONFIG;
  var sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey);
  var APP = window.APP = window.APP || {};

  APP.sb = sb;
  APP.cfg = cfg;

  APP.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  APP.session = function () {
    return sb.auth.getSession().then(function (r) {
      return (r.data && r.data.session) || null;
    });
  };

  APP.isAdmin = function (session) {
    return !!(session && session.user && String(session.user.email || '').toLowerCase() ===
      String(cfg.adminEmail || '').toLowerCase());
  };

  APP.signOut = function () {
    return sb.auth.signOut().then(function () { location.reload(); });
  };

  APP.nextUrl = function () {
    var next = new URLSearchParams(location.search).get('next') || '';
    if (next.charAt(0) === '/' && next.charAt(1) !== '/') return next;
    return 'index.html';
  };

  APP.mountAuthSlot = function (session) {
    var slot = document.getElementById('auth-slot');
    if (!slot) return;
    if (session && session.user) {
      slot.innerHTML = '<span class="who" dir="ltr">' + APP.esc(session.user.email) + '</span>' +
        '<button class="btn ghost small" type="button" id="auth-logout">خروج</button>';
      var btn = document.getElementById('auth-logout');
      if (btn) btn.addEventListener('click', function () { APP.signOut(); });
    } else {
      slot.innerHTML = '<a class="btn ghost small" href="student.html">دخول الطالب</a>';
    }
  };
})();
