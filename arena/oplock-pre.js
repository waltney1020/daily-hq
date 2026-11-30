/* Op-Lock In arena, part 1 (runs before the engine and the page script).
   - Session data comes from the live 1,100-session set at /team-arena/ (same site, so it works offline once cached).
   - Inside Op-Lock In the player is the app's owner: the parent app writes the name to localStorage before opening us.
   - Charts get Op-Lock In colours, and on phones the level labels drop their titles so they stop covering the candles.
   The TradingView logo is hidden; the chart library is credited in "How it works", as its licence allows. */
(function (G) {
  "use strict";
  G.TEAM_BASE = /github\.io$/.test(location.hostname) ? "/team-arena/" : "https://waltney1020.github.io/team-arena/";
  G.OPLOCK_EMBED = (function () { try { return G.parent !== G && !!G.parent.document; } catch (e) { return false; } })();
  try {
    const want = (localStorage.getItem("oplock_arena_name") || "").trim();
    if (want) localStorage.setItem("team_arena_player", want);
  } catch (e) {}
  const LC0 = G.LightweightCharts;
  if (!LC0 || LC0.__oplock) return;
  // the library's export object is frozen, so put a patched copy in its place
  const LC = {}; Object.getOwnPropertyNames(LC0).forEach(k => { LC[k] = LC0[k]; });
  LC.__oplock = true;
  G.LightweightCharts = LC;
  const narrow = () => Math.min(G.innerWidth, screen.width || G.innerWidth) < 760;
  const make = LC0.createChart;
  LC.createChart = function (el, opts) {
    const o = Object.assign({}, opts || {});
    o.layout = Object.assign({}, o.layout, { background: { type: "solid", color: "#080D0C" }, textColor: "#8FA19D", fontFamily: "'Work Sans', system-ui, sans-serif", attributionLogo: false });
    o.grid = { vertLines: { color: "rgba(255,255,255,.035)" }, horzLines: { color: "rgba(255,255,255,.035)" } };
    o.rightPriceScale = Object.assign({}, o.rightPriceScale, { borderColor: "rgba(255,255,255,.08)" });
    if (o.timeScale) o.timeScale = Object.assign({}, o.timeScale, { borderColor: "rgba(255,255,255,.08)" });
    const chart = make.call(LC0, el, o);
    // like TradingView: with only a few bars on screen, keep normal candle width and leave space on the left
    // instead of stretching 6 candles across the whole chart
    try {
      const ts = chart.timeScale(), MIN_BARS = 50;
      const keep = () => { try { const lr = ts.getVisibleLogicalRange(); if (lr && lr.to - lr.from < MIN_BARS) ts.setVisibleLogicalRange({ from: lr.to - MIN_BARS, to: lr.to }); } catch (e) {} };
      const svr = ts.setVisibleRange.bind(ts), fc = ts.fitContent.bind(ts);
      // the chart applies a new range on its next frame, so check after that
      const later = () => requestAnimationFrame(() => requestAnimationFrame(keep));
      ts.setVisibleRange = function (r) { const x = svr(r); later(); return x; };
      ts.fitContent = function () { const x = fc(); later(); return x; };
    } catch (e) {}
    // the page only redraws drawings on a new bar; keep them on the candles while the chart is panned or zoomed too
    try { chart.timeScale().subscribeVisibleLogicalRangeChange(() => { if (G.__olRedrawSoon) G.__olRedrawSoon(); }); } catch (e) {}
    const addC = chart.addCandlestickSeries.bind(chart);
    chart.addCandlestickSeries = function (so) {
      const s = addC(Object.assign({}, so, { upColor: "#3FD3A4", downColor: "#EE7A8E", wickUpColor: "#3FD3A4", wickDownColor: "#EE7A8E" }));
      addRsi(chart, s, el);
      const cpl = s.createPriceLine.bind(s);
      s.createPriceLine = function (po) {
        const p = Object.assign({}, po);
        // higher-timeframe level labels (4h, 1d, cur…) lose their title on phones; stop, target and the 15m line keep theirs
        if (narrow() && p.title && /^(\d+\s*[smhdw]|cur|now|open|prev.*)$/i.test(String(p.title).trim()) && String(p.title).trim() !== "15m") { p.lineWidth = 1; p.title = ""; }
        return cpl(p);
      };
      return s;
    };
    return chart;
  };

  /* ---- RSI(14) strip at the bottom of each chart, like TradingView's RSI pane: the line, dashed 70 / 30,
     and the current value. Same time scale as the candles. Computed from the bars the chart shows
     (Wilder's smoothing), so it never looks ahead of the replay. On by default; switch in the ⋯ menu. ---- */
  const RSI_N = 14, RSI_TOP = 0.78;
  const rsiOn = () => { try { return localStorage.getItem("oplock_rsi_panel") !== "0"; } catch (e) { return true; } };
  const REG = G.__olRsiCharts = [];
  function rsiCalc(bars) {
    const out = []; let g = 0, l = 0, k = 0, prev = null;
    for (const b of bars) {
      if (!b || b.close == null || !isFinite(b.close)) continue;
      if (prev != null) {
        const ch = b.close - prev, up = ch > 0 ? ch : 0, dn = ch < 0 ? -ch : 0; k++;
        if (k <= RSI_N) { g += up; l += dn; if (k === RSI_N) { g /= RSI_N; l /= RSI_N; out.push({ time: b.time, value: l === 0 ? 100 : 100 - 100 / (1 + g / l) }); } }
        else { g = (g * (RSI_N - 1) + up) / RSI_N; l = (l * (RSI_N - 1) + dn) / RSI_N; out.push({ time: b.time, value: l === 0 ? 100 : 100 - 100 / (1 + g / l) }); }
      }
      prev = b.close;
    }
    return out;
  }
  function addRsi(chart, candle, el) {
    const rs = chart.addLineSeries({ priceScaleId: "olrsi", color: "#7E9CFF", lineWidth: 1.5, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false,
      autoscaleInfoProvider: () => ({ priceRange: { minValue: 0, maxValue: 100 } }) });
    [[70, "rgba(63,211,164,.6)"], [50, "rgba(255,255,255,.12)"], [30, "rgba(63,211,164,.6)"]].forEach(([p, c]) => rs.createPriceLine({ price: p, color: c, lineWidth: 1, lineStyle: 2, axisLabelVisible: false }));
    const wrap = el.parentElement, sep = document.createElement("div"), lab = document.createElement("div"), axis = document.createElement("div");
    sep.className = "ol-rsi-sep"; lab.className = "ol-rsi-lab"; axis.className = "ol-rsi-axis";
    if (wrap) { wrap.appendChild(sep); wrap.appendChild(lab); wrap.appendChild(axis); }
    const rec = { chart, candle, rs, sep, lab, axis, bars: [], last: null };
    REG.push(rec);
    // place the divider, the value and the RSI's own 0–100 labels over the price scale in the RSI area
    const place = () => {
      try {
        const paneH = el.clientHeight - chart.timeScale().height(), top = Math.round(paneH * RSI_TOP), aw = chart.priceScale("right").width();
        sep.style.top = top + "px"; sep.style.right = aw + "px"; lab.style.top = (top + 4) + "px";
        axis.style.top = top + "px"; axis.style.height = Math.max(0, paneH - top) + "px"; axis.style.width = aw + "px";
        const y = v => { const c = rs.priceToCoordinate(v); return c == null ? null : c - top; };
        const tag = (v, cls) => { const yy = y(v); return yy == null ? "" : `<span class="${cls}" style="top:${yy}px">${cls === "cur" ? v.toFixed(2) : v}</span>`; };
        axis.innerHTML = rsiOn() ? tag(70, "lv") + tag(30, "lv") + (rec.last != null ? tag(rec.last, "cur") : "") : "";
      } catch (e) {}
    };
    const paint = () => {
      const data = rsiCalc(rec.bars), on = rsiOn();
      rs.setData(on ? data : []);
      const last = data.length ? data[data.length - 1].value : null; rec.last = last;
      lab.innerHTML = on ? `RSI 14 <b class="${last >= 70 ? "hi" : last <= 30 ? "lo" : ""}">${last == null ? "–" : last.toFixed(2)}</b>` : "";
      requestAnimationFrame(place);
    };
    rec.paint = paint; rec.place = place;
    if (G.ResizeObserver) new ResizeObserver(() => requestAnimationFrame(place)).observe(el);
    const sd = candle.setData.bind(candle), up = candle.update.bind(candle);
    candle.setData = function (bars) { rec.bars = Array.isArray(bars) ? bars : []; const r = sd(bars); try { paint(); } catch (e) {} return r; };
    candle.update = function (bar) { const r = up(bar); try { const L = rec.bars; if (L.length && L[L.length - 1].time === bar.time) L[L.length - 1] = bar; else L.push(bar); paint(); } catch (e) {} return r; };
    layout(rec);
  }
  function layout(rec) {
    const on = rsiOn();
    try {
      rec.chart.priceScale("right").applyOptions({ scaleMargins: on ? { top: 0.06, bottom: 1 - RSI_TOP + 0.04 } : { top: 0.08, bottom: 0.08 } });
      rec.chart.priceScale("olrsi").applyOptions({ scaleMargins: { top: RSI_TOP + 0.02, bottom: 0.03 }, borderVisible: false });
      rec.rs.applyOptions({ visible: on });
    } catch (e) {}
    rec.sep.hidden = !on; rec.lab.hidden = !on; rec.axis.hidden = !on;
    if (rec.place) requestAnimationFrame(rec.place);
  }
  G.__olSetRsi = function (on) {
    try { localStorage.setItem("oplock_rsi_panel", on ? "1" : "0"); } catch (e) {}
    REG.forEach(rec => { layout(rec); try { rec.paint(); } catch (e) {} });
  };
})(window);
