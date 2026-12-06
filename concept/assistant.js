/* ✨ Ask: a private assistant that runs on this phone (James edition).
   A small AI model (Llama 3.2 1B, via WebLLM + WebGPU) is downloaded once and kept on the device, so after that it
   works offline and nothing you type leaves the phone. It reads today's tasks, water and streak, and only SUGGESTS
   changes: you tick the ones you want and tap Apply. It can add, move, finish or rename tasks; nothing else. */
(function(){
const LIB="https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.89/lib/index.js";
const MODELS={f16:{id:"Llama-3.2-1B-Instruct-q4f16_1-MLC",size:"0.9 GB"},f32:{id:"Llama-3.2-1B-Instruct-q4f32_1-MLC",size:"1.1 GB"}};
let WL=null,eng=null,M=null,busy=false,chat=[],pend=null,map=[];
const box=document.createElement("div");box.id="ai";box.hidden=true;box.setAttribute("role","dialog");box.setAttribute("aria-label","Ask, your assistant");document.body.appendChild(box);
const lib=async()=>WL||(WL=await import(LIB));
if(/^(127\.0\.0\.1|localhost)$/.test(location.hostname))window.__ask={get eng(){return eng},ctx:()=>ctx(),local:t=>{ctx();return local(t)},quick:t=>{ctx();const q=quick(t);return q?clean(q,t).map(x=>x.txt.replace(/<[^>]+>/g,"")):null}}; // local testing only
const fmt=m=>{let h=Math.floor(m/60),mm=m%60;const ap=h>=12?"PM":"AM";h=h%12||12;return `${h}:${String(mm).padStart(2,"0")} ${ap}`};
// times: "6", "6pm", "6:30 p.m." → "6:30 PM". With no AM/PM, the user's words decide (tonight/evening → PM,
// morning → AM), otherwise the next time that hour comes round today.
const normT=(t,u="")=>{if(!t)return"";let s=String(t).trim().toLowerCase().replace(/\s+/g," ").replace(/(\d)\s*([ap])\.?\s*m\.?$/i,"$1 $2m");
 if(/^noon$/.test(s))s="12 pm";if(/^midnight$/.test(s))s="12 am";
 if(!/[ap]m$/.test(s)&&/^\d{1,2}(:\d{2})?$/.test(s)){const h=+s.split(":")[0];if(h>=1&&h<=12){const pm=/\b(tonight|evening|night|afternoon|after work|pm|p\.m\.)\b/i.test(u),am=/\b(morning|am|a\.m\.)\b/i.test(u),nowH=new Date().getHours();
  s+=pm&&!am?" pm":am&&!pm?" am":(h===12?" pm":nowH>=h?" pm":" am")}}
 const m=tmin(s);return m<9998?fmt(m):null};
// Quick commands that don't need the AI (instant and exact on any phone): move/add/done/rename.
const STOP=new Set(["the","my","a","an","to","at","for","and","today","tonight","task","please","this","that"]);
const SYN={gym:"workout",exercise:"workout",lift:"workout",lifting:"workout",training:"workout",run:"workout",read:"reading",lunch:"meal",dinner:"meal",food:"meal",eat:"meal",weigh:"weigh-in",weight:"weigh-in",sun:"sunlight",trades:"trade",trading:"trade",market:"market",markets:"market"};
function matchTask(q,time){const words=String(q).toLowerCase().replace(/[^a-z0-9 ]/g," ").split(" ").filter(w=>w.length>1&&!STOP.has(w)).map(w=>SYN[w]||w);if(!words.length)return -1;
 // score: share of your words in the title, a bonus when they appear together as a phrase, then the shorter title,
 // then (for moves) the task whose time is closest to the new time
 const phrase=words.join(" "),tm=time?tmin(time):null;let best=-1,bk=null;
 map.forEach((t,i)=>{const n=t.t.toLowerCase();const s=words.filter(w=>n.includes(w)).length/words.length;if(s<.5)return;
  const k=[s+(n.includes(phrase)?.5:0)+(n===phrase?1:0),-(tm!=null&&t.time?Math.abs(tmin(t.time)-tm):0),-n.length];
  if(!bk||k[0]>bk[0]||(k[0]===bk[0]&&(k[1]>bk[1]||(k[1]===bk[1]&&k[2]>bk[2])))){best=i;bk=k}});return best}
function matchAll(q){const i=matchTask(q);if(i<0)return[];const words=String(q).toLowerCase().replace(/[^a-z0-9 ]/g," ").split(" ").filter(w=>w.length>1&&!STOP.has(w)).map(w=>SYN[w]||w);
 return map.filter(t=>words.every(w=>t.t.toLowerCase().includes(w)))}
function quick(text){if(/\b(tomorrow|tonight's? not|next week|monday|tuesday|wednesday|thursday|friday|saturday|sunday|every day|daily|weekly)\b/i.test(text)&&!/\btoday\b/i.test(text))return null;const out=[],T="(\\d{1,2}(?::\\d{2})?\\s*(?:[ap]\\.?\\s*m\\.?)?|noon|midnight)";
 for(let p of text.split(/\s*(?:,|;|\band then\b|\bthen\b|\band\b)\s*/i)){p=p.trim().replace(/[.!?]+$/,"").replace(/^(please|can you|could you|i want to|i'd like to|let's)\s+/i,"");if(!p)continue;let m;
  p=p.replace(/^remind me to\s+/i,"add ").replace(/^(i need to|i have to|i gotta|i should)\s+/i,"add ");
  if(m=/^(?:log|add|drank|i drank|had|i had)\s+(\d{2,4})\s*(?:ml|mls|milliliters?)\b/i.exec(p)||(/^(?:log|add)\s+(?:a\s+)?water$/i.test(p)&&[0,String(W().step)])){const ml=+m[1];if(ml<50||ml>3000)return null;out.push({op:"water",ml});continue}
  if(m=new RegExp(`^(?:move|push|change|reschedule|shift|set)\\s+(.+?)\\s+(?:to|at|until)\\s+${T}(?:\\s+(?:tonight|today|this evening))?$`,"i").exec(p)){const time=normT(m[2],text),i=matchTask(m[1],time);if(i<0||!time)return null;out.push({op:"move",task:"T"+(i+1),time})}
  else if(m=new RegExp(`^(?:add|schedule|put|create|new task)\\s+(?:a\\s+|an\\s+)?(.+?)(?:\\s+(?:at|for|by)\\s+${T})?(?:\\s+(?:tonight|today|this evening|to my list|to today))?$`,"i").exec(p)){const title=m[1].replace(/^(task|reminder)\s+(to\s+)?/i,"").trim();if(!title)return null;out.push({op:"add",title:title[0].toUpperCase()+title.slice(1),time:m[2]?normT(m[2],text):""})}
  else if(m=/^(?:mark|check off|tick off|finish|finished|complete|completed|i did|i finished|i've done|done with)\s+(?:my\s+|the\s+)?(.+?)(?:\s+(?:as\s+)?(?:done|complete|finished))?$/i.exec(p)){const i=matchTask(m[1]);if(i<0)return null;out.push({op:"done",task:"T"+(i+1)})}
  else if(m=/^(?:delete|remove|cancel|drop|skip|get rid of)\s+(?:my\s+|the\s+)?(.+?)(?:\s+(?:today|for today|from today|from my list))?$/i.exec(p)){const i=matchTask(m[1]);if(i<0||map[i].rep)return null;out.push({op:"remove",task:"T"+(i+1)})}
  else if(m=/^rename\s+(.+?)\s+to\s+(.+)$/i.exec(p)){const i=matchTask(m[1]);if(i<0)return null;out.push({op:"rename",task:"T"+(i+1),title:m[2][0].toUpperCase()+m[2].slice(1)})}
  else return null}
 return out.length?out:null}

function shell(sub,body,foot=""){box.innerHTML=`<div class="ai-bar"><button class="ai-x" aria-label="Close">✕</button><div class="ai-t"><b>Ask</b><small>${sub}</small></div></div><div class="ai-body">${body}</div>${foot}`;
 box.querySelector(".ai-x").onclick=closeAsk}
const OFF=`<span class="ai-off"><i></i>Offline · on this phone</span>`;
function closeAsk(){box.hidden=true;document.body.classList.remove("ai-open");if(typeof layerClosed==="function")try{layerClosed("ai")}catch(e){}}
function info(title,text,btn,fn){shell("Not available",`<div class="ai-setup"><div class="ai-orb dim"></div><h2>${title}</h2><p>${text}</p>${btn?`<button class="ai-big">${btn}</button>`:""}</div>`);if(btn)box.querySelector(".ai-big").onclick=fn}

window.openAsk=async function(){box.hidden=false;document.body.classList.add("ai-open");if(typeof layerOpen==="function")try{layerOpen("ai",closeAsk)}catch(e){}
 if(eng)return drawChat();
 shell("Checking this phone…",`<div class="ai-setup"><div class="ai-orb pulse"></div><p>Checking that this phone can run it…</p></div>`);
 if(!navigator.gpu)return info("This browser can't run it yet",/iPhone|iPad/.test(navigator.userAgent)?"Ask needs iOS 26 or newer. Update in Settings → General → Software Update, then open Op-Lock In from your Home Screen again.":/Android/.test(navigator.userAgent)?"Open Op-Lock In in Chrome to use Ask. This window can't run AI models.":"Ask needs a browser with WebGPU, like a recent Chrome, Edge or Safari.");
 let a=null;try{a=await navigator.gpu.requestAdapter()}catch(e){}
 if(!a)return info("This phone can't run it","The phone's graphics chip isn't available to the app, so the assistant can't start here.");
 M=a.features.has("shader-f16")?MODELS.f16:MODELS.f32;
 try{await lib()}catch(e){return info("Connect once to set up","The first setup needs internet. After that, Ask works offline.","Try again",openAsk)}
 let have=false;try{have=await WL.hasModelInCache(M.id)}catch(e){}
 if(have)return start(false);
 shell("Not set up yet",`<div class="ai-setup"><div class="ai-orb"></div><h2>Your private assistant</h2><p>It runs on this phone, so it works without internet and your schedule never leaves the phone.</p>
  <div class="ai-facts"><div><span>Download</span><b>${M.size}, once</b></div><div><span>Use</span><b>Wi‑Fi</b></div><div><span>Works offline</span><b>Yes</b></div><div><span>Sends your data anywhere</span><b>Never</b></div></div>
  <button class="ai-big" id="ai-dl">Download</button><p class="ai-small">It can only suggest changes to your tasks. You confirm each one.</p></div>`);
 $("ai-dl").onclick=()=>start(true)};

async function start(first){shell(first?"Downloading…":"Waking up…",`<div class="ai-setup"><div class="ai-orb pulse"></div><h2>${first?"Downloading":"Waking up"}</h2><div class="ai-prog"><i id="ai-pi"></i></div><p id="ai-pt">${first?"Starting…":"Loading from this phone…"}</p>${first?`<p class="ai-small">Keep the app open. You can come back to it if it stops; it picks up where it left off.</p>`:""}</div>`);
 if(first)try{navigator.storage&&navigator.storage.persist&&await navigator.storage.persist()}catch(e){}
 try{eng=await WL.CreateMLCEngine(M.id,{initProgressCallback:p=>{const i=$("ai-pi"),t=$("ai-pt");if(i)i.style.width=Math.round((p.progress||0)*100)+"%";if(t)t.textContent=first&&p.progress<1?`${Math.round((p.progress||0)*100)}% · ${M.size}`:"Getting ready…"}})}
 catch(e){eng=null;return info(first?"The download stopped":"It couldn't start",(first?"Check your connection and try again. ":"")+"Details: "+esc(String(e&&e.message||e).slice(0,140)),"Try again",openAsk)}
 if(first)toast("✨ Ask is installed. It works offline now");drawChat()}

function ctx(){const k=dkey(),dd=S.days[k]||{done:{}},tl=tasksFor(k);map=tl;const now=new Date();
 const lines=tl.map((t,i)=>`T${i+1} ${t.t}${t.time?" "+t.time:""}${dd.done[t.id]?" (done)":""}`).join("\n");
 let water="";try{water=`Water: ${fmtL(waterToday())} of ${fmtL(W().goal)}.`}catch(e){}
 return `Now: ${now.toLocaleDateString([], {weekday:"long",month:"long",day:"numeric"})}, ${fmt(now.getHours()*60+now.getMinutes())}.\nStreak: ${streak()} days. ${tl.filter(t=>dd.done[t.id]).length} of ${tl.length} tasks done. ${water}\nToday's tasks:\n${lines||"(none)"}`}
function clean(ch,u=""){const nT=t=>normT(t,u);const k=dkey(),dd=S.days[k]||{done:{}},out=[];
 const byName=s=>{s=String(s||"").toLowerCase().trim();if(!s)return null;return map.find(t=>t.t.toLowerCase()===s)||map.find(t=>t.t.toLowerCase().includes(s))||map.find(t=>s.includes(t.t.toLowerCase()))||null};
 const seen=new Set();
 for(const c of (Array.isArray(ch)?ch:[]).slice(0,8)){const key=JSON.stringify(c);if(seen.has(key))continue;seen.add(key);
  if(c.op==="water"){out.push({op:"water",ml:c.ml,on:true,ic:"💧",txt:`Log water: <em>+${c.ml} ml</em>`});continue}
  const num=/^\s*T?\s*(\d+)\s*$/i.exec(String(c.task||"")),t=c.task?(num?map[+num[1]-1]:byName(c.task)):null;
  if(c.op==="add"){const title=String(c.title||"").replace(/\s+(at|@)\s+\d{1,2}(:\d{2})?\s*([ap]\.?m\.?)?\s*$/i,"").replace(/\s+(tonight|today)$/i,"").trim().slice(0,80),time=nT(c.time);
   if(title&&map.some(x=>x.t.toLowerCase()===title.toLowerCase()&&(!time||x.time===time)))continue;if(!title||time===null)continue;out.push({op:"add",title,time,on:true,ic:"＋",txt:`New: ${esc(title)}${time?` · <em>${time}</em>`:""}`})}
  else if(c.op==="move"&&t){const time=nT(c.time);if(!time||time===t.time)continue;out.push({op:"move",id:t.id,rep:t.rep,time,on:true,ic:"🕑",txt:`${esc(t.t)} ${t.time?`<s>${esc(t.time)}</s> `:""}→ <em>${time}</em>${t.rep?` <small>(from now on)</small>`:""}`})}
  else if(c.op==="remove"&&t&&!t.rep)out.push({op:"remove",id:t.id,on:true,ic:"✕",txt:`Remove from today: ${esc(t.t)}`});
  else if(c.op==="done"&&t&&!dd.done[t.id])out.push({op:"done",id:t.id,on:true,ic:"✓",txt:`Mark done: ${esc(t.t)}`});
  else if(c.op==="rename"&&t){const title=String(c.title||"").trim().slice(0,80);if(!title||title===t.t)continue;out.push({op:"rename",id:t.id,title,on:true,ic:"✎",txt:`<s>${esc(t.t)}</s> → <em>${esc(title)}</em>`})}}
 return out}

function apply(list){const k=dkey(),dd=dayData(k),find=id=>S.routine.find(x=>x.id===id)||(dd.extra||[]).find(x=>x.id===id);let n=0;
 for(const c of list){if(!c.on)continue;
  if(c.op==="water"){try{addWater(c.ml);n++}catch(e){}continue}
  if(c.op==="remove"){const b=(dd.extra||[]).length;dd.extra=(dd.extra||[]).filter(x=>x.id!==c.id);delete dd.done[c.id];if(dd.extra.length<b)n++;continue}
  if(c.op==="add"){(dd.extra=dd.extra||[]).push({id:uid(),t:c.title,time:c.time||"",g:"Anytime"});n++}
  else if(c.op==="move"){const t=find(c.id);if(t){t.time=c.time;n++}}
  else if(c.op==="rename"){const t=find(c.id);if(t){t.t=c.title;n++}}
  else if(c.op==="done"&&!dd.done[c.id]){toggleTask(c.id,null,k);n++}}
 dd.complete=isComplete(k);save();try{renderToday();renderWeek();renderCards();scheduleSoon()}catch(e){}return n}

function drawChat(){shell(OFF,`<div class="ai-chat" id="ai-c"></div>`,`<div class="ai-chips"><button data-p="Plan the rest of my day">Plan my day</button><button data-p="What should I do next?">What's next?</button><button data-p="How is my day going?">How's today going?</button></div>
 <form class="ai-in" id="ai-f"><input id="ai-q" autocomplete="off" enterkeyhint="send" placeholder="Ask about your day…" aria-label="Ask about your day"><button class="ai-go" aria-label="Send">↑</button></form>
 <button class="ai-rm" id="ai-rm">Remove Ask from this phone</button>`);
 paint();
 $("ai-f").onsubmit=e=>{e.preventDefault();const v=$("ai-q").value.trim();if(v){$("ai-q").value="";send(v)}};
 box.querySelectorAll("[data-p]").forEach(b=>b.onclick=()=>send(b.dataset.p));
 $("ai-rm").onclick=async()=>{const b=$("ai-rm");if(!b.dataset.sure){b.dataset.sure=1;b.textContent=`Tap again to remove it (frees ${M.size})`;return}
  try{if(eng){await eng.unload();eng=null}await WL.deleteModelAllInfoInCache(M.id);chat=[];closeAsk();toast("Ask removed from this phone")}catch(e){toast("Couldn't remove it right now")}}}

function paint(){const c=$("ai-c");if(!c)return;
 c.innerHTML=(chat.length?"":`<div class="ai-m ai">Hi! I can plan your day, move or add tasks, and tell you what's next. Ask me anything about today.</div>`)+
  chat.map((m,i)=>m.who==="me"?`<div class="ai-m me">${esc(m.text)}</div>`:`<div class="ai-m ai" data-i="${i}">${esc(m.text)}</div>${m.changes&&m.changes.length?plan(m,i):""}`).join("")+
  (busy?`<div class="ai-m ai ai-dots"><i></i><i></i><i></i></div>`:"");
 c.querySelectorAll("[data-tg]").forEach(b=>b.onclick=()=>{const [i,j]=b.dataset.tg.split(":").map(Number);const ch=chat[i].changes[j];ch.on=!ch.on;paint()});
 c.querySelectorAll("[data-ap]").forEach(b=>b.onclick=()=>{const m=chat[+b.dataset.ap];const n=apply(m.changes);m.state=n?`Applied ${n} change${n===1?"":"s"}`:"Nothing to apply";paint();toast(m.state)});
 c.querySelectorAll("[data-no]").forEach(b=>b.onclick=()=>{chat[+b.dataset.no].state="Skipped";paint()});
 c.scrollTop=c.scrollHeight}
function plan(m,i){const on=m.changes.filter(x=>x.on).length;
 return `<div class="ai-plan"><div class="ai-h">${m.changes.length} change${m.changes.length===1?"":"s"}</div>${m.changes.map((x,j)=>`<button class="ai-ch" ${m.state?"disabled":""} data-tg="${i}:${j}"><span class="ic">${x.ic}</span><span class="w">${x.txt}</span><span class="tg ${x.on?"on":""}">${x.on?"✓":""}</span></button>`).join("")}
  ${m.state?`<div class="ai-st">${esc(m.state)}</div>`:`<div class="ai-pb"><button data-no="${i}">Not now</button><button class="y" data-ap="${i}" ${on?"":"disabled"}>Apply ${on} change${on===1?"":"s"}</button></div>`}</div>`}

// The three everyday questions are answered straight from the task list: instant and always right.
function local(text){const s=text.toLowerCase(),k=dkey(),dd=S.days[k]||{done:{}},tl=tasksFor(k),open=tl.filter(t=>!dd.done[t.id]),now=new Date(),nm=now.getHours()*60+now.getMinutes();
 const timed=open.filter(t=>t.time&&tmin(t.time)<9998).sort((a,b)=>tmin(a.time)-tmin(b.time)),ahead=timed.filter(t=>tmin(t.time)>=nm-30),late=timed.filter(t=>tmin(t.time)<nm-30),loose=open.filter(t=>!t.time||tmin(t.time)>=9998);
 const q=s.replace(/[?!.]+$/,"").trim();let m;
 if(/^(hi|hey|hello|yo|sup|hiya|good (morning|afternoon|evening))\b/.test(q)&&q.split(" ").length<=6)return"Hey! Ask me to plan your day, what's next, or to move, add or finish a task.";
 if(/^(thanks|thank you|thx|ty|cool|ok|okay|great|nice|perfect|awesome|got it)\b/.test(q)&&q.split(" ").length<=4)return"Anytime.";
 if(/\b(tomorrow|next week|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/.test(q)&&/\b(add|move|remind|schedule|put|plan|set)\b/.test(q)&&!/\btoday\b/.test(q))return"I can only change today's list for now. For another day, add it in Today and set it to repeat weekly, or ask me on the day.";
 if(m=/^(?:delete|remove|cancel|drop|skip|get rid of)\s+(?:my\s+|the\s+)?(.+?)(?:\s+(?:today|for today|from today|from my list))?$/.exec(q)){const i=matchTask(m[1]);if(i<0)return`I couldn't find a task called "${m[1]}" today.`;const t=map[i];
  if(t.rep){if(/^skip/.test(q))return t.optional?`"${t.t}" is optional, so just leave it today. It won't affect your streak.`:`To skip "${t.t}" today, just leave it unticked. Heads up: your streak needs every non-optional task done.`;
   return`"${t.t}" is part of your routine, so I won't delete it from here. To change or remove it, tap ✎ next to it in Today.`}return null}
 if(m=/^(?:what time is|when is|when's|when do i(?: have| do)?|what time do i(?: have| do)?)\s+(?:my\s+|the\s+)?(.+?)$/.exec(q)){const all=matchAll(m[1]),i=matchTask(m[1]);if(i<0)return`I don't see "${m[1]}" on today's list.`;
  const say=t=>t.time?`${t.t} is at ${t.time}${dd.done[t.id]?" (done)":""}`:`${t.t} has no set time`;
  return(all.length>1&&all.length<=4?all.map(say).join(". "):say(map[i]))+"."}
 if(/how much water|water (today|so far)|my water|drunk enough|drank (today|so far)/.test(q)){try{const left=W().goal-waterToday();return`You've had ${fmtL(waterToday())} of ${fmtL(W().goal)} today.${left>0?` ${fmtL(left)} to go.`:" Goal reached!"}`}catch(e){return null}}
 if(/\bstreak\b/.test(q))return`Your streak is ${streak()} day${streak()===1?"":"s"}${S.best?` (best ever: ${Math.max(S.best,streak())})`:""}. Clear today's list to ${streak()?"keep it going":"start one"}.`;
 if(/what did i miss|did i miss|missed|overdue|behind on/.test(q)){if(!late.length)return"Nothing overdue. You're on schedule.";return`Still open from earlier today (${late.length}): ${late.slice(0,5).map(t=>`${t.t} (${t.time})`).join(", ")}${late.length>5?` and ${late.length-5} more`:""}.`}
 if(/\bplan\b|rest of (my|the) day|schedule (for )?today|what'?s left|what do i (have|got) left|left (to do|today)|on my (schedule|list|plate)|my schedule|what'?s today look/.test(q)){if(!open.length)return"Everything's done for today. Nice work.";
  let r=ahead.length?"Here's the rest of your day:\n"+ahead.slice(0,6).map(t=>`${t.time}  ${t.t}`).join("\n"):"No more timed tasks today.";
  if(ahead.length>6)r+=`\n…and ${ahead.length-6} more after that.`;if(loose.length)r+=`\nAny time: ${loose.slice(0,3).map(t=>t.t).join(", ")}${loose.length>3?` and ${loose.length-3} more`:""}.`;
  if(late.length)r+=`\nStill open from earlier: ${late.length} task${late.length===1?"":"s"}${late.length<=2?` (${late.map(t=>t.t).join(", ")})`:""}.`;return r}
 if(/what('?s| is| should i do)? ?next|next (task|up)|what now/.test(s)){const n=ahead[0]||late[0]||loose[0];if(!n)return"Nothing left today. Enjoy the rest of it.";
  return `Next up: ${n.t}${n.time?` at ${n.time}`:""}.${ahead[1]?` After that, ${ahead[1].t} at ${ahead[1].time}.`:""}`}
 if(/how('?s| is| am i doing| did i do)|going so far|my progress|today going|on track/.test(q)){const d=tl.length-open.length;let w="";try{w=` Water: ${fmtL(waterToday())} of ${fmtL(W().goal)}.`}catch(e){}
  return `You've done ${d} of ${tl.length} tasks.${w} Streak: ${streak()} day${streak()===1?"":"s"}.${open.length?` ${open.length} to go${ahead[0]?`, next is ${ahead[0].t} at ${ahead[0].time}`:""}.`:" You cleared the day!"}`}
 return null}
async function send(text){if(busy||!eng)return;chat.push({who:"me",text});
 ctx();const lo=local(text);if(lo){chat.push({who:"ai",text:lo,changes:[]});paint();return}
 const q=quick(text);
 if(q){const changes=clean(q,text);if(changes.length){chat.push({who:"ai",text:changes.length===1?"Here's the change. Tap Apply if it looks right.":"Here are the changes. Untick anything you don't want, then tap Apply.",changes});paint();return}}
 busy=true;paint();
 // Free-form chat: plain text with a short summary of today (no task list, no JSON), so the small model stays on topic.
 // Task changes never come from here: the instant commands above handle those.
 const k=dkey(),dd=S.days[k]||{done:{}},tl=tasksFor(k),open=tl.filter(t=>!dd.done[t.id]),nm=new Date().getHours()*60+new Date().getMinutes(),nx=open.filter(t=>t.time&&tmin(t.time)<9998&&tmin(t.time)>=nm-30).sort((a,b)=>tmin(a.time)-tmin(b.time))[0];
 let wtr="";try{wtr=` Water ${fmtL(waterToday())} of ${fmtL(W().goal)}.`}catch(e){}
 const sys=`You are Ask, a warm, practical coach inside the user's daily planner app. Answer in 2 or 3 short sentences. Be specific and kind. Don't repeat yourself. Stay on what they asked.
Today: ${new Date().toLocaleDateString([], {weekday:"long"})}, ${fmt(nm)}. ${tl.length-open.length} of ${tl.length} tasks done.${nx?` Next: ${nx.t} at ${nx.time}.`:""}${wtr} Streak ${streak()} days.`;
 const hist=chat.slice(-7,-1).filter(m=>m.text).map(m=>({role:m.who==="me"?"user":"assistant",content:m.text}));
 let reply="Sorry, I couldn't answer that one. Try asking another way.",raw="";const live={who:"ai",text:"",changes:[]};let shown=false;
 try{try{await eng.resetChat()}catch(x){}
  const st=await eng.chat.completions.create({messages:[{role:"system",content:sys},...hist,{role:"user",content:text}],temperature:.6,top_p:.9,frequency_penalty:.6,presence_penalty:.3,max_tokens:150,stream:true});
  // watchdog: stop if the model stalls (20 s with no new words) or runs past 75 s, and keep what it wrote
  let lastAt=Date.now();const t0=Date.now(),dog=setInterval(()=>{if(Date.now()-lastAt>20000||Date.now()-t0>75000){clearInterval(dog);try{eng.interruptGenerate()}catch(e){}}},2000);
  try{for await(const part of st){lastAt=Date.now();raw+=(part.choices[0]&&part.choices[0].delta&&part.choices[0].delta.content)||"";const p=tidy(raw);
   if(raw.trim()){if(!shown){shown=true;busy=false;chat.push(live)}live.text=p;const last=box.querySelector(`.ai-chat [data-i="${chat.length-1}"]`);if(last&&chat[chat.length-1]===live){last.textContent=p;const c=$("ai-c");c.scrollTop=c.scrollHeight}else paint()}}}finally{clearInterval(dog)}
  if(raw.trim())reply=tidy(raw).replace(/([^.!?])$/,"$1…")}
 catch(e){console.warn("ask",e)}
 if(shown)live.text=reply;else chat.push({who:"ai",text:reply,changes:[]});busy=false;paint()}
// keep the reply plain: drop JSON-looking lines and task numbers, and cut a sentence the model starts repeating
const tidy=s=>{let t=String(s).split("\n").filter(l=>!/^\s*[\[{]|^\s*(changes|op|task)\s*[:=]/i.test(l)).join("\n").replace(/\bT\d+\s*/g,"").replace(/[ \t]{2,}/g," ").trim();
 const parts=t.split(/(?<=[.!?])\s+/),seen=new Set(),out=[];for(const p of parts){const key=p.toLowerCase().replace(/[^a-z]/g,"").slice(0,40);if(key&&seen.has(key))break;seen.add(key);out.push(p)}
 return out.join(" ").slice(0,600)||"Done."};
})();
