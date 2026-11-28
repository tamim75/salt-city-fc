/* 10 Match night (host), 10c (member), 10b Hand over, 09b Start match night, 02d Result sent banner,
   11 Ask to be host, 11b/11c/11d host request states, 13 End match night, 13b Night summary, 13c Past nights. */
(function () {
'use strict';
const U = UI;
const { esc, ic } = U;
const VOTES = () => Actions.VOTES_TO_MOVE_HOST;
const dateLong = (d) => { d = new Date(d); return `${U.DAY[d.getDay()]}, ${d.getDate()} ${U.MON[d.getMonth()]}`; };
const first = (id) => U.player(id).short;

/* Status label on a night match row. live: tonight's view, otherwise the summary wording. */
function rowLabel(m, live) {
  if (m.status === 'approved') return U.lbl(`Approved by ${first(m.approved_by)}`, 'success');
  if (m.status === 'rejected') return U.lbl('Rejected', 'error');
  if (m.status === 'admin') return live ? U.lbl('Admin checks', 'info') : U.lbl('Sent to admin', 'warning');
  return U.lbl('Waiting', 'warning');
}
function nightRow(m, live) {
  return `<button class="nm-row" data-m="${m.id}">
    <div class="grow stack gap-4"><p class="t15 w7 ellipsis">${esc(U.pairName(m.a))}</p><p class="t15 w6 muted ellipsis">${esc(U.pairName(m.b))}</p></div>
    <div class="nm-res"><b>${m.ga} : ${m.gb}</b>${rowLabel(m, live)}</div>
  </button>`;
}
function bindRows(root) {
  root.querySelectorAll('[data-m]').forEach((b) => b.onclick = () => {
    const m = U.matchById(b.dataset.m);
    if (m && Actions.canApprove(m) && m.status === 'waiting' && window.reviewSheet) reviewSheet(m);
    else App.go('match/' + b.dataset.m);
  });
}

function hostSince(n) {
  const h = n.hosts[n.hosts.length - 1];
  const prev = n.hosts[n.hosts.length - 2];
  let s = `Since ${U.t12(h.from)}`;
  if (prev && h.how === 'vote') s += ` · ${VOTES()} members agreed`;
  else if (prev && h.how === 'admin') s += ' · set by the admin';
  else if (prev) s += ` · took over from ${first(prev.player)}`;
  return s;
}

/* 11b / 11c / 11d. One card per open request. */
function requestCard(r, iHost) {
  const mine = r.by === Store.me;
  const agreed = r.agrees.includes(Store.me);
  let action;
  if (mine) action = `<button class="btn btn-md btn-block btn-outline" data-cancel-req="${r.id}">Cancel request</button>`;
  else if (iHost) action = `<button class="btn btn-md btn-block btn-primary" data-give="${r.by}">Hand over to ${esc(first(r.by))}</button>`;
  else if (agreed) action = `<div class="row gap-8">${U.lbl('You agreed', 'success')}<button class="btn-text w7 muted" data-undo="${r.id}">Undo</button></div>`;
  else action = `<button class="btn btn-md btn-block btn-primary" data-agree="${r.id}">Agree</button>`;
  return `<section class="req-card">
    <div class="row gap-12" style="align-items:flex-start">${U.av(r.by, 40, 'color')}
      <div class="grow stack gap-4"><p class="t17 w7 lh26">${mine ? 'You asked to be host' : esc(first(r.by)) + ' asked to be host'}</p>
        <div class="row gap-8"><p class="t12 muted grow">Closes when the night ends</p>${U.lbl(`${r.agrees.length} of ${VOTES()} agreed`, 'info')}</div></div>
    </div>
    ${action}
  </section>`;
}

Screens.add('night', () => {
  const n = U.liveNight();
  if (!n) return { redirect: 'nights' };
  const st = Store.state;
  const host = U.currentHost(n);
  const iHost = host === Store.me;
  const ms = U.nightMatches(n.id).filter((m) => m.status !== 'rejected').reverse();
  const approved = ms.filter((m) => m.status === 'approved').length;
  const open = ms.length - approved;
  const waitingHost = ms.filter((m) => m.status === 'waiting').length;
  const approvable = ms.filter((m) => m.status === 'waiting' && Actions.canApprove(m)).length;
  const reqs = st.host_requests.filter((r) => r.night_id === n.id && r.status === 'open');
  const myReq = reqs.find((r) => r.by === Store.me);
  const count = !ms.length ? '' : approved && open ? U.lbl(`${approved} approved · ${open} waiting`, 'success')
    : open ? U.lbl(`${open} waiting`, 'warning') : U.lbl(`${approved} approved`, 'success');

  let action = '';
  if (iHost) action = `<button class="btn btn-sm btn-outline" data-handover>Hand over</button>`;
  else if (U.isAdmin()) action = `<button class="btn btn-sm btn-outline" data-change>Change host</button>`;
  else if (!myReq) action = `<button class="btn btn-sm btn-outline" data-ask>Ask to be host</button>`;

  const sentId = sessionStorage.getItem('scfc-sent');
  const sent = sentId && U.matchById(sentId);
  const banner = sent ? `<div class="alert success banner">${ic('checkmark-circle', 24)}<p class="grow">${sent.status === 'admin' ? 'Result sent to the admin for approval' : `Result sent to ${esc(first(host))} for approval`}</p><button class="x" data-x aria-label="Dismiss">${ic('close', 20)}</button></div>` : '';

  const footer = iHost
    ? `<div class="stack gap-8" style="align-items:center">
        <button class="btn btn-block btn-primary" data-all${approvable ? '' : ' disabled'}>${approvable ? `Approve ${U.plural(approvable, 'match', 'matches')}` : 'Nothing to approve'}</button>
        <p class="t12 muted">Matches you played in go to the admin.</p>
        <button class="btn btn-md btn-text danger w7" style="font-size:14px;height:36px" data-end>End match night</button>
      </div>`
    : `<p class="t12 muted lh18">${waitingHost ? `Waiting for ${esc(first(host))} to approve ${waitingHost} more. ` : ''}Approved matches count on the leaderboard.</p>
       ${U.isAdmin() ? `<button class="btn btn-md btn-text danger w7" style="font-size:14px;height:36px;align-self:center" data-end>End match night</button>` : ''}`;

  const html = `<div class="page night">
    ${U.topBar('Match night', { right: `<a class="act" href="#/nights">Past nights</a>` })}
    ${banner}
    <section class="host-card">${U.av(host, 48, 'color')}
      <div class="grow stack gap-4"><p class="t12 w6 muted">Host tonight</p><p class="t17 w7 lh26 ellipsis">${esc(first(host))}${iHost ? ' (you)' : ''}</p><p class="t12 muted ellipsis">${esc(hostSince(n))}</p></div>
      ${action}
    </section>
    ${reqs.map((r) => requestCard(r, iHost)).join('')}
    <section class="stack gap-12">
      <div class="row gap-8"><h2 class="t17 w7 lh26 grow">Tonight's matches</h2>${count}</div>
      ${ms.length ? `<div class="nm-list">${ms.map((m) => nightRow(m, true)).join('')}</div>`
        : `<div class="nm-list empty-night"><p class="t15 w7">No matches yet</p><p class="t13 muted w6">Play a game, then log the result with the + button.</p></div>`}
    </section>
    ${footer}
  </div>`;
  return {
    html, nav: 'home', title: 'Match night',
    mount(root) {
      bindRows(root);
      const on = (sel, fn) => { const el = root.querySelector(sel); if (el) el.onclick = fn; };
      on('[data-x]', () => { sessionStorage.removeItem('scfc-sent'); root.querySelector('.banner').remove(); });
      on('[data-handover]', () => handOverSheet(n, false));
      on('[data-change]', () => handOverSheet(n, true));
      on('[data-ask]', () => askSheet(host));
      on('[data-end]', () => endDialog(n));
      on('[data-all]', async () => { const k = await Actions.approveAll(); U.toast(`${U.plural(k, 'match', 'matches')} approved`); });
      root.querySelectorAll('[data-agree]').forEach((b) => b.onclick = async () => {
        const r = Store.state.host_requests.find((x) => x.id === b.dataset.agree);
        await Actions.agreeHost(b.dataset.agree);
        if (r && r.agrees.length + 1 >= VOTES()) U.toast(`${first(r.by)} is now the host`);
      });
      root.querySelectorAll('[data-undo]').forEach((b) => b.onclick = () => Actions.withdrawAgree(b.dataset.undo));
      root.querySelectorAll('[data-cancel-req]').forEach((b) => b.onclick = async () => { await Actions.cancelHostRequest(b.dataset.cancelReq); U.toast('Request cancelled'); });
      root.querySelectorAll('[data-give]').forEach((b) => b.onclick = async () => { await Actions.handOver(b.dataset.give); U.toast(`${first(b.dataset.give)} is now the host`); });
      // The "sent" banner shows once.
      return () => sessionStorage.removeItem('scfc-sent');
    },
  };
});

/* 10b Hand over host. admin=true lets the admin pick any member, including the current host's replacement. */
function handOverSheet(n, admin) {
  const host = U.currentHost(n);
  const list = Store.state.players.filter((p) => p.active !== false && p.id !== host)
    .sort((a, b) => (b.id === Store.me) - (a.id === Store.me) || a.name.localeCompare(b.name));
  if (!list.length) { U.toast('No one else in the squad yet'); return; }
  let pick = list[0].id;
  const o = U.modal(`<div class="stack gap-8"><h3>${admin ? 'Change host' : 'Hand over host'}</h3>
      <p class="t14 muted lh22">The new host checks and approves tonight's matches, and can hand it over again any time.</p></div>
    <div class="list radios ho-list">${list.map((p, i) => `<label class="radio ho-row">${U.av(p.id, 40, 'color')}<span class="grow t15 w7 ellipsis">${esc(p.name)}${p.id === Store.me ? ' (you)' : ''}</span><input type="radio" name="h" value="${p.id}"${i ? '' : ' checked'}><i></i></label>`).join('')}</div>
    <button class="btn btn-block btn-primary" data-go>Make ${esc(list[0].short)} the host</button>`, { noFocus: true });
  const btn = o.querySelector('[data-go]');
  o.querySelectorAll('input[name=h]').forEach((r) => r.onchange = () => { pick = r.value; btn.textContent = `Make ${U.player(pick).short} the host`; });
  btn.onclick = async () => {
    o.close();
    if (admin) await Actions.adminSetHost(pick); else await Actions.handOver(pick);
    U.toast(`${U.player(pick).short} is now the host`);
  };
}

/* 11 Ask to be host */
function askSheet(host) {
  const o = U.modal(`<div class="stack gap-8"><h3>Ask to be tonight's host?</h3>
      <p class="t14 muted lh22">Everyone gets a notification. If ${VOTES()} members agree, you become host and ${esc(first(host))} stops being host. The request closes when the night ends.</p></div>
    <div class="stack gap-8"><button class="btn btn-block btn-primary" data-send>Send request</button><button class="btn btn-block btn-text w7 cancel" data-close>Cancel</button></div>`, { noFocus: true });
  o.querySelector('[data-send]').onclick = async () => { o.close(); await Actions.askToHost(); U.toast('Request sent to the squad'); };
}

/* 13 End match night */
function endDialog(n) {
  const left = U.nightMatches(n.id).filter((m) => m.status === 'waiting').length;
  const text = (left ? `${U.plural(left, 'match is', 'matches are')} still waiting. ${left === 1 ? 'It goes' : 'They go'} to the admin when the night ends. ` : '') + 'Nobody can log more results tonight.';
  const m = U.modal(`<div class="stack gap-16">
    <h3 class="t20 w7 lh30">End tonight's match night?</h3>
    <p class="muted t14 lh22">${esc(text)}</p>
    <div class="stack gap-8" style="margin-top:8px"><button class="btn btn-block btn-danger" data-yes>End night</button><button class="btn btn-block btn-text w7 cancel" data-close>Keep playing</button></div>
  </div>`, { dialog: true, noFocus: true });
  m.querySelector('[data-yes]').onclick = async () => { m.close(); await Actions.endNight(); U.toast('Match night ended'); App.go('night/' + n.id, true); };
}

/* 09b Start match night: a dialog over Home. */
function startDialog() {
  const m = U.modal(`<div class="stack gap-16">
    <h3 class="t20 w7 lh30">Start tonight's match night?</h3>
    <p class="muted t14 lh22">You'll be the host. Anyone can log results tonight, and you approve them. You can hand over to someone else any time.</p>
    <div class="stack gap-8" style="margin-top:8px"><button class="btn btn-block btn-primary" data-yes>Start as host</button><button class="btn btn-block btn-text w7 cancel" data-close>Cancel</button></div>
  </div>`, { dialog: true, noFocus: true });
  m.querySelector('[data-yes]').onclick = async () => { m.close(); await Actions.startNight(); App.go('night'); };
}
window.startNightDialog = startDialog;
Screens.add('night/start', () => {
  if (U.liveNight()) return { redirect: 'night' };
  setTimeout(startDialog, 50);
  return { redirect: 'home' };
});

/* 13b Night summary */
Screens.add('night/:id', ({ id }) => {
  const n = U.nightById(id);
  if (!n) return { redirect: 'nights' };
  if (n.status === 'live') return { redirect: 'night' };
  const ms = U.nightMatches(id).slice().reverse();
  const approved = ms.filter((m) => m.status === 'approved').length;
  const admin = ms.filter((m) => m.status === 'admin').length;
  const html = `<div class="page no-nav">
    ${U.topBar(dateLong(n.started_at))}
    <section class="stack gap-12"><h2 class="t17 w7 lh26">Hosts</h2>
      <div class="nm-list">${n.hosts.map((h) => `<div class="ns-host">${U.av(h.player, 40, 'color')}<div class="grow stack gap-4"><p class="t15 w7 ellipsis">${esc(U.player(h.player).name)}</p><p class="t12 muted">${U.t12(h.from)} to ${h.to ? U.t12(h.to) : 'now'}</p></div></div>`).join('')}</div>
    </section>
    <div class="ns-stats">
      <div><b>${ms.length}</b><span>Played</span></div>
      <div><b class="c-success-main">${approved}</b><span>Approved</span></div>
      <div><b class="c-warning-main">${admin}</b><span>Sent to admin</span></div>
    </div>
    <section class="stack gap-12"><h2 class="t17 w7 lh26">Matches</h2>
      ${ms.length ? `<div class="nm-list">${ms.map((m) => nightRow(m, false)).join('')}</div>` : '<p class="t14 muted">No matches were logged this night.</p>'}
    </section>
  </div>`;
  return { html, nav: false, title: dateLong(n.started_at), mount: bindRows };
});

/* 13c Past match nights */
Screens.add('nights', () => {
  const list = Store.state.nights.filter((n) => n.status === 'ended').sort((a, b) => new Date(b.started_at) - new Date(a.started_at));
  const row = (n) => {
    const ms = U.nightMatches(n.id);
    const ap = ms.filter((m) => m.status === 'approved').length;
    const ad = ms.filter((m) => m.status === 'admin').length;
    const rj = ms.filter((m) => m.status === 'rejected').length;
    const hosts = [...new Set(n.hosts.map((h) => h.player))].map(first).join(', then ');
    const bits = [`${ms.length} played`, `${ap} approved`].concat(ad ? `${ad} to admin` : [], rj ? `${rj} rejected` : []);
    return `<a class="pn-row" href="#/night/${n.id}"><div class="grow stack gap-4"><p class="t17 w7 lh26">${dateLong(n.started_at)}</p><p class="t13 w6">Host: ${esc(hosts)}</p><p class="t12 muted">${bits.join(' · ')}</p></div>${ic('arrow-forward', 20, 'c-primary')}</a>`;
  };
  const html = `<div class="page no-nav">
    ${U.topBar('Past match nights')}
    <p class="t14 muted lh22">Everyone can see who hosted and what they approved.</p>
    ${list.length ? `<div class="nm-list">${list.map(row).join('')}</div>` : '<div class="empty"><h3>No past match nights</h3><p>When a match night ends, it shows up here.</p></div>'}
  </div>`;
  return { html, nav: false, title: 'Past match nights' };
});
})();
