/* חלון פתיחה חד-פעמי: הערת אחריות. מופיע בכניסה הראשונה בלבד (נשמר ב-localStorage). */
(function () {
  const KEY = 'sheets.ack';
  try { if (localStorage.getItem(KEY)) return; } catch (e) { return; }
  const m = document.createElement('div'); m.className = 'modal open'; m.id = 'mWelcome';
  m.innerHTML = `<div class="dlg" style="width:520px"><h3><span>ברוכים הבאים – עורך גיליונות לאדריכלות</span></h3><div class="bd">
    <div style="text-align:center;background:#f5f5f2;border-radius:8px;padding:10px;margin-bottom:10px"><img src="icons/logo.png" alt="" style="width:150px;max-width:60%"></div>
    <p style="margin:0 0 8px;line-height:1.7">נוצר ע"י אדריכל מנחם שיינין באמצעות Claude Code. גרסה ראשונה ללא בקרת איכות מעמיקה. הממשק עשוי להכיל באגים ותקלות. השימוש על אחריות המשתמש בלבד.</p>
    <div class="note" style="line-height:1.7"><b>מומלץ:</b> לבצע שמירה רציפה (קובץ ← שמירה), לייצא קובץ, ולבצע הדפסות ניסיון לצורך אימות גרפי ועמידה בסטנדרט הנדרש.</div>
    <p style="margin:10px 0 0"><a href="guide.html" target="_blank" style="color:var(--acc)">מדריך למשתמש וקיצורי מקלדת</a></p>
  </div><div class="ft"><button class="btn" id="welOk">הבנתי, מתחילים</button></div></div>`;
  document.body.appendChild(m);
  document.getElementById('welOk').onclick = () => { try { localStorage.setItem(KEY, '1'); } catch (e) { } m.remove(); };
})();
