(function () {
  const authHeaders = () => ({
    'Content-Type': 'application/json',
    Authorization: 'Bearer ' + localStorage.getItem('token'),
  });

  // keep style.css's global button/input rules from distorting this widget
  const reset = document.createElement('style');
  reset.textContent =
    '#people-btn{max-width:none;margin:0}' +
    '#people-overlay button{max-width:none;margin:0;width:auto}' +
    '#people-overlay input{max-width:none;margin:0;width:100%;box-sizing:border-box}';
  document.head.appendChild(reset);

  const btn = document.createElement('button');
  btn.id = 'people-btn';
  btn.textContent = '🔍';
  btn.title = 'Find people';
  btn.style.cssText =
    'position:fixed;top:18px;right:124px;width:40px;height:40px;padding:0;border-radius:50%;' +
    'border:1.5px solid #d8d2c4;background:#fff;font-size:16px;cursor:pointer;z-index:1000;' +
    'display:flex;align-items:center;justify-content:center;box-shadow:0 1px 3px rgba(28,26,20,.08)';

  const overlay = document.createElement('div');
  overlay.id = 'people-overlay';
  overlay.style.cssText =
    'position:fixed;inset:0;background:rgba(28,26,20,.45);display:none;align-items:flex-start;' +
    'justify-content:center;padding-top:8vh;z-index:1100';

  const box = document.createElement('div');
  box.style.cssText =
    'background:#fff;width:min(460px,92vw);max-height:76vh;border-radius:14px;display:flex;flex-direction:column;' +
    'overflow:hidden;color:#1c1a14;font-family:"DM Sans",Arial,sans-serif;box-shadow:0 12px 40px rgba(28,26,20,.3)';

  const input = document.createElement('input');
  input.placeholder = 'Search people by username';
  input.maxLength = 30;
  input.style.cssText =
    'border:none;border-bottom:1px solid #d8d2c4;padding:16px;font-size:15px;outline:none;color:#1c1a14;border-radius:0';

  const list = document.createElement('div');
  list.style.cssText = 'overflow-y:auto;padding:8px';

  box.append(input, list);
  overlay.appendChild(box);
  document.body.append(btn, overlay);

  function status(text) {
    list.replaceChildren();
    const p = document.createElement('div');
    p.textContent = text;
    p.style.cssText = 'padding:16px;font-size:14px;color:#4a4538';
    list.appendChild(p);
  }

  function row(u) {
    const el = document.createElement('div');
    el.style.cssText = 'display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:8px';

    const av = document.createElement('div');
    av.textContent = (u.username[0] || '?').toUpperCase();
    av.style.cssText =
      'width:34px;height:34px;border-radius:50%;background:#9a5c18;color:#fff;display:flex;' +
      'align-items:center;justify-content:center;font-weight:700;flex-shrink:0';

    const name = document.createElement('div');
    name.textContent = u.username;
    name.style.cssText = 'flex:1;font-size:14px;font-weight:600;overflow:hidden;text-overflow:ellipsis';

    const b = document.createElement('button');
    const paint = () => {
      b.textContent = u.isFollowing ? 'Following' : 'Follow';
      b.style.cssText =
        'padding:6px 14px;border-radius:999px;font-size:13px;font-weight:600;cursor:pointer;' +
        (u.isFollowing
          ? 'background:#f0ece2;color:#1c1a14;border:1px solid #d8d2c4'
          : 'background:#9a5c18;color:#fff;border:none');
    };
    paint();

    b.addEventListener('click', async () => {
      b.disabled = true;
      try {
        const res = await fetch('/api/follow/' + u.userId, {
          method: u.isFollowing ? 'DELETE' : 'POST', headers: authHeaders(),
        });
                if (res.ok) {
          u.isFollowing = !u.isFollowing;
          if (typeof loadPosts === 'function') loadPosts();   // update the feed immediately
        }
      } catch {}
      b.disabled = false;
      paint();
    });

    el.append(av, name, b);
    return el;
  }

  async function run() {
    const q = input.value.trim();
    if (!q) return status('Type a name to find people.');
    if (!localStorage.getItem('token')) return status('Please log in first.');
    try {
      const res = await fetch('/api/users/search?q=' + encodeURIComponent(q), { headers: authHeaders() });
      if (res.status === 401) return status('Session expired. Please log in again.');
      if (res.status === 429) return status('Too many searches. Try again in a minute.');
      const data = await res.json();
      if (!res.ok) return status(data.error || 'Search failed.');
      list.replaceChildren();
      if (!data.users.length) return status('No one found with that name.');
      data.users.forEach(u => list.appendChild(row(u)));
    } catch {
      status('Search is unavailable right now.');
    }
  }

  let timer;
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(run, 300); });
  input.addEventListener('keydown', e => { if (e.key === 'Escape') overlay.style.display = 'none'; });
  btn.addEventListener('click', () => {
    overlay.style.display = 'flex';
    status('Type a name to find people.');
    input.value = '';
    input.focus();
  });
  overlay.addEventListener('click', e => { if (e.target === overlay) overlay.style.display = 'none'; });
})();