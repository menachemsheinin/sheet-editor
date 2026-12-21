/* דגימת סגנון עיצוב (כמו "מברשת עיצוב"): דוגמים סגנון מאלמנט ומחילים אותו על אלמנטים אחרים.
   לחיצה על הכפתור כשיש אלמנט נבחר – דוגמת אותו; ואז לחיצה על אלמנט (על הלוח או בשורת שכבה) מחילה עליו את הסגנון.
   לחיצה כפולה על הכפתור (או Shift בעת ההחלה) – נשאר פעיל להחלה על כמה אלמנטים. Esc – ביטול. */
(function () {
  const A = window.App, cv = document.getElementById('canvas'), btn = document.getElementById('btnFmt');
  if (!btn) return;
  const cl = o => o == null ? o : JSON.parse(JSON.stringify(o));
  const TEXTK = ['font', 'size', 'bold', 'italic', 'underline', 'color', 'align', 'dir', 'lh', 'ls'];
  const isImg = it => it.type === 'image' || it.type === 'pdf';
  const isLine = it => it.type === 'shape' && A.isLineKind && A.isLineKind(it.kind) && !(it.kind === 'path' && it.closed);   // קו פתוח (אין לו מילוי)
  let st = null;   // { src, style, sticky, phase }

  const snap = it => ({
    type: it.type, line: isLine(it), opacity: it.opacity, blend: it.blend, bg: it.bg, stroke: cl(it.stroke), shape: it.shape, ar: cl(it.ar),
    text: it.type === 'text' ? Object.fromEntries(TEXTK.map(k => [k, it[k]])) : null,
    fx: isImg(it) ? cl(it.fx) : undefined, pstyle: it.type === 'pdf' ? cl(it.pstyle) : undefined
  });
  function apply(t, s) {
    if (A.isLocked(t)) return false;
    t.opacity = s.opacity; t.blend = s.blend;
    const tl = isLine(t);
    if (s.stroke && !(tl && !(s.stroke.w > 0))) t.stroke = cl(s.stroke);
    if (!tl && !s.line) t.bg = s.bg;
    if (tl && s.line && s.ar) t.ar = cl(s.ar);
    if ((t.type === 'text' || isImg(t)) && (s.type === 'text' || s.type === 'image' || s.type === 'pdf') && s.shape) t.shape = s.shape;
    if (t.type === 'text' && s.text) { TEXTK.forEach(k => { if (s.text[k] !== undefined) t[k] = s.text[k]; }); if (A.textStrip) A.textStrip(t, ['b', 'i', 'u', 'c', 'f']); }
    if (isImg(t) && s.type !== 'text' && s.type !== 'shape') {
      const fx = cl(s.fx); if (fx) delete fx.mask; t.fx = fx || undefined; if (!t.fx) delete t.fx;
      if (t.type === 'pdf' && s.type === 'pdf' && s.pstyle) t.pstyle = cl(s.pstyle);
    }
    return true;
  }
  function applyTo(items, keep) {
    let n = 0; const ids = [];
    items.forEach(t => { if (apply(t, st.style)) { n++; ids.push(t.id); } });
    if (!n) { A.toast('האלמנט נעול – לא ניתן להחיל עליו סגנון'); return; }
    A.changed('struct'); A.syncItems(); if (ids.length === 1) A.select(ids[0], 'frame'); else A.selectIds(ids, null);
    A.touch && A.touch(false); A.commit();
    if (!keep && !st.sticky) cancel();
  }
  function sample(it) { st = { src: it.id, style: snap(it), sticky: st ? st.sticky : false, phase: 'apply' }; ui(); A.toast('הסגנון נדגם – לחצו על אלמנטים אחד אחרי השני להחלה · Esc או לחיצה על הכפתור לסיום'); }
  function start(sticky) {
    const it = A.selItems().length === 1 ? A.item() : null;
    st = { sticky: !!sticky, phase: 'src' };
    if (it) sample(it); else { ui(); A.toast('לחצו על האלמנט שממנו רוצים לדגום סגנון'); }
  }
  function cancel() { st = null; ui(); }
  function ui() { btn.classList.toggle('on', !!st); cv.classList.toggle('tool-fmt', !!st); }
  A.fmtActive = () => !!st;
  A.fmtSnap = snap; A.fmtApply = apply;   // לשימוש פאנל הבחירה המרובה ("החל מהראשון על השאר")

  btn.addEventListener('click', e => {
    if (st) cancel(); else start(true);
  });
  cv.addEventListener('pointerdown', e => {
    if (!st || e.button !== 0 || A.space) return;
    e.stopImmediatePropagation(); e.preventDefault();
    const hit = A.topHit(A.toMM(e.clientX, e.clientY)); if (!hit) { if (!st.sticky) cancel(); return; }
    if (st.phase === 'src') { sample(hit); A.select(hit.id, 'frame'); return; }
    applyTo([hit], e.shiftKey);
  }, true);
  // שורות בפאנל השכבות
  A.fmtClickObj = (kind, obj) => {
    if (!st) return false;
    if (st.phase === 'src') { if (kind === 'i') { sample(obj); A.select(obj.id, 'frame'); } return true; }
    applyTo(kind === 'g' ? A.groupMembers(obj.id) : [obj], false); return true;
  };
  /* ---- קיצורי מקלדת: Ctrl+Alt+C = העתקת סגנון, Ctrl+Alt+V = הדבקת סגנון על הבחירה ---- */
  let clip = null;
  addEventListener('keydown', e => {
    if (!(e.ctrlKey || e.metaKey) || !e.altKey || e.shiftKey || (e.target.matches && e.target.matches('input,textarea,select,[contenteditable]'))) return;
    if (e.code === 'KeyC') {
      e.preventDefault(); e.stopImmediatePropagation();
      const its = A.selItems(); if (its.length !== 1) { A.toast('בחרו אלמנט אחד להעתקת סגנון'); return; }
      clip = snap(its[0]); A.toast('הסגנון הועתק · Ctrl+Alt+V להדבקה על אלמנטים אחרים');
    } else if (e.code === 'KeyV') {
      e.preventDefault(); e.stopImmediatePropagation();
      if (!clip) { A.toast('אין סגנון מועתק – בחרו אלמנט ולחצו Ctrl+Alt+C'); return; }
      const its = A.selItems(); if (!its.length) { A.toast('בחרו את האלמנטים שעליהם להדביק את הסגנון'); return; }
      let n = 0; its.forEach(t => { if (apply(t, clip)) n++; });
      if (!n) { A.toast('האלמנטים נעולים – לא ניתן להחיל סגנון'); return; }
      A.changed('struct'); A.syncItems(); A.touch && A.touch(false); A.commit();
    }
  }, true);
  addEventListener('keydown', e => { if (st && e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); cancel(); } }, true);
})();
