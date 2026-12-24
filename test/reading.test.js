const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const P = require('../src/pdf.js'), T = require('../src/triage.js');
const read = (n) => P.inspect(new Uint8Array(fs.readFileSync(path.join(__dirname, 'files', n))), n);
const doc = (name, o = {}) => ({ name, pages: 2, scanned: 0, tagged: false, lang: '', title: '', made: '2024-01-01', figures: 0, noAlt: 0, tables: 0, noHeader: 0, headings: 0, fields: 0, noLabel: 0, ...o });
const pile = (docs, o) => Object.fromEntries(T.sort(docs, o).map((x) => [x.d.name, x.pile]));

test('counts form fields and the ones with no label', async () => { const d = await read('property-tax-appeal-form.pdf'); assert.deepEqual([d.fields, d.noLabel, d.pages, d.tagged, d.lang], [22, 13, 4, true, 'en-US']); });
test('spots a scan', async () => { const d = await read('dog-license-form.pdf'); assert.deepEqual([d.scanned, d.pages, d.tagged], [1, 1, false]); });
test('counts tables and pictures that need work', async () => { const d = await read('budget-2026.pdf'); assert.deepEqual([d.pages, d.tables, d.noHeader, d.figures, d.noAlt, d.made], [96, 41, 38, 12, 12, '2025-11-20']); });
test('a good file has no issues', async () => assert.deepEqual(T.issues(await read('snow-emergency-routes.pdf')), []));
test('a missing title is found', async () => assert.deepEqual(T.issues(await read('park-shelter-rental-request.pdf')).map((i) => i.id), ['title']));
test('refuses a file that is not a PDF', async () => assert.rejects(P.inspect(new TextEncoder().encode('nope'), 'x'), /not a PDF/));
test('reads names, strings and references', () => { const [v] = P.value('<< /A#20B (x\\)y\\051) /C 4 0 R /D [1 -2.5 true] /E <FEFF00E9> >>', 0); assert.equal(v['A B'], 'x)y)'); assert.equal(v.C.ref, 4); assert.deepEqual(v.D, [1, -2.5, true]); assert.equal(v.E, 'é'); });
test('forms and service names go first, older records may be excused', () => assert.deepEqual(pile([doc('pet-form.pdf'), doc('survey.pdf', { fields: 3 }), doc('town-history.pdf')]), { 'pet-form.pdf': 'fix', 'survey.pdf': 'fix', 'town-history.pdf': 'excused' }));
test('older editions retire, but dated minutes do not', () => {
  assert.deepEqual(pile([doc('budget-2024.pdf'), doc('budget-2025 final.pdf')]), { 'budget-2024.pdf': 'old', 'budget-2025 final.pdf': 'excused' });
  assert.equal(pile([doc('minutes-2019-03-05.pdf'), doc('minutes-2026-11-10.pdf')])['minutes-2019-03-05.pdf'], 'excused');
});
test('a file made after the deadline is never excused', () => assert.equal(pile([doc('town-history.pdf', { made: '2027-05-01' })])['town-history.pdf'], 'fix'));
test('the person in charge can overrule the guess', () => { assert.equal(pile([doc('budget-2024.pdf'), doc('budget-2025.pdf')], { use: { 'budget-2024.pdf': true } })['budget-2024.pdf'], 'fix'); assert.equal(pile([doc('pet-form.pdf')], { use: { 'pet-form.pdf': false } })['pet-form.pdf'], 'excused'); });
test('the plan says where the hours run out', () => { const l = [{ minutes: 60 }, { minutes: 60 }, { minutes: 600 }], p = T.plan(l, { hours: 1, from: Date.parse('2027-04-12'), deadline: '2027-04-26' }); assert.equal(p.done, 2); assert.equal(p.enough, false); assert.equal(p.perWeek, 6); });
