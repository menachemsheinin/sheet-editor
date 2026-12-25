/* עריכת צבע לתמונות ולשרטוטים (לא הרסנית – המקור נשמר):
   it.fx = { bri:-100..100, con:-100..100, gray:bool, inv:bool,
             mono:{on,color}, key:{on,tol}, rep:[{from,to|null,tol}] }
   סדר הפעולות: הסרת רקע לבן → החלפת צבעים → צבע אחד → בהירות/ניגודיות → שחור-לבן → היפוך */
(function () {
  const A = window.App;
  const hx = h => { h = (h || '#000000').replace('#', ''); return [parseInt(h.slice(0, 2), 16) || 0, parseInt(h.slice(2, 4), 16) || 0, parseInt(h.slice(4, 6), 16) || 0]; };

  A.fxOn = it => { const f = it && it.fx; return !!(f && ((f.bri | 0) || (f.thk | 0) || (f.con | 0) || f.gray || f.inv || (f.mono && f.mono.on) || (f.key && f.key.on) || (f.rep && f.rep.length))); };
  const sigOf = f => JSON.stringify(f);
  A.editedOn = it => A.fxOn(it) || !!it.paint;
  /* ה-fx בפועל: בשרטוט PDF ב"צבע אחד" הצבע נכנס לעיבוד (כדי שהציור לא ייצבע במסנן התצוגה) */
  A.fxEff = it => {
    const f = Object.assign({}, it.fx || {});
    if (it.type === 'pdf' && it.pstyle && it.pstyle.mode === 'mono') f.mono = { on: true, color: it.pstyle.color || '#000000' };
    if (f.mask) A.fxMaskGet(f.mask);   // טעינה מוקדמת של מסכת האזור
    return f;
  };
  const paintSig = it => it.paint ? it.paint.pa + it.paint.ea : '';
  /* מחיקה וציור מעל קנבס מעובד */
  A.paintApply = async (it, cv) => {
    if (!it.paint) return cv;
    const x = cv.getContext('2d'), U = A.assets.urls;
    const ld = u => new Promise(r => { if (!u) return r(null); const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = u; });
    const [e, p] = await Promise.all([ld(U[it.paint.ea]), ld(U[it.paint.pa])]);
    if (e) { x.globalCompositeOperation = 'destination-out'; x.drawImage(e, 0, 0, cv.width, cv.height); }
    x.globalCompositeOperation = 'source-over'; if (p) x.drawImage(p, 0, 0, cv.width, cv.height);
    return cv;
  };
  A.itemCanvas = async (it, bmp, maxSide) => A.paintApply(it, A.fxFromBitmap(bmp, A.fxEff(it), maxSide));

  /* ---- הליבה: עיבוד מערך פיקסלים RGBA במקום ---- */
  A.fxData = (d, f) => {
    const key = f.key && f.key.on ? f.key : null, mono = f.mono && f.mono.on ? hx(f.mono.color) : null;
    const reps = (f.rep || []).map(r => ({ from: hx(r.from), to: r.to ? hx(r.to) : null, lim: Math.max(1, (r.tol == null ? 30 : r.tol) * 2.2) }));
    const bri = (f.bri || 0) * 2.55, c = (f.con || 0) * 2.55, cf = (259 * (c + 255)) / (255 * (259 - c));
    const lut = new Uint8ClampedArray(256);
    for (let i = 0; i < 256; i++) lut[i] = cf * (i + bri - 128) + 128;
    const lo = key ? Math.min(240, (key.tol == null ? 12 : key.tol) * 1.5) : 0;
    const useLut = (f.bri | 0) || (f.con | 0), gray = !!f.gray, inv = !!f.inv;
    for (let i = 0; i < d.length; i += 4) {
      let r = d[i], g = d[i + 1], b = d[i + 2], a = d[i + 3];
      if (a === 0) continue;
      if (key) {
        const k = a / 255, rr = r * k + 255 * (1 - k), gg = g * k + 255 * (1 - k), bb = b * k + 255 * (1 - k), dark = 255 - Math.min(rr, gg, bb);
        if (dark <= lo) { d[i + 3] = 0; continue; }
        const dn = dark / 255;
        r = Math.min(255, Math.max(0, (rr - 255 * (1 - dn)) / dn)); g = Math.min(255, Math.max(0, (gg - 255 * (1 - dn)) / dn)); b = Math.min(255, Math.max(0, (bb - 255 * (1 - dn)) / dn));
        a = (dark - lo) / (255 - lo) * 255;
      }
      for (let j = 0; j < reps.length; j++) {
        const q = reps[j], dr = r - q.from[0], dg = g - q.from[1], db = b - q.from[2], dist = Math.sqrt(dr * dr + dg * dg + db * db);
        if (dist >= q.lim) continue;
        const t = dist <= q.lim * 0.6 ? 1 : 1 - (dist - q.lim * 0.6) / (q.lim * 0.4);
        if (q.to) { r += (q.to[0] - r) * t; g += (q.to[1] - g) * t; b += (q.to[2] - b) * t; } else a *= (1 - t);
      }
      if (mono) { a = a * (255 - Math.min(r, g, b)) / 255; r = mono[0]; g = mono[1]; b = mono[2]; }
      if (useLut) { r = lut[r | 0]; g = lut[g | 0]; b = lut[b | 0]; }
      if (gray) { const y = 0.299 * r + 0.587 * g + 0.114 * b; r = g = b = y; }
      if (inv) { r = 255 - r; g = 255 - g; b = 255 - b; }
      d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = a;
    }
  };
  /* ---- הדגשת קווים: כל פיקסל לוקח את ה"דיו" החזק ביותר בסביבתו (חלון ריבועי, שני מעברים עם תור מונוטוני).
     דיו = אטימות × כהות (או × בהירות במצב "קווים בהירים"). הרדיוס יחסי לגודל התמונה, כך שהמראה זהה בכל רזולוציה. ---- */
  A.fxThick = (id, f) => {
    const w = id.width, h = id.height, d = id.data, n = w * h, lv = f.thk | 0; if (lv <= 0 || n < 4) return;
    const r = Math.max(1, Math.round(lv * Math.max(w, h) / 6000)), lt = !!f.light, sc = new Uint8Array(n);
    for (let i = 0, j = 0; i < n; i++, j += 4) { const y = 0.299 * d[j] + 0.587 * d[j + 1] + 0.114 * d[j + 2]; sc[i] = (d[j + 3] / 255) * (lt ? y : 255 - y); }
    const I1 = new Int32Array(n), dq = new Int32Array(Math.max(w, h) + 2);
    for (let y = 0; y < h; y++) {
      const row = y * w; let hd = 0, tl = 0;
      for (let x = 0; x < w + r; x++) {
        if (x < w) { while (tl > hd && sc[row + dq[tl - 1]] <= sc[row + x]) tl--; dq[tl++] = x; }
        const c = x - r; if (c >= 0) { while (dq[hd] < c - r) hd++; I1[row + c] = row + dq[hd]; }
      }
    }
    const I2 = new Int32Array(n);
    for (let x = 0; x < w; x++) {
      let hd = 0, tl = 0;
      for (let y = 0; y < h + r; y++) {
        if (y < h) { const v = sc[I1[y * w + x]]; while (tl > hd && sc[I1[dq[tl - 1] * w + x]] <= v) tl--; dq[tl++] = y; }
        const c = y - r; if (c >= 0) { while (dq[hd] < c - r) hd++; I2[c * w + x] = I1[dq[hd] * w + x]; }
      }
    }
    const src = new Uint8ClampedArray(d);
    for (let i = 0; i < n; i++) { const k = I2[i]; if (k !== i && sc[k] > sc[i]) { const a = i * 4, b = k * 4; d[a] = src[b]; d[a + 1] = src[b + 1]; d[a + 2] = src[b + 2]; d[a + 3] = src[b + 3]; } }
  };
  /* ---- הגבלת עריכת הצבע לאזור בחירה: f.mask = מזהה נכס PNG (אטום = האזור שעליו העריכה חלה) ---- */
  const maskCache = {};
  A.fxMaskGet = id => {
    const c = maskCache[id]; if (c) return c.ready ? c.src : null;
    const u = A.assets.urls[id]; if (!u) return null;
    const im = new Image(); maskCache[id] = { ready: false, src: im }; im.onload = () => { maskCache[id].ready = true; A.syncItems && A.syncItems(); }; im.src = u; return null;
  };
  A.fxSetMask = (it, cv) => {
    const f = it.fx; if (!f) return;
    if (!cv) { delete f.mask; return; }
    const id = A.uid(), c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; c.getContext('2d').drawImage(cv, 0, 0);
    maskCache[id] = { ready: true, src: c }; f.mask = id;
    c.toBlob(blob => { A.assets.urls[id] = URL.createObjectURL(blob); A.assets.meta[id] = { w: c.width, h: c.height, name: 'mask' }; A.assets.put(id, { blob, name: 'mask', type: 'image/png', w: c.width, h: c.height }); }, 'image/png');
  };
  A.fxCanvas = (cv, f) => {
    const x = cv.getContext('2d', { willReadFrequently: true }), m = f && f.mask && A.fxMaskGet(f.mask);
    let orig = null; if (m) { orig = document.createElement('canvas'); orig.width = cv.width; orig.height = cv.height; orig.getContext('2d').drawImage(cv, 0, 0); }
    const id = x.getImageData(0, 0, cv.width, cv.height); A.fxData(id.data, f); if (f.thk > 0) A.fxThick(id, f); x.putImageData(id, 0, 0);
    if (m) {   // בתוך האזור – התוצאה המעובדת; מחוצה לו – המקור
      x.globalCompositeOperation = 'destination-in'; x.drawImage(m, 0, 0, cv.width, cv.height);
      x.globalCompositeOperation = 'destination-over'; const o = orig.getContext('2d'); o.globalCompositeOperation = 'destination-out'; o.drawImage(m, 0, 0, cv.width, cv.height);
      x.drawImage(orig, 0, 0); x.globalCompositeOperation = 'source-over';
    }
    return cv;
  };
  A.fxFromBitmap = (bmp, f, maxSide) => {
    const k = Math.min(1, (maxSide || 1e9) / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
    c.getContext('2d', { willReadFrequently: true }).drawImage(bmp, 0, 0, c.width, c.height);
    return A.fxCanvas(c, f);
  };

  /* ---- תצוגה על המסך: מקור → URL מעובד (מטמון, אחד לכל פריט) ---- */
  const done = {}, last = {}, busy = {}; let q = Promise.resolve();
  const loadImg = url => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
  const qcache = new Map();
  const quickBase = async url => {
    let c = qcache.get(url); if (c) { qcache.delete(url); qcache.set(url, c); return c; }
    const img = await loadImg(url), k = Math.min(1, 900 / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    qcache.set(url, c); if (qcache.size > 6) { const o = qcache.keys().next().value; const oc = qcache.get(o); qcache.delete(o); oc.width = oc.height = 0; }
    return c;
  };
  A.fxSrc = (it, url) => {
    const quick = !!A.fxQuick, key = url + '|' + sigOf(A.fxEff(it)) + '|' + paintSig(it) + ((it.fx && it.fx.mask && A.fxMaskGet(it.fx.mask)) ? '|M' : '') + (quick ? '|q' : '');
    if (done[key]) { last[it.id] = done[key]; return done[key]; }
    if (busy[it.id] !== key) {
      busy[it.id] = key;
      const f = JSON.parse(sigOf(A.fxEff(it))), pit = it, pp = it.paint;
      q = q.then(async () => {
        if (busy[it.id] !== key) return;           // כבר נדחק ע"י ערך חדש יותר
        // בזמן גרירה: מקור מוקטן (900px) שנשמר בזיכרון – לא טוענים ולא מפענחים את הקובץ המקורי בכל תזוזה
        const src = quick ? await quickBase(url) : await loadImg(url);
        const cv = A.fxFromBitmap(src, f, quick ? 900 : 4096);   // בזמן גרירת סליידר – תצוגה מהירה ברזולוציה נמוכה, ובסיום – מלאה void w; void h;
        if (pp) await A.paintApply({ paint: pp }, cv);
        // גרירה: קידוד סינכרוני (toDataURL, ~20ms) – toBlob האסינכרוני מאחר בכשנייה; בסיום: Blob כרגיל
        let u;
        if (quick) { u = cv.toDataURL('image/png'); cv.width = cv.height = 0; }
        else { const blob = await new Promise(r => cv.toBlob(r, 'image/png')); cv.width = cv.height = 0; u = URL.createObjectURL(blob); }
        const old = done[it.id + '#']; if (old) { const o = old; setTimeout(() => { if (o.url.startsWith('blob:')) URL.revokeObjectURL(o.url); delete done[o.key]; }, 3000); }
        done[key] = u; done[it.id + '#'] = { url: u, key };
        if (busy[it.id] === key) A.syncItems();
      }).catch(e => { console.error('fx', e); });
    }
    return last[it.id] || url;
  };
  const baseSrcFor = A.srcFor;
  A.srcFor = it => { const u = baseSrcFor ? baseSrcFor(it) : A.assets.urls[it.asset]; return (u && it.type !== 'text' && A.editedOn(it)) ? A.fxSrc(it, u) : u; };

  /* ---- ייצוא: רסטר של שרטוט PDF עם עריכת צבע ---- */
  A.pdfRasterFx = async (it, px) => {
    const doc = await A.pdfDoc(it.asset), pg = await doc.getPage(it.page), v1 = pg.getViewport({ scale: 1 });
    let scale = px / v1.width; const area = v1.width * v1.height * scale * scale; if (area > 36e6) scale *= Math.sqrt(36e6 / area);
    const vp = pg.getViewport({ scale }), c = document.createElement('canvas'); c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
    await A.pdfDrawPage(it, pg, c, vp, null, c.width / it.c.w);
    return A.paintApply(it, A.fxCanvas(c, A.fxEff(it)));
  };

  /* ---- לוח "עריכת צבע" ---- */
  const DEF = () => ({ bri: 0, con: 0, thk: 0, light: false, gray: false, inv: false, mono: { on: false, color: '#000000' }, key: { on: false, tol: 12 }, rep: [] });
  const fxOf = it => { if (!it.fx) it.fx = DEF(); const f = it.fx; f.mono = f.mono || { on: false, color: '#000000' }; f.key = f.key || { on: false, tol: 12 }; f.rep = f.rep || []; return f; };
  A.fxEnsure = fxOf;
  const rng = (k, label, min, max) => `<div class="row fxr"><label>${label}</label><input type="range" data-fx="${k}" min="${min}" max="${max}" step="1"><b class="fxv" data-fv="${k}"></b></div>`;
  A.fxHtml = it => `<div class="pdbox" id="fxBox"><h4>עריכת צבע <span style="font-weight:normal;color:var(--mut)">· המקור לא משתנה</span></h4>
    <div class="row"><label>גוון</label><div class="seg"><button data-fxt="gray" title="שחור-לבן (גווני אפור)">שחור-לבן</button><button data-fxt="inv" title="היפוך צבעים (נגטיב)">היפוך</button></div></div>
    <div class="row"><label>צבע אחד</label><label class="chk"><input type="checkbox" data-fxc="mono"> קווים כהים בצבע:</label><input type="color" data-fxm="color"></div>
    <div class="row fxr"><label title="מעבה קווים דקים בשרטוטים וסריקות">עובי קווים</label><input type="range" data-fx="thk" min="0" max="10" step="1"><b class="fxv" data-fv="thk"></b></div>
    <div class="row"><label></label><label class="chk"><input type="checkbox" data-fxc="light"> קווים בהירים על רקע כהה</label></div>
    <div class="row"><label>רקע לבן</label><label class="chk"><input type="checkbox" data-fxc="key"> הסרה (שקוף)</label></div>
    <div class="row fxr" data-keyrow><label>רגישות</label><input type="range" data-fx="keytol" min="0" max="100" step="1"><b class="fxv" data-fv="keytol"></b></div>
    <div class="row"><label>החלפת צבע</label><button class="mini" data-fxa="add" title="הוספת החלפה: צבע מקורי ← צבע חדש או שקוף">＋ הוספה</button></div>
    <div id="fxReps"></div>
    <div class="row" id="fxMaskRow"><label>אזור</label><span class="fxmk" style="flex:1;font-size:11.5px">חל על אזור הבחירה בלבד</span><button class="mini" data-fxa="unmask" title="העריכה תחול על כל התמונה">הסר הגבלה</button></div>
    <div class="row"><label></label><button class="mini" data-fxa="setmask" title="מגביל את עריכת הצבע לאזור הבחירה הנוכחי (נעשה גם אוטומטית בעריכה כשיש בחירה)">הגבל לבחירה</button><button class="mini" data-fxa="reset">איפוס עריכת צבע</button></div></div>${A.paintHtml ? A.paintHtml(it) : ''}`;

  A.fxPanelBind = (box, it) => {
    const root = box.querySelector('#fxBox'); if (!root) return;
    const gi = () => A.item(), $ = s => root.querySelector(s);
    const repsHtml = f => f.rep.map((r, i) => `<div class="fxrep" data-i="${i}">
      <input type="color" data-rf="from" value="${r.from}" title="צבע מקורי"><button class="mini" data-ra="pick" title="טפטפת – בחירת צבע מהמסך">💧</button>
      <span>←</span><input type="color" data-rf="to" value="${r.to || '#ffffff'}" title="צבע חדש"${r.to ? '' : ' disabled'}>
      <label class="chk" title="להפוך את הצבע לשקוף"><input type="checkbox" data-rf="none"${r.to ? '' : ' checked'}> שקוף</label>
      <input type="range" data-rf="tol" min="1" max="100" value="${r.tol == null ? 30 : r.tol}" title="טווח גוונים דומים" style="flex:1;min-width:40px">
      <button class="mini" data-ra="del" title="מחיקה">✕</button></div>`).join('');
    const rerender = () => { $('#fxReps').innerHTML = repsHtml(fxOf(gi())); };
    const soft = () => {
      const f = fxOf(gi());
      $('[data-fx="thk"]').value = f.thk | 0; $('[data-fv="thk"]').textContent = f.thk | 0; $('[data-fxc="light"]').checked = !!f.light; $('[data-fx="keytol"]').value = f.key.tol; $('[data-fv="keytol"]').textContent = f.key.tol;
      $('[data-fxt="gray"]').classList.toggle('on', !!f.gray); $('[data-fxt="inv"]').classList.toggle('on', !!f.inv);
      $('[data-fxc="mono"]').checked = !!f.mono.on; $('[data-fxc="key"]').checked = !!f.key.on;
      if (document.activeElement !== $('[data-fxm="color"]')) $('[data-fxm="color"]').value = f.mono.color;
      $('[data-keyrow]').style.opacity = f.key.on ? 1 : .45; $('#fxMaskRow').style.display = f.mask ? '' : 'none';
      root.__sig = sigOf(f);
    };
    root.__soft = () => { const f = fxOf(gi()); if (root.__sig !== sigOf(f) && !root.contains(document.activeElement && document.activeElement.type === 'range' ? document.activeElement : null)) { rerender(); soft(); } };
    const edit = (fn, commit) => { const i = gi(); if (!i || A.isLocked(i)) return; A.fxQuick = !commit; fn(fxOf(i)); autoMask(i); root.__sig = sigOf(i.fx); A.touch(commit); soft(); };
    const lastV = {};
    const autoMask = i => {   // יש אזור בחירה פעיל → העריכה מוגבלת אליו
      const sm = A.paintSelMask && A.paintSelMask(i); if (!sm) return;
      const k = i.id + ':' + sm.ver; if (lastV[i.id] === k) return; lastV[i.id] = k; A.fxSetMask(i, sm.cv);
    };
    root.addEventListener('input', e => {
      const t = e.target;
      if (t.dataset.fx === 'bri' || t.dataset.fx === 'con') edit(f => { f[t.dataset.fx] = +t.value; }, false);
      else if (t.dataset.fx === 'thk') edit(f => { f.thk = +t.value; }, false);
      else if (t.dataset.fx === 'keytol') edit(f => { f.key.tol = +t.value; }, false);
      else if (t.dataset.fxm === 'color') edit(f => { f.mono.color = t.value; f.mono.on = true; }, false);
      else if (t.dataset.rf) {
        const row = t.closest('.fxrep'), i = +row.dataset.i;
        edit(f => { const r = f.rep[i]; if (!r) return; if (t.dataset.rf === 'from') r.from = t.value; else if (t.dataset.rf === 'to') r.to = t.value; else if (t.dataset.rf === 'tol') r.tol = +t.value; else if (t.dataset.rf === 'none') { r.to = t.checked ? null : (row.querySelector('[data-rf="to"]').value || '#ffffff'); row.querySelector('[data-rf="to"]').disabled = t.checked; } }, false);
      }
    });
    root.addEventListener('change', e => {
      const t = e.target;
      if (t.dataset.fxc === 'mono') edit(f => { f.mono.on = t.checked; }, true);
      else if (t.dataset.fxc === 'key') edit(f => { f.key.on = t.checked; }, true);
      else if (t.dataset.fxc === 'light') edit(f => { f.light = t.checked; }, true);
      else if (t.type === 'range' || t.type === 'color' || t.dataset.rf === 'none') { A.fxQuick = false; A.commit(); A.syncItems(); A.paintFxFinal && A.paintFxFinal(); }
    });
    root.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.fxt) { edit(f => { f[b.dataset.fxt] = !f[b.dataset.fxt]; }, true); return; }
      if (b.dataset.fxa === 'reset') { edit(f => { Object.assign(f, DEF()); delete f.mask; }, true); rerender(); return; }
      if (b.dataset.fxa === 'unmask') { const sm = A.paintSelMask && A.paintSelMask(gi()); lastV[gi().id] = sm ? gi().id + ':' + sm.ver : null; edit(f => { delete f.mask; }, true); return; }
      if (b.dataset.fxa === 'setmask') { const sm = A.paintSelMask && A.paintSelMask(gi()); if (!sm) { A.toast('אין אזור בחירה פעיל – סמנו אזור בכלי הבחירה'); return; } edit(f => { A.fxSetMask(gi(), sm.cv); lastV[gi().id] = gi().id + ':' + sm.ver; }, true); return; }
      if (b.dataset.fxa === 'add') {
        edit(f => { if (f.rep.length >= 6) return; f.rep.push({ from: '#000000', to: '#ffffff', tol: 30 }); }, true); rerender();
        if (window.EyeDropper) A.toast('הטיפ: לחצו על 💧 כדי לבחור את הצבע להחלפה ישירות מהמסך'); return;
      }
      const row = b.closest('.fxrep'); if (!row) return; const i = +row.dataset.i;
      if (b.dataset.ra === 'del') { edit(f => { f.rep.splice(i, 1); }, true); rerender(); }
      else if (b.dataset.ra === 'pick') {
        if (!window.EyeDropper) { A.toast('הטפטפת אינה נתמכת בדפדפן זה – בחרו צבע ידנית'); return; }
        try { const r = await new EyeDropper().open(); edit(f => { if (f.rep[i]) f.rep[i].from = r.sRGBHex; }, true); rerender(); } catch (_) { /* בוטל */ }
      }
    });
    rerender(); soft(); if (A.paintBind) A.paintBind(box, it);
  };
  A.fxPanelSoft = (box, it) => { const r = box.querySelector('#fxBox'); if (r && r.__soft) r.__soft(); };
})();
