# Salt City FC

A small website for our 2v2 FC nights. Log a match, the host approves it, and the pair leaderboard updates.

- Any player can pair with anyone. The leaderboard ranks pairs only.
- One host per match night approves results. The host can hand over, and 4 members agreeing moves the host.
- The host's own matches, and anything still waiting when the night ends, go to an admin.
- Only squad emails can sign in. A member's email alone signs them in until they add a password.

Plain HTML, CSS and JavaScript. No build step. Data lives in Supabase and the site is hosted on GitHub Pages.

## Try it

Open `index.html` through any local web server, for example `python3 -m http.server`. With `js/config.js` left empty, the site runs in demo mode: it starts blank, uses the squad list in `js/data.js`, and saves only in your browser.

## Go live

See [SETUP.md](SETUP.md).
