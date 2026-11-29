/* 01 Home (Hero Home), 09 Home no match night, 19 Home new squad. */
(function () {
'use strict';
const U = UI;
const { esc, ic, arrow, av, avs, lbl } = U;

function greeting() {
  const h = Store.now().getHours();
  const part = h < 12 && h >= 5 ? 'Morning' : h < 17 && h >= 12 ? 'Afternoon' : 'Evening';
  return `Good ${part}, ${U.me().short}`;
}

/* Match night card on Home. Variants follow the "Match night card · Home" component. */
function nightCard() {
  const night = U.liveNight();
  const now = Store.now();
  const dateTxt = `${U.DAY[now.getDay()]}, ${now.getDate()} ${U.MON[now.getMonth()]}`;
  if (!night) {
    const last = Store.state.nights.filter((n) => n.status === 'ended').sort((a, b) => new Date(b.ended_at) - new Date(a.ended_at))[0];
    if (last && U.dayDiff(last.started_at) === 0) {
      const ms = U.nightMatches(last.id).filter((m) => m.status === 'approved');
      const goals = ms.reduce((s, m) => s + m.ga + m.gb, 0);
      const people = new Set(ms.flatMap((m) => m.a.concat(m.b))).size;
      const best = U.pairStats((m) => m.night_id === last.id)[0];
      return `<section class="card nc">
        <div class="nc-top">${lbl('ENDED')}<span class="muted w6">${dateTxt}</span></div>
        <p class="t21 w8">Match night ended</p>
        <div class="nc-stats">
          <div><b>${ms.length}</b><span>Matches</span></div><div><b>${goals}</b><span>Goals</span></div><div><b>${people}</b><span>Players</span></div>
        </div>
        ${best ? `<div class="nc-best">${ic('cup-star-gold', 21, 'raw')}<div class="grow"><p class="muted w6">Best pair of the night</p><p class="w8">${esc(U.pairName(best.ids))} · ${U.plural(best.won, 'win')}</p></div>${avs(best.ids)}</div>` : ''}
        <a class="btn btn-lg btn-block btn-soft" href="#/night/${last.id}">See all matches</a>
      </section>`;
    }
    return `<section class="card nc">
      <div class="nc-top">${lbl('TONIGHT')}<span class="muted w6">${dateTxt}</span></div>
      <div class="stack gap-4"><p class="t21 w8">No match night yet</p><p class="muted w6">Start one to log tonight's matches. You'll be the host.</p></div>
      <a class="btn btn-lg btn-block btn-primary" href="#/night/start">Start match night</a>
    </section>`;
  }
  const ms = U.nightMatches(night.id);
  const host = U.currentHost(night);
  const waiting = ms.filter((m) => m.status === 'waiting').length;
  const people = new Set(ms.flatMap((m) => m.a.concat(m.b))).size;
  const hostRow = `<a class="nc-host" href="#/night">${av(host)}<div class="grow"><p class="w7">Host · ${esc(U.player(host).name)}${host === Store.me ? ' (you)' : ''}</p>
      <p class="muted w6">${ms.filter((m) => m.status === 'approved').length} played · ${waiting} waiting · ${U.plural(people, 'player')}</p></div>
      <span class="see-all">Open${arrow()}</span></a>`;
  const m = ms[ms.length - 1];
  if (!m) {
    return `<section class="card nc">
      <div class="nc-top">${lbl('● LIVE', 'error')}<span class="muted w6">Started ${U.t12(night.started_at)}</span></div>
      <div class="stack gap-4"><p class="t21 w8">No matches yet</p><p class="muted w6">Play a game, then log the result. ${host === Store.me ? 'You approve each one.' : 'The host approves each one.'}</p></div>
      ${hostRow}
    </section>`;
  }
  const iHost = (host === Store.me && m.status === 'waiting' && !U.played(m, Store.me)) || (U.isSuper() && Actions.canApprove(m));
  const pending = m.status !== 'approved';
  const status = m.status === 'approved' ? lbl('Approved', 'success') : m.status === 'admin' ? lbl('Admin checks', 'info') : m.status === 'rejected' ? lbl('Rejected', 'error') : lbl('Waiting for host', 'warning');
  const sub = iHost ? `${U.matchTitle(m)} · ${host === Store.me ? 'You are host' : 'You can approve'}` : `${U.matchTitle(m)} · ${U.agoLong(m.at)}`;
  return `<section class="card nc${pending ? ' pending' : ''}">
    <div class="nc-top">${lbl('● LIVE', 'error')}<span class="muted w6">${esc(sub)}</span></div>
    <a class="nc-score" href="#/match/${m.id}">
      <div class="nc-pair">${avs(m.a)}<p class="w7">${esc(U.pairName(m.a))}</p></div>
      <div class="nc-mid"><p class="score">${m.ga} : ${m.gb}</p>${status}</div>
      <div class="nc-pair">${avs(m.b)}<p class="w7">${esc(U.pairName(m.b))}</p></div>
    </a>
    <div class="nc-share"><i style="flex:${m.ga || 0.15} 0 0"></i><i class="gap"></i><i class="b" style="flex:${m.gb || 0.15} 0 0"></i></div>
    ${iHost ? `<div class="row gap-12"><button class="btn btn-lg btn-outline grow" data-reject="${m.id}">Reject</button><button class="btn btn-lg btn-primary grow" data-approve="${m.id}">Approve</button></div>` : hostRow}
  </section>`;
}

function podium(stats) {
  const top = stats.slice(0, 3);
  if (!top.length) return '';
  const col = (s, rank) => {
    if (!s) return `<div class="pd-col"></div>`;
    const big = rank === 1;
    return `<a class="pd-col" href="#/pair/${encodeURIComponent(s.key)}">
      ${big ? ic('cup-star-gold', 34, 'raw') : ''}
      ${avs(s.ids, big ? 55 : 34, 'color')}
      <p class="w7 nowrap">${esc(U.pairName(s.ids))}</p>
      <span class="pd-wins${big ? ' first' : ''}">${s.won}/${s.played} wins</span>
      <i class="pd-gap"></i>
      <div class="step s${rank}"><b>${rank}</b></div>
    </a>`;
  };
  return `<div class="podium card-s">${col(top[1], 2)}${col(top[0], 1)}${col(top[2], 3)}</div>`;
}

function miniCard(m) {
  const w = U.winner(m);
  const side = (ids, g, win) => `<div class="mc-row${win ? ' win' : ''}">${avs(ids)}<p class="grow">${esc(U.pairName(ids))}</p><b>${g}</b></div>`;
  return `<a class="card mc" href="#/match/${m.id}">
    <p class="mc-no">MATCH ${m.no}</p>
    ${side(m.a, m.ga, w === 'a')}${side(m.b, m.gb, w === 'b')}
    <p class="mc-when"><b>${U.dayName(m.at)}</b><span>${U.t12(m.at)}</span>${m.status !== 'approved' ? ' ' + U.statusLabel(m) : ''}</p>
  </a>`;
}

function rankRow(s, mine) {
  return `<a class="lb-row${mine ? ' mine' : ''}" href="#/pair/${encodeURIComponent(s.key)}">
    <span class="rank">#${s.rank}</span>${avs(s.ids)}
    <p class="grow w7 ellipsis">${esc(U.pairName(s.ids, { you: true }))}</p>
    <span class="w6 nowrap">${s.won}/${s.played} wins</span>
  </a>`;
}

window.podiumHtml = podium;
const FILTERS = [['tonight', 'Tonight'], ['all', 'All'], ['mine', 'My matches'], ['week', 'This week']];

Screens.add('home', () => {
  const st = Store.state;
  const night = U.liveNight();
  const stats = U.pairStats();
  const any = st.matches.length > 0;
  let filter = sessionStorage.getItem('scfc-home-filter') || (night ? 'tonight' : 'all');
  const filtered = () => {
    let ms = U.sortedMatches().filter((m) => m.status !== 'rejected');
    if (filter === 'tonight') ms = night ? ms.filter((m) => m.night_id === night.id) : ms.filter((m) => U.dayDiff(m.at) === 0);
    if (filter === 'mine') ms = ms.filter((m) => U.played(m, Store.me));
    if (filter === 'week') ms = ms.filter((m) => U.dayDiff(m.at) < 7);
    return ms.slice(0, 8);
  };
  const unread = st.notifications.some((n) => n.to === Store.me && !n.read);
  const title = night ? 'Four players. countless bad decisions.' : 'Ready for a match?';
  const mineBest = stats.filter((s) => s.ids.includes(Store.me))[0];
  const rest = stats.slice(3, 6);
  const rows = rest.map((s) => rankRow(s, s === mineBest)).join('') + (mineBest && !rest.includes(mineBest) ? rankRow(mineBest, true) : '');
  const cards = () => { const ms = filtered(); return ms.length ? ms.map(miniCard).join('') : `<p class="muted w6 mc-empty">No matches here yet.</p>`; };

  const html = `<div class="screen home">
    <div class="hero"><div class="img" style="background-image:url('${esc(U.me().cover || 'assets/img/hero.jpg')}')"></div><div class="shade"></div></div>
    <header class="home-head">
      <i class="logo" role="img" aria-label="Salt City FC"></i>
      <a class="bell" href="#/notifications" aria-label="Notifications${unread ? ', unread' : ''}">${ic('bell-bing', 32)}${unread ? '<i class="dot"></i>' : ''}</a>
    </header>
    <div class="greet"><p>${esc(greeting())}</p><h1>${title}</h1></div>
    <div class="home-body">
      ${nightCard()}
      <a class="btn btn-lg btn-block btn-primary" href="#/log">${ic('add')}Log a match</a>
      ${any ? `
      <section class="stack gap-12">${U.sectionHead('Partners in crime', '#/leaderboard')}${stats.length ? podium(stats) : '<div class="card-s empty"><p>Top pairs show up once results are approved.</p></div>'}</section>
      <div class="chips home-chips" role="tablist">${FILTERS.map(([k, t]) => `<button class="chip${k === filter ? ' on' : ''}" data-f="${k}" role="tab" aria-selected="${k === filter}">${t}</button>`).join('')}</div>
      ${U.sectionHead('Crimes against football', '#/matches')}
      <div class="mc-strip">${cards()}</div>
      ${stats.length > 3 || mineBest ? `<section class="stack gap-12">${U.sectionHead('The hall of shame', '#/leaderboard')}<div class="card lb-card">${rows}</div></section>` : ''}
      ` : `
      <div class="card new-empty">
        <span class="ne-art">${ic('bill-list', 36)}</span>
        <p class="t17 w7">No matches yet</p>
        <p class="ne-text">Start a match night, play, and log your first result. Top pairs and the leaderboard fill in from there.</p>
      </div>`}
    </div>
  </div>`;
  return {
    html, nav: 'home', title: 'Home',
    mount(root) {
      root.querySelectorAll('[data-f]').forEach((b) => b.onclick = () => {
        filter = b.dataset.f; sessionStorage.setItem('scfc-home-filter', filter);
        root.querySelectorAll('[data-f]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', x === b); });
        root.querySelector('.mc-strip').innerHTML = cards();
      });
      const ap = root.querySelector('[data-approve]');
      if (ap) ap.onclick = () => Actions.approve(ap.dataset.approve);
      const rj = root.querySelector('[data-reject]');
      if (rj) rj.onclick = () => rejectSheet(U.matchById(rj.dataset.reject));
    },
  };
});
})();
