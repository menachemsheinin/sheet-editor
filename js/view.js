/* תצוגה: זום, הזזה, סרגלים וקווי עזר */
(function () {
  const A = window.App, PX = A.PX;
  const $ = id => document.getElementById(id);
  const cv = $('canvas'), world = $('world'), pageEl = $('page'), marginEl = $('margin');
  const rH = $('rulerH'), rV = $('rulerV'), gLayer = $('guides'), tip = $('gtip');
  const V = A.view = { s: 0.3, x: 0, y: 0 };
  const MIN = 0.02, MAX = 32, T = 20; // T = עובי סרגל
  A.tool = 'select';
  const clamp = s => Math.min(MAX, Math.max(MIN, s));
  let mouse = null; // מיקום העכבר ביחס לקנבס

  A.toMM = (cx, cy) => {
    const r = cv.getBoundingClientRect();
    return { x: (cx - r.left - V.x) / (V.s * PX), y: (cy - r.top - V.y) / (V.s * PX) };
  };

  /* ---------- מסמך -> DOM ---------- */
  function applyDoc() {
    const d = A.doc;
    pageEl.style.width = d.w * PX + 'px';
    pageEl.style.height = d.h * PX + 'px';
    pageEl.style.background = d.bg;
    marginEl.style.display = d.showMargin && d.margin > 0 ? 'block' : 'none';
    marginEl.style.inset = d.margin * PX + 'px';
    draw();
  }

  /* ---------- זום והזזה ---------- */
  /* will-change רק בזמן תנועה (חלק), ומוסר אחרי עצירה – כך הדפדפן מצייר מחדש בחדות מלאה ברמת הזום הנוכחית */
  let wcT = 0;
  function applyView() {
    world.style.willChange = 'transform'; clearTimeout(wcT); wcT = setTimeout(() => { world.style.willChange = ''; }, 160);
    world.style.transform = `translate(${V.x}px,${V.y}px) scale(${V.s})`;
    draw();
    A.emit('view');
  }
  A.fit = () => {
    const r = cv.getBoundingClientRect(), pw = A.doc.w * PX, ph = A.doc.h * PX, pad = 48;
    V.s = clamp(Math.min((r.width - pad * 2) / pw, (r.height - pad * 2) / ph));
    V.x = (r.width - pw * V.s) / 2;
    V.y = (r.height - ph * V.s) / 2;
    applyView();
  };
  A.zoomAt = (ns, cx, cy) => {
    ns = clamp(ns);
    const r = cv.getBoundingClientRect(), px = cx - r.left, py = cy - r.top;
    V.x = px - (px - V.x) * ns / V.s;
    V.y = py - (py - V.y) * ns / V.s;
    V.s = ns;
    applyView();
  };
  A.zoomCenter = ns => { const r = cv.getBoundingClientRect(); A.zoomAt(ns, r.left + r.width / 2, r.top + r.height / 2); };
  A.zoomBy = f => A.zoomCenter(V.s * f);
  A.sliderToZoom = v => MIN * Math.pow(MAX / MIN, v / 1000);
  A.zoomToSlider = s => 1000 * Math.log(s / MIN) / Math.log(MAX / MIN);

  cv.addEventListener('wheel', e => {
    e.preventDefault();
    if (e.shiftKey) { V.x -= e.deltaY; applyView(); return; }
    A.zoomAt(V.s * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), e.clientX, e.clientY);
  }, { passive: false });

  let space = false, pan = null; A.space = false;
  addEventListener('keydown', e => {
    if (e.code === 'Space' && !e.target.matches?.('input[type=number],input[type=text],textarea')) { space = A.space = true; cv.classList.add('pan'); e.preventDefault(); }
  });
  addEventListener('keyup', e => { if (e.code === 'Space') { space = A.space = false; cv.classList.remove('pan'); } });

  cv.addEventListener('pointerdown', e => {
    if (e.button === 1 || space) {
      pan = { x: e.clientX - V.x, y: e.clientY - V.y };
      cv.setPointerCapture(e.pointerId);
      cv.classList.add('panning');
      e.preventDefault();
    }
  });
  cv.addEventListener('pointermove', e => {
    if (pan) { V.x = e.clientX - pan.x; V.y = e.clientY - pan.y; applyView(); }
  });
  const endPan = () => { pan = null; cv.classList.remove('panning'); };
  cv.addEventListener('pointerup', endPan);
  cv.addEventListener('pointercancel', endPan);

  // מיקום סמן
  let raf = 0;
  cv.addEventListener('pointermove', e => {
    const r = cv.getBoundingClientRect();
    mouse = { x: e.clientX - r.left, y: e.clientY - r.top };
    if (!raf) raf = requestAnimationFrame(() => { raf = 0; drawRulers(); const m = A.toMM(e.clientX, e.clientY); A.emit('cursor', m); });
  });
  cv.addEventListener('pointerleave', () => { mouse = null; drawRulers(); A.emit('cursor', null); });

  /* ---------- סרגלים ---------- */
  function prep(c) {
    const dpr = devicePixelRatio || 1, w = c.clientWidth, h = c.clientHeight;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    const g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    return g;
  }
  function majorStepMM() {
    const f = A.UNITS[A.doc.unit].f;
    const minU = 70 / (V.s * PX) / f;               // בצעדי יחידה
    const p = Math.pow(10, Math.floor(Math.log10(minU)));
    for (const m of [1, 2, 5, 10]) if (m * p >= minU) return m * p * f;
    return 10 * p * f;
  }
  function ruler(c, horiz) {
    const g = prep(c), W = c.clientWidth, H = c.clientHeight, len = horiz ? W : H;
    const cs = getComputedStyle(document.documentElement), cv = n => cs.getPropertyValue(n).trim();
    g.fillStyle = cv('--r-bg') || '#2f3136'; g.fillRect(0, 0, W, H);
    const off = horiz ? V.x : V.y, k = PX * V.s, size = horiz ? A.doc.w : A.doc.h;
    g.fillStyle = cv('--r-page') || '#3d4047';
    if (horiz) g.fillRect(off, 0, size * k, H); else g.fillRect(0, off, W, size * k);
    const f = A.UNITS[A.doc.unit].f, major = majorStepMM(), sub = major / 10;
    const i0 = Math.floor((-off / k) / sub), i1 = Math.ceil(((len - off) / k) / sub);
    g.strokeStyle = cv('--r-tick') || '#8a8e96'; g.fillStyle = '#b4b8bf'; g.font = '10px Heebo,Arial'; g.textBaseline = 'top'; g.lineWidth = 1;
    g.beginPath();
    for (let i = i0; i <= i1; i++) {
      const p = Math.round(off + i * sub * k) + 0.5;
      const isMajor = i % 10 === 0, isHalf = i % 5 === 0;
      const l = isMajor ? 13 : isHalf ? 8 : 4;
      if (horiz) { g.moveTo(p, T); g.lineTo(p, T - l); } else { g.moveTo(0, p); g.lineTo(l, p); }
    }
    g.stroke();
    g.fillStyle = cv('--r-txt') || '#c9ccd2';
    for (let i = i0; i <= i1; i++) {
      if (i % 10) continue;
      const p = Math.round(off + i * sub * k) + 0.5, txt = A.num(i * sub / f, 3);
      if (horiz) g.fillText(txt, p + 3, 1);
      else { g.save(); g.translate(2, p - 3); g.rotate(-Math.PI / 2); g.fillText(txt, 0, 0); g.restore(); }
    }
    if (mouse) {   // סמן העכבר
      g.strokeStyle = cv('--r-mark') || '#ff5a5a'; g.beginPath();
      if (horiz) { g.moveTo(mouse.x + .5, 0); g.lineTo(mouse.x + .5, T); } else { g.moveTo(0, mouse.y + .5); g.lineTo(T, mouse.y + .5); }
      g.stroke();
    }
  }
  function drawRulers() { ruler(rH, true); ruler(rV, false); }
  new ResizeObserver(draw).observe(cv);

  /* ---------- קווי עזר ---------- */
  const gdivs = [];
  const round1 = v => Math.round(v * 10000) / 10000;
  // הצמדה: לשנתות הסרגל (תחושת "קליק"), ולקצוות הגיליון והשוליים. 
  function snapGuide(o, pos, free) {
    if (free) return Math.round(pos * 10) / 10;
    const k = PX * V.s, size = o === 'v' ? A.doc.w : A.doc.h, m = A.doc.margin;
    for (const c of [0, size, m, size - m]) if (Math.abs(pos - c) * k < 7) return c;
    const step = majorStepMM() / 10;
    return round1(Math.round(pos / step) * step);
  }
  function syncGuides() {
    const G = A.doc.guides, show = A.doc.showGuides;
    while (gdivs.length < G.length) {
      const d = document.createElement('div');
      d.addEventListener('pointerdown', e => { if (e.button === 0 && !space) { if (A.dimPick && A.dimPick(gdivs.indexOf(d), e)) { e.preventDefault(); e.stopPropagation(); return; } e.preventDefault(); e.stopPropagation(); dragGuide(gdivs.indexOf(d), e); } });
      gLayer.appendChild(d); gdivs.push(d);
    }
    while (gdivs.length > G.length) gdivs.pop().remove();
    G.forEach((g, i) => {
      const d = gdivs[i];
      d.className = 'guide ' + g.o;
      d.style.display = show ? 'block' : 'none';
      if (g.o === 'v') { d.style.left = (V.x + g.pos * PX * V.s) + 'px'; d.style.top = ''; }
      else { d.style.top = (V.y + g.pos * PX * V.s) + 'px'; d.style.left = ''; }
    });
    A.emit('gsync');
  }
  function dragGuide(idx, startEv) {
    const g = A.doc.guides[idx], r = cv.getBoundingClientRect();
    const outside = e => g.o === 'v' ? (e.clientX < r.left || e.clientX > r.right) : (e.clientY < r.top || e.clientY > r.bottom);
    const move = e => {
      const m = A.toMM(e.clientX, e.clientY);
      g.pos = snapGuide(g.o, g.o === 'v' ? m.x : m.y, e.altKey);
      syncGuides();
      const out = outside(e);
      if (A.dimLive) A.dimLive(out ? null : g, e);
      tip.style.display = 'block'; tip.classList.toggle('del', out);
      tip.style.left = (e.clientX + 14) + 'px'; tip.style.top = (e.clientY + 14) + 'px';
      tip.textContent = out ? 'שחרור = מחיקה' : (g.o === 'v' ? 'X: ' : 'Y: ') + A.fmt(g.pos);
    };
    const up = e => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', up);
      tip.style.display = 'none'; if (A.dimLive) A.dimLive(null);
      if (outside(e)) A.doc.guides.splice(idx, 1);
      A.changed('guides'); A.commit();
    };
    addEventListener('pointermove', move); addEventListener('pointerup', up);
    move(startEv);
  }
  rH.addEventListener('pointerdown', e => { if (e.button) return; A.doc.guides.push({ o: 'h', pos: 0 }); A.doc.showGuides = true; syncGuides(); dragGuide(A.doc.guides.length - 1, e); });
  rV.addEventListener('pointerdown', e => { if (e.button) return; A.doc.guides.push({ o: 'v', pos: 0 }); A.doc.showGuides = true; syncGuides(); dragGuide(A.doc.guides.length - 1, e); });
  A.clearGuides = () => { A.doc.guides = []; A.changed('guides'); A.commit(); };

  function draw() { drawRulers(); syncGuides(); }

  let lw = 0, lh = 0;
  A.on('doc', what => {
    const sizeChanged = A.doc.w !== lw || A.doc.h !== lh; lw = A.doc.w; lh = A.doc.h;
    applyDoc();
    if (sizeChanged) A.fit();
  });
  A.init = () => { lw = A.doc.w; lh = A.doc.h; applyDoc(); A.fit(); };
})();
