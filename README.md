# ChartHabit US day-trading desk

A free, automatic US day-trading page for [charthabit.com](https://charthabit.com).
Every US trading day it scans thousands of stock charts, plans each opening-range
breakout before the entry, replays the rest of the day 10,000 times, and scores
every signal after the close. It also shows pre-market setups, news and SEC 8-K
filings, an earnings snapshot and the newest Congress trade reports.

## Credit

The tools are **[day-trader-skill](https://github.com/Jakeschincariol/day-trader-skill)
by Jake Schincariol**, MIT license, included here unchanged in the `trader-*`
folders (see `LICENSE` and `README.day-trader-skill.md`). The schedule, the results
scoring and the WordPress page are this repo's additions.

## How it works

| Part | What it does |
| --- | --- |
| `.github/workflows/dashboard.yml` | Runs every 15 minutes while the NYSE is open, before the open, after the close and every 4 hours at weekends. Each run queues the next one, and an environment with a wait timer holds it, because GitHub drops most cron runs. |
| `pipeline/next_run.py` | The timetable in New York time, with holidays and early closes. |
| `pipeline/run.py` | Decides what to run at that New York time, runs the tools, scores the signals after the close, writes `public/latest.json` to the `data` branch. |
| `pipeline/settings.json`, `pipeline/focus.txt` | How many signals a day, how often to scan, which stocks are featured first. |
| `wordpress/charthabit-dashboard.html` | The WordPress "Custom HTML" block: a few lines that load `desk.js` and `desk.css` from this repo through jsDelivr. |
| `wordpress/desk.js`, `wordpress/desk.css` | The page itself. It reads the JSON and draws it in the site's own fonts, colors and light or dark mode. |
| `wordpress/charthabit-dashboard-full.html` | The same page in one self-contained block, for sites that should not load anything from a CDN. |

The page uses 7 of the 11 tools: scanner, news, entry timer, exit planner, Time
Machine, earnings analyst and the Congress (Pelosi) tracker. Budget, risk, broker
and alerts work on each person's own account and limits, so the page links to
them for download instead.

## Setup

1. SEC EDGAR asks every program for a name and a contact address. The workflow sends
   the site's public address; the repository secret `SEC_USER_AGENT` (`Your Name you@example.com`)
   replaces it.
2. Repo Settings, Environments: four environments, each with only a wait timer: `wait-5m` (5 minutes),
   `wait-15m` (15), `wait-1h` (60) and `wait-4h` (240). Then run the workflow once by hand; it keeps itself going.
3. Paste `wordpress/charthabit-dashboard.html` into one Custom HTML block on a
   WordPress page. The block loads the page from a fixed commit, so a later push never
   changes the live page by surprise. To ship a new design, put the new
   commit hash (or a tag) after the @ in both lines of that block.

## Notes

- Prices come from Yahoo Finance's free, unofficial endpoints. They can lag,
  change or rate-limit, and their terms are written for personal use.
- Only breakouts from the last 15 minutes become signals, the newest first, and never one
  whose trade is already over, so a late scan does not show a finished move as if it were new.
- A signal that still came onto the page more than 20 minutes after its breakout, or after its
  trade was over, is listed as "posted late" and left out of the totals.
- Results: from the bar after the entry, the stop is checked before the target in
  every 5-minute bar (a bar that touches both counts as the stop), else the price
  at 3:55 PM New York (12:55 PM on a half day). A gap through the stop still counts as -1R.
- Not financial advice. Most people who day trade lose money.
