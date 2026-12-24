#!/usr/bin/env python3
"""ChartHabit day-trading dashboard: the one entry point the schedule runs.

It runs the free tools of day-trader-skill (Jake Schincariol, MIT license; the
trader-* folders next to this one, unchanged) at the right New York times and
writes one public file, public/latest.json, that the charthabit.com page reads.

What runs when (New York time, decided again on every run):
  every run            market clock; news headlines and SEC 8-Ks
  once a day           symbol universe (weekly), pre-market daily scan, earnings
  9:45 AM to 3:30 PM   opening-range breakout scan (every 15 min to 11:30, then
                       hourly). Up to 6 featured breakouts a day, the newest first,
                       get the Entry Timer, the Exit Planner and the Time Machine.
  after the close      each featured signal is scored on the day's real bars. One
                       that came onto the page too late to trade is not counted
  every 3 hours        Congress trade filings (House Clerk PTRs)

Standard library only (Python 3.9+).

  python3 pipeline/run.py --home data
  python3 pipeline/run.py --home /tmp/demo --demo path/to/day-trader-skill/tests/fixtures
"""

import argparse
import datetime as dt
import importlib.util
import json
import os
import subprocess
import sys
import tempfile
import time
import traceback
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent.parent
HERE = Path(__file__).resolve().parent
NY = ZoneInfo("America/New_York")
UTC = dt.timezone.utc
SCHEMA = 1
HISTORY_V = 3
OPEN_MIN = 9 * 60 + 30

TOOL = {
    "clock": "trader-alerts/alerts.py",
    "scan": "trader-scanner/scan.py",
    "entry": "trader-entry/entry.py",
    "exit": "trader-exit/exit.py",
    "tm": "trader-timemachine/timemachine.py",
    "news": "trader-news/news.py",
    "facts": "trader-analyst/facts.py",
    "ptr": "trader-pelosi/ptr.py",
}

# trader/config.json for the tools. No SEC user agent here: the tools read
# SEC_USER_AGENT from the environment (a GitHub Actions secret).
TOOL_CONFIG = {
    "no_entries_before": "09:45",
    "no_entries_after": "15:30",
    "flat_by": "15:55",
    "min_reward_risk": 1.0,
    "paper": True,
}

DEFAULTS = {
    "featured_per_day": 6, "featured_per_run": 3, "featured_min_price": 20, "featured_max_age_min": 15,
    "late_after_min": 20,
    "orb_every_min_early": 15, "orb_early_until": "11:30", "orb_every_min_late": 60,
    "universe_max_age_days": 7,
    "news_hours": 36, "news_filing_hours": 168, "news_max_items": 30, "news_max_filings": 6, "news_max_tickers": 14,
    "news_core": ["SPY", "QQQ", "AAPL", "MSFT", "NVDA", "AMZN", "TSLA"],
    "earnings_tickers": ["AAPL", "MSFT", "NVDA", "AMZN", "GOOGL", "META", "TSLA"], "earnings_max": 10,
    "congress_every_hours": 3, "congress_fetch_per_run": 10, "congress_keep": 40,
    "public_scan_hits": 40, "public_results_days": 20, "results_keep_days": 250,
    "results_days_back": 12, "max_run_seconds": 780,
}

# The October 19 2026 example of day-trader-skill, offline, for --demo.
DEMO_NOW = "2026-10-19 10:50"
DEMO = {
    "symdir": "trader-scanner/symdir",
    "daily": ("trader-scanner/daily-spark-2026-10-19.json", "2026-10-19 09:00"),
    "orb": ("trader-scanner/wall5m-2026-10-19.json.gz", "2026-10-19 10:15"),
    "entry": ("trader-entry/TSLA-2026-10-19-5m.json", "2026-10-19 10:15"),
    "exit_now": "2026-10-19 10:16",
    "tm": ("trader-timemachine/TSLA-60d5m.json.gz", "2026-10-19 10:50"),
    "news": ("trader-news", "2026-10-19T10:15:00-04:00", ["TSLA", "AAPL", "KO"]),
    "facts": ("trader-analyst", ["AAPL", "KO"]),
    "ptr": ("trader-pelosi/2026FD.zip", "2026-10-13",
            ["trader-pelosi/ptr-20035143.txt", "trader-pelosi/ptr-20035590.txt"]),
}


# ---------------------------------------------------------------- small helpers

def read_json(path, default=None):
    try:
        with open(path, encoding="utf-8") as fh:
            return json.load(fh)
    except (OSError, ValueError):
        return default


def write_json(path, obj, compact=False):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=str(path.parent), prefix=".tmp-", suffix=".json")
    with os.fdopen(fd, "w", encoding="utf-8") as fh:
        if compact:
            json.dump(obj, fh, ensure_ascii=False, separators=(",", ":"))
        else:
            json.dump(obj, fh, ensure_ascii=False, indent=1)
        fh.write("\n")
    os.chmod(tmp, 0o644)
    os.replace(tmp, path)


def last_line(text):
    lines = [x.strip() for x in (text or "").splitlines() if x.strip()]
    return lines[-1][:300] if lines else ""


def hm(s):
    """'09:30', '15:55' or '9:50 AM' -> minutes after midnight."""
    s = (s or "").strip().upper()
    ampm = s[-2:] if s[-2:] in ("AM", "PM") else None
    if ampm:
        s = s[:-2].strip()
    h, m = (int(x) for x in s.split(":")[:2])
    if ampm == "PM" and h != 12:
        h += 12
    if ampm == "AM" and h == 12:
        h = 0
    return h * 60 + m


def clock12(minutes):
    h, m = divmod(int(minutes), 60)
    return "%d:%02d %s" % ((h - 1) % 12 + 1, m, "AM" if h < 12 else "PM")


def iso(t):
    return t.astimezone(UTC).isoformat(timespec="seconds").replace("+00:00", "Z")


def parse_iso(s):
    try:
        t = dt.datetime.fromisoformat(str(s).replace("Z", "+00:00"))
        return t if t.tzinfo else t.replace(tzinfo=UTC)
    except (TypeError, ValueError):
        return None


def load_module(name, rel):
    spec = importlib.util.spec_from_file_location(name, str(ROOT / rel))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def company(name):
    """'Tesla, Inc. - Common Stock' -> 'Tesla, Inc.'"""
    if not name:
        return None
    for cut in (" - Common Stock", " Common Stock", " - Class A Common Stock", " Class A Common Stock",
                " - Ordinary Shares", " Ordinary Shares", " - American Depositary Shares",
                " American Depositary Shares"):
        i = name.find(cut)
        if i > 0:
            return name[:i].strip(" -,")
    return name.strip()


# ---------------------------------------------------------------- scoring a signal after the close

def flat_slot(flat_by):
    """The 5-minute bar (0 = 9:30) whose close is at flat_by: 15:55 -> 76, 16:00 -> 77."""
    return (hm(flat_by) - OPEN_MIN) // 5 - 1


def score(plan, day, last_slot):
    """Score one long day trade on the day's real 5-minute bars ({slot: bar}).
    Same rule as the Time Machine's history: from the bar after the entry bar,
    the stop is checked before the target in every bar (a bar that touches both
    counts as the stop), else the close of the last bar. R: the target's R at the
    target, -1 at the stop (a gap through the stop can fill worse), else
    (close - entry) / risk. Returns None while no bar after the entry is in."""
    entry, stop, target = float(plan["entry"]), float(plan["stop"]), float(plan["target"])
    risk = entry - stop
    if risk <= 0:
        return None
    k = int(plan["entry_bar"])
    slots = sorted(s for s in day if k < s <= last_slot)
    if not slots:
        return None
    for s in slots:
        b = day[s]
        if b["l"] <= stop:
            return {"outcome": "stop", "exit_price": round(stop, 2), "exit_time": clock12(OPEN_MIN + 5 * (s + 1)),
                    "R": -1.0}
        if b["h"] >= target:
            return {"outcome": "target", "exit_price": round(target, 2),
                    "exit_time": clock12(OPEN_MIN + 5 * (s + 1)), "R": round((target - entry) / risk, 2)}
    s = slots[-1]
    c = day[s]["c"]
    return {"outcome": "close", "exit_price": round(c, 2), "exit_time": clock12(OPEN_MIN + 5 * (s + 1)),
            "R": round((c - entry) / risk, 2), "complete": s == last_slot}


def totals(signals):
    done = [s for s in signals if s.get("result") and s["result"].get("R") is not None and not s.get("late")]
    n = len(done)
    if not n:
        return {"signals": 0}
    Rs = [s["result"]["R"] for s in done]
    count = lambda o: sum(1 for s in done if s["result"]["outcome"] == o)
    return {"signals": n, "target": count("target"), "stop": count("stop"), "close": count("close"),
            "green": sum(1 for r in Rs if r > 0), "win_rate": round(sum(1 for r in Rs if r > 0) / n, 3),
            "avg_R": round(sum(Rs) / n, 3), "sum_R": round(sum(Rs), 2)}


# ---------------------------------------------------------------- the run

class Run:
    def __init__(self, home, demo=None, now=None, only=None):
        self.home = Path(home).resolve()
        self.trader = self.home / "trader"
        self.public = self.home / "public"
        self.demo = Path(demo).resolve() if demo else None
        self.only = set(only.split(",")) if only else None
        self.settings = dict(DEFAULTS)
        self.settings.update(read_json(HERE / "settings.json", {}) or {})
        if self.demo and not now:
            now = DEMO_NOW
        self.pinned = bool(now)
        if now:
            t = dt.datetime.strptime(now, "%Y-%m-%d %H:%M").replace(tzinfo=NY)
            self.now = t.astimezone(UTC)
        else:
            self.now = dt.datetime.now(UTC)
        self.ny = self.now.astimezone(NY)
        self.today = self.ny.date().isoformat()
        self.started = time.time()
        self.errors, self.ran = [], []
        self.state = read_json(self.home / "state.json", {}) or {}
        self.clock, self.phase = {}, "closed"
        self.names = {}
        (self.trader / "state").mkdir(parents=True, exist_ok=True)
        write_json(self.trader / "config.json", TOOL_CONFIG)
        if not (self.trader / "none.json").exists():
            write_json(self.trader / "none.json", {})

    # -- plumbing
    def fx(self, rel):
        return str(self.demo / rel)

    def err(self, where, message):
        self.errors.append({"job": where, "message": str(message)[:300]})
        print("  ! %s: %s" % (where, message), file=sys.stderr)

    def left(self):
        return self.settings["max_run_seconds"] - (time.time() - self.started)

    def tool(self, name, args, timeout=1200):
        """Run one tool with --json output from the data folder; parsed JSON or None."""
        cmd = [sys.executable, "-I", str(ROOT / TOOL[name])] + [str(a) for a in args]
        timeout = max(30, min(timeout, int(self.left()) + 60))
        env = dict(os.environ)
        if self.demo:  # offline: nothing is sent anywhere, the SEC parts just need a name to run
            env.setdefault("SEC_USER_AGENT", "ChartHabit Demo demo@example.com")
        try:
            p = subprocess.run(cmd, cwd=str(self.home), capture_output=True, text=True, timeout=timeout, env=env)
        except subprocess.TimeoutExpired:
            self.err(name, "timed out after %ds" % timeout)
            return None
        out = (p.stdout or "").strip()
        if out:
            try:
                return json.loads(out)
            except ValueError:
                pass
        self.err(name, last_line(p.stderr) or last_line(out) or "exit %d" % p.returncode)
        return None

    def due(self, key, minutes):
        t = parse_iso(self.state.get(key))
        return t is None or (self.now - t).total_seconds() >= minutes * 60 - 30

    def mark(self, key):
        self.state[key] = iso(self.now)

    def job(self, name, fn):
        if self.only and name not in self.only:
            return
        t0 = time.time()
        try:
            did = fn()
        except Exception as e:  # one job never stops the others
            self.err(name, "%s: %s" % (type(e).__name__, e))
            traceback.print_exc()
            did = True
        if did:
            self.ran.append({"job": name, "seconds": round(time.time() - t0, 1)})

    # -- jobs
    def do_clock(self):
        args = ["clock", "--json"]
        if self.pinned:
            args += ["--now", self.ny.strftime("%Y-%m-%d %H:%M")]
        self.clock = self.tool("clock", args) or {}
        m = self.ny.hour * 60 + self.ny.minute
        c = self.clock
        if not c:
            wd = self.ny.weekday() < 5
            self.phase = ("closed" if not wd else "premarket" if m < OPEN_MIN else
                          "opening_range" if m < OPEN_MIN + 15 else "open" if m < 16 * 60 else "after_close")
        elif c.get("open"):
            self.phase = "opening_range" if m < hm(c.get("opens") or "09:30") + 15 else "open"
        elif c.get("reason") == "before the open":
            self.phase = "premarket"
        elif c.get("reason") == "after the close":
            self.phase = "after_close"
        else:
            self.phase = "closed"
        return True

    def load_names(self):
        p = self.trader / "universe.txt"
        try:
            with open(p, encoding="utf-8") as fh:
                for line in fh:
                    if "|" in line:
                        s, n = line.rstrip("\n").split("|", 1)
                        self.names[s.strip()] = company(n)
        except OSError:
            pass

    def do_universe(self):
        p = self.trader / "universe.txt"
        if p.exists() and not self.due("universe_at", self.settings["universe_max_age_days"] * 1440):
            return False
        args = ["universe", "--out", "trader/universe.txt", "--json"]
        if self.demo:
            args += ["--offline", self.fx(DEMO["symdir"])]
        if self.tool("scan", args, timeout=300) is not None:
            self.mark("universe_at")
        return True

    def do_daily(self):
        if not self.demo and self.state.get("daily_for") == self.today:
            return False
        args = ["daily", "--out", "trader/daily.json", "--json", "--quiet"]
        if self.demo:
            f, now = DEMO["daily"]
            args += ["--offline", self.fx(f), "--now", now, "--min-volume", "0"]
        if self.tool("scan", args, timeout=1500) is not None:
            self.state["daily_for"] = self.today
            self.mark("daily_at")
        return True

    def orb_due(self):
        if self.demo:
            return True
        if self.phase != "open":
            return False
        m = self.ny.hour * 60 + self.ny.minute
        if m > hm(TOOL_CONFIG["no_entries_after"]) + 5:
            return False
        every = (self.settings["orb_every_min_early"] if m <= hm(self.settings["orb_early_until"])
                 else self.settings["orb_every_min_late"])
        return self.state.get("orb_for") != self.today or self.due("orb_at", every)

    def do_orb(self):
        if not self.orb_due():
            return False
        args = ["orb", "--out", "trader/orb.json", "--json", "--quiet"]
        if self.demo:
            f, now = DEMO["orb"]
            args += ["--offline", self.fx(f), "--now", now, "--min-price", "0"]
        doc = self.tool("scan", args, timeout=1200)
        if doc is not None:
            self.state["orb_for"] = self.today
            self.mark("orb_at")
            self.feature(doc)
        return True

    def signals_path(self, day=None):
        return self.trader / "signals" / ("%s.json" % (day or self.today))

    def feature(self, orb):
        """Entry Timer -> Exit Planner -> Time Machine for new breakouts: the newest first, widely followed names
        before the rest."""
        path = self.signals_path()
        doc = read_json(path, {"date": self.today, "signals": []})
        have = {s["symbol"] for s in doc["signals"]}
        room = self.settings["featured_per_day"] - len(have)
        if room <= 0:
            return
        hits = [h for h in orb.get("hits", []) if h.get("symbol") and h["symbol"] not in have]
        if not self.demo:
            # A signal has to reach the page while it is still fresh. A scan that comes late in the
            # day still lists the morning's breakouts, but never presents them as new signals.
            minute = self.ny.hour * 60 + self.ny.minute
            hits = [h for h in hits if h.get("at") and minute - hm(h["at"]) <= self.settings["featured_max_age_min"]]
            hits.sort(key=lambda h: -hm(h["at"]))
        focus = set()
        try:
            with open(HERE / "focus.txt", encoding="utf-8") as fh:
                focus = {x.strip().upper() for x in fh if x.strip() and not x.startswith("#")}
        except OSError:
            pass
        if self.demo:
            picks = [h for h in hits if h["symbol"] == "TSLA"][:1]
        else:
            first = [h for h in hits if h["symbol"] in focus]
            rest = [h for h in hits if h["symbol"] not in focus
                    and (h.get("price") or 0) >= self.settings["featured_min_price"]]
            picks = first + rest
        want, added = min(room, self.settings["featured_per_run"]), 0
        for h in picks[:want * 3]:
            if added >= want:
                break
            if self.left() < 120:
                self.err("featured", "out of time before %s" % h["symbol"])
                break
            rec = self.one_signal(h)
            if rec is None:
                continue
            doc["signals"].append(rec)
            write_json(path, doc)
            added += 1

    def trade_over(self, sym, plan):
        """True when today's bars have already reached the stop or the target. A finished trade is not a signal."""
        if self.demo:
            return False
        now = self.now if self.pinned else dt.datetime.now(UTC)  # the scan took a few minutes
        try:
            tm = load_module("timemachine", TOOL["tm"])
            _, bars, _ = tm.parse_bars(tm.chart_result(tm.fetch_chart(sym), sym), now.replace(tzinfo=None))
            res = score(plan, tm.split_sessions(bars).get(self.today, {}),
                        flat_slot(plan.get("flat_by") or TOOL_CONFIG["flat_by"]))
        except Exception as e:
            self.err("featured", "%s: %s" % (sym, e))
            return False
        return bool(res) and res["outcome"] in ("stop", "target")

    def one_signal(self, hit):
        """The record of one featured breakout, or None when the trade is already over."""
        sym = hit["symbol"]
        rec = {"symbol": sym, "added_at": iso(self.now),
               "scan": {k: hit.get(k) for k in ("at", "pct_over", "or_high", "or_low")}}
        e_path, p_path, t_path = ("trader/work/%s-%s.json" % (x, sym) for x in ("entry", "plan", "tm"))
        (self.trader / "work").mkdir(parents=True, exist_ok=True)
        args = ["check", sym, "--json", "--write", e_path]
        if self.demo:
            f, now = DEMO["entry"]
            args += ["--offline", self.fx(f), "--now", now]
        ent = self.tool("entry", args, timeout=120)
        if not ent or ent.get("status") != "triggered":
            rec["status"] = (ent or {}).get("status") or "error"
            rec["reason"] = (ent or {}).get("reason")
            return rec
        trg, rng = ent.get("trigger") or {}, ent.get("opening_range") or {}
        rec["entry"] = {"time": trg.get("time"), "price": trg.get("price"), "volume_x": trg.get("volume_x"),
                        "pct_over": trg.get("pct_over"), "or_high": rng.get("high"), "or_low": rng.get("low"),
                        "reason": ent.get("reason")}
        args = ["plan", "--from", e_path, "--write", p_path, "--json"]
        if self.demo:
            args += ["--now", DEMO["exit_now"]]
        plan = self.tool("exit", args, timeout=120)
        if not plan or plan.get("entry") is None:
            rec["status"] = "no_plan"
            return rec
        rec["plan"] = {k: plan.get(k) for k in ("date", "entry", "entry_time", "entry_bar", "stop", "stop_label",
                                                 "target", "target_r", "target_label", "risk_per_share",
                                                 "reward_risk", "flat_by", "warnings")}
        if self.trade_over(sym, rec["plan"]):
            return None
        rec["status"] = "triggered"
        args = ["run", "--plan", p_path, "--json", "--write", t_path]
        if self.demo:
            f, now = DEMO["tm"]
            args += ["--offline", self.fx(f), "--now", now]
        tm = self.tool("tm", args, timeout=600)
        if tm:
            mc, h = tm.get("mc") or {}, tm.get("history") or {}
            rec["tm"] = {
                "replays": mc.get("replays"), "p_target": mc.get("p_target"), "p_stop": mc.get("p_stop"),
                "p_neither": mc.get("p_neither"), "p_green": mc.get("p_green"), "avg_R": mc.get("avg_R"),
                "median_close": mc.get("median_close"), "p5_close": mc.get("p5_close"),
                "p95_close": mc.get("p95_close"), "until": mc.get("until"),
                "pool_sessions": mc.get("pool_sessions"), "bands": mc.get("bands"),
                "verdict": tm.get("verdict"), "notes": tm.get("verdict_notes"),
                "history": {k: h.get(k) for k in ("sessions", "triggered", "target", "stop", "close", "green",
                                                  "avg_R")},
                "history_trades": (h.get("trades") or [])[-12:],
            }
        return rec

    def closes_on(self, date):
        """Minutes after midnight (New York) of the close on that date: 16:00, or 13:00 on an early close."""
        c = self.tool("clock", ["clock", "--json", "--now", date + " 12:00"]) or {}
        return hm(c.get("closes") or "16:00")

    def do_results(self):
        """Score every featured signal on the day's real bars, today's after the close and any
        earlier day that still has a signal without a result."""
        if self.demo:
            return self.demo_results()
        hist = read_json(self.public / "history.json", {"days": []}) or {"days": []}
        known = {d["date"]: d for d in hist["days"]}
        current = hist.get("v") == HISTORY_V  # else write the public rows of every day again
        files = sorted((self.trader / "signals").glob("*.json"))[-self.settings["results_days_back"]:]
        dates = [f.stem for f in files]
        if self.phase == "after_close" and self.today not in dates:
            dates.append(self.today)  # a day without a signal is part of the record too
        did = False
        for date in dates:
            if date > self.today:
                continue
            closes = self.closes_on(date)
            if date == self.today and not (self.phase == "after_close"
                                           and self.ny.hour * 60 + self.ny.minute >= closes + 5):
                continue
            doc = read_json(self.signals_path(date), {"date": date, "signals": []}) or {"date": date, "signals": []}
            fired = [s for s in doc["signals"] if s.get("status") == "triggered" and s.get("plan")]
            todo = [s for s in fired if not (s.get("result") or {}).get("outcome")]
            if date in known and current and (not todo or doc.get("score_tries", 0) >= 8):
                continue
            if todo:
                self.score_day(date, todo, closes)
                doc["score_tries"] = doc.get("score_tries", 0) + 1
            before = [s.get("late") for s in fired]
            for s in fired:
                s["late"] = self.posted_late(s, date)
            if todo or before != [s["late"] for s in fired]:
                write_json(self.signals_path(date), doc)
            self.publish_day(date, doc, known)
            did = True
        if did:
            hist["v"] = HISTORY_V
            hist["days"] = sorted(known.values(), key=lambda d: d["date"])[-self.settings["results_keep_days"]:]
            write_json(self.public / "history.json", hist, compact=True)
        if self.today in known and self.phase == "after_close":
            self.state["results_for"] = self.today
        return did

    def posted_late(self, s, date):
        """True when nobody could have taken the signal from the page: it came there more than late_after_min
        after the entry, or the trade was over by then. It is listed, but not counted. Bars are 5 minutes long,
        so when it is not clear which came first, a loss is counted and a win is not."""
        posted, entry = parse_iso(s.get("posted_at")), (s.get("plan") or {}).get("entry_time")
        if not posted and parse_iso(s.get("added_at")):
            # Signals up to Dec 24 2026 only have the start of their run; the scan took about 4 minutes.
            posted = parse_iso(s["added_at"]) + dt.timedelta(minutes=4)
        if not posted or not entry:
            return False
        ny = posted.astimezone(NY)
        minute = ny.hour * 60 + ny.minute
        if ny.date().isoformat() != date or minute - hm(entry) > self.settings["late_after_min"]:
            return True
        res = s.get("result") or {}
        if res.get("outcome") == "target":
            return hm(res["exit_time"]) - 5 <= minute
        if res.get("outcome") == "stop":
            return hm(res["exit_time"]) <= minute
        return False

    def stamp_posted(self):
        """Remember when the signals of this run went into the public file: that is when a reader can see them."""
        path = self.signals_path()
        doc = read_json(path)
        new = [s for s in (doc or {}).get("signals", []) if s.get("added_at") == iso(self.now) and not s.get("posted_at")]
        for s in new:
            s["posted_at"] = iso(self.now if self.pinned else dt.datetime.now(UTC))
        if new:
            write_json(path, doc)

    def score_day(self, date, signals, closes):
        tm = load_module("timemachine", TOOL["tm"])
        utc_now = self.now.replace(tzinfo=None)  # the Time Machine works with plain UTC times
        last = min(flat_slot(TOOL_CONFIG["flat_by"]), (closes - OPEN_MIN) // 5 - 1)
        for s in signals:
            try:
                text = tm.fetch_chart(s["symbol"])
                _, bars, _ = tm.parse_bars(tm.chart_result(text, s["symbol"]), utc_now)
                day = tm.split_sessions(bars).get(date, {})
                res = score(s["plan"], day, min(last, flat_slot(s["plan"].get("flat_by") or TOOL_CONFIG["flat_by"])))
                if res is None:
                    self.err("results", "%s %s: no bars after the entry yet" % (date, s["symbol"]))
                elif res["outcome"] == "close" and not res.get("complete"):
                    self.err("results", "%s %s: the last bar of the day is not in yet" % (date, s["symbol"]))
                else:
                    s["result"] = res
            except Exception as e:
                self.err("results", "%s %s: %s" % (date, s["symbol"], e))
            time.sleep(0.5)

    def publish_day(self, date, doc, known):
        orb = read_json(self.trader / "orb.json", {}) or {}
        hits = (known.get(date) or {}).get("orb_hits")
        if (orb.get("as_of") or "")[:10] == date:
            hits = len(orb.get("hits") or [])
        day = {"date": date, "signals": [self.public_signal(s) for s in doc["signals"]], "orb_hits": hits,
               "summary": totals(doc["signals"])}
        write_json(self.public / "results" / ("%s.json" % date), day, compact=True)
        rows = []
        for s in doc["signals"]:
            if s.get("status") == "triggered":
                p, r = s.get("plan") or {}, s.get("result") or {}
                rows.append({"symbol": s["symbol"], "entry": p.get("entry"), "stop": p.get("stop"),
                             "target": p.get("target"), "entry_time": p.get("entry_time"),
                             "outcome": r.get("outcome"), "R": r.get("R"), "late": bool(s.get("late"))})
        known[date] = {"date": date, "summary": day["summary"], "orb_hits": hits, "signals": rows}

    def demo_results(self):
        """Demo only: the TSLA opening-range rule on its past sessions, from the Time Machine's history."""
        tm = read_json(self.trader / "work" / "tm-TSLA.json", {}) or {}
        trades = (tm.get("history") or {}).get("trades") or []
        days = []
        for t in trades:
            sig = {"symbol": "TSLA", "status": "triggered",
                   "plan": {"entry": t["entry"], "stop": t["stop"], "target": t["target"], "entry_time": t["time"]},
                   "result": {"outcome": t["outcome"], "R": t["R"]}}
            days.append({"date": t["date"], "summary": totals([sig]), "orb_hits": None,
                         "signals": [{"symbol": "TSLA", "outcome": t["outcome"], "R": t["R"],
                                      "entry": t["entry"], "stop": t["stop"], "target": t["target"],
                                      "entry_time": t["time"]}]})
        write_json(self.public / "history.json", {"days": days, "demo": True}, compact=True)
        return True

    def do_news(self):
        if self.demo:
            folder, now, tickers = DEMO["news"]
        else:
            sig = read_json(self.signals_path(), {"signals": []}) or {"signals": []}
            daily = read_json(self.trader / "daily.json", {}) or {}
            tickers = [s["symbol"] for s in sig["signals"]] + [h["symbol"] for h in (daily.get("hits") or [])[:6]]
            tickers += self.settings["news_core"]
            seen, uniq = set(), []
            for t in tickers:
                if t not in seen:
                    seen.add(t)
                    uniq.append(t)
            tickers = uniq[:self.settings["news_max_tickers"]]
        hours = 2000 if self.demo else max(self.settings["news_hours"], self.settings["news_filing_hours"])
        args = ["--tickers"] + tickers + ["--all", "--hours", hours, "--dry-run",
                                          "--no-moves", "--json", "--state", "trader/state/news.json",
                                          "--portfolio", "trader/none.json", "--watchlist", "trader/none.json",
                                          "--plan", "trader/none.json"]
        if self.demo:
            args += ["--offline", self.fx(folder), "--now", now]
        doc = self.tool("news", args, timeout=600)
        if doc is not None:
            write_json(self.trader / "news.json", doc)
            self.mark("news_at")
        return True

    def do_earnings(self):
        if not self.demo and self.state.get("earnings_for") == self.today:
            return False
        if not self.demo and not os.environ.get("SEC_USER_AGENT", "").strip():
            self.err("earnings", "SEC_USER_AGENT is not set (a GitHub Actions secret): earnings skipped")
            return False
        if self.demo:
            folder, tickers = DEMO["facts"]
        else:
            sig = read_json(self.signals_path(), {"signals": []}) or {"signals": []}
            tickers = list(self.settings["earnings_tickers"])
            tickers += [s["symbol"] for s in sig["signals"] if s["symbol"] not in tickers]
            tickers = tickers[:self.settings["earnings_max"]]
        old = {c["ticker"]: c for c in (read_json(self.trader / "earnings.json", {}) or {}).get("companies", [])}
        got = {}
        for t in tickers:
            if self.left() < 90:
                break
            args = [t, "--json", "--quarters", "5"]
            if self.demo:
                args += ["--offline", self.fx(folder)]
            res = self.tool("facts", args, timeout=180)
            item = res[0] if isinstance(res, list) and res else None
            if item and item.get("result"):
                got[t] = {"ticker": t, "result": item["result"], "filings": item.get("filings") or {},
                          "checked": self.today}
            elif t in old:
                got[t] = old[t]
            if not self.demo:
                time.sleep(0.3)
        if got:
            write_json(self.trader / "earnings.json", {"companies": [got[t] for t in tickers if t in got]})
        self.state["earnings_for"] = self.today
        return True

    def do_congress(self):
        if not self.demo and not self.due("congress_at", self.settings["congress_every_hours"] * 60):
            return False
        store = read_json(self.trader / "congress.json", {"filings": []}) or {"filings": []}
        known = {f["doc_id"] for f in store["filings"]}
        queue = self.state.get("congress_queue") or []
        years = [self.ny.year] + ([self.ny.year - 1] if self.ny.month == 1 and self.ny.day <= 20 else [])
        if self.demo:
            years = [2026]
        for y in years:
            args = ["new", "--json", "--year", y, "--state", "trader/state/pelosi.json",
                    "--portfolio", "trader/none.json"]
            if self.demo:
                f, today, _ = DEMO["ptr"]
                args += ["--offline", self.fx(f), "--today", today, "--dry-run"]
            doc = self.tool("ptr", args, timeout=300)
            for f in (doc or {}).get("new") or []:
                if f.get("doc_id") and f["doc_id"] not in known and all(q["doc_id"] != f["doc_id"] for q in queue):
                    queue.append({k: f.get(k) for k in ("doc_id", "name", "district", "filed", "year", "url")})
        queue.sort(key=lambda q: (q.get("filed") or "", q["doc_id"]), reverse=True)
        cutoff = (self.ny.date() - dt.timedelta(days=60)).isoformat()
        queue = [q for q in queue if (q.get("filed") or "") >= cutoff or self.demo]
        if self.demo:
            _, _, texts = DEMO["ptr"]
            meta = {q["doc_id"]: q for q in queue}
            for rel in texts:
                rep = self.tool("ptr", ["parse", self.fx(rel), "--json"], timeout=60)
                if rep and rep.get("doc_id"):
                    q = meta.get(rep["doc_id"], {})
                    rep["url"] = q.get("url") or ("https://disclosures-clerk.house.gov/public_disc/ptr-pdfs/"
                                                  "2026/%s.pdf" % rep["doc_id"])
                    store["filings"].append(rep)
            others = [q for q in queue if all(f["doc_id"] != q["doc_id"] for f in store["filings"])]
            others.sort(key=lambda q: "pelosi" not in (q.get("name") or "").lower())  # stable: Pelosi first
            for q in others[:6]:  # a few more from the index, without rows
                store["filings"].append(dict(q, rows=[], note="not read in the demo"))
            queue = []
        else:
            n = 0
            with tempfile.TemporaryDirectory() as pdfs:
                while queue and n < self.settings["congress_fetch_per_run"] and self.left() > 90:
                    q = queue.pop(0)
                    n += 1
                    rep = self.tool("ptr", ["fetch", q["doc_id"], "--year", q.get("year") or self.ny.year,
                                            "--filed", q.get("filed") or "", "--json", "--pdf-dir", pdfs,
                                            "--portfolio", "trader/none.json"], timeout=120)
                    entry = dict(q)
                    if rep:
                        entry.update({k: rep.get(k) for k in ("name", "status", "district", "filed")
                                      if rep.get(k)})
                        entry["rows"] = rep.get("rows") or []
                        if not entry["rows"]:
                            entry["note"] = "no rows could be read (a scanned or handwritten report?)"
                    else:
                        entry["rows"], entry["note"] = [], "could not be read this time"
                    store["filings"] = [f for f in store["filings"] if f["doc_id"] != q["doc_id"]] + [entry]
                    time.sleep(0.5)
        store["filings"].sort(key=lambda f: (f.get("filed") or "", f["doc_id"]), reverse=True)
        store["filings"] = store["filings"][:self.settings["congress_keep"]]
        write_json(self.trader / "congress.json", store)
        self.state["congress_queue"] = queue
        self.mark("congress_at")
        return True

    # -- the public file
    def public_signal(self, s):
        out = {"symbol": s["symbol"], "name": self.names.get(s["symbol"]), "status": s.get("status"),
               "scan": s.get("scan")}
        for k in ("reason", "entry", "plan", "tm", "result", "late"):
            if s.get(k) is not None:
                out[k] = s[k]
        return out

    def build_public(self):
        st = self.settings
        c = self.clock or {}
        market = {"phase": self.phase, "date": c.get("date") or self.today, "weekday": c.get("weekday"),
                  "open": c.get("open"), "reason": c.get("reason"), "opens": c.get("opens"),
                  "closes": c.get("closes"), "early_close": c.get("early_close"), "next_open": c.get("next_open")}
        daily = read_json(self.trader / "daily.json", {}) or {}
        counts = {}
        for h in daily.get("hits") or []:
            for s in h.get("setups") or []:
                counts[s] = counts.get(s, 0) + 1
        scan_daily = {"as_of": daily.get("as_of"), "universe": daily.get("universe"),
                      "scanned": daily.get("scanned"), "hits_total": len(daily.get("hits") or []),
                      "setups": counts,
                      "hits": [{"symbol": h["symbol"], "name": self.names.get(h["symbol"]),
                                "setups": h.get("setups"), "rsi": h.get("rsi")}
                               for h in (daily.get("hits") or [])[:st["public_scan_hits"]]]} if daily else None
        orb = read_json(self.trader / "orb.json", {}) or {}
        scan_orb = None
        if orb:
            day = (orb.get("as_of") or "")[:10]
            scan_orb = {"as_of": orb.get("as_of"), "today": day == self.today, "universe": orb.get("universe"),
                        "scanned": orb.get("scanned"), "or_minutes": orb.get("or_minutes"),
                        "hits_total": len(orb.get("hits") or []), "partial": bool(orb.get("unconfirmed")),
                        "hits": [{"symbol": h["symbol"], "name": self.names.get(h["symbol"]), "at": h.get("at"),
                                  "pct_over": h.get("pct_over"), "or_high": h.get("or_high"),
                                  "or_low": h.get("or_low")}
                                 for h in (orb.get("hits") or [])[:st["public_scan_hits"]]]}
        sig = read_json(self.signals_path(), {"date": self.today, "signals": []}) or {"signals": []}
        signals = {"date": self.today, "items": [self.public_signal(s) for s in sig["signals"]]}
        hist = read_json(self.public / "history.json", {"days": []}) or {"days": []}
        days = hist.get("days") or []
        all_sig = [{"result": {"outcome": x["outcome"], "R": x["R"]}, "late": x.get("late")}
                   for d in days for x in d["signals"] if x.get("R") is not None]
        curve = [{"date": d["date"], "symbol": x["symbol"], "R": x["R"], "outcome": x.get("outcome")}
                 for d in days for x in d["signals"] if x.get("R") is not None and not x.get("late")]
        results = {"demo": bool(hist.get("demo")), "totals": totals(all_sig), "days_tracked": len(days),
                   "recent": list(reversed(days[-st["public_results_days"]:])), "curve": curve[-500:]}
        news = read_json(self.trader / "news.json", {}) or {}
        items = []
        for it in news.get("items") or []:
            t = parse_iso(it.get("time"))
            if not self.demo and it.get("kind") == "headline" and t and \
                    (self.now - t).total_seconds() > st["news_hours"] * 3600:
                continue  # headlines: the last 36 hours; SEC filings: the last 7 days
            items.append({"ticker": it.get("ticker"), "touches": it.get("touches"), "title": it.get("title"),
                          "link": it.get("link"), "time": it.get("time"), "tags": it.get("tags"),
                          "kind": it.get("kind"), "source": it.get("source"), "form": it.get("form")})
        items.sort(key=lambda x: x.get("time") or "", reverse=True)
        # headlines come by the hour and filings by the week: keep room for the newest filings
        filings = [x for x in items if x.get("kind") == "filing"][:st["news_max_filings"]]
        heads = [x for x in items if x.get("kind") != "filing"][:st["news_max_items"] - len(filings)]
        items = sorted(heads + filings, key=lambda x: x.get("time") or "", reverse=True)
        news_out = {"checked": news.get("checked"), "items": items} if news else None
        earn = read_json(self.trader / "earnings.json", {}) or {}
        earnings = []
        for co in earn.get("companies") or []:
            r = co.get("result") or {}
            rows = r.get("rows") or []
            f = co.get("filings") or {}
            earnings.append({"ticker": co["ticker"], "entity": r.get("entity"), "checked": co.get("checked"),
                             "quarters": [{k: q.get(k) for k in ("fiscal", "end", "revenue", "revenue_yoy",
                                                                 "gross_margin", "operating_margin", "net_margin",
                                                                 "net_income", "net_income_yoy", "eps_diluted",
                                                                 "eps_yoy", "form", "filed")} for q in rows[:5]],
                             "ttm": r.get("ttm"),
                             "report": (f.get("report") or {}).get("url"),
                             "report_form": (f.get("report") or {}).get("form"),
                             "earnings_8k": (f.get("earnings_8k") or {}).get("url"),
                             "press_release": (f.get("earnings_8k") or {}).get("exhibit")})
        cong = read_json(self.trader / "congress.json", {}) or {}
        congress = []
        for fl in (cong.get("filings") or [])[:25]:
            congress.append({"doc_id": fl.get("doc_id"), "name": fl.get("name"), "district": fl.get("district"),
                             "filed": fl.get("filed"), "url": fl.get("url"), "note": fl.get("note"),
                             "pelosi": "pelosi" in (fl.get("name") or "").lower(),
                             "rows": [{k: r.get(k) for k in ("ticker", "asset", "asset_type", "type_name", "date",
                                                             "amount", "owner_name", "option",
                                                             "days_to_disclose", "late")}
                                      for r in (fl.get("rows") or [])[:12]]})
        return {
            "schema": SCHEMA, "demo": bool(self.demo),
            "generated_at": iso(self.now), "generated_ny": self.ny.strftime("%Y-%m-%d %H:%M"),
            "market": market, "scan": {"daily": scan_daily, "orb": scan_orb}, "signals": signals,
            "results": results, "news": news_out, "earnings": earnings, "congress": congress,
            "run": {"jobs": [j["job"] for j in self.ran], "errors": self.errors[:12]},
            # SEC EDGAR (earnings, 8-K filings) needs the SEC_USER_AGENT secret; the page says so when it is off.
            "sources": {"sec": bool(self.demo or os.environ.get("SEC_USER_AGENT", "").strip())},
            "credit": {"skills": "day-trader-skill by Jake Schincariol (MIT)",
                       "skills_url": "https://github.com/Jakeschincariol/day-trader-skill",
                       "data": "Prices: Yahoo Finance (free, delayed, unofficial). Filings: SEC EDGAR and the "
                               "House Clerk's public disclosures."},
        }

    def go(self):
        self.job("clock", self.do_clock)
        self.job("universe", self.do_universe)
        self.load_names()
        if self.phase == "open" and not self.demo:  # time-critical first while the market is open
            self.job("orb", self.do_orb)
            self.job("news", self.do_news)
            self.job("daily", self.do_daily)
        else:
            self.job("daily", self.do_daily)
            self.job("orb", self.do_orb)
            self.job("news", self.do_news)
        self.job("results", self.do_results)
        self.job("earnings", self.do_earnings)
        self.job("congress", self.do_congress)
        self.stamp_posted()
        pub = self.build_public()
        write_json(self.public / "latest.json", pub, compact=True)
        write_json(self.public / "status.json", {"generated_at": pub["generated_at"], "phase": self.phase,
                                                 "ran": self.ran, "errors": self.errors})
        self.state["last_run"] = iso(self.now)
        write_json(self.home / "state.json", self.state)
        print("phase=%s ran=%s errors=%d (%.0fs)" % (self.phase, ",".join(j["job"] for j in self.ran),
                                                    len(self.errors), time.time() - self.started))
        return 0


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--home", required=True, help="the data folder (the data branch)")
    ap.add_argument("--demo", help="day-trader-skill's tests/fixtures folder: run offline on its Oct 19 2026 example")
    ap.add_argument("--now", help='pretend it is this New York time, "YYYY-MM-DD HH:MM"')
    ap.add_argument("--only", help="comma-separated jobs (debugging)")
    a = ap.parse_args(argv)
    Path(a.home).mkdir(parents=True, exist_ok=True)
    return Run(a.home, demo=a.demo, now=a.now, only=a.only).go()


if __name__ == "__main__":
    sys.exit(main())
