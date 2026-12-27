#!/usr/bin/env python3
"""Backup copy of the CFTC Commitments of Traders data for charthabit.com/cot-report/.

The page reads the CFTC's own public API in the visitor's browser. This script keeps a second copy, so the page
still has every number when that API is slow or down: the full history of each market, one file per market, and one
small file with the figures of the overview.

    python3 pipeline/cot.py --out public/cot            # only works when the CFTC has a newer report
    python3 pipeline/cot.py --out public/cot --force    # rebuild everything

Source: https://publicreporting.cftc.gov (US government data, public domain). Futures only. Nothing is estimated:
rows go in as the CFTC publishes them, and every row is checked (longs and shorts must both add up to open interest).
"""
import argparse
import csv
import datetime as dt
import io
import json
import os
import sys
import time
import urllib.parse
import urllib.request

API = "https://publicreporting.cftc.gov/resource/%s.csv?%s"
LEGACY, TFF, DIS = "6dca-aqww", "gpe5-46if", "72hh-3qpy"
UA = "charthabit-cot/1.0 (+https://charthabit.com/cot-report/)"

# key, CFTC contract code, group, detailed report, name on the page, size of one contract
MARKETS = [
    ("gold", "088691", "metals", "dis", "Gold", "100 troy ounces"),
    ("silver", "084691", "metals", "dis", "Silver", "5,000 troy ounces"),
    ("copper", "085692", "metals", "dis", "Copper", "25,000 pounds"),
    ("platinum", "076651", "metals", "dis", "Platinum", "50 troy ounces"),
    ("palladium", "075651", "metals", "dis", "Palladium", "100 troy ounces"),
    ("us-dollar-index", "098662", "forex", "tff", "US Dollar Index", "$1,000 times the index"),
    ("euro", "099741", "forex", "tff", "Euro", "125,000 euros"),
    ("british-pound", "096742", "forex", "tff", "British pound", "62,500 pounds"),
    ("japanese-yen", "097741", "forex", "tff", "Japanese yen", "12,500,000 yen"),
    ("swiss-franc", "092741", "forex", "tff", "Swiss franc", "125,000 francs"),
    ("canadian-dollar", "090741", "forex", "tff", "Canadian dollar", "100,000 Canadian dollars"),
    ("australian-dollar", "232741", "forex", "tff", "Australian dollar", "100,000 Australian dollars"),
    ("new-zealand-dollar", "112741", "forex", "tff", "New Zealand dollar", "100,000 New Zealand dollars"),
    ("mexican-peso", "095741", "forex", "tff", "Mexican peso", "500,000 pesos"),
    ("brazilian-real", "102741", "forex", "tff", "Brazilian real", "100,000 reais"),
    ("south-african-rand", "122741", "forex", "tff", "South African rand", "500,000 rand"),
    ("bitcoin", "133741", "crypto", "tff", "Bitcoin", "5 bitcoin"),
    ("ether", "146021", "crypto", "tff", "Ether", "50 ether"),
    ("solana", "177741", "crypto", "tff", "Solana", "500 SOL"),
    ("xrp", "176740", "crypto", "tff", "XRP", "50,000 XRP"),
    ("sp-500", "13874A", "indices", "tff", "S&P 500", "$50 times the index"),
    ("nasdaq-100", "209742", "indices", "tff", "Nasdaq 100", "$20 times the index"),
    ("dow-jones", "124603", "indices", "tff", "Dow Jones", "$5 times the index"),
    ("russell-2000", "239742", "indices", "tff", "Russell 2000", "$50 times the index"),
    ("vix", "1170E1", "indices", "tff", "VIX", "$1,000 times the index"),
    ("nikkei-225", "240743", "indices", "tff", "Nikkei 225", "500 yen times the index"),
    ("msci-emerging-markets", "244042", "indices", "tff", "MSCI Emerging Markets", "$50 times the index"),
    ("crude-oil", "067651", "energy", "dis", "Crude oil (WTI)", "1,000 barrels"),
    ("brent-oil", "06765T", "energy", "dis", "Brent oil", "1,000 barrels"),
    ("natural-gas", "023651", "energy", "dis", "Natural gas", "10,000 MMBtu"),
    ("gasoline", "111659", "energy", "dis", "Gasoline (RBOB)", "42,000 gallons"),
    ("heating-oil", "022651", "energy", "dis", "Heating oil (ULSD)", "42,000 gallons"),
    ("us-2-year-note", "042601", "rates", "tff", "US 2-year note", "$200,000 of face value"),
    ("us-5-year-note", "044601", "rates", "tff", "US 5-year note", "$100,000 of face value"),
    ("us-10-year-note", "043602", "rates", "tff", "US 10-year note", "$100,000 of face value"),
    ("us-30-year-bond", "020601", "rates", "tff", "US 30-year bond", "$100,000 of face value"),
    ("us-ultra-bond", "020604", "rates", "tff", "US ultra bond", "$100,000 of face value"),
    ("sofr-3-month", "134741", "rates", "tff", "3-month SOFR", "$2,500 times the index"),
    ("fed-funds", "045601", "rates", "tff", "30-day fed funds", "$5,000,000"),
    ("corn", "002602", "farm", "dis", "Corn", "5,000 bushels"),
    ("wheat", "001602", "farm", "dis", "Wheat (Chicago)", "5,000 bushels"),
    ("kansas-wheat", "001612", "farm", "dis", "Wheat (Kansas)", "5,000 bushels"),
    ("soybeans", "005602", "farm", "dis", "Soybeans", "5,000 bushels"),
    ("soybean-oil", "007601", "farm", "dis", "Soybean oil", "60,000 pounds"),
    ("soybean-meal", "026603", "farm", "dis", "Soybean meal", "100 tons"),
    ("sugar", "080732", "farm", "dis", "Sugar No. 11", "112,000 pounds"),
    ("coffee", "083731", "farm", "dis", "Coffee", "37,500 pounds"),
    ("cocoa", "073732", "farm", "dis", "Cocoa", "10 metric tons"),
    ("cotton", "033661", "farm", "dis", "Cotton", "50,000 pounds"),
    ("orange-juice", "040701", "farm", "dis", "Orange juice", "15,000 pounds"),
    ("live-cattle", "057642", "farm", "dis", "Live cattle", "40,000 pounds"),
    ("lean-hogs", "054642", "farm", "dis", "Lean hogs", "40,000 pounds"),
    ("feeder-cattle", "061641", "farm", "dis", "Feeder cattle", "50,000 pounds"),
]

# Codes that carried a different contract in earlier years. Those rows are left out, they would not be comparable:
# 099741 was the ECU until 1986, 239742 a $100 contract until 2008, 061641 44,000 pounds until 1992, 095741 1,000,000
# pesos for its first three reports.
START = {"euro": "1999-01-01", "russell-2000": "2017-08-01", "feeder-cattle": "1992-06-15", "mexican-peso": "1995-06-13"}

# columns of the legacy rows in our files, in this order
L_COLS = [("oi", "open_interest_all"), ("nl", "noncomm_positions_long_all"), ("ns", "noncomm_positions_short_all"),
          ("np", "noncomm_postions_spread_all"), ("cl", "comm_positions_long_all"), ("cs", "comm_positions_short_all"),
          ("rl", "nonrept_positions_long_all"), ("rs", "nonrept_positions_short_all")]
# groups of the detailed reports: name, long, short, spreading
D_GROUPS = {
    "tff": [("dealer", "dealer_positions_long_all", "dealer_positions_short_all", "dealer_positions_spread_all"),
            ("asset", "asset_mgr_positions_long", "asset_mgr_positions_short", "asset_mgr_positions_spread"),
            ("lev", "lev_money_positions_long", "lev_money_positions_short", "lev_money_positions_spread"),
            ("other", "other_rept_positions_long", "other_rept_positions_short", "other_rept_positions_spread")],
    "dis": [("prod", "prod_merc_positions_long", "prod_merc_positions_short", None),
            ("swap", "swap_positions_long_all", "swap__positions_short_all", "swap__positions_spread_all"),
            ("mm", "m_money_positions_long_all", "m_money_positions_short_all", "m_money_positions_spread"),
            ("other", "other_rept_positions_long", "other_rept_positions_short", "other_rept_positions_spread")],
}
FEATURED = "gold"  # its last three years go into index.json too, so the page can draw one chart without a second request
DATE, CODE, NAME = "report_date_as_yyyy_mm_dd", "cftc_contract_market_code", "market_and_exchange_names"


def get(dataset, **q):
    """All rows of a query, page by page, as dicts."""
    out, page = [], 50000
    while True:
        params = {"$" + k: v for k, v in q.items()}
        params.update({"$limit": page, "$offset": len(out)})
        url = API % (dataset, urllib.parse.urlencode(params))
        for i in range(5):
            try:
                req = urllib.request.Request(url, headers={"User-Agent": UA})
                with urllib.request.urlopen(req, timeout=120) as r:
                    rows = list(csv.DictReader(io.StringIO(r.read().decode("utf-8"))))
                break
            except Exception as e:
                if i == 4:
                    raise
                print("  retry %d: %s" % (i + 1, e), file=sys.stderr)
                time.sleep(5 * (i + 1))
        out += rows
        if len(rows) < page:
            return out


def num(x):
    return int(round(float(x))) if x not in (None, "") else 0


def years_back(day, n):
    try:
        return day.replace(year=day.year - n)
    except ValueError:  # Feb 29
        return day.replace(year=day.year - n, day=28)


def by_code(rows):
    d = {}
    for r in rows:
        d.setdefault(r[CODE].strip(), {})[r[DATE][:10]] = r
    return d


def build(out):
    codes = "(" + ",".join("'%s'" % m[1] for m in MARKETS) + ")"
    print("legacy ...")
    legacy = by_code(get(LEGACY, select=",".join([DATE, CODE, NAME] + [c for _, c in L_COLS]),
                         where="%s in %s" % (CODE, codes), order="%s,%s" % (CODE, DATE)))
    detail = {}
    for kind, ds in (("tff", TFF), ("dis", DIS)):
        print(kind, "...")
        cols = [c for g in D_GROUPS[kind] for c in g[1:] if c]
        mine = "(" + ",".join("'%s'" % m[1] for m in MARKETS if m[3] == kind) + ")"
        detail.update(by_code(get(ds, select=",".join([DATE, CODE, "open_interest_all", "nonrept_positions_long_all",
                                                       "nonrept_positions_short_all"] + cols),
                                  where="%s in %s" % (CODE, mine), order="%s,%s" % (CODE, DATE))))
    os.makedirs(out, exist_ok=True)
    index, bad, bad_d, gaps, rows_n, newest, chart = [], [], [], [], 0, "", None
    for key, code, group, kind, title, unit in MARKETS:
        L = legacy.get(code) or {}
        if not L:
            print("  no rows for", key, code, file=sys.stderr)
            continue
        days = [d for d in sorted(L) if d >= START.get(key, "")]
        table = [[num(L[d][c]) for _, c in L_COLS] for d in days]
        rows_n += len(days)
        for d, (oi, nl, ns, sp, cl, cs, rl, rs) in zip(days, table):
            if nl + sp + cl + rl != oi or ns + sp + cs + rs != oi:
                bad.append([key, d, oi, nl + sp + cl + rl, ns + sp + cs + rs])
        for a, b in zip(days, days[1:]):
            gap = (dt.date.fromisoformat(b) - dt.date.fromisoformat(a)).days
            if a >= "1993-01-01" and gap > 10:
                gaps.append([key, a, b, gap])
        D = detail.get(code) or {}
        dd = [d for d in sorted(D) if d >= START.get(key, "")]
        groups = {}
        for g, lo, sh, sp in D_GROUPS[kind]:
            groups[g] = {"l": [num(D[d][lo]) for d in dd], "s": [num(D[d][sh]) for d in dd],
                         "p": [num(D[d][sp]) for d in dd] if sp else None}
        for i, d in enumerate(dd):
            oi, rl, rs = (num(D[d][c]) for c in ("open_interest_all", "nonrept_positions_long_all", "nonrept_positions_short_all"))
            sp = sum(g["p"][i] for g in groups.values() if g["p"])
            sums = [side + sp + sum(g[n][i] for g in groups.values()) for n, side in (("l", rl), ("s", rs))]
            if sums != [oi, oi]:
                bad_d.append([key, d, oi] + sums)
        doc = {"v": 2, "k": key, "t": title, "c": code, "g": group,
               "legacy": dict({"d": days}, **{n: [t[i] for t in table] for i, (n, _) in enumerate(L_COLS)}),
               "detail": {"kind": kind, "d": dd, "oi": [num(D[d]["open_interest_all"]) for d in dd], "g": groups}}
        write(os.path.join(out, key + ".json"), doc)
        # the overview: the newest report, the one before it, the one a week earlier, and the lowest and highest net
        # position of the large speculators per window of the COT index
        last = dt.date.fromisoformat(days[-1])
        net = [t[1] - t[2] for t in table]
        span = {}
        for y in (1, 3, 5, 10):
            since = years_back(last, y).isoformat()
            w = [n for d, n in zip(days, net) if d >= since]
            span[str(y)] = [min(w), max(w), len(w)]
        row = lambda i: None if i is None else [days[i]] + table[i]
        index.append({"k": key, "t": title, "c": code, "g": group, "u": unit, "x": L[days[-1]][NAME].strip(), "first": days[0], "n": len(days), "last": row(-1),
                      "prev": row(-2) if len(days) > 1 else None, "week": row(near(days, last - dt.timedelta(days=7), 2)),
                      "span": span, "year": weekly(days, net, last)})
        if key == FEATURED:
            i = next(i for i, d in enumerate(days) if d >= years_back(last, 3).isoformat())
            chart = {"k": key, "d": days[i:], **{n: [t[j] for t in table[i:]] for j, (n, _) in enumerate(L_COLS)}}
        newest = max(newest, days[-1])
    quality = {"rows": rows_n, "markets": len(index), "rows_that_do_not_add_up": bad,
               "detail_rows_that_do_not_add_up": bad_d, "holes_over_10_days": gaps}
    write(os.path.join(out, "index.json"), {"v": 2, "made": now(), "date": newest, "cols": [n for n, _ in L_COLS],
                                            "source": "CFTC, publicreporting.cftc.gov, legacy report, futures only",
                                            "markets": index, "chart": chart})
    write(os.path.join(out, "quality.json"), dict({"made": now(), "date": newest}, **quality), indent=1)
    print("markets %d, rows %d, not adding up %d and %d, holes %d, newest %s" % (
        len(index), rows_n, len(bad), len(bad_d), len(gaps), newest))


def near(days, want, slack):
    """Index of the report closest to a day, or None when there is none within `slack` days."""
    best = None
    for i in range(len(days) - 1, -1, -1):
        off = (dt.date.fromisoformat(days[i]) - want).days
        if abs(off) <= slack and (best is None or abs(off) < best[0]):
            best = (abs(off), i)
        if off < -slack:
            break
    return None if best is None else best[1]


def weekly(days, net, last):
    """Net position once a week over the past year (None where there was no report), for the small line."""
    at = [near(days, last - dt.timedelta(days=7 * k), 3) for k in range(52, -1, -1)]
    return [None if i is None else net[i] for i in at]


def now():
    return dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def write(path, doc, indent=None):
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(doc, f, separators=(",", ":") if indent is None else None, indent=indent)
        f.write("\n")
    os.replace(tmp, path)


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--out", default="public/cot")
    p.add_argument("--force", action="store_true")
    a = p.parse_args()
    try:
        have = json.load(open(os.path.join(a.out, "index.json"), encoding="utf-8")).get("date", "")
    except (OSError, ValueError):
        have = ""
    newest = max(r["d"][:10] for r in get(LEGACY, select="max(%s) as d" % DATE, where="%s='088691'" % CODE))
    print("we have %s, the CFTC has %s" % (have or "nothing", newest))
    if newest <= have and not a.force:
        return 0
    build(a.out)
    return 0


if __name__ == "__main__":
    sys.exit(main())
