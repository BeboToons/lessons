(function () {
  var APP = window.APP;
  var sb = APP.sb;

  var tabLogin = document.getElementById('tab-login');
  var tabSignup = document.getElementById('tab-signup');
  var loginForm = document.getElementById('login-form');
  var signupForm = document.getElementById('signup-form');
  var loginError = document.getElementById('login-error');
  var signupError = document.getElementById('signup-error');

  function showErr(el, msg) { el.textContent = msg; el.hidden = false; }
  function hideErr(el) { el.hidden = true; }

  function pickTab(which) {
    var isLogin = which === 'login';
    tabLogin.classList.toggle('active', isLogin);
    tabSignup.classList.toggle('active', !isLogin);
    loginForm.hidden = !isLogin;
    signupForm.hidden = isLogin;
    hideErr(loginError);
    hideErr(signupError);
  }
  tabLogin.addEventListener('click', function () { pickTab('login'); });
  tabSignup.addEventListener('click', function () { pickTab('signup'); });

  function arabicAuthError(err) {
    var m = String((err && err.message) || '').toLowerCase();
    if (m.indexOf('invalid login credentials') >= 0) return 'الإيميل أو كلمة السر غلط.';
    if (m.indexOf('email not confirmed') >= 0) return 'الإيميل ده محتاج تأكيد.';
    if (m.indexOf('already registered') >= 0 || m.indexOf('already been registered') >= 0) return 'الإيميل ده معمول بيه حساب قبل كده. جرّب تدخل.';
    if (m.indexOf('password') >= 0 && m.indexOf('least') >= 0) return 'كلمة السر قصيرة. خليها ٦ حروف على الأقل.';
    if (m.indexOf('unable to validate email') >= 0 || m.indexOf('invalid email') >= 0) return 'الإيميل مش صح.';
    if (m.indexOf('rate limit') >= 0 || m.indexOf('too many') >= 0) return 'حاولت كتير في وقت قصير. استنى دقيقة وجرّب تاني.';
    return (err && err.message) || 'حصلت مشكلة، جرّب تاني.';
  }

  function go() { location.href = APP.nextUrl(); }

  loginForm.addEventListener('submit', function (e) {
    e.preventDefault();
    hideErr(loginError);
    var btn = document.getElementById('login-btn');
    btn.disabled = true; btn.textContent = 'جاري الدخول…';
    sb.auth.signInWithPassword({
      email: document.getElementById('l-email').value.trim(),
      password: document.getElementById('l-password').value
    }).then(function (res) {
      btn.disabled = false; btn.textContent = 'دخول';
      if (res.error) { showErr(loginError, arabicAuthError(res.error)); return; }
      go();
    });
  });

  signupForm.addEventListener('submit', function (e) {
    e.preventDefault();
    hideErr(signupError);
    var email = document.getElementById('s-email').value.trim();
    var p1 = document.getElementById('s-password').value;
    var p2 = document.getElementById('s-password2').value;
    if (p1.length < 6) { showErr(signupError, 'كلمة السر لازم ٦ حروف على الأقل.'); return; }
    if (p1 !== p2) { showErr(signupError, 'كلمتين السر مش زي بعض.'); return; }
    var btn = document.getElementById('signup-btn');
    btn.disabled = true; btn.textContent = 'جاري التسجيل…';
    sb.auth.signUp({ email: email, password: p1 }).then(function (res) {
      btn.disabled = false; btn.textContent = 'عمل حساب';
      if (res.error) { showErr(signupError, arabicAuthError(res.error)); return; }
      if (res.data && res.data.session) { go(); return; }
      showErr(signupError, 'اتعمل الحساب. جرّب تدخل بنفس الإيميل وكلمة السر.');
      pickTab('login');
      document.getElementById('l-email').value = email;
    });
  });

  APP.session().then(function (session) {
    if (session) go();
  });
})();
