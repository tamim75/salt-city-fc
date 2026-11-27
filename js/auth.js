/* Sign-in for Salt City FC.
   Live mode uses Supabase Auth. A member with no password yet signs in with a starter password made from
   their email (so typing the email is enough). Setting a password replaces it, and from then on the
   email alone no longer works. Demo mode keeps everything in this browser. */
(function () {
'use strict';
const CFG = window.SCFC_CONFIG || {};
const starter = (email) => `scfc-${CFG.starterSalt || 'salt-city'}-${email}-starter`;

const Auth = {
  /* Is this email on the squad list? Returns { id, name, has_password } or null. */
  async lookup(email) {
    if (!Store.live) {
      const p = Store.state.players.find((x) => x.email.toLowerCase() === email && x.active !== false);
      return p ? { id: p.id, name: p.name, has_password: !!p.has_password } : null;
    }
    const { data, error } = await Store.client.rpc('member_lookup', { p_email: email });
    if (error) throw error;
    return (data && data[0]) || null;
  },
  async signInNoPassword(email, member) {
    if (!Store.live) { Store.demoSignInAs(member.id); return; }
    const c = Store.client.auth;
    let { error } = await c.signInWithPassword({ email, password: starter(email) });
    if (error) {
      // First visit: create the sign-in account for this squad email.
      const r = await c.signUp({ email, password: starter(email) });
      if (r.error) throw r.error;
      if (!r.data.session) { const again = await c.signInWithPassword({ email, password: starter(email) }); if (again.error) throw again.error; }
    }
    await Store.afterAuth(member.id);
  },
  async signInPassword(email, password, member) {
    if (!Store.live) {
      const p = Store.state.players.find((x) => x.id === member.id);
      if (!p || p.demo_password !== password) return false;
      Store.demoSignInAs(p.id); return true;
    }
    const { error } = await Store.client.auth.signInWithPassword({ email, password });
    if (error) return false;
    await Store.afterAuth(member.id);
    return true;
  },
  async setPassword(password) {
    const me = UI.me();
    if (!Store.live) { await Store.put('players', { ...me, has_password: true, demo_password: password }); return; }
    const { error } = await Store.client.auth.updateUser({ password });
    if (error) throw error;
    const r = await Store.client.rpc('mark_password_set');
    if (r.error) throw r.error;
    await Store.put('players', { ...me, has_password: true });
  },
  async forgot(email) {
    if (!Store.live) return;
    await Store.client.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname + '#/settings?reset=1' });
  },
  async signOut() {
    if (Store.live) await Store.client.auth.signOut();
    Store.signOut();
  },
};
window.Auth = Auth;
})();
