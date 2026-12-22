/* סרגל עריכת תמונה: עריכת צבע + ציור ומחיקה. נפתח מהאייקון שעל תווית המסגרת (או משורת השכבה / מכפתור בלוח המאפיינים)
   ומוצג לצד סרגל המאפיינים. נשאר צמוד לתמונה הנבחרת, ונסגר כשבוחרים אלמנט שאינו תמונה. */
(function () {
  const A = window.App, main = document.querySelector('.main');
  const el = document.createElement('div'); el.className = 'imged';
  el.innerHTML = '<div class="pnl"><h4><span id="imgEdT">עריכת תמונה</span><button class="mini" id="imgEdX" title="סגירה">✕</button></h4><div class="pbody" id="imgEdB"></div></div>';
  main.insertBefore(el, main.querySelector('.panels'));   /* ליד הקנבס, מימין לסרגל המאפיינים – כך סרגל המאפיינים נשאר במקומו */
  const body = el.querySelector('#imgEdB'), isImg = it => it && (it.type === 'image' || it.type === 'pdf');
  const isOpen = () => el.classList.contains('open');
  const relayout = () => requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
  function render() {
    const it = A.item(); if (!isImg(it)) { close(); return; }
    el.querySelector('#imgEdT').textContent = 'עריכת תמונה – ' + it.name; body.dataset.id = it.id;
    body.innerHTML = A.fxHtml(it); A.fxPanelBind(body, it); soft();
  }
  function soft() {
    const it = A.item(); if (!isImg(it) || !isOpen()) return;
    A.fxPanelSoft(body, it); A.paintSync && A.paintSync();
    el.querySelector('#imgEdT').textContent = 'עריכת תמונה – ' + it.name;
    const lk = A.isLocked(it); body.querySelectorAll('input,button').forEach(x => { x.disabled = lk; });
  }
  function open() { if (!isImg(A.item())) return; if (A.pdfLayClose) A.pdfLayClose(); const was = isOpen(); el.classList.add('open'); render(); if (!was) relayout(); A.paintQSync && A.paintQSync(); }
  function close() {
    if (!isOpen()) return; el.classList.remove('open'); body.innerHTML = ''; body.dataset.id = '';
    if (A.tool === 'paint') A.setTool('select'); relayout(); A.paintQSync && A.paintQSync();
  }
  const toggle = () => { const it = A.item(); if (isOpen() && it && body.dataset.id === it.id) close(); else open(); };   /* לחיצה נוספת על הכפתור סוגרת את הסרגל */
  A.imgEdToggle = toggle; A.imgEdOpen = open; A.imgEdClose = close; A.imgEdIsOpen = isOpen;
  el.querySelector('#imgEdX').onclick = close;
  A.on('sel', () => { if (!isOpen()) return; const it = A.item(); if (!isImg(it)) close(); else if (body.dataset.id !== it.id) render(); });
  A.on('item', soft); A.on('doc', () => { if (!isOpen()) return; const it = A.item(); if (!isImg(it)) close(); else if (body.dataset.id !== it.id) render(); else soft(); });

  /* ---- הקופסה הקטנה בלוח המאפיינים ---- */
  A.imgEdHtml = it => `<div class="pdbox"><h4>עריכת תמונה</h4>
    <div class="row"><button class="btn" id="imgEdOpen" style="flex:1" title="פתיחת סרגל עריכת צבע, ציור ומחיקה">🖼 עריכת צבע, ציור ומחיקה…</button></div>
    <div class="note" id="imgEdState" style="margin:4px 0 0"></div></div>`;
  A.imgEdBind = (box, it) => { const b = box.querySelector('#imgEdOpen'); if (b) b.onclick = toggle; };
  A.imgEdSoft = (box, it) => {
    const s = box.querySelector('#imgEdState'); if (!s) return;
    const parts = []; if (A.fxOn(it)) parts.push('עריכת צבע'); if (it.paint) parts.push('ציור/מחיקה');
    s.textContent = parts.length ? 'פעיל: ' + parts.join(' · ') + '. המקור נשמר.' : 'אין עריכות. המקור נשאר ללא שינוי.';
  };
})();
