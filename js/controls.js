/* בקרות משותפות: תפריט נפתח עם הסברים, מצבי מיזוג, וסגנונות קו */
(function () {
  const A = window.App, $ = id => document.getElementById(id);
  const PTMM = 0.3528;

  /* ---------- תפריט נפתח (עם תיאור בריחוף) ---------- */
  let pop = null;
  const closeDD = () => { if (pop) { pop.remove(); pop = null; } };
  addEventListener('pointerdown', e => { if (pop && !pop.contains(e.target) && !e.target.closest('.ddbtn')) closeDD(); }, true);
  addEventListener('keydown', e => { if (e.key === 'Escape') closeDD(); }, true);
  addEventListener('wheel', e => { if (pop && !pop.contains(e.target)) closeDD(); }, { passive: true, capture: true });

  A.dropdown = (btn, o) => {
    const refresh = () => {
      const it = o.items().find(i => i.v === o.get());
      btn.innerHTML = `<span class="ddcur">${it ? (it.html || it.label) : ''}</span><span class="ddarr">▾</span>`;
    };
    btn.onclick = () => {
      if (pop) { closeDD(); return; }
      pop = document.createElement('div'); pop.className = 'ddpop';
      const list = document.createElement('div'); list.className = 'ddlist';
      const desc = document.createElement('div'); desc.className = 'dddesc';
      desc.textContent = o.hint || '';
      const cur = o.get();
      o.items().forEach(it => {
        const d = document.createElement('div'); d.className = 'ddi' + (it.v === cur ? ' on' : '');
        if (it.html) d.innerHTML = it.html; else d.textContent = it.label;
        if (it.desc) d.title = it.desc;
        d.onmouseenter = () => {
          desc.innerHTML = '';
          if (it.desc) { const b = document.createElement('b'); b.textContent = it.label + (it.en ? ' · ' + it.en : ''); const sp = document.createElement('span'); sp.textContent = it.desc; desc.append(b, sp); }
          else desc.textContent = o.hint || '';
        };
        d.onclick = () => { closeDD(); o.set(it.v); refresh(); };
        list.appendChild(d);
      });
      pop.append(list); if (o.hint !== undefined) pop.append(desc);
      document.body.appendChild(pop);
      const r = btn.getBoundingClientRect(), w = Math.max(r.width, 250);
      pop.style.width = w + 'px';
      pop.style.left = Math.max(6, Math.min(r.left, innerWidth - w - 6)) + 'px';
      const h = pop.offsetHeight;
      pop.style.top = (r.bottom + 2 + h > innerHeight ? Math.max(6, r.top - h - 2) : r.bottom + 2) + 'px';
    };
    refresh();
    return { refresh };
  };

  /* ---------- מצבי מיזוג בעברית ---------- */
  A.BLENDS = [
    { v: 'normal', label: 'רגיל', en: 'Normal', desc: 'ללא מיזוג: השכבה מכסה את מה שנמצא מתחתיה.' },
    { v: 'multiply', label: 'הכפלה', en: 'Multiply', desc: 'מכפיל את הצבעים: הלבן נעלם לגמרי והקווים הכהים נשארים. מושלם להנחת שרטוט או PDF על תמונה או על צבע – בלי "קופסה" לבנה סביבו.' },
    { v: 'screen', label: 'מסך', en: 'Screen', desc: 'ההפך מהכפלה: השחור נעלם והצבעים מתבהרים. מתאים לשרטוט בהיר על רקע כהה.' },
    { v: 'overlay', label: 'כיסוי', en: 'Overlay', desc: 'מגביר ניגודיות לפי מה שמתחת: כהה נעשה כהה יותר ובהיר נעשה בהיר יותר. מתאים להוספת טקסטורה לתמונה.' },
    { v: 'darken', label: 'כהה יותר', en: 'Darken', desc: 'בכל נקודה מוצג הכהה מבין השכבה לבין מה שמתחתיה. אזורים בהירים של השכבה נעלמים.' },
    { v: 'lighten', label: 'בהיר יותר', en: 'Lighten', desc: 'בכל נקודה מוצג הבהיר מבין השכבה לבין מה שמתחתיה. אזורים כהים של השכבה נעלמים.' },
    { v: 'color-burn', label: 'צריבת צבע', en: 'Color Burn', desc: 'מכהה ומעמיק את הצבעים של מה שמתחת, תוך הגברת הרוויה בצללים.' },
    { v: 'color-dodge', label: 'הבהרת צבע', en: 'Color Dodge', desc: 'מבהיר את הצבעים של מה שמתחת ומדגיש אזורי אור. אפקט זוהר.' },
    { v: 'soft-light', label: 'אור רך', en: 'Soft Light', desc: 'תוספת עדינה של ניגודיות, כמו תאורה מפוזרת. טוב להעמקת אווירה בהדמיות.' },
    { v: 'hard-light', label: 'אור חזק', en: 'Hard Light', desc: 'כמו אור רך אבל חזק ודרמטי יותר.' },
    { v: 'difference', label: 'הפרש', en: 'Difference', desc: 'מציג את ההפרש בין השכבה למה שמתחתיה: אזורים זהים הופכים לשחור. שימושי להשוואת שתי גרסאות של אותו שרטוט.' },
    { v: 'exclusion', label: 'החרגה', en: 'Exclusion', desc: 'דומה להפרש, בניגודיות רכה יותר.' }
  ];

  /* ---------- סגנונות קו ---------- */
  A.dashPx = (sty) => sty.dash.length ? sty.dash.map(v => Math.max(v, 0.01) * PTMM * A.PX).join(' ') : '';
  // תצוגה מקדימה של סגנון (SVG קטן) – יחידות: נקודות pt -> פיקסלים של התצוגה
  A.stylePreview = (sty, wpt = 2, color = 'currentColor', width = 110) => {
    const k = 1.4, w = Math.max(0.5, wpt) * k, dash = sty.dash.length ? sty.dash.map(v => Math.max(v, 0.01) * k).join(' ') : '';
    return `<svg width="${width}" height="16" viewBox="0 0 ${width} 16"><line x1="${w / 2 + 2}" y1="8" x2="${width - w / 2 - 2}" y2="8" stroke="${color}" stroke-width="${w}" stroke-linecap="${sty.cap}"${dash ? ` stroke-dasharray="${dash}"` : ''}/></svg>`;
  };
  A.lineStyleItems = () => A.doc.lineStyles.map(s => ({ v: s.id, label: s.name, html: `<span class="lsrow">${A.stylePreview(s)}<span>${s.name}</span></span>` }));

  let curId = null;
  const dlg = $('mLine');
  const sty = () => A.doc.lineStyles.find(s => s.id === curId);
  const repaintAll = () => { A.syncItems(); A.changed('style'); };

  function renderList() {
    const L = $('lsList'); L.innerHTML = '';
    A.doc.lineStyles.forEach(s => {
      const d = document.createElement('div'); d.className = 'lsi' + (s.id === curId ? ' on' : '');
      d.innerHTML = `${A.stylePreview(s, 2, 'currentColor', 90)}<span></span>${s.lock ? '<em>🔒</em>' : ''}`;
      d.querySelector('span').textContent = s.name;
      d.onclick = () => { curId = s.id; renderAll(); };
      L.appendChild(d);
    });
  }
  function pairsOf(s) { const p = []; for (let i = 0; i < s.dash.length; i += 2) p.push([s.dash[i], s.dash[i + 1] == null ? 0 : s.dash[i + 1]]); return p; }
  function renderEdit() {
    const s = sty(); if (!s) return;
    const lock = !!s.lock;
    $('lsName').value = s.name; $('lsName').disabled = lock;
    $('lsCap').querySelectorAll('button').forEach(b => { b.classList.toggle('on', b.dataset.cap === s.cap); b.disabled = lock; });
    const P = $('lsPairs'); P.innerHTML = '';
    pairsOf(s).forEach((pr, i) => {
      const r = document.createElement('div'); r.className = 'row';
      r.innerHTML = `<label style="width:40px">קטע</label><input type="number" min="0" step="0.5" value="${pr[0]}" data-i="${i}" data-j="0" ${lock ? 'disabled' : ''}><label style="width:44px;text-align:center">רווח</label><input type="number" min="0" step="0.5" value="${pr[1]}" data-i="${i}" data-j="1" ${lock ? 'disabled' : ''}><button class="mini" data-del="${i}" ${lock ? 'disabled' : ''} title="הסר">✕</button>`;
      P.appendChild(r);
    });
    if (!s.dash.length) P.innerHTML = '<div style="color:var(--mut);margin-bottom:6px">קו רציף – ללא תבנית.</div>';
    $('lsAddPair').disabled = lock;
    $('lsDel').disabled = lock;
    $('lsNote').innerHTML = lock ? '<b>סגנון מובנה</b> – לא ניתן לשינוי. לחצו "שכפול" כדי ליצור עותק לעריכה.' : 'קטע באורך 0 עם קצוות <b>עגולים</b> יוצר נקודה. הקצוות העגולים והמרובעים מאריכים כל קטע בחצי עובי הקו מכל צד.';
    preview();
  }
  function preview() { const s = sty(); if (s) $('lsPrev').innerHTML = A.stylePreview(s, +$('lsW').value || 2, 'currentColor', 300); }
  function renderAll() { renderList(); renderEdit(); }
  function readPairs() {
    const out = [], rows = $('lsPairs').querySelectorAll('.row');
    rows.forEach(r => { const [a, b] = r.querySelectorAll('input'); out.push(Math.max(0, parseFloat(a.value) || 0), Math.max(0, parseFloat(b.value) || 0)); });
    return out;
  }
  A.openLineStyles = id => { curId = id || A.doc.lineStyles[0].id; renderAll(); dlg.classList.add('open'); };
  function close() { dlg.classList.remove('open'); A.commit(); A.refreshPanels && A.refreshPanels(); }
  $('lsClose').onclick = $('lsDone').onclick = close;
  dlg.addEventListener('mousedown', e => { if (e.target === dlg) close(); });
  $('lsW').oninput = preview;
  $('lsName').oninput = () => { const s = sty(); if (s && !s.lock) { s.name = $('lsName').value || 'סגנון'; renderList(); A.changed('style'); } };
  $('lsCap').addEventListener('click', e => { const b = e.target.closest('[data-cap]'); const s = sty(); if (!b || !s || s.lock) return; s.cap = b.dataset.cap; renderAll(); repaintAll(); });
  $('lsPairs').addEventListener('input', e => { const s = sty(); if (!s || s.lock || e.target.tagName !== 'INPUT') return; s.dash = readPairs(); preview(); renderList(); repaintAll(); });
  $('lsPairs').addEventListener('click', e => { const d = e.target.closest('[data-del]'); const s = sty(); if (!d || !s || s.lock) return; const p = pairsOf(s); p.splice(+d.dataset.del, 1); s.dash = p.flat(); renderAll(); repaintAll(); });
  $('lsAddPair').onclick = () => { const s = sty(); if (!s || s.lock) return; s.dash = s.dash.concat([6, 3]); renderAll(); repaintAll(); };
  const newStyle = (base) => { const n = { id: A.uid(), name: base ? base.name + ' (עותק)' : 'סגנון חדש', dash: base ? base.dash.slice() : [6, 3], cap: base ? base.cap : 'butt' }; A.doc.lineStyles.push(n); curId = n.id; renderAll(); A.changed('style'); };
  $('lsNew').onclick = () => newStyle(null);
  $('lsDup').onclick = () => newStyle(sty());
  $('lsDel').onclick = () => {
    const s = sty(); if (!s || s.lock) return;
    if (!confirm('למחוק את הסגנון "' + s.name + '"? קווים שמשתמשים בו יחזרו לרציף.')) return;
    A.doc.lineStyles = A.doc.lineStyles.filter(x => x !== s);
    A.doc.items.forEach(it => { if (it.stroke && it.stroke.style === s.id) it.stroke.style = 'solid'; });
    curId = 'solid'; renderAll(); repaintAll();
  };
})();
