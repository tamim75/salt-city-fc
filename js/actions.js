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

async function notify(to, kind, text, ref) {
  const list = Array.isArray(to) ? to : [to];
  for (const id of [...new Set(list)]) {
    if (!id || id === Store.me) continue;
    await Store.put('notifications', { id: Store.uid('x'), to: id, kind, text, ref: ref || null, at: nowIso(), read: false });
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
    await notify(members(), 'night', `${U.me().short} started a match night and is the host.`, n.id);
    return n;
  },
  async endNight() {
    const n = U.liveNight(); if (!n) return;
    const left = U.nightMatches(n.id).filter((m) => m.status === 'waiting');
    for (const m of left) await Store.put('matches', { ...m, status: 'admin' });
    const hosts = n.hosts.map((h, i) => (i === n.hosts.length - 1 ? { ...h, to: nowIso() } : h));
    await Store.put('nights', { ...n, status: 'ended', ended_at: nowIso(), hosts });
    if (left.length) await notify(admins(), 'admin', `${U.plural(left.length, 'match', 'matches')} left waiting when the night ended. Please check.`, n.id);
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
    const text = how === 'vote' ? `${U.player(playerId).short} is now the host. ${VOTES_TO_MOVE_HOST} members agreed.`
      : how === 'admin' ? `The admin made ${U.player(playerId).short} the host.`
      : `${U.me().short} handed the host role to ${U.player(playerId).short}.`;
    await notify(members(), 'host', text, n.id);
  },
  handOver(playerId) { return this.setHost(playerId, 'handover'); },
  adminSetHost(playerId) { return this.setHost(playerId, 'admin'); },

  async askToHost() {
    const n = U.liveNight(); if (!n) return;
    const open = S().host_requests.find((r) => r.night_id === n.id && r.status === 'open' && r.by === Store.me);
    if (open) return open;
    const r = { id: Store.uid('h'), night_id: n.id, by: Store.me, at: nowIso(), agrees: [], status: 'open' };
    await Store.put('host_requests', r);
    await notify(members(), 'hostreq', `${U.me().short} asked to be host. ${VOTES_TO_MOVE_HOST} members agreeing moves it.`, r.id);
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
    if (hostPlayed) await notify(admins(), 'admin', `The host played in ${U.matchTitle(m)}: ${score(m)}. Please check it.`, m.id);
    else await notify(host, 'approve', `${U.me().short} logged ${score(m)}. Waiting for you.`, m.id);
    await notify(a.concat(b), 'logged', `${U.me().short} logged ${score(m)}.`, m.id);
    return m;
  },
  canApprove(m) {
    if (!m || m.status === 'approved' || m.status === 'rejected') return false;
    if (U.isAdmin() && (m.status === 'admin' || m.status === 'waiting')) return !U.played(m, Store.me) || admins().length === 1;
    const n = U.nightById(m.night_id);
    return m.status === 'waiting' && n && n.status === 'live' && U.currentHost(n) === Store.me && !U.played(m, Store.me);
  },
  async approve(id) {
    const m = U.matchById(id); if (!this.canApprove(m)) return;
    const via = m.status === 'admin' || U.currentHost(U.nightById(m.night_id)) !== Store.me ? 'admin' : 'host';
    await Store.put('matches', { ...m, status: 'approved', approved_by: Store.me, approved_via: via });
    await notify(m.a.concat(m.b, m.logged_by), 'approved', `${U.matchTitle(m)} was approved: ${score(m)}.`, m.id);
    U.toast(`${U.matchTitle(m)} approved`);
  },
  async approveAll() {
    const n = U.liveNight(); if (!n) return 0;
    const list = U.nightMatches(n.id).filter((m) => this.canApprove(m) && m.status === 'waiting');
    for (const m of list) await Store.put('matches', { ...m, status: 'approved', approved_by: Store.me, approved_via: 'host' });
    for (const m of list) await notify(m.a.concat(m.b, m.logged_by), 'approved', `${U.matchTitle(m)} was approved: ${score(m)}.`, m.id);
    return list.length;
  },
  async reject(id, reason) {
    const m = U.matchById(id); if (!this.canApprove(m)) return;
    await Store.put('matches', { ...m, status: 'rejected', reject_reason: reason || null, approved_by: Store.me });
    await notify(m.a.concat(m.b, m.logged_by), 'rejected', `${U.matchTitle(m)} was rejected${reason ? ': ' + reason : '.'} Log it again with the right score.`, m.id);
  },
  async adminEdit(id, { ga, gb, reason }) {
    const m = U.matchById(id); if (!U.isAdmin() || !m) return;
    const before = `${m.ga} : ${m.gb}`;
    await Store.put('matches', { ...m, ga, gb, status: 'approved', approved_by: Store.me, approved_via: 'admin', edit_note: `${before} changed to ${ga} : ${gb}. ${reason || ''}`.trim() });
    for (const r of S().reports.filter((r) => r.match_id === id && r.status === 'open')) await Store.put('reports', { ...r, status: 'fixed' });
    await notify(m.a.concat(m.b), 'edited', `The admin fixed ${U.matchTitle(m)} to ${ga} : ${gb}.`, m.id);
  },
  async report(id, reason, note) {
    const r = { id: Store.uid('p'), match_id: id, by: Store.me, reason, note: note || '', at: nowIso(), status: 'open' };
    await Store.put('reports', r);
    await notify(admins(), 'report', `${U.me().short} reported ${U.matchTitle(U.matchById(id))}: ${reason}.`, id);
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
    await notify(m.a.concat(m.b, m.logged_by), 'comment', `${U.me().short} commented on ${U.matchTitle(m)}: ${text}`, matchId);
  },

  /* ---------- Squad ---------- */
  async nominate({ name, email, reason }) {
    const v = { id: Store.uid('v'), name, email: String(email || '').trim().toLowerCase(), by: Store.me, reason, at: nowIso(), status: 'open', votes: { [Store.me]: true } };
    await Store.put('nominations', v);
    await notify(members(), 'vote', `${name} was nominated. Cast your vote.`, v.id);
    return v;
  },
  async vote(id, yes) {
    const v = S().nominations.find((x) => x.id === id); if (!v || v.status !== 'open') return;
    const votes = { ...v.votes, [Store.me]: !!yes };
    const total = members().length;
    const yesN = Object.values(votes).filter(Boolean).length;
    const status = yesN / total >= 0.7 ? 'passed' : Object.keys(votes).length >= total ? 'failed' : 'open';
    await Store.put('nominations', { ...v, votes, status });
    if (status === 'passed') await notify(admins(), 'nomination', `${v.name} passed the squad vote. Add them from Admin tools.`, v.id);
  },
  async addMember(v) {
    if (!U.isAdmin()) return;
    const base = v.name.trim().split(/\s+/);
    const initials = (base[0][0] + (base.length > 1 ? base[base.length - 1][0] : '')).toUpperCase();
    const colors = ['#2f6bff', '#00a3c4', '#7b5cff', '#e0457b', '#ff7a2f', '#12b886', '#8e5cf7', '#f5a524'];
    const p = { id: Store.uid('u'), name: v.name.trim(), short: base[0], initials, color: colors[S().players.length % colors.length],
      role: 'member', email: v.email, photo: null, cover: null, joined_at: nowIso(), active: true };
    await Store.put('players', p);
    if (v.id && S().nominations.find((x) => x.id === v.id)) await Store.put('nominations', { ...S().nominations.find((x) => x.id === v.id), status: 'added' });
    await notify(members(), 'member', `${p.name} joined the squad.`, p.id);
    return p;
  },
  async updateProfile(fields) { await Store.put('players', { ...U.me(), ...fields }); },
  async setRole(id, role) { if (U.isAdmin()) await Store.put('players', { ...U.player(id), role }); },
  async removeMember(id) { if (U.isAdmin()) await Store.put('players', { ...U.player(id), active: false }); },

  async markAllRead() {
    for (const n of S().notifications.filter((n) => n.to === Store.me && !n.read)) await Store.put('notifications', { ...n, read: true });
  },
};
window.Actions = Actions;
})();
