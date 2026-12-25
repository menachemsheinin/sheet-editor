/* תצוגת סקירה: כל גיליונות הפרויקט כתמונות ממוזערות. גרירה לשינוי סדר, לחיצה כפולה לפתיחה. */
(function () {
  const A = window.App;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ov = document.createElement('div'); ov.className = 'ovw'; ov.id = 'ovw';
  ov.innerHTML = '<div class="ovh"><b>סקירת גיליונות</b><span class="ovn" id="ovN"></span><span class="spacer"></span><button class="btn outline" id="ovAdd">＋ גיליון</button><button class="btn outline" id="ov3">◰ תלת־מימד</button><button class="btn" id="ovClose">סגירה</button></div><div class="ovg" id="ovG"></div><div class="ovf">גרירה = שינוי סדר · לחיצה כפולה = פתיחה לעריכה · הלוחות מוצגים ביחס לגודל האמיתי שלהם</div>';
  document.body.appendChild(ov);
  const G = ov.querySelector('#ovG');
  const cache = new Map();   // sheet id -> {sig, canvas}
  const sigOf = s => JSON.stringify(s.doc.items) + s.doc.w + 'x' + s.doc.h + s.doc.bg;

  /* ממיר גיליון לקנבס ממוזער (מקסימום maxPx בצלע הארוכה). משותף לתצוגת הסקירה ולתצוגת התלת־מימד. */
  A.sheetThumb = async (i, maxPx) => {
    const s = A.sheets[i], keep = A.doc, d = s.doc, dpi = Math.max(4, maxPx / (Math.max(d.w, d.h) / 25.4));
    A.swapping++; A.doc = d;
    try { return (await A.exportRaster({ format: 'png', dpi, background: true, asCanvas: true })).canvas; }
    finally { A.doc = keep; A.swapping--; }
  };
  let busy = false, again = false;
  async function fill() {
    if (busy) { again = true; return; } busy = true;
    try {
      for (let i = 0; i < A.sheets.length; i++) {
        const s = A.sheets[i], sg = sigOf(s), c = cache.get(s.id), host = G.querySelector(`[data-sid="${s.id}"] .ovc`);
        if (!host) continue;
        if (!c || c.sig !== sg) {
          if (A.sheets[A.cur] === s) A.sheets[A.cur].doc = A.doc;
          try { const cv = await A.sheetThumb(i, 420); cache.set(s.id, { sig: sg, canvas: cv }); } catch (e) { console.error(e); continue; }
        }
        const cv = cache.get(s.id).canvas, h = G.querySelector(`[data-sid="${s.id}"] .ovc`);
        if (h) { h.innerHTML = ''; const o = document.createElement('canvas'); o.width = cv.width; o.height = cv.height; o.getContext('2d').drawImage(cv, 0, 0); h.appendChild(o); }
      }
    } finally { busy = false; if (again) { again = false; fill(); } }
  }
  const maxDim = () => Math.max(...A.sheets.map(s => Math.max(s.doc.w, s.doc.h)));
  let dragFrom = -1;
  function render() {
    ov.querySelector('#ovN').textContent = A.sheets.length + ' גיליונות';
    const M = maxDim(); G.innerHTML = '';
    A.sheets.forEach((s, i) => {
      const k = 300 / M, w = Math.max(60, s.doc.w * k), h = Math.max(40, s.doc.h * k);
      const card = document.createElement('div'); card.className = 'ovcard' + (i === A.cur ? ' on' : ''); card.draggable = true; card.dataset.sid = s.id;
      card.innerHTML = `<div class="ovc" style="width:${w}px;height:${h}px"></div><div class="ovt"><span class="ovnm">${i + 1}. ${esc(s.name)}</span><span class="ovs">${A.fmt ? Math.round(s.doc.w) + '×' + Math.round(s.doc.h) + ' מ״מ' : ''}</span></div>
        <div class="ovb"><button data-a="ren" title="שינוי שם">✎</button><button data-a="dup" title="שכפול">⧉</button>${A.sheets.length > 1 ? '<button data-a="del" title="מחיקה">✕</button>' : ''}</div>`;
      card.ondblclick = e => { if (e.target.closest('button')) return; A.switchSheet(i); close(); };
      card.onclick = e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.a === 'ren') { const n = prompt('שם הגיליון:', s.name); if (n) A.renameSheet(i, n); }
        else if (b.dataset.a === 'dup') { A.switchSheet(i); A.addSheet(i); }
        else if (b.dataset.a === 'del') { const n = (s.doc.items || []).length; if (!n || confirm(`למחוק את "${s.name}" ואת ${n} האלמנטים שבו? אי אפשר לבטל.`)) A.delSheet(i); }
      };
      card.addEventListener('dragstart', e => { dragFrom = i; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', 'sheet'); });
      card.addEventListener('dragover', e => { if (dragFrom >= 0) { e.preventDefault(); card.classList.add('dro'); } });
      card.addEventListener('dragleave', () => card.classList.remove('dro'));
      card.addEventListener('drop', e => { if (dragFrom < 0) return; e.preventDefault(); card.classList.remove('dro'); const f = dragFrom; dragFrom = -1; A.moveSheet(f, i); });
      card.addEventListener('dragend', () => { dragFrom = -1; });
      G.appendChild(card);
    });
    fill();
  }
  const isOpen = () => ov.classList.contains('open');
  function open() { if (A.sheets[A.cur]) A.sheets[A.cur].doc = A.doc; ov.classList.add('open'); render(); }
  function close() { ov.classList.remove('open'); }
  A.openOverview = open; A.closeOverview = close;
  ov.querySelector('#ovClose').onclick = close;
  ov.querySelector('#ov3').onclick = () => { close(); A.openShow3d(); };
  ov.querySelector('#ovAdd').onclick = () => { A.addSheet(); render(); };
  addEventListener('keydown', e => { if (isOpen() && e.key === 'Escape') { e.stopPropagation(); close(); } }, true);
  A.on('sheets', () => { if (isOpen()) render(); });
})();
