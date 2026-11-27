/* Salt City FC app shell: router, theme, nav bar and sign-in gate. Screens live in js/screens/*.js. */
(function () {
'use strict';
const { ic } = UI;
const routes = [];
const Screens = {
  /* path like 'match/:id'. fn(params, query) returns { html, mount?(root), nav?: 'home'|'matches'|'leaderboard'|'profile'|false, public? } */
  add(path, fn) {
    const keys = [];
    const re = new RegExp('^' + path.replace(/:([a-z]+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$');
    routes.push({ re, keys, fn });
  },
};
window.Screens = Screens;

/* ---------- Theme ---------- */
const Theme = {
  get() { try { return localStorage.getItem('scfc-theme') || 'system'; } catch (e) { return 'system'; } },
  set(v) { try { localStorage.setItem('scfc-theme', v); } catch (e) { /* ignore */ } Theme.apply(); },
  apply() {
    const v = Theme.get();
    const dark = v === 'dark' || (v === 'system' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    const m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', dark ? '#161c24' : '#f4f6f8');
  },
};
window.Theme = Theme;
Theme.apply();
if (window.matchMedia) matchMedia('(prefers-color-scheme: dark)').addEventListener('change', Theme.apply);

/* ---------- Router ---------- */
const go = (path, replace) => {
  const h = '#/' + path.replace(/^#?\/?/, '');
  if (replace) history.replaceState(null, '', h); else location.hash = h;
  if (replace) render();
};
const back = (fallback) => { if (history.length > 1 && App.depth > 0) history.back(); else go(fallback || 'home', true); };

function parse() {
  const raw = location.hash.replace(/^#\/?/, '') || 'home';
  const [path, qs] = raw.split('?');
  const query = Object.fromEntries(new URLSearchParams(qs || ''));
  for (const r of routes) {
    const m = path.match(r.re);
    if (m) { const params = {}; r.keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); }); return { r, params, query, path }; }
  }
  return null;
}

const NAV = [
  ['home', 'Home', 'home'], ['matches', 'Matches', 'bill-list'], ['log', '', 'add'],
  ['leaderboard', 'Leaderboard', 'cup-star'], ['profile', 'Profile', 'user-rounded'],
];
const navBar = (on) => `<nav class="nav" aria-label="Main">${NAV.map(([id, label, icon]) => id === 'log'
  ? `<a class="fab" href="#/log" aria-label="Log a match"><span>${ic(icon)}</span></a>`
  : `<a href="#/${id}" class="${on === id ? 'on' : ''}"${on === id ? ' aria-current="page"' : ''}>${ic(icon)}<span>${label}</span></a>`).join('')}</nav>`;

let current = null;
let scrollMemo = {};
function render(keepScroll) {
  const root = document.getElementById('app');
  const hit = parse();
  if (!Store.me && !(hit && hit.r.fn.isPublic)) { go('signin', true); return; }
  if (Store.me && hit && hit.r.fn.isPublic && hit.r.fn.guestOnly) { go('home', true); return; }
  if (!hit) { go('home', true); return; }
  const out = hit.r.fn(hit.params, hit.query) || {};
  if (out.redirect) { go(out.redirect, true); return; }
  const key = hit.path;
  if (current && current.cleanup) current.cleanup();
  const y = window.scrollY;
  root.innerHTML = out.html + (out.nav ? navBar(out.nav) : '');
  document.title = out.title ? `${out.title} · SCFC` : 'Salt City FC';
  current = { key, cleanup: null };
  if (out.mount) current.cleanup = out.mount(root) || null;
  if (keepScroll) window.scrollTo(0, y); else window.scrollTo(0, scrollMemo[key] || 0);
}

const App = { go, back, render, depth: 0, rerender: () => render(true) };
window.App = App;

window.addEventListener('hashchange', () => { scrollMemo[current && current.key] = window.scrollY; App.depth++; render(); });
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-back]');
  if (b) { e.preventDefault(); back(b.getAttribute('data-back') || 'home'); }
  const g = e.target.closest('[data-go]');
  if (g) { e.preventDefault(); go(g.getAttribute('data-go')); }
});

/* Re-render the open screen when data changes, unless the person is typing. */
let pending = false;
Store.on(() => {
  if (pending) return; pending = true;
  requestAnimationFrame(() => {
    pending = false;
    const a = document.activeElement;
    if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA') && a.closest('#app')) return;
    if (document.querySelector('.overlay')) return;
    render(true);
  });
});

document.addEventListener('DOMContentLoaded', async function start() {
  try { await Store.init(); }
  catch (e) {
    console.error(e);
    document.getElementById('app').innerHTML = `<div class="empty" style="padding-top:120px"><h3>Can't reach the server</h3><p>Check your connection and try again.</p><button class="btn btn-primary" onclick="location.reload()">Try again</button></div>`;
    return;
  }
  render();
});
})();
