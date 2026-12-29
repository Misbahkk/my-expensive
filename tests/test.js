const assert = require("assert");
const fs = require("fs");
const K = require("../js/core.js");
const Sheets = require("../js/export.js");
const Xlsx = require("../js/xlsx.js");

assert.strictEqual(K.parseAmount("30k"), 30000);
assert.strictEqual(K.parseAmount("1.5 lakh"), 150000);
assert.strictEqual(K.parseAmount("Rs 12,500"), 12500);
assert.strictEqual(K.parseAmount("abc"), null);
assert.strictEqual(K.parseAmount("-5"), null);

let at = 0;
const db = K.empty();
const add = (type, amt, date, name) => { const id = "r" + ++at; db.records[id] = { id, type, amt, date, name, note: "", at }; return id; };
add("income", 30000, "2026-11-01", "Salary");
add("expense", 5000, "2026-11-05", "Khana");
add("in", 20000, "2026-11-10", "Ali");
add("out", 10000, "2026-11-13", "ali");
add("out", 5000, "2026-11-20", "Ali");
add("income", 30000, "2026-12-01", "Salary");
const rent = add("expense", 8000, "2026-12-02", "Rent <&>");

const ali = K.people(K.live(db))[0];
assert.strictEqual(ali.balance, 5000, "20k received, 15k taken");
let pos = K.position(db);
assert.deepStrictEqual([pos.own, pos.held, pos.cash], [47000, 5000, 52000]);
assert.strictEqual(K.position(db, "2026-11").own, 25000);
assert.deepStrictEqual(K.report(db, "2027-01", 0).map(r => r.saved), [25000, 22000, 0]);
assert.strictEqual(K.report(db, "2026-12", 2).length, 2);

/* a deletion on one device must survive merging with an older copy */
const old = K.clean(JSON.parse(JSON.stringify(db)));
db.records[rent] = { id: rent, del: true, at: ++at };
assert.ok(K.merge(old, db).records[rent].del);
assert.ok(K.merge(db, old).records[rent].del);
assert.strictEqual(K.clean({ records: { x: { type: "bad", at: 1 } } }).records.x, undefined);

const out = process.argv[2];
if (out) fs.writeFileSync(out, Xlsx.build(Sheets.month(old, "2026-12", "December 2026")));
console.log("All tests passed");
