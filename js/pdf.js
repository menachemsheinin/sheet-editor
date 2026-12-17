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
  A.pdfPxInfo = it => { const e = cache[`${it.asset}|${it.page}|${variantOf(it)}`]; return e ? { px: e.px, dpi: Math.round(e.px / (it.c.w / 25.4)) } : null; };

  A.srcFor = it => {
    if (it.type !== 'pdf') return baseSrc(it);
    if (!baseSrc(it) || !A.pdfOK) return null;
    const variant = variantOf(it), base = `${it.asset}|${it.page}|${variant}`, need = bucketPx(it), e = cache[base];
    if (e && e.px >= need) { lastUrl[it.id] = e.url; return e.url; }
    if (!want[base] || want[base].px < need) {
      want[base] = { px: need, asset: it.asset, page: it.page, variant };
      clearTimeout(timer); timer = setTimeout(flush, 250);
    }
    return (e && e.url) || lastUrl[it.id] || null;
  };
  function flush() {
    Object.keys(want).forEach(base => {
      const w = want[base]; delete want[base];
      queue = queue.then(() => doRender(base, w)).catch(err => { console.error('PDF render', err); A.toast('שגיאה ברינדור ה-PDF: ' + (err && err.message || err)); });
    });
  }
  async function renderRaw(assetId, pageNo, px) {
    const doc = await A.pdfDoc(assetId), pg = await doc.getPage(pageNo), v1 = pg.getViewport({ scale: 1 });
    let scale = px / v1.width;
    const area = v1.width * scale * v1.height * scale;
    if (area > (A.pdfQ === 'high' ? 50e6 : 36e6)) scale *= Math.sqrt((A.pdfQ === 'high' ? 50e6 : 36e6) / area);
    const vp = pg.getViewport({ scale });
    const c = document.createElement('canvas'); c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
    const ctx = c.getContext('2d', { willReadFrequently: true });
    await pg.render({ canvasContext: ctx, viewport: vp, background: 'rgba(0,0,0,0)' }).promise;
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
    const c = await renderRaw(w.asset, w.page, w.px);
    if (w.variant !== 'raw') process(c, w.variant);
    const blob = await new Promise(r => c.toBlob(r, 'image/png'));
    c.width = c.height = 0;
    const old = cache[base]; cache[base] = { url: URL.createObjectURL(blob), px: w.px };
    if (old) setTimeout(() => URL.revokeObjectURL(old.url), 4000);
    A.syncItems();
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
    const pi = A.pdfPxInfo(it); q('#pdfQInfo').textContent = (pi ? `מוצג כעת: ${pi.px}px ≈ ${pi.dpi} dpi · ` : '') + 'הייצוא תמיד וקטורי';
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
    await pg.render({ canvasContext: ctx, viewport: vp, background: 'rgba(0,0,0,0)' }).promise;
    const id = ctx.getImageData(0, 0, c.width, c.height), d = id.data;
    for (let i = 0; i < d.length; i += 4) { const a = d[i + 3] / 255, m = Math.min(d[i] * a + 255 * (1 - a), d[i + 1] * a + 255 * (1 - a), d[i + 2] * a + 255 * (1 - a)); d[i] = d[i + 1] = d[i + 2] = 0; d[i + 3] = 255 - m; }
    ctx.putImageData(id, 0, 0); ctx.globalCompositeOperation = 'source-in'; ctx.fillStyle = (it.pstyle && it.pstyle.color) || '#000'; ctx.fillRect(0, 0, c.width, c.height);
    return c;
  };
})();
