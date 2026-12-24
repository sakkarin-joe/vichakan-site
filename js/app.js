/**
 * ============================================================================
 * js/app.js — ตัวควบคุมหลัก (Dynamic Academic Router & App Bootstrap)
 * ============================================================================
 */
window.App = (function () {
  let current = { view: 'dash', params: {} };

  const routes = {
    dash:          () => ViewsCore.renderDash(),
    tasks:         () => ViewsCore.renderTasks(),
    calendar:      () => ViewsCore.renderCalendar(),
    tab:           (p) => ViewsAcademic.renderTab(p),
    review_queue:  () => ViewsReview.renderReviewQueue(),
    school_report: () => ViewsReview.renderSchoolReport(),
    settings:      (p) => ViewsSettings.renderSettings(p),
    profile:       () => ViewsSettings.renderProfile(),
    look:          () => ViewsSettings.renderLook()
  };

  function go(view, params) {
    const sess = Store.getSession();
    if (!sess.loggedIn) {
      ViewsCore.renderLogin();
      return;
    }
    current = { view: view || 'dash', params: params || {} };
    const handler = routes[current.view] || routes.dash;
    handler(current.params);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function reloadCurrent() {
    go(current.view, current.params);
  }

  function printDoc() {
    window.print();
  }

  /**
   * ตัวเปิดอ่านเอกสารแบบสากล (Document Reader Modal)
   * รองรับการเปิดอ่านทุกชิ้นงาน: Google Drive Preview, PDF (Blob URL), รูปภาพ,
   * ตาราง Excel/CSV (ผ่าน SheetJS), ลิงก์ภายนอก และใบสรุปเอกสารวิชาการอ่านได้ทันที
   */
  function openDocumentReader(subId) {
    const db = Store.loadDB();
    const sub = db.submissions.find((s) => s.id === subId);
    if (!sub) {
      Utils.toast('ไม่พบเอกสารที่ต้องการเปิดอ่าน');
      return;
    }

    const esc = Utils.esc;
    let bodyHtml = '';
    let noteText = 'เปิดอ่านเอกสารภายในระบบกลุ่มบริหารงานวิชาการ';
    const fname = String(sub.fileName || '');
    const lowerName = fname.toLowerCase();

    // 1) กรณีซิงค์ขึ้น Google Drive แล้ว -> ใช้ตัวอ่าน Google Drive Preview โดยตรง
    if (sub.driveStatus === 'synced' && sub.driveFileId) {
      const previewUrl = `https://drive.google.com/file/d/${encodeURIComponent(sub.driveFileId)}/preview`;
      bodyHtml = `<iframe src="${previewUrl}" title="${esc(fname)}" allow="autoplay"></iframe>`;
      noteText = 'กำลังแสดงตัวอย่างเอกสารจาก Google Drive โดยตรง';
    }
    // 2) กรณีไฟล์ PDF ที่อัปโหลดไว้ -> แปลงเป็น Blob URL เพื่อให้ Chrome/Edge แสดงอ่านได้ทันที
    else if (sub.fileDataUrl && (sub.fileDataUrl.startsWith('data:application/pdf') || lowerName.endsWith('.pdf'))) {
      const blobUrl = Utils.dataUrlToBlobUrl(sub.fileDataUrl);
      bodyHtml = blobUrl
        ? `<iframe src="${blobUrl}" title="${esc(fname)}"></iframe>`
        : `<iframe src="${sub.fileDataUrl}" title="${esc(fname)}"></iframe>`;
      noteText = 'กำลังแสดงเอกสาร PDF ที่อัปโหลดไว้ในระบบ';
    }
    // 3) กรณีไฟล์รูปภาพ (PNG / JPG / WebP / SVG)
    else if (sub.fileDataUrl && sub.fileDataUrl.startsWith('data:image/')) {
      bodyHtml = `<div class="reader-img-wrap"><img src="${sub.fileDataUrl}" alt="${esc(fname)}"></div>`;
      noteText = 'กำลังแสดงไฟล์ภาพเอกสารที่อัปโหลด';
    }
    // 4) กรณีไฟล์ Excel / CSV ที่อัปโหลด -> แปลงเป็นตารางให้อ่านได้ทันที
    else if (sub.fileDataUrl && (lowerName.endsWith('.xlsx') || lowerName.endsWith('.xls') || lowerName.endsWith('.csv')) && typeof window.XLSX !== 'undefined') {
      try {
        const b64 = sub.fileDataUrl.split(',')[1];
        const wb = window.XLSX.read(b64, { type: 'base64' });
        const sheetHtml = window.XLSX.utils.sheet_to_html(wb.Sheets[wb.SheetNames[0]]);
        bodyHtml = `<div style="padding:18px;overflow:auto;background:#fff"><div class="tablewrap">${sheetHtml}</div></div>`;
        noteText = 'กำลังแสดงตัวอย่างตารางจากไฟล์ ' + fname;
      } catch (_) {}
    }
    // 5) กรณีไฟล์ข้อความ (TXT)
    else if (sub.fileDataUrl && sub.fileDataUrl.startsWith('data:text/')) {
      try {
        const txt = decodeURIComponent(escape(atob(sub.fileDataUrl.split(',')[1])));
        bodyHtml = `<pre style="margin:0;padding:22px;white-space:pre-wrap;font-family:var(--ui);font-size:15px;background:#fff">${esc(txt)}</pre>`;
        noteText = 'กำลังแสดงเนื้อหาไฟล์ข้อความ';
      } catch (_) {}
    }

    // 6) กรณีเอกสารตัวอย่าง หรือไฟล์ Word/PowerPoint ที่เบราว์เซอร์ไม่รองรับ iframe ตรง -> แสดงหน้าอ่านเอกสารวิชาการฉบับเต็มพร้อมปุ่มดาวน์โหลด
    if (!bodyHtml) {
      const reviewsHtml = (sub.reviews && sub.reviews.length)
        ? sub.reviews.map((r) => `
            <tr>
              <td><b>${esc(ViewsCore.roleInfo(r.role).label)}</b><br>${esc(r.by)}</td>
              <td>${r.action === 'revision' ? 'ส่งกลับแก้ไข' : 'ตรวจผ่าน / อนุมัติ'}</td>
              <td>${esc(r.comment || '-')}</td>
              <td>${Utils.thaiDateTime(r.at)}</td>
            </tr>`).join('')
        : `<tr><td colspan="4" style="text-align:center;color:#666">ยังไม่มีบันทึกผลการตรวจพิจารณา</td></tr>`;

      bodyHtml = `
        <div style="padding:12px 18px 24px">
          <div class="reader-doc-sheet">
            <div style="text-align:center;margin-bottom:8px">
              <img src="${esc(db.school.crestUrl)}" alt="ตราโรงเรียน" style="max-height:72px" onerror="this.style.display='none'">
            </div>
            <h3>เอกสารกลุ่มบริหารงานวิชาการ</h3>
            <div style="text-align:center;margin-bottom:14px">${esc(db.school.name)} · ${esc(db.school.affiliation)}</div>
            <table>
              <tbody>
                <tr><th>หัวข้อเอกสาร</th><td><b>${esc(sub.tabTitle)}</b> (ภาคเรียนที่ ${esc(sub.term)})</td></tr>
                <tr><th>ชื่อเรื่อง / ชื่อเอกสาร</th><td><b>${esc(sub.title)}</b></td></tr>
                <tr><th>ครูผู้ส่งเอกสาร</th><td>${esc(sub.userName)} · กลุ่มสาระการเรียนรู้${esc(sub.subjectGroup)}</td></tr>
                <tr><th>รายวิชา / ระดับชั้น</th><td>${esc(sub.courseCode || '-')} ${esc(sub.courseName || '')} (${esc(sub.gradeLevel || '-')})</td></tr>
                <tr><th>ชื่อไฟล์ที่ส่ง</th><td>${esc(sub.fileName || '-')} ${sub.fileSize ? `(${(sub.fileSize / 1024).toFixed(0)} KB)` : ''}</td></tr>
                <tr><th>โฟลเดอร์ Google Drive</th><td>${esc(sub.driveFolderPath || '-')}</td></tr>
                <tr><th>วันที่ส่งเอกสาร</th><td>${Utils.thaiDateTime(sub.submittedAt)}</td></tr>
                <tr><th>รายละเอียด / หมายเหตุ</th><td>${esc(sub.note || '-')}</td></tr>
              </tbody>
            </table>
            <div style="margin-top:16px"><b>ประวัติการตรวจสอบและอนุมัติ</b></div>
            <table>
              <thead><tr><th>ผู้พิจารณา</th><th>ผลการตรวจ</th><th>ความเห็น</th><th>วันเวลา</th></tr></thead>
              <tbody>${reviewsHtml}</tbody>
            </table>
          </div>
        </div>`;
      noteText = sub.fileDataUrl
        ? 'แสดงรายละเอียดเอกสารพร้อมไฟล์แนบ (กดปุ่มดาวน์โหลดด้านบนเพื่อเปิดด้วยโปรแกรมต้นฉบับ)'
        : 'แสดงใบสรุปข้อมูลเอกสารและประวัติการตรวจสอบ (เมื่อเชื่อมต่อ Google Drive แล้วสามารถเปิดอ่านต้นฉบับเต็มหน้าได้ทันที)';
    }

    Utils.openModal(`
      <div class="fm-head">
        <b><i class="fa-solid fa-book-open-reader" style="margin-right:8px;color:var(--brand)"></i>${esc(sub.title)}</b>
        <div class="fm-act">
          ${sub.driveFileUrl ? `<a class="btn sm" href="${esc(sub.driveFileUrl)}" target="_blank" rel="noopener"><i class="fa-brands fa-google-drive"></i>เปิดใน Drive</a>` : ''}
          ${sub.fileDataUrl ? `<a class="btn ghost sm" href="${sub.fileDataUrl}" download="${esc(fname)}"><i class="fa-solid fa-download"></i>ดาวน์โหลด</a>` : ''}
          ${sub.externalLink ? `<a class="btn ghost sm" href="${esc(sub.externalLink)}" target="_blank" rel="noopener"><i class="fa-solid fa-link"></i>เปิดลิงก์</a>` : ''}
          <button class="btn ghost sm" onclick="Utils.closeModal()">ปิดหน้าต่าง</button>
        </div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px;font-size:13.5px;color:var(--ink-3)">
        ${ViewsCore.statusBadge(sub.status)}
        ${ViewsCore.driveBadge(sub)}
        <span>ผู้ส่ง: <b>${esc(sub.userName)}</b> · ไฟล์: <b>${esc(fname)}</b></span>
      </div>
      <div class="reader-body">${bodyHtml}</div>
      <p class="fm-note hint">${esc(noteText)}</p>
    `, 'filemodal');
  }

  let booted = false;

  function renderInitialScreen() {
    const sess = Store.getSession();
    const user = Store.getCurrentUser();
    if (sess.loggedIn && user) go('dash');
    else {
      Store.clearSession();
      ViewsCore.renderLogin();
    }
  }

  function safeRefreshAfterRemoteSync(forceLoginRefresh) {
    const activeTag = document.activeElement && document.activeElement.tagName;
    const isTyping = ['INPUT', 'TEXTAREA', 'SELECT'].includes(activeTag);
    const modalOpen = !!(document.getElementById('modalRoot') && document.getElementById('modalRoot').innerHTML.trim());

    if (Store.getSession().loggedIn) {
      if (isTyping || modalOpen) {
        Utils.toast('มีข้อมูลอัปเดตใหม่จากผู้ใช้อื่น (กดปุ่มรีเฟรชด้านบนเพื่อดูข้อมูลล่าสุด)');
      } else {
        reloadCurrent();
      }
    } else if (!modalOpen) {
      // อัปเดตรายชื่อครู/ผู้บริหารในหน้า Login ทันทีเมื่อซิงค์จาก Google Sheets เสร็จ
      // โดยคงแท็บและรหัสผ่านที่ผู้ใช้อาจกำลังกรอกไว้ (ไม่รีเซ็ตหาย)
      if (typeof ViewsCore.refreshLoginFromStore === 'function') {
        ViewsCore.refreshLoginFromStore();
      } else if (forceLoginRefresh) {
        ViewsCore.renderLogin();
      }
    }
  }

  function init() {
    if (booted) return;
    booted = true;
    try {
      ThemeEngine.applyLook();

      // 1) เริ่มซิงค์ข้อมูลล่าสุดจาก Google Sheets ทันที (ให้สถานะเป็น syncing ก่อน render หน้าแรก
      //    เพื่อไม่ให้แสดงข้อความเท็จว่า "เชื่อมฐานข้อมูลกลางแล้ว (1 คน)" ระหว่างกำลังดึงรายชื่อ)
      const initialSync = Store.hasCloudEndpoint()
        ? Store.syncFromCloud().then((res) => {
            safeRefreshAfterRemoteSync(true);
            return res;
          }).catch(() => {
            safeRefreshAfterRemoteSync(true);
          })
        : null;

      // 2) แสดงหน้าแรกทันที (< 50ms) ไม่ค้างหน้าโหลด
      renderInitialScreen();

      // 3) เปิดระบบซิงค์อัตโนมัติสำหรับใช้งานพร้อมกันหลายคน (เช็กเวอร์ชันทุก 25 วินาที + ซิงค์ข้ามแท็บ)
      Store.startAutoSync(() => safeRefreshAfterRemoteSync(false));
      void initialSync;
    } catch (err) {
      console.error('Init error:', err);
      try { ViewsCore.renderLogin(); } catch (_) {}
    }
  }

  window.go = go;
  window.printDoc = printDoc;

  // รองรับทั้งกรณีปกติและกรณี Google Apps Script ที่ DOM พร้อมทำงานแล้วก่อนสคริปต์รันจบ
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
  return { go, reloadCurrent, printDoc, openDocumentReader, init };
})();
