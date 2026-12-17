/* תפריט קליק ימני על הגיליון: רשימת כל האלמנטים שבנקודה (מהעליון לתחתון) לבחירה ישירה של אלמנט שמוסתר מאחורי אחר,
   ופעולות מהירות על הבחירה (סדר שכבות, נעילה, הסתרה, שכפול, העתקה/הדבקה, מחיקה) */
(function () {
  const A = window.App, cv = document.getElementById('canvas');
  let menu = null;
  const close = () => { if (menu) { menu.remove(); menu = null; document.removeEventListener('pointerdown', away, true); document.removeEventListener('keydown', onKey, true); } };
  const away = e => { if (menu && !menu.contains(e.target)) close(); };
  const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  const thumb = it => {
    if (it.type === 'text') return '<b style="font-family:serif">T</b>';
    if (it.type === 'shape') return '◇';
    const u = A.srcFor ? A.srcFor(it) : A.assets.urls[it.asset];
    return u ? `<img src="${u}" alt="">` : '▣';
  };
  cv.addEventListener('contextmenu', e => {
    if (e.target.closest && e.target.closest('.adjh,.rotzone,.guide,.dim,.dimbar,.tagedit')) return;
    if (A.tool !== 'select' || A.isTextEditing && A.isTextEditing()) return;
    e.preventDefault(); close();
    const p = A.toMM(e.clientX, e.clientY), hits = A.hitsAt(p);
    if (!hits.length) return;
    if (!A.selIds.includes(hits[0].id)) A.select(hits[0].id, 'frame');   // כמו בכל תוכנה: קליק ימני על משהו שאינו נבחר בוחר אותו
    menu = document.createElement('div'); menu.className = 'menu ctxm';
    const cur = A.selIds, g = A.selGroup && A.doc.groups.find(x => x.id === A.selGroup);
    const its = A.selItems(), locked = its.length && its.every(A.isLocked);
    let h = `<div class="hd">${hits.length > 1 ? `אלמנטים בנקודה זו (${hits.length}) – לחצו לבחירה` : 'האלמנט בנקודה זו'}</div><div class="lst">`;
    hits.forEach(it => { h += `<div class="mi${cur.includes(it.id) && !g ? ' cur' : ''}" data-pick="${it.id}"><span class="th">${thumb(it)}</span><span class="nm"></span><span class="st">${A.isLocked(it) ? '🔒' : ''}</span></div>`; });
    h += `</div><div class="msep"></div>
      <div class="mi" data-a="fwd">הבא קדימה<span class="k">שכבה אחת</span></div>
      <div class="mi" data-a="back">שלח אחורה<span class="k">שכבה אחת</span></div>
      <div class="msep"></div>
      <div class="mi" data-a="lock">${locked ? 'ביטול נעילה' : 'נעילה'}</div>
      <div class="mi" data-a="hide">הסתרה</div>
      <div class="mi" data-a="dup">שכפול<span class="k">Ctrl+D</span></div>
      <div class="mi" data-a="copy">העתקה<span class="k">Ctrl+C</span></div>
      <div class="mi${A.clip ? '' : ' dis'}" data-a="paste">הדבקה<span class="k">Ctrl+V</span></div>
      ${its.length > 1 ? '<div class="mi" data-a="merge">איחוד נבחרים לתמונה אחת…</div>' : ''}${A.canFlatten && A.canFlatten() ? '<div class="mi" data-a="flat">שיטוח עריכות התמונה</div>' : ''}
      <div class="msep"></div>
      <div class="mi" data-a="del">מחיקה<span class="k">Del</span></div>`;
    menu.innerHTML = h;
    menu.querySelectorAll('[data-pick]').forEach(r => { const it = hits.find(x => x.id === r.dataset.pick); r.querySelector('.nm').textContent = it.name; });
    menu.addEventListener('click', ev => {
      const r = ev.target.closest('.mi'); if (!r || r.classList.contains('dis')) return;
      if (r.dataset.pick) { A.select(r.dataset.pick, 'frame'); close(); return; }
      const a = r.dataset.a; close();
      if (a === 'fwd') A.ops.z(1); else if (a === 'back') A.ops.z(-1); else if (a === 'lock') A.ops.lockToggle();
      else if (a === 'dup') A.ops.dup(); else if (a === 'copy') A.ops.copy(); else if (a === 'paste') A.ops.paste(); else if (a === 'del') A.ops.remove(); else if (a === 'merge') A.openMerge(); else if (a === 'flat') A.flattenSel();
      else if (a === 'hide') { if (g) g.visible = false; else A.selItems().forEach(i => { i.visible = false; }); A.changed('struct'); A.commit(); }
    });
    menu.addEventListener('contextmenu', ev => ev.preventDefault());
    document.body.appendChild(menu);
    const w = menu.offsetWidth, hh = menu.offsetHeight;
    menu.style.left = Math.max(4, Math.min(e.clientX, innerWidth - w - 6)) + 'px'; menu.style.top = Math.max(4, Math.min(e.clientY, innerHeight - hh - 6)) + 'px';
    document.addEventListener('pointerdown', away, true); document.addEventListener('keydown', onKey, true);
  });
  A.on('view', close);
})();
