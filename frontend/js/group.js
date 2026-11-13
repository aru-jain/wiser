(function () {
  const authHeaders = () => ({
    'Content-Type': 'application/json',
    Authorization: 'Bearer ' + localStorage.getItem('token'),
  });

  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  };

  let mode = 'create';
  const checked = new Set();

  const overlay   = el('div', 'gm-overlay');
  const box       = el('div', 'gm-box');
  const title     = el('div', 'gm-title');
  const nameInput = el('input', 'gm-name');
  const list      = el('div', 'gm-list');
  const status    = el('div', 'gm-status');
  const actions   = el('div', 'gm-actions');
  const cancelBtn = el('button', 'gm-btn', 'Cancel');
  const okBtn     = el('button', 'gm-btn gm-btn-ok');

  nameInput.placeholder = 'Group name';
  nameInput.maxLength = 40;

  actions.append(cancelBtn, okBtn);
  box.append(title, nameInput, list, status, actions);
  overlay.appendChild(box);
  document.body.appendChild(overlay);

  const close = () => overlay.classList.remove('open');

  function render(friends) {
    list.replaceChildren();
    if (!friends.length) {
      list.textContent = mode === 'add'
        ? 'Everyone you follow is already in this group.'
        : "You aren't following anyone yet. Use the search icon on the dashboard to find people.";
      return;
    }
    friends.forEach(u => {
      const row = el('label', 'gm-row');
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.addEventListener('change', () => {
        if (cb.checked) checked.add(u.userId); else checked.delete(u.userId);
      });
      row.append(cb, el('span', '', u.username));
      list.appendChild(row);
    });
  }

  async function open(m) {
    mode = m;
    checked.clear();
    status.textContent = '';
    nameInput.value = '';

    const g = m === 'add' ? groupsById[groupIdOf(activeTarget)] : null;
    title.textContent = m === 'add' ? 'Add people to ' + (g ? g.name : 'group') : 'New group';
    nameInput.hidden = m !== 'create';
    okBtn.textContent = m === 'create' ? 'Create' : 'Add';
    overlay.classList.add('open');
    list.textContent = 'Loading…';

    try {
      const res = await fetch('/api/follow/following', { headers: authHeaders() });
      const data = await res.json();
      const taken = new Set(g ? g.members.map(x => x.userId) : []);
      render(data.users.filter(u => !taken.has(u.userId)));
    } catch {
      list.textContent = 'Could not load the people you follow.';
    }
  }

  async function submit() {
    status.textContent = '';
    if (!checked.size) { status.textContent = 'Pick at least one person.'; return; }
    okBtn.disabled = true;
    try {
      if (mode === 'create') {
        const name = nameInput.value.trim();
        if (!name) { status.textContent = 'Give the group a name.'; return; }
        const res = await fetch('/api/groups', {
          method: 'POST', headers: authHeaders(),
          body: JSON.stringify({ name, memberIds: [...checked] }),
        });
        const data = await res.json();
        if (!res.ok) { status.textContent = data.error || 'Could not create the group.'; return; }
        close();
        switchTo('group:' + data.id, name);
      } else {
        const gid = groupIdOf(activeTarget);
        for (const uid of checked) {
          const res = await fetch('/api/groups/' + gid + '/members', {
            method: 'POST', headers: authHeaders(), body: JSON.stringify({ userId: uid }),
          });
          if (!res.ok) {
            const d = await res.json();
            status.textContent = d.error || 'Could not add that person.';
            return;
          }
        }
        close();
      }
    } catch {
      status.textContent = 'Something went wrong.';
    } finally {
      okBtn.disabled = false;
    }
  }

  okBtn.addEventListener('click', submit);
  cancelBtn.addEventListener('click', close);
  overlay.addEventListener('click', e => { if (e.target === overlay) close(); });

  document.getElementById('new-group-btn').addEventListener('click', () => open('create'));
  document.getElementById('btn-add-member').addEventListener('click', () => {
    if (isGroup(activeTarget)) open('add');
  });
  document.getElementById('btn-leave-group').addEventListener('click', async () => {
    if (!isGroup(activeTarget) || !confirm('Leave this group?')) return;
    await fetch('/api/groups/' + groupIdOf(activeTarget) + '/members/me', {
      method: 'DELETE', headers: authHeaders(),
    });
  });
})();