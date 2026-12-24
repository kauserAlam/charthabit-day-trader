/* ChartHabit US day-trading desk: the page script. day-trader-skill by Jake Schincariol (MIT). */
/* Adds desk.css next to this script when the page does not already have it. */
(function () {
  var s = document.currentScript;
  if (!s || document.getElementById("chdt-css")) return;
  var l = document.createElement("link");
  l.id = "chdt-css";
  l.rel = "stylesheet";
  l.href = s.src.replace(/desk\.js(\?.*)?$/, "desk.css");
  document.head.appendChild(l);
})();
(function () {
  "use strict";
  var root = document.getElementById("chdt-app");
  if (!root || root.getAttribute("data-ready")) return;
  root.setAttribute("data-ready", "1");
  var SRC = root.getAttribute("data-src") || "";
  var REPO = (root.getAttribute("data-repo") || "https://github.com/kauserAlam/charthabit-day-trader").replace(/\/$/, "");
  var PREVIEW = !!root.getAttribute("data-preview");
  var REFRESH = 5 * 60 * 1000;
  /* Intros written in the WordPress page (<section data-intro="signals">...): crawlable text that each tab shows at its top. */
  var INTRO = {}, INTRO_ORDER = [], curTab = null;
  [].forEach.call(root.querySelectorAll("[data-intro]"), function (el) {
    var k = el.getAttribute("data-intro");
    if (k && !INTRO[k]) { INTRO[k] = el.innerHTML; INTRO_ORDER.push(k); }
  });
  var TABS = [["signals", "Signals"], ["breakouts", "Breakouts"], ["setups", "Pre-market"], ["results", "Results"],
    ["news", "News"], ["earnings", "Earnings"], ["congress", "Congress"], ["tools", "Free tools"]];
  var data = null, shownAt = null, lastLoad = 0, tab = null, openTV = {}, openMore = {}, tip = null, curvePts = [];

  /* ---------- icons ---------- */
  var IC = {
    signals: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>',
    breakouts: '<polyline points="3 17 9 11 13 15 21 7"/><polyline points="15 7 21 7 21 13"/>',
    setups: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
    results: '<path d="M4 20h16"/><path d="M7 16v-5"/><path d="M12 16V6"/><path d="M17 16v-8"/>',
    news: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9h10M7 13h10M7 17h6"/>',
    earnings: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/><path d="M9 13h6M9 17h6"/>',
    congress: '<path d="M3 21h18"/><path d="M5 21V10M9.5 21V10M14.5 21V10M19 21V10"/><path d="M2 10l10-6 10 6z"/>',
    tools: '<path d="M12 4v11"/><polyline points="7 10 12 15 17 10"/><path d="M4 19h16"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/>',
    chart: '<path d="M3 3v18h18"/><polyline points="7 14 11 10 14 13 20 7"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    file: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>',
    breakout_20d: '<path d="M7 17L17 7"/><path d="M8 7h9v9"/>',
    bull_flag: '<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>',
    reclaim_ma20: '<path d="M3 13h18" stroke-dasharray="2 3"/><path d="M3 18l6-6 4 3 8-9"/>',
    oversold: '<path d="M7 7l10 10"/><path d="M17 8v9H8"/>',
    oversold_bounce: '<path d="M3 5l6 11 4-5 3 3 5-8"/>',
    budget: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18"/><path d="M16 15h2"/>',
    risk: '<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
    broker: '<path d="M4 12h16"/><path d="M14 6l6 6-6 6"/>',
    alerts: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>'
  };
  function icon(k) {
    return '<svg class="chdt-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (IC[k] || "") + "</svg>";
  }

  /* ---------- formatting ---------- */
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function url(u) { return /^https?:\/\//i.test(u || "") ? esc(u) : "#"; }
  function isNum(x) { return typeof x === "number" && isFinite(x); }
  function num(x, d) { return isNum(x) ? Number(x).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }) : "–"; }
  function money(x) { return isNum(x) ? (x < 0 ? "−$" : "$") + num(Math.abs(x), 2) : "–"; }
  function share(x, d) { return isNum(x) ? num(x * 100, d == null ? 1 : d) + "%" : "–"; }
  function signed(x, d, unit) { return isNum(x) ? (x > 0 ? "+" : x < 0 ? "−" : "") + num(Math.abs(x), d) + (unit || "") : "–"; }
  function big(n) {
    if (!isNum(n)) return "–";
    var a = Math.abs(n), s = n < 0 ? "−$" : "$";
    return a >= 1e9 ? s + num(a / 1e9, 1) + "B" : a >= 1e6 ? s + num(a / 1e6, 1) + "M" : s + num(a, 0);
  }
  function plural(n, w) { return num(n, 0) + " " + w + (n === 1 ? "" : "s"); }
  function hm(s) {
    var m = /^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i.exec(String(s || "").trim());
    if (!m) return null;
    var h = +m[1], mi = +m[2], ap = (m[3] || "").toUpperCase();
    if (ap === "PM" && h !== 12) h += 12;
    if (ap === "AM" && h === 12) h = 0;
    return h * 60 + mi;
  }
  function t12(min) {
    if (!isNum(min)) return "";
    var h = Math.floor(min / 60) % 24, m = min % 60;
    return ((h + 11) % 12 + 1) + ":" + (m < 10 ? "0" : "") + m + " " + (h < 12 ? "AM" : "PM");
  }
  function dayLabel(d, opts) {
    var t = new Date(String(d).slice(0, 10) + "T12:00:00Z");
    if (isNaN(t)) return esc(d);
    var o = { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" };
    for (var k in (opts || {})) o[k] = opts[k];
    return t.toLocaleDateString("en-US", o);
  }
  function shortDay(d) { return dayLabel(d, { weekday: undefined }); }
  var nyFmt = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" });
  var nyHM = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "numeric", hourCycle: "h23" });
  var nyDay = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" });
  function nyMinutes(dt) {
    var h = 0, m = 0;
    nyHM.formatToParts(dt).forEach(function (p) { if (p.type === "hour") h = +p.value % 24; if (p.type === "minute") m = +p.value; });
    return h * 60 + m;
  }
  function localClock(dt) { return dt.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); }
  function nyToDate(d, wall) {
    var off = (Date.parse(d.generated_ny.replace(" ", "T") + ":00Z") - Date.parse(d.generated_at)) / 60000;
    var t = Date.parse(String(wall).replace(" ", "T") + ":00Z");
    return isNaN(t) || isNaN(off) ? null : new Date(t - off * 60000);
  }
  function ago(iso) {
    var s = (Date.now() - Date.parse(iso)) / 1000;
    if (!isFinite(s)) return "";
    if (s < 90) return "just now";
    if (s < 3600) return Math.round(s / 60) + " min ago";
    if (s < 86400 * 2) return Math.round(s / 3600) + " h ago";
    return Math.round(s / 86400) + " days ago";
  }
  function initials(sym) { return esc(String(sym || "").replace(/[^A-Za-z]/g, "").slice(0, 4)); }
  function logo(sym, small) { return '<span class="chdt-logo' + (small ? " chdt-logo--s" : "") + '" aria-hidden="true">' + initials(sym) + "</span>"; }
  function nameCell(sym, name, small) {
    return '<span class="chdt-name">' + logo(sym, small) + '<span class="chdt-nm"><b>' + esc(sym) + "</b>" + (name ? "<span>" + esc(name) + "</span>" : "") + "</span></span>";
  }
  var SETUP = {
    breakout_20d: ["20-day closing high", "The last close is above every close of the 20 sessions before it."],
    bull_flag: ["Bull flag", "Up more than 10% over 10 sessions, then 5 quiet closes inside a 5% range."],
    reclaim_ma20: ["Back above the 20-day average", "Closed under its 20-day average, then closed back above it."],
    oversold: ["Oversold", "RSI 14 is under 30: the stock has fallen hard and fast."],
    oversold_bounce: ["Oversold bounce", "RSI 14 was under 30 yesterday and today it closed up."]
  };
  var OUT = { target: ["Hit target", "up"], stop: ["Hit stop", "down"], close: ["Closed between", "flat"] };
  function outcomePill(o, R) {
    var k = OUT[o] || [o || "", "flat"], cls = o === "close" ? (R > 0 ? "up" : R < 0 ? "down" : "") : k[1];
    return '<span class="chdt-pill' + (cls && cls !== "flat" ? " chdt-pill--" + cls : "") + '"><i></i>' + esc(k[0]) + "</span>";
  }
  function triggered(d) { return (d.signals && d.signals.items || []).filter(function (s) { return s.status === "triggered" && s.plan; }); }
  function nowFor(d) { return d.demo ? new Date(d.generated_at) : new Date(); }

  /* The file is a few minutes old while the market is open. If an update ever comes late, the page still shows
     the right part of the trading day, and never shows yesterday's signals as today's. */
  function phaseAt(min, open, close) {
    return min < open ? "premarket" : min < open + 15 ? "opening_range" : min < close ? "open" : "after_close";
  }
  function freshen(d) {
    var m = d.market;
    if (d.demo || !m || !d.generated_at) return d;
    var now = new Date(), today = nyDay.format(now), min = nyMinutes(now), next = String(m.next_open || "");
    if (m.date === today && m.opens && m.closes && m.phase !== "closed") {
      m.phase = phaseAt(min, hm(m.opens), hm(m.closes));
      if (m.phase !== "premarket" && next.slice(0, 10) === today) m.next_open = "";
    } else if (m.date !== today && next.slice(0, 10) === today) {
      m.date = today; m.opens = next.slice(11) || "09:30"; m.closes = "16:00"; m.next_open = "";
      m.phase = phaseAt(min, hm(m.opens), 960);
      d.signals = { date: today, items: [] };
      if (d.scan && d.scan.orb) d.scan.orb.today = false;
    }
    return d;
  }

  /* ---------- the desk (top) ---------- */
  function sessionMarks(m) {
    var open = hm(m.opens || "09:30") || 570, close = hm(m.closes || "16:00") || 960;
    return { open: open, close: close, orEnd: open + 15, lastEntry: Math.min(hm("15:30"), close - 30), outBy: Math.min(hm("15:55"), close - 5) };
  }
  /* The scan of the whole market: every 15 minutes in the morning, once an hour later, none after the last entry. */
  function scanLine(m, min) {
    var last = sessionMarks(m).lastEntry;
    return min <= 690 ? "The scan runs every 15 minutes." : min <= last ? "The scan now runs once an hour, until " + t12(last) + "."
      : "No new signals after " + t12(last) + ". The results come after the close.";
  }
  function desk(d) {
    var m = d.market || {}, ph = m.phase, sig = triggered(d), orb = d.scan && d.scan.orb, orbToday = orb && orb.today;
    var daily = d.scan && d.scan.daily, res = d.results || {}, t = res.totals || {}, last = (res.recent || [])[0];
    var live = { open: ["open", "Market open"], opening_range: ["range", "Opening range forming"], premarket: ["pre", "Pre-market"],
      after_close: ["closed", "Closed for today"], closed: ["closed", "Market closed"] }[ph] || ["closed", "Market closed"];
    var title;
    if (ph === "open") title = sig.length ? plural(sig.length, "signal") + " and " + plural(orbToday ? orb.hits_total : 0, "breakout") + " so far today"
      : orbToday && orb.hits_total ? plural(orb.hits_total, "breakout") + " so far, no featured signal yet" : "Watching for the first breakouts";
    else if (ph === "opening_range") title = "The opening range is forming";
    else if (ph === "premarket") title = daily ? plural(daily.hits_total, "pre-market setup") + " ready for today" : "Getting ready for the open";
    else if (ph === "after_close") title = last && last.date === m.date && last.summary && last.summary.signals ?
      (sig.length > last.summary.signals ? last.summary.signals + " of today's " + plural(sig.length, "signal") : "Today's " + plural(last.summary.signals, "signal")) +
      " scored: " + signed(last.summary.sum_R, 2, "R") + " in total" : "Market closed for today";
    else title = daily ? plural(daily.hits_total, "setup") + " ready for " + (m.next_open ? dayLabel(m.next_open, { weekday: "long", month: undefined, day: undefined }) : "the next session") : "Market closed";
    function at(wall) { var x = nyToDate(d, wall); return x ? " (" + esc(localClock(x)) + " your time)" : ""; }
    var sub = ph === "open" ? "US stocks trade until " + t12(hm(m.closes || "16:00")) + " New York" + at(m.date + " " + (m.closes || "16:00")) + ". " + scanLine(m, nyMinutes(nowFor(d)))
      : ph === "opening_range" ? "Breakouts count from 9:45 AM New York" + at(m.date + " 09:45") + "."
      : ph === "premarket" ? "The US market opens at 9:30 AM New York" + at(m.date + " 09:30") + ". Breakouts start after 9:45 AM."
      : "Next session: " + (m.next_open ? dayLabel(m.next_open) + " at 9:30 AM New York" + at(m.next_open) : "the next trading day") + ".";
    var now = nowFor(d);
    var clock = '<div class="chdt-clock" aria-live="off"><div><b data-clock="ny">' + esc(nyFmt.format(now)) + '</b><span>New York</span></div><div><b data-clock="local">' +
      esc(localClock(now)) + "</b><span>Your time</span></div></div>";
    var kpi = function (label, val, note, cls) { return '<div class="chdt-kpi"><span>' + label + "</span><b" + (cls ? ' class="' + cls + '"' : "") + ">" + val + "</b><em>" + note + "</em></div>"; };
    var today = ph === "open" || ph === "opening_range" || ph === "after_close";
    var kpis = '<div class="chdt-kpis">' +
      kpi("Signals today", today ? num(sig.length, 0) : "–", today ? "up to 6 a day" : "from 9:45 AM New York") +
      kpi("Breakouts today", orbToday ? num(orb.hits_total, 0) : "–", orbToday ? "of " + num(orb.scanned, 0) + " charts" : "scan starts 9:45 AM") +
      kpi("Ended in profit", t.signals ? share(t.green / t.signals, 0) : "–", t.signals ? plural(t.signals, "signal") + " scored" : "after the first close") +
      kpi("Average result", t.signals ? signed(t.avg_R, 2, "R") : "–", "per signal, 1R = the risk", t.signals ? (t.avg_R > 0 ? "up" : t.avg_R < 0 ? "down" : "") : "") + "</div>";
    var s = sessionMarks(m), span = s.close - s.open, pc = function (x) { return ((x - s.open) / span * 100).toFixed(2); };
    var w = function (a, b) { return Math.max(0, b - a); };
    var nowMin = nyMinutes(now), showNow = (ph === "open" || ph === "opening_range") && nowMin >= s.open && nowMin <= s.close;
    var sess = '<div class="chdt-sess" aria-label="The trading day in New York time">' +
      '<div class="chdt-sess-bar"><span class="s1" style="flex:' + w(s.open, s.orEnd) + '"></span><span class="s2" style="flex:' + w(s.orEnd, s.lastEntry) +
      '"></span><span class="s3" style="flex:' + w(s.lastEntry, s.outBy) + '"></span><span class="s4" style="flex:' + w(s.outBy, s.close) + '"></span></div>' +
      (showNow ? '<div class="chdt-sess-now" data-sess-now style="left:' + pc(nowMin) + '%"><b>Now ' + esc(t12(nowMin)) + "</b></div>" : "") +
      '<div class="chdt-sess-ticks"><span class="l" style="left:0">' + t12(s.open) + "</span>" +
      (12 * 60 > s.orEnd + 60 && 12 * 60 < s.lastEntry - 60 ? '<span class="mid" style="left:' + pc(720) + '%">12:00 PM</span>' : "") +
      '<span class="mid" style="left:' + pc(s.lastEntry) + '%">' + t12(s.lastEntry) + '</span><span class="r" style="left:100%">' + t12(s.close) + "</span></div>" +
      '<div class="chdt-sess-key"><span><i style="background:#F2B33D"></i>Opening range</span><span><i style="background:#3D7BFF"></i>Breakouts count</span>' +
      '<span><i style="background:#5B616B"></i>No new entries</span><span><i style="background:#E5484D"></i>Out by ' + t12(s.outBy) + "</span></div></div>";
    var upd = Date.now() - Date.parse(d.generated_at) > 36e5 * 36 ? "Updated " + dayLabel(d.generated_ny) + " at " + esc(t12(hm(d.generated_ny.slice(11)))) + " New York"
      : "Updated " + esc(t12(hm(d.generated_ny.slice(11)))) + " New York, " + esc(ago(d.generated_at));
    return '<section class="chdt-desk"><div class="chdt-desk-top"><div><span class="chdt-live chdt-live--' + live[0] + '"><i aria-hidden="true"></i>' + live[1] + "</span>" +
      '<h2 class="chdt-h1">' + esc(title) + '</h2><p class="chdt-sub">' + sub + ' <span data-upd>' + upd + "</span>.</p></div>" + clock + "</div>" + kpis + sess + "</section>";
  }

  function demoNote(d) {
    return d.demo ? '<p class="chdt-demo">' + icon("info") + "<span><b>Demo data.</b> These numbers come from the October 19, 2026 example that ships with the tools. Live data replaces them after the first scheduled update.</span></p>" : "";
  }

  function tabsBar(d) {
    var count = {
      signals: triggered(d).length || null,
      breakouts: d.scan && d.scan.orb && d.scan.orb.today ? d.scan.orb.hits_total : null,
      setups: d.scan && d.scan.daily ? d.scan.daily.hits_total : null,
      news: d.news && d.news.items ? d.news.items.length : null
    };
    return '<div class="chdt-tabs" role="tablist" aria-label="Dashboard sections">' + TABS.map(function (t) {
      var on = t[0] === tab;
      return '<button type="button" class="chdt-tab" role="tab" id="chdt-t-' + t[0] + '" aria-controls="chdt-p-' + t[0] + '" aria-selected="' + on +
        '" tabindex="' + (on ? 0 : -1) + '" data-tab="' + t[0] + '">' + icon(t[0]) + t[1] + (count[t[0]] ? "<em>" + count[t[0]] + "</em>" : "") + "</button>";
    }).join("") + "</div>";
  }

  function head(title, text, asof) {
    var own = curTab && INTRO[curTab];
    return '<div class="chdt-ph' + (own ? " chdt-ph--intro" : "") + '"><div>' + (own ? own : "<h3>" + title + "</h3>" + (text ? "<p>" + text + "</p>" : "")) + "</div>" +
      (asof ? '<span class="chdt-asof">' + icon("clock") + esc(asof) + "</span>" : "") + "</div>";
  }
  function empty(text) { return '<p class="chdt-empty">' + icon("info") + "<span>" + text + "</span></p>"; }
  function moreBtn(key, total, shown) {
    if (total <= shown) return "";
    return '<div class="chdt-more"><button type="button" class="chdt-btn" data-more="' + key + '" data-shown="' + shown + '" aria-expanded="' + (openMore[key] ? "true" : "false") + '">' +
      (openMore[key] ? "Show fewer" : "Show all " + total) + "</button></div>";
  }
  function rowAttr(key, i, shown) { return ' data-more-row="' + key + '"' + (i >= shown && !openMore[key] ? ' data-hidden="1"' : ""); }

  /* ---------- panels ---------- */
  function pSignals(d) {
    var items = triggered(d), ph = (d.market || {}).phase, body;
    if (items.length) body = '<div class="chdt-cards' + (items.length === 1 ? " chdt-cards--1" : "") + '">' + items.map(sigCard).join("") + "</div>";
    else if (ph === "premarket" || ph === "opening_range") body = empty("No signals yet. The breakout scan starts at 9:45 AM New York and runs every 15 minutes.");
    else if (ph === "open") body = empty("No breakout from the watched names has triggered yet today. The scan runs every 15 minutes until 11:30 AM, then every hour until " + t12(sessionMarks(d.market).lastEntry) + " New York.");
    else body = empty("The market is closed. New signals appear after 9:45 AM New York on the next trading day. Past signals and how they ended are under Results.");
    var unconfirmed = (d.signals && d.signals.items || []).filter(function (s) { return s.status === "waiting" || s.status === "expired"; });
    return head("Today's signals", "Opening-range breakouts in widely traded stocks. Each one gets its stop and target before the entry, then 10,000 replays of how the rest of the day could go. Long trades only.") +
      body + (unconfirmed.length ? '<p class="chdt-others">Also broke out, but the entry timer did not confirm it: ' + unconfirmed.map(function (s) { return esc(s.symbol); }).join(", ") + ".</p>" : "");
  }

  function sigCard(s, i) {
    var p = s.plan || {}, e = s.entry || {}, tm = s.tm, r = s.result;
    var risk = isNum(p.entry) && isNum(p.stop) ? p.entry - p.stop : null;
    var badge = r && r.outcome ? outcomePill(r.outcome, r.R).replace("</span>", " " + esc(signed(r.R, 2, "R")) + "</span>")
      : '<span class="chdt-pill chdt-pill--live"><i></i>Triggered ' + esc(e.time || p.entry_time || "") + "</span>";
    var h = '<article class="chdt-box chdt-sig"><div class="chdt-sig-head">' + nameCell(s.symbol, s.name) + badge + "</div>" +
      '<dl class="chdt-lv"><div class="e"><dt>Entry</dt><dd>' + money(p.entry) + "<small>" + esc(p.entry_time || "") + "</small></dd></div>" +
      '<div class="s"><dt>Stop</dt><dd>' + money(p.stop) + "<small>" + (risk != null ? money(-risk) + " a share" : "") + "</small></dd></div>" +
      '<div class="t"><dt>Target</dt><dd>' + money(p.target) + "<small>" + (isNum(p.target_r) ? num(p.target_r, p.target_r % 1 ? 1 : 0) + "× the risk" : "") + "</small></dd></div>" +
      '<div class="o"><dt>Out by</dt><dd>' + esc(t12(hm(p.flat_by || "15:55"))) + "<small>New York</small></dd></div></dl>";
    if (tm && tm.bands && tm.bands.length > 2) {
      h += '<figure><div class="chdt-fan" data-sig="' + i + '"></div><figcaption class="chdt-cap">' + num(tm.replays, 0) +
        " replays of the rest of the day, built from " + esc(s.symbol) + "'s own last " + esc(tm.pool_sessions || "") + " sessions. Dark band: the middle half of replays. Light band: 90%.</figcaption></figure>";
      h += '<div class="chdt-odds"><div class="u"><b>' + share(tm.p_target) + "</b><span>target first</span></div>" +
        '<div class="d"><b>' + share(tm.p_stop) + "</b><span>stop first</span></div>" +
        '<div><b>' + share(tm.p_neither) + "</b><span>neither by " + t12(hm(tm.until || "16:00")) + "</span></div></div>" +
        '<div class="chdt-obar" aria-hidden="true"><span class="chdt-bg-up" style="flex:' + (tm.p_target || 0) + '"></span><span class="chdt-bg-down" style="flex:' + (tm.p_stop || 0) +
        '"></span><span class="chdt-bg-flat" style="flex:' + (tm.p_neither || 0) + '"></span></div>';
      if (tm.verdict) h += '<p class="chdt-verdict">' + icon("info") + "<span>" + esc(tm.verdict) + "</span></p>";
      var hs = tm.history || {}, tr = tm.history_trades || [];
      if (isNum(hs.triggered) && hs.triggered > 0) {
        h += '<div class="chdt-track"><p>The same rule on ' + esc(s.symbol) + "'s last " + esc(hs.sessions) + " sessions fired " + hs.triggered + " times: " + hs.target + " reached the target, " +
          hs.stop + " hit the stop, " + hs.close + " closed in between. Average " + signed(hs.avg_R, 2, "R") + ".</p>" +
          (tr.length ? '<div class="chdt-dots" title="The last ' + tr.length + ' times, oldest first">' + tr.map(function (x) {
            var c = x.outcome === "target" ? "var(--chdt-up)" : x.outcome === "stop" ? "var(--chdt-down)" : "var(--chdt-flat)";
            return '<i style="background:' + c + '" title="' + esc(shortDay(x.date) + ": " + (OUT[x.outcome] || [x.outcome])[0] + ", " + signed(x.R, 2, "R")) + '"></i>';
          }).join("") + "</div>" : "") + "</div>";
      }
    }
    if (r && r.outcome) h += '<p class="chdt-others"><b>Result:</b> ' + (r.outcome === "close" ? "still open at " + esc(r.exit_time) + ", out at " + money(r.exit_price) :
      (r.outcome === "target" ? "reached the target at " : "hit the stop at ") + esc(r.exit_time)) + " (" + signed(r.R, 2, "R") + ")." +
      (s.late ? " It came onto this page too late to enter at this price, so it is not counted in the results." : "") + "</p>";
    h += '<div class="chdt-sig-foot"><span class="chdt-quiet">' + (e.volume_x ? "Breakout bar volume " + num(e.volume_x, 1) + "× the opening bars" : "") + "</span>" +
      '<button type="button" class="chdt-btn" data-tv="' + esc(s.symbol) + '" aria-expanded="false">' + icon("chart") + "Show live chart</button></div>" +
      '<div class="chdt-tv" data-tv-box="' + esc(s.symbol) + '"></div></article>';
    return h;
  }

  function pBreakouts(d) {
    var o = d.scan && d.scan.orb;
    var intro = "Stocks whose 5-minute close rose above the high of their first 15 minutes of trading. A scan is a list of charts that match a rule, not a list of stocks to buy.";
    if (!o || !o.today) return head("Opening-range breakouts", intro, o && o.as_of ? "Last scan " + o.as_of : null) + empty("No breakout scan yet today. It runs from 9:45 AM New York, every 15 minutes until 11:30 AM.");
    var at = (o.as_of || "").replace(/^\d{4}-\d{2}-\d{2}\s*/, "").replace(/ ET$/, "");
    var maxP = Math.max.apply(null, o.hits.map(function (x) { return x.pct_over || 0; }).concat([0.01]));
    var shown = 12;
    return head("Opening-range breakouts", intro, "Scan at " + t12(hm(at)) + " New York") +
      '<div class="chdt-ratio"><b>' + num(o.hits_total, 0) + " of " + num(o.scanned, 0) + '</b><div aria-hidden="true"><i style="width:' + Math.min(100, o.hits_total / Math.max(1, o.scanned) * 100).toFixed(1) +
      '%"></i></div><span class="chdt-quiet">charts broke out so far</span></div>' +
      '<div class="chdt-tw"><table><thead><tr><th>Stock</th><th>Broke out</th><th class="r">Above the range</th><th class="r">Opening range</th></tr></thead><tbody>' +
      o.hits.map(function (x, i) {
        return "<tr" + rowAttr("orb", i, shown) + "><td>" + nameCell(x.symbol, x.name, true) + '</td><td><span class="chdt-time">' + esc(x.at) + '</span></td><td class="r"><span class="chdt-mini"><i style="width:' +
          Math.max(4, Math.round((x.pct_over || 0) / maxP * 60)) + 'px"></i>' + signed(x.pct_over, 2, "%") + '</span></td><td class="r">' + money(x.or_low) + " to " + money(x.or_high) + "</td></tr>";
      }).join("") + "</tbody></table></div>" + moreBtn("orb", o.hits.length, shown) +
      (o.hits_total > o.hits.length ? '<p class="chdt-quiet" style="margin-top:8px">The list holds the first ' + o.hits.length + " of " + num(o.hits_total, 0) + " by time.</p>" : "");
  }

  function pSetups(d) {
    var s = d.scan && d.scan.daily;
    if (!s || !s.hits) return head("Pre-market setups", "Daily-chart setups found before the open.") + empty("The pre-market scan runs once a day before the open.");
    var total = isNum(s.hits_total) ? s.hits_total : s.hits.length;
    var intro = "US stocks whose daily chart matches one of five setups. " + (total > s.hits.length ? "The " + s.hits.length + " most traded of " + num(total, 0) + " matches are listed." : "Most traded first.") + " Use them as a watchlist for the open.";
    var h = head("Pre-market setups", intro, "From the closes of " + dayLabel(s.as_of)) + '<div class="chdt-setups">';
    Object.keys(SETUP).forEach(function (k) {
      var list = s.hits.filter(function (x) { return (x.setups || []).indexOf(k) >= 0; });
      if (!list.length) return;
      var all = s.setups && isNum(s.setups[k]) ? s.setups[k] : list.length;
      h += '<div class="chdt-box chdt-setup"><div class="chdt-setup-h"><span>' + icon(k) + "</span><h4>" + SETUP[k][0] + "</h4><em>" + (all > list.length ? list.length + " of " + num(all, 0) : plural(list.length, "stock")) + "</em></div><p>" + SETUP[k][1] +
        '</p><div class="chdt-chips">' + list.map(function (x) {
          var cls = isNum(x.rsi) ? (x.rsi >= 70 ? "hot" : x.rsi <= 30 ? "cold" : "") : "";
          return '<span class="chdt-chip" title="' + esc(x.name || "") + '">' + esc(x.symbol) + (isNum(x.rsi) ? '<small class="' + cls + '">RSI ' + num(x.rsi, 0) + "</small>" : "") + "</span>";
        }).join("") + "</div></div>";
    });
    return h + "</div>";
  }

  function pResults(d) {
    var r = d.results || {}, t = r.totals || {};
    var intro = (r.demo ? "Demo: the same opening-range rule on TSLA's past sessions. " : "") +
      "Every featured signal is scored after the close on the day's real 5-minute bars: the target, the stop, or the price at 3:55 PM, whichever comes first. A bar that touches both counts as the stop.";
    var rows = [];
    (r.recent || []).forEach(function (day) { (day.signals || []).forEach(function (x) { if (isNum(x.R)) rows.push({ date: day.date, s: x }); }); });
    if (!rows.length) return head("Results", intro) + empty("No signal has been scored yet. The first results appear after the close of the first day with a signal.");
    var late = rows.some(function (x) { return x.s.late; });
    curvePts = (r.curve || []).filter(function (x) { return isNum(x.R); });
    var tile = function (v, l, c) { return '<div class="chdt-box chdt-tile"><b' + (c ? ' class="' + c + '"' : "") + ">" + v + "</b><span>" + l + "</span></div>"; };
    var shown = 8;
    return head("Results", intro, r.demo ? null : plural(r.days_tracked, "day") + " tracked") +
      (!t.signals ? "" : '<div class="chdt-tiles">' + tile(num(t.signals, 0), "signals scored") + tile(share(t.green / t.signals, 0), "ended in profit") +
      tile(num(t.target, 0), "reached the target", "chdt-pos") + tile(num(t.stop, 0), "hit the stop", "chdt-neg") +
      tile(signed(t.avg_R, 2, "R"), "average per signal", t.avg_R > 0 ? "chdt-pos" : t.avg_R < 0 ? "chdt-neg" : "") +
      tile(signed(t.sum_R, 1, "R"), "all signals added up", t.sum_R > 0 ? "chdt-pos" : t.sum_R < 0 ? "chdt-neg" : "") + "</div>") +
      (curvePts.length > 1 ? '<div class="chdt-box chdt-chart"><h4>Running total, in R</h4><div class="chdt-curve" role="img" aria-label="Running total of all scored signals in R"></div><p class="chdt-cap">1R is the risk from entry to stop. A rising line means the signals added up to a gain.</p></div>' : "") +
      '<div class="chdt-tw"><table><thead><tr><th>Day</th><th>Stock</th><th class="r">Entry</th><th class="r">Stop</th><th class="r">Target</th><th>Outcome</th><th class="r">Result</th></tr></thead><tbody>' +
      rows.map(function (x, i) {
        var s = x.s;
        return "<tr" + rowAttr("res", i, shown) + "><td>" + esc(shortDay(x.date)) + "</td><td><b>" + esc(s.symbol) + '</b></td><td class="r">' + money(s.entry) + '</td><td class="r">' + money(s.stop) +
          '</td><td class="r">' + money(s.target) + "</td><td>" + outcomePill(s.outcome, s.R) + (s.late ? ' <span class="chdt-quiet">posted late</span>' : "") + '</td><td class="r ' + (s.R > 0 ? "chdt-pos" : s.R < 0 ? "chdt-neg" : "") + '">' + signed(s.R, 2, "R") + "</td></tr>";
      }).join("") + "</tbody></table></div>" + moreBtn("res", rows.length, shown) +
      (late ? '<p class="chdt-quiet" style="margin-top:8px">Posted late: the signal came onto this page more than 20 minutes after the breakout, or after the trade was already over, so nobody could have entered at that price. Those signals are listed but left out of the totals.</p>' : "");
  }

  function newsTime(iso, d) {
    var t = new Date(iso);
    if (isNaN(t)) return "";
    return nyDay.format(t) === d.generated_ny.slice(0, 10) ? nyFmt.format(t) : t.toLocaleDateString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric" });
  }
  function pNews(d) {
    var n = d.news;
    var secOn = !(d.sources && d.sources.sec === false);
    var intro = "Headlines on today's signals, the top pre-market setups and the biggest names" + (secOn ? ", plus their SEC 8-K filings" : "") + ". Times are New York.";
    if (!n || !n.items || !n.items.length) return head("News", intro) + empty("No fresh headlines on the watched stocks right now.");
    var shown = 12;
    return head("News", intro, n.checked ? "Checked " + nyFmt.format(new Date(n.checked)) + " New York" : null) + '<ul class="chdt-news chdt-box">' + n.items.map(function (it, i) {
      var sec = it.kind === "filing", tks = it.touches && it.touches.length ? it.touches : [it.ticker];
      return "<li" + rowAttr("news", i, shown) + '><span><span class="chdt-time">' + esc(newsTime(it.time, d)) + '</span></span><div><a href="' + url(it.link) + '" target="_blank" rel="noopener nofollow">' + esc(it.title) +
        '</a><div class="chdt-meta">' + tks.map(function (x) { return '<span class="chdt-tag chdt-tag--tk">' + esc(x) + "</span>"; }).join("") +
        (sec ? '<span class="chdt-tag chdt-tag--sec">SEC ' + esc(it.form || "filing") + "</span>" : "<span>" + esc(it.source || "") + "</span>") +
        (it.tags || []).map(function (x) { return '<span class="chdt-tag">' + esc(x) + "</span>"; }).join("") + "</div></div></li>";
    }).join("") + "</ul>" + moreBtn("news", n.items.length, shown);
  }

  function pEarnings(d) {
    var e = d.earnings || [];
    var intro = "The latest reported quarter of each company, straight from SEC EDGAR, against the same quarter a year earlier.";
    if (!e.length) return head("Earnings snapshot", intro) + empty(d.sources && d.sources.sec === false ? "This section is not switched on yet. Company numbers will show here once it is." : "Company numbers appear after the next daily update.");
    var bar = function (label, v) { return "<span>" + label + '</span><div><i style="width:' + Math.max(0, Math.min(100, v || 0)) + '%"></i></div><b>' + (isNum(v) ? num(v, 1) + "%" : "–") + "</b>"; };
    var yoy = function (v) { return isNum(v) ? '<span class="chdt-pill chdt-pill--' + (v >= 0 ? "up" : "down") + '">' + signed(v, 1, "%") + " vs a year ago</span>" : ""; };
    return head("Earnings snapshot", intro) + '<div class="chdt-cos">' + e.map(function (c) {
      var q = (c.quarters || [])[0] || {};
      return '<div class="chdt-box chdt-co"><div class="chdt-co-h">' + nameCell(c.ticker, c.entity) + '<span class="chdt-asof">' + esc(q.fiscal || "") + "</span></div>" +
        '<div class="chdt-co-big"><b>' + big(q.revenue) + "</b><span>revenue, quarter to " + esc(shortDay(q.end || "")) + "</span>" + yoy(q.revenue_yoy) + "</div>" +
        '<div class="chdt-mg">' + bar("Gross margin", q.gross_margin) + bar("Operating margin", q.operating_margin) + bar("Net margin", q.net_margin) + "</div>" +
        '<div class="chdt-co-f"><span>EPS <b>' + money(q.eps_diluted) + "</b> " + yoy(q.eps_yoy) + "</span><span>" +
        (c.report ? '<a href="' + url(c.report) + '" target="_blank" rel="noopener nofollow">' + esc(c.report_form || "Report") + "</a>" : "") +
        (c.press_release ? ' &nbsp;<a href="' + url(c.press_release) + '" target="_blank" rel="noopener nofollow">Press release</a>' : "") + "</span></div></div>";
    }).join("") + "</div>";
  }

  function tradeType(r) {
    var t = { purchase: ["Buy", "up"], sale: ["Sell", "down"], "partial sale": ["Partial sale", "down"], exchange: ["Exchange", ""] }[r.type_name] || [r.type_name || "", ""];
    var o = r.option, extra = o ? (o.contracts ? num(o.contracts, 0) + " " : "") + (o.kind || "option") + "s" + (isNum(o.strike) ? ", strike " + money(o.strike) : "") +
      (o.expires ? ", expire " + shortDay(o.expires) + " " + String(o.expires).slice(0, 4) : "") : "";
    return '<span class="ty"><span class="chdt-pill' + (t[1] ? " chdt-pill--" + t[1] : "") + '">' + esc(t[0]) + "</span>" + (extra ? ' <span class="chdt-quiet">' + esc(extra) + "</span>" : "") + "</span>";
  }
  function pCongress(d) {
    var c = d.congress || [];
    var intro = "Members of the US House must report stock trades over $1,000 within 45 days. These are the newest reports, read from the House Clerk's public filings: public information, not inside information.";
    if (!c.length) return head("Congress trades", intro) + empty("New reports appear here a few times a day.");
    var withRows = c.filter(function (f) { return f.rows && f.rows.length; }), without = c.filter(function (f) { return !(f.rows && f.rows.length); });
    var h = head("Congress trades", intro);
    withRows.slice(0, 8).forEach(function (f) {
      var nm = (f.name || "").replace(/^Hon\.\s*/, ""), ini = nm.split(/\s+/).filter(Boolean);
      ini = ini.length ? (ini[0][0] + (ini.length > 1 ? ini[ini.length - 1][0] : "")).toUpperCase() : "?";
      h += '<div class="chdt-box chdt-fil' + (f.pelosi ? " chdt-fil--p" : "") + '"><div class="chdt-fil-h"><span class="chdt-name"><span class="chdt-av" aria-hidden="true">' + esc(ini) + '</span><span class="chdt-nm"><b>' + esc(nm) +
        "</b><span>" + (f.district ? esc(f.district) + ", filed " : "Filed ") + esc(dayLabel(f.filed, { year: "numeric" })) + "</span></span></span>" +
        (f.url ? '<a class="chdt-btn" href="' + url(f.url) + '" target="_blank" rel="noopener nofollow">' + icon("file") + "Report (PDF)</a>" : "") + '</div><div class="chdt-trades">' +
        f.rows.map(function (r) {
          return '<div class="chdt-trade"><span><span class="tk">' + esc(r.ticker || "–") + '</span><span class="as">' + esc(r.asset || "") + "</span></span>" + tradeType(r) +
            '<span class="am">' + esc(r.amount || "") + "<small>" + esc(shortDay(r.date || "")) + (r.owner_name ? ", " + esc(r.owner_name) : "") +
            (isNum(r.days_to_disclose) ? ", reported after " + r.days_to_disclose + " days" + (r.late ? " (late)" : "") : "") + "</small></span></div>";
        }).join("") + "</div></div>";
    });
    if (without.length) h += '<p class="chdt-quiet">More new reports: ' + without.slice(0, 10).map(function (f) {
      return (f.url ? '<a href="' + url(f.url) + '" target="_blank" rel="noopener nofollow">' : "") + esc((f.name || "").replace(/^Hon\.\s*/, "")) + (f.url ? "</a>" : "") + " (" + esc(shortDay(f.filed || "")) + ")";
    }).join(", ") + ".</p>";
    return h;
  }

  function pTools() {
    var tools = [["budget", "trader-budget", "Budget Manager", "Sizes a position to your budget and your max loss per trade, then writes one bracket order."],
      ["risk", "trader-risk", "Risk Manager", "Checks a trade against your own limits and blocks anything over them before it reaches a broker."],
      ["broker", "trader-broker", "Order Executor", "Sends an approved order to Alpaca or Interactive Brokers. Paper trading by default, never without your yes."],
      ["alerts", "trader-alerts", "Price Alerts", "Rings when your stop, your target or your out-by time hits."]];
    return head("Run the tools yourself", "Everything on this page comes from 11 free tools for Claude. These four work with your own money and limits, so they are not on this page.") +
      '<div class="chdt-tools">' + tools.map(function (t) {
        return '<div class="chdt-box chdt-tool"><span>' + icon(t[0]) + "</span><h4>" + t[2] + "</h4><p>" + t[3] + '</p><a href="' + url(REPO + "/tree/main/" + t[1]) + '" target="_blank" rel="noopener">See ' + t[1] + "</a></div>";
      }).join("") + "</div>" +
      '<div class="chdt-cta"><div><h4>Get all 11 tools free</h4><p>Scanner, news, entry timer, exit planner, Time Machine, budget, risk, broker, alerts, earnings analyst and the Congress tracker. They run in Claude on your own computer. Python 3.8 or newer, nothing to install.</p></div>' +
      '<div class="chdt-cta-a"><a class="chdt-btn chdt-btn--solid" href="' + url(REPO + "/archive/refs/heads/main.zip") + '">' + icon("tools") + 'Download all 11 tools (ZIP)</a>' +
      '<a class="chdt-link" href="https://github.com/Jakeschincariol/day-trader-skill" target="_blank" rel="noopener">Original project by Jake Schincariol</a></div></div>';
  }

  function foot(d) {
    var errs = (d.run && d.run.errors || []).length;
    return '<div class="chdt-foot">' + icon("info") + "<div><p><b>Not financial advice.</b> This page runs free software on free, delayed and unofficial market data and does arithmetic. It does not know your situation and cannot see the future. The Time Machine is a simulation, not a prediction, and a stop can fill worse than its price in a fast market. Most people who day trade lose money.</p>" +
      "<p>Tools: day-trader-skill by Jake Schincariol, MIT license. Prices: Yahoo Finance. Filings: SEC EDGAR and the House Clerk. Live charts: TradingView." +
      (errs ? " Some sources did not answer on the last update, so a few sections may be older than the time at the top." : "") + "</p></div></div>";
  }

  var PANELS = { signals: pSignals, breakouts: pBreakouts, setups: pSetups, results: pResults, news: pNews, earnings: pEarnings, congress: pCongress, tools: pTools };

  /* ---------- charts ---------- */
  function svgEl(w, h, body, label) {
    return '<svg viewBox="0 0 ' + w + " " + h + '" width="' + w + '" height="' + h + '" role="img" aria-label="' + esc(label) + '">' + body + "</svg>";
  }
  function showTip(box, x, y, html) {
    if (!tip) { tip = document.createElement("div"); tip.className = "chdt-tip"; tip.hidden = true; root.appendChild(tip); }
    var rb = root.getBoundingClientRect(), bb = box.getBoundingClientRect();
    tip.innerHTML = html;
    tip.hidden = false;
    var half = tip.offsetWidth / 2, left = Math.max(half, Math.min(rb.width - half, bb.left - rb.left + x));
    tip.style.left = left + "px";
    tip.style.top = (bb.top - rb.top + y) + "px";
  }
  function hideTip() { if (tip) tip.hidden = true; }

  function drawFan(box, s) {
    var tm = s.tm, p = s.plan, B = tm.bands, n = B.length;
    var W = Math.max(280, Math.round(box.clientWidth)), H = W < 460 ? 200 : 240;
    var padL = 2, padR = W < 460 ? 86 : 104, padT = 10, padB = 26;
    var lo = Math.min(p.stop, Math.min.apply(null, B.map(function (b) { return b[0]; })));
    var hi = Math.max(p.target, Math.max.apply(null, B.map(function (b) { return b[4]; })));
    var pad = (hi - lo) * 0.08; lo -= pad; hi += pad;
    var iw = W - padL - padR, ih = H - padT - padB;
    var X = function (i) { return padL + iw * i / (n - 1); };
    var Y = function (v) { return padT + ih * (1 - (v - lo) / (hi - lo)); };
    var area = function (a, b) {
      return "M" + B.map(function (r, i) { return X(i).toFixed(1) + "," + Y(r[b]).toFixed(1); }).join("L") + "L" +
        B.map(function (r, i) { return X(i).toFixed(1) + "," + Y(r[a]).toFixed(1); }).reverse().join("L") + "Z";
    };
    var start = hm(p.entry_time) || 600, yT = Y(p.target), yS = Y(p.stop), yE = Y(p.entry);
    var g = '<rect x="' + padL + '" y="' + padT + '" width="' + iw + '" height="' + Math.max(0, yT - padT).toFixed(1) + '" fill="var(--chdt-up)" style="fill-opacity:var(--chdt-zone)"/>' +
      '<rect x="' + padL + '" y="' + yS.toFixed(1) + '" width="' + iw + '" height="' + Math.max(0, H - padB - yS).toFixed(1) + '" fill="var(--chdt-down)" style="fill-opacity:var(--chdt-zone)"/>' +
      '<path d="' + area(0, 4) + '" fill="var(--chdt-accent)" style="fill-opacity:var(--chdt-fan1)"/>' +
      '<path d="' + area(1, 3) + '" fill="var(--chdt-accent)" style="fill-opacity:var(--chdt-fan2)"/>' +
      '<path d="M' + B.map(function (r, i) { return X(i).toFixed(1) + "," + Y(r[2]).toFixed(1); }).join("L") + '" fill="none" stroke="var(--chdt-accent)" stroke-width="2" stroke-linejoin="round"/>' +
      '<circle cx="' + X(0).toFixed(1) + '" cy="' + yE.toFixed(1) + '" r="4" fill="var(--chdt-card)" stroke="var(--chdt-text)" stroke-width="2"/>';
    var refs = [[p.target, "Target", "var(--chdt-up)", "5 4"], [p.entry, "Entry", "var(--chdt-text)", "2 3"], [p.stop, "Stop", "var(--chdt-down)", "5 4"]];
    var ly = refs.map(function (r) { return Y(r[0]); });
    for (var k = 1; k < ly.length; k++) if (ly[k] - ly[k - 1] < 30) ly[k] = ly[k - 1] + 30;
    refs.forEach(function (r, k) {
      var y = Y(r[0]).toFixed(1);
      g += '<line x1="' + padL + '" x2="' + (W - padR + 4) + '" y1="' + y + '" y2="' + y + '" stroke="' + r[2] + '" stroke-width="1.5" stroke-dasharray="' + r[3] + '"/>' +
        '<text x="' + (W - padR + 10) + '" y="' + (ly[k] - 2).toFixed(1) + '" font-size="12" fill="var(--chdt-muted)">' + r[1] + "</text>" +
        '<text x="' + (W - padR + 10) + '" y="' + (ly[k] + 13).toFixed(1) + '" font-size="14" font-weight="800" fill="' + (r[1] === "Entry" ? "var(--chdt-text)" : r[2]) + '">' + money(r[0]) + "</text>";
    });
    var ticks = [0, n - 1];
    [720, 780, 840, 900].forEach(function (mm) {
      var i = (mm - start) / 5;
      if (i > 0 && i < n - 1 && ticks.every(function (t) { return Math.abs(X(t) - X(i)) >= 80; })) ticks.push(i);
    });
    ticks.forEach(function (i, j) {
      g += '<text x="' + X(i).toFixed(1) + '" y="' + (H - 6) + '" font-size="12" fill="var(--chdt-muted)" text-anchor="' + (j === 0 ? "start" : j === 1 ? "end" : "middle") + '">' + t12(start + 5 * i) + "</text>";
    });
    g += '<line class="chdt-x" x1="0" x2="0" y1="' + padT + '" y2="' + (H - padB) + '" stroke="var(--chdt-text)" stroke-width="1" opacity="0"/>' +
      '<rect x="' + padL + '" y="' + padT + '" width="' + iw + '" height="' + ih + '" fill="transparent" style="cursor:crosshair"/>';
    var last = B[n - 1];
    box.innerHTML = svgEl(W, H, g, num(tm.replays, 0) + " replays of " + s.symbol + " from " + p.entry_time + " to " + t12(hm(tm.until || "16:00")) + ". At the close the middle replay is at " + money(last[2]) +
      "; 90% end between " + money(last[0]) + " and " + money(last[4]) + ".");
    var svg = box.querySelector("svg"), cross = svg.querySelector(".chdt-x");
    svg.addEventListener("mousemove", function (ev) {
      var rc = svg.getBoundingClientRect(), mx = (ev.clientX - rc.left) * W / rc.width;
      var i = Math.max(0, Math.min(n - 1, Math.round((mx - padL) / iw * (n - 1)))), b = B[i];
      cross.setAttribute("x1", X(i)); cross.setAttribute("x2", X(i)); cross.setAttribute("opacity", ".35");
      showTip(box, X(i) * rc.width / W, Y(b[4]) * rc.height / H, "<b>" + t12(start + 5 * i) + "</b><br>Middle replay " + money(b[2]) + "<br>Middle half " + money(b[1]) + " to " + money(b[3]) +
        "<br>90% between " + money(b[0]) + " and " + money(b[4]));
    });
    svg.addEventListener("mouseleave", function () { cross.setAttribute("opacity", "0"); hideTip(); });
  }

  function drawCurve(box, pts) {
    var n = pts.length;
    if (n < 2) { box.innerHTML = ""; return; }
    var cum = [], run = 0;
    pts.forEach(function (x) { run += x.R; cum.push(run); });
    var W = Math.max(280, Math.round(box.clientWidth)), H = 200, padL = 42, padR = 10, padT = 10, padB = 24;
    var lo = Math.min(0, Math.min.apply(null, cum)), hi = Math.max(0, Math.max.apply(null, cum)), pad = Math.max(0.5, (hi - lo) * 0.1);
    lo -= pad; hi += pad;
    var iw = W - padL - padR, ih = H - padT - padB;
    var X = function (i) { return padL + iw * i / (n - 1); };
    var Y = function (v) { return padT + ih * (hi - v) / (hi - lo); };
    var y0 = Y(0), line = cum.map(function (v, i) { return X(i).toFixed(1) + "," + Y(v).toFixed(1); });
    var g = "";
    var step = Math.max(1, Math.round((hi - lo) / 4));
    for (var v = Math.ceil(lo / step) * step; v <= hi; v += step) {
      var yy = Y(v).toFixed(1);
      g += '<line x1="' + padL + '" x2="' + (W - padR) + '" y1="' + yy + '" y2="' + yy + '" stroke="var(--chdt-line)" stroke-width="' + (v === 0 ? 1.5 : 1) + '"/>' +
        '<text x="' + (padL - 8) + '" y="' + (+yy + 4) + '" font-size="11.5" text-anchor="end" fill="var(--chdt-muted)">' + signed(v, 0, "R") + "</text>";
    }
    g += '<path d="M' + X(0).toFixed(1) + "," + y0.toFixed(1) + "L" + line.join("L") + "L" + X(n - 1).toFixed(1) + "," + y0.toFixed(1) + 'Z" fill="var(--chdt-accent)" style="fill-opacity:var(--chdt-fan1)"/>' +
      '<path d="M' + line.join("L") + '" fill="none" stroke="var(--chdt-accent)" stroke-width="2" stroke-linejoin="round"/>' +
      '<circle cx="' + X(n - 1).toFixed(1) + '" cy="' + Y(cum[n - 1]).toFixed(1) + '" r="4" fill="var(--chdt-accent)"/>' +
      '<text x="' + padL + '" y="' + (H - 6) + '" font-size="12" fill="var(--chdt-muted)">' + esc(shortDay(pts[0].date)) + "</text>" +
      '<text x="' + (W - padR) + '" y="' + (H - 6) + '" font-size="12" text-anchor="end" fill="var(--chdt-muted)">' + esc(shortDay(pts[n - 1].date)) + "</text>" +
      '<line class="chdt-x" x1="0" x2="0" y1="' + padT + '" y2="' + (H - padB) + '" stroke="var(--chdt-text)" stroke-width="1" opacity="0"/>' +
      '<rect x="' + padL + '" y="' + padT + '" width="' + iw + '" height="' + ih + '" fill="transparent"/>';
    box.innerHTML = svgEl(W, H, g, "Running total of " + n + " signals: " + signed(cum[n - 1], 2, "R"));
    var svg = box.querySelector("svg"), cross = svg.querySelector(".chdt-x");
    svg.addEventListener("mousemove", function (ev) {
      var rc = svg.getBoundingClientRect(), mx = (ev.clientX - rc.left) * W / rc.width;
      var i = Math.max(0, Math.min(n - 1, Math.round((mx - padL) / iw * (n - 1)))), x = pts[i];
      cross.setAttribute("x1", X(i)); cross.setAttribute("x2", X(i)); cross.setAttribute("opacity", ".35");
      showTip(box, X(i) * rc.width / W, Y(cum[i]) * rc.height / H, "<b>" + esc(x.symbol) + "</b> " + esc(shortDay(x.date)) + ": " + signed(x.R, 2, "R") + "<br>Running total " + signed(cum[i], 2, "R"));
    });
    svg.addEventListener("mouseleave", function () { cross.setAttribute("opacity", "0"); hideTip(); });
  }

  function drawCharts() {
    if (!data) return;
    var items = triggered(data);
    root.querySelectorAll(".chdt-panel:not([hidden]) .chdt-fan").forEach(function (box) {
      var s = items[+box.getAttribute("data-sig")];
      if (s && s.tm) drawFan(box, s);
    });
    var cb = root.querySelector(".chdt-panel:not([hidden]) .chdt-curve");
    if (cb) drawCurve(cb, curvePts);
  }

  /* ---------- TradingView (loads only when asked) ---------- */
  function loadTV(sym) {
    var box = root.querySelector('[data-tv-box="' + sym + '"]');
    if (!box || box.firstChild) return;
    if (PREVIEW) { box.innerHTML = '<p class="chdt-tv-note">On charthabit.com the live TradingView chart for ' + esc(sym) + " opens here.</p>"; return; }
    var theme = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
    var wrap = document.createElement("div"), inner = document.createElement("div"), sc = document.createElement("script");
    wrap.className = "tradingview-widget-container";
    inner.className = "tradingview-widget-container__widget";
    sc.src = "https://s3.tradingview.com/external-embedding/embed-widget-mini-symbol-overview.js";
    sc.async = true;
    sc.text = JSON.stringify({ symbol: sym, width: "100%", height: 240, locale: "en", dateRange: "1D", colorTheme: theme, isTransparent: true, autosize: true, largeChartUrl: "" });
    wrap.appendChild(inner); wrap.appendChild(sc); box.appendChild(wrap);
  }

  /* ---------- render, tabs, clock, refresh ---------- */
  function stickyOffset() {
    var h = document.querySelector(".site-header") || document.querySelector("body > header");
    if (!h) return;
    var p = getComputedStyle(h).position;
    if (p === "fixed" || p === "sticky") root.style.setProperty("--chdt-sticky", Math.round(h.getBoundingClientRect().height) + "px");
  }
  function initialTab(d) {
    var hash = (location.hash || "").replace(/^#desk-/, "");
    if (TABS.some(function (t) { return t[0] === hash; })) return hash;
    var ph = (d.market || {}).phase;
    return triggered(d).length || ph === "open" || ph === "opening_range" ? "signals" : (d.scan && d.scan.daily ? "setups" : "signals");
  }
  /* On a narrow box, hide a middle time under the session bar when it would touch the next one. */
  function fitTicks() {
    var box = root.querySelector(".chdt-sess-ticks"), prev = null;
    if (!box) return;
    var spans = [].slice.call(box.children);
    spans.forEach(function (sp) { sp.style.display = ""; });
    spans.forEach(function (sp) {
      if (getComputedStyle(sp).display === "none") return;
      if (prev && prev.getBoundingClientRect().right + 8 > sp.getBoundingClientRect().left) {
        if (sp.classList.contains("mid")) { sp.style.display = "none"; return; }
        if (prev.classList.contains("mid")) prev.style.display = "none";
      }
      prev = sp;
    });
  }
  function render() {
    var d = data;
    if (!d || !d.generated_at) return;
    shownAt = d.generated_at;
    if (!tab) tab = initialTab(d);
    root.innerHTML = demoNote(d) + desk(d) + tabsBar(d) + TABS.map(function (t) {
      curTab = t[0];
      var html = '<section class="chdt-panel" role="tabpanel" id="chdt-p-' + t[0] + '" aria-labelledby="chdt-t-' + t[0] + '"' + (t[0] === tab ? "" : " hidden") + ">" + PANELS[t[0]](d) + "</section>";
      curTab = null;
      return html;
    }).join("") + foot(d);
    tip = null;
    stickyOffset();
    fitTicks();
    drawCharts();
    Object.keys(openTV).forEach(function (sym) {
      loadTV(sym);
      var b = root.querySelector('[data-tv="' + sym + '"]');
      if (b) { b.lastChild.textContent = "Hide live chart"; b.setAttribute("aria-expanded", "true"); }
    });
  }
  function select(id, focus) {
    tab = id;
    root.querySelectorAll(".chdt-tab").forEach(function (b) {
      var on = b.getAttribute("data-tab") === id;
      b.setAttribute("aria-selected", on); b.tabIndex = on ? 0 : -1;
      if (on && focus) b.focus();
    });
    root.querySelectorAll(".chdt-panel").forEach(function (p) { p.hidden = p.id !== "chdt-p-" + id; });
    try { history.replaceState(null, "", "#desk-" + id); } catch (e) { /* ignore */ }
    hideTip();
    drawCharts();
  }
  root.addEventListener("click", function (ev) {
    var b = ev.target.closest && ev.target.closest("button");
    if (!b || !root.contains(b)) return;
    var id = b.getAttribute("data-tab"), sym = b.getAttribute("data-tv"), key = b.getAttribute("data-more");
    if (id) select(id, false);
    else if (sym) {
      var box = root.querySelector('[data-tv-box="' + sym + '"]');
      if (openTV[sym]) { delete openTV[sym]; if (box) box.innerHTML = ""; b.lastChild.textContent = "Show live chart"; b.setAttribute("aria-expanded", "false"); }
      else { openTV[sym] = 1; loadTV(sym); b.lastChild.textContent = "Hide live chart"; b.setAttribute("aria-expanded", "true"); }
    } else if (key) {
      openMore[key] = !openMore[key];
      var shown = +b.getAttribute("data-shown"), rows = root.querySelectorAll('[data-more-row="' + key + '"]');
      rows.forEach(function (r, i) { if (i >= shown) { if (openMore[key]) r.removeAttribute("data-hidden"); else r.setAttribute("data-hidden", "1"); } });
      b.textContent = openMore[key] ? "Show fewer" : "Show all " + rows.length;
      b.setAttribute("aria-expanded", openMore[key] ? "true" : "false");
    }
  });
  root.addEventListener("keydown", function (ev) {
    var b = ev.target.closest && ev.target.closest(".chdt-tab");
    if (!b || (ev.key !== "ArrowRight" && ev.key !== "ArrowLeft" && ev.key !== "Home" && ev.key !== "End")) return;
    var ids = TABS.map(function (t) { return t[0]; }), i = ids.indexOf(b.getAttribute("data-tab"));
    i = ev.key === "Home" ? 0 : ev.key === "End" ? ids.length - 1 : (i + (ev.key === "ArrowRight" ? 1 : -1) + ids.length) % ids.length;
    ev.preventDefault();
    select(ids[i], true);
  });
  function tickClock() {
    if (!data || data.demo) return;
    var now = new Date(), ny = root.querySelector('[data-clock="ny"]'), lc = root.querySelector('[data-clock="local"]');
    if (ny) ny.textContent = nyFmt.format(now);
    if (lc) lc.textContent = localClock(now);
    var mark = root.querySelector("[data-sess-now]");
    if (mark) {
      var s = sessionMarks(data.market || {}), m = nyMinutes(now);
      if (m >= s.open && m <= s.close) { mark.style.left = ((m - s.open) / (s.close - s.open) * 100).toFixed(2) + "%"; mark.firstChild.textContent = "Now " + t12(m); }
    }
    var up = root.querySelector("[data-upd]");
    if (up && Date.now() - Date.parse(data.generated_at) <= 36e5 * 36) up.textContent = "Updated " + t12(hm(data.generated_ny.slice(11))) + " New York, " + ago(data.generated_at);
  }
  function load(first) {
    lastLoad = Date.now();
    if (window.CHDT_DATA) { data = freshen(window.CHDT_DATA); render(); return; }
    if (!SRC) return;
    fetch(SRC + (SRC.indexOf("?") < 0 ? "?" : "&") + "v=" + Math.floor(Date.now() / 120000), { cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    }).then(function (d) {
      if (!data || d.generated_at !== shownAt) { data = freshen(d); render(); } else tickClock();
    }).catch(function () {
      if (first || !data) root.innerHTML = '<p class="chdt-error"><b>The dashboard data did not load.</b> Check your connection and reload the page. If it keeps happening, the data server may be busy for a few minutes.</p>' +
        INTRO_ORDER.map(function (k) { return '<section class="chdt-intro-sec">' + INTRO[k] + '</section>'; }).join("");
    });
  }
  var rt = null;
  window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(function () { fitTicks(); drawCharts(); }, 200); });
  document.addEventListener("visibilitychange", function () { if (!document.hidden && Date.now() - lastLoad > REFRESH) load(false); });
  setInterval(function () { if (!document.hidden) load(false); }, REFRESH);
  setInterval(function () { if (!document.hidden) tickClock(); }, 20000);
  load(true);
})();
