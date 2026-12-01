/* 06a Squad members, 06 Nominations, 17 You voted, 06b Nominate a player, 17b Nomination result, 06c Member profile. */
(function () {
'use strict';
const U = UI;
const { esc, ic } = U;
const active = () => Store.state.players.filter((p) => p.active !== false);
const openNoms = () => Store.state.nominations.filter((v) => v.status === 'open');
const initials = (name) => { const w = String(name).trim().split(/\s+/); return ((w[0] || '?')[0] + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase(); };
const dateLong = (d) => { d = new Date(d); return `${U.DAY[d.getDay()]}, ${d.getDate()} ${U.MON[d.getMonth()]}`; };
let q = '';

function closesIn(r) {
  const ms = r.closes - Store.now();
  if (ms <= 0) return 'Closing now';
  const d = Math.ceil(ms / 864e5);
  if (d > 1) return `Closes in ${d} days`;
  const h = Math.ceil(ms / 36e5);
  return h > 1 ? `Closes in ${h} hours` : 'Closes within the hour';
}

function nomCard(v) {
  const r = Actions.nominationResult(v);
  const my = v.votes ? v.votes[Store.me] : undefined;
  const nominator = v.by === Store.me;
  let foot;
  if (my === undefined) foot = `<div class="row gap-12"><button class="btn btn-outline grow" data-vote="${v.id}" data-yes="0">No</button><button class="btn btn-primary grow" data-vote="${v.id}" data-yes="1">Yes</button></div>`;
  else if (nominator) foot = `<p class="nm-voted">${ic('checkmark', 20)}You voted. The result shows when voting closes.</p>`;
  else foot = `<p class="nm-voted">${ic('checkmark', 20)}You voted ${my ? 'Yes' : 'No'}. You can change it until voting closes.</p><button class="btn-text w7 t13" style="align-self:flex-start" data-change="${v.id}">Change vote</button>`;
  return `<section class="nom-card">
    <div class="row gap-16"><span class="av av-55 nom-av">${esc(initials(v.name))}</span>
      <div class="grow stack gap-4"><p class="t17 w7 lh26 ellipsis">${esc(v.name)}</p><p class="t12 muted">${closesIn(r)} · ${r.voted} of ${r.total} voted</p></div></div>
    ${v.reason ? `<p class="t15">"${esc(v.reason)}"</p>` : ''}
    ${foot}
  </section>`;
}

function closedRow(v) {
  const tone = v.status === 'failed' ? 'error' : v.status === 'added' ? 'success' : 'info';
  const txt = v.status === 'failed' ? 'Not passed' : v.status === 'added' ? 'Joined' : 'Passed';
  return `<a class="mem-row" href="#/nomination/${v.id}"><span class="av av-40 nom-av">${esc(initials(v.name))}</span>
    <div class="grow stack gap-4"><p class="t15 w7 ellipsis">${esc(v.name)}</p><p class="t12 muted">Voting closed · ${dateLong(v.closed_at || v.at)}</p></div>${U.lbl(txt, tone)}</a>`;
}

Screens.add('squad', (p, query) => {
  Actions.settleNominations();
  const tab = query && query.tab === 'nominations' ? 'nominations' : 'members';
  const ps = active().slice().sort((a, b) => (b.id === Store.me) - (a.id === Store.me) || U.playerStats(b.id).won - U.playerStats(a.id).won || a.name.localeCompare(b.name));
  const noms = openNoms().sort((a, b) => new Date(b.at) - new Date(a.at));
  const closed = Store.state.nominations.filter((v) => v.status !== 'open').sort((a, b) => new Date(b.closed_at || b.at) - new Date(a.closed_at || a.at)).slice(0, 5);
  const rows = () => {
    const s = q.trim().toLowerCase();
    const list = ps.filter((p) => !s || p.name.toLowerCase().includes(s) || p.short.toLowerCase().includes(s));
    if (!list.length) return `<p class="muted center t14" style="padding:24px 0">No one in the squad matches "${esc(q)}".</p>`;
    return list.map((p) => {
      const st = U.playerStats(p.id);
      const tag = p.id === Store.me ? (p.role === 'admin' ? 'You · Admin' : 'You') : p.role === 'admin' ? 'Admin' : p.role === 'guest' ? 'Guest' : '';
      return `<a class="mem-row" href="#/member/${p.id}">${U.av(p.id, 40, 'color')}
        <div class="grow stack gap-4"><div class="row gap-8"><p class="t15 w7 ellipsis">${esc(p.name)}</p>${tag ? U.lbl(tag, tag === 'Guest' ? 'warning' : 'primary') : ''}</div><p class="t12 muted">${st.played ? `${st.won}/${st.played} wins` : 'No matches yet'}</p></div>
        ${ic('arrow-forward', 20, 'c-primary')}</a>`;
    }).join('');
  };
  const body = tab === 'members'
    ? `<label class="search">${ic('search')}<input type="search" placeholder="Search members" value="${esc(q)}" data-q aria-label="Search members"></label>
       <div class="mem-list" data-rows>${rows()}</div>`
    : `<p class="note">Votes are anonymous. A player joins with ${Math.round(Actions.YES * 100)}% Yes.</p>
       ${noms.length ? noms.map(nomCard).join('') : '<div class="card lb-empty"><p class="t15 w7">No open nominations</p><p class="t13 muted lh20">Know someone who should play with us? Nominate them and the squad votes.</p></div>'}
       ${closed.length ? `<section class="stack gap-12"><h2 class="t17 w7 lh26">Recent results</h2><div class="mem-list">${closed.map(closedRow).join('')}</div></section>` : ''}`;
  const html = `<div class="page squad">
    ${U.topBar('Squad')}
    <div class="row gap-8" role="tablist">
      <a class="chip-o${tab === 'members' ? ' on' : ''}" href="#/squad" role="tab" aria-selected="${tab === 'members'}">Members · ${ps.length}</a>
      <a class="chip-o${tab === 'nominations' ? ' on' : ''}" href="#/squad?tab=nominations" role="tab" aria-selected="${tab === 'nominations'}">Nominations · ${noms.length}</a>
    </div>
    ${body}
    <a class="btn btn-block btn-primary float-cta" href="#/nominate">${ic('add')}Nominate a player</a>
  </div>`;
  return {
    html, nav: 'profile', title: 'Squad',
    mount(root) {
      const qi = root.querySelector('[data-q]');
      if (qi) qi.oninput = () => { q = qi.value; root.querySelector('[data-rows]').innerHTML = rows(); };
      root.querySelectorAll('[data-vote]').forEach((b) => b.onclick = async () => { await Actions.vote(b.dataset.vote, b.dataset.yes === '1'); U.toast('Vote saved'); });
      root.querySelectorAll('[data-change]').forEach((b) => b.onclick = () => {
        const v = Store.state.nominations.find((x) => x.id === b.dataset.change); if (!v) return;
        const card = b.closest('.nom-card');
        b.previousElementSibling.remove(); b.outerHTML = `<div class="row gap-12"><button class="btn btn-outline grow" data-yes="0">No</button><button class="btn btn-primary grow" data-yes="1">Yes</button></div>`;
        card.querySelectorAll('[data-yes]').forEach((y) => y.onclick = async () => { await Actions.vote(v.id, y.dataset.yes === '1'); U.toast('Vote changed'); });
      });
    },
  };
});

/* 06b Nominate a player */
Screens.add('nominate', () => {
  const html = `<div class="page has-bar">
    ${U.topBar('Nominate a player')}
    <form class="stack gap-24" data-form novalidate>
      <div>${TF({ name: 'name', label: 'Full name', auto: 'off', required: true })}</div>
      <div>${TF({ name: 'contact', label: 'Phone or email', auto: 'off', help: 'To send the invite if approved', required: true })}</div>
      <div>${TF({ name: 'reason', label: 'Why should they join?', help: 'One line, members will see this', required: true })}</div>
      <div class="note row gap-12" style="align-items:flex-start">${ic('shield-check', 24, 'c-primary')}<p class="t14 lh22" style="color:var(--text-primary)">Your name is never shown with this nomination.</p></div>
    </form>
    <div class="bar"><button class="btn btn-block btn-primary" data-send disabled>Send for vote</button></div>
  </div>`;
  return {
    html, nav: false, title: 'Nominate a player',
    mount(root) {
      wireFields(root);
      const f = root.querySelector('[data-form]'); const b = root.querySelector('[data-send]');
      const ok = () => f.name.value.trim().length > 1 && f.contact.value.trim().length > 4 && f.reason.value.trim().length > 2;
      f.oninput = () => { b.disabled = !ok(); };
      f.onsubmit = (e) => { e.preventDefault(); if (ok()) b.click(); };
      b.onclick = async () => {
        if (!ok()) return;
        const name = f.name.value.trim();
        if (active().some((p) => p.name.toLowerCase() === name.toLowerCase()) || openNoms().some((v) => v.name.toLowerCase() === name.toLowerCase())) { U.toast(`${name} is already in the squad or up for a vote`); return; }
        b.disabled = true;
        await Actions.nominate({ name, contact: f.contact.value, reason: f.reason.value });
        U.toast('Sent to the squad for a vote');
        App.go('squad?tab=nominations', true);
      };
    },
  };
});

/* 17b Nomination result */
Screens.add('nomination/:id', ({ id }) => {
  const v = Store.state.nominations.find((x) => x.id === id);
  if (!v) return { redirect: 'squad?tab=nominations' };
  const r = Actions.nominationResult(v);
  if (!r.closed) return { redirect: 'squad?tab=nominations' };
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  const turnOk = r.voted / r.total >= Actions.TURNOUT, yesOk = r.voted && r.yes / r.voted >= Actions.YES;
  const alert = v.status === 'added' ? ['success', `Passed. ${esc(v.name)} joined the squad.`]
    : r.passed ? ['success', 'Passed. Waiting for admin approval.'] : ['error', 'Not passed. They can be nominated again later.'];
  const met = (b) => (b ? U.lbl('Met', 'success') : U.lbl('Not met', 'error'));
  const html = `<div class="page no-nav">
    ${U.topBar('Nomination result')}
    <div class="row gap-16"><span class="av av-64 nom-av">${esc(initials(v.name))}</span><div class="grow stack gap-4"><p class="t20 w7 lh30 ellipsis">${esc(v.name)}</p><p class="t13 muted">Voting closed · ${dateLong(v.closed_at || r.closes)}</p></div></div>
    <div class="alert ${alert[0]}" style="align-items:center">${ic(alert[0] === 'success' ? 'checkmark-circle' : 'info', 24)}<p>${alert[1]}</p></div>
    <section class="nm-list nr-card">
      <div class="row gap-12"><div class="grow stack gap-4"><p class="t13 muted">Members who voted</p><p class="t17 w7">${r.voted} of ${r.total} (${pct(r.voted, r.total)}%)</p><p class="t12 muted">Needed at least ${Math.round(Actions.TURNOUT * 100)}%</p></div>${met(turnOk)}</div>
      <div class="row gap-12"><div class="grow stack gap-4"><p class="t13 muted">Voted yes</p><p class="t17 w7">${r.yes} of ${r.voted} (${pct(r.yes, r.voted)}%)</p><p class="t12 muted">Needed at least ${Math.round(Actions.YES * 100)}%</p></div>${met(yesOk)}</div>
    </section>
    <p class="t13 muted">Votes are secret. Nobody can see who voted yes or no.</p>
    ${U.isAdmin() && v.status === 'passed' ? `<a class="btn btn-block btn-primary" href="#/admin">Add from Admin tools</a>` : ''}
  </div>`;
  return { html, nav: false, title: 'Nomination result' };
});

/* 06c Member profile. Pairs only: shows partners and pair records, no individual ranking. */
Screens.add('member/:id', ({ id }) => {
  const p = Store.state.players.find((x) => x.id === id);
  if (!p) return { redirect: 'squad' };
  if (id === Store.me) return { redirect: 'profile' };
  return { html: profileBody(p, U.topBar('Member')), nav: 'profile', title: p.name };
});

function profileBody(p, top, extra) {
  const st = U.playerStats(p.id);
  const pairs = U.pairStats().filter((s) => s.ids.includes(p.id));
  const best = pairs[0];
  const partners = pairs.map((s) => ({ s, mate: s.ids.find((x) => x !== p.id) })).sort((a, b) => b.s.played - a.s.played || b.s.won - a.s.won);
  const bestMate = best && best.ids.find((x) => x !== p.id);
  const stat = (icon, tone, v, label, num) => `<div class="ps-stat card-like">${ic(icon, 24, tone)}<b${num ? ` class="${tone}"` : ''}>${v}</b><span>${label}</span></div>`;
  return `<div class="page member">
    ${top}
    <div class="stack gap-12" style="align-items:center">
      ${U.av(p.id, 80, 'color')}
      <p class="t20 w7 lh30 center">${esc(p.name)}</p>
      ${p.ign ? `<p class="t13 muted" style="margin-top:-8px">In game: ${esc(p.ign)}</p>` : ''}
      <div class="row gap-8">${p.role === 'guest' ? U.lbl('Guest', 'warning') : U.lbl(p.role === 'admin' ? 'Admin' : 'Member', 'primary')}${best ? U.lbl(`Best pair #${best.rank}`, 'success') : ''}</div>
    </div>
    ${extra || ''}
    <div class="ps-grid">
      ${stat('bill-list', 'c-primary-main', st.played, 'Played')}${stat('cup-star', 'c-success-main', st.won, 'Won', 1)}${stat('close-circle', 'c-error', st.lost, 'Lost', 1)}
      ${stat('radio-on', 'c-primary-main', st.scored, 'Scored')}${stat('shield-check', 'c-warning-main', st.conceded, 'Conceded')}${stat(st.diff < 0 ? 'minus' : 'add', st.diff < 0 ? 'c-error' : 'c-success-main', U.signed(st.diff), 'Goal diff', 1)}
    </div>
    <section class="stack gap-12"><h2 class="t17 w7 lh26">Partners</h2>
      ${partners.length ? `<div class="mem-list">${partners.map(({ s, mate }) => `<a class="mem-row" href="#/pair/${encodeURIComponent(s.key)}">${U.av(mate, 40, 'color')}
        <div class="grow stack gap-4"><p class="t15 w7 ellipsis">${esc(U.player(mate).name)}</p><p class="t12 muted">${mate === bestMate ? 'Best partner · ' : ''}${s.played} played</p></div>
        ${U.lbl(`${s.won}/${s.played} wins`, s.won / s.played >= 0.5 ? 'success' : 'error')}</a>`).join('')}</div>`
        : '<p class="t14 muted">No approved matches yet.</p>'}
    </section>
  </div>`;
}
window.profileBody = profileBody;
})();
