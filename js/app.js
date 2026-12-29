/* Screen logic: storage, forms and rendering. */
(function () {
  "use strict";
  const K = Khata, STORE = "merakhata.v1", CLOUD = "merakhata.cloud", BACKED = "merakhata.backup";
  const $ = id => document.getElementById(id);
  const el = (tag, text, cls) => {
    const e = document.createElement(tag);
    if (text != null) e.textContent = text;
    if (cls) e.className = cls;
    return e;
  };
  const rs = n => (n < 0 ? "−" : "") + "Rs " + Math.abs(n).toLocaleString("en-US");
  const pad = n => String(n).padStart(2, "0");
  const today = () => { const d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); };
  const mlabel = m => new Date(+m.slice(0, 4), +m.slice(5) - 1, 1).toLocaleString("en-US", { month: "long", year: "numeric" });
  const dlabel = d => new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8)).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const newId = () => Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);

  const TYPES = {
    expense: { label: "Category", hint: "Aap ka apna kharcha.", ph: "Khana, Rent, Petrol… (jo chahein)" },
    income: { label: "Kahan se", hint: "Aap ki apni income.", ph: "Salary, Freelance…" },
    in: { label: "Kis ne diye", hint: "Kisi ne paise aap ke paas rakhwaye (ya udhaar wapas kiya). Yeh aap ki savings mein shamil nahi hote.", ph: "Naam" },
    out: { label: "Kis ko diye", hint: "Aap ne amanat wapas di (ya udhaar diya).", ph: "Naam" }
  };

  let db = load(), month = today().slice(0, 7), type = "expense", editing = null;

  function load() {
    let raw = null;
    try { raw = localStorage.getItem(STORE); return K.clean(JSON.parse(raw)); }
    catch (e) {
      try { if (raw) localStorage.setItem(STORE + ".damaged", raw); } catch (_) { }
      return K.empty();
    }
  }
  function persist() {
    try { localStorage.setItem(STORE, JSON.stringify(db)); return true; }
    catch (e) { status("Browser data save nahi kar pa raha! Backup download karein.", true); return false; }
  }
  function commit(record) {
    db = K.merge(load(), db); // keeps changes made in another open tab
    if (record) db.records[record.id] = record;
    const ok = persist();
    render();
    scheduleSync();
    return ok;
  }
  const remove = id => commit({ id, del: true, at: Date.now() });

  /* ---------- cloud ---------- */
  const cloud = () => { try { return JSON.parse(localStorage.getItem(CLOUD)); } catch (e) { return null; } };
  let timer = null, running = false, again = false;
  function status(text, bad) { $("status").textContent = text; $("status").className = bad ? "bad" : ""; }
  function scheduleSync() {
    if (!cloud()) return status("Is device par save hai");
    status("Saving…");
    clearTimeout(timer);
    timer = setTimeout(runSync, 1500);
  }
  async function runSync() {
    const cfg = cloud();
    if (!cfg) return status("Is device par save hai");
    if (running) { again = true; return; }
    running = true;
    status("Syncing…");
    try {
      await Sync.sync(cfg, () => db, merged => { db = K.merge(db, merged); persist(); render(); });
      status("✓ Cloud par save ho gaya");
      $("cloudMsg").textContent = "Connected: " + cfg.repo;
    } catch (e) {
      const text = navigator.onLine ? e.message : "Internet nahi hai";
      status("Cloud sync nahi hua (device par save hai)", true);
      $("cloudMsg").textContent = text;
    }
    running = false;
    if (again) { again = false; runSync(); }
  }

  /* ---------- rendering ---------- */
  function deleteButton(action) {
    const b = el("button", "Delete", "small");
    b.type = "button";
    b.onclick = () => {
      if (b.dataset.sure) return action();
      b.dataset.sure = 1; b.textContent = "Pakka delete?"; b.className = "small danger";
      setTimeout(() => { delete b.dataset.sure; b.textContent = "Delete"; b.className = "small"; }, 3000);
    };
    return b;
  }

  function item(r, extra) {
    const li = el("li"), left = el("div"), right = el("div", null, "right"), acts = el("div", null, "acts");
    left.append(el("strong", r.name), el("small", [dlabel(r.date), Sheets.LABEL[r.type], r.note].filter(Boolean).join(" · ")));
    if (extra) left.append(el("small", extra));
    const plus = r.type === "income" || r.type === "in";
    right.append(el("b", (r.type === "aside" ? "" : plus ? "+ " : "− ") + rs(r.amt), r.type === "aside" ? "" : plus ? "good" : "bad"));
    if (r.type !== "aside") {
      const ed = el("button", "Edit", "small");
      ed.type = "button";
      ed.onclick = () => startEdit(r);
      acts.append(ed);
    }
    acts.append(deleteButton(() => { if (editing === r.id) resetForm(); remove(r.id); }));
    right.append(acts);
    li.append(left, right);
    return li;
  }

  const none = text => el("li", text, "muted");

  function fillOptions(id, values) {
    const seen = new Map();
    for (const v of values) if (v && !seen.has(v.toLowerCase())) seen.set(v.toLowerCase(), v);
    $(id).replaceChildren(...[...seen.values()].map(v => { const o = el("option"); o.value = v; return o; }));
  }

  function render() {
    const all = K.live(db), s = K.monthSummary(db, month), pos = K.position(db);
    $("mname").textContent = mlabel(month);

    $("own").textContent = rs(pos.own);
    $("ownNote").textContent = pos.aside ? "Alag rakhe: " + rs(pos.aside) + " · Azad: " + rs(pos.free) : "Sirf aap ke apne paise, amanat shamil nahi";
    $("mIncome").textContent = rs(s.income);
    $("mExpense").textContent = rs(s.expense);
    $("mSaved").textContent = rs(s.saved);
    $("mSaved").className = s.saved < 0 ? "bad" : "good";
    $("held").textContent = $("pHeld").textContent = rs(pos.held);
    $("pOwed").textContent = rs(pos.owed);
    $("cash").textContent = rs(pos.cash);

    const groups = K.byName(s.list, "expense");
    $("cats").replaceChildren(...groups.map(g => {
      const box = el("div", null, "cat"), top = el("div", null, "row"), bar = el("div", null, "meter"), fill = el("i");
      top.append(el("span", g.name), el("span", rs(g.amt)));
      fill.style.width = (g.amt / groups[0].amt * 100) + "%";
      bar.append(fill);
      box.append(top, bar);
      return box;
    }));
    if (!groups.length) $("cats").append(el("p", "Is mahine abhi koi expense nahi.", "muted"));

    const goals = K.byName(all, "aside").filter(g => g.amt !== 0);
    $("goals").replaceChildren(...goals.map(g => {
      const li = el("li");
      li.append(el("strong", g.name), el("b", rs(g.amt)));
      return li;
    }));
    fillOptions("goalNames", goals.map(g => g.name));
    const wanted = type === "in" || type === "out" ? ["in", "out"] : [type];
    fillOptions("names", all.filter(r => wanted.includes(r.type)).map(r => r.name));

    const q = $("search").value.trim().toLowerCase(), f = $("filter").value;
    const shown = s.list.filter(r => (!f || r.type === f) && (!q || (r.name + " " + r.note).toLowerCase().includes(q)));
    $("list").replaceChildren(...shown.map(r => item(r)));
    if (!shown.length) $("list").append(none("Koi entry nahi mili."));

    renderPeople(all);
    renderReport();
    if (document.activeElement !== $("opening")) $("opening").value = db.opening.amt || "";
  }

  function renderPeople(all) {
    const open = new Set([...document.querySelectorAll("#people details[open]")].map(d => d.dataset.name));
    const list = K.people(all);
    $("people").replaceChildren(...list.map(p => {
      const card = el("div", null, "card"), top = el("div", null, "row"), who = el("div");
      who.append(el("h2", p.name), el("small", "Diye " + rs(p.got) + " · Le gaye " + rs(p.gave), "muted"));
      const bal = el("div", null, "right");
      bal.append(el("b", rs(Math.abs(p.balance))), el("small", p.balance > 0 ? "baqi un ke (mere paas)" : p.balance < 0 ? "mujhe lene hain" : "hisaab barabar", "muted"));
      top.append(who, bal);

      const acts = el("div", null, "grid");
      for (const [t, label] of [["in", "+ Aur paise diye"], ["out", "− Paise le gaye"]]) {
        const b = el("button", label);
        b.onclick = () => { resetForm(); setType(t); $("name").value = p.name; showTab("home"); $("amt").focus(); };
        acts.append(b);
      }
      const det = el("details"), ul = el("ul", null, "list");
      det.dataset.name = p.name;
      det.open = open.has(p.name);
      ul.append(...[...p.history].reverse().map(h => item(h, "Baqi us waqt: " + rs(h.balance))));
      det.append(el("summary", "Poora hisaab (" + p.history.length + ")"), ul);
      card.append(top, acts, det);
      return card;
    }));
    if (!list.length) $("people").append(el("p", "Abhi koi amanat nahi. Dashboard se “Amanat mili” choose karke add karein.", "card muted"));
  }

  function renderReport() {
    const count = +$("range").value, rows = K.report(db, today().slice(0, 7) > month ? today().slice(0, 7) : month, count);
    const saved = rows.reduce((t, r) => t + r.saved, 0);
    $("rangeTotal").textContent = rows.length ? rows.length + " mahine ki bachat: " + rs(saved) : "Abhi koi data nahi.";
    $("rows").replaceChildren(...[...rows].reverse().map(r => {
      const tr = el("tr"), first = el("td"), b = el("button", mlabel(r.month), "link");
      b.onclick = () => { month = r.month; resetForm(); render(); showTab("entries"); };
      first.append(b);
      tr.append(first, el("td", rs(r.income)), el("td", rs(r.expense)), el("td", rs(r.saved), r.saved < 0 ? "bad" : "good"));
      return tr;
    }));
  }

  /* ---------- forms ---------- */
  function setType(t) {
    type = t;
    for (const b of $("types").children) b.setAttribute("aria-pressed", b.dataset.type === t);
    $("nameLabel").textContent = TYPES[t].label;
    $("name").placeholder = TYPES[t].ph;
    $("typeHint").textContent = TYPES[t].hint;
    render();
  }
  const defaultDate = () => month === today().slice(0, 7) ? today() : month + "-01";
  function resetForm() {
    editing = null;
    $("amt").value = $("note").value = $("name").value = $("msg").textContent = "";
    $("date").value = defaultDate();
    $("formTitle").textContent = "Nayi entry";
    $("save").textContent = "Save";
    $("cancel").hidden = true;
  }
  function startEdit(r) {
    editing = r.id;
    setType(r.type);
    $("amt").value = r.amt; $("date").value = r.date; $("name").value = r.name; $("note").value = r.note;
    $("formTitle").textContent = "Entry edit karein";
    $("save").textContent = "Save changes";
    $("cancel").hidden = false;
    showTab("home");
    $("entry").scrollIntoView({ block: "center" });
  }

  $("entry").onsubmit = e => {
    e.preventDefault();
    const amt = K.parseAmount($("amt").value), date = $("date").value, name = $("name").value.trim();
    const fail = text => { $("msg").textContent = text; $("msg").className = "full msg bad"; };
    if (!amt) return fail("Amount likhein, jaise 500 ya 30k.");
    if (!date) return fail("Date choose karein.");
    if (!name) return fail(TYPES[type].label + " likhein.");
    const record = { id: editing || newId(), type, amt, date, name, note: $("note").value.trim(), at: Date.now() };
    month = date.slice(0, 7);
    const wasEditing = editing;
    resetForm();
    if (commit(record)) {
      $("msg").textContent = "✓ " + rs(amt) + (wasEditing ? " update ho gaya." : " save ho gaya (" + name + ").");
      $("msg").className = "full msg good";
    }
  };

  $("asideForm").onsubmit = e => {
    e.preventDefault();
    const amt = K.parseAmount($("goalAmt").value), name = $("goal").value.trim();
    const out = e.submitter && e.submitter.value === "remove";
    if (!amt || !name) return void ($("goalMsg").textContent = "Maqsad aur amount dono likhein.");
    if (out) {
      const have = K.byName(K.live(db), "aside").find(g => g.name.toLowerCase() === name.toLowerCase());
      if (!have || have.amt < amt) return void ($("goalMsg").textContent = "Is maqsad mein itne paise nahi hain.");
    }
    commit({ id: newId(), type: "aside", amt: out ? -amt : amt, date: defaultDate(), name, note: out ? "Wapas nikale" : "", at: Date.now() });
    $("goalAmt").value = "";
    $("goalMsg").textContent = "✓ " + rs(amt) + (out ? " wapas nikale." : " alag rakh diye.");
  };

  $("openForm").onsubmit = e => {
    e.preventDefault();
    const text = $("opening").value.trim();
    const amt = text === "" || text === "0" ? 0 : K.parseAmount(text);
    if (amt === null) return void ($("openMsg").textContent = "Sirf amount likhein.");
    db.opening = { amt, at: Date.now() };
    $("opening").blur();
    if (commit()) $("openMsg").textContent = "✓ Save ho gaya.";
  };

  $("cloudForm").onsubmit = e => {
    e.preventDefault();
    const repo = $("repo").value.trim().replace(/^https:\/\/github\.com\//, "").replace(/(\.git|\/)$/, "");
    const token = $("token").value.trim() || (cloud() || {}).token;
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || !token) return void ($("cloudMsg").textContent = "Repo (username/repo) aur token dono likhein.");
    localStorage.setItem(CLOUD, JSON.stringify({ repo, token }));
    $("token").value = "";
    $("cloudMsg").textContent = "Check ho raha hai…";
    runSync();
  };
  $("disconnect").onclick = () => {
    localStorage.removeItem(CLOUD);
    $("repo").value = $("token").value = "";
    $("cloudMsg").textContent = "Disconnect ho gaya. Data is device par maujood hai.";
    status("Is device par save hai");
  };

  /* ---------- files ---------- */
  function download(data, name, mime) {
    const a = el("a");
    a.href = URL.createObjectURL(new Blob([data], { type: mime }));
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }
  const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  $("xlsMonth").onclick = () => download(Xlsx.build(Sheets.month(db, month, mlabel(month))), "mera-khata-" + month + ".xlsx", XLSX_MIME);
  $("xlsAll").onclick = () => {
    const last = K.live(db).map(r => r.date.slice(0, 7)).concat(today().slice(0, 7)).sort().pop();
    download(Xlsx.build(Sheets.all(db, last, mlabel)), "mera-khata-all-" + today() + ".xlsx", XLSX_MIME);
  };
  $("backup").onclick = () => {
    download(JSON.stringify(db, null, 1), "mera-khata-backup-" + today() + ".json", "application/json");
    localStorage.setItem(BACKED, Date.now());
    $("backupMsg").textContent = "✓ Backup download ho gaya. Isay Google Drive ya email mein rakh lein.";
    notice();
  };
  $("restore").onchange = async e => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!data || !data.records) throw new Error("not a backup");
      db = K.merge(db, K.clean(data));
      if (commit()) $("backupMsg").textContent = "✓ Restore ho gaya.";
    } catch (err) {
      $("backupMsg").textContent = "Yeh Mera Khata ki backup file nahi hai.";
    }
    e.target.value = "";
  };

  function notice() {
    const last = +localStorage.getItem(BACKED) || 0;
    const due = !cloud() && K.live(db).length >= 5 && Date.now() - last > 14 * 864e5;
    $("notice").hidden = !due;
    $("notice").textContent = "Data sirf is device par hai. Settings mein cloud backup lagayein ya backup download karein.";
  }

  /* ---------- navigation ---------- */
  function showTab(name) {
    for (const s of document.querySelectorAll("[data-view]")) s.hidden = s.dataset.view !== name;
    for (const b of $("nav").children) b.toggleAttribute("aria-current", b.dataset.tab === name);
    $("monthbar").hidden = name !== "home" && name !== "entries";
    notice();
    window.scrollTo(0, 0);
  }
  $("nav").onclick = e => { if (e.target.dataset.tab) showTab(e.target.dataset.tab); };
  $("types").onclick = e => { if (e.target.dataset.type) setType(e.target.dataset.type); };
  const move = step => { month = K.shift(month, step); resetForm(); render(); };
  $("prev").onclick = () => move(-1);
  $("next").onclick = () => move(1);
  $("cancel").onclick = resetForm;
  $("search").oninput = $("filter").onchange = $("range").onchange = render;

  window.addEventListener("storage", e => { if (e.key === STORE) { db = load(); render(); } });
  window.addEventListener("online", runSync);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && cloud()) runSync(); });

  if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js");
  if (cloud()) { $("repo").value = cloud().repo; $("token").placeholder = "Saved (badalne ke liye naya likhein)"; }
  resetForm();
  setType("expense");
  notice();
  if (cloud()) runSync(); else status("Is device par save hai");
})();
