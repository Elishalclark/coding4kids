// The app's plan screen: Apple in-app purchase, for signed-in parents, teachers and
// learners who run their own account.
(async function () {
  const $ = (id) => document.getElementById(id);
  const say = (text) => { $('msg').textContent = text; };
  const show = (html) => { $('plans').innerHTML = html; };
  const cap = window.Capacitor;
  const IAP = cap && cap.isNativePlatform && cap.isNativePlatform() && cap.Plugins && cap.Plugins.IAP;

  const start = await C4K.api('/api/iap/start', 'POST', {});
  if (start.status === 401) return show('<p>Please <a href="index.html?login=1">log in</a> first.</p>');
  if (!start.ok) return show('<p>Couldn\'t load plans. Check your connection and try again.</p>');
  if (!start.data.enabled) return show('<p>Everything on KidVibers is free right now. There\'s nothing to buy.</p>');
  if (start.data.grownUpNeeded) return show('<p>Ask your parent or teacher — plans can only be bought from their account.</p>');
  if (!IAP) return show('<p>Plans are bought inside the KidVibers app. Please update the app if you\'re already in it.</p>');

  // Send a signed transaction to the server; finish it only once the server has it.
  async function deliver(t) {
    const r = await C4K.api('/api/iap/verify', 'POST', { jws: t.jws });
    if (r.ok) await IAP.finish({ transactionId: t.transactionId });
    return r;
  }
  async function restore(sync) {
    const found = (await IAP.restore({ sync })).transactions || [];
    let ok = 0, error = '';
    for (const t of found) { const r = await deliver(t); if (r.ok) ok++; else error = r.data.error || ''; }
    return { ok, error };
  }

  // A buy button on a kids' app needs a grown-up check in front of it.
  function grownUp() {
    const a = 12 + Math.floor(Math.random() * 8), b = 6 + Math.floor(Math.random() * 4);
    return window.prompt(`Grown-ups only: what is ${a} × ${b}?`) === String(a * b);
  }

  let products;
  try { products = (await IAP.getProducts({ ids: start.data.products })).products; }
  catch (e) { return show('<p>Couldn\'t load plans from the App Store. Try again in a moment.</p>'); }
  if (!products.length) return show('<p>No plans are available from the App Store yet.</p>');

  const active = start.data.active;
  const freeUntil = start.data.freeUntil ? `<p class="fine">Everything is free for everyone until ${C4K.esc(start.data.freeUntil)}.</p>` : '';
  show(freeUntil + (active ? `<p class="fine">Your plan renews or ends on ${C4K.esc(active.renews)}.</p>` : '') + products.map((p) => {
    const per = `${C4K.esc(p.price)} per ${p.id.endsWith('.yearly') ? 'year' : 'month'}`;
    const days = Number(p.trialDays) || 0, free = days === 7 ? '1 week' : `${days} days`;
    const terms = days ? `<p class="fine">Free for ${free}, then ${per} until you cancel. Cancel at least 24 hours before the free time ends and you won't be charged.</p>` : '';
    return `<section class="plan"><h2>${C4K.esc(p.title)}</h2><p>${C4K.esc(p.description)}</p>${terms}
      <button class="btn btn-primary btn-full" data-id="${C4K.esc(p.id)}" ${active && active.product === p.id ? 'disabled' : ''}>
      ${active && active.product === p.id ? 'Your current plan' : (days ? `Try it free, then ${per}` : per)}</button></section>`;
  }).join(''));
  $('extras').hidden = false;

  $('plans').addEventListener('click', async (e) => {
    const button = e.target.closest('button[data-id]');
    if (!button || button.disabled || !grownUp()) return;
    button.disabled = true; say('Opening the App Store…');
    try {
      const bought = await IAP.purchase({ id: button.dataset.id, appAccountToken: start.data.token });
      if (bought.status === 'pending') say('Waiting for approval. Your plan starts once it\'s approved.');
      else if (bought.status !== 'purchased') say('');
      else {
        const r = await deliver(bought);
        if (r.ok) { say('You\'re all set!'); setTimeout(() => location.reload(), 1200); }
        else say(r.data.error || 'Paid, but we couldn\'t confirm it yet. Tap Restore purchases.');
      }
    } catch (err) { say(err.message || 'The purchase didn\'t go through.'); }
    button.disabled = false;
  });
  $('restore').onclick = async () => {
    say('Checking with Apple…');
    const r = await restore(true);
    say(r.ok ? 'Restored.' : (r.error || 'No purchases found to restore.'));
    if (r.ok) setTimeout(() => location.reload(), 1200);
  };
  $('manage').onclick = () => IAP.manage().catch((err) => say(err.message));

  restore(false).catch(() => {});   // pick up renewals and anything interrupted last time
})();
