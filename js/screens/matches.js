/* 01b All matches, 01c Pick a date, 01d Filters, 01e No results. */
(function () {
'use strict';
const U = UI;
const { esc, ic } = U;

const RANGES = [['any', 'Any time'], ['today', 'Today'], ['week', 'This week'], ['month', 'This month']];
const DEF = { q: '', range: 'any', from: null, to: null, show: 'all', result: 'any', fixed: false };
let F = { ...DEF };
try { F = { ...DEF, ...JSON.parse(sessionStorage.getItem('scfc-mfilter') || '{}') }; } catch (e) { /* keep defaults */ }
const save = () => { try { sessionStorage.setItem('scfc-mfilter', JSON.stringify(F)); } catch (e) { /* ignore */ } };

const d0 = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
function rangeBounds(f) {
  const now = Store.now();
  if (f.range === 'today') return [d0(now), now];
  if (f.range === 'week') { const s = d0(now); s.setDate(s.getDate() - ((s.getDay() + 6) % 7)); return [s, null]; }
  if (f.range === 'month') return [new Date(now.getFullYear(), now.getMonth(), 1), null];
  if (f.range === 'custom' && f.from) { const e = d0(f.to || f.from); e.setDate(e.getDate() + 1); return [d0(f.from), e]; }
  return [null, null];
}
function rangeLabel(f) {
  if (f.range === 'custom' && f.from) {
    const a = new Date(f.from), b = f.to ? new Date(f.to) : null;
    return b && +d0(a) !== +d0(b) ? `${U.dm(a)} to ${U.dm(b)}` : U.dm(a);
  }
  return (RANGES.find((r) => r[0] === f.range) || RANGES[0])[1];
}
function myResult(m) {
  const side = m.a.includes(Store.me) ? 'a' : m.b.includes(Store.me) ? 'b' : null;
  if (!side) return null;
  const w = U.winner(m);
  return !w ? 'draws' : w === side ? 'wins' : 'losses';
}
function apply(f) {
  const [from, to] = rangeBounds(f);
  const q = f.q.trim().toLowerCase();
  return U.sortedMatches().filter((m) => {
    if (m.status === 'rejected') return false;
    const t = new Date(m.at);
    if (from && t < from) return false;
    if (to && t >= to) return false;
    if (f.show === 'mine' && !U.played(m, Store.me)) return false;
    if (f.result !== 'any') { if (f.show !== 'mine' && !U.played(m, Store.me)) return false; if (myResult(m) !== f.result) return false; }
    if (f.fixed && !m.edit_note) return false;
    if (q) {
      const names = m.a.concat(m.b).map((id) => { const p = U.player(id); return `${p.name} ${p.short}`.toLowerCase(); }).join(' ');
      if (!q.split(/\s*\+\s*|\s+/).filter(Boolean).every((w) => names.includes(w))) return false;
    }
    return true;
  });
}
const filterCount = (f) => (f.show !== 'all') + (f.result !== 'any') + (!!f.fixed);
const activeChips = (f) => {
  const out = [];
  if (f.show === 'mine') out.push(['show', 'My matches']);
  if (f.result !== 'any') out.push(['result', f.result[0].toUpperCase() + f.result.slice(1)]);
  if (f.fixed) out.push(['fixed', 'Fixed by admin']);
  return out;
};

function list(ms) {
  if (!Store.state.matches.some((m) => m.status !== 'rejected')) {
    return `<div class="no-results"><span class="nr-art">${ic('bill-list', 40)}</span><h3>No matches yet</h3><p>Logged matches show up here once a match night starts.</p></div>`;
  }
  if (!ms.length) {
    const scope = F.range === 'any' ? '' : F.range === 'custom' ? ` on ${rangeLabel(F)}` : ` ${rangeLabel(F).toLowerCase()}`;
    const text = F.q ? `No match with "${esc(F.q)}"${scope}. Try another name or clear your filters.` : `Nothing matches these filters${scope}. Try clearing them.`;
    return `<div class="no-results"><span class="nr-art">${ic('search', 40)}</span><h3>No matches found</h3><p>${text}</p>
      <button class="btn btn-md btn-soft" data-clear>Clear all filters</button></div>`;
  }
  const groups = [];
  ms.forEach((m) => { const k = U.dayName(m.at); let g = groups.find((x) => x.k === k); if (!g) groups.push(g = { k, ms: [] }); g.ms.push(m); });
  return groups.map((g) => `<section class="day-group"><h2 class="group-label">${esc(g.k)}</h2>${g.ms.map((m) => U.matchCard(m)).join('')}</section>`).join('');
}

function controls() {
  const n = filterCount(F);
  const chips = activeChips(F);
  return `<div class="row gap-8">
      <button class="chip-o icon" data-date>${ic('calendar')}<span>${esc(rangeLabel(F))}</span></button>
      <span class="grow"></span>
      <button class="btn btn-md btn-outline" data-filter>${ic('filter', 20)}Filter${n ? ' · ' + n : ''}</button>
    </div>
    ${chips.length ? `<div class="row gap-8">${chips.map(([k, t]) => `<button class="chip-x" data-x="${k}" aria-label="Remove ${esc(t)}">${esc(t)}${ic('close-circle', 20)}</button>`).join('')}<span class="grow"></span><button class="btn-text w7" data-clear style="padding:4px">Clear all</button></div>` : ''}`;
}

Screens.add('matches', () => {
  const html = `<div class="page matches">
    ${U.topBar('The evidence room', { back: true })}
    <label class="search">${ic('search')}<input type="search" placeholder="Search player or pair" value="${esc(F.q)}" aria-label="Search player or pair" data-q>${F.q ? `<button class="clear" data-qx aria-label="Clear search">${ic('close-circle', 20)}</button>` : ''}</label>
    <div class="stack gap-24" data-controls>${controls()}</div>
    <div class="stack gap-24" data-list>${list(apply(F))}</div>
  </div>`;
  return {
    html, nav: 'matches', title: 'The evidence room',
    mount(root) {
      const refresh = (all) => {
        save();
        root.querySelector('[data-list]').innerHTML = list(apply(F));
        root.querySelector('[data-controls]').innerHTML = controls();
        if (all) { const qi = root.querySelector('[data-q]'); qi.value = F.q; }
        bind();
      };
      const bind = () => {
        root.querySelectorAll('[data-clear]').forEach((b) => b.onclick = () => { F = { ...DEF }; refresh(true); });
        root.querySelectorAll('[data-x]').forEach((b) => b.onclick = () => {
          const k = b.dataset.x; if (k === 'show') F.show = 'all'; if (k === 'result') F.result = 'any'; if (k === 'fixed') F.fixed = false; refresh();
        });
        root.querySelector('[data-date]').onclick = () => dateSheet(() => refresh());
        root.querySelector('[data-filter]').onclick = () => filterSheet(() => refresh());
      };
      const qi = root.querySelector('[data-q]');
      let t; qi.oninput = () => { clearTimeout(t); t = setTimeout(() => { F.q = qi.value; save(); root.querySelector('[data-list]').innerHTML = list(apply(F)); bind(); }, 120); };
      const qx = root.querySelector('[data-qx]'); if (qx) qx.onclick = (e) => { e.preventDefault(); F.q = ''; App.rerender(); };
      bind();
    },
  };
});

/* 01d Filters sheet */
function filterSheet(done) {
  let f = { ...F };
  const chip = (k, v, t) => `<button class="chip-o${f[k] === v ? ' on' : ''}" data-k="${k}" data-v="${v}" aria-pressed="${f[k] === v}">${t}</button>`;
  const body = () => `<h3>Filters</h3>
    <div class="stack gap-12"><p class="group-label">Show</p><div class="wrap-chips">${chip('show', 'all', 'All matches')}${chip('show', 'mine', 'My matches')}</div></div>
    <div class="stack gap-12"><p class="group-label">Result</p><div class="wrap-chips">${chip('result', 'any', 'Any')}${chip('result', 'wins', 'Wins')}${chip('result', 'losses', 'Losses')}${chip('result', 'draws', 'Draws')}</div></div>
    <label class="row gap-12"><span class="grow t15 w6">Only matches fixed by admin</span><span class="switch"><input type="checkbox" data-fixed${f.fixed ? ' checked' : ''}><i></i></span></label>
    <div class="sheet-actions"><button class="btn btn-outline" data-reset>Reset</button><button class="btn btn-primary" data-ok>${(() => { const n = apply(f).length; return `Show ${U.plural(n, 'match', 'matches')}`; })()}</button></div>`;
  const m = U.modal(`<div class="stack gap-24" data-b>${body()}</div>`, { noFocus: true });
  const b = m.querySelector('[data-b]');
  const bind = () => {
    b.querySelectorAll('[data-k]').forEach((x) => x.onclick = () => { f[x.dataset.k] = x.dataset.v; b.innerHTML = body(); bind(); });
    b.querySelector('[data-fixed]').onchange = (e) => { f.fixed = e.target.checked; b.innerHTML = body(); bind(); };
    b.querySelector('[data-reset]').onclick = () => { f = { ...DEF, q: f.q, range: f.range, from: f.from, to: f.to }; b.innerHTML = body(); bind(); };
    b.querySelector('[data-ok]').onclick = () => { F = f; m.close(); done(); };
  };
  bind();
}

/* 01c Pick a date sheet: quick ranges plus a month calendar (tap a day, tap another for a range). */
function dateSheet(done) {
  let f = { ...F };
  const now = Store.now();
  let view = new Date(now.getFullYear(), now.getMonth(), 1);
  const sel = () => { const [a, b] = rangeBounds(f); if (!a) return [null, null]; const e = b ? new Date(b - 1) : now; return [d0(a), d0(e)]; };
  const cal = () => {
    const y = view.getFullYear(), mo = view.getMonth();
    const first = new Date(y, mo, 1).getDay();
    const n = new Date(y, mo + 1, 0).getDate();
    const [a, b] = sel();
    const today = d0(now);
    let cells = '';
    for (let i = 0; i < first; i++) cells += '<span></span>';
    for (let d = 1; d <= n; d++) {
      const dt = new Date(y, mo, d);
      const inR = a && dt >= a && dt <= b;
      const edge = a && (+dt === +a || +dt === +b);
      const cls = [edge ? 'sel' : inR ? 'in' : '', +dt === +today ? 'today' : ''].join(' ').trim();
      cells += `<button class="${cls}" data-d="${dt.getTime()}"${dt > now ? ' disabled' : ''}>${d}</button>`;
    }
    return `<div class="cal-head"><p>${['January','February','March','April','May','June','July','August','September','October','November','December'][mo]} ${y}</p>
      <button data-m="-1" aria-label="Previous month">${ic('arrow-back', 24)}</button><button data-m="1" aria-label="Next month">${ic('arrow-forward', 24)}</button></div>
      <div class="cal">${['S','M','T','W','T','F','S'].map((x) => `<b>${x}</b>`).join('')}${cells}</div>`;
  };
  const summary = () => { const [a, b] = sel(); if (!a) return 'All dates'; return +a === +b ? `${U.DAY[a.getDay()]} ${a.getDate()} ${U.MON[a.getMonth()]}` : `${U.DAY[a.getDay()]} ${a.getDate()} to ${U.DAY[b.getDay()]} ${b.getDate()} ${U.MON[b.getMonth()]}`; };
  const body = () => `<h3>Pick a date</h3>
    <div class="wrap-chips">${RANGES.map(([k, t]) => `<button class="chip-o${f.range === k ? ' on' : ''}" data-r="${k}">${t}</button>`).join('')}</div>
    <div>${cal()}</div>
    <p class="center muted t13 w6">${summary()}</p>
    <button class="btn btn-block btn-primary" data-ok>Show ${U.plural(apply(f).length, 'match', 'matches')}</button>`;
  const m = U.modal(`<div class="stack gap-24" data-b>${body()}</div>`, { noFocus: true });
  const b = m.querySelector('[data-b]');
  const bind = () => {
    b.querySelectorAll('[data-r]').forEach((x) => x.onclick = () => { f.range = x.dataset.r; f.from = f.to = null; b.innerHTML = body(); bind(); });
    b.querySelectorAll('[data-m]').forEach((x) => x.onclick = () => { view = new Date(view.getFullYear(), view.getMonth() + Number(x.dataset.m), 1); b.innerHTML = body(); bind(); });
    b.querySelectorAll('[data-d]').forEach((x) => x.onclick = () => {
      const d = new Date(Number(x.dataset.d));
      if (f.range === 'custom' && f.from && !f.to && d >= new Date(f.from)) f.to = d.toISOString();
      else { f.range = 'custom'; f.from = d.toISOString(); f.to = null; }
      b.innerHTML = body(); bind();
    });
    b.querySelector('[data-ok]').onclick = () => { F = { ...F, range: f.range, from: f.from, to: f.to }; m.close(); done(); };
  };
  bind();
}
})();
