(function () {
  // The page users land on after signing in (your feed + stories page).
  const HOME_PAGE = 'upload.html';

  const form      = document.getElementById('auth-form');
  const errorBox  = document.getElementById('auth-error');
  const submitBtn = document.getElementById('auth-submit');
  const mode      = form.dataset.mode;             // 'login' | 'signup'

  // already signed in -> straight to the app
  if (localStorage.getItem('token') && localStorage.getItem('userId')) {
    location.replace(HOME_PAGE);
    return;
  }

  const showError = (msg) => { errorBox.textContent = msg || ''; errorBox.hidden = !msg; };
  const setBusy = (busy) => {
    submitBtn.disabled = busy;
    submitBtn.textContent = busy ? 'Please wait…' : submitBtn.dataset.label;
  };

  const post = (url, body) => fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  async function readError(res) {
    const text = await res.text();
    try { return JSON.parse(text).error || text; } catch { return text; }
  }

  function saveSession(data) {
    localStorage.setItem('userId', data.userId);
    localStorage.setItem('username', data.username);
    localStorage.setItem('token', data.token);
    location.replace(HOME_PAGE);
  }

  // ── show / hide password ───────────────────────────────────────
  document.querySelectorAll('.toggle-pw').forEach((btn) => {
    const input = btn.parentElement.querySelector('input');
    btn.addEventListener('click', () => {
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      btn.textContent = show ? 'Hide' : 'Show';
      btn.setAttribute('aria-pressed', String(show));
    });
  });

  // ── username + password ────────────────────────────────────────
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    showError('');

    const username = form.elements.username.value.trim();
    const password = form.elements.password.value;

    if (mode === 'signup') {
      if (username.length < 3 || username.length > 30) return showError('Username must be 3 to 30 characters.');
      if (password.length < 6) return showError('Password must be at least 6 characters.');
      if (password !== form.elements.confirm.value) return showError('Passwords do not match.');
    } else if (!username || !password) {
      return showError('Enter your username and password.');
    }

    setBusy(true);
    try {
      if (mode === 'signup') {
        const res = await post('/signup', { username, password });
        if (res.status === 409) throw new Error('That username is already taken.');
        if (!res.ok) throw new Error(await readError(res));
      }
      const res = await post('/login', { username, password });
      if (!res.ok) throw new Error(await readError(res) || 'Login failed.');
      saveSession(await res.json());
    } catch (err) {
      showError(err.message || 'Something went wrong. Please try again.');
      setBusy(false);
    }
  });

  // ── Google ─────────────────────────────────────────────────────
  async function onGoogle(resp) {
    showError('');
    try {
      const res = await post('/api/auth/google', { credential: resp.credential });
      if (!res.ok) throw new Error(await readError(res));
      saveSession(await res.json());
    } catch (err) {
      showError(err.message || 'Google sign-in failed.');
    }
  }

  async function setupGoogle() {
    const block  = document.getElementById('google-block');
    const holder = document.getElementById('google-btn');
    let clientId = null;
    try { clientId = (await (await fetch('/api/auth/config')).json()).googleClientId; } catch {}
    if (!clientId) return;                          // not configured: keep the button hidden

    block.hidden = false;
    const init = () => {
      google.accounts.id.initialize({ client_id: clientId, callback: onGoogle });
      google.accounts.id.renderButton(holder, {
        theme: 'outline', size: 'large', shape: 'pill', text: 'continue_with',
        logo_alignment: 'center',
        width: Math.min(400, Math.max(200, holder.clientWidth || 340)),
      });
    };
    if (window.google && google.accounts && google.accounts.id) init();
    else window.onGoogleLibraryLoad = init;
  }
  setupGoogle();
})();