/**
 * ============================================================================
 * js/drive.js — โมดูลอัปโหลดและซิงค์ไฟล์เอกสารทุกหัวข้อเข้า Google Drive
 * ============================================================================
 * รองรับการทำงาน 3 โหมดอัตโนมัติ:
 * 1. รันบน Google Apps Script (พบ google.script.run) -> เรียก apiUploadAcademicFile() โดยตรง
 * 2. รันแบบเว็บแยก + ตั้งค่า GAS Web App URL ในหน้าตั้งค่า -> ส่งไฟล์ผ่าน fetch POST ไปยัง doPost()
 * 3. โหมดทดสอบ/ออฟไลน์ (ยังไม่ตั้งค่า Folder ID หรือ URL) -> เก็บไฟล์ไว้ในเครื่องพร้อมระบุโฟลเดอร์ปลายทาง
 *    และสามารถกดปุ่ม "ซิงค์ขึ้น Google Drive" ย้อนหลังได้ทันทีเมื่อตั้งค่าเรียบร้อย
 */
window.DriveService = (function () {
  /**
   * แยก Folder ID ออกจาก URL Google Drive อัตโนมัติ (วางได้ทั้งลิงก์เต็มและ ID)
   */
  function extractFolderId(input) {
    const s = String(input || '').trim();
    if (!s) return '';
    const m1 = s.match(/\/folders\/([a-zA-Z0-9_-]{10,})/);
    if (m1) return m1[1];
    const m2 = s.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
    if (m2) return m2[1];
    return s;
  }

  const COURSE_FOLDER_TAB_IDS = new Set([
    'tab_lesson_plan',
    'tab_syllabus',
    'tab_media',
    'tab_grade_report',
    'tab_exam',
    'tab_supervision'
  ]);

  const COURSE_FOLDER_SUBFOLDERS = new Set([
    '01_แผนการจัดการเรียนรู้',
    '02_โครงการสอนและโครงสร้างรายวิชา',
    '03_สื่อนวัตกรรมและเทคโนโลยีการสอน',
    '04_แบบรายงานผลการเรียน_ปพ5',
    '05_ข้อสอบและตารางวิเคราะห์ข้อสอบ',
    '07_บันทึกหลังสอนและนิเทศการสอน'
  ]);

  function usesCourseCodeFolder(tab) {
    if (!tab) return false;
    if (tab.useCourseCodeFolder === true) return true;
    if (tab.useCourseCodeFolder === false) return false;
    const id = String(tab.id || '').trim();
    const sub = String(tab.driveSubfolder || '').trim();
    return COURSE_FOLDER_TAB_IDS.has(id) || COURSE_FOLDER_SUBFOLDERS.has(sub);
  }

  function sanitizeSegment(str) {
    return String(str || '').trim().replace(/[\\/:*?"<>|]/g, '_').replace(/\s+/g, '');
  }

  function buildDriveFileName(submission, tab) {
    const origName = String((submission && submission.fileName) || 'academic_document.pdf').trim();
    if (usesCourseCodeFolder(tab)) {
      const cc = sanitizeSegment(submission && submission.courseCode);
      if (cc) {
        if (origName.toLowerCase().startsWith(cc.toLowerCase() + '_')) return origName;
        return `${cc}_${origName}`;
      }
    }
    const userPrefix = String((submission && submission.userName) || '').trim().replace(/\s+/g, '_');
    return userPrefix ? `${userPrefix}_${origName}` : origName;
  }

  /**
   * สร้างเส้นทางโฟลเดอร์ปลายทางตามที่แอดมินตั้งค่าไว้
   * เช่น: เอกสารกลุ่มบริหารงานวิชาการ_SSWK/ภาคเรียน_2_2569/01_แผนการจัดการเรียนรู้/วิทยาศาสตร์และเทคโนโลยี/ว32101
   */
  function buildFolderPath(db, tab, subjectGroup, courseCode) {
    const d = db.drive || {};
    const parts = [d.rootFolderName || 'เอกสารกลุ่มบริหารงานวิชาการ'];
    if (d.autoSubfolderByTerm) parts.push('ภาคเรียน_' + String(db.term || '').replace('/', '_'));
    if (d.autoSubfolderByTab && tab) parts.push(tab.driveSubfolder || tab.title);
    if (d.autoSubfolderBySubject && subjectGroup) parts.push(subjectGroup);
    if (usesCourseCodeFolder(tab)) {
      const cc = sanitizeSegment(courseCode);
      parts.push(cc || '<รหัสวิชา>');
    }
    return parts.filter(Boolean).join('/');
  }

  function buildSubfoldersArray(db, tab, subjectGroup, courseCode) {
    const d = db.drive || {};
    const parts = [];
    if (d.autoSubfolderByTerm) parts.push('ภาคเรียน_' + String(db.term || '').replace('/', '_'));
    if (d.autoSubfolderByTab && tab) parts.push(tab.driveSubfolder || tab.title);
    if (d.autoSubfolderBySubject && subjectGroup) parts.push(subjectGroup);
    if (usesCourseCodeFolder(tab)) {
      const cc = sanitizeSegment(courseCode);
      parts.push(cc || 'ไม่ระบุรหัสวิชา');
    }
    return parts.filter(Boolean);
  }

  function isConfigured(db, tab) {
    const folderId = extractFolderId((tab && tab.driveFolderId) || (db.drive && db.drive.rootFolderId));
    if (Store.isGAS()) return !!folderId;
    return !!(folderId && db.drive && db.drive.gasWebAppUrl);
  }

  /**
   * อัปโหลดไฟล์จริงไปยัง Google Drive ตามที่ตั้งค่าไว้
   */
  async function uploadSubmissionFile(submission, tab, db) {
    const data = db || Store.loadDB();
    const driveCfg = data.drive || {};
    const targetFolderId = extractFolderId((tab && tab.driveFolderId) || driveCfg.rootFolderId);
    const folderPath = buildFolderPath(data, tab, submission.subjectGroup, submission.courseCode);
    let subfolders;
    if (tab && tab.driveFolderId) {
      subfolders = [];
      if (driveCfg.autoSubfolderBySubject && submission.subjectGroup) subfolders.push(submission.subjectGroup);
      if (usesCourseCodeFolder(tab)) subfolders.push(sanitizeSegment(submission.courseCode) || 'ไม่ระบุรหัสวิชา');
    } else {
      subfolders = buildSubfoldersArray(data, tab, submission.subjectGroup, submission.courseCode);
    }

    if (!submission.fileDataUrl) {
      return {
        driveStatus: 'local',
        driveFileId: '',
        driveFileUrl: '',
        driveFolderPath: folderPath,
        message: 'ยังไม่มีข้อมูลไบนารีไฟล์สำหรับส่งขึ้น Google Drive'
      };
    }

    const payload = {
      action: 'uploadAcademicFile',
      rootFolderId: targetFolderId,
      subfolders,
      fileName: buildDriveFileName(submission, tab),
      mimeType: submission.fileType || 'application/octet-stream',
      dataUrl: submission.fileDataUrl,
      metadata: {
        id: submission.id,
        term: submission.term,
        tabId: submission.tabId,
        tabTitle: submission.tabTitle,
        userId: submission.userId,
        userName: submission.userName,
        subjectGroup: submission.subjectGroup,
        courseCode: submission.courseCode,
        courseName: submission.courseName,
        gradeLevel: submission.gradeLevel,
        title: submission.title
      }
    };

    // โหมด 1: ทำงานภายใน Google Apps Script Web App โดยตรง
    if (Store.isGAS() && targetFolderId) {
      return new Promise((resolve) => {
        window.google.script.run
          .withSuccessHandler((res) => {
            if (res && res.ok) {
              resolve({
                driveStatus: 'synced',
                driveFileId: res.driveFileId || '',
                driveFileUrl: res.driveFileUrl || '',
                driveFolderPath: res.folderPath || folderPath,
                message: 'อัปโหลดเข้า Google Drive เรียบร้อยแล้ว'
              });
            } else {
              resolve({
                driveStatus: 'error',
                driveFileId: '',
                driveFileUrl: '',
                driveFolderPath: folderPath,
                message: (res && res.error) || 'อัปโหลดไม่สำเร็จ'
              });
            }
          })
          .withFailureHandler((err) => {
            resolve({
              driveStatus: 'error',
              driveFileId: '',
              driveFileUrl: '',
              driveFolderPath: folderPath,
              message: err && err.message ? err.message : 'เชื่อมต่อ Apps Script ไม่สำเร็จ'
            });
          })
          .apiUploadAcademicFile(payload);
      });
    }

    // โหมด 2: ทำงานแบบเว็บแยก และแอดมินตั้งค่า GAS Web App URL + Folder ID ไว้แล้ว
    if (driveCfg.gasWebAppUrl && targetFolderId) {
      try {
        const resp = await fetch(driveCfg.gasWebAppUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify(payload)
        });
        const res = await resp.json();
        if (res && res.ok) {
          return {
            driveStatus: 'synced',
            driveFileId: res.driveFileId || '',
            driveFileUrl: res.driveFileUrl || '',
            driveFolderPath: res.folderPath || folderPath,
            message: 'อัปโหลดเข้า Google Drive เรียบร้อยแล้ว'
          };
        }
        return {
          driveStatus: 'error',
          driveFileId: '',
          driveFileUrl: '',
          driveFolderPath: folderPath,
          message: (res && res.error) || 'เซิร์ฟเวอร์ Drive ตอบกลับผิดพลาด'
        };
      } catch (err) {
        return {
          driveStatus: 'error',
          driveFileId: '',
          driveFileUrl: '',
          driveFolderPath: folderPath,
          message: 'ไม่สามารถเชื่อมต่อ GAS Web App URL ได้ (' + err.message + ')'
        };
      }
    }

    // โหมด 3: ยังไม่ได้ตั้งค่าเชื่อมต่อ Google Drive -> เก็บไฟล์ไว้ชั่วคราวรอแอดมินตั้งค่าและซิงค์
    return {
      driveStatus: 'local',
      driveFileId: '',
      driveFileUrl: '',
      driveFolderPath: folderPath,
      message: 'บันทึกเอกสารไว้ชั่วคราวแล้ว (กรุณาให้แอดมินตั้งค่า Google Drive Folder ID และ Web App URL เพื่อบันทึกขึ้น Google Drive)'
    };
  }

  /**
   * ทดสอบการเชื่อมต่อ Google Drive จากหน้าตั้งค่าแอดมิน
   */
  async function testConnection(db) {
    const driveCfg = (db || Store.loadDB()).drive || {};
    const folderId = extractFolderId(driveCfg.rootFolderId);
    if (!folderId) {
      return { ok: false, message: 'กรุณาระบุ Google Drive Folder ID หรือ URL โฟลเดอร์ปลายทางก่อนทดสอบ' };
    }
    if (Store.isGAS()) {
      return new Promise((resolve) => {
        window.google.script.run
          .withSuccessHandler((res) => resolve(res || { ok: true, message: 'เชื่อมต่อ Google Drive สำเร็จ' }))
          .withFailureHandler((err) => resolve({ ok: false, message: err.message }))
          .apiTestDriveFolder(folderId);
      });
    }
    if (!driveCfg.gasWebAppUrl) {
      return {
        ok: false,
        message: 'ตรวจพบ Folder ID แล้ว (' + folderId + ') แต่ยังไม่ได้ใส่ลิงก์ Google Apps Script Web App URL (Deploy ไฟล์ gas/Code.gs เพื่อรับไฟล์จากเว็บนี้)'
      };
    }
    try {
      const resp = await fetch(driveCfg.gasWebAppUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'testDriveFolder', rootFolderId: folderId })
      });
      const res = await resp.json();
      return res;
    } catch (err) {
      return { ok: false, message: 'เชื่อมต่อปลายทางไม่สำเร็จ: ' + err.message };
    }
  }

  return { extractFolderId, usesCourseCodeFolder, buildDriveFileName, buildFolderPath, isConfigured, uploadSubmissionFile, testConnection };
})();
