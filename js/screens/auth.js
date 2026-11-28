/* 14 Sign in, 14b Join the squad, and the "add a password" prompt.
   Sign-in rule (Tamim, Nov 2026): only squad emails get in. Members without a password sign in with
   their email alone and are asked to add one. Once a password is set, that email needs it. */
(function () {
'use strict';
const U = UI;
const { esc, ic } = U;

const tf = (o) => `<label class="tf${o.value ? ' filled' : ''}">
  <span class="tf-label">${esc(o.label)}</span>
  <input name="${o.name}" type="${o.type || 'text'}" value="${esc(o.value || '')}" placeholder="${esc(o.label)}" autocomplete="${o.auto || 'off'}"${o.mode ? ` inputmode="${o.mode}"` : ''}${o.required ? ' required' : ''}${o.min ? ` minlength="${o.min}"` : ''}>
  ${o.toggle ? `<button type="button" class="tf-end" data-eye aria-label="Show password">${ic('eye', 20)}</button>` : ''}
</label>${o.help ? `<p class="tf-help${o.error ? ' err' : ''}">${ic('info', 16)}<span>${esc(o.help)}</span></p>` : ''}`;
window.TF = tf;
function wireFields(root) {
  root.querySelectorAll('.tf input').forEach((i) => {
    const f = () => i.closest('.tf').classList.toggle('filled', !!i.value);
    i.addEventListener('input', f); f();
  });
  root.querySelectorAll('[data-eye]').forEach((b) => b.onclick = () => {
    const i = b.closest('.tf').querySelector('input'); i.type = i.type === 'password' ? 'text' : 'password';
    b.setAttribute('aria-label', i.type === 'password' ? 'Show password' : 'Hide password');
  });
}
window.wireFields = wireFields;

function signIn() {
  let step = 'email';
  let email = '';
  let member = null;
  const view = (err) => `<div class="screen no-nav auth">
    <i class="logo-ink" role="img" aria-label="Salt City FC"></i>
    <div class="auth-text"><h1>Salt City FC</h1><p>Members only. Sign in with the email your invite was sent to.</p></div>
    <form class="auth-form" novalidate>
      ${step === 'email'
        ? tf({ name: 'email', label: 'Email', type: 'email', value: email, auto: 'email', mode: 'email', required: true, help: err, error: !!err })
        : `<div class="auth-who">${U.av(member.id, 40, 'color')}<div class="grow"><p class="w7">${esc(member.name)}</p><p class="muted t13">${esc(email)}</p></div><button type="button" class="btn-text w7" data-change>Change</button></div>
           ${tf({ name: 'password', label: 'Password', type: 'password', auto: 'current-password', required: true, toggle: true, help: err, error: !!err })}`}
      <button class="btn btn-block btn-primary" type="submit">${step === 'email' ? 'Continue' : 'Sign in'}</button>
      ${step === 'password' ? `<button type="button" class="btn-text w7 auth-forgot" data-forgot>Forgot password?</button>` : ''}
    </form>
    ${Store.live ? '' : `<div class="auth-demo"><p>Demo mode: pick a member to try it.</p><div class="chips">${Store.state.players.slice(0, 11).map((p) => `<button class="chip-o pill" data-demo="${p.id}">${esc(p.short)}</button>`).join('')}</div></div>`}
    <p class="auth-foot">Not a member yet? Ask a member to nominate you.</p>
  </div>`;
  return {
    html: view(), title: 'Sign in',
    mount(root) {
      const bind = () => {
        wireFields(root);
        const form = root.querySelector('form');
        form.onsubmit = async (e) => {
          e.preventDefault();
          const btn = form.querySelector('[type=submit]'); btn.disabled = true;
          try {
            if (step === 'email') {
              email = form.email.value.trim().toLowerCase();
              if (!/^\S+@\S+\.\S+$/.test(email)) return redraw('Enter your email, like name@example.com');
              const res = await Auth.lookup(email);
              if (!res) return redraw("This email isn't on the squad list. Ask the admin to add it.");
              member = res;
              if (res.has_password) { step = 'password'; return redraw(); }
              await Auth.signInNoPassword(email, res);
              return afterSignIn(res, true);
            }
            const ok = await Auth.signInPassword(email, form.password.value, member);
            if (!ok) return redraw('That password is not right. Try again.');
            afterSignIn(member, false);
          } catch (err) { console.error(err); redraw("Couldn't sign in. Check your connection and try again."); }
          finally { btn.disabled = false; }
        };
        const ch = root.querySelector('[data-change]'); if (ch) ch.onclick = () => { step = 'email'; redraw(); };
        const fg = root.querySelector('[data-forgot]'); if (fg) fg.onclick = async () => { await Auth.forgot(email); U.toast('Check your email for a link to set a new password'); };
        root.querySelectorAll('[data-demo]').forEach((b) => b.onclick = () => { Store.demoSignInAs(b.dataset.demo); afterSignIn(U.player(b.dataset.demo), false); });
      };
      const redraw = (err) => { root.innerHTML = view(err); bind(); const i = root.querySelector('input'); if (i) i.focus(); };
      bind();
    },
  };
}
signIn.isPublic = true; signIn.guestOnly = true;
Screens.add('signin', signIn);

function afterSignIn(p, noPassword) {
  const fresh = U.player(p.id);
  if (!fresh.setup_done && fresh.setup_done !== undefined) { App.go('join', true); return; }
  App.go('home', true);
  if (noPassword) setTimeout(() => passwordPrompt(), 300);
}
window.afterSignIn = afterSignIn;

/* Prompt to add a password. Shown after a password-free sign-in, and from Settings. */
function passwordPrompt(fromSettings) {
  const m = U.modal(`<form class="stack gap-16" novalidate>
    <div class="pw-art">${ic('shield-check', 32)}</div>
    <div class="stack gap-8 center"><h3 class="t21 w8" style="margin:0">${fromSettings ? 'Change password' : 'Add a password'}</h3>
    <p class="muted t15" style="line-height:22px">${fromSettings ? 'Use at least 8 characters.' : 'Right now anyone who knows your email can sign in as you. Add a password to keep your account safe.'}</p></div>
    ${tf({ name: 'pw', label: 'New password', type: 'password', auto: 'new-password', required: true, min: 8, toggle: true })}
    ${tf({ name: 'pw2', label: 'Repeat password', type: 'password', auto: 'new-password', required: true, min: 8, toggle: true })}
    <p class="tf-help err" data-err hidden></p>
    <button class="btn btn-block btn-primary" type="submit">Save password</button>
    ${fromSettings ? '' : '<button class="btn btn-block btn-text" type="button" data-close style="height:36px">Not now</button>'}
  </form>`, { noFocus: !fromSettings });
  wireFields(m);
  const f = m.querySelector('form');
  f.onsubmit = async (e) => {
    e.preventDefault();
    const err = m.querySelector('[data-err]');
    const show = (t) => { err.hidden = false; err.innerHTML = `${ic('info', 16)}<span>${esc(t)}</span>`; };
    if (f.pw.value.length < 8) return show('Use at least 8 characters.');
    if (f.pw.value !== f.pw2.value) return show("The two passwords don't match.");
    try { await Auth.setPassword(f.pw.value); m.close(); U.toast('Password saved. You need it next time you sign in.'); }
    catch (x) { console.error(x); show("Couldn't save the password. Try again."); }
  };
}
window.passwordPrompt = passwordPrompt;

/* 14b Join the squad: first sign-in for a newly added member. */
Screens.add('join', () => {
  const p = U.me();
  const votes = Store.state.nominations.find((v) => v.email === p.email);
  const yes = votes ? Object.values(votes.votes).filter(Boolean).length : null;
  let photo = p.photo;
  const html = `<div class="screen no-nav join">
    <h1 class="t20">Welcome to the squad</h1>
    <div class="alert success">${ic('checkmark-circle', 24)}<p>You're in. ${yes ? `${yes} of ${Store.state.players.filter((x) => x.active !== false).length} members voted and an admin approved you.` : 'An admin added you.'} Set up your profile to start playing.</p></div>
    <div class="row gap-16"><span class="join-av">${photo ? `<img src="${esc(photo)}" alt="">` : esc(p.initials)}</span>
      <label class="btn btn-md btn-outline">Add a photo<input type="file" accept="image/*" hidden data-photo></label></div>
    <form class="stack gap-20" id="joinf">
      ${tf({ name: 'name', label: 'Name', value: p.name, required: true, auto: 'name' })}
      <div>${tf({ name: 'ign', label: 'In-game name', value: p.ign || '', help: 'Your FC name, so others can check proof' })}</div>
    </form>
    <button class="btn btn-block btn-primary join-cta" form="joinf" type="submit">Join Salt City FC</button>
  </div>`;
  return {
    html, title: 'Welcome',
    mount(root) {
      wireFields(root);
      root.querySelector('[data-photo]').onchange = async (e) => {
        const file = e.target.files[0]; if (!file) return;
        photo = await Store.upload(file, 'avatars');
        root.querySelector('.join-av').innerHTML = `<img src="${esc(photo)}" alt="">`;
      };
      root.querySelector('#joinf').onsubmit = async (e) => {
        e.preventDefault();
        const name = e.target.name.value.trim(); if (!name) return;
        const parts = name.split(/\s+/);
        await Actions.updateProfile({ name, short: parts[0], initials: (parts[0][0] + (parts[1] ? parts[parts.length - 1][0] : '')).toUpperCase(), ign: e.target.ign.value.trim(), photo, setup_done: true });
        App.go('home', true);
        if (!U.me().has_password) setTimeout(() => passwordPrompt(), 300);
      };
    },
  };
});
})();
