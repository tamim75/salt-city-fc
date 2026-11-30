/* Salt City FC shared helpers: formatting, stats and small UI pieces used by every screen. */
(function () {
'use strict';
const S = () => Store.state;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAYL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const ic = (name, size, extra) => {
  const u = `url(assets/icons/${name}.svg)`;
  const raw = extra && extra.split(' ').includes('raw');
  const style = raw ? `background-image:${u}` : `-webkit-mask-image:${u};mask-image:${u}`;
  return `<i class="ic${size ? ' ic-' + size : ''}${extra ? ' ' + extra : ''}" style="${style}" aria-hidden="true"></i>`;
};
const arrow = () => ic('arrow-forward', 16);

/* ---------- Time ---------- */
const d0 = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const dayDiff = (d) => Math.round((d0(Store.now()) - d0(d)) / 864e5);
const t12 = (d) => { d = new Date(d); const h = d.getHours(); return `${(h % 12) || 12}:${String(d.getMinutes()).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
const dayName = (d) => { const n = dayDiff(d); if (n === 0) return 'Today'; if (n === 1) return 'Yesterday'; d = new Date(d); return n < 7 ? DAYL[d.getDay()] : `${DAY[d.getDay()]}, ${d.getDate()} ${MON[d.getMonth()]}`; };
const dmy = (d) => { d = new Date(d); return `${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}`; };
const dm = (d) => { d = new Date(d); return `${d.getDate()} ${MON[d.getMonth()]}`; };
const ago = (d) => {
  const s = Math.max(0, (Store.now() - new Date(d)) / 1000);
  if (s < 90) return 'just now';
  if (s < 3600) return Math.round(s / 60) + 'm';
  if (s < 86400) return Math.round(s / 3600) + 'h';
  return Math.round(s / 86400) + 'd';
};
const agoLong = (d) => { const a = ago(d); return a === 'just now' ? a : a + ' ago'; };
const plural = (n, w, p) => `${n} ${n === 1 ? w : (p || w + 's')}`;

/* ---------- People ---------- */
const player = (id) => S().players.find((p) => p.id === id) || { id, name: 'Former member', short: 'Former', initials: '?', color: '#919eab' };
const me = () => player(Store.me);
const isAdmin = () => me().role === 'admin';
// A match stores one photo URL, or a JSON list of URLs when there are several.
const proofs = (m) => { const v = m && m.proof; if (!v) return []; if (v[0] === '[') { try { return JSON.parse(v).filter(Boolean); } catch (e) { return []; } } return [v]; };
// Super admin (Tamim): can approve anything, including matches he played in.
const isSuper = () => me().id === 'tamim';
const short = (id) => (id === Store.me ? 'You' : player(id).short);
const pairName = (ids, opts) => {
  const names = ids.map((id) => (opts && opts.you && id === Store.me ? 'You' : player(id).short));
  if (opts && opts.you) names.sort((a, b) => (a === 'You' ? -1 : b === 'You' ? 1 : 0));
  return names.join(' + ');
};
const firstLetter = (id) => (player(id).short || '?').charAt(0);

/* Avatar. kind: 'plain' (grey, one letter) or 'color' (brand colour, two letters). */
function av(id, size, kind, border) {
  const p = player(id);
  const cls = ['av'];
  if (size && size !== 34) cls.push('av-' + size);
  if (border) cls.push('b');
  if (kind === 'color') cls.push('col');
  const style = kind === 'color' ? ` style="background:${esc(p.color)}"` : '';
  const txt = kind === 'color' || kind === 'initials' ? p.initials : firstLetter(id);
  const img = p.photo ? `<img src="${esc(p.photo)}" alt="">` : '';
  return `<span class="${cls.join(' ')}"${style} title="${esc(p.name)}">${esc(txt)}${img}</span>`;
}
const avs = (ids, size, kind) => `<span class="avs">${ids.map((id) => av(id, size, kind, true)).join('')}</span>`;

/* ---------- Nights and matches ---------- */
const liveNight = () => S().nights.find((n) => n.status === 'live') || null;
const currentHost = (night) => { night = night || liveNight(); if (!night) return null; const h = night.hosts[night.hosts.length - 1]; return h ? h.player : null; };
const nightMatches = (nid) => S().matches.filter((m) => m.night_id === nid).sort((a, b) => new Date(a.at) - new Date(b.at));
const played = (m, id) => m.a.includes(id) || m.b.includes(id);
const winner = (m) => (m.ga > m.gb ? 'a' : m.gb > m.ga ? 'b' : null);
const matchById = (id) => S().matches.find((m) => m.id === id);
const nightById = (id) => S().nights.find((n) => n.id === id);
const counts = (m) => m.status === 'approved';
const sortedMatches = () => S().matches.slice().sort((a, b) => new Date(b.at) - new Date(a.at));
const matchTitle = (m) => `Match ${m.no}`;

/* ---------- Pair stats (pairs only, ranked by wins then goal diff) ---------- */
const pairKey = (ids) => ids.slice().sort().join('|');
function pairStats(filter) {
  const map = new Map();
  S().matches.filter(counts).filter(filter || (() => true)).forEach((m) => {
    [['a', 'b'], ['b', 'a']].forEach(([x, y]) => {
      const k = pairKey(m[x]);
      if (!map.has(k)) map.set(k, { key: k, ids: m[x].slice().sort((p, q) => (q === Store.me) - (p === Store.me)), played: 0, won: 0, lost: 0, drawn: 0, scored: 0, conceded: 0, matches: [], last: null });
      const s = map.get(k);
      const gx = x === 'a' ? m.ga : m.gb, gy = x === 'a' ? m.gb : m.ga;
      s.played++; s.scored += gx; s.conceded += gy;
      if (gx > gy) s.won++; else if (gx < gy) s.lost++; else s.drawn++;
      s.matches.push(m);
      if (!s.last || new Date(m.at) > new Date(s.last)) s.last = m.at;
    });
  });
  const list = [...map.values()];
  list.forEach((s) => { s.diff = s.scored - s.conceded; s.rate = s.played ? s.won / s.played : 0; });
  list.sort((p, q) => q.won - p.won || q.diff - p.diff || q.scored - p.scored || p.played - q.played);
  list.forEach((s, i) => { s.rank = i + 1; });
  return list;
}
function playerStats(id) {
  const s = { played: 0, won: 0, lost: 0, drawn: 0, scored: 0, conceded: 0 };
  S().matches.filter(counts).filter((m) => played(m, id)).forEach((m) => {
    const side = m.a.includes(id) ? 'a' : 'b';
    const gx = side === 'a' ? m.ga : m.gb, gy = side === 'a' ? m.gb : m.ga;
    s.played++; s.scored += gx; s.conceded += gy;
    if (gx > gy) s.won++; else if (gx < gy) s.lost++; else s.drawn++;
  });
  s.diff = s.scored - s.conceded;
  return s;
}
const signed = (n) => (n > 0 ? '+' + n : String(n));

/* ---------- Small pieces ---------- */
const lbl = (text, tone) => `<span class="lbl${tone ? ' ' + tone : ''}">${esc(text)}</span>`;
const sectionHead = (title, href, action) => `<div class="h-section"><h2>${esc(title)}</h2>${href ? `<a class="see-all" href="${href}">${esc(action || 'See all')}${arrow()}</a>` : ''}</div>`;
const topBar = (title, opts) => {
  opts = opts || {};
  const back = opts.back === false ? '' : `<button class="back" data-back aria-label="Back">${ic('arrow-back', 24)}</button>`;
  return `<header class="top">${back}<h1>${esc(title)}</h1>${opts.right || ''}</header>`;
};
const statusLabel = (m) => {
  if (m.status === 'approved') return lbl('Approved', 'success');
  if (m.status === 'admin') return lbl('Admin checks', 'info');
  if (m.status === 'rejected') return lbl('Rejected', 'error');
  return lbl('Waiting', 'warning');
};

function toast(text) {
  const t = document.createElement('div');
  t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = text;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}

/* Bottom sheet or centred dialog. Returns the element; data-close closes it. */
function modal(html, opts) {
  opts = opts || {};
  const o = document.createElement('div');
  o.className = 'overlay' + (opts.dialog ? ' mid' : '');
  o.innerHTML = opts.dialog ? `<div class="dialog" role="dialog" aria-modal="true">${html}</div>` : `<div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div><button type="button" class="sheet-x" data-close aria-label="Close">${ic('close', 20)}</button>${html}</div>`;
  const close = () => { o.remove(); document.removeEventListener('keydown', onKey); if (opts.onClose) opts.onClose(); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  o.addEventListener('click', (e) => { if (e.target === o || e.target.closest('[data-close]')) close(); });
  document.addEventListener('keydown', onKey);
  document.body.appendChild(o);
  o.close = close;
  const f = o.querySelector('input,textarea'); if (f && !opts.noFocus) setTimeout(() => f.focus(), 50);
  return o;
}
function confirmBox(o) {
  return new Promise((res) => {
    const m = modal(`<h3 class="t21 w8" style="margin:0 0 8px">${esc(o.title)}</h3>
      <p class="t15 muted" style="line-height:22px;margin-bottom:24px">${esc(o.text || '')}</p>
      <div class="stack gap-8"><button class="btn btn-block ${o.danger ? 'btn-danger' : 'btn-primary'}" data-yes>${esc(o.yes || 'Confirm')}</button>
      <button class="btn btn-block btn-outline" data-close>${esc(o.no || 'Cancel')}</button></div>`, { dialog: true, onClose: () => res(false), noFocus: true });
    m.querySelector('[data-yes]').onclick = () => { res(true); m.remove(); };
  });
}

/* Match card (component 66:89): two pairs, the losing pair faded, score and time in the middle. */
function matchCard(m, opts) {
  opts = opts || {};
  const w = winner(m);
  const pair = (ids, side) => `<div class="mcard-pair${w && w !== side ? ' lose' : ''}">${avs(ids)}<p>${esc(pairName(ids))}</p></div>`;
  const sub = opts.sub || (m.status === 'approved' ? t12(m.at) : '');
  return `<a class="mcard" href="#/match/${m.id}">
    ${pair(m.a, 'a')}
    <div class="mcard-mid"><p class="mcard-score">${m.ga} : ${m.gb}</p>${sub ? `<p class="mcard-time">${esc(sub)}</p>` : ''}${m.status !== 'approved' ? statusLabel(m) : ''}</div>
    ${pair(m.b, 'b')}
  </a>`;
}

window.UI = { matchCard, esc, ic, arrow, t12, dayName, dmy, dm, ago, agoLong, dayDiff, plural, player, me, isAdmin, isSuper, proofs, short, pairName, av, avs,
  liveNight, currentHost, nightMatches, played, winner, matchById, nightById, sortedMatches, matchTitle, pairKey, pairStats, playerStats,
  signed, lbl, sectionHead, topBar, statusLabel, toast, modal, confirmBox, MON, DAY };
})();
