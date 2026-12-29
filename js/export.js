/* Builds the Excel sheets for one month or for all months. */
(function (root) {
  "use strict";
  const K = typeof module !== "undefined" ? require("./core.js") : root.Khata;
  const LABEL = { income: "Income", expense: "Expense", in: "Amanat mili", out: "Amanat wapas / diya", aside: "Alag rakhe" };
  const head = (...names) => names.map(v => ({ v, s: "head" }));
  const title = v => [{ v, s: "title" }];
  const bold = v => ({ v, s: "bold" });
  const tot = v => ({ v, s: "total" });

  const entries = list => ({
    name: "Entries", cols: [13, 22, 24, 34, 14],
    rows: [head("Date", "Type", "Category / Name", "Note", "Amount (Rs)"),
      ...[...list].reverse().map(r => [r.date, LABEL[r.type], r.name, r.note, r.amt])]
  });

  const amanat = list => ({
    name: "Amanat", cols: [24, 13, 22, 14, 14],
    rows: [head("Name", "Date", "Type", "Amount (Rs)", "Baqi (Rs)"),
      ...K.people(list).flatMap(p => [
        ...p.history.map(h => [h.name, h.date, LABEL[h.type], h.amt, h.balance]),
        [tot(p.name + (p.balance < 0 ? " — mujhe lene hain" : " — baqi amanat")), tot(""), tot(""), tot(""), tot(p.balance)]
      ])]
  });

  function month(db, m, label) {
    const s = K.monthSummary(db, m), pos = K.position(db, m);
    const summary = {
      name: "Summary", cols: [34, 18],
      rows: [title("Mera Khata — " + label), [],
        head("Is mahine", "Rs"),
        ["Income", s.income], ["Expense", s.expense], [tot("Bachat (saving)"), tot(s.saved)], ["Is mahine alag rakhe", s.aside], [],
        head("Mahine ke end tak", "Rs"),
        [tot("Meri total savings"), tot(pos.own)], ["Us mein se alag rakhe hue", pos.aside], ["Logon ki amanat", pos.held], ["Logon se lene hain", pos.owed],
        [bold("Cash + account mein hone chahiye"), pos.cash], [],
        head("Expense by category", "Rs"),
        ...K.byName(s.list, "expense").map(g => [g.name, g.amt])]
    };
    const upto = K.live(db).filter(r => r.date.slice(0, 7) <= m);
    return [summary, entries(s.list), amanat(upto)];
  }

  function all(db, end, labelOf) {
    const rows = K.report(db, end, 0), list = K.live(db);
    const sum = f => rows.reduce((t, r) => t + r[f], 0);
    return [{
      name: "Monthly", cols: [22, 16, 16, 16, 16],
      rows: [title("Mera Khata — Monthly report"), [],
        head("Month", "Income", "Expense", "Saving", "Alag rakhe"),
        ...rows.map(r => [labelOf(r.month), r.income, r.expense, r.saved, r.aside]),
        [tot("Total"), tot(sum("income")), tot(sum("expense")), tot(sum("saved")), tot(sum("aside"))],
        [], ["Pehle se mojood savings", db.opening.amt], [bold("Total savings"), K.position(db, end).own]]
    }, entries(list.filter(r => r.date.slice(0, 7) <= end)), amanat(list.filter(r => r.date.slice(0, 7) <= end))];
  }

  const api = { month, all, LABEL };
  if (typeof module !== "undefined") module.exports = api; else root.Sheets = api;
})(this);
