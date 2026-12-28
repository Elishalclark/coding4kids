// ── Signup (real backend account) ──
// Load launch-offer slot count and show the banner if spots remain.
async function loadLaunchBanner() {
  try {
    const r = await fetch('/api/launch-slots'); if (!r.ok) return;
    const d = await r.json();
    if (!(d.active && d.remaining > 0)) return;
    // Modal signup banner
    const banner = document.getElementById('launchBanner');
    if (banner) { document.getElementById('launchSlotsLeft').textContent = d.remaining; banner.style.display = ''; }
    // Homepage "Get Started" banner
    const homeBanner = document.getElementById('launchBannerHome');
    if (homeBanner) { document.getElementById('launchSlotsLeftHome').textContent = d.remaining; homeBanner.style.display = ''; }
  } catch(e) {}
}
if (document.getElementById('launchBannerHome') || document.getElementById('launchBanner')) loadLaunchBanner();

// One-click live demo: logs into the pre-loaded demo account so the platform looks alive
// instantly — no credentials to fumble at a pitch — then kicks off a guided spotlight tour
// (tour.js) across the dashboard, lessons, Vibe Studio, and games so a visitor sees the
// whole product without hunting for it themselves.
async function seeDemo(btn) {
  const orig = btn ? btn.innerHTML : '';
  if (btn) { btn.innerHTML = 'Loading demo…'; btn.style.pointerEvents = 'none'; }
  try {
    const r = await fetch('/api/demo', { method: 'POST', headers: { 'Content-Type': 'application/json' } });
    const data = await r.json();
    if (r.ok && data.token) {
      C4K.setToken(data.token); C4K.user = data.user;
      if (typeof startTour === 'function') startTour(); else location.href = 'dashboard.html';
      return;
    }
    alert(data.error || 'Could not load the demo right now.');
  } catch (e) { alert('Could not load the demo — check your connection.'); }
  if (btn) { btn.innerHTML = orig; btn.style.pointerEvents = ''; }
}

// Sign-up is two short steps: name + the grown-up's email, then a username and password.
let signupStepNow = 1;
function signupStep(n) {
  signupStepNow = n;
  document.getElementById('suStep1').style.display = n === 1 ? 'flex' : 'none';
  document.getElementById('suStep2').style.display = n === 2 ? 'flex' : 'none';
  // Only the visible step is required, or the browser blocks submit on a hidden field.
  ['suUsername', 'suPassword'].forEach(id => { document.getElementById(id).required = n === 2; });
  document.getElementById(n === 1 ? 'suName' : 'suUsername').focus();
}

async function handleSignup(e) {
  e.preventDefault();
  const success = document.getElementById('signupSuccess');
  success.classList.add('hidden');
  if (signupStepNow === 1) { signupStep(2); return; }
  let ref = '';
  try { ref = localStorage.getItem('c4k_ref') || ''; } catch (e) {}
  const payload = {
    name: document.getElementById('suName').value.trim(),
    parentEmail: document.getElementById('suEmail').value.trim(),
    username: document.getElementById('suUsername').value.trim(),
    password: document.getElementById('suPassword').value,
    referralCode: ref,
    website: document.getElementById('suWebsite') ? document.getElementById('suWebsite').value : '',  // honeypot
  };
  const go = document.getElementById('suGo');
  go.disabled = true;
  const { ok, data } = await C4K.signup(payload);
  go.disabled = false;
  success.classList.remove('hidden');
  if (ok) {
    success.style.background = data.launchPro ? 'rgba(22,163,74,0.35)' : 'rgba(255,255,255,0.2)';
    success.innerHTML = data.launchPro
      ? `🎉 You got it, ${C4K.esc(data.user.name)}! <strong>30 days of Pro free</strong> — unlocked! ${data.slotsRemaining} spots left for others.`
      : `🎉 Welcome, ${C4K.esc(data.user.name)}!`;
    document.getElementById('signupForm').reset();
    signupStep(1);
    loadLaunchBanner();
    closeLogin();                              // close the auth modal before the quiz opens
    startQuiz(data, payload.parentEmail);
  } else {
    success.style.background = 'rgba(239,68,68,0.25)';
    success.textContent = '⚠️ ' + (data.error || "Can't reach the server right now - please try again in a moment.");
  }
  success.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

// ── Sign in with Google (parents & teachers) ──
const GOOGLE_CLIENT_ID = '87477869793-p2hdd1f1uiotun36bs67amhnil7apk87.apps.googleusercontent.com';
let googleInited = false;
function initGoogle() {
  if (googleInited || typeof google === 'undefined' || !google.accounts || !google.accounts.id) return;
  googleInited = true;
  google.accounts.id.initialize({ client_id: GOOGLE_CLIENT_ID, callback: onGoogleSignIn });
}
function renderGoogleBtn() {
  // Google Identity Services actively refuses to run inside an embedded WebView like the
  // native app's — it shows "This browser or app may not be secure" instead of a working
  // button. Rather than ship a button that's broken specifically inside the app, it's not
  // rendered there at all, so the app offers only username/password: KidVibers' own account
  // system. That also happens to be the exact condition Apple's App Review Guideline 4.8
  // exempts from needing "Sign in with Apple" as well — an app that "exclusively uses your
  // own account setup and sign-in systems" doesn't trigger the requirement. Nothing changes
  // on the website; Google Sign-In keeps working there exactly as before.
  if (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) {
    // Hide the whole surrounding block (the "OR" divider, the "sign up in one tap" caption),
    // not just the button — an empty box under a label that says "sign up in one tap" reads
    // as broken, not as a feature that simply isn't here.
    const area = document.getElementById('googleArea'); if (area) area.style.display = 'none';
    const signupBtn = document.getElementById('googleBtnSignup');
    if (signupBtn && signupBtn.parentElement) signupBtn.parentElement.style.display = 'none';
    return;
  }
  initGoogle();
  if (!googleInited) { setTimeout(renderGoogleBtn, 400); return; }   // wait for the GIS library to load
  // Render the button into whichever container(s) are on the page (login tab + signup tab).
  ['googleBtn', 'googleBtnSignup'].forEach(function (id) {
    const el = document.getElementById(id);
    if (el) { el.innerHTML = ''; google.accounts.id.renderButton(el, { theme: 'filled_blue', size: 'large', text: 'continue_with', shape: 'pill', width: 300 }); }
  });
}
let pendingGoogleCred = null;
async function onGoogleSignIn(response) {
  pendingGoogleCred = response.credential;
  const err = document.getElementById('loginError');
  if (err) { err.style.color = '#b6c4d6'; err.textContent = 'Signing in with Google…'; }
  const { ok, data } = await C4K.api('/api/auth/google', 'POST', { credential: pendingGoogleCred });
  // New parent → the server asks for the child's details. This comes back as HTTP 200,
  // so it MUST be checked before the "ok" login branch, or the form never shows.
  if (data && data.needsDetails) { if (err) err.textContent = ''; showGoogleAttest(data.email); return; }
  // Returning user with a real session token → straight in.
  if (ok && data && data.token) { finishGoogleLogin(data); return; }
  // Anything else is a real error.
  if (err) { err.style.color = '#f87171'; err.textContent = '❌ ' + ((data && data.error) || 'Google sign-in failed.'); }
}
function showGoogleAttest(parentEmail) {
  ['loginView', 'signupView', 'authTabs'].forEach(id => { const el = document.getElementById(id); if (el) el.style.display = 'none'; });
  document.getElementById('googleAttest').style.display = '';
  document.getElementById('gParentEmail').textContent = parentEmail || 'your Google account';
  document.getElementById('attestBox').checked = false;
  document.getElementById('attestGo').disabled = true;
  document.getElementById('attestMsg').textContent = '';
  const n = document.getElementById('gKidName'); if (n) n.focus();
}
async function confirmGoogleAttest() {
  const msg = document.getElementById('attestMsg');
  const kidName = document.getElementById('gKidName').value.trim();
  const username = document.getElementById('gKidUser').value.trim();
  const password = document.getElementById('gKidPass').value;
  // Validate everything on the page BEFORE sending - an incomplete request makes the
  // server ask for details again (no token), which must never be treated as a login.
  if (!pendingGoogleCred) { msg.style.color = '#f87171'; msg.textContent = 'Please tap "Continue with Google" again.'; return; }
  if (!kidName) { msg.style.color = '#f87171'; msg.textContent = "Enter your child's first name."; return; }
  if (username.length < 3) { msg.style.color = '#f87171'; msg.textContent = 'Pick a username (at least 3 characters).'; return; }
  if ((password || '').length < 6) { msg.style.color = '#f87171'; msg.textContent = 'Create a password (at least 6 characters).'; return; }
  if (!document.getElementById('attestBox').checked) { msg.style.color = '#f87171'; msg.textContent = 'Please check the box to confirm you are the parent/guardian.'; return; }

  const btn = document.getElementById('attestGo');
  if (btn) btn.disabled = true;
  msg.style.color = 'var(--text-dim)'; msg.textContent = 'Creating the account…';
  const payload = { credential: pendingGoogleCred, attest: true, kidName, username, password };
  const { ok, data } = await C4K.api('/api/auth/google', 'POST', payload);
  if (btn) btn.disabled = false;
  if (!ok) { msg.style.color = '#f87171'; msg.textContent = (data && data.error) || 'Could not finish. Try again.'; return; }
  // The server only returns a token once the account actually exists. If it asks for details
  // again, something was missing - show a message instead of silently logging out.
  if (!data || !data.token) {
    msg.style.color = '#f87171';
    msg.textContent = (data && data.needsDetails) ? 'Please fill in all the details above.' : 'Something went wrong - please try again.';
    return;
  }
  finishGoogleLogin(data);
}
function finishGoogleLogin(data) {
  // Never wipe the session: only sign in if we actually got a token back.
  if (!data || !data.token) {
    const err = document.getElementById('loginError');
    if (err) { err.style.color = '#f87171'; err.textContent = '❌ Sign-in did not complete. Please try again.'; }
    return;
  }
  C4K.setToken(data.token); C4K.user = data.user;
  pendingGoogleCred = null;
  closeLogin();
  window.location.href = C4K.homeFor(data.user);
}

// ── Login / Sign Up modal (one box, two tabs) ──
function switchAuthTab(view) {
  const isSignup = view === 'signup';
  // Always restore the normal two-tab layout (in case the Google attestation panel was showing).
  const ga = document.getElementById('googleAttest'); if (ga) ga.style.display = 'none';
  const tabs = document.getElementById('authTabs'); if (tabs) tabs.style.display = '';
  document.getElementById('loginView').style.display = isSignup ? 'none' : '';
  document.getElementById('signupView').style.display = isSignup ? '' : 'none';
  document.getElementById('tabLogin').classList.toggle('active', !isSignup);
  document.getElementById('tabSignup').classList.toggle('active', isSignup);
  closeForgot();
  renderGoogleBtn();   // both tabs have a Google button
  if (isSignup) { loadLaunchBanner(); const n = document.getElementById('suName'); if (n) n.focus(); }
  else { const u = document.getElementById('loginUsername'); if (u) u.focus(); }
}
function openLogin(view) {
  document.getElementById('loginModal').classList.remove('hidden');
  document.getElementById('loginError').textContent = '';
  switchAuthTab(view === 'signup' ? 'signup' : 'login');
  if (window.__siteConfig && window.__siteConfig.loginsEnabled === false) {
    document.getElementById('loginError').textContent = '⏸️ Logins are temporarily paused - please check back soon. (Admins can still sign in.)';
  }
}
function closeLogin() { document.getElementById('loginModal').classList.add('hidden'); closeForgot(); }

// ── "I have an account, I need a new login" ──
// Was parents/teachers only. Kids are included now, but a child's link is emailed to the
// PARENT, never the child — same posture as the consent gate.
function openForgot() {
  document.querySelector('#loginModal form').style.display = 'none';
  document.getElementById('forgotLine').style.display = 'none';
  document.getElementById('loginFootnote').style.display = 'none';
  document.getElementById('forgotBox').style.display = '';
  document.getElementById('forgotMsg').textContent = '';
  document.getElementById('forgotWho').focus();
}
function closeForgot() {
  const box = document.getElementById('forgotBox'); if (!box) return;
  box.style.display = 'none';
  document.querySelector('#loginModal form').style.display = '';
  document.getElementById('forgotLine').style.display = '';
  document.getElementById('loginFootnote').style.display = '';
}
async function submitForgot() {
  const who = document.getElementById('forgotWho').value.trim();
  const msg = document.getElementById('forgotMsg');
  if (!who) { msg.style.color = '#f87171'; msg.textContent = 'Enter your username or email.'; return; }
  document.getElementById('forgotBtn').disabled = true;
  const { data } = await C4K.api('/api/forgot-password', 'POST', { usernameOrEmail: who });
  msg.style.color = 'var(--green, #5ad17e)';
  msg.textContent = (data && data.message) || "If an account matches, we've emailed a reset link. Check your inbox (and spam).";
  document.getElementById('forgotBtn').disabled = false;
}

async function handleLogin(e) {
  e.preventDefault();
  const u = document.getElementById('loginUsername').value.trim();
  const p = document.getElementById('loginPassword').value;
  const btn = document.getElementById('loginSubmitBtn');
  if (btn) { btn.disabled = true; }
  // One login for everyone - the server figures out the role from the account.
  const { ok, data } = await C4K.login(u, p);
  if (btn) { btn.disabled = false; }
  if (!ok) {
    document.getElementById('loginError').textContent = '❌ ' + (data.error || "Can't reach the server - try again in a moment.");
    return;
  }
  // Staff 2FA: the password was right, but we need the emailed code before signing in.
  if (data.twoFactor) {
    const done = await promptTwoFactor(data.challenge, data.emailHint);
    if (!done) return;   // cancelled or gave up; stay on the login form
    closeLogin();
    window.location.href = C4K.homeFor(C4K.user);
    return;
  }
  closeLogin();
  // Send them to the right place based on their actual account type.
  window.location.href = C4K.homeFor(data.user);
}

// Ask for the 6-digit email code (up to a few tries). Returns true when signed in.
async function promptTwoFactor(challenge, emailHint) {
  const err = document.getElementById('loginError');
  err.style.color = 'var(--text-dim)';
  err.textContent = `📧 We sent a 6-digit code to ${emailHint || 'your email'}.`;
  for (let i = 0; i < 5; i++) {
    const code = window.prompt(`Enter the 6-digit code we emailed to ${emailHint || 'your email'}:`);
    if (code === null) { err.style.color = '#f87171'; err.textContent = 'Login cancelled.'; return false; }
    const { ok, data } = await C4K.login2fa(challenge, code.trim());
    if (ok && data.token) return true;
    err.style.color = '#f87171';
    err.textContent = '❌ ' + (data.error || 'That code was wrong.');
    if (data && /expired|log in again/i.test(data.error || '')) return false;
  }
  return false;
}

// ── Parent signup ──
// ── Parental consent (COPPA) ──
function closeConsent() { document.getElementById('consentModal').classList.add('hidden'); location.hash = ''; }

async function openConsent(token) {
  const body = document.getElementById('consentBody');
  document.getElementById('consentModal').classList.remove('hidden');
  const { ok, data } = await C4K.api('/api/consent/' + token);
  if (!ok) { body.innerHTML = `<p style="color:#f87171;">${data.error || 'This consent link is invalid or already used.'}</p>`; return; }
  body.innerHTML = `
    <p style="color:var(--text-dim);font-size:0.92rem;line-height:1.6;">
      <strong>${data.childName}</strong> wants to use KidVibers.
      As a parent/guardian, please review and approve.</p>
    <div style="background:var(--surface-2);border:1px solid var(--border);border-radius:10px;padding:14px;margin:12px 0;font-size:0.85rem;color:var(--text-dim);">
      We collect only: a first name, username, your email, and learning progress.
      No ads, no selling data, no private messaging. You can review or delete this data anytime.</div>
    <label style="display:flex;gap:10px;align-items:flex-start;font-size:0.9rem;font-weight:700;margin-bottom:14px;">
      <input type="checkbox" id="consentAgree" onchange="document.getElementById('consentGo').disabled=!this.checked" style="margin-top:3px;">
      I am ${data.childName}'s parent or legal guardian and I consent to the collection described above.</label>
    <button class="btn btn-primary btn-lg btn-full" id="consentGo" disabled onclick="consentStep1('${token}')">Give consent</button>`;
}

async function consentStep1(token) {
  const { ok, data } = await C4K.api('/api/consent/start', 'POST', { token });
  const body = document.getElementById('consentBody');
  if (!ok) { body.innerHTML = `<p style="color:#f87171;">${data.error || 'Could not start.'}</p>`; return; }
  // The confirm token now goes to the parent's inbox only — it is no longer returned here,
  // because anything returned here is readable by whoever is at the child's device. So this
  // step confirms the email was sent rather than rendering the ID form inline.
  const child = C4K.esc(data.childName || 'your child');
  body.innerHTML = `
    <div style="text-align:center;"><div style="font-size:2.6rem;">📨</div>
      <h3 style="font-weight:900;margin:8px 0;">Check your email</h3>
      <p style="color:var(--text-dim);font-size:0.92rem;line-height:1.6;">
        We've sent a confirmation link to the parent email on file. Open it to finish approving
        <strong>${child}</strong>'s account.</p>
      <p style="color:var(--text-faint);font-size:0.82rem;margin-top:12px;">
        Can't find it? Check the spam folder - it comes from KidVibers.</p>
    </div>`;
}

// Step 2 - verifiable parental consent: confirm the parent's identity (name + card last-4 +
// a sworn attestation). We never charge the card; only the last 4 digits are kept.
function renderConsentIdForm(token, childName) {
  const body = document.getElementById('consentBody');
  body.innerHTML = `
    <div style="text-align:center;margin-bottom:8px;"><div style="font-size:2.2rem;">🛡️</div>
      <h3 style="font-weight:900;margin:6px 0;">Verify you're the parent</h3></div>
    <p style="color:var(--text-dim);font-size:0.88rem;line-height:1.55;margin-bottom:14px;">
      To approve <strong>${childName}</strong>, please confirm your identity. We <strong>never charge your card</strong> -
      we only keep the last 4 digits to verify a grown-up is approving.</p>
    <label style="display:block;font-weight:800;font-size:0.82rem;margin-bottom:4px;">Parent/guardian full legal name</label>
    <input id="cName" class="form-input" placeholder="e.g. Alex Johnson" style="width:100%;box-sizing:border-box;margin-bottom:12px;" oninput="consentValid()">
    <label style="display:block;font-weight:800;font-size:0.82rem;margin-bottom:4px;">Last 4 digits of your payment card</label>
    <input id="cCard" class="form-input" inputmode="numeric" maxlength="4" placeholder="1234" style="width:100%;box-sizing:border-box;margin-bottom:12px;" oninput="this.value=this.value.replace(/[^0-9]/g,'').slice(0,4);consentValid()">
    <label style="display:flex;gap:10px;align-items:flex-start;font-size:0.88rem;font-weight:700;margin-bottom:14px;">
      <input type="checkbox" id="cAttest" onchange="consentValid()" style="margin-top:3px;">
      I am ${childName}'s parent or legal guardian, I am over 18, and I consent to this account.</label>
    <button class="btn btn-primary btn-lg btn-full" id="cGo" disabled onclick="consentConfirm('${token}')">Verify &amp; approve</button>
    <div id="cMsg" style="color:#f87171;font-size:0.82rem;font-weight:700;margin-top:8px;min-height:1em;text-align:center;"></div>`;
}

function consentValid() {
  const name = (document.getElementById('cName').value || '').trim();
  const card = (document.getElementById('cCard').value || '').trim();
  const attest = document.getElementById('cAttest').checked;
  document.getElementById('cGo').disabled = !(name.length >= 2 && /^\d{4}$/.test(card) && attest);
}

async function consentConfirm(token) {
  const body = document.getElementById('consentBody');
  const msg = document.getElementById('cMsg');
  const payload = {
    token,
    parentName: (document.getElementById('cName') || {}).value || '',
    cardLast4: (document.getElementById('cCard') || {}).value || '',
    attest: !!(document.getElementById('cAttest') || {}).checked,
  };
  if (msg) msg.textContent = '';
  const { ok, data } = await C4K.api('/api/consent/confirm', 'POST', payload);
  if (!ok) { if (msg) msg.textContent = data.error || 'Could not confirm.'; return; }
  body.innerHTML = `<div style="text-align:center;"><div style="font-size:2.6rem;">✅</div>
       <h3 style="font-weight:900;margin:8px 0;">Consent confirmed!</h3>
       <p style="color:var(--text-dim);">${data.childName} can now use KidVibers. Thank you! 🎉</p>
       <button class="btn btn-primary" style="margin-top:14px;" onclick="closeConsent()">Done</button></div>`;
}

// ── Pricing popup (the only place pricing appears) ──
function openPricing() {
  const body = document.getElementById('pricingBody');
  if (body) body.innerHTML = C4K.pricingHTML({ buy: true });
  document.getElementById('pricingModal').classList.remove('hidden');
}
function closePricing() { document.getElementById('pricingModal').classList.add('hidden'); }
document.getElementById('pricingModal')?.addEventListener('click', (e) => {
  if (e.target.id === 'pricingModal') closePricing();
});

// ── Placement quiz (after a kid signs up) ──
// Questions are loaded from the server (editable by the super admin) and fall back to this default.
// The first 6 questions map by position to the recommendation logic on the server.
let QUIZ_QUESTIONS = [
  { q: '🎂 How old are you?', opts: ['6 to 8', '9 to 11', '12 to 14', '15 or older'] },
  { q: '💡 Have you coded before?', opts: ['Never tried it', 'A little (Scratch/blocks)', 'Some Python or similar', 'Yes, I build things'] },
  { q: '🚀 What do you most want to make?', opts: ['🎮 Games', '🌐 Websites', '🎨 Art & stories', '🤖 Smart AI stuff'] },
  { q: '⏰ How much will you practice?', opts: ['Here and there', 'About 15 min most days', 'I want to go deep daily'] },
  { q: '🤝 Want an AI buddy to explain things & give hints?', opts: ['Yes please!', 'Maybe later', 'I like figuring it out myself'] },
  { q: '👨‍👩‍👧 Is it just you, or will siblings learn too?', opts: ['Just me', 'Me + my brothers/sisters'] },
];
let quizState = null;
const AGE_QUESTION = /how old|your age/i;

async function startQuiz(data, parentEmail) {
  // Pull the latest (admin-editable) quiz; fall back to the built-in default on any error.
  try {
    const res = await fetch('/api/quiz/config');
    if (res.ok) { const j = await res.json(); if (j.quiz && j.quiz.length) QUIZ_QUESTIONS = j.quiz; }
  } catch (e) {}
  // The saved quiz can still hold the old age question. It isn't asked any more, but the
  // server scores answers by position, so its slot is kept and filled in at the end.
  const asked = QUIZ_QUESTIONS.map((q, n) => n).filter(n => !AGE_QUESTION.test(QUIZ_QUESTIONS[n].q));
  quizState = { data, parentEmail, i: 0, asked, answers: [] };
  document.getElementById('quizModal').classList.remove('hidden');
  renderQuiz();
}

function renderQuiz() {
  const total = quizState.asked.length;
  const i = quizState.i;
  document.getElementById('quizBar').style.width = Math.round((i / total) * 100) + '%';
  const Q = QUIZ_QUESTIONS[quizState.asked[i]];
  const body = document.getElementById('quizBody');
  body.innerHTML =
    `<div style="font-size:0.78rem;font-weight:800;color:var(--text-faint);text-transform:uppercase;letter-spacing:0.05em;margin-bottom:6px;">Question ${i + 1} of ${total}</div>` +
    `<h3 style="font-size:1.15rem;font-weight:900;margin-bottom:16px;">${C4K.esc(Q.q)}</h3>` +
    `<div style="display:flex;flex-direction:column;gap:10px;">` +
    Q.opts.map((o, idx) =>
      `<button class="btn btn-outline" style="justify-content:flex-start;text-align:left;font-weight:800;padding:13px 16px;" onclick="answerQuiz(${idx})">${C4K.esc(o)}</button>`
    ).join('') + `</div>`;
}

async function answerQuiz(idx) {
  quizState.answers[quizState.asked[quizState.i]] = idx;
  quizState.i++;
  if (quizState.i < quizState.asked.length) { renderQuiz(); return; }
  // Fill the age slot from coding experience, so experienced coders still start further in.
  const experienced = (quizState.answers[1] || 0) >= 2;
  const answers = QUIZ_QUESTIONS.map((q, n) => quizState.answers[n] ?? (experienced ? 2 : 1));
  // Finished - score it on the server (also saves the result to the account).
  document.getElementById('quizBar').style.width = '100%';
  document.getElementById('quizBody').innerHTML =
    '<div style="text-align:center;padding:24px 0;"><div style="font-size:2.4rem;">🧮</div>' +
    '<p style="color:var(--text-dim);margin-top:8px;">Finding your perfect path...</p></div>';
  const { ok, data } = await C4K.api('/api/quiz/submit', 'POST', { answers });
  if (!ok) { skipQuiz(); return; }   // never block signup if scoring hiccups
  showQuizResult(data.recommendation);
}

function showQuizResult(rec) {
  const body = document.getElementById('quizBody');
  body.innerHTML =
    `<div style="text-align:center;">` +
      `<div style="font-size:2.8rem;">🎉</div>` +
      `<h3 style="font-size:1.35rem;font-weight:900;margin:6px 0;">${C4K.esc(rec.title)}</h3>` +
      `<p style="color:var(--text-dim);line-height:1.55;margin-bottom:14px;">${C4K.esc(rec.blurb)}</p>` +
      `<div style="background:var(--surface-2);border:1px solid var(--border-bright);border-radius:14px;padding:16px;text-align:left;margin-bottom:8px;">` +
        `<div style="font-size:0.72rem;font-weight:800;color:var(--text-faint);text-transform:uppercase;">Best plan for you</div>` +
        `<div style="font-size:1.3rem;font-weight:900;color:var(--purple);margin:2px 0 6px;">${C4K.esc(rec.planLabel)} Plan</div>` +
        `<p style="font-size:0.86rem;color:var(--text-dim);line-height:1.5;">${C4K.esc(rec.planBlurb)}</p>` +
      `</div>` +
      `<div style="font-size:0.85rem;color:var(--text-dim);margin:10px 0 16px;">🧭 Starting world: <strong>${C4K.esc(rec.startWorld)}</strong>` +
        (rec.bonusWorld ? `<br>🎁 Bonus track: <strong>${C4K.esc(rec.bonusWorld)}</strong>` : '') + `</div>` +
      `<div style="display:flex;flex-direction:column;gap:8px;">` +
        (rec.plan !== 'free'
          ? `<button class="btn btn-primary btn-full" onclick="quizSeePlans()">See the ${C4K.esc(rec.planLabel)} plan</button>`
          : '') +
        `<button class="btn ${rec.plan === 'free' ? 'btn-primary' : 'btn-outline'} btn-full" onclick="finishQuiz()">Start learning free →</button>` +
      `</div>` +
    `</div>`;
}

function quizSeePlans() { finishQuiz(); setTimeout(openPricing, 350); }
function skipQuiz() { showQuizResult({ title: "You're all set!", blurb: 'We saved your spot - jump in whenever you like.', planLabel: 'Free', planBlurb: PLAN_FALLBACK, plan: 'free', startWorld: 'Greenwood Basics', bonusWorld: '' }); }
const PLAN_FALLBACK = 'Start free with starter lessons, badges and the avatar shop. Upgrade any time.';
function finishQuiz() {
  document.getElementById('quizModal').classList.add('hidden');
  // Consent is handled in the background - the kid can start playing right away.
  // (The parent was emailed a manage link.) Send them straight to their dashboard.
  const u = (quizState && quizState.data && quizState.data.user) || C4K.user;
  window.location.href = u ? C4K.homeFor(u) : 'dashboard.html';
}

// ── Parent invite (QR + on-device approval) shown after a kid signs up ──
let pendingConsentToken = null;
function showInvite(data, parentEmail) {
  const url = data.inviteUrl || (location.origin + '/index.html?plink=' + data.inviteToken);
  document.getElementById('inviteQr').src =
    'https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=' + encodeURIComponent(url);
  document.getElementById('inviteEmail').textContent = parentEmail || 'your parent';
  document.getElementById('inviteKid').textContent = data.user.name;
  document.getElementById('inviteEmailBtn').href = url;
  // No on-device approval any more: the consent token is a parent-only secret and is never
  // sent to this page, so there is nothing here a child could approve themselves with. The
  // account is locked until the parent acts on their email (auth.js shows the lock screen).
  pendingConsentToken = null;
  const block = document.getElementById('inviteApproveBlock');
  if (block) block.style.display = 'none';
  document.getElementById('inviteModal').classList.remove('hidden');
}
function approveOnDevice() {
  if (!pendingConsentToken) return;
  document.getElementById('inviteModal').classList.add('hidden');
  openConsent(pendingConsentToken);
}
function finishInvite() { window.location.href = 'dashboard.html'; }

let parentLinkToken = null;
// The signup panel's three tabs. Family and classroom accounts have their own modals already,
// so the tab just opens the right one rather than there being a third copy of each form.
function pickSignup(kind) {
  document.querySelectorAll('#signupTabs .su-tab').forEach(b =>
    b.classList.toggle('on', b.dataset.su === kind));
  if (kind === 'parent') { openParentSignup(); return; }
  if (kind === 'teacher') { openTeacherSignup(); return; }
}

// ── Sample lesson — one short lesson anyone can try without an account ──
// Runs entirely on this page: nothing is sent to the server or saved.
let sampleStep = 0;
const SAMPLE_CODE = 'background:#000;border:1px solid var(--border);border-radius:10px;padding:14px;font-family:monospace;font-size:1rem;margin:12px 0;overflow-wrap:anywhere;';
function openSample() {
  sampleStep = 0;
  document.getElementById('sampleModal').classList.remove('hidden');
  renderSample();
}
function closeSample() { document.getElementById('sampleModal').classList.add('hidden'); }
document.getElementById('sampleModal')?.addEventListener('click', e => {
  if (e.target.id === 'sampleModal') closeSample();
});
function sampleNext() { sampleStep++; renderSample(); }
// Show what the code printed, then let them move on.
function sampleOutput(text) {
  document.getElementById('sampleOut').textContent = text;
  document.getElementById('sampleMsg').textContent = '';
  document.getElementById('sampleNextBtn').style.display = '';
}
function renderSample() {
  const body = document.getElementById('sampleBody');
  document.getElementById('sampleStatus').textContent = sampleStep < 3 ? `Step ${sampleStep + 1} of 3` : 'Lesson complete';
  const output = `<div style="${SAMPLE_CODE}color:#7ee0a0;min-height:1.4em;" aria-live="polite">Output: <span id="sampleOut"></span></div>
    <p id="sampleMsg" role="status" style="color:#fbbf24;font-weight:800;font-size:0.88rem;min-height:1.2em;"></p>
    <button class="btn btn-primary btn-full" id="sampleNextBtn" style="display:none;" onclick="sampleNext()">Next →</button>`;
  if (sampleStep === 0) {
    body.innerHTML = `<h3 style="font-weight:900;">Computers do what you tell them</h3>
      <p style="color:var(--text-dim);">In Python, <strong>print</strong> makes the computer say something. Run this line and see.</p>
      <div style="${SAMPLE_CODE}">print("Hello!")</div>
      <button class="btn btn-outline btn-full" onclick="sampleOutput('Hello!')">▶ Run</button>${output}`;
  } else if (sampleStep === 1) {
    body.innerHTML = `<h3 style="font-weight:900;">Your turn: fill the gap</h3>
      <p style="color:var(--text-dim);">Which word makes the computer say it?</p>
      <div style="${SAMPLE_CODE}"><span id="sampleGap" style="color:#fbbf24;">_____</span>("I can code!")</div>
      <div style="display:flex;gap:8px;">${['say', 'print', 'jump'].map(w =>
        `<button class="btn btn-outline" style="flex:1;" onclick="samplePick('${w}')">${w}</button>`).join('')}</div>${output}`;
  } else if (sampleStep === 2) {
    body.innerHTML = `<h3 style="font-weight:900;">Make it yours</h3>
      <p style="color:var(--text-dim);">Type anything between the quotes, then run it.</p>
      <div style="${SAMPLE_CODE}display:flex;align-items:center;gap:4px;">print("<input id="sampleText" maxlength="40" aria-label="Your message" placeholder="your message"
        style="flex:1;min-width:0;background:transparent;border:0;border-bottom:2px solid #fbbf24;color:#fff;font:inherit;" onkeydown="if(event.key==='Enter')sampleRunText()" />")</div>
      <button class="btn btn-outline btn-full" onclick="sampleRunText()">▶ Run</button>${output}`;
    document.getElementById('sampleText').focus();
  } else {
    body.innerHTML = `<div style="text-align:center;"><div style="font-size:2.8rem;">🎉</div>
      <h3 style="font-weight:900;margin:6px 0;">You just wrote real Python!</h3>
      <p style="color:var(--text-dim);margin-bottom:16px;">That's the end of the sample. Make a free account to keep going.</p>
      <button class="btn btn-primary btn-lg btn-full" onclick="closeSample();openLogin('signup')">Start for Free 🚀</button>
      <p class="signup-fine" style="margin-top:14px;">Parent or teacher? <a href="#" onclick="closeSample();openDemoPicker();return false;">See your dashboard</a></p></div>`;
  }
}
function samplePick(word) {
  document.getElementById('sampleGap').textContent = word;
  if (word === 'print') { sampleOutput('I can code!'); return; }
  document.getElementById('sampleOut').textContent = '';
  document.getElementById('sampleNextBtn').style.display = 'none';
  document.getElementById('sampleMsg').textContent = `Python doesn't know "${word}" yet. Try another one!`;
}
function sampleRunText() {
  const text = document.getElementById('sampleText').value;
  if (text.trim()) { sampleOutput(text); return; }
  document.getElementById('sampleMsg').textContent = 'Type a message first!';
}

// ── "Demo" — look around as any non-admin role ──
// Replaces the old one-click kid-only demo. The server decides which roles are allowed
// (DEMO_ROLES), so these buttons only choose what to offer, never what's permitted.
function openDemoPicker() {
  document.getElementById('demoModal').classList.remove('hidden');
  document.getElementById('demoMsg').textContent = '';
}
function closeDemoPicker() { document.getElementById('demoModal')?.classList.add('hidden'); }
document.getElementById('demoModal')?.addEventListener('click', e => {
  if (e.target.id === 'demoModal') closeDemoPicker();
});
async function startRoleDemo(role, btn) {
  const msg = document.getElementById('demoMsg');
  const orig = btn ? btn.innerHTML : '';
  if (btn) { btn.innerHTML = 'Loading…'; btn.disabled = true; }
  msg.style.color = 'var(--text-dim)'; msg.textContent = '';
  const { ok, data } = await C4K.api('/api/demo/role', 'POST', { role });
  if (!ok || !data.token) {
    if (btn) { btn.innerHTML = orig; btn.disabled = false; }
    msg.style.color = '#f87171';
    msg.textContent = (data && data.error) || 'Could not start the demo right now.';
    return;
  }
  C4K.setToken(data.token);
  C4K.user = null;                      // force a fresh /api/me as the demo role
  // The kid demo keeps the guided tour the old button had; the grown-up dashboards are
  // self-explanatory enough that a tour would just be in the way.
  if (role === 'kid' && typeof startTour === 'function') { closeDemoPicker(); startTour(); return; }
  location.href = data.redirectUrl || 'dashboard.html';
}

// ── Join a class with a code (no account yet) ──
// Sends a request for the teacher to approve. Nothing here creates a login — the child never
// picks a password, so a pending request can't be used to get in.
function openClassJoin() {
  document.getElementById('classJoinModal').classList.remove('hidden');
  document.getElementById('cjMsg').textContent = '';
  ['cjCode', 'cjName', 'cjUser'].forEach(id => { const e = document.getElementById(id); if (e) e.value = ''; });
  document.getElementById('cjCode').focus();
}
function closeClassJoin() { document.getElementById('classJoinModal')?.classList.add('hidden'); }
document.getElementById('classJoinModal')?.addEventListener('click', e => {
  if (e.target.id === 'classJoinModal') closeClassJoin();
});
async function submitClassJoin() {
  const msg = document.getElementById('cjMsg'), go = document.getElementById('cjGo');
  const classCode = document.getElementById('cjCode').value.trim().toUpperCase();
  const name = document.getElementById('cjName').value.trim();
  const username = document.getElementById('cjUser').value.trim();
  msg.style.color = '#f87171';
  if (!classCode) { msg.textContent = 'Enter the code your teacher gave you.'; return; }
  if (!name) { msg.textContent = 'Enter your first name.'; return; }
  if (username.length < 3) { msg.textContent = 'Pick a username with at least 3 characters.'; return; }
  go.disabled = true;
  const { ok, data } = await C4K.api('/api/class/request', 'POST', { classCode, name, username });
  go.disabled = false;
  if (!ok) { msg.textContent = data.error || 'Could not send that.'; return; }
  document.getElementById('cjForm').innerHTML =
    '<div style="text-align:center;padding:10px 0;">' +
      '<div style="font-size:2.4rem;">🎉</div>' +
      '<p style="font-weight:900;font-size:1.05rem;margin:8px 0 6px;">Sent to ' + C4K.esc(data.teacherName || 'your teacher') + '!</p>' +
      '<p style="color:var(--text-dim);font-size:0.9rem;">They\'ll approve you and give you your password. ' +
        'Come back and log in with <strong>' + C4K.esc(username) + '</strong> once they have.</p>' +
      '<button class="btn btn-primary btn-lg" style="width:100%;margin-top:14px;" onclick="closeClassJoin()">Got it</button>' +
    '</div>';
}

async function openParentSignup(linkToken) {
  parentLinkToken = (typeof linkToken === 'string') ? linkToken : null;
  document.getElementById('parentModal').classList.remove('hidden');
  document.getElementById('parentError').textContent = '';
  const note = document.getElementById('parentLinkNote');
  if (note) {
    if (parentLinkToken) {
      note.classList.remove('hidden');
      note.textContent = 'Connecting to your child…';
      const r = await C4K.api('/api/invite/' + parentLinkToken);
      note.innerHTML = r.ok ? `🔗 You'll be connected to <strong>${r.data.childName}</strong>'s account.` : '';
    } else { note.classList.add('hidden'); note.textContent = ''; }
  }
  document.getElementById('pName').focus();
}
function closeParentSignup() { document.getElementById('parentModal').classList.add('hidden'); }
async function handleParentSignup(e) {
  e.preventDefault();
  const payload = {
    name: document.getElementById('pName').value.trim(),
    email: document.getElementById('pEmail').value.trim(),
    username: document.getElementById('pUsername').value.trim(),
    password: document.getElementById('pPassword').value,
    linkToken: parentLinkToken || undefined
  };
  const { ok, data } = await C4K.parentSignup(payload);
  if (ok) {
    if (data.pendingApproval) alert('One more step: to approve your child, open the approval email sent to the parent address they signed up with.');
    closeParentSignup(); window.location.href = 'parent.html';
  }
  else document.getElementById('parentError').textContent = '❌ ' + (data.error || 'Could not create account.');
}
document.getElementById('parentModal')?.addEventListener('click', (e) => {
  if (e.target.id === 'parentModal') closeParentSignup();
});

// ── Teacher (classroom) signup ──
function openTeacherSignup() {
  document.getElementById('teacherModal').classList.remove('hidden');
  document.getElementById('teacherError').textContent = '';
  document.getElementById('tName').focus();
}
function closeTeacherSignup() { document.getElementById('teacherModal').classList.add('hidden'); }
async function handleTeacherSignup(e) {
  e.preventDefault();
  const payload = {
    name: document.getElementById('tName').value.trim(),
    school: document.getElementById('tSchool').value.trim(),
    email: document.getElementById('tEmail').value.trim(),
    username: document.getElementById('tUsername').value.trim(),
    password: document.getElementById('tPassword').value
  };
  const { ok, data } = await C4K.teacherSignup(payload);
  if (ok) { closeTeacherSignup(); window.location.href = 'parent.html'; }
  else document.getElementById('teacherError').textContent = '❌ ' + (data.error || 'Could not create classroom.');
}
document.getElementById('teacherModal')?.addEventListener('click', (e) => {
  if (e.target.id === 'teacherModal') closeTeacherSignup();
});

// ── School signup (pay before you can add students) ──
const SCHOOL_PLAN_INFO = {
  school:   { label: 'School Plan',   price: '$136/mo', cap: 'up to 550 students' },
  district: { label: 'District Plan', price: '$150/mo', cap: 'unlimited students' },
};
function setSchoolPlan(plan) {
  if (!SCHOOL_PLAN_INFO[plan]) plan = 'school';
  document.getElementById('scPlan').value = plan;
  document.querySelectorAll('#schoolModal .plan-pick').forEach(b => {
    const on = b.dataset.plan === plan;
    b.classList.toggle('active', on);
    b.style.borderColor = on ? 'var(--purple, #177cba)' : 'var(--border)';
    b.style.boxShadow = on ? '0 0 0 2px var(--purple, #177cba) inset' : 'none';
  });
  const info = SCHOOL_PLAN_INFO[plan];
  const note = document.getElementById('schoolPlanNote');
  if (note) note.innerHTML = `✅ Free — <strong>${info.label}</strong> with unlimited students. Create the account and you can add students straight away.`;
}
function openSchoolSignup(plan) {
  document.getElementById('schoolModal').classList.remove('hidden');
  document.getElementById('schoolError').textContent = '';
  setSchoolPlan(plan || 'school');
  document.getElementById('scSchool').focus();
}
function closeSchoolSignup() { document.getElementById('schoolModal').classList.add('hidden'); }
async function handleSchoolSignup(e) {
  e.preventDefault();
  const plan = document.getElementById('scPlan').value || 'school';
  const payload = {
    name: document.getElementById('scName').value.trim(),
    school: document.getElementById('scSchool').value.trim(),
    email: document.getElementById('scEmail').value.trim(),
    username: document.getElementById('scUsername').value.trim(),
    password: document.getElementById('scPassword').value
  };
  // School accounts used to be created and then sent straight to checkout, because adding
  // students was gated on payment. Nothing is paid for now, so it goes to the dashboard and
  // they can add students immediately.
  const { ok, data } = await C4K.teacherSignup(payload);
  if (ok) { closeSchoolSignup(); window.location.href = 'parent.html'; }
  else document.getElementById('schoolError').textContent = '❌ ' + (data.error || 'Could not create school account.');
}
document.getElementById('schoolModal')?.addEventListener('click', (e) => {
  if (e.target.id === 'schoolModal') closeSchoolSignup();
});
async function doLogout() { await C4K.logout(); refreshAuthUI(); }
document.getElementById('loginModal')?.addEventListener('click', (e) => {
  if (e.target.id === 'loginModal') closeLogin();
});

// ── Auth-aware UI (nav chip + AI gating) ──
function refreshAuthUI() {
  const cta = document.getElementById('navCta');
  const u = C4K.user;
  if (cta) {
    if (u) {
      const plan = u.effectivePlan;
      const trial = u.plan === 'trial' && u.trialDaysLeft != null ? ` · ${u.trialDaysLeft}d left` : '';
      const home = u.role === 'parent' ? 'parent.html' : (u.role === 'kid' ? 'dashboard.html' : 'admin.html');
      cta.classList.add('nav-account');
      // Kids can't log out - only parents/admins get a Log Out button.
      const logoutBtn = u.role === 'kid' ? '' : `<a href="#" class="btn btn-ghost" onclick="doLogout();return false;">Log Out</a>`;
      cta.innerHTML =
        `<a href="${home}" class="nav-chip" title="My dashboard" style="text-decoration:none;color:inherit;"><span class="av">${(u.name||'?')[0].toUpperCase()}</span>${u.name}` +
        `<span class="plan-tag ${plan}">${plan}${trial}</span></a>` + logoutBtn;
    } else if (cta.classList.contains('nav-account')) {   // just logged out
      cta.classList.remove('nav-account');
      cta.innerHTML =
        `<a href="#" class="btn btn-ghost" onclick="openLogin('login');return false;">Log In</a>`;
    }
  }
  // AI gating
  const ai = C4K.hasAI();
  const lock = document.getElementById('aiLock');
  if (lock) lock.classList.toggle('hidden', ai);
  const botGrid = document.querySelector('.bot-grid');
  if (botGrid) botGrid.classList.toggle('locked', !ai);
  const lockMsg = document.getElementById('aiLockMsg');
  // Every account has AI now, so the only way to see this is signed out. It used to pitch an
  // upgrade, which would be a lie to someone who already has everything.
  if (lockMsg && !ai) {
    lockMsg.innerHTML = u
      ? `Hi ${u.name}! Byte is free on your account — reload the page if the chat doesn't unlock.`
      : `Byte and the AI chatbots are free for everyone — you just need an account first.`;
  }
}

// Animate XP bar on scroll
const observer = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.style.width = entry.target.dataset.width;
    }
  });
}, { threshold: 0.3 });

document.querySelectorAll('.xp-fill').forEach(bar => {
  const w = bar.style.width;
  bar.dataset.width = w;
  bar.style.width = '0%';
  observer.observe(bar);
});

// Scroll-in animations
const fadeObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
      fadeObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.1 });

document.querySelectorAll('.feature-card, .step, .project-card, .testimonial-card, .pricing-card').forEach(el => {
  el.style.opacity = '0';
  el.style.transform = 'translateY(24px)';
  el.style.transition = 'opacity 0.5s ease, transform 0.5s ease';
  fadeObserver.observe(el);
});

document.addEventListener('animationend', () => {}, { once: true });

// Apply visible class
const style = document.createElement('style');
style.textContent = '.visible { opacity: 1 !important; transform: translateY(0) !important; }';
document.head.appendChild(style);

// Typewriter for output text
const outputText = document.getElementById('outputText');
if (outputText) {
  const texts = ['Hello, World! 🎉', 'I am a coder! 🚀', 'Python is fun! 🐍', 'Keep building! ⚡'];
  let i = 0;
  setInterval(() => {
    outputText.style.opacity = '0';
    setTimeout(() => {
      i = (i + 1) % texts.length;
      outputText.textContent = texts[i];
      outputText.style.opacity = '1';
      outputText.style.transition = 'opacity 0.4s';
    }, 300);
  }, 2500);
}

function addMsg(container, text, who) {
  const wrap = document.createElement('div');
  wrap.className = 'msg ' + (who === 'user' ? 'msg-user' : 'msg-ai');
  if (who === 'user') {
    wrap.textContent = text;
  } else {
    wrap.innerHTML = '<span class="msg-avatar">' + (container.dataset.emoji || '🤖') + '</span><div class="msg-bubble">' + text + '</div>';
  }
  container.appendChild(wrap);
  container.scrollTop = container.scrollHeight;
}

// Byte talks to the server, which enforces AI gating (Pro only)
async function sendToByte() {
  const input = document.getElementById('byteInput');
  const box = document.getElementById('byteMessages');
  const text = input.value.trim();
  if (!text) return;
  addMsg(box, text, 'user');
  input.value = '';
  const { ok, data } = await C4K.api('/api/ai', 'POST', { message: text });
  if (ok) {
    addMsg(box, data.reply, 'ai');
  } else if (data.locked) {
    addMsg(box, (data.error || 'AI is locked.') + ' <a href="#pricing" style="color:#5fb4e6;">See plans →</a>', 'ai');
  } else {
    addMsg(box, "Hmm, I couldn't reach my brain. Try again! 🤖", 'ai');
  }
}

// ── PRE-MADE CHATBOTS ──
const BOTS = {
  joke: {
    name: 'Giggle Bot', emoji: '😂',
    intro: "Hi! I tell jokes! 😄 Type 'joke' for a fresh one!",
    reply: (q) => {
      const jokes = [
        "Why do programmers prefer dark mode? Because light attracts bugs! 🐛",
        "Why was the JavaScript developer sad? Because they didn't know how to null their feelings! 😢",
        "How many programmers does it take to change a light bulb? None - that's a hardware problem! 💡",
        "Why did the coder go broke? Because they used up all their cache! 💰",
        "What's a computer's favorite snack? Microchips! 🍟"
      ];
      return jokes[Math.floor(Math.random() * jokes.length)];
    }
  },
  math: {
    name: 'Math Buddy', emoji: '🔢',
    intro: "Hi! Give me a math problem like '12 + 8' or '6 * 7' and I'll solve it! ✏️",
    reply: (q) => {
      const m = q.match(/(-?\d+\.?\d*)\s*([\+\-\*\/x×])\s*(-?\d+\.?\d*)/);
      if (!m) return "Try typing something like <code>12 + 8</code> or <code>9 * 4</code>! 🔢";
      const a = parseFloat(m[1]), b = parseFloat(m[3]); let op = m[2], r;
      if (op === '+') r = a + b;
      else if (op === '-') r = a - b;
      else if (op === '/') r = b === 0 ? 'undefined (can\'t divide by zero!)' : (a / b);
      else r = a * b;
      return "That equals <strong>" + r + "</strong>! 🎉 Want another one?";
    }
  },
  story: {
    name: 'Story Spark', emoji: '📖',
    intro: "Hi! Tell me a hero's name and a place, like 'Luna in space' and I'll write a story! ✨",
    reply: (q) => {
      const words = q.replace(/\bin\b/gi, '|').split('|');
      // Escape before interpolating — this is raw kid-typed text going straight into innerHTML,
      // so without escaping a name like "<img src=x onerror=alert(1)>" would execute as script.
      const hero = C4K.esc((words[0] || 'a brave coder').trim() || 'a brave coder').slice(0, 60);
      const place = C4K.esc((words[1] || 'a magic forest').trim() || 'a magic forest').slice(0, 60);
      return "Once upon a time, <strong>" + hero + "</strong> arrived in <strong>" + place + "</strong>. 🌟 Suddenly a glowing puzzle appeared! Using clever code and a brave heart, " + hero + " solved it and unlocked a secret treasure. The end! 📖 Want another story?";
    }
  },
  quiz: {
    name: 'Quiz Master', emoji: '🧠',
    intro: "Welcome to the coding quiz! 🧠 Type 'start' to begin!",
    reply: function(q) {
      const qs = [
        { q: "What symbol ends a Python if-statement line? (type the symbol)", a: [":"] },
        { q: "What keyword repeats code? (loop word)", a: ["for", "while", "loop"] },
        { q: "What stores a value? (one word)", a: ["variable", "var"] }
      ];
      if (/start|next|yes/.test(q) || this._i === undefined) {
        this._i = (this._i === undefined) ? 0 : (this._i + 1) % qs.length;
        this._cur = qs[this._i];
        return "Question: " + this._cur.q;
      }
      if (this._cur && this._cur.a.some(a => q.includes(a))) {
        return "✅ Correct! Awesome! Type 'next' for another question! 🎉";
      }
      return "❌ Not quite! The answer was <strong>" + (this._cur ? this._cur.a[0] : '?') + "</strong>. Type 'next' to keep going! 💪";
    }
  }
};

let activeBot = null;
function openBot(key) {
  if (!C4K.hasAI()) {
    if (C4K.isLoggedIn()) {
      alert("🔒 AI chatbots are a Pro feature. Your current plan doesn't include AI - upgrade to Pro to play!");
    } else {
      openLogin();
    }
    return;
  }
  activeBot = BOTS[key];
  if (!activeBot) return;
  document.getElementById('botModalEmoji').textContent = activeBot.emoji;
  document.getElementById('botModalName').textContent = activeBot.name;
  const box = document.getElementById('botModalMessages');
  box.dataset.emoji = activeBot.emoji;
  box.innerHTML = '';
  addMsg(box, activeBot.intro, 'ai');
  document.getElementById('botModal').classList.remove('hidden');
  document.getElementById('botModalInput').focus();
}
function closeBot() {
  document.getElementById('botModal').classList.add('hidden');
  activeBot = null;
}
function sendToBot() {
  if (!activeBot) return;
  const input = document.getElementById('botModalInput');
  const box = document.getElementById('botModalMessages');
  const text = input.value.trim();
  if (!text) return;
  addMsg(box, text, 'user');
  input.value = '';
  setTimeout(() => addMsg(box, activeBot.reply(text), 'ai'), 400);
}
document.getElementById('botModal')?.addEventListener('click', (e) => {
  if (e.target.id === 'botModal') closeBot();
});

// Nav highlight on scroll
const sections = document.querySelectorAll('section[id]');
const navLinks = document.querySelectorAll('.nav-links a');
window.addEventListener('scroll', () => {
  let current = '';
  sections.forEach(section => {
    if (window.scrollY >= section.offsetTop - 120) current = section.id;
  });
  navLinks.forEach(link => {
    link.style.color = link.getAttribute('href') === `#${current}` ? 'var(--purple)' : '';
  });
}, { passive: true });

// ── Boot ──
(async () => {
  const params = new URLSearchParams(location.search);
  const plink = params.get('plink');
  const consent = params.get('consent');
  const cc = params.get('consentconfirm');
  // Capture a friend's referral code so it's applied when this visitor signs up.
  const ref = params.get('ref');
  if (ref) { try { localStorage.setItem('c4k_ref', ref.trim().toUpperCase()); } catch (e) {} }
  await C4K.loadMe();

  // Parental consent links (COPPA) - open the consent flow regardless of who's logged in.
  if (consent) { refreshAuthUI(); openConsent(consent); return; }
  if (cc) { refreshAuthUI(); document.getElementById('consentModal').classList.remove('hidden'); renderConsentIdForm(cc, 'your child'); return; }

  // Parent invite link → open the parent signup connected to that child
  if (plink && !C4K.isLoggedIn()) {
    refreshAuthUI();
    openParentSignup(plink);
    return;
  }

  // ?login=1 (e.g. from the "Log in to use Lessons" gate) → open the login modal
  if (params.get('login') && !C4K.isLoggedIn()) {
    refreshAuthUI();
    openLogin('login');
    return;
  }
  // Sections that used to be on the home page now have pages of their own; keep old links working.
  const moved = { '#features': 'for-everyone.html#features', '#how': 'for-everyone.html#how', '#build': 'for-everyone.html#build', '#schools': 'for-schools.html', '#whatsnew': 'whats-new.html' }[location.hash];
  if (moved) { location.replace(moved); return; }

  // The parents and schools pages link here for the forms, which live on this page.
  if (!C4K.isLoggedIn()) {
    const kind = params.get('signup');
    const form = { parent: () => openParentSignup(), teacher: openTeacherSignup, school: () => openSchoolSignup('school'), district: () => openSchoolSignup('district') }[kind];
    if (form) { refreshAuthUI(); form(); return; }
    if (params.get('demo')) { refreshAuthUI(); openDemoPicker(); return; }
  }
  // #signup or ?signup=1 (links from other pages) → open the modal on the Sign Up tab
  if ((location.hash === '#signup' || params.get('signup')) && !C4K.isLoggedIn()) {
    refreshAuthUI();
    openLogin('signup');
    return;
  }

  // Already logged in? Send them straight to their own space - but NOT if they
  // followed a deep link (e.g. #pricing for an upgrade) which they need to see.
  if (C4K.isLoggedIn() && !location.hash) {
    if (C4K.user.role !== 'admin' && C4K.user.role !== 'super_admin') {
      location.href = C4K.homeFor(C4K.user); return;
    }
    location.href = 'admin.html'; return;
  }
  refreshAuthUI();
  // The #pricing link (e.g. from a parent's upgrade message) opens the pricing popup.
  if (location.hash === '#pricing') openPricing();
})();

// Reflect the super admin's login/sign-up switches on the home page.
window.__siteConfig = { signupsEnabled: true, loginsEnabled: true };
(async function siteConfigInit() {
  try { const { data } = await C4K.api('/api/site-config'); if (data) window.__siteConfig = data; } catch {}
  if (window.__siteConfig.signupsEnabled === false) {
    const form = document.getElementById('signupForm');
    if (form && !document.getElementById('signupPausedNote')) {
      const btn = form.querySelector('button[type=submit]');
      if (btn) { btn.disabled = true; btn.textContent = 'Sign-ups paused ⏸️'; }
      const n = document.createElement('p');
      n.id = 'signupPausedNote'; n.className = 'signup-fine';
      n.style.cssText = 'color:#fbbf24;font-weight:800;';
      n.textContent = '⏸️ New sign-ups are temporarily paused - please check back soon!';
      form.parentNode.insertBefore(n, form);
    }
  }
})();

// Share KidVibers - native share sheet on phones, copy-link fallback on desktop.
async function shareSite() {
  const url = 'https://kidvibers.com';
  const shareData = { title: 'KidVibers', text: 'Learn to code like a game - made by a kid, for kids! 🚀', url };
  if (navigator.share) {
    try { await navigator.share(shareData); return; } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(url); alert('🔗 Link copied! Share kidvibers.com with your friends.'); }
  catch { window.prompt('Copy this link to share KidVibers:', url); }
}
