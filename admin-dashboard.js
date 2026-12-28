// Charts and stats for the admin home page. No chart library: the page shows account data,
// so it loads nothing from third parties.
(function () {
  const esc = (s) => C4K.esc(s);
  const num = (n) => Number(n || 0).toLocaleString();
  const shortDate = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

  function tile(label, value, href) {
    const inner = `<div class="viz-value">${num(value)}</div><div class="viz-label">${label}</div>`;
    return href ? `<a class="viz-tile" href="${href}">${inner}</a>` : `<div class="viz-tile">${inner}</div>`;
  }

  // Columns over time. One or two series; two are stacked and get a legend.
  function columns(title, dates, series, showTotal = true) {
    const totals = dates.map((_, i) => series.reduce((a, s) => a + s.values[i], 0));
    const max = Math.max(1, ...totals);
    const legend = series.length > 1
      ? `<div class="viz-legend">${series.map((s, i) => `<span><i class="s${i + 1}"></i>${s.name}</span>`).join('')}</div>` : '';
    const bars = dates.map((d, i) => {
      const tip = `${shortDate(d)}: ` + series.map((s) => `${num(s.values[i])} ${s.name.toLowerCase()}`).join(', ');
      const parts = series.map((s, k) => s.values[i] ? `<b class="s${k + 1}" style="height:${s.values[i] / max * 100}%"></b>` : '').join('');
      return `<div class="viz-col" tabindex="0" data-tip="${esc(tip)}" aria-label="${esc(tip)}">${parts}</div>`;
    }).join('');
    const table = `<details><summary>Show as table</summary><div class="viz-table"><table><tr><th>Day</th>${series.map((s) => `<th>${s.name}</th>`).join('')}</tr>${
      dates.map((d, i) => `<tr><td>${shortDate(d)}</td>${series.map((s) => `<td>${num(s.values[i])}</td>`).join('')}</tr>`).join('')}</table></div></details>`;
    const sum = totals.reduce((a, b) => a + b, 0);
    return `<section class="viz-card"><h3>${title}</h3>${legend}
      <div class="viz-max">${sum ? (showTotal ? 'total ' + num(sum) + ' · ' : '') + 'peak ' + num(max) : 'nothing in this period'}</div>
      <div class="viz-cols">${bars}</div>
      <div class="viz-axis"><span>${shortDate(dates[0])}</span><span>${shortDate(dates[dates.length - 1])}</span></div>${table}</section>`;
  }

  // Ranked horizontal bars, each labelled with its own value.
  function bars(title, rows) {
    const max = Math.max(1, ...rows.map((r) => r.value));
    const body = rows.length ? rows.map((r) => `<div class="viz-row"><span class="viz-name">${esc(r.label)}</span>
      <span class="viz-track"><b style="width:${r.value / max * 100}%"></b></span><span class="viz-num">${num(r.value)}</span></div>`).join('')
      : '<p class="viz-empty">No data yet.</p>';
    return `<section class="viz-card"><h3>${title}</h3>${body}</section>`;
  }

  let days = 30, showCharts = false;

  window.loadDashboardCharts = async function (pick) {
    if (pick) days = pick;
    const host = document.getElementById('dashCharts');
    const { ok, status, data } = await C4K.api('/api/admin/dashboard?days=' + days);
    if (!ok) {
      host.innerHTML = `<p class="viz-empty">The numbers didn't load (${esc((data && data.error) || 'server returned ' + (status || 'nothing'))}).
        <button class="mini-btn" onclick="loadDashboardCharts()">Retry</button></p>`;
      return;
    }
    const t = data.totals, a = data.attention;
    const sup = C4K.user && C4K.user.role === 'super_admin';
    const link = (page) => (sup ? page : '');
    host.innerHTML = `
      <h3 class="viz-head">Needs attention</h3>
      <div class="viz-tiles">
        ${tile('Open safety alerts', a.safety, link('admin-safety.html'))}
        ${tile('Kids waiting on consent', a.consent, link('admin-safety.html'))}
        ${tile('Account requests', a.accountRequests, link('admin-create.html'))}
        ${tile('Errors in 24 hours', a.errors, link('admin-security.html'))}
      </div>
      <div id="admGo" class="adm-go"></div>
      <details class="adm-more" ${showCharts ? 'open' : ''}><summary>📊 Show all the numbers and charts</summary>
      <h3 class="viz-head">Totals</h3>
      <div class="viz-tiles">
        ${tile('Kids', t.kids)}${tile('Parents and teachers', t.grownups)}${tile('Active kids, 7 days', t.active7)}
        ${tile('Online now', t.online)}${tile('Lessons finished', t.lessonsDone)}${tile('Certificates', t.certificates)}
        ${tile('Paying accounts', t.paying)}
      </div>
      <div class="viz-period"><h3 class="viz-head">Last ${days} days</h3>
        <div role="group" aria-label="Chart period">${[7, 30, 90].map((n) => `<button class="mini-btn" aria-pressed="${n === days}" onclick="loadDashboardCharts(${n})">${n} days</button>`).join('')}</div>
      </div>
      <div class="viz-grid">
        ${columns('New accounts', data.dates, [{ name: 'Kids', values: data.newKids }, { name: 'Grown-ups', values: data.newGrownups }])}
        ${columns('Lessons finished', data.dates, [{ name: 'Lessons', values: data.lessons }])}
        ${columns('Kids who finished a lesson', data.dates, [{ name: 'Kids', values: data.activeKids }], false)}
        ${columns('Screen time (minutes)', data.dates, [{ name: 'Minutes', values: data.screenMinutes }])}
        ${columns('Game rewards earned', data.dates, [{ name: 'Games', values: data.games }])}
      </div>
      <h3 class="viz-head">All time</h3>
      <div class="viz-grid">
        ${bars('Accounts by type', data.roles)}
        ${bars('Parental consent', data.consent)}
        ${bars('Most-played worlds (lessons finished)', data.worlds)}
        ${bars('Most-played games', data.gamesByName)}
      </div>
      </details>
      <div class="viz-tip" role="tooltip" hidden></div>`;

    admRenderNav(sup);
    host.querySelector('.adm-more').addEventListener('toggle', (e) => { showCharts = e.target.open; });

    const tip = host.querySelector('.viz-tip');
    const show = (el) => {
      tip.textContent = el.dataset.tip; tip.hidden = false;
      const r = el.getBoundingClientRect();
      tip.style.left = Math.max(8, Math.min(window.innerWidth - tip.offsetWidth - 8, r.left + r.width / 2 - tip.offsetWidth / 2)) + 'px';
      tip.style.top = Math.max(8, r.top - tip.offsetHeight - 6) + 'px';
    };
    host.querySelectorAll('.viz-col').forEach((el) => {
      el.addEventListener('mouseenter', () => show(el)); el.addEventListener('focus', () => show(el));
      el.addEventListener('mouseleave', () => { tip.hidden = true; }); el.addEventListener('blur', () => { tip.hidden = true; });
    });
  };
})();
