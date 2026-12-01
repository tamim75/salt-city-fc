/* 07 Profile, 08 Admin tools, 15 Edit profile, 16 Settings, 16b Log out, 05 Home cover, 01f Notifications. */
(function () {
'use strict';
const U = UI;
const { esc, ic } = U;
const S = () => Store.state;

const menuRow = (href, icon, tone, label, count) => `<a class="menu-row" href="${href}">${ic(icon, 24, tone)}<span class="grow">${esc(label)}</span>${count ? U.lbl(String(count), 'primary') : ''}${ic('arrow-forward', 20, 'c-primary')}</a>`;
const btnRow = (attr, icon, tone, label) => `<button class="menu-row" ${attr}>${ic(icon, 24, tone)}<span class="grow">${esc(label)}</span>${ic('arrow-forward', 20, 'c-primary')}</button>`;

function adminCounts() {
  const results = S().matches.filter((m) => m.status === 'admin' || (m.status === 'waiting' && (U.nightById(m.night_id) || {}).status !== 'live'));
  const noms = S().nominations.filter((v) => v.status === 'passed');
  const reports = S().reports.filter((r) => r.status === 'open' && U.matchById(r.match_id));
  return { results, noms, reports };
}

/* 07 Profile */
Screens.add('profile', () => {
  Actions.settleNominations();
  const me = U.me();
  const c = adminCounts();
  const toVote = S().nominations.filter((v) => v.status === 'open' && !(Store.me in (v.votes || {}))).length;
  const unread = S().notifications.filter((n) => n.to === Store.me && !n.read).length;
  const body = profileBody(me, '', '');
  // Swap the centred member header for the design's left-aligned profile header.
  const pairs = U.pairStats().filter((s) => s.ids.includes(me.id));
  const head = `<div class="pf-head">${U.av(me.id, 64, 'color')}
      <div class="grow stack gap-8"><p class="t20 w7 lh30 ellipsis">${esc(me.name)}</p><div class="row gap-8">${U.lbl(me.role === 'admin' ? 'Admin' : 'Member', 'primary')}${pairs[0] ? U.lbl(`Best pair #${pairs[0].rank}`, 'success') : ''}</div></div>
      <a class="btn btn-sm btn-outline" href="#/profile/edit">Edit</a></div>`;
  const html = body
    .replace(/<div class="stack gap-12" style="align-items:center">[\s\S]*?<\/div>\s*<\/div>/, head)
    .replace('<h2 class="t17 w7 lh26">Partners</h2>', '<h2 class="t17 w7 lh26">My partners</h2>')
    .replace(/<\/div>\s*$/, `
    <section class="stack gap-12"><h2 class="t17 w7 lh26">Squad</h2><div class="menu">
      ${menuRow('#/squad', 'users-group', 'c-primary-main', 'Members', S().players.filter((p) => p.active !== false).length)}
      ${menuRow('#/squad?tab=nominations', 'user-add', 'muted', 'Vote on nominations', toVote)}
      ${menuRow('#/nights', 'calendar', 'muted', 'Past match nights')}
    </div></section>
    ${U.isAdmin() ? `<section class="stack gap-12"><div class="row gap-8"><h2 class="t17 w7 lh26 grow">Admin</h2>${U.lbl('Only admins see this', 'primary')}</div><div class="menu">
      ${menuRow('#/admin?s=results', 'bill-list', 'c-warning-main', 'Results to approve', c.results.length)}
      ${menuRow('#/admin?s=members', 'user-add', 'c-success-main', 'Approve new members', c.noms.length)}
      ${menuRow('#/admin?s=reports', 'flag', 'c-error', 'Reported results', c.reports.length)}
      ${menuRow('#/admin?s=manage', 'users-group', 'c-primary-main', 'Manage members')}
    </div></section>` : ''}
    <div class="menu">
      ${menuRow('#/notifications', 'bell', 'muted', 'Notifications', unread)}
      ${menuRow('#/settings', 'settings', 'muted', 'Settings')}
      ${btnRow('data-logout', 'close-circle', 'muted', 'Log out')}
    </div>
  </div>`);
  return { html, nav: 'profile', title: 'Profile', mount(root) { root.querySelector('[data-logout]').onclick = logoutDialog; } };
});

/* 16b Log out */
function logoutDialog() {
  const m = U.modal(`<div class="stack gap-16">
    <h3 class="t20 w7 lh30">Log out?</h3>
    <p class="muted t14 lh22">You'll need your squad email${U.me().has_password ? ' and password' : ''} to sign back in.</p>
    <div class="stack gap-8" style="margin-top:8px"><button class="btn btn-block btn-danger" data-yes>Log out</button><button class="btn btn-block btn-text w7 cancel" data-close>Cancel</button></div>
  </div>`, { dialog: true, noFocus: true });
  m.querySelector('[data-yes]').onclick = async () => { m.close(); await Auth.signOut(); App.go('signin', true); };
}

/* 08 Admin tools */
Screens.add('admin', (p, query) => {
  if (!U.isAdmin()) return { redirect: 'profile' };
  Actions.settleNominations();
  const c = adminCounts();
  const members = S().players.filter((x) => x.active !== false).sort((a, b) => a.name.localeCompare(b.name));
  const nightTxt = (m) => { const n = U.nightById(m.night_id); return n ? `${U.DAY[new Date(n.started_at).getDay()]} night` : ''; };
  const resCard = (m) => {
    const host = U.currentHost(U.nightById(m.night_id));
    const why = m.status === 'admin' && U.played(m, host) ? 'The host played in this match' : 'Still waiting when the night ended';
    const canAct = !U.played(m, Store.me) || S().players.filter((x) => x.role === 'admin' && x.active !== false).length === 1;
    return `<section class="ad-card">
      <a class="row gap-12" href="#/match/${m.id}"><div class="grow stack gap-4"><p class="t15 w7 ellipsis">${esc(U.pairName(m.a))}</p><p class="t15 w6 muted ellipsis">${esc(U.pairName(m.b))}</p></div>
        <div class="nm-res"><b>${m.ga} : ${m.gb}</b>${U.lbl('Waiting', 'warning')}</div></a>
      <p class="t12 muted">${esc(why)} · ${esc(nightTxt(m))}</p>
      ${canAct ? `<div class="row gap-12"><button class="btn btn-outline grow" data-rj="${m.id}">Reject</button><button class="btn btn-primary grow" data-ok="${m.id}">Approve</button></div>` : '<p class="t12 muted">You played in this one, so another admin approves it.</p>'}
    </section>`;
  };
  const nomCard = (v) => {
    const r = Actions.nominationResult(v);
    const pv = Math.round((r.voted / r.total) * 100), py = r.voted ? Math.round((r.yes / r.voted) * 100) : 0;
    return `<section class="ad-card">
      <div class="row gap-12"><span class="av av-40 nom-av">${esc(v.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase())}</span>
        <div class="grow stack gap-4"><p class="t15 w7 ellipsis">${esc(v.name)}</p><p class="t12 muted">${r.voted} of ${r.total} voted (${pv}%) · ${r.yes} Yes (${py}%)</p></div></div>
      <div>${U.lbl(`Passed · ${pv}% voted · ${py}% Yes`, 'success')}</div>
      <div class="row gap-12"><button class="btn btn-outline grow" data-nrj="${v.id}">Reject</button><button class="btn btn-primary grow" data-nok="${v.id}">Approve &amp; invite</button></div>
    </section>`;
  };
  const repCard = (r) => {
    const m = U.matchById(r.match_id);
    return `<section class="ad-card">
      <a class="row gap-12" href="#/match/${m.id}"><div class="grow stack gap-4"><p class="t15 w7 ellipsis">${esc(U.pairName(m.a))}</p><p class="t15 w6 muted ellipsis">${esc(U.pairName(m.b))}</p></div><div class="nm-res"><b>${m.ga} : ${m.gb}</b>${U.lbl('Reported', 'error')}</div></a>
      <p class="t13">${esc(U.short(r.by))}: "${esc(r.reason)}${r.note ? '. ' + esc(r.note) : ''}"</p>
      <div class="row gap-12"><button class="btn btn-outline grow" data-dis="${r.id}">Dismiss</button><a class="btn btn-primary grow" href="#/edit/${m.id}">Fix result</a></div>
    </section>`;
  };
  const night = U.liveNight();
  const html = `<div class="page admin">
    ${U.topBar('Admin tools')}
    <div class="ns-stats ad-stats">
      <a href="#/admin?s=manage">${ic('users-group', 24, 'c-primary-main')}<b>${members.length}</b><span>Members</span></a>
      <a href="#/admin?s=members">${ic('user-add', 24, 'c-warning-main')}<b>${c.noms.length}</b><span>To approve</span></a>
      <a href="#/admin?s=reports">${ic('flag', 24, 'c-error')}<b>${c.reports.length}</b><span>Reports</span></a>
    </div>
    <section class="stack gap-12" id="s-results"><div class="row gap-8"><h2 class="t17 w7 lh26 grow">Results to approve</h2>${c.results.length ? U.lbl(String(c.results.length), 'warning') : ''}</div>
      ${c.results.length ? c.results.map(resCard).join('') : '<p class="t14 muted">Nothing to check right now.</p>'}</section>
    <section class="stack gap-12" id="s-members"><h2 class="t17 w7 lh26">Approve new members</h2>
      ${c.noms.length ? c.noms.map(nomCard).join('') : '<p class="t14 muted">No one is waiting. Players show up here after passing the squad vote.</p>'}</section>
    <section class="stack gap-12" id="s-reports"><h2 class="t17 w7 lh26">Reported results</h2>
      ${c.reports.length ? c.reports.map(repCard).join('') : '<p class="t14 muted">No reports.</p>'}</section>
    ${night ? `<section class="stack gap-12"><h2 class="t17 w7 lh26">Tonight's host</h2><div class="host-card">${U.av(U.currentHost(night), 48, 'color')}<div class="grow"><p class="t17 w7">${esc(U.player(U.currentHost(night)).name)}</p></div><a class="btn btn-sm btn-outline" href="#/night">Change host</a></div></section>` : ''}
    <section class="stack gap-12" id="s-manage"><div class="row gap-8"><h2 class="t17 w7 lh26 grow">Manage members</h2><button class="btn btn-sm btn-outline" data-guest>${ic('add', 18)}Add guest</button><button class="btn btn-sm btn-soft" data-add>${ic('add', 18)}Add member</button></div>
      <div class="mem-list">${members.map((x) => `<button class="mem-row" data-mm="${x.id}" style="width:100%;text-align:left">${U.av(x.id, 40, 'color')}
        <div class="grow stack gap-4"><div class="row gap-8"><p class="t15 w7 ellipsis">${esc(x.name)}</p>${x.role === 'admin' ? U.lbl('Admin', 'primary') : x.role === 'guest' ? U.lbl('Guest', 'warning') : ''}</div><p class="t12 muted ellipsis">${esc(x.role === 'guest' ? 'Guest player' : x.email || 'No email yet')}</p></div>${ic('arrow-forward', 20, 'c-primary')}</button>`).join('')}</div>
    </section>
  </div>`;
  return {
    html, nav: 'profile', title: 'Admin tools',
    mount(root) {
      if (query && query.s) setTimeout(() => { const el = root.querySelector('#s-' + query.s); if (el) el.scrollIntoView({ block: 'start' }); }, 30);
      root.querySelectorAll('[data-ok]').forEach((b) => b.onclick = () => Actions.approve(b.dataset.ok));
      root.querySelectorAll('[data-rj]').forEach((b) => b.onclick = () => rejectSheet(U.matchById(b.dataset.rj)));
      root.querySelectorAll('[data-dis]').forEach((b) => b.onclick = async () => { await Actions.dismissReport(b.dataset.dis); U.toast('Report dismissed'); });
      root.querySelectorAll('[data-nrj]').forEach((b) => b.onclick = async () => {
        if (await U.confirmBox({ title: 'Reject this player?', text: 'They will not join the squad. Members can nominate them again later.', yes: 'Reject', danger: true })) await Actions.rejectNomination(b.dataset.nrj);
      });
      root.querySelectorAll('[data-nok]').forEach((b) => b.onclick = () => { const v = S().nominations.find((x) => x.id === b.dataset.nok); memberSheet({ name: v.name, email: v.email.includes('@') ? v.email : '', nom: v }); });
      root.querySelector('[data-add]').onclick = () => memberSheet({});
      root.querySelector('[data-guest]').onclick = () => guestSheet();
      root.querySelectorAll('[data-mm]').forEach((b) => b.onclick = () => manageSheet(U.player(b.dataset.mm)));
    },
  };
});

/* Add a member (from a passed nomination or directly). The email is what they sign in with. */
/* Add a guest: name only, shown with a Guest tag to everyone. */
function guestSheet() {
  const m = U.modal(`<div class="stack gap-8"><h3>Add guest</h3><p class="t14 muted lh22">Guests play by name only. Everyone sees a Guest tag next to them.</p></div>
    <form class="stack gap-16" data-f novalidate>
      ${TF({ name: 'name', label: 'Guest name' })}
      <p class="tf-help err" data-err hidden></p>
      <button class="btn btn-block btn-primary" type="submit">Add guest</button>
    </form>`);
  wireFields(m);
  const f = m.querySelector('[data-f]'); const err = m.querySelector('[data-err]');
  f.onsubmit = async (e) => {
    e.preventDefault();
    const n = f.name.value.trim();
    if (n.length < 2) { err.hidden = false; err.textContent = 'Add a name.'; return; }
    try { await Actions.addMember({ name: n, email: '', guest: true }); m.close(); U.toast(`${n.split(' ')[0]} added as a guest`); }
    catch (x) { err.hidden = false; err.textContent = 'Couldn\'t add the guest. Try again.'; }
  };
}

function memberSheet({ name, email, nom }) {
  const m = U.modal(`<div class="stack gap-8"><h3>${nom ? 'Approve and invite' : 'Add member'}</h3><p class="t14 muted lh22">They sign in with this email. Leave it empty to add them by name only. They can't sign in until you add an email.</p></div>
    <form class="stack gap-16" data-f novalidate>
      ${TF({ name: 'name', label: 'Full name', value: name || '' })}
      ${TF({ name: 'email', label: 'Email (optional)', type: 'email', mode: 'email', value: email || '' })}
      <p class="tf-help err" data-err hidden></p>
      <button class="btn btn-block btn-primary" type="submit">${nom ? 'Approve &amp; invite' : 'Add to squad'}</button>
    </form>`, { noFocus: !!name });
  wireFields(m);
  const f = m.querySelector('[data-f]'); const err = m.querySelector('[data-err]');
  f.onsubmit = async (e) => {
    e.preventDefault();
    const n = f.name.value.trim(), em = f.email.value.trim().toLowerCase();
    if (n.length < 2) { err.hidden = false; err.textContent = 'Add their full name.'; return; }
    if (em && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) { err.hidden = false; err.textContent = 'Add a valid email address.'; return; }
    try { await Actions.addMember({ ...(nom || {}), name: n, email: em }); m.close(); U.toast(em ? `${n.split(' ')[0]} can now sign in with ${em}` : `${n.split(' ')[0]} added to the squad`); }
    catch (x) { err.hidden = false; err.textContent = x.message || "Couldn't add them. Try again."; }
  };
}

function manageSheet(p) {
  const isMe = p.id === Store.me;
  const m = U.modal(`<div class="row gap-16">${U.av(p.id, 48, 'color')}<div class="grow stack gap-4"><h3 class="ellipsis">${esc(p.name)}</h3><p class="t13 muted ellipsis">${esc(p.email || '')}</p></div></div>
    <form class="stack gap-16" data-f novalidate>
      ${TF({ name: 'name', label: 'Full name', value: p.name })}
      ${TF({ name: 'email', label: 'Sign-in email', type: 'email', mode: 'email', value: p.email || '' })}
      <label class="row gap-12"><span class="grow t15 w6">Admin</span><span class="switch"><input type="checkbox" name="admin"${p.role === 'admin' ? ' checked' : ''}${isMe ? ' disabled' : ''}><i></i></span></label>
      <p class="tf-help err" data-err hidden></p>
      <button class="btn btn-block btn-primary" type="submit">Save</button>
    </form>
    ${isMe ? '' : '<button class="btn btn-block btn-text danger w7" style="height:36px" data-rm>Remove from squad</button>'}`, { noFocus: true });
  wireFields(m);
  const f = m.querySelector('[data-f]'); const err = m.querySelector('[data-err]');
  f.onsubmit = async (e) => {
    e.preventDefault();
    const name = f.name.value.trim(), email = f.email.value.trim().toLowerCase();
    const guest = p.role === 'guest' && !email;
    if (name.length < 2 || (!guest && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) { err.hidden = false; err.textContent = 'Add a name and a valid email.'; return; }
    if (S().players.some((x) => x.id !== p.id && x.active !== false && (x.email || '').toLowerCase() === email)) { err.hidden = false; err.textContent = 'That email belongs to another member.'; return; }
    const w = name.split(/\s+/);
    await Actions.updateMember(p.id, { name, short: p.name === name ? p.short : w[0], initials: (w[0][0] + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase(), email, role: f.admin.checked ? 'admin' : guest ? 'guest' : 'member' });
    m.close(); U.toast('Saved');
  };
  const rm = m.querySelector('[data-rm]');
  if (rm) rm.onclick = async () => {
    m.close();
    if (await U.confirmBox({ title: `Remove ${p.short}?`, text: 'They can no longer sign in. Their matches stay on the leaderboard.', yes: 'Remove', danger: true })) { await Actions.removeMember(p.id); U.toast(`${p.short} was removed`); }
  };
}

/* 15 Edit profile */
Screens.add('profile/edit', () => {
  const me = U.me();
  let photo = me.photo || null;
  const html = `<div class="page has-bar">
    ${U.topBar('Edit profile')}
    <div class="stack gap-16" style="align-items:center">
      <span data-av>${U.av(me.id, 80, 'color')}</span>
      <label class="btn btn-sm btn-text w7" style="font-size:14px">Change photo<input type="file" accept="image/*" hidden data-file></label>
    </div>
    <form class="stack gap-16" data-f novalidate>
      ${TF({ name: 'name', label: 'Name', value: me.name })}
      ${TF({ name: 'ign', label: 'In-game name', value: me.ign || '' })}
    </form>
    <div class="bar"><button class="btn btn-block btn-primary" data-save>Save</button></div>
  </div>`;
  return {
    html, nav: false, title: 'Edit profile',
    mount(root) {
      wireFields(root);
      root.querySelector('[data-file]').onchange = async (e) => {
        const file = e.target.files[0]; if (!file) return;
        try {
          const small = await compressImage(file);
          photo = Store.live ? await Store.upload(dataUrlToFile(small), 'avatars') : small;
          root.querySelector('[data-av]').innerHTML = `<span class="av av-80"><img src="${esc(photo)}" alt=""></span>`;
        } catch (x) { console.error(x); U.toast("Couldn't use that photo. Try another."); }
      };
      root.querySelector('[data-save]').onclick = async () => {
        const f = root.querySelector('[data-f]');
        const name = f.name.value.trim(); if (name.length < 2) { U.toast('Add your name'); return; }
        const w = name.split(/\s+/);
        const btn = root.querySelector('[data-save]'); btn.disabled = true;
        try {
          await Actions.updateProfile({ name, short: w[0], initials: (w[0][0] + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase(), ign: f.ign.value.trim(), photo });
          U.toast('Profile saved'); App.back();
        } catch (x) { console.error(x); U.toast("Couldn't save your profile. Try again."); btn.disabled = false; }
      };
    },
  };
});

/* 16 Settings */
const PREFS = [['night', 'Match nights starting'], ['approve', 'Results to approve (host)'], ['social', 'Comments and reactions'], ['host', 'Host requests'], ['nominations', 'New nominations']];
Screens.add('settings', () => {
  const me = U.me(); const prefs = me.prefs || {};
  const theme = Theme.get();
  const html = `<div class="page no-nav settings">
    ${U.topBar('Settings')}
    <section class="stack gap-12"><h2 class="t17 w7 lh26">Notifications</h2><div class="menu">
      ${PREFS.map(([k, t]) => `<label class="menu-row set-row"><span class="grow">${t}</span><span class="switch"><input type="checkbox" data-pref="${k}"${prefs[k] === false ? '' : ' checked'}><i></i></span></label>`).join('')}
    </div></section>
    <section class="stack gap-12"><h2 class="t17 w7 lh26">Home</h2><div class="menu">
      ${menuRow('#/cover', 'gallery-add', 'muted', 'Home cover photo')}
    </div></section>
    <section class="stack gap-12"><h2 class="t17 w7 lh26">Appearance</h2>
      <div class="wrap-chips">${[['system', 'Same as device'], ['light', 'Light'], ['dark', 'Dark']].map(([k, t]) => `<button class="chip-o${theme === k ? ' on' : ''}" data-theme="${k}" aria-pressed="${theme === k}">${t}</button>`).join('')}</div>
    </section>
    <section class="stack gap-12"><h2 class="t17 w7 lh26">Account</h2><div class="menu">
      ${menuRow('#/profile/edit', 'user-rounded', 'muted', 'Edit profile')}
      ${btnRow('data-pw', 'shield-check', 'muted', me.has_password ? 'Change password' : 'Add a password')}
      ${btnRow('data-logout', 'close-circle', 'muted', 'Log out')}
    </div></section>
  </div>`;
  return {
    html, nav: false, title: 'Settings',
    mount(root) {
      root.querySelectorAll('[data-pref]').forEach((i) => i.onchange = async () => {
        await Actions.updateProfile({ prefs: { ...(U.me().prefs || {}), [i.dataset.pref]: i.checked } });
      });
      root.querySelectorAll('[data-theme]').forEach((b) => b.onclick = () => { Theme.set(b.dataset.theme); App.rerender(); });
      root.querySelector('[data-pw]').onclick = () => passwordPrompt(true);
      root.querySelector('[data-logout]').onclick = logoutDialog;
    },
  };
});

/* 05 Home cover. Personal: only you see it. */
const COVERS = ['assets/img/hero.jpg', 'assets/img/cover-neon.jpg', 'assets/img/cover-stadium.jpg'];
Screens.add('cover', () => {
  const me = U.me();
  let pick = me.cover || COVERS[0];
  let custom = me.cover && !COVERS.includes(me.cover) ? me.cover : null;
  const night = U.liveNight();
  const h = Store.now().getHours();
  const greet = `GOOD ${h >= 5 && h < 12 ? 'MORNING' : h >= 12 && h < 17 ? 'AFTERNOON' : 'EVENING'}, ${me.short.toUpperCase()}`;
  const grid = () => `<label class="cv-tile cv-up">${ic('gallery-add', 28, 'c-primary')}<span>Upload</span><input type="file" accept="image/*" hidden data-file></label>
    ${(custom ? [custom] : []).concat(COVERS).map((u) => `<button class="cv-tile${u === pick ? ' on' : ''}" data-pick="${esc(u)}" aria-pressed="${u === pick}" aria-label="Use this photo"><img src="${esc(u)}" alt="">${u === pick ? `<i class="cv-check">${ic('checkmark', 16)}</i>` : ''}</button>`).join('')}`;
  const html = `<div class="page has-bar cover">
    ${U.topBar('Home cover')}
    <div class="cv-preview" data-prev style="background-image:url('${esc(pick)}')"><span class="cv-tag">PREVIEW</span><div class="cv-text"><p>${esc(greet)}</p><h2>${night ? 'Match night is live' : 'Ready for a match?'}</h2></div></div>
    <p class="t13 muted">Pick a photo for your Home screen. Only you will see it.</p>
    <h2 class="t20 w7 lh30">Photos</h2>
    <div class="cv-grid" data-grid>${grid()}</div>
    <div class="bar"><button class="btn btn-lg btn-block btn-primary" data-save>Save cover</button><button class="btn btn-block btn-text w7 cancel" data-reset>Reset to default</button></div>
  </div>`;
  return {
    html, nav: false, title: 'Home cover',
    mount(root) {
      const bind = () => {
        root.querySelectorAll('[data-pick]').forEach((b) => b.onclick = () => { pick = b.dataset.pick; root.querySelector('[data-prev]').style.backgroundImage = `url('${pick}')`; root.querySelector('[data-grid]').innerHTML = grid(); bind(); });
        root.querySelector('[data-file]').onchange = async (e) => {
          const file = e.target.files[0]; if (!file) return;
          try { const small = await compressImage(file); custom = Store.live ? await Store.upload(dataUrlToFile(small), 'covers') : small; pick = custom; root.querySelector('[data-prev]').style.backgroundImage = `url('${pick}')`; root.querySelector('[data-grid]').innerHTML = grid(); bind(); }
          catch (x) { console.error(x); U.toast("Couldn't use that photo. Try another."); }
        };
      };
      bind();
      root.querySelector('[data-save]').onclick = async () => { await Actions.updateProfile({ cover: pick === COVERS[0] ? null : pick }); U.toast('Cover saved'); App.go('home'); };
      root.querySelector('[data-reset]').onclick = async () => { await Actions.updateProfile({ cover: null }); U.toast('Back to the default cover'); App.go('home'); };
    },
  };
});

/* 01f Notifications */
Screens.add('notifications', () => {
  const list = S().notifications.filter((n) => n.to === Store.me).sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 60);
  const fresh = list.filter((n) => !n.read), old = list.filter((n) => n.read);
  const action = (n) => {
    if (n.kind === 'approve') { const m = U.matchById(n.ref); return m && Actions.canApprove(m) ? `<button class="btn btn-sm btn-soft" data-review="${m.id}">Review</button>` : ''; }
    if (n.kind === 'hostreq') { const r = S().host_requests.find((x) => x.id === n.ref); return r && r.status === 'open' && !r.agrees.includes(Store.me) && r.by !== Store.me ? `<button class="btn btn-sm btn-soft" data-agree="${r.id}">Agree</button>` : ''; }
    if (n.kind === 'vote') { const v = S().nominations.find((x) => x.id === n.ref); return v && v.status === 'open' && !(Store.me in (v.votes || {})) ? `<a class="btn btn-sm btn-soft" href="#/squad?tab=nominations">Vote</a>` : ''; }
    return '';
  };
  const href = (n) => ({ approve: 'match/', approved: 'match/', rejected: 'match/', edited: 'match/', logged: 'match/', comment: 'match/', mention: 'match/', report: 'match/', admin: U.matchById(n.ref) ? 'match/' : 'admin?s=results&', night: 'night', host: 'night', hostreq: 'night', vote: 'squad?tab=nominations', nomination: 'admin?s=members', member: 'squad' }[n.kind]);
  const item = (n) => {
    const h = href(n); const to = !h ? '' : h.endsWith('/') ? h + n.ref : h;
    return `<div class="nt-item${n.read ? '' : ' new'}" data-nid="${n.id}" ${to ? `data-go="${esc(to)}"` : ''}>${U.av(n.from || n.to, 40)}
      <div class="grow stack gap-4"><p class="t15 w7">${esc(n.title || n.text || '')}</p>${n.body ? `<p class="t13 muted">${esc(n.body)}</p>` : ''}<p class="t12 c-disabled">${esc(U.ago(n.at) === 'just now' ? 'Just now' : U.dayDiff(n.at) === 1 ? 'Yesterday' : U.ago(n.at).replace('m', ' min').replace('h', ' h').replace('d', ' days'))}</p>
      ${action(n) ? `<div class="nt-act">${action(n)}</div>` : ''}</div>${n.read ? '' : '<i class="nt-dot" aria-label="Unread"></i>'}</div>`;
  };
  const html = `<div class="page no-nav">
    ${U.topBar('Notifications', { right: fresh.length ? '<button class="act" data-all>Mark all read</button>' : '' })}
    ${fresh.length ? `<section class="stack gap-12"><p class="group-label">New</p><div class="nt-list">${fresh.map(item).join('')}</div></section>` : ''}
    ${old.length ? `<section class="stack gap-12"><p class="group-label">Earlier</p><div class="nt-list">${old.map(item).join('')}</div></section>` : ''}
    ${list.length ? '' : `<div class="card lb-empty"><span class="nr-art">${ic('bell', 40)}</span><p class="t17 w7">You're all caught up</p><p class="t13 muted lh20">Match nights, results to approve and votes show up here.</p></div>`}
  </div>`;
  return {
    html, nav: false, title: 'Notifications',
    mount(root) {
      const all = root.querySelector('[data-all]'); if (all) all.onclick = () => Actions.markAllRead();
      root.querySelectorAll('[data-nid]').forEach((el) => el.addEventListener('click', () => { const n = S().notifications.find((x) => x.id === el.dataset.nid); if (n && !n.read) Store.put('notifications', { ...n, read: true }); }));
      root.querySelectorAll('[data-review]').forEach((b) => b.onclick = (e) => { e.stopPropagation(); reviewSheet(U.matchById(b.dataset.review)); });
      root.querySelectorAll('[data-agree]').forEach((b) => b.onclick = async (e) => { e.stopPropagation(); await Actions.agreeHost(b.dataset.agree); U.toast('You agreed'); });
    },
  };
});
})();
