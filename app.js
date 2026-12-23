/* Orlando Community Dashboard: unofficial prototype. No build step, no network calls after load. */
(function () {
  "use strict";
  var D = window.ORL_DATA, I = window.ORL_I18N, CL = window.ORL_CLOSURES || null, EV = window.ORL_EVENTS || null;
  var MIN_N = 10;
  var KEY = "orlDash.v1";
  var view = document.getElementById("view");
  var live = document.getElementById("live");

  /* ---------- storage (device only) ---------- */
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  var store = load();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* storage blocked: app still works for this visit */ } }
  store.ratings = store.ratings || {}; store.comments = store.comments || {}; store.checkin = store.checkin || {}; store.visits = store.visits || {};

  /* ---------- i18n ---------- */
  var lang = store.lang || "en";
  var LOCALE = { en: "en-US", es: "es-US", pt: "pt-BR", ht: "en-US" };
  function t(k, v) {
    var s = (I[lang] && I[lang][k]) || I.en[k];
    if (s == null) return k;
    return s.replace(/\{(\w+)\}/g, function (_, n) { return v && v[n] != null ? v[n] : ""; });
  }
  function num(x, d) { return new Intl.NumberFormat(LOCALE[lang], { maximumFractionDigits: d == null ? 0 : d }).format(x); }
  function monthName(ym, long) { var p = ym.split("-"); var arr = t(long ? "monthsLong" : "monthsShort").split(","); return arr[+p[1] - 1] + " " + p[0]; }
  function dateStr(iso) { var p = iso.split("-"); return t("dateFmt", { d: +p[2], m: t("monthsLong").split(",")[+p[1] - 1], y: p[0] }); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function announce(msg) { live.textContent = ""; setTimeout(function () { live.textContent = msg; }, 60); }
  var NOW = new Date();
  var MONTH = NOW.getFullYear() + "-" + String(NOW.getMonth() + 1).padStart(2, "0");

  /* ---------- icons (shape carries meaning, never colour alone) ---------- */
  var ICON = {
    good: '<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2"/><path d="m7 12.5 3.2 3.2L17 9" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    bad: '<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="M12 2.8 1.8 20.5h20.4L12 2.8z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 9.5v5M12 17.3v.2" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
    same: '<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2"/><path d="M7.5 10h9M7.5 14h9" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
    nogoal: '<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2"/><path d="M7.5 12h9" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
    few: '<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="3 3"/></svg>',
    flask: '<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="M9 3h6M10 3v6L4.5 19a1.5 1.5 0 0 0 1.3 2h12.4a1.5 1.5 0 0 0 1.3-2L14 9V3" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
    db: '<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><ellipse cx="12" cy="5.5" rx="8" ry="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4 5.5v13c0 1.7 3.6 3 8 3s8-1.3 8-3v-13M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
    split: '<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="M4 12h6l4-6h6M14 18l-4-6M17 3l3 3-3 3M17 15l3 3-3 3M14 18h6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    pin: '<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="9.5" r="2.5" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
    bulb: '<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
    err: '<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 7v6M12 16.5v.2" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>'
  };
  /* line icons drawn for this prototype; always shown beside words, hidden from screen readers */
  function svgI(d) { return '<svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + d + "</svg>"; }
  var FACE = '<circle cx="12" cy="12" r="9.5"/><path d="M9 9.5h.01M15 9.5h.01"/>';
  [
    ["chev", '<path d="m9 6 6 6-6 6"/>'],
    ["tabServices", '<path d="M3 21h18M5 21V7l7-4 7 4v14M10 21v-4h4v4M9 9h.01M12 9h.01M15 9h.01M9 13h.01M12 13h.01M15 13h.01"/>'],
    ["tabLife", '<path d="M3 11 12 3l9 8M5 9.5V21h14V9.5"/><path d="M12 18s-3.2-1.9-3.2-4a1.7 1.7 0 0 1 3.2-.8 1.7 1.7 0 0 1 3.2.8c0 2.1-3.2 4-3.2 4z"/>'],
    ["tabVoice", '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/>'],
    ["chart", '<path d="M4 20h16M7 16v-5M12 16V6M17 16v-8"/>'],
    ["users", '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>'],
    ["calendar", '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'],
    ["fGood", FACE + '<path d="M8 14.5a5 5 0 0 0 8 0"/>'],
    ["fMixed", FACE + '<path d="M8.5 15h7"/>'],
    ["fPoor", FACE + '<path d="M8 16.5a5 5 0 0 1 8 0"/>'],
    ["fNone", '<circle cx="12" cy="12" r="9.5"/><path d="m5.3 5.3 13.4 13.4"/>'],
    ["pencil", '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4zM13.5 6.5l4 4"/>'],
    ["ext", '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>'],
    ["progress", '<circle cx="12" cy="12" r="9.5"/><path d="M12 2.5a9.5 9.5 0 0 1 0 19z" fill="currentColor"/>'],
    ["building", '<path d="M4 21h16M6 21V4h12v17M9.5 8h1M13.5 8h1M9.5 12h1M13.5 12h1M10.5 21v-4h3v4"/>'],
    ["share", '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="m8.2 10.8 7.6-3.6M8.2 13.2l7.6 3.6"/>'],
    ["lock", '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>'],
    ["person", '<circle cx="12" cy="8" r="4"/><path d="M4.5 21a7.5 7.5 0 0 1 15 0"/>'],
    ["tabClosures", '<rect x="3" y="7" width="18" height="6" rx="1"/><path d="m7.5 7-3 6M12.5 7l-3 6M17.5 7l-3 6M6 13v7M18 13v7"/>'],
    ["k_construction", '<path d="M9.5 4h5l4.5 16H5z"/><path d="M8.2 10.5h7.6M7 15.5h10M3 20h18"/>'],
    ["k_event", '<path d="M5 21V4M5 4h12l-2.5 4.5L17 13H5"/>'],
    ["k_advisory", '<path d="M12 2.8 1.8 20.5h20.4z"/><path d="M12 9.5v5M12 17.3v.2"/>'],
    ["detour", '<path d="M5 20v-6a4 4 0 0 1 4-4h10M15 6l4 4-4 4"/>'],
    ["map", '<path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>'],
    ["s_code", '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 10h6M9 14h6M9 18h3"/>'],
    ["s_permits", '<path d="M13 21H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h8l5 5v3M14 3v5h5"/><circle cx="17" cy="15.5" r="3"/><path d="m15.5 18-.5 3.5 2-1 2 1-.5-3.5"/>'],
    ["s_traffic", '<rect x="8" y="2.5" width="8" height="19" rx="3"/><circle cx="12" cy="7" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="12" cy="17" r="1.4"/>'],
    ["s_trash", '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13M9 7V4h6v3"/>'],
    ["s_potholes", '<path d="M8 3 4 21M16 3l4 18M12 4v2M12 10v3M12 17v3"/>'],
    ["s_parks", '<path d="M12 22v-6"/><path d="M12 2 6.5 9.5h3L5 16h14l-4.5-6.5h3z"/>'],
    ["s_fire", '<path d="M12 21c-3.9 0-7-2.6-7-6.5 0-3.5 3-5.5 3.5-9 2 1.2 3 3 3 5 1-1 1.5-2.3 1.5-4 3 2 6 5 6 8 0 3.9-3.1 6.5-7 6.5z"/>'],
    ["s_housing", '<path d="M3 11 12 3l9 8M5 9.5V21h14V9.5"/><path d="M14 12.3h-2.8a1.3 1.3 0 0 0 0 2.6h1.6a1.3 1.3 0 0 1 0 2.6H10M12 11v1.3M12 17.5v1.3"/>'],
    ["s_satisfaction", '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3l-5.5 2.9 1-6.2L3 9.6l6.2-.9z"/>'],
    ["s_safety", '<path d="M12 3 4.5 6v5.5c0 4.5 3.2 8.2 7.5 9.5 4.3-1.3 7.5-5 7.5-9.5V6z"/><path d="m9 12 2.2 2.2L15.5 10"/>'],
    ["s_business", '<path d="M4 10v10h16V10M3 7l1.5-4h15L21 7a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z"/><path d="M10 20v-5h4v5"/>'],
    ["s_environment", '<path d="M5 19C5 11 10 5 20 5c0 10-6 15-13 14"/><path d="m5 19 8-8"/>']
  ].forEach(function (x) { ICON[x[0]] = svgI(x[1]); });
  var STEP_ICON = { notStarted: "nogoal", inProgress: "progress", done: "good", missed: "bad" };
  var RATE_ICON = { good: "fGood", mixed: "fMixed", poor: "fPoor", none: "fNone" };
  // markers for comparison rows: each has a distinct shape
  var MARK = {
    nb: '<circle cx="8" cy="8" r="6.5" fill="#003087"/>',
    city: '<rect x="2" y="2" width="12" height="12" fill="#fff" stroke="#1a1a1a" stroke-width="2"/>',
    a: '<path d="M8 1.5 15 14.5H1z" fill="#ffb81c" stroke="#1a1a1a" stroke-width="1.5"/>',
    b: '<path d="M8 1 15 8 8 15 1 8z" fill="#fff" stroke="#003087" stroke-width="2"/>',
    c: '<path d="M8 14.5 1 1.5h14z" fill="#1a1a1a"/>',
    d: '<path d="M6 1h4v5h5v4h-5v5H6v-5H1V6h5z" fill="#4a4a4a"/>'
  };
  function mark(k) { return '<svg class="mk-ico ico" aria-hidden="true" viewBox="0 0 16 16">' + MARK[k] + "</svg>"; }

  /* ---------- deterministic sample data (clearly labelled in UI) ---------- */
  function rnd(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 10000) / 10000; }
  var SERVICES = [
    { id: "code", kind: "real", lowerBetter: true, unit: "days" },
    { id: "permits", kind: "real", lowerBetter: true, unit: "days" },
    { id: "traffic", kind: "citywide" },
    { id: "trash", kind: "sample", unit: "pct", goal: 95, base: 93, eff: 1 },
    { id: "potholes", kind: "sample", unit: "pct", goal: 85, base: 81, eff: 8 },
    { id: "parks", kind: "sample", unit: "pct", goal: 80, base: 82, eff: 3 },
    { id: "fire", kind: "sample", unit: "pct", goal: 90, base: 88, eff: 1 },
    { id: "housing", kind: "sample", unit: "count", goal: null, base: 18, eff: 0 }
  ];
  var OUTCOMES = [
    { id: "satisfaction", kind: "sample", unit: "pct", base: 68, vsCity: true, eff: 3 },
    { id: "safety", kind: "sample", unit: "pct", base: 61, vsCity: true, eff: 9 },
    { id: "business", kind: "sample", unit: "pct", base: 54, vsCity: true, eff: 2 },
    { id: "environment", kind: "sample", unit: "pct", base: 64, vsCity: true, eff: 7 }
  ];
  var INC_EFFECT = { low: -0.6, mid: 0, high: 0.4 };
  function sampleVal(svc, nb) {
    var g = (D.demo[nb] || {}).incomeGroup, r = rnd(nb + "|" + svc.id);
    if (svc.unit === "count") return Math.round(svc.base * 2 * r);
    var v = svc.base + (r - 0.5) * 12 + (INC_EFFECT[g] || 0) * svc.eff;
    return Math.max(20, Math.min(100, Math.round(v)));
  }
  var sampleCache = {};
  function sampleAgg(svc) {
    if (sampleCache[svc.id]) return sampleCache[svc.id];
    var all = [], inc = {}, race = {};
    D.neighborhoods.forEach(function (n) {
      var v = sampleVal(svc, n), d = D.demo[n] || {};
      all.push(v);
      if (d.incomeGroup) (inc[d.incomeGroup] = inc[d.incomeGroup] || []).push(v);
      if (d.race) (race[d.race] = race[d.race] || []).push(v);
    });
    function mean(a) { return Math.round(a.reduce(function (x, y) { return x + y; }, 0) / a.length); }
    function grp(o) { var r = {}; Object.keys(o).forEach(function (k) { r[k] = { n: o[k].length * 25, value: mean(o[k]) }; }); return r; }
    return (sampleCache[svc.id] = { city: mean(all), income: grp(inc), race: grp(race) });
  }

  /* ---------- status logic ---------- */
  function metricFor(svc, nb) {
    if (svc.kind === "real") {
      var m = D.metrics[svc.id], v = (m.nb[nb] || {});
      return { value: v.value, n: v.n || 0, prev: v.prev, trend: v.trend, city: m.city.value, groups: { income: m.income, race: m.race } };
    }
    if (svc.kind === "citywide") return { value: 114, city: 114 };
    var a = sampleAgg(svc);
    return { value: sampleVal(svc, nb), city: a.city, groups: { income: a.income, race: a.race } };
  }
  function statusFor(svc, m) {
    if (svc.kind === "citywide") return { k: "bad", label: t("stBehind") };
    if (m.value == null) return { k: "neutral", icon: "few", label: t("stFew") };
    if (svc.lowerBetter) {
      if (m.value >= m.city * 1.1 && m.value - m.city >= 1) return { k: "bad", label: t("stSlower") };
      if (m.value <= m.city * 0.9 && m.city - m.value >= 1) return { k: "good", label: t("stFaster") };
      return { k: "neutral", icon: "same", label: t("stSame") };
    }
    if (svc.vsCity) {
      if (m.value - m.city >= 5) return { k: "good", label: t("stBetter") };
      if (m.city - m.value >= 5) return { k: "bad", label: t("stWorse") };
      return { k: "neutral", icon: "same", label: t("stSame") };
    }
    if (svc.goal == null) return { k: "neutral", icon: "nogoal", label: t("stNoGoal") };
    return m.value >= svc.goal ? { k: "good", label: t("stMeeting") } : { k: "bad", label: t("stBehind") };
  }
  function fmtVal(svc, v) {
    if (v == null) return t("tooFew");
    if (svc.unit === "days") return t("daysN", { n: num(v, 1) });
    if (svc.unit === "pct") return num(v) + "%";
    return num(v);
  }

  /* ---------- equity ---------- */
  var GROUPS = { income: ["low", "mid", "high"], race: ["bnh", "hisp", "wnh", "mixed"] };
  var GMARK = { low: "a", mid: "b", high: "c", bnh: "a", hisp: "b", wnh: "c", mixed: "d" };
  function gapInfo(svc, m, mode) {
    if (!m.groups) return null;
    var g = m.groups[mode], ok = GROUPS[mode].filter(function (k) { return g[k] && g[k].value != null && g[k].n >= MIN_N; });
    if (ok.length < 2) return null;
    var lb = svc.lowerBetter;
    ok.sort(function (a, b) { return lb ? g[b].value - g[a].value : g[a].value - g[b].value; }); // worst first
    var w = ok[0], b = ok[ok.length - 1], wv = g[w].value, bv = g[b].value;
    var large, text, short;
    if (svc.unit === "days") {
      var pct = bv > 0 ? Math.round((wv - bv) / bv * 100) : 0;
      large = pct >= 25 && wv - bv >= 1;
      text = wv === bv ? t("gapNone") : t("gapLonger", { worse: t("g_" + w), best: t("g_" + b), wv: num(wv, 1), bv: num(bv, 1), pct: pct });
      short = wv === bv ? t("gapShortNone") : t("gapShortDays", { worse: t("g_" + w), pct: pct });
    } else {
      var pts = Math.round(bv - wv);
      large = svc.unit === "pct" ? pts >= 5 : (bv - wv) / Math.max(bv, 1) >= 0.25;
      text = pts === 0 ? t("gapNone") : t(svc.unit === "pct" ? "gapLowerPct" : "gapLowerCount", { worse: t("g_" + w), best: t("g_" + b), wv: fmtVal(svc, wv), bv: fmtVal(svc, bv), pts: pts });
      short = pts === 0 ? t("gapShortNone") : t(svc.unit === "pct" ? (pts === 1 ? "gapShortPct1" : "gapShortPct") : "gapShortCount", { worse: t("g_" + w), pts: pts });
    }
    return { large: large, text: text, short: short };
  }
  function niceMax(x) { if (x <= 0) return 1; var e = Math.pow(10, Math.floor(Math.log10(x))), f = x / e; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * e; }
  function equityBlock(svc, m, nb, mode) {
    if (svc.kind === "citywide") return '<div class="sub"><p class="muted">' + ICON.nogoal + " " + t("eqNoNb") + "</p></div>";
    var d = D.demo[nb] || {};
    var rows = [{ label: t("thisNb") + " (" + esc(nb) + ")", v: m.value, me: true }];
    GROUPS[mode].forEach(function (k) {
      var g = m.groups[mode][k];
      var mine = (mode === "income" ? d.incomeGroup : d.race) === k;
      if (g) rows.push({ label: t("g_" + k) + (mine ? " " + t("inThisGroup") : ""), v: g.n >= MIN_N ? g.value : null });
    });
    rows.push({ label: t("citywide"), v: m.city });
    var max = svc.unit === "pct" ? 100 : niceMax(Math.max.apply(null, rows.map(function (r) { return r.v || 0; })) * 1.1);
    var cap = t(mode === "income" ? "eqCapIncome" : "eqCapRace", { svc: t("s_" + svc.id) });
    var html = '<div class="sub"><table class="eq2" role="table"><caption>' + cap + '</caption><thead class="sr-only"><tr><th scope="col">' + t("group") + '</th><th scope="col">' + t("value") + "</th></tr></thead><tbody>";
    rows.forEach(function (r) {
      html += '<tr role="row"' + (r.me ? ' class="me"' : "") + '><th scope="row" role="rowheader">' + (r.me ? ICON.pin + " " : "") + r.label + '</th><td role="cell"><span class="bar-cell"><span class="bar-track" aria-hidden="true">' +
        (r.v != null ? '<span class="bar-fill" style="width:' + Math.min(100, r.v / max * 100).toFixed(1) + '%"></span>' : "") +
        '</span><span class="bar-val">' + fmtVal(svc, r.v) + "</span></span></td></tr>";
    });
    var tick = function (v) { return svc.unit === "pct" ? num(v) + "%" : num(v, 1); };
    html += '</tbody></table><div class="bar-scale" aria-hidden="true"><span style="left:0">' + tick(0) + '</span><span style="left:50%">' + tick(max / 2) + '</span><span style="left:100%">' + (svc.unit === "days" ? t("daysN", { n: num(max, 1) }) : tick(max)) + "</span></div>";
    var gi = gapInfo(svc, m, mode);
    if (gi) html += '<p class="gap-text">' + (gi.large ? ICON.bad + " " + t("largeGap") + " " : "") + esc(gi.text) + "</p>";
    html += '<p class="caveat">' + t("caveat") + (d.uncertain ? " " + t("uncertainNb") : "") + "</p></div>";
    return html;
  }

  /* ---------- card ---------- */
  var STEP_STATES = ["notStarted", "inProgress", "done", "missed"];
  function nextStep(svc, nb) {
    var r = rnd(nb + "|step|" + svc.id), due = ["2027-01", "2027-02", "2027-03", "2027-04", "2027-06"][Math.floor(r * 5)];
    return { state: STEP_STATES[Math.floor(rnd(svc.id + nb) * 4)], due: due };
  }
  function neighborsSay(svc, nb, st) {
    var r = rnd(nb + "|say|" + svc.id), n = 4 + Math.floor(r * 95);
    var poor = st.k === "bad" ? 0.45 : st.k === "good" ? 0.15 : 0.28;
    poor = Math.max(0.05, Math.min(0.7, poor + (rnd(svc.id + "|" + nb) - 0.5) * 0.2));
    var good = Math.max(0.1, (1 - poor) * (0.45 + r * 0.25)), mixed = 1 - poor - good;
    return { n: n, good: Math.round(good * 100), mixed: Math.round(mixed * 100), poor: 100 - Math.round(good * 100) - Math.round(mixed * 100), theme: t("theme_" + svc.id + "_" + (Math.floor(r * 2))) };
  }
  function sparkline(svc, m) {
    var pts = m.trend || [], vals = pts.filter(function (v) { return v != null; });
    if (vals.length < 2) return "<p class=\"muted small\">" + t("trendFew") + "</p>";
    var max = Math.max.apply(null, vals) * 1.1, W = 240, H = 42, step = W / (pts.length - 1), d = "", dots = "";
    pts.forEach(function (v, i) {
      if (v == null) return;
      var x = (i * step).toFixed(1), y = (H - 4 - (v / max) * (H - 8)).toFixed(1);
      d += (d ? "L" : "M") + x + " " + y; dots += '<circle cx="' + x + '" cy="' + y + '" r="2.5" fill="#003087"/>';
    });
    var rows = D.months.map(function (mo, i) { return "<tr><th scope=\"row\">" + monthName(mo) + "</th><td>" + (pts[i] == null ? t("tooFewShort") : fmtVal(svc, pts[i])) + "</td></tr>"; }).join("");
    return '<svg class="spark" viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none" role="img" aria-label="' + esc(t("trendAlt", { svc: t("s_" + svc.id) })) + '"><path d="' + d + '" fill="none" stroke="#003087" stroke-width="2"/>' + dots + "</svg>" +
      '<table class="tbl"><caption class="sr-only">' + t("trendCap", { svc: t("s_" + svc.id) }) + "</caption><thead><tr><th scope=\"col\">" + t("month") + '</th><th scope="col" style="text-align:right">' + t("typicalDays") + "</th></tr></thead><tbody>" + rows + "</tbody></table>";
  }
  function sourceLine(svc) {
    if (svc.kind === "sample") return '<p class="source">' + ICON.flask + " " + t("sampleSource") + "</p>";
    var s = svc.kind === "citywide" ? D.sources.vz : D.sources[svc.id];
    var upd = svc.kind === "citywide" ? t("vzDate") : dateStr(s.updated);
    return '<p class="source">' + ICON.db + " " + t("sourceLbl") + ' <a href="' + s.url + '">' + esc(t("src_" + (svc.kind === "citywide" ? "vz" : svc.id))) + "</a>, " + t("updated", { d: upd }) + "</p>";
  }
  /* ---------- service row: a summary button that opens a wide detail panel ---------- */
  var openRows = {};
  function cap1(x) { return x.charAt(0).toUpperCase() + x.slice(1); }
  function lbl(icon, text, sample) {
    return '<h4 class="box-h">' + ICON[icon] + " <span>" + text + "</span>" + (sample ? ' <span class="tag-sample">' + ICON.flask + " " + t("sampleTag") + "</span>" : "") + "</h4>";
  }
  function gapFlag(svc, m, mode) {
    if (!m.groups) return null;
    if (mode !== "area") { var g = gapInfo(svc, m, mode); return g && g.large ? mode : null; }
    var gi = gapInfo(svc, m, "income"), gr = gapInfo(svc, m, "race");
    return gi && gi.large ? "income" : gr && gr.large ? "race" : null;
  }
  function card(svc, nb, mode) {
    var m = metricFor(svc, nb), st = statusFor(svc, m), sample = svc.kind === "sample";
    var id = "c-" + svc.id, open = !!openRows[svc.id];
    var ns = neighborsSay(svc, nb, st), ns2 = nextStep(svc, nb), flag = gapFlag(svc, m, mode);
    var top = ns.n < MIN_N ? ICON.few + " " + t("tooFewShort") :
      (function () { var k = ns.poor >= ns.mixed && ns.poor >= ns.good ? "poor" : ns.mixed >= ns.good ? "mixed" : "good"; return ICON[RATE_ICON[k]] + " " + t("r" + cap1(k)) + " " + ns[k] + "%"; })();
    var h = '<section class="svc-row' + (sample ? " is-sample" : "") + (open ? " is-open" : "") + '" id="' + id + '">';
    h += '<h3 class="row-h"><button type="button" class="row-btn" id="' + id + '-btn" aria-expanded="' + open + '" aria-controls="' + id + '-body" data-row="' + svc.id + '">' +
      '<span class="row-chev">' + ICON.chev + "</span>" +
      '<span class="row-name"><span class="row-title">' + ICON["s_" + svc.id] + "<span>" + t("s_" + svc.id) + "</span></span>" +
      '<span class="row-tags">' + (sample ? '<span class="tag-sample">' + ICON.flask + " " + t("sampleTag") + "</span>" : '<span class="tag-real">' + ICON.db + " " + t("realTag") + "</span>") +
      (flag && mode === "area" ? '<span class="row-flag">' + ICON.split + " " + t(flag === "income" ? "nudgeIncome" : "nudgeRace") + "</span>" : "") + "</span></span>" +
      (mode === "area" ? '<span class="row-cell"><span class="rl">' + t("colDoing") + ': </span><span class="status ' + st.k + '">' + ICON[st.icon || st.k] + " " + st.label + "</span></span>" : cmpCell(svc, m, mode)) +
      '<span class="row-cell"><span class="rl">' + t("neighborsSay") + ': </span><span class="row-val">' + top + "</span></span>" +
      '<span class="row-cell"><span class="rl">' + t("nextStep") + ': </span><span class="row-val">' + ICON[STEP_ICON[ns2.state]] + " " + t("step_" + ns2.state) + "</span></span>" +
      "</button></h3>";
    h += '<div class="row-body" id="' + id + '-body"' + (open ? "" : " hidden") + '><div class="boxes">';
    // how it's doing
    h += '<div class="box">' + lbl("chart", t("colDoing")) + '<p class="status ' + st.k + '">' + ICON[st.icon || st.k] + " " + st.label + "</p>";
    if (svc.kind === "citywide") h += '<p class="big">' + t("trafficBig") + '</p><p class="compare">' + t("trafficCompare") + "</p>";
    else {
      h += '<p class="big">' + t("m_" + svc.id, { v: fmtVal(svc, m.value) }) + "</p>";
      var cmp = svc.goal != null && !svc.vsCity ? t("cmpGoal", { g: fmtVal(svc, svc.goal) }) : t("cmpCity", { c: fmtVal(svc, m.city) });
      if (svc.kind === "real" && m.prev != null) cmp += " " + t("lastYear", { p: fmtVal(svc, m.prev) });
      h += '<p class="compare">' + cmp + "</p>";
    }
    h += sourceLine(svc);
    if (mode === "area" && flag) h += '<p class="nudge">' + ICON.split + " <span>" + t(flag === "income" ? "nudgeIncome" : "nudgeRace") + '</span> <button type="button" class="btn-link" data-nudge="' + flag + '" data-card="' + id + '" aria-label="' + esc(t("nudgeView") + ": " + t(flag === "income" ? "nudgeIncome" : "nudgeRace") + ", " + t("s_" + svc.id)) + '">' + t("nudgeView") + "</button></p>";
    if (svc.kind === "real") h += "<details><summary>" + t("aboutNumber") + '</summary><p class="small">' + t("def_" + svc.id, { start: dateStr(D.window.start), end: dateStr(D.window.end) }) + "</p>" + sparkline(svc, m) + "</details>";
    if (svc.kind === "citywide") h += "<details><summary>" + t("aboutNumber") + '</summary><p class="small">' + t("def_traffic") + "</p></details>";
    h += "</div>";
    // neighbors say
    h += '<div class="box">' + lbl("users", t("neighborsSay"), true);
    if (ns.n < MIN_N) h += '<p class="muted">' + ICON.few + " " + t("notEnough", { n: MIN_N }) + "</p>";
    else h += '<div class="stack-bar" aria-hidden="true"><span class="sb-good" style="width:' + ns.good + '%"></span><span class="sb-mixed" style="width:' + ns.mixed + '%"></span><span class="sb-poor" style="width:' + ns.poor + '%"></span></div>' +
      '<ul class="legend-row">' + [["good", "sb-good"], ["mixed", "sb-mixed"], ["poor", "sb-poor"]].map(function (x) {
        return '<li><span class="sw ' + x[1] + '" aria-hidden="true"></span>' + ICON[RATE_ICON[x[0]]] + " " + t("r" + cap1(x[0])) + " " + ns[x[0]] + "%</li>";
      }).join("") + "</ul>" +
      '<p class="small">' + t("topTheme", { th: ns.theme }) + " " + t("responses", { n: ns.n }) + "</p>";
    h += "</div>";
    // next step
    h += '<div class="box">' + lbl("calendar", t("nextStep")) + '<p><span class="tag-sample">' + ICON.flask + " " + t("sampleFollow") + "</span></p>" +
      '<p class="pill-status">' + ICON[STEP_ICON[ns2.state]] + " " + t("step_" + ns2.state) + "</p>" +
      "<p>" + t("act_" + svc.id) + "</p><p class=\"small\">" + ICON.building + " " + t("owner", { d: t("dept_" + svc.id) }) + "</p><p class=\"small\">" + ICON.calendar + " " + t("due", { d: monthName(ns2.due, true) }) + "</p></div>";
    h += "</div>";
    if (mode !== "area") h += '<div class="box box-wide">' + equityBlock(svc, m, nb, mode) + "</div>";
    // rating + comment
    var rk = nb + "|" + svc.id + "|" + MONTH, mine = store.ratings[rk];
    h += '<div class="rate"><fieldset><legend id="' + id + '-q">' + t("rateQ", { svc: t("s_" + svc.id).toLowerCase() }) + '</legend><div class="rate-opts">';
    ["good", "mixed", "poor", "none"].forEach(function (o) {
      h += '<button type="button" class="btn" data-rate="' + o + '" data-svc="' + svc.id + '" aria-pressed="' + (mine && mine.r === o ? "true" : "false") + '">' + ICON[RATE_ICON[o]] + " " + t("r" + cap1(o)) + "</button>";
    });
    h += "</div></fieldset>";
    if (mine) h += '<p class="thanks" id="' + id + '-thanks">' + ICON.good + " " + t("savedRating", { r: t("r" + cap1(mine.r)) }) + "</p>";
    var cm = store.comments[rk];
    h += '<div class="rate-more"><details><summary>' + ICON.pencil + " " + t("addComment") + "</summary>" +
      '<form class="comment-form" data-svc="' + svc.id + '" novalidate><div class="field"><label for="' + id + '-cm">' + t("yourComment") + '</label><span class="hint" id="' + id + '-cmh">' + t("commentHint") + '</span><textarea id="' + id + '-cm" maxlength="500" aria-describedby="' + id + '-cmh ' + id + '-cme">' + (cm ? esc(cm.text) : "") + '</textarea><p class="error" id="' + id + '-cme" aria-live="polite"></p></div><button class="btn btn-primary" type="submit">' + t("sendComment") + "</button></form>" +
      (cm ? '<p class="thanks">' + ICON.good + " " + t("commentPending") + "</p>" : "") + "</details>";
    h += '<a class="ext-link" href="https://www.orlando.gov/Report-a-Problem">' + ICON.ext + " " + t("report311") + "</a></div></div>";
    return h + "</div></section>";
  }
  function cmpCell(svc, m, mode) {
    var g = svc.kind === "citywide" ? null : gapInfo(svc, m, mode), b;
    if (svc.kind === "citywide") b = '<span class="status neutral">' + ICON.nogoal + " " + t("gapBadgeCity") + "</span>";
    else if (!g) b = '<span class="status neutral">' + ICON.few + " " + t("gapBadgeNA") + "</span>";
    else b = '<span class="status ' + (g.large ? "bad" : "neutral") + '">' + ICON[g.large ? "bad" : "same"] + " " + t(g.large ? "gapBadgeLarge" : "gapBadgeSmall") + '</span> <span class="gap-short">' + esc(g.short) + "</span>";
    return '<span class="row-cell row-cmp"><span class="rl">' + t("colCmp_" + mode) + ": </span>" + b + "</span>";
  }
  function rowHead() {
    return '<div class="row-hd" aria-hidden="true"><span></span><span>' + t("colService") + "</span><span>" + (mode === "area" ? ICON.chart + " " + t("colDoing") : ICON.split + " " + t("colCmp_" + mode)) + "</span><span>" + ICON.users + " " + t("neighborsSay") + "</span><span>" + ICON.calendar + " " + t("nextStep") + "</span></div>";
  }
  function setRow(svcId, open, focus) {
    openRows[svcId] = open;
    var sec = document.getElementById("c-" + svcId); if (!sec) return;
    var btn = sec.querySelector(".row-btn"), body = sec.querySelector(".row-body");
    btn.setAttribute("aria-expanded", String(open)); body.hidden = !open; sec.classList.toggle("is-open", open);
    if (focus) btn.focus();
  }

  /* ---------- tabs ---------- */
  var TABS = [["services", "tabServices", "servicesH"], ["life", "tabLife", "lifeH"], ["closures", "tabClosures", "tabClosures"], ["voice", "tabVoice", "tabVoice"]];
  var tab = "services";
  var curNbForTabs = null;
  /* ---------- street closures (real data from the City of Orlando, see tools/build_closures.py) ---------- */
  var TZ = "America/New_York";
  function clDate(s) { return s.indexOf("T") > 0 ? new Date(s) : new Date(s + "T12:00:00Z"); }
  function clEnd(c) { if (!c.end) return null; return c.end.indexOf("T") > 0 ? new Date(c.end) : new Date(c.end + "T23:59:00-05:00"); }
  function clStart(c) { return c.start ? (c.start.indexOf("T") > 0 ? new Date(c.start) : new Date(c.start + "T00:00:00-05:00")) : null; }
  function clLive() { return CL ? CL.items.filter(function (c) { var e = clEnd(c); return !e || e >= NOW; }) : []; }
  function closuresFor(nb) { return nb ? clLive().filter(function (c) { return c.nbs.indexOf(nb) >= 0; }) : []; }
  function clDay(s) { var timed = s.indexOf("T") > 0; return new Intl.DateTimeFormat(LOCALE[lang], { month: "short", day: "numeric", year: "numeric", timeZone: timed ? TZ : "UTC" }).format(clDate(s)); }
  function clTime(s) { return new Intl.DateTimeFormat(LOCALE[lang], { hour: "numeric", minute: "2-digit", timeZone: TZ }).format(new Date(s)); }
  function clWhen(c) {
    if (!c.start) return c.end ? t("clUntil", { d: clDay(c.end) }) : "";
    var a = clDay(c.start), b = c.end ? clDay(c.end) : null;
    if (!b || a === b) return a + (c.start.indexOf("T") > 0 && c.end && c.end.indexOf("T") > 0 && c.kind === "event" ? ", " + clTime(c.start) + "–" + clTime(c.end) : "");
    return a + " – " + b;
  }
  function clCard(c, nb, compact) {
    var others = c.nbs.filter(function (n) { return n !== nb; });
    var h = '<li class="cl-item' + (compact ? " cl-compact" : "") + '"><h3 class="cl-title"><span lang="en">' + esc(c.title) + "</span></h3>" +
      '<p class="cl-kind kind-' + c.kind + '">' + ICON["k_" + c.kind] + " " + t("kind_" + c.kind) + "</p>" +
      '<p class="cl-when">' + ICON.calendar + " " + clWhen(c) + "</p>";
    if (!compact) {
      if (c.desc) h += '<p lang="en">' + esc(c.desc) + "</p>";
      if (c.streets.length) h += '<div class="cl-streets"><p class="small"><strong>' + t("clStreets") + '</strong></p><ul lang="en">' + c.streets.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul></div>";
      if (c.where) h += '<p class="small">' + ICON.pin + ' <span lang="en">' + esc(c.where) + "</span></p>";
      if (c.alt) h += '<p class="small">' + ICON.detour + " <strong>" + t("clDetour") + '</strong> <span lang="en">' + esc(c.alt) + "</span></p>";
    }
    if (compact && !others.length && c.where) h += '<p class="small">' + ICON.pin + ' <span lang="en">' + esc(c.where) + "</span></p>";
    if (others.length) h += '<p class="small">' + t(compact ? "clIn" : "clAlso") + " " + others.map(function (n) { return '<a href="' + href(n) + '">' + esc(n) + "</a>"; }).join(", ") + "</p>";
    h += c.url ? '<p><a class="ext-link" href="' + esc(c.url) + '">' + ICON.ext + " " + t("clDetails") + '<span class="sr-only">: ' + esc(c.title) + "</span></a></p>"
      : '<p><a class="ext-link" href="' + esc(CL.map) + '">' + ICON.map + " " + t("clOnMap") + '<span class="sr-only">: ' + esc(c.title) + "</span></a></p>";
    return h + "</li>";
  }
  function closuresPanel(nb) {
    if (!CL) return '<p class="muted">' + t("clMissing") + "</p>";
    var mine = closuresFor(nb), now = [], next = [];
    mine.forEach(function (c) { var s = clStart(c); (s && s > NOW ? next : now).push(c); });
    var h = '<div class="cl-source"><p class="cl-src-line"><span class="tag-real">' + ICON.db + " " + t("realTag") + "</span> <span>" + t("clSource", { d: dateStr(CL.updated) }) + "</span></p>" +
      '<p class="small">' + ICON.bad + " " + t("clCaution") + "</p>" +
      '<p class="actions"><a class="btn btn-primary" href="' + esc(CL.notices) + '">' + ICON.ext + " " + t("clAll") + '</a><a class="btn" href="' + esc(CL.map) + '">' + ICON.map + " " + t("clMap") + "</a></p></div>";
    if (!mine.length) h += '<p class="cl-none">' + ICON.good + " " + t("clNone", { nb: esc(nb) }) + "</p>";
    if (now.length) h += '<h3 class="cl-h">' + t("clNow") + " (" + now.length + ')</h3><ul class="cl-list">' + now.map(function (c) { return clCard(c, nb); }).join("") + "</ul>";
    if (next.length) h += '<h3 class="cl-h">' + t("clNext") + " (" + next.length + ')</h3><ul class="cl-list">' + next.map(function (c) { return clCard(c, nb); }).join("") + "</ul>";
    var rest = clLive().filter(function (c) { return c.nbs.indexOf(nb) < 0; });
    if (rest.length) h += '<details class="panel cl-other"><summary>' + t("clOther", { n: rest.length }) + '</summary><ul class="cl-list">' + rest.map(function (c) { return clCard(c, nb, true); }).join("") + "</ul></details>";
    return h;
  }
  function tabsHtml() {
    return '<div class="tabs" role="tablist" aria-label="' + esc(t("tabsLabel")) + '">' + TABS.map(function (x) {
      var on = tab === x[0], n = x[0] === "services" ? SERVICES.length : x[0] === "life" ? OUTCOMES.length : x[0] === "closures" ? closuresFor(curNbForTabs).length : 0;
      return '<button type="button" role="tab" class="tab" id="tab-' + x[0] + '" aria-controls="panel-' + x[0] + '" aria-selected="' + on + '" tabindex="' + (on ? 0 : -1) + '" data-tab="' + x[0] + '">' +
        ICON[x[1]] + '<span class="tab-txt">' + t(x[2]) + (n ? ' <span class="tab-n">(' + n + ")</span>" : "") + "</span></button>";
    }).join("") + "</div>";
  }
  function setTab(k, focus) {
    tab = k;
    view.querySelectorAll('[role="tab"]').forEach(function (b) {
      var on = b.getAttribute("data-tab") === k;
      b.setAttribute("aria-selected", String(on)); b.tabIndex = on ? 0 : -1;
      document.getElementById(b.getAttribute("aria-controls")).hidden = !on;
      if (on && focus) b.focus();
    });
  }

  /* ---------- search ---------- */
  var SUF = { AVENUE: "AVE", STREET: "ST", ROAD: "RD", DRIVE: "DR", BOULEVARD: "BLVD", LANE: "LN", COURT: "CT", CIRCLE: "CIR", PLACE: "PL", PARKWAY: "PKWY", TRAIL: "TRL", TERRACE: "TER", HIGHWAY: "HWY", NORTH: "N", SOUTH: "S", EAST: "E", WEST: "W" };
  function fold(s) { return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); }
  function findByName(q) {
    var f = fold(q).replace(/[^a-z0-9]/g, "");
    if (!f) return [];
    return D.neighborhoods.filter(function (n) { return fold(n).replace(/[^a-z0-9]/g, "").indexOf(f) >= 0; }).slice(0, 12).map(function (n) { return { nb: n }; });
  }
  function findByAddress(q) {
    var s = q.toUpperCase().replace(/[^A-Z0-9 ]/g, " ").replace(/\b(ORLANDO|FL|FLORIDA|USA)\b/g, " ").replace(/\b\d{5}(\s|$)/g, " ").replace(/\s+/g, " ").trim();
    var m = s.match(/^(\d+)[A-Z]? (.+)$/); if (!m) return [];
    var n = +m[1], street = m[2].split(" ").map(function (w) { return SUF[w] || w; }).join(" ");
    var keys = Object.keys(D.streets);
    var strip = function (k) { return k.replace(/^(N|S|E|W|NE|NW|SE|SW) /, ""); };
    var cand = keys.filter(function (k) { return k === street; });
    if (!cand.length) cand = keys.filter(function (k) { return strip(k) === street || k.indexOf(street + " ") === 0 || strip(k).indexOf(street + " ") === 0; });
    var out = [], seen = {};
    cand.slice(0, 8).forEach(function (k) {
      var best = null, bd = 1e9;
      D.streets[k].forEach(function (r) {
        var dd = n < r[0] ? r[0] - n : n > r[1] ? n - r[1] : 0;
        if (dd < bd) { bd = dd; best = r; }
      });
      if (best && bd <= 300) { var nb = D.neighborhoods[best[2]]; if (!seen[nb]) { seen[nb] = 1; out.push({ nb: nb, street: k, exact: bd === 0 }); } }
    });
    return out;
  }
  function inRing(x, y, ring) {
    var c = false;
    for (var i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      var xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
    }
    return c;
  }
  function nbAt(lon, lat) {
    for (var i = 0; i < D.neighborhoods.length; i++) {
      var n = D.neighborhoods[i], polys = D.geo[n];
      for (var p = 0; p < polys.length; p++) {
        if (inRing(lon, lat, polys[p][0])) {
          var hole = false; for (var h = 1; h < polys[p].length; h++) if (inRing(lon, lat, polys[p][h])) hole = true;
          if (!hole) return n;
        }
      }
    }
    return null;
  }
  function href(nb) { return "#/n/" + encodeURIComponent(nb); }
  /* Link to the companion events page (../orlando-events). Counts upcoming events when its events.js is loaded. */
  function happeningLink(nb) {
    var n = null;
    if (EV && EV.items) {
      var now;
      try {
        var p = {}; new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
        now = p.year + "-" + p.month + "-" + p.day + "T" + p.hour + ":" + p.minute;
      } catch (e) { now = new Date().toISOString().slice(0, 16); }
      n = EV.items.filter(function (ev) { return ev.nb === nb && ev.dates.some(function (d) { return (d[1] || d[0].slice(0, 10) + "T23:59") >= now; }); }).length;
    }
    var count = n == null ? "" : " (" + t(n === 0 ? "evHappening0" : n === 1 ? "evHappening1" : "evHappeningN", { n: num(n) }) + ")";
    return '<p class="crumb"><a style="gap:.45rem" href="../orlando-events/index.html#/n/' + encodeURIComponent(nb) + '">' + ICON.calendar + "<span>" + t("evHappening", { nb: esc(nb) }) + count + "</span></a></p>";
  }

  /* ---------- views ---------- */
  function statusLegend() {
    return '<details class="panel"><summary>' + t("howToRead") + '</summary><ul class="legend-list" style="list-style:none;padding:0">' +
      [["good", "stFaster", "lgGood"], ["bad", "stSlower", "lgBad"], ["same", "stSame", "lgSame"], ["nogoal", "stNoGoal", "lgNoGoal"], ["few", "stFew", "lgFew"]].map(function (r) {
        return '<li style="display:flex;gap:.5rem;margin:.4rem 0">' + ICON[r[0]] + "<span><strong>" + t(r[1]) + "</strong>: " + t(r[2]) + "</span></li>";
      }).join("") + "</ul><p class=\"small\">" + t("lgGap") + "</p></details>";
  }
  function renderHome() {
    curNb = null;
    document.title = t("titleHome");
    var c = D.metrics.code.city.value, p = D.metrics.permits.city.value;
    view.innerHTML =
      '<h1 tabindex="-1">' + t("homeH1") + '</h1><p class="lede">' + t("homeLede") + "</p>" +
      '<section class="search-panel" aria-labelledby="sh"><h2 id="sh" class="sr-only">' + t("findNb") + '</h2><form id="search" novalidate role="search">' +
      '<div class="field"><label for="q">' + t("searchLabel") + '</label><span class="hint" id="qh">' + t("searchHint") + '</span>' +
      '<div class="search-row"><input id="q" type="text" autocomplete="off" aria-describedby="qh qe" placeholder="' + esc(t("searchPh")) + '"><button class="btn btn-primary" type="submit">' + t("searchBtn") + '</button></div>' +
      '<p class="error" id="qe"></p></div></form>' +
      '<div class="or-row"><button type="button" class="btn" id="locate">' + ICON.pin + " " + t("useLocation") + '</button><span class="hint">' + t("locationHint") + "</span></div>" +
      '<p class="error" id="le"></p><div id="results"></div>' +
      browseAZ() + "</section>" +
      '<h2>' + t("citySnapshot") + '</h2><div class="snap">' +
      snapCard(t("s_code"), t("daysN", { n: num(c, 1) }), t("snapCode"), "code") +
      snapCard(t("s_permits"), t("daysN", { n: num(p, 1) }), t("snapPermits"), "permits") +
      snapCard(t("s_traffic"), t("trafficBig"), t("trafficCompare"), "vz") +
      "</div>" + statusLegend();
    document.getElementById("search").addEventListener("submit", onSearch);
    document.getElementById("q").addEventListener("input", function () { var e = document.getElementById("qe"); e.textContent = ""; this.removeAttribute("aria-invalid"); });
    document.getElementById("locate").addEventListener("click", onLocate);
  }
  /* Browse list: one collapsible group per starting letter, so people jump to a letter instead of scrolling 125 names. */
  function browseAZ() {
    var groups = {}, keys = [];
    D.neighborhoods.slice().sort(function (a, b) { return a.localeCompare(b, LOCALE[lang]); }).forEach(function (n) {
      var c = fold(n).charAt(0).toUpperCase();
      var k = /[0-9]/.test(c) ? "0–9" : c;
      if (!groups[k]) { groups[k] = []; keys.push(k); }
      groups[k].push(n);
    });
    keys.sort(function (a, b) { return a === "0–9" ? -1 : b === "0–9" ? 1 : a.localeCompare(b); });
    return '<details class="browse"><summary>' + t("browseAll", { n: D.neighborhoods.length }) + "</summary>" +
      '<p class="hint" id="az-hint">' + t("azHint") + "</p>" +
      '<div class="az-groups">' + keys.map(function (k) {
        var list = groups[k];
        return '<details class="az-group"><summary aria-describedby="az-hint"><span class="az-letter">' + k + '</span><span class="az-count">' +
          t(list.length === 1 ? "nbCount1" : "nbCountN", { n: list.length }) + "</span></summary>" +
          '<ul class="az">' + list.map(function (n) { return '<li><a href="' + href(n) + '">' + esc(n) + "</a></li>"; }).join("") + "</ul></details>";
      }).join("") + "</div></details>";
  }
  function snapCard(title, big, sub, src) {
    var s = D.sources[src];
    return '<article class="card"><div class="card-head"><h3>' + title + '</h3><span class="tag-real">' + ICON.db + " " + t("realTag") + '</span></div><p class="big">' + big + '</p><p class="compare">' + sub + '</p><p class="source">' + ICON.db + " " + t("sourceLbl") + ' <a href="' + s.url + '">' + esc(t("src_" + src)) + "</a>, " + t("updated", { d: src === "vz" ? t("vzDate") : dateStr(s.updated) }) + "</p></article>";
  }
  function showResults(list, viaAddress) {
    var box = document.getElementById("results");
    if (!list.length) { box.innerHTML = ""; return 0; }
    box.innerHTML = '<h3 class="sr-only">' + t("results") + '</h3><ul class="results">' + list.map(function (r) {
      return '<li><a href="' + href(r.nb) + '">' + esc(r.nb) + (viaAddress ? '<span class="result-note">' + t(r.exact ? "addrExact" : "addrNear", { st: esc(r.street) }) + "</span>" : "") + "</a></li>";
    }).join("") + "</ul>" + (viaAddress ? '<p class="hint">' + t("addrNote") + "</p>" : "");
    return list.length;
  }
  function onSearch(e) {
    e.preventDefault();
    var q = document.getElementById("q"), err = document.getElementById("qe"), v = q.value.trim();
    err.innerHTML = ""; q.removeAttribute("aria-invalid"); showResults([]);
    if (!v) { err.innerHTML = ICON.err + " " + t("errEmpty"); q.setAttribute("aria-invalid", "true"); q.focus(); return; }
    var isAddr = /^\d+\s+\S/.test(v), list = isAddr ? findByAddress(v) : findByName(v);
    if (list.length === 1 && !isAddr) { location.hash = href(list[0].nb); return; }
    var n = showResults(list, isAddr);
    if (!n) { err.innerHTML = ICON.err + " " + t(isAddr ? "errNoAddr" : "errNoName"); q.setAttribute("aria-invalid", "true"); q.focus(); announce(t(isAddr ? "errNoAddr" : "errNoName")); }
    else { announce(t(n === 1 ? "nResults1" : "nResults", { n: n })); var first = document.querySelector("#results a"); if (first) first.focus(); }
  }
  function onLocate() {
    var err = document.getElementById("le"); err.innerHTML = "";
    if (!navigator.geolocation) { err.innerHTML = ICON.err + " " + t("errGeoNone"); return; }
    announce(t("locating"));
    navigator.geolocation.getCurrentPosition(function (pos) {
      var n = nbAt(pos.coords.longitude, pos.coords.latitude);
      if (n) location.hash = href(n); else { err.innerHTML = ICON.err + " " + t("errOutside"); announce(t("errOutside")); }
    }, function (ex) {
      var msg = ex.code === 1 ? t("errGeoDenied") : t("errGeoFail");
      err.innerHTML = ICON.err + " " + msg; announce(msg);
    }, { timeout: 10000, maximumAge: 600000 });
  }

  var mode = "area", sinceCache = {}, curNb = null, wired = false;
  function sinceVisit(nb) {
    if (sinceCache[nb]) return sinceCache[nb];
    var prev = store.visits[nb], snap = { date: new Date().toISOString().slice(0, 10), st: {}, step: {}, data: D.window.end };
    SERVICES.concat(OUTCOMES).forEach(function (s) { snap.st[s.id] = statusFor(s, metricFor(s, nb)).label; snap.step[s.id] = nextStep(s, nb).state; });
    var changes = [];
    if (prev) {
      if (prev.data !== snap.data) changes.push(t("chData"));
      SERVICES.concat(OUTCOMES).forEach(function (s) {
        var pst = prev.stk && prev.stk[s.id], cur = statusFor(s, metricFor(s, nb)).k;
        if (pst && pst !== cur) changes.push(t("chStatus", { svc: t("s_" + s.id), now: snap.st[s.id] }));
        if (prev.step && prev.step[s.id] && prev.step[s.id] !== snap.step[s.id]) changes.push(t("chStep", { svc: t("s_" + s.id), now: t("step_" + snap.step[s.id]) }));
      });
      if (!store.checkin[nb + "|" + MONTH]) changes.push(t("chCheckin"));
    }
    snap.stk = {}; SERVICES.concat(OUTCOMES).forEach(function (s) { snap.stk[s.id] = statusFor(s, metricFor(s, nb)).k; });
    store.visits[nb] = snap; store.lastNb = nb; save();
    return (sinceCache[nb] = { prev: prev, changes: changes });
  }
  function renderNb(nb) {
    if (D.neighborhoods.indexOf(nb) < 0) { renderNotFound(); return; }
    document.title = t("titleNb", { nb: nb });
    var d = D.demo[nb] || {}, sv = sinceVisit(nb);
    curNbForTabs = nb;
    var since = '<section class="since" aria-labelledby="since-h"><h2 id="since-h">' + t("sinceH") + "</h2>";
    if (!sv.prev) since += "<p>" + t("sinceFirst") + "</p>";
    else if (!sv.changes.length) since += "<p>" + t("sinceNone", { d: dateStr(sv.prev.date) }) + "</p>";
    else since += "<p>" + t("sinceSome", { d: dateStr(sv.prev.date) }) + "</p><ul>" + sv.changes.map(function (c) { return "<li>" + esc(c) + "</li>"; }).join("") + "</ul>";
    since += "</section>";
    var ctx = '<div class="context"><p>' + (d.income ? t("ctxIncome", { inc: "$" + num(d.income), grp: t("g_" + d.incomeGroup) }) + " " + t("ctxRace", { grp: t("g_" + d.race) }) : t("ctxNone")) + '</p><p class="small">' + t("ctxNote") + "</p></div>";
    view.innerHTML = '<p class="crumb"><a href="#" data-home>' + t("backSearch") + '</a></p><h1 tabindex="-1">' + esc(nb) + '</h1><p class="lede">' + t("nbLede") + "</p>" + happeningLink(nb) + since + ctx +
      (store.tipDismissed ? "" : '<div class="tip" id="tip">' + ICON.bulb + "<p>" + t("tip") + '</p><button type="button" class="btn" id="tip-ok">' + t("gotIt") + "</button></div>") + '<div class="toolbar">' +
      '<fieldset class="cmp" aria-describedby="cmp-hint"><legend>' + ICON.split + " " + t("cmpLegend", { nb: esc(nb) }) + '</legend><div class="opts">' +
      ["area", "income", "race"].map(function (m) { return '<label class="opt"><input type="radio" name="cmp" value="' + m + '"' + (mode === m ? " checked" : "") + "> " + t("cmpOpt_" + m) + "</label>"; }).join("") +
      '</div><p class="hint" id="cmp-hint">' + cmpHint(nb) + "</p></fieldset></div>" +
      '<div class="tabbed">' + tabsHtml() +
      '<div role="tabpanel" class="tabpanel" id="panel-services" aria-labelledby="tab-services" tabindex="0"' + (tab === "services" ? "" : " hidden") + '><h2 id="svc-h" class="sr-only">' + t("servicesH") + '</h2><p class="panel-note">' + ICON.flask + " <span>" + t("rowsNote") + "</span></p>" + rowHead() + '<div class="rows" id="svc"></div>' + statusLegend() + "</div>" +
      '<div role="tabpanel" class="tabpanel" id="panel-life" aria-labelledby="tab-life" tabindex="0"' + (tab === "life" ? "" : " hidden") + '><h2 id="life-h" class="sr-only">' + t("lifeH") + '</h2><p class="panel-note">' + ICON.flask + " <span>" + t("lifeLede") + " " + t("rowsOpen") + "</span></p>" + rowHead() + '<div class="rows" id="life"></div>' + statusLegend() + "</div>" +
      '<div role="tabpanel" class="tabpanel" id="panel-closures" aria-labelledby="tab-closures" tabindex="0"' + (tab === "closures" ? "" : " hidden") + '><h2 class="sr-only">' + t("tabClosures") + "</h2>" + closuresPanel(nb) + "</div>" +
      '<div role="tabpanel" class="tabpanel" id="panel-voice" aria-labelledby="tab-voice" tabindex="0"' + (tab === "voice" ? "" : " hidden") + '><h2 class="sr-only">' + t("tabVoice") + "</h2>" +
      '<div class="voice-grid">' + checkinPanel(nb) + aboutYouPanel() + "</div>" + '<div class="voice-grid">' + sharePanel() + deletePanel() + "</div></div></div>";
    curNb = nb;
    renderCards(nb);
    wireNb(nb);
  }
  function cmpHint(nb) {
    var d = D.demo[nb] || {}, k = mode === "income" ? d.incomeGroup : mode === "race" ? d.race : null;
    if (mode === "area") return t("cmpHint_area", { nb: esc(nb) });
    return k ? t("cmpHint_grp", { nb: esc(nb), grp: t("g_" + k) }) : t("cmpHintNone");
  }
  function renderCards(nb) {
    document.getElementById("svc").innerHTML = SERVICES.map(function (s) { return card(s, nb, mode); }).join("");
    document.getElementById("life").innerHTML = OUTCOMES.map(function (s) { return card(s, nb, mode); }).join("");
  }
  var CHECKINS = ["safetyNight", "parkVisit", "trashMonth", "shopLocal"];
  function checkinQ() { return CHECKINS[(NOW.getFullYear() * 12 + NOW.getMonth()) % CHECKINS.length]; }
  function checkinPanel(nb) {
    var q = checkinQ(), k = nb + "|" + MONTH, ans = store.checkin[k];
    var h = '<section class="panel" aria-labelledby="ci-h"><h2 id="ci-h">' + ICON.calendar + " " + t("checkinH", { m: monthName(MONTH, true) }) + "</h2>";
    if (ans) {
      var r = rnd(nb + q + MONTH), n = 5 + Math.floor(r * 80);
      h += '<p class="thanks">' + ICON.good + " " + t("checkinThanks", { a: t("ci_" + q + "_" + ans) }) + "</p>";
      h += "<h3>" + t("checkinResults") + ' <span class="tag-sample">' + ICON.flask + " " + t("sampleTag") + "</span></h3>";
      if (n < MIN_N) h += '<p class="muted">' + ICON.few + " " + t("notEnough", { n: MIN_N }) + "</p>";
      else { var a = Math.round(20 + r * 35), b = Math.round(15 + rnd(q + nb) * 30), c = Math.max(0, 100 - a - b - 6); h += '<ul class="small">' + [[1, a], [2, b], [3, c], [4, 100 - a - b - c]].map(function (x) { return "<li>" + t("ci_" + q + "_" + x[0]) + ": " + x[1] + "%</li>"; }).join("") + "</ul><p class=\"small\">" + t("responses", { n: n }) + "</p>"; }
      return h + "</section>";
    }
    h += '<form id="checkin" novalidate><fieldset class="q" aria-describedby="ci-e"><legend>' + t("ci_" + q) + '</legend><div class="opts">';
    for (var i = 1; i <= 5; i++) h += '<label class="opt"><input type="radio" name="ci" value="' + (i === 5 ? "x" : i) + '"> ' + t("ci_" + q + "_" + (i === 5 ? "x" : i)) + "</label>";
    h += '</div><p class="error" id="ci-e"></p></fieldset><button class="btn btn-primary" type="submit">' + t("sendAnswer") + "</button></form></section>";
    return h;
  }
  var DEMO_Q = { race: ["hisp", "bnh", "wnh", "asian", "other", "x"], income: ["u35", "35to75", "75to150", "o150", "x"], age: ["u25", "25to44", "45to64", "o65", "x"], tenure: ["rent", "own", "otherT", "x"] };
  var ayStep = 0;
  function aboutYouPanel() {
    var cur = store.demo || {}, qs = Object.keys(DEMO_Q), last = qs.length - 1;
    if (ayStep > last) ayStep = 0;
    var h = '<section class="panel" id="about-you" aria-labelledby="ay-h"><h2 id="ay-h">' + ICON.person + " " + t("ayH") + '</h2><p class="small">' + t("ayLede") + '</p><form id="ay" novalidate>' +
      '<p class="ay-step" id="ay-step" tabindex="-1">' + t("ayStep", { i: ayStep + 1, n: qs.length }) + "</p>";
    qs.forEach(function (q, i) {
      h += '<fieldset class="q" data-step="' + i + '"' + (i === ayStep ? "" : " hidden") + '><legend>' + t("ay_" + q) + '</legend><div class="opts">' + DEMO_Q[q].map(function (o) {
        return '<label class="opt"><input type="radio" name="ay_' + q + '" value="' + o + '"' + (cur[q] === o ? " checked" : "") + "> " + t(o === "x" ? "preferNot" : "ay_" + q + "_" + o) + "</label>";
      }).join("") + "</div></fieldset>";
    });
    h += '<div class="actions ay-nav">' +
      '<button class="btn" type="button" data-ay="back"' + (ayStep === 0 ? " hidden" : "") + ">" + t("ayBack") + "</button>" +
      '<button class="btn" type="button" data-ay="skip">' + t("aySkip") + "</button>" +
      '<button class="btn btn-primary" type="button" data-ay="next"' + (ayStep === last ? " hidden" : "") + ">" + t("ayNext") + "</button>" +
      '<button class="btn btn-primary" type="submit"' + (ayStep === last ? "" : " hidden") + ">" + t("aySave") + "</button>" +
      '</div><p id="ay-msg" class="thanks" hidden></p></form></section>';
    return h;
  }
  function goAy(step) {
    var f = document.getElementById("ay"), n = Object.keys(DEMO_Q).length;
    ayStep = Math.max(0, Math.min(n - 1, step));
    f.querySelectorAll("fieldset[data-step]").forEach(function (fs) { fs.hidden = +fs.getAttribute("data-step") !== ayStep; });
    f.querySelector('[data-ay="back"]').hidden = ayStep === 0;
    f.querySelector('[data-ay="next"]').hidden = ayStep === n - 1;
    f.querySelector('button[type="submit"]').hidden = ayStep !== n - 1;
    var sp = document.getElementById("ay-step"); sp.textContent = t("ayStep", { i: ayStep + 1, n: n }); sp.focus();
  }
  function sharePanel() {
    return '<section class="panel" aria-labelledby="sh-h"><h2 id="sh-h">' + ICON.share + " " + t("shareH") + "</h2><p>" + t("shareLede") + '</p><div class="actions"><button type="button" class="btn" id="copy">' + t("copyLink") + '</button></div><p id="copy-msg" class="thanks" hidden></p></section>';
  }
  function deletePanel() {
    return '<section class="panel" aria-labelledby="del-h"><h2 id="del-h">' + ICON.lock + " " + t("privacyH") + "</h2><p>" + t("privacyBody") + '</p><div class="actions" id="del-actions"><button type="button" class="btn" id="del">' + t("deleteMine") + "</button></div></section>";
  }

  function wireNb(nb) {
    var tip = document.getElementById("tip-ok");
    if (tip) tip.addEventListener("click", function () { store.tipDismissed = true; save(); document.getElementById("tip").remove(); document.querySelector('input[name="cmp"]:checked').focus(); announce(t("tipClosed")); });
    view.querySelectorAll('input[name="cmp"]').forEach(function (r) { r.addEventListener("change", function () { if (r.checked) setMode(nb, r.value); }); });
    view.querySelectorAll("textarea").forEach(function (ta) { ta.addEventListener("input", function () { ta.removeAttribute("aria-invalid"); }); });
    document.getElementById("copy").addEventListener("click", function () {
      var msg = document.getElementById("copy-msg"), url = location.href;
      function done(ok) { msg.hidden = false; msg.innerHTML = ok ? ICON.good + " " + t("copied") : t("copyFail") + ' <input type="text" readonly aria-label="' + esc(t("linkLbl")) + '" value="' + esc(url) + '">'; announce(ok ? t("copied") : t("copyFail")); }
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(url).then(function () { done(true); }, function () { done(false); }); else done(false);
    });
    if (wired) return;
    wired = true;
    view.addEventListener("click", function (e) {
      if (!curNb) return;
      var nb = curNb;
      if (e.target.closest("#del")) { askDelete(); return; }
      if (e.target.closest("#del-no")) { document.getElementById("del-actions").innerHTML = '<button type="button" class="btn" id="del">' + t("deleteMine") + "</button>"; document.getElementById("del").focus(); return; }
      if (e.target.closest("#del-yes")) { var keepLang = store.lang; try { localStorage.removeItem(KEY); } catch (x) {} store = { lang: keepLang, ratings: {}, comments: {}, checkin: {}, visits: {} }; save(); sinceCache = {}; render(); store.visits = {}; delete store.lastNb; save(); var h1 = view.querySelector("h1"); if (h1) h1.focus(); announce(t("deleted")); return; }
      var tb = e.target.closest('[role="tab"]');
      if (tb) { setTab(tb.getAttribute("data-tab"), false); return; }
      var rb = e.target.closest("[data-row]");
      if (rb) { var sid = rb.getAttribute("data-row"); setRow(sid, rb.getAttribute("aria-expanded") !== "true"); return; }
      var ay = e.target.closest("[data-ay]");
      if (ay) {
        var act = ay.getAttribute("data-ay");
        if (act === "skip") { document.querySelectorAll('#ay fieldset[data-step="' + ayStep + '"] input').forEach(function (x) { x.checked = false; }); if (ayStep === Object.keys(DEMO_Q).length - 1) { document.querySelector('#ay button[type="submit"]').focus(); return; } }
        goAy(ayStep + (act === "back" ? -1 : 1)); return;
      }
      var n = e.target.closest("[data-nudge]");
      if (n) { var cid = n.getAttribute("data-card"); setMode(nb, n.getAttribute("data-nudge"), true); var bt = document.getElementById(cid + "-btn"); if (bt) { bt.scrollIntoView({ block: "start" }); bt.focus(); } return; }
      var r = e.target.closest("[data-rate]");
      if (r) {
        var svc = r.getAttribute("data-svc"), val = r.getAttribute("data-rate");
        store.ratings[nb + "|" + svc + "|" + MONTH] = { r: val }; save();
        var cardEl = document.getElementById("c-" + svc), all = SERVICES.concat(OUTCOMES).filter(function (s) { return s.id === svc; })[0];
        cardEl.outerHTML = card(all, nb, mode);
        var again = document.querySelector('#c-' + svc + ' [data-rate="' + val + '"]'); if (again) again.focus();
        announce(t("savedRating", { r: t("r" + val.charAt(0).toUpperCase() + val.slice(1)) }) + (store.demo ? "" : " " + t("ayPrompt")));
      }
    });
    view.addEventListener("keydown", function (e) {
      var tb = e.target.closest && e.target.closest('[role="tab"]');
      if (!tb) return;
      var keys = TABS.map(function (x) { return x[0]; }), i = keys.indexOf(tb.getAttribute("data-tab")), j = null;
      if (e.key === "ArrowRight") j = (i + 1) % keys.length;
      else if (e.key === "ArrowLeft") j = (i - 1 + keys.length) % keys.length;
      else if (e.key === "Home") j = 0;
      else if (e.key === "End") j = keys.length - 1;
      if (j == null) return;
      e.preventDefault(); setTab(keys[j], true);
    });
    view.addEventListener("submit", function (e) {
      if (!curNb) return;
      var nb = curNb, f = e.target;
      if (f.classList.contains("comment-form")) {
        e.preventDefault();
        var svc = f.getAttribute("data-svc"), ta = f.querySelector("textarea"), er = f.querySelector(".error"), v = ta.value.trim();
        er.innerHTML = ""; ta.removeAttribute("aria-invalid");
        var bad = /\b[\w.+-]+@[\w-]+\.\w+|\(?\b\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b|\b\d{1,6}\s+(?:[NSEW]\.?\s+)?[A-Za-z]+(?:\s[A-Za-z]+)?\s+(st|street|ave|avenue|rd|road|dr|drive|blvd|ln|lane|ct|court|way|pl|place|pkwy|cir)\b/i;
        if (!v) { er.innerHTML = ICON.err + " " + t("errComment"); ta.setAttribute("aria-invalid", "true"); ta.focus(); return; }
        if (bad.test(v)) { er.innerHTML = ICON.err + " " + t("errPII"); ta.setAttribute("aria-invalid", "true"); ta.focus(); return; }
        store.comments[nb + "|" + svc + "|" + MONTH] = { text: v }; save();
        var all = SERVICES.concat(OUTCOMES).filter(function (s) { return s.id === svc; })[0];
        document.getElementById("c-" + svc).outerHTML = card(all, nb, mode);
        var det = document.querySelector("#c-" + svc + " .rate-more details"); if (det) det.open = true;
        var th = document.querySelector("#c-" + svc + " .comment-form + .thanks"); if (th) { th.setAttribute("tabindex", "-1"); th.focus(); }
        announce(t("commentPending"));
      } else if (f.id === "checkin") {
        e.preventDefault();
        var c = f.querySelector("input[name=ci]:checked"), ce = document.getElementById("ci-e");
        if (!c) { ce.innerHTML = ICON.err + " " + t("errChoose"); f.querySelector("input").focus(); return; }
        store.checkin[nb + "|" + MONTH] = c.value; save();
        var sec = document.getElementById("ci-h").parentNode; sec.outerHTML = checkinPanel(nb);
        var h2 = document.getElementById("ci-h"); h2.setAttribute("tabindex", "-1"); h2.focus();
        announce(t("checkinThanks", { a: t("ci_" + checkinQ() + "_" + c.value) }));
      } else if (f.id === "ay") {
        e.preventDefault();
        var o = {}; Object.keys(DEMO_Q).forEach(function (q) { var x = f.querySelector('input[name="ay_' + q + '"]:checked'); if (x) o[q] = x.value; });
        store.demo = o; save();
        var msg = document.getElementById("ay-msg"); msg.hidden = false; msg.innerHTML = ICON.good + " " + t("ayThanks"); msg.setAttribute("tabindex", "-1"); msg.focus();
      }
    });
  }
  function askDelete() {
    var box = document.getElementById("del-actions");
    box.innerHTML = '<p id="del-q"><strong>' + t("delConfirm") + '</strong></p><button type="button" class="btn btn-primary" id="del-yes">' + t("delYes") + '</button><button type="button" class="btn" id="del-no">' + t("cancel") + "</button>";
    document.getElementById("del-yes").focus();
  }
  function setMode(nb, m, fromNudge) {
    mode = m;
    view.querySelectorAll('input[name="cmp"]').forEach(function (r) { r.checked = r.value === m; });
    document.getElementById("cmp-hint").innerHTML = cmpHint(nb);
    view.querySelectorAll(".row-hd").forEach(function (el) { el.outerHTML = rowHead(); });
    renderCards(nb);
    var large = 0;
    if (m !== "area") SERVICES.concat(OUTCOMES).forEach(function (s) { var g = gapInfo(s, metricFor(s, nb), m); if (g && g.large) large++; });
    announce(t("modeAnnounce_" + m, { n: large }));
  }
  function renderNotFound() {
    document.title = t("titleHome");
    view.innerHTML = '<h1 tabindex="-1">' + t("nfH") + "</h1><p>" + t("nfBody") + '</p><p><a class="btn btn-primary" href="#" data-home>' + t("backSearch") + "</a></p>";
  }
  /* Diligence statement: English only for now, by the author's choice. */
  var STATEMENT = {
    h: "How this dashboard was made",
    short: "I built this prototype with help from an AI system, Claude Opus 5.5 by Anthropic. I made the design decisions, checked the work against accessibility standards, and take responsibility for the final result. Real numbers and street closures come from public sources as published, and sample numbers are labeled.",
    more: "Read the full statement",
    parts: [
      ["AI system used", "I used Claude Opus 5.5, made by Anthropic, through the Claude Code desktop app. No other AI tools were used."],
      ["What I shared with the AI", "I shared the goal of the dashboard: to help Orlando residents see how city services are performing in their neighborhood, share their own experiences, and see equity gaps. I also named three city dashboards to learn from: Boston’s CityScore, Baltimore’s CitiStat, and New York City’s Mayor’s Management Report. I didn’t share any personal information about residents."],
      ["How the AI contributed", "The AI interviewed me one question at a time and offered options with sketches, and I chose the direction for each. It helped me solve accessibility and usability problems, including plain-language wording, user flows, touch target sizes, and keyboard and screen-reader support. It drafted the Spanish, Haitian Creole and Portuguese text, which still needs review by native speakers. It also retrieved and summarized the public data from City of Orlando Open Data, the US Census Bureau’s American Community Survey and Orlando’s Vision Zero report, then wrote the website’s code. After using the first version, I found parts of it hard to use and hard to read. The AI reviewed the pages with me and sketched layout options, and I chose each change: tabs that separate city services, life in the neighborhood, street closures and sharing your voice; one row per service that opens into its details; icons beside every label; shorter questionnaires that ask one question at a time; and a plain-language way to compare a neighborhood with the whole city or with groups of neighborhoods by income or racial makeup, shown as labeled bars. The AI also found the City of Orlando’s road closure notices and the data behind its road closure map, combined them into the Street closures tab, and wrote a script to refresh them. Every morning, a scheduled job on GitHub runs that script and publishes the new closures. The script follows fixed rules and doesn’t use AI, so it copies closures from the City’s own notices and map without rewriting them."],
      ["Privacy, security and ethics", "My main concerns were treating neighborhoods fairly and letting residents share feedback without identifying themselves. The feedback adds residents’ experiences alongside the city’s numbers. The site doesn’t ask for names, email addresses or accounts. Questions about race, income, age and housing are optional, and results are hidden for groups smaller than 10. Comments are screened for phone numbers, email addresses and street addresses. Comparisons between neighborhoods describe places, not people, and don’t explain why a gap exists. The site is available in English, Spanish, Haitian Creole and Portuguese, the four languages the City of Orlando’s own website offers. In this prototype, answers stay in the visitor’s own browser and are never sent anywhere. The city’s closure map also lists contractors’ names, emails and phone numbers; the site never downloads them."],
      ["How I reviewed the work", "I worked through the project step by step and approved each design decision, and a written design brief, before anything was built. I held the AI’s work to the WCAG 2.2 Level AA accessibility standard. The first version passed automated accessibility checks in all four languages, along with keyboard-only, contrast and small-screen tests. After the redesign, the new pages were checked with the keyboard, on phone-size screens and in all four languages, but the automated checks still need to be run again. Every real number and street closure shows its source and date, so anyone can check it. What isn’t verified yet: automated checks on the redesigned pages, testing with real screen readers and phones, review of the translations by native speakers, and usability testing with Orlando residents."],
      ["Why I’m telling you this", "I know many residents may be uneasy that AI helped build this. I’d rather be open about it than hide it. AI was a tool for design and accessibility work; it didn’t decide what matters to this community. Your feedback is what shapes the next version."],
      ["My responsibility", "I take full responsibility for this prototype’s user flow and user interface, and for how its information is presented. The real figures come from public sources as published; I haven’t independently audited them, and each service explains how its number was calculated. Street closures change often and are refreshed once a day, so they can be up to a day behind; each one links to the City’s official notice or closure map, which is the place to check before traveling. Any design errors are mine to fix."],
      ["Context", "This is a personal exploration of building dashboards with Claude, shared as part of my professional portfolio. It isn’t affiliated with or endorsed by the City of Orlando. I may pitch a future version to the City; before any real use it would need the City’s own data review, a security and privacy review, and testing with residents."]
    ],
    sig: "Caroline Valenzuela",
    date: "Last updated December 23, 2026"
  };
  function statementHtml() {
    var note = lang === "en" ? "" : '<p class="small">' + t("dsEnglishOnly") + "</p>";
    return '<section class="statement" aria-labelledby="ds-h">' + note + '<div lang="en"><h2 id="ds-h">' + STATEMENT.h + "</h2><p>" + STATEMENT.short + "</p><details><summary>" + STATEMENT.more + "</summary>" +
      '<div class="statement-parts">' + STATEMENT.parts.map(function (p) { return '<div class="statement-part"><h3>' + p[0] + "</h3><p>" + p[1] + "</p></div>"; }).join("") + "</div>" +
      '<p class="sig">' + STATEMENT.sig + "<br>" + STATEMENT.date + "</p></details></div></section>";
  }
  function renderFooter() {
    var s = D.sources;
    document.getElementById("footer").innerHTML = "<h2>" + t("ftAboutH") + "</h2><p>" + t("ftAbout") + "</p><h2>" + t("ftSourcesH") + "</h2><ul>" +
      ["code", "permits", "acs", "nbhd", "vz"].map(function (k) { return '<li><a href="' + s[k].url + '">' + esc(t("src_" + k)) + "</a>, " + t("updated", { d: k === "vz" ? t("vzDate") : k === "acs" ? t("acsDate") : dateStr(s[k].updated) }) + "</li>"; }).join("") +
      (CL ? '<li><a href="' + esc(CL.notices) + '">' + esc(t("src_closures")) + "</a>, " + t("downloaded", { d: dateStr(CL.updated) }) + "</li>" : "") +
      "</ul><p>" + t("ftMethod") + "</p><h2>" + t("ftUrgentH") + '</h2><p><a href="https://www.orlando.gov/Report-a-Problem">' + t("report311") + "</a></p>" + statementHtml();
  }
  function applyLang() {
    document.documentElement.lang = lang;
    document.getElementById("lang-select").value = lang;
    document.querySelectorAll("[data-i18n]").forEach(function (el) { el.textContent = t(el.getAttribute("data-i18n")); });
    var dn = document.getElementById("draft-note");
    if (lang === "en") dn.hidden = true; else { dn.hidden = false; dn.innerHTML = "<p>" + t("draftNote") + "</p>"; }
    renderFooter();
  }
  function render(focus) {
    var m = location.hash.match(/^#\/n\/(.+)$/);
    if (m) {
      var nm = decodeURIComponent(m[1]), tm = nm.match(/^(.+)\/closures$/);
      if (tm && D.neighborhoods.indexOf(nm) < 0) { nm = tm[1]; tab = "closures"; }  /* #/n/<name>/closures opens the Street closures tab (linked from the events page) */
      renderNb(nm);
    } else renderHome();
    if (focus) { var h = view.querySelector("h1"); if (h) h.focus(); window.scrollTo(0, 0); }
  }
  document.addEventListener("click", function (e) {
    var h = e.target.closest("[data-home]");
    if (h) { e.preventDefault(); if (location.hash) history.pushState(null, "", location.pathname + location.search); render(true); }
  });
  window.addEventListener("hashchange", function () { mode = "area"; tab = "services"; openRows = {}; ayStep = 0; render(true); });
  window.addEventListener("popstate", function () { render(true); });
  document.getElementById("lang-select").addEventListener("change", function () {
    lang = this.value; store.lang = lang; save(); sampleCache = {}; applyLang(); render(); announce(t("langChanged"));
  });
  applyLang();
  render(false);
})();
