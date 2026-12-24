// Runs the PDF reader over a folder and saves what it found, so the page shows results the reader really produced.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), { inspect } = require('../src/pdf.js');
(async () => {
  const dir = process.argv[2], out = [];
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.pdf')).sort()) { const b = fs.readFileSync(path.join(dir, f)); out.push({ ...await inspect(new Uint8Array(b), f), hash: crypto.createHash('sha256').update(b).digest('hex').slice(0, 16) }); }
  fs.writeFileSync(path.join(__dirname, '../data/sample.js'), `window.SAMPLE=${JSON.stringify(out)};\n`); console.log(out.length, 'files read');
})();
