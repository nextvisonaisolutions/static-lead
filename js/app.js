/* Next Vision – AI Academy & AI Solution (HTML + JS only)
   Data is kept in the browser (localStorage) and can be exported/imported as JSON,
   or linked to a real .json file (Chrome / Edge) so every change is written to that file. */

const ORGS = {
  academy:  { name: "Next Vision AI Academy",  logo: "static/logo1.png", prefix: "NVA" },
  solution: { name: "Next Vision AI Solution", logo: "static/logo2.png", prefix: "NVS" }
};

const SECTIONS = {
  institutions: { title: "College / School", fields: [
    { key: "ref_no",   label: "Ref. No",  type: "text" },
    { key: "name",     label: "Name",     type: "text" },
    { key: "phone",    label: "Phone",    type: "tel" },
    { key: "email",    label: "Email",    type: "email" },
    { key: "category", label: "Category", type: "select", options: ["School", "College"] },
    { key: "result",   label: "Result",   type: "select", options: ["Pending", "Approved", "Rejected", "Completed"], default: "Pending" }
  ]},
  individuals: { title: "Individual Person", fields: [
    { key: "name",     label: "Name",     type: "text" },
    { key: "phone",    label: "Phone",    type: "tel" },
    { key: "email",    label: "Email",    type: "email" },
    { key: "category", label: "Category", type: "select", options: ["Individual Person", "Student"] },
    { key: "answer",   label: "Answer",   type: "textarea" }
  ]},
  advertising: { title: "Advertising", fields: [
    { key: "name",     label: "Name",     type: "text" },
    { key: "phone",    label: "Phone",    type: "tel" },
    { key: "email",    label: "Email",    type: "email" },
    { key: "category", label: "Category", type: "text" },
    { key: "answer",   label: "Answer",   type: "textarea" }
  ]}
};

const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const params = new URLSearchParams(location.search);
const ORG = ORGS[params.get("org")] ? params.get("org") : "academy";
const org = ORGS[ORG];

let current = null, rows = [], editingId = null;
const handles = {};               // linked file handles, per section (this session)

const storeKey = sec => `nv_${ORG}_${sec}`;
const fileName = sec => `${ORG}_${sec}.json`;

function toast(msg){ const t = $("#toast"); t.textContent = msg; t.classList.add("show"); setTimeout(() => t.classList.remove("show"), 2200); }

async function loadRows(sec){
  try {
    const saved = localStorage.getItem(storeKey(sec));
    if (saved) return JSON.parse(saved);
  } catch (e) {}
  try {                           // first run: read data/<org>_<section>.json if a web server is used
    const r = await fetch(`data/${fileName(sec)}`);
    if (r.ok) return await r.json();
  } catch (e) {}
  return [];
}

async function persist(){
  try { localStorage.setItem(storeKey(current), JSON.stringify(rows)); } catch (e) { toast("Browser storage is full or blocked."); }
  const h = handles[current];
  if (h) {
    try {
      const w = await h.createWritable();
      await w.write(JSON.stringify(rows, null, 2));
      await w.close();
    } catch (e) { toast("Could not write to the linked file."); }
  }
}

function setLinkState(){
  const el = $("#linkState"), linked = !!handles[current];
  el.textContent = linked ? `Auto-saving to ${handles[current].name}` : "Saved in this browser.";
  el.classList.toggle("ok", linked);
  $("#linkBtn").hidden = !window.showOpenFilePicker;
}

function init(){
  $("#logo").src = org.logo; $("#orgName").textContent = org.name; document.title = org.name;
  const tabs = $("#tabs");
  Object.entries(SECTIONS).forEach(([key, s]) => {
    const b = document.createElement("button");
    b.textContent = s.title; b.dataset.key = key; b.onclick = () => select(key);
    tabs.appendChild(b);
  });
  select(Object.keys(SECTIONS)[0]);
}

async function select(key){
  current = key; $("#search").value = "";
  document.querySelectorAll("#tabs button").forEach(b => b.classList.toggle("on", b.dataset.key === key));
  rows = await loadRows(key);
  setLinkState(); render();
}

function render(){
  const cfg = SECTIONS[current], q = $("#search").value.toLowerCase();
  const list = rows.filter(r => !q || Object.values(r).join(" ").toLowerCase().includes(q));
  const head = cfg.fields.map(f => `<th>${esc(f.label)}</th>`).join("") + "<th>Actions</th>";
  const body = list.map(r => "<tr>" + cfg.fields.map(f => {
    const v = esc(r[f.key]);
    return `<td>${f.key === "result" ? `<span class="badge ${v}">${v}</span>` : v}</td>`;
  }).join("") + `<td class="act"><button data-edit="${r.id}">Edit</button><button class="danger" data-del="${r.id}">Delete</button></td></tr>`).join("");
  $("#table").innerHTML = `<thead><tr>${head}</tr></thead><tbody>${body}</tbody>`;
  const empty = $("#empty");
  empty.hidden = list.length > 0;
  empty.textContent = rows.length ? "No records match your search." : `No ${cfg.title} records yet. Select “Add record” to create the first one.`;
}

$("#table").addEventListener("click", e => {
  const ed = e.target.dataset.edit, del = e.target.dataset.del;
  if (ed) openForm(rows.find(r => r.id === ed));
  if (del) removeRow(del);
});
$("#search").addEventListener("input", render);
$("#addBtn").onclick = () => openForm(null);
$("#cancel").onclick = () => $("#dlg").close();

function openForm(row){
  editingId = row ? row.id : null;
  const cfg = SECTIONS[current];
  $("#dlgTitle").textContent = (row ? "Edit " : "Add ") + cfg.title;
  $("#err").textContent = "";
  $("#fields").innerHTML = cfg.fields.filter(f => f.type !== "auto").map(f => {
    const val = row ? row[f.key] : (f.key === "ref_no" ? nextRef() : (f.default || ""));
    let input;
    if (f.type === "select") input = `<select name="${f.key}">${f.options.map(o => `<option ${o === val ? "selected" : ""}>${esc(o)}</option>`).join("")}</select>`;
    else if (f.type === "textarea") input = `<textarea name="${f.key}">${esc(val)}</textarea>`;
    else input = `<input type="${f.type === "tel" || f.type === "email" ? f.type : "text"}" name="${f.key}" value="${esc(val)}" ${f.key === "name" || f.key === "ref_no" ? "required" : ""}>`;
    return `<label>${esc(f.label)}${input}</label>`;
  }).join("");
  $("#dlg").showModal();
}

function nextRef(){
  const nums = rows.map(r => parseInt(String(r.ref_no || "").split("-").pop(), 10)).filter(n => !isNaN(n));
  return `${org.prefix}-${String((nums.length ? Math.max(...nums) : 0) + 1).padStart(4, "0")}`;
}
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

$("#form").addEventListener("submit", async e => {
  e.preventDefault();
  const body = Object.fromEntries(new FormData(e.target));
  Object.keys(body).forEach(k => body[k] = String(body[k]).trim());
  if (!body.name) { $("#err").textContent = "Name is required."; return; }
  if (SECTIONS[current].fields.some(f => f.key === "ref_no")) {
    if (!body.ref_no) { $("#err").textContent = "Ref. No is required."; return; }
    const dup = rows.some(r => r.id !== editingId && String(r.ref_no || "").trim().toLowerCase() === body.ref_no.toLowerCase());
    if (dup) { $("#err").textContent = "Ref. No already exists. Please use a different one."; return; }
  }
  if (editingId) {
    const r = rows.find(x => x.id === editingId);
    Object.assign(r, body, { updated: new Date().toISOString() });
  } else {
    const row = { id: newId(), ...body, created: new Date().toISOString() };
    if (SECTIONS[current].fields.some(f => f.type === "auto")) row.ref_no = nextRef();
    rows.push(row);
  }
  await persist();
  $("#dlg").close(); toast(editingId ? "Record updated" : "Record added"); render();
});

async function removeRow(id){
  if (!confirm("Delete this record? This cannot be undone.")) return;
  rows = rows.filter(r => r.id !== id);
  await persist(); toast("Record deleted"); render();
}

/* ---------- JSON export / import / linked file ---------- */
$("#exportBtn").onclick = () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(rows, null, 2)], { type: "application/json" }));
  a.download = fileName(current); a.click(); URL.revokeObjectURL(a.href);
};
$("#importBtn").onclick = () => $("#importFile").click();
$("#importFile").onchange = async e => {
  const file = e.target.files[0]; e.target.value = "";
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (!Array.isArray(data)) throw new Error();
    if (!confirm(`Replace the current ${SECTIONS[current].title} records with ${data.length} imported record(s)?`)) return;
    rows = data.map(r => ({ id: r.id || newId(), ...r }));
    await persist(); render(); toast("JSON imported");
  } catch (err) { toast("That file is not a valid JSON list."); }
};
$("#linkBtn").onclick = async () => {
  try {
    const [h] = await showOpenFilePicker({ types: [{ description: "JSON", accept: { "application/json": [".json"] } }] });
    const text = await (await h.getFile()).text();
    if (text.trim()) {
      const data = JSON.parse(text);
      if (!Array.isArray(data)) throw new Error();
      rows = data.map(r => ({ id: r.id || newId(), ...r }));
    }
    handles[current] = h;
    await persist(); setLinkState(); render(); toast("File linked. Changes now save to it.");
  } catch (err) { if (err.name !== "AbortError") toast("Could not link that file."); }
};

init();
