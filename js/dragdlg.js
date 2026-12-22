/* חלונות קופצים (דיאלוגים) ניתנים לגרירה: אוחזים בשורת הכותרת וגוררים על המסך.
   חל על כל .dlg באפליקציה (גם כאלה שנוצרים בהמשך). המיקום מתאפס בכל פתיחה מחדש. */
(function () {
  const clampXY = (dlg, x, y) => {   // השארת הכותרת בתוך המסך
    const r = dlg.getBoundingClientRect();
    const nl = r.left - dlg.__x + x, nt = r.top - dlg.__y + y;
    const mx = innerWidth - 80, my = innerHeight - 40;
    return [Math.max(80 - r.width, Math.min(mx, nl)) - (r.left - dlg.__x), Math.max(0, Math.min(my, nt)) - (r.top - dlg.__y)];
  };
  document.addEventListener('pointerdown', e => {
    const h = e.target.closest && e.target.closest('.dlg > h3');
    if (!h || e.button || e.target.closest('.x, button, input, select, a')) return;
    const dlg = h.parentElement, x0 = dlg.__x || 0, y0 = dlg.__y || 0, sx = e.clientX, sy = e.clientY;
    e.preventDefault(); h.setPointerCapture && h.setPointerCapture(e.pointerId);
    const mv = ev => {
      const [x, y] = clampXY(dlg, x0 + ev.clientX - sx, y0 + ev.clientY - sy);
      dlg.__x = x; dlg.__y = y; dlg.style.transform = `translate(${x}px,${y}px)`;
    };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  });
  /* איפוס המיקום כשחלון נפתח מחדש */
  new MutationObserver(ms => ms.forEach(m => {
    const t = m.target;
    if (t.classList && t.classList.contains('modal') && t.classList.contains('open')) t.querySelectorAll('.dlg').forEach(d => { d.__x = d.__y = 0; d.style.transform = ''; });
  })).observe(document.body, { attributes: true, attributeFilter: ['class'], subtree: true });
})();
