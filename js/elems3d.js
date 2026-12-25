/* אלמנטים תלת־ממדיים בתצוגת ההגשה.
   אלמנט = רשת: v = נקודות [[x,y,z]], f = פאות (רשימות אינדקסים של נקודות, כיוון החוצה). קואורדינטות מקומיות במטרים.
   עבודה על הרשת: משיכה/דחיפה והטיה של פאה, בחירה עם Ctrl+Shift של נקודה/קו/פאה ועיוות שלה עם ה-Gumball (כמו ב-Rhino),
   פיצול פאה מרובעת (קו רכס), קנה מידה/סיבוב/הזזה של כל הגוף. אלמנטים ישנים שנשמרו כמישורים מומרים לרשת. */
(function () {
  const A = window.App;
  try { A.elems3d = JSON.parse(localStorage.getItem('sheets.elems3d.v1')) || []; } catch (e) { A.elems3d = []; }
  A.saveElems = () => { try { localStorage.setItem('sheets.elems3d.v1', JSON.stringify(A.elems3d)); } catch (e) { } };
  (A.s3Init = A.s3Init || []).push(init);

  /* ---------- וקטורים ---------- */
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = a => Math.hypot(a[0], a[1], a[2]), norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, dist = (a, b) => len(sub(a, b));
  const newell = P => { let n = [0, 0, 0]; for (let i = 0; i < P.length; i++) n = add(n, cross(P[i], P[(i + 1) % P.length])); return n; };
  const centroid = P => { let c = [0, 0, 0]; P.forEach(p => { c = add(c, p); }); return mul(c, 1 / P.length); };
  const rotY = (v, deg) => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c]; };
  function rodrigues(v, k, th) { const c = Math.cos(th), s = Math.sin(th); return add(add(mul(v, c), mul(cross(k, v), s)), mul(k, dot(k, v) * (1 - c))); }

  /* ---------- חלוקה למשולשים (פאה יכולה להיות לא קמורה או לא שטוחה) ---------- */
  function triangulate(P) {
    const n = P.length; if (n < 3) return []; if (n === 3) return [[0, 1, 2]];
    if (n === 4) return dist(P[0], P[2]) <= dist(P[1], P[3]) ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 3], [1, 2, 3]];
    const N = newell(P), ax = Math.abs(N[0]) > Math.abs(N[1]) ? (Math.abs(N[0]) > Math.abs(N[2]) ? 0 : 2) : (Math.abs(N[1]) > Math.abs(N[2]) ? 1 : 2);
    const u = (ax + 1) % 3, w = (ax + 2) % 3, sg = N[ax] >= 0 ? 1 : -1, Q = P.map(p => [p[u] * sg, p[w]]);
    const cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const inT = (p, a, b, c) => cr(a, b, p) >= -1e-12 && cr(b, c, p) >= -1e-12 && cr(c, a, p) >= -1e-12;
    const idx = P.map((_, i) => i), out = []; let guard = 0;
    while (idx.length > 3 && guard++ < 1000) {
      let cut = false;
      for (let k = 0; k < idx.length; k++) {
        const i0 = idx[(k + idx.length - 1) % idx.length], i1 = idx[k], i2 = idx[(k + 1) % idx.length];
        if (cr(Q[i0], Q[i1], Q[i2]) <= 1e-12) continue;
        if (idx.some(j => j !== i0 && j !== i1 && j !== i2 && inT(Q[j], Q[i0], Q[i1], Q[i2]))) continue;
        out.push([i0, i1, i2]); idx.splice(k, 1); cut = true; break;
      }
      if (!cut) { for (let k = 1; k < idx.length - 1; k++) out.push([idx[0], idx[k], idx[k + 1]]); return out; }
    }
    if (idx.length === 3) out.push([idx[0], idx[1], idx[2]]); return out;
  }

  /* ---------- בניית רשתות ---------- */
  const ngon = (r, n = 40) => Array.from({ length: n }, (_, i) => [r * Math.cos(2 * Math.PI * i / n), r * Math.sin(2 * Math.PI * i / n)]);
  function prismMesh(pts, h) {
    const P = pts.slice(), n = P.length, v = [...P.map(p => [p[0], 0, p[1]]), ...P.map(p => [p[0], h, p[1]])], f = [];
    f.push(P.map((_, i) => n + i)); f.push(P.map((_, i) => n - 1 - i));
    for (let i = 0; i < n; i++) f.push([i, (i + 1) % n, n + (i + 1) % n, n + i]);
    // כיוון: פאת הגג כלפי מעלה, הבסיס כלפי מטה, הצדדים החוצה
    if (newell(f[0].map(i => v[i]))[1] < 0) f.forEach(l => l.reverse());
    return { v, f };
  }
  function coneMesh(r, h) {
    const P = ngon(r), n = P.length, v = [...P.map(p => [p[0], 0, p[1]]), [0, h, 0]], f = [P.map((_, i) => n - 1 - i)];
    for (let i = 0; i < n; i++) f.push([i, (i + 1) % n, n]);
    if (newell(f[0].map(i => v[i]))[1] > 0) f.forEach(l => l.reverse());
    const t = f[1].map(i => v[i]); if (dot(newell(t), sub(centroid(t), [0, h / 3, 0])) < 0) f.forEach((l, k) => { if (k) l.reverse(); });
    return { v, f };
  }
  function sphereMesh(T, r) {
    const g = new T.IcosahedronGeometry(r, 2).toNonIndexed(), Pp = g.attributes.position, v = [], f = [], map = new Map();
    const id = p => { const k = Math.round(p[0] * 1e4) + ',' + Math.round(p[1] * 1e4) + ',' + Math.round(p[2] * 1e4); if (!map.has(k)) { map.set(k, v.length); v.push([p[0], p[1] + r, p[2]]); } return map.get(k); };
    for (let i = 0; i < Pp.count; i += 3) f.push([0, 1, 2].map(k => id([Pp.getX(i + k), Pp.getY(i + k), Pp.getZ(i + k)])));
    g.dispose(); return { v, f };
  }
  /* תאימות לאחור: אלמנטים שנשמרו כמישורים (גוף קמור) */
  function clipPoly(poly, q) {
    const out = [], m = poly.length, s = poly.map(p => q[0] * p[0] + q[1] * p[1] + q[2] * p[2] - q[3]);
    for (let i = 0; i < m; i++) {
      const j = (i + 1) % m, a = poly[i], b = poly[j], sa = s[i], sb = s[j], ia = sa <= 1e-9, ib = sb <= 1e-9;
      if (ia) out.push(a); if (ia !== ib) { const t = sa / (sa - sb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]); }
    }
    return out;
  }
  function meshFromPlanes(planes) {
    const v = [], f = [], map = new Map(), id = p => { const k = Math.round(p[0] * 1e4) + ',' + Math.round(p[1] * 1e4) + ',' + Math.round(p[2] * 1e4); if (!map.has(k)) { map.set(k, v.length); v.push(p); } return map.get(k); };
    planes.forEach((pl, i) => {
      const N = [pl[0], pl[1], pl[2]];
      for (let j = i + 1; j < planes.length; j++) { const q = planes[j]; if (Math.abs(q[0] - N[0]) + Math.abs(q[1] - N[1]) + Math.abs(q[2] - N[2]) < 1e-6 && Math.abs(q[3] - pl[3]) < 1e-6) return; }
      const u = norm(cross(N, Math.abs(N[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), w = cross(N, u), c = mul(N, pl[3]), R = 200;
      let poly = [add(add(c, mul(u, R)), mul(w, R)), add(add(c, mul(u, -R)), mul(w, R)), add(add(c, mul(u, -R)), mul(w, -R)), add(add(c, mul(u, R)), mul(w, -R))];
      planes.forEach((q, j) => { if (j !== i && poly.length >= 3) poly = clipPoly(poly, q); });
      if (poly.length < 3) return; if (dot(newell(poly), N) < 0) poly.reverse();
      const loop = poly.map(id).filter((x, k, a) => x !== a[(k + 1) % a.length]); if (loop.length >= 3) f.push(loop);
    });
    return { v, f };
  }

  /* ---------- ממשק ---------- */
  function init(s3) {
    const { S, ov, W, scene, camera, T, renderer } = s3, E = { on: false, tool: 'sel', sel: null, face: null, sub: [], t0: null, pts: [] };
    const ents = new Map(), elGroup = new T.Group(); scene.add(elGroup);
    const $ = id => ov.querySelector(id), list = () => A.elems3d, elOf = id => list().find(e => e.id === id);
    const mkM = (col, op) => new T.MeshBasicMaterial({ color: col, transparent: true, opacity: op, side: T.DoubleSide, depthWrite: false });
    const hl = new T.Mesh(new T.BufferGeometry(), mkM(0x4da3ff, 0.4)); hl.renderOrder = 5; hl.visible = false;
    const selF = new T.Mesh(new T.BufferGeometry(), mkM(0xff7a00, 0.45)); selF.renderOrder = 6; selF.visible = false;
    const axisLine = new T.Line(new T.BufferGeometry(), new T.LineBasicMaterial({ color: 0x1f6feb, depthTest: false })); axisLine.renderOrder = 7; axisLine.visible = false;
    const prev = new T.Line(new T.BufferGeometry(), new T.LineBasicMaterial({ color: 0xff7a00, depthTest: false })); prev.renderOrder = 8; prev.visible = false; scene.add(prev);
    const subG = new T.Group(), hovG = new T.Group();   // הדגשת בחירת נקודות/קווים/פאות, והדגשת מה שייבחר
    const toast = m => A.toast && A.toast(m), draw = () => s3.draw();
    const ptsMat = (c, sz) => new T.PointsMaterial({ color: c, size: sz, sizeAttenuation: false, depthTest: false }), lnMat = c => new T.LineBasicMaterial({ color: c, depthTest: false });

    const migrate = el => { if (!el.v) { const m = meshFromPlanes(el.planes || []); el.v = m.v; el.f = m.f; delete el.planes; } };
    const bboxOf = el => { const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; el.v.forEach(p => { for (let i = 0; i < 3; i++) { mn[i] = Math.min(mn[i], p[i]); mx[i] = Math.max(mx[i], p[i]); } }); return { mn, mx }; };
    const loopPts = (el, fi) => el.f[fi].map(i => el.v[i]), faceN = (el, fi) => norm(newell(loopPts(el, fi)));
    const uniq = a => Array.from(new Set(a));

    /* פאות באותו מישור מחוברות נחשבות לפאה אחת (כמו בסקצ'אפ); חורים בפאה; משיכה/דחיפה של משטח אל תוך גוף או החוצה ממנו */
    function faceGroup(el, fi) {
      const n0 = faceN(el, fi), p0 = el.v[el.f[fi][0]], em = new Map();
      el.f.forEach((L, i) => { for (let k = 0; k < L.length; k++) { const a = L[k], b = L[(k + 1) % L.length], key = a < b ? a + '_' + b : b + '_' + a; (em.get(key) || em.set(key, []).get(key)).push(i); } });
      const seen = new Set([fi]), q = [fi];
      while (q.length) {
        const i = q.pop(), L = el.f[i];
        for (let k = 0; k < L.length; k++) {
          const a = L[k], b = L[(k + 1) % L.length], key = a < b ? a + '_' + b : b + '_' + a;
          (em.get(key) || []).forEach(j => { if (seen.has(j)) return; if (dot(faceN(el, j), n0) > 0.9999 && Math.abs(dot(sub(el.v[el.f[j][0]], p0), n0)) < 1e-4) { seen.add(j); q.push(j); } });
        }
      }
      return [...seen];
    }
    const facesMesh = (mesh, el, fis) => {
      const pos = []; fis.filter(fi => el.f[fi]).forEach(fi => { const Pp = loopPts(el, fi), nn = faceN(el, fi); triangulate(Pp).forEach(t => t.forEach(k => pos.push(Pp[k][0] + nn[0] * 0.002, Pp[k][1] + nn[1] * 0.002, Pp[k][2] + nn[2] * 0.002))); });
      mesh.geometry.dispose(); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); mesh.geometry = g;
    };
    function boundaryLoops(objs) {
      const dir = new Map(); objs.forEach(L => { for (let k = 0; k < L.length; k++) dir.set(L[k] + '_' + L[(k + 1) % L.length], [L[k], L[(k + 1) % L.length]]); });
      const out = []; dir.forEach(([a, b]) => { if (!dir.has(b + '_' + a)) out.push([a, b]); });
      const next = new Map(); out.forEach(([a, b]) => next.set(a, b)); const loops = [], used = new Set();
      out.forEach(([a]) => { if (used.has(a)) return; const loop = []; let c = a; while (c != null && !used.has(c)) { used.add(c); loop.push(c); c = next.get(c); } if (loop.length >= 3) loops.push(loop); });
      return loops;
    }
    const planeBasis = n => { const u = Math.abs(n[1]) > 0.9 ? [1, 0, 0] : norm(cross([0, 1, 0], n)); return { u, w: cross(n, u) }; };
    const to2 = (p, o, B) => { const d = sub(p, o); return [dot(d, B.u), dot(d, B.w)]; };
    const inPoly2 = (q, Pp) => { let c = false; for (let i = 0, j = Pp.length - 1; i < Pp.length; j = i++) if ((Pp[i][1] > q[1]) !== (Pp[j][1] > q[1]) && q[0] < (Pp[j][0] - Pp[i][0]) * (q[1] - Pp[i][1]) / (Pp[j][1] - Pp[i][1]) + Pp[i][0]) c = !c; return c; };
    const distPoly2 = (q, Pp) => { let m = 1e9; for (let i = 0; i < Pp.length; i++) { const a = Pp[i], b = Pp[(i + 1) % Pp.length], ab = [b[0] - a[0], b[1] - a[1]], t = Math.max(0, Math.min(1, ((q[0] - a[0]) * ab[0] + (q[1] - a[1]) * ab[1]) / ((ab[0] * ab[0] + ab[1] * ab[1]) || 1))); m = Math.min(m, Math.hypot(a[0] + ab[0] * t - q[0], a[1] + ab[1] * t - q[1])); } return m; };
    function regionOf(m, objs, n) { const loops = boundaryLoops(objs), ar = loops.map(L => dot(newell(L.map(i => m.v[i])), n)), oi = ar.indexOf(Math.max(...ar)); return { outer: loops[oi], holes: loops.filter((_, i) => i !== oi) }; }
    function inRegion(m, objs, pts, n) {
      const B = planeBasis(n), o = m.v[objs[0][0]], { outer, holes } = regionOf(m, objs, n), P2 = ids => ids.map(i => to2(m.v[i], o, B)), O2 = P2(outer), H2 = holes.map(P2);
      return pts.every(p => { const q = to2(p, o, B); return inPoly2(q, O2) && distPoly2(q, O2) > 0.001 && H2.every(h => !inPoly2(q, h) && distPoly2(q, h) > 0.001); });
    }
    function retriangulate(m, objs, extraHoles, n) {
      const { outer, holes } = regionOf(m, objs, n), hs = holes.concat(extraHoles), B = planeBasis(n), o = m.v[outer[0]], V2 = ids => ids.map(i => new T.Vector2(...to2(m.v[i], o, B)));
      const all = outer.concat(...hs), tri = T.ShapeUtils.triangulateShape(V2(outer), hs.map(V2)), set = new Set(objs);
      const nf = tri.map(t => t.map(k => all[k])); nf.forEach(t => { if (dot(newell(t.map(i => m.v[i])), n) < 0) t.reverse(); });
      m.f = m.f.filter(L => !set.has(L)).concat(nf);
    }
    function hostPush(base, sp, t) {
      const m = JSON.parse(base); if (Math.abs(t) < 1e-6) return m; const n = sp.n; let thr = null;
      if (t < 0) { const pl = dot(sp.S0[0], n) + t; for (let i = 0; i < m.f.length && !thr; i++) { if (sp.group.includes(i)) continue; if (dot(faceN(m, i), n) > -0.999) continue; if (Math.abs(dot(m.v[m.f[i][0]], n) - pl) > 1e-3) continue; const objs = faceGroup(m, i).map(k => m.f[k]); if (inRegion(m, objs, sp.S0.map(p => add(p, mul(n, t))), n)) thr = objs; } }
      const gobj = sp.group.map(i => m.f[i]), hi = sp.S0.map(p => (m.v.push(p.slice()), m.v.length - 1)), lo = sp.S0.map(p => (m.v.push(add(p, mul(n, t))), m.v.length - 1)), N = hi.length;
      for (let k = 0; k < N; k++) m.f.push([hi[k], hi[(k + 1) % N], lo[(k + 1) % N], lo[k]]);
      if (!thr) m.f.push(lo.slice());
      retriangulate(m, gobj, [hi], n); if (thr) retriangulate(m, thr, [lo], n);
      return m;
    }
    function findHost(sh) {
      const H = elOf(sh.hid); if (!H || H === sh || H.f.length < 2) return null; if (dist(H.pos, sh.pos) > 1e-6 || Math.abs(H.ry - sh.ry) > 1e-6) return null;
      const sn = faceN(sh, 0);
      for (let i = 0; i < H.f.length; i++) {
        const nF = faceN(H, i); if (dot(nF, sn) < 0.999) continue; const q = H.v[H.f[i][0]]; if (Math.abs(dot(sub(sh.v[0], q), nF)) > 0.003) continue;
        const group = faceGroup(H, i), objs = group.map(k => H.f[k]), S0 = sh.v.map(p => sub(p, mul(nF, dot(sub(p, q), nF))));
        if (!inRegion(H, objs, S0, nF)) continue;
        const depths = []; H.f.forEach((F, k) => { if (group.includes(k)) return; if (dot(faceN(H, k), nF) > -0.999) return; const d = dot(sub(H.v[F[0]], S0[0]), nF); if (d < 0) depths.push(d); });
        return { H, group, n: nF, S0, depths };
      }
      return null;
    }
    function applyHost(L, t) { const H = elOf(L.hid); if (!H) return; const m = hostPush(L.base, L, t); H.v = m.v; H.f = m.f; buildEnt(H); }
    function startHostPush(h, hp, e) {
      snap(); const sheet = h.el, cw = h.ent.grp.localToWorld(new T.Vector3(...centroid(sheet.v))), nW = rotY(hp.n, sheet.ry), p1 = cw.clone().add(new T.Vector3(...nW));
      const a = cw.clone().project(camera), b = p1.clone().project(camera), r = rectOf(), sx = (b.x - a.x) * r.width / 2, sy = -(b.y - a.y) * r.height / 2;
      const L = { hid: hp.H.id, base: JSON.stringify({ v: hp.H.v, f: hp.H.f }), group: hp.group, S0: hp.S0, n: hp.n };
      E.last = { hostPush: L }; E.sel = null; E.face = null; E.sub = []; showSel();
      D = { k: 'hpush', sheetId: sheet.id, L, depths: hp.depths, sx, sy, kk: 1 / ((sx * sx + sy * sy) || 1), x0: e.clientX, y0: e.clientY, changed: false, t: 0 };
    }

    /* רשת תלת־ממדית של אלמנט */
    function buildEnt(el) {
      migrate(el); let ent = ents.get(el.id); if (!ent) { ent = { grp: new T.Group() }; ents.set(el.id, ent); elGroup.add(ent.grp); }
      if (ent.mesh) { ent.grp.remove(ent.mesh, ent.edges); ent.mesh.geometry.dispose(); ent.edges.geometry.dispose(); ent.mesh.material.dispose(); }
      const pos = [], nor = [], tf = [], ed = [], emap = new Map(), fns = el.f.map((_, i) => faceN(el, i));
      el.f.forEach((loop, fi) => {
        const P = loop.map(i => el.v[i]);
        triangulate(P).forEach(t => { const a = P[t[0]], b = P[t[1]], c = P[t[2]], n = norm(cross(sub(b, a), sub(c, a))); [a, b, c].forEach(p => { pos.push(...p); nor.push(...n); }); tf.push(fi); });
        for (let k = 0; k < loop.length; k++) { const a = loop[k], b = loop[(k + 1) % loop.length], key = a < b ? a + '_' + b : b + '_' + a; (emap.get(key) || emap.set(key, []).get(key)).push([fi, a, b]); }
      });
      emap.forEach(arr => { const hard = arr.length < 2 || dot(fns[arr[0][0]], fns[arr[1][0]]) < (el.soft ? 0.87 : 0.9999); if (hard) ed.push(...el.v[arr[0][1]], ...el.v[arr[0][2]]); });
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
      const op = el.op == null ? 1 : el.op, m = new T.MeshStandardMaterial({ color: el.color || '#cfd4da', roughness: 0.8, transparent: op < 1, opacity: op, depthWrite: op >= 1, side: el.f.length === 1 ? T.DoubleSide : T.FrontSide });
      ent.mesh = new T.Mesh(g, m); ent.mesh.castShadow = op >= 1 && el.f.length > 1; ent.mesh.receiveShadow = true; ent.mesh.userData.id = el.id; ent.triFace = tf;
      const eg = new T.BufferGeometry(); eg.setAttribute('position', new T.Float32BufferAttribute(ed, 3)); ent.edges = new T.LineSegments(eg, new T.LineBasicMaterial({ color: 0x1d2126 }));
      ent.grp.add(ent.mesh, ent.edges); ent.grp.userData = { id: el.id, mesh: ent.mesh }; ent.grp.position.set(...el.pos); ent.grp.rotation.y = el.ry * Math.PI / 180; ent.grp.updateMatrixWorld(true);
      ent.edges.material.color.setHex(E.sel === el.id ? 0xff7a00 : 0x1d2126);
    }
    function syncAll() {
      const ids = new Set(list().map(e => e.id));
      for (const [id, ent] of ents) if (!ids.has(id)) { elGroup.remove(ent.grp); ents.delete(id); }
      list().forEach(buildEnt); showSel();
    }
    const polyMesh = (mesh, P, lift, n) => {
      const pos = []; triangulate(P).forEach(t => t.forEach(k => pos.push(P[k][0] + n[0] * lift, P[k][1] + n[1] * lift, P[k][2] + n[2] * lift)));
      mesh.geometry.dispose(); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); mesh.geometry = g;
    };

    /* בחירת תת־אובייקטים: נקודות, קווים, פאות */
    const subVerts = (el, sub_ = E.sub) => uniq(sub_.flatMap(s => s.t === 'v' ? [s.i] : s.t === 'e' ? [s.a, s.b] : el.f[s.i] ? el.f[s.i] : []));
    const sameSub = (a, b) => a.t === b.t && (a.t === 'v' ? a.i === b.i : a.t === 'f' ? a.i === b.i : (a.a === b.a && a.b === b.b));
    function decorate(g, el, items, color, withAll) {
      while (g.children.length) { const o = g.children.pop(); o.geometry && o.geometry.dispose(); }
      const vs = items.filter(s => s.t === 'v').map(s => el.v[s.i]), es = items.filter(s => s.t === 'e'), fs = items.filter(s => s.t === 'f');
      if (withAll) { const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.Float32BufferAttribute(el.v.flat(), 3)); const p = new T.Points(pg, ptsMat(0x777777, 4)); p.renderOrder = 9; g.add(p); }
      if (vs.length) { const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.Float32BufferAttribute(vs.flat(), 3)); const p = new T.Points(pg, ptsMat(color, 11)); p.renderOrder = 12; g.add(p); }
      if (es.length) { const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(es.flatMap(s => [...el.v[s.a], ...el.v[s.b]]), 3)); const l = new T.LineSegments(lg, lnMat(color)); l.renderOrder = 11; g.add(l); const p2 = new T.Points(lg.clone(), ptsMat(color, 7)); p2.renderOrder = 12; g.add(p2); }
      fs.forEach(s => { const m = new T.Mesh(new T.BufferGeometry(), mkM(color, 0.5)); m.renderOrder = 10; polyMesh(m, loopPts(el, s.i), 0.002, faceN(el, s.i)); g.add(m); });
    }
    function showSel() {
      for (const [id, ent] of ents) ent.edges.material.color.setHex(E.sel === id ? 0xff7a00 : 0x1d2126);
      selF.visible = false; axisLine.visible = false; hl.visible = false; if (subG.parent) subG.parent.remove(subG);
      const el = elOf(E.sel), ent = ents.get(E.sel);
      if (el && ent && E.face && el.f[E.face.fi]) {
        ent.grp.add(selF); facesMesh(selF, el, E.face.group || [E.face.fi]); selF.visible = true;
        const ax = axisOf(); if (ax) { ent.grp.add(axisLine); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([...sub(ax.p, mul(ax.u, 1.5)), ...add(ax.p, mul(ax.u, 1.5))], 3)); axisLine.geometry.dispose(); axisLine.geometry = g; axisLine.visible = true; }
      }
      if (el && ent && E.sub.length) { ent.grp.add(subG); decorate(subG, el, E.sub, 0xff7a00, true); }
      refreshPanel(); draw();
    }

    /* שמירה, ביטול וחזרה (משותפים לכל התצוגה) */
    const snap = () => s3.snap(), save = () => A.saveElems();
    E.undo = { pop: () => s3.dropSnap() };
    function restore() { E.last = null; const el = elOf(E.sel); if (!el) { E.sel = null; E.face = null; E.sub = []; } syncAll(); save(); }
    const undo = () => s3.undo(), redo = () => s3.redo();

    /* יצירה */
    const newId = () => 'e' + Math.random().toString(36).slice(2, 8);
    function place(type, x, z, mesh, soft) {
      let m = mesh; if (!m) m = type === 'box' ? prismMesh([[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]], 1) : type === 'cyl' ? prismMesh(ngon(0.5), 1) : type === 'cone' ? coneMesh(0.5, 1) : sphereMesh(T, 0.5);
      const el = { id: newId(), type, pos: [x, 0, z], ry: 0, color: '#cfd4da', op: 1, v: m.v, f: m.f, soft: soft != null ? soft : (type === 'cyl' || type === 'cone' || type === 'sph') };
      snap(); list().push(el); buildEnt(el); E.sel = el.id; E.face = null; E.sub = []; save(); showSel(); return el;
    }
    const gridSnap = v => { const g = S.grid / 100; return g ? Math.round(v / g) * g : v; };
    function finishDraw() {
      const p = E.pts; E.pts = []; prev.visible = false;
      if (p.length > 1 && Math.hypot(p[p.length - 1][0] - p[p.length - 2][0], p[p.length - 1][1] - p[p.length - 2][1]) < 1e-6) p.pop();
      if (p.length < 3) { draw(); return; }
      const cx = p.reduce((a, q) => a + q[0], 0) / p.length, cz = p.reduce((a, q) => a + q[1], 0) / p.length;
      place('prism', cx, cz, prismMesh(p.map(q => [q[0] - cx, q[1] - cz]), 1), false); setTool('face');
    }
    function drawPrev(cur) {
      const pts = E.pts.map(p => [p[0], 0.003, p[1]]); if (cur) pts.push([cur[0], 0.003, cur[1]]); if (pts.length < 2) { prev.visible = false; return; }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pts.flat(), 3)); prev.geometry.dispose(); prev.geometry = g; prev.visible = true;
    }

    /* פעולות על פאה: משיכה והטיה */
    function resetTilt() {
      const el = elOf(E.sel); if (!el || !E.face || !el.f[E.face.fi]) { E.t0 = null; return; }
      const ids = uniq((E.face.group || [E.face.fi]).filter(i => el.f[i]).flatMap(i => el.f[i])), e = E.face.edge; if (!e || !el.v[e[0]] || !el.v[e[1]]) { E.t0 = null; return; }
      const a = el.v[e[0]].slice(), u = norm(sub(el.v[e[1]], el.v[e[0]]));
      E.t0 = { ids, p: ids.map(i => el.v[i].slice()), a, u, mid: centroid(ids.map(i => el.v[i])), n: faceN(el, E.face.fi) }; $('#fAng').value = 0;
    }
    function axisOf() { if (!E.t0) return null; return { p: $('#fAxis').value === 'mid' ? E.t0.mid : E.t0.a, u: E.t0.u }; }
    function applyTilt(deg) {
      const el = elOf(E.sel); if (!el || !E.t0) return; const ax = axisOf(), th = deg * Math.PI / 180;
      E.t0.ids.forEach((id, k) => { el.v[id] = add(ax.p, rodrigues(sub(E.t0.p[k], ax.p), ax.u, th)); }); buildEnt(el); save(); showSel();
    }
    function pullBy(cm) {
      const el = elOf(E.sel); if (!el || !E.face || !isFinite(cm)) return; snap(); const n = faceN(el, E.face.fi);
      uniq((E.face.group || [E.face.fi]).flatMap(i => el.f[i])).forEach(i => { el.v[i] = add(el.v[i], mul(n, cm / 100)); }); buildEnt(el); resetTilt(); save(); showSel();
    }
    function insertOnEdge(el, a, b, m, skip) {
      el.f.forEach((loop, fi) => { if (fi === skip) return; for (let k = 0; k < loop.length; k++) { const p = loop[k], q = loop[(k + 1) % loop.length]; if ((p === a && q === b) || (p === b && q === a)) { loop.splice(k + 1, 0, m); return; } } });
    }
    function splitFace() {
      const el = elOf(E.sel); if (!el || !E.face) return; const L = el.f[E.face.fi].slice();
      if (L.length !== 4 || (E.face.group || []).length > 1) { toast('פיצול אפשרי רק לפאה מרובעת אחת'); return; } const e = E.face.edge; let k = L.findIndex((x, i) => (x === e[0] && L[(i + 1) % 4] === e[1]) || (x === e[1] && L[(i + 1) % 4] === e[0])); if (k < 0) k = 0;
      const [a, b, c, d] = [L[k], L[(k + 1) % 4], L[(k + 2) % 4], L[(k + 3) % 4]]; snap();
      const m1 = el.v.length, m2 = m1 + 1; el.v.push(mul(add(el.v[a], el.v[b]), 0.5), mul(add(el.v[c], el.v[d]), 0.5));
      insertOnEdge(el, a, b, m1, E.face.fi); insertOnEdge(el, c, d, m2, E.face.fi);
      el.f[E.face.fi] = [a, m1, m2, d]; el.f.push([m1, b, c, m2]); E.face = null; E.sub = [{ t: 'e', a: Math.min(m1, m2), b: Math.max(m1, m2) }]; buildEnt(el); save(); showSel(); toast('נוצר קו רכס. הזז אותו עם ה-Gumball (למשל למעלה לגג דו־שיפועי)');
    }

    /* פאנל */
    const P = document.createElement('div'); P.className = 's3p'; P.id = 's3E'; P.style.display = 'none'; W.appendChild(P);
    P.innerHTML = `<b id="eName">אלמנט</b>
      <div id="eEl" style="display:flex;flex-direction:column;gap:6px">
       <label>מיקום X (ס״מ)<input type="number" id="eX"></label><label>מיקום Z (ס״מ, + = קדימה)<input type="number" id="eZ"></label><label>הרמה מהרצפה (ס״מ)<input type="number" id="eY"></label><label>סיבוב (°)<input type="number" id="eR" step="5"></label>
       <label>רוחב (ס״מ)<input type="number" id="eW" min="1"></label><label>עומק (ס״מ)<input type="number" id="eD" min="1"></label><label>גובה (ס״מ)<input type="number" id="eH" min="1"></label>
       <label>צבע<input type="color" id="eC"></label><label>שקיפות<input type="range" id="eO" min="0.1" max="1" step="0.05"></label>
       <div class="s3r"><button class="btn outline" id="eDup">שכפול</button><button class="btn outline" id="eDel">מחיקה</button></div></div>
      <div id="eSub" style="display:none;flex-direction:column;gap:6px;border-top:1px solid var(--line);padding-top:6px"><b id="eSubT"></b><div style="color:var(--mut);font-size:12px">הזז, סובב או שנה גודל עם ה-Gumball כדי לעוות את הצורה. Esc = ביטול הבחירה</div><button class="btn outline" id="eSubOff">ביטול בחירה</button></div>
      <div id="eFc" style="display:none;flex-direction:column;gap:6px;border-top:1px solid var(--line);padding-top:6px"><b>פאה נבחרת</b>
       <label>משיכה / דחיפה (ס״מ, Enter)<input type="number" id="fPull" step="5" value="0"></label>
       <label>זווית הטיה (°)<input type="number" id="fAng" step="5" value="0"></label>
       <div class="s3r"><button class="btn outline" id="fM">−5°</button><button class="btn outline" id="fP">+5°</button></div>
       <label>ציר ההטיה<select id="fAxis"><option value="edge">הקצה הקרוב</option><option value="mid">קו אמצעי</option></select></label>
       <button class="btn outline" id="fSplit">פיצול פאה מרובעת (קו רכס)</button></div>`;
    function refreshPanel() {
      const el = elOf(E.sel), ent = ents.get(E.sel); if (!E.on || !el || !ent) { P.style.display = 'none'; return; }
      P.style.display = 'flex'; const f = (id, v) => { const e = $(id); if (document.activeElement !== e) e.value = Math.round(v * 10) / 10; };
      f('#eX', el.pos[0] * 100); f('#eZ', el.pos[2] * 100); f('#eY', el.pos[1] * 100); f('#eR', el.ry);
      const b = bboxOf(el); f('#eW', (b.mx[0] - b.mn[0]) * 100); f('#eD', (b.mx[2] - b.mn[2]) * 100); f('#eH', (b.mx[1] - b.mn[1]) * 100);
      $('#eC').value = el.color || '#cfd4da'; $('#eO').value = el.op == null ? 1 : el.op; $('#eFc').style.display = E.face ? 'flex' : 'none';
      $('#eSub').style.display = E.sub.length ? 'flex' : 'none';
      if (E.sub.length) { const c = { v: 0, e: 0, f: 0 }; E.sub.forEach(s => c[s.t]++); $('#eSubT').textContent = 'נבחרו: ' + [c.v && c.v + ' נקודות', c.e && c.e + ' קווים', c.f && c.f + ' פאות'].filter(Boolean).join(', '); }
    }
    function editEl(fn, quiet) { const el = elOf(E.sel); if (!el) return; if (!quiet) snap(); fn(el); buildEnt(el); save(); showSel(); }
    const num = id => parseFloat($(id).value);
    $('#eX').onchange = () => { const v = num('#eX'); if (isFinite(v)) editEl(el => { el.pos[0] = v / 100; }); };
    $('#eZ').onchange = () => { const v = num('#eZ'); if (isFinite(v)) editEl(el => { el.pos[2] = v / 100; }); };
    $('#eY').onchange = () => { const v = num('#eY'); if (isFinite(v)) editEl(el => { el.pos[1] = v / 100; }); };
    $('#eR').onchange = () => { const v = num('#eR'); if (isFinite(v)) editEl(el => { el.ry = v; }); };
    function setSize(ax, id) {
      const v = num(id) / 100, el = elOf(E.sel); if (!el || !(v > 0.005)) return; const b = bboxOf(el), cur = b.mx[ax] - b.mn[ax]; if (cur < 1e-6) return;
      const c = [(b.mn[0] + b.mx[0]) / 2, b.mn[1], (b.mn[2] + b.mx[2]) / 2], f = v / cur; snap();
      el.v = el.v.map(p => { const q = p.slice(); q[ax] = c[ax] + (p[ax] - c[ax]) * f; return q; }); buildEnt(el); resetTilt(); save(); showSel();
    }
    $('#eW').onchange = () => setSize(0, '#eW'); $('#eH').onchange = () => setSize(1, '#eH'); $('#eD').onchange = () => setSize(2, '#eD');
    $('#eC').oninput = e => { const el = elOf(E.sel), ent = ents.get(E.sel); if (el && ent) { el.color = e.target.value; ent.mesh.material.color.set(el.color); draw(); } };
    $('#eC').onchange = () => { snap(); save(); };
    $('#eO').oninput = e => { const el = elOf(E.sel); if (el) { el.op = +e.target.value; buildEnt(el); draw(); } };
    $('#eO').onchange = () => { snap(); save(); };
    function removeEl() { const el = elOf(E.sel); if (!el) return; snap(); A.elems3d = list().filter(e => e !== el); E.sel = null; E.face = null; E.sub = []; syncAll(); save(); }
    $('#eDel').onclick = removeEl;
    function dupEl() { const el = elOf(E.sel); if (!el) return; snap(); const c = JSON.parse(JSON.stringify(el)); c.id = newId(); c.pos[0] += 0.3; list().push(c); buildEnt(c); E.sel = c.id; E.face = null; E.sub = []; save(); showSel(); }
    $('#eDup').onclick = dupEl;
    $('#eSubOff').onclick = () => { E.sub = []; showSel(); };
    $('#fPull').onchange = () => { pullBy(num('#fPull')); $('#fPull').value = 0; };
    const tiltTo = v => { if (!isFinite(v)) return; snap(); applyTilt(v); $('#fAng').value = v; };
    $('#fAng').onchange = () => tiltTo(num('#fAng'));
    $('#fM').onclick = () => tiltTo((num('#fAng') || 0) - 5); $('#fP').onclick = () => tiltTo((num('#fAng') || 0) + 5);
    $('#fAxis').onchange = () => { showSel(); const v = num('#fAng') || 0; if (v) applyTilt(v); };
    $('#fSplit').onclick = splitFace;

    /* סרגל כלים */
    const bar = document.createElement('div'); bar.className = 's3t'; bar.style.display = 'none'; W.appendChild(bar);
    const TOOLS = [['sel', '↖', 'בחירה והזזה (גרירה על הרצפה, Shift = ציר). Ctrl+Shift+לחיצה = בחירת נקודה/קו/פאה בתוך אלמנט'], ['face', '⇕', 'משיכה/דחיפה (Push/Pull): גרירת פאה, ואז הקלדת גובה בתיבת המידות'], ['rect', '▭', 'מלבן: לחיצה על פינה ראשונה (רצפה או פאה), לחיצה שנייה או הקלדת רוחב,עומק + Enter'], ['circ', '⊙', 'עיגול: מרכז, ואז רדיוס בעכבר או בהקלדה. 24s = מספר צלעות'], ['draw', '✎', 'מצולע/קו: לחיצות על נקודות, הקלדת אורך + Enter לכל קטע. סגירה: חזרה לנקודה הראשונה, Enter ריק או לחיצה כפולה'], ['move', '⇄', 'הזזה: בחר אלמנט (או נקודות עם Ctrl+Shift), לחץ נקודת בסיס ואז יעד, או הקלד מרחק (או x,y,z). Ctrl בלחיצה האחרונה = העתק'], ['rot', '↻', 'סיבוב: מרכז, כיוון התחלה, זווית (או הקלד מעלות)'], ['scl', '⤢', 'קנה מידה: נקודת עוגן, נקודת ייחוס, יעד (או הקלד מקדם, או שלושה מקדמים x,y,z)'], ['off', '◫', 'קיזוז (Offset): לחץ על פאה, הזז פנימה/החוצה והקלד מרחק. נוצר משטח שאפשר לדחוף/למשוך'], ['fol', '⤳', 'Follow Me: בחר נתיב (Ctrl+Shift על קווים או פאה) ואז לחץ על משטח הפרופיל'], ['box', '▣', 'קובייה מוכנה'], ['cyl', '◯', 'גליל מוכן'], ['cone', '△', 'חרוט מוכן'], ['sph', '●', 'כדור מוכן']];
    const svg = d => `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
    s3.icon = svg;
    const IC = {
      sel: ['בחירה', '<path d="M6 3l12 9-5.2 1.2L15.5 19l-2.6 1.1-2.7-5.7L6 17.5z" fill="currentColor" fill-opacity=".18"/>'],
      face: ['משיכה', '<path d="M4 15l8 4 8-4v-4l-8 4-8-4z" fill="currentColor" fill-opacity=".18"/><path d="M12 14V3M8 7l4-4 4 4"/>'],
      rect: ['מלבן', '<rect x="3.5" y="6" width="17" height="12" rx="1" fill="currentColor" fill-opacity=".18"/>'],
      circ: ['עיגול', '<circle cx="12" cy="12" r="8" fill="currentColor" fill-opacity=".18"/><path d="M12 12h8"/>'],
      draw: ['קו', '<path d="M4 18l5-9 5 6 6-9"/><circle cx="4" cy="18" r="1.4" fill="currentColor"/><circle cx="9" cy="9" r="1.4" fill="currentColor"/><circle cx="14" cy="15" r="1.4" fill="currentColor"/><circle cx="20" cy="6" r="1.4" fill="currentColor"/>'],
      move: ['הזזה', '<path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>'],
      rot: ['סיבוב', '<path d="M19 12a7 7 0 1 1-2.1-5"/><path d="M19 4v4h-4"/>'],
      scl: ['גודל', '<rect x="3.5" y="11.5" width="9" height="9" rx="1" fill="currentColor" fill-opacity=".18"/><path d="M14 10l6-6M15 4h5v5"/>'],
      off: ['קיזוז', '<rect x="3.5" y="4.5" width="17" height="15" rx="1.5"/><rect x="8" y="9" width="8" height="6" rx="1" fill="currentColor" fill-opacity=".18"/>'],
      fol: ['נתיב', '<rect x="3" y="14" width="5" height="5" fill="currentColor" fill-opacity=".18"/><path d="M8 16.5h7a4 4 0 0 0 4-4V5M16 8l3-3 3 3"/>'],
      box: ['קובייה', '<path d="M12 3l8 4v10l-8 4-8-4V7z" fill="currentColor" fill-opacity=".12"/><path d="M4 7l8 4 8-4M12 11v10"/>'],
      cyl: ['גליל', '<ellipse cx="12" cy="6" rx="7" ry="3" fill="currentColor" fill-opacity=".18"/><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6"/>'],
      cone: ['חרוט', '<path d="M12 3L4.5 17.5c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3z" fill="currentColor" fill-opacity=".12"/><ellipse cx="12" cy="17.5" rx="7.5" ry="3"/>'],
      sph: ['כדור', '<circle cx="12" cy="12" r="8.5" fill="currentColor" fill-opacity=".12"/><ellipse cx="12" cy="12" rx="8.5" ry="3.2"/><path d="M12 3.5c-3 2.5-3 14.5 0 17"/>'],
      undo: ['ביטול', '<path d="M9 8H15a5 5 0 0 1 0 10H8"/><path d="M12 4L8 8l4 4"/>'],
      redo: ['חזרה', '<path d="M15 8H9a5 5 0 0 0 0 10h7"/><path d="M12 4l4 4-4 4"/>']
    };
    const btnH = (id, title, extra) => `<button ${extra || ''} title="${title}">${svg(IC[id][1])}<span>${IC[id][0]}</span></button>`;
    bar.innerHTML = TOOLS.map(t => btnH(t[0], t[2], `data-t="${t[0]}"`)).join('') + '<hr>' + btnH('undo', 'ביטול (Ctrl+Z)', 'id="tUndo"') + btnH('redo', 'חזרה (Ctrl+Y)', 'id="tRedo"');
    function setTool(t) { opRestore(E.dr); E.tool = t; E.pts = []; E.dr = null; E.last = null; vi.placeholder = ''; showSnap(null); if (t === 'rect' || t === 'circ' || t === 'draw') { E.sel = null; E.face = null; E.sub = []; showSel(); } prev.visible = false; hl.visible = false; bar.querySelectorAll('button[data-t]').forEach(b => b.classList.toggle('on', b.dataset.t === t)); W.querySelector('canvas').style.cursor = t === 'sel' || t === 'face' ? 'default' : 'crosshair'; draw(); }
    bar.querySelectorAll('button[data-t]').forEach(b => { b.onclick = () => setTool(b.dataset.t); });
    $('#tUndo').onclick = undo; $('#tRedo').onclick = redo;

    const btn = document.createElement('button'); btn.id = 's3El'; btn.style.display = 'none'; $('#s3Edit').before(btn);   // מצב אחד: ✥ עריכה מפעיל גם את האלמנטים
    function setMode(on) {
      E.on = on; btn.classList.toggle('on', on); bar.style.display = on ? 'flex' : 'none';
      if (on) { setTool(E.tool); $('#s3H1').style.display = 'none'; $('#s3H2').style.display = 'none'; $('#s3H3').style.display = ''; } else { E.sel = null; E.face = null; E.sub = []; $('#s3H3').style.display = 'none'; hl.visible = false; prev.visible = false; E.pts = []; E.dr = null; clearHover(); }
      vcb.style.display = on ? 'flex' : 'none';
      showSel();
    }
    $('#s3Edit').addEventListener('click', () => setMode(!!S.edit));
    const hint = document.createElement('span'); hint.id = 's3H3'; hint.style.display = 'none'; hint.textContent = 'עריכה: מלבן / עיגול / קו = ציור על הרצפה או פאה, עם הקלדת מידות בתיבה (Enter), הצמדה לנקודות ולצירים (חצים = נעילת ציר) · משיכה = דחיפה/משיכת פאה והקלדת גובה (שלילי = חור) · הזזה / סיבוב / גודל = הקלדת ערך מדויק, Ctrl = העתקה · קיזוז ו-נתיב (Follow Me) · בחירה: Ctrl+Shift+לחיצה על נקודה/קו/פאה (Alt = הוספה) ואז עיוות עם הגמבל · נקודות כתומות על הגוף = העברת ציר הסיבוב של הגמבל · F4 = גמבל · Delete = מחיקה · Ctrl+Z = ביטול · סיבוב מצלמה: כפתור אמצעי/ימני (Shift = הזזה)'; $('#s3H2').after(hint);

    /* אינטראקציה עם הקנבס */
    let D = null;
    const rectOf = () => renderer.domElement.getBoundingClientRect();
    const toPx = w => { const v = w.clone().project(camera), r = rectOf(); return v.z > 1 ? null : [(v.x + 1) / 2 * r.width + r.left, (1 - v.y) / 2 * r.height + r.top]; };
    function pick(e, c) {
      c.setRay(e); const ms = [...ents.values()].map(x => x.mesh).filter(Boolean), h = c.ray.intersectObjects(ms, false)[0]; if (!h) return null;
      const id = h.object.userData.id, ent = ents.get(id); return { id, ent, fi: ent.triFace[h.faceIndex], local: ent.grp.worldToLocal(h.point.clone()), el: elOf(id) };
    }
    /* מה ייבחר ב-Ctrl+Shift: הנקודה הקרובה, אחרת הקו הקרוב, אחרת הפאה */
    function subAt(h, e) {
      const el = h.el, loop = el.f[h.fi], wp = i => h.ent.grp.localToWorld(new T.Vector3(...el.v[i])); let best = 14, r = null;
      loop.forEach(i => { const p = toPx(wp(i)); if (!p) return; const d = Math.hypot(p[0] - e.clientX, p[1] - e.clientY); if (d < best) { best = d; r = { t: 'v', i }; } });
      if (r) return r; best = 9;
      for (let k = 0; k < loop.length; k++) {
        const a = loop[k], b = loop[(k + 1) % loop.length], pa = toPx(wp(a)), pb = toPx(wp(b)); if (!pa || !pb) continue; const ab = [pb[0] - pa[0], pb[1] - pa[1]], L2 = ab[0] * ab[0] + ab[1] * ab[1] || 1;
        const t = Math.max(0, Math.min(1, ((e.clientX - pa[0]) * ab[0] + (e.clientY - pa[1]) * ab[1]) / L2)), d = Math.hypot(pa[0] + ab[0] * t - e.clientX, pa[1] + ab[1] * t - e.clientY);
        if (d < best) { best = d; r = { t: 'e', a: Math.min(a, b), b: Math.max(a, b) }; }
      }
      return r || { t: 'f', i: h.fi };
    }
    function clearHover() { while (hovG.children.length) { const o = hovG.children.pop(); o.geometry && o.geometry.dispose(); } if (hovG.parent) hovG.parent.remove(hovG); }
    function floorPt(e, c, y) { c.setRay(e); const v = new T.Vector3(); return c.ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -(y || 0)), v) && v.z > -0.01 ? v : null; }
    function selectFace(h) {
      E.sel = h.id; E.sub = []; const el = h.el, loop = el.f[h.fi]; let best = 1e9, edge = [loop[0], loop[1]];
      for (let k = 0; k < loop.length; k++) { const a = el.v[loop[k]], b = el.v[loop[(k + 1) % loop.length]], ab = sub(b, a), t = Math.max(0, Math.min(1, dot(sub(h.local.toArray(), a), ab) / (dot(ab, ab) || 1))), d = dist(h.local.toArray(), add(a, mul(ab, t))); if (d < best) { best = d; edge = [loop[k], loop[(k + 1) % loop.length]]; } }
      E.face = { fi: h.fi, edge, group: faceGroup(el, h.fi) }; resetTilt(); showSel();
    }

    /* תיבת מידות (VCB) וציור בסגנון SketchUp: מלבן / עיגול / מצולע על הרצפה או על פאה */
    const vcb = document.createElement('div'); vcb.id = 's3V'; vcb.style.cssText = 'position:absolute;bottom:8px;left:50%;transform:translateX(-50%);display:none;align-items:center;gap:6px;background:#fff;border:1px solid var(--line);border-radius:6px;padding:3px 8px;z-index:6;font-size:12px;box-shadow:0 1px 4px rgba(0,0,0,.15)';
    vcb.innerHTML = '<span>מידות (ס״מ)</span><input id="s3Vi" autocomplete="off" style="width:140px;direction:ltr;text-align:center;border:1px solid var(--line);border-radius:4px;padding:2px 4px" title="מלבן: רוחב,עומק · עיגול: רדיוס (או 24s) · קו: אורך · משיכה: גובה · Enter לאישור">'; W.appendChild(vcb);
    const vi = vcb.querySelector('input');
    vi.addEventListener('keydown', ev => {
      ev.stopPropagation();
      if (ev.key === 'Enter') { ev.preventDefault(); if (vi.value.trim()) applyVcb(); else if (E.dr && E.dr.kind === 'poly') finishDr(); vi.blur(); }
      else if (ev.key === 'Escape') { vi.value = ''; vi.blur(); }
    });
    const cm1 = v => (Math.round(v * 1000) / 10);
    const AXES = [['x', new T.Vector3(1, 0, 0)], ['y', new T.Vector3(0, 1, 0)], ['z', new T.Vector3(0, 0, 1)]], AXCOL = { x: 0xe5483a, y: 0x2f6fe4, z: 0x35a853 };
    function planeAt(e, c) {
      const h = pick(e, c);
      if (h) { const nl = faceN(h.el, h.fi), n = new T.Vector3(...rotY(nl, h.el.ry)).normalize(); return { o: h.ent.grp.localToWorld(h.local.clone()), n, host: h, nl }; }
      const fp = floorPt(e, c, 0); return fp ? { o: fp, n: new T.Vector3(0, 1, 0), host: null, nl: [0, 1, 0] } : null;
    }
    function basis(n) { const u = Math.abs(n.y) > 0.99 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0).cross(n).normalize(); return { u, w: n.clone().cross(u).normalize() }; }
    /* היצמדות לנקודות וקווים קיימים (נקודת קצה / אמצע / על קו) */
    const snapMark = new T.Points(new T.BufferGeometry().setFromPoints([new T.Vector3()]), ptsMat(0x1fa34a, 12)); snapMark.renderOrder = 20; snapMark.visible = false; snapMark.frustumCulled = false; scene.add(snapMark);
    const tag = document.createElement('div'); tag.style.cssText = 'position:absolute;pointer-events:none;display:none;background:#fff;border:1px solid var(--line);border-radius:4px;padding:1px 5px;font-size:11px;z-index:7'; W.appendChild(tag);
    const SNCOL = { v: 0x1fa34a, m: 0x00b3c8, e: 0xe5483a }, SNTXT = { v: 'נקודת קצה', m: 'אמצע', e: 'על קו' };
    function showSnap(sn, e) {
      if (!sn) { if (snapMark.visible) { snapMark.visible = false; tag.style.display = 'none'; draw(); } return; }
      snapMark.geometry.setFromPoints([sn.p]); snapMark.material.color.setHex(SNCOL[sn.k]); snapMark.visible = true;
      const r = W.getBoundingClientRect(); tag.textContent = SNTXT[sn.k]; tag.style.left = (e.clientX - r.left + 12) + 'px'; tag.style.top = (e.clientY - r.top + 14) + 'px'; tag.style.display = 'block';
    }
    function snapAt(e, c, extra, filter) {
      c.setRay(e); const ray = c.ray.ray, mx = e.clientX, my = e.clientY; let best = null;
      const consider = (p, k, d, pri) => { if (filter && !filter(p)) return; if (!best || pri < best.pri || (pri === best.pri && d < best.d)) best = { p, k, d, pri }; };
      const near = p => { const q = toPx(p); return q ? Math.hypot(q[0] - mx, q[1] - my) : 1e9; };
      (extra || []).forEach(p => { const d = near(p); if (d < 12) consider(p.clone(), 'v', d, 0); });
      for (const ent of ents.values()) {
        const el = elOf(ent.grp.userData.id); if (!el) continue; ent.grp.updateMatrixWorld(true);
        const wv = el.v.map(q => ent.grp.localToWorld(new T.Vector3(q[0], q[1], q[2])));
        wv.forEach(w => { const d = near(w); if (d < 12) consider(w, 'v', d, 0); });
        el.f.forEach(L => {
          for (let k = 0; k < L.length; k++) {
            const A = wv[L[k]], B = wv[L[(k + 1) % L.length]], m = A.clone().add(B).multiplyScalar(0.5), dm = near(m); if (dm < 12) consider(m, 'm', dm, 1);
            const d1 = B.clone().sub(A), w0 = A.clone().sub(ray.origin), dd = ray.direction, a = d1.dot(d1), b = d1.dot(dd), d = d1.dot(w0), ee = dd.dot(w0), den = a - b * b; if (den < 1e-9) continue;
            const t = Math.max(0, Math.min(1, (b * ee - d) / den)), Pn = A.clone().addScaledVector(d1, t), dp = near(Pn); if (dp < 8) consider(Pn, 'e', dp, 2);
          }
        });
      }
      return best;
    }
    function setPlane(dr, o, n) { dr.o = o.clone(); dr.n = n.clone().normalize(); const b = basis(dr.n); dr.u = b.u; dr.w = b.w; }
    function planeAfter(dr, last, cur) {   // אחרי קטע שיוצא מהמישור (למשל אנכי) עוברים למישור שמכיל אותו וחצוי מול המצלמה
      const seg = cur.clone().sub(last), L = seg.length();
      if (L > 1e-6 && Math.abs(seg.dot(dr.n)) > 0.05 * L) {
        const dh = seg.clone().divideScalar(L), cam = camera.position.clone().sub(cur); let nn = cam.clone().addScaledVector(dh, -cam.dot(dh));
        if (nn.length() < 1e-6) nn = Math.abs(dh.y) > 0.9 ? new T.Vector3(0, 0, 1) : new T.Vector3(0, 1, 0).cross(dh); setPlane(dr, cur, nn);
      } else setPlane(dr, cur, dr.n);
    }
    function drPoint(e, c) {   // מלבן ועיגול: נקודה במישור הציור, בקואורדינטות [a,b]
      const dr = E.dr; c.setRay(e); dr.snap = null; const v = new T.Vector3();
      if (!c.ray.ray.intersectPlane(new T.Plane().setFromNormalAndCoplanarPoint(dr.n, dr.o), v)) return null;
      const g = S.grid / 100; let d = v.clone().sub(dr.o);
      if (g) { if (!dr.host && Math.abs(dr.n.y) > 0.99) { v.set(gridSnap(v.x), dr.o.y, gridSnap(v.z)); d = v.clone().sub(dr.o); } else { d = dr.u.clone().multiplyScalar(Math.round(d.dot(dr.u) / g) * g).addScaledVector(dr.w, Math.round(d.dot(dr.w) / g) * g); } }
      let a = d.dot(dr.u), b = d.dot(dr.w);
      const sn = snapAt(e, c, null, q => Math.abs(q.clone().sub(dr.o).dot(dr.n)) < 0.02); if (sn) { const q = sn.p.clone().sub(dr.o); a = q.dot(dr.u); b = q.dot(dr.w); dr.snap = sn; }
      return [a, b];
    }
    function polyCursor(e, c) {   // קו/מצולע: נקודה בתלת־ממד. סדר עדיפויות: נעילת ציר, נקודות קיימות, היסק ציר, המישור
      const dr = E.dr, last = dr.pts[dr.pts.length - 1], g = S.grid / 100; dr.axis = null; dr.snap = null; c.setRay(e); const ray = c.ray.ray;
      const onAxis = ax => { const dd = ray.direction, w0 = last.clone().sub(ray.origin), b = ax.dot(dd), d = ax.dot(w0), ee = dd.dot(w0), den = 1 - b * b; if (den < 1e-6) return null; let t = (b * ee - d) / den; if (g) t = Math.round(t / g) * g; return last.clone().addScaledVector(ax, t); };
      if (dr.lock) { const q = onAxis(AXES.find(x => x[0] === dr.lock)[1]); if (q) { dr.axis = dr.lock; return q; } }
      const sn = snapAt(e, c, dr.pts); if (sn) { dr.snap = sn; return sn.p.clone(); }
      const lp = toPx(last), cx = lp ? e.clientX - lp[0] : 0, cy = lp ? e.clientY - lp[1] : 0;
      if (lp && Math.hypot(cx, cy) > 8) {
        let best = null;
        for (const [nm, ax] of AXES) {
          const q = toPx(last.clone().add(ax)); if (!q) continue; let sx = q[0] - lp[0], sy = q[1] - lp[1]; const sl = Math.hypot(sx, sy); if (sl < 4) continue; sx /= sl; sy /= sl;
          const perp = Math.abs(-cx * sy + cy * sx), score = perp - (Math.abs(ax.dot(dr.n)) < 0.5 ? 4 : 0); if (perp < 9 && (!best || score < best.score)) best = { nm, ax, score };
        }
        if (best) { const q = onAxis(best.ax); if (q) { dr.axis = best.nm; return q; } }
      }
      const v = new T.Vector3(); if (!ray.intersectPlane(new T.Plane().setFromNormalAndCoplanarPoint(dr.n, dr.o), v)) return null;
      if (g) { if (Math.abs(dr.n.y) > 0.99) v.set(gridSnap(v.x), dr.o.y, gridSnap(v.z)); else { const d = v.clone().sub(dr.o); v.copy(dr.o).addScaledVector(dr.u, Math.round(d.dot(dr.u) / g) * g).addScaledVector(dr.w, Math.round(d.dot(dr.w) / g) * g); } }
      return v;
    }
    function drUpdate(e, c) { const dr = E.dr, cur = dr.kind === 'poly' || dr.kind === 'move' ? polyCursor(e, c) : drPoint(e, c); if (!cur) return false; dr.cur = cur; showSnap(dr.snap, e); return true; }
    function drShape(cur, drArg) {
      const dr = drArg || E.dr;
      if (dr.kind === 'rect') { const a = cur[0], b = cur[1]; return Math.abs(a) < 1e-4 || Math.abs(b) < 1e-4 ? null : [[0, 0], [a, 0], [a, b], [0, b]]; }
      const r = Math.hypot(cur[0], cur[1]), n = dr.seg || 32; return r < 1e-4 ? null : Array.from({ length: n }, (_, i) => [r * Math.cos(2 * Math.PI * i / n), r * Math.sin(2 * Math.PI * i / n)]);
    }
    function drPreview() {
      const dr = E.dr; if (!dr) { prev.visible = false; return; }
      if (OPK.includes(dr.kind)) { opPreview(dr); return; }
      if (dr.kind === 'poly') {
        const pts = dr.pts.concat([dr.cur]); prev.geometry.dispose(); prev.geometry = new T.BufferGeometry().setFromPoints(pts); prev.visible = true; prev.material.color.setHex(dr.axis ? AXCOL[dr.axis] : 0xff7a00);
        vi.placeholder = cm1(dr.cur.distanceTo(dr.pts[dr.pts.length - 1])); draw(); return;
      }
      const sh = drShape(dr.cur);
      if (!sh) { prev.visible = false; draw(); return; }
      const pts = sh.concat([sh[0]]).map(p => dr.o.clone().addScaledVector(dr.u, p[0]).addScaledVector(dr.w, p[1]).addScaledVector(dr.n, 0.004));
      prev.geometry.dispose(); prev.geometry = new T.BufferGeometry().setFromPoints(pts); prev.visible = true; prev.material.color.setHex(0xff7a00);
      const cur = dr.cur;
      vi.placeholder = dr.kind === 'rect' ? cm1(Math.abs(cur[0])) + ' , ' + cm1(Math.abs(cur[1])) : 'R ' + cm1(Math.hypot(cur[0], cur[1])) + ' · ' + (dr.seg || 32) + 's';
      draw();
    }
    function drDown(e, c) {
      if (!E.dr) {
        const pl = planeAt(e, c); if (!pl) return true; const sn = snapAt(e, c);
        if (sn) pl.o.copy(sn.p); else if (!pl.host) pl.o.set(gridSnap(pl.o.x), 0, gridSnap(pl.o.z));
        const { u, w } = basis(pl.n), poly = E.tool === 'draw';
        if (s3.selectPanel && S.sel) s3.selectPanel(null);
        E.sel = null; E.face = null; E.sub = []; showSel(); hl.visible = false; showSnap(null);
        E.dr = { kind: poly ? 'poly' : E.tool, o: pl.o, n: pl.n, n0: pl.n.clone(), u, w, host: pl.host, nl: pl.nl, pts: poly ? [pl.o.clone()] : [[0, 0]], cur: poly ? pl.o.clone() : [0, 0], seg: E.seg || 32, downNow: true, moved: 0, sx: e.clientX, sy: e.clientY };
        drPreview(); return true;
      }
      if (!drUpdate(e, c)) return true; const dr = E.dr, cur = dr.cur; dr.downNow = false;
      if (dr.kind === 'poly') {
        if (dr.pts.length >= 3 && cur.distanceTo(dr.pts[0]) < 0.06) { finishDr(); return true; }
        const last = dr.pts[dr.pts.length - 1]; if (cur.distanceTo(last) < 1e-4) return true;
        planeAfter(dr, last, cur); dr.pts.push(cur.clone()); dr.lock = null; drPreview(); return true;
      }
      finishDr(); return true;
    }
    function drHover(e, c) {
      if (!E.dr) {
        showSnap(snapAt(e, c), e); const h = pick(e, c); if (!h) { if (hl.visible) { hl.visible = false; draw(); } return; }
        h.ent.grp.add(hl); polyMesh(hl, loopPts(h.el, h.fi), 0.002, faceN(h.el, h.fi)); hl.visible = true; draw(); return;
      }
      if (drUpdate(e, c)) drPreview();
    }
    function finishDr() {
      const dr = E.dr; if (!dr) return; let W3, ordered = false;
      E.dr = null; prev.visible = false; vi.placeholder = ''; showSnap(null);
      if (dr.kind === 'poly') {
        const P = dr.pts.filter((q, i, a) => i === 0 || q.distanceTo(a[i - 1]) > 1e-4); if (P.length > 2 && P[P.length - 1].distanceTo(P[0]) < 1e-4) P.pop();
        if (P.length < 3) { draw(); return; }
        const Nw = newell(P.map(q => q.toArray())); if (len(Nw) < 1e-9) { toast('הנקודות נמצאות על קו אחד'); draw(); return; }
        const nh = new T.Vector3(...norm(Nw)), co = nh.dot(dr.n0), cen = P.reduce((a, q) => a.add(q), new T.Vector3()).divideScalar(P.length);
        if (Math.abs(co) > 0.98) { if (co < 0) P.reverse(); P.forEach((q, i) => { P[i] = q.clone().addScaledVector(dr.n0, 0.001); }); } else if (nh.dot(camera.position.clone().sub(cen)) < 0) P.reverse();
        W3 = P; ordered = true;
      } else {
        const sh = drShape(dr.cur, dr); if (!sh || sh.length < 3) { draw(); return; }
        W3 = sh.map(q => dr.o.clone().addScaledVector(dr.u, q[0]).addScaledVector(dr.w, q[1]).addScaledVector(dr.n, 0.001));
      }
      let loc, pos, ry;
      if (dr.host) { loc = W3.map(q => { const r = dr.host.ent.grp.worldToLocal(q.clone()); return [r.x, r.y, r.z]; }); pos = dr.host.el.pos.slice(); ry = dr.host.el.ry; }
      else { const cx = W3.reduce((a, q) => a + q.x, 0) / W3.length, cz = W3.reduce((a, q) => a + q.z, 0) / W3.length; pos = [cx, 0, cz]; ry = 0; loc = W3.map(q => [q.x - cx, q.y, q.z - cz]); }
      if (!ordered && dot(newell(loc), dr.nl) < 0) loc.reverse();
      snap(); const el = { id: newId(), type: 'sheet', pos, ry, color: '#cfd4da', op: 1, v: loc, f: [loc.map((_, i) => i)], soft: false, hid: dr.host ? dr.host.id : undefined };
      list().push(el); buildEnt(el); save(); showSel(); toast('נוצר משטח. כלי משיכה/דחיפה (⇕) יוציא ממנו גוף, ואפשר להקליד גובה');
    }

    /* כלים: הזזה / סיבוב / קנה מידה עם מידות מוקלדות, קיזוז (Offset) ו-Follow Me */
    const OPK = ['move', 'rot', 'scl', 'off'], V3 = a => new T.Vector3(a[0], a[1], a[2]);
    function opTarget() { const el = elOf(E.sel), ent = ents.get(E.sel); if (!el || !ent) return null; const sb = E.sub.length ? subVerts(el) : null; return { el, ent, ids: sb || el.v.map((_, i) => i), whole: !sb, v0: JSON.stringify(el.v), pos0: el.pos.slice() }; }
    function opRestore(dr) { const t = dr && dr.t; if (!t) return; const el = elOf(t.el.id); if (!el) return; el.v = JSON.parse(t.v0); el.pos = t.pos0.slice(); buildEnt(el); }
    function offsetLoop(Pp, n, d) { const N = Pp.length; return Pp.map((q, i) => { const a = Pp[(i + N - 1) % N], b = Pp[(i + 1) % N], n0 = norm(cross(n, norm(sub(q, a)))), n1 = norm(cross(n, norm(sub(b, q)))), k = 1 + dot(n0, n1); return add(q, mul(add(n0, n1), d / Math.max(k, 0.2))); }); }
    function opMouse(dr) {
      if (dr.kind === 'move') dr.vec = dr.cur.clone().sub(dr.pts[0]);
      else if (dr.kind === 'rot') dr.ang = dr.stage ? Math.atan2(dr.cur[1], dr.cur[0]) - Math.atan2(dr.ref[1], dr.ref[0]) : 0;
      else if (dr.kind === 'scl') { const f = dr.stage ? Math.hypot(dr.cur[0], dr.cur[1]) / dr.d0 : 1; dr.fac = [f, f, f]; }
      else { const B = { u: dr.u.toArray(), w: dr.w.toArray() }, P2 = dr.loopW.map(q => to2(q, dr.o.toArray(), B)); dr.dist = (inPoly2(dr.cur, P2) ? 1 : -1) * distPoly2(dr.cur, P2); dr.offW = offsetLoop(dr.loopW, dr.nW, dr.dist).map(V3); }
    }
    function opApply(dr, copy) {
      const t = dr.t; if (!t) return; const el = elOf(t.el.id); if (!el) return; const v0 = JSON.parse(t.v0), nv = v0.map(q => q.slice()); let pos = t.pos0.slice();
      const cl = t.ent.grp.worldToLocal(dr.o.clone()).toArray();
      if (dr.kind === 'move') { const d = dr.vec; if (t.whole) pos = [pos[0] + d.x, pos[1] + d.y, pos[2] + d.z]; else { const dl = rotY([d.x, d.y, d.z], -el.ry); t.ids.forEach(i => { nv[i] = add(v0[i], dl); }); } }
      else if (dr.kind === 'rot') { const ax = norm(rotY(dr.n.toArray(), -el.ry)); t.ids.forEach(i => { nv[i] = add(cl, rodrigues(sub(v0[i], cl), ax, dr.ang)); }); }
      else if (dr.kind === 'scl') { t.ids.forEach(i => { const d = sub(v0[i], cl); nv[i] = [cl[0] + d[0] * dr.fac[0], cl[1] + d[1] * dr.fac[1], cl[2] + d[2] * dr.fac[2]]; }); }
      if (copy && t.whole) { const c = JSON.parse(JSON.stringify(el)); c.id = newId(); c.v = nv; c.pos = pos; list().push(c); buildEnt(c); el.v = v0; el.pos = t.pos0.slice(); buildEnt(el); } else { el.v = nv; el.pos = pos; buildEnt(el); }
    }
    function opPreview(dr) {
      opMouse(dr); if (dr.kind !== 'off') opApply(dr, false);
      const Wp = a => dr.o.clone().addScaledVector(dr.u, a[0]).addScaledVector(dr.w, a[1]); let pts;
      if (dr.kind === 'move') { pts = [dr.pts[0], dr.pts[0].clone().add(dr.vec)]; vi.placeholder = cm1(dr.vec.length()); }
      else if (dr.kind === 'rot') { pts = dr.stage ? [Wp(dr.ref), dr.o, Wp(dr.cur)] : [dr.o, Wp(dr.cur)]; vi.placeholder = (Math.round(dr.ang * 1800 / Math.PI) / 10) + '°'; }
      else if (dr.kind === 'scl') { pts = [dr.o, Wp(dr.cur)]; vi.placeholder = '×' + (Math.round(dr.fac[0] * 1000) / 1000); }
      else { pts = dr.offW.concat([dr.offW[0]]); vi.placeholder = cm1(dr.dist); }
      prev.geometry.dispose(); prev.geometry = new T.BufferGeometry().setFromPoints(pts); prev.visible = true; prev.material.color.setHex(0xff7a00); showSel(); draw();
    }
    function opDown(e, c) {
      const dr = E.dr;
      if (dr) {
        if (!drUpdate(e, c)) return true;
        if (dr.kind === 'rot' && !dr.stage) { if (Math.hypot(dr.cur[0], dr.cur[1]) < 1e-3) return true; dr.ref = dr.cur.slice(); dr.stage = 1; opPreview(dr); return true; }
        if (dr.kind === 'scl' && !dr.stage) { dr.d0 = Math.hypot(dr.cur[0], dr.cur[1]); if (dr.d0 < 1e-3) return true; dr.stage = 1; opPreview(dr); return true; }
        opMouse(dr); finishOp(e.ctrlKey); return true;
      }
      if (E.tool === 'off') {
        const h = pick(e, c); if (!h) return true; const el = h.el, nF = faceN(el, h.fi), objs = faceGroup(el, h.fi).map(k => el.f[k]), outer = regionOf(el, objs, nF).outer, nW = rotY(nF, el.ry), nv = new T.Vector3(...nW), { u, w } = basis(nv);
        const loopW = outer.map(i => h.ent.grp.localToWorld(V3(el.v[i])).toArray());
        E.sel = null; E.face = null; E.sub = []; showSel();
        E.dr = { kind: 'off', o: h.ent.grp.localToWorld(h.local.clone()), n: nv, u, w, host: null, pts: [[0, 0]], cur: [0, 0], stage: 1, elId: el.id, ids: outer, nl: nF, nW, loopW, dist: 0, downNow: false, moved: 0 }; opPreview(E.dr); return true;
      }
      if (!E.sel) { const h = pick(e, c); if (h) { E.sel = h.id; E.face = null; E.sub = []; showSel(); } return true; }
      const pl = planeAt(e, c); if (!pl) return true; const sn = snapAt(e, c); if (sn) pl.o.copy(sn.p); const t = opTarget(); if (!t) return true;
      const n = E.tool === 'move' ? new T.Vector3(0, 1, 0) : pl.n, { u, w } = basis(n);
      E.dr = { kind: E.tool, o: pl.o.clone(), n, u, w, host: null, pts: [pl.o.clone()], cur: E.tool === 'move' ? pl.o.clone() : [0, 0], stage: 0, t, downNow: false, moved: 0, vec: new T.Vector3(), ang: 0, fac: [1, 1, 1] };
      opPreview(E.dr); return true;
    }
    function finishOp(copy) {
      const dr = E.dr; if (!dr) return; E.dr = null; prev.visible = false; vi.placeholder = ''; showSnap(null);
      if (dr.kind === 'off') {
        const el = elOf(dr.elId); if (!el || Math.abs(dr.dist) < 1e-4) { draw(); return; }
        const pts = offsetLoop(dr.ids.map(i => el.v[i]), dr.nl, dr.dist); if (dot(newell(pts), dr.nl) <= 0) { toast('הקיזוז גדול מדי לצורה'); draw(); return; }
        const loc = pts.map(q => add(q, mul(dr.nl, 0.001))); snap();
        const sh = { id: newId(), type: 'sheet', pos: el.pos.slice(), ry: el.ry, color: '#cfd4da', op: 1, v: loc, f: [loc.map((_, i) => i)], soft: false, hid: el.id };
        list().push(sh); buildEnt(sh); save(); showSel(); toast('נוצר קיזוז כמשטח. ⇕ ידחוף/ימשוך אותו'); return;
      }
      opRestore(dr); snap(); opApply(dr, !!copy); save(); showSel(); draw();
    }
    function opTyped(dr, nums) {
      if (!nums.length) return;
      if (dr.kind === 'move') { if (nums.length >= 3) dr.vec = new T.Vector3(nums[0], nums[1], nums[2]).multiplyScalar(0.01); else { const dir = dr.vec && dr.vec.length() > 1e-6 ? dr.vec.clone().normalize() : new T.Vector3(1, 0, 0); dr.vec = dir.multiplyScalar(nums[0] / 100); } }
      else if (dr.kind === 'rot') { if (!dr.stage) { dr.stage = 1; dr.ref = [1, 0]; } dr.ang = nums[0] * Math.PI / 180; }
      else if (dr.kind === 'scl') dr.fac = nums.length >= 3 ? nums.slice(0, 3) : [nums[0], nums[0], nums[0]];
      else dr.dist = Math.abs(nums[0]) / 100 * (dr.dist < 0 ? -1 : 1) * (nums[0] < 0 ? -1 : 1);
      finishOp(false);
    }
    function pathFromSub(X) {
      const faces = E.sub.filter(q => q.t === 'f'); if (faces.length) { const { outer } = regionOf(X, faces.map(q => X.f[q.i]), faceN(X, faces[0].i)); return { ids: outer, closed: true }; }
      const adj = new Map(), es = E.sub.filter(q => q.t === 'e'); if (!es.length) return null;
      es.forEach(q => { (adj.get(q.a) || adj.set(q.a, []).get(q.a)).push(q.b); (adj.get(q.b) || adj.set(q.b, []).get(q.b)).push(q.a); });
      if ([...adj.values()].some(l => l.length > 2)) return null;
      const ends = [...adj.keys()].filter(k => adj.get(k).length === 1), closed = ends.length === 0; if (!closed && ends.length !== 2) return null;
      const start = closed ? es[0].a : ends[0], ids = [start]; let pv = -1, cur = start;
      for (let g = 0; g < 5000; g++) { const nb = adj.get(cur).filter(x => x !== pv); if (!nb.length || nb[0] === start) break; ids.push(nb[0]); pv = cur; cur = nb[0]; }
      return ids.length === adj.size ? { ids, closed } : null;
    }
    function sweep(Pp, closed, prof) {
      const N = Pp.length, segs = closed ? N : N - 1, M = prof.length; if (segs < 1 || M < 3) return null;
      const dirs = []; for (let k = 0; k < segs; k++) { const d = sub(Pp[(k + 1) % N], Pp[k]); if (len(d) < 1e-9) return null; dirs.push(norm(d)); }
      let cur = prof.map(q => sub(q, Pp[0])); const Rr = [cur];
      for (let k = 1; k < segs; k++) { const a = dirs[k - 1], b = dirs[k], ax = cross(a, b), sn = len(ax), cs = dot(a, b); if (sn > 1e-9) { const k1 = mul(ax, 1 / sn), th = Math.atan2(sn, cs); cur = cur.map(q => rodrigues(q, k1, th)); } Rr.push(cur); }
      const hit = (k, j, Q, m) => { const L = add(Pp[k], Rr[k][j]), d = dirs[k], den = dot(d, m); if (Math.abs(den) < 1e-6) return null; return add(L, mul(d, dot(sub(Q, L), m) / den)); };
      const v = [], f = [];
      for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
        let q; if (!closed && i === 0) q = hit(0, j, Pp[0], dirs[0]); else if (!closed && i === N - 1) q = hit(N - 2, j, Pp[N - 1], dirs[N - 2]);
        else { const kp = (i - 1 + segs) % segs, kn = i % segs; q = hit(kp, j, Pp[i], norm(add(dirs[kp], dirs[kn]))); }
        if (!q) return null; v.push(q);
      }
      const sg = dot(newell(prof), dirs[0]) >= 0, idx = (i, j) => i * M + j;
      for (let i = 0; i < segs; i++) { const i2 = (i + 1) % N; for (let j = 0; j < M; j++) { const j2 = (j + 1) % M, qd = [idx(i, j), idx(i, j2), idx(i2, j2), idx(i2, j)]; f.push(sg ? qd : qd.reverse()); } }
      if (!closed) { const a = Array.from({ length: M }, (_, j) => idx(0, j)), b = Array.from({ length: M }, (_, j) => idx(N - 1, j)); f.push(sg ? a.reverse() : a, sg ? b : b.reverse()); }
      return { v, f };
    }
    function folDown(e, c) {
      const h = pick(e, c); if (!h) return true; const X = elOf(E.sel);
      if (!X || !E.sub.length) { toast('בחר קודם נתיב: Ctrl+Shift+לחיצה על קווים (או על פאה), ואז לחץ על הפרופיל'); return true; }
      if (h.id === X.id) { toast('הפרופיל צריך להיות משטח נפרד מהאלמנט שבו הנתיב'); return true; }
      const path = pathFromSub(X); if (!path) { toast('הנתיב צריך להיות שרשרת קווים רציפה בלי הסתעפויות'); return true; }
      const Xe = ents.get(X.id), Pw = path.ids.map(i => Xe.grp.localToWorld(V3(X.v[i])).toArray());
      const objs = faceGroup(h.el, h.fi).map(k => h.el.f[k]), { outer } = regionOf(h.el, objs, faceN(h.el, h.fi)), prof = outer.map(i => h.ent.grp.localToWorld(V3(h.el.v[i])).toArray());
      const m = sweep(Pw, path.closed, prof); if (!m) { toast('לא ניתן לבנות: הפרופיל מקביל לנתיב'); return true; }
      snap(); if (h.el.f.length === 1) A.elems3d = list().filter(x => x.id !== h.id);
      const el = { id: newId(), type: 'sweep', pos: [0, 0, 0], ry: 0, color: '#cfd4da', op: 1, v: m.v, f: m.f, soft: false }; list().push(el); E.sel = el.id; E.sub = []; E.face = null; syncAll(); save(); toast('נוצר גוף לאורך הנתיב'); return true;
    }
    function makeSolid(el) {
      const L = el.f[0], n = L.length, top = L.map(i => { el.v.push(el.v[i].slice()); return el.v.length - 1; }), f = [top, L.slice().reverse()];
      for (let k = 0; k < n; k++) f.push([L[k], L[(k + 1) % n], top[(k + 1) % n], top[k]]); el.f = f;
    }
    function pullTo(t) {
      if (E.last && E.last.hostPush) { if (!isFinite(t)) return; snap(); applyHost(E.last.hostPush, t); save(); showSel(); return; }
      const L = E.last, el = L && elOf(L.el.id); if (!el || !isFinite(t)) return; snap();
      L.ids.forEach((id, k) => { el.v[id] = add(L.p0[k], mul(L.n, t)); });
      if (L.flat && (t < 0) !== L.rev) { el.f.forEach(l => l.reverse()); L.rev = !L.rev; }
      buildEnt(el); resetTilt(); save(); showSel();
    }
    function applyVcb() {
      const txt = vi.value.trim(); vi.value = ''; if (!txt) return; const sm = /(\d+)\s*s/i.exec(txt);
      const nums = txt.replace(/(\d+)\s*s/i, '').split(/[,;\s]+/).filter(Boolean).map(parseFloat).filter(isFinite), dr = E.dr;
      if (dr) {
        if (OPK.includes(dr.kind)) { opTyped(dr, nums); return; }
        if (sm) { dr.seg = Math.max(3, Math.min(200, +sm[1])); E.seg = dr.seg; }
        if (dr.kind === 'rect' && nums.length) { const a = nums[0], b = nums.length > 1 ? nums[1] : nums[0]; dr.cur = [(a < 0 ? -1 : (dr.cur[0] < 0 ? -1 : 1)) * Math.abs(a) / 100, (b < 0 ? -1 : (dr.cur[1] < 0 ? -1 : 1)) * Math.abs(b) / 100]; finishDr(); return; }
        if (dr.kind === 'circ' && nums.length) { dr.cur = [Math.abs(nums[0]) / 100, 0]; finishDr(); return; }
        if (dr.kind === 'circ') { drPreview(); return; }
        if (dr.kind === 'poly' && nums.length) { const last = dr.pts[dr.pts.length - 1]; let dir = dr.cur.clone().sub(last); if (dir.length() < 1e-6) dir = dr.u.clone(); dir.normalize(); const np = last.clone().addScaledVector(dir, nums[0] / 100); planeAfter(dr, last, np); dr.pts.push(np); dr.cur = np.clone(); dr.lock = null; drPreview(); }
        return;
      }
      if (E.last && nums.length) pullTo(nums[0] / 100);
    }
    S.hooks = {
      open() { syncAll(); if (!S.edit) $('#s3Edit').click(); },
      panelSel() { if (E.sel) { E.sel = null; E.face = null; E.sub = []; showSel(); } },
      down(e, setRay, ray) {
        if (!E.on || e.button !== 0) return false; const c = { setRay, ray };
        if (e.ctrlKey && e.shiftKey) {   // בחירת נקודה / קו / פאה בתוך אלמנט
          const h = pick(e, c); if (!h) { if (E.sub.length) { E.sub = []; showSel(); } return false; }
          if (s3.selectPanel && S.sel) s3.selectPanel(null);
          const s0 = subAt(h, e), ss = s0.t === 'f' ? faceGroup(h.el, s0.i).map(i => ({ t: 'f', i })) : [s0]; if (E.sel !== h.id) { E.sel = h.id; E.face = null; E.sub = []; }
          if (e.altKey) { const k = E.sub.findIndex(x => sameSub(x, ss[0])); if (k >= 0) E.sub = E.sub.filter(x => !ss.some(y => sameSub(x, y))); else E.sub.push(...ss); } else E.sub = ss;
          E.face = null; clearHover(); showSel(); return true;
        }
        if (E.tool === 'sel') {
          const h = pick(e, c); if (!h) { if (E.sel) { E.sel = null; E.face = null; E.sub = []; showSel(); } return false; }
          if (s3.selectPanel && S.sel) s3.selectPanel(null);
          if (E.sel !== h.id) E.sub = []; E.sel = h.id; E.face = null; showSel(); const el = h.el, fp = floorPt(e, c, el.pos[1]); if (!fp) return true;
          D = { k: 'move', el, off: [el.pos[0] - fp.x, el.pos[2] - fp.z], x0: el.pos[0], z0: el.pos[2], axis: null, sx: e.clientX, sy: e.clientY, changed: false }; snap(); return true;
        }
        if (E.tool === 'face') {
          let h = pick(e, c); if (!h) { if (E.sel) { E.sel = null; E.face = null; E.sub = []; showSel(); } return false; }
          if (s3.selectPanel && S.sel) s3.selectPanel(null);
          const hp = h.el.f.length === 1 && h.el.hid ? findHost(h.el) : null; if (hp) { startHostPush(h, hp, e); return true; }
          let flat = null; if (h.el.f.length === 1) { snap(); flat = JSON.stringify({ v: h.el.v, f: h.el.f }); makeSolid(h.el); buildEnt(h.el); h = Object.assign({}, h, { fi: 0 }); }
          selectFace(h); const el = h.el, n = faceN(el, h.fi), ids = uniq((E.face.group || [h.fi]).flatMap(i => el.f[i])), cw = h.ent.grp.localToWorld(new T.Vector3(...centroid(ids.map(i => el.v[i])))), nW = rotY(n, el.ry), p1 = cw.clone().add(new T.Vector3(...nW));
          const a = cw.clone().project(camera), b = p1.clone().project(camera), r = rectOf(), sx = (b.x - a.x) * r.width / 2, sy = -(b.y - a.y) * r.height / 2;
          D = { k: 'pull', el, ids, p0: ids.map(i => el.v[i].slice()), n, sx, sy, kk: 1 / ((sx * sx + sy * sy) || 1), x0: e.clientX, y0: e.clientY, changed: false, flat, t: 0 }; E.last = { el, ids, p0: D.p0, n, flat: !!flat, rev: false }; if (!flat) snap(); return true;
        }
        if (E.tool === 'rect' || E.tool === 'circ' || E.tool === 'draw') return drDown(e, c);
        if (OPK.includes(E.tool)) return opDown(e, c);
        if (E.tool === 'fol') return folDown(e, c);
        const fp = floorPt(e, c, 0); if (fp) { place(E.tool, gridSnap(fp.x), gridSnap(fp.z)); setTool('sel'); } return true;
      },
      move(e, setRay, ray) {
        const c = { setRay, ray };
        if (E.dr && E.dr.downNow) { if (E.dr.kind !== 'poly' && drUpdate(e, c)) { E.dr.moved = Math.hypot(e.clientX - E.dr.sx, e.clientY - E.dr.sy); drPreview(); } return; }
        if (!D) return;
        if (D.k === 'hpush') {
          let t = ((e.clientX - D.x0) * D.sx + (e.clientY - D.y0) * D.sy) * D.kk; if (!D.changed && Math.abs(t) < 0.004) return; const g = S.grid / 100; if (g) t = Math.round(t / g) * g;
          D.depths.forEach(d => { if (Math.abs(t - d) < 0.01) t = d; });
          if (!D.changed) { const en = ents.get(D.sheetId); if (en) en.grp.visible = false; }
          D.changed = true; D.t = t; vi.placeholder = cm1(t); applyHost(D.L, t); showSel(); return;
        }
        if (D.k === 'move') {
          const dx = e.clientX - D.sx, dy = e.clientY - D.sy; if (!D.changed && Math.abs(dx) + Math.abs(dy) < 3) return; const fp = floorPt(e, c, D.el.pos[1]); if (!fp) return;
          let x = fp.x + D.off[0], z = fp.z + D.off[1];
          if (e.shiftKey) { if (!D.axis) D.axis = Math.abs(x - D.x0) >= Math.abs(z - D.z0) ? 'x' : 'z'; if (D.axis === 'x') z = D.z0; else x = D.x0; } else D.axis = null;
          D.el.pos[0] = gridSnap(x); D.el.pos[2] = gridSnap(z); D.changed = true; const ent = ents.get(D.el.id); ent.grp.position.set(...D.el.pos); ent.grp.updateMatrixWorld(true); refreshPanel(); draw();
        } else {
          let t = ((e.clientX - D.x0) * D.sx + (e.clientY - D.y0) * D.sy) * D.kk; if (!D.changed && Math.abs(t) < 0.004) return; const g = S.grid / 100; if (g) t = Math.round(t / g) * g;
          D.ids.forEach((id, k) => { D.el.v[id] = add(D.p0[k], mul(D.n, t)); }); D.changed = true; D.t = t; vi.placeholder = cm1(t); buildEnt(D.el); showSel();
        }
      },
      up() {
        if (E.dr && E.dr.downNow) { E.dr.downNow = false; if (E.dr.kind !== 'poly' && E.dr.moved > 6) finishDr(); return; }
        if (!D) return;
        if (D.k === 'hpush') { const sid = D.sheetId; if (D.changed) { A.elems3d = list().filter(x => x.id !== sid); E.sel = null; E.face = null; syncAll(); save(); } else { const en = ents.get(sid); if (en) en.grp.visible = true; E.last = null; E.undo.pop(); } D = null; return; }
        if (D.k === 'pull' && D.flat) { if (D.changed) { const L = E.last; if ((D.t < 0) !== L.rev) { D.el.f.forEach(l => l.reverse()); L.rev = !L.rev; buildEnt(D.el); } } else { const o = JSON.parse(D.flat); D.el.v = o.v; D.el.f = o.f; buildEnt(D.el); E.last = null; showSel(); } }
        if (D.changed) { if (D.k === 'pull') resetTilt(); save(); showSel(); } else E.undo.pop(); D = null; },
      hover(e, setRay, ray) {
        if (!E.on) return; const c = { setRay, ray };
        if (e.ctrlKey && e.shiftKey) {   // תצוגה מקדימה של מה שייבחר
          const h = pick(e, c); clearHover(); if (!h) { draw(); return; } const s = subAt(h, e); h.ent.grp.add(hovG); decorate(hovG, h.el, [s], 0x1f6feb, false); draw(); return;
        }
        if (hovG.parent) { clearHover(); draw(); }
        if (E.tool === 'face') {
          const h = pick(e, c); if (!h) { if (hl.visible) { hl.visible = false; draw(); } return; } h.ent.grp.add(hl); facesMesh(hl, h.el, faceGroup(h.el, h.fi)); hl.visible = true; draw();
        } else if (E.tool === 'rect' || E.tool === 'circ' || E.tool === 'draw' || OPK.includes(E.tool)) drHover(e, c);
      },
      dbl() { if (E.on && E.dr && E.dr.kind === 'poly') { finishDr(); return true; } return false; },
      key(e) {
        if (!E.on) return false; const typing = /INPUT|SELECT|TEXTAREA/.test((e.target || {}).tagName || '');
        if (e.key === 'Escape') { if (E.dr) { opRestore(E.dr); E.dr = null; prev.visible = false; vi.placeholder = ''; showSnap(null); showSel(); draw(); return true; } if (E.sub.length) { E.sub = []; showSel(); return true; } if (E.sel) { E.sel = null; E.face = null; showSel(); return true; } if (E.tool !== 'sel') { setTool('sel'); return true; } return false; }
        if (typing) return false;
        if (E.dr && E.dr.kind === 'poly' && /^Arrow(Right|Left|Up)$/.test(e.key)) { const nm = { ArrowRight: 'x', ArrowLeft: 'z', ArrowUp: 'y' }[e.key]; E.dr.lock = E.dr.lock === nm ? null : nm; e.preventDefault(); return true; }
        if ((e.ctrlKey || e.metaKey) && (e.code === 'KeyD' || e.key.toLowerCase() === 'd')) { e.preventDefault(); dupEl(); return true; }
        if (e.key === 'Delete' || e.key === 'Backspace') { if (E.sel) { e.preventDefault(); removeEl(); return true; } }
        if ((E.dr || (E.last && E.tool === 'face')) && !e.ctrlKey && !e.metaKey && (/^[0-9.,;\-]$/.test(e.key) || (/^[sS]$/.test(e.key) && E.dr))) { vi.value += e.key; vi.focus(); e.preventDefault(); return true; }
        if (e.key === 'Enter' && (E.dr || E.last)) { if (vi.value.trim()) applyVcb(); else if (E.dr && E.dr.kind === 'poly') finishDr(); return true; }
        return false;
      }
    };

    /* מתאם ל-Gumball: הזזה, סיבוב וקנה מידה של כל האלמנט, או של הנקודות שנבחרו בלבד (עיוות) */
    function elTarget() {
      let rec = elOf(E.sel), ent = ents.get(E.sel); if (!rec || !ent) return null; migrate(rec);
      const subMode = E.sub.length > 0, Yv = new T.Vector3(0, 1, 0);
      const idxs = () => (subMode ? subVerts(rec) : rec.v.map((_, i) => i)), cenLocal = () => { const b = bboxOf(rec); if (!subMode) return [(b.mn[0] + b.mx[0]) / 2, (b.mn[1] + b.mx[1]) / 2, (b.mn[2] + b.mx[2]) / 2]; return centroid(idxs().map(i => rec.v[i])); };
      let S0 = null;
      return {
        caps: { move: true, rot: [1, 1, 1], scale: true, copy: !subMode, pv: !subMode }, yaw: () => rec.ry, center: () => ent.grp.localToWorld(new T.Vector3(...cenLocal())),
        begin(copy) {
          snap(); if (copy && !subMode) { const c = JSON.parse(JSON.stringify(rec)); c.id = newId(); list().push(c); buildEnt(c); E.sel = c.id; E.face = null; rec = c; ent = ents.get(c.id); showSel(); }
          const cl = cenLocal(); S0 = { pos: rec.pos.slice(), ry: rec.ry, v: JSON.parse(JSON.stringify(rec.v)), cl, ids: idxs(), C: this.pv ? this.pv.clone() : ent.grp.localToWorld(new T.Vector3(...cl)) };
        },
        apply(op) {
          rec.pos = S0.pos.slice(); rec.ry = S0.ry; rec.v = JSON.parse(JSON.stringify(S0.v)); const c = S0.cl;
          if (op.t === 'move') {
            if (subMode) { const d = rotY([op.v.x, op.v.y, op.v.z], -S0.ry); S0.ids.forEach(i => { rec.v[i] = add(S0.v[i], d); }); } else rec.pos = [S0.pos[0] + op.v.x, S0.pos[1] + op.v.y, S0.pos[2] + op.v.z];
          } else if (op.t === 'rot') {
            if (op.axis === 1 && !subMode) { const rel = new T.Vector3(S0.pos[0] - S0.C.x, S0.pos[1] - S0.C.y, S0.pos[2] - S0.C.z).applyAxisAngle(Yv, op.ang); rec.pos = [S0.C.x + rel.x, S0.C.y + rel.y, S0.C.z + rel.z]; rec.ry = S0.ry + op.ang * 180 / Math.PI; }
            else { const axl = [[1, 0, 0], [0, 1, 0], [0, 0, 1]][op.axis]; S0.ids.forEach(i => { rec.v[i] = add(c, rodrigues(sub(S0.v[i], c), axl, op.ang)); }); }
          } else if (op.t === 'scale') { const s = op.s; S0.ids.forEach(i => { const d = sub(S0.v[i], c); rec.v[i] = [c[0] + d[0] * s[0], c[1] + d[1] * s[1], c[2] + d[2] * s[2]]; }); }
          buildEnt(rec); if (subMode) { ent.grp.add(subG); decorate(subG, rec, E.sub, 0xff7a00, true); } refreshPanel(); return true;
        },
        end(changed) { if (changed) { save(); resetTilt(); showSel(); } else { E.undo.pop(); } }
      };
    }
    s3.noGumball = () => ['move', 'rot', 'scl', 'off', 'fol'].includes(E.tool);
    s3.elGroup = elGroup; s3.elApi = { snap, save, syncAll, target: elTarget, on: () => E.on, restore, sweep, sel: () => E.sel, tool: () => E.tool, busy: () => !!E.dr };
  }
})();
