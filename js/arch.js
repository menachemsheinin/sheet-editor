/* אלמנטים אדריכליים: סרגל קנ"מ גרפי וחץ צפון (נוצרים כקבוצה של צורות וטקסטים רגילים – ניתנים לעריכה, ולייצוא וקטורי) */
(function () {
  const A = window.App, PT = 25.4 / 72;
  const rect = (name, x, y, w, h, bg) => ({ id: A.uid(), type: 'shape', kind: 'rect', name, adj: [], flip: null, ar: null, x, y, w, h, rot: 0, shape: 'rect', bg, stroke: { w: 0.75, c: '#000000', style: 'solid' }, opacity: 100, blend: 'normal', visible: true, locked: false, c: { cx: w / 2, cy: h / 2, w, h, rot: 0 } });
  const group = items => { items.forEach(i => { if (!A.doc.items.includes(i)) A.doc.items.push(i); }); A.changed('struct'); A.selectIds(items.map(i => i.id), null); A.ops.group(); };

  /* חץ צפון: מוסיף "N" מעל הצורה ומקבץ */
  A.afterShape = it => {
    if (!/^north/.test(it.kind)) return false;
    const size = Math.max(8, Math.min(40, it.w * 0.6 / PT * 0.5)), t = A.makeText({ name: 'N', text: 'N', size, bold: true, align: 'center', dir: 'ltr', w: it.w, x: it.x, y: 0 });
    t.y = it.y - t.h - 1; group([it, t]); const g = A.doc.groups[A.doc.groups.length - 1]; if (g) g.name = 'חץ צפון'; return true;
  };

  /* סרגל קנ"מ גרפי */
  const nice = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000];
  const fmtN = v => String(parseFloat(v.toFixed(3)));
  A.addScaleBar = (scale, seg, n, hmm, label) => {
    const W = A.doc.w, H = A.doc.h, m = A.doc.margin, segW = seg * 1000 / scale, x0 = m + 10, y0 = H - m - 22, items = [];
    for (let i = 0; i < n; i++) items.push(rect('קטע ' + (i + 1), x0 + i * segW, y0, segW, hmm, i % 2 ? '#ffffff' : '#000000'));
    for (let i = 0; i <= n; i++) {
      const tx = A.makeText({ name: 'ערך', text: fmtN(seg * i) + (i === n ? " מ'" : ''), size: 9, align: 'center', dir: 'ltr', w: 24, x: x0 + i * segW - 12, y: 0 });
      tx.y = y0 - tx.h - 0.8; items.push(tx);
    }
    if (label) { const tx = A.makeText({ name: 'קנ"מ', text: 'קנ"מ 1:' + scale, size: 9, align: 'start', dir: 'auto', w: 40, x: x0, y: y0 + hmm + 0.8 }); items.push(tx); }
    group(items); const g = A.doc.groups[A.doc.groups.length - 1]; if (g) g.name = 'סרגל קנ"מ 1:' + scale; A.commit();
    return segW * n;
  };

  let dlg = null;
  A.openScaleBar = () => {
    if (!dlg) {
      dlg = document.createElement('div'); dlg.className = 'modal'; dlg.id = 'mScale';
      dlg.innerHTML = `<div class="dlg" style="width:420px"><h3><span>סרגל קנ״מ גרפי</span><span class="x" id="sbX">✕</span></h3><div class="bd">
        <div class="row"><label>קנ״מ</label><select id="sbScale" style="flex:1"></select></div>
        <div class="row"><label>אורך קטע</label><input id="sbSeg" type="number" step="any" min="0.01" style="width:90px;flex:none"><span class="u">מ׳ במציאות</span></div>
        <div class="row"><label>מספר קטעים</label><input id="sbN" type="number" min="1" max="12" step="1" style="width:90px;flex:none"></div>
        <div class="row"><label>גובה</label><input id="sbH" type="number" min="1" step="0.5" style="width:90px;flex:none"><span class="u">מ״מ</span></div>
        <div class="row"><label></label><label class="chk"><input type="checkbox" id="sbLbl" checked> הצגת הטקסט "קנ״מ 1:…"</label></div>
        <div class="kv"><span>אורך הסרגל על הגיליון</span><b id="sbLen"></b></div>
      </div><div class="ft"><button class="btn" id="sbOk">הוספה</button><button class="btn outline" id="sbCancel">ביטול</button></div></div>`;
      document.body.appendChild(dlg);
      const $ = id => dlg.querySelector('#' + id), sc = $('sbScale');
      (A.SCALES || [100]).forEach(n => sc.add(new Option('1:' + n, n)));
      const upd = () => { const l = (+$('sbSeg').value) * 1000 / (+sc.value) * (+$('sbN').value); $('sbLen').textContent = isFinite(l) ? l.toFixed(1) + ' מ"מ' + (l > A.doc.w - 2 * A.doc.margin ? ' – גדול מהגיליון!' : '') : ''; };
      sc.onchange = () => { const best = nice.find(v => v * 1000 / +sc.value >= 15) || 1; $('sbSeg').value = best; upd(); };
      ['sbSeg', 'sbN'].forEach(i => $(i).oninput = upd);
      const close = () => dlg.classList.remove('open');
      $('sbX').onclick = $('sbCancel').onclick = close;
      $('sbOk').onclick = () => {
        const sg = +$('sbSeg').value, n = Math.round(+$('sbN').value), s = +sc.value, h = +$('sbH').value;
        if (!(sg > 0) || !(n >= 1) || !(h > 0)) { A.toast('יש להזין ערכים תקינים'); return; }
        localStorage.setItem('sheets.dimscale', s); close(); A.addScaleBar(s, sg, n, h, $('sbLbl').checked); A.toast('נוסף סרגל קנ"מ – אפשר להזיז, לשנות צבעים ולערוך את הטקסטים');
      };
    }
    const last = +(localStorage.getItem('sheets.dimscale') || 100);
    dlg.querySelector('#sbN').value = 4; dlg.querySelector('#sbH').value = 3; dlg.querySelector('#sbScale').value = last; dlg.querySelector('#sbScale').onchange();
    dlg.classList.add('open');
  };
})();
