/* יישור וחלוקה: ביחס לבחירה / לגיליון / לשוליים. קבוצה נחשבת יחידה אחת; אובייקטים נעולים לא זזים. */
(function () {
  const A = window.App;
  A.alRef = localStorage.getItem('sheets.alref') || 'sel';
  A.alGap = +(localStorage.getItem('sheets.algap') || 10);
  const bb = it => A.aabb(it);
  function units() {
    const its = A.selItems(), us = [];
    if (A.selGroup) { const m = its.filter(i => !A.isLocked(i)); if (m.length) us.push(m); }
    else its.filter(i => !A.isLocked(i)).forEach(i => us.push([i]));
    return us.map(items => {
      let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
      items.forEach(i => { const a = bb(i); l = Math.min(l, a.l); t = Math.min(t, a.t); r = Math.max(r, a.r); b = Math.max(b, a.b); });
      return { items, l, t, r, b, w: r - l, h: b - t };
    });
  }
  const refBox = us => {
    const d = A.doc;
    let ref = A.alRef; if (ref === 'sel' && us.length < 2) ref = 'page';
    if (ref === 'page') return { l: 0, t: 0, r: d.w, b: d.h };
    if (ref === 'margin') return { l: d.margin, t: d.margin, r: d.w - d.margin, b: d.h - d.margin };
    return { l: Math.min(...us.map(u => u.l)), t: Math.min(...us.map(u => u.t)), r: Math.max(...us.map(u => u.r)), b: Math.max(...us.map(u => u.b)) };
  };
  const move = (u, dx, dy) => { u.items.forEach(i => { i.x += dx; i.y += dy; }); };
  const done = () => { A.syncItems(); A.changed('items'); A.emit('item'); A.commit(); };

  A.align = k => {
    const us = units(); if (!us.length) { A.toast('אין אובייקטים שאפשר להזיז (נעולים?)'); return; }
    const R = refBox(us);
    us.forEach(u => {
      if (k === 'l') move(u, R.l - u.l, 0); else if (k === 'r') move(u, R.r - u.r, 0);
      else if (k === 'c') move(u, (R.l + R.r) / 2 - (u.l + u.r) / 2, 0);
      else if (k === 't') move(u, 0, R.t - u.t); else if (k === 'b') move(u, 0, R.b - u.b);
      else if (k === 'm') move(u, 0, (R.t + R.b) / 2 - (u.t + u.b) / 2);
    });
    done();
  };
  // חלוקה: מרווחים שווים בין היחידות (הקצוות נשארים; מול גיליון/שוליים – מתפרשות על כל הרוחב)
  A.distribute = axis => {
    const us = units(), h = axis === 'h', lo = h ? 'l' : 't', hi = h ? 'r' : 'b', sz = h ? 'w' : 'h';
    const abs = A.alRef !== 'sel';
    if (us.length < (abs ? 2 : 3)) { A.toast(abs ? 'בחרו לפחות שני אובייקטים' : 'לחלוקה בין הבחירה יש לבחור לפחות שלושה אובייקטים (או לשנות את היחס ל"גיליון"/"שוליים")'); return; }
    us.sort((a, b) => (a[lo] + a[hi]) - (b[lo] + b[hi]));
    const R = refBox(us), start = abs ? R[lo] : us[0][lo], end = abs ? R[hi] : us[us.length - 1][hi];
    const gap = (end - start - us.reduce((s, u) => s + u[sz], 0)) / (us.length - 1);
    let pos = start;
    us.forEach(u => { const d = pos - u[lo]; h ? move(u, d, 0) : move(u, 0, d); pos += u[sz] + gap; });
    done();
  };
  // מרווח קבוע: היחידה הראשונה נשארת, האחרות מסודרות אחריה במרווח נתון
  A.gapSet = axis => {
    const us = units(); if (us.length < 2) { A.toast('בחרו לפחות שני אובייקטים'); return; }
    const h = axis === 'h', lo = h ? 'l' : 't', hi = h ? 'r' : 'b', sz = h ? 'w' : 'h';
    us.sort((a, b) => (a[lo] + a[hi]) - (b[lo] + b[hi]));
    let pos = us[0][hi] + A.alGap; for (let i = 1; i < us.length; i++) { const d = pos - us[i][lo]; h ? move(us[i], d, 0) : move(us[i], 0, d); pos += us[i][sz] + A.alGap; }
    done();
  };

  const ic = (k) => {
    const L = 'currentColor', F = '#7fb0ff', s = (x) => `<svg width="18" height="18" viewBox="0 0 18 18">${x}</svg>`;
    const r = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${F}"/>`, ln = (x1, y1, x2, y2) => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${L}" stroke-width="1.5"/>`;
    return s({
      l: ln(2, 1, 2, 17) + r(4, 3, 11, 4) + r(4, 11, 7, 4), c: ln(9, 1, 9, 17) + r(3, 3, 12, 4) + r(5, 11, 8, 4), r: ln(16, 1, 16, 17) + r(3, 3, 11, 4) + r(7, 11, 7, 4),
      t: ln(1, 2, 17, 2) + r(3, 4, 4, 11) + r(11, 4, 4, 7), m: ln(1, 9, 17, 9) + r(3, 3, 4, 12) + r(11, 5, 4, 8), b: ln(1, 16, 17, 16) + r(3, 3, 4, 11) + r(11, 7, 4, 7),
      dh: ln(2, 1, 2, 17) + ln(16, 1, 16, 17) + r(7, 4, 4, 10), dv: ln(1, 2, 17, 2) + ln(1, 16, 17, 16) + r(4, 7, 10, 4),
      gh: r(2, 4, 4, 10) + r(11, 4, 4, 10) + `<path d="M6 9h5M7 7.5L6 9l1 1.5M10 7.5L11 9l-1 1.5" stroke="${L}" fill="none"/>`, gv: r(4, 2, 10, 4) + r(4, 11, 10, 4) + `<path d="M9 6v5M7.5 7L9 6l1.5 1M7.5 10L9 11l1.5-1" stroke="${L}" fill="none"/>`
    }[k]);
  };
  const T = { l: 'יישור לשמאל', c: 'מרכוז אופקי', r: 'יישור לימין', t: 'יישור למעלה', m: 'מרכוז אנכי', b: 'יישור למטה', dh: 'חלוקה אופקית – מרווחים שווים', dv: 'חלוקה אנכית – מרווחים שווים', gh: 'סידור אופקי במרווח קבוע', gv: 'סידור אנכי במרווח קבוע' };
  const btn = k => `<button class="alb" data-al="${k}" title="${T[k]}">${ic(k)}</button>`;
  A.alignHtml = single => `<div class="pbody alpnl"><div class="sub">יישור וחלוקה</div>
    <div class="row"><label>יחסית ל</label><select id="alRef" class="alsel">${single ? '' : `<option value="sel"${A.alRef === 'sel' ? ' selected' : ''}>הבחירה</option>`}<option value="page"${(A.alRef === 'page' || (single && A.alRef === 'sel')) ? ' selected' : ''}>הגיליון</option><option value="margin"${A.alRef === 'margin' ? ' selected' : ''}>השוליים</option></select></div>
    <div class="alrow">${['l', 'c', 'r'].map(btn).join('')}<span class="alsp"></span>${['t', 'm', 'b'].map(btn).join('')}</div>
    ${single ? '' : `<div class="alrow">${btn('dh')}${btn('dv')}<span class="alsp"></span>${btn('gh')}${btn('gv')}<input id="alGap" class="nsp" type="number" step="1" min="0" value="${A.alGap}" title="מרווח במ״מ"><span class="u">מ״מ</span></div>`}</div>`;

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-al]'); if (!b) return;
    const k = b.dataset.al; if (k === 'dh') A.distribute('h'); else if (k === 'dv') A.distribute('v'); else if (k === 'gh') A.gapSet('h'); else if (k === 'gv') A.gapSet('v'); else A.align(k);
  });
  document.addEventListener('change', e => {
    if (e.target.id === 'alRef') { A.alRef = e.target.value; localStorage.setItem('sheets.alref', A.alRef); }
    else if (e.target.id === 'alGap') { const v = parseFloat(e.target.value); if (v >= 0) { A.alGap = v; localStorage.setItem('sheets.algap', v); } }
  });
})();
