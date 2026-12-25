/* ממשק: תפריטים, כלים, חלון גודל עמוד, פאנלים, סרגל מצב, קיצורי מקלדת */
(function () {
  const A = window.App;
  const $ = id => document.getElementById(id);

  /* ---------- כלים ---------- */
  const ARROW = '<svg width="18" height="18" viewBox="0 0 18 18"><path d="M4 2l10 7.2-4.4.9 2.7 4.9-2 1.1-2.7-4.9L4.3 14.6z" fill="currentColor" stroke="currentColor" stroke-width=".6" stroke-linejoin="round"/></svg>';
  const TXT = '<svg width="18" height="18" viewBox="0 0 18 18"><path d="M3 3.5h12M9 3.5v11M6.5 14.5h5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
  const TOOLS = [['select', ARROW, 'בחירה (V)', 'v'], ['text', TXT, 'טקסט (T)', 't']];
  const tb = $('tools');
  function setTool(n) {
    A.tool = n; A.emit('tool', n); $('canvas').classList.toggle('tool-text', n === 'text'); $('btnAddText').classList.toggle('on', n === 'text'); $('canvas').classList.toggle('tool-shape', n === 'shape'); $('btnShapes').classList.toggle('on', n === 'shape');
    tb.querySelectorAll('.tool').forEach(x => x.classList.toggle('on', x.dataset.t === n));
  }
  A.setTool = setTool;
  TOOLS.forEach(t => {
    const d = document.createElement('div');
    d.className = 'tool'; d.innerHTML = t[1]; d.dataset.tip = t[2]; d.dataset.t = t[0];
    d.onclick = () => setTool(t[0]);
    tb.appendChild(d);
  });

  $('btnExport').onclick = () => A.openExport();
  /* ---------- תפריטים ---------- */
  const doc = () => A.doc;
  const MENUS = {
    file: [
      { l: 'פתיחת קובץ עבודה…', k: 'Ctrl+O', fn: () => A.openFilePicker() },
      { l: 'שמירה', k: 'Ctrl+S', fn: () => A.saveFile(false) },
      { l: 'שמירה בשם…', k: 'Ctrl+Shift+S', fn: () => A.saveFile(true) },
      { sep: 1 },
      { l: 'הוספת תמונה…', k: 'Ctrl+I', fn: () => A.pickImages() },
      { l: 'גודל עמוד…', fn: () => openPage() },
      { sep: 1 },
      { l: 'הקטנת גודל הקובץ…', fn: () => A.openCompress() },
      { l: 'הוספת גיליון', k: 'Ctrl+Alt+N', fn: () => A.addSheet() },
      { l: 'סקירת גיליונות', k: 'Ctrl+Alt+O', fn: () => A.openOverview() },
      { l: 'תצוגת הגשה בתלת־מימד', k: 'Ctrl+Alt+3', fn: () => A.openShow3d() },
      { l: 'איפוס הגיליון הנוכחי', fn: () => { if (confirm('לאפס את הגיליון הנוכחי ולמחוק את קווי העזר?')) A.resetDoc(); } },
      { l: 'ייצוא…', k: 'Ctrl+E', fn: () => A.openExport() }
    ],
    edit: [
      { l: 'ביטול', k: 'Ctrl+Z', fn: () => A.undo() },
      { l: 'ביצוע חוזר', k: 'Ctrl+Y', fn: () => A.redo() },
      { sep: 1 },
      { l: 'בחר הכל', k: 'Ctrl+A', fn: () => A.ops.selectAll() },
      { sep: 1 },
      { l: 'קיבוץ', k: 'Ctrl+G', fn: () => A.ops.group() },
      { l: 'פירוק קבוצה', k: 'Ctrl+Shift+G', fn: () => A.ops.ungroup() },
      { l: 'נעילה / ביטול נעילה', fn: () => A.ops.lockToggle() },
      { sep: 1 },
      { l: 'איחוד נבחרים לתמונה אחת…', fn: () => A.openMerge() },
      { l: 'שיטוח עריכות התמונה (צבע, ציור, מחיקה)', fn: () => A.flattenSel() },
      { sep: 1 },
      { l: 'העתקה', k: 'Ctrl+C', fn: () => A.ops.copy(false) },
      { l: 'גזירה', k: 'Ctrl+X', fn: () => A.ops.copy(true) },
      { l: 'הדבקה', k: 'Ctrl+V', fn: () => A.ops.paste() },
      { l: 'שכפול', k: 'Ctrl+D', fn: () => A.ops.dup() },
      { l: 'מחיקה', k: 'Delete', fn: () => A.ops.remove() },
      { sep: 1 },
      { l: 'סיבוב המסגרת 90°', fn: () => A.ops.rotateFrame(90) },
      { l: 'מלא מסגרת', fn: () => A.ops.fill() },
      { l: 'התאם תוכן למסגרת', fn: () => A.ops.fit() },
      { l: 'מסגרת לפי תוכן', fn: () => A.ops.frameToContent() }
    ],
    help: [
      { l: () => 'גרסה ' + (A.VERSION || ''), fn: () => { } },
      { sep: 1 },
      { l: 'מדריך למשתמש', fn: () => window.open('guide.html', '_blank') },
      { l: 'קיצורי מקלדת', fn: () => window.open('guide.html#keys', '_blank') },
      { l: 'אודות, קרדיטים ורישיונות', fn: () => window.open('guide.html#about', '_blank') }
    ],
    view: [
      { l: 'התאם לחלון', k: 'Ctrl+0', fn: () => A.fit() },
      { l: '100%', k: 'Ctrl+1', fn: () => A.zoomCenter(1) },
      { l: 'הגדל', k: 'Ctrl++', fn: () => A.zoomBy(1.4) },
      { l: 'הקטן', k: 'Ctrl+-', fn: () => A.zoomBy(1 / 1.4) },
      { sep: 1 },
      { l: () => (doc().showMargin ? '✓ ' : '') + 'שוליים', fn: () => { doc().showMargin = !doc().showMargin; A.changed('margin'); } },
      { l: () => (doc().showGuides ? '✓ ' : '') + 'קווי עזר', fn: () => { doc().showGuides = !doc().showGuides; A.changed('guides'); } },
      { l: 'נקה את כל קווי העזר', fn: () => A.clearGuides() }
    ]
  };
  let openMenu = null;
  function closeMenu() { if (openMenu) { openMenu.el.remove(); openMenu.tab.classList.remove('open'); openMenu = null; } }
  document.querySelectorAll('[data-menu]').forEach(tab => {
    tab.addEventListener('click', e => {
      e.stopPropagation();
      const same = openMenu && openMenu.tab === tab;
      closeMenu(); if (same) return;
      const m = document.createElement('div'); m.className = 'menu';
      MENUS[tab.dataset.menu].forEach(it => {
        if (it.sep) { m.insertAdjacentHTML('beforeend', '<div class="msep"></div>'); return; }
        const d = document.createElement('div'); d.className = 'mi' + (it.dis ? ' dis' : '');
        d.innerHTML = `<span>${typeof it.l === 'function' ? it.l() : it.l}</span><span class="k">${it.k || ''}</span>`;
        d.onclick = () => { closeMenu(); it.fn && it.fn(); };
        m.appendChild(d);
      });
      const r = tab.getBoundingClientRect();
      m.style.top = r.bottom + 2 + 'px'; m.style.right = (innerWidth - r.right) + 'px';
      document.body.appendChild(m); tab.classList.add('open');
      openMenu = { el: m, tab };
    });
  });
  addEventListener('click', closeMenu);

  /* ---------- חלון גודל עמוד ---------- */
  let snap = null, work = null;
  const cards = $('cards');
  function buildCards() {
    cards.innerHTML = '';
    Object.entries(A.PAPER).forEach(([n, [pw, ph]]) => {
      const c = document.createElement('div'); c.className = 'card'; c.dataset.p = n;
      const s = 34 / Math.max(pw, ph);
      c.innerHTML = `<div class="pg" style="width:${pw * s}px;height:${ph * s}px"></div><b>${n}</b><small>${pw}×${ph}</small>`;
      c.onclick = () => { const l = work.w >= work.h; const [a, b] = A.PAPER[n]; work.paper = n; work.w = l ? b : a; work.h = l ? a : b; applyWork(true); };
      cards.appendChild(c);
    });
    const c = document.createElement('div'); c.className = 'card'; c.dataset.p = 'custom';
    c.innerHTML = '<div class="pg" style="width:26px;height:18px;border-style:dashed"></div><b>מותאם</b><small>הזנה ידנית</small>';
    c.onclick = () => { work.paper = 'custom'; applyWork(true); $('pw').focus(); };
    cards.appendChild(c);
  }
  const BGS = ['#ffffff', '#f4f1ea', '#e3e3e3', '#2a2a2a'];
  function buildBgs() {
    const box = $('bgs'); box.innerHTML = '';
    BGS.forEach(c => { const i = document.createElement('i'); i.style.background = c; i.dataset.c = c; i.onclick = () => { work.bg = c; applyWork(true); }; box.appendChild(i); });
    const inp = document.createElement('input'); inp.type = 'color'; inp.id = 'bgc'; inp.title = 'צבע מותאם';
    inp.oninput = () => { work.bg = inp.value; applyWork(true); };
    box.appendChild(inp);
  }
  function fillDialog() {
    const u = A.UNITS[work.unit];
    const toU = mm => A.num(mm / u.f, u.dec);
    $('pw').value = toU(work.w); $('ph').value = toU(work.h); $('pm').value = toU(work.margin);
    $('unit').value = work.unit;
    document.querySelectorAll('[data-unit]').forEach(x => x.textContent = u.label);
    cards.querySelectorAll('.card').forEach(c => c.classList.toggle('on', c.dataset.p === work.paper));
    $('ori').querySelectorAll('button').forEach(b => b.classList.toggle('on', (b.dataset.o === 'l') === (work.w >= work.h)));
    $('bgs').querySelectorAll('i').forEach(i => i.classList.toggle('on', i.dataset.c === work.bg));
    $('bgc').value = /^#[0-9a-f]{6}$/i.test(work.bg) ? work.bg : '#ffffff';
  }
  function applyWork(refill) { // תצוגה חיה
    const pageChanged = work.w !== A.doc.w || work.h !== A.doc.h;
    Object.assign(A.doc, { paper: work.paper, w: work.w, h: work.h, unit: work.unit, margin: work.margin, bg: work.bg });
    A.changed(pageChanged ? 'page' : 'style');
    if (refill) fillDialog();
  }
  function openPage() { snap = JSON.parse(JSON.stringify(A.doc)); work = { ...A.doc }; fillDialog(); $('mPage').classList.add('open'); }
  function closePage(ok) {
    $('mPage').classList.remove('open');
    if (!ok && snap) { const pc = snap.w !== A.doc.w || snap.h !== A.doc.h; Object.assign(A.doc, snap); A.changed(pc ? 'page' : 'style'); }
    if (ok) A.commit();
    snap = null;
  }
  $('pw').oninput = () => { const v = +$('pw').value; if (v > 0) { work.w = A.fromUnit(v); work.paper = 'custom'; applyWork(false); fillDialogSoft(); } };
  $('ph').oninput = () => { const v = +$('ph').value; if (v > 0) { work.h = A.fromUnit(v); work.paper = 'custom'; applyWork(false); fillDialogSoft(); } };
  $('pm').oninput = () => { const v = +$('pm').value; if (v >= 0) { work.margin = A.fromUnit(v); applyWork(false); } };
  function fillDialogSoft() {   // בלי לדרוס את השדה שמקלידים בו
    cards.querySelectorAll('.card').forEach(c => c.classList.toggle('on', c.dataset.p === work.paper));
    $('ori').querySelectorAll('button').forEach(b => b.classList.toggle('on', (b.dataset.o === 'l') === (work.w >= work.h)));
  }
  $('unit').onchange = () => { work.unit = $('unit').value; applyWork(true); };
  $('ori').querySelectorAll('button').forEach(b => b.onclick = () => {
    const land = b.dataset.o === 'l';
    if ((work.w >= work.h) !== land) { [work.w, work.h] = [work.h, work.w]; applyWork(true); }
  });
  $('mOk').onclick = () => closePage(true);
  $('mCancel').onclick = $('mClose').onclick = () => closePage(false);
  $('mPage').addEventListener('mousedown', e => { if (e.target === $('mPage')) closePage(false); });
  $('btnPage').onclick = $('btnPage2').onclick = openPage;
  buildCards(); buildBgs();

  /* ---------- סרגל אפשרויות, פאנלים, סטטוס ---------- */
  function refreshInfo() {
    const d = A.doc;
    $('pgLbl').textContent = A.paperLabel();
    $('pgInfo').innerHTML = `<b>${A.fmt(d.w)} × ${A.fmt(d.h)}</b>`;
    $('pSize').textContent = `${A.paperLabel()} · ${A.num(A.toUnit(d.w), 2)}×${A.num(A.toUnit(d.h), 2)}`;
    $('pOri').textContent = d.w >= d.h ? 'לרוחב' : 'לאורך';
    $('pMargin').textContent = A.fmt(d.margin);
    $('pUnit').textContent = A.UNITS[d.unit].label;
    $('stSize').textContent = `${A.paperLabel()} · ${A.num(d.w, 1)}×${A.num(d.h, 1)} מ״מ`;
    $('corner').textContent = ({ mm: 'mm', cm: 'cm', in: 'in' })[d.unit];
    $('optSnap').checked = d.snap !== false; $('optMargin').checked = d.showMargin; $('optGuides').checked = d.showGuides;
  }
  $('optSnap').onchange = e => { A.doc.snap = e.target.checked; A.changed('snap'); A.commit(); };
  $('optMargin').onchange = e => { A.doc.showMargin = e.target.checked; A.changed('margin'); };
  $('optGuides').onchange = e => { A.doc.showGuides = e.target.checked; A.changed('guides'); };
  A.on('doc', refreshInfo);

  const zr = $('zoom');
  A.on('view', () => { zr.value = A.zoomToSlider(A.view.s); $('zv').textContent = Math.round(A.view.s * 100) + '%'; });
  zr.oninput = () => A.zoomCenter(A.sliderToZoom(+zr.value));
  $('zv').ondblclick = () => A.zoomCenter(1);
  $('btnFit').onclick = () => A.fit();
  A.on('cursor', m => {
    $('stPos').textContent = m ? `${A.num(A.toUnit(m.x), 2)} , ${A.num(A.toUnit(m.y), 2)} ${A.UNITS[A.doc.unit].label}` : '— , —';
  });

  /* ---------- כפתורי סרגל האפשרויות ---------- */
  $('btnAddImg').onclick = () => A.pickImages();
  $('btnShapes').onclick = () => A.openShapes($('btnShapes'));
  $('btnAddText').onclick = () => { setTool(A.tool === 'text' ? 'select' : 'text'); if (A.tool === 'text') A.toast('לחצו או גררו על הגיליון ליצירת תיבת טקסט (Esc – חזרה לבחירה)'); };
  document.querySelectorAll('#modeSeg button').forEach(b => b.onclick = () => A.setMode(b.dataset.m));
  A.on('sel', () => {
    $('modeSeg').style.display = (A.sel && A.item() && A.item().type !== 'text' && A.item().type !== 'shape') ? 'flex' : 'none';
    document.querySelectorAll('#modeSeg button').forEach(b => b.classList.toggle('on', b.dataset.m === A.mode));
  });

  /* ---------- קיצורי מקלדת ---------- */
  addEventListener('keydown', e => {
    // קיצורים לפי המקש הפיזי (e.code) כדי שיעבדו גם במקלדת עברית
    if (e.target.isContentEditable) return;
    if (e.target.matches?.('input[type=number],input[type=text],textarea')) { if (e.key === 'Escape') { if (snap) closePage(false); e.target.blur(); } return; }
    if (e.target.matches?.('select')) return;
    const c = e.ctrlKey || e.metaKey, code = e.code;
    if (c && code === 'KeyZ') { e.preventDefault(); e.shiftKey ? A.redo() : A.undo(); return; }
    if (c && code === 'KeyY') { e.preventDefault(); A.redo(); return; }
    if (c && code === 'KeyG') { e.preventDefault(); e.shiftKey ? A.ops.ungroup() : A.ops.group(); return; }
    if (c && code === 'KeyA') { e.preventDefault(); A.ops.selectAll(); return; }
    if (c && code === 'KeyC' && !String(getSelection()).length) { A.copyPending = A.ops.copy(false); return; }
    if (c && code === 'KeyX' && !String(getSelection()).length) { A.copyPending = A.ops.copy(true); return; }
    if (c && code === 'KeyV' && A.clip) { /* ההדבקה עצמה באירוע paste */ }
    if (c && code === 'KeyD') { e.preventDefault(); A.ops.dup(); return; }
    if (c && code === 'KeyE') { e.preventDefault(); A.openExport(); return; }
    if (c && code === 'KeyS') { e.preventDefault(); A.saveFile(e.shiftKey); return; }
    if (c && code === 'KeyO') { e.preventDefault(); A.openFilePicker(); return; }
    if (c && code === 'KeyI') { e.preventDefault(); A.pickImages(); return; }
    if (c && (code === 'Digit0' || code === 'Numpad0')) { e.preventDefault(); A.fit(); return; }
    if (c && (code === 'Digit1' || code === 'Numpad1')) { e.preventDefault(); A.zoomCenter(1); return; }
    if (c && (code === 'Equal' || code === 'NumpadAdd')) { e.preventDefault(); A.zoomBy(1.4); return; }
    if (c && (code === 'Minus' || code === 'NumpadSubtract')) { e.preventDefault(); A.zoomBy(1 / 1.4); return; }
    if (c) return;
    if ((e.key === 'Delete' || e.key === 'Backspace') && A.selDim && A.dimDelete()) { e.preventDefault(); return; }
    if ((e.key === 'Delete' || e.key === 'Backspace') && A.selVertex && A.pathDelVertex && A.pathDelVertex()) { e.preventDefault(); return; }
    if (e.key === 'Delete' || e.key === 'Backspace') { if (A.selIds.length) { e.preventDefault(); A.ops.remove(); } return; }
    if (e.code === 'KeyT' && !e.altKey && !e.shiftKey) { e.preventDefault(); $('btnAddText').click(); return; }
    if (e.key === 'Enter' && A.sel) { e.preventDefault(); if (A.item() && A.item().type === 'text') A.textEdit(A.item()); else A.toggleMode(); return; }
    if (e.key === 'Escape') { if (A.tool !== 'select') { setTool('select'); return; } if (A.sel && A.mode === 'content') A.setMode('frame'); else A.select(null); return; }
    if (A.selIds.length && e.key.startsWith('Arrow')) {
      e.preventDefault(); const st = e.shiftKey ? 10 : 1;
      A.ops.nudge(e.key === 'ArrowLeft' ? -st : e.key === 'ArrowRight' ? st : 0, e.key === 'ArrowUp' ? -st : e.key === 'ArrowDown' ? st : 0); return;
    }
    if (!e.altKey) { const t = TOOLS.find(t => t[3] === (code.startsWith('Key') ? code.slice(3).toLowerCase() : '')); if (t) setTool(t[0]); }
  });

  /* ---------- אתחול ---------- */
  refreshInfo(); setTool('select');
  A.ready.then(() => {
    A.init(); A.syncItems(); A.initHistory(); A.refreshPanels(); A.emit('view');
  });
})();
