/* קווים בסגנון אוטוקאד: נתיב אחד עם נקודות (פוליליין / ספליין / מחבר זוויתי).
   it = { type:'shape', kind:'path', pm:'line'|'elbow'|'curve', pts:[[nx,ny],…] (מנורמל לתיבה), closed, smooth, ar, stroke, bg }
   ציור: לחיצה אחרי לחיצה (הקו נמתח אחרי הסמן) · Enter/Esc/לחיצה ימנית/לחיצה כפולה = סיום · C = סגירה · Backspace = מחיקת נקודה אחרונה
         הקלדת אורך (500) או אורך<זווית (500<45) + Enter · F8 = אורתו · Shift = היפוך אורתו / זווית 45° · Alt = בלי הצמדה
   הצמדה: קצה / אמצע / מרכז של אובייקטים, קווי עזר, שוליים, קצוות העמוד
   עריכה: ריבועים בקודקודים (גרירה = הזזת נקודה), עיגולים באמצע קטע (גרירה = הוספת נקודה), Delete/קליק ימני = מחיקת נקודה */
(function () {
  const A = window.App, cv = document.getElementById('canvas'), PT = 25.4 / 72;
  const K = A.shapeKit, M = K.M, L = K.L, C = K.C, Z = K.Z;

  /* ---------- גיאומטריה ---------- */
  const toSheet = (it, lx, ly) => { const r = (it.rot || 0) * Math.PI / 180, c = Math.cos(r), n = Math.sin(r), dx = lx - it.w / 2, dy = ly - it.h / 2; return { x: it.x + it.w / 2 + dx * c - dy * n, y: it.y + it.h / 2 + dx * n + dy * c }; };
  const localPts = it => { const w = Math.max(it.w, 0.01), h = Math.max(it.h, 0.01); return (it.pts || []).map(q => ({ x: q[0] * w, y: q[1] * h })); };
  const sheetPts = it => { const w = Math.max(it.w, 0.01), h = Math.max(it.h, 0.01); return (it.pts || []).map(q => toSheet(it, q[0] * w, q[1] * h)); };
  function setSheetPts(it, P) {
    const xs = P.map(p => p.x), ys = P.map(p => p.y), x = Math.min(...xs), y = Math.min(...ys);
    it.rot = 0; it.x = x; it.y = y; it.w = Math.max(Math.max(...xs) - x, 0.01); it.h = Math.max(Math.max(...ys) - y, 0.01);
    it.pts = P.map(p => [(p.x - x) / it.w, (p.y - y) / it.h]);
  }
  /* ספליין Catmull-Rom → קטעי בזייה (עובר דרך הנקודות) */
  function splineCmds(P, closed) {
    const n = P.length, g = i => closed ? P[(i + n) % n] : P[Math.max(0, Math.min(n - 1, i))], out = [M(P[0].x, P[0].y)], last = closed ? n : n - 1;
    for (let i = 0; i < last; i++) {
      const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
      out.push(C(p1.x + (p2.x - p0.x) / 6, p1.y + (p2.y - p0.y) / 6, p2.x - (p3.x - p1.x) / 6, p2.y - (p3.y - p1.y) / 6, p2.x, p2.y));
    }
    if (closed) out.push(Z); return out;
  }
  function sample(P, closed, smooth) {   // נקודות מדגמות לבדיקת פגיעה
    if (!smooth || P.length < 3) return closed ? P.concat([P[0]]) : P;
    const cmds = splineCmds(P, closed), out = [P[0]]; let cur = P[0];
    cmds.forEach(c => { if (c[0] !== 'C') return; for (let t = 1; t <= 10; t++) { const u = t / 10, a = (1 - u) ** 3, b = 3 * u * (1 - u) ** 2, d = 3 * u * u * (1 - u), e = u ** 3; out.push({ x: a * cur.x + b * c[1] + d * c[3] + e * c[5], y: a * cur.y + b * c[2] + d * c[4] + e * c[6] }); } cur = { x: c[5], y: c[6] }; });
    return out;
  }
  A.pathSubs = it => {
    const w = Math.max(it.w, 0.01), h = Math.max(it.h, 0.01); let P = localPts(it); const n = P.length; if (n < 2) return [];
    const closed = !!it.closed, ar = it.ar || {}, z = ar.z || 1, lw = Math.max(0.3, ((it.stroke && it.stroke.w) || 1) * PT), hl = Math.max(3, lw * 7) * z, hw = hl * 0.45;
    const subs = [], cut = t => t === 'triangle' ? hl : (t === 'diamond' || t === 'oval') ? hl * 0.5 : 0;
    const dir = (a, b) => { const l = Math.hypot(b.x - a.x, b.y - a.y) || 1; return [(b.x - a.x) / l, (b.y - a.y) / l]; };
    let p0 = P[0], p1 = P[n - 1], dS, dE;
    if (!closed) {
      dE = dir(P[n - 2], P[n - 1]); dS = dir(P[1], P[0]); P = P.map(p => ({ ...p }));
      const lim = (a, b) => Math.hypot(b.x - a.x, b.y - a.y) * 0.9, ce = Math.min(cut(ar.e), lim(P[n - 2], P[n - 1])), cs = Math.min(cut(ar.s), lim(P[0], P[1]));
      P[n - 1] = { x: p1.x - dE[0] * ce, y: p1.y - dE[1] * ce }; P[0] = { x: p0.x - dS[0] * cs, y: p0.y - dS[1] * cs };
    }
    const main = it.smooth && n >= 3 ? splineCmds(P, closed) : P.map((p, i) => i ? L(p.x, p.y) : M(p.x, p.y)).concat(closed ? [Z] : []);
    subs.push({ cmds: main, fill: closed ? 'main' : 'none' });
    if (!closed) { K.head(subs, p0, dS, ar.s, hl, hw); K.head(subs, p1, dE, ar.e, hl, hw); }
    return subs;
  };
  /* בדיקת פגיעה: l = נקודה במערכת המסגרת (מרכז בראשית) */
  A.pathHit = (it, l) => {
    const w = Math.max(it.w, 0.01), h = Math.max(it.h, 0.01), pad = Math.max(2.5, ((it.stroke && it.stroke.w) || 1) * 0.3528 + 1.5), x = l.x + w / 2, y = l.y + h / 2;
    const S = sample(localPts(it), !!it.closed, !!it.smooth);
    for (let i = 0; i < S.length - 1; i++) {
      const a = S[i], b = S[i + 1], dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / L2));
      if (Math.hypot(x - (a.x + t * dx), y - (a.y + t * dy)) <= pad) return true;
    }
    if (it.closed && it.bg) { let ins = false; for (let i = 0, j = S.length - 1; i < S.length; j = i++) { if (((S[i].y > y) !== (S[j].y > y)) && (x < (S[j].x - S[i].x) * (y - S[i].y) / (S[j].y - S[i].y) + S[i].x)) ins = !ins; } return ins; }
    return false;
  };
  /* ידיות עריכה (במערכת המסגרת, מ"מ) */
  A.pathGrips = it => {
    const P = localPts(it), n = P.length, out = [], seg = it.closed ? n : n - 1;
    for (let i = 0; i < seg; i++) { const a = P[i], b = P[(i + 1) % n]; out.push({ grip: 'm', idx: i, p: [(a.x + b.x) / 2, (a.y + b.y) / 2] }); }
    P.forEach((p, i) => out.push({ grip: 'v', idx: i, p: [p.x, p.y] }));
    return out;
  };

  /* ---------- ortho + הצמדה ---------- */
  A.ortho = localStorage.getItem('sheets.ortho') === '1';
  const optO = document.getElementById('optOrtho');
  const syncO = () => { if (optO) optO.checked = A.ortho; };
  if (optO) optO.onchange = () => { A.ortho = optO.checked; localStorage.setItem('sheets.ortho', A.ortho ? '1' : '0'); };
  syncO();
  addEventListener('keydown', e => {
    if (e.code === 'F8') { e.preventDefault(); A.ortho = !A.ortho; localStorage.setItem('sheets.ortho', A.ortho ? '1' : '0'); syncO(); A.toast('אורתו ' + (A.ortho ? 'פעיל' : 'כבוי') + ' (F8)'); }
  });
  const snapOn = ev => A.doc.snap !== false && !(ev && ev.altKey);
  const tolMm = () => 9 / (A.PX * A.view.s);
  function candidates(exclId, extra) {
    const out = (extra || []).map(p => ({ x: p.x, y: p.y, k: 'end' }));
    A.doc.items.forEach(o => {
      if (o.id === exclId || !A.effVisible(o)) return;
      if (o.type === 'shape' && o.kind === 'path') {
        const P = sheetPts(o), n = P.length, seg = o.closed ? n : n - 1;
        P.forEach(p => out.push({ x: p.x, y: p.y, k: 'end' }));
        for (let i = 0; i < seg; i++) { const a = P[i], b = P[(i + 1) % n]; out.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, k: 'mid' }); }
      } else {
        const a = A.aabb(o), cx = (a.l + a.r) / 2, cy = (a.t + a.b) / 2;
        [[a.l, a.t], [a.r, a.t], [a.r, a.b], [a.l, a.b]].forEach(([x, y]) => out.push({ x, y, k: 'end' }));
        [[cx, a.t], [a.r, cy], [cx, a.b], [a.l, cy]].forEach(([x, y]) => out.push({ x, y, k: 'mid' }));
        out.push({ x: cx, y: cy, k: 'cen' });
      }
    });
    return out;
  }
  function axisTargets(axis, exclId) {
    const d = A.doc, size = axis === 'x' ? d.w : d.h, t = [];
    if (d.showGuides !== false) d.guides.forEach(g => { if (g.o === (axis === 'x' ? 'v' : 'h')) t.push(g.pos); });
    t.push(0, size, size / 2); if (d.showMargin && d.margin > 0) t.push(d.margin, size - d.margin);
    d.items.forEach(o => { if (o.id === exclId || !A.effVisible(o)) return; const a = A.aabb(o); t.push(axis === 'x' ? a.l : a.t, axis === 'x' ? (a.l + a.r) / 2 : (a.t + a.b) / 2, axis === 'x' ? a.r : a.b); });
    return t;
  }
  /* raw: נקודה בגיליון (מ"מ). opts: {base, ortho45, excl, extra} → {p, mk} */
  function snapPt(raw, ev, o) {
    o = o || {}; let p = { x: raw.x, y: raw.y }, lock = null;
    const shift = !!(ev && ev.shiftKey), base = o.base;
    if (base) {
      const dx = p.x - base.x, dy = p.y - base.y;
      if ((o.forceOrtho || A.ortho) && !shift) { if (Math.abs(dx) >= Math.abs(dy)) { p.y = base.y; lock = 'y'; } else { p.x = base.x; lock = 'x'; } }
      else if (shift && !o.forceOrtho) { const a = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * Math.PI / 4, l = Math.hypot(dx, dy); p = { x: base.x + Math.cos(a) * l, y: base.y + Math.sin(a) * l }; lock = 'both'; }
      else if (o.forceOrtho) { if (Math.abs(dx) >= Math.abs(dy)) { p.y = base.y; lock = 'y'; } else { p.x = base.x; lock = 'x'; } }
    }
    if (!snapOn(ev)) return { p, mk: null, lines: [] };
    const th = tolMm(); let best = null;
    candidates(o.excl, o.extra).forEach(c => {
      const d = Math.hypot(c.x - raw.x, c.y - raw.y); if (d > th) return;   // קרבה למקום שבו הסמן באמת נמצא
      if (!best || d < best.d || (d === best.d && c.k === 'end')) best = { d, c };
    });
    if (best) return { p: { x: best.c.x, y: best.c.y }, mk: best.c, lines: [] };
    const lines = [];
    ['x', 'y'].forEach(ax => {
      if (lock === ax || lock === 'both') return;
      let bd = null; axisTargets(ax, o.excl).forEach(v => { const d = v - p[ax]; if (Math.abs(d) <= th && (bd === null || Math.abs(d) < Math.abs(bd))) bd = d; });
      if (bd !== null) { p[ax] += bd; lines.push({ axis: ax, v: p[ax] }); }
    });
    return { p, mk: null, lines };
  }
  const smart = document.getElementById('smart');
  function showLines(lines) {
    if (!smart) return; smart.innerHTML = ''; const V = A.view, k = A.PX * V.s;
    (lines || []).forEach(l => { const d = document.createElement('div'); d.className = 'sline ' + l.axis; if (l.axis === 'x') d.style.left = (V.x + l.v * k) + 'px'; else d.style.top = (V.y + l.v * k) + 'px'; smart.appendChild(d); });
  }
  let mkEl = null;
  const NAMES = { end: 'נקודת קצה', mid: 'אמצע', cen: 'מרכז' }, GLYPH = { end: '□', mid: '△', cen: '○' };
  function showMarker(mk) {
    if (!mk) { if (mkEl) mkEl.style.display = 'none'; return; }
    if (!mkEl) { mkEl = document.createElement('div'); mkEl.className = 'osm'; cv.appendChild(mkEl); }
    const V = A.view, k = A.PX * V.s;
    mkEl.style.display = 'block'; mkEl.style.left = V.x + mk.x * k + 'px'; mkEl.style.top = V.y + mk.y * k + 'px'; mkEl.innerHTML = `<i>${GLYPH[mk.k]}</i><span>${NAMES[mk.k]}</span>`;
  }
  const hideAids = () => { showMarker(null); showLines([]); };

  /* ---------- ציור ---------- */
  let D = null;
  const unit = () => A.UNITS[A.doc.unit];
  const fmt = mm => { const v = mm / unit().f; return (Math.round(v * 100) / 100).toString(); };
  function overlay() {
    if (!D.svg) {
      D.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); D.svg.setAttribute('class', 'pathov'); cv.appendChild(D.svg);
      D.dyn = document.createElement('div'); D.dyn.className = 'dynin'; cv.appendChild(D.dyn);
    }
  }
  function redraw() {
    if (!D) return; overlay();
    const V = A.view, k = A.PX * V.s, sx = p => V.x + p.x * k, sy = p => V.y + p.y * k, P = D.pts, cur = D.cur;
    const all = cur ? P.concat([cur]) : P;
    let g = '';
    if (all.length > 1) {
      const sp = all.map(p => ({ x: sx(p), y: sy(p) }));
      if (D.mode === 'curve' && sp.length >= 3) g += `<path d="${A.cmdsToD(splineCmds(sp, false))}" fill="none" stroke="#ffd23f" stroke-width="2.5" stroke-linejoin="round"/>`;   // תצוגה חיה של העקומה הסופית
      else g += `<polyline points="${sp.map(p => p.x + ',' + p.y).join(' ')}" fill="none" stroke="#ffd23f" stroke-width="2" stroke-linejoin="round"/>`;
      if (cur && D.mode !== 'curve') { const a = P[P.length - 1]; g += `<line x1="${sx(a)}" y1="${sy(a)}" x2="${sx(cur)}" y2="${sy(cur)}" stroke="#fff" stroke-width="1" stroke-dasharray="5 4" opacity=".85"/>`; }
      if (D.mode === 'curve' && sp.length >= 2) g += `<polyline points="${sp.map(p => p.x + ',' + p.y).join(' ')}" fill="none" stroke="#fff" stroke-width="1" stroke-dasharray="4 4" opacity=".35"/>`;   // קו עזר בין הנקודות
    }
    P.forEach((p, i) => { g += `<rect x="${sx(p) - 4}" y="${sy(p) - 4}" width="8" height="8" fill="${i === 0 ? '#2f80ed' : '#fff'}" stroke="#000" stroke-width="1"/>`; });
    D.svg.innerHTML = g;
    // תיבת קלט דינמית
    const last = P[P.length - 1];
    if (cur && last) {
      const dx = cur.x - last.x, dy = cur.y - last.y, len = Math.hypot(dx, dy), ang = (Math.atan2(-dy, dx) * 180 / Math.PI + 360) % 360;
      D.dyn.style.display = 'block'; D.dyn.style.left = sx(cur) + 16 + 'px'; D.dyn.style.top = sy(cur) + 16 + 'px';
      D.dyn.innerHTML = D.buf ? `<b>⌨ ${D.buf}</b> <small>Enter לאישור</small>` : `אורך <b>${fmt(len)}</b> ${unit().label} · זווית <b>${Math.round(ang * 10) / 10}°</b>${P.length > 1 ? ` <small>· נקודות: ${P.length}</small>` : ''}`;
    } else if (D.dyn) D.dyn.style.display = 'block', D.dyn.innerHTML = 'לחצו על הנקודה הבאה', D.dyn.style.left = (cur ? sx(cur) + 16 : 20) + 'px', D.dyn.style.top = (cur ? sy(cur) + 16 : 20) + 'px';
  }
  const snapDraw = (ev) => {
    const raw = A.toMM(ev.clientX, ev.clientY), last = D.pts[D.pts.length - 1];
    const r = snapPt(raw, ev, { base: last, forceOrtho: D.mode === 'elbow', excl: null, extra: D.pts });
    showMarker(r.mk); showLines(r.lines); return r.p;
  };
  function begin(mode, e) {
    D = { mode, pts: [], cur: null, buf: '', moved: false, start: { x: e.clientX, y: e.clientY } };
    addEventListener('pointermove', onMove); addEventListener('pointerup', onUp); addEventListener('keydown', onKey, true);
    cv.addEventListener('dblclick', onDbl, true); cv.addEventListener('contextmenu', onCtx, true);
    add(snapDraw(e)); A.toast('לחצו על הנקודות · Enter/לחיצה ימנית = סיום · C = סגירה · הקלידו אורך ו-Enter · F8 אורתו · Esc');
  }
  function add(p, fromTyped) {
    const last = D.pts[D.pts.length - 1];
    if (last && Math.hypot(p.x - last.x, p.y - last.y) < 0.3) return;
    if (D.pts.length >= 3 && Math.hypot(p.x - D.pts[0].x, p.y - D.pts[0].y) < 0.3 && !fromTyped) { finish(true); return; }
    D.pts.push({ x: p.x, y: p.y }); D.cur = { x: p.x, y: p.y }; D.buf = ''; redraw();
  }
  function onMove(e) { if (!D) return; D.cur = snapDraw(e); D.curRaw = e; redraw(); }
  function onUp(e) {
    if (!D || !D.start) return;
    if (D.pts.length === 1 && Math.hypot(e.clientX - D.start.x, e.clientY - D.start.y) > 6) add(snapDraw(e));   // גרירה מנקודה לנקודה
    D.start = null;
  }
  const onDbl = e => { if (!D) return; e.stopImmediatePropagation(); e.preventDefault(); finish(false); };
  const onCtx = e => { if (!D) return; e.preventDefault(); e.stopPropagation(); finish(false); };
  function typed() {   // אורך או אורך<זווית
    const m = /^(-?[\d.]+)(?:<(-?[\d.]+))?$/.exec(D.buf.replace(',', '.')); if (!m) { A.toast('פורמט לא תקין. דוגמה: 500 או 500<45'); return; }
    const len = parseFloat(m[1]) * unit().f, last = D.pts[D.pts.length - 1];
    let ux, uy;
    if (m[2] != null) { const a = parseFloat(m[2]) * Math.PI / 180; ux = Math.cos(a); uy = -Math.sin(a); }
    else { const c = D.cur || last, dx = c.x - last.x, dy = c.y - last.y, l = Math.hypot(dx, dy); if (l < 0.01) { ux = 1; uy = 0; } else { ux = dx / l; uy = dy / l; } }
    add({ x: last.x + ux * len, y: last.y + uy * len }, true);
  }
  function onKey(e) {
    if (!D || e.target.matches?.('input,textarea')) return;
    const stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (e.key === 'Enter') { stop(); if (D.buf) typed(); else finish(false); return; }
    if (e.key === 'Escape') { if (D.buf) { stop(); D.buf = ''; redraw(); } return; }     // בלי buffer: ui.js סוגר את הכלי ← סיום
    if (e.key === 'Backspace') { stop(); if (D.buf) D.buf = D.buf.slice(0, -1); else if (D.pts.length > 1) { D.pts.pop(); D.cur = D.pts[D.pts.length - 1]; } else cancel(); redraw(); return; }
    if (/^[0-9.,<-]$/.test(e.key) && !e.ctrlKey && !e.metaKey && D.pts.length) { stop(); D.buf += e.key; redraw(); return; }
    if (e.code === 'KeyC' && !D.buf && !e.ctrlKey && !e.metaKey) { stop(); finish(true); }
  }
  function teardown() {
    removeEventListener('pointermove', onMove); removeEventListener('pointerup', onUp); removeEventListener('keydown', onKey, true);
    cv.removeEventListener('dblclick', onDbl, true); cv.removeEventListener('contextmenu', onCtx, true);
    if (D && D.svg) { D.svg.remove(); D.dyn.remove(); } hideAids(); D = null;
  }
  function cancel() { teardown(); }
  function finish(close) {
    if (!D) return; const d = D, P = d.pts.slice(); teardown();
    if (P.length < 2) { return; }
    if (close && P.length < 3) close = false;
    const mode = d.mode, it = {
      id: A.uid(), type: 'shape', kind: 'path', pm: mode, name: mode === 'curve' ? 'ספליין' : mode === 'elbow' ? 'מחבר' : 'קו', adj: [], pts: [], closed: !!close, smooth: mode === 'curve', flip: null,
      ar: Object.assign({ s: 'none', e: 'none', z: 1 }, A.shapeArrows), x: 0, y: 0, w: 1, h: 1, rot: 0, shape: 'rect', bg: null, stroke: { w: 3, c: '#000000', style: 'solid' },
      opacity: 100, blend: 'normal', visible: true, locked: false, c: { cx: 0.5, cy: 0.5, w: 1, h: 1, rot: 0 }
    };
    setSheetPts(it, P); A.doc.items.push(it); A.changed('struct');
    A.setTool('select'); A.select(it.id, 'frame'); A.commit();
  }
  A.pathDraw = (mode, e) => { if (!D) begin(mode, e); else { add(snapDraw(e)); } };
  A.on('tool', () => { if (D && A.tool !== 'shape') finish(false); });

  /* ---------- עריכה: ידיות ---------- */
  A.selVertex = null;
  A.on('sel', () => { A.selVertex = null; });
  A.pathGripDown = (it, hd, e) => {
    if (A.isLocked(it)) return;
    let P = sheetPts(it), idx = hd.idx, inserted = false;
    if (hd.grip === 'm') { const n = P.length, a = P[idx], b = P[(idx + 1) % n]; P.splice(idx + 1, 0, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }); idx = idx + 1; inserted = true; }
    A.selVertex = { id: it.id, idx };
    const x0 = e.clientX, y0 = e.clientY; let moved = false;
    const mv = ev => {
      if (!moved && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 3) return; moved = true;
      const n = P.length, prev = P[idx - 1] || (it.closed ? P[n - 1] : P[idx + 1]);
      const r = snapPt(A.toMM(ev.clientX, ev.clientY), ev, { base: prev, excl: it.id, extra: P.filter((_, i) => i !== idx) });
      showMarker(r.mk); showLines(r.lines); P[idx] = r.p; setSheetPts(it, P); A.refreshItem(it);
    };
    const up = () => {
      removeEventListener('pointermove', mv); removeEventListener('pointerup', up); hideAids();
      if (moved) A.commit(); else if (inserted) { /* לחיצה בלי גרירה על ידית אמצע: לא מוסיפים נקודה */ A.selVertex = null; }
      A.emit('view');
    };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
    if (!moved) A.emit('view');
  };
  function delAt(it, idx) {
    const P = sheetPts(it), min = it.closed ? 3 : 2;
    if (P.length <= min) { A.toast('אי אפשר למחוק – נדרשות לפחות ' + min + ' נקודות. מחקו את האובייקט כולו (Delete) או סגרו/פתחו את הנתיב'); return false; }
    P.splice(idx, 1); setSheetPts(it, P); A.selVertex = null; A.refreshItem(it); A.commit(); return true;
  }
  A.pathDelVertexAt = delAt;
  A.pathDelVertex = () => { const it = A.item(); if (!it || it.kind !== 'path' || !A.selVertex || A.selVertex.id !== it.id) return false; return delAt(it, A.selVertex.idx) || true; };
  A.pathOps = {
    close: it => { if (it.pts.length < 3) { A.toast('נדרשות לפחות 3 נקודות לסגירה'); return; } it.closed = !it.closed; },
    smooth: it => { it.smooth = !it.smooth; },
    reverse: it => { it.pts.reverse(); if (it.ar) { const s = it.ar.s; it.ar.s = it.ar.e; it.ar.e = s; } A.selVertex = null; }
  };
})();
