/* Replay engine for the iPhone build. A line-by-line port of the desktop
   trade_helper/train_engine.py (TrainEngine), fed by precomputed session files.
   Paper only. No network except loading the static session file. */
(function (G) {
  "use strict";
  const FEE_BPS_PER_SIDE = 15;
  const REASON_CHIPS = [
    "price at low RSI level", "price at high RSI level", "RSI level bounce",
    "support break + 2 candles confirm", "resistance break + 2 candles confirm",
    "EMA 9/21 cross", "EMA reclaim", "HH/HL structure", "LH/LL structure",
    "fakeout wait", "too choppy", "trend continuation", "above target line",
    "below target line", "custom",
  ];
  const DISPLAY = { "XAU-USD": "XAU/USD", "EUR-USD": "EUR/USD", "GBP-USD": "GBP/USD", "USD-JPY": "USD/JPY", "AUD-USD": "AUD/USD", "USD-CAD": "USD/CAD" };
  const displaySymbolOf = s => DISPLAY[s] || s || "";
  const TF_LABELS = { 10: "10 second", 60: "1 minute", 300: "5 minute", 900: "15 minute" };
  const tfLabel = s => TF_LABELS[Number(s)] || (s + "s");
  function availableTfs(fast, kind) {
    const out = [60, 300, 900];
    if ((fast || 60) <= 10 || kind === "10s") out.unshift(10);
    return out;
  }
  function aggregate(bars, tf, upto, src) {
    tf = Number(tf); const visible = bars.filter(c => c.ts <= upto);
    if (!visible.length) return [];
    if (src && Number(src) === tf) {
      const by = new Map(); visible.forEach(c => by.set(c.ts, c));
      return [...by.keys()].sort((a,b)=>a-b).map(ts => by.get(ts));
    }
    const buckets = new Map(), order = [];
    visible.forEach(c => {
      const b = Math.floor(c.ts / tf) * tf;
      if (!buckets.has(b)) { buckets.set(b, { ts: b, open: c.open, high: c.high, low: c.low, close: c.close, volume: c.volume || 0 }); order.push(b); }
      else { const o = buckets.get(b); o.high = Math.max(o.high, c.high); o.low = Math.min(o.low, c.low); o.close = c.close; o.volume += (c.volume || 0); }
    });
    return order.map(b => buckets.get(b));
  }


  const fmtCache = {};
  function etParts(ts) {
    const f = fmtCache.p || (fmtCache.p = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/New_York", weekday: "short", year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true }));
    const o = {};
    f.formatToParts(new Date(ts * 1000)).forEach(p => { o[p.type] = p.value; });
    return o;
  }
  function clockET(ts, withWeekday) {
    const p = etParts(ts);
    let hh = String(parseInt(p.hour, 10));           // strftime %I with leading 0 stripped
    if (hh === "0") hh = "12";
    const clock = `${hh}:${p.minute}:${p.second} ${(p.dayPeriod || "").toUpperCase()} ET`;
    return withWeekday === false ? clock : `${p.weekday} ${clock}`;
  }
  function clockHM(ts) {
    const p = etParts(ts);
    let hh = String(parseInt(p.hour, 10)); if (hh === "0") hh = "12";
    return `${hh}:${p.minute} ${(p.dayPeriod || "").toUpperCase()} ET`;
  }
  // ET offsets are whole hours, so ET 15-minute windows line up with UTC ones.
  function windowBounds(ts) { const s = Math.floor(ts / 900) * 900; return [s, s + 900]; }
  function fmtLeft(sec) { sec = Math.max(0, Math.floor(sec)); const m = Math.floor(sec / 60), s = sec % 60; return `${m}:${String(s).padStart(2, "0")}`; }
  const isLive = b => (b.volume || 0) > 0;

  function emaSeries(values, length) {
    const out = new Array(values.length).fill(null);
    if (length <= 0 || values.length < length) return out;
    let seed = 0; for (let i = 0; i < length; i++) seed += values[i];
    seed /= length; out[length - 1] = seed;
    const k = 2 / (length + 1); let prev = seed;
    for (let i = length; i < values.length; i++) { prev = k * values[i] + (1 - k) * prev; out[i] = prev; }
    return out;
  }
  function targetOpen(bars, startTs) {
    let prev = null;
    for (const c of bars) {
      if (c.ts === startTs) return c.open;
      if (c.ts > startTs) return prev === null ? c.open : prev.close;
      prev = c;
    }
    return prev ? prev.close : null;
  }
  function windowState(bars, nowTs, last) {
    const [start, end] = windowBounds(nowTs);
    const tgt = targetOpen(bars, start);
    let side;
    if (tgt == null) side = "unknown"; else if (last > tgt) side = "above"; else if (last < tgt) side = "below"; else side = "even";
    const left = Math.max(0, end - (nowTs + 10));
    return { start_ts: start, end_ts: end, target: tgt, last, side, seconds_left: left, start_clock_et: clockHM(start), end_clock_et: clockHM(end) };
  }
  function unpackBars(p) {
    const out = new Array(p.dt.length); let t = p.t0;
    for (let i = 0; i < p.dt.length; i++) {
      t += p.dt[i];
      out[i] = { ts: t, open: p.o[i], high: p.h[i], low: p.l[i], close: p.c[i], volume: p.v[i] };
    }
    return out;
  }
  function rleAt(rows, k) {
    let lo = 0, hi = rows.length - 1, ans = null;
    while (lo <= hi) { const mid = (lo + hi) >> 1; if (rows[mid][0] <= k) { ans = rows[mid][1]; lo = mid + 1; } else hi = mid - 1; }
    return ans;
  }
  function hex(n) { const a = new Uint8Array(n); crypto.getRandomValues(a); return Array.from(a, b => b.toString(16).padStart(2, "0")).join(""); }

  class TrainEngine {
    constructor(data, user, blind) {
      this.d = data;
      this.bars10 = unpackBars(data.f);
      this.bars1m = unpackBars(data.s);
      this.start_index = data.start; this.end_index = data.end; this.warmup = data.warmup;
      this.session_key = data.id; this.user = user;
      const m = data.meta || {};
      this.symbol = m.symbol; this.regime = m.regime; this.regime_label = m.regime_label;
      this.hours_tag = m.hours_tag; this.hours_label = m.hours_label;
      this.tape_kind = m.kind || "1m";
      this.fast_seconds = data.fast_seconds; this.slow_seconds = data.slow_seconds;
      this.blind = !!blind;
      this.session_id = hex(6);
      this.cursor = this.start_index; this.status = "open"; this.open_trade = null; this.marks = [];
      this._real_start = data.real_start; this._fake_start = data.fake_start; this._display_ref = data.display_ref;
      this._i1m = new Map(); this.bars1m.forEach((c, i) => this._i1m.set(c.ts, i));
      this.left_tf = this.slow_seconds || 60;
      this.right_tf = this.fast_seconds || 10;
      this.practice_mode = "daily5";
      this.start_choice = "pack";
    }
    available_tfs() { return availableTfs(this.fast_seconds || 10, this.tape_kind); }
    set_view(left, right) {
      const avail = this.available_tfs();
      if (left != null) { left = Number(left); if (!avail.includes(left)) throw new Error(tfLabel(left) + " is not available on this tape."); this.left_tf = left; }
      if (right != null) { right = Number(right); if (!avail.includes(right)) throw new Error(tfLabel(right) + " is not available on this tape."); this.right_tf = right; }
      return this.public_state();
    }
    bars_for_tf(tf, n) {
      tf = Number(tf); const nowTs = this.now().ts; const src = this.fast_seconds || 10;
      let bars;
      if (tf === (this.slow_seconds || 0) && this.bars1m.length) {
        bars = aggregate(this.bars1m, tf, nowTs, tf);
        const formed = aggregate(this.bars10, tf, nowTs, src);
        if (formed.length) { const last = formed[formed.length-1]; bars = bars.filter(c => c.ts < last.ts).concat([last]); }
      } else {
        bars = aggregate(this.bars10, tf, nowTs, src);
      }
      n = n == null ? 80 : n;
      const gap = tf <= 10 ? 300 : (tf <= 60 ? 720 : (tf >= 900 ? 10800 : 3600));
      return this._current_run(bars, n, gap);
    }
    to_display(p) { if (p == null || !this.blind || !this._display_ref) return p; return Number(p) / this._display_ref * 100; }
    from_display(p) { if (p == null || !this.blind || !this._display_ref) return p; return Number(p) / 100 * this._display_ref; }
    mask_ts(ts) { return this._fake_start + (ts - this._real_start); }
    now() { return this.bars10[this.cursor]; }
    _1m_upto(ts) {
      const step = this.slow_seconds || 60; const bucket = Math.floor(ts / step) * step;
      const out = this.bars1m.filter(c => c.ts < bucket);
      const nowTs = this.now().ts;
      const piece = this.bars10.filter(c => bucket <= c.ts && c.ts <= ts && c.ts <= nowTs);
      if (piece.length) {
        out.push({ ts: bucket, open: piece[0].open, high: Math.max(...piece.map(c => c.high)), low: Math.min(...piece.map(c => c.low)),
                   close: piece[piece.length - 1].close, volume: piece.reduce((a, c) => a + c.volume, 0) });
      } else if (this._i1m.has(bucket) && bucket <= ts) out.push(this.bars1m[this._i1m.get(bucket)]);
      return out;
    }
    _10s_upto() { const lo = Math.max(0, this.start_index - this.warmup); return this.bars10.slice(lo, this.cursor + 1); }
    _finish_advance(from) {
      let closed = this.close_if_hit(from, this.cursor);
      if (this.cursor >= this.end_index) { this.status = "ended"; if (this.open_trade) closed = this.close_open_trade("window"); }
      const st = this.public_state(); if (closed) st.just_closed = closed; return st;
    }
    step(n) {
      if (this.status !== "open") return this.public_state();
      const start = this.cursor, need = Math.max(1, parseInt(n || 1, 10)); let adv = 0, skipped = 0;
      while (adv < need && this.cursor < this.end_index) {
        this.cursor += 1;
        if (isLive(this.bars10[this.cursor])) { adv += 1; skipped = 0; } else { skipped += 1; if (skipped > 360) break; }
      }
      return this._finish_advance(start);
    }
    jump_seconds(seconds) {
      if (this.status !== "open") return this.public_state();
      const start = this.cursor; seconds = Math.max(1, Math.floor(seconds));
      const target = this.now().ts + seconds;
      while (this.cursor < this.end_index && this.bars10[this.cursor + 1].ts <= target) this.cursor += 1;
      if (this.cursor < this.end_index && !isLive(this.bars10[this.cursor])) {
        let j = this.cursor; while (j < this.end_index && !isLive(this.bars10[j])) j += 1;
        if (isLive(this.bars10[j])) this.cursor = j;
      }
      return this._finish_advance(start);
    }
    jump_to_next_window() {
      if (this.status !== "open") return this.public_state();
      const start = this.cursor; const nxt = windowBounds(this.now().ts)[1];
      for (let i = this.cursor + 1; i <= this.end_index; i++) if (this.bars10[i].ts >= nxt) { this.cursor = i; return this._finish_advance(start); }
      this.cursor = this.end_index; return this._finish_advance(start);
    }
    _current_run(bars, n, gap) {
      const live = bars.filter(isLive);
      if (!live.length) return bars.slice(-n);
      const out = [];
      for (let i = live.length - 1; i >= 0; i--) {
        const c = live[i];
        if (out.length && (out[out.length - 1].ts - c.ts) > gap) break;
        out.push(c); if (out.length >= n) break;
      }
      return out.reverse();
    }
    _visible_10s() { const fast = this.fast_seconds || 10; return this._current_run(this._10s_upto(), fast <= 10 ? 120 : 80, fast <= 10 ? 300 : 720); }
    _visible_1m() { return this._current_run(this._1m_upto(this.now().ts), 80, (this.slow_seconds || 60) <= 60 ? 720 : 3600); }
    _pack_bars(bars) {
      const by = new Map(); bars.forEach(c => by.set(c.ts, c));
      return [...by.keys()].sort((a, b) => a - b).map(ts => { const c = by.get(ts); return {
        time: this.mask_ts(c.ts), open: this.to_display(c.open), high: this.to_display(c.high), low: this.to_display(c.low), close: this.to_display(c.close), volume: c.volume }; });
    }
    _k() { return this.cursor - this.start_index; }
    _snap() {
      const k = this._k(), S = this.d.steps, now = this.now();
      const e1 = rleAt(S.e1, k) || [null, null, null], e10 = rleAt(S.e10, k) || [null, null, null];
      const lv = idx => (idx || []).map(i => { const r = this.d.levels[i]; return { price: r[0], kind: r[1], tag: r[2], tf: r[3] || r[2] }; });
      const win = windowState(this.bars10, now.ts, now.close);
      return {
        price: now.close,
        rsi_value_1m: rleAt(S.r1, k), rsi_value_10s: rleAt(S.r10, k),
        ema_1m: { 9: e1[0], 21: e1[1], 50: e1[2] }, ema_10s: { 9: e10[0], 21: e10[1], 50: e10[2] },
        rsi_levels_1m: lv(rleAt(S.L1, k)), rsi_levels_10s: lv(rleAt(S.L10, k)),
        structure_1m_last: (rleAt(S.SL, k) || []).map(i => { const m = this.d.marks[i]; return { label: m[2], price: m[1], kind: m[3] }; }),
        window: { target: win.target, side: win.side, seconds_left: win.seconds_left, start_clock_et: win.start_clock_et, end_clock_et: win.end_clock_et,
                  distance: win.target ? now.close - win.target : null, distance_bps: win.target ? (now.close - win.target) / win.target * 10000 : null },
        _win: win,
      };
    }
    _struct(field) {
      return (rleAt(this.d.steps[field], this._k()) || []).map(i => {
        const m = this.d.marks[i], kind = m[3], label = m[2];
        return { time: this.mask_ts(m[0]), price: this.to_display(m[1]), label, kind,
                 position: (kind === "high" || kind === "bos_up") ? "aboveBar" : "belowBar",
                 color: (kind === "high" || kind === "bos_up" || label.includes("H")) ? "#3dd68c" : "#f0616d" };
      });
    }
    public_state() {
      const now = this.now(), vis10 = this._visible_10s(), vis1m = this._visible_1m(), snap = this._snap(), win = snap._win;
      const visLeft = this.bars_for_tf(this.left_tf || this.slow_seconds || 60);
      const visRight = this.bars_for_tf(this.right_tf || this.fast_seconds || 10);
      const emaPts = (bars, n) => { const s = emaSeries(bars.map(c => c.close), n); const out = [];
        bars.forEach((c, i) => { if (s[i] != null) out.push({ time: this.mask_ts(c.ts), value: this.to_display(s[i]) }); }); return out; };
      const revealed = this.status === "ended" || this.status === "finished";
      const sc = o => { const r = {}; Object.keys(o).forEach(k => r[k] = this.to_display(o[k])); return r; };
      const slowLab = (this.slow_seconds || 60) <= 60 ? "1 minute" : "5 minute";
      const fastLab = (this.fast_seconds || 10) <= 10 ? "10 second" : "1 minute";
      const scl = arr => arr.map(l => Object.assign({}, l, { price: this.to_display(l.price) }));
      return {
        session_id: this.session_id, tape: this.session_key,
        symbol: this.blind && !revealed ? "hidden" : this.symbol,
        display_symbol: this.blind && !revealed ? "hidden" : displaySymbolOf(this.symbol),
        blind: this.blind, tape_kind: this.tape_kind,
        fast_seconds: this.fast_seconds || 10, slow_seconds: this.slow_seconds || 60,
        slow_label: slowLab, fast_label: fastLab,
        tape_note: this.tape_kind === "10s" ? "True 10-second tape from public trades." : "1-minute session (no 10-second tape). The left chart is 5 minutes.",
        user: this.user, status: this.status,
        regime: revealed ? this.regime : null, regime_label: revealed ? this.regime_label : null,
        hours_tag: revealed ? this.hours_tag : null, hours_label: revealed ? this.hours_label : null,
        open_trade: this._public_open_trade(),
        clock_et: clockET(now.ts), now_time: this.mask_ts(now.ts),
        progress: { cursor: this.cursor - this.start_index, total: this.end_index - this.start_index,
                    pct: (this.cursor - this.start_index) / Math.max(1, this.end_index - this.start_index) },
        price: this.to_display(now.close), price_real: this.blind && !revealed ? null : now.close,
        bars_1m: this._pack_bars(vis1m), bars_10s: this._pack_bars(vis10),
        ema_1m_series: { 9: emaPts(vis1m, 9), 21: emaPts(vis1m, 21), 50: emaPts(vis1m, 50) },
        ema_10s_series: { 9: emaPts(vis10, 9), 21: emaPts(vis10, 21), 50: emaPts(vis10, 50) },
        ema_1m: sc(snap.ema_1m), ema_10s: sc(snap.ema_10s),
        rsi_value_1m: snap.rsi_value_1m, rsi_value_10s: snap.rsi_value_10s,
        rsi_levels_1m: scl(snap.rsi_levels_1m), rsi_levels_10s: scl(snap.rsi_levels_10s),
        structure_1m: this._struct("S1"), structure_10s: this._struct("S10"),
        window: { target: this.to_display(win.target), side: win.side, seconds_left: win.seconds_left,
                  start_clock_et: win.start_clock_et, end_clock_et: win.end_clock_et,
                  distance: snap.window.distance != null ? this.to_display(snap.window.distance) : null,
                  distance_bps: snap.window.distance_bps, countdown: fmtLeft(win.seconds_left) },
        chips: REASON_CHIPS, paper: true,
        practice_mode: this.practice_mode || "daily5", start_choice: this.start_choice || "pack",
        available_tfs: this.available_tfs(),
        left_tf: this.left_tf || this.slow_seconds || 60, right_tf: this.right_tf || this.fast_seconds || 10,
        left_label: tfLabel(this.left_tf || this.slow_seconds || 60), right_label: tfLabel(this.right_tf || this.fast_seconds || 10),
        cursor_index: this.cursor, cursor_offset: this.cursor - this.start_index, now_ts_masked: this.mask_ts(now.ts),
        bars_left: this._pack_bars(visLeft), bars_right: this._pack_bars(visRight),
        ema_left_series: { 9: emaPts(visLeft, 9), 21: emaPts(visLeft, 21), 50: emaPts(visLeft, 50) },
        ema_right_series: { 9: emaPts(visRight, 9), 21: emaPts(visRight, 21), 50: emaPts(visRight, 50) },
      };
    }
    resolve_outcome(decision, stop, target) {
      const now = this.now(); const [start, end] = windowBounds(now.ts); const tgt = targetOpen(this.bars10, start);
      const path = this.bars10.filter(c => now.ts < c.ts && c.ts < end);
      let endBar = null; for (const c of this.bars10) { if (c.ts < end) endBar = c; else break; }
      const endPrice = endBar ? endBar.close : now.close;
      let wr = "flat"; if (tgt != null) { if (endPrice > tgt) wr = "up"; else if (endPrice < tgt) wr = "down"; }
      let hit = null, exitPx = endPrice;
      if ((decision === "long" || decision === "short") && (stop || target)) {
        for (const c of path) {
          if (decision === "long") {
            if (stop != null && c.low <= stop) { hit = "stop"; exitPx = stop; break; }
            if (target != null && c.high >= target) { hit = "target"; exitPx = target; break; }
          } else {
            if (stop != null && c.high >= stop) { hit = "stop"; exitPx = stop; break; }
            if (target != null && c.low <= target) { hit = "target"; exitPx = target; break; }
          }
        }
      }
      const take = decision === "long" || decision === "short";
      if (take && hit === null) hit = "window";
      let correct = null; if (decision === "long") correct = wr === "up"; else if (decision === "short") correct = wr === "down";
      let net = null; if (take && now.close) { let raw = (exitPx - now.close) / now.close * 10000; if (decision === "short") raw = -raw; net = raw - 2 * FEE_BPS_PER_SIDE; }
      return { window_result: wr, end_price: endPrice, target_line: tgt, correct, exit: hit, exit_price: take ? exitPx : null, fees_bps: take ? 2 * FEE_BPS_PER_SIDE : 0, net_bps: net };
    }
    build_record(decision, reasons, note, stop, target) {
      const now = this.now(), snap = this._snap(), vis10 = this._visible_10s(), vis1m = this._visible_1m();
      const outcome = this.resolve_outcome(decision, stop, target);
      const ohlc = bars => bars.map(c => ({ ts_offset: c.ts - now.ts, open: c.open, high: c.high, low: c.low, close: c.close, volume: c.volume }));
      const rec = {
        id: hex(16), user: this.user, session_id: this.session_id, tape: this.session_key, symbol: this.symbol,
        regime: this.regime, regime_label: this.regime_label, hours_tag: this.hours_tag, hours_label: this.hours_label,
        decision, reasons: reasons || [], note: note || "", stop, target, clock_et: clockET(now.ts), price: now.close,
        indicators: { rsi_value_1m: snap.rsi_value_1m, rsi_value_10s: snap.rsi_value_10s, ema_1m: snap.ema_1m, ema_10s: snap.ema_10s,
                      rsi_levels_1m: snap.rsi_levels_1m, rsi_levels_10s: snap.rsi_levels_10s, structure_1m: snap.structure_1m_last },
        window: snap.window, ohlcv_1m: ohlc(vis1m), ohlcv_10s: ohlc(vis10),
        ohlcv_by_tf: (() => { const m = {}; const tfs = new Set(this.available_tfs().concat([this.left_tf, this.right_tf]));
          tfs.forEach(tf => { if (tf) m[String(tf)] = this.bars_for_tf(tf).map(c => ({ ts_offset: c.ts - now.ts, ts: c.ts, open: c.open, high: c.high, low: c.low, close: c.close, volume: c.volume })); });
          return m; })(),
        cursor_ts: now.ts, cursor_index: this.cursor,
        left_tf_seconds: this.left_tf || this.slow_seconds || 60,
        right_tf_seconds: this.right_tf || this.fast_seconds || 10,
        outcome,
        fee_note: `${FEE_BPS_PER_SIDE} bps/side Coinbase Intro-like estimate`, paper: true, chart_png: null,
      };
      return { rec, snap, vis1m, vis10 };
    }
    _public_open_trade() {
      const t = this.open_trade; if (!t) return null;
      let rr = null; const e = t.entry, s = t.stop, g = t.target;
      if (e && s && g && e !== s) { const risk = Math.abs(e - s), reward = Math.abs(g - e); if (risk > 0) rr = reward / risk; }
      return { mark_id: t.mark_id, decision: t.decision, entry: this.to_display(e), entry_clock_et: t.entry_clock_et,
               stop: this.to_display(s), target: this.to_display(g), confidence: t.confidence, rr, adjustments: t.adjustments || [] };
    }
    adjust_open_trade(stop, target) {
      if (!this.open_trade) throw new Error("No open trade to adjust");
      const now = this.now(), ps = this.open_trade.stop, pt = this.open_trade.target;
      if (stop != null) this.open_trade.stop = Number(stop);
      if (target != null) this.open_trade.target = Number(target);
      (this.open_trade.adjustments = this.open_trade.adjustments || []).push({ clock_et: clockET(now.ts), price: now.close,
        stop: this.open_trade.stop, target: this.open_trade.target, from_stop: ps, from_target: pt });
      return this._public_open_trade() || {};
    }
    close_open_trade(reason, price) {
      if (!this.open_trade) throw new Error("No open trade to close");
      const now = this.now(), entry = Number(this.open_trade.entry), side = this.open_trade.decision;
      const exitPx = Number(price != null ? price : now.close);
      let raw = (exitPx - entry) / entry * 10000; if (side === "short") raw = -raw;
      const rec = { exit: ["manual", "stop", "target", "window"].includes(reason) ? reason : "manual", exit_price: exitPx,
                    exit_clock_et: clockET(now.ts), net_bps: raw - 2 * FEE_BPS_PER_SIDE, fees_bps: 2 * FEE_BPS_PER_SIDE };
      const wo = this.open_trade.window_outcome;
      if (wo) { rec.window_result = wo.window_result; rec.correct = wo.correct; rec.end_price = wo.end_price; rec.target_line = wo.target_line; }
      this.open_trade.closed = rec;
      const result = { open_trade: null, close: rec, mark_id: this.open_trade.mark_id };
      this.open_trade = null; return result;
    }
    close_if_hit(from, to) {
      const t = this.open_trade; if (!t) return null;
      const lo = Math.min(from, to), hi = Math.max(from, to);
      for (let i = lo + 1; i <= hi; i++) {
        if (i >= this.bars10.length) break;
        const b = this.bars10[i];
        if (t.decision === "long") {
          if (t.stop != null && b.low <= t.stop) return this.close_open_trade("stop", t.stop);
          if (t.target != null && b.high >= t.target) return this.close_open_trade("target", t.target);
        } else if (t.decision === "short") {
          if (t.stop != null && b.high >= t.stop) return this.close_open_trade("stop", t.stop);
          if (t.target != null && b.low <= t.target) return this.close_open_trade("target", t.target);
        }
      }
      return null;
    }
    summary() { return { tape: this.session_key, symbol: this.symbol, tape_kind: this.tape_kind, regime: this.regime, regime_label: this.regime_label,
                         hours_tag: this.hours_tag, hours_label: this.hours_label, status: this.status, marks: this.marks.length }; }
  }
  G.TeamEngine = { TrainEngine, FEE_BPS_PER_SIDE, REASON_CHIPS, clockET, windowBounds, displaySymbolOf, hex, unpackBars, rleAt, aggregate, availableTfs, tfLabel };
})(typeof window !== "undefined" ? window : globalThis);
