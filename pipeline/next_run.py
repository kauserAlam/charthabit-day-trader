#!/usr/bin/env python3
"""Decides whether this run has work to do and how long the next one waits.

GitHub drops or delays most cron events of a small repository, so the updates
do not depend on cron. Every run queues the next one, and a GitHub environment
with a wait timer holds it until its turn (no machine is running meanwhile).
The cron entries in the workflow only restart this chain if it ever stops.

Prints lines for $GITHUB_OUTPUT:
  due=true|false       run the tools now, or only pass the turn on
  next=wait-15m        the environment that holds the next run
  why=...              one line for the log

New York time decides everything, with the NYSE holidays and the 1:00 PM early
closes from trader-alerts. Standard library only.
"""

import argparse
import datetime as dt
import importlib.util
import json
import sys
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent.parent
NY = ZoneInfo("America/New_York")
UTC = dt.timezone.utc

# (minutes, how much shorter than that the gap may be), longest first.
# Each one is an environment of the repository with that wait timer.
WAITS = [("wait-4h", 240, 10), ("wait-1h", 60, 5), ("wait-15m", 15, 3), ("wait-5m", 5, 5)]


def load_calendar():
    spec = importlib.util.spec_from_file_location("alerts", str(ROOT / "trader-alerts" / "alerts.py"))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def closes_at(cal, day):
    """Minutes after midnight of the close, or None when the NYSE is shut that day."""
    if day.weekday() >= 5 or day.isoformat() in cal.NYSE_HOLIDAYS:
        return None
    return 13 * 60 if day.isoformat() in cal.NYSE_EARLY_CLOSE else 16 * 60


def slots(cal, day):
    """The minutes (New York) at which the page's data is updated on that day."""
    end = closes_at(cal, day)
    if end is None:                                   # weekend or holiday: news and Congress reports
        return [m for m in range(20, 24 * 60, 240)]
    out = [4 * 60 + 30, 7 * 60, 8 * 60 + 30, 8 * 60 + 45, 9 * 60, 9 * 60 + 15, 9 * 60 + 31]
    m = 9 * 60 + 51                                   # the first 5-minute bar after the range closes at 9:50
    while m < end:
        out.append(m)
        m += 15
    return out + [end + 8, end + 98, end + 270]       # results, late filings, evening


def around(cal, now):
    """(latest slot at or before now, first slot after now), as New York datetimes."""
    before, after = None, None
    for d in range(-4, 8):
        day = now.date() + dt.timedelta(days=d)
        for m in slots(cal, day):
            t = dt.datetime.combine(day, dt.time(m // 60, m % 60), NY)
            if t <= now:
                before = t if before is None or t > before else before
            elif after is None or t < after:
                after = t
    return before, after


def pick(minutes):
    for name, length, slack in WAITS:
        if minutes >= length - slack:
            return name
    return WAITS[-1][0]


def decide(cal, now, last_run, forced):
    before, after = around(cal, now)
    due = forced or last_run is None or last_run < before
    left = (after - now).total_seconds() / 60
    if left < 2:                                      # the slot is about to start: this run covers it
        due = True
        after = around(cal, after + dt.timedelta(seconds=1))[1]
        left = (after - now).total_seconds() / 60
    return {"due": due, "next": pick(left), "slot": before, "after": after, "left": left}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--home", required=True, help="the data folder (state.json has the last run)")
    ap.add_argument("--force", action="store_true", help="run the tools whatever the time (a push or a click)")
    ap.add_argument("--waited", default="", help="the environment that held this run, if any")
    ap.add_argument("--queued-at", default="", help="when this run was queued (seconds since 1970)")
    ap.add_argument("--now", help='pretend it is this New York time, "YYYY-MM-DD HH:MM"')
    a = ap.parse_args(argv)
    now = (dt.datetime.strptime(a.now, "%Y-%m-%d %H:%M").replace(tzinfo=NY) if a.now
           else dt.datetime.now(UTC).astimezone(NY))
    last = None
    try:
        with open(Path(a.home) / "state.json", encoding="utf-8") as fh:
            last = dt.datetime.fromisoformat(str(json.load(fh).get("last_run")).replace("Z", "+00:00"))
    except (OSError, ValueError, AttributeError):
        pass
    # Safety: an environment without its wait timer would let the runs chase each other.
    length = {n: m for n, m, _ in WAITS}.get(a.waited)
    if length and a.queued_at.isdigit():
        held = (dt.datetime.now(UTC).timestamp() - int(a.queued_at)) / 60
        if held < length * 0.6:
            print("due=false\nnext=\nwhy=%s held this run for %.1f of %d minutes: set its wait timer in "
                  "Settings, Environments" % (a.waited, held, length))
            return 0
    d = decide(load_calendar(), now, last, a.force)
    print("due=%s" % ("true" if d["due"] else "false"))
    print("next=%s" % d["next"])
    print("why=New York %s; last run %s; slot %s; next slot %s in %d min" % (
        now.strftime("%a %H:%M"), last.astimezone(NY).strftime("%a %H:%M") if last else "never",
        d["slot"].strftime("%a %H:%M"), d["after"].strftime("%a %H:%M"), round(d["left"])))
    return 0


if __name__ == "__main__":
    sys.exit(main())
