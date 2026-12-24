(() => {
  const { sort, plan, RATES, DEADLINES } = Triage;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const many = (n, one, more = `${one}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? one : more}`;
  const span = (m) => (m < 60 ? many(Math.round(m), 'minute') : m < 600 ? `${(m / 60).toFixed(1).replace('.0', '')} ${m === 60 ? 'hour' : 'hours'}` : many(Math.round(m / 60), 'hour'));
  const title = (n) => { const s = n.split('/').pop().replace(/\.pdf$/i, '').replace(/[-_]+/g, ' ').trim(); return s ? s[0].toUpperCase() + s.slice(1) : n; };
  const PILES = [['fix', 'Fix first', 'People need these to get a service.'], ['old', 'Retire', 'A newer edition is up. Archive or remove these.'], ['excused', 'May be excused', 'Older, and not part of a current service.'], ['keep', 'Check by hand', 'Nothing left for a machine to find.']];
  let docs = SAMPLE, use = {}, rates = { ...RATES }, who = 'large', open = null, list;

  function draw() {
    list = sort(docs, { deadline: DEADLINES[who][0], use, rates });
    const fix = list.filter((x) => x.pile === 'fix'), total = fix.reduce((t, x) => t + x.minutes, 0), all = list.reduce((t, x) => t + x.minutes, 0);
    if (open === null && fix[0]) open = fix[0].d.name;
    $('headline').textContent = fix.length ? `Fix ${fix.length} of these ${docs.length} PDFs first.` : `None of these ${docs.length} PDFs has to be fixed first.`;
    $('sub').textContent = fix.length ? `That is about ${span(total)} of work. Repairing every file would take ${span(all)}.` : '';
    $('desk').innerHTML = PILES.map(([k, name, about]) => { const l = list.filter((x) => x.pile === k); return `<div class="pile ${k}"><h2>${name} <b>${l.length}</b></h2><p>${about}</p><div class="tray">${l.map(sheet).join('') || '<p class="empty">Nothing here.</p>'}</div></div>`; }).join('');
    time(fix); $('save').hidden = !list.length;
  }
  // A thick file looks thick: one edge for each doubling of its pages.
  function sheet(x) {
    const on = x.d.name === open, edges = Math.min(7, Math.round(Math.log2(x.d.pages + 1)));
    return `<article class="${on ? 'on' : ''}"><button type="button" data-n="${esc(x.d.name)}" aria-expanded="${on}" style="--e:${edges * 2}px"><b>${esc(title(x.d.name))}</b><span>${many(x.d.pages, 'page')}${x.minutes && x.pile === 'fix' ? `, ${span(x.minutes)}` : ''}</span></button>${on ? `<div class="more"><p>${esc(x.why)}</p>${x.issues.length ? `<ul>${x.issues.map((i) => `<li>${esc(i.text)}</li>`).join('')}</ul>` : ''}<p class="date">${x.d.made ? `Made ${new Date(`${x.d.made}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}.` : 'No date in the file.'}</p>${x.issues.length ? `<label><input type="checkbox" data-u="${esc(x.d.name)}"${x.inUse ? ' checked' : ''}> People use this to get a service</label>` : ''}</div>` : ''}</article>`;
  }

  function time(fix) {
    const hours = +$('hours').value, [deadline] = DEADLINES[who], now = Date.now(), p = plan(fix, { hours, from: now, deadline });
    const day = (t) => new Date(t).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
    $('hoursay').textContent = hours;
    $('answer').textContent = !fix.length ? 'There is nothing in the first pile.' : !hours ? `You need ${p.perWeek.toFixed(1)} hours a week to finish the first pile by ${day(Date.parse(deadline))}.`
      : p.enough ? `Yes. At ${hours} ${hours === 1 ? 'hour' : 'hours'} a week the first pile is done around ${day(p.finish)}. The deadline is ${day(Date.parse(deadline))}.`
        : `No. At ${hours} ${hours === 1 ? 'hour' : 'hours'} a week you finish ${p.done} of ${fix.length} by ${day(Date.parse(deadline))}. You need ${p.perWeek.toFixed(1)} hours a week.`;
  }

  $('desk').onclick = (e) => { const b = e.target.closest('[data-n]'); if (!b) return; const n = b.dataset.n; open = open === n ? '' : n; draw(); [...document.querySelectorAll('[data-n]')].find((x) => x.dataset.n === n)?.focus({ preventScroll: true }); };
  $('desk').onchange = (e) => { const n = e.target.dataset.u; if (n === undefined) return; use[n] = e.target.checked; draw(); [...document.querySelectorAll('[data-u]')].find((x) => x.dataset.u === n)?.focus({ preventScroll: true }); };
  $('who').innerHTML = Object.entries(DEADLINES).map(([k, [, l]]) => `<option value="${k}">${l}</option>`).join('');
  $('who').onchange = () => { who = $('who').value; draw(); }; $('hours').oninput = () => time(list.filter((x) => x.pile === 'fix'));
  $('rates').innerHTML = [['scan', 'A scanned page'], ['tags', 'A page with no tags'], ['alt', 'A picture description'], ['table', 'A table'], ['field', 'A form field'], ['small', 'A title or language']].map(([k, l]) => `<label>${l}<input type="number" min="0" step="1" value="${RATES[k]}" data-r="${k}"></label>`).join('');
  $('rates').oninput = (e) => { rates[e.target.dataset.r] = Math.max(0, +e.target.value || 0); draw(); };

  $('file').onchange = async (e) => {
    const files = [...e.target.files]; if (!files.length) return; const next = [], bad = [];
    for (const [i, f] of files.entries()) {
      $('said').textContent = `Reading ${i + 1} of ${files.length}.`;
      try { const b = new Uint8Array(await f.arrayBuffer()), d = await Pdf.inspect(b, f.name); d.hash = crypto.subtle ? [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map((x) => x.toString(16).padStart(2, '0')).join('') : ''; next.push(d); } catch { bad.push(f.name); }
    }
    $('said').textContent = `${many(next.length, 'file')} read.${bad.length ? ` Could not read ${bad.join(', ')}.` : ''}`;
    if (next.length) { docs = next; use = {}; open = null; $('reset').hidden = false; draw(); scrollTo({ top: 0 }); }
  };
  $('reset').onclick = () => { docs = SAMPLE; use = {}; open = null; $('file').value = ''; $('reset').hidden = true; $('said').textContent = ''; draw(); scrollTo({ top: 0 }); };
  $('save').onclick = () => {
    const q = (s) => (/[",\n]/.test(String(s)) ? `"${String(s).replace(/"/g, '""')}"` : s), safe = (s) => (/^[=+@-]/.test(s) ? `'${s}` : s), name = Object.fromEntries(PILES.map(([k, n]) => [k, n]));
    const order = PILES.map((p) => p[0]), body = [...list].sort((a, b) => order.indexOf(a.pile) - order.indexOf(b.pile)).map((x) => [safe(x.d.name), name[x.pile], x.why, x.d.pages, x.minutes, x.issues.map((i) => i.text).join('; ')]);
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([[['File', 'Do', 'Why', 'Pages', 'Minutes', 'Problems'], ...body].map((r) => r.map(q).join(',')).join('\r\n')], { type: 'text/csv' })); a.download = 'pdf-worklist.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  draw();
})();
