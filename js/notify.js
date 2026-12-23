/**
 * ============================================================================
 * js/notify.js — ระบบส่งอีเมลแจ้งเตือนอัตโนมัติไปยังอีเมลองค์กรของผู้ส่งงาน
 * ============================================================================
 * ทำงานทุกครั้งที่มี:
 *   1. การส่งเอกสารใหม่ (submitted)
 *   2. การเปลี่ยนแปลงสถานะเอกสารทุกระดับ:
 *      - หัวหน้ากลุ่มสาระฯ ตรวจผ่าน (subject_passed)
 *      - หัวหน้างานวิชาการ ตรวจผ่าน (academic_passed)
 *      - รองผู้อำนวยการ เห็นชอบ (deputy_passed)
 *      - ผู้อำนวยการ ลงนามอนุมัติ (approved)
 *      - ส่งกลับแก้ไข (revision)
 * ใช้ที่อยู่อีเมลองค์กรล่าสุดที่แอดมินลงทะเบียนไว้ให้ผู้ส่งงานในฐานข้อมูลผู้ใช้
 */
window.NotifyService = (function () {
  const EVENT_LABELS = {
    submitted:       'ยืนยันการส่งเอกสารวิชาการเข้าสู่ระบบ',
    subject_passed:  'ผ่านการตรวจจากหัวหน้ากลุ่มสาระการเรียนรู้',
    academic_passed: 'ผ่านการตรวจจากหัวหน้างานวิชาการ',
    deputy_passed:   'รองผู้อำนวยการพิจารณาเห็นชอบแล้ว',
    approved:        'ผู้อำนวยการลงนามอนุมัติเอกสารเรียบร้อยแล้ว',
    revision:        'แจ้งส่งกลับแก้ไขเอกสารวิชาการ'
  };

  function isValidOrgEmail(email, emailCfg) {
    const clean = String(email || '').trim().toLowerCase();
    if (!clean || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) return { ok: false, reason: 'รูปแบบอีเมลไม่ถูกต้องหรือไม่พบอีเมลที่ลงทะเบียนไว้' };
    const domain = String((emailCfg && emailCfg.orgDomain) || '').trim().toLowerCase().replace(/^@/, '');
    if (emailCfg && emailCfg.strictOrgDomain && domain && !clean.endsWith('@' + domain)) {
      return { ok: false, reason: `อีเมล "${clean}" ไม่ใช่อีเมลองค์กร (@${domain})` };
    }
    return { ok: true, email: clean };
  }

  /**
   * ค้นหาอีเมลองค์กรของผู้ส่งงานจากทะเบียนผู้ใช้ที่แอดมินลงทะเบียนไว้
   */
  function resolveRecipient(submission, db) {
    const data = db || Store.loadDB();
    const owner = (data.users || []).find((u) => u.id === submission.userId);
    const email = owner ? String(owner.email || '').trim() : '';
    const name = owner ? owner.name : (submission.userName || '');
    return { email, name, owner };
  }

  function statusLabel(st) {
    return EVENT_LABELS[st] || st;
  }

  /**
   * ส่งคำขอแจ้งเตือนอีเมลไปยัง Google Apps Script (MailApp)
   */
  async function notifyEvent(eventType, submission, opts, db) {
    const data = db || Store.loadDB();
    const emailCfg = Object.assign({}, APP_CONFIG.defaultEmail, data.email || {});
    const driveCfg = data.drive || {};

    if (!emailCfg.enabled) {
      return { ok: false, skipped: true, status: 'disabled', message: 'ปิดการแจ้งเตือนทางอีเมลไว้' };
    }
    if (eventType === 'submitted' && !emailCfg.notifyOnSubmit) {
      return { ok: false, skipped: true, status: 'disabled', message: 'ปิดการแจ้งเตือนเมื่อส่งงานไว้' };
    }
    if (eventType !== 'submitted' && !emailCfg.notifyOnStatusChange) {
      return { ok: false, skipped: true, status: 'disabled', message: 'ปิดการแจ้งเตือนเมื่อสถานะเปลี่ยนไว้' };
    }

    const recipient = resolveRecipient(submission, data);
    const check = isValidOrgEmail(recipient.email, emailCfg);
    if (!check.ok) {
      return {
        ok: false,
        status: 'invalid_email',
        toEmail: recipient.email,
        eventType,
        at: new Date().toISOString(),
        message: 'ไม่ได้ส่งอีเมลแจ้งเตือน: ' + check.reason
      };
    }

    const actorName = (opts && opts.actorName) || submission.userName || '';
    const actorRoleLabel = (opts && opts.actorRole) ? ViewsCore.roleInfo(opts.actorRole).label : '';
    const comment = (opts && opts.comment) || '';

    const payload = {
      action: 'sendNotificationEmail',
      toEmail: check.email,
      recipientName: recipient.name,
      senderName: emailCfg.senderName || `${data.school.department} ${data.school.name}`,
      schoolName: data.school.name,
      department: data.school.department,
      footerText: data.school.footerText || APP_CONFIG.school.footerText,
      eventType,
      eventLabel: statusLabel(eventType),
      actorName,
      actorRoleLabel,
      comment,
      submission: {
        id: submission.id,
        term: submission.term,
        tabTitle: submission.tabTitle,
        title: submission.title,
        courseCode: submission.courseCode || '',
        courseName: submission.courseName || '',
        gradeLevel: submission.gradeLevel || '',
        subjectGroup: submission.subjectGroup || '',
        fileName: submission.fileName || '',
        driveFileUrl: submission.driveFileUrl || '',
        driveFolderPath: submission.driveFolderPath || '',
        status: submission.status
      }
    };

    const logBase = {
      eventType,
      eventLabel: statusLabel(eventType),
      toEmail: check.email,
      actorName,
      at: new Date().toISOString()
    };

    // โหมด 1: รันภายใน Google Apps Script Web App โดยตรง
    if (Store.isGAS()) {
      return new Promise((resolve) => {
        window.google.script.run
          .withSuccessHandler((res) => {
            if (res && res.ok) {
              resolve(Object.assign({}, logBase, { ok: true, status: 'sent', message: `ส่งอีเมลแจ้งเตือนไปยัง ${check.email} แล้ว` }));
            } else {
              resolve(Object.assign({}, logBase, { ok: false, status: 'error', message: (res && res.error) || 'ส่งอีเมลไม่สำเร็จ' }));
            }
          })
          .withFailureHandler((err) => {
            resolve(Object.assign({}, logBase, { ok: false, status: 'error', message: (err && err.message) || 'เชื่อมต่อระบบส่งอีเมลไม่สำเร็จ' }));
          })
          .apiSendEmailNotification(payload);
      });
    }

    // โหมด 2: เชื่อมต่อผ่าน GAS Web App URL ที่แอดมินตั้งค่าไว้
    if (driveCfg.gasWebAppUrl) {
      try {
        const resp = await fetch(driveCfg.gasWebAppUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify(payload)
        });
        const res = await resp.json();
        if (res && res.ok) {
          return Object.assign({}, logBase, { ok: true, status: 'sent', message: `ส่งอีเมลแจ้งเตือนไปยัง ${check.email} แล้ว` });
        }
        return Object.assign({}, logBase, { ok: false, status: 'error', message: (res && res.error) || 'ส่งอีเมลไม่สำเร็จ' });
      } catch (err) {
        return Object.assign({}, logBase, { ok: false, status: 'error', message: 'ส่งอีเมลไม่สำเร็จ: ' + err.message });
      }
    }

    // โหมด 3: ยังไม่ได้ Deploy บน Google Apps Script / ยังไม่ได้ใส่ Web App URL
    return Object.assign({}, logBase, {
      ok: false,
      status: 'pending_gas',
      message: `เตรียมแจ้งเตือนไปยัง ${check.email} แล้ว (ระบบจะส่งอีเมลจริงอัตโนมัติเมื่อเปิดใช้งานผ่าน Google Apps Script หรือตั้งค่า Web App URL)`
    });
  }

  /**
   * ส่งรหัสผ่านใหม่ไปยังอีเมลของผู้ใช้เมื่อผู้ใช้เปลี่ยนหรือรีเซ็ตรหัสผ่าน
   */
  async function sendPasswordChangedEmail(user, newPassword, db, opts) {
    const data = db || Store.loadDB();
    const emailCfg = Object.assign({}, APP_CONFIG.defaultEmail, data.email || {});
    const driveCfg = data.drive || {};
    const toEmail = String((user && user.email) || '').trim();

    if (!toEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(toEmail)) {
      return { ok: false, status: 'no_email', message: 'ยังไม่ได้ระบุอีเมลในข้อมูลส่วนตัว จึงไม่ได้ส่งรหัสผ่านทางอีเมล' };
    }

    const payload = {
      action: 'sendPasswordEmail',
      userId: (user && user.id) || '',
      toEmail,
      recipientName: (user && user.name) || '',
      newPassword: String(newPassword || ''),
      isReset: !!(opts && opts.isReset),
      senderName: emailCfg.senderName || `${data.school.department} ${data.school.name}`,
      schoolName: data.school.name,
      department: data.school.department,
      footerText: data.school.footerText || APP_CONFIG.school.footerText
    };

    if (Store.isGAS()) {
      return new Promise((resolve) => {
        window.google.script.run
          .withSuccessHandler((res) => {
            if (res && res.ok) resolve({ ok: true, toEmail, message: res.message || `ส่งรหัสผ่านใหม่ไปยัง ${toEmail} แล้ว` });
            else resolve({ ok: false, toEmail, message: (res && res.error) || 'ส่งอีเมลแจ้งรหัสผ่านไม่สำเร็จ' });
          })
          .withFailureHandler((err) => resolve({ ok: false, toEmail, message: (err && err.message) || 'เชื่อมต่อระบบส่งอีเมลไม่สำเร็จ' }))
          .apiSendPasswordEmail(payload);
      });
    }

    const gasUrl = String((driveCfg && driveCfg.gasWebAppUrl) || (APP_CONFIG.defaultDrive && APP_CONFIG.defaultDrive.gasWebAppUrl) || '').trim();
    if (!gasUrl) {
      return { ok: false, toEmail, message: 'ยังไม่ได้ตั้งค่า GAS Web App URL สำหรับส่งอีเมล' };
    }

    try {
      const resp = await fetch(gasUrl, {
        method: 'POST',
        mode: 'cors',
        redirect: 'follow',
        credentials: 'omit',
        cache: 'no-store',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload)
      });
      const res = await resp.json();
      if (res && res.ok) {
        return { ok: true, toEmail, message: res.message || `ส่งรหัสผ่านใหม่ไปยัง ${toEmail} แล้ว` };
      }
      return { ok: false, toEmail, message: (res && res.error) || 'ส่งอีเมลแจ้งรหัสผ่านไม่สำเร็จ' };
    } catch (err) {
      return { ok: false, toEmail, message: 'ส่งอีเมลไม่สำเร็จ: ' + err.message };
    }
  }

  /**
   * ทดสอบส่งอีเมลจากหน้าตั้งค่าแอดมิน
   */
  async function sendTestEmail(toEmail, db) {
    const data = db || Store.loadDB();
    const emailCfg = Object.assign({}, APP_CONFIG.defaultEmail, data.email || {});
    const check = isValidOrgEmail(toEmail, emailCfg);
    if (!check.ok) return { ok: false, message: check.reason };

    const payload = {
      action: 'testEmail',
      toEmail: check.email,
      senderName: emailCfg.senderName || `${data.school.department} ${data.school.name}`,
      schoolName: data.school.name,
      department: data.school.department,
      footerText: data.school.footerText || APP_CONFIG.school.footerText
    };

    if (Store.isGAS()) {
      return new Promise((resolve) => {
        window.google.script.run
          .withSuccessHandler((res) => resolve(res || { ok: true, message: 'ส่งอีเมลทดสอบแล้ว' }))
          .withFailureHandler((err) => resolve({ ok: false, message: err.message }))
          .apiTestEmail(payload);
      });
    }

    const gasUrl = data.drive && data.drive.gasWebAppUrl;
    if (!gasUrl) {
      return { ok: false, message: `ตรวจสอบอีเมลองค์กรผ่านแล้ว (${check.email}) แต่ยังไม่ได้ใส่ GAS Web App URL สำหรับส่งอีเมลจริง` };
    }
    try {
      const resp = await fetch(gasUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload)
      });
      return await resp.json();
    } catch (err) {
      return { ok: false, message: 'ส่งอีเมลทดสอบไม่สำเร็จ: ' + err.message };
    }
  }

  return { isValidOrgEmail, resolveRecipient, statusLabel, notifyEvent, sendPasswordChangedEmail, sendTestEmail };
})();
