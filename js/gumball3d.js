/* Gumball בסגנון Rhino לגוף הנבחר בתצוגת ההגשה (אלמנט או לוח).
   חצים = הזזה לאורך ציר · ריבועים = הזזה במישור · קשתות = סיבוב · קוביות על הצירים = קנה מידה לציר · כדור במרכז = קנה מידה אחיד.
   Ctrl בתחילת גרירה = העתקה (אלמנטים). לחיצה על ידית בלי גרירה = הקלדת ערך מדויק. F4 = הצגה/הסתרה.
   הצירים מיושרים לגוף (לפי הסיבוב שלו סביב הציר האנכי). אלמנט: כל הפעולות. לוח: הזזה וסיבוב סביב הציר האנכי בלבד. */
(function () {
  const A = window.App;
  (A.s3Init = A.s3Init || []).push(init);
  function init(s3) {
    const { S, scene, camera, T, renderer, W } = s3, gb = new T.Group(); gb.visible = false; scene.add(gb);
    const st = { on: true, G: null, hot: null }, handles = [], Y = new T.Vector3(0, 1, 0);
    const COL = [0xe5483a, 0x2f6fe4, 0x35a853];   // X, גובה (Y), עומק (Z)
    const AX = [new T.Vector3(1, 0, 0), new T.Vector3(0, 1, 0), new T.Vector3(0, 0, 1)], NAME = ['X', 'גובה', 'עומק'];
    function mk(geo, col, ud, vis = true) {
      const m = new T.Mesh(geo, new T.MeshBasicMaterial({ color: col, depthTest: false, transparent: true, opacity: 0.95, side: T.DoubleSide })); m.renderOrder = 30; m.visible = vis; m.userData = Object.assign({ col, on: true }, ud); gb.add(m); handles.push(m); return m;
    }
    for (let i = 0; i < 3; i++) {
      const q = new T.Quaternion().setFromUnitVectors(Y, AX[i]);
      const shaft = mk(new T.CylinderGeometry(0.022, 0.022, 0.78, 8), COL[i], { kind: 'move', i }); shaft.position.copy(AX[i]).multiplyScalar(0.5); shaft.quaternion.copy(q);
      const tip = mk(new T.ConeGeometry(0.07, 0.22, 14), COL[i], { kind: 'move', i }); tip.position.copy(AX[i]).multiplyScalar(1.0); tip.quaternion.copy(q);
      const cube = mk(new T.BoxGeometry(0.09, 0.09, 0.09), COL[i], { kind: 'scale', i }); cube.position.copy(AX[i]).multiplyScalar(0.58);
      const a = AX[(i + 1) % 3], b = AX[(i + 2) % 3], basis = new T.Matrix4().makeBasis(a, b, AX[i]);
      const arc = mk(new T.TorusGeometry(0.82, 0.02, 6, 28, Math.PI / 2), COL[i], { kind: 'rot', i }); arc.quaternion.setFromRotationMatrix(basis);
      const prox = mk(new T.TorusGeometry(0.82, 0.05, 6, 20, Math.PI / 2), COL[i], { kind: 'rot', i, proxy: true }, false); prox.quaternion.setFromRotationMatrix(basis);
      const sq = mk(new T.PlaneGeometry(0.17, 0.17), COL[i], { kind: 'plane', i }); sq.material.opacity = 0.7;
      sq.position.copy(a).add(b).multiplyScalar(0.36); sq.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), AX[i]);
    }
    mk(new T.SphereGeometry(0.09, 14, 10), 0xb0b4ba, { kind: 'uni' });
    const pickable = () => handles.filter(h => h.userData.on);

    /* מתאם ללוח */
    function panelTarget(p) {
      const m = p.mesh; let s0 = null;
      return {
        caps: { move: true, rot: [0, 1, 0], scale: false, copy: false, pv: true }, yaw: () => m.rotation.y * 180 / Math.PI, center: () => m.position.clone(),
        begin() { s3.snap(); s0 = { pos: m.position.clone(), ry: m.rotation.y }; },
        apply(op) { if (op.t === 'move') m.position.copy(s0.pos).add(op.v); else if (op.t === 'rot' && op.axis === 1) { m.rotation.y = s0.ry + op.ang; if (this.pv) m.position.copy(this.pv).add(s0.pos.clone().sub(this.pv).applyAxisAngle(Y, op.ang)); } s3.refreshP(); return true; },
        end(ch) { if (ch) { s3.savePose(p); s3.persist(); } else s3.dropSnap(); }
      };
    }
    function target() {
      if (!st.on || !S.edit) return null;
      if (s3.noGumball && s3.noGumball()) return null;
      const t = s3.elApi && s3.elApi.target && s3.elApi.on() ? s3.elApi.target() : null; if (t) return t;
      return S.sel ? panelTarget(S.sel) : null;
    }
    /* נקודות בקרה (CP): לחיצה על פינה / אמצע צלע / מרכז מעבירה אליה את ה-Gumball, והסיבוב האנכי יהיה סביבה */
    const cpPts = new T.Points(new T.BufferGeometry(), new T.PointsMaterial({ color: 0xff9d2e, size: 9, sizeAttenuation: false, depthTest: false })); cpPts.renderOrder = 29; cpPts.frustumCulled = false; cpPts.visible = false; scene.add(cpPts);
    let cpList = [];
    function selInfo() {
      const id = s3.elApi && s3.elApi.on() && s3.elApi.sel && s3.elApi.sel(); let m = null, key = null, panel = false;
      if (id && s3.elGroup) { const gr = s3.elGroup.children.find(x => x.userData.id === id); if (gr && gr.userData.mesh) { m = gr.userData.mesh; key = id; } }
      if (!m && S.sel && S.sel.mesh) { m = S.sel.mesh; key = 'p' + m.uuid; panel = true; }
      return m ? { m, key, panel } : null;
    }
    function cpsOf(si) {
      const m = si.m; if (!m.geometry) return []; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox, cx = (b.min.x + b.max.x) / 2, cy = (b.min.y + b.max.y) / 2, cz = (b.min.z + b.max.z) / 2, o = [];
      if (si.panel) { for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) o.push([x, y, b.max.z]); [[cx, b.min.y], [cx, b.max.y], [b.min.x, cy], [b.max.x, cy], [cx, cy]].forEach(q => o.push([q[0], q[1], b.max.z])); }
      else { for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) o.push([x, y, z]); [[cx, b.min.y, b.min.z], [cx, b.min.y, b.max.z], [b.min.x, b.min.y, cz], [b.max.x, b.min.y, cz]].forEach(q => o.push(q)); }
      return o.map(a => ({ m, local: new T.Vector3(a[0], a[1], a[2]) }));
    }
    function pvWorld() { const si = selInfo(); if (!st.pv || !si || st.pv.key !== si.key) { st.pv = null; return null; } si.m.updateMatrixWorld(true); return si.m.localToWorld(st.pv.local.clone()); }
    const cen = t => pvWorld() || t.center();
    function updateCps(t) {
      const si = t && t.caps.pv ? selInfo() : null; if (!si) { cpPts.visible = false; cpList = []; return; }
      si.m.updateMatrixWorld(true); cpList = cpsOf(si).map(c => Object.assign(c, { key: si.key, w: si.m.localToWorld(c.local.clone()) }));
      cpPts.geometry.setFromPoints(cpList.map(c => c.w)); cpPts.visible = true;
    }
    function cpAt(e) {
      const r = renderer.domElement.getBoundingClientRect(); let best = 10, hit = null;
      for (const c of cpList) { const v = c.w.clone().project(camera); if (v.z > 1) continue; const d = Math.hypot((v.x + 1) / 2 * r.width + r.left - e.clientX, (1 - v.y) / 2 * r.height + r.top - e.clientY); if (d < best) { best = d; hit = c; } }
      return hit;
    }
    const ax = (t, i) => AX[i].clone().applyAxisAngle(Y, t.yaw() * Math.PI / 180);

    /* מצב ידיות לפי היכולות של היעד, וגודל קבוע על המסך */
    function update() {
      const t = target(); gb.visible = !!t; st.t = t; updateCps(t); if (!t) return;
      const c = cen(t); gb.position.copy(c); gb.rotation.y = t.yaw() * Math.PI / 180; gb.scale.setScalar(Math.max(0.03, camera.position.distanceTo(c) * 0.045));
      handles.forEach(h => { const k = h.userData.kind, i = h.userData.i; const on = k === 'move' || k === 'plane' ? t.caps.move : k === 'rot' ? !!t.caps.rot[i] : (t.caps.scale); h.userData.on = !!on; h.visible = !!on && !h.userData.proxy; h.material.color.setHex(h === st.hot ? 0xffd400 : h.userData.col); });
    }
    (S.beforeList = S.beforeList || []).push(update);

    /* מתמטיקה של הגרירה */
    function lineParam(ray, P0, U) { const o = ray.origin.clone().sub(P0), D = ray.direction, b = D.dot(U), d = D.dot(o), e = U.dot(o), den = 1 - b * b; return Math.abs(den) < 1e-6 ? 0 : (e - b * d) / den; }
    const hitPlane = (ray, P0, n) => ray.intersectPlane(new T.Plane().setFromNormalAndCoplanarPoint(n, P0), new T.Vector3());
    const grid = () => S.grid / 100;
    const snapV = v => { const g = grid(); return g ? Math.round(v / g) * g : v; };
    function opFor(G, ray) {
      const P0 = G.pivot, k = G.h.userData.kind, i = G.h.userData.i;
      if (k === 'move') { const U = ax(G.t, i), dt = snapV(lineParam(ray, P0, U) - G.p0); return { t: 'move', v: U.clone().multiplyScalar(dt) }; }
      if (k === 'plane') {
        const n = ax(G.t, i), h = hitPlane(ray, P0, n); if (!h) return null; const d = h.clone().sub(G.hit0), a = ax(G.t, (i + 1) % 3), b = ax(G.t, (i + 2) % 3);
        return { t: 'move', v: a.multiplyScalar(snapV(d.dot(a))).add(b.multiplyScalar(snapV(d.dot(b)))) };
      }
      if (k === 'rot') {
        const n = ax(G.t, i), h = hitPlane(ray, P0, n); if (!h) return null; const v = h.clone().sub(P0); let ang = Math.atan2(n.dot(G.v0.clone().cross(v)), G.v0.dot(v));
        if (grid()) ang = Math.round(ang / (5 * Math.PI / 180)) * 5 * Math.PI / 180; return { t: 'rot', axis: i, ang };
      }
      if (k === 'scale') { const U = ax(G.t, i), t = lineParam(ray, P0, U); if (Math.abs(G.p0) < 1e-3) return null; const f = Math.min(20, Math.max(0.05, t / G.p0)), s = [1, 1, 1]; s[i] = f; return { t: 'scale', s }; }
      if (k === 'uni') { const n = camera.getWorldDirection(new T.Vector3()).negate(), h = hitPlane(ray, P0, n); if (!h) return null; const f = Math.min(20, Math.max(0.05, h.distanceTo(P0) / (G.d0 || 1))); return { t: 'scale', s: [f, f, f] }; }
      return null;
    }
    function typed(G) {
      const k = G.h.userData.kind, i = G.h.userData.i;
      if (k === 'move') { const v = parseFloat(prompt('מרחק הזזה לאורך ציר ' + NAME[i] + ' (ס״מ, שלילי = כיוון הפוך):', '0')); return isFinite(v) ? { t: 'move', v: ax(G.t, i).multiplyScalar(v / 100) } : null; }
      if (k === 'rot') { const v = parseFloat(prompt('זווית סיבוב סביב ציר ' + NAME[i] + ' (מעלות):', '0')); return isFinite(v) ? { t: 'rot', axis: i, ang: v * Math.PI / 180 } : null; }
      if (k === 'scale') { const v = parseFloat(prompt('קנה מידה בציר ' + NAME[i] + ' (%):', '100')); if (!(v > 1)) return null; const s = [1, 1, 1]; s[i] = v / 100; return { t: 'scale', s }; }
      if (k === 'uni') { const v = parseFloat(prompt('קנה מידה אחיד (%):', '100')); return v > 1 ? { t: 'scale', s: [v / 100, v / 100, v / 100] } : null; }
      return null;
    }
    function handleAt(e, setRay, ray) { setRay(e); const hs = ray.intersectObjects(pickable(), false); if (!hs.length) return null; const np = hs.find(h => !h.object.userData.proxy); return (np && (hs[0] === np || np.distance < hs[0].distance * 1.15) ? np : hs[0]).object; }

    /* חיבור לשרשרת ה-hooks */
    const prev = S.hooks || {}, bar = W.querySelector('.s3t');
    if (bar) { const b = document.createElement('button'); b.id = 'tGb'; b.className = 'on'; b.title = 'Gumball: הצגה / הסתרה (F4)'; b.innerHTML = (s3.icon ? s3.icon('<circle cx="12" cy="12" r="2.2" fill="currentColor"/><path d="M12 3v5M12 16v5M3 12h5M16 12h5"/><path d="M18 6l-3 3" stroke="#e5483a"/>') : '⌖') + '<span>גמבל</span>'; bar.insertBefore(b, bar.querySelector('hr')); b.onclick = () => { st.on = !st.on; b.classList.toggle('on', st.on); s3.draw(); }; st.btn = b; }
    S.hooks = Object.assign({}, prev, {
      down(e, setRay, ray) {
        if (e.button === 0 && st.on) {
          const t = target(), hd = t && handleAt(e, setRay, ray);
          if (hd) {
            const pivot = cen(t), G = { t, h: hd, pivot, sx: e.clientX, sy: e.clientY, moved: false, changed: false };
            const k = hd.userData.kind, i = hd.userData.i;
            if (k === 'move' || k === 'scale') G.p0 = lineParam(ray.ray, pivot, ax(t, i));
            else if (k === 'plane') G.hit0 = hitPlane(ray.ray, pivot, ax(t, i)) || pivot.clone();
            else if (k === 'rot') G.v0 = (hitPlane(ray.ray, pivot, ax(t, i)) || pivot.clone().add(AX[0])).sub(pivot);
            else { const n = camera.getWorldDirection(new T.Vector3()).negate(); G.d0 = (hitPlane(ray.ray, pivot, n) || pivot.clone()).distanceTo(pivot); }
            t.pv = pvWorld(); t.begin(e.ctrlKey && t.caps.copy); st.G = G; return true;
          }
          const cp = t && t.caps.pv && cpAt(e);
          if (cp) { const same = st.pv && st.pv.key === cp.key && st.pv.local.distanceTo(cp.local) < 1e-6; st.pv = same ? null : { key: cp.key, local: cp.local.clone() }; if (A.toast) A.toast(same ? 'ה-Gumball חזר למרכז' : 'ה-Gumball הועבר לנקודה: הסיבוב האנכי יהיה סביבה'); s3.draw(); return true; }
        }
        return prev.down ? prev.down(e, setRay, ray) : false;
      },
      move(e, setRay, ray) {
        const G = st.G; if (!G) return prev.move && prev.move(e, setRay, ray);
        if (!G.moved && Math.abs(e.clientX - G.sx) + Math.abs(e.clientY - G.sy) < 4) return; G.moved = true; setRay(e);
        const op = opFor(G, ray.ray); if (op && G.t.apply(op) !== false) G.changed = true; s3.draw();
      },
      up(e, setRay, ray) {
        const G = st.G; if (!G) return prev.up && prev.up(e, setRay, ray); st.G = null;
        if (!G.moved) { const op = typed(G); if (op && G.t.apply(op) !== false) G.changed = true; }
        G.t.end(G.changed); if (G.changed && G.h.userData.kind === 'rot') st.pv = null; s3.draw();
      },
      hover(e, setRay, ray) {
        if (st.on && !st.G && target()) { const h = handleAt(e, setRay, ray), p = h && h.userData.proxy ? handles.find(x => x !== h && !x.userData.proxy && x.userData.kind === 'rot' && x.userData.i === h.userData.i) : h; if (p !== st.hot) { st.hot = p; s3.draw(); } }
        if (prev.hover) prev.hover(e, setRay, ray);
      },
      key(e) { if (e.key === 'F4') { e.preventDefault(); if (st.btn) st.btn.click(); return true; } return prev.key ? prev.key(e) : false; }
    });
  }
})();
