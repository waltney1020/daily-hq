/* The desktop team arena talks to a small local Python server. On the iPhone there is
   no server: this file answers the same /api/... requests inside the page, with the
   same JSON, and keeps every record on the phone (IndexedDB). Nothing is uploaded. */
(function (G) {
  "use strict";
  const APP_NAME = "team-arena", APP_VERSION = "2.0.0", SCHEMA_VERSION = 2, PLATFORM = "ios_pwa", WEB_BUILD = "ios-pwa-2.0.0";
  const DAILY = 5, MIN_TAKES = 50, FEE = 15;
  const E = G.TeamEngine;
  const BASE = (G.TEAM_BASE || "./");

  // ---------- IndexedDB ----------
  let dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      const r = indexedDB.open("team-arena-v1", 1);
      r.onupgradeneeded = () => {
        const d = r.result;
        d.createObjectStore("kv");
        const dec = d.createObjectStore("decisions", { keyPath: "_seq", autoIncrement: true });
        dec.createIndex("slug", "_slug"); dec.createIndex("id", "id");
        const ev = d.createObjectStore("events", { keyPath: "_seq", autoIncrement: true });
        ev.createIndex("slug", "_slug");
        const f = d.createObjectStore("files", { keyPath: "path" });
        f.createIndex("slug", "slug");
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    return dbp;
  }
  function req(r) { return new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
  async function tx(store, mode, fn) {
    const d = await db();
    return new Promise((res, rej) => {
      const t = d.transaction(store, mode); let out;
      Promise.resolve(fn(t.objectStore(store))).then(v => { out = v; }, rej);
      t.oncomplete = () => res(out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
    });
  }
  const kvGet = k => tx("kv", "readonly", s => req(s.get(k)));
  const kvSet = (k, v) => tx("kv", "readwrite", s => req(s.put(v, k)));
  const byslug = (store, slug) => tx(store, "readonly", s => req(s.index("slug").getAll(slug)));
  const strip = r => { const o = Object.assign({}, r); delete o._seq; delete o._slug; return o; };

  // ---------- helpers (ports of team_store / team_api) ----------
  const WIN_RESERVED = new Set(["con", "prn", "aux", "nul"].concat([1,2,3,4,5,6,7,8,9].flatMap(i => ["com" + i, "lpt" + i])));
  function slugify(name) {
    let s = String(name || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    s = (s || "player").slice(0, 40).replace(/^-+|-+$/g, "") || "player";
    if (WIN_RESERVED.has(s)) s = "p-" + s;
    return s;
  }
  function etParts(ms) {
    const f = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true });
    const o = {}; f.formatToParts(new Date(ms)).forEach(p => { o[p.type] = p.value; }); return o;
  }
  function etStamp(ms) { const p = etParts(ms == null ? Date.now() : ms); let h = p.hour === "00" ? "12" : p.hour; return `${p.year}-${p.month}-${p.day} ${h}:${p.minute}:${p.second} ${(p.dayPeriod || "").toUpperCase()} ET`; }
  function etStampShort(ms) { const p = etParts(ms == null ? Date.now() : ms); let h = p.hour === "00" ? "12" : p.hour; return `${p.year}-${p.month}-${p.day} ${h}:${p.minute} ${(p.dayPeriod || "").toUpperCase()} ET`; }
  function todayET(ms) { const p = etParts(ms == null ? (G.__TEAM_NOW ? G.__TEAM_NOW() : Date.now()) : ms); return `${p.year}-${p.month}-${p.day}`; }
  function yesterday(d) { const [y, m, dd] = d.split("-").map(Number); const t = new Date(Date.UTC(y, m - 1, dd) - 86400000); return t.toISOString().slice(0, 10); }
  function uuidHex() { return E.hex(16); }
  function requirePlayer(name) {
    if (!String(name || "").trim()) throw new Error("Pick a player name first. Data stays on this phone.");
    return String(name).trim();
  }

  // ---------- catalog + session files ----------
  let CATALOG = null; const SESS = new Map();
  async function catalog() {
    if (CATALOG) return CATALOG;
    const r = await fetchReal(BASE + "data/catalog.json"); CATALOG = await r.json(); return CATALOG;
  }
  async function sessions() { return (await catalog()).sessions; }
  async function getSession(id) { return (await sessions()).find(s => s.id === id) || null; }
  async function sessionData(id) {
    if (SESS.has(id)) return SESS.get(id);
    const r = await fetchReal(BASE + "data/s/" + id + ".json");
    if (!r.ok) throw new Error("Could not load this chart (offline?). Open the app once with internet to download today's charts.");
    const d = await r.json(); SESS.set(id, d); if (SESS.size > 6) SESS.delete(SESS.keys().next().value); return d;
  }
  function prefetch(ids) { (ids || []).forEach(id => { fetchReal(BASE + "data/s/" + id + ".json").catch(() => {}); }); }

  function tapeLabels(s) {
    return s.kind === "10s"
      ? { slow_label: "1 minute", fast_label: "10 second", tape_note: "True 10-second tape from public trades.", has_fast_tape: true }
      : { slow_label: "5 minute", fast_label: "1 minute", tape_note: "5-minute + 1-minute view (no 10-second tape for this market).", has_fast_tape: false };
  }
  const HIDDEN = ["regime", "regime_label", "hours_tag", "hours_label"];
  function publicSession(s, revealRegime, revealSymbol) {
    const row = Object.assign({}, s);
    if (!revealRegime) HIDDEN.forEach(k => delete row[k]);
    Object.assign(row, tapeLabels(s));
    if (!revealSymbol) { row.symbol = "hidden"; row.display_symbol = "hidden"; delete row.range_usd; }
    return row;
  }

  // ---------- profiles / practice state ----------
  async function profiles() { return (await kvGet("profiles")) || []; }
  async function saveProfile(name) {
    name = requirePlayer(name); const slug = slugify(name);
    const list = await profiles(); const old = (await kvGet("profile:" + slug)) || {};
    const rec = { name, slug, created_et: old.created_et || etStamp(), updated_et: etStamp(), local_only: true, syncs: false };
    await kvSet("profile:" + slug, rec);
    if (!list.find(p => p.slug === slug)) { list.push({ name, slug }); list.sort((a, b) => a.slug < b.slug ? -1 : 1); await kvSet("profiles", list); }
    return rec;
  }
  async function loadPractice(name) {
    const st = await kvGet("practice:" + slugify(name));
    return st || { player: name.trim(), slug: slugify(name), seen_ids: [], recent_pairs: [], rotations: 0, streak: 0, last_completed_et_date: null, days: {} };
  }
  async function savePractice(name, st) { st.updated_et = etStamp(); await kvSet("practice:" + slugify(name), st); }
  function liveStreak(st, today) { const last = st.last_completed_et_date; return (last && (last === today || last === yesterday(today))) ? (parseInt(st.streak, 10) || 0) : 0; }
  const pair = s => [s.symbol || "?", s.regime || "choppy_range"];
  const same = (a, b) => a && b && a[0] === b[0] && a[1] === b[1];
  function okAfter(trail, s, requireChange) {
    const p = pair(s); if (!trail.length) return true;
    if (requireChange && same(p, trail[trail.length - 1])) return false;
    if (trail.length >= 2 && same(trail[trail.length - 1], trail[trail.length - 2]) && same(trail[trail.length - 1], p)) return false;
    return true;
  }
  function shuffle(a, rnd) { rnd = rnd || Math.random; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function pickUnseen(cat, seen, trail, n, rnd) {
    const seenSet = new Set(seen); let rotations = 0;
    let unused = cat.filter(s => !seenSet.has(s.id));
    if (!unused.length) { unused = cat.slice(); rotations = 1; }
    const picked = [], used = new Set(); const cur = trail.slice(); let pool = unused.slice();
    if (pool.length < n && cat.length > pool.length) { rotations = 1; const ids = new Set(pool.map(u => u.id)); pool = pool.concat(cat.filter(s => !ids.has(s.id))); }
    shuffle(pool, rnd);
    const unseenIds = new Set(unused.map(s => s.id));
    pool.sort((a, b) => (unseenIds.has(a.id) ? 0 : 1) - (unseenIds.has(b.id) ? 0 : 1));
    const tier = c => { const fresh = c.filter(s => unseenIds.has(s.id)); return fresh.length ? fresh : c; };
    for (let i = 0; i < n; i++) {
      let cand = tier(pool.filter(s => !used.has(s.id) && okAfter(cur, s, true)));
      if (!cand.length) cand = tier(pool.filter(s => !used.has(s.id) && okAfter(cur, s, false)));
      if (!cand.length) cand = tier(pool.filter(s => !used.has(s.id)));
      if (!cand.length) break;
      if (cur.length) { const last = cur[cur.length - 1]; const better = cand.filter(s => s.symbol !== last[0] && s.regime !== last[1]); if (better.length) cand = better; }
      const ch = cand[0]; picked.push(ch); used.add(ch.id); cur.push(pair(ch));
    }
    return [picked, rotations];
  }
  async function view(st, today, day, list, justCreated) {
    const done = (day.completed || []).filter(Boolean).length; const total = (day.ids || list).length;
    const completed = day.completed || [];
    const pub = list.map((s, i) => (i < completed.length && completed[i]) ? publicSession(s, true, true) : publicSession(s, false, !day.blind));
    return { player: st.player, date_et: today, streak: liveStreak(st, today), rotations: parseInt(st.rotations, 10) || 0,
             seen: (st.seen_ids || []).length, done, total, blind: !!day.blind, just_created: justCreated,
             complete: !!(total && done >= total), sessions: pub, ids: day.ids || [], completed, pool: (await sessions()).length };
  }
  async function getOrMakeToday(name, blind) {
    const cat = await sessions(); const st = await loadPractice(name); const today = todayET();
    const day = (st.days || {})[today];
    if (day && day.ids && day.ids.length) {
      day.blind = ("blind" in day) ? !!day.blind : !!blind;
      const list = (await Promise.all(day.ids.map(getSession))).filter(Boolean);
      return view(st, today, day, list, false);
    }
    const [picked, rot] = pickUnseen(cat, st.seen_ids || [], (st.recent_pairs || []).map(p => [p[0], p[1]]), DAILY);
    if (rot) { st.seen_ids = []; st.rotations = (parseInt(st.rotations, 10) || 0) + rot; }
    const nd = { ids: picked.map(s => s.id), completed: picked.map(() => false), engine_ids: picked.map(() => null), blind: !!blind, created_et_date: today };
    (st.days = st.days || {})[today] = nd;
    await savePractice(name, st);
    prefetch(nd.ids);
    return view(st, today, nd, picked, true);
  }
  async function markSessionDone(name, tapeId) {
    const st = await loadPractice(name); const today = todayET(); const day = (st.days || {})[today] || {};
    const ids = day.ids || []; const completed = (day.completed || ids.map(() => false)).slice();
    if (ids.includes(tapeId)) { completed[ids.indexOf(tapeId)] = true; day.completed = completed; }
    const seen = (st.seen_ids || []).slice(); if (!seen.includes(tapeId)) seen.push(tapeId); st.seen_ids = seen;
    const s = await getSession(tapeId);
    if (s) { const pairs = (st.recent_pairs || []).map(p => [p[0], p[1]]); pairs.push(pair(s)); st.recent_pairs = pairs.slice(-8); }
    if (ids.length && completed.every(Boolean)) {
      const last = st.last_completed_et_date;
      if (last !== today) { st.streak = last === yesterday(today) ? (parseInt(st.streak, 10) || 0) + 1 : 1; st.last_completed_et_date = today; }
    }
    (st.days = st.days || {})[today] = day;
    await savePractice(name, st);
    const list = (await Promise.all(ids.map(getSession))).filter(Boolean);
    return view(st, today, day, list, false);
  }

  // ---------- decisions / events / files ----------
  async function decisions(name) { return (await byslug("decisions", slugify(name))).map(strip); }
  async function appendDecision(name, rec) { return tx("decisions", "readwrite", s => req(s.add(Object.assign({ _slug: slugify(name) }, rec)))); }
  async function patchDecision(name, id, updates) {
    return tx("decisions", "readwrite", async s => {
      const rows = await req(s.index("id").getAll(id));
      const r = rows.find(x => x._slug === slugify(name)); if (!r) return null;
      if (updates.outcome && typeof updates.outcome === "object") { r.outcome = Object.assign({}, r.outcome || {}, updates.outcome); updates = Object.assign({}, updates); delete updates.outcome; }
      Object.assign(r, updates); await req(s.put(r)); return strip(r);
    });
  }
  async function logEvent(body, eng) {
    const name = requirePlayer(body.user || body.player || (eng ? eng.user : ""));
    let ts = parseInt(body.ts_unix_ms, 10); if (!ts) ts = Date.now();
    const skip = ["id", "type", "ts_unix_ms", "user", "player", "session_id", "tape", "symbol", "payload"];
    const payload = (body.payload && typeof body.payload === "object") ? body.payload : Object.fromEntries(Object.entries(body).filter(([k]) => !skip.includes(k)));
    const ev = { id: body.id || uuidHex(), schema_version: SCHEMA_VERSION, app_name: APP_NAME, app_version: APP_VERSION, platform: PLATFORM,
      type: String(body.type || "unknown").trim(), ts_unix_ms: ts, ts_et: etStamp(ts), player: name, player_slug: slugify(name),
      session_id: body.session_id || (eng ? eng.session_id : null), tape: body.tape || (eng ? eng.session_key : null),
      symbol: body.symbol || (eng ? eng.symbol : null), engine_id: eng ? eng.session_id : (body.engine_id || null), payload };
    await tx("events", "readwrite", s => req(s.add(Object.assign({ _slug: slugify(name) }, ev))));
    return { ok: true, event: ev };
  }
  async function putFile(name, rel, blob, mime) {
    const slug = slugify(name);
    // stored as ArrayBuffer: Safari (private tabs, some versions) refuses Blobs in IndexedDB
    const data = blob instanceof ArrayBuffer ? blob : await blob.arrayBuffer();
    await tx("files", "readwrite", s => req(s.put({ path: slug + "/" + rel, slug, rel, data, mime: mime || (blob && blob.type) || "" })));
  }

  // ---------- stats + edge (ports of train_store.stats / train_edge.compute_edge) ----------
  function stats(rows, user) {
    const takes = rows.filter(r => r.decision === "long" || r.decision === "short" || r.kind === "take");
    const takeSet = new Set(takes);
    const skips = rows.filter(r => (r.decision === "skip" || r.kind === "skip" || r.kind === "hesitation" || r.skipped) && !takeSet.has(r));
    const resolved = takes.filter(r => (r.outcome || {}).window_result);
    const wins = resolved.filter(r => r.outcome.correct === true);
    return { user, n: rows.length, takes: takes.length, skips: skips.length, resolved: resolved.length, wins: wins.length,
             win_rate: resolved.length ? wins.length / resolved.length : null, path: "this phone" };
  }
  const mean = xs => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
  function pct(sorted, p) { if (!sorted.length) return null; if (sorted.length === 1) return sorted[0]; const k = (sorted.length - 1) * p, lo = Math.floor(k), hi = Math.ceil(k); if (lo === hi) return sorted[lo]; const w = k - lo; return sorted[lo] * (1 - w) + sorted[hi] * w; }
  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function bootMeans(v, n, seed) {
    if (!v.length) return { mean: null, ci_low: null, ci_high: null, n: 0 };
    const r = rng(seed), k = v.length, out = new Float64Array(n);
    for (let i = 0; i < n; i++) { let a = 0; for (let j = 0; j < k; j++) a += v[Math.floor(r() * k)]; out[i] = a / k; }
    const s = Array.from(out).sort((a, b) => a - b);
    return { mean: mean(v), ci_low: pct(s, 0.025), ci_high: pct(s, 0.975), n: k };
  }
  function bootDiff(u, p, n, seed) {
    if (!u.length || !p.length) return { mean: null, ci_low: null, ci_high: null, n: 0 };
    const r = rng(seed), k = u.length, out = new Float64Array(n);
    for (let i = 0; i < n; i++) { let a = 0, b = 0; for (let j = 0; j < k; j++) { a += u[Math.floor(r() * k)]; b += p[Math.floor(r() * p.length)]; } out[i] = a / k - b / k; }
    const s = Array.from(out).sort((a, b) => a - b); const um = mean(u) || 0, rm = mean(p) || 0;
    return { mean: um - rm, ci_low: pct(s, 0.025), ci_high: pct(s, 0.975), n: k, user_mean: um, random_mean: rm };
  }
  const netBps = r => { const v = (r.outcome || {}).net_bps; return v == null || isNaN(Number(v)) ? null : Number(v); };
  const winCorrect = r => { const o = r.outcome || {}; return ("correct" in o && o.correct != null) ? !!o.correct : null; };
  function rMult(r) { const n = netBps(r), e = r.price, s = r.stop; if (s == null || !e || n == null) return null; const risk = Math.abs(e - s) / e * 10000; return risk <= 1e-6 ? null : n / risk; }
  function randNet(r, side) {
    const o = r.outcome || {}; const fees = Number(o.fees_bps || 2 * FEE); const net = o.net_bps;
    if (net == null || !(r.decision === "long" || r.decision === "short")) {
      const wr = o.window_result, px0 = r.price || o.target_line, end = o.end_price;
      if ((wr === "up" || wr === "down") && px0 && end) { let raw = (end - px0) / px0 * 10000; if (side === "short") raw = -raw; return raw - fees; }
      return null;
    }
    let raw = Number(net) + fees; if (side !== r.decision) raw = -raw; return raw - fees;
  }
  function verdictFrom(n, lo, hi, pt) {
    if (n < MIN_TAKES || lo == null || hi == null || pt == null) return "not enough data yet";
    if (lo > 0) return "edge looks real"; if (hi < 0) return "no edge yet"; return pt > 0 ? "possible edge" : "no edge yet";
  }
  function verdictDetail(v, n, d) {
    if (v === "not enough data yet") return `${n} takes so far; need ${MIN_TAKES} before a verdict. Keep mixing takes and skips. This is not a no — we just cannot tell yet.`;
    const f = x => x == null ? "—" : (x >= 0 ? "+" : "") + x.toFixed(1) + " bps";
    const band = `your average after fees minus random is ${f(d.mean)} (95% CI ${f(d.ci_low)} to ${f(d.ci_high)})`;
    if (v === "edge looks real") return `The confidence interval sits entirely above random: ${band}. Still paper, still out-of-sample later, but this is the first honest 'maybe this is real'.`;
    if (v === "possible edge") return `You're ahead of random on average, but the confidence interval still includes 'no difference': ${band}.`;
    return `The numbers do not yet beat random after fees: ${band}.`;
  }
  function computeEdge(rows) {
    const takes = rows.filter(r => r.decision === "long" || r.decision === "short");
    const skips = rows.filter(r => r.decision === "skip");
    const wres = takes.filter(r => winCorrect(r) !== null), wwins = wres.filter(r => winCorrect(r));
    const ub = takes.map(netBps).filter(v => v != null), uw = wres.map(r => winCorrect(r) ? 1 : 0), ur = takes.map(rMult).filter(v => v != null);
    const rb = [], rw = [];
    (takes.length ? takes : wres).forEach(r => ["long", "short"].forEach(side => { const nb = randNet(r, side); if (nb == null) return; rb.push(nb);
      const wr = (r.outcome || {}).window_result; rw.push(wr === "up" ? (side === "long" ? 1 : 0) : wr === "down" ? (side === "short" ? 1 : 0) : 0); }));
    const bd = (ub.length && rb.length) ? bootDiff(ub, rb, 2000, 7) : { mean: null, ci_low: null, ci_high: null, n: 0, user_mean: mean(ub), random_mean: mean(rb) };
    const verdict = verdictFrom(takes.length, bd.ci_low, bd.ci_high, bd.mean);
    return { n_marks: rows.length, n_takes: takes.length, n_skips: skips.length,
      window: { resolved: wres.length, wins: wwins.length, win_rate: wres.length ? wwins.length / wres.length : null },
      avg_net_bps: mean(ub), avg_r: mean(ur), n_with_stop: ur.length,
      random: { n_pool: rb.length, avg_net_bps: mean(rb), win_rate: mean(rw) },
      vs_random_bps: bd, verdict, verdict_detail: verdictDetail(verdict, takes.length, bd),
      fee_note: `${FEE} bps/side Coinbase Intro-like estimate (~${2 * FEE} bps round trip)` };
  }

  // ---------- practice payload ----------
  async function enrich(name, v) {
    const ids = v.ids || [], completed = v.completed || []; const by = {};
    (await decisions(name)).forEach(r => { if (ids.includes(r.session_id)) (by[r.session_id] = by[r.session_id] || []).push(r); });
    let right = 0, judged = 0;
    ids.forEach((sid, i) => {
      if (i >= completed.length || !completed[i]) return;
      const recs = by[sid] || []; const t = recs.filter(r => (r.decision === "long" || r.decision === "short") && r.kind !== "skip" && r.kind !== "hesitation");
      judged += 1; if (!t.length) return; const last = t[t.length - 1]; let win = last.win; if (win == null) win = (last.outcome || {}).win;
      if (win === true || (typeof last.r_multiple === "number" && last.r_multiple > 0)) right += 1;
    });
    v.called_right = right; v.called_of = judged; v.pack_total = ids.length || parseInt(v.total, 10) || 5; return v;
  }
  async function practicePayload(name, make, blind) {
    name = requirePlayer(name); await saveProfile(name);
    let v;
    if (make) v = await getOrMakeToday(name, blind);
    else {
      const st = await loadPractice(name), today = todayET(), day = (st.days || {})[today];
      if (day && day.ids && day.ids.length) v = await getOrMakeToday(name, !!day.blind);
      else v = { player: name, date_et: today, streak: liveStreak(st, today), rotations: parseInt(st.rotations, 10) || 0, seen: (st.seen_ids || []).length,
                 done: 0, total: 5, blind: !!blind, just_created: false, complete: false, sessions: [], ids: [], completed: [], pool: (await sessions()).length, awaiting_start: true };
    }
    const rows = await decisions(name);
    const e = computeEdge(rows);
    v.edge = { n_marks: e.n_marks, n_takes: e.n_takes, n_skips: e.n_skips, window_win_rate: e.window.win_rate, avg_r: e.avg_r, avg_net_bps: e.avg_net_bps,
               verdict: e.verdict, verdict_detail: e.verdict_detail, vs_random_bps: e.vs_random_bps, fee_note: e.fee_note };
    v.stats = stats(rows, name);
    await enrich(name, v);
    v.privacy = "Your marks stay on this phone. Nothing is uploaded. If you want to help build the bot, use Export my data and send the file yourself.";
    return v;
  }

  // ---------- engine sessions ----------
  const ENG = new Map();
  async function startEngine(body) {
    const name = requirePlayer(body.user || body.player); const blind = !!body.blind;
    let mode = String(body.mode || body.practice_mode || "daily5").toLowerCase();
    if (mode === "free_practice" || mode === "open") mode = "free";
    if (mode !== "free") mode = "daily5";
    const want = String(body.session_id || body.tape || "").trim();
    const symbol = String(body.symbol || "").trim();
    let sid = null, startChoice = body.start_choice || (mode === "free" ? "random" : "pack");
    let ids = [], done = [];
    if (mode === "free") {
      const cat = await catalog();
      const pool = (cat.sessions || []).filter(s => !symbol || s.symbol === symbol);
      if (want && pool.some(s => s.id === want)) { sid = want; startChoice = "picked"; }
      else {
        if (!pool.length) { const e = new Error("No practice windows for that market."); e.status = 404; throw e; }
        sid = pool[Math.floor(Math.random() * pool.length)].id; startChoice = "random";
      }
    } else {
      const v = await getOrMakeToday(name, blind);
      ids = v.ids || []; done = v.completed || [];
      if (want && ids.includes(want)) sid = want;
      else { for (let i = 0; i < ids.length; i++) if (i >= done.length || !done[i]) { sid = ids[i]; break; } if (!sid) sid = ids[0] || ""; }
    }
    const sess = await getSession(sid); if (!sess) { const e = new Error("Unknown practice session " + sid); e.status = 404; throw e; }
    const data = await sessionData(sid);
    const eng = new E.TrainEngine(data, name, mode === "free" ? blind : blind);
    eng.practice_mode = mode; eng.start_choice = startChoice;
    try { if (body.left_tf || body.right_tf) eng.set_view(body.left_tf || null, body.right_tf || null); } catch (e) {}
    ENG.set(eng.session_id, eng); while (ENG.size > 4) ENG.delete(ENG.keys().next().value);
    await logEvent({ user: name, session_id: eng.session_id, tape: eng.session_key, type: "session_open",
      payload: { tape: eng.session_key, blind: eng.blind, kind: eng.tape_kind, mode, start_choice: startChoice, symbol: eng.symbol, left_tf: eng.left_tf, right_tf: eng.right_tf } }, eng);
    if (mode !== "free") prefetch(ids.filter((x, i) => !done[i] && x !== sid));
    return { ok: true, session_id: eng.session_id, state: eng.public_state() };
  }
  async function windowsPayload(symbol) {
    const cat = await catalog();
    const E = G.TeamEngine;
    const rows = (cat.sessions || []).filter(s => !symbol || s.symbol === symbol).map(s => {
      const fast = s.fast_seconds || (s.kind === "10s" ? 10 : 60);
      const tfs = E.availableTfs(fast, s.kind);
      return { id: s.id, symbol: s.symbol, display_symbol: s.display_symbol || E.displaySymbolOf(s.symbol),
        asset_class: s.asset_class, kind: s.kind, weekday: s.weekday, start_clock_et: s.start_clock_et, hours: s.hours,
        fast_seconds: fast, slow_seconds: s.slow_seconds, available_tfs: tfs, available_tf_labels: tfs.map(E.tfLabel) };
    });
    return { windows: rows, n: rows.length, symbol: symbol || null };
  }
  function dashboardFrom(rows, month) {
    const NOTIONAL = 1000;
    const isTake = r => !(r.kind === "skip" || r.kind === "hesitation") && (r.kind === "take" || r.decision === "long" || r.decision === "short");
    const netBps = r => { const v = r.net_bps != null ? r.net_bps : (r.outcome && r.outcome.net_bps); return v == null ? null : Number(v); };
    const win = r => r.win != null ? !!r.win : (r.outcome && r.outcome.correct != null ? !!r.outcome.correct : (netBps(r) == null ? null : netBps(r) > 0));
    const etDate = r => {
      if (r.ts_unix_ms) { try { const p = etParts(r.ts_unix_ms); return `${p.year}-${p.month}-${p.day}`; } catch (e) {} }
      const s = String(r.ts_et || ""); const m = s.match(/\d{4}-\d{2}-\d{2}/); return m ? m[0] : null;
    };
    const takes = rows.filter(isTake);
    const by = {};
    rows.forEach(r => {
      const d = etDate(r); if (!d) return;
      if (!by[d]) by[d] = { pnl: 0, takes: 0, wins: 0, skips: 0 };
      if (isTake(r)) { by[d].takes++; const b = netBps(r); if (b != null) by[d].pnl += NOTIONAL * b / 10000; if (win(r)) by[d].wins++; }
      else by[d].skips++;
    });
    const pnls = takes.map(netBps).filter(v => v != null);
    const rs = takes.map(r => r.r_multiple).filter(v => v != null).map(Number);
    const wins = takes.map(win).filter(v => v != null);
    const nTakes = takes.length;
    const winRate = wins.length ? wins.filter(Boolean).length / wins.length : null;
    const avgR = rs.length ? rs.reduce((a,b)=>a+b,0)/rs.length : null;
    const avgBps = pnls.length ? pnls.reduce((a,b)=>a+b,0)/pnls.length : null;
    const net = pnls.reduce((a,b)=>a+b,0) * NOTIONAL / 10000;
    const ym = month || etStamp().slice(0,7);
    const days = Object.keys(by).filter(d => d.startsWith(ym)).sort().map(d => {
      const c = by[d]; const wr = c.takes ? c.wins/c.takes : null;
      return { date: d, day: Number(d.slice(8)), pnl: Math.round(c.pnl*100)/100, takes: c.takes, wins: c.wins, skips: c.skips, win_rate: wr,
        tone: c.takes && c.pnl>0 ? "good" : (c.takes && c.pnl<0 ? "bad" : (c.takes ? "flat" : "empty")) };
    });
    let score = null, ready = false, note = "Need 10 takes for a practice score.";
    if (nTakes >= 10) {
      const wr = winRate || 0, rComp = Math.max(0, Math.min(1, ((avgR||0)+0.5)/2)), vs = Math.max(0, Math.min(1, ((avgBps||0)+20)/80));
      score = Math.max(0, Math.min(100, Math.round(40*wr + 30*rComp + 15*vs + 15*0.5)));
      ready = true; note = nTakes >= 50 ? null : "After 50 takes we'll say if there's an edge.";
    }
    return { month: ym, paper: true, notional_usd: NOTIONAL, local_only: true, n_decisions: rows.length, n_takes: nTakes,
      n_skips: rows.length - nTakes, net_pnl_usd: Math.round(net*100)/100, win_rate: winRate, avg_r: avgR, avg_net_bps: avgBps,
      days, practice_score: { score, ready, n_takes: nTakes, note, edge_ready: nTakes >= 50 },
      fee_note: "Paper P&L uses $1,000 per take and 15 bps/side fees already in net_bps." };
  }
  function kindOf(decision, b) {
    if (["take", "skip", "fomo", "hesitation"].includes(b.kind)) return b.kind;
    if (b.fomo || b.chased) return "fomo"; if (b.hesitated && decision === "skip") return "hesitation"; if (decision === "skip") return "skip"; return "take";
  }
  function rMultiple(decision, entry, stop, target, exitPx) {
    if (!(decision === "long" || decision === "short") || entry == null || stop == null) return null;
    const risk = Math.abs(entry - stop); if (risk <= 0) return null;
    if (exitPx != null) return (decision === "long" ? exitPx - entry : entry - exitPx) / risk;
    if (target == null) return null; return Math.abs(target - entry) / risk;
  }
  function convertDrawings(eng, list) {
    return (list || []).map(d => {
      if (!d || typeof d !== "object") return d; const it = Object.assign({}, d);
      ["price", "price1", "price2", "startPrice", "endPrice", "midPrice", "offset", "priceA", "priceB", "entry", "stop", "target"].forEach(k => { if (it[k] != null && it[k] !== "") it[k] = eng.from_display(Number(it[k])); });
      const pts = it.points || it.pts;
      if (Array.isArray(pts)) {
        // the page stores points as {t, p}; older shapes used {price}
        const np = pts.map(p => { if (!p || typeof p !== "object") return p; const q = Object.assign({}, p);
          ["p", "price"].forEach(k => { if (q[k] != null && q[k] !== "") q[k] = eng.from_display(Number(q[k])); }); return q; });
        if ("points" in it) it.points = np; if ("pts" in it) it.pts = np;
      }
      return it;
    });
  }
  async function snapshotPNG() {
    try { if (typeof G.__teamSnapshot === "function") return await G.__teamSnapshot(); } catch (e) {}
    return null;
  }
  async function recordMark(eng, b) {
    let decision = String(b.decision || "skip").toLowerCase().trim();
    if (decision === "up" || decision === "buy") decision = "long"; if (decision === "down" || decision === "sell") decision = "short";
    if (!["long", "short", "skip"].includes(decision)) throw new Error("decision must be long, short, or skip");
    const conv = v => (v == null || v === "") ? null : Number(eng.from_display(Number(v)));
    let reasons = b.reasons || []; if (typeof reasons === "string") reasons = [reasons];
    const stop = conv(b.stop), target = conv(b.target);
    const { rec } = eng.build_record(decision, reasons.slice(), b.note || "", stop, target);
    const nowMs = Date.now(), outcome = rec.outcome || {}, entry = rec.price, kind = kindOf(decision, b);
    const skipped = decision === "skip" || kind === "skip" || kind === "hesitation";
    const labels = tapeLabels({ kind: eng.tape_kind });
    Object.assign(rec, {
      schema_version: SCHEMA_VERSION, app_name: APP_NAME, app_version: APP_VERSION, platform: PLATFORM, web_build: WEB_BUILD,
      player: eng.user, player_slug: slugify(eng.user), kind, tape_kind: eng.tape_kind, session_id: eng.session_key, engine_id: eng.session_id,
      symbol: eng.symbol, regime: eng.regime, blind: !!eng.blind, ts_unix_ms: nowMs, ts_et: etStamp(nowMs), entry_time: rec.clock_et,
      entry_price: entry, side: (decision === "long" || decision === "short") ? decision : null,
      sl_tp_adjustments: b.sl_adjustments || b.sl_tp_adjustments || [], exit_reason: skipped ? null : outcome.exit, exit_time: null,
      exit_price: skipped ? null : outcome.exit_price, reasons: reasons.slice(), confidence: b.confidence == null ? null : b.confidence,
      drawings: convertDrawings(eng, b.drawings || []), drawings_price_space: "real", audio_path: b.audio_id || b.audio_path || null, transcript: b.transcript == null ? null : b.transcript,
      ohlcv_fast: rec.ohlcv_10s || [], r_multiple: rMultiple(decision, entry, stop, target, outcome.exit_price), win: outcome.correct,
      time_to_decision_ms: b.time_to_decision_ms == null ? null : b.time_to_decision_ms, time_spent_ms: b.time_spent_ms == null ? null : b.time_spent_ms,
      replay_speed: b.replay_speed == null ? null : b.replay_speed, side_flips: b.side_flips || 0, hesitated: !!b.hesitated, chased: !!(b.chased || b.fomo),
      skipped, fast_seconds: eng.fast_seconds, slow_seconds: eng.slow_seconds, target_line_ts: (rec.window || {}).start_clock_et,
      target_line_px: (rec.window || {}).target || outcome.target_line, fees_bps: (decision === "long" || decision === "short") ? outcome.fees_bps : 0,
      hidden_until_marked: true, slow_label: labels.slow_label, fast_label: labels.fast_label,
      mode: eng.practice_mode || b.mode || "daily5", practice_mode: eng.practice_mode || b.mode || "daily5",
      start_choice: eng.start_choice || b.start_choice || null, platform: PLATFORM,
      left_tf_seconds: eng.left_tf || eng.slow_seconds, right_tf_seconds: eng.right_tf || eng.fast_seconds,
      visible_tfs: [eng.left_tf || eng.slow_seconds, eng.right_tf || eng.fast_seconds],
      available_tfs: eng.available_tfs ? eng.available_tfs() : [],
      cursor_ts: rec.cursor_ts || (eng.now && eng.now().ts), cursor_index: rec.cursor_index || eng.cursor,
      now_time_masked: eng.mask_ts ? eng.mask_ts(eng.now().ts) : null,
      structure_tags: b.structure_tags || [], setup_tags: b.setup_tags || reasons.slice(), notes: b.note || "",
      size: b.size, tool_usage: (b.tool_usage && typeof b.tool_usage === "object") ? b.tool_usage : {},
      magnet_on: !!b.magnet_on, replay_speeds_used: b.replay_speeds_used || (b.replay_speed != null ? [b.replay_speed] : []),
      visible_bar_counts: { left: ((rec.ohlcv_by_tf || {})[String(eng.left_tf || eng.slow_seconds)] || rec.ohlcv_1m || []).length,
                            right: ((rec.ohlcv_by_tf || {})[String(eng.right_tf || eng.fast_seconds)] || rec.ohlcv_fast || rec.ohlcv_10s || []).length },
    });
    rec.audio_id = b.audio_id == null ? null : b.audio_id; rec.sl_adjustments = rec.sl_tp_adjustments;
    rec.chart_png = null;
    const png = await snapshotPNG();
    if (png) {
      try { await putFile(eng.user, "charts/" + rec.id + ".png", png, "image/png"); rec.chart_png = rec.id + ".png"; }
      catch (e) { console.warn("chart picture not saved", e); }   // the call itself must still be saved
    }
    await appendDecision(eng.user, rec);
    eng.marks.push({ id: rec.id, decision });
    if (decision === "long" || decision === "short") eng.open_trade = { mark_id: rec.id, decision, entry: rec.price, entry_clock_et: rec.clock_et, stop, target,
      confidence: rec.confidence, adjustments: (rec.sl_tp_adjustments || []).slice(), window_outcome: rec.outcome };
    await logEvent({ user: eng.user, session_id: eng.session_id, tape: eng.session_key, type: !skipped ? "mark_submit" : (kind === "skip" ? "skip" : kind),
                     payload: { decision, kind, mark_id: rec.id } }, eng);
    const slim = Object.assign({}, rec); delete slim.ohlcv_1m; delete slim.ohlcv_10s; delete slim.ohlcv_fast;
    return { ok: true, record: slim, state: eng.public_state(), stats: stats(await decisions(eng.user), eng.user) };
  }
  async function applyAdjust(eng, b) {
    const conv = v => (v == null || v === "") ? null : Number(eng.from_display(Number(v)));
    const pub = eng.adjust_open_trade(conv(b.stop), conv(b.target));
    const t = eng.open_trade || {};
    if (t.mark_id) await patchDecision(eng.user, t.mark_id, { stop: t.stop, target: t.target, sl_adjustments: t.adjustments || [], sl_tp_adjustments: t.adjustments || [] });
    if (["drag", "sl_drag", "tp_drag", undefined, null].includes(b.source)) {
      const typ = (b.which === "sl" || b.source === "sl_drag") ? "sl_drag" : ((b.which === "tp" || b.source === "tp_drag") ? "tp_drag" : "sl_drag");
      await logEvent({ user: eng.user, session_id: eng.session_id, tape: eng.session_key, type: typ, payload: { stop: t.stop, target: t.target } }, eng);
    }
    return { ok: true, open_trade: pub, state: eng.public_state() };
  }
  async function applyExit(eng, b) {
    const reason = String(b.reason || "manual").trim() || "manual";
    let price = (b.price == null || b.price === "") ? null : Number(eng.from_display(Number(b.price)));
    const ot = Object.assign({}, eng.open_trade || {}); const markId = ot.mark_id;
    const closed = eng.close_open_trade(reason, price);
    if (markId && closed.close) {
      const c = closed.close; const entry = c.entry || ot.entry, stop = c.stop || ot.stop, side = c.decision || ot.decision || "long", exitPx = c.exit_price || c.price;
      const r = rMultiple(side, entry, stop, ot.target, exitPx);
      Object.assign(c, { entry, stop, decision: side, r_multiple: r, clock_et: c.exit_clock_et || c.clock_et });
      await patchDecision(eng.user, markId, { outcome: c, manual_exit: c, exit_reason: reason, exit_time: c.exit_clock_et || c.clock_et || etStamp(), exit_price: exitPx, r_multiple: r });
    }
    await logEvent({ user: eng.user, session_id: eng.session_id, tape: eng.session_key, type: "exit_click", payload: { reason, mark_id: markId } }, eng);
    return { ok: true, closed, state: eng.public_state(), stats: stats(await decisions(eng.user), eng.user) };
  }
  async function endSession(eng) {
    if (eng.open_trade) await applyExit(eng, { reason: "window" });
    eng.status = "ended";
    const v = await markSessionDone(eng.user, eng.session_key);
    await logEvent({ user: eng.user, session_id: eng.session_id, tape: eng.session_key, type: "session_close", payload: { regime: eng.regime, symbol: eng.symbol } }, eng);
    await enrich(eng.user, v);
    const rows = await decisions(eng.user); const e = computeEdge(rows);
    v.edge = { n_marks: e.n_marks, n_takes: e.n_takes, n_skips: e.n_skips, window_win_rate: e.window.win_rate, avg_r: e.avg_r, avg_net_bps: e.avg_net_bps,
               verdict: e.verdict, verdict_detail: e.verdict_detail, vs_random_bps: e.vs_random_bps, fee_note: e.fee_note };
    return { ok: true, state: eng.public_state(), summary: eng.summary(), stats: stats(rows, eng.user), practice: v };
  }
  async function stepEngine(eng, b) {
    let st;
    if (b.jump_window) st = eng.jump_to_next_window();
    else if (b.seconds != null && b.seconds !== "" && Number(b.seconds) !== 0) st = eng.jump_seconds(Number(b.seconds));
    else st = eng.step(parseInt(b.n || 1, 10));
    if (st.just_closed && st.just_closed.mark_id && st.just_closed.close) {
      const c = st.just_closed.close;
      await patchDecision(eng.user, st.just_closed.mark_id, { outcome: c, auto_exit: c, exit_reason: c.reason || "auto", exit_price: c.price || c.exit_price });
    }
    return st;
  }
  const EXT = m => /mp4|m4a|aac/.test(m) ? "m4a" : /ogg/.test(m) ? "ogg" : /wav/.test(m) ? "wav" : "webm";
  async function saveAudio(eng, b) {
    const name = b.user || b.player || (eng ? eng.user : "");
    requirePlayer(name);
    let raw = b.data || b.data_b64 || ""; if (raw.startsWith("data:")) raw = raw.split(",", 2)[1];
    const bin = Uint8Array.from(atob(raw), ch => ch.charCodeAt(0)); if (!bin.length) throw new Error("empty audio");
    const mime = b.mime || "audio/mp4"; const aid = uuidHex(); const ext = EXT(mime);
    const rec = { id: aid, user: name, kind: b.kind === "narration" ? "narration" : "note", session_id: b.session_id || "", mark_id: b.mark_id || null,
      tape: (eng ? eng.session_key : "") || b.tape || "", replay_ts: b.replay_ts != null ? parseInt(b.replay_ts, 10) : (eng ? eng.mask_ts(eng.now().ts) : null),
      clock_et: (eng ? eng.public_state().clock_et : "") || b.clock_et || "", duration_ms: b.duration_ms != null ? parseInt(b.duration_ms, 10) : null,
      mime, path: `${aid}.${ext}`, bytes: bin.length, created_et: etStampShort(), cues: b.cues || [], transcript: null, transcript_status: "not_attempted_on_phone" };
    await putFile(name, `audio/${aid}.${ext}`, new Blob([bin], { type: mime }), mime);
    await putFile(name, `audio/${aid}.json`, new Blob([JSON.stringify(rec, null, 2)], { type: "application/json" }), "application/json");
    return { ok: true, audio: rec };
  }

  // ---------- export (same layout and hashes as team_export.export_player) ----------
  async function sha256(buf) { const h = await crypto.subtle.digest("SHA-256", buf); return Array.from(new Uint8Array(h), b => b.toString(16).padStart(2, "0")).join(""); }
  function sortedJSON(v) {
    if (Array.isArray(v)) return "[" + v.map(sortedJSON).join(",") + "]";
    if (v && typeof v === "object") return "{" + Object.keys(v).sort().map(k => JSON.stringify(k) + ":" + sortedJSON(v[k])).join(",") + "}";
    return JSON.stringify(v);
  }
  // Python json.dumps(..., ensure_ascii=True) escapes non-ASCII; mirror it for the integrity payload
  const asciiJSON = s => s.replace(/[\u007f-\uffff]/g, c => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
  async function makeExport(b) {
    const name = requirePlayer(b.user || b.player);
    if (b.consent !== true) throw new Error("Export requires your consent. Nothing is sent automatically.");
    const slug = slugify(name);
    if (!(await profiles()).find(p => p.slug === slug)) { const e = new Error(`No local data for ${name} yet. Play a session first.`); e.status = 404; throw e; }
    const consentMs = parseInt(b.consent_ts_unix_ms, 10) || Date.now();
    const alias = String(b.alias || name).trim() || name;
    const enc = new TextEncoder(); const files = {};
    const prof = (await kvGet("profile:" + slug)) || {};
    files["profile.json"] = enc.encode(JSON.stringify(prof, null, 2));
    files["practice.json"] = enc.encode(JSON.stringify(await loadPractice(name), null, 2));
    const decs = (await decisions(name)).map(r => b.no_audio ? Object.assign({}, r, { audio_path: null, audio_id: null, transcript: null }) : r), evs = (await byslug("events", slug)).map(strip);
    files["decisions.jsonl"] = enc.encode(decs.map(r => JSON.stringify(r) + "\n").join(""));
    files["events.jsonl"] = enc.encode(evs.map(r => JSON.stringify(r) + "\n").join(""));
    // Op-Lock In: the player can leave voice notes out of the file (they are optional in schema v2)
    for (const f of await byslug("files", slug)) { if (b.no_audio && /^audio\//.test(f.rel)) continue; files[f.rel] = new Uint8Array(f.data ? f.data : await f.blob.arrayBuffer()); }
    try { const r = await fetchReal(BASE + "TEAM_SCHEMA.md"); files["TEAM_SCHEMA.md"] = new Uint8Array(await r.arrayBuffer()); }
    catch (e) { files["TEAM_SCHEMA.md"] = enc.encode(`# Team arena export schema v${SCHEMA_VERSION}\n`); }
    const fileSha = {};
    for (const rel of Object.keys(files).sort()) fileSha[rel] = await sha256(files[rel]);
    const integrity = await sha256(enc.encode(asciiJSON(sortedJSON({ schema_version: SCHEMA_VERSION, file_sha256: fileSha }))));
    const now = Date.now();
    const manifest = { schema_version: SCHEMA_VERSION, app_name: APP_NAME, app_version: APP_VERSION, platform: PLATFORM, web_build: WEB_BUILD,
      player: name, alias, player_slug: slug, consent: true, consent_ts_unix_ms: consentMs, consent_ts_et: etStamp(consentMs),
      exported_et: etStamp(now), exported_unix_ms: now, n_decisions: decs.length, n_events: evs.length, file_sha256: fileSha, integrity_sha256: integrity,
      local_only_note: "This file was built on the player's phone. Nothing was uploaded. The player chose to export it and may send it if they want." };
    files["manifest.json"] = enc.encode(JSON.stringify(manifest, null, 2) + "\n");
    const zip = new G.JSZip();
    Object.keys(files).sort().forEach(rel => zip.file(rel, files[rel], { date: new Date(now) }));
    const blob = await zip.generateAsync({ type: "blob", compression: "DEFLATE", mimeType: "application/zip" });
    const fname = `${slugify(alias)}_${now}.zip`;
    return { blob, manifest, fname };
  }

  // ---------- router + fetch shim ----------
  function J(obj, status) { return new Response(JSON.stringify(obj), { status: status || 200, headers: { "Content-Type": "application/json" } }); }
  async function route(method, path, q, body) {
    const getEng = () => { const e = ENG.get(body.session_id); if (!e) { const er = new Error("No training session. Start one first."); er.status = 404; throw er; } return e; };
    if (method === "GET") {
      if (path === "/api/team/profiles") { const c = await catalog(); const m = Object.assign({}, c); delete m.sessions;
        return J({ profiles: await profiles(), note: "These names exist only on this phone. Nothing is shared with anyone else.", app_name: APP_NAME, app_version: APP_VERSION, schema_version: SCHEMA_VERSION, pool: m }); }
      if (path === "/api/team/practice") return J(await practicePayload(q.get("player") || q.get("user") || "", ["1", "true", "yes"].includes(q.get("make") || ""), ["1", "true", "yes"].includes(q.get("blind") || "")));
      if (path === "/api/train/stats") { const u = q.get("user") || q.get("player"); if (!u) return J({ error: "Pick a player name first." }, 400); return J({ stats: stats(await decisions(u), u) }); }
      if (path === "/api/train/edge") { const u = q.get("user") || q.get("player"); return J(computeEdge(await decisions(u))); }
      if (path === "/api/team/windows" || path === "/api/train/windows") return J(await windowsPayload(q.get("symbol") || ""));
      if (path === "/api/team/dashboard" || path === "/api/train/dashboard") {
        const u = q.get("player") || q.get("user"); if (!u) return J({ error: "Pick a player name first." }, 400);
        return J(Object.assign({ player: u }, dashboardFrom(await decisions(u), q.get("month") || null)));
      }
      return J({ error: "Not found" }, 404);
    }
    if (path === "/api/team/profiles") { const rec = await saveProfile(body.name || body.player || body.user || ""); return J({ ok: true, profile: rec, profiles: await profiles() }); }
    if (path === "/api/team/practice") return J(await practicePayload(body.player || body.user || "", body.make !== false, !!body.blind));
    if (path === "/api/team/event") return J(await logEvent(body, ENG.get(body.session_id)));
    if (path === "/api/team/export") { const r = await makeExport(body);
      return new Response(r.blob, { status: 200, headers: { "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="${r.fname}"`, "X-Integrity-SHA256": r.manifest.integrity_sha256, "X-Filename": r.fname } }); }
    if (path === "/api/train/start" || path === "/api/team/start") return J(await startEngine(body));
    if (path === "/api/train/audio") return J(await saveAudio(ENG.get(body.session_id), body));
    const e = getEng();
    if (/\/(step|jump)$/.test(path)) return J(await stepEngine(e, body));
    if (/\/mark$/.test(path)) return J(await recordMark(e, body));
    if (/\/adjust$/.test(path)) return J(await applyAdjust(e, body));
    if (/\/exit$/.test(path)) return J(await applyExit(e, body));
    if (/\/end$/.test(path)) return J(await endSession(e));
    if (/\/(view|tf)$/.test(path)) {
      try { return J(e.set_view(body.left_tf, body.right_tf)); }
      catch (err) { return J({ error: err.message || String(err) }, 400); }
    }
    return J({ error: "Not found" }, 404);
  }
  const fetchReal = G.fetch.bind(G);
  G.fetch = async function (input, init) {
    const url = new URL(typeof input === "string" ? input : input.url, location.href);
    const i = url.pathname.indexOf("/api/");
    if (i < 0) return fetchReal(input, init);
    const path = url.pathname.slice(i); const method = ((init && init.method) || "GET").toUpperCase();
    let body = {};
    if (init && init.body) { try { body = JSON.parse(init.body); } catch (e) { return J({ error: "Bad JSON: " + e.message }, 400); } }
    try { return await route(method, path, url.searchParams, body || {}); }
    catch (e) { return J({ error: e.message || String(e) }, e.status || (e instanceof TypeError ? 500 : 400)); }
  };
  G.TeamLocal = { slugify, todayET, yesterday, pickUnseen, computeEdge, stats, makeExport, profiles, decisions, etStamp, saveProfile, dashboardFrom, sha256, sortedJSON, asciiJSON, SCHEMA_VERSION,
    requestPersist: async () => { try { if (navigator.storage && navigator.storage.persist) return await navigator.storage.persist(); } catch (e) {} return false; },
    persisted: async () => { try { return navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted() : false; } catch (e) { return false; } },
    lastExport: () => kvGet("last_export"), setLastExport: ms => kvSet("last_export", ms), prefetch };
})(window);
