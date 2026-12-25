/* קובץ עבודה (.sheet): כותרת JSON + קבצי התמונה/PDF הגולמיים. פותח אחד-לאחד את הגיליון עם כל הנכסים. */
(function () {
  const A = window.App, MAGIC = 'ARCHSHEET1\n', enc = new TextEncoder(), dec = new TextDecoder();
  A.fileName = localStorage.getItem('sheets.fname') || 'גיליון 1';
  A.fileHandle = null;
  const label = () => { const e = document.getElementById('docName'); if (e) e.textContent = A.fileName + ' · נשמר אוטומטית'; document.title = A.fileName + ' – עורך גיליונות'; };
  A.on('doc', label); label();

  async function build() {
    A.sheets[A.cur].doc = A.doc;
    const ids = A.assetIds(), recs = [], blobs = [];
    for (const id of ids) {
      const r = await A.assets.get(id); if (!r || !r.blob) continue;
      const { blob, ...meta } = r; recs.push({ id, size: blob.size, mime: blob.type, meta }); blobs.push(blob);
    }
    const head = enc.encode(JSON.stringify({ v: 2, saved: new Date().toISOString(), doc: A.doc, sheets: A.sheets.map(s => ({ name: s.name, doc: s.doc })), cur: A.cur, elems: A.elems3d || [], assets: recs })), len = new Uint8Array(4);
    new DataView(len.buffer).setUint32(0, head.length);
    return new Blob([enc.encode(MAGIC), len, head, ...blobs], { type: 'application/octet-stream' });
  }
  const safe = n => (n || 'גיליון').replace(/[\\/:*?"<>|]/g, '_');
  A.buildSheetBlob = build;
  async function writeTo(handle, blob) { const w = await handle.createWritable(); await w.write(blob); await w.close(); }
  function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
  const rename = n => { A.fileName = n.replace(/\.sheet$/i, ''); localStorage.setItem('sheets.fname', A.fileName); label(); };

  A.saveFile = async asNew => {
    try {
      const blob = await build();
      if (window.showSaveFilePicker) {
        if (asNew || !A.fileHandle) {
          A.fileHandle = await showSaveFilePicker({ suggestedName: safe(A.fileName) + '.sheet', types: [{ description: 'קובץ עבודה – עורך גיליונות', accept: { 'application/octet-stream': ['.sheet'] } }] });
          rename(A.fileHandle.name);
        }
        await writeTo(A.fileHandle, blob); A.toast('נשמר: ' + A.fileHandle.name);
      } else {
        const n = asNew ? prompt('שם הקובץ:', A.fileName) : A.fileName; if (!n) return;
        rename(n); download(blob, safe(A.fileName) + '.sheet'); A.toast('הקובץ ירד לתיקיית ההורדות');
      }
    } catch (e) { if (e && e.name === 'AbortError') return; console.error(e); A.toast('השמירה נכשלה: ' + (e && e.message || e)); }
  };

  async function parse(file) {
    const buf = await file.arrayBuffer(), u = new Uint8Array(buf);
    if (dec.decode(u.slice(0, MAGIC.length)) !== MAGIC) throw new Error('זה אינו קובץ עבודה של העורך');
    const hl = new DataView(buf).getUint32(MAGIC.length), p0 = MAGIC.length + 4;
    const head = JSON.parse(dec.decode(u.slice(p0, p0 + hl)));
    let pos = p0 + hl; const assets = [];
    for (const a of head.assets) { assets.push({ id: a.id, rec: { ...a.meta, blob: new Blob([u.slice(pos, pos + a.size)], { type: a.mime }) } }); pos += a.size; }
    return { doc: head.doc, sheets: head.sheets, cur: head.cur, elems: head.elems, assets };
  }
  async function openFile(file, handle) {
    try {
      const { doc, sheets, cur, elems, assets } = await parse(file);
      if (A.sheets.some(s => (s.doc.items || []).length) && !confirm('פתיחת הקובץ תחליף את הפרויקט הנוכחי. כדאי לשמור אותו קודם.\nלהמשיך?')) return;
      for (const a of assets) { await A.assets.put(a.id, a.rec); if (A.assets.urls[a.id]) { URL.revokeObjectURL(A.assets.urls[a.id]); delete A.assets.urls[a.id]; } }
      await Promise.all(assets.map(a => A.assets.load(a.id)));
      A.pdfDocs = {};
      if (A.setSelNone) A.setSelNone();
      if (sheets && sheets.length) A.loadProject(sheets.map(s => s.doc), sheets.map(s => s.name), cur); else A.loadProject([doc], ['גיליון 1'], 0);
      A.elems3d = elems || []; A.saveElems && A.saveElems();
      A.fit && A.fit();
      A.fileHandle = handle || null; rename(file.name);
      A.toast('נפתח: ' + file.name);
    } catch (e) { console.error(e); A.toast('הפתיחה נכשלה: ' + (e && e.message || e)); }
  }
  const picker = document.createElement('input'); picker.type = 'file'; picker.accept = '.sheet'; picker.style.display = 'none'; document.body.appendChild(picker);
  picker.onchange = () => { if (picker.files[0]) openFile(picker.files[0], null); picker.value = ''; };
  A.openFilePicker = async () => {
    if (window.showOpenFilePicker) {
      try { const [h] = await showOpenFilePicker({ types: [{ description: 'קובץ עבודה – עורך גיליונות', accept: { 'application/octet-stream': ['.sheet'] } }] }); openFile(await h.getFile(), h); } catch (e) { if (!e || e.name !== 'AbortError') console.error(e); }
    } else picker.click();
  };
  A.openWorkFile = openFile;
  // גרירת קובץ .sheet לחלון
  addEventListener('drop', e => { const f = [...(e.dataTransfer ? e.dataTransfer.files : [])].find(x => /\.sheet$/i.test(x.name)); if (f) { e.preventDefault(); openFile(f, null); } }, true);
})();
