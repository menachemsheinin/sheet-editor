/* פאנל שכבות: עץ עם קבוצות, גרירה לשינוי סדר, נעילה והצגה/הסתרה */
(function () {
  const A = window.App, $ = id => document.getElementById(id);
  const list = $('layers');
  let drag = null, justDragged = false;

  function row(kind, obj, depth) {
    const isG = kind === 'g';
    const r = document.createElement('div');
    r.className = 'layer' + (depth ? ' child' : '') + (isG ? ' grp' : '');
    r.dataset.kind = kind; r.dataset.id = obj.id;
    const vis = isG ? obj.visible !== false : obj.visible !== false;
    const lockOwn = !!obj.locked, lockInh = !isG && A.groupOf(obj) && A.groupOf(obj).locked;
    const thumb = isG ? '<span class="th folder">▣</span>' : obj.type === 'text' ? '<span class="th" style="font:bold 15px serif">T</span>' : obj.type === 'shape' ? '<span class="th" style="font-size:15px">◇</span>' : `<span class="th">${(A.srcFor ? A.srcFor(obj) : A.assets.urls[obj.asset]) ? `<img src="${A.srcFor ? A.srcFor(obj) : A.assets.urls[obj.asset]}" alt="">` : ''}</span>`;
    r.innerHTML = `${isG ? `<span class="caret">${obj.collapsed ? '◂' : '▾'}</span>` : ''}<span class="eye${vis ? '' : ' off'}" title="הצגה/הסתרה">👁</span><span class="lk${lockOwn ? ' on' : ''}${lockInh ? ' inh' : ''}" title="נעילה">${lockOwn || lockInh ? '🔒' : '🔓'}</span>${thumb}<span class="nm"></span>${!isG && (obj.type === 'image' || obj.type === 'pdf') ? '<span class="edimg" title="עריכת צבע, ציור ומחיקה">🖼</span>' : ''}${!isG && obj.type === 'pdf' && A.pdfLayCount && A.pdfLayCount[obj.asset] > 0 ? '<span class="pdfl" title="ל-PDF הזה יש שכבות – לחצו לסרגל השכבות המפורט">☰</span>' : ''}`;
    if (!isG && obj.type === 'pdf' && A.pdfLayers && A.pdfLayCount && A.pdfLayCount[obj.asset] === undefined) { A.pdfLayCount[obj.asset] = -1; A.pdfLayers(obj.asset).then(l => { A.pdfLayCount[obj.asset] = l.length; if (l.length) render(); }).catch(() => {}); }
    r.querySelector('.nm').textContent = obj.name;
    return r;
  }

  function render() {
    list.innerHTML = '';
    A.tree().forEach(n => {
      if (n.t === 'i') list.appendChild(row('i', n.it, 0));
      else {
        list.appendChild(row('g', n.g, 0));
        if (!n.g.collapsed) n.items.forEach(it => list.appendChild(row('i', it, 1)));
      }
    });
    const bg = document.createElement('div'); bg.className = 'layer lockrow';
    bg.innerHTML = '<span class="eye" style="opacity:.3">👁</span><span class="lk on">🔒</span><span class="th"></span><span class="nm">רקע הגיליון</span>';
    list.appendChild(bg);
    markSel();
  }
  function markSel() {
    list.querySelectorAll('.layer[data-id]').forEach(r => {
      const on = r.dataset.kind === 'g' ? A.selGroup === r.dataset.id : A.selIds.includes(r.dataset.id) && !A.selGroup;
      const inGroupSel = r.dataset.kind === 'i' && A.selGroup && A.selIds.includes(r.dataset.id);
      r.classList.toggle('on', on); r.classList.toggle('ingrp', !!inGroupSel);
    });
  }

  /* ---------- לחיצות ---------- */
  let anchorId = null;
  list.addEventListener('click', e => {
    if (justDragged) { justDragged = false; return; }
    const r = e.target.closest('.layer[data-id]'); if (!r) return;
    const kind = r.dataset.kind, id = r.dataset.id;
    const obj = kind === 'g' ? A.doc.groups.find(g => g.id === id) : A.doc.items.find(i => i.id === id);
    if (!obj) return;
    if (A.fmtClickObj && !e.target.closest('.eye,.lk,.caret,.edimg,.pdfl') && A.fmtClickObj(kind, obj)) return;
    if (e.target.closest('.caret')) { obj.collapsed = !obj.collapsed; A.changed('struct'); return; }
    if (e.target.closest('.eye')) { obj.visible = obj.visible === false; A.changed('struct'); A.commit(); return; }
    if (e.target.closest('.lk')) { obj.locked = !obj.locked; A.changed('struct'); A.commit(); return; }
    if (e.target.closest('.pdfl')) { const was = A.sel === id; A.select(id, 'frame'); A.pdfLayToggle && (was ? A.pdfLayToggle() : A.pdfLayOpen && A.pdfLayOpen()); return; }
    if (e.target.closest('.edimg')) { const was = A.sel === id; A.select(id, 'frame'); A.imgEdToggle && (was ? A.imgEdToggle() : A.imgEdOpen && A.imgEdOpen()); return; }
    if (e.shiftKey && anchorId && anchorId !== id) {   // Shift: טווח רציף מהשורה האחרונה שנבחרה (כמו בפוטושופ)
      const rows = [...list.querySelectorAll('.layer[data-id]')], i1 = rows.findIndex(x => x.dataset.id === anchorId), i2 = rows.indexOf(r);
      if (i1 >= 0 && i2 >= 0) {
        const ids = new Set(), add = e.ctrlKey || e.metaKey ? A.selIds : [];
        add.forEach(x => ids.add(x));
        rows.slice(Math.min(i1, i2), Math.max(i1, i2) + 1).forEach(x => { if (x.dataset.kind === 'g') A.groupMembers(x.dataset.id).forEach(m => ids.add(m.id)); else ids.add(x.dataset.id); });
        A.selectIds([...ids], null); return;
      }
    }
    if (e.ctrlKey || e.metaKey || e.shiftKey) {
      anchorId = id;
      const ids = new Set(A.selIds), add = kind === 'g' ? A.groupMembers(id).map(m => m.id) : [id];
      if (add.every(x => ids.has(x))) add.forEach(x => ids.delete(x)); else add.forEach(x => ids.add(x));
      A.selectIds([...ids], null); return;
    }
    anchorId = id;
    if (kind === 'g') A.selectGroup(id); else A.select(id, 'frame');
  });
  list.addEventListener('dblclick', e => {
    const r = e.target.closest('.layer[data-id]'); if (!r || !e.target.closest('.nm')) return;
    const kind = r.dataset.kind, id = r.dataset.id;
    const obj = kind === 'g' ? A.doc.groups.find(g => g.id === id) : A.doc.items.find(i => i.id === id);
    const n = obj && prompt('שם השכבה:', obj.name); if (n) { obj.name = n; A.changed('struct'); A.commit(); }
  });

  /* ---------- גרירה לשינוי סדר / העברה לקבוצה ---------- */
  list.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    const r = e.target.closest('.layer[data-id]'); if (!r || e.target.closest('.eye,.lk,.caret,.edimg,.pdfl')) return;
    const x0 = e.clientX, y0 = e.clientY; let on = false, ghost = null, line = null, dst = null;
    const src = { kind: r.dataset.kind, id: r.dataset.id };
    const rowsEls = () => [...list.querySelectorAll('.layer[data-id]')];
    const clearInd = () => { if (line) { line.remove(); line = null; } list.querySelectorAll('.dropinto').forEach(x => x.classList.remove('dropinto')); };
    const mv = ev => {
      if (!on && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 5) return;
      if (!on) {
        on = true; ghost = document.createElement('div'); ghost.className = 'lyghost'; ghost.textContent = r.querySelector('.nm').textContent; document.body.appendChild(ghost);
        r.classList.add('dragging');
      }
      ghost.style.left = ev.clientX + 12 + 'px'; ghost.style.top = ev.clientY + 6 + 'px';
      clearInd(); dst = null;
      const lr = list.getBoundingClientRect();
      for (const el of rowsEls()) {
        const b = el.getBoundingClientRect();
        if (ev.clientY < b.top || ev.clientY > b.bottom) continue;
        const k = el.dataset.kind, id = el.dataset.id; if (k === src.kind && id === src.id) break;
        const rel = (ev.clientY - b.top) / b.height;
        let pos = rel < 0.5 ? 'before' : 'after';
        if (k === 'g' && src.kind === 'i') pos = rel < 0.28 ? 'before' : (rel > 0.72 && el.querySelector('.caret').textContent === '◂') ? 'after' : 'into';
        // קבוצה לא נגררת לתוך פריט שבתוך קבוצה אחרת (אין קינון)
        dst = { kind: k, id, pos };
        if (pos === 'into') el.classList.add('dropinto');
        else { line = document.createElement('div'); line.className = 'dropline'; line.style.top = (pos === 'before' ? b.top : b.bottom) - lr.top + list.scrollTop + 'px'; list.appendChild(line); }
        break;
      }
    };
    const up = () => {
      removeEventListener('pointermove', mv); removeEventListener('pointerup', up);
      if (ghost) ghost.remove(); clearInd(); r.classList.remove('dragging');
      if (on) { justDragged = true; setTimeout(() => justDragged = false, 50); if (dst) A.moveNode(src, { kind: dst.kind, id: dst.id }, dst.pos); }
    };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
  });

  /* ---------- שכבת ציור חדשה: תמונה שקופה בגודל העמוד, ומיד במצב מברשת ---------- */
  $('lyNew').onclick = async () => {
    const d = A.doc, k = 3000 / Math.max(d.w, d.h);
    const cv = document.createElement('canvas'); cv.width = Math.max(16, Math.round(d.w * k)); cv.height = Math.max(16, Math.round(d.h * k));
    const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
    const aid = A.uid(), name = 'שכבת ציור ' + (d.items.filter(i => /^שכבת ציור/.test(i.name)).length + 1);
    A.assets.urls[aid] = URL.createObjectURL(blob); A.assets.meta[aid] = { w: cv.width, h: cv.height, name };
    A.assets.put(aid, { blob, name, type: 'image/png', w: cv.width, h: cv.height });
    const it = { id: A.uid(), type: 'image', name, asset: aid, x: 0, y: 0, w: d.w, h: d.h, rot: 0, shape: 'rect', bg: null, stroke: { w: 0, c: '#000000', style: 'solid' }, opacity: 100, blend: 'normal', visible: true, locked: false, c: { cx: d.w / 2, cy: d.h / 2, w: d.w, h: d.h, rot: 0 } };
    d.items.push(it); A.changed('struct'); A.select(it.id, 'frame'); A.commit();
    if (A.paintCfg) A.paintCfg.mode = 'brush';
    A.setTool('paint'); A.toast('שכבת ציור חדשה – ציירו על הגיליון (Esc – חזרה לבחירה)');
  };

  A.on('doc', render);
  A.on('sel', markSel);
  const old = A.refreshPanels; A.refreshPanels = () => { render(); old && old(); };
})();
