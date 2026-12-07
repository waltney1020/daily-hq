/* Projects (James only, v86): track projects by category, each with a To do checklist, Ideas and Done.
   Data lives in S.projects, so it is saved with everything else and is part of backups.
   Opened from More → Projects. To-do steps with a date (and client jobs due) also show on Today. */
(function(){
const CATS0=[{id:"money",n:"Money engine",e:"💰",c:"#E7C08E"},{id:"soft",n:"Software",e:"💻",c:"#86D6CC"},{id:"print",n:"3D prints",e:"🖨️",c:"#F2A766"},
 {id:"sketch",n:"3D sketches",e:"🧊",c:"#B9A6F0"},{id:"art",n:"Visual art",e:"🎨",c:"#F28BA8"},{id:"vdev",n:"Visual dev",e:"🎬",c:"#93D3A2"}];
const COLORS=["#E7C08E","#86D6CC","#F2A766","#B9A6F0","#F28BA8","#93D3A2","#8FB8FF","#E8D27A"];
const STATUS=["Idea","Building","Live","Paused","Done"];
const P=()=>{const p=S.projects&&typeof S.projects==="object"?S.projects:(S.projects={});
 if(!Array.isArray(p.cats)||!p.cats.length)p.cats=JSON.parse(JSON.stringify(CATS0));if(!Array.isArray(p.list))p.list=[];
 p.list.forEach(x=>{x.steps=Array.isArray(x.steps)?x.steps:[];x.ideas=Array.isArray(x.ideas)?x.ideas:[];if(!STATUS.includes(x.status))x.status="Building"});return p};
const cat=id=>P().cats.find(c=>c.id===id)||{id:"",n:"No category",e:"📁",c:"#9AA9B6"};
const byId=id=>P().list.find(x=>x.id===id);
const todo=x=>x.steps.filter(s=>!s.done),done=x=>x.steps.filter(s=>s.done);
const pct=x=>x.steps.length?Math.round(done(x).length/x.steps.length*100):0;
const active=x=>x.status!=="Done"&&x.status!=="Paused";
const today=()=>dkey();
const dayLab=d=>{if(!d)return"";const t=today();if(d===t)return"Today";const a=new Date(d+"T12:00"),b=new Date(t+"T12:00"),n=Math.round((a-b)/864e5);
 if(n===1)return"Tomorrow";if(n<0)return n===-1?"Yesterday":a.toLocaleDateString(undefined,{month:"short",day:"numeric"});if(n<7)return a.toLocaleDateString(undefined,{weekday:"short"});return a.toLocaleDateString(undefined,{month:"short",day:"numeric"})};
const late=d=>d&&d<today();
const touch=x=>{x.upd=Date.now()};
const ago=ts=>{if(!ts)return"";const d=Math.floor((Date.now()-ts)/864e5);return d<=0?"Updated today":d===1?"Updated yesterday":d<7?`Updated ${d} days ago`:"Updated "+new Date(ts).toLocaleDateString(undefined,{month:"short",day:"numeric"})};
const persist=()=>{save();if(typeof renderToday==="function")try{renderToday()}catch(e){}};

const box=document.createElement("div");box.id="pj";box.hidden=true;box.setAttribute("role","dialog");box.setAttribute("aria-label","Projects");document.body.appendChild(box);
let cur=null,fCat="all",fSt="active",showDone=false;

function closeProjects(){box.hidden=true;cur=null;document.body.classList.remove("pj-open");layerClosed("projd");layerClosed("proj");if(typeof renderCards==="function")try{renderCards()}catch(e){}}
function back(){if(cur){cur=null;layerClosed("projd");render()}else closeProjects()}
window.openProjects=function(id){P();box.hidden=false;document.body.classList.add("pj-open");layerOpen("proj",closeProjects);if(id&&byId(id))openProject(id);else{cur=null;render()}};
function openProject(id){cur=id;showDone=false;layerOpen("projd",()=>{cur=null;render()});render();box.querySelector(".pjbody").scrollTop=0}

function render(){cur&&byId(cur)?renderOne(byId(cur)):renderList()}

/* ---------- all projects ---------- */
function renderList(){const p=P(),all=p.list,act=all.filter(active);
 const inCat=x=>fCat==="all"||x.cat===fCat;
 const shown=all.filter(inCat).filter(x=>fSt==="all"?true:fSt==="active"?active(x):fSt==="client"?x.who==="client"&&x.status!=="Done":fSt==="mine"?x.who!=="client"&&x.status!=="Done":x.status===(fSt==="paused"?"Paused":"Done"));
 const nTodo=act.reduce((a,x)=>a+todo(x).length,0),nIdeas=act.reduce((a,x)=>a+x.ideas.length,0),nClient=act.filter(x=>x.who==="client").length;
 const cnt=id=>all.filter(x=>x.cat===id&&active(x)).length;
 const sortK=x=>(x.who==="client"&&x.due?"0"+x.due:"1")+String(9e15-(x.upd||0)).padStart(16,"0");
 const card=x=>{const c=cat(x.cat),nx=todo(x)[0],who=x.who==="client"?`<span class="pjwho">For ${esc(x.client||"a client")}${x.due?" · "+esc(dayLab(x.due)):""}</span>`:`<span class="pjwho me">Mine</span>`;
  return`<button class="pjc" data-p="${x.id}" style="--c:${c.c}"><span class="pjh"><span class="pjic">${esc(x.e||c.e)}</span><span class="pjn"><b>${esc(x.n)}</b><small>${nx?"Next: "+esc(nx.t):x.steps.length?"All steps done":"No steps yet"}</small></span><span class="pjst">${esc(x.status)}</span></span>
  <span class="pjbar"><i style="width:${pct(x)}%"></i></span><span class="pjcnt">${who}<span><b>${done(x).length}</b> done</span><span><b>${todo(x).length}</b> to do</span><span><b>${x.ideas.length}</b> idea${x.ideas.length===1?"":"s"}</span></span></button>`};
 let listHtml="";
 if(!all.length)listHtml=`<div class="pjempty"><b>No projects yet</b>Add one to start a checklist: things to do, ideas for later, and what's done.</div>`;
 else if(!shown.length)listHtml=`<div class="pjempty">Nothing here.</div>`;
 else if(fCat==="all"){const groups=[...p.cats,{id:"",n:"No category"}];listHtml=groups.map(g=>{const L=shown.filter(x=>(x.cat||"")===g.id||(g.id===""&&!p.cats.some(c=>c.id===x.cat))).sort((a,b)=>sortK(a)<sortK(b)?-1:1);if(!L.length)return"";const c=cat(g.id);
   return`<div class="pjcat" style="--c:${c.c}">${esc(c.e)} ${esc(c.n)} <span>${L.length}</span></div>`+L.map(card).join("")}).join("")}
 else listHtml=shown.sort((a,b)=>sortK(a)<sortK(b)?-1:1).map(card).join("");
 const c=fCat==="all"?null:cat(fCat);
 box.innerHTML=`<div class="pjtop"><button class="pjbk" id="pj-x" aria-label="Close">‹</button><div class="pjtt"><h2>${c?esc(c.e+" "+c.n):"Projects"}</h2><div class="pjsub">${act.length} active · ${nTodo} to do · ${nIdeas} idea${nIdeas===1?"":"s"}${nClient?` · ${nClient} for clients`:""}</div></div><button class="pjbk" id="pj-cats" aria-label="Categories">⋯</button></div>
 <div class="pjbody"><div class="pjchips"><button data-c="all" class="${fCat==="all"?"on":""}">All</button>${p.cats.map(k=>`<button data-c="${k.id}" class="${fCat===k.id?"on":""}" style="--c:${k.c}">${esc(k.e)} ${esc(k.n)}<i>${cnt(k.id)||""}</i></button>`).join("")}</div>
 <div class="pjpills">${[["active","Active"],["client","For clients"],["mine","Mine"],["paused","Paused"],["done","Done"],["all","All"]].map(([v,l])=>`<button data-s="${v}" class="${fSt===v?"on":""}">${l}</button>`).join("")}</div>
 ${listHtml}<button class="pjadd" id="pj-new">＋ New ${c?esc(c.n.replace(/s$/,"")).toLowerCase():"project"}</button></div>`;
 box.querySelector("#pj-x").onclick=closeProjects;box.querySelector("#pj-new").onclick=()=>editProject(null);box.querySelector("#pj-cats").onclick=manageCats;
 box.querySelectorAll("[data-c]").forEach(b=>b.onclick=()=>{fCat=b.dataset.c;render()});
 box.querySelectorAll("[data-s]").forEach(b=>b.onclick=()=>{fSt=b.dataset.s;render()});
 box.querySelectorAll("[data-p]").forEach(b=>b.onclick=()=>openProject(b.dataset.p));
 const on=box.querySelector(".pjchips .on");if(on)on.scrollIntoView({inline:"center",block:"nearest"})}

/* ---------- one project ---------- */
function renderOne(x){const c=cat(x.cat),T=todo(x),D=done(x).sort((a,b)=>(b.doneAt||0)-(a.doneAt||0)),Dn=showDone?D:D.slice(0,1);
 const step=s=>`<div class="pjit ${s.done?"done":""}" data-st="${s.id}"><button class="pjcb" data-tick="${s.id}" aria-label="${s.done?"Not done":"Done"}">${s.done?"✓":""}</button><button class="pjt" data-eds="${s.id}">${esc(s.t)}${(s.pics||[]).length?` <span class="pjpc">🖼️ ${s.pics.length}</span>`:""}</button>${s.done?`<small>${s.doneAt?esc(dayLab(dkey(new Date(s.doneAt)))):""}</small>`:s.due?`<span class="pjdue ${late(s.due)?"late":""}">${esc(dayLab(s.due))}</span>`:""}${s.done||s===T[0]?"":`<span class="pjmv"><button data-up="${s.id}" aria-label="Move up">▲</button></span>`}</div>`;
 box.innerHTML=`<div class="pjtop"><button class="pjbk" id="pj-b" aria-label="Back">‹</button><div class="pjtt"><h2>${esc(x.e||c.e)} ${esc(x.n)}</h2><div class="pjsub">${esc(c.e+" "+c.n)} · ${x.who==="client"?"For "+esc(x.client||"a client")+(x.due?" · due "+esc(dayLab(x.due)):""):"Mine"}</div></div><button class="pjbk" id="pj-e" aria-label="Edit project">✎</button></div>
 <div class="pjbody"><div class="pjhero" style="--c:${c.c}"><div class="row"><div><b>${pct(x)}%</b><small>${D.length} of ${x.steps.length} step${x.steps.length===1?"":"s"} done</small></div><label class="pjstsel"><span>Status</span><select id="pj-st">${STATUS.map(s=>`<option ${s===x.status?"selected":""}>${s}</option>`).join("")}</select></label></div><span class="pjbar"><i style="width:${pct(x)}%"></i></span></div>
 <div class="pjgh">To do <span>${T.length}</span></div>${T.map(step).join("")}
 <form class="pjaddrow" id="pj-as"><input id="pj-at" placeholder="＋ Add a step" autocomplete="off" enterkeyhint="done">${window.PICS?`<button type="button" class="pjpb" data-pick="s" aria-label="Add a step with a picture">🖼️</button>`:""}<button aria-label="Add step">Add</button></form>
 <div class="pjgh">Ideas <span>${x.ideas.length}</span></div>${x.ideas.map(i=>`<div class="pjidea ${(i.pics||[]).length?"hasp":""}"><div class="pjir"><span>💡</span><button class="pjt" data-edi="${i.id}">${i.t?esc(i.t):`<small>Picture</small>`}</button><button class="pjmk" data-mk="${i.id}">Make it a to-do →</button></div>${picRow(i.pics,"i|"+i.id)}</div>`).join("")}
 <form class="pjaddrow idea" id="pj-ai"><input id="pj-it" placeholder="${window.PICS?"💡 Jot an idea, or paste a screenshot":"💡 Jot an idea for later"}" autocomplete="off" enterkeyhint="done">${window.PICS?`<button type="button" class="pjpb" data-pick="i" aria-label="Add a picture idea">🖼️</button>`:""}<button aria-label="Add idea">Add</button></form>
 <div class="pjgh">Done <span>${D.length}</span></div>${Dn.map(step).join("")}${D.length>1?`<button class="pjfold" id="pj-fold">${showDone?"Show less ▴":`Show ${D.length-1} more ▾`}</button>`:""}${!D.length?`<div class="pjnone">Ticked steps move here.</div>`:""}
 </div>`;
 const q=s=>box.querySelector(s);
 q("#pj-b").onclick=back;q("#pj-e").onclick=()=>editProject(x.id);
 q("#pj-st").onchange=e=>{x.status=e.target.value;touch(x);save();toast(x.status==="Done"?"🎉 Project done":"Status: "+x.status)};
 q("#pj-as").onsubmit=e=>{e.preventDefault();const t=q("#pj-at").value.trim();if(!t)return;x.steps.push({id:uid(),t,done:false});touch(x);persist();render();const i=q("#pj-at");if(i)i.focus()};
 q("#pj-ai").onsubmit=e=>{e.preventDefault();const t=q("#pj-it").value.trim();if(!t)return;x.ideas.push({id:uid(),t});touch(x);save();render();const i=q("#pj-it");if(i)i.focus()};
 if(q("#pj-fold"))q("#pj-fold").onclick=()=>{showDone=!showDone;render()};
 box.querySelectorAll("[data-tick]").forEach(b=>b.onclick=()=>tick(x,b.dataset.tick,b));
 box.querySelectorAll("[data-eds]").forEach(b=>b.onclick=()=>editStep(x,b.dataset.eds));
 box.querySelectorAll("[data-edi]").forEach(b=>b.onclick=()=>editIdea(x,b.dataset.edi));
 box.querySelectorAll("[data-up]").forEach(b=>b.onclick=()=>{const id=b.dataset.up,L=x.steps,i=L.findIndex(s=>s.id===id);let j=i-1;while(j>=0&&L[j].done)j--;if(j<0)return;const [s]=L.splice(i,1);L.splice(j,0,s);touch(x);save();render()});
 box.querySelectorAll("[data-mk]").forEach(b=>b.onclick=()=>{const i=x.ideas.findIndex(v=>v.id===b.dataset.mk);if(i<0)return;const [v]=x.ideas.splice(i,1);x.steps.push({id:uid(),t:v.t||"Picture",done:false,...(v.pics&&v.pics.length?{pics:v.pics}:{})});touch(x);persist();render();toast("Moved to To do")});
 // pictures: 🖼️ buttons, paste into the step or idea box, open / remove
 box.querySelectorAll("[data-pick]").forEach(b=>b.onclick=()=>PICS.pick(f=>addWithPics(x,b.dataset.pick,f)));
 const ps=e=>{if(!window.PICS)return;const f=PICS.clip(e);if(!f.length)return;e.preventDefault();addWithPics(x,e.target.id==="pj-at"?"s":"i",f)};
 q("#pj-at").onpaste=ps;q("#pj-it").onpaste=ps;
 box.querySelectorAll("[data-pv]").forEach(b=>b.onclick=()=>{const [kind,oid,pid]=b.dataset.pv.split("|"),o=(kind==="i"?x.ideas:x.steps).find(v=>v.id===oid);if(!o)return;
  PICS.view(pid,()=>{o.pics=(o.pics||[]).filter(p=>p!==pid);PICS.del(pid).catch(()=>{});if(kind==="i"&&!o.t&&!o.pics.length)x.ideas=x.ideas.filter(v=>v!==o);touch(x);save();render()})});
 if(window.PICS)PICS.hydrate(box)}
const picRow=(ids,key)=>ids&&ids.length?`<div class="pjpics">${ids.map(id=>`<button type="button" class="pjpic" data-pv="${key}|${id}" aria-label="Open picture"><img data-pic="${id}" alt=""></button>`).join("")}</div>`:"";
// a picture (or several) becomes a new idea or step; text in the box goes with it
async function addWithPics(x,kind,files){const inp=box.querySelector(kind==="s"?"#pj-at":"#pj-it"),t=inp?inp.value.trim():"";
 const ids=await PICS.addMany(files);if(!ids.length)return;
 if(kind==="s")x.steps.push({id:uid(),t:t||"Picture",done:false,pics:ids});else x.ideas.push({id:uid(),t,pics:ids});
 touch(x);persist();if(!box.hidden&&cur===x.id)render();toast(kind==="s"?"Step added with picture":"Idea added with picture")}
// deleted things free their pictures after the Undo window
const dropPics=(ids,still)=>{if(!window.PICS||!ids||!ids.length)return;setTimeout(()=>{if(!still())PICS.del(ids).catch(()=>{})},6000)};
function tick(x,id,el){const s=x.steps.find(v=>v.id===id);if(!s)return;s.done=!s.done;if(s.done)s.doneAt=Date.now();else delete s.doneAt;touch(x);
 if(typeof addXP==="function")try{addXP(s.done?5:-5,el)}catch(e){}
 persist();if(!box.hidden)render();if(s.done&&!todo(x).length&&x.steps.length>1)toast("🎉 Every step done. Mark the project Done?","Done",()=>{x.status="Done";touch(x);save();if(!box.hidden)render()})}

/* ---------- sheets ---------- */
function editProject(id){const p=P(),x=id?byId(id):null,isNew=!x;
 const st={n:x?x.n:"",e:x?x.e||"":"",cat:x?x.cat:(fCat!=="all"?fCat:p.cats[0].id),who:x?x.who||"me":"me",client:x?x.client||"":"",due:x?x.due||"":"",status:x?x.status:"Building"};
 openSheet(`<h2>${isNew?"New project":"Edit project"}</h2>
 <div class="pjform"><div class="pjnrow"><input id="pp-e" class="pjemo" value="${esc(st.e)}" placeholder="${esc(cat(st.cat).e)}" aria-label="Emoji" maxlength="4"><input id="pp-n" value="${esc(st.n)}" placeholder="Project name" autocomplete="off"></div>
 <div class="field"><label>Category</label><div class="opts tiles pjcats" data-name="cat">${p.cats.map(c=>`<button type="button" data-v="${c.id}" class="${st.cat===c.id?"on":""}">${esc(c.e)} ${esc(c.n)}</button>`).join("")}<button type="button" class="pjnewcat" id="pp-nc">＋ New category</button></div></div>
 <div class="field"><label>Who is it for?</label>${opts("who",[["client","A client"],["me","Me"]],st.who)}</div>
 <div id="pp-cl" ${st.who==="client"?"":"hidden"}><div class="field"><label for="pp-c">Client</label><input id="pp-c" value="${esc(st.client)}" placeholder="Their name" autocomplete="off"></div>
 <div class="field"><label for="pp-d">Due (shows on Today that day)</label><input id="pp-d" type="date" value="${esc(st.due)}"></div></div>
 <div class="field"><label>Status</label>${opts("status",STATUS.map(s=>[s,s]),st.status)}</div></div>
 <div class="btns"><button class="action p" id="pp-save">${isNew?"Create project":"Save"}</button>${isNew?"":`<button class="action danger" id="pp-del">Delete</button>`}</div><div id="pp-conf"></div>`,root=>{
  const q=s=>root.querySelector(s);
  root.querySelectorAll('.opts[data-name="cat"] [data-v]').forEach(b=>b.onclick=()=>{root.querySelectorAll('.opts[data-name="cat"] [data-v]').forEach(y=>y.classList.toggle("on",y===b));q("#pp-e").placeholder=cat(b.dataset.v).e});
  bindOpts(root.querySelector('.opts[data-name="who"]').parentNode,(n,v)=>{if(n==="who")q("#pp-cl").hidden=v!=="client"});
  bindOpts(root.querySelector('.opts[data-name="status"]').parentNode);
  q("#pp-nc").onclick=()=>{const keep={n:q("#pp-n").value,e:q("#pp-e").value};newCat(cid=>{editProject(id);setTimeout(()=>{const r=document.getElementById("sheet");if(!r)return;const n=r.querySelector("#pp-n"),e=r.querySelector("#pp-e"),b=r.querySelector(`.opts[data-name="cat"] [data-v="${cid}"]`);if(n)n.value=keep.n;if(e)e.value=keep.e;if(b)b.click()},60)})};
  q("#pp-save").onclick=()=>{const n=q("#pp-n").value.trim();if(!n){q("#pp-n").focus();toast("Give it a name");return}
   const who=optVal(root,"who")||"me",o={n,e:q("#pp-e").value.trim(),cat:root.querySelector('.opts[data-name="cat"] [data-v].on')?.dataset.v||"",who,client:who==="client"?q("#pp-c").value.trim():"",due:who==="client"?q("#pp-d").value:"",status:optVal(root,"status")||"Building"};
   if(isNew){const y={id:uid(),...o,steps:[],ideas:[],ts:Date.now(),upd:Date.now()};p.list.push(y);persist();closeSheet();if(!box.hidden)setTimeout(()=>openProject(y.id),300);toast("Project added")}
   else{Object.assign(x,o);touch(x);persist();closeSheet();if(!box.hidden)render()}};
  const del=q("#pp-del");if(del)del.onclick=()=>{if(!del.dataset.sure){del.dataset.sure=1;del.textContent="Tap again to delete";q("#pp-conf").innerHTML=`<div class="confirm">This deletes the project and its ${x.steps.length} steps and ${x.ideas.length} ideas.</div>`;return}
   const i=p.list.indexOf(x),keep=x;p.list.splice(i,1);dropPics([...x.steps,...x.ideas].flatMap(v=>v.pics||[]),()=>p.list.includes(keep));persist();closeSheet();cur=null;layerClosed("projd");if(!box.hidden)render();toast("Project deleted","Undo",()=>{p.list.splice(i,0,keep);persist();if(!box.hidden)render()})};
  if(isNew)setTimeout(()=>q("#pp-n").focus(),350)})}
function newCat(then){const p=P();
 openSheet(`<h2>New category</h2><div class="pjform"><div class="pjnrow"><input id="pc-e" class="pjemo" placeholder="📁" maxlength="4" aria-label="Emoji"><input id="pc-n" placeholder="Category name" autocomplete="off"></div>
 <div class="field"><label>Colour</label><div class="pjcols">${COLORS.map((c,i)=>`<button type="button" data-col="${c}" class="${i===p.cats.length%COLORS.length?"on":""}" style="background:${c}" aria-label="Colour ${i+1}"></button>`).join("")}</div></div></div>
 <div class="btns"><button class="action p" id="pc-save">Add category</button></div>`,root=>{const q=s=>root.querySelector(s);
  root.querySelectorAll("[data-col]").forEach(b=>b.onclick=()=>root.querySelectorAll("[data-col]").forEach(y=>y.classList.toggle("on",y===b)));
  q("#pc-save").onclick=()=>{const n=q("#pc-n").value.trim();if(!n){q("#pc-n").focus();return}const c={id:uid(),n,e:q("#pc-e").value.trim()||"📁",c:root.querySelector("[data-col].on")?.dataset.col||COLORS[0]};p.cats.push(c);save();closeSheet();if(!box.hidden)render();if(then)setTimeout(()=>then(c.id),380)};
  setTimeout(()=>q("#pc-n").focus(),350)})}
function manageCats(){const p=P();
 openSheet(`<h2>Categories</h2><p class="sub" style="margin:0 0 10px">Rename, re-order or remove. Removing a category keeps its projects under "No category".</p>
 <div class="pjcatlist">${p.cats.map((c,i)=>`<div class="pjcatrow" style="--c:${c.c}"><input class="pjemo" data-ce="${c.id}" value="${esc(c.e)}" maxlength="4" aria-label="Emoji"><input data-cn="${c.id}" value="${esc(c.n)}" aria-label="Name"><button data-cu="${c.id}" aria-label="Move up" ${i?"":"disabled"}>▲</button><button data-cx="${c.id}" aria-label="Remove">✕</button></div>`).join("")}</div>
 <div class="btns"><button class="action p" id="pc-done">Done</button><button class="action" id="pc-add">＋ New category</button></div>`,root=>{
  const keep=()=>{root.querySelectorAll("[data-cn]").forEach(i=>{const c=p.cats.find(k=>k.id===i.dataset.cn);if(c&&i.value.trim())c.n=i.value.trim()});root.querySelectorAll("[data-ce]").forEach(i=>{const c=p.cats.find(k=>k.id===i.dataset.ce);if(c&&i.value.trim())c.e=i.value.trim()});save()};
  root.querySelectorAll("[data-cu]").forEach(b=>b.onclick=()=>{keep();const i=p.cats.findIndex(c=>c.id===b.dataset.cu);if(i>0){const [c]=p.cats.splice(i,1);p.cats.splice(i-1,0,c);save();manageCats()}});
  root.querySelectorAll("[data-cx]").forEach(b=>b.onclick=()=>{keep();if(p.cats.length<2){toast("Keep at least one category");return}const c=p.cats.find(k=>k.id===b.dataset.cx),n=p.list.filter(x=>x.cat===c.id).length;
   if(n&&!b.dataset.sure){b.dataset.sure=1;b.textContent="Sure?";toast(`${n} project${n===1?"":"s"} will move to "No category". Tap again to remove.`);return}
   p.cats=p.cats.filter(k=>k!==c);if(fCat===c.id)fCat="all";save();manageCats()});
  root.querySelector("#pc-done").onclick=()=>{keep();closeSheet();if(!box.hidden)render()};
  root.querySelector("#pc-add").onclick=()=>{keep();newCat(()=>manageCats())}})}
function editStep(x,id){const s=x.steps.find(v=>v.id===id);if(!s)return;
 openSheet(`<h2>${s.done?"Done step":"Step"}</h2><div class="pjform"><div class="field"><label for="ps-t">What to do</label><input id="ps-t" value="${esc(s.t)}" autocomplete="off"></div>
 ${s.done?"":`<div class="field"><label for="ps-d">Due (shows on Today that day)</label><input id="ps-d" type="date" value="${esc(s.due||"")}"></div>`}
 ${window.PICS?`<div class="field"><label>Pictures</label><div class="pjpics sh">${(s.pics||[]).map(id=>`<span class="pjpic"><img data-pic="${id}" alt=""><button type="button" data-rmp="${id}" aria-label="Remove picture">✕</button></span>`).join("")}<button type="button" class="pjpadd" id="ps-p">🖼️ Add</button></div><span class="hint">Or paste a screenshot here.</span></div>`:""}</div>
 <div class="btns"><button class="action p" id="ps-save">Save</button>${s.done?"":`<button class="action" id="ps-idea">Move to ideas</button>`}<button class="action danger" id="ps-del">Delete</button></div>`,root=>{const q=v=>root.querySelector(v);
  if(window.PICS){PICS.hydrate(root);const addP=async f=>{const ids=await PICS.addMany(f);if(!ids.length)return;s.pics=[...(s.pics||[]),...ids];touch(x);save();if(!box.hidden)render();editStep(x,id)};
   const pp=q("#ps-p");if(pp)pp.onclick=()=>PICS.pick(addP);root.onpaste=e=>{const f=PICS.clip(e);if(f.length){e.preventDefault();addP(f)}};
   root.querySelectorAll("[data-rmp]").forEach(b=>b.onclick=()=>{const pid=b.dataset.rmp;s.pics=(s.pics||[]).filter(p=>p!==pid);if(!s.pics.length)delete s.pics;PICS.del(pid).catch(()=>{});touch(x);save();if(!box.hidden)render();b.parentNode.remove()})}
  q("#ps-save").onclick=()=>{const t=q("#ps-t").value.trim();if(t)s.t=t;if(q("#ps-d"))s.due=q("#ps-d").value||undefined;if(!s.due)delete s.due;touch(x);persist();closeSheet();if(!box.hidden)render()};
  if(q("#ps-idea"))q("#ps-idea").onclick=()=>{x.steps=x.steps.filter(v=>v!==s);x.ideas.push({id:uid(),t:s.t});touch(x);persist();closeSheet();if(!box.hidden)render()};
  q("#ps-del").onclick=()=>{const i=x.steps.indexOf(s);x.steps.splice(i,1);dropPics(s.pics,()=>x.steps.includes(s));touch(x);persist();closeSheet();if(!box.hidden)render();toast("Step deleted","Undo",()=>{x.steps.splice(i,0,s);persist();if(!box.hidden)render()})}})}
function editIdea(x,id){const v=x.ideas.find(i=>i.id===id);if(!v)return;
 openSheet(`<h2>Idea</h2><div class="pjform"><div class="field"><label for="pi-t">Idea</label><textarea id="pi-t" rows="3">${esc(v.t)}</textarea></div></div>
 <div class="btns"><button class="action p" id="pi-save">Save</button><button class="action" id="pi-mk">Make it a to-do</button><button class="action danger" id="pi-del">Delete</button></div>`,root=>{const q=s=>root.querySelector(s);
  q("#pi-save").onclick=()=>{const t=q("#pi-t").value.trim();if(t)v.t=t;touch(x);save();closeSheet();if(!box.hidden)render()};
  q("#pi-mk").onclick=()=>{x.ideas=x.ideas.filter(i=>i!==v);x.steps.push({id:uid(),t:q("#pi-t").value.trim()||v.t||"Picture",done:false,...(v.pics&&v.pics.length?{pics:v.pics}:{})});touch(x);persist();closeSheet();if(!box.hidden)render()};
  q("#pi-del").onclick=()=>{const i=x.ideas.indexOf(v);x.ideas.splice(i,1);dropPics(v.pics,()=>x.ideas.includes(v));touch(x);save();closeSheet();if(!box.hidden)render();toast("Idea deleted","Undo",()=>{x.ideas.splice(i,0,v);save();if(!box.hidden)render()})}})}

/* ---------- More card + Today ---------- */
window.projSub=function(){try{const L=P().list.filter(active);if(!L.length)return"Track your projects";const n=L.reduce((a,x)=>a+todo(x).length,0);return`<em>${L.length}</em> active · ${n} to do`}catch(e){return""}};
// steps due today or overdue, and client jobs due today or late, listed under Today's tasks (they don't count toward the streak)
function dueItems(){const t=today(),out=[];P().list.forEach(x=>{if(x.status==="Done")return;const c=cat(x.cat);
  todo(x).forEach(s=>{if(s.due&&s.due<=t)out.push({x,s,c})});
  if(x.who==="client"&&x.due&&x.due<=t&&!todo(x).some(s=>s.due&&s.due<=t))out.push({x,s:null,c})});return out}
const _rt=window.renderToday;
if(typeof _rt==="function")window.renderToday=function(){const r=_rt.apply(this,arguments);try{
  const host=document.getElementById("tasks");if(!host)return r;const L=dueItems();if(!L.length)return r;const t=today();
  const el=document.createElement("div");el.className="pjtoday";
  el.innerHTML=`<div class="tlg">🗂️ Projects</div>`+L.map(({x,s,c})=>`<div class="pjit" style="--c:${c.c}">${s?`<button class="pjcb" data-ptk="${x.id}|${s.id}" aria-label="Done"></button>`:`<span class="pjcb dim">${esc(x.e||c.e)}</span>`}<button class="pjt" data-pop="${x.id}">${esc(s?s.t:`${x.n} is due`)}<small>${esc((x.e||c.e)+" "+x.n)}${x.who==="client"?" · for "+esc(x.client||"a client"):""}</small></button>${(s?s.due:x.due)<t?`<span class="pjdue late">${esc(dayLab(s?s.due:x.due))}</span>`:""}</div>`).join("");
  host.appendChild(el);
  el.querySelectorAll("[data-ptk]").forEach(b=>b.onclick=()=>{const [pid,sid]=b.dataset.ptk.split("|"),x=byId(pid);if(x)tick(x,sid,b)});
  el.querySelectorAll("[data-pop]").forEach(b=>b.onclick=()=>openProjects(b.dataset.pop))}catch(e){console.warn("projects on Today",e)}return r};
if(window.__ask!==undefined||/^(127\.0\.0\.1|localhost)$/.test(location.hostname))window.__pj={P,dueItems};
try{if(typeof S!=="undefined"&&S.view==="today")window.renderToday()}catch(e){}
})();
