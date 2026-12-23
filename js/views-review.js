/**
 * ============================================================================
 * js/views-review.js — ศูนย์ตรวจและอนุมัติเอกสารวิชาการ 4 ระดับ + รายงานสรุป A4
 * ============================================================================
 * ลำดับสิทธิ์ตรวจพิจารณา:
 *   1. หัวหน้ากลุ่มสาระการเรียนรู้ (head_subject) -> ตรวจเฉพาะกลุ่มสาระฯ ของตนเอง
 *   2. หัวหน้างานวิชาการ (head_academic)         -> ตรวจกลั่นกรองทั้งโรงเรียน
 *   3. รองผู้อำนวยการ (deputy)                   -> พิจารณาเสนอผู้อำนวยการ
 *   4. ผู้อำนวยการ (director)                    -> ลงนามอนุมัติขั้นสุดท้าย
 */
window.ViewsReview = (function () {
  const { esc, thaiDateTime, thaiDateFull } = Utils;

  function canActOn(role, sub, user) {
    if (role === 'head_subject') return sub.subjectGroup === user.subjectGroup && (sub.status === 'submitted' || sub.status === 'revision');
    if (role === 'head_academic') return sub.status === 'subject_passed' || sub.status === 'submitted';
    if (role === 'deputy') return sub.status === 'academic_passed';
    if (role === 'director') return sub.status === 'deputy_passed';
    if (role === 'admin') return sub.status !== 'approved';
    return false;
  }

  function nextStatusFor(role) {
    const map = {
      head_subject:  'subject_passed',
      head_academic: 'academic_passed',
      deputy:        'deputy_passed',
      director:      'approved',
      admin:         'approved'
    };
    return map[role] || 'approved';
  }

  function actionLabelFor(role) {
    const map = {
      head_subject:  'ตรวจผ่าน (ส่งต่อ หน.วิชาการ)',
      head_academic: 'ตรวจผ่าน (เสนอ รอง ผอ.)',
      deputy:        'เห็นชอบ (เสนอ ผอ.อนุมัติ)',
      director:      'ลงนามอนุมัติ',
      admin:         'อนุมัติรายการ'
    };
    return map[role] || 'อนุมัติ';
  }

  function renderReviewQueue() {
    const db = Store.loadDB();
    const user = Store.getCurrentUser(db);
    const activeRole = Store.getActiveRole(db);

    if (activeRole === 'teacher') {
      const el = ViewsCore.renderShell('dash', 'ไม่มีสิทธิ์เข้าถึง');
      el.innerHTML = `<div class="card"><div class="empty"><b>หน้านี้สำหรับผู้ตรวจและผู้บริหารเท่านั้น</b>หากท่านมีสิทธิ์มากกว่าครู สามารถสลับบทบาทได้ที่มุมขวาบน</div></div>`;
      return;
    }

    const roleObj = ViewsCore.roleInfo(activeRole);
    const el = ViewsCore.renderShell('review_queue', 'ตรวจและอนุมัติเอกสารวิชาการ');
    const termSubs = db.submissions.filter((s) => s.term === db.term);
    const scoped = activeRole === 'head_subject'
      ? termSubs.filter((s) => s.subjectGroup === user.subjectGroup)
      : termSubs;

    const pendingCount = scoped.filter((s) => canActOn(activeRole, s, user)).length;
    const tabs = Store.getEnabledTabs(db);

    el.innerHTML = `
      <div class="card">
        <h2>ศูนย์ตรวจและอนุมัติเอกสารวิชาการ · ${esc(roleObj.label)}</h2>
        <p class="sub">
          ${activeRole === 'head_subject'
            ? 'ขอบเขตสิทธิ์: ตรวจเอกสารของครูในกลุ่มสาระการเรียนรู้ <b>' + esc(user.subjectGroup) + '</b>'
            : 'ขอบเขตสิทธิ์: ตรวจและติดตามเอกสารวิชาการทุกกลุ่มสาระการเรียนรู้ทั้งโรงเรียน'}
        </p>

        <div class="stat-row" style="margin-bottom:16px">
          <div class="stat t-warn"><span class="si"><i class="fa-solid fa-hourglass-half"></i></span><div class="k">รอพิจารณาด่วน</div><div class="v">${pendingCount}</div><div class="m">ในขั้นของ ${esc(roleObj.short)}</div></div>
          <div class="stat t-blue"><span class="si"><i class="fa-solid fa-files"></i></span><div class="k">เอกสารในขอบเขต</div><div class="v">${scoped.length}</div><div class="m">ภาคเรียน ${esc(db.term)}</div></div>
          <div class="stat t-ok"><span class="si"><i class="fa-solid fa-circle-check"></i></span><div class="k">อนุมัติครบแล้ว</div><div class="v">${scoped.filter((s) => s.status === 'approved').length}</div><div class="m">ผ่านทุกขั้นตอน</div></div>
        </div>

        <div class="toolbar">
          <input class="inp grow" id="rvQ" placeholder="ค้นหาชื่อครู ชื่อเอกสาร รหัสวิชา">
          <select class="inp" id="rvTab" style="max-width:220px">
            <option value="">ทุกหัวข้อวิชาการ</option>
            ${tabs.map((t) => `<option value="${esc(t.id)}">${esc(t.title)}</option>`).join('')}
          </select>
          ${activeRole !== 'head_subject' ? `
            <select class="inp" id="rvGrp" style="max-width:220px">
              <option value="">ทุกกลุ่มสาระฯ</option>
              ${APP_CONFIG.subjectGroups.map((g) => `<option>${esc(g)}</option>`).join('')}
            </select>` : ''}
          <label class="radio-chip"><input type="checkbox" id="rvOnlyMine">เฉพาะรอฉันตรวจ</label>
        </div>
        <div id="rvTbl"></div>
      </div>
    `;

    function draw() {
      const q = document.getElementById('rvQ').value.trim().toLowerCase();
      const tabId = document.getElementById('rvTab').value;
      const grpEl = document.getElementById('rvGrp');
      const grp = grpEl ? grpEl.value : '';
      const onlyMine = document.getElementById('rvOnlyMine').checked;

      const rows = scoped.slice().reverse().filter((s) => {
        if (onlyMine && !canActOn(activeRole, s, user)) return false;
        if (tabId && s.tabId !== tabId) return false;
        if (grp && s.subjectGroup !== grp) return false;
        if (q && !(s.title + ' ' + s.userName + ' ' + s.courseCode + ' ' + s.tabTitle).toLowerCase().includes(q)) return false;
        return true;
      });

      const box = document.getElementById('rvTbl');
      if (!rows.length) {
        box.innerHTML = `<div class="empty"><b>ไม่มีรายการเอกสารตามเงื่อนไขที่เลือก</b></div>`;
        return;
      }

      box.innerHTML = `
        <div class="tablewrap">
          <table class="tb">
            <thead><tr><th>เอกสาร / หัวข้อ</th><th>ผู้ส่ง / กลุ่มสาระฯ</th><th>Drive</th><th>สถานะ</th><th>การพิจารณา</th></tr></thead>
            <tbody>
              ${rows.map((s) => {
                const actionable = canActOn(activeRole, s, user);
                return `
                  <tr>
                    <td>
                      <a class="lnk" href="javascript:void(0)" data-read="${esc(s.id)}"><b>${esc(s.title)}</b></a>
                      <div style="font-size:12.5px;color:var(--ink-3)">${esc(s.tabTitle)} · ${esc(s.courseCode || '')} ${esc(s.gradeLevel || '')} · ${thaiDateTime(s.submittedAt)}</div>
                    </td>
                    <td>${esc(s.userName)}<div style="font-size:12px;color:var(--ink-3)">${esc(s.subjectGroup)}</div></td>
                    <td>${ViewsCore.driveBadge(s)}</td>
                    <td>${ViewsCore.statusBadge(s.status)}</td>
                    <td style="white-space:nowrap">
                      <button class="btn ghost sm" data-read="${esc(s.id)}"><i class="fa-solid fa-book-open-reader"></i>เปิดอ่าน</button>
                      ${actionable ? `<button class="btn sm" data-act="${esc(s.id)}">${esc(actionLabelFor(activeRole))}</button>` : ''}
                      ${Store.hasRole(user, 'admin') ? `<button class="btn danger sm" data-del="${esc(s.id)}" title="ลบรายการ (ไม่แจ้งผู้ส่ง)" aria-label="ลบรายการ"><i class="fa-solid fa-minus"></i>ลบ</button>` : ''}
                    </td>
                  </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>`;

      box.querySelectorAll('[data-read]').forEach((b) => b.addEventListener('click', () => App.openDocumentReader(b.dataset.read)));
      box.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => openReviewModal(b.dataset.act)));
      box.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
        const target = scoped.find((x) => x.id === b.dataset.del);
        const title = target ? target.title : 'รายการนี้';
        if (!confirm(`ยืนยันการลบเอกสาร "${title}" และลบไฟล์งานออกจาก Google Drive ใช่หรือไม่?\n(ระบบจะลบข้อมูลและไฟล์งานออกทันทีโดยไม่แจ้งเตือนผู้ส่ง)`)) return;
        b.disabled = true;
        await Store.mutate('deleteSubmission', { id: b.dataset.del, driveFileId: (target && target.driveFileId) || '', deleteDriveFile: true });
        Utils.toast('ลบรายการและไฟล์งานเรียบร้อยแล้ว (ไม่ได้แจ้งเตือนผู้ส่ง)');
        renderReviewQueue();
      }));
    }

    function openReviewModal(subId) {
      const cur = Store.loadDB();
      const sub = cur.submissions.find((x) => x.id === subId);
      if (!sub) return;
      const isDirector = activeRole === 'director';

      Utils.openModal(`
        <h2 style="margin:0 0 4px">พิจารณาเอกสารวิชาการ (${esc(roleObj.label)})</h2>
        <p style="margin:0 0 10px;color:var(--ink-3);font-size:14px">${esc(sub.title)} · โดย ${esc(sub.userName)}</p>
        <div style="margin-bottom:10px">
          <button type="button" class="btn ghost sm" onclick="App.openDocumentReader('${esc(sub.id)}')"><i class="fa-solid fa-book-open-reader"></i>เปิดอ่านเอกสารฉบับนี้ก่อนพิจารณา</button>
        </div>
        ${ViewsAcademic.renderWorkflowSteps(sub)}
        <form id="rvActForm" style="margin-top:12px">
          <label class="fld"><span class="lb">ผลการพิจารณา</span>
            <div class="radios">
              <label class="radio-chip"><input type="radio" name="decision" value="pass" checked>${esc(actionLabelFor(activeRole))}</label>
              <label class="radio-chip"><input type="radio" name="decision" value="revision">ส่งกลับให้ครูแก้ไข</label>
            </div>
          </label>
          <label class="fld"><span class="lb">ข้อเสนอแนะ / ความเห็น</span>
            <textarea class="inp" name="comment" placeholder="ระบุความเห็นเพิ่มเติม (ถ้ามี)">ตรวจสอบเรียบร้อย เห็นชอบตามเสนอ</textarea>
          </label>
          ${isDirector ? `
            <label class="fld"><span class="lb">ลายเซ็นผู้อำนวยการ</span>
              <canvas class="sig-pad" id="rvDirSig" width="540" height="130"></canvas>
            </label>` : ''}
          <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px">
            <button type="button" class="btn ghost sm" onclick="Utils.closeModal()">ยกเลิก</button>
            <button type="submit" class="btn sm"><i class="fa-solid fa-check"></i>บันทึกผลพิจารณา</button>
          </div>
        </form>
      `);

      const pad = isDirector ? Utils.initSigPad(document.getElementById('rvDirSig'), { initialDataUrl: user.signature }) : null;
      document.getElementById('rvActForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const dec = e.target.querySelector('input[name="decision"]:checked').value;
        const comment = e.target.comment.value.trim();
        const submitBtn = e.target.querySelector('button[type="submit"]');
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>กำลังบันทึกและส่งอีเมลแจ้งเตือน...';
        }

        const fresh = Store.loadDB();
        const target = fresh.submissions.find((x) => x.id === subId);
        if (!target) return;
        const reviewObj = {
          role: activeRole,
          by: user.name,
          action: dec === 'revision' ? 'revision' : (activeRole === 'director' ? 'approve' : 'pass'),
          comment,
          signature: pad ? pad.toDataURL() : '',
          at: new Date().toISOString()
        };
        const nextStatus = dec === 'revision' ? 'revision' : nextStatusFor(activeRole);
        const previewTarget = Object.assign({}, target, { status: nextStatus });

        // ส่งอีเมลแจ้งเตือนการเปลี่ยนแปลงสถานะไปยังอีเมลองค์กรของผู้ส่งงานทุกครั้ง
        const mailRes = await NotifyService.notifyEvent(nextStatus, previewTarget, {
          actorName: user.name,
          actorRole: activeRole,
          comment
        }, fresh);
        const emailLog = (mailRes && !mailRes.skipped) ? mailRes : null;

        // บันทึกผลตรวจแบบ Atomic (ไม่เขียนทับผลตรวจของหัวหน้ากลุ่มสาระฯ หรือผู้บริหารท่านอื่น)
        await Store.mutate('reviewSubmission', {
          id: subId,
          status: nextStatus,
          review: reviewObj,
          emailLog
        });
        Utils.closeModal();
        Utils.okPop();
        Utils.toast(mailRes && !mailRes.skipped
          ? `บันทึกผลพิจารณาแล้ว · ${mailRes.message}`
          : 'บันทึกผลการพิจารณาเรียบร้อยแล้ว', 4200);
        renderReviewQueue();
      });
    }

    document.getElementById('rvQ').addEventListener('input', draw);
    document.getElementById('rvTab').addEventListener('change', draw);
    const grpEl = document.getElementById('rvGrp');
    if (grpEl) grpEl.addEventListener('change', draw);
    document.getElementById('rvOnlyMine').addEventListener('change', draw);
    draw();
  }

  /**
   * รายงานสรุปการส่งเอกสารวิชาการทั้งโรงเรียน + เอกสารสรุป A4 พร้อมพิมพ์
   */
  function renderSchoolReport() {
    const db = Store.loadDB();
    const user = Store.getCurrentUser(db);
    const activeRole = Store.getActiveRole(db);
    const el = ViewsCore.renderShell('school_report', 'รายงานสรุปงานวิชาการทั้งโรงเรียน');
    const tabs = Store.getEnabledTabs(db);
    const termSubs = db.submissions.filter((s) => s.term === db.term);
    const teachersOnly = Store.getTeachersOnly(db);
    const scopedUsers = activeRole === 'head_subject'
      ? teachersOnly.filter((u) => u.subjectGroup === user.subjectGroup)
      : teachersOnly;

    const byTab = tabs.map((t) => {
      const subs = termSubs.filter((s) => s.tabId === t.id);
      const uniqueUsers = new Set(subs.map((s) => s.userId)).size;
      const pct = teachersOnly.length ? Math.round((uniqueUsers / teachersOnly.length) * 100) : 0;
      return { tab: t, total: subs.length, uniqueUsers, pct, approved: subs.filter((s) => s.status === 'approved').length };
    });

    el.innerHTML = `
      <div class="printbar no-print">
        <button class="btn" onclick="printDoc()"><i class="fa-solid fa-print"></i>พิมพ์รายงานสรุป / บันทึกเป็น PDF</button>
        <span class="fitbar"><i class="fa-regular fa-file-lines"></i> รูปแบบเอกสารราชการขนาด A4</span>
      </div>

      <div class="card no-print">
        <h2>ความคืบหน้าการส่งเอกสารแยกตามหัวข้อวิชาการ</h2>
        <p class="sub">ภาคเรียน ${esc(db.term)} · ครูผู้สอนทั้งหมด ${teachersOnly.length} คน (ไม่รวมผู้บริหารสถานศึกษา)</p>
        ${byTab.map((b) => `
          <div style="margin-bottom:12px">
            <div style="display:flex;justify-content:space-between;font-size:15px;margin-bottom:4px">
              <span><b>${esc(b.tab.title)}</b> (${b.total} ฉบับ · อนุมัติแล้ว ${b.approved})</span>
              <b>${b.uniqueUsers}/${teachersOnly.length} คน (${b.pct}%)</b>
            </div>
            <div class="bar"><i style="width:${b.pct}%"></i></div>
          </div>
        `).join('')}
      </div>

      <div style="height:16px" class="no-print"></div>

      <div class="sheet" data-a4="1">
        <div class="ctr"><img class="logo" src="${esc(db.school.crestUrl)}" alt="ตราโรงเรียน" onerror="this.style.display='none'"></div>
        <div class="doc-title">รายงานสรุปการส่งเอกสารกลุ่มบริหารงานวิชาการ</div>
        <div class="doc-sub">${esc(db.school.name)} · ${esc(db.school.affiliation)}<br>ภาคเรียนที่ ${esc(db.term)} · ข้อมูล ณ วันที่ ${thaiDateFull(Utils.toISODate(new Date()))}</div>

        <table class="grid" style="margin-bottom:12px">
          <thead><tr><th style="width:7%">ที่</th><th>หัวข้อเอกสารวิชาการ</th><th style="width:15%">ส่งแล้ว (คน)</th><th style="width:15%">จำนวนไฟล์</th><th style="width:15%">อนุมัติแล้ว</th></tr></thead>
          <tbody>
            ${byTab.map((b, i) => `
              <tr>
                <td class="ctr">${i + 1}</td>
                <td>${esc(b.tab.title)}</td>
                <td class="ctr">${b.uniqueUsers} / ${teachersOnly.length}</td>
                <td class="ctr">${b.total}</td>
                <td class="ctr">${b.approved}</td>
              </tr>`).join('')}
          </tbody>
        </table>

        <table class="grid">
          <thead><tr><th style="width:7%">ที่</th><th>ชื่อ-สกุล ครูผู้สอน</th><th style="width:26%">กลุ่มสาระการเรียนรู้</th><th style="width:14%">ส่งแล้ว</th><th style="width:14%">อนุมัติแล้ว</th></tr></thead>
          <tbody>
            ${scopedUsers.map((u, i) => {
              const us = termSubs.filter((s) => s.userId === u.id);
              return `
                <tr>
                  <td class="ctr">${i + 1}</td>
                  <td>${esc(u.name)}</td>
                  <td>${esc(u.subjectGroup)}</td>
                  <td class="ctr">${us.length} ฉบับ</td>
                  <td class="ctr">${us.filter((s) => s.status === 'approved').length} ฉบับ</td>
                </tr>`;
            }).join('')}
          </tbody>
        </table>

        <div class="twocol">
          <div class="col ctr">
            <div>ลงชื่อ<span class="sigline"></span>ผู้รายงาน</div>
            <div>( ${esc(db.school.academicHeadName || user.name)} )</div>
            <div>หัวหน้างานวิชาการ</div>
          </div>
          <div class="col ctr">
            <div>ลงชื่อ<span class="sigline"></span>ผู้อนุมัติ</div>
            <div>( ${esc(db.school.directorName)} )</div>
            <div>${esc(db.school.directorTitle)}</div>
          </div>
        </div>
      </div>
    `;
  }

  return { renderReviewQueue, renderSchoolReport };
})();
