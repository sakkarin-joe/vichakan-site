/**
 * ============================================================================
 * gas/Code.gs — ระบบหลังบ้านสำหรับใช้งานจริงพร้อมกันหลายคน (High-Concurrency Production)
 *               กลุ่มบริหารงานวิชาการ โรงเรียนสุรศักดิ์วิทยาคม
 * ============================================================================
 * ออกแบบเพื่อรองรับครูและผู้บริหารใช้งานพร้อมกันหลายสิบ–ร้อยคนอย่างปลอดภัย:
 *   1. Atomic Mutations (apiMutate): แยกอัปเดตเฉพาะรายการที่เปลี่ยนภายใน LockService
 *      (ส่งงาน, ตรวจ/อนุมัติ, เพิ่ม/แก้ครู, กำหนดสิทธิ์, แก้แท็บ, ตั้งค่า) -> ไม่เขียนทับงานคนอื่น!
 *   2. Script Cache (CacheService): แคชข้อมูลและเลขเวอร์ชัน (dbVersion) ใน RAM ของเซิร์ฟเวอร์
 *      ทำให้เปิดเว็บพร้อมกันหลายคนโหลดเร็วมากโดยไม่ต้องอ่าน Google Sheets ซ้ำทุกครั้ง
 *   3. Selective Sheet Mirror: อัปเดตเฉพาะชีตที่เปลี่ยนจริง (SUBMISSIONS / USERS / TABS) ลดเวลาถือ Lock
 *   4. Automatic Google Drive Nested Folders + MailApp HTML Email Notifications + EMAIL_LOGS
 */

const ACAD_GAS = {
  APP_TITLE: 'กลุ่มบริหารงานวิชาการ โรงเรียนสุรศักดิ์วิทยาคม',
  // (ไม่บังคับ) ระบุ Google Spreadsheet ID หากต้องการเจาะจงไฟล์ Google Sheets เอง
  // หากเว้นว่างและไม่ได้ผูกกับชีต ระบบจะสร้างไฟล์ Google Sheets ฐานข้อมูลให้อัตโนมัติและจำ ID ไว้ถาวร!
  SPREADSHEET_ID: '',
  SHARE_MODE: 'DOMAIN_WITH_LINK', // 'DOMAIN_WITH_LINK' หรือ 'ANYONE_WITH_LINK'
  CHUNK_SIZE: 40000,
  CACHE_TTL_SEC: 300,
  LOCK_WAIT_MS: 25000,
  SHEETS: {
    APP_STATE:   ['chunkIndex', 'payload'],
    USERS:       ['id', 'name', 'position', 'rank', 'subjectGroup', 'email', 'phone', 'roles'],
    TABS:        ['id', 'group', 'title', 'driveSubfolder', 'driveFolderId', 'dueDate', 'enabled'],
    SUBMISSIONS: ['id', 'term', 'tabTitle', 'userName', 'subjectGroup', 'courseCode', 'courseName', 'gradeLevel', 'title', 'fileName', 'driveFileId', 'driveFileUrl', 'folderPath', 'status', 'submittedAt'],
    EMAIL_LOGS:  ['timestamp', 'submissionId', 'eventType', 'toEmail', 'recipientName', 'subject', 'status', 'error']
  }
};

function doGet(e) {
  // รองรับการดึงข้อมูลผ่าน GET (?action=loadDB / getVersion / diagnose) เป็นช่องทางสำรองให้เว็บภายนอก/GitHub Pages
  const action = (e && e.parameter && e.parameter.action) ? String(e.parameter.action).trim() : '';
  if (action) {
    let result;
    try {
      switch (action) {
        case 'loadDB':
          result = apiLoadDB();
          break;
        case 'getVersion':
          result = apiGetVersion();
          break;
        case 'diagnose':
          result = apiDiagnose();
          break;
        default:
          result = { ok: false, error: 'ไม่รู้จักคำสั่ง action: ' + action };
      }
    } catch (err) {
      result = { ok: false, error: err.message };
    }
    return ContentService
      .createTextOutput(JSON.stringify(result))
      .setMimeType(ContentService.MimeType.JSON);
  }

  try {
    return HtmlService.createTemplateFromFile('Index')
      .evaluate()
      .setTitle(ACAD_GAS.APP_TITLE)
      .addMetaTag('viewport', 'width=device-width, initial-scale=1')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: true, service: ACAD_GAS.APP_TITLE, mode: 'High-Concurrency API Ready' }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const payload = JSON.parse(raw);
    let result;

    switch (payload.action) {
      case 'diagnose':
        result = apiDiagnose();
        break;
      case 'getVersion':
        result = apiGetVersion();
        break;
      case 'loadDB':
        result = apiLoadDB();
        break;
      case 'mutate':
        result = apiMutate(payload.op, payload.data, payload.seedDb);
        break;
      case 'saveDB':
        result = apiMutate('replaceFullDB', { db: payload.db }, null);
        break;
      case 'testDriveFolder':
        result = apiTestDriveFolder(payload.rootFolderId);
        break;
      case 'uploadAcademicFile':
        result = apiUploadAcademicFile(payload);
        break;
      case 'deleteDriveFile':
        result = apiDeleteDriveFile(payload.driveFileId);
        break;
      case 'sendNotificationEmail':
        result = apiSendEmailNotification(payload);
        break;
      case 'sendPasswordEmail':
        result = apiSendPasswordEmail(payload);
        break;
      case 'testEmail':
        result = apiTestEmail(payload);
        break;
      default:
        result = { ok: false, error: 'ไม่รู้จักคำสั่ง action: ' + payload.action };
    }

    return ContentService
      .createTextOutput(JSON.stringify(result))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: err.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

/**
 * ค้นหา Google Sheets ฐานข้อมูลอย่างปลอดภัย (รองรับทั้งแบบผูกกับชีต, ระบุ ID, และ Standalone Apps Script)
 */
function getDbSpreadsheet_() {
  try {
    const active = SpreadsheetApp.getActiveSpreadsheet();
    if (active) return active;
  } catch (_) {}

  const props = PropertiesService.getScriptProperties();
  const savedId = String(ACAD_GAS.SPREADSHEET_ID || props.getProperty('ACAD_SPREADSHEET_ID') || '').trim();
  if (savedId) {
    try {
      return SpreadsheetApp.openById(savedId);
    } catch (_) {}
  }

  // สร้างไฟล์ Google Sheets ฐานข้อมูลให้อัตโนมัติ (กรณีสร้าง Apps Script แบบ Standalone)
  const created = SpreadsheetApp.create('ฐานข้อมูล_กลุ่มบริหารงานวิชาการ_โรงเรียนสุรศักดิ์วิทยาคม');
  props.setProperty('ACAD_SPREADSHEET_ID', created.getId());
  return created;
}

function setupAcademicSheets() {
  const ss = getDbSpreadsheet_();
  Object.keys(ACAD_GAS.SHEETS).forEach((name) => {
    let sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);
    if (sh.getLastRow() === 0) {
      const cols = ACAD_GAS.SHEETS[name];
      sh.appendRow(cols);
      sh.getRange(1, 1, 1, cols.length).setFontWeight('bold').setBackground('#FBECEC');
      sh.setFrozenRows(1);
    }
  });
  return { ok: true, spreadsheetId: ss.getId(), spreadsheetUrl: ss.getUrl(), message: 'เตรียมตารางฐานข้อมูล Google Sheets พร้อมรองรับการใช้งานหลายคนแล้ว' };
}

function apiDiagnose() {
  try {
    const ss = getDbSpreadsheet_();
    if (!ss.getSheetByName('APP_STATE')) setupAcademicSheets();
    const db = readStateFromSheet_(ss);
    return {
      ok: true,
      spreadsheetId: ss.getId(),
      spreadsheetName: ss.getName(),
      spreadsheetUrl: ss.getUrl(),
      dbVersion: db ? Number(db.dbVersion || 1) : 0,
      usersCount: db && Array.isArray(db.users) ? db.users.length : 0,
      tabsCount: db && Array.isArray(db.tabs) ? db.tabs.length : 0,
      submissionsCount: db && Array.isArray(db.submissions) ? db.submissions.length : 0
    };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

/* ---------- ระบบ CacheService (เร่งความเร็วการอ่านพร้อมกันหลายคน) ---------- */

function readCacheJson_() {
  try {
    const cache = CacheService.getScriptCache();
    const metaRaw = cache.get('ACAD_DB_META');
    if (!metaRaw) return null;
    const meta = JSON.parse(metaRaw);
    const keys = [];
    for (let i = 0; i < meta.chunks; i++) keys.push('ACAD_DB_C_' + i);
    const map = cache.getAll(keys);
    let full = '';
    for (let i = 0; i < meta.chunks; i++) {
      const part = map['ACAD_DB_C_' + i];
      if (part == null) return null;
      full += part;
    }
    return { version: meta.version, db: JSON.parse(full) };
  } catch (_) {
    return null;
  }
}

function writeCacheJson_(jsonStr, version) {
  try {
    const cache = CacheService.getScriptCache();
    const putMap = {};
    const step = 80000; // CacheService รองรับสูงสุด 100KB ต่อคีย์
    let idx = 0;
    for (let i = 0; i < jsonStr.length; i += step) {
      putMap['ACAD_DB_C_' + idx] = jsonStr.slice(i, i + step);
      idx++;
    }
    putMap['ACAD_DB_META'] = JSON.stringify({ version: version, chunks: idx });
    putMap['ACAD_DB_VER'] = String(version);
    cache.putAll(putMap, ACAD_GAS.CACHE_TTL_SEC);
  } catch (_) {}
}

function readStateFromSheet_(ss) {
  const sh = ss.getSheetByName('APP_STATE');
  if (!sh || sh.getLastRow() < 2) return null;
  const vals = sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues();
  vals.sort((a, b) => Number(a[0]) - Number(b[0]));
  const jsonStr = vals.map((r) => String(r[1] || '')).join('');
  if (!jsonStr) return null;
  return JSON.parse(jsonStr);
}

function writeStateToSheet_(ss, db) {
  if (!ss.getSheetByName('APP_STATE')) setupAcademicSheets();
  const shState = ss.getSheetByName('APP_STATE');
  const jsonStr = JSON.stringify(db);
  const chunks = [];
  for (let i = 0; i < jsonStr.length; i += ACAD_GAS.CHUNK_SIZE) {
    chunks.push([chunks.length, jsonStr.slice(i, i + ACAD_GAS.CHUNK_SIZE)]);
  }
  const prevRows = shState.getLastRow() - 1;
  if (prevRows > chunks.length) {
    shState.getRange(2 + chunks.length, 1, prevRows - chunks.length, 2).clearContent();
  }
  if (chunks.length) {
    shState.getRange(2, 1, chunks.length, 2).setValues(chunks);
  }
  writeCacheJson_(jsonStr, db.dbVersion || 1);
}

function mirrorSheet_(ss, sheetName, rows) {
  try {
    const sh = ss.getSheetByName(sheetName);
    if (!sh) return;
    const cols = ACAD_GAS.SHEETS[sheetName].length;
    const prevRows = sh.getLastRow() - 1;
    if (prevRows > rows.length) {
      sh.getRange(2 + rows.length, 1, prevRows - rows.length, cols).clearContent();
    }
    if (rows.length) {
      sh.getRange(2, 1, rows.length, cols).setValues(rows);
    }
  } catch (_) {}
}

function mirrorUsers_(ss, db) {
  const rows = (db.users || []).map((u) => [u.id, u.name, u.position, u.rank, u.subjectGroup, u.email, u.phone, (u.roles || []).join(', ')]);
  mirrorSheet_(ss, 'USERS', rows);
}

function mirrorTabs_(ss, db) {
  const rows = (db.tabs || []).map((t) => [t.id, t.group, t.title, t.driveSubfolder, t.driveFolderId, t.dueDate, t.enabled !== false ? 'เปิด' : 'ซ่อน']);
  mirrorSheet_(ss, 'TABS', rows);
}

function mirrorSubmissions_(ss, db) {
  const rows = (db.submissions || []).map((s) => [
    s.id, s.term, s.tabTitle, s.userName, s.subjectGroup,
    s.courseCode, s.courseName, s.gradeLevel, s.title, s.fileName,
    s.driveFileId, s.driveFileUrl, s.driveFolderPath, s.status, s.submittedAt
  ]);
  mirrorSheet_(ss, 'SUBMISSIONS', rows);
}

/**
 * ตรวจสอบเลขเวอร์ชันล่าสุดแบบเร็วมากจาก Cache (ใช้สำหรับ Background Sync)
 */
function apiGetVersion() {
  try {
    const cache = CacheService.getScriptCache();
    const ver = cache.get('ACAD_DB_VER');
    if (ver) return { ok: true, dbVersion: Number(ver) };
    const ss = getDbSpreadsheet_();
    const db = readStateFromSheet_(ss);
    const v = db ? Number(db.dbVersion || 1) : 0;
    cache.put('ACAD_DB_VER', String(v), ACAD_GAS.CACHE_TTL_SEC);
    return { ok: true, dbVersion: v };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

/**
 * โหลดฐานข้อมูลทั้งหมด (อ่านจาก RAM Cache ก่อน หากไม่มีจึงอ่านจาก Sheets)
 */
function apiLoadDB() {
  try {
    const cached = readCacheJson_();
    if (cached && cached.db) {
      return { ok: true, db: cached.db, dbVersion: cached.version, fromCache: true };
    }
    const ss = getDbSpreadsheet_();
    const db = readStateFromSheet_(ss);
    if (!db) return { ok: true, db: null, dbVersion: 0, spreadsheetUrl: ss.getUrl() };
    const v = Number(db.dbVersion || 1);
    writeCacheJson_(JSON.stringify(db), v);
    return { ok: true, db: db, dbVersion: v, fromCache: false, spreadsheetUrl: ss.getUrl() };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

function slimSubmission_(sub) {
  const copy = Object.assign({}, sub || {});
  if (copy.driveStatus === 'synced' || (copy.fileDataUrl && copy.fileDataUrl.length > 50000)) {
    copy.fileDataUrl = '';
  }
  return copy;
}

/**
 * หัวใจของระบบใช้งานพร้อมกันหลายคน: Atomic Mutation ภายใต้ LockService
 * อ่านข้อมูลล่าสุดจาก Sheets เสมอ -> ปรับเฉพาะรายการที่ส่งมา -> เพิ่ม dbVersion -> บันทึกกลับทันที
 */
function apiMutate(op, data, seedDb) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(ACAD_GAS.LOCK_WAIT_MS)) {
    return { ok: false, retryable: true, code: 'LOCK_BUSY', error: 'ขณะนี้มีผู้ใช้งานบันทึกข้อมูลพร้อมกันจำนวนมาก กรุณารอสักครู่ระบบจะลองใหม่ให้อัตโนมัติ' };
  }

  try {
    const ss = getDbSpreadsheet_();
    if (!ss.getSheetByName('APP_STATE')) setupAcademicSheets();

    let db = readStateFromSheet_(ss);
    const wasEmpty = !db;
    if (!db) {
      db = seedDb || { school: {}, drive: {}, email: {}, term: '', terms: [], tabs: [], users: [], submissions: [], dbVersion: 0 };
    }
    db.users = Array.isArray(db.users) ? db.users : [];
    db.tabs = Array.isArray(db.tabs) ? db.tabs : [];
    db.terms = Array.isArray(db.terms) ? db.terms : [];
    db.submissions = Array.isArray(db.submissions) ? db.submissions : [];

    let dirtyUsers = wasEmpty, dirtyTabs = wasEmpty, dirtySubs = wasEmpty;
    let fileIdToTrash = '';

    switch (op) {
      case 'upsertSubmission': {
        const sub = slimSubmission_(data.submission);
        const idx = db.submissions.findIndex((s) => s.id === sub.id);
        if (idx >= 0) db.submissions[idx] = Object.assign({}, db.submissions[idx], sub);
        else db.submissions.push(sub);
        dirtySubs = true;
        break;
      }
      case 'deleteSubmission': {
        const target = db.submissions.find((s) => s.id === data.id);
        if (data.deleteDriveFile !== false) {
          fileIdToTrash = String((target && target.driveFileId) || (data && data.driveFileId) || '').trim();
        }
        db.submissions = db.submissions.filter((s) => s.id !== data.id);
        dirtySubs = true;
        break;
      }
      case 'reviewSubmission': {
        const target = db.submissions.find((s) => s.id === data.id);
        if (!target) return { ok: false, error: 'ไม่พบเอกสารที่ต้องการพิจารณา (อาจถูกลบไปแล้ว)' };
        target.reviews = Array.isArray(target.reviews) ? target.reviews : [];
        if (data.review) target.reviews.push(data.review);
        if (data.status) target.status = data.status;
        if (data.emailLog) {
          target.emailLogs = Array.isArray(target.emailLogs) ? target.emailLogs : [];
          target.emailLogs.push(data.emailLog);
        }
        dirtySubs = true;
        break;
      }
      case 'patchSubmissionDrive': {
        const target = db.submissions.find((s) => s.id === data.id);
        if (target) {
          target.driveStatus = data.driveStatus;
          target.driveFileId = data.driveFileId || '';
          target.driveFileUrl = data.driveFileUrl || '';
          if (data.driveFolderPath) target.driveFolderPath = data.driveFolderPath;
          if (target.driveStatus === 'synced') target.fileDataUrl = '';
          dirtySubs = true;
        }
        break;
      }
      case 'upsertUser': {
        const u = data.user;
        const idx = db.users.findIndex((x) => x.id === u.id);
        if (idx >= 0) db.users[idx] = Object.assign({}, db.users[idx], u);
        else db.users.push(u);
        dirtyUsers = true;
        break;
      }
      case 'bulkImportUsers': {
        const skipDup = data.skipDup !== false;
        const existingNames = {};
        const existingEmails = {};
        db.users.forEach((u) => {
          existingNames[String(u.name || '').trim().toLowerCase()] = true;
          if (u.email) existingEmails[String(u.email).trim().toLowerCase()] = true;
        });
        (data.users || []).forEach((u) => {
          const nk = String(u.name || '').trim().toLowerCase();
          const ek = String(u.email || '').trim().toLowerCase();
          if (skipDup && (existingNames[nk] || (ek && existingEmails[ek]))) return;
          db.users.push(u);
          existingNames[nk] = true;
          if (ek) existingEmails[ek] = true;
        });
        dirtyUsers = true;
        break;
      }
      case 'deleteUser': {
        if (db.users.length > 1) {
          db.users = db.users.filter((x) => x.id !== data.id);
          dirtyUsers = true;
        }
        break;
      }
      case 'updateUserRoles': {
        const u = db.users.find((x) => x.id === data.id);
        if (u) {
          u.roles = data.roles;
          dirtyUsers = true;
        }
        break;
      }
      case 'updateUserPassword': {
        const u = db.users.find((x) => x.id === data.id);
        if (u) {
          u.password = data.password || '';
          dirtyUsers = true;
        }
        break;
      }
      case 'saveTabs': {
        db.tabs = Array.isArray(data.tabs) ? data.tabs : db.tabs;
        dirtyTabs = true;
        break;
      }
      case 'saveSchool': {
        db.school = Object.assign({}, db.school, data.school || {});
        break;
      }
      case 'saveDrive': {
        db.drive = Object.assign({}, db.drive, data.drive || {});
        break;
      }
      case 'saveEmail': {
        db.email = Object.assign({}, db.email, data.email || {});
        break;
      }
      case 'saveTerms': {
        if (Array.isArray(data.terms)) db.terms = data.terms;
        if (data.term) db.term = data.term;
        break;
      }
      case 'replaceFullDB': {
        db = Object.assign({}, data.db || {});
        db.submissions = (db.submissions || []).map(slimSubmission_);
        dirtyUsers = dirtyTabs = dirtySubs = true;
        break;
      }
      default:
        return { ok: false, error: 'ไม่รู้จักคำสั่ง op: ' + op };
    }

    db.dbVersion = Number(db.dbVersion || 0) + 1;
    db.updatedAt = new Date().toISOString();

    writeStateToSheet_(ss, db);
    if (dirtyUsers) mirrorUsers_(ss, db);
    if (dirtyTabs) mirrorTabs_(ss, db);
    if (dirtySubs) mirrorSubmissions_(ss, db);

    try { lock.releaseLock(); } catch (_) {}

    let driveDeleted = false;
    let driveDeleteError = '';
    if (fileIdToTrash) {
      const delRes = apiDeleteDriveFile(fileIdToTrash);
      driveDeleted = !!(delRes && delRes.ok);
      if (!driveDeleted) driveDeleteError = (delRes && delRes.error) || '';
    }

    return {
      ok: true,
      dbVersion: db.dbVersion,
      updatedAt: db.updatedAt,
      db: db,
      driveDeleted: driveDeleted,
      driveDeleteError: driveDeleteError
    };
  } catch (err) {
    return { ok: false, error: err.message };
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}

function apiDeleteDriveFile(driveFileId) {
  try {
    const fid = String(driveFileId || '').trim();
    if (!fid) return { ok: false, error: 'ไม่ได้ระบุ Drive File ID' };
    const file = DriveApp.getFileById(fid);
    file.setTrashed(true);
    return { ok: true, driveFileId: fid };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

/* ---------- Google Drive Upload (รองรับการอัปโหลดพร้อมกันโดยสร้างโฟลเดอร์ภายใต้ Lock) ---------- */

function getOrCreateNestedFolder_(rootFolder, subfolders) {
  let current = rootFolder;
  const pathNames = [rootFolder.getName()];
  (subfolders || []).forEach((rawName) => {
    const cleanName = String(rawName || '').replace(/[\\/:*?"<>|]/g, '_').trim();
    if (!cleanName) return;
    const it = current.getFoldersByName(cleanName);
    current = it.hasNext() ? it.next() : current.createFolder(cleanName);
    pathNames.push(cleanName);
  });
  return { folder: current, folderPath: pathNames.join('/') };
}

function apiTestDriveFolder(folderId) {
  try {
    if (!folderId) return { ok: false, message: 'ไม่ได้ระบุ Folder ID' };
    const folder = DriveApp.getFolderById(folderId);
    return {
      ok: true,
      folderId: folder.getId(),
      folderName: folder.getName(),
      folderUrl: folder.getUrl(),
      message: 'เชื่อมต่อ Google Drive สำเร็จ! โฟลเดอร์ปลายทาง: "' + folder.getName() + '"'
    };
  } catch (err) {
    return { ok: false, message: 'ไม่สามารถเข้าถึงโฟลเดอร์ Drive ID นี้ได้: ' + err.message };
  }
}

function apiUploadAcademicFile(payload) {
  try {
    if (!payload || !payload.rootFolderId) return { ok: false, error: 'ยังไม่ได้ตั้งค่า Google Drive Folder ID' };
    if (!payload.dataUrl || payload.dataUrl.indexOf('base64,') === -1) return { ok: false, error: 'ไม่พบข้อมูลไฟล์สำหรับอัปโหลด' };

    const rootFolder = DriveApp.getFolderById(payload.rootFolderId);

    // ใช้ Lock สั้น ๆ เฉพาะตอนสร้างโฟลเดอร์ย่อย เพื่อป้องกันการสร้างโฟลเดอร์ชื่อซ้ำเมื่อครูส่งพร้อมกัน
    const lock = LockService.getScriptLock();
    let nested;
    try {
      lock.waitLock(15000);
      nested = getOrCreateNestedFolder_(rootFolder, payload.subfolders || []);
    } finally {
      try { lock.releaseLock(); } catch (_) {}
    }

    const base64Data = payload.dataUrl.split('base64,')[1];
    const bytes = Utilities.base64Decode(base64Data);
    const safeName = String(payload.fileName || 'academic_document.pdf').replace(/[\\/:*?"<>|]/g, '_');
    const blob = Utilities.newBlob(bytes, payload.mimeType || 'application/octet-stream', safeName);

    // อัปโหลดไฟล์นอก Lock เพื่อให้ครูหลายคนอัปโหลดไฟล์พร้อมกันแบบขนานได้เต็มที่!
    const file = nested.folder.createFile(blob);
    try {
      const access = ACAD_GAS.SHARE_MODE === 'ANYONE_WITH_LINK'
        ? DriveApp.Access.ANYONE_WITH_LINK
        : DriveApp.Access.DOMAIN_WITH_LINK;
      file.setSharing(access, DriveApp.Permission.VIEW);
    } catch (_) {}

    return {
      ok: true,
      driveFileId: file.getId(),
      driveFileUrl: file.getUrl(),
      folderUrl: nested.folder.getUrl(),
      folderPath: nested.folderPath
    };
  } catch (err) {
    return { ok: false, error: 'อัปโหลดเข้า Google Drive ไม่สำเร็จ: ' + err.message };
  }
}

/* ---------- ระบบส่งอีเมลแจ้งเตือนอัตโนมัติไปยังอีเมลองค์กร (MailApp) ---------- */

function escapeHtmlGas_(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function appendEmailLog_(row) {
  const lock = LockService.getScriptLock();
  try {
    if (!lock.tryLock(8000)) return;
    const ss = getDbSpreadsheet_();
    let sh = ss.getSheetByName('EMAIL_LOGS');
    if (!sh) {
      setupAcademicSheets();
      sh = ss.getSheetByName('EMAIL_LOGS');
    }
    if (sh) sh.appendRow(row);
  } catch (_) {
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}

function apiSendEmailNotification(payload) {
  const to = String((payload && payload.toEmail) || '').trim();
  const sub = (payload && payload.submission) || {};
  const evLabel = String((payload && payload.eventLabel) || 'แจ้งเตือนสถานะเอกสารวิชาการ');
  const dept = String((payload && payload.department) || 'กลุ่มบริหารงานวิชาการ');
  const school = String((payload && payload.schoolName) || 'โรงเรียนสุรศักดิ์วิทยาคม');
  const subject = '[' + dept + '] ' + evLabel + ': ' + (sub.title || sub.tabTitle || 'เอกสารวิชาการ');

  try {
    if (!to || to.indexOf('@') === -1) return { ok: false, error: 'ไม่พบอีเมลปลายทางที่ถูกต้อง' };

    const isRevision = payload.eventType === 'revision';
    const isApproved = payload.eventType === 'approved';
    const accent = isRevision ? '#A32B2B' : (isApproved ? '#1A7A4A' : '#1E4E8C');

    const htmlBody =
      '<div style="font-family:Tahoma,Arial,sans-serif;max-width:640px;margin:0 auto;border:1px solid #e2e6e4;border-radius:12px;overflow:hidden;background:#ffffff">' +
        '<div style="background:' + accent + ';color:#ffffff;padding:20px 24px">' +
          '<div style="font-size:13px;opacity:.9">' + escapeHtmlGas_(dept + ' · ' + school) + '</div>' +
          '<div style="font-size:19px;font-weight:bold;margin-top:4px">' + escapeHtmlGas_(evLabel) + '</div>' +
        '</div>' +
        '<div style="padding:22px 24px;color:#1d2b26;font-size:15px;line-height:1.65">' +
          '<p style="margin:0 0 12px">เรียน คุณ' + escapeHtmlGas_(payload.recipientName || '') + '</p>' +
          '<table style="width:100%;border-collapse:collapse;font-size:14.5px;margin:12px 0">' +
            '<tr><td style="padding:8px 10px;border:1px solid #e5e8e6;background:#f7f9f8;width:34%"><b>หัวข้อเอกสาร</b></td><td style="padding:8px 10px;border:1px solid #e5e8e6">' + escapeHtmlGas_(sub.tabTitle || '-') + ' (ภาคเรียน ' + escapeHtmlGas_(sub.term || '-') + ')</td></tr>' +
            '<tr><td style="padding:8px 10px;border:1px solid #e5e8e6;background:#f7f9f8"><b>ชื่อเรื่อง / เอกสาร</b></td><td style="padding:8px 10px;border:1px solid #e5e8e6"><b>' + escapeHtmlGas_(sub.title || '-') + '</b></td></tr>' +
            '<tr><td style="padding:8px 10px;border:1px solid #e5e8e6;background:#f7f9f8"><b>รายวิชา / ระดับชั้น</b></td><td style="padding:8px 10px;border:1px solid #e5e8e6">' + escapeHtmlGas_(((sub.courseCode || '') + ' ' + (sub.courseName || '')).trim() || '-') + ' (' + escapeHtmlGas_(sub.gradeLevel || '-') + ')</td></tr>' +
            '<tr><td style="padding:8px 10px;border:1px solid #e5e8e6;background:#f7f9f8"><b>ชื่อไฟล์</b></td><td style="padding:8px 10px;border:1px solid #e5e8e6">' + escapeHtmlGas_(sub.fileName || '-') + '</td></tr>' +
            '<tr><td style="padding:8px 10px;border:1px solid #e5e8e6;background:#f7f9f8"><b>สถานะล่าสุด</b></td><td style="padding:8px 10px;border:1px solid #e5e8e6;color:' + accent + ';font-weight:bold">' + escapeHtmlGas_(evLabel) + '</td></tr>' +
            (payload.actorName ? '<tr><td style="padding:8px 10px;border:1px solid #e5e8e6;background:#f7f9f8"><b>ผู้ดำเนินการ</b></td><td style="padding:8px 10px;border:1px solid #e5e8e6">' + escapeHtmlGas_(payload.actorName + (payload.actorRoleLabel ? ' (' + payload.actorRoleLabel + ')' : '')) + '</td></tr>' : '') +
            (payload.comment ? '<tr><td style="padding:8px 10px;border:1px solid #e5e8e6;background:#f7f9f8"><b>ความเห็น / ข้อเสนอแนะ</b></td><td style="padding:8px 10px;border:1px solid #e5e8e6">' + escapeHtmlGas_(payload.comment) + '</td></tr>' : '') +
          '</table>' +
          (sub.driveFileUrl ? '<p style="margin:16px 0"><a href="' + escapeHtmlGas_(sub.driveFileUrl) + '" style="display:inline-block;padding:10px 18px;border-radius:8px;background:' + accent + ';color:#ffffff;text-decoration:none;font-weight:bold">เปิดดูไฟล์ใน Google Drive</a></p>' : '') +
        '</div>' +
        '<div style="padding:12px 24px;background:#f4f6f5;color:#5c6b66;font-size:12.5px;text-align:center;border-top:1px solid #e5e8e6">' +
          escapeHtmlGas_(payload.footerText || (dept + ' ' + school)) +
        '</div>' +
      '</div>';

    const plainBody = [
      dept + ' ' + school, evLabel,
      'ผู้รับ: ' + (payload.recipientName || ''),
      'หัวข้อ: ' + (sub.tabTitle || '-') + ' (' + (sub.term || '-') + ')',
      'ชื่อเอกสาร: ' + (sub.title || '-'),
      'ไฟล์: ' + (sub.fileName || '-'),
      payload.actorName ? ('ผู้ดำเนินการ: ' + payload.actorName) : '',
      payload.comment ? ('ความเห็น: ' + payload.comment) : '',
      sub.driveFileUrl ? ('ลิงก์ Google Drive: ' + sub.driveFileUrl) : ''
    ].filter(Boolean).join('\n');

    MailApp.sendEmail({
      to: to,
      subject: subject,
      body: plainBody,
      htmlBody: htmlBody,
      name: payload.senderName || (dept + ' ' + school)
    });

    appendEmailLog_([new Date().toISOString(), sub.id || '', payload.eventType || '', to, payload.recipientName || '', subject, 'sent', '']);
    return { ok: true, toEmail: to, subject: subject };
  } catch (err) {
    appendEmailLog_([new Date().toISOString(), sub.id || '', payload.eventType || '', to, payload.recipientName || '', subject, 'error', err.message]);
    return { ok: false, error: err.message };
  }
}

function apiSendPasswordEmail(payload) {
  const to = String((payload && payload.toEmail) || '').trim();
  const dept = String((payload && payload.department) || 'กลุ่มบริหารงานวิชาการ');
  const school = String((payload && payload.schoolName) || 'โรงเรียนสุรศักดิ์วิทยาคม');
  const isReset = !!(payload && payload.isReset);
  const newPassword = String((payload && payload.newPassword) || '');
  const subject = '[' + dept + '] ' + (isReset ? 'แจ้งรีเซ็ตรหัสผ่านเข้าสู่ระบบ' : 'แจ้งการเปลี่ยนรหัสผ่านเข้าสู่ระบบ');

  try {
    if (!to || to.indexOf('@') === -1) return { ok: false, error: 'ไม่พบอีเมลปลายทางที่ถูกต้อง' };
    if (!newPassword) return { ok: false, error: 'ไม่พบรหัสผ่านใหม่สำหรับแจ้งเตือน' };

    const accent = '#1E4E8C';
    const htmlBody =
      '<div style="font-family:Tahoma,Arial,sans-serif;max-width:600px;margin:0 auto;border:1px solid #e2e6e4;border-radius:12px;overflow:hidden;background:#ffffff">' +
        '<div style="background:' + accent + ';color:#ffffff;padding:20px 24px">' +
          '<div style="font-size:13px;opacity:.9">' + escapeHtmlGas_(dept + ' · ' + school) + '</div>' +
          '<div style="font-size:19px;font-weight:bold;margin-top:4px">' + escapeHtmlGas_(isReset ? 'แจ้งรีเซ็ตรหัสผ่านเข้าสู่ระบบ' : 'แจ้งการเปลี่ยนรหัสผ่านเข้าสู่ระบบ') + '</div>' +
        '</div>' +
        '<div style="padding:22px 24px;color:#1d2b26;font-size:15px;line-height:1.65">' +
          '<p style="margin:0 0 12px">เรียน คุณ' + escapeHtmlGas_(payload.recipientName || '') + '</p>' +
          '<p style="margin:0 0 14px">' + escapeHtmlGas_(isReset
            ? 'รหัสผ่านเข้าสู่ระบบของท่านถูกเปลี่ยนกลับเป็นรหัสผ่านเริ่มต้นเรียบร้อยแล้ว รายละเอียดดังนี้:'
            : 'ท่านได้ทำการเปลี่ยนรหัสผ่านเข้าสู่ระบบเรียบร้อยแล้ว รายละเอียดสำหรับเข้าสู่ระบบครั้งถัดไป:') + '</p>' +
          '<div style="padding:14px 18px;border:1px solid #d5e2f2;border-radius:10px;background:#f3f7fc;margin:14px 0">' +
            '<div style="font-size:13.5px;color:#4a5e75">ชื่อผู้ใช้งาน: <b>' + escapeHtmlGas_(payload.recipientName || '-') + '</b></div>' +
            '<div style="font-size:13.5px;color:#4a5e75;margin-top:4px">รหัสผ่านใหม่:</div>' +
            '<div style="font-size:22px;font-weight:bold;letter-spacing:1px;color:' + accent + ';margin-top:4px;font-family:Consolas,monospace">' + escapeHtmlGas_(newPassword) + '</div>' +
          '</div>' +
          '<p style="margin:14px 0 0;font-size:13.5px;color:#6b7772">กรุณาเก็บรหัสผ่านนี้ไว้เป็นความลับ หากท่านไม่ได้เป็นผู้ดำเนินการ กรุณาติดต่อผู้ดูแลระบบทันที</p>' +
        '</div>' +
        '<div style="padding:12px 24px;background:#f4f6f5;color:#5c6b66;font-size:12.5px;text-align:center;border-top:1px solid #e5e8e6">' +
          escapeHtmlGas_(payload.footerText || (dept + ' ' + school)) +
        '</div>' +
      '</div>';

    const plainBody = [
      dept + ' ' + school,
      isReset ? 'แจ้งรีเซ็ตรหัสผ่านเข้าสู่ระบบ' : 'แจ้งการเปลี่ยนรหัสผ่านเข้าสู่ระบบ',
      'เรียน คุณ' + (payload.recipientName || ''),
      'รหัสผ่านใหม่ของท่านคือ: ' + newPassword,
      'กรุณาเก็บรหัสผ่านนี้ไว้เป็นความลับ หากท่านไม่ได้เป็นผู้ดำเนินการ กรุณาติดต่อผู้ดูแลระบบทันที'
    ].join('\n');

    MailApp.sendEmail({
      to: to,
      subject: subject,
      body: plainBody,
      htmlBody: htmlBody,
      name: payload.senderName || (dept + ' ' + school)
    });

    // บันทึกประวัติการส่งอีเมล (ไม่เก็บรหัสผ่านลงในชีต EMAIL_LOGS)
    appendEmailLog_([new Date().toISOString(), payload.userId || '', isReset ? 'password_reset' : 'password_changed', to, payload.recipientName || '', subject, 'sent', '']);
    return { ok: true, toEmail: to, message: 'ส่งรหัสผ่านใหม่ไปยังอีเมล ' + to + ' เรียบร้อยแล้ว' };
  } catch (err) {
    appendEmailLog_([new Date().toISOString(), payload.userId || '', isReset ? 'password_reset' : 'password_changed', to, payload.recipientName || '', subject, 'error', err.message]);
    return { ok: false, error: err.message };
  }
}

function apiTestEmail(payload) {
  const to = String((payload && payload.toEmail) || '').trim();
  const dept = String((payload && payload.department) || 'กลุ่มบริหารงานวิชาการ');
  const school = String((payload && payload.schoolName) || 'โรงเรียนสุรศักดิ์วิทยาคม');
  try {
    if (!to || to.indexOf('@') === -1) return { ok: false, message: 'กรุณาระบุอีเมลปลายทางให้ถูกต้อง' };
    MailApp.sendEmail({
      to: to,
      subject: '[' + dept + '] ทดสอบระบบแจ้งเตือนอีเมลอัตโนมัติ',
      body: 'ระบบแจ้งเตือนทางอีเมลของ ' + dept + ' ' + school + ' พร้อมใช้งานแล้ว\n' + (payload.footerText || ''),
      name: payload.senderName || (dept + ' ' + school)
    });
    return { ok: true, message: 'ส่งอีเมลทดสอบไปยัง ' + to + ' เรียบร้อยแล้ว กรุณาตรวจสอบกล่องจดหมาย' };
  } catch (err) {
    return { ok: false, message: 'ส่งอีเมลทดสอบไม่สำเร็จ: ' + err.message };
  }
}
