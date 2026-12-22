/* בהירות וניגודיות בראש סרגל השכבות: חלות על כל התמונות / שרטוטי ה-PDF הנבחרים (אחד או כמה) */
(function () {
  const A = window.App, $ = id => document.getElementById(id);
  const rs = { bri: $('lyBri'), con: $('lyCon') }, ns = { bri: $('lyBriN'), con: $('lyConN') };
  if (!rs.bri) return;
  const isR = t => t && (t.type === 'image' || t.type === 'pdf');
  const targets = () => A.selItems().filter(t => isR(t) && !A.isLocked(t));
  const clamp = v => Math.min(100, Math.max(-100, Math.round(v)));
  function sync() {
    const all = A.selItems().filter(isR), ed = targets();
    ['bri', 'con'].forEach(k => {
      const vals = all.map(t => (t.fx && t.fx[k]) | 0), same = vals.every(v => v === vals[0]), v = vals.length ? (same ? vals[0] : 0) : 0;
      if (document.activeElement !== rs[k]) rs[k].value = v;
      if (document.activeElement !== ns[k]) ns[k].value = same || !vals.length ? v : '';
      rs[k].disabled = ns[k].disabled = !ed.length;
    });
    $('lyBri').closest('.lyctl').style.opacity = $('lyCon').closest('.lyctl').style.opacity = ed.length ? 1 : .45;
  }
  function apply(k, v, commit) {
    v = clamp(v); if (isNaN(v)) return; const ed = targets(); if (!ed.length) return;
    A.fxQuick = !commit;
    ed.forEach(t => { A.fxEnsure(t)[k] = v; });
    A.changed('items'); A.syncItems(); A.emit('item');
    if (commit) { A.fxQuick = false; A.commit(); A.paintFxFinal && A.paintFxFinal(); }
    rs[k].value = v; if (document.activeElement !== ns[k]) ns[k].value = v;
  }
  ['bri', 'con'].forEach(k => {
    rs[k].addEventListener('input', () => apply(k, +rs[k].value, false));
    rs[k].addEventListener('change', () => apply(k, +rs[k].value, true));
    ns[k].addEventListener('input', () => { if (ns[k].value !== '') apply(k, +ns[k].value, false); });
    ns[k].addEventListener('change', () => { if (ns[k].value !== '') apply(k, +ns[k].value, true); });
    rs[k].addEventListener('dblclick', () => apply(k, 0, true));
  });
  ['sel', 'item', 'doc'].forEach(e => A.on(e, sync)); sync();
})();
