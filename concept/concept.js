/* Op-Lock In Concept: wording and icon changes for the unslop pass (Home and Today). Loaded after app.js.
   The date replaces the greeting, the header chips get line icons and labels instead of emoji,
   and emoji at the start of tip titles are dropped. Design rules: unslop by @heydamir, CC BY 4.0. */
(function(){
const ICON={
 water:'<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
 streak:'<path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 2.5-5 .3 2 1.5 3 2.5 3-.5-3 0-5 0-8z"/>',
 done:'<path d="M4 12l5 5L20 6"/>'};
const svg=p=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const EMO=/^[\s☀-➿️‍]*(?:[\uD83C-\uD83E][\uDC00-\uDFFF][️‍]*)*\s*/;

// header: "Good evening, James" → "Sunday, Dec 6"; the small line keeps just the time
function dateTitle(){const g=document.getElementById("greet");if(!g)return;const t=new Date().toLocaleDateString(undefined,{weekday:"long",month:"short",day:"numeric"});if(g.textContent!==t)g.textContent=t}
function header(){dateTitle();const dt=document.getElementById("dt");if(dt){dt.style.display="none";const sm=dt.parentNode;[...sm.childNodes].forEach(n=>{if(n.nodeType===3&&n.textContent.trim()==="·")n.textContent=""})}
 const g=document.getElementById("greet");if(g&&!g.dataset.cx){g.dataset.cx=1;new MutationObserver(dateTitle).observe(g,{childList:true,characterData:true,subtree:true})}}

// header chips: emoji out, a small label with a line icon in
function chips(){[["waterbtn","water","Water"],["streakbtn","streak","Streak"],["donebtn","done","Done"]].forEach(([id,ic,lab])=>{const b=document.getElementById(id);if(!b||b.querySelector(".cx-l"))return;
 [...b.childNodes].forEach(n=>{if(n.nodeType===3&&n.textContent.trim())n.remove()});
 const l=document.createElement("small");l.className="cx-l";l.innerHTML=svg(ICON[ic])+lab;b.prepend(l)})
 const d=document.getElementById("donelbl");if(d&&!d.dataset.cx){d.dataset.cx=1;const fix=()=>{const m=d.textContent.match(/^(\d+) of (\d+) done$/);if(m)d.textContent=m[1]+" / "+m[2]};fix();new MutationObserver(fix).observe(d,{childList:true,characterData:true,subtree:true})}
 const w=document.getElementById("waterlbl");if(w&&!w.dataset.cx){w.dataset.cx=1;const fix=()=>{const m=w.textContent.match(/^([\d.]+) ?L \/ ([\d.]+) ?L$/);if(m)w.textContent=m[1]+" / "+m[2]+" L"};fix();new MutationObserver(fix).observe(w,{childList:true,characterData:true,subtree:true})}}

// feed cards: the "Op-Lock In / Feed" stamp goes; the card's own label already says what it is
function cards(){document.querySelectorAll(".card .meta span:first-child").forEach(s=>{if(s.textContent.trim().toLowerCase()==="op-lock in / feed")s.textContent=""})}

// tip notes: drop the emoji at the start of the title
function tips(){document.querySelectorAll(".wnote b").forEach(b=>{const t=b.textContent,n=t.replace(EMO,"");if(n!==t)b.textContent=n})}

// Today: emoji out of the health strip and the subtitle, sentence case, no exclamation
const PIC=/\p{Extended_Pictographic}\uFE0F?\s*/gu;
function today(){document.querySelectorAll("#p-today .hstrip .hv, #p-today .tdmeta, #p-today .hstrip .hsr small").forEach(el=>{const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){const t=n.textContent;let v=t.replace(PIC,"");if(v==="BODY")v="Body";if(v!==t)n.textContent=v}});
 document.querySelectorAll("#p-today .fbmono").forEach(el=>{const t=el.textContent,v=t.replace(/\s*Go eat!$/,"").replace(/!+/g,"");if(v!==t)el.textContent=v})}
function all(){try{header();chips();cards();tips();today()}catch(e){console.warn("concept",e)}}
all();
new MutationObserver(()=>{clearTimeout(all.t);all.t=setTimeout(all,60)}).observe(document.body,{childList:true,subtree:true,characterData:true});
})();
