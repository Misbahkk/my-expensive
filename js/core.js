/* Data rules and calculations. No DOM here, so it can be tested with Node. */
(function (root) {
  "use strict";
  const TYPES = ["income", "expense", "in", "out", "aside"];
  const empty = () => ({ v: 1, records: {}, opening: { amt: 0, at: 0 } });

  /* "30k" = 30,000 · "1.5 lakh" = 150,000 · "12,500" = 12,500 */
  function parseAmount(text) {
    const m = String(text).toLowerCase().replace(/[,\s]|rs\.?/g, "").match(/^(\d+(?:\.\d+)?)(k|lakh|lac)?$/);
    if (!m) return null;
    const n = Math.round(Number(m[1]) * (m[2] === "k" ? 1000 : m[2] ? 100000 : 1));
    return Number.isSafeInteger(n) && n > 0 ? n : null;
  }

  /* Accepts data from storage, a backup file or the cloud and drops anything malformed. */
  function clean(data) {
    const out = empty();
    if (!data || typeof data !== "object") return out;
    for (const [id, r] of Object.entries(data.records || {})) {
      if (!/^[\w-]+$/.test(id) || !r || !Number.isFinite(r.at)) continue;
      if (r.del) { out.records[id] = { id, del: true, at: r.at }; continue; }
      if (!TYPES.includes(r.type) || !Number.isSafeInteger(r.amt) || !/^\d{4}-\d{2}-\d{2}$/.test(r.date)) continue;
      out.records[id] = {
        id, type: r.type, amt: r.amt, date: r.date, at: r.at,
        name: String(r.name || "").slice(0, 60), note: String(r.note || "").slice(0, 120)
      };
    }
    const o = data.opening;
    if (o && Number.isSafeInteger(o.amt) && Number.isFinite(o.at)) out.opening = { amt: o.amt, at: o.at };
    return out;
  }

  /* Newest change wins, per record. Deleted records stay as markers so they do not come back. */
  function merge(a, b) {
    const out = { v: 1, records: { ...a.records }, opening: b.opening.at > a.opening.at ? b.opening : a.opening };
    for (const [id, r] of Object.entries(b.records)) {
      if (!out.records[id] || r.at > out.records[id].at) out.records[id] = r;
    }
    return out;
  }

  const live = db => Object.values(db.records).filter(r => !r.del)
    .sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at);
  const total = (list, type) => list.reduce((s, r) => r.type === type ? s + r.amt : s, 0);
  const key = name => name.trim().toLowerCase();

  /* Balance per person: positive = their money is with me, negative = they owe me. */
  function people(list) {
    const map = new Map();
    for (const r of [...list].reverse()) {
      if (r.type !== "in" && r.type !== "out") continue;
      const p = map.get(key(r.name)) || { name: r.name, got: 0, gave: 0, history: [] };
      if (r.type === "in") p.got += r.amt; else p.gave += r.amt;
      p.history.push({ ...r, balance: p.got - p.gave });
      map.set(key(r.name), p);
    }
    return [...map.values()].map(p => ({ ...p, balance: p.got - p.gave }))
      .sort((a, b) => Math.abs(b.balance) - Math.abs(a.balance));
  }

  /* Totals up to and including a month ("2026-12"); no month means everything. */
  function position(db, month) {
    const list = live(db).filter(r => !month || r.date.slice(0, 7) <= month);
    const own = db.opening.amt + total(list, "income") - total(list, "expense");
    const ppl = people(list);
    const held = ppl.reduce((s, p) => s + Math.max(p.balance, 0), 0);
    const owed = ppl.reduce((s, p) => s + Math.max(-p.balance, 0), 0);
    const aside = total(list, "aside");
    return { own, held, owed, aside, free: own - aside, cash: own + held - owed };
  }

  function monthSummary(db, month) {
    const list = live(db).filter(r => r.date.startsWith(month));
    const income = total(list, "income"), expense = total(list, "expense");
    return { month, income, expense, saved: income - expense, aside: total(list, "aside"), list };
  }

  function shift(month, step) {
    const d = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5, 7) - 1 + step, 1));
    return d.toISOString().slice(0, 7);
  }

  /* Every month from the first entry to `end`, including empty ones. count 0 = all. */
  function report(db, end, count) {
    const months = live(db).map(r => r.date.slice(0, 7)).filter(m => m <= end).sort();
    if (!months.length) return [];
    let start = months[0];
    if (count) { const from = shift(end, 1 - count); if (from > start) start = from; }
    const out = [];
    for (let m = start; m <= end; m = shift(m, 1)) out.push(monthSummary(db, m));
    return out;
  }

  function byName(list, type) {
    const map = new Map();
    for (const r of list) {
      if (r.type !== type) continue;
      const g = map.get(key(r.name)) || { name: r.name, amt: 0 };
      g.amt += r.amt;
      map.set(key(r.name), g);
    }
    return [...map.values()].sort((a, b) => b.amt - a.amt);
  }

  const api = { empty, parseAmount, clean, merge, live, people, position, monthSummary, report, byName, shift };
  if (typeof module !== "undefined") module.exports = api; else root.Khata = api;
})(this);
