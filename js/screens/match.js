/* 03 Match detail (approved / waiting), 12 Review match sheet, 12b Reject sheet, 18 Report sheet, 18b Admin edit result. */
(function () {
'use strict';
const U = UI;
const { esc, ic } = U;
const EMOJI = ['🔥', '⚽', '😂', '😤'];
const REASONS = ['Wrong score', 'Wrong players', "Match didn't happen", "Proof doesn't match"];

function statusLine(m) {
  const by = m.approved_by ? U.player(m.approved_by).short : '';
  if (m.status === 'approved') return U.lbl(m.approved_via === 'admin' ? `Approved by admin ${by}` : `Approved by host ${by}`, 'success');
  if (m.status === 'rejected') return U.lbl(`Rejected by ${by}`, 'error');
  if (m.status === 'admin') return U.lbl('Waiting for the admin to check', 'info');
  const n = U.nightById(m.night_id);
  return U.lbl(`Waiting for host ${U.player(U.currentHost(n)).short} to approve`, 'warning');
}

function resultCard(m) {
  const w = U.winner(m);
  const res = (side) => (!w ? U.lbl('DRAW') : w === side ? U.lbl('WIN', 'success') : U.lbl('LOSS'));
  const pending = m.status !== 'approved';
  return `<section class="card md-card">
    ${statusLine(m)}
    <div class="md-row">
      <div class="md-side"><div class="nc-pair" style="width:110px">${U.avs(m.a)}<p class="w7">${esc(U.pairName(m.a))}</p></div>${res('a')}</div>
      <p class="md-score${pending ? ' pending' : ''}">${m.ga} : ${m.gb}</p>
      <div class="md-side"><div class="nc-pair" style="width:110px">${U.avs(m.b)}<p class="w7">${esc(U.pairName(m.b))}</p></div>${res('b')}</div>
    </div>
    <p class="t13 muted w6 center">${U.dayName(m.at)} · ${U.t12(m.at)} · logged by ${esc(U.short(m.logged_by))}</p>
    ${m.reject_reason ? `<p class="t13 c-error w6 center">Reason: ${esc(m.reject_reason)}</p>` : ''}
    ${m.edit_note ? `<p class="t13 muted w6 center">Fixed by admin: ${esc(m.edit_note)}</p>` : ''}
  </section>`;
}

Screens.add('match/:id', ({ id }) => {
  const m = U.matchById(id);
  if (!m) return { html: `<div class="page">${U.topBar('Match')}<div class="empty"><h3>Match not found</h3><p>It may have been removed by the admin.</p></div></div>`, nav: 'matches' };
  const st = Store.state;
  const comments = st.comments.filter((c) => c.match_id === id).sort((a, b) => new Date(a.at) - new Date(b.at));
  const reacts = EMOJI.map((e) => { const rs = st.reactions.filter((r) => r.match_id === id && r.emoji === e); return { e, n: rs.length, mine: rs.some((r) => r.by === Store.me) }; });
  const canAct = Actions.canApprove(m);
  const right = U.isAdmin() && m.status !== 'rejected' ? `<a class="act" href="#/edit/${m.id}">Edit</a>` : `<button class="act danger" data-report>Report</button>`;
  const html = `<div class="page has-bar md">
    ${U.topBar(U.matchTitle(m) + (U.dayDiff(m.at) ? ' · ' + U.dm(m.at) : ''), { right })}
    ${resultCard(m)}
    ${canAct ? `<div class="row gap-12"><button class="btn btn-outline grow" data-reject>Reject</button><button class="btn btn-primary grow" data-approve>Approve</button></div>` : ''}
    <section class="stack gap-12"><h2 class="t17 w7 lh26">Proof</h2>
      ${m.proof ? `<button class="md-proof" data-zoom aria-label="Open proof photo"><img src="${esc(m.proof)}" alt="Final score screenshot" loading="lazy"></button>` : `<div class="md-proof none">${ic('cloud-upload', 40)}<span>No proof photo</span></div>`}
    </section>
    <div class="row gap-8">${reacts.map((r) => `<button class="chip-o react${r.mine ? ' on' : ''}" data-react="${r.e}" aria-pressed="${r.mine}">${r.e} ${r.n}</button>`).join('')}</div>
    <section class="stack gap-12">
      <div class="row gap-8"><h2 class="t17 w7 lh26 grow">Comments (${comments.length})</h2><span class="t12 w6 c-disabled">Wrong score? Tap Report.</span></div>
      ${comments.length ? `<div class="card-16 md-comments">${comments.map((c) => `<div class="row gap-12" style="align-items:flex-start">${U.av(c.by, 32)}<div class="grow stack gap-4"><p><b class="t14 w7">${esc(U.short(c.by))}</b> <span class="t12 w6 c-disabled">${U.ago(c.at)}</span></p><p class="t14">${esc(c.text)}</p></div></div>`).join('')}</div>` : `<p class="t14 muted">No comments yet. Say something nice. Or not.</p>`}
    </section>
    <form class="bar md-bar" data-cform><label class="tf md-input"><input name="c" placeholder="Add a comment" autocomplete="off" maxlength="300" aria-label="Add a comment"></label><button class="btn btn-md btn-primary" type="submit">Send</button></form>
  </div>`;
  return {
    html, nav: false, title: U.matchTitle(m),
    mount(root) {
      root.querySelectorAll('[data-react]').forEach((b) => b.onclick = () => Actions.react(id, b.dataset.react));
      const f = root.querySelector('[data-cform]');
      f.onsubmit = async (e) => { e.preventDefault(); const v = f.c.value.trim(); if (!v) return; f.c.value = ''; f.c.blur(); await Actions.comment(id, v); };
      const rp = root.querySelector('[data-report]'); if (rp) rp.onclick = () => reportSheet(m);
      const ap = root.querySelector('[data-approve]'); if (ap) ap.onclick = () => Actions.approve(id);
      const rj = root.querySelector('[data-reject]'); if (rj) rj.onclick = () => rejectSheet(m);
      const z = root.querySelector('[data-zoom]'); if (z) z.onclick = () => { const o = U.modal(`<img src="${esc(m.proof)}" alt="Proof" style="width:100%;border-radius:12px"><button class="btn btn-block btn-outline" data-close>Close</button>`, { noFocus: true }); void o; };
    },
  };
});

/* 12 Review match (host) */
function reviewSheet(m) {
  const o = U.modal(`<h3>Review match</h3>
    <div class="stack gap-8">
      <div class="row"><p class="grow t15 w7">${esc(U.pairName(m.a))}</p><b class="t17 w8">${m.ga} : ${m.gb}</b></div>
      <div class="row"><p class="grow t15 muted">${esc(U.pairName(m.b))}</p>${U.statusLabel(m)}</div>
      <p class="t12 muted" style="margin-top:8px">Logged by ${esc(U.short(m.logged_by))} · ${U.t12(m.at)}</p>
    </div>
    ${m.proof ? `<img class="rv-proof" src="${esc(m.proof)}" alt="Final score screenshot">` : `<div class="rv-proof none">${ic('image-add', 32, 'c-primary')}<span>Final score screenshot</span></div>`}
    <div class="sheet-actions"><button class="btn btn-outline danger" data-rj>Reject</button><button class="btn btn-primary" data-ok>Approve</button></div>`, { noFocus: true });
  o.querySelector('[data-ok]').onclick = async () => { o.close(); await Actions.approve(m.id); };
  o.querySelector('[data-rj]').onclick = () => { o.close(); rejectSheet(m); };
}
window.reviewSheet = reviewSheet;

function reasonSheet({ title, text, placeholder, cta, danger, onSend }) {
  const o = U.modal(`<div class="stack gap-8"><h3>${esc(title)}</h3><p class="t14 muted lh22">${esc(text)}</p></div>
    <div class="list radios">${REASONS.map((r, i) => `<label class="radio"><input type="radio" name="r" value="${esc(r)}"${i ? '' : ' checked'}><i></i><span>${esc(r)}</span></label>`).join('')}</div>
    <label class="tf"><input name="note" placeholder="${esc(placeholder)}" maxlength="200" aria-label="${esc(placeholder)}"></label>
    <div class="stack gap-8"><button class="btn btn-block ${danger ? 'btn-danger' : 'btn-primary'}" data-send>${esc(cta)}</button><button class="btn btn-block btn-text w7 cancel" data-close>Cancel</button></div>`, { noFocus: true });
  o.querySelector('[data-send]').onclick = async () => {
    const r = o.querySelector('input[name=r]:checked').value; const note = o.querySelector('input[name=note]').value.trim();
    o.close(); await onSend(r, note);
  };
}
function rejectSheet(m) {
  reasonSheet({ title: 'Why reject this result?', text: `${U.short(m.logged_by)} gets a notification with your reason and can log it again.`, placeholder: 'Add a note (optional)', cta: 'Reject result', danger: true,
    onSend: async (r, note) => { await Actions.reject(m.id, note ? `${r}. ${note}` : r); U.toast('Result rejected'); } });
}
window.rejectSheet = rejectSheet;
function reportSheet(m) {
  reasonSheet({ title: 'Report this result', text: 'The admin checks the proof and can fix or remove it. Your name is shown to the admin only.', placeholder: 'What was the real score? (optional)', cta: 'Send report',
    onSend: async (r, note) => { await Actions.report(m.id, r, note); U.toast('Report sent to the admin'); } });
}

/* 18b Edit result (admin) */
Screens.add('edit/:id', ({ id }) => {
  const m = U.matchById(id);
  if (!m || !U.isAdmin()) return { redirect: 'home' };
  const rep = Store.state.reports.find((r) => r.match_id === id && r.status === 'open');
  let ga = m.ga, gb = m.gb;
  const step = (k, v) => `<div class="mini-step"><button data-d="${k}" aria-label="One less">−</button><b data-v="${k}">${v}</b><button data-i="${k}" aria-label="One more">+</button></div>`;
  const diff = () => (ga !== m.ga || gb !== m.gb ? U.lbl(`Was ${m.ga} : ${m.gb}, now ${ga} : ${gb}`, 'info') : '');
  const html = `<div class="page has-bar">
    ${U.topBar('Edit result')}
    ${rep ? `<div class="alert warning">${ic('info', 24)}<p>Reported by ${esc(U.short(rep.by))}: "${esc(rep.reason)}${rep.note ? '. ' + rep.note : ''}"</p></div>` : ''}
    <section class="card-16 er-card">
      <div class="row gap-12"><p class="grow t15 w7">${esc(U.pairName(m.a))}</p>${step('a', ga)}</div>
      <div class="divider"></div>
      <div class="row gap-12"><p class="grow t15 w7">${esc(U.pairName(m.b))}</p>${step('b', gb)}</div>
    </section>
    <div data-diff>${diff()}</div>
    <label class="tf filled"><span class="tf-label">Reason (shown to all 4 players)</span><input name="reason" placeholder="Reason (shown to all 4 players)" maxlength="160" data-reason></label>
    <div class="bar"><button class="btn btn-block btn-primary" data-save>Save and tell players</button><button class="btn btn-block btn-text danger w7" style="height:36px" data-remove>Remove this match</button></div>
  </div>`;
  return {
    html, title: 'Edit result',
    mount(root) {
      window.wireFields && wireFields(root);
      const upd = () => { root.querySelector('[data-v="a"]').textContent = ga; root.querySelector('[data-v="b"]').textContent = gb; root.querySelector('[data-diff]').innerHTML = diff(); };
      root.querySelectorAll('[data-i]').forEach((b) => b.onclick = () => { if (b.dataset.i === 'a') ga++; else gb++; upd(); });
      root.querySelectorAll('[data-d]').forEach((b) => b.onclick = () => { if (b.dataset.d === 'a') ga = Math.max(0, ga - 1); else gb = Math.max(0, gb - 1); upd(); });
      root.querySelector('[data-save]').onclick = async () => {
        const reason = root.querySelector('[data-reason]').value.trim();
        await Actions.adminEdit(id, { ga, gb, reason }); U.toast('Saved. The players were told.'); App.go('match/' + id, true);
      };
      root.querySelector('[data-remove]').onclick = async () => {
        if (!(await U.confirmBox({ title: 'Remove this match?', text: 'It disappears from the leaderboard and everyone\'s stats. This cannot be undone.', yes: 'Remove match', danger: true }))) return;
        await Actions.adminRemove(id); U.toast('Match removed'); App.go('matches', true);
      };
    },
  };
});
})();
