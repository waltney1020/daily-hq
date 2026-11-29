"use strict";
/* ================= Baby (Richy's edition) =================
   Loaded before app.js; everything here is functions and constants that app.js calls once it has S.
   One log for feeds, diapers, sleep and notes; doctor visits with the usual checkup schedule; growth;
   vaccines checklist; a 7-day doctor report; a going-out packing list and outings.
   The app only keeps track. The "call the doctor" lines follow standard newborn advice; her doctor decides. */
const BB_CHECKUPS=[["Newborn visit (3–5 days)",4],["1-month checkup",30],["2-month checkup",61],["4-month checkup",122],["6-month checkup",183],["9-month checkup",274],["12-month checkup",365],["15-month checkup",456],["18-month checkup",548],["2-year checkup",730]];
const BB_VAX=[["Birth",["Hep B (1st)","RSV antibody (in RSV season)"]],["1–2 months",["Hep B (2nd)"]],["2 months",["DTaP","Hib","Polio (IPV)","Pneumococcal (PCV)","Rotavirus"]],["4 months",["DTaP","Hib","Polio (IPV)","Pneumococcal (PCV)","Rotavirus"]],["6 months",["DTaP","Pneumococcal (PCV)","Rotavirus (some brands)","Flu (every year from 6 months)"]],["6–18 months",["Hep B (3rd)","Polio (IPV)"]],["12–15 months",["MMR","Chickenpox","Hib","Pneumococcal (PCV)"]],["12–23 months",["Hep A (2 doses)"]],["15–18 months",["DTaP"]]];
const BB_PACK=["Diapers (3 or more)","Wipes","Bottle and formula for 2 feeds","Change of clothes","Burp cloth","Blanket","Pacifier","Diaper cream","Car seat clicked in"];
const BB_POOP=[["yellow","Yellow"],["green","Green"],["brown","Brown"],["black","Black"],["red","Red / bloody"],["white","White / chalky"]];
const BB_POOPWARN={red:"Blood in her stool: call her doctor.",white:"White or chalky stool: call her doctor today.",black:"Black, sticky stool is normal in the first few days. After that, call her doctor."};
const BB_NOTEK=[["sym","Symptom","🤒"],["temp","Temperature","🌡️"],["med","Medicine","💊"],["other","Other","📝"]];
const BB_COL={feed:"#86D6CC",wet:"#6CB8EE",dirty:"#E8955A",sleep:"#A497F0",note:"#F2A7C3"};
const bbO=x=>!!x&&typeof x==="object"&&!Array.isArray(x);
// Baby data repairs itself when read: wrong types go back to defaults, broken entries are dropped.
function BB(){if(!bbO(S.baby))S.baby={};const b=S.baby;
 const isD=x=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&isFinite(new Date(x+"T12:00:00"));
 if(typeof b.name!=="string")b.name="";if(!isD(b.birth))b.birth="";
 b.log=Array.isArray(b.log)?b.log.filter(e=>bbO(e)&&typeof e.k==="string"&&typeof e.ts==="number"&&isFinite(e.ts)):[];b.log.forEach(e=>{if(!e.id)e.id=uid()});
 b.visits=Array.isArray(b.visits)?b.visits.filter(v=>bbO(v)&&isD(v.date)):[];b.visits.forEach(v=>{if(typeof v.time!=="string"||tmin(v.time)>=1440)v.time="";if(typeof v.who!=="string")v.who="";if(typeof v.said!=="string")v.said=""});b.visits.forEach(v=>{if(!v.id)v.id=uid();if(typeof v.title!=="string"||!v.title.trim())v.title="Doctor visit"});
 b.growth=Array.isArray(b.growth)?b.growth.filter(g=>bbO(g)&&isD(g.d)):[];
 if(!bbO(b.vax))b.vax={};b.outings=Array.isArray(b.outings)?b.outings.filter(o=>bbO(o)&&typeof o.ts==="number"):[];
 if(!bbO(b.pack)||!Array.isArray(b.pack.items))b.pack={items:[...BB_PACK],done:{}};b.pack.items=b.pack.items.filter(x=>typeof x==="string"&&x.trim());if(!bbO(b.pack.done))b.pack.done={};
 if(typeof b.qs!=="string")b.qs="";if(!bbO(b.last))b.last={type:"bottle",oz:3,milk:"formula",side:"L"};
 if(!(typeof b.sleeping==="number"&&isFinite(b.sleeping)))b.sleeping=null;
 if(!(+b.birthLb>0))b.birthLb=null;return b}
const bbName=()=>BB().name.trim()||"Baby girl";
function bbAgeDays(){const b=BB().birth;return b?daysBetween(b,dkey()):null}
function bbAgeStr(){const d=bbAgeDays();if(d===null)return"Add her birthday";if(d<0)return"Due in "+(-d)+" day"+(d===-1?"":"s");if(d===0)return"Born today";
 if(d<14)return d+" day"+(d===1?"":"s")+" old";if(d<91){const w=Math.floor(d/7),r=d%7;return`${w} weeks${r?", "+r+" day"+(r===1?"":"s"):""} old`}
 if(d<730){const m=Math.floor(d/30.44);return m+" month"+(m===1?"":"s")+" old"}const y=Math.floor(d/365.25);return y+" years old"}
const bbLbStr=x=>{const t=Math.round(x*16),l=Math.floor(t/16),o=t%16;return`${l} lb${o?" "+o+" oz":""}`};
const bbDur=ms=>{const m=Math.max(0,Math.round(ms/60000));if(m<60)return m+"m";const h=Math.floor(m/60);if(h<48)return h+"h "+(m%60)+"m";return Math.floor(h/24)+" days"};
const bbSorted=()=>[...BB().log].sort((a,b)=>b.ts-a.ts);
const bbLast=k=>bbSorted().find(e=>e.k===k);
function bbWeight(){const g=[...BB().growth].filter(x=>+x.lb>0).sort((a,b)=>a.d<b.d?-1:1);return g.length?+g[g.length-1].lb:(BB().birthLb||null)}
// The day's numbers. Sleep counts the part of each nap that falls inside the day (and a nap still going).
function bbDay(k=dkey()){const L=BB().log.filter(e=>e.k!=="sleep"&&dkey(new Date(e.ts))===k),s0=new Date(k+"T00:00:00").getTime(),s1=s0+864e5,now=Date.now();
 const feeds=L.filter(e=>e.k==="feed"),oz=feeds.reduce((a,e)=>a+(+e.oz||0),0),wet=L.filter(e=>e.k==="diaper"&&e.wet).length,dirty=L.filter(e=>e.k==="diaper"&&e.dirty).length;
 const naps=BB().log.filter(e=>e.k==="sleep").map(e=>[e.ts,e.end||e.ts]);if(BB().sleeping)naps.push([BB().sleeping,now]);
 const sl=naps.reduce((a,[x,y])=>a+Math.max(0,Math.min(y,s1)-Math.max(x,s0)),0);
 return{feeds:feeds.length,oz,wet,dirty,sleepMin:Math.round(sl/60000),notes:L.filter(e=>e.k==="note")}}
const bbSleepStr=m=>m>=60?Math.floor(m/60)+(m%60>=30?"½":"")+"h":m?m+"m":"0";
const bbVisitKey=v=>v.date+String(Math.min(9999,tmin(v.time||""))).padStart(4,"0");
function bbNextVisit(){const t=dkey();return BB().visits.filter(v=>!v.done&&v.date>=t).sort((a,b)=>bbVisitKey(a)<bbVisitKey(b)?-1:1)[0]||null}
function bbVisitWhen(v){const d=daysBetween(dkey(),v.date),day=d===0?"Today":d===1?"Tomorrow":new Date(v.date+"T12:00:00").toLocaleDateString([], {weekday:"short",month:"short",day:"numeric"});return day+(v.time?" · "+v.time:"")}
function bbFeedGap(){const f=bbSorted().filter(e=>e.k==="feed").slice(0,9);if(f.length<3)return null;let s=0;for(let i=0;i<f.length-1;i++)s+=f[i].ts-f[i+1].ts;return s/(f.length-1)}
function bbFeedDesc(e){return e.type==="breast"?`Breast · ${{L:"left",R:"right",B:"both sides"}[e.side]||"breast"}${+e.min?" · "+e.min+" min":""}`:`Bottle · ${+e.oz||0} oz${e.milk==="breast"?" breast milk":""}`}
// Warnings shown on her page and on Today. Gentle wording; only from what was logged.
function bbFlags(){const out=[],d=bbAgeDays(),now=Date.now(),L=BB().log;
 const hot=L.filter(e=>e.k==="note"&&+e.temp>0&&now-e.ts<24*36e5).sort((a,b)=>b.temp-a.temp)[0];
 if(hot&&+hot.temp>=100.4&&(d===null||d<90))out.push(`🌡️ ${hot.temp}°F logged. Under 3 months, 100.4°F or higher means call her doctor now, any time of day.`);
 else if(hot&&+hot.temp>=104)out.push(`🌡️ ${hot.temp}°F logged. Call her doctor now.`);
 const poop=L.find(e=>e.k==="diaper"&&now-e.ts<24*36e5&&BB_POOPWARN[e.color]&&!(e.color==="black"&&d!==null&&d<5));if(poop)out.push("💩 "+BB_POOPWARN[poop.color]);
 if(d!==null&&d>=5&&d<180){const day=L.filter(e=>e.k==="diaper"&&now-e.ts<24*36e5),wet=day.filter(e=>e.wet).length,first=L.filter(e=>e.k==="diaper").reduce((a,e)=>Math.min(a,e.ts),now);
  if(now-first>24*36e5&&day.length&&wet<4)out.push(`💧 Only ${wet} wet diaper${wet===1?"":"s"} logged in the last 24 hours. Babies her age usually have 6 or more. If that's right, call her doctor.`)}
 return out}
/* ---- sticky-note tips on her page (same note as Today's): what needs doing first, then general newborn tips ---- */
const BB_TIPS=[["😴 Safe sleep","Always on her back, in her own crib or bassinet, with nothing else in it: no pillows, bumpers or loose blankets."],
 ["🍼 Feeding","Newborns usually eat every 2–3 hours, 8–12 times a day. Early hunger signs: rooting, sucking on her hands, lip smacking."],
 ["💧 Diapers","After the first week, 6 or more wet diapers a day is a good sign she's getting enough to drink."],
 ["🌡️ Fever","Under 3 months, 100.4°F or higher is a call to her doctor right away. A rectal reading is the most accurate."],
 ["🤲 Tummy time","A few minutes on her tummy while she's awake and watched, a few times a day, builds her neck and shoulders."],
 ["🫧 Burping","Burp her halfway through and after each bottle. A little spit-up is common."],
 ["🚗 Car seat","Rear-facing in the back seat, every trip. The harness is snug when you can't pinch any slack at her shoulder."],
 ["🤍 Crying","Never shake a baby. If the crying gets to be too much, lay her down safely on her back and step away for a few minutes."],
 ["🧼 Hands","Wash hands before feeds and after diapers, and ask visitors to do the same."],
 ["💤 You too","Sleep when she sleeps when you can. A rested parent is a safer parent."],
 ["🩺 Checkups","Write questions down as they come up, then bring the doctor report to every visit."],
 ["☀️ Sun","Keep babies under 6 months out of direct sun. Shade and light clothes instead of sunscreen."],
 ["🧴 Cord","Keep the cord stump clean and dry. It usually falls off in 1–3 weeks. Sponge baths until it does.",0,30],
 ["😊 Smiles","Real social smiles usually show up around 6–8 weeks. Talk and smile at her a lot.",21,100]];
const BBT={pool:[],i:0,t:0,hold:false};
function bbTipPool(){const b=BB(),d=bbAgeDays(),lf=bbLast("feed"),out=[];
 if(!b.birth)out.push(["👶 Her details","Add her birthday so the app can show her age, checkup dates and the right warnings.","set","Add it"]);
 if(lf&&Date.now()-lf.ts>3*36e5&&!b.sleeping)out.push(["🍼 Feeding",`It's been ${bbDur(Date.now()-lf.ts)} since her last feed.`,"feed","Log a feed"]);
 if(!bbNextVisit())out.push(["🩺 Checkups","No doctor visit planned yet. The usual checkup schedule is filled in for you.","visit","Plan one"]);
 const fit=BB_TIPS.filter(t=>t[3]===undefined||(d!==null&&d>=t[2]&&d<=t[3])||(d===null&&t[2]===0));
 pick(fit,6).forEach(([h,t])=>out.push([h,t,"",""]));return out.slice(0,8)}
function bbTipShow(){const n=$("bbtip");if(!n)return;if(!BBT.pool.length)BBT.pool=bbTipPool();const P=BBT.pool;if(!P.length){n.hidden=true;return}const t=P[BBT.i%P.length];
 n.innerHTML=`<b>${t[0]}</b><p>${esc(t[1])}</p>${t[2]?`<button class="tipact" data-bbt="${t[2]}">${esc(t[3])} →</button>`:""}<div class="tipnav"><button class="tipar" data-bdir="-1" aria-label="Previous tip">‹</button><div class="tipdots">${P.map((_,i)=>`<i class="${i===BBT.i%P.length?"on":""}"></i>`).join("")}</div><button class="tipar" data-bdir="1" aria-label="Next tip">›</button></div><button class="wnx" aria-label="Next tip">×</button>`;
 n.hidden=false;if(!n.style.getPropertyValue("--r"))n.style.setProperty("--r",(Math.random()*3-1.8).toFixed(1)+"deg");
 n.querySelectorAll("[data-bbt]").forEach(x=>x.onclick=e=>{e.stopPropagation();const a=x.dataset.bbt;BBT.pool=[];BBT.i=0;if(a==="feed")bbFeed();if(a==="visit")bbDoctor("visits");if(a==="set")bbSettings()});
 n.querySelector(".wnx").onclick=e=>{e.stopPropagation();bbTipNext(1)};n.querySelectorAll("[data-bdir]").forEach(x=>x.onclick=e=>{e.stopPropagation();bbTipNext(+x.dataset.bdir)});
 n.onpointerdown=()=>BBT.hold=true;n.onpointerup=n.onpointerleave=n.onpointercancel=()=>BBT.hold=false;
 clearInterval(BBT.t);BBT.t=setInterval(()=>{const p=$("p-baby");if(!p||!p.classList.contains("on")){clearInterval(BBT.t);return}if(!BBT.hold&&!document.hidden&&$("sheetwrap").hidden)bbTipNext(1)},8000)}
function bbTipNext(dir=1){const n=$("bbtip");if(!n)return;const step=()=>{BBT.i+=dir;if(BBT.i<0)BBT.i=Math.max(0,BBT.pool.length-1);else if(BBT.i>=BBT.pool.length){BBT.pool=bbTipPool();BBT.i=0}bbTipShow()};
 if(RM){step();return}n.classList.add("flip");setTimeout(()=>{const m=$("bbtip");if(!m)return;m.classList.remove("flip");step();m.classList.remove("pop");void m.offsetWidth;m.classList.add("pop")},240)}
/* ---- her page ---- */
function bbClock(){const R=80,cx=100,cy=100,now=Date.now(),from=now-864e5,hr=ts=>{const d=new Date(ts);return d.getHours()+d.getMinutes()/60},ang=h=>h/24*2*Math.PI-Math.PI/2,pt=(h,r)=>[(cx+r*Math.cos(ang(h))).toFixed(1),(cy+r*Math.sin(ang(h))).toFixed(1)];
 let s=`<circle cx="100" cy="100" r="${R}" fill="none" stroke="rgba(255,255,255,.07)" stroke-width="12"/>`;
 const naps=BB().log.filter(e=>e.k==="sleep"&&(e.end||e.ts)>from).map(e=>[Math.max(e.ts,from),e.end||e.ts]);if(BB().sleeping)naps.push([Math.max(BB().sleeping,from),now]);
 for(const[a,b]of naps){let h1=hr(a),span=Math.min(23.9,(b-a)/36e5);if(span<0.05)continue;const h2=h1+span,[x1,y1]=pt(h1,R),[x2,y2]=pt(h2,R);s+=`<path d="M${x1} ${y1} A${R} ${R} 0 ${span>12?1:0} 1 ${x2} ${y2}" fill="none" stroke="${BB_COL.sleep}" stroke-width="12" stroke-linecap="round"/>`}
 for(const e of BB().log){if(e.ts<from)continue;const h=hr(e.ts);if(e.k==="feed"){const[a,b]=pt(h,R+11),[c,d]=pt(h,R-11);s+=`<line x1="${a}" y1="${b}" x2="${c}" y2="${d}" stroke="#F2A7C3" stroke-width="3" stroke-linecap="round"/>`}
  else if(e.k==="diaper"){const[a,b]=pt(h,R-21);s+=`<circle cx="${a}" cy="${b}" r="2.6" fill="${e.dirty?BB_COL.dirty:BB_COL.wet}"/>`}}
 const[nx,ny]=pt(hr(now),R);s+=`<circle cx="${nx}" cy="${ny}" r="5.5" fill="#0A100F" stroke="#E8F0EE" stroke-width="2"/>`;
 for(const[t,h]of[["12a",0],["6a",6],["12p",12],["6p",18]]){const[a,b]=pt(h,R+24);s+=`<text x="${a}" y="${(+b+3).toFixed(1)}" text-anchor="middle" font-size="8" fill="#5E6E6A">${t}</text>`}
 return s}
function bbEvRow(e){const t=timeStr(e.ts);let ic,title,sub="",c;
 if(e.k==="feed"){ic=e.type==="breast"?"🤱":"🍼";title=bbFeedDesc(e);c=BB_COL.feed}
 else if(e.k==="diaper"){ic=e.dirty?"💩":"💧";title=e.wet&&e.dirty?"Wet and dirty":e.dirty?"Dirty":"Wet";sub=e.color?(BB_POOP.find(x=>x[0]===e.color)||[0,""])[1]:"";c=e.dirty?BB_COL.dirty:BB_COL.wet}
 else if(e.k==="sleep"){ic="😴";title="Sleep · "+bbDur((e.end||e.ts)-e.ts);sub=e.end?"until "+timeStr(e.end):"";c=BB_COL.sleep}
 else{const K=BB_NOTEK.find(x=>x[0]===e.kind)||BB_NOTEK[3];ic=K[2];title=e.kind==="temp"&&+e.temp?`Temperature ${e.temp}°F`:(e.t||K[1]);sub=[e.kind==="temp"?e.t:"",e.doc?"Saved for the doctor":""].filter(Boolean).join(" · ");c=BB_COL.note}
 return`<button class="bbev" data-ev="${e.id}" style="--c:${c}"><b>${ic} ${esc(title)}</b>${sub?`<small>${esc(sub)}</small>`:""}<span class="t">${t}</span></button>`}
function renderBaby(){const el=$("p-baby");if(!el)return;const b=BB(),lf=bbLast("feed"),day=bbDay(),nv=bbNextVisit(),gap=bbFeedGap(),w=bbWeight(),flags=bbFlags(),k=dkey();
 const today=bbSorted().filter(e=>dkey(new Date(e.ts))===k||(e.k==="sleep"&&dkey(new Date(e.end||e.ts))===k)),packed=b.pack.items.filter((x,i)=>b.pack.done[i]).length;
 el.innerHTML=`<div class="bbtop"><div><h1 class="bbname">${esc(bbName())}</h1><span class="bbage">${esc(bbAgeStr())}${w?" · "+bbLbStr(w):""}</span></div><button class="ic" id="bb-set" aria-label="Her details"><svg viewBox="0 0 24 24"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg></button></div>
 <div class="bbclock"><svg viewBox="-12 -12 224 224" role="img" aria-label="Her last 24 hours: feeds, sleep and diapers around the clock">${bbClock()}</svg>
  <div class="bbctr">${lf?`<b>${bbDur(Date.now()-lf.ts)}</b><small>since her last feed</small><span>${esc(bbFeedDesc(lf))}</span>`:`<b class="sm">No feeds yet</b><small>Tap Feed below to log one</small>`}</div></div>
 <div class="bbleg"><span><i style="background:#F2A7C3"></i>Feeds</span><span><i style="background:${BB_COL.sleep}"></i>Sleep</span><span><i style="background:${BB_COL.wet}"></i>Diapers</span></div>
 ${b.sleeping?`<button class="bbnow" id="bb-wake">😴 Asleep for ${bbDur(Date.now()-b.sleeping)} · tap when she wakes</button>`:gap&&lf?`<p class="bbhint">She's been feeding about every ${bbDur(gap)}.</p>`:""}
 ${flags.map(f=>`<div class="bbflag">${esc(f)}</div>`).join("")}
 <div class="wnote tipnote bbtipn" id="bbtip" role="note" aria-live="polite" hidden></div>
 <div class="bbnums"><div><b>${day.feeds}</b><small>feeds${day.oz?" · "+day.oz+" oz":""}</small></div><div><b>${day.wet}</b><small>wet</small></div><div><b>${day.dirty}</b><small>dirty</small></div><div><b>${bbSleepStr(day.sleepMin)}</b><small>sleep</small></div></div>
 <button class="bbline" id="bb-visit">${nv?`<span class="bbeye">Next doctor visit</span><b>${esc(nv.title)}</b><span class="pk">${esc(bbVisitWhen(nv))}</span>${nv.who?`<span> · ${esc(nv.who)}</span>`:""}${b.qs.trim()?"<span> · questions saved</span>":""}`:`<span class="bbeye">Doctor visits</span><b>Plan her next checkup</b><span>The usual schedule is filled in for you</span>`}</button>
 <div class="bbtlh"><span class="bbeye">Today</span><button class="link" id="bb-all">See all days</button></div>
 <div class="bbtl">${today.map(bbEvRow).join("")||`<p class="bbempty">Nothing logged yet today. Use the buttons below.</p>`}</div>
 <div class="bblinks"><button id="bb-rep">Doctor report</button><button id="bb-grow">Growth &amp; vaccines</button><button id="bb-out">Going out · ${packed} of ${b.pack.items.length} packed</button></div>
 <div class="bbdock">${[["feed","🍼","Feed"],["diaper","💧","Diaper"],["sleep","😴",b.sleeping?"Woke up":"Sleep"],["note","📝","Note"],["doctor","🩺","Doctor"]].map(([k,i,n],x)=>`<button data-bb="${k}" class="${x===0?"p":""}${k==="sleep"&&b.sleeping?" on":""}"><i>${i}</i>${n}</button>`).join("")}</div>`;
 const q=s=>el.querySelector(s);
 q("#bb-set").onclick=bbSettings;q("#bb-visit").onclick=()=>bbDoctor("visits");q("#bb-all").onclick=bbHistory;q("#bb-rep").onclick=bbReport;q("#bb-grow").onclick=()=>bbDoctor("growth");q("#bb-out").onclick=bbOut;
 const wk=q("#bb-wake");if(wk)wk.onclick=bbSleep;
 el.querySelectorAll("[data-ev]").forEach(x=>x.onclick=()=>bbEntry(x.dataset.ev));
 el.querySelectorAll("[data-bb]").forEach(x=>x.onclick=()=>({feed:bbFeed,diaper:bbDiaper,sleep:bbSleep,note:()=>bbNote(),doctor:()=>bbDoctor("visits")})[x.dataset.bb]());
 if(el.classList.contains("on"))bbTipShow()}
function bbRefresh(){if($("p-baby")&&$("p-baby").classList.contains("on"))renderBaby();if(typeof renderBabyToday==="function")renderBabyToday();if(typeof renderCards==="function")renderCards()}
setInterval(()=>{if(document.hidden||typeof S==="undefined")return;const p=$("p-baby");if(p&&p.classList.contains("on")&&$("sheetwrap").hidden)renderBaby();if(document.body.classList.contains("v-today"))renderBabyToday()},60000);
/* ---- logging sheets ---- */
const bbLocal=ts=>{const d=new Date(ts-new Date(ts).getTimezoneOffset()*60000);return d.toISOString().slice(0,16)};
function bbReadTime(root,sel){const v=root.querySelector(sel).value,t=v?new Date(v).getTime():Date.now();if(!isFinite(t))return Date.now();return Math.min(t,Date.now()+60000)}
const bbTimeField=(id,ts=Date.now(),label="Time")=>`<div class="field"><label for="${id}">${label}</label><input id="${id}" type="datetime-local" value="${bbLocal(ts)}"></div>`;
function bbAdd(e){BB().log.push({id:uid(),...e});save();closeSheet();bbRefresh()}
function bbFeed(){const b=BB(),L=b.last,lb=bbSorted().find(e=>e.k==="feed"&&e.type==="breast");let oz=+L.oz>0?+L.oz:3;
 openSheet(`<h2>Log a feed</h2>${opts("bftype",[["bottle","Bottle","🍼"],["breast","Breast","🤱"]],L.type==="breast"?"breast":"bottle")}
 <div id="bf-bottle" ${L.type==="breast"?"hidden":""}><div class="bbstep"><button type="button" data-d="-0.5" aria-label="Less">−</button><b id="bf-oz">${oz} oz</b><button type="button" data-d="0.5" aria-label="More">+</button></div>${opts("bfmilk",[["formula","Formula"],["breast","Breast milk"]],L.milk==="breast"?"breast":"formula")}</div>
 <div id="bf-breast" ${L.type==="breast"?"":"hidden"}>${opts("bfside",[["L","Left"],["R","Right"],["B","Both"]],L.side||"L")}${lb?`<p class="hint">Last time: ${{L:"left",R:"right",B:"both sides"}[lb.side]||"—"}</p>`:""}<div class="field"><label for="bf-min">Minutes (optional)</label><input id="bf-min" type="number" inputmode="numeric" min="0" max="120" placeholder="15"></div></div>
 ${bbTimeField("bf-t")}<div class="btns"><button class="action p" id="bf-s">Save feed</button></div>`,root=>{
  bindOpts(root,(n,v)=>{if(n==="bftype"){root.querySelector("#bf-bottle").hidden=v!=="bottle";root.querySelector("#bf-breast").hidden=v!=="breast"}});
  root.querySelectorAll("[data-d]").forEach(x=>x.onclick=()=>{oz=Math.max(0.5,Math.min(12,oz+ +x.dataset.d));root.querySelector("#bf-oz").textContent=oz+" oz"});
  root.querySelector("#bf-s").onclick=()=>{const type=optVal(root,"bftype")||"bottle",ts=bbReadTime(root,"#bf-t");
   const e=type==="bottle"?{k:"feed",ts,type,oz,milk:optVal(root,"bfmilk")||"formula"}:{k:"feed",ts,type,side:optVal(root,"bfside")||"L",min:Math.max(0,Math.min(180,Math.round(+root.querySelector("#bf-min").value||0)))};
   Object.assign(b.last,{type,oz,milk:e.milk||b.last.milk,side:e.side||b.last.side});bbAdd(e);toast("Feed logged")}})}
function bbDiaper(){openSheet(`<h2>Log a diaper</h2>${opts("bdk",[["wet","Wet","💧"],["dirty","Dirty","💩"],["both","Both"]],"wet")}
 <div id="bd-col" hidden><p class="hint">Colour (optional)</p>${opts("bdc",BB_POOP,"")}<div class="bbflag" id="bd-w" hidden></div></div>
 ${bbTimeField("bd-t")}<div class="btns"><button class="action p" id="bd-s">Save</button></div>`,root=>{
  bindOpts(root,(n,v)=>{if(n==="bdk")root.querySelector("#bd-col").hidden=v==="wet";if(n==="bdc"){const w=root.querySelector("#bd-w"),m=BB_POOPWARN[v];w.hidden=!m;w.textContent=m||""}});
  root.querySelector("#bd-s").onclick=()=>{const k=optVal(root,"bdk")||"wet",e={k:"diaper",ts:bbReadTime(root,"#bd-t"),wet:k!=="dirty",dirty:k!=="wet"};const c=optVal(root,"bdc");if(e.dirty&&c)e.color=c;bbAdd(e);toast("Diaper logged")}})}
function bbSleep(){const b=BB();if(b.sleeping){const st=b.sleeping;b.sleeping=null;b.log.push({id:uid(),k:"sleep",ts:st,end:Date.now()});save();closeSheet();bbRefresh();toast("Slept "+bbDur(Date.now()-st));return}
 const n=Date.now();openSheet(`<h2>Sleep</h2><div class="btns"><button class="action p" id="bs-now">She's asleep now</button></div><p class="hint">Starts a timer. Tap Woke up when she wakes.</p>
 <h3 class="rh">Or log a past nap</h3>${bbTimeField("bs-a",n-36e5,"Fell asleep")}${bbTimeField("bs-b",n,"Woke up")}<div class="btns"><button class="action" id="bs-s">Save nap</button></div>`,root=>{
  root.querySelector("#bs-now").onclick=()=>{b.sleeping=Date.now();save();closeSheet();bbRefresh();toast("Sleep timer started")};
  root.querySelector("#bs-s").onclick=()=>{const a=bbReadTime(root,"#bs-a"),z=bbReadTime(root,"#bs-b");if(!(z>a)){toast("Wake-up time has to be after she fell asleep");return}if(z-a>16*36e5){toast("That's over 16 hours. Check the times");return}bbAdd({k:"sleep",ts:a,end:z});toast("Nap logged")}})}
function bbNote(kind="sym"){openSheet(`<h2>Add a note</h2>${opts("bnk",BB_NOTEK,kind)}
 <div class="field" id="bn-tf" ${kind==="temp"?"":"hidden"}><label for="bn-temp">Temperature (°F)</label><input id="bn-temp" type="number" inputmode="decimal" step="0.1" min="90" max="110" placeholder="98.6"></div>
 <div class="field"><label for="bn-t">What's going on</label><textarea id="bn-t" rows="3" placeholder="Spits up after most bottles"></textarea></div>
 <label class="bbchk"><input type="checkbox" id="bn-doc" checked> Show this to the doctor</label>
 ${bbTimeField("bn-w")}<div class="btns"><button class="action p" id="bn-s">Save note</button></div>`,root=>{
  bindOpts(root,(n,v)=>{if(n==="bnk")root.querySelector("#bn-tf").hidden=v!=="temp"});
  root.querySelector("#bn-s").onclick=()=>{const k=optVal(root,"bnk")||"sym",t=root.querySelector("#bn-t").value.trim(),temp=Math.round(+root.querySelector("#bn-temp").value*10)/10;
   if(k==="temp"&&!(temp>=90&&temp<=110)){toast("Enter her temperature in °F");return}if(k!=="temp"&&!t){toast("Write what's going on");return}
   const e={k:"note",kind:k,ts:bbReadTime(root,"#bn-w"),t,doc:root.querySelector("#bn-doc").checked};if(k==="temp")e.temp=temp;bbAdd(e);
   const d=bbAgeDays();if(k==="temp"&&temp>=100.4&&(d===null||d<90))setTimeout(()=>openSheet(`<h2>Call her doctor now</h2><p class="desc">Under 3 months old, a temperature of 100.4°F (38°C) or higher is a call to her doctor right away, day or night.</p><p class="desc">If she's hard to wake, struggling to breathe, turning blue or won't feed, call 911.</p><div class="btns"><button class="action p" id="bn-ok">OK</button></div>`,r=>{r.querySelector("#bn-ok").onclick=closeSheet}),450);
   else toast("Note saved")}})}
function bbEntry(id){const b=BB(),e=b.log.find(x=>x.id===id);if(!e)return;const row=bbEvRow(e).replace(/^<button/,"<div").replace(/<\/button>$/,"</div>");
 openSheet(`<h2>${whenStr(e.ts)}</h2><div class="bbtl bbone">${row}</div>${e.k==="note"&&e.kind!=="temp"&&e.t?`<p class="desc">${esc(e.t)}</p>`:""}
 ${e.k==="note"?`<label class="bbchk"><input type="checkbox" id="be-doc" ${e.doc?"checked":""}> Show this to the doctor</label>`:""}
 <div class="btns"><button class="action" id="be-x">Delete</button><button class="action p" id="be-ok">Done</button></div>`,root=>{
  const dc=root.querySelector("#be-doc");if(dc)dc.onchange=()=>{e.doc=dc.checked;save();bbRefresh()};root.querySelector("#be-ok").onclick=closeSheet;
  const x=root.querySelector("#be-x");x.onclick=()=>{if(!x.dataset.sure){x.dataset.sure=1;x.textContent="Tap again to delete";return}b.log=b.log.filter(y=>y.id!==id);save();closeSheet();bbRefresh();toast("Deleted")}})}
function bbSettings(){const b=BB();openSheet(`<h2>Her details</h2><div class="field"><label for="bs-n">Her name</label><input id="bs-n" value="${esc(b.name)}" placeholder="Baby girl" autocomplete="off"></div>
 <div class="pair"><div class="field"><label for="bs-d">Birthday</label><input id="bs-d" type="date" value="${esc(b.birth)}"></div><div class="field"><label for="bs-w">Birth weight (lb)</label><input id="bs-w" type="number" inputmode="decimal" step="0.01" value="${b.birthLb||""}" placeholder="7.75"></div></div>
 <p class="hint">Her birthday sets her age, the checkup dates and the right warnings for her age. 7 lb 12 oz is 7.75 lb.</p><div class="btns"><button class="action p" id="bs-s">Save</button></div>`,root=>{
  root.querySelector("#bs-s").onclick=()=>{b.name=root.querySelector("#bs-n").value.trim();b.birth=root.querySelector("#bs-d").value;const w=+root.querySelector("#bs-w").value;b.birthLb=w>0&&w<20?w:null;save();closeSheet();bbRefresh();toast("Saved")}})}
/* ---- history ---- */
function bbHistory(){const days=[...Array(14)].map((_,i)=>{const d=new Date();d.setDate(d.getDate()-i);return dkey(d)});
 openSheet(`<h2>All days</h2><div class="bbdays">${days.map((k,i)=>{const s=bbDay(k),ev=bbSorted().filter(e=>dkey(new Date(e.ts))===k);return`<details ${i===0?"open":""}><summary><b>${i===0?"Today":i===1?"Yesterday":new Date(k+"T12:00:00").toLocaleDateString([], {weekday:"short",month:"short",day:"numeric"})}</b><span>${s.feeds} feeds${s.oz?" · "+s.oz+" oz":""} · ${s.wet} wet · ${s.dirty} dirty · ${bbSleepStr(s.sleepMin)} sleep</span></summary><div class="bbtl">${ev.map(bbEvRow).join("")||`<p class="bbempty">Nothing logged.</p>`}</div></details>`}).join("")}</div>`,root=>{
  root.querySelectorAll("[data-ev]").forEach(x=>x.onclick=()=>bbEntry(x.dataset.ev))})}
/* ---- doctor: visits, vaccines, growth ---- */
function bbDoctor(tab="visits"){const b=BB(),t=dkey(),d0=b.birth;let body="";
 if(tab==="visits"){const up=b.visits.filter(v=>!v.done&&v.date>=t).sort((a,c)=>a.date<c.date?-1:1),past=b.visits.filter(v=>v.done||v.date<t).sort((a,c)=>a.date<c.date?1:-1);
  body=`<div class="bbsec">${up.map(v=>`<button class="bbrow" data-vis="${v.id}"><span><b>${esc(v.title)}</b><small>${esc(bbVisitWhen(v))}${v.who?" · "+esc(v.who):""}</small></span><em class="pk">Edit</em></button>`).join("")||`<p class="bbempty">No visits coming up.</p>`}
   <button class="action p" id="bv-add">+ Add a visit</button></div>
   <h3 class="rh">Checkup schedule</h3>${d0?"":`<p class="hint">Add her birthday (on her page, top right) to see the suggested dates.</p>`}<div class="bbsec">${BB_CHECKUPS.map(([n,days])=>{const v=b.visits.find(x=>x.title===n),sug=d0?(()=>{const d=new Date(d0+"T12:00:00");d.setDate(d.getDate()+days);return dkey(d)})():"";
    return`<button class="bbrow" ${v?`data-vis="${v.id}"`:`data-plan="${esc(n)}" data-sug="${sug}"`}><span><b>${esc(n)}</b><small>${v?(v.done?"Done · ":"")+new Date(v.date+"T12:00:00").toLocaleDateString([], {month:"short",day:"numeric",year:"numeric"}):sug?"Around "+new Date(sug+"T12:00:00").toLocaleDateString([], {month:"short",day:"numeric"}):""}</small></span><em class="${v&&!v.done?"pk":""}">${v?(v.done?"✓":"Booked"):"Plan it"}</em></button>`}).join("")}</div>
   ${past.length?`<h3 class="rh">Past visits</h3><div class="bbsec">${past.map(v=>`<button class="bbrow" data-vis="${v.id}"><span><b>${esc(v.title)}</b><small>${new Date(v.date+"T12:00:00").toLocaleDateString([], {month:"short",day:"numeric"})}${v.said?" · "+esc(v.said.slice(0,60)):""}</small></span><em>›</em></button>`).join("")}</div>`:""}`}
 if(tab==="vax"){body=`<p class="hint">The usual US schedule. Her doctor's plan is the one to follow. Tick each shot when she gets it.</p>${BB_VAX.map(([age,list],gi)=>`<h3 class="rh">${age}</h3><div class="bbsec">${list.map((n,i)=>{const id=gi+"|"+i,v=b.vax[id];return`<button class="bbrow bbvx ${v?"done":""}" data-vx="${id}"><span><b>${esc(n)}</b>${v?`<small>Given ${new Date(v+"T12:00:00").toLocaleDateString([], {month:"short",day:"numeric",year:"numeric"})}</small>`:""}</span><em>${v?"✓":""}</em></button>`}).join("")}</div>`).join("")}`}
 if(tab==="growth"){const g=[...b.growth].sort((a,c)=>a.d<c.d?1:-1),pts=[...g].reverse().filter(x=>+x.lb>0);if(b.birthLb&&b.birth)pts.unshift({d:b.birth,lb:b.birthLb});
  let spark="";if(pts.length>1){const lo=Math.min(...pts.map(p=>+p.lb)),hi=Math.max(...pts.map(p=>+p.lb)),t0=new Date(pts[0].d).getTime(),t1=new Date(pts[pts.length-1].d).getTime()||t0+1;spark=`<svg class="bbspark" viewBox="0 0 300 60" preserveAspectRatio="none"><polyline fill="none" stroke="#F2A7C3" stroke-width="2.5" stroke-linejoin="round" points="${pts.map(p=>`${(5+290*((new Date(p.d).getTime()-t0)/Math.max(1,t1-t0))).toFixed(1)},${(52-44*((+p.lb-lo)/Math.max(0.01,hi-lo))).toFixed(1)}`).join(" ")}"/></svg>`}
  body=`${spark}<div class="bbsec">${g.map(x=>`<div class="bbrow"><span><b>${+x.lb>0?bbLbStr(+x.lb):"—"}${+x.len>0?" · "+x.len+" in":""}${+x.head>0?" · head "+x.head+" in":""}</b><small>${new Date(x.d+"T12:00:00").toLocaleDateString([], {month:"short",day:"numeric",year:"numeric"})}</small></span><button class="link" data-gx="${esc(x.d)}" aria-label="Delete">×</button></div>`).join("")||`<p class="bbempty">No measurements yet. Add them after each checkup.</p>`}${b.birthLb?`<div class="bbrow"><span><b>${bbLbStr(b.birthLb)}</b><small>Birth weight</small></span></div>`:""}</div>
  <h3 class="rh">Add a measurement</h3><div class="field"><label for="bg-d">Date</label><input id="bg-d" type="date" value="${t}"></div>
  <div class="pair"><div class="field"><label for="bg-lb">Weight · lb</label><input id="bg-lb" type="number" inputmode="numeric" min="0" max="60" placeholder="8"></div><div class="field"><label for="bg-oz">oz</label><input id="bg-oz" type="number" inputmode="decimal" min="0" max="15.9" step="0.1" placeholder="4"></div></div>
  <div class="pair"><div class="field"><label for="bg-len">Length (in)</label><input id="bg-len" type="number" inputmode="decimal" step="0.1" placeholder="21"></div><div class="field"><label for="bg-h">Head (in)</label><input id="bg-h" type="number" inputmode="decimal" step="0.1" placeholder="14.5"></div></div>
  <div class="btns"><button class="action p" id="bg-s">Add</button></div>`}
 openSheet(`<h2>Doctor</h2>${opts("bdtab",[["visits","Visits"],["vax","Vaccines"],["growth","Growth"]],tab)}<div class="bbdoc">${body}</div>`,root=>{
  bindOpts(root,(n,v)=>{if(n==="bdtab")bbDoctor(v)});
  root.querySelectorAll("[data-vis]").forEach(x=>x.onclick=()=>bbVisit(x.dataset.vis));
  root.querySelectorAll("[data-plan]").forEach(x=>x.onclick=()=>bbVisit(null,{title:x.dataset.plan,date:x.dataset.sug||t}));
  const a=root.querySelector("#bv-add");if(a)a.onclick=()=>bbVisit(null,{title:"",date:t});
  root.querySelectorAll("[data-vx]").forEach(x=>x.onclick=()=>{const id=x.dataset.vx;if(b.vax[id])delete b.vax[id];else b.vax[id]=t;save();bbDoctor("vax")});
  root.querySelectorAll("[data-gx]").forEach(x=>x.onclick=()=>{b.growth=b.growth.filter(y=>y.d!==x.dataset.gx);save();bbRefresh();bbDoctor("growth")});
  const gs=root.querySelector("#bg-s");if(gs)gs.onclick=()=>{const d=root.querySelector("#bg-d").value||t,lb=(+root.querySelector("#bg-lb").value||0)+(+root.querySelector("#bg-oz").value||0)/16,len=+root.querySelector("#bg-len").value||0,hd=+root.querySelector("#bg-h").value||0;
   if(!(lb>0)&&!(len>0)&&!(hd>0)){toast("Enter at least one measurement");return}if(lb>60){toast("Check the weight");return}
   b.growth=b.growth.filter(y=>y.d!==d);b.growth.push({d,lb:lb>0?Math.round(lb*1000)/1000:null,len:len||null,head:hd||null});save();bbRefresh();toast("Measurement added");bbDoctor("growth")}})}
function bbVisit(id,preset){const b=BB(),isNew=!id,v=isNew?{id:uid(),title:"",date:dkey(),time:"",who:"",said:"",done:false,...preset}:b.visits.find(x=>x.id===id);if(!v)return;
 const hm=v.time&&tmin(v.time)<1440?String(Math.floor(tmin(v.time)/60)).padStart(2,"0")+":"+String(tmin(v.time)%60).padStart(2,"0"):"";
 openSheet(`<h2>${isNew?"Add a visit":"Doctor visit"}</h2><div class="field"><label for="bv-n">What it's for</label><input id="bv-n" value="${esc(v.title)}" placeholder="Checkup, cough, follow-up…" autocomplete="off"></div>
 <div class="pair"><div class="field"><label for="bv-d">Date</label><input id="bv-d" type="date" value="${esc(v.date)}"></div><div class="field"><label for="bv-t">Time</label><input id="bv-t" type="time" value="${hm}"></div></div>
 <div class="field"><label for="bv-w">Doctor or place</label><input id="bv-w" value="${esc(v.who||"")}" placeholder="Dr. Patel" autocomplete="off"></div>
 <div class="field"><label for="bv-q">Questions to ask (shared by every visit)</label><textarea id="bv-q" rows="3" placeholder="Is spitting up this much normal?">${esc(b.qs)}</textarea></div>
 ${isNew?"":`<div class="field"><label for="bv-s">What the doctor said</label><textarea id="bv-s" rows="3" placeholder="Weight, advice, next steps">${esc(v.said||"")}</textarea></div><label class="bbchk"><input type="checkbox" id="bv-done" ${v.done?"checked":""}> This visit is done</label>`}
 <p class="hint">It shows on Today that day, with a reminder the evening before.</p>
 <div class="btns"><button class="action p" id="bv-ok">${isNew?"Add visit":"Save"}</button>${isNew?"":`<button class="action" id="bv-rep">Doctor report</button><button class="action" id="bv-x">Delete</button>`}</div>`,root=>{
  root.querySelector("#bv-ok").onclick=()=>{const n=root.querySelector("#bv-n").value.trim(),d=root.querySelector("#bv-d").value,tm=root.querySelector("#bv-t").value;if(!n){toast("Say what the visit is for");return}if(!d){toast("Pick a date");return}
   v.title=n;v.date=d;v.time=tm?fmtMin(+tm.slice(0,2)*60+ +tm.slice(3,5)):"";v.who=root.querySelector("#bv-w").value.trim();b.qs=root.querySelector("#bv-q").value;
   if(!isNew){v.said=root.querySelector("#bv-s").value;v.done=root.querySelector("#bv-done").checked}if(isNew)b.visits.push(v);save();if(typeof scheduleSoon==="function")scheduleSoon();bbRefresh();toast(isNew?"Visit added":"Saved");bbDoctor("visits")};
  const r=root.querySelector("#bv-rep");if(r)r.onclick=bbReport;
  const x=root.querySelector("#bv-x");if(x)x.onclick=()=>{if(!x.dataset.sure){x.dataset.sure=1;x.textContent="Tap again to delete";return}b.visits=b.visits.filter(y=>y.id!==v.id);save();if(typeof scheduleSoon==="function")scheduleSoon();bbRefresh();toast("Visit deleted");bbDoctor("visits")}})}
/* ---- doctor report: last 7 days in one place, to show or share ---- */
function bbReportData(){const b=BB(),days=[...Array(7)].map((_,i)=>{const d=new Date();d.setDate(d.getDate()-i);return bbDay(dkey(d))}),full=days.slice(1),use=full.some(x=>x.feeds||x.wet||x.dirty)?full:days;
 const rng=f=>{const v=use.map(f);return[Math.min(...v),Math.max(...v)]},since=Date.now()-7*864e5,L=b.log.filter(e=>e.ts>=since);
 const fd=L.filter(e=>e.k==="feed"),bot=fd.filter(e=>e.type!=="breast"&&+e.oz>0),avgOz=bot.length?Math.round(bot.reduce((a,e)=>a+ +e.oz,0)/bot.length*10)/10:0;
 const temps=L.filter(e=>e.k==="note"&&+e.temp>0).sort((a,c)=>c.temp-a.temp),naps=L.filter(e=>e.k==="sleep"),longest=naps.reduce((a,e)=>Math.max(a,(e.end||e.ts)-e.ts),0);
 const notes=b.log.filter(e=>e.k==="note"&&e.doc&&e.ts>=Date.now()-30*864e5).sort((a,c)=>c.ts-a.ts),odd=L.filter(e=>e.k==="diaper"&&BB_POOPWARN[e.color]);
 return{use,rng,fd,avgOz,bot,temps,longest,notes,odd,w:bbWeight()}}
function bbReportText(R){const b=BB(),[f0,f1]=R.rng(x=>x.feeds),[w0,w1]=R.rng(x=>x.wet),[d0,d1]=R.rng(x=>x.dirty),[s0,s1]=R.rng(x=>x.sleepMin),[o0,o1]=R.rng(x=>x.oz);
 const L=[`${bbName()} · ${bbAgeStr()}${R.w?" · "+bbLbStr(R.w):""}`,`Last 7 days (from the Op-Lock In app):`,
  `• Feeds: ${f0===f1?f0:f0+"–"+f1} a day${R.avgOz?` · bottles avg ${R.avgOz} oz · ${o0===o1?o0:o0+"–"+o1} oz a day`:""}`,
  `• Diapers: ${w0===w1?w0:w0+"–"+w1} wet · ${d0===d1?d0:d0+"–"+d1} dirty a day`,
  `• Sleep: about ${bbSleepStr(s0)}–${bbSleepStr(s1)} a day${R.longest?" · longest stretch "+bbDur(R.longest):""}`,
  `• Temperature: ${R.temps.length?"highest "+R.temps[0].temp+"°F ("+whenStr(R.temps[0].ts)+")":"none logged"}`];
 if(R.odd.length)L.push(`• Stool colours to mention: ${[...new Set(R.odd.map(e=>(BB_POOP.find(x=>x[0]===e.color)||[0,e.color])[1]))].join(", ")}`);
 if(R.notes.length){L.push("","Things we noticed:");R.notes.forEach(e=>L.push(`• ${whenStr(e.ts)}: ${e.kind==="temp"?e.temp+"°F"+(e.t?" · "+e.t:""):e.t}`))}
 if(b.qs.trim()){L.push("","Questions:");b.qs.split("\n").map(x=>x.trim()).filter(Boolean).forEach(x=>L.push("• "+x))}
 return L.join("\n")}
function bbReport(){const b=BB(),R=bbReportData(),[f0,f1]=R.rng(x=>x.feeds),[w0,w1]=R.rng(x=>x.wet),[d0,d1]=R.rng(x=>x.dirty),[s0,s1]=R.rng(x=>x.sleepMin),[o0,o1]=R.rng(x=>x.oz),r=(a,z)=>a===z?a:a+"–"+z;
 openSheet(`<h2>Doctor report</h2><p class="desc">${esc(bbName())} · ${esc(bbAgeStr())}${R.w?" · "+bbLbStr(R.w):""} · last 7 days</p>
 <div class="bbsec"><div class="bbrow"><span><b>Feeds</b><small>${r(f0,f1)} a day${R.avgOz?` · bottles avg ${R.avgOz} oz · ${r(o0,o1)} oz a day`:""}</small></span></div>
 <div class="bbrow"><span><b>Diapers</b><small>${r(w0,w1)} wet · ${r(d0,d1)} dirty a day</small></span></div>
 <div class="bbrow"><span><b>Sleep</b><small>About ${bbSleepStr(s0)}–${bbSleepStr(s1)} a day${R.longest?" · longest stretch "+bbDur(R.longest):""}</small></span></div>
 <div class="bbrow"><span><b>Temperature</b><small>${R.temps.length?`Highest ${R.temps[0].temp}°F · ${whenStr(R.temps[0].ts)}`:"None logged"}</small></span></div>
 ${R.odd.length?`<div class="bbrow"><span><b>Stool colour</b><small>${esc([...new Set(R.odd.map(e=>(BB_POOP.find(x=>x[0]===e.color)||[0,e.color])[1]))].join(", "))}</small></span></div>`:""}</div>
 <h3 class="rh">Things we noticed</h3><div class="bbsec">${R.notes.map(e=>`<div class="bbrow"><span><b>${esc(e.kind==="temp"?e.temp+"°F":e.t)}</b><small>${whenStr(e.ts)}${e.kind==="temp"&&e.t?" · "+esc(e.t):""}</small></span></div>`).join("")||`<p class="bbempty">Nothing saved for the doctor in the last 30 days. Use Note on her page.</p>`}</div>
 <h3 class="rh">Questions</h3><textarea id="br-q" rows="3" placeholder="One question per line">${esc(b.qs)}</textarea>
 <div class="btns"><button class="action p" id="br-sh">Copy or share</button></div><p class="hint">For keeping track only. Her doctor makes the calls.</p>`,root=>{
  const qa=root.querySelector("#br-q");qa.oninput=()=>{b.qs=qa.value;save()};
  root.querySelector("#br-sh").onclick=async()=>{b.qs=qa.value;save();const txt=bbReportText(bbReportData());
   try{if(navigator.share){await navigator.share({title:"Doctor report",text:txt});return}}catch(e){if(e&&e.name==="AbortError")return}
   try{await navigator.clipboard.writeText(txt);toast("Report copied. Paste it in a message or show it.")}catch(e){toast("Couldn't copy on this phone")}}})}
/* ---- going out ---- */
function bbOut(){const b=BB(),P=b.pack,n=P.items.filter((x,i)=>P.done[i]).length;
 openSheet(`<h2>Going out</h2><h3 class="rh">Before you leave · ${n} of ${P.items.length}</h3><div class="bbsec">${P.items.map((x,i)=>`<button class="bbrow bbvx ${P.done[i]?"done":""}" data-pk="${i}"><span><b>${esc(x)}</b></span><em>${P.done[i]?"✓":""}</em></button>`).join("")}</div>
 <div class="btns"><button class="action" id="bo-r">Reset list</button><button class="action" id="bo-e">Edit list</button></div>
 <h3 class="rh">Outings</h3><div class="bbsec">${[...b.outings].sort((a,c)=>c.ts-a.ts).slice(0,30).map(o=>`<div class="bbrow"><span><b>${esc(o.place)}</b><small>${new Date(o.ts).toLocaleDateString([], {month:"short",day:"numeric"})}${o.note?" · "+esc(o.note):""}</small></span><button class="link" data-ox="${o.id}" aria-label="Delete">×</button></div>`).join("")||`<p class="bbempty">Her first trips go here: the park, grandma's, the store.</p>`}</div>
 <div class="field"><label for="bo-p">Where to</label><input id="bo-p" placeholder="Walk in the park" autocomplete="off"></div><div class="field"><label for="bo-n">Note (optional)</label><input id="bo-n" placeholder="Slept the whole time" autocomplete="off"></div>
 <div class="btns"><button class="action p" id="bo-a">+ Add outing</button></div>`,root=>{
  root.querySelectorAll("[data-pk]").forEach(x=>x.onclick=()=>{const i=x.dataset.pk;if(P.done[i])delete P.done[i];else P.done[i]=1;save();bbRefresh();bbOut()});
  root.querySelector("#bo-r").onclick=()=>{P.done={};save();bbRefresh();bbOut()};
  root.querySelector("#bo-e").onclick=()=>openSheet(`<h2>Packing list</h2><div class="field"><label for="bo-l">One item per line</label><textarea id="bo-l" rows="10">${esc(P.items.join("\n"))}</textarea></div><div class="btns"><button class="action p" id="bo-ls">Save</button></div>`,r=>{r.querySelector("#bo-ls").onclick=()=>{const L=r.querySelector("#bo-l").value.split("\n").map(x=>x.trim()).filter(Boolean).slice(0,40);if(!L.length){toast("Add at least one item");return}P.items=L;P.done={};save();bbRefresh();bbOut()}});
  root.querySelectorAll("[data-ox]").forEach(x=>x.onclick=()=>{b.outings=b.outings.filter(o=>o.id!==x.dataset.ox);save();bbOut()});
  root.querySelector("#bo-a").onclick=()=>{const p=root.querySelector("#bo-p").value.trim();if(!p){toast("Where did you go?");return}b.outings.push({id:uid(),ts:Date.now(),place:p,note:root.querySelector("#bo-n").value.trim()});save();toast("Outing added");bbOut()}})}
/* ---- on Today: next visit (today or tomorrow), last feed, sleep timer, warnings ---- */
function renderBabyToday(){const el=$("babytoday");if(!el||typeof S==="undefined")return;const b=BB(),nv=bbNextVisit(),lf=bbLast("feed"),fl=bbFlags(),rows=[];
 if(nv&&daysBetween(dkey(),nv.date)<=1)rows.push(["visit","🩺",`${nv.title}${nv.time?" · "+nv.time:""}`,`${daysBetween(dkey(),nv.date)===0?"Today":"Tomorrow"}${nv.who?" · "+nv.who:""} · tap for the doctor report`]);
 if(b.sleeping)rows.push(["wake","😴",`${bbName()} asleep for ${bbDur(Date.now()-b.sleeping)}`,"Tap when she wakes up"]);
 rows.push(["feed","🍼",lf?`Last feed ${bbDur(Date.now()-lf.ts)} ago`:"Log her first feed",lf?esc(bbFeedDesc(lf))+" · tap to log a feed":"Tap to log a feed"]);
 el.innerHTML=fl.map(f=>`<div class="bbflag">${esc(f)}</div>`).join("")+rows.map(([k,i,t,s])=>`<button class="bbtd" data-bt="${k}"><i>${i}</i><span><b>${esc(t)}</b><small>${s}</small></span></button>`).join("")+`<button class="bbtd more" data-bt="page"><span><b>Open ${esc(bbName())}'s page</b></span><em>›</em></button>`;
 el.querySelectorAll("[data-bt]").forEach(x=>x.onclick=()=>{const k=x.dataset.bt;if(k==="visit")bbReport();else if(k==="wake")bbSleep();else if(k==="feed")bbFeed();else go("baby")})}
/* ---- reminders (Android app): the evening before a visit and an hour before it ---- */
function babyNotifs(now){const out=[];for(const v of BB().visits){if(v.done)continue;const day=new Date(v.date+"T00:00:00");if(!isFinite(day))continue;
  const eve=new Date(day);eve.setDate(eve.getDate()-1);eve.setHours(19,0,0,0);if(+eve>now&&+eve-now<5*864e5)out.push({id:nid(v.id+"eve"),title:"🩺 Tomorrow: "+v.title,body:`${v.time?v.time+". ":""}${BB().qs.trim()?"Your questions are saved in the doctor report.":"Add any questions to the doctor report."}`,schedule:{at:eve,allowWhileIdle:true},channelId:"tasks",extra:{kind:"baby"}});
  const m=v.time?tmin(v.time):9999;if(m<1440){const at=new Date(day);at.setMinutes(m-60);if(+at>now&&+at-now<5*864e5)out.push({id:nid(v.id+"hr"),title:"🩺 In 1 hour: "+v.title,body:`${v.time}${v.who?" · "+v.who:""}. Bring the diaper bag and the doctor report.`,schedule:{at,allowWhileIdle:true},channelId:"tasks",extra:{kind:"baby"}})}}
 return out}
/* ---- More sheet + Home card ---- */
function babySub(){const lf=bbLast("feed");return lf?`Fed <em>${bbDur(Date.now()-lf.ts)}</em> ago`:"Log her first feed"}
const BABY_CARD={pal:4,go:["baby"],k:()=>bbName(),s:()=>bbAgeStr(),
 h:()=>{const lf=bbLast("feed"),nv=bbNextVisit();if(BB().sleeping)return`Asleep for ${bbDur(Date.now()-BB().sleeping)}`;return lf?`Last feed ${bbDur(Date.now()-lf.ts)} ago`:"Log her first feed"},
 i:()=>{const nv=bbNextVisit();return nv?`Next doctor visit: ${nv.title}, ${bbVisitWhen(nv)}.`:"Feeds, diapers, sleep and notes for her doctor, all in one place."},
 f:()=>{const d=bbDay();return[["Feeds",d.feeds],["Diapers",d.wet+d.dirty],["Sleep",bbSleepStr(d.sleepMin)]]},b:()=>"Open her page"};
