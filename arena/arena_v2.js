/* Team arena v2: free mode, toolbox, TF picker, dashboard helpers. Paper only. */
(function (G) {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const MKTS = [
    ["BTC-USD","BTC/USD","Crypto"],["ETH-USD","ETH/USD","Crypto"],["SOL-USD","SOL/USD","Crypto"],
    ["XRP-USD","XRP/USD","Crypto"],["AVAX-USD","AVAX/USD","Crypto"],["DOGE-USD","DOGE/USD","Crypto"],
    ["XAU-USD","XAU/USD","Gold"],["EUR-USD","EUR/USD","FX"],["GBP-USD","GBP/USD","FX"],
    ["AUD-USD","AUD/USD","FX"],["USD-JPY","USD/JPY","FX"],["USD-CAD","USD/CAD","FX"]
  ];
  const TOOLS = [
    ["select","Cursor","M4 4l7 16 3-7 7-3z"],
    ["trend","Trend line","M4 18L20 6"],
    ["ray","Ray","M4 18L20 6"],
    ["ext","Extended","M2 19L22 5"],
    ["hline","Horiz. line","M3 12h18"],
    ["vline","Vert. line","M12 3v18"],
    ["arrow","Arrow","M4 18L18 6M12 6h6v6"],
    ["rect","Zone","M5 7h14v10H5z"],
    ["chan","Channel","M4 16l12-10M4 20l12-10"],
    ["fib","Fib","M4 6h16M4 12h16M4 18h16"],
    ["meas","Measure","M4 8h8v10H4zM14 4h6v8h-6z"],
    ["long","Long","M6 18V8m0 0l-3 3M6 8l3 3"],
    ["short","Short","M6 6v10m0 0l-3-3M6 16l3-3"],
    ["text","Text","M6 7h12M12 7v12"],
    ["brush","Brush","M4 20c4-2 6-8 8-12 2 0 6 2 8 4-4 2-8 6-12 8-2 0-4 0-4 0z"],
    ["magnet","Magnet","M7 4v8a5 5 0 0010 0V4"],
    ["undo","Undo","M7 8H4v8M4 8c4-4 12-4 16 2"],
    ["clear","Clear","M6 6l12 12M18 6L6 18"]
  ];
  const PRESETS = { "300-60": [300, 60], "900-300": [900, 300], "60-10": [60, 10] };
  const state = {
    mode: "free", symbol: "BTC-USD", startChoice: "random", pickedId: null,
    leftTf: 300, rightTf: 60, magnet: false, toolboxOpen: true,
    toolUsage: {}, speedsUsed: [],
  };

  function iconBtn(tool, path, title) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "icon-btn tool" + (tool === "select" ? " on" : "");
    b.dataset.tool = tool;
    b.title = title;
    b.setAttribute("aria-label", title);
    b.innerHTML = `<svg viewBox="0 0 24 24"><path d="${path}"/></svg><span class="tip">${title}</span>`;
    return b;
  }

  function fillToolbox(el) {
    if (!el) return;
    el.innerHTML = "";
    TOOLS.forEach((t, i) => {
      if (i === 1 || i === 10 || i === 15) el.appendChild(document.createElement("hr"));
      el.appendChild(iconBtn(t[0], t[2], t[1]));
    });
  }

  function enhanceDOM() {
    document.body.classList.add("v2");
    // start screen: free mode
    const start = $("start");
    if (start && !$("free-box")) {
      const kicker = start.querySelector(".kicker");
      if (kicker) kicker.textContent = "Paper only · stays on this device";
      const h1 = start.querySelector("h1");
      if (h1) h1.textContent = "What do you want to practice?";
      const lede = start.querySelector(".lede");
      if (lede) lede.textContent = "Pick a market, the charts, and a starting point — or do today’s five if you want the streak.";
      const box = document.createElement("div");
      box.id = "free-box";
      box.innerHTML = `
        <div class="v2-modes">
          <button type="button" class="mode-card on" data-mode="free"><h3>Free practice</h3><p>You choose the market, timeframes, and where to start.</p></button>
          <button type="button" class="mode-card" data-mode="daily5"><h3>Today’s five</h3><p>Optional. Five mixed sessions a day. Keeps your streak.</p></button>
          <button type="button" class="mode-card" data-mode="dash"><h3>My results</h3><p>Calendar, win rate, and practice score. Stays on this device.</p></button>
        </div>
        <div id="free-controls">
          <div class="v2-lbl">Market</div>
          <div class="mkt-grid" id="mkt-grid"></div>
          <div class="v2-lbl">Charts</div>
          <div class="v2-row">
            <button type="button" class="seg wide on" data-preset="300-60">1m + 5m</button>
            <button type="button" class="seg wide" data-preset="900-300">5m + 15m</button>
            <button type="button" class="seg wide" data-preset="custom">Custom</button>
            <span class="muted" style="font-size:12px">Gold and FX have no 10-second tape. 15m is built from 5m.</span>
          </div>
          <div id="custom-tfs" style="display:none" class="v2-row">
            <label>Left <select id="free-left"><option value="900">15m</option><option value="300" selected>5m</option><option value="60">1m</option><option value="10">10s</option></select></label>
            <label>Right <select id="free-right"><option value="300">5m</option><option value="60" selected>1m</option><option value="10">10s</option></select></label>
          </div>
          <div class="v2-lbl">Start</div>
          <div class="v2-row">
            <button type="button" class="seg wide on" data-start="random">Random window</button>
            <button type="button" class="seg wide" data-start="picked">Pick a time</button>
          </div>
          <div id="windows-list"></div>
          <div class="v2-row" style="margin-top:16px">
            <button type="button" class="btn big" id="btn-free-start">Start practice</button>
            <span class="muted">Nothing is sent unless you export a file.</span>
          </div>
        </div>`;
      const card = start.querySelector(".card");
      if (card) card.parentNode.insertBefore(box, card);
      const grid = $("mkt-grid");
      MKTS.forEach(([id, lab, cls]) => {
        const b = document.createElement("button");
        b.type = "button"; b.className = "mkt" + (id === "BTC-USD" ? " on" : "");
        b.dataset.symbol = id;
        b.innerHTML = `<div class="sym">${lab}</div><div class="cls">${cls}</div>`;
        grid.appendChild(b);
      });
    }
    if (!$("dash")) {
      const dash = document.createElement("section");
      dash.id = "dash";
      dash.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
          <div><div class="kicker">Your data · this device only</div><h1 style="margin:4px 0 0;font-size:28px;letter-spacing:-.03em">Results</h1></div>
          <div class="v2-row" style="margin:0">
            <button type="button" class="seg wide" id="dash-prev">‹</button>
            <button type="button" class="seg wide on" id="dash-month"></button>
            <button type="button" class="seg wide" id="dash-next">›</button>
            <button type="button" class="btn secondary" id="dash-home">Back</button>
          </div>
        </div>
        <div class="kpis" id="dash-kpis"></div>
        <div class="cal"><div class="cal-head"><b id="cal-title">Calendar</b><span class="muted">Green / red = paper P&L for the day</span></div>
        <div class="weeks" id="cal-grid"></div></div>`;
      $("app").appendChild(dash);
    }
    // live top bar extras
    const top = $("top");
    if (top && !$("tf-preset")) {
      const extra = document.createElement("span");
      extra.id = "v2-top-extra";
      extra.style.cssText = "display:inline-flex;align-items:center;gap:4px;margin-left:4px";
      extra.innerHTML = `
        <select id="tf-preset" title="Chart layout" aria-label="Chart layout">
          <option value="300-60">1m + 5m</option>
          <option value="900-300">5m + 15m</option>
          <option value="60-10">10s + 1m</option>
          <option value="custom">Custom</option>
        </select>
        <select id="tf-left" title="Left chart timeframe" aria-label="Left timeframe">
          <option value="900">15m</option><option value="300" selected>5m</option>
          <option value="60">1m</option><option value="10">10s</option>
        </select>
        <select id="tf-right" title="Right chart timeframe" aria-label="Right timeframe">
          <option value="900">15m</option><option value="300">5m</option>
          <option value="60" selected>1m</option><option value="10">10s</option>
        </select>
        <span class="muted" id="mode-pill" title="Practice mode">Free</span>
        <button type="button" id="btn-dash-live" class="icon-btn" title="Results calendar" aria-label="Results">📅</button>
        <button type="button" id="btn-home-live" class="icon-btn" title="Home" aria-label="Home">⌂</button>
        <button type="button" id="btn-toolbox" class="icon-btn" title="Tools" aria-label="Tools">✦</button>`;
      const controls = top.querySelector(".controls");
      if (controls) top.insertBefore(extra, controls);
    }
    // replay step button visible as icon; speed options
    const speed = $("speed");
    if (speed && !speed.dataset.v2) {
      speed.dataset.v2 = "1";
      speed.innerHTML = `<option value="1" selected>1x</option><option value="3">3x</option><option value="10">10x</option><option value="bar">1 bar/s</option><option value="25">25x</option>`;
      // move speed into top controls if it was in the hidden drawer
      const controls = top && top.querySelector(".controls");
      if (controls && speed.parentElement !== controls) {
        const wrap = document.createElement("label");
        wrap.style.cssText = "display:inline-flex;align-items:center;gap:4px;margin:0";
        wrap.title = "Replay speed";
        wrap.appendChild(speed);
        controls.appendChild(wrap);
      }
    }
    if ($("btn-play")) { $("btn-play").title = "Play / pause (Space)"; $("btn-play").setAttribute("aria-label","Play"); }
    if ($("btn-step")) { $("btn-step").style.display = ""; $("btn-step").title = "Step one bar"; $("btn-step").textContent = "▸|"; }
    if ($("btn-ff")) { $("btn-ff").title = "Fast-forward (hold F)"; $("btn-ff").textContent = "»"; }
    if ($("btn-end")) { $("btn-end").classList.add("wide"); $("btn-end").textContent = "Done"; $("btn-end").title = "Finish this session"; }
    if ($("btn-long")) $("btn-long").innerHTML = "▲<span>Buy</span>";
    if ($("btn-short")) $("btn-short").innerHTML = "▼<span>Sell</span>";
    if ($("btn-skip")) { $("btn-skip").textContent = "— Out"; $("btn-skip").title = "Sit this one out"; }
    if ($("btn-save")) $("btn-save").textContent = "Save";
    // toolbox
    const body = $("body");
    if (body && !$("toolbox")) {
      const tb = document.createElement("div");
      tb.id = "toolbox";
      tb.setAttribute("role", "toolbar");
      tb.setAttribute("aria-label", "Drawing tools");
      body.appendChild(tb);
      fillToolbox(tb);
      const ph = document.createElement("div");
      ph.id = "ph-tools";
      ph.innerHTML = `<h4 class="v2-lbl" style="margin:0 0 6px">Tools</h4><div class="tools-grid" id="ph-tb"></div>`;
      body.appendChild(ph);
      fillToolbox($("ph-tb"));
    }
    // keep a hidden copy of new tools inside #draw-tools so setDrawTool can find them
    const dt = $("draw-tools");
    if (dt && !dt.dataset.v2) {
      dt.dataset.v2 = "1";
      ["ray","ext","vline","arrow","chan","meas","long","short","brush","magnet"].forEach(t => {
        if (!dt.querySelector(`[data-tool="${t}"]`)) {
          const b = document.createElement("button");
          b.type = "button"; b.className = "tool"; b.dataset.tool = t; b.textContent = t;
          dt.appendChild(b);
        }
      });
    }
  }

  function bindStart(api) {
    document.querySelectorAll(".mode-card").forEach(b => b.onclick = () => {
      document.querySelectorAll(".mode-card").forEach(x => x.classList.toggle("on", x === b));
      const mode = b.dataset.mode;
      if (mode === "dash") { showDash(api); return; }
      state.mode = mode;
      const fc = $("free-controls");
      if (fc) fc.style.display = mode === "free" ? "" : "none";
      const daily = $("start-actions");
      // daily actions stay visible for daily5
    });
    document.querySelectorAll("#mkt-grid .mkt").forEach(b => b.onclick = () => {
      document.querySelectorAll("#mkt-grid .mkt").forEach(x => x.classList.toggle("on", x === b));
      state.symbol = b.dataset.symbol;
      state.pickedId = null;
      if (state.startChoice === "picked") loadWindows(api);
    });
    document.querySelectorAll("[data-preset]").forEach(b => b.onclick = () => {
      document.querySelectorAll("[data-preset]").forEach(x => x.classList.toggle("on", x === b));
      const p = b.dataset.preset;
      if (p === "custom") { $("custom-tfs").style.display = "flex"; return; }
      $("custom-tfs").style.display = "none";
      const pair = PRESETS[p];
      if (pair) { state.leftTf = pair[0]; state.rightTf = pair[1]; }
    });
    document.querySelectorAll("[data-start]").forEach(b => b.onclick = () => {
      document.querySelectorAll("[data-start]").forEach(x => x.classList.toggle("on", x === b));
      state.startChoice = b.dataset.start;
      if (state.startChoice === "picked") loadWindows(api);
      else { const w = $("windows-list"); if (w) w.classList.remove("on"); }
    });
    if ($("btn-free-start")) $("btn-free-start").onclick = () => api.startFree(collectFree());
    if ($("dash-home")) $("dash-home").onclick = () => showStart();
    if ($("btn-dash-live")) $("btn-dash-live").onclick = () => showDash(api);
    if ($("btn-home-live")) $("btn-home-live").onclick = () => { if (api.goHome) api.goHome(); else showStart(); };
    if ($("btn-toolbox")) $("btn-toolbox").onclick = () => $("ph-tools").classList.toggle("open");
    document.querySelectorAll("#toolbox .tool, #ph-tb .tool").forEach(b => {
      b.addEventListener("click", () => {
        const t = b.dataset.tool;
        if (t === "undo") { if (api.undo) api.undo(); return; }
        if (t === "clear") { if (api.clear) api.clear(); return; }
        if (t === "magnet") { state.magnet = !state.magnet; b.classList.toggle("on", state.magnet); if (api.onMagnet) api.onMagnet(state.magnet); return; }
        if (api.setTool) api.setTool(t);
        document.querySelectorAll("#toolbox .tool, #ph-tb .tool").forEach(x => {
          if (x.dataset.tool !== "magnet") x.classList.toggle("on", x.dataset.tool === t);
        });
        state.toolUsage[t] = (state.toolUsage[t] || 0) + 1;
        // on a phone, close the grid so the chart is free to draw
        const ph = $("ph-tools");
        if (ph && t !== "magnet") ph.classList.remove("open");
      });
    });
    ["tf-left","tf-right","tf-preset"].forEach(id => {
      const el = $(id); if (!el) return;
      el.addEventListener("change", () => {
        if (id === "tf-preset" && PRESETS[el.value]) {
          state.leftTf = PRESETS[el.value][0];
          state.rightTf = PRESETS[el.value][1];
          if ($("tf-left")) $("tf-left").value = String(state.leftTf);
          if ($("tf-right")) $("tf-right").value = String(state.rightTf);
        } else if (id !== "tf-preset") {
          state.leftTf = Number($("tf-left").value);
          state.rightTf = Number($("tf-right").value);
          if ($("tf-preset")) $("tf-preset").value = "custom";
        }
        if (api.changeTf) api.changeTf(state.leftTf, state.rightTf);
      });
    });
    if ($("dash-prev")) $("dash-prev").onclick = () => shiftMonth(api, -1);
    if ($("dash-next")) $("dash-next").onclick = () => shiftMonth(api, 1);
  }

  function collectFree() {
    if ($("free-left") && $("custom-tfs") && $("custom-tfs").style.display !== "none") {
      state.leftTf = Number($("free-left").value);
      state.rightTf = Number($("free-right").value);
    }
    const blind = !!( $("blind") && $("blind").checked );
    return {
      mode: "free",
      symbol: state.symbol,
      start_choice: state.startChoice,
      session_id: state.startChoice === "picked" ? state.pickedId : null,
      left_tf: state.leftTf,
      right_tf: state.rightTf,
      blind,
    };
  }

  async function loadWindows(api) {
    const box = $("windows-list");
    if (!box) return;
    box.classList.add("on");
    box.textContent = "Loading…";
    try {
      const r = await api.windows(state.symbol);
      const rows = (r && r.windows) || [];
      box.innerHTML = "";
      rows.slice(0, 80).forEach(w => {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = `${w.weekday || ""} ${w.start_clock_et || ""} · ${w.hours}h`;
        b.onclick = () => {
          box.querySelectorAll("button").forEach(x => x.classList.remove("on"));
          b.classList.add("on");
          state.pickedId = w.id;
        };
        box.appendChild(b);
      });
      if (!rows.length) box.textContent = "No windows for that market.";
    } catch (e) { box.textContent = e.message || "Could not load windows"; }
  }

  let dashMonth = null;
  function monthStr(d) { return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`; }
  function shiftMonth(api, n) {
    const [y,m] = (dashMonth || monthStr(new Date())).split("-").map(Number);
    const dt = new Date(y, m - 1 + n, 1);
    dashMonth = monthStr(dt);
    showDash(api);
  }
  function showStart() {
    if ($("dash")) $("dash").classList.remove("on");
    if ($("start")) { $("start").style.display = ""; $("start").classList.remove("hidden"); }
    if ($("main")) $("main").classList.remove("on");
  }
  async function showDash(api) {
    if ($("start")) $("start").style.display = "none";
    if ($("main")) $("main").classList.remove("on");
    if ($("dash")) $("dash").classList.add("on");
    const month = dashMonth || monthStr(new Date());
    dashMonth = month;
    if ($("dash-month")) $("dash-month").textContent = month;
    if ($("cal-title")) $("cal-title").textContent = month;
    try {
      const d = await api.dashboard(month);
      renderDash(d, month);
    } catch (e) {
      if ($("dash-kpis")) $("dash-kpis").textContent = e.message || "No results yet.";
    }
  }
  function renderDash(d, month) {
    const k = $("dash-kpis"); if (!k) return;
    const wr = d.win_rate == null ? "—" : Math.round(d.win_rate * 100) + "%";
    const ar = d.avg_r == null ? "—" : Number(d.avg_r).toFixed(2) + "R";
    const pnl = d.net_pnl_usd == null ? "—" : (d.net_pnl_usd >= 0 ? "+" : "") + "$" + Math.round(d.net_pnl_usd);
    const sc = (d.practice_score && d.practice_score.score != null) ? d.practice_score.score : "—";
    const note = (d.practice_score && d.practice_score.note) || "";
    k.innerHTML = `
      <div class="kpi"><div class="k">Net P&L</div><div class="v" style="color:${(d.net_pnl_usd||0)>=0?'var(--green)':'var(--red)'}">${pnl}</div><div class="muted" style="font-size:11px">paper · $1,000 / take · after fees</div></div>
      <div class="kpi"><div class="k">Win rate</div><div class="v">${wr}</div><div class="muted" style="font-size:11px">${d.n_takes||0} takes</div></div>
      <div class="kpi"><div class="k">Average R</div><div class="v">${ar}</div><div class="muted" style="font-size:11px">${d.n_skips||0} skips</div></div>
      <div class="kpi"><div class="k">Practice score</div><div class="v" style="color:var(--blue)">${sc}</div><div class="muted" style="font-size:11px">${note}</div></div>`;
    const grid = $("cal-grid"); if (!grid) return;
    grid.innerHTML = "";
    ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].forEach(x => { const s=document.createElement("div"); s.className="dow"; s.textContent=x; grid.appendChild(s); });
    const [y,m] = month.split("-").map(Number);
    const first = new Date(y, m-1, 1);
    const last = new Date(y, m, 0).getDate();
    const pad = first.getDay();
    const by = {};
    (d.days || []).forEach(day => { by[day.day] = day; });
    for (let i=0;i<pad;i++) { const c=document.createElement("div"); c.className="day empty"; grid.appendChild(c); }
    for (let day=1; day<=last; day++) {
      const rec = by[day];
      const c = document.createElement("div");
      c.className = "day" + (rec ? " " + (rec.tone||"") : " empty");
      if (rec && rec.takes) {
        const col = rec.pnl > 0 ? "#3ee6a0" : (rec.pnl < 0 ? "#ff6b7a" : "var(--muted)");
        const sign = rec.pnl > 0 ? "+" : "";
        const wr2 = rec.win_rate != null ? Math.round(rec.win_rate*100)+"%" : "";
        c.innerHTML = `<div class="n">${day}</div><div class="pnl" style="color:${col}">${sign}$${Math.round(rec.pnl)}</div><div class="meta">${rec.takes} · ${wr2}</div>`;
      } else c.innerHTML = `<div class="n">${day}</div>`;
      grid.appendChild(c);
    }
  }

  function magnetSnap(pane, t, p, charts, series) {
    if (!state.magnet) return { t, p };
    try {
      const st = G.STATE;
      const bars = pane === "m1" ? (st.bars_left || st.bars_1m) : (st.bars_right || st.bars_10s);
      if (!bars || !bars.length) return { t, p };
      let best = bars[0], bd = Math.abs(bars[0].time - t);
      for (const b of bars) { const d = Math.abs(b.time - t); if (d < bd) { bd = d; best = b; } }
      const cands = [best.open, best.high, best.low, best.close];
      let bp = cands[0], pd = Math.abs(cands[0] - p);
      cands.forEach(v => { const d = Math.abs(v - p); if (d < pd) { pd = d; bp = v; } });
      return { t: best.time, p: bp };
    } catch (e) { return { t, p }; }
  }

  function extendLine(ctx, x1, y1, x2, y2, w, h, mode) {
    // mode: 'ray' extends past p2; 'ext' both ways
    const dx = x2 - x1, dy = y2 - y1;
    if (!dx && !dy) return;
    const hits = (x, y, vx, vy) => {
      const ts = [];
      if (vx) { ts.push((0-x)/vx); ts.push((w-x)/vx); }
      if (vy) { ts.push((0-y)/vy); ts.push((h-y)/vy); }
      const pts = [];
      ts.forEach(t => {
        const xx = x + vx*t, yy = y + vy*t;
        if (xx >= -1 && xx <= w+1 && yy >= -1 && yy <= h+1) pts.push([xx,yy,t]);
      });
      return pts;
    };
    ctx.beginPath();
    if (mode === "ext") {
      const pts = hits(x1, y1, dx, dy);
      if (pts.length >= 2) { ctx.moveTo(pts[0][0], pts[0][1]); ctx.lineTo(pts[1][0], pts[1][1]); }
      else { ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); }
    } else {
      // ray: from p1 through p2 and beyond (t>=0)
      const pts = hits(x1, y1, dx, dy).filter(p => p[2] >= -0.001);
      ctx.moveTo(x1, y1);
      if (pts.length) {
        pts.sort((a,b) => b[2]-a[2]);
        ctx.lineTo(pts[0][0], pts[0][1]);
      } else ctx.lineTo(x2,y2);
    }
    ctx.stroke();
  }

  // where a Long / Short box sits: starts at the entry candle, slides left near the price scale so it stays readable
  const POS_W = 104;
  function posBox(pane, ex, w) {
    let axis = w;
    try { axis = G.chartOf(pane).timeScale().width() || w; } catch (e) {}
    return { x: ex - Math.max(0, Math.min(POS_W, ex + POS_W - axis)), w: POS_W, axis };
  }

  function drawExtra(ctx, pane, d, w, h, pts) {
    if (!pts || !pts.length) return false;
    ctx.save();
    ctx.strokeStyle = d.color || "#7ad0ff";
    ctx.fillStyle = d.color || "#7ad0ff";
    ctx.lineWidth = 1.4;
    const typ = d.type;
    if (typ === "ray" && pts.length >= 2) { extendLine(ctx, pts[0].x, pts[0].y, pts[1].x, pts[1].y, w, h, "ray"); ctx.restore(); return true; }
    if (typ === "ext" && pts.length >= 2) { extendLine(ctx, pts[0].x, pts[0].y, pts[1].x, pts[1].y, w, h, "ext"); ctx.restore(); return true; }
    if (typ === "arrow" && pts.length >= 2) {
      ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); ctx.lineTo(pts[1].x, pts[1].y); ctx.stroke();
      const ang = Math.atan2(pts[1].y-pts[0].y, pts[1].x-pts[0].x);
      ctx.beginPath();
      ctx.moveTo(pts[1].x, pts[1].y);
      ctx.lineTo(pts[1].x - 10*Math.cos(ang-0.4), pts[1].y - 10*Math.sin(ang-0.4));
      ctx.lineTo(pts[1].x - 10*Math.cos(ang+0.4), pts[1].y - 10*Math.sin(ang+0.4));
      ctx.closePath(); ctx.fill();
      ctx.restore(); return true;
    }
    if (typ === "vline" && pts[0]) {
      ctx.beginPath(); ctx.moveTo(pts[0].x, 0); ctx.lineTo(pts[0].x, h); ctx.stroke();
      ctx.restore(); return true;
    }
    if (typ === "chan" && pts.length >= 2) {
      const a = pts[0], b = pts[1], o = pts[2] ? pts[2].y - a.y : 0;
      const line = (dy) => { ctx.beginPath(); ctx.moveTo(a.x, a.y + dy); ctx.lineTo(b.x, b.y + dy); ctx.stroke(); };
      if (o) {
        ctx.globalAlpha = 0.12;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(b.x, b.y + o); ctx.lineTo(a.x, a.y + o); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = 1;
        line(o);
        ctx.setLineDash([5, 4]); ctx.globalAlpha = 0.6; line(o / 2); ctx.globalAlpha = 1; ctx.setLineDash([]);
      }
      line(0);
      ctx.restore(); return true;
    }
    if (typ === "meas" && pts.length >= 2) {
      const x = Math.min(pts[0].x, pts[1].x), y = Math.min(pts[0].y, pts[1].y);
      const ww = Math.abs(pts[1].x-pts[0].x), hh = Math.abs(pts[1].y-pts[0].y);
      ctx.globalAlpha = 0.15; ctx.fillRect(x,y,ww,hh); ctx.globalAlpha = 1;
      ctx.strokeRect(x,y,ww,hh);
      const p1 = d.points[0], p2 = d.points[1];
      const dp = (p2 && p1) ? (p2.p - p1.p) : 0;
      const pct = p1 && p1.p ? (dp / p1.p * 100) : 0;
      ctx.font = "11px sans-serif";
      ctx.fillText((dp>=0?"+":"") + (Math.abs(dp)>=1?dp.toFixed(2):dp.toFixed(5)) + "  " + pct.toFixed(2) + "%", x+4, y+14);
      ctx.restore(); return true;
    }
    if ((typ === "long" || typ === "short") && pts.length >= 3) {
      const entry = pts[0], stop = pts[1], tgt = pts[2], B = posBox(pane, entry.x, w), P = d.points;
      ctx.beginPath(); ctx.rect(0, 0, B.axis, h); ctx.clip();
      const zone = (y, col) => {
        ctx.fillStyle = ctx.strokeStyle = col;
        ctx.globalAlpha = 0.2; ctx.fillRect(B.x, Math.min(entry.y, y), B.w, Math.abs(y - entry.y));
        ctx.globalAlpha = 1; ctx.beginPath(); ctx.moveTo(B.x, y); ctx.lineTo(B.x + B.w, y); ctx.stroke();
      };
      zone(tgt.y, "#3ee6a0"); zone(stop.y, "#ff6b7a");
      ctx.strokeStyle = "#e8eef6";
      ctx.beginPath(); ctx.moveTo(B.x, entry.y); ctx.lineTo(B.x + B.w, entry.y); ctx.stroke();
      const risk = Math.abs(P[1].p - P[0].p), rew = Math.abs(P[2].p - P[0].p), pct = v => (P[0].p ? (Math.abs(v / P[0].p) * 100).toFixed(2) : "0.00") + "%";
      ctx.font = "600 11px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      const say = (y, t, col) => { if (Math.abs(y - entry.y) < 16) return; ctx.fillStyle = col; ctx.fillText(t, B.x + B.w / 2, (y + entry.y) / 2); };
      say(tgt.y, pct(rew) + (risk ? " \u00b7 " + (rew / risk).toFixed(2) + "R" : ""), "#b9f5da");
      say(stop.y, pct(risk) + " \u00b7 1R", "#ffc2c9");
      ctx.restore(); return true;
    }
    if (typ === "brush" && pts.length >= 2) {
      ctx.beginPath();
      ctx.lineWidth = 2; ctx.lineCap = ctx.lineJoin = "round";
      pts.forEach((p,i) => i ? ctx.lineTo(p.x,p.y) : ctx.moveTo(p.x,p.y));
      ctx.stroke();
      ctx.restore(); return true;
    }
    ctx.restore();
    return false;
  }

  function markExtra() {
    return {
      mode: state.mode,
      structure_tags: Array.from(document.querySelectorAll("#tag-struct .chip.on, #struct-bar .struct.on")).map(el => el.dataset.tag || el.textContent.trim()),
      setup_tags: Array.from(document.querySelectorAll("#chips .chip.on")).map(el => el.dataset.chip || el.textContent.trim()),
      tool_usage: Object.assign({}, state.toolUsage),
      magnet_on: !!state.magnet,
      replay_speeds_used: state.speedsUsed.slice(),
      left_tf: state.leftTf,
      right_tf: state.rightTf,
      platform: /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) ? undefined : "desktop",
    };
  }

  function noteSpeed(v) { if (v != null && state.speedsUsed.indexOf(v) < 0) state.speedsUsed.push(v); }
  function setAvail(tfs) {
    const allow = (sel) => {
      if (!sel) return;
      [...sel.options].forEach(o => { o.disabled = tfs && tfs.length ? !tfs.includes(Number(o.value)) : false; });
    };
    allow($("tf-left")); allow($("tf-right")); allow($("free-left")); allow($("free-right"));
    const p = $("tf-preset");
    if (p) {
      [...p.options].forEach(o => {
        if (o.value === "custom") return;
        const pair = PRESETS[o.value];
        o.disabled = !!(pair && tfs && (!tfs.includes(pair[0]) || !tfs.includes(pair[1])));
      });
    }
  }
  function syncView(st) {
    if (!st) return;
    if (st.left_tf) { state.leftTf = st.left_tf; if ($("tf-left")) $("tf-left").value = String(st.left_tf); }
    if (st.right_tf) { state.rightTf = st.right_tf; if ($("tf-right")) $("tf-right").value = String(st.right_tf); }
    if (st.available_tfs) setAvail(st.available_tfs);
    if ($("lab-slow-name") && st.left_label) $("lab-slow-name").textContent = st.left_label;
    if ($("lab-fast-name") && st.right_label) $("lab-fast-name").textContent = st.right_label;
    if ($("mode-pill")) $("mode-pill").textContent = (st.practice_mode === "daily5") ? "Daily 5" : "Free";
  }

  function install(api) {
    enhanceDOM();
    bindStart(api);
    G.__teamV2 = { state, magnetSnap, drawExtra, posBox, markExtra, noteSpeed, syncView, setAvail, collectFree, showDash, showStart };
    return G.__teamV2;
  }

  G.TeamV2 = { install, enhanceDOM, TOOLS, state, magnetSnap, drawExtra, markExtra, noteSpeed, syncView };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", enhanceDOM);
  else enhanceDOM();
})(typeof window !== "undefined" ? window : globalThis);
