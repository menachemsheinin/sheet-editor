/* אובייקטים על הגיליון: מסגרת (Frame) + תוכן (Content) בסגנון InDesign.
   מסגרת: x,y,w,h במ"מ (המלבן ללא סיבוב) + rot (סיבוב סביב המרכז, במעלות).
   תוכן: מרכז (cx,cy יחסית לפינת המסגרת, בצירי המסגרת), גודל c.w/c.h, סיבוב c.rot (יחסית למסגרת).
   קבוצות: doc.groups[] ; פריט שייך לקבוצה דרך it.g. פריטי קבוצה צמודים זה לזה ב-doc.items. */
(function () {
  const A = window.App, PX = A.PX, $ = id => document.getElementById(id);
  const cv = $('canvas'), pageEl = $('page'), marginEl = $('margin'), selLayer = $('sel');
  const MINMM = 2;
  A.sel = null; A.selIds = []; A.selGroup = null; A.mode = 'frame'; A.lockProp = true;
  const dom = {}; let ghost = null;

  /* ---------- גאומטריה ---------- */
  const rad = d => d * Math.PI / 180;
  const rot2 = (x, y, deg) => { const t = rad(deg), c = Math.cos(t), s = Math.sin(t); return { x: x * c - y * s, y: x * s + y * c }; };
  const frot = it => it.rot || 0;
  const fc = it => ({ x: it.x + it.w / 2, y: it.y + it.h / 2 });
  const totRot = it => frot(it) + it.c.rot;
  function aabb(it) {
    const c = fc(it), t = rad(frot(it)), cs = Math.abs(Math.cos(t)), sn = Math.abs(Math.sin(t));
    const hw = (it.w * cs + it.h * sn) / 2, hh = (it.w * sn + it.h * cs) / 2;
    return { l: c.x - hw, r: c.x + hw, t: c.y - hh, b: c.y + hh };
  }
  function contentCenter(it) { const o = rot2(it.c.cx - it.w / 2, it.c.cy - it.h / 2, frot(it)), f = fc(it); return { x: f.x + o.x, y: f.y + o.y }; }
  function setContentCenter(it, P) { const f = fc(it), d = rot2(P.x - f.x, P.y - f.y, -frot(it)); it.c.cx = d.x + it.w / 2; it.c.cy = d.y + it.h / 2; }
  const norm = d => ((d % 360) + 360) % 360;
  const byId = id => A.doc.items.find(i => i.id === id) || null;
  const groupOf = it => it && it.g ? A.doc.groups.find(g => g.id === it.g) || null : null;
  A.groupOf = groupOf; A.aabb = aabb;
  A.isLocked = it => !!(it.locked || (groupOf(it) && groupOf(it).locked));
  A.effVisible = it => it.visible !== false && !(groupOf(it) && groupOf(it).visible === false);
  A.item = () => A.sel ? byId(A.sel) : null;
  const item = A.item;
  A.selItems = () => A.selIds.map(byId).filter(Boolean);
  A.groupMembers = gid => A.doc.items.filter(i => i.g === gid);

  /* ---------- בחירה ---------- */
  function setSel(ids, group, mode) {
    A.selIds = ids.slice(); A.selGroup = group || null;
    A.sel = (ids.length === 1 && !group) ? ids[0] : null;
    A.mode = A.sel ? ((byId(A.sel) && (byId(A.sel).type === 'text' || byId(A.sel).type === 'shape')) ? 'frame' : (mode || 'frame')) : 'frame';
    ghostUpdate(); drawSel(); A.emit('sel');
  }
  A.select = (id, mode) => id ? setSel([id], null, mode) : setSel([], null);
  A.selectIds = (ids, group) => setSel(ids, group || null);
  A.selectGroup = gid => setSel(A.groupMembers(gid).map(i => i.id), gid);
  A.setMode = m => { if (!A.sel) return; if (m === 'content' && A.item() && (A.item().type === 'text' || A.item().type === 'shape')) return; A.mode = m; ghostUpdate(); drawSel(); A.emit('sel'); };
  A.toggleMode = () => A.setMode(A.mode === 'frame' ? 'content' : 'frame');

  /* ---------- עץ שכבות (למעלה = קדימה) ---------- */
  A.tree = () => {
    const items = A.doc.items, nodes = [], seen = new Set();
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i], g = groupOf(it);
      if (g) { if (seen.has(g.id)) continue; seen.add(g.id); nodes.push({ t: 'g', g, items: items.filter(x => x.g === g.id).reverse() }); }
      else nodes.push({ t: 'i', it });
    }
    return nodes;
  };
  A.flatten = nodes => {
    const out = [];
    for (let i = nodes.length - 1; i >= 0; i--) {
      const n = nodes[i];
      if (n.t === 'i') { delete n.it.g; out.push(n.it); }
      else for (let j = n.items.length - 1; j >= 0; j--) { n.items[j].g = n.g.id; out.push(n.items[j]); }
    }
    A.doc.items = out;
    A.doc.groups = A.doc.groups.filter(g => nodes.some(n => n.t === 'g' && n.g === g && n.items.length));
  };
  // העברת צומת בעץ. src: {kind:'i'|'g', id}  dst: {kind, id}  pos: 'before'|'after'|'into'
  A.moveNode = (src, dst, pos) => {
    if (src.kind === dst.kind && src.id === dst.id) return false;
    const nodes = A.tree();
    let moving = null;
    const ni = nodes.findIndex(n => (src.kind === 'g' ? n.t === 'g' && n.g.id === src.id : n.t === 'i' && n.it.id === src.id));
    if (ni >= 0) moving = nodes.splice(ni, 1)[0];
    else if (src.kind === 'i') {
      for (const n of nodes) if (n.t === 'g') { const k = n.items.findIndex(x => x.id === src.id); if (k >= 0) { moving = { t: 'i', it: n.items.splice(k, 1)[0] }; break; } }
    }
    if (!moving) return false;
    if (moving.t === 'g' && dst.kind === 'i') {       // קבוצה נגררת על פריט: נתייחס לקבוצה שמכילה אותו (אם יש) או לפריט עצמו
      const it = byId(dst.id); if (it && it.g === moving.g.id) { A.tree(); return false; }
    }
    const idxOfNode = d => nodes.findIndex(n => (d.kind === 'g' ? n.t === 'g' && n.g.id === d.id : n.t === 'i' && n.it.id === d.id));
    let placed = false;
    if (dst.kind === 'g') {
      const gi = idxOfNode(dst);
      if (gi >= 0) {
        if (pos === 'into' && moving.t === 'i') { nodes[gi].items.unshift(moving.it); placed = true; }
        else { nodes.splice(pos === 'after' ? gi + 1 : gi, 0, moving); placed = true; }
      }
    } else {
      const ti = idxOfNode(dst);
      if (ti >= 0) { nodes.splice(pos === 'after' ? ti + 1 : ti, 0, moving); placed = true; }
      else {   // היעד הוא ילד בתוך קבוצה
        for (const n of nodes) if (n.t === 'g') {
          const k = n.items.findIndex(x => x.id === dst.id);
          if (k >= 0) {
            if (moving.t === 'i') n.items.splice(pos === 'after' ? k + 1 : k, 0, moving.it);
            else { const gi = nodes.indexOf(n); nodes.splice(pos === 'after' ? gi + 1 : gi, 0, moving); }
            placed = true; break;
          }
        }
      }
    }
    if (!placed) return false;
    A.flatten(nodes); A.changed('struct'); A.commit(); return true;
  };

  /* ---------- רינדור ---------- */
  function mkEl() {
    const el = document.createElement('div');
    el.className = 'frame';
    el.innerHTML = '<img draggable="false" alt=""><div class="stroke"></div><div class="missing">קובץ חסר</div><div class="ptxt"></div><div class="shp"></div>';
    return el;
  }
  function paint(it) {
    const el = dom[it.id]; if (!el) return;
    const s = el.style, c = it.c;
    s.left = it.x * PX + 'px'; s.top = it.y * PX + 'px'; s.width = it.w * PX + 'px'; s.height = it.h * PX + 'px';
    s.transform = frot(it) ? `rotate(${frot(it)}deg)` : '';
    s.borderRadius = it.shape === 'ellipse' ? '50%' : '0';
    s.background = it.type === 'shape' ? 'transparent' : (it.bg || 'transparent');
    s.opacity = (it.opacity == null ? 100 : it.opacity) / 100;
    s.mixBlendMode = it.blend || 'normal';
    s.display = A.effVisible(it) ? 'block' : 'none';
    const img = el.children[0], st = el.children[1], miss = el.children[2], txt = el.children[3], isText = it.type === 'text';
    const url = isText ? null : (A.srcFor ? A.srcFor(it) : A.assets.urls[it.asset]);
    const isShape = it.type === 'shape', shp = el.children[4];
    if (txt) txt.style.display = isText ? 'block' : 'none';
    if (shp) shp.style.display = isShape ? 'block' : 'none';
    if (isShape) { Object.assign(it.c || (it.c = {}), { cx: it.w / 2, cy: it.h / 2, w: Math.max(it.w, 0.01), h: Math.max(it.h, 0.01), rot: 0 }); img.style.display = 'none'; miss.style.display = 'none'; st.innerHTML = ''; if (A.shapePaint) A.shapePaint(it, el, shp); return; }
    if (isText) { Object.assign(it.c || (it.c = {}), { cx: it.w / 2, cy: it.h / 2, w: it.w, h: it.h, rot: 0 }); img.style.display = 'none'; miss.style.display = 'none'; if (A.textPaint) A.textPaint(it, el, txt); }
    else if (A.pdfTint) A.pdfTint(it, img);
    if (isText) { /* אין תמונה */ }
    else if (url) { if (img.getAttribute('src') !== url) img.src = url; img.style.display = 'block'; miss.style.display = 'none'; }
    else { img.style.display = 'none'; miss.style.display = 'grid'; }
    img.style.left = (c.cx - c.w / 2) * PX + 'px'; img.style.top = (c.cy - c.h / 2) * PX + 'px';
    img.style.width = c.w * PX + 'px'; img.style.height = c.h * PX + 'px';
    img.style.transform = `rotate(${c.rot}deg)`;
    if (it.type === 'pdf' && A.pdfTileHook) A.pdfTileHook(it);
    const sk = it.stroke;
    if (!sk || !(sk.w > 0)) { st.innerHTML = ''; return; }
    const ls = A.styleById(sk.style || 'solid'), wpx = sk.w * 0.3528 * PX, W = it.w * PX, H = it.h * PX, dash = A.dashPx(ls);
    const at = `fill="none" stroke="${sk.c}" stroke-width="${wpx}" stroke-linecap="${ls.cap}"${dash ? ` stroke-dasharray="${dash}"` : ''}`;
    const shape = it.shape === 'ellipse'
      ? `<ellipse cx="${W / 2}" cy="${H / 2}" rx="${Math.max(0, (W - wpx) / 2)}" ry="${Math.max(0, (H - wpx) / 2)}" ${at}/>`
      : `<rect x="${wpx / 2}" y="${wpx / 2}" width="${Math.max(0, W - wpx)}" height="${Math.max(0, H - wpx)}" ${at}/>`;
    st.innerHTML = `<svg width="${W}" height="${H}" style="position:absolute;left:0;top:0;overflow:visible">${shape}</svg>`;
  }
  function syncItems() {
    const ids = new Set(A.doc.items.map(i => i.id));
    for (const id in dom) if (!ids.has(id)) { dom[id].remove(); delete dom[id]; }
    const before = A.selIds.length + '|' + A.selGroup;
    A.selIds = A.selIds.filter(id => ids.has(id));
    if (A.selGroup && !A.doc.groups.find(g => g.id === A.selGroup)) A.selGroup = null;
    A.sel = (A.selIds.length === 1 && !A.selGroup) ? A.selIds[0] : null;
    if (!A.sel) A.mode = 'frame';
    // סדר ה-DOM = סדר השכבות. הצומת שנערך כרגע לא מוזז (הזזה באמצע הקלדה מאבדת פוקוס), ושאר הצמתים מסודרים סביבו – כך תיבת טקסט בעריכה נשארת במקומה בסדר השכבות
    const editId = A.textEditingId && A.textEditingId();
    let next = marginEl;
    for (let i = A.doc.items.length - 1; i >= 0; i--) {
      const it = A.doc.items[i]; if (!dom[it.id]) dom[it.id] = mkEl();
      const el = dom[it.id];
      if (!(editId === it.id && el.parentNode === pageEl) && (el.parentNode !== pageEl || el.nextSibling !== next)) pageEl.insertBefore(el, next);
      next = el;
    }
    A.doc.items.forEach(paint);
    ghostUpdate(); drawSel();
    if (before !== A.selIds.length + '|' + A.selGroup) A.emit('sel');
  }
  A.syncItems = syncItems;
  A.touch = commit => {   // אחרי שינוי מאפיין של הפריט הנבחר
    const it = item(); if (!it) return;
    paint(it); ghostUpdate(); drawSel(); A.emit('item');
    A.changed('items'); if (commit) A.commit();
  };

  function ghostUpdate() {
    const it = item();
    if (!it || A.mode !== 'content' || !A.effVisible(it) || !dom[it.id]) { if (ghost) { ghost.remove(); ghost = null; } return; }
    if (!ghost) { ghost = document.createElement('div'); ghost.className = 'ghostc'; ghost.innerHTML = '<img draggable="false" alt="">'; }
    const c = it.c, url = A.srcFor ? A.srcFor(it) : A.assets.urls[it.asset], P = contentCenter(it);
    if (ghost.firstChild.getAttribute('src') !== url) ghost.firstChild.src = url || '';
    ghost.style.left = (P.x - c.w / 2) * PX + 'px'; ghost.style.top = (P.y - c.h / 2) * PX + 'px';
    ghost.style.width = c.w * PX + 'px'; ghost.style.height = c.h * PX + 'px';
    ghost.style.transform = `rotate(${totRot(it)}deg)`;
    pageEl.insertBefore(ghost, dom[it.id]);
  }

  /* ---------- שכבת הבחירה (קואורדינטות מסך, ידיות בגודל קבוע) ---------- */
  // מיקום ידית הסיבוב כך שתמיד תהיה גלויה: מעל המסגרת, אחרת מתחתיה, אחרת בתוכה
  function knobPos(l, t, w, h) {
    const W = cv.clientWidth, H = cv.clientHeight;
    const vl = Math.max(0, -l) + 24, vr = Math.min(w, W - l) - 24;
    const x = vr > vl ? Math.min(Math.max(w / 2, vl), vr) : w / 2;
    if (t - 36 >= 4) return { x, y: -34, cls: '' };
    if (t + h + 36 <= H - 4) return { x, y: h + 14, cls: 'below' };
    return { x, y: Math.min(Math.max(26, -t + 26), Math.max(26, h - 26)), cls: 'inside' };
  }
  function renameTag(g) {   // שינוי שם שכבה בלחיצה כפולה על תווית השם
    const grp = !A.sel && A.selGroup && A.doc.groups.find(x => x.id === A.selGroup), obj = (A.sel && item()) || grp; if (!obj) return;
    const r = g.getBoundingClientRect(), inp = document.createElement('input'); inp.type = 'text'; inp.className = 'tagedit'; inp.value = obj.name;
    inp.style.cssText = `left:${r.left}px;top:${r.top}px;min-width:${Math.max(180, r.width)}px`; document.body.appendChild(inp); inp.focus(); inp.select();
    let done = false;
    const fin = ok => { if (done) return; done = true; const v = inp.value.trim(); inp.remove(); if (ok && v && v !== obj.name) { obj.name = v; A.changed('struct'); A.commit(); drawSel(); } };
    inp.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') fin(true); else if (e.key === 'Escape') fin(false); };
    inp.onblur = () => fin(true);
  }
  function box(cls, l, t, w, h, rot, tag, opts) {
    const b = document.createElement('div');
    b.className = 'selbox ' + cls;
    b.style.cssText = `left:${l}px;top:${t}px;width:${w}px;height:${h}px;transform:rotate(${rot}deg)`;
    if (tag) {
      const g = document.createElement('span'); g.className = 'tag'; const tt = document.createElement('span'); tt.className = 'tt'; tt.textContent = tag; g.appendChild(tt);
      if (opts && opts.rename) { g.title = 'לחיצה כפולה – שינוי שם השכבה'; g.addEventListener('dblclick', e => { e.stopPropagation(); e.preventDefault(); renameTag(g); }); }
      g.addEventListener('pointerdown', e => e.stopPropagation());
      if (opts && opts.imgBtn) {
        const ib = document.createElement('button'); ib.className = 'imgbtn'; ib.title = 'עריכת צבע, ציור ומחיקה';
        ib.innerHTML = '<svg width="14" height="14" viewBox="0 0 16 16"><rect x="1.5" y="2.5" width="13" height="11" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="5.5" cy="6" r="1.3" fill="currentColor"/><path d="M2.5 12l3.5-3.5 2.5 2.5 2-2 3 3" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>';
        ib.addEventListener('click', e => { e.stopPropagation(); e.preventDefault(); A.imgEdToggle && A.imgEdToggle(); });
        g.appendChild(ib);
      }
      if (t < 26) g.style.top = '4px'; if (l < 0) g.style.left = Math.min(w - 60, -l + 4) + 'px'; b.appendChild(g);
    }
    if (opts && opts.handles) {
      for (const [hx, hy] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]) {
        const i = document.createElement('i');
        const edge = !(hx && hy);
        if (edge) i.className = 'edge';
        i.style.left = (hx + 1) * 50 + '%'; i.style.top = (hy + 1) * 50 + '%';
        i.style.cursor = (hx && hy) ? ((hx * hy > 0) ? 'nwse-resize' : 'nesw-resize') : (hx ? 'ew-resize' : 'ns-resize');
        i.title = edge ? 'מתיחה חופשית בכיוון אחד' : 'שינוי גודל תוך שמירת יחס · Shift – מקנים גם את התמונה יחד עם המסגרת';
        i.addEventListener('pointerdown', e => { if (e.button) return; e.stopPropagation(); e.preventDefault(); startResize(hx, hy, e); });
        b.appendChild(i);
      }
      // אזורי סיבוב מחוץ לפינות (כמו ב-InDesign): הצביעו קצת מחוץ לפינה וגררו
      for (const [hx, hy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const z = document.createElement('div'); z.className = 'rotzone';
        z.style.left = (hx + 1) * 50 + '%'; z.style.top = (hy + 1) * 50 + '%';
        z.style.marginLeft = (hx < 0 ? -22 : 4) + 'px'; z.style.marginTop = (hy < 0 ? -22 : 4) + 'px';
        z.addEventListener('pointerdown', e => { if (e.button) return; e.stopPropagation(); e.preventDefault(); startRotate(e); });
        b.appendChild(z);
      }
    }
    selLayer.appendChild(b);
    return b;
  }
  function drawSel() {
    selLayer.innerHTML = '';
    const V = A.view, k = PX * V.s;
    const sc = (x, y) => ({ x: V.x + x * k, y: V.y + y * k });
    const its = A.selItems().filter(A.effVisible);
    if (!its.length) return;
    if (A.sel) {
      const it = its[0], c = it.c, locked = A.isLocked(it), fr = frot(it);
      const fl = V.x + it.x * k, ft = V.y + it.y * k, fw = it.w * k, fh = it.h * k;
      const isLn = it.type === 'shape' && A.isLineKind && A.isLineKind(it.kind);   // קווים וחיצים: בלי מסגרת – עריכה רק בנקודות השליטה (CP)
      if (A.mode === 'frame' || locked) {
        if (!(isLn && !locked)) box('fr' + (locked ? ' locked' : ''), fl, ft, fw, fh, fr, (locked ? '🔒 ' : '') + 'מסגרת – ' + it.name + (fr ? ` · ${A.num(norm(fr), 1)}°` : ''), { handles: !locked, rename: true, imgBtn: !locked && (it.type === 'image' || it.type === 'pdf') });
        if (!locked && it.type === 'shape' && A.shapeHandles) {
          const C0 = fc(it);
          A.shapeHandles(it).forEach(hd => {
            const l = rot2(hd.p[0] - it.w / 2, hd.p[1] - it.h / 2, fr), pp = sc(C0.x + l.x, C0.y + l.y), d = document.createElement('div');
            d.className = 'adjh' + (hd.end ? ' endh' : '') + (hd.grip === 'v' ? ' vtx' + (A.selVertex && A.selVertex.id === it.id && A.selVertex.idx === hd.idx ? ' vsel' : '') : hd.grip === 'm' ? ' midh' : ''); d.title = hd.grip === 'v' ? 'נקודה – גררו להזזה (Shift/F8 = זווית קבועה · Delete = מחיקה)' : hd.grip === 'm' ? 'גררו להוספת נקודה חדשה' : hd.end ? 'נקודת קצה – גררו להזזה (Shift = זווית קבועה)' : 'נקודת שליטה – גררו לשינוי צורה'; d.style.left = pp.x + 'px'; d.style.top = pp.y + 'px';
            d.addEventListener('pointerdown', e => { if (e.button) return; e.stopPropagation(); e.preventDefault(); if (hd.grip) A.pathGripDown(it, hd, e); else startAdj(it, hd); });
            if (hd.grip === 'v') d.addEventListener('contextmenu', e => { e.preventDefault(); e.stopPropagation(); A.pathDelVertexAt(it, hd.idx); });
            selLayer.appendChild(d);
          });
        }
        if (!locked && fw > 70 && fh > 70 && (it.type === 'image' || it.type === 'pdf')) {
          const f = fc(it), g = document.createElement('div'); g.className = 'grab'; g.title = 'לחיצה: עריכת תוכן · גרירה: הזזת התמונה בתוך המסגרת';
          const p = sc(f.x, f.y); g.style.left = p.x + 'px'; g.style.top = p.y + 'px';
          g.innerHTML = '<svg width="18" height="18" viewBox="0 0 18 18"><rect x="3" y="3" width="12" height="12" rx="1" fill="none" stroke="#fff" stroke-width="1.6"/><circle cx="9" cy="9" r="2" fill="#fff"/></svg>';
          g.addEventListener('pointerdown', e => { if (e.button) return; e.stopPropagation(); e.preventDefault(); startContentMove(e, true); });
          selLayer.appendChild(g);
        }
      } else {
        box('fr dim', fl, ft, fw, fh, fr, null, null);
        const P = contentCenter(it), tr = totRot(it);
        box('content', V.x + (P.x - c.w / 2) * k, V.y + (P.y - c.h / 2) * k, c.w * k, c.h * k, tr, 'תוכן – ' + it.name + (c.rot ? ` · ${A.num(norm(c.rot), 1)}°` : ''), { handles: true, rename: true });
      }
    } else {
      let L = Infinity, T = Infinity, R = -Infinity, B = -Infinity;
      its.forEach(it => {
        const a = aabb(it); L = Math.min(L, a.l); T = Math.min(T, a.t); R = Math.max(R, a.r); B = Math.max(B, a.b);
        if (!(it.type === 'shape' && A.isLineKind && A.isLineKind(it.kind))) box('fr dim', V.x + it.x * k, V.y + it.y * k, it.w * k, it.h * k, frot(it), null, null);
      });
      const g = A.selGroup && A.doc.groups.find(x => x.id === A.selGroup);
      const anyLocked = its.some(A.isLocked);
      box('multi' + (anyLocked ? ' locked' : ''), V.x + L * k, V.y + T * k, (R - L) * k, (B - T) * k, 0, (anyLocked ? '🔒 ' : '') + (g ? 'קבוצה – ' + g.name : its.length + ' אובייקטים'), g ? { rename: true } : null);
    }
  }
  A.on('view', drawSel);

  /* ---------- בדיקות פגיעה ---------- */
  function inFrame(it, p) {
    const f = fc(it), l = rot2(p.x - f.x, p.y - f.y, -frot(it));
    if (it.type === 'shape' && it.kind === 'path') return A.pathHit(it, l);
    if (it.type === 'shape' && A.isLineKind && A.isLineKind(it.kind)) {   // קווים: קרבה לקו עצמו (או למסגרת במחברים)
      const pad = Math.max(2.5, ((it.stroke && it.stroke.w) || 1) * 0.3528 + 1.5), fl = it.flip || {};
      if (Math.abs(l.x) > it.w / 2 + pad || Math.abs(l.y) > it.h / 2 + pad) return false;
      if (it.kind !== 'line') return true;
      const ax = (fl.x ? 1 : -1) * it.w / 2, ay = (fl.y ? 1 : -1) * it.h / 2, bx = -ax, by = -ay, dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((l.x - ax) * dx + (l.y - ay) * dy) / L2));
      return Math.hypot(l.x - (ax + t * dx), l.y - (ay + t * dy)) <= pad;
    }
    if (Math.abs(l.x) > it.w / 2 || Math.abs(l.y) > it.h / 2) return false;
    if (it.shape === 'ellipse') { const dx = l.x / (it.w / 2), dy = l.y / (it.h / 2); return dx * dx + dy * dy <= 1; }
    return true;
  }
  function inContent(it, p) {
    const P = contentCenter(it), l = rot2(p.x - P.x, p.y - P.y, -totRot(it));
    return Math.abs(l.x) <= it.c.w / 2 && Math.abs(l.y) <= it.c.h / 2;
  }
  const pt = e => A.toMM(e.clientX, e.clientY);

  /* ---------- הצמדה (קווי עזר, שוליים, אובייקטים אחרים) ---------- */
  const smart = $('smart');
  const snapOn = ev => A.doc.snap !== false && !(ev && ev.altKey);
  const thr = () => 6 / (PX * A.view.s);
  function targets(axis, excl) {
    const d = A.doc, size = axis === 'x' ? d.w : d.h, t = [];
    if (d.showGuides !== false) d.guides.forEach(g => { if (g.o === (axis === 'x' ? 'v' : 'h')) t.push({ v: g.pos, k: 'guide' }); });
    t.push({ v: 0, k: 'page' }, { v: size, k: 'page' }, { v: size / 2, k: 'page' });
    if (d.showMargin && d.margin > 0) t.push({ v: d.margin, k: 'margin' }, { v: size - d.margin, k: 'margin' });
    d.items.forEach(o => {
      if ((excl && excl.has(o.id)) || !A.effVisible(o)) return;
      const a = aabb(o), lo = axis === 'x' ? a.l : a.t, hi = axis === 'x' ? a.r : a.b;
      t.push({ v: lo, k: 'item' }, { v: (lo + hi) / 2, k: 'item' }, { v: hi, k: 'item' });
    });
    return t;
  }
  function bestSnap(vals, tg) {
    let best = null; const th = thr();
    for (const x of vals) for (const t of tg) { const d = t.v - x; if (Math.abs(d) <= th && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, t }; }
    return best;
  }
  function showSnap(lines) {
    smart.innerHTML = '';
    const V = A.view, k = PX * V.s, seen = new Set();
    lines.forEach(l => {
      if (l.k === 'guide') return;
      const key = l.axis + Math.round(l.v * 10); if (seen.has(key)) return; seen.add(key);
      const d = document.createElement('div'); d.className = 'sline ' + l.axis;
      if (l.axis === 'x') d.style.left = (V.x + l.v * k) + 'px'; else d.style.top = (V.y + l.v * k) + 'px';
      smart.appendChild(d);
    });
  }
  const clearSnap = () => { smart.innerHTML = ''; };
  function snapRect(xs, ys, excl, ev) {
    if (!snapOn(ev)) { clearSnap(); return { dx: 0, dy: 0 }; }
    const tx = targets('x', excl), ty = targets('y', excl), bx = bestSnap(xs, tx), by = bestSnap(ys, ty);
    const dx = bx ? bx.d : 0, dy = by ? by.d : 0, lines = [];
    xs.forEach(x => tx.forEach(t => { if (bx && Math.abs(t.v - (x + dx)) < 0.01) lines.push({ axis: 'x', v: t.v, k: t.k }); }));
    ys.forEach(y => ty.forEach(t => { if (by && Math.abs(t.v - (y + dy)) < 0.01) lines.push({ axis: 'y', v: t.v, k: t.k }); }));
    showSnap(lines);
    return { dx, dy };
  }
  function snapPoint(p, hx, hy, excl, ev) {
    if (!snapOn(ev)) { clearSnap(); return p; }
    const lines = [], q = { x: p.x, y: p.y };
    if (hx) { const t = targets('x', excl), b = bestSnap([p.x], t); if (b) { q.x += b.d; lines.push({ axis: 'x', v: b.t.v, k: b.t.k }); } }
    if (hy) { const t = targets('y', excl), b = bestSnap([p.y], t); if (b) { q.y += b.d; lines.push({ axis: 'y', v: b.t.v, k: b.t.k }); } }
    showSnap(lines);
    return q;
  }

  /* ---------- גרירות ---------- */
  function track(onMove, onUp) {
    const mv = e => onMove(e), up = e => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); onUp && onUp(e); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
  }
  const refresh = () => { A.selItems().forEach(paint); ghostUpdate(); drawSel(); A.emit('item'); A.changed('items'); };

  function startMove(e) {
    const movable = A.selItems().filter(it => !A.isLocked(it));
    if (!movable.length) return;
    const p0 = pt(e), starts = movable.map(it => ({ it, x: it.x, y: it.y })), excl = new Set(movable.map(i => i.id));
    let L = Infinity, T = Infinity, R = -Infinity, B = -Infinity;
    movable.forEach(it => { const a = aabb(it); L = Math.min(L, a.l); T = Math.min(T, a.t); R = Math.max(R, a.r); B = Math.max(B, a.b); });
    const x0 = e.clientX, y0 = e.clientY; let moved = false;
    track(ev => {
      if (!moved && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 3) return; moved = true;
      const p = pt(ev); let dx = p.x - p0.x, dy = p.y - p0.y;
      const sn = snapRect([L + dx, (L + R) / 2 + dx, R + dx], [T + dy, (T + B) / 2 + dy, B + dy], excl, ev);
      dx += sn.dx; dy += sn.dy;
      starts.forEach(s => { s.it.x = s.x + dx; s.it.y = s.y + dy; });
      refresh();
    }, () => { clearSnap(); if (moved) A.commit(); });
  }
  function startContentMove(e, fromGrab) {
    const it = item(); if (!it || A.isLocked(it)) return;
    const p0 = pt(e), s = { cx: it.c.cx, cy: it.c.cy }, x0 = e.clientX, y0 = e.clientY; let moved = false;
    track(ev => {
      if (!moved && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 3) return;
      if (!moved) { moved = true; if (A.mode !== 'content') { A.mode = 'content'; A.emit('sel'); } }
      const p = pt(ev), d = rot2(p.x - p0.x, p.y - p0.y, -frot(it));
      it.c.cx = s.cx + d.x; it.c.cy = s.cy + d.y;
      // הצמדה: גבולות התוכן (במסגרת העמוד)
      const P = contentCenter(it), t = rad(totRot(it)), cs = Math.abs(Math.cos(t)), sn = Math.abs(Math.sin(t));
      const bw = it.c.w * cs + it.c.h * sn, bh = it.c.w * sn + it.c.h * cs;
      const sp = snapRect([P.x - bw / 2, P.x, P.x + bw / 2], [P.y - bh / 2, P.y, P.y + bh / 2], null, ev);
      if (sp.dx || sp.dy) setContentCenter(it, { x: P.x + sp.dx, y: P.y + sp.dy });
      refresh();
    }, () => { clearSnap(); if (moved) A.commit(); else if (fromGrab) A.setMode('content'); });
  }
  function startResize(hx, hy, e) {
    const it = item(); if (!it || A.isLocked(it)) return;
    const excl = new Set([it.id]);
    if (A.mode === 'frame') {
      const th = frot(it), s = { x: it.x, y: it.y, w: it.w, h: it.h }, C0 = fc(it), P0 = contentCenter(it), c0 = it.c ? { ...it.c } : null;
      const ao = rot2(-hx * s.w / 2, -hy * s.h / 2, th), anchor = { x: C0.x + ao.x, y: C0.y + ao.y };
      track(ev => {
        const raw = pt(ev), p = th % 360 === 0 ? snapPoint(raw, hx, hy, excl, ev) : raw;
        const pl = rot2(p.x - C0.x, p.y - C0.y, -th);
        let nw = hx ? hx * pl.x + s.w / 2 : s.w, nh = hy ? hy * pl.y + s.h / 2 : s.h;
        const mnm = (it.type === 'shape' && A.isLineKind && A.isLineKind(it.kind)) ? 0.01 : MINMM;
        nw = Math.max(mnm, nw); nh = Math.max(mnm, nh);
        let fs = 0;   // Shift + פינה: הקנאת המסגרת והתוכן יחד (Scale), ביחס קבוע
        if (ev.shiftKey && hx && hy) { fs = Math.max(nw / s.w, nh / s.h); nw = s.w * fs; nh = s.h * fs; }
        const a2 = rot2(-hx * nw / 2, -hy * nh / 2, th), N = { x: anchor.x - a2.x, y: anchor.y - a2.y };
        it.w = nw; it.h = nh; it.x = N.x - nw / 2; it.y = N.y - nh / 2;
        if (c0) it.c = { ...c0 };
        if (fs && c0 && it.type !== 'text' && it.type !== 'shape') it.c = { ...c0, cx: c0.cx * fs, cy: c0.cy * fs, w: c0.w * fs, h: c0.h * fs };
        else setContentCenter(it, P0);  // התוכן נשאר במקומו על הגיליון (חיתוך)
        refresh();
      }, () => { clearSnap(); A.commit(); });
    } else {
      const c0 = { ...it.c }, th = totRot(it), P0 = contentCenter(it);
      const ao = rot2(-hx * c0.w / 2, -hy * c0.h / 2, th), anchor = { x: P0.x + ao.x, y: P0.y + ao.y };
      const corner = hx && hy;
      track(ev => {
        const p = th % 360 === 0 ? snapPoint(pt(ev), hx, hy, null, ev) : pt(ev);
        const pl = rot2(p.x - P0.x, p.y - P0.y, -th);
        let nw = hx ? hx * pl.x + c0.w / 2 : c0.w, nh = hy ? hy * pl.y + c0.h / 2 : c0.h;
        // פינה = שמירת יחס (Shift = חופשי). אמצע צלע = מתיחה חופשית (Shift = שמירת יחס)
        const proportional = corner ? !ev.shiftKey : ev.shiftKey;
        if (proportional) {
          let f = corner ? Math.max(nw / c0.w, nh / c0.h) : (hx ? nw / c0.w : nh / c0.h);
          f = Math.max(f, MINMM / Math.min(c0.w, c0.h)); nw = c0.w * f; nh = c0.h * f;
        } else { nw = Math.max(MINMM, nw); nh = Math.max(MINMM, nh); }
        const a2 = rot2(-hx * nw / 2, -hy * nh / 2, th);
        it.c.w = nw; it.c.h = nh; setContentCenter(it, { x: anchor.x - a2.x, y: anchor.y - a2.y });
        refresh();
      }, () => { clearSnap(); A.commit(); });
    }
  }
  function startAdj(it, hd) {
    track(ev => {
      const C0 = fc(it), p = pt(ev), l = rot2(p.x - C0.x, p.y - C0.y, -frot(it));
      A.shapeSetAdj(it, hd, l.x + it.w / 2, l.y + it.h / 2, ev); refresh();
    }, () => A.commit());
  }
  function startRotate(e) {
    const it = item(); if (!it || A.isLocked(it)) return;
    const content = A.mode === 'content', Cp = content ? contentCenter(it) : fc(it), r = cv.getBoundingClientRect(), k = PX * A.view.s;
    const cx = r.left + A.view.x + Cp.x * k, cy = r.top + A.view.y + Cp.y * k;
    const a0 = Math.atan2(e.clientY - cy, e.clientX - cx), start = content ? it.c.rot : frot(it), base = content ? frot(it) : 0;
    const tip = document.createElement('div'); tip.className = 'rottip'; document.body.appendChild(tip);
    track(ev => {
      let v = start + (Math.atan2(ev.clientY - cy, ev.clientX - cx) - a0) * 180 / Math.PI, snapped = false;
      if (ev.shiftKey) v = Math.round((v + base) / 15) * 15 - base;
      else if (!ev.altKey) {   // הצמדה מגנטית לצירים (0° / 90° / 180° / 270° על הגיליון); Alt = ביטול זמני
        const tot = v + base, q = Math.round(tot / 90) * 90;
        if (Math.abs(tot - q) <= 3) { v = q - base; snapped = true; }
      }
      v = Math.round(norm(v) * 100) / 100;
      if (content) it.c.rot = v; else it.rot = v;
      const shown = Math.round(norm(v + base) * 10) / 10;
      tip.textContent = shown + '°'; tip.classList.toggle('snap', snapped || shown % 15 === 0 && ev.shiftKey);
      tip.style.left = ev.clientX + 16 + 'px'; tip.style.top = ev.clientY + 16 + 'px';
      refresh();
    }, () => { tip.remove(); A.commit(); });
  }

  /* ---------- אירועי קנבס ---------- */
  function topHit(p) {
    for (let i = A.doc.items.length - 1; i >= 0; i--) { const it = A.doc.items[i]; if (A.effVisible(it) && !A.isLocked(it) && inFrame(it, p)) return it; }
    return null;
  }
  const inSel = id => A.selIds.includes(id);
  function startMarquee(e) {
    const r = cv.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY, base = e.shiftKey ? A.selIds.slice() : [];
    const d = document.createElement('div'); d.className = 'marquee'; cv.appendChild(d); let moved = false;
    track(ev => {
      if (!moved && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 4) return; moved = true;
      const l = Math.min(x0, ev.clientX), t = Math.min(y0, ev.clientY), w = Math.abs(ev.clientX - x0), h = Math.abs(ev.clientY - y0);
      d.style.cssText = `left:${l - r.left}px;top:${t - r.top}px;width:${w}px;height:${h}px`;
      const a = A.toMM(l, t), b = A.toMM(l + w, t + h), ids = new Set(base);
      A.doc.items.forEach(it => {
        if (!A.effVisible(it) || A.isLocked(it)) return;
        const bb = aabb(it); if (bb.r < a.x || bb.l > b.x || bb.b < a.y || bb.t > b.y) return;
        if (it.g) A.groupMembers(it.g).forEach(m => ids.add(m.id)); else ids.add(it.id);
      });
      const arr = [...ids], gs = new Set(arr.map(id => byId(id).g));
      A.selectIds(arr, (gs.size === 1 && [...gs][0] && A.groupMembers([...gs][0]).length === arr.length) ? [...gs][0] : null);
    }, () => { d.remove(); if (!moved && !base.length) A.select(null); });
  }
  cv.addEventListener('pointerdown', e => {
    if (e.button !== 0 || A.space) return;
    const p = pt(e), cur = item();
    if (cur && A.mode === 'content' && !A.isLocked(cur) && inContent(cur, p)) { e.preventDefault(); startContentMove(e, false); return; }
    // לחיצה בתוך אלמנט שכבר נבחר (למשל בחירה מתפריט קליק ימני) משאירה אותו נבחר, גם אם מעליו אלמנט אחר
    if (!e.shiftKey && !e.ctrlKey && !e.metaKey && A.selIds.length) {
      const sh = A.selItems().find(i => A.effVisible(i) && !A.isLocked(i) && inFrame(i, p));
      if (sh) { e.preventDefault(); startMove(e); return; }
    }
    const hit = topHit(p);
    if (!hit) { e.preventDefault(); startMarquee(e); return; }
    e.preventDefault();
    if (e.shiftKey) {   // הוספה/הסרה מהבחירה
      const ids = new Set(A.selIds), grp = hit.g ? A.groupMembers(hit.g).map(m => m.id) : [hit.id];
      if (grp.every(id => ids.has(id))) grp.forEach(id => ids.delete(id)); else grp.forEach(id => ids.add(id));
      A.selectIds([...ids], null); return;
    }
    if (e.ctrlKey || e.metaKey) { A.select(hit.id, 'frame'); startMove(e); return; }   // בחירה בתוך קבוצה
    if (!inSel(hit.id)) { if (hit.g) A.selectGroup(hit.g); else A.select(hit.id, 'frame'); }
    startMove(e);
  });
  cv.addEventListener('dblclick', e => {
    if (A.space || A.tool === 'paint') return;   // במצב ציור/בחירה לחיצה כפולה שייכת לכלי (למשל סגירת מצולע), לא למעבר בין מסגרת לתוכן
    const p = pt(e), cur = item();
    if (cur && A.mode === 'content' && inContent(cur, p)) { A.setMode('frame'); return; }
    const hit = (cur && !A.selGroup && A.effVisible(cur) && !A.isLocked(cur) && inFrame(cur, p)) ? cur : topHit(p);
    if (!hit) return;
    if (A.selGroup || (hit.g && hit.id !== A.sel)) { A.select(hit.id, 'frame'); return; }   // כניסה לקבוצה
    if (hit.id !== A.sel) A.select(hit.id, 'content'); else A.toggleMode();
  });

  /* ---------- פעולות ---------- */
  const lockedToast = () => A.toast('השכבה נעולה – בטלו את הנעילה בפאנל השכבות');
  const needOne = fn => function () {
    const it = item();
    if (!it) {   // בחירה מרובה: הפעולה חלה על כל האלמנטים הלא נעולים שנבחרו (כל אחד לפי המסגרת והתוכן שלו)
      const its = A.selItems().filter(i => i.type !== 'text' && i.type !== 'shape'); if (!its.length) return;
      const ed = its.filter(i => !A.isLocked(i)); if (!ed.length) { lockedToast(); return; }
      ed.forEach(i => fn(i, ...arguments)); A.changed('items'); A.syncItems(); A.commit(); A.refreshPanels && A.refreshPanels(); return;
    }
    if (A.isLocked(it)) { lockedToast(); return; } fn(it, ...arguments);
  };
  const bboxOfContent = (it) => { const c = it.c, th = rad(c.rot); return { bw: c.w * Math.abs(Math.cos(th)) + c.h * Math.abs(Math.sin(th)), bh: c.w * Math.abs(Math.sin(th)) + c.h * Math.abs(Math.cos(th)) }; };
  A.ops = {
    fill: needOne(it => { it.c.rot = 0; const { bw, bh } = bboxOfContent(it), f = Math.max(it.w / bw, it.h / bh); it.c.w *= f; it.c.h *= f; it.c.cx = it.w / 2; it.c.cy = it.h / 2; A.touch(true); }),
    fit: needOne(it => { it.c.rot = 0; const { bw, bh } = bboxOfContent(it), f = Math.min(it.w / bw, it.h / bh); it.c.w *= f; it.c.h *= f; it.c.cx = it.w / 2; it.c.cy = it.h / 2; A.touch(true); }),
    center: needOne(it => { it.c.cx = it.w / 2; it.c.cy = it.h / 2; A.touch(true); }),
    rotate: needOne((it, d) => { it.c.rot = norm(it.c.rot + d); A.touch(true); }),
    rotateFrame: needOne((it, d) => { it.rot = norm(frot(it) + d); A.touch(true); }),
    frameToContent: needOne(it => {
      const c = it.c, { bw, bh } = bboxOfContent(it);
      const P = contentCenter(it); it.w = bw; it.h = bh; it.x = P.x - bw / 2; it.y = P.y - bh / 2;
      setContentCenter(it, P); A.touch(true);
    }),
    remove() {
      const its = A.selItems().filter(i => !A.isLocked(i));
      if (!its.length) { if (A.selIds.length) lockedToast(); return; }
      const ids = new Set(its.map(i => i.id));
      A.doc.items = A.doc.items.filter(i => !ids.has(i.id));
      A.doc.groups = A.doc.groups.filter(g => A.doc.items.some(i => i.g === g.id));
      A.setSelNone(); A.changed('struct'); A.commit();
    },
    dup() {
      const its = A.selItems(); if (!its.length) return;
      const newIds = [], gmap = {};
      its.forEach(it => {
        const n = JSON.parse(JSON.stringify(it)); n.id = A.uid(); n.x += 10; n.y += 10; if (its.length === 1) n.name += ' (עותק)';
        if (n.g) { if (A.selGroup === n.g) { if (!gmap[n.g]) { const g0 = A.doc.groups.find(g => g.id === n.g), g1 = { ...g0, id: A.uid(), name: g0.name + ' (עותק)' }; A.doc.groups.push(g1); gmap[n.g] = g1.id; } n.g = gmap[n.g]; } else delete n.g; }
        A.doc.items.push(n); newIds.push(n.id);
      });
      A.changed('struct');
      if (A.selGroup) A.selectGroup(gmap[A.selGroup]); else if (newIds.length === 1) A.select(newIds[0], 'frame'); else A.selectIds(newIds, null);
      A.commit();
    },
    copy(cut) {
      const its = A.selItems(); if (!its.length) return false;
      const gids = new Set(its.map(i => i.g).filter(Boolean));
      A.clip = { stamp: 'sheets-clip:' + A.uid(), items: JSON.parse(JSON.stringify(its)), groups: JSON.parse(JSON.stringify(A.doc.groups.filter(g => gids.has(g.id) && A.selGroup === g.id))), n: 0 };
      try { navigator.clipboard.writeText(A.clip.stamp).catch(() => { }); } catch (e) { }   // ניקוי תוכן ישן מלוח המערכת (גם בהעתקה מהתפריט)
      A.toast((cut ? 'נגזרו ' : 'הועתקו ') + its.length + (its.length > 1 ? ' אובייקטים' : ' אובייקט') + ' – Ctrl+V להדבקה');
      if (cut) A.ops.remove();
      return true;
    },
    paste() {
      const c = A.clip; if (!c || !c.items.length) return false;
      c.n++; const off = 10 * c.n, gmap = {}, ids = [];
      c.groups.forEach(g => { const g1 = { ...g, id: A.uid() }; A.doc.groups.push(g1); gmap[g.id] = g1.id; });
      c.items.forEach(it => {
        const n = JSON.parse(JSON.stringify(it)); n.id = A.uid(); n.x += off; n.y += off; n.locked = false;
        if (n.g) { if (gmap[n.g]) n.g = gmap[n.g]; else delete n.g; }
        A.doc.items.push(n); ids.push(n.id);
      });
      A.changed('struct');
      const g0 = c.groups[0] && gmap[c.groups[0].id];
      if (g0) A.selectGroup(g0); else if (ids.length === 1) A.select(ids[0], 'frame'); else A.selectIds(ids, null);
      A.commit(); return true;
    },
    z(d) {   // d=+1 קדימה, -1 אחורה
      const nodes = A.tree(); let list = null, idx = -1;
      if (A.selGroup) { idx = nodes.findIndex(n => n.t === 'g' && n.g.id === A.selGroup); list = nodes; }
      else if (A.sel) {
        idx = nodes.findIndex(n => n.t === 'i' && n.it.id === A.sel); list = nodes;
        if (idx < 0) for (const n of nodes) if (n.t === 'g') { const k = n.items.findIndex(x => x.id === A.sel); if (k >= 0) { list = n.items; idx = k; break; } }
      }
      if (!list || idx < 0) return;
      const j = idx - d; if (j < 0 || j >= list.length) return;
      [list[idx], list[j]] = [list[j], list[idx]];
      A.flatten(nodes); A.changed('struct'); A.commit();
    },
    group() {
      const its = A.selItems(); if (its.length < 2) { A.toast('בחרו לפחות שני אובייקטים לקיבוץ (Shift+לחיצה, או גרירת מסגרת בחירה)'); return; }
      const nodes = A.tree(), ids = new Set(its.map(i => i.id));
      let at = -1; const members = [];
      // מיקום הקבוצה: המקום של הפריט העליון ביותר שנבחר
      nodes.forEach((n, i) => {
        if (n.t === 'i' && ids.has(n.it.id)) { if (at < 0) at = i; members.push(n.it); }
        else if (n.t === 'g') { const sel = n.items.filter(x => ids.has(x.id)); if (sel.length) { if (at < 0) at = i; members.push(...sel); n.items = n.items.filter(x => !ids.has(x.id)); } }
      });
      const g = { id: A.uid(), name: 'קבוצה ' + (A.doc.groups.length + 1), collapsed: false, visible: true, locked: false };
      A.doc.groups.push(g);
      const kept = nodes.filter(n => !(n.t === 'i' && ids.has(n.it.id)));
      // חישוב מקום ההכנסה אחרי הסרה
      const before = nodes.slice(0, at).filter(n => !(n.t === 'i' && ids.has(n.it.id))).length;
      kept.splice(before, 0, { t: 'g', g, items: members });
      A.flatten(kept); A.changed('struct'); A.selectGroup(g.id); A.commit();
    },
    ungroup() {
      let gid = A.selGroup || (A.item() && A.item().g); if (!gid) return;
      const members = A.groupMembers(gid).map(i => i.id);
      A.doc.items.forEach(i => { if (i.g === gid) delete i.g; });
      A.doc.groups = A.doc.groups.filter(g => g.id !== gid);
      A.changed('struct'); A.selectIds(members, null); A.commit();
    },
    lockToggle() {
      if (A.selGroup) { const g = A.doc.groups.find(x => x.id === A.selGroup); g.locked = !g.locked; }
      else { const its = A.selItems(); const to = !its.every(i => i.locked); its.forEach(i => { i.locked = to; }); }
      A.changed('struct'); A.commit();
    },
    selectAll() { const ids = A.doc.items.filter(i => A.effVisible(i) && !A.isLocked(i)).map(i => i.id); A.selectIds(ids, null); },
    nudge(dx, dy) {
      const its = A.selItems().filter(i => !A.isLocked(i)); if (!its.length) return;
      if (A.sel && A.mode === 'content') { const it = its[0], d = rot2(dx, dy, -frot(it)); it.c.cx += d.x; it.c.cy += d.y; }
      else its.forEach(it => { it.x += dx; it.y += dy; });
      refresh(); clearTimeout(A.ops._t); A.ops._t = setTimeout(A.commit, 400);
    }
  };
  A.setSelNone = () => setSel([], null);
  A.hitsAt = p => A.doc.items.filter(it => A.effVisible(it) && inFrame(it, p)).reverse();   // כל האלמנטים בנקודה, מהעליון לתחתון (כולל נעולים)
  A.topHit = topHit; A.domOf = id => dom[id]; A.refreshItem = it => { paint(it); ghostUpdate(); drawSel(); A.emit('item'); A.changed('items'); };
  A.on('doc', syncItems);

  /* ---------- ייבוא תמונות ---------- */
  const toastEl = $('toast'); let tt;
  A.toast = msg => { toastEl.textContent = msg; toastEl.style.display = 'block'; clearTimeout(tt); tt = setTimeout(() => toastEl.style.display = 'none', 4500); };
  const measure = url => new Promise(res => { const im = new Image(); im.onload = () => res({ w: im.naturalWidth || 300, h: im.naturalHeight || 150 }); im.onerror = () => res(null); im.src = url; });

  async function importFiles(files, at) {
    const d = A.doc; let n = 0, lastId = null, bad = [];
    for (const f of files) {
      if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) { await A.pdfImport([f], at); continue; }
      if (!/^image\//.test(f.type)) { bad.push(f.name); continue; }
      const url = URL.createObjectURL(f), dim = await measure(url);
      if (!dim) { bad.push(f.name); URL.revokeObjectURL(url); continue; }
      const id = A.uid();
      A.assets.urls[id] = url; A.assets.meta[id] = { w: dim.w, h: dim.h, name: f.name };
      A.assets.put(id, { blob: f, name: f.name, type: f.type, w: dim.w, h: dim.h });
      const asp = dim.w / dim.h, maxW = d.w * 0.55, maxH = d.h * 0.55;
      const fw = Math.min(maxW, maxH * asp), fh = fw / asp, off = n * 15;
      const cx = (at ? at.x : d.w / 2) + off, cy = (at ? at.y : d.h / 2) + off;
      const it = { id: A.uid(), type: 'image', name: f.name.replace(/\.[^.]+$/, ''), asset: id, x: cx - fw / 2, y: cy - fh / 2, w: fw, h: fh, rot: 0, shape: 'rect', bg: null, stroke: { w: 0, c: '#000000', style: 'solid' }, opacity: 100, blend: 'normal', visible: true, locked: false, c: { cx: fw / 2, cy: fh / 2, w: fw, h: fh, rot: 0 } };
      d.items.push(it); lastId = it.id; n++;
    }
    if (bad.length) A.toast('לא נתמך (בשלב זה): ' + bad.join(', ') + ' — נתמכים JPG, PNG, WebP, GIF, SVG ו-PDF');
    if (n) { A.changed('struct'); A.select(lastId, 'frame'); A.commit(); }
  }
  A.importFiles = importFiles;
  const picker = $('filePick');
  A.pickImages = () => picker.click();
  picker.addEventListener('change', () => { importFiles([...picker.files]); picker.value = ''; });

  cv.addEventListener('dragover', e => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) { e.preventDefault(); cv.classList.add('dropping'); } });
  cv.addEventListener('dragleave', () => cv.classList.remove('dropping'));
  cv.addEventListener('drop', e => { e.preventDefault(); cv.classList.remove('dropping'); importFiles([...e.dataTransfer.files], pt(e)); });
  addEventListener('dragover', e => e.preventDefault()); addEventListener('drop', e => e.preventDefault());
  const stampClip = e => { if (A.copyPending && A.clip && e.clipboardData) { e.clipboardData.setData('text/plain', A.clip.stamp); e.preventDefault(); } A.copyPending = false; };
  addEventListener('copy', stampClip); addEventListener('cut', stampClip);
  addEventListener('paste', e => {
    if (/INPUT|TEXTAREA/.test(e.target.tagName) || e.target.isContentEditable) return;
    const cd = e.clipboardData, txt = cd ? cd.getData('text/plain') : '';
    if (A.clip && txt === A.clip.stamp) { e.preventDefault(); A.ops.paste(); return; }   // ההעתקה האחרונה הייתה מתוך הקובץ
    const fs = [...(cd ? cd.files : [])].filter(f => /^image\//.test(f.type) || f.type === 'application/pdf');
    if (fs.length) { e.preventDefault(); importFiles(fs); }
    else if (A.clip && !txt) { e.preventDefault(); A.ops.paste(); }
  });
})();
