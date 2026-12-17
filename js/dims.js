/* קווי מידה בין שני קווי עזר: מציגים את המרחק במציאות (מרחק על הגיליון × קנ"מ).
   doc.dims = [{id, a, b, at(מ"מ לאורך הקווים), scale}]; a,b = מזהי קווי עזר. נעלמים עם הצ'קבוקס "קווי עזר". */
(function () {
  const A = window.App, $ = id => document.getElementById(id), cv = $('canvas'), gLayer = $('guides');
  A.selDim = null;
  let pick = null, lastScale = +(localStorage.getItem('sheets.dimscale') || 100);
  const dims = () => A.doc.dims || (A.doc.dims = []);
  const gById = id => A.doc.guides.find(g => g.id === id);
  const fmtReal = mm => mm >= 1000 ? (mm / 1000).toFixed(2).replace(/\.?0+$/, '') + ' מ\'' : (mm / 10).toFixed(1).replace(/\.0$/, '') + ' ס"מ';
  A.dimReal = d => { const a = gById(d.a), b = gById(d.b); return a && b ? Math.abs(b.pos - a.pos) * d.scale : 0; };

  /* ---- יצירה ---- */
  const btn = $('btnDim');
  A.dimMode = on => {
    pick = on ? { first: null } : null; btn.classList.toggle('on', on); document.body.classList.toggle('dimming', on);
    if (on) { if (!A.doc.showGuides) { A.doc.showGuides = true; A.changed('guides'); } A.toast('קו מידה: לחצו על קו עזר ראשון, ואז על קו עזר שני מאותו כיוון (Esc לביטול)'); }
    render();
  };
  btn.onclick = () => A.dimMode(!pick);
  A.dimPick = (idx, e) => {
    if (!pick) return false;
    const g = A.doc.guides[idx]; if (!g) return true;
    g.id = g.id || A.uid();
    if (!pick.first) { pick.first = g.id; A.toast('עכשיו לחצו על קו העזר השני'); render(); return true; }
    const f = gById(pick.first);
    if (g.id === pick.first) return true;
    if (!f || f.o !== g.o) { A.toast('יש לבחור שני קווי עזר באותו כיוון (שניהם אנכיים או שניהם אופקיים)'); return true; }
    const m = A.toMM(e.clientX, e.clientY), size = g.o === 'v' ? A.doc.h : A.doc.w, at = Math.max(0, Math.min(size, g.o === 'v' ? m.y : m.x));
    const d = { id: A.uid(), a: f.id, b: g.id, at, scale: lastScale };
    dims().push(d); A.dimMode(false); A.selectDim(d.id); A.changed('guides'); A.commit();
    return true;
  };
  A.selectDim = id => { if (A.setSelNone) A.setSelNone(); A.selDim = id; render(); };
  A.dimDelete = () => {
    if (!A.selDim) return false;
    A.doc.dims = dims().filter(d => d.id !== A.selDim); A.selDim = null; A.changed('guides'); A.commit(); render(); return true;
  };
  A.on('sel', () => { if (A.selIds.length && A.selDim) { A.selDim = null; render(); } });
  addEventListener('keydown', e => { if (e.key === 'Escape' && pick) { A.dimMode(false); e.stopPropagation(); } }, true);
  cv.addEventListener('pointerdown', e => { if (A.selDim && !e.target.closest('.dim,.dimbar')) { A.selDim = null; render(); } }, true);

  /* ---- ציור ---- */
  const els = {};
  let bar = null;
  function render() {
    const V = A.view, k = A.PX * V.s, show = A.doc.showGuides;
    A.doc.dims = dims().filter(d => gById(d.a) && gById(d.b));
    Object.keys(els).forEach(id => { if (!A.doc.dims.some(d => d.id === id)) { els[id].remove(); delete els[id]; } });
    if (A.selDim && !A.doc.dims.some(d => d.id === A.selDim)) A.selDim = null;
    A.doc.dims.forEach(d => {
      const a = gById(d.a), b = gById(d.b), v = a.o === 'v', lo = Math.min(a.pos, b.pos), hi = Math.max(a.pos, b.pos), len = Math.max(1, (hi - lo) * k);
      let el = els[d.id];
      if (!el) {
        el = els[d.id] = document.createElement('div'); el.className = 'dim';
        el.innerHTML = '<i class="dl"></i><i class="dt s"></i><i class="dt e"></i><span class="dtx"></span>';
        el.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); e.stopPropagation(); A.selectDim(d.id); startMove(d, e); });
        el.addEventListener('dblclick', () => { A.selectDim(d.id); const x = A.askScale && A.askScale(d.scale); if (x) setScale(d, x); });
        gLayer.appendChild(el);
      }
      el.classList.toggle('sel', A.selDim === d.id);
      el.style.display = show ? 'block' : 'none';
      el.style.width = len + 'px'; el.style.height = '44px';
      if (v) { el.style.left = (V.x + lo * k) + 'px'; el.style.top = (V.y + d.at * A.PX * V.s - 30) + 'px'; el.style.transform = ''; }
      else { el.style.left = (V.x + d.at * k - 30) + 'px'; el.style.top = (V.y + hi * k) + 'px'; el.style.transform = 'rotate(-90deg)'; el.style.transformOrigin = '0 0'; }
      const real = fmtReal(A.dimReal(d)), t = el.querySelector('.dtx');
      t.textContent = real; t.title = `מרחק על הגיליון ${A.fmt ? A.fmt(hi - lo) : (hi - lo).toFixed(1)} · קנ"מ ${A.fmtScale ? A.fmtScale(d.scale) : '1:' + d.scale}`;
    });
    // סרגל כלים לקו נבחר
    if (bar) { bar.remove(); bar = null; }
    const sd = A.doc.dims.find(d => d.id === A.selDim);
    if (sd && show) {
      const a = gById(sd.a), b = gById(sd.b), mid = (a.pos + b.pos) / 2, v = a.o === 'v';
      const x = v ? V.x + mid * k : V.x + sd.at * k, y = v ? V.y + sd.at * k : V.y + mid * k;
      bar = document.createElement('div'); bar.className = 'dimbar';
      bar.innerHTML = `<span>קנ"מ</span><select>${(A.SCALES || [100]).map(n => `<option value="${n}"${Math.abs(n - sd.scale) < 1e-9 ? ' selected' : ''}>${A.fmtScale ? A.fmtScale(n) : '1:' + n}</option>`).join('')}${(A.SCALES || []).includes(sd.scale) ? '' : `<option value="${sd.scale}" selected>1:${sd.scale}</option>`}</select><button title="מחיקה (Delete)">🗑</button>`;
      bar.style.left = Math.max(4, x - 70) + 'px'; bar.style.top = Math.max(4, y - (v ? 64 : 34)) + 'px';
      bar.querySelector('select').onchange = e => setScale(sd, +e.target.value);
      bar.querySelector('button').onclick = () => A.dimDelete();
      ['pointerdown', 'dblclick'].forEach(n => bar.addEventListener(n, e => e.stopPropagation()));
      gLayer.appendChild(bar);
    }
  }
  function setScale(d, s) { d.scale = s; lastScale = s; localStorage.setItem('sheets.dimscale', s); A.changed('guides'); A.commit(); render(); }
  function startMove(d, ev) {
    const a = gById(d.a), v = a.o === 'v', start = A.toMM(ev.clientX, ev.clientY), at0 = d.at; let moved = false;
    const mv = e => { const m = A.toMM(e.clientX, e.clientY), size = v ? A.doc.h : A.doc.w; if (!moved && Math.hypot(e.clientX - ev.clientX, e.clientY - ev.clientY) < 4) return; moved = true; d.at = Math.max(0, Math.min(size, at0 + (v ? m.y - start.y : m.x - start.x))); render(); };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); if (moved) { A.changed('guides'); A.commit(); } };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
  }
  /* ---- קווי מידה זמניים בזמן גרירת/מיקום קו עזר: מרחק לקו העזר הסמוך משני הצדדים (או לקצה הגיליון) ---- */
  const live = [];
  function place(el, v, lo, hi, at, text) {
    const V = A.view, k = A.PX * V.s, len = Math.max(1, (hi - lo) * k);
    el.style.display = 'block'; el.style.width = len + 'px'; el.style.height = '44px';
    if (v) { el.style.left = (V.x + lo * k) + 'px'; el.style.top = (V.y + at * k - 30) + 'px'; el.style.transform = ''; }
    else { el.style.left = (V.x + at * k - 30) + 'px'; el.style.top = (V.y + hi * k) + 'px'; el.style.transform = 'rotate(-90deg)'; el.style.transformOrigin = '0 0'; }
    el.querySelector('.dtx').textContent = text;
  }
  A.dimLive = (g, e) => {
    while (live.length < 2) { const el = document.createElement('div'); el.className = 'dim live'; el.style.pointerEvents = 'none'; el.innerHTML = '<i class="dl"></i><i class="dt s"></i><i class="dt e"></i><span class="dtx"></span>'; el.style.display = 'none'; gLayer.appendChild(el); live.push(el); }
    live.forEach(el => { el.style.display = 'none'; });
    if (!g || !e) return;
    const r = cv.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
    const v = g.o === 'v', size = v ? A.doc.w : A.doc.h, cross = v ? A.doc.h : A.doc.w, m = A.toMM(e.clientX, e.clientY), at = Math.max(4, Math.min(cross - 4, v ? m.y : m.x));
    const others = A.doc.guides.filter(x => x !== g && x.o === g.o).map(x => x.pos);
    const below = Math.max(...others.filter(p => p < g.pos), 0), above = Math.min(...others.filter(p => p > g.pos), size);
    [[below, g.pos], [g.pos, above]].forEach(([lo, hi], i) => { if (hi - lo > 0.05) place(live[i], v, lo, hi, at, fmtReal((hi - lo) * lastScale)); });
  };
  A.on('view', render); A.on('doc', render); A.on('gsync', render);
  render();
})();
