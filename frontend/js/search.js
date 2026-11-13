(function () {
  const actions = document.getElementById('header-actions');
  if (!actions) return;

  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  };

  const btn = el('button', 'call-action-btn', '🔍');
  btn.title = 'Search conversations';
  actions.prepend(btn);

  const overlay = el('div', 'sr-overlay');
  const box     = el('div', 'sr-box');
  const input   = el('input', 'sr-input');
  input.placeholder = 'Search by meaning, e.g. what did we decide about the deadline?';

  const scopeLabel = el('label', 'sr-scope');
  const scopeBox = document.createElement('input');
  scopeBox.type = 'checkbox';
  scopeLabel.append(scopeBox, ' Only search the open conversation');

  const list = el('div', 'sr-list');
  box.append(input, scopeLabel, list);
  overlay.appendChild(box);
  document.body.appendChild(overlay);

  const close = () => overlay.classList.remove('open');
  const status = (text) => list.replaceChildren(el('div', 'sr-msg', text));

  function jumpTo(id, tries = 0) {
    const m = document.querySelector('.msg[data-msg-id="' + id + '"]');
    if (m) {
      m.scrollIntoView({ block: 'center' });
      m.classList.add('sr-flash');
      setTimeout(() => m.classList.remove('sr-flash'), 2000);
      return;
    }
    if (tries < 10) setTimeout(() => jumpTo(id, tries + 1), 200);   // history loads async
  }

  function openResult(r) {
    close();
    if (typeof switchTo === 'function') {
      if (r.scope === 'group') switchTo('group:' + r.groupId, r.groupName || 'Group');
      else switchTo(r.peerId, r.peerName || 'Chat');
    }
    jumpTo(r.messageId);
  }

  function render(results) {
    list.replaceChildren();
    if (!results.length) return status('No matching messages found.');
    results.forEach((r) => {
      const where = r.scope === 'group'
        ? (r.groupName || 'Group')
        : 'DM with ' + (r.peerName || 'unknown');
      const row = el('div', 'sr-row');
      row.append(
        el('div', 'sr-meta', r.senderName + ' · ' + where + ' · ' + new Date(r.timestamp).toLocaleString()),
        el('div', 'sr-text', r.text)
      );
      row.onclick = () => openResult(r);
      list.appendChild(row);
    });
  }

  async function runSearch() {
    const query = input.value.trim();
    if (query.length < 2) return;
    const token = localStorage.getItem('token');
    if (!token) return status('Please log out and log in again to use search.');

    status('Searching…');
    const body = { query };
    if (scopeBox.checked && activeTarget) body.conversation = activeTarget;

    try {
      const res = await fetch('/api/search/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify(body),
      });
      if (res.status === 401) return status('Session expired. Please log in again.');
      if (res.status === 429) return status('Too many searches. Try again in a minute.');
      const data = await res.json();
      if (!res.ok) return status(data.error || 'Search failed.');
      render(data.results);
    } catch {
      status('Search is unavailable right now.');
    }
  }

  btn.onclick = () => {
    overlay.classList.add('open');
    status('Search your messages by meaning, not exact words. Press Enter.');
    input.focus();
    input.select();
  };
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') runSearch();
    if (e.key === 'Escape') close();
  });
})();