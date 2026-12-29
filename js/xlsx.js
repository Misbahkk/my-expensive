/* Small .xlsx writer (no library): sheets of text and numbers with basic styling. */
(function (root) {
  "use strict";
  const enc = new TextEncoder();
  const esc = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

  const CRC = Array.from({ length: 256 }, (_, n) => {
    for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
    return n >>> 0;
  });
  function crc32(bytes) {
    let c = 0xffffffff;
    for (const b of bytes) c = CRC[(c ^ b) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  /* Zip archive without compression. */
  function zip(files) {
    const parts = [], central = [];
    let offset = 0;
    const head = (size, fields) => {
      const b = new Uint8Array(size), v = new DataView(b.buffer);
      for (const [at, len, val] of fields) len === 4 ? v.setUint32(at, val, true) : v.setUint16(at, val, true);
      return b;
    };
    for (const [path, text] of files) {
      const name = enc.encode(path), data = enc.encode(text), crc = crc32(data);
      const local = head(30, [[0, 4, 0x04034b50], [4, 2, 20], [12, 2, 33], [14, 4, crc], [18, 4, data.length], [22, 4, data.length], [26, 2, name.length]]);
      central.push(head(46, [[0, 4, 0x02014b50], [4, 2, 20], [6, 2, 20], [14, 2, 33], [16, 4, crc], [20, 4, data.length], [24, 4, data.length], [28, 2, name.length], [42, 4, offset]]), name);
      parts.push(local, name, data);
      offset += local.length + name.length + data.length;
    }
    const size = central.reduce((s, p) => s + p.length, 0);
    const end = head(22, [[0, 4, 0x06054b50], [8, 2, files.length], [10, 2, files.length], [12, 4, size], [16, 4, offset]]);
    const all = [...parts, ...central, end];
    const out = new Uint8Array(all.reduce((s, p) => s + p.length, 0));
    let pos = 0;
    for (const p of all) { out.set(p, pos); pos += p.length; }
    return out;
  }

  /* Style numbers match the cellXfs list below. */
  const STYLE = { title: 1, head: 2, money: 3, bold: 4, total: 5 };
  const STYLES = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<fonts count="4"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="14"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
    '<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0F5F4C"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE7F1EE"/></patternFill></fill></fills>' +
    '<borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs>' +
    '<cellXfs count="6"><xf/><xf fontId="1" applyFont="1"/><xf fontId="2" fillId="2" applyFont="1" applyFill="1"/><xf numFmtId="3" applyNumberFormat="1"/><xf fontId="3" applyFont="1"/><xf numFmtId="3" fontId="3" fillId="3" applyNumberFormat="1" applyFont="1" applyFill="1"/></cellXfs>' +
    '</styleSheet>';

  const colName = i => (i >= 26 ? colName(Math.floor(i / 26) - 1) : "") + String.fromCharCode(65 + (i % 26));

  function sheetXml(sheet) {
    const rows = sheet.rows.map((row, r) => "<row r=\"" + (r + 1) + "\">" + row.map((cell, c) => {
      if (cell === null || cell === undefined || cell === "") return "";
      const obj = typeof cell === "object" ? cell : { v: cell };
      const ref = colName(c) + (r + 1);
      const style = obj.s ? STYLE[obj.s] : typeof obj.v === "number" ? STYLE.money : 0;
      return typeof obj.v === "number"
        ? '<c r="' + ref + '" s="' + style + '"><v>' + obj.v + "</v></c>"
        : '<c r="' + ref + '" s="' + style + '" t="inlineStr"><is><t xml:space="preserve">' + esc(obj.v) + "</t></is></c>";
    }).join("") + "</row>").join("");
    const cols = sheet.cols.map((w, i) => '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>').join("");
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols>' + cols + "</cols><sheetData>" + rows + "</sheetData></worksheet>";
  }

  function build(sheets) {
    const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    const R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
    const P = "http://schemas.openxmlformats.org/package/2006/";
    const T = "application/vnd.openxmlformats-officedocument.spreadsheetml.";
    const files = [
      ["[Content_Types].xml", X + '<Types xmlns="' + P + 'content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="' + T + 'sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="' + T + 'styles+xml"/>' +
        sheets.map((_, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="' + T + 'worksheet+xml"/>').join("") + "</Types>"],
      ["_rels/.rels", X + '<Relationships xmlns="' + P + 'relationships"><Relationship Id="rId1" Type="' + R + '/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
      ["xl/workbook.xml", X + '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="' + R + '"><sheets>' +
        sheets.map((s, i) => '<sheet name="' + esc(s.name) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join("") + "</sheets></workbook>"],
      ["xl/_rels/workbook.xml.rels", X + '<Relationships xmlns="' + P + 'relationships">' +
        sheets.map((_, i) => '<Relationship Id="rId' + (i + 1) + '" Type="' + R + '/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join("") +
        '<Relationship Id="rId' + (sheets.length + 1) + '" Type="' + R + '/styles" Target="styles.xml"/></Relationships>'],
      ["xl/styles.xml", STYLES],
      ...sheets.map((s, i) => ["xl/worksheets/sheet" + (i + 1) + ".xml", sheetXml(s)])
    ];
    return zip(files);
  }

  if (typeof module !== "undefined") module.exports = { build }; else root.Xlsx = { build };
})(this);
