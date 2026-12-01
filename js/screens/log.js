/* 02 Log match: step 1 pick players (removable), 02c player removed, step 2 goals + proof (02b),
   09c no match night running. After submit, 02d shows the match night with "Result sent to host". */
(function () {
'use strict';
const U = UI;
const { esc, ic } = U;

let draft = null;
const fresh = () => ({ a: [], b: [], target: 'a', q: '', ga: 0, gb: 0, proofs: [] });

function noNight() {
  const m = U.modal(`<div class="stack gap-16">
    <h3 class="t20 w7" style="margin:0;line-height:30px">No match night running</h3>
    <p class="muted t14" style="line-height:22px">Results are logged inside a match night, so the host can approve them. Start one to log this match.</p>
    <div class="stack gap-8" style="margin-top:8px"><button class="btn btn-block btn-primary" data-start>Start match night</button><button class="btn btn-block btn-text w7" style="height:48px;font-size:15px;color:var(--text-primary)" data-close>Not now</button></div>
  </div>`, { dialog: true, noFocus: true });
  m.querySelector('[data-start]').onclick = () => { m.close(); App.go('night/start'); };
}
window.noNightDialog = noNight;

Screens.add('log', () => {
  if (!U.liveNight()) { setTimeout(noNight, 50); return { redirect: 'home' }; }
  if (!draft) draft = fresh();
  return { redirect: 'log/players' };
});

Screens.add('log/players', () => {
  if (!U.liveNight()) return { redirect: 'log' };
  if (!draft) draft = fresh();
  const d = draft;
  const where = (id) => (d.a.includes(id) ? 'a' : d.b.includes(id) ? 'b' : null);
  const chip = (id, side) => `<button class="chip-x chip-m" data-rm="${id}" aria-label="Remove ${esc(U.player(id).short)} from Pair ${side.toUpperCase()}">${esc(U.player(id).short)}${ic('close-circle', 20)}</button>`;
  const addBtn = (side) => `<button class="btn btn-sm btn-outline${d.target === side ? ' target' : ''}" data-add="${side}">${ic('add', 18)}Add</button>`;
  const pairs = () => `<div class="lp-pairs">
      <div class="lp-side"><p class="group-label">Pair A</p>${d.a.map((id) => chip(id, 'a')).join('')}${d.a.length < 2 ? addBtn('a') : ''}</div>
      <p class="lp-vs">VS</p>
      <div class="lp-side r"><p class="group-label">Pair B</p>${d.b.map((id) => chip(id, 'b')).join('')}${d.b.length < 2 ? addBtn('b') : ''}</div>
    </div>`;
  const rows = () => {
    const q = d.q.trim().toLowerCase();
    const order = (p) => { const i = d.a.concat(d.b).indexOf(p.id); return i < 0 ? 9 : i; };
    return Store.state.players.filter((p) => p.active !== false && (!q || p.name.toLowerCase().includes(q) || p.short.toLowerCase().includes(q)))
      .sort((x, y) => order(x) - order(y) || x.short.localeCompare(y.short))
      .map((p) => { const w = where(p.id); return `<div class="lp-row">${U.av(p.id, 40, 'initials')}
        <div class="grow"><p class="t15 w7 ellipsis">${esc(p.name)}${p.role === 'guest' ? ' ' + U.lbl('Guest', 'warning') : ''}</p><p class="t13 ${w ? 'c-primary w6' : 'muted w6'}">${w ? 'Pair ' + w.toUpperCase() : 'Free'}</p></div>
        ${w ? `<button class="btn btn-sm btn-danger-soft" data-rm="${p.id}">Remove</button>` : `<button class="btn btn-sm btn-soft" data-pick="${p.id}"${d.a.length + d.b.length >= 4 ? ' disabled' : ''}>${ic('add', 18)}Add</button>`}</div>`; }).join('') || `<p class="muted center t14" style="padding:24px 0">No one in the squad matches "${esc(d.q)}".</p>`;
  };
  const left = () => 4 - d.a.length - d.b.length;
  const footer = () => `<button class="btn btn-block btn-primary" data-next${left() ? ' disabled' : ''}>Next: enter goals</button>
    <p class="hint">${left() ? `Add ${U.plural(left(), 'more player')} to continue` : 'Each player can play in one pair only.'}</p>`;
  const html = `<div class="page has-bar log">
    ${U.topBar('Log a match', { right: U.lbl('Step 1 of 2') })}
    <p class="t15 muted w6">Pick 2 players for each pair</p>
    <div data-pairs>${pairs()}</div>
    <label class="search">${ic('search')}<input type="search" placeholder="Search squad" value="${esc(d.q)}" data-q aria-label="Search squad"></label>
    <div class="list" data-rows>${rows()}</div>
    <button class="btn btn-block btn-outline" data-guest>${ic('add', 18)}Add guest</button>
    <div class="bar" data-foot>${footer()}</div>
  </div>`;
  return {
    html, title: 'Log a match',
    mount(root) {
      const redraw = () => {
        root.querySelector('[data-pairs]').innerHTML = pairs();
        root.querySelector('[data-rows]').innerHTML = rows();
        root.querySelector('[data-foot]').innerHTML = footer();
        bind();
      };
      const bind = () => {
        root.querySelectorAll('[data-rm]').forEach((b) => b.onclick = () => {
          const id = b.dataset.rm; const side = where(id);
          d.a = d.a.filter((x) => x !== id); d.b = d.b.filter((x) => x !== id);
          if (side) d.target = side;
          redraw();
        });
        root.querySelectorAll('[data-pick]').forEach((b) => b.onclick = () => {
          const id = b.dataset.pick;
          let side = d.target;
          if (d[side].length >= 2) side = side === 'a' ? 'b' : 'a';
          if (d[side].length >= 2) return;
          d[side].push(id);
          if (d[side].length >= 2) d.target = side === 'a' ? 'b' : 'a';
          redraw();
        });
        root.querySelectorAll('[data-add]').forEach((b) => b.onclick = () => { d.target = b.dataset.add; redraw(); root.querySelector('[data-q]').focus(); });
        root.querySelector('[data-guest]').onclick = guestSheet;
        const nx = root.querySelector('[data-next]');
        nx.onclick = () => { if (!left()) App.go('log/goals'); };
      };
      const guestSheet = () => {
        const m = U.modal(`<div class="stack gap-8"><h3>Add guest</h3><p class="t14 muted lh22">Guests play by name only. Everyone sees a Guest tag next to them.</p></div>
          <form class="stack gap-16" data-f novalidate>${TF({ name: 'name', label: 'Guest name' })}<p class="tf-help err" data-err hidden></p>
          <button class="btn btn-block btn-primary" type="submit">Add guest</button></form>`);
        wireFields(m);
        const f = m.querySelector('[data-f]'); const err = m.querySelector('[data-err]');
        f.onsubmit = async (e) => {
          e.preventDefault();
          const n = f.name.value.trim();
          if (n.length < 2) { err.hidden = false; err.textContent = 'Add a name.'; return; }
          try {
            const p = await Actions.addGuest(n); m.close();
            let side = d.target; if (d[side].length >= 2) side = side === 'a' ? 'b' : 'a';
            if (d[side].length < 2) { d[side].push(p.id); if (d[side].length >= 2) d.target = side === 'a' ? 'b' : 'a'; }
            redraw(); U.toast(`${n.split(' ')[0]} added as a guest`);
          } catch (x) { err.hidden = false; err.textContent = 'Couldn\'t add the guest. Try again.'; }
        };
      };
      const qi = root.querySelector('[data-q]');
      qi.oninput = () => { d.q = qi.value; root.querySelector('[data-rows]').innerHTML = rows(); bind(); };
      bind();
    },
  };
});

Screens.add('log/goals', () => {
  if (!U.liveNight()) return { redirect: 'log' };
  if (!draft || draft.a.length + draft.b.length < 4) return { redirect: 'log/players' };
  const d = draft;
  const host = U.currentHost();
  const hostPlays = d.a.includes(host) || d.b.includes(host);
  const verdict = () => (d.ga === d.gb ? U.lbl(`Draw ${d.ga} : ${d.gb}`, 'info') : U.lbl(`${U.pairName(d.ga > d.gb ? d.a : d.b)} win ${Math.max(d.ga, d.gb)} : ${Math.min(d.ga, d.gb)}`, 'success'));
  const stepper = (k) => `<div class="stepper"><button class="step-btn" data-dec="${k}" aria-label="One goal less"${d[k] ? '' : ' disabled'}>${ic('minus', 32)}</button><b data-v="${k}">${d[k]}</b><button class="step-btn" data-inc="${k}" aria-label="One goal more">${ic('add', 32)}</button></div>`;
  const side = (ids, k) => `<div class="lg-side"><div class="nc-pair" style="width:110px">${U.avs(ids)}<p class="w7">${esc(U.pairName(ids))}</p></div>${stepper(k)}</div>`;
  const html = `<div class="page has-bar log">
    ${U.topBar('Log a match', { right: U.lbl('Step 2 of 2') })}
    <section class="card lg-card">
      <p class="t15 muted w6 center">How many goals did each pair score?</p>
      <div class="lg-row">${side(d.a, 'ga')}<span class="lg-vs">vs</span>${side(d.b, 'gb')}</div>
      <div data-verdict>${verdict()}</div>
      <a class="btn btn-sm btn-text" href="#/log/players">Change players</a>
    </section>
    <section class="stack gap-12">
      <h2 class="t17 w7" style="margin:0;line-height:26px">Add proof (optional)</h2>
      ${d.proofs.length ? `<div class="up-list">${d.proofs.map((u, i) => `<div class="up-thumb"><img src="${esc(u)}" alt="Photo ${i + 1}"><button type="button" class="up-x" data-rmp="${i}" aria-label="Remove photo ${i + 1}">${ic('close', 16)}</button></div>`).join('')}<label class="up-thumb up-more" data-up aria-label="Add another photo">${ic('add', 24)}<input type="file" accept="image/*" multiple hidden data-file></label></div>`
        : `<label class="upload" data-up>${ic('cloud-upload', 40)}<span>Upload final score screenshots</span><input type="file" accept="image/*" multiple hidden data-file></label>`}
    </section>
    <div class="bar"><button class="btn btn-block btn-primary" data-submit>Submit result</button>
      <p class="hint" data-hint>${hostPlays ? 'The host played, so the admin approves this one.' : "Tonight's host approves it before it counts."}</p></div>
  </div>`;
  return {
    html, title: 'Log a match',
    mount(root) {
      const upd = () => {
        root.querySelectorAll('[data-v]').forEach((b) => { b.textContent = d[b.dataset.v]; });
        root.querySelectorAll('[data-dec]').forEach((b) => { b.disabled = !d[b.dataset.dec]; });
        root.querySelector('[data-verdict]').innerHTML = verdict();
      };
      root.querySelectorAll('[data-inc]').forEach((b) => b.onclick = () => { if (d[b.dataset.inc] < 30) d[b.dataset.inc]++; upd(); });
      root.querySelectorAll('[data-dec]').forEach((b) => b.onclick = () => { if (d[b.dataset.dec] > 0) d[b.dataset.dec]--; upd(); });
      root.querySelector('[data-file]').onchange = async (e) => {
        const files = [...e.target.files].filter((f) => f.type.startsWith('image/')); if (!files.length) { U.toast('Pick a photo or screenshot'); return; }
        const lab = root.querySelector('[data-up]'); lab.classList.add('busy');
        try { for (const f of files.slice(0, 10 - d.proofs.length)) d.proofs.push(await compress(f)); App.rerender(); }
        catch (x) { console.error(x); U.toast("Couldn't read that photo. Try another."); lab.classList.remove('busy'); }
      };
      root.querySelectorAll('[data-rmp]').forEach((b) => b.onclick = (e) => { e.preventDefault(); d.proofs.splice(+b.dataset.rmp, 1); App.rerender(); });
      const sb = root.querySelector('[data-submit]');
      sb.onclick = async () => {
        sb.disabled = true; sb.textContent = 'Sending...';
        try {
          const urls = [];
          for (const p of d.proofs) urls.push(Store.live ? await Store.upload(dataUrlToFile(p), 'proofs') : p);
          const url = urls.length > 1 ? JSON.stringify(urls) : urls[0] || null;
          const m = await Actions.logMatch({ a: d.a, b: d.b, ga: d.ga, gb: d.gb, proof: url });
          draft = null;
          sessionStorage.setItem('scfc-sent', m.id);
          App.go('night', true);
        } catch (x) { console.error(x); U.toast("Couldn't send the result. Try again."); sb.disabled = false; sb.textContent = 'Submit result'; }
      };
    },
  };
});

/* Shrink big screenshots before saving: 1600px on the long side, JPEG. */
function compress(file) {
  return new Promise((res, rej) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, 1600 / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      res(c.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = rej; img.src = url;
  });
}
function dataUrlToFile(u) {
  const [h, b] = u.split(','); const bin = atob(b); const a = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
  return new File([a], 'proof.jpg', { type: (h.match(/:(.*?);/) || [])[1] || 'image/jpeg' });
}
window.compressImage = compress;
window.dataUrlToFile = dataUrlToFile;
})();
