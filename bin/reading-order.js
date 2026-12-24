#!/usr/bin/env node
// Usage: node bin/reading-order.js folder [report.csv]    Checks every PDF in a folder, however many there are.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const { inspect } = require('../src/pdf.js'), { sort } = require('../src/triage.js');
const [folder, report] = process.argv.slice(2);
if (!folder) { console.error('Usage: reading-order folder [report.csv]'); process.exit(2); }
const find = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? find(path.join(d, e.name)) : /\.pdf$/i.test(e.name) ? [path.join(d, e.name)] : []));
const PILE = { fix: 'Fix first', excused: 'May be excused', old: 'Retire', keep: 'Check by hand' };
(async () => {
  const docs = [];
  for (const f of find(folder)) try { const b = fs.readFileSync(f); docs.push({ ...await inspect(new Uint8Array(b), path.relative(folder, f)), hash: crypto.createHash('sha256').update(b).digest('hex') }); } catch (e) { console.error(`${f}: ${e.message}`); }
  const list = sort(docs), safe = (s) => (/^[=+@-]/.test(s) ? `'${s}` : s), q = (s) => (/[",\n]/.test(String(s)) ? `"${String(s).replace(/"/g, '""')}"` : s);
  for (const p of Object.keys(PILE)) { const l = list.filter((x) => x.pile === p); console.log(`${PILE[p]}: ${l.length}${p === 'fix' ? `, about ${Math.round(l.reduce((t, x) => t + x.minutes, 0) / 60)} hours` : ''}`); }
  if (report) { fs.writeFileSync(report, [['File', 'Do', 'Why', 'Pages', 'Minutes', 'Problems'], ...list.map((x) => [safe(x.d.name), PILE[x.pile], x.why, x.d.pages, x.minutes, x.issues.map((i) => i.text).join('; ')])].map((r) => r.map(q).join(',')).join('\n')); console.log(`Saved ${report}`); }
})();
