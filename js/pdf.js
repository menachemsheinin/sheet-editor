/* ייבוא PDF: רינדור עמוד לתמונה שקופה, קנ"מ מקורי / בגיליון, כיול במדידה, צביעת קווים.
   פריט PDF: type:'pdf', asset (קובץ ה-PDF), page, npages, nat:{w,h} (גודל העמוד במ"מ = גודל הנייר המקורי),
   orig (מכנה הקנ"מ המקורי, למשל 100), pstyle:{mode:'original'|'mono', color, key}.
   גודל התוכן על הגיליון c.w / nat.w = גורם ההגדלה z, והקנ"מ האפקטיבי = orig / z. */
(function () {
  const A = window.App, $ = id => document.getElementById(id);
  const MM = 25.4 / 72;
  A.SCALES = [1, 2, 5, 10, 20, 25, 50, 75, 100, 125, 150, 200, 250, 500, 1000, 2000, 5000];
  A.fmtScale = n => '1:' + (n >= 10 ? String(Math.round(n)) : String(Math.round(n * 100) / 100));
  A.pdfOK = !!window.pdfjsLib;
  if (A.pdfOK) pdfjsLib.GlobalWorkerOptions.workerSrc = 'lib/pdf.worker.min.js';

  // ---- שמירת מקור התמונה הבסיסי + תצוגה ----
  const baseSrc = it => A.assets.urls[it.asset] || null;
  const cache = {}, lastUrl = {}, want = {};
  let timer = null, queue = Promise.resolve();

  A.pdfDoc = id => {
    A.pdfDocs = A.pdfDocs || {};
    return A.pdfDocs[id] || (A.pdfDocs[id] = (async () => {
      const url = A.assets.urls[id]; if (!url) throw new Error('missing');
      const buf = await (await fetch(url)).arrayBuffer();
      return pdfjsLib.getDocument({ data: buf }).promise;
    })());
  };
  A.pdfPageInfo = async (assetId, n) => {
    const doc = await A.pdfDoc(assetId), pg = await doc.getPage(n), v = pg.getViewport({ scale: 1 });
    return { w: v.width * MM, h: v.height * MM, n: doc.numPages };
  };
  const variantOf = it => (it.pstyle && it.pstyle.mode === 'mono') ? 'mask' : (it.pstyle && it.pstyle.key ? 'key' : 'raw');
  /* שכבות PDF (Optional Content): it.pstyle.hide = מזהי שכבות מוסתרות */
  const hideOf = it => (it.pstyle && it.pstyle.hide && it.pstyle.hide.length) ? it.pstyle.hide : null;
  const hideSig = it => { const h = hideOf(it); return h ? h.slice().sort().join(',') : ''; };
  A.pdfHidden = hideOf;
  A.pdfRenderOpts = async (assetId, hide) => {
    if (!hide || !hide.length) return {};
    const doc = await A.pdfDoc(assetId), cfg = await doc.getOptionalContentConfig();
    hide.forEach(id => { try { cfg.setVisibility(id, false); } catch (e) {} });
    return { optionalContentConfigPromise: Promise.resolve(cfg) };
  };
  const layCache = {};
  A.pdfLayers = assetId => layCache[assetId] || (layCache[assetId] = layersOf(assetId));
  const layersOf = async assetId => {
    const doc = await A.pdfDoc(assetId), cfg = await doc.getOptionalContentConfig(), g = cfg && cfg.getGroups && cfg.getGroups();
    if (!g) return [];
    const ids = Object.keys(g), used = new Set(), out = [];
    const ord = (cfg.getOrder && cfg.getOrder()) || null;
    const walk = o => { (o || []).forEach(x => { if (typeof x === 'string') { if (g[x] && !used.has(x)) { used.add(x); out.push({ id: x, name: g[x].name || x, on: cfg.isVisible(x) }); } } else if (x && x.order) walk(x.order); }); };
    walk(ord); ids.forEach(id => { if (!used.has(id)) out.push({ id, name: g[id].name || id, on: cfg.isVisible(id) }); });
    return out;
  };

  /* ---- סגנון לכל שכבה: צבע / סוג קו / עובי. it.pstyle.lay = { מזהה: { c, d, w(pt על הגיליון) } } ----
     כל שכבה מסוגננת מצוירת בנפרד עם עטיפה להקשר הציור שדורסת צבע, עובי וקווקוו בעת stroke/fill. */
  const styledOf = s => !!s && (!!s.c || (!!s.d && s.d !== 'orig') || s.w > 0 || (s.t > 0 && s.t !== 1));
  const laySt = it => { const L = it.pstyle && it.pstyle.lay; if (!L) return []; const h = new Set(hideOf(it) || []); return Object.keys(L).filter(id => !h.has(id) && styledOf(L[id])).map(id => ({ id, s: L[id] })); };
  const laySig = it => { const st = laySt(it); return hideSig(it) + (st.length ? '#' + JSON.stringify(st) + '@' + Math.round(it.c.w) : ''); };
  A.pdfCustom = it => !!hideOf(it) || laySt(it).length > 0;
  const DASH = { solid: [], dash: [6, 3], dot: [1, 2.5], dashdot: [6, 2.5, 1, 2.5], long: [12, 4] };
  function styledCtx(ctx, s, pxMm) {
    const P = CanvasRenderingContext2D.prototype, wantPx = s.w > 0 ? s.w * 25.4 / 72 * pxMm : 0, K = { stroke: 1, strokeText: 1, fill: 0, fillText: 0, fillRect: 0, strokeRect: 1 }, W = {};
    const isBg = a => { const m = ctx.getTransform(); return m.a === 1 && m.d === 1 && !m.b && !m.c && !m.e && !m.f && a[2] >= ctx.canvas.width && a[3] >= ctx.canvas.height; };
    const kOf = () => { const m = ctx.getTransform(); return Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) || 1; };
    Object.keys(K).forEach(name => {
      W[name] = (...a) => {
        const sv = { lw: ctx.lineWidth, ss: ctx.strokeStyle, fs: ctx.fillStyle, dash: ctx.getLineDash(), cap: ctx.lineCap };
        try {
          if (name === 'fillRect' && isBg(a)) return P[name].apply(ctx, a);   // מילוי הרקע של pdf.js – לא נוגעים
          const white = v => typeof v === 'string' && /^#f{3,6}$/i.test(v);     // מילוי לבן = "מחיקה" בשרטוט CAD, נשאר לבן
          if (s.c) { if (!white(sv.ss)) ctx.strokeStyle = s.c; if (!white(sv.fs)) ctx.fillStyle = s.c; }
          if (K[name]) {
            const k = kOf(), lwPx = wantPx || ctx.lineWidth * k, lts = s.t > 0 ? s.t : 1;
            if (wantPx) ctx.lineWidth = wantPx / k;
            if (s.d && s.d !== 'orig') { ctx.setLineDash((DASH[s.d] || []).map(v => v * lwPx / k * lts)); if (s.d === 'dot') ctx.lineCap = 'round'; }
            else if (lts !== 1 && sv.dash.length) { ctx.setLineDash(sv.dash.map(v => v * lts)); ctx.lineDashOffset = ctx.lineDashOffset * lts; }
          }
          return P[name].apply(ctx, a);
        } finally { ctx.lineWidth = sv.lw; ctx.strokeStyle = sv.ss; ctx.fillStyle = sv.fs; ctx.setLineDash(sv.dash); ctx.lineCap = sv.cap; }
      };
    });
    Object.keys(W).forEach(n => { ctx[n] = W[n]; });      // מאפיינים עצמיים על ההקשר: אין עלות לשאר הקריאות
    return ctx;
  }
  const unstyleCtx = ctx => ['stroke', 'strokeText', 'fill', 'fillText', 'fillRect', 'strokeRect'].forEach(n => { delete ctx[n]; });
  const freeCache = new WeakMap();
  async function hasUnlayered(pg) {   // האם יש בעמוד ציור מחוץ לכל שכבה (לפי רשימת הפעולות)
    if (freeCache.has(pg)) return freeCache.get(pg);
    const O = pdfjsLib.OPS, ol = await pg.getOperatorList(), draw = new Set([O.stroke, O.fill, O.eoFill, O.fillStroke, O.eoFillStroke, O.closeStroke, O.closeFillStroke, O.closeEOFillStroke, O.showText, O.showSpacedText, O.paintImageXObject, O.paintInlineImageXObject, O.paintImageMaskXObject, O.shadingFill].filter(x => x !== undefined));
    let depth = 0, stack = [], free = false;
    for (let i = 0; i < ol.fnArray.length && !free; i++) {
      const f = ol.fnArray[i];
      if (f === O.beginMarkedContentProps) { const a = ol.argsArray[i]; const oc = a && a[0] === 'OC'; stack.push(oc); if (oc) depth++; }
      else if (f === O.beginMarkedContent) stack.push(false);
      else if (f === O.endMarkedContent) { if (stack.pop()) depth--; }
      else if (!depth && draw.has(f)) free = true;
    }
    freeCache.set(pg, free); return free;
  }
  /* מצייר עמוד PDF על קנבס, עם שכבות מוסתרות ושכבות מסוגננות. pxMm = פיקסלים למ"מ גיליון בקנבס */
  A.pdfDrawPage = async (it, pg, c, vp, transform, pxMm) => {
    const ctx = c.getContext('2d', { willReadFrequently: true }), hide = hideOf(it) || [], st = laySt(it);
    const base = Object.assign({ viewport: vp, background: 'rgba(0,0,0,0)' }, transform ? { transform } : {});
    if (!st.length) { await pg.render(Object.assign({ canvasContext: ctx }, base, await A.pdfRenderOpts(it.asset, hide))).promise; return; }
    const ids = (await A.pdfLayers(it.asset)).map(l => l.id);
    await pg.render(Object.assign({ canvasContext: ctx }, base, await A.pdfRenderOpts(it.asset, hide.concat(st.map(x => x.id))))).promise;
    const mk = () => { const x = document.createElement('canvas'); x.width = c.width; x.height = c.height; return x; };
    const N = mk(), L = mk();
    const hasFree = await hasUnlayered(pg);
    if (hasFree) await pg.render(Object.assign({ canvasContext: N.getContext('2d') }, base, await A.pdfRenderOpts(it.asset, ids))).promise;   // תוכן שאינו שייך לשום שכבה
    for (const { id, s } of st) {
      const lx = L.getContext('2d'); lx.setTransform(1, 0, 0, 1, 0, 0); lx.globalCompositeOperation = 'source-over'; lx.clearRect(0, 0, L.width, L.height);
      await pg.render(Object.assign({ canvasContext: styledCtx(lx, s, pxMm) }, base, await A.pdfRenderOpts(it.asset, ids.filter(x => x !== id)))).promise;
      unstyleCtx(lx);
      if (hasFree) { lx.globalCompositeOperation = 'destination-out'; lx.drawImage(N, 0, 0); }
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(L, 0, 0); ctx.restore();
    }
    N.width = N.height = L.width = L.height = 0;
  };
  /* איכות תצוגה על המסך: draft/normal/high = צפיפות קבועה; auto = לפי הזום הנוכחי */
  const QDPI = { draft: 72, normal: 150, high: 300 };
  A.pdfQ = localStorage.getItem('sheets.pdfq') || 'auto';
  const bucketPx = it => {
    const hi = A.pdfQ === 'high', cap = hi ? 8192 : 6144;
    let px = A.pdfQ === 'auto' ? it.c.w * A.PX * A.view.s * (window.devicePixelRatio || 1) * 1.1 : it.c.w * QDPI[A.pdfQ] / 25.4;
    return Math.min(cap, Math.max(256, Math.pow(2, Math.ceil(Math.log2(Math.max(1, px))))));
  };
  A.setPdfQ = q => { A.pdfQ = q; localStorage.setItem('sheets.pdfq', q); A.syncItems && A.syncItems(); };
  let qt = null;
  A.on('view', () => { if (A.pdfQ !== 'auto' || !A.doc.items.some(i => i.type === 'pdf')) return; clearTimeout(qt); qt = setTimeout(() => A.syncItems && A.syncItems(), 400); });
  A.pdfPxInfo = it => { const e = cache[`${it.asset}|${it.page}|${variantOf(it)}|${laySig(it)}`]; return e ? { px: e.px, dpi: Math.round(e.px / (it.c.w / 25.4)) } : null; };

  A.srcFor = it => {
    if (it.type !== 'pdf') return baseSrc(it);
    if (!baseSrc(it) || !A.pdfOK) return null;
    const variant = variantOf(it), base = `${it.asset}|${it.page}|${variant}|${laySig(it)}`, need = bucketPx(it), e = cache[base];
    if (e && e.px >= need) { lastUrl[it.id] = e.url; return e.url; }
    if (!want[base] || want[base].px < need) {
      want[base] = { px: need, asset: it.asset, page: it.page, variant, pstyle: JSON.parse(JSON.stringify(it.pstyle || {})), cw: it.c.w };
      clearTimeout(timer); timer = setTimeout(flush, 250);
    }
    return (e && e.url) || lastUrl[it.id] || null;
  };
  function flush() {
    Object.keys(want).forEach(base => {
      const w = want[base]; delete want[base];
      A.pdfBusy = (A.pdfBusy || 0) + 1; A.emit('pdfbusy');
      queue = queue.then(() => doRender(base, w)).finally(() => { A.pdfBusy--; A.emit('pdfbusy'); }).catch(err => { console.error('PDF render', err); A.toast('שגיאה ברינדור ה-PDF: ' + (err && err.message || err)); });
    });
  }
  async function renderRaw(w) {
    const assetId = w.asset, pageNo = w.page, px = w.px, fake = { asset: w.asset, pstyle: w.pstyle, c: { w: w.cw } };
    const doc = await A.pdfDoc(assetId), pg = await doc.getPage(pageNo), v1 = pg.getViewport({ scale: 1 });
    let scale = px / v1.width;
    const area = v1.width * scale * v1.height * scale;
    if (area > (A.pdfQ === 'high' ? 50e6 : 36e6)) scale *= Math.sqrt((A.pdfQ === 'high' ? 50e6 : 36e6) / area);
    const vp = pg.getViewport({ scale });
    const c = document.createElement('canvas'); c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
    const ctx = c.getContext('2d', { willReadFrequently: true });
    await A.pdfDrawPage(fake, pg, c, vp, null, c.width / w.cw);
    return c;
  }
  function process(c, variant) {
    const ctx = c.getContext('2d', { willReadFrequently: true }), w = c.width, h = c.height;
    const id = ctx.getImageData(0, 0, w, h), d = id.data;
    for (let i = 0; i < d.length; i += 4) {
      const a = d[i + 3] / 255;
      const r = d[i] * a + 255 * (1 - a), g = d[i + 1] * a + 255 * (1 - a), b = d[i + 2] * a + 255 * (1 - a);
      const dark = 255 - Math.min(r, g, b);
      if (dark <= 0) { d[i] = d[i + 1] = d[i + 2] = d[i + 3] = 0; continue; }
      if (variant === 'mask') { d[i] = d[i + 1] = d[i + 2] = 0; d[i + 3] = dark; }
      else {
        const al = dark / 255;
        d[i] = Math.min(255, Math.max(0, (r - 255 * (1 - al)) / al)); d[i + 1] = Math.min(255, Math.max(0, (g - 255 * (1 - al)) / al)); d[i + 2] = Math.min(255, Math.max(0, (b - 255 * (1 - al)) / al));
        d[i + 3] = dark;
      }
    }
    ctx.putImageData(id, 0, 0);
  }
  async function doRender(base, w) {
    const c = await renderRaw(w);
    if (w.variant !== 'raw') process(c, w.variant);
    const blob = await new Promise(r => c.toBlob(r, 'image/png'));
    c.width = c.height = 0;
    const old = cache[base]; cache[base] = { url: URL.createObjectURL(blob), px: w.px };
    if (old) setTimeout(() => URL.revokeObjectURL(old.url), 4000);
    A.syncItems();
  }

  /* ---- חדות בזום: אריח ברזולוציה מלאה לאזור הגלוי בלבד ----
     התמונה הבסיסית מוגבלת לתקרת פיקסלים לכל העמוד. כשמתקרבים מעבר לה, מציירים מחדש רק את החלק שעל המסך
     (עם שוליים) ומניחים אותו מעל התמונה הבסיסית, באותה הנדסה (מיקום, גודל וסיבוב). בלי תקרה על העמוד כולו. */
  const TILE_MAX = 24e6, tiles = {};
  let tTimer = null, tTok = 0, tBusy = false;
  const tileKey = it => [it.asset, it.page, variantOf(it), JSON.stringify(it.pstyle || null), JSON.stringify(it.fx || null), it.x, it.y, it.w, it.h, it.rot, it.frot, it.c.cx, it.c.cy, it.c.w, it.c.h, it.c.rot].join('|');
  /* "מיושן": עדיין אין תמונה בסיסית לסגנון הנוכחי (שכבות/צבע שהשתנו). אז מציירים מיד אריח של האזור הנראה בלבד, ומסתירים את הבסיס הישן */
  const isStale = it => { const e = cache[`${it.asset}|${it.page}|${variantOf(it)}|${laySig(it)}`]; return !e; };
  const showBase = id => { const el = A.domOf && A.domOf(id), im = el && el.children[0]; if (im) im.style.visibility = ''; };
  const dropTile = (id, keepBase) => { const t = tiles[id]; if (!t) return; if (t.stale && !keepBase) showBase(id); t.wrap.remove(); t.cv.width = t.cv.height = 0; delete tiles[id]; };
  A.pdfTileHook = it => {
    const t = tiles[it.id], stale = isStale(it);
    if (t && t.stale && !stale) { t.stale = false; const el = A.domOf(it.id), im = el && el.children[0]; if (im && im.decode) im.decode().catch(() => { }).then(() => showBase(it.id)); else showBase(it.id); }   // הבסיס החדש מוכן
    if (t && t.key !== tileKey(it) && !stale) dropTile(it.id);
    schedTiles(stale ? 0 : 350);
  };
  function schedTiles(ms) { clearTimeout(tTimer); tTimer = setTimeout(runTiles, ms == null ? 350 : ms); }
  A.on('view', schedTiles);
  const angOf = el => { const t = getComputedStyle(el).transform; if (!t || t === 'none') return 0; const m = new DOMMatrix(t); return Math.atan2(m.b, m.a); };
  async function runTiles() {
    if (tBusy) { schedTiles(40); return; }
    tBusy = true; const tok = ++tTok;
    try {
      const stage = document.getElementById('canvas'); if (!stage) return;
      const vr = stage.getBoundingClientRect(), dpr = window.devicePixelRatio || 1, ok = new Set();
      for (const it of A.doc.items) {
        if (tok !== tTok) return;
        const stale = it.type === 'pdf' && isStale(it);
        if (it.type !== 'pdf' || !A.pdfOK || (A.pdfQ !== 'auto' && A.pdfQ !== 'high' && !stale)) continue;
        const el = A.domOf && A.domOf(it.id); if (!el || !el.isConnected || el.style.display === 'none') continue;
        if (it.paint || (it.fx && it.fx.mask)) continue;     // ציור/מחיקה או עריכה באזור בחירה צמודים לפיקסלי התמונה הבסיסית – נשארים איתה
        const img = el.children[0], pi = A.pdfPxInfo(it) || (stale ? { px: 0 } : null); if (!img || !pi) continue;
        const wcss = it.c.w * A.PX * A.view.s, hcss = it.c.h * A.PX * A.view.s, totW = wcss * dpr, totH = hcss * dpr;
        if (!stale && pi.px >= totW * 0.92) { continue; }    // הבסיס מספיק חד
        const fr = el.getBoundingClientRect(), ir = img.getBoundingClientRect();
        const x0 = Math.max(vr.left, fr.left), x1 = Math.min(vr.right, fr.right), y0 = Math.max(vr.top, fr.top), y1 = Math.min(vr.bottom, fr.bottom);
        if (x1 <= x0 || y1 <= y0) { continue; }
        const R = angOf(el) + angOf(img), cs = Math.cos(R), sn = Math.sin(R), cx = ir.left + ir.width / 2, cy = ir.top + ir.height / 2;
        let u0 = 9, v0 = 9, u1 = -9, v1 = -9;
        for (const [px, py] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) {
          const dx = px - cx, dy = py - cy, u = (dx * cs + dy * sn) / wcss + .5, v = (-dx * sn + dy * cs) / hcss + .5;
          u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
        }
        const padU = (u1 - u0) * .15, padV = (v1 - v0) * .15;
        u0 = Math.max(0, u0 - padU); v0 = Math.max(0, v0 - padV); u1 = Math.min(1, u1 + padU); v1 = Math.min(1, v1 + padV);
        if (u1 <= u0 || v1 <= v0) continue;
        const key = tileKey(it), old = tiles[it.id];
        // האריח הקיים עדיין מכסה את הגלוי בחדות מספקת – לא מציירים מחדש
        if (old && old.key === key && old.u0 <= u0 + padU * .7 && old.u1 >= u1 - padU * .7 && old.v0 <= v0 + padV * .7 && old.v1 >= v1 - padV * .7 && old.tot >= totW * 0.92 && !!old.stale === stale) { ok.add(it.id); continue; }
        // רינדור
        let k = 1; const cw0 = (u1 - u0) * totW, ch0 = (v1 - v0) * totH;
        if (cw0 * ch0 > TILE_MAX) k = Math.sqrt(TILE_MAX / (cw0 * ch0));
        const tw = totW * k, th = totH * k;
        const pu0 = Math.floor(u0 * tw) / tw, pv0 = Math.floor(v0 * th) / th;
        const cw = Math.ceil((u1 - pu0) * tw), ch = Math.ceil((v1 - pv0) * th), pu1 = pu0 + cw / tw, pv1 = pv0 + ch / th;
        if (!stale && k * totW <= pi.px) continue;           // לא נשיג חדות טובה מהבסיס
        const doc = await A.pdfDoc(it.asset), pg = await doc.getPage(it.page), vp = pg.getViewport({ scale: 1 });
        const c = document.createElement('canvas'); c.width = cw; c.height = ch;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        await A.pdfDrawPage(it, pg, c, vp, [tw / vp.width, 0, 0, th / vp.height, -pu0 * tw, -pv0 * th], tw / it.c.w);
        if (tok !== tTok) { c.width = c.height = 0; return; }
        const variant = variantOf(it); if (variant !== 'raw') process(c, variant);
        if (A.fxOn && A.fxOn(it)) A.fxCanvas(c, A.fxEff(it));   // אותה עריכת צבע כמו בתמונה הבסיסית (היפוך, בהירות, צביעה...)
        if (tileKey(it) !== key || !el.isConnected) { c.width = c.height = 0; continue; }
        dropTile(it.id, stale);
        const wrap = document.createElement('div'); wrap.className = 'pdftile'; const is = img.style;
        wrap.style.cssText = `left:${is.left};top:${is.top};width:${is.width};height:${is.height};transform:${is.transform};filter:${is.filter || 'none'}`;
        c.style.cssText = `left:${pu0 * 100}%;top:${pv0 * 100}%;width:${(pu1 - pu0) * 100}%;height:${(pv1 - pv0) * 100}%`;
        wrap.appendChild(c); el.appendChild(wrap);
        tiles[it.id] = { wrap, cv: c, key, u0: pu0, u1: pu1, v0: pv0, v1: pv1, tot: tw, stale };
        if (stale) img.style.visibility = 'hidden';
        ok.add(it.id);
      }
      for (const id of Object.keys(tiles)) if (!ok.has(id)) dropTile(id);   // לא נדרש יותר (התרחקות, מחוץ למסך, נמחק)
    } catch (e) { console.error('PDF tile', e); }
    finally { tBusy = false; }
  }

  // ---- מסנן SVG לצביעת קווים (צבע אחד) – מתעדכן חי ----
  let fsvg = null;
  A.pdfTint = (it, img) => {
    if (!(it.type === 'pdf' && it.pstyle && it.pstyle.mode === 'mono') || it.paint) { img.style.filter = ''; return; }
    if (!fsvg) { fsvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); fsvg.setAttribute('width', '0'); fsvg.setAttribute('height', '0'); fsvg.style.position = 'absolute'; document.body.appendChild(fsvg); }
    const id = 'tint-' + it.id, hex = (it.pstyle.color || '#000000').replace('#', ''), r = parseInt(hex.slice(0, 2), 16) / 255, g = parseInt(hex.slice(2, 4), 16) / 255, b = parseInt(hex.slice(4, 6), 16) / 255;
    let f = fsvg.querySelector('#' + id);
    if (!f) { f = document.createElementNS('http://www.w3.org/2000/svg', 'filter'); f.id = id; f.setAttribute('color-interpolation-filters', 'sRGB'); f.innerHTML = '<feColorMatrix type="matrix"/>'; fsvg.appendChild(f); }
    f.firstChild.setAttribute('values', `0 0 0 0 ${r} 0 0 0 0 ${g} 0 0 0 0 ${b} 0 0 0 1 0`);
    img.style.filter = `url(#${id})`;
  };

  // ---- חישובי קנ"מ ----
  const zOf = it => it.c.w / it.nat.w;
  A.pdfEff = it => it.orig / zOf(it);
  A.pdfDistorted = it => Math.abs(it.c.w / it.nat.w - it.c.h / it.nat.h) > 0.01 * (it.c.w / it.nat.w);
  A.pdfSetTarget = (it, target) => {          // קנ"מ בגיליון: משנה את גודל התוכן סביב מרכזו
    const z = it.orig / target; it.c.w = it.nat.w * z; it.c.h = it.nat.h * z; A.touch(true);
  };
  A.pdfSetPage = async (it, n) => {
    const info = await A.pdfPageInfo(it.asset, Math.min(Math.max(1, Math.round(n)), (await A.pdfDoc(it.asset)).numPages));
    const z = zOf(it); it.page = Math.min(Math.max(1, Math.round(n)), info.n); it.npages = info.n;
    it.nat = { w: info.w, h: info.h }; it.c.w = info.w * z; it.c.h = info.h * z;
    it.name = it.name.replace(/\s*\(\d+\)$/, '') + (info.n > 1 ? ` (${it.page})` : '');
  };
  A.paperName = (w, h) => {
    for (const [n, [a, b]] of Object.entries(A.PAPER)) { if ((Math.abs(w - a) < 3 && Math.abs(h - b) < 3) || (Math.abs(w - b) < 3 && Math.abs(h - a) < 3)) return n; }
    return null;
  };
  A.scaleItems = (it, cur) => {
    const items = A.SCALES.map(n => ({ v: String(n), label: A.fmtScale(n) }));
    if (cur != null && !A.SCALES.some(n => Math.abs(n - cur) / n < 0.005)) items.unshift({ v: 'cur', label: A.fmtScale(cur) + ' (נוכחי)' });
    items.push({ v: 'custom', label: 'אחר…' });
    return items;
  };
  A.scaleVal = cur => { const m = A.SCALES.find(n => Math.abs(n - cur) / n < 0.005); return m ? String(m) : 'cur'; };
  A.askScale = def => { const t = prompt('הזינו את מכנה הקנ"מ (למשל 100 עבור 1:100):', def ? Math.round(def * 100) / 100 : '100'); const v = parseFloat(t); return v > 0 ? v : null; };

  // ---- כיול בקנה מידה על ידי מדידה ----
  let cal = null;
  A.parseLength = s => {   // מחזיר מ"מ. ברירת מחדל: מטרים
    const m = String(s).trim().replace(',', '.').match(/^([\d.]+)\s*(mm|מ"מ|cm|ס"מ|m|מ'|מ|מטר)?$/i); if (!m) return null;
    const v = parseFloat(m[1]); if (!(v > 0)) return null; const u = (m[2] || 'm').toLowerCase();
    return /^(mm|מ"מ)$/.test(u) ? v : /^(cm|ס"מ)$/.test(u) ? v * 10 : v * 1000;
  };
  A.calibrate = it => {
    if (cal) return;
    const cv = $('canvas'), pts = [];
    const ov = document.createElement('div'); ov.className = 'calov'; cv.appendChild(ov);
    A.toast('כיול: לחצו על נקודה ראשונה בשרטוט ואז על נקודה שנייה שהמרחק ביניהן ידוע (Esc לביטול)');
    cv.classList.add('calibrating');
    const draw = (cur) => {
      const V = A.view, k = A.PX * V.s; ov.innerHTML = '';
      const P = pts.concat(cur ? [cur] : []).map(p => ({ x: V.x + p.x * k, y: V.y + p.y * k }));
      P.forEach(p => { const d = document.createElement('i'); d.style.left = p.x + 'px'; d.style.top = p.y + 'px'; ov.appendChild(d); });
      if (P.length === 2) { const l = document.createElement('b'); const dx = P[1].x - P[0].x, dy = P[1].y - P[0].y; l.style.cssText = `left:${P[0].x}px;top:${P[0].y}px;width:${Math.hypot(dx, dy)}px;transform:rotate(${Math.atan2(dy, dx)}rad)`; ov.appendChild(l); }
    };
    const end = () => { cv.removeEventListener('pointerdown', down, true); cv.removeEventListener('pointermove', move, true); removeEventListener('keydown', key, true); ov.remove(); cv.classList.remove('calibrating'); cal = null; };
    const down = e => {
      if (e.button !== 0) return; e.stopPropagation(); e.preventDefault();
      pts.push(A.toMM(e.clientX, e.clientY)); draw(null);
      if (pts.length < 2) return;
      const d = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      setTimeout(() => {
        const t = prompt(`המרחק שנמדד על הגיליון: ${A.num(d, 1)} מ"מ.\nמה האורך האמיתי של הקטע?\n(מטרים כברירת מחדל; אפשר גם 250cm או 2500mm)`, '');
        end();
        if (t == null || t === '') return;
        const real = A.parseLength(t); if (!real || d < 0.5) { A.toast('ערך לא תקין'); return; }
        let E = real / d;                                  // קנ"מ אפקטיבי נוכחי
        const z = zOf(it); let orig = E * z;
        const near = A.SCALES.find(n => Math.abs(n - orig) / n < 0.015); if (near) orig = near;
        it.orig = orig; A.touch(true);
        A.toast(`הקנ"מ המקורי הוגדר ל-${A.fmtScale(orig)} · הקנ"מ בגיליון: ${A.fmtScale(A.pdfEff(it))}`);
      }, 30);
    };
    const move = e => { if (pts.length === 1) draw(A.toMM(e.clientX, e.clientY)); };
    const key = e => { if (e.key === 'Escape') { e.stopPropagation(); end(); } };
    cv.addEventListener('pointerdown', down, true); cv.addEventListener('pointermove', move, true); addEventListener('keydown', key, true);
    cal = { end };
  };

  /* ---------- דיאלוג ייבוא ---------- */
  const dlg = document.createElement('div');
  dlg.className = 'modal'; dlg.id = 'mPdf';
  dlg.innerHTML = `<div class="dlg" style="width:660px"><h3><span id="pdTitle">ייבוא PDF</span><span class="x" id="pdClose">✕</span></h3><div class="bd">
    <div class="kv"><span>מסמך</span><b id="pdInfo"></b></div>
    <div class="row"><label>קנ״מ מקורי</label><button class="ddbtn" id="pdOrig" style="max-width:200px"></button></div>
    <div class="note" style="margin:0 0 12px">הקנ"מ שבו הופק השרטוט (למשל 1:100 מ-AutoCAD או מ-Revit). קובץ PDF אינו מכיל את הקנ"מ, לכן חשוב לבחור אותו. אפשר לתקן בהמשך, כולל כיול בעזרת מדידה.</div>
    <div class="row"><label>הצבה</label><div class="seg" id="pdPlace"><button data-v="keep" class="on">שמירת קנ״מ מקורי</button><button data-v="fit">התאמה לגודל הגיליון</button></div></div>
    <div class="row"><label>רקע</label><div class="seg" id="pdBg"><button data-v="none" class="on">שקוף</button><button data-v="white">לבן</button></div></div>
    <div id="pdWarn" class="note" style="display:none"></div>
    <div style="color:var(--mut);margin:10px 0 6px">עמודים לייבוא</div>
    <div id="pdPages" class="pdpages"></div></div>
    <div class="ft"><button class="btn" id="pdOk">ייבוא</button><button class="btn outline" id="pdCancel">ביטול</button><span class="spacer"></span><span id="pdSel" style="color:var(--mut)"></span></div></div>`;
  document.body.appendChild(dlg);
  const st = { orig: 100, place: 'keep', bg: 'none' };
  let origDD = null;
  function seg(id, key) { $(id).querySelectorAll('button').forEach(b => b.onclick = () => { st[key] = b.dataset.v; $(id).querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); warn(); }); }
  seg('pdPlace', 'place'); seg('pdBg', 'bg');
  let cur = null;   // {assetId, doc, name, sizes[]}
  function warn() {
    const w = $('pdWarn'); if (!cur) return;
    const n = cur.sizes[0], D = A.doc;
    const big = st.place === 'keep' && (n.w > D.w * 0.96 || n.h > D.h * 0.96);
    w.style.display = big ? 'block' : 'none';
    if (big) w.innerHTML = `<b>שימו לב:</b> הגודל הפיזי של העמוד (${Math.round(n.w)}×${Math.round(n.h)} מ"מ) גדול מהגיליון (${Math.round(D.w)}×${Math.round(D.h)} מ"מ). הקנ"מ יישמר, והשרטוט ייחתך במסגרת – אפשר להזיז את התוכן בתוכה, או לבחור "התאמה לגודל הגיליון".`;
  }
  function updSel() { const k = [...$('pdPages').querySelectorAll('input:checked')].length; $('pdSel').textContent = k + ' נבחרו'; $('pdOk').disabled = !k; }
  async function thumb(doc, n, wpx) {
    const pg = await doc.getPage(n), v1 = pg.getViewport({ scale: 1 }), vp = pg.getViewport({ scale: wpx / Math.max(v1.width, v1.height) });
    const c = document.createElement('canvas'); c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
    const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    await pg.render({ canvasContext: ctx, viewport: vp }).promise; return c;
  }
  function openDialog(assetId, doc, name) {
    return new Promise(async resolve => {
      cur = { assetId, doc, name, sizes: [] };
      st.orig = 100; st.place = 'keep'; st.bg = 'none';
      $('pdPlace').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === 'keep'));
      $('pdBg').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === 'none'));
      $('pdTitle').textContent = 'ייבוא PDF – ' + name;
      origDD = A.dropdown($('pdOrig'), {
        items: () => A.scaleItems(null, st.orig), get: () => A.scaleVal(st.orig),
        set: v => { if (v === 'custom') { const x = A.askScale(st.orig); if (x) st.orig = x; } else if (v !== 'cur') st.orig = +v; origDD.refresh(); }
      });
      origDD.refresh();
      const P = $('pdPages'); P.innerHTML = '<div style="color:var(--mut)">טוען עמודים…</div>';
      $('pdOk').disabled = true;
      dlg.classList.add('open');
      const done = ok => { dlg.classList.remove('open'); const sel = ok ? [...P.querySelectorAll('input:checked')].map(i => +i.dataset.n) : []; cur = null; resolve(ok ? { orig: st.orig, place: st.place, bg: st.bg, pages: sel, sizes: sizesSnap } : null); };
      let sizesSnap = [];
      $('pdOk').onclick = () => done(true); $('pdCancel').onclick = $('pdClose').onclick = () => done(false);
      const N = doc.numPages; P.innerHTML = '';
      const first = await A.pdfPageInfo(assetId, 1); cur.sizes = [first]; sizesSnap = cur.sizes;
      const pn = A.paperName(first.w, first.h);
      $('pdInfo').textContent = `${N} ${N === 1 ? 'עמוד' : 'עמודים'} · ${Math.round(first.w)}×${Math.round(first.h)} מ״מ${pn ? ' (' + pn + ')' : ''}`;
      warn();
      for (let n = 1; n <= Math.min(N, 60); n++) {
        const card = document.createElement('label'); card.className = 'pdpage';
        card.innerHTML = `<div class="pth"></div><span><input type="checkbox" data-n="${n}" ${n === 1 ? 'checked' : ''}> עמוד ${n}</span>`;
        card.querySelector('input').onchange = updSel; P.appendChild(card);
        thumb(doc, n, 160).then(c => card.querySelector('.pth').appendChild(c)).catch(() => { });
        if (n === 1 && N > 1) { const all = document.createElement('div'); all.className = 'pdall'; all.innerHTML = '<button class="mini" id="pdAll">בחר הכל</button> <button class="mini" id="pdNone">נקה</button>'; P.parentNode.insertBefore(all, P); all.querySelector('#pdAll').onclick = () => { P.querySelectorAll('input').forEach(i => i.checked = true); updSel(); }; all.querySelector('#pdNone').onclick = () => { P.querySelectorAll('input').forEach(i => i.checked = false); updSel(); }; }
      }
      updSel();
    });
  }
  dlg.addEventListener('mousedown', e => { if (e.target === dlg) $('pdClose').click(); });

  A.pdfImport = async (files, at) => {
    if (!A.pdfOK) { A.toast('ספריית ה-PDF לא נטענה'); return; }
    let lastId = null, count = 0;
    for (const f of files) {
      dlg.parentNode.querySelectorAll('.pdall').forEach(x => x.remove());
      let assetId = A.uid(), url = URL.createObjectURL(f);
      A.assets.urls[assetId] = url; A.assets.meta[assetId] = { type: 'pdf', name: f.name };
      let doc;
      try { doc = await A.pdfDoc(assetId); } catch (e) { A.toast('לא ניתן לפתוח את ' + f.name + ' (' + (e && e.message || e) + ')'); continue; }
      const base = f.name.replace(/\.[^.]+$/, '');
      const res = await openDialog(assetId, doc, f.name);
      if (!res || !res.pages.length) { URL.revokeObjectURL(url); delete A.assets.urls[assetId]; continue; }
      A.assets.put(assetId, { blob: f, name: f.name, type: 'application/pdf', w: 0, h: 0 });
      const D = A.doc; let off = 0;
      for (const pn of res.pages) {
        const nat = await A.pdfPageInfo(assetId, pn);
        const z = res.place === 'fit' ? Math.min(0.9 * D.w / nat.w, 0.9 * D.h / nat.h) : 1;
        const cw = nat.w * z, ch = nat.h * z, fw = Math.min(cw, D.w * 0.96), fh = Math.min(ch, D.h * 0.96);
        const cx = (at ? at.x : D.w / 2) + off, cy = (at ? at.y : D.h / 2) + off;
        const it = {
          id: A.uid(), type: 'pdf', name: base + (nat.n > 1 ? ` (${pn})` : ''), asset: assetId, page: pn, npages: nat.n, nat: { w: nat.w, h: nat.h }, orig: res.orig,
          pstyle: { mode: 'original', color: '#000000', key: false },
          x: cx - fw / 2, y: cy - fh / 2, w: fw, h: fh, rot: 0, shape: 'rect', bg: res.bg === 'white' ? '#ffffff' : null, stroke: { w: 0, c: '#000000', style: 'solid' },
          opacity: 100, blend: 'normal', visible: true, locked: false, c: { cx: fw / 2, cy: fh / 2, w: cw, h: ch, rot: 0 }
        };
        D.items.push(it); lastId = it.id; count++; off += 15;
        if (res.place === 'keep' && (cw > D.w * 0.96 || ch > D.h * 0.96)) A.toast('השרטוט גדול מהגיליון: הקנ"מ נשמר, והשרטוט נחתך במסגרת. הזיזו את התוכן בתוכה (עריכת תוכן) או הקטינו.');
      }
    }
    if (count) { A.changed('struct'); A.select(lastId, 'frame'); A.commit(); }
  };
})();

/* ---------- לוח מאפייני PDF (בלשונית "תוכן") ---------- */
(function () {
  const A = window.App;
  A.pdfPanelHtml = it => `<div class="pdbox"><h4>PDF · קנ״מ וצבע</h4>
    <div class="row"><label>קנ״מ מקורי</label><button class="ddbtn" id="pdfOrigDD"></button></div>
    <div class="row"><label>קנ״מ בגיליון</label><button class="ddbtn" id="pdfEffDD"></button></div>
    <div class="row"><label></label><button class="mini" id="pdfCal" title="סמנו שתי נקודות בשרטוט עם מרחק ידוע, והקנ״מ יחושב">📏 כיול לפי מדידה</button><button class="mini" id="pdfReset" title="חזרה לגודל המקורי של הנייר (הקנ״מ המקורי נשמר)">גודל מקורי</button></div>
    <div id="pdfWarn" class="note" style="display:none;margin:6px 0"></div>
    <div class="row"><label>איכות תצוגה</label><div class="seg" id="pdfQ"><button data-q="draft" title="72 dpi – מהיר מאוד, לעבודה על גיליונות כבדים">טיוטה</button><button data-q="normal" title="150 dpi">רגילה</button><button data-q="high" title="300 dpi – חד מאוד, כבד יותר">גבוהה</button><button data-q="auto" title="החדות מתאימה את עצמה לזום הנוכחי">אוטו׳</button></div></div>
    <div class="row"><label></label><span id="pdfQInfo" style="color:var(--mut);font-size:11px"></span></div>
    ${it.npages > 1 ? `<div class="row"><label>עמוד</label><input data-pk="page" type="number" min="1" max="${it.npages}" step="1" style="max-width:70px"><span class="u">מתוך ${it.npages}</span></div>` : ''}
    <div class="row"><label>צבע קווים</label><div class="seg" id="pdfMode"><button data-m="original">מקורי</button><button data-m="mono">צבע אחד</button></div><input type="color" id="pdfColor" style="flex:none;width:34px;padding:0;border:0;background:none"></div>
    ${A.pdfLayHtml ? A.pdfLayHtml(it) : ''}
    <div class="row"><label></label><span style="color:var(--mut);font-size:11px">הרקע הלבן שקוף. "הכפלה" בשכבות מיועדת לשרטוט על רקע צבעוני.</span></div></div>`;
  A.pdfPanelBind = (box, it) => {
    const $ = s => box.querySelector(s); if (!$('#pdfOrigDD')) return;
    const gi = () => A.item();
    A.dropdown($('#pdfOrigDD'), {
      items: () => A.scaleItems(gi().orig), get: () => A.scaleVal(gi().orig),
      set: v => { const i = gi(); if (v === 'custom') { const x = A.askScale(i.orig); if (x) i.orig = x; } else if (v !== 'cur') i.orig = +v; A.touch(true); }
    });
    A.dropdown($('#pdfEffDD'), {
      items: () => A.scaleItems(A.pdfEff(gi())), get: () => A.scaleVal(A.pdfEff(gi())),
      set: v => { const i = gi(); let t = null; if (v === 'custom') t = A.askScale(A.pdfEff(i)); else if (v !== 'cur') t = +v; if (t) { A.pdfSetTarget(i, t); } }
    });
    box.querySelectorAll('#pdfQ button').forEach(b => b.onclick = () => { A.setPdfQ(b.dataset.q); A.touch(false); });
    if (A.pdfLayBind) A.pdfLayBind(box, it);
    $('#pdfCal').onclick = () => A.calibrate(gi());
    $('#pdfReset').onclick = () => { const i = gi(); i.c.w = i.nat.w; i.c.h = i.nat.h; A.touch(true); };
    box.querySelectorAll('#pdfMode button').forEach(b => b.onclick = () => { const i = gi(); i.pstyle = i.pstyle || {}; i.pstyle.mode = b.dataset.m; A.touch(true); });
    $('#pdfColor').oninput = e => { const i = gi(); i.pstyle = i.pstyle || {}; i.pstyle.color = e.target.value; i.pstyle.mode = 'mono'; A.touch(false); };
    $('#pdfColor').onchange = () => A.commit();
    const pg = box.querySelector('[data-pk="page"]');
    if (pg) pg.onchange = async () => { const i = gi(); await A.pdfSetPage(i, +pg.value); A.touch(true); };
  };
  A.pdfPanelSoft = (box, it) => {
    const q = s => box.querySelector(s); if (!q('#pdfOrigDD')) return;
    q('#pdfOrigDD').querySelector('.ddcur').textContent = A.fmtScale(it.orig);
    q('#pdfEffDD').querySelector('.ddcur').textContent = A.fmtScale(A.pdfEff(it)) + (A.pdfDistorted(it) ? ' (מעוות!)' : '');
    box.querySelectorAll('#pdfQ button').forEach(b => b.classList.toggle('on', b.dataset.q === A.pdfQ));
    const pi = A.pdfPxInfo(it); q('#pdfQInfo').textContent = (pi ? `מוצג כעת: ${pi.px}px ≈ ${pi.dpi} dpi · ` : '') + (A.pdfCustom(it) ? 'שכבות מותאמות: הייצוא כרסטר 300 dpi' : 'הייצוא תמיד וקטורי');
    const m = (it.pstyle && it.pstyle.mode) || 'original';
    box.querySelectorAll('#pdfMode button').forEach(b => b.classList.toggle('on', b.dataset.m === m));
    if (document.activeElement !== q('#pdfColor')) q('#pdfColor').value = (it.pstyle && it.pstyle.color) || '#000000';
    const pg = box.querySelector('[data-pk="page"]'); if (pg && document.activeElement !== pg) pg.value = it.page;
    const w = q('#pdfWarn'), bad = A.pdfDistorted(it);
    w.style.display = bad ? 'block' : 'none';
    if (bad) w.innerHTML = '<b>אזהרה:</b> התוכן נמתח בצורה לא פרופורציונלית, ולכן הקנ"מ אינו אחיד. לחצו "גודל מקורי" כדי לתקן.';
  };
})();

/* רסטר של PDF בצבע אחד (לייצוא) */
(function () {
  const A = window.App;
  A.pdfRasterMono = async (it, px) => {
    const doc = await A.pdfDoc(it.asset), pg = await doc.getPage(it.page), v1 = pg.getViewport({ scale: 1 });
    let scale = px / v1.width; const area = v1.width * v1.height * scale * scale; if (area > 36e6) scale *= Math.sqrt(36e6 / area);
    const vp = pg.getViewport({ scale }), c = document.createElement('canvas'); c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
    const ctx = c.getContext('2d', { willReadFrequently: true });
    await A.pdfDrawPage(it, pg, c, vp, null, c.width / it.c.w);
    const id = ctx.getImageData(0, 0, c.width, c.height), d = id.data;
    for (let i = 0; i < d.length; i += 4) { const a = d[i + 3] / 255, m = Math.min(d[i] * a + 255 * (1 - a), d[i + 1] * a + 255 * (1 - a), d[i + 2] * a + 255 * (1 - a)); d[i] = d[i + 1] = d[i + 2] = 0; d[i + 3] = 255 - m; }
    ctx.putImageData(id, 0, 0); ctx.globalCompositeOperation = 'source-in'; ctx.fillStyle = (it.pstyle && it.pstyle.color) || '#000'; ctx.fillRect(0, 0, c.width, c.height);
    return c;
  };
})();
