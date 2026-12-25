/* מודל המסמך: גיליון, יחידות, קווי עזר, שמירה אוטומטית.
   כל המידות נשמרות במילימטרים. */
(function () {
  const A = window.App = {};
  const ev = {};
  A.on = (n, f) => (ev[n] = ev[n] || []).push(f);
  A.emit = (n, ...a) => (ev[n] || []).forEach(f => f(...a));

  A.PX = 96 / 25.4; // פיקסלי CSS למ"מ (100% זום = גודל מסך)
  A.PAPER = { A0: [841, 1189], A1: [594, 841], A2: [420, 594], A3: [297, 420], A4: [210, 297] }; // לאורך
  A.UNITS = {
    mm: { f: 1, label: 'מ״מ', dec: 1 },
    cm: { f: 10, label: 'ס״מ', dec: 2 },
    in: { f: 25.4, label: 'אינץ׳', dec: 3 }
  };

  const KEY = 'sheets.doc.v1';
  const def = () => ({ paper: 'A1', w: 841, h: 594, unit: 'cm', margin: 20, showMargin: true, showGuides: true, bg: '#ffffff', guides: [], items: [], groups: [], lineStyles: [] });
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }

  A.BUILTIN_STYLES = [
    { id: 'solid', name: 'רציף', dash: [], cap: 'butt', lock: 1 },
    { id: 'dashed', name: 'מקווקו', dash: [8, 4], cap: 'butt', lock: 1 },
    { id: 'long', name: 'קווקו ארוך', dash: [18, 6], cap: 'butt', lock: 1 },
    { id: 'dotted', name: 'מנוקד', dash: [0, 4], cap: 'round', lock: 1 },
    { id: 'dashdot', name: 'קו-נקודה', dash: [10, 5, 0, 5], cap: 'round', lock: 1 },
    { id: 'axis', name: 'קו ציר', dash: [20, 4, 3, 4], cap: 'butt', lock: 1 }
  ];
  const clone = o => JSON.parse(JSON.stringify(o));
  A.ensureStyles = d => {
    d.lineStyles = d.lineStyles || [];
    const have = new Set(d.lineStyles.map(s => s.id));
    A.BUILTIN_STYLES.forEach((b, i) => { if (!have.has(b.id)) d.lineStyles.splice(i, 0, clone(b)); });
  };
  A.styleById = id => A.doc.lineStyles.find(s => s.id === id) || A.doc.lineStyles[0];

  A.uid = () => Math.random().toString(36).slice(2, 9);

  /* פרויקט = כמה גיליונות. A.doc הוא תמיד הגיליון הפעיל (כל שאר הקוד ממשיך לעבוד עליו כרגיל) */
  const KEY2 = 'sheets.proj.v2';
  function loadProj() {
    try { const p = JSON.parse(localStorage.getItem(KEY2)); if (p && p.sheets && p.sheets.length) return p; } catch (e) { }
    return { cur: 0, sheets: [{ id: A.uid(), name: 'גיליון 1', doc: Object.assign(def(), load()) }] };
  }
  const P0 = loadProj();
  A.sheets = P0.sheets.map((s, i) => ({ id: s.id || A.uid(), name: s.name || ('גיליון ' + (i + 1)), doc: Object.assign(def(), s.doc), hist: null, hi: 0 }));
  A.cur = Math.min(Math.max(P0.cur | 0, 0), A.sheets.length - 1);
  A.sheets.forEach(s => A.ensureStyles(s.doc));
  A.doc = A.sheets[A.cur].doc;

  let t;
  const saveNow = () => { try { if (!A.swapping) A.sheets[A.cur].doc = A.doc; localStorage.setItem(KEY2, JSON.stringify({ cur: A.cur, sheets: A.sheets.map(s => ({ id: s.id, name: s.name, doc: s.doc })) })); } catch (e) { } };
  A.swapping = 0;   // בזמן ייצוא של כמה גיליונות A.doc מוחלף זמנית: אסור לכתוב אותו חזרה לגיליון הפעיל
  A.changed = what => {
    if (!A.swapping) A.sheets[A.cur].doc = A.doc;
    A.emit('doc', what);
    clearTimeout(t);
    t = setTimeout(saveNow, 300);
  };
  A.saveNow = saveNow;
  A.loadDoc = d => { A.doc = Object.assign(def(), d); A.ensureStyles(A.doc); A.sheets[A.cur].doc = A.doc; A.initHistory(); A.emit('doc', 'page'); A.changed('load'); };
  A.resetDoc = () => { A.doc = def(); A.ensureStyles(A.doc); A.sheets[A.cur].doc = A.doc; A.changed('page'); A.commit(); };
  A.assetIds = docs => [...new Set((docs || A.sheets.map(s => s.doc)).flatMap(d => (d.items || []).flatMap(i => [i.asset, i.paint && i.paint.pa, i.paint && i.paint.ea, i.fx && i.fx.mask])).filter(Boolean))];

  /* ניהול גיליונות */
  const stash = () => { const s = A.sheets[A.cur]; s.doc = A.doc; s.hist = hist; s.hi = hi; };
  function enter(i) {
    A.cur = i; const s = A.sheets[i]; A.doc = s.doc; A.ensureStyles(A.doc);
    if (s.hist) { hist = s.hist; hi = s.hi; } else { hist = [JSON.stringify(A.doc)]; hi = 0; }
    if (A.setSelNone) A.setSelNone();
    A.emit('doc', 'page'); A.emit('sheets'); A.fit && A.fit(); A.changed('sheet');
  }
  A.switchSheet = i => { if (i === A.cur || i < 0 || i >= A.sheets.length) return; stash(); enter(i); };
  A.addSheet = (copyIdx) => {
    stash();
    const src = copyIdx != null ? JSON.parse(JSON.stringify(A.sheets[copyIdx].doc)) : Object.assign(def(), { paper: A.doc.paper, w: A.doc.w, h: A.doc.h, unit: A.doc.unit, margin: A.doc.margin, bg: A.doc.bg, lineStyles: JSON.parse(JSON.stringify(A.doc.lineStyles || [])) });
    if (copyIdx != null) { src.items.forEach(it => { it.id = A.uid(); }); src.groups = []; delete src.pose3d; }
    const name = copyIdx != null ? A.sheets[copyIdx].name + ' (עותק)' : 'גיליון ' + (A.sheets.length + 1);
    A.sheets.splice(A.cur + 1, 0, { id: A.uid(), name, doc: src, hist: null, hi: 0 });
    enter(A.cur + 1);
  };
  A.delSheet = i => {
    if (A.sheets.length < 2) return false;
    stash(); A.sheets.splice(i, 1);
    enter(Math.min(i < A.cur ? A.cur - 1 : A.cur, A.sheets.length - 1)); return true;
  };
  A.renameSheet = (i, n) => { n = (n || '').trim(); if (n) { A.sheets[i].name = n; A.emit('sheets'); A.changed('sheetname'); } };
  A.moveSheet = (from, to) => {
    if (from === to || to < 0 || to >= A.sheets.length) return;
    stash(); const curS = A.sheets[A.cur], [m] = A.sheets.splice(from, 1); A.sheets.splice(to, 0, m);
    A.cur = A.sheets.indexOf(curS); A.emit('sheets'); A.changed('sheetorder');
  };
  /* פתיחת פרויקט שלם (מקובץ) */
  A.loadProject = (docs, names, cur) => {
    A.sheets = docs.map((d, i) => { const dd = Object.assign(def(), d); A.ensureStyles(dd); return { id: A.uid(), name: (names && names[i]) || ('גיליון ' + (i + 1)), doc: dd, hist: null, hi: 0 }; });
    enter(Math.min(Math.max(cur | 0, 0), A.sheets.length - 1));
  };

  /* היסטוריה (Undo/Redo): תמונות מצב של כל המסמך */
  let hist = [], hi = 0;
  A.histReset = () => { hist = [hist[hi]]; hi = 0; A.changed('commit'); };
  A.initHistory = () => { hist = [JSON.stringify(A.doc)]; hi = 0; };
  A.commit = () => {
    const j = JSON.stringify(A.doc);
    if (j === hist[hi]) return;
    hist.length = hi + 1; hist.push(j);
    if (hist.length > 150) hist.shift();
    hi = hist.length - 1;
    A.changed('commit');
  };
  function restore() { A.doc = JSON.parse(hist[hi]); A.ensureStyles(A.doc); A.sheets[A.cur].doc = A.doc; A.emit('doc', 'restore'); A.changed('restore'); }
  A.undo = () => { if (hi > 0) { hi--; restore(); return true; } };
  A.redo = () => { if (hi < hist.length - 1) { hi++; restore(); return true; } };

  /* קבצי תמונה: נשמרים ב-IndexedDB (המסמך עצמו מחזיק רק הפניות) */
  A.assets = {
    db: null, urls: {}, meta: {},
    open() {
      return new Promise(res => {
        try {
          const rq = indexedDB.open('sheets-assets', 1);
          rq.onupgradeneeded = () => rq.result.createObjectStore('a');
          rq.onsuccess = () => { this.db = rq.result; res(); };
          rq.onerror = () => res();
        } catch (e) { res(); }
      });
    },
    put(id, rec) {
      return new Promise(r => {
        if (!this.db) return r(false);
        const t = this.db.transaction('a', 'readwrite'); t.objectStore('a').put(rec, id);
        t.oncomplete = () => r(true); t.onerror = () => r(false);
      });
    },
    get(id) {
      return new Promise(r => {
        if (!this.db) return r(null);
        const q = this.db.transaction('a').objectStore('a').get(id);
        q.onsuccess = () => r(q.result || null); q.onerror = () => r(null);
      });
    },
    keys() { return new Promise(r => { if (!this.db) return r([]); const q = this.db.transaction('a').objectStore('a').getAllKeys(); q.onsuccess = () => r(q.result || []); q.onerror = () => r([]); }); },
    del(id) { return new Promise(r => { if (!this.db) return r(false); const t = this.db.transaction('a', 'readwrite'); t.objectStore('a').delete(id); t.oncomplete = () => r(true); t.onerror = () => r(false); }); },
    async load(id) {
      if (!id || A.assets.urls[id]) return;
      const rec = await A.assets.get(id);
      if (rec) { A.assets.urls[id] = URL.createObjectURL(rec.blob); A.assets.meta[id] = { w: rec.w, h: rec.h, name: rec.name }; }
    }
  };
  A.ready = (async () => {
    await A.assets.open();
    await Promise.all(A.assetIds().map(A.assets.load));
  })();

  // המרות ועיצוב
  A.toUnit = mm => mm / A.UNITS[A.doc.unit].f;
  A.fromUnit = v => v * A.UNITS[A.doc.unit].f;
  A.num = (v, dec = 2) => String(parseFloat(v.toFixed(dec)));
  A.fmt = mm => A.num(A.toUnit(mm), A.UNITS[A.doc.unit].dec) + ' ' + A.UNITS[A.doc.unit].label;
  A.paperLabel = () => A.doc.paper === 'custom' ? 'מותאם' : A.doc.paper;
})();
