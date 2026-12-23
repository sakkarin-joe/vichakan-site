/**
 * ============================================================================
 * js/store.js — ชั้นจัดเก็บข้อมูลสำหรับใช้งานพร้อมกันหลายคน (High-Concurrency Store)
 * ============================================================================
 * - Atomic Mutations (Store.mutate): ส่งเฉพาะรายการที่เปลี่ยนแปลงไปยังเซิร์ฟเวอร์
 *   ป้องกันข้อมูลทับกัน (Zero Lost Updates) เมื่อครูและผู้บริหารใช้งานพร้อมกันหลายคน
 * - Persistent Retry Queue + Exponential Jitter Backoff: หากช่วงพีคติด LockService
 *   หรือสัญญาณหลุดชั่วคราว ระบบจะเก็บคิวและส่งซ้ำอัตโนมัติไม่ให้ข้อมูลสูญหาย
 * - Background Version Polling (25 วินาที) + Cross-Tab Storage Sync:
 *   อัปเดตข้อมูลจากผู้ใช้อื่นแบบอัตโนมัติโดยไม่รบกวนผู้ใช้ที่กำลังพิมพ์ฟอร์มอยู่
 */
window.Store = (function () {
  const DB_KEY = 'academic_sswk_prod_db_v1';
  const SESSION_KEY = 'academic_sswk_prod_session_v1';
  const QUEUE_KEY = 'academic_sswk_sync_queue_v1';

  // ตัวสำรองในหน่วยความจำ กรณี Google Apps Script iframe หรือเบราว์เซอร์บล็อก localStorage / sessionStorage
  const memLocal = {};
  const memSession = {};

  function lsGet(k) {
    try { const v = window.localStorage.getItem(k); if (v != null) return v; } catch (_) {}
    return Object.prototype.hasOwnProperty.call(memLocal, k) ? memLocal[k] : null;
  }
  function lsSet(k, v) {
    memLocal[k] = String(v);
    try { window.localStorage.setItem(k, String(v)); } catch (_) {}
  }
  function lsDel(k) {
    delete memLocal[k];
    try { window.localStorage.removeItem(k); } catch (_) {}
  }
  function ssGet(k) {
    try { const v = window.sessionStorage.getItem(k); if (v != null) return v; } catch (_) {}
    return Object.prototype.hasOwnProperty.call(memSession, k) ? memSession[k] : null;
  }
  function ssSet(k, v) {
    memSession[k] = String(v);
    try { window.sessionStorage.setItem(k, String(v)); } catch (_) {}
  }
  function ssDel(k) {
    delete memSession[k];
    try { window.sessionStorage.removeItem(k); } catch (_) {}
  }

  let draining = false;
  let pollTimer = null;
  let syncListeners = [];
  let syncState = { status: 'idle', pending: 0, lastSyncedAt: '' }; // idle | syncing | synced | queued | offline

  // ล้างคีย์ข้อมูลจำลองเวอร์ชันเก่าออกอัตโนมัติ
  ['hr_sswk_db_v1', 'hr_sswk_session_v1', 'academic_sswk_db_v2', 'academic_sswk_session_v2'].forEach((k) => lsDel(k));

  function isGAS() {
    return typeof window.google !== 'undefined' && window.google.script && window.google.script.run;
  }

  function hasCloudEndpoint(db) {
    const d = db || loadDB();
    return isGAS() || !!(d.drive && d.drive.gasWebAppUrl);
  }

  function isExecutive(userOrRoles) {
    if (!userOrRoles) return false;
    const roles = Array.isArray(userOrRoles) ? userOrRoles : (userOrRoles.roles || []);
    const pos = !Array.isArray(userOrRoles) ? String(userOrRoles.position || '') : '';
    return roles.includes('deputy') || roles.includes('director') ||
      pos.includes('รองผู้อำนวยการ') || pos.includes('ผู้อำนวยการ');
  }

  function normalizeRoles(roles, position) {
    const arr = Array.isArray(roles) ? roles.slice() : [];
    if (isExecutive({ roles: arr, position })) {
      const filtered = arr.filter((r) => r !== 'teacher');
      if (!filtered.length) filtered.push(String(position || '').includes('รอง') ? 'deputy' : 'director');
      return Array.from(new Set(filtered));
    }
    if (!arr.includes('teacher')) arr.unshift('teacher');
    return Array.from(new Set(arr));
  }

  function createInitialProductionDB() {
    return {
      dbVersion: 1,
      school: Object.assign({}, APP_CONFIG.school),
      drive: Object.assign({}, APP_CONFIG.defaultDrive),
      email: Object.assign({}, APP_CONFIG.defaultEmail),
      term: APP_CONFIG.defaultTerm,
      terms: JSON.parse(JSON.stringify(APP_CONFIG.terms)),
      tabs: JSON.parse(JSON.stringify(APP_CONFIG.defaultTabs)),
      users: [
        {
          id: 'u_admin',
          name: 'นายศักรินทร์ ปีเถาะ',
          position: 'ครู',
          rank: 'ชำนาญการ',
          subjectGroup: 'วิทยาศาสตร์และเทคโนโลยี',
          email: 'sakkarin@sswk.ac.th',
          phone: '',
          roles: ['teacher', 'admin'],
          password: '',
          signature: ''
        }
      ],
      submissions: [],
      updatedAt: new Date().toISOString()
    };
  }

  function sanitizeDB(db) {
    const clean = Object.assign(createInitialProductionDB(), db || {});
    clean.dbVersion = Number(clean.dbVersion || 1);
    clean.school = Object.assign({}, APP_CONFIG.school, clean.school || {});
    clean.drive = Object.assign({}, APP_CONFIG.defaultDrive, clean.drive || {});
    clean.email = Object.assign({}, APP_CONFIG.defaultEmail, clean.email || {});
    clean.terms = (Array.isArray(clean.terms) && clean.terms.length)
      ? clean.terms
      : JSON.parse(JSON.stringify(APP_CONFIG.terms));
    if (!clean.terms.some((t) => t.id === clean.term)) clean.term = clean.terms[0].id;
    clean.tabs = Array.isArray(clean.tabs) ? clean.tabs : JSON.parse(JSON.stringify(APP_CONFIG.defaultTabs));
    clean.users = (Array.isArray(clean.users) && clean.users.length)
      ? clean.users.map((u) => Object.assign({}, u, { roles: normalizeRoles(u.roles, u.position) }))
      : createInitialProductionDB().users;
    clean.submissions = Array.isArray(clean.submissions) ? clean.submissions : [];
    return clean;
  }

  function loadDB() {
    try {
      const raw = lsGet(DB_KEY);
      if (!raw) {
        const initDb = createInitialProductionDB();
        lsSet(DB_KEY, JSON.stringify(initDb));
        return initDb;
      }
      return sanitizeDB(JSON.parse(raw));
    } catch (_) {
      const initDb = createInitialProductionDB();
      lsSet(DB_KEY, JSON.stringify(initDb));
      return initDb;
    }
  }

  function writeLocalDB(db) {
    db.updatedAt = new Date().toISOString();
    lsSet(DB_KEY, JSON.stringify(db));
    return db;
  }

  /* ---------- จัดการสถานะการซิงค์และคิวรอส่ง ---------- */

  function readQueue() {
    try {
      const q = JSON.parse(lsGet(QUEUE_KEY) || '[]');
      return Array.isArray(q) ? q : [];
    } catch (_) { return []; }
  }

  function writeQueue(q) {
    lsSet(QUEUE_KEY, JSON.stringify(q));
    syncState.pending = q.length;
    emitSyncState();
  }

  function emitSyncState() {
    syncListeners.forEach((fn) => { try { fn(Object.assign({}, syncState)); } catch (_) {} });
    const badge = document.getElementById('syncStatusBadge');
    if (!badge) return;
    const db = loadDB();
    if (!hasCloudEndpoint(db)) {
      badge.innerHTML = '<i class="fa-solid fa-hard-drive"></i> โหมดเครื่องนี้ (รอผูก Sheets)';
      return;
    }
    if (syncState.status === 'syncing') {
      badge.innerHTML = '<i class="fa-solid fa-rotate fa-spin"></i> กำลังซิงค์ข้อมูล...';
    } else if (syncState.pending > 0) {
      badge.innerHTML = `<i class="fa-solid fa-clock"></i> รอซิงค์ ${syncState.pending} รายการ`;
    } else {
      badge.innerHTML = `<i class="fa-solid fa-cloud-check"></i> ซิงค์พร้อมหลายคน (v${db.dbVersion})`;
    }
  }

  function onSyncStateChange(fn) {
    syncListeners.push(fn);
    return () => { syncListeners = syncListeners.filter((x) => x !== fn); };
  }

  function getSyncState() {
    return Object.assign({}, syncState, { pending: readQueue().length });
  }

  /* ---------- ประมวลผล Atomic Mutation บนเครื่อง (ให้ตรงกับ gas/Code.gs 100%) ---------- */

  function applyMutationLocally(db, op, data) {
    const next = sanitizeDB(db);
    switch (op) {
      case 'upsertSubmission': {
        const sub = Object.assign({}, data.submission);
        const idx = next.submissions.findIndex((s) => s.id === sub.id);
        if (idx >= 0) next.submissions[idx] = Object.assign({}, next.submissions[idx], sub);
        else next.submissions.push(sub);
        break;
      }
      case 'deleteSubmission':
        next.submissions = next.submissions.filter((s) => s.id !== data.id);
        break;
      case 'reviewSubmission': {
        const t = next.submissions.find((s) => s.id === data.id);
        if (t) {
          t.reviews = Array.isArray(t.reviews) ? t.reviews : [];
          if (data.review) t.reviews.push(data.review);
          if (data.status) t.status = data.status;
          if (data.emailLog) {
            t.emailLogs = Array.isArray(t.emailLogs) ? t.emailLogs : [];
            t.emailLogs.push(data.emailLog);
          }
        }
        break;
      }
      case 'patchSubmissionDrive': {
        const t = next.submissions.find((s) => s.id === data.id);
        if (t) {
          t.driveStatus = data.driveStatus;
          t.driveFileId = data.driveFileId || '';
          t.driveFileUrl = data.driveFileUrl || '';
          if (data.driveFolderPath) t.driveFolderPath = data.driveFolderPath;
          if (t.driveStatus === 'synced') t.fileDataUrl = '';
        }
        break;
      }
      case 'upsertUser': {
        const u = Object.assign({}, data.user, { roles: normalizeRoles(data.user.roles, data.user.position) });
        const idx = next.users.findIndex((x) => x.id === u.id);
        if (idx >= 0) next.users[idx] = Object.assign({}, next.users[idx], u);
        else next.users.push(u);
        break;
      }
      case 'bulkImportUsers': {
        const skipDup = data.skipDup !== false;
        const names = new Set(next.users.map((u) => u.name.trim().toLowerCase()));
        const emails = new Set(next.users.map((u) => (u.email || '').trim().toLowerCase()).filter(Boolean));
        (data.users || []).forEach((u) => {
          const nk = u.name.trim().toLowerCase();
          const ek = (u.email || '').trim().toLowerCase();
          if (skipDup && (names.has(nk) || (ek && emails.has(ek)))) return;
          next.users.push(Object.assign({}, u, { roles: normalizeRoles(u.roles, u.position) }));
          names.add(nk);
          if (ek) emails.add(ek);
        });
        break;
      }
      case 'deleteUser':
        if (next.users.length > 1) next.users = next.users.filter((x) => x.id !== data.id);
        break;
      case 'updateUserRoles': {
        const u = next.users.find((x) => x.id === data.id);
        if (u) u.roles = normalizeRoles(data.roles, u.position);
        break;
      }
      case 'updateUserPassword': {
        const u = next.users.find((x) => x.id === data.id);
        if (u) u.password = data.password || '';
        break;
      }
      case 'saveTabs':
        next.tabs = Array.isArray(data.tabs) ? data.tabs : next.tabs;
        break;
      case 'saveSchool':
        next.school = Object.assign({}, next.school, data.school || {});
        break;
      case 'saveDrive':
        next.drive = Object.assign({}, next.drive, data.drive || {});
        break;
      case 'saveEmail':
        next.email = Object.assign({}, next.email, data.email || {});
        break;
      case 'saveTerms':
        if (Array.isArray(data.terms)) next.terms = data.terms;
        if (data.term) next.term = data.term;
        break;
      case 'replaceFullDB':
        return sanitizeDB(data.db);
    }
    return next;
  }

  function prepareCloudData(op, data) {
    const copy = JSON.parse(JSON.stringify(data || {}));
    if (op === 'upsertSubmission' && copy.submission) {
      if (copy.submission.driveStatus === 'synced' || (copy.submission.fileDataUrl && copy.submission.fileDataUrl.length > 50000)) {
        copy.submission.fileDataUrl = '';
      }
    }
    if (op === 'replaceFullDB' && copy.db && Array.isArray(copy.db.submissions)) {
      copy.db.submissions = copy.db.submissions.map((s) => {
        if (s.driveStatus === 'synced' || (s.fileDataUrl && s.fileDataUrl.length > 50000)) s.fileDataUrl = '';
        return s;
      });
    }
    return copy;
  }

  function fetchWithTimeout(url, options, timeoutMs) {
    const ms = timeoutMs || 8000;
    if (typeof AbortController !== 'undefined') {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), ms);
      return fetch(url, Object.assign({}, options, { signal: ctrl.signal }))
        .finally(() => clearTimeout(timer));
    }
    return Promise.race([
      fetch(url, options),
      new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))
    ]);
  }

  function runGasWithTimeout(invokeFn, timeoutMs, fallbackVal) {
    return new Promise((resolve) => {
      let settled = false;
      const done = (v) => { if (!settled) { settled = true; clearTimeout(t); resolve(v); } };
      const t = setTimeout(() => done(fallbackVal), timeoutMs || 8000);
      try {
        invokeFn(done);
      } catch (_) {
        done(fallbackVal);
      }
    });
  }

  function callCloudMutateOnce(op, data, seedDb, gasUrl) {
    if (isGAS()) {
      return runGasWithTimeout((done) => {
        window.google.script.run
          .withSuccessHandler((res) => done(res || { ok: false, error: 'ไม่มีข้อมูลตอบกลับ' }))
          .withFailureHandler((err) => done({ ok: false, retryable: true, error: (err && err.message) || 'GAS error' }))
          .apiMutate(op, data, seedDb);
      }, 15000, { ok: false, retryable: true, error: 'การเชื่อมต่อเซิร์ฟเวอร์หมดเวลา' });
    }
    if (gasUrl) {
      return fetchWithTimeout(gasUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'mutate', op, data, seedDb })
      }, 15000).then((r) => r.json()).catch((err) => ({ ok: false, retryable: true, error: err.message }));
    }
    return Promise.resolve({ ok: false, skipped: true });
  }

  function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

  let lastCloudError = '';

  async function drainQueue() {
    if (draining) return { ok: true, cloudSynced: false };
    const db = loadDB();
    if (!hasCloudEndpoint(db)) return { ok: true, cloudSynced: false, localOnly: true };
    const gasUrl = db.drive && db.drive.gasWebAppUrl;
    let queue = readQueue();
    if (!queue.length) return { ok: true, cloudSynced: true };

    draining = true;
    lastCloudError = '';
    syncState.status = 'syncing';
    emitSyncState();
    let allOk = true;

    try {
      while (queue.length > 0) {
        const job = queue[0];
        let res = null;
        for (let attempt = 0; attempt < 3; attempt++) {
          const curSeed = sanitizeDB(loadDB());
          res = await callCloudMutateOnce(job.op, job.data, curSeed, gasUrl);
          if (res && res.ok) break;
          if (res && !res.retryable) break;
          const waitMs = Math.round((350 * Math.pow(2, attempt)) + Math.random() * 250);
          await sleep(waitMs);
        }

        if (res && res.ok) {
          queue.shift();
          writeQueue(queue);
          if (res.db) {
            const merged = sanitizeDB(res.db);
            if (gasUrl && !merged.drive.gasWebAppUrl) merged.drive.gasWebAppUrl = gasUrl;
            const localNow = loadDB();
            const localDataMap = {};
            localNow.submissions.forEach((s) => { if (s.fileDataUrl) localDataMap[s.id] = s.fileDataUrl; });
            merged.submissions.forEach((s) => { if (!s.fileDataUrl && localDataMap[s.id]) s.fileDataUrl = localDataMap[s.id]; });
            writeLocalDB(merged);
          }
          syncState.lastSyncedAt = new Date().toISOString();
        } else if (res && !res.retryable) {
          allOk = false;
          lastCloudError = (res && res.error) || 'เซิร์ฟเวอร์ปฏิเสธการบันทึก';
          queue.shift();
          writeQueue(queue);
        } else {
          allOk = false;
          lastCloudError = (res && res.error) || 'ไม่สามารถเชื่อมต่อฐานข้อมูล Google Sheets ได้';
          syncState.status = 'queued';
          emitSyncState();
          break;
        }
      }
      if (readQueue().length === 0) {
        syncState.status = allOk ? 'synced' : 'offline';
        emitSyncState();
      }
      return { ok: allOk, cloudSynced: allOk, error: lastCloudError };
    } finally {
      draining = false;
    }
  }

  /**
   * ฟังก์ชันหลักสำหรับการแก้ไขข้อมูลทุกจุดในระบบ (Atomic + Multi-User Safe)
   * หากซิงค์ขึ้น Google Sheets ไม่สำเร็จ จะแจ้งเตือนสาเหตุทันที (ไม่กลืน Error เงียบ ๆ)
   */
  async function mutate(op, data) {
    const cur = loadDB();
    const updated = applyMutationLocally(cur, op, data);
    try {
      writeLocalDB(updated);
    } catch (_) {
      updated.submissions.forEach((s) => { if (s.driveStatus === 'synced') s.fileDataUrl = ''; });
      writeLocalDB(updated);
    }

    if (hasCloudEndpoint(updated)) {
      const q = readQueue();
      q.push({ id: Utils.uid('q'), op, data: prepareCloudData(op, data), at: new Date().toISOString() });
      writeQueue(q);
      const syncRes = await drainQueue();
      if (syncRes && !syncRes.ok && syncRes.error && typeof Utils !== 'undefined' && Utils.toast) {
        Utils.toast('บันทึกในเครื่องแล้ว แต่ซิงค์ขึ้น Google Sheets ไม่สำเร็จ: ' + syncRes.error, 5500);
      }
    }
    return loadDB();
  }

  async function diagnoseCloud() {
    const db = loadDB();
    if (!hasCloudEndpoint(db)) {
      return { ok: false, error: 'ยังไม่ได้เชื่อมต่อ Google Apps Script (กรุณาเปิดผ่านลิงก์ Apps Script หรือตั้งค่า GAS Web App URL)' };
    }
    const gasUrl = db.drive && db.drive.gasWebAppUrl;
    if (isGAS()) {
      return runGasWithTimeout((done) => {
        window.google.script.run
          .withSuccessHandler((res) => done(res || { ok: false, error: 'ไม่มีข้อมูลตอบกลับ' }))
          .withFailureHandler((err) => done({ ok: false, error: err.message }))
          .apiDiagnose();
      }, 8000, { ok: false, error: 'หมดเวลาเชื่อมต่อ Google Sheets' });
    }
    try {
      const resp = await fetchWithTimeout(gasUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'diagnose' })
      }, 8000);
      return await resp.json();
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }

  // คง saveDB ไว้เพื่อความเข้ากันได้ย้อนหลัง (เรียกผ่าน replaceFullDB)
  function saveDB(db, skipCloud) {
    const clean = sanitizeDB(db);
    writeLocalDB(clean);
    if (!skipCloud && hasCloudEndpoint(clean)) {
      const q = readQueue();
      q.push({ id: Utils.uid('q'), op: 'replaceFullDB', data: prepareCloudData('replaceFullDB', { db: clean }), at: new Date().toISOString() });
      writeQueue(q);
      drainQueue();
    }
    return clean;
  }

  function resetDB() {
    const initDb = createInitialProductionDB();
    writeQueue([]);
    writeLocalDB(initDb);
    if (hasCloudEndpoint(initDb)) {
      mutate('replaceFullDB', { db: initDb });
    }
    clearSession();
    return initDb;
  }

  async function checkServerVersion() {
    const db = loadDB();
    if (!hasCloudEndpoint(db)) return null;
    const gasUrl = db.drive && db.drive.gasWebAppUrl;
    if (isGAS()) {
      return runGasWithTimeout((done) => {
        window.google.script.run
          .withSuccessHandler((res) => done(res && res.ok ? Number(res.dbVersion || 0) : null))
          .withFailureHandler(() => done(null))
          .apiGetVersion();
      }, 6000, null);
    }
    if (gasUrl) {
      try {
        const resp = await fetchWithTimeout(gasUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ action: 'getVersion' })
        }, 6000);
        const res = await resp.json();
        return res && res.ok ? Number(res.dbVersion || 0) : null;
      } catch (_) { return null; }
    }
    return null;
  }

  async function syncFromCloud() {
    const localDb = loadDB();
    const gasUrl = localDb.drive && localDb.drive.gasWebAppUrl;
    if (!hasCloudEndpoint(localDb)) return { ok: false, db: localDb };

    if (readQueue().length > 0) await drainQueue();

    syncState.status = 'syncing';
    emitSyncState();

    const applyRemote = (remoteDb) => {
      const merged = sanitizeDB(remoteDb);
      if (gasUrl && !merged.drive.gasWebAppUrl) merged.drive.gasWebAppUrl = gasUrl;
      const localDataMap = {};
      loadDB().submissions.forEach((s) => { if (s.fileDataUrl) localDataMap[s.id] = s.fileDataUrl; });
      merged.submissions.forEach((s) => { if (!s.fileDataUrl && localDataMap[s.id]) s.fileDataUrl = localDataMap[s.id]; });
      writeLocalDB(merged);
      syncState.status = 'synced';
      syncState.lastSyncedAt = new Date().toISOString();
      emitSyncState();
      return merged;
    };

    if (isGAS()) {
      return runGasWithTimeout((done) => {
        window.google.script.run
          .withSuccessHandler((res) => {
            if (res && res.ok && res.db) {
              done({ ok: true, db: applyRemote(res.db), source: 'gas' });
            } else {
              syncState.status = 'idle';
              emitSyncState();
              done({ ok: false, db: localDb });
            }
          })
          .withFailureHandler(() => {
            syncState.status = 'offline';
            emitSyncState();
            done({ ok: false, db: localDb });
          })
          .apiLoadDB();
      }, 8000, { ok: false, db: localDb, timeout: true });
    }

    if (gasUrl) {
      try {
        const resp = await fetchWithTimeout(gasUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ action: 'loadDB' })
        }, 8000);
        const res = await resp.json();
        if (res && res.ok && res.db) {
          return { ok: true, db: applyRemote(res.db), source: 'cloud' };
        }
      } catch (_) {}
    }
    syncState.status = 'idle';
    emitSyncState();
    return { ok: false, db: localDb };
  }

  /**
   * ระบบซิงค์อัตโนมัติทุก 25 วินาที + ซิงค์ข้ามแท็บเมื่อเปิดพร้อมกันหลายหน้าต่าง
   */
  function startAutoSync(onRemoteUpdate) {
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = setInterval(async () => {
      if (document.visibilityState !== 'visible' || draining) return;
      const cur = loadDB();
      if (!hasCloudEndpoint(cur)) return;
      if (readQueue().length > 0) {
        await drainQueue();
        return;
      }
      const srvVer = await checkServerVersion();
      if (srvVer && srvVer > Number(cur.dbVersion || 0)) {
        const res = await syncFromCloud();
        if (res && res.ok && typeof onRemoteUpdate === 'function') {
          onRemoteUpdate(res.db);
        }
      }
    }, 25000);

    // เมื่อเน็ตกลับมาออนไลน์ ให้ส่งคิวค้างอัตโนมัติทันที
    window.addEventListener('online', () => { drainQueue(); });

    // ซิงค์ทันทีเมื่อมีการแก้ไขจากอีกแท็บในเบราว์เซอร์เดียวกัน
    window.addEventListener('storage', (e) => {
      if (e.key === DB_KEY && typeof onRemoteUpdate === 'function') {
        onRemoteUpdate(loadDB());
      }
    });
  }

  /* ---------- เซสชัน & สิทธิ์การใช้งาน ---------- */

  function getSession() {
    try {
      const raw = ssGet(SESSION_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return { userId: '', activeRole: '', loggedIn: false };
  }

  function setSession(sess) {
    ssSet(SESSION_KEY, JSON.stringify(sess));
    return sess;
  }

  function clearSession() {
    ssDel(SESSION_KEY);
  }

  function verifyPassword(user, inputPw, db) {
    const pw = String(inputPw || '').trim();
    if (!pw || !user) return false;
    if (user.password) return pw === user.password;
    const defPw = (db && db.school && db.school.defaultPasscode) || APP_CONFIG.school.defaultPasscode;
    return pw === defPw;
  }

  function getCurrentUser(db) {
    const data = db || loadDB();
    const sess = getSession();
    if (!sess.loggedIn || !sess.userId) return null;
    const u = data.users.find((x) => x.id === sess.userId);
    if (!u) return null;
    u.roles = normalizeRoles(u.roles, u.position);
    return u;
  }

  function getActiveRole(db) {
    const user = getCurrentUser(db);
    if (!user) return 'teacher';
    const sess = getSession();
    if (user.roles.includes(sess.activeRole)) return sess.activeRole;
    return user.roles[0] || 'teacher';
  }

  function hasRole(user, roleId) {
    if (!user) return false;
    return normalizeRoles(user.roles, user.position).includes(roleId);
  }

  function getTeachersOnly(db) {
    const data = db || loadDB();
    return (data.users || []).filter((u) => !isExecutive(u));
  }

  function getExecutivesOnly(db) {
    const data = db || loadDB();
    return (data.users || []).filter((u) => isExecutive(u));
  }

  function getTerms(db) {
    const data = db || loadDB();
    return (Array.isArray(data.terms) && data.terms.length) ? data.terms : APP_CONFIG.terms;
  }

  function getTermInfo(db) {
    const data = db || loadDB();
    const list = getTerms(data);
    return list.find((t) => t.id === data.term) || list[0];
  }

  function getEnabledTabs(db) {
    const data = db || loadDB();
    return (data.tabs || []).filter((t) => t.enabled !== false);
  }

  function exportJSON() {
    const db = loadDB();
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `academic-sswk-backup-${Utils.toISODate(new Date())}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  function importJSON(text) {
    const parsed = JSON.parse(text);
    if (!parsed || !Array.isArray(parsed.users) || !Array.isArray(parsed.tabs)) {
      throw new Error('โครงสร้างไฟล์สำรองข้อมูลไม่ถูกต้อง');
    }
    const clean = sanitizeDB(parsed);
    mutate('replaceFullDB', { db: clean });
    return clean;
  }

  return {
    isGAS, hasCloudEndpoint, isExecutive, normalizeRoles,
    loadDB, saveDB, mutate, resetDB,
    syncFromCloud, drainQueue, diagnoseCloud, startAutoSync, onSyncStateChange, getSyncState,
    getSession, setSession, clearSession, verifyPassword,
    getCurrentUser, getActiveRole, hasRole,
    getTeachersOnly, getExecutivesOnly,
    getTerms, getTermInfo, getEnabledTabs, exportJSON, importJSON
  };
})();
