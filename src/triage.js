/* Decides what to do with each PDF first, using what the file contains and the federal rule's exceptions. No page code. */
(function (root) {
  'use strict';
  const RATES = { scan: 20, tags: 8, alt: 3, table: 10, field: 4, small: 2 }; // minutes, a starting guess the user can change
  const DEADLINES = { large: ['2027-04-26', '50,000 people or more'], small: ['2028-04-26', 'Under 50,000 people, or a special district'] };
  const USE = /\b(appl(?:y|ication|ications)|permit|licen[cs]e|form|registration|register|enroll(?:ment)?|request|claim|appeal|complaint|benefits?|eligibility|waiver|ballot|voter|pay(?:ment)?|bill|rates?|schedule|guide|how to)\b/i;
  const many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;

  function issues(d) {
    const out = [], add = (id, text, count, part) => out.push({ id, text, count, part });
    if (d.locked) add('locked', 'Locked, so a screen reader may be shut out', 1, 'small');
    if (d.scanned) add('scan', d.scanned === d.pages ? 'Every page is a picture with no text' : `${many(d.scanned, 'page')} ${d.scanned === 1 ? 'is a picture' : 'are pictures'} with no text`, d.scanned, 'scan');
    if (!d.tagged) add('tags', 'No tags, so there is no reading order', Math.max(0, d.pages - d.scanned), 'tags');
    if (d.noAlt) add('alt', `${many(d.noAlt, 'picture')} with no description`, d.noAlt, 'alt');
    if (d.noHeader) add('table', `${many(d.noHeader, 'table')} with no header cells`, d.noHeader, 'table');
    if (d.noLabel) add('field', `${many(d.noLabel, 'form field')} with no label`, d.noLabel, 'field');
    if (d.tagged && !d.headings && d.pages > 3) add('headings', 'No headings to move between', d.pages, 'small');
    if (!d.lang) add('lang', 'Language not set', 1, 'small');
    if (!d.title) add('title', 'No title', 1, 'small');
    return out;
  }
  const minutes = (list, rates = RATES) => list.reduce((t, i) => t + i.count * (rates[i.part] ?? RATES[i.part]), 0);

  // "Budget 2024 final v2.pdf" and "budget-2023.pdf" are the same document in two years.
  // Files dated to the day, such as meeting minutes, are separate records and never replace each other.
  const family = (n) => (/(?:19|20)\d{2}[-_. ]?(?:0[1-9]|1[0-2])[-_. ]?(?:0[1-9]|[12]\d|3[01])(?!\d)|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[-_. ]+\d{1,2}[-_., ]+(?:19|20)\d{2}/i.test(n) ? '' : n).toLowerCase().replace(/\.pdf$/, '').replace(/(?:^|[^a-z])(?:19|20)\d{2}(?:[-_ ]?(?:19|20)?\d{2})?(?=$|[^0-9])/g, ' ').replace(/\b(final|draft|copy|rev(?:ised)?|new|old|updated?|v\d+|\d+)\b/g, ' ').replace(/[^a-z]+/g, ' ').trim();
  const yearOf = (d) => { const m = /(?:19|20)\d{2}/.exec(d.name); return m ? m[0] : (d.made || '').slice(0, 4); };
  const guessUse = (d) => d.fields > 0 || USE.test(d.name.replace(/[-_]+/g, ' '));

  /* fix: people need it now. keep: passes the machine checks. old: a newer edition exists.
     excused: posted before the deadline and not in use, which the rule may exempt. */
  function sort(docs, { deadline = DEADLINES.large[0], use = {}, rates = RATES } = {}) {
    const newest = new Map(), first = new Map();
    for (const d of docs) { const f = family(d.name), y = yearOf(d); if (f && y && (!newest.has(f) || y > newest.get(f)[0])) newest.set(f, [y, d]); }
    return docs.map((d) => {
      const list = issues(d), f = family(d.name), n = newest.get(f), inUse = use[d.name] ?? null, guess = guessUse(d);
      const twin = d.hash && first.has(d.hash) ? first.get(d.hash) : null; if (d.hash && !twin) first.set(d.hash, d);
      const older = n && n[1] !== d && yearOf(d) < n[0] ? n[1] : null;
      let pile, why;
      if (inUse === null && twin) { pile = 'old'; why = `Same file as ${twin.name}.`; }
      else if (inUse === null && older) { pile = 'old'; why = `A newer edition is here: ${older.name}.`; }
      else if (!list.length) { pile = 'keep'; why = 'Passes every check a machine can make.'; }
      else if (inUse ?? guess) { pile = 'fix'; why = inUse ? 'You marked it as in use.' : d.fields ? 'It is a form people fill in.' : 'Its name suggests people use it to get a service.'; }
      else if (!d.made || d.made < deadline) { pile = 'excused'; why = d.made ? 'Made before the deadline, and it does not look like part of a current service.' : 'It does not look like part of a current service. The file has no date, so confirm when it was posted.'; }
      else { pile = 'fix'; why = 'Made after the deadline.'; }
      return { d, issues: list, minutes: minutes(list, rates), pile, why, inUse: inUse ?? (pile === 'fix' ? true : guess) };
    }).sort((a, b) => (b.d.fields > 0) - (a.d.fields > 0) || a.minutes - b.minutes);
  }

  // Works through the fix pile in order and says where the hours run out.
  function plan(list, { hours, from, deadline }) {
    const weeks = Math.max(0, (Date.parse(deadline) - from) / 604800000), have = weeks * hours * 60, need = list.reduce((t, x) => t + x.minutes, 0); let sum = 0, done = 0;
    for (const x of list) { if (sum + x.minutes > have) break; sum += x.minutes; done++; }
    return { weeks, have, need, done, enough: need <= have, perWeek: weeks ? need / 60 / weeks : Infinity, finish: hours ? from + (need / 60 / hours) * 604800000 : null };
  }

  const api = { issues, minutes, sort, plan, family, guessUse, RATES, DEADLINES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Triage = api;
})(typeof window === 'undefined' ? globalThis : window);
