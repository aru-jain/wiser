(function () {
  const input   = document.getElementById('friend-search');
  const results = document.getElementById('friend-results');
  if (!input || !results) return;

  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  };

  function clear() {
    results.replaceChildren();
    results.classList.remove('open');
  }

  function render(query) {
    const q = query.trim().toLowerCase();
    results.replaceChildren();
    if (!q) { results.classList.remove('open'); return; }
    results.classList.add('open');

    if (!followingList.length) {
      results.appendChild(el('div', 'fs-empty',
        "You aren't following anyone yet. Use the search icon on the dashboard to find people."));
      return;
    }

    const matches = followingList
      .filter(u => u.username.toLowerCase().includes(q))
      .slice(0, 8);

    if (!matches.length) {
      results.appendChild(el('div', 'fs-empty', 'No friends match that name.'));
      return;
    }

    matches.forEach(u => {
      const isOn = !!onlineUserMap[u.userId];

      const av = el('div', 'fs-avatar', initials(u.username));
      av.style.background = avatarColor(u.username);
      av.appendChild(el('span', 'fs-dot' + (isOn ? ' on' : '')));

      const info = el('div');
      info.append(el('div', 'fs-name', u.username), el('div', 'fs-status', isOn ? 'Online' : 'Offline'));

      const row = el('div', 'fs-row');
      row.append(av, info);
      row.addEventListener('click', () => {
        switchTo(u.userId, u.username);
        input.value = '';
        clear();
      });
      results.appendChild(row);
    });
  }

  input.addEventListener('focus', async () => {
    await loadFollowing();           // fresh list, in case you followed someone on the dashboard
    render(input.value);
  });
  input.addEventListener('input', () => render(input.value));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { input.value = ''; clear(); input.blur(); }
    if (e.key === 'Enter') { const first = results.querySelector('.fs-row'); if (first) first.click(); }
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#friend-search-wrap')) clear();
  });
})();