/* 04 Pair leaderboard, 04b/04c Pair detail sheet, 19b Leaderboard empty. Pairs only: no single-player ranking. */
(function () {
'use strict';
const U = UI;
const { esc, ic } = U;

const PERIODS = [['season', 'This season'], ['month', 'This month'], ['week', 'This week'], ['all', 'All time']];
const SORTS = [['wins', 'Wins'], ['rate', 'Win rate'], ['diff', 'Goal diff'], ['scored', 'Scored']];
const MINS = [[0, 'Any'], [3, '3+ games'], [5, '5+ games']];
const DEF = { period: 'season', sort: 'wins', min: 0 };
let F = (() => { try { return { ...DEF, ...JSON.parse(sessionStorage.getItem('scfc-lb2') || '{}') }; } catch (e) { return { ...DEF }; } })();
const save = () => sessionStorage.setItem('scfc-lb2', JSON.stringify(F));

function since(period) {
  const n = Store.now();
  if (period === 'season') return new Date(n.getFullYear(), 0, 1);
  if (period === 'month') return new Date(n.getFullYear(), n.getMonth(), 1);
  if (period === 'week') { const d = new Date(n); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - 6); return d; }
  return null;
}
const inPeriod = (f) => { const s = since(f.period); return (m) => !s || new Date(m.at) >= s; };

/* Full ranking for the period (ranks stay stable whatever the sort), then sorted and filtered for display. */
function compute(f) {
  const all = U.pairStats(inPeriod(f));
  const by = {
    wins: (p, q) => q.won - p.won || q.diff - p.diff || q.scored - p.scored,
    rate: (p, q) => q.rate - p.rate || q.won - p.won || q.diff - p.diff,
    diff: (p, q) => q.diff - p.diff || q.won - p.won || q.scored - p.scored,
    scored: (p, q) => q.scored - p.scored || q.won - p.won || q.diff - p.diff,
  }[f.sort];
  const sorted = all.slice().sort(by);
  const shown = sorted.filter((s) => s.played >= f.min);
  return { all, shown, hidden: all.length - shown.length };
}

function highlights(all, f) {
  const ms = Store.state.matches.filter((m) => m.status === 'approved' && inPeriod(f)(m));
  if (!ms.length) return '';
  const big = ms.filter((m) => m.ga !== m.gb).sort((a, b) => Math.abs(b.ga - b.gb) - Math.abs(a.ga - a.gb) || new Date(b.at) - new Date(a.at))[0];
  const most = all.slice().sort((p, q) => q.scored - p.scored)[0];
  const leaky = all.slice().sort((p, q) => q.conceded - p.conceded)[0];
  const card = (label, value, tone, ids) => `<div class="hl"><p class="t12 w6 muted">${label}</p><p class="hl-v ${tone}">${esc(value)}</p><p class="t13 w7">${esc(U.pairName(ids))}</p></div>`;
  return `<div class="hl-strip">
    ${big ? card('Biggest win', `${Math.max(big.ga, big.gb)} : ${Math.min(big.ga, big.gb)}`, 'c-success-main', big.ga > big.gb ? big.a : big.b) : ''}
    ${card('Most goals', `${most.scored} scored`, 'c-primary-main', most.ids)}
    ${card('Most conceded', `${leaky.conceded} conceded`, 'c-error', leaky.ids)}
  </div>`;
}

const row = (s) => `<a class="lr-row" href="#/pair/${encodeURIComponent(s.key)}">
  <span class="rank">#${s.rank}</span>${U.avs(s.ids)}
  <div class="grow stack gap-4"><p class="t15 w7 ellipsis">${esc(U.pairName(s.ids))}</p><p class="t12 muted ellipsis">${s.played} played · ${s.scored} scored · ${s.conceded} conceded</p></div>
  <span class="t13 w7 nowrap">${s.won}/${s.played} wins</span>
</a>`;

function screen(openKey) {
  const { all, shown, hidden } = compute(F);
  if (!U.pairStats().length) {
    return { html: `<div class="page lb">
      <h1 class="t20 w7 lh30">The hall of shame</h1>
      <div class="card lb-empty"><span class="nr-art">${ic('cup-star', 40)}</span><p class="t17 w7">No pairs yet</p><p class="t13 muted lh20">Pairs show up here after their first approved match.</p></div>
    </div>`, nav: 'leaderboard', title: 'Leaderboard' };
  }
  const sortLbl = SORTS.find(([k]) => k === F.sort)[1].toLowerCase();
  const periodLbl = PERIODS.find(([k]) => k === F.period)[1];
  const n = 1 + (F.min ? 1 : 0);
  const mine = all.find((s) => s.ids.includes(Store.me));
  const html = `<div class="page lb${mine ? ' has-best' : ''}">
    <h1 class="t20 w7 lh30">The hall of shame</h1>
    ${highlights(all, F)}
    <div class="row gap-8">
      <button class="chip-o icon" data-period>${ic('calendar')}<span>${esc(periodLbl)}</span></button>
      <span class="grow"></span>
      <button class="btn btn-md btn-outline" data-sort>${ic('filter', 20)}Sort &amp; filter · ${n}</button>
    </div>
    <div class="row gap-8"><span class="chip-x plain">Sorted by ${esc(sortLbl)}</span>${F.min ? `<button class="chip-x" data-nomin aria-label="Remove ${F.min}+ games together">${F.min}+ games together${ic('close-circle', 20)}</button>` : ''}</div>
    ${shown.length ? (window.podiumHtml ? podiumHtml(shown) : '') : `<div class="card lb-empty"><p class="t15 w7">No pairs with ${F.min}+ games yet</p><p class="t13 muted">Show all pairs to see everyone who has played.</p></div>`}
    ${shown.length > 3 ? `<div class="lr-list">${shown.slice(3).map(row).join('')}</div>` : ''}
    ${hidden ? `<button class="btn btn-md btn-text w7" style="font-size:14px;align-self:center" data-nomin>Show all pairs (${hidden} with fewer than ${F.min} games)</button>` : ''}
    ${mine ? `<a class="best-pair" href="#/pair/${encodeURIComponent(mine.key)}">${U.avs(mine.ids, 34, 'color')}
      <div class="grow stack gap-4"><div class="row gap-8">${U.lbl('#' + mine.rank, 'primary')}<p class="t17 w7 lh26 ellipsis">${esc(U.pairName(mine.ids))}</p></div><p class="t12 muted">Your best pair · ${mine.played} played</p></div>
      ${U.lbl(`${mine.won}/${mine.played} wins`, 'success')}</a>` : ''}
  </div>`;
  return {
    html, nav: 'leaderboard', title: 'Leaderboard',
    mount(root) {
      root.querySelectorAll('[data-nomin]').forEach((b) => b.onclick = () => { F.min = 0; save(); App.rerender(); });
      root.querySelector('[data-period]').onclick = periodSheet;
      root.querySelector('[data-sort]').onclick = sortSheet;
      if (openKey) setTimeout(() => pairSheet(openKey, all), 30);
    },
  };
}

Screens.add('leaderboard', () => screen(null));
Screens.add('pair/:key', ({ key }) => screen(decodeURIComponent(key)));

function periodSheet() {
  const m = U.modal(`<h3>Time period</h3>
    <div class="list radios">${PERIODS.map(([k, t]) => `<label class="radio"><input type="radio" name="p" value="${k}"${F.period === k ? ' checked' : ''}><i></i><span>${t}</span></label>`).join('')}</div>`, { noFocus: true });
  m.querySelectorAll('input[name=p]').forEach((r) => r.onchange = () => { F.period = r.value; save(); m.close(); App.rerender(); });
}

function sortSheet() {
  let f = { ...F };
  const chip = (k, v, t) => `<button class="chip-o${f[k] === v ? ' on' : ''}" data-k="${k}" data-v="${v}" aria-pressed="${f[k] === v}">${t}</button>`;
  const body = () => `<h3>Sort &amp; filter</h3>
    <div class="stack gap-12"><p class="group-label">Sort by</p><div class="wrap-chips">${SORTS.map(([k, t]) => chip('sort', k, t)).join('')}</div></div>
    <div class="stack gap-12"><p class="group-label">Games together</p><div class="wrap-chips">${MINS.map(([k, t]) => chip('min', k, t)).join('')}</div></div>
    <div class="sheet-actions"><button class="btn btn-outline" data-reset>Reset</button><button class="btn btn-primary" data-ok>Show ${U.plural(compute(f).shown.length, 'pair')}</button></div>`;
  const m = U.modal(`<div class="stack gap-24" data-b>${body()}</div>`, { noFocus: true });
  const b = m.querySelector('[data-b]');
  const bind = () => {
    b.querySelectorAll('[data-k]').forEach((x) => x.onclick = () => { f[x.dataset.k] = x.dataset.k === 'min' ? +x.dataset.v : x.dataset.v; b.innerHTML = body(); bind(); });
    b.querySelector('[data-reset]').onclick = () => { f = { ...DEF, period: F.period }; b.innerHTML = body(); bind(); };
    b.querySelector('[data-ok]').onclick = () => { F = f; save(); m.close(); App.rerender(); };
  };
  bind();
}

/* 04b / 04c Pair detail */
function pairSheet(key, all) {
  const s = all.find((x) => x.key === key) || U.pairStats().find((x) => x.key === key);
  if (!s) { App.go('leaderboard', true); return; }
  const ms = s.matches.slice().sort((a, b) => new Date(b.at) - new Date(a.at));
  const side = (m) => (U.pairKey(m.a) === key ? 'a' : 'b');
  const res = (m) => { const x = side(m); const gx = x === 'a' ? m.ga : m.gb, gy = x === 'a' ? m.gb : m.ga; return gx > gy ? 'won' : gx < gy ? 'lost' : 'draw'; };
  const resLbl = (r) => (r === 'won' ? U.lbl('Won', 'success') : r === 'lost' ? U.lbl('Lost', 'error') : U.lbl('Draw'));
  const opp = (m) => (side(m) === 'a' ? m.b : m.a);
  const score = (m) => (side(m) === 'a' ? `${m.ga} : ${m.gb}` : `${m.gb} : ${m.ga}`);
  const wins = ms.filter((m) => res(m) === 'won').sort((a, b) => Math.abs(b.ga - b.gb) - Math.abs(a.ga - a.gb));
  const rivals = new Map();
  ms.forEach((m) => { const k = U.pairKey(opp(m)); const r = rivals.get(k) || { ids: opp(m), n: 0, w: 0 }; r.n++; if (res(m) === 'won') r.w++; rivals.set(k, r); });
  const rival = [...rivals.values()].sort((a, b) => a.w / a.n - b.w / b.n || b.n - a.n)[0];
  const stat = (icon, tone, v, label, num) => `<div class="ps-stat">${ic(icon, 24, tone)}<b${num ? ` class="${tone}"` : ''}>${v}</b><span>${label}</span></div>`;
  const when = (m) => (U.dayDiff(m.at) < 2 ? `${U.dayName(m.at)}, ${U.t12(m.at)}` : U.dayName(m.at));
  const o = U.modal(`<div class="row gap-16">${U.avs(s.ids, 48, 'color')}<div class="grow stack gap-4"><h3 class="ellipsis">${esc(U.pairName(s.ids))}</h3><p class="t13 w6 muted">#${s.rank} on the leaderboard · ${s.won}/${s.played} wins</p></div></div>
    <div class="ps-grid">
      ${stat('bill-list', 'c-primary-main', s.played, 'Played')}${stat('cup-star', 'c-success-main', s.won, 'Won', 1)}${stat('close-circle', 'c-error', s.lost, 'Lost', 1)}
      ${stat('radio-on', 'c-primary-main', s.scored, 'Scored')}${stat('shield-check', 'c-warning-main', s.conceded, 'Conceded')}${stat(s.diff < 0 ? 'minus' : 'add', s.diff < 0 ? 'c-error' : 'c-success-main', U.signed(s.diff), 'Goal diff', 1)}
    </div>
    <div class="stack gap-12"><p class="t17 w7 lh26">Last 5 games</p><div class="row gap-8">${ms.slice(0, 5).map((m) => resLbl(res(m))).join('')}</div></div>
    <div class="ps-facts">
      <div><span>Biggest win</span><b>${wins[0] ? `${esc(score(wins[0]))} vs ${esc(U.pairName(opp(wins[0])))}` : 'No wins yet'}</b></div>
      ${rival ? `<div><span>Toughest rival</span><b>${esc(U.pairName(rival.ids))} · ${rival.w}/${rival.n} wins</b></div>` : ''}
    </div>
    <div class="stack gap-12"><div class="row"><p class="t17 w7 lh26 grow">Matches together</p><span class="t13 w7 muted">${s.won}/${s.played} wins</span></div>
      ${ms.map((m) => `<a class="ps-match" href="#/match/${m.id}">${resLbl(res(m))}<div class="grow stack" style="gap:2px"><p class="t14 w7 ellipsis">vs ${esc(U.pairName(opp(m)))}</p><p class="t12 muted">${esc(when(m))}</p></div><b class="t15 w8 nowrap">${esc(score(m))}</b></a>`).join('')}
    </div>`, { noFocus: true, onClose: () => { if (location.hash.startsWith('#/pair/')) App.go('leaderboard', true); } });
  o.querySelectorAll('.ps-match').forEach((a) => a.addEventListener('click', () => { o.remove(); }));
}
})();
