/**
 * ============================================================================
 * js/views-academic.js — หน้าส่งเอกสารวิชาการแบบไดนามิกสำหรับทุกแท็บ
 * ============================================================================
 * รองรับทุกหัวข้อวิชาการที่แอดมินเพิ่ม/แก้ไขได้ พร้อมอัปโหลดไฟล์เข้า Google Drive
 * ที่ตั้งค่าไว้โดยอัตโนมัติ และติดตามลำดับขั้นการตรวจอนุมัติ 4 ระดับ
 */
window.ViewsAcademic = (function () {
  const { esc, uid, thaiDateFull, thaiDateTime } = Utils;

  function renderWorkflowSteps(sub) {
    const order = ['submitted', 'subject_passed', 'academic_passed', 'deputy_passed', 'approved'];
    const idx = order.indexOf(sub.status);
    const isRev = sub.status === 'revision';
    const steps = [
      { key: 'head_subject',  label: '1. หัวหน้ากลุ่มสาระฯ',  done: idx >= 1 },
      { key: 'head_academic', label: '2. หัวหน้างานวิชาการ',  done: idx >= 2 },
      { key: 'deputy',        label: '3. รองผู้อำนวยการ',     done: idx >= 3 },
      { key: 'director',      label: '4. ผู้อำนวยการอนุมัติ', done: idx >= 4 }
    ];
    return `
      <div class="wf-steps">
        ${steps.map((st, i) => {
          const rev = (sub.reviews || []).filter((r) => r.role === st.key).slice(-1)[0];
          const cls = st.done ? 'done' : (isRev && rev && rev.action === 'revision' ? 'rev' : (idx === i ? 'cur' : ''));
          const icon = st.done ? 'fa-circle-check' : (cls === 'rev' ? 'fa-rotate-left' : (cls === 'cur' ? 'fa-hourglass-half' : 'fa-circle'));
          return `
            <div class="wf-step ${cls}">
              <i class="fa-solid ${icon}"></i>
              <div>
                <b>${st.label}</b>
                <span>${rev ? esc(rev.by) : (st.done ? 'ผ่านแล้ว' : cls === 'cur' ? 'รอพิจารณา' : 'รอดำเนินการ')}</span>
              </div>
            </div>`;
        }).join('')}
      </div>`;
  }

  function openSubmissionDetailModal(subId) {
    const db = Store.loadDB();
    const sub = db.submissions.find((s) => s.id === subId);
    if (!sub) return;

    Utils.openModal(`
      <h2 style="margin:0 0 4px;font-size:18px">${esc(sub.title)}</h2>
      <p style="margin:0 0 12px;color:var(--ink-3);font-size:13.5px">
        ${esc(sub.tabTitle)} · ภาคเรียน ${esc(sub.term)} · ผู้ส่ง: ${esc(sub.userName)} (${esc(sub.subjectGroup)})
      </p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">
        ${ViewsCore.statusBadge(sub.status)}
        ${ViewsCore.driveBadge(sub)}
      </div>

      <div class="tablewrap" style="margin-bottom:14px">
        <table class="tb" style="min-width:0">
          <tbody>
            <tr><th style="width:32%">รายวิชา / ระดับชั้น</th><td>${esc(sub.courseCode || '-')} ${esc(sub.courseName || '')} (${esc(sub.gradeLevel || '-')})</td></tr>
            <tr><th>ชื่อไฟล์ที่อัปโหลด</th><td><b>${esc(sub.fileName || '-')}</b> ${sub.fileSize ? `(${(sub.fileSize / 1024).toFixed(0)} KB)` : ''}</td></tr>
            <tr><th>โฟลเดอร์ Google Drive</th><td><code>${esc(sub.driveFolderPath || '-')}</code></td></tr>
            <tr><th>หมายเหตุผู้ส่ง</th><td>${esc(sub.note || '-')}</td></tr>
            <tr><th>วันที่ส่ง</th><td>${thaiDateTime(sub.submittedAt)}</td></tr>
          </tbody>
        </table>
      </div>

      <div style="margin-bottom:12px">
        <b style="font-size:14px">ขั้นตอนการตรวจสอบและอนุมัติ</b>
        ${renderWorkflowSteps(sub)}
      </div>

      ${(sub.reviews && sub.reviews.length) ? `
        <div style="margin-bottom:14px">
          <b style="font-size:14px">ประวัติความเห็นผู้ตรวจ</b>
          <ul style="margin:6px 0 0;padding-left:18px;font-size:13.5px;color:var(--ink-2)">
            ${sub.reviews.map((r) => `
              <li style="margin-bottom:4px">
                <b>${esc(ViewsCore.roleInfo(r.role).label)}</b> (${esc(r.by)} · ${thaiDateTime(r.at)}):
                ${r.action === 'revision' ? '<span style="color:var(--red)">[ส่งกลับแก้ไข]</span>' : '<span style="color:var(--ok)">[ผ่าน/อนุมัติ]</span>'}
                ${esc(r.comment || '-')}
              </li>`).join('')}
          </ul>
        </div>` : ''}

      ${(sub.emailLogs && sub.emailLogs.length) ? `
        <div style="margin-bottom:14px">
          <b style="font-size:14px"><i class="fa-solid fa-envelope-circle-check" style="color:var(--brand);margin-right:6px"></i>ประวัติการแจ้งเตือนทางอีเมลองค์กร</b>
          <ul style="margin:6px 0 0;padding-left:18px;font-size:13px;color:var(--ink-2)">
            ${sub.emailLogs.map((lg) => `
              <li style="margin-bottom:4px">
                <b>${esc(lg.eventLabel || lg.eventType)}</b> → <code>${esc(lg.toEmail || '-')}</code>
                (${thaiDateTime(lg.at)})
                ${lg.status === 'sent' ? '<span class="tag app" style="padding:1px 8px;font-size:11.5px">ส่งอีเมลแล้ว</span>'
                  : lg.status === 'pending_gas' ? '<span class="tag chk" style="padding:1px 8px;font-size:11.5px">รอเชื่อมต่อ GAS</span>'
                  : '<span class="tag rej" style="padding:1px 8px;font-size:11.5px">ไม่สำเร็จ</span>'}
              </li>`).join('')}
          </ul>
        </div>` : ''}

      <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;margin-top:16px">
        <button class="btn sm" onclick="App.openDocumentReader('${esc(sub.id)}')"><i class="fa-solid fa-book-open-reader"></i>เปิดอ่านเอกสาร</button>
        ${sub.driveFileUrl ? `<a class="btn ghost sm" href="${esc(sub.driveFileUrl)}" target="_blank" rel="noopener"><i class="fa-brands fa-google-drive"></i>เปิดใน Drive</a>` : ''}
        ${sub.fileDataUrl ? `<a class="btn ghost sm" href="${sub.fileDataUrl}" download="${esc(sub.fileName)}"><i class="fa-solid fa-download"></i>ดาวน์โหลดไฟล์</a>` : ''}
        ${sub.externalLink ? `<a class="btn ghost sm" href="${esc(sub.externalLink)}" target="_blank" rel="noopener"><i class="fa-solid fa-link"></i>เปิดลิงก์แนบ</a>` : ''}
        ${Store.hasRole(Store.getCurrentUser(db), 'admin') ? `<button class="btn danger sm" id="modalAdminDelSub"><i class="fa-solid fa-minus"></i>ลบรายการ</button>` : ''}
        <button class="btn ghost sm" onclick="Utils.closeModal()">ปิด</button>
      </div>
    `);

    const modalDelBtn = document.getElementById('modalAdminDelSub');
    if (modalDelBtn) {
      modalDelBtn.addEventListener('click', async () => {
        if (!confirm(`ยืนยันการลบเอกสาร "${sub.title}" และลบไฟล์งานออกจาก Google Drive ใช่หรือไม่?\n(ระบบจะลบข้อมูลและไฟล์งานออกทันทีโดยไม่แจ้งเตือนผู้ส่ง)`)) return;
        modalDelBtn.disabled = true;
        await Store.mutate('deleteSubmission', { id: sub.id, driveFileId: sub.driveFileId || '', deleteDriveFile: true });
        Utils.closeModal();
        Utils.toast('ลบรายการและไฟล์งานเรียบร้อยแล้ว (ไม่ได้แจ้งเตือนผู้ส่ง)');
        App.reloadCurrent();
      });
    }
  }

  function renderTab(params) {
    const db = Store.loadDB();
    const user = Store.getCurrentUser(db);
    const activeRole = Store.getActiveRole(db);
    const tabs = Store.getEnabledTabs(db);
    const tab = tabs.find((t) => t.id === (params && params.id)) || tabs[0];

    if (!tab) {
      const el = ViewsCore.renderShell('dash', 'ไม่พบแท็บเอกสาร');
      el.innerHTML = `<div class="card"><div class="empty"><b>ยังไม่มีแท็บเอกสารที่เปิดใช้งาน</b>กรุณาให้แอดมินเพิ่มแท็บในเมนูตั้งค่าระบบ</div></div>`;
      return;
    }

    const el = ViewsCore.renderShell('tab:' + tab.id, tab.title);
    const needsCourseCode = DriveService.usesCourseCodeFolder(tab);
    const folderPath = DriveService.buildFolderPath(db, tab, user.subjectGroup, '');
    const driveReady = DriveService.isConfigured(db, tab);
    const maxMB = (db.drive && db.drive.maxFileSizeMB) || 10;
    const isExecOnly = Store.isExecutive(user);

    // ครูเห็นของตนเอง · ผู้ตรวจ/ผู้บริหารเห็นตามขอบเขตบทบาทได้ด้วย
    const allInTab = db.submissions.filter((s) => s.term === db.term && s.tabId === tab.id);
    const visibleSubs = activeRole === 'teacher'
      ? allInTab.filter((s) => s.userId === user.id)
      : (activeRole === 'head_subject' ? allInTab.filter((s) => s.subjectGroup === user.subjectGroup || s.userId === user.id) : allInTab);

    let pickedFile = null;

    el.innerHTML = `
      ${!isExecOnly ? `
      <div class="card">
        <h2><i class="fa-solid ${esc(tab.icon || 'fa-folder-open')}" style="color:var(--brand)"></i> ${esc(tab.title)}</h2>
        <p class="sub">${esc(tab.description || 'อัปโหลดเอกสารวิชาการเพื่อส่งตรวจสอบและจัดเก็บลง Google Drive')}</p>

        <div class="note-box" style="background:${driveReady ? 'var(--ok-l)' : 'var(--blue-l)'};color:${driveReady ? 'var(--ok)' : 'var(--blue)'};display:flex;gap:10px;align-items:center;flex-wrap:wrap;justify-content:space-between">
          <div>
            <i class="fa-brands fa-google-drive" style="margin-right:6px"></i>
            <b>ปลายทาง Google Drive:</b> <code id="acadFolderPreview">${esc(folderPath)}</code>
            ${tab.dueDate ? ` · <b>กำหนดส่ง:</b> ${thaiDateFull(tab.dueDate)}` : ''}
          </div>
          <span>${driveReady ? '<i class="fa-solid fa-circle-check"></i> เชื่อมต่อ Drive พร้อมอัปโหลดอัตโนมัติ' : 'ตั้งค่า Folder ID + Web App URL ในเมนูแอดมินเพื่อซิงค์เข้า Drive จริง'}</span>
        </div>

        <form id="acadSubForm">
          <div class="row c3">
            <label class="fld"><span class="lb">${needsCourseCode ? 'รหัสวิชา * (ใช้สร้างโฟลเดอร์และชื่อไฟล์ใน Drive)' : 'รหัสวิชา (ถ้ามี)'}</span>
              <input class="inp" name="courseCode" id="acadCourseCode" placeholder="เช่น ว32101" ${needsCourseCode ? 'required' : ''}>
            </label>
            <label class="fld"><span class="lb">ชื่อรายวิชา / งาน</span>
              <input class="inp" name="courseName" placeholder="เช่น วิทยาการคำนวณ 2">
            </label>
            <label class="fld"><span class="lb">ระดับชั้น</span>
              <select class="inp" name="gradeLevel">
                ${APP_CONFIG.gradeLevels.map((g) => `<option>${esc(g)}</option>`).join('')}
              </select>
            </label>
          </div>

          <div class="row c2">
            <label class="fld"><span class="lb">ชื่อเรื่อง / ชื่อเอกสารที่ส่ง</span>
              <input class="inp" name="title" required placeholder="ระบุชื่อแผนการสอน / วิจัย / เอกสารให้ชัดเจน">
            </label>
            <label class="fld"><span class="lb">กลุ่มสาระการเรียนรู้</span>
              <select class="inp" name="subjectGroup">
                ${APP_CONFIG.subjectGroups.map((sg) => `<option ${sg === user.subjectGroup ? 'selected' : ''}>${esc(sg)}</option>`).join('')}
              </select>
            </label>
          </div>

          <label class="fld"><span class="lb">ไฟล์เอกสารที่ต้องการอัปโหลดลง Google Drive (สูงสุด ${maxMB} MB · รองรับ ${esc(tab.acceptTypes || 'ทุกไฟล์')})</span>
            <label class="fileinput" id="acadFilePicker">
              <i class="fa-solid fa-cloud-arrow-up" style="margin-right:7px"></i>แตะเพื่อเลือกไฟล์เอกสาร (ระบบจะบันทึกเข้าโฟลเดอร์ Google Drive ที่ตั้งค่าไว้ทันที)
              <input type="file" id="acadFileInput" accept="${esc(tab.acceptTypes || '')}">
            </label>
            <span class="hint" id="acadFileName">ยังไม่ได้เลือกไฟล์</span>
          </label>

          <div class="row c2">
            <label class="fld"><span class="lb">ลิงก์เอกสารเสริม (ถ้ามี เช่น Google Docs / Canva / YouTube)</span>
              <input class="inp" name="externalLink" type="url" placeholder="https://...">
            </label>
            <label class="fld"><span class="lb">หมายเหตุเพิ่มเติม</span>
              <input class="inp" name="note" placeholder="เช่น ฉบับปรับปรุงครั้งที่ 1">
            </label>
          </div>

          <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">
            <button class="btn" type="submit" id="acadSubmitBtn"><i class="fa-brands fa-google-drive"></i>ส่งเอกสารและบันทึกลง Google Drive</button>
          </div>
        </form>
      </div>` : `
      <div class="card">
        <h2><i class="fa-solid ${esc(tab.icon || 'fa-folder-open')}" style="color:var(--brand)"></i> ${esc(tab.title)} (มุมมองผู้บริหาร)</h2>
        <p class="sub">${esc(tab.description || '')} · สามารถตรวจสอบไฟล์และพิจารณาอนุมัติได้ที่ศูนย์ตรวจงาน</p>
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">
          <button class="btn sm" onclick="go('review_queue')"><i class="fa-solid fa-stamp"></i>ไปหน้าพิจารณา / ลงนามอนุมัติ</button>
          <span class="hint">โฟลเดอร์ปลายทาง: <code>${esc(folderPath)}</code></span>
        </div>
      </div>`}

      <div class="card">
        <h2>รายการเอกสารที่ส่งในหัวข้อ "${esc(tab.title)}" (${visibleSubs.length} รายการ)</h2>
        <p class="sub">${activeRole === 'teacher' ? 'แสดงเฉพาะเอกสารของท่านในภาคเรียน ' + esc(db.term) : 'แสดงเอกสารตามสิทธิ์บทบาท ' + esc(ViewsCore.roleInfo(activeRole).label)}</p>
        <div class="toolbar">
          <input class="inp grow" id="tabSearch" placeholder="ค้นหาชื่อเรื่อง รหัสวิชา หรือชื่อครูผู้ส่ง">
          <select class="inp" id="tabStFilter" style="max-width:210px">
            <option value="">ทุกสถานะ</option>
            <option value="submitted">รอ หน.กลุ่มสาระฯ</option>
            <option value="subject_passed">รอ หน.งานวิชาการ</option>
            <option value="academic_passed">รอ รอง ผอ.</option>
            <option value="deputy_passed">รอ ผอ.ลงนาม</option>
            <option value="approved">อนุมัติแล้ว</option>
            <option value="revision">ส่งกลับแก้ไข</option>
          </select>
        </div>
        <div id="tabSubList"></div>
      </div>
    `;

    const subForm = document.getElementById('acadSubForm');
    function updateDrivePreview() {
      if (!subForm) return;
      const previewEl = document.getElementById('acadFolderPreview');
      const ccVal = subForm.courseCode ? subForm.courseCode.value.trim() : '';
      const sgVal = subForm.subjectGroup ? subForm.subjectGroup.value : user.subjectGroup;
      if (previewEl) {
        previewEl.textContent = DriveService.buildFolderPath(Store.loadDB(), tab, sgVal, ccVal);
      }
      const fnEl = document.getElementById('acadFileName');
      if (fnEl && pickedFile) {
        const driveName = DriveService.buildDriveFileName({ fileName: pickedFile.name, courseCode: ccVal, userName: user.name }, tab);
        fnEl.textContent = `เลือกไฟล์แล้ว: ${pickedFile.name} (${(pickedFile.size / 1024).toFixed(0)} KB) → ชื่อไฟล์ใน Drive: ${driveName}`;
      }
    }

    const fileIn = document.getElementById('acadFileInput');
    if (fileIn) fileIn.addEventListener('change', async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      if (f.size > maxMB * 1024 * 1024) {
        Utils.toast(`ขนาดไฟล์เกินกำหนด (สูงสุด ${maxMB} MB)`);
        e.target.value = '';
        return;
      }
      pickedFile = {
        name: f.name,
        size: f.size,
        type: f.type || 'application/octet-stream',
        dataUrl: await Utils.readFileAsDataURL(f)
      };
      updateDrivePreview();
    });

    if (subForm) {
      if (subForm.courseCode) subForm.courseCode.addEventListener('input', updateDrivePreview);
      if (subForm.subjectGroup) subForm.subjectGroup.addEventListener('change', updateDrivePreview);
    }

    if (subForm) subForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = e.target;
      if (needsCourseCode && !f.courseCode.value.trim()) {
        Utils.toast('กรุณาระบุรหัสวิชา (ใช้สร้างโฟลเดอร์ย่อยและชื่อไฟล์ใน Google Drive)');
        if (f.courseCode) f.courseCode.focus();
        return;
      }
      if (!pickedFile && !f.externalLink.value.trim()) {
        Utils.toast('กรุณาเลือกไฟล์เอกสาร หรือระบุลิงก์เอกสารอย่างน้อย 1 อย่าง');
        return;
      }
      const btn = document.getElementById('acadSubmitBtn');
      btn.disabled = true;
      btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>กำลังอัปโหลดและบันทึกเข้า Google Drive...';

      const cur = Store.loadDB();
      const sub = {
        id: uid('sub'),
        term: cur.term,
        tabId: tab.id,
        tabTitle: tab.title,
        userId: user.id,
        userName: user.name,
        subjectGroup: f.subjectGroup.value,
        courseCode: f.courseCode.value.trim(),
        courseName: f.courseName.value.trim(),
        gradeLevel: f.gradeLevel.value,
        title: f.title.value.trim(),
        note: f.note.value.trim(),
        fileName: pickedFile ? pickedFile.name : 'ลิงก์เอกสารออนไลน์',
        fileSize: pickedFile ? pickedFile.size : 0,
        fileType: pickedFile ? pickedFile.type : '',
        fileDataUrl: pickedFile ? pickedFile.dataUrl : '',
        externalLink: f.externalLink.value.trim(),
        driveStatus: 'local',
        driveFileId: '',
        driveFileUrl: '',
        driveFolderPath: DriveService.buildFolderPath(cur, tab, f.subjectGroup.value, f.courseCode.value.trim()),
        status: tab.requireApproval === false ? 'approved' : 'submitted',
        submittedAt: new Date().toISOString(),
        reviews: []
      };

      // เรียกอัปโหลดขึ้น Google Drive ทันที
      const driveRes = await DriveService.uploadSubmissionFile(sub, tab, cur);
      sub.driveStatus = driveRes.driveStatus;
      sub.driveFileId = driveRes.driveFileId;
      sub.driveFileUrl = driveRes.driveFileUrl;
      sub.driveFolderPath = driveRes.driveFolderPath;

      // ส่งอีเมลแจ้งเตือนการส่งงานไปยังอีเมลองค์กรที่แอดมินลงทะเบียนไว้ให้ผู้ส่งงาน
      btn.innerHTML = '<i class="fa-solid fa-envelope fa-beat"></i>กำลังส่งอีเมลแจ้งเตือนผู้ส่งงาน...';
      const mailRes = await NotifyService.notifyEvent('submitted', sub, {
        actorName: user.name,
        actorRole: 'teacher'
      }, cur);
      sub.emailLogs = sub.emailLogs || [];
      if (mailRes && !mailRes.skipped) sub.emailLogs.push(mailRes);

      // หากซิงค์เข้า Google Drive สำเร็จแล้ว ไม่ต้องเก็บ dataUrl ขนาดใหญ่ซ้ำใน localStorage เพื่อประหยัดพื้นที่
      if (sub.driveStatus === 'synced' && sub.fileDataUrl.length > 350000) {
        sub.fileDataUrl = '';
      }

      // บันทึกแบบ Atomic (ไม่เขียนทับเอกสารของครูท่านอื่นที่ส่งพร้อมกัน)
      await Store.mutate('upsertSubmission', { submission: sub });

      Utils.okPop();
      const summaryMsg = mailRes && !mailRes.skipped
        ? `${driveRes.message} · ${mailRes.message}`
        : driveRes.message;
      Utils.toast(summaryMsg, 4500);
      renderTab({ id: tab.id });
    });

    function drawList() {
      const q = document.getElementById('tabSearch').value.trim().toLowerCase();
      const st = document.getElementById('tabStFilter').value;
      const rows = visibleSubs.slice().reverse().filter((s) => {
        if (st && s.status !== st) return false;
        if (q && !(s.title + ' ' + s.courseCode + ' ' + s.courseName + ' ' + s.userName + ' ' + s.fileName).toLowerCase().includes(q)) return false;
        return true;
      });
      const box = document.getElementById('tabSubList');
      if (!rows.length) {
        box.innerHTML = `<div class="empty"><b>ยังไม่มีรายการเอกสาร</b>อัปโหลดไฟล์จากแบบฟอร์มด้านบนเพื่อส่งเอกสารฉบับแรก</div>`;
        return;
      }
      box.innerHTML = `
        <div class="tablewrap">
          <table class="tb">
            <thead><tr><th>เอกสาร / รายวิชา</th><th>ผู้ส่ง</th><th>ไฟล์ & Google Drive</th><th>สถานะ</th><th>จัดการ</th></tr></thead>
            <tbody>
              ${rows.map((s) => `
                <tr>
                  <td>
                    <a class="lnk" href="javascript:void(0)" data-read="${esc(s.id)}"><b>${esc(s.title)}</b></a>
                    <div style="font-size:12.5px;color:var(--ink-3)">${esc(s.courseCode || '')} ${esc(s.courseName || '')} ${s.gradeLevel ? '· ' + esc(s.gradeLevel) : ''} · ${thaiDateTime(s.submittedAt)}</div>
                  </td>
                  <td>${esc(s.userName)}<div style="font-size:12px;color:var(--ink-3)">${esc(s.subjectGroup)}</div></td>
                  <td>
                    <div style="font-size:13.5px;margin-bottom:4px"><a class="lnk" href="javascript:void(0)" data-read="${esc(s.id)}">${esc(s.fileName)}</a></div>
                    ${ViewsCore.driveBadge(s)}
                  </td>
                  <td>${ViewsCore.statusBadge(s.status)}</td>
                  <td style="white-space:nowrap">
                    <button class="btn sm" data-read="${esc(s.id)}"><i class="fa-solid fa-book-open-reader"></i>เปิดอ่าน</button>
                    <button class="btn ghost sm" data-detail="${esc(s.id)}">สถานะ</button>
                    ${s.driveStatus !== 'synced' && s.fileDataUrl && DriveService.isConfigured(db, tab) ? `<button class="btn ghost sm" data-sync="${esc(s.id)}" title="ซิงค์ขึ้น Google Drive"><i class="fa-brands fa-google-drive"></i></button>` : ''}
                    ${Store.hasRole(user, 'admin')
                      ? `<button class="btn danger sm" data-del="${esc(s.id)}" title="ลบรายการ (ไม่แจ้งผู้ส่ง)" aria-label="ลบรายการ"><i class="fa-solid fa-minus"></i>ลบ</button>`
                      : (s.userId === user.id && s.status !== 'approved' ? `<button class="btn ghost sm" data-del="${esc(s.id)}" title="ลบ"><i class="fa-solid fa-trash"></i></button>` : '')}
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>`;

      box.querySelectorAll('[data-read]').forEach((b) => b.addEventListener('click', () => App.openDocumentReader(b.dataset.read)));
      box.querySelectorAll('[data-detail]').forEach((b) => b.addEventListener('click', () => openSubmissionDetailModal(b.dataset.detail)));
      box.querySelectorAll('[data-sync]').forEach((b) => b.addEventListener('click', async () => {
        const cur = Store.loadDB();
        const item = cur.submissions.find((x) => x.id === b.dataset.sync);
        if (!item) return;
        Utils.toast('กำลังซิงค์ไฟล์เข้า Google Drive...');
        const res = await DriveService.uploadSubmissionFile(item, tab, cur);
        await Store.mutate('patchSubmissionDrive', {
          id: item.id,
          driveStatus: res.driveStatus,
          driveFileId: res.driveFileId,
          driveFileUrl: res.driveFileUrl,
          driveFolderPath: res.driveFolderPath
        });
        Utils.toast(res.message);
        renderTab({ id: tab.id });
      }));
      box.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
        const isAdmin = Store.hasRole(user, 'admin');
        const target = visibleSubs.find((x) => x.id === b.dataset.del);
        const title = target ? target.title : 'รายการนี้';
        const msg = isAdmin
          ? `ยืนยันการลบเอกสาร "${title}" และลบไฟล์งานออกจาก Google Drive ใช่หรือไม่?\n(ระบบจะลบข้อมูลและไฟล์งานออกทันทีโดยไม่แจ้งเตือนผู้ส่ง)`
          : `ต้องการลบเอกสาร "${title}" และลบไฟล์งานออกจาก Google Drive ใช่หรือไม่?`;
        if (!confirm(msg)) return;
        b.disabled = true;
        await Store.mutate('deleteSubmission', { id: b.dataset.del, driveFileId: (target && target.driveFileId) || '', deleteDriveFile: true });
        Utils.toast(isAdmin ? 'ลบรายการและไฟล์งานเรียบร้อยแล้ว (ไม่ได้แจ้งเตือนผู้ส่ง)' : 'ลบรายการและไฟล์งานเรียบร้อยแล้ว');
        renderTab({ id: tab.id });
      }));
    }

    document.getElementById('tabSearch').addEventListener('input', drawList);
    document.getElementById('tabStFilter').addEventListener('change', drawList);
    drawList();
  }

  return { renderTab, openSubmissionDetailModal, renderWorkflowSteps };
})();
