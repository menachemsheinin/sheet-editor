/* שדה מספר ליד כל סליידר: אפשר גם להקליד ערך מדויק.
   מנגנון אחד לכל האפליקציה – מוסיף שדה לכל input[type=range] שאין לידו כבר שדה מספר (חוץ מהזום),
   גם בפאנלים שנבנים מחדש. השדה והסליידר מסונכרנים לשני הכיוונים, וההקלדה מפעילה את אותם מאזינים
   כמו גרירה (input בזמן הקלדה, change באישור), כך שהעדכון על המסך חי. */
(function () {
  const desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  const dec = s => { const m = String(s).match(/\.(\d+)/); return m ? m[1].length : 0; };
  function enhance(r) {
    if (r.__rn || r.id === 'zoom' || r.dataset.norn != null) return;
    const par = r.parentElement; if (!par) return;
    if (par.querySelector('input[type=number]')) { r.__rn = 1; return; }   // כבר יש מספר (שקיפות שכבה, צורות, טקסט)
    r.__rn = 1;
    const n = document.createElement('input'); n.type = 'number'; n.className = 'rn';
    ['min', 'max'].forEach(k => { if (r.hasAttribute(k)) n.setAttribute(k, r.getAttribute(k)); });
    n.step = r.step && r.step !== 'any' ? r.step : '1'; n.setAttribute('aria-label', r.getAttribute('aria-label') || r.title || 'ערך');
    const fv = par.querySelector('.fxv');
    if (fv) { fv.style.display = 'none'; if (fv.dataset.u) { const u = document.createElement('span'); u.className = 'u'; u.textContent = fv.dataset.u; r.after(n, u); } else r.after(n); } else r.after(n);
    const d = Math.max(dec(r.step), dec(r.min));
    const show = () => { if (document.activeElement !== n) { const v = desc.get.call(r); n.value = v === '' ? '' : (d ? (+v).toFixed(d) : String(Math.round(+v * 1000) / 1000)); } };
    Object.defineProperty(r, 'value', { configurable: true, get() { return desc.get.call(this); }, set(v) { desc.set.call(this, v); show(); } });
    const clamp = v => { const lo = r.min === '' ? -Infinity : +r.min, hi = r.max === '' ? Infinity : +r.max; return Math.min(hi, Math.max(lo, v)); };
    const push = type => {
      const v = parseFloat(n.value); if (isNaN(v)) return;
      desc.set.call(r, String(clamp(v)));
      r.dispatchEvent(new Event(type, { bubbles: true }));
    };
    n.addEventListener('input', e => { e.stopPropagation(); push('input'); });
    n.addEventListener('change', e => { e.stopPropagation(); push('input'); push('change'); desc.get.call(r); n.value = desc.get.call(r); });
    n.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') n.blur(); });
    r.addEventListener('input', show); r.addEventListener('change', show);
    show();
  }
  const scan = root => (root.querySelectorAll ? root : document).querySelectorAll('input[type=range]').forEach(enhance);
  let t = 0; new MutationObserver(() => { if (!t) t = requestAnimationFrame(() => { t = 0; scan(document); }); }).observe(document.body, { childList: true, subtree: true });
  scan(document);
})();
