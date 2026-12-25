/* שורת לשוניות של גיליונות: פרויקט אחד עם כמה גיליונות. A.doc הוא תמיד הגיליון הפעיל. */
(function () {
  const A = window.App;
  const bar = document.createElement('div'); bar.className = 'sheetbar'; bar.id = 'sheetbar';
  const st = document.querySelector('.status'); st.parentNode.insertBefore(bar, st);
  let dragFrom = -1;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function render() {
    bar.innerHTML = '<div class="shtabs" id="shTabs"></div><button class="shadd" id="shAdd" title="גיליון חדש באותו גודל (Ctrl+Alt+N)">＋ גיליון</button><button class="shadd" id="shOv" title="סקירת כל הגיליונות (Ctrl+Alt+O)">▦ סקירה</button><button class="shadd" id="sh3" title="תצוגת הגשה בתלת־מימד (Ctrl+Alt+3)">◰ תלת־מימד</button>';
    const box = bar.querySelector('#shTabs');
    A.sheets.forEach((s, i) => {
      const t = document.createElement('div'); t.className = 'shtab' + (i === A.cur ? ' on' : ''); t.draggable = true; t.dataset.i = i;
      t.innerHTML = `<span class="shn">${esc(s.name)}</span><span class="shs">${A.paperLabelOf ? '' : ''}</span>` +
        (i === A.cur ? `<button class="shb" data-a="dup" title="שכפול הגיליון">⧉</button>` + (A.sheets.length > 1 ? `<button class="shb" data-a="del" title="מחיקת הגיליון">✕</button>` : '') : '');
      t.onclick = e => {
        const b = e.target.closest('.shb');
        if (b) { e.stopPropagation(); if (b.dataset.a === 'dup') A.addSheet(i); else del(i); return; }
        A.switchSheet(i);
      };
      t.ondblclick = e => { if (e.target.closest('.shb')) return; const n = prompt('שם הגיליון:', s.name); if (n) A.renameSheet(i, n); };
      t.addEventListener('dragstart', e => { dragFrom = i; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', 'sheet'); });
      t.addEventListener('dragover', e => { if (dragFrom >= 0) { e.preventDefault(); t.classList.add('dro'); } });
      t.addEventListener('dragleave', () => t.classList.remove('dro'));
      t.addEventListener('drop', e => { if (dragFrom < 0) return; e.preventDefault(); e.stopPropagation(); t.classList.remove('dro'); const f = dragFrom; dragFrom = -1; A.moveSheet(f, i); });
      t.addEventListener('dragend', () => { dragFrom = -1; });
      box.appendChild(t);
    });
    bar.querySelector('#shAdd').onclick = () => A.addSheet();
    bar.querySelector('#shOv').onclick = () => A.openOverview();
    bar.querySelector('#sh3').onclick = () => A.openShow3d();
    const on = box.querySelector('.shtab.on'); if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  function del(i) {
    const s = A.sheets[i], n = (s.doc.items || []).length;
    if (n && !confirm(`למחוק את "${s.name}" ואת ${n} האלמנטים שבו? אי אפשר לבטל.`)) return;
    A.delSheet(i);
  }
  A.on('sheets', render); render();
  addEventListener('keydown', e => {
    const tg = e.target; if (tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA' || tg.isContentEditable)) return;
    if (e.ctrlKey && !e.shiftKey && (e.key === 'PageDown' || e.key === 'PageUp')) { e.preventDefault(); A.switchSheet(A.cur + (e.key === 'PageDown' ? 1 : -1)); }
    else if (e.ctrlKey && e.altKey && e.code === 'KeyO') { e.preventDefault(); A.openOverview(); }
    else if (e.ctrlKey && e.altKey && e.code === 'Digit3') { e.preventDefault(); A.openShow3d(); }
    else if (e.ctrlKey && e.altKey && e.code === 'KeyN') { e.preventDefault(); A.addSheet(); }
  });
  /* מצב ההגדרה של גודל הנייר מופיע ליד שם הלשונית */
  A.on('doc', what => { if (what === 'page' || what === 'sheetname') return; });
})();
