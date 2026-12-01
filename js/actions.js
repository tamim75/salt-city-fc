/* Salt City FC actions: every change to the data goes through here so the rules live in one place.
   Rules: one host per match night. Anyone logs, the host approves. Matches the host played in, and
   anything still waiting when the night ends, go to the admin. 4 members agreeing moves the host. */
(function () {
'use strict';
const S = () => Store.state;
const U = UI;
const nowIso = () => Store.now().toISOString();
const admins = () => S().players.filter((p) => p.role === 'admin' && p.active !== false).map((p) => p.id);
const members = () => S().players.filter((p) => p.active !== false).map((p) => p.id);
const VOTES_TO_MOVE_HOST = 4;

/* Notification settings (Settings screen). Kinds not listed here always arrive. */
const PREF_OF = { night: 'night', approve: 'approve', admin: 'approve', comment: 'social', mention: 'social', logged: 'social', host: 'host', hostreq: 'host', vote: 'nominations', nomination: 'nominations' };
const wants = (id, kind) => { const k = PREF_OF[kind]; const p = U.player(id).prefs || {}; return !k || p[k] !== false; };
async function notify(to, kind, title, body, ref) {
  const list = Array.isArray(to) ? to : [to];
  for (const id of [...new Set(list)]) {
    if (!id || id === Store.me || !wants(id, kind)) continue;
    await Store.put('notifications', { id: Store.uid('x'), to: id, from: Store.me, kind, title, body: body || '', ref: ref || null, at: nowIso(), read: false });
  }
}
const score = (m) => `${U.pairName(m.a)} ${m.ga} : ${m.gb} ${U.pairName(m.b)}`;

const Actions = {
  VOTES_TO_MOVE_HOST,

  /* ---------- Match night ---------- */
  async startNight() {
    if (U.liveNight()) return U.liveNight();
    const n = { id: Store.uid('n'), started_at: nowIso(), ended_at: null, status: 'live',
      hosts: [{ player: Store.me, from: nowIso(), to: null, how: 'started' }] };
    await Store.put('nights', n);
    await notify(members(), 'night', 'Match night started', `${U.me().name} is the host tonight.`, n.id);
    return n;
  },
  async endNight() {
    const n = U.liveNight(); if (!n) return;
    const left = U.nightMatches(n.id).filter((m) => m.status === 'waiting');
    for (const m of left) await Store.put('matches', { ...m, status: 'admin' });
    const hosts = n.hosts.map((h, i) => (i === n.hosts.length - 1 ? { ...h, to: nowIso() } : h));
    await Store.put('nights', { ...n, status: 'ended', ended_at: nowIso(), hosts });
    if (left.length) await notify(admins(), 'admin', `${U.plural(left.length, 'result')} to check`, `${U.plural(left.length, 'match was', 'matches were')} still waiting when the night ended.`, n.id);
    return n;
  },
  async setHost(playerId, how) {
    const n = U.liveNight(); if (!n) return;
    const t = nowIso();
    const hosts = n.hosts.map((h, i) => (i === n.hosts.length - 1 ? { ...h, to: t } : h)).concat({ player: playerId, from: t, to: null, how });
    await Store.put('nights', { ...n, hosts });
    for (const r of S().host_requests.filter((r) => r.night_id === n.id && r.status === 'open')) {
      await Store.put('host_requests', { ...r, status: r.by === playerId ? 'done' : 'closed' });
    }
    const text = how === 'vote' ? `${VOTES_TO_MOVE_HOST} members agreed.`
      : how === 'admin' ? 'The admin changed the host.' : `${U.me().short} handed it over.`;
    await notify(members(), 'host', `${U.player(playerId).short} is now the host`, text, n.id);
  },
  handOver(playerId) { return this.setHost(playerId, 'handover'); },
  adminSetHost(playerId) { return this.setHost(playerId, 'admin'); },

  async askToHost() {
    const n = U.liveNight(); if (!n) return;
    const open = S().host_requests.find((r) => r.night_id === n.id && r.status === 'open' && r.by === Store.me);
    if (open) return open;
    const r = { id: Store.uid('h'), night_id: n.id, by: Store.me, at: nowIso(), agrees: [], status: 'open' };
    await Store.put('host_requests', r);
    await notify(members(), 'hostreq', `${U.me().short} asked to be host`, `Tonight's match night. ${VOTES_TO_MOVE_HOST} members agreeing moves it.`, r.id);
    return r;
  },
  async agreeHost(reqId) {
    const r = S().host_requests.find((x) => x.id === reqId); if (!r || r.status !== 'open' || r.by === Store.me) return;
    const agrees = [...new Set(r.agrees.concat(Store.me))];
    await Store.put('host_requests', { ...r, agrees });
    if (agrees.length >= VOTES_TO_MOVE_HOST) await this.setHost(r.by, 'vote');
  },
  async withdrawAgree(reqId) {
    const r = S().host_requests.find((x) => x.id === reqId); if (!r || r.status !== 'open') return;
    await Store.put('host_requests', { ...r, agrees: r.agrees.filter((x) => x !== Store.me) });
  },
  async cancelHostRequest(reqId) {
    const r = S().host_requests.find((x) => x.id === reqId); if (!r) return;
    await Store.put('host_requests', { ...r, status: 'closed' });
  },

  /* ---------- Matches ---------- */
  async logMatch({ a, b, ga, gb, proof }) {
    const n = U.liveNight(); if (!n) throw new Error('No match night is running.');
    const host = U.currentHost(n);
    const hostPlayed = a.includes(host) || b.includes(host);
    const no = U.nightMatches(n.id).length + 1;
    const m = { id: Store.uid('m'), night_id: n.id, no, a, b, ga, gb, status: hostPlayed ? 'admin' : 'waiting',
      approved_by: null, approved_via: null, logged_by: Store.me, at: nowIso(), proof: proof || null, reject_reason: null };
    await Store.put('matches', m);
    if (hostPlayed) await notify(admins(), 'admin', 'The host played in a match', `${score(m)}. Waiting for an admin to check.`, m.id);
    else await notify(host, 'approve', `${U.me().short} logged a match`, `${score(m)}. Waiting for your approval.`, m.id);
    await notify(a.concat(b), 'logged', `${U.me().short} logged your match`, `${score(m)}.`, m.id);
    return m;
  },
  canApprove(m) {
    if (!m || m.status === 'approved' || m.status === 'rejected') return false;
    if (U.isSuper()) return true;
    if (U.isAdmin() && (m.status === 'admin' || m.status === 'waiting')) return !U.played(m, Store.me) || admins().length === 1;
    const n = U.nightById(m.night_id);
    return m.status === 'waiting' && n && n.status === 'live' && U.currentHost(n) === Store.me && !U.played(m, Store.me);
  },
  async approve(id) {
    const m = U.matchById(id); if (!this.canApprove(m)) return;
    const via = m.status === 'admin' || U.currentHost(U.nightById(m.night_id)) !== Store.me ? 'admin' : 'host';
    await Store.put('matches', { ...m, status: 'approved', approved_by: Store.me, approved_via: via });
    await notify(m.a.concat(m.b, m.logged_by), 'approved', `${U.me().short} approved your match`, `${score(m)} now counts.`, m.id);
    U.toast(`${U.matchTitle(m)} approved`);
  },
  async approveAll() {
    const n = U.liveNight(); if (!n) return 0;
    const list = U.nightMatches(n.id).filter((m) => this.canApprove(m) && m.status === 'waiting');
    for (const m of list) await Store.put('matches', { ...m, status: 'approved', approved_by: Store.me, approved_via: 'host' });
    for (const m of list) await notify(m.a.concat(m.b, m.logged_by), 'approved', `${U.me().short} approved your match`, `${score(m)} now counts.`, m.id);
    return list.length;
  },
  async reject(id, reason) {
    const m = U.matchById(id); if (!this.canApprove(m)) return;
    await Store.put('matches', { ...m, status: 'rejected', reject_reason: reason || null, approved_by: Store.me });
    await notify(m.a.concat(m.b, m.logged_by), 'rejected', 'Your match was rejected', `${reason ? reason + '. ' : ''}Log it again with the right score.`, m.id);
  },
  async adminEdit(id, { ga, gb, reason }) {
    const m = U.matchById(id); if (!U.isAdmin() || !m) return;
    const before = `${m.ga} : ${m.gb}`;
    await Store.put('matches', { ...m, ga, gb, status: 'approved', approved_by: Store.me, approved_via: 'admin', edit_note: `${before} changed to ${ga} : ${gb}. ${reason || ''}`.trim() });
    for (const r of S().reports.filter((r) => r.match_id === id && r.status === 'open')) await Store.put('reports', { ...r, status: 'fixed' });
    await notify(m.a.concat(m.b), 'edited', 'The admin fixed your match', `${U.pairName(m.a)} ${ga} : ${gb} ${U.pairName(m.b)}.${reason ? ' ' + reason : ''}`, m.id);
  },
  async adminRemove(id) {
    const m = U.matchById(id); if (!U.isAdmin() || !m) return;
    for (const t of ['comments', 'reactions', 'reports']) for (const r of S()[t].filter((r) => r.match_id === id)) await Store.remove(t, r.id);
    await Store.remove('matches', id);
    await notify(m.a.concat(m.b), 'removed', 'The admin removed a match', `${score(m)} no longer counts.`, null);
  },
  async report(id, reason, note) {
    const r = { id: Store.uid('p'), match_id: id, by: Store.me, reason, note: note || '', at: nowIso(), status: 'open' };
    await Store.put('reports', r);
    await notify(admins(), 'report', `${U.me().short} reported a result`, `${score(U.matchById(id))}. ${reason}.`, id);
  },
  async dismissReport(rid) { const r = S().reports.find((x) => x.id === rid); if (r) await Store.put('reports', { ...r, status: 'dismissed' }); },
  async react(matchId, emoji) {
    const mine = S().reactions.find((r) => r.match_id === matchId && r.by === Store.me && r.emoji === emoji);
    if (mine) await Store.remove('reactions', mine.id);
    else await Store.put('reactions', { id: Store.uid('r'), match_id: matchId, by: Store.me, emoji });
  },
  async comment(matchId, text) {
    text = String(text || '').trim(); if (!text) return;
    const m = U.matchById(matchId);
    await Store.put('comments', { id: Store.uid('c'), match_id: matchId, by: Store.me, text, at: nowIso() });
    const tagged = S().players.filter((p) => p.active !== false && new RegExp(`(^|\\s)@${p.short.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(text)).map((p) => p.id);
    await notify(tagged, 'mention', `${U.me().short} tagged you in a comment`, text, matchId);
    await notify(m.a.concat(m.b, m.logged_by).filter((id) => !tagged.includes(id)), 'comment', `${U.me().short} commented`, text, matchId);
  },

  /* ---------- Squad ----------
     Nominations: votes are secret and the nominator is never shown. Voting closes after 3 days, or
     once everyone has voted. A player joins when at least 60% of members voted and 70% of votes are yes.
     Then an admin adds them. */
  NOMINATION_DAYS: 3, TURNOUT: 0.6, YES: 0.7,
  nominationResult(v) {
    const total = members().length;
    const vals = Object.values(v.votes || {});
    const voted = vals.length, yes = vals.filter(Boolean).length;
    const closes = new Date(new Date(v.at).getTime() + this.NOMINATION_DAYS * 864e5);
    const closed = v.status !== 'open' || Store.now() >= closes || voted >= total;
    const passed = voted / total >= this.TURNOUT && voted > 0 && yes / voted >= this.YES;
    return { total, voted, yes, closes, closed, passed };
  },
  async settleNominations() {
    for (const v of S().nominations.filter((x) => x.status === 'open')) {
      const r = this.nominationResult(v);
      if (!r.closed) continue;
      await Store.put('nominations', { ...v, status: r.passed ? 'passed' : 'failed', closed_at: nowIso() });
      if (r.passed) await notify(admins(), 'nomination', `${v.name} passed the squad vote`, 'Approve them from Admin tools.', v.id);
    }
  },
  async nominate({ name, contact, reason }) {
    const v = { id: Store.uid('v'), name: name.trim(), email: String(contact || '').trim().toLowerCase(), by: Store.me, reason: reason.trim(), at: nowIso(), status: 'open', votes: { [Store.me]: true } };
    await Store.put('nominations', v);
    await notify(members(), 'vote', `${v.name} was nominated`, 'Votes are anonymous. Cast yours.', v.id);
    return v;
  },
  async vote(id, yes) {
    const v = S().nominations.find((x) => x.id === id); if (!v || v.status !== 'open') return;
    await Store.put('nominations', { ...v, votes: { ...v.votes, [Store.me]: !!yes } });
    await this.settleNominations();
  },
  async addGuest(name) {
    const base = name.trim().split(/\s+/);
    const colors = ['#2f6bff', '#00a3c4', '#7b5cff', '#e0457b', '#ff7a2f', '#12b886', '#8e5cf7', '#f5a524'];
    const p = { id: Store.uid('u'), name: name.trim(), short: base[0], initials: (base[0][0] + (base.length > 1 ? base[base.length - 1][0] : '')).toUpperCase(),
      color: colors[S().players.length % colors.length], role: 'guest', email: '', photo: null, cover: null, joined_at: nowIso(), active: true,
      setup_done: false, has_password: false, ign: '' };
    await Store.put('players', p);
    return p;
  },
  async addMember(v) {
    if (!U.isAdmin()) return;
    const base = v.name.trim().split(/\s+/);
    const initials = (base[0][0] + (base.length > 1 ? base[base.length - 1][0] : '')).toUpperCase();
    const colors = ['#2f6bff', '#00a3c4', '#7b5cff', '#e0457b', '#ff7a2f', '#12b886', '#8e5cf7', '#f5a524'];
    const p = { id: Store.uid('u'), name: v.name.trim(), short: base[0], initials, color: colors[S().players.length % colors.length],
      role: v.guest ? 'guest' : 'member', email: String(v.email || '').trim().toLowerCase(), photo: null, cover: null, joined_at: nowIso(), active: true,
      setup_done: false, has_password: false, ign: '' };
    if (S().players.some((x) => x.active !== false && x.email && x.email.toLowerCase() === p.email)) throw new Error('That email is already in the squad.');
    await Store.put('players', p);
    if (v.id && S().nominations.find((x) => x.id === v.id)) await Store.put('nominations', { ...S().nominations.find((x) => x.id === v.id), status: 'added' });
    await notify(members(), 'member', `${p.name} joined the squad`, 'Say hello at the next match night.', p.id);
    return p;
  },
  async rejectNomination(id) {
    const v = S().nominations.find((x) => x.id === id); if (!v || !U.isAdmin()) return;
    await Store.put('nominations', { ...v, status: 'failed', closed_at: v.closed_at || nowIso(), rejected_by_admin: true });
  },
  async updateMember(id, fields) { if (U.isAdmin()) await Store.put('players', { ...U.player(id), ...fields }); },
  async updateProfile(fields) { await Store.put('players', { ...U.me(), ...fields }); },
  async setRole(id, role) { if (U.isAdmin()) await Store.put('players', { ...U.player(id), role }); },
  async removeMember(id) { if (U.isAdmin()) await Store.put('players', { ...U.player(id), active: false }); },

  async markAllRead() {
    for (const n of S().notifications.filter((n) => n.to === Store.me && !n.read)) await Store.put('notifications', { ...n, read: true });
  },
};
window.Actions = Actions;
})();
