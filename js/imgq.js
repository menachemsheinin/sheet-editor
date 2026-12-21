/* איכות תצוגה לתמונות רגילות: על המסך מוצגת גרסה מוקטנת (מטמון), כדי שגיליונות כבדים יזוזו חלק.
   הייצוא וההדפסה תמיד משתמשים בקובץ המקורי. עריכות צבע/צביעה לא מושפעות (יש להן מנגנון תצוגה משלהן). */
(function () {
  const A = window.App;
  const QDPI = { draft: 72, normal: 150, high: 300 };
  A.imgQ = localStorage.getItem('sheets.imgq') || 'full';
  const cache = {}, busy = {}, lastUrl = {};
  let timer = null;

  const bucketPx = (it, m) => {
    const px = A.imgQ === 'auto' ? it.c.w * A.PX * A.view.s * (window.devicePixelRatio || 1) * 1.1 : it.c.w * QDPI[A.imgQ] / 25.4;
    return Math.max(256, Math.pow(2, Math.ceil(Math.log2(Math.max(1, px)))));
  };
  async function make(key, url, W, H) {
    try {
      const blob = await (await fetch(url)).blob();
      if (/svg/.test(blob.type)) { cache[key] = { url, px: 1e9 }; return; }
      const bmp = await createImageBitmap(blob, { resizeWidth: W, resizeHeight: H, resizeQuality: 'high' });
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      cv.getContext('2d').drawImage(bmp, 0, 0); bmp.close && bmp.close();
      const jpg = /jpe?g/.test(blob.type);
      const out = await new Promise(r => cv.toBlob(r, jpg ? 'image/jpeg' : 'image/png', 0.92)); cv.width = cv.height = 0;
      cache[key] = { url: out ? URL.createObjectURL(out) : url, px: W };
    } catch (e) { console.warn('imgq', e); cache[key] = { url, px: 1e9 }; }
    delete busy[key];
    clearTimeout(timer); timer = setTimeout(() => A.syncItems && A.syncItems(), 60);
  }

  const prevSrc = A.srcFor;
  A.srcFor = it => {
    const u = prevSrc ? prevSrc(it) : A.assets.urls[it.asset];
    if (!u || A.imgQ === 'full' || it.type !== 'image' || u !== A.assets.urls[it.asset] || (A.editedOn && A.editedOn(it))) return u;
    const m = A.assets.meta[it.asset]; if (!m || !m.w || !m.h) return u;
    const need = bucketPx(it, m);
    if (need >= m.w * 0.8) return u;                           // המקור קטן מהנדרש: אין טעם בהקטנה
    const key = it.asset + '|' + need, e = cache[key];
    if (e) { lastUrl[it.id] = e.url; return e.url; }
    if (!busy[key]) { busy[key] = 1; make(key, u, Math.round(need), Math.max(1, Math.round(need * m.h / m.w))); }
    return lastUrl[it.id] || u;
  };

  A.setImgQ = q => { A.imgQ = q; localStorage.setItem('sheets.imgq', q); A.syncItems && A.syncItems(); };
  let qt = null;
  A.on('view', () => { if (A.imgQ !== 'auto') return; clearTimeout(qt); qt = setTimeout(() => A.syncItems && A.syncItems(), 400); });

  A.imgQInfo = it => {
    const m = A.assets.meta[it.asset]; if (!m || !m.w) return '';
    if (A.imgQ === 'full') return `מוצג במקור: ${m.w}×${m.h} px`;
    const need = bucketPx(it, m); return need >= m.w * 0.8 ? `מוצג במקור: ${m.w}×${m.h} px (קטן מהנדרש)` : `מוצג: ${Math.round(need)}×${Math.round(need * m.h / m.w)} px (מתוך ${m.w}×${m.h})`;
  };
  A.imgQHtml = it => `<div class="pdbox"><h4>איכות תצוגה</h4>
    <div class="row"><label>תצוגה</label><div class="seg" id="imgQ"><button data-q="draft" title="72 dpi – מהיר מאוד, לגיליונות כבדים">טיוטה</button><button data-q="normal" title="150 dpi">רגילה</button><button data-q="high" title="300 dpi">גבוהה</button><button data-q="auto" title="החדות מתאימה את עצמה לזום">אוטו׳</button><button data-q="full" title="הקובץ המקורי, בלי הקטנה">מקור</button></div></div>
    <div class="row"><label></label><span id="imgQInfo" style="color:var(--mut);font-size:11px"></span></div>
    <div class="row"><label></label><span style="color:var(--mut);font-size:11px">משפיע על התצוגה בלבד, לכל התמונות. הייצוא וההדפסה תמיד מהקובץ המקורי.</span></div></div>`;
  A.imgQBind = box => box.querySelectorAll('#imgQ button').forEach(b => b.onclick = () => { A.setImgQ(b.dataset.q); A.touch(false); });
  A.imgQSoft = (box, it) => {
    box.querySelectorAll('#imgQ button').forEach(b => b.classList.toggle('on', b.dataset.q === A.imgQ));
    const i = box.querySelector('#imgQInfo'); if (i) i.textContent = A.imgQInfo(it);
  };
})();
