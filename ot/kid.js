"use strict";
/* ================= Kid (OT's edition) =================
   Loaded before app.js; only functions and constants that app.js calls once it has S.
   His son's school (homework, tests, projects, the school calendar, pickup), grades and reading,
   health (doctor and dentist visits, sick days, his info, a doctor report), chores with an optional
   allowance, and contacts. The app only keeps track; nothing connects to the school's own systems. */
const KD_SUBJ=["Math","Reading","Writing","Spelling","Science","Social studies","Other"];
const KD_HWT=[["hw","Homework","📚"],["test","Test","📝"],["project","Project","🧪"]];
const KD_EVK=[["school","School event","🏫"],["off","No school","🏖️"],["activity","Activity","⚽"],["doctor","Doctor","🩺"],["dentist","Dentist","🦷"],["other","Other","📌"]];
const KD_COL={hw:"#7FB8F5",test:"#F2D27A",project:"#A497F0",school:"#86D6CC",off:"#F2D27A",activity:"#E8955A",doctor:"#F2A7C3",dentist:"#F2A7C3",other:"#9AA9B6"};
const KD_GRADES=["K","1st","2nd","3rd","4th","5th","6th"];
const kdO=x=>!!x&&typeof x==="object"&&!Array.isArray(x);
const kdIsD=x=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&isFinite(new Date(x+"T12:00:00"));
const kdStr=x=>typeof x==="string"?x:"";
// Kid data repairs itself when read: wrong types go back to defaults, broken entries are dropped.
function KD(){if(!kdO(S.kid))S.kid={};const k=S.kid;
 for(const f of ["name","grade","teacher","school","allergies","meds","doctor","dentist","qs"])k[f]=kdStr(k[f]);if(!kdIsD(k.birth))k.birth="";
 k.hw=Array.isArray(k.hw)?k.hw.filter(h=>kdO(h)&&typeof h.t==="string"&&h.t.trim()&&kdIsD(h.due)):[];k.hw.forEach(h=>{if(!h.id)h.id=uid();if(!KD_HWT.some(x=>x[0]===h.type))h.type="hw";h.subj=kdStr(h.subj);h.done=!!h.done});
 k.events=Array.isArray(k.events)?k.events.filter(e=>kdO(e)&&typeof e.title==="string"&&e.title.trim()&&kdIsD(e.date)):[];k.events.forEach(e=>{if(!e.id)e.id=uid();if(!KD_EVK.some(x=>x[0]===e.kind))e.kind="other";if(typeof e.time!=="string"||tmin(e.time)>=1440)e.time="";e.who=kdStr(e.who);e.note=kdStr(e.note);e.said=kdStr(e.said);e.weekly=!!e.weekly;e.done=!!e.done;if(!Array.isArray(e.skip))e.skip=[]});
 if(!kdO(k.pickup))k.pickup={};const P=k.pickup;if(typeof P.time!=="string"||tmin(P.time)>=1440)P.time="";P.place=kdStr(P.place);if(!Array.isArray(P.days))P.days=[1,2,3,4,5];P.days=P.days.filter(d=>Number.isInteger(d)&&d>=0&&d<7);if(typeof P.remind!=="boolean")P.remind=true;
 k.grades=Array.isArray(k.grades)?k.grades.filter(g=>kdO(g)&&typeof g.subj==="string"&&g.subj.trim()):[];k.grades.forEach(g=>{if(!g.id)g.id=uid();g.term=kdStr(g.term)||"This term";g.grade=kdStr(g.grade);g.note=kdStr(g.note)});k.term=kdStr(k.term)||"This term";
 if(!kdO(k.reading))k.reading={};const R=k.reading;if(!kdO(R.log))R.log={};for(const d in R.log)if(!kdIsD(d)||!(+R.log[d]>0))delete R.log[d];R.goal=+R.goal>0?+R.goal:20;R.book=kdStr(R.book);
 k.sick=Array.isArray(k.sick)?k.sick.filter(s=>kdO(s)&&kdIsD(s.d)):[];k.sick.forEach(s=>{if(!s.id)s.id=uid();s.t=kdStr(s.t);if(!(+s.temp>=90&&+s.temp<=110))delete s.temp;s.missed=!!s.missed});
 k.growth=Array.isArray(k.growth)?k.growth.filter(g=>kdO(g)&&kdIsD(g.d)):[];
 k.chores=Array.isArray(k.chores)?k.chores.filter(c=>kdO(c)&&typeof c.t==="string"&&c.t.trim()):[];k.chores.forEach(c=>{if(!c.id)c.id=uid();if(!["daily","school","weekly"].includes(c.when))c.when="daily";if(!Number.isInteger(c.dow))c.dow=6;c.pay=+c.pay>=0?+c.pay:0});
 if(!kdO(k.cdone))k.cdone={};if(!kdO(k.paid))k.paid={};
 k.contacts=Array.isArray(k.contacts)?k.contacts.filter(c=>kdO(c)&&typeof c.name==="string"&&c.name.trim()):[];k.contacts.forEach(c=>{if(!c.id)c.id=uid();c.role=kdStr(c.role);c.phone=kdStr(c.phone);c.email=kdStr(c.email)});
 k.notes=Array.isArray(k.notes)?k.notes.filter(n=>kdO(n)&&typeof n.t==="string"&&typeof n.ts==="number"):[];k.notes.forEach(n=>{if(!n.id)n.id=uid();if(!["doctor","teacher","other"].includes(n.for))n.for="other"});
 return k}
const kdName=()=>KD().name.trim()||"Your son";
const kdAdd=(k,n)=>{const d=new Date(k+"T12:00:00");d.setDate(d.getDate()+n);return dkey(d)};
const kdTomorrow=()=>kdAdd(dkey(),1);
const kdDayStr=k=>{const n=daysBetween(dkey(),k);return n===0?"Today":n===1?"Tomorrow":n===-1?"Yesterday":new Date(k+"T12:00:00").toLocaleDateString([], {weekday:"short",month:"short",day:"numeric"})};
function kdAge(){const b=KD().birth;if(!b)return null;const t=new Date(),d=new Date(b+"T12:00:00");let y=t.getFullYear()-d.getFullYear();if(t.getMonth()<d.getMonth()||(t.getMonth()===d.getMonth()&&t.getDate()<d.getDate()))y--;return y}
function kdSub(){const k=KD(),a=kdAge();return[a!==null&&a>=0?a+" years old":"",k.grade?(/^K$/.test(k.grade)?"Kindergarten":k.grade+" grade"):"",k.teacher].filter(Boolean).join(" · ")||"Add his details"}
// events that land on a day, including weekly ones (practices) from their first date on
function kdOn(day){return KD().events.filter(e=>e.date===day||(e.weekly&&e.date<=day&&dowOf(e.date)===dowOf(day)&&!e.skip.includes(day))).sort((a,b)=>tmin(a.time||"")-tmin(b.time||""))}
const kdSchoolDay=day=>KD().pickup.days.includes(dowOf(day))&&!kdOn(day).some(e=>e.kind==="off");
const kdDue=day=>KD().hw.filter(h=>!h.done&&h.due===day);
const kdOver=()=>KD().hw.filter(h=>!h.done&&h.due<dkey());
function kdNextVisit(){const t=dkey();for(let i=0;i<120;i++){const d=kdAdd(t,i),v=kdOn(d).find(e=>(e.kind==="doctor"||e.kind==="dentist")&&!e.done);if(v)return{e:v,day:d}}return null}
function kdReadStreak(){const L=KD().reading.log;let n=0;for(let i=0;i<400;i++){const d=kdAdd(dkey(),-i);if(L[d])n++;else if(i)break}return n}
const kdWeekStart=(k=dkey())=>kdAdd(k,-((dowOf(k)+6)%7)); // Monday
function kdChoreDue(c,day){const w=dowOf(day);return c.when==="daily"||(c.when==="school"&&w>=1&&w<=5)||(c.when==="weekly"&&w===c.dow)}
function kdEarned(ws=kdWeekStart()){const k=KD();let s=0;for(let i=0;i<7;i++){const d=kdAdd(ws,i),dn=k.cdone[d]||{};for(const c of k.chores)if(dn[c.id])s+=c.pay}return Math.round(s*100)/100}
function kdMaxPay(ws=kdWeekStart()){let s=0;for(let i=0;i<7;i++){const d=kdAdd(ws,i);for(const c of KD().chores)if(kdChoreDue(c,d))s+=c.pay}return Math.round(s*100)/100}
const kdMoney=n=>"$"+(Math.round(n*100)%100?n.toFixed(2):Math.round(n));
function kdFlags(){const out=[],k=KD(),now=Date.now(),o=kdOver();
 if(o.length)out.push(`📚 ${o.length} assignment${o.length===1?" is":"s are"} past due: ${o.slice(0,2).map(h=>h.t).join(", ")}${o.length>2?"…":""}`);
 const s=[...k.sick].sort((a,b)=>a.d<b.d?1:-1)[0];if(s&&daysBetween(s.d,dkey())<=1&&+s.temp>=104)out.push(`🌡️ ${s.temp}°F logged. A fever of 104°F or higher is a call to his doctor now.`);
 const run=k.sick.filter(x=>+x.temp>=100.4&&daysBetween(x.d,dkey())<=3).map(x=>x.d);if(new Set(run).size>=3)out.push("🌡️ Fever logged 3 days in a row. Call his doctor.");
 return out}
/* ---- sticky-note tips on his page ---- */
const KD_TIPS=[["📚 Reading","Twenty minutes of reading a night adds up to over a million words a year."],["😴 Sleep","Kids his age need about 9–12 hours of sleep. Same bedtime on school nights helps the most."],["🎒 Mornings","Pack the backpack and lay out clothes the night before. Mornings go a lot smoother."],["✏️ Homework","Same time, same spot every day. Short breaks beat one long fight."],["💬 Ask better","Instead of 'How was school?', try 'What made you laugh today?'"],["🌟 Effort","Praise the effort, not just the grade. 'You worked hard on that' builds grit."],["🥣 Breakfast","A breakfast with some protein helps kids focus through the morning."],["📱 Screens","Screens off an hour before bed helps him fall asleep faster."],["🦷 Teeth","Dentist every 6 months, and brush twice a day for 2 minutes."],["🚲 Helmet","A helmet every ride, even short ones. Two fingers between eyebrows and helmet."],["🧼 Hands","Handwashing after school and before eating cuts down on sick days."],["🏃 Move","Kids need about an hour of active play a day."],["🩺 Checkups","A yearly checkup is a good time to ask about growth, sleep and school."]];
const KDT={pool:[],i:0,t:0,hold:false};
function kdTipPool(){const k=KD(),out=[],h=new Date().getHours();
 if(!k.name&&!k.grade)out.push(["👦 His details","Add his name, grade and pickup time so the app can fill in his week.","set","Add them"]);
 const d=kdDue(kdTomorrow());if(d.length&&h>=15)out.push(["📚 Tonight",`${d.length} thing${d.length===1?"":"s"} due tomorrow. Check his backpack.`,"due","See them"]);
 if(h>=17&&!k.reading.log[dkey()])out.push(["📖 Reading","No reading logged today yet.","read","Log reading"]);
 if(!kdNextVisit())out.push(["🩺 Checkups","No doctor or dentist visit planned. Yearly checkup, dentist every 6 months.","visit","Plan one"]);
 pick(KD_TIPS,6).forEach(([a,b])=>out.push([a,b,"",""]));return out.slice(0,8)}
function kdTipShow(){const n=$("kdtip");if(!n)return;if(!KDT.pool.length)KDT.pool=kdTipPool();const P=KDT.pool;if(!P.length){n.hidden=true;return}const t=P[KDT.i%P.length];
 n.innerHTML=`<b>${t[0]}</b><p>${esc(t[1])}</p>${t[2]?`<button class="tipact" data-kdt="${t[2]}">${esc(t[3])} →</button>`:""}<div class="tipnav"><button class="tipar" data-kdir="-1" aria-label="Previous tip">‹</button><div class="tipdots">${P.map((_,i)=>`<i class="${i===KDT.i%P.length?"on":""}"></i>`).join("")}</div><button class="tipar" data-kdir="1" aria-label="Next tip">›</button></div><button class="wnx" aria-label="Next tip">×</button>`;
 n.hidden=false;if(!n.style.getPropertyValue("--r"))n.style.setProperty("--r",(Math.random()*3-1.8).toFixed(1)+"deg");
 n.querySelectorAll("[data-kdt]").forEach(x=>x.onclick=e=>{e.stopPropagation();const a=x.dataset.kdt;KDT.pool=[];KDT.i=0;if(a==="set")kdSettings();if(a==="due")kdDay(kdTomorrow());if(a==="read")kdGrades("read");if(a==="visit")kdHealth("visits")});
 n.querySelector(".wnx").onclick=e=>{e.stopPropagation();kdTipNext(1)};n.querySelectorAll("[data-kdir]").forEach(x=>x.onclick=e=>{e.stopPropagation();kdTipNext(+x.dataset.kdir)});
 n.onpointerdown=()=>KDT.hold=true;n.onpointerup=n.onpointerleave=n.onpointercancel=()=>KDT.hold=false;
 clearInterval(KDT.t);KDT.t=setInterval(()=>{const p=$("p-kid");if(!p||!p.classList.contains("on")){clearInterval(KDT.t);return}if(!KDT.hold&&!document.hidden&&$("sheetwrap").hidden)kdTipNext(1)},8000)}
function kdTipNext(dir=1){const n=$("kdtip");if(!n)return;const step=()=>{KDT.i+=dir;if(KDT.i<0)KDT.i=Math.max(0,KDT.pool.length-1);else if(KDT.i>=KDT.pool.length){KDT.pool=kdTipPool();KDT.i=0}kdTipShow()};
 if(RM){step();return}n.classList.add("flip");setTimeout(()=>{const m=$("kdtip");if(!m)return;m.classList.remove("flip");step();m.classList.remove("pop");void m.offsetWidth;m.classList.add("pop")},240)}
/* ---- his page ---- */
function kdHwRow(h,check=true){const T=KD_HWT.find(x=>x[0]===h.type)||KD_HWT[0];return`<div class="kddue ${h.done?"done":""}">${check?`<button class="kdck" data-hdone="${h.id}" aria-label="${h.done?"Mark not done":"Mark done"}: ${esc(h.t)}">${h.done?"✓":""}</button>`:""}<button class="kdhw" data-hw="${h.id}"><b>${T[2]} ${esc(h.t)}</b><i>${esc(h.subj||T[1])}</i></button></div>`}
function kdEvRow(e,day){const K=KD_EVK.find(x=>x[0]===e.kind)||KD_EVK[5];return`<button class="kdev" data-ev="${e.id}" data-day="${day}" style="--c:${KD_COL[e.kind]}"><b>${K[2]} ${esc(e.title)}</b>${e.who||e.note?`<small>${esc([e.who,e.note].filter(Boolean).join(" · "))}</small>`:""}<span class="t">${kdDayStr(day).replace("Today","Today")}${e.time?" "+e.time:""}</span></button>`}
function renderKid(){const el=$("p-kid");if(!el)return;const k=KD(),t=dkey(),tm=kdTomorrow(),due=kdDue(tm),over=kdOver(),fl=kdFlags(),P=k.pickup,school=kdSchoolDay(t),todayEv=kdOn(t);
 const week=[...Array(7)].map((_,i)=>{const d=kdAdd(t,i),ev=kdOn(d),hw=KD().hw.filter(h=>!h.done&&h.due===d);return{d,ev,hw}});
 const up=[];for(let i=1;i<=21;i++){const d=kdAdd(t,i);kdOn(d).forEach(e=>up.push(["e",e,d]));KD().hw.filter(h=>!h.done&&h.due===d&&d!==tm).forEach(h=>up.push(["h",h,d]))}
 const pk=school&&P.time?`<button class="kdline" id="kd-pick"><span class="kdeye">Pickup today</span><b>${esc(P.time)}${P.place?" · "+esc(P.place):""}</b><span>${todayEv.filter(e=>e.kind!=="off").map(e=>esc(e.title)+(e.time?" at "+e.time:"")).join(" · ")||"Nothing else on today"}</span></button>`
  :`<button class="kdline" id="kd-pick"><span class="kdeye">${school?"School today":todayEv.some(e=>e.kind==="off")?"No school today":"Today"}</span><b>${todayEv.filter(e=>e.kind!=="off").map(e=>esc(e.title)+(e.time?" · "+e.time:"")).join(", ")||(school&&!P.time?"Add his pickup time":"Nothing planned")}</b>${school&&!P.time?"<span>Tap to set it</span>":""}</button>`;
 el.innerHTML=`<div class="kdtop"><div><h1 class="kdname">${esc(kdName())}</h1><span class="kdage">${esc(kdSub())}</span></div><button class="ic" id="kd-set" aria-label="His details"><svg viewBox="0 0 24 24"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg></button></div>
 <div class="kdhero">${due.length?`${due.length} <small>thing${due.length===1?"":"s"} due tomorrow</small>`:`<span class="sm">All caught up</span> <small>nothing due tomorrow</small>`}</div>
 <div class="kddues">${due.map(h=>kdHwRow(h)).join("")}${over.map(h=>kdHwRow(h).replace('class="kddue','class="kddue late')).join("")}</div>
 ${fl.map(f=>`<div class="kdflag">${esc(f)}</div>`).join("")}
 <div class="wnote tipnote kdtipn" id="kdtip" role="note" aria-live="polite" hidden></div>
 <div class="kdweek">${week.map(w=>{const c=[...new Set([...w.ev.map(e=>KD_COL[e.kind]),...(w.hw.length?[KD_COL.hw]:[])])].slice(0,3);return`<button data-wd="${w.d}" class="${w.d===t?"on":""}" aria-label="${esc(kdDayStr(w.d))}: ${w.ev.length} events, ${w.hw.length} due"><small>${new Date(w.d+"T12:00:00").toLocaleDateString([], {weekday:"short"})}</small><b>${+w.d.slice(8)}</b><span>${c.map(x=>`<i style="background:${x}"></i>`).join("")}</span></button>`}).join("")}</div>
 ${pk}
 <div class="kdtlh"><span class="kdeye">Coming up</span><button class="link" id="kd-cal">Full calendar</button></div>
 <div class="kdtl">${up.slice(0,8).map(([ty,x,d])=>ty==="e"?kdEvRow(x,d):`<button class="kdev" data-hw="${x.id}" style="--c:${KD_COL[x.type]}"><b>${(KD_HWT.find(y=>y[0]===x.type)||KD_HWT[0])[2]} ${esc(x.t)}</b><small>${esc(x.subj||"")} · due</small><span class="t">${kdDayStr(d)}</span></button>`).join("")||`<p class="kdempty">Nothing in the next 3 weeks. Add school events, practices and visits with the buttons below.</p>`}</div>
 <div class="kdlinks"><button id="kd-gr">Grades &amp; reading</button><button id="kd-he">Health</button><button id="kd-ch">Chores${k.chores.length?" · "+kdMoney(kdEarned())+" this week":""}</button><button id="kd-co">Contacts</button></div>
 <div class="kddock">${[["hw","📚","Homework"],["event","📅","Event"],["health","🩺","Health"],["chores","⭐","Chores"],["note","📝","Note"]].map(([a,i,n],x)=>`<button data-kd="${a}" class="${x===0?"p":""}"><i>${i}</i>${n}</button>`).join("")}</div>`;
 const q=s=>el.querySelector(s);
 q("#kd-set").onclick=kdSettings;q("#kd-pick").onclick=()=>P.time?kdDay(t):kdSettings();q("#kd-cal").onclick=kdCalendar;q("#kd-gr").onclick=()=>kdGrades("grades");q("#kd-he").onclick=()=>kdHealth("visits");q("#kd-ch").onclick=kdChores;q("#kd-co").onclick=kdContacts;
 kdBindRows(el);el.querySelectorAll("[data-wd]").forEach(x=>x.onclick=()=>kdDay(x.dataset.wd));
 el.querySelectorAll("[data-kd]").forEach(x=>x.onclick=()=>({hw:()=>kdHw(),event:()=>kdEvent(),health:()=>kdHealth("visits"),chores:kdChores,note:kdNote})[x.dataset.kd]());
 if(el.classList.contains("on"))kdTipShow()}
function kdBindRows(root){root.querySelectorAll("[data-hdone]").forEach(x=>x.onclick=e=>{e.stopPropagation();const h=KD().hw.find(y=>y.id===x.dataset.hdone);if(!h)return;h.done=!h.done;if(h.done)addXP(5,x);save();kdRefresh();if(!$("sheetwrap").hidden&&root.querySelector("#kdd-h")&&root.dataset.kday)kdDay(root.dataset.kday)});
 root.querySelectorAll("[data-hw]").forEach(x=>x.onclick=()=>kdHw(x.dataset.hw));root.querySelectorAll("[data-ev]").forEach(x=>x.onclick=()=>kdEvent(x.dataset.ev,null,x.dataset.day))}
function kdRefresh(){KDT.pool=[];KDT.i=0;if($("p-kid")&&$("p-kid").classList.contains("on"))renderKid();if(typeof renderKidToday==="function")renderKidToday();if(typeof renderCards==="function")renderCards()}
setInterval(()=>{if(document.hidden||typeof S==="undefined")return;if(document.body.classList.contains("v-today"))renderKidToday()},60000);
/* ---- day + calendar ---- */
function kdDay(day){const ev=kdOn(day),hw=KD().hw.filter(h=>h.due===day);
 openSheet(`<h2>${esc(kdDayStr(day))}</h2><p class="desc">${new Date(day+"T12:00:00").toLocaleDateString([], {weekday:"long",month:"long",day:"numeric"})}${kdSchoolDay(day)&&KD().pickup.time?" · pickup "+esc(KD().pickup.time):""}</p>
 <h3 class="rh">Due</h3><div class="kdsec">${hw.map(h=>kdHwRow(h)).join("")||`<p class="kdempty">Nothing due.</p>`}</div>
 <h3 class="rh">On the calendar</h3><div class="kdtl">${ev.map(e=>kdEvRow(e,day)).join("")||`<p class="kdempty">Nothing planned.</p>`}</div>
 <div class="btns"><button class="action p" id="kdd-h">+ Homework</button><button class="action" id="kdd-e">+ Event</button></div>`,root=>{root.dataset.kday=day;kdBindRows(root);
  root.querySelector("#kdd-h").onclick=()=>kdHw(null,{due:day});root.querySelector("#kdd-e").onclick=()=>kdEvent(null,{date:day})})}
function kdCalendar(){const t=dkey(),days=[...Array(42)].map((_,i)=>kdAdd(t,i)).filter(d=>kdOn(d).length||KD().hw.some(h=>!h.done&&h.due===d));
 openSheet(`<h2>Calendar</h2><p class="desc">The next 6 weeks. Weekly things like practices show every week.</p><div class="kddays">${days.map(d=>`<button class="kdrow" data-wd="${d}"><span><b>${esc(kdDayStr(d))}</b><small>${esc([...kdOn(d).map(e=>e.title+(e.time?" "+e.time:"")),...KD().hw.filter(h=>!h.done&&h.due===d).map(h=>h.t+" due")].join(" · "))}</small></span><em>›</em></button>`).join("")||`<p class="kdempty">Nothing yet.</p>`}</div>
 <div class="btns"><button class="action p" id="kc-e">+ Add an event</button></div>`,root=>{root.querySelectorAll("[data-wd]").forEach(x=>x.onclick=()=>kdDay(x.dataset.wd));root.querySelector("#kc-e").onclick=()=>kdEvent()})}
/* ---- homework / tests / projects ---- */
function kdHw(id,preset){const k=KD(),isNew=!id,h=isNew?{id:uid(),t:"",subj:"",type:"hw",due:kdTomorrow(),done:false,...preset}:k.hw.find(x=>x.id===id);if(!h)return;
 openSheet(`<h2>${isNew?"Add homework":"Homework"}</h2>${opts("kht",KD_HWT,h.type)}
 <div class="field"><label for="kh-t">What is it</label><input id="kh-t" value="${esc(h.t)}" placeholder="Math worksheet p. 42" autocomplete="off"></div>
 <div class="field"><label>Subject</label>${opts("khs",KD_SUBJ.map(s=>[s,s]),h.subj||"")}</div>
 <div class="field"><label for="kh-d">Due</label><input id="kh-d" type="date" value="${esc(h.due)}"></div>
 ${isNew?"":`<label class="kdchk"><input type="checkbox" id="kh-done" ${h.done?"checked":""}> Done</label>`}
 <p class="hint">Tests get a reminder the evening before.</p>
 <div class="btns"><button class="action p" id="kh-s">${isNew?"Add":"Save"}</button>${isNew?"":`<button class="action" id="kh-x">Delete</button>`}</div>`,root=>{bindOpts(root);
  root.querySelector("#kh-s").onclick=()=>{const t=root.querySelector("#kh-t").value.trim(),d=root.querySelector("#kh-d").value;if(!t){toast("Say what it is");return}if(!kdIsD(d)){toast("Pick a due date");return}
   h.t=t;h.due=d;h.type=optVal(root,"kht")||"hw";h.subj=optVal(root,"khs")||"";if(!isNew)h.done=root.querySelector("#kh-done").checked;if(isNew)k.hw.push(h);
   if(k.hw.length>400)k.hw=k.hw.filter(x=>!x.done||daysBetween(x.due,dkey())<120);save();if(typeof scheduleSoon==="function")scheduleSoon();closeSheet();kdRefresh();toast(isNew?"Added · due "+kdDayStr(d).toLowerCase():"Saved")};
  const x=root.querySelector("#kh-x");if(x)x.onclick=()=>{if(!x.dataset.sure){x.dataset.sure=1;x.textContent="Tap again to delete";return}k.hw=k.hw.filter(y=>y.id!==h.id);save();closeSheet();kdRefresh();toast("Deleted")}})}
/* ---- events: school, no-school days, activities, doctor and dentist visits ---- */
function kdEvent(id,preset,day){const k=KD(),isNew=!id,e=isNew?{id:uid(),title:"",kind:"school",date:dkey(),time:"",who:"",note:"",weekly:false,said:"",done:false,skip:[],...preset}:k.events.find(x=>x.id===id);if(!e)return;
 const hm=e.time&&tmin(e.time)<1440?String(Math.floor(tmin(e.time)/60)).padStart(2,"0")+":"+String(tmin(e.time)%60).padStart(2,"0"):"",visit=e.kind==="doctor"||e.kind==="dentist";
 openSheet(`<h2>${isNew?"Add an event":esc(e.title)}</h2>${opts("kek",KD_EVK,e.kind)}
 <div class="field"><label for="ke-t">What</label><input id="ke-t" value="${esc(e.title)}" placeholder="Soccer practice, field trip, dentist…" autocomplete="off"></div>
 <div class="pair"><div class="field"><label for="ke-d">${e.weekly?"First day":"Date"}</label><input id="ke-d" type="date" value="${esc(e.date)}"></div><div class="field"><label for="ke-h">Time</label><input id="ke-h" type="time" value="${hm}"></div></div>
 <div class="field"><label for="ke-w">Where or who</label><input id="ke-w" value="${esc(e.who)}" placeholder="Field 3, Dr. Lee…" autocomplete="off"></div>
 <div class="field"><label for="ke-n">Note</label><input id="ke-n" value="${esc(e.note)}" placeholder="Bring shin guards" autocomplete="off"></div>
 <label class="kdchk"><input type="checkbox" id="ke-wk" ${e.weekly?"checked":""}> Every week on this day</label>
 ${!isNew&&visit?`<div class="field"><label for="ke-s">What the doctor said</label><textarea id="ke-s" rows="3">${esc(e.said)}</textarea></div><label class="kdchk"><input type="checkbox" id="ke-done" ${e.done?"checked":""}> This visit is done</label>`:""}
 <p class="hint">It shows on Today that day${visit?", with a reminder the evening before":""}.</p>
 <div class="btns"><button class="action p" id="ke-s2">${isNew?"Add":"Save"}</button>${!isNew&&e.weekly&&day?`<button class="action" id="ke-skip">Skip ${esc(kdDayStr(day).toLowerCase())} only</button>`:""}${isNew?"":`<button class="action" id="ke-x">Delete</button>`}</div>`,root=>{bindOpts(root);
  root.querySelector("#ke-s2").onclick=()=>{const t=root.querySelector("#ke-t").value.trim(),d=root.querySelector("#ke-d").value,h=root.querySelector("#ke-h").value;if(!t){toast("Say what it is");return}if(!kdIsD(d)){toast("Pick a date");return}
   e.title=t;e.date=d;e.time=h?fmtMin(+h.slice(0,2)*60+ +h.slice(3,5)):"";e.kind=optVal(root,"kek")||"other";e.who=root.querySelector("#ke-w").value.trim();e.note=root.querySelector("#ke-n").value.trim();e.weekly=root.querySelector("#ke-wk").checked;
   const s=root.querySelector("#ke-s");if(s){e.said=s.value;e.done=root.querySelector("#ke-done").checked}if(isNew)k.events.push(e);save();if(typeof scheduleSoon==="function")scheduleSoon();closeSheet();kdRefresh();toast(isNew?"Added":"Saved")};
  const sk=root.querySelector("#ke-skip");if(sk)sk.onclick=()=>{e.skip.push(day);save();closeSheet();kdRefresh();toast("Skipped "+kdDayStr(day).toLowerCase())};
  const x=root.querySelector("#ke-x");if(x)x.onclick=()=>{if(!x.dataset.sure){x.dataset.sure=1;x.textContent="Tap again to delete";return}k.events=k.events.filter(y=>y.id!==e.id);save();if(typeof scheduleSoon==="function")scheduleSoon();closeSheet();kdRefresh();toast("Deleted")}})}
/* ---- grades + reading ---- */
function kdGrades(tab="grades"){const k=KD(),R=k.reading,t=dkey();let body="";
 if(tab==="grades"){const terms=[...new Set(k.grades.map(g=>g.term))].sort((a,b)=>a===k.term?-1:b===k.term?1:0);
  body=`<div class="field"><label for="kg-term">Term</label><input id="kg-term" value="${esc(k.term)}" placeholder="Fall 2026" autocomplete="off"></div>
  ${terms.map(tm=>`<h3 class="rh">${esc(tm)}${tm===k.term?" · now":""}</h3><div class="kdsec">${k.grades.filter(g=>g.term===tm).map(g=>`<div class="kdrow"><span><b>${esc(g.subj)}</b>${g.note?`<small>${esc(g.note)}</small>`:""}</span><span class="kdgr">${esc(g.grade||"–")}</span><button class="link" data-gx="${g.id}" aria-label="Delete">×</button></div>`).join("")}</div>`).join("")||`<p class="kdempty">No grades yet. Add them from his report card or progress reports.</p>`}
  <h3 class="rh">Add a grade</h3><div class="field"><label>Subject</label>${opts("kgs",KD_SUBJ.map(s=>[s,s]),"Math")}</div>
  <div class="pair"><div class="field"><label for="kg-g">Grade</label><input id="kg-g" placeholder="A, B+, 3, Meets…" autocomplete="off" maxlength="12"></div><div class="field"><label for="kg-n">Note (optional)</label><input id="kg-n" placeholder="Great effort" autocomplete="off"></div></div>
  <div class="btns"><button class="action p" id="kg-s">Add grade</button></div>`}
 if(tab==="read"){const wk=[...Array(7)].map((_,i)=>kdAdd(t,i-6)),tot=wk.reduce((a,d)=>a+(+R.log[d]||0),0),today=+R.log[t]||0,st=kdReadStreak();
  body=`<div class="kdhero sm2">${today} <small>of ${R.goal} min today</small></div><p class="hint">${st?`🔥 ${st}-day reading streak · `:""}${tot} min this week</p>
  <div class="kdweek rd">${wk.map(d=>`<div class="${d===t?"on":""}"><small>${new Date(d+"T12:00:00").toLocaleDateString([], {weekday:"narrow"})}</small><span class="bar"><i style="height:${Math.min(100,(+R.log[d]||0)/R.goal*100)}%"></i></span></div>`).join("")}</div>
  <div class="btns">${[10,20,30].map(m=>`<button class="action ${m===20?"p":""}" data-rm="${m}">+${m} min</button>`).join("")}${today?`<button class="action" id="kr-0">Clear today</button>`:""}</div>
  <div class="pair"><div class="field"><label for="kr-b">Book he's reading</label><input id="kr-b" value="${esc(R.book)}" placeholder="Dog Man" autocomplete="off"></div><div class="field"><label for="kr-g">Daily goal (min)</label><input id="kr-g" type="number" inputmode="numeric" min="5" max="120" value="${R.goal}"></div></div>
  <div class="btns"><button class="action" id="kr-s">Save</button></div>`}
 openSheet(`<h2>Grades &amp; reading</h2>${opts("kgtab",[["grades","Grades"],["read","Reading"]],tab)}<div class="kddoc">${body}</div>`,root=>{
  bindOpts(root,(n,v)=>{if(n==="kgtab")kdGrades(v)});
  const term=root.querySelector("#kg-term");if(term)term.onchange=()=>{const v=term.value.trim();if(v){k.term=v;save()}};
  root.querySelectorAll("[data-gx]").forEach(x=>x.onclick=()=>{k.grades=k.grades.filter(g=>g.id!==x.dataset.gx);save();kdGrades("grades")});
  const gs=root.querySelector("#kg-s");if(gs)gs.onclick=()=>{const g=root.querySelector("#kg-g").value.trim();if(!g){toast("Enter the grade");return}const tv=term.value.trim();if(tv)k.term=tv;
   k.grades.push({id:uid(),term:k.term,subj:optVal(root,"kgs")||"Other",grade:g,note:root.querySelector("#kg-n").value.trim()});save();toast("Grade added");kdGrades("grades")};
  root.querySelectorAll("[data-rm]").forEach(x=>x.onclick=()=>{R.log[t]=Math.min(600,(+R.log[t]||0)+ +x.dataset.rm);if(R.log[t]>=R.goal&&(+R.log[t]- +x.dataset.rm)<R.goal)addXP(5,x);save();kdRefresh();kdGrades("read")});
  const c0=root.querySelector("#kr-0");if(c0)c0.onclick=()=>{delete R.log[t];save();kdRefresh();kdGrades("read")};
  const rs=root.querySelector("#kr-s");if(rs)rs.onclick=()=>{R.book=root.querySelector("#kr-b").value.trim();const g=Math.round(+root.querySelector("#kr-g").value);if(g>=5&&g<=120)R.goal=g;save();toast("Saved");kdGrades("read")}})}
/* ---- health ---- */
function kdHealth(tab="visits"){const k=KD(),t=dkey();let body="";
 if(tab==="visits"){const up=[];for(let i=0;i<180;i++){const d=kdAdd(t,i);kdOn(d).filter(e=>(e.kind==="doctor"||e.kind==="dentist")&&!e.done).forEach(e=>up.push([e,d]))}
  const past=k.events.filter(e=>(e.kind==="doctor"||e.kind==="dentist")&&(e.done||e.date<t)&&!e.weekly).sort((a,b)=>a.date<b.date?1:-1);
  const lastOf=kind=>past.find(e=>e.kind===kind);
  body=`<div class="kdtl">${up.slice(0,6).map(([e,d])=>kdEvRow(e,d)).join("")||`<p class="kdempty">No visits coming up.</p>`}</div>
  <div class="kdsec">${["doctor","dentist"].filter(kd=>!up.some(([e])=>e.kind===kd)).map(kd=>{const l=lastOf(kd),n=kd==="doctor"?"Yearly checkup":"Dentist cleaning",due=l?kdAdd(l.date,kd==="doctor"?365:182):"";return`<button class="kdrow" data-plan="${kd}" data-due="${due}"><span><b>${n}</b><small>${l?"Last one "+new Date(l.date+"T12:00:00").toLocaleDateString([], {month:"short",year:"numeric"})+(due?" · next around "+new Date(due+"T12:00:00").toLocaleDateString([], {month:"short",year:"numeric"}):""):kd==="doctor"?"Once a year, often near his birthday":"Every 6 months"}</small></span><em class="pk">Plan it</em></button>`}).join("")}</div>
  ${past.length?`<h3 class="rh">Past visits</h3><div class="kdsec">${past.slice(0,12).map(e=>`<button class="kdrow" data-ev="${e.id}" data-day="${e.date}"><span><b>${e.kind==="dentist"?"🦷":"🩺"} ${esc(e.title)}</b><small>${new Date(e.date+"T12:00:00").toLocaleDateString([], {month:"short",day:"numeric",year:"numeric"})}${e.said?" · "+esc(e.said.slice(0,60)):""}</small></span><em>›</em></button>`).join("")}</div>`:""}
  <div class="btns"><button class="action p" id="kv-add">+ Add a visit</button><button class="action" id="kv-rep">Doctor report</button></div>`}
 if(tab==="sick"){const L=[...k.sick].sort((a,b)=>a.d<b.d?1:-1);
  body=`<div class="kdsec">${L.slice(0,20).map(s=>`<div class="kdrow"><span><b>🤒 ${esc(s.t||"Sick")}${s.temp?" · "+s.temp+"°F":""}</b><small>${new Date(s.d+"T12:00:00").toLocaleDateString([], {month:"short",day:"numeric",year:"numeric"})}${s.missed?" · missed school":""}</small></span><button class="link" data-sx="${s.id}" aria-label="Delete">×</button></div>`).join("")||`<p class="kdempty">No sick days logged.</p>`}</div>
  <h3 class="rh">Log a sick day</h3><div class="pair"><div class="field"><label for="ks-d">Date</label><input id="ks-d" type="date" value="${t}"></div><div class="field"><label for="ks-tp">Temp (°F, optional)</label><input id="ks-tp" type="number" inputmode="decimal" step="0.1" min="90" max="110" placeholder="101.2"></div></div>
  <div class="field"><label for="ks-t">What's going on</label><input id="ks-t" placeholder="Fever, sore throat" autocomplete="off"></div>
  <label class="kdchk"><input type="checkbox" id="ks-m"> Missed school</label>
  <p class="hint">Call his doctor for a fever of 104°F or higher, a fever lasting more than 3 days, or if he seems very sick. Trouble breathing: call 911.</p>
  <div class="btns"><button class="action p" id="ks-s">Save</button></div>`}
 if(tab==="info"){const g=[...k.growth].sort((a,b)=>a.d<b.d?1:-1);
  body=`<div class="field"><label for="ki-a">Allergies</label><input id="ki-a" value="${esc(k.allergies)}" placeholder="Peanuts (mild)" autocomplete="off"></div>
  <div class="field"><label for="ki-m">Medicines</label><input id="ki-m" value="${esc(k.meds)}" placeholder="Children's Zyrtec in spring" autocomplete="off"></div>
  <div class="pair"><div class="field"><label for="ki-dr">Doctor</label><input id="ki-dr" value="${esc(k.doctor)}" autocomplete="off"></div><div class="field"><label for="ki-de">Dentist</label><input id="ki-de" value="${esc(k.dentist)}" autocomplete="off"></div></div>
  <div class="btns"><button class="action p" id="ki-s">Save</button></div>
  <h3 class="rh">Height and weight</h3><div class="kdsec">${g.map(x=>`<div class="kdrow"><span><b>${x.ft||x.in?`${+x.ft||0} ft ${+x.in||0} in`:""}${(x.ft||x.in)&&x.lb?" · ":""}${x.lb?x.lb+" lb":""}</b><small>${new Date(x.d+"T12:00:00").toLocaleDateString([], {month:"short",day:"numeric",year:"numeric"})}</small></span><button class="link" data-gx="${esc(x.d)}" aria-label="Delete">×</button></div>`).join("")||`<p class="kdempty">Add them after each checkup.</p>`}</div>
  <div class="pair"><div class="field"><label for="kgr-ft">Height (ft)</label><input id="kgr-ft" type="number" inputmode="numeric" min="0" max="7" placeholder="4"></div><div class="field"><label for="kgr-in">(in)</label><input id="kgr-in" type="number" inputmode="decimal" min="0" max="11.9" step="0.5" placeholder="2"></div></div>
  <div class="pair"><div class="field"><label for="kgr-lb">Weight (lb)</label><input id="kgr-lb" type="number" inputmode="decimal" step="0.1" placeholder="58"></div><div class="field"><label for="kgr-d">Date</label><input id="kgr-d" type="date" value="${t}"></div></div>
  <div class="btns"><button class="action" id="kgr-s">Add</button></div>`}
 openSheet(`<h2>Health</h2>${opts("khtab",[["visits","Visits"],["sick","Sick days"],["info","Info"]],tab)}<div class="kddoc">${body}</div>`,root=>{
  bindOpts(root,(n,v)=>{if(n==="khtab")kdHealth(v)});kdBindRows(root);
  root.querySelectorAll("[data-plan]").forEach(x=>x.onclick=()=>{const d=x.dataset.due&&x.dataset.due>t?x.dataset.due:t;kdEvent(null,{kind:x.dataset.plan,title:x.dataset.plan==="doctor"?"Yearly checkup":"Dentist cleaning",date:d,who:x.dataset.plan==="doctor"?k.doctor:k.dentist})});
  const va=root.querySelector("#kv-add");if(va)va.onclick=()=>kdEvent(null,{kind:"doctor",title:"",who:k.doctor});const vr=root.querySelector("#kv-rep");if(vr)vr.onclick=kdReport;
  root.querySelectorAll("[data-sx]").forEach(x=>x.onclick=()=>{k.sick=k.sick.filter(s=>s.id!==x.dataset.sx);save();kdHealth("sick")});
  const ss=root.querySelector("#ks-s");if(ss)ss.onclick=()=>{const d=root.querySelector("#ks-d").value||t,tp=Math.round(+root.querySelector("#ks-tp").value*10)/10,tx=root.querySelector("#ks-t").value.trim();if(!kdIsD(d)){toast("Pick a date");return}
   if(root.querySelector("#ks-tp").value&&!(tp>=90&&tp<=110)){toast("Check the temperature (°F)");return}const s={id:uid(),d,t:tx,missed:root.querySelector("#ks-m").checked};if(tp)s.temp=tp;k.sick.push(s);save();kdRefresh();
   toast(tp>=104?"Saved. 104°F or higher: call his doctor now.":"Saved");kdHealth("sick")};
  const is=root.querySelector("#ki-s");if(is)is.onclick=()=>{k.allergies=root.querySelector("#ki-a").value.trim();k.meds=root.querySelector("#ki-m").value.trim();k.doctor=root.querySelector("#ki-dr").value.trim();k.dentist=root.querySelector("#ki-de").value.trim();save();toast("Saved")};
  root.querySelectorAll("[data-gx]").forEach(x=>x.onclick=()=>{k.growth=k.growth.filter(g=>g.d!==x.dataset.gx);save();kdHealth("info")});
  const gr=root.querySelector("#kgr-s");if(gr)gr.onclick=()=>{const ft=Math.round(+root.querySelector("#kgr-ft").value||0),inch=+root.querySelector("#kgr-in").value||0,lb=+root.querySelector("#kgr-lb").value||0,d=root.querySelector("#kgr-d").value||t;
   if(!(ft>0||inch>0||lb>0)){toast("Enter his height or weight");return}if(lb>400||ft>7){toast("Check the numbers");return}k.growth=k.growth.filter(g=>g.d!==d);k.growth.push({d,ft:ft||null,in:inch||null,lb:lb||null});save();toast("Added");kdHealth("info")}})}
function kdReportText(){const k=KD(),since=kdAdd(dkey(),-183),sick=k.sick.filter(s=>s.d>=since).sort((a,b)=>a.d<b.d?1:-1),notes=k.notes.filter(n=>n.for==="doctor"&&n.ts>=Date.now()-183*864e5).sort((a,b)=>b.ts-a.ts),g=[...k.growth].sort((a,b)=>a.d<b.d?1:-1)[0];
 const L=[`${kdName()}${kdAge()!==null?" · "+kdAge()+" years old":""}${k.grade?" · "+kdSub().split(" · ").find(x=>/grade|Kinder/.test(x)):""}`,"From the Op-Lock In app:"];
 if(k.allergies)L.push("• Allergies: "+k.allergies);if(k.meds)L.push("• Medicines: "+k.meds);if(g)L.push(`• Last measured ${new Date(g.d+"T12:00:00").toLocaleDateString([], {month:"short",day:"numeric",year:"numeric"})}:${g.ft||g.in?(+g.ft||0)+" ft "+(+g.in||0)+" in":""}${g.lb?" "+g.lb+" lb":""}`);
 L.push(`• Sick days in the last 6 months: ${sick.length}${sick.filter(s=>s.missed).length?` (${sick.filter(s=>s.missed).length} missed school)`:""}`);sick.slice(0,10).forEach(s=>L.push(`   – ${new Date(s.d+"T12:00:00").toLocaleDateString([], {month:"short",day:"numeric",year:"numeric"})}:${s.t||"sick"}${s.temp?" · "+s.temp+"°F":""}`));
 if(notes.length){L.push("","Things we noticed:");notes.forEach(n=>L.push(`• ${whenStr(n.ts)}: ${n.t}`))}
 if(k.qs.trim()){L.push("","Questions:");k.qs.split("\n").map(x=>x.trim()).filter(Boolean).forEach(x=>L.push("• "+x))}return L.join("\n")}
function kdReport(){const k=KD();openSheet(`<h2>Doctor report</h2><p class="desc">Last 6 months, ready to show or share.</p><pre class="kdrep">${esc(kdReportText())}</pre>
 <h3 class="rh">Questions for the doctor</h3><textarea id="kr-q" rows="3" placeholder="One question per line">${esc(k.qs)}</textarea>
 <div class="btns"><button class="action p" id="kr-sh">Copy or share</button></div><p class="hint">For keeping track only. His doctor makes the calls.</p>`,root=>{
  const qa=root.querySelector("#kr-q");qa.oninput=()=>{k.qs=qa.value;save()};
  root.querySelector("#kr-sh").onclick=async()=>{k.qs=qa.value;save();const txt=kdReportText();try{if(navigator.share){await navigator.share({title:"Doctor report",text:txt});return}}catch(e){if(e&&e.name==="AbortError")return}
   try{await navigator.clipboard.writeText(txt);toast("Report copied")}catch(e){toast("Couldn't copy on this phone")}}})}
/* ---- chores + allowance ---- */
function kdChores(){const k=KD(),t=dkey(),ws=kdWeekStart(),dn=k.cdone[t]||(k.cdone[t]={}),earned=kdEarned(),max=kdMaxPay(),paid=k.paid[ws];
 const whenStr2=c=>c.when==="daily"?"Every day":c.when==="school"?"School days":"Every "+DOW[c.dow];
 openSheet(`<h2>Chores</h2>${k.chores.some(c=>c.pay)?`<p class="desc">This week: <b>${kdMoney(earned)}</b> of ${kdMoney(max)}${paid?" · paid ✓":""}</p>`:`<p class="desc">Tick them off together. Add an amount to any chore to track an allowance.</p>`}
 <h3 class="rh">Today</h3><div class="kdsec">${k.chores.filter(c=>kdChoreDue(c,t)).map(c=>`<button class="kdrow kdvx ${dn[c.id]?"done":""}" data-cd="${c.id}"><span><b>${esc(c.t)}</b><small>${whenStr2(c)}${c.pay?" · "+kdMoney(c.pay):""}</small></span><em>${dn[c.id]?"✓":""}</em></button>`).join("")||`<p class="kdempty">${k.chores.length?"Nothing due today.":"No chores yet."}</p>`}</div>
 ${k.chores.length?`<h3 class="rh">All chores</h3><div class="kdsec">${k.chores.map(c=>`<div class="kdrow"><span><b>${esc(c.t)}</b><small>${whenStr2(c)}${c.pay?" · "+kdMoney(c.pay):""}</small></span><button class="link" data-cx="${c.id}" aria-label="Delete">×</button></div>`).join("")}</div>`:""}
 <h3 class="rh">Add a chore</h3><div class="field"><label for="kc-t">Chore</label><input id="kc-t" placeholder="Make his bed" autocomplete="off"></div>
 <div class="field"><label>How often</label>${opts("kcw",[["daily","Every day"],["school","School days"],["weekly","Once a week"]],"daily")}</div>
 <div class="field" id="kc-dw" hidden><label>Which day</label>${opts("kcd",DOW.map((d,i)=>[String(i),d]),"6")}</div>
 <div class="field"><label for="kc-p">Pays ($, optional)</label><input id="kc-p" type="number" inputmode="decimal" min="0" step="0.25" placeholder="0"></div>
 <div class="btns"><button class="action p" id="kc-s">Add chore</button>${k.chores.some(c=>c.pay)?`<button class="action" id="kc-pay">${paid?"Mark not paid":"Mark this week paid"}</button>`:""}</div>`,root=>{
  bindOpts(root,(n,v)=>{if(n==="kcw")root.querySelector("#kc-dw").hidden=v!=="weekly"});
  root.querySelectorAll("[data-cd]").forEach(x=>x.onclick=()=>{const id=x.dataset.cd;if(dn[id])delete dn[id];else{dn[id]=1;addXP(2,x)}for(const d in k.cdone)if(daysBetween(d,t)>120)delete k.cdone[d];save();kdRefresh();kdChores()});
  root.querySelectorAll("[data-cx]").forEach(x=>x.onclick=()=>{k.chores=k.chores.filter(c=>c.id!==x.dataset.cx);save();kdRefresh();kdChores()});
  root.querySelector("#kc-s").onclick=()=>{const v=root.querySelector("#kc-t").value.trim();if(!v){toast("Name the chore");return}const p=Math.max(0,Math.min(100,+root.querySelector("#kc-p").value||0));
   k.chores.push({id:uid(),t:v,when:optVal(root,"kcw")||"daily",dow:+(optVal(root,"kcd")||6),pay:Math.round(p*100)/100});save();kdRefresh();toast("Chore added");kdChores()};
  const py=root.querySelector("#kc-pay");if(py)py.onclick=()=>{if(k.paid[ws])delete k.paid[ws];else k.paid[ws]=1;save();kdChores()}})}
/* ---- contacts ---- */
function kdContacts(){const k=KD();
 openSheet(`<h2>Contacts</h2><div class="kdsec">${k.contacts.map(c=>`<div class="kdrow"><span><b>${esc(c.name)}</b><small>${esc([c.role,c.phone,c.email].filter(Boolean).join(" · "))}</small></span><span class="kdacts">${c.phone?`<a class="pk" href="tel:${esc(c.phone.replace(/[^\d+]/g,""))}">Call</a>`:""}${c.email?`<a class="pk" href="mailto:${esc(c.email)}">Email</a>`:""}<button class="link" data-cx="${c.id}" aria-label="Delete">×</button></span></div>`).join("")||`<p class="kdempty">His teacher, the school office, coaches, the doctor and anyone who picks him up.</p>`}</div>
 <h3 class="rh">Add a contact</h3><div class="pair"><div class="field"><label for="kn-n">Name</label><input id="kn-n" placeholder="Ms. Rivera" autocomplete="off"></div><div class="field"><label for="kn-r">Who they are</label><input id="kn-r" placeholder="3rd grade teacher" autocomplete="off"></div></div>
 <div class="pair"><div class="field"><label for="kn-p">Phone</label><input id="kn-p" type="tel" autocomplete="off"></div><div class="field"><label for="kn-e">Email</label><input id="kn-e" type="email" autocomplete="off" autocapitalize="off"></div></div>
 <div class="btns"><button class="action p" id="kn-s">Add</button></div>`,root=>{
  root.querySelectorAll("[data-cx]").forEach(x=>x.onclick=()=>{if(!x.dataset.sure){x.dataset.sure=1;x.textContent="Delete?";return}k.contacts=k.contacts.filter(c=>c.id!==x.dataset.cx);save();kdContacts()});
  root.querySelector("#kn-s").onclick=()=>{const n=root.querySelector("#kn-n").value.trim();if(!n){toast("Add a name");return}k.contacts.push({id:uid(),name:n,role:root.querySelector("#kn-r").value.trim(),phone:root.querySelector("#kn-p").value.trim(),email:root.querySelector("#kn-e").value.trim()});save();toast("Contact added");kdContacts()}})}
/* ---- notes (for the doctor, the teacher, or just to remember) ---- */
function kdNote(){const k=KD(),L=[...k.notes].sort((a,b)=>b.ts-a.ts).slice(0,15);
 openSheet(`<h2>Add a note</h2>${opts("knf",[["doctor","For the doctor","🩺"],["teacher","For the teacher","🏫"],["other","Just a note","📝"]],"other")}
 <div class="field"><label for="kno-t">Note</label><textarea id="kno-t" rows="3" placeholder="Said his stomach hurts before school again"></textarea></div>
 <div class="btns"><button class="action p" id="kno-s">Save note</button></div>
 ${L.length?`<h3 class="rh">Recent notes</h3><div class="kdsec">${L.map(n=>`<div class="kdrow"><span><b>${esc(n.t)}</b><small>${whenStr(n.ts)} · ${n.for==="doctor"?"for the doctor":n.for==="teacher"?"for the teacher":"note"}</small></span><button class="link" data-nx="${n.id}" aria-label="Delete">×</button></div>`).join("")}</div>`:""}`,root=>{bindOpts(root);
  root.querySelector("#kno-s").onclick=()=>{const t=root.querySelector("#kno-t").value.trim();if(!t){toast("Write the note");return}k.notes.push({id:uid(),ts:Date.now(),t,for:optVal(root,"knf")||"other"});if(k.notes.length>300)k.notes=k.notes.slice(-300);save();toast("Note saved");kdNote()};
  root.querySelectorAll("[data-nx]").forEach(x=>x.onclick=()=>{k.notes=k.notes.filter(n=>n.id!==x.dataset.nx);save();kdNote()})})}
/* ---- his details ---- */
function kdSettings(){const k=KD(),P=k.pickup,hm=P.time&&tmin(P.time)<1440?String(Math.floor(tmin(P.time)/60)).padStart(2,"0")+":"+String(tmin(P.time)%60).padStart(2,"0"):"";
 openSheet(`<h2>His details</h2><div class="pair"><div class="field"><label for="kz-n">His name</label><input id="kz-n" value="${esc(k.name)}" placeholder="Your son" autocomplete="off"></div><div class="field"><label for="kz-b">Birthday</label><input id="kz-b" type="date" value="${esc(k.birth)}"></div></div>
 <div class="field"><label>Grade</label>${opts("kzg",KD_GRADES.map(g=>[g,g]),k.grade)}</div>
 <div class="pair"><div class="field"><label for="kz-t">Teacher</label><input id="kz-t" value="${esc(k.teacher)}" placeholder="Ms. Rivera" autocomplete="off"></div><div class="field"><label for="kz-s">School</label><input id="kz-s" value="${esc(k.school)}" autocomplete="off"></div></div>
 <h3 class="rh">Pickup</h3><div class="pair"><div class="field"><label for="kz-pt">Time</label><input id="kz-pt" type="time" value="${hm}"></div><div class="field"><label for="kz-pp">Where</label><input id="kz-pp" value="${esc(P.place)}" placeholder="Front gate" autocomplete="off"></div></div>
 <div class="field"><label>School days</label><div class="kddays7">${DOW.map((d,i)=>`<button type="button" data-sd="${i}" class="${P.days.includes(i)?"on":""}">${d}</button>`).join("")}</div></div>
 <label class="kdchk"><input type="checkbox" id="kz-r" ${P.remind?"checked":""}> Remind me 20 minutes before pickup</label>
 <div class="btns"><button class="action p" id="kz-save">Save</button></div>`,root=>{bindOpts(root);const days=new Set(P.days);
  root.querySelectorAll("[data-sd]").forEach(x=>x.onclick=()=>{const i=+x.dataset.sd;if(days.has(i))days.delete(i);else days.add(i);x.classList.toggle("on",days.has(i))});
  root.querySelector("#kz-save").onclick=()=>{k.name=root.querySelector("#kz-n").value.trim();const b=root.querySelector("#kz-b").value;k.birth=kdIsD(b)?b:"";k.grade=optVal(root,"kzg")||"";k.teacher=root.querySelector("#kz-t").value.trim();k.school=root.querySelector("#kz-s").value.trim();
   const pt=root.querySelector("#kz-pt").value;P.time=pt?fmtMin(+pt.slice(0,2)*60+ +pt.slice(3,5)):"";P.place=root.querySelector("#kz-pp").value.trim();P.days=[...days].sort();P.remind=root.querySelector("#kz-r").checked;
   save();if(typeof scheduleSoon==="function")scheduleSoon();closeSheet();kdRefresh();toast("Saved")}})}
/* ---- on Today ---- */
function renderKidToday(){const el=$("kidtoday");if(!el||typeof S==="undefined")return;const k=KD(),t=dkey(),tm=kdTomorrow(),P=k.pickup,rows=[],now=new Date(),nm=now.getHours()*60+now.getMinutes();
 if(kdSchoolDay(t)&&P.time&&nm<=tmin(P.time)+45)rows.push(["pick","🚸",`Pickup · ${P.time}`,[P.place,...kdOn(t).filter(e=>e.kind==="activity").map(e=>e.title+(e.time?" at "+e.time:""))].filter(Boolean).join(" · ")||"Tap for his day"]);
 kdOn(t).filter(e=>e.kind!=="off"&&!e.done&&(!e.time||tmin(e.time)+90>=nm)).forEach(e=>rows.push(["ev:"+e.id,(KD_EVK.find(x=>x[0]===e.kind)||KD_EVK[5])[2],`${e.title}${e.time?" · "+e.time:""}`,e.who||e.note||"Today"]));
 kdOn(tm).filter(e=>(e.kind==="doctor"||e.kind==="dentist"||e.kind==="off")&&!e.done).forEach(e=>rows.push(["ev:"+e.id,(KD_EVK.find(x=>x[0]===e.kind)||KD_EVK[5])[2],`${e.kind==="off"?"No school tomorrow":e.title+" tomorrow"}${e.time?" · "+e.time:""}`,e.kind==="off"?e.title:e.who||"Reminder tonight"]));
 const d=kdDue(tm),o=kdOver();if(d.length||o.length)rows.push(["due","📚",d.length?`${d.length} thing${d.length===1?"":"s"} due tomorrow`:`${o.length} past due`,[...o,...d].slice(0,3).map(h=>h.t).join(" · ")]);
 if(!rows.length&&!k.name&&!k.grade){el.innerHTML="";return}
 el.innerHTML=rows.map(([a,i,ti,s])=>`<button class="kdtd" data-kt="${a}"><i>${i}</i><span><b>${esc(ti)}</b><small>${esc(s)}</small></span></button>`).join("")+`<button class="kdtd more" data-kt="page"><span><b>Open ${esc(kdName())}'s page</b></span><em>›</em></button>`;
 el.querySelectorAll("[data-kt]").forEach(x=>x.onclick=()=>{const a=x.dataset.kt;if(a==="pick")kdDay(t);else if(a==="due")kdDay(tm);else if(a.startsWith("ev:")){const id=a.slice(3),e=k.events.find(y=>y.id===id);if(e)kdEvent(id,null,kdOn(t).includes(e)?t:tm)}else go("kid")})}
/* ---- reminders (Android app) ---- */
function kidNotifs(now){const k=KD(),out=[],at=(day,m)=>{const d=new Date(day+"T00:00:00");d.setMinutes(m);return d};
 for(let i=0;i<4;i++){const day=kdAdd(dkey(),i);
  if(k.pickup.remind&&k.pickup.time&&kdSchoolDay(day)){const a=at(day,tmin(k.pickup.time)-20);if(+a>now)out.push({id:nid("kpick"+day),title:"🚸 Pickup at "+k.pickup.time,body:k.pickup.place||"Time to head out.",schedule:{at:a,allowWhileIdle:true},channelId:"tasks",extra:{kind:"kid"}})}
  for(const e of kdOn(day)){if(e.done||e.kind==="off")continue;if(e.time){const a=at(day,tmin(e.time)-60);if(+a>now)out.push({id:nid(e.id+day+"h"),title:"In 1 hour: "+e.title,body:[e.time,e.who,e.note].filter(Boolean).join(" · "),schedule:{at:a,allowWhileIdle:true},channelId:"tasks",extra:{kind:"kid"}})}
   if(e.kind==="doctor"||e.kind==="dentist"){const a=at(kdAdd(day,-1),19*60);if(+a>now)out.push({id:nid(e.id+day+"e"),title:"Tomorrow: "+e.title,body:(e.time?e.time+". ":"")+"Questions go in the doctor report.",schedule:{at:a,allowWhileIdle:true},channelId:"tasks",extra:{kind:"kid"}})}}
  const tests=k.hw.filter(h=>!h.done&&h.type==="test"&&h.due===kdAdd(day,1));if(tests.length){const a=at(day,18*60+30);if(+a>now)out.push({id:nid("ktest"+day),title:"📝 Test tomorrow",body:tests.map(h=>h.t).join(", ")+". A little practice tonight.",schedule:{at:a,allowWhileIdle:true},channelId:"tasks",extra:{kind:"kid"}})}}
 return out}
/* ---- More sheet + Home card ---- */
function kidSub(){const n=kdDue(kdTomorrow()).length;return n?`<em>${n}</em> due tomorrow`:"All caught up"}
const KID_CARD={pal:4,go:["kid"],k:()=>kdName(),s:()=>kdSub(),
 h:()=>{const n=kdDue(kdTomorrow()).length,o=kdOver().length;return o?`${o} assignment${o===1?"":"s"} past due`:n?`${n} thing${n===1?"":"s"} due tomorrow`:"Homework all caught up"},
 i:()=>{for(let i=0;i<14;i++){const d=kdAdd(dkey(),i),e=kdOn(d).find(x=>!x.done);if(e)return`Next: ${e.title}, ${kdDayStr(d).toLowerCase()}${e.time?" at "+e.time:""}.`}return"School, health, chores and contacts for him, all in one place."},
 f:()=>[["Due",kdDue(kdTomorrow()).length],["Reading",kdReadStreak()+" days"],["Chores",KD().chores.some(c=>c.pay)?kdMoney(kdEarned()):KD().chores.length]],b:()=>"Open his page"};
