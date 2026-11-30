/* Salt City FC data layer.
   Demo mode (no Supabase config): starts blank with just the squad roster, kept in this browser.
   Live mode: every table is loaded from Supabase, kept in memory, and changes are written back. */
(function () {
'use strict';
const CFG = window.SCFC_CONFIG || {};
const LIVE = !!(CFG.supabaseUrl && CFG.supabaseAnonKey && window.supabase);
const KEY = 'scfc-demo-v2';
const TABLES = ['players', 'nights', 'matches', 'host_requests', 'nominations', 'reports', 'comments', 'reactions', 'notifications'];

const uid = (p) => p + Math.random().toString(36).slice(2, 10);

/* ---------- Squad roster (demo mode only; live mode reads the players table) ---------- */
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

/* No sample matches: the squad starts blank. Only the roster exists, because sign-in is limited to squad emails. */
function seed() {
  const s = Object.fromEntries(TABLES.map((t) => [t, []]));
  const now = Date.now();
  PLAYERS.forEach(([id, name, short, initials, color, role]) => s.players.push({
    id, name, short, initials, color, role, email: id + '@saltcity.fc', photo: null, cover: null,
    joined_at: new Date(now).toISOString(), active: true, setup_done: true, has_password: false, ign: '',
  }));
  return s;
}

/* ---------- Store ---------- */
const listeners = new Set();
const Store = {
  live: LIVE,
  state: null,
  me: null,          // player id of the signed-in member
  client: null,
  now() { return new Date(); },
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
    const exists = i >= 0;
    if (exists) rows[i] = row; else rows.push(row);
    this.emit();
    // Update existing rows instead of upsert: upsert also needs insert rights, which members don't have on players.
    if (LIVE) { const { error } = exists ? await this.client.from(table).update(row).eq('id', row.id) : await this.client.from(table).insert(row); if (error) { console.error(error); throw error; } }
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
