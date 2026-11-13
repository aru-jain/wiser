(function () {
  if (document.querySelector('.cb-btn')) return;       // never add it twice

  const WELCOME =
    "Hi! I'm the Wiser help assistant. I can explain how to use the website, for example:\n" +
    "• posting, liking and commenting\n" +
    "• adding stories\n" +
    "• finding and following friends\n" +
    "• group chats, private messages, files and voice notes\n" +
    "• voice and video calls\n" +
    "• searching your old messages\n\n" +
    "Ask me anything, or tap a question below.";

  const SUGGESTIONS = [
    'How do I upload a post?',
    'How do I add a story?',
    'How do I follow someone?',
    'How do I create a group?',
    'How do I start a video call?',
    'How do I search old messages?',
  ];

  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  };

  const btn = el('button', 'cb-btn', '?');
  btn.type = 'button';
  btn.title = 'Help';
  btn.setAttribute('aria-label', 'Open help assistant');
  btn.setAttribute('aria-expanded', 'false');

  const panel = el('div', 'cb-panel');
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Wiser help assistant');

  const head  = el('div', 'cb-head');
  const close = el('button', 'cb-close', '×');
  close.type = 'button';
  close.setAttribute('aria-label', 'Close help');
  head.append(el('span', 'cb-title', 'Wiser Help'), close);

  const log = el('div', 'cb-log');
  log.setAttribute('aria-live', 'polite');

  const input = el('input', 'cb-input');
  input.placeholder = 'Ask about Wiser…';
  input.maxLength = 500;
  input.setAttribute('aria-label', 'Ask the help assistant');

  // on the chat page the Send button sits bottom-right, so lift the widget above it
  if (document.getElementById('chat-footer')) {
    btn.classList.add('cb-raised');
    panel.classList.add('cb-raised');
  }

  panel.append(head, log, input);
  document.body.append(btn, panel);

  const history = [];
  let busy = false;
  let greeted = false;
  let chips = null;

  function add(role, text) {
    const m = el('div', 'cb-msg ' + (role === 'user' ? 'user' : 'bot'), text);
    log.appendChild(m);
    log.scrollTop = log.scrollHeight;
    return m;
  }

  function greet() {
    greeted = true;
    add('assistant', WELCOME);
    chips = el('div', 'cb-chips');
    SUGGESTIONS.forEach((q) => {
      const c = el('button', 'cb-chip', q);
      c.type = 'button';
      c.addEventListener('click', () => ask(q));
      chips.appendChild(c);
    });
    log.appendChild(chips);
  }

  function toggle(open) {
    const show = open === undefined ? !panel.classList.contains('open') : open;
    panel.classList.toggle('open', show);
    btn.setAttribute('aria-expanded', String(show));
    if (show) {
      if (!greeted) greet();                         // the first thing users see
      input.focus();
    }
  }

  async function ask(question) {
    question = question.trim();
    if (!question || busy) return;
    busy = true;

    if (chips) { chips.remove(); chips = null; }
    input.value = '';
    add('user', question);
    const pending = add('assistant', 'Thinking…');
    pending.classList.add('thinking');

    try {
      const res = await fetch('/api/chatbot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question, history }),
      });
      const data = await res.json().catch(() => ({}));

      if (data.answer) {
        pending.textContent = data.answer;
        history.push({ role: 'user', content: question }, { role: 'assistant', content: data.answer });
        if (history.length > 12) history.splice(0, history.length - 12);
      } else if (res.status === 429) {
        pending.textContent = 'That was a lot of questions at once. Please wait a moment and try again.';
      } else {
        pending.textContent = 'Sorry, something went wrong. Please try again.';
      }
    } catch {
      pending.textContent = 'Sorry, the help assistant is unavailable right now.';
    } finally {
      pending.classList.remove('thinking');
      busy = false;
      log.scrollTop = log.scrollHeight;
      input.focus();
    }
  }

  btn.addEventListener('click', () => toggle());
  close.addEventListener('click', () => { toggle(false); btn.focus(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') ask(input.value);
    if (e.key === 'Escape') toggle(false);
  });
})();