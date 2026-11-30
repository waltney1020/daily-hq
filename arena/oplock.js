/* Op-Lock In arena, part 2 (runs after arena_v2.js, before the page script finishes booting).
   Re-lays out the arena to match Op-Lock In without touching the engine, scoring or export format:
   - one home screen (Today's five or Free practice, one Start button, streak, quick stats)
   - practice: one-row top bar, 5m / 1m / Both switch, play bar under the chart, and on phones a
     Buy / Sell / Skip bar with the trade details in a slide-up sheet
   - "Send to James": a clear consent screen, optional nickname, voice notes optional, then the
     phone's own share sheet. Nothing is ever uploaded by the app.
   - Team review (owner only): import the files traders send, check them, and see how each one is doing.
   Privacy: everything stays in this phone's storage. The only way data leaves is a file the trader
   makes and sends themselves, after ticking the consent box. */
(function (G) {
  "use strict";
  const RECIPIENT = "James";                       // who traders send their files to
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const api = (path, opt) => fetch(path, opt).then(async r => { const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || r.status); return j; });
  const player = () => { try { return (localStorage.getItem("team_arena_player") || "").trim(); } catch (e) { return ""; } };
  const ROLE = (() => { try { return localStorage.getItem("oplock_arena_role") || ""; } catch (e) { return ""; } })();
  const OWNER = ROLE === "owner";
  const narrow = () => G.innerWidth < 761;
  const toParent = msg => { if (G.OPLOCK_EMBED) try { G.parent.postMessage(Object.assign({ oplockArena: true }, msg), location.origin); } catch (e) {} };
  const fmtR = v => v == null || isNaN(v) ? "–" : (v >= 0 ? "+" : "−") + Math.abs(v).toFixed(2) + "R";
  const fmtPct = v => v == null || isNaN(v) ? "–" : Math.round(v * 100) + "%";
  const fmtUsd = v => v == null || isNaN(v) ? "–" : (v >= 0 ? "+$" : "−$") + Math.abs(Math.round(v)).toLocaleString();
  const ago = ms => { const d = Math.floor((Date.now() - ms) / 864e5); return d <= 0 ? "today" : d === 1 ? "yesterday" : d + " days ago"; };

  // Like TradingView: once a drawing is placed (Fib, trend line, zone…), the tool goes back to the cursor.
  // The page logs every finished drawing through its built-in /api/team/event route, so watch for that.
  const fetch0 = G.fetch;
  G.fetch = function (input, init) {
    try {
      const u = typeof input === "string" ? input : (input && input.url) || "";
      if (u.indexOf("/api/team/event") >= 0 && init && init.body) {
        const b = JSON.parse(init.body);
        if (b && b.type === "drawing_add" && b.payload && b.payload.type !== "structure") {
          // only if that tool is still the one picked: never cancel a tool chosen in the meantime
          const t = b.payload.type; setTimeout(() => { if (typeof G.setDrawTool === "function" && G.__teamDebug && G.__teamDebug.tool() === t) G.setDrawTool("select"); }, 30);
        }
      }
    } catch (e) {}
    return fetch0.apply(this, arguments);
  };

  // the player's profile has to exist before an export; make sure it does as early as possible
  if (player() && G.TeamLocal && G.TeamLocal.saveProfile) G.TeamLocal.saveProfile(player()).catch(() => {});

  function ready(fn) { if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fn); else fn(); }
  ready(() => setTimeout(build, 0));

  /* ================= build ================= */
  function build() {
    document.body.classList.add("ol");
    if (G.OPLOCK_EMBED) document.body.classList.add("ol-embed");
    if (OWNER) document.body.classList.add("ol-owner");
    buildHome(); buildPractice(); buildPick(); buildDash(); buildSend(); if (OWNER) buildReview(); creditCharts();
    // keep the home in step with the page script (it re-renders the hidden originals)
    const mo = new MutationObserver(() => schedule(renderHome));
    ["streak-n", "xp-level", "daily-meta", "day-pips", "pack"].forEach(id => { const e = $(id); if (e) mo.observe(e, { childList: true, subtree: true, characterData: true }); });
    const main = $("main"), start = $("start");
    new MutationObserver(() => {
      const on = main.classList.contains("on");
      document.body.classList.toggle("ol-playing", on);
      if (on && !document.body.dataset.olSession) { document.body.dataset.olSession = "1"; onSessionStart(); }
      if (!on) { delete document.body.dataset.olSession; closeSheet(); schedule(renderHome); }
    }).observe(main, { attributes: true, attributeFilter: ["class"] });
    if (start) new MutationObserver(() => { if (start.style.display !== "none") schedule(renderHome); }).observe(start, { attributes: true, attributeFilter: ["style"] });
    G.addEventListener("message", e => { if (e.origin !== location.origin || !e.data || !e.data.oplockArena) return; if (e.data.back) back(); });
    renderHome();
  }
  let schedT = 0;
  function schedule(fn) { clearTimeout(schedT); schedT = setTimeout(fn, 120); }

  /* ================= home ================= */
  let mode = "daily5";
  function buildHome() {
    const start = $("start"); if (!start || $("ol-home")) return;
    const h = document.createElement("div"); h.id = "ol-home";
    h.innerHTML = `
      <div class="olh-top">
        <button class="ol-ic" id="ol-back" aria-label="Back to Op-Lock In">‹</button>
        <div class="olh-t"><h1>Arena</h1><small>Paper only · stays on this phone</small></div>
        <div class="olh-streak"><b id="ol-streak">🔥 0</b><small id="ol-best">day streak</small></div>
      </div>
      <div class="olh-modes">
        <button type="button" class="olm on" data-olm="daily5"><b>Today's five</b><small id="ol-dmeta">5 mixed sessions</small><span class="olpips" id="ol-pips"></span></button>
        <button type="button" class="olm" data-olm="free"><b>Free practice</b><small>You pick the market and charts</small></button>
      </div>
      <div id="ol-daily"></div>
      <div id="ol-free" hidden></div>
      <button type="button" class="ol-btn" id="ol-start">Start</button>
      <div class="olh-mini" id="ol-mini"></div>
      <div id="ol-nudge"></div>
      <div class="olh-links"><button type="button" id="ol-res">My results</button><button type="button" id="ol-send">${OWNER ? "Export my data" : "Send to " + RECIPIENT}</button><button type="button" id="ol-how">How it works</button><button type="button" id="ol-rev" class="ol-owneronly">Team review</button></div>
      <details class="olh-more"><summary>More options</summary><div id="ol-moreopts"></div></details>`;
    start.insertBefore(h, start.firstChild);
    const fc = $("free-controls"); if (fc) { $("ol-free").appendChild(fc); fc.style.display = ""; }
    const pack = $("pack"); if (pack) $("ol-daily").appendChild(pack);
    const blind = $("blind") && $("blind").closest("label"); if (blind) $("ol-moreopts").appendChild(blind);
    const hint = start.querySelector(".hint"); if (hint) $("ol-moreopts").appendChild(hint);
    h.querySelectorAll("[data-olm]").forEach(b => b.onclick = () => setMode(b.dataset.olm));
    $("ol-start").onclick = () => {
      if (!player()) { askName(); return; }
      if (mode === "daily5") { const b = $("btn-random"); if (b) b.click(); }
      else { const b = $("btn-free-start"); if (b) b.click(); }
    };
    $("ol-back").onclick = () => toParent({ close: true });
    $("ol-res").onclick = () => { const b = document.querySelector('.mode-card[data-mode="dash"]'); if (b) b.click(); };
    $("ol-how").onclick = () => { const b = $("btn-help"); if (b) b.click(); };
    $("ol-send").onclick = openSend;
    $("ol-rev").onclick = () => showReview();
  }
  function setMode(m) {
    mode = m;
    document.querySelectorAll("[data-olm]").forEach(b => b.classList.toggle("on", b.dataset.olm === m));
    $("ol-free").hidden = m !== "free"; $("ol-daily").hidden = m !== "daily5";
    const v2 = document.querySelector(`.mode-card[data-mode="${m}"]`); if (v2) v2.click();
    renderHome();
  }
  function askName() {
    // only outside Op-Lock In (inside, the app passes the owner's name); reuse the page's own name box
    const b = $("btn-add-name"); if (b) b.click();
  }
  async function renderHome() {
    if (!$("ol-home")) return;
    const sn = $("streak-n"), streak = sn ? parseInt(sn.textContent, 10) || 0 : 0;
    $("ol-streak").textContent = "🔥 " + streak;
    const best = ($("best-streak") || {}).textContent || ""; const bm = best.match(/(\d+)/);
    $("ol-best").textContent = "day streak" + (bm && +bm[1] > streak ? " · best " + bm[1] : "");
    const dm = (($("daily-meta") || {}).textContent || "").match(/(\d+) of (\d+)/), done = dm ? +dm[1] : 0, total = dm ? +dm[2] : 5;
    $("ol-dmeta").textContent = done >= total ? "All 5 done today ✓" : `${done} of ${total} done today`;
    $("ol-pips").innerHTML = Array.from({ length: total }, (_, i) => `<i class="${i < done ? "on" : i === done ? "now" : ""}"></i>`).join("");
    $("ol-start").textContent = !player() ? "Add your name to start" : mode === "free" ? "Start practice" : done >= total ? "Today's five are done · play another" : `Start session ${done + 1} of ${total}`;
    const who = player(); let mini = "", nudge = "";
    if (who && G.TeamLocal) {
      try {
        const rows = await G.TeamLocal.decisions(who), e = G.TeamLocal.computeEdge(rows), lv = (($("xp-level") || {}).textContent || "").match(/Level (\d+)/);
        mini = `<div><b>${fmtPct(e.window.win_rate)}</b><small>win rate</small></div><div><b>${fmtR(e.avg_r)}</b><small>avg R</small></div><div><b>${rows.length}</b><small>calls saved</small></div><div><b>Lv ${lv ? lv[1] : 1}</b><small>level</small></div>`;
        if (!OWNER && rows.length) {
          let last = null; try { last = await G.TeamLocal.lastExport(); } catch (x) {}
          const newer = last ? rows.filter(r => (r.ts_unix_ms || 0) > last).length : rows.length;
          if (newer >= 5 && (!last || Date.now() - last > 6 * 864e5)) nudge = `<button type="button" class="ol-nudge" id="ol-nudge-b"><b>📤 ${newer} new calls since ${last ? "you last sent" : "you started"}</b><span>Send them to ${RECIPIENT} when you're ready. Only if you want to.</span></button>`;
        }
        writeSummary({ streak, done, total, calls: rows.length, ts: Date.now() });
      } catch (x) {}
    }
    $("ol-mini").innerHTML = mini; $("ol-nudge").innerHTML = nudge;
    const nb = $("ol-nudge-b"); if (nb) nb.onclick = openSend;
  }
  function writeSummary(s) { try { localStorage.setItem("oplock_arena_summary", JSON.stringify(s)); } catch (e) {} toParent({ summary: s }); }

  /* ================= practice ================= */
  function buildPractice() {
    const top = $("top"), body = $("body"), main = $("main"); if (!top || !body || $("ol-sub")) return;
    // top bar: market + clock on the left; tools, more and Finish on the right
    const acts = document.createElement("span"); acts.id = "ol-acts";
    acts.innerHTML = `<button type="button" class="ol-ic" id="ol-tools" aria-label="Drawing tools">✏️</button><button type="button" class="ol-ic" id="ol-menu-b" aria-label="More">⋯</button>`;
    top.appendChild(acts);
    const end = $("btn-end"); if (end) { end.textContent = "Finish"; end.title = "Finish this session and see how you did"; acts.appendChild(end); }
    $("ol-tools").onclick = () => { const t = $("ph-tools"); if (t) t.classList.toggle("open"); };
    // second row: the 15-minute line, then the chart switch
    const sub = document.createElement("div"); sub.id = "ol-sub";
    const wb = $("window-box"); if (wb) sub.appendChild(wb);
    const vs = $("view-switch"); if (vs) { vs.querySelector('[data-view="both"]').textContent = "Both"; sub.appendChild(vs); }
    top.after(sub);
    // play bar under the charts
    const play = document.createElement("div"); play.id = "ol-play";
    const ctr = top.querySelector(".controls"); if (ctr) play.appendChild(ctr);
    body.after(play);
    relabel();
    // the page rewrites some labels (Play / Pause); keep the short ones
    ["btn-play", "btn-ff", "btn-jump"].forEach(id => { const b = $(id); if (b) new MutationObserver(relabel).observe(b, { childList: true, characterData: true, subtree: true }); });
    // phone: Buy / Sell / Skip bar; the details slide up in a sheet
    const dec = document.createElement("div"); dec.id = "ol-dec";
    dec.innerHTML = `<div class="ol-sides"><button type="button" data-ols="long" class="b">▲ Buy</button><button type="button" data-ols="short" class="s">▼ Sell</button><button type="button" data-ols="skip" class="k">Skip</button></div>
      <div class="ol-open" hidden><span id="ol-open-t"></span><button type="button" id="ol-tp" class="b">Take profit</button><button type="button" id="ol-exit" class="s">Exit</button></div>`;
    play.after(dec);
    dec.querySelectorAll("[data-ols]").forEach(b => b.onclick = () => {
      const id = { long: "btn-long", short: "btn-short", skip: "btn-skip" }[b.dataset.ols]; const t = $(id); if (t) t.click();
      openSheet(b.dataset.ols);
    });
    $("ol-tp").onclick = () => { const t = $("btn-tp"); if (t) t.click(); };
    $("ol-exit").onclick = () => { const t = $("btn-exit"); if (t) t.click(); };
    const ob = $("open-box"), syncOpen = () => {
      const open = ob && ob.classList.contains("on");
      dec.querySelector(".ol-open").hidden = !open; dec.querySelector(".ol-sides").hidden = !!open;
      if (open) $("ol-open-t").textContent = "Open " + ((($("open-side") || {}).textContent || "").trim() || "trade") + " @ " + (($("open-entry") || {}).textContent || "");
    };
    if (ob) { new MutationObserver(syncOpen).observe(ob, { attributes: true, childList: true, subtree: true, characterData: true }); syncOpen(); }
    // the details sheet (the original panel), with a header and a close handle on phones
    const panel = $("panel");
    if (panel) {
      const head = document.createElement("div"); head.id = "ol-sheethead";
      head.innerHTML = `<span class="grab"></span><b id="ol-sheet-t">Your call</b><button type="button" class="ol-ic" id="ol-sheet-x" aria-label="Close">✕</button>`;
      panel.insertBefore(head, panel.firstChild);
      $("ol-sheet-x").onclick = closeSheet;
      const chips = $("chips");
      if (chips) { chips.classList.add("ol-less"); const more = document.createElement("button"); more.type = "button"; more.id = "ol-chips-more"; more.className = "chip"; more.textContent = "+ more reasons"; more.onclick = () => { chips.classList.toggle("ol-less"); more.textContent = chips.classList.contains("ol-less") ? "+ more reasons" : "Fewer"; }; chips.after(more); }
      const save = $("btn-save"); if (save) save.textContent = "Save · place the trade";
      // reasons and note go above Save: they're the most useful part of each call for the bot
      if (save && chips) { const lab = document.createElement("div"); lab.className = "ol-why"; lab.textContent = "Why? Tap all that fit"; panel.insertBefore(lab, save); panel.insertBefore(chips, save); const mb = $("ol-chips-more"); if (mb) panel.insertBefore(mb, save); const note = $("note"); if (note) panel.insertBefore(note, save); }
      // close the sheet once the call is saved (the page writes a confirmation into #flash)
      const fl = $("flash"); if (fl) new MutationObserver(() => { if (/^Saved/.test(fl.textContent)) setTimeout(closeSheet, 250); }).observe(fl, { childList: true, characterData: true, subtree: true });
    }
    // side buttons mirror the real ones
    ["btn-long", "btn-short", "btn-skip"].forEach((id, i) => { const t = $(id); if (!t) return; const k = ["long", "short", "skip"][i];
      new MutationObserver(() => { const p = dec.querySelector(`[data-ols="${k}"]`); if (p) p.classList.toggle("on", t.classList.contains("on")); }).observe(t, { attributes: true, attributeFilter: ["class"] }); });
    // tools tray: drawing tools plus the structure tags
    const tray = $("ph-tools");
    if (tray) {
      tray.querySelector("h4") && (tray.querySelector("h4").textContent = "Draw");
      const sb = $("struct-bar"); const tags = sb ? [...sb.querySelectorAll("button.struct")] : [];
      if (tags.length) { const row = document.createElement("div"); row.className = "ol-tags"; row.innerHTML = `<h4 class="v2-lbl">Tag what you see</h4>`; tags.forEach(t => row.appendChild(t)); tray.appendChild(row); }
      const x = document.createElement("button"); x.type = "button"; x.className = "ol-ic ol-trayx"; x.setAttribute("aria-label", "Close tools"); x.textContent = "✕"; x.onclick = () => tray.classList.remove("open"); tray.appendChild(x);
    }
    buildMenu();
    // fast-forward runs while held; a quick tap gets a hint instead of silently doing nothing
    const ff = $("btn-ff"); if (ff) { let t0 = 0; const down = () => { t0 = Date.now(); }, up = () => { if (t0 && Date.now() - t0 < 280) hint("Hold ⏩ to fast-forward"); t0 = 0; };
      ff.addEventListener("touchstart", down, { passive: true }); ff.addEventListener("mousedown", down); ff.addEventListener("touchend", up); ff.addEventListener("mouseup", up); }
  }
  function hint(msg) { if (typeof G.toast === "function") { try { G.toast(msg); return; } catch (e) {} } }
  function relabel() {
    const set = (id, txt) => { const b = $(id); if (b && b.textContent !== txt) b.textContent = txt; };
    const pb = $("btn-play"); if (pb) set("btn-play", /pause|❚❚/i.test(pb.textContent) ? "❚❚" : "▶");
    set("btn-ff", "⏩"); set("btn-plus1m", "+1m"); set("btn-plus5m", "+5m"); set("btn-jump", "15m ⇥");
    const s = $("btn-step"); if (s) { s.textContent = "⏭"; s.title = "Step forward one bar"; s.setAttribute("aria-label", "Step forward one bar"); const pb = $("btn-play"); if (pb && pb.nextElementSibling !== s) pb.after(s); }
    const j = $("btn-jump"); if (j) { j.title = "Jump to the next 15-minute window"; j.setAttribute("aria-label", j.title); }
    const f = $("btn-ff"); if (f) f.setAttribute("aria-label", "Hold to fast-forward");
    const k = $("btn-skip"); if (k && k.textContent !== "Skip") k.textContent = "Skip";
  }
  function buildMenu() {
    const m = document.createElement("div"); m.id = "ol-menu"; m.hidden = true;
    m.innerHTML = `<div class="ol-menu-in" role="dialog" aria-label="More"><div class="ol-mh"><b>Session</b><button type="button" class="ol-ic" id="ol-menu-x" aria-label="Close">✕</button></div>
      <div class="ol-mrow"><span>Charts</span><span id="ol-m-tf"></span></div>
      <div class="ol-mrow"><span>Show</span><span id="ol-m-tg" class="ol-tg"></span></div>
      <div class="ol-mgrid">
        <button type="button" id="ol-m-sound">🔊 Sound</button><button type="button" id="ol-m-mic">🎙️ Voice note</button><button type="button" id="ol-m-narr">🗣️ Narrate</button>
        <button type="button" id="ol-m-res">📅 My results</button><button type="button" id="ol-m-keys" class="ol-desk">⌨️ Keys</button><button type="button" id="ol-m-home">⌂ Leave session</button>
      </div><p class="ol-fine">Leaving keeps every call you already saved.</p></div>`;
    document.body.appendChild(m);
    const tf = $("tf-preset"); if (tf) $("ol-m-tf").appendChild(tf);
    ["tf-left", "tf-right"].forEach(id => { const e = $(id); if (e) $("ol-m-tf").appendChild(e); });
    // RSI panel (new) first; the old RSI price levels across the chart start off but stay available
    const rp = document.createElement("label"); rp.innerHTML = `<input type="checkbox" id="ol-rsi-panel"> RSI panel`; $("ol-m-tg").appendChild(rp);
    const rpc = $("ol-rsi-panel"); rpc.checked = (() => { try { return localStorage.getItem("oplock_rsi_panel") !== "0"; } catch (e) { return true; } })();
    rpc.onchange = () => { if (G.__olSetRsi) G.__olSetRsi(rpc.checked); };
    const tgr = $("tg-rsi"); if (tgr) { tgr.checked = (() => { try { return localStorage.getItem("oplock_rsi_levels") === "1"; } catch (e) { return false; } })(); const sp = tgr.closest("label").querySelector("span"); if (sp) sp.textContent = "RSI levels on chart";
      tgr.addEventListener("change", () => { try { localStorage.setItem("oplock_rsi_levels", tgr.checked ? "1" : "0"); } catch (e) {} }); }
    const tg = $("toggles"); if (tg) tg.querySelectorAll("label").forEach(l => { if (l.querySelector("input[type=checkbox]")) $("ol-m-tg").appendChild(l); });
    ["tg-struct", "tg-chart-only"].forEach(id => { const i = $(id); if (i) $("ol-m-tg").appendChild(i.closest("label")); });
    const click = id => () => { const b = $(id); if (b) b.click(); };
    $("ol-m-sound").onclick = () => { click("btn-mute")(); setTimeout(() => $("ol-m-sound").textContent = (/off/i.test(($("btn-mute") || {}).textContent || "") ? "🔇 Sound off" : "🔊 Sound on"), 50); };
    $("ol-m-mic").onclick = () => { closeMenu(); click("mic-btn")(); };
    $("ol-m-narr").onclick = () => { closeMenu(); click("narrate-btn")(); };
    $("ol-m-res").onclick = () => { closeMenu(); click("btn-dash-live")(); };
    $("ol-m-keys").onclick = () => { closeMenu(); click("btn-keys")(); };
    $("ol-m-home").onclick = () => { closeMenu(); click("btn-home-live")(); };
    $("ol-menu-x").onclick = closeMenu; m.onclick = e => { if (e.target === m) closeMenu(); };
    if (!(G.MediaRecorder && navigator.mediaDevices)) { $("ol-m-mic").hidden = true; $("ol-m-narr").hidden = true; }
    $("ol-menu-b").onclick = () => { m.hidden = false; $("ol-m-sound").textContent = /off/i.test(($("btn-mute") || {}).textContent || "") ? "🔇 Sound off" : "🔊 Sound on"; };
  }
  const closeMenu = () => { const m = $("ol-menu"); if (m) m.hidden = true; };
  function openSheet(side) {
    if (!narrow()) return;
    const t = $("ol-sheet-t"); if (t) t.textContent = side === "long" ? "Buy" : side === "short" ? "Sell" : "Skip this one";
    document.body.classList.add("ol-sheet"); document.body.dataset.olSide = side;
  }
  function closeSheet() { document.body.classList.remove("ol-sheet"); }
  function onSessionStart() {
    closeSheet(); closeMenu(); relabel(); clearPick(true);
    // phones start on the slower chart alone; wide screens show both side by side
    setTimeout(() => { const b = document.querySelector(`#view-switch [data-view="${narrow() ? "slow" : "both"}"]`); if (b) b.click(); }, 80);
  }

  /* ================= tap a drawing to select it, then delete it (like TradingView) =================
     The page owns the drawings (__teamDebug.drawings()). A selection is shown on its own layer, so the round
     handles never end up in the chart picture saved with a call. */
  const DNAME = { trend: "Trend line", ray: "Ray", ext: "Extended line", hline: "Horizontal line", vline: "Vertical line", arrow: "Arrow", rect: "Zone", chan: "Channel", fib: "Fib", meas: "Measure", long: "Long", short: "Short", text: "Text", brush: "Brush", structure: "Tag" };
  const FIB = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
  let pick = null, pickT = 0, gone = null;
  const dbg = () => G.__teamDebug, shapes = () => { try { return dbg().drawings(); } catch (e) { return []; } };
  const shownOn = (d, pane) => d.pane === pane || (!d.chart_only && d.mirror !== false);
  const pxy = (pane, q) => { try { return G.tpToXY(pane, q.t, q.p); } catch (e) { return null; } };
  const priceY = (pane, p) => { try { return G.seriesOf(pane).priceToCoordinate(p); } catch (e) { return null; } };
  function segD(x, y, a, b, lo, hi) { const dx = b.x - a.x, dy = b.y - a.y, L = dx * dx + dy * dy; let t = L ? ((x - a.x) * dx + (y - a.y) * dy) / L : 0; t = Math.max(lo, Math.min(hi, t)); return Math.hypot(x - (a.x + t * dx), y - (a.y + t * dy)); }
  const boxD = (x, y, x0, y0, x1, y1) => x >= Math.min(x0, x1) && x <= Math.max(x0, x1) && y >= Math.min(y0, y1) && y <= Math.max(y0, y1);
  // how far (px) a tap is from a drawing; inside a filled shape counts, but a line closer by wins
  function distTo(d, pane, x, y, rad) {
    const raw = d.points || [], P = raw.map(q => pxy(pane, q)).filter(Boolean), soft = rad * 0.9; let m = Infinity;
    P.forEach(q => { m = Math.min(m, Math.hypot(q.x - x, q.y - y)); });
    const T = d.type, two = P.length >= 2;
    if (T === "hline" && raw[0]) { const yy = priceY(pane, raw[0].p); if (yy != null) m = Math.min(m, Math.abs(yy - y)); }
    else if (T === "vline" && P[0]) m = Math.min(m, Math.abs(P[0].x - x));
    else if (T === "fib" && raw.length >= 2) FIB.forEach(l => { const yy = priceY(pane, raw[0].p + (raw[1].p - raw[0].p) * l); if (yy != null) m = Math.min(m, Math.abs(yy - y)); });
    else if (T === "ray" && two) m = Math.min(m, segD(x, y, P[0], P[1], 0, 1e6));
    else if (T === "ext" && two) m = Math.min(m, segD(x, y, P[0], P[1], -1e6, 1e6));
    else if ((T === "rect" || T === "meas") && two) { if (boxD(x, y, P[0].x - 4, P[0].y, P[1].x, P[1].y)) m = Math.min(m, soft); const a = P[0], b = P[1], c = { x: b.x, y: a.y }, e = { x: a.x, y: b.y }; [[a, c], [c, b], [b, e], [e, a]].forEach(s => { m = Math.min(m, segD(x, y, s[0], s[1], 0, 1)); }); }
    else if ((T === "long" || T === "short") && two) { const ys = P.map(q => q.y); let B = { x: P[0].x, w: 104 }; try { B = G.__teamV2.posBox(pane, P[0].x, $(pane === "m1" ? "overlay-1m" : "overlay-10s").width); } catch (e) {} if (boxD(x, y, B.x, Math.min(...ys) - 4, B.x + B.w, Math.max(...ys) + 4)) m = Math.min(m, soft); }
    else if (T === "chan" && two) {
      const a = P[0], b = P[1], o = P[2] ? P[2].y - a.y : 0; m = Math.min(m, segD(x, y, a, b, 0, 1), segD(x, y, { x: a.x, y: a.y + o }, { x: b.x, y: b.y + o }, 0, 1));
      if (o && b.x !== a.x && x >= Math.min(a.x, b.x) && x <= Math.max(a.x, b.x)) { const k = (y - (a.y + (b.y - a.y) * (x - a.x) / (b.x - a.x))) / o; if (k >= 0 && k <= 1) m = Math.min(m, soft); }
    }
    else if (T === "text" && P[0]) { if (boxD(x, y, P[0].x - 4, P[0].y - 22, P[0].x + 10 + 7 * String(d.text || "").length, P[0].y + 6)) m = Math.min(m, 2); }
    else if (T === "structure" && P[0]) { if (boxD(x, y, P[0].x - 6, P[0].y - 12, P[0].x + 18 + 7 * String(d.text || d.tag || "").length, P[0].y + 12)) m = Math.min(m, 2); }
    else for (let i = 1; i < P.length; i++) m = Math.min(m, segD(x, y, P[i - 1], P[i], 0, 1));
    return m;
  }
  function drawingAt(pane, x, y, rad) {
    let best = null, bd = rad; const L = shapes();
    for (let i = L.length - 1; i >= 0; i--) { const d = L[i]; if (!d || !shownOn(d, pane)) continue; const v = distTo(d, pane, x, y, rad); if (v < bd || (best === null && v <= bd)) { best = d; bd = v; } }
    return best;
  }
  function logDraw(type, d) {
    const who = player(); if (!who) return; let sid = null, st = null; try { sid = dbg().sid(); st = dbg().state(); } catch (e) {}
    fetch0("/api/team/event", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ user: who, player: who, session_id: sid, tape: st && st.tape, symbol: st && st.symbol, type, ts_unix_ms: Date.now(), payload: { type: d.type, id: d.id, source_chart: d.source_chart || d.pane } }) }).catch(() => {});
  }
  const redraw = () => { try { G.redrawOverlays(); } catch (e) {} };
  function buildPick() {
    const bar = document.createElement("div"); bar.id = "ol-pick"; bar.hidden = true; document.body.appendChild(bar);
    [["overlay-1m", "m1"], ["overlay-10s", "s10"]].forEach(([id, pane]) => {
      const ov = $(id); if (!ov) return; const wrap = ov.parentElement;
      const lay = document.createElement("canvas"); lay.className = "ol-sel"; lay.dataset.pane = pane; wrap.appendChild(lay);
      let tap = null;
      const spot = ev => { const r = ov.getBoundingClientRect(); return { x: ev.clientX - r.left, y: ev.clientY - r.top }; };
      wrap.addEventListener("pointerdown", ev => {
        if (ev.isPrimary === false) { tap = null; return; }
        let tool = "select"; try { tool = dbg().tool(); } catch (e) {}
        tap = tool === "select" && (ev.button || 0) === 0 ? Object.assign(spot(ev), { id: ev.pointerId, t: Date.now(), far: false, touch: ev.pointerType !== "mouse" }) : null;
      }, { capture: true });
      // dragging the price scale moves the candles without moving time, so keep the drawings on them
      wrap.addEventListener("pointermove", ev => { if (tap && Math.hypot(spot(ev).x - tap.x, spot(ev).y - tap.y) > 8) tap.far = true; if (ev.buttons) soonRedraw(); }, { capture: true });
      wrap.addEventListener("wheel", soonRedraw, { passive: true }); wrap.addEventListener("dblclick", soonRedraw);
      G.addEventListener("pointercancel", () => { tap = null; });
      G.addEventListener("pointerup", ev => {
        const k = tap; tap = null; if (!k || k.id !== ev.pointerId || k.far || Date.now() - k.t > 600) return;
        const ch = G.chartOf && G.chartOf(pane); if (!ch) return;
        if (k.x > ch.timeScale().width() || k.y > $(pane === "m1" ? "chart-1m" : "chart-10s").clientHeight - ch.timeScale().height()) return;   // price or time scale
        try { if (G.hitSLTP(pane, k.y, 7)) return; } catch (e) {}       // the stop and target lines come first
        const d = drawingAt(pane, k.x, k.y, k.touch ? 16 : 8);
        if (d) setPick(d, pane); else if (pick) clearPick();
      });
    });
    document.addEventListener("keydown", ev => {
      if (!pick || /^(INPUT|TEXTAREA|SELECT)$/.test((ev.target || {}).tagName || "")) return;
      if (ev.key === "Delete" || ev.key === "Backspace") { ev.preventDefault(); deletePick(); } else if (ev.key === "Escape") clearPick();
    });
    if (G.ResizeObserver) new ResizeObserver(placeBar).observe($("body"));
  }
  let rdQ = 0;
  function soonRedraw() { if (rdQ) return; rdQ = requestAnimationFrame(() => requestAnimationFrame(() => { rdQ = 0; redraw(); })); }
  G.__olRedrawSoon = soonRedraw;
  function placeBar() {
    const bar = $("ol-pick"); if (!bar || bar.hidden) return;
    const pane = bar.dataset.pane, w = $(pane === "m1" ? "overlay-1m" : "overlay-10s").parentElement, r = w.getBoundingClientRect();
    if (r.width < 4) { clearPick(true); return; }
    const bw = bar.offsetWidth, x = Math.max(8, Math.min(G.innerWidth - bw - 8, r.left + (r.width - 56 - bw) / 2));
    bar.style.left = Math.round(x) + "px"; bar.style.top = Math.round(r.top + 30) + "px";
  }
  function setPick(d, pane) {
    clearTimeout(pickT); gone = null; pick = d; const bar = $("ol-pick"); bar.dataset.pane = pane;
    bar.innerHTML = `<span>${esc(DNAME[d.type] || "Drawing")}</span><button type="button" class="del" id="ol-pick-del"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12M10.5 10.5v5.5M13.5 10.5v5.5"/></svg>Delete</button><button type="button" class="x" id="ol-pick-x" aria-label="Deselect">✕</button>`;
    bar.hidden = false; $("ol-pick-del").onclick = deletePick; $("ol-pick-x").onclick = () => clearPick();
    placeBar(); requestAnimationFrame(selLoop);
  }
  function clearPick(all) {
    pick = null; if (all) gone = null; clearTimeout(pickT); const bar = $("ol-pick"); if (bar) bar.hidden = true; paintSel();
  }
  function deletePick() {
    const d = pick, L = shapes(), i = L.indexOf(d); if (i < 0) { clearPick(true); return; }
    L.splice(i, 1); pick = null; redraw(); paintSel(); logDraw("drawing_delete", d);
    let sid = null; try { sid = dbg().sid(); } catch (e) {}
    gone = { d, i, sid }; const bar = $("ol-pick");
    bar.innerHTML = `<span>${esc(DNAME[d.type] || "Drawing")} deleted</span><button type="button" class="un" id="ol-pick-un">Undo</button>`;
    $("ol-pick-un").onclick = () => {
      const g = gone, pane = bar.dataset.pane; gone = null; if (!g) return; let now = null; try { now = dbg().sid(); } catch (e) {}
      if (now !== g.sid) { clearPick(true); return; }
      const A = shapes(); A.splice(Math.min(g.i, A.length), 0, g.d); redraw(); logDraw("drawing_restore", g.d); setPick(g.d, pane);
    };
    placeBar(); clearTimeout(pickT); pickT = setTimeout(() => clearPick(true), 5000);
  }
  // round handles on the selected drawing; follows the chart while it's selected
  function selLoop() {
    if (!pick) { paintSel(); return; }
    if (shapes().indexOf(pick) < 0 || !document.body.classList.contains("ol-playing")) { clearPick(true); return; }
    paintSel(); requestAnimationFrame(selLoop);
  }
  function paintSel() {
    document.querySelectorAll("canvas.ol-sel").forEach(c => {
      const w = c.parentElement, pane = c.dataset.pane, W = w.clientWidth, H = w.clientHeight, dpr = G.devicePixelRatio || 1, ctx = c.getContext("2d");
      if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      if (!pick || W < 4 || !shownOn(pick, pane)) return;
      let axis = W; try { axis = G.chartOf(pane).timeScale().width(); } catch (e) {}
      const raw = pick.points || []; let P = raw.map(q => pxy(pane, q)).filter(Boolean);
      if (pick.type === "hline" && raw[0]) { const y = priceY(pane, raw[0].p); P = y == null ? [] : [{ x: axis / 2, y }]; }
      if (pick.type === "brush" && P.length > 2) P = [P[0], P[P.length - 1]];
      if (pick.type === "vline" && P[0]) P = [{ x: P[0].x, y: H * 0.4 }];
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, axis, H); ctx.clip();
      P.forEach(q => { ctx.beginPath(); ctx.arc(q.x, q.y, 6, 0, 7); ctx.fillStyle = "#0B1110"; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = "#86D6CC"; ctx.stroke(); });
      ctx.restore();
    });
  }

  /* ================= results ================= */
  function buildDash() {
    const dm = $("dash-month"); if (!dm) return;
    const fmt = () => { const t = dm.textContent.trim(); const m = t.match(/^(\d{4})-(\d{2})$/); if (m) dm.textContent = new Date(+m[1], +m[2] - 1, 1).toLocaleDateString([], { month: "long", year: "numeric" }); const ct = $("cal-title"); if (ct && /^\d{4}-\d{2}$/.test(ct.textContent.trim())) ct.textContent = "Calendar"; };
    new MutationObserver(fmt).observe(dm, { childList: true, characterData: true, subtree: true });
    const ct = $("cal-title"); if (ct) new MutationObserver(fmt).observe(ct, { childList: true, characterData: true, subtree: true });
    const home = $("dash-home"); if (home) home.textContent = "‹ Back";
    const k = $("dash"); if (k) { const h = k.querySelector(".kicker"); if (h) h.textContent = "Paper only · this phone only"; }
  }

  /* ================= send to James (consent, then the phone's share sheet) ================= */
  function buildSend() {
    const w = document.createElement("div"); w.id = "ol-sendw"; w.hidden = true;
    w.innerHTML = `<div class="ol-modal" role="dialog" aria-label="Send your practice">
      <div class="ol-mh"><b id="ol-send-h">Send your practice to ${RECIPIENT}</b><button type="button" class="ol-ic" id="ol-send-x" aria-label="Close">✕</button></div>
      <p class="ol-p" id="ol-send-why">${OWNER ? "Makes a file of your arena practice on this phone, for the bot pipeline. Nothing is uploaded." : `${RECIPIENT} uses this to review how you're trading and to help train a trading bot. Nothing leaves your phone unless you send the file yourself.`}</p>
      <div class="ol-what"><b>What's in the file</b><ul>
        <li>Every call you saved: buy, sell or skip, stop, target, how sure you were, your reasons and notes</li>
        <li>The chart around each call, your drawings, and how you used the replay</li>
        <li>Your results (paper only)</li>
        <li id="ol-send-voice">Voice notes, if you recorded any</li></ul>
        <b>Not in it</b><ul><li>Anything else from Op-Lock In: your trades, journal, health, money or contacts</li></ul></div>
      <label class="ol-f">Name on the file<input id="ol-alias" autocomplete="off" placeholder="A nickname is fine"></label>
      <label class="ol-chk"><input type="checkbox" id="ol-voice" checked> Include voice notes</label>
      <label class="ol-chk"><input type="checkbox" id="ol-consent"> I choose to share this file${OWNER ? "" : " with " + RECIPIENT}, for reviewing my practice and training the bot.</label>
      <p class="ol-st" id="ol-send-st"></p>
      <div class="ol-row"><button type="button" class="ol-btn" id="ol-make">Make the file</button><button type="button" class="ol-btn g" id="ol-share" hidden>Send it</button></div>
      <p class="ol-fine" id="ol-last"></p></div>`;
    document.body.appendChild(w);
    $("ol-send-x").onclick = () => { w.hidden = true; };
    w.onclick = e => { if (e.target === w) w.hidden = true; };
    let file = null;
    $("ol-make").onclick = async () => {
      const st = $("ol-send-st");
      if (!$("ol-consent").checked) { st.textContent = "Tick the box first. Nothing is made or sent without it."; return; }
      const who = player(); if (!who) { st.textContent = "Add your name first."; return; }
      st.textContent = "Making the file on this phone…"; $("ol-make").disabled = true;
      try {
        await G.TeamLocal.saveProfile(who);
        const r = await G.TeamLocal.makeExport({ player: who, user: who, alias: $("ol-alias").value.trim() || who, consent: true, consent_ts_unix_ms: Date.now(), no_audio: !$("ol-voice").checked });
        file = new File([r.blob], r.fname, { type: "application/zip" });
        try { await G.TeamLocal.setLastExport(Date.now()); } catch (e) {}
        st.textContent = `File ready: ${r.manifest.n_decisions} calls, ${Math.max(1, Math.round(r.blob.size / 1024))} KB. Nothing has been sent.`;
        $("ol-share").hidden = false; $("ol-make").hidden = true; renderHome();
      } catch (e) { st.textContent = e.message || "Couldn't make the file."; }
      $("ol-make").disabled = false;
    };
    $("ol-share").onclick = async () => {
      if (!file) return; const st = $("ol-send-st");
      if (navigator.canShare && navigator.share && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file], title: "Arena practice", text: OWNER ? "Arena practice export" : `Arena practice for ${RECIPIENT}` }); st.textContent = "Done. It went only where you chose to send it."; return; }
        catch (e) { if (e && e.name === "AbortError") { st.textContent = "Not sent. The file is still ready."; return; } }
      }
      const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      st.textContent = `Saved to your Downloads as ${file.name}. Send it to ${RECIPIENT} however you like.`;
    };
  }
  async function openSend() {
    const w = $("ol-sendw"); if (!w) return;
    if (!player()) { askName(); return; }
    $("ol-alias").value = player(); $("ol-consent").checked = false; $("ol-voice").checked = true;
    $("ol-send-st").textContent = ""; $("ol-share").hidden = true; $("ol-make").hidden = false;
    let last = null; try { last = await G.TeamLocal.lastExport(); } catch (e) {}
    $("ol-last").textContent = last ? "Last file made " + ago(last) + "." : "You haven't made a file yet.";
    w.hidden = false;
  }

  /* ================= team review (owner only): files traders sent, checked and summed up ================= */
  const RV_DB = "oplock-team-review";
  function rdb() { return new Promise((res, rej) => { const r = indexedDB.open(RV_DB, 1); r.onupgradeneeded = () => r.result.createObjectStore("players", { keyPath: "slug" }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
  async function rAll() { const d = await rdb(); return new Promise((res, rej) => { const q = d.transaction("players").objectStore("players").getAll(); q.onsuccess = () => res(q.result || []); q.onerror = () => rej(q.error); }); }
  async function rPut(v) { const d = await rdb(); return new Promise((res, rej) => { const t = d.transaction("players", "readwrite"); t.objectStore("players").put(v); t.oncomplete = res; t.onerror = () => rej(t.error); }); }
  async function rDel(slug) { const d = await rdb(); return new Promise((res, rej) => { const t = d.transaction("players", "readwrite"); t.objectStore("players").delete(slug); t.oncomplete = res; t.onerror = () => rej(t.error); }); }
  function buildReview() {
    const s = document.createElement("section"); s.id = "ol-review"; s.hidden = true;
    s.innerHTML = `<div class="olh-top"><button class="ol-ic" id="rv-back" aria-label="Back">‹</button><div class="olh-t"><h1>Team review</h1><small>Files your traders chose to send you</small></div></div>
      <label class="ol-btn g ol-file">📥 Add files they sent<input type="file" id="rv-in" accept=".zip,application/zip" multiple hidden></label>
      <p class="ol-st" id="rv-st"></p><div id="rv-list"></div><div id="rv-detail"></div>
      <p class="ol-fine">Stored only on this device. Every file is checked: the trader's consent must be on it and its fingerprints must match, or it's turned away. Keep the original .zip files for the bot pipeline (python -m trade_helper team --import-export).</p>`;
    $("app").appendChild(s);
    $("rv-back").onclick = hideReview;
    $("rv-in").onchange = async e => { const fs = [...e.target.files]; e.target.value = ""; for (const f of fs) await importZip(f); renderReview(); };
  }
  function showReview() { const s = $("ol-review"); if (!s) return; $("start").style.display = "none"; if ($("dash")) $("dash").classList.remove("on"); s.hidden = false; renderReview(); }
  function hideReview() { const s = $("ol-review"); if (s) s.hidden = true; $("start").style.display = ""; }
  async function importZip(f) {
    const st = $("rv-st"), T = G.TeamLocal;
    try {
      const zip = await G.JSZip.loadAsync(f), mf = zip.file("manifest.json");
      if (!mf) throw new Error("not an arena export (no manifest)");
      const man = JSON.parse(await mf.async("string"));
      if (man.consent !== true) throw new Error("the trader's consent isn't on this file");
      const sums = man.file_sha256 || {};
      for (const rel of Object.keys(sums)) { const zf = zip.file(rel); if (!zf) throw new Error("a file is missing: " + rel); const h = await T.sha256(await zf.async("uint8array")); if (h !== sums[rel]) throw new Error("it was changed after it was made (" + rel + ")"); }
      const integ = await T.sha256(new TextEncoder().encode(T.asciiJSON(T.sortedJSON({ schema_version: man.schema_version, file_sha256: sums }))));
      if (man.integrity_sha256 && integ !== man.integrity_sha256) throw new Error("its fingerprint doesn't match");
      const dj = zip.file("decisions.jsonl"), rows = dj ? (await dj.async("string")).split("\n").filter(Boolean).map(l => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean) : [];
      const edge = T.computeEdge(rows), dash = T.dashboardFrom(rows, null);
      // same definitions as the arena's own verdict: R = net result after fees ÷ risk to the stop; win = the call was right
      const rAfterFees = r => { const n = (r.outcome || {}).net_bps, e = r.price, s = r.stop; if (s == null || !e || n == null) return null; const risk = Math.abs(e - s) / e * 10000; return risk > 1e-6 ? Number(n) / risk : null; };
      const slim = rows.map(r => ({ ts: r.ts_unix_ms, kind: r.kind, d: r.decision, sym: r.symbol, reg: r.regime_label || r.regime, r: rAfterFees(r), win: (r.outcome || {}).correct != null ? !!(r.outcome || {}).correct : (r.win != null ? !!r.win : null), bps: (r.outcome || {}).net_bps,
        conf: r.confidence, tags: (r.setup_tags || r.reasons || []).slice(0, 8), hes: !!r.hesitated, chase: !!r.chased, ttd: r.time_to_decision_ms, mode: r.mode || r.practice_mode }));
      const alias = String(man.alias || man.player || "trader"), slug = T.slugify(alias);
      await rPut({ slug, alias, imported: Date.now(), exported: man.exported_unix_ms, n: rows.length, edge, net: dash.net_pnl_usd, rows: slim, app: man.app_version, platform: man.platform });
      st.textContent = `✓ ${alias}: ${rows.length} calls checked and added.`;
    } catch (e) { st.textContent = `✕ ${f.name}: not added, ${e.message || e}.`; }
  }
  const takes = rows => rows.filter(r => r.d === "long" || r.d === "short");
  function group(rows, key) {
    const g = {}; takes(rows).forEach(r => { const ks = Array.isArray(key(r)) ? key(r) : [key(r)]; ks.forEach(k => { if (k == null || k === "") return; (g[k] = g[k] || []).push(r); }); });
    return Object.entries(g).map(([k, L]) => { const rs = L.map(x => x.r).filter(v => v != null), ws = L.map(x => x.win).filter(v => v != null); return { k, n: L.length, avgR: rs.length ? rs.reduce((a, b) => a + b, 0) / rs.length : null, wr: ws.length ? ws.filter(Boolean).length / ws.length : null }; }).sort((a, b) => b.n - a.n);
  }
  function tbl(title, list) { if (!list.length) return ""; return `<h3 class="rh">${title}</h3><div class="rv-t">${list.slice(0, 8).map(x => `<div class="rv-r"><span>${esc(x.k)}</span><span>${x.n}</span><span>${fmtPct(x.wr)}</span><b class="${x.avgR > 0 ? "up" : x.avgR < 0 ? "dn" : ""}">${fmtR(x.avgR)}</b></div>`).join("")}</div>`; }
  async function renderReview(open) {
    const L = (await rAll()).sort((a, b) => (b.edge.avg_r || -9) - (a.edge.avg_r || -9)), box = $("rv-list");
    box.innerHTML = L.length ? L.map(p => { const e = p.edge, v = e.verdict || "";
      return `<button type="button" class="rv-p" data-rv="${esc(p.slug)}"><span class="rv-n"><b>${esc(p.alias)}</b><small>${p.n} calls · ${e.n_takes} takes · sent ${p.exported ? ago(p.exported) : "?"}</small></span>
        <span class="rv-k"><b class="${(e.avg_r || 0) > 0 ? "up" : (e.avg_r || 0) < 0 ? "dn" : ""}">${fmtR(e.avg_r)}</b><small>${fmtPct(e.window.win_rate)} · ${fmtUsd(p.net)}</small><em class="rv-v ${v.includes("real") ? "up" : v.includes("possible") ? "mid" : ""}">${esc(v)}</em></span></button>`; }).join("")
      : `<p class="ol-p">No files yet. When a trader taps "Send to ${RECIPIENT}" in their Arena and sends you the file, add it here.</p>`;
    box.querySelectorAll("[data-rv]").forEach(b => b.onclick = () => renderDetail(L.find(p => p.slug === b.dataset.rv)));
    $("rv-detail").innerHTML = "";
    if (open) renderDetail(L.find(p => p.slug === open));
  }
  function renderDetail(p) {
    if (!p) return; const R = p.rows, T = takes(R), e = p.edge, hes = R.filter(r => r.hes).length, chase = R.filter(r => r.chase).length, ttd = R.map(r => r.ttd).filter(v => v > 0).sort((a, b) => a - b);
    const med = ttd.length ? ttd[Math.floor(ttd.length / 2)] : null;
    $("rv-detail").innerHTML = `<div class="rv-d"><div class="ol-mh"><b>${esc(p.alias)}</b><button type="button" class="ol-ic" id="rv-dx" aria-label="Close">✕</button></div>
      <div class="olh-mini"><div><b>${fmtR(e.avg_r)}</b><small>avg R</small></div><div><b>${fmtPct(e.window.win_rate)}</b><small>called right</small></div><div><b>${fmtUsd(p.net)}</b><small>paper P&amp;L</small></div><div><b>${e.n_takes}/${e.n_skips}</b><small>takes/skips</small></div></div>
      <p class="ol-p"><b>${esc(e.verdict || "")}</b>. ${esc(e.verdict_detail || "")}</p>
      <p class="ol-p">Hesitated on ${hes} · chased ${chase} · typical time to decide ${med ? Math.round(med / 1000) + "s" : "–"}.</p>
      ${tbl("By market · takes · called right · avg R", group(R, r => r.sym))}${tbl("By confidence", group(R, r => r.conf ? ["", "😐 Unsure", "🙂 Fairly", "🔥 Very"][r.conf] : "No rating"))}${tbl("By reason", group(R, r => r.tags))}${tbl("By session", group(R, r => r.reg))}
      <div class="ol-row"><button type="button" class="ol-btn g" id="rv-rm">Remove ${esc(p.alias)}'s data from this device</button></div></div>`;
    $("rv-dx").onclick = () => { $("rv-detail").innerHTML = ""; };
    const rm = $("rv-rm"); rm.onclick = async () => { if (!rm.dataset.sure) { rm.dataset.sure = 1; rm.textContent = "Tap again to remove"; return; } await rDel(p.slug); renderReview(); };
    $("rv-detail").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /* ================= back button from Op-Lock In ================= */
  function back() {
    const modal = [...document.querySelectorAll(".modal-back.on, #consent-back.on, #name-back.on")][0];
    if (modal) { modal.classList.remove("on"); return; }
    if ($("ol-sendw") && !$("ol-sendw").hidden) { $("ol-sendw").hidden = true; return; }
    if ($("ol-menu") && !$("ol-menu").hidden) { closeMenu(); return; }
    if (document.body.classList.contains("ol-sheet")) { closeSheet(); return; }
    const tray = $("ph-tools"); if (tray && tray.classList.contains("open")) { tray.classList.remove("open"); return; }
    if (pick) { clearPick(); return; }
    if ($("main").classList.contains("on")) { const b = $("btn-home-live"); if (b) b.click(); return; }
    if ($("dash") && $("dash").classList.contains("on")) { const b = $("dash-home"); if (b) b.click(); return; }
    if ($("ol-review") && !$("ol-review").hidden) { hideReview(); return; }
    toParent({ close: true });
  }

  function creditCharts() {
    // the chart library's attribution (its logo is hidden on the charts)
    const st = document.querySelector('#onboard .step[data-step="1"]');
    if (st && !st.querySelector(".ol-credit")) { const p = document.createElement("p"); p.className = "ol-fine ol-credit"; p.innerHTML = 'Charts by <a href="https://www.tradingview.com/" target="_blank" rel="noopener">TradingView</a> Lightweight Charts™.'; st.appendChild(p); }
  }
})(window);
