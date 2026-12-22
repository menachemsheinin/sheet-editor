/* צורות: ספריית צורות פרמטריות (כמו PowerPoint) עם נקודות שליטה (ידיות התאמה), מילוי, קו, חיצים לקווים.
   פריט: type:'shape', kind, adj:[...], flip:{x,y} (לקווים), ar:{s,e,z} (ראשי חצים), bg (מילוי), stroke.
   הצורה מוגדרת כנתיב (M/L/C/Z במ"מ בתוך המסגרת) – משמש לתצוגה (SVG), לייצוא PDF וקטורי ולרסטר (Path2D). */
(function () {
  const A = window.App, $ = id => document.getElementById(id), cv = $('canvas'), PT = 25.4 / 72;
  const M = (x, y) => ['M', x, y], L = (x, y) => ['L', x, y], C = (a, b, c, d, e, f) => ['C', a, b, c, d, e, f], Z = ['Z'];
  const poly = pts => pts.map((p, i) => i ? L(p[0], p[1]) : M(p[0], p[1])).concat([Z]);
  const K = 0.5522847498, mn = (w, h) => Math.min(w, h), cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const ell = (cx, cy, rx, ry) => [M(cx + rx, cy), C(cx + rx, cy + ry * K, cx + rx * K, cy + ry, cx, cy + ry), C(cx - rx * K, cy + ry, cx - rx, cy + ry * K, cx - rx, cy), C(cx - rx, cy - ry * K, cx - rx * K, cy - ry, cx, cy - ry), C(cx + rx * K, cy - ry, cx + rx, cy - ry * K, cx + rx, cy), Z];
  const rr = (x, y, w, h, r) => { r = cl(r, 0, Math.min(w, h) / 2); const k = r * (1 - K); return [M(x + r, y), L(x + w - r, y), C(x + w - k, y, x + w, y + k, x + w, y + r), L(x + w, y + h - r), C(x + w, y + h - k, x + w - k, y + h, x + w - r, y + h), L(x + r, y + h), C(x + k, y + h, x, y + h - k, x, y + h - r), L(x, y + r), C(x, y + k, x + k, y, x + r, y), Z]; };
  const adjd = (l, def, min, max, step = 0.01) => ({ l, def, min, max, step });

  const S = {}, CATS = [['lines', 'קווים וחיצים'], ['rects', 'מלבנים'], ['basic', 'צורות בסיסיות'], ['arrows', 'חיצים מלאים'], ['stars', 'כוכבים'], ['call', 'הסברים ותרשימי זרימה']];
  const def = (k, name, cat, adj, d, hs) => { S[k] = { k, name, cat, adj, d, hs: hs || (() => []) }; };
  const one = (i, p, set) => ({ i: [i], p, set });

  def('rect', 'מלבן', 'rects', [], (w, h) => poly([[0, 0], [w, 0], [w, h], [0, h]]));
  def('roundrect', 'מלבן מעוגל', 'rects', [adjd('עיגול פינות', 0.2, 0, 0.5)], (w, h, a) => rr(0, 0, w, h, a[0] * mn(w, h)), (w, h, a) => [one(0, [a[0] * mn(w, h), 0], x => [x / mn(w, h)])]);
  def('snip1', 'מלבן בפינה חתוכה', 'rects', [adjd('גודל חיתוך', 0.25, 0, 0.5)], (w, h, a) => { const c = a[0] * mn(w, h); return poly([[0, 0], [w - c, 0], [w, c], [w, h], [0, h]]); }, (w, h, a) => [one(0, [w - a[0] * mn(w, h), 0], x => [(w - x) / mn(w, h)])]);
  def('snip2', 'מלבן בפינות חתוכות באלכסון', 'rects', [adjd('גודל חיתוך', 0.25, 0, 0.5)], (w, h, a) => { const c = a[0] * mn(w, h); return poly([[c, 0], [w, 0], [w, h - c], [w - c, h], [0, h], [0, c]]); }, (w, h, a) => [one(0, [a[0] * mn(w, h), 0], x => [x / mn(w, h)])]);
  def('ellipse', 'אליפסה', 'basic', [], (w, h) => ell(w / 2, h / 2, w / 2, h / 2));
  def('triangle', 'משולש', 'basic', [adjd('מיקום הקודקוד', 0.5, 0, 1)], (w, h, a) => poly([[a[0] * w, 0], [w, h], [0, h]]), (w, h, a) => [one(0, [a[0] * w, 0], x => [x / w])]);
  def('rtriangle', 'משולש ישר-זווית', 'basic', [], (w, h) => poly([[0, 0], [w, h], [0, h]]));
  def('diamond', 'מעוין', 'basic', [], (w, h) => poly([[w / 2, 0], [w, h / 2], [w / 2, h], [0, h / 2]]));
  def('parallelogram', 'מקבילית', 'basic', [adjd('הטיה', 0.25, 0, 0.9)], (w, h, a) => { const o = a[0] * w; return poly([[o, 0], [w, 0], [w - o, h], [0, h]]); }, (w, h, a) => [one(0, [a[0] * w, 0], x => [x / w])]);
  def('trapezoid', 'טרפז', 'basic', [adjd('הטיה', 0.25, 0, 0.5)], (w, h, a) => { const o = a[0] * w; return poly([[o, 0], [w - o, 0], [w, h], [0, h]]); }, (w, h, a) => [one(0, [a[0] * w, 0], x => [x / w])]);
  def('pentagon', 'מחומש', 'basic', [], (w, h) => poly([0, 1, 2, 3, 4].map(i => { const t = (-90 + i * 72) * Math.PI / 180; return [w / 2 + w / 2 * Math.cos(t), h / 2 + h / 2 * Math.sin(t)]; })));
  def('hexagon', 'משושה', 'basic', [adjd('חיתוך צדדים', 0.25, 0, 0.5)], (w, h, a) => { const o = a[0] * w; return poly([[o, 0], [w - o, 0], [w, h / 2], [w - o, h], [o, h], [0, h / 2]]); }, (w, h, a) => [one(0, [a[0] * w, 0], x => [x / w])]);
  def('octagon', 'מתומן', 'basic', [adjd('חיתוך פינות', 0.29, 0, 0.5)], (w, h, a) => { const c = a[0] * mn(w, h); return poly([[c, 0], [w - c, 0], [w, c], [w, h - c], [w - c, h], [c, h], [0, h - c], [0, c]]); }, (w, h, a) => [one(0, [a[0] * mn(w, h), 0], x => [x / mn(w, h)])]);
  def('cross', 'פלוס', 'basic', [adjd('עובי זרועות', 0.33, 0, 0.5)], (w, h, a) => { const t = a[0] * mn(w, h); return poly([[t, 0], [w - t, 0], [w - t, t], [w, t], [w, h - t], [w - t, h - t], [w - t, h], [t, h], [t, h - t], [0, h - t], [0, t], [t, t]]); }, (w, h, a) => [one(0, [a[0] * mn(w, h), 0], x => [x / mn(w, h)])]);
  def('frame', 'מסגרת', 'basic', [adjd('עובי', 0.15, 0.02, 0.45)], (w, h, a) => { const t = a[0] * mn(w, h); return poly([[0, 0], [w, 0], [w, h], [0, h]]).concat(poly([[t, t], [w - t, t], [w - t, h - t], [t, h - t]])); }, (w, h, a) => [one(0, [a[0] * mn(w, h), h / 2], x => [x / mn(w, h)])]);
  def('donut', 'טבעת', 'basic', [adjd('עובי', 0.25, 0.02, 0.48)], (w, h, a) => { const t = a[0] * mn(w, h); return ell(w / 2, h / 2, w / 2, h / 2).concat(ell(w / 2, h / 2, Math.max(0.01, w / 2 - t), Math.max(0.01, h / 2 - t))); }, (w, h, a) => [one(0, [a[0] * mn(w, h), h / 2], x => [x / mn(w, h)])]);
  def('heart', 'לב', 'basic', [], (w, h) => { const P = (x, y) => [x * w, y * h]; const c = (a, b, d, e, f, g) => C(...P(a, b), ...P(d, e), ...P(f, g)); return [M(...P(0.5, 1)), c(0.2, 0.75, 0, 0.55, 0, 0.3), c(0, 0.12, 0.14, 0, 0.28, 0), c(0.4, 0, 0.47, 0.07, 0.5, 0.16), c(0.53, 0.07, 0.6, 0, 0.72, 0), c(0.86, 0, 1, 0.12, 1, 0.3), c(1, 0.55, 0.8, 0.75, 0.5, 1), Z]; });

  // חיצים מלאים: בונים כחץ ימינה במרחב קנוני ומסובבים/משקפים
  const mapA = (dir, w, h, x, y) => dir === 'l' ? [w - x, y] : dir === 'd' ? [y, x] : dir === 'u' ? [y, h - x] : [x, y];
  const invA = (dir, w, h, X, Y) => dir === 'l' ? [w - X, Y] : dir === 'd' ? [Y, X] : dir === 'u' ? [h - Y, X] : [X, Y];
  const arrow = (k, name, dir, dbl) => {
    const dims = (w, h) => (dir === 'r' || dir === 'l' || dir === 'lr') ? [w, h] : [h, w];
    const sd = dir === 'lr' ? 'r' : dir === 'ud' ? 'd' : dir;
    def(k, name, 'arrows', [adjd('עובי הגוף', 0.5, 0.05, 1), adjd('אורך ראש החץ', 0.5, 0.05, 1)], (w, h, a) => {
      const [Lc, Hc] = dims(w, h), sh = a[0] * Hc, hl = Math.min(a[1] * Math.min(Lc, Hc), dbl ? Lc / 2 : Lc), sy = (Hc - sh) / 2;
      const pts = dbl ? [[0, Hc / 2], [hl, 0], [hl, sy], [Lc - hl, sy], [Lc - hl, 0], [Lc, Hc / 2], [Lc - hl, Hc], [Lc - hl, Hc - sy], [hl, Hc - sy], [hl, Hc]] : [[0, sy], [Lc - hl, sy], [Lc - hl, 0], [Lc, Hc / 2], [Lc - hl, Hc], [Lc - hl, Hc - sy], [0, Hc - sy]];
      return poly(pts.map(p => mapA(sd, w, h, p[0], p[1])));
    }, (w, h, a) => {
      const [Lc, Hc] = dims(w, h), sh = a[0] * Hc, hl = Math.min(a[1] * Math.min(Lc, Hc), dbl ? Lc / 2 : Lc), sy = (Hc - sh) / 2, mm = Math.min(Lc, Hc);
      return [
        { i: [1], p: mapA(sd, w, h, Lc - hl, 0), set: (x, y) => { const [X] = invA(sd, w, h, x, y); return [(Lc - X) / mm]; } },
        { i: [0], p: mapA(sd, w, h, Lc * 0.3, sy), set: (x, y) => { const [, Y] = invA(sd, w, h, x, y); return [1 - 2 * Y / Hc]; } }
      ];
    });
  };
  arrow('arrowR', 'חץ ימינה', 'r'); arrow('arrowL', 'חץ שמאלה', 'l'); arrow('arrowU', 'חץ למעלה', 'u'); arrow('arrowD', 'חץ למטה', 'd'); arrow('arrowLR', 'חץ דו-כיווני אופקי', 'lr', true); arrow('arrowUD', 'חץ דו-כיווני אנכי', 'ud', true);
  def('chevron', 'שברון', 'arrows', [adjd('עומק', 0.4, 0.05, 0.9)], (w, h, a) => { const o = a[0] * w; return poly([[0, 0], [w - o, 0], [w, h / 2], [w - o, h], [0, h], [o, h / 2]]); }, (w, h, a) => [one(0, [w - a[0] * w, 0], x => [(w - x) / w])]);
  def('homeplate', 'מחומש-חץ', 'arrows', [adjd('אורך הראש', 0.4, 0.05, 0.9)], (w, h, a) => { const o = a[0] * w; return poly([[0, 0], [w - o, 0], [w, h / 2], [w - o, h], [0, h]]); }, (w, h, a) => [one(0, [w - a[0] * w, 0], x => [(w - x) / w])]);

  const star = (k, name, n, inner) => def(k, name, 'stars', [adjd('עומק הקצוות', inner, 0.1, 0.95)], (w, h, a) => poly(Array.from({ length: 2 * n }, (_, i) => { const t = (-90 + i * 180 / n) * Math.PI / 180, r = i % 2 ? a[0] : 1; return [w / 2 + w / 2 * r * Math.cos(t), h / 2 + h / 2 * r * Math.sin(t)]; })), (w, h, a) => {
    const t = (-90 + 180 / n) * Math.PI / 180; return [one(0, [w / 2 + w / 2 * a[0] * Math.cos(t), h / 2 + h / 2 * a[0] * Math.sin(t)], (x, y) => [Math.hypot((x - w / 2) / (w / 2), (y - h / 2) / (h / 2))])];
  });
  star('star4', 'כוכב 4 קצוות', 4, 0.38); star('star5', 'כוכב 5 קצוות', 5, 0.382); star('star6', 'כוכב 6 קצוות', 6, 0.55); star('star8', 'כוכב 8 קצוות', 8, 0.65);

  def('callout', 'בועת הסבר', 'call', [adjd('קצה X', 0.2, -1, 2), adjd('קצה Y', 1.4, -1, 2)], (w, h, a) => {
    const tx = a[0] * w, ty = a[1] * h, dxn = tx < 0 ? -a[0] : a[0] > 1 ? a[0] - 1 : 0, dyn = ty < 0 ? -a[1] : a[1] > 1 ? a[1] - 1 : 0;
    if (!dxn && !dyn) return poly([[0, 0], [w, 0], [w, h], [0, h]]);
    const bw = w * 0.22, bh = h * 0.22, bx = cl(tx, bw, w - bw), by = cl(ty, bh, h - bh), P = [[0, 0]];
    if (dyn >= dxn && ty < 0) P.push([bx - bw / 2, 0], [tx, ty], [bx + bw / 2, 0]);
    P.push([w, 0]);
    if (dyn < dxn && tx > w) P.push([w, by - bh / 2], [tx, ty], [w, by + bh / 2]);
    P.push([w, h]);
    if (dyn >= dxn && ty > h) P.push([bx + bw / 2, h], [tx, ty], [bx - bw / 2, h]);
    P.push([0, h]);
    if (dyn < dxn && tx < 0) P.push([0, by + bh / 2], [tx, ty], [0, by - bh / 2]);
    return poly(P);
  }, (w, h, a) => [{ i: [0, 1], p: [a[0] * w, a[1] * h], set: (x, y) => [x / w, y / h] }]);
  def('terminator', 'סיום (תרשים זרימה)', 'call', [], (w, h) => rr(0, 0, w, h, h / 2));
  def('document', 'מסמך', 'call', [], (w, h) => [M(0, 0), L(w, 0), L(w, h * 0.82), C(w * 0.83, h * 0.98, w * 0.66, h * 0.72, w * 0.5, h * 0.86), C(w * 0.33, h, w * 0.17, h * 0.76, 0, h * 0.9), Z]);

  // חיצי צפון (תתי-נתיבים: חצי כהה = צבע הקו, חצי בהיר = צבע המילוי)
  const arrowHalves = (cx, top, bot, hw, notch) => [
    { cmds: poly([[cx, top], [cx - hw, bot], [cx, notch]]), fill: 'stroke' }, { cmds: poly([[cx, top], [cx, notch], [cx + hw, bot]]), fill: 'main' }];
  def('north1', 'חץ צפון – פשוט', 'arch', [], (w, h) => arrowHalves(w / 2, 0, h, w / 2, h * 0.72));
  def('north2', 'חץ צפון – בעיגול', 'arch', [], (w, h) => [{ cmds: ell(w / 2, h / 2, w / 2, h / 2), fill: 'none' }].concat(arrowHalves(w / 2, h * 0.1, h * 0.88, w * 0.2, h * 0.68)));
  def('north3', 'חץ צפון – כוכב מצפן', 'arch', [adjd('עומק', 0.28, 0.1, 0.5)], (w, h, a) => {
    const cx = w / 2, cy = h / 2, T = [[cx, 0], [w, cy], [cx, h], [0, cy]], I = [[cx + cx * a[0], cy - cy * a[0]], [cx + cx * a[0], cy + cy * a[0]], [cx - cx * a[0], cy + cy * a[0]], [cx - cx * a[0], cy - cy * a[0]]], out = [];
    for (let k = 0; k < 4; k++) { out.push({ cmds: poly([T[k], I[(k + 3) % 4], [cx, cy]]), fill: 'main' }, { cmds: poly([T[k], I[k], [cx, cy]]), fill: 'stroke' }); }
    return out;
  });
  CATS.push(['arch', 'אדריכלות']);

  // קווים: נקודות הקצה הן פינות המסגרת (גרירת ידית פינה = הזזת קצה)
  const LINES = { line: 'קו ישר', elbow: 'מחבר זוויתי', curve: 'קו מעוקל' };
  Object.keys(LINES).forEach(k => { S[k] = { k, name: LINES[k], cat: 'lines', line: true, adj: k === 'line' ? [] : [adjd('מיקום הפיתול', 0.5, 0.05, 0.95)], hs: (w, h, a, it) => k === 'line' ? [] : [{ i: [0], p: [lineEnds(it, w, h).s.x + (lineEnds(it, w, h).e.x - lineEnds(it, w, h).s.x) * a[0], (lineEnds(it, w, h).s.y + lineEnds(it, w, h).e.y) / 2], set: x => { const { s, e } = lineEnds(it, w, h); return [(x - s.x) / ((e.x - s.x) || 1)]; } }] }; });
  S.path = { k: 'path', name: 'קו', cat: 'hid', line: true, adj: [], hs: () => [] };
  A.isLineKind = k => !!(S[k] && S[k].line);
  const lineEnds = (it, w, h) => { const f = it.flip || {}; return { s: { x: f.x ? w : 0, y: f.y ? h : 0 }, e: { x: f.x ? 0 : w, y: f.y ? 0 : h } }; };

  A.shapeInfo = k => S[k];
  A.shapeList = () => S;
  A.shapeAdj = it => { const s = S[it.kind]; return s ? s.adj : []; };
  const adjOf = it => { const s = S[it.kind]; return s.adj.map((a, i) => (it.adj && it.adj[i] != null) ? it.adj[i] : a.def); };

  A.shapeKit = { M, L, C, Z, poly, ell, PT, head: (subs, p, d, t, hl, hw) => {
    if (!t || t === 'none') return; const n = [-d[1], d[0]], B = { x: p.x - d[0] * hl, y: p.y - d[1] * hl };
    if (t === 'triangle') subs.push({ cmds: poly([[p.x, p.y], [B.x + n[0] * hw, B.y + n[1] * hw], [B.x - n[0] * hw, B.y - n[1] * hw]]), fill: 'stroke' });
    else if (t === 'open') subs.push({ cmds: [M(B.x + n[0] * hw, B.y + n[1] * hw), L(p.x, p.y), L(B.x - n[0] * hw, B.y - n[1] * hw)], fill: 'none' });
    else if (t === 'diamond') { const c = { x: p.x - d[0] * hl / 2, y: p.y - d[1] * hl / 2 }; subs.push({ cmds: poly([[p.x, p.y], [c.x + n[0] * hw, c.y + n[1] * hw], [p.x - d[0] * hl, p.y - d[1] * hl], [c.x - n[0] * hw, c.y - n[1] * hw]]), fill: 'stroke' }); }
    else if (t === 'oval') { const c = { x: p.x - d[0] * hl / 2, y: p.y - d[1] * hl / 2 }; subs.push({ cmds: ell(c.x, c.y, hl / 2, hw), fill: 'stroke' }); }
  } };
  /* ---- גיאומטריה מלאה (כולל ראשי חצים) ---- */
  A.shapeSubs = it => {
    const s = S[it.kind]; if (!s) return [];
    if (it.kind === 'path') return A.pathSubs(it);
    const w = Math.max(it.w, 0.01), h = Math.max(it.h, 0.01), a = adjOf(it);
    if (!s.line) { const r = s.d(w, h, a); return (r.length && r[0].cmds) ? r : [{ cmds: r, fill: 'main' }]; }
    const { s: p0, e: p1 } = lineEnds(it, w, h), lw = Math.max(0.3, ((it.stroke && it.stroke.w) || 1) * PT), ar = it.ar || {}, z = ar.z || 1, hl = Math.max(3, lw * 7) * z, hw = hl * 0.45;
    let dS, dE;
    if (it.kind === 'line') { const l = Math.hypot(p1.x - p0.x, p1.y - p0.y) || 1; dE = [(p1.x - p0.x) / l, (p1.y - p0.y) / l]; dS = [-dE[0], -dE[1]]; }
    else { const sg = Math.sign(p1.x - p0.x) || 1; dE = [sg, 0]; dS = [-sg, 0]; }
    const subs = [], cut = t => t === 'triangle' ? hl : (t === 'diamond' || t === 'oval') ? hl * 0.5 : 0;
    let q0 = { ...p0 }, q1 = { ...p1 };
    if (it.kind === 'line') { const cs = cut(ar.s), ce = cut(ar.e); q0 = { x: p0.x - dS[0] * cs, y: p0.y - dS[1] * cs }; q1 = { x: p1.x - dE[0] * ce, y: p1.y - dE[1] * ce }; }
    let main;
    if (it.kind === 'line') main = [M(q0.x, q0.y), L(q1.x, q1.y)];
    else if (it.kind === 'elbow') { const mx = p0.x + (p1.x - p0.x) * a[0]; main = [M(p0.x, p0.y), L(mx, p0.y), L(mx, p1.y), L(p1.x, p1.y)]; }
    else { const mx = p0.x + (p1.x - p0.x) * a[0]; main = [M(p0.x, p0.y), C(mx, p0.y, mx, p1.y, p1.x, p1.y)]; }
    subs.push({ cmds: main, fill: 'none' });
    const head = (p, d, t) => A.shapeKit.head(subs, p, d, t, hl, hw);
    head(p0, dS, ar.s); head(p1, dE, ar.e);
    return subs;
  };
  const num = n => +n.toFixed(3);
  A.cmdsToD = cmds => cmds.map(c => c[0] + (c.length > 1 ? ' ' + c.slice(1).map(num).join(' ') : '')).join(' ');

  /* ---- תצוגה על הגיליון ---- */
  A.shapePaint = (it, el, shp) => {
    shp.style.cssText = 'display:block;position:absolute;inset:0;pointer-events:none';
    el.style.overflow = 'visible';
    const w = Math.max(it.w, 0.01), h = Math.max(it.h, 0.01), sk = it.stroke || { w: 0 }, ls = A.styleById(sk.style || 'solid'), lw = (sk.w || 0) * PT, dash = ls.dash.length ? ls.dash.map(v => Math.max(v, 0.01) * PT).join(' ') : '';
    const sc = sk.c || '#000000';
    const paths = A.shapeSubs(it).map(p => {
      const fill = p.fill === 'main' ? (it.bg || 'none') : p.fill === 'stroke' ? sc : 'none';
      return `<path d="${A.cmdsToD(p.cmds)}" fill="${fill}" fill-rule="evenodd" stroke="${lw > 0 ? sc : 'none'}" stroke-width="${lw}" stroke-linecap="${ls.cap}" stroke-linejoin="${p.fill === 'stroke' ? 'miter' : 'round'}"${dash && p.fill !== 'stroke' ? ` stroke-dasharray="${dash}"` : ''}/>`;
    }).join('');
    shp.innerHTML = `<svg width="${Math.max(1, w * A.PX)}" height="${Math.max(1, h * A.PX)}" style="position:absolute;left:0;top:0;overflow:visible"><g transform="scale(${A.PX})">${paths}</g></svg>`;
  };

  /* ---- ידיות התאמה (נקודות שליטה) ---- */
  A.shapeHandles = it => {
    const s = S[it.kind]; if (!s) return [];
    if (it.kind === 'path') return A.pathGrips(it);
    const w = Math.max(it.w, 0.01), h = Math.max(it.h, 0.01), hs = s.hs(w, h, adjOf(it), it);
    if (!s.line) return hs;
    const e = lineEnds(it, w, h);   // ידיות קצה: גרירה מזיזה נקודה אחת של הקו
    return [{ end: 's', p: [e.s.x, e.s.y] }, { end: 'e', p: [e.e.x, e.e.y] }].concat(hs);
  };
  const toSheet = (it, lx, ly) => { const r = (it.rot || 0) * Math.PI / 180, c = Math.cos(r), n = Math.sin(r), dx = lx - it.w / 2, dy = ly - it.h / 2; return { x: it.x + it.w / 2 + dx * c - dy * n, y: it.y + it.h / 2 + dx * n + dy * c }; };
  A.shapeSetAdj = (it, hd, lx, ly, ev) => {
    if (hd.end) {
      const e = lineEnds(it, Math.max(it.w, 0.01), Math.max(it.h, 0.01)), other = toSheet(it, (hd.end === 's' ? e.e : e.s).x, (hd.end === 's' ? e.e : e.s).y);
      let q = toSheet(it, lx, ly);
      if (ev && ev.shiftKey) { const dx = q.x - other.x, dy = q.y - other.y, a = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * Math.PI / 4, l = Math.hypot(dx, dy); q = { x: other.x + Math.cos(a) * l, y: other.y + Math.sin(a) * l }; }
      const s = hd.end === 's' ? q : other, f = hd.end === 's' ? other : q;
      it.rot = 0; it.x = Math.min(s.x, f.x); it.y = Math.min(s.y, f.y); it.w = Math.abs(s.x - f.x); it.h = Math.abs(s.y - f.y);
      it.flip = { x: s.x > f.x, y: s.y > f.y }; return;
    }
    const s = S[it.kind], vals = hd.set(lx, ly); it.adj = adjOf(it);
    hd.i.forEach((idx, j) => { const sp = s.adj[idx]; it.adj[idx] = cl(vals[j], sp.min, sp.max); });
  };

  /* ---- ייצוא: PDF (וקטורי) ורסטר ---- */
  A.shapePdf = (P, it, ops) => {
    const sk = it.stroke || { w: 0 }, ls = A.styleById(sk.style || 'solid'), lw = (sk.w || 0) * PT, hx = c => { const h = (c || '#000000').replace('#', ''); return [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255]; };
    ops.push(P.concatTransformationMatrix(1, 0, 0, 1, -it.w / 2, -it.h / 2));
    A.shapeSubs(it).forEach(p => {
      const fillCol = p.fill === 'main' ? it.bg : p.fill === 'stroke' ? (sk.c || '#000000') : null, doStroke = lw > 0;
      if (!fillCol && !doStroke) return;
      ops.push(P.pushGraphicsState());
      if (fillCol) ops.push(P.setFillingRgbColor(...hx(fillCol)));
      if (doStroke) { ops.push(P.setStrokingRgbColor(...hx(sk.c)), P.setLineWidth(+lw.toFixed(4)), P.setLineCap(ls.cap === 'round' ? 1 : ls.cap === 'square' ? 2 : 0)); if (ls.dash.length && p.fill !== 'stroke') ops.push(P.setDashPattern(ls.dash.map(v => +(Math.max(v, 0.01) * PT).toFixed(4)), 0)); }
      p.cmds.forEach(c => ops.push(c[0] === 'M' ? P.moveTo(c[1], c[2]) : c[0] === 'L' ? P.lineTo(c[1], c[2]) : c[0] === 'C' ? P.appendBezierCurve(c[1], c[2], c[3], c[4], c[5], c[6]) : P.closePath()));
      ops.push(fillCol && doStroke ? P.fillAndStroke() : fillCol ? P.fill() : P.stroke());
      ops.push(P.popGraphicsState());
    });
  };
  A.shapeDraw2D = (g, it) => {
    const sk = it.stroke || { w: 0 }, ls = A.styleById(sk.style || 'solid'), lw = (sk.w || 0) * PT;
    g.save(); g.translate(-it.w / 2, -it.h / 2);
    A.shapeSubs(it).forEach(p => {
      const path = new Path2D(A.cmdsToD(p.cmds)), fillCol = p.fill === 'main' ? it.bg : p.fill === 'stroke' ? (sk.c || '#000') : null;
      if (fillCol) { g.fillStyle = fillCol; g.fill(path, 'evenodd'); }
      if (lw > 0) { g.strokeStyle = sk.c; g.lineWidth = lw; g.lineCap = ls.cap; g.lineJoin = p.fill === 'stroke' ? 'miter' : 'round'; g.setLineDash(p.fill === 'stroke' ? [] : ls.dash.map(v => Math.max(v, 0.01) * PT)); g.stroke(path); }
    });
    g.restore();
  };

  /* ---- ספריית הצורות (חלון בחירה) ---- */
  const PRESETS = [['line', {}], ['line', { e: 'triangle' }], ['line', { s: 'triangle', e: 'triangle' }], ['elbow', {}], ['elbow', { e: 'triangle' }], ['curve', {}], ['curve', { e: 'triangle' }]];
  const icon = (k, ar) => {
    const it = { kind: k, w: 30, h: 20, adj: null, bg: '#9fc5e8', stroke: { w: 1.6, c: '#2f5597', style: 'solid' }, flip: S[k].line ? { x: false, y: true } : null, ar };
    if (S[k].line) { it.bg = null; it.stroke.c = 'currentColor'; }
    const paths = A.shapeSubs(it).map(p => `<path d="${A.cmdsToD(p.cmds)}" fill="${p.fill === 'main' ? (it.bg || 'none') : p.fill === 'stroke' ? it.stroke.c : 'none'}" fill-rule="evenodd" stroke="${it.stroke.c}" stroke-width="${1.6 * PT * 1.4}" stroke-linejoin="round"/>`).join('');
    return `<svg viewBox="-2 -2 34 24" width="34" height="24">${paths}</svg>`;
  };
  let gal = null;
  const closeGal = () => { if (gal) { gal.remove(); gal = null; document.removeEventListener('pointerdown', away, true); } };
  const away = e => { if (gal && !gal.contains(e.target) && e.target.id !== 'btnShapes') closeGal(); };
  A.openShapes = btn => {
    if (gal) { closeGal(); return; }
    gal = document.createElement('div'); gal.className = 'shpop';
    CATS.forEach(([cid, cname]) => {
      const h = document.createElement('div'); h.className = 'sh'; h.textContent = cname; gal.appendChild(h);
      const grid = document.createElement('div'); grid.className = 'sg';
      (cid === 'lines' ? PRESETS : Object.keys(S).filter(k => S[k].cat === cid).map(k => [k, {}])).forEach(([k, ar]) => {
        const b = document.createElement('button'); b.className = 'si'; b.innerHTML = icon(k, ar); b.title = S[k].name + (ar.e || ar.s ? ' עם חץ' : '');
        b.onclick = () => { closeGal(); A.shapeKind = k; A.shapeArrows = ar; A.setTool('shape'); A.toast(S[k].line ? 'לחצו על נקודות הקו אחת אחרי השנייה · Enter או לחיצה ימנית = סיום · הקלידו אורך ו-Enter · F8 = אורתו' : 'גררו על הגיליון ליצירת הצורה (Shift = יחס קבוע · Esc לביטול)'); };
        grid.appendChild(b);
      });
      if (cid === 'arch') {
        const b = document.createElement('button'); b.className = 'btn outline'; b.style.cssText = 'grid-column:1/-1;margin-top:4px'; b.textContent = '📏 סרגל קנ״מ גרפי…'; b.onclick = () => { closeGal(); A.openScaleBar(); }; grid.appendChild(b);
      }
      gal.appendChild(grid);
    });
    document.body.appendChild(gal);
    const r = btn.getBoundingClientRect(); gal.style.top = r.bottom + 4 + 'px'; gal.style.left = Math.max(6, Math.min(r.left, innerWidth - gal.offsetWidth - 6)) + 'px';
    document.addEventListener('pointerdown', away, true);
  };

  /* ---- יצירה בגרירה ---- */
  function create(x, y, w, h, flip) {
    const k = A.shapeKind, s = S[k], line = s.line, D = A.doc;
    const it = {
      id: A.uid(), type: 'shape', kind: k, name: s.name, adj: s.adj.map(a => a.def), flip: line ? flip : null, ar: line ? Object.assign({ s: 'none', e: 'none', z: 1 }, A.shapeArrows) : null,
      x, y, w, h, rot: 0, shape: 'rect', bg: line ? null : /^north/.test(k) ? '#ffffff' : '#5b9bd5', stroke: line ? { w: 3, c: '#000000', style: 'solid' } : /^north/.test(k) ? { w: 1, c: '#000000', style: 'solid' } : { w: 1.5, c: '#2f5597', style: 'solid' },
      opacity: 100, blend: 'normal', visible: true, locked: false, c: { cx: w / 2, cy: h / 2, w, h, rot: 0 }
    };
    D.items.push(it); A.changed('struct'); return it;
  }
  cv.addEventListener('pointerdown', e => {
    if (A.tool !== 'shape' || e.button !== 0 || A.space) return;
    e.stopPropagation(); e.preventDefault();
    if (S[A.shapeKind].line) { A.pathDraw(A.shapeKind, e); return; }
    const p = A.toMM(e.clientX, e.clientY), r = cv.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY; let box = null;
    const k = A.shapeKind, line = S[k].line;
    const geo = ev => {
      const q = A.toMM(ev.clientX, ev.clientY); let dx = q.x - p.x, dy = q.y - p.y;
      if (ev.shiftKey) { if (line) { const ang = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * Math.PI / 4, l = Math.hypot(dx, dy); dx = Math.cos(ang) * l; dy = Math.sin(ang) * l; } else { const m = Math.max(Math.abs(dx), Math.abs(dy)); dx = Math.sign(dx || 1) * m; dy = Math.sign(dy || 1) * m; } }
      return { dx, dy };
    };
    const mv = ev => {
      if (!box && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 5) return;
      if (!box) { box = document.createElement(line ? 'div' : 'div'); box.className = line ? 'lineprev' : 'marquee'; cv.appendChild(box); }
      const g = geo(ev), V = A.view, kk = A.PX * V.s, l = Math.min(p.x, p.x + g.dx), t = Math.min(p.y, p.y + g.dy);
      if (line) {
        const x1 = V.x + p.x * kk, y1 = V.y + p.y * kk, x2 = x1 + g.dx * kk, y2 = y1 + g.dy * kk, len = Math.hypot(x2 - x1, y2 - y1), ang = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
        box.style.cssText = `left:${x1}px;top:${y1}px;width:${len}px;transform:rotate(${ang}deg)`; return;
      }
      box.style.cssText = `left:${V.x + l * kk}px;top:${V.y + t * kk}px;width:${Math.abs(g.dx) * kk}px;height:${Math.abs(g.dy) * kk}px`;
    };
    const up = ev => {
      removeEventListener('pointermove', mv); removeEventListener('pointerup', up); if (box) box.remove();
      let dx, dy;
      if (box) { const g = geo(ev); dx = g.dx; dy = g.dy; } else { const d = Math.max(20, A.doc.w * 0.12); dx = d; dy = line ? 0 : d * 0.7; }
      if (/^north/.test(k) && !box) { dx = 25; dy = 25; }
      const w = Math.abs(dx), h = Math.abs(dy), it = create(Math.min(p.x, p.x + dx) - (box ? 0 : w / 2), Math.min(p.y, p.y + dy) - (box ? 0 : h / 2), w, h, { x: dx < 0, y: dy < 0 });
      const grouped = A.afterShape && A.afterShape(it);
      A.setTool('select'); if (!grouped) A.select(it.id, 'frame'); A.commit();
    };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
  }, true);

  /* ---- פאנל מאפיינים ---- */
  const sl = (id, label, min, max, step, unit) => `<div class="row"><label>${label}</label><input id="${id}R" type="range" min="${min}" max="${max}" step="${step}"><input id="${id}" class="nsp" type="number" step="${step}"><span class="u">${unit}</span></div>`;
  const AR = [['none', 'ללא'], ['triangle', '▶'], ['open', '›'], ['diamond', '◆'], ['oval', '●']];
  A.shapePanelHtml = it => {
    const s = S[it.kind]; if (!s) return '';
    return `<div class="pbody" style="padding-bottom:4px"><div class="sub">${s.name}</div>
    ${s.adj.map((a, i) => sl('shA' + i, a.l, a.min, a.max, a.step, '').replace('<span class="u"></span>', '')).join('')}
    ${s.line ? `<div class="row"><label>ראש בתחילה</label><div class="seg" id="shArS">${AR.map(([v, l]) => `<button data-v="${v}">${l}</button>`).join('')}</div></div>
    <div class="row"><label>ראש בסוף</label><div class="seg" id="shArE">${AR.map(([v, l]) => `<button data-v="${v}">${l}</button>`).join('')}</div></div>
    ${sl('shZ', 'גודל ראשים', 0.5, 4, 0.1, '×')}
    ${it.kind === 'path' ? `<div class="row"><label>נתיב</label><button class="mini" id="shClose" title="חיבור הנקודה האחרונה לראשונה (מאפשר מילוי)">▱ סגור</button><button class="mini" id="shSmooth" title="עקומה חלקה שעוברת דרך הנקודות">〰 חלק</button><button class="mini" id="shRev" title="היפוך כיוון הנתיב (מחליף ראשי חצים)">⇄ הפוך כיוון</button></div>` : `<div class="row"><label></label><button class="mini" id="shFlipX">⇄ היפוך אופקי</button><button class="mini" id="shFlipY">⇅ היפוך אנכי</button></div>`}` : ''}
    <div class="note" style="margin:6px 0">${it.kind === 'path' ? 'גררו ריבוע בקודקוד להזזת נקודה, ועיגול באמצע קטע להוספת נקודה. Delete או קליק ימני על נקודה מוחקים אותה.' : 'גררו את הידיות הצהובות על הצורה כדי לשנות את צורתה' + (s.line ? '. גררו את העיגולים בקצות הקו להזזת כל נקודה (Shift = זווית קבועה)' : '') + '.'}</div></div>`;
  };
  A.shapePanelBind = (box, it) => {
    const $b = s => box.querySelector(s), gi = () => A.item(), s = S[it.kind]; if (!$b('.sub')) return;
    const upd = (fn, commit = true) => { const i = gi(); if (!i) return; fn(i); A.refreshItem(i); if (commit) A.commit(); };
    s.adj.forEach((a, idx) => {
      const R = $b('#shA' + idx + 'R'), N = $b('#shA' + idx);
      R.oninput = e => upd(i => { i.adj = adjOf(i); i.adj[idx] = +e.target.value; }, false); R.onchange = () => A.commit();
      N.onchange = e => { const v = parseFloat(e.target.value); if (!isNaN(v)) upd(i => { i.adj = adjOf(i); i.adj[idx] = cl(v, a.min, a.max); }); };
    });
    if (s.line) {
      $b('#shArS').querySelectorAll('button').forEach(b => b.onclick = () => upd(i => { i.ar = i.ar || {}; i.ar.s = b.dataset.v; }));
      $b('#shArE').querySelectorAll('button').forEach(b => b.onclick = () => upd(i => { i.ar = i.ar || {}; i.ar.e = b.dataset.v; }));
      const z = $b('#shZR'), zn = $b('#shZ'); z.oninput = e => upd(i => { i.ar = i.ar || {}; i.ar.z = +e.target.value; }, false); z.onchange = () => A.commit();
      zn.onchange = e => { const v = parseFloat(e.target.value); if (v > 0) upd(i => { i.ar = i.ar || {}; i.ar.z = v; }); };
      if ($b('#shFlipX')) { $b('#shFlipX').onclick = () => upd(i => { i.flip = i.flip || {}; i.flip.x = !i.flip.x; }); $b('#shFlipY').onclick = () => upd(i => { i.flip = i.flip || {}; i.flip.y = !i.flip.y; }); }
      if ($b('#shClose')) { $b('#shClose').onclick = () => upd(i => A.pathOps.close(i)); $b('#shSmooth').onclick = () => upd(i => A.pathOps.smooth(i)); $b('#shRev').onclick = () => upd(i => A.pathOps.reverse(i)); }
    }
  };
  A.shapePanelSoft = (box, it) => {
    const q = x => box.querySelector(x), s = S[it.kind]; if (!s || !q('.sub')) return; const ae = document.activeElement, a = adjOf(it);
    s.adj.forEach((sp, i) => { const n = q('#shA' + i), r = q('#shA' + i + 'R'); if (!n) return; r.min = sp.min; r.max = sp.max; r.step = sp.step; r.value = a[i]; if (ae !== n) n.value = +(+a[i]).toFixed(3); });
    if (s.line) {
      const ar = it.ar || {}; q('#shArS').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === (ar.s || 'none'))); q('#shArE').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === (ar.e || 'none')));
      q('#shZR').value = ar.z || 1; if (ae !== q('#shZ')) q('#shZ').value = ar.z || 1;
      if (q('#shClose')) { q('#shClose').classList.toggle('on', !!it.closed); q('#shSmooth').classList.toggle('on', !!it.smooth); }
    }
  };
})();
