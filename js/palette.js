/* פלטת צבעים: פלטות מוגדרות מראש + "הצבעים שלי" (נשמרים בדפדפן) – לחיצה על צבע מחילה אותו על הנבחר */
(function () {
  const A = window.App, $ = id => document.getElementById(id);
  const PRESETS = [
    ['אפורים', ['#ffffff', '#f2f2f2', '#d9d9d9', '#bfbfbf', '#a6a6a6', '#808080', '#595959', '#404040', '#262626', '#000000']],
    ['צבעי יסוד', ['#e53935', '#fb8c00', '#fdd835', '#43a047', '#00acc1', '#1e88e5', '#3949ab', '#8e24aa', '#d81b60', '#6d4c41']],
    ['צבעי אדמה וחומרים', ['#f4ece1', '#e3d3bd', '#cdb496', '#b08d6a', '#8b6b4a', '#6b5844', '#a3a38b', '#7d8465', '#5a6650', '#3f4a3c']],
    ['פסטל', ['#ffd6d6', '#ffe5cc', '#fff6c2', '#d9f2d0', '#cdeff2', '#d3e4fb', '#dcd9f7', '#ecd5f2', '#f8d4e6', '#e6e0d8']],
    ['שרטוט תכנוני (קיים/הריסה/חדש)', ['#9e9e9e', '#e53935', '#43a047', '#1e88e5', '#fdd835', '#8d6e63', '#ffffff', '#000000', '#b3d9ff', '#c8e6c9']],
    ['ים-תיכוני', ['#f6efe4', '#e8c9a0', '#d98f5c', '#b5543a', '#8c3b2c', '#6aa3a8', '#2f6f7a', '#1c4a5c', '#8aa65a', '#4f6b3a']],
    ['כחול מונוכרום', ['#eaf2fb', '#cfe1f5', '#a8c8ec', '#7eaadd', '#5489cb', '#3a6db0', '#2a5490', '#1d3f70', '#132c50', '#0a1a33']],
    ['אדריכלות מינימליסטית', ['#ffffff', '#f4f1ec', '#d8d2c8', '#9c968c', '#5e5a54', '#2b2926', '#000000', '#c8452c', '#e8b923', '#2d6a8a']]
  ];
  let mine = []; try { mine = JSON.parse(localStorage.getItem('sheets.mycolors') || '[]'); } catch (e) { }
  const save = () => localStorage.setItem('sheets.mycolors', JSON.stringify(mine));
  let preset = +(localStorage.getItem('sheets.palpreset') || 0), target = 'auto', cur = '#1e88e5', open = localStorage.getItem('sheets.palopen') !== '0';

  const host = document.createElement('div'); host.id = 'palPnl';
  host.innerHTML = `<h4 id="palHead" style="cursor:pointer">🎨 פלטת צבעים <span id="palArrow" style="float:left"></span></h4>
  <div class="palbody" id="palBody">
    <div class="row"><label>החלה על</label><div class="seg" id="palT"><button data-t="auto" title="לפי סוג האובייקט הנבחר">אוטו׳</button><button data-t="fill">מילוי</button><button data-t="line">קו</button><button data-t="text">טקסט</button></div></div>
    <div class="row"><label>פלטה</label><select id="palSel"></select></div>
    <div class="psw" id="palGrid"></div>
    <div class="row" style="margin-top:8px"><label>הצבעים שלי</label><span style="flex:1"></span><input type="color" id="palPick" title="בחרו צבע"><button class="mini" id="palAdd" title="שמירת הצבע שנבחר ב'הצבעים שלי'">＋ שמירה</button><button class="mini" id="palEye" title="טפטפת – דגימת צבע מכל מקום במסך">💧</button></div>
    <div class="psw" id="palMine"></div>
    <div class="note" id="palHint" style="margin:6px 0 0"></div>
  </div>`;
  document.querySelector('.panels').appendChild(host);
  const sel = $('palSel'); PRESETS.forEach((p, i) => sel.add(new Option(p[0], i))); sel.value = preset;

  function targetFor(it) {
    if (target !== 'auto') return target;
    return it.type === 'text' ? 'text' : (it.type === 'shape' && A.isLineKind && A.isLineKind(it.kind)) ? 'line' : 'fill';
  }
  function apply(c) {
    cur = c; $('palPick').value = c;
    const its = A.selItems ? A.selItems() : [];
    if (!its.length) { A.doc.bg = c; A.changed('doc'); A.emit('doc'); if (A.syncItems) A.syncItems(); A.commit(); render(); return; }
    its.forEach(it => {
      const t = targetFor(it);
      if (t === 'fill') it.bg = c;
      else if (t === 'line') { it.stroke = it.stroke || { w: 1, c: '#000000', style: 'solid' }; it.stroke.c = c; if (!(it.stroke.w > 0)) it.stroke.w = 1; }
      else if (t === 'text') { if (it.type === 'text') { if (!(A.textSelApply && A.textSelApply('color', c, true))) { it.color = c; if (A.textStrip) A.textStrip(it, ['c']); } } else if (it.type === 'pdf') { it.pstyle = it.pstyle || {}; it.pstyle.color = c; it.pstyle.mode = 'mono'; } }
      if (A.refreshItem) A.refreshItem(it);
    });
    A.changed('items'); A.emit('item'); A.commit();
  }
  const sw = (c, title, extra) => `<i class="pc${c.toLowerCase() === cur.toLowerCase() ? ' on' : ''}" data-c="${c}" style="background:${c}" title="${title || c}">${extra || ''}</i>`;
  function render() {
    $('palArrow').textContent = open ? '▾' : '▸'; $('palBody').style.display = open ? 'block' : 'none';
    $('palT').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.t === target));
    $('palGrid').innerHTML = PRESETS[preset][1].map(c => sw(c)).join('');
    $('palMine').innerHTML = mine.length ? mine.map((c, i) => sw(c, c + ' · Shift+לחיצה = מחיקה')).join('') : '<span style="color:var(--mut);font-size:11px">עדיין אין צבעים שמורים. בחרו צבע ולחצו "שמירה".</span>';
    const its = A.selItems ? A.selItems() : [];
    $('palHint').textContent = its.length ? `לחיצה על צבע מחילה אותו על ${its.length > 1 ? its.length + ' האובייקטים הנבחרים' : 'האובייקט הנבחר'}.` : 'אין בחירה – לחיצה על צבע תשנה את רקע הגיליון.';
  }
  $('palHead').onclick = () => { open = !open; localStorage.setItem('sheets.palopen', open ? '1' : '0'); render(); };
  $('palT').onclick = e => { const b = e.target.closest('button'); if (b) { target = b.dataset.t; render(); } };
  sel.onchange = () => { preset = +sel.value; localStorage.setItem('sheets.palpreset', preset); render(); };
  const click = e => {
    const i = e.target.closest('.pc'); if (!i) return;
    if (e.shiftKey && i.parentNode.id === 'palMine') { mine = mine.filter(c => c !== i.dataset.c); save(); render(); return; }
    apply(i.dataset.c); render();
  };
  $('palGrid').onclick = click; $('palMine').onclick = click;
  $('palPick').oninput = e => { cur = e.target.value; };
  $('palPick').onchange = e => { cur = e.target.value; apply(cur); render(); };
  const addMine = c => { c = c.toLowerCase(); if (!mine.includes(c)) { mine.push(c); save(); } render(); };
  $('palAdd').onclick = () => {
    const its = A.selItems ? A.selItems() : [];
    // אם נבחר אובייקט – שומרים את צבע המילוי/קו שלו; אחרת את הצבע שבבורר
    let c = $('palPick').value;
    if (its.length === 1 && !$('palPick').dataset.touched) { const it = its[0], t = targetFor(it); c = (t === 'line' ? it.stroke && it.stroke.c : t === 'text' ? (it.color || (it.pstyle && it.pstyle.color)) : it.bg) || c; }
    addMine(c); $('palPick').value = c;
  };
  $('palPick').addEventListener('input', () => { $('palPick').dataset.touched = '1'; });
  $('palEye').onclick = async () => {
    if (!window.EyeDropper) { A.toast('הטפטפת אינה נתמכת בדפדפן זה (נתמכת ב-Chrome ו-Edge)'); return; }
    try { const r = await new EyeDropper().open(); cur = r.sRGBHex; $('palPick').value = cur; $('palPick').dataset.touched = '1'; addMine(cur); apply(cur); render(); } catch (e) { }
  };
  A.on('sel', render); A.on('doc', render);
  A.palette = { PRESETS, mine: () => mine };
  render();
})();
