// Home page help bot. Ready-made answers only: typed questions are matched to them here in
// the browser, so nothing is sent or stored and it can't say anything unexpected to a kid.
// Keep answers in step with help.html.
(function () {
  const FORM = 'https://forms.gle/ord5haJP4cpQz8UA8';
  const TOPICS = [
    { keys: 'password passwords forgot forget reset login log sign username', q: 'I forgot my password', a: 'On the login screen, tap "Forgot password?". Parents and teachers get a reset link by email. Kids in a family or class: they can reset it for you. If you signed up on your own we have no email for you, so you will need to make a new account.' },
    { keys: 'free price prices cost costs pay money plan plans buy', q: 'Is it free?', a: 'Yes. You can start free with no credit card.' },
    { keys: 'parent parents mom dad approve approval consent permission guardian', q: 'Do I need a parent to sign up?', a: 'No. Pick a nickname, a username and a password and start coding. Use a made-up name, not your real one.' },
    { keys: 'class classroom teacher', q: 'I have a class code', a: 'Log in, open your dashboard, and enter the code to join your class.' },
    { keys: 'live session sessions join library', q: 'How do live sessions work?', a: 'Tap "Join a Session" on the home page, type the code, and pick a nickname. No sign-up needed.' },
    { keys: 'wrong problem broken bug report', q: 'Something is wrong or made me uncomfortable', a: 'Tell a grown-up you trust. You can also send us a report, and a real person will read it.', link: ['Send a report', FORM] },
    { keys: 'help contact support email human person', q: 'I need more help', a: 'Look through our Help page, or send us a message.', link: ['Open the Help page', 'help.html'], link2: ['Contact us', FORM] }
  ];

  // These win over everything else, so a worried kid always gets the safety answer.
  const SAFETY = 'uncomfortable scared scary afraid hurt hurts bully bullied bullying stranger unsafe inappropriate creepy weird sad upset abuse'.split(' ');
  const SAFETY_PHRASES = /\b(is|was|being) mean\b|hurt(ing)? myself|kill|suicide/;
  const SAFETY_TOPIC = TOPICS[5];
  const MORE_TOPIC = TOPICS[6];
  const UNSURE = { a: 'I\'m not sure about that one. Try other words, pick a question below, or ask us. If something is worrying you, tell a grown-up you trust.', link: MORE_TOPIC.link, link2: MORE_TOPIC.link2 };

  function match(text) {
    const lower = text.toLowerCase();
    const words = lower.split(/[^a-z]+/).filter(Boolean);
    if (SAFETY_PHRASES.test(lower) || words.some(w => SAFETY.includes(w))) return SAFETY_TOPIC;
    let best = UNSURE, bestScore = 0;
    TOPICS.forEach(topic => {
      const score = (topic.keys || '').split(' ').filter(k => words.includes(k)).length;
      if (score > bestScore) { best = topic; bestScore = score; }
    });
    return best;
  }

  const css = document.createElement('style');
  css.textContent =
    '.hb-open{position:fixed;right:16px;bottom:16px;z-index:150;border:0;border-radius:999px;padding:12px 18px;background:#177cba;color:#fff;font:800 0.95rem inherit;font-family:inherit;cursor:pointer;box-shadow:0 6px 20px rgba(0,0,0,.4)}' +
    '.hb-panel{position:fixed;right:16px;bottom:74px;z-index:150;width:min(340px,calc(100vw - 32px));max-height:min(560px,calc(100vh - 90px));display:flex;flex-direction:column;background:var(--surface);border:1px solid var(--border-bright);border-radius:16px;box-shadow:0 12px 40px rgba(0,0,0,.55);color:var(--text)}' +
    '.hb-panel[hidden]{display:none}' +
    '.hb-head{display:flex;justify-content:space-between;align-items:center;padding:12px 14px;border-bottom:1px solid var(--border);font-weight:900}' +
    '.hb-x{background:none;border:0;color:var(--text-dim);font-size:1.1rem;cursor:pointer;padding:4px 8px}' +
    '.hb-form{display:flex;gap:6px;padding:10px 12px;border-top:1px solid var(--border);flex:none}' +
    '.hb-input{flex:1;min-width:0;background:var(--surface-2);border:1px solid var(--border);border-radius:999px;color:var(--text);padding:8px 12px;font-size:16px;font-family:inherit}' +
    '.hb-send{background:#177cba;border:0;border-radius:999px;color:#fff;padding:8px 14px;font-weight:800;font-family:inherit;cursor:pointer}' +
    '.hb-log{flex:1;min-height:90px;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:8px}' +
    '.hb-msg{padding:9px 12px;border-radius:12px;font-size:.9rem;line-height:1.5;background:var(--surface-2);align-self:flex-start;max-width:90%;flex:none}' +
    '.hb-me{background:#177cba;color:#fff;align-self:flex-end}' +
    '.hb-msg a{display:block;margin-top:6px;font-weight:800;color:var(--purple)}' +
    '.hb-opts{display:flex;flex-wrap:wrap;gap:6px;padding:10px 12px;border-top:1px solid var(--border);overflow-y:auto;max-height:30%;flex:none}' +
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
  log.appendChild(el('div', 'hb-msg', 'Hi! I\'m a simple help bot. Type a question or pick one below.'));

  function answer(topic, asked) {
    const mine = el('div', 'hb-msg hb-me', asked || topic.q);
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

  const form = el('form', 'hb-form');
  const input = el('input', 'hb-input');
  input.type = 'text';
  input.maxLength = 200;
  input.autocomplete = 'off';
  input.placeholder = 'Type your question…';
  input.setAttribute('aria-label', 'Type your question');
  const send = el('button', 'hb-send', 'Ask');
  send.type = 'submit';
  form.append(input, send);
  form.addEventListener('submit', e => {
    e.preventDefault();
    const asked = input.value.trim();
    if (!asked) return;
    answer(match(asked), asked);
    input.value = '';
  });

  function toggle(show) {
    panel.hidden = !show;
    open.setAttribute('aria-expanded', String(show));
    (show ? close : open).focus();
  }
  open.addEventListener('click', () => toggle(panel.hidden));
  close.addEventListener('click', () => toggle(false));
  panel.addEventListener('keydown', e => { if (e.key === 'Escape') toggle(false); });

  panel.append(head, log, opts, form);
  document.body.append(panel, open);
})();
