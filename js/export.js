/* ייצוא PDF וקטורי: PDF מוטבע כעמוד וקטורי (pdf-lib), תמונות כמות שהן, חיתוך מסגרת וסיבוב כמטריצות. */
(function () {
  const A = window.App, $ = id => document.getElementById(id), K = 72 / 25.4, PT = 25.4 / 72;
  const L = () => window.PDFLib;
  const hex = c => { const h = (c || '#000000').replace('#', ''); return [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255]; };
  const BM = { normal: 'Normal', multiply: 'Multiply', screen: 'Screen', overlay: 'Overlay', darken: 'Darken', lighten: 'Lighten', 'color-burn': 'ColorBurn', 'color-dodge': 'ColorDodge', 'soft-light': 'SoftLight', 'hard-light': 'HardLight', difference: 'Difference', exclusion: 'Exclusion', hue: 'Hue', saturation: 'Saturation', color: 'Color', luminosity: 'Luminosity' };
  const n = v => +v.toFixed(5);

  async function blobOf(it) { return (await fetch(A.assets.urls[it.asset])).blob(); }
  async function rasterToPng(blob) {
    const url = URL.createObjectURL(blob), im = new Image();
    await new Promise((res, rej) => { im.onload = res; im.onerror = rej; im.src = url; });
    const c = document.createElement('canvas'); c.width = im.naturalWidth || 1000; c.height = im.naturalHeight || 1000; c.getContext('2d').drawImage(im, 0, 0);
    URL.revokeObjectURL(url); return new Promise(r => c.toBlob(r, 'image/png'));
  }
  const bytes = async b => new Uint8Array(await b.arrayBuffer());

  // נתיב מלבן/אליפסה במערכת מקומית (מ"מ, ראשית במרכז, y למטה)
  function shapeOps(it, ops) {
    const { moveTo, lineTo, appendBezierCurve, closePath } = L(), w = it.w, h = it.h, x0 = -w / 2, y0 = -h / 2;
    if (it.shape === 'ellipse') {
      const rx = w / 2, ry = h / 2, k = 0.5522847498;
      ops.push(moveTo(rx, 0), appendBezierCurve(rx, ry * k, rx * k, ry, 0, ry), appendBezierCurve(-rx * k, ry, -rx, ry * k, -rx, 0), appendBezierCurve(-rx, -ry * k, -rx * k, -ry, 0, -ry), appendBezierCurve(rx * k, -ry, rx, -ry * k, rx, 0), closePath());
    } else ops.push(moveTo(x0, y0), lineTo(x0 + w, y0), lineTo(x0 + w, y0 + h), lineTo(x0, y0 + h), closePath());
  }

  A.exportPdf = async (opt, progress) => {
    if (!L()) throw new Error('ספריית pdf-lib לא נטענה');
    const P = L(), out = await P.PDFDocument.create(), srcCache = {}, imgCache = {}, notes = [];
    const list = opt.sheets || [A.cur], keepDoc = A.doc;
    A.swapping++;
    try {
      for (let si = 0; si < list.length; si++) {
        A.doc = A.sheets[list[si]].doc;
        await exportPage(P, out, srcCache, imgCache, notes, opt, (p, t) => progress && progress((si + p) / list.length, (list.length > 1 ? A.sheets[list[si]].name + ' · ' : '') + t));
      }
    } finally { A.doc = keepDoc; A.swapping--; }
    progress && progress(1, 'שומר…');
    out.setTitle(opt.title || 'גיליון'); out.setProducer('עורך גיליונות לאדריכלות');
    return { bytes: await out.save(), notes };
  };
  async function exportPage(P, out, srcCache, imgCache, notes, opt, progress) {
    const D = A.doc, H = D.h;
    const page = out.addPage([D.w * K, D.h * K]);
    let gsN = 0, xoN = 0;
    const gs = (o, bm) => { const name = 'G' + (gsN++); return page.node.newExtGState(name, out.context.obj({ Type: 'ExtGState', ca: o, CA: o, BM: bm })); };  /* newExtGState מוסיף סיומת ייחודית לשם – חובה להשתמש בשם שהוחזר */
    const xo = ref => { const name = 'X' + (xoN++); return page.node.newXObject(name, ref); };
    const push = (...ops) => page.pushOperators(...ops);

    if (opt.background !== false && D.bg) {
      const [r, g, b] = hex(D.bg);
      push(P.pushGraphicsState(), P.setFillingRgbColor(r, g, b), P.rectangle(0, 0, D.w * K, D.h * K), P.fill(), P.popGraphicsState());
    }
    const items = D.items.filter(it => A.effVisible(it));
    let idx = 0;
    for (const it of items) {
      progress && progress(idx++ / items.length, it.name);
      const c = it.c, rot = (it.rot || 0) * Math.PI / 180, cs = Math.cos(rot), sn = Math.sin(rot);
      const fcx = it.x + it.w / 2, fcy = it.y + it.h / 2;
      const ops = [P.pushGraphicsState()];
      const op = (it.opacity == null ? 100 : it.opacity) / 100, bm = BM[it.blend] || 'Normal';
      if (op < 1 || bm !== 'Normal') ops.push(P.setGraphicsState(gs(op, bm)));
      ops.push(P.concatTransformationMatrix(n(K * cs), n(-K * sn), n(-K * sn), n(-K * cs), n(K * fcx), n(K * (H - fcy))));
      if (it.type === 'shape') { A.shapePdf(P, it, ops); ops.push(P.popGraphicsState()); push(...ops); continue; }
      // רקע המסגרת
      if (it.bg) { const [r, g, b] = hex(it.bg); ops.push(P.pushGraphicsState(), P.setFillingRgbColor(r, g, b)); shapeOps(it, ops); ops.push(P.fill(), P.popGraphicsState()); }
      // חיתוך
      ops.push(P.pushGraphicsState()); shapeOps(it, ops); ops.push(P.clip(), P.endPath());
      // תוכן
      const crot = (c.rot || 0) * Math.PI / 180, ccs = Math.cos(crot), csn = Math.sin(crot), ox = c.cx - it.w / 2, oy = c.cy - it.h / 2;
      ops.push(P.concatTransformationMatrix(n(ccs), n(csn), n(-csn), n(ccs), n(ox), n(oy)));
      let ref = null, mat = null;
      try {
        if (it.type === 'text') {
          const cv = await A.textBitmap(it, 600 / 25.4), png = await out.embedPng(await bytes(await new Promise(r => cv.toBlob(r, 'image/png'))));
          ref = png.ref; mat = [c.w, 0, 0, -c.h, -c.w / 2, c.h / 2];
          if (!notes.some(x => /^טקסט/.test(x))) notes.push('טקסט נשמר כתמונה שקופה ב-600 dpi (חד להדפסה; אינו טקסט הניתן לבחירה/חיפוש ב-PDF)');
        } else if (it.type === 'pdf' && it.pstyle && it.pstyle.mode === 'mono' && !it.paint) {
          const cv = await A.pdfRasterMono(it, Math.min(7000, c.w * 300 / 25.4)), png = await out.embedPng(await bytes(await new Promise(r => cv.toBlob(r, 'image/png'))));
          ref = png.ref; mat = [c.w, 0, 0, -c.h, -c.w / 2, c.h / 2];
          notes.push(`"${it.name}": צבע אחד – נוצר כרסטר ב-300 dpi (צביעה וקטורית תתווסף בהמשך)`);
        } else if (it.type === 'pdf' && (A.editedOn(it) || A.pdfCustom(it))) {
          const cv = await A.pdfRasterFx(it, Math.min(7000, c.w * 300 / 25.4)), png = await out.embedPng(await bytes(await new Promise(r => cv.toBlob(r, 'image/png'))));
          ref = png.ref; mat = [c.w, 0, 0, -c.h, -c.w / 2, c.h / 2];
          notes.push(`"${it.name}": ` + (A.editedOn(it) ? 'עריכת צבע/ציור' : 'שכבות PDF מותאמות') + ' – נוצר כרסטר ב-300 dpi');
        } else if (it.type === 'pdf') {
          const key = it.asset + '|' + it.page;
          if (!srcCache[key]) {
            if (!srcCache[it.asset]) srcCache[it.asset] = await P.PDFDocument.load(await bytes(await blobOf(it)), { ignoreEncryption: true });
            srcCache[key] = (await out.embedPdf(srcCache[it.asset], [it.page - 1]))[0];
          }
          const ep = srcCache[key]; ref = ep.ref; mat = [c.w / ep.width, 0, 0, -c.h / ep.height, -c.w / 2, c.h / 2];
        } else if (A.editedOn(it)) {
          const fk = it.asset + '|fx|' + JSON.stringify(it.fx) + (it.paint ? it.paint.pa + it.paint.ea : '');
          if (!imgCache[fk]) { const cv = await A.itemCanvas(it, await loadBitmapPdf(it), 8000); imgCache[fk] = await out.embedPng(await bytes(await new Promise(r => cv.toBlob(r, 'image/png')))); cv.width = cv.height = 0; }
          ref = imgCache[fk].ref; mat = [c.w, 0, 0, -c.h, -c.w / 2, c.h / 2];
        } else {
          if (!imgCache[it.asset]) {
            const blob = await blobOf(it), t = blob.type;
            imgCache[it.asset] = /jpe?g/.test(t) ? await out.embedJpg(await bytes(blob)) : /png/.test(t) ? await out.embedPng(await bytes(blob)) : await out.embedPng(await bytes(await rasterToPng(blob)));
          }
          ref = imgCache[it.asset].ref; mat = [c.w, 0, 0, -c.h, -c.w / 2, c.h / 2];
        }
        ops.push(P.pushGraphicsState(), P.concatTransformationMatrix(...mat.map(n)), P.drawObject(xo(ref)), P.popGraphicsState());
      } catch (e) { console.error(e); notes.push(`"${it.name}": לא יוצא (${e && e.message || e})`); }
      ops.push(P.popGraphicsState());   // סוף חיתוך
      // מסגרת (קו)
      const sk = it.stroke;
      if (sk && sk.w > 0) {
        const ls = A.styleById(sk.style || 'solid'), [r, g, b] = hex(sk.c), wmm = sk.w * PT;
        ops.push(P.pushGraphicsState(), P.setStrokingRgbColor(r, g, b), P.setLineWidth(n(wmm)), P.setLineCap(ls.cap === 'round' ? 1 : ls.cap === 'square' ? 2 : 0));
        if (ls.dash.length) ops.push(P.setDashPattern(ls.dash.map(v => n(Math.max(v, 0.01) * PT)), 0));
        const sh = { ...it, w: it.w - wmm, h: it.h - wmm }; shapeOps(sh, ops); ops.push(P.stroke(), P.popGraphicsState());
      }
      ops.push(P.popGraphicsState());
      push(...ops);
    }
  }

  /* ---------- ייצוא רסטר (JPG / PNG) בלוחות ---------- */
  const MAXSIDE = 16384, MAXMP = 150e6, TILE = 2048;
  A.rasterSize = dpi => ({ w: Math.round(A.doc.w / 25.4 * dpi), h: Math.round(A.doc.h / 25.4 * dpi) });
  A.maxDpi = () => { const D = A.doc; return Math.floor(Math.min(MAXSIDE / D.w, MAXSIDE / D.h, Math.sqrt(MAXMP / (D.w * D.h))) * 25.4); };

  function crcTable() { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; }
  const CRC = crcTable(); const crc32 = u => { let c = 0xFFFFFFFF; for (let i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  async function setDpi(blob, dpi, type) {
    const u = new Uint8Array(await blob.arrayBuffer());
    if (type === 'jpg' && u[2] === 0xFF && u[3] === 0xE0 && u[6] === 0x4A) { u[13] = 1; u[14] = dpi >> 8; u[15] = dpi & 255; u[16] = dpi >> 8; u[17] = dpi & 255; return new Blob([u], { type: 'image/jpeg' }); }
    if (type === 'png') {
      const ppm = Math.round(dpi / 0.0254), ch = new Uint8Array(21), dv = new DataView(ch.buffer);
      dv.setUint32(0, 9); ch.set([0x70, 0x48, 0x59, 0x73], 4); dv.setUint32(8, ppm); dv.setUint32(12, ppm); ch[16] = 1; dv.setUint32(17, crc32(ch.subarray(4, 17)));
      const out = new Uint8Array(u.length + 21); out.set(u.subarray(0, 33)); out.set(ch, 33); out.set(u.subarray(33), 54); return new Blob([out], { type: 'image/png' });
    }
    return blob;
  }
  const loadBitmapPdf = async it => loadBitmap(it);
  const loadBitmap = async it => { const blob = await blobOf(it); if (/svg/.test(blob.type)) { const png = await rasterToPng(blob); return createImageBitmap(png); } return createImageBitmap(blob); };

  A.exportRaster = async (opt, progress) => {
    const D = A.doc, dpi = opt.dpi, s = dpi / 25.4, R0 = opt.region || { x: 0, y: 0, w: D.w, h: D.h }, W = Math.round(R0.w * s), H = Math.round(R0.h * s);
    if (W > MAXSIDE || H > MAXSIDE || W * H > MAXMP) throw new Error(`הגודל (${W}×${H} px) חורג ממגבלת הדפדפן. מקסימום מומלץ: ${A.maxDpi()} dpi`);
    const out = document.createElement('canvas'); out.width = W; out.height = H;
    const octx = out.getContext('2d');
    const jpg = opt.format === 'jpg';
    if (jpg || opt.background !== false) { octx.fillStyle = (opt.background !== false && D.bg) ? D.bg : '#ffffff'; octx.fillRect(0, 0, W, H); }
    const items = opt.items || D.items.filter(it => A.effVisible(it)), bmaps = {}, tiles = [];
    for (let ty = 0; ty < H; ty += TILE) for (let tx = 0; tx < W; tx += TILE) tiles.push([tx, ty, Math.min(TILE, W - tx), Math.min(TILE, H - ty)]);
    const layer = document.createElement('canvas'), tmp = document.createElement('canvas');
    let done = 0; const total = tiles.length * Math.max(1, items.length);
    for (const [tx, ty, tw, th] of tiles) {
      for (const it of items) {
        progress && progress(done++ / total, `${it.name}`);
        await new Promise(r => setTimeout(r, 0));
        const c = it.c, w = it.w, h = it.h, rot = (it.rot || 0) * Math.PI / 180;
        // מחוץ ללוח? דילוג מהיר לפי תיבת גבול גסה
        const R = Math.hypot(w, h) / 2 * s, cx = (it.x - R0.x + w / 2) * s - tx, cy = (it.y - R0.y + h / 2) * s - ty;
        if (cx + R < 0 || cy + R < 0 || cx - R > tw || cy - R > th) continue;
        layer.width = tw; layer.height = th;
        const g = layer.getContext('2d'); g.imageSmoothingQuality = 'high';
        g.setTransform(1, 0, 0, 1, 0, 0); g.translate(cx, cy); g.rotate(rot); g.scale(s, s);
        const path = () => { g.beginPath(); if (it.shape === 'ellipse') g.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2); else g.rect(-w / 2, -h / 2, w, h); };
        if (it.type === 'shape') A.shapeDraw2D(g, it);
        else {
        if (it.bg) { path(); g.fillStyle = it.bg; g.fill(); }
        g.save(); path(); g.clip();
        g.translate(c.cx - w / 2, c.cy - h / 2); g.rotate((c.rot || 0) * Math.PI / 180);
        try {
          if (it.type === 'text') {
            const key = 't' + it.id + '|' + dpi + '|' + (it.text || '').length + it.size + it.font + (it.runs ? JSON.stringify(it.runs) : '') + it.w + it.h; if (!bmaps[key]) { for (const k in bmaps) if (k[0] === 't') delete bmaps[k]; bmaps[key] = await A.textBitmap(it, s); }
            g.drawImage(bmaps[key], -c.w / 2, -c.h / 2, c.w, c.h);
          } else if (it.type === 'pdf' && it.paint) {
            const bk = it.asset + '|' + it.page + '|' + JSON.stringify(it.fx) + JSON.stringify(it.pstyle) + it.paint.pa + it.paint.ea;
            if (!bmaps[bk]) bmaps[bk] = await A.pdfRasterFx(it, Math.min(9000, c.w * s));
            g.drawImage(bmaps[bk], -c.w / 2, -c.h / 2, c.w, c.h);
          } else if (it.type === 'pdf') {
            const doc = await A.pdfDoc(it.asset), pg = await doc.getPage(it.page), v = pg.getViewport({ scale: 1 }), M = g.getTransform().translate(-c.w / 2, -c.h / 2).scale(c.w / v.width, c.h / v.height);
            tmp.width = tw; tmp.height = th; const tc = tmp.getContext('2d', { willReadFrequently: true }); tc.setTransform(1, 0, 0, 1, 0, 0); tc.clearRect(0, 0, tw, th);
            await A.pdfDrawPage(it, pg, tmp, v, [M.a, M.b, M.c, M.d, M.e, M.f], s);
            if (it.pstyle && it.pstyle.mode === 'mono') {
              const id = tc.getImageData(0, 0, tw, th), d = id.data, [r, gg, b] = hex(it.pstyle.color).map(v => Math.round(v * 255));
              for (let i = 0; i < d.length; i += 4) { const a = d[i + 3] / 255, m = Math.min(d[i] * a + 255 * (1 - a), d[i + 1] * a + 255 * (1 - a), d[i + 2] * a + 255 * (1 - a)); d[i] = r; d[i + 1] = gg; d[i + 2] = b; d[i + 3] = 255 - m; }
              tc.putImageData(id, 0, 0);
            }
            if (A.fxOn(it)) A.fxCanvas(tmp, it.fx);
            g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(tmp, 0, 0); g.restore();
          } else {
            const bk = A.editedOn(it) ? it.asset + '|' + JSON.stringify(it.fx) + (it.paint ? it.paint.pa + it.paint.ea : '') : it.asset;
            if (!bmaps[bk]) { const bm = await loadBitmap(it); bmaps[bk] = A.editedOn(it) ? await A.itemCanvas(it, bm, 12000) : bm; }
            g.drawImage(bmaps[bk], -c.w / 2, -c.h / 2, c.w, c.h);
          }
        } catch (e) { console.error(e); }
        g.restore(); }
        const sk = it.type === 'shape' ? null : it.stroke;
        if (sk && sk.w > 0) {
          const ls = A.styleById(sk.style || 'solid'), wmm = sk.w * PT;
          g.save(); g.strokeStyle = sk.c; g.lineWidth = wmm; g.lineCap = ls.cap;
          g.setLineDash(ls.dash.map(v => Math.max(v, 0.01) * PT));
          g.beginPath(); if (it.shape === 'ellipse') g.ellipse(0, 0, (w - wmm) / 2, (h - wmm) / 2, 0, 0, Math.PI * 2); else g.rect(-(w - wmm) / 2, -(h - wmm) / 2, w - wmm, h - wmm); g.stroke(); g.restore();
        }
        octx.save(); octx.globalAlpha = (it.opacity == null ? 100 : it.opacity) / 100;
        octx.globalCompositeOperation = (it.blend && it.blend !== 'normal') ? it.blend : 'source-over';
        octx.drawImage(layer, tx, ty); octx.restore();
      }
    }
    layer.width = layer.height = tmp.width = tmp.height = 0;
    if (opt.asCanvas) return { canvas: out, w: W, h: H };
    progress && progress(1, 'מקודד קובץ…');
    const blob = await new Promise(r => out.toBlob(r, jpg ? 'image/jpeg' : 'image/png', opt.quality));
    out.width = out.height = 0;
    if (!blob) throw new Error('הדפדפן לא הצליח לקודד את התמונה (גדולה מדי?). נסו רזולוציה נמוכה יותר');
    return { blob: await setDpi(blob, dpi, opt.format), w: W, h: H };
  };

  /* ---------- דיאלוג ---------- */
  const dlg = document.createElement('div'); dlg.className = 'modal'; dlg.id = 'mExp';
  dlg.innerHTML = `<div class="dlg" style="width:520px"><h3><span>ייצוא</span><span class="x" id="exClose">✕</span></h3><div class="bd">
    <div class="row"><label>פורמט</label><div class="seg" id="exFmt"><button data-f="pdf" class="on">PDF וקטורי</button><button data-f="jpg">JPG</button><button data-f="png">PNG</button></div></div>
    <div class="row" id="exScopeRow"><label>גיליונות</label><div class="seg" id="exScope"><button data-s="cur" class="on">הנוכחי</button><button data-s="all">כל הגיליונות</button></div></div>
    <div class="row"><label>שם הקובץ</label><input id="exName" type="text" style="flex:1"></div>
    <div id="exRaster" style="display:none">
      <div class="row"><label>רזולוציה</label><div class="seg" id="exDpi"><button data-d="72">72</button><button data-d="150">150</button><button data-d="300" class="on">300</button><button data-d="600">600</button></div><input id="exDpiN" type="number" min="30" max="1200" style="width:72px;flex:none"><span class="u">dpi</span></div>
      <div class="row" id="exQRow"><label>איכות JPG</label><div class="seg" id="exQ"><button data-q="0.6">טיוטה</button><button data-q="0.8">רגילה</button><button data-q="0.92" class="on">גבוהה</button><button data-q="1">מרבית</button></div></div>
      <div class="kv"><span>גודל התמונה</span><b id="exPx"></b></div>
      <div id="exWarn" class="note" style="display:none;margin-top:8px"></div>
    </div>
    <div class="row"><label></label><label class="chk"><input type="checkbox" id="exBg" checked> לכלול את צבע רקע הגיליון</label></div>
    <div class="note" id="exNote"></div>
    <div id="exProg" style="display:none;margin-top:10px"><div style="height:6px;background:var(--panel2);border-radius:3px"><div id="exBar" style="height:100%;width:0;background:var(--acc);border-radius:3px"></div></div><div id="exTxt" style="color:var(--mut);margin-top:6px"></div></div>
    <div id="exNotes" class="note" style="display:none;margin-top:10px"></div></div>
    <div class="ft"><button class="btn" id="exGo">ייצוא</button><button class="btn outline" id="exCancel">סגירה</button></div></div>`;
  document.body.appendChild(dlg);
  const X = { fmt: 'pdf', dpi: 300, q: 0.92, scope: 'cur' };
  const close = () => dlg.classList.remove('open');
  $('exClose').onclick = $('exCancel').onclick = close;
  dlg.addEventListener('mousedown', e => { if (e.target === dlg) close(); });
  const NOTES = {
    pdf: 'שרטוטי PDF נשמרים <b>כוקטור</b> (חדים בכל הגדלה, בקנ"מ מדויק). תמונות נשמרות ברזולוציה המקורית. חיתוך מסגרות, סיבוב, שקיפות ומצבי מיזוג נשמרים.',
    jpg: 'JPG: קובץ קטן לשליחה, תצוגה והדפסות רגילות. אין שקיפות (הרקע תמיד מלא). שרטוטי PDF נרנדרים ישירות מהוקטור ברזולוציה שנבחרה, ולא מתמונה ביניים.',
    png: 'PNG: ללא אובדן איכות, ותומך בשקיפות (בטלו את "רקע הגיליון" לרקע שקוף). שרטוטי PDF נרנדרים ישירות מהוקטור ברזולוציה שנבחרה.'
  };
  function upd() {
    const f = X.fmt, ras = f !== 'pdf';
    $('exFmt').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.f === f));
    $('exRaster').style.display = ras ? 'block' : 'none'; $('exQRow').style.display = f === 'jpg' ? 'flex' : 'none';
    $('exNote').innerHTML = NOTES[f];
    $('exScopeRow').style.display = A.sheets.length > 1 ? 'flex' : 'none';
    $('exScope').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.s === X.scope));
    $('exDpi').querySelectorAll('button').forEach(b => b.classList.toggle('on', +b.dataset.d === X.dpi));
    $('exQ').querySelectorAll('button').forEach(b => b.classList.toggle('on', +b.dataset.q === X.q));
    if (document.activeElement !== $('exDpiN')) $('exDpiN').value = X.dpi;
    const sz = A.rasterSize(X.dpi), max = A.maxDpi(), bad = sz.w > MAXSIDE || sz.h > MAXSIDE || sz.w * sz.h > MAXMP;
    $('exPx').textContent = `${sz.w} × ${sz.h} px · ${(sz.w * sz.h / 1e6).toFixed(1)} מגה-פיקסל`;
    const w = $('exWarn'); w.style.display = ras && (bad || sz.w * sz.h > 60e6) ? 'block' : 'none';
    w.innerHTML = bad ? `<b>גדול מדי לדפדפן.</b> המקסימום לגיליון הזה הוא <b>${max} dpi</b>. לגודל גדול יותר מומלץ לייצא PDF וקטורי.` : '<b>שימו לב:</b> תמונה גדולה – הייצוא עשוי לקחת זמן וזיכרון.';
    $('exGo').disabled = ras && bad;
  }
  $('exFmt').querySelectorAll('button').forEach(b => b.onclick = () => { X.fmt = b.dataset.f; if (X.fmt === 'png' && !$('exBg')._touched) $('exBg').checked = true; upd(); });
  $('exScope').querySelectorAll('button').forEach(b => b.onclick = () => { X.scope = b.dataset.s; upd(); });
  $('exDpi').querySelectorAll('button').forEach(b => b.onclick = () => { X.dpi = +b.dataset.d; upd(); });
  $('exDpiN').oninput = e => { const v = +e.target.value; if (v >= 30 && v <= 1200) { X.dpi = v; upd(); } };
  $('exQ').querySelectorAll('button').forEach(b => b.onclick = () => { X.q = +b.dataset.q; upd(); });
  $('exBg').onchange = () => { $('exBg')._touched = true; };
  A.openExport = () => {
    X.scope = 'cur'; $('exName').value = A.sheets.length > 1 ? (A.fileName || 'פרויקט') : 'גיליון-' + (A.doc.paper || 'A'); $('exProg').style.display = 'none'; $('exNotes').style.display = 'none'; dlg.classList.add('open'); upd();
  };
  $('exGo').onclick = async () => {
    const go = $('exGo'); go.disabled = true; $('exProg').style.display = 'block'; $('exNotes').style.display = 'none';
    const prog = (p, t) => { $('exBar').style.width = Math.round(p * 100) + '%'; $('exTxt').textContent = t; };
    try {
      const base = ($('exName').value || 'גיליון').replace(/[\\/:*?"<>|]/g, '_'); let blob, ext, info = '', notes = [];
      const all = X.scope === 'all' && A.sheets.length > 1, idxs = all ? A.sheets.map((_, i) => i) : [A.cur];
      const dl = (b, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 8000); };
      if (X.fmt === 'pdf') { const r = await A.exportPdf({ title: $('exName').value, background: $('exBg').checked, sheets: idxs }, prog); blob = new Blob([r.bytes], { type: 'application/pdf' }); ext = 'pdf'; notes = r.notes; dl(blob, base + '.' + ext); prog(1, `הקובץ נוצר: ${base}.${ext} (${(blob.size / 1048576).toFixed(2)} MB${idxs.length > 1 ? ' · ' + idxs.length + ' עמודים' : ''})`); }
      else {
        const keepDoc = A.doc; let total = 0;
        A.swapping++;
        try {
          for (let k = 0; k < idxs.length; k++) {
            A.doc = A.sheets[idxs[k]].doc;
            const r = await A.exportRaster({ format: X.fmt, dpi: X.dpi, quality: X.q, background: $('exBg').checked }, (p, t) => prog((k + p) / idxs.length, (idxs.length > 1 ? A.sheets[idxs[k]].name + ' · ' : '') + t));
            const nm = idxs.length > 1 ? `${base}-${k + 1}` : base; dl(r.blob, nm + '.' + X.fmt); total += r.blob.size; info = ` · ${r.w}×${r.h} px`;
            if (idxs.length > 1) await new Promise(r2 => setTimeout(r2, 400));
          }
        } finally { A.doc = keepDoc; A.swapping--; }
        prog(1, idxs.length > 1 ? `${idxs.length} קבצים נוצרו (${(total / 1048576).toFixed(2)} MB)` : `הקובץ נוצר: ${base}.${X.fmt} (${(total / 1048576).toFixed(2)} MB${info})`);
      }
      if (notes.length) { const nb = $('exNotes'); nb.style.display = 'block'; nb.innerHTML = '<b>הערות:</b><br>' + notes.join('<br>'); }
    } catch (e) { console.error(e); $('exTxt').textContent = 'שגיאה בייצוא: ' + (e && e.message || e); }
    upd();
  };
})();
