/* תצוגת הגשה בתלת־מימד: הגיליונות כלוחות תלויים על קיר, בגודל יחסי אמיתי. סיבוב, זום, שמירת זווית כתמונה. */
(function () {
  const A = window.App;
  const ov = document.createElement('div'); ov.className = 'ovw s3d'; ov.id = 's3d';
  ov.innerHTML = `<div class="ovh"><b>תצוגת הגשה · תלת־מימד</b>
    <span class="ovn">סידור</span><div class="seg" id="s3Lay"><button data-l="row" class="on">שורה</button><button data-l="grid">רשת</button><button data-l="arc">קשת</button></div>
    <span class="ovn">רקע</span><div class="seg" id="s3Bg"><button data-b="white" class="on">לבן</button><button data-b="concrete">בטון</button><button data-b="dark">כהה</button></div>
    <button class="btn outline" id="s3Edit">✥ עריכה</button>
    <span id="s3ET" style="display:none;gap:8px;align-items:center"><span class="ovn">צמידה</span><select id="s3Grid"><option value="0">ללא</option><option value="1">1 ס״מ</option><option value="5" selected>5 ס״מ</option><option value="10">10 ס״מ</option></select><button class="btn outline" id="s3Coul">קוליסה…</button></span>
    <span class="spacer"></span><button class="btn outline" id="s3Front" title="מבט חזיתי ישר על הגיליונות"><svg width="18" height="14" viewBox="0 0 18 14" fill="none" stroke="currentColor" stroke-width="1.4" style="vertical-align:-2px"><rect x="1" y="1.5" width="16" height="11" rx="1"/><rect x="3" y="4" width="5" height="6" fill="currentColor" fill-opacity=".25"/><rect x="10" y="3" width="5" height="8" fill="currentColor" fill-opacity=".25"/></svg> חזית</button><button class="btn outline" id="s3Reset">איפוס זווית</button><button class="btn outline" id="s3Snap">שמירת תמונה</button><button class="btn" id="s3Close">סגירה</button></div>
    <div class="s3w" id="s3W"><div class="s3msg" id="s3Msg"></div>
      <div class="s3p" id="s3P" style="display:none"><b id="pName"></b>
        <label>מיקום X (ס״מ)<input type="number" id="pX" step="1"></label>
        <label>גובה מהרצפה (ס״מ)<input type="number" id="pY" step="1"></label>
        <label>מרחק מהקיר (ס״מ)<input type="number" id="pZ" step="1"></label>
        <label>זווית (°, + = פונה ימינה)<input type="number" id="pA" step="5"></label>
        <label>ציר סיבוב<select id="pPiv"><option value="c">מרכז הלוח</option><option value="r">קצה ימין</option><option value="l">קצה שמאל</option></select></label>
        <div class="s3r"><button class="btn outline" id="pM">−15°</button><button class="btn outline" id="pP">+15°</button><button class="btn outline" id="pFlat">יישור לקיר</button></div>
        <button class="btn outline" id="pAuto">חזרה לסידור האוטומטי</button></div></div>
    <div class="ovf"><span id="s3H1">כפתור אמצעי או ימני + גרירה = סיבוב (גם שמאלי במצב צפייה) · Shift = הזזה · גלגלת = זום לסמן · לחיצה כפולה על לוח = פתיחה לעריכה</span><span id="s3H2" style="display:none">מצב סידור: גרירת לוח = הזזה · Shift = נעילה לציר · Ctrl+גרירה = סיבוב (Ctrl+Shift = חופשי) · חיצים = הזזה עדינה</span></div>`;
  document.body.appendChild(ov);
  const W = ov.querySelector('#s3W'), msg = ov.querySelector('#s3Msg');
  const S = { layout: 'row', bg: 'white', ready: false, panels: [], tex: new Map(), edit: false, sel: null, grid: 5, pivot: 'c' };
  const MM = 0.001, CENTER_Y = 1.5, GAP = 0.18;
  let T, renderer, scene, camera, wall, floor, dirL, group, raf = 0;
  const orb = { th: 0.0, ph: 1.45, r: 6, tx: 0, ty: 1.4, tz: 0 };

  function init() {
    if (S.ready) return; T = window.THREE; if (!T) { msg.textContent = 'ספריית three.js לא נטענה'; return; }
    renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    W.appendChild(renderer.domElement);
    scene = new T.Scene(); camera = new T.PerspectiveCamera(38, 1, 0.05, 200);
    scene.add(new T.HemisphereLight(0xffffff, 0xc8c8c8, 2.2));
    dirL = new T.DirectionalLight(0xffffff, 1.9); dirL.position.set(-4, 7, 6); dirL.castShadow = true; dirL.shadow.mapSize.set(2048, 2048); dirL.shadow.radius = 5; dirL.shadow.bias = -0.0004;
    const sc = dirL.shadow.camera; sc.left = -14; sc.right = 14; sc.top = 8; sc.bottom = -8; sc.near = 1; sc.far = 30; scene.add(dirL);
    wall = new T.Mesh(new T.PlaneGeometry(80, 12), new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 })); wall.position.set(0, 6, -0.02); wall.receiveShadow = true; scene.add(wall);
    floor = new T.Mesh(new T.PlaneGeometry(80, 40), new T.MeshStandardMaterial({ color: 0xdddddd, roughness: 0.8 })); floor.rotation.x = -Math.PI / 2; floor.position.z = 19.98; floor.receiveShadow = true; scene.add(floor);
    group = new T.Group(); scene.add(group);
    bindControls(renderer.domElement); S.ready = true;
    A.s3 = { S, ov, W, T, scene, camera, renderer, orb, draw: () => draw(), savePose, persist, refreshP: () => refreshP(), selectPanel: p => select(p), snap: snap3, dropSnap, undo: undo3, redo: redo3 }; (A.s3Init || []).forEach(f => f(A.s3));
    addEventListener('resize', () => { if (isOpen()) size(); });
  }
  const isOpen = () => ov.classList.contains('open');
  function size() { const w = W.clientWidth, h = W.clientHeight; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); draw(); }
  function applyBg() {
    const c = { white: [0xf4f4f2, 0xcfcfcb, 0xeeeeee], concrete: [0xa8a8a6, 0x7d7d7b, 0xc4c4c2], dark: [0x2a2c30, 0x1b1c1f, 0x3a3c41] }[S.bg];
    wall.material.color.setHex(c[0]); floor.material.color.setHex(c[1]); scene.background = new T.Color(c[2]); scene.fog = null;
    dirL.intensity = S.bg === 'dark' ? 1.3 : 1.9; draw();
  }
  function camPos() {
    const { th, ph, r } = orb; camera.position.set(orb.tx + r * Math.sin(ph) * Math.sin(th), orb.ty + r * Math.cos(ph), orb.tz + r * Math.sin(ph) * Math.cos(th));
    camera.lookAt(orb.tx, orb.ty, orb.tz);
  }
  function draw() { if (!S.ready || !isOpen()) return; camPos(); (S.beforeList || []).forEach(f => f()); renderer.render(scene, camera); if (S.afterDraw) S.afterDraw(); }
  const sheetDoc = p => { const s = A.sheets.find(s => s.id === p.id); return s && s.doc; };
  const r4 = v => Math.round(v * 1e4) / 1e4, UP = () => new T.Vector3(0, 1, 0);
  const degOf = m => { let a = m.rotation.y * 180 / Math.PI; a = ((a + 180) % 360 + 360) % 360 - 180; return a; };
  function savePose(p) { const d = sheetDoc(p), m = p.mesh; if (d) d.pose3d = { x: r4(m.position.x), y: r4(m.position.y), z: r4(m.position.z), ry: r4(degOf(m)) }; }
  const persist = () => { try { A.saveNow(); } catch (e) { } };
  /* ביטול/חזרה אחד לכל התצוגה: מיקום וזווית של לוחות + האלמנטים */
  const H = { u: [], r: [] };
  const state3 = () => JSON.stringify({ poses: S.panels.map(p => [p.id, (sheetDoc(p) || {}).pose3d || null]), elems: A.elems3d });
  const snap3 = () => { H.u.push(state3()); if (H.u.length > 80) H.u.shift(); H.r = []; };
  const dropSnap = () => { H.u.pop(); };
  function restore3(js) {
    const j = JSON.parse(js);
    j.poses.forEach(([id, pose]) => { const p = S.panels.find(q => q.id === id), d = p && sheetDoc(p); if (d) { if (pose) d.pose3d = pose; else delete d.pose3d; } });
    A.elems3d = j.elems || []; if (S.panels.length) layout(); persist();
    if (A.s3 && A.s3.elApi && A.s3.elApi.restore) A.s3.elApi.restore();
    refreshP(); draw();
  }
  function undo3() { if (!H.u.length) return; H.r.push(state3()); restore3(H.u.pop()); }
  function redo3() { if (!H.r.length) return; H.u.push(state3()); restore3(H.r.pop()); }
  function setAngle(p, deg, piv) {
    const m = p.mesh, L = new T.Vector3(({ c: 0, r: 1, l: -1 }[piv] || 0) * p.w * MM / 2, 0, 0);
    const P = m.position.clone().add(L.clone().applyAxisAngle(UP(), m.rotation.y));
    m.rotation.y = deg * Math.PI / 180; m.position.copy(P.sub(L.clone().applyAxisAngle(UP(), m.rotation.y)));
  }
  function boxOf(m) { m.updateMatrixWorld(); if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); return new T.Box3().copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld); }
  function select(p) {
    S.sel = p; S.panels.forEach(q => { q.edge.visible = q === p; }); if (p && S.hooks && S.hooks.panelSel) S.hooks.panelSel(); refreshP(); draw();
  }
  function refreshP() {
    const P = ov.querySelector('#s3P'), p = S.sel; if (!p || !S.edit) { P.style.display = 'none'; if (S.marker) S.marker.visible = false; return; }
    P.style.display = 'flex'; const m = p.mesh, f = (id, v) => { const e = ov.querySelector(id); if (document.activeElement !== e) e.value = Math.round(v * 10) / 10; };
    const sh = A.sheets.find(s => s.id === p.id); ov.querySelector('#pName').textContent = sh ? sh.name : '';
    f('#pX', m.position.x * 100); f('#pY', (m.position.y - p.h * MM / 2) * 100); f('#pZ', (m.position.z - 0.012) * 100); f('#pA', degOf(m));
    if (!S.marker) { S.marker = new T.Mesh(new T.SphereGeometry(0.025, 12, 12), new T.MeshBasicMaterial({ color: 0xff7a00, depthTest: false })); S.marker.renderOrder = 9; scene.add(S.marker); }
    S.marker.visible = S.pivot !== 'c';
    if (S.pivot !== 'c') S.marker.position.copy(m.position).add(new T.Vector3((S.pivot === 'r' ? 1 : -1) * p.w * MM / 2, 0, 0.01).applyAxisAngle(UP(), m.rotation.y));
  }
  function bindControls(el) {
    let mode = 0, lx = 0, ly = 0, D = null;
    const ray = new T.Raycaster(), ndc = new T.Vector2(), tmp = new T.Vector3();
    const setRay = e => { const rc = el.getBoundingClientRect(); ndc.set((e.clientX - rc.left) / rc.width * 2 - 1, -(e.clientY - rc.top) / rc.height * 2 + 1); camPos(); ray.setFromCamera(ndc, camera); };
    const pickP = e => { setRay(e); const h = ray.intersectObjects(S.panels.map(p => p.mesh), false)[0]; return h ? S.panels.find(p => p.mesh === h.object) : null; };
    function snap(x, y) {
      const th = 0.03, g = S.grid / 100; let bx = null, by = null;
      if (D.axis !== 'y') {
        let best = th; D.others.forEach(b => { for (const o of [x - D.hx, x + D.hx]) for (const t of [b.min.x, b.max.x]) { const d = t - o; if (Math.abs(d) < best) { best = Math.abs(d); bx = d; } } });
        if (bx === null && g) bx = Math.round((x - D.hx) / g) * g - (x - D.hx); if (bx !== null) x += bx;
      }
      if (D.axis !== 'x') {
        let best = th; D.others.forEach(b => { for (const o of [y - D.hy, y + D.hy]) for (const t of [b.min.y, b.max.y]) { const d = t - o; if (Math.abs(d) < best) { best = Math.abs(d); by = d; } } });
        if (by === null && g) by = Math.round((y - D.hy) / g) * g - (y - D.hy); if (by !== null) y += by;
      }
      return [x, y];
    }
    function startDrag(p, e) {
      const m = p.mesh, b = boxOf(m);
      D = { p, sx: e.clientX, sy: e.clientY, rot: e.ctrlKey, ry0: degOf(m), axis: null, moved: false, hx: (b.max.x - b.min.x) / 2, hy: (b.max.y - b.min.y) / 2, x0: m.position.x, y0: m.position.y,
        others: S.panels.filter(q => q !== p).map(q => boxOf(q.mesh)), plane: new T.Plane(new T.Vector3(0, 0, 1), -m.position.z) };
      setRay(e); const hit = ray.ray.intersectPlane(D.plane, new T.Vector3()); D.off = hit ? m.position.clone().sub(hit) : new T.Vector3();
    }
    function dragMove(e) {
      const dxp = e.clientX - D.sx, dyp = e.clientY - D.sy; if (!D.moved && Math.abs(dxp) + Math.abs(dyp) < 3) return; D.moved = true; const m = D.p.mesh;
      if (D.rot) { let a = D.ry0 + dxp * 0.4; if (!e.shiftKey) a = Math.round(a / 15) * 15; setAngle(D.p, a, S.pivot); }
      else {
        setRay(e); const hit = ray.ray.intersectPlane(D.plane, tmp); if (!hit) return; let x = hit.x + D.off.x, y = hit.y + D.off.y;
        if (e.shiftKey) { if (!D.axis && Math.abs(dxp) + Math.abs(dyp) > 8) D.axis = Math.abs(x - D.x0) >= Math.abs(y - D.y0) ? 'x' : 'y'; if (D.axis === 'x') y = D.y0; else if (D.axis === 'y') x = D.x0; } else D.axis = null;
        [x, y] = snap(x, y); m.position.x = x; m.position.y = y;
      }
      refreshP(); draw();
    }
    el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('pointerdown', e => {
      lx = e.clientX; ly = e.clientY; el.setPointerCapture(e.pointerId); D = null;
      if (S.hooks && S.hooks.down && S.hooks.down(e, setRay, ray)) { mode = 4; return; }
      if (S.edit && e.button === 0) { const p = pickP(e); select(p); if (p) { snap3(); startDrag(p, e); mode = 3; return; } }
      if (e.button === 1) e.preventDefault();
      // כמו SketchUp: כפתור אמצעי או ימני = סיבוב, Shift = הזזה. כפתור שמאלי מסובב רק מחוץ למצב עריכה
      if (e.button === 1 || e.button === 2) mode = e.shiftKey ? 2 : 1; else if (e.button === 0) mode = S.edit ? 0 : (e.shiftKey ? 2 : 1);
    });
    el.addEventListener('pointerup', e => { if (S.hooks && S.hooks.upAny) S.hooks.upAny(e, setRay, ray, mode); if (mode === 4 && S.hooks) S.hooks.up(e, setRay, ray); if (mode === 3 && D) { if (D.moved) { savePose(D.p); persist(); } else dropSnap(); } mode = 0; D = null; });
    el.addEventListener('pointermove', e => {
      if (mode === 4) { S.hooks.move(e, setRay, ray); return; }
      if (!mode) { if (S.hooks && S.hooks.hover) S.hooks.hover(e, setRay, ray); return; } if (mode === 3) { dragMove(e); return; }
      const dx = e.clientX - lx, dy = e.clientY - ly; lx = e.clientX; ly = e.clientY;
      if (mode === 1) { orb.th -= dx * 0.006; orb.ph = Math.min(Math.PI - 0.15, Math.max(0.15, orb.ph - dy * 0.006)); }
      else { const k = orb.r * 0.0016, cx = Math.cos(orb.th), sx = Math.sin(orb.th); orb.tx -= dx * k * cx; orb.tz += dx * k * sx; orb.ty += dy * k; }
      draw();
    });
    el.addEventListener('wheel', e => {   // זום לכיוון הסמן, כמו SketchUp
      e.preventDefault(); const r0 = orb.r, r1 = Math.min(60, Math.max(0.5, r0 * Math.exp(e.deltaY * 0.0012))), f = r1 / r0;
      setRay(e); const tg = new T.Vector3(orb.tx, orb.ty, orb.tz), n = camera.getWorldDirection(new T.Vector3()), P = ray.ray.intersectPlane(new T.Plane().setFromNormalAndCoplanarPoint(n, tg), new T.Vector3());
      if (P) { orb.tx = P.x + (tg.x - P.x) * f; orb.ty = P.y + (tg.y - P.y) * f; orb.tz = P.z + (tg.z - P.z) * f; }
      orb.r = r1; draw();
    }, { passive: false });
    el.addEventListener('dblclick', e => { if (S.hooks && S.hooks.dbl && S.hooks.dbl(e, setRay, ray)) return; const p = pickP(e); if (p) { close(); A.switchSheet(A.sheets.findIndex(s => s.id === p.id)); } });
  }
  function layout() {
    const n = S.panels.length; if (!n) return;
    const PL = S.layout === 'grid' ? S.panels.slice() : S.panels.slice().reverse();   // עברית: הגיליון הראשון מימין
    const dims = PL.map(p => [p.w * MM, p.h * MM]);
    PL.forEach(p => { p.mesh.position.z = 0.012; p.mesh.rotation.y = 0; });
    let minX = 1e9, maxX = -1e9, topY = 0;
    if (S.layout === 'row') {
      const tot = dims.reduce((a, d) => a + d[0], 0) + GAP * (n - 1); let x = -tot / 2;
      PL.forEach((p, i) => { p.mesh.position.set(x + dims[i][0] / 2, CENTER_Y, 0.012); x += dims[i][0] + GAP; });
      minX = -tot / 2; maxX = tot / 2;
    } else if (S.layout === 'grid') {
      const maxRowW = Math.max(6, Math.sqrt(dims.reduce((a, d) => a + d[0] * d[1], 0)) * 2.2), rows = []; let cur = [], w = 0;
      dims.forEach((d, i) => { if (cur.length && w + d[0] + GAP > maxRowW) { rows.push(cur); cur = []; w = 0; } cur.push(i); w += d[0] + GAP; }); rows.push(cur);
      let y = 0; const rh = rows.map(r => Math.max(...r.map(i => dims[i][1])));
      const totH = rh.reduce((a, b) => a + b, 0) + GAP * (rows.length - 1); y = CENTER_Y + totH / 2 - 0.0;
      rows.forEach((r, k) => {
        const tw = r.reduce((a, i) => a + dims[i][0], 0) + GAP * (r.length - 1); let x = -tw / 2; const cy = y - rh[k] / 2;
        r.forEach(i => { PL[i].mesh.position.set(x + dims[i][0] / 2, cy, 0.012); x += dims[i][0] + GAP; minX = Math.min(minX, x - dims[i][0] - GAP); maxX = Math.max(maxX, x - GAP); });
        y -= rh[k] + GAP;
      });
      PL.forEach(p => { p.mesh.position.x *= -1; }); const t0 = minX; minX = -maxX; maxX = -t0;
    } else {
      const tot = dims.reduce((a, d) => a + d[0], 0) + GAP * (n - 1), R = Math.max(3, tot / 2.2 * 0.9); let x = -tot / 2;
      PL.forEach((p, i) => { const mid = x + dims[i][0] / 2, a = mid / R; p.mesh.position.set(R * Math.sin(a), CENTER_Y, R * (1 - Math.cos(a)) + 0.012); p.mesh.rotation.y = -a; x += dims[i][0] + GAP; });
      minX = -tot / 2; maxX = tot / 2; wall.visible = false; S.arcR = R;
    }
    PL.forEach(p => { const d = sheetDoc(p), q = d && d.pose3d; if (q) { p.mesh.position.set(q.x, q.y, q.z); p.mesh.rotation.y = q.ry * Math.PI / 180; } });
    wall.visible = S.layout !== 'arc';
    S.span = Math.max(1, maxX - minX) * (S.layout === 'arc' ? 1.35 : 1);
  }
  function fitCam() {
    const hMax = Math.max(1, ...S.panels.map(p => p.h * MM)), need = Math.max(S.span / (2 * Math.tan(camera.fov * Math.PI / 360) * camera.aspect), hMax * 1.3 / (2 * Math.tan(camera.fov * Math.PI / 360)));
    Object.assign(orb, { th: 0, ph: 1.5, r: Math.max(2.5, need * 1.15), tx: 0, ty: CENTER_Y, tz: 0 }); draw();
  }
  async function build() {
    group.clear(); S.panels = []; S.sel = null; ov.querySelector('#s3P').style.display = 'none'; msg.textContent = 'מרנדר את הגיליונות…'; msg.style.display = 'block';
    if (A.sheets[A.cur]) A.sheets[A.cur].doc = A.doc;
    for (let i = 0; i < A.sheets.length; i++) {
      const s = A.sheets[i], d = s.doc, sig = JSON.stringify(d.items) + d.w + d.h + d.bg; let tx = S.tex.get(s.id);
      if (!tx || tx.sig !== sig) {
        const cv = await A.sheetThumb(i, 1800); if (tx) tx.t.dispose();
        const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter;
        tx = { sig, t }; S.tex.set(s.id, tx);
      }
      const w = d.w * MM, h = d.h * MM, th = 0.012;
      const front = new T.MeshBasicMaterial({ map: tx.t }), side = new T.MeshStandardMaterial({ color: 0xe8e8e8, roughness: 0.6 });
      const mesh = new T.Mesh(new T.BoxGeometry(w, h, th), [side, side, side, side, front, side]); mesh.castShadow = true; mesh.receiveShadow = false;
      const edge = new T.LineSegments(new T.EdgesGeometry(mesh.geometry), new T.LineBasicMaterial({ color: 0xff7a00 })); edge.visible = false; edge.scale.setScalar(1.004); mesh.add(edge);
      group.add(mesh); S.panels.push({ id: s.id, w: d.w, h: d.h, mesh, edge });
    }
    msg.style.display = 'none'; layout(); fitCam();
  }
  async function open() {
    init(); if (!S.ready) return; ov.classList.add('open'); size(); applyBg();
    try { await build(); if (S.hooks && S.hooks.open) S.hooks.open(); } catch (e) { console.error(e); msg.textContent = 'שגיאה בבניית התצוגה: ' + (e && e.message || e); msg.style.display = 'block'; }
  }
  function close() { ov.classList.remove('open'); if (S.hooks && S.hooks.close) S.hooks.close(); }
  A.openShow3d = open;
  ov.querySelector('#s3Close').onclick = close;
  ov.querySelector('#s3Reset').onclick = () => { layout(); fitCam(); };
  function frontView() {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; S.panels.forEach(p => { const m = p.mesh, w = p.w * MM, h = p.h * MM; x0 = Math.min(x0, m.position.x - w / 2); x1 = Math.max(x1, m.position.x + w / 2); y0 = Math.min(y0, m.position.y - h / 2); y1 = Math.max(y1, m.position.y + h / 2); });
    if (x0 > x1) return; const t = 2 * Math.tan(camera.fov * Math.PI / 360), r = Math.max(2.5, Math.max((x1 - x0) / (t * camera.aspect), (y1 - y0) / t) * 1.15 + 0.5);
    Object.assign(orb, { th: 0, ph: Math.PI / 2, r, tx: (x0 + x1) / 2, ty: (y0 + y1) / 2, tz: 0 }); draw();
  }
  ov.querySelector('#s3Front').onclick = frontView;
  ov.querySelector('#s3Snap').onclick = () => { draw(); renderer.domElement.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = (A.fileName || 'הגשה') + '-תלת-מימד.png'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }, 'image/png'); };
  ov.querySelectorAll('#s3Lay button').forEach(b => b.onclick = () => { snap3(); if (!clearPoses()) { dropSnap(); return; } S.layout = b.dataset.l; ov.querySelectorAll('#s3Lay button').forEach(x => x.classList.toggle('on', x === b)); layout(); fitCam(); });
  ov.querySelectorAll('#s3Bg button').forEach(b => b.onclick = () => { S.bg = b.dataset.b; ov.querySelectorAll('#s3Bg button').forEach(x => x.classList.toggle('on', x === b)); applyBg(); });
  function clearPoses(ask = true) {
    const has = S.panels.some(p => { const d = sheetDoc(p); return d && d.pose3d; });
    if (has && ask && !confirm('לשנות סידור יבטל את המיקומים והזוויות שקבעת ידנית. להמשיך?')) return false;
    S.panels.forEach(p => { const d = sheetDoc(p); if (d) delete d.pose3d; }); persist(); return true;
  }
  const $ = id => ov.querySelector(id);
  $('#s3Edit').onclick = () => { S.edit = !S.edit; $('#s3Edit').classList.toggle('on', S.edit); $('#s3ET').style.display = S.edit ? 'inline-flex' : 'none'; $('#s3H1').style.display = S.edit ? 'none' : ''; $('#s3H2').style.display = S.edit ? '' : 'none'; if (!S.edit) select(null); else refreshP(); };
  $('#s3Grid').onchange = e => { S.grid = +e.target.value; };
  $('#pPiv').onchange = e => { S.pivot = e.target.value; refreshP(); draw(); };
  const edit = fn => () => { const p = S.sel; if (!p) return; snap3(); fn(p, p.mesh); savePose(p); persist(); refreshP(); draw(); };
  const num = id => parseFloat($(id).value);
  $('#pX').onchange = edit((p, m) => { const v = num('#pX'); if (isFinite(v)) m.position.x = v / 100; });
  $('#pY').onchange = edit((p, m) => { const v = num('#pY'); if (isFinite(v)) m.position.y = v / 100 + p.h * MM / 2; });
  $('#pZ').onchange = edit((p, m) => { const v = num('#pZ'); if (isFinite(v)) m.position.z = 0.012 + v / 100; });
  $('#pA').onchange = edit((p, m) => { const v = num('#pA'); if (isFinite(v)) setAngle(p, v, S.pivot); });
  $('#pM').onclick = edit((p, m) => setAngle(p, degOf(m) - 15, S.pivot));
  $('#pP').onclick = edit((p, m) => setAngle(p, degOf(m) + 15, S.pivot));
  $('#pFlat').onclick = edit((p, m) => { setAngle(p, 0, S.pivot); m.position.z = 0.012; });
  $('#pAuto').onclick = () => { const p = S.sel; if (!p) return; snap3(); const d = sheetDoc(p); if (d) delete d.pose3d; persist(); layout(); refreshP(); draw(); };
  $('#s3Coul').onclick = () => {
    if (S.panels.length < 2) return; const v = prompt('זווית קיפול בין לוחות סמוכים (מעלות):', '30'); if (v === null) return; const th = parseFloat(v); if (!isFinite(th)) return; snap3();
    const order = S.panels.slice().sort((a, b) => a.mesh.position.x - b.mesh.position.x); let Q = null;
    order.forEach((p, i) => {
      const m = p.mesh, hw = p.w * MM / 2, ang = (i % 2 ? -th : th) * Math.PI / 180; m.rotation.y = ang;
      const Lf = new T.Vector3(-hw, 0, 0).applyAxisAngle(UP(), ang); m.position.set(Q ? Q.x - Lf.x : 0, CENTER_Y, Q ? Q.z - Lf.z : 0);
      Q = m.position.clone().add(new T.Vector3(hw, 0, 0).applyAxisAngle(UP(), ang));
    });
    const bb = new T.Box3(); order.forEach(p => bb.union(boxOf(p.mesh))); const dx = -(bb.min.x + bb.max.x) / 2, dz = 0.03 - bb.min.z;
    order.forEach(p => { p.mesh.position.x += dx; p.mesh.position.z += dz; savePose(p); }); persist(); refreshP(); draw();
  };
  addEventListener('keydown', e => {
    if (!isOpen()) return;
    const kc = e.code === 'KeyZ' || e.code === 'KeyY' ? e.code : (/^[zy]$/i.test(e.key) ? 'Key' + e.key.toUpperCase() : '');   // לפי מקש פיזי: עובד גם במקלדת עברית
    const tg = e.target || {}, textIn = /TEXTAREA/.test(tg.tagName || '') || (tg.tagName === 'INPUT' && !/^(number|range|color|checkbox)$/.test(tg.type) && tg.id !== 's3Vi');
    if ((e.ctrlKey || e.metaKey) && kc && !textIn) {   // ביטול/חזרה של התצוגה, לא של העורך שמאחוריה
      if (tg.blur && tg.tagName === 'INPUT') tg.blur();
      e.preventDefault(); e.stopImmediatePropagation(); if (kc === 'KeyY' || e.shiftKey) redo3(); else undo3(); return;
    }
    if (S.hooks && S.hooks.key && S.hooks.key(e)) { e.stopPropagation(); return; }
    if (e.key === 'Escape') { e.stopPropagation(); if (S.sel) select(null); else close(); return; }
    if (S.edit && S.sel && /^Arrow/.test(e.key) && !/INPUT|SELECT|TEXTAREA/.test((e.target || {}).tagName || '')) {
      e.preventDefault(); e.stopPropagation(); snap3(); const st = (e.shiftKey ? 10 : 1) / 100, m = S.sel.mesh;
      if (e.key === 'ArrowLeft') m.position.x -= st; else if (e.key === 'ArrowRight') m.position.x += st; else if (e.key === 'ArrowUp') m.position.y += st; else m.position.y -= st;
      savePose(S.sel); persist(); refreshP(); draw();
    }
  }, true);
})();
