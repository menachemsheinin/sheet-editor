/* כלי טקסט: תיבות טקסט עם עברית/RTL, גופנים מהמחשב, עריכה ישירות על הגיליון.
   פריט: type:'text', text, font, size(pt), bold, italic, underline, color, align, dir('auto'|'rtl'|'ltr'), lh, ls(em*100), fixedH. */
(function () {
  const A = window.App, $ = id => document.getElementById(id), cv = $('canvas'), PT = 25.4 / 72;
  const FONTS = ['Arial', 'Tahoma', 'Segoe UI', 'Calibri', 'Verdana', 'David', 'Miriam', 'Narkisim', 'Frank Ruehl', 'Gisha', 'Rod', 'Times New Roman', 'Georgia', 'Century Gothic', 'Franklin Gothic Medium', 'Impact', 'Courier New', 'Consolas', 'sans-serif', 'serif', 'monospace'];
  A.localFonts = [];
  const fontList = () => { const b = Object.keys(A.BUNDLED || {}); return [...new Set([...b, ...FONTS, ...A.localFonts])]; };
  const fontOptions = () => fontList().map(f => `<option value="${f}">${A.BUNDLED && A.BUNDLED[f] ? 'גופן חופשי מצורף' : (A.localFonts.includes(f) ? 'מותקן במחשב' : '')}</option>`).join('');
  // זיהוי אוטומטי של גופני המחשב (Chrome/Edge): ההרשאה נשאלת פעם אחת ונשמרת
  let fontsTried = false;
  A.loadLocalFonts = async (gesture) => {
    if (!window.queryLocalFonts) return false;
    try {
      const st = navigator.permissions && await navigator.permissions.query({ name: 'local-fonts' }).catch(() => null);
      if (st && st.state === 'denied') return false;
      if (st && st.state !== 'granted' && !gesture) return false;
      if (fontsTried && !gesture) return false; fontsTried = true;
      const fs = await window.queryLocalFonts(); A.localFonts = [...new Set(fs.map(f => f.family))].sort((a, b) => a.localeCompare(b));
      return true;
    } catch (e) { return false; }
  };
  A.loadLocalFonts(false);
  const DEF = () => ({ font: 'Arial', size: Math.max(8, Math.round(A.doc.w / 841 * 36)), bold: false, italic: false, underline: false, color: '#000000', align: 'start', dir: 'auto', lh: 1.2, ls: 0 });

  /* ---- CSS משותף למסך ולייצוא; k = פיקסלים למ"מ ---- */
  A.textCss = (it, k) => {
    const fam = famOf(it.font);
    const rtl = it.dir === 'rtl', ltr = it.dir === 'ltr';
    return `font-family:${fam},sans-serif;font-size:${it.size * PT * k}px;line-height:${it.lh || 1.2};letter-spacing:${(it.ls || 0) / 100}em;color:${it.color};` +
      `font-weight:${it.bold ? 700 : 400};font-style:${it.italic ? 'italic' : 'normal'};text-decoration:${it.underline ? 'underline' : 'none'};` +
      `text-align:${it.align === 'start' ? 'start' : it.align};white-space:pre-wrap;overflow-wrap:break-word;margin:0;box-sizing:border-box;padding:${(it.pad || 0) * k}px;` +
      (rtl ? 'direction:rtl;unicode-bidi:normal;' : ltr ? 'direction:ltr;unicode-bidi:normal;' : 'unicode-bidi:plaintext;');
  };

  let editing = null;
  /* ---- קטעי עיצוב מקומי (runs): it.runs = [{t, b,i,u (בוליאני), c (צבע), s (יחס לגודל התיבה), f (גופן), h (צבע סימון)}] — נשמרים רק הבדלים מהעיצוב הבסיסי ---- */
  const famOf = f => /[,"']/.test(f) ? f.replace(/"/g, "'") : `'${f}'`;
  const colorCtx = document.createElement('canvas').getContext('2d');
  const toHex = c => {
    if (!c) return null; colorCtx.fillStyle = '#000000'; colorCtx.fillStyle = c; const v = colorCtx.fillStyle; if (/^#/.test(v)) return v;
    const m = v.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(',').map(parseFloat); if (p.length > 3 && p[3] === 0) return null;
    return '#' + p.slice(0, 3).map(x => Math.round(x).toString(16).padStart(2, '0')).join('');
  };
  const RK = ['b', 'i', 'u', 'c', 's', 'f', 'h'], hasFmt = r => RK.some(k => r[k] !== undefined);
  const baseOf = (it, k) => ({ b: !!it.bold, i: !!it.italic, u: !!it.underline, c: it.color, f: it.font, s: 1 })[k];
  const runCss = r => (r.b !== undefined ? `font-weight:${r.b ? 700 : 400};` : '') + (r.i !== undefined ? `font-style:${r.i ? 'italic' : 'normal'};` : '') + (r.u !== undefined ? `text-decoration:${r.u ? 'underline' : 'none'};` : '') +
    (r.c ? `color:${r.c};` : '') + (r.s ? `font-size:${r.s}em;` : '') + (r.f ? `font-family:${famOf(r.f)},sans-serif;` : '') + (r.h ? `background:${r.h};` : '');
  const escH = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  A.textHtml = it => it.runs ? it.runs.map(r => hasFmt(r) ? `<span style="${runCss(r)}">${escH(r.t)}</span>` : escH(r.t)).join('') : escH(it.text || '');
  const runsOf = it => it.runs || [{ t: it.text || '' }];
  function setRuns(it, runs) {
    const out = [];
    runs.forEach(r => {
      if (!r.t) return; const n = { t: r.t };
      RK.forEach(k => { let v = r[k]; if (v === undefined || v === null || v === '') return; if (k === 's') { v = Math.round(v * 1000) / 1000; if (Math.abs(v - 1) < .005) return; } else if (v === baseOf(it, k)) return; n[k] = v; });
      const p = out[out.length - 1]; if (p && RK.every(k => p[k] === n[k])) p.t += n.t; else out.push(n);
    });
    it.text = out.map(r => r.t).join(''); if (out.some(hasFmt)) it.runs = out; else delete it.runs;
  }
  A.textNorm = it => setRuns(it, runsOf(it));
  const stripRuns = (it, ks) => { if (!it.runs) return; it.runs.forEach(r => ks.forEach(k => delete r[k])); setRuns(it, it.runs); };
  A.textStrip = stripRuns;
  /* שינוי טקסט שלם (למשל מתיבת הטקסט שבפאנל) תוך שמירת העיצוב המקומי: משווים תחילית וסיומת משותפות */
  function setTextKeep(it, nt) {
    if (!it.runs) { it.text = nt; return; }
    const old = it.text || ''; let a = 0; while (a < old.length && a < nt.length && old[a] === nt[a]) a++;
    let b = 0; while (b < old.length - a && b < nt.length - a && old[old.length - 1 - b] === nt[nt.length - 1 - b]) b++;
    const ins = nt.slice(a, nt.length - b), out = []; let pos = 0, put = false;
    const put1 = r => { if (!put) { put = true; if (ins) out.push(Object.assign({}, r, { t: ins })); } };
    runsOf(it).forEach(r => {
      const s = pos, e = pos + r.t.length; pos = e;
      if (e <= a) { out.push(r); return; }
      if (s < a) { out.push(Object.assign({}, r, { t: r.t.slice(0, a - s) })); }
      put1(r);
      const keepFrom = old.length - b; if (e > keepFrom) out.push(Object.assign({}, r, { t: r.t.slice(Math.max(0, keepFrom - s)) }));
    });
    if (!put) { const l = out[out.length - 1] || {}; put1(Object.assign({}, l)); }
    setRuns(it, out);
  }
  function styleOf(n, st) {
    const s = Object.assign({}, st), x = n.style, tg = n.nodeName;
    if (tg === 'B' || tg === 'STRONG') s.b = true; if (tg === 'I' || tg === 'EM') s.i = true; if (tg === 'U') s.u = true;
    if (x) {
      if (x.fontWeight) s.b = x.fontWeight === 'bold' || +x.fontWeight >= 600;
      if (x.fontStyle) s.i = /italic|oblique/.test(x.fontStyle);
      const td = x.textDecorationLine || x.textDecoration; if (td) s.u = /underline/.test(td);
      if (x.color) { const c = toHex(x.color); if (c) s.c = c; }
      if (x.backgroundColor) { const c = toHex(x.backgroundColor); if (c) s.h = c; }
      if (x.fontFamily) { const f = x.fontFamily.split(',')[0].replace(/["']/g, '').trim(); if (f && !/^(inherit|initial|sans-serif|serif|monospace|system-ui)$/i.test(f)) s.f = f; }
      if (/em$|%$/.test(x.fontSize)) s.s = (st.s || 1) * (/%$/.test(x.fontSize) ? parseFloat(x.fontSize) / 100 : parseFloat(x.fontSize));
    }
    return s;
  }
  function parseDom(root) {
    const out = [], skip = root.lastChild && root.lastChild.nodeName === 'BR' ? root.lastChild : null;
    const walk = (n, st) => {
      if (n === skip) return;
      if (n.nodeType === 3) { if (n.data) out.push(Object.assign({ t: n.data }, st)); return; }
      if (n.nodeType !== 1) return;
      if (n.nodeName === 'BR') { out.push(Object.assign({ t: '\n' }, st)); return; }
      if (/^(DIV|P)$/.test(n.nodeName) && out.length && !/\n$/.test(out[out.length - 1].t)) out.push({ t: '\n' });
      const s = styleOf(n, st); n.childNodes.forEach(c => walk(c, s));
    };
    root.childNodes.forEach(c => walk(c, {})); return out;
  }
  const flatLen = f => { let n = 0; const w = x => { if (x.nodeType === 3) n += x.data.length; else if (x.nodeName === 'BR') n += 1; else x.childNodes.forEach(w); }; w(f); return n; };
  function domPos(t, pos) {
    let rem = pos; const w = n => {
      if (n.nodeType === 3) { if (rem <= n.data.length) return [n, rem]; rem -= n.data.length; return null; }
      if (n.nodeName === 'BR') { if (rem === 0) return [n.parentNode, [...n.parentNode.childNodes].indexOf(n)]; rem -= 1; return null; }
      for (const c of n.childNodes) { const r = w(c); if (r) return r; } return null;
    };
    return w(t) || [t, t.childNodes.length];
  }
  const setDomSel = (t, s, e) => { const a = domPos(t, s), b = domPos(t, e), r = document.createRange(); r.setStart(a[0], a[1]); r.setEnd(b[0], b[1]); const g = getSelection(); g.removeAllRanges(); g.addRange(r); };
  const editHtml = it => A.textHtml(it) + (/\n$/.test(it.text || '') ? '<br>' : '');
  let selR = null, selRaf = 0;
  const editIt = () => editing && A.doc.items.find(i => i.id === editing), editT = () => { const el = editing && A.domOf(editing); return el && el.children[3]; };
  function onSelChange() {
    const t = editT(), it = editIt(); if (!t || !it) return; const g = getSelection(); if (!g.rangeCount || !t.contains(g.anchorNode) || !t.contains(g.focusNode)) return;
    const r = g.getRangeAt(0), off = (nd, o) => { const q = document.createRange(); q.setStart(t, 0); q.setEnd(nd, o); return Math.min(flatLen(q.cloneContents()), (it.text || '').length); };
    selR = { s: off(r.startContainer, r.startOffset), e: off(r.endContainer, r.endOffset) };
    cancelAnimationFrame(selRaf); selRaf = requestAnimationFrame(() => A.emit('item'));
  }
  A.textSelActive = () => !!(selR && editing && selR.e > selR.s);
  function applyRange(it, s, e, fn) {
    const out = []; let pos = 0;
    runsOf(it).forEach(r => {
      const a = pos, b = pos + r.t.length; pos = b;
      if (b <= s || a >= e) { out.push(r); return; }
      const i0 = Math.max(s, a) - a, i1 = Math.min(e, b) - a;
      if (i0 > 0) out.push(Object.assign({}, r, { t: r.t.slice(0, i0) }));
      const mid = Object.assign({}, r, { t: r.t.slice(i0, i1) }); fn(mid); out.push(mid);
      if (i1 < r.t.length) out.push(Object.assign({}, r, { t: r.t.slice(i1) }));
    });
    setRuns(it, out);
  }
  const inRange = (it, s, e) => { const o = []; let pos = 0; runsOf(it).forEach(r => { const a = pos, b = pos + r.t.length; pos = b; if (b > s && a < e) o.push(r); }); return o; };
  const PMAP = { bold: 'b', italic: 'i', underline: 'u', color: 'c', font: 'f', hl: 'h', size: 's' };
  A.textSelApply = (prop, val, noFocus) => {
    const it = editIt(), t = editT(); if (!it || !t || !A.textSelActive()) return false;
    setRuns(it, parseDom(t)); const { s, e } = selR, k = PMAP[prop];
    applyRange(it, s, e, r => { if (prop === 'clear') RK.forEach(q => delete r[q]); else if (k === 's') r.s = val / it.size; else r[k] = val; });
    t.innerHTML = editHtml(it); if (!noFocus) t.focus(); setDomSel(t, s, e); selR = { s, e };
    A.refreshItem(it); if (!noFocus) A.commit(); return true;
  };
  A.textSelToggle = prop => {
    const it = editIt(), t = editT(); if (!it || !t || !A.textSelActive()) return false;
    setRuns(it, parseDom(t)); const k = PMAP[prop];
    return A.textSelApply(prop, !inRange(it, selR.s, selR.e).every(r => r[k] !== undefined ? r[k] : baseOf(it, k)));
  };
  A.textSelInfo = it => {
    if (!A.textSelActive() || editing !== it.id) return null;
    const rs = inRange(it, selR.s, selR.e); if (!rs.length) return null;
    const all = k => rs.every(r => (r[k] !== undefined ? r[k] : baseOf(it, k))), same = (f) => { const v = rs.map(f); return v.every(x => x === v[0]) ? v[0] : ''; };
    return { b: all('b'), i: all('i'), u: all('u'), c: same(r => r.c || it.color), size: same(r => Math.round(it.size * (r.s || 1) * 10) / 10), f: same(r => r.f || it.font) };
  };
  /* הדבקת HTML (וורד, דפדפן…): שומרים מודגש/נטוי/קו תחתון/צבע/גופן/גודל; הגדלים נשמרים כיחס לגודל השכיח בטקסט המודבק */
  function htmlToRuns(html, it) {
    const doc = new DOMParser().parseFromString(html, 'text/html'), out = [], FS = [8, 10, 12, 14, 18, 24, 36];
    const pst = (n, st) => {
      const s = styleOf(n, st); delete s.s; s.a = st.a; const tg = n.nodeName, x = n.style;
      if (/^H[1-6]$/.test(tg)) s.b = true;
      if (tg === 'FONT') { if (n.getAttribute('color')) { const c = toHex(n.getAttribute('color')); if (c) s.c = c; } if (n.getAttribute('face')) s.f = n.getAttribute('face').split(',')[0].trim(); const sz = +n.getAttribute('size'); if (sz) s.a = FS[Math.min(7, Math.max(1, sz)) - 1]; }
      if (x && x.fontSize) { const v = parseFloat(x.fontSize), base = st.a || 12; if (/px$/.test(x.fontSize)) s.a = v * .75; else if (/pt$/.test(x.fontSize)) s.a = v; else if (/(em|rem)$/.test(x.fontSize)) s.a = base * v; else if (/%$/.test(x.fontSize)) s.a = base * v / 100; }
      if (s.h && /^#f{6}$/i.test(s.h)) delete s.h;
      return s;
    };
    const walk = (n, st) => {
      if (n.nodeType === 3) { let d = n.data.replace(/[\r\n\t ]+/g, ' '); const l = out[out.length - 1]; if (!l || /\n$/.test(l.t)) d = d.replace(/^ /, ''); if (d) out.push(Object.assign({ t: d }, st)); return; }
      if (n.nodeType !== 1) return; const tg = n.nodeName;
      if (/^(STYLE|SCRIPT|META|TITLE|HEAD|LINK|NOSCRIPT)$/.test(tg)) return;
      if (tg === 'BR') { out.push(Object.assign({ t: '\n' }, st)); return; }
      if (/^(DIV|P|H[1-6]|LI|TR|BLOCKQUOTE|PRE|UL|OL|TABLE)$/.test(tg) && out.length && !/\n$/.test(out[out.length - 1].t)) out.push({ t: '\n' });
      if (/^(TD|TH)$/.test(tg) && out.length && !/[\n ]$/.test(out[out.length - 1].t)) out.push({ t: ' ' });
      const s = pst(n, st); n.childNodes.forEach(c => walk(c, s));
    };
    walk(doc.body, { a: 12 });
    const cnt = {}; out.forEach(r => { if (r.a) { const k = Math.round(r.a * 2) / 2; cnt[k] = (cnt[k] || 0) + r.t.length; } });
    let dom = 0, best = 0; for (const k in cnt) if (cnt[k] > best) { best = cnt[k]; dom = +k; }
    out.forEach(r => { if (r.a && dom) r.s = r.a / dom; delete r.a; });
    while (out.length && /^\s*$/.test(out[out.length - 1].t) ) out.pop();
    return out;
  }
  const runsToHtml = rs => rs.map(r => { const h = escH(r.t).replace(/\n/g, '<br>'); return hasFmt(r) ? `<span style="${runCss(r)}">${h}</span>` : h; }).join('');
  A.textPaint = (it, el, t) => {
    t.style.cssText = 'display:block;position:absolute;left:0;top:0;width:100%;' + A.textCss(it, A.PX) + (editing === it.id ? 'cursor:text;' : 'pointer-events:none;');
    t.dataset.ph = 'כתוב כאן משהו';
    if (editing !== it.id) {
      if (it.runs) { const sig = JSON.stringify(it.runs); if (t._rs !== sig) { t.innerHTML = A.textHtml(it); t._rs = sig; } }
      else if (t._rs || t.textContent !== it.text) { t.textContent = it.text || ''; t._rs = null; }
    }
    el.style.overflow = 'visible'; delete it.fixedH;   // המסגרת תמיד לפי הטקסט – אין חיתוך
    if (el.style.display !== 'none') {
      const h = Math.max(1, t.offsetHeight / A.PX);
      if (Math.abs(h - it.h) > 0.01) { it.h = h; el.style.height = h * A.PX + 'px'; }
    }
  };

  /* ---- עריכה ---- */
  const prevEnd = () => { if (editing) A.textEnd(); };
  A.textEdit = (it, selectAll) => {
    if (!it || A.isLocked(it)) { if (it) A.toast('השכבה נעולה – בטלו את הנעילה בפאנל השכבות'); return; }
    prevEnd();
    const el = A.domOf(it.id); if (!el) return;
    const t = el.children[3]; editing = it.id;
    A.select(it.id, 'frame'); A.refreshItem(it);
    t.innerHTML = editHtml(it); t._rs = '#'; t.contentEditable = 'true'; selR = null;
    t.spellcheck = false; t.focus();
    const sel = getSelection(), r = document.createRange(); r.selectNodeContents(t); if (!selectAll) r.collapse(false); sel.removeAllRanges(); sel.addRange(r);
    let plain = false;
    t.oninput = () => { setRuns(it, parseDom(t)); A.refreshItem(it); };
    t.onkeydown = e => {
      e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); A.textEnd(); return; }
      const mod = e.ctrlKey || e.metaKey;
      if (mod && !e.altKey && !e.shiftKey && (e.code === 'KeyB' || e.code === 'KeyI' || e.code === 'KeyU')) { e.preventDefault(); if (!A.textSelToggle({ KeyB: 'bold', KeyI: 'italic', KeyU: 'underline' }[e.code])) A.toast('סמנו מילים בתוך התיבה כדי לעצב אותן'); return; }
      if (mod && e.shiftKey && e.code === 'KeyV') plain = true;
      if (e.key === 'Enter') { e.preventDefault(); document.execCommand('insertLineBreak'); }
    };
    t.onblur = () => setTimeout(() => { const ae = document.activeElement; if (editing === it.id && ae !== t && !(ae && ae.closest && ae.closest('.panels,.fpop'))) A.textEnd(); }, 0);
    t.ondrop = e => e.preventDefault();
    t.onpaste = e => {
      e.preventDefault(); const cd = e.clipboardData || window.clipboardData, html = cd.getData('text/html'), txt = cd.getData('text');
      let h = null; if (html && !plain) { const rs = htmlToRuns(html, it); if (rs.length) h = runsToHtml(rs); }
      plain = false; if (h === null) h = escH(txt).replace(/\r?\n/g, '<br>');
      document.execCommand('insertHTML', false, h);
    };
    document.addEventListener('selectionchange', onSelChange);
    cv.classList.add('texting');
  };
  A.textEnd = () => {
    if (!editing) return; const id = editing; editing = null; cv.classList.remove('texting');
    const it = A.doc.items.find(i => i.id === id), el = A.domOf(id); if (el) { const t = el.children[3]; t.contentEditable = 'false'; t._rs = '#'; t.oninput = t.onkeydown = t.onblur = t.onpaste = t.ondrop = null; }
    document.removeEventListener('selectionchange', onSelChange); selR = null;
    getSelection().removeAllRanges();
    if (!it) return;
    if (!(it.text || '').trim()) { A.doc.items = A.doc.items.filter(i => i.id !== id); A.setSelNone(); A.changed('struct'); A.commit(); return; }
    if (/^טקסט/.test(it.name)) it.name = 'טקסט: ' + it.text.trim().split(/\n/)[0].slice(0, 24);
    A.refreshItem(it); A.changed('struct'); A.commit();
  };
  A.isTextEditing = () => !!editing; A.textEditingId = () => editing;

  /* ---- יצירה בכלי הטקסט ---- */
  function create(x, y, w, h) {
    const D = A.doc, d = DEF(); if (h >= 3) d.size = Math.max(4, Math.round(h / (d.lh * PT) * 10) / 10);   // גודל הגופן לפי גובה התיבה שסומנה
    const it = Object.assign({
      id: A.uid(), type: 'text', name: 'טקסט', text: '', x, y, w: Math.max(10, w), h: 10, rot: 0, shape: 'rect', bg: null, stroke: { w: 0, c: '#000000', style: 'solid' },
      opacity: 100, blend: 'normal', visible: true, locked: false, c: { cx: 0, cy: 0, w: 1, h: 1, rot: 0 }
    }, d);
    D.items.push(it); A.changed('struct'); return it;
  }
  A.makeText = o => {
    const d = DEF(), it = Object.assign({
      id: A.uid(), type: 'text', name: 'טקסט', text: '', x: 0, y: 0, w: 20, h: 8, rot: 0, shape: 'rect', bg: null, stroke: { w: 0, c: '#000000', style: 'solid' },
      opacity: 100, blend: 'normal', visible: true, locked: false, c: { cx: 0, cy: 0, w: 1, h: 1, rot: 0 }
    }, d, o);
    it.h = it.size * it.lh * PT * (String(it.text).split('\n').length); A.doc.items.push(it); return it;
  };
  cv.addEventListener('pointerdown', e => {
    const t = e.target, inEdit = editing && t.closest && t.closest('.ptxt') && A.domOf(editing) && A.domOf(editing).contains(t);
    if (inEdit) { e.stopPropagation(); return; }   // מיקום סמן – ברירת המחדל של הדפדפן
    if (editing) { A.textEnd(); }
    if (A.tool !== 'text' || e.button !== 0 || A.space) return;
    e.stopPropagation(); e.preventDefault();
    const p = A.toMM(e.clientX, e.clientY), hit = A.topHit(p);
    if (hit && hit.type === 'text') { A.setTool('select'); A.textEdit(hit); return; }
    const x0 = e.clientX, y0 = e.clientY, r = cv.getBoundingClientRect(); let box = null;
    const mv = ev => {
      if (!box && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 5) return;
      if (!box) { box = document.createElement('div'); box.className = 'marquee'; cv.appendChild(box); }
      box.style.cssText = `left:${Math.min(x0, ev.clientX) - r.left}px;top:${Math.min(y0, ev.clientY) - r.top}px;width:${Math.abs(ev.clientX - x0)}px;height:${Math.abs(ev.clientY - y0)}px`;
    };
    const up = ev => {
      removeEventListener('pointermove', mv); removeEventListener('pointerup', up); if (box) box.remove();
      const q = A.toMM(ev.clientX, ev.clientY);
      const it = box ? create(Math.min(p.x, q.x), Math.min(p.y, q.y), Math.abs(q.x - p.x), Math.abs(q.y - p.y)) : create(p.x, p.y, A.doc.w * 0.22);
      A.setTool('select'); A.textEdit(it, true);
    };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
  }, true);
  cv.addEventListener('dblclick', e => {
    const hit = A.topHit(A.toMM(e.clientX, e.clientY));
    if (hit && hit.type === 'text') { e.stopImmediatePropagation(); e.preventDefault(); A.select(hit.id, 'frame'); A.textEdit(hit); }
  }, true);
  A.on('sel', () => { if (editing && A.sel !== editing) A.textEnd(); });
  document.addEventListener('mousedown', e => { if (editing && e.target.closest && e.target.closest('.panels') && !e.target.closest('input,select,textarea')) e.preventDefault(); }, true);

  /* ---- ציור הטקסט כתמונה (לייצוא): SVG foreignObject = אותו מנוע עימוד כמו על המסך ---- */
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const ffCache = {};
  const dataUrl = async url => { const b = await (await fetch(url)).blob(); return new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); }); };
  /* בפתיחה ישירה של index.html (file://) הדפדפן חוסם fetch לקבצים מקומיים, ולכן הגופנים נטענים גם מקובץ סקריפט (base64) */
  let fdLoad = null;
  const loadFontData = () => fdLoad || (fdLoad = new Promise(res => { if (A.FONTDATA) return res(); const s = document.createElement('script'); s.src = 'js/fontdata.js'; s.onload = s.onerror = () => res(); document.head.appendChild(s); }));
  async function fontUrl(slug, sub, w) {
    await loadFontData(); const k = `${slug}-${sub}-${w}`;
    if (A.FONTDATA && A.FONTDATA[k]) return A.FONTDATA[k];
    return dataUrl(`fonts/${k}-normal.woff2`);
  }
  async function fontFaceCss(name) {   // גופן מצורף: מוטמע בתוך ה-SVG כדי שיופיע גם בייצוא (שני משקלים)
    const b = A.BUNDLED && A.BUNDLED[name]; if (!b) return '';
    let all = ''; for (const w of (b.w.includes(700) ? [400, 700] : [400])) all += await fontFaceW(name, b, w); return all;
  }
  async function fontFaceW(name, b, w) {
    const key = b.slug + w, it = { font: name };
    if (!ffCache[key]) {
      const HE = 'U+0590-05FF,U+200C-2010,U+20AA,U+25CC,U+FB1D-FB4F', LA = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+2074,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';
      let css = ''; for (const [sub, rng] of [['hebrew', HE], ['latin', LA]]) css += `@font-face{font-family:'${it.font}';font-weight:${w};src:url(${await fontUrl(b.slug, sub, w)}) format('woff2');unicode-range:${rng}}`;
      ffCache[key] = css;
    }
    return ffCache[key];
  }
  A.textBitmap = async (it, k) => {
    k = Math.min(k, 16000 / Math.max(it.w, it.h), Math.sqrt(60e6 / (it.w * it.h)));
    const W = Math.max(1, Math.ceil(it.w * k)), H = Math.max(1, Math.ceil(it.h * k));
    let ff = ''; try { for (const f of new Set([it.font, ...(it.runs || []).map(r => r.f).filter(Boolean)])) ff += await fontFaceCss(f); } catch (e) { console.warn('font embed', e); }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${ff ? `<style>${ff}</style>` : ''}<foreignObject x="0" y="0" width="${W}" height="${H}"><div xmlns="http://www.w3.org/1999/xhtml" style="width:${it.w * k}px;height:${it.h * k}px;overflow:hidden;${A.textCss(it, k)}">${A.textHtml(it)}</div></foreignObject></svg>`;
    const im = new Image(); await new Promise((res, rej) => { im.onload = res; im.onerror = () => rej(new Error('רינדור טקסט נכשל')); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
    const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(im, 0, 0); return c;
  };

  /* ---- פאנל מאפיינים ---- */
  const slider = (id, label, min, max, step, unit) => `<div class="row"><label>${label}</label><input id="${id}R" type="range" min="${min}" max="${max}" step="${step}"><input id="${id}" class="nsp" type="number" min="${min}" step="${step}"><span class="u">${unit}</span></div>`;
  A.textPanelHtml = it => `<div class="pbody" style="padding-bottom:4px"><div class="sub">טקסט</div>
    <textarea id="txBody" rows="3" style="width:100%;resize:vertical;background:#fff;color:#000;border:1px solid var(--hair);border-radius:4px;padding:4px 6px;font:inherit" dir="auto" placeholder="הקלידו כאן, או עריכה ישירה על הגיליון (לחיצה כפולה)"></textarea>
    <div class="row"><label>גופן</label><button class="ddbtn" id="txFontBtn"></button></div>
    <div class="row"><label></label><button class="mini" id="txAllFonts" title="טעינת כל הגופנים המותקנים במחשב (דורש אישור חד-פעמי של הדפדפן)">טען גופני מחשב</button><span id="txFontN" style="color:var(--mut);font-size:11px"></span></div>
    ${slider('txSize', 'גודל', 6, 400, 1, 'pt')}
    <div class="row"><label>סגנון</label><button class="mini" id="txB" title="מודגש"><b>B</b></button><button class="mini" id="txI" title="נטוי"><i>I</i></button><button class="mini" id="txU" title="קו תחתון"><u>U</u></button><span style="flex:1"></span><label class="s" style="width:auto">צבע</label><input type="color" id="txColor" title="צבע הטקסט"></div>
    <div class="row"><label>סימון</label><input type="color" id="txHl" value="#ffff00" title="צבע סימון (רקע) לטקסט שנבחר בעריכה"><button class="mini" id="txClr" title="ניקוי עיצוב מקומי (מהבחירה, או מכל התיבה)">נקה עיצוב מקומי</button></div>
    <div class="row" style="color:var(--mut);font-size:11px;line-height:1.35">בעריכת טקסט (לחיצה כפולה): מסמנים מילים ומשנים גודל, צבע, גופן, B/I/U – העיצוב חל על הבחירה בלבד. בלי בחירה – על כל התיבה.</div>
    <div class="row"><label>יישור</label><div class="seg" id="txAlign"><button data-a="start" title="לפי כיוון הטקסט (עברית ימין, אנגלית שמאל)">אוטו</button><button data-a="right" title="ימין">⇥</button><button data-a="center" title="מרכז">≡</button><button data-a="left" title="שמאל">⇤</button><button data-a="justify" title="יישור דו-צדדי">☰</button></div></div>
    <div class="row"><label>כיוון</label><div class="seg" id="txDir"><button data-d="auto" title="לפי תוכן כל פסקה">אוטו</button><button data-d="rtl">RTL ←</button><button data-d="ltr">LTR →</button></div></div>
    ${slider('txLh', 'מרווח שורות', 0.8, 3, 0.05, '×')}
    ${slider('txPad', 'שוליים פנימיים', 0, 40, 0.5, 'מ"מ')}
    ${slider('txLs', 'מרווח אותיות', -10, 100, 1, '%')}
</div>`;

  /* בורר גופנים עם חיפוש, כל גופן מוצג בעיצוב שלו */
  function fontPicker(btn, get, set, preview) {
    let pop = null, orig = null, chosen = false;
    const close = () => { if (pop) { pop.remove(); pop = null; document.removeEventListener('pointerdown', away, true); if (!chosen && preview) preview(orig); } };
    const away = e => { if (pop && !pop.contains(e.target) && e.target !== btn && !btn.contains(e.target)) close(); };
    btn.onclick = () => {
      if (pop) { close(); return; }
      orig = get(); chosen = false;
      pop = document.createElement('div'); pop.className = 'fpop';
      const q = document.createElement('input'); q.type = 'text'; q.placeholder = 'חיפוש גופן…'; q.dir = 'auto';
      const list = document.createElement('div'); list.className = 'fl'; pop.append(q, list); document.body.appendChild(pop);
      const bundled = Object.keys(A.BUNDLED || {}), std = FONTS, other = A.localFonts.filter(f => !bundled.includes(f) && !std.includes(f));
      const draw = () => {
        const t = q.value.trim().toLowerCase(); list.innerHTML = '';
        [['גופנים חופשיים מצורפים', bundled], ['סטנדרטיים', std], ['מותקנים במחשב (' + other.length + ')', other]].forEach(([h, arr]) => {
          const f = arr.filter(x => !t || x.toLowerCase().includes(t)); if (!f.length) return;
          const hd = document.createElement('div'); hd.className = 'fh'; hd.textContent = h; list.appendChild(hd);
          f.forEach(name => { const d = document.createElement('div'); d.className = 'fi' + (name === get() ? ' on' : ''); d.textContent = name; d.style.fontFamily = `'${name}'`; d.onclick = () => { chosen = true; close(); set(name); }; d.onmouseenter = () => preview && preview(name); list.appendChild(d); });
        });
        if (!list.firstChild) list.innerHTML = '<div class="fh">לא נמצא. אפשר ללחוץ Enter כדי להשתמש בשם שהוקלד.</div>';
      };
      list.onmouseleave = () => preview && preview(orig);
      q.oninput = draw; q.onkeydown = e => { if (e.key === 'Enter' && q.value.trim()) { chosen = true; close(); set(q.value.trim()); } if (e.key === 'Escape') close(); e.stopPropagation(); };
      draw();
      const r = btn.getBoundingClientRect(); pop.style.left = Math.max(6, Math.min(r.left, innerWidth - 266)) + 'px';
      pop.style.top = (r.bottom + 2 + 380 > innerHeight ? Math.max(6, r.top - 382) : r.bottom + 2) + 'px';
      document.addEventListener('pointerdown', away, true); q.focus();
    };
  }
  A.textPanelBind = (box, it) => {
    const $b = s => box.querySelector(s), gi = () => A.item();
    const upd = (fn, commit = true) => { const i = gi(); if (!i) return; fn(i); A.refreshItem(i); if (commit) A.commit(); };
    $b('#txBody').oninput = e => upd(i => { setTextKeep(i, e.target.value); }, false); $b('#txBody').onchange = () => A.commit();
    fontPicker($b('#txFontBtn'), () => gi().font, name => { if (A.textSelApply('font', name)) return; upd(i => { i.font = name; stripRuns(i, ['f']); }); }, name => { const i = gi(); if (i && !A.textSelActive() && i.font !== name) { i.font = name; A.refreshItem(i); } });
    const pair = (id, key, parse = parseFloat, ok = v => v > 0) => {
      $b('#' + id + 'R').oninput = e => { if (key === 'size' && A.textSelApply('size', +e.target.value, true)) return; upd(i => { i[key] = +e.target.value; }, false); }; $b('#' + id + 'R').onchange = () => A.commit();
      $b('#' + id).onchange = e => { const v = parse(e.target.value); if (ok(v)) { if (key === 'size' && A.textSelApply('size', v)) return; upd(i => { i[key] = v; }); } };
    };
    pair('txSize', 'size'); pair('txLh', 'lh'); pair('txPad', 'pad', parseFloat, v => v >= 0); pair('txLs', 'ls', parseFloat, v => !isNaN(v));
    ['B', 'I', 'U'].forEach(k => { $b('#tx' + k).onclick = () => { const f = { B: 'bold', I: 'italic', U: 'underline' }[k]; if (A.textSelToggle(f)) return; upd(i => { i[f] = !i[f]; stripRuns(i, [{ B: 'b', I: 'i', U: 'u' }[k]]); }); }; });
    $b('#txColor').oninput = e => { if (A.textSelApply('color', e.target.value, true)) return; upd(i => { i.color = e.target.value; stripRuns(i, ['c']); }, false); };
    $b('#txHl').oninput = e => { if (!A.textSelApply('hl', e.target.value, true)) A.toast('סמנו טקסט בתוך התיבה (במצב עריכה) כדי להוסיף סימון'); }; $b('#txHl').onchange = () => A.commit();
    $b('#txClr').onclick = () => { if (A.textSelApply('clear')) return; upd(i => { delete i.runs; }); }; $b('#txColor').onchange = () => A.commit();
    $b('#txAlign').querySelectorAll('button').forEach(b => b.onclick = () => upd(i => { i.align = b.dataset.a; }));
    $b('#txDir').querySelectorAll('button').forEach(b => b.onclick = () => upd(i => { i.dir = b.dataset.d; }));
    const af = $b('#txAllFonts');
    if (!window.queryLocalFonts) { af.style.display = 'none'; }
    else af.onclick = async () => { const ok = await A.loadLocalFonts(true); A.toast(ok ? A.localFonts.length + ' גופנים מהמחשב נטענו' : 'לא ניתנה הרשאה לגופני המערכת (אפשר לאשר בהגדרות האתר בדפדפן)'); const n = $b('#txFontN'); if (n) n.textContent = ok ? A.localFonts.length + ' נטענו' : ''; };
    if (A.localFonts.length) $b('#txFontN').textContent = A.localFonts.length + ' גופני מחשב';
  };
  A.textPanelSoft = (box, it) => {
    const q = s => box.querySelector(s); if (!q('#txBody')) return; const ae = document.activeElement;
    if (ae !== q('#txBody') && q('#txBody').value !== (it.text || '')) q('#txBody').value = it.text || '';
    const dd = q('#txFontBtn'); dd.innerHTML = `<span class="ddcur" style="font-family:'${it.font}'">${it.font}</span><span class="ddarr">▾</span>`;
    [['txSize', it.size], ['txLh', it.lh], ['txPad', it.pad || 0], ['txLs', it.ls || 0]].forEach(([id, v]) => { if (ae !== q('#' + id)) q('#' + id).value = v; q('#' + id + 'R').value = v; });
    const si = A.textSelInfo(it);
    if (si) { if (ae !== q('#txSize')) q('#txSize').value = si.size; q('#txSizeR').value = si.size || it.size; }
    q('#txColor').value = si ? (si.c || it.color) : it.color;
    q('#txB').classList.toggle('on', si ? si.b : !!it.bold); q('#txI').classList.toggle('on', si ? si.i : !!it.italic); q('#txU').classList.toggle('on', si ? si.u : !!it.underline);
    if (si) dd.innerHTML = `<span class="ddcur" style="font-family:'${si.f || it.font}'">${si.f || 'מעורב'}</span><span class="ddarr">▾</span>`;
    q('#txAlign').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.a === it.align));
    q('#txDir').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.d === it.dir));
  };
})();
