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
function dateTitle(){const g=document.getElementById("greet");if(!g)return;const t=new Date().toLocaleDateString(undefined,{weekday:"long",month:"short",day:"numeric"});if(g.textContent!==t)g.textContent=t}
function header(){const dt=document.getElementById("dt");if(dt){dt.style.display="none";[...dt.parentNode.childNodes].forEach(n=>{if(n.nodeType===3&&n.textContent.trim()==="·")n.textContent=""})}
 watch(document.getElementById("greet"),dateTitle)}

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

// Concept 3: Now first. The do-next card moves to the top of Today (same element, so its buttons keep working);
// the timeline keeps a small Now marker with the task's name where the card used to sit.
function nowFirst(){const tl=document.getElementById("tasks"),dn=document.getElementById("donext");if(!tl||!dn)return;
 let top=document.getElementById("i3-top");
 if(!top){top=document.createElement("div");top.id="i3-top"}
 // place it right under the title and progress bar (above the tip note), falling back to just above the list
 const bar=document.querySelector("#p-today .tdbar");let at=null;
 if(bar){let a=bar;while(a.parentNode&&!a.parentNode.contains(tl))a=a.parentNode;if(a.parentNode&&a!==tl)at=a}
 if(at){if(at.nextSibling!==top)at.after(top)}else if(top.nextSibling!==tl)tl.parentNode.insertBefore(top,tl);
 if(dn.parentNode!==top)top.prepend(dn);
 const slot=document.getElementById("nowslot");const name=(document.getElementById("dnt")||{}).textContent||"";
 if(slot){let s=slot.querySelector(".i3-nowt");if(!s){s=document.createElement("span");s.className="i3-nowt";slot.appendChild(s)}if(s.textContent!==name)s.textContent=name}
 // one quiet summary of what was missed, instead of a tag on every row
 const n=tl.querySelectorAll(".tlr.miss").length;let m=document.getElementById("i3-miss");
 if(!m){m=document.createElement("p");m.id="i3-miss";top.appendChild(m)}
 const txt=n?`${n} missed earlier today · tap a ring to tick it off`:"";if(m.textContent!==txt)m.textContent=txt;m.hidden=!n}

// Home: the day as a line of dots under the stats (sage = done, amber = missed, copper = now, hollow = later)
function homeRail(){const hc=document.querySelector("header.hd .hchips"),tl=document.getElementById("tasks");if(!hc||!tl)return;
 let r=document.getElementById("i3-day");if(!r){r=document.createElement("div");r.id="i3-day";r.setAttribute("aria-hidden","true");hc.after(r)}
 const rows=[...tl.querySelectorAll(".tlr:not(.untimed), #nowslot")];
 const st=rows.map(e=>e.id==="nowslot"?"now":e.classList.contains("done")?"done":e.classList.contains("miss")?"miss":"later");
 const key=st.join(",");if(r.dataset.k===key)return;r.dataset.k=key;
 const ni=st.indexOf("now"),last=st.length-1,pct=last>0?Math.max(0,(ni<0?st.lastIndexOf("miss"):ni))/last*100:0;
 const first=(rows.find(e=>e.querySelector&&e.querySelector(".tm"))||{}).querySelector?.(".tm")?.textContent||"",end=[...rows].reverse().find(e=>e.querySelector&&e.querySelector(".tm"))?.querySelector(".tm")?.textContent||"";
 r.innerHTML=`<div class="i3-track"><span class="i3-fill" style="width:${pct.toFixed(1)}%"></span>${st.map((s,i)=>`<i class="${s}" style="left:${last?(i/last*100).toFixed(2):0}%"></i>`).join("")}</div><div class="i3-ends"><span>${esc3(first)}</span><span>${esc3(end)}</span></div>`}
const esc3=s=>s.replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));

function all(){try{header();chips();cards();tips();today();nowFirst();homeRail();rail()}catch(e){console.warn("concept3",e)}}
all();
new MutationObserver(()=>{clearTimeout(all.t);all.t=setTimeout(all,60)}).observe(document.body,{childList:true,subtree:true,characterData:true});
addEventListener("resize",()=>{clearTimeout(all.t);all.t=setTimeout(all,100)});
addEventListener("hashchange",()=>setTimeout(all,120));
})();
