/* Pictures (James only, v86): screenshots and photos pasted or picked into Journal entries and Projects.
   Each picture is shrunk (max 1600 px wide) and kept in this phone's IndexedDB ("oplock-pics"), not in the main
   save, so the app stays fast. Entries only hold picture ids. Backups include the pictures (see exportData). */
(function(){
const DB="oplock-concept3-pics",ST="pics";let dbp=null;
const open=()=>dbp||(dbp=new Promise((res,rej)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains(ST))r.result.createObjectStore(ST)};r.onsuccess=()=>res(r.result);r.onerror=()=>{dbp=null;rej(r.error)}}));
async function run(mode,fn){const d=await open();return new Promise((res,rej)=>{const t=d.transaction(ST,mode),s=t.objectStore(ST);let out;const r=fn(s);if(r)r.onsuccess=()=>{out=r.result};t.oncomplete=()=>res(out);t.onerror=t.onabort=()=>rej(t.error)})}
const urls=new Map();let dump=null,prepping=null,count=-1;
const uidP=()=>"p"+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
async function decode(file){try{return await createImageBitmap(file)}catch(e){}
 return await new Promise((res,rej)=>{const u=URL.createObjectURL(file),i=new Image();i.onload=()=>{res(i);setTimeout(()=>URL.revokeObjectURL(u),0)};i.onerror=()=>{URL.revokeObjectURL(u);rej(new Error("not an image"))};i.src=u})}
async function shrink(file){const im=await decode(file),w0=im.width,h0=im.height;if(!w0||!h0)throw new Error("empty image");
 const s=Math.min(1,1600/w0,4000/h0),w=Math.round(w0*s),h=Math.round(h0*s),c=document.createElement("canvas");c.width=w;c.height=h;
 const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,w,h);x.drawImage(im,0,0,w,h);if(im.close)try{im.close()}catch(e){}
 const b=await new Promise(r=>c.toBlob(r,"image/jpeg",.85));c.width=c.height=0;if(!b)throw new Error("couldn't shrink");return b}
const toData=b=>new Promise((res,rej)=>{const f=new FileReader();f.onload=()=>res(f.result);f.onerror=()=>rej(f.error);f.readAsDataURL(b)});
const PICS={
 async add(file){const b=await shrink(file),id=uidP();await run("readwrite",s=>s.put(b,id));urls.set(id,URL.createObjectURL(b));if(dump)dump[id]=await toData(b);count=-1;return id},
 async addMany(files){const ids=[];for(const f of files){try{ids.push(await PICS.add(f))}catch(e){console.warn("picture skipped",e)}}if(files.length&&!ids.length)toast("Couldn't read that picture");return ids},
 async url(id){if(urls.has(id))return urls.get(id);const b=await run("readonly",s=>s.get(id));if(!b)return"";const u=URL.createObjectURL(b);urls.set(id,u);return u},
 async del(ids){ids=[].concat(ids||[]).filter(Boolean);if(!ids.length)return;await run("readwrite",s=>{ids.forEach(id=>s.delete(id))});ids.forEach(id=>{const u=urls.get(id);if(u)URL.revokeObjectURL(u);urls.delete(id);if(dump)delete dump[id]});count=-1},
 // fill every <img data-pic="id"> under root
 hydrate(root){(root||document).querySelectorAll("img[data-pic]:not([src])").forEach(img=>PICS.url(img.dataset.pic).then(u=>{if(u)img.src=u;else img.closest(".pmiss,.jpic,.pjpic,.jth")?.classList.add("gone")}).catch(()=>{}))},
 // image files on the clipboard of a paste event (screenshots copied on iPhone, Ctrl+V on a computer)
 clip(e){const d=e.clipboardData;if(!d)return[];const out=[];for(const it of d.items||[]){if(it.kind==="file"&&/^image\//.test(it.type)){const f=it.getAsFile();if(f)out.push(f)}}
  if(!out.length)for(const f of d.files||[])if(/^image\//.test(f.type))out.push(f);return out},
 // open the photo picker (on iPhone this includes Screenshots)
 pick(cb){const i=document.createElement("input");i.type="file";i.accept="image/*";i.multiple=true;i.style.display="none";document.body.appendChild(i);
  i.onchange=()=>{const f=[...i.files];i.remove();if(f.length)cb(f)};i.click();setTimeout(()=>{if(i.isConnected&&!i.files.length)i.remove()},60000)},
 // full-screen viewer; onRemove adds a Remove button
 view(id,onRemove){const v=document.createElement("div");v.className="pview";v.setAttribute("role","dialog");v.setAttribute("aria-label","Picture");
  v.innerHTML=`<img data-pic="${id}" alt="Picture"><div class="pvbar"><button type="button" class="pvx">✕ Close</button>${onRemove?`<button type="button" class="pvrm">🗑 Remove</button>`:""}</div>`;
  document.body.appendChild(v);PICS.hydrate(v);const close=()=>{v.remove();layerClosed("pview")};layerOpen("pview",close);
  v.querySelector(".pvx").onclick=close;v.onclick=e=>{if(e.target===v)close()};
  const rm=v.querySelector(".pvrm");if(rm)rm.onclick=()=>{if(!rm.dataset.sure){rm.dataset.sure=1;rm.textContent="Tap again to remove";return}close();onRemove()}},
 // backups: pictures go in the file as data URLs. prep() runs when Settings opens so the backup button stays instant.
 prep(){if(prepping)return prepping;prepping=(async()=>{const out={};const keys=await run("readonly",s=>s.getAllKeys());for(const k of keys||[]){const b=await run("readonly",s=>s.get(k));if(b)out[k]=await toData(b)}dump=out;count=Object.keys(out).length;return out})().catch(e=>{console.warn("pictures prep",e);dump={};return dump}).finally(()=>{prepping=null});return prepping},
 pending(){return!dump},
 dump(){return dump},
 async restore(map){if(!map||typeof map!=="object")return 0;let n=0;for(const[id,du]of Object.entries(map)){try{const b=await (await fetch(du)).blob();await run("readwrite",s=>s.put(b,id));n++}catch(e){}}dump=null;urls.clear();return n}
};
window.PICS=PICS;
// Concept copy: the first time it opens, copy James's pictures into the concept's own store (once). After that they are separate.
(async()=>{try{if(localStorage.getItem("oplock.concept3.picsCopied"))return;localStorage.setItem("oplock.concept3.picsCopied","1");
 const src=await new Promise((res,rej)=>{const r=indexedDB.open("oplock-pics");r.onupgradeneeded=()=>{r.transaction.abort()};r.onsuccess=()=>res(r.result);r.onerror=()=>res(null)});
 if(!src||!src.objectStoreNames.contains("pics")){if(src)src.close();return}
 const all=await new Promise(res=>{const out={},t=src.transaction("pics"),s=t.objectStore("pics");s.openCursor().onsuccess=e=>{const cur=e.target.result;if(cur){out[cur.key]=cur.value;cur.continue()}};t.oncomplete=()=>res(out);t.onerror=()=>res(out)});src.close();
 const ids=Object.keys(all);if(!ids.length)return;await run("readwrite",s=>{ids.forEach(id=>s.put(all[id],id))});
 if(typeof renderJournal==="function")try{renderJournal()}catch(e){}}catch(e){console.warn("concept: copying pictures",e)}})();
// get the backup copy ready whenever Settings opens
setTimeout(()=>{if(typeof aboutSheet==="function"){const _a=window.aboutSheet;window.aboutSheet=function(){PICS.prep();return _a.apply(this,arguments)}}},0); // after app.js has loaded
})();
