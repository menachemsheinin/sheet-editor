/* ציור ומחיקה על תמונות ושרטוטים (לא הרסני).
   it.paint = { pa, ea, w, h } – שתי שכבות PNG בנכסים: pa = צבע שצויר, ea = מסכת מחיקה (אטום = נמחק).
   התוצאה = מקור (+עריכת צבע) → מחיקה → ציור. כלים: מברשת / מחק / שחזור (מחיקת המחיקה). */
(function () {
  const A = window.App;
  const CFG = Object.assign({ mode: 'brush', size: 8, hard: 70, op: 100, color: '#d62828' }, JSON.parse(localStorage.getItem('sheets.paintcfg') || 'null') || {});
  A.paintCfg = CFG;
  const save = () => localStorage.setItem('sheets.paintcfg', JSON.stringify(CFG));
  const cv = document.getElementById('canvas');
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const clone = c => { const n = mk(c.width, c.height); n.getContext('2d').drawImage(c, 0, 0); return n; };
  const toBlob = c => new Promise(r => c.toBlob(r, 'image/png'));
  const loadImg = url => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
  const isPaintable = it => it && (it.type === 'image' || it.type === 'pdf');
  const MAXSIDE = 4096;

  /* ---- שכבות ---- */
  let S = null;      // הפעלה נוכחית: { id, it, W, H, B, P, E, St, ov, img, sig, ready }
  const fsigOf = it => JSON.stringify(A.fxEff ? A.fxEff(it) : it.fx || null);
  const sigOf = it => it.paint ? it.paint.pa + '|' + it.paint.ea : '';

  function dims(it) {
    if (it.paint) return { W: it.paint.w, H: it.paint.h };
    const nat = it.type === 'pdf' ? it.nat : A.assets.meta[it.asset];
    const nw = (nat && nat.w) || 1000, nh = (nat && nat.h) || 1000;
    // שרטוט PDF הוא וקטורי (nat במ"מ, לא בפיקסלים) – תמיד ברזולוציה מלאה; תמונה – עד הרזולוציה המקורית
    const k = it.type === 'pdf' ? MAXSIDE / Math.max(nw, nh) : Math.min(1, MAXSIDE / Math.max(nw, nh));
    return { W: Math.max(16, Math.round(nw * k)), H: Math.max(16, Math.round(nh * k)) };
  }
  async function baseCanvas(it, W, H) {
    const c = mk(W, H), x = c.getContext('2d', { willReadFrequently: true });
    if (it.type === 'pdf') {
      const doc = await A.pdfDoc(it.asset), pg = await doc.getPage(it.page), v1 = pg.getViewport({ scale: 1 });
      const vp = pg.getViewport({ scale: 1 });
      await A.pdfDrawPage(it, pg, c, vp, [W / v1.width, 0, 0, H / v1.height, 0, 0], W / it.c.w);
    } else x.drawImage(await loadImg(A.assets.urls[it.asset]), 0, 0, W, H);
    const f = A.fxEff ? A.fxEff(it) : it.fx;
    if (f && (A.fxOn(it) || (it.type === 'pdf' && it.pstyle && it.pstyle.mode === 'mono'))) A.fxCanvas(c, f);
    return c;
  }
  async function loadLayer(url, W, H) { const c = mk(W, H); if (url) { try { c.getContext('2d').drawImage(await loadImg(url), 0, 0, W, H); } catch (e) { console.warn(e); } } return c; }

  async function startSession(it) {
    const id = it.id, { W, H } = dims(it), s = S = { id, it, W, H, ready: false, sig: sigOf(it), fsig: fsigOf(it) };
    try {
      const [B, P, E] = await Promise.all([baseCanvas(it, W, H), loadLayer(it.paint && A.assets.urls[it.paint.pa], W, H), loadLayer(it.paint && A.assets.urls[it.paint.ea], W, H)]);
      if (S !== s) return;
      s.B = B; s.P = P; s.E = E; s.St = mk(W, H);
      const el = A.domOf(id); if (!el) return;
      s.img = el.children[0]; s.ov = mk(W, H); s.ov.className = 'paintov'; (Q && Q.sv && Q.sv.parentNode === el) ? el.insertBefore(s.ov, Q.sv) : el.appendChild(s.ov);   // בסוף הילדים – כך אינדקסי הילדים הקבועים של המסגרת (children[1..4]) לא זזים
      s.img.style.visibility = 'hidden';
      s.ready = true; place(); refresh(); cursorState(); syncQ();
    } catch (e) { console.error('paint session', e); A.toast('לא ניתן לפתוח את התמונה לציור'); if (S === s) S = null; }
  }
  function endSession() {
    const s = S; S = null; cursorState(); hideCur();
    if (!s || !s.ov) return;
    A.syncItems && A.syncItems();
    setTimeout(() => { if (S && S.id === s.id) return; s.ov.remove(); s.img.style.visibility = ''; }, 700);
  }
  function place() {
    if (!S || !S.ov) return; const i = S.img, o = S.ov.style;
    o.left = i.style.left; o.top = i.style.top; o.width = i.style.width; o.height = i.style.height; o.transform = i.style.transform;
    qPlace();
  }
  let rq = 0;
  function refresh() {
    if (!S || !S.ready || rq) return;
    rq = requestAnimationFrame(() => {
      rq = 0; if (!S || !S.ready) return;
      const x = S.ov.getContext('2d'); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, S.W, S.H);
      x.drawImage(S.useQ && S.Bq ? S.Bq : S.B, 0, 0, S.W, S.H); x.globalCompositeOperation = 'destination-out'; x.drawImage(S.E, 0, 0);
      x.globalCompositeOperation = 'source-over'; x.drawImage(S.P, 0, 0);
    });
  }
  let bTok = 0;
  async function rebuildB(quick) {
    const s = S; if (!s || !s.ready) return; const my = ++bTok, it = s.it;
    try {
      if (quick) { const k = Math.min(1, 900 / Math.max(s.W, s.H)), c = await baseCanvas(it, Math.max(8, Math.round(s.W * k)), Math.max(8, Math.round(s.H * k))); if (S !== s || my !== bTok) return; s.Bq = c; s.useQ = true; }
      else { const c = await baseCanvas(it, s.W, s.H); if (S !== s || my !== bTok) return; s.B = c; s.useQ = false; s.Bq = null; }
      refresh();
    } catch (e) { console.warn(e); }
  }
  A.paintFxFinal = () => { if (S && S.ready) { S.fsig = fsigOf(S.it); rebuildB(false); } };
  async function ensure() {
    const it = A.item();
    if (A.tool !== 'paint' || !isPaintable(it)) { if (S) endSession(); return; }
    if (S && S.id === it.id) {
      if (S.ready && S.sig !== sigOf(it)) {          // בוטל/שוחזר (Undo/Redo) – טעינה מחדש של השכבות
        const s = S, { W, H } = s; s.sig = sigOf(it);
        s.P = await loadLayer(it.paint && A.assets.urls[it.paint.pa], W, H); s.E = await loadLayer(it.paint && A.assets.urls[it.paint.ea], W, H); refresh();
      }
      if (S.ready && S.fsig !== fsigOf(it)) { S.fsig = fsigOf(it); rebuildB(!!A.fxQuick); }   // עריכת צבע בזמן שהציור פעיל – הבסיס מתעדכן בזמן אמת
      place(); return;
    }
    if (S) endSession();
    startSession(it);
  }
  A.on('tool', ensure); A.on('sel', ensure); A.on('item', () => { if (S && S.ready) { place(); ensure(); } }); A.on('doc', ensure);

  /* ---- קואורדינטות ---- */
  function toLayer(it, e) {
    const p = A.toMM(e.clientX, e.clientY), r = (it.rot || 0) * Math.PI / 180, cs = Math.cos(r), sn = Math.sin(r);
    const dx = p.x - (it.x + it.w / 2), dy = p.y - (it.y + it.h / 2);
    const fx = dx * cs + dy * sn + it.w / 2, fy = -dx * sn + dy * cs + it.h / 2, c = it.c;
    const ux = fx - c.cx, uy = fy - c.cy, cr = (c.rot || 0) * Math.PI / 180, cc = Math.cos(cr), cn = Math.sin(cr);
    const vx = ux * cc + uy * cn, vy = -ux * cn + uy * cc;
    return { inside: fx >= 0 && fy >= 0 && fx <= it.w && fy <= it.h, x: (vx + c.w / 2) * S.W / c.w, y: (vy + c.h / 2) * S.H / c.h };
  }
  const pxPerMm = it => S.W / it.c.w;

  /* ---- משיכה ---- */
  let stroke = null;
  function tip(diam, hard, color) {
    const d = Math.max(2, Math.ceil(diam)), c = mk(d, d), x = c.getContext('2d'), r = d / 2, h = Math.min(0.99, hard / 100);
    const g = x.createRadialGradient(r, r, 0, r, r, r), [cr, cg, cb] = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
    g.addColorStop(0, `rgba(${cr},${cg},${cb},1)`); g.addColorStop(h, `rgba(${cr},${cg},${cb},1)`); g.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
    x.fillStyle = g; x.fillRect(0, 0, d, d); return c;
  }
  function stamp(a, b) {
    const st = stroke, x = S.St.getContext('2d'), step = Math.max(1, st.diam * 0.1);
    const dx = b.x - a.x, dy = b.y - a.y, n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / step));
    for (let i = 1; i <= n; i++) x.drawImage(st.tip, a.x + dx * i / n - st.tip.width / 2, a.y + dy * i / n - st.tip.height / 2);
  }
  function recompute() {
    const st = stroke, op = CFG.op / 100, P = S.P.getContext('2d'), E = S.E.getContext('2d'), SK = strokeSrc();
    if (st.mode === 'brush') {
      P.globalCompositeOperation = 'source-over'; P.globalAlpha = 1; P.clearRect(0, 0, S.W, S.H); P.drawImage(st.P0, 0, 0); P.globalAlpha = op; P.drawImage(SK, 0, 0); P.globalAlpha = 1;
    } else {
      E.globalCompositeOperation = 'source-over'; E.globalAlpha = 1; E.clearRect(0, 0, S.W, S.H); E.drawImage(st.E0, 0, 0);
      if (st.mode === 'erase') {
        E.globalAlpha = op; E.drawImage(SK, 0, 0); E.globalAlpha = 1;
        P.globalCompositeOperation = 'source-over'; P.globalAlpha = 1; P.clearRect(0, 0, S.W, S.H); P.drawImage(st.P0, 0, 0);
        P.globalCompositeOperation = 'destination-out'; P.globalAlpha = op; P.drawImage(SK, 0, 0); P.globalAlpha = 1; P.globalCompositeOperation = 'source-over';
      } else { E.globalCompositeOperation = 'destination-out'; E.globalAlpha = op; E.drawImage(SK, 0, 0); E.globalAlpha = 1; E.globalCompositeOperation = 'source-over'; }
    }
    refresh();
  }
  cv.addEventListener('pointerdown', e => {
    if (A.tool !== 'paint' || e.button !== 0 || A.space || !S || !S.ready) return;
    const it = A.item(); if (!it || it.id !== S.id || A.isLocked(it)) return;
    const u = toLayer(it, e);
    e.stopImmediatePropagation(); e.preventDefault();   // בזמן עריכת תמונה לחיצה על הלוח לעולם לא משנה את הבחירה (אחרת הסרגל נסגר)
    if (isSel()) { selDown(u, e); return; }   // התחלה מחוץ לתמונה מוגבלת לקצה שלה
    if (!u.inside) return;
    const diam = Math.max(1, CFG.size * pxPerMm(it)), mode = CFG.mode;
    S.St.getContext('2d').clearRect(0, 0, S.W, S.H);
    stroke = { mode, diam, last: u, id: e.pointerId, P0: clone(S.P), E0: clone(S.E), tip: tip(diam, CFG.hard, mode === 'brush' ? CFG.color : '#ffffff') };
    stamp(u, u); recompute();
  }, true);
  addEventListener('pointermove', e => {
    if (A.tool === 'paint' && S && S.ready) showCur(e);
    if (S && S.ready && A.tool === 'paint' && isSel() && Q && (Q.drag || Q.poly || Q.move)) { const it = A.item(); if (it && it.id === S.id) selMove(toLayer(it, e), e); }
    else hoverSel(e);
    if (!stroke || e.pointerId !== stroke.id) return;
    const it = A.item(); if (!it || it.id !== S.id) return;
    const u = toLayer(it, e); stamp(stroke.last, u); stroke.last = u; recompute();
  });
  addEventListener('pointerup', e => { if (Q && (Q.drag || Q.move)) selUp(e); if (stroke && e.pointerId === stroke.id) finish(); });
  addEventListener('pointercancel', e => { if (stroke && e.pointerId === stroke.id) finish(); });
  let busy = Promise.resolve();
  function finish() {
    const st = stroke; stroke = null; if (!S || !S.ready) return;
    const s = S, it = s.it, wantP = st.mode !== 'restore', wantE = st.mode !== 'brush';
    const Pc = clone(s.P), Ec = clone(s.E);
    busy = busy.then(async () => {
      const old = it.paint || {}, put = async (c, oldId) => { const id = A.uid(), blob = await toBlob(c); A.assets.urls[id] = URL.createObjectURL(blob); A.assets.meta[id] = { w: s.W, h: s.H, name: 'paint' }; A.assets.put(id, { blob, name: 'paint', type: 'image/png', w: s.W, h: s.H }); return id; };
      const pa = wantP || !old.pa ? await put(Pc, old.pa) : old.pa, ea = wantE || !old.ea ? await put(Ec, old.ea) : old.ea;
      it.paint = { pa, ea, w: s.W, h: s.H }; s.sig = sigOf(it);
      A.changed('items'); A.commit(); A.emit('item');
    });
  }

  /* ---- אזור בחירה ----
     Q = הקשר הבחירה של תמונה (נשמר בזיכרון לכל תמונה): shapes = רשימת צורות {sh, op} (set/add/sub), inv = הפוך, M = מסכה מחושבת.
     השכבות החזותיות (הכהיה + מסגרת מקווקווה) מוצגות כל עוד סרגל עריכת התמונה פתוח – גם כשכלי הציור לא פעיל. */
  const QS = {}; let Q = null;
  const isSel = () => CFG.mode.startsWith('sel-');
  const qOf = (it, create) => { let q = QS[it.id]; if (!q && create) { const { W, H } = dims(it); q = QS[it.id] = { id: it.id, W, H, shapes: null, inv: false, M: null, Sm: null, mver: 0 }; } return q; };
  const hasQ = q => !!(q && q.shapes && q.shapes.length);
  const panelOpen = () => !!(A.imgEdIsOpen && A.imgEdIsOpen());
  function qDetach(q) { if (q && q.sv) { q.sv.remove(); q.svg.remove(); q.sv = q.svg = null; } }
  function syncQ() {
    const it = A.item(), want = (panelOpen() || A.tool === 'paint') && isPaintable(it) ? it : null;
    for (const id in QS) if (!want || id !== want.id) qDetach(QS[id]);
    Q = want ? qOf(want) || null : null;
    if (!Q) { selSync(); return; }
    const el = A.domOf(want.id);
    if (el && (hasQ(Q) || Q.draft || Q.poly) && (!Q.sv || !Q.sv.isConnected || Q.sv.parentNode !== el)) {
      qDetach(Q);
      const sc = Math.min(1, 1600 / Math.max(Q.W, Q.H));
      Q.sv = mk(Math.round(Q.W * sc), Math.round(Q.H * sc)); Q.sv.className = 'paintov paintsel'; el.appendChild(Q.sv);
      Q.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); Q.svg.setAttribute('class', 'paintov paintants'); Q.svg.setAttribute('viewBox', `0 0 ${Q.W} ${Q.H}`); Q.svg.setAttribute('preserveAspectRatio', 'none'); el.appendChild(Q.svg);
      if (S && S.ov && S.ov.parentNode === el) el.insertBefore(S.ov, Q.sv);   // שכבת הציור מתחת להכהיה
    }
    qPlace(); selSync();
  }
  function qPlace() {
    const q = Q; if (!q || !q.sv) return; const el = A.domOf(q.id); if (!el) return; const i = el.children[0].style;
    for (const e of [q.sv, q.svg]) { const o = e.style; o.left = i.left; o.top = i.top; o.width = i.width; o.height = i.height; o.transform = i.transform; }
    drawSel();
  }
  const clampL = u => ({ x: Math.min(Q.W, Math.max(0, u.x)), y: Math.min(Q.H, Math.max(0, u.y)) });
  function shapeOf(kind, a, b) {
    let x0 = a.x, y0 = a.y, x1 = b.x, y1 = b.y;
    if (kind === 'square' || kind === 'circle') { const d = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); x1 = x0 + (x1 < x0 ? -d : d); y1 = y0 + (y1 < y0 ? -d : d); }
    const l = Math.min(x0, x1), t = Math.min(y0, y1), w = Math.abs(x1 - x0), h = Math.abs(y1 - y0);
    return { t: kind === 'ellipse' || kind === 'circle' ? 'ell' : 'rect', l, tp: t, w, h };
  }
  const dOf = sh => {
    if (sh.t === 'rect') return `M${sh.l} ${sh.tp}h${sh.w}v${sh.h}h${-sh.w}z`;
    if (sh.t === 'ell') { const rx = sh.w / 2, ry = sh.h / 2, cx = sh.l + rx, cy = sh.tp + ry; return `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0z`; }
    return 'M' + sh.pts.map(p => p.x + ' ' + p.y).join('L') + (sh.closed === false ? '' : 'z');
  };
  const hitCtx = mk(1, 1).getContext('2d');
  function hitQ(q, p) {   // האם הנקודה בתוך אזור הבחירה (חישוב גאומטרי מהיר)
    if (!hasQ(q)) return false; let cov = false;
    for (const { sh, op } of q.shapes) { const inn = hitCtx.isPointInPath(new Path2D(dOf(sh)), p.x, p.y); if (op === 'sub') { if (inn) cov = false; } else if (inn) cov = true; }
    return q.inv ? !cov : cov;
  }
  function rebuildM(q) {
    if (!hasQ(q)) { q.M = null; q.Sm = null; return; }
    const T = q.T || (q.T = mk(q.W, q.H)), x = T.getContext('2d'); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, q.W, q.H); x.fillStyle = '#fff';
    for (const { sh, op } of q.shapes) { x.globalCompositeOperation = op === 'sub' ? 'destination-out' : 'source-over'; x.beginPath(); x.fill(new Path2D(dOf(sh))); }
    x.globalCompositeOperation = 'source-over';
    const M = q.M || (q.M = mk(q.W, q.H)), y = M.getContext('2d'); y.globalCompositeOperation = 'source-over'; y.clearRect(0, 0, q.W, q.H);
    if (q.inv) { y.fillStyle = '#fff'; y.fillRect(0, 0, q.W, q.H); y.globalCompositeOperation = 'destination-out'; y.drawImage(T, 0, 0); y.globalCompositeOperation = 'source-over'; } else y.drawImage(T, 0, 0);
    q.Sm = null;
  }
  function drawSel() {
    const q = Q; if (!q || !q.sv) return; const sv = q.sv, x = sv.getContext('2d');
    x.clearRect(0, 0, sv.width, sv.height);
    if (q.M) { x.globalCompositeOperation = 'source-over'; x.fillStyle = 'rgba(8,16,40,.45)'; x.fillRect(0, 0, sv.width, sv.height); x.globalCompositeOperation = 'destination-out'; x.drawImage(q.M, 0, 0, sv.width, sv.height); x.globalCompositeOperation = 'source-over'; }
    drawOutline();
  }
  function drawOutline() {   // מסגרת מקווקווה וקטורית: חדה בכל זום, נשארת עד "בטל בחירה"
    const q = Q; if (!q || !q.svg) return;
    const list = [...(q.shapes || []).map(e => e.sh)]; if (q.draft) list.push(q.draft.t === 'poly' ? Object.assign({}, q.draft, { closed: false }) : q.draft);
    const pps = Math.max(.001, (parseFloat(q.svg.style.width) || q.W) / q.W * A.view.s);   // פיקסלי מסך לפיקסל של השכבה
    const lw = u => (u / pps).toFixed(4);
    q.svg.innerHTML = list.map(sh => { const d = dOf(sh); return `<path d="${d}" fill="none" stroke="#000" stroke-opacity=".55" stroke-width="${lw(2)}"/><path d="${d}" fill="none" stroke="#fff" stroke-width="${lw(1)}" stroke-dasharray="${lw(5)} ${lw(4)}" class="aw"/>`; }).join('') + (q.draft && q.draft.t === 'poly' ? q.draft.pts.slice(0, -1).map((p, i) => `<rect x="${p.x - lw(i ? 2 : 3.5)}" y="${p.y - lw(i ? 2 : 3.5)}" width="${lw(i ? 4 : 7)}" height="${lw(i ? 4 : 7)}" fill="#fff" stroke="#000" stroke-width="${lw(1)}"/>`).join('') : '');
  }
  function maskOp(sh, op) {   // op: set | add | sub | invert
    const q = Q; if (!q) return;
    if (op === 'invert') { if (!hasQ(q)) return; q.inv = !q.inv; }
    else if (op === 'set' || !hasQ(q)) { if (op === 'sub') return; q.shapes = [{ sh, op: 'set' }]; q.inv = false; }
    else q.shapes.push({ sh, op: q.inv ? (op === 'add' ? 'sub' : 'add') : op });   // בבחירה הפוכה "הוספה" = הסרה מהצורות הבסיסיות
    rebuildM(q); q.mver++; syncQ(); drawSel(); selSync();
  }
  const opOf = e => e.altKey ? 'sub' : e.shiftKey ? 'add' : 'set';
  const offsetShape = (sh, dx, dy) => sh.t === 'poly' ? Object.assign({}, sh, { pts: sh.pts.map(p => ({ x: p.x + dx, y: p.y + dy })) }) : Object.assign({}, sh, { l: sh.l + dx, tp: sh.tp + dy });
  function selDown(u, e) {
    const k = CFG.mode.slice(4); if (!Q) Q = qOf(S.it, true);
    const q = Q, p = clampL(u);
    if (!q.poly && hasQ(q) && !e.shiftKey && !e.altKey && hitQ(q, u)) { q.move = { a: u, base: q.shapes.map(e2 => ({ sh: e2.sh, op: e2.op })), id: e.pointerId }; return; }   // גרירת כל האזור
    if (k === 'poly') {
      /* לחיצה כפולה (ב-pointerdown הערך detail תמיד 0, לכן לפי זמן ומרחק): סוגרת את הצורה */
      const now = performance.now(), dbl = lastDown && now - lastDown.t < 450 && Math.hypot(e.clientX - lastDown.x, e.clientY - lastDown.y) < 8;
      lastDown = { t: now, x: e.clientX, y: e.clientY };
      if (!q.poly) q.poly = { pts: [p], cur: p };
      else {
        const f = q.poly.pts[0], near = Math.hypot(f.x - p.x, f.y - p.y) * ((parseFloat(q.svg && q.svg.style.width) || q.W) / q.W * A.view.s) < 9;
        if (q.poly.pts.length >= 3 && (near || dbl)) { lastDown = null; polyClose(e); return; }
        if (dbl) return;   // לחיצה כפולה בלי מספיק נקודות – לא מוסיפים נקודה כפולה
        q.poly.pts.push(p);
      }
      q.draft = { t: 'poly', pts: [...q.poly.pts, q.poly.cur || p] }; syncQ(); drawSel(); return;
    }
    q.drag = { k, a: p, op: opOf(e), id: e.pointerId };
  }
  function selMove(u, e) {
    const q = Q; if (!q) return;
    if (q.move) { const dx = u.x - q.move.a.x, dy = u.y - q.move.a.y; q.shapes = q.move.base.map(b => ({ sh: offsetShape(b.sh, dx, dy), op: b.op })); rebuildM(q); drawSel(); return; }
    const p = clampL(u);
    if (q.drag) { q.draft = shapeOf(q.drag.k, q.drag.a, p); syncQ(); drawSel(); }
    else if (q.poly) { q.poly.cur = p; q.draft = { t: 'poly', pts: [...q.poly.pts, p] }; drawSel(); }
  }
  function selUp(e) {
    const q = Q; if (!q) return;
    if (q.move) { if (e.pointerId !== q.move.id) return; q.move = null; q.mver++; drawSel(); return; }
    const d = q.drag; if (!d || e.pointerId !== d.id) return; q.drag = null;
    const sh = q.draft; q.draft = null;
    if (sh && sh.w > 1 && sh.h > 1) maskOp(sh, d.op); else { syncQ(); drawSel(); }
  }
  let lastDown = null;
  function polyClose(e) {
    const q = Q, pl = q.poly; q.poly = null; q.draft = null;
    if (pl && pl.pts.length >= 3) maskOp({ t: 'poly', pts: pl.pts }, e && e.shiftKey ? 'add' : e && e.altKey ? 'sub' : 'set'); else { syncQ(); drawSel(); }
  }
  function selClear() { const q = Q; if (!q) return; qDetach(q); delete QS[q.id]; Q = null; selSync(); }
  function strokeSrc() {
    const q = QS[S.id]; if (!q || !q.M) return S.St;
    const m = q.Sm || (q.Sm = mk(S.W, S.H)), x = m.getContext('2d');
    x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, S.W, S.H); x.drawImage(S.St, 0, 0); x.globalCompositeOperation = 'destination-in'; x.drawImage(q.M, 0, 0); x.globalCompositeOperation = 'source-over';
    return m;
  }
  function selApply(kind) {   // מחיקת תוכן הבחירה / מילוי בצבע
    const q = S && QS[S.id]; if (!S || !S.ready || !q || !q.M) return;
    const P = S.P.getContext('2d'), E = S.E.getContext('2d');
    if (kind === 'del') {
      E.globalCompositeOperation = 'source-over'; E.drawImage(q.M, 0, 0);
      P.globalCompositeOperation = 'destination-out'; P.drawImage(q.M, 0, 0); P.globalCompositeOperation = 'source-over';
    } else {
      const m = clone(q.M), x = m.getContext('2d'); x.globalCompositeOperation = 'source-in'; x.fillStyle = CFG.color; x.fillRect(0, 0, S.W, S.H);
      E.globalCompositeOperation = 'destination-out'; E.drawImage(q.M, 0, 0); E.globalCompositeOperation = 'source-over';
      P.globalAlpha = CFG.op / 100; P.drawImage(m, 0, 0); P.globalAlpha = 1;
    }
    refresh(); commitNow();
  }
  function commitNow() { stroke = { mode: 'erase' }; finish(); }   // שמירת שתי השכבות כנכסים חדשים (כמו סוף משיכה)
  function selSync() {
    const r = document.getElementById('pnBox'); if (!r) return; const has = hasQ(Q);
    r.querySelectorAll('[data-sel]').forEach(b => { b.disabled = !has; });
  }
  addEventListener('keydown', e => {
    if (A.tool !== 'paint' || !S || !Q || e.target.matches?.('input,textarea')) return;
    if ((e.key === 'Delete' || e.key === 'Backspace') && hasQ(Q)) { e.preventDefault(); e.stopImmediatePropagation(); selApply('del'); }
    else if (e.key === 'Enter' && Q.poly) { e.preventDefault(); e.stopImmediatePropagation(); if (Q.poly.pts.length >= 3) polyClose(e); }
    else if (e.key === 'Escape' && (Q.poly || Q.drag || Q.move)) { e.preventDefault(); e.stopImmediatePropagation(); if (Q.move) { Q.shapes = Q.move.base; rebuildM(Q); } Q.poly = Q.drag = Q.move = Q.draft = null; drawSel(); }
  }, true);
  A.on('view', () => { if (Q && Q.sv) drawSel(); });
  A.on('sel', syncQ); A.on('doc', syncQ); A.on('tool', syncQ); A.on('item', syncQ); A.paintQSync = syncQ;
  function hoverSel(e) {   // סמן "הזזה" מעל אזור בחירה קיים
    const it = A.item(); let mv = false;
    if (S && S.ready && A.tool === 'paint' && isSel() && Q && !Q.drag && !Q.poly && it && it.id === S.id && hasQ(Q)) { mv = hitQ(Q, toLayer(it, e)); }
    cv.classList.toggle('sel-move', mv);
  }

  /* ---- + / - : גודל המברשת (בכלי מברשת/מחק/שחזור; הזום נשאר Ctrl ±) ---- */
  addEventListener('keydown', e => {
    if (A.tool !== 'paint' || !S || isSel() || e.ctrlKey || e.metaKey || e.altKey || e.target.matches?.('input,textarea,select')) return;
    const up = e.code === 'NumpadAdd' || e.code === 'Equal' || e.key === '+', dn = e.code === 'NumpadSubtract' || e.code === 'Minus' || e.key === '-';
    if (!up && !dn) return;
    e.preventDefault(); e.stopImmediatePropagation();
    CFG.size = Math.min(100, Math.max(0.5, +(CFG.size * (up ? 1.25 : 0.8)).toFixed(1))); save(); syncPanel();
    if (S.ready && lastMouse) showCur(lastMouse);
  }, true);
  let lastMouse = null; addEventListener('pointermove', e => { lastMouse = e; }, true);

  /* ---- סמן המברשת ---- */
  const cur = document.createElement('div'); cur.className = 'brushcur'; document.body.appendChild(cur);
  function hideCur() { cur.style.display = 'none'; }
  function cursorState() { const on = A.tool === 'paint' && !!S && S.ready; cv.classList.toggle('tool-paint', on && !isSel()); cv.classList.toggle('tool-sel', on && isSel()); if (!(A.tool === 'paint' && S)) hideCur(); }
  function showCur(e) {
    const r = cv.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom || (e.target.closest && e.target.closest('.panels,#sidebar,.side'))) { hideCur(); return; }
    if (isSel()) { hideCur(); return; }
    const d = Math.max(4, CFG.size * A.PX * A.view.s);
    cur.style.display = 'block'; cur.style.width = cur.style.height = d + 'px'; cur.style.left = e.clientX + 'px'; cur.style.top = e.clientY + 'px';
  }
  addEventListener('keydown', e => {
    if (A.tool !== 'paint' || e.target.matches?.('input,textarea')) return;
    if (e.code === 'BracketLeft' || e.code === 'BracketRight') { CFG.size = Math.min(100, Math.max(0.5, +(CFG.size * (e.code === 'BracketRight' ? 1.25 : 0.8)).toFixed(1))); save(); syncPanel(); }
  });

  /* ---- לוח ---- */
  const rng = (k, label, min, max, step, unit) => `<div class="row fxr"><label>${label}</label><input type="range" data-pn="${k}" min="${min}" max="${max}" step="${step}"><b class="fxv" data-pv="${k}" data-u="${unit}"></b></div>`;
  A.paintHtml = it => `<div class="pdbox" id="pnBox"><h4>ציור ומחיקה <span style="font-weight:normal;color:var(--mut)">· המקור לא משתנה</span></h4>
    <div class="row"><label>כלי</label><div class="seg" id="pnTools"><button data-pm="brush" title="ציור בצבע">🖌 מברשת</button><button data-pm="erase" title="מחיקת אזורים (הופכים לשקופים)">◌ מחק</button><button data-pm="restore" title="החזרת אזורים שנמחקו">↺ שחזור</button></div></div>
    <div class="row"><label>בחירה</label><div class="seg" id="pnSel" style="flex-wrap:wrap"><button data-pm="sel-rect" title="אזור בחירה מלבני">▭ מלבן</button><button data-pm="sel-square" title="אזור בחירה ריבועי">◻ ריבוע</button><button data-pm="sel-ellipse" title="אזור בחירה אליפטי">⬭ אליפסה</button><button data-pm="sel-circle" title="אזור בחירה עגול">◯ עיגול</button><button data-pm="sel-poly" title="לחיצות על נקודות; סגירה: לחיצה על הנקודה הראשונה, לחיצה כפולה או Enter">⬠ מצולע</button></div></div>
    <div class="row"><label></label><button class="mini" data-sel="inv" title="הופך בין האזור הנבחר לשאר התמונה">הפוך בחירה</button><button class="mini" data-sel="none" title="מבטל את אזור הבחירה">בטל בחירה</button></div>
    <div class="row"><label></label><button class="mini" data-sel="del" title="מוחק את תוכן אזור הבחירה (Delete)">מחק תוכן הבחירה</button><button class="mini" data-sel="fill" title="ממלא את אזור הבחירה בצבע המברשת">מלא בצבע</button></div>
    <div class="note" style="margin:0 0 4px">בחירה: גרירה (מלבן/אליפסה). <b>Shift</b> מוסיף לבחירה, <b>Alt</b> מחסיר. המברשת והמחק פועלים רק בתוך האזור.</div>
    ${rng('size', 'גודל', 0.5, 100, 0.5, 'מ"מ')}${rng('hard', 'קשיחות', 0, 100, 1, '%')}${rng('op', 'אטימות', 1, 100, 1, '%')}
    <div class="row" id="pnColorRow"><label>צבע</label><input type="color" id="pnColor"><button class="mini" id="pnEye" title="טפטפת – בחירת צבע מהמסך">💧</button></div>
    <div class="row"><label></label><button class="mini" id="pnClear" title="מסיר את כל הציור והמחיקות של הפריט הזה">נקה ציור ומחיקות</button></div>
    <div class="note" style="margin-top:4px">לחצו על כלי ואז צרו על התמונה. <b>+ / -</b> (או <b>[ ]</b>) מגדילים/מקטינים את המברשת. <b>Esc</b> – יציאה מהציור. <b>Ctrl+Z</b> מבטל משיכה.</div></div>`;
  let panelRoot = null;
  function syncPanel() {
    const r = document.getElementById('pnBox'); if (!r) return; panelRoot = r;
    cursorState();
    r.querySelectorAll('[data-pm]').forEach(b => b.classList.toggle('on', A.tool === 'paint' && b.dataset.pm === CFG.mode));
    r.querySelectorAll('[data-pn]').forEach(i => { if (document.activeElement !== i) i.value = CFG[i.dataset.pn]; const v = r.querySelector(`[data-pv="${i.dataset.pn}"]`); v.textContent = CFG[i.dataset.pn]; });
    const c = r.querySelector('#pnColor'); if (document.activeElement !== c) c.value = CFG.color;
    r.querySelector('#pnColorRow').style.opacity = CFG.mode === 'brush' || isSel() ? 1 : .4; selSync();
  }
  A.paintBind = (box, it) => {
    const r = box.querySelector('#pnBox'); if (!r) return;
    r.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.pm) { if (A.tool === 'paint' && CFG.mode === b.dataset.pm && !b.dataset.pm.startsWith('sel-')) A.setTool('select'); else { CFG.mode = b.dataset.pm; save(); A.setTool('paint'); } syncPanel(); return; }
      if (b.dataset.sel) { const q = b.dataset.sel; if (q === 'inv') maskOp(null, 'invert'); else if (q === 'none') selClear(); else selApply(q); return; }
      if (b.id === 'pnEye') { if (!window.EyeDropper) { A.toast('הטפטפת אינה נתמכת בדפדפן זה'); return; } try { const x = await new EyeDropper().open(); CFG.color = x.sRGBHex; save(); syncPanel(); } catch (_) { /* בוטל */ } return; }
      if (b.id === 'pnClear') { const i = A.item(); if (!i || !i.paint) return; i.paint = null; A.touch(true); ensure(); }
    });
    r.addEventListener('input', e => {
      const t = e.target; if (t.dataset.pn) { CFG[t.dataset.pn] = +t.value; save(); syncPanel(); } else if (t.id === 'pnColor') { CFG.color = t.value; save(); }
    });
    syncPanel();
  };
  A.on('tool', syncPanel); A.paintSync = syncPanel;
  A.paintActive = () => !!S;
  A.paintSelMask = it => Q && it && Q.id === it.id && Q.M ? { cv: Q.M, ver: Q.mver || 0 } : null;
})();
