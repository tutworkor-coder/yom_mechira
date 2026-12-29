// מצב קריאה בלבד: האפליקציה מושכת נתונים מהגיליון ואינה שולחת אליו שינויים.
const SHEET_ID = "1l_ckbZ2aWyhOtYZ6REwT7QU7tZR331sA8OnKwn_SSzQ";
const SHEET_NAME = "גיליון1";
const HEADER_ROW = 8; // שורת הכותרות בקובץ המקורי
const REFRESH_MS = 60_000;

const $ = (id) => document.getElementById(id);
let allItems = [];
let activeCategory = "הכול";

function clean(v){ return String(v ?? "").trim(); }
function cell(row, i){ return clean(row[i]?.f ?? row[i]?.v ?? ""); }

async function loadSheet(){
  $("status").textContent = "מתעדכן מול Google Sheets…";
  $("itemsList").innerHTML = '<div class="loading"><span class="spinner"></span>טוען נתונים מהגיליון…</div>';
  try{
    const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?sheet=${encodeURIComponent(SHEET_NAME)}&range=B${HEADER_ROW}:F&tqx=out:json`;
    const response = await fetch(url, {cache:"no-store"});
    if(!response.ok) throw new Error("לא ניתן לקרוא את הגיליון");
    const raw = await response.text();
    const start = raw.indexOf("{"), end = raw.lastIndexOf("}");
    if(start < 0 || end < start) throw new Error("תשובה לא צפויה מ-Google Sheets");
    const payload = JSON.parse(raw.slice(start,end+1));
    const rows = payload.table?.rows || [];
    // העמודות לפי הטבלה: קטגוריה, פריט/תפקיד, שם, מתנדבים נוספים, הערות.
    allItems = rows.map(r => ({
      category:cell(r.c,0), item:cell(r.c,1), family:cell(r.c,2),
      helpers:cell(r.c,3), notes:cell(r.c,4)
    })).filter(x => x.category || x.item || x.family || x.helpers || x.notes)
      .filter(x => !/^קטגוריה$/i.test(x.category));
    render();
    const now = new Date().toLocaleTimeString("he-IL",{hour:"2-digit",minute:"2-digit"});
    $("status").textContent = `הנתונים עודכנו בשעה ${now}`;
  }catch(err){
    $("status").textContent = "לא ניתן להתחבר לגיליון";
    $("itemsList").innerHTML = `<div class="empty">לא הצלחנו לקרוא את הגיליון כרגע.<br>ייתכן שהגיליון אינו פתוח לצפייה למשתמשים ללא התחברות.<br><br><button class="filter active" onclick="loadSheet()">ניסיון נוסף</button></div>`;
    console.error(err);
  }
}

function render(){
  const categories = ["הכול",...new Set(allItems.map(x=>x.category).filter(Boolean))];
  $("categoryFilters").innerHTML = categories.map(c=>`<button class="filter ${c===activeCategory?"active":""}" data-category="${escapeHtml(c)}">${escapeHtml(c)}</button>`).join("");
  $("categoryFilters").querySelectorAll("button").forEach(b=>b.addEventListener("click",()=>{activeCategory=b.dataset.category;render()}));

  const assigned = allItems.filter(x=>x.family || x.helpers).length;
  $("assignedCount").textContent = assigned;
  $("waitingCount").textContent = Math.max(0,allItems.length-assigned);
  $("totalCount").textContent = allItems.length;

  const q = clean($("searchInput").value).toLocaleLowerCase("he");
  const filtered = allItems.filter(x=>(activeCategory==="הכול"||x.category===activeCategory) &&
    [x.category,x.item,x.family,x.helpers,x.notes].join(" ").toLocaleLowerCase("he").includes(q));
  $("resultCount").textContent = `${filtered.length} תוצאות`;
  $("itemsList").innerHTML = filtered.length ? filtered.map(x=>`
    <article class="item">
      <div class="item-top"><span class="category">${escapeHtml(x.category)}</span><span class="status ${x.family||x.helpers?"":"waiting"}">${x.family||x.helpers?"שובץ":"ממתין לשיבוץ"}</span></div>
      <h3>${escapeHtml(x.item || "פריט ללא שם")}</h3>
      ${x.family?`<div class="detail"><b>משפחה / הורה:</b> ${escapeHtml(x.family)}</div>`:""}
      ${x.helpers?`<div class="detail"><b>מתנדבים נוספים:</b> ${escapeHtml(x.helpers)}</div>`:""}
      ${x.notes?`<div class="notes">${escapeHtml(x.notes)}</div>`:""}
    </article>`).join("") : '<div class="empty">לא נמצאו פריטים שמתאימים לחיפוש.</div>';
}
function escapeHtml(value){return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}

$("searchInput").addEventListener("input",render);
$("refreshBtn").addEventListener("click",loadSheet);
$("navRefresh").addEventListener("click",loadSheet);
loadSheet();
setInterval(loadSheet,REFRESH_MS);

if("serviceWorker" in navigator) window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(console.warn));
