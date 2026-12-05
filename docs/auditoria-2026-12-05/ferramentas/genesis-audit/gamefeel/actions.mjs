import fs from 'fs';
const src = fs.readFileSync(process.argv[2], 'utf8');
const re = /player\.action = \{([\s\S]*?)\n\s*\};/g;
let m; const rows = [];
while ((m = re.exec(src))) {
  const body = m[1];
  const g = (k) => { const r = new RegExp(k + ':\\s*([^,\\n]+)'); const x = body.match(r); return x ? x[1].trim() : ''; };
  rows.push({ kind: g('kind'), id: g('id'), duration: g('duration'), cancelAt: g('cancelAt'), actT: g('actT') });
}
for (const r of rows) {
  const d = parseFloat(r.duration), c = parseFloat(r.cancelAt);
  console.log([r.kind, r.id, r.duration, r.cancelAt, r.actT, isFinite(d)&&isFinite(c) ? ((c/d)*100).toFixed(0)+'%' : ''].join('\t'));
}
