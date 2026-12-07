/* Op-Lock In Concept 2: wording, icons and the day rail for the Impeccable pass (Home and Today). Loaded after app.js.
   Rules: Impeccable by Paul Bakaus, Apache-2.0, applied by hand. */
(function(){
const ICON={
 water:'<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
 streak:'<path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 2.5-5 .3 2 1.5 3 2.5 3-.5-3 0-5 0-8z"/>',
 done:'<path d="M4 12l5 5L20 6"/>'};
const svg=p=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const EMO=/^[\s☀-➿️‍]*(?:[\uD83C-\uD83E][\uDC00-\uDFFF][️‍]*)*\s*/;
const PIC=/\p{Extended_Pictographic}️?\s*/gu;
const watch=(el,fix)=>{if(!el||el.dataset.i2)return;el.dataset.i2=1;fix();new MutationObserver(fix).observe(el,{childList:true,characterData:true,subtree:true})};

// header: the date is the large title; the small line keeps just the time
function dateTitle(){const g=document.getElementById("greet");if(!g)return;const cur=g.textContent.trim();if(document.body.classList.contains("page-mode")&&cur&&!/^(good (morning|afternoon|evening|night)|hey|hi|hello|welcome)\b/i.test(cur)&&!/^\w+day, \w{3} \d/.test(cur))return; /* other pages keep their name */const t=new Date().toLocaleDateString(undefined,{weekday:"long",month:"short",day:"numeric"});if(g.textContent!==t)g.textContent=t}
function header(){const dt=document.getElementById("dt");if(dt){dt.style.removeProperty("display");[...dt.parentNode.childNodes].forEach(n=>{if(n.nodeType===3&&n.textContent.trim()==="·")n.textContent=""})}
 dateTitle();watch(document.getElementById("greet"),dateTitle)}

// stats: icon, number, then what it counts ("1.5 / 4 L  water"), so no label sits over a big figure
function chips(){[["waterbtn","water","water"],["streakbtn","streak","streak"],["donebtn","done","done"]].forEach(([id,ic,lab])=>{const b=document.getElementById(id);if(!b||b.querySelector(".i2-ic"))return;
 [...b.childNodes].forEach(n=>{if(n.nodeType===3&&n.textContent.trim())n.remove()});
 const i=document.createElement("span");i.className="i2-ic";i.innerHTML=svg(ICON[ic]);b.prepend(i);
 const l=document.createElement("small");l.className="i2-l";l.textContent=lab;b.append(l)});
 const d=document.getElementById("donelbl");watch(d,()=>{const m=d.textContent.match(/^(\d+) of (\d+) done$/);if(m)d.textContent=m[1]+"/"+m[2]});
 const w=document.getElementById("waterlbl");watch(w,()=>{const m=w.textContent.match(/^([\d.]+) ?L \/ ([\d.]+) ?L$/);if(m)w.textContent=m[1]+"/"+m[2]+" L"});
 const s=document.getElementById("streaklbl");if(s)watch(s,()=>{const m=s.textContent.match(/^(\d+) days?$/);if(m)s.textContent=m[1]+"d"})}

function cards(){document.querySelectorAll(".card .meta span:first-child").forEach(s=>{if(s.textContent.trim().toLowerCase()==="op-lock in / feed")s.textContent=""})}
function tips(){document.querySelectorAll(".wnote b").forEach(b=>{const t=b.textContent,n=t.replace(EMO,"");if(n!==t)b.textContent=n})}
function today(){document.querySelectorAll("#p-today .hstrip .hv, #p-today .tdmeta, #p-today .hstrip .hsr small").forEach(el=>{const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){const t=n.textContent;let v=t.replace(PIC,"");if(v==="BODY")v="Body";if(v!==t)n.textContent=v}});
 document.querySelectorAll("#p-today .fbmono").forEach(el=>{const t=el.textContent,v=t.replace(/\s*Go eat!$/,"").replace(/!+/g,"");if(v!==t)el.textContent=v})}

// the day rail: copper from the top of the list down to the Now marker, lined up with the tick circles
function rail(){const tl=document.getElementById("tasks");if(!tl||!tl.offsetParent)return;
 const dot=tl.querySelector(".tlr .dot"),now=document.getElementById("nowslot");const box=tl.getBoundingClientRect();
 if(dot){const d=dot.getBoundingClientRect();const rx=Math.round(d.left+d.width/2-box.left-1)+"px";if(tl.style.getPropertyValue("--i2-rx")!==rx)tl.style.setProperty("--i2-rx",rx)}
 let fill=0;if(now){fill=Math.max(0,now.getBoundingClientRect().top-box.top+6)}else{const done=[...tl.querySelectorAll(".tlr")].filter(r=>!r.classList.contains("untimed"));const last=done[done.length-1];if(last&&tl.querySelectorAll(".tlr.miss,.tlr.done").length)fill=last.getBoundingClientRect().bottom-box.top-8}
 const f=Math.round(fill)+"px";if(tl.style.getPropertyValue("--i2-fill")!==f)tl.style.setProperty("--i2-fill",f);
 if(!tl.classList.contains("i2-in")&&fill>0)tl.classList.add("i2-in")}

// Every screen: an emoji at the start of a button or label becomes a line icon (or goes, if there's no fitting icon).
// Only interface text is touched: task names, journal writing and anything that is only an emoji (like the mood faces) stay as they are.
const P={
 water:'<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
 flame:'<path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 2.5-5 .3 2 1.5 3 2.5 3-.5-3 0-5 0-8z"/>',
 pill:'<rect x="3" y="9" width="18" height="6" rx="3"/><path d="M12 9v6"/>',
 coin:'<circle cx="12" cy="12" r="8"/><path d="M12 8v8M9.5 10.5c0-1 1-1.5 2.5-1.5s2.5.6 2.5 1.6c0 2.4-5 1.4-5 3.8 0 1 1 1.6 2.5 1.6s2.5-.5 2.5-1.5"/>',
 food:'<path d="M7 3v8a2 2 0 0 0 2 2v8M5 3v5a2 2 0 0 0 2 2M9 3v5a2 2 0 0 1-2 2M17 3c-2 2-2 6 0 8v10"/>',
 moon:'<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
 lift:'<path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12"/>',
 wind:'<path d="M3 9h11a3 3 0 1 0-3-3M3 15h15a3 3 0 1 1-3 3M3 12h7"/>',
 chat:'<path d="M4 5h16v11H9l-5 4z"/>',
 image:'<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 8"/>',
 folder:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
 bulb:'<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
 trend:'<path d="M4 17l5-5 4 4 7-8"/><path d="M15 8h5v5"/>',
 smoke:'<path d="M3 14h15v4H3zM21 14v4"/><path d="M18 10c0-2 2-2 2-4"/>',
 target:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".5"/>',
 pencil:'<path d="M4 20h4L19 9l-4-4L4 16z"/>',
 bell:'<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/>',
 alert:'<path d="M12 4l9 16H3zM12 10v4M12 17h.01"/>',
 trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
 gift:'<rect x="4" y="9" width="16" height="11" rx="1"/><path d="M3 9h18M12 9v11M12 9c-2-4-6-4-6-1.5S10 9 12 9c2 0 6-.5 6-1.5S14 5 12 9z"/>',
 trophy:'<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8"/>',
 compass:'<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
 bag:'<path d="M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2"/>',
 repeat:'<path d="M4 12a7 7 0 0 1 12-5l2 2M20 12a7 7 0 0 1-12 5l-2-2M18 5v4h-4M6 19v-4h4"/>',
 heart:'<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>',
 bolt:'<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>',
 flask:'<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3"/>',
 cup:'<path d="M4 8h13v6a5 5 0 0 1-10 0zM17 10h2a2 2 0 0 1 0 4h-2"/>',
 film:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 5v14M17 5v14M3 9h4M3 15h4M17 9h4M17 15h4"/>',
 palette:'<path d="M12 3a9 9 0 0 0 0 18c1.5 0 2-1 2-2s-1-1.5-1-2.5 1-1.5 2-1.5h2a4 4 0 0 0 4-4c0-4.5-4-8-9-8z"/><circle cx="7.5" cy="11" r=".8"/><circle cx="10" cy="7.5" r=".8"/><circle cx="14.5" cy="7.5" r=".8"/>',
 laptop:'<rect x="5" y="5" width="14" height="10" rx="1"/><path d="M3 19h18"/>',
 printer:'<path d="M7 9V4h10v5M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2M7 14h10v6H7z"/>',
 cube:'<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5"/>',
 smile:'<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4 4 0 0 0 7 0M9 9.5h.01M15 9.5h.01"/>',
 scale:'<path d="M12 4v16M6 20h12M5 8h14M7 8l-3 6a3 3 0 0 0 6 0zM17 8l-3 6a3 3 0 0 0 6 0z"/>',
 check:'<path d="M4 12l5 5L20 6"/>'};
const EMAP={"💧":"water","🔥":"flame","💊":"pill","🪙":"coin","💰":"coin","🍗":"food","🍽":"food","🍔":"food","🍙":"food","🍠":"food","🥣":"food","🐟":"food","🍊":"food","🌙":"moon","😴":"moon","💪":"lift","🏋":"lift","☀":"sun","🌅":"sun","🧘":"wind","🌬":"wind","💨":"wind","🫁":"wind","✨":"chat","💬":"chat","🖼":"image","📁":"folder","🗂":"folder","💡":"bulb","🧠":"bulb","📈":"trend","🚬":"smoke","⚔":"target","🎯":"target","📝":"pencil","🔔":"bell","🔕":"bell","⚠":"alert","🗑":"trash","🎁":"gift","🏆":"trophy","🧭":"compass","🛍":"bag","🔁":"repeat","❤":"heart","⚡":"bolt","🧪":"flask","☕":"cup","🎬":"film","🎨":"palette","💻":"laptop","🖨":"printer","🧊":"cube","🙂":"smile","⚖":"scale","✅":"check","🙏":"sun"};
const LEAD=/^\s*(\p{Extended_Pictographic})️?(?:‍\p{Extended_Pictographic}️?)*\s*/u;
const UI="button, .qlab, h2, h3, h4, .rh, .eyebrow, .lab, label, summary, .chip, .tab, .mctx b, .hv, .jlab, .txh4, small, .ptitle, .tile, .toast, .sheet b, .sheet p.sub, .opts button, option, .mcoins .c, .ic, .mcic, .jcard em, .jfl, .toast span, .toast b, .toast p, .toast div";
const SKIP=".tlr .t, .jwa, textarea, [contenteditable], .jent, .jwpage, .jw-paper, .jturn, .pjtitle, #i3-top, .mood, .moods";
function icons(root){(root||document).querySelectorAll(UI).forEach(el=>{if(el.closest(SKIP))return;
 const txt=el.textContent.trim();if(!txt)return;
 if(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+$/u.test(txt)){ // only an emoji: leave it, except in small icon boxes where a line icon fits
  if(el.matches(".ic, .mcic, .jcard em, .jfl")&&!el.children.length){const k=EMAP[txt.replace(/[\uFE0F\u200D\s]/g,"")];if(k)el.innerHTML=`<span class="i2e">${svg(P[k])}</span>`}return}
 for(const n of [...el.childNodes]){if(n.nodeType!==3)continue;const m=n.textContent.match(LEAD);if(!m){if(n.textContent.trim())break;continue}
  const key=EMAP[m[1]];n.textContent=n.textContent.slice(m[0].length);
  if(key&&!(el.firstElementChild&&el.firstElementChild.classList.contains("i2e"))){const s=document.createElement("span");s.className="i2e";s.innerHTML=svg(P[key]);n.before(s);if(n.textContent&&!n.textContent.startsWith(" "))n.textContent=" "+n.textContent}
  break}})}

// the + menu: the "$" and "✓" text marks become icons too
function qmarks(){document.querySelectorAll("#qlog .qlab").forEach(b=>{if(b.querySelector(".i2e"))return;const n=b.firstChild;if(!n||n.nodeType!==3)return;const m=n.textContent.match(/^\s*([$✓])\s*/);if(!m)return;n.textContent=" "+n.textContent.slice(m[0].length);const s=document.createElement("span");s.className="i2e";s.innerHTML=svg(P[m[1]==="$"?"coin":"check"]);b.prepend(s)})}
function all(){try{header();chips();cards();tips();today();rail();icons();qmarks()}catch(e){console.warn("concept2",e)}}
all();
new MutationObserver(()=>{clearTimeout(all.t);all.t=setTimeout(all,60)}).observe(document.body,{childList:true,subtree:true,characterData:true});
addEventListener("resize",()=>{clearTimeout(all.t);all.t=setTimeout(all,100)});
addEventListener("hashchange",()=>setTimeout(all,120));
})();
