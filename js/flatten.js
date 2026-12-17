/* איחוד שכבות, שיטוח עריכות והקטנת גודל הקובץ.
   - איחוד נבחרים: כמה אלמנטים (תמונות, שרטוטים, טקסט, צורות) הופכים לתמונה אחת בשקיפות מלאה.
   - שיטוח עריכות: צבע/ציור/מחיקה של תמונה "נאפים" לפיקסלים (שרטוט PDF עורך הופך לתמונה).
   - הקטנת קובץ: הקטנת תמונות לרזולוציה הנדרשת, חיתוך חלקים מוסתרים, המרה ל-JPG אופציונלית וניקוי נכסים שאינם בשימוש. */
(function () {
  const A = window.App, PT = 25.4 / 72;
  const toBlob = (cv, type, q) => new Promise(r => cv.toBlob(r, type || 'image/png', q));
  const fmtB = n => n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.round(n / 1024) + ' KB';
  const loadImg = url => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('טעינת תמונה נכשלה')); i.src = url; });
  const baseItem = o => Object.assign({ id: A.uid(), type: 'image', rot: 0, shape: 'rect', bg: null, stroke: { w: 0, c: '#000000', style: 'solid' }, opacity: 100, blend: 'normal', visible: true, locked: false }, o);

  /* ---- חלון קטן כללי ---- */
  const dlg = document.createElement('div'); dlg.className = 'modal'; dlg.id = 'mFlat';
  dlg.innerHTML = '<div class="dlg" style="width:460px"><h3><span id="flT"></span><span class="x" id="flX">✕</span></h3><div class="bd" id="flB"></div><div class="ft"><button class="btn" id="flGo">אישור</button><button class="btn outline" id="flNo">ביטול</button></div></div>';
  document.body.appendChild(dlg);
  const $ = id => document.getElementById(id), shut = () => dlg.classList.remove('open');
  $('flX').onclick = $('flNo').onclick = shut; dlg.addEventListener('mousedown', e => { if (e.target === dlg) shut(); });
  function ask(title, html, bind, go) {
    $('flT').textContent = title; $('flB').innerHTML = html; $('flGo').disabled = false; $('flGo').textContent = 'אישור'; dlg.classList.add('open');
    const st = bind ? bind($('flB')) : {};
    $('flGo').onclick = async () => { $('flGo').disabled = true; $('flGo').textContent = 'מעבד…'; try { await go(st); } catch (e) { console.error(e); A.toast('הפעולה נכשלה: ' + (e && e.message || e)); } shut(); };
  }
  const seg = (box, id, init) => { const s = { v: init }; box.querySelectorAll('#' + id + ' button').forEach(b => { b.classList.toggle('on', +b.dataset.v === init); b.onclick = () => { s.v = +b.dataset.v; box.querySelectorAll('#' + id + ' button').forEach(x => x.classList.toggle('on', x === b)); s.on && s.on(); }; }); return s; };

  /* ---- איחוד נבחרים ---- */
  function bboxOf(items) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    items.forEach(it => {
      const cx = it.x + it.w / 2, cy = it.y + it.h / 2, th = (it.rot || 0) * Math.PI / 180, co = Math.cos(th), si = Math.sin(th);
      const pad = (it.stroke && it.stroke.w > 0 ? it.stroke.w * PT : 0) + (it.type === 'shape' ? 2 : 0);
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => { const dx = a * (it.w / 2 + pad), dy = b * (it.h / 2 + pad); const X = cx + dx * co - dy * si, Y = cy + dx * si + dy * co; x0 = Math.min(x0, X); y0 = Math.min(y0, Y); x1 = Math.max(x1, X); y1 = Math.max(y1, Y); });
    });
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }
  const capDpi = (dpi, r) => Math.max(20, Math.floor(Math.min(dpi, 8192 / (r.w / 25.4), Math.sqrt(60e6 / ((r.w / 25.4) * (r.h / 25.4))))));
  async function newAsset(canvas, name, type, q) {
    const blob = await toBlob(canvas, type, q), id = A.uid();
    A.assets.urls[id] = URL.createObjectURL(blob); A.assets.meta[id] = { w: canvas.width, h: canvas.height, name };
    await A.assets.put(id, { blob, name, type: blob.type, w: canvas.width, h: canvas.height }); return { id, blob };
  }
  A.mergeItems = async (items, dpi) => {
    const D = A.doc, set = new Set(items.map(i => i.id)), vis = D.items.filter(i => set.has(i.id) && A.effVisible(i));
    if (!vis.length) throw new Error('אין אלמנטים גלויים לאיחוד');
    const region = bboxOf(vis), d = capDpi(dpi, region);
    const res = await A.exportRaster({ dpi: d, format: 'png', background: false, region, items: vis, asCanvas: true });
    const a = await newAsset(res.canvas, 'מאוחד', 'image/png'); res.canvas.width = res.canvas.height = 0;
    const idx = Math.max(...vis.map(i => D.items.indexOf(i)));
    const it = baseItem({ name: 'מאוחד (' + vis.length + ' שכבות)', asset: a.id, x: region.x, y: region.y, w: region.w, h: region.h, c: { cx: region.w / 2, cy: region.h / 2, w: region.w, h: region.h, rot: 0 } });
    const before = D.items.slice(0, idx + 1).filter(i => !set.has(i.id)).length;
    D.items = D.items.filter(i => !set.has(i.id)); D.items.splice(before, 0, it);
    D.groups = D.groups.filter(g => D.items.some(i => i.g === g.id));
    A.setSelNone(); A.changed('struct'); A.select(it.id, 'frame'); A.commit();
    return { dpi: d, w: Math.round(region.w / 25.4 * d), h: Math.round(region.h / 25.4 * d), size: a.blob.size };
  };
  A.openMerge = () => {
    const its = A.selItems().filter(i => A.effVisible(i)); if (its.length < 2) { A.toast('בחרו שני אלמנטים או יותר לאיחוד (Shift או גרירת מסגרת)'); return; }
    const r = bboxOf(its), hasPdf = its.some(i => i.type === 'pdf'), hasVec = its.some(i => i.type === 'pdf' || i.type === 'text' || i.type === 'shape');
    ask('איחוד לתמונה אחת', `<div class="note" style="margin-bottom:8px">${its.length} אלמנטים יאוחדו לתמונה אחת (PNG עם שקיפות). המקוריים יוחלפו, וניתן לבטל עם Ctrl+Z.</div>
      <div class="row"><label>רזולוציה</label><div class="seg" id="flDpi"><button data-v="150">150</button><button data-v="300">300</button><button data-v="600">600</button></div><span class="u">dpi</span></div>
      <div class="kv"><span>גודל התמונה</span><b id="flPx"></b></div>
      ${hasVec ? `<div class="note" style="margin-top:8px">שים לב: ${hasPdf ? 'שרטוטי PDF, ' : ''}טקסט וצורות יהפכו לפיקסלים – לא יהיו חדים בהגדלה מעבר לרזולוציה שנבחרה ולא ניתנים לעריכה.</div>` : ''}`,
      box => { const s = seg(box, 'flDpi', 300); s.on = () => { const d = capDpi(s.v, r); $('flPx').textContent = Math.round(r.w / 25.4 * d) + '×' + Math.round(r.h / 25.4 * d) + ' px' + (d < s.v ? ' (הוגבל ל-' + d + ' dpi)' : ''); }; s.on(); return s; },
      async s => { const o = await A.mergeItems(its, s.v); A.toast(`אוחד לתמונה אחת: ${o.w}×${o.h} px, ${fmtB(o.size)}`); });
  };

  /* ---- שיטוח עריכות של תמונה ---- */
  async function flattenImage(it) {
    const img = await loadImg(A.assets.urls[it.asset]), cv = await A.itemCanvas(it, img, 12000);
    const a = await newAsset(cv, (A.assets.meta[it.asset] && A.assets.meta[it.asset].name) || 'שוטח', 'image/png'); cv.width = cv.height = 0;
    it.asset = a.id; delete it.fx; delete it.paint; return a.blob.size;
  }
  A.flattenSel = async () => {
    const its = A.selItems().filter(i => (i.type === 'image' || i.type === 'pdf') && A.editedOn(i) && !A.isLocked(i));
    if (!its.length) { A.toast('בחרו תמונה שעברה עריכת צבע, ציור או מחיקה'); return; }
    const pdfs = its.filter(i => i.type === 'pdf'), imgs = its.filter(i => i.type === 'image');
    const run = async () => {
      for (const it of imgs) await flattenImage(it);
      const ids = imgs.map(i => i.id);
      for (const p of pdfs) { const o = await A.mergeItems([p], 300); }
      A.changed('struct'); A.syncItems(); A.commit(); A.toast(`שוטחו ${its.length} אלמנטים – העריכות נאפו לפיקסלים (Ctrl+Z לביטול)`);
    };
    if (!pdfs.length) { try { await run(); } catch (e) { console.error(e); A.toast('השיטוח נכשל: ' + (e && e.message || e)); } return; }
    ask('שיטוח', `<div class="note">שרטוט PDF עם עריכות יהפוך לתמונה (300 dpi) – הוא יאבד את הווקטוריות. תמונות רגילות יאפו בלי שינוי רזולוציה. להמשיך?</div>`, null, run);
  };
  A.canFlatten = () => A.selItems().some(i => (i.type === 'image' || i.type === 'pdf') && A.editedOn(i));

  /* ---- הקטנת גודל הקובץ ---- */
  const usedIds = (d) => [...new Set((d.items || []).flatMap(i => [i.asset, i.paint && i.paint.pa, i.paint && i.paint.ea, i.fx && i.fx.mask]).filter(Boolean))];
  async function totalBytes() { let n = 0; for (const id of usedIds(A.doc)) { const r = await A.assets.get(id); if (r && r.blob) n += r.blob.size; } return n; }
  async function compress(opt, progress) {
    const D = A.doc, by = {}; D.items.filter(i => i.type === 'image').forEach(i => (by[i.asset] = by[i.asset] || []).push(i));
    const before = await totalBytes(); let changed = 0, k = 0; const ids = Object.keys(by);
    for (const id of ids) {
      progress && progress(k++ / ids.length); await new Promise(r => setTimeout(r, 0));
      const its = by[id], rec = await A.assets.get(id); if (!rec || !rec.blob || /svg/.test(rec.blob.type)) continue;
      const img = await loadImg(A.assets.urls[id]), nw = img.naturalWidth, nh = img.naturalHeight;
      const needW = Math.max(...its.map(i => i.c.w / 25.4 * opt.dpi)), f = Math.min(1, needW / nw);
      const one = its.length === 1 ? its[0] : null;
      const canCrop = opt.crop && one && !one.paint && !(one.fx && one.fx.mask) && !(one.c.rot) && (one.type === 'image');
      let u0 = 0, v0 = 0, u1 = 1, v1 = 1;
      if (canCrop) { const c = one.c, L = c.cx - c.w / 2, T = c.cy - c.h / 2, mx = 2 / Math.max(1, nw * f), my = 2 / Math.max(1, nh * f); u0 = Math.max(0, -L / c.w - mx); u1 = Math.min(1, (one.w - L) / c.w + mx); v0 = Math.max(0, -T / c.h - my); v1 = Math.min(1, (one.h - T) / c.h + my); if (u1 - u0 > 0.985 && v1 - v0 > 0.985) { u0 = v0 = 0; u1 = v1 = 1; } }
      const cropped = u0 > 0 || v0 > 0 || u1 < 1 || v1 < 1, isJpg = /jpe?g/.test(rec.blob.type);
      if (f > 0.95 && !cropped && !(opt.jpg && !isJpg)) continue;
      const sw = Math.max(1, Math.round((u1 - u0) * nw)), sh = Math.max(1, Math.round((v1 - v0) * nh)), ow = Math.max(1, Math.round(sw * f)), oh = Math.max(1, Math.round(sh * f));
      const cv = document.createElement('canvas'); cv.width = ow; cv.height = oh; const g = cv.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high';
      g.drawImage(img, Math.round(u0 * nw), Math.round(v0 * nh), sw, sh, 0, 0, ow, oh);
      let type = isJpg ? 'image/jpeg' : 'image/png';
      if (!isJpg && opt.jpg) { const d = g.getImageData(0, 0, ow, oh).data; let op = true; for (let i = 3; i < d.length; i += 4 * 7) if (d[i] < 255) { op = false; break; } if (op) { type = 'image/jpeg'; } }
      if (type === 'image/jpeg') { const t = document.createElement('canvas'); t.width = ow; t.height = oh; const tg = t.getContext('2d'); tg.fillStyle = '#fff'; tg.fillRect(0, 0, ow, oh); tg.drawImage(cv, 0, 0); cv.width = cv.height = 0; var out = t; } else out = cv;
      const blob = await toBlob(out, type, 0.9); const w = out.width, h = out.height; out.width = out.height = 0;
      if (!blob || blob.size > rec.blob.size * 0.97) continue;
      const nid = A.uid(); A.assets.urls[nid] = URL.createObjectURL(blob); A.assets.meta[nid] = { w, h, name: (rec.name || 'תמונה') };
      await A.assets.put(nid, { blob, name: rec.name, type: blob.type, w, h });
      its.forEach(it => {
        it.asset = nid;
        if (cropped) { const c = it.c, L = c.cx - c.w / 2 + u0 * c.w, T = c.cy - c.h / 2 + v0 * c.h, nwm = (u1 - u0) * c.w, nhm = (v1 - v0) * c.h; c.w = nwm; c.h = nhm; c.cx = L + nwm / 2; c.cy = T + nhm / 2; }
      });
      changed++;
    }
    if (changed) { A.changed('struct'); A.syncItems(); A.commit(); }
    let freed = 0;
    if (opt.purge) {
      A.histReset(); const keep = new Set(usedIds(A.doc)), all = await A.assets.keys();
      for (const id of all) if (!keep.has(id)) { const r = await A.assets.get(id); freed += r && r.blob ? r.blob.size : 0; await A.assets.del(id); if (A.assets.urls[id]) { URL.revokeObjectURL(A.assets.urls[id]); delete A.assets.urls[id]; } }
    }
    progress && progress(1);
    return { before, after: await totalBytes(), changed, freed };
  }
  A.openCompress = async () => {
    const before = await totalBytes();
    ask('הקטנת גודל הקובץ', `<div class="note" style="margin-bottom:8px">מקטין תמונות שגדולות מהנדרש להדפסה, וחותך חלקים שמוסתרים מחוץ למסגרת. נפח הנכסים כעת: <b>${fmtB(before)}</b>. הפעולה ניתנת לביטול (Ctrl+Z), ושרטוטי PDF וקטוריים לא נוגעים.</div>
      <div class="row"><label>רזולוציית יעד</label><div class="seg" id="flDpi2"><button data-v="100">100</button><button data-v="150">150</button><button data-v="200">200</button><button data-v="300">300</button></div><span class="u">dpi בגודל התצוגה</span></div>
      <div class="note" style="font-size:11px;margin:2px 0 8px">להדפסה בפורמט גדול (A1/A0) 150 dpi לרוב מספיק; ל-A3 ומטה מומלץ 300.</div>
      <div class="row"><label></label><label class="chk"><input type="checkbox" id="flCrop" checked> חיתוך חלקים שמוסתרים מחוץ למסגרת</label></div>
      <div class="row"><label></label><label class="chk"><input type="checkbox" id="flJpg"> המרת תמונות אטומות ל-JPG (חיסכון גדול בתצלומים; לא מתאים לקווים חדים)</label></div>
      <div class="row"><label></label><label class="chk"><input type="checkbox" id="flPurge"> פינוי מקום בדפדפן – מוחק את היסטוריית הביטול</label></div>`,
      box => seg(box, 'flDpi2', 150),
      async s => { const o = await compress({ dpi: s.v, crop: $('flCrop').checked, jpg: $('flJpg').checked, purge: $('flPurge').checked }); A.toast(o.changed ? `הקטנה: ${fmtB(o.before)} ← ${fmtB(o.after)} (${o.changed} תמונות עודכנו)` + (o.freed ? ' · פונו ' + fmtB(o.freed) : '') : 'לא נמצאה תמונה שאפשר להקטין ברזולוציה שנבחרה' + (o.freed ? ' · פונו ' + fmtB(o.freed) : '')); });
  };
})();
