/* Salt City FC data layer.
   Demo mode (no Supabase config): sample data kept in this browser.
   Live mode: every table is loaded from Supabase, kept in memory, and changes are written back. */
(function () {
'use strict';
const CFG = window.SCFC_CONFIG || {};
const LIVE = !!(CFG.supabaseUrl && CFG.supabaseAnonKey && window.supabase);
const KEY = 'scfc-demo-v1';
const TABLES = ['players', 'nights', 'matches', 'host_requests', 'nominations', 'reports', 'comments', 'reactions', 'notifications'];

const uid = (p) => p + Math.random().toString(36).slice(2, 10);

/* ---------- Demo seed ---------- */
const PLAYERS = [
  ['naeem', 'Naeem Ahmed', 'Naeem', 'NA', '#2f6bff', 'admin'],
  ['haider', 'Abdul Haider Lasker', 'Haider', 'HL', '#8e5cf7', 'member'],
  ['adnan', 'Adnan E Hasin', 'Adnan', 'AE', '#f5a524', 'member'],
  ['aihan', 'Aihan Navid Nowroz', 'Aihan', 'AN', '#0bb5a5', 'member'],
  ['akash', 'Akash Karmaker', 'Akash', 'AK', '#00a3c4', 'member'],
  ['aranna', 'Aranna Das', 'Aranna', 'AD', '#7b5cff', 'member'],
  ['galib', 'Galib Ahmed Turjo', 'Galib', 'GT', '#e0457b', 'member'],
  ['abrar', 'Md Abrarul Islam', 'Abrar', 'AI', '#5b6bff', 'member'],
  ['minhaj', 'Minhaj ur Rahman', 'Minhaj', 'MR', '#12b886', 'member'],
  ['tamim', 'Tamim Khan', 'Tamim', 'TK', '#ff7a2f', 'admin'],
  ['tawhid', 'Tawhidul Islam', 'Tawhid', 'TI', '#3d8bfd', 'member'],
];

// 23 past matches: [pairA, pairB, goalsA, goalsB]. Gives the pair records used in the designs.
const PAST = [[["naeem","akash"],["tawhid","haider"],5,1],[["adnan","aranna"],["naeem","akash"],0,2],[["adnan","aranna"],["naeem","akash"],1,3],[["aranna","galib"],["tamim","minhaj"],4,0],[["naeem","akash"],["tamim","minhaj"],5,0],[["abrar","minhaj"],["aranna","galib"],0,5],[["tamim","minhaj"],["naeem","akash"],0,3],[["tawhid","haider"],["aihan","naeem"],2,1],[["tawhid","haider"],["aranna","galib"],0,4],[["adnan","aranna"],["abrar","minhaj"],3,1],[["aihan","naeem"],["abrar","minhaj"],3,2],[["aranna","galib"],["aihan","naeem"],0,3],[["naeem","akash"],["aranna","galib"],4,2],[["abrar","minhaj"],["aihan","naeem"],3,2],[["naeem","akash"],["tawhid","haider"],3,4],[["naeem","akash"],["aranna","galib"],5,2],[["tamim","minhaj"],["naeem","akash"],6,2],[["naeem","akash"],["abrar","minhaj"],2,3],[["tamim","minhaj"],["tawhid","haider"],3,2],[["tawhid","haider"],["abrar","minhaj"],2,6],[["tamim","minhaj"],["aihan","naeem"],4,0],[["aihan","naeem"],["aranna","galib"],1,5],[["aranna","galib"],["abrar","minhaj"],3,1]];

function demoNow() { const d = new Date(); d.setHours(23, 20, 0, 0); return d; }

function seed() {
  const now = demoNow();
  const at = (daysAgo, h, m) => { const d = new Date(now); d.setDate(d.getDate() - daysAgo); d.setHours(h, m, 0, 0); return d.toISOString(); };
  const s = { players: [], nights: [], matches: [], host_requests: [], nominations: [], reports: [], comments: [], reactions: [], notifications: [] };
  PLAYERS.forEach(([id, name, short, initials, color, role], i) => s.players.push({
    id, name, short, initials, color, role, email: id + '@saltcity.fc', photo: null, cover: null,
    joined_at: at(60 - i, 20, 0), active: true, setup_done: true, has_password: false, ign: '',
  }));
  // Four past match nights, then tonight.
  const pastNights = [
    { id: 'n1', days: 28, host: 'naeem' }, { id: 'n2', days: 21, host: 'galib' },
    { id: 'n3', days: 14, host: 'tamim' }, { id: 'n4', days: 7, host: 'aranna' },
  ];
  let k = 0;
  pastNights.forEach((n, ni) => {
    s.nights.push({ id: n.id, started_at: at(n.days, 21, 0), ended_at: at(n.days, 23, 50), status: 'ended',
      hosts: [{ player: n.host, from: at(n.days, 21, 0), to: at(n.days, 23, 50), how: 'started' }] });
    const count = ni < 3 ? 6 : 5;
    for (let j = 0; j < count; j++, k++) {
      const [a, b, ga, gb] = PAST[k];
      const host = n.host;
      const played = a.includes(host) || b.includes(host);
      s.matches.push({ id: 'm' + (k + 1), night_id: n.id, no: j + 1, a, b, ga, gb,
        status: 'approved', approved_by: played ? 'tamim' : host, approved_via: played ? 'admin' : 'host',
        logged_by: a[0], at: at(n.days, 21, 10 + j * 22), proof: null, reject_reason: null });
    }
  });
  // Tonight: Tamim hosts from 9:00 PM.
  s.nights.push({ id: 'n5', started_at: at(0, 21, 0), ended_at: null, status: 'live',
    hosts: [{ player: 'tamim', from: at(0, 21, 0), to: null, how: 'started' }] });
  const T = [
    [['aranna','galib'],['tawhid','haider'],2,0,'approved',21,5,'galib'],
    [['tawhid','haider'],['aihan','naeem'],2,4,'approved',21,20,'aihan'],
    [['galib','aranna'],['abrar','minhaj'],3,1,'approved',21,45,'galib'],
    [['tamim','minhaj'],['abrar','galib'],3,2,'admin',22,5,'minhaj'],
    [['tamim','akash'],['naeem','aihan'],1,1,'admin',22,20,'akash'],
    [['tamim','galib'],['tawhid','haider'],0,2,'admin',22,40,'tawhid'],
    [['naeem','akash'],['aranna','adnan'],4,1,'waiting',22,55,'akash'],
  ];
  T.forEach(([a, b, ga, gb, st, h, m, by], j) => s.matches.push({ id: 't' + (j + 1), night_id: 'n5', no: j + 1, a, b, ga, gb,
    status: st, approved_by: st === 'approved' ? 'tamim' : null, approved_via: st === 'approved' ? 'host' : null,
    logged_by: by, at: at(0, h, m), proof: 'assets/img/proof-sample.jpg', reject_reason: null }));
  s.matches.find((m) => m.id === 't3').proof = 'assets/img/proof-sample.jpg';
  s.comments.push(
    { id: 'c1', match_id: 't3', by: 'akash', text: 'That last goal was offside 😤', at: at(0, 21, 58) },
    { id: 'c2', match_id: 't3', by: 'galib', text: 'VAR says no. Good goal.', at: at(0, 22, 1) },
    { id: 'c3', match_id: 't3', by: 'aranna', text: 'Rematch next week?', at: at(0, 22, 9) },
  );
  [['🔥', ['akash','galib','aranna','naeem','tawhid','aihan','haider','adnan']], ['⚽', ['galib','aranna','minhaj','abrar','tamim']], ['😂', ['akash','naeem','aihan']], ['😤', ['abrar','minhaj']]]
    .forEach(([emoji, who]) => who.forEach((p) => s.reactions.push({ id: uid('r'), match_id: 't3', by: p, emoji })));
  s.nominations.push(
    { id: 'v1', name: 'Sadman Sakib', email: 'sadman@saltcity.fc', by: 'galib', reason: 'Plays every weekend at my place. Solid defender.', at: at(2, 20, 0), status: 'open', votes: { galib: true, naeem: true, aranna: true, akash: false } },
    { id: 'v2', name: 'Rafiul Hasan', email: 'rafiul@saltcity.fc', by: 'akash', reason: 'Knows the game inside out.', at: at(1, 18, 30), status: 'open', votes: { akash: true, adnan: true } },
  );
  s.notifications.push(
    { id: 'x1', to: 'tamim', kind: 'approve', text: 'Akash logged Naeem + Akash 4 : 1 Aranna + Adnan. Waiting for you.', ref: 't7', at: at(0, 22, 55), read: false },
    { id: 'x2', to: 'tamim', kind: 'vote', text: 'Rafiul Hasan was nominated. Cast your vote.', ref: 'v2', at: at(1, 18, 30), read: false },
    { id: 'x3', to: 'tamim', kind: 'approved', text: 'Your match Tamim + Minhaj 3 : 2 went to the admin to check.', ref: 't4', at: at(0, 22, 6), read: true },
    { id: 'x4', to: 'tamim', kind: 'comment', text: 'Akash commented on Match 3: That last goal was offside 😤', ref: 't3', at: at(0, 21, 58), read: true },
  );
  return s;
}

/* ---------- Store ---------- */
const listeners = new Set();
const Store = {
  live: LIVE,
  state: null,
  me: null,          // player id of the signed-in member
  client: null,
  now() { return LIVE ? new Date() : demoNow(); },
  on(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  emit() { listeners.forEach((fn) => fn()); },

  async init() {
    if (LIVE) {
      this.client = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey);
      this.state = Object.fromEntries(TABLES.map((t) => [t, []]));
      const { data } = await this.client.auth.getSession();
      const email = data.session && data.session.user && data.session.user.email;
      if (email) {
        await this.loadAll();
        const p = this.state.players.find((x) => x.email.toLowerCase() === email.toLowerCase() && x.active !== false);
        this.me = p ? p.id : null;
        if (p) this.subscribe();
      }
    } else {
      try { this.state = JSON.parse(localStorage.getItem(KEY)); } catch (e) { this.state = null; }
      if (!this.state || !this.state.players) this.state = seed();
      this.me = localStorage.getItem('scfc-demo-me');
      if (this.me && !this.state.players.some((p) => p.id === this.me)) this.me = null;
      this.saveDemo();
    }
  },
  subscribe() {
    if (this.channel) return;
    this.channel = this.client.channel('scfc-all')
      .on('postgres_changes', { event: '*', schema: 'public' }, (p) => this.applyRemote(p))
      .subscribe();
  },
  async afterAuth(id) {
    await this.loadAll();
    this.me = id;
    this.subscribe();
    this.emit();
  },
  async loadAll() {
    const s = {};
    await Promise.all(TABLES.map(async (t) => {
      const { data, error } = await this.client.from(t).select('*');
      if (error) throw error;
      s[t] = data || [];
    }));
    this.state = s;
  },
  applyRemote(p) {
    const t = p.table; if (!this.state[t]) return;
    const rows = this.state[t];
    if (p.eventType === 'DELETE') this.state[t] = rows.filter((r) => r.id !== p.old.id);
    else {
      const i = rows.findIndex((r) => r.id === p.new.id);
      if (i >= 0) rows[i] = p.new; else rows.push(p.new);
    }
    this.emit();
  },
  saveDemo() { if (!LIVE) try { localStorage.setItem(KEY, JSON.stringify(this.state)); } catch (e) { /* storage full or blocked */ } },
  resetDemo() { this.state = seed(); this.saveDemo(); this.emit(); },

  /* Write helpers: update memory first so the screen responds at once, then persist. */
  async put(table, row) {
    const rows = this.state[table];
    const i = rows.findIndex((r) => r.id === row.id);
    if (i >= 0) rows[i] = row; else rows.push(row);
    this.emit();
    if (LIVE) { const { error } = await this.client.from(table).upsert(row); if (error) { console.error(error); throw error; } }
    else this.saveDemo();
    return row;
  },
  async remove(table, id) {
    this.state[table] = this.state[table].filter((r) => r.id !== id);
    this.emit();
    if (LIVE) { const { error } = await this.client.from(table).delete().eq('id', id); if (error) throw error; }
    else this.saveDemo();
  },
  async upload(file, folder) {
    if (!LIVE) {
      return await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
    }
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
    const path = `${folder}/${uid('f')}.${ext}`;
    const { error } = await this.client.storage.from('proofs').upload(path, file, { contentType: file.type });
    if (error) throw error;
    return this.client.storage.from('proofs').getPublicUrl(path).data.publicUrl;
  },

  demoSignInAs(id) { this.me = id; localStorage.setItem('scfc-demo-me', id); this.emit(); },
  signOut() { this.me = null; if (!LIVE) localStorage.removeItem('scfc-demo-me'); else { this.state = Object.fromEntries(TABLES.map((t) => [t, []])); if (this.channel) { this.client.removeChannel(this.channel); this.channel = null; } } this.emit(); },
};

Store.uid = uid;
window.Store = Store;
})();
