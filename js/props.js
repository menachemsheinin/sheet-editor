/* פאנל מאפיינים ופאנל שכבות */
(function () {
  const A = window.App, $ = id => document.getElementById(id);
  const box = $('objProps'), sheet = $('sheetInfo'), list = $('layers');
  let key = '';
  const MIN = 2;
  const U = () => A.UNITS[A.doc.unit];
  const num = mm => A.num(A.toUnit(mm), U().dec);
  const fu = v => A.fromUnit(v);

  const G = {   // קריאה
    x: it => num(it.x), y: it => num(it.y), w: it => num(it.w), h: it => num(it.h),
    cw: it => num(it.c.w), ch: it => num(it.c.h), rot: it => A.num(it.c.rot, 2),
    ox: it => num(it.c.cx - it.w / 2), oy: it => num(it.c.cy - it.h / 2),
    frot: it => A.num(it.rot || 0, 2), sw: it => A.num((it.stroke && it.stroke.w) || 0, 2), sc: it => (it.stroke && it.stroke.c) || '#000000',
    op: it => String(it.opacity == null ? 100 : it.opacity)
  };
  const S = {   // כתיבה
    x: (it, v) => { it.x = fu(v); }, y: (it, v) => { it.y = fu(v); },
    w: (it, v) => { it.w = Math.max(MIN, fu(v)); }, h: (it, v) => { it.h = Math.max(MIN, fu(v)); },
    cw: (it, v) => { const n = Math.max(.5, fu(v)); if (A.lockProp) it.c.h *= n / it.c.w; it.c.w = n; },
    ch: (it, v) => { const n = Math.max(.5, fu(v)); if (A.lockProp) it.c.w *= n / it.c.h; it.c.h = n; },
    rot: (it, v) => { it.c.rot = ((v % 360) + 360) % 360; }, frot: (it, v) => { it.rot = ((v % 360) + 360) % 360; },
    ox: (it, v) => { it.c.cx = it.w / 2 + fu(v); }, oy: (it, v) => { it.c.cy = it.h / 2 + fu(v); },
    sw: (it, v) => { it.stroke = it.stroke || { w: 0, c: '#000000' }; it.stroke.w = Math.max(0, v); },
    sc: (it, v) => { it.stroke = it.stroke || { w: 0, c: '#000000' }; it.stroke.c = v; },
    op: (it, v) => { it.opacity = Math.min(100, Math.max(0, v)); }
  };
  const BGS = [[null, 'שקוף'], ['#ffffff', 'לבן'], ['#d9d9d9', 'אפור'], ['#111111', 'שחור']];

  const inp = (k, w) => `<input data-k="${k}" type="number" step="any"${w ? ` style="${w}"` : ''}>`;
  function build(it) {
    if (it.type !== 'text' && it.type !== 'shape') return build0(it);
    const isShape = it.type === 'shape', line = isShape && A.isLineKind && A.isLineKind(it.kind);
    let h = build0(it, 'frame').replace(/<div class="tabs">[\s\S]*?<\/div><\/div><div class="pbody">/, '<div class="pbody" style="padding-top:0"><div class="sub">' + (isShape ? 'מיקום, מילוי וקו' : 'תיבה ורקע') + '</div>').replace(/<div class="row"><label>צורה<\/label>[\s\S]*?<\/div><\/div>/, '').replace(/<div class="note">[\s\S]*?<\/div><\/div>$/, '</div>');
    if (isShape) h = h.replace('<label>רקע</label>', '<label>מילוי</label>');
    if (line && it.kind !== 'path') h = h.replace(/<div class="row"><label>מילוי<\/label>[\s\S]*?<\/div><\/div>/, '');
    return (isShape ? A.shapePanelHtml(it) : A.textPanelHtml(it)) + h;
  }
  function build0(it, forceMode) {
    const u = U().label;
    if ((forceMode || A.mode) === 'frame') {
      return `<div class="tabs"><div class="on" data-tab="frame">▢ מסגרת</div><div data-tab="content">▣ תוכן</div></div><div class="pbody">
      <div class="row"><label>X</label>${inp('x')}<span class="u">${u}</span><label class="s">Y</label>${inp('y')}<span class="u">${u}</span></div>
      <div class="row"><label>רוחב</label>${inp('w')}<span class="u">${u}</span><label class="s">גובה</label>${inp('h')}<span class="u">${u}</span></div>
      <div class="row"><label>סיבוב</label>${inp('frot')}<span class="u">°</span><button class="mini" data-act="frotL" title="סיבוב המסגרת 90° נגד כיוון השעון">↺ 90°</button><button class="mini" data-act="frotR" title="סיבוב המסגרת 90° עם כיוון השעון">↻ 90°</button></div>
      <div class="row"><label>צורה</label><div class="seg" id="shapeSeg"><button data-shape="rect">▭ מלבן</button><button data-shape="ellipse">◯ אליפסה</button></div></div>
      <div class="row"><label>רקע</label><div class="colors" id="bgSw">${BGS.map(b => `<i data-bg="${b[0] || ''}" title="${b[1]}" style="background:${b[0] || 'repeating-conic-gradient(#999 0 25%,#ddd 0 50%) 0 0/10px 10px'}"></i>`).join('')}<input type="color" data-k="bgc" title="צבע מותאם"></div></div>
      <div class="row"><label>קו</label>${inp('sw')}<span class="u">pt</span><input type="color" data-k="sc" style="flex:none;width:34px;padding:0;border:0;background:none"></div>
      <div class="row"><label>סגנון קו</label><button class="ddbtn" id="lsDD"></button><button class="mini" id="lsEditBtn" title="יצירה ועריכת סגנונות קו">עריכה…</button></div>
      <div class="note">גרירת ידית של המסגרת <b>חותכת</b> את התמונה בלי לעוות אותה. <b>Shift</b> בפינה שומר יחס. הידית העגולה מעל המסגרת מסובבת אותה (<b>Shift</b> = קפיצות של 15°). לחיצה כפולה או העיגול במרכז – לעריכת התוכן.</div></div>`;
    }
    return `<div class="tabs"><div data-tab="frame">▢ מסגרת</div><div class="on amber" data-tab="content">▣ תוכן</div></div><div class="pbody">
      ${it.type === 'pdf' && A.pdfPanelHtml ? A.pdfPanelHtml(it) : ''}
      <div class="row"><label>רוחב</label>${inp('cw')}<span class="u">${u}</span><label class="s">גובה</label>${inp('ch')}<span class="u">${u}</span></div>
      <div class="row"><label></label><label class="chk"><input type="checkbox" id="lockP"> שמירת יחס (מומלץ)</label></div>
      <div class="row"><label title="יחסית למסגרת">סיבוב</label>${inp('rot')}<span class="u">°</span><button class="mini" data-act="rotL" title="סיבוב 90° נגד כיוון השעון">↺ 90°</button><button class="mini" data-act="rotR" title="סיבוב 90° עם כיוון השעון">↻ 90°</button></div>
      <div class="row"><label>היסט X</label>${inp('ox')}<span class="u">${u}</span><label class="s">Y</label>${inp('oy')}<span class="u">${u}</span></div>
      <div class="btnrow"><button data-act="fill" title="מיישר את זווית התוכן למסגרת ומכסה אותה כולה">מלא מסגרת</button><button data-act="fit" title="מיישר את זווית התוכן למסגרת ומתאים את כולו בתוכה">התאם למסגרת</button><button data-act="center">מרכז</button><button data-act="f2c">מסגרת לפי תוכן</button></div>
      <div class="kv"><span>רזולוציה אפקטיבית</span><b id="dpi"></b></div>
      <div class="note"><b>פינה</b> – שינוי גודל תוך שמירת יחס. <b>אמצע צלע</b> – מתיחה חופשית בכיוון אחד (משנה פרופורציות). <b>Shift</b> הופך את ההתנהגות. הידית העגולה מעל התוכן מסובבת אותו.</div></div>`;
  }

  const multi = $('multiProps');
  function refresh() {
    const it = A.item(), many = !it && A.selIds.length > 0;
    sheet.style.display = (!it && !many) ? 'block' : 'none';
    box.style.display = it ? 'block' : 'none';
    multi.style.display = many ? 'block' : 'none';
    const g = A.selGroup && A.doc.groups.find(x => x.id === A.selGroup);
    $('propHead').textContent = it ? 'מאפיינים – ' + it.name : many ? (g ? 'קבוצה – ' + g.name : 'בחירה מרובה') : 'גיליון';
    if (many) { multi.innerHTML = multiHtml(); const n = $('grpName'); if (n && g) n.value = g.name; }
    if (!it) { key = ''; return; }
    const k = it.id + '|' + A.mode + '|' + A.doc.unit;
    if (k !== key) {
      key = k; box.innerHTML = build(it) + ((it.type === 'image' || it.type === 'pdf') && A.imgEdHtml ? A.imgEdHtml(it) : '') + A.alignHtml(true);
      if ((it.type === 'image' || it.type === 'pdf') && A.imgEdBind) A.imgEdBind(box, it);
      if (it.type === 'pdf' && A.pdfPanelBind) A.pdfPanelBind(box, it);
      if (it.type === 'text' && A.textPanelBind) A.textPanelBind(box, it);
      if (it.type === 'shape' && A.shapePanelBind) A.shapePanelBind(box, it);
      const dd = $('lsDD');
      if (dd) {
        A.dropdown(dd, { items: A.lineStyleItems, get: () => (A.item().stroke && A.item().stroke.style) || 'solid', set: v => { const i = A.item(); i.stroke = i.stroke || { w: 0, c: '#000000' }; i.stroke.style = v; if (!(i.stroke.w > 0)) i.stroke.w = 1; A.touch(true); soft(i); } });
        $('lsEditBtn').onclick = () => A.openLineStyles((A.item().stroke && A.item().stroke.style) || 'solid');
      }
    }
    soft(it);
  }
  function soft(it) {   // עדכון ערכים בלי לבנות מחדש
    box.querySelectorAll('[data-k]').forEach(el => {
      if (el === document.activeElement) return;
      const g = G[el.dataset.k]; if (g) el.value = g(it);
      if (el.dataset.k === 'bgc') el.value = /^#[0-9a-f]{6}$/i.test(it.bg || '') ? it.bg : '#ffffff';
    });
    box.querySelectorAll('[data-shape]').forEach(b => b.classList.toggle('on', (it.shape || 'rect') === b.dataset.shape));
    box.querySelectorAll('[data-bg]').forEach(i => i.classList.toggle('on', (it.bg || '') === i.dataset.bg));
    const lp = $('lockP'); if (lp) lp.checked = A.lockProp;
    const d = $('dpi');
    if (d) {
      const m = A.assets.meta[it.asset];
      if (it.type === 'pdf') { d.textContent = 'וקטורי – נרנדר לפי הגודל'; d.style.color = '#7bd88f'; }
      else if (m) { const dpi = Math.round(Math.min(m.w / (it.c.w / 25.4), m.h / (it.c.h / 25.4))); d.textContent = dpi + ' dpi'; d.style.color = dpi < 150 ? '#ff7a7a' : dpi < 250 ? '#f0a030' : '#7bd88f'; }
      else d.textContent = '—';
    }
    const dd = $('lsDD'); if (dd) { const cur = (it.stroke && it.stroke.style) || 'solid'; const st = A.styleById(cur); dd.querySelector('.ddcur').innerHTML = `<span class="lsrow">${A.stylePreview(st)}<span>${st.name}</span></span>`; }
    if (it.type === 'pdf' && A.pdfPanelSoft) A.pdfPanelSoft(box, it);
    if (A.imgEdSoft) A.imgEdSoft(box, it);
    if (it.type === 'text' && A.textPanelSoft) A.textPanelSoft(box, it);
    if (it.type === 'shape' && A.shapePanelSoft) A.shapePanelSoft(box, it);
    const lk = A.isLocked(it);
    box.querySelectorAll('input,button').forEach(el => { el.disabled = lk; });
    ['lyBlend', 'lyOpR', 'lyOp'].forEach(id => { $(id).disabled = lk; });
    blendDD.refresh(); if (document.activeElement !== $('lyOp')) $('lyOp').value = G.op(it); $('lyOpR').value = G.op(it);
  }

  box.addEventListener('change', e => {
    const el = e.target, it = A.item(); if (!it || !el.dataset.k) return;
    const k = el.dataset.k;
    if (k === 'bgc') { it.bg = el.value; }
    else if (k === 'sc') S.sc(it, el.value);
    else { const v = parseFloat(el.value); if (isNaN(v)) { soft(it); return; } S[k](it, v); }
    A.touch(true); soft(it);
  });
  box.addEventListener('input', e => {   // צבע: עדכון חי תוך כדי בחירה
    const el = e.target, it = A.item(); if (!it || el.type !== 'color') return;
    if (el.dataset.k === 'bgc') it.bg = el.value; else if (el.dataset.k === 'sc') S.sc(it, el.value); else return;
    if (el.dataset.k === 'sc' && !(it.stroke.w > 0)) it.stroke.w = 1;
    A.touch(false);
  });
  box.addEventListener('click', e => {
    const it = A.item(); if (!it) return;
    const t = e.target.closest('[data-tab]'); if (t) { A.setMode(t.dataset.tab); return; }
    const sh = e.target.closest('[data-shape]'); if (sh) { it.shape = sh.dataset.shape; A.touch(true); soft(it); return; }
    const bg = e.target.closest('[data-bg]'); if (bg) { it.bg = bg.dataset.bg || null; A.touch(true); soft(it); return; }
    const a = e.target.closest('[data-act]'); if (!a) return;
    ({ fill: A.ops.fill, fit: A.ops.fit, center: A.ops.center, f2c: A.ops.frameToContent, rotL: () => A.ops.rotate(-90), rotR: () => A.ops.rotate(90), frotL: () => A.ops.rotateFrame(-90), frotR: () => A.ops.rotateFrame(90) })[a.dataset.act]();
  });
  box.addEventListener('input', e => { if (e.target.id === 'lockP') A.lockProp = e.target.checked; });
  box.addEventListener('change', e => { if (e.target.id === 'lockP') A.lockProp = e.target.checked; });

  const blendDD = A.dropdown($('lyBlend'), {
    items: () => A.BLENDS.map(b => ({ v: b.v, label: b.label, en: b.en, desc: b.desc })),
    get: () => (A.item() && A.item().blend) || 'normal',
    set: v => { const it = A.item(); if (it) { it.blend = v; A.touch(true); } },
    hint: 'העבירו את העכבר מעל אפשרות להסבר על אופן המיזוג'
  });
  const setOp = (v, commit) => { const it = A.item(); if (!it || isNaN(v)) return; S.op(it, v); A.touch(commit); $('lyOpR').value = G.op(it); if (document.activeElement !== $('lyOp')) $('lyOp').value = G.op(it); };
  $('lyOpR').oninput = () => setOp(parseFloat($('lyOpR').value), false);
  $('lyOpR').onchange = () => A.commit();
  $('lyOp').oninput = () => setOp(parseFloat($('lyOp').value), false);
  $('lyOp').onchange = () => { setOp(parseFloat($('lyOp').value), true); if (A.item()) $('lyOp').value = G.op(A.item()); };
  $('lyUp').onclick = () => A.ops.z(1); $('lyDown').onclick = () => A.ops.z(-1);
  $('lyDup').onclick = () => A.ops.dup(); $('lyDel').onclick = () => A.ops.remove();
  $('lyGroup').onclick = () => A.ops.group(); $('lyUngroup').onclick = () => A.ops.ungroup(); $('lyLock').onclick = () => A.ops.lockToggle();

  /* ---------- בחירה מרובה / קבוצה ---------- */
  function multiHtml() {
    const its = A.selItems(), g = A.selGroup && A.doc.groups.find(x => x.id === A.selGroup);
    const locked = its.length && its.every(A.isLocked);
    return `<div class="pbody">
      ${g ? `<div class="row"><label>שם</label><input id="grpName" type="text" class="txt" value=""></div>` : ''}
      <div class="kv"><span>${g ? 'אובייקטים בקבוצה' : 'נבחרו'}</span><b>${its.length}</b></div>
      <div class="btnrow">
        ${g ? '<button data-ma="ungroup">פירוק קבוצה</button>' : '<button data-ma="group">קיבוץ</button>'}
        <button data-ma="lock">${locked ? 'ביטול נעילה' : 'נעילה'}</button>
        <button data-ma="dup">שכפול</button><button data-ma="del">מחיקה</button>
      </div>
      ${A.alignHtml(false)}
      <div class="note">${g ? 'לחיצה על אובייקט בקבוצה בוחרת את כל הקבוצה. <b>Ctrl+לחיצה</b> או לחיצה כפולה בוחרות אובייקט בודד בתוך הקבוצה.' : '<b>Shift+לחיצה</b> מוסיפה/מסירה מהבחירה. אפשר גם לגרור מסגרת בחירה על רקע ריק.'}</div></div>`;
  }
  multi.addEventListener('click', e => {
    const b = e.target.closest('[data-ma]'); if (!b) return;
    ({ group: A.ops.group, ungroup: A.ops.ungroup, lock: A.ops.lockToggle, dup: A.ops.dup, del: A.ops.remove })[b.dataset.ma]();
  });
  multi.addEventListener('change', e => {
    if (e.target.id === 'grpName' && A.selGroup) { const g = A.doc.groups.find(x => x.id === A.selGroup); if (g) { g.name = e.target.value || g.name; A.changed('struct'); A.commit(); } }
  });

  A.on('sel', () => refresh());
  A.on('item', () => { const it = A.item(); if (it) soft(it); });
  A.on('doc', () => refresh());
  A.refreshPanels = () => refresh();
})();
