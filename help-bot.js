// Home page help bot. Ready-made answers only: nothing to type, nothing sent or stored,
// so it can't say anything unexpected to a kid. Keep answers in step with help.html.
(function () {
  const FORM = 'https://forms.gle/ord5haJP4cpQz8UA8';
  const TOPICS = [
    { q: 'I forgot my password', a: 'On the login screen, tap "Forgot password?". Parents and teachers get a reset link by email. Kids: ask a parent or teacher to reset it from their dashboard.' },
    { q: 'Is it free?', a: 'Yes. You can start free with no credit card.' },
    { q: 'How does a parent approve my account?', a: 'We email your parent or guardian a link. They need to approve your account before you can play.' },
    { q: 'I have a class code', a: 'Log in, open your dashboard, and enter the code to join your class.' },
    { q: 'How do live sessions work?', a: 'Tap "Join a Session" on the home page, type the code, and pick a nickname. No sign-up needed.' },
    { q: 'Something is wrong or made me uncomfortable', a: 'Tell a grown-up you trust. You can also send us a report, and a real person will read it.', link: ['Send a report', FORM] },
    { q: 'I need more help', a: 'Look through our Help page, or send us a message.', link: ['Open the Help page', 'help.html'], link2: ['Contact us', FORM] }
  ];

  const css = document.createElement('style');
  css.textContent =
    '.hb-open{position:fixed;right:16px;bottom:16px;z-index:150;border:0;border-radius:999px;padding:12px 18px;background:#177cba;color:#fff;font:800 0.95rem inherit;font-family:inherit;cursor:pointer;box-shadow:0 6px 20px rgba(0,0,0,.4)}' +
    '.hb-panel{position:fixed;right:16px;bottom:74px;z-index:150;width:min(340px,calc(100vw - 32px));max-height:min(480px,70vh);display:flex;flex-direction:column;background:var(--surface);border:1px solid var(--border-bright);border-radius:16px;box-shadow:0 12px 40px rgba(0,0,0,.55);color:var(--text)}' +
    '.hb-panel[hidden]{display:none}' +
    '.hb-head{display:flex;justify-content:space-between;align-items:center;padding:12px 14px;border-bottom:1px solid var(--border);font-weight:900}' +
    '.hb-x{background:none;border:0;color:var(--text-dim);font-size:1.1rem;cursor:pointer;padding:4px 8px}' +
    '.hb-log{overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:8px}' +
    '.hb-msg{padding:9px 12px;border-radius:12px;font-size:.9rem;line-height:1.5;background:var(--surface-2);align-self:flex-start;max-width:90%;flex:none}' +
    '.hb-me{background:#177cba;color:#fff;align-self:flex-end}' +
    '.hb-msg a{display:block;margin-top:6px;font-weight:800;color:var(--purple)}' +
    '.hb-opts{display:flex;flex-wrap:wrap;gap:6px;padding:10px 12px;border-top:1px solid var(--border);overflow-y:auto;max-height:45%;flex:none}' +
    '.hb-opt{background:transparent;border:1px solid var(--border-bright);border-radius:999px;color:var(--text);padding:6px 11px;font:700 .8rem inherit;font-family:inherit;cursor:pointer}';
  document.head.appendChild(css);

  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    return node;
  };

  const panel = el('div', 'hb-panel');
  panel.id = 'helpBot';
  panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Help bot');

  const open = el('button', 'hb-open', '💬 Help');
  open.type = 'button';
  open.setAttribute('aria-controls', 'helpBot');
  open.setAttribute('aria-expanded', 'false');

  const head = el('div', 'hb-head', 'KidVibers Help');
  const close = el('button', 'hb-x', '✕');
  close.type = 'button';
  close.setAttribute('aria-label', 'Close help');
  head.appendChild(close);

  const log = el('div', 'hb-log');
  log.setAttribute('aria-live', 'polite');
  log.appendChild(el('div', 'hb-msg', 'Hi! I\'m a simple help bot. Pick a question below.'));

  function answer(topic) {
    const mine = el('div', 'hb-msg hb-me', topic.q);
    const reply = el('div', 'hb-msg', topic.a);
    [topic.link, topic.link2].filter(Boolean).forEach(([label, url]) => {
      const a = el('a', '', label + ' →');
      a.href = url;
      if (url.startsWith('http')) { a.target = '_blank'; a.rel = 'noopener'; }
      reply.appendChild(a);
    });
    log.append(mine, reply);
    log.scrollTop = mine.offsetTop - log.offsetTop - 12;
  }

  const opts = el('div', 'hb-opts');
  TOPICS.forEach(topic => {
    const b = el('button', 'hb-opt', topic.q);
    b.type = 'button';
    b.addEventListener('click', () => answer(topic));
    opts.appendChild(b);
  });

  function toggle(show) {
    panel.hidden = !show;
    open.setAttribute('aria-expanded', String(show));
    (show ? close : open).focus();
  }
  open.addEventListener('click', () => toggle(panel.hidden));
  close.addEventListener('click', () => toggle(false));
  panel.addEventListener('keydown', e => { if (e.key === 'Escape') toggle(false); });

  panel.append(head, log, opts);
  document.body.append(panel, open);
})();
