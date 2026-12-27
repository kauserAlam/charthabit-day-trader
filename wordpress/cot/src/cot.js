/* COT report page of charthabit.com.
   Numbers come from three places: the copy printed into the page, our own copy of the full CFTC history, and the CFTC's
   public database, which is asked on every visit whether it has something newer. A row whose longs and shorts do not both
   add up to open interest is never shown. */
(() => {
'use strict';
const root = document.getElementById('cot');
if (!root) return;
const q = (s, el = root) => el.querySelector(s), qa = (s, el = root) => [...el.querySelectorAll(s)];
const DATA = JSON.parse(q('#cot-data').textContent);
const API = 'https://publicreporting.cftc.gov/resource/';
const COPY = 'https://raw.githubusercontent.com/kauserAlam/charthabit-day-trader/cot/public/cot/';
const LEGACY = '6dca-aqww', DETAIL = { tff: 'gpe5-46if', dis: '72hh-3qpy' };
const DATE = 'report_date_as_yyyy_mm_dd', CODE = 'cftc_contract_market_code', NAME = 'market_and_exchange_names';
const COLS = { oi: 'open_interest_all', nl: 'noncomm_positions_long_all', ns: 'noncomm_positions_short_all', np: 'noncomm_postions_spread_all', cl: 'comm_positions_long_all', cs: 'comm_positions_short_all', rl: 'nonrept_positions_long_all', rs: 'nonrept_positions_short_all' };
const KEYS = Object.keys(COLS);
const PARTS = {
  tff: { dealer: ['dealer_positions_long_all', 'dealer_positions_short_all', 'dealer_positions_spread_all'], asset: ['asset_mgr_positions_long', 'asset_mgr_positions_short', 'asset_mgr_positions_spread'], lev: ['lev_money_positions_long', 'lev_money_positions_short', 'lev_money_positions_spread'], other: ['other_rept_positions_long', 'other_rept_positions_short', 'other_rept_positions_spread'] },
  dis: { prod: ['prod_merc_positions_long', 'prod_merc_positions_short', ''], swap: ['swap_positions_long_all', 'swap__positions_short_all', 'swap__positions_spread_all'], mm: ['m_money_positions_long_all', 'm_money_positions_short_all', 'm_money_positions_spread'], other: ['other_rept_positions_long', 'other_rept_positions_short', 'other_rept_positions_spread'] }
};
const WHO = {
  dealer: ['Dealers', 'banks that take the other side for clients'],
  asset: ['Asset managers', 'pension funds, insurers, mutual funds'],
  lev: ['Leveraged funds', 'hedge funds and trend followers'],
  prod: ['Producers and merchants', 'firms that grow, make or use the goods'],
  swap: ['Swap dealers', 'banks that hedge swaps sold to clients'],
  mm: ['Managed money', 'hedge funds and trading advisors'],
  other: ['Other large traders', 'the rest above the reporting level']
};
/* contracts priced in dollars while the spot pair is written the other way round */
const FLIP = { 'japanese-yen': ['yen', 'USD/JPY'], 'swiss-franc': ['franc', 'USD/CHF'], 'canadian-dollar': ['Canadian dollar', 'USD/CAD'], 'mexican-peso': ['peso', 'USD/MXN'], 'brazilian-real': ['real', 'USD/BRL'], 'south-african-rand': ['rand', 'USD/ZAR'] };
const PAIR = { euro: 'EUR/USD', 'british-pound': 'GBP/USD', 'australian-dollar': 'AUD/USD', 'new-zealand-dollar': 'NZD/USD' };
const TV = { gold: 'OANDA:XAUUSD', silver: 'OANDA:XAGUSD', copper: 'OANDA:XCUUSD', platinum: 'OANDA:XPTUSD', palladium: 'OANDA:XPDUSD', 'us-dollar-index': 'CAPITALCOM:DXY', euro: 'FX:EURUSD', 'british-pound': 'FX:GBPUSD', 'japanese-yen': 'FX:USDJPY', 'swiss-franc': 'FX:USDCHF', 'canadian-dollar': 'FX:USDCAD', 'australian-dollar': 'FX:AUDUSD', 'new-zealand-dollar': 'FX:NZDUSD', 'mexican-peso': 'OANDA:USDMXN', 'south-african-rand': 'OANDA:USDZAR', bitcoin: 'BITSTAMP:BTCUSD', ether: 'BITSTAMP:ETHUSD', solana: 'COINBASE:SOLUSD', xrp: 'BITSTAMP:XRPUSD', 'sp-500': 'FOREXCOM:SPXUSD', 'nasdaq-100': 'FOREXCOM:NSXUSD', 'dow-jones': 'FOREXCOM:DJI', 'russell-2000': 'CAPITALCOM:RTY', vix: 'CAPITALCOM:VIX', 'nikkei-225': 'INDEX:NKY', 'crude-oil': 'TVC:USOIL', 'brent-oil': 'TVC:UKOIL', 'natural-gas': 'OANDA:NATGASUSD', 'us-2-year-note': 'TVC:US02Y', 'us-5-year-note': 'TVC:US05Y', 'us-10-year-note': 'TVC:US10Y', 'us-30-year-bond': 'TVC:US30Y', 'us-ultra-bond': 'TVC:US30Y', corn: 'OANDA:CORNUSD', wheat: 'OANDA:WHEATUSD', soybeans: 'OANDA:SOYBNUSD', sugar: 'OANDA:SUGARUSD' };
/* release days published by the CFTC, 3:30 PM in New York */
const RELEASES = (q('#cot-rel').getAttribute('data-days') || '').split(' ');

/* ---------- numbers, dates, text ---------- */
const nf = new Intl.NumberFormat('en-US');
const abs = n => nf.format(Math.abs(Math.round(n)));
const signed = n => (n > 0 ? '+' : n === 0 ? '' : '\u2212') + abs(n);
const short = n => { const a = Math.abs(n), s = 0 > n ? '\u2212' : ''; return s + (a >= 1e6 ? +(a / 1e6).toFixed(a >= 1e7 ? 0 : 1) + 'M' : a >= 1e3 ? +(a / 1e3).toFixed(a >= 1e4 ? 0 : 1) + 'K' : a) };
const esc = s => String(s).replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';');
const day = s => Date.UTC(+s.slice(0, 4), s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5;
const iso = n => new Date(n * 864e5).toISOString().slice(0, 10);
const fmt = (s, o) => new Date(day(s) * 864e5).toLocaleDateString('en-US', Object.assign({ timeZone: 'UTC' }, o));
const dShort = s => fmt(s, { month: 'short', day: 'numeric' }), dMed = s => fmt(s, { month: 'short', day: 'numeric', year: 'numeric' }), dLong = s => fmt(s, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }), dMonth = s => fmt(s, { month: 'short', year: 'numeric' });
const back = (s, y) => { const d = new Date(day(s) * 864e5), m = d.getUTCMonth(); d.setUTCFullYear(d.getUTCFullYear() - y); if (d.getUTCMonth() !== m) d.setUTCDate(0); return d.toISOString().slice(0, 10) };
const from = (days, since) => { let a = 0, b = days.length; while (b > a) { const m = (a + b) >> 1; if (days[m] >= since) b = m; else a = m + 1 } return a };
/* the report closest to a day, at most `slack` days away */
const near = (days, want, slack) => { let best = -1, off = slack + 1; for (let i = days.length - 1; i >= 0; i--) { const o = day(days[i]) - want; if (off > Math.abs(o)) { off = Math.abs(o); best = i } if (-slack > o) break } return best };
const YEARS = { 1: 'one year', 3: 'three years', 5: 'five years' };
const adds = r => r.nl + r.np + r.cl + r.rl === r.oi && r.ns + r.np + r.cs + r.rs === r.oi;

/* ---------- requests ---------- */
const getJSON = (url, ms) => {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms || 15000);
  return fetch(url, { signal: c.signal, credentials: 'omit' }).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json() }).finally(() => clearTimeout(t));
};
const soda = (ds, o) => getJSON(API + ds + '.json?' + Object.keys(o).map(k => '$' + k + '=' + encodeURIComponent(o[k])).join('&'));
const colsOf = kind => { const out = []; Object.keys(PARTS[kind]).forEach(g => PARTS[kind][g].forEach((c, i) => { if (c) out.push(c + ' as ' + g + '_' + 'lsp'[i]) })); return out };
const legacyRow = r => { const o = { d: r.d.slice(0, 10) }; KEYS.forEach(k => { o[k] = Math.round(+r[k] || 0) }); return o };
const quote = s => "'" + String(s).replace(/'/g, "''") + "'";

/* ---------- state ---------- */
const markets = DATA.markets.map(m => Object.assign({ own: true }, m));
const byKey = {}; markets.forEach(m => { byKey[m.k] = m });
const S = { m: byKey.gold || markets[0], years: 3, range: '3', view: 'net', filter: 'pop', find: '', sort: '', dir: -1, h: null, others: null };
const cache = {};
const idx = (v, lo, hi) => hi > lo ? Math.round((v - lo) / (hi - lo) * 100) : 50;
const calc = m => {
  const r = m.last, net = r[2] - r[3], s = m.span[S.years], w = m.week;
  const i = s ? idx(net, s[0], s[1]) : null;
  return { net, long: r[2], short: r[3], oi: r[1], pct: r[1] ? net / r[1] * 100 : 0, chg: w ? net - (w[2] - w[3]) : null, lo: s ? s[0] : net, hi: s ? s[1] : net, i, late: m.first > back(r[0], S.years) };
};
const spanOf = (h, y) => { const a = from(h.d, back(h.d[h.d.length - 1], y)); let lo = Infinity, hi = -Infinity; for (let i = a; h.d.length > i; i++) { const n = h.nl[i] - h.ns[i]; if (lo > n) lo = n; if (n > hi) hi = n } return [lo, hi, h.d.length - a] };
const rowOf = (h, i) => 0 > i || h.d.length <= i ? null : [h.d[i]].concat(KEYS.map(k => h[k][i]));

/* ---------- the panel: what the newest report says ---------- */
const where = (i, y) => i >= 90 ? 'close to their most bullish position in ' + YEARS[y] : 10 >= i ? 'close to their most bearish position in ' + YEARS[y] : i > 65 ? 'in the upper part of their ' + y + '-year range' : 35 > i ? 'in the lower part of their ' + y + '-year range' : 'near the middle of their ' + y + '-year range';
function hint(m) {
  if (FLIP[m.k]) return 'The contract is priced in dollars per ' + FLIP[m.k][0] + ', so a long here gains when ' + FLIP[m.k][1] + ' falls.';
  if (PAIR[m.k]) return 'A long here gains when ' + PAIR[m.k] + ' rises.';
  if (m.k === 'vix') return 'Speculators are short VIX futures most of the time, so the COT index says more here than plus or minus.';
  if (m.g === 'rates') return m.k === 'sofr-3-month' || m.k === 'fed-funds' ? 'A long here gains when short-term rates fall.' : 'A long here gains when bond prices rise, which means lower yields.';
  return '';
}
function track(c, y) {
  const z = c.hi > 0 && 0 > c.lo ? '<u style="left:' + (-c.lo / (c.hi - c.lo) * 100).toFixed(1) + '%"></u>' : '';
  return '<span class="cot-tr' + (c.i >= 90 || 10 >= c.i ? ' is-far' : '') + '" role="img" aria-label="COT index ' + c.i + ' of 100. ' + y + '-year low ' + signed(c.lo) + ', high ' + signed(c.hi) + '">' + z + '<b style="left:' + c.i + '%"></b></span>';
}
function panel() {
  const m = S.m, c = calc(m), side = c.net > 0 ? 'net long' : 0 > c.net ? 'net short' : 'flat';
  q('#cot-pl').textContent = 'Large speculators on ' + dMed(m.last[0]);
  q('#cot-net').innerHTML = abs(c.net) + ' <small>' + side + '</small>';
  let t = 'They hold ' + abs(c.long) + ' long and ' + abs(c.short) + ' short contracts';
  t += c.i == null ? '.' : ', which puts them ' + where(c.i, S.years) + '.';
  if (c.chg != null) t += ' ' + (c.chg === 0 ? 'The net position did not change in a week.' : 'In a week they were net ' + (c.chg > 0 ? 'buyers' : 'sellers') + ' of ' + abs(c.chg) + ' contracts.');
  q('#cot-say').textContent = t;
  const h = hint(m); q('#cot-hint').textContent = h; q('#cot-hint').hidden = !h;
  q('#cot-trk').innerHTML = track(c, S.years);
  q('#cot-lo').innerHTML = '<b>' + signed(c.lo) + '</b> ' + S.years + '-year low';
  q('#cot-hi').innerHTML = '<b>' + signed(c.hi) + '</b> ' + S.years + '-year high';
  q('#cot-ix').textContent = c.i == null ? 'n/a' : c.i;
  q('#cot-late').hidden = !c.late; q('#cot-late').textContent = c.late ? 'This contract has been in the report since ' + dMonth(m.first) + ' only, so its range is still short.' : '';
  const p = m.prev;
  q('#cot-f1').textContent = c.chg == null ? 'n/a' : signed(c.chg);
  q('#cot-f2').textContent = p ? signed(c.net - (p[2] - p[3])) : 'n/a';
  q('#cot-f2l').textContent = p ? 'Since ' + dShort(p[0]) : 'Since last report';
  q('#cot-f3').textContent = (0 > c.pct ? '\u2212' : '') + Math.abs(c.pct).toFixed(1) + '%';
  q('#cot-f4').textContent = abs(c.oi);
}

/* ---------- the chart ---------- */
const GR = { spec: ['Large speculators', 'c1'], comm: ['Commercials', 'c2'], small: ['Small traders', 'c3'] };
const VIEWS = {
  net: { t: 'Net positions', n: 'Contracts held long minus contracts held short, per group.', s: h => [{ n: GR.spec[0], c: 'c1', v: h.d.map((_, i) => h.nl[i] - h.ns[i]) }, { n: GR.comm[0], c: 'c2', v: h.d.map((_, i) => h.cl[i] - h.cs[i]) }, { n: GR.small[0], c: 'c3', v: h.d.map((_, i) => h.rl[i] - h.rs[i]) }], zero: true, sign: true },
  ls: { t: 'Longs and shorts of large speculators', n: 'A net change can come from new longs or from closed shorts. This view shows which.', s: h => [{ n: 'Long contracts', c: 'c1', v: h.nl }, { n: 'Short contracts', c: 'c1', dash: true, v: h.ns }], zero: true },
  ix: { t: 'COT index', n: '', s: h => [{ n: 'COT index', c: 'c1', v: rolling(h, S.years) }], fixed: [0, 100], marks: [0, 10, 50, 90, 100] },
  oi: { t: 'Open interest', n: 'All open contracts in this market, counted once per long and short pair.', s: h => [{ n: 'Open interest', c: 'c1', v: h.oi }] }
};
function rolling(h, y) {
  const start = back(h.d[0], -y), out = []; let a = 0;
  for (let i = 0; h.d.length > i; i++) {
    const since = back(h.d[i], y); while (since > h.d[a]) a++;
    if (start > h.d[i] || y * 30 > i - a + 1) { out.push(null); continue }
    let lo = Infinity, hi = -Infinity; for (let j = a; i >= j; j++) { const n = h.nl[j] - h.ns[j]; if (lo > n) lo = n; if (n > hi) hi = n }
    out.push(idx(h.nl[i] - h.ns[i], lo, hi));
  }
  return out;
}
function ticks(lo, hi, n) {
  const raw = (hi - lo) / n || 1, p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p, step = (f > 5 ? 10 : f > 2.5 ? 5 : f > 2 ? 2.5 : f > 1 ? 2 : 1) * p, out = [];
  for (let v = Math.floor(lo / step) * step; Math.ceil(hi / step) * step + step / 2 >= v; v += step) out.push(Math.round(v * 1e6) / 1e6);
  return out;
}
let G = null;
function draw() {
  const box = q('#cot-plot'), h = S.h, view = VIEWS[S.view];
  q('#cot-ct').textContent = view.t; q('#cot-cn').textContent = S.view === 'ix' ? 'Where the net position of large speculators stood between its lowest (0) and highest (100) level of the past ' + YEARS[S.years] + '.' : view.n;
  if (!h) return;
  const w = Math.max(280, box.clientWidth), hgt = 560 > w ? 264 : 372, mr = 46, mt = 10, mb = 26, pw = w - mr, ph = hgt - mt - mb;
  const lastDay = h.d[h.d.length - 1], a = S.range === 'all' ? 0 : from(h.d, back(lastDay, +S.range)), d = h.d.slice(a), n = d.length;
  const ser = view.s(h).map(s => Object.assign({}, s, { v: s.v.slice(a) }));
  let lo = Infinity, hi = -Infinity; ser.forEach(s => s.v.forEach(v => { if (v != null) { if (lo > v) lo = v; if (v > hi) hi = v } }));
  const none = lo === Infinity; if (none) { lo = 0; hi = 100 }
  if (view.zero) { lo = Math.min(0, lo); hi = Math.max(0, hi) }
  const tk = view.marks || ticks(lo, hi, 5); if (view.fixed) { lo = view.fixed[0]; hi = view.fixed[1] } else { lo = tk[0]; hi = tk[tk.length - 1] }
  const x0 = day(d[0]), x1 = Math.max(x0 + 1, day(d[n - 1])), X = s => (day(s) - x0) / (x1 - x0) * (pw - 14) + 4, Y = v => mt + (hi - v) / (hi - lo || 1) * ph;
  let o = '<svg class="cot-svg" width="' + w + '" height="' + hgt + '" viewBox="0 0 ' + w + ' ' + hgt + '" role="img" tabindex="0" aria-label="' + esc(S.m.t + ': ' + view.t + ' from ' + dMed(d[0]) + ' to ' + dMed(d[n - 1]) + '. Use the arrow keys to read single reports. The same numbers are in the table below.') + '">';
  if (S.view === 'ix') o += '<rect class="zn" x="0" y="' + Y(100) + '" width="' + pw + '" height="' + (Y(90) - Y(100)) + '"/><rect class="zn" x="0" y="' + Y(10) + '" width="' + pw + '" height="' + (Y(0) - Y(10)) + '"/>';
  tk.forEach(v => { const y = Y(v).toFixed(1); o += '<path class="' + (v === 0 && view.zero ? 'z0' : 'gl') + '" d="M0 ' + y + 'H' + pw + '"/><text class="yt" x="' + (pw + 6) + '" y="' + (+y + 4) + '">' + short(v) + '</text>' });
  /* month or year marks */
  const f = new Date(x0 * 864e5), months = (x1 - x0) / 30.4, need = months / (pw / (560 > w ? 58 : 76)), step = [1, 2, 3, 6, 12, 24, 60, 120].find(k => k >= need) || 120;
  let yy = f.getUTCFullYear(), mm = 0, room = -99;
  for (; ;) { const t = Date.UTC(yy, mm, 1) / 864e5; if (t > x1) break; if (t >= x0 && (12 > step || yy % (step / 12) === 0)) { const s = iso(t), x = X(s), jan = mm === 0; if (x - room >= 34 && pw - 16 >= x) { o += '<path class="xt" d="M' + x.toFixed(1) + ' ' + (hgt - mb) + 'v4"/><text class="xl' + (jan && 12 > step ? ' is-y' : '') + '" x="' + x.toFixed(1) + '" y="' + (hgt - 8) + '" text-anchor="' + (14 > x ? 'start' : 'middle') + '">' + (jan || step >= 12 ? yy : fmt(s, { month: 'short' })) + '</text>'; room = x } } if (12 > step) { mm += step; if (mm > 11) { mm -= 12; yy++ } } else yy++ }
  ser.slice().reverse().forEach(s => { let p = '', on = false; s.v.forEach((v, i) => { if (v == null) { on = false; return } if (i && day(d[i]) - day(d[i - 1]) > 45) on = false; p += (on ? 'L' : 'M') + X(d[i]).toFixed(1) + ' ' + Y(v).toFixed(1); on = true }); o += '<path class="ln ' + s.c + (s.dash ? ' is-dash' : '') + '" d="' + p + '"/>'; const e = s.v[n - 1]; if (e != null) o += '<circle class="dt ' + s.c + '" cx="' + X(d[n - 1]).toFixed(1) + '" cy="' + Y(e).toFixed(1) + '" r="4"/>' });
  o += '<g class="cur" hidden><path class="cx" d="M0 ' + mt + 'V' + (hgt - mb) + '"/>' + ser.map(s => '<circle class="dt ' + s.c + '" r="4.5"/>').join('') + '</g></svg><div class="cot-tip" hidden></div>';
  if (none) o += '<p class="cot-none">There is not enough history for a ' + S.years + '-year index yet.</p>';
  box.innerHTML = o;
  G = { d, ser, X, Y, pw, w, sign: view.sign, i: n - 1 };
  q('#cot-lg').innerHTML = ser.map(s => { const e = s.v[n - 1]; return '<li><i class="' + s.c + (s.dash ? ' is-dash' : '') + '"></i>' + esc(s.n) + ' <b>' + (e == null ? 'n/a' : view.sign ? signed(e) : abs(e)) + '</b></li>' }).join('');
}
function point(i) {
  if (!G) return; const n = G.d.length; i = Math.max(0, Math.min(n - 1, i)); G.i = i;
  const g = q('#cot-plot .cur'), tip = q('#cot-plot .cot-tip'), x = G.X(G.d[i]); if (!g) return;
  g.removeAttribute('hidden'); g.firstChild.setAttribute('transform', 'translate(' + x.toFixed(1) + ' 0)');
  [...g.querySelectorAll('circle')].forEach((c, k) => { const v = G.ser[k].v[i]; c.style.display = v == null ? 'none' : ''; if (v != null) { c.setAttribute('cx', x.toFixed(1)); c.setAttribute('cy', G.Y(v).toFixed(1)) } });
  tip.hidden = false; tip.innerHTML = '<b>' + dMed(G.d[i]) + '</b>' + G.ser.map(s => '<span><i class="' + s.c + (s.dash ? ' is-dash' : '') + '"></i>' + esc(s.n) + '<em>' + (s.v[i] == null ? 'n/a' : G.sign ? signed(s.v[i]) : abs(s.v[i])) + '</em></span>').join('');
  const tw = tip.offsetWidth, L = x + 14 + tw > G.pw ? x - 14 - tw : x + 14; tip.style.left = Math.max(0, Math.min(G.w - tw, L)) + 'px';
}
const unpoint = () => { const g = q('#cot-plot .cur'), t = q('#cot-plot .cot-tip'); if (g) g.setAttribute('hidden', ''); if (t) t.hidden = true };
const at = e => { const r = q('#cot-plot').getBoundingClientRect(), x = e.clientX - r.left; let best = 0, o = Infinity; const a = G.d.length; for (let i = 0; a > i; i++) { const k = Math.abs(G.X(G.d[i]) - x); if (o > k) { o = k; best = i } } return best };

/* ---------- tables of the chosen market ---------- */
/* narrow phones: 1.69M instead of 1,686,991 in the markets with millions of contracts */
let tight = false;
const fit = n => { const a = Math.abs(n); return !tight || 1e5 > a ? abs(n) : a >= 1e6 ? (a / 1e6).toFixed(2) + 'M' : Math.round(a / 1e3) + 'K' };
const fits = n => (n > 0 ? '+' : 0 > n ? '\u2212' : '') + fit(n);
const pc = (n, oi) => oi ? Math.round(n / oi * 100) + '%' : '';
function holders() {
  const h = S.h, m = S.m; if (!h) return;
  const n = h.d.length - 1, w = near(h.d, day(h.d[n]) - 7, 2), oi = h.oi[n]; tight = 480 > root.clientWidth && oi >= 1e6;
  const line = (name, sub, l, s, l0, s0, dot) => '<tr><th scope="row">' + (dot ? '<i class="' + dot + '"></i>' : '') + name + '<small>' + sub + '</small></th><td>' + fit(l) + '<small>' + pc(l, oi) + '</small></td><td>' + fit(s) + '<small>' + pc(s, oi) + '</small></td><td class="' + (l - s >= 0 ? 'up' : 'dn') + '">' + fits(l - s) + '</td><td>' + (l0 == null ? 'n/a' : fits(l - s - (l0 - s0))) + '</td></tr>';
  const pick = (a, i) => 0 > i ? null : a[i];
  q('#cot-who').innerHTML = line('Large speculators', 'funds and other big traders without a business hedge', h.nl[n], h.ns[n], pick(h.nl, w), pick(h.ns, w), 'c1') + line('Commercials', 'producers, users and dealers who hedge', h.cl[n], h.cs[n], pick(h.cl, w), pick(h.cs, w), 'c2') + line('Small traders', 'too small to be listed by type', h.rl[n], h.rs[n], pick(h.rl, w), pick(h.rs, w), 'c3');
  const t = h.det, bx = q('#cot-detbox'); bx.hidden = !(t && t.d.length);
  if (t && t.d.length) {
    const e = t.d.length - 1, w2 = near(t.d, day(t.d[e]) - 7, 2);
    q('#cot-det').innerHTML = Object.keys(t.g).map(g => { const v = t.g[g]; return line(WHO[g][0], WHO[g][1], v.l[e], v.s[e], pick(v.l, w2), pick(v.s, w2)) }).join('');
    q('#cot-detn').textContent = (t.kind === 'tff' ? 'The same day in the Traders in Financial Futures report' : 'The same day in the Disaggregated report') + ', which splits the big traders into four groups.';
  }
  const rows = []; for (let i = n; i >= 0 && 12 > rows.length; i--) { const a = h.nl[i] - h.ns[i], b = i ? h.nl[i - 1] - h.ns[i - 1] : null; rows.push('<tr><th scope="row">' + dMed(h.d[i]) + '</th><td>' + fit(h.nl[i]) + '</td><td>' + fit(h.ns[i]) + '</td><td>' + fits(a) + '</td><td>' + (b == null ? '' : fits(a - b)) + '</td><td>' + abs(h.oi[i]) + '</td></tr>') }
  q('#cot-last').innerHTML = rows.join('');
  q('#cot-src').textContent = 'CFTC name: ' + m.x + ', code ' + m.c + (m.u ? '. One contract is ' + m.u : '') + '. ' + abs(h.d.length) + ' reports since ' + dMonth(h.d[0]) + '.';
}
function csv() {
  const h = S.h, t = h.det, head = ['report_date', 'open_interest', 'large_spec_long', 'large_spec_short', 'large_spec_spreading', 'large_spec_net', 'commercial_long', 'commercial_short', 'commercial_net', 'small_long', 'small_short', 'small_net'], gs = t ? Object.keys(t.g) : [], pos = {};
  gs.forEach(g => { const nm = WHO[g][0].toLowerCase().replace(/ /g, '_'); head.push(nm + '_long', nm + '_short', nm + '_spreading') }); if (t) t.d.forEach((d, i) => { pos[d] = i });
  const out = [head.join(',')];
  h.d.forEach((d, i) => { const r = [d, h.oi[i], h.nl[i], h.ns[i], h.np[i], h.nl[i] - h.ns[i], h.cl[i], h.cs[i], h.cl[i] - h.cs[i], h.rl[i], h.rs[i], h.rl[i] - h.rs[i]], j = pos[d]; gs.forEach(g => { const v = t.g[g]; r.push(j == null ? '' : v.l[j], j == null ? '' : v.s[j], j == null || !v.p ? '' : v.p[j]) }); out.push(r.join(',')) });
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([out.join('\r\n') + '\r\n'], { type: 'text/csv' })); a.download = 'cot-report-' + S.m.k.replace(/[^a-z0-9-]/gi, '') + '-' + h.d[h.d.length - 1] + '.csv'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/* ---------- history of one market ---------- */
function build(rows, kind, det) {
  const h = { d: [], det: null }; KEYS.forEach(k => { h[k] = [] });
  rows.map(legacyRow).filter(adds).forEach(r => { const n = h.d.length; if (n && r.d === h.d[n - 1]) return; h.d.push(r.d); KEYS.forEach(k => h[k].push(r[k])) });
  if (kind && det.length) { const t = h.det = { kind, d: [], oi: [], g: {} }; Object.keys(PARTS[kind]).forEach(g => { t.g[g] = { l: [], s: [], p: PARTS[kind][g][2] ? [] : null } }); addDetail(t, det) }
  return h;
}
function addDetail(t, det) { det.forEach(r => { const d = r.d.slice(0, 10); if (t.d.length && t.d[t.d.length - 1] >= d) return; t.d.push(d); t.oi.push(+r.oi); Object.keys(t.g).forEach(g => { const v = t.g[g]; v.l.push(+r[g + '_l'] || 0); v.s.push(+r[g + '_s'] || 0); if (v.p) v.p.push(+r[g + '_p'] || 0) }) }) }
const legacySel = DATE + ' as d,' + KEYS.map(k => COLS[k] + ' as ' + k).join(',');
const askLegacy = (code, since) => soda(LEGACY, { select: legacySel, where: CODE + '=' + quote(code) + (since ? ' and ' + DATE + '>' + quote(since) : ''), order: DATE, limit: 5000 });
const askDetail = (kind, code, since) => soda(DETAIL[kind], { select: DATE + ' as d,open_interest_all as oi,' + colsOf(kind).join(','), where: CODE + '=' + quote(code) + (since ? ' and ' + DATE + '>' + quote(since) : ''), order: DATE, limit: 5000 });
async function fromCFTC(m) {
  const both = Promise.all(['tff', 'dis'].map(k => askDetail(k, m.c).catch(() => [])));
  const rows = await askLegacy(m.c), det = await both, kind = det[0].length ? 'tff' : det[1].length ? 'dis' : '';
  const keep = r => !m.own || r.d.slice(0, 10) >= m.first, use = rows.filter(keep); /* some codes carried another contract in earlier years */
  if (!use.length) throw new Error('no rows');
  return build(use, kind, (det[0].length ? det[0] : det[1]).filter(keep));
}
async function history(m) {
  if (cache[m.k]) return cache[m.k];
  let h = null;
  if (m.own) { try { const j = await getJSON(COPY + m.k + '.json', 9000); if (j && j.legacy && j.legacy.d.length) { h = Object.assign({}, j.legacy, { det: j.detail }) } } catch (e) { h = null } }
  if (h && m.last[0] > h.d[h.d.length - 1]) {
    const e = h.d[h.d.length - 1], k = h.det.kind;
    try {
      const r = await Promise.all([askLegacy(m.c, e), askDetail(k, m.c, e).catch(() => [])]);
      r[0].map(legacyRow).filter(adds).forEach(x => { if (x.d > h.d[h.d.length - 1]) { h.d.push(x.d); KEYS.forEach(c => h[c].push(x[c])) } }); addDetail(h.det, r[1]);
    } catch (x) { h = null }
  }
  if (!h) h = await fromCFTC(m);
  return cache[m.k] = h;
}
/* keep the overview in step with the full history: it is the same data, so this only matters when one of them is newer */
function sync(m, h) {
  const n = h.d.length - 1; if (m.last && m.last[0] > h.d[n]) return;
  m.last = rowOf(h, n); m.prev = rowOf(h, n - 1); m.week = rowOf(h, near(h.d, day(h.d[n]) - 7, 2)); m.first = h.d[0]; m.n = n + 1; m.span = {}; [1, 3, 5, 10].forEach(y => { m.span[y] = spanOf(h, y) });
}
let turn = 0;
async function open(m, move) {
  S.m = m; const t = ++turn; S.h = cache[m.k] || null;
  const sel = q('#cot-sel'); let extra = q('#cot-xo'); if (!m.own) { if (!extra) { extra = document.createElement('option'); extra.id = 'cot-xo'; sel.appendChild(extra) } extra.value = m.k; extra.textContent = m.t } sel.value = m.k;
  qa('#cot-quick button').forEach(b => b.setAttribute('aria-pressed', b.dataset.cm === m.k));
  q('#cot-h').textContent = m.t + ' futures: who is long and who is short'; root.classList.toggle('is-wait', !S.h); q('#cot-err').hidden = true;
  qa('#cot-rows tr').forEach(r => r.classList.toggle('is-on', r.dataset.cm === m.k));
  if (m.last) panel(); else { q('#cot-pl').textContent = 'Large speculators'; q('#cot-net').textContent = '\u2026'; q('#cot-say').textContent = 'Loading ' + m.t + ' from the CFTC.'; ['#cot-trk', '#cot-lo', '#cot-hi', '#cot-ix', '#cot-f1', '#cot-f2', '#cot-f3', '#cot-f4', '#cot-src'].forEach(x => { q(x).textContent = '' }); q('#cot-hint').hidden = q('#cot-late').hidden = true }
  q('#cot-tv').innerHTML = ''; const pb = q('#cot-price'); pb.hidden = !TV[m.k]; pb.setAttribute('aria-expanded', 'false'); pb.textContent = 'Show the price chart';
  if (move) { try { window.history.replaceState(null, '', '#' + m.k) } catch (e) { } const tp = q('.cot-tool').getBoundingClientRect().top; if (0 > tp || tp > innerHeight * .6) q('.cot-tool').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }) }
  if (!S.h && DATA.chart && DATA.chart.k === m.k) { S.h = Object.assign({ det: null, part: true }, DATA.chart); draw(); holders() }
  try {
    const h = await history(m); if (t !== turn) return;
    S.h = h; if (!m.own || !m.last || h.d[h.d.length - 1] >= m.last[0]) sync(m, h);
    root.classList.remove('is-wait'); panel(); draw(); holders(); if (move) q('#cot-live').textContent = m.t + '. ' + q('#cot-say').textContent;
  } catch (e) {
    if (t !== turn) return; root.classList.remove('is-wait');
    if (!S.h) { q('#cot-plot').innerHTML = ''; q('#cot-lg').innerHTML = ''; q('#cot-who').innerHTML = ''; q('#cot-last').innerHTML = ''; q('#cot-detbox').hidden = true }
    q('#cot-err').hidden = false;
  }
}

/* ---------- all markets ---------- */
function spark(v) {
  const p = v.filter(x => x != null); if (2 > p.length) return '';
  const lo = Math.min(0, ...p), hi = Math.max(0, ...p), k = hi - lo || 1, y = n => (2 + (hi - n) / k * 24).toFixed(1); let s = '', on = false;
  v.forEach((n, i) => { if (n == null) { on = false; return } s += (on ? 'L' : 'M') + (i / (v.length - 1) * 104 + 2).toFixed(1) + ' ' + y(n); on = true });
  return '<svg width="112" height="28" viewBox="0 0 112 28" aria-hidden="true"><path class="z0" d="M0 ' + y(0) + 'H112"/><path class="ln c1" d="' + s + '"/></svg>';
}
const flag = i => i >= 90 ? '<em class="cot-flag">Near the high</em>' : 10 >= i ? '<em class="cot-flag">Near the low</em>' : '';
const HIT = { pop: m => m.p, far: m => { const i = calc(m).i; return i >= 90 || 10 >= i }, all: () => true };
function list() {
  let a = markets.slice(); const f = S.find.trim().toLowerCase();
  a = f ? a.filter(m => (m.t + ' ' + m.x + ' ' + m.k + ' ' + (FLIP[m.k] || [])[1] + ' ' + (PAIR[m.k] || '')).toLowerCase().replace(/\//g, '').includes(f.replace(/\//g, ''))) : a.filter(HIT[S.filter] || (m => m.g === S.filter));
  if (S.sort) { const v = m => { const c = calc(m); return S.sort === 'name' ? m.t : S.sort === 'chg' ? (c.chg || 0) / (c.oi || 1) : S.sort === 'chgn' ? c.chg || 0 : c[S.sort] }; a.sort((x, y) => { const p = v(x), r = v(y); return (p > r ? 1 : r > p ? -1 : 0) * S.dir }) }
  q('#cot-rows').innerHTML = a.map(m => { const c = calc(m); return '<tr data-cm="' + m.k + '"' + (m === S.m ? ' class="is-on"' : '') + '><th scope="row"><a href="#' + m.k + '">' + esc(m.t) + '</a></th><td class="w1">' + abs(c.long) + '</td><td class="w1">' + abs(c.short) + '</td><td class="nt">' + signed(c.net) + '</td><td class="ch"><span class="' + (c.chg > 0 ? 'up' : 0 > c.chg ? 'dn' : '') + '">' + (c.chg == null ? 'n/a' : signed(c.chg)) + '</span></td><td class="w2">' + (0 > c.pct ? '\u2212' : '') + Math.abs(c.pct).toFixed(1) + '%</td><td class="tk">' + track(c, S.years) + '</td><td class="ix"><b>' + c.i + '</b>' + flag(c.i) + '</td><td class="w1 sp">' + spark(m.year) + '</td></tr>' }).join('') || '<tr class="is-no"><td colspan="9">None of the ' + markets.length + ' markets above matches. Look in the full CFTC list below.</td></tr>';
  qa('#cot-tabs button').forEach(b => b.setAttribute('aria-pressed', !f && b.dataset.cf === S.filter));
  const far = markets.filter(HIT.far).length; q('#cot-far').textContent = far;
  qa('#cot-all thead th').forEach(t => { const b = q('button', t); if (b) t.setAttribute('aria-sort', b.dataset.cs === S.sort ? S.dir > 0 ? 'ascending' : 'descending' : 'none') });
  qa('.cot-y').forEach(e => { e.textContent = S.years });
}
async function others() {
  const f = S.find.trim().toLowerCase(), bx = q('#cot-more'); if (2 > f.length) { bx.hidden = true; return }
  bx.hidden = false; const ul = q('#cot-morel');
  if (!S.others) { ul.innerHTML = '<li class="is-note">Asking the CFTC for its full list\u2026</li>'; try { S.others = (await soda(LEGACY, { select: CODE + ' as c,' + NAME + ' as x,open_interest_all as oi', where: DATE + '=' + quote(newest()), order: 'open_interest_all DESC', limit: 1000 })) } catch (e) { ul.innerHTML = '<li class="is-note">The CFTC list could not be loaded just now. Type again in a minute.</li>'; return } }
  const mine = {}; markets.forEach(m => { mine[m.c] = 1 }); const now = S.find.trim().toLowerCase();
  const hit = S.others.filter(o => !mine[o.c] && (o.x + ' ' + o.c).toLowerCase().includes(now)).slice(0, 8);
  ul.innerHTML = hit.map(o => '<li><button type="button" data-cc="' + esc(o.c) + '"><b>' + esc(o.x.replace(/ - .*$/, '')) + '</b><span>' + esc(o.x.replace(/^.*? - /, '')) + '</span><em>' + abs(o.oi) + ' open</em></button></li>').join('') || '<li class="is-note">Nothing else in the CFTC list matches \u201c' + esc(S.find.trim()) + '\u201d.</li>';
}
function openOther(c) { const o = S.others.find(x => x.c === c); if (!o) return; const nm = o.x.replace(/ - .*$/, ''), k = 'code-' + c; const m = byKey[k] || (byKey[k] = { k, c, x: o.x, t: nm, g: '', u: '', own: false, first: '', last: null }); open(m, true) }

/* ---------- is there a newer report? ---------- */
const newest = () => markets.reduce((a, m) => m.last[0] > a ? m.last[0] : a, '');
function status(kind, text) { const e = q('#cot-stat'); e.className = 'cot-stat is-' + kind; e.textContent = text }
function dates() {
  const d = newest(); q('#cot-asof').textContent = dMed(d);
  const ny = s => { const t = day(s) * 864e5 + 20.5 * 36e5, h = +new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', hourCycle: 'h23' }).format(t); return t - (h - 15) * 36e5 };
  const soon = RELEASES.filter(s => s && ny(s) > Date.now()), nx = soon[0]; if (!nx) return;
  document.querySelectorAll('.cot-dates').forEach(e => { e.textContent = spell(soon.slice(0, 6)) });
  const t = new Date(ny(nx)), o = { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' };
  q('#cot-next').textContent = fmt(nx, { weekday: 'short', month: 'short', day: 'numeric' });
  const here = t.toLocaleString('en-US', o), there = t.toLocaleString('en-US', Object.assign({ timeZone: 'America/New_York' }, o));
  q('#cot-when').textContent = here === there ? '3:30 PM New York' : '3:30 PM New York, ' + t.toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' }) + ' for you';
}
/* December 30, 2026 and January 4, 6 and 8, 2027 */
function spell(a) {
  const by = []; a.forEach(s => { const k = s.slice(0, 7), l = by[by.length - 1]; if (l && l.k === k) l.d.push(+s.slice(8)); else by.push({ k, s, d: [+s.slice(8)] }) });
  const and = d => d.length > 1 ? d.slice(0, -1).join(', ') + ' and ' + d[d.length - 1] : '' + d[0];
  const p = by.map((m, i) => fmt(m.s, { month: 'long' }) + ' ' + and(m.d) + (by[i + 1] && by[i + 1].k.slice(0, 4) === m.k.slice(0, 4) ? '' : ', ' + m.k.slice(0, 4)));
  return p.length > 2 ? p.slice(0, -1).join('; ') + '; ' + p[p.length - 1] : p.join(' and ');
}
async function check() {
  const have = newest(); let top;
  try { top = (await soda(LEGACY, { select: 'max(' + DATE + ') as d' }))[0].d.slice(0, 10) } catch (e) { status('off', 'The CFTC database did not answer just now. You see the report of ' + dMed(have) + '.'); return }
  if (have >= top) { status('ok', 'Checked with the CFTC just now: this is the newest report.'); return }
  status('new', 'A new report is out. Loading it\u2026');
  try {
    let done = false;
    try { const j = await getJSON(COPY + 'index.json?d=' + top, 8000); if (j.date >= top) { j.markets.forEach(m => { if (byKey[m.k]) Object.assign(byKey[m.k], m) }); if (j.chart) DATA.chart = j.chart; done = true } } catch (e) { done = false }
    if (!done) {
      const codes = '(' + markets.map(m => quote(m.c)).join(',') + ')', NET = COLS.nl + '-' + COLS.ns;
      const jobs = [soda(LEGACY, { select: CODE + ' as c,' + legacySel, where: DATE + '>=' + quote(iso(day(top) - 10)) + ' and ' + CODE + ' in ' + codes, order: DATE, limit: 1000 })].concat([1, 3, 5].map(y => soda(LEGACY, { select: CODE + ' as c,min(' + NET + ') as lo,max(' + NET + ') as hi,count(*) as n', where: DATE + '>=' + quote(back(top, y)) + ' and ' + CODE + ' in ' + codes, group: CODE, limit: 100 })));
      const r = await Promise.all(jobs);
      markets.forEach(m => {
        const rows = r[0].filter(x => x.c === m.c).map(legacyRow).filter(adds); if (!rows.length) return; const days = rows.map(x => x.d), n = rows.length - 1; if (m.last[0] >= days[n]) return;
        const arr = x => x ? [x.d].concat(KEYS.map(k => x[k])) : null, old = m.last; m.last = arr(rows[n]); m.prev = n ? arr(rows[n - 1]) : old; const w = near(days, day(days[n]) - 7, 2); m.week = 0 > w ? null : arr(rows[w]);
        [1, 3, 5].forEach((y, i) => { const s = r[i + 1].find(x => x.c === m.c); if (s) m.span[y] = [+s.lo, +s.hi, +s.n] }); m.year = m.year.slice(day(days[n]) - day(old[0]) >= 5 ? 1 : 0, day(days[n]) - day(old[0]) >= 5 ? undefined : -1).concat(m.last[2] - m.last[3]);
      });
    }
    Object.keys(cache).forEach(k => { delete cache[k] }); dates(); list(); open(S.m); status('ok', 'New report loaded from the CFTC just now: positions of ' + dMed(newest()) + '.');
  } catch (e) { status('off', 'The CFTC has a report of ' + dMed(top) + ', but it could not be loaded just now. You see the one of ' + dMed(have) + '.') }
}

/* ---------- controls ---------- */
const press = (sel, key, val) => qa(sel + ' button').forEach(b => b.setAttribute('aria-pressed', b.dataset['c' + key] === val));
q('#cot-sel').addEventListener('change', e => open(byKey[e.target.value], true));
q('#cot-quick').addEventListener('click', e => { const b = e.target.closest('button'); if (b) open(byKey[b.dataset.cm], true) });
q('#cot-view').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; S.view = b.dataset.cv; press('#cot-view', 'v', S.view); draw() });
q('#cot-range').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; S.range = b.dataset.cr; press('#cot-range', 'r', S.range); draw() });
qa('.cot-yrs').forEach(s => s.addEventListener('change', () => { S.years = +s.value; qa('.cot-yrs').forEach(x => { x.value = s.value }); if (S.m.last) panel(); draw(); list() }));
q('#cot-rm').addEventListener('click', e => { const o = q('#cot-intro').classList.toggle('is-open'); e.currentTarget.setAttribute('aria-expanded', o); e.currentTarget.textContent = o ? 'Show less' : 'Read more' });
const plot = q('#cot-plot');
plot.addEventListener('pointermove', e => { if (G) point(at(e)) });
plot.addEventListener('pointerdown', e => { if (G) point(at(e)) });
plot.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') unpoint() });
plot.addEventListener('keydown', e => { const k = { ArrowLeft: -1, ArrowRight: 1, PageUp: -13, PageDown: 13, Home: -1e6, End: 1e6 }[e.key]; if (e.key === 'Escape') unpoint(); if (!k || !G) return; e.preventDefault(); point(G.i + k); q('#cot-live').textContent = dMed(G.d[G.i]) + ': ' + G.ser.map(s => s.n + ' ' + (s.v[G.i] == null ? 'n/a' : G.sign ? signed(s.v[G.i]) : abs(s.v[G.i]))).join(', ') });
document.addEventListener('pointerdown', e => { if (!plot.contains(e.target)) unpoint() });
q('#cot-csv').addEventListener('click', () => { if (S.h && !S.h.part) csv(); else history(S.m).then(h => { S.h = h; csv() }, () => { q('#cot-err').hidden = false }) });
q('#cot-link').addEventListener('click', e => { const b = e.currentTarget, u = location.origin + location.pathname + '#' + S.m.k, ok = () => { b.textContent = 'Link copied'; setTimeout(() => { b.textContent = 'Copy link' }, 1800) }; if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(u).then(ok, () => prompt('Copy this link', u)); else prompt('Copy this link', u) });
q('#cot-price').addEventListener('click', e => {
  const b = e.currentTarget, bx = q('#cot-tv'), on = b.getAttribute('aria-expanded') === 'true'; b.setAttribute('aria-expanded', !on); b.textContent = on ? 'Show the price chart' : 'Hide the price chart'; if (on) { bx.innerHTML = ''; return }
  if (!q('script[data-cot-tv]', document)) { const s = document.createElement('script'); s.type = 'module'; s.dataset.cotTv = '1'; s.src = 'https://widgets.tradingview-widget.com/w/en/tv-advanced-chart.js'; document.head.appendChild(s) }
  const el = document.createElement('tv-advanced-chart'); el.setAttribute('symbol', TV[S.m.k]); el.setAttribute('interval', 'W'); el.setAttribute('theme', document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'); el.setAttribute('data-auto-theme', ''); bx.appendChild(el);
  const p = document.createElement('p'), t = TV[S.m.k]; p.className = 'cot-note';
  p.innerHTML = (S.m.g === 'rates' ? 'Weekly chart of the yield. It falls when the futures price rises.' : 'Weekly price chart of ' + t.split(':')[1] + '. The futures price can differ a little.' + (FLIP[S.m.k] ? ' The pair is written the other way round: it falls when the futures contract rises.' : '')) + ' <a href="https://www.tradingview.com/chart/?symbol=' + encodeURIComponent(t) + '" target="_blank" rel="noopener nofollow">Open it on TradingView</a>'; bx.appendChild(p);
});
q('#cot-again').addEventListener('click', () => open(S.m));
q('#cot-tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; S.filter = b.dataset.cf; S.find = ''; q('#cot-find').value = ''; q('#cot-more').hidden = true; list() });
q('#cot-all thead').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (S.sort === b.dataset.cs) S.dir = -S.dir; else { S.sort = b.dataset.cs; S.dir = S.sort === 'name' ? 1 : -1 } list() });
q('#cot-sort').addEventListener('change', e => { const v = e.target.value; S.sort = v.replace(/[+-]$/, ''); S.dir = v.endsWith('+') ? 1 : -1; list() });
q('#cot-rows').addEventListener('click', e => { const r = e.target.closest('tr[data-cm]'); if (!r) return; e.preventDefault(); open(byKey[r.dataset.cm], true) });
let wait; q('#cot-find').addEventListener('input', e => { S.find = e.target.value; list(); clearTimeout(wait); wait = setTimeout(others, 350) });
q('#cot-morel').addEventListener('click', e => { const b = e.target.closest('button'); if (b) openOther(b.dataset.cc) });
const fromHash = () => { const k = decodeURIComponent(location.hash.slice(1)); return byKey[k] };
window.addEventListener('hashchange', () => { const m = fromHash(); if (m && m !== S.m) open(m, true) });
let rw = 0; const re = () => { const w = plot.clientWidth; if (w && w !== rw) { rw = w; if (S.h) { draw(); holders() } } }; if (window.ResizeObserver) new ResizeObserver(re).observe(plot); else window.addEventListener('resize', re);

/* ---------- start ---------- */
const POP = 'gold silver copper us-dollar-index euro british-pound japanese-yen canadian-dollar australian-dollar bitcoin ether sp-500 nasdaq-100 dow-jones vix crude-oil natural-gas us-10-year-note'.split(' '); markets.forEach(m => { m.p = POP.includes(m.k) });
root.classList.add('is-js'); dates(); list(); const first = fromHash(); open(first || S.m, !!first); check();
window.__cot = { S, markets, calc, rolling, spanOf, near, back, idx, history, byKey };
})();
