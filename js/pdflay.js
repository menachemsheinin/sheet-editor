/* סרגל שכבות PDF: לכל שכבה (Optional Content) – הצגה/הסתרה, צבע, סוג קו ועובי.
   נפתח מהסמל שליד שורת ה-PDF בסרגל השכבות. נשמר ב-it.pstyle.hide (מוסתרות) וב-it.pstyle.lay[id] = { c, d, w }. */
(function () {
  const A = window.App, main = document.querySelector('.main');
  const el = document.createElement('div'); el.className = 'imged pdflay';
  el.innerHTML = '<div class="pnl"><h4><span id="plT">שכבות PDF</span><button class="mini" id="plX" title="סגירה">✕</button></h4><div class="pbody" id="plB"></div></div>';
  main.insertBefore(el, main.querySelector('.panels'));
  const body = el.querySelector('#plB'), isOpen = () => el.classList.contains('open');
  const relayout = () => requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
  const esc = s => String(s).replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' })[c]);
  const DASHES = [['orig', 'כמו במקור'], ['solid', 'רציף'], ['dash', 'מקווקו'], ['dot', 'נקודות'], ['dashdot', 'קו-נקודה'], ['long', 'קו ארוך']];
  let layers = [], q = '';
  A.pdfLayCount = A.pdfLayCount || {};   // asset -> מספר השכבות (ידוע אחרי הטעינה הראשונה)
  const gi = () => { const i = A.item(); return i && i.type === 'pdf' ? i : null; };
  const st = (it, id) => (it.pstyle && it.pstyle.lay && it.pstyle.lay[id]) || {};
  const hidden = (it, id) => !!(it.pstyle && it.pstyle.hide && it.pstyle.hide.includes(id));

  function rowsHtml(it) {
    const f = q.trim().toLowerCase();
    return layers.filter(l => !f || l.name.toLowerCase().includes(f)).map(l => {
      const s = st(it, l.id), off = hidden(it, l.id);
      return `<div class="pl-row${off ? ' off' : ''}" data-id="${esc(l.id)}">
        <label class="pl-nm" title="${esc(l.name)}"><input type="checkbox" data-f="vis"${off ? '' : ' checked'}><span>${esc(l.name)}</span></label>
        <div class="pl-ctl">
          <input type="color" data-f="c" value="${s.c || '#000000'}" class="${s.c ? 'set' : ''}" title="צבע הקווים של השכבה"><button class="mini pl-x" data-f="cx" title="חזרה לצבע המקורי"${s.c ? '' : ' hidden'}>✕</button>
          <select data-f="d" title="סוג קו">${DASHES.map(d => `<option value="${d[0]}"${(s.d || 'orig') === d[0] ? ' selected' : ''}>${d[1]}</option>`).join('')}</select>
          <input type="number" data-f="w" min="0" max="20" step="0.05" placeholder="מקור" value="${s.w > 0 ? s.w : ''}" title="עובי קו בנקודות (pt) על הגיליון. ריק = כמו במקור"><span class="u">pt</span>
        </div>
        <div class="pl-ctl"><label class="u" title="קנה מידה לסוג קו (LTSCALE): מכפיל את אורך הקווקוו והרווחים. 1 = כמו במקור" style="flex:none">LTS</label><input type="range" data-f="t" min="0.1" max="10" step="0.1" value="${s.t > 0 ? s.t : 1}" style="flex:1;min-width:0"></div></div>`;
    }).join('') || '<div class="note">אין שכבות תואמות.</div>';
  }
  async function render() {
    const it = gi(); if (!it) { close(); return; }
    body.dataset.id = it.id; el.querySelector('#plT').textContent = 'שכבות PDF – ' + it.name;
    body.innerHTML = '<div class="note">טוען שכבות…</div>';
    layers = await A.pdfLayers(it.asset).catch(() => []);
    if (gi() !== it) return;
    A.pdfLayCount[it.asset] = layers.length;
    body.innerHTML = `<div class="row"><input type="search" id="plQ" placeholder="חיפוש שכבה…" style="flex:1;min-width:0"><span class="u">${layers.length}</span></div>
      <div class="row"><button class="mini" data-pa="all" title="הצגת כל השכבות">הצג הכל</button><button class="mini" data-pa="none" title="הסתרת כל השכבות">הסתר הכל</button><button class="mini" data-pa="reset" title="ביטול כל הצבעים, סוגי הקו והעוביים">איפוס סגנונות</button></div>
      <div id="plList">${rowsHtml(it)}</div>
      <div class="note">צבע, סוג קו ועובי חלים על הקווים והמילויים של השכבה. הצביעה נעשית בשרטוט עצמו, ולכן בייצוא ל-PDF פריט עם שכבות מותאמות נשמר כתמונה ב-300 dpi.</div>`;
    body.querySelector('#plQ').value = q;
  }
  function open() { if (!gi()) return; const was = isOpen(); if (A.imgEdClose) A.imgEdClose(); el.classList.add('open'); render(); if (!was) relayout(); }
  function close() { if (!isOpen()) return; el.classList.remove('open'); body.innerHTML = ''; body.dataset.id = ''; relayout(); }
  A.pdfLayToggle = () => { const it = gi(); if (isOpen() && it && body.dataset.id === it.id) close(); else open(); };
  A.pdfLayOpen = open; A.pdfLayClose = close;
  el.querySelector('#plX').onclick = close;
  A.on('pdfbusy', () => { const t = el.querySelector('#plT'), it = gi(); if (it && isOpen()) t.textContent = 'שכבות PDF – ' + it.name + (A.pdfBusy > 0 ? '  ⏳ מעדכן…' : ''); });
  A.on('sel', () => { if (!isOpen()) return; const it = gi(); if (!it) close(); else if (body.dataset.id !== it.id) render(); });
  A.on('doc', () => { if (!isOpen()) return; const it = gi(); if (!it) close(); else if (body.dataset.id !== it.id) render(); });

  const setSt = (it, id, k, v) => {
    it.pstyle = it.pstyle || {}; const L = it.pstyle.lay = it.pstyle.lay || {}, s = L[id] = L[id] || {};
    if (v === null || v === '' || v === undefined || (k === 'd' && v === 'orig')) delete s[k]; else s[k] = v;
    if (!Object.keys(s).length) delete L[id]; if (!Object.keys(L).length) delete it.pstyle.lay;
  };
  const setHide = (it, ids) => { it.pstyle = it.pstyle || {}; if (ids.length) it.pstyle.hide = ids; else delete it.pstyle.hide; };
  let liveT = null;
  body.addEventListener('input', e => {   // צבע/LTS בזמן גרירה: עדכון חי בדחייה קצרה (הרינדור כבד)
    const t = e.target, row = t.closest && t.closest('.pl-row'), it = gi(); if (!row || !it || A.isLocked(it)) return;
    if (t.dataset.f !== 'c' && t.dataset.f !== 't') return;
    clearTimeout(liveT); liveT = setTimeout(() => { t.dispatchEvent(new Event('change', { bubbles: true })); }, 450);
  });
  body.addEventListener('input', e => { if (e.target.id === 'plQ') { q = e.target.value; const it = gi(); if (it) body.querySelector('#plList').innerHTML = rowsHtml(it); } });
  body.addEventListener('change', e => {
    const it = gi(), t = e.target, row = t.closest('.pl-row'); if (!it || !row || A.isLocked(it)) return;
    const id = row.dataset.id, f = t.dataset.f;
    if (f === 'vis') { const h = new Set(it.pstyle && it.pstyle.hide || []); t.checked ? h.delete(id) : h.add(id); setHide(it, [...h]); row.classList.toggle('off', !t.checked); }
    else if (f === 'c') { setSt(it, id, 'c', t.value); t.classList.add('set'); row.querySelector('[data-f="cx"]').hidden = false; }
    else if (f === 'd') setSt(it, id, 'd', t.value);
    else if (f === 'w') { const v = parseFloat(t.value); setSt(it, id, 'w', v > 0 ? v : null); }
    else if (f === 't') { const v = parseFloat(t.value); setSt(it, id, 't', v > 0 && Math.abs(v - 1) > 1e-6 ? v : null); }
    else return;
    A.touch(true);
  });
  body.addEventListener('click', e => {
    const it = gi(); if (!it || A.isLocked(it)) return;
    const x = e.target.closest('[data-f="cx"]');
    if (x) { const row = x.closest('.pl-row'); setSt(it, row.dataset.id, 'c', null); row.querySelector('[data-f="c"]').classList.remove('set'); x.hidden = true; A.touch(true); return; }
    const b = e.target.closest('[data-pa]'); if (!b) return;
    if (b.dataset.pa === 'all') setHide(it, []);
    else if (b.dataset.pa === 'none') setHide(it, layers.map(l => l.id));
    else if (it.pstyle) delete it.pstyle.lay;
    A.touch(true); render();
  });

  /* קופסה קטנה בלוח המאפיינים (לשונית "תוכן") */
  A.pdfLayHtml = it => `<div class="row" id="pdfLayRow" style="display:none"><label>שכבות</label><button class="btn" id="pdfLayOpen" style="flex:1" title="פתיחת סרגל שכבות ה-PDF: הצגה, צבע, סוג קו ועובי">☰ שכבות ה-PDF…</button></div>`;
  A.pdfLayBind = (box, it) => {
    const row = box.querySelector('#pdfLayRow'); if (!row) return;
    box.querySelector('#pdfLayOpen').onclick = A.pdfLayToggle;
    A.pdfLayers(it.asset).then(l => { A.pdfLayCount[it.asset] = l.length; if (l.length && box.contains(row)) { row.style.display = ''; box.querySelector('#pdfLayOpen').textContent = '☰ שכבות ה-PDF (' + l.length + ')…'; } }).catch(() => {});
  };
})();
