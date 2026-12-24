/* Reads just enough of a PDF to judge whether a screen reader can use it. No library and no upload.
   Works in a browser and in Node, because both can unzip streams with DecompressionStream. */
(function (root) {
  'use strict';
  const latin = (b) => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return s; };
  const ref = (n) => ({ ref: n });
  class Name { constructor(v) { this.v = v; } }

  // ---- one PDF value, starting at i ----
  function value(s, i) {
    const skip = () => { for (;;) { while (i < s.length && /[\s\0]/.test(s[i])) i++; if (s[i] === '%') { while (i < s.length && s[i] !== '\n' && s[i] !== '\r') i++; } else return; } };
    const read = () => {
      skip(); const c = s[i];
      if (c === '<' && s[i + 1] === '<') { i += 2; const o = {}; for (;;) { skip(); if (i >= s.length) return o; if (s[i] === '>') { i += 2; return o; } const k = read(); if (!(k instanceof Name)) { if (k === undefined) return o; continue; } o[k.v] = read(); } }
      if (c === '[') { i++; const l = []; for (;;) { skip(); if (i >= s.length || s[i] === ']') { i++; return l; } const v = read(); if (v === undefined) return l; l.push(v); } }
      if (c === '/') { let e = i + 1; while (e < s.length && !/[\s\0()<>[\]{}/%]/.test(s[e])) e++; const v = s.slice(i + 1, e).replace(/#([0-9a-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))); i = e; return new Name(v); }
      if (c === '(') { let d = 1, out = ''; i++; while (i < s.length) { const x = s[i++]; if (x === '\\') { const y = s[i++]; if (/[0-7]/.test(y)) { let o = y; while (o.length < 3 && /[0-7]/.test(s[i])) o += s[i++]; out += String.fromCharCode(parseInt(o, 8) & 255); } else if (y === '\r' || y === '\n') { if (y === '\r' && s[i] === '\n') i++; } else out += { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f' }[y] || y; } else if (x === '(') { d++; out += x; } else if (x === ')') { if (!--d) break; out += x; } else out += x; } return text(out); }
      if (c === '<') { const e = s.indexOf('>', i); let h = s.slice(i + 1, e).replace(/\s/g, ''); if (h.length & 1) h += '0'; i = e + 1; return text(h.replace(/../g, (x) => String.fromCharCode(parseInt(x, 16)))); }
      const m = /^(\d+)\s+(\d+)\s+R(?![A-Za-z])/.exec(s.slice(i, i + 24)); if (m) { i += m[0].length; return ref(+m[1]); }
      const w = /^[^\s\0()<>[\]{}/%]+/.exec(s.slice(i, i + 64)); if (!w) { i++; return undefined; } i += w[0].length;
      return w[0] === 'true' ? true : w[0] === 'false' ? false : w[0] === 'null' ? null : Number.isNaN(+w[0]) ? undefined : +w[0];
    };
    const v = read(); return [v, i];
  }
  function text(s) {
    if (s.startsWith('\xfe\xff')) { let o = ''; for (let i = 2; i + 1 < s.length; i += 2) o += String.fromCharCode((s.charCodeAt(i) << 8) | s.charCodeAt(i + 1)); return o; }
    if (s.startsWith('\xef\xbb\xbf')) return new TextDecoder().decode(Uint8Array.from(s.slice(3), (c) => c.charCodeAt(0)));
    return s;
  }

  async function inflate(b) {
    const ds = new DecompressionStream('deflate'), w = ds.writable.getWriter(); w.write(b).catch(() => {}); w.close().catch(() => {});
    const parts = [], r = ds.readable.getReader(); let n = 0;
    try { for (;;) { const { done, value: v } = await r.read(); if (done) break; parts.push(v); n += v.length; } } catch { /* padding after the data is common and harmless */ }
    const out = new Uint8Array(n); let i = 0; for (const p of parts) { out.set(p, i); i += p.length; } return out;
  }

  async function open(bytes) {
    const s = latin(bytes); if (!s.slice(0, 1024).includes('%PDF-')) throw new Error('This is not a PDF.');
    const objs = new Map(), streams = new Map(); let trailer = {}; let m;
    const re = /(?:^|[\s\0>])(\d+)[ \t\r\n]+(\d+)[ \t\r\n]+obj\b/g;
    while ((m = re.exec(s))) {
      const [v, end] = value(s, re.lastIndex); objs.set(+m[1], v);
      const st = /^\s*stream(\r\n|\n|\r)/.exec(s.slice(end, end + 40));
      if (st && v && typeof v === 'object') {
        const from = end + st[0].length, given = typeof v.Length === 'number' ? v.Length : -1;
        const to = given >= 0 && /^\s*endstream/.test(s.slice(from + given, from + given + 14)) ? from + given : s.indexOf('endstream', from);
        streams.set(+m[1], [from, to < 0 ? s.length : to]); re.lastIndex = to < 0 ? s.length : to;
        if (v.Type instanceof Name && v.Type.v === 'XRef') trailer = { ...v, ...trailer, Root: v.Root || trailer.Root, Info: v.Info || trailer.Info, Encrypt: v.Encrypt || trailer.Encrypt };
      } else re.lastIndex = Math.max(re.lastIndex, end);
    }
    for (const t of s.matchAll(/\btrailer\b/g)) { const [v] = value(s, t.index + 7); if (v && typeof v === 'object') trailer = { ...trailer, ...v }; }
    if (!trailer.Encrypt) for (const [n, [a, b]] of streams) {
      const d = objs.get(n); if (!(d.Type instanceof Name) || d.Type.v !== 'ObjStm') continue;
      const raw = bytes.subarray(a, b), body = latin(d.Filter ? await inflate(raw) : raw), head = body.slice(0, d.First).trim().split(/\s+/).map(Number);
      for (let k = 0; k + 1 < head.length; k += 2) if (!objs.has(head[k]) || !streams.has(head[k])) { const [v] = value(body, d.First + head[k + 1]); if (!objs.has(head[k]) || v !== undefined) objs.set(head[k], v); }
    }
    const get = (v) => { let k = 0; while (v && v.ref !== undefined && k++ < 20) v = objs.get(v.ref); return v; };
    const stream = async (r) => { const at = r && streams.get(r.ref); if (!at) return ''; const d = objs.get(r.ref), raw = bytes.subarray(...at); return latin(d.Filter ? await inflate(raw) : raw); };
    let cat = get(trailer.Root); if (!cat || !cat.Pages) for (const v of objs.values()) if (v && v.Type instanceof Name && v.Type.v === 'Catalog') cat = v;
    return { get, stream, cat: cat || {}, info: get(trailer.Info) || {}, locked: !!trailer.Encrypt, objs };
  }

  const nm = (v) => (v instanceof Name ? v.v : '');
  const day = (s) => { const m = /(\d{4})(\d{2})?(\d{2})?/.exec(String(s || '')); return m && +m[1] > 1985 && +m[1] < 2100 ? `${m[1]}-${m[2] || '01'}-${m[3] || '01'}` : ''; };

  async function inspect(bytes, name) {
    const p = await open(bytes), { get, cat } = p;
    const out = { name, bytes: bytes.length, pages: 0, scanned: 0, tagged: false, lang: '', title: '', made: '', changed: '', figures: 0, noAlt: 0, tables: 0, noHeader: 0, headings: 0, fields: 0, noLabel: 0, locked: p.locked, bookmarks: !!get(cat.Outlines) };
    const mark = get(cat.MarkInfo) || {}, tree = get(cat.StructTreeRoot);
    out.tagged = !!tree && get(mark.Marked) !== false; out.lang = String(get(cat.Lang) || '');
    out.made = day(get(p.info.CreationDate)); out.changed = day(get(p.info.ModDate));
    out.title = p.locked ? '' : String(get(p.info.Title) || '').trim();
    if (cat.Metadata && !p.locked) { const x = await p.stream(cat.Metadata), t = /<dc:title>[\s\S]*?<rdf:li[^>]*>([^<]*)</.exec(x); if (!out.title && t) out.title = t[1].trim(); }
    // pages: a page with a picture and no font is a scan
    const seen = new Set(), unsure = [];
    const walk = (r, inherit) => {
      const n = get(r); if (!n || seen.has(n)) return; seen.add(n); const res = get(n.Resources) || inherit;
      if (n.Kids) { for (const k of get(n.Kids) || []) walk(k, res); return; }
      out.pages++; const fonts = Object.keys(get((res || {}).Font) || {}).length; let pic = false, deep = 0;
      for (const x of Object.values(get((res || {}).XObject) || {})) { const o = get(x); if (!o) continue; if (nm(o.Subtype) === 'Image') pic = true; if (nm(o.Subtype) === 'Form') { const r2 = get(o.Resources) || {}; deep += Object.keys(get(r2.Font) || {}).length; if (Object.values(get(r2.XObject) || {}).some((y) => nm((get(y) || {}).Subtype) === 'Image')) pic = true; } }
      if (pic && !deep) { if (!fonts) out.scanned++; else unsure.push(n.Contents); }
    };
    walk(cat.Pages);
    // Software often lists a font on a page that never uses it, so look for drawn text. Hidden text from OCR counts.
    if (!p.locked) for (const c of unsure) { const l = Array.isArray(get(c)) ? get(c) : [c]; let s = ''; for (const r of l) s += `\n${await p.stream(r)}`; if (s && !/[)>\]]\s*(?:Tj|TJ|'|")(?![A-Za-z])/.test(s)) out.scanned++; }
    // tags: headings, figures with descriptions, tables with header cells
    if (tree) {
      const map = get(tree.RoleMap) || {}, role = (v) => { let r = nm(v), k = 0; while (map[r] && nm(get(map[r])) !== r && k++ < 8) r = nm(get(map[r])); return r; }, done = new Set(); let guard = 0;
      const visit = (r, table) => {
        const stack = [[r, table]];
        while (stack.length && guard++ < 400000) {
          const [x, t] = stack.pop(), n = get(x);
          if (Array.isArray(n)) { for (const k of n) stack.push([k, t]); continue; }
          if (!n || typeof n !== 'object' || n.ref !== undefined || done.has(n)) continue; done.add(n);
          const kind = role(get(n.S)); let tt = t;
          if (/^H[1-6]?$/.test(kind)) out.headings++;
          if (kind === 'Figure') { out.figures++; if (!String(get(n.Alt) || get(n.ActualText) || '').trim()) out.noAlt++; }
          if (kind === 'Table') { tt = { th: false }; tables.push(tt); }
          if (kind === 'TH' && t) t.th = true;
          if (n.K !== undefined) stack.push([n.K, tt]);
        }
      }, tables = [];
      visit(tree.K, null); out.tables = tables.length; out.noHeader = tables.filter((t) => !t.th).length;
    }
    const form = get(cat.AcroForm);
    if (form) { const f = (r, named) => { const n = get(r); if (!n || seen.has(n)) return; seen.add(n); const kids2 = (get(n.Kids) || []).filter((k) => (get(k) || {}).T !== undefined), tip = named || !!String(get(n.TU) || '').trim(); if (kids2.length) { for (const k of kids2) f(k, false); return; } if (nm(get(n.FT)) === 'Sig' && n.V !== undefined) return; out.fields++; if (!tip) out.noLabel++; }; for (const r of get(form.Fields) || []) f(r, false); }
    return out;
  }

  const api = { open, inspect, value };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Pdf = api;
})(typeof window === 'undefined' ? globalThis : window);
