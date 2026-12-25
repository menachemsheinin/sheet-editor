/* מידות עזר זמניות בתצוגת ההגשה התלת־ממדית.
   לוחצים על שתי נקודות (פינות/אמצעי קצוות של לוחות, קודקודי אלמנטים, או נקודה על משטח/רצפה) ומקבלים קו מידה.
   לחיצה על הערך פותחת חלונית: אפשר לבחור מידה ישירה או לפי ציר, להקליד מרחק, ולבחור איזה צד זז.
   המידות זמניות: לא נשמרות, ונעלמות בסגירת התצוגה. הן נצמדות לגופים ומתעדכנות כשמזיזים אותם. */
(function () {
  const A = window.App;
  (A.s3Init = A.s3Init || []).push(init);
  function init(s3) {
    const { S, ov, W, scene, camera, T, renderer } = s3, $ = id => ov.querySelector(id);
    const st = { on: false, dims: [], a: null, down: null, pop: null }, grp = new T.Group(); scene.add(grp);
    const rub = new T.Line(new T.BufferGeometry(), new T.LineBasicMaterial({ color: 0xff7a00, depthTest: false })); rub.renderOrder = 20; rub.visible = false; scene.add(rub);
    const mark = document.createElement('div'); mark.className = 's3sn'; mark.style.display = 'none'; W.appendChild(mark);
    const toast = m => A.toast && A.toast(m);
    const panelOf = o => S.panels.find(p => p.mesh === o);
    const ownerOf = o => { if (panelOf(o)) return o; for (let x = o; x; x = x.parent) if (x.parent === s3.elGroup) return x; return null; };
    const endW = e => e.obj ? e.obj.localToWorld(e.local.clone()) : e.local.clone();
    const mkEnd = (obj, world) => ({ obj, local: obj ? obj.worldToLocal(world.clone()) : world.clone() });
    const meshes = () => [...S.panels.map(p => p.mesh), ...(s3.elGroup ? s3.elGroup.children.map(g => g.userData.mesh).filter(Boolean) : [])];
    function cands() {
      const out = [];
      S.panels.forEach(p => {
        const m = p.mesh; m.updateMatrixWorld(true); if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox, cx = (b.min.x + b.max.x) / 2, cy = (b.min.y + b.max.y) / 2;
        for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) out.push({ obj: m, local: new T.Vector3(x, y, z) });
        [[cx, b.min.y], [cx, b.max.y], [b.min.x, cy], [b.max.x, cy]].forEach(q => out.push({ obj: m, local: new T.Vector3(q[0], q[1], b.max.z) }));
      });
      if (s3.elGroup) s3.elGroup.children.forEach(g => {
        const m = g.userData.mesh; if (!m || !m.geometry) return; g.updateMatrixWorld(true); const P = m.geometry.attributes.position, seen = new Set();
        for (let i = 0; i < P.count; i++) { const k = Math.round(P.getX(i) * 1e4) + ',' + Math.round(P.getY(i) * 1e4) + ',' + Math.round(P.getZ(i) * 1e4); if (seen.has(k)) continue; seen.add(k); out.push({ obj: g, local: new T.Vector3(P.getX(i), P.getY(i), P.getZ(i)) }); }
      });
      return out;
    }
    function pointAt(e, c) {
      const rc = renderer.domElement.getBoundingClientRect(); c.setRay(e); let best = 14, hit = null;
      for (const k of cands()) { const w = k.obj.localToWorld(k.local.clone()), v = w.clone().project(camera); if (v.z > 1) continue; const d = Math.hypot((v.x + 1) / 2 * rc.width + rc.left - e.clientX, (1 - v.y) / 2 * rc.height + rc.top - e.clientY); if (d < best) { best = d; hit = { end: { obj: k.obj, local: k.local.clone() }, world: w }; } }
      if (hit) return hit;
      const h = c.ray.intersectObjects(meshes(), false)[0]; if (h) { const o = ownerOf(h.object); return { end: mkEnd(o, h.point), world: h.point.clone() }; }
      const v = new T.Vector3(); if (c.ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), 0), v) && v.z > -0.01) return { end: { obj: null, local: v.clone() }, world: v };
      return null;
    }
    const toPx = w => { const v = w.clone().project(camera), r = renderer.domElement.getBoundingClientRect(); return v.z > 1 ? null : [(v.x + 1) / 2 * r.width, (1 - v.y) / 2 * r.height]; };
    const fmt = v => (Math.round(v * 1000) / 10).toFixed(1) + ' ס״מ';

    function addDim(a, b) {
      const d = { a, b, line: new T.Line(new T.BufferGeometry(), new T.LineBasicMaterial({ color: 0xff7a00, depthTest: false })), pts: new T.Points(new T.BufferGeometry(), new T.PointsMaterial({ color: 0xff7a00, size: 8, sizeAttenuation: false, depthTest: false })), el: document.createElement('div') };
      d.line.renderOrder = 20; d.pts.renderOrder = 21; d.line.frustumCulled = false; d.pts.frustumCulled = false; grp.add(d.line, d.pts); d.el.className = 's3dl'; W.appendChild(d.el); d.el.onclick = ev => { ev.stopPropagation(); openPop(d); };
      st.dims.push(d); S.afterDraw = after; update(d); s3.draw();
    }
    function update(d) {
      const A_ = endW(d.a), B_ = endW(d.b); d.line.geometry.setFromPoints([A_, B_]); d.pts.geometry.setFromPoints([A_, B_]);
      const m = A_.clone().add(B_).multiplyScalar(0.5), p = toPx(m); d.el.style.display = p ? '' : 'none'; if (p) { d.el.style.left = p[0] + 'px'; d.el.style.top = p[1] + 'px'; } d.el.textContent = fmt(A_.distanceTo(B_));
    }
    function after() { st.dims.forEach(update); if (st.pop) placePop(); autoDims(); gridColor(); }
    function clearAll() { auto.forEach(d => { d.ed = false; d.info = null; d.line.visible = false; d.el.style.display = 'none'; }); st.dims.forEach(d => { grp.remove(d.line, d.pts); d.line.geometry.dispose(); d.pts.geometry.dispose(); d.el.remove(); }); st.dims = []; st.a = null; rub.visible = false; mark.style.display = 'none'; closePop(); }

    /* חלונית עריכת מידה */
    const pop = document.createElement('div'); pop.className = 's3p s3dp'; pop.style.display = 'none'; W.appendChild(pop);
    pop.innerHTML = `<b>מידת עזר</b><div id="dpC" style="color:var(--mut);direction:ltr;text-align:right"></div>
      <label>סוג המידה<select id="dpK"><option value="d">ישירה</option><option value="x">אופקית (X)</option><option value="y">אנכית (גובה)</option><option value="z">עומק (Z)</option></select></label>
      <label>ערך (ס״מ)<input type="number" id="dpV" step="1"></label>
      <label>מי זז<select id="dpM"><option value="b">הנקודה השנייה</option><option value="a">הנקודה הראשונה</option></select></label>
      <div class="s3r"><button class="btn outline" id="dpOk">החל</button><button class="btn outline" id="dpDel">מחק</button><button class="btn outline" id="dpX">סגור</button></div>`;
    const P = id => pop.querySelector(id), AX = { x: 0, y: 1, z: 2 };
    function comp(d, k) { const v = endW(d.b).sub(endW(d.a)); return k === 'd' ? v.length() : v.getComponent(AX[k]); }
    function fillPop() { const d = st.pop; if (!d) return; const v = endW(d.b).sub(endW(d.a)); P('#dpC').textContent = `X ${(v.x * 100).toFixed(1)} · Y ${(v.y * 100).toFixed(1)} · Z ${(v.z * 100).toFixed(1)}`; if (document.activeElement !== P('#dpV')) P('#dpV').value = Math.round(Math.abs(comp(d, P('#dpK').value)) * 1000) / 10; }
    function placePop() { const d = st.pop, p = toPx(endW(d.a).add(endW(d.b)).multiplyScalar(0.5)); if (!p) return; pop.style.left = Math.max(8, Math.min(W.clientWidth - 232, p[0] + 14)) + 'px'; pop.style.top = Math.max(8, Math.min(W.clientHeight - 260, p[1] + 14)) + 'px'; pop.style.right = 'auto'; fillPop(); }
    function openPop(d) { st.pop = d; pop.style.display = 'flex'; P('#dpV').value = ''; placePop(); }
    function closePop() { st.pop = null; pop.style.display = 'none'; }
    P('#dpK').onchange = () => { P('#dpV').value = ''; fillPop(); }; P('#dpX').onclick = closePop;
    P('#dpDel').onclick = () => { const d = st.pop; if (!d) return; grp.remove(d.line, d.pts); d.el.remove(); st.dims = st.dims.filter(x => x !== d); closePop(); s3.draw(); };
    P('#dpOk').onclick = () => {
      const d = st.pop; if (!d) return; const k = P('#dpK').value, val = parseFloat(P('#dpV').value) / 100; if (!isFinite(val) || val < 0) return;
      const mv = P('#dpM').value, end = d[mv], other = mv === 'b' ? d.a : d.b; if (!end.obj) { toast('הנקודה הזו על הרצפה ואינה יכולה לזוז. בחר את הצד השני'); return; }
      if (end.obj === other.obj) { toast('שתי הנקודות על אותו גוף: הוא יזוז כולו וההפרש לא ישתנה'); return; }
      const Av = endW(d.a), Bv = endW(d.b), diff = Bv.clone().sub(Av); let m;
      if (k === 'd') { const cur = diff.length(); if (cur < 1e-9) { toast('הנקודות חופפות, אין כיוון'); return; } m = diff.clone().multiplyScalar(1 / cur).multiplyScalar(cur - val); if (mv === 'b') m.negate(); }
      else { const i = AX[k], cur = diff.getComponent(i), target = (cur < 0 ? -1 : 1) * val; m = new T.Vector3(); m.setComponent(i, cur - target); if (mv === 'b') m.negate(); }
      moveObj(end.obj, m); s3.draw();
    };
    function moveObj(o, v) {
      const p = panelOf(o); if (p) s3.snap();
      if (p) { o.position.add(v); s3.savePose(p); s3.persist(); return; }
      const rec = A.elems3d.find(e => e.id === o.userData.id); if (!rec) return;
      s3.snap(); rec.pos = [rec.pos[0] + v.x, rec.pos[1] + v.y, rec.pos[2] + v.z]; if (s3.elApi) { s3.elApi.save(); s3.elApi.syncAll(); }
    }


    /* מידות עזר אוטומטיות: לאלמנט/גיליון הנבחר, המרחק לשכן הקרוב בכל כיוון (X,Y,Z). לחיצה על התווית מאפשרת להקליד מרחק מדויק. */
    const AC = [0xe5483a, 0x2f6fe4, 0x35a853], auto = [];
    for (let i = 0; i < 6; i++) {
      const d = { line: new T.Line(new T.BufferGeometry(), new T.LineBasicMaterial({ color: AC[(i >> 1)], depthTest: false })), el: document.createElement('div'), ed: false, info: null };
      d.line.renderOrder = 19; d.line.frustumCulled = false; d.line.visible = false; grp.add(d.line); d.el.className = 's3dl s3da'; d.el.style.display = 'none'; d.el.style.borderColor = '#' + AC[i >> 1].toString(16).padStart(6, '0'); W.appendChild(d.el);
      d.el.onclick = ev => { ev.stopPropagation(); if (d.ed || !d.info) return; startEdit(d); };
      auto.push(d);
    }
    function selObj() {
      if (!S.edit || st.on || st.pop) return null;
      const ea = s3.elApi; if (ea && ea.on() && ((s3.noGumball && s3.noGumball()) || ea.busy() || ['rect', 'circ', 'draw'].includes(ea.tool()))) return null;
      const id = ea && ea.on() && ea.sel && ea.sel();
      if (id && s3.elGroup) { const g = s3.elGroup.children.find(x => x.userData.id === id); if (g && g.userData.mesh) return { obj: g, mesh: g.userData.mesh, id }; }
      if (S.sel && S.sel.mesh) return { obj: S.sel.mesh, mesh: S.sel.mesh };
      return null;
    }
    const boxOf = m => { m.updateMatrixWorld(true); return new T.Box3().setFromObject(m); };
    function neighbours(sl) {
      const B = boxOf(sl.mesh), res = [], others = [];
      S.panels.forEach(p => { if (p.mesh !== sl.mesh) others.push(boxOf(p.mesh)); });
      if (s3.elGroup) s3.elGroup.children.forEach(g => { const m = g.userData.mesh; if (!m || g === sl.obj) return; const r = A.elems3d.find(e => e.id === g.userData.id); if (r && sl.id && (r.hid === sl.id)) return; const me = sl.id && A.elems3d.find(e => e.id === sl.id); if (me && me.hid === r.id) return; others.push(boxOf(m)); });
      const ax = ['x', 'y', 'z'];
      for (let a = 0; a < 3; a++) for (const sg of [1, -1]) {
        const o1 = ax[(a + 1) % 3], o2 = ax[(a + 2) % 3]; let best = null;
        for (const O of others) {
          const ov1 = Math.min(B.max[o1], O.max[o1]) - Math.max(B.min[o1], O.min[o1]), ov2 = Math.min(B.max[o2], O.max[o2]) - Math.max(B.min[o2], O.min[o2]); if (ov1 < 1e-3 || ov2 < 1e-3) continue;
          const gap = sg > 0 ? O.min[ax[a]] - B.max[ax[a]] : B.min[ax[a]] - O.max[ax[a]]; if (gap < 5e-4 || gap > 12) continue;
          if (!best || gap < best.gap) best = { gap, O, ov1, ov2 };
        }
        const cen = o => (Math.max(B.min[o], best ? best.O.min[o] : -1e9) + Math.min(B.max[o], best ? best.O.max[o] : 1e9)) / 2;
        if (best) { const p0 = new T.Vector3(), p1 = new T.Vector3(); p0[o1] = p1[o1] = cen(o1); p0[o2] = p1[o2] = cen(o2); p0[ax[a]] = sg > 0 ? B.max[ax[a]] : B.min[ax[a]]; p1[ax[a]] = sg > 0 ? best.O.min[ax[a]] : best.O.max[ax[a]]; res.push({ a, sg, gap: best.gap, p0, p1 }); }
        else if (a === 1 && sg < 0 && B.min.y > 5e-4) { const p0 = new T.Vector3((B.min.x + B.max.x) / 2, B.min.y, (B.min.z + B.max.z) / 2), p1 = p0.clone(); p1.y = 0; res.push({ a, sg, gap: B.min.y, p0, p1, floor: true }); }
      }
      return res;
    }
    function autoDims() {
      const sl = selObj(), list = sl ? neighbours(sl) : [];
      auto.forEach((d, i) => {
        const n = list.find(x => x.a * 2 + (x.sg > 0 ? 0 : 1) === i);
        if (!n) { if (d.ed) endEdit(d, false); d.info = null; d.line.visible = false; d.el.style.display = 'none'; return; }
        d.info = { n, sl }; d.line.geometry.setFromPoints([n.p0, n.p1]); d.line.visible = true;
        const p = toPx(n.p0.clone().add(n.p1).multiplyScalar(0.5)); d.el.style.display = p ? '' : 'none'; if (p) { d.el.style.left = p[0] + 'px'; d.el.style.top = p[1] + 'px'; }
        if (!d.ed) d.el.textContent = fmt(n.gap);
      });
    }
    function startEdit(d) {
      d.ed = true; const inp = document.createElement('input'); inp.type = 'number'; inp.step = '1'; inp.value = Math.round(d.info.n.gap * 1000) / 10; inp.style.cssText = 'width:64px;font-size:12px;direction:ltr'; d.el.textContent = ''; d.el.appendChild(inp); inp.focus(); inp.select();
      inp.onclick = ev => ev.stopPropagation(); inp.onpointerdown = ev => ev.stopPropagation();
      inp.onkeydown = ev => { ev.stopPropagation(); if (ev.key === 'Enter') { const v = parseFloat(inp.value) / 100; endEdit(d, isFinite(v) && v >= 0 ? v : null); } else if (ev.key === 'Escape') endEdit(d, null); };
      inp.onblur = () => { if (d.ed) endEdit(d, null); };
    }
    function endEdit(d, val) {
      const info = d.info; d.ed = false; d.el.textContent = info ? fmt(info.n.gap) : '';
      if (val == null || !info) return; const n = info.n, v = new T.Vector3(); v.setComponent(n.a, n.sg * (n.gap - val));
      if (Math.abs(n.gap - val) < 1e-6) return; moveObj(info.sl.obj, v); s3.draw();
    }


    /* קווי רשת תלת־ממדיים לתצוגה: רצפה / רצפה+קיר, בצעד 10/50/100 ס"מ, עם צירים צבעוניים בראשית */
    const GK = 'sheets.grid3d.v1', gs = (() => { try { return Object.assign({ m: '0', s: '5' }, JSON.parse(localStorage.getItem(GK) || '{}')); } catch (e) { return { m: '0', s: '5' }; } })();
    const gMinor = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({ transparent: true, opacity: 0.55 })), gMajor = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({ transparent: true, opacity: 0.9 })),
      gAx = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({ vertexColors: true })); [gMinor, gMajor, gAx].forEach(o => { o.frustumCulled = false; o.renderOrder = 2; o.visible = false; scene.add(o); });
    function buildGrid() {
      const step = gs.s / 100, X0 = -10, X1 = 10, Z0 = 0, Z1 = 10, Y1 = 4, mi = [], ma = [], n = v => Math.round(v / step + 1e-6);
      const put = (a, p0, p1, k) => (k % Math.max(1, Math.round(1 / step)) === 0 && step < 1 ? ma : mi).push(...p0, ...p1);
      for (let k = Math.ceil(X0 / step); k * step <= X1 + 1e-6; k++) { const x = k * step; put(0, [x, 0.003, Z0], [x, 0.003, Z1], k); if (gs.m === '2') put(0, [x, 0, -0.015], [x, Y1, -0.015], k); }
      for (let k = 0; k * step <= Z1 + 1e-6; k++) put(0, [X0, 0.003, k * step], [X1, 0.003, k * step], k);
      if (gs.m === '2') for (let k = 0; k * step <= Y1 + 1e-6; k++) put(0, [X0, k * step, -0.015], [X1, k * step, -0.015], k);
      gMinor.geometry.setAttribute('position', new T.Float32BufferAttribute(mi, 3)); gMajor.geometry.setAttribute('position', new T.Float32BufferAttribute(ma, 3));
      const ax = [0, 0.004, 0, 3, 0.004, 0, 0, 0.004, 0, 0, 0.004, 3, 0, 0, -0.012, 0, 3, -0.012], col = [.9, .28, .23, .9, .28, .23, .21, .66, .33, .21, .66, .33, .18, .44, .89, .18, .44, .89];
      gAx.geometry.setAttribute('position', new T.Float32BufferAttribute(ax, 3)); gAx.geometry.setAttribute('color', new T.Float32BufferAttribute(col, 3));
      const on = gs.m !== '0'; [gMinor, gMajor, gAx].forEach(o => o.visible = on); gridColor(); s3.draw();
    }
    function gridColor() { const dark = S.bg === 'dark', c = dark ? 0xffffff : 0x000000; gMinor.material.color.setHex(c); gMajor.material.color.setHex(c); gMinor.material.opacity = dark ? 0.25 : 0.18; gMajor.material.opacity = dark ? 0.5 : 0.4; }
    const gSel = document.createElement('select'); gSel.id = 's3GridV'; gSel.title = 'קווי רשת תלת־ממדיים לסידור הגיליונות';
    gSel.innerHTML = '<option value="0">רשת: כבויה</option><option value="1">רשת: רצפה</option><option value="2">רשת: רצפה + קיר</option>';
    const gStep = document.createElement('select'); gStep.id = 's3GridS'; gStep.title = 'מרווח הרשת'; gStep.innerHTML = '<option value="5">5 ס״מ</option><option value="10">10 ס״מ</option><option value="50">50 ס״מ</option><option value="100">1 מ׳</option>';
    gSel.value = gs.m; gStep.value = gs.s; const bgSeg = $('#s3Bg'); bgSeg.after(gSel); gSel.after(gStep); gStep.style.display = gs.m === '0' ? 'none' : '';
    const gSave = () => { try { localStorage.setItem(GK, JSON.stringify(gs)); } catch (e) {} };
    gSel.onchange = () => { gs.m = gSel.value; gStep.style.display = gs.m === '0' ? 'none' : ''; gSave(); buildGrid(); }; gStep.onchange = () => { gs.s = gStep.value; gSave(); buildGrid(); };
    buildGrid();

    /* מצב המידות */
    S.afterDraw = after;
    const prev = S.hooks || {}, btn = document.createElement('button'); btn.className = 'btn outline'; btn.id = 's3Dim'; btn.textContent = '📏 מידות'; (ov.querySelector('#s3El') || $('#s3Edit')).before(btn);
    const clr = document.createElement('button'); clr.className = 'btn outline'; clr.id = 's3DimClr'; clr.textContent = 'נקה מידות'; clr.style.display = 'none'; btn.after(clr); clr.onclick = () => { clearAll(); s3.draw(); };
    const hint = document.createElement('span'); hint.style.display = 'none'; hint.textContent = 'מידות: לחיצה על נקודה (פינה, קצה, גוף או רצפה) ואז על נקודה שנייה · לחיצה על הערך = עריכה והזזה · Esc = ביטול · סיבוב מצלמה בגרירה כרגיל'; (ov.querySelector('#s3H3') || $('#s3H2')).after(hint);
    function setOn(on, restore) {
      if (on) { if (S.edit) $('#s3Edit').click(); }
      st.on = on; btn.classList.toggle('on', on); clr.style.display = on ? '' : 'none'; hint.style.display = on ? '' : 'none';
      if (on) { ['#s3H1', '#s3H2', '#s3H3'].forEach(i => { const e = ov.querySelector(i); if (e) e.style.display = 'none'; }); }
      else { st.a = null; rub.visible = false; mark.style.display = 'none'; if (restore) $('#s3H1').style.display = ''; }
      renderer.domElement.style.cursor = on ? 'crosshair' : ''; s3.draw();
    }
    btn.onclick = () => setOn(!st.on, true);
    ['#s3Edit', '#s3El'].forEach(i => { const e = ov.querySelector(i); if (e) e.addEventListener('click', () => { if (st.on) setOn(false, false); }); });
    function click(e, c) {
      const h = pointAt(e, c); if (!h) return;
      if (!st.a) { st.a = h; return; }
      if (h.world.distanceTo(endW(st.a.end)) < 1e-4) return; addDim(st.a.end, h.end); st.a = null; rub.visible = false; s3.draw();
    }
    S.hooks = {
      open: () => prev.open && prev.open(),
      close() { clearAll(); if (st.on) setOn(false, true); if (prev.close) prev.close(); },
      down(e, a, b) { if (st.on) { st.down = e.button === 0 ? { x: e.clientX, y: e.clientY } : null; return false; } return prev.down ? prev.down(e, a, b) : false; },
      move(e, a, b) { return prev.move && prev.move(e, a, b); },
      up(e, a, b) { return prev.up && prev.up(e, a, b); },
      upAny(e, setRay, ray, mode) {
        if (st.on && st.down && mode === 1 && Math.abs(e.clientX - st.down.x) + Math.abs(e.clientY - st.down.y) < 5) click(e, { setRay, ray });
        st.down = null; if (prev.upAny) prev.upAny(e, setRay, ray, mode);
      },
      hover(e, setRay, ray) {
        if (!st.on) return prev.hover && prev.hover(e, setRay, ray);
        const h = pointAt(e, { setRay, ray }), r = renderer.domElement.getBoundingClientRect();
        if (!h) { mark.style.display = 'none'; return; } const p = toPx(h.world); if (p) { mark.style.display = ''; mark.style.left = p[0] + 'px'; mark.style.top = p[1] + 'px'; }
        if (st.a) { rub.geometry.setFromPoints([endW(st.a.end), h.world]); rub.visible = true; rub.frustumCulled = false; s3.draw(); }
      },
      dbl(e, a, b) { if (st.on) return true; return prev.dbl ? prev.dbl(e, a, b) : false; },
      key(e) {
        if (st.on && e.key === 'Escape') { if (st.pop) { closePop(); return true; } if (st.a) { st.a = null; rub.visible = false; s3.draw(); return true; } setOn(false, true); return true; }
        return prev.key ? prev.key(e) : false;
      }
    };
  }
})();
