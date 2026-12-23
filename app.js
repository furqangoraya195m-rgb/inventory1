const API_URL = "https://inventory1.furqangoraya195m.workers.dev/";
const SHEETS = {
 "Add Item":["Time Stamp","Invoice Id","Date","QR No","Item No","Name of Item","Expiry Date","Minimum Available"],
 "Purchases":["Time Stamp","Invoice Id","Date","QR No","Item No","Name of Item","Expiry Date","Quantity Purchased","Purchasing Price","Name of Company","Name of Dealer","Contact No","Sales Price","Given","Pending"],
 "Sales":["Time Stamp","Invoice Id","Date","QR No","Item No","Name of Item","Expiry Date","Quantity Sold","Net Amount","Given","Pending Values","Name of Company","Name of Dealer","Dealer Contact No"],
 "Pending Payments":["Time Stamp","Invoice Id","Date","Invoice Type","Name","Contact No","Previous Pending","Received Now","Remaining Pending"]
};
const DB_NAME="InventoryManagementLocal", DB_VERSION=1;
let db, current="Dashboard", cache={};
const $=id=>document.getElementById(id);
function openDB(){return new Promise((resolve,reject)=>{const r=indexedDB.open(DB_NAME,DB_VERSION);r.onupgradeneeded=()=>{const d=r.result;Object.keys(SHEETS).forEach(n=>{if(!d.objectStoreNames.contains(n))d.createObjectStore(n,{keyPath:"_key"});});};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
function store(name,mode="readonly"){return db.transaction(name,mode).objectStore(name)}
function all(name){return new Promise((res,rej)=>{let r=store(name).getAll();r.onsuccess=()=>res(r.result||[]);r.onerror=()=>rej(r.error)})}
function put(name,row){return new Promise((res,rej)=>{let r=store(name,"readwrite").put(row);r.onsuccess=()=>res();r.onerror=()=>rej(r.error)})}
function key(row){return [row["Invoice Id"],row["Item No"],row["Date"],row["Invoice Type"],row["Name"]].join("|")}
async function api(action,data={}){if(!navigator.onLine)throw Error("Internet connection required");const r=await fetch(API_URL,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,...data})});const j=await r.json();if(!j.ok)throw Error(j.error||"Server error");return j.data}
async function login(){try{const r=await api("login",{pin:$("pin").value});if(!r.authenticated)throw Error("Incorrect PIN");localStorage.setItem("ims_logged","1");showApp();}catch(e){$("loginMsg").textContent=e.message}}
function showApp(){$("login").hidden=true;$("app").hidden=false;renderNav();render();updateNet()}
function updateNet(){$("net").textContent=navigator.onLine?"● Online":"● Offline";$("net").style.color=navigator.onLine?"#a8f0c8":"#ffd18a"}
function renderNav(){const names=["Dashboard",...Object.keys(SHEETS),"Settings"];$("nav").innerHTML=names.map(n=>`<button class="${n===current?'active':''}" data-page="${n}">${n}</button>`).join("");$("nav").querySelectorAll("button").forEach(b=>b.onclick=()=>{current=b.dataset.page;renderNav();render()})}
function field(h){let type=/Date|Expiry/.test(h)?"date":/Quantity|Price|Amount|Given|Pending|Available|Received/.test(h)?"number":"text";return `<div class="field"><label>${h}</label><input data-field="${h}" type="${type}" ${h==="Time Stamp"?"readonly":""} ${h==="Date"?'value="'+new Date().toISOString().slice(0,10)+'"':""}></div>`}
async function render(){const v=$("view");if(current==="Dashboard"){let counts={};for(const n of Object.keys(SHEETS))counts[n]=(await all(n)).length;v.innerHTML=`<h2>Dashboard</h2><div class="grid">${Object.entries(counts).map(([n,c])=>`<section class="panel"><b>${n}</b><h2>${c}</h2><span class="muted">Locally saved records</span></section>`).join("")}</div><section class="panel"><h3>Sync status</h3><p>Records are saved locally first. Upload sends pending local rows; download merges server rows without clearing local data.</p></section>`;return}
if(current==="Settings"){v.innerHTML=`<section class="panel"><h2>Settings</h2><h3>Change login PIN</h3><div class="grid"><input id="oldPin" placeholder="Current PIN" type="password" maxlength="6"><input id="newPin" placeholder="New 6-digit PIN" type="password" maxlength="6"></div><div class="actions"><button id="changePin">Change PIN (online)</button></div><p class="muted">Change PIN is validated by the server. Keep your PIN private.</p></section>`;$("changePin").onclick=async()=>{try{await api("changePin",{currentPin:$("oldPin").value,newPin:$("newPin").value});alert("PIN changed");}catch(e){alert(e.message)}};return}
const headers=SHEETS[current];const records=await all(current);
v.innerHTML=`<section class="panel"><h2>${current}</h2><p class="muted">Enter a record. Data is saved to this device immediately.</p><div class="grid">${headers.filter(h=>h!=="Time Stamp"&&h!=="Invoice Id").map(field).join("")}</div><div class="actions"><button id="save">Save record</button><button id="print" class="secondary">Print</button><button id="syncSheet">Upload / Download this sheet</button></div><p id="msg" class="muted"></p></section><section class="panel"><h3>Saved records (${records.length})</h3><div class="tablewrap"><table><thead><tr>${headers.map(h=>`<th>${h}</th>`).join("")}</tr></thead><tbody>${records.slice(-100).reverse().map(r=>`<tr>${headers.map(h=>`<td>${escapeHtml(r[h]??"")}</td>`).join("")}</tr>`).join("")}</tbody></table></div></section>`;
$("save").onclick=async()=>{const row={"Time Stamp":new Date().toISOString(),"Invoice Id":crypto.randomUUID(),"_key":""};document.querySelectorAll("[data-field]").forEach(i=>row[i.dataset.field]=i.value);row["_key"]=key(row);await put(current,row);$("msg").textContent="Saved locally.";render()};
$("print").onclick=()=>window.print();$("syncSheet").onclick=()=>syncSheet(current);
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
async function syncSheet(name){try{const local=await all(name);const rows=local.map(({_key,...r})=>r);const up=await api("sync",{sheet:name,rows});const remote=await api("list",{sheet:name});for(const r of remote){r._key=key(r);await put(name,r)}alert(`${name}: uploaded ${up.inserted} new, updated ${up.updated}; downloaded ${remote.length} records.`);render()}catch(e){alert("Sync failed: "+e.message)}}
async function syncAll(){for(const n of Object.keys(SHEETS))await syncSheet(n)}
$("loginBtn").onclick=login;$("pin").addEventListener("keydown",e=>{if(e.key==="Enter")login()});$("syncAll").onclick=syncAll;window.addEventListener("online",updateNet);window.addEventListener("offline",updateNet);
(async()=>{db=await openDB();if(localStorage.getItem("ims_logged")==="1")showApp();if("serviceWorker"in navigator)navigator.serviceWorker.register("./sw.js").catch(()=>{});})();


// PWA installation prompt (Chrome/Edge on supported HTTPS origins)
let installPromptEvent = null;
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPromptEvent = event;
  const b = document.getElementById("installBtn");
  if (b) b.hidden = false;
});
window.addEventListener("appinstalled", () => {
  installPromptEvent = null;
  const b = document.getElementById("installBtn");
  if (b) { b.hidden = true; b.textContent = "App Installed"; }
});
document.addEventListener("click", async (event) => {
  if (event.target && event.target.id === "installBtn" && installPromptEvent) {
    installPromptEvent.prompt();
    await installPromptEvent.userChoice;
    installPromptEvent = null;
    event.target.hidden = true;
  }
});
